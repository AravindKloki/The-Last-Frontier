// Model-based scenery. world.js lays the forest out with cheap procedural instances; once the tree packs load,
// trees near the camera are drawn with real models (fir LOD2 / broadleaf), distant firs use the pack's billboard
// LOD and distant broadleaves keep the procedural crowns. Also scatters sandstone formations in the badlands and
// lays plank bridges where roads cross the river.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { G, rng } from './util.js';
import { SCN, LOC, BRIDGES, overlays, mat, heightAt, terrainAt, roadDist, riverDist, canyonDist, addObst, WATER_Y } from './world.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const GET = ['getX', 'getY', 'getZ', 'getW'];
const toFloat = (a) => { const f = new Float32Array(a.count * a.itemSize); for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) f[i * a.itemSize + k] = a[GET[k]](i); return new THREE.BufferAttribute(f, a.itemSize); };
const MATS = new Map();
// Lambert keeps the look consistent with the rest of the world (and is cheaper than PBR for thousands of trees)
function lam(src, foliage, vc) {
  const key = src.uuid + (vc ? 'v' : '');
  if (MATS.has(key)) return MATS.get(key);
  const m = new THREE.MeshLambertMaterial({ map: src.map || null, color: src.color ? src.color.clone() : 0xffffff, side: foliage ? THREE.DoubleSide : THREE.FrontSide, vertexColors: !!vc });
  if (foliage || src.transparent || src.alphaTest > 0) { m.alphaTest = 0.45; m.transparent = false; }
  MATS.set(key, m); return m;
}
// bake every mesh under `root` into geometry local to that root, grouped by a variant node matched by `isVariant`
function variants(scene, isVariant, foliageRe) {
  scene.updateMatrixWorld(true);
  const out = new Map();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    let v = o; while (v && !isVariant(v.name)) v = v.parent; if (!v) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', toFloat(o.geometry.attributes.position));
    if (o.geometry.attributes.normal) g.setAttribute('normal', toFloat(o.geometry.attributes.normal));
    if (o.geometry.attributes.uv) g.setAttribute('uv', toFloat(o.geometry.attributes.uv));
    const ca = o.geometry.attributes.color; // the tree pack tints greyscale leaves per season with vertex colours
    if (ca) { const f = new Float32Array(ca.count * 3); for (let i = 0; i < ca.count; i++) { f[i * 3] = ca.getX(i); f[i * 3 + 1] = ca.getY(i); f[i * 3 + 2] = ca.getZ(i); } g.setAttribute('color', new THREE.BufferAttribute(f, 3)); }
    if (o.geometry.index) g.setIndex(o.geometry.index.clone());
    g.applyMatrix4(o.matrixWorld);
    const mats = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!out.has(v.name)) out.set(v.name, []);
    out.get(v.name).push({ g, m: lam(mats, foliageRe.test(o.name + ' ' + (mats.name || '')) || mats.alphaTest > 0 || mats.transparent, !!ca) });
  });
  const list = [];
  for (const [name, parts] of out) {
    const bb = new THREE.Box3(); parts.forEach((p) => { p.g.computeBoundingBox(); bb.union(p.g.boundingBox); });
    const c = bb.getCenter(new THREE.Vector3());
    parts.forEach((p) => { p.g.translate(-c.x, -bb.min.y, -c.z); p.g.computeBoundingSphere(); });
    list.push({ name, parts, h: bb.max.y - bb.min.y });
  }
  return list;
}

const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _e = new THREE.Euler(), _c = new THREE.Color();
let scene, sets = [], timer = 0;
const FROST = new THREE.Color(0xdfe7ec);
const frosty = (t) => (t.z > 385 && t.x < 100) || Math.hypot(t.x + 36, t.z - 392) < 90;

