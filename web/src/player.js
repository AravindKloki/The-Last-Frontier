// Elias: input, third-person camera, on-foot traversal, horse riding, gunplay, melee, stealth takedowns,
// the Reflex implant (slow-motion focus), survival needs, interactions, the street duel and fast travel.
import * as THREE from '../vendor/three.module.min.js';
import { G, clamp, lerp, damp, dampAngle, angDiff } from './util.js';
import { triplanar } from './tex.js';
import { heightAt, groundAt, slopeAt, resolve, rayWorld, shotRay, WATER_Y, LOC, PROPS, colliders } from './world.js';
import { makeHuman, animHuman, makeHorse, animHorse } from './models.js';
import { dress } from './characters.js';
import { pickPad, rumble } from './gamepad.js';
import { WEAPONS, ITEMS, DOCS } from './data.js';
import { sfx } from './audio.js';
import { ents, hitTest, damageEnt, noise, get } from './entities.js';
import { startDialogue, cond, addItem, setFlag, act, completeQuest } from './quests.js';
import { NPCS } from './data.js';

// ---------------- input ----------------
export const keys = {}; const pressed = {}; let mdx = 0, mdy = 0, wheel = 0; const mouse = { l: false, r: false, lp: false };
export function initInput(canvas) {
  addEventListener('keydown', (e) => { if (!keys[e.code] && !e.uiConsumed && G.mode === 'play') pressed[e.code] = true; keys[e.code] = true; if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); });
  addEventListener('keyup', (e) => { keys[e.code] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; });
  canvas.addEventListener('mousedown', (e) => { if (e.button === 0) { mouse.l = true; mouse.lp = true; } if (e.button === 2) mouse.r = true; lock(canvas); });
  addEventListener('mouseup', (e) => { if (e.button === 0) mouse.l = false; if (e.button === 2) mouse.r = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  let drag = null;
  addEventListener('mousemove', (e) => {
    if (document.pointerLockElement === canvas) { mdx += e.movementX; mdy += e.movementY; }
    else if (mouse.l || mouse.r) { if (drag) { mdx += e.clientX - drag.x; mdy += e.clientY - drag.y; } drag = { x: e.clientX, y: e.clientY }; }
    else drag = null;
  });
  addEventListener('wheel', (e) => { wheel += Math.sign(e.deltaY); }, { passive: true });
}
function lock(canvas) { if (G.mode === 'play' && document.pointerLockElement !== canvas) { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch {} } }
// virtual input for the on-screen touch controls (touch.js): a move stick, look drags and the fire / aim buttons
export const stick = { x: 0, y: 0 };
export const VIN = { look: (dx, dy) => { mdx += dx; mdy += dy; }, fire: (on) => { mouse.l = on; if (on && G.mode === 'play') mouse.lp = true; }, aim: (on) => { mouse.r = on; }, hold: false };
export const tap = (c) => { const v = pressed[c]; pressed[c] = false; return v; };
export function clearTaps() { for (const k in pressed) pressed[k] = false; mouse.lp = false; wheel = 0; }
let pad = null, padPrev = {};
function readPad() {
  const g = pickPad(); pad = null; if (!g) return;
  const b = (i) => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.4)), dz = (v) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85);
  pad = { lx: dz(g.axes[0]), ly: dz(g.axes[1]), rx: dz(g.axes[2]), ry: dz(g.axes[3]), a: b(0), b: b(1), x: b(2), y: b(3), lb: b(4), rb: b(5), lt: b(6), rt: b(7), ls: b(10), rs: b(11), up: b(12), down: b(13), left: b(14), right: b(15) };
  const edge = (k, code) => { if (pad[k] && !padPrev[k]) pressed[code] = true; };
  edge('a', 'Space'); edge('x', 'KeyE'); edge('y', 'KeyF'); edge('b', 'KeyC'); edge('rb', 'Tab2'); edge('lb', 'KeyQ'); edge('rs', 'KeyC'); edge('up', 'KeyH'); edge('down', 'KeyR'); edge('left', 'KeyT'); edge('right', 'Tab2'); // Start / View: gamepad.js
  if (pad.rt && !padPrev.rt) mouse.lp = true;
  padPrev = { ...pad };
}

// ---------------- player ----------------
export const P = {
  pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, speed: 0, onGround: true, crouch: false, hp: 100, maxHp: 100, stamina: 100, hunger: 80, focus: 60,
  dead: false, mounted: false, weapon: 'revolver', ammo: { revolver: { clip: 6, reserve: 24 }, rifle: { clip: 10, reserve: 20 } }, aim: 0, fireCD: 0, reloadT: 0, melee: 0,
  lastHurt: -99, swim: false, model: null, horse: null, interact: null, mountT: 0, focusOn: false, bloom: 0, stepPh: 0, aimPitch: 0,
};
G.player = P;
const H = { pos: new THREE.Vector3(), yaw: 0, speed: 0, gait: 0, stamina: 100, called: false, model: null, phase: 0, hoofPh: 0 };
P.horse = H;
let camera, scene;
G.camYaw = 0; G.camPitch = -0.12;
const camPos = new THREE.Vector3(), camTarget = new THREE.Vector3();

