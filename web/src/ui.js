// HUD, compass, objective marker, dialogue box, journal, map, shop, inventory, settings and full-screen menus.
import * as THREE from '../vendor/three.module.min.js';
import { G, clamp, emit, on, angDiff } from './util.js';
import { LOC, PROPS, heightAt, roadDist, riverDist, HALF, SIZE } from './world.js';
import { QUESTS, ITEMS, DOCS, SHOPS, WEAPONS } from './data.js';
import { currentObjective, dialogueAdvance, dialogueChoose, act } from './quests.js';
import { tr } from './i18n.js';
import { speak, splitSpeaker, hush, hasTamilVoice, TA_F, genderOf } from './voice.js';
import { ents, labels as entLabels, hpBars, get } from './entities.js';
import { sfx, setVolume } from './audio.js';
import { outfits, restyle, HATS } from './characters.js';
import { env, clockText } from './env.js';
import { initMinimap, updateMinimap } from './minimap.js';
import { toggleFullscreen, fsSupported, fsElement, syncFullscreenButtons } from './fullscreen.js';

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let el = {}, panelOpen = null, labelPool = [], barPool = [], mapCanvas, mapBase;

export function initUI() {
  for (const id of ['hud', 'compass', 'cmarks', 'clock', 'obj', 'toasts', 'hp', 'st', 'fo', 'hs', 'hunger', 'wname', 'wammo', 'money', 'cross', 'hitm', 'prompt', 'labels', 'sub', 'wanted', 'timer', 'hurt', 'vign', 'dlg', 'dwho', 'dline', 'dch', 'lbox', 'panel', 'ptabs', 'pbody', 'doc', 'menu', 'fade', 'banner', 'qmark', 'hint', 'focusfx', 'horsebar'])
    el[id] = document.getElementById(id);
  initMinimap();
  G.ui = { toast, subtitle, objective: renderObjective, dialogueOpen, dialogueLine, dialogueChoices, dialogueClose, showDoc, openShop, chapterEnd, death, hurtDir, hitmark, bark, banner, fade, hint, weaponFlash: () => { el.wname.classList.remove('flash'); void el.wname.offsetWidth; el.wname.classList.add('flash'); } };
  on('objective', renderObjective);
  el.dlg.addEventListener('click', (e) => { if (!e.target.closest('button')) dialogueAdvance(); });
  el.dch.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) dialogueChoose(+b.dataset.i); });
  el.panel.addEventListener('click', onPanelClick);
  el.menu.addEventListener('click', onMenuClick);
  el.doc.addEventListener('click', (e) => { if (e.target.closest('[data-close]')) closeDoc(); });
  el.menu.addEventListener('input', onSettingInput);
  for (let i = 0; i < 14; i++) { const d = document.createElement('div'); d.className = 'lbl'; el.labels.appendChild(d); labelPool.push(d); }
  for (let i = 0; i < 10; i++) { const d = document.createElement('div'); d.className = 'hpb'; d.innerHTML = '<i></i>'; el.labels.appendChild(d); barPool.push(d); }
  buildMap();
}

// ---------- toasts / hints / subtitles ----------
export function toast(text, kind = '') {
  if (kind === 'big') return banner('', text);
  const t = document.createElement('div'); t.className = 'toast ' + kind; t.textContent = text; el.toasts.prepend(t);
  setTimeout(() => t.classList.add('out'), 4200); setTimeout(() => t.remove(), 4800);
  while (el.toasts.children.length > 4) el.toasts.lastChild.remove();
}
let hintT = 0; function hint(t) { el.hint.textContent = t; el.hint.classList.add('on'); hintT = 2.5; }
// subtitles: speaker name on its own small line, the line itself below, sized to the viewport; every line is voiced
let subT = 0;
function showSub(who, line, t) {
  el.sub.innerHTML = (who ? `<b>${esc(who)}</b>` : '') + `<span>${esc(line)}</span>`;
  el.sub.classList.toggle('narr', !who); el.sub.classList.add('on');
  subT = Math.max(t, 1.2 + line.length * 0.06);
}
function bark(who, line, sex) { const g = genderOf(who, sex), shown = (G.settings?.lang !== 'en' && g === 'f' && TA_F[line]) || tr(line); showSub(tr(who), shown, 3.5); speak(who, line.replace(/\{bounty\}/g, G.bounty), shown, line, g); }
export function subtitle(text, t = 5) {
  const [enWho, enLine] = splitSpeaker(text), [who, line] = splitSpeaker(tr(text));
  showSub(who, line, t); if (enWho) speak(enWho.replace(/\s*\(.*\)$/, ''), enLine, line);
}
let banT = 0; function banner(title, text) { el.banner.innerHTML = (title ? `<h2>${esc(title)}</h2>` : '') + (text ? `<p>${esc(text)}</p>` : ''); el.banner.classList.add('on'); banT = 4.5; }
function fade(on) { el.fade.classList.toggle('on', on); }
function hurtDir(a) { el.hurt.style.setProperty('--a', `${-a}rad`); el.hurt.classList.remove('on'); void el.hurt.offsetWidth; el.hurt.classList.add('on'); }
function hitmark(kill, head) { el.hitm.className = 'on' + (kill ? ' kill' : '') + (head ? ' head' : ''); setTimeout(() => (el.hitm.className = ''), 180); }

