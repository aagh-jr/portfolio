import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { BOARD, METAL_FINISHES, type MetalFinish } from "../board/MetalBoard";
import { MAX_FRAME_DELTA } from "../book/stage";

/* The metal memo board, cut down for its Lab tile: the same slab, scan and
   finishes as /board-test (MetalBoard), but turned by the pointer instead
   of a drag, so the sheen rolls across the face as you move over the tile.
   On touch, a sideways swipe does the same. The canvas mounts only while
   the tile is near the screen and renders on demand. */

const TEXTURE_DIR = "/textures/covers/aluminum/";
const TILE = 0.18; // meters of board one tile of the texture covers
const deg = THREE.MathUtils.degToRad;
const REST = { x: deg(2), y: deg(-14) };
const REACH = { x: deg(9), y: deg(18) }; // turn at the tile's edges

const FINISHES = [
  { key: "stainless", finish: METAL_FINISHES.stainless, swatch: "linear-gradient(135deg,#f4f5f7,#b9bdc3)" },
  { key: "aluminum", finish: METAL_FINISHES.aluminum, swatch: "linear-gradient(135deg,#b4b8be,#6d7278)" },
] as const;

/* Placeholder prints, as on the test page: an A5 print, a photo strip, a square. */
const PRINTS = [
  { w: 0.148, h: 0.21, x: -0.055, y: -0.16, fill: "#e9a3ad" },
  { w: 0.051, h: 0.203, x: 0.105, y: -0.17, fill: "#7d7d7d", frames: 4 },
  { w: 0.064, h: 0.064, x: 0.06, y: -0.235, fill: "#5a5a5a" },
];

type Theme = "light" | "dark";
interface Pointer { x: number; y: number } // -1..1 across the tile, 0 at rest

/* ---------- scene ---------- */

function printTexture(w: number, h: number, fill: string, frames = 1) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * 3000);
  canvas.height = Math.round(h * 3000);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f6f4ef";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const border = canvas.width * 0.07;
  const gap = border * 0.6;
  const frameH = (canvas.height - border * 2 - gap * (frames - 1)) / frames;
  ctx.fillStyle = fill;
  for (let i = 0; i < frames; i++)
    ctx.fillRect(border, border + i * (frameH + gap), canvas.width - border * 2, frameH);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function Scene({
  finish,
  pointer,
  theme,
  reduced,
  onReady,
}: {
  finish: MetalFinish;
  pointer: React.RefObject<Pointer>;
  theme: Theme;
  reduced: boolean;
  onReady: () => void;
}) {
  const { gl, invalidate } = useThree();
  const group = useRef<THREE.Group>(null);
  const { width: w, height: h, thickness: t, standoff } = BOARD;

  const env = useMemo(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const tex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
    return tex;
  }, [gl]);

  const face = useMemo(
    () => new THREE.MeshPhysicalMaterial({ metalness: 1, normalScale: new THREE.Vector2(0.15, 0.15), envMap: env }),
    [env],
  );
  const edge = useMemo(
    () => new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.7, envMap: env }),
    [env],
  );
  const materials = useMemo(() => [edge, edge, edge, edge, face, edge], [edge, face]);
  const prints = useMemo(() => PRINTS.map((p) => printTexture(p.w, p.h, p.fill, p.frames)), []);
  useEffect(
    () => () => {
      env.dispose();
      face.dispose();
      edge.dispose();
      prints.forEach((p) => p.dispose());
    },
    [env, face, edge, prints],
  );

  // The scan's maps, brushed top to bottom (a quarter turn), tiled at true size.
  const [maps, setMaps] = useState<THREE.Texture[] | null>(null);
  useEffect(() => {
    const loader = new THREE.TextureLoader();
    let alive = true;
    let loaded: THREE.Texture[] = [];
    Promise.all(
      ["color.jpg", "normal.jpg", "roughness.jpg", "metalness.jpg"].map((f) =>
        loader.loadAsync(TEXTURE_DIR + f).then((tex) => {
          tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
          tex.anisotropy = gl.capabilities.getMaxAnisotropy();
          tex.center.set(0.5, 0.5);
          tex.rotation = Math.PI / 2;
          tex.repeat.set(w / TILE, h / TILE);
          return tex;
        }),
      ),
    ).then((textures) => {
      loaded = textures;
      if (!alive) return textures.forEach((tex) => tex.dispose());
      textures[0].colorSpace = THREE.SRGBColorSpace;
      setMaps(textures);
    }, () => alive && setMaps([]));
    return () => {
      alive = false;
      loaded.forEach((tex) => tex.dispose());
    };
  }, [gl, w, h]);

  useEffect(() => {
    const [color, normal, roughness, metalness] = maps ?? [];
    face.map = color ?? null;
    face.normalMap = normal ?? null;
    face.roughnessMap = (finish.mottled && roughness) || null;
    face.metalnessMap = metalness ?? null;
    face.color.set(finish.tint);
    face.roughness = finish.roughness;
    face.anisotropy = finish.anisotropy;
    face.anisotropyRotation = 0; // vertical grain: the highlight stretches across it
    face.envMapIntensity = finish.envIntensity;
    face.needsUpdate = true;
    edge.color.set(finish.tint).multiplyScalar(0.45);
    edge.envMapIntensity = finish.envIntensity * 0.6;
    invalidate();
    if (maps) requestAnimationFrame(() => requestAnimationFrame(onReady));
  }, [face, edge, maps, finish, invalidate, onReady]);

  useEffect(() => invalidate(), [theme, invalidate]);

  // Frame the board in the tall cell: it takes most of the height, sits a
  // touch high so the caption below stays clear.
  const target = useMemo(() => new THREE.Euler(), []);
  const goal = useMemo(() => new THREE.Quaternion(), []);
  useFrame((state, delta) => {
    const g = group.current;
    if (!g) return;
    const cam = state.camera as THREE.PerspectiveCamera;
    const tan = Math.tan(deg(cam.fov / 2));
    const aspect = state.size.width / state.size.height;
    const dist = Math.max(h / (2 * tan * 0.66), w / (2 * tan * aspect * 0.6));
    const lift = -h * 0.05; // board sits above center, clear of the caption
    cam.position.set(0, lift, dist);
    cam.lookAt(0, lift, 0);

    const p = pointer.current;
    target.set(REST.x + p.y * REACH.x, REST.y + p.x * REACH.y, 0);
    goal.setFromEuler(target);
    if (reduced) g.quaternion.copy(goal);
    else {
      const step = Math.min(delta, MAX_FRAME_DELTA);
      g.quaternion.slerp(goal, 1 - Math.exp(-7 * step));
      if (g.quaternion.angleTo(goal) > 1e-4) invalidate();
    }
  });

  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight
        position={[-1.2, 2.4, 3]}
        intensity={2.4}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.001}
        shadow-radius={6}
        shadow-camera-left={-0.5}
        shadow-camera-right={0.5}
        shadow-camera-top={0.5}
        shadow-camera-bottom={-0.5}
        shadow-camera-near={3}
        shadow-camera-far={5}
      />
      <group ref={group}>
        <mesh material={materials} castShadow>
          <boxGeometry args={[w, h, t]} />
        </mesh>
        {PRINTS.map((p, i) => (
          <mesh key={i} position={[p.x, p.y, t / 2 + 0.0004 + i * 0.0002]} castShadow>
            <planeGeometry args={[p.w, p.h]} />
            <meshStandardMaterial map={prints[i]} roughness={0.9} />
          </mesh>
        ))}
        <mesh position-z={-t / 2 - standoff} receiveShadow>
          <planeGeometry args={[3, 3]} />
          <shadowMaterial opacity={theme === "dark" ? 0.45 : 0.22} />
        </mesh>
      </group>
    </>
  );
}

