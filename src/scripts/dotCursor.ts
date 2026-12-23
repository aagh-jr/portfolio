/**
 * Dotted cursor: moving the mouse leaves a trail of separate round dots on a
 * fixed dot grid, like a dot-matrix display. Dots never shrink or blend; the
 * trail thins out by dots dropping away at random, so it ends in a scatter.
 * Its length is capped, so a fast flick doesn't draw a line across the page.
 * When the mouse rests, a dot-matrix heart appears in place of the pointer
 * (the system pointer is hidden while it shows) and breaks up on the next move.
 * The trail and heart turn blue over anything clickable, and a click flashes
 * the heart pink.
 *
 * One fixed canvas, pointer-events none, drawn with requestAnimationFrame.
 * The loop sleeps once the heart has formed or the trail is gone.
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

/** The resting heart, on the same dot grid as the trail. */
const HEART = [
  ".XX.XX.",
  "XXXXXXX",
  "XXXXXXX",
  ".XXXXX.",
  "..XXX..",
  "...X...",
];
/** Which heart cell sits on the pointer's own spot (column, row). */
const HOT_COL = 3;
const HOT_ROW = 2;
/** Grid spacing and dot radius, in CSS px. The gap keeps every dot separate. */
export const PITCH = 4.8;
export const RADIUS = 1.7;
/** Longest a trail dot lives, in seconds. Each dot gets a random share of it. */
const TRAIL_S = 0.3;
/** Longest the trail gets, in CSS px, however fast the mouse goes. */
const TRAIL_PX = 110;
/** Chance that a dot beside the trail's center line lights up. */
const SIDE_CHANCE = 0.55;
/** How long the mouse must rest before the heart forms, in ms. */
const REST_MS = 180;
/** Seconds for the heart's dots to all appear, and to all drop away. */
const FORM_S = 0.28;
const BREAK_S = 0.1;
/** Hide the system pointer once this share of the heart is showing. */
const HIDE_AT = 0.35;
/** The heart's dots and spacing, as a share of the trail's. */
const HEART_SCALE = 0.85;
/** Shortest time a click keeps the heart pink, in seconds (longer if held). */
const CLICK_S = 0.4;
/** Moving further than this (CSS px) ends the pink click: it's a drag. */
const CLICK_SLOP = 6;
/** Heart and trail colours; with no tone they take the page's nav ink. */
const TONE = { pink: "#EC5A96", blue: "#3B82F6" };

/* ---------- Simulation (no DOM) ---------- */

export interface Dot {
  x: number;
  y: number;
  /** part of the heart, not the trail */
  heart?: boolean;
}

interface Cell {
  gx: number;
  gy: number;
  /** when it drops, on the sim's clock */
  dies: number;
  /** also drops once the trail's head has travelled past this, in CSS px */
  reach: number;
}

