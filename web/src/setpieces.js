// World set-pieces built from imported models (credits in assets/models/CREDITS.md):
//  · Sunrise Monastery — a stone monastery on its own crag in the eastern hills
//  · log cabins        — the Trapper's Cabin at Iron Peak Pass and two more homesteads in the north
//  · training kit      — palisade walls, archery targets, practice dummies, barrels and axes, instanced across
//                        Fort Blackwell, the Ashford Drill Yard, Hollow Pines, the Hunters' Lodge and Blackwood
// Heavy models load only when the player first comes near; the training kit loads once and is instanced.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { G } from './util.js';
import { LOC, PROPS, heightAt, colliders, addObst } from './world.js';
import { sfx } from './audio.js';
import { addTA } from './i18n.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
let scene, envMap, sites = [];
const cache = {};
const load = (n) => (cache[n] ||= loader.loadAsync(`assets/models/${n}.glb`));

function prep(root, envK = 0.35) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true; o.receiveShadow = true;
    for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial) { m.envMap = envMap; m.envMapIntensity = envK; if (m.transparent && m.alphaTest === 0) m.alphaTest = 0.4; }
  });
}
function boxCollider(x0, z0, x1, z1, y, h) { colliders.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: y - 3, y1: y + h }); }
// collider for a placed object: its world bounding box, shrunk so porches and eaves stay walkable
function solid(obj, shrink = 0.8, h = 6) {
  obj.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(obj), c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  boxCollider(c.x - (s.x * shrink) / 2, c.z - (s.z * shrink) / 2, c.x + (s.x * shrink) / 2, c.z + (s.z * shrink) / 2, obj.position.y, h);
}

