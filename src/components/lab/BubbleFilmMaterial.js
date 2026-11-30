// Ported unchanged in substance from the Binu design lab
// (design-lab/bubble/bubbleMaterial.js); see BubbleFilm.js for the scene.
//
// Soap-bubble shell material.
//
// Physics, in order of how much they matter to "looks real":
//   1. The film is ~1 µm thick, so it does NOT refract. Whatever is inside is
//      seen undistorted; the shell only ADDS reflected light (and dims the
//      background by the fraction it reflects).
//   2. Reflectance is thin-film interference, looked up from a table built
//      once in thinFilmLut.js (spectral Airy reflectance → CIE → RGB).
//      Max reflectance head-on is ~8%, rising toward the rim (Fresnel).
//   3. Film thickness drains with gravity (thin top, thick bottom) and swirls.
//   4. Two surfaces: the front shell reflects the room upright, the inside of
//      the back shell reflects it smaller and inverted. Same material, drawn
//      twice (BackSide first, FrontSide last), normals flipped for the inside.
//
// Each shell is drawn in two passes so it works on ANY background:
//   transmit: framebuffer *= (1 - reflectance)   (multiply blend)
//   reflect:  framebuffer += reflected light     (additive blend)
// A single alpha can't do this: on white, a real bubble shows the
// complementary colours of what it reflects, per channel.

import * as THREE from "three";
import { LUT_MAX_THICKNESS_NM } from "./BubbleFilmLut.js";

