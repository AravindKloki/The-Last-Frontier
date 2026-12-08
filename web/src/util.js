// Shared math helpers and the global game-state container.
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (a, b, l, dt) => lerp(a, b, 1 - Math.exp(-l * dt));
export const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };
export const dampAngle = (a, b, l, dt) => a + angDiff(a, b) * (1 - Math.exp(-l * dt));
export const dist2 = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

function hash(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}
export function noise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
export function fbm(x, y, oct = 4) {
  let s = 0, amp = 0.5, f = 1, t = 0;
  for (let i = 0; i < oct; i++) { s += noise(x * f, y * f) * amp; t += amp; amp *= 0.5; f *= 2.03; }
  return s / t;
}

// One mutable object every module shares. Filled in by main.js.
export const G = {
  time: 0, dt: 0, timeScale: 1, paused: true, mode: 'title',
  flags: {}, money: 15, rep: 0, bounty: 0, wanted: 0,
  inv: {}, journal: [], discovered: {}, quests: {}, tracked: null,
  settings: { sens: 1, invert: false, volume: 0.8, music: 0.5, quality: 'medium', fov: 70 },
  listeners: {},
};
export function on(ev, fn) { (G.listeners[ev] ||= []).push(fn); }
export function emit(ev, ...a) { for (const f of G.listeners[ev] || []) f(...a); }
