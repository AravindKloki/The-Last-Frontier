import { ITEMS2, SHOPS2, DOCS2, NAMES2, NPCS2, QUESTS2, DIALOGUE2, BARKS2 } from './data2.js';
// All authored content lives here as data: characters, quests, dialogue, items, weapons, archive records.
// Design rule (GDD section 6, revised): no repeatable or radiant side missions. Every side story is authored
// once, has its own mechanic, and leaves a permanent mark on the world.

export const WEAPONS = {
  knife: { name: 'Bowie Knife', melee: true, dmg: 55, range: 2.3, rate: 0.55 },
  revolver: { name: 'Cattleman .44', dmg: 34, head: 3, clip: 6, rate: 0.32, reload: 1.9, spread: 0.006, hip: 0.045, range: 90, sound: 'revolver', recoil: 0.035 },
  rifle: { name: 'Lever-Action Carbine', dmg: 60, head: 2.5, clip: 10, rate: 0.75, reload: 2.8, spread: 0.002, hip: 0.04, range: 220, sound: 'rifle', recoil: 0.06, zoom: 38 },
};
export const ITEMS = {
  letter: { name: "Daniel's letter", key: true, doc: 'letter' },
  manifest: { name: 'Transport manifest', key: true, doc: 'manifest' },
  idcard: { name: 'Encrypted military ID', key: true, doc: 'idcard' },
  tonic: { name: 'Health tonic', use: 'Restores health', heal: 60 },
  beans: { name: 'Canned beans', use: 'Eat', food: 35 },
  venison: { name: 'Venison', use: 'Eat', food: 25, sell: 3 },
  bread: { name: 'Fresh bread', use: 'Eat', food: 30 },
  jerky: { name: 'Beef jerky', use: 'Eat', food: 22 },
  coffee: { name: 'Hot coffee', use: 'Drink', food: 6, stam: 100, focus: 10, drink: true },
  stew: { name: 'Bowl of stew', use: 'Eat', food: 70, heal: 20 },
  pie: { name: 'Apple pie', use: 'Eat', food: 45, heal: 10 },
  steak: { name: 'Steak dinner', use: 'Eat', food: 100, heal: 35 },
  whiskey: { name: 'Shot of whiskey', use: 'Drink', food: 3, heal: 12, focus: -5, drink: true },
  sarsaparilla: { name: 'Sarsaparilla', use: 'Drink', food: 8, stam: 60, drink: true },
  hide: { name: 'Deer hide', sell: 6 },
  pelt: { name: 'Wolf pelt', sell: 10 },
};
export const SHOPS = {
  store: { name: "Dawson's General Store", owner: 'mae', buy: [
    { name: 'Revolver rounds ×12', price: 4, a: [['ammo', 'revolver', 12]] },
    { name: 'Carbine rounds ×10', price: 6, a: [['ammo', 'rifle', 10]] },
    { name: 'Canned beans', price: 2, a: [['item', 'beans', 1]] },
    { name: 'Fresh bread', price: 2, a: [['item', 'bread', 1]] },
    { name: 'Beef jerky (keeps on the trail)', price: 2, a: [['item', 'jerky', 1]] },
    { name: 'Ground coffee, one pot', price: 1, a: [['item', 'coffee', 1]] },
    { name: 'Health tonic', price: 9, a: [['item', 'tonic', 1]] },
  ] },
  saloon: { name: 'Red Lantern Saloon — kitchen & bar', owner: 'silas', buy: [
    { name: 'Bowl of stew (+health)', price: 4, a: [['item', 'stew', 1]] },
    { name: 'Steak dinner (fills you up, +health)', price: 8, a: [['item', 'steak', 1]] },
    { name: 'Apple pie', price: 3, a: [['item', 'pie', 1]] },
    { name: 'Fresh bread', price: 2, a: [['item', 'bread', 1]] },
    { name: 'Hot coffee (stamina, focus)', price: 1, a: [['item', 'coffee', 1]] },
    { name: 'Sarsaparilla', price: 1, a: [['item', 'sarsaparilla', 1]] },
    { name: 'Shot of whiskey', price: 2, a: [['item', 'whiskey', 1]] },
  ] },
  doctor: { name: "Doc Abernathy's", owner: 'doc', buy: [{ name: 'Health tonic', price: 7, a: [['item', 'tonic', 1]] }] },
};
export const DOCS = {
  letter: { title: "Daniel's letter", body: "Eli —\n\nIf you're reading this you finally came home, and I'm not here. I'm sorry I can't be angry at you in person.\n\nI found something in the old relay records up north. The Silence wasn't an accident. Somebody pulled the plug, and they're still around.\n\nBlackwell's grey-coats are paying Cole Varga's boys to move people to Saint Creek. Folks who know things about the old machines. I think I'm next.\n\nTalk to Ruth. She knows who I've been meeting.\n\n— Dan" },
  manifest: { title: 'Blackwell Industries — Transfer manifest', body: 'ORDER 7731 · AUTHORIZED: THE ASSESSOR\nCARGO: 6 VOLUNTEERS\nROUTE: Redrock Gulch → Saint Creek, Tower 9\nPROGRAM: ORACLE RESTORATION\n\n1. M. Okafor — radio technician\n2. J. Lind — schoolteacher\n3. P. Hale — machinist (deceased in transit)\n4. D. CARTER — PRIORITY. Relay records specialist.\n5. (illegible)\n6. (illegible)\n\nPayment to C. Varga on delivery: 400 FC.' },
  idcard: { title: 'Military identification', body: "CARTER, ELIAS J.\n7th Reconnaissance Company — The Ashford Line\nIMPLANT: REFLEX-II (pre-Silence pattern)\nSTATUS: ████████ [ENCRYPTED]\n\nThe card was in Varga's strongbox, wrapped in the same oilcloth as the manifest. Someone has been looking for you as well." },
  shard_billboard: { title: 'Silence Archive 1/4 — Public broadcast, 2071', body: '"This is ORACLE. Power rationing in your district begins tonight. I know this is hard. I am doing this so that more of you see the spring."\n\nThe recorder is wedged behind the billboard frame. Someone kept it for a hundred years.' },
  shard_relay: { title: 'Silence Archive 2/4 — Relay log, 2072', body: 'UNSCHEDULED COMMAND RECEIVED: SILENCE PROTOCOL\nORIGIN: HUMAN OPERATOR KEY — CONTINENTAL DEFENCE COUNCIL\n\nORACLE: "Request confirmation. This action will cost lives."\nOPERATOR: "Confirmed."\nORACLE: "Logging my objection."\n\nThe machine did not choose the Silence. It was ordered.' },
  shard_drone: { title: 'Silence Archive 3/4 — Drone flight recorder, 2188', body: 'MISSION: population survey, Blackwood Valley\nRECIPIENT: Blackwell Industries / Restoration Program\nNOTE: "Subjects with pre-Silence neural implants preferred. Military reconnaissance patterns ideal."\n\nYour implant. Daniel\'s records. Blackwell wants both.' },
  shard_bunker: { title: 'Silence Archive 4/4 — Dr. Evelyn Shaw, personal log, 2186', body: '"We told everyone ORACLE ended the world. It didn\'t. It begged us not to.\n\nIf Blackwell wakes it now, under his keys, it will do exactly what he asks. That is what frightens me. Not the machine. The hand on it."' },
};

