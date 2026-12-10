// Boot, main loop, save/load, discovery, tracking trail, title / pause flow.
import * as THREE from '../vendor/three.module.min.js';
import { G, on, emit, clamp } from './util.js';
import { updateLanterns } from './models.js';
import { buildWorld, animateWorld, LOC, PROPS, heightAt, mat } from './world.js';
import { initEnv, updateEnv, env } from './env.js';
import { initFx, updateFx } from './fx.js';
import { initAudio, updateAudio, sfx, setVolume } from './audio.js';
import { initTouch } from './touch.js';
import { toggleFullscreen } from './fullscreen.js';
import { P, initPlayer, initInput, updatePlayer, keys, tap, clearTaps } from './player.js';
import * as E from './entities.js';
import { updateQuests, startQuest, setFlag, addItem, journal, runAfter } from './quests.js';
import { initChapter2, updateChapter2, syncWorld, chapter2Summary } from './chapter2.js';
import { initEaster, updateEaster, getEnvMap } from './easter.js';
import { initSetpieces, updateSetpieces } from './setpieces.js';
import { initLandmarks, updateLandmarks } from './landmarks.js';
import { initScenery, updateScenery } from './scenery.js';
import { initHorses } from './horses.js';
import { updatePad } from './gamepad.js';
import { initLights, updateLights } from './lights.js';
import { initCull, updateCull } from './cull.js';
import { initWarm } from './warm.js';
import { initStory, updateStory, syncStory } from './story.js';
import './life.js';
import './script.js';
import { initCutscenes, updateCutscene, playCutscene } from './cutscene.js';
import { loadCharacters, restyle } from './characters.js';
import { initUI, updateHUD, showMenu, hideMenu, openPanel, closePanel, closeDoc, dialogueKey, subtitle } from './ui.js';

const SAVE = 'tlf_save_v1', SET = 'tlf_settings_v1';
const store = { get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } } };
// phones and tablets start on low graphics (they can raise it in Settings); desktops keep the default
const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
// weak hardware (few cores or little memory) starts on Low too; players can still raise it in Settings
const weak = phone || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4;
Object.assign(G.settings, { difficulty: 'normal', lang: 'ta' }, weak ? { quality: 'low' } : {}, store.get(SET) || {});
document.documentElement.lang = G.settings.lang;
G.after = []; G.entState = {}; G.props = []; G.env = env;
G.hasSave = () => !!store.get(SAVE);

const loading = document.getElementById('loading'), bar = document.getElementById('lbar');
const canvas = document.getElementById('c');
let renderer, scene, camera, prBase = 1, prScale = 1, frAvg = 16, drsT = 4, drsUp = 0, drsHold = 4;

function boot() {
  const q = G.settings.quality;
  renderer = new THREE.WebGLRenderer({ canvas, antialias: q !== 'low', powerPreference: 'high-performance' }); G.renderer = renderer;
  prBase = Math.min(devicePixelRatio, q === 'high' ? 2 : q === 'medium' ? 1.5 : 1); renderer.setPixelRatio(prBase);
  renderer.setSize(innerWidth, innerHeight);
  // colour grade: filmic ACES, then a touch more saturation and lifted mid-tones so the frontier reads warm and vibrant (free: it runs in the tone-map step)
  THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }',
    'vec3 CustomToneMapping( vec3 color ) { vec3 c = ACESFilmicToneMapping( color ); float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); return pow( clamp( mix( vec3( l ), c, 1.22 ), 0.0, 1.0 ), vec3( 0.86 ) ); }');
  renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1.25;
  renderer.shadowMap.enabled = q !== 'low'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); initLights(scene); initCull(scene);
  camera = new THREE.PerspectiveCamera(G.settings.fov, innerWidth / innerHeight, 0.1, 2000);
  initWarm(renderer, camera, scene);
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });
  bar.style.width = '20%';
  setTimeout(() => {
    buildWorld(scene, q); bar.style.width = '70%';
    initEnv(scene, q); initFx(scene); initUI(); initInput(canvas); initTouch(); initPlayer(scene, camera);
    G.ent = E; loadCharacters().catch((e) => console.warn('characters', e)); E.spawnAll(scene);
    buildProps(); buildTracks();
    P.applyStart(null);
    env.hour = 18.4;
    bar.style.width = '100%';
    setTimeout(() => { loading.classList.add('done'); showMenu('title'); G.mode = 'title'; }, 150);
    // warm the shader cache while the title screen idles, so New game / Continue does not stall on first frames
    for (const t of [2500, 12000]) setTimeout(() => { if (G.mode === 'title' && renderer.compileAsync) renderer.compileAsync(scene, camera).catch(() => {}); }, t);
    requestAnimationFrame(loop);
  }, 30);
}

