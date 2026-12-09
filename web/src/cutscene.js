// In-engine cutscenes: letterboxed camera moves over the live world with voiced captions.
// A cutscene is a list of shots; each shot eases the camera from one place to another while looking from one
// point to another, and may carry a caption ("Speaker: line", or plain narration). Space, Enter, Esc or a click skips.
//   opening   — a new game: the valley at dusk, Blackwood, the seized ranch, then Elias on Pine Ridge Road
//   chapter openers (first mission of Chapters 2–8), Saint Creek at night, the brothers' reunion, ORACLE's core,
//   and the epilogue at the Carter ranch, which changes with the ending.
import { CUES } from './music.js';
import * as THREE from '../vendor/three.module.min.js';
import { G } from './util.js';
import { LOC, PROPS, heightAt } from './world.js';
import { env } from './env.js';
import { speak, splitSpeaker, hush, voiceBusy } from './voice.js';
import { sfx } from './audio.js';
import { tr, addTA } from './i18n.js';

const H = (x, z) => heightAt(x, z);
// a close shot on someone that never ends up inside a hillside: fly in from the side where the ground stays lowest
function clearDir(P) {
  let best = 0, bs = 1e9;
  for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2; let m = -9; for (let d = 3; d <= 18; d += 3) m = Math.max(m, H(P.x + Math.sin(a) * d, P.z + Math.cos(a) * d) - P.y); if (m < bs) { bs = m; best = a; } }
  return best;
}
const closeOn = (P, dur, cap) => { const a = clearDir(P), sx = Math.sin(a), sz = Math.cos(a), at = (d, up) => new THREE.Vector3(P.x + sx * d, Math.max(P.y + up, H(P.x + sx * d, P.z + sz * d) + 1.6), P.z + sz * d);
  return [at(15, 5), at(5.5, 2.4), new THREE.Vector3(P.x, P.y + 1.7, P.z), null, dur, cap]; };
const smooth = (t) => t * t * (3 - 2 * t);
let cs = null, el, capEl, skipEl, dipEl;
const from = new THREE.Vector3(), to = new THREE.Vector3(), la = new THREE.Vector3(), lb = new THREE.Vector3(), tmp = new THREE.Vector3();

// ---- shot helpers: positions are [x, height above ground, z] unless `abs` ----
const P3 = (x, dy, z) => new THREE.Vector3(x, H(x, z) + dy, z);
const shot = (a, b, lookA, lookB, dur, cap) => ({ a, b, lookA, lookB: lookB || lookA, dur, cap });
// cinematography per the storyboard bible: lens (mm, full-frame), colour grade, dip from black, slow motion, sound cues [[name, delay]]
const W = (s, o) => Object.assign(s, o);
const lensFov = (mm) => (2 * Math.atan(12 / mm) * 180) / Math.PI;
const GRADE = {
  warm: 'sepia(.22) saturate(1.15) contrast(1.06) brightness(1.02)', fire: 'sepia(.3) saturate(1.2) contrast(1.18) brightness(.94)',
  city: 'saturate(1.12) contrast(1.14) hue-rotate(-8deg)', north: 'saturate(.62) contrast(1.06) brightness(1.06) hue-rotate(8deg)',
  cold: 'saturate(.7) contrast(1.1) brightness(.94) hue-rotate(12deg)', ember: 'sepia(.35) saturate(1.35) contrast(1.16)',
  oracle: 'saturate(.45) contrast(1.28) brightness(1.06)', tube: 'sepia(.42) saturate(1.3) contrast(1.1)', dawn: 'sepia(.16) saturate(1.22) brightness(1.05)',
};
const orbit = (c, r0, r1, y0, y1, ang0, ang1, dur, cap, lookY = 3) => shot(
  new THREE.Vector3(c.x + Math.sin(ang0) * r0, H(c.x, c.z) + y0, c.z + Math.cos(ang0) * r0),
  new THREE.Vector3(c.x + Math.sin(ang1) * r1, H(c.x, c.z) + y1, c.z + Math.cos(ang1) * r1),
  new THREE.Vector3(c.x, H(c.x, c.z) + lookY, c.z), null, dur, cap);

