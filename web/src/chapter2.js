// Chapter 2 runtime: interactables, world-state sync from flags, the train set-piece, the outpost siren,
// hounds that hunt by scent (with a wind indicator), the camp (sleep / cook), and target helpers for the HUD.
import * as THREE from '../vendor/three.module.min.js';
import { G, on, emit, damp } from './util.js';
import { LOC, PROPS, heightAt, RAIL_Z, RAIL_X0, RAIL_X1 } from './world.js';
import { railY, GAP } from './world2.js';
import { ents, get, spawnAnimal, setHostile, groupCleared } from './entities.js';
import { setFlag, addItem, journal, act, startDialogue, cond } from './quests.js';
import { sfx } from './audio.js';
import { env } from './env.js';

const F = () => G.flags;
const active = (q, st) => G.quests[q]?.state === 'active' && (st == null || G.quests[q].stage === st);
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function initChapter2() {
  const add = (pos, label, use, can, r) => G.props.push({ pos, label, use, can, r });
  [0, 1, 2].forEach((i) => add(PROPS['wood' + i], 'Gather firewood', () => { setFlag('wood_' + i); act([['count', 'wood']]); sfx('thud'); G.ui.toast(`Firewood ${F().wood}/3`); syncWorld(); }, () => G.quests.q_c2_sleep && !F()['wood_' + i] && !F().camp_built));
  add(PROPS.campSite, 'Make camp', () => { setFlag('camp_built'); syncWorld(); sfx('thud'); journal('Pitched a tent at Lone Pine. First fire I have lit on Carter land in eight years.'); }, () => (F().wood || 0) >= 3 && !F().camp_built, 3);
  add(PROPS.bedroll, 'Sleep until morning', sleep, () => F().camp_built);
  add(PROPS.campCook, 'Cook venison over the fire', () => { addItem('venison', -1); addItem('cooked', 1); sfx('ui'); }, () => F().camp_built && G.inv.venison > 0);
  ['Bolt the west rail', 'Crank the support jack', 'Bolt the east rail'].forEach((l, i) => add(PROPS['repair' + i], l, () => {
    if (!groupCleared('saboteurs')) return G.ui.toast('Not with saboteurs shooting at you.', 'bad');
    setFlag('trestle_r' + i); act([['count', 'rails']]); sfx('hammer'); G.ui.toast(`Trestle repaired ${F().rails}/3`); syncWorld();
    if (F().rails >= 3) { setFlag('trestle_fixed'); G.ui.toast('The line is whole again.', 'big'); }
  }, () => active('q_c2_rail', 2) && !F()['trestle_r' + i], 3.2));
  add(PROPS.cage, 'Break the cage lock and free Tom', () => { setFlag('tom_free'); syncWorld(); G.ent.syncNow(); sfx('thud'); G.after.push(() => { const t = get('tomf'); if (t) startDialogue('tom_freed', t); }); }, () => active('q_c2_hunt', 1), 2.6);
  add(PROPS.hunterLedger, 'Search the hunters\' chest', () => { setFlag('found_hledger'); addItem('collar', 1); addItem('hledger', 1); journal('The Hunters were paid per head — 900 FC for me. "Do not damage the head."'); }, () => G.quests.q_c2_hunt && !F().found_hledger && F().tom_free);
  add(PROPS.generator, 'Cut the generator', () => { setFlag('generator_cut'); syncWorld(); sfx('click'); G.ui.toast('The floodlights die. The siren has no power now.'); }, () => G.quests.q_c2_outpost && !F().generator_cut);
  add(PROPS.ledger, "Take the Quartermaster's ledger", () => { setFlag('got_oledger'); addItem('oledger', 1); journal('The ledger: rifles, collars and drone cores all come up out of Diablo Canyon. The supplier signs with a triangle.'); }, () => G.quests.q_c2_outpost && !F().got_oledger);
  add(PROPS.depotCrate, "Pry open the supplier's crate", () => { setFlag('depot_opened'); addItem('pulse', 1); act([['money', 50]]); G.after.push(() => G.ui.showDoc('depotlog')); syncWorld(); }, () => active('q_c2_canyon', 3), 3);
  add(PROPS.wreck, 'Salvage the wrecked train', () => { setFlag('wreck_salvaged'); act([['ammo', 'rifle', 15], ['ammo', 'revolver', 18], ['money', 12]]); }, () => F().train_wrecked && !F().wreck_salvaged, 6);
  add(PROPS.wadeChest, "Search Kessler's strongbox", () => { setFlag('wade_chest'); act([['money', 25], ['ammo', 'rifle', 8]]); }, () => F().wade_decided && !F().wade_chest && !F().drycreek_allies);
  const wagonSpot = new THREE.Vector3();
  add(wagonSpot, "Search Vance's wagon", () => { setFlag('vance_told'); addItem('vnote', 1); journal("Vance is dead, but his route notes survived: the guns come up from Diablo Canyon, signed for at Outpost 3."); }, () => { const v = get('vance2'); if (v) wagonSpot.copy(v.pos); return F().vance_dead && !F().vance_told && !!v; }, 4);

  G.targets = {
    wood: () => nearest([0, 1, 2].filter((i) => !F()['wood_' + i]).map((i) => PROPS['wood' + i])),
    repair: () => nearest([0, 1, 2].filter((i) => !F()['trestle_r' + i]).map((i) => PROPS['repair' + i])) || PROPS.repair1,
    vanceWagon: () => get('vance2')?.pos || null,
  };
  G.visMod = (p) => { if (!G.quests.q_c2_outpost) return 1; const d = dist(p, LOC.outpost); if (d > 45) return 1; return F().generator_cut ? (env.night > 0.3 ? 0.5 : 0.85) : 1 + env.night * 0.25; };
  on('flag', () => emit('objective'));
  on('train', startTrain);
  windEl = document.createElement('div'); windEl.id = 'wind'; windEl.innerHTML = '<span>➜</span> Wind'; document.getElementById('hud').appendChild(windEl);
  syncWorld();
}
const nearest = (list) => { let b = null, bd = 1e9; for (const p of list) { const d = dist(p, G.player.pos); if (d < bd) { bd = d; b = p; } } return b; };

