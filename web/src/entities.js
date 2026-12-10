// NPCs and wildlife: schedules, perception (sight + hearing), stealth awareness, combat, morale,
// surrender, crime & wanted, herding, and the hit-test used by every bullet in the game.
import * as THREE from '../vendor/three.module.min.js';
import { G, clamp, lerp, damp, dampAngle, angDiff, rng } from './util.js';
import { heightAt, resolve, losClear, LOC, PROPS, WATER_Y, mat } from './world.js';
import { makeHuman, animHuman, makeHorse, animHorse, makeAnimal, animAnimal } from './models.js';
import { dress } from './characters.js';
import { NPCS, BARKS, WEAPONS } from './data.js';
import { sfx } from './audio.js';
import { visibility, env } from './env.js';
import { cond, startDialogue, setFlag } from './quests.js';

export const ents = [];
let scene, hitMeshes = [], dirtyHits = true;
const R = rng(99);
const v3 = (x, z, y) => new THREE.Vector3(x, y ?? heightAt(x, z), z);

function anchor(name) {
  if (typeof name === 'function') name = name();
  const rc = LOC.ranch, gl = LOC.gulch, rs = LOC.rustlers;
  if (name?.startsWith('home')) return PROPS.homes[+name.slice(4) % PROPS.homes.length].clone();
  const m = {
    sheriff: PROPS.sheriff, store: PROPS.store, doctor: PROPS.doctor, saloon: PROPS.saloon, ruth: PROPS.ruth, abe: PROPS.abe, hollis: PROPS.hollis,
    ranchGate: v3(rc.x - 28, rc.z - 5), gulchLeader: v3(gl.x + 12, gl.z - 7),
    gulch0: v3(gl.x - 22, gl.z + 10), gulch1: v3(gl.x + 20, gl.z + 14), gulch2: v3(gl.x - 3, gl.z + 3), gulch3: v3(gl.x + 4, gl.z - 3), gulch4: v3(gl.x - 14, gl.z - 6),
    rustler0: v3(rs.x + 2, rs.z + 2), rustler1: v3(rs.x - 4, rs.z - 2), rustler2: v3(rs.x + 6, rs.z - 1),
  };
  if (m[name]) return m[name].clone();
  const a2 = ANCHORS2[name]; if (a2) return v3(a2[0], a2[1]);
  return (PROPS[name] && PROPS[name].isVector3 ? PROPS[name] : v3(0, 0)).clone();
}
// Chapter 2+ anchor points (x, z)
const ANCHORS2 = (() => {
  const dc = LOC.drycreek, tr = LOC.trestle, hl = LOC.hunters, op = LOC.outpost, dp = LOC.depot, wf = LOC.settle, cy = LOC.canyon;
  return {
    bramStart: [wf.x + 2, wf.z - 6], dc0: [dc.x + 2, dc.z - 6], dc1: [dc.x - 8, dc.z + 1], dc2: [dc.x + 8, dc.z + 3], dc3: [dc.x - 2, dc.z + 3],
    settleGate0: [wf.x - 32, wf.z + 26], settleGate1: [wf.x + 30, wf.z - 8], tomHome: [wf.x - 20, wf.z - 12],
    sab0: [tr.x - 26, tr.z + 8], sab1: [tr.x + 24, tr.z - 8], sab2: [tr.x - 4, tr.z + 9], sab3: [tr.x + 6, tr.z - 10],
    sw0: [tr.x + 70, tr.z + 30], sw1: [tr.x + 74, tr.z - 26], sw2: [tr.x + 82, tr.z + 4],
    hun0: [hl.x + 10, hl.z - 14], hun1: [hl.x - 18, hl.z - 6], hun2: [hl.x + 2, hl.z - 4], hun3: [hl.x + 6, hl.z + 4],
    amb0: [-392, 246], amb1: [-372, 268], amb2: [-398, 226], amb3: [-300, 230], amb4: [-282, 196], amb5: [-318, 186],
    og0: [op.x - 20, op.z - 10], og1: [op.x + 2, op.z + 10], og2: [op.x - 8, op.z - 22], og3: [op.x - 36, op.z - 4], og4: [op.x - 36, op.z + 4], og5: [op.x + 10, op.z - 2],
    qmSpot: [op.x + 10, op.z + 14], or0: [op.x - 60, op.z - 6], or1: [op.x - 62, op.z + 4], or2: [op.x - 66, op.z - 2], or3: [op.x - 58, op.z + 8],
    courierStart: [430, -150], dg0: [dp.x - 6, dp.z - 10], dg1: [dp.x + 2, dp.z + 2], dg2: [dp.x - 12, dp.z + 2], dg3: [dp.x + 8, dp.z - 14], canyonMouth: [cy.x, cy.z],
  };
})();
export const PATHS = {
  bram: [[90, -206], [130, -100], [170, -20], [196, 50], [203, 72]],
  wagon: [[-424, 164], [-405, 200], [-382, 230], [-360, 260], [-310, 210], [-262, 162]],
};
function loop(name) {
  const rc = LOC.ranch, gl = LOC.gulch;
  const circ = (c, r, n, o = 0) => Array.from({ length: n }, (_, i) => [c.x + Math.cos(o + (i / n) * 6.283) * r, c.z + Math.sin(o + (i / n) * 6.283) * r]);
  return { ranchLoop: [[rc.x - 22, rc.z - 22], [rc.x + 22, rc.z - 22], [rc.x + 22, rc.z + 22], [rc.x - 22, rc.z + 22]], ranchLoop2: [[rc.x + 20, rc.z + 4], [rc.x - 5, rc.z + 4], [rc.x - 20, rc.z - 6], [rc.x + 5, rc.z - 6]],
    gulchLoop0: circ(gl, 30, 7), gulchLoop1: circ(gl, 20, 6, 2),
    sabLoop0: [[LOC.trestle.x - 30, LOC.trestle.z + 10], [LOC.trestle.x - 14, LOC.trestle.z + 14]], sabLoop1: [[LOC.trestle.x + 22, LOC.trestle.z - 10], [LOC.trestle.x + 30, LOC.trestle.z + 8]],
    hunLoop0: circ(LOC.hunters, 22, 6), hunLoop1: circ(LOC.hunters, 30, 7, 3),
    opLoop0: circ(LOC.outpost, 22, 8), opLoop1: [[LOC.outpost.x - 26, LOC.outpost.z - 26], [LOC.outpost.x + 26, LOC.outpost.z - 26], [LOC.outpost.x + 26, LOC.outpost.z + 26], [LOC.outpost.x - 26, LOC.outpost.z + 26]], opLoop2: circ(LOC.outpost, 12, 5, 1),
    depotLoop: circ(LOC.depot, 14, 6) }[name];
}

