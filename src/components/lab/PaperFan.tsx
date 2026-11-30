import { useEffect, useRef, useState } from "react";

/* The Paper Craft Canvas tile: a fan deck of paper swatches, one per stock
   the editor (~/Developer/parchment) can make, riveted at the bottom like a
   printer's sample book. Pointing at the deck opens the fan; the swatch
   under the pointer slides out of it. Tap does the same on touch.

   The paper itself is the letter's: the same stocks and colors as the
   editor's STOCK / COLORS / METALS (public/paper/main.js), the texture from
   drawParchment (public/paper/paper-texture.js, already on the home page;
   loaded here if not), and the editor's corner and border shapes
   (CORNERS.scalloped, BORDERS.hills) scaled down to a swatch. */

type Edge = "square" | "scalloped" | "hills";
type StockName = "parchment" | "vellum" | "construction" | "metallic";

// The generator's settings per stock (STOCK[stock].tex in main.js).
const STOCK: Record<StockName, { tex: Record<string, number>; frost: number; alpha: number; opaque?: boolean; metal?: boolean }> = {
  parchment: { tex: {}, frost: 5, alpha: 1 },
  vellum: { tex: { cloud: 0.3, fibers: 450, specks: 30 }, frost: 2.5, alpha: 0.65 },
  construction: { tex: { cloud: 0.25, tooth: 7, fibers: 22000, fiberLen: 12, specks: 3000, fuzz: 0.8 }, frost: 0, alpha: 1, opaque: true },
  metallic: { tex: { cloud: 0.12, tooth: 0.5, fibers: 14000, fiberLen: 220, spread: 0.03, specks: 0 }, frost: 0, alpha: 1, opaque: true, metal: true },
};

interface Swatch {
  stock: StockName;
  color: string;
  rgb: string;
  a: number;
  edge: Edge;
  original?: boolean;
  dark?: boolean;
}

// Back to front, left to right.
const SWATCHES: Swatch[] = [
  { stock: "parchment", color: "Parchment", rgb: "204 197 185", a: 0.62, edge: "hills", original: true },
  { stock: "vellum", color: "Mist", rgb: "216 224 232", a: 0.85, edge: "square" },
  { stock: "construction", color: "Kraft", rgb: "168 138 100", a: 0.85, edge: "scalloped" },
  { stock: "construction", color: "Forest", rgb: "47 62 52", a: 0.9, edge: "hills", dark: true },
  { stock: "vellum", color: "Blush", rgb: "228 190 182", a: 0.85, edge: "square" },
  { stock: "metallic", color: "Gold", rgb: "205 168 92", a: 1, edge: "scalloped" },
];

const N = SWATCHES.length;
const SPREAD_CLOSED = 20; // degrees either side of upright, at rest
const SPREAD_OPEN = 42; // and fanned out
const SPREAD_OPEN_NARROW = 33; // fanned out in a squarer (phone) cell


const angleOf = (i: number, spread: number) => -spread + (2 * spread * i) / (N - 1);

/* ---------- Outlines, from the editor's main.js, in px ---------- */

type Pt = { x: number; y: number };
const toPath = (pts: Pt[]) =>
  `path('M${pts.map((p) => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join("L")}Z')`;

// CORNERS.scalloped: a square notch at each corner with a quarter-round tab.
function scallopedPath(W: number, H: number) {
  const notch = W * 0.09;
  const r = notch * 0.72;
  const corners: [Pt, Pt, Pt][] = [
    [{ x: 0, y: 0 }, { x: 0, y: -1 }, { x: 1, y: 0 }],
    [{ x: W, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }],
    [{ x: W, y: H }, { x: 0, y: 1 }, { x: -1, y: 0 }],
    [{ x: 0, y: H }, { x: -1, y: 0 }, { x: 0, y: -1 }],
  ];
  const pts: Pt[] = [];
  for (const [{ x, y }, din, dout] of corners) {
    const O = { x: x + (dout.x - din.x) * notch, y: y + (dout.y - din.y) * notch };
    pts.push({ x: x - din.x * notch, y: y - din.y * notch });
    for (let i = 0; i <= 8; i++) {
      const t = ((Math.PI / 2) * i) / 8;
      pts.push({
        x: O.x - dout.x * r * Math.cos(t) + din.x * r * Math.sin(t),
        y: O.y - dout.y * r * Math.cos(t) + din.y * r * Math.sin(t),
      });
    }
    pts.push({ x: x + dout.x * notch, y: y + dout.y * notch });
  }
  return toPath(pts);
}