function sleep() {
  G.ui.fade(true);
  setTimeout(() => {
    const P = G.player; env.hour = env.hour > 5 && env.hour < 18 ? 20.5 : 7; P.hp = P.maxHp; P.stamina = 100; P.hunger = Math.max(10, P.hunger - 10); P.horse.stamina = 100;
    G.ui.fade(false);
    if (!F().slept) { setFlag('slept'); setTimeout(() => G.ui.subtitle('Daniel (a dream): Eli... the tower hums at night. Whatever you do — don\'t let them wake it.', 6), 900); }
    G.ui.toast(env.hour < 12 ? 'You slept until morning' : 'You rested until evening'); emit('save');
  }, 800);
}

// ---------- flags → visible world ----------
export function syncWorld() {
  const c = G.c2; if (!c) return; const f = F();
  c.camp.visible = c.campFire.visible = c.campTent.visible = !!f.camp_built;
  c.wood.forEach((w, i) => (w.visible = !f['wood_' + i] && !f.camp_built));
  c.gapParts.forEach((g, i) => (g.visible = !!f['trestle_r' + i] && !f.train_wrecked));
  c.brokenRails.visible = !f.trestle_fixed; c.jack.visible = !!f.trestle_r1;
  c.wreck.visible = !!f.train_wrecked; if (!train.run) c.train.visible = false;
  c.cageDoor.rotation.y = f.tom_free ? 1.8 : 0; c.cageDoor.position.x = f.tom_free ? 0.6 : 0;
  c.depotCrate.rotation.z = f.depot_opened ? 0.25 : 0;
}

