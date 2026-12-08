// Procedural low-poly characters, horses and wildlife, with hand-written animation rigs.
import * as THREE from '../vendor/three.module.min.js';
import { mat } from './world.js';
import { lerp, damp } from './util.js';

const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 8);
const GEO = {
  limb: cap(0.075, 0.3), fore: cap(0.065, 0.28), thigh: cap(0.095, 0.34), shin: cap(0.08, 0.34),
  head: new THREE.SphereGeometry(0.13, 12, 10), box: new THREE.BoxGeometry(1, 1, 1),
  brim: new THREE.CylinderGeometry(0.24, 0.24, 0.025, 16), crown: new THREE.CylinderGeometry(0.115, 0.13, 0.14, 12),
  hand: new THREE.SphereGeometry(0.055, 8, 6),
};
function part(geo, color, parent, x, y, z, zone, sx = 1, sy = 1, sz = 1) {
  const m = new THREE.Mesh(geo, mat(color)); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.userData.zone = zone; parent.add(m); return m;
}
const grp = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

export function makeHuman(o = {}) {
  const c = { skin: 0xc99a74, shirt: 0x8a7f6a, coat: 0x4a3b2c, pants: 0x3d3a36, hat: 0x3a2c20, boots: 0x2a1d14, ...o };
  const root = new THREE.Group(), body = grp(root, 0, 0, 0), hips = grp(body, 0, 0.95, 0), spine = grp(hips, 0, 0.05, 0);
  part(GEO.box, c.pants, hips, 0, 0, 0, 'body', 0.36, 0.18, 0.22);
  part(GEO.box, c.shirt, spine, 0, 0.3, 0, 'body', 0.38, 0.52, 0.22);
  if (c.coat) { part(GEO.box, c.coat, spine, 0, 0.28, -0.005, 'body', 0.44, 0.56, 0.26); part(GEO.box, c.coat, hips, 0, -0.2, -0.04, 'body', 0.42, 0.42, 0.24); }
  const neck = grp(spine, 0, 0.64, 0), head = grp(neck, 0, 0.1, 0);
  part(GEO.head, c.skin, head, 0, 0.04, 0, 'head');
  if (c.hat) { part(GEO.brim, c.hat, head, 0, 0.13, 0, 'head'); part(GEO.crown, c.hat, head, 0, 0.21, 0, 'head'); }
  if (c.beard) part(GEO.box, c.beard, head, 0, -0.04, 0.08, 'head', 0.16, 0.1, 0.06);
  const arm = (s) => {
    const sh = grp(spine, s * 0.25, 0.53, 0); part(GEO.limb, c.coat || c.shirt, sh, 0, -0.16, 0, 'limb');
    const el = grp(sh, 0, -0.33, 0); part(GEO.fore, c.coat || c.shirt, el, 0, -0.14, 0, 'limb');
    const hand = grp(el, 0, -0.32, 0); part(GEO.hand, c.skin, hand, 0, 0, 0, 'limb');
    return { sh, el, hand };
  };
  const leg = (s) => {
    const hp = grp(hips, s * 0.11, -0.05, 0); part(GEO.thigh, c.pants, hp, 0, -0.2, 0, 'limb');
    const kn = grp(hp, 0, -0.42, 0); part(GEO.shin, c.pants, kn, 0, -0.2, 0, 'limb');
    part(GEO.box, c.boots, kn, 0, -0.43, 0.04, 'limb', 0.12, 0.1, 0.26); return { hp, kn };
  };
  const L = arm(-1), R = arm(1), LL = leg(-1), RL = leg(1);
  // weapons held in the right hand
  const gun = grp(R.hand, 0, -0.03, 0.05);
  part(GEO.box, 0x2b2b2e, gun, 0, 0, 0.12, 'limb', 0.04, 0.06, 0.26); part(GEO.box, 0x5a3a22, gun, 0, -0.06, 0, 'limb', 0.04, 0.12, 0.06);
  const rifle = grp(R.hand, 0, -0.03, 0.05);
  part(GEO.box, 0x2b2b2e, rifle, 0, 0.02, 0.35, 'limb', 0.035, 0.05, 0.75); part(GEO.box, 0x6a4426, rifle, 0, -0.02, -0.12, 'limb', 0.05, 0.1, 0.36);
  const knife = grp(R.hand, 0, -0.03, 0.02); part(GEO.box, 0xc9cdd0, knife, 0, 0, 0.14, 'limb', 0.015, 0.04, 0.22);
  gun.visible = rifle.visible = knife.visible = false;
  const muzzle = new THREE.PointLight(0xffc070, 0, 8, 2); muzzle.position.set(0, 0, 0.5); R.hand.add(muzzle);
  root.userData.rig = { body, hips, spine, head, L, R, LL, RL, gun, rifle, knife, muzzle, phase: Math.random() * 6, fall: 0 };
  return root;
}