const HEART_CELLS = (() => {
  const out: { dc: number; dr: number }[] = [];
  HEART.forEach((row, r) =>
    [...row].forEach((ch, c) => {
      if (ch === "X") out.push({ dc: c - HOT_COL, dr: r - HOT_ROW });
    }),
  );
  return out;
})();

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createDotSim(rand: () => number = Math.random) {
  const cells = new Map<string, Cell>();
  // Each heart dot shows once the heart level passes its own threshold, so
  // the heart appears and breaks up dot by dot in a scattered order.
  const thresholds = HEART_CELLS.map(() => rand() * 0.9);
  const out: Dot[] = [];

  let now = 0;
  let px = 0;
  let py = 0;
  let lx = 0; // last point the trail was drawn to
  let ly = 0;
  let travelled = 0; // distance the trail's head has covered, in CSS px
  let dirty = false;
  let present = false;
  let lastMove = -1;
  let held = false; // mouse button down
  let flashUntil = 0;
  let downX = 0;
  let downY = 0;
  let hover = false; // over something clickable
  let heart = 0;
  let resting = false;
  let ax = 0; // heart anchor, in grid cells
  let ay = 0;

  // A dot gets one share of both limits, TRAIL_S and TRAIL_PX, so a slow trail
  // is timed out before distance matters. at: head distance where it's stamped.
  const put = (gx: number, gy: number, share: number, at: number) => {
    const dies = now + TRAIL_S * share;
    const reach = at + TRAIL_PX * share;
    const key = gx + "," + gy;
    const c = cells.get(key);
    if (c) {
      c.dies = Math.max(c.dies, dies);
      c.reach = Math.max(c.reach, reach);
    } else cells.set(key, { gx, gy, dies, reach });
  };

  /** Light up grid dots along the path from (x0, y0) to (x1, y1). */
  const stamp = (x0: number, y0: number, x1: number, y1: number) => {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    // Anything further back than TRAIL_PX would drop at once: don't walk it.
    const walk = Math.min(dist, TRAIL_PX);
    const skip = dist - walk;
    const steps = Math.max(1, Math.ceil(walk / (PITCH * 0.5)));
    const nx = dist ? -dy / dist : 0; // across the direction of travel
    const ny = dist ? dx / dist : 0;
    for (let s = 1; s <= steps; s++) {
      const along = skip + (walk * s) / steps;
      const t = dist ? along / dist : 0;
      const x = x0 + dx * t;
      const y = y0 + dy * t;
      const at = travelled + along;
      put(Math.round(x / PITCH), Math.round(y / PITCH), 0.35 + 0.65 * rand(), at);
      if (!dist) continue;
      for (const side of [-1, 1]) {
        if (rand() > SIDE_CHANCE) continue;
        put(
          Math.round((x + side * nx * PITCH) / PITCH),
          Math.round((y + side * ny * PITCH) / PITCH),
          0.1 + 0.35 * rand(),
          at,
        );
      }
    }
    travelled += dist;
  };

  const clicking = () => held || now < flashUntil;
  const endClick = () => {
    held = false;
    flashUntil = 0;
  };

  return {
    /** The mouse moved to (x, y). */
    move(x: number, y: number) {
      // A click's small jitter mustn't break the heart up mid-flash.
      if (clicking()) {
        if (Math.hypot(x - downX, y - downY) <= CLICK_SLOP) return;
        endClick();
      }
      if (!present) {
        // (Re)entering: start the trail here, not from where it left.
        lx = x;
        ly = y;
      }
      px = x;
      py = y;
      dirty = true;
      present = true;
      resting = false;
      lastMove = now;
    },
    /** The button went down at (x, y): the heart forms there at once. */
    press(x: number, y: number) {
      px = downX = x;
      py = downY = y;
      if (!present) {
        lx = x;
        ly = y;
      }
      present = true;
      lastMove = now - REST_MS / 1000 - 0.001; // already rested
      ax = Math.round(x / PITCH);
      ay = Math.round(y / PITCH);
      heart = 1;
      held = true;
      flashUntil = now + CLICK_S;
    },
    release() {
      held = false;
    },
    /** Whether the pointer is over something clickable. */
    setHover(over: boolean) {
      hover = over;
    },
    /** The heart's tone. */
    tone(): "pink" | "blue" | null {
      return clicking() ? "pink" : hover ? "blue" : null;
    },
    /** The trail's tone: a click only flashes the heart. */
    trailTone(): "blue" | null {
      return hover ? "blue" : null;
    },
    /** The pointer left the window. */
    leave() {
      // hover is kept: coming back to the same element fires no pointerover.
      present = false;
      endClick();
    },
    /**
     * Advance by dt seconds. Returns true while anything is still changing,
     * false once it is safe to stop drawing frames.
     */
    step(dt: number): boolean {
      now += Math.min(dt, 0.05);
      if (dirty && present) {
        stamp(lx, ly, px, py);
        lx = px;
        ly = py;
        dirty = false;
      }

      resting = present && now - lastMove >= REST_MS / 1000;
      if (resting && heart === 0) {
        ax = Math.round(px / PITCH);
        ay = Math.round(py / PITCH);
      }
      heart = clamp01(heart + (resting ? dt / FORM_S : -dt / BREAK_S));

      out.length = 0;
      for (const [key, c] of cells) {
        if (c.dies <= now || c.reach < travelled) cells.delete(key);
        else out.push({ x: c.gx * PITCH, y: c.gy * PITCH });
      }
      HEART_CELLS.forEach((h, i) => {
        if (heart > thresholds[i])
          out.push({
            x: (ax + h.dc * HEART_SCALE) * PITCH,
            y: (ay + h.dr * HEART_SCALE) * PITCH,
            heart: true,
          });
      });

      const waiting = present && !resting; // still watching for the rest
      const changing = resting ? heart < 1 : heart > 0;
      return cells.size > 0 || changing || waiting || now < flashUntil;
    },
    dots(): readonly Dot[] {
      return out;
    },
    /** True while the heart stands in for the system pointer. */
    hidesPointer(): boolean {
      // Back to the system pointer the moment the mouse moves again.
      return heart >= HIDE_AT && resting;
    },
  };
}

