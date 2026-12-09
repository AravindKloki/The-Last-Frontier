// Xbox / standard gamepad support outside of gameplay: menus, settings, the journal and map, dialogue choices,
// documents and cutscenes. In play, player.js reads the sticks and buttons itself (pickPad is shared).
// Layout (standard mapping): A confirm · B back · D-pad / left stick move the highlight · LB/RB switch tabs ·
// Start pause · View (back) map · in dialogue A continues and the D-pad picks a reply.
import { G } from './util.js';

export const BTN = { a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, back: 8, start: 9, ls: 10, rs: 11, up: 12, down: 13, left: 14, right: 15 };
// prefer a pad with the standard mapping (Xbox, PlayStation, most others in Chrome/Edge/Firefox)
export function pickPad() {
  const l = navigator.getGamepads ? navigator.getGamepads() : [];
  let any = null;
  for (const g of l) { if (!g || !g.connected) continue; if (g.mapping === 'standard') return g; any ||= g; }
  return any;
}
export function rumble(strong = 0.6, weak = 0.4, ms = 120) {
  const g = pickPad(), a = g && g.vibrationActuator;
  if (a && a.playEffect) a.playEffect('dual-rumble', { duration: ms, strongMagnitude: strong, weakMagnitude: weak }).catch(() => {});
}

const key = (code) => {
  for (const type of ['keydown', 'keyup']) document.dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code, bubbles: true }));
};
let prev = {}, hold = { k: null, t: 0 }, focus = null, lastMode = '';
const visible = (e) => e && e.offsetParent !== null && !e.disabled;
function scope() {
  const m = G.mode;
  if (m === 'dialogue') return document.getElementById('dch');
  if (m === 'panel') return document.getElementById('panel');
  if (m === 'doc') return document.getElementById('doc');
  if (m === 'menu' || m === 'title') return document.getElementById('menu');
  return null;
}
const items = (root) => root ? [...root.querySelectorAll('button, input, select, [data-close]')].filter(visible) : [];
function setFocus(e) {
  if (focus && focus !== e) focus.classList.remove('padfocus');
  focus = e; if (!e) return;
  e.classList.add('padfocus'); e.focus?.({ preventScroll: true }); e.scrollIntoView?.({ block: 'nearest' });
}
function move(dir) {
  const list = items(scope()); if (!list.length) return;
  let i = list.indexOf(focus);
  if (i < 0) { setFocus(list.find((b) => b.classList.contains('pri')) || list[0]); return; }
  // pick the nearest item in the pressed direction by on-screen position, so grids (tabs, map) work too
  const r0 = focus.getBoundingClientRect(), cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
  let best = null, bd = 1e9;
  for (const b of list) {
    if (b === focus) continue;
    const r = b.getBoundingClientRect(), dx = r.left + r.width / 2 - cx, dy = r.top + r.height / 2 - cy;
    const along = dir === 'up' ? -dy : dir === 'down' ? dy : dir === 'left' ? -dx : dx, side = dir === 'up' || dir === 'down' ? Math.abs(dx) : Math.abs(dy);
    if (along <= 4) continue;
    const d = along + side * 2.5; if (d < bd) { bd = d; best = b; }
  }
  if (!best) { i = (i + (dir === 'up' || dir === 'left' ? -1 : 1) + list.length) % list.length; best = list[i]; }
  setFocus(best);
}
function nudge(e, s) { // sliders and drop-downs change with left/right
  if (e.type === 'range') { const st = +e.step || 1; e.value = Math.min(+e.max, Math.max(+e.min, +e.value + s * st)); }
  else if (e.tagName === 'SELECT') e.selectedIndex = (e.selectedIndex + s + e.options.length) % e.options.length;
  else return false;
  e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true }));
  return true;
}
function activate() {
  const list = items(scope());
  if (!focus || !list.includes(focus)) { if (G.mode === 'dialogue' && !list.length) key('Space'); else move('down'); return; }
  if (focus.type === 'checkbox') { focus.checked = !focus.checked; focus.dispatchEvent(new Event('change', { bubbles: true })); focus.dispatchEvent(new Event('input', { bubbles: true })); return; }
  focus.click();
}
function back() {
  if (G.mode === 'panel' || G.mode === 'doc') return key('Escape');
  if (G.mode === 'menu') {
    const b = items(scope()).find((x) => x.dataset.m === 'back' || x.dataset.m === 'resume');
    if (b) b.click(); else key('Escape');
  }
}

export function updatePad(rdt) {
  const g = pickPad(); if (!g) { prev = {}; return; }
  const b = (i) => !!(g.buttons[i] && (g.buttons[i].pressed || g.buttons[i].value > 0.5));
  const now = {}; for (const [k, i] of Object.entries(BTN)) now[k] = b(i);
  const ax = g.axes[0] || 0, ay = g.axes[1] || 0;
  if (ay < -0.6) now.up = true; if (ay > 0.6) now.down = true; if (ax < -0.6) now.left = true; if (ax > 0.6) now.right = true;
  const hit = (k) => now[k] && !prev[k];
  const m = G.mode;
  if (m !== lastMode) { setFocus(null); lastMode = m; }
  if (m === 'play') {
    // gameplay buttons live in player.js; only the ones that open screens come through here
    if (hit('start')) key('Escape');
    if (hit('back')) key('KeyM');
  } else if (m === 'cinematic') {
    if (hit('a') || hit('b') || hit('start')) key('Space');
  } else if (m === 'dialogue') {
    const list = items(scope());
    if (list.length) {
      for (const d of ['up', 'down', 'left', 'right']) if (hit(d)) move(d);
      if (hit('a')) activate();
    } else if (hit('a') || hit('x')) key('Space');
  } else if (m === 'menu' || m === 'title' || m === 'panel' || m === 'doc') {
    let dir = null; for (const d of ['up', 'down', 'left', 'right']) if (now[d]) dir = d;
    // hold to repeat
    if (dir && (hold.k !== dir || (hold.t -= rdt) <= 0)) {
      const first = hold.k !== dir; hold = { k: dir, t: first ? 0.38 : 0.11 };
      if (!((dir === 'left' || dir === 'right') && focus && nudge(focus, dir === 'left' ? -1 : 1))) move(dir);
    } else if (!dir) hold = { k: null, t: 0 };
    if (hit('a')) activate();
    if (hit('b')) back();
    if (hit('start') && (m === 'menu' || m === 'panel')) back();
    if (m === 'panel' && (hit('lb') || hit('rb'))) { // switch journal / map / satchel tabs
      const tabs = [...document.querySelectorAll('#ptabs button')].filter(visible), i = tabs.findIndex((t) => t.classList.contains('on'));
      const t = tabs[(i + (hit('rb') ? 1 : -1) + tabs.length) % tabs.length]; if (t) { t.click(); setFocus(null); }
    }
    if (m === 'panel' && hit('back')) key('Escape');
  }
  prev = now;
}
