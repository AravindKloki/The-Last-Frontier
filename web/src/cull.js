// Distance culling. Every object placed directly in the scene gets a draw distance from its size (a crate ~150 m,
// a house ~360 m, people 220 m). Beyond it the object's meshes leave render layer 0, so the GPU skips them,
// without touching `.visible`, which the game itself uses to show and hide things. Long lenses (narrow field of
// view, as in cutscenes) see further, so the distance stretches with zoom.
import * as THREE from '../vendor/three.module.min.js';
import { G } from './util.js';

const list = [], seen = new WeakSet(), box = new THREE.Box3(), sph = new THREE.Sphere();
let scene = null, timer = 0;
export const NO_CULL = (o) => { o.userData.noCull = true; return o; };

function register(o) {
  seen.add(o);
  if (o.userData.noCull || o.isLight || o.isCamera || o.isInstancedMesh || o.isPoints || o.isSprite) return;
  let r;
  if (o.userData.rig || o.isSkinnedMesh) r = 1.2;
  else { box.setFromObject(o); if (box.isEmpty()) return; box.getBoundingSphere(sph); r = sph.radius; }
  if (r > 60) return; // terrain, water, sky, landmarks: always drawn (landmarks run their own level of detail)
  const qk = G.settings?.quality === 'low' ? 0.7 : 1; // low-end: draw small things less far
  list.push({ o, max: Math.min(900, Math.max(o.userData.rig ? 220 : 150, r * 45)) * qk, on: true });
}
function setOn(e, on) {
  e.on = on;
  e.o.traverse((m) => { if (m.isMesh || m.isLine || m.isPoints) m.layers.mask = on ? 1 : 0; });
}
export function initCull(sc) { scene = sc; }
export function updateCull(dt, cam) {
  if (!scene || (timer -= dt) > 0) return; timer = 0.35;
  for (const o of scene.children) if (!seen.has(o)) register(o);
  const zoom = Math.max(1, 55 / (cam.fov || 55)), cx = cam.position.x, cz = cam.position.z;
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    if (!e.o.parent) { list.splice(i, 1); continue; }
    const p = e.o.position, d = Math.hypot(p.x - cx, p.z - cz), lim = e.max * zoom;
    const on = e.on ? d < lim * 1.08 : d < lim;
    if (on !== e.on) setOn(e, on);
  }
}
// everything back on (used before taking a wide screenshot or when the view jumps far away)
export function uncullAll() { for (const e of list) if (!e.on) setOn(e, true); timer = 0; }
G.uncullAll = uncullAll;
// re-evaluate on the next frame (after a camera cut)
export function recull() { timer = 0; }
G.recull = recull;
