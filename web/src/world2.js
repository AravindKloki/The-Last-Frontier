// Chapter 2 — Survival: the places Elias reaches after the Gulch. Built once at load; pieces whose look depends on
// story state (the camp, the trestle repair, the train wreck, outpost lights) are kept in G.c2 and toggled by
// chapter2.js from the save's flags, so a loaded game always shows the world exactly as the player left it.
import * as THREE from '../vendor/three.module.min.js';
import { vlight } from './lights.js';
import { G, lerp } from './util.js';
import {
  heightAt, overlays, LOC, PROPS, colliders, addObst, mat, windowMat, box, signTex, building, inst, pushInst, fence, campfire, tent, prop, signpost, toWorld,
  RAIL_Z, RAIL_X0, RAIL_X1, CANYON,
} from './world.js';

const v3 = (x, z, dy = 0) => new THREE.Vector3(x, heightAt(x, z) + dy, z);
const grp = (scene, x, z, ry = 0, y) => { const g = new THREE.Group(); g.position.set(x, y ?? heightAt(x, z), z); g.rotation.y = ry; scene.add(g); return g; };
function wall(x0, z0, x1, z1, h) { colliders.push({ x0: Math.min(x0, x1), x1: Math.max(x0, x1), z0: Math.min(z0, z1), z1: Math.max(z0, z1), y0: heightAt((x0 + x1) / 2, (z0 + z1) / 2) - 3, y1: heightAt((x0 + x1) / 2, (z0 + z1) / 2) + h }); }

// The unknown supplier's mark: a black triangle inside a ring, stamped on every crate that matters this chapter.
export function sigilTex() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
  x.fillStyle = '#6b5a40'; x.fillRect(0, 0, 128, 128); x.strokeStyle = '#141414'; x.lineWidth = 9;
  x.beginPath(); x.arc(64, 64, 44, 0, 7); x.stroke();
  x.fillStyle = '#141414'; x.beginPath(); x.moveTo(64, 30); x.lineTo(96, 84); x.lineTo(32, 84); x.closePath(); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
let sigilMat;
function sigilCrate(scene, x, z, ry = 0, s = 1) {
  const g = grp(scene, x, z, ry); box(1.3 * s, 1 * s, 1 * s, 0x5a4a34, 0, 0.5 * s, 0, g, 'plank');
  sigilMat ||= new THREE.MeshLambertMaterial({ map: sigilTex() });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.7 * s, 0.7 * s), sigilMat); m.position.set(0, 0.5 * s, 0.51 * s); g.add(m);
  addObst(x, z, 0.8 * s, 1.1 * s); return g;
}

// rail height along the line; across the gully the deck runs straight between the two banks
export const DECK = { x0: 338, x1: 382 };
export function railY(x) {
  if (x > DECK.x0 && x < DECK.x1) return lerp(heightAt(DECK.x0, RAIL_Z), heightAt(DECK.x1, RAIL_Z), (x - DECK.x0) / (DECK.x1 - DECK.x0)) + 0.35;
  return heightAt(x, RAIL_Z) + 0.12;
}
export const GAP = { x0: 354, x1: 366 };

