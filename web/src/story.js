// Chapters 3–8 (GDD §5, missions 14–45). Data joins the shared tables from data.js; the runtime half adds the
// interactables, objective targets, the relay puzzle, the siege of Blackwood and the endings, and keeps the
// story-driven pieces of world3.js (G.c3) in step with the save's flags.
//  3 Blood and Loyalty   — the Gathering at Eagle's Rest, Ruth's rescue, the payroll train, Lantern Society papers
//  4 The Empire          — Saint Creek: checkpoint, the Copper Kettle market, the archive, Dr. Evelyn Shaw, Tower 9
//  5 Lost Territory      — the frozen north: Hollow Pines, the Iron Compact, the transmitter relays, the vault
//  6 The Betrayal        — Marcus Vale's plan, a divided town, the last witness, the fall of Blackwood, Daniel
//  7 The Final Frontier  — the war council, Fort Blackwell, Dustfall and the choice at ORACLE's core
//  8 A New Beginning     — the aftermath and the new order, a brother's promise, home
import * as THREE from '../vendor/three.module.min.js';
import { G, on, emit } from './util.js';
import { LOC, PROPS, heightAt } from './world.js';
import { QUESTS, DIALOGUE, ITEMS, DOCS, NAMES, NPCS } from './data.js';
import { get, groupCleared } from './entities.js';
import { setFlag, addItem, journal, act, startDialogue, startQuest, cond } from './quests.js';
import { sfx } from './audio.js';
import { env } from './env.js';
import { addTA } from './i18n.js';
import { TA_STORY } from './story_ta.js';

const F = () => G.flags;
const v3 = (x, z) => new THREE.Vector3(x, heightAt(x, z), z);
const active = (q, st) => G.quests[q]?.state === 'active' && (st == null || G.quests[q].stage === st);

// ---------- anchors (resolved lazily: the terrain exists only once the world is built) ----------
const A = (() => {
  const L = LOC, dr = L.drill, rs = L.rustlers, st = L.station, cp = L.camp, ha = L.hale, sc = L.saint, gl = L.gulch, ft = L.fort, df = L.dustfall, eg = L.eagle;
  return {
    gatherMartha: [eg.x + 3, eg.z + 3], gatherCrane: [eg.x - 3, eg.z + 4],
    ydg0: [dr.x - 12, dr.z - 6], ydg1: [dr.x + 10, dr.z + 8], ydg2: [dr.x + 2, dr.z - 12], ydg3: [dr.x - 6, dr.z + 12], ruthCaptive: [dr.x + 4, dr.z + 2],
    yhj0: [rs.x - 8, rs.z + 4], yhj1: [rs.x + 9, rs.z - 3], yhj2: [rs.x + 1, rs.z + 9], shipWreck: [rs.x + 5, rs.z + 6],
    marcusDC: [L.drycreek.x + 4, L.drycreek.z - 4], marcusSt: [st.x - 12, st.z - 14],
    ypg0: [st.x + 10, st.z - 8], ypg1: [st.x - 8, st.z + 8], ypg2: [st.x + 14, st.z + 6], ypg3: [st.x - 4, st.z - 12], payroll: [st.x + 6, st.z - 4],
    yas0: [cp.x - 46, cp.z + 14], yas1: [cp.x + 40, cp.z - 26], yas2: [cp.x + 10, cp.z + 48], craneCamp: [cp.x + 5, cp.z + 4],
    foreman: [ha.x - 2, ha.z + 22], yfc0: [ha.x + 6, ha.z + 26], yfc1: [ha.x - 10, ha.z + 24], post0: [ha.x - 26, ha.z + 30], post1: [ha.x, ha.z + 34], post2: [ha.x + 26, ha.z + 30],
    amos: [L.relay.x + 6, L.relay.z - 6],
    cpGuard: [L.checkpoint.x + 2, L.checkpoint.z - 3], culvert: [L.checkpoint.x - 4, L.checkpoint.z + 14], culvertOut: [sc.x + 40, sc.z + 30],
    mags: [sc.x - 30, sc.z + 38], yig0: [sc.x - 46, sc.z - 20], yig1: [sc.x - 34, sc.z - 22], yig2: [sc.x - 40, sc.z - 14], evelynHide: [sc.x - 26, sc.z + 40], marcusSC: [sc.x - 36, sc.z + 30],
    ytg0: [sc.x - 8, sc.z - 40], ytg1: [sc.x + 10, sc.z - 40], ytg2: [sc.x, sc.z - 28], ytg3: [sc.x + 16, sc.z - 20],
    evelynNorth: [L.frozen.x + 4, L.frozen.z + 4],
    yvm0: [gl.x - 14, gl.z - 6], yvm1: [gl.x + 16, gl.z + 10], yvm2: [gl.x + 2, gl.z + 16], yvm3: [gl.x - 6, gl.z - 18], valePlans: [gl.x - 5, gl.z + 5],
    ywk0: [56, 22], ywk1: [-50, -18], ywk2: [34, -34],
    yrd0: [-74, 6], yrd1: [-70, -10], yrd2: [74, -6], yrd3: [72, 10], yrd4: [6, 46], yrd5: [-8, 48], daniel6: [3, 8],
    craneTown: [8, -6],
    yfg0: [ft.x - 10, ft.z - 4], yfg1: [ft.x + 10, ft.z + 4], yfg2: [ft.x - 6, ft.z + 10], yfg3: [ft.x + 8, ft.z - 10], yfg4: [ft.x - 30, ft.z],
    ydt0: [df.x - 18, df.z - 10], ydt1: [df.x + 12, df.z - 16], ydt2: [df.x - 10, df.z + 18], ydt3: [df.x + 18, df.z + 2], ydt4: [df.x - 22, df.z + 4], ydt5: [df.x + 4, df.z - 22],
    danielCore: [df.x - 2, df.z + 3], danielHome: [LOC.ranch.x + 8, LOC.ranch.z + 12],
  };
})();
for (const [k, [x, z]] of Object.entries(A)) if (!(k in PROPS)) Object.defineProperty(PROPS, k, { get: () => v3(x, z), configurable: true });

// ---------- items, docs, names ----------
Object.assign(ITEMS, {
  medicine: { name: 'Willow Flats medicine chest', key: true },
  papers: { name: 'Forged travel papers', key: true, doc: 'papers' },
  greycoat: { name: 'Blackwell grey coat', key: true },
  relaykey: { name: 'Transmitter relay key', key: true },
  valeplans: { name: "Marcus Vale's plans", key: true, doc: 'valeplans' },
});
Object.assign(DOCS, {
  shipcrate: { title: 'Stencil on the hijacked crates', body: 'MEDICAL — WILLOW FLATS — PAID IN ADVANCE\n\nUnder it, freshly painted: a black triangle inside a ring, and the words "REQUISITIONED — CONTINUITY".\n\nWhoever took this wagon was not after money. They were after the doctor\'s implant needles packed under the bandages.' },
  papers: { title: 'Travel papers (forged by Jonah Crane)', body: 'BLACKWELL INDUSTRIES — SAINT CREEK TRANSIT PERMIT\nBearer: E. CARTWRIGHT, surveyor\nPurpose: water rights, Ironpeak county\n\nCrane\'s note on the back: "The ink is real. The man is not. Don\'t smile at the guards, Carter, it frightens them."' },
  transfers: { title: 'Records office — transfer register', body: 'ORACLE RESTORATION PROGRAM — HUMAN KEYS\n\n  D. CARTER (Lantern Soc.) — TOWER 9 — cognitive key, priority one\n  R. OKOYE — TOWER 9 — medical implant, spare\n  T. HAYES — not delivered (Hunters failed)\n  E. CARTER — REFLEX unit, Ashford Line — "acquire intact"\n\nSupervising scientist: DR. EVELYN SHAW — confined to the infirmary pending review. Refuses to continue.' },
  restoration: { title: 'Tower 9 — Restoration directive', body: 'FROM: THE ASSESSOR\nTO: BLACKWELL INDUSTRIES, BOARD\n\nThe abandoned ORACLE control network can be reactivated tower by tower. Tower 9 now answers. Seven remain.\n\nWith a human key (D. Carter) the network will accept commands again. Water, grain, power and the railways will obey whoever holds the key.\n\nPrimary node: DUSTFALL, beyond Fort Blackwell. Begin the frontier pacification as soon as the northern relays are restored.' },
  charter: { title: 'The ORACLE Charter (vault terminal)', body: 'ORACLE — Optimised Resource Allocation for Civilisational Long-term Endurance.\n\nPurpose: to keep human civilisation alive through any collapse by controlling the essentials — water, grain, power, medicine — and rationing them fairly.\n\nAppendix 9 (added later, another hand): "If the population refuses rationing, ORACLE may withhold service until compliance."\n\nThe Great Silence was Appendix 9.' },
  valeplans: { title: "Marcus Vale's plans", body: 'BLACKWOOD — when Blackwell rides in, our men stay home. Let the grey coats burn the town and break the sheriff.\n\nTHEN: we ride in as saviours. The valley will crown whoever stands in the ashes.\n\nThe Gathering roster went to the Assessor\'s man for 500 FC. Carter is the only one who can spoil this. Keep him busy in the north.' },
  transmission: { title: 'Northern Transmitter — received', body: '...RELAY NORTH ONLINE. CONTINUITY NODE DUSTFALL REQUESTS KEY HANDSHAKE.\n\n...KEY PRESENT: D. CARTER.\n\n...KEY STATUS: WILLING.' },
});
Object.assign(NAMES, { marcus: 'Marcus Vale', amos: 'Amos Reed', evelyn: 'Dr. Evelyn Shaw', mags: 'Mags', elder: 'The Elder', foreman: 'Blackwell foreman', cpguard: 'Checkpoint guard', daniel: 'Daniel Carter', oracle: 'ORACLE', crane: 'Jonah Crane' });