export function initPlayer(sc, cam) {
  scene = sc; camera = cam; G.camera = cam;
  P.model = makeHuman({ coat: 0x5a4632, shirt: 0x7d6e58, pants: 0x3b3630, hat: 0x4a3626, skin: 0xc49572, beard: 0x5a4030 });
  dress(P.model, 'Elias Carter', 'm', 'elias'); // Elias: dark travelling suit under his own hat
  P.model.traverse((o) => { if (o.isMesh) o.userData.player = true; });
  scene.add(P.model);
  H.model = makeHorse(0x5b3a24, 0x1d140e); scene.add(H.model);
  Object.assign(P, { applyStart, damage, startDuel, fastTravel, eat, useItem });
}
export function applyStart(s) {
  if (P.car) P.car.exit();
  const L = LOC.start;
  P.pos.set(s?.x ?? L.x, 0, s?.z ?? L.z); P.pos.y = heightAt(P.pos.x, P.pos.z);
  P.yaw = s?.yaw ?? 2.4; G.camYaw = P.yaw; P.dead = false; P.mounted = s ? !!s.mounted : true;
  H.pos.set(s?.hx ?? P.pos.x + 2, 0, s?.hz ?? P.pos.z); H.pos.y = heightAt(H.pos.x, H.pos.z); H.yaw = P.yaw; H.speed = 0;
  if (P.mounted) H.pos.copy(P.pos);
  camPos.copy(P.pos).add(new THREE.Vector3(0, 4, -6));
}

// ---------------- damage, survival ----------------
function damage(n, from) {
  if (P.dead || G.mode === 'cinematic') return;
  P.hp -= n * (G.settings.difficulty === 'story' ? 0.5 : 1); P.lastHurt = G.time; sfx('hurt'); G.shake = Math.max(G.shake || 0, 0.25); if (pad) rumble(0.9, 0.5, 180);
  if (from) G.ui.hurtDir(Math.atan2(from.x - P.pos.x, from.z - P.pos.z) - G.camYaw);
  if (P.hp <= 0) { P.hp = 0; die(); }
}
function die() { P.dead = true; P.mounted = false; G.timeScale = 1; P.focusOn = false; sfx('fail'); setTimeout(() => G.ui.death(), 1200); }
function eat(id) {
  const it = ITEMS[id]; if (!G.inv[id]) return; addItem(id, -1);
  P.hunger = clamp(P.hunger + it.food, 0, 100);
  if (it.heal) P.hp = clamp(P.hp + it.heal, 0, P.maxHp);
  if (it.stam) { P.stamina = 100; H.stamina = Math.min(100, H.stamina + it.stam * 0.3); }
  if (it.focus) P.focus = clamp(P.focus + it.focus, 0, 100);
  sfx(it.drink ? 'drink' : 'eat');
  G.ui.toast(`${it.drink ? 'Drank' : 'Ate'} ${it.name}`);
}
function useItem(id) { const it = ITEMS[id]; if (!it || !G.inv[id]) return; if (it.food) return eat(id); if (it.heal) { addItem(id, -1); P.hp = clamp(P.hp + it.heal, 0, P.maxHp); G.ui.toast('Tonic: health restored'); } if (it.doc) G.ui.showDoc(it.doc); }

// ---------------- interactions ----------------
function findInteract() {
  let best = null, bd = 99;
  const consider = (pos, r, label, fn, key = 'E') => {
    const d = Math.hypot(pos.x - P.pos.x, pos.z - P.pos.z); if (d > r || d > bd) return;
    bd = d; best = { label, fn, key };
  };
  if (!P.mounted) {
    for (const it of G.props) if (!it.can || it.can()) consider(it.pos, it.r || 2.2, it.label, it.use, it.key);
    for (const e of ents) {
      if (e.kind === 'human') {
        if (!e.alive) { if (e.loot && !e.looted) consider(e.pos, 2.2, 'Search body', () => { e.looted = true; act([['money', e.loot.money]]); if (e.loot.ammo) act([['ammo', e.loot.ammo, e.loot.ammo === 'rifle' ? 5 : 6]]); }); continue; }
        if (e.ko > 0) continue;
        if (e.hostile && e.state !== 'combat' && e.aware < 1) {
          const behind = Math.cos(angDiff(e.yaw, Math.atan2(P.pos.x - e.pos.x, P.pos.z - e.pos.z))) < -0.2;
          if (behind) consider(e.pos, 2.2, 'Takedown (non-lethal)', () => takedown(e));
          continue;
        }
        if (!e.hostile && e.def.talk && e.state !== 'leave' && !(G.duel)) {
          const node = e.def.talk.find(([c]) => cond(c));
          if (node) consider(e.pos, 3, `Talk to ${e.name}`, () => { startDialogue(node[1], e); });
        }
      } else if (e.carcass && !e.skinned) {
        consider(e.pos, 2.4, e.kind === 'deer' ? 'Skin deer' : 'Skin wolf', () => { e.skinned = true; if (e.kind === 'deer') { addItem('hide', 1); addItem('venison', 1); } else addItem('pelt', 1); e.model.visible = false; });
      }
    }
    if (H.pos.distanceTo(P.pos) < 3.2) consider(H.pos, 3.2, 'Mount horse', mount, 'F');
  }
  return best;
}
function takedown(e) { e.ko = 999; e.speed = 0; sfx('thud', e.pos); G.ui.toast('Takedown'); P.focus = Math.min(100, P.focus + 8); for (const o of ents) if (o !== e && o.alive && o.kind === 'human' && o.hostile && o.pos.distanceTo(e.pos) < 8) { o.aware = Math.max(o.aware, 0.7); o.lastSeen = e.pos.clone(); o.lastSeenT = G.time; } }
function mount() { P.mounted = true; P.mountT = 0.35; P.crouch = false; H.called = false; H.yaw = H.yaw; sfx('neigh', H.pos); }
function dismount() {
  P.mounted = false; const s = H.yaw + Math.PI / 2;
  P.pos.set(H.pos.x + Math.sin(s) * 1.3, 0, H.pos.z + Math.cos(s) * 1.3); resolve(P.pos, 0.35); P.pos.y = heightAt(P.pos.x, P.pos.z); P.vel.set(0, 0, 0);
}