function makeTrain() {
  const g = new THREE.Group(), loco = new THREE.Group(); g.add(loco);
  const iron = 0x1f2224, red = 0x6a2a20;
  const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.85, 5.2, 16), mat(iron, 'metal')); boiler.rotation.z = Math.PI / 2; boiler.position.set(0.6, 2.1, 0); boiler.castShadow = true; loco.add(boiler);
  box(2.6, 2.6, 2.4, red, -2.6, 2.4, 0, loco, 'plank'); box(3, 0.2, 2.8, iron, -2.6, 3.8, 0, loco, 'metal');
  box(0.5, 0.6, 0.5, 0, -2.6, 2.8, 1.21, loco, windowMat); box(0.5, 0.6, 0.5, 0, -2.6, 2.8, -1.21, loco, windowMat);
  const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.28, 1.4, 10), mat(iron, 'metal')); stack.position.set(2.5, 3.3, 0); loco.add(stack);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), mat(0x8a6a2a, 'metal')); dome.position.set(0.4, 3, 0); loco.add(dome);
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: 0xfff0b0 })); lamp.position.set(3.3, 2.7, 0); loco.add(lamp);
  const cc = box(1.2, 0.9, 2.2, red, 3.6, 0.6, 0, loco, 'metal'); cc.rotation.z = -0.5;
  box(7.4, 0.5, 2.4, iron, 0, 0.95, 0, loco, 'metal');
  const wheels = [];
  for (const wx of [-2.6, -1, 0.8, 2.4]) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(wx < 0 ? 0.75 : 0.5, wx < 0 ? 0.75 : 0.5, 0.2, 14), mat(0x2a2a2a, 'metal')); w.rotation.x = Math.PI / 2; w.position.set(wx, wx < 0 ? 0.75 : 0.5, s * 1.05); loco.add(w); wheels.push(w); }
  const cars = [];
  for (let i = 0; i < 2; i++) {
    const car = new THREE.Group(); car.position.x = -9 - i * 8.6; g.add(car); cars.push(car);
    box(7.6, 2.8, 2.6, i ? 0x5a4632 : 0x6e3a2a, 0, 2.3, 0, car, 'plank'); box(7.8, 0.2, 2.8, 0x2a2a2a, 0, 3.75, 0, car, 'metal'); box(7.6, 0.4, 2.4, iron, 0, 0.8, 0, car, 'metal');
    for (const wx of [-2.8, 2.8]) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 12), mat(0x2a2a2a, 'metal')); w.rotation.x = Math.PI / 2; w.position.set(wx, 0.45, s * 1.05); car.add(w); wheels.push(w); }
  }
  const smoke = []; for (let i = 0; i < 10; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.5, 7, 5), new THREE.MeshLambertMaterial({ color: 0x8a8580, transparent: true, opacity: 0.55, depthWrite: false })); p.visible = false; g.add(p); smoke.push({ m: p, t: i / 10 }); }
  g.userData = { loco, cars, wheels, smoke, stack };
  return g;
}