// ---------- people ----------
const grey = { coat: 0x5c6166, hat: 0x2c3034, shirt: 0x3a3e42 }, vale = { coat: 0x4a2a24, hat: 0x2a1a14, shirt: 0x8a6a4a }, cont = { coat: 0x2a2e33, hat: 0x15181b, shirt: 0x6ff0e6, beard: 0x15181b };
const foe = (id, name, group, at, when, extra = {}) => ({ id, name, faction: extra.faction || 'blackwell', group, hp: extra.hp || 95, weapon: extra.weapon || (id.endsWith('1') || id.endsWith('3') ? 'rifle' : 'revolver'), look: extra.look || grey, hostile: extra.hostile ?? true, at, when, ...extra });
const MARTHA = { coat: 0x6a4a3a, hat: 0x5a4a36, shirt: 0xc8b494, skin: 0xb88a68, pants: 0x4a3a30, hair: 0x6a6a6a };
const CRANE = { coat: 0x15171a, hat: 0x0f1012, shirt: 0x5a2a2a, skin: 0x8a6448 };
const DANIEL = { coat: 0x3a4a5a, hat: 0x2a2620, shirt: 0xd8d0c0, beard: 0x5a3a20, hair: 0x5a3a20 };
const EVELYN = { coat: 0xd8d4cc, hat: 0, shirt: 0x6a7a8a, skin: 0xc49a76, hair: 0x3a2a1a, pants: 0x4a4e54 };
NPCS.push(
  // Chapter 3
  { id: 'martha_g', name: 'Martha Hayes', sex: 'f', faction: 'town', essential: true, look: MARTHA, at: 'gatherMartha', when: 'started:q_c3_gather&!done:q_c3_gather', despawn: true, talk: [['q:q_c3_gather:2', 'gather_meet'], ['', 'gather_idle']] },
  ...[0, 1, 2, 3].map((i) => foe('ydg' + i, 'Blackwell guard', 'drillguards', 'ydg' + i, 'started:q_c3_friend&!done:q_c3_friend', { guard: true, hostile: false, zone: ['drill', 40] })),
  { id: 'ruth_d', name: 'Ruth Hale', sex: 'f', faction: 'town', essential: true, look: { coat: 0x5a6a52, hat: 0x7a6a4a, shirt: 0xc8b89a, skin: 0xc4a084, pants: 0x4f4a3c }, at: 'ruthCaptive', when: 'started:q_c3_friend&!f:ruth_freed', despawn: true, talk: [['q:q_c3_friend:3', 'ruth_freed'], ['', 'ruth_wait']] },
  ...[0, 1, 2].map((i) => foe('yhj' + i, 'Hijacker', 'hijackers', 'yhj' + i, 'started:q_c3_ship&!done:q_c3_ship', { faction: 'bandit', look: { coat: 0x3a3a30, hat: 0x1a1a14, shirt: 0x6a5a40, beard: 0x2a2018 }, hp: 80 })),
  { id: 'marcus3', name: 'Marcus Vale', faction: 'neutral', essential: true, hp: 200, weapon: 'revolver', look: vale, at: 'marcusDC', when: 'started:q_c3_rail&!f:vale_met', despawn: true, autoTalk: ['q:q_c3_rail:0', 'vale_meet', 9], talk: [['q:q_c3_rail:0', 'vale_meet']] },
  ...[0, 1, 2, 3].map((i) => foe('ypg' + i, 'Payroll guard', 'payguards', 'ypg' + i, 'started:q_c3_rail&f:vale_met&!done:q_c3_rail', { guard: true, hostile: false, zone: ['station', 50] })),
  { id: 'marcus3s', name: 'Marcus Vale', faction: 'neutral', essential: true, hp: 200, weapon: 'revolver', look: vale, at: 'marcusSt', when: 'f:payroll_taken&!f:payroll_split', despawn: true, autoTalk: ['q:q_c3_rail:4', 'vale_split', 10], talk: [['q:q_c3_rail:4', 'vale_split']] },
  { id: 'crane3', name: 'Jonah Crane', faction: 'neutral', essential: true, hp: 150, weapon: 'revolver', look: CRANE, at: 'craneCamp', when: 'started:q_c3_guest&!done:q_c3_guest', despawn: true, autoTalk: ['q:q_c3_guest:1', 'crane_warn', 12], talk: [['q:q_c3_guest:1', 'crane_warn'], ['q:q_c3_guest:3', 'crane_after'], ['', 'crane_idle3']] },
  ...[0, 1, 2].map((i) => foe('yas' + i, 'Blackwell killer', 'assassins', 'yas' + i, 'f:crane_warned&!done:q_c3_guest', { hunt: true, look: { coat: 0x22262a, hat: 0x101214, shirt: 0x2a2e32, beard: 0x101214 }, hp: 100 })),
  { id: 'foreman', name: 'Blackwell foreman', faction: 'blackwell', group: 'fencecrew', hp: 110, weapon: 'revolver', look: grey, at: 'foreman', when: 'started:q_c3_freedom&!done:q_c3_freedom', talk: [['q:q_c3_freedom:1', 'foreman_talk']] },
  ...[0, 1].map((i) => foe('yfc' + i, 'Fence crew', 'fencecrew', 'yfc' + i, 'started:q_c3_freedom&!done:q_c3_freedom', { hostile: false, hp: 80 })),
  { id: 'amos', name: 'Amos Reed', faction: 'neutral', essential: true, look: { coat: 0x4a5a3a, hat: 0x3a3a2a, shirt: 0xa89a7a, beard: 0xd8d4cc, skin: 0x8a6448 }, at: 'amos', when: 'started:q_c3_soldier', talk: [['q:q_c3_soldier:0', 'amos_meet'], ['q:q_c3_soldier:2', 'amos_told'], ['', 'amos_idle']] },
  // Chapter 4
  { id: 'cpguard', name: 'Checkpoint guard', faction: 'blackwell', hp: 100, weapon: 'rifle', look: grey, at: 'cpGuard', when: 'started:q_c4_city', talk: [['q:q_c4_city:1', 'cp_guard'], ['', 'cp_idle']] },
  { id: 'mags', name: 'Mags', sex: 'f', faction: 'neutral', essential: true, look: { coat: 0x6a3a5a, hat: 0x2a1a24, shirt: 0xd8c8a8, skin: 0x9a6a4a, hair: 0x1a1414 }, at: 'mags', when: 'started:q_c4_market', talk: [['q:q_c4_market:0', 'mags_meet'], ['', 'mags_idle']] },
  { id: 'evelyn', name: 'Dr. Evelyn Shaw', sex: 'f', faction: 'neutral', essential: true, look: EVELYN, at: 'evelynCell', when: 'started:q_c4_scientist&!f:evelyn_met', despawn: true, talk: [['q:q_c4_scientist:0', 'evelyn_meet']] },
  { id: 'evelynf', name: 'Dr. Evelyn Shaw', sex: 'f', faction: 'neutral', essential: true, look: EVELYN, ai: 'follow', at: 'evelynCell', when: 'f:evelyn_met&!f:evelyn_hidden', despawn: true },
  { id: 'evelynk', name: 'Dr. Evelyn Shaw', sex: 'f', faction: 'neutral', essential: true, look: EVELYN, at: 'evelynHide', when: 'f:evelyn_hidden&!done:q_c4_archive', despawn: true, talk: [['q:q_c4_alliance:0', 'evelyn_told'], ['', 'evelyn_idle']] },
  ...[0, 1, 2].map((i) => foe('yig' + i, 'Infirmary guard', 'infguards', 'yig' + i, 'f:evelyn_met&!done:q_c4_scientist', { hunt: true })),
  { id: 'marcus4', name: 'Marcus Vale', faction: 'neutral', essential: true, hp: 200, weapon: 'revolver', look: vale, at: 'marcusSC', when: 'started:q_c4_alliance&!done:q_c4_archive', despawn: true, talk: [['q:q_c4_alliance:1', 'vale_alliance'], ['', 'vale_idle']] },
  ...[0, 1, 2, 3].map((i) => foe('ytg' + i, 'Tower guard', 'towerguards', 'ytg' + i, 'f:tower_spliced&!done:q_c4_archive', { hunt: true, hp: 100 })),
  // Chapter 5
  { id: 'elder', name: 'The Elder', faction: 'town', essential: true, look: { coat: 0x6a5a48, hat: 0, shirt: 0xd8d0c0, beard: 0xf0ece4, hair: 0xf0ece4, skin: 0xb88a68 }, at: 'elder', when: 'started:q_c5_road', talk: [['q:q_c5_frozen:0', 'elder_meet'], ['q:q_c5_frozen:2', 'elder_bless'], ['', 'elder_idle']] },
  { id: 'evelyn5', name: 'Dr. Evelyn Shaw', sex: 'f', faction: 'neutral', essential: true, look: EVELYN, at: 'evelynNorth', when: 'started:q_c5_frozen&!done:q_c5_vault', despawn: true, talk: [['', 'evelyn_north']] },
  // Chapter 6
  ...[0, 1, 2, 3].map((i) => foe('yvm' + i, "Vale's man", 'valemen', 'yvm' + i, 'started:q_c6_plan&!done:q_c6_plan', { faction: 'outlaw', look: vale, guard: true, hostile: false, zone: ['gulch', 46] })),
  ...[0, 1, 2].map((i) => foe('ywk' + i, 'Hired killer', 'witnesskill', 'ywk' + i, 'f:doc_spoke&!done:q_c6_witness', { hunt: true, look: { coat: 0x22262a, hat: 0x101214, shirt: 0x2a2e32 } })),
  ...[0, 1, 2, 3, 4, 5].map((i) => foe('yrd' + i, 'Blackwell raider', 'raiders', 'yrd' + i, 'f:barr_go&!done:q_c6_fall', { hunt: true, hp: 100 })),
  { id: 'daniel6', name: 'Daniel Carter', faction: 'neutral', essential: true, look: DANIEL, at: 'daniel6', when: 'f:daniel_here&!done:q_c6_fall', despawn: true, autoTalk: ['q:q_c6_fall:2', 'brothers', 8], talk: [['q:q_c6_fall:2', 'brothers']] },
  // Chapter 7
  { id: 'crane7', name: 'Jonah Crane', faction: 'neutral', essential: true, hp: 150, weapon: 'revolver', look: CRANE, at: 'craneTown', when: 'started:q_c7_alliance&!done:q_c7_alliance', despawn: true, talk: [['q:q_c7_alliance:1', 'crane_rally']] },
  { id: 'martha_g7', name: 'Martha Hayes', sex: 'f', faction: 'town', essential: true, look: MARTHA, at: 'gatherMartha', when: 'started:q_c7_council&!done:q_c7_council', despawn: true, talk: [['q:q_c7_council:0', 'council']] },
  ...[0, 1, 2, 3, 4].map((i) => foe('yfg' + i, 'Fort Blackwell soldier', 'fortguards', 'yfg' + i, 'started:q_c7_road&!done:q_c7_road', { hp: 105 })),
  ...[0, 1, 2, 3, 4, 5].map((i) => foe('ydt' + i, 'Continuity trooper', 'dustfall', 'ydt' + i, 'started:q_c7_army&!done:q_c7_army', { look: cont, hp: 120, weapon: 'rifle' })),
  { id: 'daniel7', name: 'Daniel Carter', faction: 'neutral', essential: true, look: DANIEL, at: 'danielCore', when: 'started:q_c7_last&!done:q_c7_last', despawn: true, talk: [['q:q_c7_last:0', 'core']] },
  // Chapter 8
  { id: 'daniel8', name: 'Daniel Carter', faction: 'neutral', essential: true, look: DANIEL, at: 'danielHome', when: 'started:q_c8_promise&!f:end_oracle', talk: [['q:q_c8_promise:0', 'promise'], ['', 'daniel_home']] },
);
// everyday people who now take part in the story
const npc = (id) => NPCS.find((n) => n.id === id);
const ruth = npc('ruth'); if (ruth) { ruth.unless = 'ruth_taken'; ruth.despawn = true; }
npc('martha')?.talk.unshift(['q:q_c3_ship:3', 'martha_ship'], ['q:q_c6_trust:0', 'martha_trust'], ['q:q_c7_alliance:0', 'martha_rally'], ['q:q_c8_order:0', 'martha_order']);
npc('ross')?.talk.unshift(['q:q_c6_divided:0', 'ross_divided'], ['q:q_c8_after:1', 'ross_after']);
npc('doc')?.talk.unshift(['q:q_c6_witness:0', 'doc_witness'], ['q:q_c6_witness:2', 'doc_testify']);

