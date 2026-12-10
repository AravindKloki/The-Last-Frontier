// Procedural low-poly characters, horses and wildlife, with hand-written animation rigs.
// Animation is fully procedural: every pose is a target that joints ease toward (critically damped), stride
// frequency follows ground speed so feet don't skate, and secondary motion (breathing, hip sway, counter-twist,
// turn lean, head look, flinch) is layered on top. Surfaces use model-space cloth/hide detail from tex.js.
import * as THREE from '../vendor/three.module.min.js';
import { vlight } from './lights.js';
import { mat } from './world.js';
import { lerp, damp, clamp, angDiff } from './util.js';

const cap = (r, l) => new THREE.CapsuleGeometry(r, l, 3, 8);
const GEO = {
  limb: cap(0.075, 0.3), fore: cap(0.065, 0.28), thigh: cap(0.095, 0.34), shin: cap(0.08, 0.34),
  head: new THREE.SphereGeometry(0.13, 14, 12), box: new THREE.BoxGeometry(1, 1, 1),
  brim: new THREE.CylinderGeometry(0.24, 0.24, 0.025, 18), crown: new THREE.CylinderGeometry(0.115, 0.13, 0.14, 14),
  hand: new THREE.SphereGeometry(0.055, 8, 6), torso: cap(0.2, 0.3), rbox: new THREE.CapsuleGeometry(0.5, 0.01, 2, 8),
};
function part(geo, color, parent, x, y, z, zone, sx = 1, sy = 1, sz = 1, kind = 'cloth') {
  const m = new THREE.Mesh(geo, mat(color, kind, true)); m.position.set(x, y, z); m.scale.set(sx, sy, sz);
  m.castShadow = true; m.userData.zone = zone; parent.add(m); return m;
}
const grp = (parent, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; };

