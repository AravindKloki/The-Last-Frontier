// On-screen controls for phones and tablets, laid out like a mobile shooter.
//   left: a fixed joystick (re-centres under your thumb when you land away from it; push it far forward to lock sprint)
//   right: drag anywhere to look; FIRE is big, raises the sights while held, keeps shooting while held, and drags to aim
//   an optional second FIRE on the left lets you shoot while the right thumb turns the camera
//   every control can be moved and resized (⚙ or Pause > Settings > Touch layout); the layout is saved on the device
// buttons send the same key codes as the keyboard, so every action works exactly as it does on desktop
import { G, on } from './util.js';
import { stick, VIN, P } from './player.js';
import { tr } from './i18n.js';
import { enterFullscreen, toggleFullscreen, fsSupported } from './fullscreen.js';

const shortLabel = (l) => { const t = tr(l); if (t.length <= 14) return t; const en = l.split(/\s+/)[0]; const w = tr(en); return (w !== en ? w : en).replace(/[^\p{L}\p{N}-]/gu, '') || tr('Use'); };
const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));

// [id, label, action, base size px, default anchor [ax, ay, dx, dy] = distance of the centre from that corner]
const CTRL = [
  ['stick', '', 'stick', 130, ['l', 'b', 120, 115]],
  ['fire', 'FIRE', 'fire', 88, ['r', 'b', 78, 92]],
  ['fireL', 'FIRE', 'fire', 64, ['l', 't', 74, 150]],
  ['aim', 'AIM', 'aim', 64, ['r', 'b', 178, 62]],
  ['jump', 'JUMP', 'Space', 60, ['r', 'b', 66, 198]],
  ['crouch', 'CROUCH', 'KeyC', 54, ['r', 'b', 160, 160]],
  ['pull', 'PULL UP', 'KeyX', 54, ['r', 'b', 160, 160]],
  ['reload', 'RELOAD', 'KeyR', 52, ['r', 'b', 250, 116]],
  ['weapon', 'GUN ⇄', 'Tab2', 52, ['r', 'b', 262, 46]],
  ['run', 'RUN', 'ShiftLeft', 52, ['l', 'b', 215, 235]],
  ['use', 'USE', 'KeyE', 54, ['r', 'b', 150, 252]],
  ['horse', 'MOUNT', 'KeyF', 52, ['r', 'b', 66, 278]],
  ['tonic', 'TONIC', 'KeyT', 46, ['r', 'b', 330, 60]],
  // small extras sit in a cluster on the upper left, clear of the crosshair and the thumb zones
  ['reflex', 'REFLEX', 'KeyQ', 46, ['l', 't', 160, 100]],
  ['whistle', 'WHISTLE', 'KeyH', 46, ['l', 't', 236, 100]],
  ['lantern', 'LAMP', 'KeyL', 46, ['l', 't', 160, 165]],
];
const TOP = [['edit', '⚙', 'edit'], ['map', 'MAP', 'KeyM'], ['journal', 'JOURNAL', 'KeyJ'], ['bag', 'BAG', 'KeyI'], ['full', '⛶', 'fs'], ['pause', '❚❚', 'Escape']];
const STORE = 'tlf_touch_v2'; // v2: bigger default buttons (moved buttons are saved per id; defaults can change freely)
const DEF = { scale: 1.2, opacity: 0.75, look: 1, stick: 'fixed', aimMode: 'toggle', raise: true, autoFire: true, leftFire: true, sprintLock: true, assist: true, fireDrag: true, pos: {} };
let cfg = load();
function load() { try { const c = JSON.parse(localStorage.getItem(STORE)); return { ...DEF, ...c, pos: { ...(c?.pos || {}) } }; } catch { return { ...DEF, pos: {} }; } }
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(cfg)); } catch {} };