// ---------------- weapons ----------------
const ray = new THREE.Vector3(), org = new THREE.Vector3(), muzzle = new THREE.Vector3();
function fire() {
  const w = WEAPONS[P.weapon];
  if (w.melee) return meleeSwing();
  const am = P.ammo[P.weapon];
  if (P.reloadT > 0 || P.fireCD > 0) return;
  if (am.clip <= 0) { sfx('click'); if (am.reserve > 0) reload(); return; }
  am.clip--; P.fireCD = w.rate; P.lastShot = G.time;
  camera.getWorldDirection(ray);
  const spread = lerp(w.hip, w.spread, P.aim) + P.bloom * 0.02 + (P.speed > 3 ? 0.01 : 0) + (P.mounted && H.speed > 6 ? 0.012 : 0);
  ray.x += (Math.random() - 0.5) * spread * 2; ray.y += (Math.random() - 0.5) * spread * 2; ray.z += (Math.random() - 0.5) * spread * 2; ray.normalize();
  const along = camPos.distanceTo(camTarget) * 0.95;
  org.copy(camera.position).addScaledVector(ray, along);
  const wd = shotRay(org, ray, w.range), hit = hitTest(org, ray, Math.min(wd, w.range));
  P.model.userData.rig.R.hand.getWorldPosition(muzzle);
  P.model.userData.rig.muzzle.intensity = 6; if (pad) rumble(0.5, 0.7, 90);
  const end = hit ? hit.point : org.clone().addScaledVector(ray, wd);
  G.fx.tracer(muzzle.clone(), end.clone());
  sfx(w.sound); noise(P.pos, 150, 'shot'); G.shake = Math.max(G.shake || 0, 0.12);
  { const k = w.recoil * (G.touchAssist ? 0.5 : 1); G.camPitch += k; P.kick = (P.kick || 0) + k; if (!G.touchAssist) G.camYaw += (Math.random() - 0.5) * k * 0.3; } P.bloom = Math.min(1, P.bloom + 0.45);
  if (hit) {
    const e = hit.ent; let dmg = w.dmg;
    if (hit.zone === 'head') dmg *= w.head; else if (hit.zone === 'limb') dmg *= 0.7;
    if (hit.dist > w.range * 0.6) dmg *= 0.7;
    const wasAlive = e.alive;
    if (G.duel && e.id === 'crane') return duelHit(hit.zone);
    damageEnt(e, dmg, hit.zone, true);
    G.fx.burst(hit.point, 'blood', 6, 2);
    sfx(hit.zone === 'head' ? 'head' : 'hit'); G.ui.hitmark(!e.alive || e.ko > 0, hit.zone === 'head');
    if (wasAlive && !e.alive) P.focus = Math.min(100, P.focus + (hit.zone === 'head' ? 18 : 10));
  } else if (wd < w.range) G.fx.burst(end, 'dust', 6, 2);
}
function meleeSwing() {
  if (P.fireCD > 0) return; P.fireCD = WEAPONS.knife.rate; P.melee = 1; sfx('swing');
  for (const e of ents) {
    if (!e.alive || e.ko > 0) continue;
    const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz);
    if (d > 2.4) continue;
    if ((Math.sin(P.yaw) * dx + Math.cos(P.yaw) * dz) / d < 0.4) continue;
    const silent = e.kind === 'human' && e.hostile && e.aware < 1 && Math.cos(angDiff(e.yaw, Math.atan2(-dx, -dz))) < -0.2;
    damageEnt(e, silent ? 999 : WEAPONS.knife.dmg, 'body', true);
    G.fx.burst(e.pos.clone().setY(e.pos.y + 1.2), 'blood', 8, 2); sfx('hit'); G.ui.hitmark(!e.alive, false);
    if (silent) G.ui.toast('Silent kill'); else noise(P.pos, 10, 'fight');
    break;
  }
}
function reload() {
  const w = WEAPONS[P.weapon], am = P.ammo[P.weapon];
  if (!am || P.reloadT > 0 || am.clip >= w.clip || am.reserve <= 0) return;
  P.reloadT = w.reload; sfx('reload');
}
function finishReload() { const w = WEAPONS[P.weapon], am = P.ammo[P.weapon]; const n = Math.min(w.clip - am.clip, am.reserve); am.clip += n; am.reserve -= n; }
const ORDER = ['knife', 'revolver', 'rifle'];
function switchWeapon(w) { if (w === P.weapon) return; P.weapon = w; P.reloadT = 0; sfx('click'); G.ui.weaponFlash(); }

