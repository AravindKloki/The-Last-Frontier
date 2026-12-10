// Adaptive score: an original frontier soundtrack synthesised with Web Audio (no samples, no downloads).
// The game picks a "mood" from where the player is and what is happening; each mood is a small band
// (fingerpicked guitar, harmonica lead, saloon piano, pads, choir, bass, drums, bells) playing its own
// progression and melody. Moods cross-fade at bar lines. Cutscenes pick a cue: the main theme (a song),
// a rising "elevation" swell for the big moments, an elegy, or dread at the machines.
import { G } from './util.js';
import { LOC } from './world.js';

let ac = null, bus, verb, noise, out;
const midiF = (m) => 440 * Math.pow(2, (m - 69) / 12);

// ---------- instruments ----------
function env(g, t, a, peak, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function voice(t, dur, wet = 0.3) { const g = ac.createGain(); g.connect(bus); if (wet > 0) { const s = ac.createGain(); s.gain.value = wet; g.connect(s).connect(verb); } return g; }
function osc(type, f, t, stop, dest, det = 0) { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = det; o.connect(dest); o.start(t); o.stop(stop); return o; }

const I = {
  guitar(t, m, g = 0.1) { // fingerpicked steel string: bright attack, filter closes as it rings
    const f = midiF(m), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 7, t); lp.frequency.exponentialRampToValueAtTime(f * 1.3, t + 1.4);
    const v = voice(t, 2.4, 0.25); lp.connect(v); env(v, t, 0.004, g, 2.2);
    osc('triangle', f, t, t + 2.5, lp); const s = ac.createGain(); s.gain.value = 0.22; s.connect(lp); osc('sawtooth', f, t, t + 2.5, s, 3);
  },
  piano(t, m, g = 0.09, d = 1.4) { // honky-tonk upright: two slightly detuned strings, quick decay
    const f = midiF(m), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(6000, f * 5);
    const v = voice(t, d, 0.2); lp.connect(v); env(v, t, 0.003, g, d);
    osc('triangle', f, t, t + d + 0.1, lp, -7); osc('triangle', f, t, t + d + 0.1, lp, 8);
    const h = ac.createGain(); h.gain.value = 0.25; h.connect(lp); osc('sine', f * 2, t, t + d * 0.5, h);
  },
  harmonica(t, m, dur, g = 0.06) { // reedy lead with delayed vibrato
    const f = midiF(m), bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8;
    const v = voice(t, dur, 0.35); bp.connect(v);
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + 0.06); v.gain.setValueAtTime(g * 0.85, t + Math.max(0.07, dur - 0.08)); v.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    const a = osc('square', f, t, t + dur + 0.15, bp), b = osc('sawtooth', f, t, t + dur + 0.15, bp, 6);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.012, t + Math.min(0.5, dur));
    lfo.connect(lg); lg.connect(a.frequency); lg.connect(b.frequency); lfo.start(t); lfo.stop(t + dur + 0.15);
  },
  whistle(t, m, dur, g = 0.05) { // lonesome whistle for the theme
    const f = midiF(m), v = voice(t, dur, 0.45);
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + 0.09); v.gain.setValueAtTime(g * 0.9, t + Math.max(0.1, dur - 0.1)); v.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.2);
    const o = osc('sine', f, t, t + dur + 0.25, v); const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 5.6; lg.gain.value = f * 0.008; lfo.connect(lg).connect(o.frequency); lfo.start(t); lfo.stop(t + dur + 0.25);
    o.frequency.setValueAtTime(f * 0.97, t); o.frequency.linearRampToValueAtTime(f, t + 0.07);
  },
  pad(t, notes, dur, g = 0.03, bright = 1200) { // slow strings
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = bright; lp.Q.value = 0.4;
    const v = voice(t, dur, 0.5); lp.connect(v);
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g, t + Math.min(1.2, dur * 0.4)); v.gain.setValueAtTime(g, t + dur * 0.8); v.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.2);
    for (const m of notes) { osc('sawtooth', midiF(m), t, t + dur + 1.3, lp, -9); osc('sawtooth', midiF(m), t, t + dur + 1.3, lp, 9); }
  },
  choir(t, notes, dur, g = 0.025) { // "aah": formant-filtered saws
    const v = voice(t, dur, 0.6), f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), mix = ac.createGain();
    f1.type = f2.type = 'bandpass'; f1.frequency.value = 750; f2.frequency.value = 1150; f1.Q.value = f2.Q.value = 5; mix.connect(f1).connect(v); mix.connect(f2).connect(v);
    v.gain.setValueAtTime(0.0001, t); v.gain.linearRampToValueAtTime(g * 3, t + Math.min(1.6, dur * 0.5)); v.gain.setValueAtTime(g * 3, t + dur * 0.8); v.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.5);
    for (const m of notes) for (const d of [-12, 0, 11]) osc('sawtooth', midiF(m), t, t + dur + 1.6, mix, d);
  },
  bell(t, m, g = 0.05) { const f = midiF(m), v = voice(t, 3, 0.6); env(v, t, 0.002, g, 3); osc('sine', f, t, t + 3.1, v); const h = ac.createGain(); h.gain.value = 0.35; h.connect(v); osc('sine', f * 2.76, t, t + 1.5, h); },
  bass(t, m, dur, g = 0.12) { const f = midiF(m), lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 380; const v = voice(t, dur, 0); lp.connect(v); env(v, t, 0.01, g, dur); osc('triangle', f, t, t + dur + 0.1, lp); osc('sine', f, t, t + dur + 0.1, lp); },
  kick(t, g = 0.4) { const v = voice(t, 0.3, 0); env(v, t, 0.002, g, 0.28); const o = osc('sine', 120, t, t + 0.32, v); o.frequency.exponentialRampToValueAtTime(42, t + 0.25); },
  timpani(t, m, g = 0.3) { const v = voice(t, 1.4, 0.4); env(v, t, 0.005, g, 1.3); const o = osc('sine', midiF(m), t, t + 1.4, v); o.frequency.exponentialRampToValueAtTime(midiF(m) * 0.94, t + 1.2); hit(t, 0.12, 300, g * 0.4, 'lowpass'); },
  snare(t, g = 0.12) { hit(t, 0.16, 1900, g, 'bandpass'); },
  shaker(t, g = 0.03) { hit(t, 0.06, 7000, g, 'highpass'); },
  tick(t, g = 0.04) { hit(t, 0.03, 4500, g, 'bandpass', 8); },
};
function hit(t, dur, freq, g, type, q = 1) {
  const s = ac.createBufferSource(); s.buffer = noise; const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const v = voice(t, dur, 0.15); env(v, t, 0.002, g, dur); s.connect(f).connect(v); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

// ---------- the score ----------
// chord = array of midi notes (root first); a mood is { bpm, bars: [chord per bar], play(t, step, chord, bar, beat) }
// step counts 8th notes. Melodies are [midi|null, beats] lists.
const D = [50, 57, 62, 66], G_ = [43, 55, 59, 62], A = [45, 57, 61, 64], Bm = [47, 54, 59, 62], Em = [40, 55, 59, 64], C = [48, 55, 60, 64];
const THEME = [[69, 1.5], [66, .5], [69, 1], [71, 1], [74, 2], [71, 1], [69, 1], [67, 1.5], [66, .5], [64, 1], [62, 1], [64, 3], [null, 1],
  [69, 1.5], [66, .5], [69, 1], [74, 1], [76, 2], [74, 1], [71, 1], [69, 1], [67, 1], [66, 1], [64, 1], [62, 3], [null, 1]];
const THEME_BARS = [D, Bm, G_, A, D, A, G_, D];
const RIDE = [[62, 1], [66, .5], [69, 1.5], [71, 1], [69, 2], [66, 1], [64, 1], [62, .5], [64, .5], [66, 3], [null, 4]];
const pickPat = [0, 2, 1, 3, 2, 1, 3, 2];
const am = [[45, 57, 60, 64], [41, 57, 60, 65], [43, 55, 59, 62], [40, 56, 59, 64]];
const COMBAT_MOTIF = [[69, .5], [69, .5], [72, .5], [69, .5], [76, 1], [74, .5], [72, .5], [71, .5], [72, .5], [71, .5], [67, .5], [69, 2]];

const MOODS = {
  wild: { bpm: 84, bars: [D, G_, D, A, Bm, G_, D, A], mel: RIDE, melEvery: 3, rest: true,
    play(t, s, ch, bar, b8) { I.guitar(t, ch[pickPat[s % 8]] + (s % 8 === 0 ? -12 : 0), s % 8 === 0 ? 0.11 : 0.07); if (s % 8 === 0) { I.bass(t, ch[0] - 12, 1.6, 0.08); I.pad(t, ch.slice(1), b8 * 8, 0.012, 900); } } },
  night: { bpm: 66, bars: [Bm, G_, D, A], rest: true,
    play(t, s, ch) { if (s % 2 === 0) I.guitar(t, ch[pickPat[(s / 2) % 8]], 0.06); if (s % 8 === 0) I.pad(t, ch, 8 * 60 / 66 / 2, 0.016, 600); if (s % 16 === 6) I.bell(t, ch[2] + 12, 0.025); } },
  town: { bpm: 112, bars: [D, D, G_, G_, D, A, D, A], mel: THEME, melEvery: 2, lead: 'piano',
    play(t, s, ch) { // stride: bass on the beat, chord on the off-beat
      if (s % 2 === 0) I.piano(t, (s % 4 === 0 ? ch[0] : ch[0] + 7) - 12, 0.08, 0.6); else I.piano(t, ch[1], 0.05, 0.35), I.piano(t, ch[2], 0.04, 0.35), I.piano(t, ch[3], 0.04, 0.35);
      if (s % 2 === 1) I.shaker(t, 0.018); } },
  north: { bpm: 58, vol: 1.8,  bars: [Em, C, G_, D], rest: true,
    play(t, s, ch, bar, b8) { if (s % 8 === 0) { I.pad(t, ch, b8 * 8, 0.02, 700); I.choir(t, [ch[1]], b8 * 8, 0.012); } if (s % 4 === 2) I.bell(t, ch[(s / 4 | 0) % 4] + 12, 0.03); } },
  city: { bpm: 96, bars: [[48, 55, 60, 63], [44, 56, 60, 63], [46, 55, 58, 62], [43, 55, 59, 62]], lead: 'piano',
    play(t, s, ch) { I.bass(t, ch[0] - (s % 2 ? 0 : 12), 0.25, 0.1); if (s % 4 === 2) I.snare(t, 0.05); if (s % 2 === 0) I.tick(t, 0.025); if (s % 8 === 0 || s % 8 === 3) I.piano(t, ch[1 + (s % 3)] + 12, 0.04, 0.9); if (s % 16 === 0) I.pad(t, ch.slice(1), 4, 0.012, 1600); } },
  machine: { bpm: 70, vol: 1.3,  bars: [[36, 42, 48], [36, 43, 47], [36, 42, 49], [35, 42, 47]],
    play(t, s, ch, bar, b8) { if (s % 8 === 0) { I.pad(t, ch, b8 * 8, 0.025, 420); I.choir(t, [ch[2] + 12], b8 * 8, 0.008); } if (Math.random() < 0.12) I.tick(t + Math.random() * 0.1, 0.012); if (s % 16 === 12) I.bell(t, ch[1] + 24, 0.018); } },
  combat: { bpm: 138, vol: 0.5,  bars: am, mel: COMBAT_MOTIF, melEvery: 2, lead: 'harmonica', fast: true,
    play(t, s, ch) { if (s % 4 === 0) I.kick(t, 0.35); if (s % 4 === 2) I.snare(t, 0.12); I.shaker(t, 0.02); I.bass(t, ch[0] - 12 + (s % 4 === 3 ? 12 : 0), 0.2, 0.11);
      if (s % 8 === 0) I.pad(t, ch.slice(1), 1.6, 0.018, 2200); if (s % 16 === 0) I.timpani(t, ch[0] - 12, 0.2); } },
  // ---- cutscene cues ----
  theme: { bpm: 76, bars: THEME_BARS, mel: THEME, melEvery: 1, lead: 'whistle',
    play(t, s, ch, bar, b8) { I.guitar(t, ch[pickPat[s % 8]] + (s % 8 === 0 ? -12 : 0), 0.09); if (s % 8 === 0) { I.pad(t, ch.slice(1), b8 * 8, 0.016, 1100); I.bass(t, ch[0] - 12, 2, 0.07); } } },
  elevation: { bpm: 80, vol: 0.65,  bars: [D, Bm, G_, A, [52, 59, 64, 68], [49, 61, 64, 69], [45, 57, 64, 69], [52, 59, 64, 71]], grow: true, // lifts a whole step halfway
    play(t, s, ch, bar, b8, k) { if (s % 8 === 0) { I.pad(t, ch, b8 * 8, 0.02 + k * 0.02, 900 + k * 2600); I.choir(t, ch.slice(1), b8 * 8, 0.006 + k * 0.012); I.bass(t, ch[0] - 12, b8 * 7, 0.09); }
      if (k > 0.3 && s % 2 === 0) I.guitar(t, ch[pickPat[(s / 2) % 8]] + 12, 0.05); if (s % 8 === 0 || (k > 0.6 && s % 4 === 0)) I.timpani(t, ch[0] - 12, 0.12 + k * 0.2); if (k > 0.75 && s % 8 === 4) I.bell(t, ch[3] + 12, 0.03); } },
  elegy: { bpm: 60, vol: 1.3,  bars: [Bm, G_, D, A, Em, G_, A, D], lead: 'piano',
    play(t, s, ch, bar, b8) { if (s % 2 === 0) I.piano(t, ch[pickPat[(s / 2) % 8]] + 12, 0.05, 1.8); if (s % 8 === 0) { I.piano(t, ch[0], 0.06, 2.5); I.pad(t, ch.slice(1), b8 * 8, 0.014, 800); } } },
  dread: { bpm: 54, bars: [[36, 42], [36, 43], [35, 41], [36, 42]],
    play(t, s, ch, bar, b8) { if (s % 8 === 0) { I.pad(t, ch, b8 * 8, 0.03, 360); I.choir(t, [ch[1] + 12, ch[1] + 18], b8 * 8, 0.01); I.timpani(t, ch[0], 0.18); } if (s % 16 === 10) I.bell(t, ch[1] + 30, 0.02); } },
  fire: { bpm: 70, bars: [G_, D, Em, D], play(t, s, ch) { if (s % 2 === 0) I.guitar(t, ch[pickPat[(s / 2) % 8]], 0.07); if (s % 16 === 0) I.harmonica(t + 0.2, ch[2] + 12, 2.2, 0.03); } },
};
// Recorded songs (assets/music) for Blackwood Valley and Lone Pine: sparse acoustic guitar and low cello.
// A track mood plays files instead of the synth band. lp: low-pass cutoff (keeps the campfire minimal);
// rest: seconds of open air between songs while exploring; fadeIn: seconds to rise from silence.
const SONG = { fireA: 'assets/music/firelight_a.mp3', fireB: 'assets/music/firelight_b.mp3', stubborn: 'assets/music/stubborn.mp3', doors: 'assets/music/closed_doors.mp3', frost: 'assets/music/frost.mp3', weighted: 'assets/music/weighted_silence.mp3' };
Object.assign(MOODS, {
  // Blackwood Valley & Lone Pine: sparse guitar and low cello, plenty of open air
  opening: { track: [SONG.fireA], vol: 0.85, fadeIn: 2 },
  valley: { track: [SONG.fireA, SONG.fireB], vol: 0.6, rest: 50 },
  fireside: { track: [SONG.fireA], vol: 0.38, lp: 900, offset: 20, fadeIn: 4 },
  epilogueSong: { track: [SONG.fireB], vol: 0.7, fadeIn: 6 },
  // Willow Flats & the Gathering: tired people stubbornly standing together
  gathering: { track: [SONG.stubborn], vol: 0.6, rest: 35, fadeIn: 3 },
  // Saint Creek & Blackwell: surveillance, money and closed doors
  closedDoors: { track: [SONG.doors], vol: 0.6, rest: 30, fadeIn: 2 },
  // The North & Hollow Pines: wind-swept, cold, quiet and deliberate
  frost: { track: [SONG.frost], vol: 0.6, rest: 45, fadeIn: 4 },
  // Reunion & Dustfall core: bare at first so Daniel's voice and the silence carry; the core starts where brass and pulse build
  reunionSong: { track: [SONG.weighted], vol: 0.45, fadeIn: 3 },
  alliance: { track: [SONG.weighted], vol: 0.55, offset: 20, fadeIn: 3, noCarry: true },
  coreSong: { track: [SONG.weighted], vol: 0.8, offset: 112, fadeIn: 2.5, noCarry: true },
  dustfall: { track: [SONG.weighted], vol: 0.45, rest: 40, fadeIn: 4 },
});
// conversations that carry their own song (keyed by the node the conversation starts on)
const DLG_CUES = { martha_meet: 'gathering', council: 'gathering', mags_meet: 'closedDoors', evelyn_meet: 'closedDoors', elder_meet: 'frost', brothers: 'reunionSong', core: 'coreSong' };
// cutscene id → cue
export const CUES = { opening: 'opening', epilogue: 'epilogueSong', reunion: 'reunionSong', q_c7_alliance: 'alliance', core: 'coreSong', q_c8_after: 'elegy', q_c2_sleep: 'fireside', q_c4_city: 'closedDoors', q_c3_gather: 'gathering', q_c5_road: 'frost', q_c6_trust: 'machine' };

// ---------- engine ----------
const S = { mood: null, want: null, step: 0, next: 0, fade: 0, melT: 0, melI: 0, cycle: 0, start: 0, playing: true };
export function initMusic(ctx, dest, noiseBuf) {
  ac = ctx; noise = noiseBuf; out = dest; G.music = S; S.T = T;
  bus = ac.createGain(); bus.gain.value = 0; bus.connect(out);
  // a small generated hall for everything to sit in
  verb = ac.createConvolver(); const len = ac.sampleRate * 2.6, ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
  verb.buffer = ir; const vg = ac.createGain(); vg.gain.value = 0.55; verb.connect(vg).connect(out);
  // one streaming <audio> element for the recorded songs, routed through the music bus so settings and fades apply
  T.el = new Audio(); T.el.crossOrigin = 'anonymous'; T.el.preload = 'auto';
  T.lp = ac.createBiquadFilter(); T.lp.type = 'lowpass'; T.lp.frequency.value = 20000; T.g = ac.createGain();
  ac.createMediaElementSource(T.el).connect(T.lp).connect(T.g).connect(bus);
  T.el.addEventListener('ended', () => { T.playing = false; T.restUntil = ac.currentTime + (MOODS[S.mood]?.rest || 0); T.i++; });
  // a song that fails to load or stalls tries again shortly instead of leaving the region silent for good
  T.el.addEventListener('error', () => { if (T.el.src && T.playing) { T.playing = false; T.restUntil = ac.currentTime + 4; T.retry = true; } });
}
const T = { el: null, file: null, i: 0, playing: false, restUntil: 0 };
function trackStart(m, keep) {
  const list = m.track, file = keep && list.includes(T.file) ? T.file : list[0];
  T.lp.frequency.setTargetAtTime(m.lp || 20000, ac.currentTime, 0.8);
  if (keep && file === T.file && T.playing) return; // same song carries on across the cut (opening → valley)
  T.i = list.indexOf(file); T.file = file; T.el.src = file; T.el.currentTime = m.offset || 0;
  T.playing = true; T.restUntil = 0; tryPlay(m.offset || 0);
}
// play() is refused until the player has touched the page (autoplay rules) or when a load is cut off: retry soon
function tryPlay(at) { T.el.play().then(() => { T.retry = false; }, () => { T.playing = false; T.restUntil = ac.currentTime + 2; T.retry = true; T.at = at; }); }
function trackStop() { if (T.el && !T.el.paused) T.el.pause(); T.playing = false; }
function regionMood(c) {
  if (c.combat) return 'combat';
  const p = c.pos; if (!p) return 'wild';
  const d = (k) => LOC[k] ? Math.hypot(p.x - LOC[k].x, p.z - LOC[k].z) : 1e9;
  if (d('saint') < 170 || d('ward') < 160 || d('outpost') < 110 || d('checkpoint') < 60) return 'closedDoors';
  if (d('settle') < LOC.settle.r + 60 || d('eagle') < 90) return 'gathering';
  if (d('dustfall') < 150) return 'dustfall';
  if ( d('fort') < 90 || d('transmitter') < 60 || d('relay') < 45 || d('drone') < 40 || d('bunker') < 40) return 'machine';
  if (p.z > 390) return 'frost';
  if (d('frozen') < LOC.frozen.r + 60) return 'frost';
  // Blackwood Valley and Lone Pine: the recorded songs
  if (d('village') < 330 || d('camp') < 140 || d('ranch') < 160 || d('start') < 220) return 'valley';
  return c.night > 0.55 ? 'night' : 'wild';
}
export function updateMusic(c) {
  if (!ac) return;
  const t = ac.currentTime;
  const dlgCue = c.mode === 'dialogue' && DLG_CUES[G.dlg?.start];
  const want = c.mode === 'cinematic' && G.csCue ? G.csCue : c.mode === 'title' ? 'opening' : dlgCue || regionMood(c);
  // duck under dialogue and the radio voice
  const level = c.mode === 'dialogue' ? (dlgCue ? 0.7 : 0.45) : c.mode === 'menu' || c.mode === 'panel' ? 0.6 : 1;
  if (want !== S.want) {
    // a song that continues into the next mood (opening → valley) carries on without a fade
    const cur = MOODS[S.mood], nxt = MOODS[want], carry = cur?.track && nxt?.track && !nxt.noCarry && T.playing && nxt.track.includes(T.file);
    S.want = want; S.fade = carry ? -1e9 : t; if (!carry) bus.gain.setTargetAtTime(0, t, want === 'combat' ? 0.12 : 0.5);
  }
  if (S.mood !== S.want && t - S.fade > (S.want === 'combat' ? 0.35 : 1.6)) { // switch once the old band has faded
    const carry = S.fade < 0; S.mood = S.want; S.step = 0; S.next = t + 0.05; S.melI = 0; S.cycle = 0; S.start = t; S.playing = true;
    S.melT = 1e12;
    const nm = MOODS[S.mood];
    if (nm.track) trackStart(nm, carry); else trackStop();
    if (nm.fadeIn && !carry) { bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(0.0001, t); bus.gain.linearRampToValueAtTime(level * nm.vol, t + nm.fadeIn); S.hold = t + nm.fadeIn; }
  }
  if (S.mood === S.want && !(S.hold > t)) bus.gain.setTargetAtTime(level * (MOODS[S.mood]?.vol || 1), t, 0.6);
  const m = MOODS[S.mood]; if (!m) return;
  if (m.track) { // songs: next one after a rest of open air
    if (!T.playing && T.restUntil && t > T.restUntil) {
      const f = T.retry && m.track.includes(T.file) ? T.file : m.track[T.i % m.track.length], at = T.retry ? T.at || 0 : 0;
      if (T.file !== f || T.el.error) { T.file = f; T.el.src = f; }
      T.el.currentTime = at; T.playing = true; T.restUntil = 0; tryPlay(at);
    }
    // the stream died without an 'ended' (tab slept, network drop): pick it up again
    if (T.playing && T.el.paused && !T.el.ended && ac.state === 'running' && G.mode !== 'title') { T.playing = false; T.restUntil = t + 1; T.retry = true; T.at = T.el.currentTime; }
    return;
  }
  const b8 = 60 / m.bpm / 2;
  while (S.next < t + 0.2) {
    const s = S.step, bar = Math.floor(s / 8), ch = m.bars[bar % m.bars.length];
    // open-world moods breathe: play about 90 s, then leave a stretch of silence (GDD 15)
    if (m.rest && s % 8 === 0) { const el = S.next - S.start; S.playing = (el % 120) < 92; }
    if (S.playing) m.play(S.next, s, ch, bar, b8, m.grow ? Math.min(1, (S.next - S.start) / (b8 * 8 * m.bars.length)) : 0);
    // melody: starts on a phrase boundary every `melEvery` passes through the progression
    if (m.mel && s % (8 * m.bars.length) === 0) { if (S.playing && (S.cycle % (m.melEvery || 1)) === (m.melEvery || 1) - 1) { S.melT = S.next; S.melI = 0; } S.cycle++; }
    S.step++; S.next += b8;
  }
  if (m.mel) while (S.melT < t + 0.2 && S.melI < m.mel.length) {
    const [n, beats] = m.mel[S.melI++], dur = beats * b8 * 2;
    if (n != null) { const L = m.lead || 'harmonica'; if (L === 'piano') I.piano(S.melT, n + 12, 0.06, Math.max(0.6, dur)); else I[L](S.melT, n, dur * 0.95, L === 'whistle' ? 0.05 : 0.04); }
    S.melT += dur;
  }
}
// short stings for quest beats
export function sting(kind) {
  if (!ac) return; const t = ac.currentTime + 0.02;
  if (kind === 'quest') [62, 66, 69, 74].forEach((n, i) => I.guitar(t + i * 0.11, n, 0.1)), I.pad(t, [62, 66, 69], 1.6, 0.02, 2000);
  if (kind === 'fail') [57, 53, 50].forEach((n, i) => I.piano(t + i * 0.28, n, 0.08, 1.6));
  if (kind === 'discover') I.bell(t, 81, 0.05), I.bell(t + 0.25, 86, 0.04);
}