function tagMeshes(e) { e.model.traverse((o) => { if (o.isMesh) o.userData.ent = e; }); dirtyHits = true; }
function addEnt(e) { e.model.position.copy(e.pos); scene.add(e.model); tagMeshes(e); ents.push(e); return e; }
export function removeEnt(e) { scene.remove(e.model); const i = ents.indexOf(e); if (i >= 0) ents.splice(i, 1); dirtyHits = true; if (e.label) e.label.remove(); }
export const get = (id) => ents.find((e) => e.id === id);

function spawnNPC(def) {
  const st = G.entState[def.id] || {};
  if (st.dead || st.gone) return null;
  const at = typeof def.at === 'function' ? def.at() : def.at;
  const pos = at ? anchor(at) : def.patrol ? (Array.isArray(def.patrol) ? v3(def.patrol[0][0], def.patrol[0][1]) : v3(...loop(def.patrol)[0])) : def.sched ? anchor(def.sched[0][2]) : v3(R() * 80 - 40, R() * 10 - 5);
  const e = {
    id: def.id, def, kind: 'human', name: def.name, model: makeHuman(def.look), pos, yaw: R() * 6, speed: 0,
    hp: def.hp || 70, maxHp: def.hp || 70, faction: def.faction, group: def.group, alive: true, essential: !!def.essential,
    hostile: def.hostile ?? def.faction === 'bandit', state: 'idle', aware: 0, lastSeen: null, lastSeenT: -99, cd: 1 + R() * 2, ammo: 6,
    weapon: def.weapon, wpi: 0, wpt: 0, strafe: 1, strafeT: 0, ko: 0, barkCD: 0, fear: 0, stuck: 0, perT: R() * 0.1,
    patrol: def.patrol ? (Array.isArray(def.patrol) ? def.patrol : loop(def.patrol)) : null, aim: 0, draw: 0,
  };
  dress(e.model, def.dressKey || def.name || def.id, def.sex);
  if (def.scale) e.model.scale.setScalar(def.scale);
  if (def.ai === 'rider' || def.ai === 'wagon') makeVehicle(e);
  if (def.ai === 'path' || def.ai === 'rider' || def.ai === 'wagon') { e.pi = 1; e.glT = 6 + R() * 4; }
  if (def.hunt) { e.aware = 1; e.state = 'combat'; e.lastSeen = G.player.pos.clone(); e.lastSeenT = G.time; }
  if (def.ai === 'wagon' || def.ai === 'rider') e.yaw = Math.atan2(PATHSV(def)[1].x - pos.x, PATHSV(def)[1].z - pos.z);
  return addEnt(e);
}
const PATHSV = (def) => (def.path === 'canyon' ? PROPS.canyonPath : PATHS[def.path].map(([x, z]) => v3(x, z)));
// riders and wagon drivers: a container with a horse (and wagon) carrying a seated human
function makeVehicle(e) {
  const c = new THREE.Group(), hm = e.model, horse = makeHorse(e.def.ai === 'rider' ? 0x2a2420 : 0x7a5a3a, 0x1a1410);
  c.add(horse); c.add(hm); e.hm = hm; e.horse = horse; e.model = c;
  if (e.def.ai === 'wagon') {
    horse.position.z = 3.4; hm.position.set(0, 1.05, 0.6);
    const w = new THREE.Group(); c.add(w); const wb = (sx, sy, sz, col, x, y, z, k = 'plank') => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), mat(col, k)); m.scale.set(sx, sy, sz); m.position.set(x, y, z); m.castShadow = true; w.add(m); return m; };
    wb(2, 0.3, 4, 0x6a4a2e, 0, 1, -0.6); wb(2, 0.6, 0.1, 0x5a3a22, 0, 1.4, -2.6); wb(0.1, 0.6, 4, 0x5a3a22, -1, 1.4, -0.6); wb(0.1, 0.6, 4, 0x5a3a22, 1, 1.4, -0.6);
    wb(1.6, 0.9, 1.6, 0x5a4a34, 0, 1.6, -1.4); wb(0.12, 0.12, 2.8, 0x4a3a2a, 0.5, 0.95, 1.9); wb(0.12, 0.12, 2.8, 0x4a3a2a, -0.5, 0.95, 1.9);
    e.wheels = [];
    for (const sx of [-1, 1]) for (const sz of [-1.9, 0.7]) { const wh = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.08, 5, 12), mat(0x3a2a1a, 'grain')); wh.position.set(sx * 1.05, 0.55, sz); wh.rotation.y = Math.PI / 2; w.add(wh); e.wheels.push(wh); }
  } else hm.position.y = 0.92;
}
export function spawnAnimal(kind, x, z, group) {
  const e = { id: kind + '_' + Math.floor(R() * 1e9), kind, model: makeAnimal(kind), pos: v3(x, z), home: v3(x, z), yaw: R() * 6, speed: 0, hp: kind === 'wolf' ? 60 : 50, maxHp: 60, alive: true, group, state: 'idle', aware: 0, t: R() * 5, cd: 0, faction: 'wild', hostile: kind === 'wolf' };
  e.model.userData.wolf = kind === 'wolf';
  return addEnt(e);
}
function spawnHorse(id, x, z, color) {
  const e = { id, kind: 'horse', model: makeHorse(color, 0x2a1d14), pos: v3(x, z), yaw: R() * 6, speed: 0, hp: 200, maxHp: 200, alive: true, group: 'mercerHorses', state: 'penned', faction: 'wild', gait: 0, t: R() * 5 };
  return addEnt(e);
}

