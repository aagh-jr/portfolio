// The Bubble tile's scene: one soap bubble and two small ones, drawn with the
// thin-film shell material from the Binu design lab (BubbleFilmMaterial.js +
// BubbleFilmLut.js). mountBubble(host) puts a canvas in `host` and returns a
// function that tears it all down.
//
// Kept cheap for a tile: pixel ratio capped at 1.5, the loop only runs while
// the tile is on screen and the tab is visible, and under reduced motion it
// draws a single still frame. The room the bubble reflects is generated here
// (a few bright windows on a dark equirect), so there is no HDR to download.
// The background is drawn IN the canvas, like the lab does, so the transmit
// pass has real pixels to tint: its two colours come from the host's
// --bubble-bg-a / --bubble-bg-b, which change with the theme.

import * as THREE from "three";
import { createBubbleMaterial } from "./BubbleFilmMaterial.js";
import { buildThinFilmLut } from "./BubbleFilmLut.js";

const FOV = 30;
const CAMERA_Z = 6;
// Bubbles in screen terms: centre (u, v) as fractions of the tile, radius as
// a fraction of its height. The bottom left stays clear for the caption.
const BUBBLES = [
  { u: 0.6, v: 0.45, r: 0.3, phase: 0, envRot: 0, strength: 1, drift: 1, follow: 0.09 },
  { u: 0.2, v: 0.25, r: 0.085, phase: 37.1, envRot: 2.1, strength: 0.85, drift: 1.6, follow: -0.05 },
  { u: 0.88, v: 0.8, r: 0.05, phase: 71.7, envRot: 4.2, strength: 0.8, drift: 2.2, follow: -0.08 },
];

// Film settings per theme. Dark: thin, saturated film that mostly adds light
// (the lab's "Iridescent" preset). Light: the film dims what is behind it
// more, so the complementary colours read on the pale tile.
const LOOKS = {
  dark: {
    uThickTop: 260, uThickBottom: 760, uDrainCurve: 1.3, uSwirlAmount: 260,
    uSwirlScale: 0.7, uBandStretch: 2.2, uSwirlSpeed: 0.12, uReflectBoost: 4.2, uDim: 0.5,
    uHaze: 0.03, uRimWidth: 1.3, uEnvIntensity: 1.2, uEnvFloor: 0.5,
  },
  light: {
    uThickTop: 700, uThickBottom: 1300, uDrainCurve: 1.0, uSwirlAmount: 220,
    uSwirlScale: 0.6, uBandStretch: 1.6, uSwirlSpeed: 0.08, uReflectBoost: 2.6, uDim: 0.9,
    uHaze: 0.05, uRimWidth: 0.9, uEnvIntensity: 1.3, uEnvFloor: 0.8,
  },
};

