/**
 * Dotted cursor: a tail of dots follows the mouse and tapers to a fine point.
 * When the mouse rests, the same dots gather into a small dot-matrix heart
 * just above the pointer (same round dots and gray as the home horses).
 *
 * One fixed canvas, pointer-events none, drawn with requestAnimationFrame.
 * The loop sleeps once the heart has settled or the dots have faded out.
 * Off on touch screens (no hover pointer) and for prefers-reduced-motion.
 *
 * The motion itself lives in createDotSim (no DOM), so it can be stepped
 * outside a browser to render preview frames.
 */

declare global {
  interface Window {
    /** Guards one-time wiring of the dotted cursor across SPA navigations. */
    __dotCursorWired?: boolean;
  }
}

/* ---------- Shape and feel (tweak here) ---------- */

/** The resting heart, on the same kind of dot grid as the horses. */
const HEART = [
  ".XX.XX.",
  "XXXXXXX",
  "XXXXXXX",
  ".XXXXX.",
  "..XXX..",
  "...X...",
];
/** Distance between heart dots, in CSS px. */
const PITCH = 4.4;
/** Gap between the pointer tip and the heart's bottom dot, in CSS px. */
const HEART_LIFT = 7;
/** Dot radius at the head of the tail, at its fine point, and in the heart. */
const R_HEAD = 2.4;
const R_TIP = 0.45;
const R_HEART = 1.75;
/** How tightly the head follows the mouse, and each dot the one before it. */
const FOLLOW_HEAD = 0.62;
const FOLLOW_LINK = 0.52;
/** How long the mouse must rest before the heart forms, in ms. */
const REST_MS = 200;
/** Seconds for the heart to form and to break apart. */
const FORM_S = 0.55;
const BREAK_S = 0.12;

/* ---------- Simulation (no DOM) ---------- */

export interface Dot {
  x: number;
  y: number;
  r: number;
  a: number;
}

interface Cell {
  dx: number;
  dy: number;
}

/** Heart cells as offsets from the pointer tip, nearest the tip first. */
function heartCells(): Cell[] {
  const rows = HEART.length;
  const cols = HEART[0].length;
  const cells: Cell[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      if (HEART[row][col] !== "X") continue;
      cells.push({
        dx: (col - (cols - 1) / 2) * PITCH,
        // bottom row sits HEART_LIFT above the tip
        dy: -HEART_LIFT - (rows - 1 - row) * PITCH,
      });
    }
  }
  // The head of the tail takes the bottom point, the tip of the tail the top
  // lobes, so the heart builds upward out of the pointer.
  const bottom = { dx: 0, dy: -HEART_LIFT };
  const d = (c: Cell) => Math.hypot(c.dx - bottom.dx, c.dy - bottom.dy);
  return cells.sort((p, q) => d(p) - d(q) || p.dx - q.dx);
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
/** Frame-rate independent version of "move k of the way each 60fps frame". */
const follow = (k: number, dt: number) => 1 - Math.pow(1 - k, dt * 60);

