// Procedural surface detail. Every texture here is generated at load time on a canvas, so nothing is downloaded.
// Materials sample them "triplanar": projected along the three axes and blended by the surface normal. That way
// a stretched unit box (a wall, a plank, a coat) gets correctly sized wood grain or weave with no UV unwrapping.
// Static scenery is textured in world space; moving characters use model space so the pattern doesn't swim.
import * as THREE from '../vendor/three.module.min.js';
import { G } from './util.js';

const S = 256;
// tileable value noise: lattice wraps at `per` cells so the canvas repeats seamlessly
function hash(x, y, seed) { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 982451653)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967295; }
function vnoise(x, y, per, seed) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const m = (a) => ((a % per) + per) % per;
  const a = hash(m(xi), m(yi), seed), b = hash(m(xi + 1), m(yi), seed), c = hash(m(xi), m(yi + 1), seed), d = hash(m(xi + 1), m(yi + 1), seed);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
function fbm(x, y, per, oct, seed) { let s = 0, amp = 0.5, t = 0; for (let i = 0; i < oct; i++) { s += vnoise(x, y, per, seed + i) * amp; t += amp; amp *= 0.5; x *= 2; y *= 2; per *= 2; } return s / t; }

// each painter returns brightness 0..1 for pixel (u,v in 0..1); 0.5 is "no change"
const PAINT = {
  grain: (u, v) => 0.5 + (fbm(u * 8, v * 8, 8, 4, 1) - 0.5) * 0.7 + (hash((u * S) | 0, (v * S) | 0, 7) - 0.5) * 0.12,
  ground: (u, v) => {
    let b = 0.5 + (fbm(u * 6, v * 6, 6, 5, 3) - 0.5) * 0.9;
    const p = fbm(u * 24, v * 24, 24, 2, 9); if (p > 0.68) b += (p - 0.68) * 2.2; if (p < 0.3) b -= (0.3 - p) * 1.2; // pebbles & hollows
    return b + (hash((u * S) | 0, (v * S) | 0, 4) - 0.5) * 0.16;
  },
  rock: (u, v) => {
    let b = 0.5 + (fbm(u * 5, v * 5, 5, 5, 11) - 0.5) * 0.8;
    const c = Math.abs(fbm(u * 4, v * 4, 4, 3, 21) - 0.5); if (c < 0.03) b -= (0.03 - c) * 9; // cracks
    return b + (fbm(u * 2, v * 9, 2, 3, 31) - 0.5) * 0.3; // strata
  },
  plank: (u, v) => {
    const rows = 8, r = Math.floor(v * rows), fv = v * rows - r, off = hash(r, 0, 5);
    const seam = ((u + off) * 2) % 1;
    let b = 0.52 + (hash(r, 1, 6) - 0.5) * 0.22 + (fbm(u * 3 + off * 10, v * 40, 3, 4, 13) - 0.5) * 0.45;
    if (fv < 0.07 || fv > 0.95) b -= 0.32; if (seam < 0.012) b -= 0.28;
    const knot = vnoise(u * 10 + r * 3.1, fv * 2, 10, 17); if (knot > 0.86) b -= (knot - 0.86) * 3;
    return b;
  },
  shingle: (u, v) => {
    const rows = 10, r = Math.floor(v * rows), fv = v * rows - r, cols = 8, uu = u * cols + (r % 2) * 0.5, c = Math.floor(uu), fu = uu - c;
    let b = 0.55 + (hash(c % cols, r, 8) - 0.5) * 0.3 - fv * 0.25 + (fbm(u * 16, v * 16, 16, 3, 19) - 0.5) * 0.3;
    if (fu < 0.05 || fu > 0.96) b -= 0.25; if (fv > 0.9) b -= 0.3;
    return b;
  },
  cloth: (u, v) => {
    const wx = Math.sin(u * S * Math.PI * 0.5), wy = Math.sin(v * S * Math.PI * 0.5);
    return 0.5 + wx * wy * 0.1 + (fbm(u * 6, v * 6, 6, 3, 23) - 0.5) * 0.5 + (fbm(u * 40, v * 2, 40, 2, 29) - 0.5) * 0.18;
  },
  skin: (u, v) => 0.5 + (fbm(u * 10, v * 10, 10, 3, 41) - 0.5) * 0.25,
  bark: (u, v) => 0.5 + (fbm(u * 18, v * 2, 18, 4, 43) - 0.5) * 1.1 + (fbm(u * 4, v * 4, 4, 2, 47) - 0.5) * 0.3,
  leaf: (u, v) => { const f = fbm(u * 10, v * 10, 10, 4, 53); return 0.5 + (f - 0.5) * 1.2 + (hash((u * S) | 0, (v * S) | 0, 2) > 0.92 ? 0.2 : 0); },
  metal: (u, v) => 0.5 + (fbm(u * 2, v * 60, 2, 3, 59) - 0.5) * 0.35 + (fbm(u * 6, v * 6, 6, 3, 61) - 0.5) * 0.25,
};
const TEX = {};
export function surfaceTex(kind) {
  if (TEX[kind]) return TEX[kind];
  const c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), img = x.createImageData(S, S), f = PAINT[kind] || PAINT.grain;
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const b = Math.max(0, Math.min(1, f(i / S, j / S))) * 255, k = (j * S + i) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = b; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return (TEX[kind] = t);
}