const LANTERN_GLOW = new THREE.MeshBasicMaterial({ color: 0xffc070 });
const LANTERNS = [];
// lanterns come on as night falls and swing with the stride; the player's own lantern burns brighter
export function updateLanterns(night, t, player, playerOff) {
  const on = night > 0.35, k = Math.min(1, (night - 0.35) / 0.25);
  for (let i = LANTERNS.length - 1; i >= 0; i--) {
    const L = LANTERNS[i], r = L.root.userData.rig;
    if (!r) continue;
    const lit = on && !r.down && L.root.parent && !(playerOff && L.root === player);
    L.g.visible = !!lit;
    if (!lit) { L.lamp.intensity = 0; continue; }
    const mine = L.root === player;
    L.lamp.intensity = (mine ? 22 : 8) * k * (0.9 + 0.1 * Math.sin(t * 13 + i) * Math.sin(t * 7.3 + i * 2));
    L.lamp.distance = mine ? 40 : 24; L.lamp.decay = 1; // gentle falloff: a wide warm pool, not a hot spot
    L.lan.rotation.x = Math.sin(r.phase * 2) * 0.22 * Math.min(1, r.sp / 3); L.lan.rotation.z = Math.sin(r.phase) * 0.1 * Math.min(1, r.sp / 3);
  }
}
export function makeHuman(o = {}) {
  const c = { skin: 0xc99a74, shirt: 0x8a7f6a, coat: 0x4a3b2c, pants: 0x3d3a36, hat: 0x3a2c20, boots: 0x2a1d14, ...o };
  const root = new THREE.Group(), body = grp(root, 0, 0, 0), hips = grp(body, 0, 0.95, 0), spine = grp(hips, 0, 0.05, 0), chest = grp(spine, 0, 0, 0);
  part(GEO.box, c.pants, hips, 0, 0, 0, 'body', 0.36, 0.18, 0.22);
  part(GEO.box, c.shirt, chest, 0, 0.3, 0, 'body', 0.38, 0.52, 0.22);
  part(GEO.box, c.pants === 0x3d3a36 ? 0x4a3420 : 0x3a2a1a, hips, 0, 0.07, 0, 'body', 0.38, 0.05, 0.24, 'grain'); // belt
  if (c.coat) {
    part(GEO.box, c.coat, chest, 0, 0.28, -0.005, 'body', 0.44, 0.56, 0.26);
    for (const s of [-1, 1]) part(GEO.box, c.coat, chest, s * 0.12, 0.42, 0.13, 'body', 0.1, 0.24, 0.02); // lapels
  }
  const skirt = grp(hips, 0, 0.02, -0.02);
  if (c.coat) part(GEO.box, c.coat, skirt, 0, -0.22, -0.02, 'body', 0.42, 0.44, 0.24);
  const neck = grp(chest, 0, 0.62, 0), head = grp(neck, 0, 0.1, 0);
  part(GEO.box, c.skin, neck, 0, 0.02, 0, 'head', 0.1, 0.1, 0.1, 'skin');
  part(GEO.head, c.skin, head, 0, 0.04, 0, 'head', 1, 1.06, 1, 'skin');
  part(GEO.box, c.skin, head, 0, 0.03, 0.12, 'head', 0.035, 0.05, 0.04, 'skin'); // nose
  for (const s of [-1, 1]) part(GEO.box, 0x1a1410, head, s * 0.045, 0.07, 0.118, 'head', 0.022, 0.014, 0.01, 'grain'); // eyes
  const hat = grp(head, 0, 0, 0);
  if (c.hat) { part(GEO.brim, c.hat, hat, 0, 0.13, 0, 'hat', 1, 1, 1, 'grain'); part(GEO.crown, c.hat, hat, 0, 0.21, 0, 'hat', 1, 1, 1, 'grain'); part(GEO.box, 0x1a1410, hat, 0, 0.16, 0, 'hat', 0.235, 0.03, 0.26, 'grain'); }
  if (c.beard) part(GEO.box, c.beard, head, 0, -0.04, 0.08, 'head', 0.16, 0.1, 0.06, 'grain');
  if (c.hair) part(GEO.box, c.hair, head, 0, 0.05, -0.08, 'head', 0.25, 0.26, 0.12, 'grain');
  const arm = (s) => {
    const sh = grp(chest, s * 0.25, 0.53, 0); part(GEO.limb, c.coat || c.shirt, sh, 0, -0.16, 0, 'limb');
    const el = grp(sh, 0, -0.33, 0); part(GEO.fore, c.coat || c.shirt, el, 0, -0.14, 0, 'limb');
    const hand = grp(el, 0, -0.32, 0); part(GEO.hand, c.skin, hand, 0, 0, 0, 'limb', 1, 1.15, 1.2, 'skin');
    return { sh, el, hand };
  };
  const leg = (s) => {
    const hp = grp(hips, s * 0.11, -0.05, 0); part(GEO.thigh, c.pants, hp, 0, -0.2, 0, 'limb');
    const kn = grp(hp, 0, -0.42, 0); part(GEO.shin, c.pants, kn, 0, -0.2, 0, 'limb');
    const ft = grp(kn, 0, -0.43, 0); part(GEO.box, c.boots, ft, 0, 0, 0.04, 'limb', 0.12, 0.1, 0.27, 'grain'); part(GEO.box, c.boots, kn, 0, -0.3, 0, 'limb', 0.13, 0.2, 0.15, 'grain');
    return { hp, kn, ft };
  };
  const L = arm(-1), R = arm(1), LL = leg(-1), RL = leg(1);
  // holstered sidearm on the right hip, drawn into the hand when needed
  const holster = grp(hips, 0.22, -0.08, 0.02); part(GEO.box, 0x3a2414, holster, 0, -0.06, 0, 'body', 0.06, 0.2, 0.1, 'grain');
  const gun = grp(R.hand, 0, -0.03, 0.05);
  part(GEO.box, 0x2b2b2e, gun, 0, 0, 0.12, 'limb', 0.04, 0.06, 0.26, 'metal'); part(GEO.box, 0x5a3a22, gun, 0, -0.06, 0, 'limb', 0.04, 0.12, 0.06, 'grain');
  const rifle = grp(R.hand, 0, -0.03, 0.05);
  part(GEO.box, 0x2b2b2e, rifle, 0, 0.02, 0.35, 'limb', 0.035, 0.05, 0.75, 'metal'); part(GEO.box, 0x6a4426, rifle, 0, -0.02, -0.12, 'limb', 0.05, 0.1, 0.36, 'grain');
  const knife = grp(R.hand, 0, -0.03, 0.02); part(GEO.box, 0xc9cdd0, knife, 0, 0, 0.14, 'limb', 0.015, 0.04, 0.22, 'metal');
  gun.visible = rifle.visible = knife.visible = false;
  const muzzle = vlight(0xffc070, 0, 8, 2); muzzle.position.set(0, 0, 0.5); R.hand.add(muzzle);
  // a tin lantern on the left hip, lit at night (updateLanterns): everyone who walks the dark carries one
  const lantern = grp(hips, -0.25, -0.02, 0.06), lan = grp(lantern, 0, -0.16, 0);
  part(GEO.box, 0x2a2622, lantern, 0, -0.02, 0, 'body', 0.015, 0.06, 0.015, 'metal'); // hook
  part(GEO.box, 0x2a2622, lan, 0, 0.09, 0, 'body', 0.11, 0.025, 0.11, 'metal'); part(GEO.box, 0x2a2622, lan, 0, -0.09, 0, 'body', 0.12, 0.03, 0.12, 'metal');
  const glass = new THREE.Mesh(GEO.box, LANTERN_GLOW); glass.scale.set(0.09, 0.15, 0.09); lan.add(glass);
  const lamp = vlight(0xffb25a, 0, 13, 1.6); lan.add(lamp);
  lantern.visible = false; LANTERNS.push({ g: lantern, lan, lamp, root });
  root.userData.rig = { body, hips, spine, chest, neck, head, hat, skirt, L, R, LL, RL, gun, rifle, knife, holster, muzzle, lantern, phase: Math.random() * 6, fall: 0, sp: 0, t: Math.random() * 10, prevYaw: null, lean: 0, look: 0, lookT: 0, lookTgt: 0, fallDir: Math.random() < 0.5 ? 1 : -1, flinch: 0, air: 0 };
  return root;
}