// ---------- static interactables ----------
function buildProps() {
  const add = (pos, label, use, can, r) => G.props.push({ pos, label, use, can, r });
  add(PROPS.footlocker, "Search Daniel's footlocker", () => { setFlag('found_letter'); addItem('letter', 1); journal("Found Daniel's letter in the barn. He told me to talk to Ruth Hale."); }, () => !G.flags.found_letter);
  add(PROPS.strongbox, "Open Varga's strongbox", () => {
    if (!E.groupCleared('gulch')) return G.ui.toast('Not with the gang still standing.', 'bad');
    setFlag('found_manifest'); addItem('manifest', 1); addItem('idcard', 1); journal('The manifest names Daniel: "priority", shipped to Tower 9 in Saint Creek for the ORACLE Restoration Program.');
  }, () => !G.flags.found_manifest);
  for (const k of ['billboard', 'relay', 'drone', 'bunker']) add(PROPS['shard_' + k], 'Recover Silence Archive record', () => { setFlag('shard_' + k); G.ui.showDoc('shard_' + k); }, () => !G.flags['shard_' + k]);
  // the Red Lantern: bar, a hot meal at a table, and the tailor & barber's corner
  add(PROPS.saloonBar, 'Order at the bar', () => G.ui.openShop('saloon'), null, 2.2);
  add(PROPS.saloonMeal, 'Sit down for a hot meal (5 FC)', () => {
    if (G.money < 5) return G.ui.toast('Five credits for the plate, friend.', 'bad');
    G.money -= 5; P.hunger = 100; P.hp = Math.min(P.maxHp || 100, P.hp + 30); P.stamina = 100; sfx('eat'); sfx('coin');
    subtitle('Silas: Hot beans, cornbread, and a thick slab of beef. Eat up before it goes cold, Carter.', 5); G.ui.toast('Ate a hot meal: hunger and health restored');
  }, null, 2.2);
  add(PROPS.tailor, 'Visit the tailor & barber', () => openPanel('tailor'), null, 2.2);
  add(PROPS.stationBoard, 'Take the handcar to Blackwood', () => P.fastTravel('village'), () => G.flags.station_open);
  add(PROPS.villageRail, 'Take the handcar to Old Pine Station', () => P.fastTravel('station'), () => G.flags.station_open, 3);
  initChapter2(); initStory(); initCutscenes();
  initEaster(scene, renderer);
  initSetpieces(scene, getEnvMap()); initLandmarks(scene, getEnvMap()); initScenery(scene); initHorses(scene).catch((e) => console.warn('horses', e));
  G.chapterSummary = (n) => (n === 2 ? chapter2Summary() : G.storySummary?.(n));
}

// ---------- tracking trail for "The Last Rancher" ----------
let tracks = [], trackMesh;
function buildTracks() {
  const pts = [[PROPS.corral.x, PROPS.corral.z], [-360, -90], [-405, -150], [LOC.rustlers.x + 4, LOC.rustlers.z - 6]];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 4);
    for (let k = 0; k < n; k++) { const t = k / n, side = k % 2 ? 0.35 : -0.35, x = ax + (bx - ax) * t + side, z = az + (bz - az) * t; tracks.push(new THREE.Vector3(x, heightAt(x, z) + 0.05, z)); }
  }
  trackMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.22, 8), new THREE.MeshBasicMaterial({ color: 0xf2d27a, transparent: true, opacity: 0.85 }), tracks.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
  tracks.forEach((p, i) => trackMesh.setMatrixAt(i, m.compose(p, q, new THREE.Vector3(1, 1.4, 1))));
  trackMesh.visible = false; scene.add(trackMesh);
  G.nextTrack = () => { let bi = 0, bd = 1e9; tracks.forEach((p, i) => { const d = p.distanceTo(P.pos); if (d < bd) { bd = d; bi = i; } }); return tracks[Math.min(tracks.length - 1, bi + 6)]; };
}

