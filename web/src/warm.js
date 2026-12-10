// Stutter guard. A model that streams in mid-game (a landmark's full scan, a set piece, a townsfolk group) would
// otherwise compile its shaders and upload its textures on the first frame it is drawn, a hitch of a few hundred
// milliseconds that you feel as a stutter when riding into a new area. Here every heavy object added to the scene is
// kept out of the render (render layer 0 off) while its shaders compile in the background and its textures upload
// one per frame; then it appears. Light objects (bullets, sparks, single props) are added straight away.
import { G } from './util.js';

let R = null, cam = null, scene = null;
const pending = new Set();
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
const TEX = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'alphaMap', 'bumpMap', 'specularMap', 'lightMap'];

function texturesOf(obj) {
  const out = new Set();
  obj.traverse((o) => { if (!o.isMesh) return; for (const m of [].concat(o.material)) if (m) for (const k of TEX) { const t = m[k]; if (t && t.isTexture && t.image && !t.userData.warm && !R.properties.get(t).__webglTexture) out.add(t); } });
  return [...out];
}
function heavy(obj) {
  let meshes = 0; obj.traverse((o) => { if (o.isMesh) meshes++; });
  return meshes >= 6 || (meshes > 0 && texturesOf(obj).length > 0);
}

async function warm(obj) {
  pending.add(obj);
  const masks = [];
  obj.traverse((o) => { if (o.isMesh || o.isLine || o.isPoints) { masks.push([o, o.layers.mask]); o.layers.mask = 0; } });
  // compile() only walks visible objects: show the hidden parts for the synchronous part of the call
  const hidden = []; obj.traverse((o) => { if (!o.visible) { hidden.push(o); o.visible = true; } });
  let job = null; try { job = R.compileAsync(obj, cam, scene); } catch {} finally { for (const o of hidden) o.visible = false; }
  for (const t of texturesOf(obj)) { await nextFrame(); try { R.initTexture(t); } catch {} t.userData.warm = true; }
  if (job) await Promise.race([job.catch(() => {}), new Promise((r) => setTimeout(r, 4000))]);
  await nextFrame();
  const off = obj.userData.culled; // distance culling may have switched it off meanwhile
  for (const [o, k] of masks) o.layers.mask = off ? 0 : k || 1;
  pending.delete(obj);
}

export function initWarm(renderer, camera, sc) {
  R = renderer; cam = camera; scene = sc;
  if (!R.compileAsync || !R.initTexture) return;
  const add = sc.add.bind(sc);
  sc.add = (...objs) => {
    add(...objs);
    if (G.mode !== 'title' && G.mode !== undefined) for (const o of objs) if (o && !pending.has(o) && !o.userData.noWarm && heavy(o)) warm(o);
    return sc;
  };
}
