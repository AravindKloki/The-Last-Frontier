// Blackwood Valley: terrain, river, roads, vegetation, settlements, colliders and line-of-sight.
import * as THREE from '../vendor/three.module.min.js';
import { vlight } from './lights.js';
import { clamp, lerp, smoothstep, fbm, rng, G } from './util.js';
import { triplanar, waterNormals } from './tex.js';
import { buildChapter2 } from './world2.js';
import { buildLate } from './world3.js';

export const SIZE = 1200, HALF = 600, N = 300, CELL = SIZE / N, WATER_Y = -1.2, BOUND = 530;

export const LOC = {
  start: { name: 'Pine Ridge Road', x: -470, z: 370, r: 0, hidden: true },
  village: { name: 'Blackwood', x: 0, z: 0, r: 64, kind: 'town' },
  ranch: { name: 'Carter Ranch', x: -205, z: 225, r: 44, kind: 'ranch' },
  hale: { name: 'Hale Farm', x: -132, z: -172, r: 36, kind: 'ranch' },
  mercer: { name: 'Mercer Ranch', x: -330, z: -45, r: 38, kind: 'ranch' },
  gulch: { name: 'Redrock Gulch', x: 270, z: -232, r: 40, kind: 'camp' },
  rustlers: { name: "Rustlers' Hollow", x: -430, z: -212, r: 28, kind: 'camp' },
  station: { name: 'Old Pine Station', x: 240, z: 212, r: 36, kind: 'station' },
  relay: { name: 'Silent Relay Tower', x: 125, z: 378, r: 18, kind: 'ruin' },
  drone: { name: 'Fallen Drone', x: 392, z: 22, r: 16, kind: 'ruin' },
  bunker: { name: 'Sealed Bunker', x: -45, z: -418, r: 16, kind: 'ruin' },
  billboard: { name: 'Blackwell Billboard', x: -385, z: 320, r: 12, kind: 'ruin' },
  // Chapter 2 — Survival
  camp: { name: 'Lone Pine Camp', x: -110, z: 330, r: 16, kind: 'camp' },
  settle: { name: 'Willow Flats', x: 90, z: -200, r: 40, kind: 'town' },
  drycreek: { name: 'Dry Creek', x: 205, z: 75, r: 22, kind: 'camp' },
  trestle: { name: 'Coyote Trestle', x: 360, z: 206, r: 22, kind: 'rail', noFlat: true },
  hunters: { name: "Hunters' Lodge", x: 290, z: 400, r: 30, kind: 'camp' },
  mill: { name: "Cutter's Mill", x: -430, z: 150, r: 30, kind: 'ruin' },
  outpost: { name: 'Blackwell Outpost', x: 450, z: -110, r: 40, kind: 'fort' },
  outpostRidge: { name: 'Outpost Ridge', x: 392, z: -48, r: 10, hidden: true, noFlat: true },
  canyon: { name: 'Diablo Canyon', x: 382, z: -262, r: 14, kind: 'canyon', noFlat: true },
  depot: { name: 'Canyon Depot', x: 466, z: -370, r: 18, kind: 'camp', noFlat: true },
  // Chapters 3–8
  saint: { name: 'Saint Creek', x: -300, z: -458, r: 50, kind: 'town' },
  checkpoint: { name: 'Saint Creek Checkpoint', x: -232, z: -452, r: 8, hidden: true, noFlat: true },
  frozen: { name: 'Hollow Pines', x: -180, z: 458, r: 32, kind: 'town' },
  ironpass: { name: 'Iron Peak Pass', x: -146, z: 398, r: 12, kind: 'ruin', noFlat: true },
  transmitter: { name: 'Northern Transmitter', x: 4, z: 462, r: 20, kind: 'ruin' },
  vault: { name: 'Snowbound Vault', x: -286, z: 462, r: 16, kind: 'ruin' },
  fort: { name: 'Fort Blackwell', x: 380, z: 418, r: 26, kind: 'fort' },
  dustfall: { name: 'Dustfall Facility', x: 472, z: 452, r: 34, kind: 'ruin' },
  // places built from imported models (setpieces.js)
  temple: { name: 'Sunrise Monastery', x: 458, z: 118, r: 56, kind: 'ruin' }, // a terrace cut into the hillside for the crag to stand on
  trapper: { name: "Trapper's Cabin", x: -206, z: 392, r: 14, kind: 'ruin' },
  drill: { name: 'Ashford Drill Yard', x: -130, z: -365, r: 24, kind: 'ruin' },
  // landmarks built from photo-scanned models (landmarks.js)
  reservoir: { name: 'Mercy Reservoir', x: 15, z: -262, r: 46, kind: 'ruin', noFlat: true },
  fortress: { name: 'The Forgotten Fortress', x: -400, z: 446, r: 96, kind: 'fort', flatH: 48 }, // raised on its own mesa, not sunk in a bowl
  eagle: { name: "Eagle's Rest", x: -480, z: -96, r: 15, kind: 'camp' }, // the Gathering's camp on a ledge facing the crag village
  eagleLift: { name: 'Eagle Lift', x: -398, z: -96, r: 6, hidden: true, noFlat: true },
  ward: { name: 'The Stacks', x: -310, z: -657, r: 112, hidden: true, noFlat: true }, // tenements on a rock shelf beyond the map edge, above Saint Creek (landmarks.js builds the shelf)
  // hidden places for the easter eggs (flattened, never announced)
  garage: { name: 'Old Highway Garage', x: -402, z: 30, r: 14, hidden: true },
  terem: { name: 'The Snow Palace', x: -36, z: 392, r: 24, hidden: true },
  cabin2: { name: 'Hillside cabin', x: -136, z: 476, r: 12, hidden: true }, // pads for the log cabins on the slopes
  cabin3: { name: 'Creek cabin', x: -70, z: 346, r: 12, hidden: true },
};
export const RAIL_Z = 206, RAIL_X0 = 120, RAIL_X1 = 452;
export const GULLY = [[350, 110], [360, 206], [367, 300]];
export const CANYON = [[382, -262], [402, -305], [440, -332], [466, -370]];

export const ROADS = [
  [[-560, 450], [-470, 370], [-360, 260], [-260, 160], [-150, 90], [-90, 30], [-55, 0]],
  [[-55, 0], [55, 0]],
  [[55, 0], [170, -90], [256, -200]],
  [[20, 0], [70, 80], [160, 150], [236, 200]],
  [[-20, 0], [-50, -80], [-112, -152]],
  [[-55, 0], [-200, 0], [-313, -30]],
  [[-313, -30], [-400, -120], [-428, -200]],
  [[236, 200], [170, 300], [128, 366]],
  [[55, 0], [250, 6], [378, 18]],
  [[-112, -152], [-80, -300], [-48, -404]],
  [[-300, 200], [-238, 217]],
  [[-150, 90], [-130, 200], [-112, 316]],
  [[5, -8], [40, -110], [86, -184]],
  [[150, 140], [198, 90]],
  [[128, 366], [210, 392], [276, 398]],
  [[-360, 260], [-405, 200], [-428, 164]],
  [[378, 18], [420, -50], [446, -92]],
  [[440, -150], [404, -220], [384, -258]],
  [[RAIL_X0, RAIL_Z], [RAIL_X1, RAIL_Z]],
  [[-48, -404], [-130, -428], [-232, -452], [-258, -458], [-342, -458]],
  [[-300, -420], [-300, -496], [-304, -506]],
  [[-112, 316], [-130, 366], [-146, 398], [-170, 436]],
  [[-146, 398], [-70, 432], [-10, 456]],
  [[-196, 452], [-270, 462]],
  [[276, 398], [330, 410], [380, 418], [440, 440], [452, 448]],
  [[378, 18], [410, 70], [426, 112]],
  [[-80, -300], [-108, -340], [-124, -358]],
  [[-146, 398], [-200, 394]],
];
export const RIVER = [[-640, -392], [-250, -300], [40, -262], [300, -420], [640, -486]];