export const SCENES = {
  opening: () => {
    const P = G.player.pos, v = LOC.village, r = LOC.ranch;
    return { hour: 17.2, shots: [
      // 24mm aerial glide over the valley at golden hour; prairie wind through dead wires
      W(shot(P3(-430, 38, 410), P3(-330, 30, 330), P3(r.x, 6, r.z), P3(r.x + 20, 4, r.z - 10), 10, 'Blackwood Valley, 2189. One hundred and seventeen years after the Great Silence.'), { lens: 24, grade: 'warm', fade: 1.2, sfx: [['gust', 0.2], ['gust', 5]] }),
      // 40mm dolly push down the frontier street; anvil and saddle leather
      W(shot(P3(v.x - 70, 16, v.z - 26), P3(v.x + 40, 11, v.z - 22), P3(v.x - 10, 3, v.z), P3(v.x + 20, 3, v.z), 9, 'Narrator: When the machines went quiet, the towns that lived learned to ride, to shoot, and to forget.'), { lens: 40, grade: 'warm', fade: 0.6, sfx: [['anvil', 0.8], ['anvil', 1.6], ['anvil', 4.2]] }),
      // 35mm over the seized ranch as the shadows lengthen; barbed wire snapping tight
      W(orbit(r, 80, 50, 34, 18, 0.6, 1.6, 9, 'Narrator: Blackwell Industries learned something else. That a quiet world can be bought, one ranch at a time.'), { lens: 35, grade: 'warm', sfx: [['wire', 2.5], ['wire', 5.5]] }),
      // 28mm low tilt-up the relay tower against a bruised sky; 28 Hz hum building
      W(shot(P3(LOC.relay.x - 30, 1.6, LOC.relay.z + 22), P3(LOC.relay.x - 24, 3, LOC.relay.z + 17), P3(LOC.relay.x, 3, LOC.relay.z), P3(LOC.relay.x, 26, LOC.relay.z), 7, 'Narrator: And on the ridges, the old towers have started to hum again.'), { lens: 28, grade: 'oracle', sfx: [['subbass', 0]] }),
      // 65mm close on Elias; the hum cuts to the rustle of an old letter
      W(shot(...closeOn(P, 7, "Elias: Eight years. Daniel, you'd better have a good reason for not writing.")), { lens: 65, grade: 'warm', sfx: [['paper', 0.3]] }),
    ] };
  },
  q_c2_sleep: () => ({ shots: [W(orbit(LOC.camp, 60, 30, 26, 10, 2.2, 3.0, 8, "Elias: No roof, no money, no brother. Start with a fire. Then start again."), { lens: 35, grade: 'fire', fade: 0.8, sfx: [['crackle', 0.2], ['crackle', 2.4], ['crackle', 4.8]] })] }),
  q_c3_gather: () => {
    const B = LOC.eagleLift, L = LOC.eagle;
    return { shots: [
      W(shot(P3(B.x + 60, 14, B.z + 30), P3(B.x + 20, 30, B.z + 10), P3(-840, 70, -96), null, 8, "Martha (in a letter): The Gathering meets at Eagle's Rest at the new moon. Come unarmed. Come anyway."), { lens: 35, grade: 'warm', fade: 0.8, sfx: [['paper', 0.2]] }),
      W(shot(P3(L.x + 14, 6, L.z + 12), P3(L.x + 6, 4, L.z + 6), P3(L.x, 2, L.z), null, 6, "Narrator: Every town that Blackwell has bled sends someone to the table."), { lens: 40, grade: 'fire', sfx: [['clatter', 0.6], ['clatter', 1.5], ['clatter', 2.3]] }),
    ] };
  },
  q_c4_city: () => {
    const s = LOC.saint;
    return { hour: 20.8, shots: [
      W(shot(P3(s.x + 110, 26, s.z + 40), P3(s.x + 70, 18, s.z + 14), P3(s.x, 8, s.z), null, 8, 'Elias: Saint Creek. The lamps never go out here. Neither does the money.'), { lens: 28, grade: 'city', fade: 0.8, sfx: [['tram', 1], ['hum', 0]] }),
      W(shot(P3(s.x + 20, 4, s.z - 20), P3(s.x + 8, 8, s.z - 36), P3(s.x, 8, s.z - 52), P3(s.x, 44, s.z - 52), 7, 'Narrator: Above it all turns the ring of Tower 9. Somewhere beneath it is Daniel.'), { lens: 28, grade: 'city', sfx: [['boots', 0.5], ['subbass', 1]] }),
    ] };
  },
  q_c5_road: () => {
    const ip = LOC.ironpass, fz = LOC.frozen;
    return { shots: [
      W(shot(P3(ip.x + 60, 26, ip.z - 40), P3(ip.x + 26, 14, ip.z - 14), P3(ip.x, 4, ip.z), P3(fz.x, 4, fz.z), 9, 'Evelyn: Every relay up there still answers ORACLE. If the network wakes, it wakes from the north.'), { lens: 85, grade: 'north', fade: 0.8, sfx: [['gale', 0], ['chime', 3], ['chime', 5.5]] }),
    ] };
  },
  q_c6_trust: () => {
    const e = LOC.eagle, w = LOC.settle;
    return { shots: [
      W(shot(P3(e.x + 30, 12, e.z + 20), P3(e.x + 12, 8, e.z + 8), P3(e.x, 2, e.z), null, 7, 'Narrator: While Elias walked the snow, grey coats came to Eagle\'s Rest with a list of names.'), { lens: 35, grade: 'cold', fade: 0.8, sfx: [['boots', 0.3], ['wood', 2.2]] }),
      W(orbit(w, 70, 40, 24, 14, 4, 4.8, 7, 'Narrator: Somebody had sold the Gathering. Willow Flats wanted to know who.'), { lens: 40, grade: 'dawn', fade: 0.5, sfx: [['bolt', 2], ['bolt', 2.6]] }),
    ] };
  },
  reunion: () => {
    const d = PROPS.daniel6, P = G.player.pos;
    const back = new THREE.Vector3(P.x + (P.x - d.x) * 0.25, P.y + 2.2, P.z + (P.z - d.z) * 0.25);
    return { shots: [
      // 50mm, world at half speed: embers and ash drift, the figure walks out of the smoke
      W(shot(P3(d.x + 12, 3, d.z + 10), P3(d.x + 5, 2, d.z + 4), P3(d.x, 1.7, d.z), null, 8, 'Narrator: Out of the smoke walked a man Elias had crossed the whole frontier to find.'), { lens: 50, grade: 'ember', slow: 0.45, fade: 0.8, sfx: [['crackle', 0.5], ['crackle', 3]] }),
      // 85mm two-shot; ringing silence and a single heartbeat
      W(shot(back, new THREE.Vector3(back.x * 0.6 + d.x * 0.4, back.y - 0.4, back.z * 0.6 + d.z * 0.4), new THREE.Vector3(d.x, d.y + 1.7, d.z), null, 5, 'Elias: ...Daniel?'), { lens: 85, grade: 'ember', slow: 0.45, sfx: [['ring', 0], ['heartbeat', 1.2]] }),
    ] };
  },
  q_c7_alliance: () => {
    const df = LOC.dustfall;
    return { shots: [
      W(shot(P3(df.x - 110, 34, df.z - 60), P3(df.x - 70, 24, df.z - 34), P3(df.x, 6, df.z), null, 9, "Daniel (through the towers): I'm at Dustfall, Eli. The gate is open. Bring whoever you trust."), { lens: 35, grade: 'tube', fade: 0.6, sfx: [['static', 0], ['static', 2.5], ['chime', 4]] }),
    ] };
  },
  core: () => {
    const c = PROPS.oracle;
    const y = H(c.x, c.z), at = new THREE.Vector3(c.x, y + 2.6, c.z - 2);
    return { shots: [
      // 21mm symmetrical crane: doors grind apart, a slow monolithic push-in on the core (no voice)
      W(shot(new THREE.Vector3(c.x, y + 9, c.z - 18), new THREE.Vector3(c.x, y + 4, c.z - 10), at, null, 5, null), { lens: 21, grade: 'oracle', fade: 1, sfx: [['servo', 0], ['subbass', 0.4], ['servo', 2.2]] }),
      // 100mm on the optical aperture as it locks onto Elias
      W(orbit(new THREE.Vector3(c.x, 0, c.z - 2), 9, 5, 4, 2.6, 0.4, 2.2, 9, 'ORACLE: CONTINUITY NODE DUSTFALL. KEY HOLDER PRESENT. REFLEX UNIT 7 APPROACHING.', 2.6), { lens: 50, grade: 'oracle', sfx: [['chime', 0.2], ['subbass', 0.5]] }),
    ] };
  },
  q_c8_after: () => {
    const v = LOC.village;
    return { hour: 6.4, shots: [
      W(shot(P3(v.x - 120, 40, v.z + 90), P3(v.x - 70, 26, v.z + 50), P3(v.x, 6, v.z), null, 9, 'Narrator: Morning came to the frontier the way it always had. Only the people had changed.'), { lens: 28, grade: 'dawn', fade: 1.2, sfx: [['birds', 0.4], ['birds', 3.5]] }),
    ] };
  },
  epilogue: () => {
    const p = PROPS.porch, f = G.flags;
    const last = f.end_oracle ? 'Narrator: On clear nights the towers sing, and the Carter porch light answers.' : f.end_destroy ? 'Narrator: The frontier lost its oldest machine. It found it did not need it.' : f.end_council ? 'Narrator: The frontier kept its well and its granary, and argued about everything else. It was free.' : 'Narrator: The frontier went quiet again. This time, it was the quiet of people sleeping.';
    return { hour: 21, shots: [
      W(orbit(p, 24, 30, 7, 10, 0.8, 1.8, 8, 'Narrator: Elias Carter came home to Blackwood Valley looking for his brother.', 1.4), { lens: 40, grade: 'warm', fade: 1, sfx: [['hammer', 1], ['hammer', 3.2], ['hammer', 5]] }),
      W(shot(new THREE.Vector3(p.x + 22, p.y + 10, p.z + 20), new THREE.Vector3(p.x + 45, p.y + 60, p.z + 60), new THREE.Vector3(p.x, p.y + 1, p.z), new THREE.Vector3(p.x, p.y + 30, p.z), 11, last), { lens: 28, grade: 'dawn', sfx: [['crackle', 1], ['crackle', 5]] }),
    ] };
  },
};

