/**
 * Dotted nav outline: a rounded rectangle of round dots around the current
 * tab of the top nav (Work, Lab, About, Resume). When the current tab
 * changes it slides to the new one on a spring, stretching a little as it
 * moves, instead of disappearing and reappearing. With no current tab (the
 * home hero) it fades out where it is, and fades back in where it's needed.
 *
 * The header is replaced on every page change (the ClientRouter swaps it
 * between case studies, and home is always a full page load), so the last
 * position is kept in sessionStorage and the next page's outline starts
 * there and slides on to its own tab.
 *
 * One SVG inside the nav, click-through, drawn with requestAnimationFrame;
 * the loop sleeps once the outline has settled. prefers-reduced-motion
 * snaps it into place.
 *
 * The dots sit on a square grid, like a pixel font: straight sides and a
 * one-dot staircase at each corner, the way a pixel shape rounds a corner.
 *
 * The motion lives in createOutlineSim and outlineDots (no DOM), so they
 * can be stepped outside a browser.
 */

/* ---------- Shape and feel (tweak here) ---------- */

/** Space between the label and the outline's sides, in CSS px. */
const PAD_X = 10;
/** Space between the outline and the bar's inner capsule, top and bottom. */
const INSET_Y = 0;
/** Dot radius, and the grid spacing (stretched a touch to fit each box). */
const DOT_R = 1.6;
const PITCH = 6.4;
/** Spring: higher stiffness is quicker; damping ratio under 1 overshoots. */
const STIFFNESS = 210;
const DAMPING_RATIO = 0.8;
/** Extra width while moving, per px/s of speed, and its cap. */
const STRETCH = 0.035;
const STRETCH_MAX = 16;
/** Opacity change per second when fading in or out. */
const FADE_PER_S = 5;
/** How long a saved position stays good for the next page, in ms. */
const CARRY_MS = 5000;
const CARRY_KEY = "navDotsCarry";

/* ---------- Simulation (no DOM) ---------- */

/** Outline box in the nav's own pixels: centre x, width, centre y, height. */
export interface Box {
  x: number;
  w: number;
  y: number;
  h: number;
}

export interface OutlineState extends Box {
  /** 0 to 1 */
  a: number;
}

interface Spring {
  p: number;
  v: number;
}

export function createOutlineSim(start: OutlineState) {
  const x: Spring = { p: start.x, v: 0 };
  const w: Spring = { p: start.w, v: 0 };
  let y = start.y;
  let h = start.h;
  let a = start.a;
  let target: Box = { x: start.x, w: start.w, y: start.y, h: start.h };
  let shown = start.a > 0.5;

  const k = STIFFNESS;
  const c = 2 * Math.sqrt(k) * DAMPING_RATIO;

  const springStep = (s: Spring, to: number, dt: number) => {
    // Semi-implicit Euler, in small steps so a slow frame stays stable.
    const n = Math.max(1, Math.ceil(dt / (1 / 120)));
    const d = dt / n;
    for (let i = 0; i < n; i++) {
      s.v += (k * (to - s.p) - c * s.v) * d;
      s.p += s.v * d;
    }
  };

  return {
    /** Where the outline should go; null hides it where it is. */
    setTarget(box: Box | null) {
      if (!box) {
        shown = false;
        return;
      }
      // Out of sight: appear in place rather than slide in from afar.
      if (a < 0.05) {
        x.p = box.x;
        w.p = box.w;
        x.v = w.v = 0;
      }
      target = box;
      shown = true;
    },
    /** Jump straight to the target (reduced motion, resizes). */
    snap() {
      x.p = target.x;
      w.p = target.w;
      x.v = w.v = 0;
      y = target.y;
      h = target.h;
      a = shown ? 1 : 0;
    },
    /** Advance by dt seconds; returns true while still moving. */
    step(dt: number): boolean {
      dt = Math.min(dt, 0.05);
      springStep(x, target.x, dt);
      springStep(w, target.w, dt);
      y = target.y;
      h = target.h;
      const toA = shown ? 1 : 0;
      a += Math.sign(toA - a) * Math.min(Math.abs(toA - a), FADE_PER_S * dt);
      const still =
        Math.abs(x.p - target.x) < 0.05 &&
        Math.abs(x.v) < 0.5 &&
        Math.abs(w.p - target.w) < 0.05 &&
        Math.abs(w.v) < 0.5 &&
        a === toA;
      if (still) {
        x.p = target.x;
        w.p = target.w;
        x.v = w.v = 0;
      }
      return !still;
    },
    /** The box to draw this frame, stretched a little while it moves. */
    state(): OutlineState {
      const stretch = Math.min(Math.abs(x.v) * STRETCH, STRETCH_MAX);
      return { x: x.p, w: Math.max(w.p + stretch, h), y, h, a };
    },
    /** The box at rest, for carrying over to the next page. */
    resting(): OutlineState {
      return { x: x.p, w: w.p, y, h, a };
    },
  };
}