const segs = (lines) => { const s = []; for (const l of lines) for (let i = 0; i < l.length - 1; i++) s.push([l[i][0], l[i][1], l[i + 1][0], l[i + 1][1]]); return s; };
const ROAD_SEGS = segs(ROADS), RIVER_SEGS = segs([RIVER]), GULLY_SEGS = segs([GULLY]), CANYON_SEGS = segs([CANYON]);
function segDist(px, pz, s) {
  const dx = s[2] - s[0], dz = s[3] - s[1];
  const t = clamp(((px - s[0]) * dx + (pz - s[1]) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(s[0] + dx * t - px, s[1] + dz * t - pz);
}
const polyDist = (x, z, S) => { let m = 1e9; for (const s of S) { const d = segDist(x, z, s); if (d < m) m = d; } return m; };
export const roadDist = (x, z) => polyDist(x, z, ROAD_SEGS);
export const riverDist = (x, z) => polyDist(x, z, RIVER_SEGS);
export const canyonDist = (x, z) => polyDist(x, z, CANYON_SEGS);
export const gullyDist = (x, z) => polyDist(x, z, GULLY_SEGS);
// road/river crossings get a real bridge: the river keeps its channel and a deck (overlay, see scenery.js) spans it
export const BRIDGES = [];
for (const r of ROADS) for (let i = 0; i < r.length - 1; i++) {
  const [a, b] = [r[i], r[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let prev = Infinity, best = null;
  for (let d = 0; d <= L; d += 1) {
    const x = a[0] + (b[0] - a[0]) * (d / L), z = a[1] + (b[1] - a[1]) * (d / L), rd = riverDist(x, z);
    if (rd < 6 && (!best || rd < best.rd)) best = { x, z, rd, dx: (b[0] - a[0]) / L, dz: (b[1] - a[1]) / L };
    if (rd >= 6 && prev < 6 && best) { if (!BRIDGES.some((o) => Math.hypot(o.x - best.x, o.z - best.z) < 60)) BRIDGES.push({ ...best, half: 36 }); best = null; }
    prev = rd;
  }
  if (best && !BRIDGES.some((o) => Math.hypot(o.x - best.x, o.z - best.z) < 60)) BRIDGES.push({ ...best, half: 36 });
}
// position relative to a bridge: along the road and across it
export function bridgeLocal(x, z) {
  for (const B of BRIDGES) { const ux = x - B.x, uz = z - B.z, al = ux * B.dx + uz * B.dz, ac = -ux * B.dz + uz * B.dx; if (Math.abs(al) < B.half + 14 && Math.abs(ac) < 14) return { B, al, ac }; }
  return null;
}
// corridor half-width: the canyon opens into a wide box at the depot end
const canyonW = (x, z) => 9 + 11 * (1 - smoothstep(14, 34, Math.hypot(x - 466, z + 370)));

function baseH(x, z) {
  let h = 16 + fbm(x * 0.0022 + 3.1, z * 0.0022 - 1.7, 4) * 34 + fbm(x * 0.012, z * 0.012, 3) * 5;
  h = Math.max(h, 4 + fbm(x * 0.008 + 9, z * 0.008, 2) * 2);
  const e = Math.max(Math.abs(x), Math.abs(z));
  h += smoothstep(400, 590, e) * (110 + fbm(x * 0.006, z * 0.006, 3) * 60);
  return h;
}
const roadH = (x, z) => (baseH(x, z) + baseH(x + 18, z) + baseH(x - 18, z) + baseH(x, z + 18) + baseH(x, z - 18)) / 5;
const FLATS = Object.values(LOC).filter((l) => l.r > 0 && !l.noFlat).map((l) => ({ ...l, h: l.flatH ?? roadH(l.x, l.z) }));

function rawHeight(x, z) {
  let h = baseH(x, z);
  const rw = 1 - smoothstep(9, 34, riverDist(x, z));
  if (rw > 0) h = lerp(h, -5.5, rw);
  // Mercy Reservoir: Blackwell dammed the river here and drowned the valley floor
  const ld = Math.hypot(x - 15, z + 262) + fbm(x * 0.03, z * 0.03, 2) * 6;
  if (ld < 130) h = lerp(h, Math.min(h, 2.2 + ld * 0.04), 1 - smoothstep(60, 128, ld)); // a broad drowned valley, not a gorge
  if (ld < 70) h = lerp(h, -6.5, 1 - smoothstep(38, 66, ld));
  let sw = 0, sh = 0;
  for (const L of FLATS) {
    const d = Math.hypot(x - L.x, z - L.z);
    if (d < L.r + 28) { const w = 1 - smoothstep(L.r, L.r + 28, d); if (w > sw) { sw = w; sh = L.h; } }
  }
  if (sw > 0) h = lerp(h, sh, sw);
  const dd = roadDist(x, z);
  if (dd < 12) {
    const t = sw > 0 ? lerp(roadH(x, z), sh, sw) : roadH(x, z); let w = 1 - smoothstep(3.5, 12, dd);
    const bl = bridgeLocal(x, z); if (bl) w *= smoothstep(bl.B.half - 6, bl.B.half + 4, Math.abs(bl.al)); // leave the channel open under the deck
    h = lerp(h, t, w);
  }
  // dry wash under Coyote Trestle, cut after the rail bed so the bridge has something to span
  const gd = gullyDist(x, z); if (gd < 18) h = Math.max(h - (1 - smoothstep(4, 17, gd)) * 11, Math.min(h, 0.8));
  // Diablo Canyon: sheer walls raised either side of a flat corridor
  const cd = canyonDist(x, z);
  if (cd < 50) { const w = canyonW(x, z); h += smoothstep(w, w + 6, cd) * (1 - smoothstep(30, 50, cd)) * (26 + fbm(x * 0.05, z * 0.05, 2) * 6); }
  return h;
}

const HM = new Float32Array((N + 1) * (N + 1));
// walkable ground baked from imported models (landmarks.js): each returns a height or -Infinity
export const overlays = [];
export function heightAt(x, z) {
  const t = terrainAt(x, z);
  for (let i = 0; i < overlays.length; i++) { const o = overlays[i]; if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) { const g = o.at(x, z); if (g > t) return g; } }
  return t;
}
// ground under someone standing at height y: walkable surfaces (bridges, decks, scanned floors) count only when they
// are within a step of their feet, so walking under a bridge never lifts you onto it
export function groundAt(x, z, y) {
  const t = terrainAt(x, z); let g = t;
  for (let i = 0; i < overlays.length; i++) { const o = overlays[i]; if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1) { const h = o.at(x, z); if (h > g && h <= y + 1.2) g = h; } }
  return g;
}
export function terrainAt(x, z) {
  const gx = clamp((x + HALF) / CELL, 0, N - 1e-4), gz = clamp((z + HALF) / CELL, 0, N - 1e-4);
  const i = Math.floor(gx), j = Math.floor(gz), fx = gx - i, fz = gz - j;
  const h00 = HM[j * (N + 1) + i], h10 = HM[j * (N + 1) + i + 1], h01 = HM[(j + 1) * (N + 1) + i], h11 = HM[(j + 1) * (N + 1) + i + 1];
  if (fx + fz <= 1) return h00 + (h10 - h00) * fx + (h01 - h00) * fz;
  return h11 + (h01 - h11) * (1 - fx) + (h10 - h11) * (1 - fz);
}
export function slopeAt(x, z) {
  return Math.hypot(heightAt(x + 1, z) - heightAt(x - 1, z), heightAt(x, z + 1) - heightAt(x, z - 1)) / 2;
}

// ---------- colliders ----------
export const colliders = [];
const obst = new Map();
const okey = (x, z) => `${Math.floor(x / 20)},${Math.floor(z / 20)}`;
export function addObst(x, z, r, h = 6) { const k = okey(x, z); if (!obst.has(k)) obst.set(k, []); obst.get(k).push({ x, z, r, y: heightAt(x, z), h }); }
function nearObst(x, z, fn) {
  const cx = Math.floor(x / 20), cz = Math.floor(z / 20);
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = obst.get(`${cx + a},${cz + b}`); if (l) for (const o of l) fn(o); }
}
export function resolve(pos, r) {
  let hit = false;
  for (const b of colliders) {
    if (pos.x < b.x0 - r || pos.x > b.x1 + r || pos.z < b.z0 - r || pos.z > b.z1 + r) continue;
    if (pos.y > b.y1 - 0.2 || pos.y + 1.6 < b.y0) continue;
    const cx = clamp(pos.x, b.x0, b.x1), cz = clamp(pos.z, b.z0, b.z1);
    const dx = pos.x - cx, dz = pos.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    hit = true;
    if (d2 > 1e-6) { const d = Math.sqrt(d2); pos.x += (dx / d) * (r - d); pos.z += (dz / d) * (r - d); }
    else {
      const l = pos.x - b.x0, rr = b.x1 - pos.x, t = pos.z - b.z0, bt = b.z1 - pos.z, m = Math.min(l, rr, t, bt);
      if (m === l) pos.x = b.x0 - r; else if (m === rr) pos.x = b.x1 + r; else if (m === t) pos.z = b.z0 - r; else pos.z = b.z1 + r;
    }
  }
  nearObst(pos.x, pos.z, (o) => {
    const dx = pos.x - o.x, dz = pos.z - o.z, d = Math.hypot(dx, dz), m = r + o.r;
    if (d < m && d > 1e-4 && pos.y < o.y + o.h) { pos.x += (dx / d) * (m - d); pos.z += (dz / d) * (m - d); hit = true; }
  });
  pos.x = clamp(pos.x, -BOUND, BOUND); pos.z = clamp(pos.z, -BOUND, BOUND);
  return hit;
}
const inBox = (x, y, z) => { for (const b of colliders) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && y > b.y0 && y < b.y1) return true; return false; };
export function losClear(a, b) {
  const d = a.distanceTo(b), n = Math.max(2, Math.ceil(d / 1.5)); // fine enough not to see through a wall
  for (let i = 1; i < n; i++) {
    const t = i / n, x = lerp(a.x, b.x, t), y = lerp(a.y, b.y, t), z = lerp(a.z, b.z, t);
    if (heightAt(x, z) > y || inBox(x, y, z)) return false;
  }
  return true;
}
// March a ray through terrain, buildings and tree trunks; returns hit distance or maxD.
export function rayWorld(o, dir, maxD) {
  let prev = 0;
  for (let t = 0.5; t <= maxD; t += 0.75) {
    const x = o.x + dir.x * t, y = o.y + dir.y * t, z = o.z + dir.z * t;
    let hit = heightAt(x, z) > y || inBox(x, y, z);
    if (!hit) nearObst(x, z, (ob) => { if (!hit && Math.hypot(x - ob.x, z - ob.z) < ob.r * 0.6 && y < ob.y + ob.h) hit = true; });
    if (hit) return (prev + t) / 2;
    prev = t;
  }
  return maxD;
}

