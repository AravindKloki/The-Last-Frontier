// Chapter 2 — Survival. Seven main missions, each built around a mechanic used nowhere else in the game:
//  7 A Place to Sleep      — gather, build and rest: Elias's camp becomes a permanent rest/cook/save point
//  8 The First Contract    — tail a collector who stops to look back; being seen changes how Dry Creek greets you
//  9 Broken Railway        — timed repair under fire, then a train set-piece that either crosses or plunges
// 10 The Hunters           — night stealth against hounds that smell you when the wind blows your way
// 11 A Dangerous Trade     — a negotiation that turns into a wagon escort; the smuggler can die and the trail survives
// 12 The Blackwood Outpost — scout, cut the generator or face the siren and its reinforcements, steal the ledger
// 13 Into the Canyon       — horseback chase of a courier; catch him and the depot sleeps, lose him and it wakes
export const ITEMS2 = {
  cooked: { name: 'Cooked venison', use: 'Eat', food: 60 },
  collar: { name: 'Hunter tracking collar', key: true, doc: 'collar' },
  hledger: { name: "Hunters' bounty list", key: true, doc: 'hledger' },
  oledger: { name: 'Outpost 3 shipping ledger', key: true, doc: 'oledger' },
  vnote: { name: "Vance's route notes", key: true, doc: 'vnote' },
  pulse: { name: 'Pulse cell', key: true, doc: 'pulse' },
};
export const SHOPS2 = {
  post: { name: 'Hayes Trading Post', owner: 'martha', buy: [
    { name: 'Revolver rounds ×12', price: 3, a: [['ammo', 'revolver', 12]] },
    { name: 'Carbine rounds ×10', price: 5, a: [['ammo', 'rifle', 10]] },
    { name: 'Canned beans', price: 2, a: [['item', 'beans', 1]] },
    { name: 'Health tonic', price: 8, a: [['item', 'tonic', 1]] },
  ] },
};
export const DOCS2 = {
  collar: { title: 'Tracking collar', body: 'A steel collar with a pulsing green light. Stamped inside the clasp: a black triangle within a ring.\n\nNo maker\'s name. No serial. Whoever builds these does not want to be found.' },
  hledger: { title: "Hunters' bounty list", body: 'LIVE CAPTURE ONLY — paid on delivery to the Assessor\'s agents.\n\n• T. Hayes, Willow Flats — implant (farm-pattern) — 60 FC\n• R. Okoye, Blackwood — implant (medical) — 80 FC\n• E. CARTER — implant (REFLEX, military) — 900 FC. DO NOT DAMAGE THE HEAD.\n\nCollars & hounds supplied. Return unused collars to Outpost 3.' },
  vnote: { title: "Vance Lowry's route notes", body: 'Guns come up from the canyon on the 1st and 15th. Grey coats sign at Outpost 3 (the Quartermaster). I never see who loads them. Crates have that ring-and-triangle mark.\n\nBlackwell isn\'t the source. Blackwell is a customer.' },
  oledger: { title: 'Outpost 3 — shipping ledger', body: 'RECEIVED via Diablo Canyon depot:\n  40 × pulse carbine (to Varga, Kessler, Hunters, others)\n  12 × tracking collar\n   3 × drone core (to Saint Creek, Tower 9)\n\nSUPPLIER: ▲ — no name on any paper.\nNOTE: Courier rides at dawn with the depot key. Depot does not open without it.' },
  pulse: { title: 'Pulse cell', body: 'A sealed energy cell the size of a fist, still warm. Pre-Silence technology — but new. Machined last year.\n\nSomeone is building the old world\'s weapons again, and handing them to every gang on the frontier.' },
  depotlog: { title: 'Depot manifest — Diablo Canyon', body: 'DISTRIBUTION — DO NOT RETAIN\n  Varga gang (Blackwood) ...... 6 carbines  ✔\n  Kessler (Dry Creek) ......... 4 carbines  ✔\n  The Hunters ................. collars, hounds  ✔\n  Blackwell Industries ........ drone cores, Tower 9  ✔\n  Red Hand (Southern Wastes) .. 20 carbines — pending\n  Ash Riders (Old Highway) .... 20 carbines — pending\n\nAuthorised: ▲\n\nEvery gang that ever shot at you was armed from this one box canyon. And Blackwell is only one of the buyers.' },
};
export const NAMES2 = { martha: 'Martha Hayes', tom: 'Tom Hayes', wade: 'Wade Kessler', bram: 'Bram', vance: 'Vance Lowry', qm: 'Quartermaster', courier: 'Courier', settler: 'Settler' };