export function spawnAll(sc) {
  if (sc) scene = sc;
  for (const e of [...ents]) removeEnt(e);
  syncNPCs(true);
  const herds = [[-300, 100], [100, 250], [-200, -240], [320, -60], [-430, 60], [40, -150]];
  for (const [x, z] of herds) for (let i = 0; i < 4; i++) { const a = x + R() * 16 - 8, b = z + R() * 16 - 8; if (heightAt(a, b) > 0.5) spawnAnimal('deer', a, b, 'deer'); }
  for (let i = 0; i < 3; i++) spawnAnimal('wolf', 360 + R() * 14, 330 + R() * 14, 'wildWolves');
  if (!G.flags.horses_resolved || G.flags.horses_free) {
    const sold = G.flags.horses_sold, home = G.quests.q_rancher?.state === 'done' && !sold;
    if (!sold) [0x8a5a3a, 0xd8d0c0, 0x3a2a20].forEach((c, i) => {
      const p = home ? PROPS.corral : PROPS.pen; const h = spawnHorse('mh' + i, p.x + i * 2 - 2, p.z + (i % 2) * 2, c);
      h.state = home ? 'home' : G.flags.horses_free ? 'follow' : 'penned';
    });
  }
  if (G.quests.q_station?.state === 'active' && G.quests.q_station.stage === 1) spawnWolves();
}
let syncT = 0;
function syncNPCs(force) {
  for (const def of NPCS) {
    const ok = (!def.when || cond(def.when)) && (!def.unless || !G.flags[def.unless]);
    const e = get(def.id);
    if (ok && !e) spawnNPC(def);
    else if (!ok && e && e.alive && !force && (def.id === 'crane' || def.despawn)) removeEnt(e);
  }
}
export function spawnWolves() {
  const s = LOC.station;
  for (let i = 0; i < 3; i++) { const w = spawnAnimal('wolf', s.x - 20 + i * 4, s.z + 30, 'stationWolves'); w.state = 'attack'; w.aware = 1; }
  sfx('howl', v3(s.x, s.z));
}
export function freeHorses() { G.flags.horses_free = true; for (const e of ents) if (e.group === 'mercerHorses') e.state = 'follow'; }
export function removeHorses() { for (const e of ents.filter((e) => e.group === 'mercerHorses')) removeEnt(e); }
export function herdHome() {
  const hs = ents.filter((e) => e.group === 'mercerHorses'), c = PROPS.corral;
  if (!hs.length) return false;
  const ok = hs.every((h) => Math.hypot(h.pos.x - c.x, h.pos.z - c.z) < 30);
  if (ok) hs.forEach((h) => (h.state = 'home'));
  return ok;
}
// A group is cleared when every member is dead, gone, knocked out, surrendered or leaving. Members that should
// exist but haven't spawned yet (spawning is polled) keep the group "not cleared".
const neutral = (e) => !e.alive || e.ko > 0 || e.state === 'surrender' || e.state === 'fled' || e.state === 'leave';
export function groupCleared(g) {
  const defs = NPCS.filter((d) => d.group === g);
  if (!defs.length) { const m = ents.filter((e) => e.group === g); return m.every(neutral); }
  return defs.every((d) => {
    const st = G.entState[d.id]; if (st && (st.dead || st.gone)) return true;
    const e = get(d.id); if (e) return neutral(e);
    return !((!d.when || cond(d.when)) && (!d.unless || !G.flags[d.unless]));
  });
}
export function syncNow() { syncNPCs(false); }
export function setHostile(g) {
  for (const e of ents) if (e.group === g && e.alive) { e.hostile = true; e.aware = 1; e.state = 'combat'; e.lastSeen = G.player.pos.clone(); e.lastSeenT = G.time; }
  if (g === 'ranchGuards') G.flags.fought_blackwell = true;
}
export function dismiss(idOrGroup) {
  for (const e of ents) if ((e.id === idOrGroup || e.group === idOrGroup) && e.alive && e.kind === 'human') { e.state = 'leave'; e.hostile = false; e.leaveFrom = G.player.pos.clone(); G.entState[e.id] = { gone: true }; }
}
export function kill(id, silent) { const e = get(id); if (e && e.alive) { die(e, !silent); if (id === 'cole') G.entState.cole = { dead: true }; } }
export function calmLaw() { for (const e of ents) if (e.faction === 'law') { e.hostile = false; e.state = 'idle'; e.aware = 0; } }

// ---------- noise / crime ----------
export function noise(pos, radius, kind) {
  for (const e of ents) {
    if (!e.alive || e.ko) continue;
    const d = e.pos.distanceTo(pos); if (d > radius) continue;
    if (e.kind === 'deer') { e.state = 'flee'; e.t = 6; e.from = pos.clone(); continue; }
    if (e.kind === 'human') {
      if (kind === 'shot' && !e.hostile && (e.faction === 'town' || e.faction === 'law' || e.faction === 'neutral')) { e.fear = 8; }
      if (e.hostile || e.def.guard || e.faction === 'rustler') { e.aware = Math.max(e.aware, kind === 'shot' ? 1 : e.aware + 0.35); e.lastSeen = pos.clone(); e.lastSeenT = G.time; }
    }
    if (e.kind === 'wolf' && kind === 'shot' && d < 60) { e.state = 'attack'; }
  }
}
function witnesses(pos) { return ents.some((e) => e.alive && !e.ko && e.kind === 'human' && (e.faction === 'town' || e.faction === 'law') && e.pos.distanceTo(pos) < 60); }
export function crime(kind, pos) {
  if (!witnesses(pos)) return;
  const b = kind === 'murder' ? 40 : 10;
  G.bounty += b; G.wanted = Math.max(G.wanted, kind === 'murder' ? 2 : 1); G.wantedT = 0;
  G.rep = clamp(G.rep - (kind === 'murder' ? 20 : 5), -100, 100);
  G.ui.toast(`Wanted: ${kind} witnessed (+${b} FC bounty)`, 'bad');
  for (const e of ents) if (e.faction === 'law' && e.alive) { e.hostile = true; e.aware = 1; e.state = 'combat'; e.lastSeen = G.player.pos.clone(); e.lastSeenT = G.time; }
}

// ---------- damage ----------
export function damageEnt(e, dmg, zone, fromPlayer) {
  if (!e.alive) return;
  e.hp -= dmg; e.flinch = 0.25; e.hitT = G.time;
  if (fromPlayer) { e.aware = 1; e.lastSeen = G.player.pos.clone(); e.lastSeenT = G.time; }
  if (e.kind === 'human') {
    if (fromPlayer && !e.hostile && e.state !== 'surrender') {
      if (e.faction === 'town' || e.faction === 'law') { if (e.hp > 0) crime('assault', e.pos); e.fear = 10; }
      if (e.group && e.faction !== 'town') setHostile(e.group);
      if (e.faction === 'neutral' && G.duel) { /* handled by duel */ }
    }
    if (e.def.leader && e.hp > 0 && e.hp < e.maxHp * 0.35 && e.state !== 'surrender') {
      e.state = 'surrender'; e.hostile = false; setFlag(e.def.surrender || 'cole_surrender'); G.ui.toast(`${e.name} throws down his gun and surrenders.`, 'big');
    }
  }
  if (e.kind === 'wolf' || e.kind === 'deer') { if (e.kind === 'deer') { e.state = 'flee'; e.t = 7; e.from = G.player.pos.clone(); } else e.state = 'attack'; }
  if (e.hp <= 0) {
    if (e.essential && !(e.id === 'hollis' && G.flags.hollis_dead) && !(e.id === 'crane' && G.duel)) { e.hp = e.maxHp; e.ko = 25; if (fromPlayer && (e.faction === 'town' || e.faction === 'law')) crime('assault', e.pos); return; }
    die(e, fromPlayer);
  }
}
function die(e, fromPlayer) {
  e.alive = false; e.state = 'dead'; e.hp = 0; e.speed = 0; dirtyHits = true;
  if (e.kind === 'human') {
    G.entState[e.id] = { dead: true };
    if (e.id === 'cole') { if (!G.flags.cole_executed) setFlag('cole_dead'); setFlag('cole_decided'); }
    if (e.id === 'wade') { setFlag('wade_dead'); setFlag('wade_decided'); }
    if (e.id === 'vance2') { setFlag('vance_dead'); G.ui.toast('Vance Lowry is dead. His wagon might still hold something.', 'bad'); }
    if (e.id === 'courier') { setFlag('courier_done'); setFlag('courier_caught'); G.ui.toast('The courier is down. His satchel holds the depot key.'); }
    if (e.def.onDeath) setFlag(e.def.onDeath);
    if (fromPlayer && (e.faction === 'town' || e.faction === 'law')) crime('murder', e.pos);
    if (e.hostile || e.def.group) e.loot = { money: 2 + Math.floor(R() * 8), ammo: e.weapon };
    sfx('thud', e.pos);
  } else if (e.kind === 'deer' || e.kind === 'wolf') {
    e.carcass = true;
    const pack = ents.filter((w) => w.group === e.group && w.alive && w.kind === 'wolf');
    if (e.kind === 'wolf' && pack.length && ents.filter((w) => w.group === e.group && !w.alive).length >= 2) pack.forEach((w) => { w.state = 'fled'; w.t = 8; });
  }
}