// ---------- save / load ----------
function snapshot() {
  return { v: 1, money: G.money, rep: G.rep, bounty: G.bounty, flags: G.flags, inv: G.inv, journal: G.journal.slice(0, 60), discovered: G.discovered, quests: G.quests, tracked: G.tracked, entState: G.entState, hour: env.hour, timer: G.timer,
    p: { x: P.pos.x, z: P.pos.z, yaw: P.yaw, hp: Math.max(P.hp, 30), hunger: P.hunger, focus: P.focus, ammo: P.ammo, weapon: P.weapon, mounted: P.mounted, hx: P.horse.pos.x, hz: P.horse.pos.z } };
}
function save(manual) {
  if (G.mode === 'title' || P.dead || G.duel) return;
  if (store.set(SAVE, snapshot())) { if (manual) G.ui.toast('Game saved'); else flashSave(); }
  else if (manual) G.ui.toast('Saving is not available in this browser', 'bad');
}
function flashSave() { const s = document.getElementById('saveicon'); s.classList.remove('on'); void s.offsetWidth; s.classList.add('on'); }
function resetState() {
  Object.assign(G, { money: 15, rep: 0, bounty: 0, wanted: 0, flags: {}, inv: {}, journal: [], discovered: {}, quests: {}, tracked: null, entState: {}, timer: null, duel: null, waypoint: null, timeScale: 1, after: [] });
  Object.assign(P, { hp: 100, stamina: 100, hunger: 80, focus: 60, dead: false, weapon: 'revolver', ammo: { revolver: { clip: 6, reserve: 24 }, rifle: { clip: 10, reserve: 20 } }, crouch: false, reloadT: 0, focusOn: false });
  P.horse.stamina = 100;
}
function load(data) {
  G.runId = (G.runId || 0) + 1; resetState();
  Object.assign(G, { money: data.money, rep: data.rep, bounty: data.bounty, flags: data.flags || {}, inv: data.inv || {}, journal: data.journal || [], discovered: data.discovered || {}, quests: data.quests || {}, tracked: data.tracked, entState: data.entState || {}, timer: data.timer || null });
  env.hour = data.hour ?? 12;
  const p = data.p; Object.assign(P, { hp: p.hp, hunger: p.hunger, focus: p.focus, ammo: p.ammo, weapon: p.weapon });
  P.applyStart({ x: p.x, z: p.z, yaw: p.yaw, mounted: p.mounted, hx: p.hx, hz: p.hz });
  if (G.flags.mercer_ruined && G.mercerSaleSign) G.mercerSaleSign.visible = true;
  E.spawnAll(); syncWorld(); syncStory(); emit('objective');
  if (G.quests.q_blood?.state === 'done' && !G.quests.q_c2_sleep) startQuest('q_c2_sleep'); // saves from before Chapter 2 existed
  restyle(P.model, G.flags.look || {});
}
function tutorial() {
  G.ui.banner('Chapter 1 — The Return', 'Blackwood Valley, 2189. One hundred and seventeen years after the Great Silence.');
  const lines = ['Elias: Eight years. The valley hasn\'t changed.', 'Elias: I have.', 'Hold W to ride, Shift to gallop. Follow the ◆ on your compass.', 'Press J for your journal and M for the map. Esc pauses.'];
  const run = (G.runId = (G.runId || 0) + 1); // a save loaded meanwhile cancels the tutorial lines
  lines.forEach((l, i) => setTimeout(() => G.mode === 'play' && G.runId === run && subtitle(l, 4.5), 2500 + i * 5000));
}
function newGame() {
  resetState(); env.hour = 16.6; env.wTarget = 'clear'; env.rain = 0; env.fogK = 0; env.cloud = 0;
  if (G.mercerSaleSign) G.mercerSaleSign.visible = false;
  P.applyStart(null); E.spawnAll(); syncWorld();
  restyle(P.model, {});
  startQuest('q_home');
  journal('Came home to Blackwood Valley after eight years. Daniel has not answered a single letter in months.');
  save();
}