export function createDotSim() {
  const cells = heartCells();
  const n = cells.length;
  const pts = cells.map(() => ({ x: 0, y: 0 }));
  const out: Dot[] = cells.map(() => ({ x: 0, y: 0, r: 0, a: 0 }));

  let mx = 0;
  let my = 0;
  let started = false;
  let restFor = 0; // ms since the last move
  let heart = 0; // 0 = tail, 1 = heart
  let shown = 0; // overall fade
  let present = false; // pointer is over the page

  return {
    count: n,
    /** The mouse moved to (x, y). */
    move(x: number, y: number) {
      if (!started || shown < 0.02) {
        // (Re)appear at the pointer instead of streaking in from far away.
        for (const p of pts) {
          p.x = x;
          p.y = y;
        }
        heart = 0;
        started = true;
      }
      mx = x;
      my = y;
      restFor = 0;
      present = true;
    },
    /** The pointer left the window. */
    leave() {
      present = false;
    },
    /**
     * Advance by dt seconds. Returns true while anything is still moving,
     * false once it is safe to stop drawing frames.
     */
    step(dt: number): boolean {
      if (!started) return false;
      dt = Math.min(dt, 0.05);
      restFor += dt * 1000;

      const resting = restFor >= REST_MS;
      heart = clamp01(heart + (resting ? dt / FORM_S : -dt / BREAK_S));
      shown = clamp01(shown + (present ? dt / 0.15 : -dt / 0.3));

      const kHead = follow(FOLLOW_HEAD, dt);
      const kLink = follow(FOLLOW_LINK, dt);
      const kHeart = follow(0.28, dt);
      let moving = false;

      for (let i = 0; i < n; i++) {
        const p = pts[i];
        // Each dot joins the heart a little after the one before it.
        const lag = (i / n) * 0.45;
        const h = easeInOut(clamp01((heart - lag) / (1 - lag)));

        const lead = i === 0 ? { x: mx, y: my } : pts[i - 1];
        const tx = lerp(lead.x, mx + cells[i].dx, h);
        const ty = lerp(lead.y, my + cells[i].dy, h);
        const k = lerp(i === 0 ? kHead : kLink, kHeart, h);
        const nx = p.x + (tx - p.x) * k;
        const ny = p.y + (ty - p.y) * k;
        if (Math.abs(nx - p.x) > 0.02 || Math.abs(ny - p.y) > 0.02) moving = true;
        p.x = nx;
        p.y = ny;

        const t = n > 1 ? i / (n - 1) : 0; // 0 head, 1 fine point
        const o = out[i];
        o.x = p.x;
        o.y = p.y;
        o.r = lerp(lerp(R_HEAD, R_TIP, Math.pow(t, 0.8)), R_HEART, h);
        o.a = lerp(1 - 0.6 * t, 1, h) * shown;
      }

      if (!present && shown === 0) return false;
      const fading = present && shown < 1;
      const forming = resting ? heart < 1 : heart > 0;
      return moving || fading || forming || !resting;
    },
    dots(): readonly Dot[] {
      return out;
    },
    visible(): boolean {
      return started && shown > 0;
    },
  };
}

/* ---------- Browser glue ---------- */

const FALLBACK = { light: "#55554E", dark: "#B5B4AC" }; // --ink-nav on home

export function mountDotCursor() {
  if (typeof window === "undefined" || window.__dotCursorWired) return;
  window.__dotCursorWired = true;

  const canHover = window.matchMedia("(hover: hover) and (pointer: fine)");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const enabled = () => canHover.matches && !reduced.matches;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.className = "dot-cursor";
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    pointerEvents: "none",
    zIndex: "2147483000",
  });
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let sim = createDotSim();
  let raf = 0;
  let last = 0;
  let color = FALLBACK.light;
  let dpr = 1;

  const readColor = () => {
    const v = getComputedStyle(document.body).getPropertyValue("--ink-nav").trim();
    color = v || (document.documentElement.dataset.theme === "dark" ? FALLBACK.dark : FALLBACK.light);
  };

  const size = () => {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  };

  const attach = () => {
    // The ClientRouter swaps <body> on each navigation, so put it back.
    if (enabled() && !canvas.isConnected) document.body.appendChild(canvas);
    readColor();
    kick();
  };

  const draw = () => {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (!sim.visible()) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = color;
    for (const d of sim.dots()) {
      if (d.a <= 0.01) continue;
      ctx.globalAlpha = d.a;
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  };

  const frame = (now: number) => {
    const dt = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const busy = sim.step(dt);
    draw();
    raf = busy ? requestAnimationFrame(frame) : 0;
  };

  function kick() {
    if (!raf && enabled()) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  }

  const onMove = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !enabled()) return;
    if (!canvas.isConnected) document.body.appendChild(canvas);
    sim.move(e.clientX, e.clientY);
    kick();
  };
  const onLeave = (e: PointerEvent) => {
    // Off the window, or into an embedded preview (an iframe keeps its own
    // pointer events), so the dots don't sit frozen at its edge.
    const into = e.relatedTarget as Element | null;
    if (e.pointerType === "mouse" && (!into || into.tagName === "IFRAME")) {
      sim.leave();
      kick();
    }
  };

  const onModeChange = () => {
    if (enabled()) {
      attach();
    } else {
      cancelAnimationFrame(raf);
      raf = 0;
      sim = createDotSim();
      canvas.remove();
    }
  };

  size();
  readColor();
  if (enabled()) document.body.appendChild(canvas);

  window.addEventListener("pointermove", onMove, { passive: true });
  document.addEventListener("pointerout", onLeave, { passive: true });
  window.addEventListener("blur", () => {
    sim.leave();
    kick();
  });
  window.addEventListener("resize", () => {
    size();
    draw();
  });
  document.addEventListener("astro:after-swap", attach);
  canHover.addEventListener("change", onModeChange);
  reduced.addEventListener("change", onModeChange);
  // The header's light/dark switch sets data-theme on <html>.
  new MutationObserver(() => {
    readColor();
    draw();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
}