// ---------- the train ----------
const train = { run: false, x: 0, fall: 0, t: 0 };
function startTrain() { train.run = true; train.x = RAIL_X0 + 12; train.fall = 0; G.c2.train.visible = true; sfx('trainwhistle', new THREE.Vector3(train.x, 0, RAIL_Z)); }
function updateTrain(dt) {
  if (!train.run) return;
  const g = G.c2.train, u = g.userData;
  if (train.fall > 0) { // derailed: pitch off the deck into the wash
    train.fall += dt; const k = Math.min(1, train.fall / 1.8);
    g.position.y -= dt * 9 * k; g.rotation.z = -k * 0.9; g.rotation.y = k * 0.6; g.position.z = RAIL_Z + k * 4;
    if (train.fall > 2.2) { train.run = false; g.visible = false; setFlag('train_wrecked'); setFlag('train_passed'); syncWorld(); journal('The Fort Ashby train went into the wash at Coyote Trestle. Willow Flats goes hungry this spring.'); }
    return;
  }
  train.x += 14 * dt; train.t += dt;
  g.position.set(train.x, railY(train.x), RAIL_Z); g.rotation.set(0, 0, 0);
  u.cars.forEach((c) => { c.position.y = railY(train.x + c.position.x) - railY(train.x); });
  for (const w of u.wheels) w.rotation.y += dt * 14;
  u.smoke.forEach((s, i) => { s.t += dt * 0.9; if (s.t > 1) s.t -= 1; s.m.visible = true; s.m.position.set(2.5 - s.t * 9, 4 + s.t * 5, Math.sin(i * 7) * s.t); s.m.scale.setScalar(0.6 + s.t * 2.2); s.m.material.opacity = 0.5 * (1 - s.t); });
  if ((train.chug = (train.chug || 0) - dt) <= 0) { train.chug = 0.32; sfx('chug', g.position); }
  if (!F().trestle_fixed && train.x + 3.6 > GAP.x0) { train.fall = 0.01; sfx('crash', g.position); G.shake = 0.8; G.ui.toast('The train hits the gap!', 'big'); return; }
  if (train.x > RAIL_X1 - 2) { train.run = false; g.visible = false; setFlag('train_saved'); setFlag('train_passed'); journal('The Fort Ashby train crossed Coyote Trestle. Flour, seed and medicine for Willow Flats.'); G.ui.toast('The train made it across.', 'big'); }
}