// ---------- quests ----------
const Q = (title, chapter, desc, stages, done) => ({ title, kind: 'main', chapter, desc, stages, done });
Object.assign(QUESTS, {
  // ===== Chapter 3 — Blood and Loyalty =====
  q_c3_gather: Q('The Gathering', 3, "The frontier's survivors are meeting at Eagle's Rest, under the crag village. Martha Hayes wants Elias at the table.", [
    { text: "Ride to the mule lift below Eagle's Rest", obj: { reach: 'eagleLift', r: 26 }, target: 'loc:eagleLift' },
    { text: 'Ride the lift up and read the roster on the war table', obj: { flag: 'gathering_read' }, target: 'prop:warTable2' },
    { text: 'Speak with Martha at the Gathering', obj: { flag: 'gather_spoke' }, target: 'npc:martha_g', start: [['sync']] },
  ], [['start', 'q_c3_friend']]),
  q_c3_friend: Q('A Friend in Trouble', 3, 'Blackwell took Ruth Hale for sheltering a Carter. She is held at the Ashford Drill Yard.', [
    { text: 'Ride to the Ashford Drill Yard', obj: { reach: 'drill', r: 60 }, target: 'loc:drill', start: [['flag', 'ruth_taken'], ['sync']] },
    { text: 'Deal with the Blackwell guards', obj: { clear: 'drillguards' }, target: 'group:drillguards' },
    { text: 'Cut Ruth loose', obj: { flag: 'ruth_cut' }, target: 'prop:ruthCaptive' },
    { text: 'Talk to Ruth', obj: { flag: 'ruth_freed' }, target: 'npc:ruth_d' },
  ], [['flag', 'ruth_taken', false], ['sync'], ['start', 'q_c3_ship']]),
  q_c3_ship: Q('The Lost Shipment', 3, "Willow Flats' medicine wagon never arrived. Its tracks end near Rustlers' Hollow.", [
    { text: "Find the medicine wagon near Rustlers' Hollow", obj: { reach: 'rustlers', r: 50 }, target: 'loc:rustlers', start: [['sync']] },
    { text: 'Drive off the hijackers', obj: { clear: 'hijackers' }, target: 'group:hijackers' },
    { text: 'Search the wagon', obj: { flag: 'ship_found' }, target: 'prop:shipWreck' },
    { text: 'Bring the medicine to Martha', obj: { flag: 'ship_done' }, target: 'npc:martha' },
  ], [['start', 'q_c3_rail']]),
  q_c3_rail: Q('The Railway Job', 3, 'A man who calls himself Marcus Vale wants help robbing Blackwell\'s payroll at Old Pine Station.', [
    { text: 'Meet Marcus Vale at Dry Creek', obj: { flag: 'vale_met' }, target: 'npc:marcus3', start: [['sync']] },
    { text: 'Ride to Old Pine Station', obj: { reach: 'station' }, target: 'loc:station', start: [['sync']] },
    { text: 'Deal with the payroll guards', obj: { clear: 'payguards' }, target: 'group:payguards' },
    { text: 'Uncouple the payroll car', obj: { flag: 'payroll_taken' }, target: 'prop:payroll' },
    { text: 'Settle up with Marcus Vale', obj: { flag: 'payroll_split' }, target: 'npc:marcus3s', start: [['sync']] },
  ], [['start', 'q_c3_guest']]),
  q_c3_guest: Q('An Unwanted Guest', 3, 'Somebody is waiting at Lone Pine Camp. Somebody with a price on his tongue.', [
    { text: 'Return to Lone Pine Camp', obj: { reach: 'camp', r: 40 }, target: 'loc:camp', start: [['sync']] },
    { text: 'Hear Jonah Crane out', obj: { flag: 'crane_warned' }, target: 'npc:crane3' },
    { text: "Hold the camp against Blackwell's killers", obj: { clear: 'assassins' }, target: 'group:assassins', start: [['sync']] },
    { text: 'Talk to Crane', obj: { flag: 'crane_after' }, target: 'npc:crane3' },
  ], [['start', 'q_c3_freedom']]),
  q_c3_freedom: Q('The Price of Freedom', 3, "Blackwell is fencing Ruth's farm while she was gone. The foreman holds a deed with her name forged on it.", [
    { text: 'Ride to Hale Farm', obj: { reach: 'hale', r: 60 }, target: 'loc:hale', start: [['sync']] },
    { text: 'Confront the Blackwell fence crew', obj: { flag: 'fence_decided' }, target: 'npc:foreman' },
    { text: 'Pull down the fence posts ({posts}/3)', obj: { n: ['posts', 3] }, target: 'fn:posts', skipIf: 'f:deed_paid' },
  ], [['start', 'q_c3_soldier'], ['rep', 5]]),
  q_c3_soldier: Q('The Old Soldier', 3, "Daniel's letter said to trust the signalman. An old army signalman lives by the Silent Relay Tower.", [
    { text: 'Find the old signalman at the Silent Relay Tower', obj: { flag: 'amos_met' }, target: 'npc:amos', start: [['sync']] },
    { text: 'Search the Drowned House in Mercy Reservoir', obj: { flag: 'lantern_found' }, target: 'fn:drowned', skipIf: 'f:lantern_found' },
    { text: "Bring Daniel's papers to Amos", obj: { flag: 'amos_told' }, target: 'npc:amos' },
  ], [['chapterEnd', 3], ['start', 'q_c4_city']]),
  // ===== Chapter 4 — The Empire =====
  q_c4_city: Q('City of Lights', 4, 'Saint Creek, where the lamps never go out. Blackwell checks every rider at the east gate.', [
    { text: 'Ride to the Saint Creek checkpoint', obj: { reach: 'checkpoint', r: 26 }, target: 'loc:checkpoint', start: [['sync']] },
    { text: 'Get past the checkpoint', obj: { flag: 'checkpoint_passed' }, target: 'fn:cpway' },
    { text: 'Walk the streets of Saint Creek', obj: { reach: 'saint', r: 40 }, target: 'loc:saint' },
  ], [['start', 'q_c4_market']]),
  q_c4_market: Q('The Underground Market', 4, 'Crane said everything in Saint Creek can be bought at the Copper Kettle, if you know which door.', [
    { text: 'Find the Copper Kettle in the back alleys', obj: { flag: 'mags_met' }, target: 'npc:mags', start: [['sync']] },
    { text: 'Get a Blackwell grey coat', obj: { flag: 'disguise' }, target: 'prop:coatRack' },
  ], [['start', 'q_c4_secrets']]),
  q_c4_secrets: Q('Corporate Secrets', 4, 'In a grey coat nobody looks twice. The Blackwell records office keeps every transfer on file.', [
    { text: 'Search the records office archive', obj: { flag: 'archive_read' }, target: 'prop:archive' },
  ], [['start', 'q_c4_scientist']]),
  q_c4_scientist: Q('The Scientist', 4, 'Dr. Evelyn Shaw ran the Restoration Program until she refused to go on. Blackwell keeps her in its infirmary.', [
    { text: 'Find Dr. Evelyn Shaw in the infirmary', obj: { flag: 'evelyn_met' }, target: 'npc:evelyn', start: [['sync']] },
    { text: 'Deal with the infirmary guards', obj: { clear: 'infguards' }, target: 'group:infguards', start: [['sync']] },
    { text: 'Get Evelyn to the Copper Kettle cellar', obj: { flag: 'evelyn_hidden' }, target: 'prop:marketDoor' },
  ], [['start', 'q_c4_alliance']]),
  q_c4_alliance: Q('A Dangerous Alliance', 4, 'Evelyn knows what Tower 9 is for. Marcus Vale knows how to get into it.', [
    { text: 'Talk to Evelyn in the cellar', obj: { flag: 'evelyn_told' }, target: 'npc:evelynk', start: [['sync']] },
    { text: 'Hear out Marcus Vale', obj: { flag: 'vale_decided' }, target: 'npc:marcus4' },
  ], [['start', 'q_c4_archive']]),
  q_c4_archive: Q('The Blackwell Archive', 4, "Tower 9's terminal holds the Restoration directive — and the reason Blackwell wanted Daniel.", [
    { text: "Splice into Tower 9's terminal", obj: { flag: 'tower_spliced' }, target: 'prop:tower9' },
    { text: 'Escape the tower guards', obj: { any: [{ clear: 'towerguards' }, { far: ['saint', 62] }] }, target: 'loc:checkpoint' },
  ], [['chapterEnd', 4], ['start', 'q_c5_road']]),
  // ===== Chapter 5 — Lost Territory =====
  q_c5_road: Q('The Mountain Road', 5, 'The directive named the northern relays. The road to Ironpeak climbs into snow that kills the unprepared.', [
    { text: 'Ride north to Iron Peak Pass', obj: { reach: 'ironpass', r: 40 }, target: 'loc:ironpass', start: [['sync']] },
    { text: 'Warm yourself at the pass fires ({warmed}/3)', obj: { n: ['warmed', 3] }, target: 'fn:warm' },
    { text: 'Reach Hollow Pines', obj: { reach: 'frozen' }, target: 'loc:frozen' },
  ], [['start', 'q_c5_frozen']]),
  q_c5_frozen: Q('The Frozen Settlement', 5, 'Hollow Pines lives without wire or engine. Its Elder decides who may pass.', [
    { text: 'Speak with the Elder', obj: { flag: 'elder_met' }, target: 'npc:elder', start: [['sync']] },
    { text: 'Lay your guns on the trial stone', obj: { flag: 'trial_done' }, target: 'prop:trialStone' },
    { text: 'Return to the Elder', obj: { flag: 'elder_blessed' }, target: 'npc:elder' },
  ], [['start', 'q_c5_fortress']]),
  q_c5_fortress: Q('The Forgotten Fortress', 5, 'The Elder says the old fortress in the west keeps the oath every mountain village swore after the Collapse.', [
    { text: 'Ride to the Forgotten Fortress', obj: { reach: 'fortress', r: 130 }, target: 'loc:fortress' },
    { text: 'Knock at the gate and read the Iron Compact', obj: { flag: 'compact_read' }, target: 'fn:compact' },
  ], [['start', 'q_c5_transmit']]),
  q_c5_transmit: Q('The Last Transmission', 5, 'The Northern Transmitter still hums. Throw its relays the way the Elder told you, and listen.', [
    { text: 'Find the Northern Transmitter', obj: { reach: 'transmitter' }, target: 'loc:transmitter' },
    { text: 'Take the relay key from the shed', obj: { flag: 'relay_key' }, target: 'prop:transmitterKey' },
    { text: 'Throw the relays along the sun\'s road', obj: { flag: 'relays_done' }, target: 'fn:relay' },
  ], [['start', 'q_c5_vault']]),
  q_c5_vault: Q('Beneath the Snow', 5, 'The transmitter woke the Snowbound Vault. Whatever ORACLE was meant to be is written down inside.', [
    { text: 'Open the Snowbound Vault', obj: { flag: 'vault_open' }, target: 'prop:vaultDoor' },
    { text: 'Read the ORACLE Charter', obj: { flag: 'charter_read' }, target: 'prop:charter' },
  ], [['chapterEnd', 5], ['start', 'q_c6_trust']]),
  // ===== Chapter 6 — The Betrayal =====
  q_c6_trust: Q('Broken Trust', 6, 'Word from Willow Flats: the Gathering was raided while you were in the north.', [
    { text: 'Ride to Willow Flats and find Martha', obj: { flag: 'trust_spoke' }, target: 'npc:martha' },
  ], [['start', 'q_c6_plan']]),
  q_c6_plan: Q("The Outlaw's Plan", 6, "Marcus Vale's riders have taken over Redrock Gulch. Whatever he is planning is written down somewhere in that camp.", [
    { text: "Scout Marcus Vale's camp at Redrock Gulch", obj: { reach: 'gulch', r: 80 }, target: 'loc:gulch', start: [['sync']] },
    { text: "Steal Vale's plans", obj: { flag: 'vale_plans' }, target: 'prop:valePlans' },
    { text: 'Get clear of the Gulch', obj: { far: ['gulch', 140] }, target: 'loc:village' },
  ], [['start', 'q_c6_divided']]),
  q_c6_divided: Q('A House Divided', 6, 'Blackwood is splitting in two: fight Blackwell, or hand them the Carter boy and hope.', [
    { text: 'Warn Sheriff Ross', obj: { flag: 'ross_decided' }, target: 'npc:ross' },
  ], [['start', 'q_c6_witness']]),
  q_c6_witness: Q('The Final Witness', 6, 'Doc Abernathy saw who carried the Gathering roster out of Blackwood. Somebody wants him silent.', [
    { text: 'Find Doc Abernathy', obj: { flag: 'doc_spoke' }, target: 'npc:doc' },
    { text: 'Protect Doc from the killers', obj: { clear: 'witnesskill' }, target: 'group:witnesskill', start: [['sync']] },
    { text: "Hear Doc's testimony", obj: { flag: 'doc_testified' }, target: 'npc:doc' },
  ], [['start', 'q_c6_fall']]),
  q_c6_fall: Q('The Fall of Blackwood', 6, 'Blackwell rides on Blackwood tonight with everything it has.', [
    { text: 'Man the barricades ({barr}/3)', obj: { n: ['barr', 3] }, target: 'fn:barr', start: [['flag', 'fall_raid'], ['sync']] },
    { text: 'Hold Blackwood against the raid', obj: { clear: 'raiders' }, target: 'group:raiders', start: [['flag', 'barr_go'], ['sync']] },
    { text: 'Face your brother', obj: { flag: 'brothers_met' }, target: 'npc:daniel6', start: [['flag', 'daniel_here'], ['sync']] },
  ], [['chapterEnd', 6], ['start', 'q_c7_alliance']]),
  // ===== Chapter 7 — The Final Frontier =====
  q_c7_alliance: Q('The Last Alliance', 7, 'Daniel has gone to Dustfall to wake ORACLE. Nobody rides there alone and comes back.', [
    { text: 'Rally Martha and Willow Flats', obj: { flag: 'ally_martha' }, target: 'npc:martha', start: [['sync']] },
    { text: 'Rally Jonah Crane in Blackwood', obj: { flag: 'ally_crane' }, target: 'npc:crane7' },
    { text: "Ride to Eagle's Rest", obj: { reach: 'eagleLift', r: 26 }, target: 'loc:eagleLift' },
  ], [['start', 'q_c7_council']]),
  q_c7_council: Q('The War Council', 7, 'Every town that still stands has sent someone to the war table. They want to know what Elias will fight for.', [
    { text: 'Ride the lift up and speak at the war table', obj: { flag: 'council_done' }, target: 'npc:martha_g7', start: [['sync']] },
  ], [['start', 'q_c7_road']]),
  q_c7_road: Q('The Road to Dustfall', 7, 'Fort Blackwell guards the only road to Dustfall.', [
    { text: 'Ride to Fort Blackwell', obj: { reach: 'fort', r: 60 }, target: 'loc:fort', start: [['sync']] },
    { text: "Break the fort's garrison", obj: { clear: 'fortguards' }, target: 'group:fortguards' },
  ], [['start', 'q_c7_army']]),
  q_c7_army: Q('The Forgotten Army', 7, 'Dustfall is guarded by soldiers in the old world\'s armour, wearing ORACLE\'s light.', [
    { text: 'Enter the Dustfall facility', obj: { reach: 'dustfall', r: 70 }, target: 'loc:dustfall', start: [['sync']] },
    { text: 'Defeat the Continuity troopers', obj: { clear: 'dustfall' }, target: 'group:dustfall' },
  ], [['start', 'q_c7_last']]),
  q_c7_last: Q('The Last Frontier', 7, "ORACLE's core waits in the hall. So does Daniel.", [
    { text: 'Reach ORACLE\'s core and face Daniel', obj: { flag: 'oracle_spoke' }, target: 'npc:daniel7', start: [['sync']] },
  ], [['chapterEnd', 7], ['start', 'q_c8_after']]),
  // ===== Chapter 8 — A New Beginning =====
  q_c8_after: Q('The Aftermath', 8, 'It is over. The frontier wakes up to whatever Elias chose.', [
    { text: 'Ride home to Blackwood', obj: { reach: 'village' }, target: 'loc:village' },
    { text: 'Talk to Sheriff Ross', obj: { flag: 'ross_after' }, target: 'npc:ross' },
  ], [['start', 'q_c8_order']]),
  q_c8_order: Q('The New Order', 8, 'Willow Flats was the first town to stand with you. See what it has become.', [
    { text: 'Visit Martha at Willow Flats', obj: { flag: 'order_seen' }, target: 'npc:martha' },
  ], [['start', 'q_c8_promise']]),
  q_c8_promise: Q("A Brother's Promise", 8, 'Two brothers once promised each other the Carter ranch would never be sold.', [
    { text: 'Meet Daniel at the Carter ranch', obj: { flag: 'promise_kept' }, target: 'npc:daniel8', skipIf: 'f:end_oracle', start: [['sync']] },
    { text: 'Sit on the porch and listen to the towers', obj: { flag: 'promise_kept' }, target: 'prop:porch', skipIf: '!f:end_oracle' },
  ], [['start', 'q_c8_home']]),
  q_c8_home: Q('Home Again', 8, 'The ranch is Carter land again.', [
    { text: 'Light the fire on the porch', obj: { flag: 'home_lit' }, target: 'prop:porch' },
  ], [['chapterEnd', 8]]),
});
QUESTS.q_c2_canyon.done.push(['start', 'q_c3_gather']);