// ---------- objective & quest targets ----------
function renderObjective() {
  const o = currentObjective();
  el.obj.innerHTML = o ? `<div class="qt ${o.kind}">${esc(o.title)}</div><div class="qs">${esc(o.text)}</div>` : '<div class="qs dim">No tracked objective — open the Journal (J)</div>';
}
export function targetPos(t) {
  if (!t) return null;
  const [k, v] = t.split(':');
  if (k === 'loc') return new THREE.Vector3(LOC[v].x, heightAt(LOC[v].x, LOC[v].z), LOC[v].z);
  if (k === 'prop') return PROPS[v];
  if (k === 'npc') { const e = get(v); return e && e.alive ? e.pos : null; }
  if (k === 'group') { let best = null, bd = 1e9; for (const e of ents) if (e.group === v && e.alive && !e.ko && e.state !== 'surrender') { const d = e.pos.distanceTo(G.player.pos); if (d < bd) { bd = d; best = e.pos; } } return best; }
  if (t === 'tracks') return G.nextTrack ? G.nextTrack() : null;
  if (k === 'fn') return G.targets?.[v]?.() || null;
  return null;
}

// ---------- dialogue ----------
let typing = null;
function dialogueOpen() { el.dlg.classList.add('on'); el.lbox.classList.add('on'); el.dch.innerHTML = ''; document.exitPointerLock?.(); }
function dialogueLine(who, text, self, en, id) {
  if (en !== undefined) speak(id || who, en, text);
  el.dch.innerHTML = ''; el.dwho.textContent = who; el.dwho.className = self ? 'self' : '';
  el.dline.textContent = ''; let i = 0; clearInterval(typing);
  typing = setInterval(() => { i += 2; el.dline.textContent = text.slice(0, i); if (i >= text.length) clearInterval(typing); }, 16);
  el.dline.dataset.full = text; el.dch.innerHTML = '<div class="cont">Click or press Space to continue</div>';
}
function dialogueChoices(list) {
  clearInterval(typing); el.dline.textContent = el.dline.dataset.full || '';
  el.dch.innerHTML = list.map((c, i) => `<button data-i="${i}"><kbd>${i + 1}</kbd>${esc(c)}</button>`).join('');
}
function dialogueClose() { hush(); clearInterval(typing); el.dlg.classList.remove('on'); el.lbox.classList.remove('on'); }
export function dialogueKey(code) {
  if (!G.dlg) return;
  if (G.dlg.choices) { const n = +code.replace('Digit', '') - 1; if (code.startsWith('Digit') && n >= 0) dialogueChoose(n); return; }
  if (['Space', 'KeyE', 'Enter'].includes(code)) {
    if (el.dline.textContent.length < (el.dline.dataset.full || '').length) { clearInterval(typing); el.dline.textContent = el.dline.dataset.full; }
    else dialogueAdvance();
  }
}

// ---------- documents ----------
function showDoc(id) { const d = DOCS[id]; if (!d) return; el.doc.innerHTML = `<article><h3>${esc(d.title)}</h3><p>${esc(d.body)}</p><button data-close>Close (Esc)</button></article>`; el.doc.classList.add('on'); G.prevMode = G.mode === 'doc' ? G.prevMode : G.mode; G.mode = 'doc'; document.exitPointerLock?.(); sfx('ui'); }
export function closeDoc() { el.doc.classList.remove('on'); G.mode = G.prevMode === 'dialogue' ? 'play' : (G.prevMode || 'play'); if (G.mode === 'doc') G.mode = 'play'; }

