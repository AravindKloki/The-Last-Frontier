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
  if (o.userData.noCull || o.isLight || o.isCamera || o.isPoints || o.isSprite) return;
  const qk = G.settings?.quality === 'low' ? 0.7 : G.settings?.quality === 'medium' ? 0.85 : 1; // low-end: draw things less far
  if (o.isInstancedMesh) { // a compact cluster (one site, one grove) is culled as a whole; world-wide scatter runs its own near/far sets
    if (!o.boundingSphere) o.computeBoundingSphere();
    const r = o.boundingSphere.radius; if (r > 150) return;
    list.push({ o, off: o.boundingSphere.center.clone().applyMatrix4(o.matrixWorld).sub(o.position), r, max: (o.userData.site ? 420 : 360) * qk + r, on: true }); return;
  }
  let r;
  if (o.userData.rig || o.isSkinnedMesh) r = 1.2;
  else { box.setFromObject(o); if (box.isEmpty()) return; box.getBoundingSphere(sph); r = sph.radius; }
  if (r > 250) return; // terrain, water, sky, the great landmarks: always drawn (landmarks run their own level of detail)
  if (r > 60) { list.push({ o, off: sph.center.clone().sub(o.position), r, max: (420 + r * 1.5) * qk, on: true }); return; } // walled sites, orchards, big set pieces
  list.push({ o, r, max: Math.min(900, Math.max(o.userData.rig ? 220 : 150, r * 45)) * qk, on: true });
}
function setOn(e, on) {
  e.on = on; e.o.userData.culled = !on;
  e.o.traverse((m) => { if (m.isMesh || m.isLine || m.isPoints) m.layers.mask = on ? 1 : 0; });
}
export function initCull(sc) { scene = sc; }
export function updateCull(dt, cam) {
  if (!scene || (timer -= dt) > 0) return; timer = 0.35;
  for (const o of scene.children) if (!seen.has(o)) register(o);
  const zoom = Math.max(1, 55 / (cam.fov || 55)), cx = cam.position.x, cz = cam.position.z;
  // nothing past the fog line can be seen (it is drawn in pure fog colour): never draw further than that
  const fogFar = scene.fog ? scene.fog.far + 20 : 1e9;
  for (let i = list.length - 1; i >= 0; i--) {
    const e = list[i];
    if (!e.o.parent) { list.splice(i, 1); continue; }
    const p = e.o.position, ox = e.off ? e.off.x : 0, oz = e.off ? e.off.z : 0, d = Math.hypot(p.x + ox - cx, p.z + oz - cz), lim = Math.min(e.max * zoom, fogFar + e.r);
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