// A dark room with a tall window, a softbox and a strip light, as linear HDR
// values in an equirect. Only the bright parts end up in the reflection.
function buildRoom(washAmount) {
  const W = 256, H = 128;
  const data = new Uint16Array(W * H * 4);
  const box = (x, y, cx, cy, w, h, soft) => {
    const dx = Math.max(Math.abs(x - cx) - w, 0), dy = Math.max(Math.abs(y - cy) - h, 0);
    return Math.exp(-(dx * dx + dy * dy) / (soft * soft));
  };
  for (let j = 0; j < H; j++) {
    const y = j / (H - 1); // 0 = straight up
    for (let i = 0; i < W; i++) {
      const x = i / W;
      // Faint sky-to-floor gradient so the dark parts are not dead black.
      const base = 0.05 + 0.08 * (1 - y);
      const win = 5 * box(x, y, 0.62, 0.34, 0.022, 0.07, 0.008);      // tall window
      const win2 = 3.5 * box(x, y, 0.68, 0.35, 0.012, 0.065, 0.008);  // its neighbour
      const soft = 3 * box(x, y, 0.2, 0.42, 0.025, 0.035, 0.02);      // softbox
      const strip = 2 * box(x, y, 0.42, 0.14, 0.06, 0.006, 0.006);    // ceiling strip
      // A broad, soft wash over the upper half, so on the dark tile the swirl
      // shows across the whole film, not just in the window highlights. (Off
      // on the light tile, where it would read as a white cloud.)
      const wash = washAmount * box(x, y, 0.45, 0.3, 0.2, 0.04, 0.16);
      const o = (j * W + i) * 4;
      const r = wash + base + win + win2 + soft * 1.0 + strip;
      const g = wash + base + win + win2 + soft * 0.96 + strip;
      const b = wash * 1.05 + base * 1.15 + win * 1.04 + win2 + soft * 0.9 + strip;
      data[o] = THREE.DataUtils.toHalfFloat(r);
      data[o + 1] = THREE.DataUtils.toHalfFloat(g);
      data[o + 2] = THREE.DataUtils.toHalfFloat(b);
      data[o + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.flipY = false;
  tex.needsUpdate = true;
  return tex;
}

const backdropVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
const backdropFragment = /* glsl */ `
  uniform vec3 uA;
  uniform vec3 uB;
  uniform float uAspect;
  varying vec2 vUv;
  void main() {
    // Soft light from the upper left, falling off to the edge colour.
    vec2 p = (vUv - vec2(0.3, 0.78)) * vec2(uAspect, 1.0);
    float k = smoothstep(0.0, 1.35, length(p));
    gl_FragColor = vec4(mix(uA, uB, k), 1.0);
    #include <colorspace_fragment>
  }
`;

export function mountBubble(host) {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "low-power" });
  } catch {
    return () => {};
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.autoClear = true;
  const canvas = renderer.domElement;
  canvas.setAttribute("aria-hidden", "true");
  host.appendChild(canvas);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
  camera.position.set(0, 0, CAMERA_Z);

  // Backdrop: a full-screen triangle pair drawn first.
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: backdropVertex,
      fragmentShader: backdropFragment,
      uniforms: { uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uAspect: { value: 1 } },
      depthTest: false,
      depthWrite: false,
    }),
  );
  backdrop.frustumCulled = false;
  backdrop.renderOrder = -1;
  scene.add(backdrop);

  const rooms = { light: buildRoom(0), dark: buildRoom(0.8) };
  const filmLut = buildThinFilmLut(1.33);
  const sphere = new THREE.SphereGeometry(1, 64, 40);
  const n = BUBBLES.length;
  sphere.setAttribute("aPhase", new THREE.InstancedBufferAttribute(Float32Array.from(BUBBLES, (b) => b.phase), 1));
  sphere.setAttribute("aEnvRot", new THREE.InstancedBufferAttribute(Float32Array.from(BUBBLES, (b) => b.envRot), 1));
  sphere.setAttribute("aStrength", new THREE.InstancedBufferAttribute(Float32Array.from(BUBBLES, (b) => b.strength), 1));

  // Back to front: inner transmit, inner reflect, outer transmit, outer reflect.
  const shells = [
    { inner: true, pass: "transmit" },
    { inner: true, pass: "reflect" },
    { inner: false, pass: "transmit" },
    { inner: false, pass: "reflect" },
  ].map(({ inner, pass }, order) => {
    const mesh = new THREE.InstancedMesh(sphere, createBubbleMaterial({ envTexture: rooms.light, filmLut, inner, pass }), n);
    mesh.renderOrder = order;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  });
  const materials = shells.map((m) => m.material);
  for (const m of materials) m.uniforms.uEnvRotation.value = 0.6;

  // ---- theme
  function applyTheme() {
    const cs = getComputedStyle(host);
    const a = cs.getPropertyValue("--bubble-bg-a").trim() || "#e8edf0";
    const b = cs.getPropertyValue("--bubble-bg-b").trim() || "#cdd6db";
    backdrop.material.uniforms.uA.value.set(a);
    backdrop.material.uniforms.uB.value.set(b);
    const theme = document.documentElement.dataset.theme === "dark" ? "dark" : "light";
    const look = LOOKS[theme];
    for (const m of materials) {
      for (const k in look) m.uniforms[k].value = look[k];
      m.uniforms.uEnv.value = rooms[theme];
    }
  }
  applyTheme();

  // ---- size
  let halfW = 1, halfH = 1;
  function resize() {
    const w = Math.max(host.clientWidth, 1), h = Math.max(host.clientHeight, 1);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    halfH = Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAMERA_Z;
    halfW = halfH * camera.aspect;
    backdrop.material.uniforms.uAspect.value = camera.aspect;
  }
  resize();

  // ---- pointer: the bubbles lean toward it (small ones drift the other
  // way, for depth), and a quick pass makes the film shiver.
  const pointer = { x: 0, y: 0, tx: 0, ty: 0, energy: 0 };
  function onMove(e) {
    const r = host.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    const dx = x - pointer.tx, dy = y - pointer.ty;
    pointer.energy = Math.min(pointer.energy + Math.hypot(dx, dy) * 0.6, 1);
    pointer.tx = Math.max(-1, Math.min(1, x));
    pointer.ty = Math.max(-1, Math.min(1, y));
  }
  function onLeave() { pointer.tx = 0; pointer.ty = 0; }
  host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerleave", onLeave);

  // ---- frame
  const tmp = new THREE.Object3D();
  const STILL_T = 9.5; // a moment where the swirl looks good, for reduced motion
  function draw(t, still) {
    if (!still) {
      pointer.x += (pointer.tx - pointer.x) * 0.06;
      pointer.y += (pointer.ty - pointer.y) * 0.06;
      pointer.energy *= 0.95;
    }
    const wobble = 0.01 + pointer.energy * 0.035;
    for (const m of materials) {
      m.uniforms.uTime.value = t;
      m.uniforms.uWobble.value = wobble;
    }
    BUBBLES.forEach((b, i) => {
      const d = still ? 0 : b.drift;
      const x = (b.u - 0.5) * 2 * halfW + Math.sin(t * 0.31 * d + b.phase) * 0.05 * d + pointer.x * b.follow * halfW;
      const y = (0.5 - b.v) * 2 * halfH + Math.sin(t * 0.47 * d + b.phase * 1.3) * 0.07 * d + pointer.y * b.follow * halfH;
      tmp.position.set(x, y, 0);
      tmp.rotation.set(-pointer.y * 0.25, pointer.x * 0.35 + t * 0.03, 0);
      tmp.scale.setScalar(b.r * 2 * halfH * (1 + Math.sin(t * 0.9 + b.phase) * 0.008));
      tmp.updateMatrix();
      for (const s of shells) s.setMatrixAt(i, tmp.matrix);
    });
    for (const s of shells) s.instanceMatrix.needsUpdate = true;
    renderer.render(scene, camera);
  }

  // ---- loop, only while visible
  let raf = 0, onScreen = false, started = false;
  let last = performance.now(), time = STILL_T;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    time += Math.min((now - last) / 1000, 0.05);
    last = now;
    draw(time, false);
  }
  function update() {
    const run = onScreen && !document.hidden && !reduced.matches;
    if (run && !raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    } else if (!run && raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
    if (!run) draw(reduced.matches ? STILL_T : time, reduced.matches);
    if (!started) {
      started = true;
      host.classList.add("is-live");
    }
  }

  const io = new IntersectionObserver(([e]) => { onScreen = e.isIntersecting; update(); });
  io.observe(host);
  const ro = new ResizeObserver(() => { resize(); if (!raf) draw(reduced.matches ? STILL_T : time, reduced.matches); });
  ro.observe(host);
  const mo = new MutationObserver(() => { applyTheme(); if (!raf) draw(reduced.matches ? STILL_T : time, reduced.matches); });
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  document.addEventListener("visibilitychange", update);
  reduced.addEventListener("change", update);
  update();

  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    ro.disconnect();
    mo.disconnect();
    document.removeEventListener("visibilitychange", update);
    reduced.removeEventListener("change", update);
    host.removeEventListener("pointermove", onMove);
    host.removeEventListener("pointerleave", onLeave);
    sphere.dispose();
    backdrop.geometry.dispose();
    backdrop.material.dispose();
    for (const m of materials) m.dispose();
    rooms.light.dispose();
    rooms.dark.dispose();
    filmLut.dispose();
    renderer.dispose();
    canvas.remove();
  };
}
