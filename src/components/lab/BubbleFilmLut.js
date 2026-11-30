// Ported from the Binu design lab (design-lab/bubble/thinFilmLut.js), with a
// coarser table: a single small bubble does not need 3 nm steps.
//
// Thin-film reflectance lookup table: (cos of incidence angle, film thickness)
// → linear-RGB reflectance. Computed once on the CPU so the shader does one
// texture read instead of a 16-wavelength loop per pixel, per pass.
//
// Physics: Airy reflectance of a symmetric soap film (air | film n | air),
// averaged over s and p polarisation, integrated over 400–700 nm with the
// CIE 1931 colour-matching functions (Wyman, Sloan & Shirley 2013 fit), then
// normalised so a spectrally flat reflectance k comes out as grey k.

import * as THREE from "three";

export const LUT_MAX_THICKNESS_NM = 3000;
const ANGLE_SAMPLES = 64;  // u: cos(incidence) 0 → 1
const THICKNESS_SAMPLES = 512; // v: 0 → 3000 nm (~6 nm per texel)
const WAVELENGTHS = 24;

function g(x, mu, s1, s2) {
  const t = (x - mu) / (x < mu ? s1 : s2);
  return Math.exp(-0.5 * t * t);
}
function cie(l) {
  return [
    1.056 * g(l, 599.8, 37.9, 31.0) + 0.362 * g(l, 442.0, 16.0, 26.7) - 0.065 * g(l, 501.1, 20.4, 26.2),
    0.821 * g(l, 568.8, 46.9, 40.5) + 0.286 * g(l, 530.9, 16.3, 31.1),
    1.217 * g(l, 437.0, 11.8, 36.0) + 0.681 * g(l, 459.0, 26.0, 13.8),
  ];
}
function xyzToLinearSRGB([x, y, z]) {
  return [
    3.2406 * x - 1.5372 * y - 0.4986 * z,
    -0.9689 * x + 1.8758 * y + 0.0415 * z,
    0.0557 * x - 0.204 * y + 1.057 * z,
  ];
}
function airy(r, delta) {
  const r2 = r * r, cd = Math.cos(delta);
  return (2 * r2 * (1 - cd)) / (1 + r2 * r2 - 2 * r2 * cd);
}

export function buildThinFilmLut(filmIOR = 1.33) {
  const lambdas = Array.from({ length: WAVELENGTHS }, (_, i) => 400 + (300 * (i + 0.5)) / WAVELENGTHS);
  const cmf = lambdas.map(cie);
  const whiteXYZ = cmf.reduce((a, w) => [a[0] + w[0], a[1] + w[1], a[2] + w[2]], [0, 0, 0]);
  const white = xyzToLinearSRGB(whiteXYZ);

  const data = new Uint16Array(ANGLE_SAMPLES * THICKNESS_SAMPLES * 4);
  const n = filmIOR;
  for (let j = 0; j < THICKNESS_SAMPLES; j++) {
    const d = (j / (THICKNESS_SAMPLES - 1)) * LUT_MAX_THICKNESS_NM;
    for (let i = 0; i < ANGLE_SAMPLES; i++) {
      const cosI = Math.max(i / (ANGLE_SAMPLES - 1), 0.001);
      const sinI2 = 1 - cosI * cosI;
      const cosT = Math.sqrt(Math.max(1 - sinI2 / (n * n), 0));
      const rs = (cosI - n * cosT) / (cosI + n * cosT);
      const rp = (n * cosI - cosT) / (n * cosI + cosT);
      const xyz = [0, 0, 0];
      for (let k = 0; k < WAVELENGTHS; k++) {
        const delta = (4 * Math.PI * n * d * cosT) / lambdas[k];
        const R = 0.5 * (airy(rs, delta) + airy(rp, delta));
        xyz[0] += R * cmf[k][0]; xyz[1] += R * cmf[k][1]; xyz[2] += R * cmf[k][2];
      }
      const rgb = xyzToLinearSRGB(xyz);
      const o = (j * ANGLE_SAMPLES + i) * 4;
      for (let c = 0; c < 3; c++) data[o + c] = THREE.DataUtils.toHalfFloat(Math.max(rgb[c] / white[c], 0));
      data[o + 3] = THREE.DataUtils.toHalfFloat(1);
    }
  }
  const tex = new THREE.DataTexture(data, ANGLE_SAMPLES, THICKNESS_SAMPLES, THREE.RGBAFormat, THREE.HalfFloatType);
  tex.magFilter = tex.minFilter = THREE.LinearFilter;
  tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.colorSpace = THREE.NoColorSpace;
  tex.needsUpdate = true;
  return tex;
}