const vertexShader = /* glsl */ `
  attribute float aPhase;
  attribute float aEnvRot;    // per-bubble turn of the room, so no two reflect identically
  attribute float aStrength;  // 1 for products, lower for empty decoration

  uniform float uTime;
  uniform float uWobble;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying float vPhase;
  varying float vEnvRot;
  varying float vStrength;

  // Low-frequency surface wobble: a few travelling sine waves over the sphere.
  float wobbleField(vec3 p, float t, float ph) {
    return sin(p.x * 2.1 + t * 1.30 + ph)       * 0.50
         + sin(p.y * 2.7 - t * 1.10 + ph * 1.7) * 0.35
         + sin(p.z * 3.3 + t * 0.85 + ph * 2.3) * 0.25;
  }

  void main() {
    vPhase = aPhase;
    vEnvRot = aEnvRot;
    vStrength = aStrength;
    vec3 p = position;
    vec3 n = normalize(normal);

    float t = uTime;
    float w = wobbleField(p, t, aPhase);
    p += n * w * uWobble;

    // Perturb the normal with the field's gradient (finite differences) so the
    // reflections wobble too, not just the silhouette.
    float e = 0.02;
    vec3 tx = normalize(cross(n, vec3(0.0, 1.0, 0.0001)));
    vec3 ty = normalize(cross(n, tx));
    float gx = (wobbleField(position + tx * e, t, aPhase) - w) / e;
    float gy = (wobbleField(position + ty * e, t, aPhase) - w) / e;
    n = normalize(n - (tx * gx + ty * gy) * uWobble);

    vLocalPos = position;
    vec4 world = modelMatrix * instanceMatrix * vec4(p, 1.0);
    vWorldPos = world.xyz;
    vWorldNormal = normalize(mat3(modelMatrix * instanceMatrix) * n);
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

const fragmentShader = /* glsl */ `
  #include <common>

  uniform sampler2D uEnv;
  uniform float uEnvIntensity;
  uniform float uEnvRotation;
  uniform float uEnvFloor;      // black point: only light brighter than this reflects strongly
  uniform float uBandStretch;   // >1 flattens swirl into horizontal bands

  uniform float uTime;
  uniform float uThickTop;      // nm, film thickness at the crown
  uniform float uThickBottom;   // nm, at the base (film drains downward)
  uniform float uDrainCurve;    // shape of the top→bottom gradient
  uniform float uSwirlAmount;   // nm of thickness variation from the swirl
  uniform float uSwirlScale;
  uniform float uSwirlSpeed;
  uniform sampler2D uFilmLut;
  uniform float uLutMaxThickness;

  uniform float uReflectBoost;  // artistic: real film peaks at ~8%
  uniform float uDim;           // how much the film darkens what is behind
  uniform float uHaze;          // milky veil (pastel reference)
  uniform float uRimWidth;      // extra brightening of the outline
  uniform float uIsInner;
  uniform float uEnvVariety;    // scales the per-bubble room rotation

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;
  varying float vPhase;
  varying float vEnvRot;
  varying float vStrength;

  // ---- simplex noise (Stefan Gustavson / Ashima Arts, MIT) -----------------
  vec4 permute(vec4 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + 2.0 * C.xxx;
    vec3 x3 = x0 - 1.0 + 3.0 * C.xxx;
    i = mod(i, 289.0);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 1.0 / 7.0;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fbm(vec3 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 3; i++) { s += a * snoise(p); p *= 2.03; a *= 0.45; }
    return s;
  }

  // ---- film thickness field (nm) -------------------------------------------
  float filmThickness(vec3 lp, float t) {
    // Gravity drainage: 0 at the crown, 1 at the base.
    float h = clamp(1.0 - (lp.y * 0.5 + 0.5), 0.0, 1.0);
    h = pow(h, uDrainCurve);
    float base = mix(uThickTop, uThickBottom, h);

    // Swirl: rotate the lookup around the vertical axis at a speed that itself
    // varies with height, then domain-warp. Gives the slow marbled flow.
    float ang = t * uSwirlSpeed * (0.6 + 0.8 * h);
    float c = cos(ang), s = sin(ang);
    vec3 q = vec3(c * lp.x - s * lp.z, lp.y * uBandStretch, s * lp.x + c * lp.z) * uSwirlScale;
    q += vPhase;
    // One-octave warp (2 noise calls) + 3-octave field = 5 noise calls/pixel.
    vec2 warp = vec2(snoise(q * 0.7 + vec3(0.0, t * 0.05, 0.0)),
                     snoise(q * 0.7 + vec3(5.2, 1.3, 2.8)));
    float n = fbm(q + 1.6 * vec3(warp, warp.x * 0.5));
    return max(base + n * uSwirlAmount, 0.0);
  }

  // Thin-film reflectance from the precomputed table (see thinFilmLut.js):
  // u = cos(incidence), v = thickness / LUT_MAX_THICKNESS_NM.
  vec3 thinFilm(float cosI, float d) {
    return texture2D(uFilmLut, vec2(cosI, d / uLutMaxThickness)).rgb;
  }

  vec3 sampleEnv(vec3 dir) {
    float rot = uEnvRotation + vEnvRot * uEnvVariety;
    float c = cos(rot), s = sin(rot);
    dir = vec3(c * dir.x + s * dir.z, dir.y, -s * dir.x + c * dir.z);
    vec3 e = texture2D(uEnv, equirectUv(normalize(dir))).rgb;
    // Soft black point: dim surroundings fade out, windows and lamps stay.
    float l = dot(e, vec3(0.2126, 0.7152, 0.0722));
    float keep = smoothstep(uEnvFloor * 0.5, uEnvFloor * 1.5 + 1e-4, l);
    return e * mix(0.025, 1.0, keep) * uEnvIntensity;
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    // Inside of the back shell: the surface facing us has the inward normal.
    // (Not gl_FrontFacing: three.js flips the winding for BackSide materials,
    // so the far faces report as front-facing.)
    if (uIsInner > 0.5) N = -N;
    // Orthographic (the 2D field): every bubble is seen head-on, like a DOM
    // element would be. Perspective: from the camera position.
    vec3 V = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(cameraPosition - vWorldPos);
    float cosI = clamp(dot(N, V), 0.001, 1.0);

    float d = filmThickness(vLocalPos, uTime);
    vec3 film = thinFilm(cosI, d);            // reflectance per channel
    vec3 env = sampleEnv(reflect(-V, N));

    vec3 boost = film * uReflectBoost * vStrength;
    // Thin bright outline: grazing angles of the front surface.
    float rim = pow(1.0 - cosI, 6.0) * uRimWidth * vStrength * (1.0 - uIsInner);
    // Milky veil (scattering in the film), front only, stronger toward the rim.
    float haze = uHaze * vStrength * (1.0 - uIsInner) * mix(0.6, 1.0, 1.0 - cosI);

  #ifdef TRANSMIT_PASS
    // What the film lets through: white minus what it reflects. Multiplied
    // onto whatever is behind, so on a light background the bubble shows the
    // complementary colours and a faint outline, like a real one does.
    vec3 T = 1.0 - clamp(boost * uDim + film * rim * 2.0 + haze * 0.4, 0.0, 1.0);
    if (uIsInner > 0.5) T = mix(vec3(1.0), T, 0.75);
    gl_FragColor = vec4(T, 1.0);
    #include <colorspace_fragment>
  #else
    // What the film reflects, added on top.
    vec3 reflected = env * boost + env * film * rim * 4.0;
    // Inner surface is seen through the front film, slightly attenuated.
    if (uIsInner > 0.5) reflected *= 0.75;
    reflected += vec3(haze);
    gl_FragColor = vec4(reflected, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  #endif
  }
`;

// pass: "transmit" multiplies the framebuffer by the film's transmittance;
// "reflect" adds the reflected light. Draw transmit before reflect.
export function createBubbleMaterial({ envTexture, filmLut, inner, pass }) {
  const transmit = pass === "transmit";
  return new THREE.ShaderMaterial({
    vertexShader,
    fragmentShader,
    defines: transmit ? { TRANSMIT_PASS: "" } : {},
    uniforms: {
      uEnv: { value: envTexture },
      uEnvIntensity: { value: 1 },
      uEnvRotation: { value: 0 },
      uEnvFloor: { value: 0.5 },
      uBandStretch: { value: 2.0 },
      uTime: { value: 0 },
      uWobble: { value: 0.012 },
      uThickTop: { value: 250 },
      uThickBottom: { value: 750 },
      uDrainCurve: { value: 1.4 },
      uSwirlAmount: { value: 260 },
      uSwirlScale: { value: 1.3 },
      uSwirlSpeed: { value: 0.15 },
      uFilmLut: { value: filmLut },
      uLutMaxThickness: { value: LUT_MAX_THICKNESS_NM },
      uReflectBoost: { value: 5 },
      uDim: { value: 0.6 },
      uHaze: { value: 0 },
      uRimWidth: { value: 1 },
      uIsInner: { value: inner ? 1 : 0 },
      uEnvVariety: { value: 1 },
    },
    side: inner ? THREE.BackSide : THREE.FrontSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    // transmit: dst * src      reflect: dst + src      (alpha left untouched)
    blendSrc: transmit ? THREE.DstColorFactor : THREE.OneFactor,
    blendDst: transmit ? THREE.ZeroFactor : THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor,
    blendDstAlpha: THREE.OneFactor,
  });
}

// Uniforms the two shells share; the GUI writes these to both materials.
export const SHARED_UNIFORMS = [
  "uEnvIntensity", "uEnvRotation", "uEnvFloor", "uBandStretch", "uWobble", "uThickTop", "uThickBottom",
  "uDrainCurve", "uSwirlAmount", "uSwirlScale", "uSwirlSpeed",
  "uReflectBoost", "uDim", "uHaze", "uRimWidth", "uEnvVariety",
];