// ---------- per-frame ----------
let windEl, sirenT = 0, alarmT = 0, smell = 0;
export function updateChapter2(dt) {
  const f = F(), P = G.player;
  if (G.mode === 'play' && G.quests.q_c2_sleep?.state === 'active' && !f.ch2_intro && !G.dlg && G.menuKind !== 'chapter') { f.ch2_intro = true; G.ui.banner('Chapter 2 — Survival', 'No ranch, no brother, fifteen credits to your name. Start with a fire.'); }
  updateTrain(dt);
  if (G.c2) {
    const night = env.night, lit = !f.generator_cut && G.player && dist(P.pos, LOC.outpost) < 260;
    for (const fl of G.c2.floods) { fl.pl.intensity = lit ? night * 10 : 0; fl.lm.material.color.setHex(f.generator_cut ? 0x333333 : 0xfff4d0); }
  }
  // the siren: any guard in combat while the generator runs calls in riders from the road
  if (G.quests.q_c2_outpost?.state === 'active') {
    const fight = ents.some((e) => e.group === 'outpost' && e.alive && !e.ko && e.state === 'combat');
    if (fight && !f.outpost_alarm && !f.generator_cut) { setFlag('outpost_alarm'); alarmT = 14; G.ui.toast('The siren is wailing — riders will come!', 'bad'); }
    if (f.outpost_alarm && !f.outpost_reinf) { alarmT -= dt; if (alarmT <= 0) { setFlag('outpost_reinf'); G.ent.syncNow(); G.ui.toast('Blackwell riders at the gate!', 'bad'); } }
    if (f.outpost_alarm && !f.generator_cut && (sirenT -= dt) <= 0) { sirenT = 2.6; sfx('siren', LOC.outpost && new THREE.Vector3(LOC.outpost.x, 0, LOC.outpost.z)); }
  }
  // the hunters' hounds track by scent: stay downwind
  const huntOn = active('q_c2_hunt', 1) || active('q_c2_hunt', 2);
  if (G.quests.q_c2_hunt?.state === 'active' && !ents.some((e) => e.group === 'hounds')) {
    const h = LOC.hunters; for (let i = 0; i < 3; i++) { const w = spawnAnimal('wolf', h.x - 6 + i * 6, h.z - 10 + i * 3, 'hounds'); w.tame = true; w.model.userData.rig && collar(w); }
  }
  G.wind = (G.wind ?? 1.2) + Math.sin(G.time * 0.013) * dt * 0.03;
  windEl.style.display = huntOn && G.mode === 'play' ? 'block' : 'none';
  if (huntOn) {
    windEl.firstChild.style.transform = `rotate(${(-(G.wind - G.camYaw) * 180) / Math.PI - 90}deg)`;
    const wx = Math.sin(G.wind), wz = Math.cos(G.wind); let sniff = false;
    for (const e of ents) {
      if (e.group !== 'hounds' || !e.alive || !e.tame) continue;
      const dx = e.pos.x - P.pos.x, dz = e.pos.z - P.pos.z, d = Math.hypot(dx, dz);
      if (d < 7 || (d < 30 && (dx * wx + dz * wz) / d > 0.5)) sniff = true;
    }
    smell = sniff ? smell + dt : Math.max(0, smell - dt * 0.5);
    if (sniff && smell > 0.2) G.ui.hint('The hounds have caught your scent — move!');
    if (smell > 1.6) { for (const e of ents) if (e.group === 'hounds' && e.alive) { e.tame = false; e.state = 'attack'; } setHostile('hunters'); sfx('howl', P.pos); smell = 0; }
  }
  if (G.quests.q_c2_hunt?.state === 'active' && !f.tom_free && !f.hunt_alarm && ents.some((e) => e.group === 'hunters' && e.alive && e.state === 'combat')) {
    setFlag('hunt_alarm'); setFlag('tom_wounded'); G.ui.toast('A hunter fires into the cage — Tom is hit!', 'bad');
  }
  if (f.tom_free && !f.tom_safe) { const t = get('tomf'); if (t && dist(t.pos, LOC.hunters) > 150) { setFlag('tom_safe'); startDialogue('tom_safe', t); G.ent.syncNow(); } }
  if (G.c2?.millBlade) G.c2.millBlade.rotation.x += dt * 6;
}
function collar(w) { const m = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.03, 5, 12), new THREE.MeshBasicMaterial({ color: 0x6ff0a0 })); m.rotation.x = Math.PI / 2; m.position.set(0, 0.28, 0); w.model.userData.rig.neck.add(m); }

// chapter summary for the end-of-chapter screen
export function chapter2Summary() {
  const f = F(), p = [];
  p.push(f.drycreek_allies ? "Turned Wade Kessler's gang into Willow Flats' guards." : f.wade_dead ? 'Wade Kessler died at Dry Creek.' : 'Ran Wade Kessler out of the valley.');
  p.push(f.bram_spotted ? 'Bram spotted you on the trail.' : 'Tailed Bram all the way to Dry Creek unseen.');
  p.push(f.train_saved ? 'Saved the Fort Ashby supply train.' : 'The supply train went into the wash at Coyote Trestle.');
  p.push(f.tom_wounded ? 'Freed Tom Hayes — but he was shot in the cage.' : 'Freed Tom Hayes without a scratch.');
  p.push(f.vance_dead ? 'Vance Lowry died on the road; his notes survived.' : 'Got Vance Lowry safely to the ranch road.');
  p.push(f.generator_cut ? 'Cut the outpost generator and slipped in under the dark.' : f.outpost_alarm ? 'Set off the outpost siren and fought through its riders.' : 'Took the ledger without a shot fired.');
  p.push(f.courier_caught ? 'Brought the courier down before the depot.' : 'The courier warned the depot.');
  return { title: 'Survival', tagline: 'Every gang on the frontier — and Blackwell itself — is armed by a supplier who signs with a triangle. Blackwell is only a customer.', picks: p };
}