// one "set" = a list of trees drawn near with model variants and far with something cheap
function makeSet(trees, near, far, targetH, procedural) {
  const N = near.length;
  const pick = trees.map((t) => Math.floor(t.t * 997) % N);
  const mk = (v, list, count) => v.parts.map((p) => {
    const im = new THREE.InstancedMesh(p.g, p.m, count); im.castShadow = true; im.receiveShadow = true; im.count = 0;
    im.frustumCulled = false; scene.add(im); return im;
  });
  const counts = new Array(N).fill(0); pick.forEach((k) => counts[k]++);
  const nearIM = near.map((v, k) => mk(v, null, counts[k]));
  const farIM = far ? far.map((v, k) => mk(v, null, counts[k])) : null;
  // tree transform: model scaled so its height matches the procedural tree it replaces
  const xf = trees.map((t, i) => {
    const v = near[pick[i]], s = (targetH * t.s) / v.h;
    _q.setFromEuler(_e.set(0, t.t * 40, 0));
    return new THREE.Matrix4().compose(_p.set(t.x, t.h - 0.15, t.z), _q.clone(), _s.set(s, s * (0.9 + t.t * 0.25), s));
  });
  const col = trees.map((t) => { _c.setHSL(0, 0, 0.92 + t.t * 0.16); return frosty(t) ? _c.clone().lerp(FROST, 0.55) : _c.clone(); });
  // procedural instances keep their original matrices so far trees can be re-packed into them
  const procM = procedural.map((im) => { const a = []; for (let i = 0; i < im.count; i++) { const m = new THREE.Matrix4(); im.getMatrixAt(i, m); a.push(m); } return a; });
  const procC = procedural.map((im) => { const a = []; for (let i = 0; i < im.count; i++) { const c = new THREE.Color(); if (im.instanceColor) im.getColorAt(i, c); a.push(c); } return a; });
  return { trees, pick, nearIM, farIM, xf, col, procedural, procM, procC };
}

function refresh(set, cx, cz, R) {
  const { trees, pick, nearIM, farIM, xf, col, procedural, procM, procC } = set;
  const F = scene.fog ? scene.fog.far + 40 : 1e9, F2 = F * F; // trees past the fog line are invisible: skip them
  const R2 = R * R, fc = new Array(nearIM.length).fill(0), nc = new Array(nearIM.length).fill(0);
  let pc = 0;
  for (let i = 0; i < trees.length; i++) {
    const t = trees[i], k = pick[i], d2 = (t.x - cx) ** 2 + (t.z - cz) ** 2;
    if (d2 > F2) continue;
    if (d2 < R2) { for (const im of nearIM[k]) { im.setMatrixAt(nc[k], xf[i]); im.setColorAt(nc[k], col[i]); } nc[k]++; }
    else if (farIM) { for (const im of farIM[k]) { im.setMatrixAt(fc[k], xf[i]); im.setColorAt(fc[k], col[i]); } fc[k]++; }
    else { procedural.forEach((im, j) => { im.setMatrixAt(pc, procM[j][i]); im.setColorAt(pc, procC[j][i]); }); pc++; }
  }
  const done = (im, n) => { im.count = n; im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; };
  nearIM.forEach((l, k) => l.forEach((im) => done(im, nc[k])));
  if (farIM) farIM.forEach((l, k) => l.forEach((im) => done(im, fc[k])));
  procedural.forEach((im) => (farIM ? (im.visible = false) : done(im, pc)));
}

export function initScenery(sc) {
  scene = sc;
  const q = G.settings?.quality || 'high';
  const nearR = q === 'low' ? 60 : q === 'medium' ? 100 : 160;
  Promise.all(['fir', 'broadleaf'].map((n) => loader.loadAsync(`assets/models/${n}.glb`))).then(([fir, broad]) => {
    const firAll = variants(fir.scene, (n) => /LOD[23]$/.test(n), /Brunch|Billboard/i);
    const firNear = firAll.filter((v) => /LOD2$/.test(v.name)).sort((a, b) => a.name.localeCompare(b.name));
    const firFar = firAll.filter((v) => /LOD3$/.test(v.name)).sort((a, b) => a.name.localeCompare(b.name));
    const bl = variants(broad.scene, (n) => /\((summer|autumn)\)/.test(n), /leaf|leaves|foliage|bush|crown/i)
      .filter((v) => !/Bush|Scrub|Juniper/.test(v.name));
    if (firNear.length && firFar.length === firNear.length) sets.push({ s: makeSet(SCN.pines, firNear, firFar, 8.2, SCN.pineM), R: nearR * 1.4 });
    if (bl.length) sets.push({ s: makeSet(SCN.broads, bl, null, 7.4, SCN.broadM), R: nearR });
    timer = 0;
    G.sceneryReady = true;
  }).catch((e) => console.warn('tree models', e));
  loader.loadAsync('assets/models/desertrocks.glb').then((g) => badlands(g.scene)).catch((e) => console.warn('rocks', e));
  loader.loadAsync('assets/models/bridges.glb').then((g) => bridges(g.scene)).catch((e) => console.warn('bridges', e));
}