// ---- filmed cutscenes ----
// Each scene can play a pre-rendered film (assets/video/<id>.mp4) instead of the in-engine shots. The captions are the
// scene's own lines (same order, same Tamil text and voice clips); each cue is [start second in the film, line index].
// A cue waits for the previous voice line to finish, so voices never overlap. If the film cannot load or stalls, the
// in-engine version plays instead, so a cutscene never breaks.
const FILMS = {
  opening: [[0.3, 0], [8.7, 2], [16.9, 3], [23.2, 4]],
  q_c2_sleep: [[0.6, 0]],
  q_c3_gather: [[0.5, 0], [8.4, 1]],
  q_c4_city: [[0.6, 0], [6.0, 1]],
  q_c5_road: [[5.2, 0]],
  q_c6_trust: [[2.2, 0], [9.2, 1]],
  reunion: [[0.5, 0], [10.6, 1]],
  q_c7_alliance: [[9.8, 0]],
  core: [[6.4, 0]],
  q_c8_after: [[1.5, 0]],
  epilogue: [[0.8, 0], [6.0, 1]],
};
const ORDER = Object.keys(FILMS), filmFailed = new Set();
const filmSrc = (id) => `assets/video/${id}.mp4`;
let vid = null;
// warm the browser cache for a film (the next one in the story, or the opening on the title screen)
export function prefetchFilm(id) { if (FILMS[id] && !filmFailed.has(id)) fetch(filmSrc(id), { priority: 'low' }).catch(() => {}); }
function startFilm() {
  const cues = FILMS[cs.id]; if (!cues || filmFailed.has(cs.id) || G.settings?.films === false) return false;
  const caps = cs.def.shots.filter((s) => s.cap).map((s) => s.cap);
  vid.src = filmSrc(cs.id); vid.currentTime = 0; vid.style.display = 'block';
  vid.volume = Math.min(1, 0.7 * (G.settings?.volume ?? 1));
  cs.film = { cues: cues.filter(([, i]) => caps[i]).map(([t, i]) => ({ t, cap: caps[i] })), k: 0, capAt: 0, wait: 0, playing: false };
  vid.onplaying = () => { if (cs?.film) cs.film.playing = true; };
  vid.onerror = () => filmFail();
  vid.play().catch(() => { vid.muted = true; vid.play().catch(() => filmFail()); }); // autoplay with sound refused: play muted
  G.filmOn = true; capEl.classList.remove('on'); hush(); // a film starts clean: no line from the world talks over it
  return true;
}
function stopFilm() { if (!vid) return; vid.onplaying = vid.onerror = null; vid.pause(); vid.removeAttribute('src'); vid.load(); vid.style.display = 'none'; G.filmOn = false; }
// the film would not play: fall back to the in-engine shots of the same scene
function filmFail() {
  if (!cs?.film) return; filmFailed.add(cs.id); cs.film = null; stopFilm(); hush();
  cs.i = -1; next();
}
function showCap(cap) {
  const [who, line] = splitSpeaker(tr(cap)), [enWho, enLine] = splitSpeaker(cap);
  capEl.innerHTML = who ? `<b>${esc(who)}</b><span>${esc(line)}</span>` : `<span class="narr">${esc(line)}</span>`;
  capEl.classList.add('on');
  speak(enWho || 'narrator', enLine, line);
}
function updateFilm(dt) {
  const f = cs.film, t = vid.currentTime, busy = voiceBusy();
  if (!f.playing) { f.wait += dt; if (f.wait > 8) filmFail(); return; } // never started (offline, unsupported codec): fall back
  // the film's own sound sits under the voices
  vid.volume = Math.min(1, (busy ? 0.35 : 0.7) * (G.settings?.volume ?? 1));
  const c = f.cues[f.k];
  if (c && t >= c.t && !busy) { showCap(c.cap); f.k++; f.capAt = cs.t; }
  else if (capEl.classList.contains('on') && !busy && cs.t - f.capAt > 2.5) capEl.classList.remove('on');
  // done once the film has ended and the last line has been spoken (the last frame holds while a voice finishes)
  if ((vid.ended || t >= (vid.duration || 1e9) - 0.05) && f.k >= f.cues.length && !busy) endCutscene();
}