// ---------- hit test (bullets) ----------
const ray = new THREE.Raycaster();
export function hitTest(origin, dir, maxD, ignore) {
  if (dirtyHits) { hitMeshes = []; for (const e of ents) if (e.alive || e.kind !== 'human') e.model.traverse((o) => { if (o.isMesh && o.userData.ent) hitMeshes.push(o); }); dirtyHits = false; } // the detailed skins carry no tag: the rig's hidden parts are the hitboxes (with head/body zones)
  ray.set(origin, dir); ray.far = maxD;
  // the hitboxes are hidden (layer mask 0) under the detailed skins, so raycast each one directly: the layer test would skip them
  const hits = [];
  for (const m of hitMeshes) { const e = m.userData.ent; if (e.alive && e !== ignore && e.pos.distanceTo(origin) < maxD + 5) m.raycast(ray, hits); }
  hits.sort((a, b) => a.distance - b.distance);
  for (const h of hits) { const e = h.object.userData.ent; if (e.alive) return { ent: e, zone: h.object.userData.zone, dist: h.distance, point: h.point }; }
  return null;
}

// ---------- movement ----------
function moveTo(e, tx, tz, speed, dt, stop = 0.8) {
  const dx = tx - e.pos.x, dz = tz - e.pos.z, d = Math.hypot(dx, dz);
  if (d < stop) { e.speed = damp(e.speed, 0, 8, dt); return true; }
  let yaw = Math.atan2(dx, dz);
  if (e.stuck > 0.6) yaw += e.detour || 1.2;
  e.yaw = dampAngle(e.yaw, yaw, 8, dt);
  e.speed = damp(e.speed, speed, 5, dt);
  const ox = e.pos.x, oz = e.pos.z;
  const nx = e.pos.x + Math.sin(e.yaw) * e.speed * dt, nz = e.pos.z + Math.cos(e.yaw) * e.speed * dt;
  if (heightAt(nx, nz) < WATER_Y - 0.6 && e.kind !== 'deer') { e.stuck += dt; return false; }
  e.pos.x = nx; e.pos.z = nz;
  resolve(e.pos, e.kind === 'horse' ? 0.9 : 0.4);
  const moved = Math.hypot(e.pos.x - ox, e.pos.z - oz);
  if (moved < e.speed * dt * 0.3 && speed > 0.5) { e.stuck += dt; if (e.stuck > 0.6 && !e.detourSet) { e.detour = R() < 0.5 ? 1.3 : -1.3; e.detourSet = true; } }
  else { e.stuck = Math.max(0, e.stuck - dt * 0.5); if (e.stuck < 0.1) e.detourSet = false; }
  if (e.stuck > 2.2) e.stuck = 0;
  return false;
}
// what a resident does once they have arrived: chat with a neighbour, fold their arms, work, scratch their head,
// take a few steps about, and turn to greet the player when they come close
const GESTS = ['arms', 'hips', 'scratch', 'work', 'talk', 'look'];
function pastime(e, dt, d, roam) {
  const P = G.player;
  if ((e.actT = (e.actT ?? R() * 3) - dt) <= 0) {
    e.actT = 4 + R() * 7; e.gest = null; e.mate = null;
    const r = R();
    if (r < 0.4) { // find someone to talk to
      let best = null, bd = 6;
      for (const o of ents) if (o !== e && o.kind === 'human' && o.alive && !o.hostile && o.state === 'idle') { const q = o.pos.distanceTo(e.pos); if (q < bd) { bd = q; best = o; } }
      if (best) { e.mate = best; e.gest = 'talk'; if (!best.mate) { best.mate = e; best.gest = 'listen'; best.actT = e.actT; } }
    }
    if (!e.gest && roam && r < 0.62) { const a = R() * 6.28, k = 0.8 + R() * 1.8; e.mx = Math.sin(a) * k; e.mz = Math.cos(a) * k; }
    else if (!e.gest) e.gest = GESTS[(R() * GESTS.length) | 0];
    if (e.gest === 'talk' && !e.mate) e.gest = 'arms';
    if (e.gest === 'look') e.lookYawGoal = e.yaw + (R() - 0.5) * 2.4;
  }
  if (e.mate && e.mate.alive && e.mate.pos.distanceTo(e.pos) < 7) {
    face(e, e.mate.pos.x, e.mate.pos.z, dt, 3);
    if (e.gest === 'listen' && e.mate.gest === 'talk' && R() < dt * 0.25) { e.gest = 'talk'; e.mate.gest = 'listen'; } // take turns
  } else if (e.mate) { e.mate = null; e.gest = 'arms'; }
  else if (e.gest === 'look' && e.lookYawGoal != null) e.yaw = dampAngle(e.yaw, e.lookYawGoal, 1.5, dt);
  if (d < 7) {
    if (!e.mate) face(e, P.pos.x, P.pos.z, dt, 3);
    if (!e.greeted && d < 6 && !P.dead) { e.greeted = true; e.gest = 'wave'; e.actT = 1.8; }
  } else if (d > 14) e.greeted = false;
}
function face(e, x, z, dt, k = 8) { e.yaw = dampAngle(e.yaw, Math.atan2(x - e.pos.x, z - e.pos.z), k, dt); }

