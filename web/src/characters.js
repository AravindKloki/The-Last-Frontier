// Realistic townsfolk from two character packs (credits in assets/models/CREDITS.md), auto-rigged onto the procedural
// human rig in models.js so every existing animation (walk/run cycles, aiming, riding, surrender, falls, look-at)
// drives them unchanged.
//
// The packs ship as unrigged statues in an A-pose. For each statue we:
//   1. gather its meshes into one character "type", normalise it (feet on the ground, facing +Z, 1.8 m tall),
//   2. measure how far its arms hang out and pose a template rig the same way,
//   3. weight every vertex to the two nearest rig bones (inverse-distance, limbs restricted to their own side),
//   4. store bone inverses, so each NPC only needs a SkinnedMesh that points at its own rig groups.
// Geometry and weights are shared by every NPC of a type; one Skeleton per NPC.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { makeHuman } from './models.js';
import { mat } from './world.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const H = 1.8, GET = ['getX', 'getY', 'getZ', 'getW'];
export const CHAR = { ready: false, types: [], male: [], female: [], pending: new Set() };

// statues that do not fit a frontier town (swimwear, dancers) are left out
const SKIP = /Exotic_dancer|Character_5[3-5]_Female|Character_57_Female/;
// citizens pack: hand-labelled from the lineup render (number in the mesh name -> sex)
const CITIZEN_F = new Set(['002', '005', '007', '009', '013', '014']);

const BONES = ['hips', 'chest', 'neck', 'head', 'Lsh', 'Lel', 'Lhand', 'Rsh', 'Rel', 'Rhand', 'LLhp', 'LLkn', 'LLft', 'RLhp', 'RLkn', 'RLft'];
const boneObjs = (r) => [r.hips, r.chest, r.neck, r.head, r.L.sh, r.L.el, r.L.hand, r.R.sh, r.R.el, r.R.hand, r.LL.hp, r.LL.kn, r.LL.ft, r.RL.hp, r.RL.kn, r.RL.ft];

export async function loadCharacters() {
  const [cit, ext, eli] = await Promise.all([loader.loadAsync('assets/models/citizens.glb'), loader.loadAsync('assets/models/extras.glb'), loader.loadAsync('assets/models/elias.glb').catch(() => null)]);
  // Elias himself: a scanned man in waistcoat and tie, re-rigged like the townsfolk
  if (eli) { eli.scene.updateMatrixWorld(true); const ms = []; eli.scene.traverse((o) => { if (o.isMesh) ms.push(o); }); if (ms.length) addType('elias', ms, 0, 'm'); }
  // citizens: body + head meshes share a 3-digit number; they face +Z
  const groups = new Map();
  cit.scene.updateMatrixWorld(true);
  cit.scene.traverse((o) => { if (!o.isMesh) return; const m = /Citizen_00amza_(\d{3})/.exec(o.name); if (!m) return; if (!groups.has(m[1])) groups.set(m[1], []); groups.get(m[1]).push(o); });
  for (const [k, meshes] of groups) addType('cit' + k, meshes, 0, CITIZEN_F.has(k) ? 'f' : 'm');
  // extras: one mesh per character, lined up along Z and facing +X
  ext.scene.updateMatrixWorld(true);
  ext.scene.traverse((o) => { if (!o.isMesh || SKIP.test(o.name)) return; addType(o.name, [o], -Math.PI / 2, /Female/.test(o.name) ? 'f' : 'm'); });
  CHAR.male = CHAR.male.filter((t) => t.id !== 'cit001' && t.id !== 'elias'); // reserved for Elias
  CHAR.ready = true;
  for (const fn of CHAR.pending) fn(); CHAR.pending.clear();
}

