// Mini-map: a round radar in the top-right corner that turns with the camera (what is ahead of you is up). Terrain,
// roads, rivers and snow come from a map painted once in the background; on top of it, live each frame: you (the
// arrow), your horse, townsfolk, enemies (red), animals, discovered places, the waypoint and the current objective
// (pinned to the rim when it is further away). Press N to hide or show it; the choice is remembered.
import { G, clamp } from './util.js';
import { LOC, heightAt, roadDist, riverDist, HALF, SIZE } from './world.js';
import { ents } from './entities.js';

const B = 1024, K = B / SIZE;           // base map pixels and pixels per metre
const RANGE = 140;                      // metres from the centre to the rim
let wrap, cv, cx, base, bctx, row = 0, img = null, painted = false, D = 0, touchTop = null;

function paintRows(deadline) {
  if (!img) img = bctx.createImageData(B, B);
  const s = SIZE / B, d = img.data;
  const r0 = row;
  let first = true; // always paint at least one slice, then carry on while the browser is idle
  while (row < B && (first || (deadline && deadline.timeRemaining() > 3))) { first = false;
    for (let r = 0; r < 16 && row < B; r++, row++) {
      const z = -HALF + row * s;
      for (let i = 0; i < B; i++) {
        const x = -HALF + i * s, h = heightAt(x, z), hx = heightAt(x + 2, z) - h;
        let R = 176, Gc = 168, Bc = 120; const t = clamp(h / 140, 0, 1);
        R -= t * 46; Gc -= t * 30; Bc -= t * 24;
        const sh = clamp(1 - hx * 0.35, 0.62, 1.32); R *= sh; Gc *= sh; Bc *= sh;
        if (h < -1.2 || riverDist(x, z) < 4) { R = 70; Gc = 118; Bc = 140; }
        else if (roadDist(x, z) < 2.6) { R = 132; Gc = 96; Bc = 62; }
        if (h > 100) { R = 236; Gc = 238; Bc = 240; }
        const k = (row * B + i) * 4; d[k] = R; d[k + 1] = Gc; d[k + 2] = Bc; d[k + 3] = 255;
      }
    }
  }
  bctx.putImageData(img, 0, 0, 0, r0, B, row - r0); // only the rows painted in this slice
  if (row < B) schedule(); else { painted = true; img = null; }
}
const schedule = () => (window.requestIdleCallback ? requestIdleCallback(paintRows, { timeout: 400 }) : setTimeout(() => paintRows(null), 60));

export function initMinimap() {
  wrap = document.createElement('div'); wrap.id = 'minimap';
  wrap.innerHTML = '<canvas width="180" height="180"></canvas><b class="n">N</b>';
  document.getElementById('hud').appendChild(wrap);
  cv = wrap.firstChild; cx = cv.getContext('2d');
  base = document.createElement('canvas'); base.width = base.height = B; bctx = base.getContext('2d');
  bctx.fillStyle = '#a8a07a'; bctx.fillRect(0, 0, B, B);
  setTimeout(schedule, 1500); // after the world is built
  addEventListener('keydown', (e) => { if (e.code === 'KeyN' && G.mode === 'play') { G.settings.minimap = G.settings.minimap === false; G.ui?.toast?.(G.settings.minimap ? 'Mini-map on' : 'Mini-map off (N)'); } });
}

function dot(x, y, r, fill, stroke) { cx.beginPath(); cx.arc(x, y, r, 0, 7); cx.fillStyle = fill; cx.fill(); if (stroke) { cx.strokeStyle = stroke; cx.lineWidth = 1.5; cx.stroke(); } }