// ---------- panels: journal, map, inventory, shop ----------
const price = (p) => Math.max(1, Math.round(p * (1 - G.rep / 250)));
export function openPanel(tab, shop) {
  panelOpen = { tab, shop }; G.prevMode = G.mode === 'panel' ? G.prevMode : G.mode; G.mode = 'panel'; document.exitPointerLock?.();
  el.panel.classList.add('on'); renderPanel(); sfx('ui');
}
export function closePanel() { el.panel.classList.remove('on'); panelOpen = null; G.mode = 'play'; }
function openShop(id) { openPanel('shop', id); }
function renderPanel() {
  const p = panelOpen; if (!p) return;
  const tabs = p.tab === 'tailor' ? [['tailor', 'Tailor & Barber — Red Lantern']] : p.tab === 'shop' ? [['shop', SHOPS[p.shop].name]] : [['quests', 'Quests'], ['map', 'Map'], ['inv', 'Satchel'], ['journal', 'Journal'], ['archive', 'Archive'], ['char', 'Elias']];
  el.ptabs.innerHTML = tabs.map(([k, n]) => `<button data-tab="${k}" class="${p.tab === k ? 'on' : ''}">${esc(n)}</button>`).join('') + '<button data-close class="x">Close (Esc)</button>';
  let h = '';
  if (p.tab === 'quests') {
    const list = Object.keys(G.quests).sort((a, b) => (G.quests[a].state === 'active' ? -1 : 1) - (G.quests[b].state === 'active' ? -1 : 1));
    h = list.length ? list.map((id) => { const q = QUESTS[id], s = G.quests[id], st = q.stages[s.stage];
      return `<div class="quest ${s.state} ${G.tracked === id ? 'tracked' : ''}"><div class="qh"><span class="tag ${q.kind}">${q.kind === 'main' ? 'Main' : 'Side'}</span><b>${esc(q.title)}</b>${s.state === 'active' ? `<button data-track="${id}">${G.tracked === id ? 'Tracked' : 'Track'}</button>` : '<span class="done">Complete</span>'}</div><p>${esc(q.desc)}</p>${s.state === 'active' && st ? `<p class="cur">▸ ${esc(st.text)}</p>` : ''}</div>`; }).join('') : '<p class="dim">No quests yet.</p>';
  } else if (p.tab === 'map') { h = '<div class="mapwrap"><canvas id="mapc" width="720" height="720"></canvas><p class="dim">Click the map to set a waypoint. Locations appear as you discover them.</p></div>'; }
  else if (p.tab === 'inv') {
    const ids = Object.keys(G.inv);
    h = `<div class="cols"><div><h4>Weapons</h4>${['knife', 'revolver', 'rifle'].map((w, i) => `<div class="row"><kbd>${i + 1}</kbd> ${esc(WEAPONS[w].name)} ${w !== 'knife' ? `<span class="dim">${G.player.ammo[w].clip}/${G.player.ammo[w].reserve}</span>` : ''}</div>`).join('')}
      <h4>Horse</h4><div class="row">Stamina ${Math.round(G.player.horse.stamina)} ${G.flags.saddle ? '· Mercer saddle' : ''}</div></div>
      <div><h4>Satchel</h4>${ids.length ? ids.map((id) => { const it = ITEMS[id]; return `<div class="row">${esc(it.name)} <span class="dim">×${G.inv[id]}</span>${it.use || it.doc ? `<button data-use="${id}">${it.doc ? 'Read' : esc(it.use)}</button>` : ''}</div>`; }).join('') : '<p class="dim">Empty.</p>'}</div></div>`;
  } else if (p.tab === 'journal') h = G.journal.map((j) => `<div class="jr"><span class="dim">${esc(j.time)}</span> ${esc(j.text)}</div>`).join('') || '<p class="dim">Nothing written yet.</p>';
  else if (p.tab === 'archive') {
    const found = ['letter', 'manifest', 'idcard', 'shard_billboard', 'shard_relay', 'shard_drone', 'shard_bunker'].filter((k) => (k.startsWith('shard') ? G.flags[k] : G.inv[k]));
    h = `<p class="dim">Silence Archive: ${['shard_billboard', 'shard_relay', 'shard_drone', 'shard_bunker'].filter((k) => G.flags[k]).length}/4 records</p>` + (found.map((k) => `<div class="row">${esc(DOCS[k].title)}<button data-doc="${k}">Read</button></div>`).join('') || '<p class="dim">No records yet. Look for old terminals and recorders around the valley.</p>');
  } else if (p.tab === 'char') {
    const rep = G.rep >= 30 ? 'Respected' : G.rep >= 10 ? 'Welcome' : G.rep > -10 ? 'Stranger' : G.rep > -30 ? 'Distrusted' : 'Feared';
    h = `<div class="stats"><div><span>Blackwood reputation</span><b>${rep} (${G.rep})</b></div><div><span>Frontier Credits</span><b>${G.money} FC</b></div><div><span>Bounty</span><b>${G.bounty} FC</b></div><div><span>Health</span><b>${Math.round(G.player.hp)}</b></div><div><span>Hunger</span><b>${Math.round(G.player.hunger)}%</b></div><div><span>Reflex implant</span><b>${Math.round(G.player.focus)}%</b></div></div>
      <p class="dim">Reputation changes prices in Blackwood and how townsfolk greet you. Crimes in front of witnesses add a bounty.</p>`;
  } else if (p.tab === 'tailor') {
    const L = G.flags.look || {}, cur = L.outfit || 'elias', hat = L.hat || 'brown', cost = price(5);
    const names = ['Travelling suit', 'Drover', 'Banker', 'Gambler', 'Rancher', 'Preacher', 'Drifter', 'Prospector', 'Lawman', 'Dandy', 'Teamster', 'Undertaker'];
    h = `<div class="cols"><div><h4>Outfit</h4>${outfits().map((t, i) => `<div class="row">${esc(i ? names[i] || 'Outfit ' + i : 'Travelling suit (yours)')}${t.id === cur ? '<span class="done">Wearing</span>' : `<button data-look="outfit:${t.id}" ${G.money < cost ? 'disabled' : ''}>${cost} FC</button>`}</div>`).join('') || '<p class="dim">Mrs. Pruitt is still unpacking the bolts of cloth. Come back in a moment.</p>'}</div>
      <div><h4>Hat</h4>${Object.keys(HATS).map((k) => `<div class="row">${k === 'none' ? 'Bare-headed' : esc(k[0].toUpperCase() + k.slice(1)) + ' hat'}${k === hat ? '<span class="done">Wearing</span>' : `<button data-look="hat:${k}" ${G.money < cost ? 'disabled' : ''}>${cost} FC</button>`}</div>`).join('')}</div></div>
      <p class="dim">Mrs. Pruitt fits, brushes and presses while you wait. Each change costs ${cost} FC. You have ${G.money} FC.</p>`;
  } else if (p.tab === 'shop') {
    const s = SHOPS[p.shop];
    const sell = Object.keys(G.inv).filter((k) => ITEMS[k].sell);
    h = `<div class="cols"><div><h4>Buy</h4>${s.buy.map((b, i) => `<div class="row">${esc(b.name)}<button data-buy="${i}" ${G.money < price(b.price) ? 'disabled' : ''}>${price(b.price)} FC</button></div>`).join('')}</div>
      <div><h4>Sell</h4>${sell.length ? sell.map((k) => `<div class="row">${esc(ITEMS[k].name)} ×${G.inv[k]}<button data-sell="${k}">${ITEMS[k].sell} FC</button></div>`).join('') : '<p class="dim">Nothing to sell. Hides and pelts fetch a fair price.</p>'}</div></div><p class="dim">You have ${G.money} FC. ${G.rep > 0 ? 'Your reputation earns you a discount.' : ''}</p>`;
  }
  el.pbody.innerHTML = h;
  if (p.tab === 'map') drawMap();
}
function onPanelClick(e) {
  const b = e.target.closest('button'); if (!b) { const c = e.target.closest('#mapc'); if (c) mapClick(e, c); return; }
  const d = b.dataset;
  if (d.close !== undefined) return closePanel();
  if (d.tab) { panelOpen.tab = d.tab; renderPanel(); sfx('ui'); }
  if (d.track) { G.tracked = d.track; emit('objective'); renderPanel(); }
  if (d.use) { G.player.useItem(d.use); renderPanel(); }
  if (d.doc) showDoc(d.doc);
  if (d.buy) { const it = SHOPS[panelOpen.shop].buy[+d.buy], pr = price(it.price); if (G.money >= pr) { G.money -= pr; sfx('coin'); act(it.a); } renderPanel(); }
  if (d.look) { const [k, v] = d.look.split(':'), pr = price(5); if (G.money >= pr) { G.money -= pr; G.flags.look = { ...(G.flags.look || {}), [k]: v }; restyle(G.player.model, G.flags.look); sfx('coin'); toast(k === 'hat' ? 'A fresh hat, brushed and blocked.' : 'Fitted and pressed. You look the part.'); } renderPanel(); }
  if (d.sell) { G.money += ITEMS[d.sell].sell; G.inv[d.sell]--; if (!G.inv[d.sell]) delete G.inv[d.sell]; sfx('coin'); renderPanel(); }
}