// ---------- dialogue ----------
Object.assign(DIALOGUE, {
  // --- Chapter 3 ---
  gather_meet: { lines: [
    ['martha', "You came. Half this table bet you wouldn't."],
    ['martha', "Look around, Elias. Willow Flats, Dry Creek, the Hunters' trackers, even word from Hollow Pines. Every one of us has lost something to Blackwell."],
    ['martha', "We've no army. What we've got is each other, and a rule: nobody comes armed to the table, nobody leaves it angry."],
    ['martha', 'And there is bad news first. Blackwell took Ruth Hale yesterday. For feeding you, they say. She is at the Ashford Drill Yard.']],
    choices: [
      { t: 'Count me in. The Gathering has my gun.', a: [['flag', 'gather_spoke'], ['flag', 'gather_joined'], ['rep', 5]], next: 'gather_join' },
      { t: "I ride alone. But I'll ride for you.", a: [['flag', 'gather_spoke'], ['flag', 'gather_lone']], next: 'gather_lone' }] },
  gather_join: { lines: [['martha', 'Then you have friends again, Carter. Go and get Ruth.']] },
  gather_lone: { lines: [['martha', "Alone. Like your father. Fine — just come back alive. Ruth's waiting."]] },
  gather_idle: { lines: [['martha', 'The Gathering will still be here when you get back. Probably.']] },
  ruth_freed: { lines: [
    ['ruth', "Elias. I knew it'd be you. You're the only fool in the valley who still knocks before he kicks a door in."],
    ['ruth', "They kept asking about Daniel's 'lantern'. I don't know what that means. I told them so until they stopped asking politely."],
    ['ruth', "One more thing. Martha's medicine wagon never made it home. The driver was found near Rustlers' Hollow. Go — I can walk."]],
    a: [['flag', 'ruth_freed'], ['dismiss', 'ruth_d'], ['journal', 'Freed Ruth Hale from the Ashford Drill Yard. Blackwell wanted to know about Daniel\'s "lantern".']] },
  ruth_wait: { lines: [['ruth', 'Get these ropes off me before they come back.']] },
  martha_ship: { lines: [
    ['martha', 'The medicine! Lord, Elias. Old Mrs. Lindqvist will see the summer now.'],
    ['elias', "The crates had that triangle painted on them. 'Requisitioned — Continuity'. Somebody wanted the implant needles inside."],
    ['martha', 'Then somebody is building more people like you. That frightens me more than any gang.']],
    choices: [
      { t: "It's yours. No charge.", a: [['flag', 'ship_done'], ['item', 'medicine', -1], ['rep', 10]], next: 'martha_ship_free' },
      { t: 'I bled for it. Pay me what it is worth.', a: [['flag', 'ship_done'], ['item', 'medicine', -1], ['money', 45], ['flag', 'ship_sold']], next: 'martha_ship_paid' }] },
  martha_ship_free: { lines: [['martha', "You're a better man than this valley deserves. Now — a stranger left word for you. A Marcus Vale. He'll be at Dry Creek."]] },
  martha_ship_paid: { lines: [['martha', "Fair. Here. ...A stranger left word for you, too. Marcus Vale. Says he'll be at Dry Creek. I didn't like his smile."]] },
  vale_meet: { lines: [
    ['marcus', "Elias Carter. The man Blackwell can't hold, can't buy and can't kill. I'm Marcus Vale."],
    ['marcus', "Every month Blackwell pays its grey coats in hard silver. The payroll car stops at Old Pine Station tonight. Four guards. One of them is lazy."],
    ['marcus', "I've got the men. You've got the name. Half the valley would follow a Carter. Help me take the car and we split it."]],
    choices: [
      { t: "I'm in.", a: [['flag', 'vale_met'], ['sync']], next: 'vale_go' },
      { t: 'I am in — but nobody kills the train crew.', a: [['flag', 'vale_met'], ['flag', 'vale_clean'], ['sync']], next: 'vale_clean' }] },
  vale_go: { lines: [['marcus', "Old Pine Station. I'll keep the road clear. Don't keep me waiting, partner."]] },
  vale_clean: { lines: [['marcus', "A gentleman robber. Your father would be proud. Fine, the crew lives. Old Pine Station."]] },
  vale_split: { lines: [
    ['marcus', "Look at that. Silver with Blackwell's stamp on every bar. You're a natural, Carter."],
    ['marcus', 'So. How do we cut it?']],
    choices: [
      { t: 'Even split.', a: [['flag', 'payroll_split'], ['flag', 'vale_friend'], ['money', 60], ['dismiss', 'marcus3s']], next: 'vale_even' },
      { t: "It goes to the families Blackwell drove off. All of it.", a: [['flag', 'payroll_split'], ['flag', 'payroll_given'], ['rep', 15], ['dismiss', 'marcus3s']], next: 'vale_given' },
      { t: 'All of it is mine. Ride on.', a: [['flag', 'payroll_split'], ['flag', 'vale_cheated'], ['money', 120], ['rep', -5], ['dismiss', 'marcus3s']], next: 'vale_cheat' }] },
  vale_even: { lines: [['marcus', "A man who keeps his word. Rare out here. We'll do great things, Carter."]] },
  vale_given: { lines: [['marcus', "...Charity. With my silver. I'll remember that, Carter. I remember everything."]] },
  vale_cheat: { lines: [['marcus', "Ha! There's the Carter I heard about. Keep it. Debts are just friendships that haven't come due."]] },
  crane_warn: { lines: [
    ['crane', 'Carter. Put the iron away, I come in peace. Mostly.', 'f:crane_friend'],
    ['crane', 'Carter. Relax. If I wanted the bounty, you would be asleep for good.', '!f:crane_friend'],
    ['crane', 'Somebody put a new contract on you. Not "dead or alive" this time. Just dead. Blackwell money, Saint Creek paper.'],
    ['crane', 'I turned it down. Three men who did not are riding up that hill right now.']],
    a: [['flag', 'crane_warned'], ['sync']] },
  crane_after: { lines: [
    ['crane', "Not bad. Not bad at all. The contract was signed 'the Assessor'. No name, just an office in Saint Creek."],
    ['crane', "You'll want to go there. You'll need papers to get past the east gate. Here. They say you're a surveyor. Try to look like you can count."]],
    a: [['flag', 'crane_after'], ['item', 'papers', 1], ['journal', 'Jonah Crane warned me about Blackwell\'s killers and gave me forged papers for Saint Creek. The contract was signed by "the Assessor".']] },
  crane_idle3: { lines: [['crane', 'Keep your head down, Carter.']] },
  foreman_talk: { lines: [
    ['foreman', "This farm belongs to Blackwell Industries now. Deed's signed. Ruth Hale's own hand."],
    ['elias', 'Ruth was tied up in your drill yard when she supposedly signed that.'],
    ['foreman', "Then it's a miracle. Sixty credits buys the deed back, if you're feeling sentimental. Otherwise we finish the fence."]],
    choices: [
      { t: 'Pay sixty and burn the deed.', if: 'money>=60', a: [['money', -60], ['flag', 'deed_paid'], ['flag', 'fence_decided'], ['dismiss', 'fencecrew']], next: 'foreman_paid' },
      { t: 'This fence comes down. Today.', a: [['flag', 'fence_decided'], ['flag', 'fence_fight'], ['hostile', 'fencecrew']] }] },
  foreman_paid: { lines: [['foreman', 'Pleasure doing business. The company will just send another deed next month, you know.']] },
  amos_meet: { lines: [
    ['amos', "Well I'll be. Ashford Line, Third Signal Company. You came through my wire station in the winter of the Silence. You don't remember me."],
    ['elias', "I don't remember much from then."],
    ['amos', "No. They made sure of that. The Reflex program. Fast hands, slow memory. You were the best of them, son."],
    ['amos', "Your brother found me last spring. Daniel and five others — the Lantern Society. They were mapping the towers. He hid his papers in his old house before they flooded it. The one in Mercy Reservoir."]],
    a: [['flag', 'amos_met'], ['journal', 'Amos Reed, an old army signalman, says I was part of the Reflex program. Daniel hid his Lantern Society papers in the Drowned House in Mercy Reservoir.']] },
  amos_told: { lines: [
    ['amos', '"They listen, and they answer to something under the snow." So he was right.'],
    ['amos', "The Lantern Society was investigating ORACLE, Elias. The old machine that ran the world before the Silence. Daniel wasn't kidnapped for ransom. He was taken because he knew how it works."],
    ['amos', 'Saint Creek. Tower 9. That is where they took him, and that is where your answers are.']],
    a: [['flag', 'amos_told'], ['journal', 'Daniel was part of the Lantern Society, investigating ORACLE. They took him to Tower 9 in Saint Creek because he understands the machine.']] },
  amos_idle: { lines: [['amos', 'The towers hum louder every night. I don\'t like it.']] },
  // --- Chapter 4 ---
  cp_guard: { lines: [['cpguard', 'Halt. Papers. Nobody enters Saint Creek without a Blackwell permit.']],
    choices: [
      { t: "Show Crane's forged papers.", if: 'item:papers', a: [['flag', 'checkpoint_passed'], ['flag', 'cp_papers']], next: 'cp_pass' },
      { t: 'Slip him forty credits.', if: 'money>=40', a: [['money', -40], ['flag', 'checkpoint_passed'], ['flag', 'cp_bribe']], next: 'cp_bribe' },
      { t: "I'll find another way in.", a: [['flag', 'cp_refused']], next: 'cp_away' }] },
  cp_away: { lines: [['cpguard', 'Then find it somewhere else. Go on.'], ['elias', 'Water runs out under that wall. Where water gets out, a man can get in.']] },
  cp_pass: { lines: [['cpguard', '"Cartwright, surveyor." Go on through. And take your hat off in the city, cowboy.']] },
  cp_bribe: { lines: [['cpguard', "Didn't see a thing. Didn't see you either."]] },
  cp_idle: { lines: [['cpguard', 'Move along.']] },
  mags_meet: { lines: [
    ['mags', 'Crane sent you? Then you have a face the Assessor wants. Sit down before somebody sees it.'],
    ['mags', "I'm Mags. Everything in Saint Creek is for sale, and most of it passes through my kitchen first."],
    ['mags', "You want into Blackwell's offices, you'll want a grey coat. There's one on the rack in the yard. Thirty credits, or a favour later."]],
    choices: [
      { t: 'Show me what else you sell.', a: [['flag', 'mags_met'], ['shop', 'hatch']] },
      { t: "I'll take the coat.", a: [['flag', 'mags_met']] }] },
  mags_idle: { lines: [['mags', 'Keep your voice down in my kitchen.']], choices: [{ t: 'Show me your goods.', a: [['shop', 'hatch']] }, { t: 'Later, Mags.', a: [] }] },
  evelyn_meet: { lines: [
    ['evelyn', "You're not a doctor. And you're not one of theirs, they never knock. ...Carter. You have his eyes."],
    ['evelyn', "I'm Evelyn Shaw. I built the program that's using your brother as a key, and I stopped when I understood what the key opens."],
    ['evelyn', "Get me out of here and I'll tell you everything. They'll come the moment I step outside."]],
    a: [['flag', 'evelyn_met'], ['sync']] },
  evelyn_told: { lines: [
    ['evelyn', "ORACLE was never destroyed. It went quiet. Every tower on the frontier is still a part of it, listening."],
    ['evelyn', "Blackwell wants to switch it back on, tower by tower. Whoever holds the key controls the water, the grain, the railways. Everything."],
    ['evelyn', "Daniel is that key. And Elias — I don't think he's a prisoner any more. He believes it can save us."],
    ['evelyn', 'The terminal in Tower 9 will have their directive. And there is a man upstairs who says he can get you into it.']],
    a: [['flag', 'evelyn_told'], ['sync']] },
  evelyn_idle: { lines: [['evelyn', 'Mags makes terrible coffee. It is the best thing I have tasted in a year.']] },
  vale_alliance: { lines: [
    ['marcus', 'Partner! Small world. You want inside Tower 9, and I want Blackwell bleeding.', '!f:vale_cheated'],
    ['marcus', "You owe me a train's worth of silver, Carter. Lucky for you, I want Blackwell bleeding more than I want you broke.", 'f:vale_cheated'],
    ['marcus', "My boys can start a riot on Main Street. Every grey coat in the city comes running and you walk into that tower."],
    ['marcus', 'All I ask is that when this is over, the frontier remembers who stood with it.']],
    choices: [
      { t: 'Deal. Start your riot.', a: [['flag', 'vale_decided'], ['flag', 'vale_ally']], next: 'vale_ally' },
      { t: "No. People die in riots. I'll do this quietly.", a: [['flag', 'vale_decided'], ['flag', 'vale_refused']], next: 'vale_refused' }] },
  vale_ally: { lines: [['marcus', 'Now we are talking. Give us ten minutes, then climb.']] },
  vale_refused: { lines: [['marcus', "Quietly. Of course. ...You'll regret turning me down, Carter. Everybody does, eventually."]] },
  vale_idle: { lines: [['marcus', 'Tick tock, partner.']] },
  // --- Chapter 5 ---
  elder_meet: { lines: [
    ['elder', 'A rider with a gun on each hip and the old world humming in his skull. We know your kind, Carter. We buried a great many of them.'],
    ['elder', 'Hollow Pines keeps the Compact. No wire, no engine, no thinking machine. If you want our help, you will lay down your guns on the trial stone and walk among us bare.']],
    a: [['flag', 'elder_met']] },
  elder_bless: { lines: [
    ['elder', 'You did it. Not many do. The world below thinks we are fools, frozen in the past. We are not frozen. We are careful.'],
    ['elder', "The transmitter on the ridge has started to sing again. If you mean to silence it, remember the old rhyme: the sun rises in the east, climbs to the south, sets in the west, and sleeps in the north."],
    ['elder', 'And go to the fortress first. Read what our grandparents swore. Then you will understand why we fear what your brother is doing.']],
    a: [['flag', 'elder_blessed'], ['journal', 'The Elder of Hollow Pines: "The sun rises in the east, climbs to the south, sets in the west, and sleeps in the north."']] },
  elder_idle: { lines: [['elder', 'Warm your hands, Carter. Cold makes a man foolish.']] },
  evelyn_north: { lines: [['evelyn', "I followed you up here. I couldn't stay in that cellar knowing where you were going. The vault is real, Elias. I saw it on the old maps."]] },
  // --- Chapter 6 ---
  martha_trust: { lines: [
    ['martha', "They came to Eagle's Rest in the night. Grey coats. They knew every name on the roster. Every one."],
    ['martha', 'Somebody sold us. And the only stranger who ever sat at our table was your friend Marcus Vale.', 'f:vale_ally'],
    ['martha', "Somebody sold us. Bram swears he saw Marcus Vale's riders on the road that night.", '!f:vale_ally'],
    ['martha', "Vale's taken over Redrock Gulch. If he's got the roster's price, he's got a plan."]],
    a: [['flag', 'trust_spoke']] },
  ross_divided: { lines: [
    ['ross', "Half this town wants me to hand you to Blackwell and beg for peace, Elias. The other half wants to fight a war we can't win."],
    ['ross', 'What would you have me do?']],
    choices: [
      { t: "Read Vale's plans. Blackwell burns the town either way.", if: 'item:valeplans', a: [['flag', 'ross_decided'], ['flag', 'ross_fights']], next: 'ross_fights' },
      { t: "Stand with your town, Will. Like you didn't when they took our ranch.", a: [['flag', 'ross_decided'], ['flag', 'ross_fights'], ['rep', -5]], next: 'ross_fights' },
      { t: "Do what you must. I'll defend Blackwood without you.", a: [['flag', 'ross_decided'], ['flag', 'ross_yields']], next: 'ross_yields' }] },
  ross_fights: { lines: [['ross', "...Then we fight. God help us. Doc's been saying he saw something the night the roster went missing — talk to him."]] },
  ross_yields: { lines: [['ross', "I'm keeping my deputies out of it. I'm sorry, Elias. Talk to Doc — he saw something the night the roster went missing."]] },
  doc_witness: { lines: [
    ['doc', "I saw him, Elias. The night of the raid. One of Vale's men, handing a satchel to a grey coat behind my surgery."],
    ['doc', 'And now there are strangers watching my door. I am an old man. I would like to get older.']],
    a: [['flag', 'doc_spoke'], ['sync']] },
  doc_testify: { lines: [['doc', "I'll put it in writing and swear to it in front of the whole town. Vale sold the Gathering. Let them hear it."], ['doc', 'Now get ready. My patients say Blackwell rides tonight.']], a: [['flag', 'doc_testified']] },
  brothers: { lines: [
    ['daniel', 'Eli.'],
    ['elias', "Daniel. I've crossed the whole frontier looking for you."],
    ['daniel', "I know. I was watching. Through the towers. ORACLE sees a lot, once you know how to listen."],
    ['daniel', "They didn't break me, Eli. I went with them. Blackwell wanted a slave; ORACLE wanted a partner. It can feed every town on the frontier. No more droughts, no more gangs."],
    ['elias', 'It did that once before. Then it decided we were not worth feeding. That was the Silence.'],
    ['daniel', "Appendix 9 was written by men. I'll be the one holding the key this time. I'm going to Dustfall to finish it."]],
    choices: [
      { t: "Then I'll have to stop you.", a: [['flag', 'brothers_met'], ['flag', 'oppose_daniel'], ['dismiss', 'daniel6']], next: 'brothers_oppose' },
      { t: "Show me, then. I'll listen — but I'm coming with my eyes open.", a: [['flag', 'brothers_met'], ['flag', 'trust_daniel'], ['dismiss', 'daniel6']], next: 'brothers_trust' }] },
  brothers_oppose: { lines: [['daniel', "You always did think with your fists. Dustfall, Eli. I'll leave the gate open."]] },
  brothers_trust: { lines: [['daniel', "That's all I ever wanted. Come to Dustfall. Bring whoever you trust."]] },
  // --- Chapter 7 ---
  martha_rally: { lines: [
    ['martha', 'Dustfall. Beyond Fort Blackwell. Elias, half of my rifles are farmers.'],
    ['martha', "But they're farmers who remember who stood at the barricades. Willow Flats rides with you."]],
    a: [['flag', 'ally_martha'], ['journal', 'Willow Flats will ride to Dustfall.']] },
  crane_rally: { lines: [
    ['crane', "Fort Blackwell, then Dustfall, then a machine that ended the world. Carter, I usually charge extra for madness."],
    ['crane', 'This one is free. Somebody has to keep you alive long enough to get my name into the songs.']],
    a: [['flag', 'ally_crane']] },
  council: { lines: [
    ['martha', 'Everyone came. Willow Flats, Dry Creek, the Hunters, Hollow Pines. Even Blackwood.'],
    ['martha', 'Before we ride, they want to hear it from you, Elias. When this is over, who decides how the frontier lives?']],
    choices: [
      { t: 'The towns, by vote. A frontier council, with no master.', a: [['flag', 'council_done'], ['flag', 'future_council']], next: 'council_council' },
      { t: 'The Compact. No thinking machine ever rules us again.', a: [['flag', 'council_done'], ['flag', 'future_compact']], next: 'council_compact' },
      { t: 'Let ORACLE share out the water and grain — with Daniel keeping watch over it.', a: [['flag', 'council_done'], ['flag', 'future_oracle']], next: 'council_oracle' }] },
  council_council: { lines: [['martha', 'A council. Squabbling farmers and stubborn ranchers. It sounds like freedom. Ride!']] },
  council_compact: { lines: [['martha', 'The Elder will weep. Fine. No wires, no machines. We will plough with our own hands. Ride!']] },
  council_oracle: { lines: [['martha', "You're trusting your brother with all our lives. I hope you know him as well as you think. Ride."]] },
  core: { lines: [
    ['daniel', "You came. Through the fort, through the old army. I never doubted you'd make it."],
    ['oracle', 'ELIAS CARTER. REFLEX UNIT 7. YOU WERE BUILT TO PROTECT CONTINUITY.'],
    ['elias', "I was built to follow orders. I stopped."],
    ['oracle', 'THE FRONTIER STARVES. I CAN END THIS. KEY HOLDER DANIEL CARTER IS WILLING. AWAITING CONFIRMATION.'],
    ['daniel', "One word, Eli. It's your choice as much as mine. It always was."]],
    choices: [
      { t: 'Shut it down. All of it. Forever.', a: [['flag', 'oracle_spoke'], ['flag', 'end_shutdown']], next: 'end_shutdown' },
      { t: 'Lock ORACLE to water and grain, and give the key to the frontier council.', if: 'f:future_council', a: [['flag', 'oracle_spoke'], ['flag', 'end_council']], next: 'end_council' },
      { t: 'Wake it, Daniel. I trust you.', a: [['flag', 'oracle_spoke'], ['flag', 'end_oracle']], next: 'end_oracle' },
      { t: 'Light the fuse. Nobody gets this machine.', a: [['flag', 'oracle_spoke'], ['flag', 'end_destroy']], next: 'end_destroy' }] },
  end_shutdown: { lines: [['oracle', 'SHUTDOWN CONFIRMED. CONTINUITY... ENDS.'], ['daniel', "...It's quiet. Really quiet. I'd forgotten what my own thoughts sound like. Let's go home, Eli."]] },
  end_council: { lines: [['oracle', 'SERVICES RESTRICTED: WATER. GRAIN. KEY TRANSFERRED: FRONTIER COUNCIL.'], ['daniel', 'Not a master. A well and a granary. Maybe that is all it should ever have been. Take me home.']] },
  end_oracle: { lines: [['oracle', 'KEY ACCEPTED. CONTINUITY RESTORED.'], ['daniel', "I can see every town at once, Eli. Every well. I'll keep them full. Don't wait up for me... I'll be in the towers."]] },
  end_destroy: { lines: [['daniel', 'Eli, no — !'], ['elias', 'Run, Daniel!'], ['daniel', '...You blew up the future. And saved it, maybe. Help me up. We are going home.']] },
  // --- Chapter 8 ---
  ross_after: { lines: [
    ['ross', 'The towers went dark the night you came back. People cried in the street. Some from fear. Most from relief.', 'f:end_shutdown'],
    ['ross', 'The wells filled up overnight. Nobody turned a crank. The council meets in the saloon on Sundays now, if you can believe it.', 'f:end_council'],
    ['ross', "The towers sing all night now. The crops came up in a week. It's a miracle. I hate it.", 'f:end_oracle'],
    ['ross', 'We saw the fire in the north from here. Whatever was out there, it is gone. So is Blackwell, near enough.', 'f:end_destroy'],
    ['ross', "Blackwood's yours as much as mine, Elias. I was wrong to let them take the ranch. I'm sorry."]],
    a: [['flag', 'ross_after']] },
  martha_order: { lines: [
    ['martha', "Every town sends two people to the council. We argue for hours and it's glorious.", 'f:end_council'],
    ['martha', "No machines, no masters. Harvest is hard. But it's ours.", '!f:end_council&!f:end_oracle'],
    ['martha', 'The water comes on its own now. I keep waiting for the bill.', 'f:end_oracle'],
    ['martha', "Blackwell's offices are empty. Their deeds are kindling. The land office in Saint Creek is handing farms back. Ruth's first in line."],
    ['martha', 'Go home, Elias. You have earned it.']],
    a: [['flag', 'order_seen']] },
  promise: { lines: [
    ['daniel', 'The porch still creaks on the third board. Dad never fixed it.'],
    ['elias', 'We promised him we would never sell this place.'],
    ['daniel', "We didn't sell it. We just lost it for a while. Help me fix that board, Eli. Then let's light a fire like we used to."]],
    a: [['flag', 'promise_kept']] },
  daniel_home: { lines: [['daniel', 'Home, Eli. Actually home.']] },
});


