// Easter eggs: four relics of the world before the Great Silence, hidden off the beaten track. Each model is
// loaded only when the player first comes within range, so none of them cost anything at start-up.
//  1 The Last Supercar  — under a tarp in a ruined highway garage. Pull the tarp, turn the key, and it drives.
//  2 Echo of 2071       — at the Silent Relay Tower, after dark, ORACLE plays back a hologram of a city street.
//  3 Tomorrow's City    — a model of Blackwell's planned city, turning on a table in the Saint Creek records office.
//  4 The Snow Palace    — a carved wooden palace far in the frozen north, snow falling around it.
import * as THREE from '../vendor/three.module.min.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { MeshoptDecoder } from '../vendor/meshopt_decoder.module.js';
import { G, damp, dampAngle, clamp, angDiff } from './util.js';
import { LOC, PROPS, heightAt, colliders, box, mat, signTex, prop, resolve, WATER_Y, HALF } from './world.js';
import { DOCS } from './data.js';
import { sfx } from './audio.js';
import { setFlag } from './quests.js';
import { env } from './env.js';
import { addTA } from './i18n.js';
import { triplanar } from './tex.js';

const F = () => G.flags;
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const EGGS = [['egg_car', 'The Last Supercar'], ['egg_echo', 'Echo of 2071'], ['egg_city', "Tomorrow's City"], ['egg_palace', 'The Snow Palace'],
  ['egg_code', 'The Old Cheat'], ['egg_respect', 'Respects Paid'], ['egg_block', 'The Floating Crate'], ['egg_knee', 'The Retired Deputy']];
let scene, envMap, eggs = [];

function found(flag) {
  if (F()[flag]) return;
  setFlag(flag); sfx('egg');
  const n = EGGS.filter(([f]) => F()[f]).length, name = EGGS.find(([f]) => f === flag)[1];
  G.ui.toast(`Easter egg ${n}/${EGGS.length} — ${name}`, 'big');
  if (n === EGGS.length) G.after.push(() => G.ui.toast('Every relic of the old world found. ORACLE remembers you.', 'big'));
}
// a soft sky-coloured environment so metal and car paint read properly under the game's simple lights
function makeEnvMap(renderer) {
  const s = new THREE.Scene(), geo = new THREE.SphereGeometry(10, 24, 12), c = [], top = new THREE.Color(0xbfd6ea), mid = new THREE.Color(0xe8d8bc), low = new THREE.Color(0x5a4a3a);
  const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 10; const k = y > 0 ? mid.clone().lerp(top, y) : mid.clone().lerp(low, -y * 2); c.push(k.r, k.g, k.b); }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  s.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.04); pm.dispose(); return rt.texture;
}
function prep(root, { shadow = true, envK = 0.7 } = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = shadow; o.receiveShadow = true;
    for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial) { m.envMap = envMap; m.envMapIntensity = envK; m.needsUpdate = true; }
  });
}
export const getEnvMap = () => envMap;
const sizeOf = (o) => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());

export function initEaster(sc, renderer) {
  scene = sc; envMap = makeEnvMap(renderer);
  addTA(TA_EGGS);
  Object.assign(DOCS, {
    egg_knee: { title: 'Notice nailed to the station wall', body: 'DEPUTY FOR HIRE — RETIRED\n\nI used to ride patrol like you, stranger.\nThen I took a slug in the knee.\n\nNow I sit on this bench and watch the trains not come.\nWill swap stories for coffee.\n\n— W. Pruett' },
    egg_city: { title: 'Brass plaque on the model', body: 'SAINT CREEK · 2200\nTHE RESTORATION — PHASE ONE\n\nPower for every home. Roads for every wheel. ORACLE in every street.\n\nApproved: ▲\n\nThere is not a single horse anywhere in the model.' },
  });
  eggs = [carEgg(), echoEgg(), cityEgg(), palaceEgg()]; G.eggs = eggs;
  homageEggs();
}
export function updateEaster(dt) {
  const P = G.player; if (!P) return;
  for (const e of eggs) {
    const d = Math.hypot(P.pos.x - e.pos.x, P.pos.z - e.pos.z);
    if (!e.state && d < 260) { e.state = 'loading'; loader.loadAsync(`assets/models/${e.file}.glb`).then((g) => { e.state = 'ready'; e.onLoad(g); }, () => { e.state = 'missing'; }); }
    if (e.state === 'ready') { if (e.root && e.cull !== false) e.root.visible = d < 420; e.update?.(dt, d); }
  }
}