function addType(id, meshes, rotY, sex) {
  const rot = new THREE.Matrix4().makeRotationY(rotY);
  // meshopt stores positions/normals quantised (normalised int16): expand to floats before transforming
  const toFloat = (a) => { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a[GET[k]](i); return new THREE.BufferAttribute(f, a.itemSize); };
  const geos = meshes.map((m) => {
    const src = m.geometry, g = new THREE.BufferGeometry();
    g.setAttribute('position', toFloat(src.attributes.position));
    if (src.attributes.normal) g.setAttribute('normal', toFloat(src.attributes.normal));
    if (src.attributes.uv) g.setAttribute('uv', toFloat(src.attributes.uv));
    if (src.index) g.setIndex(src.index.clone());
    g.applyMatrix4(m.matrixWorld); g.applyMatrix4(rot); if (!src.attributes.normal) g.computeVertexNormals();
    return { g, mat: m.material };
  });
  const box = new THREE.Box3(); for (const { g } of geos) { g.computeBoundingBox(); box.union(g.boundingBox); }
  const c = box.getCenter(new THREE.Vector3()), s = H / (box.max.y - box.min.y);
  for (const { g } of geos) { g.translate(-c.x, -box.min.y, -c.z); g.scale(s, s, s); }
  // arm spread: the lowest point of each hand, measured beyond the torso
  const arm = (side) => {
    let hx = 0, hy = 9;
    for (const { g } of geos) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i) * side, y = p.getY(i); if (x > 0.3 && y > 0.6 && y < hy) { hy = y; hx = x; } } }
    return hy > 5 ? 0.6 : THREE.MathUtils.clamp(Math.atan2(hx - 0.25, 1.53 - hy), 0.15, 1.35);
  };
  const aL = arm(-1), aR = arm(1);
  // template rig posed like the statue
  const tpl = makeHuman({ hat: 0 }), r = tpl.userData.rig;
  r.L.sh.rotation.z = -aL; r.R.sh.rotation.z = aR; tpl.updateMatrixWorld(true);
  const bones = boneObjs(r), J = bones.map((b) => b.getWorldPosition(new THREE.Vector3()));
  const inv = bones.map((b) => b.matrixWorld.clone().invert());
  const P = (i) => J[BONES.indexOf(i)], B = (n) => BONES.indexOf(n), up = (v, d) => v.clone().add(new THREE.Vector3(0, d, 0));
  const along = (a, b, k) => b.clone().add(b.clone().sub(a).normalize().multiplyScalar(k));
  // [bone, start, end, side]  side: -1 left limbs, 1 right limbs, 0 centre
  const SEG = [
    [B('hips'), P('LLhp'), P('RLhp'), 0], [B('hips'), P('hips'), up(P('hips'), 0.1), 0],
    [B('chest'), up(P('chest'), 0.05), P('neck'), 0], [B('neck'), P('neck'), P('head'), 0], [B('head'), P('head'), up(P('head'), 0.2), 0],
    [B('Lsh'), P('Lsh'), P('Lel'), -1], [B('Lel'), P('Lel'), P('Lhand'), -1], [B('Lhand'), P('Lhand'), along(P('Lel'), P('Lhand'), 0.12), -1],
    [B('Rsh'), P('Rsh'), P('Rel'), 1], [B('Rel'), P('Rel'), P('Rhand'), 1], [B('Rhand'), P('Rhand'), along(P('Rel'), P('Rhand'), 0.12), 1],
    [B('LLhp'), P('LLhp'), P('LLkn'), -1], [B('LLkn'), P('LLkn'), P('LLft'), -1], [B('LLft'), P('LLft'), P('LLft').clone().add(new THREE.Vector3(0, -0.06, 0.16)), -1],
    [B('RLhp'), P('RLhp'), P('RLkn'), 1], [B('RLkn'), P('RLkn'), P('RLft'), 1], [B('RLft'), P('RLft'), P('RLft').clone().add(new THREE.Vector3(0, -0.06, 0.16)), 1],
  ];
  const ab = new THREE.Vector3(), ap = new THREE.Vector3(), v = new THREE.Vector3();
  const segDist = (p, a, b) => { ab.subVectors(b, a); ap.subVectors(p, a); const t = THREE.MathUtils.clamp(ap.dot(ab) / ab.lengthSq(), 0, 1); return ap.sub(ab.multiplyScalar(t)).length(); };
  for (const { g } of geos) {
    const p = g.attributes.position, n = p.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(p, i);
      let b1 = 1, d1 = 1e9, b2 = 1, d2 = 1e9;
      for (const [bone, a, b, side] of SEG) {
        if (side && v.x * side < -0.04) continue;            // a left hand never follows the right arm
        if (side && v.y > 1.0 && bone >= B('LLhp')) continue; // nor does the torso follow a thigh
        const d = segDist(v, a, b);
        if (d < d1) { if (b1 !== bone) { b2 = b1; d2 = d1; } b1 = bone; d1 = d; } else if (d < d2 && bone !== b1) { b2 = bone; d2 = d; }
      }
      const w1 = 1 / Math.pow(d1 + 0.01, 4), w2 = 1 / Math.pow(d2 + 0.01, 4), t = w1 + w2;
      si[i * 4] = b1; si[i * 4 + 1] = b2; sw[i * 4] = w1 / t; sw[i * 4 + 1] = w2 / t;
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.5);
  }
  // where the hat sits: top of the head, measured
  let top = 0; for (const { g } of geos) top = Math.max(top, g.boundingBox ? (g.computeBoundingBox(), g.boundingBox.max.y) : 0);
  const T = { id, sex, geos, inv, aL, aR, top, headY: P('head').y };
  CHAR.types.push(T); (sex === 'f' ? CHAR.female : CHAR.male).push(T);
}