export function updateMinimap(dt, target) {
  if (!wrap) return;
  const show = G.settings.minimap !== false && G.mode === 'play';
  wrap.style.display = show ? '' : 'none'; if (!show) return;
  // phones: sit below the row of touch buttons
  const t = !!document.querySelector('#touch.on'); if (t !== touchTop) { touchTop = t; wrap.classList.toggle('tch', t); }
  if ((D -= dt) > 0) return; D = 1 / 30; // 30 updates a second is plenty for a map
  const P = G.player, W = cv.width, C = W / 2, k2 = C / RANGE, yaw = G.camYaw, cs = Math.cos(yaw), sn = Math.sin(yaw);
  const px = P.pos.x, pz = P.pos.z;
  // world offset -> screen: forward (sin yaw, cos yaw) is up, east is right when facing north
  const S = (x, z) => { const dx = x - px, dz = z - pz; return [C + (-cs * dx + sn * dz) * k2, C - (sn * dx + cs * dz) * k2]; };
  cx.setTransform(1, 0, 0, 1, 0, 0); cx.clearRect(0, 0, W, W);
  cx.save(); cx.beginPath(); cx.arc(C, C, C - 1, 0, 7); cx.clip();
  // terrain: one affine draw of the painted base, rotated and scaled around the player
  const s = k2 / K, a = -cs * s, b = -sn * s, c = sn * s, d = -cs * s, mx = (px + HALF) * K, my = (pz + HALF) * K;
  cx.setTransform(a, b, c, d, C - (a * mx + c * my), C - (b * mx + d * my));
  cx.imageSmoothingEnabled = true; cx.drawImage(base, 0, 0);
  cx.setTransform(1, 0, 0, 1, 0, 0);
  if (!painted) { cx.fillStyle = 'rgba(20,16,12,.25)'; cx.fillRect(0, 0, W, W); }
  // discovered places
  for (const [key, L] of Object.entries(LOC)) {
    if (L.hidden || !G.discovered[key]) continue;
    const [x, y] = S(L.x, L.z); if (Math.hypot(x - C, y - C) > C + 8) continue;
    cx.fillStyle = '#1b1712'; cx.fillRect(x - 3.5, y - 3.5, 7, 7); cx.strokeStyle = '#f3e6c4'; cx.lineWidth = 1; cx.strokeRect(x - 3.5, y - 3.5, 7, 7);
  }
  // people and animals
  for (const e of ents) {
    if (!e.alive || !e.pos || e.model?.visible === false) continue;
    const dx = e.pos.x - px, dz = e.pos.z - pz; if (dx * dx + dz * dz > RANGE * RANGE) continue;
    const [x, y] = S(e.pos.x, e.pos.z);
    if (e.hostile) dot(x, y, 3.6, '#e2402f', '#2a0d08');
    else if (e.kind === 'human') dot(x, y, 2.8, '#f6efe0', '#3a2f22');
    else dot(x, y, 2.3, '#9c7a52');
  }
  // horse
  if (!P.mounted && P.horse) { const [x, y] = S(P.horse.pos.x, P.horse.pos.z); if (Math.hypot(x - C, y - C) < C) dot(x, y, 3.4, '#7a4a26', '#f3e6c4'); }
  // waypoint and objective (clamped to the rim when out of range)
  const pin = (p, draw) => { let [x, y] = S(p.x, p.z); const dd = Math.hypot(x - C, y - C), lim = C - 9; if (dd > lim) { x = C + ((x - C) / dd) * lim; y = C + ((y - C) / dd) * lim; } draw(x, y); };
  if (G.waypoint) pin(G.waypoint, (x, y) => dot(x, y, 4.5, '#ffffff', '#000'));
  if (target) pin(target, (x, y) => { cx.save(); cx.translate(x, y); cx.rotate(Math.PI / 4); cx.fillStyle = '#e8b13a'; cx.strokeStyle = '#2a1d08'; cx.lineWidth = 1.5; cx.fillRect(-5, -5, 10, 10); cx.strokeRect(-5, -5, 10, 10); cx.restore(); });
  cx.restore();
  // the player: an arrow pointing where the character faces, relative to the camera
  const rel = (P.car ? P.car.yaw : P.yaw) - yaw;
  cx.save(); cx.translate(C, C); cx.rotate(-rel); cx.fillStyle = '#e8402a'; cx.strokeStyle = '#fff'; cx.lineWidth = 2;
  cx.beginPath(); cx.moveTo(0, -9); cx.lineTo(6.5, 7); cx.lineTo(0, 3.5); cx.lineTo(-6.5, 7); cx.closePath(); cx.fill(); cx.stroke(); cx.restore();
  // north marker on the rim
  const nr = C - 10; // north (-z) on screen points along (-sin yaw, cos yaw)
  wrap.lastChild.style.transform = `translate(${(-sn * nr).toFixed(1)}px, ${(cs * nr).toFixed(1)}px)`;
}