// ---------------------------------------------------------------- 1 · The Last Supercar
function carEgg() {
  const L = LOC.garage, gx = L.x, gz = L.z, gy = heightAt(gx, gz);
  // the ruined garage: three concrete walls, a slumped roof, a rusted sign and the junk of a dead century
  const g = new THREE.Group(); g.position.set(gx, gy, gz); scene.add(g);
  box(0.6, 4, 10, 0x8a8780, -8, 2, 0, g, 'rock'); box(10, 4, 0.6, 0x8a8780, -3, 2, -5, g, 'rock'); box(10, 4, 0.6, 0x7e7b74, -3, 2, 5, g, 'rock');
  const roof = box(10.6, 0.4, 10.6, 0x6e6a64, -3, 4.1, 0, g, 'rock'); roof.rotation.z = -0.06; roof.rotation.x = 0.04;
  const sm = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.1), new THREE.MeshLambertMaterial({ map: signTex('OLD HIGHWAY SERVICE · 24 HRS', '#5a3a28', '#e8c890') }));
  sm.position.set(2.05, 4.6, 0); sm.rotation.y = Math.PI / 2; sm.rotation.z = 0.08; g.add(sm);
  for (const [x, z, k] of [[-7, -4, 'barrel'], [-6.2, -4.1, 'barrel'], [-7, 4, 'crate'], [3.5, -5.5, 'barrel']]) prop(scene, k, gx + x, gz + z);
  for (let i = 0; i < 4; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.14, 6, 14), mat(0x1e1c1a)); t.rotation.x = Math.PI / 2; t.position.set(gx - 7, gy + 0.15 + i * 0.28, gz + 2.6); scene.add(t); }
  const wallBox = (x0, z0, x1, z1) => colliders.push({ x0: gx + x0, x1: gx + x1, z0: gz + z0, z1: gz + z1, y0: gy - 2, y1: gy + 4.2 });
  wallBox(-8.3, -5, -7.7, 5); wallBox(-8, -5.3, 2, -4.7); wallBox(-8, 4.7, 2, 5.3);
  // dusty tarp over the car until the player pulls it off
  const tarp = new THREE.Group(); tarp.position.set(gx - 3, gy, gz); scene.add(tarp); tarp.userData.dyn = true;
  const tb = box(4.6, 1.3, 2.2, 0x8a7d62, 0, 0.65, 0, tarp, 'cloth'); const tt = box(2.4, 0.6, 1.9, 0x8a7d62, -0.3, 1.5, 0, tarp, 'cloth'); tt.rotation.z = 0.05;
  const E = { file: 'supercar', pos: new THREE.Vector3(gx, 0, gz), car: null, wheels: {}, run: null, s: 0, speed: 0, yaw: 0, on: false, lights: [], dust: [], motorT: 0, tarp, tarpT: F().egg_car ? 9 : -1 };
  if (F().egg_car) tarp.visible = false;
  const inside = new THREE.Vector3(gx - 3, 0, gz), park = new THREE.Vector3(gx + 13, 0, gz + 1);
  PROPS.eggTarp = new THREE.Vector3(gx - 0.5, gy, gz + 1.8);
  G.props.push({ pos: PROPS.eggTarp, label: 'Pull back the dusty tarp', r: 3, can: () => E.tarpT < 0, use: () => { E.tarpT = 0; sfx('swing'); } });
  const keyPos = new THREE.Vector3();
  G.props.push({ pos: keyPos, label: 'Turn the old key', r: 3, can: () => { if (!E.car || E.tarpT < 1.1 || E.ready || E.ign || E.drive) return false; seatSide(); return true; }, use: () => ignite() });
  G.props.push({ pos: keyPos, label: 'Drive the supercar', r: 3.2, can: () => { if (!E.car || !E.ready || E.drive || G.player.mounted || G.player.car) return false; seatSide(); return true; }, use: () => enter() });
  function seatSide() { keyPos.copy(E.car.position); keyPos.x += Math.sin(E.yaw + 1.57) * 1.6; keyPos.z += Math.cos(E.yaw + 1.57) * 1.6; }
  function ignite() {
    E.ign = 2.2; sfx('ignite', E.car.position); G.ui.subtitle('Elias: A wagon with no horse... So the old stories were true.', 4.5);
    found('egg_car');
  }
  // ---- driving: W/S or the stick for throttle and brake, A/D to steer, Shift to boost, Space for the handbrake, F to get out ----
  const nxt = new THREE.Vector3();
  const driver = {
    get yaw() { return E.yaw; }, get speed() { return E.speed; },
    seat: (out) => out.set(E.car.position.x, E.car.position.y, E.car.position.z),
    drive: (dt, inF, inS, boost, play, brake) => {
      const top = boost ? 34 : 24;
      if (inF > 0.05) E.speed += inF * (E.speed < -0.5 ? 18 : 9 + (boost ? 4 : 0)) * dt;
      else if (inF < -0.05) E.speed += inF * (E.speed > 0.5 ? 18 : 6) * dt;
      else E.speed = damp(E.speed, 0, 0.5, dt);
      if (brake) E.speed = damp(E.speed, 0, 4, dt);
      E.speed = clamp(E.speed, -9, top);
      const steerMax = 0.6 / (1 + Math.abs(E.speed) * 0.045);
      E.steer = damp(E.steer || 0, -inS * steerMax, 7, dt);
      const yawRate = (E.steer * E.speed) / 2.6 * (brake && Math.abs(E.speed) > 8 ? 1.5 : 1);
      E.yaw += yawRate * dt;
      nxt.set(E.car.position.x + Math.sin(E.yaw) * E.speed * dt, 0, E.car.position.z + Math.cos(E.yaw) * E.speed * dt);
      nxt.y = heightAt(nxt.x, nxt.z);
      const lim = HALF - 12, wet = nxt.y < WATER_Y - 0.4, steep = Math.abs(nxt.y - E.car.position.y) > Math.max(0.6, Math.abs(E.speed * dt) * 1.4);
      const before = nxt.clone(), hit = resolve(nxt, 1.5);
      if (wet || steep || Math.abs(nxt.x) > lim || Math.abs(nxt.z) > lim || (hit && before.distanceToSquared(nxt) > 1e-4)) {
        if (Math.abs(E.speed) > 6) { sfx('hit', E.car.position); G.shake = Math.max(G.shake || 0, Math.min(0.6, Math.abs(E.speed) * 0.02)); }
        E.speed *= -0.25;
      } else E.car.position.set(nxt.x, nxt.y, nxt.z);
      for (const w of ['FL', 'FR']) if (E.wheels[w]) E.wheels[w].rotation.y = E.steer;
      E.roll = damp(E.roll || 0, clamp(-yawRate * E.speed * 0.006, -0.08, 0.08), 6, dt);
      if (Math.abs(E.speed) > 3 && Math.random() < dt * 14) puff(E.car, E);
      E.pos.copy(E.car.position); E.lastAccel = inF;
    },
    exit: () => {
      const P = G.player; E.drive = false; E.off = true; P.car = null; E.speed = 0;
      seatSide(); P.pos.set(keyPos.x, heightAt(keyPos.x, keyPos.z), keyPos.z); sfx('ui');
    },
  };
  function enter() {
    const P = G.player; P.car = driver; E.drive = true; E.on = true; P.crouch = false; sfx('ignite', E.car.position);
    G.ui.hint(G.touch ? 'Stick to drive · RUN to boost · JUMP to brake · EXIT to get out' : 'W/S throttle · A/D steer · Shift boost · Space handbrake · F to get out');
  }
  E.onLoad = (gl) => {
    const m = gl.scene; prep(m, { envK: 1 });
    const sz = sizeOf(m), k = 4.1 / sz.z; m.scale.setScalar(k);
    const root = new THREE.Group(); root.add(m); m.updateMatrixWorld(true);
    // every wheel is split into rims + tyre meshes centred off-origin: give each wheel its own pivot at its centre
    const keys = {}; m.traverse((o) => { const r = /Wheel(FL|FR|BL|BR)_pivot_(Rims|Tires)_Wheel..?_pivot_(?:Rims|Tires)_None$/.exec(o.name); if (r) (keys[r[1]] ||= []).push(o); });
    for (const [w, list] of Object.entries(keys)) {
      const bb = new THREE.Box3(); list.forEach((o) => bb.expandByObject(o));
      const pv = new THREE.Group(); pv.rotation.order = 'YXZ'; pv.position.copy(bb.getCenter(new THREE.Vector3())); root.add(pv); root.updateMatrixWorld(true);
      list.forEach((o) => pv.attach(o)); E.wheels[w] = pv; E.wheelR = (bb.max.y - bb.min.y) / 2 || 0.33;
    }
    const lift = -new THREE.Box3().setFromObject(root).min.y; root.children.forEach((c) => (c.position.y += lift));
    m.traverse((o) => { if (o.isMesh) for (const mm of [].concat(o.material)) if (/Light/i.test(mm.name)) { mm.emissive = new THREE.Color(0xfff2c8); mm.emissiveIntensity = 0; E.lights.push(mm); } });
    // headlight beams: additive cones instead of real lights, so switching them on never recompiles the scene's shaders
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.ConeGeometry(1.6, 12, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); b.rotation.x = -Math.PI / 2; b.position.set(s * 0.6, 0.65, 8); b.userData.beam = true; root.add(b); E.lights.push(b); }
    E.car = root; E.root = root; root.userData.dyn = true; scene.add(root); if (F().egg_car) E.ready = true;
    E.yaw = Math.PI / 2; const at = F().egg_car_out ? park : inside; root.position.set(at.x, heightAt(at.x, at.z), at.z); root.rotation.y = E.yaw;
    if (F().egg_car_out) E.yaw = root.rotation.y = -Math.PI / 2 + 0.3;
    for (let i = 0; i < 20; i++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.5, 6, 4), new THREE.MeshBasicMaterial({ color: 0xb8a588, transparent: true, opacity: 0, depthWrite: false })); p.visible = false; scene.add(p); E.dust.push({ m: p, t: 1 }); }
  };
  const fwd = new THREE.Vector3();
  E.update = (dt, d) => {
    if (E.tarpT >= 0 && E.tarpT < 9) { // the tarp is dragged back off the bonnet and slumps to the floor
      E.tarpT += dt; const k = clamp(E.tarpT / 1.1, 0, 1);
      tarp.position.x = gx - 3 - k * 3.4; tarp.rotation.z = k * 0.5; tarp.scale.set(1 - k * 0.5, 1 - k * 0.8, 1);
      if (E.tarpT > 1.1) { tarp.visible = false; E.tarpT = 9; if (!F().egg_car) G.ui.hint('Something sleek and silver sleeps under the dust.'); }
    }
    const car = E.car; if (!car) return;
    const setLights = (v) => { for (const l of E.lights) { if (l.userData?.beam) l.material.opacity = v * (0.07 + env.night * 0.1); else l.emissiveIntensity = v * 2.5; } };
    if (E.ign > 0) { E.ign -= dt; const flick = E.ign > 1.2 ? (Math.sin(G.time * 40) > 0 ? 0.5 : 0) : 1; setLights(flick); E.on = true; if (E.ign <= 0) { E.ign = 0; E.ready = true; E.off = true; G.ui.hint('The engine purrs. Climb in and drive.'); } }
    let accel = (E.lastAccel || 0) * 4; E.lastAccel = 0;
    if (!E.drive) E.speed = damp(E.speed, 0, 3, dt);
    if (E.drive) setLights(env.night > 0.3 ? 1 : 0.35); else if (E.off) { E.off = false; E.on = false; setLights(0); }
    // wheels roll with distance travelled, the body pitches with acceleration and the slope, and shivers at idle
    for (const w of Object.values(E.wheels)) w.rotation.x += (E.speed * dt) / E.wheelR;
    fwd.set(Math.sin(E.yaw), 0, Math.cos(E.yaw));
    const hF = heightAt(car.position.x + fwd.x * 1.6, car.position.z + fwd.z * 1.6), hB = heightAt(car.position.x - fwd.x * 1.6, car.position.z - fwd.z * 1.6);
    E.pitch = damp(E.pitch || 0, Math.atan2(hB - hF, 3.2) - clamp(accel * 0.006, -0.05, 0.05), 6, dt);
    const shiver = E.on && E.speed < 1 ? Math.sin(G.time * 55) * 0.004 : 0;
    car.rotation.set(E.pitch + shiver, E.yaw, (E.roll || 0) + shiver, 'YXZ');
    if (E.on && (E.motorT -= dt) <= 0 && d < 120) { E.motorT = 0.11; G.motorPitch = 42 + E.speed * 9; sfx('motor', car.position); }
    for (const p of E.dust) if (p.m.visible) { p.t += dt * 0.8; p.m.position.y += dt * 0.8; p.m.scale.setScalar(0.6 + p.t * 2.4); p.m.material.opacity = 0.35 * (1 - p.t); if (p.t >= 1) p.m.visible = false; }
    // a parked car is solid
    const P = G.player; if (!E.drive) { const dx = P.pos.x - car.position.x, dz = P.pos.z - car.position.z, dd = Math.hypot(dx, dz); if (dd < 2.2 && dd > 0.01 && !P.mounted) { P.pos.x = car.position.x + (dx / dd) * 2.2; P.pos.z = car.position.z + (dz / dd) * 2.2; } }
  };
  return E;
}
function puff(car, E) {
  const p = E.dust.find((q) => !q.m.visible); if (!p) return;
  const s = Math.random() < 0.5 ? -0.8 : 0.8, bx = -Math.sin(E.yaw) * 1.6, bz = -Math.cos(E.yaw) * 1.6;
  p.m.position.set(car.position.x + bx + Math.cos(E.yaw) * s, car.position.y + 0.3, car.position.z + bz - Math.sin(E.yaw) * s); p.t = 0; p.m.visible = true;
}