// ---------- credits (CC BY 4.0 needs the authors named where players can see them) ----------
const CREDITS_MODELS = [
  ['Townsfolk & Elias', 'Citizen NPC Pack 1', '00amza', 'CC BY 4.0'],
  ['Elias Carter (body)', 'Eric Rigged 001', 'Renderpeople', 'CC BY 4.0'],
  ['Riders & gang members', 'Characters Extras 01', 'Elbolillo', 'CC BY 4.0'],
  ['Horses', 'Horse Rigged (Game Ready)', 'abhayexe', 'CC BY 4.0'],
  ['Hitched horses', 'Free to use – Low Poly Horse', 'chi3dmodel', 'CC BY 4.0'],
  ['Sunrise Monastery', 'Sunrise Temple Environment', 'Bl4ckGh0st', 'CC BY 4.0'],
  ['The Forgotten Fortress', 'Monteriggioni: HIGH quality', 'omnidirectional', 'CC BY 4.0'],
  ["Eagle's Rest", 'Èze Village – France', 'Azad Balabanian', 'CC BY 4.0'],
  ['The Stacks', 'Residential buildings, villages, country house', 'Metazeon', 'CC BY 4.0'],
  ['The Drowned House', 'The house lost at sea', 'Michel Donze', 'CC BY-NC 4.0'],
  ["Trapper's Cabin & homesteads", 'Log Cabin', 'Kless Gyzen', 'CC BY 4.0'],
  ['Palisades, targets & barrels', 'Medieval Training Grounds', 'heathermichno', 'CC BY 4.0'],
  ['The Snow Palace', 'TEREM', 'uvnik', 'CC BY 4.0'],
  ["Tomorrow's City", 'Low_poly City v2', 'Riyan', 'CC BY 4.0'],
  ['Firs & pines', 'Realistic fir trees pack', 'LOLIPOP', 'CC BY 4.0'],
  ['Broadleaf trees', 'Gravel Rally tree pack', 'deni_spa', 'CC BY 4.0'],
  ['Badland rocks', 'Desert Environment', 'SimplePolygon', 'CC BY 4.0'],
  ['Plank bridges', 'Bridge Pack, Low-Poly', 'Akverse', 'CC BY 4.0'],
];
function creditsHTML() {
  const rows = CREDITS_MODELS.map(([use, title, by, lic]) => `<dt>${esc(use)}</dt><dd>“${esc(title)}” by <b>${esc(by)}</b> (Sketchfab) · ${esc(lic)}</dd>`).join('');
  return `<div class="controls credits"><h3>Credits</h3><p class="dim">THE LAST FRONTIER — created by AravindKloki.</p>
    <h3>3D models</h3><dl>${rows}</dl>
    <p class="dim small">Models were optimised for the web (compressed and simplified). CC BY 4.0: creativecommons.org/licenses/by/4.0 · CC BY-NC 4.0: creativecommons.org/licenses/by-nc/4.0 (non-commercial).</p>
    <h3>Voices &amp; sound</h3><dl><dt>Tamil voice-over</dt><dd>Voices generated with <b>ElevenLabs</b> (elevenlabs.io)</dd><dt>Songs &amp; films</dt><dd>Recorded songs and cutscene films supplied by the game's creator</dd><dt>Score &amp; effects</dt><dd>Adaptive frontier score and sound effects synthesised in the game</dd></dl>
    <h3>Technology</h3><dl><dt>3D engine</dt><dd><b>three.js</b> · MIT licence</dd><dt>Fonts</dt><dd><b>Rye</b>, <b>Barlow Condensed</b>, <b>Noto Sans Tamil</b> · Google Fonts, SIL Open Font Licence</dd></dl></div>`;
}