// Speakers shown in the dialogue box
export const NAMES = { elias: 'Elias', ross: 'Sheriff Ross', mae: 'Mae Dawson', doc: 'Doc Abernathy', ruth: 'Ruth Hale', pike: 'Pike', cole: 'Cole Varga', abe: 'Abe Mercer', hank: 'Hank Rourke', hollis: 'Hollis Grey', crane: 'Jonah Crane', town: 'Townsfolk' };

// look: colours for the procedural model. at: anchor name (see entities.anchor). sched: [fromHour, toHour, anchor]
export const NPCS = [
  { id: 'ross', name: 'Sheriff Ross', faction: 'law', essential: true, hp: 160, weapon: 'revolver', look: { coat: 0x2f2a24, hat: 0x1f1a15, beard: 0x9a948c, shirt: 0x6e6450 }, sched: [[6, 23, 'sheriff'], [23, 6, 'home0']],
    talk: [['q:q_home:1', 'ross_intro'], ['q:q_blood:4', 'ross_report'], ['bounty', 'ross_fine'], ['', 'ross_idle']] },
  { id: 'silas', name: 'Silas the barkeep', faction: 'town', look: { coat: 0, hat: 0, shirt: 0xe2d8c4, pants: 0x2e2a28, skin: 0xb98a68, beard: 0x3a2a20 }, at: 'saloonKeep', barks: 'town' },
  { id: 'pruitt', name: 'Mrs. Pruitt, tailor', faction: 'town', look: { coat: 0x4a3a5a, hat: 0, shirt: 0xd8cbb0, pants: 0x3a3040, skin: 0xd8b090 }, at: 'tailorStand', barks: 'town' },
  { id: 'mae', name: 'Mae Dawson', faction: 'town', essential: true, look: { coat: 0x6b3d4a, hat: 0, shirt: 0xd9cbb0, pants: 0x4a3a3e, skin: 0xb98a68 }, sched: [[7, 21, 'store'], [21, 7, 'home1']],
    talk: [['', 'mae_hello']], shop: 'store' },
  { id: 'doc', name: 'Doc Abernathy', faction: 'town', essential: true, look: { coat: 0x22262b, hat: 0x22262b, shirt: 0xe8e4da, beard: 0xd0ccc4, skin: 0xd8b090 }, sched: [[7, 22, 'doctor'], [22, 7, 'home2']],
    talk: [['f:hollis_wait&!f:hollis_saved&!f:hollis_dead', 'doc_hollis'], ['', 'doc_hello']], shop: 'doctor' },
  { id: 'ruth', name: 'Ruth Hale', faction: 'town', essential: true, look: { coat: 0x5a6a52, hat: 0x7a6a4a, shirt: 0xc8b89a, skin: 0xc4a084, pants: 0x4f4a3c }, at: 'ruth',
    talk: [['q:q_neigh:0', 'ruth_meet'], ['', 'ruth_idle']] },
  { id: 'abe', name: 'Abe Mercer', faction: 'town', essential: true, look: { coat: 0x6a5a40, hat: 0x5a4630, beard: 0xb0a898 }, at: 'abe', unless: 'mercer_ruined',
    talk: [['done:q_rancher', 'abe_after'], ['q:q_rancher:3', 'abe_end'], ['!started:q_rancher', 'abe_start'], ['', 'abe_wait']] },
  { id: 'hollis', name: 'Hollis Grey', faction: 'town', essential: true, look: { coat: 0x3d4a5a, hat: 0x2a3340, shirt: 0xb0a890 }, at: 'hollis', unless: 'hollis_dead',
    talk: [['q:q_station:2', 'hollis_hurt'], ['q:q_station:4', 'hollis_return'], ['f:hollis_saved', 'hollis_after'], ['', 'hollis_idle']] },
  { id: 'crane', name: 'Jonah Crane', faction: 'neutral', essential: true, hp: 150, weapon: 'revolver', look: { coat: 0x15171a, hat: 0x0f1012, shirt: 0x5a2a2a, skin: 0x8a6448 }, at: 'saloon', when: 'f:crane_ready&!done:q_crane',
    talk: [['', 'crane_meet']] },
  { id: 'dep1', name: 'Deputy Tate', faction: 'law', hp: 100, weapon: 'revolver', look: { coat: 0x4a4036, hat: 0x2a221a }, patrol: [[-50, -4], [50, -4], [50, 4], [-50, 4]], barks: 'law' },
  { id: 'dep2', name: 'Deputy Ochoa', faction: 'law', hp: 100, weapon: 'rifle', look: { coat: 0x3d3a2c, hat: 0x2a221a }, patrol: [[-20, 30], [40, 30], [60, -30], [-50, -30]], barks: 'law' },
  ...[0, 1, 2, 3, 4].map((i) => ({ id: 'tf' + i, name: ['Ezra', 'Clara', 'Silas', 'Nell', 'Amos'][i], faction: 'town', hp: 60, look: { coat: [0x5a4a3a, 0, 0x3a4a5a, 0x6a4a5a, 0x4a5a3a][i], hat: [0x3a2c20, 0x8a7a5a, 0, 0x5a3a3a, 0x2a2a2a][i], shirt: [0x9a8a70, 0xb08a8a, 0x8a9aa0, 0xc0b090, 0x90a080][i] }, wander: true, barks: 'town' })),
  { id: 'pike', name: 'Pike', faction: 'blackwell', group: 'ranchGuards', hp: 110, weapon: 'rifle', look: { coat: 0x5c6166, hat: 0x2c3034, shirt: 0x3a3e42 }, at: 'ranchGate', guard: true,
    autoTalk: ['q:q_ranch:1&!f:ranch_access&!f:ranch_sneak&!f:fought_blackwell', 'pike_gate', 18], talk: [['f:ranch_access', 'pike_bribe'], ['', 'pike_idle']] },
  { id: 'bg1', name: 'Blackwell guard', faction: 'blackwell', group: 'ranchGuards', hp: 100, weapon: 'rifle', look: { coat: 0x5c6166, hat: 0x2c3034 }, patrol: 'ranchLoop', guard: true },
  { id: 'bg2', name: 'Blackwell guard', faction: 'blackwell', group: 'ranchGuards', hp: 100, weapon: 'revolver', look: { coat: 0x5c6166, hat: 0x2c3034 }, patrol: 'ranchLoop2', guard: true },
  { id: 'cole', name: 'Cole Varga', faction: 'bandit', group: 'gulch', hp: 220, weapon: 'rifle', leader: true, look: { coat: 0x6a2a1e, hat: 0x2a1a12, beard: 0x3a2a1e, shirt: 0x2a2420 }, at: 'gulchLeader',
    talk: [['f:cole_surrender&!f:cole_decided', 'cole_fate']] },
  ...[0, 1, 2, 3, 4].map((i) => ({ id: 'gb' + i, name: 'Varga gang', faction: 'bandit', group: 'gulch', hp: 80, weapon: i % 2 ? 'rifle' : 'revolver', look: { coat: [0x5a3a2a, 0x4a4a3a, 0x6a5a3a, 0x3a2a2a, 0x5a4a4a][i], hat: [0x2a1a12, 0x3a2a1a, 0, 0x1a1a1a, 0x3a3a2a][i], shirt: 0x7a5a4a }, at: 'gulch' + i, patrol: i < 2 ? 'gulchLoop' + i : null })),
  { id: 'hank', name: 'Hank Rourke', faction: 'rustler', group: 'rustlers', hp: 100, weapon: 'revolver', look: { coat: 0x7a6a4a, hat: 0x5a4a30, beard: 0x6a5a40 }, at: 'rustler0', unless: 'horses_resolved', autoTalk: ['q:q_rancher:1', 'hank_meet', 16] },
  { id: 'rs1', name: 'Rustler', faction: 'rustler', group: 'rustlers', hp: 80, weapon: 'rifle', look: { coat: 0x5a5a4a, hat: 0x3a3a2a }, at: 'rustler1', unless: 'horses_resolved' },
  { id: 'rs2', name: 'Rustler', faction: 'rustler', group: 'rustlers', hp: 80, weapon: 'revolver', look: { coat: 0x4a3a2a, hat: 0 }, at: 'rustler2', unless: 'horses_resolved' },
];