/* ---------- tile ---------- */

export default function BoardTileView() {
  const root = useRef<HTMLDivElement>(null);
  const pointer = useRef<Pointer>({ x: 0, y: 0 });
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [choice, setChoice] = useState<(typeof FINISHES)[number]["key"]>("stainless");
  const [theme, setTheme] = useState<Theme>("light");
  const [reduced, setReduced] = useState(false);
  const invalidateRef = useRef<() => void>(() => {});

  // Browser-only state, read after mount so the island server-renders.
  useEffect(() => {
    const html = document.documentElement;
    const readTheme = () => setTheme(html.dataset.theme === "dark" ? "dark" : "light");
    readTheme();
    const mo = new MutationObserver(readTheme);
    mo.observe(html, { attributes: true, attributeFilter: ["data-theme"] });
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const readMotion = () => setReduced(mq.matches);
    readMotion();
    mq.addEventListener("change", readMotion);
    const el = root.current!;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "200px" });
    io.observe(el);
    return () => {
      mo.disconnect();
      mq.removeEventListener("change", readMotion);
      io.disconnect();
    };
  }, []);
  useEffect(() => {
    if (!near) setReady(false);
  }, [near]);

  // The pointer anywhere on the tile turns the board toward it.
  useEffect(() => {
    const el = root.current!;
    const tile = (el.closest(".lab-tile") as HTMLElement | null) ?? el;
    const move = (e: PointerEvent) => {
      const r = tile.getBoundingClientRect();
      const clamp = (v: number) => Math.max(-1, Math.min(1, v));
      pointer.current.x = clamp(((e.clientX - r.left) / r.width) * 2 - 1);
      pointer.current.y = clamp(((e.clientY - r.top) / r.height) * 2 - 1);
      invalidateRef.current();
    };
    const leave = () => {
      pointer.current.x = 0;
      pointer.current.y = 0;
      invalidateRef.current();
    };
    tile.addEventListener("pointermove", move);
    tile.addEventListener("pointerleave", leave);
    tile.addEventListener("pointercancel", leave);
    // A finger lifting lets the board settle back.
    const up = (e: PointerEvent) => e.pointerType !== "mouse" && leave();
    tile.addEventListener("pointerup", up);
    return () => {
      tile.removeEventListener("pointermove", move);
      tile.removeEventListener("pointerleave", leave);
      tile.removeEventListener("pointercancel", leave);
      tile.removeEventListener("pointerup", up);
    };
  }, []);

  const finish = FINISHES.find((f) => f.key === choice)!.finish;
  const onReady = useMemo(() => () => setReady(true), []);

  return (
    <div ref={root} className="board-tile-view">
      {near && (
        <Canvas
          className="board-tile-canvas"
          style={{ opacity: ready ? 1 : 0 }}
          frameloop="demand"
          shadows
          dpr={[1, 2]}
          gl={{ toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 1, alpha: true }}
          camera={{ fov: 18, near: 0.05, far: 20, position: [0, 0, 3] }}
          onCreated={(s) => {
            invalidateRef.current = s.invalidate;
          }}
          aria-hidden="true"
        >
          <Scene finish={finish} pointer={pointer} theme={theme} reduced={reduced} onReady={onReady} />
        </Canvas>
      )}
      <div className="board-tile-finishes" role="group" aria-label="Board finish">
        {FINISHES.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={choice === f.key}
            aria-label={f.finish.label}
            title={f.finish.label}
            onClick={() => setChoice(f.key)}
          >
            <span style={{ background: f.swatch }} />
          </button>
        ))}
      </div>
    </div>
  );
}