// sandstone spires and mesas in the red country east of the river and along the canyon rim
function badlands(src) {
  const parts = variants(src, (n) => /_palette_0$|^(Cube|Icosphere|Cylinder|Plane)\d+/.test(n) && !/Plane01[2-7]/.test(n), /^$/);
  if (!parts.length) return;
  const R = rng(777), list = [];
  for (let i = 0; i < 900 && list.length < 70; i++) {
    const x = 140 + R() * 400, z = -560 + R() * 470;
    if (roadDist(x, z) < 22 || riverDist(x, z) < 40 || canyonDist(x, z) < 26) continue;
    if (Object.values(LOC).some((l) => l.r > 0 && Math.hypot(x - l.x, z - l.z) < l.r + 30)) continue;
    if (list.some((o) => Math.hypot(o.x - x, o.z - z) < 26)) continue;
    list.push({ x, z, k: Math.floor(R() * parts.length), s: 0.12 + R() * R() * 0.22, ry: R() * 6.28 });
  }
  const byK = new Map(); list.forEach((o) => { if (!byK.has(o.k)) byK.set(o.k, []); byK.get(o.k).push(o); });
  for (const [k, objs] of byK) {
    const v = parts[k];
    for (const p of v.parts) {
      const im = new THREE.InstancedMesh(p.g, p.m, objs.length); im.castShadow = im.receiveShadow = true;
      objs.forEach((o, i) => { _q.setFromEuler(_e.set(0, o.ry, 0)); im.setMatrixAt(i, _m.compose(_p.set(o.x, heightAt(o.x, o.z) - 1.5, o.z), _q, _s.setScalar(o.s))); });
      im.computeBoundingSphere(); scene.add(im);
    }
    for (const o of objs) {
      const r = Math.max(2, (v.parts[0].g.boundingSphere?.radius || 20) * o.s * 0.45);
      addObst(o.x, o.z, r, v.h * o.s);
    }
  }
}