/** The dots round a box: grid points on its edge, spaced about PITCH apart,
 * with each corner point swapped for the one diagonally inside it, so the
 * corner steps like a staircase. */
export function outlineDots(box: Box): { x: number; y: number }[] {
  const cols = Math.max(4, Math.round(box.w / PITCH));
  const rows = Math.max(4, Math.round(box.h / PITCH));
  const left = box.x - box.w / 2;
  const top = box.y - box.h / 2;
  const at = (i: number, j: number) => ({
    x: left + (i * box.w) / cols,
    y: top + (j * box.h) / rows,
  });
  const out: { x: number; y: number }[] = [];
  for (let i = 2; i <= cols - 2; i++) out.push(at(i, 0), at(i, rows));
  for (let j = 2; j <= rows - 2; j++) out.push(at(0, j), at(cols, j));
  out.push(at(1, 1), at(cols - 1, 1), at(1, rows - 1), at(cols - 1, rows - 1));
  return out;
}

/* ---------- Browser glue ---------- */

const SVG_NS = "http://www.w3.org/2000/svg";

interface Carry extends OutlineState {
  t: number;
  /** The nav's width when saved, so a different layout isn't reused. */
  navW: number;
}

let current: { save(): void; destroy(): void } | null = null;

/** Wire the outline to the nav on this page. Safe to call on every
 * astro:page-load; it tears down the previous page's outline. */