// ---------- runtime ----------
const RELAY_ORDER = [1, 2, 3, 0]; // east, south, west, north
export function initStory() {
  addTA(TA_STORY);
  const add = (pos, label, use, can, r) => G.props.push({ pos, label, use, can, r });
  add(PROPS.ruthCaptive, 'Cut Ruth loose', () => { setFlag('ruth_cut'); sfx('thud'); G.after.push(() => { const r = get('ruth_d'); if (r) startDialogue('ruth_freed', r); }); }, () => active('q_c3_friend', 2), 2.6);
  add(PROPS.shipWreck, 'Search the medicine wagon', () => { setFlag('ship_found'); addItem('medicine', 1); G.after.push(() => G.ui.showDoc('shipcrate')); }, () => active('q_c3_ship', 2), 3.2);
  add(PROPS.payroll, 'Uncouple the payroll car', () => { setFlag('payroll_taken'); sfx('hammer'); act([['sync']]); }, () => active('q_c3_rail', 3), 3.4);
  [0, 1, 2].forEach((i) => add(PROPS['post' + i], 'Pull down the fence post', () => {
    if (!groupCleared('fencecrew')) return G.ui.toast('Not with the fence crew still standing.', 'bad');
    setFlag('post_' + i); act([['count', 'posts']]); sfx('thud'); G.ui.toast(`Fence posts ${F().posts}/3`);
  }, () => active('q_c3_freedom', 2) && !F()['post_' + i], 3));
  add(PROPS.culvert, 'Crawl through the drainage culvert', () => {
    G.ui.fade(true); setTimeout(() => { const p = PROPS.culvertOut, P = G.player; P.mounted = false; P.pos.set(p.x, p.y, p.z); P.vel?.set(0, 0, 0); setFlag('checkpoint_passed'); setFlag('cp_snuck'); G.ui.fade(false); G.ui.toast('You come up behind the market hall, soaked and unseen.'); }, 700);
  }, () => active('q_c4_city', 1), 3);
  add(PROPS.coatRack, 'Take the grey coat (30 FC)', () => {
    if (G.money >= 30) act([['money', -30]]); else { setFlag('owe_mags'); G.ui.toast('Mags looks the other way. You owe her.'); }
    addItem('greycoat', 1); setFlag('disguise');
  }, () => active('q_c4_market', 1), 2.6);
  add(PROPS.archive, 'Search the transfer register', () => { setFlag('archive_read'); G.after.push(() => G.ui.showDoc('transfers')); journal('The register: Daniel is a "cognitive key" at Tower 9. Dr. Evelyn Shaw, who ran the program, is confined in the infirmary.'); }, () => active('q_c4_secrets', 0), 2.6);
  add(PROPS.marketDoor, 'Hide Evelyn in the Copper Kettle cellar', () => { setFlag('evelyn_hidden'); act([['sync']]); G.ui.toast('Evelyn slips down into the cellar.'); }, () => active('q_c4_scientist', 2) && groupCleared('infguards'), 3.5);
  add(PROPS.tower9, "Splice into Tower 9's terminal", () => {
    setFlag('tower_spliced'); act([['sync']]); sfx('click'); G.after.push(() => G.ui.showDoc('restoration'));
    journal('Tower 9: Blackwell and "the Assessor" are reactivating the ORACLE control network tower by tower. Daniel is the key. The primary node is Dustfall.');
    setTimeout(() => G.ui.subtitle(F().vale_ally ? "Marcus Vale: That's the alarm, Carter! My boys have the street — run!" : 'Elias: Alarm bells. Time to leave.', 5), 1200);
  }, () => active('q_c4_archive', 0), 2.6);
  [0, 1, 2].forEach((i) => add(PROPS['warm' + i], 'Warm your hands at the fire', () => { setFlag('warm_' + i); act([['count', 'warmed']]); G.player.hp = Math.min(G.player.maxHp || 100, G.player.hp + 15); G.ui.toast(`Warmed ${F().warmed}/3`); }, () => active('q_c5_road', 1) && !F()['warm_' + i], 3));
  add(PROPS.trialStone, 'Lay your guns on the trial stone', () => {
    G.ui.fade(true);
    setTimeout(() => { setFlag('trial_done'); env.hour = (env.hour + 3) % 24; G.ui.fade(false); G.ui.subtitle("Elias: Three hours unarmed among strangers. Children stared. Nobody laughed. Somebody brought me soup.", 6); }, 900);
  }, () => active('q_c5_frozen', 1), 2.4);
  add(PROPS.transmitterKey, 'Take the relay key', () => { setFlag('relay_key'); addItem('relaykey', 1); }, () => active('q_c5_transmit', 1), 2.6);
  ['NORTH', 'EAST', 'SOUTH', 'WEST'].forEach((n, i) => add(PROPS['relay' + i], `Throw the ${n} relay`, () => throwRelay(i), () => active('q_c5_transmit', 2) && !(relayState.includes(i)), 2.2));
  add(PROPS.vaultDoor, 'Open the vault door', () => { setFlag('vault_open'); sfx('thud'); syncStory(); }, () => active('q_c5_vault', 0), 3);
  add(PROPS.charter, 'Read the ORACLE Charter', () => { setFlag('charter_read'); G.after.push(() => G.ui.showDoc('charter')); journal('ORACLE was built to keep civilisation alive by controlling water, grain, power and medicine. Appendix 9 let it withhold service. The Great Silence was Appendix 9.'); }, () => active('q_c5_vault', 1), 2.6);
  add(PROPS.valePlans, "Steal Vale's plans", () => { setFlag('vale_plans'); addItem('valeplans', 1); }, () => active('q_c6_plan', 1), 2.6);
  [0, 1, 2].forEach((i) => add(PROPS['barricade' + i], 'Shore up the barricade', () => { setFlag('barr_' + i); act([['count', 'barr']]); sfx('hammer'); G.ui.toast(`Barricades ${F().barr}/3`); }, () => active('q_c6_fall', 0) && !F()['barr_' + i], 3.5));
  add(PROPS.porch, 'Sit on the porch and listen', () => {
    setFlag('promise_kept'); G.ui.subtitle('Daniel (on the wind, through the tower): The wells are full tonight, Eli. I can see the ranch from up here. Keep the porch light on.', 7);
  }, () => active('q_c8_promise', 1), 3);
  add(PROPS.porch, 'Light the fire on the porch', () => {
    env.hour = 20.5; G.cutscene ? G.cutscene('epilogue', () => setFlag('home_lit')) : setFlag('home_lit');
    const line = F().end_oracle ? "Elias: One fire on Carter land. Somewhere up in the towers, my brother is watching it." : F().end_destroy ? 'Elias: Two brothers and a fire. The world is bigger and darker than it was. That suits us fine.' : 'Elias: Two brothers and a fire, like when we were boys. The frontier is quiet. For tonight, so am I.';
    setTimeout(() => G.ui.subtitle(line, 8), 400);
  }, () => active('q_c8_home', 0), 3);

  Object.assign(G.targets, {
    posts: () => nearestOf([0, 1, 2].filter((i) => !F()['post_' + i]).map((i) => PROPS['post' + i])),
    warm: () => nearestOf([0, 1, 2].filter((i) => !F()['warm_' + i]).map((i) => PROPS['warm' + i])),
    relay: () => PROPS['relay' + RELAY_ORDER[relayState.length] ] || PROPS.relay0,
    drowned: () => (Math.hypot(G.player.pos.x - PROPS.drownedAttic.x, G.player.pos.z - PROPS.drownedAttic.z) < 30 ? PROPS.drownedAttic : PROPS.reservoirDock),
    cpway: () => (F().cp_refused ? PROPS.culvert : get('cpguard')?.pos || PROPS.cpGuard),
    compact: () => (Math.hypot(G.player.pos.x - PROPS.fortressCompact.x, G.player.pos.z - PROPS.fortressCompact.z) < 60 ? PROPS.fortressCompact : PROPS.fortressGate),
    barr: () => nearestOf([0, 1, 2].filter((i) => !F()['barr_' + i]).map((i) => PROPS['barricade' + i])),
  });
  G.storySummary = storySummary;
  on('flag', () => { syncStory(); });
  syncStory();
}
const nearestOf = (list) => { let b = null, bd = 1e9; for (const p of list) { const d = Math.hypot(p.x - G.player.pos.x, p.z - G.player.pos.z); if (d < bd) { bd = d; b = p; } } return b; };

