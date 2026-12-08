// Short-lived visual effects: bullet tracers, blood and dust puffs, muzzle flashes, hoof dust.
import * as THREE from '../vendor/three.module.min.js';
import { G } from './util.js';

let scene; const live = [];
const pGeo = new THREE.SphereGeometry(0.08, 5, 4);
const pMat = { blood: new THREE.MeshBasicMaterial({ color: 0x7a0f0f }), dust: new THREE.MeshBasicMaterial({ color: 0x9b8a6a, transparent: true, opacity: 0.8 }), spark: new THREE.MeshBasicMaterial({ color: 0xffd080 }) };
export function initFx(sc) { scene = sc; G.fx = { tracer, burst }; }
export function tracer(a, b, color = 0xfff0c0) {
  const g = new THREE.BufferGeometry().setFromPoints([a, b]);
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.9 }));
  scene.add(l); live.push({ o: l, t: 0.09, max: 0.09, kind: 'line' });
}
export function burst(pos, kind = 'dust', n = 8, power = 3) {
  for (let i = 0; i < n; i++) {
    const m = new THREE.Mesh(pGeo, pMat[kind]); m.position.copy(pos);
    const s = kind === 'dust' ? 1 + Math.random() * 2 : 0.6 + Math.random(); m.scale.setScalar(s);
    scene.add(m);
    live.push({ o: m, t: 0.5 + Math.random() * 0.4, max: 0.9, kind: 'p', v: new THREE.Vector3((Math.random() - 0.5) * power, Math.random() * power, (Math.random() - 0.5) * power), g: kind === 'dust' ? 2 : 9 });
  }
}
export function updateFx(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const f = live[i]; f.t -= dt;
    if (f.kind === 'line') f.o.material.opacity = Math.max(0, f.t / f.max);
    else { f.v.y -= f.g * dt; f.o.position.addScaledVector(f.v, dt); f.o.scale.multiplyScalar(1 + dt * (f.g < 5 ? 1.5 : -0.5)); }
    if (f.t <= 0) { scene.remove(f.o); if (f.kind === 'line') { f.o.geometry.dispose(); f.o.material.dispose(); } live.splice(i, 1); }
  }
}
