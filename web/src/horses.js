// Real horses (credits in assets/models/CREDITS.md).
//  * horse_rig.glb: a skinned horse whose single 60 s take holds idle, walk, trot, fall and rear sections. We cut it
//    into looping sub-clips and blend them by speed. Every procedural horse from models.js (Elias's horse, riders,
//    wagon teams, the Mercer herd) gets this body; its invisible box rig still runs, so the rider's bounce,
//    seat height and stride phase work unchanged.
//  * horse_wild.glb: a static saddled horse, tied at hitching rails in the towns.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { HORSE_HOOK } from './models.js';
import { LOC, heightAt, roadDist, resolve, addObst, box, mat } from './world.js';
import { damp, clamp } from './util.js';

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
// [start, end] seconds of each section of the take (loop points found by matching poses)
const SEG = { idle: [0.25, 23.6], walk: [35.75, 36.983], trot: [30.0, 31.366], fall: [39.0, 41.7], rear: [42.0, 45.4] };
const LOOPS = ['idle', 'walk', 'trot'];
const SEAT = 0.56; // rider origin above the hooves (the box horse used 0.92: it was taller)
const SEAT_Z = -0.24; // the saddle sits behind the withers: shift the rider back onto it
let T = null;
export const HITCHED = [];

function cloneSkinned(src) {
  const c = src.clone(true), map = new Map(), a = [], b = [];
  src.traverse((o) => a.push(o)); c.traverse((o) => b.push(o)); a.forEach((o, i) => map.set(o, b[i]));
  c.traverse((o) => { if (o.isSkinnedMesh) o.bind(new THREE.Skeleton(o.skeleton.bones.map((x) => map.get(x)), o.skeleton.boneInverses), o.bindMatrix); });
  return c;
}
function subclip(src, name, [a, b]) {
  const tracks = src.tracks.map((t) => {
    const tt = t.clone(), times = [], vals = [], n = t.getValueSize();
    for (let i = 0; i < t.times.length; i++) if (t.times[i] >= a - 1e-4 && t.times[i] <= b + 1e-4) { times.push(t.times[i] - a); for (let k = 0; k < n; k++) vals.push(t.values[i * n + k]); }
    if (!times.length) { // constant track: keep the value at the start
      const s = t.createInterpolant(); const v = s.evaluate(a); times.push(0); vals.push(...v);
    }
    tt.times = new Float32Array(times); tt.values = new (t.values.constructor)(vals); return tt;
  });
  // sample the exact start and end so the loops close without a pop
  const clip = new THREE.AnimationClip(name, b - a, tracks);
  for (const t of clip.tracks) {
    const src2 = src.tracks.find((x) => x.name === t.name), it = src2.createInterpolant(), n = t.getValueSize();
    const v0 = Array.from(it.evaluate(a)), v1 = Array.from(it.evaluate(b));
    const times = Array.from(t.times), vals = Array.from(t.values);
    if (times[0] > 1e-4) { times.unshift(0); vals.unshift(...v0); }
    if (times[times.length - 1] < b - a - 1e-4) { times.push(b - a); vals.push(...v1); }
    t.times = new Float32Array(times); t.values = new (t.values.constructor)(vals);
  }
  return clip;
}

const tints = new Map();
function matFor(color) {
  // the coat texture is a bay; darker or paler horses tint it
  const h = color ?? 0x6b4a32, l = (((h >> 16) & 255) * 0.3 + ((h >> 8) & 255) * 0.59 + (h & 255) * 0.11) / 255 / 0.31;
  const k = clamp(l, 0.35, 1.5), key = Math.round(k * 20);
  if (!tints.has(key)) { const m = new THREE.MeshLambertMaterial({ map: T.map }); m.color.setScalar(Math.min(1.25, k)); tints.set(key, m); }
  return tints.get(key);
}

