// On-screen controls for phones and tablets. Shown only on touch screens while playing.
//   left half: a floating stick (move on foot, steer the horse); right half: drag to look
//   buttons send the same key codes as the keyboard, so every action works exactly as it does on desktop
import { G } from './util.js';
import { stick, VIN, P } from './player.js';
import { tr } from './i18n.js';
import { enterFullscreen, toggleFullscreen, fsSupported } from './fullscreen.js';

// a button has room for a word or two: 'Talk to Sheriff Ross' -> TALK, 'Search the trapper's cache' -> SEARCH
const shortLabel = (l) => { const t = tr(l); if (t.length <= 14) return t; const en = l.split(/\s+/)[0]; const w = tr(en); return (w !== en ? w : en).replace(/[^\p{L}\p{N}-]/gu, '') || tr('Use'); };
const isTouch = () => matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const key = (code, down) => dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code, bubbles: true }));
// [id, label, code or action, css class]
const BTNS = [
  ['fire', 'FIRE', 'fire', 'big'], ['aim', 'AIM', 'aim', 'mid'], ['jump', 'JUMP', 'Space', 'mid'],
  ['run', 'RUN', 'ShiftLeft', 'sm hold'], ['crouch', 'CROUCH', 'KeyC', 'sm'], ['reload', 'RELOAD', 'KeyR', 'sm'],
  ['use', 'USE', 'KeyE', 'sm ctx'], ['horse', 'HORSE', 'KeyF', 'sm'], ['weapon', 'GUN ⇄', 'Tab2', 'sm'],
  ['reflex', 'REFLEX', 'KeyQ', 'sm'], ['whistle', 'WHISTLE', 'KeyH', 'sm'], ['lantern', 'LAMP', 'KeyL', 'sm'], ['pull', 'PULL UP', 'KeyX', 'sm'], ['tonic', 'TONIC', 'KeyT', 'sm'],
];
const TOP = [['map', 'MAP', 'KeyM'], ['journal', 'JOURNAL', 'KeyJ'], ['bag', 'BAG', 'KeyI'], ['full', '⛶', 'fs'], ['pause', '❚❚', 'Escape']];