export function initCutscenes() {
  addTA(TA_CS);
  el = document.createElement('div'); el.id = 'cs'; el.innerHTML = '<div class="dip"></div><div class="vig"></div><div class="cap"></div><div class="skip"></div>'; document.body.appendChild(el);
  capEl = el.querySelector('.cap'); skipEl = el.querySelector('.skip'); dipEl = el.querySelector('.dip');
  vid = document.createElement('video'); vid.id = 'csfilm'; vid.playsInline = true; vid.preload = 'auto'; vid.setAttribute('playsinline', '');
  const lb = document.getElementById('lbox'); lb ? lb.before(vid) : document.body.appendChild(vid);
  const skip = (e) => { if (!cs) return; if (e.type === 'keydown' && !['Space', 'Enter', 'Escape', 'NumpadEnter'].includes(e.code)) return; e.preventDefault?.(); e.stopImmediatePropagation?.(); if (cs.t > 0.6) endCutscene(); };
  addEventListener('keydown', skip, true); el.addEventListener('click', skip);
  G.cutscene = playCutscene;
  setTimeout(() => prefetchFilm('opening'), 1500); // ready by the time a new game starts
}

export function playCutscene(id, done) {
  const make = SCENES[id]; if (!make || cs) { done?.(); return false; }
  const def = make();
  cs = { id, def, i: -1, t: 0, st: 0, done, prevMode: G.mode, hour: env.hour };
  if (def.hour != null) env.hour = def.hour;
  G.mode = 'cinematic'; G.csCue = CUES[id] || null; document.exitPointerLock?.();
  document.getElementById('lbox')?.classList.add('on');
  el.classList.add('on'); skipEl.textContent = tr('Space — skip');
  if (!startFilm()) next();
  return true;
}
function next() {
  cs.i++; cs.st = 0;
  const s = cs.def.shots[cs.i]; if (!s) return endCutscene();
  const cam = G.camera, canvas = G.renderer?.domElement || document.querySelector('canvas');
  cam.fov = lensFov(s.lens || 35); cam.updateProjectionMatrix(); G.recull?.();
  if (canvas) canvas.style.filter = GRADE[s.grade] || '';
  if (s.fade) { dipEl.style.transition = 'none'; dipEl.style.opacity = 1; void dipEl.offsetWidth; dipEl.style.transition = `opacity ${s.fade}s ease-out`; dipEl.style.opacity = 0; }
  G.csSlow = s.slow || 1;
  cs.cues = (s.sfx || []).map(([n, t]) => ({ n, t }));
  if (s.cap) {
    const [who, line] = splitSpeaker(tr(s.cap)), [enWho, enLine] = splitSpeaker(s.cap);
    capEl.innerHTML = who ? `<b>${esc(who)}</b><span>${esc(line)}</span>` : `<span class="narr">${esc(line)}</span>`;
    capEl.classList.add('on');
    speak(enWho || 'narrator', enLine, line);
  } else capEl.classList.remove('on');
}
const esc = (s) => String(s).replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