// ---------- map ----------
const M = 720, toMap = (x, z) => [((x + HALF) / SIZE) * M, ((z + HALF) / SIZE) * M];
function buildMap() {
  mapBase = document.createElement('canvas'); mapBase.width = mapBase.height = M;
  // painted lazily after the heightmap exists
}
function paintMapBase() {
  const c = mapBase.getContext('2d'), img = c.createImageData(M, M), s = SIZE / M;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const x = -HALF + i * s, z = -HALF + j * s, h = heightAt(x, z), hx = heightAt(x + 3, z) - h;
    let r = 196, g = 182, b = 146; const t = clamp(h / 140, 0, 1);
    r -= t * 40; g -= t * 30; b -= t * 20;
    const sh = clamp(1 - hx * 0.25, 0.6, 1.3); r *= sh; g *= sh; b *= sh;
    if (h < -1.2) { r = 92; g = 120; b = 128; }
    else if (roadDist(x, z) < 3) { r = 120; g = 82; b = 52; }
    if (h > 100) { r = 230; g = 232; b = 230; }
    const k = (j * M + i) * 4; img.data[k] = r; img.data[k + 1] = g; img.data[k + 2] = b; img.data[k + 3] = 255;
  }
  c.putImageData(img, 0, 0); mapBase.painted = true;
}
function drawMap() {
  const c = document.getElementById('mapc'); if (!c) return; if (!mapBase.painted) paintMapBase();
  const x = c.getContext('2d'); x.drawImage(mapBase, 0, 0);
  x.font = '600 15px "Barlow Condensed", sans-serif'; x.textAlign = 'center';
  for (const [k, L] of Object.entries(LOC)) {
    if (L.hidden || !G.discovered[k]) continue;
    const [mx, my] = toMap(L.x, L.z); x.fillStyle = '#1b1712'; x.beginPath(); x.arc(mx, my, 5, 0, 7); x.fill();
    x.fillStyle = '#1b1712'; x.fillText(L.name, mx, my - 10);
  }
  const o = currentObjective(), tp = o && targetPos(o.target);
  if (tp) { const [mx, my] = toMap(tp.x, tp.z); x.strokeStyle = '#b8860b'; x.lineWidth = 3; x.beginPath(); x.arc(mx, my, 11, 0, 7); x.stroke(); }
  if (G.waypoint) { const [mx, my] = toMap(G.waypoint.x, G.waypoint.z); x.fillStyle = '#fff'; x.strokeStyle = '#000'; x.beginPath(); x.arc(mx, my, 6, 0, 7); x.fill(); x.stroke(); }
  const P = G.player, [px, py] = toMap(P.pos.x, P.pos.z);
  x.save(); x.translate(px, py); x.rotate(-P.yaw + Math.PI); x.fillStyle = '#c0392b'; x.strokeStyle = '#fff'; x.lineWidth = 2;
  x.beginPath(); x.moveTo(0, -11); x.lineTo(7, 8); x.lineTo(0, 4); x.lineTo(-7, 8); x.closePath(); x.fill(); x.stroke(); x.restore();
}
function mapClick(e, c) {
  const r = c.getBoundingClientRect(), mx = ((e.clientX - r.left) / r.width) * M, my = ((e.clientY - r.top) / r.height) * M;
  const wx = (mx / M) * SIZE - HALF, wz = (my / M) * SIZE - HALF;
  G.waypoint = G.waypoint && Math.hypot(G.waypoint.x - wx, G.waypoint.z - wz) < 15 ? null : { x: wx, z: wz }; sfx('ui'); drawMap();
}