export function mountNavDots() {
  current?.destroy();
  current = null;

  const nav = document.querySelector<HTMLElement>(".nav-bar--plain .site-nav");
  const inner = nav?.querySelector<HTMLElement>(".seg-in");
  if (!nav || !inner) return;
  const pills = Array.from(nav.querySelectorAll<HTMLElement>(".pill"));
  if (!pills.length) return;

  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("class", "nav-dots");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  nav.prepend(svg);

  /** The outline box for a pill, in the nav's own pixels. */
  const boxFor = (pill: HTMLElement): Box => {
    const navR = nav.getBoundingClientRect();
    const inR = inner.getBoundingClientRect();
    const pillR = pill.getBoundingClientRect();
    // Centre on the label itself: the end pills have uneven padding.
    const range = document.createRange();
    range.selectNodeContents(pill);
    const textR = range.getBoundingClientRect();
    const cx = (textR.width ? textR.left + textR.width / 2 : pillR.left + pillR.width / 2) - navR.left;
    const half = Math.min(
      (textR.width || pillR.width - 2 * PAD_X) / 2 + PAD_X,
      cx - (pillR.left - navR.left) + 1,
      pillR.right - navR.left - cx + 1,
    );
    const h = inR.height - 2 * INSET_Y;
    return { x: cx, w: half * 2, y: inR.top - navR.top + inR.height / 2, h };
  };

  const currentPill = () => pills.find((p) => p.hasAttribute("aria-current"));

  // One circle per dot; a wider box takes another column of dots, so the
  // pool grows as needed and spare circles are hidden.
  const circles: SVGCircleElement[] = [];
  const ensure = (n: number) => {
    while (circles.length < n) {
      const c = document.createElementNS(SVG_NS, "circle");
      c.setAttribute("r", String(DOT_R));
      svg.appendChild(c);
      circles.push(c);
    }
  };

  // Start where the last page left off, if that was moments ago and the nav
  // is laid out the same; otherwise right on this page's tab.
  const first = currentPill();
  const firstBox = first ? boxFor(first) : boxFor(pills[0]);
  let start: OutlineState = { ...firstBox, a: first ? 1 : 0 };
  let carried = false;
  try {
    const raw = sessionStorage.getItem(CARRY_KEY);
    sessionStorage.removeItem(CARRY_KEY);
    const c = raw ? (JSON.parse(raw) as Carry) : null;
    if (
      c &&
      !reduced.matches &&
      Date.now() - c.t < CARRY_MS &&
      Math.abs(c.navW - nav.getBoundingClientRect().width) < 1.5
    ) {
      start = { x: c.x, w: c.w, y: firstBox.y, h: firstBox.h, a: c.a };
      carried = true;
    }
  } catch {}

  const sim = createOutlineSim(start);
  sim.setTarget(first ? firstBox : null);
  if (!carried) sim.snap();

  const draw = () => {
    const s = sim.state();
    svg.style.opacity = String(s.a);
    svg.style.visibility = s.a > 0.001 ? "visible" : "hidden";
    const pts = outlineDots(s);
    ensure(pts.length);
    circles.forEach((c, i) => {
      const p = pts[i];
      if (!p) {
        c.setAttribute("display", "none");
        return;
      }
      c.removeAttribute("display");
      c.setAttribute("cx", p.x.toFixed(2));
      c.setAttribute("cy", p.y.toFixed(2));
    });
  };

  let raf = 0;
  let last = 0;
  const frame = (now: number) => {
    const dt = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    const busy = sim.step(dt);
    draw();
    raf = busy ? requestAnimationFrame(frame) : 0;
  };
  const kick = () => {
    if (reduced.matches) {
      sim.snap();
      draw();
      return;
    }
    if (!raf) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };

  // The scroll spy re-sets aria-current on every scroll, so act on changes only.
  let lastPill = first;
  const retarget = () => {
    const p = currentPill();
    if (p === lastPill) return;
    lastPill = p;
    sim.setTarget(p ? boxFor(p) : null);
    kick();
  };

  // The current tab is marked by aria-current: the header's scroll spy on
  // home, the page itself elsewhere.
  const watch = new MutationObserver(retarget);
  pills.forEach((p) => watch.observe(p, { attributes: true, attributeFilter: ["aria-current"] }));

  // Layout changes (resize, fonts arriving): re-measure and settle at once.
  const relayout = () => {
    const p = currentPill();
    lastPill = p;
    sim.setTarget(p ? boxFor(p) : null);
    if (!raf) sim.snap();
    draw();
  };
  let alive = true;
  const resize = new ResizeObserver(relayout);
  resize.observe(inner);
  document.fonts?.ready.then(() => alive && relayout());

  draw();
  if (carried) kick();

  const save = () => {
    try {
      const carry: Carry = {
        ...sim.resting(),
        t: Date.now(),
        navW: nav.getBoundingClientRect().width,
      };
      sessionStorage.setItem(CARRY_KEY, JSON.stringify(carry));
    } catch {}
  };

  current = {
    save,
    destroy() {
      alive = false;
      cancelAnimationFrame(raf);
      raf = 0;
      watch.disconnect();
      resize.disconnect();
      svg.remove();
    },
  };
}

/** Keep the outline's last position for the next page. Called as a page
 * change starts (ClientRouter) and as the page unloads (full loads). */
export function saveNavDots() {
  current?.save();
}