// s: {speed, crouch, aim(0..1), aimPitch, mounted, gait, ridePh, dead, ko, surrender, weapon, draw, melee, injured, lookYaw, flinch, reload, air}
export function animHuman(root, dt, s) {
  const r = root.userData.rig; r.t += dt;
  r.sp = damp(r.sp, s.mounted ? 0 : s.speed || 0, 9, dt);
  const sp = r.sp, run = clamp((sp - 2.5) / 4, 0, 1);
  // stride frequency matched to speed (cycles/s), so each step covers a believable distance
  if (sp > 0.15) r.phase += dt * Math.PI * 2 * (0.62 + sp * 0.12);
  const ph = r.phase, sw = clamp(sp / 4, 0, 1);
  r.gun.visible = s.weapon === 'revolver'; r.rifle.visible = s.weapon === 'rifle'; r.knife.visible = s.weapon === 'knife';
  r.holster.visible = !r.rifle.visible;
  const down = s.dead || s.ko; r.down = down;
  r.fall = damp(r.fall, down ? 1 : 0, down ? 4.5 : 6, dt);
  // turning lean: tilt into the curve proportionally to yaw rate and speed
  const yaw = root.rotation.y; if (r.prevYaw == null) r.prevYaw = yaw;
  const yr = dt > 0 ? angDiff(r.prevYaw, yaw) / dt : 0; r.prevYaw = yaw;
  r.lean = damp(r.lean, clamp(-yr * Math.max(sp, s.mounted ? (s.gait || 0) * 2.5 : 0) * 0.018, -0.28, 0.28), 6, dt);
  r.flinch = Math.max(r.flinch, s.flinch || 0); r.flinch = damp(r.flinch, 0, 7, dt);
  r.air = damp(r.air, s.air ? 1 : 0, 10, dt);
  const breathe = Math.sin(r.t * 1.7) * (1 - sw), shift = Math.sin(r.t * 0.45);

  r.body.rotation.set(-r.fall * 1.5, 0, r.lean + r.fall * 0.25 * r.fallDir);
  r.body.position.y = r.fall * 0.15; r.body.position.z = -r.fall * 0.5;
  // legs: walk/run cycle with knee bend on the passing leg
  const strideA = lerp(0.48, 0.85, run) * sw;
  let tl = -Math.sin(ph) * strideA, tr = Math.sin(ph) * strideA;
  let kl = Math.max(0, Math.sin(ph + 1.1)) * lerp(0.9, 1.6, run) * sw + 0.05, kr = Math.max(0, Math.sin(ph + 1.1 + Math.PI)) * lerp(0.9, 1.6, run) * sw + 0.05;
  let fl = -Math.min(0, Math.sin(ph + 0.4)) * 0.4 * sw, fr = -Math.min(0, Math.sin(ph + 0.4 + Math.PI)) * 0.4 * sw;
  let hz = 0, lean = lerp(0.03, 0.22, run) * sw, hipY = 0.95 + shift * 0.006 * (1 - sw);
  if (sp > 0.15 && !s.mounted && !s.crouch) hipY += (Math.abs(Math.cos(ph)) - 0.6) * lerp(0.035, 0.07, run) * sw;
  if (s.crouch && !s.mounted) { hipY = 0.66; tl -= 0.85; tr -= 0.85; kl += 1.45; kr += 1.45; fl -= 0.5; fr -= 0.5; lean += 0.35; }
  if (r.air > 0.01 && !s.mounted) { tl = lerp(tl, -0.7, r.air); tr = lerp(tr, -0.25, r.air); kl = lerp(kl, 1.3, r.air); kr = lerp(kr, 0.8, r.air); }
  if (s.mounted) { const g = s.gait || 0; hipY = 0.95; tl = tr = -1.25; kl = kr = 1.35; hz = 0.42; lean = 0.05 + g * 0.06 + Math.sin((s.ridePh || 0) * (g >= 3 ? 1 : 2)) * 0.03 * g; fl = fr = 0.3; }
  if (s.surrender || s.injured) { hipY = 0.5; tl = tr = -1.5; kl = kr = 2.3; lean = 0.1; }
  if (down) { tl = 0.1; tr = -0.2; kl = 0.3; kr = 0.5; }
  r.hips.position.y = damp(r.hips.position.y, hipY, 14, dt);
  r.hips.rotation.y = damp(r.hips.rotation.y, s.mounted ? 0 : Math.sin(ph) * 0.12 * sw, 12, dt);
  r.hips.rotation.z = damp(r.hips.rotation.z, s.mounted ? 0 : Math.cos(ph) * 0.045 * sw + shift * 0.02 * (1 - sw), 12, dt);
  r.spine.rotation.x = damp(r.spine.rotation.x, lean - r.flinch * 0.5 + breathe * 0.012, 10, dt);
  r.spine.rotation.y = damp(r.spine.rotation.y, -r.hips.rotation.y * 1.4, 12, dt); // shoulders counter-rotate
  r.chest.scale.set(1 + breathe * 0.012, 1, 1 + breathe * 0.02);
  r.skirt.rotation.x = damp(r.skirt.rotation.x, Math.max(0, -Math.min(tl, tr)) * 0.5 + sp * 0.03, 8, dt);
  r.LL.hp.rotation.set(damp(r.LL.hp.rotation.x, tl, 16, dt), 0, -hz); r.RL.hp.rotation.set(damp(r.RL.hp.rotation.x, tr, 16, dt), 0, hz);
  r.LL.kn.rotation.x = damp(r.LL.kn.rotation.x, kl, 16, dt); r.RL.kn.rotation.x = damp(r.RL.kn.rotation.x, kr, 16, dt);
  r.LL.ft.rotation.x = damp(r.LL.ft.rotation.x, fl, 14, dt); r.RL.ft.rotation.x = damp(r.RL.ft.rotation.x, fr, 14, dt);
  // arms: counter-swing, elbows bend more when running
  const armA = lerp(0.45, 0.8, run) * sw;
  let la = Math.sin(ph) * armA + breathe * 0.02, ra = -Math.sin(ph) * armA + breathe * 0.02, le = -0.18 - lerp(0.2, 1.25, run) * sw, re = le, lz = 0.06, rz = -0.06;
  if (s.mounted) { la = ra = -0.36; le = re = -1.2; lz = 0.24; rz = -0.24; } // both fists together over the withers, holding the reins
  if (s.draw) { ra = -0.2; re = -0.9; }
  if (s.aim > 0.01) {
    // left arm: positive z swings it in across the body; right arm: negative z swings it in
    const pt = s.aimPitch || 0, p = -Math.PI / 2 - pt;
    if (s.weapon === 'rifle') { // stock in the right shoulder, right elbow out, left hand forward under the barrel
      ra = lerp(ra, -0.72 - pt * 0.6, s.aim); re = lerp(re, -1.32 - pt * 0.4, s.aim); rz = lerp(rz, 0.22, s.aim);
      la = lerp(la, -1.3 - pt, s.aim); le = lerp(le, -0.28, s.aim); lz = lerp(lz, 0.5, s.aim);
    } else { // revolver: right arm straight to the target, left hand cupping the grip
      ra = lerp(ra, p, s.aim); re = lerp(re, 0, s.aim); rz = lerp(rz, -0.14, s.aim);
      la = lerp(la, p + 0.12, s.aim * 0.85); le = lerp(le, -0.38, s.aim * 0.85); lz = lerp(lz, 0.55, s.aim * 0.85);
    }
  }
  if (s.reload > 0) { const k = Math.sin(clamp(s.reload, 0, 1) * Math.PI); ra = lerp(ra, -0.9, k); re = lerp(re, -0.9, k); la = lerp(la, -0.8, k); le = lerp(le, -1.3, k); lz = lerp(lz, -0.3, k); }
  if (s.melee > 0) { const k = Math.sin(s.melee * Math.PI); ra = -1.4 - k * 1.2; re = -0.3; rz = -k * 0.6; }
  // idle pastimes (entities.js picks them); they fade out as soon as the character moves
  const ik = s.idle && !s.weapon && !s.mounted ? clamp(1 - sp / 0.6, 0, 1) : 0;
  if (ik > 0) {
    const T = r.t, g = s.idle; let a = [la, ra, le, re, lz, rz];
    if (g === 'talk') a = [-0.25 + Math.sin(T * 2.3) * 0.12, -0.55 + Math.sin(T * 3.1) * 0.3, -0.9 + Math.sin(T * 2.7) * 0.25, -1.25 + Math.sin(T * 4.3) * 0.35, 0.12, -0.2 - Math.max(0, Math.sin(T * 1.7)) * 0.25];
    else if (g === 'listen') a = [0.05, 0.05, -0.25, -0.25, 0.08, -0.08];
    else if (g === 'arms') a = [-0.3, -0.3, -1.35, -1.35, -0.5, 0.5];
    else if (g === 'hips') a = [0.42, 0.42, -0.55, -0.55, -0.12, 0.12]; // hands clasped behind the back
    else if (g === 'scratch') a = [0.02, -2.55, -0.2, -2.05 + Math.sin(T * 11) * 0.12, 0.06, -0.38];
    else if (g === 'work') a = [-0.7, -1.1 + Math.sin(T * 5.5) * 0.65, -1.1, -0.9, 0.1, -0.12];
    else if (g === 'wave') a = [0.03, -2.75, -0.2, -0.5 + Math.sin(T * 10) * 0.45, 0.06, -0.45 + Math.sin(T * 10) * 0.15];
    la = lerp(la, a[0], ik); ra = lerp(ra, a[1], ik); le = lerp(le, a[2], ik); re = lerp(re, a[3], ik); lz = lerp(lz, a[4], ik); rz = lerp(rz, a[5], ik);
    if (g === 'work') r.spine.rotation.x = lerp(r.spine.rotation.x, 0.32 + Math.sin(T * 5.5) * 0.05, ik);
  }
  if (s.surrender) { la = ra = -Math.PI + 0.25; le = re = -0.3; lz = 0.25; rz = -0.25; }
  if (s.injured) { la = -0.5; ra = -0.6; le = re = -1.4; }
  if (down) { la = -0.4; ra = -2.6; le = re = -0.2; lz = 0.6; }
  const ak = s.aim > 0.5 ? 26 : 13;
  r.L.sh.rotation.set(damp(r.L.sh.rotation.x, la, ak, dt), 0, damp(r.L.sh.rotation.z, lz, 14, dt));
  r.R.sh.rotation.set(damp(r.R.sh.rotation.x, ra, ak + 4, dt), 0, damp(r.R.sh.rotation.z, rz, 14, dt));
  r.L.el.rotation.x = damp(r.L.el.rotation.x, le, 14, dt); r.R.el.rotation.x = damp(r.R.el.rotation.x, re, 18, dt);
  // weapons stay level in the hand: cancel the arm's pitch so the barrel points where the character looks (and
  // follows the aim up and down), instead of swinging skyward when the arm comes up
  const armP = r.R.sh.rotation.x + r.R.el.rotation.x, gp = -armP - (s.aim > 0.2 ? (s.aimPitch || 0) * Math.min(1, s.aim) : 0);
  r.gun.rotation.x = gp; r.rifle.rotation.x = gp - 0.15 * Math.min(1, s.aim || 0); // (the rifle's shouldered elbow tips the barrel down a touch) r.rifle.rotation.y = s.weapon === 'rifle' ? -0.18 * (s.aim || 0) : 0;
  // head: aim pitch, idle glances, and look-at toward a point of interest
  if (s.lookYaw != null) r.lookTgt = clamp(s.lookYaw, -1.1, 1.1);
  else if ((r.lookT -= dt) <= 0) { r.lookT = 2 + Math.random() * 4; r.lookTgt = sp < 0.3 && !s.aim ? (Math.random() - 0.5) * 1.1 : 0; }
  r.look = damp(r.look, down ? 0 : r.lookTgt, 4, dt);
  r.head.rotation.y = r.look - r.spine.rotation.y * 0.6;
  r.head.rotation.x = damp(r.head.rotation.x, s.aim > 0.3 ? -(s.aimPitch || 0) * 0.5 : Math.sin(ph * 2) * 0.03 * sw - breathe * 0.02, 10, dt);
  r.muzzle.intensity = Math.max(0, r.muzzle.intensity - dt * 120);
}