// plank bridges where a road crosses the river: the channel stays open (world.js) and the deck is walkable
function bridges(src) {
  const vs = variants(src, (n) => /^JP_LogBridge1$/.test(n), /^$/);
  if (!vs.length || !BRIDGES.length) return;
  const v = vs[0];
  const bb = new THREE.Box3(); v.parts.forEach((p) => { p.g.computeBoundingBox(); bb.union(p.g.boundingBox); });
  let deckTop = 0; v.parts.forEach((p) => { if (/plank/i.test(p.m.name || '') || p.g.boundingBox.max.y - p.g.boundingBox.min.y < 0.6) deckTop = Math.max(deckTop, p.g.boundingBox.max.y); });
  if (!deckTop) deckTop = bb.max.y * 0.6;
  const len = bb.max.z - bb.min.z, wid = bb.max.x - bb.min.x; // the pack's bridges run along local z
  const postGeo = new THREE.CylinderGeometry(0.28, 0.34, 1, 7), postMat = mat(0x4f3e2c, 'bark');
  for (const B of BRIDGES) {
    const H = B.half + 3, ang = Math.atan2(B.dx, B.dz);
    const end = (s) => terrainAt(B.x + B.dx * H * s, B.z + B.dz * H * s);
    const y0 = end(-1) + 0.15, y1 = end(1) + 0.15, deckAt = (al) => y0 + (y1 - y0) * ((al + H) / (2 * H));
    const n = Math.ceil((2 * H) / len), pl = (2 * H) / n, sx = pl / len, sz = 7.2 / wid, pitch = Math.atan2(y1 - y0, 2 * H);
    for (let k = 0; k < n; k++) {
      const al = -H + pl * (k + 0.5), x = B.x + B.dx * al, z = B.z + B.dz * al, y = deckAt(al);
      const g = new THREE.Group(); g.position.set(x, y - deckTop, z); g.rotation.set(0, ang, 0); g.rotateX(-pitch);
      for (const p of v.parts) { const m = new THREE.Mesh(p.g, p.m); m.castShadow = m.receiveShadow = true; m.scale.set(sz, 1, sx); g.add(m); }
      scene.add(g);
      // piles down to the riverbed at every joint
      for (const side of [-3.2, 3.2]) {
        const px = x + B.dx * (pl / 2) - B.dz * side, pz = z + B.dz * (pl / 2) + B.dx * side, top = deckAt(al + pl / 2) - 0.3, bot = Math.min(terrainAt(px, pz), WATER_Y) - 1;
        if (top - bot < 1.5 || k === n - 1) continue;
        const post = new THREE.Mesh(postGeo, postMat); post.position.set(px, (top + bot) / 2, pz); post.scale.y = top - bot; post.castShadow = true; scene.add(post);
      }
    }
    const xs = [-1, 1].flatMap((a) => [-1, 1].map((c) => [B.x + B.dx * H * a - B.dz * 5 * c, B.z + B.dz * H * a + B.dx * 5 * c]));
    overlays.push({
      x0: Math.min(...xs.map((p) => p[0])), x1: Math.max(...xs.map((p) => p[0])), z0: Math.min(...xs.map((p) => p[1])), z1: Math.max(...xs.map((p) => p[1])),
      at: (x, z) => { const ux = x - B.x, uz = z - B.z, al = ux * B.dx + uz * B.dz, ac = -ux * B.dz + uz * B.dx; return Math.abs(al) <= H && Math.abs(ac) < 3.7 ? deckAt(al) : -Infinity; },
    });
  }
  G.bridgeSpots = BRIDGES;
}

