// Pooled point lights. Every lamp, campfire, floodlight and muzzle flash is a VLight: an Object3D with the
// PointLight fields the game sets (color, intensity, distance, decay) but no cost on the GPU. A fixed pool of real
// PointLights follows whichever VLights matter most near the camera this frame. The light count never changes, so
// materials never recompile, and each lit pixel loops over a handful of lights instead of one per character.
import * as THREE from '../vendor/three.module.min.js';
import { G } from './util.js';

const ALL = [];
let pool = [];
export class VLight extends THREE.Object3D {
  constructor(color = 0xffffff, intensity = 1, distance = 0, decay = 2) {
    super(); this.isVLight = true; this.color = new THREE.Color(color); this.intensity = intensity; this.distance = distance; this.decay = decay; ALL.push(this);
  }
  copy(src, rec) { super.copy(src, rec); this.color.copy(src.color); this.intensity = src.intensity; this.distance = src.distance; this.decay = src.decay; return this; }
}
export const vlight = (c, i, d, k) => new VLight(c, i, d, k);

export function initLights(scene) {
  const n = { low: 4, medium: 5, high: 6, ultra: 8 }[G.settings?.quality] || 5; // enough for your lantern plus the nearest street lamps
  pool = Array.from({ length: n }, () => { const l = new THREE.PointLight(0xffffff, 0, 10, 2); scene.add(l); return l; });
}
const shown = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
const cand = [];
export function updateLights(cam) {
  if (!pool.length) return;
  const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z;
  cand.length = 0;
  for (const v of ALL) {
    if (v.intensity <= 0.01 || !v.parent || !shown(v)) continue;
    const m = v.matrixWorld.elements, dx = m[12] - cx, dy = m[13] - cy, dz = m[14] - cz, d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    const reach = v.distance || 40; if (d > reach + 70) continue;
    // nearer and stronger lights first; a light whose radius reaches the camera wins over a brighter one far away
    v._score = d - reach * 0.6 - Math.min(v.intensity, 12) * 1.5; cand.push(v);
  }
  cand.sort((a, b) => a._score - b._score);
  for (let i = 0; i < pool.length; i++) {
    const l = pool[i], v = cand[i];
    if (!v) { l.intensity = 0; continue; }
    const m = v.matrixWorld.elements; l.position.set(m[12], m[13], m[14]);
    l.color.copy(v.color); l.intensity = v.intensity; l.distance = v.distance; l.decay = v.decay;
  }
}