// horses.js swaps in a skinned horse body once its model has loaded
export const HORSE_HOOK = { fn: null, anim: null, pending: [] };
export function makeHorse(color = 0x6b4a32, mane = 0x2a1d14) {
  const root = new THREE.Group(), body = grp(root, 0, 0, 0), trunk = grp(body, 0, 1.38, 0);
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 1.25, 4, 12), mat(color, 'skin', true)); torso.rotation.x = Math.PI / 2; torso.castShadow = true; trunk.add(torso);
  part(GEO.rbox, color, trunk, 0, 0.04, 0.55, 'body', 0.86, 0.8, 0.62, 'skin'); part(GEO.rbox, color, trunk, 0, 0.06, -0.6, 'body', 0.88, 0.8, 0.66, 'skin'); // chest & haunch mass
  const neck = grp(trunk, 0, 0.22, 0.78); neck.rotation.x = -0.75;
  part(GEO.box, color, neck, 0, 0.32, 0, 'body', 0.26, 0.8, 0.36, 'skin');
  const maneM = part(GEO.box, mane, neck, 0, 0.36, -0.17, 'body', 0.08, 0.8, 0.1, 'grain');
  const head = grp(neck, 0, 0.72, 0.02); head.rotation.x = 1.6;
  part(GEO.box, color, head, 0, 0.18, 0, 'head', 0.22, 0.56, 0.28, 'skin');
  part(GEO.box, 0x1e1a16, head, 0, 0.44, 0.02, 'head', 0.2, 0.08, 0.26, 'skin'); // muzzle
  const ears = []; for (const s of [-1, 1]) { const e = grp(head, s * 0.07, -0.1, -0.12); part(GEO.box, color, e, 0, 0, 0, 'head', 0.05, 0.12, 0.05, 'skin'); ears.push(e); }
  for (const s of [-1, 1]) part(GEO.box, 0x0e0c0a, head, s * 0.115, 0.08, -0.04, 'head', 0.02, 0.04, 0.04, 'grain');
  part(GEO.box, 0x3a2a1c, trunk, 0, 0.46, 0.05, 'body', 0.5, 0.12, 0.62, 'grain');
  part(GEO.box, 0x6a3a1e, trunk, 0, 0.22, 0.05, 'body', 0.86, 0.4, 0.05, 'grain');
  part(GEO.box, 0x2a1d14, trunk, 0, 0.56, 0.32, 'body', 0.12, 0.1, 0.1, 'grain'); // saddle horn
  const tail = grp(trunk, 0, 0.17, -0.95); part(GEO.box, mane, tail, 0, -0.3, -0.06, 'body', 0.1, 0.7, 0.1, 'grain'); tail.rotation.x = 0.35;
  const legs = [];
  for (const [x, z] of [[-0.2, 0.62], [0.2, 0.62], [-0.2, -0.62], [0.2, -0.62]]) {
    const up = grp(body, x, 1.2, z); part(GEO.box, color, up, 0, -0.27, 0, 'limb', 0.15, 0.56, 0.2, 'skin');
    const lo = grp(up, 0, -0.54, 0); part(GEO.box, color, lo, 0, -0.27, 0, 'limb', 0.11, 0.54, 0.12, 'skin'); part(GEO.box, 0x1e1a16, lo, 0, -0.55, 0.02, 'limb', 0.14, 0.08, 0.16, 'grain');
    legs.push({ up, lo });
  }
  root.userData.rig = { body, trunk, neck, head, tail, ears, mane: maneM, legs, phase: 0, fall: 0, rate: 0, amp: 0, off: [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5], t: Math.random() * 9, prevYaw: null, lean: 0, bob: 0, seat: 0.92 };
  root.userData.color = color;
  if (HORSE_HOOK.fn) HORSE_HOOK.fn(root); else HORSE_HOOK.pending.push(root);
  return root;
}
const GAIT_RATE = [0, 4.6, 7, 7.8, 9.4], GAIT_AMP = [0, 0.32, 0.5, 0.62, 0.82];
const GAIT_OFF = [[0, Math.PI, Math.PI * 0.5, Math.PI * 1.5], [0, Math.PI, Math.PI * 0.5, Math.PI * 1.5], [0, Math.PI, Math.PI, 0], [0, 0.4, Math.PI, Math.PI + 0.4], [0, 0.35, Math.PI - 0.3, Math.PI + 0.1]];
// gait: 0 idle 1 walk 2 trot 3 canter 4 gallop. Gait changes blend: rate, amplitude and leg phase offsets ease over.
export function animHorse(root, dt, speed, gait, opts = {}) {
  const r = root.userData.rig; r.t += dt;
  r.rate = damp(r.rate, GAIT_RATE[gait], 3.5, dt); r.amp = damp(r.amp, GAIT_AMP[gait], 4, dt);
  r.phase += dt * r.rate;
  const go = GAIT_OFF[gait]; for (let i = 0; i < 4; i++) r.off[i] += angDiff(r.off[i], go[i]) * (1 - Math.exp(-4 * dt));
  const p = r.phase, amp = r.amp, fast = clamp((r.rate - 6.8) / 2, 0, 1);
  r.legs.forEach((l, i) => {
    const a = Math.sin(p + r.off[i]) * amp;
    l.up.rotation.x = damp(l.up.rotation.x, a, 18, dt);
    l.lo.rotation.x = damp(l.lo.rotation.x, (i < 2 ? -1 : 1) * Math.max(0, Math.sin(p + r.off[i] + 1.3)) * amp * 1.35, 18, dt);
  });
  // body: two bounces per stride at walk/trot, one rocking bound at canter/gallop
  const bob = Math.abs(Math.sin(p * (fast > 0.5 ? 1 : 2))) * amp * lerp(0.08, 0.14, fast);
  r.bob = damp(r.bob, bob, 16, dt); r.body.position.y = r.bob;
  const yaw = root.rotation.y; if (r.prevYaw == null) r.prevYaw = yaw;
  const yr = dt > 0 ? angDiff(r.prevYaw, yaw) / dt : 0; r.prevYaw = yaw;
  r.lean = damp(r.lean, clamp(-yr * speed * 0.02, -0.22, 0.22), 5, dt);
  r.fall = damp(r.fall, opts.rear ? 1 : 0, 5, dt);
  r.body.rotation.set(-r.fall * 0.6 + Math.sin(p) * 0.045 * fast * amp, 0, r.lean);
  const breathe = Math.sin(r.t * 1.4) * (1 - clamp(r.rate / 4, 0, 1));
  r.trunk.scale.set(1 + breathe * 0.015, 1 + breathe * 0.01, 1);
  // head and neck pump with the stride; graze lowers the head
  const graze = opts.graze ? 1 : 0;
  const nod = fast > 0.5 ? Math.sin(p + 0.6) * 0.12 * amp : Math.sin(p * 2) * 0.1 * amp;
  r.neck.rotation.x = damp(r.neck.rotation.x, -0.75 - fast * 0.22 + graze * 1.55 + nod + breathe * 0.02, graze ? 2 : 6, dt);
  r.head.rotation.x = 1.6 + (graze ? -0.4 + Math.sin(r.t * 3) * 0.06 : 0);
  r.tail.rotation.x = damp(r.tail.rotation.x, 0.35 + amp * 0.9 + Math.sin(p * 0.5 + 1) * 0.06, 6, dt);
  r.tail.rotation.z = Math.sin(r.t * 1.3) * 0.18 * (1 - fast) + Math.sin(r.t * 7.1) * 0.03;
  r.ears.forEach((e, i) => { e.rotation.x = Math.sin(r.t * 0.7 + i * 2) * 0.25 - fast * 0.5; });
  r.mane.rotation.z = Math.sin(p * 2) * 0.05 * amp;
  if (r.real) HORSE_HOOK.anim(root, dt, speed, gait, opts);
}