// ---------- perception ----------
const eye = new THREE.Vector3(), head = new THREE.Vector3();
function perceive(e, dt) {
  const P = G.player; if (P.dead) return false;
  const dx = P.pos.x - e.pos.x, dz = P.pos.z - e.pos.z, d = Math.hypot(dx, dz);
  const vis = visibility() * (G.visMod ? G.visMod(P.pos) : 1), range = 58 * vis * (P.crouch ? 0.55 : 1) * (P.mounted ? 1.25 : 1);
  if (d > range + 4) return false;
  const fwdDot = (Math.sin(e.yaw) * dx + Math.cos(e.yaw) * dz) / (d || 1);
  if (fwdDot < 0.3 && d > 5) return false;
  eye.set(e.pos.x, e.pos.y + 1.6, e.pos.z); head.set(P.pos.x, P.pos.y + (P.crouch ? 1 : 1.6) + (P.mounted ? 1 : 0), P.pos.z);
  if (!losClear(eye, head)) return false;
  const rate = (1.5 - d / range) * (P.crouch ? 0.45 : 1) * (P.speed > 5 ? 1.6 : 1) * (d < 6 ? 4 : 1) * 1.6;
  e.aware = Math.min(1, e.aware + Math.max(0.05, rate) * dt * 4);
  e.lastSeen = P.pos.clone(); e.lastSeenT = G.time;
  return true;
}