export function buildChapter2(scene, R) {
  const c2 = (G.c2 = {});

  // ---- Lone Pine Camp: a bare clearing until Elias makes it his ----
  const cp = LOC.camp;
  c2.camp = grp(scene, cp.x, cp.z); c2.camp.visible = false;
  const cf = campfire(scene, cp.x + 2, cp.z + 1); c2.campFire = cf; cf.visible = false;
  const tn = tent(scene, cp.x - 4, cp.z - 3, 1, 0x9a8a6a); c2.campTent = tn; tn.visible = false;
  box(0.9, 0.15, 2, 0x6a4a3a, -4.5, 0.08, 2.5, c2.camp, 'cloth'); box(0.9, 0.18, 0.4, 0x8a7a5a, -4.5, 0.18, 3.3, c2.camp, 'cloth'); // bedroll & pillow
  for (const [dx, dz] of [[4, -2], [-1, -6]]) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 2, 8), mat(0x5a4030, 'bark')); l.rotation.z = Math.PI / 2; l.position.set(dx, 0.28, dz); l.rotation.y = dx; c2.camp.add(l); }
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 0), mat(0x7a6e60, 'rock')); rock.position.set(cp.x + 7, heightAt(cp.x + 7, cp.z + 5) + 0.6, cp.z + 5); rock.castShadow = true; scene.add(rock); addObst(cp.x + 7, cp.z + 5, 1.4, 2);
  PROPS.campSite = v3(cp.x, cp.z + 2); PROPS.bedroll = toWorld(c2.camp, -4.5, 0, 3.6); PROPS.campCook = v3(cp.x + 3.5, cp.z + 2.2);
  c2.wood = [[cp.x + 22, cp.z - 9], [cp.x - 18, cp.z + 16], [cp.x + 6, cp.z + 25]].map(([x, z], i) => {
    const g = grp(scene, x, z, i);
    for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.14, 1.4, 6), mat(0x5a4030, 'bark')); l.rotation.z = Math.PI / 2; l.position.set(0, 0.14 + (k > 2 ? 0.24 : 0), (k % 3) * 0.26 - 0.26); g.add(l); }
    PROPS['wood' + i] = v3(x, z); return g;
  });

  // ---- Willow Flats: a settlers' town that Blackwell's paper hasn't reached yet ----
  const wf = LOC.settle;
  const post = building(scene, { x: wf.x, z: wf.z + 16, yaw: Math.PI, w: 11, d: 9, h: 4.4, wall: 0x8e7656, sign: 'HAYES TRADING POST' });
  PROPS.martha = toWorld(post, 0, 0, post.userData.front + 1.8);
  const homes = [[-24, 6, Math.PI / 2], [-22, -14, Math.PI / 2], [24, 4, -Math.PI / 2], [22, -16, -Math.PI / 2], [0, -26, 0]];
  PROPS.settleHomes = homes.map(([dx, dz, yaw], i) => { const b = building(scene, { x: wf.x + dx, z: wf.z + dz, yaw, w: 7, d: 6, h: 3.3, wall: [0x9a8466, 0x8a7a60, 0xa08a6a, 0x7e6a52, 0x96805e][i] }); return toWorld(b, 0, 0, b.userData.front + 1.4); });
  for (const [dx, dz] of [[-10, -4], [10, -6]]) tent(scene, wf.x + dx, wf.z + dz, 0.9, 0xc0b090);
  const pump = grp(scene, wf.x, wf.z - 4); box(0.4, 1.6, 0.4, 0x3a3f44, 0, 0.8, 0, pump, 'metal'); box(1.1, 0.12, 0.12, 0x3a3f44, 0.4, 1.5, 0, pump, 'metal'); box(1.4, 0.5, 1.4, 0x6a5a48, 0, 0.25, 0, pump, 'rock'); addObst(wf.x, wf.z - 4, 0.8, 1.6);
  PROPS.pump = v3(wf.x + 1.2, wf.z - 4);
  for (let i = 0; i < 6; i++) { const r = box(30, 0.25, 0.6, 0x5f7a30, wf.x - 6, heightAt(wf.x - 6, wf.z - 44 - i * 2.4) + 0.15, wf.z - 44 - i * 2.4, scene); r.castShadow = false; }
  fence([[wf.x - 22, wf.z - 38], [wf.x + 10, wf.z - 38], [wf.x + 10, wf.z - 60], [wf.x - 22, wf.z - 60], [wf.x - 22, wf.z - 38]]);
  prop(scene, 'wagon', wf.x + 14, wf.z + 10, 1.2); for (const x of [-8, 8]) prop(scene, 'lamp', wf.x + x, wf.z + 9);
  signpost(scene, wf.x - 30, wf.z + 30, [['Blackwood', -2.5], ['Willow Flats', 0.6]]);

  // ---- Dry Creek: Wade Kessler's extortion racket ----
  const dc = LOC.drycreek;
  campfire(scene, dc.x, dc.z); tent(scene, dc.x - 7, dc.z + 4, 1.1, 0x8a7a5a); tent(scene, dc.x + 6, dc.z + 6, 1, 0x7a6a50);
  const lean = grp(scene, dc.x + 2, dc.z - 9); for (const s of [-1, 1]) box(0.15, 2.4, 0.15, 0x4a3a2c, s * 2, 1.2, 1.2, lean, 'bark'); const lr = box(4.6, 0.12, 3, 0x6a5a40, 0, 1.9, 0, lean, 'plank'); lr.rotation.x = 0.35;
  for (const [dx, dz] of [[4, -8], [5, -9.3], [-12, -2], [10, 1]]) prop(scene, R() < 0.5 ? 'crate' : 'barrel', dc.x + dx, dc.z + dz);
  PROPS.wadeChest = v3(dc.x + 2.5, dc.z - 10.5); prop(scene, 'chest', PROPS.wadeChest.x, PROPS.wadeChest.z, 0.2);

  // ---- the railway, Coyote Trestle and its gap ----
  const steel = []; const SEG = 6;
  for (let x = RAIL_X0; x < RAIL_X1; x += SEG) {
    const xa = x, xb = Math.min(RAIL_X1, x + SEG); if (xb > GAP.x0 && xa < GAP.x1) continue;
    const ya = railY(xa), yb = railY(xb), len = Math.hypot(xb - xa, yb - ya), ang = Math.atan2(yb - ya, xb - xa);
    for (const s of [-0.72, 0.72]) steel.push({ x: (xa + xb) / 2, y: (ya + yb) / 2 + 0.14, z: RAIL_Z + s, len, ang });
  }
  const sm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.13, 0.1), mat(0x5c5e62, 'metal'), steel.length);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  steel.forEach((r, i) => sm.setMatrixAt(i, m4.compose(new THREE.Vector3(r.x, r.y, r.z), q.setFromEuler(e.set(0, 0, r.ang)), new THREE.Vector3(r.len + 0.05, 1, 1)))); sm.castShadow = true; scene.add(sm);
  for (let x = RAIL_X0; x <= RAIL_X1; x += 1.25) if (!(x > GAP.x0 && x < GAP.x1)) pushInst(inst.tie, x, railY(x) - 0.02, RAIL_Z, 0.25, 0.14, 2.4);
  // trestle bents
  const tr = grp(scene, 0, 0, 0, 0);
  for (let x = DECK.x0 + 2; x < DECK.x1; x += 4) {
    const top = railY(x) - 0.15;
    for (const s of [-1.3, 1.3]) { const gy = heightAt(x, RAIL_Z + s), h = top - gy; if (h < 0.3) continue; box(0.35, h, 0.35, 0x5a4532, x, gy + h / 2, RAIL_Z + s, tr, 'bark'); addObst(x, RAIL_Z + s, 0.3, h - 0.3); }
    const gy = heightAt(x, RAIL_Z), h = top - gy; if (h > 2) { const b = box(0.18, Math.hypot(h, 2.6), 0.18, 0x5a4532, x, gy + h / 2, RAIL_Z, tr, 'plank'); b.rotation.x = Math.atan2(2.6, h); }
    if (!(x > GAP.x0 && x < GAP.x1)) box(4.1, 0.25, 3.4, 0x6b543e, x, top, RAIL_Z, tr, 'plank');
  }
  // three repair points: two bolted rail ends and the jack under the gap
  c2.gapParts = [0, 1, 2].map((i) => {
    const g = new THREE.Group(); scene.add(g); g.visible = false;
    const xa = GAP.x0 + i * 4, xb = xa + 4, y = railY(xa + 2);
    box(4.1, 0.25, 3.4, 0x7a6248, xa + 2, y - 0.15, RAIL_Z, g, 'plank');
    for (const s of [-0.72, 0.72]) box(4.05, 0.13, 0.1, 0x6a6c70, xa + 2, y + 0.14, RAIL_Z + s, g, 'metal');
    return g;
  });
  c2.brokenRails = new THREE.Group(); scene.add(c2.brokenRails);
  for (let i = 0; i < 3; i++) { const x = GAP.x0 + 2 + i * 4, b = box(4, 0.13, 0.1, 0x6a6c70, x + (R() - 0.5) * 4, heightAt(x, RAIL_Z + 3) + 0.2, RAIL_Z + 3 + i, c2.brokenRails, 'metal'); b.rotation.set(0.3, R() * 2, 0.4); }
  // the deck is walkable: the trestle top is ground for the player, horses and riders; the gap stays open until each
  // span is repaired (and again once the train has gone through it)
  overlays.push({ x0: DECK.x0, x1: DECK.x1, z0: RAIL_Z - 1.7, z1: RAIL_Z + 1.7, at: (x) => {
    if (x > GAP.x0 && x < GAP.x1) { const i = Math.floor((x - GAP.x0) / 4), f = G.flags || {}; if (!f['trestle_r' + i] || f.train_wrecked) return -Infinity; }
    return railY(x);
  } });
  PROPS.repair0 = v3(DECK.x0 + 1, RAIL_Z + 2.4); PROPS.repair1 = v3(360, RAIL_Z + 1.5); PROPS.repair2 = v3(DECK.x1 - 1, RAIL_Z - 2.4);
  const jack = grp(scene, 360, RAIL_Z + 1.5); box(0.6, 1.4, 0.6, 0x3a3f44, 0, 0.7, 0, jack, 'metal'); c2.jack = jack;
  const tn2 = grp(scene, DECK.x0 - 8, RAIL_Z + 7); box(0.2, 2.6, 0.2, 0x3a3a3a, 0, 1.3, 0, tn2); box(0.6, 0.6, 0.15, 0x8a2a20, 0, 2.6, 0, tn2);
  // tunnel portal where the line leaves the valley
  const tp = grp(scene, RAIL_X1 - 1, RAIL_Z, Math.PI / 2, railY(RAIL_X1 - 1) - 0.2);
  for (const s of [-1, 1]) box(2.2, 7, 4, 0x6f675a, s * 3.4, 3.5, 0, tp, 'rock');
  box(9, 2.6, 4, 0x6f675a, 0, 7.6, 0, tp, 'rock'); box(4.6, 6.4, 0.2, 0x050505, 0, 3.2, 1.2, tp, new THREE.MeshBasicMaterial({ color: 0x050505 }));
  const hill = new THREE.Mesh(new THREE.DodecahedronGeometry(9, 1), mat(0x6f675a, 'rock')); hill.position.set(RAIL_X1 + 6, railY(RAIL_X1) + 3, RAIL_Z); hill.scale.set(1, 1.1, 1.6); scene.add(hill);
  colliders.push({ x0: RAIL_X1 - 3, x1: RAIL_X1 + 14, z0: RAIL_Z - 10, z1: RAIL_Z + 10, y0: railY(RAIL_X1) - 3, y1: railY(RAIL_X1) + 12 });
  c2.train = makeTrain(); c2.train.visible = false; c2.train.userData.dyn = true; scene.add(c2.train);
  c2.wreck = new THREE.Group(); c2.wreck.visible = false; scene.add(c2.wreck);
  { const w = makeTrain(); w.position.set(360, heightAt(360, RAIL_Z) + 0.6, RAIL_Z + 3); w.rotation.set(0.15, 0.5, 1.2); w.userData.cars[1].rotation.set(0.4, -0.6, -0.3); w.userData.smoke.forEach((s) => s.m.removeFromParent()); c2.wreck.add(w); PROPS.wreck = v3(352, RAIL_Z + 6); }

  // ---- Hunters' Lodge: man-hunters with collared hounds ----
  const hl = LOC.hunters;
  const cabin = building(scene, { x: hl.x + 8, z: hl.z + 10, yaw: Math.PI, w: 10, d: 8, h: 3.8, wall: 0x5a4632, roof: 0x3a3028 });
  PROPS.hunterLedger = toWorld(cabin, 2.5, 0, cabin.userData.front + 1.2); prop(scene, 'chest', PROPS.hunterLedger.x, PROPS.hunterLedger.z);
  campfire(scene, hl.x - 2, hl.z - 4);
  const cage = grp(scene, hl.x - 12, hl.z + 6); box(2.6, 0.2, 2.6, 0x3a3a3a, 0, 0.1, 0, cage, 'metal'); box(2.6, 0.12, 2.6, 0x3a3a3a, 0, 2.3, 0, cage, 'metal');
  for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2; box(0.06, 2.2, 0.06, 0x2a2a2a, Math.cos(a) * 1.25, 1.2, Math.sin(a) * 1.25, cage, 'metal'); }
  c2.cageDoor = box(1, 2.1, 0.06, 0x2a2a2a, 0, 1.15, 1.3, cage, 'metal'); c2.cageDoor.userData.dyn = true; PROPS.cage = v3(hl.x - 12, hl.z + 8);
  addObst(hl.x - 12, hl.z + 6, 1.3, 2.4);
  for (const [dx, dz] of [[6, -8], [10, -6]]) { const r = grp(scene, hl.x + dx, hl.z + dz, 0.4); for (const s of [-1, 1]) box(0.12, 2, 0.12, 0x4a3a2c, s * 1.2, 1, 0, r, 'bark'); box(2.6, 0.1, 0.1, 0x4a3a2c, 0, 2, 0, r, 'bark'); box(1.2, 1.2, 0.05, 0x8a7050, 0, 1.3, 0, r, 'skin'); }
  for (const [dx, dz] of [[-6, 14], [14, -2], [-14, -10]]) prop(scene, 'lamp', hl.x + dx, hl.z + dz);

  // ---- Cutter's Mill: neutral ground for dangerous trades ----
  const ml = LOC.mill;
  const millB = building(scene, { x: ml.x - 6, z: ml.z, yaw: Math.PI / 2, w: 14, d: 10, h: 6, wall: 0x6a5a48, roof: 0x3a3430, open: true });
  const blade = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 0.05, 24), mat(0x9a9ea2, 'metal')); blade.rotation.z = Math.PI / 2; const bp = toWorld(millB, 0, 1.6, 0); blade.position.copy(bp); scene.add(blade); c2.millBlade = blade; blade.userData.dyn = true;
  for (let i = 0; i < 9; i++) { const l = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.38, 6, 9), mat(0x6a4a32, 'bark')); l.rotation.x = Math.PI / 2; l.position.set(ml.x + 10 + (i % 3) * 0.75, heightAt(ml.x + 10, ml.z - 8) + 0.38 + Math.floor(i / 3) * 0.66, ml.z - 8); l.castShadow = true; scene.add(l); }
  addObst(ml.x + 11, ml.z - 8, 2.2, 2); addObst(ml.x + 11, ml.z - 6, 2.2, 2); addObst(ml.x + 11, ml.z - 10, 2.2, 2);
  PROPS.vanceSpot = v3(ml.x + 4, ml.z + 2); PROPS.wagonStart = v3(ml.x + 6, ml.z + 12);
  for (let i = 0; i < 4; i++) sigilCrate(scene, ml.x + 2 + i * 1.5, ml.z + 8, i * 0.3, 0.8);

  // ---- Blackwell Outpost: palisade, towers, quartermaster's office, generator and siren ----
  const op = LOC.outpost, H2 = 32, gate = 6;
  const wallPosts = []; const pal = (ax, az, bx, bz) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.7); for (let k = 0; k <= n; k++) { const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n); wallPosts.push([x, heightAt(x, z), z]); } };
  const X0 = op.x - H2, X1 = op.x + H2, Z0 = op.z - H2, Z1 = op.z + H2;
  pal(X0, Z0, X1, Z0); pal(X1, Z0, X1, Z1); pal(X1, Z1, X0, Z1); pal(X0, Z1, X0, op.z + gate); pal(X0, op.z - gate, X0, Z0);
  const pm = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.3, 0.34, 1, 7), mat(0x5a4836, 'bark'), wallPosts.length);
  wallPosts.forEach(([x, y, z], i) => pm.setMatrixAt(i, m4.compose(new THREE.Vector3(x, y + 2.4, z), q.identity(), new THREE.Vector3(1, 4.8 + ((i * 7) % 3) * 0.15, 1)))); pm.castShadow = true; scene.add(pm);
  wall(X0 - 0.4, Z0 - 0.4, X1 + 0.4, Z0 + 0.4, 4.8); wall(X1 - 0.4, Z0, X1 + 0.4, Z1, 4.8); wall(X0, Z1 - 0.4, X1, Z1 + 0.4, 4.8);
  wall(X0 - 0.4, op.z + gate, X0 + 0.4, Z1, 4.8); wall(X0 - 0.4, Z0, X0 + 0.4, op.z - gate, 4.8);
  for (const [tx, tz] of [[X0 + 3, op.z - gate - 3], [X0 + 3, op.z + gate + 3], [X1 - 4, Z0 + 4]]) {
    const t = grp(scene, tx, tz); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.25, 6, 0.25, 0x4a3a2c, a * 1.3, 3, b * 1.3, t, 'bark');
    box(3.2, 0.2, 3.2, 0x6b543e, 0, 6, 0, t, 'plank'); box(3.2, 1, 0.1, 0x6b543e, 0, 6.6, 1.55, t, 'plank'); box(3.4, 0.15, 3.4, 0x3a3028, 0, 8, 0, t, 'shingle'); addObst(tx, tz, 1.6, 8);
  }
  const office = building(scene, { x: op.x + 14, z: op.z + 14, yaw: -Math.PI / 2, w: 10, d: 8, h: 4, wall: 0x5c6166, roof: 0x2c3034, sign: 'QUARTERMASTER' });
  PROPS.ledger = toWorld(office, 0, 0, office.userData.front + 1.0); prop(scene, 'chest', PROPS.ledger.x, PROPS.ledger.z, -Math.PI / 2);
  building(scene, { x: op.x + 12, z: op.z - 14, yaw: -Math.PI / 2, w: 14, d: 8, h: 4, wall: 0x5c6166, roof: 0x2c3034 });
  building(scene, { x: op.x - 12, z: op.z - 20, yaw: 0, w: 8, d: 7, h: 3.6, wall: 0x6a6e72, roof: 0x2c3034 });
  const gen = grp(scene, op.x - 14, op.z + 20); box(2.4, 1.6, 1.4, 0x3a4a3a, 0, 0.8, 0, gen, 'metal'); for (const s of [-1, 1]) { const tk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.6, 10), mat(0x8a2a20, 'metal')); tk.position.set(s * 1.8, 0.8, 0); gen.add(tk); }
  addObst(op.x - 14, op.z + 20, 2.2, 1.8); PROPS.generator = v3(op.x - 14, op.z + 18.2);
  c2.floods = [];
  for (const [fx, fz] of [[op.x - 20, op.z], [op.x + 4, op.z - 4], [op.x + 4, op.z + 22], [op.x - 6, op.z - 24]]) {
    const f = grp(scene, fx, fz); box(0.18, 6, 0.18, 0x3a3a3a, 0, 3, 0, f, 'metal');
    const lm = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: 0xfff4d0 })); lm.position.y = 6; f.add(lm);
    const pl = vlight(0xfff0d0, 0, 34, 1.4); pl.position.y = 5.6; f.add(pl); c2.floods.push({ lm, pl }); addObst(fx, fz, 0.3, 6);
  }
  const siren = grp(scene, op.x - 8, op.z + 4); box(0.2, 7, 0.2, 0x3a3a3a, 0, 3.5, 0, siren, 'metal'); const horn = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 10, 1, true), mat(0x8a8f94, 'metal')); horn.rotation.z = Math.PI / 2; horn.position.set(0.4, 7, 0); siren.add(horn);
  for (let i = 0; i < 6; i++) sigilCrate(scene, op.x - 4 + (i % 3) * 1.5, op.z - 6 + Math.floor(i / 3) * 1.3, 0, 0.9);
  const bs = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.2), new THREE.MeshLambertMaterial({ map: signTex('BLACKWELL INDUSTRIES — OUTPOST 3', '#1d2328', '#d9dde0'), side: THREE.DoubleSide }));
  bs.position.set(X0 - 1, heightAt(X0 - 1, op.z + gate + 1.5) + 3.6, op.z + gate + 1.5); bs.rotation.y = Math.PI / 2; scene.add(bs);

  // ---- Diablo Canyon depot ----
  const dp = LOC.depot;
  const shed = building(scene, { x: dp.x + 6, z: dp.z - 6, yaw: -Math.PI * 0.8, w: 10, d: 8, h: 4.5, wall: 0x6a5a48, roof: 0x3a3430, open: true });
  PROPS.depotCrate = toWorld(shed, 0, 0, -1);
  c2.depotCrate = sigilCrate(scene, PROPS.depotCrate.x, PROPS.depotCrate.z, 0.6, 1.3); c2.depotCrate.userData.dyn = true;
  for (let i = 0; i < 7; i++) sigilCrate(scene, dp.x - 8 + (i % 4) * 1.6, dp.z + 4 + Math.floor(i / 4) * 1.4, 0.2 * i, 1);
  campfire(scene, dp.x - 4, dp.z - 2); tent(scene, dp.x - 10, dp.z - 8, 1, 0x8a7a5a);
  const crane2 = grp(scene, dp.x + 12, dp.z + 6); box(0.4, 7, 0.4, 0x4a3a2c, 0, 3.5, 0, crane2, 'bark'); const arm = box(5, 0.3, 0.3, 0x4a3a2c, 2, 7, 0, crane2, 'bark'); arm.rotation.z = 0.2;
  PROPS.canyonPath = [[430, -150], [404, -220], [384, -258], ...CANYON.slice(1), [dp.x - 2, dp.z + 2]].map(([x, z]) => v3(x, z));

  signpost(scene, 30, -100, [['Willow Flats', 2.4], ['Blackwood', -0.8]]);
  signpost(scene, -405, 196, [["Cutter's Mill", 3], ['Carter Ranch', -0.6]]);
  signpost(scene, 425, -60, [['Outpost 3', 2.6], ['Diablo Canyon', 2.9]]);
}