/* ---------- Browser glue ---------- */

const HEART_CLASS = "dot-cursor-heart";
const CLICKABLE =
  'a[href], button:not(:disabled), [role="button"], summary, label, select, ' +
  'input:is([type="button"], [type="submit"], [type="checkbox"], [type="radio"], [type="range"])';

/** A link or control, or anything the page gives the hand cursor. */
function isClickable(el: Element): boolean {
  if (el.closest(CLICKABLE)) return true;
  // The heart's own "cursor: none" would hide the page's cursor from us.
  const root = document.documentElement;
  const heartOn = root.classList.contains(HEART_CLASS);
  if (heartOn) root.classList.remove(HEART_CLASS);
  const pointer = getComputedStyle(el).cursor === "pointer";
  if (heartOn) root.classList.add(HEART_CLASS);
  return pointer;
}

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
    // The heart takes the system pointer's place while it shows.
    document.documentElement.classList.toggle(HEART_CLASS, sim.hidesPointer());
    const dots = sim.dots();
    if (!dots.length) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const tone = sim.tone();
    const trail = sim.trailTone();
    const fill = (heart: boolean, style: string, r: number) => {
      ctx.fillStyle = style;
      ctx.beginPath();
      for (const d of dots) {
        if (!!d.heart !== heart) continue;
        ctx.moveTo(d.x + r, d.y);
        ctx.arc(d.x, d.y, r, 0, Math.PI * 2);
      }
      ctx.fill();
    };
    fill(false, trail ? TONE[trail] : color, RADIUS);
    fill(true, tone ? TONE[tone] : color, RADIUS * HEART_SCALE);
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
  // Fires on entering a new element, including when the page moves under a
  // still pointer.
  const onOver = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || !enabled()) return;
    sim.setHover(e.target instanceof Element && isClickable(e.target));
    kick();
  };
  const onDown = (e: PointerEvent) => {
    if (e.pointerType !== "mouse" || e.button !== 0 || !enabled()) return;
    if (!canvas.isConnected) document.body.appendChild(canvas);
    sim.setHover(e.target instanceof Element && isClickable(e.target));
    sim.press(e.clientX, e.clientY);
    kick();
  };
  const onUp = () => {
    sim.release();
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
      document.documentElement.classList.remove(HEART_CLASS);
    }
  };

  size();
  readColor();
  if (enabled()) document.body.appendChild(canvas);

  window.addEventListener("pointermove", onMove, { passive: true });
  // Capture: the home page stops some presses from travelling further.
  const capture = { capture: true, passive: true };
  window.addEventListener("pointerover", onOver, capture);
  window.addEventListener("pointerdown", onDown, capture);
  window.addEventListener("pointerup", onUp, capture);
  window.addEventListener("pointercancel", onUp, capture);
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