const grey = { coat: 0x5c6166, hat: 0x2c3034, shirt: 0x3a3e42 }, mask = { coat: 0x3a3a3a, hat: 0x141414, shirt: 0x2a2a2a, beard: 0x141414 };
export const NPCS2 = [
  { id: 'martha', name: 'Martha Hayes', faction: 'town', essential: true, look: { coat: 0x6a4a3a, hat: 0x5a4a36, shirt: 0xc8b494, skin: 0xb88a68, pants: 0x4a3a30, hair: 0x6a6a6a }, at: 'martha', when: 'done:q_blood',
    talk: [['q:q_c2_contract:0', 'martha_meet'], ['q:q_c2_contract:3', 'martha_paid'], ['q:q_c2_rail:4', 'martha_rail'], ['q:q_c2_hunt:4', 'martha_hunt'], ['q:q_c2_trade:0', 'martha_trade_hint'], ['', 'martha_idle']], shop: 'post' },
  ...[0, 1].map((i) => ({ id: 'set' + i, name: ['Pete', 'Lena'][i], faction: 'town', hp: 60, look: { coat: [0x6a5a40, 0x5a4a5a][i], hat: [0x4a3a28, 0x7a6a50][i], shirt: 0xb0a080 }, when: 'done:q_blood', barks: 'settler',
    patrol: [[[70, -186], [110, -186], [110, -214], [70, -214]], [[84, -230], [60, -240], [96, -250]]][i] })),
  ...[0, 1].map((i) => ({ id: 'dcg' + i, name: 'Dry Creek guard', faction: 'town', hp: 90, weapon: 'rifle', look: { coat: 0x6a5a3a, hat: 0x3a2a1a, shirt: 0x8a7a5a }, when: 'f:drycreek_allies', at: ['settleGate0', 'settleGate1'][i], barks: 'drycreek' })),
  // 8 · The First Contract
  { id: 'bram', name: 'Bram', faction: 'outlaw', group: 'drycreek', hp: 80, weapon: 'revolver', look: { coat: 0x7a5a3a, hat: 0x3a2a18, shirt: 0x9a8a6a }, ai: 'path', path: 'bram', pathWhen: 'q:q_c2_contract:1', pathDone: 'bram_arrived',
    at: () => (G2().flags.bram_arrived ? 'dc3' : 'bramStart'), when: 'started:q_c2_contract&!f:wade_decided', guard: true, zone: ['drycreek', 26] },
  { id: 'wade', name: 'Wade Kessler', faction: 'outlaw', group: 'drycreek', hp: 190, weapon: 'rifle', leader: true, surrender: 'wade_surrender', look: { coat: 0x4a3a2a, hat: 0x1a1410, beard: 0x5a4030, shirt: 0x6a2a2a }, at: 'dc0', when: 'started:q_c2_contract',
    guard: true, zone: ['drycreek', 26], autoTalk: ['q:q_c2_contract:2&!f:bram_spotted&!f:wade_talked', 'wade_talk', 15], talk: [['f:wade_surrender&!f:wade_decided', 'wade_fate'], ['q:q_c2_contract:2&!f:bram_spotted&!f:wade_talked', 'wade_talk']] },
  ...[1, 2].map((i) => ({ id: 'dcb' + i, name: 'Dry Creek boy', faction: 'outlaw', group: 'drycreek', hp: 80, weapon: i % 2 ? 'revolver' : 'rifle', look: { coat: [0, 0x5a4a3a, 0x4a4a3a][i], hat: [0, 0x3a2a1a, 0][i], shirt: 0x7a6a4a }, at: 'dc' + i, when: 'started:q_c2_contract', guard: true, zone: ['drycreek', 26] })),
  // 9 · Broken Railway
  ...[0, 1, 2, 3].map((i) => ({ id: 'sab' + i, name: 'Masked saboteur', faction: 'blackwell', group: 'saboteurs', hp: 85, weapon: i % 2 ? 'rifle' : 'revolver', look: mask, hostile: true, at: 'sab' + i, when: 'started:q_c2_rail&!done:q_c2_rail', patrol: i < 2 ? 'sabLoop' + i : null })),
  ...[0, 1, 2].map((i) => ({ id: 'sw' + i, name: 'Masked saboteur', faction: 'blackwell', group: 'saboteurs2', hp: 80, weapon: i % 2 ? 'rifle' : 'revolver', look: mask, hostile: true, hunt: true, at: 'sw' + i, when: 'f:sab_wave&!done:q_c2_rail' })),
  // 10 · The Hunters
  { id: 'tom', name: 'Tom Hayes', faction: 'town', essential: true, look: { coat: 0, hat: 0, shirt: 0xa89a7a, pants: 0x4a4038, skin: 0xc49a76, hair: 0x5a3a20 }, at: 'cage', pose: 'injured', despawn: true, when: 'started:q_c2_hunt&!f:tom_free' },
  { id: 'tomf', name: 'Tom Hayes', faction: 'town', essential: true, look: { coat: 0, hat: 0, shirt: 0xa89a7a, pants: 0x4a4038, skin: 0xc49a76, hair: 0x5a3a20 }, at: 'cage', ai: 'follow', despawn: true, when: 'f:tom_free&!f:tom_safe' },
  { id: 'tom2', name: 'Tom Hayes', faction: 'town', essential: true, look: { coat: 0x5a4a3a, hat: 0x6a5a40, shirt: 0xa89a7a, pants: 0x4a4038, skin: 0xc49a76 }, at: 'tomHome', when: 'f:tom_safe', talk: [['', 'tom_home']] },
  ...[0, 1, 2, 3].map((i) => ({ id: 'hun' + i, name: 'Hunter', faction: 'hunter', group: 'hunters', hp: 95, weapon: i === 3 ? 'revolver' : 'rifle', look: { coat: [0x4a5a3a, 0x5a4a32, 0x3a4a3a, 0x6a5a40][i], hat: [0x2a3020, 0x3a2a18, 0, 0x2a2a20][i], shirt: 0x5a5040, beard: i % 2 ? 0x3a2a1a : undefined },
    at: 'hun' + i, patrol: i < 2 ? 'hunLoop' + i : null, guard: true, zone: ['hunters', 34], when: 'started:q_c2_hunt' })),
  // 11 · A Dangerous Trade
  { id: 'vance', name: 'Vance Lowry', faction: 'neutral', essential: true, look: { coat: 0x2a3a4a, hat: 0x1a2028, shirt: 0xc0b8a0, beard: 0x8a7a6a }, at: 'vanceSpot', despawn: true, when: 'started:q_c2_trade&!f:escort_go',
    talk: [['!f:escort_go', 'vance_meet']] },
  { id: 'vance2', name: 'Vance Lowry', faction: 'neutral', hp: 160, look: { coat: 0x2a3a4a, hat: 0x1a2028, shirt: 0xc0b8a0, beard: 0x8a7a6a }, at: 'wagonStart', ai: 'wagon', path: 'wagon', when: 'f:escort_go&!f:vance_dead&!f:vance_gone',
    talk: [['f:escort_done&!f:vance_told', 'vance_tell']] },
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: 'amb' + i, name: 'Blackwell agent', faction: 'blackwell', group: 'ambush', hp: 85, weapon: i % 3 ? 'revolver' : 'rifle', look: grey, hostile: true, hunt: true, at: 'amb' + i, when: (i < 3 ? 'f:ambush1' : 'f:ambush2') + '&!done:q_c2_trade' })),
  // 12 · The Blackwood Outpost
  ...[0, 1, 2, 3, 4, 5].map((i) => ({ id: 'og' + i, name: 'Outpost guard', faction: 'blackwell', group: 'outpost', hp: 100, weapon: i % 2 ? 'revolver' : 'rifle', look: grey, guard: true, zone: ['outpost', 34], at: 'og' + i, patrol: i < 3 ? 'opLoop' + i : null, when: 'started:q_c2_outpost' })),
  { id: 'qm', name: 'Quartermaster', faction: 'blackwell', group: 'outpost', hp: 110, weapon: 'revolver', look: { coat: 0x3a3e42, hat: 0x1a1c1e, shirt: 0xd0ccc4, beard: 0x8a8a8a }, guard: true, zone: ['outpost', 34], at: 'qmSpot', when: 'started:q_c2_outpost' },
  ...[0, 1, 2, 3].map((i) => ({ id: 'or' + i, name: 'Blackwell rider', faction: 'blackwell', group: 'outpostR', hp: 95, weapon: i % 2 ? 'revolver' : 'rifle', look: grey, hostile: true, hunt: true, at: 'or' + i, when: 'f:outpost_reinf&!done:q_c2_outpost' })),
  // 13 · Into the Canyon
  { id: 'courier', name: 'Courier', faction: 'blackwell', hp: 70, look: { coat: 0x3a3e42, hat: 0x2c3034, shirt: 0x8a8a7a }, at: 'courierStart', ai: 'rider', path: 'canyon', pathWhen: 'f:courier_go', when: 'started:q_c2_canyon&!f:courier_done' },
  ...[0, 1, 2, 3].map((i) => ({ id: 'dg' + i, name: 'Depot guard', faction: 'blackwell', group: 'depot', hp: 100, weapon: i % 2 ? 'revolver' : 'rifle', look: grey, guard: true, zone: ['depot', 28], at: 'dg' + i, patrol: i === 0 ? 'depotLoop' : null, when: 'started:q_c2_canyon' })),
];
// late-bound access to the shared state (data modules load before util users)
import { G } from './util.js';
const G2 = () => G;

