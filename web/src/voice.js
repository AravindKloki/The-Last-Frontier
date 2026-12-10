// Voice-over. Recorded lines come first: if assets/voice/manifest.json lists a clip for a line (made with any voice
// model or by real actors, see README "Recording voices"), that clip plays. Otherwise the browser's speech engine
// (Web Speech API) reads it.
// Every speaker gets a stable voice profile (voice pick, pitch, rate) so a character always sounds the same.
// Tamil lines use a ta-IN voice when the device has one (Edge "Pallavi/Valluvar Natural", Android Google Tamil);
// otherwise, with voice "auto", the English source line is read by an English voice while Tamil subtitles stay on screen.
import { G } from './util.js';

const S = window.speechSynthesis;
let voices = [];
const load = () => { voices = S ? S.getVoices() : []; };
if (S) { load(); S.addEventListener?.('voiceschanged', load); }

const FEMALE = /mrs\b|miss\b|lady|pruitt|nell|mae|ruth|martha|evelyn|nora|lena|sara|rosa|ada|ella|widow|woman|girl|daughter|mother|nurse|elder lin|clara|ivy|june|maya|oracle/i;
const OLD = /doc|abe|elder|old|hollis|ashford|colonel|quartermaster|trapper|monk/i;
const KID = /boy|kid|child/i;
// hand-tuned leads; everybody else gets a profile from a hash of the name
const LEADS = {
  elias: { g: 'm', pitch: 0.82, rate: 0.98, slot: 0 },
  daniel: { g: 'm', pitch: 0.95, rate: 1.0, slot: 1 },
  ross: { g: 'm', pitch: 0.7, rate: 0.9, slot: 2 },
  mae: { g: 'f', pitch: 1.15, rate: 1.04, slot: 0 },
  ruth: { g: 'f', pitch: 1.0, rate: 0.95, slot: 1 },
  doc: { g: 'm', pitch: 0.88, rate: 0.88, slot: 3 },
  cole: { g: 'm', pitch: 0.6, rate: 0.95, slot: 1 },
  crane: { g: 'm', pitch: 0.75, rate: 1.05, slot: 2 },
  oracle: { g: 'f', pitch: 0.55, rate: 0.85, slot: 0 },
  // the rest of the named cast (docs/CHARACTER_VOICES.md): each gets its own pitch/rate so no two sound alike
  martha: { g: 'f', pitch: 1.0, rate: 1.06, slot: 2 },
  marcus: { g: 'm', pitch: 0.86, rate: 1.02, slot: 4 },
  evelyn: { g: 'f', pitch: 1.1, rate: 1.1, slot: 3 },
  vance: { g: 'm', pitch: 1.02, rate: 1.16, slot: 5 },
  amos: { g: 'm', pitch: 0.74, rate: 0.84, slot: 6 },
  abe: { g: 'm', pitch: 0.76, rate: 0.88, slot: 5 },
  hollis: { g: 'm', pitch: 0.9, rate: 0.9, slot: 6 },
  kessler: { g: 'm', pitch: 0.8, rate: 0.98, slot: 3 },
  elder: { g: 'm', pitch: 0.62, rate: 0.82, slot: 4 },
  mags: { g: 'f', pitch: 1.12, rate: 1.08, slot: 4 },
  tom: { g: 'm', pitch: 1.12, rate: 1.08, slot: 6 },
  pike: { g: 'm', pitch: 0.98, rate: 1.0, slot: 3 },
  hank: { g: 'm', pitch: 0.84, rate: 1.04, slot: 5 },
  narrator: { g: 'm', pitch: 0.7, rate: 0.9, slot: 4 },
};
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
// a line's clip id: hash of its exact English text (Tamil clips share the id of their English source line)
export const lineId = (en) => hash((en || '').trim()).toString(36);
// manifest: { "ext": "mp3", "en": ["id", ...], "ta": ["id", ...] }  ->  assets/voice/<lang>/<id>.<ext>
let clips = null, audio = null;
fetch('assets/voice/manifest.json').then((r) => (r.ok ? r.json() : null)).then((m) => { if (m) clips = { ext: m.ext || 'mp3', en: new Set(m.en || []), ta: new Set(m.ta || []) }; }).catch(() => {});
// shared bark lines may carry a second take in the other voice (<id>_m / <id>_f): a woman never barks in a man's voice
function playClip(lang, en, g) {
  if (!clips) return false;
  let id = lineId(en); if (!clips[lang]?.has(id)) return false;
  if (g && clips[lang].has(id + '_' + g)) id += '_' + g;
  audio?.pause(); audio = new Audio(`assets/voice/${lang}/${id}.${clips.ext}`);
  audio.volume = Math.min(1, (G.settings.volume ?? 1) * (G.settings.voiceVol ?? 1));
  audio.play().catch(() => {});
  return true;
}
// Tamil text for a woman saying a shared line, where the female take is worded differently (English line -> Tamil)
export const TA_F = {};
// the speaker's voice gender: the NPC's own sex when known, else a guess from the name
export const genderOf = (who, sex) => (sex === 'f' || sex === 'm' ? sex : profile(who).g);
function profile(who) {
  const key = (who || '').toLowerCase().replace(/[^a-z ]/g, '').trim();
  for (const k in LEADS) if (key === k || key.split(' ').includes(k)) return LEADS[k];
  const h = hash(key);
  const g = FEMALE.test(key) ? 'f' : 'm';
  let pitch = g === 'f' ? 1.05 + (h % 30) / 100 : 0.72 + (h % 30) / 100, rate = 0.92 + ((h >> 5) % 16) / 100;
  if (OLD.test(key)) { pitch -= 0.1; rate -= 0.08; }
  if (KID.test(key)) { pitch = 1.5; rate = 1.08; }
  return { g, pitch, rate, slot: h % 7 };
}
const FEM_V = /female|woman|zira|aria|jenny|samantha|karen|moira|tessa|susan|hazel|libby|sonia|pallavi|google uk english female|victoria|fiona|serena/i;
const MALE_V = /male|man|david|guy|mark|george|ryan|daniel|alex|fred|valluvar|google uk english male|thomas|arthur|oliver/i;
function pickVoice(lang, g, slot) {
  const pre = lang === 'ta' ? 'ta' : 'en';
  let list = voices.filter((v) => v.lang?.toLowerCase().startsWith(pre));
  if (!list.length) return null;
  // natural/online voices sound far better: prefer them when present
  const nat = list.filter((v) => /natural|neural|online|google/i.test(v.name));
  if (nat.length) list = nat;
  const gendered = list.filter((v) => (g === 'f' ? FEM_V : MALE_V).test(v.name) && !(g === 'f' ? MALE_V : FEM_V).test(v.name.replace(/female/i, '')));
  const pool = gendered.length ? gendered : list;
  return pool[slot % pool.length];
}
export const hasTamilVoice = () => voices.some((v) => v.lang?.toLowerCase().startsWith('ta'));