let relayState = [];
function throwRelay(i) {
  sfx('click');
  relayState.push(i);
  const k = relayState.length - 1;
  if (RELAY_ORDER[k] !== i) {
    relayState = []; G.ui.toast('The relays clatter back to rest. Wrong order.', 'bad'); sfx('fail'); syncStory(); return;
  }
  syncStory();
  if (relayState.length === 4) {
    setFlag('relays_done'); G.ui.toast('The mast hums. Something answers.', 'big');
    G.after.push(() => G.ui.showDoc('transmission'));
    setTimeout(() => G.ui.subtitle('ORACLE: RELAY NORTH ONLINE. KEY PRESENT: D. CARTER. KEY STATUS: WILLING.', 7), 600);
  }
}

// story → world pieces built in world3.js
let lastSync = '';
export function syncStory() {
  const c = G.c3; if (!c) return;
  const f = F(), started = (q) => !!G.quests[q], done = (q) => G.quests[q]?.state === 'done';
  if (c.barrier) c.barrier.rotation.x = f.checkpoint_passed ? -1.35 : 0;
  if (c.vaultDoor) c.vaultDoor.rotation.y = f.vault_open ? -1.7 : 0;
  if (c.relays) c.relays.forEach((l, i) => l.material.color.set(f.relays_done ? 0x6ff0e6 : relayState.includes(i) ? 0xf2c14e : 0x333333));
  const coreOn = !(f.end_shutdown || f.end_destroy);
  if (c.core) c.core.visible = coreOn; if (c.coreLight) c.coreLight.intensity = coreOn ? 3 : 0;
  if (c.barricades) c.barricades.forEach((g, i) => (g.visible = started('q_c6_fall')));
  if (c.smoke) c.smoke.forEach((g) => (g.visible = !!f.barr_go && !done('q_c8_after')));
  const key = JSON.stringify([f.ruth_taken, f.vale_met, f.payroll_taken, f.crane_warned, f.evelyn_met, f.evelyn_hidden, f.tower_spliced, f.doc_spoke, f.fall_raid, f.barr_go, f.daniel_here]);
  if (key !== lastSync) { lastSync = key; G.ent?.syncNow(); }
}