// ---------- menus ----------
export function showMenu(kind, extra = {}) {
  G.menuKind = kind; el.menu.className = 'on ' + kind; document.exitPointerLock?.();
  const hasSave = !!G.hasSave?.();
  const S = G.settings;
  const settings = `<div class="settings"><h3>Settings</h3>
    <label>Mouse sensitivity <input type="range" min="0.3" max="2.5" step="0.1" value="${S.sens}" data-set="sens"></label>
    <label>Field of view <input type="range" min="55" max="95" step="1" value="${S.fov}" data-set="fov"></label>
    <label>Brightness <input type="range" min="0.6" max="1.5" step="0.05" value="${S.bright ?? 1}" data-set="bright"></label>
    <label>Master volume <input type="range" min="0" max="1" step="0.05" value="${S.volume}" data-set="volume"></label>
    <label>Music <input type="range" min="0" max="1" step="0.05" value="${S.music}" data-set="music"></label>
    <label><input type="checkbox" data-set="invert" ${S.invert ? 'checked' : ''}> Invert vertical look</label>
    <label>Dialogue language <select data-set="lang"><option value="ta" ${S.lang !== 'en' ? 'selected' : ''}>தமிழ் (Tamil)</option><option value="en" ${S.lang === 'en' ? 'selected' : ''}>English</option></select></label>
    <label>Voice-over <select data-set="voice"><option value="auto" ${S.voice !== 'off' ? 'selected' : ''}>On</option><option value="off" ${S.voice === 'off' ? 'selected' : ''}>Off</option></select></label>
    <label>Voice volume <input type="range" min="0" max="1" step="0.05" value="${S.voiceVol ?? 1}" data-set="voiceVol"></label>
    <label>Voice speed <input type="range" min="0.7" max="1.3" step="0.05" value="${S.voiceRate ?? 1}" data-set="voiceRate"></label>
    <p class="dim small">${hasTamilVoice() ? 'Tamil voice found on this device.' : 'No Tamil voice on this device: lines are read in English. Microsoft Edge (Windows) or Android include Tamil voices.'}</p>
    <label>Difficulty <select data-set="difficulty"><option value="normal" ${S.difficulty !== 'story' ? 'selected' : ''}>Normal</option><option value="story" ${S.difficulty === 'story' ? 'selected' : ''}>Story (half damage)</option></select></label>
    <label>Graphics <select data-set="quality"><option value="low" ${S.quality === 'low' ? 'selected' : ''}>Low</option><option value="medium" ${S.quality === 'medium' ? 'selected' : ''}>Medium</option><option value="high" ${S.quality === 'high' ? 'selected' : ''}>High</option></select></label>
    <p class="dim">Graphics changes apply the next time the game loads.</p></div>`;
  const controls = `<div class="controls"><h3>Controls</h3><dl>
    <dt>W A S D</dt><dd>Move / ride</dd><dt>Mouse</dt><dd>Look</dd><dt>Shift</dt><dd>Sprint / gallop (hold)</dd><dt>Space</dt><dd>Jump · on horseback: spur to full speed</dd><dt>X</dt><dd>On horseback: pull up hard (the horse rears)</dd><dt>C</dt><dd>Crouch (stealth) · ride slowly</dd><dt>Ctrl</dt><dd>Walk / jog toggle</dd><dt>L</dt><dd>Light / shutter your lantern (night)</dd><dt>V</dt><dd>Swap camera shoulder</dd><dt>N</dt><dd>Show / hide the mini-map</dd>
    <dt>Right mouse</dt><dd>Aim</dd><dt>Left mouse</dt><dd>Shoot / knife</dd><dt>R</dt><dd>Reload</dd><dt>1 2 3 / wheel</dt><dd>Knife · revolver · carbine</dd>
    <dt>Q</dt><dd>Reflex implant (slow time)</dd><dt>E</dt><dd>Interact · talk · takedown from behind</dd><dt>F</dt><dd>Mount / dismount</dd><dt>H</dt><dd>Whistle for your horse</dd>
    <dt>T</dt><dd>Drink tonic</dd><dt>J · M · I</dt><dd>Journal · map · satchel</dd><dt>Esc</dt><dd>Pause</dd><dt>K · F11</dt><dd>Full screen</dd></dl><h3>Xbox controller</h3><dl><dt>Left stick</dt><dd>Move / ride (click: sprint · gallop)</dd><dt>Right stick</dt><dd>Look (click: crouch)</dd><dt>LT · RT</dt><dd>Aim · shoot</dd><dt>A</dt><dd>Jump · continue · confirm</dd><dt>B</dt><dd>Crouch · back</dd><dt>X</dt><dd>Interact · talk · takedown</dd><dt>Y</dt><dd>Mount / dismount</dd><dt>LB · RB</dt><dd>Reflex implant · next weapon (tabs in the journal)</dd><dt>D-pad</dt><dd>↑ whistle horse · ↓ reload · ← tonic · → next weapon · picks replies in dialogue</dd><dt>Start · View</dt><dd>Pause · map</dd></dl><p class="dim">Menus, settings, dialogue and cutscenes all work with the pad. Any standard gamepad (PlayStation, 8BitDo…) uses the same layout.</p></div>`;
  let h = '';
  if (kind === 'title') h = `<div class="title"><h1>The Last Frontier</h1><p class="tagline">When civilization falls, humanity does not disappear. It changes.</p>
    <nav>${hasSave ? '<button data-m="continue" class="pri">Continue</button>' : ''}<button data-m="new" class="${hasSave ? '' : 'pri'}">New game</button><button data-m="settings">Settings</button>${fsSupported() ? `<button data-m="fullscreen" data-fs="text">${fsElement() ? 'Exit full screen' : 'Full screen'}</button>` : ''}<button data-m="controls">Controls</button><button data-m="credits">Credits</button></nav>
    <p class="fine">Chapter 1 · The Return — playable slice of Blackwood Valley. Best with keyboard & mouse or a controller.</p></div>`;
  else if (kind === 'pause') h = `<div class="title small"><h1>Paused</h1><p class="tagline">${esc(clockText())} · ${esc(env.weather)} · ${G.money} FC</p><nav><button data-m="resume" class="pri">Resume</button><button data-m="journal">Journal</button><button data-m="map">Map</button><button data-m="save">Save game</button><button data-m="load" ${hasSave ? '' : 'disabled'}>Load last save</button><button data-m="settings">Settings</button>${fsSupported() ? `<button data-m="fullscreen" data-fs="text">${fsElement() ? 'Exit full screen' : 'Full screen'}</button>` : ''}<button data-m="controls">Controls</button><button data-m="credits">Credits</button><button data-m="quit">Quit to title</button></nav></div>`;
  else if (kind === 'settings') h = settings + `<nav>${G.touchLayout && kind === 'settings' && backTo === 'pause' ? '<button data-m="touchlayout">Touch layout</button>' : ''}<button data-m="credits">Credits</button><button data-m="back" class="pri">Back</button></nav>`;
  else if (kind === 'controls') h = controls + `<nav><button data-m="back" class="pri">Back</button></nav>`;
  else if (kind === 'credits') h = creditsHTML() + `<nav><button data-m="back" class="pri">Back</button></nav>`;
  else if (kind === 'death') h = `<div class="title small"><h1 class="red">Dead</h1><p class="tagline">The frontier does not forgive. It does let you try again.</p><nav><button data-m="load" class="pri">Load last save</button><button data-m="quit">Quit to title</button></nav></div>`;
  else if (kind === 'chapter') h = extra.html;
  el.menu.innerHTML = `<div class="mwrap">${h}</div>`;
}
export function hideMenu() { el.menu.className = ''; G.menuKind = null; }
let backTo = 'title';
function onMenuClick(e) {
  const b = e.target.closest('button[data-m]'); if (!b) return; sfx('ui');
  const m = b.dataset.m;
  if (m === 'fullscreen') { toggleFullscreen().then(syncFullscreenButtons); return; }
  if (m === 'settings' || m === 'controls' || m === 'credits') { if (G.menuKind === 'title' || G.menuKind === 'pause') backTo = G.menuKind; showMenu(m); return; }
  if (m === 'back') return showMenu(backTo);
  emit('menu', m);
}
function onSettingInput(e) {
  const k = e.target.dataset.set; if (!k) return;
  const v = e.target.type === 'checkbox' ? e.target.checked : e.target.tagName === 'SELECT' ? e.target.value : +e.target.value;
  G.settings[k] = v; setVolume(); emit('settings');
}
function death() { showMenu('death'); G.mode = 'menu'; }
function chapterEnd(n) {
  if (n > 1 && G.chapterSummary) {
    const S = G.chapterSummary(n), last = n >= 8;
    const html = `<div class="chapter"><p class="eyebrow">${last ? 'The end' : `Chapter ${n} complete`}</p><h1>${esc(S.title)}</h1><p class="tagline">${esc(S.tagline)}</p>
      <h4>Your choices</h4><ul>${S.picks.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
      ${S.next ? `<p class="dim">${esc(S.next)}</p>` : ''}<nav><button data-m="resume" class="pri">${last ? 'Return to the frontier' : `Begin Chapter ${n + 1}`}</button></nav></div>`;
    G.mode = 'menu'; showMenu('chapter', { html }); sfx('quest'); emit('save'); return;
  }
  const f = G.flags, pick = [];
  pick.push(f.ross_calm ? 'Promised Sheriff Ross you came for Daniel, not trouble.' : f.ross_wary ? 'Warned the sheriff that Blackwell would answer.' : 'Pressed Ross on why he let the ranch go.');
  pick.push(f.ranch_access ? 'Bribed your way onto your own land.' : f.fought_blackwell ? 'Shot your way into the Carter barn. Blackwell remembers.' : 'Slipped past Blackwell guards unseen.');
  pick.push(f.ruth_trust ? 'Apologised to Ruth Hale.' : 'Kept Ruth Hale at arm\'s length.');
  pick.push(f.cole_jailed ? 'Brought Cole Varga in alive.' : f.cole_spared ? 'Let Cole Varga walk.' : f.cole_executed ? 'Executed Cole Varga after he surrendered.' : 'Cole Varga died in the fight.');
  const side = [G.quests.q_rancher?.state === 'done' && (f.horses_sold ? 'Sold Abe Mercer\'s horses. He left the valley.' : 'Returned Abe Mercer\'s horses.'), G.quests.q_station?.state === 'done' && (f.hollis_saved ? 'Saved Hollis Grey.' : 'Hollis Grey died.'), G.quests.q_crane?.state === 'done' && (f.crane_friend ? 'Turned Jonah Crane with the truth.' : f.crane_paid ? 'Paid off Jonah Crane.' : f.crane_dead ? 'Killed Jonah Crane in a duel.' : f.crane_disarmed ? 'Disarmed Jonah Crane in a duel.' : 'Lost a duel to Jonah Crane.')].filter(Boolean);
  const html = `<div class="chapter"><p class="eyebrow">Chapter ${n} complete</p><h1>The Return</h1><p class="tagline">Daniel is alive, and on his way to Saint Creek. Somebody ordered the Great Silence — and somebody wants your brother's mind for it.</p>
    <h4>Your choices</h4><ul>${pick.concat(side).map((p) => `<li>${esc(p)}</li>`).join('')}</ul>
    <nav><button data-m="resume" class="pri">Begin Chapter 2</button></nav></div>`;
  G.mode = 'menu'; showMenu('chapter', { html }); sfx('quest'); emit('save');
}

