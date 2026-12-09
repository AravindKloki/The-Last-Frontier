// Everyday life. Every town gets residents with a name, a home, a job and a daily routine (entities.js runs the
// `sched` timetable: walk to the place for this hour; a stop marked 'in' means indoors, so they vanish once home).
// Shopkeepers open and close, farmers work the fields by day, drinkers drift to the saloon at dusk, children
// play in the street until they are called in, and the north gathers round its fire. Routines keep running when
// the player is far away (they skip ahead), so a town is always where its people's day has taken it.
import * as THREE from '../vendor/three.module.min.js';
import { rng } from './util.js';
import { LOC, PROPS, heightAt } from './world.js';
import { NPCS, BARKS } from './data.js';
import { addTA } from './i18n.js';

const R = rng(4242);
const pt = (v) => (typeof v === 'function' ? v() : v);
let n = 0;
// anchor names resolve through PROPS lazily (the town props exist only once the world is built);
// a fixed point per resident (jitter is chosen once so they always return to the same spot)
function spot(fn) { const dx = (R() - 0.5) * 4, dz = (R() - 0.5) * 4, k = 'lf' + n++; Object.defineProperty(PROPS, k, { get: () => { const p = pt(fn); return new THREE.Vector3(p.x + dx, heightAt(p.x + dx, p.z + dz), p.z + dz); }, configurable: true }); return k; }

const ROUTINES = {
  shop: (a) => [[7, 12, a.work], [12, 13, a.lunch], [13, 19, a.work], [19, 22, a.evening], [22, 7, a.home, 'in']],
  farm: (a) => [[5, 11, a.field], [11, 12, a.home], [12, 18, a.field], [18, 21, a.evening], [21, 5, a.home, 'in']],
  drift: (a) => [[9, 15, a.street], [15, 17, a.lunch], [17, 2, a.evening], [2, 9, a.home, 'in']],
  kid: (a) => [[8, 12, a.street], [12, 13, a.home], [13, 19, a.field], [19, 8, a.home, 'in']],
  elder: (a) => [[8, 11, a.home], [11, 16, a.lunch], [16, 20, a.evening], [20, 8, a.home, 'in']],
  watch: (a) => [[6, 14, a.work], [14, 22, a.street], [22, 6, a.home, 'in']],
};
const COATS = [0x5a4a3a, 0x3a4a5a, 0x6a4a5a, 0x4a5a3a, 0x6b5a44, 0x2f3a44, 0x7a5a48, 0x4e4038, 0x58606a, 0x6a3a34];
const SHIRTS = [0x9a8a70, 0xb08a8a, 0x8a9aa0, 0xc0b090, 0x90a080, 0xd8cbb0, 0xa89880, 0xc8c0a8];
const SKIN = [0xc49a76, 0xb98a68, 0xd8b090, 0x8a6448, 0xa87a58, 0x6e4c34];
const MEN = ['Hank', 'Ezekiel', 'Walt', 'Jeb', 'Otis', 'Rufus', 'Cyrus', 'Luther', 'Abner', 'Gideon', 'Moses', 'Tobias', 'Virgil', 'Wade', 'Elmer', 'Homer', 'Jasper', 'Levi', 'Murray', 'Ike'];
const WOMEN = ['Abigail', 'Hattie', 'Lottie', 'Opal', 'Ida', 'Josephine', 'Mabel', 'Ada', 'Cora', 'Delia', 'Eula', 'Faye', 'Greta', 'Iris', 'Lula', 'Minnie', 'Pearl', 'Rosa', 'Tess', 'Vera'];
const KIDS = ['Billy', 'Sadie', 'Tommy', 'Nellie', 'Jimmy', 'Daisy'];

function resident(town, job, i, places) {
  const kid = job === 'kid', f = kid ? i % 2 === 1 : R() < 0.45;
  const name = kid ? KIDS[i % KIDS.length] : (f ? WOMEN : MEN)[(R() * 20) | 0];
  const a = {};
  for (const [k, v] of Object.entries(places)) a[k] = Array.isArray(v) ? spot(v[(R() * v.length) | 0]) : spot(v);
  return {
    id: `lf_${town}_${i}`, dressKey: `lf_${town}_${i}`, name, sex: f ? 'f' : 'm', faction: 'town', hp: kid ? 40 : 60,
    look: { coat: COATS[(R() * COATS.length) | 0], hat: R() < 0.6 ? COATS[(R() * COATS.length) | 0] : 0, shirt: SHIRTS[(R() * SHIRTS.length) | 0], skin: SKIN[(R() * SKIN.length) | 0], beard: !f && !kid && R() < 0.4 ? 0x5a4a3a : undefined },
    scale: kid ? 0.72 : undefined, sched: ROUTINES[job](a), barks: town === 'saint' ? 'city' : town === 'north' ? 'north' : town === 'flats' ? 'settler' : 'town',
  };
}