// s: {speed, crouch, aim(0..1), aimPitch, mounted, dead, ko, surrender, weapon, draw, melee, injured}
export function animHuman(root, dt, s) {
  const r = root.userData.rig, sp = s.speed || 0;
  r.phase += dt * (sp < 0.2 ? 0 : 1.6 + sp * 1.05);
  const ph = r.phase, sw = Math.min(sp / 4.5, 1.1);
  r.gun.visible = s.weapon === 'revolver'; r.rifle.visible = s.weapon === 'rifle'; r.knife.visible = s.weapon === 'knife';
  const down = s.dead || s.ko;
  r.fall = damp(r.fall, down ? 1 : 0, 6, dt);
  r.body.rotation.x = -r.fall * 1.5; r.body.position.y = r.fall * 0.15; r.body.position.z = -r.fall * 0.5;
  let hipY = 0.95, tl = -Math.sin(ph) * 0.7 * sw, tr = Math.sin(ph) * 0.7 * sw;
  let kl = Math.max(0, Math.sin(ph + 1.2)) * 1.1 * sw, kr = Math.max(0, Math.sin(ph + 1.2 + Math.PI)) * 1.1 * sw;
  let hz = 0, lean = sp > 5 ? 0.18 : sp * 0.02;
  if (s.crouch && !s.mounted) { hipY = 0.66; tl -= 0.9; tr -= 0.9; kl += 1.5; kr += 1.5; lean += 0.35; }
  if (s.mounted) { hipY = 0.95; tl = tr = -1.25; kl = kr = 1.35; hz = 0.42; lean = 0.05; }
  if (s.surrender || s.injured) { hipY = 0.5; tl = tr = -1.5; kl = kr = 2.3; lean = 0.1; }
  if (sp > 0.2 && !s.mounted && !s.crouch) hipY += Math.abs(Math.sin(ph)) * 0.04 * sw;
  r.hips.position.y = damp(r.hips.position.y, hipY, 14, dt);
  r.spine.rotation.x = damp(r.spine.rotation.x, lean, 10, dt);
  r.LL.hp.rotation.set(damp(r.LL.hp.rotation.x, tl, 14, dt), 0, -hz); r.RL.hp.rotation.set(damp(r.RL.hp.rotation.x, tr, 14, dt), 0, hz);
  r.LL.kn.rotation.x = damp(r.LL.kn.rotation.x, kl, 14, dt); r.RL.kn.rotation.x = damp(r.RL.kn.rotation.x, kr, 14, dt);
  // arms
  let la = Math.sin(ph) * 0.6 * sw, ra = -Math.sin(ph) * 0.6 * sw, le = -0.25 - sw * 0.3, re = -0.25 - sw * 0.3, lz = 0, rz = 0;
  if (s.mounted) { la = ra = -0.7; le = re = -0.6; }
  if (s.draw) { ra = -0.2; re = -0.9; }
  if (s.aim > 0.01) {
    const p = -Math.PI / 2 - (s.aimPitch || 0);
    ra = lerp(ra, p, s.aim); re = lerp(re, 0, s.aim); rz = lerp(0, -0.05, s.aim);
    if (s.weapon === 'rifle') { la = lerp(la, p + 0.25, s.aim); le = lerp(le, -0.6, s.aim); lz = lerp(0, -0.55, s.aim); }
  }
  if (s.melee > 0) { const k = Math.sin(s.melee * Math.PI); ra = -1.4 - k * 1.2; re = -0.3; rz = -k * 0.6; }
  if (s.surrender) { la = ra = -Math.PI + 0.25; le = re = -0.3; lz = 0.25; rz = -0.25; }
  if (s.injured) { la = -0.5; ra = -0.6; le = re = -1.4; }
  r.L.sh.rotation.set(damp(r.L.sh.rotation.x, la, 16, dt), 0, damp(r.L.sh.rotation.z, lz, 16, dt));
  r.R.sh.rotation.set(damp(r.R.sh.rotation.x, ra, 20, dt), 0, damp(r.R.sh.rotation.z, rz, 16, dt));
  r.L.el.rotation.x = damp(r.L.el.rotation.x, le, 14, dt); r.R.el.rotation.x = damp(r.R.el.rotation.x, re, 18, dt);
  r.head.rotation.x = s.aim > 0.3 ? -(s.aimPitch || 0) * 0.5 : 0;
  r.muzzle.intensity = Math.max(0, r.muzzle.intensity - dt * 120);
}