// ---------------- duel ----------------
function startDuel() {
  const c = get('crane'); if (!c) return;
  G.duel = { phase: 'setup', t: 1.8, craneAim: 0 }; G.mode = 'play';
  if (P.mounted) dismount();
  P.pos.set(14, 0, -1); P.pos.y = heightAt(14, -1); P.yaw = -Math.PI / 2; G.camYaw = -Math.PI / 2; G.camPitch = 0.02;
  c.pos.set(-8, heightAt(-8, -1), -1); c.yaw = Math.PI / 2; c.hostile = false; c.state = 'duel';
  for (const e of ents) if (e.kind === 'human' && e.faction === 'town' && Math.abs(e.pos.z) < 8) e.fear = 0, e.pos.z = e.pos.z < 0 ? -9 : 9;
  P.weapon = 'revolver'; P.ammo.revolver.clip = Math.max(P.ammo.revolver.clip, 6);
  G.ui.banner('High noon', 'Wait for the bell. Draw too early and you lose. Aim (right mouse) and shoot (left mouse).');
}
function updateDuel(dt, rdt) {
  const D = G.duel, c = get('crane');
  if (!c) { G.duel = null; return; }
  D.t -= rdt;
  if (D.phase === 'setup' && D.t <= 0) { D.phase = 'wait'; D.t = 2 + Math.random() * 3.5; G.ui.banner('', 'Steady…'); }
  else if (D.phase === 'wait') {
    if (mouse.lp) { mouse.lp = false; duelLose('You drew before the bell. Crane does not miss a coward.'); return; }
    if (D.t <= 0) { D.phase = 'draw'; D.t = 1.15; G.timeScale = 0.3; sfx('bell'); G.ui.banner('DRAW!', ''); G.camYaw += (Math.random() - 0.5) * 0.25; G.camPitch += (Math.random() - 0.5) * 0.12; }
  } else if (D.phase === 'draw') {
    D.craneAim = Math.min(1, D.craneAim + rdt * 2);
    if (D.t <= 0) { c.model.userData.rig.muzzle.intensity = 6; sfx('npcshot', c.pos); duelLose('Jonah Crane was faster.'); }
  }
}
function duelHit(zone) {
  const c = get('crane'); G.timeScale = 1;
  if (zone === 'limb') { setFlag('crane_disarmed'); G.ui.banner('Disarmed', 'Crane clutches his arm. "Next time, Carter."'); G.after.push(() => G.ent.dismiss('crane')); }
  else { damageEnt(c, 999, zone, false); setFlag('crane_dead'); G.ui.banner('Jonah Crane is dead', 'The street is silent.'); }
  sfx('head'); G.fx.burst(c.pos.clone().setY(c.pos.y + 1.3), 'blood', 10, 2);
  endDuel();
}
function duelLose(msg) {
  G.timeScale = 1; const lost = Math.floor(G.money / 2); G.money -= lost;
  P.hp = 15; P.lastHurt = G.time; setFlag('crane_won'); sfx('hurt');
  G.ui.banner('You lost the duel', `${msg} He takes ${lost} FC and leaves you bleeding in the dirt.`);
  G.after.push(() => G.ent.dismiss('crane')); endDuel();
}
function endDuel() { G.duel = null; setFlag('crane_done'); completeQuest('q_crane'); setTimeout(() => { for (const f of G.after.splice(0)) f(); }, 50); }

// ---------------- fast travel ----------------
function fastTravel(to) {
  G.ui.fade(true);
  setTimeout(() => {
    const p = to === 'village' ? PROPS.villageRail : PROPS.stationBoard;
    P.pos.set(p.x, heightAt(p.x, p.z), p.z); P.mounted = false; H.pos.set(p.x + 3, 0, p.z + 1); H.pos.y = heightAt(H.pos.x, H.pos.z);
    G.env.hour = (G.env.hour + 1) % 24; G.ui.fade(false); G.ui.toast(`Arrived at ${to === 'village' ? 'Blackwood' : 'Old Pine Station'}`);
  }, 700);
}

