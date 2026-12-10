// Landmarks built from photo-scanned models (credits in assets/models/CREDITS.md). Each one has a place in the story:
//  · The Drowned House (Mercy Reservoir) — the Wren homestead, drowned when Blackwell dammed the river. Daniel hid his
//    Lantern Society papers in its attic (Chapter 3: "Daniel was working with a secret organisation").
//  · The Forgotten Fortress (Ironpeak)   — a walled hill town whose people swore off every machine (Chapter 5).
//  · Eagle's Rest (western crags)        — a cliff-top village beyond the ridge; a mule lift climbs to the ledge where
//    the frontier survivors gather (Chapter 3 "The Gathering", Chapter 7 "The War Council").
//  · The Stacks (Saint Creek)            — tenements piled up the mountain behind the city, and the black-market hatch
//                                          at their foot (Chapter 4 "The Underground Market").
// Every model ships with a baked max-height grid (*.bin) so its streets, island and plazas are walkable ground
// (registered in world.overlays). Photo-scanned surfaces are unlit, so a shared uniform dims them at night and
// adds snow on upward faces in the north.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { G } from './util.js';
import { LOC, PROPS, heightAt, terrainAt, overlays, WATER_Y, waterMesh, mat } from './world.js';
import { DOCS, SHOPS } from './data.js';
import { env } from './env.js';
import { sfx } from './audio.js';
import { addTA } from './i18n.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const U = { lit: { value: 1 }, snowC: { value: new THREE.Color(0xe8eef4) } };
let scene, envMap; const sites = [];