export function initSetpieces(sc, env) {
  scene = sc; envMap = env;
  addTA(TA_SET);
  // ---- Sunrise Monastery ----
  const T = LOC.temple;
  sites.push({ pos: new THREE.Vector3(T.x, 0, T.z), dist: 520, build: async () => {
    const g = await load('temple'), m = g.scene; prep(m, 0.3);
    const k = 1.7, root = new THREE.Group(); root.add(m); m.scale.setScalar(k); root.rotation.y = -Math.PI / 2;
    // sit the crag on the highest ground under the monastery so terrain never pokes through its floors
    let top = -1e9; for (let dx = -34; dx <= 34; dx += 8.5) for (let dz = -34; dz <= 34; dz += 8.5) top = Math.max(top, heightAt(T.x + dx, T.z + dz));
    root.position.set(T.x + 19, top - 3, T.z); scene.add(root); root.updateMatrixWorld(true);
    // the buildings are solid; the rock skirt around them is ringed with boulders, broken at the western stair
    const bb = new THREE.Box3(); m.traverse((o) => { if (o.isMesh && !/Rock_Terrain|Tree/.test(o.name)) bb.expandByObject(o); });
    boxCollider(bb.min.x + 3, bb.min.z + 3, bb.max.x - 3, bb.max.z - 3, root.position.y + 2, 14);
    { const bx = bb.min.x - 2.5, bz = (bb.min.z + bb.max.z) / 2; PROPS.monasteryBell.set(bx, heightAt(bx, bz), bz); }
    return root;
  } });
  G.props.push({ pos: (PROPS.monasteryBell = new THREE.Vector3(T.x - 26, heightAt(T.x - 26, T.z), T.z)), label: 'Ring the monastery bell', r: 3.2, can: () => !!sites[0].root, use: () => {
    sfx('bell', PROPS.monasteryBell); setTimeout(() => sfx('bell', PROPS.monasteryBell), 1800);
    if (!G.flags.monastery_rung) { G.flags.monastery_rung = true; G.ui.subtitle('Elias: Nobody answers. The monks who kept the dawn here are long gone... but somebody swept these steps.', 6); }
    else G.ui.subtitle('The bell rolls out over the hills. Nobody comes.', 4);
  } });

  // ---- log cabins ----
  const cabinAt = [[LOC.trapper.x, LOC.trapper.z, 0.6], [-136, 476, -1.9], [-70, 346, 2.6]];
  cabinAt.forEach(([x, z, ry]) => sites.push({ pos: new THREE.Vector3(x, 0, z), dist: 300, build: async () => {
    const g = await load('cabin'), m = g.scene.clone(true); prep(m, 0.3);
    const b = new THREE.Box3().setFromObject(m), c = b.getCenter(new THREE.Vector3());
    const root = new THREE.Group(); root.add(m); m.position.set(-c.x, 0, -c.z); root.rotation.y = ry;
    let lo = 1e9; for (const [dx, dz] of [[-5, -6], [5, -6], [-5, 6], [5, 6], [0, 0]]) lo = Math.min(lo, heightAt(x + dx, z + dz));
    root.position.set(x, lo + 0.1, z); scene.add(root); solid(root, 0.72, 7);
    return root;
  } }));
  PROPS.trapperDoor = new THREE.Vector3(LOC.trapper.x + 7, heightAt(LOC.trapper.x + 7, LOC.trapper.z + 4), LOC.trapper.z + 4);
  G.props.push({ pos: PROPS.trapperDoor, label: "Rest by the trapper's stove", r: 3, can: () => !!sites[1].root, use: () => {
    const P = G.player; P.hp = Math.min(P.maxHp || 100, P.hp + 40); P.cold = 0; G.ui.toast('Warmed through by the stove'); G.ui.subtitle("Elias: Somebody left kindling and a tin of coffee. Trapper's courtesy.", 4.5);
  } });

  // the hillside cabin is a place to sleep; the creek cabin hides a trapper's cache
  const doorOf = (x, z, ry) => new THREE.Vector3(x + Math.sin(ry) * 7, heightAt(x + Math.sin(ry) * 7, z + Math.cos(ry) * 7), z + Math.cos(ry) * 7);
  PROPS.cabinBed = doorOf(-136, 476, -1.9); PROPS.cabinCache = doorOf(-70, 346, 2.6);
  G.props.push({ pos: PROPS.cabinBed, label: 'Sleep in the hillside cabin until dawn', r: 3, can: () => !!sites[2].root && G.mode === 'play', use: () => {
    import('./env.js').then(({ env }) => { const P = G.player; P.hp = P.maxHp || 100; P.cold = 0; P.stamina = 100; env.hour = 6.2; G.ui.toast('Slept until dawn'); G.ui.subtitle('Elias: A dry bunk and a door that latches. First real sleep since I crossed the ridge.', 5); });
  } });
  G.props.push({ pos: PROPS.cabinCache, label: 'Search the trapper\'s cache', r: 3, can: () => !!sites[3].root && !G.flags.cabin_cache, use: () => {
    G.flags.cabin_cache = true; sfx('ui');
    import('./quests.js').then(({ act }) => act([['ammo', 'revolver', 12], ['ammo', 'rifle', 6], ['item', 'beans', 2], ['item', 'tonic', 1]]));
    G.ui.subtitle('Elias: Under the floorboards. Cartridges, beans, a tonic. Whoever left this meant it for the next traveller.', 5);
  } });

  G.setpieces = sites; // handy for debugging in the console
  // ---- training kit, instanced everywhere ----
  load('training').then((g) => buildKit(g.scene), () => {});
}

export function updateSetpieces() {
  const P = G.player; if (!P) return;
  for (const s of sites) {
    const d = Math.hypot(P.pos.x - s.pos.x, P.pos.z - s.pos.z);
    if (!s.state && d < s.dist) { s.state = 'loading'; s.build().then((r) => { s.root = r; s.state = 'ready'; }, () => { s.state = 'missing'; }); }
    if (s.root) s.root.visible = d < Math.min(s.dist + 180, (scene.fog ? scene.fog.far : 1e9) + 140); // past the fog it is only a fog-coloured shape
  }
}