export const QUESTS2 = {
  q_c2_sleep: { title: 'A Place to Sleep', kind: 'main', chapter: 2, desc: "Blackwell owns the ranch and the hotel wants coin you don't have. Make a camp of your own at Lone Pine, up the hill from the old Carter land.", stages: [
    { text: 'Ride to Lone Pine', obj: { reach: 'camp' }, target: 'loc:camp' },
    { text: 'Gather firewood ({wood}/3)', obj: { n: ['wood', 3] }, target: 'fn:wood' },
    { text: 'Make camp', obj: { flag: 'camp_built' }, target: 'prop:campSite' },
    { text: 'Sleep until morning', obj: { flag: 'slept' }, target: 'prop:bedroll' },
  ], done: [['start', 'q_c2_contract'], ['journal', 'Lone Pine is home for now. I can sleep, cook and save there. Ruth says Martha Hayes at Willow Flats is hiring guns.']] },
  q_c2_contract: { title: 'The First Contract', kind: 'main', chapter: 2, desc: 'Martha Hayes holds Willow Flats together. Someone is squeezing her settlers dry.', stages: [
    { text: 'Find Martha Hayes at Willow Flats', obj: { flag: 'met_martha' }, target: 'npc:martha' },
    { text: 'Follow Bram to his boss — stay out of sight when he looks back', obj: { flag: 'bram_arrived' }, target: 'npc:bram' },
    { text: 'Deal with Wade Kessler at Dry Creek', obj: { any: [{ flag: 'wade_decided' }, { clear: 'drycreek' }] }, target: 'npc:wade' },
    { text: 'Collect your pay from Martha', obj: { flag: 'contract_paid' }, target: 'npc:martha' },
  ], done: [['start', 'q_c2_rail']] },
  q_c2_rail: { title: 'Broken Railway', kind: 'main', chapter: 2, desc: "The Fort Ashby supply train is due at Coyote Trestle. Without it, Willow Flats won't see the spring.", stages: [
    { text: 'Ride to Coyote Trestle', obj: { reach: 'trestle' }, target: 'loc:trestle' },
    { text: 'Drive off the saboteurs', obj: { clear: 'saboteurs' }, target: 'group:saboteurs', start: [['sync']] },
    { text: 'Repair the trestle before the train arrives ({rails}/3)', obj: { any: [{ flag: 'trestle_fixed' }, { flag: 'train_coming' }] }, target: 'fn:repair', start: [['timer', 150, 'train']] },
    { text: 'Watch the train cross', obj: { flag: 'train_passed' }, target: 'loc:trestle', start: [['timerStop'], ['train']] },
    { text: 'Report to Martha', obj: { flag: 'rail_reported' }, target: 'npc:martha' },
  ], done: [['start', 'q_c2_hunt']] },
  q_c2_hunt: { title: 'The Hunters', kind: 'main', chapter: 2, desc: "Tom Hayes went hunting north and didn't come back. Men with collared hounds took him.", stages: [
    { text: "Find the Hunters' Lodge in the northern woods", obj: { reach: 'hunters', r: 75 }, target: 'loc:hunters', start: [['sync']] },
    { text: "Free Tom — keep downwind of the hounds", obj: { flag: 'tom_free' }, target: 'prop:cage' },
    { text: "Search the lodge", obj: { flag: 'found_hledger' }, target: 'prop:hunterLedger' },
    { text: 'Get Tom clear of the woods', obj: { flag: 'tom_safe' }, target: 'npc:tomf' },
    { text: 'Return to Martha', obj: { flag: 'hunt_reported' }, target: 'npc:martha' },
  ], done: [['start', 'q_c2_trade']] },
  q_c2_trade: { title: 'A Dangerous Trade', kind: 'main', chapter: 2, desc: "Every gang in the valley carries the same new rifles. A smuggler named Vance Lowry sells them out of Cutter's Mill.", stages: [
    { text: "Ride to Cutter's Mill", obj: { reach: 'mill' }, target: 'loc:mill' },
    { text: 'Talk to Vance Lowry', obj: { flag: 'escort_go' }, target: 'npc:vance' },
    { text: "Protect Vance's wagon to the ranch road", obj: { any: [{ flag: 'escort_done' }, { flag: 'vance_dead' }] }, target: 'npc:vance2' },
    { text: 'Hear what Vance knows', obj: { flag: 'vance_told' }, target: 'npc:vance2', skipIf: 'f:vance_dead' },
    { text: "Search Vance's wagon", obj: { flag: 'vance_told' }, target: 'fn:vanceWagon', skipIf: '!f:vance_dead' },
  ], done: [['start', 'q_c2_outpost']] },
  q_c2_outpost: { title: 'The Blackwood Outpost', kind: 'main', chapter: 2, desc: "Every crate passes through Blackwell's Outpost 3 and its Quartermaster. His ledger will say where they come from.", stages: [
    { text: 'Scout the outpost from the ridge', obj: { reach: 'outpostRidge' }, target: 'loc:outpostRidge', start: [['sync']] },
    { text: "Steal the ledger from the Quartermaster's office", obj: { flag: 'got_oledger' }, target: 'prop:ledger' },
    { text: 'Get clear of the outpost', obj: { far: ['outpost', 140] }, target: 'loc:outpostRidge' },
  ], done: [['start', 'q_c2_canyon']] },
  q_c2_canyon: { title: 'Into the Canyon', kind: 'main', chapter: 2, desc: 'A courier carries the depot key into Diablo Canyon at dawn. Whatever is supplying the frontier is waiting at the end of it.', stages: [
    { text: 'Ride to the mouth of Diablo Canyon', obj: { reach: 'canyon' }, target: 'loc:canyon', start: [['sync']] },
    { text: 'Stop the courier before he reaches the depot', obj: { any: [{ flag: 'courier_done' }] }, target: 'npc:courier', start: [['flag', 'courier_go']] },
    { text: 'Deal with the depot guards', obj: { clear: 'depot' }, target: 'group:depot' },
    { text: "Open the supplier's crate", obj: { flag: 'depot_opened' }, target: 'prop:depotCrate' },
  ], done: [['chapterEnd', 2]] },
};