// ---- grass ----
// A field of grass clumps that follows the camera: a jittered grid inside a circle, rebuilt whenever the camera has moved
// a few metres. Blades sway in the wind in the vertex shader. Roads, water, rock, snow, town streets and building
// floors stay bare; the dry red country gets sparse straw-coloured grass.
const GRASS_Q = { low: [3000, 34], medium: [6000, 46], high: [9000, 58], ultra: [12000, 66] };
let grass = null;
function grassGeo() {
  const pos = [], col = [], base = new THREE.Color(0x3c5a22), tip = new THREE.Color(0xb6c26a);
  for (let b = 0; b < 6; b++) {
    const a = (b / 6) * Math.PI * 2 + b, r = 0.05 + (b % 3) * 0.06, x = Math.cos(a) * r, z = Math.sin(a) * r, h = 0.45 + ((b * 37) % 10) / 22, w = 0.045;
    const lx = Math.cos(a + 1.3) * 0.12, lz = Math.sin(a + 1.3) * 0.12; // lean
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    pos.push(x - px, 0, z - pz, x + px, 0, z + pz, x + lx, h, z + lz);
    col.push(base.r, base.g, base.b, base.r, base.g, base.b, tip.r, tip.g, tip.b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); return g;
}
function initGrass() {
  const [n, R] = GRASS_Q[G.settings?.quality] || GRASS_Q.medium;
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const uT = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uGrassT = uT;
    sh.vertexShader = 'uniform float uGrassT;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
      float gw = instanceMatrix[3].x * 0.21 + instanceMatrix[3].z * 0.17;
      transformed.x += position.y * position.y * (0.22 * sin(uGrassT * 1.6 + gw) + 0.08 * sin(uGrassT * 3.7 + gw * 2.3));
      transformed.z += position.y * position.y * 0.12 * sin(uGrassT * 1.3 + gw * 1.7);
      #endif`);
  };
  const im = new THREE.InstancedMesh(grassGeo(), m, n); im.count = 0; im.frustumCulled = false; im.userData.noShot = true; im.receiveShadow = true;
  im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3);
  scene.add(im);
  grass = { im, n, R, uT, cx: 1e9, cz: 1e9, step: R * Math.sqrt(Math.PI / n) };
}
const _gc = new THREE.Color(), _gs = new THREE.Vector3(), _gq = new THREE.Quaternion(), _ge = new THREE.Euler(), _gp = new THREE.Vector3(), _gm = new THREE.Matrix4();
const ghash = (i, j, k) => { let h = Math.imul(i * 73856093 ^ j * 19349663 ^ k * 83492791, 2654435761) >>> 0; return (h % 10000) / 10000; };
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// how snowy the ground is (matches the terrain colouring in world.js): no grass on snow
const snowK = (x, z, h) => Math.max(ss(85, 110, h), z > 370 && x < 110 ? ss(370, 425, z) * (1 - ss(40, 110, x)) : 0, 1 - ss(55, 95, Math.hypot(x + 36, z - 392)));
const townNear = (x, z) => { for (const k in LOC) { const l = LOC[k]; if (l.r > 0 && !l.hidden && (x - l.x) ** 2 + (z - l.z) ** 2 < (l.r * 0.75) ** 2) return true; } return false; };
function rebuildGrass(cx, cz) {
  const g = grass, st = g.step, R2 = g.R * g.R, i0 = Math.floor((cx - g.R) / st), i1 = Math.ceil((cx + g.R) / st), j0 = Math.floor((cz - g.R) / st), j1 = Math.ceil((cz + g.R) / st);
  let c = 0;
  for (let j = j0; j <= j1 && c < g.n; j++) for (let i = i0; i <= i1 && c < g.n; i++) {
    const x = (i + ghash(i, j, 1)) * st, z = (j + ghash(i, j, 2)) * st;
    if ((x - cx) ** 2 + (z - cz) ** 2 > R2) continue;
    const dry = x > 120 && z < -60;
    if (dry && ghash(i, j, 3) < 0.7) continue;
    const t = terrainAt(x, z), h = heightAt(x, z);
    if (h - t > 0.25 || t < WATER_Y + 0.5 || t > 78 || roadDist(x, z) < 3.4 || riverDist(x, z) < 3 || townNear(x, z) || snowK(x, z, t) > 0.25 + ghash(i, j, 6) * 0.3) continue;
    const r = ghash(i, j, 4), sc = 0.55 + r * 0.45; // knee-high at most
    _gq.setFromEuler(_ge.set(0, r * 40, 0));
    g.im.setMatrixAt(c, _gm.compose(_gp.set(x, h - 0.03, z), _gq, _gs.set(sc, sc * (0.65 + ghash(i, j, 5) * 0.5), sc)));
    _gc.setHSL(dry ? 0.12 : 0.2 + r * 0.05, dry ? 0.35 : 0.45, dry ? 0.62 : 0.42 + r * 0.16);
    g.im.setColorAt(c, _gc); c++;
  }
  g.im.count = c; g.im.instanceMatrix.needsUpdate = true; g.im.instanceColor.needsUpdate = true; g.cx = cx; g.cz = cz;
}

export function updateScenery(dt, cam) {
  if (!grass && scene) initGrass();
  if (grass) {
    grass.uT.value += dt;
    const x = cam.position.x, z = cam.position.z;
    if ((x - grass.cx) ** 2 + (z - grass.cz) ** 2 > (grass.R * 0.18) ** 2) rebuildGrass(x, z);
  }
  if (!sets.length) return;
  timer -= dt; if (timer > 0) return; timer = 0.6;
  for (const { s, R } of sets) refresh(s, cam.position.x, cam.position.z, R);
}