function saddle(spine) {
  const g = new THREE.Group();
  box(0.5, 0.1, 0.62, 0x5a3820, 0, 0.06, 0, g, mat(0x5a3820, 'grain', true));
  box(0.72, 0.03, 0.78, 0x7a2e22, 0, 0.0, 0, g, mat(0x7a2e22, 'cloth', true));
  box(0.08, 0.14, 0.08, 0x3a2414, 0, 0.16, 0.26, g, mat(0x3a2414, 'grain', true));
  box(0.46, 0.12, 0.06, 0x4a3018, 0, 0.13, -0.28, g, mat(0x4a3018, 'grain', true));
  for (const s of [-1, 1]) { box(0.03, 0.5, 0.06, 0x3a2414, s * 0.3, -0.2, 0.04, g, mat(0x3a2414, 'grain', true)); box(0.1, 0.03, 0.12, 0x6a6058, s * 0.31, -0.46, 0.04, g, mat(0x6a6058, 'metal', true)); }
  g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  return g;
}

function upgrade(root) {
  const r = root.userData.rig; if (!r || r.real) return;
  root.traverse((o) => { if (o.isMesh) o.visible = false; });
  const m = cloneSkinned(T.scene), mt = matFor(root.userData.color);
  m.traverse((o) => { if (o.isMesh) { o.material = mt; o.castShadow = true; o.receiveShadow = true; } });
  const mx = new THREE.AnimationMixer(m), acts = {};
  for (const k of Object.keys(SEG)) { const a = mx.clipAction(T.clips[k]); if (!LOOPS.includes(k)) { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; } else a.play(); a.setEffectiveWeight(k === 'idle' ? 1 : 0); acts[k] = a; }
  acts.idle.time = Math.random() * (SEG.idle[1] - SEG.idle[0]);
  // saddle rides on the spine bone so it follows the back through every gait
  mx.update(0); m.updateMatrixWorld(true);
  const spine = m.getObjectByName(T.spine), s = saddle();
  s.position.set(0, 1.34, -0.2); s.scale.setScalar(0.9); s.updateMatrixWorld(true); spine.attach(s);
  root.add(m);
  r.seat = SEAT; r.seatZ = SEAT_Z;
  r.real = { m, mx, acts, w: { idle: 1, walk: 0, trot: 0 }, once: null, far: 0, head: T.head && m.getObjectByName(T.head), nub: T.nub && m.getObjectByName(T.nub) };
}

// called from models.animHorse every frame
function animate(root, dt, speed, gait, opts) {
  const R = root.userData.rig.real; if (!R) return;
  const once = opts.dead ? 'fall' : opts.rear ? 'rear' : null;
  if (once !== R.once) {
    if (R.once) R.acts[R.once].fadeOut(0.3);
    if (once) R.acts[once].reset().setEffectiveWeight(1).fadeIn(0.25).play();
    R.once = once;
  }
  const tgt = gait <= 0 ? 'idle' : gait === 1 ? 'walk' : 'trot';
  for (const k of LOOPS) { R.w[k] = damp(R.w[k], once ? 0 : k === tgt ? 1 : 0, 6, dt); R.acts[k].setEffectiveWeight(R.w[k]); }
  R.acts.walk.timeScale = clamp(speed / 1.7, 0.55, 1.9);
  R.acts.trot.timeScale = clamp(0.7 + speed / 9, 0.8, 2.2);
  R.mx.update(dt);
}