// A shot: the cheap march above (terrain, collision boxes, trunks) plus a real ray against every visible model, so
// thin walls, fences, wagons, crates and imported buildings all stop bullets. Characters are tested separately.
let shotScene = null; const _rc = new THREE.Raycaster(), _hits = [];
function shotable(o, list) {
  if (!o.visible || o.userData.noShot || o.userData.rig || o === G.player?.model || o === G.player?.horse?.model) return;
  if (o.isMesh && !o.isSkinnedMesh && o.layers.mask & 1) {
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (m && !(m.transparent && !m.depthWrite) && !(m.alphaTest > 0) && m.blending !== THREE.AdditiveBlending && m.visible !== false) list.push(o);
  }
  for (const c of o.children) shotable(c, list);
}
const _list = [];
export function shotRay(o, dir, maxD) {
  let d = rayWorld(o, dir, maxD);
  if (!shotScene) return d;
  _list.length = 0; for (const c of shotScene.children) shotable(c, _list);
  _rc.set(o, dir); _rc.near = 0; _rc.far = d;
  for (const m of _list) { _hits.length = 0; m.raycast(_rc, _hits); for (const h of _hits) if (h.distance < d && h.distance > 0.05) d = h.distance; if (_hits.length) _rc.far = d; }
  return d;
}

// ---------- materials & helpers ----------
const MC = {};
// every solid surface gets procedural triplanar detail (see tex.js); kind picks wood, rock, cloth...
export const mat = (c, kind = 'grain', local = false) => (MC[`${c}|${kind}|${local}`] ||= triplanar(new THREE.MeshLambertMaterial({ color: c }), kind, { local }));
export const windowMat = triplanar(new THREE.MeshLambertMaterial({ color: 0x2b2a22, emissive: 0xffa850, emissiveIntensity: 0 }), 'metal', { k: 0.35 }); // dusty glass
export const glowMat = new THREE.MeshBasicMaterial({ color: 0x6ff0e6 });
const BOX = new THREE.BoxGeometry(1, 1, 1);
export function box(w, h, d, c, x, y, z, parent, m) {
  const o = new THREE.Mesh(BOX, typeof m === 'string' ? mat(c, m) : m || mat(c)); o.scale.set(w, h, d); o.position.set(x, y, z);
  o.castShadow = true; o.receiveShadow = true; parent.add(o); return o;
}
export function signTex(text, bg = '#3b2a1a', fg = '#f1e4c4') {
  const c = document.createElement('canvas'); c.width = 512; c.height = 112;
  const x = c.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, 512, 112);
  x.strokeStyle = fg; x.lineWidth = 6; x.strokeRect(8, 8, 496, 96);
  x.fillStyle = fg; x.textAlign = 'center'; x.textBaseline = 'middle';
  let s = 64; do { x.font = `bold ${s}px Georgia, serif`; s -= 4; } while (x.measureText(text).width > 470);
  x.fillText(text, 256, 58);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
export function colLocal(g, lx, lz, lw, ld, h) {
  const c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
  const wx = g.position.x + lx * c + lz * s, wz = g.position.z - lx * s + lz * c;
  const swap = Math.abs(s) > 0.5, w = swap ? ld : lw, d = swap ? lw : ld;
  colliders.push({ x0: wx - w / 2, x1: wx + w / 2, z0: wz - d / 2, z1: wz + d / 2, y0: g.position.y - 2, y1: g.position.y + h });
}
export function toWorld(g, lx, ly, lz) { g.updateMatrixWorld(true); return g.localToWorld(new THREE.Vector3(lx, ly, lz)); }