// ---------- menus & keys ----------
function play() { hideMenu(); G.mode = 'play'; initAudio(); setVolume(); clearTaps(); try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch {} }
on('menu', (m) => {
  if (m === 'new') { newGame(); play(); playCutscene('opening', tutorial); }
  if (m === 'continue' || m === 'load') { const d = store.get(SAVE); if (d) { load(d); play(); G.ui.toast('Save loaded'); } }
  if (m === 'resume') play();
  if (m === 'save') { G.mode = 'play'; save(true); G.mode = 'menu'; showMenu('pause'); }
  if (m === 'journal') { hideMenu(); G.mode = 'play'; openPanel('quests'); }
  if (m === 'map') { hideMenu(); G.mode = 'play'; openPanel('map'); }
  if (m === 'quit') { save(); G.mode = 'title'; showMenu('title'); }
});
on('settings', () => { store.set(SET, G.settings); document.documentElement.lang = G.settings.lang; });
on('save', () => save());
addEventListener('keydown', (e) => {
  if (G.mode === 'dialogue') { e.uiConsumed = true; dialogueKey(e.code); return; }
  if (G.mode !== 'play') e.uiConsumed = true;
  if (e.code === 'Escape' || e.code === 'KeyP') {
    if (G.mode === 'panel') return closePanel();
    if (G.mode === 'doc') return closeDoc();
    if (G.mode === 'menu' && G.menuKind === 'pause') return play();
    if (G.mode === 'menu' && G.menuKind === 'chapter') return play();
    if (G.mode === 'play') { G.mode = 'menu'; showMenu('pause'); }
    return;
  }
  if (e.code === 'KeyK') { toggleFullscreen(); return; }
  if (G.mode === 'play' && !P.dead) {
    if (e.code === 'KeyJ') openPanel('quests');
    if (e.code === 'KeyM') openPanel('map');
    if (e.code === 'KeyI') openPanel('inv');
    if (e.code === 'F5') { e.preventDefault(); save(true); }
  } else if (G.mode === 'panel' && ['KeyJ', 'KeyM', 'KeyI'].includes(e.code)) closePanel();
});
document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && G.mode === 'play' && !G.duel && !matchMedia('(pointer: coarse)').matches) { /* keep playing; click re-locks */ } });