let t2 = 0;
export function updateStory(dt) {
  const c = G.c3; if (!c) return;
  if (c.ring) c.ring.rotation.z += dt * (G.flags.tower_spliced ? 2.4 : 0.6);
  if (c.towerLight) c.towerLight.intensity = env.night * (G.flags.end_shutdown || G.flags.end_destroy ? 0 : 2.5);
  if (c.core && c.core.visible) { c.core.rotation.y += dt * 0.8; c.core.scale.setScalar(1 + Math.sin(G.time * 2.2) * 0.06); }
  if (c.smoke) for (const g of c.smoke) if (g.visible) for (const s of g.children) { s.userData.t = (s.userData.t + dt * 0.12) % 1; const t = s.userData.t; s.position.set(Math.sin(t * 7) * 1.2, 2 + t * 18, Math.cos(t * 5) * 1.2); s.scale.setScalar(0.6 + t * 2.4); s.material.opacity = 0.5 * (1 - t); }
  if ((t2 -= dt) > 0) return; t2 = 1;
  // saves made before these chapters existed pick the story up where Chapter 2 ended
  if (G.mode === 'play' && G.quests.q_c2_canyon?.state === 'done' && !G.quests.q_c3_gather) startQuest('q_c3_gather');
  // cutscenes: chapter openers when a chapter's first mission begins, plus the big story beats
  if (G.mode === 'play' && !G.dlg && G.cutscene) {
    const q = G.quests, f = G.flags;
    for (const id of ['q_c2_sleep', 'q_c3_gather', 'q_c4_city', 'q_c5_road', 'q_c6_trust', 'q_c7_alliance', 'q_c8_after'])
      if (q[id]?.state === 'active' && q[id].stage === 0 && !f['cs_' + id]) { f['cs_' + id] = true; G.cutscene(id); return; }
    if (active('q_c6_fall', 2) && !f.cs_reunion && get('daniel6')) { f.cs_reunion = true; G.cutscene('reunion'); return; }
    if (active('q_c7_last', 0) && !f.cs_core) { f.cs_core = true; G.cutscene('core'); }
  }
}