// metres covered by one tile, and contrast, per kind
const SPEC = { grain: [1.6, 0.35], ground: [7, 0.55], rock: [6, 0.6], plank: [2.4, 0.55], shingle: [2.2, 0.5], cloth: [0.45, 0.5], skin: [0.6, 0.25], bark: [1.4, 0.6], leaf: [3, 0.45], metal: [2, 0.4] };

// Patch a Lambert/Phong/Standard material with triplanar detail. opts: {local, macro, scale, k}
// low graphics: one texture lookup instead of three (read when each material is made, after settings load)
export function triplanar(m, kind, opts = {}) {
  const LOW = G.settings?.quality === 'low';
  const [tile, k] = SPEC[kind] || SPEC.grain;
  const u = { tpMap: { value: surfaceTex(kind) }, tpScale: { value: 1 / (opts.scale || tile) }, tpK: { value: opts.k ?? k } };
  const local = !!opts.local, macro = !!opts.macro;
  m.userData.tp = u;
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = 'varying vec3 vTpPos; varying vec3 vTpN;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 tpW = vec4(transformed, 1.0); vec3 tpN = objectNormal;
      ${local ? '' : `#ifdef USE_INSTANCING
        tpW = instanceMatrix * tpW; tpN = mat3(instanceMatrix) * tpN;
      #endif
      tpW = modelMatrix * tpW; tpN = mat3(modelMatrix) * tpN;`}
      vTpPos = tpW.xyz; vTpN = tpN;`);
    sh.fragmentShader = 'uniform sampler2D tpMap; uniform float tpScale; uniform float tpK; varying vec3 vTpPos; varying vec3 vTpN;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      {
        vec3 tw = pow(abs(normalize(vTpN)), vec3(4.0)); tw /= (tw.x + tw.y + tw.z + 1e-5);
        vec3 p = vTpPos * tpScale;
        ${LOW ? `float t = texture2D(tpMap, tw.y > 0.5 ? p.xz : tw.x > tw.z ? p.zy : p.xy).r;` // one lookup on low-end GPUs
        : `float t = texture2D(tpMap, p.zy).r * tw.x + texture2D(tpMap, p.xz).r * tw.y + texture2D(tpMap, p.xy).r * tw.z;`}
        float fadeK = 1.0 - smoothstep(45.0, 170.0, length(vViewPosition)); // fine detail fades out before it can alias
        float d = 1.0 + (t * 2.0 - 1.0) * tpK * fadeK;
        ${macro ? 'd *= 0.86 + texture2D(tpMap, p.xz * 0.071 + 0.37).r * 0.28;' : ''}
        diffuseColor.rgb *= d;
      }`);
  };
  m.customProgramCacheKey = () => `tp${local ? 'L' : 'W'}${macro ? 'M' : ''}${LOW ? 'q' : ''}`;
  return m;
}

// Tileable normal map for water ripples, built from the same noise.
export function waterNormals() {
  const N = 256, c = document.createElement('canvas'); c.width = c.height = N;
  const x = c.getContext('2d'), img = x.createImageData(N, N);
  const h = (i, j) => fbm(i / N * 6, j / N * 6, 6, 4, 71) + fbm(i / N * 13, j / N * 13, 13, 2, 73) * 0.4;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const dx = (h(i + 1, j) - h(i - 1, j)) * 6, dy = (h(i, j + 1) - h(i, j - 1)) * 6, k = (j * N + i) * 4;
    const l = Math.hypot(dx, dy, 1);
    img.data[k] = (-dx / l * 0.5 + 0.5) * 255; img.data[k + 1] = (-dy / l * 0.5 + 0.5) * 255; img.data[k + 2] = (1 / l * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}
