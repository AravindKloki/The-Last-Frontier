// Synthesized audio: gunfire, hooves, footsteps, wildlife, ambience and a generative frontier score.
import { G, clamp } from './util.js';

let ac = null, master, musicBus, sfxBus, noiseBuf, wind, rainG, windG;
export function initAudio() {
  if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { return; }
  master = ac.createGain(); master.connect(ac.destination);
  sfxBus = ac.createGain(); sfxBus.connect(master); musicBus = ac.createGain(); musicBus.connect(master);
  const len = ac.sampleRate * 2; noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const loop = (freq, q) => { const s = ac.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; const g = ac.createGain(); g.gain.value = 0; s.connect(f).connect(g).connect(sfxBus); s.start(); return g; };
  windG = loop(400, 0.6); rainG = loop(2500, 0.3); wind = true;
  setVolume();
}
export function setVolume() { if (!ac) return; master.gain.value = G.settings.volume; musicBus.gain.value = G.settings.music * 0.55; }

function noiseHit(t0, dur, freq, gain, type = 'lowpass', pan = 0, dest = sfxBus) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.8 + Math.random() * 0.4;
  const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ac.createGain(); g.gain.setValueAtTime(gain, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  const p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1);
  s.connect(f).connect(g).connect(p).connect(dest); s.start(t0, Math.random()); s.stop(t0 + dur + 0.05);
}
function tone(t0, dur, f0, f1, gain, type = 'sine', dest = sfxBus) {
  const o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t0); o.frequency.exponentialRampToValueAtTime(Math.max(f1, 1), t0 + dur);
  const g = ac.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(gain, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(dest); o.start(t0); o.stop(t0 + dur + 0.05);
}
// distance attenuation relative to listener
function att(pos) {
  if (!pos || !G.camera) return { v: 1, pan: 0 };
  const c = G.camera.position, dx = pos.x - c.x, dz = pos.z - c.z, d = Math.hypot(dx, dz);
  const yaw = G.camYaw || 0, rx = -Math.cos(yaw), rz = Math.sin(yaw);
  return { v: clamp(1 / (1 + d * 0.04), 0, 1), pan: d > 0.1 ? (dx * rx + dz * rz) / d : 0, d };
}
export function sfx(name, pos) {
  if (!ac || ac.state !== 'running') return;
  const t = ac.currentTime, a = att(pos), v = a.v;
  switch (name) {
    case 'revolver': noiseHit(t, 0.35, 1800, 0.9 * v, 'lowpass', a.pan); tone(t, 0.18, 140, 40, 0.5 * v, 'triangle'); noiseHit(t + 0.05, 1.2, 500, 0.15 * v, 'lowpass', a.pan); break;
    case 'rifle': noiseHit(t, 0.5, 2600, 1 * v, 'lowpass', a.pan); tone(t, 0.25, 110, 30, 0.6 * v, 'triangle'); noiseHit(t + 0.08, 1.8, 400, 0.22 * v, 'lowpass', a.pan); break;
    case 'npcshot': noiseHit(t, 0.4, 1400, 0.8 * v, 'lowpass', a.pan); noiseHit(t + 0.06, 1.4, 450, 0.18 * v, 'lowpass', a.pan); break;
    case 'whiz': tone(t, 0.22, 2400, 700, 0.12, 'sawtooth'); break;
    case 'ricochet': tone(t, 0.4, 3000, 900, 0.08 * v, 'sine'); break;
    case 'click': tone(t, 0.04, 2000, 1500, 0.15, 'square'); break;
    case 'reload': tone(t, 0.05, 1400, 1100, 0.12, 'square'); tone(t + 0.25, 0.05, 1300, 1000, 0.12, 'square'); tone(t + 0.6, 0.08, 900, 600, 0.15, 'square'); break;
    case 'hit': tone(t, 0.08, 900, 1300, 0.14, 'square'); break;
    case 'head': tone(t, 0.12, 1600, 2400, 0.16, 'square'); break;
    case 'hurt': noiseHit(t, 0.25, 600, 0.5, 'lowpass'); tone(t, 0.3, 160, 70, 0.3, 'sawtooth'); break;
    case 'swing': noiseHit(t, 0.18, 1200, 0.25, 'bandpass'); break;
    case 'thud': noiseHit(t, 0.18, 300, 0.6 * v, 'lowpass', a.pan); break;
    case 'step': noiseHit(t, 0.07, 700, 0.06 * v, 'lowpass', a.pan); break;
    case 'hoof': noiseHit(t, 0.08, 500, 0.22 * v, 'lowpass', a.pan); tone(t, 0.06, 180, 90, 0.08 * v, 'sine'); break;
    case 'whistle': tone(t, 0.18, 1800, 2600, 0.18, 'sine'); tone(t + 0.22, 0.35, 2600, 1700, 0.18, 'sine'); break;
    case 'neigh': for (let i = 0; i < 6; i++) tone(t + i * 0.07, 0.12, 900 - i * 60, 600 - i * 50, 0.08 * v, 'sawtooth'); break;
    case 'howl': tone(t, 2.2, 380, 620, 0.12 * v, 'sine'); tone(t + 1.2, 1.4, 640, 420, 0.08 * v, 'sine'); break;
    case 'growl': noiseHit(t, 0.5, 200, 0.4 * v, 'lowpass', a.pan); break;
    case 'coin': tone(t, 0.08, 1800, 1800, 0.15, 'square'); tone(t + 0.08, 0.2, 2700, 2700, 0.13, 'square'); break;
    case 'quest': [523, 659, 784].forEach((f, i) => tone(t + i * 0.12, 0.6, f, f, 0.12, 'triangle')); break;
    case 'fail': [392, 330, 262].forEach((f, i) => tone(t + i * 0.15, 0.6, f, f, 0.12, 'triangle')); break;
    case 'ui': tone(t, 0.05, 1200, 1000, 0.06, 'sine'); break;
    case 'focus': tone(t, 0.8, 200, 60, 0.3, 'sine'); break;
    case 'heartbeat': tone(t, 0.12, 70, 50, 0.5, 'sine'); tone(t + 0.22, 0.12, 60, 45, 0.4, 'sine'); break;
    case 'hammer': tone(t, 0.06, 1800, 1200, 0.2, 'square'); tone(t + 0.25, 0.06, 1800, 1200, 0.2, 'square'); noiseHit(t, 0.1, 3000, 0.3, 'highpass'); break;
    case 'chug': noiseHit(t, 0.18, 380, 0.35 * v, 'lowpass', a.pan); break;
    case 'trainwhistle': tone(t, 1.4, 520, 510, 0.14, 'sawtooth'); tone(t, 1.4, 650, 640, 0.1, 'sawtooth'); tone(t + 1.6, 1, 520, 500, 0.12, 'sawtooth'); break;
    case 'crash': noiseHit(t, 2.2, 400, 1, 'lowpass', a.pan); noiseHit(t + 0.2, 1.6, 1600, 0.5, 'lowpass', a.pan); tone(t, 1.2, 90, 30, 0.6, 'sawtooth'); break;
    case 'siren': tone(t, 1.2, 420, 880, 0.12 * Math.max(v, 0.3), 'sawtooth'); tone(t + 1.2, 1.2, 880, 420, 0.12 * Math.max(v, 0.3), 'sawtooth'); break;
    case 'ignite': for (let i = 0; i < 3; i++) { noiseHit(t + i * 0.28, 0.2, 700, 0.35 * v, 'lowpass', a.pan); tone(t + i * 0.28, 0.2, 90, 70, 0.15 * v, 'square'); } tone(t + 0.9, 1.4, 55, 95, 0.35 * v, 'sawtooth'); noiseHit(t + 0.9, 1.2, 500, 0.4 * v, 'lowpass', a.pan); break;
    case 'motor': { const f = G.motorPitch || 60; tone(t, 0.16, f, f * 0.97, 0.12 * v, 'sawtooth'); tone(t, 0.16, f * 2.01, f * 1.96, 0.04 * v, 'square'); noiseHit(t, 0.12, f * 6, 0.08 * v, 'lowpass', a.pan); break; }
    case 'holo': tone(t, 3, 180, 720, 0.08 * v, 'sine'); tone(t + 0.2, 2.8, 362, 1450, 0.04 * v, 'triangle'); noiseHit(t, 3, 5000, 0.05 * v, 'highpass', a.pan); break;
    case 'egg': [784, 988, 1175, 1568].forEach((f, i) => tone(t + i * 0.09, 0.9, f, f, 0.09, 'triangle')); break;
    case 'bell': tone(t, 2.4, 660, 655, 0.15 * v, 'sine'); tone(t, 2, 1320, 1310, 0.05 * v, 'sine'); break;
    // ---- cutscene sound design (storyboard bible cues) ----
    case 'gust': noiseHit(t, 3.2, 380, 0.22, 'bandpass'); noiseHit(t + 0.8, 2.6, 900, 0.08, 'bandpass'); break;
    case 'gale': for (let i = 0; i < 3; i++) noiseHit(t + i * 1.4, 3, 520 + i * 160, 0.28, 'bandpass'); break;
    case 'anvil': tone(t, 0.9, 1250, 1240, 0.12, 'triangle'); tone(t, 0.6, 2980, 2950, 0.05, 'sine'); noiseHit(t, 0.06, 3000, 0.25, 'highpass'); break;
    case 'wire': tone(t, 0.5, 2200, 900, 0.07, 'sawtooth'); noiseHit(t, 0.05, 4000, 0.2, 'highpass'); break;
    case 'subbass': { const o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 28; o2.frequency.value = 56.4; o.type = o2.type = 'sine';
      g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 2.5); g.gain.linearRampToValueAtTime(0.0001, t + 6.5); o.connect(g); o2.connect(g); g.connect(sfxBus); o.start(t); o2.start(t); o.stop(t + 6.6); o2.stop(t + 6.6); break; }
    case 'hum': tone(t, 6, 60, 60, 0.05, 'sawtooth'); tone(t, 6, 120, 120, 0.03, 'sine'); break;
    case 'paper': for (let i = 0; i < 4; i++) noiseHit(t + i * 0.09 + Math.random() * 0.05, 0.12, 5000, 0.07, 'highpass'); break;
    case 'crackle': for (let i = 0; i < 9; i++) noiseHit(t + Math.random() * 2, 0.03, 2500 + Math.random() * 2500, 0.06 + Math.random() * 0.08, 'highpass'); noiseHit(t, 2.2, 300, 0.05, 'lowpass'); break;
    case 'clatter': noiseHit(t, 0.12, 2600, 0.22, 'bandpass'); tone(t, 0.15, 900, 600, 0.06, 'square'); break;
    case 'tram': tone(t, 1.6, 1046, 1040, 0.08, 'sine'); tone(t + 0.35, 1.6, 1046, 1040, 0.07, 'sine'); noiseHit(t, 2.5, 200, 0.12, 'lowpass'); break;
    case 'boots': for (let i = 0; i < 8; i++) noiseHit(t + i * 0.5, 0.1, 380, 0.3, 'lowpass'); break;
    case 'wood': noiseHit(t, 0.5, 700, 0.6, 'lowpass'); noiseHit(t + 0.05, 0.3, 2400, 0.2, 'bandpass'); tone(t, 0.25, 160, 60, 0.3, 'triangle'); break;
    case 'bolt': tone(t, 0.05, 1700, 1300, 0.14, 'square'); tone(t + 0.12, 0.06, 1100, 800, 0.14, 'square'); noiseHit(t + 0.12, 0.08, 3000, 0.15, 'highpass'); break;
    case 'ring': tone(t, 3.5, 3950, 3940, 0.025, 'sine'); break;
    case 'chime': [880, 1320, 1760].forEach((f, i) => tone(t + i * 0.06, 2.2, f, f * 0.998, 0.05, 'sine')); break;
    case 'static': noiseHit(t, 1.2, 2200, 0.12, 'bandpass'); tone(t + 0.2, 0.08, 800, 800, 0.05, 'square'); break;
    case 'servo': tone(t, 1.6, 70, 140, 0.18, 'sawtooth'); noiseHit(t, 1.6, 420, 0.3, 'lowpass'); tone(t + 1.6, 0.3, 90, 40, 0.4, 'triangle'); break;
    case 'birds': for (let i = 0; i < 5; i++) { const f = 2600 + Math.random() * 1600, s0 = t + Math.random() * 2.5; tone(s0, 0.09, f, f * 1.3, 0.04, 'sine'); tone(s0 + 0.12, 0.08, f * 1.2, f * 0.9, 0.035, 'sine'); } break;
  }
}