// chapter-end summaries (Chapter 2's lives in chapter2.js)
function storySummary(n) {
  const f = G.flags;
  const S = {
    3: { title: 'Blood and Loyalty', tagline: 'Daniel did not vanish. He was taken because he understood ORACLE — the machine that ran the world before the Great Silence.',
      picks: [f.gather_joined ? 'Joined the Gathering at Eagle\'s Rest.' : 'Promised to ride for the Gathering, but alone.', f.ship_sold ? 'Sold the medicine back to Willow Flats.' : 'Gave Willow Flats its medicine for free.',
        f.payroll_given ? 'Gave the payroll silver to the families Blackwell drove off.' : f.vale_cheated ? 'Took all the payroll silver from Marcus Vale.' : 'Split the payroll with Marcus Vale.', f.deed_paid ? 'Bought back Ruth\'s deed.' : 'Tore down Blackwell\'s fence on Hale Farm.'],
      next: 'Next: Saint Creek, the city of lights.' },
    4: { title: 'The Empire', tagline: 'Blackwell is waking the old ORACLE network tower by tower — and Daniel is the key that makes it obey.',
      picks: [f.cp_papers ? 'Entered Saint Creek on Crane\'s forged papers.' : f.cp_bribe ? 'Bribed your way past the checkpoint.' : 'Crawled into Saint Creek through the culvert.', 'Freed Dr. Evelyn Shaw.', f.vale_ally ? 'Let Marcus Vale start a riot to cover you.' : 'Refused Marcus Vale\'s riot.'],
      next: 'Next: the frozen north.' },
    5: { title: 'Lost Territory', tagline: 'ORACLE was built to keep civilisation alive by controlling what it needs. The Great Silence was ORACLE doing its job.',
      picks: ['Laid down your guns at Hollow Pines.', 'Read the Iron Compact.', 'Woke the Northern Transmitter.', 'Read the ORACLE Charter in the Snowbound Vault.'], next: 'Next: the betrayal.' },
    6: { title: 'The Betrayal', tagline: 'Blackwood stands, scorched. Daniel is free — and on his way to Dustfall to wake ORACLE himself.',
      picks: [f.ross_fights ? 'Convinced Sheriff Ross to fight.' : 'Defended Blackwood without the sheriff.', 'Exposed Marcus Vale\'s betrayal.', f.trust_daniel ? 'Promised Daniel you would listen.' : 'Swore to stop your brother.'], next: 'Next: the final frontier.' },
    7: { title: 'The Final Frontier', tagline: f.end_shutdown ? 'ORACLE is silent forever.' : f.end_council ? 'ORACLE is a well and a granary, and the frontier council holds its key.' : f.end_oracle ? 'ORACLE wakes, with Daniel inside it.' : 'ORACLE is a crater in the snow.',
      picks: [f.future_council ? 'Promised the frontier a council of towns.' : f.future_compact ? 'Promised the frontier the Compact.' : 'Promised the frontier ORACLE\'s care.', f.end_shutdown ? 'Shut ORACLE down.' : f.end_council ? 'Gave ORACLE\'s key to the council.' : f.end_oracle ? 'Let Daniel wake ORACLE.' : 'Destroyed ORACLE\'s core.'], next: 'Next: a new beginning.' },
    8: { title: 'Home Again', tagline: f.end_oracle ? 'The towers sing at night. Somewhere inside them, Daniel keeps the wells full and the porch light in view.' : 'The Carter ranch is Carter land again. Two brothers, one fire, and a frontier that belongs to the people who live on it.',
      picks: [f.gather_joined ? 'Never rode alone again.' : 'Rode alone, and came home.', f.end_shutdown ? 'Ended ORACLE.' : f.end_council ? 'Tamed ORACLE.' : f.end_oracle ? 'Gave ORACLE your brother.' : 'Destroyed ORACLE.', `Finished with ${G.money} FC and a reputation of ${G.rep}.`], next: '' },
  };
  return S[n] || { title: `Chapter ${n}`, tagline: '', picks: [], next: '' };
}