// a few saddled horses tied at rails beside the town roads
function hitched(scene, model) {
  const towns = [['village', 4], ['settle', 2], ['saint', 3], ['frozen', 2], ['ranch', 1]];
  const placed = [], p = new THREE.Vector3();
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [k, n] of towns) {
    const c = LOC[k]; let got = 0;
    for (let tries = 0; tries < 400 && got < n; tries++) {
      const a = rnd() * Math.PI * 2, d = 10 + rnd() * (c.r * 0.8);
      const x = c.x + Math.cos(a) * d, z = c.z + Math.sin(a) * d, rd = roadDist(x, z);
      if (rd < 5 || rd > 8) continue;
      if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < 14)) continue;
      // road direction from the distance gradient: the horse stands across it, nose to the rail
      const gx = roadDist(x + 0.5, z) - roadDist(x - 0.5, z), gz = roadDist(x, z + 0.5) - roadDist(x, z - 0.5);
      const yaw = Math.atan2(gx, gz); // facing away from the road
      let ok = true;
      for (const t of [-1.2, 0, 1.2]) { p.set(x + Math.sin(yaw) * t, heightAt(x, z), z + Math.cos(yaw) * t); const q = p.clone(); if (resolve(q, 1.4) || Math.abs(heightAt(q.x, q.z) - p.y) > 0.6) { ok = false; break; } }
      if (!ok) continue;
      const y = heightAt(x, z), h = model.clone(true); h.position.set(x, y, z); h.rotation.y = yaw; scene.add(h);
      // rail in front of the nose
      const rx = x + Math.sin(yaw) * 1.7, rz = z + Math.cos(yaw) * 1.7, g = new THREE.Group(); g.position.set(rx, heightAt(rx, rz), rz); g.rotation.y = yaw; scene.add(g);
      for (const s of [-1, 1]) box(0.12, 1.1, 0.12, 0x4a3524, s * 1.1, 0.55, 0, g, mat(0x4a3524, 'grain', true));
      box(2.5, 0.1, 0.1, 0x5a4230, 0, 1.0, 0, g, mat(0x5a4230, 'grain', true));
      g.traverse((o) => { if (o.isMesh) o.castShadow = true; });
      addObst(x, z, 1.1, 2.2); addObst(x + Math.sin(yaw) * 1.1, z + Math.cos(yaw) * 1.1, 0.8, 2.2); addObst(x - Math.sin(yaw) * 1.0, z - Math.cos(yaw) * 1.0, 0.8, 2.2);
      placed.push({ x, z, yaw }); HITCHED.push({ x, z, yaw }); got++;
    }
  }
  return placed.length;
}

export async function initHorses(scene) {
  const [g, w] = await Promise.all([loader.loadAsync('assets/models/horse_rig.glb'), loader.loadAsync('assets/models/horse_wild.glb').catch(() => null)]);
  let map = null; g.scene.traverse((o) => { if (o.isMesh) { map = o.material.map; if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); } });
  if (map) map.colorSpace = THREE.SRGBColorSpace;
  const src = g.animations[0], clips = {};
  for (const [k, s] of Object.entries(SEG)) clips[k] = subclip(src, k, s);
  let spine = null, head = null, nub = null; g.scene.traverse((o) => { if (o.isBone && /Spine1/.test(o.name)) spine = o.name; if (/Head_/.test(o.name)) head = o.name; if (/HeadNub/.test(o.name)) nub = o.name; });
  T = { scene: g.scene, clips, map, spine, head, nub };
  HORSE_HOOK.anim = animate;
  HORSE_HOOK.fn = upgrade;
  for (const r of HORSE_HOOK.pending) upgrade(r);
  HORSE_HOOK.pending.length = 0;
  if (w && scene) {
    const m = w.scene; m.updateMatrixWorld(true);
    const b = new THREE.Box3().setFromObject(m), s = 2.2 / (b.max.y - b.min.y), c = b.getCenter(new THREE.Vector3());
    // the model is modelled along -X (head toward -X): turn it to face +Z
    const inner = new THREE.Group(); inner.add(m); m.position.set(-c.x, -b.min.y, -c.z);
    const wrap = new THREE.Group(); inner.scale.setScalar(s); inner.rotation.y = Math.PI / 2; wrap.add(inner);
    wrap.traverse((o) => { if (o.isMesh) { o.castShadow = true; if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals(); o.material = new THREE.MeshLambertMaterial({ map: o.material.map, color: o.material.color, transparent: o.material.transparent, alphaTest: o.material.alphaTest || (o.material.transparent ? 0.4 : 0), side: o.material.side }); } });
    hitched(scene, wrap);
  }
}
