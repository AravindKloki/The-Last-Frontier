// Chapters 3–8: Saint Creek (the city of lights and Tower 9), the frozen north (Iron Peak Pass, Hollow Pines,
// the Northern Transmitter, the Snowbound Vault), Fort Blackwell and the Dustfall facility where ORACLE sleeps.
// Pieces whose look follows the story (Blackwood's barricades and fires, the vault door, the transmitter relays,
// the ORACLE core) are kept in G.c3 and toggled by chapters.js from the save's flags.
import * as THREE from '../vendor/three.module.min.js';
import { G } from './util.js';
import { heightAt, LOC, PROPS, colliders, addObst, mat, windowMat, glowMat, box, signTex, building, fence, campfire, tent, prop, signpost, toWorld } from './world.js';
import { sigilTex } from './world2.js';

const v3 = (x, z, dy = 0) => new THREE.Vector3(x, heightAt(x, z) + dy, z);
const grp = (scene, x, z, ry = 0, y) => { const g = new THREE.Group(); g.position.set(x, y ?? heightAt(x, z), z); g.rotation.y = ry; scene.add(g); return g; };
function wall(x0, z0, x1, z1, h) { const y = heightAt((x0 + x1) / 2, (z0 + z1) / 2); colliders.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: y - 3, y1: y + h }); }
const dyn = (o) => { o.userData.dyn = true; return o; };
function lattice(g, h, w, c = 0x55595e) {
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = box(0.35, h, 0.35, c, a * w, h / 2, b * w, g, 'metal'); l.rotation.set(b * 0.05, 0, -a * 0.05); }
  for (let y = 4; y < h - 2; y += 4) { const k = w * (1 - (y / h) * 0.3); box(k * 2, 0.15, 0.15, c, 0, y, k, g, 'metal'); box(k * 2, 0.15, 0.15, c, 0, y, -k, g, 'metal'); box(0.15, 0.15, k * 2, c, k, y, 0, g, 'metal'); box(0.15, 0.15, k * 2, c, -k, y, 0, g, 'metal'); }
}
function stall(scene, x, z, ry, cloth) {
  const g = grp(scene, x, z, ry);
  box(2.6, 0.9, 1.2, 0x6a4a2e, 0, 0.45, 0, g, 'plank');
  for (const [a, b] of [[-1.2, -0.5], [1.2, -0.5], [-1.2, 0.5], [1.2, 0.5]]) box(0.1, 2.4, 0.1, 0x4a3a2a, a, 1.2, b, g);
  const roof = box(2.9, 0.08, 1.7, cloth, 0, 2.4, 0, g, 'cloth'); roof.rotation.x = 0.15;
  for (let i = 0; i < 4; i++) box(0.3, 0.25, 0.3, [0xc0503a, 0xd8b050, 0x6a8a3a, 0x9a6a3a][i], -0.9 + i * 0.6, 1.02, 0.1, g, 'grain');
  addObst(x, z, 1.3, 1.2); return g;
}
function brick(scene, o) { return building(scene, { porch: false, ...o, wall: o.wall ?? 0x7a4636, roof: o.roof ?? 0x2e2a2a }); }