// ---------- per-frame HUD ----------
const proj = new THREE.Vector3();
function project(v, y = 0) { proj.set(v.x, v.y + y, v.z).project(G.camera); return { x: (proj.x * 0.5 + 0.5) * innerWidth, y: (-proj.y * 0.5 + 0.5) * innerHeight, ok: proj.z < 1 && Math.abs(proj.x) < 1.1 && Math.abs(proj.y) < 1.1 }; }
export function updateHUD(dt) {
  const P = G.player;
  el.hud.classList.toggle('hidden', !(G.mode === 'play' || G.mode === 'dialogue'));
  el.hud.classList.toggle('dlg', G.mode === 'dialogue');
  el.hp.style.width = `${P.hp}%`; el.hp.parentElement.classList.toggle('low', P.hp < 30);
  el.st.style.width = `${P.stamina}%`; el.fo.style.width = `${P.focus}%`;
  el.horsebar.classList.toggle('on', P.mounted); el.hs.style.width = `${(P.horse.stamina / (G.flags.saddle ? 140 : 100)) * 100}%`;
  el.hunger.textContent = P.hunger < 20 ? 'Starving — health won\'t fully recover' : P.hunger < 40 ? 'Hungry' : '';
  const w = WEAPONS[P.weapon]; el.wname.textContent = w.name;
  el.wammo.innerHTML = w.melee ? '' : `<b>${P.ammo[P.weapon].clip}</b>/${P.ammo[P.weapon].reserve}${P.reloadT > 0 ? ' <i>reloading</i>' : ''}`;
  el.money.textContent = `${G.money} FC`;
  el.cross.className = (P.aim > 0.5 ? 'aim ' : '') + (P.weapon === 'knife' ? 'knife' : ''); el.cross.style.display = P.car ? 'none' : '';
  el.cross.style.setProperty('--b', `${8 + P.bloom * 18 + (1 - P.aim) * 10}px`);
  el.vign.style.opacity = clamp((40 - P.hp) / 40, 0, 0.85);
  el.focusfx.classList.toggle('on', G.timeScale < 0.9);
  el.prompt.innerHTML = P.interact ? `<kbd>${P.interact.key}</kbd> ${esc(tr(P.interact.label))}` : '';
  el.prompt.classList.toggle('on', !!P.interact && G.mode === 'play');
  el.wanted.innerHTML = G.wanted ? `WANTED · ${G.bounty} FC` : G.bounty ? `Bounty ${G.bounty} FC` : '';
  el.wanted.className = G.wanted ? 'on hot' : G.bounty ? 'on' : '';
  el.timer.textContent = G.timer ? `Hollis is bleeding out · ${Math.floor(G.timer.t / 60)}:${String(Math.floor(G.timer.t % 60)).padStart(2, '0')}` : '';
  el.clock.textContent = `${clockText()} · ${env.weather}`;
  if ((subT -= dt) <= 0) el.sub.classList.remove('on');
  if ((banT -= dt) <= 0) el.banner.classList.remove('on');
  if ((hintT -= dt) <= 0) el.hint.classList.remove('on');
  // compass
  const o = currentObjective(), tp = o && targetPos(o.target), yaw = G.camYaw, W = el.compass.clientWidth || 480;
  // world north = -z; bearings use the same convention as yaw (atan2(dx, dz)), so N = PI, E = PI/2, S = 0, W = -PI/2
  const Q = Math.PI / 4, items = [['N', 4 * Q, 'c'], ['NE', 3 * Q, 'c s'], ['E', 2 * Q, 'c'], ['SE', Q, 'c s'], ['S', 0, 'c'], ['SW', -Q, 'c s'], ['W', -2 * Q, 'c'], ['NW', -3 * Q, 'c s']];
  if (tp) items.push(['◆', Math.atan2(tp.x - P.pos.x, tp.z - P.pos.z), 'q']);
  if (G.waypoint) items.push(['●', Math.atan2(G.waypoint.x - P.pos.x, G.waypoint.z - P.pos.z), 'w']);
  for (const [k, L] of Object.entries(LOC)) if (G.discovered[k] && !L.hidden) { const d = Math.hypot(L.x - P.pos.x, L.z - P.pos.z); if (d < 260 && d > L.r) items.push(['▾', Math.atan2(L.x - P.pos.x, L.z - P.pos.z), 'l']); }
  let ch = '';
  for (const [t, a, c] of items) { const d = -angDiff(yaw, a); if (Math.abs(d) > 1.6) continue; ch += `<span class="${c}" style="left:${(W / 2 + (d / 1.6) * (W / 2)).toFixed(1)}px">${t}</span>`; }
  el.cmarks.innerHTML = ch;
  updateMinimap(dt, tp);
  // on-screen objective marker
  if (tp && G.mode === 'play') { const s = project(tp, 2.2), d = Math.round(tp.distanceTo(P.pos)); if (s.ok && d > 6) { el.qmark.style.transform = `translate(${s.x}px,${s.y}px)`; el.qmark.dataset.d = `${d} m`; el.qmark.classList.add('on'); } else el.qmark.classList.remove('on'); } else el.qmark.classList.remove('on');
  // NPC labels and stealth awareness
  const ls = G.mode === 'play' ? entLabels() : [];
  labelPool.forEach((d, i) => {
    const l = ls[i]; if (!l) { d.className = 'lbl'; return; }
    const s = project(l.e.pos, 2.25); if (!s.ok) { d.className = 'lbl'; return; }
    d.style.transform = `translate(${s.x}px,${s.y}px)`;
    if (l.kind === 'name') { d.className = 'lbl on name'; d.textContent = tr(l.e.name); }
    else { d.className = `lbl on ${l.kind}`; d.textContent = l.kind === 'alert' ? '!' : '?'; d.style.setProperty('--v', l.v); }
  });
  // health bars over hurt NPCs and enemies in a fight
  const bs = G.mode === 'play' ? hpBars() : [];
  barPool.forEach((d, i) => {
    const b = bs[i]; const s = b && project(b.e.pos, b.e.kind === 'human' ? 2.55 : 1.2);
    if (!b || !s.ok) { d.className = 'hpb'; return; }
    const k = Math.max(0.55, 1 - b.d / 70);
    d.className = 'hpb on' + (b.v < 0.3 ? ' low' : '') + (b.e.hostile ? ' foe' : '');
    d.style.transform = `translate(${s.x}px,${s.y}px) scale(${k.toFixed(2)})`;
    d.firstChild.style.width = (b.v * 100).toFixed(0) + '%';
  });
  if (panelOpen && panelOpen.tab === 'map' && Math.floor(G.time * 4) !== Math.floor((G.time - dt) * 4)) drawMap();
}
