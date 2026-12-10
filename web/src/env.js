// Sky dome, sun/moon lighting, day-night cycle, weather (clear / overcast / rain / fog).
import * as THREE from '../vendor/three.module.min.js';
import { clamp, lerp, smoothstep, G } from './util.js';

const DAY_SECONDS = 3600; // one full day-night cycle = one real hour
const C = (h) => new THREE.Color(h);
const SKY = {
  dayTop: C(0x3f78bf), dayHor: C(0xbfd5e2), duskTop: C(0x4b5d8c), duskHor: C(0xf09a58),
  nightTop: C(0x081022), nightHor: C(0x26324a), grey: C(0x8a9299),
};
export const env = { hour: 16.5, weather: 'clear', wTarget: 'clear', rain: 0, fogK: 0, cloud: 0, nextW: 240, night: 0, sunDir: new THREE.Vector3() };

let sky, sun, hemi, stars, rain, scene, viewFar = 600;
export function initEnv(sc, quality) {
  scene = sc;
  viewFar = quality === 'low' ? 320 : quality === 'high' ? 820 : 600;
  sky = new THREE.Mesh(new THREE.SphereGeometry(1400, 24, 12), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: C(0) }, hor: { value: C(0) }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: C(0xfff1c0) }, sunK: { value: 1 } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top; uniform vec3 hor; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunK; varying vec3 vP;
      void main(){ float h = clamp(vP.y, 0.0, 1.0); vec3 c = mix(hor, top, pow(h, 0.55));
        float s = max(dot(vP, normalize(sunDir)), 0.0); c += sunCol * (pow(s, 600.0) * 3.0 + pow(s, 10.0) * 0.35) * sunK;
        if (vP.y < 0.0) c = mix(hor, hor * 0.6, clamp(-vP.y * 4.0, 0.0, 1.0));
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  sky.renderOrder = -1; sc.add(sky);
  hemi = new THREE.HemisphereLight(0xbcd3ff, 0x5a4a32, 1); sc.add(hemi);
  sun = new THREE.DirectionalLight(0xfff0d0, 3);
  if (quality !== 'low') {
    sun.castShadow = true; const s = quality === 'high' ? 4096 : 2048; sun.shadow.mapSize.set(s, s);
    const cam = sun.shadow.camera; cam.left = cam.bottom = -70; cam.right = cam.top = 70; cam.near = 1; cam.far = 400; sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  }
  sc.add(sun); sc.add(sun.target);
  const sp = []; for (let i = 0; i < 1500; i++) { const v = new THREE.Vector3().randomDirection(); if (v.y < 0.05) v.y = -v.y + 0.05; v.normalize().multiplyScalar(1300); sp.push(v.x, v.y, v.z); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 2, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
  sc.add(stars);
  const rp = new Float32Array(2400 * 6);
  for (let i = 0; i < 2400; i++) { const x = (Math.random() - 0.5) * 70, y = Math.random() * 40, z = (Math.random() - 0.5) * 70; rp.set([x, y, z, x + 0.05, y - 0.9, z], i * 6); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.BufferAttribute(rp, 3));
  rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xaab8c8, transparent: true, opacity: 0 })); rain.frustumCulled = false; sc.add(rain);
  sc.fog = new THREE.Fog(0xbfd5e2, 60, viewFar);
}