// who: speaker name (English), en: English source text, shown: the text as displayed (Tamil or English)
// voice direction per English line, filled from the script (script.js); shapes the device voice when no clip exists
export const DIR = {};
function directed(en) {
  const d = (DIR[en] || '').toLowerCase(); let rate = 1, pitch = 1, vol = 1;
  if (/whisper|hush|quiet|soft|murmur|under (his|her) breath/.test(d)) { rate *= 0.92; vol *= 0.75; }
  if (/slow|weary|somber|sombre|reflective|grave|lingering|tired|sad|heavy|ceremonial|measured/.test(d)) rate *= 0.88;
  if (/urgent|sharp|fast|breathless|quick|panic|frantic|excited|clipped|brisk/.test(d)) rate *= 1.12;
  if (/ominous|low|deep|menac|growl|cold/.test(d)) pitch *= 0.9;
  if (/warm|bright|cheer|hopeful|playful/.test(d)) pitch *= 1.05;
  if (/synthetic|flat|robotic|mechanical/.test(d)) { pitch *= 0.8; rate *= 0.9; }
  if (/shout|yell|furious|angry|commanding/.test(d)) { rate *= 1.05; vol *= 1.1; }
  return { rate, pitch, vol };
}
export function speak(who, en, shown, clipKey, sex) {
  if (!G.settings || G.settings.voice === 'off' || (G.settings.volume ?? 1) <= 0) return;
  const ta = G.settings.lang !== 'en';
  S?.cancel();
  const p = { ...profile(who) }; // copy: lead profiles are shared objects
  if ((sex === 'f' || sex === 'm') && sex !== p.g) { p.g = sex; p.pitch = sex === 'f' ? 1.12 : 0.82; }
  const g = p.g, key = clipKey || en; // clipKey: a template line ("{bounty} FC") recorded without its number
  if (playClip(ta ? 'ta' : 'en', key, g) || (ta && playClip('en', key, g))) return;
  audio?.pause();
  if (!S) return;
  let lang = ta ? 'ta' : 'en', text = ta ? shown : en;
  let v = pickVoice(lang, p.g, p.slot);
  if (!v && ta) { lang = 'en'; text = en; v = pickVoice('en', p.g, p.slot); }
  if (!text) return;
  S.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\.\.\./g, '…').replace(/—/g, ', '));
  if (v) u.voice = v;
  u.lang = v?.lang || (lang === 'ta' ? 'ta-IN' : 'en-US');
  // a female voice pushed down an octave sounds wrong: keep pitch near 1 when no gendered voice was found
  const gendered = v && (p.g === 'f' ? FEM_V : MALE_V).test(v.name);
  u.pitch = Math.max(0.1, Math.min(2, gendered ? p.pitch : 1 + (p.pitch - 1) * 0.5));
  const dv = directed(en); u.pitch = Math.max(0.1, Math.min(2, u.pitch * dv.pitch));
  u.rate = p.rate * dv.rate * (G.settings.voiceRate || 1);
  u.volume = Math.min(1, (G.settings.volume ?? 1) * (G.settings.voiceVol ?? 1) * dv.vol);
  S.speak(u);
}
// "Elias: some line" -> ['Elias', 'some line']; lines without a speaker are narration
export function splitSpeaker(s) { const m = /^([^:]{1,28}):\s+(.*)$/s.exec(s || ''); return m ? [m[1], m[2]] : ['', s || '']; }
// true while a voice line is still being spoken (clip or device voice): cutscenes hold the shot until it ends
export function voiceBusy() { return !!(audio && !audio.paused && !audio.ended && audio.currentTime < (audio.duration || 1e9) - 0.05) || !!S?.speaking; }
export function hush() { S?.cancel(); audio?.pause(); }