export function updateCutscene() {
  if (!cs) return false;
  // wall-clock timing: shot lengths stay exact even when frames are slow (the game's frame step is capped)
  const now = performance.now(), dt = Math.min(0.5, (now - (cs.last || now)) / 1000); cs.last = now;
  cs.t += dt; cs.st += dt;
  if (cs.film) { updateFilm(dt); return true; }
  const s = cs.def.shots[cs.i]; if (!s) return false;
  for (const c of cs.cues) if (!c.done && cs.st >= c.t) { c.done = true; sfx(c.n); }
  const k = smooth(Math.min(1, cs.st / s.dur));
  const cam = G.camera;
  cam.position.lerpVectors(s.a, s.b, k);
  tmp.lerpVectors(s.lookA, s.lookB, k); cam.lookAt(tmp);
  // keep the caption on screen for the last moments of a shot, then fade it before the cut
  // hold the final frame while the line is still being spoken (up to 6 s), so voices are never cut off
  const hold = s.cap && cs.st >= s.dur - 0.4 && voiceBusy() && cs.st < s.dur + 6;
  if (cs.st > s.dur - 0.4 && !hold) capEl.classList.remove('on');
  if (cs.st >= s.dur && !hold) next();
  return true;
}
export function endCutscene() {
  if (!cs) return;
  const c = cs; cs = null; hush(); stopFilm();
  prefetchFilm(ORDER[ORDER.indexOf(c.id) + 1]);
  el.classList.remove('on'); capEl.classList.remove('on'); G.csSlow = 1; G.csCue = null;
  const canvas = G.renderer?.domElement || document.querySelector('canvas'); if (canvas) canvas.style.filter = '';
  document.getElementById('lbox')?.classList.remove('on');
  if (G.mode === 'cinematic') G.mode = 'play';
  if (G.player) G.camYaw = G.player.yaw;
  c.done?.();
}
export const inCutscene = () => !!cs;