// ---------- per-kind behaviour ----------
const tmp = new THREE.Vector3();
function npcShoot(e, target, dmg) {
  const P = G.player, d = e.pos.distanceTo(P.pos);
  const esc = e.group === 'ambush' && get('vance2');
  if (esc && esc.alive && R() < 0.45 && esc.pos.distanceTo(e.pos) < 70) { // ambushers go for the wagon
    e.ammo--; e.cd = 1.2 + R(); e.model.userData.rig.muzzle.intensity = 5; sfx('npcshot', e.pos);
    const to = esc.pos.clone(); to.y += 1.4; G.fx.tracer(tmp.set(e.pos.x, e.pos.y + 1.45, e.pos.z).clone(), to, 0xffe0a0);
    if (R() < 0.55) damageEnt(esc, 9, 'body', false); return;
  }
  e.ammo--; e.cd = (e.weapon === 'rifle' ? 1.6 : 1.0) + R() * 1.1;
  const rig = e.model.userData.rig; rig.muzzle.intensity = 5;
  sfx('npcshot', e.pos); noise(e.pos, 60, 'npcshot');
  let acc = 0.6 - d / (e.weapon === 'rifle' ? 140 : 80);
  if (P.speed > 5) acc -= 0.18; if (P.mounted && P.speed > 8) acc -= 0.15; if (P.crouch) acc -= 0.08;
  acc *= Math.sqrt(visibility()); if (G.timeScale < 0.9) acc *= 0.6; if (G.duel) acc = 1;
  acc = clamp(acc, 0.05, G.duel ? 1 : 0.78);
  const from = tmp.set(e.pos.x, e.pos.y + 1.45, e.pos.z).clone();
  const hit = R() < acc;
  const to = new THREE.Vector3(P.pos.x + (hit ? 0 : (R() - 0.5) * 3), P.pos.y + 1.2 + (hit ? 0 : R() * 1.5), P.pos.z + (hit ? 0 : (R() - 0.5) * 3));
  G.fx.tracer(from, to, 0xffe0a0);
  if (hit) P.damage(dmg || (e.weapon === 'rifle' ? 17 : 12), e.pos);
  else if (d < 45) sfx(R() < 0.5 ? 'whiz' : 'ricochet', to);
}
function updateHuman(e, dt, far) {
  const P = G.player, d = e.pos.distanceTo(P.pos);
  const st = { speed: e.speed, weapon: null, aim: 0, aimPitch: 0, dead: !e.alive, ko: e.ko > 0 };
  if (e.hm) return updateVehicle(e, dt, d);
  if (!e.alive) { animHuman(e.model, dt, st); return; }
  if (e.def.ai && e.state !== 'combat' && e.state !== 'surrender' && e.state !== 'leave' && e.state !== 'flee' && !far && e.ko <= 0 && aiMove(e, dt, d)) return;
  if (G.duel && e.id === 'crane') {
    e.model.position.copy(e.pos); e.model.rotation.y = e.yaw;
    animHuman(e.model, dt, { speed: 0, weapon: 'revolver', aim: G.duel.craneAim || 0, draw: G.duel.phase === 'wait' ? 1 : 0, aimPitch: 0 }); return;
  }
  if (e.ko > 0) { e.ko -= dt; if (e.ko <= 0 && !e.essential) e.ko = 999; animHuman(e.model, dt, st); return; }
  if (far) {
    // far from the player: no perception or animation. People with a routine skip straight to where their day
    // has taken them, and anyone out of sight range is hidden so their skinned mesh costs nothing to draw.
    e.speed = 0;
    if (e.def.sched && !e.hostile && (e.farT = (e.farT ?? 0) - dt) <= 0) {
      e.farT = 3; const h = env.hour, s = e.def.sched.find(([a, b]) => (a < b ? h >= a && h < b : h >= a || h < b));
      const t = s && anchor(s[2]); if (t) { e.pos.set(t.x, heightAt(t.x, t.z), t.z); e.model.position.copy(e.pos); } e.schedIn = s?.[3] === 'in';
    }
    const hide = d > 330 && !e.hostile; if (hide !== !!e.lodHidden) { e.lodHidden = hide; e.model.visible = !hide && !(e.schedIn && e.def.sched); }
    return;
  }
  if (e.lodHidden) { e.lodHidden = false; e.model.visible = true; }
  e.perT -= dt; let sees = false;
  const watcher = e.hostile || e.def.guard || e.faction === 'rustler' || (e.faction === 'law' && G.wanted);
  if (watcher && e.state !== 'surrender' && e.state !== 'leave') { sees = perceive(e, dt); if (!sees && e.state !== 'combat') e.aware = Math.max(0, e.aware - dt * 0.12); }
  // guards: trespass on the seized ranch makes them hostile once they fully spot you
  // guards turn hostile when they fully spot you inside the place they guard
  const zone = e.def.zone || (e.group === 'ranchGuards' ? ['ranch', 33] : null);
  if (zone && e.def.guard && !e.hostile && e.aware >= 1 && G.mode === 'play' && !(e.group === 'ranchGuards' && G.flags.ranch_access) && (!zone[2] || cond(zone[2]))) {
    const L = LOC[zone[0]]; if (Math.hypot(P.pos.x - L.x, P.pos.z - L.z) < zone[1]) { G.ui.toast(e.group === 'ranchGuards' ? 'Spotted trespassing! Blackwell guards open fire.' : `${e.name} spotted you!`, 'bad'); setHostile(e.group); }
  }
  if (e.def.autoTalk && G.mode === 'play' && !P.mounted && d < e.def.autoTalk[2] && cond(e.def.autoTalk[0]) && !e.hostile) { startDialogue(e.def.autoTalk[1], e); }
  if (e.def.autoTalk && G.mode === 'play' && P.mounted && d < e.def.autoTalk[2] && cond(e.def.autoTalk[0]) && !e.hostile) { G.ui.hint(`${e.name} wants a word. Dismount (F).`); }
  if (e.hostile && e.aware >= 1 && e.state !== 'combat' && e.state !== 'surrender' && e.state !== 'flee') {
    e.state = 'combat';
    for (const o of ents) if (o !== e && o.group && o.group === e.group && o.alive && !o.ko && o.pos.distanceTo(e.pos) < 60) { o.aware = 1; o.hostile = true; o.lastSeen = e.lastSeen; o.lastSeenT = G.time; }
  }
  const ws = e.weapon;
  switch (e.state) {
    case 'leave': {
      const f = e.leaveFrom || P.pos; const ax = e.pos.x - f.x, az = e.pos.z - f.z, l = Math.hypot(ax, az) || 1;
      moveTo(e, e.pos.x + (ax / l) * 10, e.pos.z + (az / l) * 10, 4.5, dt, 0); if (d > 90) { removeEnt(e); return; } break;
    }
    case 'surrender': e.speed = damp(e.speed, 0, 6, dt); face(e, P.pos.x, P.pos.z, dt, 3); break;
    case 'flee': { const ax = e.pos.x - P.pos.x, az = e.pos.z - P.pos.z, l = Math.hypot(ax, az) || 1; moveTo(e, e.pos.x + ax / l * 10, e.pos.z + az / l * 10, 6.5, dt, 0); if (d > 110) { e.state = 'fled'; G.entState[e.id] = { gone: true }; removeEnt(e); return; } break; }
    case 'combat': {
      const since = G.time - e.lastSeenT, tgt = e.lastSeen || P.pos;
      if (!e.hostile) { e.state = 'idle'; break; }
      // morale: lone wounded gang members break and run
      if (e.group && !e.def.leader && e.hp < e.maxHp * 0.5) { const alive = ents.filter((o) => o.group === e.group && o.alive && !o.ko && o.state !== 'surrender').length; if (alive <= 1 && R() < dt * 0.5) { e.state = 'flee'; break; } }
      if (sees || since < 0.6) {
        const want = ws === 'rifle' ? 24 : 13;
        e.strafeT -= dt; if (e.strafeT <= 0) { e.strafe = R() < 0.5 ? -1 : 1; e.strafeT = 1.5 + R() * 2; }
        const ang = Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z), adv = d > want + 6 ? 1 : d < want - 6 ? -1 : 0;
        const mx = Math.sin(ang) * adv + Math.cos(ang) * e.strafe * 0.7, mz = Math.cos(ang) * adv - Math.sin(ang) * e.strafe * 0.7;
        moveTo(e, e.pos.x + mx * 4, e.pos.z + mz * 4, adv > 0 ? 4.2 : 2.4, dt, 0);
        e.yaw = dampAngle(e.yaw, ang, 10, dt); e.aim = damp(e.aim, 1, 8, dt);
        e.cd -= dt;
        if (e.reload > 0) { e.reload -= dt; if (e.reload <= 0) e.ammo = ws === 'rifle' ? 8 : 6; }
        else if (e.ammo <= 0) e.reload = 2.4;
        else if (e.cd <= 0 && sees && d < (ws === 'rifle' ? 120 : 70) && !P.dead && G.mode === 'play') npcShoot(e);
      } else if (since < 12) { e.aim = damp(e.aim, 0.3, 4, dt); moveTo(e, tgt.x, tgt.z, 3.6, dt, 2); }
      else { e.state = 'search'; e.t = 14; }
      break;
    }
    case 'search': {
      e.t -= dt; e.aim = damp(e.aim, 0, 3, dt);
      if (!e.wp || moveTo(e, e.wp.x, e.wp.z, 2, dt)) { const c = e.lastSeen || e.pos; e.wp = { x: c.x + R() * 20 - 10, z: c.z + R() * 20 - 10 }; }
      if (e.aware >= 1 && sees) e.state = 'combat';
      if (e.t <= 0) { e.state = 'idle'; e.aware = 0.2; if (e.faction === 'law') { e.hostile = !!G.wanted; } }
      break;
    }
    default: { // idle routines
      e.aim = damp(e.aim, 0, 4, dt);
      if (e.fear > 0) { e.fear -= dt; const ax = e.pos.x - P.pos.x, az = e.pos.z - P.pos.z, l = Math.hypot(ax, az) || 1; if (d < 30) moveTo(e, e.pos.x + ax / l * 6, e.pos.z + az / l * 6, 5.5, dt, 0); else e.speed = damp(e.speed, 0, 5, dt); break; }
      if (e.aware > 0.35 && e.lastSeen && (e.hostile || e.def.guard || e.faction === 'rustler')) { e.speed = damp(e.speed, 0, 5, dt); face(e, e.lastSeen.x, e.lastSeen.z, dt, 3); if (e.aware > 0.6) moveTo(e, e.lastSeen.x, e.lastSeen.z, 1.4, dt, 3); break; }
      let tgt = null;
      if (e.def.sched) { const h = env.hour; const s = e.def.sched.find(([a, b]) => (a < b ? h >= a && h < b : h >= a || h < b)); tgt = anchor(s[2]); e.schedIn = s[3] === 'in'; }
      else if (e.def.wander) {
        const h = env.hour;
        if (h >= 23 || h < 6) tgt = anchor('home' + e.id.slice(2));
        else if (h >= 19) tgt = e.wtgt && e.wkind === 'saloon' ? e.wtgt : (e.wkind = 'saloon', e.wtgt = v3(PROPS.saloon.x + R() * 10 - 5, PROPS.saloon.z - 2 + R() * 3));
        else { if (!e.wtgt || e.wkind !== 'day' || e.pos.distanceTo(e.wtgt) < 1.2) { e.wkind = 'day'; e.wtgt = R() < 0.25 ? null : v3(R() * 100 - 50, R() * 10 - 5); e.wait = 3 + R() * 8; } tgt = e.wtgt; }
        if (!tgt) { e.wait -= dt; if (e.wait <= 0) e.wtgt = v3(R() * 100 - 50, R() * 10 - 5), e.wkind = 'day'; }
      } else if (e.patrol) { const p = e.patrol[e.wpi % e.patrol.length]; if (moveTo(e, p[0], p[1], 1.6, dt, 1.5)) { e.wpt += dt; if (e.wpt > 2.5) { e.wpi++; e.wpt = 0; } } break; }
      else if (e.def.at) tgt = anchor(e.def.at);
      const night = (e.def.wander && (env.hour >= 23 || env.hour < 6)) || (e.def.sched && e.schedIn); // asleep indoors once home
      const roam = !!(e.def.sched || e.def.wander) && !night;
      if (tgt && moveTo(e, tgt.x + (roam ? e.mx || 0 : 0), tgt.z + (roam ? e.mz || 0 : 0), 1.5, dt, 1.2)) { if (night) e.model.visible = false; else pastime(e, dt, d, roam); }
      else { e.model.visible = true; e.gest = null; }
      if (e.def.barks && d < 4.5 && (e.barkCD -= dt) <= 0 && G.mode === 'play' && !G.duel) { const b = BARKS[e.def.barks]; const pool = G.rep >= 10 ? b.good : G.rep <= -10 ? b.bad : b.any; G.ui.bark(e.name, pool[(R() * pool.length) | 0], e.def.sex); e.barkCD = 30; }
      else if (d >= 4.5) e.barkCD = Math.min(e.barkCD, 2);
    }
  }
  e.pos.y = heightAt(e.pos.x, e.pos.z);
  e.model.position.copy(e.pos); e.model.rotation.y = e.yaw;
  const aimP = e.state === 'combat' ? Math.atan2(P.pos.y + 1 - e.pos.y - 1.4, d) : 0;
  let lookYaw = null;
  if (e.state !== 'combat' && d < 7 && !P.dead) lookYaw = angDiff(e.yaw, Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z));
  const fl = e.flinch > 0 ? 0.7 : 0; e.flinch = 0;
  animHuman(e.model, dt, { idle: e.state === 'idle' && !e.hostile ? e.gest : null, lookYaw, flinch: fl, speed: e.speed, weapon: e.state === 'combat' || e.draw ? ws : null, aim: e.aim, aimPitch: aimP, surrender: e.state === 'surrender', injured: e.def.pose === 'injured' || (e.id === 'hollis' && G.quests.q_station?.state === 'active' && !G.flags.hollis_saved && G.quests.q_station.stage >= 2), draw: e.draw });
}
function finishHuman(e, dt, st) {
  e.pos.y = heightAt(e.pos.x, e.pos.z); e.model.position.copy(e.pos); e.model.rotation.y = e.yaw;
  animHuman(e.model, dt, st);
}
// Scripted movement: walkers that glance back (tailing), followers, and the rest fall through to normal AI.
function aiMove(e, dt, d) {
  const P = G.player, def = e.def;
  if (def.ai === 'path') {
    if (!cond(def.pathWhen) || G.flags[def.pathDone]) return false;
    const path = PATHSV(def), tgt = path[Math.min(e.pi, path.length - 1)];
    const spotted = G.flags.bram_spotted;
    e.glT -= dt;
    if (!spotted && e.glT < 0) { // stop and look back down the trail
      const back = Math.atan2(path[Math.max(0, e.pi - 1)].x - e.pos.x, path[Math.max(0, e.pi - 1)].z - e.pos.z);
      e.speed = damp(e.speed, 0, 6, dt); e.yaw = dampAngle(e.yaw, back, 4, dt);
      if (e.glT < -0.6) perceive(e, dt * 0.9);
      if (e.glT < -2.4) { e.glT = 8 + R() * 6; e.aware = Math.max(0, e.aware - 0.3); }
    } else if (moveTo(e, tgt.x, tgt.z, spotted ? 6.2 : 2.6, dt, 2)) { e.pi++; if (e.pi >= path.length) { setFlag(def.pathDone); if (spotted) setHostile(e.group); } }
    if (!spotted && (e.aware >= 1 || d < 7)) { setFlag('bram_spotted'); G.ui.toast('Bram spotted you — he is running for Dry Creek!', 'bad'); sfx('whistle', e.pos); }
    finishHuman(e, dt, { speed: e.speed, lookYaw: null });
    return true;
  }
  if (def.ai === 'follow') {
    if (d > 85) { const b = G.player.yaw + Math.PI; e.pos.set(P.pos.x + Math.sin(b) * 12, 0, P.pos.z + Math.cos(b) * 12); }
    if (d > 3.2) moveTo(e, P.pos.x, P.pos.z, d > 14 ? (P.mounted ? 8.5 : 6.4) : 3.2, dt, 2.6); else { e.speed = damp(e.speed, 0, 6, dt); face(e, P.pos.x, P.pos.z, dt, 3); }
    finishHuman(e, dt, { speed: e.speed });
    return true;
  }
  return false;
}
function updateVehicle(e, dt, d) {
  const def = e.def, path = PATHSV(def), rider = def.ai === 'rider';
  let go = e.alive && (rider ? cond(def.pathWhen) : true) && e.pi < path.length;
  let spd = rider ? 10 : 4.6;
  if (!rider && go && d > 45) { spd = 0; if ((e.waitT = (e.waitT || 0) - dt) <= 0) { G.ui.bark(e.name, 'Carter! Stay with the wagon!'); e.waitT = 8; } }
  if (go) {
    const t = path[e.pi];
    if (moveTo(e, t.x, t.z, spd, dt, 3)) {
      e.pi++;
      if (!rider && e.pi === 3) setFlag('ambush1');
      if (!rider && e.pi === 5) setFlag('ambush2');
      if (e.pi >= path.length) {
        e.speed = 0;
        if (rider) { setFlag('courier_done'); setFlag('courier_escaped'); G.ui.toast('The courier reached the depot — the guards are alerted!', 'bad'); setHostile('depot'); removeEnt(e); return; }
        setFlag('escort_done'); G.ui.toast('The wagon made it to the ranch road.');
      }
    }
  } else e.speed = damp(e.speed, 0, 3, dt);
  e.pos.y = heightAt(e.pos.x, e.pos.z); e.model.position.copy(e.pos); e.model.rotation.y = e.yaw;
  const g = e.speed < 0.3 ? 0 : e.speed < 3 ? 1 : e.speed < 6 ? 2 : e.speed < 10 ? 3 : 4;
  animHorse(e.horse, dt, e.speed, g, {});
  if (!e.alive && rider) e.hm.position.y = damp(e.hm.position.y, 0, 4, dt);
  else if (rider) { e.hm.position.y = e.horse.userData.rig.seat; e.hm.position.z = e.horse.userData.rig.seatZ || 0; }
  animHuman(e.hm, dt, { mounted: e.alive, gait: g, ridePh: e.horse.userData.rig.phase, dead: !e.alive, speed: 0 });
  if (e.wheels) for (const w of e.wheels) w.rotation.x += e.speed * dt * 2;
}
function updateAnimal(e, dt, far) {
  const P = G.player, d = e.pos.distanceTo(P.pos);
  if (!e.alive || far) { animAnimal(e.model, dt, 0, !e.alive, false); e.model.position.copy(e.pos); return; }
  e.t -= dt;
  if (e.kind === 'deer') {
    const scare = (P.crouch ? 10 : 26) * (P.mounted ? 1.3 : 1);
    if (d < scare && e.state !== 'flee') { e.state = 'flee'; e.t = 6; e.from = P.pos.clone(); for (const o of ents) if (o.group === 'deer' && o.alive && o.pos.distanceTo(e.pos) < 25) { o.state = 'flee'; o.t = 6; o.from = P.pos.clone(); } }
    if (e.state === 'flee') { const f = e.from || P.pos, ax = e.pos.x - f.x, az = e.pos.z - f.z, l = Math.hypot(ax, az) || 1; moveTo(e, e.pos.x + ax / l * 10, e.pos.z + az / l * 10, 13, dt, 0); if (e.t <= 0) e.state = 'idle'; }
    else { if (e.t <= 0) { e.t = 4 + R() * 8; e.wtgt = R() < 0.5 ? null : { x: e.home.x + R() * 30 - 15, z: e.home.z + R() * 30 - 15 }; } if (e.wtgt) { if (moveTo(e, e.wtgt.x, e.wtgt.z, 1.3, dt)) e.wtgt = null; } else e.speed = damp(e.speed, 0, 4, dt); }
  } else if (e.kind === 'wolf') {
    if (e.tame && e.state === 'idle') { // collared hounds: pace near the lodge until something sets them off
      if (e.t <= 0) { e.t = 3 + R() * 5; e.wtgt = { x: e.home.x + R() * 24 - 12, z: e.home.z + R() * 24 - 12 }; }
      if (e.wtgt && moveTo(e, e.wtgt.x, e.wtgt.z, 1.6, dt)) e.wtgt = null;
    } else if (e.state === 'idle' && d < 38 && !P.dead) { e.state = 'attack'; sfx('growl', e.pos); }
    if (e.state === 'idle' && !e.tame) { if (e.t <= 0) { e.t = 5 + R() * 8; e.wtgt = { x: e.home.x + R() * 40 - 20, z: e.home.z + R() * 40 - 20 }; if (env.night > 0.5 && R() < 0.3) sfx('howl', e.pos); } if (e.wtgt && moveTo(e, e.wtgt.x, e.wtgt.z, 1.8, dt)) e.wtgt = null; }
    if (e.state === 'attack') {
      if (P.dead) e.state = 'idle';
      if (d > 2) moveTo(e, P.pos.x, P.pos.z, 10.5, dt, 1.6); else { e.speed = damp(e.speed, 0, 10, dt); face(e, P.pos.x, P.pos.z, dt); }
      e.cd -= dt;
      if (d < 2.3 && e.cd <= 0) { e.cd = 1.2; sfx('growl', e.pos); P.damage(P.mounted ? 5 : 9, e.pos); }
      if (d > 120) e.state = 'idle';
    }
    if (e.state === 'fled') { const ax = e.pos.x - P.pos.x, az = e.pos.z - P.pos.z, l = Math.hypot(ax, az) || 1; moveTo(e, e.pos.x + ax / l * 10, e.pos.z + az / l * 10, 11, dt, 0); if (d > 120) { removeEnt(e); return; } }
  }
  e.pos.y = heightAt(e.pos.x, e.pos.z);
  e.model.position.copy(e.pos); e.model.rotation.y = e.yaw;
  animAnimal(e.model, dt, e.speed, false, e.kind === 'deer' && e.speed < 0.3 && e.state !== 'flee');
}
function updateHorse(e, dt) {
  const P = G.player, d = e.pos.distanceTo(P.pos);
  if (e.state === 'follow') {
    const want = 7 + (e.id.charCodeAt(2) % 3) * 3;
    if (d > want) moveTo(e, P.pos.x - Math.sin(P.yaw) * 4, P.pos.z - Math.cos(P.yaw) * 4, clamp((d - want) * 1.2, 1.5, 13), dt, 1);
    else e.speed = damp(e.speed, 0, 3, dt);
  } else if (e.state === 'home') { e.t -= dt; const c = PROPS.corral; if (e.t <= 0) { e.t = 6 + R() * 6; e.wtgt = { x: c.x + R() * 16 - 8, z: c.z + R() * 16 - 8 }; } if (e.wtgt && moveTo(e, e.wtgt.x, e.wtgt.z, 1.4, dt)) e.wtgt = null; }
  else e.speed = damp(e.speed, 0, 3, dt);
  e.pos.y = heightAt(e.pos.x, e.pos.z);
  e.model.position.copy(e.pos); e.model.rotation.y = e.yaw;
  const g = e.speed < 0.3 ? 0 : e.speed < 3 ? 1 : e.speed < 6 ? 2 : e.speed < 10 ? 3 : 4;
  animHorse(e.model, dt, e.speed, g, { graze: g === 0 });
}