export function buildLate(scene, R) {
  const c3 = (G.c3 = {});

  // ================= Saint Creek =================
  const sc = LOC.saint, sx = sc.x, sz = sc.z;
  const row = [
    { x: -40, z: -11, sign: 'GRAND HOTEL', w: 14, d: 10, h: 9, wall: 0x8a5a44 }, { x: -22, z: -11, sign: 'SAINT CREEK BANK', w: 11, d: 9, h: 8, wall: 0x9a8a78 },
    { x: -7, z: -11, sign: 'TELEGRAPH', w: 8, d: 8, h: 6, wall: 0x6a5446 }, { x: 18, z: -11, sign: 'APOTHECARY', w: 8, d: 8, h: 7, wall: 0x7a4636 },
    { x: 32, z: -11, sign: 'GUNSMITH', w: 9, d: 8, h: 6, wall: 0x5a4a40 }, { x: 46, z: -11, sign: 'THEATRE', w: 12, d: 10, h: 10, wall: 0x8a3a3a },
  ];
  for (const b of row) { brick(scene, { ...b, x: sx + b.x, z: sz + b.z, yaw: 0 }); brick(scene, { ...b, x: sx - b.x + 4, z: sz + 13, yaw: Math.PI, sign: ({ 'GRAND HOTEL': 'CAFE ROYALE', 'SAINT CREEK BANK': 'LAND OFFICE', TELEGRAPH: 'LAUNDRY', APOTHECARY: 'MILLINER', GUNSMITH: 'BOARDING HOUSE', THEATRE: 'MARKET HALL' })[b.sign] }); }
  // Blackwell Industries headquarters and its records office (open to the street, the archive is inside)
  const hq = brick(scene, { x: sx + 12, z: sz - 30, yaw: 0, w: 18, d: 12, h: 13, wall: 0x3a3e44, roof: 0x1e2124, sign: 'BLACKWELL INDUSTRIES' });
  const rec = brick(scene, { x: sx - 22, z: sz - 32, yaw: 0, w: 12, d: 9, h: 6, wall: 0x4a4e54, roof: 0x24272a, open: true });
  PROPS.archive = toWorld(rec, 0, 0, -2.6); prop(scene, 'terminal', PROPS.archive.x, PROPS.archive.z);
  PROPS.hqDoor = toWorld(hq, 0, 0, hq.userData.front + 1.6);
  // the infirmary where Dr. Evelyn Shaw is kept
  const inf = brick(scene, { x: sx - 40, z: sz - 30, yaw: 0, w: 10, d: 8, h: 6, wall: 0xc8c4bc, roof: 0x3a3e44, open: true });
  PROPS.evelynCell = toWorld(inf, 0, 0, -1);
  // a back-alley courtyard that hides the underground market
  const mk = { x: sx - 30, z: sz + 34 };
  const cellar = brick(scene, { x: mk.x, z: mk.z + 10, yaw: Math.PI, w: 9, d: 7, h: 5, wall: 0x5a3a2c, sign: 'COPPER KETTLE' });
  PROPS.marketDoor = toWorld(cellar, 0, 0, cellar.userData.front + 1.4);
  [[-8, -2, 0.2, 0x7a2a2a], [0, -6, 0, 0x2a4a6a], [8, -2, -0.2, 0x5a6a2a], [-6, 6, 0.6, 0x6a3a6a]].forEach(([dx, dz, ry, c]) => stall(scene, mk.x + dx, mk.z + dz, ry, c));
  PROPS.coatRack = v3(mk.x + 10, mk.z + 6); prop(scene, 'crate', PROPS.coatRack.x + 1.2, PROPS.coatRack.z);
  const rack = grp(scene, PROPS.coatRack.x, PROPS.coatRack.z); box(0.1, 1.9, 0.1, 0x3a2a1a, 0, 0.95, 0, rack); box(0.5, 0.9, 0.2, 0x5c6166, 0.2, 1.3, 0, rack, 'cloth');
  // Tower 9: a lattice spire with a slowly turning ring of light
  const t9 = grp(scene, sx, sz - 52); lattice(t9, 46, 3.2, 0x4a4e54);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.35, 8, 28), new THREE.MeshBasicMaterial({ color: 0x6ff0e6 })); ring.position.y = 40; ring.rotation.x = Math.PI / 2; t9.add(ring); c3.ring = dyn(ring);
  const tl = new THREE.PointLight(0x6ff0e6, 0, 120, 1.4); tl.position.y = 40; t9.add(tl); c3.towerLight = tl;
  addObst(sx, sz - 52, 4, 46); PROPS.tower9 = v3(sx + 5, sz - 46);
  prop(scene, 'terminal', PROPS.tower9.x, PROPS.tower9.z, Math.PI);
  // gas lamps along both streets; they make the city glow at night
  for (let x = -48; x <= 52; x += 12) { prop(scene, 'lamp', sx + x, sz - 4.5); prop(scene, 'lamp', sx + x + 6, sz + 6); }
  for (let z = -40; z <= 30; z += 14) prop(scene, 'lamp', sx + 5, sz + z);
  const cl = new THREE.PointLight(0xffb070, 0, 70, 1.5); cl.position.set(sx, heightAt(sx, sz) + 6, sz); scene.add(cl); c3.cityLight = cl;
  // city wall of timber palisade, broken by the east checkpoint gate and a south road
  const pal = (x0, z0, x1, z1) => { fence([[x0, z0], [x1, z1]]); wall(x0 - 0.4, z0 - 0.4, x1 + 0.4, z1 + 0.4, 2.6); };
  pal(sx - 64, sz - 44, sx - 64, sz + 44); pal(sx - 64, sz + 44, sx + 64, sz + 44); pal(sx + 64, sz + 10, sx + 64, sz + 44); pal(sx + 64, sz - 44, sx + 64, sz - 10);
  // checkpoint on the east road
  const cp = LOC.checkpoint, gate = grp(scene, cp.x, cp.z);
  for (const s of [-1, 1]) { box(0.8, 4, 0.8, 0x3a3e44, 0, 2, s * 5, gate, 'metal'); }
  const bar = dyn(new THREE.Group()); bar.position.set(0, 1.2, -5); gate.add(bar); box(0.2, 0.2, 9.6, 0xc8b050, 0, 0, 4.8, bar, 'metal'); c3.barrier = bar;
  const booth = grp(scene, cp.x + 3, cp.z - 8); box(2.4, 2.6, 2.4, 0x5c6166, 0, 1.3, 0, booth, 'plank'); box(2.8, 0.2, 2.8, 0x2c3034, 0, 2.7, 0, booth); addObst(cp.x + 3, cp.z - 8, 1.6, 3);
  const cs = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.7), new THREE.MeshLambertMaterial({ map: signTex('CHECKPOINT — PAPERS', '#1d2328', '#d9dde0'), side: THREE.DoubleSide }));
  cs.position.set(cp.x + 1.6, heightAt(cp.x, cp.z) + 4.4, cp.z); cs.rotation.y = Math.PI / 2; scene.add(cs);
  PROPS.checkpointBooth = v3(cp.x + 1.6, cp.z - 6);
  signpost(scene, -140, -432, [['Saint Creek', -1.4], ['Blackwood', 1.2]]);
  for (let i = 0; i < 6; i++) prop(scene, R() < 0.5 ? 'barrel' : 'crate', sx + 20 + R() * 30, sz + 20 + R() * 16);
  prop(scene, 'wagon', sx + 30, sz + 26, 1.2);

  // ================= The frozen north =================
  const ip = LOC.ironpass;
  for (let i = 0; i < 3; i++) { const p = [[-6, -10], [12, 22], [-20, 46]][i]; PROPS['warm' + i] = v3(ip.x + p[0], ip.z + p[1]); campfire(scene, PROPS['warm' + i].x, PROPS['warm' + i].z); }
  prop(scene, 'wagon', ip.x + 6, ip.z - 4, 0.9); tent(scene, ip.x - 10, ip.z - 14, 1, 0xd8d4c8);
  const hp = LOC.frozen;
  [[-18, -12, 0.4], [14, -16, -0.3], [-22, 10, 1.6], [20, 12, -1.7], [0, 22, Math.PI]].forEach(([dx, dz, ry]) => building(scene, { x: hp.x + dx, z: hp.z + dz, yaw: ry, w: 7, d: 6, h: 3.4, wall: 0x4a3828, roof: 0xe4eaee }));
  const lodge = building(scene, { x: hp.x, z: hp.z - 22, yaw: 0, w: 12, d: 9, h: 5, wall: 0x3e2e22, roof: 0xe4eaee, sign: 'HOLLOW PINES' });
  PROPS.elder = toWorld(lodge, 0, 0, lodge.userData.front + 1.6);
  campfire(scene, hp.x, hp.z); PROPS.frozenFire = v3(hp.x + 2, hp.z + 2);
  for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283, t = grp(scene, hp.x + Math.cos(a) * 9, hp.z + Math.sin(a) * 9); box(0.5, 3 + (i % 3), 0.5, 0x5a4030, 0, 1.6, 0, t, 'bark'); box(0.9, 0.5, 0.9, 0xa0503a, 0, 3.1 + (i % 3), 0, t); }
  const pond = new THREE.Mesh(new THREE.CircleGeometry(8, 24), new THREE.MeshPhongMaterial({ color: 0xbcd8e4, shininess: 90 })); pond.rotation.x = -Math.PI / 2; pond.position.set(hp.x + 26, heightAt(hp.x + 26, hp.z - 4) + 0.08, hp.z - 4); scene.add(pond);
  PROPS.trialStone = v3(hp.x - 6, hp.z + 30); const ts = grp(scene, PROPS.trialStone.x, PROPS.trialStone.z); box(1.2, 2.4, 0.6, 0x8a8a84, 0, 1.2, 0, ts, 'rock');
  // Northern Transmitter: mast, cable runs and four relay cabinets that must be thrown in the right order
  const tr = LOC.transmitter, mast = grp(scene, tr.x, tr.z - 10); lattice(mast, 38, 2.6);
  const shed = building(scene, { x: tr.x + 10, z: tr.z + 6, yaw: -Math.PI / 2, w: 8, d: 6, h: 3.4, wall: 0x6a6e70, roof: 0x3a3e40 });
  PROPS.transmitterKey = toWorld(shed, 0, 0, shed.userData.front + 1.2);
  addObst(tr.x, tr.z - 10, 3, 38);
  c3.relays = [];
  for (let i = 0; i < 4; i++) {
    const x = tr.x - 9 + i * 6, z = tr.z + 4, g = grp(scene, x, z);
    box(1, 1.8, 0.7, 0x4a5056, 0, 0.9, 0, g, 'metal');
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), new THREE.MeshBasicMaterial({ color: 0x333333 })); lamp.position.set(0, 1.95, 0); g.add(lamp);
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.3), new THREE.MeshLambertMaterial({ map: signTex(['NORTH', 'EAST', 'SOUTH', 'WEST'][i], '#2a2e32', '#e0e4e8') })); plate.position.set(0, 1.4, 0.36); g.add(plate);
    addObst(x, z, 0.7, 1.8); PROPS['relay' + i] = v3(x, z + 1.4); c3.relays.push(lamp);
  }
  // the Snowbound Vault, sunk into the hillside
  const vt = LOC.vault, vg = grp(scene, vt.x, vt.z);
  box(12, 6, 8, 0x8b8b86, 0, 2, -4, vg, 'rock'); box(14, 1, 10, 0xe4eaee, 0, 5.4, -4, vg);
  const door = dyn(new THREE.Group()); door.position.set(-1.6, 0, 0.05); vg.add(door); box(3.2, 3.4, 0.4, 0x5a5e62, 1.6, 1.7, 0, door, 'metal'); c3.vaultDoor = door;
  colliders.push({ x0: vt.x - 6, x1: vt.x + 6, z0: vt.z - 8, z1: vt.z - 0.2, y0: vg.position.y - 2, y1: vg.position.y + 6 });
  PROPS.vaultDoor = v3(vt.x, vt.z + 2.4); PROPS.charter = v3(vt.x + 3, vt.z + 4); prop(scene, 'terminal', PROPS.charter.x, PROPS.charter.z, Math.PI);

  // ================= Fort Blackwell and Dustfall =================
  const ft = LOC.fort;
  const fwall = (x0, z0, x1, z1) => { fence([[x0, z0], [x1, z1]]); wall(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, 3); };
  fwall(ft.x - 22, ft.z - 18, ft.x + 22, ft.z - 18); fwall(ft.x - 22, ft.z + 18, ft.x + 22, ft.z + 18);
  fwall(ft.x - 22, ft.z - 18, ft.x - 22, ft.z - 5); fwall(ft.x - 22, ft.z + 5, ft.x - 22, ft.z + 18); fwall(ft.x + 22, ft.z - 18, ft.x + 22, ft.z - 5); fwall(ft.x + 22, ft.z + 5, ft.x + 22, ft.z + 18);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const t = grp(scene, ft.x + a * 22, ft.z + b * 18); for (const [p, q] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.3, 7, 0.3, 0x4a3a2c, p, 3.5, q, t); box(2.6, 0.2, 2.6, 0x5a4a3a, 0, 7, 0, t, 'plank'); box(2.8, 1.2, 2.8, 0x5c6166, 0, 7.8, 0, t, 'plank'); }
  building(scene, { x: ft.x, z: ft.z - 8, w: 12, d: 7, h: 4, wall: 0x5c6166, roof: 0x2c3034, sign: 'FORT BLACKWELL' });
  tent(scene, ft.x - 12, ft.z + 8, 1.2, 0x6a6e70); tent(scene, ft.x + 12, ft.z + 8, 1.2, 0x6a6e70); campfire(scene, ft.x, ft.z + 6);
  const df = LOC.dustfall, dx = df.x, dz = df.z;
  const cwall = (x0, z0, x1, z1) => { const g = grp(scene, (x0 + x1) / 2, (z0 + z1) / 2); box(Math.abs(x1 - x0) + 1, 4, Math.abs(z1 - z0) + 1, 0x8a8880, 0, 2, 0, g, 'rock'); wall(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, 4); };
  cwall(dx - 30, dz - 28, dx + 30, dz - 28); cwall(dx - 30, dz + 28, dx + 30, dz + 28); cwall(dx + 30, dz - 28, dx + 30, dz + 28);
  cwall(dx - 30, dz - 28, dx - 30, dz - 6); cwall(dx - 30, dz + 6, dx - 30, dz + 28);
  for (const [a, b, r] of [[-14, -14, 7], [14, -12, 6], [12, 14, 5]]) { const d = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0xa8a6a0, 'rock')); d.position.set(dx + a, heightAt(dx + a, dz + b) - 0.3, dz + b); d.castShadow = d.receiveShadow = true; scene.add(d); addObst(dx + a, dz + b, r * 0.92, r); }
  const ant = grp(scene, dx + 20, dz - 20); lattice(ant, 30, 2);
  const coreHall = building(scene, { x: dx - 2, z: dz + 8, yaw: 0, w: 14, d: 10, h: 7, wall: 0x6a6e72, roof: 0x3a3e42, open: true });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4, 2), new THREE.MeshBasicMaterial({ color: 0x6ff0e6 })); core.position.copy(toWorld(coreHall, 0, 2.6, -1.6)); scene.add(core); c3.core = dyn(core);
  const coreL = new THREE.PointLight(0x6ff0e6, 3, 30, 1.6); coreL.position.copy(core.position); scene.add(coreL); c3.coreLight = coreL;
  PROPS.oracle = toWorld(coreHall, 0, 0, 1.2); prop(scene, 'terminal', PROPS.oracle.x, PROPS.oracle.z, Math.PI);
  const sig = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshLambertMaterial({ map: sigilTex() })); sig.position.copy(toWorld(coreHall, 0, 4.6, -4.8)); scene.add(sig);
  const dsign = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.9), new THREE.MeshLambertMaterial({ map: signTex('DUSTFALL — ORACLE CONTINUITY', '#2a2e32', '#e0e4e8'), side: THREE.DoubleSide }));
  dsign.position.set(dx - 31, heightAt(dx - 31, dz) + 4.6, dz); dsign.rotation.y = Math.PI / 2; scene.add(dsign);

  // ================= Blackwood under siege (Chapter 6) =================
  c3.barricades = [];
  [[-60, 0, Math.PI / 2], [60, 0, Math.PI / 2], [0, 32, 0]].forEach(([x, z, ry], i) => {
    const g = grp(scene, x, z, ry); g.visible = false;
    for (let k = 0; k < 3; k++) { const p = box(5, 0.35, 0.35, 0x5a4030, 0, 0.5 + k * 0.5, 0, g, 'plank'); p.rotation.z = (k - 1) * 0.12; }
    box(0.8, 1.1, 0.8, 0x5c3d22, -2.8, 0.55, 0, g); c3.barricades.push(g); PROPS['barricade' + i] = v3(x, z);
  });
  c3.smoke = [];
  for (const [x, z] of [[42, 17], [-14, 16], [5, -17]]) {
    const g = grp(scene, x, z); g.visible = false;
    for (let i = 0; i < 5; i++) { const s = new THREE.Mesh(new THREE.SphereGeometry(1.6, 7, 5), new THREE.MeshBasicMaterial({ color: 0x2a2624, transparent: true, opacity: 0.45, depthWrite: false })); s.userData.t = i / 5; g.add(dyn(s)); }
    c3.smoke.push(g);
  }
  // Daniel's grave marker / the brothers' fire at the ranch for the epilogue
  PROPS.porch = v3(LOC.ranch.x + 10, LOC.ranch.z + 10);
  PROPS.warTable = PROPS.saloon;
  PROPS.dynoStart = v3(256, -200);
}