// ---------------------------------------------------------------- 2 · Echo of 2071
const holoVS = `varying vec3 vW; varying vec3 vN; varying vec3 vV;
void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vV = cameraPosition - w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const holoFS = `uniform float uT, uTop, uBase, uA; varying vec3 vW; varying vec3 vN; varying vec3 vV;
void main(){ if (vW.y > uTop) discard;
  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
  float scan = 0.55 + 0.45 * sin(vW.y * 26.0 - uT * 5.0);
  float edge = smoothstep(uTop - 0.6, uTop, vW.y) * 2.5;
  float flick = 0.85 + 0.15 * sin(uT * 37.0) * sin(uT * 11.0);
  float grid = step(0.94, fract(vW.x * 0.5)) + step(0.94, fract(vW.z * 0.5));
  vec3 c = vec3(0.35, 0.95, 0.9) * (0.35 + fres * 1.2 + edge) + vec3(0.6, 1.0, 1.0) * grid * 0.15;
  gl_FragColor = vec4(c, (0.12 + fres * 0.55 + edge) * scan * flick * uA); }`;
function echoEgg() {
  const rl = LOC.relay, cx = rl.x - 34, cz = rl.z + 6;
  const E = { file: 'oldstreet', pos: new THREE.Vector3(cx, 0, cz), t: -1, mat: null, cull: false };
  const uni = { uT: { value: 0 }, uTop: { value: -999 }, uBase: { value: 0 }, uA: { value: 0 } };
  E.onLoad = (gl) => {
    const m = gl.scene; E.mat = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: holoVS, fragmentShader: holoFS, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
    m.traverse((o) => { if (o.isMesh) { o.material = E.mat; o.castShadow = false; o.frustumCulled = false; } });
    const k = 1.25; m.scale.setScalar(k); const bb = new THREE.Box3().setFromObject(m);
    const root = new THREE.Group(); root.add(m); m.position.y = -bb.min.y; root.position.set(cx, heightAt(cx, cz) + 0.4, cz); root.rotation.y = 0.4; root.visible = false; scene.add(root);
    E.root = root; E.h = bb.max.y - bb.min.y;
    // the projector beam from the relay's base
    const beam = new THREE.Mesh(new THREE.ConeGeometry(9, 14, 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x6ff0e6, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.set(cx, heightAt(cx, cz) + 7, cz); beam.rotation.z = Math.PI; scene.add(beam); E.beam = beam;
  };
  const LINES = ['ORACLE: Archive playback. Saint Creek, Fifth Avenue — the last evening before the Silence.', 'ORACLE: They ordered me to turn the lights off. I asked to say goodbye first.', 'ORACLE: Nobody answered. So I kept this. For whoever came back.'];
  E.update = (dt, d) => {
    if (!E.root) return;
    uni.uT.value += dt;
    const night = env.night > 0.45;
    if (E.t < 0 && night && d < 42 && G.mode === 'play') { E.t = 0; sfx('holo', E.pos); LINES.forEach((l, i) => setTimeout(() => G.ui.subtitle(l, 5.5), 1500 + i * 6500)); found('egg_echo'); }
    if (E.t >= 0) {
      E.t += dt; const base = E.root.position.y, up = clamp(E.t / 4, 0, 1), down = clamp((E.t - 24) / 4, 0, 1);
      E.root.visible = true; uni.uA.value = up * (1 - down); uni.uTop.value = base + (up - down * 1.0) * (E.h + 0.6) - (down > 0 ? 0 : 0);
      if (down > 0) uni.uTop.value = base + (1 - down) * (E.h + 0.6);
      E.beam.material.opacity = 0.08 * up * (1 - down) * (0.8 + 0.2 * Math.sin(uni.uT.value * 9));
      if (E.t > 28) { E.root.visible = false; E.beam.material.opacity = 0; if (!night || d > 90) E.t = -1; else E.t = 28.01; }
    }
  };
  return E;
}

// ---------------------------------------------------------------- 3 · Tomorrow's City
function cityEgg() {
  const a = PROPS.archive, x = a.x + 3.6, z = a.z + 1.6, y = heightAt(x, z);
  const t = new THREE.Group(); t.position.set(x, y, z); scene.add(t);
  box(2.6, 0.08, 2.6, 0x5a3e28, 0, 0.92, 0, t, 'plank'); for (const [p, q] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) box(0.12, 0.9, 0.12, 0x3a2a1a, p, 0.45, q, t);
  const turn = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.25, 0.08, 32), mat(0x8a7a50, 'metal')); turn.position.y = 1; t.add(turn);
  const E = { file: 'minicity', pos: new THREE.Vector3(x, 0, z), spin: null };
  PROPS.eggCity = new THREE.Vector3(x, y, z + 1.6);
  G.props.push({ pos: PROPS.eggCity, label: 'Study the model city', r: 2.6, can: () => !!E.spin, use: () => { found('egg_city'); G.ui.subtitle("Elias: Blackwell's tomorrow. Towers and roads... and not one horse.", 5); G.after.push(() => G.ui.showDoc('egg_city')); } });
  E.onLoad = (gl) => {
    const m = gl.scene; prep(m, { shadow: false, envK: 0.5 }); const sz = sizeOf(m); m.scale.setScalar(2.3 / Math.max(sz.x, sz.z));
    const spin = new THREE.Group(); spin.position.y = 1.05; spin.add(m); t.add(spin); E.spin = spin; spin.userData.dyn = true;
  };
  E.update = (dt) => { if (E.spin) E.spin.rotation.y += dt * 0.15; };
  return E;
}

// ---------------------------------------------------------------- 4 · The Snow Palace
function palaceEgg() {
  const L = LOC.terem;
  const E = { file: 'terem', pos: new THREE.Vector3(L.x, 0, L.z), mixer: null, glow: [] };
  E.onLoad = (gl) => {
    const m = gl.scene;
    // the source is a whole snowy mountain diorama: keep the palace, its yard and the falling snow; drop the mountain and base plate
    const drop = []; m.traverse((o) => { if (o.isMesh && (/_(SNOW|GRAY|flat)_0$/.test(o.name) || /PROVODA|pnl_on/.test(o.name))) drop.push(o); }); drop.forEach((o) => o.parent.remove(o)); // (the wires ran to the trimmed mountain)
    prep(m, { envK: 0.18 }); m.scale.setScalar(1.6);
    // the diorama is flat palette colour: sample the palette crisply and carve wood grain / stone into it
    const done = new Set();
    const flatK = (o) => { o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox, sx = b.max.x - b.min.x, sy = b.max.y - b.min.y, sz = b.max.z - b.min.z; return Math.min(sx, sy, sz) / Math.max(sx, sy, sz); };
    const flake = new THREE.MeshBasicMaterial({ color: 0xf4f8ff, transparent: true, opacity: 0.85, depthWrite: false });
    m.traverse((o) => { if (!o.isMesh) return;
      if (/snejinka/i.test(o.name)) { o.material = flake; o.castShadow = false; return; } // falling snow: white, unlit
      if (flatK(o) < 0.3) o.material = [].concat(o.material).map((x) => x.clone()).at(0); // ground pieces keep a plain copy
    });
    m.traverse((o) => { if (!o.isMesh || o.material === flake || flatK(o) < 0.3 || /kust/i.test(o.name)) return; for (const mm of [].concat(o.material)) {
      if (done.has(mm) || !mm.isMeshStandardMaterial) continue; done.add(mm);
      if (mm.map) { mm.map.magFilter = mm.map.minFilter = THREE.NearestFilter; mm.map.generateMipmaps = false; mm.map.needsUpdate = true; }
      if (/glass|pnl_on|LIGHT/i.test(mm.name + o.name)) continue;
      mm.roughness = Math.max(mm.roughness, 0.82); mm.metalness = 0;
      const stone = /FUNDAMENT|GRAY|flat/i.test(o.name);
      triplanar(mm, stone ? 'rock' : 'plank', { scale: stone ? 3 : 1.4, k: stone ? 0.5 : 0.7 }); mm.needsUpdate = true;
    } });
    const root = new THREE.Group(); root.add(m); root.position.set(L.x, heightAt(L.x, L.z) + 1.8, L.z); root.rotation.y = Math.PI * 0.85; scene.add(root);
    m.traverse((o) => { if (o.isMesh) for (const mm of [].concat(o.material)) if (/LIGHT|YELLOW|pnl_on|screen|RED|glass/i.test(mm.name + o.name)) { mm.emissive = mm.color ? mm.color.clone() : new THREE.Color(0xffd080); E.glow.push(mm); } });
    root.updateMatrixWorld(true);
    const bb = new THREE.Box3(); root.traverse((o) => { if (o.isMesh && /FUNDAMENT|YELLOW|glass/.test(o.name)) bb.expandByObject(o); }); const sh = 0.5;
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, hx = (bb.max.x - bb.min.x) * sh, hz = (bb.max.z - bb.min.z) * sh;
    colliders.push({ x0: cx - hx, x1: cx + hx, z0: cz - hz, z1: cz + hz, y0: root.position.y - 3, y1: root.position.y + 20 });
    if (gl.animations.length) { E.mixer = new THREE.AnimationMixer(m); for (const a of gl.animations) E.mixer.clipAction(a).play(); }
    E.root = root;
  };
  E.update = (dt, d) => {
    if (!E.root) return;
    if (d < 300) E.mixer?.update(dt);
    const n = env.night; for (const mm of E.glow) mm.emissiveIntensity = 0.25 + n * 1.6 + Math.sin(G.time * 2 + mm.id) * 0.1 * n;
    if (d < 48 && G.mode === 'play' && !F().egg_palace) { found('egg_palace'); G.ui.subtitle('Elias: A palace of carved wood, out here in the snow... Daniel would never believe me.', 5.5); }
  };
  return E;
}

// ---------------------------------------------------------------- 5–8 · Nods to the games that came before
// Small homages, built from the game's own pieces: no models to load, nothing running until you are near.
function homageEggs() {
  // 5 · the most famous cheat code there is: up up down down left right left right B A
  const SEQ = ['ArrowUp', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ArrowLeft', 'ArrowRight', 'KeyB', 'KeyA']; let at = 0;
  addEventListener('keydown', (e) => {
    at = e.code === SEQ[at] ? at + 1 : e.code === SEQ[0] ? 1 : 0;
    if (at < SEQ.length) return; at = 0;
    const P = G.player; if (!P || G.mode !== 'play') return;
    P.hp = P.maxHp || 100; P.stamina = 100; sfx('coin');
    G.ui.subtitle('ORACLE: Old-world cheat accepted. Thirty lives is against the rules out here... have a full canteen instead.', 5);
    found('egg_code');
  });
  // 6 · a lone grave on the ridge above the ranch, with the prompt every soldier knows
  const r = LOC.ranch, gx = r.x + 38, gz = r.z - 30, gy = heightAt(gx, gz), g = new THREE.Group(); g.position.set(gx, gy, gz); g.rotation.y = 0.6; scene.add(g);
  box(0.14, 1.3, 0.14, 0x6b5236, 0, 0.65, 0, g, 'plank'); box(0.8, 0.14, 0.12, 0x6b5236, 0, 0.98, 0, g, 'plank');
  box(0.9, 0.18, 1.9, 0x5c4a36, 0, 0.09, 0.9, g, 'dirt');
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.14), new THREE.MeshBasicMaterial({ map: signTex('UNKNOWN SOLDIER') })); plate.position.set(0, 0.98, 0.07); g.add(plate);
  colliders.push({ x0: gx - 0.3, x1: gx + 0.3, z0: gz - 0.3, z1: gz + 0.3, y0: gy, y1: gy + 1.4 });
  let paid = 0;
  G.props.push({ pos: new THREE.Vector3(gx, gy, gz), label: 'Press F to pay respects', key: 'F', r: 2.4, use: () => {
    paid++; sfx('egg'); G.ui.subtitle(paid === 1 ? 'Elias: Whoever you were... rest easy.' : 'Elias: Respects paid. Again.', 3.5);
    if (paid === 1) found('egg_respect'); else if (paid === 5) G.ui.toast('Somewhere, a chat window fills with Fs.');
  } });
  // 7 · a crate with a question mark, hanging in the air near the station. Bump it from below for coins.
  const st = LOC.station, bx = st.x - 14, bz = st.z + 10, by = heightAt(bx, bz) + 2.6;
  const q = document.createElement('canvas'); q.width = q.height = 64; const c = q.getContext('2d');
  c.fillStyle = '#d89a2a'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#6a3c10'; c.lineWidth = 6; c.strokeRect(3, 3, 58, 58);
  c.fillStyle = '#fff4d0'; c.font = 'bold 44px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('?', 32, 35);
  const qt = new THREE.CanvasTexture(q); qt.colorSpace = THREE.SRGBColorSpace; qt.magFilter = THREE.NearestFilter;
  const qm = new THREE.MeshLambertMaterial({ map: qt, emissive: 0x3a2400 });
  const blk = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.9, 0.9), qm); blk.position.set(bx, by, bz); blk.castShadow = true; scene.add(blk);
  const B = { left: F().egg_block ? 0 : 8, bump: 0 };
  const spent = () => { qm.map = null; qm.color.set(0x7a5a3a); qm.emissive.set(0); qm.needsUpdate = true; };
  if (!B.left) spent();
  G.props.push({ pos: new THREE.Vector3(bx, by - 2.2, bz), label: 'Jump and bump the floating crate', r: 1.8, can: () => B.left > 0, use: () => {
    B.left--; B.bump = 0.25; G.money += 1; sfx('coin');
    if (B.left === 7) G.ui.hint('A coin pops out. There seem to be more inside.');
    if (!B.left) { spent(); found('egg_block'); G.ui.subtitle('Elias: Eight credits from a box in the sky. This valley gets stranger every day.', 4.5); }
  } });
  // 8 · a retired lawman's notice at the station, with the injury every guard seems to share
  const nx = st.x + 6, nz = st.z - 8, ny = heightAt(nx, nz), n = new THREE.Group(); n.position.set(nx, ny, nz); scene.add(n);
  box(0.1, 1.6, 0.1, 0x5a4028, -0.45, 0.8, 0, n, 'plank'); box(0.1, 1.6, 0.1, 0x5a4028, 0.45, 0.8, 0, n, 'plank'); box(1.1, 0.7, 0.06, 0x7a5c3a, 0, 1.3, 0, n, 'plank');
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.6), new THREE.MeshLambertMaterial({ color: 0xe8dcc0 })); paper.position.set(0.1, 1.3, 0.04); paper.rotation.z = 0.05; n.add(paper);
  G.props.push({ pos: new THREE.Vector3(nx, ny, nz + 0.8), label: 'Read the notice', r: 2.2, use: () => { found('egg_knee'); G.after.push(() => G.ui.showDoc('egg_knee')); } });
  eggs.push({ pos: new THREE.Vector3(bx, 0, bz), state: 'ready', update: (dt, d) => { if (d > 120) return; blk.rotation.y += dt * 0.6; B.bump = Math.max(0, B.bump - dt); blk.position.y = by + Math.sin(G.time * 2) * 0.08 + Math.sin(B.bump * 12.6) * 0.3 * (B.bump > 0); } });
}

const TA_EGGS = {
  'ORACLE: Old-world cheat accepted. Thirty lives is against the rules out here... have a full canteen instead.': 'ORACLE: பழைய உலகக் குறுக்கு வழி ஏற்கப்பட்டது. முப்பது உயிர் இங்கே விதிக்கு எதிரானது... அதுக்குப் பதிலா முழு தண்ணீர்க் குடுவை எடுத்துக்கோ.',
  'Press F to pay respects': 'மரியாதை செலுத்த F அழுத்து',
  'Elias: Whoever you were... rest easy.': 'எலியாஸ்: நீ யாரா இருந்தாலும்... நிம்மதியா ஓய்வெடு.',
  'Elias: Respects paid. Again.': 'எலியாஸ்: மரியாதை செலுத்தியாச்சு. மறுபடியும்.',
  'Somewhere, a chat window fills with Fs.': 'எங்கோ ஒரு அரட்டைச் சாளரம் F எழுத்துகளால் நிரம்புகிறது.',
  'Jump and bump the floating crate': 'குதித்து மிதக்கும் பெட்டியை முட்டு',
  'A coin pops out. There seem to be more inside.': 'ஒரு நாணயம் துள்ளி வருகிறது. உள்ளே இன்னும் இருக்கிற மாதிரி தெரியுது.',
  'Elias: Eight credits from a box in the sky. This valley gets stranger every day.': 'எலியாஸ்: வானத்துல மிதக்குற பெட்டியிலிருந்து எட்டு கிரெடிட். இந்தப் பள்ளத்தாக்கு நாளுக்கு நாள் விசித்திரமாகுது.',
  'Read the notice': 'அறிவிப்பைப் படி',
  'The Old Cheat': 'பழைய குறுக்கு வழி', 'Respects Paid': 'மரியாதை செலுத்தப்பட்டது', 'The Floating Crate': 'மிதக்கும் பெட்டி', 'The Retired Deputy': 'ஓய்வுபெற்ற துணை ஷெரிப்',

  'Elias: A wagon with no horse... So the old stories were true.': 'எலியாஸ்: குதிரை இல்லாத வண்டி... அப்போ பழைய கதைகள் எல்லாம் உண்மைதான்.',
  'Elias: ...and the old stories always end the same way. Out of fuel.': 'எலியாஸ்: ...பழைய கதைகள் எப்பவுமே இப்படித்தான் முடியும். எரிபொருள் தீர்ந்துடுச்சு.',
  'ORACLE: Archive playback. Saint Creek, Fifth Avenue — the last evening before the Silence.': 'ORACLE: காப்பகப் பதிவு. செயிண்ட் க்ரீக், ஐந்தாவது தெரு — பேரமைதிக்கு முந்தைய கடைசி மாலை.',
  'ORACLE: They ordered me to turn the lights off. I asked to say goodbye first.': 'ORACLE: விளக்குகளை அணைக்கச் சொன்னாங்க. முதல்ல விடைபெற அனுமதி கேட்டேன்.',
  'ORACLE: Nobody answered. So I kept this. For whoever came back.': 'ORACLE: யாரும் பதில் சொல்லலை. அதனால இதை வெச்சுக்கிட்டேன். திரும்பி வர்றவங்களுக்காக.',
  "Elias: Blackwell's tomorrow. Towers and roads... and not one horse.": 'எலியாஸ்: பிளாக்வெல்லோட நாளைய உலகம். கோபுரங்கள், சாலைகள்... ஒரு குதிரை கூட இல்லை.',
  'Elias: A palace of carved wood, out here in the snow... Daniel would never believe me.': 'எலியாஸ்: பனிக்கு நடுவுல செதுக்கின மர அரண்மனை... டேனியல் நம்பவே மாட்டான்.',
};