// Quest objective kinds: reach (location key), flag, clear (group), herd (stolen horses at Mercer's), any:[...]
export const QUESTS = {
  q_home: { title: 'Homecoming', kind: 'main', chapter: 1, desc: 'Eight years gone. Ride into Blackwood and find out what happened to the ranch, and to Daniel.', stages: [
    { text: 'Ride into Blackwood', obj: { reach: 'village' }, target: 'loc:village' },
    { text: 'Talk to Sheriff Ross', obj: { flag: 'met_ross' }, target: 'npc:ross' },
  ], done: [['start', 'q_ranch']] },
  q_ranch: { title: 'The Empty Ranch', kind: 'main', chapter: 1, desc: 'Blackwell Industries seized the Carter ranch. Whatever Daniel left behind might still be there.', stages: [
    { text: 'Go to the Carter Ranch', obj: { reach: 'ranch' }, target: 'loc:ranch' },
    { text: "Search the barn for Daniel's things", obj: { flag: 'found_letter' }, target: 'prop:footlocker' },
  ], done: [['start', 'q_neigh'], ['flag', 'crane_ready'], ['note', 'Someone in a black coat was asking about you at the saloon.']] },
  q_neigh: { title: 'Old Neighbours', kind: 'main', chapter: 1, desc: "Daniel's letter says to talk to Ruth Hale.", stages: [
    { text: 'Find Ruth Hale at her farm', obj: { flag: 'met_ruth' }, target: 'npc:ruth' },
  ], done: [['start', 'q_blood']] },
  q_blood: { title: 'Blood on the Road', kind: 'main', chapter: 1, desc: "Cole Varga's gang loaded Daniel into a cage wagon. Their camp is at Redrock Gulch.", stages: [
    { text: 'Ride to Redrock Gulch', obj: { reach: 'gulch' }, target: 'loc:gulch' },
    { text: "Deal with Cole Varga's gang", obj: { clear: 'gulch' }, target: 'group:gulch' },
    { text: "Search Varga's strongbox", obj: { flag: 'found_manifest' }, target: 'prop:strongbox' },
    { text: "Decide Cole Varga's fate", obj: { flag: 'cole_decided' }, target: 'npc:cole', skipIf: 'f:cole_dead' },
    { text: 'Report to Sheriff Ross', obj: { flag: 'ch1_reported' }, target: 'npc:ross' },
  ], done: [['chapterEnd', 1]] },

  q_rancher: { title: 'The Last Rancher', kind: 'side', desc: "Rustlers took Abe Mercer's last three horses. Without stock, Blackwell will have his land by winter.", stages: [
    { text: "Follow the rustlers' tracks", obj: { reach: 'rustlers' }, target: 'tracks', start: [['flag', 'tracking']] },
    { text: 'Deal with Hank Rourke', obj: { any: [{ flag: 'horses_resolved' }, { clear: 'rustlers' }] }, target: 'npc:hank', start: [['flag', 'tracking', false]] },
    { text: 'Lead the horses back to Mercer Ranch', obj: { herd: true }, target: 'loc:mercer', skipIf: 'f:horses_sold', start: [['freeHorses']] },
    { text: 'Talk to Abe Mercer', obj: { flag: 'rancher_end' }, target: 'npc:abe' },
  ] },
  q_station: { title: 'The Silent Station', kind: 'side', desc: "Old Pine Station's telegraph has gone quiet. Nobody has heard from the stationmaster in two days.", stages: [
    { text: 'Find out why Old Pine Station went silent', obj: { reach: 'station' }, target: 'loc:station' },
    { text: 'Drive off the wolves', obj: { clear: 'stationWolves' }, target: 'group:stationWolves', start: [['spawnWolves']] },
    { text: 'Help the stationmaster', obj: { any: [{ flag: 'hollis_saved' }, { flag: 'hollis_wait' }] }, target: 'npc:hollis' },
    { text: 'Get a tonic from Doc Abernathy in Blackwood', obj: { flag: 'doc_gave' }, target: 'npc:doc', skipIf: 'f:hollis_saved', start: [['timer', 300, 'hollis']] },
    { text: 'Get back to Hollis before he bleeds out', obj: { any: [{ flag: 'hollis_saved' }, { flag: 'hollis_dead' }] }, target: 'npc:hollis', skipIf: 'f:hollis_saved' },
  ], done: [['stationOutcome']] },
  q_crane: { title: 'The Bounty Hunter', kind: 'side', desc: 'A bounty hunter named Jonah Crane is carrying a warrant with your name on it.', stages: [
    { text: 'Settle things with Jonah Crane', obj: { flag: 'crane_done' }, target: 'npc:crane' },
  ] },
};