// ---- generative score: plucked strings (Karplus-Strong style) over a slow progression ----
const CHORDS = { calm: [[57, 60, 64, 69], [55, 59, 62, 67], [53, 57, 60, 65], [52, 56, 59, 64]], tense: [[50, 53, 57, 62], [49, 52, 56, 61], [50, 53, 57, 60], [45, 49, 52, 57]] };
let nextNote = 0, step = 0, chord = 0, combatPulse = 0;
function pluck(t, midi, g) {
  const f = 440 * Math.pow(2, (midi - 69) / 12), o = ac.createOscillator(), o2 = ac.createOscillator();
  o.type = 'triangle'; o2.type = 'sawtooth'; o.frequency.value = f; o2.frequency.value = f * 1.002;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.2, t + 1.2);
  const gg = ac.createGain(); gg.gain.setValueAtTime(0.0001, t); gg.gain.linearRampToValueAtTime(g, t + 0.005); gg.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
  const g2 = ac.createGain(); g2.gain.value = 0.25; o2.connect(g2).connect(lp); o.connect(lp).connect(gg).connect(musicBus);
  o.start(t); o2.start(t); o.stop(t + 2.5); o2.stop(t + 2.5);
}
export function updateAudio(dt, ctx) {
  if (!ac || ac.state !== 'running') return;
  const t = ac.currentTime;
  windG.gain.setTargetAtTime(0.05 + (ctx.speed || 0) * 0.006 + (ctx.altitude > 60 ? 0.06 : 0), t, 0.5);
  rainG.gain.setTargetAtTime(ctx.rain * 0.22, t, 0.8);
  // music: silent stretches are intentional (GDD 15)
  const mood = ctx.combat ? 'tense' : 'calm';
  if (t > nextNote) {
    const playing = ctx.combat || ctx.inTown || (Math.floor(t / 60) % 3 !== 2);
    const ch = CHORDS[mood][chord], beat = ctx.combat ? 0.22 : 0.42;
    if (playing) {
      const pat = [0, 2, 1, 3, 2, 1, 3, 2], n = ch[pat[step % 8]] + (step % 8 === 0 ? -12 : 0);
      pluck(t + 0.02, n, step % 8 === 0 ? 0.16 : 0.09);
      if (ctx.combat && step % 2 === 0) { noiseHit(t, 0.25, 120, 0.35, 'lowpass', 0, musicBus); tone(t, 0.3, 90, 45, 0.3, 'sine', musicBus); }
    }
    step++; if (step % 8 === 0) chord = (chord + 1) % 4;
    nextNote = t + beat;
  }
  combatPulse = ctx.combat;
}