const WEATHERS = ['clear', 'clear', 'clear', 'overcast', 'overcast', 'rain', 'fog'];
export function setWeather(w) { env.wTarget = w; }
export function updateEnv(dt, focus) {
  env.hour = (env.hour + (dt * 24) / DAY_SECONDS) % 24;
  env.nextW -= dt;
  if (env.nextW <= 0) { env.nextW = 180 + Math.random() * 240; env.wTarget = WEATHERS[(Math.random() * WEATHERS.length) | 0]; }
  const tw = env.wTarget;
  env.rain = lerp(env.rain, tw === 'rain' ? 1 : 0, dt * 0.15);
  env.fogK = lerp(env.fogK, tw === 'fog' ? 1 : tw === 'rain' ? 0.45 : 0, dt * 0.15);
  env.cloud = lerp(env.cloud, tw === 'clear' ? 0 : 1, dt * 0.15);
  env.weather = env.rain > 0.5 ? 'rain' : env.fogK > 0.5 ? 'fog' : env.cloud > 0.5 ? 'overcast' : 'clear';

  const ang = ((env.hour - 6) / 12) * Math.PI;
  env.sunDir.set(Math.cos(ang), Math.sin(ang), 0.38).normalize();
  const e = env.sunDir.y, day = smoothstep(-0.12, 0.3, e), dusk = clamp(1 - Math.abs(e - 0.03) / 0.22, 0, 1);
  env.night = 1 - smoothstep(-0.15, 0.08, e);
  const top = SKY.nightTop.clone().lerp(SKY.dayTop, day).lerp(SKY.duskTop, dusk * 0.55);
  const hor = SKY.nightHor.clone().lerp(SKY.dayHor, day).lerp(SKY.duskHor, dusk * 0.75);
  const g = env.cloud * 0.7 + env.fogK * 0.3;
  top.lerp(SKY.grey.clone().multiplyScalar(0.2 + day * 0.7), g); hor.lerp(SKY.grey.clone().multiplyScalar(0.25 + day * 0.75), g);
  const u = sky.material.uniforms; u.top.value.copy(top); u.hor.value.copy(hor); u.sunDir.value.copy(env.sunDir); u.sunK.value = (1 - env.cloud * 0.85) * smoothstep(-0.1, 0.05, e);
  scene.fog.color.copy(hor);
  scene.fog.near = lerp(60, 8, env.fogK); scene.fog.far = lerp(viewFar, 110, env.fogK) * (1 - env.rain * 0.3);
  const moon = e < 0;
  sun.color.setHSL(0.09, lerp(0.2, 0.75, dusk), lerp(0.75, 0.62, dusk));
  sun.intensity = (moon ? 1.2 * smoothstep(0, 0.3, -e) : 3.2 * smoothstep(-0.02, 0.15, e)) * (1 - env.cloud * 0.6);
  if (moon) sun.color.set(0x8fa6d8);
  // nights stay readable: a cool moonlit fill instead of the near-black sky colour
  hemi.intensity = lerp(0.62, 1.15, day) * (1 - env.cloud * 0.25) + 0.1; // darker nights; lamps carry the light
  hemi.color.copy(top).lerp(C(0xffffff), 0.35).lerp(C(0x7d90b8), env.night * 0.6);
  stars.material.opacity = env.night * (1 - env.cloud);
  const p = G.player ? G.player.pos : new THREE.Vector3();
  const L = moon ? env.sunDir.clone().negate() : env.sunDir;
  sun.position.set(p.x + L.x * 150, p.y + Math.max(L.y, 0.15) * 150, p.z + L.z * 150); sun.target.position.copy(p);
  sky.position.copy(G.camera ? G.camera.position : p); stars.position.copy(sky.position);
  rain.position.set(p.x, p.y - 5, p.z);
  rain.material.opacity = env.rain * 0.55;
  if (env.rain > 0.02) { const a = rain.geometry.attributes.position.array, fall = dt * 28; for (let i = 0; i < a.length; i += 6) { a[i + 1] -= fall; a[i + 4] -= fall; if (a[i + 1] < -5) { a[i + 1] += 45; a[i + 4] += 45; } } rain.geometry.attributes.position.needsUpdate = true; }
  rain.visible = env.rain > 0.02;
  return env;
}
// how well NPCs can see: 1 = clear day, lower at night / in fog / rain
export const visibility = () => clamp((1 - env.night * 0.55) * (1 - env.fogK * 0.5) * (1 - env.rain * 0.25), 0.25, 1);
export const clockText = () => { const h = Math.floor(env.hour), m = Math.floor((env.hour % 1) * 60); return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