// Conditions: 'f:flag', '!f:flag', 'q:quest:stage', 'done:quest', 'started:quest', 'money>=N', 'item:id', 'bounty'. '&' joins.
export const DIALOGUE = {
  ross_intro: { lines: [
    ['ross', 'Elias Carter. Eight years and not one letter. Your mother would have had words.'],
    ['elias', "She'd have had them with you first, Will. Where's my brother?"],
    ['ross', "Daniel hasn't been seen in three weeks. And the ranch... Blackwell Industries took it. Back taxes, they said. The paper was signed in Saint Creek."]],
    choices: [
      { t: "I'm here for Daniel. Not for trouble.", a: [['flag', 'ross_calm'], ['rep', 5]], next: 'ross_intro_calm' },
      { t: 'Blackwell is going to answer for this.', a: [['flag', 'ross_wary']], next: 'ross_intro_wary' },
      { t: 'You just let them take it?', a: [['flag', 'ross_pressed']], next: 'ross_intro_press' }] },
  ross_intro_calm: { lines: [['ross', "Then we'll get along. Blackwell's men are sitting on your ranch. Talk your way past them if you can."]], next: 'ross_intro_end' },
  ross_intro_wary: { lines: [['ross', "Say that louder and you'll answer to me. This valley has had enough blood."]], next: 'ross_intro_end' },
  ross_intro_press: { lines: [['ross', "I'm one sheriff with two deputies, Elias. They came with forty rifles and a judge's seal."]], next: 'ross_intro_end' },
  ross_intro_end: { lines: [['ross', "Go and see the ranch. And Elias — whatever you became out there, don't bring it home."]], a: [['flag', 'met_ross']] },
  ross_report: { lines: [
    ['ross', "You look like a man who's been to the Gulch."],
    ['elias', "Daniel's alive. They took him to Saint Creek. Blackwell is buying people, Will."],
    ['ross', "And you brought Varga in breathing. That's more than I'd have done. His bounty's yours.", 'f:cole_jailed'],
    ['ross', 'You let Varga walk? Mercy is a fine thing until it shoots you in the back.', 'f:cole_spared'],
    ['ross', "I heard what happened to Varga after he gave up. Out there you're the law, I suppose. In here, I am. Remember that.", 'f:cole_executed'],
    ['ross', "Varga's dead, then. Can't say the valley will miss him.", 'f:cole_dead'],
    ['ross', "And Blackwell's lawyers are already howling about the shooting at your ranch. You've made a powerful enemy.", 'f:fought_blackwell'],
    ['ross', "Saint Creek is a long way, and Blackwell owns the road. You'll need money, a good horse and friends. Start here."]],
    a: [['if', 'f:cole_jailed', [['money', 40]]], ['flag', 'ch1_reported']] },
  ross_fine: { lines: [['ross', 'There is a {bounty} FC fine on your head, Elias. Pay it, or keep riding.']], choices: [
    { t: 'Pay the fine ({bounty} FC)', if: 'money>=bounty', a: [['payBounty']], next: 'ross_paid' },
    { t: "I'll come back later.", a: [] }] },
  ross_paid: { lines: [['ross', "Slate's clean. Keep it that way."]] },
  ross_idle: { lines: [['ross', "Daniel was always the clever one. You were the stubborn one. Let's hope stubborn is what's needed."]] },
  mae_hello: { lines: [['mae', "Elias Carter, as I live and breathe. I'll give you neighbour's prices — don't make me regret it."]], choices: [
    { t: 'Show me what you have.', a: [['shop', 'store']] },
    { t: "Heard anything about Old Pine Station?", if: '!started:q_station', a: [['start', 'q_station']], next: 'mae_station' },
    { t: 'Another time.', a: [] }] },
  mae_station: { lines: [['mae', "Telegraph's been quiet two days. Hollis never misses his Tuesday message. Somebody ought to ride up there."]] },
  doc_hello: { lines: [['doc', 'Try not to need me, young man. But if you do, I keep tonics on the shelf.']], choices: [
    { t: 'I need supplies.', a: [['shop', 'doctor']] }, { t: 'Goodbye, Doc.', a: [] }] },
  doc_hollis: { lines: [['elias', "Hollis Grey is bleeding out at Old Pine Station. Wolves."], ['doc', 'Good God. Take this, it will hold him until I get there. Go!']], a: [['item', 'tonic', 1], ['flag', 'doc_gave']] },
  ruth_meet: { lines: [['ruth', 'Eight years, and you walk up my porch like it is Sunday.'], ['elias', "Daniel left me a letter. He said to talk to you."]], choices: [
    { t: 'I should have come back sooner. I am sorry, Ruth.', a: [['flag', 'ruth_trust'], ['rep', 5]], next: 'ruth_warm' },
    { t: "I didn't come for a reunion.", a: [['flag', 'ruth_cold']], next: 'ruth_cold' }] },
  ruth_warm: { lines: [['ruth', '...Your mother asked me to look after him. I tried, Eli. I tried.']], next: 'ruth_info' },
  ruth_cold: { lines: [['ruth', 'No. You never did.']], next: 'ruth_info' },
  ruth_info: { lines: [
    ['ruth', "Men in grey coats came through with Cole Varga's gang. They had a wagon with a cage on it. Daniel was in it."],
    ['ruth', 'They camp at Redrock Gulch, east past the river road. Take the rifle off the wall in your head and think before you use it.'],
    ['ruth', 'Here. Tonic, and shells. Come back alive this time.', 'f:ruth_trust']],
    a: [['flag', 'met_ruth'], ['if', 'f:ruth_trust', [['item', 'tonic', 1], ['ammo', 'revolver', 12]]]] },
  ruth_idle: { lines: [['ruth', 'Bring him home, Eli.']] },
  pike_gate: { lines: [['pike', "That's far enough, cowboy. This is Blackwell Industries property."], ['elias', 'My father built that barn with his own hands.'], ['pike', 'And Mr. Blackwell bought it with paper. Paper wins.']], choices: [
    { t: 'Bribe him (20 FC)', if: 'money>=20', a: [['money', -20], ['flag', 'ranch_access']], next: 'pike_bribe' },
    { t: 'Walk away. (Come back quietly.)', a: [['flag', 'ranch_sneak']], next: 'pike_leave' },
    { t: 'Draw on him.', a: [['flag', 'fought_blackwell'], ['hostile', 'ranchGuards']] }] },
  pike_idle: { lines: [['pike', 'Move along, Carter.']] },
  pike_bribe: { lines: [['pike', "Ten minutes. Don't touch the furniture."]] },
  pike_leave: { lines: [['pike', 'Smart man. Stay on that side of the fence.']], a: [['note', 'Guards attack trespassers they see. Crouch (C) and stay out of their sight.']] },
  cole_fate: { lines: [['cole', 'Alright! Alright. I just drive the wagon. Grey coats pay, I do not ask questions.'], ['elias', 'Who is buying people?'], ['cole', 'Blackwell\'s man. Calls himself the Assessor. Says the tower in Saint Creek needs "minds". Your brother was worth ten of the others to him.']], choices: [
    { t: 'Get out of the valley. If I see you again, you are dead.', a: [['flag', 'cole_spared'], ['flag', 'cole_decided'], ['dismiss', 'cole']], next: 'cole_run' },
    { t: "You're going to the sheriff.", a: [['flag', 'cole_jailed'], ['flag', 'cole_decided'], ['dismiss', 'cole'], ['rep', 5]], next: 'cole_jail' },
    { t: 'Execute him.', a: [['flag', 'cole_executed'], ['flag', 'cole_decided'], ['kill', 'cole'], ['rep', -5]] }] },
  cole_run: { lines: [['cole', "You won't. I swear it."]] },
  cole_jail: { lines: [['elias', 'Walk. The sheriff will be glad to see you.'], ['cole', "Ross'll hang me. ...Better than you, I guess."]] },
  abe_start: { lines: [['abe', 'Elias Carter? Thought you were dead. Some days I wish I was.'], ['abe', "Rustlers took my last three horses. Blackwell won't buy a ranch with no stock, but they'll take one with no owner."]], choices: [
    { t: "I'll get them back.", a: [['start', 'q_rancher']], next: 'abe_go' },
    { t: 'Not my fight, Abe.', a: [] }] },
  abe_go: { lines: [['abe', 'Tracks went south-west, toward the hollow. Hank Rourke runs that bunch. He talks big and shoots straight.']] },
  abe_wait: { lines: [['abe', 'Any sign of my horses?']] },
  abe_end: { lines: [
    ['abe', 'My girls! You brought them back. Elias, I... Here — take my old saddle. It is the best thing I own.', '!f:horses_sold'],
    ['elias', "They're gone, Abe. Sold.", 'f:horses_sold'],
    ['abe', 'Then so am I. Blackwell can have the dirt.', 'f:horses_sold']],
    a: [['flag', 'rancher_end'], ['if', '!f:horses_sold', [['upgrade', 'saddle'], ['rep', 10]]], ['if', 'f:horses_sold', [['flag', 'mercer_ruined']]]] },
  abe_after: { lines: [['abe', 'The girls are eating me out of house and home. Best problem I have had in years.']] },
  hank_meet: { lines: [['hank', 'Turn that horse around, friend. These animals are spoken for.']], choices: [
    { t: "Cole Varga thought the same. Ask him how that went.", if: 'f:found_manifest', a: [['flag', 'horses_resolved'], ['flag', 'horses_free'], ['dismiss', 'rustlers']], next: 'hank_scared' },
    { t: 'Buy them back (30 FC)', if: 'money>=30', a: [['money', -30], ['flag', 'horses_resolved'], ['flag', 'horses_free'], ['dismiss', 'rustlers']], next: 'hank_paid' },
    { t: 'Sell them with me. We split it.', a: [['money', 45], ['flag', 'horses_resolved'], ['flag', 'horses_sold'], ['rep', -10], ['dismiss', 'rustlers'], ['removeHorses']], next: 'hank_deal' },
    { t: 'Draw.', a: [['hostile', 'rustlers']] }] },
  hank_scared: { lines: [['hank', "...You're the one from the Gulch. Take 'em. They ain't worth dying over."]] },
  hank_paid: { lines: [['hank', 'Pleasure doing business. Tell Mercer to buy a better lock.']] },
  hank_deal: { lines: [['hank', 'Ha! A man after my own heart. Here is your cut.']] },
  hollis_hurt: { lines: [['hollis', 'Wolves... got my leg two days back. Bleeding won\'t stop. Need Doc\'s tonic...']], choices: [
    { t: 'Give him your tonic.', if: 'item:tonic', a: [['item', 'tonic', -1], ['flag', 'hollis_saved']], next: 'hollis_saved' },
    { t: "Hold on. I'll ride for the Doc.", a: [['flag', 'hollis_wait']], next: 'hollis_wait' }] },
  hollis_wait: { lines: [['hollis', "Ride fast. I don't think... I have long."]] },
  hollis_return: { lines: [['elias', 'Doc sent this. Drink.']], choices: [
    { t: 'Give him the tonic.', if: 'item:tonic', a: [['item', 'tonic', -1], ['flag', 'hollis_saved'], ['timerStop']], next: 'hollis_saved' },
    { t: "(You don't have a tonic.)", if: '!item:tonic', a: [] }] },
  hollis_saved: { lines: [
    ['hollis', 'Bless you. Listen — before the wolves, a message came down the wire from Saint Creek.'],
    ['hollis', '"Transfer D. Carter. Authorization: ORACLE Restoration." And a warrant on you, Elias. Desertion. Signed by Blackwell — not the army.'],
    ['hollis', 'Keep the copy. And the handcar on the line is yours whenever you need it. Fastest way back to town.']],
    a: [['flag', 'telegraph_proof']] },
  hollis_after: { lines: [['hollis', 'Line is humming again. Handcar is ready when you are.']], choices: [
    { t: 'Take the handcar to Blackwood.', a: [['travel', 'village']] }, { t: 'Not now.', a: [] }] },
  hollis_idle: { lines: [['hollis', 'Mind the wolves out here.']] },
  crane_meet: { lines: [['crane', 'Elias Carter. Seven hundred Frontier Credits, dead or alive, for desertion from the Ashford Line.'], ['crane', 'Personally, I prefer alive. Less paperwork.']], choices: [
    { t: "That warrant is signed by Blackwell, not the army. Read the telegraph.", if: 'f:telegraph_proof', a: [['flag', 'crane_friend'], ['flag', 'crane_done'], ['complete', 'q_crane'], ['dismiss', 'crane']], next: 'crane_friend' },
    { t: 'Pay him off (50 FC)', if: 'money>=50', a: [['money', -50], ['flag', 'crane_paid'], ['flag', 'crane_done'], ['complete', 'q_crane'], ['dismiss', 'crane']], next: 'crane_paid' },
    { t: 'Settle it in the street.', a: [['start', 'q_crane'], ['duel']] },
    { t: 'Not today.', a: [['start', 'q_crane']] }] },
  crane_friend: { lines: [['crane', '...Well, well. I do not work for liars. We will meet again, Carter. Maybe on the same side.']] },
  crane_paid: { lines: [['crane', 'Consider it a head start. A short one.']] },
};

export const BARKS = {
  town: { good: ['Morning, Mr. Carter.', 'Good to have a Carter back.', 'Heard you are looking for Daniel. Good luck.'], bad: ['Stay away from me.', "Don't want no trouble.", 'Murderer...'], any: ['Fine weather.', 'Blackwell men were in the saloon again.', 'Price of flour is a crime.'] },
  law: { good: ['Evening, Carter.', 'Keep the peace.'], bad: ['Watching you, Carter.', 'Hands where I can see them.'], any: ['Quiet day.'] },
};

// Chapter 2 content lives in data2.js and joins the same tables.
Object.assign(ITEMS, ITEMS2); Object.assign(SHOPS, SHOPS2); Object.assign(DOCS, DOCS2); Object.assign(NAMES, NAMES2);
Object.assign(QUESTS, QUESTS2); Object.assign(DIALOGUE, DIALOGUE2); Object.assign(BARKS, BARKS2); NPCS.push(...NPCS2);
QUESTS.q_blood.done.push(['start', 'q_c2_sleep']);
NPCS.find((n) => n.id === 'ross').talk.splice(2, 0, ['q:q_c2_sleep:0', 'ross_ch2']);