// ---- shading for photo-scanned (unlit) materials: night dimming, light grading and optional snow ----
function photo(m, snow) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLit = U.lit; sh.uniforms.uSnowC = U.snowC; sh.uniforms.uSnow = { value: snow };
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vWN;\nvoid main() {\n  vWN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'varying vec3 vWN; uniform float uLit, uSnow; uniform vec3 uSnowC;\nvoid main() {')
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
      { float l = dot(gl_FragColor.rgb, vec3(.299,.587,.114));
        gl_FragColor.rgb = mix(vec3(l), gl_FragColor.rgb, .82) * vec3(1.04, 1., .94);           // settle the scan into the western palette
        float s = uSnow * smoothstep(.45, .85, normalize(vWN).y) * (.75 + .25 * l);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uSnowC * (.8 + .2 * l), s);
        gl_FragColor.rgb *= uLit; }`);
  };
  m.customProgramCacheKey = () => 'photo' + snow;
  m.needsUpdate = true;
}
function prep(root, { snow = 0, envK = 0.35 } = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.receiveShadow = true; o.frustumCulled = true;
    for (const m of [].concat(o.material)) {
      if (m.isMeshBasicMaterial) { m.side = THREE.DoubleSide; photo(m, snow); } // scans often face the 'wrong' way on cliffs
      else if (m.isMeshStandardMaterial) { m.envMap = envMap; m.envMapIntensity = envK; o.castShadow = true; }
    }
  });
}

// ---- level of detail: a site first loads a simplified copy (<name>_far.glb, ~7% of the triangles, 256 px textures);
// the full scan streams in when the player comes within `near` metres and replaces it, and hands back when they leave
async function farFirst(site, name, opts, noCull = false) {
  const m = (await loader.loadAsync(`assets/models/${name}_far.glb`)).scene; prep(m, opts);
  if (noCull) m.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
  site.lod = { name, opts, noCull, near: site.near || 380 };
  return m;
}
function lodTick(s, d) {
  const L = s.lod; if (!L || !s.root) return;
  if (!L.full && !L.loading && d < L.near) {
    L.loading = true;
    loader.loadAsync(`assets/models/${L.name}.glb`).then((g) => {
      const m = g.scene; prep(m, L.opts); if (L.noCull) m.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
      m.position.copy(s.root.position); m.rotation.copy(s.root.rotation); m.scale.copy(s.root.scale); m.visible = false; scene.add(m); L.full = m;
    }).catch((e) => console.warn('landmark lod', e));
  }
  if (L.full) { const near = d < L.near + (L.full.visible ? 60 : 0); L.full.visible = near && s.root.parent !== null; L.farHidden = near; }
}

// ---- baked walkable ground ----
async function overlay(name, root, scale, drop = 0) {
  const buf = await (await fetch(`assets/models/${name}.bin`)).arrayBuffer();
  const h = new Float32Array(buf, 0, 8), N = h[0], x0 = h[1], z0 = h[2], x1 = h[3], z1 = h[4], H = new Float32Array(buf, 32);
  const px = root.position.x, py = root.position.y, pz = root.position.z, c = Math.cos(root.rotation.y), s = Math.sin(root.rotation.y);
  const sx = (N - 1) / (x1 - x0), sz = (N - 1) / (z1 - z0);
  const at = (x, z) => {
    const dx = (x - px) / scale, dz = (z - pz) / scale;
    const lx = c * dx - s * dz, lz = s * dx + c * dz;   // inverse of the root's Y rotation
    const gx = (lx - x0) * sx, gz = (lz - z0) * sz;
    if (gx < 0 || gz < 0 || gx >= N - 1 || gz >= N - 1) return -Infinity;
    const i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, k = j * N + i;
    const a = H[k], b = H[k + 1], d = H[k + N], e = H[k + N + 1];
    if (a < -1e8 || b < -1e8 || d < -1e8 || e < -1e8) { const m = Math.max(a, b, d, e); return m < -1e8 ? -Infinity : m * scale + py - drop; }
    return ((a * (1 - fx) + b * fx) * (1 - fz) + (d * (1 - fx) + e * fx) * fz) * scale + py - drop;
  };
  const R = Math.hypot(Math.max(-x0, x1), Math.max(-z0, z1)) * scale;
  const o = { x0: px - R, x1: px + R, z0: pz - R, z1: pz + R, at, name, N, H, grid: { x0, z0, x1, z1, sx, sz }, scale, root };
  overlays.push(o); return o;
}
// world position of a model-space point (on the baked ground)
function modelToWorld(o, lx, lz) {
  const r = o.root, c = Math.cos(r.rotation.y), s = Math.sin(r.rotation.y);
  const x = r.position.x + (c * lx + s * lz) * o.scale, z = r.position.z + (-s * lx + c * lz) * o.scale;
  return new THREE.Vector3(x, heightAt(x, z), z);
}
// flattest high spot of a baked grid (for the top of the Eagle's Rest lift)
function plateau(o, minFrac, prefer) {
  const { N, H } = o; let best = null, bs = -1e9, hmin = 1e9, hmax = -1e9;
  for (const v of H) if (v > -1e8) { hmin = Math.min(hmin, v); hmax = Math.max(hmax, v); }
  const thr = hmin + (hmax - hmin) * minFrac;
  for (let j = 4; j < N - 4; j += 2) for (let i = 4; i < N - 4; i += 2) {
    const k = j * N + i, v = H[k]; if (v < thr) continue;
    let rough = 0; for (const q of [-2, 2, -2 * N, 2 * N, -2 - 2 * N, 2 + 2 * N]) { const w = H[k + q]; rough += w < -1e8 ? 99 : Math.abs(w - v) * o.scale; }
    const lx = o.grid.x0 + i / o.grid.sx, lz = o.grid.z0 + j / o.grid.sz;
    const score = -rough * 4 + (prefer ? prefer(lx, lz) : 0);
    if (score > bs) { bs = score; best = [lx, lz]; }
  }
  return modelToWorld(o, best[0], best[1]);
}

function travel(to, line, after) {
  G.ui.fade(true); sfx('thud');
  setTimeout(() => {
    const P = G.player; P.mounted = false; P.pos.copy(to); P.pos.y = heightAt(to.x, to.z) + 0.05; P.vel.set(0, 0, 0);
    G.ui.fade(false); if (line) G.ui.subtitle(line, 5); after?.();
  }, 900);
}
// brown things are timber, everything else stone or concrete: every prop gets a surface texture, never a flat colour
const tkind = (c) => { const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255; return r > b + 18 && r >= g ? 'plank' : 'rock'; };
const pbox = (w, h, d, c, x, y, z, parent) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(c, tkind(c))); m.position.set(x, y, z); parent.add(m); return m; };

export function initLandmarks(sc, em) {
  scene = sc; envMap = em; addTA(TA_LM);
  // water: a glossy PBR surface that mirrors the sky (fresnel comes free with the standard material)
  if (waterMesh && em) { const o = waterMesh.material; waterMesh.material = new THREE.MeshStandardMaterial({ color: 0x24525e, roughness: 0.06, metalness: 0.05, transparent: true, opacity: 0.88, normalMap: o.normalMap, normalScale: new THREE.Vector2(0.35, 0.35), envMap: em, envMapIntensity: 0.9 }); o.dispose(); }
  Object.assign(DOCS, {
    lantern: { title: 'Oilcloth bundle in the attic', body: "Eli — if you are reading this, the water got here before I could come back for it.\n\nThe Lantern Society is real. Six of us: a telegraph clerk, two miners, a schoolteacher from Saint Creek, an old army signalman and me. We have been mapping the towers. They are not relay stations. They listen, and they answer to something under the snow they call ORACLE.\n\nBlackwell flooded this valley to drown the old cable that runs under the house. They did not know it still carries a signal.\n\nTrust the signalman. Do not trust anyone who wears the black lamp pin.\n— D." },
    compact: { title: 'The Iron Compact (carved over the gate)', body: 'WE WHO LIVE HERE HAVE SEEN WHAT THE THINKING MACHINES GAVE AND WHAT THEY TOOK.\n\nNo wire shall cross these walls.\nNo engine shall turn inside them.\nNo lamp shall burn that is not fed by flame.\nNo voice shall be carried that a man cannot shout.\n\nWhosoever brings a machine through this gate leaves it, or leaves us.\n\n— sworn in the first winter after the Collapse' },
    gathering: { title: 'Roster nailed to the war table', body: "THE GATHERING AT EAGLE'S REST\n\nCarter Ranch — Elias Carter (?)\nWillow Flats — Martha Hayes, 9 rifles\nHunters' Lodge — Bram, 4 trackers\nHollow Pines — the Elder sends word, no rifles\nDry Creek — 3 riders\nThe Lower Ward — 'friends of the hatch', number unknown\n\nAgenda: Blackwell's new fence line. The dam. The towers that hum at night.\n\nNobody comes armed to the table. Nobody leaves the table angry." },
  });
  SHOPS.hatch = { name: 'The Hatch (black market under the Stacks)', owner: 'fence', buy: [
    { name: 'Revolver rounds ×24 (no questions)', price: 6, a: [['ammo', 'revolver', 24]] },
    { name: 'Carbine rounds ×20 (army surplus)', price: 10, a: [['ammo', 'rifle', 20]] },
    { name: 'Health tonic (unlabelled)', price: 6, a: [['item', 'tonic', 1]] },
    { name: 'Canned beans ×3', price: 4, a: [['item', 'beans', 3]] },
  ] };
  drowned(); fortress(); eagle(); ward();
  G.landmarks = sites; // handy for debugging in the console
}

// ---------------- The Drowned House ----------------
function drowned() {
  const L = LOC.reservoir, site = { pos: new THREE.Vector3(L.x, 0, L.z), dist: 330, cull: 520 };
  // a dock on the west shore, where the road from Hale Farm comes down to the water
  let sx = L.x - 30; while (terrainAt(sx, L.z) < WATER_Y + 0.4 && sx > L.x - 90) sx -= 1;
  const shore = new THREE.Vector3(sx, terrainAt(sx, L.z), L.z);
  const dock = new THREE.Group(); dock.position.set(sx + 3, WATER_Y + 0.35, L.z); scene.add(dock);
  pbox(7, 0.2, 2.2, 0x6b4f33, 0, 0, 0, dock); for (const [x, z] of [[-3, -1], [-3, 1], [3, -1], [3, 1]]) pbox(0.22, 2.4, 0.22, 0x4a3524, x, -1, z, dock);
  const boat = new THREE.Group(); boat.position.set(sx + 5.5, WATER_Y + 0.1, L.z + 2.2); scene.add(boat);
  pbox(3.4, 0.45, 1.2, 0x7a5a3a, 0, 0, 0, boat); pbox(3.0, 0.1, 0.9, 0x4f3a26, 0, 0.2, 0, boat); pbox(0.08, 0.06, 2.2, 0x5a4330, 0.4, 0.35, 0, boat).rotation.y = 0.2;
  PROPS.reservoirDock = shore;
  site.build = async () => {
    const g = await loader.loadAsync('assets/models/drownedhouse.glb'), m = g.scene;
    m.traverse((o) => { if (o.isMesh && /Wave|Sea/.test(o.name)) o.visible = false; });
    prep(m, { envK: 0.25 });
    m.scale.setScalar(0.85); m.position.set(L.x, WATER_Y - 0.12, L.z); m.rotation.y = 0.6; scene.add(m);
    site.mixer = new THREE.AnimationMixer(m); if (g.animations[0]) site.mixer.clipAction(g.animations[0]).play();
    site.glow = []; m.traverse((o) => { if (o.isMesh && /WindowLight/.test(o.name)) site.glow.push(o); });
    site.ov = await overlay('drownedhouse', m, 0.85, 0.05);
    site.porch = modelToWorld(site.ov, -1, 9); site.landing = modelToWorld(site.ov, 2, 12);
    PROPS.drownedAttic.copy(site.porch); PROPS.drownedLanding.copy(site.landing);
    return m;
  };
  PROPS.drownedAttic = new THREE.Vector3(L.x, WATER_Y + 1, L.z); PROPS.drownedLanding = new THREE.Vector3(L.x, WATER_Y + 1, L.z + 8);
  site.tick = (dt) => { site.mixer?.update(dt); for (const o of site.glow || []) o.visible = env.night > 0.25; };
  site.enter = () => { if (!G.flags.saw_reservoir) { G.flags.saw_reservoir = true; G.ui.subtitle('Elias: Mercy Valley... there were farms down there. Blackwell called it a reservoir. The Wren house still has its chimney above the water.', 7); } };
  sites.push(site);
  G.props.push({ pos: shore, label: 'Row out to the drowned house', r: 4, can: () => !!site.ov, use: () => travel(site.landing, 'Elias: Quiet out here. Too quiet for a house that still has its lamps lit.') });
  G.props.push({ pos: PROPS.drownedLanding, label: 'Row back to the shore', r: 3, can: () => !!site.ov, use: () => travel(shore) });
  G.props.push({ pos: PROPS.drownedAttic, label: 'Climb up to the attic', r: 3.2, can: () => !!site.ov, use: () => {
    sfx('ui');
    if (!G.flags.lantern_found) { G.flags.lantern_found = true; G.ui.subtitle("Elias: Oilcloth, sealed with wax... that's Daniel's knot. He was here, before the water.", 6); G.ui.toast("Found: Daniel's Lantern Society papers"); }
    G.after.push(() => G.ui.showDoc('lantern'));
  } });
}

// ---------------- The Forgotten Fortress ----------------
function fortress() {
  const L = LOC.fortress, S = 9.2, site = { pos: new THREE.Vector3(L.x, 0, L.z), dist: 620, cull: 900 };
  const base = terrainAt(L.x, L.z);
  PROPS.fortressGate = new THREE.Vector3(L.x + 8, heightAt(L.x + 8, L.z - 92), L.z - 92); // outside the south wall, facing Hollow Pines' road
  PROPS.fortressCompact = new THREE.Vector3(L.x, base, L.z);
  site.build = async () => {
    const m = await farFirst(site, 'monteriggioni', { snow: 0.5 });
    m.scale.setScalar(S); m.position.set(L.x, base + 1.01 * S - 1.4, L.z); scene.add(m);
    site.ov = await overlay('monteriggioni', m, S);
    site.inside = plateau(site.ov, 0.3, (x, z) => -Math.hypot(x, z) * S * 0.2);
    PROPS.fortressCompact.copy(site.inside).add(new THREE.Vector3(2.5, 0, 0)); PROPS.fortressCompact.y = heightAt(PROPS.fortressCompact.x, PROPS.fortressCompact.z);
    const tab = new THREE.Group(); tab.position.copy(PROPS.fortressCompact); scene.add(tab); pbox(1.6, 2.2, 0.35, 0x8d8a82, 0, 1.1, 0, tab);
    PROPS.fortressGate.y = heightAt(PROPS.fortressGate.x, PROPS.fortressGate.z);
    return m;
  };
  site.enter = () => { if (!G.flags.saw_fortress) { G.flags.saw_fortress = true; G.ui.subtitle('Elias: Stone walls, no wires, no smoke from an engine. People up here chose to forget the old world... on purpose.', 7); } };
  sites.push(site);
  G.props.push({ pos: PROPS.fortressGate, label: 'Knock at the fortress gate', r: 4, can: () => !!site.inside, use: () => {
    sfx('thud'); G.ui.subtitle('Gatekeeper: Leave your iron at the gate, stranger, and your machines at the bottom of the hill.', 5);
    setTimeout(() => travel(site.inside, 'Elias: They let me in. Lamps of tallow, a forge, children reading by daylight. No hum, anywhere.'), 2600);
  } });
  G.props.push({ pos: PROPS.fortressCompact, label: 'Read the Iron Compact', r: 3, can: () => !!site.inside, use: () => { G.flags.compact_read = true; G.after.push(() => G.ui.showDoc('compact')); } });
  G.props.push({ pos: PROPS.fortressCompact, label: 'Walk back out through the gate', r: 3, can: () => !!site.inside && G.flags.compact_read, use: () => travel(PROPS.fortressGate) });
}

// ---------------- Eagle's Rest (Èze) ----------------
// The village itself stands on a crag beyond the western ridge (outside the playable map, a backdrop that holds up at
// a distance). A mule lift on the Rustlers' road climbs to the ledge where the Gathering camps, facing the crag.
function eagle() {
  const L = LOC.eagle, B = LOC.eagleLift, S = 0.008, site = { pos: new THREE.Vector3(-840, 0, -96), dist: 1500, cull: 2100, enterD: 30 };
  const camp = new THREE.Vector3(L.x, terrainAt(L.x, L.z), L.z);
  site.enterAt = camp;
  // lift tower at the bottom, a smaller one at the ledge, and the cable between them
  const tower = (x, z, h) => { const g = new THREE.Group(); g.position.set(x, terrainAt(x, z), z); scene.add(g); for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) pbox(0.35, h, 0.35, 0x5a4330, a, h / 2, b, g); pbox(4.2, 0.4, 4.2, 0x4a3524, 0, h, 0, g); return g; };
  const t0 = tower(B.x, B.z, 12), t1 = tower(L.x + 8, L.z, 6);
  const p0 = t0.position.clone().add(new THREE.Vector3(0, 12.4, 0)), p1 = t1.position.clone().add(new THREE.Vector3(0, 6.4, 0));
  const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, p0.distanceTo(p1), 5), mat(0x2a2622, 'metal'));
  cable.position.copy(p0).lerp(p1, 0.5); cable.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize()); scene.add(cable);
  const cage = pbox(1.8, 2.2, 1.8, 0x3c3a36, 0, 1.2, 0, t0); cage.material.wireframe = true;
  // the Gathering's camp: tents, a fire ring and the war table
  const cg = new THREE.Group(); cg.position.copy(camp); scene.add(cg);
  for (const [x, z, r] of [[-6, -5, 0.4], [-7, 4, -0.3], [3, 7, 1.2]]) { const t = new THREE.Mesh(new THREE.ConeGeometry(2.2, 2.8, 4), mat(0xb9a98a, 'cloth')); t.position.set(x, 1.4, z); t.rotation.y = r; cg.add(t); }
  for (let i = 0; i < 8; i++) pbox(0.5, 0.3, 0.5, 0x6d6a62, Math.cos(i * 0.785) * 1.3 - 2, 0.15, Math.sin(i * 0.785) * 1.3, cg);
  pbox(2.4, 0.12, 1.4, 0x6b4f33, 2, 0.95, -2, cg); for (const [x, z] of [[1, -2.55], [3, -2.55], [1, -1.45], [3, -1.45]]) pbox(0.12, 0.95, 0.12, 0x4a3524, x, 0.47, z, cg);
  PROPS.liftBottom = new THREE.Vector3(B.x + 3, terrainAt(B.x + 3, B.z), B.z);
  PROPS.liftTop = new THREE.Vector3(L.x + 5, terrainAt(L.x + 5, L.z), L.z);
  PROPS.warTable2 = new THREE.Vector3(L.x + 2, camp.y, L.z - 2);
  site.build = async () => {
    const m = await farFirst(site, 'eze', { snow: 0 }, true);
    m.scale.setScalar(S); m.rotation.y = -Math.PI / 2;
    m.position.set(site.pos.x, 40 + 10859 * S, site.pos.z); scene.add(m); // its ragged underside hides behind the ridge
    m.traverse((o) => { if (o.isMesh) o.frustumCulled = false; });
    return m;
  };
  site.enter = () => { if (!G.flags.saw_eagle) { G.flags.saw_eagle = true; G.ui.subtitle("Elias: Eagle's Rest. A whole village hanging off the rock... no rider takes that wall. The Gathering meets down here, at the lift-head.", 7); } };
  sites.push(site);
  G.props.push({ pos: PROPS.liftBottom, label: "Ride the mule lift up to Eagle's Rest", r: 4, use: () => travel(PROPS.liftTop, "Liftman: Hold the rail. Old Jenny's done this climb ten thousand times and dropped nobody. Yet.") });
  G.props.push({ pos: PROPS.liftTop, label: 'Ride the mule lift down', r: 3.5, use: () => travel(PROPS.liftBottom) });
  G.props.push({ pos: PROPS.warTable2, label: 'Read the roster on the war table', r: 3, use: () => { G.flags.gathering_read = true; G.after.push(() => G.ui.showDoc('gathering')); } });
}

// a ragged rock butte: flat top at `top`, flanks that flare down into the mountains below
function shelf(x, z, top) {
  const g = new THREE.CylinderGeometry(116, 210, 300, 48, 10, false), p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i); const r = Math.hypot(v.x, v.z); if (r < 1) continue;
    const a = Math.atan2(v.z, v.x), side = v.y < 149.9, n = Math.sin(a * 7 + v.y * 0.05) * 0.5 + Math.sin(a * 13 - v.y * 0.11) * 0.3 + Math.sin(a * 29 + v.y * 0.2) * 0.2;
    const k = side ? 1 + n * 0.07 : 1; v.x *= k; v.z *= k; if (!side) v.y -= 1.5 + Math.abs(n) * 2; p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, mat(0x6e6862, 'rock')); mesh.position.set(x, top - 150, z); mesh.receiveShadow = true; scene.add(mesh);
  return mesh;
}

// ---------------- Saint Creek Lower Ward ----------------
function ward() {
  const L = LOC.ward, site = { pos: new THREE.Vector3(L.x, 0, L.z), dist: 460, cull: 900, enterD: 150 };
  const base = terrainAt(L.x, L.z);
  PROPS.hatch = new THREE.Vector3(L.x + 6, 0, -503); PROPS.hatch.y = terrainAt(PROPS.hatch.x, PROPS.hatch.z); // just outside the south gate, below the Stacks
  const h = new THREE.Group(); h.position.copy(PROPS.hatch); scene.add(h);
  pbox(1.6, 0.25, 1.6, 0x3a2e24, 0, 0.12, 0, h); pbox(0.1, 0.9, 0.1, 0x8a7a5a, 0.7, 0.45, 0.7, h);
  const lamp = pbox(0.25, 0.3, 0.25, 0xffb050, 0.7, 1, 0.7, h); lamp.material = new THREE.MeshBasicMaterial({ color: 0xffb050 });
  site.build = async () => {
    const m = await farFirst(site, 'lowerward', {});
    // larger, so the tenements read at human scale from the city; its lowest streets sit just above a rock shelf that
    // stands clear of the ridge in front (the shelf lies past the map edge, so it brings its own ground)
    let ridge = 0; for (let x = L.x - 120; x <= L.x + 120; x += 20) for (let z = -600; z <= -540; z += 15) ridge = Math.max(ridge, terrainAt(x, z));
    const H = ridge - 4; // the shelf tucks behind the ridge; the tenements rise above it
    m.scale.setScalar(1.45); m.position.set(L.x, H, L.z); m.rotation.y = 0.35; scene.add(m);
    if (!site.shelf) site.shelf = shelf(L.x, L.z, H - 1.4);
    return m;
  };
  site.enter = () => { if (!G.flags.saw_ward) { G.flags.saw_ward = true; G.ui.subtitle("Elias: The Stacks. So that's where Saint Creek keeps the people who build its lights, piled up the mountain like crates.", 6); } };
  sites.push(site);
  G.props.push({ pos: PROPS.hatch, label: 'Knock at the market hatch', r: 3, use: () => {
    sfx('thud');
    if (!G.flags.hatch_met) { G.flags.hatch_met = true; G.ui.subtitle('Fence: Two knocks and a cough, friend. Next time. Now — you buying, or just bleeding on my step?', 5.5); }
    setTimeout(() => G.ui.openShop('hatch'), G.flags.hatch_met ? 300 : 2400);
  } });
}

export function updateLandmarks(dt) {
  // unlit scans follow the real light: full only with the sun well up, dimming through dusk into night
  const sunUp = THREE.MathUtils.smoothstep(env.sunDir.y, -0.05, 0.45);
  U.lit.value = THREE.MathUtils.lerp(0.36, 0.92, sunUp) * (1 - env.night * 0.15) * (1 - env.cloud * 0.18 - env.rain * 0.1);
  if (waterMesh?.material.isMeshStandardMaterial) waterMesh.material.envMapIntensity = 0.9 * (1 - 0.85 * env.night) * (1 - env.cloud * 0.3);
  const P = G.player?.pos; if (!P) return;
  for (const s of sites) {
    const d = Math.hypot(P.x - s.pos.x, P.z - s.pos.z);
    if (!s.root && !s.loading && d < s.dist) { s.loading = true; s.build().then((r) => { s.root = r; }).catch((e) => console.warn('landmark', e)); }
    if (s.root) {
      lodTick(s, d);
      const v = d < s.cull, farV = v && !s.lod?.farHidden;
      if (s.root.visible !== farV) s.root.visible = farV;
      if (s.lod?.full && !v) s.lod.full.visible = false;
      if (v) s.tick?.(dt);
    }
    const de = s.enterAt ? Math.hypot(P.x - s.enterAt.x, P.z - s.enterAt.z) : d;
    if (s.enter && s.root && de < (s.enterD || 70) && G.mode === 'play') { s.enter(); s.enter = null; }
  }
}

const TA_LM = {
  'Elias: Mercy Valley... there were farms down there. Blackwell called it a reservoir. The Wren house still has its chimney above the water.': 'எலியாஸ்: மெர்சி பள்ளத்தாக்கு... அங்கே பண்ணைகள் இருந்துச்சு. பிளாக்வெல் அதை நீர்த்தேக்கம்னு சொன்னாங்க. ரென் வீட்டோட புகைபோக்கி இன்னும் தண்ணிக்கு மேல நிக்குது.',
  'Elias: Quiet out here. Too quiet for a house that still has its lamps lit.': 'எலியாஸ்: இங்கே ரொம்ப அமைதி. இன்னும் விளக்கு எரியுற வீட்டுக்கு இது ரொம்பவே அமைதி.',
  "Elias: Oilcloth, sealed with wax... that's Daniel's knot. He was here, before the water.": 'எலியாஸ்: மெழுகு வெச்சு மூடின எண்ணெய்த்துணி... இது டேனியலோட முடிச்சு. தண்ணி வர்றதுக்கு முன்னாடி அவன் இங்கே வந்திருக்கான்.',
  "Found: Daniel's Lantern Society papers": 'கிடைத்தது: டேனியலின் லாந்தர் சங்க ஆவணங்கள்',
  'Elias: Stone walls, no wires, no smoke from an engine. People up here chose to forget the old world... on purpose.': 'எலியாஸ்: கல் சுவர்கள், கம்பிகள் இல்லை, இயந்திரப் புகை இல்லை. இங்கே இருக்கிறவங்க பழைய உலகத்தை வேணும்னே மறந்துட்டாங்க.',
  'Gatekeeper: Leave your iron at the gate, stranger, and your machines at the bottom of the hill.': 'வாயில்காப்பாளர்: அந்நியனே, உன் இரும்பை வாசல்லயே விடு, உன் இயந்திரங்களை மலையடிவாரத்திலயே விட்டுடு.',
  'Elias: They let me in. Lamps of tallow, a forge, children reading by daylight. No hum, anywhere.': 'எலியாஸ்: உள்ளே விட்டாங்க. கொழுப்பு விளக்குகள், ஒரு பட்டறை, பகல் வெளிச்சத்துல படிக்கிற பிள்ளைங்க. எங்கேயும் அந்த ரீங்காரம் இல்லை.',
  "Elias: Eagle's Rest. A whole village hanging off the rock... no rider takes that wall. The Gathering meets down here, at the lift-head.": 'எலியாஸ்: கழுகு ஓய்வு. பாறையில தொங்குற ஒரு முழு கிராமம்... எந்தக் குதிரைக்காரனும் அந்தச் சுவரை ஏற முடியாது. கூட்டம் இங்கே, தூக்கியோட உச்சியில கூடுது.',
  "Liftman: Hold the rail. Old Jenny's done this climb ten thousand times and dropped nobody. Yet.": 'தூக்கிக்காரர்: கம்பியைப் பிடிச்சுக்கோ. நம்ம ஜென்னி இந்த ஏற்றத்தைப் பத்தாயிரம் தடவை ஏறியிருக்கா, யாரையும் கீழே போடலை. இதுவரைக்கும்.',
  "Elias: The Stacks. So that's where Saint Creek keeps the people who build its lights, piled up the mountain like crates.": 'எலியாஸ்: தி ஸ்டாக்ஸ். செயின்ட் க்ரீக் தன் விளக்குகளைக் கட்டுறவங்களை அங்கேதான் வெச்சிருக்கு — பெட்டிகள் மாதிரி மலை மேல அடுக்கி.',
  'Fence: Two knocks and a cough, friend. Next time. Now — you buying, or just bleeding on my step?': 'கள்ளச்சந்தைக்காரன்: ரெண்டு தட்டு, ஒரு இருமல், நண்பா. அடுத்த தடவை. இப்போ — வாங்கப் போறியா, இல்லை என் படியில ரத்தம் சிந்தப் போறியா?',
  'Row out to the drowned house': 'மூழ்கிய வீட்டுக்குப் படகில் செல்',
  'Row back to the shore': 'படகில் கரைக்குத் திரும்பு',
  'Climb up to the attic': 'பரணுக்கு ஏறு',
  'Knock at the fortress gate': 'கோட்டை வாசலைத் தட்டு',
  'Read the Iron Compact': 'இரும்பு உடன்படிக்கையைப் படி',
  'Walk back out through the gate': 'வாசல் வழியே வெளியே நட',
  "Ride the mule lift up to Eagle's Rest": 'கோவேறு கழுதைத் தூக்கியில் கழுகு ஓய்வுக்கு ஏறு',
  'Ride the mule lift down': 'கோவேறு கழுதைத் தூக்கியில் கீழே இறங்கு',
  'Read the roster on the war table': 'போர் மேசையில் உள்ள பட்டியலைப் படி',
  'Knock at the market hatch': 'சந்தைக் கதவைத் தட்டு',
};