// Every closed building is a walk-in shell: four walls with a doorway, a plank floor, furniture and a lamp. The roof
// lifts away while the player is inside so the camera can see the room; furniture is only drawn up close.
export const interiors = [];
const FURN = { wood: 0x5a4030, dark: 0x3a2a1e, cloth: 0x7a3a2a, linen: 0xcfc4ae };
function furnish(o, inner, w, d, h) {
  const t = 0.25, iw = w - 2 * t, id = d - 2 * t, bz = -d / 2 + t, kind = o.id || (o.sign ? 'shop' : 'home');
  const table = (x, z) => { box(1.4, 0.08, 0.9, FURN.wood, x, 0.98, z, inner); for (const a of [-1, 1]) for (const b of [-1, 1]) box(0.08, 0.76, 0.08, FURN.dark, x + a * 0.6, 0.58, z + b * 0.36, inner); for (const a of [-1, 1]) box(0.42, 0.06, 0.42, FURN.wood, x + a * 1.05, 0.68, z, inner); };
  const shelf = (x, z, wd) => { box(wd, 2.2, 0.4, FURN.dark, x, 1.3, z, inner); for (let i = 0; i < 3; i++) for (let j = 0; j < Math.floor(wd / 0.5); j++) box(0.3, 0.32, 0.26, [0x8a6a3a, 0x6a7a4a, 0x9a4a3a, 0x7a6a5a][(i + j) % 4], x - wd / 2 + 0.35 + j * 0.5, 0.75 + i * 0.66, z + 0.04, inner); };
  // details every room shares: a rug, framed pictures, a corner of barrels and crates
  box(iw * 0.42, 0.02, id * 0.32, [0x7a3a2a, 0x3a4a6a, 0x5a4a2a][(w * 7 + d) % 3], 0, 0.27, id * 0.12, inner, 'cloth');
  for (const s of [-1, 1]) { box(0.7, 0.55, 0.04, 0x3a2a1a, s * iw * 0.28, 2.1, bz + 0.03, inner); box(0.56, 0.42, 0.02, [0x8a7a5a, 0x5a6a6a][(s + 1) / 2], s * iw * 0.28, 2.1, bz + 0.06, inner, 'cloth'); }
  { const cx = -iw / 2 + 0.5, cz = id / 2 - 0.9; const b = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.9, 10), mat(0x6a4a2a, 'plank')); b.position.set(cx, 0.72, cz); inner.add(b); box(0.6, 0.55, 0.6, 0x7a5a3a, cx + 0.05, 0.55, cz - 0.75, inner, 'plank'); }
  if (kind === 'church') {
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { box(0.06, 0.25, 0.06, 0xf0e6c8, s * 0.5 + i * 0.05 * s, 1.5, bz + 1.4, inner); }
    for (let r = 0; r < 5; r++) for (const s of [-1, 1]) { const z = bz + 4 + r * 1.7; box(iw * 0.36, 0.08, 0.5, FURN.wood, s * iw * 0.24, 0.7, z, inner); box(iw * 0.36, 0.7, 0.08, FURN.wood, s * iw * 0.24, 0.95, z - 0.25, inner); }
    box(1.6, 1.1, 0.8, FURN.linen, 0, 0.8, bz + 1.4, inner); box(0.08, 1.2, 0.08, 0xc9a550, 0, 1.9, bz + 1.4, inner); box(0.6, 0.08, 0.08, 0xc9a550, 0, 2.2, bz + 1.4, inner);
    return;
  }
  if (kind === 'saloon') {
    box(iw * 0.7, 1.15, 0.7, FURN.dark, -iw * 0.1, 0.8, bz + 1.6, inner); box(iw * 0.7 + 0.2, 0.08, 0.85, FURN.wood, -iw * 0.1, 1.42, bz + 1.6, inner);
    shelf(-iw * 0.1, bz + 0.3, iw * 0.6); colLocal(inner.parent, -iw * 0.1, bz + 1.6, iw * 0.7, 0.7, 1.2);
    table(-iw * 0.25, 1); table(iw * 0.25, 1.6); table(iw * 0.3, -1.2); box(1.6, 1.2, 0.5, 0x1e1612, iw / 2 - 1.2, 0.85, bz + 0.5, inner); // piano
    for (let i = 0; i < 5; i++) { const x = -iw * 0.1 - iw * 0.3 + i * iw * 0.15; box(0.38, 0.06, 0.38, FURN.cloth, x, 0.95, bz + 2.45, inner); box(0.06, 0.68, 0.06, FURN.dark, x, 0.6, bz + 2.45, inner); } // bar stools
    for (let i = 0; i < 9; i++) { const g = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.28, 6), mat([0x3a5a2a, 0x6a3a1a, 0x2a2a3a][i % 3], 'metal')); g.position.set(-iw * 0.35 + i * 0.32, 1.6, bz + 1.6); inner.add(g); } // bottles on the bar
    // the tailor & barber's corner: a tall mirror, a barber's chair and a rack of hats
    box(0.06, 1.9, 1.0, 0x3a2a1a, iw / 2 - 0.06, 1.3, id / 2 - 1.6, inner); box(0.03, 1.7, 0.84, 0xb8c4c8, iw / 2 - 0.1, 1.3, id / 2 - 1.6, inner, 'metal');
    box(0.7, 0.12, 0.7, 0x7a1e1a, iw / 2 - 1.1, 0.72, id / 2 - 1.6, inner, 'cloth'); box(0.12, 0.8, 0.7, 0x7a1e1a, iw / 2 - 0.8, 1.15, id / 2 - 1.6, inner, 'cloth'); box(0.2, 0.5, 0.2, 0x8a8a8a, iw / 2 - 1.1, 0.4, id / 2 - 1.6, inner, 'metal');
    box(0.06, 1.8, 0.06, FURN.dark, iw / 2 - 0.5, 1.15, id / 2 - 0.6, inner); for (const [k, c] of [[0, 0x1e1a17], [1, 0xcdbf9e], [2, 0x5e2420]]) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.04, 12), mat(c)); h.position.set(iw / 2 - 0.5 + (k - 1) * 0.22, 1.5 + k * 0.18, id / 2 - 0.6); inner.add(h); }
    return;
  }
  if (kind === 'home' || /^house/.test(kind) || kind === 'hotel') {
    box(1.1, 0.4, 2.1, FURN.dark, -iw / 2 + 0.75, 0.55, bz + 1.3, inner); box(1, 0.16, 1.9, FURN.linen, -iw / 2 + 0.75, 0.82, bz + 1.35, inner); box(1, 0.12, 0.5, FURN.cloth, -iw / 2 + 0.75, 0.9, bz + 2.1, inner);
    table(iw * 0.15, id * 0.05); box(0.9, 1.1, 0.6, 0x2a2420, iw / 2 - 0.6, 0.75, bz + 0.5, inner); // stove
    return;
  }
  // shops, offices and the sheriff: a counter across the room, shelves behind it, a table out front
  box(iw * 0.6, 1.05, 0.6, FURN.dark, 0, 0.75, bz + 1.7, inner); box(iw * 0.6 + 0.2, 0.08, 0.75, FURN.wood, 0, 1.32, bz + 1.7, inner);
  colLocal(inner.parent, 0, bz + 1.7, iw * 0.6, 0.6, 1.2);
  shelf(0, bz + 0.3, iw * 0.8);
  if (kind === 'store') { for (let i = 0; i < 4; i++) box(0.5, 0.7, 0.4, 0xc8b48a, iw / 2 - 0.5, 0.6, -id * 0.1 + i * 0.6, inner, 'cloth'); for (let i = 0; i < 3; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.85, 10), mat(0x6a4a2a, 'plank')); b.position.set(-iw / 2 + 0.5, 0.7, -id * 0.15 + i * 0.75); inner.add(b); } }
  if (kind === 'doctor') { box(0.9, 0.5, 2, 0xd8d4c8, iw / 2 - 0.7, 0.55, id * 0.15, inner, 'cloth'); box(0.6, 1.6, 0.4, 0xe0e0d8, -iw / 2 + 0.5, 1.05, id * 0.05, inner); for (let i = 0; i < 4; i++) box(0.08, 0.2, 0.08, [0x6a8a5a, 0x8a3a2a][i % 2], -iw / 2 + 0.45, 1.95, id * 0.05 - 0.15 + i * 0.1, inner, 'metal'); }
  if (kind === 'farrier') { box(0.5, 0.5, 0.3, 0x2a2a2c, iw * 0.2, 0.85, id * 0.1, inner, 'metal'); box(0.3, 0.6, 0.3, 0x4a3a2a, iw * 0.2, 0.55, id * 0.1, inner); box(1.4, 0.9, 1, 0x3a3634, -iw / 2 + 1, 0.7, id * 0.1, inner, 'rock'); }
  if (kind === 'hotel') { box(0.05, 0.9, 1.4, 0x3a2a1a, iw / 2 - 0.05, 1.8, 0, inner); for (let i = 0; i < 8; i++) box(0.04, 0.08, 0.04, 0xc9a550, iw / 2 - 0.1, 1.55 + (i % 2) * 0.3, -0.5 + (i >> 1) * 0.3, inner, 'metal'); }
  if (kind === 'sheriff') {
    for (const [i, t] of ['WANTED', 'REWARD', 'WANTED'].entries()) { const pm = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.7), new THREE.MeshLambertMaterial({ map: signTex(t, '#d8c8a0', '#3a2a1a') })); pm.position.set(-iw / 2 + 0.03, 1.7, -0.8 + i * 0.7); pm.rotation.y = Math.PI / 2; inner.add(pm); }
    box(1.5, 0.08, 0.8, FURN.wood, -iw * 0.15, 0.98, id * 0.2, inner); box(1.4, 0.7, 0.05, FURN.dark, -iw * 0.15, 0.6, id * 0.2 - 0.35, inner); // desk
    box(2.4, 2.4, 0.08, 0x2a2a2c, iw / 2 - 1.3, 1.45, id * 0.1, inner, 'metal'); for (let i = 0; i < 6; i++) box(0.05, 2.4, 0.05, 0x2a2a2c, iw / 2 - 2.4 + i * 0.4, 1.45, id * 0.1 + 1.2, inner, 'metal'); }
  else table(-iw * 0.2, id * 0.15);
}
export function building(scene, o) {
  const { x, z, yaw = 0, w = 8, d = 8, h = 4, wall = 0x8b6b4a, roof = 0x4a3b30, sign, porch = true, open } = o;
  const g = new THREE.Group(); g.position.set(x, heightAt(x, z), z); g.rotation.y = yaw; scene.add(g);
  box(w + 0.4, 0.8, d + 0.4, 0x51473e, 0, -0.2, 0, g, 'rock');
  const roofs = [], t = 0.25, dw = 1.8, dh = 2.7;
  if (open) {
    box(w, h, t, wall, 0, h / 2, -d / 2, g, 'plank'); box(t, h, d, wall, -w / 2, h / 2, 0, g, 'plank'); box(t, h, d, wall, w / 2, h / 2, 0, g, 'plank');
    colLocal(g, 0, -d / 2, w, 0.4, h); colLocal(g, -w / 2, 0, 0.4, d, h); colLocal(g, w / 2, 0, 0.4, d, h);
  } else {
    // shell: back and side walls, a front wall (or the false front) with a doorway
    box(w, h, t, wall, 0, h / 2, -d / 2 + t / 2, g, 'plank'); colLocal(g, 0, -d / 2 + t / 2, w, 0.4, h + 3);
    for (const s of [-1, 1]) { box(t, h, d, wall, s * (w / 2 - t / 2), h / 2, 0, g, 'plank'); colLocal(g, s * (w / 2 - t / 2), 0, 0.4, d, h + 3); }
    const fh = sign ? h + 2.4 : h, fzc = sign ? d / 2 + 0.15 : d / 2 - t / 2, ft = sign ? 0.3 : t, pw = (w - dw) / 2;
    for (const s of [-1, 1]) { box(pw, fh, ft, wall, s * (dw / 2 + pw / 2), fh / 2, fzc, g, 'plank'); colLocal(g, s * (dw / 2 + pw / 2), fzc, pw, 0.45, h + 3); }
    box(dw, fh - dh, ft, wall, 0, dh + (fh - dh) / 2, fzc, g, 'plank');
    box(w - 0.5, 0.06, d - 0.5, 0x6b5440, 0, 0.23, 0, g, 'plank'); // floor
  }
  const a = 0.52, hd = d / 2 + 0.45, L = hd / Math.cos(a), eave = h - 0.45 * Math.tan(a), ridge = h + (d / 2) * Math.tan(a);
  for (const s of [1, -1]) { const r = box(w + 0.8, 0.14, L, roof, 0, (eave + ridge) / 2, (s * hd) / 2, g, 'shingle'); r.rotation.x = s * a; roofs.push(r); }
  const gp = []; for (const s of [-1, 1]) gp.push(s * w / 2, h, -d / 2, s * w / 2, h, d / 2, s * w / 2, ridge - 0.05, 0);
  const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(gp, 3)); gg.computeVertexNormals();
  const gm = new THREE.Mesh(gg, triplanar(new THREE.MeshLambertMaterial({ color: wall, side: THREE.DoubleSide }), 'plank')); gm.castShadow = true; g.add(gm); roofs.push(gm);
  let fz = d / 2 + 0.05;
  if (sign) {
    fz = d / 2 + 0.33;
    const sm = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.82, w * 0.82 * 0.22), new THREE.MeshLambertMaterial({ map: signTex(sign) }));
    sm.position.set(0, h + 1.2, fz); g.add(sm);
  }
  if (!open) {
    const hinge = grp0(g, -dw / 2 + 0.05, 0, fz - 0.2); hinge.rotation.y = -1.9; box(dw - 0.15, dh - 0.1, 0.08, 0x33241a, (dw - 0.15) / 2, (dh - 0.1) / 2 + 0.25, 0, hinge);
    if (w > 6) for (const s of [-1, 1]) box(1.1, 1.1, 0.08, 0, s * w * 0.3, 1.7, fz, g, windowMat);
    for (const s of [-1, 1]) box(0.08, 1, 1, 0, s * (w / 2 + 0.04), 1.7, 0, g, windowMat);
    const inner = new THREE.Group(); g.add(inner); inner.visible = false; furnish(o, inner, w, d, h);
    const lamp = vlight(0xffb070, 0, Math.max(w, d) + 4, 1.3); lamp.position.set(0, h - 0.6, 0); g.add(lamp);
    box(0.3, 0.35, 0.3, 0, 0, h - 0.75, 0, inner, windowMat);
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const I = { g, roofs, inner, lamp, c, s, hw: w / 2, hd: d / 2, x, z, inside: false };
    interiors.push(I);
    // floor and porch are walkable ground a step above the dirt
    const fy = g.position.y + 0.26, py = g.position.y + 0.35, pz1 = porch ? fz + 2.4 : fz;
    const loc = (px, pz) => { const dx = px - x, dz = pz - z; return [c * dx - s * dz, s * dx + c * dz]; };
    const R = Math.hypot(w / 2 + 0.3, Math.max(d / 2, pz1)) + 0.5;
    overlays.push({ x0: x - R, x1: x + R, z0: z - R, z1: z + R, at: (px, pz) => {
      const [lx, lz] = loc(px, pz);
      if (Math.abs(lx) < w / 2 - 0.1 && Math.abs(lz) < d / 2 - 0.1) return fy;
      if (porch && Math.abs(lx) < w / 2 && lz > d / 2 - 0.1 && lz < pz1) return py;
      return -Infinity;
    } });
  }
  if (porch && !open) {
    box(w, 0.2, 2.4, 0x6b5440, 0, 0.25, fz + 1.2, g, 'plank');
    for (const s of [-1, 1]) box(0.18, 2.8, 0.18, 0x4a3a2c, s * (w / 2 - 0.3), 1.6, fz + 2.2, g);
    const aw = box(w + 0.2, 0.1, 2.6, roof, 0, 2.95, fz + 1.2, g, 'shingle'); aw.rotation.x = 0.12;
  }
  g.userData.front = fz; return g;
}
const grp0 = (parent, x, y, z) => { const q = new THREE.Group(); q.position.set(x, y, z); parent.add(q); return q; };
// roofs lift away while the player stands inside; furniture and the room lamp only matter up close
let intTimer = 0;
function updateInteriors(dt, night) {
  const P = G.player; if (!P) return;
  intTimer -= dt; const scan = intTimer <= 0; if (scan) intTimer = 0.25;
  if (scan) G.indoors = interiors.some((I) => I.inside);
  for (const I of interiors) {
    const dx = P.pos.x - I.x, dz = P.pos.z - I.z;
    if (scan) {
      const near = dx * dx + dz * dz < 45 * 45; if (near !== I.inner.visible) I.inner.visible = near;
      const lx = I.c * dx - I.s * dz, lz = I.s * dx + I.c * dz;
      const inside = !P.mounted && Math.abs(lx) < I.hw - 0.2 && Math.abs(lz) < I.hd - 0.1 && P.pos.y < I.g.position.y + 3;
      if (inside !== I.inside) { I.inside = inside; for (const r of I.roofs) r.visible = !inside; }
    }
    I.lamp.intensity = I.inner.visible ? (I.inside ? 1.6 + night * 2.4 : night * 2.6) : 0;
  }
}
// fences, ties etc. are gathered into instanced meshes
export const inst = { post: [], rail: [], tie: [] };
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Euler();
export function pushInst(list, x, y, z, sx, sy, sz, ry = 0) { _q.setFromEuler(_e.set(0, ry, 0)); list.push(new THREE.Matrix4().compose(_p.set(x, y, z), _q.clone(), _s.set(sx, sy, sz).clone())); }
export function fence(pts, gaps = []) {
  for (let i = 0; i < pts.length - 1; i++) {
    if (gaps.includes(i)) continue;
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], len = Math.hypot(bx - ax, bz - az), n = Math.ceil(len / 3), ry = Math.atan2(bx - ax, bz - az);
    for (let k = 0; k <= n; k++) { const x = lerp(ax, bx, k / n), z = lerp(az, bz, k / n); pushInst(inst.post, x, heightAt(x, z) + 0.6, z, 0.16, 1.3, 0.16); }
    for (let k = 0; k < n; k++) {
      const x = lerp(ax, bx, (k + 0.5) / n), z = lerp(az, bz, (k + 0.5) / n), y = heightAt(x, z);
      for (const ry2 of [0.55, 1.05]) pushInst(inst.rail, x, y + ry2, z, 0.08, 0.12, len / n + 0.1, ry);
    }
  }
}
export const fires = [];
let waterTex = null;
export let waterMesh = null;
export const SCN = {}; // instanced vegetation/rocks handed to scenery.js for model swaps
export function campfire(scene, x, z, light = true) {
  const y = heightAt(x, z), g = new THREE.Group(); g.position.set(x, y, z); scene.add(g);
  for (let i = 0; i < 4; i++) { const l = box(0.16, 0.16, 1.1, 0x3a2716, 0, 0.12, 0, g); l.rotation.y = (i * Math.PI) / 4; }
  const f = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 7), new THREE.MeshBasicMaterial({ color: 0xff8a2a, transparent: true, opacity: 0.9 }));
  const f2 = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.8, 6), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.9 })); f2.position.y = 0.5; g.add(f2);
  f.position.y = 0.6; g.add(f); f.userData.dyn = true;
  let pl = null; if (light) { pl = vlight(0xff8840, 6, 22, 1.6); pl.position.y = 1.4; g.add(pl); }
  fires.push({ f, pl, x, z, g }); addObst(x, z, 0.8, 1);
  return g;
}
export function tent(scene, x, z, s = 1, c = 0xb9a98a) {
  const t = new THREE.Mesh(new THREE.ConeGeometry(2.2 * s, 2.6 * s, 4), mat(c));
  t.position.set(x, heightAt(x, z) + 1.3 * s, z); t.rotation.y = Math.PI / 4 + x; t.castShadow = true; scene.add(t); addObst(x, z, 1.7 * s, 3);
  return t;
}
export function prop(scene, kind, x, z, ry = 0) {
  const g = new THREE.Group(); g.position.set(x, heightAt(x, z), z); g.rotation.y = ry; scene.add(g);
  if (kind === 'crate') { box(1, 1, 1, 0x7a5a36, 0, 0.5, 0, g); addObst(x, z, 0.7, 1); }
  if (kind === 'barrel') { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 10), mat(0x5c3d22)); b.position.y = 0.55; b.castShadow = true; g.add(b); addObst(x, z, 0.5, 1.1); }
  if (kind === 'chest') { box(1.1, 0.55, 0.6, 0x4d3420, 0, 0.3, 0, g); box(1.15, 0.12, 0.65, 0x8a7a50, 0, 0.6, 0, g); }
  if (kind === 'terminal') { box(0.8, 1.3, 0.5, 0x3a3f44, 0, 0.65, 0, g); box(0.6, 0.4, 0.05, 0, 0, 1.05, 0.26, g, glowMat); }
  if (kind === 'wagon') {
    box(2, 0.3, 4, 0x6a4a2e, 0, 1, 0, g);
    for (const sx of [-1, 1]) for (const sz of [-1.3, 1.3]) { const w = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.07, 5, 12), mat(0x3a2a1a)); w.position.set(sx * 1.05, 0.55, sz); w.rotation.y = Math.PI / 2; g.add(w); }
    for (let i = 0; i < 7; i++) box(0.06, 1.6, 0.06, 0x2a2a2a, -0.9 + (i % 2) * 1.8, 1.95, -1.8 + Math.floor(i / 2) * 1.2, g);
    box(2, 0.08, 4, 0x2a2a2a, 0, 2.75, 0, g); addObst(x, z, 1.8, 3);
  }
  if (kind === 'lamp') { box(0.12, 3.2, 0.12, 0x2f2a25, 0, 1.6, 0, g); box(0.35, 0.45, 0.35, 0, 0, 3.2, 0, g, windowMat); addObst(x, z, 0.2, 3); const l = vlight(0xffb46a, 0, 30, 1); l.position.set(0, 3.1, 0); g.add(l); lamps.push(l); }
  if (kind === 'signpost') { box(0.14, 2.4, 0.14, 0x4a3a2c, 0, 1.2, 0, g); }
  return g;
}
export function signpost(scene, x, z, texts) {
  const g = prop(scene, 'signpost', x, z);
  texts.forEach(([t, ang], i) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.36), new THREE.MeshLambertMaterial({ map: signTex(t), side: THREE.DoubleSide }));
    m.position.set(Math.sin(ang) * 0.8, 2.1 - i * 0.42, Math.cos(ang) * 0.8); m.rotation.y = ang + Math.PI / 2; g.add(m);
  });
}