// ---------------- per-frame update ----------------
const fwd = new THREE.Vector3(), right = new THREE.Vector3(), desired = new THREE.Vector3();
// time of the last deliberate camera move: while the player is looking around the camera is theirs,
// otherwise it drifts back in behind them (no fighting the mouse, no circling when only the stick is used)
let lookClock = 0, lastLook = -9;
const idleLook = () => lookClock - lastLook;
// touch aim assist, as in mobile shooters: while aiming or firing, the sights ease onto the nearest visible hostile near the crosshair.
// Everything is measured along the real view ray (from the camera, which sits over the shoulder and is pushed in by walls),
// because that ray is where the bullet goes; measuring from Elias's body would steer the crosshair beside the target.
const _cd = new THREE.Vector3(), _td = new THREE.Vector3(), _tp = new THREE.Vector3();
function aimAssist(dt, looking) {
  G.assistLock = false;
  camera.getWorldDirection(_cd); const cp = camera.position;
  let best = null, bs = 1e9;
  for (const e of ents) {
    if (!e.alive || !e.hostile || !e.pos) continue;
    const rg = e.model?.userData.rig; // aim at the real chest (or an animal's trunk), wherever the animation has put it
    if (rg?.chest) { rg.chest.getWorldPosition(_tp); _tp.y += 0.22 * (e.model.scale.y || 1); } else if (rg?.trunk) rg.trunk.getWorldPosition(_tp);
    else _tp.set(e.pos.x, e.pos.y + (e.kind === 'human' ? 1.3 : 0.55), e.pos.z);
    _td.subVectors(_tp, cp); const d = _td.length(); if (d > 95 || d < 1.5) continue; _td.divideScalar(d);
    const ang = Math.acos(clamp(_cd.dot(_td), -1, 1)); if (ang > 0.45) continue;
    if (rayWorld(cp, _td, d) < d - 1.2) continue; // behind a wall or a hill: never pull towards what you cannot shoot
    const score = ang + d * 0.002; if (score < bs) { bs = score; best = { ang, dir: _td.clone() }; }
  }
  if (!best) return;
  const k = Math.min(1, dt * (looking ? 4.5 : 10));
  const ya = Math.atan2(_cd.x, _cd.z), pa = Math.asin(clamp(_cd.y, -1, 1));
  const yt = Math.atan2(best.dir.x, best.dir.z), pt = Math.asin(clamp(best.dir.y, -1, 1));
  G.camYaw += angDiff(ya, yt) * k; // angDiff(a, b) is b - a: turn from where the view points towards the target
  G.camPitch = clamp(G.camPitch + (pt - pa) * k * 0.9, -1, 0.75);
  G.assistLock = best.ang < 0.12;
}
export function updatePlayer(dt, rdt) {
  readPad();
  const sens = 0.0022 * G.settings.sens * (P.aim > 0.5 ? 0.6 : 1) * (G.assistLock && G.touchAssist ? 0.5 : 1); // the sights get sticky over a target
  let lx = mdx, ly = mdy; mdx = mdy = 0;
  if (pad) { lx += pad.rx * 900 * rdt; ly += pad.ry * 700 * rdt; }
  lookClock += rdt;
  if (Math.abs(lx) + Math.abs(ly) > 0.6) lastLook = lookClock;
  if (G.mode === 'play' && !P.dead) { G.camYaw -= lx * sens; G.camPitch = clamp(G.camPitch - ly * sens * (G.settings.invert ? -1 : 1), -1.0, 0.75); }
  const play = G.mode === 'play' && !P.dead;
  // the muzzle climbs with each shot and settles back, so holding the trigger never walks the view up into the sky
  if (P.kick > 0) { const r = Math.min(P.kick, rdt * (0.12 + P.kick * 6)); G.camPitch -= r; P.kick -= r; }
  if (play && G.touchAssist && (P.aim > 0.5 || mouse.l) && !P.car) aimAssist(rdt, Math.abs(lx) + Math.abs(ly) > 2); else G.assistLock = false;
  const inF = play && !G.duel ? (keys.KeyW ? 1 : 0) - (keys.KeyS ? 1 : 0) - (pad ? pad.ly : 0) - stick.y : 0;
  const inS = play && !G.duel ? (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) + (pad ? pad.lx : 0) + stick.x : 0;
  const sprint = keys.ShiftLeft || keys.ShiftRight || (pad && pad.ls);
  const aimHeld = play && (mouse.r || (pad && pad.lt)) && !P.swim && !P.car;
  P.aim = damp(P.aim, aimHeld ? 1 : 0, 14, rdt);
  P.bloom = Math.max(0, P.bloom - rdt * 1.6);
  P.fireCD -= dt; P.melee = Math.max(0, P.melee - dt * 3);
  if (P.reloadT > 0) { P.reloadT -= dt; if (P.reloadT <= 0) finishReload(); }

  if (G.duel) updateDuel(dt, rdt);
  if (play) {
    if (tap('Digit1')) switchWeapon('knife'); if (tap('Digit2')) switchWeapon('revolver'); if (tap('Digit3')) switchWeapon('rifle');
    if (wheel || tap('Tab2')) { const i = (ORDER.indexOf(P.weapon) + (wheel >= 0 ? 1 : -1) + 3) % 3; switchWeapon(ORDER[i]); }
    wheel = 0;
    if (tap('KeyR')) reload();
    if (tap('KeyT')) { if (G.inv.tonic) useItem('tonic'); else G.ui.toast('No tonic'); }
    if ((mouse.lp || (mouse.l && VIN.hold && WEAPONS[P.weapon].melee !== true && P.fireCD <= 0 && P.ammo[P.weapon]?.clip > 0)) && !P.swim && !P.car && G.mode === 'play') { if (!G.duel || G.duel.phase === 'draw') fire(); }
    mouse.lp = false;
    if (tap('KeyQ') && !G.duel) { if (P.focusOn) P.focusOn = false; else if (P.focus > 15) { P.focusOn = true; sfx('focus'); } }
    if (tap('KeyH') && !P.mounted) { H.called = true; sfx('whistle'); }
    if (tap('KeyL')) { G.lanternOff = !G.lanternOff; sfx('ui'); G.ui.toast(G.lanternOff ? 'Lantern shuttered' : 'Lantern lit'); }
    if (tap('KeyV')) G.shoulder = -(G.shoulder || 1);
  } else { mouse.lp = false; }
  if (P.focusOn) { P.focus -= rdt * 16; if (P.focus <= 0 || P.dead) { P.focus = 0; P.focusOn = false; } }
  else P.focus = Math.min(100, P.focus + rdt * 0.8);
  if (!G.duel || G.duel.phase !== 'draw') G.timeScale = damp(G.timeScale, P.focusOn ? 0.35 : 1, 8, rdt);

  // ---- movement ----
  fwd.set(Math.sin(G.camYaw), 0, Math.cos(G.camYaw)); right.set(-Math.cos(G.camYaw), 0, Math.sin(G.camYaw));
  if (P.car) { P.car.drive(dt, play ? inF : 0, play ? inS : 0, play && sprint, play, play && (keys.Space || keys.KeyX)); P.car.seat(P.pos); P.yaw = P.car.yaw; P.speed = 0; P.onGround = true;
    if (Math.abs(P.car.speed) > 2 && idleLook() > 0.7) G.camYaw = dampAngle(G.camYaw, P.car.yaw + (P.car.speed < 0 ? Math.PI : 0), 2.2, dt); }
  else if (P.mounted) rideUpdate(dt, inF, inS, sprint, play);
  else if (!P.dead) footUpdate(dt, inF, inS, sprint, play);
  if (!P.mounted) horseIdle(dt);

  // ---- interaction ----
  P.interact = play && !G.duel && !P.car ? findInteract() : null;
  if (play && P.interact && tap('KeyE') && (P.interact.key === 'E' || P.interact.key === 'F')) P.interact.fn();
  if (play && tap('KeyF')) { if (P.car) P.car.exit(); else if (P.interact?.key === 'F') P.interact.fn(); else if (P.mounted) dismount(); else if (H.pos.distanceTo(P.pos) < 3.2) mount(); }

  // ---- survival ----
  P.hunger = Math.max(0, P.hunger - dt * 0.07);
  const cap = P.hunger < 20 ? 0.5 : 1;
  if (G.time - P.lastHurt > 5 && P.hp < P.maxHp * cap && !P.dead) P.hp = Math.min(P.maxHp * cap, P.hp + dt * 5);
  if (P.hp < 30 && !P.dead && Math.floor(G.time * 1.2) !== Math.floor((G.time - dt) * 1.2)) sfx('heartbeat');

  // ---- model ----
  P.model.position.copy(P.pos); P.model.rotation.y = P.yaw; P.model.visible = !P.car;
  const wShow = P.aim > 0.3 || G.time - (P.lastShot || -9) < 2.5 || P.melee > 0 || (G.duel && G.duel.phase !== 'setup') ? P.weapon : null;
  P.aimPitch = G.camPitch;
  animHuman(P.model, dt, { speed: P.mounted ? 0 : P.speed, gait: H.gait, ridePh: H.model.userData.rig.phase, air: !P.onGround && !P.mounted && !P.swim, reload: P.reloadT > 0 ? 1 - P.reloadT / (WEAPONS[P.weapon].reload || 1) : 0, flinch: G.time - P.lastHurt < 0.05 ? 0.6 : 0, crouch: P.crouch, aim: wShow && P.weapon !== 'knife' ? Math.max(P.aim, G.time - (P.lastShot || -9) < 0.6 ? 0.8 : 0) : 0, aimPitch: P.aimPitch, mounted: P.mounted, dead: P.dead, weapon: wShow, melee: P.melee, draw: G.duel && G.duel.phase === 'wait' });
  H.model.position.copy(H.pos); H.model.rotation.y = H.yaw;
  animHorse(H.model, dt, H.speed, H.gait, { graze: !P.mounted && H.speed < 0.2 && !H.called, rear: P.mounted && P.rearT > 0.4 });
  updateReins(wShow);
  updateCamera(rdt);
}