export function initTouch() {
  if (!isTouch()) return;
  G.touch = true;
  const root = document.createElement('div'); root.id = 'touch';
  root.innerHTML = `<div class="look"></div><div class="move"></div>
    <div class="btns">${CTRL.map(([id, l, a]) => a === 'stick'
      ? `<div data-id="stick" class="ctl stick"><div class="ring"></div><div class="knob"></div><div class="lock">SPRINT</div></div>`
      : `<button data-id="${id}" class="ctl" aria-label="${l}">${l}</button>`).join('')}</div>
    <div class="top">${TOP.map(([id, l]) => `<button data-id="${id}"${id === 'full' ? ' data-fs' : ''} aria-label="${id}">${l}</button>`).join('')}</div>
    <div class="editor"></div>`;
  document.body.appendChild(root);
  const $ = (id) => root.querySelector(`[data-id="${id}"]`);
  const stickEl = $('stick'), knob = stickEl.querySelector('.knob'), lockEl = stickEl.querySelector('.lock');
  const move = root.querySelector('.move'), look = root.querySelector('.look'), editor = root.querySelector('.editor');
  const def = Object.fromEntries(CTRL.map((c) => [c[0], c]));

  // ---------- layout ----------
  // the default layout is drawn for a 430 px tall screen: shorter phones squeeze it vertically so nothing collides
  const fitY = () => Math.min(1, (innerHeight - 130) / (278 * Math.pow(cfg.scale, 0.9))), fitS = () => Math.max(0.86, Math.min(1, innerHeight / 430));
  const sizeOf = (id) => def[id][3] * cfg.scale * (cfg.pos[id]?.s || 1) * (cfg.pos[id] ? 1 : fitS());
  // default spots spread out from their corner as the buttons grow, so bigger buttons never pile into each other
  const spread = () => Math.pow(cfg.scale, 0.9);
  const anchor = (id) => cfg.pos[id] || { ax: def[id][4][0], ay: def[id][4][1], dx: def[id][4][2] * spread(), dy: def[id][4][3] * spread() * (def[id][4][1] === 'b' ? fitY() : 1), s: 1 };
  function place(id) {
    const el = $(id), a = anchor(id), w = sizeOf(id);
    el.style.width = el.style.height = w + 'px'; el.style.fontSize = Math.max(9, w * (id.startsWith('fire') ? 0.19 : 0.2)) + 'px';
    el.style.left = el.style.right = el.style.top = el.style.bottom = '';
    el.style[a.ax === 'r' ? 'right' : 'left'] = Math.max(0, a.dx - w / 2) + 'px';
    el.style[a.ay === 'b' ? 'bottom' : 'top'] = Math.max(0, a.dy - w / 2) + 'px';
  }
  function layout() { G.touchAssist = !!cfg.assist; for (const [id] of CTRL) place(id); root.style.setProperty('--op', cfg.opacity); $('fireL').classList.toggle('off', !cfg.leftFire); }
  const centre = (el) => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  layout(); addEventListener('resize', layout);

  // ---------- joystick ----------
  let mid = null, ox = 0, oy = 0, sprintOn = false;
  const R = () => sizeOf('stick') * 0.42;
  const setSprint = (on) => { if (on === sprintOn) return; sprintOn = on; lockEl.classList.toggle('on', on); if (!$('run').classList.contains('lit')) key('ShiftLeft', on); };
  const stickStart = (t) => {
    if (mid !== null) return; mid = t.identifier;
    const [hx, hy] = centre(stickEl), near = Math.hypot(t.clientX - hx, t.clientY - hy) < R() * 1.7;
    if (cfg.stick === 'fixed' && near) { ox = hx; oy = hy; } else { ox = t.clientX; oy = t.clientY; const w = sizeOf('stick'); stickEl.style.left = ox - w / 2 + 'px'; stickEl.style.top = oy - w / 2 + 'px'; stickEl.style.right = stickEl.style.bottom = ''; }
    stickEl.classList.add('on'); stickMove(t);
  };
  const stickMove = (t) => {
    let dx = t.clientX - ox, dy = t.clientY - oy; const d = Math.hypot(dx, dy), r = R();
    if (cfg.sprintLock) { if (d > r * 1.45 && dy < 0 && Math.abs(dx) < -dy) setSprint(true); else if (sprintOn && dy > -r * 0.3) setSprint(false); }
    if (d > r) { dx *= r / d; dy *= r / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`; stick.x = dx / r; stick.y = dy / r;
  };
  const stickEnd = () => { mid = null; stick.x = stick.y = 0; knob.style.transform = ''; stickEl.classList.remove('on'); setSprint(false); place('stick'); };
  move.addEventListener('touchstart', (e) => { e.preventDefault(); if (!editing) stickStart(e.changedTouches[0]); }, { passive: false });
  stickEl.addEventListener('touchstart', (e) => { if (editing) return; e.preventDefault(); e.stopPropagation(); stickStart(e.changedTouches[0]); }, { passive: false });

  // ---------- look: drag anywhere on the right ----------
  const lk = new Map(), lookBy = (dx, dy, k) => VIN.look(dx * k * cfg.look, dy * k * cfg.look);
  look.addEventListener('touchstart', (e) => { e.preventDefault(); if (editing) return; for (const t of e.changedTouches) lk.set(t.identifier, [t.clientX, t.clientY]); }, { passive: false });

  // ---------- buttons ----------
  const act = Object.fromEntries([...CTRL.map((c) => [c[0], c[2]]), ...TOP.map((c) => [c[0], c[2]])]);
  const held = new Map(); // touch id -> { id, last: [x, y], raised }
  let aimOn = false, fireTouches = 0;
  const setAim = (on) => { aimOn = on; VIN.aim(on); $('aim').classList.toggle('lit', on); };
  function press(id, t) {
    const c = act[id], b = $(id); b.classList.add('down');
    const h = { id, last: [t.clientX, t.clientY], start: [t.clientX, t.clientY], drag: false, raised: false }; held.set(t.identifier, h);
    if (c === 'fs' || c === 'edit') return; // on release
    if (c === 'fire') { fireTouches++; VIN.hold = cfg.autoFire; VIN.fire(true); if (cfg.raise && !aimOn) { h.raised = true; VIN.aim(true); } }
    else if (c === 'aim') { if (cfg.aimMode === 'hold') setAim(true); else setAim(!aimOn); }
    else if (id === 'run') { const on = !b.classList.contains('lit'); b.classList.toggle('lit', on); if (!sprintOn) key(c, on); }
    else key(c, true);
  }
  function release(tid, cancelled) {
    const h = held.get(tid); if (!h) return; held.delete(tid);
    const c = act[h.id], b = $(h.id); b.classList.remove('down');
    if (c === 'fs') { if (!cancelled) toggleFullscreen(); return; }
    if (c === 'edit') { if (!cancelled) openEditor(); return; }
    if (c === 'fire') { fireTouches = Math.max(0, fireTouches - 1); if (!fireTouches) VIN.fire(false); if (h.raised && !aimOn) VIN.aim(false); }
    else if (c === 'aim') { if (cfg.aimMode === 'hold') setAim(false); }
    else if (h.id !== 'run') key(c, false);
  }
  root.querySelectorAll('button').forEach((b) => b.addEventListener('touchstart', (e) => {
    e.preventDefault(); e.stopPropagation(); if (editing) return editStart(b.dataset.id, e.changedTouches[0]);
    for (const t of e.changedTouches) press(b.dataset.id, t);
  }, { passive: false }));

  // one move/end handler for every finger, wherever it ends up: a finger that slides off FIRE still lets go of the trigger
  addEventListener('touchmove', (e) => {
    if (!root.classList.contains('on')) return;
    for (const t of e.changedTouches) {
      if (editing) { editMove(t); continue; }
      if (t.identifier === mid) { stickMove(t); continue; }
      const p = lk.get(t.identifier); if (p) { lookBy(t.clientX - p[0], t.clientY - p[1], 1.7); p[0] = t.clientX; p[1] = t.clientY; continue; }
      const h = held.get(t.identifier); if (h && cfg.fireDrag && (act[h.id] === 'fire' || act[h.id] === 'aim')) { if (!h.drag) { if (Math.hypot(t.clientX - h.start[0], t.clientY - h.start[1]) < 18) continue; h.drag = true; h.last = [t.clientX, t.clientY]; } lookBy(t.clientX - h.last[0], t.clientY - h.last[1], 1.0); h.last = [t.clientX, t.clientY]; }
    }
  }, { passive: true });
  const endAll = (e) => { for (const t of e.changedTouches) { if (editing) { editEnd(t); continue; } if (t.identifier === mid) stickEnd(); lk.delete(t.identifier); release(t.identifier, e.type === 'touchcancel'); } };
  addEventListener('touchend', endAll); addEventListener('touchcancel', endAll);
  // nothing stays held when the game pauses, the tab is hidden or the phone rings
  function releaseAll() {
    for (const tid of [...held.keys()]) release(tid, true);
    held.clear(); fireTouches = 0; VIN.fire(false); lk.clear(); if (mid !== null) stickEnd(); setSprint(false);
    if (aimOn) setAim(false); else VIN.aim(false);
    if ($('run').classList.contains('lit')) { $('run').classList.remove('lit'); key('ShiftLeft', false); }
  }
  addEventListener('blur', releaseAll); document.addEventListener('visibilitychange', () => document.hidden && releaseAll());

  // ---------- layout editor ----------
  let editing = false, sel = null, drag = null, prevMode = 'play';
  const NAMES = { stick: 'Joystick', fire: 'Fire (right)', fireL: 'Fire (left)', aim: 'Aim', jump: 'Jump / spur', crouch: 'Crouch', pull: 'Pull up', reload: 'Reload', weapon: 'Switch weapon', run: 'Run / gallop', use: 'Use / talk', horse: 'Mount', tonic: 'Tonic', reflex: 'Reflex', whistle: 'Whistle', lantern: 'Lantern' };
  const opt = (k, v, label) => `<button data-opt="${k}" data-v="${v}" class="${String(cfg[k]) === String(v) ? 'on' : ''}">${label}</button>`;
  function renderEditor() {
    editor.innerHTML = `<b>Touch layout</b><p>Drag any control to move it. Tap one to select it, then change its size.</p>
      <label>${sel ? esc(NAMES[sel]) : 'Selected control'} size <input type="range" min="0.6" max="1.8" step="0.05" value="${sel ? anchor(sel).s || 1 : 1}" data-r="one" ${sel ? '' : 'disabled'}></label>
      <label>All controls size <input type="range" min="0.8" max="1.7" step="0.05" value="${cfg.scale}" data-r="scale"></label>
      <label>Opacity <input type="range" min="0.25" max="1" step="0.05" value="${cfg.opacity}" data-r="opacity"></label>
      <label>Look speed <input type="range" min="0.4" max="2.5" step="0.1" value="${cfg.look}" data-r="look"></label>
      <div class="row">Joystick ${opt('stick', 'fixed', 'Fixed')}${opt('stick', 'float', 'Floating')}</div>
      <div class="row">Aim button ${opt('aimMode', 'toggle', 'Tap to toggle')}${opt('aimMode', 'hold', 'Hold')}</div>
      <div class="row">${opt('raise', !cfg.raise, (cfg.raise ? '✓ ' : '') + 'Fire raises sights')}${opt('autoFire', !cfg.autoFire, (cfg.autoFire ? '✓ ' : '') + 'Hold fire to keep shooting')}</div>
      <div class="row">${opt('assist', !cfg.assist, (cfg.assist ? '✓ ' : '') + 'Aim assist')}${opt('fireDrag', !cfg.fireDrag, (cfg.fireDrag ? '✓ ' : '') + 'Drag fire to turn')}</div>
      <div class="row">${opt('leftFire', !cfg.leftFire, (cfg.leftFire ? '✓ ' : '') + 'Left fire button')}${opt('sprintLock', !cfg.sprintLock, (cfg.sprintLock ? '✓ ' : '') + 'Push stick up to sprint')}</div>
      <div class="row"><button data-e="reset">Reset layout</button><button data-e="done" class="pri">Done</button></div>`;
    root.querySelectorAll('.ctl').forEach((c) => c.classList.toggle('sel', c.dataset.id === sel));
  }
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  editor.addEventListener('input', (e) => {
    const r = e.target.dataset.r; if (!r) return; const v = +e.target.value;
    if (r === 'one' && sel) cfg.pos[sel] = { ...anchor(sel), s: v }; else if (r !== 'one') cfg[r] = v;
    layout(); save();
  });
  editor.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true });
  editor.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.opt) { const k = b.dataset.opt, v = b.dataset.v; cfg[k] = v === 'true' ? true : v === 'false' ? false : v; save(); layout(); renderEditor(); }
    if (b.dataset.e === 'reset') { cfg = { ...DEF, pos: {} }; save(); layout(); sel = null; renderEditor(); }
    if (b.dataset.e === 'done') closeEditor();
  });
  function openEditor() {
    releaseAll(); editing = true; prevMode = G.mode === 'menu' ? 'menu' : 'play'; G.mode = 'touchedit';
    document.getElementById('menu')?.classList.remove('on');
    root.classList.add('on', 'edit'); sel = null; renderEditor();
  }
  function closeEditor() {
    editing = false; drag = null; root.classList.remove('edit'); root.querySelectorAll('.ctl.sel').forEach((c) => c.classList.remove('sel'));
    if (prevMode === 'menu') { G.mode = 'menu'; document.getElementById('menu')?.classList.add('on'); } else G.mode = 'play';
  }
  function editStart(id, t) {
    if (!def[id]) return; sel = id; renderEditor();
    const [cx, cy] = centre($(id)); drag = { id, tid: t.identifier, ox: cx - t.clientX, oy: cy - t.clientY };
  }
  stickEl.addEventListener('touchstart', (e) => { if (!editing) return; e.preventDefault(); e.stopPropagation(); editStart('stick', e.changedTouches[0]); }, { passive: false });
  function editMove(t) {
    if (!drag || t.identifier !== drag.tid) return;
    const W = innerWidth, H = innerHeight, cx = Math.min(W - 10, Math.max(10, t.clientX + drag.ox)), cy = Math.min(H - 10, Math.max(10, t.clientY + drag.oy));
    const ax = cx > W / 2 ? 'r' : 'l', ay = cy > H / 2 ? 'b' : 't';
    cfg.pos[drag.id] = { ax, ay, dx: Math.round(ax === 'r' ? W - cx : cx), dy: Math.round(ay === 'b' ? H - cy : cy), s: cfg.pos[drag.id]?.s || fitS() };
    place(drag.id);
  }
  function editEnd(t) { if (drag && t.identifier === drag.tid) { drag = null; save(); } }
  on('menu', (m) => { if (m === 'touchlayout') openEditor(); });
  G.touchLayout = openEditor;

  // full screen and landscape on the first touch
  addEventListener('touchend', () => enterFullscreen(), { once: true });
  if (!fsSupported()) $('full').classList.add('gone');
  // show only while playing; context buttons follow the situation
  const show = (id, on) => $(id).classList.toggle('hide', !on);
  let wasPlay = false;
  setInterval(() => {
    if (editing) { root.querySelectorAll('.ctl').forEach((c) => c.classList.remove('hide')); return; }
    const play = G.mode === 'play' && !G.filmOn;
    root.classList.toggle('on', play);
    if (!play) { if (wasPlay) releaseAll(); wasPlay = false; return; }
    wasPlay = true;
    const m = P.mounted;
    show('use', !!P.interact); $('use').textContent = P.interact ? shortLabel(P.interact.label) : 'USE';
    const car = !!P.car;
    $('jump').textContent = car ? 'BRAKE' : m ? 'SPUR' : 'JUMP';
    $('run').textContent = car ? 'BOOST' : m ? 'GALLOP' : 'RUN';
    $('horse').textContent = car ? 'EXIT' : m ? 'DISMOUNT' : 'MOUNT';
    for (const id of ['fire', 'aim', 'weapon', 'reflex']) show(id, !car); if (cfg.leftFire) show('fireL', !car);
    show('pull', m && !car); show('whistle', !m && !car); show('crouch', !m && !car); show('lantern', !car && (G.env?.night ?? 0) > 0.3);
    show('tonic', !!G.inv?.tonic && !car); show('reload', P.weapon !== 'knife' && !car);
  }, 200);
}