// ---------- build everything ----------
export const PROPS = {}; // interactable anchor points
export function buildWorld(scene, quality) {
  shotScene = scene;
  // heightmap + terrain mesh
  const V = N + 1, pos = new Float32Array(V * V * 3), col = new Float32Array(V * V * 3), c = new THREE.Color();
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) { const x = -HALF + i * CELL, z = -HALF + j * CELL; HM[j * V + i] = rawHeight(x, z); }
  const grass = new THREE.Color(0x5f7c3a), dry = new THREE.Color(0x9b8d55), red = new THREE.Color(0xa8653e), rock = new THREE.Color(0x6f675a), snow = new THREE.Color(0xe9eef0), dirt = new THREE.Color(0x8c7454), mud = new THREE.Color(0x5e5240);
  for (let j = 0; j < V; j++) for (let i = 0; i < V; i++) {
    const k = j * V + i, x = -HALF + i * CELL, z = -HALF + j * CELL, h = HM[k];
    pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z;
    const sl = slopeAt(x, z), n = fbm(x * 0.02, z * 0.02, 2);
    c.copy(grass).lerp(dry, clamp(0.35 + n * 0.8 + (x > 120 && z < -60 ? 0.35 : 0), 0, 1));
    if (x > 150 && z < -120) c.lerp(red, smoothstep(150, 260, x) * 0.7);
    if (canyonDist(x, z) < 46) c.lerp(red, 0.75);
    c.lerp(rock, smoothstep(0.45, 0.8, sl));
    c.lerp(snow, smoothstep(85, 110, h + n * 10));
    if (z > 370 && x < 110) c.lerp(snow, smoothstep(370, 425, z + n * 18) * (1 - smoothstep(40, 110, x)) * 0.9); // the frozen north
    { const td = Math.hypot(x + 36, z - 392); if (td < 95) c.lerp(snow, 0.9 * (1 - smoothstep(55, 95, td + n * 12))); }
    if (Math.hypot(x + 300, z + 458) < 70) c.lerp(dirt, 0.35 * (1 - smoothstep(40, 70, Math.hypot(x + 300, z + 458)))); // Saint Creek streets
    const rd = roadDist(x, z); c.lerp(dirt, 1 - smoothstep(2.5, 6, rd));
    if (h < 1.5) c.lerp(mud, smoothstep(1.5, -1, h));
    col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
  }
  const idx = new Uint32Array(N * N * 6); let p = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const a = j * V + i, b = (j + 1) * V + i, d = j * V + i + 1, e = (j + 1) * V + i + 1;
    idx[p++] = a; idx[p++] = b; idx[p++] = d; idx[p++] = d; idx[p++] = b; idx[p++] = e;
  }
  const tg = new THREE.BufferGeometry();
  tg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); tg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  tg.setIndex(new THREE.BufferAttribute(idx, 1)); tg.computeVertexNormals();
  // drawn as a grid of chunks sharing the same vertex buffers, so the GPU skips the ground behind and beside the camera
  const tmat = triplanar(new THREE.MeshLambertMaterial({ vertexColors: true }), 'ground', { macro: true });
  const CH = 10, cs = N / CH, terrain = new THREE.Group(); terrain.userData.noCull = true; terrain.userData.noShot = true; // heightAt covers the ground
  scene.add(terrain);
  for (let cj = 0; cj < CH; cj++) for (let ci = 0; ci < CH; ci++) {
    const ci0 = new Uint32Array(cs * cs * 6); let q = 0, lo = 1e9, hi = -1e9;
    for (let j = cj * cs; j < (cj + 1) * cs; j++) for (let i = ci * cs; i < (ci + 1) * cs; i++) { const o = (j * N + i) * 6; for (let k = 0; k < 6; k++) ci0[q++] = idx[o + k]; }
    for (let j = cj * cs; j <= (cj + 1) * cs; j++) for (let i = ci * cs; i <= (ci + 1) * cs; i++) { const h = HM[j * V + i]; if (h < lo) lo = h; if (h > hi) hi = h; }
    const cg = new THREE.BufferGeometry();
    for (const a of ['position', 'normal', 'color']) cg.setAttribute(a, tg.getAttribute(a));
    cg.setIndex(new THREE.BufferAttribute(ci0, 1));
    const x0 = -HALF + ci * cs * CELL, z0 = -HALF + cj * cs * CELL, w = cs * CELL;
    cg.boundingBox = new THREE.Box3(new THREE.Vector3(x0, lo, z0), new THREE.Vector3(x0 + w, hi, z0 + w));
    cg.boundingSphere = cg.boundingBox.getBoundingSphere(new THREE.Sphere());
    const cm = new THREE.Mesh(cg, tmat); cm.receiveShadow = true; cm.userData.noCull = true; terrain.add(cm);
  }
  const wn = waterNormals(); wn.repeat.set(180, 180); waterTex = wn;
  const water = new THREE.Mesh(new THREE.PlaneGeometry(SIZE * 2, SIZE * 2), new THREE.MeshPhongMaterial({ color: 0x2f6170, transparent: true, opacity: 0.84, shininess: 120, specular: 0x9ab8c8, normalMap: wn, normalScale: new THREE.Vector2(0.45, 0.45) }));
  water.rotation.x = -Math.PI / 2; water.position.y = WATER_Y; water.userData.noShot = true; scene.add(water); waterMesh = water;

  const R = rng(1234), near = (x, z, pad) => Object.values(LOC).some((l) => l.r > 0 && Math.hypot(x - l.x, z - l.z) < l.r + pad);
  // trees
  const trees = [];
  for (let i = 0; i < 40000 && trees.length < (quality === 'low' ? 2600 : 5200); i++) { // dense woods where the forest noise says so, open prairie elsewhere
    const x = (R() * 2 - 1) * 560, z = (R() * 2 - 1) * 560, f = fbm(x * 0.006 + 50, z * 0.006, 3);
    if (f < -0.02 && R() > 0.03) continue;
    if (f < 0.12 && R() < 0.35) continue; // forest edges thin out; the forest heart stays thick
    if (roadDist(x, z) < 9 || riverDist(x, z) < 26 || near(x, z, 14) || canyonDist(x, z) < 22 || gullyDist(x, z) < 14) continue;
    const h = heightAt(x, z); if (h > 118 || slopeAt(x, z) > 0.9) continue;
    trees.push({ x, z, h, s: 0.8 + R() * 0.7, pine: h > 40 || f > 0.22 || R() < 0.3, t: R() });
  }
  const pines = trees.filter((t) => t.pine), broads = trees.filter((t) => !t.pine);
  const mk = (geo, color, list, fn, kind) => {
    const m = new THREE.InstancedMesh(geo, mat(color, kind), list.length); m.castShadow = true; m.receiveShadow = true;
    const cc = new THREE.Color();
    const frost = new THREE.Color(0xe8eef2);
    list.forEach((t, i) => { fn(t); m.setMatrixAt(i, _m.compose(_p, _q.identity(), _s)); cc.set(color).offsetHSL((t.t - 0.5) * 0.04, 0, (t.t - 0.5) * 0.12); if (kind === 'leaf' && ((t.z > 385 && t.x < 100) || Math.hypot(t.x + 36, t.z - 392) < 90)) cc.lerp(frost, 0.5); m.setColorAt(i, cc); });
    scene.add(m); return m;
  };
  SCN.pines = pines; SCN.broads = broads; SCN.pineM = []; SCN.broadM = [];
  SCN.pineM.push(mk(new THREE.CylinderGeometry(0.16, 0.28, 1, 6), 0x4a3524, pines, (t) => { _p.set(t.x, t.h + t.s * 1.2, t.z); _s.set(t.s, t.s * 2.4, t.s); }, 'bark'));
  SCN.pineM.push(mk(new THREE.ConeGeometry(1.7, 5.5, 7), 0x2f4a2c, pines, (t) => { _p.set(t.x, t.h + t.s * 4.6, t.z); _s.set(t.s, t.s * (1 + t.t * 0.4), t.s); }, 'leaf'));
  SCN.broadM.push(mk(new THREE.CylinderGeometry(0.2, 0.32, 1, 6), 0x55402c, broads, (t) => { _p.set(t.x, t.h + t.s * 1.6, t.z); _s.set(t.s, t.s * 3.2, t.s); }, 'bark'));
  SCN.broadM.push(mk(new THREE.IcosahedronGeometry(2.3, 1), 0x4f6a2e, broads, (t) => { _p.set(t.x, t.h + t.s * 4.4, t.z); _s.set(t.s * 1.1, t.s * 0.9, t.s * 1.1); }, 'leaf'));
  for (const t of trees) addObst(t.x, t.z, 0.35 * t.s + 0.1, 6 * t.s);
  // rocks (gulch gets a ring of boulders with a west-facing mouth)
  const rocks = [];
  for (let i = 0; i < 320; i++) {
    const x = (R() * 2 - 1) * 540, z = (R() * 2 - 1) * 540;
    if (roadDist(x, z) < 6 || near(x, z, 6) || riverDist(x, z) < 14 || canyonDist(x, z) < 12) continue;
    rocks.push({ x, z, s: 0.5 + R() * R() * 3.5 });
  }
  const gl = LOC.gulch;
  for (let i = 0; i < 40; i++) {
    const a = (i / 40) * Math.PI * 2; if (Math.abs(((a - 2.1 + Math.PI * 3) % (Math.PI * 2)) - Math.PI) < 0.5) continue;
    const r = 46 + R() * 10; rocks.push({ x: gl.x + Math.cos(a) * r, z: gl.z + Math.sin(a) * r, s: 3 + R() * 4 });
  }
  const rm = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), mat(0x7a6e60, 'rock'), rocks.length); rm.castShadow = rm.receiveShadow = true;
  const cc = new THREE.Color();
  rocks.forEach((r, i) => {
    _p.set(r.x, heightAt(r.x, r.z) + r.s * 0.3, r.z); _q.setFromEuler(_e.set(R(), R() * 6, R())); _s.set(r.s, r.s * 0.75, r.s * 1.1);
    rm.setMatrixAt(i, _m.compose(_p, _q, _s)); rm.setColorAt(i, cc.set(r.x > 150 && r.z < -100 ? 0x9a5c3c : 0x7a6e60).offsetHSL(0, 0, (R() - 0.5) * 0.1));
    if (r.s > 1) addObst(r.x, r.z, r.s * 0.9, r.s * 1.4);
  });
  scene.add(rm);
  // grass tufts
  const tufts = []; for (let i = 0; i < (quality === 'low' ? 2500 : 7000); i++) {
    const x = (R() * 2 - 1) * 520, z = (R() * 2 - 1) * 520, h = heightAt(x, z);
    if (h < 0.5 || h > 70 || roadDist(x, z) < 4) continue; tufts.push({ x, z, h, t: R() });
  }
  const gm = new THREE.InstancedMesh(new THREE.ConeGeometry(0.28, 0.8, 3), mat(0x6f8a3c), tufts.length);
  tufts.forEach((t, i) => { _p.set(t.x, t.h + 0.3, t.z); _q.setFromEuler(_e.set(0, t.t * 6, 0)); _s.set(1, 0.6 + t.t, 1); gm.setMatrixAt(i, _m.compose(_p, _q, _s)); gm.setColorAt(i, cc.set(t.x > 120 && t.z < -60 ? 0xa49a60 : 0x6f8a3c).offsetHSL(0, 0, (t.t - 0.5) * 0.15)); });
  scene.add(gm);

  // ---- Blackwood village ----
  const V_ = [
    { x: -40, z: 16, yaw: Math.PI, w: 9, d: 8, h: 4, wall: 0x8b6b4a, sign: 'SHERIFF', id: 'sheriff' },
    { x: -14, z: 16, yaw: Math.PI, w: 10, d: 9, h: 4.5, wall: 0x9c7b52, sign: 'GENERAL STORE', id: 'store' },
    { x: 42, z: 17, yaw: Math.PI, w: 14, d: 11, h: 6, wall: 0x7a4a32, sign: 'RED LANTERN SALOON', id: 'saloon' },
    { x: -45, z: -16, yaw: 0, w: 8, d: 8, h: 4, wall: 0xa08868, sign: 'DOCTOR', id: 'doctor' },
    { x: 5, z: -17, yaw: 0, w: 12, d: 10, h: 7, wall: 0x6d5a48, sign: 'BLACKWOOD HOTEL', id: 'hotel' },
    { x: 34, z: -16, yaw: 0, w: 9, d: 8, h: 4, wall: 0x84725d, sign: 'FARRIER', id: 'farrier' },
    { x: -32, z: 42, yaw: Math.PI, w: 7, d: 7, h: 3.5, wall: 0x9a8a70, id: 'house1' },
    { x: 4, z: 46, yaw: Math.PI, w: 7, d: 7, h: 3.5, wall: 0x7d6650, id: 'house2' },
    { x: -62, z: -42, yaw: 0, w: 7, d: 7, h: 3.5, wall: 0x8f7b62, id: 'house3' },
    { x: 26, z: -44, yaw: 0, w: 7, d: 7, h: 3.5, wall: 0x6e604e, id: 'house4' },
    { x: -14, z: 70, yaw: Math.PI, w: 8, d: 14, h: 6, wall: 0xd8d0c0, roof: 0x3a3a40, id: 'church', porch: false },
  ];
  const B = {};
  for (const b of V_) B[b.id] = building(scene, b);
  const ch = B.church; box(2.4, 6, 2.4, 0xd8d0c0, 0, 9, 5, ch); const sp = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4, 4), mat(0x3a3a40)); sp.position.set(0, 14, 5); sp.rotation.y = Math.PI / 4; ch.add(sp);
  const wt = new THREE.Group(); wt.position.set(66, heightAt(66, 30), 30); scene.add(wt);
  for (const [a, b2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.3, 8, 0.3, 0x4a3a2c, a * 1.6, 4, b2 * 1.6, wt);
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 3.4, 14), mat(0x6a4e34)); tank.position.y = 9.6; tank.castShadow = true; wt.add(tank); addObst(66, 30, 2.6, 12);
  for (const x of [-48, -24, 0, 24, 48]) { prop(scene, 'lamp', x, 7.5); prop(scene, 'lamp', x + 12, -7.5); }
  const hl = vlight(0xffa860, 0, 30, 1.5); hl.position.set(42, heightAt(42, 6) + 3, 6); scene.add(hl); G.saloonLight = hl;
  for (const x of [32, 52]) { const r = new THREE.Group(); r.position.set(x, heightAt(x, 7), 6.5); scene.add(r); box(3, 0.12, 0.12, 0x4a3a2c, 0, 1, 0, r); box(0.12, 1, 0.12, 0x4a3a2c, -1.4, 0.5, 0, r); box(0.12, 1, 0.12, 0x4a3a2c, 1.4, 0.5, 0, r); }
  signpost(scene, -60, 6, [['Carter Ranch', -2.3], ['Mercer Ranch', Math.PI / 2 + 0.2]]);
  signpost(scene, 60, -6, [['Redrock Gulch', 0.8], ['Old Pine Station', -0.6]]);
  PROPS.store = toWorld(B.store, 0, 0, B.store.userData.front + 1.6);
  PROPS.doctor = toWorld(B.doctor, 0, 0, B.doctor.userData.front + 1.6);
  PROPS.villageRail = new THREE.Vector3(-2, heightAt(-2, -6), -6);
  PROPS.homes = [B.house1, B.house2, B.house3, B.house4, B.hotel].map((h) => toWorld(h, 0, 0, h.userData.front + 1.5));
  PROPS.saloon = toWorld(B.saloon, 0, 0, B.saloon.userData.front + 3);
  PROPS.sheriff = toWorld(B.sheriff, 0, 0, B.sheriff.userData.front + 2.6);
  { const iw = 14 - 0.5, bz = -11 / 2 + 0.25, id = 11 - 0.5; // inside the Red Lantern (w 14, d 11)
    PROPS.saloonBar = toWorld(B.saloon, -iw * 0.1, 0, bz + 2.8); PROPS.saloonKeep = toWorld(B.saloon, -iw * 0.1, 0, bz + 0.95);
    PROPS.saloonMeal = toWorld(B.saloon, -iw * 0.25, 0, 1.9); PROPS.tailor = toWorld(B.saloon, iw / 2 - 1.6, 0, id / 2 - 2.6); PROPS.tailorStand = toWorld(B.saloon, iw / 2 - 2.4, 0, id / 2 - 0.9);
    for (const k of ['saloonBar', 'saloonKeep', 'saloonMeal', 'tailor', 'tailorStand']) PROPS[k].y = heightAt(PROPS[k].x, PROPS[k].z); }

  // ---- Carter Ranch (seized) ----
  const rc = LOC.ranch;
  const rh = building(scene, { x: rc.x + 16, z: rc.z + 10, yaw: -Math.PI / 2, w: 11, d: 8, h: 4, wall: 0x7c5b3e });
  const barn = building(scene, { x: rc.x - 10, z: rc.z - 16, yaw: 0, w: 12, d: 10, h: 6, wall: 0x7a2f24, roof: 0x3a2a22, open: true });
  PROPS.footlocker = toWorld(barn, 2.5, 0, -3.2); prop(scene, 'chest', PROPS.footlocker.x, PROPS.footlocker.z);
  prop(scene, 'crate', rc.x - 14, rc.z - 18); prop(scene, 'barrel', rc.x - 6, rc.z - 19);
  fence([[rc.x - 32, rc.z - 32], [rc.x + 32, rc.z - 32], [rc.x + 32, rc.z + 32], [rc.x - 32, rc.z + 32], [rc.x - 32, rc.z + 2], [rc.x - 32, rc.z - 12], [rc.x - 32, rc.z - 32]], [4]);
  const bs = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), new THREE.MeshLambertMaterial({ map: signTex('BLACKWELL INDUSTRIES — NO TRESPASS', '#1d2328', '#d9dde0'), side: THREE.DoubleSide }));
  bs.position.set(rc.x - 33, heightAt(rc.x - 33, rc.z - 14) + 1.6, rc.z - 14); bs.rotation.y = Math.PI / 2; scene.add(bs);
  PROPS.ranchHouse = toWorld(rh, 0, 0, rh.userData.front + 1.5);

  // ---- Hale farm ----
  const hf = LOC.hale;
  const hh = building(scene, { x: hf.x - 10, z: hf.z, yaw: Math.PI / 2, w: 8, d: 7, h: 3.6, wall: 0x9a8064 });
  building(scene, { x: hf.x + 6, z: hf.z - 20, yaw: 0, w: 8, d: 7, h: 4.5, wall: 0x6e3a2a, open: true });
  PROPS.ruth = toWorld(hh, 0, 0, hh.userData.front + 1.4);
  const field = new THREE.Mesh(new THREE.PlaneGeometry(28, 18, 1, 1), mat(0x6b5236)); field.rotation.x = -Math.PI / 2; field.position.set(hf.x + 22, heightAt(hf.x + 22, hf.z + 4) + 0.06, hf.z + 4); scene.add(field);
  for (let i = 0; i < 8; i++) { const r = box(26, 0.25, 0.5, 0x58732f, hf.x + 22, heightAt(hf.x + 22, hf.z - 4 + i * 2.2) + 0.15, hf.z - 4 + i * 2.2, scene); r.castShadow = false; }
  fence([[hf.x + 7, hf.z - 6], [hf.x + 37, hf.z - 6], [hf.x + 37, hf.z + 14], [hf.x + 7, hf.z + 14]]);

  // ---- Mercer ranch ----
  const mr = LOC.mercer;
  const mh = building(scene, { x: mr.x - 14, z: mr.z + 14, yaw: Math.PI / 2, w: 9, d: 7, h: 3.8, wall: 0x8a7458 });
  building(scene, { x: mr.x - 14, z: mr.z - 12, yaw: Math.PI / 2, w: 10, d: 9, h: 5.5, wall: 0x7a3a2a, open: true });
  PROPS.abe = toWorld(mh, 0, 0, mh.userData.front + 1.4);
  PROPS.corral = new THREE.Vector3(mr.x + 12, 0, mr.z - 14);
  fence([[mr.x + 2, mr.z - 26], [mr.x + 24, mr.z - 26], [mr.x + 24, mr.z - 2], [mr.x + 2, mr.z - 2], [mr.x + 2, mr.z - 14]]);
  const fs = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.8), new THREE.MeshLambertMaterial({ map: signTex('FOR SALE — BLACKWELL IND.', '#1d2328', '#d9dde0'), side: THREE.DoubleSide }));
  fs.position.set(mr.x - 4, heightAt(mr.x - 4, mr.z + 4) + 1.4, mr.z + 4); fs.rotation.y = Math.PI / 2; fs.visible = false; scene.add(fs); G.mercerSaleSign = fs;

  // ---- Redrock Gulch camp ----
  campfire(scene, gl.x, gl.z);
  [[-9, 4], [6, 9], [-4, -10], [10, -3]].forEach(([dx, dz]) => tent(scene, gl.x + dx, gl.z + dz, 1, 0xa89474));
  tent(scene, gl.x + 14, gl.z - 14, 1.5, 0x8a5a44);
  PROPS.strongbox = new THREE.Vector3(gl.x + 10.5, 0, gl.z - 10.5); prop(scene, 'chest', PROPS.strongbox.x, PROPS.strongbox.z, 0.8);
  prop(scene, 'wagon', gl.x - 12, gl.z - 12, 0.4);
  for (const [dx, dz] of [[3, -16], [4, -17.2], [-16, 2], [-15, 3.5], [16, 4]]) prop(scene, R() < 0.5 ? 'crate' : 'barrel', gl.x + dx, gl.z + dz);

  // ---- Rustlers' Hollow ----
  const rs = LOC.rustlers; campfire(scene, rs.x, rs.z); tent(scene, rs.x - 7, rs.z + 5, 1, 0x7d7464); tent(scene, rs.x + 6, rs.z + 7, 1, 0x8a7c66);
  fence([[rs.x - 4, rs.z - 8], [rs.x + 12, rs.z - 8], [rs.x + 12, rs.z - 20], [rs.x - 4, rs.z - 20], [rs.x - 4, rs.z - 8]], [0]);
  PROPS.pen = new THREE.Vector3(rs.x + 4, 0, rs.z - 14);

  // ---- Old Pine Station ----
  const st = LOC.station;
  const sb = building(scene, { x: st.x + 4, z: st.z + 12, yaw: Math.PI, w: 12, d: 7, h: 4.2, wall: 0x6a5a48, sign: 'OLD PINE STATION', porch: false });
  box(40, 0.8, 5, 0x6b5a48, st.x, heightAt(st.x, st.z) + 0.2, st.z + 2, scene);
  const tw = new THREE.Group(); tw.position.set(st.x + 30, heightAt(st.x + 30, st.z + 10), st.z + 10); scene.add(tw);
  for (const [a, b2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) box(0.3, 7, 0.3, 0x4a3a2c, a * 1.4, 3.5, b2 * 1.4, tw);
  const tk = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.2, 3, 12), mat(0x5e4630)); tk.position.y = 8.5; tk.castShadow = true; tw.add(tk); addObst(tw.position.x, tw.position.z, 2.2, 10);
  PROPS.hollis = toWorld(sb, -3, 0, 6.2); PROPS.stationBoard = toWorld(sb, 3, 0, 5.4);
  for (let i = 0; i < 8; i++) { const x = st.x - 60 - i * 30, z = st.z - 2 + i * 6; prop(scene, 'signpost', x, z); }

  // ---- landmarks holding ORACLE archive records ----
  const rl = LOC.relay, tg2 = new THREE.Group(); tg2.position.set(rl.x, heightAt(rl.x, rl.z), rl.z); scene.add(tg2);
  for (const [a, b2] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const l = box(0.35, 30, 0.35, 0x55595e, a * 1.8, 15, b2 * 1.8, tg2); l.rotation.set(b2 * 0.06, 0, -a * 0.06); }
  for (let y = 4; y < 28; y += 4) { box(4 - y * 0.08, 0.15, 0.15, 0x55595e, 0, y, 1.8 - y * 0.04, tg2); box(4 - y * 0.08, 0.15, 0.15, 0x55595e, 0, y, -1.8 + y * 0.04, tg2); }
  const dish = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 6, 0, Math.PI * 2, 0, 0.9), mat(0x8a8f94)); dish.position.set(0, 28, 1.6); dish.rotation.x = 1.9; tg2.add(dish);
  const blink = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3030 })); blink.position.y = 30.5; tg2.add(blink); G.relayBlink = blink;
  addObst(rl.x, rl.z, 2.6, 30);
  PROPS.shard_relay = new THREE.Vector3(rl.x + 4, 0, rl.z + 3); prop(scene, 'terminal', PROPS.shard_relay.x, PROPS.shard_relay.z, -0.6);
  const dr = LOC.drone, dg = new THREE.Group(); dg.position.set(dr.x, heightAt(dr.x, dr.z), dr.z); dg.rotation.set(0.2, 0.7, 0.15); scene.add(dg);
  const fus = new THREE.Mesh(new THREE.CapsuleGeometry(1.4, 7, 6, 12), triplanar(new THREE.MeshStandardMaterial({ color: 0x4a5056, metalness: 0.6, roughness: 0.5 }), 'metal')); fus.rotation.z = Math.PI / 2; fus.position.y = 1; fus.castShadow = true; dg.add(fus);
  const wing = box(3, 0.2, 9, 0x3c4146, -0.5, 1.4, 0, dg); wing.rotation.x = 0.3;
  box(0.9, 0.4, 0.1, 0, 4.6, 1.2, 0, dg, new THREE.MeshBasicMaterial({ color: 0xff2a2a })).rotation.y = Math.PI / 2;
  const scorch = new THREE.Mesh(new THREE.CircleGeometry(9, 20), mat(0x2b2622)); scorch.rotation.x = -Math.PI / 2; scorch.position.set(dr.x, heightAt(dr.x, dr.z) + 0.08, dr.z); scene.add(scorch);
  addObst(dr.x, dr.z, 4, 3); PROPS.shard_drone = new THREE.Vector3(dr.x - 5, 0, dr.z + 4);
  const bk = LOC.bunker, bg = new THREE.Group(); bg.position.set(bk.x, heightAt(bk.x, bk.z), bk.z); scene.add(bg);
  box(9, 3, 7, 0x8b8b86, 0, 0.8, 0, bg); box(2.6, 0.3, 2.6, 0x4b4f52, 0, 2.45, 0, bg);
  for (const x of [-3, 3]) { const pp = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.6, 8), mat(0x6a6e70)); pp.position.set(x, 3.3, -2); bg.add(pp); }
  colliders.push({ x0: bk.x - 4.5, x1: bk.x + 4.5, z0: bk.z - 3.5, z1: bk.z + 3.5, y0: bg.position.y - 2, y1: bg.position.y + 2.3 });
  PROPS.shard_bunker = new THREE.Vector3(bk.x, 0, bk.z + 5.2); prop(scene, 'terminal', PROPS.shard_bunker.x, PROPS.shard_bunker.z);
  const bb = LOC.billboard, bbg = new THREE.Group(); bbg.position.set(bb.x, heightAt(bb.x, bb.z), bb.z); bbg.rotation.y = -Math.PI / 4; scene.add(bbg);
  for (const x of [-4, 4]) box(0.4, 7, 0.4, 0x4a3a2c, x, 3.5, 0, bbg);
  const bbm = new THREE.Mesh(new THREE.PlaneGeometry(11, 2.6), new THREE.MeshLambertMaterial({ map: signTex('BLACKWELL — BUILDING TOMORROW', '#20262b', '#e2e6e8'), side: THREE.DoubleSide }));
  bbm.position.set(0, 6, 0.25); bbg.add(bbm);
  const old = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.1), new THREE.MeshLambertMaterial({ map: signTex('ORACLE • WE KEEP YOU SAFE', '#5a6b70', '#c9d6d8') }));
  old.position.set(3.2, 4.2, 0.3); old.rotation.z = -0.12; bbg.add(old);
  PROPS.shard_billboard = toWorld(bbg, -2, 0, 2.2); prop(scene, 'crate', PROPS.shard_billboard.x, PROPS.shard_billboard.z);

  buildChapter2(scene, R);
  buildLate(scene, R);

  // instanced fences & rail ties
  const flush = (list, c, geo = BOX) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat(c, 'plank'), list.length); list.forEach((mm, i) => m.setMatrixAt(i, mm)); m.castShadow = true; scene.add(m); };
  flush(inst.post, 0x5a4532); flush(inst.rail, 0x6b543e); flush(inst.tie, 0x3e3024);
  for (const k in PROPS) { const v = PROPS[k]; if (v && v.isVector3) v.y = heightAt(v.x, v.z); }
  for (const v of PROPS.homes) v.y = heightAt(v.x, v.z);
  return { terrain };
}

export const lamps = [];
export function animateWorld(dt, night) {
  const t = G.time;
  windowMat.emissiveIntensity = night * 1.6;
  const lk = Math.max(0, night - 0.2) * 1.25 * 15; for (const l of lamps) l.intensity = lk;
  updateInteriors(dt, night);
  if (G.saloonLight) G.saloonLight.intensity = night * 12;
  for (const f of fires) {
    const k = 0.85 + Math.sin(t * 13 + f.x) * 0.08 + Math.sin(t * 29 + f.z) * 0.06;
    f.f.scale.set(k, 0.8 + k * 0.4, k);
    if (f.pl) { const near = f.g.visible && G.player && Math.hypot(G.player.pos.x - f.x, G.player.pos.z - f.z) < 160; f.pl.intensity = near ? (2 + night * 8) * k : 0; }
  }
  if (G.relayBlink) G.relayBlink.visible = Math.sin(t * 3) > 0;
  if (waterTex) { waterTex.offset.x = t * 0.012; waterTex.offset.y = Math.sin(t * 0.07) * 0.02 + t * 0.004; }
}