const TA_CS = {
  'Space — skip': 'Space — தவிர்',
  'Blackwood Valley, 2189. One hundred and seventeen years after the Great Silence.': 'பிளாக்வுட் பள்ளத்தாக்கு, 2189. பேரமைதிக்குப் பிறகு நூற்றுப் பதினேழு ஆண்டுகள்.',
  'Narrator: When the machines went quiet, the towns that lived learned to ride, to shoot, and to forget.': 'கதைசொல்லி: இயந்திரங்கள் அமைதியானபோது, பிழைத்த ஊர்கள் குதிரை ஏறவும், சுடவும், மறக்கவும் கற்றுக்கொண்டன.',
  'Narrator: Blackwell Industries learned something else. That a quiet world can be bought, one ranch at a time.': 'கதைசொல்லி: பிளாக்வெல் இண்டஸ்ட்ரீஸ் வேறொன்றைக் கற்றுக்கொண்டது. அமைதியான உலகத்தை, ஒவ்வொரு பண்ணையாக, விலைக்கு வாங்கலாம் என்று.',
  'Narrator: And on the ridges, the old towers have started to hum again.': 'கதைசொல்லி: மலை முகடுகளில், பழைய கோபுரங்கள் மீண்டும் முனக ஆரம்பித்திருக்கின்றன.',
  "Elias: Eight years. Daniel, you'd better have a good reason for not writing.": 'எலியாஸ்: எட்டு வருஷம். டேனியல், கடிதம் எழுதாததுக்கு உன்கிட்ட நல்ல காரணம் இருக்கணும்.',
  'Elias: No roof, no money, no brother. Start with a fire. Then start again.': 'எலியாஸ்: கூரை இல்லை, பணம் இல்லை, தம்பி இல்லை. ஒரு நெருப்பிலிருந்து ஆரம்பி. அப்புறம் மறுபடியும் ஆரம்பி.',
  "Martha (in a letter): The Gathering meets at Eagle's Rest at the new moon. Come unarmed. Come anyway.": 'மார்த்தா (கடிதத்தில்): அமாவாசை அன்று ஈகிள்ஸ் ரெஸ்ட்டில் கூட்டம். ஆயுதம் இல்லாமல் வா. எப்படியும் வா.',
  'Narrator: Every town that Blackwell has bled sends someone to the table.': 'கதைசொல்லி: பிளாக்வெல் ரத்தம் உறிஞ்சிய ஒவ்வொரு ஊரும் மேசைக்கு ஒருவரை அனுப்புகிறது.',
  'Elias: Saint Creek. The lamps never go out here. Neither does the money.': 'எலியாஸ்: செயிண்ட் க்ரீக். இங்கே விளக்குகள் அணையவே அணையாது. பணமும் அப்படித்தான்.',
  'Narrator: Above it all turns the ring of Tower 9. Somewhere beneath it is Daniel.': 'கதைசொல்லி: எல்லாவற்றுக்கும் மேலே டவர் 9-ன் வளையம் சுழல்கிறது. அதன் கீழே எங்கோ டேனியல்.',
  'Evelyn: Every relay up there still answers ORACLE. If the network wakes, it wakes from the north.': 'எவலின்: அங்கே இருக்கிற ஒவ்வொரு ரிலேயும் இன்னும் ஓரக்கிளுக்குப் பதில் சொல்லுது. வலையமைப்பு விழிச்சா, வடக்கிலிருந்துதான் விழிக்கும்.',
  "Narrator: While Elias walked the snow, grey coats came to Eagle's Rest with a list of names.": 'கதைசொல்லி: எலியாஸ் பனியில் நடந்துகொண்டிருந்தபோது, சாம்பல் கோட்டுக்காரர்கள் பெயர்ப் பட்டியலோடு ஈகிள்ஸ் ரெஸ்ட்டுக்கு வந்தார்கள்.',
  'Narrator: Somebody had sold the Gathering. Willow Flats wanted to know who.': 'கதைசொல்லி: யாரோ கூட்டத்தை விற்றுவிட்டார்கள். யார் என்று வில்லோ ஃப்ளாட்ஸ் அறிய விரும்பியது.',
  'Narrator: Out of the smoke walked a man Elias had crossed the whole frontier to find.': 'கதைசொல்லி: புகைக்குள்ளிருந்து ஒருவர் நடந்து வந்தார் — எலியாஸ் எல்லைப்புறம் முழுவதும் தேடிய மனிதர்.',
  'Elias: ...Daniel?': 'எலியாஸ்: ...டேனியல்?',
  "Daniel (through the towers): I'm at Dustfall, Eli. The gate is open. Bring whoever you trust.": 'டேனியல் (கோபுரங்கள் வழியாக): நான் டஸ்ட்ஃபால்ல இருக்கேன், எலி. வாசல் திறந்திருக்கு. நீ நம்புறவங்களைக் கூட்டிட்டு வா.',
  'ORACLE: CONTINUITY NODE DUSTFALL. KEY HOLDER PRESENT. REFLEX UNIT 7 APPROACHING.': 'ஓரக்கிள்: தொடர்ச்சி முனையம் டஸ்ட்ஃபால். சாவி வைத்திருப்பவர் உள்ளார். ரிஃப்ளெக்ஸ் அலகு 7 நெருங்குகிறது.',
  'Narrator: Morning came to the frontier the way it always had. Only the people had changed.': 'கதைசொல்லி: எல்லைப்புறத்துக்கு காலை எப்போதும் போலவே வந்தது. மனிதர்கள் மட்டும் மாறியிருந்தார்கள்.',
  'Narrator: Elias Carter came home to Blackwood Valley looking for his brother.': 'கதைசொல்லி: எலியாஸ் கார்ட்டர் தன் தம்பியைத் தேடி பிளாக்வுட் பள்ளத்தாக்குக்குத் திரும்பி வந்தான்.',
  'Narrator: On clear nights the towers sing, and the Carter porch light answers.': 'கதைசொல்லி: தெளிவான இரவுகளில் கோபுரங்கள் பாடுகின்றன, கார்ட்டர் தாழ்வார விளக்கு பதில் சொல்கிறது.',
  'Narrator: The frontier lost its oldest machine. It found it did not need it.': 'கதைசொல்லி: எல்லைப்புறம் தன் பழமையான இயந்திரத்தை இழந்தது. அது தேவையில்லை என்று கண்டுகொண்டது.',
  'Narrator: The frontier kept its well and its granary, and argued about everything else. It was free.': 'கதைசொல்லி: எல்லைப்புறம் தன் கிணற்றையும் களஞ்சியத்தையும் வைத்துக்கொண்டது, மற்ற எல்லாவற்றைப் பற்றியும் வாதாடியது. அது சுதந்திரமாக இருந்தது.',
  'Narrator: The frontier went quiet again. This time, it was the quiet of people sleeping.': 'கதைசொல்லி: எல்லைப்புறம் மீண்டும் அமைதியானது. இந்த முறை, அது மக்கள் உறங்கும் அமைதி.',
  Narrator: 'கதைசொல்லி',
};