// BORDERS.hills: round bumps all the way around, a round hill on each corner.
function hillsPath(W: number, H: number) {
  const width = Math.max(7, W * 0.11);
  const d = width * 0.375;
  const steps = 6;
  const r = width / 2;
  const e = Math.sqrt(r * r - (r - d) ** 2);
  const sides: [Pt, Pt, Pt, Pt][] = [
    [{ x: r + e, y: d }, { x: W - r - e, y: d }, { x: 0, y: -1 }, { x: W - r, y: r }],
    [{ x: W - d, y: r + e }, { x: W - d, y: H - r - e }, { x: 1, y: 0 }, { x: W - r, y: H - r }],
    [{ x: W - r - e, y: H - d }, { x: r + e, y: H - d }, { x: 0, y: 1 }, { x: r, y: H - r }],
    [{ x: d, y: H - r - e }, { x: d, y: r + e }, { x: -1, y: 0 }, { x: r, y: r }],
  ];
  const pts: Pt[] = [];
  sides.forEach(([A, B, n, C], j) => {
    const L = Math.hypot(B.x - A.x, B.y - A.y);
    const ux = (B.x - A.x) / L;
    const uy = (B.y - A.y) / L;
    const count = Math.max(1, Math.round(L / width));
    const w = L / count;
    pts.push({ ...A });
    for (let k = 0; k < count; k++)
      for (let i = 1; i <= steps; i++) {
        const t = (Math.PI * i) / steps;
        const along = w * (k + (1 - Math.cos(t)) / 2);
        const out = d * Math.sin(t);
        pts.push({ x: A.x + ux * along + n.x * out, y: A.y + uy * along + n.y * out });
      }
    const next = sides[(j + 1) % 4][0];
    const a0 = Math.atan2(B.y - C.y, B.x - C.x);
    let a1 = Math.atan2(next.y - C.y, next.x - C.x);
    while (a1 <= a0) a1 += Math.PI * 2;
    for (let i = 1; i < steps * 2; i++) {
      const a = a0 + ((a1 - a0) * i) / (steps * 2);
      pts.push({ x: C.x + r * Math.cos(a), y: C.y + r * Math.sin(a) });
    }
  });
  return toPath(pts);
}

const outline = (edge: Edge, W: number, H: number) =>
  edge === "hills" ? hillsPath(W, H) : edge === "scalloped" ? scallopedPath(W, H) : "none";

/* ---------- Texture: the letter's drawParchment, once per stock ---------- */

type Draw = (n: number, opts: Record<string, number>) => HTMLCanvasElement;

function loadDraw(): Promise<Draw | null> {
  const w = window as unknown as { drawParchment?: Draw };
  if (w.drawParchment) return Promise.resolve(w.drawParchment);
  return new Promise((resolve) => {
    const s = document.createElement("script");
    s.src = "/paper/paper-texture.js";
    s.onload = () => resolve(w.drawParchment ?? null);
    s.onerror = () => resolve(null);
    document.head.appendChild(s);
  });
}

const idle = (fn: () => void) =>
  "requestIdleCallback" in window
    ? (window as unknown as { requestIdleCallback: (f: () => void, o: object) => void }).requestIdleCallback(fn, { timeout: 1200 })
    : setTimeout(fn, 60);