function footUpdate(dt, inF, inS, sprint, play) {
  if (play && tap('KeyC')) P.crouch = !P.crouch;
  if (play && (tap('ControlLeft') || tap('ControlRight'))) { P.walk = !P.walk; G.ui.toast(P.walk ? 'Walking' : 'Jogging'); }
  desired.set(0, 0, 0).addScaledVector(fwd, inF).addScaledVector(right, inS);
  const mag = Math.min(1, desired.length()); if (mag > 0) desired.normalize();
  const ground = groundAt(P.pos.x, P.pos.z, P.pos.y);
  P.swim = ground < WATER_Y - 1.1;
  let sp = P.crouch ? 1.9 : P.walk ? 1.9 : 4.2;
  if (sprint && !P.crouch && P.stamina > 1 && mag > 0.5) { sp = 7; P.stamina -= dt * 13; P.sprinting = true; if (P.crouch) P.crouch = false; } else P.sprinting = false;
  if (P.aim > 0.5) sp = Math.min(sp, 2.4);
  if (P.swim) { sp = 2; P.crouch = false; P.stamina -= dt * 4; }
  if (!P.sprinting) P.stamina = Math.min(100, P.stamina + dt * (P.hunger < 20 ? 6 : 12));
  const tvx = desired.x * sp * mag, tvz = desired.z * sp * mag, k = P.onGround ? 10 : 2;
  P.vel.x = damp(P.vel.x, tvx, k, dt); P.vel.z = damp(P.vel.z, tvz, k, dt);
  if (play && tap('Space') && P.onGround && !P.swim && P.stamina > 8) { P.vel.y = 6.2; P.onGround = false; P.stamina -= 8; if (P.crouch) P.crouch = false; }
  P.vel.y -= 22 * dt;
  const nx = P.pos.x + P.vel.x * dt, nz = P.pos.z + P.vel.z * dt;
  const ng = groundAt(nx, nz, P.pos.y);
  if (!(slopeAt(nx, nz) > 1.25 && ng > P.pos.y + 0.2)) { P.pos.x = nx; P.pos.z = nz; }
  P.pos.y += P.vel.y * dt;
  resolve(P.pos, 0.35);
  const g2 = groundAt(P.pos.x, P.pos.z, P.pos.y), floor = P.swim ? Math.max(g2, WATER_Y - 1.25) : g2;
  if (P.pos.y <= floor) { if (!P.onGround && P.vel.y < -14) P.damage((-P.vel.y - 14) * 6); P.pos.y = floor; P.vel.y = 0; P.onGround = true; } else if (P.pos.y > floor + 0.3) P.onGround = false;
  P.speed = Math.hypot(P.vel.x, P.vel.z);
  if (P.aim > 0.3 || G.time - (P.lastShot || -9) < 0.5 || P.melee > 0) P.yaw = dampAngle(P.yaw, G.camYaw, 18, dt);
  else if (P.speed > 0.3) P.yaw = dampAngle(P.yaw, Math.atan2(P.vel.x, P.vel.z), 12, dt);
  // walking forward without touching the camera: it swings round behind the player, so the stick alone can steer
  if (P.aim < 0.3 && inF > 0.2 && P.speed > 1 && idleLook() > 1.1) G.camYaw = dampAngle(G.camYaw, P.yaw, 1.1 + P.speed * 0.12, dt);
  P.stepPh += P.speed * dt * 0.55; if (P.stepPh > 1) { P.stepPh = 0; if (P.onGround && !P.crouch) sfx('step'); if (P.sprinting) noise(P.pos, 9, 'step'); }
}
function rideUpdate(dt, inF, inS, sprint, play) {
  if (P.mountT > 0) P.mountT -= dt;
  const sMax = G.flags.saddle ? 140 : 100;
  let target = 0;
  // Space spurs the horse into a short flat-out burst; X hauls on the reins (the horse rears and stops)
  if (play && tap('Space') && H.speed > 4 && H.stamina > 18 && !(P.spurT > 0)) { P.spurT = 2.6; H.stamina -= 18; sfx('neigh', H.pos); G.shake = 0.15; }
  if (play && tap('KeyX') && H.speed > 3 && !(P.rearT > 0)) { P.rearT = 1.3; sfx('neigh', H.pos); }
  if (P.spurT > 0) P.spurT -= dt; if (P.rearT > 0) P.rearT -= dt;
  if (inF > 0.3) target = P.spurT > 0 ? 18.5 : sprint && H.stamina > 2 ? 15.5 : 8.5; else if (inF < -0.3) target = H.speed > 1 ? 0 : -1.6;
  if (keys.KeyC && target > 0) target = 2.6;
  if (P.rearT > 0) target = 0;
  if (G.duel) target = 0;
  if (target > 10) H.stamina -= dt * 11; else H.stamina = Math.min(sMax, H.stamina + dt * 7);
  if (H.stamina <= 0) { H.stamina = 0; target = Math.min(target, 8.5); }
  H.speed = damp(H.speed, target, target > H.speed ? (P.spurT > 0 ? 2.6 : 1.6) : P.rearT > 0 ? 5 : 2.6, dt);
  // steering: left/right (keys, stick, touch) turns the horse continuously; a tight turn at a walk, a wide arc at a gallop.
  // the mouse also steers, but only while the player is actually moving it, so a parked camera never drags the horse
  const turnRate = 2.7 - Math.min(H.speed, 16) * 0.085;
  H.turn = damp(H.turn || 0, -inS * turnRate, 9, dt);
  H.yaw += H.turn * dt;
  if (P.aim < 0.5 && inF > 0.3 && Math.abs(inS) < 0.1 && idleLook() < 0.35) H.yaw = dampAngle(H.yaw, G.camYaw, 2.6, dt);
  // the camera settles in behind the horse once the player lets go of it
  if (P.aim < 0.5 && H.speed > 1.2 && idleLook() > 0.9) G.camYaw = dampAngle(G.camYaw, H.yaw, Math.min(3.2, 0.6 + H.speed * 0.18), dt);
  const nx = H.pos.x + Math.sin(H.yaw) * H.speed * dt, nz = H.pos.z + Math.cos(H.yaw) * H.speed * dt;
  const ng = groundAt(nx, nz, H.pos.y), deep = ng < WATER_Y - 2.2;
  if (!(slopeAt(nx, nz) > 1.05 && ng > H.pos.y + 0.15) && !deep) { H.pos.x = nx; H.pos.z = nz; } else H.speed *= 0.5;
  if (ng < WATER_Y - 0.8) H.speed = Math.min(H.speed, 4);
  const before = H.speed;
  if (resolve(H.pos, 0.9) && before > 9) { H.speed = 2; sfx('neigh', H.pos); G.shake = 0.3; G.ui.toast('Your horse balks at the obstacle'); }
  H.pos.y = damp(H.pos.y, Math.max(groundAt(H.pos.x, H.pos.z, H.pos.y), WATER_Y - 1.4), 20, dt);
  H.gait = H.speed < 0.3 ? 0 : H.speed < 3.5 ? 1 : H.speed < 7 ? 2 : H.speed < 11 ? 3 : 4;
  H.hoofPh += dt * [0, 2.2, 3.4, 3, 3.6][H.gait]; if (H.hoofPh > 1) { H.hoofPh = 0; sfx('hoof'); if (H.gait >= 3) G.fx.burst(H.pos.clone().setY(H.pos.y + 0.1), 'dust', 2, 1.2); }
  const sz = H.model.userData.rig.seatZ || 0;
  P.pos.set(H.pos.x + Math.sin(H.yaw) * sz, H.pos.y + H.model.userData.rig.seat + H.model.userData.rig.body.position.y, H.pos.z + Math.cos(H.yaw) * sz);
  P.yaw = H.yaw; P.speed = H.speed; P.vel.set(0, 0, 0); P.onGround = true; P.swim = false;
  if (H.gait >= 3) noise(P.pos, 12, 'step');
}
function horseIdle(dt) {
  const d = H.pos.distanceTo(P.pos);
  if (H.called && d > 3.5) {
    const tgt = Math.atan2(P.pos.x - H.pos.x, P.pos.z - H.pos.z); H.yaw = dampAngle(H.yaw, tgt, 3, dt);
    H.speed = damp(H.speed, d > 25 ? 11 : 4, 2, dt);
    H.pos.x += Math.sin(H.yaw) * H.speed * dt; H.pos.z += Math.cos(H.yaw) * H.speed * dt; resolve(H.pos, 0.9);
  } else { H.called = false; H.speed = damp(H.speed, 0, 3, dt); }
  H.pos.y = Math.max(groundAt(H.pos.x, H.pos.z, H.pos.y), WATER_Y - 1.4);
  H.gait = H.speed < 0.3 ? 0 : H.speed < 3.5 ? 1 : H.speed < 7 ? 2 : 3;
  H.stamina = Math.min(G.flags.saddle ? 140 : 100, H.stamina + dt * 10);
  if (H.gait) { H.hoofPh += dt * 2.5; if (H.hoofPh > 1) { H.hoofPh = 0; sfx('hoof', H.pos); } }
}