export const DIALOGUE2 = {
  ross_ch2: { lines: [['ross', "You'll want a roof. The hotel wants coin, and Blackwell has your ranch. There's the old lookout above it — Lone Pine. Nobody bothers a man up there."]] },
  martha_meet: { lines: [
    ['martha', "So you're the Carter boy who walked into Redrock Gulch and walked out again. I'm Martha Hayes. I keep this place breathing."],
    ['martha', "Every Friday a man named Bram rides in from Dry Creek with his hand out. 'Protection.' Pay, or your well gets poisoned. Last month it was the Lindqvist barn."],
    ['elias', 'Who does Bram answer to?'],
    ['martha', "That's what I'm paying you to find out. Sixty Frontier Credits. He's collecting right now — follow him home. Don't let him see you."]],
    choices: [
      { t: "Sixty it is. I'll follow him.", a: [['flag', 'met_martha']], next: 'martha_go' },
      { t: 'Make it eighty.', a: [['flag', 'met_martha'], ['flag', 'martha_haggled']], next: 'martha_haggle' }] },
  martha_go: { lines: [['martha', "He's at the pump. Give him a head start. And Carter — he stops and looks behind him. Every time."]] },
  martha_haggle: { lines: [['martha', "Eighty, if you bring my settlers peace and not a war. Sixty if you bring me bodies. Go — he's leaving."]] },
  martha_paid: { lines: [
    ['martha', "Kessler's done squeezing us, then. Here's your money.", '!f:drycreek_allies'],
    ['martha', "You turned Kessler's boys into my guards? Lord. I don't know whether to pay you or have you committed. Both, maybe.", 'f:drycreek_allies'],
    ['martha', 'And Carter — there is worse coming. The supply train from Fort Ashby crosses Coyote Trestle tonight, and I hear men were seen pulling spikes.']],
    a: [['flag', 'contract_paid'], ['if', 'f:martha_haggled&!f:wade_dead', [['money', 80]]], ['if', '!f:martha_haggled', [['money', 60]]], ['if', 'f:martha_haggled&f:wade_dead', [['money', 60]]], ['if', 'f:drycreek_allies', [['rep', 10]]]] },
  martha_rail: { lines: [
    ['martha', "I heard the whistle all the way from here. The flour's on the wagons. You've fed sixty families, Elias.", 'f:train_saved'],
    ['martha', "We saw the smoke. The whole train, in the wash. ...It isn't your fault. It's whoever pulled those rails.", 'f:train_wrecked'],
    ['martha', 'My store is open to you. Neighbour prices — real ones.', 'f:train_saved'],
    ['martha', "Now I need you again, and it's my own blood this time. My Tom went hunting north three days ago. Pete came back alone, babbling about men with glowing collars on their dogs."]],
    a: [['flag', 'rail_reported'], ['if', 'f:train_saved', [['flag', 'post_open'], ['money', 25]]]] },
  martha_hunt: { lines: [
    ['martha', "Tom's home. He's home. Elias... anything you need, ever.", '!f:tom_wounded'],
    ['martha', "They shot him in that cage when the alarm went up. Doc says he'll walk again. Eventually.", 'f:tom_wounded'],
    ['elias', "The Hunters had a bounty list. Tom was on it. So am I. Somebody calling himself the Assessor pays for people with implants."],
    ['martha', "And their rifles are the same new make Kessler's boys carry. There's a smuggler at Cutter's Mill — Vance Lowry. He sells to anyone. Ask him where they come from."]],
    a: [['flag', 'hunt_reported'], ['money', 30]] },
  martha_trade_hint: { lines: [['martha', "Cutter's Mill, west past your father's land. Vance Lowry. Don't trust him further than you can throw his wagon."]] },
  martha_idle: { lines: [['martha', "Willow Flats doesn't forget a friend. Or an enemy."]], choices: [
    { t: 'Show me your goods.', if: 'f:post_open', a: [['shop', 'post']] }, { t: 'Take care, Martha.', a: [] }] },
  wade_talk: { lines: [
    ['wade', "Well, well. The Carter gunhand. Bram said nobody followed him. Bram's an idiot, but I'm not."],
    ['elias', "Willow Flats is done paying you, Kessler."],
    ['wade', "You think this is my idea? Blackwell pays me double what those farmers do — to squeeze them off that land. I'm just the hand. The hand gets paid."]],
    choices: [
      { t: 'Then work for the hand that feeds honest. Martha pays wages. Guard the Flats.', a: [['flag', 'wade_talked'], ['flag', 'drycreek_allies'], ['flag', 'wade_decided'], ['dismiss', 'drycreek'], ['rep', 10]], next: 'wade_ally' },
      { t: 'Leave the valley tonight. All of you.', a: [['flag', 'wade_talked'], ['flag', 'drycreek_gone'], ['flag', 'wade_decided'], ['dismiss', 'drycreek']], next: 'wade_go' },
      { t: 'Draw.', a: [['flag', 'wade_talked'], ['hostile', 'drycreek']] }] },
  wade_ally: { lines: [['wade', "...Honest wages. My mother would laugh herself to death. Fine, Carter. But if Blackwell comes for us, you're standing in front."]] },
  wade_go: { lines: [['wade', "You're making a powerful enemy for a few farmers. Boys — saddle up."]] },
  wade_fate: { lines: [['wade', "Enough! Enough. You win."], ['wade', "Those new rifles? Came from a Blackwell outpost. Not Blackwell-made, though. Some mark on the crates — a triangle in a ring."]], choices: [
    { t: "Hand over what Blackwell paid you, and ride.", a: [['money', 35], ['flag', 'drycreek_gone'], ['flag', 'wade_decided'], ['dismiss', 'drycreek']], next: 'wade_go' },
    { t: 'Ride. Now.', a: [['flag', 'drycreek_gone'], ['flag', 'wade_decided'], ['dismiss', 'drycreek'], ['rep', 5]], next: 'wade_go' },
    { t: 'Execute him.', a: [['flag', 'wade_dead'], ['flag', 'wade_decided'], ['kill', 'wade'], ['rep', -10]] }] },
  tom_freed: { lines: [['tom', 'Who — Carter? Ma sent you? They were going to sell me, mister. Like a calf.'], ['elias', "Stay behind me and keep quiet. We're walking out."]] },
  tom_safe: { lines: [['tom', "I know these woods from here. I'll make it home. Thank you — I mean it."]] },
  tom_home: { lines: [['tom', "Ma won't let me out of her sight. Can't say I mind."]] },
  vance_meet: { lines: [
    ['vance', "Carter. Your face is on a lot of paper. Some of it says 'reward', some says 'do not damage'. Interesting man."],
    ['elias', 'Where do your rifles come from, Lowry?'],
    ['vance', "Information costs more than guns. Eighty credits — or a favour. Blackwell's grey coats have been sniffing round my mill. I'm moving my stock tonight. Ride with me to the ranch road and I'll tell you everything."]],
    choices: [
      { t: 'Ride. Let us go.', a: [['flag', 'escort_go'], ['sync']], next: 'vance_go' },
      { t: 'Pay 80 FC — and you still need an escort.', if: 'money>=80', a: [['money', -80], ['flag', 'vance_paid'], ['flag', 'escort_go'], ['sync']], next: 'vance_go' },
      { t: 'Show him the hunters\' collar. "Recognise this mark?"', if: 'item:collar', a: [['flag', 'vance_collar'], ['flag', 'escort_go'], ['sync']], next: 'vance_collar' }] },
  vance_go: { lines: [['vance', "My wagon's out front. Keep them off me, and keep up."]] },
  vance_collar: { lines: [['vance', "...Where did you get that? Put it away. Not here. Walk with my wagon, and I'll talk on the road."]] },
  vance_tell: { lines: [
    ['vance', "Alright. A deal's a deal."],
    ['vance', "The guns come up out of Diablo Canyon twice a month. Grey coats sign for them at Outpost 3 — the Quartermaster keeps the ledger."],
    ['vance', "But here's the thing, Carter. Blackwell doesn't make them. Blackwell BUYS them. Same as me, same as the Hunters. Whoever's at the bottom of that canyon is arming everybody."],
    ['vance', "Take my route notes. I'm going south, far south, before anyone asks me what I just told you."]],
    a: [['flag', 'vance_told'], ['item', 'vnote', 1], ['flag', 'vance_gone'], ['dismiss', 'vance2']] },
};

export const BARKS2 = {
  settler: { good: ['Martha says you are a good man.', 'Thank you, Mr. Carter.'], bad: ['Keep your guns away from my children.'], any: ['Well water tastes of copper again.', 'Kessler took my last calf.', 'Spring planting soon, God willing.'] },
  drycreek: { good: ['Honest work. Feels strange.', 'Quiet night, boss.'], bad: ['Watching you, Carter.'], any: ['Blackwell rides by, we wave our rifles.'] },
};