// every training-kit piece becomes one InstancedMesh; placements are listed per site
function buildKit(src) {
  const pieces = {};
  src.updateMatrixWorld(true);
  src.traverse((o) => {
    if (!o.isMesh) return;
    const key = /Barrel/.test(o.name) ? 'barrel' : /Dummy/.test(o.name) ? 'dummy' : /Archery/.test(o.name) ? 'target' : /Palisade/.test(o.name) ? 'palisade' : /Axe/.test(o.name) ? 'axe' : null;
    if (!key) return;
    const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); geo.computeBoundingBox();
    const bb = geo.boundingBox, c = bb.getCenter(new THREE.Vector3()); geo.translate(-c.x, -bb.min.y, -c.z); geo.computeBoundingBox();
    const mt = o.material.clone(); if (mt.isMeshStandardMaterial) { mt.envMap = envMap; mt.envMapIntensity = 0.3; }
    pieces[key] = { geo, mat: mt, w: bb.max.x - bb.min.x };
  });
  const place = { barrel: [], dummy: [], target: [], palisade: [], axe: [] };
  const at = (k, x, z, ry = 0, s = 1) => place[k].push([x, z, ry, s]);
  // palisade line from a to b, posts touching, with optional gaps (indices skipped)
  const line = (ax, az, bx, bz, gap = []) => {
    const w = (pieces.palisade?.w || 2.5) * 0.98, len = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(len / w)), ry = Math.atan2(bz - az, bx - ax);
    for (let i = 0; i < n; i++) { if (gap.includes(i)) continue; const t = (i + 0.5) / n; at('palisade', ax + (bx - ax) * t, az + (bz - az) * t, -ry, 1); }
    if (!gap.length) boxCollider(Math.min(ax, bx) - 0.4, Math.min(az, bz) - 0.4, Math.max(ax, bx) + 0.4, Math.max(az, bz) + 0.4, heightAt((ax + bx) / 2, (az + bz) / 2), 2.8);
    else for (let i = 0; i < n; i++) if (!gap.includes(i)) { const t0 = i / n, t1 = (i + 1) / n; boxCollider(ax + (bx - ax) * t0 - 0.3, az + (bz - az) * t0 - 0.3, ax + (bx - ax) * t1 + 0.3, az + (bz - az) * t1 + 0.3, heightAt(ax, az), 2.8); }
  };
  // Ashford Drill Yard: a palisaded square with a range and a row of dummies — the old militia's training ground
  const D = LOC.drill;
  line(D.x - 20, D.z - 18, D.x + 20, D.z - 18); line(D.x - 20, D.z + 18, D.x + 20, D.z + 18, [7, 8]); line(D.x - 20, D.z - 18, D.x - 20, D.z + 18); line(D.x + 20, D.z - 18, D.x + 20, D.z + 18);
  for (let i = 0; i < 5; i++) at('target', D.x - 12 + i * 6, D.z - 14, Math.PI, 1.1);
  for (let i = 0; i < 6; i++) at('dummy', D.x - 13 + i * 5.2, D.z + 4 + (i % 2) * 2, Math.PI + (i - 2.5) * 0.08);
  for (const [dx, dz] of [[-17, 14], [-16, 15.2], [-17.4, 12.6], [16, -15], [17, 14]]) at('barrel', D.x + dx, D.z + dz, dz);
  at('axe', D.x + 15, D.z + 10, 0.4);
  PROPS.drillYard = new THREE.Vector3(D.x, heightAt(D.x, D.z), D.z);
  // Fort Blackwell: palisade facing over the fence line, targets and dummies in the yard
  const F = LOC.fort;
  line(F.x - 23, F.z - 19, F.x + 23, F.z - 19, []); line(F.x - 23, F.z + 19, F.x + 23, F.z + 19, []);
  for (let i = 0; i < 3; i++) at('target', F.x + 8 + i * 4, F.z - 15, 0, 1);
  for (let i = 0; i < 3; i++) at('dummy', F.x - 14 + i * 4, F.z - 2, 0);
  at('barrel', F.x + 18, F.z + 14); at('barrel', F.x + 17, F.z + 15.3); at('barrel', F.x - 18, F.z - 14);
  // Hollow Pines trial ground by the standing stone
  const S = PROPS.trialStone; if (S) { for (let i = 0; i < 3; i++) at('dummy', S.x - 6 + i * 6, S.z + 7, Math.PI); at('target', S.x + 9, S.z + 2, -1.2); at('axe', S.x + 1.2, S.z, 0.2); }
  // Hunters' Lodge and a practice corner behind the Blackwood sheriff's office
  const H = LOC.hunters; at('target', H.x + 18, H.z + 14, 2.4); at('target', H.x + 21, H.z + 10, 2.2); at('barrel', H.x - 8, H.z + 12);
  at('target', -54, 34, 0.6); at('dummy', -58, 30, 0.5); at('barrel', -50, 30);
  // Willow Flats and the camps get barrels so they read lived-in
  const W = LOC.settle; for (const [dx, dz] of [[12, 8], [12.9, 9.2], [-24, -6], [26, 18]]) at('barrel', W.x + dx, W.z + dz, dx);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), sc = new THREE.Vector3();
  for (const [k, all] of Object.entries(place)) {
    const pc = pieces[k]; if (!pc || !all.length) continue;
    // one InstancedMesh per site (pieces within ~120 m of each other), so each yard is frustum- and distance-culled on its own
    const groups = []; for (const it of all) { let g = groups.find((g) => Math.hypot(g.x - it[0], g.z - it[1]) < 120); if (!g) groups.push(g = { x: it[0], z: it[1], list: [] }); g.list.push(it); }
    for (const { list } of groups) {
      const im = new THREE.InstancedMesh(pc.geo, pc.mat, list.length); im.castShadow = im.receiveShadow = true; im.userData.site = true;
      list.forEach(([x, z, ry, s], i) => {
        im.setMatrixAt(i, m4.compose(p.set(x, heightAt(x, z) - (k === 'palisade' ? 0.25 : 0), z), q.setFromEuler(e.set(0, ry, 0)), sc.set(s, s, s)));
        if (k !== 'palisade') addObst(x, z, k === 'target' ? 0.7 : 0.45, 1.6);
      });
      im.computeBoundingSphere(); scene.add(im);
    }
  }
}