export function makeAnimal(kind) {
  const root = new THREE.Group(), body = grp(root, 0, 0, 0);
  const wolf = kind === 'wolf', c = wolf ? 0x6b6660 : 0x8a6440, h = wolf ? 0.62 : 0.95, len = wolf ? 0.9 : 1.1;
  const trunk = grp(body, 0, h, 0);
  part(GEO.rbox, c, trunk, 0, 0, 0, 'body', wolf ? 0.34 : 0.4, wolf ? 0.36 : 0.44, len * 1.05, 'skin');
  if (!wolf) part(GEO.box, 0xe8e0d0, trunk, 0, -0.17, 0, 'body', 0.26, 0.08, len * 0.8, 'skin'); // pale belly
  else part(GEO.rbox, 0x8a847c, trunk, 0, 0.04, len * 0.3, 'body', 0.4, 0.42, 0.45, 'skin'); // ruff
  const neck = grp(trunk, 0, 0.1, len / 2); neck.rotation.x = wolf ? -1.2 : -0.5;
  part(GEO.box, c, neck, 0, 0.22, 0, 'body', 0.18, 0.45, 0.2, 'skin');
  const head = grp(neck, 0, 0.45, 0); head.rotation.x = wolf ? 1.2 : 1.1;
  part(GEO.box, c, head, 0, 0.12, 0, 'head', 0.18, 0.36, 0.2, 'skin');
  part(GEO.box, 0x15120f, head, 0, 0.31, 0.02, 'head', 0.07, 0.04, 0.07, 'grain'); // nose
  if (!wolf) for (const s of [-1, 1]) { const a = part(GEO.box, 0x5a4430, head, s * 0.12, -0.05, -0.15, 'head', 0.03, 0.03, 0.4, 'grain'); a.rotation.set(-0.6, 0, s * 0.5); }
  else for (const s of [-1, 1]) part(GEO.box, c, head, s * 0.06, -0.06, -0.1, 'head', 0.05, 0.1, 0.05, 'skin');
  const tail = grp(trunk, 0, 0.05, -len / 2 - 0.02);
  part(GEO.box, wolf ? c : 0xe8e0d0, tail, 0, 0, -0.18, 'body', 0.08, 0.1, wolf ? 0.5 : 0.12, 'skin');
  tail.rotation.x = wolf ? 0.7 : -0.3;
  const legs = [];
  for (const [x, z] of [[-0.12, len * 0.4], [0.12, len * 0.4], [-0.12, -len * 0.4], [0.12, -len * 0.4]]) {
    const up = grp(body, x, h - 0.1, z); part(GEO.box, c, up, 0, -(h - 0.1) * 0.25, 0, 'limb', 0.08, (h - 0.1) * 0.5, 0.09, 'skin');
    const lo = grp(up, 0, -(h - 0.1) * 0.5, 0); part(GEO.box, c, lo, 0, -(h - 0.1) * 0.25, 0, 'limb', 0.06, (h - 0.1) * 0.5, 0.07, 'skin');
    legs.push({ up, lo });
  }
  root.userData.rig = { body, trunk, neck, head, tail, legs, phase: 0, fall: 0, sp: 0, t: Math.random() * 9, wolf };
  return root;
}
export function animAnimal(root, dt, speed, dead, graze) {
  const r = root.userData.rig; r.t += dt;
  r.sp = damp(r.sp, dead ? 0 : speed, 8, dt);
  const sp = r.sp, run = clamp((sp - 3) / 6, 0, 1);
  r.phase += dt * Math.PI * 2 * (sp < 0.15 ? 0 : 0.9 + sp * 0.16);
  const amp = clamp(sp / 6, 0, 1) * lerp(0.55, 0.9, run), p = r.phase;
  r.legs.forEach((l, i) => {
    const o = run > 0.5 ? (i < 2 ? 0 : Math.PI) + (i % 2) * 0.3 : (i === 0 || i === 3 ? 0 : Math.PI);
    l.up.rotation.x = damp(l.up.rotation.x, Math.sin(p + o) * amp, 16, dt);
    l.lo.rotation.x = damp(l.lo.rotation.x, (i < 2 ? -1 : 1) * Math.max(0, Math.sin(p + o + 1.2)) * amp * 1.2, 16, dt);
  });
  r.body.position.y = Math.abs(Math.sin(p * (run > 0.5 ? 1 : 2))) * amp * 0.08;
  r.trunk.rotation.x = Math.sin(p) * 0.06 * run;
  const breathe = Math.sin(r.t * 2.2) * (1 - clamp(sp, 0, 1));
  r.trunk.scale.set(1 + breathe * 0.02, 1 + breathe * 0.02, 1);
  r.neck.rotation.x = damp(r.neck.rotation.x, graze ? 0.6 : (r.wolf ? -1.2 + run * 0.4 : -0.5) + Math.sin(p * 2) * 0.05 * amp, 3, dt);
  r.head.rotation.y = graze ? Math.sin(r.t * 0.9) * 0.2 : damp(r.head.rotation.y, 0, 4, dt);
  r.tail.rotation.y = r.wolf ? Math.sin(r.t * (sp > 1 ? 9 : 3)) * (sp > 1 ? 0.15 : 0.35) : Math.sin(r.t * 4) * 0.25 * (1 - run);
  r.fall = damp(r.fall, dead ? 1 : 0, 5, dt); r.body.rotation.z = r.fall * 1.5; r.body.position.y -= r.fall * 0.3;
}