export function makeHorse(color = 0x6b4a32, mane = 0x2a1d14) {
  const root = new THREE.Group(), body = grp(root, 0, 0, 0);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.25, 4, 10), mat(color)); torso.rotation.x = Math.PI / 2; torso.position.y = 1.38; torso.castShadow = true; body.add(torso);
  const neck = grp(body, 0, 1.6, 0.78); neck.rotation.x = -0.75;
  part(GEO.box, color, neck, 0, 0.32, 0, 'body', 0.26, 0.8, 0.36);
  part(GEO.box, mane, neck, 0, 0.36, -0.17, 'body', 0.08, 0.8, 0.1);
  const head = grp(neck, 0, 0.72, 0.02); head.rotation.x = 1.6;
  part(GEO.box, color, head, 0, 0.18, 0, 'head', 0.22, 0.56, 0.28);
  for (const s of [-1, 1]) part(GEO.box, color, head, s * 0.07, -0.1, -0.12, 'head', 0.05, 0.12, 0.05);
  part(GEO.box, 0x3a2a1c, body, 0, 1.84, 0.05, 'body', 0.5, 0.12, 0.62);
  part(GEO.box, 0x6a3a1e, body, 0, 1.6, 0.05, 'body', 0.86, 0.4, 0.05);
  const tail = grp(body, 0, 1.55, -0.95); part(GEO.box, mane, tail, 0, -0.3, -0.06, 'body', 0.1, 0.7, 0.1); tail.rotation.x = 0.35;
  const legs = [];
  for (const [x, z] of [[-0.2, 0.62], [0.2, 0.62], [-0.2, -0.62], [0.2, -0.62]]) {
    const up = grp(body, x, 1.2, z); part(GEO.box, color, up, 0, -0.27, 0, 'limb', 0.15, 0.56, 0.2);
    const lo = grp(up, 0, -0.54, 0); part(GEO.box, color, lo, 0, -0.27, 0, 'limb', 0.11, 0.54, 0.12); part(GEO.box, 0x1e1a16, lo, 0, -0.55, 0.02, 'limb', 0.14, 0.08, 0.16);
    legs.push({ up, lo });
  }
  root.userData.rig = { body, neck, head, tail, legs, phase: 0, fall: 0 };
  return root;
}
// gait: 0 idle 1 walk 2 trot 3 canter 4 gallop
export function animHorse(root, dt, speed, gait, opts = {}) {
  const r = root.userData.rig;
  r.phase += dt * (gait === 0 ? 0 : [0, 4.2, 6.5, 7.5, 9][gait]);
  const p = r.phase, amp = [0, 0.35, 0.5, 0.65, 0.85][gait];
  const off = gait === 2 ? [0, Math.PI, Math.PI, 0] : gait >= 3 ? [0, 0.4, Math.PI, Math.PI + 0.4] : [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5];
  r.legs.forEach((l, i) => {
    const a = Math.sin(p + off[i]) * amp;
    l.up.rotation.x = damp(l.up.rotation.x, a, 14, dt);
    l.lo.rotation.x = damp(l.lo.rotation.x, (i < 2 ? -1 : 1) * Math.max(0, Math.sin(p + off[i] + 1.3)) * amp * 1.3, 14, dt);
  });
  r.body.position.y = gait ? Math.abs(Math.sin(p * (gait >= 3 ? 1 : 2))) * 0.06 * gait : 0;
  const graze = opts.graze ? 1 : 0;
  r.neck.rotation.x = damp(r.neck.rotation.x, -0.75 + (gait >= 3 ? -0.25 : 0) + graze * 1.55 + (gait >= 3 ? Math.sin(p) * 0.08 : 0), 4, dt);
  r.tail.rotation.x = 0.35 + gait * 0.12 + Math.sin(p * 0.5 + 1) * 0.05;
  r.fall = damp(r.fall, opts.rear ? 1 : 0, 5, dt); r.body.rotation.x = -r.fall * 0.6;
}