export function updateEnts(dt) {
  if ((syncT -= dt) <= 0) { syncT = 2; syncNPCs(false); }
  const P = G.player;
  let combat = false;
  for (const e of [...ents]) {
    const far = e.pos.distanceTo(P.pos) > 260;
    if (e.kind === 'human') updateHuman(e, dt, far); else if (e.kind === 'horse') updateHorse(e, dt); else updateAnimal(e, dt, far);
    if (e.alive && !e.ko && ((e.hostile && e.state === 'combat') || (e.kind === 'wolf' && e.state === 'attack')) && e.pos.distanceTo(P.pos) < 120) combat = true;
  }
  // wanted: escape by breaking line of sight with every lawman for 45 seconds
  if (G.wanted) {
    const seen = ents.some((e) => e.faction === 'law' && e.alive && !e.ko && e.state === 'combat' && G.time - e.lastSeenT < 2);
    G.wantedT = seen ? 0 : (G.wantedT || 0) + dt;
    if (G.wantedT > 45) { G.wanted = 0; calmLaw(); G.ui.toast(`You lost the law. ${G.bounty} FC bounty remains — pay it at the sheriff's office.`); }
  }
  return combat;
}
// health bars: anyone hurt in the last few seconds, and enemies fighting near the player
export function hpBars() {
  const P = G.player, out = [];
  for (const e of ents) {
    if (!e.alive || e.kind === 'horse' || e.kind === 'deer' || !e.model.visible) continue;
    const d = e.pos.distanceTo(P.pos); if (d > 55) continue;
    const hurt = e.hitT != null && G.time - e.hitT < 6, fighting = (e.hostile && e.state === 'combat') || (e.kind === 'wolf' && e.state === 'attack');
    if (hurt || (fighting && d < 40)) out.push({ e, v: Math.max(0, e.hp / (e.maxHp || 1)), d, ko: e.ko > 0 });
  }
  return out.sort((a, b) => a.d - b.d).slice(0, 10);
}
// world-space info for HUD labels and awareness icons
export function labels() {
  const P = G.player, out = [];
  for (const e of ents) {
    if (!e.alive || e.kind !== 'human' || e.ko > 0 || !e.model.visible) continue;
    const d = e.pos.distanceTo(P.pos); if (d > 45) continue;
    if ((e.hostile || e.def.guard || e.faction === 'rustler') && e.aware > 0.04 && e.state !== 'surrender') out.push({ e, kind: e.aware >= 1 || e.state === 'combat' ? 'alert' : 'sus', v: e.aware });
    else if (d < 12 && e.def.talk) out.push({ e, kind: 'name', v: 0 });
  }
  return out;
}