const TA_SET = {
  'Sleep in the hillside cabin until dawn': 'மலைச்சரிவுக் குடிசையில் விடியும் வரை தூங்கு',
  "Search the trapper's cache": 'வேட்டைக்காரனின் ஒளிப்பிடத்தைத் தேடு',
  'Slept until dawn': 'விடியும் வரை தூங்கினாய்',
  'Elias: A dry bunk and a door that latches. First real sleep since I crossed the ridge.': 'எலியாஸ்: காய்ஞ்ச படுக்கை, தாழ்ப்பாள் போடுற கதவு. மலையைத் தாண்டினதுக்கப்புறம் இதுதான் நிஜமான தூக்கம்.',
  'Elias: Under the floorboards. Cartridges, beans, a tonic. Whoever left this meant it for the next traveller.': 'எலியாஸ்: பலகைக்கு அடியில. தோட்டாக்கள், பீன்ஸ், ஒரு டானிக். இதை வெச்சவன், அடுத்து வர்ற பயணிக்காகத்தான் வெச்சிருக்கான்.',
  'Elias: Nobody answers. The monks who kept the dawn here are long gone... but somebody swept these steps.': 'எலியாஸ்: யாரும் பதில் சொல்லலை. இங்கே விடியலைக் காத்த துறவிகள் போய் ரொம்ப நாளாச்சு... ஆனா யாரோ இந்தப் படிகளைக் கூட்டியிருக்காங்க.',
  'The bell rolls out over the hills. Nobody comes.': 'மணியோசை மலைகளைத் தாண்டி உருளுது. யாரும் வரலை.',
  "Elias: Somebody left kindling and a tin of coffee. Trapper's courtesy.": 'எலியாஸ்: யாரோ விறகும் ஒரு டப்பா காபியும் விட்டுப் போயிருக்காங்க. வேட்டைக்காரங்களோட மரியாதை.',
};