// ---------------- reins ----------------
// two leather straps from the bit to the rider's hands: a box stretched between the two points every frame
let reins = null;
const bit = new THREE.Vector3(), nub = new THREE.Vector3(), hand = new THREE.Vector3();
function updateReins(wShow) {
  const real = H.model.userData.rig.real;
  if (!reins) {
    if (!P.model.parent) return;
    const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, 0, 0.5);
    const m = triplanar(new THREE.MeshLambertMaterial({ color: 0x3a2416 }), 'cloth', { local: true }); // leather reins
    reins = [new THREE.Mesh(g, m), new THREE.Mesh(g, m)]; for (const r of reins) { r.castShadow = true; P.model.parent.add(r); }
  }
  const on = P.mounted && real?.head && !P.dead;
  for (const r of reins) r.visible = !!on;
  if (!on) return;
  real.head.getWorldPosition(bit); if (real.nub) { real.nub.getWorldPosition(nub); bit.lerp(nub, 0.8); }
  bit.y -= 0.08;
  const rig = P.model.userData.rig;
  [rig.L.hand, rig.R.hand].forEach((h, i) => {
    const r = reins[i];
    // the gun hand lets go of its rein while it shoots: that rein hangs loose from the saddle horn instead
    if (i === 1 && wShow) { H.model.localToWorld(hand.set(0, rig.seat ?? 1.1, 0.25)); hand.y = P.pos.y + 0.2; } else h.getWorldPosition(hand);
    r.position.copy(hand); r.lookAt(bit.x + (i ? 0.06 : -0.06), bit.y, bit.z); r.scale.set(0.018, 0.012, hand.distanceTo(bit));
  });
}