const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
const FEMALE = /mae|ruth|martha|evelyn|nora|lena|sara|rosa|ada|ella|widow|woman|girl|daughter|mother|nurse|clara|ivy|june|maya|elder lin|mrs|miss|wife|lady|seamstress|ochoa/i;
export function typeFor(key, sexHint) {
  const sex = sexHint || (FEMALE.test(key) ? 'f' : 'm');
  const list = sex === 'f' ? CHAR.female : CHAR.male;
  return list.length ? list[hash(key) % list.length] : null;
}

// swap a procedural human's boxes for a skinned character; keeps hat, holster and weapons
export function dress(root, key, sexHint, typeId) {
  if (!root?.userData.rig || root.userData.dressed) return;
  if (!CHAR.ready) { CHAR.pending.add(() => dress(root, key, sexHint, typeId)); return; }
  const T = (typeId && (CHAR.types.find((t) => t.id === typeId) || (typeId === 'elias' && CHAR.types.find((t) => t.id === 'cit001')))) || typeFor(key, sexHint); if (!T) return;
  const r = root.userData.rig;
  const keep = new Set(); for (const g of [r.gun, r.rifle, r.knife, r.holster, r.hat, r.lantern].filter(Boolean)) g.traverse((o) => keep.add(o));
  root.traverse((o) => { if (o.isMesh && !keep.has(o)) o.visible = false; });
  // the statue's head is taller than the box head: lift the hat to sit on it
  r.hat.position.y = T.top - T.headY - 0.17;
  const skel = new THREE.Skeleton(boneObjs(r), T.inv.map((m) => m.clone()));
  for (const { g, mat } of T.geos) {
    const m = new THREE.SkinnedMesh(g, mat); m.castShadow = true; m.receiveShadow = true;
    m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.6);
    root.add(m); m.bind(skel, new THREE.Matrix4()); (root.userData.skins ||= []).push(m);
  }
  root.userData.dressed = T.id;
}

// ---- the saloon tailor & barber: Elias can change into another suit (each pack character's clothes) and hat ----
export const HATS = { brown: 0x4a3626, black: 0x1e1a17, grey: 0x6a6660, cream: 0xcdbf9e, oxblood: 0x5e2420, none: null };
export function outfits() { return [CHAR.types.find((t) => t.id === 'elias'), ...CHAR.male.slice(0, 11)].filter(Boolean); }
export function restyle(root, look = {}) {
  const r = root?.userData.rig; if (!r) return;
  if (!CHAR.ready) { CHAR.pending.add(() => restyle(root, look)); return; }
  const want = outfits().some((t) => t.id === look.outfit) ? look.outfit : 'elias';
  if (root.userData.dressed !== want) {
    for (const m of root.userData.skins || []) root.remove(m);
    root.userData.skins = []; root.userData.dressed = null;
    dress(root, 'Elias Carter', 'm', want);
    root.traverse((o) => { if (o.isMesh) o.userData.player = true; });
  }
  const hc = look.hat in HATS ? HATS[look.hat] : HATS.brown;
  r.hat.visible = hc !== null;
  if (hc !== null) r.hat.children.slice(0, 2).forEach((c) => { if (c.isMesh) c.material = mat(hc, 'grain', true); });
}