function addResidents() {
  const V = (x, z) => () => ({ x, z });
  // ---- Blackwood ----
  const bw = {
    home: [() => PROPS.homes[0], () => PROPS.homes[1], () => PROPS.homes[2], () => PROPS.homes[3], () => PROPS.homes[4]],
    work: [() => PROPS.store, () => PROPS.doctor, () => PROPS.sheriff, V(-30, -8), V(30, 8), V(-14, 62)],
    lunch: [() => PROPS.saloon, V(6, 2), V(-8, -3)],
    evening: [() => PROPS.saloon, V(-14, 60), V(18, -4)],
    street: [V(-40, 1), V(-20, -2), V(0, 3), V(20, -1), V(40, 2), V(48, -6)],
    field: [V(-90, 40), V(-70, -50), V(80, 40), V(90, -40), V(-40, 80)],
  };
  const bwJobs = ['shop', 'shop', 'farm', 'farm', 'drift', 'drift', 'kid', 'kid', 'elder', 'watch', 'farm', 'shop'];
  // ---- Willow Flats ----
  const wf = LOC.settle, W = (dx, dz) => V(wf.x + dx, wf.z + dz);
  const fl = {
    home: [0, 1, 2, 3, 4].map((i) => () => PROPS.settleHomes[i]),
    work: [() => PROPS.martha, W(0, -6), W(-10, -2)], lunch: [W(0, -5), W(6, 0)], evening: [W(-4, 2), W(4, -8)],
    street: [W(-14, 0), W(12, -4), W(0, 10)], field: [W(-50, 30), W(46, 26), W(-40, -40), W(50, -36)],
  };
  const flJobs = ['farm', 'farm', 'farm', 'kid', 'elder', 'shop', 'drift', 'kid'];
  // ---- Saint Creek ----
  const sc = LOC.saint, S = (dx, dz) => V(sc.x + dx, sc.z + dz);
  const st = {
    home: [S(-40, 18), S(-22, 18), S(-7, 18), S(18, 18), S(32, 18), S(46, 18)],
    work: [S(-40, -5), S(-22, -5), S(-7, -5), S(18, -5), S(32, -5), S(46, -5), S(12, -22), S(-30, 30)],
    lunch: [S(-30, 30), S(-26, 26), S(40, 8)], evening: [S(46, 6), S(-30, 32), S(0, 0)],
    street: [S(-48, 0), S(-24, 1), S(0, 0), S(24, 1), S(50, 0), S(5, -20), S(5, 20)], field: [S(30, 30), S(-10, 30)],
  };
  const stJobs = ['shop', 'shop', 'shop', 'shop', 'drift', 'drift', 'drift', 'watch', 'watch', 'kid', 'kid', 'elder', 'shop', 'drift'];
  // ---- Hollow Pines ----
  const hp = LOC.frozen, N = (dx, dz) => V(hp.x + dx, hp.z + dz);
  const no = {
    home: [N(-18, -8), N(14, -12), N(-18, 14), N(16, 16), N(0, 18)], work: [N(26, -4), N(-6, 28), N(0, -18)],
    lunch: [() => PROPS.frozenFire], evening: [() => PROPS.frozenFire, N(-3, 3)], street: [N(-8, 0), N(8, 4)], field: [N(30, 10), N(-30, -10)],
  };
  const noJobs = ['farm', 'farm', 'elder', 'kid', 'shop', 'watch'];
  for (const [town, places, jobs] of [['bw', bw, bwJobs], ['flats', fl, flJobs], ['saint', st, stJobs], ['north', no, noJobs]])
    jobs.forEach((job, i) => NPCS.push(resident(town, job, i, places)));
  // the named regulars go indoors to sleep too
  for (const id of ['ross', 'mae', 'doc']) { const d = NPCS.find((x) => x.id === id); if (d?.sched) d.sched.forEach((s) => { if (/^home/.test(s[2])) s[3] = 'in'; }); }
  addTA(TA_LIFE);
}

Object.assign(BARKS, {
  city: { good: ['You are the one the papers talk about.', 'Mind the grey coats, friend.'], bad: ['Keep walking, cowboy.'], any: ['Tram fare went up again.', 'The tower hums all night. Can\'t sleep.', 'Lamp oil costs more than bread here.', 'They say the Assessor never leaves his office.'] },
  north: { good: ['The fire is warm. Sit, stranger.', 'The Elder speaks well of you.'], bad: ['Leave your machines at the gate.'], any: ['Snow is early this year.', 'The wolves came down to the pond last night.', 'My grandmother remembered the lights in the sky.'] },
});
const TA_LIFE = {
  'You are the one the papers talk about.': 'பத்திரிகைகள்ல பேசப்படுறவன் நீதான்.',
  'Mind the grey coats, friend.': 'சாம்பல் கோட்டுக்காரங்க கிட்ட ஜாக்கிரதை, நண்பா.',
  'Keep walking, cowboy.': 'நடந்துகிட்டே இரு, மாட்டுக்காரா.',
  'Tram fare went up again.': 'டிராம் கட்டணம் மறுபடியும் ஏறிடுச்சு.',
  "The tower hums all night. Can't sleep.": 'கோபுரம் ராத்திரி முழுக்க முனகுது. தூங்கவே முடியலை.',
  'Lamp oil costs more than bread here.': 'இங்கே விளக்கு எண்ணெய் ரொட்டியை விட விலை அதிகம்.',
  'They say the Assessor never leaves his office.': 'மதிப்பீட்டாளர் தன் அலுவலகத்தை விட்டு வெளியே வரவே மாட்டாராம்.',
  'The fire is warm. Sit, stranger.': 'நெருப்பு சூடா இருக்கு. உட்காரு, அந்நியனே.',
  'The Elder speaks well of you.': 'மூப்பர் உன்னைப் பத்தி நல்லா சொல்றார்.',
  'Leave your machines at the gate.': 'உன் இயந்திரங்களை வாசல்லயே விட்டுடு.',
  'Snow is early this year.': 'இந்த வருஷம் பனி சீக்கிரமே வந்துடுச்சு.',
  'The wolves came down to the pond last night.': 'நேத்து ராத்திரி ஓநாய்கள் குளத்துக்கு வந்துச்சு.',
  'My grandmother remembered the lights in the sky.': 'வானத்துல இருந்த விளக்குகளை என் பாட்டி ஞாபகம் வெச்சிருந்தாங்க.',
};

addResidents(); // runs on import, before the first spawn