export default function PaperFan() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [tex, setTex] = useState<Partial<Record<StockName, string>>>({});
  const [paths, setPaths] = useState<string[]>(() => SWATCHES.map(() => "none"));
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [narrow, setNarrow] = useState(false);
  const spreadOpen = narrow ? SPREAD_OPEN_NARROW : SPREAD_OPEN;

  // Textures, one stock per idle slot so the page never stalls.
  useEffect(() => {
    let alive = true;
    loadDraw().then((draw) => {
      if (!draw || !alive) return;
      const stocks = [...new Set(SWATCHES.map((s) => s.stock))];
      const next = () => {
        const name = stocks.shift();
        if (!name || !alive) return;
        idle(() => {
          if (!alive) return;
          const url = draw(320, STOCK[name].tex).toDataURL();
          setTex((t) => ({ ...t, [name]: `url(${url})` }));
          next();
        });
      };
      next();
    });
    return () => {
      alive = false;
    };
  }, []);

  // Outlines follow the swatch's size in px.
  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;
    const cut = () => {
      const card = stage.querySelector<HTMLElement>(".pf-paper");
      if (!card) return;
      const W = card.offsetWidth;
      const H = card.offsetHeight;
      setPaths(SWATCHES.map((s) => outline(s.edge, W, H)));
      setNarrow(stage.clientWidth / Math.max(1, stage.clientHeight) < 1.2);
    };
    cut();
    const ro = new ResizeObserver(cut);
    ro.observe(stage);
    return () => ro.disconnect();
  }, []);

  // Which swatch the pointer is on: the one whose open angle is nearest the
  // pointer's angle around the rivet, while the pointer is within reach.
  const track = (e: React.PointerEvent) => {
    const stage = stageRef.current;
    if (!stage) return;
    const r = stage.getBoundingClientRect();
    const rivet = stage.querySelector(".pf-rivet")!.getBoundingClientRect();
    const dx = e.clientX - (rivet.left + rivet.width / 2);
    const dy = e.clientY - (rivet.top + rivet.height / 2);
    const reach = Math.hypot(dx, dy) / r.height;
    const deg = (Math.atan2(dx, -dy) * 180) / Math.PI;
    let best = -1;
    if (reach > 0.1 && reach < 0.8 && Math.abs(deg) < spreadOpen + 14) {
      let bestD = Infinity;
      for (let i = 0; i < N; i++) {
        const d = Math.abs(angleOf(i, spreadOpen) - deg);
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    setOpen(true);
    setActive(best);
    stage.style.setProperty("--glint", Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)).toFixed(3));
  };
  const rest = () => {
    setOpen(false);
    setActive(-1);
  };

  return (
    <div
      ref={stageRef}
      className={`pf-stage${open ? " is-open" : ""}`}
      onPointerMove={track}
      onPointerDown={track}
      onPointerLeave={rest}
      style={Object.fromEntries(Object.entries(tex).map(([k, v]) => [`--tex-${k}`, v])) as React.CSSProperties}
    >
      {SWATCHES.map((s, i) => {
        const st = STOCK[s.stock];
        const tone = `rgb(${s.rgb} / ${st.opaque ? 1 : s.a * st.alpha})`;
        const blend = s.original && !st.opaque ? "normal" : "soft-light";
        const rot = angleOf(i, open ? spreadOpen : SPREAD_CLOSED);
        const cls = [
          "pf-card",
          i === active && "is-active",
          st.metal && "is-metal",
          st.opaque && !st.metal && "is-matte",
          s.dark && "is-dark",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={i}
            className={cls}
            style={{ "--rot": `${rot}deg`, zIndex: i === active ? 20 : i + 1 } as React.CSSProperties}
            aria-hidden="true"
          >
            <div className="pf-shadow">
              <div className="pf-shade" style={{ clipPath: paths[i] }} />
            </div>
            <div
              className="pf-paper"
              style={
                {
                  clipPath: paths[i],
                  "--tone": tone,
                  "--tone-blend": blend,
                  "--frost": `${st.frost * 0.6}px`,
                  backgroundImage: `var(--tex-${s.stock}, none)`,
                } as React.CSSProperties
              }
            >
              <div className="pf-sheen" />
              <span className="pf-label">
                <b>{s.stock[0].toUpperCase() + s.stock.slice(1)}</b>
                <span>
                  {s.color} · {s.edge[0].toUpperCase() + s.edge.slice(1)}
                </span>
              </span>
            </div>
          </div>
        );
      })}
      <span className="pf-rivet" aria-hidden="true" />
    </div>
  );
}