export function makeAnimal(kind) {
  const root = new THREE.Group(), body = grp(root, 0, 0, 0);
  const wolf = kind === 'wolf', c = wolf ? 0x6b6660 : 0x8a6440, h = wolf ? 0.62 : 0.95, len = wolf ? 0.9 : 1.1;
  part(GEO.box, c, body, 0, h, 0, 'body', wolf ? 0.32 : 0.38, wolf ? 0.34 : 0.42, len);
  const neck = grp(body, 0, h + 0.1, len / 2); neck.rotation.x = wolf ? -1.2 : -0.5;
  part(GEO.box, c, neck, 0, 0.22, 0, 'body', 0.18, 0.45, 0.2);
  const head = grp(neck, 0, 0.45, 0); head.rotation.x = wolf ? 1.2 : 1.1;
  part(GEO.box, c, head, 0, 0.12, 0, 'head', 0.18, 0.36, 0.2);
  if (!wolf) for (const s of [-1, 1]) { const a = part(GEO.box, 0x5a4430, head, s * 0.12, -0.05, -0.15, 'head', 0.03, 0.03, 0.4); a.rotation.set(-0.6, 0, s * 0.5); }
  else for (const s of [-1, 1]) part(GEO.box, c, head, s * 0.06, -0.06, -0.1, 'head', 0.05, 0.1, 0.05);
  part(GEO.box, wolf ? c : 0xe8e0d0, body, 0, h + 0.05, -len / 2 - 0.08, 'body', 0.08, 0.1, wolf ? 0.5 : 0.12).rotation.x = wolf ? 0.7 : -0.3;
  const legs = [];
  for (const [x, z] of [[-0.12, len * 0.4], [0.12, len * 0.4], [-0.12, -len * 0.4], [0.12, -len * 0.4]]) {
    const up = grp(body, x, h - 0.1, z); part(GEO.box, c, up, 0, -(h - 0.1) / 2, 0, 'limb', 0.07, h - 0.1, 0.08); legs.push({ up });
  }
  root.userData.rig = { body, neck, legs, phase: 0, fall: 0 };
  return root;
}
export function animAnimal(root, dt, speed, dead, graze) {
  const r = root.userData.rig;
  r.phase += dt * (speed < 0.2 ? 0 : 4 + speed * 0.9);
  const amp = Math.min(speed / 8, 1) * 0.8;
  r.legs.forEach((l, i) => { l.up.rotation.x = Math.sin(r.phase + (i === 0 || i === 3 ? 0 : Math.PI)) * amp; });
  r.neck.rotation.x = damp(r.neck.rotation.x, graze ? 0.6 : (root.userData.wolf ? -1.2 : -0.5), 3, dt);
  r.fall = damp(r.fall, dead ? 1 : 0, 6, dt); r.body.rotation.z = r.fall * 1.5; r.body.position.y = -r.fall * 0.3;
}