// ---------------- camera ----------------
const look = new THREE.Vector3(), tmp = new THREE.Vector3();
function updateCamera(dt) {
  const dlg = G.mode === 'dialogue' && G.dlg && G.dlg.npc;
  const height = P.mounted ? 2.75 : P.crouch ? 1.15 : 1.62;
  camTarget.set(P.pos.x, P.pos.y + (P.mounted ? height - H.model.userData.rig.seat : height), P.pos.z);
  if (P.dead) camTarget.y = P.pos.y + 0.5;
  let dist = P.mounted ? 6.8 : 4.3, sh = 0.55;
  if (P.car) { camTarget.y = P.pos.y + 1.7; dist = 7 + Math.abs(P.car.speed) * 0.07; sh = 0; }
  const rifleAim = P.weapon === 'rifle' && P.aim > 0.5;
  dist = lerp(dist, P.mounted ? 3.8 : 2.5, P.aim); sh = lerp(sh, 1.0, P.aim);
  sh *= G.shoulder || 1; // V swaps the camera to the other shoulder
  let yaw = G.camYaw, pitch = G.camPitch;
  if (dlg) { // two-shot framing for conversations
    const n = G.dlg.npc.pos, mid = tmp.copy(P.pos).add(n).multiplyScalar(0.5);
    const a = Math.atan2(n.x - P.pos.x, n.z - P.pos.z);
    yaw = a - 0.9; pitch = -0.05; dist = 3.6 + P.pos.distanceTo(n) * 0.4; sh = 0;
    camTarget.set(mid.x, P.pos.y + 1.55, mid.z);
  }
  fwd.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  right.set(-Math.cos(yaw), 0, Math.sin(yaw));
  desired.copy(camTarget).addScaledVector(fwd, -dist).addScaledVector(right, sh);
  // spring-arm collision against terrain and buildings
  const steps = 12; let ok = 1;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps; tmp.lerpVectors(camTarget, desired, t);
    if (heightAt(tmp.x, tmp.z) + 0.35 > tmp.y || colliders.some((b) => tmp.x > b.x0 - 0.2 && tmp.x < b.x1 + 0.2 && tmp.z > b.z0 - 0.2 && tmp.z < b.z1 + 0.2 && tmp.y > b.y0 && tmp.y < b.y1 + 0.5)) { ok = (i - 1) / steps; break; }
  }
  desired.lerpVectors(camTarget, desired, Math.max(ok, 0.12));
  camPos.lerp(desired, 1 - Math.exp(-(dlg ? 4 : 22) * dt));
  camera.position.copy(camPos);
  if (G.shake > 0) { G.shake -= dt; camera.position.x += (Math.random() - 0.5) * G.shake * 0.3; camera.position.y += (Math.random() - 0.5) * G.shake * 0.3; }
  look.copy(camTarget).addScaledVector(fwd, 20).addScaledVector(right, sh);
  if (dlg) look.copy(camTarget);
  camera.lookAt(look);
  const base = G.settings.fov, sprintF = (P.sprinting || H.gait >= 4 && P.mounted) ? 8 : 0;
  const fov = rifleAim ? 34 : lerp(base + sprintF, base - 12, P.aim) - (P.focusOn ? 6 : 0);
  camera.fov = damp(camera.fov, fov, 8, dt); camera.updateProjectionMatrix();
  if (G.camOverride) { camera.position.copy(G.camOverride.pos); camera.lookAt(G.camOverride.look); } // debug/photo views
}
export const isAimingRifle = () => P.weapon === 'rifle' && P.aim > 0.8;