// ---------- loop ----------
let last = performance.now(), saveT = 90, discT = 0, combat = false, titleA = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const rdt = Math.min((now - last) / 1000, 0.05); last = now;
  const dt = rdt * G.timeScale;
  updatePad(rdt);
  // dynamic resolution: slow frames lower the render scale step by step, fast ones win it back
  frAvg += (rdt * 1000 - frAvg) * 0.05;
  // aims for 60 fps: below ~57 it steps down; it only steps back up after a long run of steady full-rate frames,
  // and waits longer after each drop so it never see-saws between two scales
  if (G.mode === 'play' && (drsT -= rdt) <= 0) {
    drsT = 1; const floor = G.settings.quality === 'low' ? 0.5 : 0.6;
    let next = prScale;
    if (frAvg > 17.6) { next = Math.max(floor, prScale - (frAvg > 25 ? 0.15 : 0.08)); drsUp = 0; drsHold = Math.min(30, drsHold + 6); }
    else if (frAvg < 17.1 && (drsUp += 1) > drsHold) { next = Math.min(1, prScale + 0.05); drsUp = 0; }
    if (Math.abs(next - prScale) > 0.01) { prScale = next; renderer.setPixelRatio(prBase * prScale); renderer.setSize(innerWidth, innerHeight); }
  }
  const live = G.mode === 'play' || G.mode === 'dialogue';
  if (live) {
    G.time += dt;
    updatePlayer(dt, rdt);
    combat = E.updateEnts(dt);
    updateQuests(dt);
    updateChapter2(dt);
    updateEaster(dt);
    updateSetpieces(); updateLandmarks(dt); updateScenery(rdt, camera); updateStory(dt);
    if (G.mode === 'play' && G.after.length && !G.dlg) runAfter();
    if ((discT -= rdt) <= 0) {
      discT = 0.5;
      for (const [k, L] of Object.entries(LOC)) if (!L.hidden && !G.discovered[k] && Math.hypot(L.x - P.pos.x, L.z - P.pos.z) < L.r + 55) { G.discovered[k] = true; G.ui.banner(L.name, 'Discovered'); sfx('ui'); }
      trackMesh.visible = !!G.flags.tracking;
      if (!G.quests.q_station && Math.hypot(LOC.station.x - P.pos.x, LOC.station.z - P.pos.z) < 130) startQuest('q_station');
      if (!G.quests.q_rancher && Math.hypot(LOC.mercer.x - P.pos.x, LOC.mercer.z - P.pos.z) < 40 && !G.flags.abe_hint) { G.flags.abe_hint = true; G.ui.toast('Abe Mercer looks like he needs help.'); }
    }
    if ((saveT -= rdt) <= 0 && G.mode === 'play') { saveT = 90; save(); }
  } else if (G.mode === 'cinematic') {
    // the world keeps living behind the camera: people walk, trees swap, the story's pieces animate
    const cdt = rdt * (G.csSlow || 1); // slow-motion shots slow the living world behind the camera
    // while a filmed cutscene covers the screen the world is not drawn or simulated: all the frame time goes to the video
    if (!G.filmOn) { G.time += cdt; E.updateEnts(cdt); updateScenery(cdt, camera); updateSetpieces(); updateLandmarks(cdt); updateStory(cdt); }
    updateCutscene(rdt);
  } else if (G.mode === 'title') {
    titleA += rdt * 0.03; G.time += rdt;
    const c = LOC.ranch; camera.position.set(c.x + Math.sin(titleA) * 70, heightAt(c.x, c.z) + 26, c.z + Math.cos(titleA) * 70);
    camera.lookAt(c.x, heightAt(c.x, c.z) + 4, c.z); G.camYaw = titleA + Math.PI;
  }
  if (G.filmOn) { updateAudio(rdt, { combat: false, mode: G.mode, night: env.night, pos: P.pos, rain: 0, speed: 0, altitude: P.pos.y, inTown: false }); clearTapsSoft(); return; }
  if (G.mode !== 'menu' && G.mode !== 'panel' && G.mode !== 'doc') updateEnv(live ? dt : rdt * 0.4);
  renderer.toneMappingExposure = (1.25 - env.night * 0.25) * (G.settings.bright ?? 1); // brighter days; the mid-tone lift already opens up the night, so nights stay as dark as before
  animateWorld(rdt, env.night); updateLanterns(env.night, G.time, P.model, G.lanternOff);
  updateFx(dt);
  updateAudio(rdt, { combat, mode: G.mode, night: env.night, pos: P.pos, rain: env.rain, speed: P.speed, altitude: P.pos.y, inTown: Math.hypot(P.pos.x, P.pos.z) < 90 });
  updateHUD(rdt);
  updateLights(camera); updateCull(rdt, camera);
  renderer.render(scene, camera);
  clearTapsSoft();
}
function clearTapsSoft() { tap('KeyX'); tap('KeyL'); tap('KeyV'); tap('ControlLeft'); tap('ControlRight'); tap('KeyE'); tap('KeyF'); tap('Space'); tap('KeyC'); tap('KeyQ'); tap('KeyR'); tap('KeyH'); tap('KeyT'); tap('Digit1'); tap('Digit2'); tap('Digit3'); tap('Tab2'); }

window.__G = G; G.heightAt = heightAt; // handy for debugging in the console
G.exportVoiceLines = () => import('./voicelines.js').then((m) => m.exportVoiceLines());
Promise.all([import('./quests.js'), import('./data.js')]).then(([Q, D]) => { G.dbg = { Q, E, P, LOC, PROPS, QD: D.QUESTS, renderer, scene, camera }; });
boot();