export function initTouch() {
  if (!isTouch()) return;
  const root = document.createElement('div'); root.id = 'touch';
  root.innerHTML = `<div class="look"></div><div class="move"><div class="base"><div class="knob"></div></div></div>
    <div class="btns">${BTNS.map(([id, l, , c]) => `<button data-id="${id}" class="${c}">${l}</button>`).join('')}</div>
    <div class="top">${TOP.map(([id, l]) => `<button data-id="${id}"${id === 'full' ? ' data-fs' : ''}>${l}</button>`).join('')}</div>`;
  document.body.appendChild(root);
  const base = root.querySelector('.base'), knob = root.querySelector('.knob'), move = root.querySelector('.move'), look = root.querySelector('.look');
  // ---- move stick: appears where the thumb lands ----
  let mid = null, ox = 0, oy = 0; const R = 56;
  move.addEventListener('touchstart', (e) => { e.preventDefault(); const t = e.changedTouches[0]; if (mid !== null) return; mid = t.identifier; ox = t.clientX; oy = t.clientY; base.style.left = ox + 'px'; base.style.top = oy + 'px'; base.classList.add('on'); }, { passive: false });
  const mv = (e) => { for (const t of e.changedTouches) if (t.identifier === mid) { let dx = t.clientX - ox, dy = t.clientY - oy; const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; } knob.style.transform = `translate(${dx}px,${dy}px)`; stick.x = dx / R; stick.y = dy / R; } };
  const up = (e) => { for (const t of e.changedTouches) if (t.identifier === mid) { mid = null; stick.x = stick.y = 0; knob.style.transform = ''; base.classList.remove('on'); } };
  move.addEventListener('touchmove', (e) => { e.preventDefault(); mv(e); }, { passive: false }); move.addEventListener('touchend', up); move.addEventListener('touchcancel', up);
  // ---- look: drag anywhere on the right ----
  const lk = new Map();
  look.addEventListener('touchstart', (e) => { e.preventDefault(); for (const t of e.changedTouches) lk.set(t.identifier, [t.clientX, t.clientY]); }, { passive: false });
  look.addEventListener('touchmove', (e) => { e.preventDefault(); for (const t of e.changedTouches) { const p = lk.get(t.identifier); if (!p) continue; VIN.look((t.clientX - p[0]) * 1.7, (t.clientY - p[1]) * 1.7); p[0] = t.clientX; p[1] = t.clientY; } }, { passive: false });
  const lend = (e) => { for (const t of e.changedTouches) lk.delete(t.identifier); };
  look.addEventListener('touchend', lend); look.addEventListener('touchcancel', lend);
  // ---- buttons; dragging on FIRE and AIM also turns the camera, so you can aim while shooting ----
  const act = Object.fromEntries([...BTNS, ...TOP].map(([id, , c]) => [id, c]));
  let aimOn = false;
  root.querySelectorAll('button').forEach((b) => {
    const id = b.dataset.id, c = act[id]; let last = null;
    b.addEventListener('touchstart', (e) => {
      e.preventDefault(); e.stopPropagation(); b.classList.add('down'); const t = e.changedTouches[0]; last = [t.clientX, t.clientY];
      if (c === 'fs') return; // toggled on touchend: browsers only allow full screen from a completed tap
      if (c === 'fire') VIN.fire(true);
      else if (c === 'aim') { aimOn = !aimOn; VIN.aim(aimOn); b.classList.toggle('lit', aimOn); }
      else if (id === 'run') { const on = !b.classList.contains('lit'); b.classList.toggle('lit', on); key(c, on); }
      else key(c, true);
    }, { passive: false });
    b.addEventListener('touchmove', (e) => { e.preventDefault(); if ((c === 'fire' || c === 'aim') && last) { const t = e.changedTouches[0]; VIN.look((t.clientX - last[0]) * 1.4, (t.clientY - last[1]) * 1.4); last = [t.clientX, t.clientY]; } }, { passive: false });
    const end = (e) => { e.preventDefault(); b.classList.remove('down'); if (c === 'fs') { if (e.type === 'touchend') toggleFullscreen(); return; } if (c === 'fire') VIN.fire(false); else if (c !== 'aim' && id !== 'run') key(c, false); };
    b.addEventListener('touchend', end); b.addEventListener('touchcancel', end);
  });
  // full screen and landscape on the first touch
  addEventListener('touchend', () => enterFullscreen(), { once: true });
  if (!fsSupported()) root.querySelector('[data-id="full"]').classList.add('gone');
  // show only while playing; context buttons follow the situation
  const show = (id, on) => root.querySelector(`[data-id="${id}"]`).classList.toggle('hide', !on);
  setInterval(() => {
    const play = G.mode === 'play' && !G.filmOn;
    root.classList.toggle('on', play);
    if (!play) { stick.x = stick.y = 0; if (aimOn) { aimOn = false; VIN.aim(false); root.querySelector('[data-id="aim"]').classList.remove('lit'); } return; }
    const m = P.mounted;
    show('use', !!P.interact); root.querySelector('[data-id="use"]').textContent = P.interact ? shortLabel(P.interact.label) : 'USE';
    root.querySelector('[data-id="jump"]').textContent = m ? 'SPUR' : 'JUMP';
    root.querySelector('[data-id="run"]').textContent = m ? 'GALLOP' : 'RUN';
    root.querySelector('[data-id="horse"]').textContent = m ? 'DISMOUNT' : 'MOUNT';
    show('pull', m); show('whistle', !m); show('crouch', !m); show('lantern', (G.env?.night ?? 0) > 0.3);
  }, 200);
}
