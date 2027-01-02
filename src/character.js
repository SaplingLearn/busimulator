// People: one procedural body, its looks, its animation and the material that draws it.
//
// Everything here is made in code (no model files). The same body serves the player (one
// detailed character, animated on the CPU every frame) and the crowds of src/crowd.js (hundreds
// of people in a few draw calls, animated on the GPU from baked clips). Both draw with the same
// shader, so a person looks the same whether it is the player or a passer-by.
//
// THE BODY (reference size 1.75 m, feet at y = 0, facing -z, +x is the body's RIGHT):
//   15 bones: pelvis, chest, head, upper arm / forearm / hand x2, thigh / shin / foot x2.
//   The bind pose stands straight with the arms hanging straight down, every bone unrotated,
//   so a bone's skinning matrix is just  world(pose) x translate(-joint).
//   The skin is a set of low-poly tubes (torso, arms, legs, hands, shoes), a head with its hair
//   (src/character-head.js) and overlays (hair styles, hats, hood, collar, bags, headphones, cup, phone ...). Rings at a
//   joint are shared between the two bones (linear blend skinning), so elbows and knees bend
//   without gaps. Every garment and accessory variant is in the one geometry: a per-vertex part
//   mask is AND-ed with the person's look mask in the vertex shader, and parts that are off
//   collapse to a point. Colours come from 16 per-person colour slots (skin, hair, top, sleeves,
//   trousers, ...) chosen per triangle with a flat varying, so a t-shirt and a long-sleeved
//   jumper are the same triangles with different slot colours.
//   Build (height, shoulder width, hip width, girth) and a puffer-jacket "inflate" are applied
//   in the shader before skinning. There are two look-mask words (PART, PART2): coats, scarves,
//   more bags and backpacks, helmets, bucket hats, bobs and afros, bottles, books and wheeled
//   suitcases are in the second. Folds, seams, knit and denim, the face with eyes that look about and
//   blink, strands of hair: painted in the shader (src/character-paint.js), no picture. Three levels of detail: near, middle and distant (lod 2, a
//   coarse body whose few overlays use summary bits of PART2).
//
// ANIMATION: poses are local bone rotations + the pelvis position. Gaits are generated, not
// keyed: the feet follow planted ground tracks (heel strike, flat, toe-off, then a swing arc)
// and two-bone IK puts the knees where they must be, so a planted foot never slides as long as
// the cycle rate is speed / stride. The pelvis drops when a planted foot would be out of reach.
// Arms swing against the legs, the pelvis and shoulders counter-rotate, the hips drop and sway.
// Idle poses (stand, wait, phone, sit, ride) are short loops of the same kind.
//
// This file imports only three.js, so it also runs under node.

import * as THREE from 'three';
import { atOnce } from './baked.js';
import { SKY_GLSL, skyUniforms } from './look.js';
import { FEET, FOUND, POSE, SIT_TIME } from './poses.js';
import { nowInYear } from './season-choice.js';
import { HEAD_C, HEAD_R, headPoint, buildHead } from './character-head.js';
import { PAINT_PARS, PAINT_MAIN, GLOW, GLOW_ROOM, TOPS, BOTTOMS, STYLE } from './character-paint.js';

// ==== skeleton ===================================================================================
export const BONE = {
  pelvis: 0, chest: 1, head: 2,
  uarmL: 3, farmL: 4, handL: 5, uarmR: 6, farmR: 7, handR: 8,
  thighL: 9, shinL: 10, footL: 11, thighR: 12, shinR: 13, footR: 14,
};
export const BONE_COUNT = 15;
const PARENT = [-1, 0, 1, 1, 3, 4, 1, 6, 7, 0, 9, 10, 0, 12, 13];
const ARM_X = 0.172, HIP_X = 0.089;
/** Bind-pose joint positions, metres (reference height 1.75 m). */
const JOINTS = [
  [0, 0.95, 0], [0, 1.13, 0], [0, 1.50, 0.004],
  [-ARM_X, 1.415, 0], [-ARM_X, 1.12, 0], [-ARM_X, 0.865, 0],
  [ARM_X, 1.415, 0], [ARM_X, 1.12, 0], [ARM_X, 0.865, 0],
  [-HIP_X, 0.92, 0], [-HIP_X, 0.50, 0], [-HIP_X, 0.085, 0],
  [HIP_X, 0.92, 0], [HIP_X, 0.50, 0], [HIP_X, 0.085, 0],
].map((p) => new THREE.Vector3(...p));
const THIGH_LEN = 0.42, SHIN_LEN = 0.415, UARM_LEN = 0.295, FARM_LEN = 0.255;
const LEG_REACH = (THIGH_LEN + SHIN_LEN) * 0.996;
const PELVIS_ABOVE_HIP = 0.95 - 0.92;
const ANKLE_H = 0.085, HEEL_BACK = 0.065, TOE_FRONT = 0.175, FOOT_LEN = HEEL_BACK + TOE_FRONT;

export const REFERENCE_HEIGHT = 1.75;   // m, top of the head at build height 1
/** Rows of the skinning texture / uniform array: 3 vec4 per bone (an affine 3x4 matrix). */
export const SKIN_ROWS = BONE_COUNT * 3;

/**
 * The bicycle a rider sits on, in the rider's own frame (origin on the ground below the bottom
 * bracket, facing -z, reference size). src/bicycle.js builds its frame from these numbers, so
 * hands, saddle and pedals line up with the 'ride' pose. Scale both by the rider's height.
 */
export const RIDE = {
  wheelRadius: 0.34, rearAxleZ: 0.43, frontAxleZ: -0.60,
  bb: [0, 0.28, 0], crank: 0.17, pedalX: 0.115,
  saddle: [0, 0.925, 0.16], grip: [0.27, 1.0, -0.43],
  headTop: [0, 0.86, -0.50], headBottom: [0, 0.71, -0.535],
  /** Metres travelled per crank turn (wheel circumference x gear). */
  metresPerCrank: 5.2,
};

// ==== pose maths =================================================================================
/** A pose: one local rotation per bone and the pelvis position (model space, reference size). */
export class Pose {
  constructor() {
    this.q = Array.from({ length: BONE_COUNT }, () => new THREE.Quaternion());
    this.root = JOINTS[0].clone();
  }
  copy(p) { for (let i = 0; i < BONE_COUNT; i++) this.q[i].copy(p.q[i]); this.root.copy(p.root); return this; }
  reset() { for (const q of this.q) q.identity(); this.root.copy(JOINTS[0]); return this; }
}

const _e = new THREE.Euler();
const setE = (q, x, y, z, order = 'YXZ') => q.setFromEuler(_e.set(x, y, z, order));
const _wq = Array.from({ length: BONE_COUNT }, () => new THREE.Quaternion());
const _wp = Array.from({ length: BONE_COUNT }, () => new THREE.Vector3());
const _m = new THREE.Matrix4(), _v = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

/** The head sits a little lower and further forward than it is drawn in the bind pose: the neck leans, it is no post. */
const HEAD_SET = new THREE.Vector3(0, -0.029, -0.013);
/** ... and a little larger: with the hair on it a head is 1/6.7 of the body in photographs of people in the street. */
const HEAD_SIZE = 1.055;
/** World (model-space) rotation and joint position of every bone. */
function forward(pose) {
  for (let b = 0; b < BONE_COUNT; b++) {
    const p = PARENT[b];
    if (p < 0) { _wq[b].copy(pose.q[b]); _wp[b].copy(pose.root); continue; }
    _wq[b].multiplyQuaternions(_wq[p], pose.q[b]);
    _wp[b].subVectors(JOINTS[b], JOINTS[p]); if (b === BONE.head) _wp[b].add(HEAD_SET);
    _wp[b].applyQuaternion(_wq[p]).add(_wp[p]);
  }
}

/** Write the 45 skinning rows of `pose` into out[o ..o + 180). */
export function writeSkinRows(pose, out, o = 0) {
  forward(pose);
  for (let b = 0; b < BONE_COUNT; b++) {
    const e = _m.makeRotationFromQuaternion(_wq[b]).elements; // column-major
    if (b === BONE.head) for (let i = 0; i < 11; i++) e[i] *= HEAD_SIZE;
    const j = JOINTS[b], p = _wp[b];
    const tx = p.x - (e[0] * j.x + e[4] * j.y + e[8] * j.z);
    const ty = p.y - (e[1] * j.x + e[5] * j.y + e[9] * j.z);
    const tz = p.z - (e[2] * j.x + e[6] * j.y + e[10] * j.z);
    const k = o + b * 12;
    out[k] = e[0]; out[k + 1] = e[4]; out[k + 2] = e[8]; out[k + 3] = tx;
    out[k + 4] = e[1]; out[k + 5] = e[5]; out[k + 6] = e[9]; out[k + 7] = ty;
    out[k + 8] = e[2]; out[k + 9] = e[6]; out[k + 10] = e[10]; out[k + 11] = tz;
  }
  return out;
}

/** World position of a bone's joint in `pose` (model space). For tests and tools. */
export function jointPosition(pose, bone, out = new THREE.Vector3()) { forward(pose); return out.copy(_wp[bone]); }
/** Where a point given in bind space (e.g. a sole corner) ends up when carried by `bone`. */
export function bonePoint(pose, bone, bindPoint, out = new THREE.Vector3()) {
  forward(pose);
  return out.subVectors(bindPoint, JOINTS[bone]).multiplyScalar(bone === BONE.head ? HEAD_SIZE : 1).applyQuaternion(_wq[bone]).add(_wp[bone]);
}

/** out = a blended toward b by w (slerp per bone, lerp of the pelvis). out may be a or b. */
export function blendPose(out, a, b, w) {
  if (out === b) for (let i = 0; i < BONE_COUNT; i++) out.q[i].slerp(a.q[i], 1 - w); // (slerpQuaternions would overwrite b first)
  else for (let i = 0; i < BONE_COUNT; i++) out.q[i].slerpQuaternions(a.q[i], b.q[i], w);
  out.root.lerpVectors(a.root, b.root, w);
  return out;
}

// --- IK --------------------------------------------------------------------------------------------
const _X = new THREE.Vector3(), _Y = new THREE.Vector3(), _Z = new THREE.Vector3();
/** Rotation that maps the bind bone (pointing down -y, back along +z) to `down`, with +z toward `back`. */
function boneBasis(q, down, back) {
  _Y.copy(down).multiplyScalar(-1);
  _Z.copy(back).addScaledVector(down, -back.dot(down));
  if (_Z.lengthSq() < 1e-10) _Z.set(0, 0, 1);
  _Z.normalize();
  _X.crossVectors(_Y, _Z).normalize();
  _Z.crossVectors(_X, _Y);
  q.setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z));
}
const _hip = new THREE.Vector3(), _knee = new THREE.Vector3(), _dir = new THREE.Vector3(), _pole = new THREE.Vector3();
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qp = new THREE.Quaternion();
/**
 * Two-bone IK. `parentQ` is the parent's world rotation, `base` the first joint's world position.
 * Writes the two local rotations. `bendBack`: the middle joint goes toward `pole` (world);
 * the bones' +z is then `pole` for an elbow (bends forward) and -pole for a knee.
 */
function twoBone(pose, b1, b2, parentQ, base, target, len1, len2, pole, knee) {
  _dir.subVectors(target, base);
  let d = _dir.length();
  const maxD = (len1 + len2) * 0.9995;
  d = THREE.MathUtils.clamp(d, Math.abs(len1 - len2) + 0.01, maxD);
  _dir.normalize();
  const cosA = THREE.MathUtils.clamp((len1 * len1 + d * d - len2 * len2) / (2 * len1 * d), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  _pole.copy(pole).addScaledVector(_dir, -pole.dot(_dir));
  if (_pole.lengthSq() < 1e-10) _pole.set(0, 0, -1);
  _pole.normalize();
  _knee.copy(base).addScaledVector(_dir, len1 * cosA).addScaledVector(_pole, len1 * sinA);
  const back = knee ? _v3.copy(_pole).negate() : _v3.copy(_pole);
  _v2.subVectors(_knee, base).normalize();
  boneBasis(_qa, _v2, back);
  _v2.copy(base).addScaledVector(_dir, d).sub(_knee).normalize();
  boneBasis(_qb, _v2, back);
  // locals
  pose.q[b1].copy(_qp.copy(parentQ).invert()).multiply(_qa);
  pose.q[b2].copy(_qp.copy(_qa).invert()).multiply(_qb);
  return _qb; // world rotation of the second bone
}

const _pelvisQ = new THREE.Quaternion(), _chestQ = new THREE.Quaternion();
const _footQ = new THREE.Quaternion(), _target = new THREE.Vector3();
const POLE_L = new THREE.Vector3(-0.08, 0, -1).normalize(), POLE_R = new THREE.Vector3(0.08, 0, -1).normalize();
/** Place the left (side -1) or right (+1) ankle at `ankle` with the foot turned by yaw/pitch/roll. */
function legTo(pose, side, ankle, pitch, yaw = 0, roll = 0) {
  const thigh = side < 0 ? BONE.thighL : BONE.thighR;
  _pelvisQ.copy(pose.q[0]);
  _hip.subVectors(JOINTS[thigh], JOINTS[0]).applyQuaternion(_pelvisQ).add(pose.root);
  const shinW = twoBone(pose, thigh, thigh + 1, _pelvisQ, _hip, ankle, THIGH_LEN, SHIN_LEN, side < 0 ? POLE_L : POLE_R, true);
  setE(_footQ, pitch, yaw * -side, roll, 'YXZ');
  pose.q[thigh + 2].copy(_qp.copy(shinW).invert()).multiply(_footQ);
}
/** Put the left (-1) or right (+1) wrist at `wrist` (model space); the elbow goes toward `pole`. */
function armTo(pose, side, wrist, pole) {
  const ua = side < 0 ? BONE.uarmL : BONE.uarmR;
  _chestQ.multiplyQuaternions(pose.q[0], pose.q[1]);
  _hip.subVectors(JOINTS[1], JOINTS[0]).applyQuaternion(pose.q[0]).add(pose.root);
  _shoulder.subVectors(JOINTS[ua], JOINTS[1]).applyQuaternion(_chestQ).add(_hip);
  _target.copy(wrist);
  _armPole.copy(pole).normalize();
  twoBone(pose, ua, ua + 1, _chestQ, _shoulder, _target, UARM_LEN, FARM_LEN, _armPole, false);
}
const _shoulder = new THREE.Vector3(), _armPole = new THREE.Vector3();

/** The skeleton and its inverse kinematics for src/fall-body.js, which moves it by itself. at, turned: after pose() where each joint is and how it is turned (model space). */
export const RIG = { JOINTS, PARENT, HEAD_SET, HEAD_SIZE, ANKLE_H, THIGH_LEN, SHIN_LEN, UARM_LEN, FARM_LEN, at: _wp, turned: _wq, pose: forward, basis: boneBasis, leg: (p, side, ankle, pole, q) => legAt(p, side, ankle, pole, q), arm: armTo, turn: setE };

/** The pose that 45 skinning rows were written from (f32 at o, as writeSkinRows). */
export function poseFromRows(f32, o, pose) {
  for (let b = 0; b < BONE_COUNT; b++) {
    const k = o + b * 12, j = JOINTS[b];
    _X.set(f32[k], f32[k + 4], f32[k + 8]); _Y.set(f32[k + 1], f32[k + 5], f32[k + 9]); _Z.set(f32[k + 2], f32[k + 6], f32[k + 10]);
    if (!b) pose.root.set(f32[k + 3] + f32[k] * j.x + f32[k + 1] * j.y + f32[k + 2] * j.z, f32[k + 7] + f32[k + 4] * j.x + f32[k + 5] * j.y + f32[k + 6] * j.z, f32[k + 11] + f32[k + 8] * j.x + f32[k + 9] * j.y + f32[k + 10] * j.z);
    _X.normalize(); _Y.addScaledVector(_X, -_X.dot(_Y)).normalize(); _Z.crossVectors(_X, _Y);
    _wq[b].setFromRotationMatrix(_m.makeBasis(_X, _Y, _Z));
    if (PARENT[b] < 0) pose.q[b].copy(_wq[b]); else pose.q[b].copy(_qp.copy(_wq[PARENT[b]]).invert()).multiply(_wq[b]);
  }
  return pose;
}

// ==== gaits =======================================================================================
const TAU = Math.PI * 2;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const smoothstep = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const frac = (x) => x - Math.floor(x);
const smin = (a, b, k) => 0.5 * (a + b - Math.sqrt((a - b) * (a - b) + k * k));

/** Gait parameters. stride: metres per full cycle (two steps) at reference size. */
export const WALK = {
  stride: 1.4, stance: 0.62, lift: 0.062, kick: 0.0, hipH: 0.952, bob: 0.012, lean: 0.03,
  arm: 0.32, armFwd: 0.0, elbow: 0.26, elbowSwing: 0.26, abd: 0.070, twist: 0.075, sway: 0.022,
  drop: 0.05, heelPitch: 0.30, toePitch: 0.62, footX: 0.088, shift: 0.04, toeOut: 0.06, amp: 1,
};
export const RUN = {
  stride: 2.8, stance: 0.30, lift: 0.10, kick: 0.26, hipH: 0.93, bob: -0.035, lean: 0.15,
  arm: 0.62, armFwd: 0.14, elbow: 1.35, elbowSwing: 0.32, abd: 0.14, twist: 0.11, sway: 0.008,
  drop: 0.035, heelPitch: 0.12, toePitch: 0.8, footX: 0.06, shift: 0.06, toeOut: 0.05, amp: 1,
};
/** Longest planted track (stance x stride) a gait can take before the hips must drop too far. */
const MAX_TRACK_WALK = 0.95, MAX_TRACK_RUN = 1.02;

export function mixGait(out, a, b, t) { for (const k in a) out[k] = lerp(a[k], b[k], t); return out; }

const _ankle = new THREE.Vector3();
const _foot = { pitch: 0 };
/** Ankle position (body frame) and foot pitch for a foot `u` of the way through its own cycle. */
function footAt(u, P, sideX, out) {
  const st = P.stance, D = P.stride * st;
  const h0 = -(D - FOOT_LEN) / 2 + P.shift * Math.min(1, D);
  const roll = Math.min(1, D / 0.6) * P.amp;
  if (u < st) {
    const s = u / st;
    const zh = h0 + D * s;
    let p;
    if (s < 0.14) p = P.heelPitch * roll * (1 - s / 0.14) ** 2;
    else if (s > 0.6) p = -P.toePitch * roll * ((s - 0.6) / 0.4) ** 1.6;
    else p = 0;
    if (p >= 0) out.set(sideX, ANKLE_H * Math.cos(p) + HEEL_BACK * Math.sin(p), zh + ANKLE_H * Math.sin(p) - HEEL_BACK * Math.cos(p));
    else out.set(sideX, ANKLE_H * Math.cos(p) - TOE_FRONT * Math.sin(p), zh - FOOT_LEN + ANKLE_H * Math.sin(p) + TOE_FRONT * Math.cos(p));
    _foot.pitch = p;
    return true;
  }
  // swing: from the toe-off pose to the next heel strike
  const s = (u - st) / (1 - st);
  footAt(st - 1e-6, P, sideX, _v2); const y0 = _v2.y, z0 = _v2.z, p0 = _foot.pitch;
  footAt(0, P, sideX, _v2); const y1 = _v2.y, z1 = _v2.z, p1 = _foot.pitch;
  const e = s * s * (3 - 2 * s), sn = Math.sin(Math.PI * s);
  const kick = P.kick * P.amp;
  out.set(sideX,
    lerp(y0, y1, s) + P.lift * P.amp * Math.min(1, D / 0.5 + 0.25) * Math.sin(Math.PI * Math.pow(s, 0.8)) + kick * 1.6 * sn * sn * (1 - s),
    lerp(z0, z1, e) + kick * 1.1 * sn * (1 - s));
  _foot.pitch = lerp(p0, p1, e) - kick * 1.4 * sn * (1 - s);
  return false;
}

const _ankL = new THREE.Vector3(), _ankR = new THREE.Vector3();
/** Highest the pelvis joint can be with this ankle still within reach of its hip. */
function reach(root, ank, sx) {
  const dx = ank.x - (root.x + sx * HIP_X), dz = ank.z - root.z;
  return ank.y + Math.sqrt(Math.max(0, LEG_REACH * LEG_REACH - dx * dx - dz * dz)) + PELVIS_ABOVE_HIP;
}
/**
 * A gait pose. `phase` 0..1: 0 = left heel strike, 0.5 = right heel strike.
 * P: WALK, RUN or a mix (mixGait); P.amp 0..1 scales everything toward standing still.
 */
export function poseGait(pose, phase, P, breath = 0) {
  const amp = P.amp, st = P.stance;
  const ms = Math.cos(TAU * (phase - st / 2)); // +1 at left midstance, -1 at right midstance
  const c1 = Math.cos(TAU * phase);
  footAt(frac(phase), P, -P.footX, _ankL); const pitchL = _foot.pitch;
  footAt(frac(phase - 0.5), P, P.footX, _ankR); const pitchR = _foot.pitch;

  // pelvis: bob, sway over the stance foot, then low enough for a planted foot to reach
  const root = pose.root;
  root.set(-P.sway * amp * ms, P.hipH + P.bob * amp * Math.cos(2 * TAU * (phase - st / 2)), 0);
  // both feet: the swinging one tightens the limit continuously as it comes down to strike
  const soft = lerp(0.010, 0.03, clamp((P.lean - 0.03) / 0.12, 0, 1)); // (a walker's knee is nearly straight at the strike and as the body goes over it)
  root.y = smin(root.y, reach(root, _ankL, -1), soft);
  root.y = smin(root.y, reach(root, _ankR, 1), soft);

  const yawP = -P.twist * amp * c1, rollP = -P.drop * amp * ms;
  setE(pose.q[BONE.pelvis], -P.lean * 0.35, yawP, rollP);
  const yawC = P.twist * amp * 1.75 * c1, rollC = -rollP * 0.85;
  setE(pose.q[BONE.chest], -P.lean * 0.65 - breath * 0.02, yawC, rollC);
  setE(pose.q[BONE.head], P.lean * 0.85 + 0.02, -(yawP + yawC) * 0.9, -(rollP + rollC) * 0.8);

  // arms swing against the legs, a touch late; the elbow bends more as the arm comes forward
  const ap = TAU * (phase - 0.04);
  const ca = Math.cos(ap);
  const swL = -P.arm * amp * ca + P.armFwd, swR = P.arm * amp * ca + P.armFwd;
  setE(pose.q[BONE.uarmL], swL, -0.05, -P.abd, 'ZXY');
  setE(pose.q[BONE.uarmR], swR, 0.05, P.abd, 'ZXY');
  setE(pose.q[BONE.farmL], P.elbow + P.elbowSwing * amp * (0.5 - 0.5 * ca), 0, 0);
  setE(pose.q[BONE.farmR], P.elbow + P.elbowSwing * amp * (0.5 + 0.5 * ca), 0, 0);
  setE(pose.q[BONE.handL], 0.10, -0.32, 0.06);
  setE(pose.q[BONE.handR], 0.10, 0.32, -0.06);

  legTo(pose, -1, _ankL, pitchL, P.toeOut);
  legTo(pose, 1, _ankR, pitchR, P.toeOut);
  return pose;
}

/** Cycles per second and stride a person of build height `h` uses at `speed` m/s. */
export function gaitRate(speed, h = 1, out = { cadence: 0, stride: 0, run: 0, amp: 0 }) {
  const run = smoothstep(speed, 2.0, 2.7);
  const natural = lerp(0.74 + 0.2 * speed, 1.2 + 0.05 * speed, run);
  const maxStride = lerp(MAX_TRACK_WALK / WALK.stance, MAX_TRACK_RUN / RUN.stance, run) * h;
  let stride = speed / natural;
  if (stride > maxStride) stride = maxStride;
  out.cadence = speed > 1e-4 ? speed / stride : natural;
  out.stride = stride / h;
  out.run = run;
  out.amp = smoothstep(speed, 0.04, 0.75);
  return out;
}

// ==== idle poses ==================================================================================
const _a = new THREE.Vector3();
function standLegs(pose, lx, lz, rx, rz, lpitch = 0, rpitch = 0, toe = 0.09) {
  legTo(pose, -1, _a.set(lx, ANKLE_H + (lpitch < 0 ? -lpitch * TOE_FRONT * 0.9 : 0), lz), lpitch, toe);
  legTo(pose, 1, _a.set(rx, ANKLE_H + (rpitch < 0 ? -rpitch * TOE_FRONT * 0.9 : 0), rz), rpitch, toe);
}
const wave = (t, period, ph = 0) => Math.sin(TAU * (t / period + ph));

/** The same pose seen in a mirror: left is right. */
function mirror(pose) {
  for (let b = 0; b < BONE_COUNT; b++) { const q = pose.q[b]; q.y = -q.y; q.z = -q.z; }
  for (const [l, r, n] of [[BONE.uarmL, BONE.uarmR, 3], [BONE.thighL, BONE.thighR, 3]]) for (let k = 0; k < n; k++) { _q.copy(pose.q[l + k]); pose.q[l + k].copy(pose.q[r + k]); pose.q[r + k].copy(_q); }
  pose.root.x = -pose.root.x;
  return pose;
}
/**
 * Standing: the weight on the right leg, that hip pushed out and up, the shoulders tilted the other way, the left foot a little
 * ahead with a loose knee; the arms hang close, elbows and fingers a little bent, the palms to the thighs. Loop 8 s.
 */
export function poseStand(pose, t) {
  const br = wave(t, 4), sh = wave(t, 8);
  pose.root.set(0.030 + 0.006 * sh, 0.9395 + 0.0012 * br, 0.008);
  setE(pose.q[BONE.pelvis], 0.02, 0.07 + 0.01 * sh, 0.055 + 0.008 * sh);
  setE(pose.q[BONE.chest], -0.02 - 0.012 * br, -0.10 - 0.02 * sh, -0.085 - 0.008 * sh);
  setE(pose.q[BONE.head], 0.01 + 0.012 * wave(t, 8, 0.3), 0.05 + 0.12 * wave(t, 8, 0.15), 0.045 + 0.01 * sh);
  setE(pose.q[BONE.uarmL], -0.03 + 0.01 * br, -0.16, -0.050 - 0.008 * br, 'ZXY');
  setE(pose.q[BONE.uarmR], -0.09 + 0.01 * br, 0.12, 0.110 + 0.008 * br, 'ZXY');
  setE(pose.q[BONE.farmL], 0.34, 0, 0.02); setE(pose.q[BONE.farmR], 0.26, 0, -0.02);
  setE(pose.q[BONE.handL], 0.08, -0.35, 0.08); setE(pose.q[BONE.handR], 0.10, 0.25, -0.05);
  legTo(pose, -1, _a.set(-0.104, ANKLE_H, -0.055), 0, 0.22);
  legTo(pose, 1, _a.set(0.067, ANKLE_H, 0.028), 0, 0.10);
  return pose;
}

/** Waiting: weight on one leg, a hand in a pocket, looking left and right. Loop 8 s. */
export function poseWait(pose, t) {
  const br = wave(t, 4);
  // head: look left 1.2..3 s, back, look right 4.6..6.2 s, back
  const look = 0.75 * (smoothstep(t, 1.0, 1.6) - smoothstep(t, 3.0, 3.6)) - 0.65 * (smoothstep(t, 4.6, 5.2) - smoothstep(t, 6.3, 6.9));
  pose.root.set(0.035, 0.938 + 0.002 * br, 0.01);
  setE(pose.q[BONE.pelvis], 0.0, 0.08, 0.06);
  setE(pose.q[BONE.chest], -0.01 - 0.012 * br, -0.08 + look * 0.25, -0.06);
  setE(pose.q[BONE.head], 0.02 - 0.05 * Math.abs(look), look * 0.75, 0.02);
  // left hand in the front pocket, right arm hanging
  setE(pose.q[BONE.uarmL], -0.12, -0.25, -0.22, 'ZXY');
  setE(pose.q[BONE.farmL], 0.75, 0, 0);
  setE(pose.q[BONE.handL], 0.25, 0.5, 0.25);
  setE(pose.q[BONE.uarmR], -0.06 + 0.01 * br, 0.12, 0.06, 'ZXY');
  setE(pose.q[BONE.farmR], 0.28, 0, 0); setE(pose.q[BONE.handR], 0.1, 0.3, -0.05);
  standLegs(pose, -0.122, -0.08, 0.082, 0.02, 0, 0, 0.14);
  return pose;
}

/** Checking a phone held in the left hand, the right thumb on it. Loop 6 s. */
export function posePhone(pose, t) {
  const br = wave(t, 4), sh = wave(t, 6);
  pose.root.set(0.01 * sh, 0.947 + 0.0015 * br, 0.01);
  setE(pose.q[BONE.pelvis], 0.02, 0.03 * sh, -0.015 * sh);
  setE(pose.q[BONE.chest], -0.07 - 0.01 * br, -0.02, 0.01 * sh);
  setE(pose.q[BONE.head], -0.42 + 0.03 * wave(t, 3), 0.05, 0);
  const tap = 0.04 * Math.max(0, wave(t, 0.9));
  armTo(pose, -1, _a.set(-0.075, 1.10, -0.27), _v.set(-0.9, -0.2, 0.6));
  setE(_q, 0, 0, 0); pose.q[BONE.handL].setFromEuler(_e.set(-0.15, 1.35, 0.2, 'YXZ'));
  armTo(pose, 1, _a.set(0.03 + tap * 0.3, 1.08 + tap, -0.24), _v.set(0.9, -0.2, 0.6));
  pose.q[BONE.handR].setFromEuler(_e.set(-0.1, -1.1, -0.4, 'YXZ'));
  standLegs(pose, -0.11, 0.0, 0.11, 0.02);
  return pose;
}

/**
 * A hand as it lies in the world, whatever the forearm does: `palm` 0 = the palm down (or, held up, forward) .. turned
 * inward by that much, `pitch` -PI/2 = the fingers forward and level, 0 = hanging, PI = pointing up; `yaw` to the left.
 */
const X_AXIS = new THREE.Vector3(1, 0, 0), Y_AXIS = new THREE.Vector3(0, 1, 0), _hq = new THREE.Quaternion(), _fw = new THREE.Quaternion();
function hand(pose, side, palm, pitch, yaw = 0) {
  const u = side < 0 ? BONE.uarmL : BONE.uarmR;
  _fw.copy(pose.q[0]).multiply(pose.q[1]).multiply(pose.q[u]).multiply(pose.q[u + 1]).invert();
  _hq.setFromEuler(_e.set(-pitch, yaw, 0, 'YXZ')).multiply(_q2.setFromAxisAngle(Y_AXIS, side * (Math.PI / 2 - palm)));
  pose.q[u + 2].copy(_fw).multiply(_hq);
}
/**
 * What somebody carries while he walks, stands or runs: the hand at a place of the body's own, whatever the legs do. For each:
 * the wrist (right of the middle, up, ahead is -z), where the elbow goes, how the hand lies (hand()); `both`: with two hands,
 * the left one a mirror of the right, or as `other` says; `left`: with the left one.
 */
export const HOLDS = {
  cup: { at: [0.35, 1.12, -0.27], elbow: [0.25, -1, 0.35], palm: 1.45, pitch: -1.4 },        // out to the side, so that it is seen from behind
  box: { at: [0.135, 1.08, -0.31], elbow: [0.8, -0.8, 0.3], palm: 1.5, pitch: -1.4, both: true },
  arm: { at: [0.245, 0.99, -0.13], elbow: [0.5, -0.4, 0.9], palm: 1.5, pitch: -0.9 },   // against the side: a book, a roll of posters
  down: { at: [0.285, 0.875, -0.01], elbow: [0.5, 0, 0.9], palm: 1.5, pitch: 0 },       // a case by its handle
  lead: { at: [-0.255, 0.97, -0.15], elbow: [-0.6, -0.4, 0.8], palm: 1.5, pitch: -1.0, left: true },
  stick: { at: [0.03, 1.0, -0.33], elbow: [0.5, -0.9, 0.4], palm: 1.3, pitch: -1.1, both: true, other: { at: [-0.18, 1.12, -0.21], elbow: [-0.4, -1, 0.3], palm: 1.3, pitch: -1.3, left: true } }, // a hockey stick, the left hand at its end (src/arena/shoot-view.js)
};
const _ha = new THREE.Vector3(), _hp = new THREE.Vector3(), _hold = Array.from({ length: 3 }, () => new THREE.Quaternion());
function holdArm(pose, side, H, w) {
  const u = side < 0 ? BONE.uarmL : BONE.uarmR, m = side < 0 === !!H.left ? 1 : -1;
  for (let k = 0; k < 3; k++) _hold[k].copy(pose.q[u + k]);
  armTo(pose, side, _ha.set(H.at[0] * m + pose.root.x, H.at[1] + (pose.root.y - JOINTS[0].y) * 0.8, H.at[2] + pose.root.z), _hp.set(H.elbow[0] * m, H.elbow[1], H.elbow[2]));
  hand(pose, side, H.palm, H.pitch);
  if (w < 1) for (let k = 0; k < 3; k++) pose.q[u + k].slerpQuaternions(_hold[k], _q.copy(pose.q[u + k]), w);
}

/** Any leg: the ankle at `ankle`, the knee toward `pole`, the foot turned as `footQ` says (all in model space). */
function legAt(pose, side, ankle, pole, footQ) {
  const thigh = side < 0 ? BONE.thighL : BONE.thighR;
  _pelvisQ.copy(pose.q[0]);
  _hip.subVectors(JOINTS[thigh], JOINTS[0]).applyQuaternion(_pelvisQ).add(pose.root);
  const shinW = twoBone(pose, thigh, thigh + 1, _pelvisQ, _hip, ankle, THIGH_LEN, SHIN_LEN, _armPole.copy(pole).normalize(), true);
  pose.q[thigh + 2].copy(_qp.copy(shinW).invert()).multiply(footQ);
}
const _fq = new THREE.Quaternion(), _lp = new THREE.Vector3();

/**
 * Sitting on a seat 0.45 m high. The instance origin is on the floor below the front edge of the seat; the feet stand
 * FEET[pose] (src/poses.js) in front of it. Loops of 4 to 8 s. sit: leaning against the back of a bench, hands on the thighs.
 */
export const SIT_SEAT_HEIGHT = 0.45;
export function poseSit(pose, t) {
  const br = wave(t, 4), sl = wave(t, 8);
  pose.root.set(0, 0.545, 0.21);
  setE(pose.q[BONE.pelvis], 0.2, 0, 0);
  setE(pose.q[BONE.chest], 0.04 - 0.012 * br, 0.03 * sl, 0);
  setE(pose.q[BONE.head], -0.2, 0.34 * sl + 0.1 * wave(t, 4, 0.2), 0.02 * sl);
  legTo(pose, -1, _a.set(-0.14, ANKLE_H, -0.29), 0, 0.16);
  legTo(pose, 1, _a.set(0.13, ANKLE_H, -0.2), 0, 0.12);
  armTo(pose, -1, _a.set(-0.15, 0.685, -0.1), _v.set(-0.55, -0.2, 0.7));
  armTo(pose, 1, _a.set(0.14, 0.685, -0.07), _v.set(0.55, -0.2, 0.7));
  hand(pose, -1, 0.12, -1.35, -0.15); hand(pose, 1, 0.12, -1.35, 0.1);
  return pose;
}
/** The same, looking at a phone in the left hand. */
export function poseSitPhone(pose, t) {
  const br = wave(t, 4), tap = 0.012 * Math.max(0, wave(t, 0.8));
  pose.root.set(0, 0.545, 0.2);
  setE(pose.q[BONE.pelvis], 0.16, 0, 0);
  setE(pose.q[BONE.chest], -0.1 - 0.012 * br, 0, 0);
  setE(pose.q[BONE.head], -0.5 + 0.03 * wave(t, 8), 0.04, 0);
  legTo(pose, -1, _a.set(-0.13, ANKLE_H, -0.2), 0, 0.12);
  legTo(pose, 1, _a.set(0.13, ANKLE_H, -0.27), 0, 0.14);
  armTo(pose, -1, _a.set(-0.075, 0.76, -0.12), _v.set(-0.8, -0.5, 0.4));
  armTo(pose, 1, _a.set(0.05, 0.74 + tap, -0.1), _v.set(0.8, -0.5, 0.4));
  pose.q[BONE.handL].setFromEuler(_e.set(-0.15, 1.35, 0.2, 'YXZ')); pose.q[BONE.handR].setFromEuler(_e.set(-0.1, -1.1, -0.4, 'YXZ'));
  return pose;
}
/** The same, the right leg over the left one, the hands in the lap. */
export function poseSitLegs(pose, t) {
  const br = wave(t, 4), sl = wave(t, 8), sw = 0.012 * wave(t, 2);
  pose.root.set(0, 0.545, 0.21);
  setE(pose.q[BONE.pelvis], 0.2, 0.06, 0);
  setE(pose.q[BONE.chest], 0.02 - 0.012 * br, -0.08 + 0.04 * sl, 0);
  setE(pose.q[BONE.head], -0.18, -0.3 * sl, 0);
  legTo(pose, -1, _a.set(-0.08, ANKLE_H, -0.2), 0, 0.05);
  legAt(pose, 1, _a.set(-0.13, 0.27 + sw, -0.4 - sw), _lp.set(0.1, 1, -0.5), setE(_fq, -0.45, 0.12, 0));
  armTo(pose, -1, _a.set(-0.07, 0.69, -0.02), _v.set(-0.8, -0.2, 0.5));
  armTo(pose, 1, _a.set(0.08, 0.72, -0.03), _v.set(0.8, -0.2, 0.5));
  setE(pose.q[BONE.handL], 0.5, 0.9, 0.1); setE(pose.q[BONE.handR], 0.5, -0.9, -0.1);
  return pose;
}
/** On any seat, also one without a back: forward, the elbows on the knees. */
export function poseSitForward(pose, t) {
  const br = wave(t, 4), sl = wave(t, 8);
  pose.root.set(0, 0.545, 0.12);
  setE(pose.q[BONE.pelvis], -0.12, 0, 0);
  setE(pose.q[BONE.chest], -0.5 - 0.012 * br, 0.04 * sl, 0);
  setE(pose.q[BONE.head], 0.4 + 0.05 * sl, 0.3 * sl, 0);
  legTo(pose, -1, _a.set(-0.17, ANKLE_H, -0.3), 0, 0.2);
  legTo(pose, 1, _a.set(0.17, ANKLE_H, -0.33), 0, 0.2);
  armTo(pose, -1, _a.set(-0.05, 0.63, -0.37), _v.set(-0.9, -0.7, 0.2)); // (the forearms lie on the thighs, the hands meet over the knees)
  armTo(pose, 1, _a.set(0.055, 0.645, -0.36), _v.set(0.9, -0.7, 0.2));
  setE(pose.q[BONE.handL], 0.2, 0.9, 0.1); setE(pose.q[BONE.handR], 0.2, -0.9, -0.1);
  return pose;
}
/** At a table 0.74 m high whose edge is 0.08 m in front of the seat: the forearms on it. */
export function poseSitTable(pose, t) {
  const br = wave(t, 4), sl = wave(t, 8), up = smoothstep(t, 4.6, 5.2) - smoothstep(t, 6.4, 7.1); // now and then he looks up
  pose.root.set(0, 0.545, 0.13);
  setE(pose.q[BONE.pelvis], 0.02, 0, 0);
  setE(pose.q[BONE.chest], -0.26 - 0.012 * br + 0.06 * up, 0.03 * sl, 0);
  setE(pose.q[BONE.head], -0.2 + 0.34 * up, 0.35 * up, 0);
  legTo(pose, -1, _a.set(-0.12, ANKLE_H, -0.22), 0, 0.1);
  legTo(pose, 1, _a.set(0.12, ANKLE_H, -0.3), 0, 0.1);
  armTo(pose, -1, _a.set(-0.12, 0.785, -0.26), _v.set(-0.9, -0.6, 0.2));
  armTo(pose, 1, _a.set(0.13, 0.785 + 0.004 * wave(t, 1), -0.24), _v.set(0.9, -0.6, 0.2));
  setE(pose.q[BONE.handL], 0.35, 0.8, 0); setE(pose.q[BONE.handR], 0.35, -0.6, 0);
  return pose;
}
// ---- on the ground: the origin on it, below the body ----
const SIDE_L = new THREE.Vector3(-1, 0.45, -0.35), SIDE_R = new THREE.Vector3(1, 0.45, -0.35), UP_L = new THREE.Vector3(-0.12, 1, -0.3), UP_R = new THREE.Vector3(0.12, 1, -0.3);
/** Cross-legged. */
export function poseCross(pose, t) {
  const br = wave(t, 4), sl = wave(t, 8);
  pose.root.set(0, 0.1, 0.12);
  setE(pose.q[BONE.pelvis], 0.02, 0, 0);
  setE(pose.q[BONE.chest], -0.24 - 0.012 * br, 0.05 * sl, 0);
  setE(pose.q[BONE.head], 0.12, 0.35 * sl, 0);
  legAt(pose, 1, _a.set(-0.13, 0.075, -0.17), SIDE_R, setE(_fq, 0, 1.25, 0.75));
  legAt(pose, -1, _a.set(0.12, 0.085, -0.3), SIDE_L, setE(_fq, 0, -1.25, -0.75));
  armTo(pose, -1, _a.set(-0.13, 0.27, -0.21), _v.set(-0.9, -0.3, 0.4));
  armTo(pose, 1, _a.set(0.12, 0.27, -0.22), _v.set(0.9, -0.3, 0.4));
  setE(pose.q[BONE.handL], 0.4, 0.7, 0); setE(pose.q[BONE.handR], 0.4, -0.7, 0);
  return pose;
}
/** The legs stretched out, leaning on the hands behind. */
export function poseStretched(pose, t) {
  const br = wave(t, 4), sl = wave(t, 8);
  pose.root.set(0, 0.1, 0);
  setE(pose.q[BONE.pelvis], 0.34, 0, 0);
  setE(pose.q[BONE.chest], 0.1 - 0.012 * br, 0, 0);
  setE(pose.q[BONE.head], -0.3, 0.4 * sl, 0);
  legAt(pose, -1, _a.set(-0.1, 0.07, -0.79), UP_L, setE(_fq, 1.2, 0.2, 0));
  legAt(pose, 1, _a.set(0.1, 0.085, -0.5), UP_R, setE(_fq, 0, -0.12, 0));
  armTo(pose, -1, _a.set(-0.27, 0.075, 0.37), _v.set(-0.4, 0, 1));
  armTo(pose, 1, _a.set(0.27, 0.075, 0.37), _v.set(0.4, 0, 1));
  setE(pose.q[BONE.handL], -1.15, 0.4, 0); setE(pose.q[BONE.handR], -1.15, -0.4, 0);
  return pose;
}
/** The knees drawn up, the arms round them. */
export function poseKnees(pose, t) {
  const br = wave(t, 4), sl = wave(t, 8);
  pose.root.set(0, 0.1, 0.14);
  setE(pose.q[BONE.pelvis], -0.05, 0, 0);
  setE(pose.q[BONE.chest], -0.34 - 0.012 * br, 0, 0);
  setE(pose.q[BONE.head], 0.26, 0.3 * sl, 0);
  legAt(pose, -1, _a.set(-0.1, ANKLE_H, -0.3), UP_L, setE(_fq, 0, 0.1, 0));
  legAt(pose, 1, _a.set(0.1, ANKLE_H, -0.33), UP_R, setE(_fq, 0, -0.1, 0));
  armTo(pose, -1, _a.set(-0.05, 0.34, -0.39), _v.set(-0.95, -0.3, 0.1));
  armTo(pose, 1, _a.set(0.06, 0.31, -0.38), _v.set(0.95, -0.3, 0.1));
  setE(pose.q[BONE.handL], 0, 1.1, 0.3); setE(pose.q[BONE.handR], 0, -1.1, -0.3);
  return pose;
}
/** On the back, the hands under the head, one knee up. */
export function poseLie(pose, t) {
  const br = wave(t, 4);
  pose.root.set(0, 0.115, 0);
  setE(pose.q[BONE.pelvis], 1.5, 0, 0);
  setE(pose.q[BONE.chest], 0.02 - 0.01 * br, 0, 0);
  setE(pose.q[BONE.head], -0.35, 0.1 * wave(t, 8), 0);
  legAt(pose, -1, _a.set(-0.12, 0.07, -0.79), UP_L, setE(_fq, 1.15, 0.35, 0));
  legAt(pose, 1, _a.set(0.1, ANKLE_H, -0.48), UP_R, setE(_fq, 0, -0.1, 0));
  armTo(pose, -1, _a.set(-0.1, 0.085, 0.66), _v.set(-1, 0.1, 0.25));
  armTo(pose, 1, _a.set(0.1, 0.075, 0.68), _v.set(1, 0.1, 0.25));
  setE(pose.q[BONE.handL], 0.1, 1.2, 0); setE(pose.q[BONE.handR], 0.1, -1.2, 0);
  return pose;
}
/**
 * In the air. lean 0: hovers upright, feet hanging; 1: stretched out, head first along the way he goes, which climbs by `up`
 * (radians); bank: rolled into a turn; both: 0 the right fist ahead and the left arm along the body .. 1 both fists ahead.
 * Straight limbs, so by joint angles: +x lifts an arm or a leg forward.
 */
export function poseFly(pose, t, lean, up, bank, both) {
  const br = wave(t, 4), sw = wave(t, 4, 0.3), l = lean, h = 1 - lean;
  pose.root.set(0, 0.95 + 0.03 * br * h + 0.012 * br * l, 0);
  setE(pose.q[BONE.pelvis], -l * clamp(Math.PI / 2 - up, 0.12, 2.35), bank, 0, 'XYZ');
  setE(pose.q[BONE.chest], 0.03 * h + 0.16 * l + 0.012 * br, 0, 0);
  setE(pose.q[BONE.head], -0.04 * h + 0.95 * l * clamp(1 - up, 0.25, 1), 0, 0);
  setE(pose.q[BONE.thighL], 0.42 * h - 0.02 * l + 0.03 * sw, 0, -0.05 * h - 0.01); setE(pose.q[BONE.thighL + 1], -0.8 * h - 0.05 * l, 0, 0);
  setE(pose.q[BONE.thighR], 0.05 * h - 0.05 * l - 0.03 * sw, 0, 0.05 * h + 0.01); setE(pose.q[BONE.thighR + 1], -0.15 * h - 0.16 * l, 0, 0);
  setE(pose.q[BONE.thighL + 2], -0.5 * h - 1.05 * l, 0, 0); setE(pose.q[BONE.thighR + 2], -0.5 * h - 1.05 * l, 0, 0);
  setE(pose.q[BONE.uarmR], 0.1 * h + 2.95 * l, 0, 0.38 * h + 0.04 * l, 'ZXY'); setE(pose.q[BONE.uarmR + 1], 0.4 * h + 0.06 * l, 0, 0);
  setE(pose.q[BONE.uarmL], 0.1 * h + lerp(-0.12, 2.95, both) * l, 0, -0.38 * h - 0.1 * l, 'ZXY'); setE(pose.q[BONE.uarmL + 1], 0.4 * h + 0.1 * l, 0, 0);
  setE(pose.q[BONE.handL], 0, 0, 0); setE(pose.q[BONE.handR], 0, 0, 0);
  return pose;
}
/** A hop (src/leap.js). v: 1 as he leaves the ground .. 0 at the top .. -1 as he comes down; speed: m/s over the ground: running, one knee leads. */
export function poseHop(pose, v, speed = 0) {
  const top = 1 - Math.abs(v), run = smoothstep(speed, 1.5, 4.5), up = Math.max(0, v), down = Math.max(0, -v);
  pose.root.set(0, 0.945, 0);
  setE(pose.q[BONE.pelvis], -0.06 - 0.1 * run, 0, 0); setE(pose.q[BONE.chest], -0.04 - 0.05 * down, 0, 0); setE(pose.q[BONE.head], 0.06 + 0.1 * run - 0.06 * down, 0, 0);
  const l = 0.25 + 0.4 * top + 0.5 * run, r = 0.12 + 0.35 * top - 0.45 * run;
  setE(pose.q[BONE.thighL], l, 0, -0.04); setE(pose.q[BONE.shinL], -l * 1.35 + 0.3 * run * down, 0, 0); setE(pose.q[BONE.thighL + 2], -0.45 * up - 0.15 * top, 0, 0);
  setE(pose.q[BONE.thighR], r, 0, 0.04); setE(pose.q[BONE.thighR + 1], -0.3 - 0.5 * top - 0.35 * run, 0, 0); setE(pose.q[BONE.thighR + 2], -0.6 * up - 0.2 * top, 0, 0);
  const a = 0.35 + 0.35 * top;
  setE(pose.q[BONE.uarmL], 0.25 * up - 0.5 * run, 0, -a, 'ZXY'); setE(pose.q[BONE.farmL], 0.7, 0, 0);
  setE(pose.q[BONE.uarmR], 0.25 * up + 0.7 * run, 0, a, 'ZXY'); setE(pose.q[BONE.farmR], 0.7, 0, 0);
  setE(pose.q[BONE.handL], 0, 0, 0); setE(pose.q[BONE.handR], 0, 0, 0);
  return pose;
}
/** Over something low (src/leap.js). k: 0 upright .. 1 knees drawn up; hand: where the left one rests on it, in his own frame, and how much (w). */
export function poseVault(pose, k, hand) {
  const w = hand.w;
  pose.root.set(-0.05 * k * w, 0.945, 0);
  setE(pose.q[BONE.pelvis], -0.42 * k, 0, 0.8 * k * w); setE(pose.q[BONE.chest], -0.14 * k, 0.12 * k * w, 0.15 * k * w); setE(pose.q[BONE.head], 0.34 * k, 0, -0.60 * k * w);
  setE(pose.q[BONE.thighL], 0.1 + 1.72 * k, 0, 0.1 * k); setE(pose.q[BONE.shinL], -0.15 - 2.2 * k, 0, 0); setE(pose.q[BONE.thighL + 2], -0.35 * k, 0, 0);
  setE(pose.q[BONE.thighR], 0.05 + 1.95 * k, 0, 0.16 * k); setE(pose.q[BONE.thighR + 1], -0.1 - 1.85 * k, 0, 0); setE(pose.q[BONE.thighR + 2], -0.35 * k, 0, 0);
  setE(pose.q[BONE.uarmR], 0.1 + 0.25 * k, 0, 0.25 + 0.65 * k, 'ZXY'); setE(pose.q[BONE.farmR], 0.6, 0, 0); setE(pose.q[BONE.handR], 0, 0, 0);
  setE(pose.q[BONE.uarmL], 0.1 + 0.3 * k, 0, -0.25 - 0.4 * k, 'ZXY'); setE(pose.q[BONE.farmL], 0.6, 0, 0); setE(pose.q[BONE.handL], 0, 0, 0);
  if (w > 0) {
    _tp.copy(pose); armTo(pose, -1, _a.set(hand.x, hand.y + 0.06, hand.z), _v.set(-0.9, 0.1, 0.5)); setE(pose.q[BONE.handL], 1.1, 0, 0);
    for (const b of [BONE.uarmL, BONE.farmL, BONE.handL]) pose.q[b].copy(_q2.copy(_tp.q[b]).slerp(pose.q[b], w));
  }
  return pose;
}
/** Standing and telling something, with the hands. Loop 8 s. */
export function poseTalk(pose, t) {
  poseStand(pose, t);
  const g = 0.5 + 0.5 * wave(t, 2), h = wave(t, 8 / 3, 0.2), on = smoothstep(t, 0.3, 1.1) - smoothstep(t, 5.6, 6.6), l = on * (smoothstep(t, 2.4, 3) - smoothstep(t, 4.4, 5.2));
  setE(pose.q[BONE.chest], -0.03, 0.06 * h, 0.01 * h);
  setE(pose.q[BONE.head], 0.03 + 0.05 * wave(t, 2, 0.3) * on, 0.1 * h, 0.03 * h);
  _tp.copy(pose);
  armTo(pose, 1, _a.set(0.2 + 0.07 * h, 1.1 + 0.07 * g, -0.29), _v.set(0.6, -0.9, 0.3)); setE(pose.q[BONE.handR], 0.15 + 0.2 * h, -0.9, -0.2);
  armTo(pose, -1, _a.set(-0.2 - 0.05 * h, 1.07 + 0.06 * (1 - g), -0.27), _v.set(-0.6, -0.9, 0.3)); setE(pose.q[BONE.handL], 0.15 - 0.2 * h, 0.9, 0.2);
  for (const [b, k] of [[BONE.uarmR, on], [BONE.farmR, on], [BONE.handR, on], [BONE.uarmL, l], [BONE.farmL, l], [BONE.handL, l]]) pose.q[b].copy(_q2.copy(_tp.q[b]).slerp(pose.q[b], k));
  return pose;
}
/** Standing with the arms crossed. Loop 8 s. */
export function poseArms(pose, t) {
  poseStand(pose, t);
  const br = wave(t, 4), sh = wave(t, 8);
  setE(pose.q[BONE.chest], 0.02 - 0.012 * br, 0.02 * sh, 0.01 * sh);
  setE(pose.q[BONE.head], 0.02 + 0.03 * wave(t, 4, 0.4), 0.2 * wave(t, 8, 0.15), 0);
  armTo(pose, -1, _a.set(0.045, 1.165 + 0.003 * br, -0.185), _v.set(-1, -0.75, -0.1));
  armTo(pose, 1, _a.set(-0.05, 1.12 + 0.003 * br, -0.205), _v.set(1, -0.75, -0.1));
  hand(pose, -1, 1.45, -1.5, -1.95); hand(pose, 1, 1.45, -1.75, 1.8);
  return pose;
}
/** On the phone: at the left ear. Loop 8 s. */
export function poseCall(pose, t) {
  poseStand(pose, t);
  const sh = wave(t, 8);
  setE(pose.q[BONE.head], 0.0 + 0.03 * wave(t, 2, 0.4), 0.12 * sh - 0.06, 0.1);
  armTo(pose, -1, _a.set(-0.135, 1.535, -0.045), _v.set(-0.6, -1, -0.25));
  hand(pose, -1, 1.4, 2.75, 0);
  return pose;
}
const _tp = new Pose();
/** Waving to somebody with the right hand, high up. Loop 2 s. */
export function poseWave(pose, t) {
  poseStand(pose, 0);
  const w = wave(t, 0.5), br = wave(t, 2);
  setE(pose.q[BONE.chest], -0.02 - 0.012 * br, 0.05, -0.05);
  setE(pose.q[BONE.head], 0.02, 0.03 * br, 0.05);
  armTo(pose, 1, _a.set(0.47 + 0.09 * w, 1.77 - 0.03 * Math.abs(w), -0.1), _v.set(1, -0.8, 0.1));
  hand(pose, 1, 1.5, 1.45, -0.35 * w);
  return pose;
}
/** Holding something out with the right hand, for somebody to take. Loop 4 s. */
export function poseGive(pose, t) {
  poseStand(pose, t);
  const br = wave(t, 4), nod = Math.max(0, wave(t, 2));
  setE(pose.q[BONE.chest], -0.09 - 0.012 * br, 0.1, 0);
  setE(pose.q[BONE.head], 0.03 - 0.06 * nod, -0.08, 0);
  armTo(pose, 1, _a.set(0.13, 1.13 + 0.015 * br, -0.43), _v.set(0.7, -0.9, 0.3));
  setE(pose.q[BONE.handR], 0.1, -0.5, -0.1);
  return pose;
}
/** Both arms up, bouncing. Loop 2 s. */
export function poseCheer(pose, t) {
  poseStand(pose, 0);
  const b = Math.abs(wave(t, 1)), s = wave(t, 1);
  pose.root.y -= 0.05 * (1 - b);
  setE(pose.q[BONE.chest], 0.05 * b, 0.04 * s, 0.03 * s); setE(pose.q[BONE.head], 0.12 * b, 0, 0);
  legTo(pose, -1, _l.set(-0.11, ANKLE_H, 0.02), 0, 0.12); legTo(pose, 1, _l.set(0.11, ANKLE_H, -0.02), 0, 0.12);
  armTo(pose, -1, _a.set(-0.3, 1.7 + 0.12 * b, -0.08), _v.set(-1, -0.4, 0.2)); armTo(pose, 1, _a.set(0.3, 1.7 + 0.12 * b, -0.08), _v.set(1, -0.4, 0.2));
  return pose;
}
/** Applause, before the chest. Loop 2 s. */
export function poseClap(pose, t) {
  poseStand(pose, 0);
  const o = 0.03 + 0.11 * (0.5 + 0.5 * wave(t, 0.5)), br = wave(t, 2);
  setE(pose.q[BONE.chest], -0.03 - 0.012 * br, 0, 0); setE(pose.q[BONE.head], 0.02, 0.06 * br, 0.02 * br);
  armTo(pose, -1, _a.set(-o, 1.2, -0.31), _v.set(-0.9, -0.7, 0.2)); armTo(pose, 1, _a.set(o, 1.2, -0.31), _v.set(0.9, -0.7, 0.2));
  return pose;
}
/** Playing a guitar that hangs before the body: the right hand strums, the left one sits on the neck. Loop 8 s. */
export function poseStrum(pose, t) {
  poseStand(pose, t);
  const beat = wave(t, 0.5), sway = wave(t, 4);
  setE(pose.q[BONE.chest], -0.1, 0.04 * sway, 0.03 * sway);
  setE(pose.q[BONE.head], -0.12 - 0.05 * wave(t, 1), 0.3 * wave(t, 8, 0.1), 0.05 * sway);
  armTo(pose, 1, _a.set(0.1, 1.05 + 0.055 * beat, -0.25), _v.set(0.9, -0.3, 0.5)); setE(pose.q[BONE.handR], 0.15 + 0.15 * beat, -1.1, -0.35);
  armTo(pose, -1, _a.set(-0.4 - 0.05 * (wave(t, 8, 0.3) > 0 ? 1 : 0), 1.17, -0.24), _v.set(-0.4, -1, 0.3)); setE(pose.q[BONE.handL], 0.3, 1.2, 0.5);
  return pose;
}
/** Something held before the body with both hands: a box, a clipboard, a camera. Loop 8 s. */
export function poseHold(pose, t) {
  poseStand(pose, t);
  const br = wave(t, 4);
  setE(pose.q[BONE.head], -0.1 + 0.12 * wave(t, 8), 0.12 * wave(t, 8, 0.2), 0);
  armTo(pose, -1, _a.set(-0.16, 1.07 + 0.004 * br, -0.27), _v.set(-0.8, -0.8, 0.4)); setE(pose.q[BONE.handL], 0.2, 0.6, 0);
  armTo(pose, 1, _a.set(0.16, 1.07 + 0.004 * br, -0.27), _v.set(0.8, -0.8, 0.4)); setE(pose.q[BONE.handR], 0.2, -0.6, 0);
  return pose;
}
/** Showing something over there with the right arm, now and then a little higher. Loop 8 s. */
export function posePoint(pose, t) {
  poseStand(pose, t);
  const u = wave(t, 4);
  setE(pose.q[BONE.chest], 0.02, -0.12, 0);
  setE(pose.q[BONE.head], 0.08, 0.35 * wave(t, 8) - 0.15, 0);
  armTo(pose, 1, _a.set(0.46, 1.5 + 0.03 * u, -0.3), _v.set(0.5, -1, 0.2)); setE(pose.q[BONE.handR], 0, -0.6, 0);
  return pose;
}
/** A wind instrument at the lips, both hands on it. Loop 8 s. */
export function poseHorn(pose, t) {
  poseStand(pose, t);
  const s = wave(t, 2), up = 0.02 * wave(t, 4);
  setE(pose.q[BONE.chest], 0.05 - 0.03 * s, 0.05 * wave(t, 4), 0.02 * s);
  setE(pose.q[BONE.head], 0.04, 0, 0);
  armTo(pose, -1, _a.set(-0.05, 1.42 + up, -0.27), _v.set(-0.9, -0.7, 0)); setE(pose.q[BONE.handL], 0.2, 1.1, 0.3);
  armTo(pose, 1, _a.set(0.07, 1.42 + up, -0.33), _v.set(0.9, -0.7, 0)); setE(pose.q[BONE.handR], 0.2, -1.1, -0.3);
  return pose;
}
const _l = new THREE.Vector3();

const _s0 = new Pose(), _s1 = new Pose(), _p0 = new THREE.Vector3(), _p1 = new THREE.Vector3(), _k0 = new THREE.Vector3(), _k1 = new THREE.Vector3(), _f0 = new THREE.Quaternion(), _f1 = new THREE.Quaternion(), _h = new THREE.Vector3();
/**
 * Sitting down: `u` of the way (0 stands, 1 sits as `sit` does), the feet where they are. The simulation moves the origin
 * back from where he stands to the seat at the same pace (show() in src/people-sim.js); getting up is the same, backwards.
 */
export function poseDown(pose, sit, feet, u) {
  poseStand(_s0, 0); sit(_s1, 0);
  const away = feet * (1 - u), low = _s1.root.y < 0.3; // on the ground: deeper, and more bent
  blendPose(pose, _s0, _s1, u);
  pose.root.x = _s1.root.x * u; pose.root.y = _s0.root.y + (_s1.root.y - _s0.root.y) * u; pose.root.z = (_s0.root.z - feet) * (1 - u) + _s1.root.z * u + away;
  const bow = Math.sin(Math.PI * u) * (low ? 0.75 : 0.42);
  pose.q[BONE.pelvis].multiply(setE(_q, -bow * 0.55, 0, 0)); pose.q[BONE.chest].multiply(setE(_q, -bow * 0.45, 0, 0)); pose.q[BONE.head].multiply(setE(_q, bow * 0.7, 0, 0));
  for (let side = -1; side < 2; side += 2) {
    const foot = side < 0 ? BONE.footL : BONE.footR;
    forward(_s0); _p0.copy(_wp[foot]); _p0.z -= feet; _f0.copy(_wq[foot]); _k0.copy(_wp[foot - 1]).sub(_h.addVectors(_wp[foot - 2], _wp[foot]).multiplyScalar(0.5));
    if (_k0.lengthSq() < 0.0025) _k0.set(0, 0, -1);
    forward(_s1); _p1.copy(_wp[foot]); _f1.copy(_wq[foot]); _k1.copy(_wp[foot - 1]).sub(_h.addVectors(_wp[foot - 2], _wp[foot]).multiplyScalar(0.5));
    const step = _p0.distanceTo(_p1), lift = Math.sin(Math.PI * u) * Math.min(0.09, step * 0.25);
    _p0.lerp(_p1, u); _p0.y += lift; _p0.z += away;
    legAt(pose, side, _p0, _k0.normalize().lerp(_k1.normalize(), u), _fq.slerpQuaternions(_f0, _f1, u));
  }
  return pose;
}

const _legs = [0, 1].map(() => ({ ankle: new THREE.Vector3(), foot: new THREE.Quaternion(), knee: new THREE.Vector3(), bend: new THREE.Vector3(), wrist: new THREE.Vector3(), hand: new THREE.Quaternion(), elbow: new THREE.Vector3(), along: 0 }));
const LEG_SPARE = 0.08; // m a seat may be higher than usual before the feet leave the floor
/**
 * One of the poses on a seat (`sit`, made for a seat SIT_SEAT_HEIGHT over the floor) on one that is `high` over it: a low wall, two steps. `out`: the
 * ankles stand at least so far before its front edge (over the step below). The body goes up or down, the feet stay on the floor, the hands go
 * with the thighs they lie on. Model metres.
 */
export function poseSeated(pose, sit, t, high, out = 0) {
  sit(pose, t); const up = high - SIT_SEAT_HEIGHT; if (Math.abs(up) < 0.004 && !out) return pose;
  forward(pose);
  for (let k = 0; k < 2; k++) {
    const L = _legs[k], thigh = k ? BONE.thighR : BONE.thighL, arm = k ? BONE.uarmR : BONE.uarmL;
    L.ankle.copy(_wp[thigh + 2]); L.foot.copy(_wq[thigh + 2]); L.knee.copy(_wp[thigh + 1]); L.bend.copy(L.knee).sub(_h.addVectors(_wp[thigh], L.ankle).multiplyScalar(0.5)).normalize();
    L.wrist.copy(_wp[arm + 2]); L.hand.copy(_wq[arm + 2]); L.elbow.copy(_wp[arm + 1]).sub(_h.addVectors(_wp[arm], L.wrist).multiplyScalar(0.5)).normalize();
    L.along = clamp((L.wrist.z - _wp[thigh].z) / (L.knee.z - _wp[thigh].z), 0, 1); // where on the thigh the hand lies: 0 at the hip .. 1 at the knee
  }
  pose.root.y += up;
  for (let k = 0; k < 2; k++) {
    const L = _legs[k]; if (L.ankle.y > ANKLE_H + 0.05) L.ankle.y += up; else { L.ankle.y += Math.max(0, up - LEG_SPARE); L.ankle.z = Math.min(L.ankle.z, -out); } // (the upper one of two crossed legs goes with the body)
    legAt(pose, k ? 1 : -1, L.ankle, L.bend, L.foot);
  }
  forward(pose);
  for (let k = 0; k < 2; k++) { const L = _legs[k]; _k0.subVectors(_wp[k ? BONE.shinR : BONE.shinL], L.knee).multiplyScalar(L.along); _k0.y += up * (1 - L.along); armTo(pose, k ? 1 : -1, L.wrist.add(_k0), _k1.copy(L.elbow)); }
  forward(pose);
  for (let k = 0; k < 2; k++) { const b = k ? BONE.handR : BONE.handL; pose.q[b].copy(_q.copy(_wq[b - 1]).invert()).multiply(_legs[k].hand); }
  return pose;
}

/**
 * Sitting on a step, low: the seat is only SIT_STEP_DROP above the feet (two 0.13 m risers), so
 * the knees come up above the hips. The right foot rests on the tread between (one riser up, close
 * in), the left is stretched down to the tread below; the body leans forward, the right forearm on
 * the raised knee. The instance origin is at the level of the lower foot, below the front edge of
 * the seat; that foot is 0.69 m in front (clear of the tread between, 0.6 m deep). Loop 4 s.
 */
export const SIT_STEP_DROP = 0.26;
export function poseSitStep(pose, t) {
  const br = wave(t, 4);
  pose.root.set(0, SIT_STEP_DROP + 0.095, 0.06);
  setE(pose.q[BONE.pelvis], 0.2, 0, 0);
  setE(pose.q[BONE.chest], -0.5 - 0.015 * br, -0.06, 0);
  setE(pose.q[BONE.head], 0.26, 0.12 * wave(t, 4, 0.2) + 0.06, 0);
  legTo(pose, -1, _a.set(-0.14, ANKLE_H, -0.69), 0, 0.16);
  legTo(pose, 1, _a.set(0.13, SIT_STEP_DROP / 2 + ANKLE_H, -0.36), 0, 0.1);
  // right forearm across the raised knee (the hand that holds a cup or a phone), left hand on the
  // left thigh (a tote hangs from it beside the leg)
  armTo(pose, 1, _a.set(0.10, 0.66, -0.25), _v.set(0.8, -0.2, 0.5));
  armTo(pose, -1, _a.set(-0.15, 0.43, -0.20), _v.set(-0.8, 0, 0.6));
  setE(pose.q[BONE.handR], 0.5, -0.5, -0.2); setE(pose.q[BONE.handL], 0.9, 0.3, 0.2);
  return pose;
}

/** On the bicycle of RIDE, crank turned `phase` of a turn from the right pedal forward. */
export function poseRide(pose, phase) {
  const a = TAU * phase;
  pose.root.set(0, RIDE.saddle[1] + 0.075, RIDE.saddle[2] - 0.02);
  setE(pose.q[BONE.pelvis], -0.42, 0.04 * Math.sin(a), 0.03 * Math.sin(a));
  setE(pose.q[BONE.chest], -0.22, -0.04 * Math.sin(a), 0);
  setE(pose.q[BONE.head], 0.62, 0, 0);
  const [bx, by, bz] = RIDE.bb, c = RIDE.crank;
  // right pedal at angle a (0 = forward, then down), left half a turn on
  for (const side of [1, -1]) {
    const ang = side > 0 ? a : a + Math.PI;
    const py = by - c * Math.sin(ang), pz = bz - c * Math.cos(ang);
    const pitch = -0.12 - 0.22 * (0.5 + 0.5 * Math.sin(ang + 0.6)); // ankling: toes down at the back
    // ball of the foot on the pedal: the ankle sits behind and above it
    _a.set(side * (RIDE.pedalX - 0.01), py + ANKLE_H * Math.cos(pitch) - 0.13 * Math.sin(pitch) + 0.012,
      pz + ANKLE_H * Math.sin(pitch) + 0.13 * Math.cos(pitch));
    legTo(pose, side, _a, pitch, 0.02);
  }
  const [gx, gy, gz] = RIDE.grip;
  armTo(pose, -1, _a.set(-gx + 0.015, gy + 0.072, gz + 0.053), _v.set(-0.5, -0.3, 0.8));
  armTo(pose, 1, _a.set(gx - 0.015, gy + 0.072, gz + 0.053), _v.set(0.5, -0.3, 0.8));
  for (const side of [1, -1]) hand(pose, side, 0.06, -1.35, side * 0.08); // the palms on the grips, the fingers round them
  return pose;
}

/**
 * Getting on the bicycle of RIDE from its left side, in the bike's frame like 'ride'. u = 0:
 * standing beside it (MOUNT_SIDE to the left, MOUNT_BACK behind the bottom bracket), both hands on
 * the grips. The right leg then swings back and over the rear wheel and the saddle and comes down
 * on the right pedal. u = 1: astride in front of the saddle, left foot on the ground, right foot
 * on its pedal (crank turned `phase`), the way a rider waits at a light. Run u backwards to get
 * off. The hands stay on the grips throughout.
 */
export const MOUNT_SIDE = 0.34, MOUNT_BACK = 0.10;
// per key: root x y z | pelvis pitch yaw roll | chest pitch | head pitch | left ankle x y z, foot
// pitch | right ankle x y z, foot pitch (the last key's right ankle is put on the pedal)
const MOUNT_U = [0, 0.22, 0.48, 0.72, 1];
const MOUNT_KEYS = [
  [-0.34, 0.945, 0.10, -0.20, 0.00, 0.00, -0.30, 0.42, -0.455, ANKLE_H, 0.10, 0.00, -0.225, ANKLE_H, 0.13, 0.00],
  [-0.32, 0.950, 0.10, -0.40, 0.10, 0.05, -0.32, 0.58, -0.445, ANKLE_H, 0.10, 0.00, -0.240, 0.40, 0.60, -0.70],
  [-0.25, 0.965, 0.10, -0.62, 0.20, 0.12, -0.26, 0.76, -0.420, 0.130, 0.10, -0.30, 0.020, 1.10, 0.86, -0.50],
  [-0.13, 0.950, 0.05, -0.42, 0.08, 0.05, -0.26, 0.60, -0.380, 0.100, 0.07, -0.10, 0.200, 0.72, 0.40, -0.40],
  [-0.06, 0.900, -0.06, -0.12, 0.00, 0.00, -0.20, 0.30, -0.330, ANKLE_H, 0.03, 0.00, 0, 0, 0, -0.2],
].map((k) => Float64Array.from(k));
const _mk = new Float64Array(16), _mEnd = new Float64Array(16);
const mountKey = (j) => (j >= 4 ? _mEnd : MOUNT_KEYS[j < 0 ? 0 : j]);
export function poseMount(pose, u, phase = 0) {
  // the right foot ends on its pedal, wherever the crank is
  const a = TAU * phase, pitch = -0.2;
  _mEnd.set(MOUNT_KEYS[4]);
  _mEnd[12] = RIDE.pedalX - 0.01;
  _mEnd[13] = RIDE.bb[1] - RIDE.crank * Math.sin(a) + ANKLE_H * Math.cos(pitch) - 0.13 * Math.sin(pitch) + 0.012;
  _mEnd[14] = RIDE.bb[2] - RIDE.crank * Math.cos(a) + ANKLE_H * Math.sin(pitch) + 0.13 * Math.cos(pitch);
  u = clamp(u, 0, 1);
  let i = 0;
  while (i < 3 && u > MOUNT_U[i + 1]) i++;
  const t = (u - MOUNT_U[i]) / (MOUNT_U[i + 1] - MOUNT_U[i]), t2 = t * t, t3 = t2 * t;
  const k0 = mountKey(i - 1), k1 = mountKey(i), k2 = mountKey(i + 1), k3 = mountKey(i + 2);
  for (let n = 0; n < 16; n++) { // Catmull-Rom through the keys
    _mk[n] = 0.5 * (2 * k1[n] + (k2[n] - k0[n]) * t + (2 * k0[n] - 5 * k1[n] + 4 * k2[n] - k3[n]) * t2 + (3 * k1[n] - k0[n] - 3 * k2[n] + k3[n]) * t3);
  }
  const m = _mk;
  pose.root.set(m[0], m[1], m[2]);
  setE(pose.q[BONE.pelvis], m[3], m[4], m[5]);
  setE(pose.q[BONE.chest], m[6], -0.7 * m[4], -0.6 * m[5]); // the shoulders stay square to the bars
  setE(pose.q[BONE.head], m[7], -0.3 * m[4], 0);
  legTo(pose, -1, _a.set(m[8], Math.max(ANKLE_H, m[9]), m[10]), m[11], 0.08);
  legTo(pose, 1, _a.set(m[12], Math.max(ANKLE_H, m[13]), m[14]), m[15], 0.04);
  const [gx, gy, gz] = RIDE.grip;
  armTo(pose, -1, _a.set(-gx + 0.015, gy + 0.072, gz + 0.053), _v.set(-0.5, -0.3, 0.8));
  armTo(pose, 1, _a.set(gx - 0.015, gy + 0.072, gz + 0.053), _v.set(0.5, -0.3, 0.8));
  for (const side of [1, -1]) hand(pose, side, 0.06, -1.35, side * 0.08); // the palms on the grips, the fingers round them
  return pose;
}

/**
 * At the wheel of a car. `turn`: how far the steering wheel is turned, rad to the left; the hands stay on its rim. C: that car for somebody of the
 * reference size (cabinOf), hair: how much more than usual he has on his head, m: the origin is on the ground below the middle of his seat, the car's front is -z.
 */
export function poseDrive(pose, turn, C, hair = 0) {
  setE(pose.q[BONE.pelvis], 0.27, 0, 0); setE(pose.q[BONE.chest], 0.0, 0, 0); setE(pose.q[BONE.head], -0.25, 0, 0);
  // as deep in the seat as the roof asks for: what is over the hips when one leans back like this is DRIVE_UP
  pose.root.set(0, Math.min(C.seat + 0.085, C.ceil - DRIVE_UP - hair), Math.min(C.back - 0.13, C.wheelZ + 0.37)); // (somebody small has the seat farther forward)
  const fz = pose.root.z - 0.7;
  legTo(pose, -1, _a.set(-0.17, C.floor + 0.105, fz + 0.03), 0.3, 0.16); legTo(pose, 1, _a.set(0.12, C.floor + 0.105, fz), 0.3, 0.1);
  for (const side of [-1, 1]) wheelHand(pose, side, turn, C);
  return pose;
}
/** From the hips' joint to the top of the hair, poseDrive (m). */
export const DRIVE_UP = 0.80;
const RIM_AT = 0.3, _rim = new THREE.Vector3(), _radial = new THREE.Vector3(), _tangent = new THREE.Vector3(), _down = new THREE.Vector3(), _wristQ = new THREE.Quaternion();
/** Where a hand holds the rim: into _rim, with _radial (outward) and _tangent (the way the rim runs, anticlockwise as the driver sees it). */
function rimPoint(side, turn, C) {
  const a = (side < 0 ? Math.PI - RIM_AT : RIM_AT) + turn, c = Math.cos(a), s = Math.sin(a), C_ = Math.cos(C.tilt), S = Math.sin(C.tilt);
  _radial.set(c, s * C_, -s * S); _tangent.set(-s, c * C_, -c * S);
  return _rim.set(0, C.wheelY, C.wheelZ).addScaledVector(_radial, C.wheelR);
}
/** Where on the rim that is (for tests and tools). */
export const rimAt = (side, turn, C, out = new THREE.Vector3()) => out.copy(rimPoint(side, turn, C));
/** One hand on the rim, the thumb up along it. */
function wheelHand(pose, side, turn, C) {
  rimPoint(side, turn, C); _down.set(0, -Math.sin(C.tilt), -Math.cos(C.tilt)); // away from the driver, along the wheel's axle
  _a.copy(_rim).addScaledVector(_down, -0.075).addScaledVector(_radial, 0.022);
  armTo(pose, side, _a, _v.set(side * 0.75, -1, 0.35));
  const u = side < 0 ? BONE.uarmL : BONE.uarmR;
  _down.copy(_rim).sub(_a).normalize(); _tangent.multiplyScalar(-side); boneBasis(_wristQ, _down, _tangent);
  _fw.copy(pose.q[0]).multiply(pose.q[1]).multiply(pose.q[u]).multiply(pose.q[u + 1]).invert(); pose.q[u + 2].copy(_fw).multiply(_wristQ);
}
/** Rowing, seated BOAT.seat over the boat's floor (src/row-boat.js says how the oars lie): how far forward the back leans; where each hand holds its oar, [right of the middle, up, back]. */
export const rowAt = { lean: 0, seat: 0.23, sit: 0.03, feet: 0.79, left: [-0.25, 0.6, -0.35], right: [0.25, 0.6, -0.35] };
export function poseRow(pose, R = rowAt) {
  setE(pose.q[BONE.pelvis], 0.05 - R.lean * 0.6, 0, 0); setE(pose.q[BONE.chest], -R.lean * 0.5, 0, 0); setE(pose.q[BONE.head], R.lean * 0.75 - 0.08, 0, 0);
  pose.root.set(0, R.seat + 0.095, R.sit);
  legTo(pose, -1, _a.set(-0.11, 0.12, -R.feet), 0.8, 0.1); legTo(pose, 1, _a.set(0.11, 0.12, -R.feet), 0.8, 0.1);
  for (const side of [-1, 1]) {
    const h = side < 0 ? R.left : R.right; _rim.set(h[0], h[1], h[2]); _down.set(-0.12 * side, -0.35, -0.9).normalize(); // over the handle from above, the thumbs to the middle
    armTo(pose, side, _a.copy(_rim).addScaledVector(_down, -0.075).add(_v.set(0, 0.022, 0)), _v.set(side * 0.7, -1, 0.5));
    const u = side < 0 ? BONE.uarmL : BONE.uarmR; boneBasis(_wristQ, _down, _tangent.set(side, 0, 0));
    _fw.copy(pose.q[0]).multiply(pose.q[1]).multiply(pose.q[u]).multiply(pose.q[u + 1]).invert(); pose.q[u + 2].copy(_fw).multiply(_wristQ);
  }
  return pose;
}
/** How far the door is open, 0..1, while somebody gets in (u 0..1); getting out is the same backwards. */
/** A high cab is climbed into: so many times as long as into a car. */
export const climbTime = (cab) => 1 + Math.max(0, cab.floor - 0.32) * 2.2;
export const doorAt = (u, side) => { const q = enterAt(u, side); return smoothstep(q, 0.13, 0.4) * (1 - smoothstep(q, 0.82, 0.97)); };
/** Through the right door he first sits on that seat and then slides over. */
const enterAt = (u, side) => (side > 0 ? Math.min(1, u / 0.72) : u);
const ENTER_U = [0, 0.3, 0.5, 0.72, 0.88, 1], EK = ENTER_U.map(() => new Float64Array(15)), _ek = new Float64Array(15), _drive = new Pose(), _outer = Array.from({ length: 3 }, () => new THREE.Quaternion());
/** That ankle no farther from the hip than a leg reaches with the knee a little bent: from quite straight it would snap. */
function within(pose, side, ankle) {
  const j = JOINTS[side < 0 ? BONE.thighL : BONE.thighR]; _hip.subVectors(j, JOINTS[0]).applyQuaternion(pose.q[0]).add(pose.root); return short(ankle, _hip, THIGH_LEN + SHIN_LEN);
}
/** p drawn towards `from` as it comes near `length`, never farther. */
function short(p, from, length) { const d = p.distanceTo(from), L = length * 0.985, over = d - L * 0.9; return over > 0 ? p.sub(from).multiplyScalar((L * 0.9 + L * 0.1 * (1 - Math.exp(-over / (L * 0.1)))) / d).add(from) : p; }
/**
 * Getting into a car, u = 0: beside its door, facing it .. 1: poseDrive. W, all of it for the reference size like C: side (-1 the left door, 1 the
 * right one), x, z: where he stands, x outward from the middle of that seat; shift: that seat's place beside the driver's; hx, hz: the door's hinge,
 * outward from the same seat; len: its length; grip: the height of the handle; open: how far it is open now, rad; rise: how much higher than the car's
 * wheels he stands (a kerb). The frame is poseDrive's.
 */
export function poseEnter(pose, u, W, turn, C, hair = 0) {
  poseDrive(_drive, turn, C, hair); if (u >= 1) return pose.copy(_drive);
  const s = W.side, q = enterAt(u, s), X = W.x, Z = W.z, ry = _drive.root.y, rz = _drive.root.z, fl = C.floor + 0.105, fz = rz - 0.67;
  // root x (outward) y z, how far he faces the car, the hips' lean ahead, the chest's, the head's | ankles: the one nearer the car x y z, the other x y z | their turn
  const stand = (k, x, y, z, a, p) => { const K = EK[k], c = Math.cos(a) * 0.1, n = Math.sin(a) * 0.1; K[0] = x; K[1] = y + W.rise; K[2] = z; K[3] = a; K[4] = p; K[5] = p * 0.6; K[6] = -p * 0.8; K[7] = x - c; K[8] = ANKLE_H + W.rise; K[9] = z + n; K[10] = x + c; K[11] = ANKLE_H + W.rise; K[12] = z - n; K[13] = K[14] = a; };
  const key = (k, ...v) => { for (let i = 0; i < 15; i++) EK[k][i] = v[i]; };
  stand(0, X, 0.945, Z, 1.2, 0); stand(1, X + 0.03, 0.935, Z + 0.05, 1.05, -0.12);
  key(2, X * 0.62, Math.min(0.88 + W.rise * 0.6, C.ceil - 0.56), lerp(Z, rz, 0.7), 0.4, -0.36, -0.28, 0.35, 0.26, fl + 0.24, rz - 0.42, X * 0.68, ANKLE_H + W.rise, rz - 0.02, 0.1, 0.5);
  key(3, 0.2, ry + 0.03, rz + 0.02, 0.12, -0.38, -0.3, 0.35, -0.12, fl, fz, X * 0.54, ANKLE_H + W.rise, rz - 0.36, 0, 0.3);
  key(4, 0.02, ry + 0.005, rz, 0, 0.05, -0.1, 0, -0.12, fl, fz, 0.32, fl + 0.18, fz + 0.12, 0, 0.1);
  key(5, 0, ry, rz, 0, 0.27, 0, -0.25, -0.12, fl, fz, 0.17, fl, fz + 0.03, 0, 0);
  let i = 0; while (i < 4 && q > ENTER_U[i + 1]) i++;
  const t = (q - ENTER_U[i]) / (ENTER_U[i + 1] - ENTER_U[i]), t2 = t * t, t3 = t2 * t, k0 = EK[Math.max(0, i - 1)], k1 = EK[i], k2 = EK[i + 1], k3 = EK[Math.min(5, i + 2)], m = _ek;
  for (let n = 0; n < 15; n++) m[n] = 0.5 * (2 * k1[n] + (k2[n] - k0[n]) * t + (2 * k0[n] - 5 * k1[n] + 4 * k2[n] - k3[n]) * t2 + (3 * k1[n] - k0[n] - 3 * k2[n] + k3[n]) * t3); // Catmull-Rom, as in poseMount
  poseStand(pose, 0);
  pose.root.set(W.shift + s * m[0], m[1], m[2]); setE(pose.q[BONE.pelvis], m[4], s * m[3], 0); setE(pose.q[BONE.chest], m[5], 0, 0); setE(pose.q[BONE.head], m[6], 0, 0);
  _lp.set(-Math.sin(s * m[3]), 0.9, -Math.cos(m[3])); // the knees: ahead and up
  legAt(pose, -s, within(pose, -s, _a.set(W.shift + s * m[7], Math.max(ANKLE_H, m[8]), m[9])), _lp, setE(_fq, 0, s * m[13], 0));
  _lp.set(-Math.sin(s * m[3]) + s * 0.25, 0.9, -Math.cos(m[3]));
  legAt(pose, s, within(pose, s, _a.set(W.shift + s * m[10], Math.max(ANKLE_H, m[11]), m[12])), _lp, setE(_fq, 0, s * m[14], 0));
  // the hand away from the car has the door: the handle, then its edge from inside, until it is shut
  const w = smoothstep(q, 0, 0.17) * (1 - smoothstep(q, 0.86, 1)), inner = smoothstep(q, 0.36, 0.5), at = lerp(W.len * 0.86, W.len * 0.62, inner), off = lerp(0.05, -0.12, inner), so = Math.sin(W.open), co = Math.cos(W.open);
  if (w > 0) {
    const o = s < 0 ? BONE.uarmL : BONE.uarmR; for (let k = 0; k < 3; k++) _outer[k].copy(pose.q[o + k]);
    _a.set(W.shift + s * (W.hx + at * so + off * co), W.grip + 0.06 * inner, W.hz + at * co - off * so); armTo(pose, s, _a, _v.set(s * 0.8, -0.8, 0.3)); short(_a, _shoulder, UARM_LEN + FARM_LEN); armTo(pose, s, _a, _v.set(s * 0.8, -0.8, 0.3)); hand(pose, s, 0.8, -1.3, 0);
    if (w < 1) for (let k = 0; k < 3; k++) pose.q[o + k].slerpQuaternions(_outer[k], _q.copy(pose.q[o + k]), w);
  }
  if (s < 0) { // the other one goes ahead to the wheel and helps him down
    const v = smoothstep(q, 0.5, 0.74); if (v > 0) { for (let k = 0; k < 3; k++) _outer[k].copy(pose.q[BONE.uarmR + k]); wheelHand(pose, 1, turn, C); if (v < 1) for (let k = 0; k < 3; k++) pose.q[BONE.uarmR + k].slerpQuaternions(_outer[k], _q.copy(pose.q[BONE.uarmR + k]), v); }
  }
  const e = s < 0 ? smoothstep(u, 0.88, 1) : smoothstep(u, 0.7, 1); if (e > 0) blendPose(pose, pose, _drive, e);
  return pose;
}
/** What poseEnter wants to know of a door: `cab` as below, side, the spot before it (r m beside the car's middle, u m ahead of it), `rise` m; for somebody h tall. */
export function entryOf(cab, h, side, r, u, rise = 0, out = {}) {
  const sx = -cab.x; out.side = side; out.x = (Math.abs(r) - sx) / h; out.z = -u / h; out.shift = side > 0 ? 2 * sx / h : 0; out.rise = rise / h;
  out.hx = (cab.hinge[0] - sx) / h; out.hz = cab.hinge[1] / h; out.len = (cab.door[0] - cab.hinge[1]) / h; out.grip = cab.door[1] / h; return out;
}
/** `cab` of a body of src/vehicle-bodies.js for somebody `h` times the reference size, tilt: how far its steering wheel leans. Into `out`. */
export function cabinOf(cab, h, tilt, out = {}) {
  out.seat = cab.seat / h; out.back = cab.back / h; out.floor = cab.floor / h; out.ceil = cab.ceil / h; out.wheelY = cab.wheel[0] / h; out.wheelZ = cab.wheel[1] / h; out.wheelR = cab.wheel[2] / h; out.tilt = tilt; return out;
}

// ---- the insides (src/interiors-people.js) --------------------------------------------------------------------------
/** At a table as in poseSitTable, both hands on the keys of a laptop; now and then the eyes go up from the screen. */
export function poseSitType(pose, t) {
  const br = wave(t, 4), up = smoothstep(t, 5.6, 6) - smoothstep(t, 7.2, 7.7), key = (a, b) => 0.007 * Math.max(0, wave(t, a, b)) * (1 - up);
  pose.root.set(0, 0.545, 0.14);
  setE(pose.q[BONE.pelvis], 0.04, 0, 0);
  setE(pose.q[BONE.chest], -0.2 - 0.012 * br + 0.05 * up, 0.015 * wave(t, 8), 0);
  setE(pose.q[BONE.head], -0.17 + 0.26 * up, 0.05 * wave(t, 8, 0.3) - 0.3 * up, 0);
  legTo(pose, -1, _a.set(-0.13, ANKLE_H, -0.27), 0, 0.1);
  legTo(pose, 1, _a.set(0.12, ANKLE_H, -0.2), 0, 0.12);
  armTo(pose, -1, _a.set(-0.085, 0.8 + key(0.5, 0), -0.23), _v.set(-0.9, -0.5, 0.3));
  armTo(pose, 1, _a.set(0.085 + 0.01 * wave(t, 2), 0.8 + key(0.4, 0.3), -0.23), _v.set(0.9, -0.5, 0.3));
  setE(pose.q[BONE.handL], 0.3, 0.75, 0); setE(pose.q[BONE.handR], 0.3, -0.75, 0);
  return pose;
}
/** At a table, a paper cup in the right hand: it stands on the table, goes up to the mouth, and down again. */
export function poseSitDrink(pose, t) {
  const br = wave(t, 4), sip = smoothstep(t, 3.6, 4.7) - smoothstep(t, 5.7, 6.8), sl = wave(t, 8);
  pose.root.set(0, 0.545, 0.15);
  setE(pose.q[BONE.pelvis], 0.05, 0, 0);
  setE(pose.q[BONE.chest], -0.17 - 0.012 * br + 0.1 * sip, 0.04 * sl, 0);
  setE(pose.q[BONE.head], -0.06 + 0.2 * sip, 0.28 * sl * (1 - sip), 0);
  legTo(pose, -1, _a.set(-0.12, ANKLE_H, -0.2), 0, 0.12);
  legTo(pose, 1, _a.set(0.12, ANKLE_H, -0.29), 0, 0.1);
  armTo(pose, -1, _a.set(-0.13, 0.785, -0.24), _v.set(-0.9, -0.6, 0.2));
  armTo(pose, 1, _a.set(lerp(0.17, 0.116, sip), lerp(0.84, 1.155, sip), lerp(-0.26, -0.01, sip)), _v.set(lerp(0.8, 0.65, sip), lerp(-0.7, -1, sip), 0.2));
  setE(pose.q[BONE.handL], 0.35, 0.8, 0); hand(pose, 1, lerp(1.45, 0.87, sip), -1.4 - 0.47 * sip, 1.23 * sip); // (fitted: the lid's rim at the lips)
  return pose;
}
/** Seated, telling somebody something: the hands speak too, with pauses. */
export function poseSitTalk(pose, t) {
  const g = wave(t, 2), h = wave(t, 8), on = 0.5 + 0.5 * wave(t, 4, 0.1), br = wave(t, 4);
  pose.root.set(0, 0.545, 0.16);
  setE(pose.q[BONE.pelvis], 0.08, 0, 0);
  setE(pose.q[BONE.chest], -0.14 - 0.012 * br, 0.07 * h, 0.01 * h);
  setE(pose.q[BONE.head], 0.02 + 0.05 * wave(t, 2, 0.3) * on, 0.16 * h, 0.03 * h);
  legTo(pose, -1, _a.set(-0.13, ANKLE_H, -0.27), 0, 0.12);
  legTo(pose, 1, _a.set(0.13, ANKLE_H, -0.21), 0, 0.12);
  armTo(pose, 1, _a.set(0.15 + 0.05 * h, 0.87 + 0.07 * g * on, -0.23), _v.set(0.8, -0.8, 0.3)); setE(pose.q[BONE.handR], 0.15 + 0.2 * h, -0.9, -0.2);
  armTo(pose, -1, _a.set(-0.15 - 0.03 * h, 0.82 + 0.05 * (1 - g) * on, -0.22), _v.set(-0.8, -0.8, 0.3)); setE(pose.q[BONE.handL], 0.15 - 0.2 * h, 0.9, 0.2);
  return pose;
}
/** On a sofa or a bench without a table, a laptop on the knees (LAP: where it lies). */
export function poseSitLap(pose, t) {
  const br = wave(t, 4), up = smoothstep(t, 2.4, 2.8) - smoothstep(t, 4.2, 4.7), key = (a, b) => 0.007 * Math.max(0, wave(t, a, b)) * (1 - up);
  pose.root.set(0, 0.545, 0.2);
  setE(pose.q[BONE.pelvis], 0.12, 0, 0);
  setE(pose.q[BONE.chest], -0.17 - 0.012 * br, 0, 0);
  setE(pose.q[BONE.head], -0.34 + 0.4 * up, 0.35 * up, 0);
  legTo(pose, -1, _a.set(-0.1, ANKLE_H, -0.22), 0, 0.06);
  legTo(pose, 1, _a.set(0.1, ANKLE_H, -0.24), 0, 0.06);
  armTo(pose, -1, _a.set(-0.085, 0.71 + key(0.5, 0), -0.08), _v.set(-0.9, -0.3, 0.5));
  armTo(pose, 1, _a.set(0.085, 0.71 + key(0.4, 0.3), -0.08), _v.set(0.9, -0.3, 0.5));
  setE(pose.q[BONE.handL], 0.3, 0.7, 0); setE(pose.q[BONE.handR], 0.3, -0.7, 0);
  return pose;
}
/** Where a laptop lies on the knees in poseSitLap: up, ahead (m, from the origin of the pose). */
export const LAP = { up: 0.635, ahead: 0.14 };
/** Looks up at somebody: at a table, or leaning back; side: -1 to the left, 0 ahead, 1 to the right. */
export function poseSitLook(pose, t, side, table) {
  const br = wave(t, 4), nod = 0.05 * wave(t, 2) * smoothstep(wave(t, 4, 0.2), 0, 0.6);
  if (table) poseSitTable(pose, 0); else poseSit(pose, 0);
  setE(pose.q[BONE.chest], (table ? -0.13 : 0.03) - 0.012 * br, -0.28 * side, 0);
  setE(pose.q[BONE.head], (table ? 0.08 : -0.1) + nod, -0.72 * side, 0.03 * side);
  if (table) { armTo(pose, -1, _a.set(-0.12, 0.785, -0.26), _v.set(-0.9, -0.6, 0.2)); armTo(pose, 1, _a.set(0.13, 0.785, -0.24), _v.set(0.9, -0.6, 0.2)); } else {
    armTo(pose, -1, _a.set(-0.15, 0.685, -0.1), _v.set(-0.55, -0.2, 0.7)); armTo(pose, 1, _a.set(0.14, 0.685, -0.07), _v.set(0.55, -0.2, 0.7));
    hand(pose, -1, 0.12, -1.35, -0.15); hand(pose, 1, 0.12, -1.35, 0.1);
  }
  return pose;
}
/** Standing at a counter or a bench 0.9 to 1.05 m high, busy with something on it. */
export function poseWork(pose, t) {
  poseStand(pose, t);
  const g = wave(t, 2), h = wave(t, 8), k = wave(t, 4, 0.2), up = smoothstep(t, 6, 6.4) - smoothstep(t, 7.3, 7.8);
  setE(pose.q[BONE.chest], -0.17 + 0.06 * up, 0.12 * h, 0);
  setE(pose.q[BONE.head], -0.3 + 0.34 * up, 0.12 * h + 0.25 * up, 0);
  armTo(pose, 1, _a.set(0.13 + 0.06 * h, 1.09 + 0.02 * g, -0.33 - 0.03 * k), _v.set(0.8, -0.8, 0.4)); setE(pose.q[BONE.handR], 0.2, -0.7, -0.1);
  armTo(pose, -1, _a.set(-0.14 + 0.05 * h, 1.08 - 0.012 * g, -0.31 + 0.03 * k), _v.set(-0.8, -0.8, 0.4)); setE(pose.q[BONE.handL], 0.2, 0.7, 0.1);
  return pose;
}

// ---- in the water: the origin on its surface, which is opaque in the game; so what is meant to be seen is above y = 0 ----
/** A closed way through points [phase, x, y, z, how far the elbow points up], the way of a wrist: between them smooth. */
function stroke(keys, ph, out) {
  const n = keys.length; let i = 0; while (i < n - 1 && keys[i + 1][0] <= ph) i++;
  const b = keys[i], c = keys[(i + 1) % n], a = keys[(i + n - 1) % n], d = keys[(i + 2) % n], t = (ph - b[0]) / ((i === n - 1 ? 1 : c[0]) - b[0]);
  const f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
  out.set(f(1), f(2), f(3)); return f(4);
}
//                  in: ahead of the shoulder     the pull, under water          out at the hip    over the water, the elbow high
const CRAWL_ARM = [[0, 0.17, -0.02, -0.97, 0.7], [0.18, 0.18, -0.13, -1.0, 0.5], [0.4, 0.2, -0.47, -0.72, 0.3], [0.56, 0.12, -0.46, -0.32, 0.3], [0.7, 0.26, 0.02, 0.04, 1], [0.8, 0.42, 0.17, -0.2, 1.3], [0.9, 0.36, 0.16, -0.62, 1.2]];
const BACK_ARM = [[0, 0.2, -0.03, -0.99, 0], [0.16, 0.42, -0.22, -0.82, -0.6], [0.32, 0.52, -0.26, -0.45, -0.8], [0.48, 0.3, -0.24, -0.02, -0.4], [0.6, 0.22, 0.05, 0.04, 0], [0.72, 0.21, 0.42, -0.2, 0], [0.86, 0.2, 0.44, -0.66, 0]];
const _sk = new THREE.Vector3(), _roll = new THREE.Quaternion();
const rollBy = (q, a) => q.multiply(_roll.setFromAxisAngle(_v.set(0, 1, 0), a));
/** Front crawl, head first along -z. Loop: both arms once, a breath to the right; six beats of the legs. */
export function poseCrawl(pose, ph) {
  const s = Math.sin((ph - 0.05) * TAU), breath = smoothstep(ph, 0.24, 0.36) - smoothstep(ph, 0.48, 0.6); // the right arm is half a loop behind: over the water at 0.2 to 0.5
  pose.root.set(0, -0.045 + 0.012 * Math.cos(2 * ph * TAU), 0);
  rollBy(setE(pose.q[BONE.pelvis], -Math.PI / 2 + 0.03, 0, 0), -0.26 * s);
  setE(pose.q[BONE.chest], 0.07, -0.26 * s, 0);
  setE(pose.q[BONE.head], 0.3 - 0.12 * breath, 0.5 * s * (1 - breath) - 0.75 * breath, 0);
  for (const side of [-1, 1]) {
    const b = side < 0 ? BONE.thighL : BONE.thighR, k = Math.sin((3 * ph + (side < 0 ? 0 : 0.5)) * TAU);
    setE(pose.q[b], 0.02 + 0.13 * k, 0, 0); setE(pose.q[b + 1], -0.1 - 0.09 * Math.sin((3 * ph + (side < 0 ? 0 : 0.5) - 0.2) * TAU), 0, 0); setE(pose.q[b + 2], -1.0, 0, 0);
    const up = stroke(CRAWL_ARM, frac(ph + (side < 0 ? 0 : 0.5)), _sk); _sk.x *= side;
    armTo(pose, side, _a.copy(_sk), _v.set(side * 0.8, up, 0.1)); setE(pose.q[side < 0 ? BONE.handL : BONE.handR], 0.12, 0, 0);
  }
  return pose;
}
/** On the back, head first along -z too: he looks at the ceiling, the arms go over straight. */
export function poseBackstroke(pose, ph) {
  const s = Math.sin((ph - 0.05) * TAU);
  pose.root.set(0, -0.06, 0);
  rollBy(setE(pose.q[BONE.pelvis], Math.PI / 2 - 0.08, Math.PI, 0), 0.24 * s);
  setE(pose.q[BONE.chest], 0.05, 0.22 * s, 0);
  setE(pose.q[BONE.head], 0.22, -0.46 * s, 0);
  for (const side of [-1, 1]) { // (on the back the right arm is on the other side of the lane)
    const b = side < 0 ? BONE.thighL : BONE.thighR, f = 3 * ph + (side < 0 ? 0 : 0.5);
    setE(pose.q[b], 0.02 + 0.15 * Math.sin(f * TAU), 0, 0); setE(pose.q[b + 1], -0.2 - 0.14 * Math.sin((f - 0.2) * TAU), 0, 0); setE(pose.q[b + 2], -1.0, 0, 0);
    const up = stroke(BACK_ARM, frac(ph + (side < 0 ? 0 : 0.5)), _sk); _sk.x *= -side;
    armTo(pose, side, _a.copy(_sk), _v.set(-side, up, 0.2)); setE(pose.q[side < 0 ? BONE.handL : BONE.handR], 0, 0, 0);
  }
  return pose;
}
/** Upright at the wall, 0.45 m from it: head and shoulders out, the forearms on the edge. Loop 4 s. */
export function posePoolEdge(pose, t) {
  const br = wave(t, 4), sl = wave(t, 4, 0.3);
  pose.root.set(0, -0.41 + 0.012 * br, 0);
  setE(pose.q[BONE.pelvis], -0.1, 0, 0); setE(pose.q[BONE.chest], -0.04, 0.05 * sl, 0); setE(pose.q[BONE.head], 0.12, 0.2 * sl, 0);
  for (const b of [BONE.thighL, BONE.thighR]) { const k = (b === BONE.thighL ? 1 : -1) * sl; setE(pose.q[b], 0.1 + 0.2 * k, 0, 0); setE(pose.q[b + 1], -0.4 - 0.15 * k, 0, 0); setE(pose.q[b + 2], -0.6, 0, 0); }
  armTo(pose, -1, _a.set(-0.1, 0.055, -0.5), _v.set(-1, 0.25, 0)); armTo(pose, 1, _a.set(0.1, 0.055, -0.5), _v.set(1, 0.25, 0));
  setE(pose.q[BONE.handL], 1.1, 0.5, 0); setE(pose.q[BONE.handR], 1.1, -0.5, 0);
  return pose;
}

// ==== clips (baked by src/crowd.js) ================================================================
/**
 * The loops a crowd plays. `gait` clips are driven by distance (phase from speed / stride),
 * the others by time (duration seconds per loop) except 'ride' (phase = crank turn).
 */
export const CLIPS = [
  { name: 'stand', frames: 48, duration: 8, pose: (p, ph) => poseStand(p, ph * 8) },
  { name: 'standB', frames: 48, duration: 8, pose: (p, ph) => mirror(poseStand(p, ph * 8)) }, // half the people stand on the other leg
  { name: 'waitB', frames: 64, duration: 8, pose: (p, ph) => mirror(poseWait(p, ph * 8)) },
  { name: 'walkShort', frames: 32, gait: { ...WALK, stride: 0.95 } },
  { name: 'walkLong', frames: 32, gait: { ...WALK, stride: 1.6 } },
  { name: 'runShort', frames: 24, gait: { ...mixGait({}, WALK, RUN, 0.85), stride: 2.1 } },
  { name: 'runLong', frames: 24, gait: { ...RUN, stride: 3.4 } },
  { name: 'wait', frames: 64, duration: 8, pose: (p, ph) => poseWait(p, ph * 8) },
  { name: 'phone', frames: 48, duration: 6, pose: (p, ph) => posePhone(p, ph * 6) },
  { name: 'sit', frames: 32, duration: 8, pose: (p, ph) => poseSit(p, ph * 8) },
  { name: 'ride', frames: 24, pose: (p, ph) => poseRide(p, ph) },
  { name: 'sitStep', frames: 16, duration: 4, pose: (p, ph) => poseSitStep(p, ph * 4) },
  { name: 'sitPhone', frames: 40, duration: 8, pose: (p, ph) => poseSitPhone(p, ph * 8) },
  { name: 'sitLegs', frames: 32, duration: 8, pose: (p, ph) => poseSitLegs(p, ph * 8) },
  { name: 'sitForward', frames: 24, duration: 8, pose: (p, ph) => poseSitForward(p, ph * 8) },
  { name: 'sitTable', frames: 40, duration: 8, pose: (p, ph) => poseSitTable(p, ph * 8) },
  { name: 'cross', frames: 24, duration: 8, pose: (p, ph) => poseCross(p, ph * 8) },
  { name: 'stretched', frames: 24, duration: 8, pose: (p, ph) => poseStretched(p, ph * 8) },
  { name: 'knees', frames: 24, duration: 8, pose: (p, ph) => poseKnees(p, ph * 8) },
  { name: 'lie', frames: 16, duration: 8, pose: (p, ph) => poseLie(p, ph * 8) },
  { name: 'talk', frames: 64, duration: 8, pose: (p, ph) => poseTalk(p, ph * 8) },
  { name: 'arms', frames: 32, duration: 8, pose: (p, ph) => poseArms(p, ph * 8) },
  { name: 'call', frames: 32, duration: 8, pose: (p, ph) => poseCall(p, ph * 8) },
  { name: 'wave', frames: 48, duration: 2, pose: (p, ph) => poseWave(p, ph * 2) },
  { name: 'give', frames: 24, duration: 4, pose: (p, ph) => poseGive(p, ph * 4) },
  { name: 'cheer', frames: 32, duration: 2, pose: (p, ph) => poseCheer(p, ph * 2) },
  { name: 'clap', frames: 48, duration: 2, pose: (p, ph) => poseClap(p, ph * 2) },
  { name: 'strum', frames: 96, duration: 8, pose: (p, ph) => poseStrum(p, ph * 8) },
  { name: 'hold', frames: 24, duration: 8, pose: (p, ph) => poseHold(p, ph * 8) },
  { name: 'point', frames: 24, duration: 8, pose: (p, ph) => posePoint(p, ph * 8) },
  { name: 'horn', frames: 40, duration: 8, pose: (p, ph) => poseHorn(p, ph * 8) },
  { name: 'sitType', frames: 80, duration: 8, pose: (p, ph) => poseSitType(p, ph * 8) },
  { name: 'sitDrink', frames: 40, duration: 8, pose: (p, ph) => poseSitDrink(p, ph * 8) },
  { name: 'sitTalk', frames: 40, duration: 8, pose: (p, ph) => poseSitTalk(p, ph * 8) },
  { name: 'sitLap', frames: 80, duration: 8, pose: (p, ph) => poseSitLap(p, ph * 8) },
  ...[['sitLookL', -1, true], ['sitLook', 0, true], ['sitLookR', 1, true], ['sitRestL', -1, false], ['sitRest', 0, false], ['sitRestR', 1, false]].map(([name, side, table]) => ({ name, frames: 16, duration: 4, pose: (p, ph) => poseSitLook(p, ph * 4, side, table) })),
  { name: 'work', frames: 40, duration: 8, pose: (p, ph) => poseWork(p, ph * 8) },
  { name: 'crawl', frames: 48, duration: 1.6, pose: poseCrawl }, { name: 'backstroke', frames: 40, duration: 1.9, pose: poseBackstroke }, { name: 'poolEdge', frames: 16, duration: 4, pose: (p, ph) => posePoolEdge(p, ph * 4) },
];
// sitting down on each of the seats: played once, not a loop
for (const [name, p] of Object.entries(POSE)) if (FEET[p] !== undefined && !FOUND.has(name)) { const c = CLIPS.find((o) => o.name === name); CLIPS.push({ name: `${name}Down`, frames: 20, once: true, pose: (q, u) => poseDown(q, (o, t) => c.pose(o, t), FEET[p], u) }); }
for (const c of CLIPS) if (c.gait) c.pose = (p, ph) => poseGait(p, ph, c.gait);
export const CLIP = Object.fromEntries(CLIPS.map((c, i) => [c.name, i]));

// ==== looks ========================================================================================
/** Look-mask bits: which overlay parts a person wears. */
export const PART = {
  hairShort: 1 << 0, hairLong: 1 << 1, hairBun: 1 << 2, hairCurly: 1 << 3, hairPony: 1 << 4, hairBuzz: 1 << 5,
  cap: 1 << 6, beanie: 1 << 7, hijab: 1 << 8, hood: 1 << 9, collar: 1 << 10, placket: 1 << 11,
  skirt: 1 << 12, dress: 1 << 13, backpack: 1 << 14, messenger: 1 << 15, tote: 1 << 16, headphones: 1 << 17,
  cup: 1 << 18, phone: 1 << 19, glasses: 1 << 20, beard: 1 << 21, open: 1 << 22, hairAny: 1 << 23, // (open: the fingers of a hand that holds no bar)
};
/**
 * Second look-mask word (instance float 7, iAnim.w): more overlay parts. A geometry part of this
 * word is tagged with the NEGATIVE bit value. The last few bits are summary flags that only the
 * cheaper levels of detail use (any hat, any backpack, anything hanging below the waist), so one
 * shell there can stand for several near parts.
 */
export const PART2 = {
  coat: 1 << 0, scarf: 1 << 1, shoulderBag: 1 << 2, sling: 1 << 3, daypack: 1 << 4, rolltop: 1 << 5,
  helmet: 1 << 6, bucket: 1 << 7, pompom: 1 << 8, shades: 1 << 9, bob: 1 << 10, afro: 1 << 11,
  bottle: 1 << 12, book: 1 << 13, suitcase: 1 << 14, straps: 1 << 15, hem: 1 << 16,
  ears: 1 << 17, fist: 1 << 18, coatFar: 1 << 19, hatAny: 1 << 20, packAny: 1 << 21, hemAny: 1 << 22, // (fist: the fingers round a bar)
  mug: 1 << 23, // a paper cup in a raised hand, held round its side (the one of PART hangs from an arm that hangs)
};
/** Colour slots (per person) used by the body triangles. 16 and up are fixed colours. */
export const SLOT = {
  skin: 0, hair: 1, top: 2, sleeve: 3, forearm: 4, hips: 5, thigh: 6, shin: 7,
  shoe: 8, sole: 9, bag: 10, strap: 11, accent: 12, headwear: 13, waist: 14, sock: 15,
  dark: 16, white: 17, steel: 18, wheel: 19, lip: 20, shade: 21, lock: 22, scarf: 23, // (lip and shade: from the skin's colour; lock: a darker strand, from the hair's; scarf: see fourMore)
};

export const SKIN_TONES = [0xf5d9c6, 0xedc3a3, 0xe2b08c, 0xd29c74, 0xbd845c, 0xa26d48, 0x8a5838, 0x70452b, 0x5a3622, 0x4f3122];
export const HAIR_COLORS = [0x1b1918, 0x1b1918, 0x2c2019, 0x3d2b1f, 0x55392a, 0x6e4a31, 0x8a6240, 0xb89466, 0xd2b47c, 0x7b3a24, 0x9a9590, 0xd8d4cc];
const CLOTH = {
  black: 0x222327, charcoal: 0x3c3f45, grey: 0x7f8389, heather: 0xa7a9ad, white: 0xe7e5e0, cream: 0xdcd2bd,
  beige: 0xc2ad8a, khaki: 0xa99567, olive: 0x5b6240, forest: 0x2e4a38, navy: 0x27344f, royal: 0x34508f,
  sky: 0x86a8cc, teal: 0x2d6b70, maroon: 0x6a2430, red: 0xa8322d, rust: 0xa65a32, mustard: 0xc79a37,
  pink: 0xd89aa6, lavender: 0x9a8fbd, brown: 0x5e4334, tan: 0x9b7a55, sage: 0x8fa18a, plum: 0x5b3150,
  camel: 0xa47c52,
};
const TOP_COLORS = ['black', 'charcoal', 'grey', 'heather', 'white', 'white', 'cream', 'beige', 'olive', 'forest', 'navy', 'navy', 'royal', 'sky', 'teal', 'maroon', 'red', 'rust', 'mustard', 'pink', 'lavender', 'brown', 'sage', 'plum'].map((k) => CLOTH[k]);
const DENIM = [0x2e3c58, 0x3b5378, 0x4c6a92, 0x6f88a8, 0x23262d, 0x3d4047];
const TROUSERS = ['black', 'charcoal', 'grey', 'khaki', 'beige', 'navy', 'olive', 'brown', 'cream'].map((k) => CLOTH[k]);
const SHOES = [0xeeeeea, 0xeeeeea, 0xe3e1dc, 0x222327, 0x222327, 0x4a3426, 0x7b5a3c, 0x8a8f96, 0x2f3d57, 0xb24a3a, 0xd9cfb8];
const BAGS = [0x222327, 0x222327, 0x3c3f45, 0x27344f, 0x2e4a38, 0x6a2430, 0x7b5a3c, 0x9b7a55, 0x5b6240, 0x86a8cc, 0xc2ad8a];
const BOOTS = [0x2a2220, 0x4a3426, 0x6b4a30, 0x8a6a48];
const DYED_HAIR = [0x6a3a7a, 0x2e5a7a, 0x8c3b4a, 0x9fb6c9, 0xc46a8a, 0x3f7a5a];
const HELMETS = [0x222327, 0x222327, 0xe7e5e0, 0x7f8389, 0x27344f, 0xa8322d, 0x2d6b70, 0xc79a37, 0x9cc4b2];
const BOOKS = [0x34508f, 0xa8322d, 0x2e4a38, 0xdcd2bd, 0x222327, 0xc79a37];
const SUITCASES = [0x222327, 0x222327, 0x3c3f45, 0x27344f, 0x7f8389, 0xa7a9ad, 0x6a2430, 0x2d6b70];

/**
 * A look, as plain data (all fields optional except that the generator fills them all):
 * {
 *   name, height (build scale 0.9..1.08), shoulders, hips, girth (0.85..1.2, 1 = average),
 *   skin, hair: { style: 'short'|'long'|'bun'|'curly'|'ponytail'|'buzz'|'bob'|'afro'|'none', color },
 *   beard, glasses: true | 'shades',
 *   headwear: null | { kind: 'cap'|'beanie'|'hijab'|'helmet'|'bucket', color, pompom? },
 *   top:    { kind: 'tshirt'|'longsleeve'|'raglan'|'polo'|'hoodie'|'jacket'|'puffer'|'vest'|'sweater'
 *             |'cardigan'|'shirt'|'flannel'|'blazer'|'coat'|'tank', color, accent, under? (sleeves
 *             of what is worn under a vest, the sleeves of a raglan, the shirt under a cardigan) },
 *   bottom: { kind: 'jeans'|'trousers'|'chinos'|'cargo'|'leggings'|'shorts'|'joggers'|'skirt'|'dress',
 *             color, legs? (tights/sock colour) },
 *   shoes:  { color, sole }, socks, scarf: null | colour,
 *   bag: null | { kind: 'backpack'|'daypack'|'rolltop'|'messenger'|'shoulder'|'sling'|'tote', color, strap },
 *   headphones: null | colour, hand: null | 'cup' | 'phone' | 'bottle' | 'book', handColor?,
 *   suitcase: null | colour (a wheeled case pulled in the right hand)
 * }
 */
export const LOOKS = [
  {
    name: 'hoodie', height: 1.0, shoulders: 1.04, hips: 0.98, girth: 1.0, skin: 0xd29c74,
    hair: { style: 'short', color: 0x2c2019 }, top: { kind: 'hoodie', color: 0x3c3f45 },
    bottom: { kind: 'jeans', color: 0x3b5378 }, shoes: { color: 0xeeeeea, sole: 0xe3e1dc },
    bag: { kind: 'backpack', color: 0x222327, strap: 0x222327 },
  },
  {
    name: 'puffer', height: 0.95, shoulders: 0.92, hips: 1.04, girth: 0.97, skin: 0xedc3a3,
    hair: { style: 'long', color: 0x55392a }, top: { kind: 'puffer', color: 0x2e4a38 },
    bottom: { kind: 'jeans', color: 0x23262d }, shoes: { color: 0xd9cfb8, sole: 0x3c3f45 },
    hand: 'cup',
  },
  {
    name: 'denim-jacket', height: 1.03, shoulders: 1.06, hips: 0.98, girth: 1.05, skin: 0x70452b,
    hair: { style: 'curly', color: 0x1b1918 }, beard: true, top: { kind: 'jacket', color: 0x4c6a92, accent: 0xe7e5e0 },
    bottom: { kind: 'trousers', color: 0x222327 }, shoes: { color: 0x222327, sole: 0xeeeeea },
    headphones: 0x222327,
  },
  {
    name: 'hijab', height: 0.94, shoulders: 0.92, hips: 1.03, girth: 0.98, skin: 0xbd845c,
    headwear: { kind: 'hijab', color: 0x6a2430 }, top: { kind: 'sweater', color: 0xc2ad8a },
    bottom: { kind: 'skirt', color: 0x27344f, legs: 0x27344f }, shoes: { color: 0x222327, sole: 0x222327 },
    bag: { kind: 'tote', color: 0xdcd2bd }, glasses: true,
  },
  {
    name: 'cap-shorts', height: 1.05, shoulders: 1.08, hips: 1.0, girth: 1.08, skin: 0xa26d48,
    hair: { style: 'short', color: 0x1b1918 }, headwear: { kind: 'cap', color: 0x27344f },
    top: { kind: 'tshirt', color: 0xe7e5e0 }, bottom: { kind: 'shorts', color: 0xa99567 },
    shoes: { color: 0x8a8f96, sole: 0xeeeeea }, socks: 0xe7e5e0, bag: { kind: 'messenger', color: 0x5b6240, strap: 0x222327 },
  },
  {
    name: 'beanie', height: 0.97, shoulders: 0.95, hips: 1.0, girth: 0.92, skin: 0xf5d9c6,
    hair: { style: 'long', color: 0xb89466 }, headwear: { kind: 'beanie', color: 0xc79a37 },
    top: { kind: 'jacket', color: 0x222327, accent: 0xa7a9ad }, bottom: { kind: 'joggers', color: 0x7f8389 },
    shoes: { color: 0xeeeeea, sole: 0xeeeeea }, bag: { kind: 'backpack', color: 0x86a8cc, strap: 0x3c3f45 },
    hand: 'phone',
  },
  {
    name: 'button-shirt', height: 1.07, shoulders: 1.0, hips: 0.98, girth: 0.92, skin: 0x8a5838,
    hair: { style: 'buzz', color: 0x1b1918 }, top: { kind: 'shirt', color: 0x86a8cc, accent: 0x7799c0 },
    bottom: { kind: 'trousers', color: 0xa99567 }, shoes: { color: 0x4a3426, sole: 0x2c2019 }, glasses: true,
  },
  {
    name: 'summer-dress', height: 0.96, shoulders: 0.9, hips: 1.02, girth: 0.95, skin: 0x5a3622,
    hair: { style: 'bun', color: 0x1b1918 }, top: { kind: 'dress', color: 0xa65a32 },
    bottom: { kind: 'dress', color: 0xa65a32 }, shoes: { color: 0xd9cfb8, sole: 0x9b7a55 },
    bag: { kind: 'messenger', color: 0x7b5a3c, strap: 0x7b5a3c },
  },
  {
    name: 'long-coat', height: 0.99, shoulders: 0.96, hips: 1.0, girth: 0.95, skin: 0xe2b08c,
    hair: { style: 'bob', color: 0x2c2019 }, top: { kind: 'coat', color: 0x9b7a55, accent: 0x7e6244 },
    bottom: { kind: 'leggings', color: 0x222327 }, shoes: { color: 0x2a2220, sole: 0x1b1918 },
    scarf: 0x6a2430, bag: { kind: 'shoulder', color: 0x4a3426, strap: 0x4a3426 }, glasses: 'shades',
  },
  {
    name: 'vest-afro', height: 1.04, shoulders: 1.05, hips: 0.99, girth: 1.02, skin: 0x5a3622,
    hair: { style: 'afro', color: 0x1b1918 }, top: { kind: 'vest', color: 0xa65a32, under: 0x3c3f45 },
    bottom: { kind: 'cargo', color: 0x5b6240 }, shoes: { color: 0xeeeeea, sole: 0xeeeeea },
    bag: { kind: 'rolltop', color: 0x2e4a38, strap: 0x222327 }, hand: 'bottle',
  },
  {
    name: 'bucket-hat', height: 0.93, shoulders: 0.9, hips: 1.04, girth: 0.93, skin: 0xbd845c,
    hair: { style: 'ponytail', color: 0x3d2b1f }, headwear: { kind: 'bucket', color: 0xdcd2bd },
    top: { kind: 'raglan', color: 0xe7e5e0, under: 0x27344f }, bottom: { kind: 'shorts', color: 0x6f88a8 },
    shoes: { color: 0xd89aa6, sole: 0xeeeeea }, socks: 0xe7e5e0, bag: { kind: 'sling', color: 0x222327, strap: 0x222327 },
    hand: 'book', handColor: 0x34508f, headphones: 0xe7e5e0,
  },
  {
    name: 'cyclist', height: 1.02, shoulders: 1.02, hips: 0.98, girth: 0.94, skin: 0xedc3a3,
    hair: { style: 'short', color: 0x8a6240 }, headwear: { kind: 'helmet', color: 0xa8322d },
    top: { kind: 'longsleeve', color: 0x2d6b70 }, bottom: { kind: 'joggers', color: 0x222327 },
    shoes: { color: 0x8a8f96, sole: 0x222327 }, bag: { kind: 'daypack', color: 0xc79a37, strap: 0x3c3f45 },
  },
];
export const CHARACTER_NAMES = LOOKS.map((l) => l.name);
export const DEFAULT_CHARACTER = CHARACTER_NAMES[0];

/** A small seeded random generator (mulberry32). rng() -> [0, 1). */
export function makeRng(seed = 1) {
  let a = (seed >>> 0) || 0x9e3779b9;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const pick = (r, list) => list[Math.floor(r() * list.length) % list.length];
const shade = (hex, k) => {
  const c = new THREE.Color(hex).multiplyScalar(k);
  return c.getHex();
};

/** Cloth or leather, or `other` where it is so near the skin's own brown that it would look like bare skin. */
const APART = 50;
function notSkin(color, skin, other) {
  const [r, g, b] = [color >> 16, (color >> 8) & 255, color & 255];
  return r > g && g > b && r - b > 25 && Math.hypot(r - (skin >> 16), g - ((skin >> 8) & 255), b - (skin & 255)) < APART ? other[(r + g + b) % other.length] : color;
}

/**
 * A random campus look. `seed` is a number or a function returning [0, 1).
 * `season` 0 (summer) .. 1 (winter) biases toward shorts and t-shirts or coats, puffers, scarves
 * and beanies. The clock has no date (a fixed late-spring sun), so callers keep the default: a
 * mild day, most people in light layers, a few in coats. `rider`: a cyclist (helmet on about half,
 * nothing carried in the hands, no tote or shoulder bag). All the mixes below are ESTIMATES (the
 * survey says nothing about what people wear); plain colours, no prints, no lettering, no logos.
 */
export function randomLook(seed = 1, { season = nowInYear().cold, rider = false } = {}) {
  const r = typeof seed === 'function' ? seed : makeRng(seed);
  const fem = r() < 0.5;
  const look = { name: 'random' };
  const g = (a, b) => a + (b - a) * (r() + r() + r()) / 3; // soft bell between a and b
  look.height = fem ? g(0.88, 1.02) : g(0.95, 1.09);
  look.shoulders = fem ? g(0.86, 0.98) : g(0.97, 1.12);
  look.hips = fem ? g(0.98, 1.1) : g(0.92, 1.03);
  look.girth = g(0.86, 1.2);
  look.skin = pick(r, SKIN_TONES);

  const dark = look.skin <= 0xa26d48;
  const hairColor = r() < 0.06 ? pick(r, DYED_HAIR) : pick(r, HAIR_COLORS.slice(0, look.skin > 0xb00000 ? 12 : 7));
  const styles = fem ? ['long', 'long', 'long', 'bun', 'ponytail', 'ponytail', 'curly', 'short', 'bob', 'bob', dark ? 'afro' : 'long']
    : ['short', 'short', 'short', 'buzz', 'curly', 'long', 'bun', dark ? 'afro' : 'short', dark ? 'buzz' : 'curly'];
  look.hair = { style: pick(r, styles), color: hairColor };
  if (!fem && r() < 0.22 && !DYED_HAIR.includes(hairColor)) look.beard = true; // (a beard has the colour of the hair: none in green)
  const gl = r();
  if (gl < 0.18) look.glasses = true;
  else if (gl < 0.27 && !rider) look.glasses = 'shades';

  const winter = r() < season;
  const hw = r();
  if (fem && hw < 0.09) { look.headwear = { kind: 'hijab', color: pick(r, TOP_COLORS) }; look.hair.style = 'none'; }
  else if (hw < 0.2) look.headwear = { kind: 'cap', color: pick(r, TOP_COLORS) };
  else if (winter && hw < (season > 1 ? 0.6 : 0.36)) look.headwear = { kind: 'beanie', color: pick(r, TOP_COLORS), pompom: r() < 0.3 };
  else if (!winter && hw < 0.25) look.headwear = { kind: 'bucket', color: pick(r, [CLOTH.cream, CLOTH.beige, CLOTH.khaki, CLOTH.black, CLOTH.olive, CLOTH.navy, CLOTH.sage]) };
  if (look.headwear?.kind === 'cap' && look.hair.style === 'curly') look.hair.style = 'short';
  if (look.headwear && look.headwear.kind !== 'hijab' && (look.hair.style === 'afro' || look.hair.style === 'bob')) look.hair.style = look.hair.style === 'afro' ? 'curly' : 'long';
  if (rider && look.headwear?.kind !== 'hijab' && r() < 0.55) { // ESTIMATE: about half the riders wear one
    look.headwear = { kind: 'helmet', color: pick(r, HELMETS) };
    if (look.hair.style === 'afro' || look.hair.style === 'curly') look.hair.style = 'short';
    if (look.hair.style === 'bob') look.hair.style = 'long';
  }

  const tops = season > 1 ? ['coat', 'coat', 'coat', 'coat', 'puffer', 'puffer', 'puffer', 'jacket', 'jacket', 'vest', 'hoodie'] : winter
    ? ['hoodie', 'hoodie', 'jacket', 'puffer', 'vest', 'sweater', 'sweater', 'shirt', 'flannel', 'coat', 'coat', 'cardigan', 'longsleeve', 'blazer']
    : ['tshirt', 'tshirt', 'tshirt', 'tshirt', 'longsleeve', 'raglan', 'polo', 'hoodie', 'shirt', 'sweater', 'jacket', 'flannel', fem ? 'tank' : 'tshirt', fem ? 'cardigan' : 'polo'];
  const topColor = pick(r, TOP_COLORS);
  look.top = { kind: pick(r, rider && winter ? tops.filter((k) => k !== 'coat') : tops), color: topColor };
  const k = look.top.kind;
  if (k === 'jacket') look.top.color = r() < 0.4 ? pick(r, DENIM.slice(0, 4)) : pick(r, [CLOTH.black, CLOTH.olive, CLOTH.khaki, CLOTH.navy, CLOTH.brown, CLOTH.tan]);
  if (k === 'coat') look.top.color = pick(r, [CLOTH.black, CLOTH.charcoal, CLOTH.camel, CLOTH.camel, CLOTH.navy, CLOTH.grey, CLOTH.olive, CLOTH.khaki, CLOTH.maroon]);
  if (k === 'blazer') look.top.color = pick(r, [CLOTH.black, CLOTH.charcoal, CLOTH.navy, CLOTH.grey, CLOTH.brown, CLOTH.khaki]);
  if (k === 'flannel') look.top.color = pick(r, [CLOTH.red, CLOTH.maroon, CLOTH.forest, CLOTH.navy, CLOTH.rust, CLOTH.charcoal]);
  if (k === 'vest') look.top.color = pick(r, [CLOTH.black, CLOTH.navy, CLOTH.olive, CLOTH.forest, CLOTH.rust, CLOTH.maroon, CLOTH.royal]);
  if (k === 'vest' || k === 'raglan' || k === 'cardigan') look.top.under = pick(r, TOP_COLORS.filter((c) => c !== look.top.color));
  if (k === 'raglan') look.top.color = r() < 0.7 ? CLOTH.white : CLOTH.heather;
  look.top.color = notSkin(look.top.color, look.skin, [CLOTH.forest, CLOTH.navy, CLOTH.teal]);
  look.top.accent = k === 'jacket' ? pick(r, TOP_COLORS) : k === 'shirt' || k === 'flannel' || k === 'coat' || k === 'blazer' || k === 'polo' ? shade(look.top.color, 0.86)
    : k === 'cardigan' ? look.top.under : look.top.color;

  const bottoms = winter ? ['jeans', 'jeans', 'jeans', 'trousers', 'chinos', 'joggers', 'joggers', 'cargo', fem ? 'leggings' : 'jeans', fem ? 'skirt' : 'jeans']
    : ['jeans', 'jeans', 'shorts', 'shorts', 'trousers', 'chinos', 'joggers', 'cargo', fem ? 'skirt' : 'shorts', fem ? 'dress' : 'jeans', fem ? 'leggings' : 'shorts'];
  let bk = pick(r, bottoms);
  if (k === 'coat' && (bk === 'shorts' || bk === 'dress')) bk = 'jeans';
  if (rider && bk === 'dress') bk = 'skirt';
  look.bottom = { kind: bk, color: bk === 'jeans' ? pick(r, DENIM) : bk === 'joggers' ? pick(r, [CLOTH.black, CLOTH.charcoal, CLOTH.grey, CLOTH.heather, CLOTH.navy, CLOTH.olive])
    : bk === 'leggings' ? pick(r, [CLOTH.black, CLOTH.black, CLOTH.charcoal, CLOTH.navy, CLOTH.plum]) : bk === 'cargo' ? pick(r, [CLOTH.olive, CLOTH.khaki, CLOTH.black, CLOTH.beige, CLOTH.charcoal])
      : bk === 'chinos' ? pick(r, [CLOTH.khaki, CLOTH.beige, CLOTH.navy, CLOTH.olive, CLOTH.cream, CLOTH.tan]) : pick(r, TROUSERS) };
  if (bk === 'dress') { look.top = { kind: 'dress', color: notSkin(pick(r, TOP_COLORS), look.skin, [CLOTH.forest, CLOTH.navy, CLOTH.teal]) }; look.bottom.color = look.top.color; }
  if ((bk === 'skirt' || bk === 'dress') && winter) look.bottom.legs = pick(r, [CLOTH.black, CLOTH.black, CLOTH.charcoal, CLOTH.navy]);
  if (bk === 'skirt') look.bottom.color = pick(r, [...TROUSERS, CLOTH.plum, CLOTH.maroon, ...DENIM.slice(0, 3)]);

  if (bk !== 'dress') look.bottom.color = notSkin(look.bottom.color, look.skin, [CLOTH.navy, CLOTH.charcoal, CLOTH.grey]);

  let shoe = winter && r() < 0.25 ? pick(r, BOOTS) : pick(r, SHOES);
  if (bk === 'shorts' || bk === 'skirt' || bk === 'dress') shoe = notSkin(shoe, look.skin, [0xeeeeea, 0x222327]);
  look.shoes = { color: shoe, sole: shoe === 0x222327 && r() < 0.5 ? 0xeeeeea : (shoe > 0xc00000 ? shade(shoe, 0.92) : r() < 0.6 ? 0xeeeeea : 0x2a2a2a) };
  if (BOOTS.includes(shoe)) look.shoes.sole = 0x1e1a18;
  look.socks = BOOTS.includes(shoe) ? shoe : r() < 0.6 ? 0xe7e5e0 : pick(r, [CLOTH.black, CLOTH.grey, CLOTH.navy]);
  if (winter && r() < (k === 'coat' ? 0.55 : 0.18)) look.scarf = pick(r, [...TOP_COLORS, CLOTH.mustard, CLOTH.red, CLOTH.cream]);

  const b = r();
  if (b < 0.27) look.bag = { kind: 'backpack', color: pick(r, BAGS), strap: CLOTH.black };
  else if (b < 0.36) look.bag = { kind: 'daypack', color: pick(r, [...BAGS, CLOTH.mustard, CLOTH.rust, CLOTH.teal, CLOTH.pink]), strap: pick(r, [CLOTH.black, CLOTH.charcoal]) };
  else if (b < 0.42) look.bag = { kind: 'rolltop', color: pick(r, [CLOTH.black, CLOTH.olive, CLOTH.mustard, CLOTH.navy, CLOTH.forest, CLOTH.charcoal]), strap: CLOTH.black };
  else if (b < 0.52) look.bag = { kind: 'messenger', color: pick(r, BAGS), strap: pick(r, [CLOTH.black, CLOTH.brown]) };
  else if (b < 0.57) look.bag = { kind: 'sling', color: pick(r, [CLOTH.black, CLOTH.black, CLOTH.charcoal, CLOTH.olive, CLOTH.navy, CLOTH.beige]), strap: CLOTH.black };
  else if (rider) { /* no bag */ }
  else if (b < 0.64) look.bag = { kind: 'tote', color: pick(r, [CLOTH.cream, CLOTH.beige, CLOTH.black, CLOTH.navy, CLOTH.sage]) };
  else if (b < 0.71 && fem) { const c = pick(r, [CLOTH.black, CLOTH.brown, CLOTH.tan, CLOTH.cream, CLOTH.maroon, CLOTH.camel]); look.bag = { kind: 'shoulder', color: c, strap: c }; }
  if (r() < 0.14) look.headphones = pick(r, [CLOTH.black, CLOTH.white, CLOTH.charcoal, CLOTH.beige]);
  const h = r();
  if (rider) look.rider = true; // both hands closed on the bars
  else if (h < 0.11) look.hand = 'cup';
  else if (h < 0.19 && look.bag?.kind !== 'tote') look.hand = 'phone';
  else if (h < 0.24) look.hand = 'bottle';
  else if (h < 0.28 && look.bag?.kind !== 'tote') { look.hand = 'book'; look.handColor = pick(r, BOOKS); }
  return look;
}

/** The same look pulling a wheeled suitcase (a traveller near the hotels). Returns a new look. */
export function withSuitcase(look, seed = 1) {
  const r = makeRng(seed);
  const l = { ...look, name: `${look.name}-suitcase`, suitcase: pick(r, SUITCASES) };
  if (l.hand === 'cup' || l.hand === 'bottle') delete l.hand; // the right hand holds the handle
  if (l.bag && l.bag.kind === 'tote') delete l.bag;
  return l;
}

const HAIR_BITS = { short: PART.hairShort, long: PART.hairLong, bun: PART.hairBun, curly: PART.hairCurly, ponytail: PART.hairPony, buzz: PART.hairBuzz, bob: 0, afro: 0, none: 0 };
const LONG_SLEEVES = new Set(['hoodie', 'jacket', 'puffer', 'sweater', 'shirt', 'longsleeve', 'raglan', 'flannel', 'blazer', 'cardigan', 'coat', 'vest']);
const INFLATE = { puffer: 1.16, vest: 1.07, coat: 1.05, hoodie: 1.04, jacket: 1.04, blazer: 1.03, sweater: 1.025, cardigan: 1.02, flannel: 1.01 };
const BAG_BITS = { backpack: [PART.backpack, PART2.straps | PART2.packAny], daypack: [0, PART2.daypack | PART2.straps | PART2.packAny], rolltop: [0, PART2.rolltop | PART2.straps | PART2.packAny],
  messenger: [PART.messenger, 0], tote: [PART.tote, 0], shoulder: [0, PART2.shoulderBag], sling: [0, PART2.sling] };
const TOP_KIND = { hoodie: TOPS.hoodie, sweater: TOPS.knit, cardigan: TOPS.knit, shirt: TOPS.shirt, flannel: TOPS.plaid, puffer: TOPS.quilt, vest: TOPS.quilt, coat: TOPS.wool, blazer: TOPS.wool, jacket: TOPS.jacket };
const BOTTOM_KIND = { jeans: BOTTOMS.jeans, joggers: BOTTOMS.joggers, leggings: BOTTOMS.leggings, shorts: BOTTOMS.shorts, cargo: BOTTOMS.cargo, skirt: BOTTOMS.skirt, dress: BOTTOMS.skirt };
const FIT = { jeans: [5, 7], trousers: [6, 9], chinos: [5, 7], cargo: [8, 11], joggers: [7, 6], leggings: [0, 0], shorts: [11, 0], skirt: [0, 0], dress: [0, 0] }; // of 15: how wide thigh and shin are cut
/**
 * What is his own beyond colours and parts (iMore): a number 0..1 that decides his face; how wide the trousers are (thigh x 16 +
 * shin) + 256 x the scarf's colour, five bits each of red, green and blue; age 0..15 + how much a man's face (0 .. 0.99); the kinds of cloth, the hair and the beard: top + 16 bottom + 256 STYLE + 4096 hat.
 */
function fourMore(look, top, bottom, hair, mask, mask2, longPants) {
  let h = 2166136261; for (const v of [look.skin ?? 7, hair.color, top.color, bottom.color, Math.round((look.height ?? 1) * 1e4), Math.round((look.girth ?? 1) * 1e4), Math.round((look.shoulders ?? 1) * 1e4)]) { h = Math.imul(h ^ v, 16777619); h ^= h >>> 13; }
  h = Math.imul(h ^ (h >>> 15), 0x5bd1e995) >>> 0;
  const seed = ((h >>> 8) & 0xffff) / 65536, second = (h & 0xff) / 255;
  const grey = hair.color === 0x9a9590 || hair.color === 0xd8d4cc, age = look.age ?? (grey ? 0.62 + 0.38 * second : second < 0.75 ? 0.08 + 0.3 * second : 0.3 + 1.2 * (second - 0.75));
  const man = look.beard ? 0.95 : clamp(0.5 + ((look.shoulders ?? 1) - (look.hips ?? 1)) * 6, 0.02, 0.98);
  const wide = ((h >>> 24) / 255 - 0.4) * 5, [a, b] = FIT[bottom.kind] ?? FIT.trousers, fit = (v) => (v ? Math.round(clamp(v + wide, 1, 15)) : 0);
  const denim = top.kind === 'jacket' && DENIM.includes(top.color);
  const topKind = denim ? TOPS.denim : TOP_KIND[top.kind] ?? (top.kind !== 'polo' && top.kind !== 'raglan' && top.kind !== 'dress' && (h >>> 5) % 100 < 16 ? TOPS.stripes : TOPS.jersey);
  const style = mask & PART.hijab ? STYLE.none : mask & PART.hairBuzz ? STYLE.buzz : STYLE[{ ponytail: 'back', bun: 'back', afro: 'curly' }[hair.style] ?? hair.style] ?? STYLE.none;
  const S = look.scarf ?? 0, scarf = (S >> 19 & 31) * 1024 + (S >> 11 & 31) * 32 + (S >> 3 & 31); // (all sixteen colours have an owner, and a hat may be another colour than the scarf under it)
  return [seed, fit(a) * 16 + (longPants ? fit(b) : 0) + 256 * scarf, Math.round(clamp(age, 0, 1) * 15) + man, topKind + 16 * (BOTTOM_KIND[bottom.kind] ?? 0) + 256 * style + (look.headwear ? 4096 : 0) + (look.beard ? 8192 : 0)];
}
const _compiled = new WeakMap();

/**
 * Pack a look for the shader: { mask, mask2, inflate, build: [height, shoulders, hips, girth],
 * colors: Float32Array(16) of 0xRRGGBB }. Cached per look object.
 */
export function compileLook(look) {
  let c = _compiled.get(look);
  if (c) return c;
  const top = look.top ?? { kind: 'tshirt', color: CLOTH.white };
  const bottom = look.bottom ?? { kind: 'jeans', color: DENIM[1] };
  const skin = look.skin ?? SKIN_TONES[3];
  const hair = look.hair ?? { style: 'short', color: HAIR_COLORS[2] };
  let mask = (look.rider ? 0 : PART.open) | (HAIR_BITS[hair.style] ?? PART.hairShort);
  let mask2 = 0;
  if (hair.style === 'bob') mask2 |= PART2.bob;
  if (hair.style === 'afro') mask2 |= PART2.afro;
  if (hair.style !== 'none') mask |= PART.hairAny;
  const hw = look.headwear?.kind;
  if (hw && hw !== 'hijab') { // under a hat it lies flat, and a bun is worn low
    if (mask & PART.hairBun) mask = (mask & ~PART.hairBun) | PART.hairPony;
    if (mask & (PART.hairShort | PART.hairCurly)) mask = (mask & ~(PART.hairShort | PART.hairCurly)) | PART.hairBuzz;
    if (mask2 & PART2.bob) mask |= PART.hairLong;
    mask2 &= ~(PART2.afro | PART2.bob);
  }
  if (hw === 'cap') mask |= PART.cap;
  if (hw === 'beanie') mask |= PART.beanie;
  if (hw === 'beanie' && look.headwear.pompom) mask2 |= PART2.pompom;
  if (hw === 'hijab') { mask = (mask & ~(0x3f | PART.hairAny)) | PART.hijab; mask2 &= ~(PART2.bob | PART2.afro); }
  if (hw === 'helmet') mask2 |= PART2.helmet;
  if (hw === 'bucket') mask2 |= PART2.bucket;
  if (hw && hw !== 'hijab') mask2 |= PART2.hatAny;
  if (look.rider) mask2 |= PART2.fist;
  if (!(mask & (PART.hijab | PART.hairLong)) && !(mask2 & PART2.bob)) mask2 |= PART2.ears; // (else they come out through what covers them)
  if (top.kind === 'hoodie') mask |= PART.hood;
  if (top.kind === 'shirt' || top.kind === 'jacket' || top.kind === 'polo' || top.kind === 'flannel' || top.kind === 'blazer' || top.kind === 'coat') mask |= PART.collar;
  if (top.kind === 'shirt' || top.kind === 'jacket' || top.kind === 'puffer' || top.kind === 'vest' || top.kind === 'flannel' || top.kind === 'blazer'
    || top.kind === 'cardigan' || top.kind === 'coat') mask |= PART.placket;
  if (!LONG_SLEEVES.has(top.kind) && top.kind !== 'tank') mask2 |= PART2.hem;
  if (top.kind === 'coat') mask2 |= PART2.coat | PART2.coatFar;
  else if (bottom.kind === 'skirt') mask |= PART.skirt; // (under a coat it is not seen)
  else if (bottom.kind === 'dress') mask |= PART.dress;
  if (mask & (PART.skirt | PART.dress)) mask2 |= PART2.hemAny;
  if (look.bag) { const [b1, b2] = BAG_BITS[look.bag.kind] ?? [0, 0]; mask |= b1; mask2 |= b2; }
  if (look.headphones != null) mask |= PART.headphones;
  if (look.hand === 'cup') mask |= PART.cup;
  if (look.hand === 'phone') mask |= PART.phone;
  if (look.hand === 'bottle') mask2 |= PART2.bottle;
  if (look.hand === 'book') mask2 |= PART2.book;
  if (look.suitcase != null) mask2 |= PART2.suitcase;
  if (look.glasses) mask |= PART.glasses;
  if (look.glasses === 'shades') mask2 |= PART2.shades;
  if (look.beard) mask |= PART.beard;
  if (look.scarf != null) mask2 |= PART2.scarf;

  const legsBare = bottom.kind === 'shorts' || bottom.kind === 'skirt' || bottom.kind === 'dress';
  const legs = bottom.legs ?? skin;
  const longPants = !legsBare;
  const under = top.under ?? top.color;
  const colors = new Float32Array(16);
  colors[SLOT.skin] = skin;
  colors[SLOT.hair] = hair.color;
  colors[SLOT.top] = top.color;
  colors[SLOT.sleeve] = top.kind === 'tank' ? skin : top.kind === 'vest' || top.kind === 'raglan' ? under : top.color;
  colors[SLOT.forearm] = LONG_SLEEVES.has(top.kind) ? (top.kind === 'vest' || top.kind === 'raglan' ? under : top.color) : skin;
  colors[SLOT.hips] = top.kind === 'coat' ? top.color : bottom.color;
  colors[SLOT.thigh] = bottom.kind === 'skirt' || bottom.kind === 'dress' ? legs : bottom.color;
  colors[SLOT.shin] = longPants ? bottom.color : legs;
  colors[SLOT.shoe] = look.shoes?.color ?? 0xeeeeea;
  colors[SLOT.sole] = look.shoes?.sole ?? 0xe3e1dc;
  colors[SLOT.bag] = look.bag?.color ?? (look.hand === 'book' ? look.handColor ?? BOOKS[0] : look.suitcase ?? CLOTH.black);
  colors[SLOT.strap] = look.bag?.strap ?? look.bag?.color ?? CLOTH.black;
  colors[SLOT.accent] = top.kind === 'jacket' || top.kind === 'puffer' || top.kind === 'vest' ? shade(top.color, 0.72) : top.accent ?? top.color;
  colors[SLOT.headwear] = look.headwear?.color ?? hair.color;
  colors[SLOT.waist] = bottom.kind === 'skirt' && top.kind !== 'coat' ? bottom.color : top.color; // (what hangs over the hips; tucked into a skirt)
  colors[SLOT.sock] = longPants ? (BOOTS.includes(look.shoes?.color) ? look.shoes.color : bottom.color) : (bottom.legs ?? look.socks ?? CLOTH.white);
  if (look.headphones != null) colors[SLOT.strap] = look.headphones;
  c = {
    mask, mask2,
    inflate: INFLATE[top.kind] ?? 1,
    build: [look.height ?? 1, look.shoulders ?? 1, look.hips ?? 1, look.girth ?? 1],
    colors,
    more: fourMore(look, top, bottom, hair, mask, mask2, longPants),
  };
  _compiled.set(look, c);
  return c;
}

// ==== geometry =====================================================================================
const P_ = BONE;
const REGION = { torso: 0, arm: 1, leg: 2, none: 3, armShift: 4, legShift: 5 };

class Builder {
  constructor() {
    this.pos = []; this.skin = []; this.info = []; this.center = []; this.index = [];
    this.ctx = { part: 0, side: 0, region: REGION.none, infl: 0 };
    this.partV = 0; this.partI = 0;
  }
  begin(ctx) { this.ctx = { part: 0, side: 0, region: REGION.none, infl: 0, ...ctx }; this.partV = this.pos.length / 3; this.partI = this.index.length; }
  v(x, y, z, bind, slot, cx = 0, cy = y, cz = 0, infl = this.ctx.infl) {
    const c = this.ctx;
    this.pos.push(x, y, z);
    this.skin.push(bind[0], bind[1] ?? bind[0], bind[2] ?? 0, slot);
    this.info.push(c.part, c.side, c.region, infl);
    this.center.push(cx, cy, cz);
    return this.pos.length / 3 - 1;
  }
  /** Triangle whose colour is that of vertex c (the provoking vertex); flipped to face away from `inside`. */
  tri(a, b, c, ix, iy, iz, flip = false) {
    const p = this.pos;
    const ax = p[a * 3], ay = p[a * 3 + 1], az = p[a * 3 + 2];
    const ux = p[b * 3] - ax, uy = p[b * 3 + 1] - ay, uz = p[b * 3 + 2] - az;
    const vx = p[c * 3] - ax, vy = p[c * 3 + 1] - ay, vz = p[c * 3 + 2] - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (ax + p[b * 3] + p[c * 3]) / 3 - ix, my = (ay + p[b * 3 + 1] + p[c * 3 + 1]) / 3 - iy, mz = (az + p[b * 3 + 2] + p[c * 3 + 2]) / 3 - iz;
    const out = nx * mx + ny * my + nz * mz >= 0;
    if (out !== flip) this.index.push(a, b, c); else this.index.push(b, a, c);
  }
  /** Smooth normals for the part begun last. */
  end() {
    const n = new Float32Array(this.pos.length - this.partV * 3);
    const p = this.pos, o = this.partV;
    for (let i = this.partI; i < this.index.length; i += 3) {
      const a = this.index[i], b = this.index[i + 1], c = this.index[i + 2];
      const ux = p[b * 3] - p[a * 3], uy = p[b * 3 + 1] - p[a * 3 + 1], uz = p[b * 3 + 2] - p[a * 3 + 2];
      const vx = p[c * 3] - p[a * 3], vy = p[c * 3 + 1] - p[a * 3 + 1], vz = p[c * 3 + 2] - p[a * 3 + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const k of [a, b, c]) { n[(k - o) * 3] += nx; n[(k - o) * 3 + 1] += ny; n[(k - o) * 3 + 2] += nz; }
    }
    this.normals ??= [];
    for (let k = 0; k < n.length; k += 3) {
      const l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1;
      this.normals.push(n[k] / l, n[k + 1] / l, n[k + 2] / l);
    }
  }
}

const se = (c, e) => Math.sign(c) * Math.abs(c) ** (2 / e); // superellipse coordinate

/**
 * A tube along y (or z with axis 'z'). Stations: { y, rx, rz, cx, cz, bind, slot, region?, infl? }
 * (for axis 'z': { z, rx (half width), top, bot }). The band from a station to the next takes
 * that station's slot. caps: [start, end] booleans.
 */
function tube(B, stations, { segs, exp = 2, caps = [true, true], axis = 'y', bindFn = null, centerX = 0, flip = false } = {}) {
  const rings = [];
  const n = stations.length;
  for (let i = 0; i < n; i++) {
    const s = stations[i];
    const ring = [];
    for (let k = 0; k < segs; k++) {
      const th = (k / segs) * TAU;
      const c = se(Math.cos(th), exp), sn = se(Math.sin(th), exp);
      let x, y, z, cx, cy, cz;
      if (axis === 'y') {
        x = (s.cx ?? centerX) + s.rx * sn; y = s.y; z = (s.cz ?? 0) - s.rz * c;
        cx = s.cx ?? centerX; cy = s.y; cz = 0;
      } else {
        const yc = (s.top + s.bot) / 2, ry = (s.top - s.bot) / 2;
        x = (s.cx ?? centerX) + s.rx * sn; y = yc + ry * c; z = s.z;
        cx = s.cx ?? centerX; cy = yc; cz = s.z;
      }
      const bind = bindFn ? bindFn(x, y, z, s) : s.bind;
      if (s.region != null) { const r = B.ctx.region; B.ctx.region = s.region; ring.push(B.v(x, y, z, bind, s.slot, cx, cy, cz, s.infl ?? B.ctx.infl)); B.ctx.region = r; }
      else ring.push(B.v(x, y, z, bind, s.slot, cx, cy, cz, s.infl ?? B.ctx.infl));
    }
    rings.push(ring);
  }
  const ctr = (i) => {
    const s = stations[i];
    return axis === 'y' ? [s.cx ?? centerX, s.y, s.cz ?? 0] : [s.cx ?? centerX, (s.top + s.bot) / 2, s.z];
  };
  for (let i = 0; i < n - 1; i++) {
    const c0 = ctr(i), c1 = ctr(i + 1);
    const ix = (c0[0] + c1[0]) / 2, iy = (c0[1] + c1[1]) / 2, iz = (c0[2] + c1[2]) / 2;
    for (let k = 0; k < segs; k++) {
      const a = rings[i][k], b = rings[i][(k + 1) % segs], c = rings[i + 1][k], d = rings[i + 1][(k + 1) % segs];
      B.tri(b, c, a, ix, iy, iz, flip);
      B.tri(d, c, b, ix, iy, iz, flip);
    }
  }
  const cap = (i, inward) => {
    const s = stations[i];
    const c = ctr(i);
    // the cap's centre bulges a little past the end ring
    const bulge = 0.35 * Math.min(s.rx, s.rz ?? (s.top - s.bot) / 2);
    const cc = axis === 'y' ? [c[0], c[1] + inward * bulge, c[2]] : [c[0], c[1], c[2] + inward * bulge];
    const v = B.v(cc[0], cc[1], cc[2], bindFn ? bindFn(...cc, s) : s.bind, s.slot, c[0], c[1], c[2], s.infl ?? B.ctx.infl);
    const ins = axis === 'y' ? [c[0], c[1] - inward * 0.01, c[2]] : [c[0], c[1], c[2] - inward * 0.01];
    for (let k = 0; k < segs; k++) B.tri(v, rings[i][(k + 1) % segs], rings[i][k], ins[0], ins[1], ins[2], flip);
  };
  const dir0 = axis === 'y' ? Math.sign(stations[0].y - stations[1].y) : Math.sign(stations[0].z - stations[1].z);
  if (caps[0]) cap(0, dir0);
  if (caps[1]) cap(n - 1, -dir0);
}

/** An ellipsoid (or part of one). */
function ellipsoid(B, c, r, bind, slot, { segs = 8, rings = 5, phi0 = 0, phi1 = Math.PI, rotX = 0, ctr = c } = {}) {
  const verts = [];
  const cs = Math.cos(rotX), sn = Math.sin(rotX);
  for (let i = 0; i <= rings; i++) {
    const ph = phi0 + (phi1 - phi0) * (i / rings);
    const row = [];
    const pole = (i === 0 && phi0 === 0) || (i === rings && phi1 === Math.PI);
    for (let k = 0; k < (pole ? 1 : segs); k++) {
      const th = (k / segs) * TAU;
      let x = r[0] * Math.sin(ph) * Math.sin(th), y = r[1] * Math.cos(ph), z = -r[2] * Math.sin(ph) * Math.cos(th);
      const y2 = y * cs - z * sn, z2 = y * sn + z * cs;
      row.push(B.v(c[0] + x, c[1] + y2, c[2] + z2, bind, slot, ctr[0], ctr[1], ctr[2]));
    }
    verts.push(row);
  }
  gridTris(B, verts, segs, c);
}
function gridTris(B, verts, segs, inside, flip = false, closed = true) {
  for (let i = 0; i < verts.length - 1; i++) {
    const r0 = verts[i], r1 = verts[i + 1];
    const kmax = closed ? segs : segs - 1;
    for (let k = 0; k < kmax; k++) {
      const k1 = (k + 1) % segs;
      const a = r0[r0.length === 1 ? 0 : k], b = r0[r0.length === 1 ? 0 : k1];
      const c = r1[r1.length === 1 ? 0 : k], d = r1[r1.length === 1 ? 0 : k1];
      if (a !== b) B.tri(b, c, a, inside[0], inside[1], inside[2], flip);
      if (c !== d) B.tri(b, d, c, inside[0], inside[1], inside[2], flip); // (both take column k's colour)
    }
  }
}

function box(B, c, s, bind, slot, rotY = 0, ctr = c) {
  const v = [];
  const cy = Math.cos(rotY), sy = Math.sin(rotY);
  for (let i = 0; i < 8; i++) {
    const x = (i & 1 ? 0.5 : -0.5) * s[0], y = (i & 2 ? 0.5 : -0.5) * s[1], z = (i & 4 ? 0.5 : -0.5) * s[2];
    v.push(B.v(c[0] + x * cy + z * sy, c[1] + y, c[2] - x * sy + z * cy, bind, slot, ctr[0], ctr[1], ctr[2]));
  }
  const f = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  for (const [a, b, cc, d] of f) { B.tri(v[a], v[b], v[cc], ...c); B.tri(v[a], v[cc], v[d], ...c); }
}

/** A tube along a polyline (straps, headphone band, ponytail). Cross-section w x t (half sizes). */
function pathTube(B, pts, { w, t = w, bindFn, slot, segs = 4, caps = true, up = [0, 1, 0], upFn = null, widths = null, ctrFn = null }) {
  const rings = [];
  const P = pts.map((p) => new THREE.Vector3(...p)), worn = B.ctx.region === REGION.torso; // (a strap lies on the body: it grows with it, and with the coat)
  const tan = new THREE.Vector3(), side = new THREE.Vector3(), nrm = new THREE.Vector3(), U = new THREE.Vector3(...up);
  for (let i = 0; i < P.length; i++) {
    tan.subVectors(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)]).normalize();
    if (upFn) U.set(...upFn(P[i])); side.crossVectors(tan, U); if (side.lengthSq() < 1e-6) side.set(1, 0, 0); side.normalize();
    nrm.crossVectors(side, tan).normalize();
    const k = widths ? widths[i] : 1;
    const ring = [];
    for (let j = 0; j < segs; j++) {
      const th = ((j + 0.5) / segs) * TAU;
      const a = Math.cos(th) * w * k, b = Math.sin(th) * t * k;
      const x = P[i].x + side.x * a + nrm.x * b, y = P[i].y + side.y * a + nrm.y * b, z = P[i].z + side.z * a + nrm.z * b;
      const cc = ctrFn ? ctrFn(P[i]) : worn ? [0, P[i].y, 0] : [P[i].x, P[i].y, P[i].z];
      ring.push(B.v(x, y, z, bindFn(P[i]), slot, cc[0], cc[1], cc[2], worn ? 1 : B.ctx.infl));
    }
    rings.push(ring);
  }
  for (let i = 0; i < P.length - 1; i++) {
    const m = P[i].clone().add(P[i + 1]).multiplyScalar(0.5);
    for (let j = 0; j < segs; j++) {
      const a = rings[i][j], b = rings[i][(j + 1) % segs], c = rings[i + 1][j], d = rings[i + 1][(j + 1) % segs];
      B.tri(b, c, a, m.x, m.y, m.z); B.tri(d, c, b, m.x, m.y, m.z);
    }
  }
  if (caps) {
    for (const i of [0, P.length - 1]) {
      const r = rings[i];
      const o = P[i].clone().addScaledVector(P[i === 0 ? 1 : i - 1].clone().sub(P[i]).normalize(), 0.002);
      for (let j = 1; j < segs - 1; j++) B.tri(r[0], r[j], r[j + 1], o.x, o.y, o.z);
    }
  }
}

// --- the head and what sits on it -------------------------------------------------------------------
/** Cloth that hangs over the legs (coat, skirt, dress) goes with the thigh on its side; between them it lies on whichever thigh is
 *  further out, ahead before and behind at the back (DRAPE, in the shader): so no knee comes out through it, walking or sitting. */
const DRAPE = 2; // added to the weight of the second bone
const legBind = (x, y) => (y > 0.95 ? [P_.pelvis] : [P_.thighL, P_.thighR, DRAPE + smoothstep(x, -0.1, 0.1)]);
/**
 * A shell over the head. phiMax(theta) gives the lower edge, phiMin(theta) the upper (0 = crown).
 * theta range [th0, th1] (default all round). hem: the edge is tucked under the skin, so that nobody looks in below it.
 */
function headShell(B, { s, segs, rings, phiMax, phiMin = () => 0, th0 = -Math.PI, th1 = Math.PI, bump = null, slot, bindFn, at = null, pow = 1, hem = false }) {
  if (at) segs = at.length; // the columns' own angles, all round
  const closed = at !== null || th1 - th0 >= TAU - 1e-6;
  const cols = closed ? segs : segs + 1;
  const verts = [];
  const pt = [0, 0, 0];
  for (let i = 0; i <= rings; i++) {
    const row = [];
    const poleRow = i === 0 && closed && phiMin(0) === 0;
    for (let k = 0; k < (poleRow ? 1 : cols); k++) {
      const th = at ? at[k] : th0 + (th1 - th0) * (k / segs);
      const p0 = phiMin(th), p1 = phiMax(th);
      const ph = p0 + (p1 - p0) * (i / rings) ** pow;
      headPoint(ph, th, s, pt, bump ? bump(ph, th, k) : 0);
      row.push(B.v(pt[0], pt[1], pt[2], bindFn ? bindFn(pt) : [P_.head], slot, ...(slot === SLOT.hair ? [th * 0.08, 0.2 + 0.4 * (i / rings), 0] : HEAD_C)));
    }
    verts.push(row);
  }
  gridTris(B, verts, closed ? segs : cols, HEAD_C, false, closed);
  if (!hem) return;
  const tuck = [0, 1].map((under) => Array.from({ length: cols }, (_, k) => {
    const th = at ? at[k] : th0 + (th1 - th0) * (k / segs), ph = phiMax(th);
    headPoint(ph, th, under ? 0.94 : s, pt, !under && bump ? bump(ph, th, k) : 0);
    return B.v(pt[0], pt[1], pt[2], bindFn ? bindFn(pt) : [P_.head], slot, HEAD_C[0], HEAD_C[1], HEAD_C[2]);
  }));
  gridTris(B, tuck, closed ? segs : cols, [0, 1.95, 0], false, closed); // (seen from below: away from the crown)
}
const edge = (front, side, back) => (th) => {
  const c = Math.cos(th);
  return c >= 0 ? lerp(side, front, c) : lerp(side, back, -c);
};

/** The corners of a spectacle lens round the eye, down and outwards (radians on the head), and where they stand: before the face, flatter than it. */
const GLASSES = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * TAU, c = Math.cos(a), s = Math.sin(a); return [0.005 - 0.150 * Math.sign(c) * Math.abs(c) ** 0.75, 0.265 * Math.sign(s) * Math.abs(s) ** 0.75]; }); // from above, outwards
const lens = (side, [r, c], f) => { const p = headPoint(1.6 + r * f, side * (0.43 + c * f), 1.12); p[2] = p[2] * 0.7 - 0.034; return p; };
/**
 * Sleeve and chest are two tubes that run into each other; lit each by itself they show a crease. Near the shoulder both take
 * the normal of ONE rounded shape around them (the soft union of the two), so the light runs over the shoulder unbroken.
 */
function shoulderNormals(B, torso, side = 0) {
  const at = (y) => { let i = 0; while (i < torso.length - 2 && y > torso[i + 1].y) i++; const a = torso[i], b = torso[i + 1], t = clamp((y - a.y) / (b.y - a.y), 0, 1.6); return [lerp(a.rx, b.rx, t), lerp(a.rz, b.rz, t), lerp(a.cz, b.cz, t)]; };
  const field = (x, y, z) => {
    const [rx, rz, cz] = at(y), d = ((Math.abs(x) / Math.max(rx, 0.03)) ** 2.4 + (Math.abs(z - cz) / Math.max(rz, 0.03)) ** 2.4) ** (1 / 2.4);
    const inn = 0.058 * smoothstep(y, 1.335, 1.426), dy = Math.max(0, y - 1.378), arm = Math.hypot((Math.abs(x) - ARM_X + inn) / 0.052, dy / 0.050, z / 0.057);
    return -Math.log(Math.exp(-(d - 1) * 0.10 / 0.022) + Math.exp(-(arm - 1) * 0.052 / 0.022));
  };
  const p = B.pos, n = B.normals, e = 0.003;
  for (let v = B.partV; v < p.length / 3; v++) {
    const x = p[v * 3], y = p[v * 3 + 1], z = p[v * 3 + 2];
    const w = smoothstep(y, 1.26, 1.36) * (1 - smoothstep(y, 1.458, 1.474)) * smoothstep(Math.abs(x), 0.06, 0.13) * (side && side * x > ARM_X + 0.03 ? 0.6 : 1);
    if (w <= 0) continue;
    let gx = field(x + e, y, z) - field(x - e, y, z), gy = field(x, y + e, z) - field(x, y - e, z), gz = field(x, y, z + e) - field(x, y, z - e), l = Math.hypot(gx, gy, gz) || 1;
    gx = lerp(n[v * 3], gx / l, w); gy = lerp(n[v * 3 + 1], gy / l, w); gz = lerp(n[v * 3 + 2], gz / l, w); l = Math.hypot(gx, gy, gz) || 1;
    n[v * 3] = gx / l; n[v * 3 + 1] = gy / l; n[v * 3 + 2] = gz / l;
  }
}

const hump = (v, w) => Math.exp(-(v * v) / (w * w));
/**
 * The line of a back, given to everything on the trunk at once, straps and bags too: hollow above the hips, round between the
 * shoulders; and the neckline lower in front than behind (tilt; NECKLINE in src/character-paint.js undoes it for the seams).
 */
function settle(B) {
  const p = B.pos, k = B.skin;
  for (let v = 0; v < p.length / 3; v++) {
    const b = k[v * 4], y = p[v * 3 + 1], z = p[v * 3 + 2];
    if (y < 0.93 || y > 1.62 || b === P_.farmL || b === P_.farmR || b === P_.handL || b === P_.handR) continue;
    const w = b === P_.uarmL || b === P_.uarmR ? smoothstep(y, 1.26, 1.42) : b <= P_.head ? 1 : 0;
    if (b === P_.chest && y > 1.40) p[v * 3 + 1] += clamp(z - 0.02, -0.09, 0.09) * 0.30 * smoothstep(y, 1.405, 1.475);
    p[v * 3 + 2] += w * (0.014 * hump(y - 1.40, 0.115) - 0.012 * hump(y - 1.09, 0.085));
  }
  return B;
}

/**
 * Build the body geometry. lod 0: near (the player and people within ~11 m), 1: middle distance,
 * 2: distant (beyond ~23 m, 284 triangles; see people_distantGeometry).
 */
function* personGeometrySteps(lod = 0) {
  if (lod === 3) return people_shadowGeometry();
  if (lod >= 2) return people_distantGeometry();
  const near = lod === 0;
  const B = new Builder();
  const S = near ? { torso: 18, limb: 12, hand: 8, shoe: 10, hair: 18, hairRings: 6 }
    : { torso: 8, limb: 6, hand: 4, shoe: 5, hair: 8, hairRings: 2 };
  const keep = (list) => (near ? list : list.filter((s) => s.far));
  const T = SLOT;

  // ---- torso: the hips, over them the top down to its hem, the neck ----
  B.begin({ region: REGION.torso, part: 0 });
  tube(B, keep([
    { y: 0.842, rx: 0.014, rz: 0.050, cz: 0.012, bind: [P_.pelvis], slot: T.hips, far: 1 },
    { y: 0.862, rx: 0.046, rz: 0.072, cz: 0.022, bind: [P_.pelvis], slot: T.hips },
    { y: 0.900, rx: 0.140, rz: 0.092, cz: 0.024, bind: [P_.pelvis], slot: T.hips, far: 1 },
    { y: 0.955, rx: 0.148, rz: 0.088, cz: 0.014, bind: [P_.pelvis], slot: T.hips, far: 1 },
  ]), { segs: S.torso, exp: 2.4, caps: [true, false] });
  const torso = keep([
    { y: 0.903, rx: 0.1690, rz: 0.1250, cz: 0.016, slot: T.waist, infl: 1, far: 1 },
    { y: 0.932, rx: 0.1670, rz: 0.1200, cz: 0.015, slot: T.waist, infl: 1 },
    { y: 0.965, rx: 0.1625, rz: 0.1130, cz: 0.012, slot: T.waist, infl: 1 },
    { y: 1.000, rx: 0.1575, rz: 0.1040, cz: 0.008, slot: T.top, infl: 1, far: 1 },
    { y: 1.060, rx: 0.1510, rz: 0.0980, cz: 0.003, slot: T.top, infl: 1 },
    { y: 1.100, rx: 0.1505, rz: 0.0970, cz: 0.000, slot: T.top, infl: 1, far: 1 },
    { y: 1.150, rx: 0.1510, rz: 0.0985, cz: -0.003, slot: T.top, infl: 1 },
    { y: 1.200, rx: 0.1530, rz: 0.1020, cz: -0.005, slot: T.top, infl: 1 },
    { y: 1.250, rx: 0.1560, rz: 0.1060, cz: -0.006, slot: T.top, infl: 1, far: 1 },
    { y: 1.300, rx: 0.1605, rz: 0.1075, cz: -0.004, slot: T.top, infl: 1 },
    { y: 1.350, rx: 0.1590, rz: 0.1045, cz: 0.001, slot: T.top, infl: 1, far: 1 },
    { y: 1.390, rx: 0.1510, rz: 0.0965, cz: 0.007, slot: T.top, infl: 1 },
    { y: 1.420, rx: 0.1290, rz: 0.0875, cz: 0.013, slot: T.top, infl: 1, far: 1 },
    { y: 1.444, rx: 0.1040, rz: 0.0785, cz: 0.018, slot: T.top, infl: 1 },
    { y: 1.465, rx: 0.0780, rz: 0.0690, cz: 0.020, slot: T.top, infl: 0.6, far: 1 },
    { y: 1.483, rx: 0.0590, rz: 0.0600, cz: 0.022, slot: T.top, infl: 0, far: 1 },
  ]);
  const topBind = (x, y, z) => (y < 0.96 ? [P_.pelvis, x < 0 ? P_.thighL : P_.thighR, (z < 0.02 ? 0.42 : 0.2) * smoothstep(0.97 - y, 0, 0.06) * smoothstep(Math.abs(x), 0.01, 0.09)] : y < 1.24 ? [P_.pelvis, P_.chest, smoothstep(y, 0.97, 1.21)] : [P_.chest]);
  tube(B, torso, { segs: S.torso, exp: 2.4, caps: [false, false], bindFn: topBind });
  if (near) tube(B, [{ y: 1.483, rx: 0.0590, rz: 0.0600 }, { y: 1.474, rx: 0.053, rz: 0.0545 }].map((q) => ({ ...q, cz: 0.022, bind: [P_.chest], slot: T.top })), { segs: S.torso, exp: 2.4, caps: [false, false] }); // the edge of the neckline
  B.end(); shoulderNormals(B, torso);
  B.begin({ region: REGION.none, part: 0 });
  tube(B, keep([
    { y: 1.440, rx: 0.0760, rz: 0.0560, cz: 0.020, bind: [P_.chest], slot: T.skin, far: 1 },
    { y: 1.468, rx: 0.0580, rz: 0.0540, cz: 0.022, bind: [P_.chest, P_.head, 0.05], slot: T.skin },
    { y: 1.498, rx: 0.0515, rz: 0.0545, cz: 0.022, bind: [P_.chest, P_.head, 0.25], slot: T.skin, far: 1 },
    { y: 1.525, rx: 0.0490, rz: 0.0525, cz: 0.021, bind: [P_.chest, P_.head, 0.55], slot: T.skin },
    { y: 1.555, rx: 0.0490, rz: 0.0520, cz: 0.021, bind: [P_.chest, P_.head, 0.85], slot: T.skin },
    { y: 1.600, rx: 0.0520, rz: 0.0545, cz: 0.023, bind: [P_.head], slot: T.skin, far: 1 },
  ]), { segs: near ? 14 : 6, exp: 2.1, caps: [false, false] });
  B.end();

  yield;
  // ---- arms, hands ----
  for (const side of [-1, 1]) {
    const [ua, fa, ha] = side < 0 ? [P_.uarmL, P_.farmL, P_.handL] : [P_.uarmR, P_.farmR, P_.handR];
    const cx = side * ARM_X;
    B.begin({ region: REGION.arm, side });
    const arm = [
      { y: 1.4190, rx: 0.016, rz: 0.028, in: 0.066, bind: [P_.chest, ua, 0.30], slot: T.sleeve, infl: 1, far: 1 },
      { y: 1.4170, rx: 0.027, rz: 0.038, in: 0.050, bind: [ua, P_.chest, 0.72], slot: T.sleeve, infl: 1 },
      { y: 1.4020, rx: 0.0370, rz: 0.0480, in: 0.0340, bind: [ua, P_.chest, 0.46], slot: T.sleeve, infl: 1, far: 1 },
      { y: 1.3720, rx: 0.0425, rz: 0.0520, in: 0.0190, bind: [ua, P_.chest, 0.24], slot: T.sleeve, infl: 1 },
      { y: 1.336, rx: 0.0445, rz: 0.0525, in: 0.0090, bind: [ua, P_.chest, 0.07], slot: T.sleeve, infl: 1, far: 1 },
      { y: 1.296, rx: 0.0445, rz: 0.0505, in: 0.003, bind: [ua], slot: T.sleeve, infl: 1 },
      { y: 1.258, rx: 0.0440, rz: 0.0480, bind: [ua], slot: T.sleeve, infl: 1 },
      { y: 1.2580, rx: 0.0440, rz: 0.0480, bind: [ua], slot: T.forearm, infl: 1, far: 1 },
      { y: 1.145, rx: 0.0390, rz: 0.0425, bind: [ua, fa, 0.32], slot: T.forearm, infl: 1 },
      { y: 1.120, rx: 0.0385, rz: 0.0425, bind: [ua, fa, 0.5], slot: T.forearm, infl: 1, far: 1 },
      { y: 1.095, rx: 0.0390, rz: 0.0425, bind: [fa, ua, 0.32], slot: T.forearm, infl: 1 },
      { y: 1.060, rx: 0.0390, rz: 0.0425, bind: [fa, ua, 0.12], slot: T.forearm, infl: 1 },
      { y: 1.010, rx: 0.0360, rz: 0.0395, bind: [fa], slot: T.forearm, infl: 1 },
      { y: 0.965, rx: 0.0325, rz: 0.0360, bind: [fa], slot: T.forearm, infl: 1 },
      { y: 0.910, rx: 0.0275, rz: 0.0325, bind: [fa], slot: T.forearm, infl: 1, far: 1 },
      { y: 0.914, rx: 0.0235, rz: 0.0280, bind: [fa], slot: T.skin },
      { y: 0.885, rx: 0.0190, rz: 0.0245, bind: [fa, ha, 0.35], slot: T.skin, far: 1 },
      { y: 0.862, rx: 0.0140, rz: 0.0200, bind: [fa, ha, 0.75], slot: T.skin },
    ].map((s) => ({ ...s, cx: cx - side * (s.in ?? 0) }));
    if (near) {
      tube(B, arm, { segs: S.limb, caps: [true, false] });
      B.end(); shoulderNormals(B, torso, side); B.begin({ region: REGION.arm, side, part: -PART2.hem }); // a short sleeve stands off the arm at its hem
      tube(B, [{ y: 1.36, rx: 0.0470, rz: 0.0535 }, { y: 1.30, rx: 0.0500, rz: 0.0560 }, { y: 1.228, rx: 0.0550, rz: 0.0615 }, { y: 1.2285, rx: 0.046, rz: 0.051 }].map((q) => ({ ...q, cx, bind: [ua], slot: T.sleeve, infl: 1 })), { segs: S.limb, caps: [false, false] });
    }
    else tube(B, [...keep(arm), { y: 0.818, rx: 0.0170, rz: 0.0370, cz: -0.004, bind: [ha], slot: T.skin, cx: cx - side * 0.003, far: 1, region: REGION.armShift }, { y: 0.744, rx: 0.0130, rz: 0.0260, cz: 0.002, bind: [ha], slot: T.skin, cx: cx - side * 0.026, far: 1, region: REGION.armShift }], { segs: S.limb, caps: [true, true] });
    B.end(); if (!near) shoulderNormals(B, torso, side);
    if (near) {
      B.begin({ region: REGION.armShift, side });
      tube(B, [
        { y: 0.892, rx: 0.0165, rz: 0.0235, bind: [ha, fa, 0.3], slot: T.skin },
        { y: 0.868, rx: 0.0170, rz: 0.0285, bind: [ha], slot: T.skin },
        { y: 0.842, rx: 0.0165, rz: 0.0350, bind: [ha], slot: T.skin },
        { y: 0.818, rx: 0.0145, rz: 0.0370, bind: [ha], slot: T.skin },
        { y: 0.799, rx: 0.0115, rz: 0.0350, bind: [ha], slot: T.skin },
      ].map((s) => ({ ...s, cx: cx - side * 0.003, cz: -0.002 })), { segs: S.hand, caps: [true, true] });
      B.end();
      for (const [z, l, w] of [[-0.0262, 0.92, 1], [-0.0088, 1.03, 1.04], [0.0086, 0.97, 1], [0.0252, 0.80, 0.90]]) { // four fingers, bent a little more from the first to the last
        B.begin({ region: REGION.armShift, side, part: -PART2.fist }); // closed round a bar
        pathTube(B, [[cx - side * 0.002, 0.803, z], [cx - side * 0.006, 0.778, z], [cx - side * 0.018, 0.764, z], [cx - side * 0.036, 0.762, z], [cx - side * 0.048, 0.780, z], [cx - side * 0.041, 0.800, z]],
          { w: 0.0092 * w, t: 0.0088 * w, bindFn: () => [ha], slot: T.skin, segs: 6, up: [0, 0, 1], widths: [1.02, 1, 1, 0.94, 0.86, 0.5] });
        B.end(); B.begin({ region: REGION.armShift, side, part: PART.open });
        const b = 1.15 + z * 11; // hanging loose they curl, the little one most
        pathTube(B, [[cx - side * 0.002, 0.806, z], [cx - side * 0.0045, 0.797 - 0.016 * l, z * 1.02], [cx - side * 0.0125 * b, 0.797 - 0.036 * l, z * 1.02], [cx - side * 0.0235 * b, 0.797 - 0.050 * l, z * 0.98], [cx - side * 0.0365 * b, 0.797 - 0.0585 * l, z * 0.94], [cx - side * 0.0425 * b, 0.797 - 0.0600 * l, z * 0.93]],
          { w: 0.0089 * w, t: 0.0086 * w, bindFn: () => [ha], slot: T.skin, segs: 6, up: [0, 0, 1], widths: [1.02, 0.97, 1.03, 0.92, 0.84, 0.45] });
        B.end();
      }
      B.begin({ region: REGION.armShift, side });
      pathTube(B, [[cx - side * 0.004, 0.878, -0.016], [cx - side * 0.012, 0.852, -0.030], [cx - side * 0.020, 0.828, -0.039], [cx - side * 0.027, 0.807, -0.041], [cx - side * 0.033, 0.789, -0.038], [cx - side * 0.035, 0.783, -0.036]],
        { w: 0.0125, t: 0.0115, bindFn: () => [ha], slot: T.skin, segs: 6, widths: [0.9, 1.15, 0.95, 0.92, 0.78, 0.4] });
      B.end();
    }
  }

  yield;
  // ---- legs, shoes ----
  for (const side of [-1, 1]) {
    const [th, sh, ft] = side < 0 ? [P_.thighL, P_.shinL, P_.footL] : [P_.thighR, P_.shinR, P_.footR];
    const cx = side * HIP_X;
    B.begin({ region: REGION.leg, side });
    tube(B, keep([
      { y: 0.985, rx: 0.050, rz: 0.060, bind: [P_.pelvis, th, 0.3], slot: T.thigh, far: 1 },
      { y: 0.935, rx: 0.074, rz: 0.082, cz: 0.013, bind: [th, P_.pelvis, 0.4], slot: T.thigh },
      { y: 0.895, rx: 0.0770, rz: 0.0860, cz: 0.013, bind: [th, P_.pelvis, 0.12], slot: T.thigh },
      { y: 0.850, rx: 0.0805, rz: 0.0900, cz: 0.007, bind: [th], slot: T.thigh, far: 1 },
      { y: 0.780, rx: 0.0800, rz: 0.0850, cz: 0.002, bind: [th], slot: T.thigh },
      { y: 0.710, rx: 0.0730, rz: 0.0760, bind: [th], slot: T.thigh, far: 1 },
      { y: 0.602, rx: 0.0615, rz: 0.0640, bind: [th, sh, 0.05], slot: T.thigh },
      { y: 0.604, rx: 0.0610, rz: 0.0635, bind: [th, sh, 0.05], slot: T.shin, far: 1 },
      { y: 0.560, rx: 0.0570, rz: 0.0600, bind: [th, sh, 0.22], slot: T.shin },
      { y: 0.525, rx: 0.0555, rz: 0.0590, bind: [th, sh, 0.42], slot: T.shin },
      { y: 0.495, rx: 0.0545, rz: 0.0575, bind: [sh, th, 0.44], slot: T.shin, far: 1 },
      { y: 0.460, rx: 0.0530, rz: 0.0560, cz: 0.003, bind: [sh, th, 0.2], slot: T.shin },
      { y: 0.410, rx: 0.0550, rz: 0.0580, cz: 0.008, bind: [sh, th, 0.04], slot: T.shin },
      { y: 0.350, rx: 0.0550, rz: 0.0580, cz: 0.011, bind: [sh], slot: T.shin, far: 1 },
      { y: 0.220, rx: 0.0425, rz: 0.0450, cz: 0.006, bind: [sh], slot: T.shin },
      { y: 0.160, rx: 0.0365, rz: 0.0395, cz: 0.003, bind: [sh], slot: T.sock, far: 1 },
      { y: 0.115, rx: 0.0345, rz: 0.0375, bind: [sh, ft, 0.15], slot: T.sock },
      { y: 0.080, rx: 0.0340, rz: 0.0365, bind: [sh, ft, 0.4], slot: T.sock },
      { y: 0.054, rx: 0.0330, rz: 0.0350, cz: -0.002, bind: [ft, sh, 0.45], slot: T.sock, far: 1 },
    ]).map((s) => ({ ...s, cx })), { segs: S.limb, caps: [true, false] });
    B.end();
    B.begin({ region: REGION.legShift, side });
    tube(B, keep([
      { z: 0.071, rx: 0.027, top: 0.080, bot: 0.012, far: 1 },
      { z: 0.060, rx: 0.036, top: 0.098, bot: 0.010 },
      { z: 0.035, rx: 0.0400, top: 0.102, bot: 0.010 },
      { z: 0.010, rx: 0.0415, top: 0.106, bot: 0.010, far: 1 },
      { z: -0.022, rx: 0.0425, top: 0.102, bot: 0.010 },
      { z: -0.060, rx: 0.0445, top: 0.086, bot: 0.010 },
      { z: -0.098, rx: 0.0465, top: 0.070, bot: 0.010, far: 1 },
      { z: -0.130, rx: 0.0445, top: 0.060, bot: 0.011 },
      { z: -0.158, rx: 0.0370, top: 0.052, bot: 0.013 },
      { z: -0.176, rx: 0.0240, top: 0.042, bot: 0.018, far: 1 },
    ]).map((s) => ({ ...s, cx: cx + side * 0.004, bind: [ft], slot: near ? T.shoe : T.shoe })), { segs: S.shoe, exp: 2.5, axis: 'z' });
    B.end();
    if (near) {
      B.begin({ region: REGION.legShift, side });
      tube(B, [
        { z: 0.076, rx: 0.031, top: 0.02, bot: -0.001 },
        { z: 0.060, rx: 0.040, top: 0.021, bot: -0.001 },
        { z: -0.020, rx: 0.0445, top: 0.021, bot: -0.001 },
        { z: -0.100, rx: 0.0500, top: 0.021, bot: -0.001 },
        { z: -0.140, rx: 0.0465, top: 0.022, bot: 0.0 },
        { z: -0.166, rx: 0.0370, top: 0.024, bot: 0.002 },
        { z: -0.182, rx: 0.0240, top: 0.028, bot: 0.006 },
      ].map((s) => ({ ...s, cx: cx + side * 0.004, bind: [ft], slot: T.sole })), { segs: 8, exp: 5, axis: 'z' });
      B.end();
    }
  }

  yield;
  // ---- head, ears, hair, beard: src/character-head.js ----
  buildHead(B, { tube, gridTris, pathTube, ellipsoid, PART, PART2, SLOT, BONE, REGION }, lod);
  const onHead = (phi, th, s, out = [0, 0, 0]) => headPoint(phi, th, s, out);

  yield;
  // ---- headwear ----
  B.begin({ region: REGION.none, part: PART.cap });
  headShell(B, { s: near ? 1.105 : 1.17, segs: S.hair, rings: S.hairRings, phiMax: edge(1.17, 1.40, 1.52), slot: T.headwear, hem: near, bump: (ph) => 0.03 * smoothstep(ph, 0.2, 0.9) });
  for (const under of [false, true]) { // the peak: bent down to both sides, seen from above and from below
    const n = near ? 10 : 4, m = near ? 3 : 1, rows = [];
    for (let i = 0; i <= m; i++) {
      const u = i / m, row = [];
      for (let k = 0; k <= n; k++) { const v = (k / n) * 2 - 1, th = v * 0.93, a = onHead(1.15, th, 1.125), l = 0.068 * Math.sqrt(1 - 0.72 * v * v); row.push(B.v(a[0] * (1 + 0.06 * u), a[1] - 0.002 - 0.016 * u - 0.013 * v * v * (0.3 + u) - (under ? 0.003 : 0), a[2] - l * u, [P_.head], T.headwear)); }
      rows.push(row);
    }
    gridTris(B, rows, n + 1, [0, under ? 3 : 0, -0.12], false, false);
  }
  B.end();
  B.begin({ region: REGION.none, part: PART.beanie });
  headShell(B, { s: near ? 1.13 : 1.2, segs: S.hair, rings: S.hairRings, phiMax: edge(1.32, 1.5, 1.6), slot: T.headwear, bump: (ph) => 0.05 * smoothstep(0.7 - ph, 0, 0.7) });
  if (near) headShell(B, { s: 1.17, segs: S.hair, rings: 1, phiMin: edge(1.12, 1.22, 1.3), phiMax: edge(1.38, 1.5, 1.6), slot: T.headwear });
  B.end();
  B.begin({ region: REGION.none, part: PART.hijab });
  const EDGE = [[0, 1.05], [0.3, 1.08], [0.5, 1.18], [0.62, 1.30], [0.72, 1.47], [0.82, 1.78], [0.93, 2.30], [1.1, 2.72], [9, 2.72]]; // an oval round the face
  const faceEdge = (th) => { const t = Math.abs(Math.atan2(Math.sin(th), Math.cos(th))), i = EDGE.findIndex((e, k) => t <= EDGE[k + 1][0]); return lerp(EDGE[i][1], EDGE[i + 1][1], (t - EDGE[i][0]) / (EDGE[i + 1][0] - EDGE[i][0])); };
  headShell(B, { s: near ? 1.075 : 1.17, at: near ? [0, 0.3, 0.5, 0.62, 0.72, 0.82, 0.93, 1.1, 1.4, 1.8, 2.3, 2.8].flatMap((t) => (t ? [t, -t] : [t])).sort((a, b) => a - b) : null, segs: 8, rings: near ? 7 : 3, phiMax: faceEdge, slot: T.headwear, hem: near, bump: (ph) => 0.05 * smoothstep(ph, 0.5, 1.2) });
  tube(B, keep([
    { y: 1.585, rx: 0.07, rz: 0.075, cz: 0.012, bind: [P_.head], slot: T.headwear, far: 1 },
    { y: 1.50, rx: 0.088, rz: 0.088, cz: 0.012, bind: [P_.head, P_.chest, 0.6], slot: T.headwear },
    { y: 1.462, rx: 0.142, rz: 0.106, cz: 0.012, bind: [P_.chest], slot: T.headwear, region: REGION.torso, infl: 1 }, // (over the coat, as wide as it is)
    { y: 1.428, rx: 0.194, rz: 0.126, cz: 0.012, bind: [P_.chest], slot: T.headwear, region: REGION.torso, infl: 1 },
    { y: 1.375, rx: 0.226, rz: 0.136, cz: 0.01, bind: [P_.chest], slot: T.headwear, far: 1, region: REGION.torso, infl: 1 },
  ]), { segs: near ? 12 : 6, caps: [false, false], exp: 2.3 });
  B.end();
  if (near) B.begin({ region: REGION.none, part: PART.headphones });
  if (near) for (const side of [-1, 1]) ellipsoid(B, onHead(Math.PI / 2 + 0.03, side * Math.PI / 2, 1.13), [0.02, 0.036, 0.034], [P_.head], T.strap, { segs: near ? 8 : 5, rings: near ? 3 : 2 });
  if (near) {
    const band = [];
    for (let i = 0; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * Math.PI; band.push(onHead(Math.abs(a) * 1.0 + 0.001, Math.sign(a) * Math.PI / 2 || Math.PI / 2, 1.16)); }
    band.sort((p, q) => p[0] - q[0]);
    pathTube(B, band, { w: 0.012, t: 0.006, slot: T.strap, bindFn: () => [P_.head], up: [0, 0, 1] });
    B.end();
  }
  if (near) {
    // two rims lying before the eyes, a bridge, and an arm along each temple to the ear
    B.begin({ region: REGION.none, part: PART.glasses });
    const at = (p) => B.v(...p, [P_.head], T.dark), quad = (a, b, c, d) => { B.tri(a, b, c, ...HEAD_C); B.tri(a, c, d, ...HEAD_C); };
    for (const side of [-1, 1]) {
      const rim = GLASSES.map((q) => at(lens(side, q, 1))), hole = GLASSES.map((q) => at(lens(side, q, 0.86)));
      for (let i = 0; i < rim.length; i++) { const j = (i + 1) % rim.length; quad(rim[i], rim[j], hole[j], hole[i]); }
      pathTube(B, [lens(side, [-0.05, 0.3], 1), onHead(1.5, side * 1.1, 1.06), onHead(1.52, side * 1.62, 1.05)], { w: 0.003, t: 0.0025, slot: T.dark, segs: 3, bindFn: () => [P_.head], caps: false });
    }
    quad(...[[-1, -0.075], [1, -0.075], [1, -0.03], [-1, -0.03]].map(([side, r]) => at(lens(side, [r, -0.27], 1))));
    B.end();
  }

  yield;
  // ---- clothes on the torso ----
  const cloth = torso;
  const torsoZ = (y, back, x = 0) => { // front (or back) surface z of the torso at height y, x to the side
    for (let i = 0; i < cloth.length - 1; i++) {
      if (y < cloth[i].y || y > cloth[i + 1].y) continue;
      const t = (y - cloth[i].y) / (cloth[i + 1].y - cloth[i].y), rx = lerp(cloth[i].rx, cloth[i + 1].rx, t);
      return lerp(cloth[i].cz, cloth[i + 1].cz, t) + (back ? 1 : -1) * lerp(cloth[i].rz, cloth[i + 1].rz, t) * Math.max(0, 1 - Math.abs(x / rx) ** 2.5) ** 0.4;
    }
    return 0;
  };
  /** A strap over the body: from [x, y] to [x, y] on the front (or the back), a point every 5 cm, `off` above the cloth. */
  const laid = (pts, back, off = 0.0095) => pts.flatMap(([x, y], i) => {
    const q = pts[i + 1], n = q ? Math.max(1, Math.round(Math.hypot(q[0] - x, q[1] - y) / 0.05)) : 1;
    return Array.from({ length: n }, (_, k) => { const u = q ? lerp(x, q[0], k / n) : x, v = q ? lerp(y, q[1], k / n) : y; return [u, v, torsoZ(v, back, u) + (back ? off : -off)]; });
  });
  const lies = (p) => [p.x * 0.45, 2 * smoothstep(p.y, 1.43, 1.47) * 0.1, p.z - 0.015]; // which way the strap's outer face looks
  const over = (x, back) => { const l = [[x, 1.450, -0.022], [x, 1.466, 0.022], [x, 1.450, 0.064]]; return back ? l.reverse() : l; }; // over the shoulder
  B.begin({ region: REGION.torso, part: PART.hood, infl: 1 });
  ellipsoid(B, [0, 1.462, 0.088], [0.112, 0.066, 0.070], [P_.chest], T.top, { segs: near ? 10 : 4, rings: near ? 4 : 2 });
  B.end();
  if (near) {
    B.begin({ region: REGION.torso, part: PART.collar, infl: 1 });
    const from = B.pos.length;
    tube(B, [
      { y: 1.450, rx: 0.1010, rz: 0.0825, cz: 0.019, bind: [P_.chest], slot: T.accent },
      { y: 1.465, rx: 0.0815, rz: 0.0730, cz: 0.021, bind: [P_.chest], slot: T.accent },
      { y: 1.484, rx: 0.0640, rz: 0.0650, cz: 0.022, bind: [P_.chest], slot: T.accent },
      { y: 1.490, rx: 0.0590, rz: 0.0610, cz: 0.022, bind: [P_.chest, P_.head, 0.1], slot: T.accent },
      { y: 1.466, rx: 0.0550, rz: 0.0575, cz: 0.022, bind: [P_.chest], slot: T.accent },
    ], { segs: 18, exp: 2.4, caps: [false, false] });
    for (const [ring, k, dx, dy, dz] of [[0, 0, 0, 0.026, 0.004], [0, 1, 0.002, -0.018, -0.004], [0, 17, -0.002, -0.018, -0.004], [1, 0, 0, 0.012, 0.004], [2, 0, 0, -0.008, 0.002], [3, 0, 0, -0.012, 0.002]]) {
      const o = from + (ring * 18 + k) * 3; B.pos[o] += dx; B.pos[o + 1] += dy; B.pos[o + 2] += dz;
    }
    B.end();
  }
  if (near) {
    B.begin({ region: REGION.torso, part: PART.placket, infl: 1 });
    const ys = cloth.filter((q) => q.y < 1.468).map((q) => q.y);
    pathTube(B, ys.map((y) => [0, y, torsoZ(y) - 0.0035]), {
      w: 0.0125, t: 0.003, slot: T.accent, segs: 4, up: [0, 0, -1], bindFn: (p) => topBind(p.x, p.y, p.z),
    });
    B.end();
  }
  B.begin({ region: REGION.torso, part: PART.skirt });
  tube(B, keep([
    { y: 0.99, rx: 0.167, rz: 0.109, cz: 0.009, slot: T.hips, far: 1 }, // (from under the hem of the top; slim in front, to lie on the lap)
    { y: 0.90, rx: 0.186, rz: 0.120, cz: 0.014, slot: T.hips },
    { y: 0.77, rx: 0.196, rz: 0.124, cz: 0.018, slot: T.hips },
    { y: 0.62, rx: 0.202, rz: 0.126, cz: 0.022, slot: T.hips, far: 1 },
  ]), { segs: near ? 14 : 6, exp: 2.2, caps: [false, false], bindFn: legBind });
  B.end();
  B.begin({ region: REGION.torso, part: PART.dress });
  tube(B, keep([
    { y: 1.035, rx: 0.165, rz: 0.106, cz: 0.006, slot: T.hips, far: 1 },
    { y: 0.90, rx: 0.188, rz: 0.122, cz: 0.014, slot: T.hips },
    { y: 0.72, rx: 0.208, rz: 0.130, cz: 0.020, slot: T.hips },
    { y: 0.48, rx: 0.220, rz: 0.136, cz: 0.026, slot: T.hips, far: 1 },
  ]), { segs: near ? 14 : 6, exp: 2.2, caps: [false, false], bindFn: legBind });
  B.end();

  yield;
  // ---- bags ----
  B.begin({ region: REGION.torso, part: PART.backpack });
  tube(B, keep([
    { y: 1.07, rx: 0.13, rz: 0.06, cz: 0.188, bind: [P_.chest, P_.pelvis, 0.2], slot: T.bag, far: 1 },
    { y: 1.12, rx: 0.148, rz: 0.074, cz: 0.19, bind: [P_.chest], slot: T.bag },
    { y: 1.38, rx: 0.145, rz: 0.072, cz: 0.188, bind: [P_.chest], slot: T.bag },
    { y: 1.43, rx: 0.115, rz: 0.055, cz: 0.18, bind: [P_.chest], slot: T.bag, far: 1 },
  ]), { segs: near ? 10 : 4, exp: 3.5 });
  if (near) {
    box(B, [0, 1.17, 0.268], [0.19, 0.11, 0.03], [P_.chest], T.bag);
  }
  B.end();
  if (near) { // shoulder straps, shared by every kind of backpack
    B.begin({ region: REGION.torso, part: -PART2.straps });
    for (const side of [-1, 1]) {
      pathTube(B, [[side * 0.13, 1.14, 0.13], [side * 0.155, 1.16, 0.04], [side * 0.145, 1.185, torsoZ(1.185, false, 0.13) + 0.004], ...laid([[side * 0.118, 1.22], [side * 0.097, 1.33], [side * 0.092, 1.425]]),
        ...over(side * 0.093), [side * 0.085, 1.42, 0.115]],
      { w: 0.02, t: 0.005, slot: T.strap, bindFn: () => [P_.chest], upFn: lies, segs: 4 });
    }
    B.end();
  }
  B.begin({ region: REGION.torso, part: PART.messenger });
  tube(B, [
    { y: 0.90, rx: 0.13, rz: 0.04, cx: -0.06, cz: 0.172, bind: [P_.pelvis], slot: T.bag },
    { y: 1.11, rx: 0.135, rz: 0.042, cx: -0.06, cz: 0.172, bind: [P_.pelvis, P_.chest, 0.4], slot: T.bag },
  ], { segs: near ? 8 : 4, exp: 4 });
  if (near) pathTube(B, [[-0.17, 1.07, 0.17], [-0.13, 1.1, 0.13], ...laid([[-0.08, 1.16], [0.02, 1.3], [0.098, 1.42]], true), ...over(0.105, true), ...laid([[0.1, 1.42], [0, 1.27], [-0.1, 1.13]]), [-0.152, 1.075, -0.055], [-0.176, 1.05, 0.01], [-0.18, 1.05, 0.1]],
    { w: 0.018, t: 0.005, slot: T.strap, bindFn: (p) => (p.y < 1.12 ? [P_.pelvis, P_.chest, 0.5] : [P_.chest]), upFn: lies, segs: 4, caps: false });
  B.end();
  // tote, carried in the left hand
  B.ctx.side = -1;
  B.begin({ region: REGION.armShift, side: -1, part: PART.tote });
  tube(B, [
    { y: 0.40, rx: 0.028, rz: 0.15, cx: -ARM_X - 0.005, cz: 0.0, bind: [P_.handL], slot: T.bag },
    { y: 0.665, rx: 0.022, rz: 0.165, cx: -ARM_X - 0.005, cz: 0.0, bind: [P_.handL], slot: T.bag },
  ], { segs: near ? 6 : 4, exp: 4 });
  if (near) pathTube(B, [[-ARM_X - 0.005, 0.665, -0.09], [-ARM_X - 0.005, 0.76, -0.04], [-ARM_X - 0.005, 0.80, 0.0], [-ARM_X - 0.005, 0.76, 0.04], [-ARM_X - 0.005, 0.665, 0.09]],
    { w: 0.008, t: 0.004, slot: T.bag, bindFn: () => [P_.handL], up: [1, 0, 0], segs: 4, caps: false });
  B.end();
  // takeaway cup (right hand), phone (left hand)
  B.begin({ region: REGION.armShift, side: 1, part: PART.cup });
  tube(B, [
    { y: 0.715, rx: 0.033, rz: 0.033, cx: ARM_X + 0.004, cz: -0.052, bind: [P_.handR], slot: SLOT.white },
    ...(near ? [
      { y: 0.84, rx: 0.039, rz: 0.039, cx: ARM_X + 0.004, cz: -0.052, bind: [P_.handR], slot: SLOT.dark },
      { y: 0.855, rx: 0.041, rz: 0.041, cx: ARM_X + 0.004, cz: -0.052, bind: [P_.handR], slot: SLOT.dark }]
      : [{ y: 0.855, rx: 0.04, rz: 0.04, cx: ARM_X + 0.004, cz: -0.052, bind: [P_.handR], slot: SLOT.white }]),
  ], { segs: near ? 8 : 4, caps: [false, true] });
  B.end();
  B.begin({ region: REGION.armShift, side: -1, part: PART.phone });
  box(B, [-ARM_X + 0.03, 0.78, -0.012], [0.009, 0.145, 0.072], [P_.handL], SLOT.dark);
  B.end();

  people_moreParts(B, { near, S, keep, torsoZ, laid, over, lies, onHead });

  yield;
  return packGeometry(settle(B), `person-lod${lod}`);
}

export const buildPersonGeometry = (lod = 0) => atOnce(personGeometrySteps(lod));

function packGeometry(B, name) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(B.normals, 3));
  geo.setAttribute('aSkin', new THREE.Float32BufferAttribute(B.skin, 4));
  geo.setAttribute('aInfo', new THREE.Float32BufferAttribute(B.info, 4));
  geo.setAttribute('aCenter', new THREE.Float32BufferAttribute(B.center, 3));
  geo.setIndex(B.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(B.index, 1) : new THREE.Uint16BufferAttribute(B.index, 1));
  geo.name = name;
  return geo;
}
// ---- third-wave overlay parts (PART2, the second look word) ------------------------------------
// Sizes are ESTIMATES of the common objects (the survey describes no clothing or luggage). Plain
// colours, no lettering, no logos. Near detail only, except the few shapes that still read from
// the middle distance (coat, scarf, helmet / bucket hat, the other backpacks, the shoulder bag,
// the suitcase), which get a few-triangle version in lod 1.
function people_moreParts(B, { near, S, keep, torsoZ, laid, over, lies, onHead }) {
  const T = SLOT;
  const part = (bit, ctx = {}) => B.begin({ region: REGION.none, ...ctx, part: -bit });
  const byY = (p) => (p.y < 1.12 ? [P_.pelvis, P_.chest, 0.5] : [P_.chest]);
  const axis = (p) => [0, p.y, 0]; // girth scales about the body's own axis

  // long coat: the skirt of a coat, waist to knee, in the top's colour (buttoned: the placket)
  part(PART2.coat, { region: REGION.torso, infl: 1 });
  tube(B, keep([
    { y: 1.0, rx: 0.176, rz: 0.114, cz: 0.012, slot: T.top, far: 1 },
    { y: 0.86, rx: near ? 0.193 : 0.210, rz: near ? 0.125 : 0.150, cz: 0.016, slot: T.top },
    { y: 0.69, rx: near ? 0.200 : 0.226, rz: near ? 0.127 : 0.168, cz: 0.022, slot: T.top },
    { y: 0.53, rx: near ? 0.204 : 0.230, rz: near ? 0.129 : 0.168, cz: 0.026, slot: T.top, far: 1 },
  ]), { segs: near ? 14 : 6, exp: 2.3, caps: [false, false], bindFn: legBind });
  if (near) { // the front edges of the coat, a shade darker (accent)
    pathTube(B, [[0, 1.0, -0.104], [0, 0.86, -0.111], [0, 0.69, -0.107], [0, 0.535, -0.105]],
      { w: 0.012, t: 0.004, slot: T.accent, segs: 4, up: [0, 0, -1], bindFn: (p) => legBind(0, p.y), ctrFn: axis });
  }
  B.end();

  // scarf: a thick roll round the neck and one end hanging down the front
  part(PART2.scarf, { region: REGION.torso, infl: 1 });
  tube(B, (near ? [[1.462, 0.108, 0.078], [1.472, 0.114, 0.090], [1.495, 0.103, 0.089], [1.518, 0.078, 0.074], [1.514, 0.064, 0.062]] : [[1.425, 0.12, 0.092], [1.515, 0.08, 0.075]]) // (near: a roll that lies on the shoulders, its rim just off the cloth)
    .map(([y, rx, rz], i) => ({ y, rx, rz, cz: near ? 0.019 : 0.012, bind: i > (near ? 1 : 0) ? [P_.chest, P_.head, 0.45] : [P_.chest], slot: T.scarf })), { segs: near ? S.torso : 4, exp: near ? 2.5 : 2.2, caps: [false, false] });
  if (near) {
    pathTube(B, [[0.05, 1.476, -0.064], [0.053, 1.43, torsoZ(1.43) - 0.01], [0.058, 1.36, torsoZ(1.36) - 0.01], [0.062, 1.26, torsoZ(1.26) - 0.008], [0.064, 1.2, torsoZ(1.2) - 0.007]],
      { w: 0.034, t: 0.006, slot: T.scarf, segs: 4, up: [0, 0, -1], bindFn: byY, ctrFn: axis }); // (flat on the cloth)
  }
  B.end();

  // shoulder bag: hangs at the left hip, strap over the left shoulder
  part(PART2.shoulderBag, { region: REGION.legShift, side: -1 });
  if (near) {
    tube(B, [
      { z: 0.03, rx: 0.032, top: 1.06, bot: 0.9 },
      { z: 0.14, rx: 0.038, top: 1.075, bot: 0.895 },
      { z: 0.25, rx: 0.032, top: 1.06, bot: 0.9 },
    ].map((st) => ({ ...st, cx: -0.192, bind: [P_.pelvis], slot: T.bag })), { segs: 8, exp: 4, axis: 'z' });
    B.end(); part(PART2.shoulderBag, { region: REGION.torso, infl: 1 });
    pathTube(B, [[-0.188, 1.06, 0.035], [-0.17, 1.12, -0.03], ...laid([[-0.135, 1.2], [-0.112, 1.33], [-0.1, 1.425]]), ...over(-0.105), ...laid([[-0.102, 1.42], [-0.115, 1.28], [-0.135, 1.16]], true), [-0.188, 1.06, 0.245]],
      { w: 0.011, t: 0.004, slot: T.strap, segs: 4, upFn: lies, caps: false, bindFn: byY });
  } else box(B, [-0.192, 0.985, 0.14], [0.07, 0.17, 0.22], [P_.pelvis], T.bag);
  B.end();

  // sling: a small bag across the chest, strap over the right shoulder
  if (near) {
    part(PART2.sling, { region: REGION.torso, infl: 1 });
    box(B, [-0.02, 1.235, torsoZ(1.235) - 0.03], [0.21, 0.1, 0.05], [P_.chest], T.bag, 0, [0, 1.235, 0]);
    pathTube(B, [...laid([[0.07, 1.27], [0.1, 1.425]]), ...over(0.108), ...laid([[0.1, 1.42], [0, 1.28], [-0.11, 1.17]], true), [-0.155, 1.14, 0.05], [-0.168, 1.14, 0.0], [-0.155, 1.17, -0.055], ...laid([[-0.122, 1.2], [-0.1, 1.22]])],
      { w: 0.012, t: 0.004, slot: T.strap, segs: 4, upFn: lies, caps: false, bindFn: () => [P_.chest], ctrFn: axis });
    B.end();
  }

  // daypack: a small rounded backpack with a front pocket
  part(near ? PART2.daypack : PART2.daypack | PART2.rolltop, { region: REGION.torso });
  if (near) {
    ellipsoid(B, [0, 1.235, 0.19], [0.13, 0.155, 0.066], [P_.chest], T.bag, { segs: 10, rings: 5, ctr: [0, 1.235, 0] });
    ellipsoid(B, [0, 1.16, 0.248], [0.085, 0.07, 0.025], [P_.chest], T.bag, { segs: 8, rings: 3, ctr: [0, 1.16, 0] });
  } else {
    // lod 1: one box-like tube stands for the daypack and the roll-top
    tube(B, [
      { y: 1.08, rx: 0.12, rz: 0.058, cz: 0.19, bind: [P_.chest, P_.pelvis, 0.2], slot: T.bag },
      { y: 1.44, rx: 0.115, rz: 0.06, cz: 0.19, bind: [P_.chest], slot: T.bag },
    ], { segs: 4, exp: 3.5 });
  }
  B.end();

  // roll-top: a tall pack, its top rolled down over itself
  if (near) {
    part(PART2.rolltop, { region: REGION.torso });
    tube(B, [
      { y: 1.06, rx: 0.13, rz: 0.062, cz: 0.188, bind: [P_.chest, P_.pelvis, 0.2], slot: T.bag },
      { y: 1.1, rx: 0.14, rz: 0.072, cz: 0.19, bind: [P_.chest], slot: T.bag },
      { y: 1.42, rx: 0.136, rz: 0.07, cz: 0.19, bind: [P_.chest], slot: T.bag },
      { y: 1.46, rx: 0.13, rz: 0.06, cz: 0.19, bind: [P_.chest], slot: T.bag },
    ], { segs: 10, exp: 3.5 });
    pathTube(B, [[-0.128, 1.47, 0.19], [0, 1.475, 0.19], [0.128, 1.47, 0.19]],
      { w: 0.036, t: 0.03, slot: T.bag, segs: 6, up: [0, 0, 1], bindFn: () => [P_.chest], ctrFn: (p) => [p.x, p.y, 0] });
    box(B, [0, 1.36, 0.262], [0.03, 0.15, 0.012], [P_.chest], T.strap, 0, [0, 1.36, 0]); // the buckle strap
    B.end();
  }

  // bicycle helmet: a shell with ridges (vents), a short visor and a chin strap
  if (near) {
    part(PART2.helmet);
    const ridges = (ph, th) => 0.028 * Math.abs(Math.sin(3.5 * th)) * smoothstep(1.3 - ph, 0, 0.8) + 0.07 * smoothstep(-Math.cos(th), 0.2, 1) * smoothstep(ph, 0.6, 1.4);
    headShell(B, { s: 1.19, segs: 14, rings: 5, phiMax: edge(1.12, 1.42, 1.6), slot: T.headwear, bump: ridges });
    ellipsoid(B, onHead(1.12, 0, 1.2).map((v, i) => v + [0, 0.004, -0.02][i]), [0.07, 0.006, 0.028], [P_.head], T.headwear, { segs: 8, rings: 2, rotX: -0.25 });
    const strap = [[1.62, -1.5], [2.3, -1.0], [2.8, -0.35], [2.85, 0.35], [2.3, 1.0], [1.62, 1.5]].map(([ph, th]) => onHead(ph, th, 1.05));
    pathTube(B, strap, { w: 0.006, t: 0.003, slot: SLOT.dark, segs: 3, caps: false, bindFn: () => [P_.head] });
    B.end();
    // bucket hat: crown and a sloping brim, both faces drawn
    part(PART2.bucket);
    headShell(B, { s: 1.15, segs: 12, rings: 3, phiMax: edge(1.37, 1.38, 1.42), slot: T.headwear, bump: (ph) => -0.04 * smoothstep(0.55 - ph, 0, 0.55) });
    for (const flip of [false, true]) {
      tube(B, [
        { y: 1.676, rx: 0.094, rz: 0.118, cz: -0.004, bind: [P_.head], slot: T.headwear },
        { y: 1.632, rx: 0.15, rz: 0.172, cz: -0.004, bind: [P_.head], slot: T.headwear },
      ], { segs: 12, caps: [false, false], flip });
    }
    B.end();
  } else {
    part(PART2.helmet | PART2.bucket);
    headShell(B, { s: 1.2, segs: 8, rings: 2, phiMax: edge(1.2, 1.4, 1.55), slot: T.headwear });
    B.end();
  }

  if (near) {
    // pompom on a beanie
    part(PART2.pompom);
    ellipsoid(B, [0, 1.8, 0.004], [0.036, 0.034, 0.036], [P_.head], T.headwear, { segs: 6, rings: 3 });
    B.end();
    // sunglasses: dark lenses in the frames of PART.glasses
    part(PART2.shades);
    for (const side of [-1, 1]) {
      const m = B.v(...lens(side, [0, 0], 0), [P_.head], SLOT.dark), v = GLASSES.map((q) => B.v(...lens(side, q, 0.85), [P_.head], SLOT.dark));
      for (let i = 0; i < v.length; i++) B.tri(v[i], v[(i + 1) % v.length], m, ...HEAD_C);
    }
    B.end();
    // water bottle (right hand) and a book or folder (left hand)
    part(PART2.bottle, { region: REGION.armShift, side: 1 });
    const bx = ARM_X + 0.004, bz = -0.05;
    tube(B, [
      { y: 0.64, rx: 0.031, rz: 0.031, slot: SLOT.steel },
      { y: 0.84, rx: 0.031, rz: 0.031, slot: SLOT.steel },
      { y: 0.862, rx: 0.019, rz: 0.019, slot: SLOT.dark },
      { y: 0.895, rx: 0.019, rz: 0.019, slot: SLOT.dark },
    ].map((st) => ({ ...st, cx: bx, cz: bz, bind: [P_.handR] })), { segs: 8, caps: [true, true] });
    B.end();
    part(PART2.mug, { region: REGION.armShift, side: 1 });
    for (const [from, to, w0, w1, slot] of [[0.05, -0.05, 0.8, 0.97, SLOT.white], [-0.05, -0.064, 1.03, 1, SLOT.dark]]) {
      pathTube(B, [[ARM_X - 0.043, 0.762, from], [ARM_X - 0.043, 0.762, to]], { w: 0.038, widths: [w0, w1], bindFn: () => [P_.handR], slot, segs: 8 });
    }
    B.end();
    part(PART2.book, { region: REGION.armShift, side: -1 });
    box(B, [-ARM_X - 0.03, 0.77, -0.012], [0.024, 0.235, 0.175], [P_.handL], T.bag);
    B.end();
  }

  // wheeled suitcase, pulled behind on the right: the case moves with the hips, the grip with the
  // right hand, and the two handle rods stretch between them (a telescopic handle). ESTIMATE: a
  // carry-on of 0.36 x 0.55 x 0.23 m, tilted about 50 degrees.
  part(PART2.suitcase);
  {
    const G = new THREE.Vector3(0.19, 0.78, -0.02), W = new THREE.Vector3(0.3, 0.07, 0.6);
    const A = new THREE.Vector3(0.0, G.y - W.y, G.z - W.z).normalize();           // case axis, wheels to top
    const X = new THREE.Vector3(1, 0, 0), Nn = new THREE.Vector3().crossVectors(X, A).normalize(); // Nn: out of the case's back
    const L = 0.55, HW = 0.18, HD = 0.115;
    const C = W.clone().addScaledVector(A, L / 2).addScaledVector(Nn, -HD);
    const corner = (sx, sa, sn) => C.clone().addScaledVector(X, sx * HW).addScaledVector(A, sa * L / 2).addScaledVector(Nn, sn * HD);
    const v = [];
    for (let i = 0; i < 8; i++) {
      const p = corner(i & 1 ? 1 : -1, i & 2 ? 1 : -1, i & 4 ? 1 : -1);
      v.push(B.v(p.x, p.y, p.z, [P_.pelvis], T.bag, C.x, C.y, C.z));
    }
    for (const [a, b, c, d] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]]) {
      B.tri(v[a], v[b], v[c], C.x, C.y, C.z); B.tri(v[a], v[c], v[d], C.x, C.y, C.z);
    }
    if (near) {
      const top = W.clone().addScaledVector(A, L);
      for (const dx of [-0.045, 0.045]) {
        pathTube(B, [[top.x + dx, top.y, top.z], [G.x + dx * 0.8, G.y, G.z]], { w: 0.007, slot: SLOT.steel, segs: 4, caps: false, bindFn: (p) => (p.y > 0.7 ? [P_.handR] : [P_.pelvis]) });
      }
      pathTube(B, [[G.x - 0.05, G.y + 0.005, G.z], [G.x + 0.05, G.y + 0.005, G.z]], { w: 0.012, slot: SLOT.dark, segs: 4, bindFn: () => [P_.handR] });
      for (const sx of [-1, 1]) { // wheels at the bottom back corners
        const p = W.clone().addScaledVector(X, sx * (HW - 0.03));
        box(B, [p.x, 0.035, p.z + 0.01], [0.03, 0.07, 0.07], [P_.pelvis], SLOT.wheel);
      }
      // a seam round the middle of the case, a shade darker (the shell's two halves)
      box(B, C.toArray(), [HW * 2 + 0.006, 0.012, 0.012], [P_.pelvis], SLOT.dark);
    }
  }
  B.end();
}

/**
 * The distant body (lod 2, people beyond ~40 m): the same skeleton, colour slots and skinning as
 * the others, much coarser tubes, and only the overlays that change the silhouette, by summary
 * flags (any hat, any backpack, anything hanging below the waist) and the hair / hijab shells.
 * 284 triangles (lod 1: 1,564, of which a crowd wears 1,000 to 1,560; lod 0: 14,000, of which one person wears 6,000 to 7,500).
 */
function people_distantGeometry() {
  const B = new Builder();
  const T = SLOT;
  B.begin({ region: REGION.torso, part: 0 });
  tube(B, [
    { y: 0.815, rx: 0.075, rz: 0.065, cz: 0.0, bind: [P_.pelvis], slot: T.hips },
    { y: 0.92, rx: 0.170, rz: 0.114, cz: 0.014, bind: [P_.pelvis], slot: T.waist },
    { y: 1.08, rx: 0.148, rz: 0.098, cz: 0.006, bind: [P_.pelvis, P_.chest, 0.3], slot: T.top, infl: 1 },
    { y: 1.37, rx: 0.165, rz: 0.106, cz: -0.003, bind: [P_.chest], slot: T.top, infl: 1 },
    { y: 1.463, rx: 0.088, rz: 0.070, cz: 0.018, bind: [P_.chest], slot: T.skin, region: REGION.none },
    { y: 1.59, rx: 0.049, rz: 0.05, cz: 0.022, bind: [P_.head], slot: T.skin, region: REGION.none },
  ], { segs: 5, exp: 2.5, caps: [true, false] });
  B.end();
  for (const side of [-1, 1]) {
    const [ua, fa, ha] = side < 0 ? [P_.uarmL, P_.farmL, P_.handL] : [P_.uarmR, P_.farmR, P_.handR];
    const cx = side * ARM_X;
    B.begin({ region: REGION.arm, side });
    tube(B, [
      { y: 1.430, rx: 0.03, rz: 0.035, in: 0.034, bind: [P_.chest, ua, 0.5], slot: T.sleeve, infl: 1 },
      { y: 1.355, rx: 0.051, rz: 0.057, in: 0.010, bind: [ua], slot: T.sleeve, infl: 1 },
      { y: 1.12, rx: 0.045, rz: 0.046, bind: [ua, fa, 0.5], slot: T.forearm, infl: 1 },
      { y: 0.92, rx: 0.032, rz: 0.034, bind: [fa], slot: T.skin },
      { y: 0.745, rx: 0.018, rz: 0.032, in: 0.016, bind: [ha], slot: T.skin, region: REGION.armShift },
    ].map((st) => ({ ...st, cx: cx - side * (st.in ?? 0) })), { segs: 3, caps: [true, true] });
    B.end();
  }
  for (const side of [-1, 1]) {
    const [th, sh, ft] = side < 0 ? [P_.thighL, P_.shinL, P_.footL] : [P_.thighR, P_.shinR, P_.footR];
    const cx = side * HIP_X;
    B.begin({ region: REGION.leg, side });
    tube(B, [
      { y: 1.0, rx: 0.06, rz: 0.06, bind: [P_.pelvis, th, 0.3], slot: T.thigh },
      { y: 0.86, rx: 0.088, rz: 0.09, bind: [th], slot: T.thigh },
      { y: 0.5, rx: 0.056, rz: 0.058, bind: [sh, th, 0.48], slot: T.shin },
      { y: 0.155, rx: 0.037, rz: 0.039, bind: [sh], slot: T.sock },
      { y: 0.075, rx: 0.033, rz: 0.035, bind: [ft, sh, 0.3], slot: T.sock },
    ].map((st) => ({ ...st, cx })), { segs: 3, caps: [true, false] });
    B.end();
    B.begin({ region: REGION.legShift, side });
    tube(B, [
      { z: 0.072, rx: 0.034, top: 0.095, bot: 0.012 },
      { z: -0.177, rx: 0.032, top: 0.055, bot: 0.014 },
    ].map((st) => ({ ...st, cx: cx + side * 0.004, bind: [ft], slot: T.shoe })), { segs: 3, axis: 'z' });
    B.end();
  }
  // head
  B.begin({ region: REGION.none });
  {
    const verts = [], pt = [0, 0, 0];
    for (let i = 0; i <= 2; i++) {
      const row = [], n = i === 0 || i === 2 ? 1 : 5;
      for (let k = 0; k < n; k++) { headPoint((i / 2) * Math.PI, (k / 5) * TAU + 0.3, 1, pt); row.push(B.v(pt[0], pt[1], pt[2], [P_.head], T.skin)); }
      verts.push(row);
    }
    gridTris(B, verts, 5, HEAD_C);
  }
  B.end();
  const shell = (part, opts) => { B.begin({ region: REGION.none, part }); headShell(B, { segs: 5, rings: 2, at: [0, 1, 2, 3, 4].map((k) => (k / 5) * TAU + 0.3), pow: 0.42, ...opts }); B.end(); };
  shell(PART.hairAny, { s: 1.12, phiMax: edge(0.95, 1.72, 2.08), slot: T.hair }); // every hair style
  shell(PART.hijab, { s: 1.14, rings: 2, phiMax: edge(1.1, 2.5, 2.75), slot: T.headwear });
  B.begin({ region: REGION.none, part: PART.hijab }); // the drape over the neck and shoulders
  tube(B, [
    { y: 1.56, rx: 0.075, rz: 0.08, cz: 0.012, bind: [P_.head, P_.chest, 0.3], slot: T.headwear },
    { y: 1.42, rx: 0.18, rz: 0.12, cz: 0.01, bind: [P_.chest], slot: T.headwear },
  ], { segs: 5, caps: [false, false], exp: 2.3 });
  B.end();
  shell(-PART2.hatAny, { s: 1.2, rings: 1, phiMax: edge(1.3, 1.4, 1.5), slot: T.headwear });
  B.begin({ region: REGION.torso, part: -PART2.packAny });
  tube(B, [
    { y: 1.08, rx: 0.13, rz: 0.06, cz: 0.19, bind: [P_.chest, P_.pelvis, 0.2], slot: T.bag },
    { y: 1.42, rx: 0.13, rz: 0.06, cz: 0.19, bind: [P_.chest], slot: T.bag },
  ], { segs: 4, exp: 3.5 });
  B.end();
  for (const [bit, slot] of [[PART2.hemAny, T.hips], [PART2.coatFar, T.top]]) { // skirt or dress; coat
    B.begin({ region: REGION.torso, part: -bit, infl: slot === T.top ? 1 : 0 });
    tube(B, [
      { y: 1.02, rx: 0.17, rz: 0.11, cz: 0.008, slot },
      { y: 0.55, rx: 0.21, rz: 0.13, cz: 0.024, slot },
    ], { segs: 5, exp: 2.2, caps: [false, false], bindFn: legBind });
    B.end();
  }
  return packGeometry(settle(B), 'person-lod2');
}

/**
 * What a distant person throws a shadow with: the distant body again, coarser still, without what lies inside
 * its outline (neck, hands, hair). A texel of the shadow map is 13 cm. About 120 triangles.
 */
function people_shadowGeometry() {
  const B = new Builder(), T = SLOT;
  B.begin({ region: REGION.torso, part: 0 });
  tube(B, [
    { y: 0.84, rx: 0.15, rz: 0.1, cz: 0.012, bind: [P_.pelvis], slot: T.waist },
    { y: 1.37, rx: 0.166, rz: 0.106, cz: -0.002, bind: [P_.chest], slot: T.top, infl: 1 },
    { y: 1.56, rx: 0.05, rz: 0.05, cz: 0.018, bind: [P_.head], slot: T.skin, region: REGION.none },
  ], { segs: 4, exp: 2.5, caps: [true, false] });
  B.end();
  for (const side of [-1, 1]) {
    const [ua, fa, ha] = side < 0 ? [P_.uarmL, P_.farmL, P_.handL] : [P_.uarmR, P_.farmR, P_.handR];
    B.begin({ region: REGION.arm, side });
    tube(B, [
      { y: 1.418, rx: 0.045, rz: 0.052, bind: [P_.chest, ua, 0.5], slot: T.sleeve, infl: 1 },
      { y: 1.12, rx: 0.046, rz: 0.046, bind: [ua, fa, 0.5], slot: T.forearm, infl: 1 },
      { y: 0.76, rx: 0.024, rz: 0.032, bind: [ha], slot: T.skin, region: REGION.armShift },
    ].map((st) => ({ ...st, cx: side * ARM_X })), { segs: 3, caps: [false, true] });
    B.end();
    const [th, sh, ft] = side < 0 ? [P_.thighL, P_.shinL, P_.footL] : [P_.thighR, P_.shinR, P_.footR];
    B.begin({ region: REGION.leg, side });
    tube(B, [
      { y: 0.92, rx: 0.084, rz: 0.086, bind: [P_.pelvis, th, 0.6], slot: T.thigh },
      { y: 0.5, rx: 0.058, rz: 0.06, bind: [sh, th, 0.48], slot: T.shin },
      { y: 0.06, rx: 0.036, rz: 0.038, bind: [ft, sh, 0.3], slot: T.sock },
    ].map((st) => ({ ...st, cx: side * HIP_X })), { segs: 3, caps: [false, false] });
    B.end();
    B.begin({ region: REGION.legShift, side });
    tube(B, [
      { z: 0.072, rx: 0.036, top: 0.095, bot: 0.012 },
      { z: -0.177, rx: 0.034, top: 0.055, bot: 0.014 },
    ].map((st) => ({ ...st, cx: side * (HIP_X + 0.004), bind: [ft], slot: T.shoe })), { segs: 3, axis: 'z', caps: [false, false] });
    B.end();
  }
  B.begin({ region: REGION.none }); // the head with its hair
  {
    const verts = [], pt = [0, 0, 0];
    for (let i = 0; i <= 2; i++) {
      const row = [], n = i === 0 || i === 2 ? 1 : 5;
      for (let k = 0; k < n; k++) { headPoint((i / 2) * Math.PI, (k / 5) * TAU + 0.3, 1.08, pt); row.push(B.v(pt[0], pt[1], pt[2], [P_.head], T.skin)); }
      verts.push(row);
    }
    gridTris(B, verts, 5, HEAD_C);
  }
  B.end();
  B.begin({ region: REGION.none, part: PART.hijab });
  tube(B, [
    { y: 1.6, rx: 0.09, rz: 0.09, cz: 0.012, bind: [P_.head, P_.chest, 0.3], slot: T.headwear },
    { y: 1.42, rx: 0.18, rz: 0.12, cz: 0.01, bind: [P_.chest], slot: T.headwear },
  ], { segs: 4, caps: [false, false], exp: 2.3 });
  B.end();
  B.begin({ region: REGION.none, part: -PART2.hatAny }); headShell(B, { segs: 5, rings: 1, th0: -Math.PI + 0.3, th1: Math.PI + 0.3, s: 1.2, phiMax: edge(1.3, 1.4, 1.5), slot: T.headwear }); B.end();
  B.begin({ region: REGION.torso, part: -PART2.packAny });
  tube(B, [
    { y: 1.08, rx: 0.13, rz: 0.06, cz: 0.19, bind: [P_.chest, P_.pelvis, 0.2], slot: T.bag },
    { y: 1.42, rx: 0.13, rz: 0.06, cz: 0.19, bind: [P_.chest], slot: T.bag },
  ], { segs: 4, exp: 3.5 });
  B.end();
  for (const [bit, slot] of [[PART2.hemAny, T.hips], [PART2.coatFar, T.top]]) {
    B.begin({ region: REGION.torso, part: -bit, infl: slot === T.top ? 1 : 0 });
    tube(B, [
      { y: 1.02, rx: 0.17, rz: 0.11, cz: 0.008, slot },
      { y: 0.55, rx: 0.21, rz: 0.13, cz: 0.024, slot },
    ], { segs: 4, exp: 2.2, caps: [false, false], bindFn: legBind });
    B.end();
  }
  return packGeometry(settle(B), 'person-shadow');
}

const _geoCache = new Map();
/** Shared body geometry per LOD (do not dispose). 3: only for shadows. */
export function personGeometry(lod = 0) {
  if (!_geoCache.has(lod)) _geoCache.set(lod, buildPersonGeometry(lod));
  return _geoCache.get(lod);
}
/** The same, for inSteps() (src/baked.js): made ahead, so that nobody waits for it later. */
export function* personSteps(lod) { if (!_geoCache.has(lod)) { const g = yield* personGeometrySteps(lod); if (!_geoCache.has(lod)) _geoCache.set(lod, g); } return _geoCache.get(lod); }

/**
 * Count the triangles that are actually drawn (not collapsed) for a given look mask.
 * For reports and tests.
 */
export function visibleTriangles(geo, mask, mask2 = 0) {
  const info = geo.getAttribute('aInfo').array, idx = geo.index.array;
  let n = 0;
  for (let i = 0; i < idx.length; i += 3) { const pm = info[idx[i] * 4]; if (pm === 0 || (pm > 0 ? pm & mask : -pm & mask2)) n++; }
  return n;
}

// ==== material =====================================================================================
/** Floats per instance in the interleaved instance buffer (see writeInstance). */
export const INSTANCE_FLOATS = 36;

/** The angle of a rider's bars (rad, -0.99 to 0.99) as the even number that is added to the weight of clip B in instance float 6. */
export const steerCode = (a) => (Math.abs(a) < 0.002 ? 0 : 2 * Math.round((Math.max(-0.99, Math.min(0.99, a)) + 1) * 256));
const f3 = (v) => v.toFixed(3);

const PERSON_VERTEX_HEAD = /* glsl */ `
attribute vec4 aSkin;   // bone 0, bone 1, weight of bone 1 (+ DRAPE: hanging cloth), colour slot
attribute vec4 aInfo;   // part mask, side (-1 left, 1 right), region, inflatable
attribute vec3 aCenter; // the limb or torso axis at this vertex, for girth
attribute vec4 iPos;    // x, y, z, heading
attribute vec4 iAnim;   // texture v of clip A, of clip B, weight of B (+ steerCode: a rider's bars), second look mask
attribute vec4 iMix;    // roll, pitch, look mask, inflate
attribute vec4 iBuild;  // height, shoulders, hips, girth
attribute vec4 iMore;   // his own: a number 0..1, width of the trousers, age and face, kinds of cloth and hair (fourMore)
attribute vec4 iColA; attribute vec4 iColB; attribute vec4 iColC; attribute vec4 iColD;
#ifdef PERSON_COLOR
flat varying vec3 vPersonColor; flat varying vec3 vHairC; flat varying vec4 vWho; flat varying vec4 vAge;
varying vec4 vBody; varying vec3 vExtra;
vec3 personSrgb(float c) {
  float r = floor(c / 65536.0); float g = floor((c - r * 65536.0) / 256.0); float b = c - r * 65536.0 - g * 256.0;
  vec3 s = vec3(r, g, b) / 255.0;
  return mix(s / 12.92, pow((s + 0.055) / 1.055, vec3(2.4)), step(0.04045, s));
}
#endif
#ifdef PERSON_TEXTURE
uniform sampler2D uAnim;
float personMix() { return iAnim.z > 1.5 ? mod(iAnim.z, 2.0) : iAnim.z; }
void personBone(float b, out vec4 r0, out vec4 r1, out vec4 r2) {
  float x = (b * 3.0 + 0.5) / ${SKIN_ROWS}.0, dx = 1.0 / ${SKIN_ROWS}.0;
  r0 = texture2D(uAnim, vec2(x, iAnim.x)); r1 = texture2D(uAnim, vec2(x + dx, iAnim.x)); r2 = texture2D(uAnim, vec2(x + 2.0 * dx, iAnim.x));
  float w = personMix();
  if (w > 0.001) {
    r0 = mix(r0, texture2D(uAnim, vec2(x, iAnim.y)), w);
    r1 = mix(r1, texture2D(uAnim, vec2(x + dx, iAnim.y)), w);
    r2 = mix(r2, texture2D(uAnim, vec2(x + 2.0 * dx, iAnim.y)), w);
  }
}
#else
uniform vec4 uBones[${SKIN_ROWS}]; uniform float uOwn;
void personBone(float b, out vec4 r0, out vec4 r1, out vec4 r2) {
  int i = int(b + 0.5) * 3; r0 = uBones[i]; r1 = uBones[i + 1]; r2 = uBones[i + 2];
}
#endif
const vec3 STEER_AT = vec3(0.0, 1.034, -0.345), STEER_DIR = vec3(0.0, 0.940, 0.342); // the axis the bars turn about, at the height of the hands (KIND_SPECS in src/bicycle-models.js: all within 2 cm)
float personBell(vec2 d) { return exp(-dot(d, d)); }
float personOwn(float k) { return fract(iMore.x * 61.803 * k + k * 0.37); }
const int SKIRTED = ${PART.skirt | PART.dress};
void personTransform(out vec3 P, out vec3 N) {
  // (the masks are whole numbers up to 2^24: + 0.5 would round the lowest bit, short hair, away)
  // part mask: positive = a bit of the first look word (iMix.z), negative = of the second (iAnim.w)
  bool partOff = aInfo.x > 0.5 ? (int(iMix.z) & int(aInfo.x + 0.5)) == 0
    : aInfo.x < -0.5 ? (int(iAnim.w) & int(-aInfo.x + 0.5)) == 0 : false;
  if (partOff) { P = vec3(0.0, -100.0, 0.0); N = vec3(0.0, 1.0, 0.0); return; }
  vec3 p = position;
  int region = int(aInfo.z + 0.5);
  float side = aInfo.y;
  float infl = 1.0 + (iMix.w - 1.0) * aInfo.w, man = fract(iMore.z), slot = aSkin.w;
#ifdef PERSON_COLOR
  vBody.xyz = p; vExtra = aCenter;
#endif
  if (region == 3 && p.y > 1.44 && slot < 22.5) { // his own face and neck: everything on the head goes with it
    float x = abs(p.x), front = smoothstep(-0.02, -0.075, p.z), jaw = smoothstep(1.625, 1.555, p.y) * smoothstep(1.50, 1.54, p.y);
    if (p.y < 1.53 && aSkin.x < 1.5) p.xz = vec2(0.0, 0.022) + (p.xz - vec2(0.0, 0.022)) * mix(0.90, 1.10, man);
    else {
      float hx = 1.0 + 0.10 * (personOwn(1.0) - 0.5) + 0.03 * (iBuild.w - 1.0);
      p.x *= hx * (1.0 + jaw * (mix(-0.07, 0.06, man) + 0.22 * (personOwn(2.0) - 0.5) + 0.30 * (iBuild.w - 1.0)));
      p.y = 1.645 + (p.y - 1.645) * (1.0 + (p.y < 1.645 ? 0.15 * (personOwn(3.0) - 0.45) : 0.0));
      float nose = front * personBell(vec2(x / 0.017, (p.y - 1.612) / 0.024));
      p.z -= nose * 0.0105 * (personOwn(4.0) - 0.45) + front * personBell(vec2(x / 0.020, (p.y - 1.547) / 0.013)) * (0.006 * (personOwn(5.0) - 0.5) + 0.003 * (man - 0.5));
      p.x *= 1.0 + 0.50 * nose * (personOwn(6.0) - 0.45);
      p.z -= front * personBell(vec2((x - 0.026) / 0.024, (p.y - 1.664) / 0.008)) * 0.0028 * (man - 0.4);
      if (slot == 1.0 || slot == 22.0) { // more hair or less; under a hat it lies flat
        if (iMore.w > 4095.5 && mod(iMore.w, 8192.0) > 4095.5) { vec3 h = p - vec3(${HEAD_C.join(', ')}); float l = length(h / vec3(${HEAD_R.join(', ')})); p -= h * max(1.0 - 1.055 / l, 0.0) * smoothstep(1.615, 1.655, p.y); }
        else p += normal * (personOwn(7.0) - 0.35) * (p.y > 1.64 ? 0.012 : 0.006);
      }
    }
  }
  if (region == 0) {
    infl = 1.0 + (infl - 1.0) * (1.0 - 0.7 * smoothstep(1.30, 1.43, p.y)); // padding thins out to the shoulder
    float t = smoothstep(1.0, 1.36, p.y), tight = 1.0 - smoothstep(1.06, 1.2, infl);
    p.x *= 1.0 - (1.0 - man) * tight * (0.145 * personBell(vec2((p.y - 1.115) / 0.095, 0.0)) - 0.035 * personBell(vec2((p.y - 0.92) / 0.10, 0.0)));
    p.z -= (1.0 - man) * tight * 0.008 * personBell(vec2((p.y - 1.11) / 0.08, 0.0)) * sign(p.z);
    if (slot == 14.0 && p.y < 0.96) p.y += (0.96 - p.y) * (0.9 * personOwn(8.0) - 0.62) + 0.004 * sin(atan(p.x, p.z) * 2.0 + iMore.x * 40.0); // a hem hangs longer or shorter, never like a ruler
    p.xz = aCenter.xz + (p.xz - aCenter.xz) * vec2(mix(iBuild.z, iBuild.y, t) * sqrt(iBuild.w), iBuild.w) * infl;
    if (p.z < 0.0) p.z -= (1.0 - man) * 0.021 * personBell(vec2((abs(p.x) - 0.066) / 0.052, (p.y - 1.262) / 0.052)) + 0.16 * max(iBuild.w - 0.98, 0.0) * personBell(vec2(p.x / 0.14, (p.y - 1.07) / 0.10));
  } else if (region == 1) {
    infl = 1.0 + (infl - 1.0) * (0.75 - 0.5 * smoothstep(1.24, 1.40, p.y));
    if (slot == 4.0 && iColB.x != iColA.x) { vec2 d = p.xz - aCenter.xz; p.xz += d / max(length(d), 0.001) * 0.0055 * personBell(vec2((p.y - 1.10) / 0.12, 0.0)); } // a sleeve hangs wide at the elbow
    p.xz = aCenter.xz + (p.xz - aCenter.xz) * iBuild.w * infl * mix(0.90, 1.02, man);
    p.x += side * ((iBuild.y - 1.0) * 0.17 + (iMix.w - 1.0) * 0.05);
  } else if (region == 2) {
    p.xz = aCenter.xz + (p.xz - aCenter.xz) * iBuild.w * ((int(iAnim.w) & ${PART2.coat}) != 0 ? 1.0 - 0.30 * smoothstep(0.53, 0.68, p.y) : 1.0); // (no thigh comes through a coat)
    float wt = floor(mod(iMore.y, 256.0) / 16.0), ws = mod(iMore.y, 16.0), wide = (slot < 6.5 ? wt : ws > 0.0 ? mix(wt, ws, smoothstep(0.604, 0.33, p.y)) : 0.0) * 0.0022 * ((int(iAnim.w) & ${PART2.coat}) != 0 && p.y > 0.5 ? 0.0 : 1.0); // trousers stand off the leg, the more the lower
    if (wide > 0.0) { vec2 d = p.xz - aCenter.xz; p.xz += d / max(length(d), 0.001) * wide * (slot < 6.5 ? smoothstep(0.89, 0.61, p.y) : mix(1.0, 1.12, smoothstep(0.6, 0.05, p.y))); }
    p.x += side * (iBuild.z - 1.0) * 0.1;
  } else if (region == 4) {
    if (aSkin.w < 0.5) { vec3 c = vec3(side * ${ARM_X}, 0.885, 0.0); p = c + (p - c) * mix(0.80, 0.90, man); }
    p.x += side * ((iBuild.y - 1.0) * 0.17 + (iMix.w - 1.0) * 0.05);
  } else if (region == 5) {
    p.x += side * (iBuild.z - 1.0) * 0.1;
  }
  vec4 r0, r1, r2;
  #if defined(PERSON_COLOR) && !defined(PERSON_TEXTURE)
  if (uOwn > 0.5 && ((aSkin.x > 1.5 && aSkin.x < 2.5) || (region == 3 && position.y > 1.44))) { P = vec3(0.0, -100.0, 0.0); N = vec3(0.0, 1.0, 0.0); return; }
  #endif
  personBone(aSkin.x, r0, r1, r2);
  vec4 hp = vec4(p, 1.0);
  vec3 q = vec3(dot(r0, hp), dot(r1, hp), dot(r2, hp));
  vec3 n = vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal));
  if (aSkin.z > 0.001) {
    float w = aSkin.z, za = q.z;
    if (w > 1.5) w -= 2.0;
    personBone(aSkin.y, r0, r1, r2);
    vec3 q2 = vec3(dot(r0, hp), dot(r1, hp), dot(r2, hp));
    q = mix(q, q2, w);
    n = mix(n, vec3(dot(r0.xyz, normal), dot(r1.xyz, normal), dot(r2.xyz, normal)), w);
    if (aSkin.z > 1.5) q.z = mix(q.z, position.z < aCenter.z ? min(za, q2.z) : max(za, q2.z), 1.0 - abs(2.0 * w - 1.0));
  }
  if (iAnim.z > 1.5 && (region == 1 || region == 4)) { // the bars are turned: the hands go round with them, the forearms follow from the elbow on
    float a = floor(iAnim.z * 0.5) / 256.0 - 1.0, c = cos(a), s = sin(a), w = smoothstep(1.16, 0.90, position.y);
    vec3 k = STEER_DIR, v = q - STEER_AT, t = v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c);
    q = mix(q, t + STEER_AT, w);
    n = mix(n, n * c + cross(k, n) * s + k * dot(k, n) * (1.0 - c), w);
  }
  q *= iBuild.x;
  // lean: roll about the forward axis, then pitch, both about the feet; then heading
  float cr = cos(iMix.x), sr = sin(iMix.x), cp = cos(iMix.y), sp = sin(iMix.y), ch = cos(iPos.w), sh = sin(iPos.w);
  q = vec3(q.x * cr - q.y * sr, q.x * sr + q.y * cr, q.z);
  n = vec3(n.x * cr - n.y * sr, n.x * sr + n.y * cr, n.z);
  q = vec3(q.x, q.y * cp - q.z * sp, q.y * sp + q.z * cp);
  n = vec3(n.x, n.y * cp - n.z * sp, n.y * sp + n.z * cp);
  P = vec3(q.x * ch + q.z * sh, q.y, -q.x * sh + q.z * ch) + iPos.xyz;
  N = normalize(vec3(n.x * ch + n.z * sh, n.y, -n.x * sh + n.z * ch));
#ifdef PERSON_COLOR
  vec3 col;
  if (slot > 22.5) { float c = floor(iMore.y / 256.0); col = personSrgb((floor(c / 1024.0) * 65536.0 + mod(floor(c / 32.0), 32.0) * 256.0 + mod(c, 32.0)) * 8.0 + 263172.0); slot = 13.0; } // (cloth like a hat's; 263172: half a step in each)
  else if (slot > 21.5) col = personSrgb(iColA.y) * 0.8;
  else if (slot > 19.5) { col = personSrgb(iColA.x); col = slot > 20.5 ? col * 0.62 : col * vec3(0.8, 0.5, 0.5) + vec3(0.035, 0.0, 0.004); }
  else if (slot > 15.5) col = slot > 18.5 ? vec3(0.018, 0.018, 0.02) : slot > 17.5 ? vec3(0.33, 0.35, 0.37) : slot > 16.5 ? vec3(0.80, 0.77, 0.71) : vec3(0.012, 0.013, 0.016);
  else {
    int s = int(slot + 0.5); vec4 cs = s < 4 ? iColA : s < 8 ? iColB : s < 12 ? iColC : iColD;
    float hex = cs[s - (s / 4) * 4]; if (s == 6 && position.y > 0.64 && (int(iMix.z) & SKIRTED) != 0) hex = iColB.y; col = personSrgb(hex); // (a lap that comes through the skirt over it has its colour)
    if (hex == iColA.x && s > 2 && s < 16) slot = 0.0; // bare arms and legs
  }
  vPersonColor = col;
  float kinds = floor(mod(iMore.w, 256.0));
  vHairC = personSrgb(iColA.y); vWho = vec4(iMore.x, slot, kinds, mod(floor(iMore.w / 256.0), 16.0));
  vAge = vec4(floor(iMore.z) / 15.0, man, mod(floor(iMore.w / 8192.0), 2.0), mod(floor(iMore.w / 4096.0), 2.0));
  // where the body keeps the light off itself: between the legs, under the arms, under the chin, behind a hem
  float hid = 0.0, inward = -side * normal.x;
  if (region == 2) hid = 0.42 * max(inward, 0.0) * smoothstep(0.35, 0.86, position.y) + 0.35 * smoothstep(0.84, 0.90, position.y);
  else if (region == 1) hid = 0.40 * max(inward, 0.0) * smoothstep(1.0, 1.32, position.y);
  else if (region == 0 && slot == 5.0) hid = 0.42 * smoothstep(1.0, 0.90, position.y) * (iMore.w < 0.0 ? 0.0 : mod(floor(iMore.w / 16.0), 16.0) > 5.5 ? 0.0 : 1.0);
  else if (region == 0 && slot < 5.5) hid = 0.34 * smoothstep(0.11, 0.17, abs(position.x)) * smoothstep(1.05, 1.28, position.y) * smoothstep(1.41, 1.34, position.y);
  else if (region == 3 && position.y < 1.56 && position.y > 1.44) hid = 0.42 * smoothstep(1.47, 1.545, position.y) * (0.45 - 0.55 * normal.z);
  vBody.w = 1.0 - hid;
#endif
}
`;

const EYES = new THREE.Vector3(0, 1.664, -0.085); // between them, on the body as it was modelled
export const EYE_HEIGHT = EYES.y;
/** m from the lens: who comes closer melts away, so that nobody stands before the picture of the start menu. 0: nobody does (the game). */
export const lensRoom = { value: 0 };
/** The trolley whose room is drawn close up (src/tram-inside.js says): who is inside it stands in the light of its lamps, not only in that of the street.
 *  At: the middle, x and z, and the way along; Is: half its length (0: there is none), how much it bends, what comes in from outside; Lamp: their light. */
export const cabin = { cabinAt: { value: new THREE.Vector4() }, cabinIs: { value: new THREE.Vector3() }, cabinLamp: { value: new THREE.Vector3() } };
const CABIN = /* glsl */`
if (cabinIs.x > 0.0) {
  vec2 d = cameraPosition.xz - (vec4(vViewPosition, 0.0) * viewMatrix).xz - cabinAt.xy; float a = dot(d, cabinAt.zw), b = dot(d, vec2(-cabinAt.w, cabinAt.z)) - cabinIs.y * a * a;
  if (abs(a) < cabinIs.x && abs(b) < 1.32) { reflectedLight.directDiffuse *= cabinIs.z; reflectedLight.indirectDiffuse = reflectedLight.indirectDiffuse * cabinIs.z + diffuseColor.rgb * cabinLamp * (0.66 + 0.34 * (vec4(normal, 0.0) * viewMatrix).y); }
}`;
const OWN_NEAR = 0.21; // m before his own eyes in which nothing of himself is drawn

/**
 * The person material pair: a MeshLambertMaterial (lit, fogged, shadow-receiving like the rest
 * of the scene) and a MeshDepthMaterial for casting into a shadow map, both with the skinning
 * and look code above. `texture`: the baked animation texture (crowds) or null (player: bone
 * rows come from `uniforms.uBones.value`, a Float32Array of 180). `room`: { uDay, uEve, uAlw } of src/interiors.js:
 * people in rooms. The light of the place each stands at comes with him (iLit: day, evening, always; from above and
 * from below in one number each, lightCode: a 16th attribute is refused by some drivers) in place of the sky's.
 */
export const lightCode = (up, down) => Math.min(4095, Math.max(0, Math.round(up * 512))) * 4096 + Math.min(4095, Math.max(0, Math.round(down * 512)));
const ROOM_VERTEX = /* glsl */ `
attribute vec3 iLit;
uniform vec3 uDay; uniform vec3 uEve; uniform vec3 uAlw;
flat varying vec3 vRoomUp; flat varying vec3 vRoomDown;
`;
export function createPersonMaterials({ texture = null, room = null } = {}) {
  const uniforms = { uTime: { value: 0 }, ...(texture ? { uAnim: { value: texture } } : { uBones: { value: new Float32Array(SKIN_ROWS * 4) }, uGone: { value: 0 }, uOwn: { value: 0 } }) }; // uGone: 0 there .. 1 melted away; uOwn: 1 seen through his own eyes, without his head (the shadow keeps it)
  const defines = texture ? '#define PERSON_TEXTURE\n' : '';
  const key = room ? 'person-room' : texture ? 'person-tex' : 'person-uni';
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff });
  material.name = 'person';
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${defines}#define PERSON_COLOR\n${PERSON_VERTEX_HEAD}`)
      .replace('#include <beginnormal_vertex>', 'vec3 personP, personN; personTransform(personP, personN); vec3 objectNormal = personN;')
      .replace('#include <begin_vertex>', 'vec3 transformed = personP;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${PAINT_PARS}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${PAINT_MAIN}`)
      .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vPersonColor, opacity );')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>${room ? GLOW_ROOM : CABIN + GLOW}`);
    if (room) {
      Object.assign(shader.uniforms, room);
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${ROOM_VERTEX}`)
        .replace('vec3 transformed = personP;', 'vec3 transformed = personP;\nvec3 litUp = floor(iLit / 4096.0), litDown = (iLit - litUp * 4096.0) / 512.0; litUp /= 512.0; vRoomUp = uDay * litUp.x + uEve * litUp.y + uAlw * litUp.z; vRoomDown = uDay * litDown.x + uEve * litDown.y + uAlw * litDown.z;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nflat varying vec3 vRoomUp; flat varying vec3 vRoomDown;')
        .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )', 'mix( vRoomDown, vRoomUp, 0.5 * dot( geometryNormal, hemisphereLights[ i ].direction ) + 0.5 )'));
      return;
    }
    Object.assign(shader.uniforms, skyUniforms, cabin, { lensRoom });
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `#include <common>\nuniform float lensRoom; uniform vec4 cabinAt; uniform vec3 cabinIs, cabinLamp;\n${SKY_GLSL}`)
      .replace('void main() {', `void main() {
        if (lensRoom > 0.0 && length(vViewPosition) < lensRoom * (0.72 + 0.28 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))))) discard;`);
    if (!texture) shader.fragmentShader = shader.fragmentShader.replace('void main() {', `uniform float uGone; uniform float uOwn;
      void main() {
        if (uOwn > 0.5 && length(vViewPosition) < ${OWN_NEAR}) discard;
        if (uGone > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < uGone) discard;`);
  };
  material.customProgramCacheKey = () => key;
  const depth = new THREE.MeshDepthMaterial();
  depth.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${defines}${PERSON_VERTEX_HEAD}`)
      .replace('#include <begin_vertex>', 'vec3 personP, personN; personTransform(personP, personN); vec3 transformed = personP;');
  };
  depth.customProgramCacheKey = () => `${key}-depth`;
  return { material, depth, uniforms };
}

/**
 * Instance geometry: the body geometry's attributes plus the interleaved per-instance buffer. shadow: a coarser
 * body, kept in the same buffers behind the first, for the shadow map (castWith).
 */
export function createPersonInstanceGeometry(geo, capacity, shadow = null) {
  const ig = new THREE.InstancedBufferGeometry(), n = geo.index.count, v = geo.getAttribute('position').count;
  for (const name of ['position', 'normal', 'aSkin', 'aInfo', 'aCenter']) {
    const a = geo.getAttribute(name), b = shadow?.getAttribute(name);
    if (!b) { ig.setAttribute(name, a); continue; }
    const both = new Float32Array(a.array.length + b.array.length);
    both.set(a.array); both.set(b.array, a.array.length);
    ig.setAttribute(name, new THREE.BufferAttribute(both, a.itemSize));
  }
  // Everything anybody can wear is in the one body. Only the parts that somebody who is drawn has on are kept in the index: wear().
  const all = shadow ? new Uint16Array(n + shadow.index.count) : new Uint16Array(n), info = geo.getAttribute('aInfo').array, info2 = shadow?.getAttribute('aInfo').array;
  all.set(geo.index.array); if (shadow) for (let i = 0; i < shadow.index.count; i++) all[n + i] = shadow.index.array[i] + v;
  const runs = []; // part, from, to
  for (let i = 0; i < all.length; i += 3) { const p = i < n ? info[all[i] * 4] : info2[(all[i] - v) * 4], r = runs.at(-3); if (r === p && i !== n) runs[runs.length - 1] = i + 3; else runs.push(p, i, i + 3); }
  const index = new THREE.BufferAttribute(all.slice(), 1).setUsage(THREE.DynamicDrawUsage);
  ig.setIndex(index);
  ig.setDrawRange(0, n);
  let body = n, cast = shadow ? shadow.index.count : 0, on1 = -1, on2 = -1;
  const data = new Float32Array(capacity * INSTANCE_FLOATS);
  const buf = new THREE.InstancedInterleavedBuffer(data, INSTANCE_FLOATS, 1);
  buf.setUsage(THREE.DynamicDrawUsage);
  const at = (name, off) => ig.setAttribute(name, new THREE.InterleavedBufferAttribute(buf, 4, off));
  at('iPos', 0); at('iAnim', 4); at('iMix', 8); at('iBuild', 12); at('iColA', 16); at('iColB', 20); at('iColC', 24); at('iColD', 28); at('iMore', 32);
  ig.instanceCount = 0;
  ig.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  return {
    geometry: ig, data, buffer: buf, get triangles() { return body / 3; }, get shadowTriangles() { return (shadow ? cast : body) / 3; },
    /** Keep only the parts in these two look masks (every person drawn, together). Copies and sends the index when they change. */
    wear(m1, m2) {
      if (m1 === on1 && m2 === on2) return;
      on1 = m1; on2 = m2; body = 0; cast = 0;
      for (let r = 0; r < runs.length; r += 3) {
        const p = runs[r], from = runs[r + 1], to = runs[r + 2];
        if (p !== 0 && !(p > 0 ? p & m1 : -p & m2)) continue;
        const at = from < n ? body : n + cast; for (let i = from, o = at; i < to; i++, o++) index.array[o] = all[i];
        if (from < n) body += to - from; else cast += to - from;
      }
      index.clearUpdateRanges(); index.addUpdateRange(0, body); if (cast) index.addUpdateRange(n, cast); index.needsUpdate = true;
      ig.setDrawRange(0, body);
    },
    wears(m1, m2) { return (m1 & ~on1) === 0 && (m2 & ~on2) === 0; },
    /** The mesh of this geometry throws its shadow with the other body; casters(): how many of the first instances do (all). */
    castWith(mesh, casters = null) {
      if (!shadow) return;
      let many = 0;
      mesh.onBeforeShadow = () => { ig.setDrawRange(n, cast); many = ig.instanceCount; if (casters) ig.instanceCount = casters(); };
      mesh.onAfterShadow = () => { ig.setDrawRange(0, body); ig.instanceCount = many; };
    },
  };
}

/** Write a compiled look (compileLook) into instance `i` of an instance buffer. */
export function writeLook(data, i, c) {
  const o = i * INSTANCE_FLOATS;
  data[o + 7] = c.mask2 ?? 0; data[o + 10] = c.mask; data[o + 11] = c.inflate;
  data[o + 12] = c.build[0]; data[o + 13] = c.build[1]; data[o + 14] = c.build[2]; data[o + 15] = c.build[3];
  for (let k = 0; k < 16; k++) data[o + 16 + k] = c.colors[k];
  for (let k = 0; k < 4; k++) data[o + 32 + k] = c.more[k];
}

// ==== blob shadow ==================================================================================
const SHADOW_RADIUS = 0.6;             // m, where it has faded to nothing; it is half as dark at 0.55 of this
const SHADOW_OPACITY = 0.62;           // at the centre, feet on the ground
const SHADOW_COLOR = 0x10141c;
const SHADOW_Y = 0.03;                 // m above the ground plane
const SHADOW_LIFT_FADE = 0.45;
const SHADOW_LIFT_SHRINK = 0.18;
const SHADOW_LIFT_FULL = 0.3;

let _blobTexture = null;
/** The radial-gradient texture of the blob shadows (shared). */
export function blobTexture() {
  if (_blobTexture) return _blobTexture;
  const N = 64, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const d = Math.hypot((x + 0.5) / N * 2 - 1, (y + 0.5) / N * 2 - 1);
      data.set([255, 255, 255, Math.round(255 * (1 - smoothstep(d, 0.1, 1)))], (y * N + x) * 4);
    }
  }
  _blobTexture = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  _blobTexture.magFilter = _blobTexture.minFilter = THREE.LinearFilter;
  _blobTexture.needsUpdate = true;
  return _blobTexture;
}
export function blobMaterial(opacity = SHADOW_OPACITY) {
  return new THREE.MeshBasicMaterial({ color: SHADOW_COLOR, map: blobTexture(), transparent: true, opacity, depthWrite: false, toneMapped: false });
}
export { SHADOW_Y as BLOB_SHADOW_Y, SHADOW_RADIUS as BLOB_SHADOW_RADIUS };

/**
 * A soft round shadow to lie on the ground under the feet: one quad, no depth write. Add `mesh`
 * to the object that carries the character's position (not to the part that leans). setLift(h)
 * thins and shrinks it while the body is h metres off the ground.
 */
export function createBlobShadow(radius = SHADOW_RADIUS) {
  const material = blobMaterial();
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), material);
  mesh.name = 'blob-shadow';
  mesh.position.y = SHADOW_Y;
  mesh.scale.set(radius, 1, radius);
  return {
    mesh,
    setLift(h) {
      const k = clamp(h / SHADOW_LIFT_FULL, 0, 1);
      material.opacity = SHADOW_OPACITY * (1 - SHADOW_LIFT_FADE * k);
      const r = radius * (1 - SHADOW_LIFT_SHRINK * k);
      mesh.scale.set(r, 1, r);
    },
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); },
  };
}

// ==== the player's character =======================================================================
const LEAN_PER_ACCEL = 0.006;          // rad of forward lean per m/s^2 of acceleration (back when braking)
const MAX_LEAN_ACCEL = 0.12;
const LEAN_PER_LATERAL = 0.02;         // rad of roll into a turn per m/s^2 of sideways acceleration
const MAX_LEAN_TURN = 0.15;
const LEAN_RATE = 9;
const LEAN_FOOT_SIDE = 0.14;           // m: the lean lifts the body so the outer sole edge stays down
const LEAN_FOOT_FRONT = 0.2;
const IDLE_FADE = 0.25;                // s to blend between moving and an idle pose
const AIR_FADE = 0.35;                 // s to blend into and out of flying
const RIDE_FADE = 0.3;                 // s to blend into and out of the 'ride' pose
const NO_MOTION = {};
const TALL = PART2.afro | PART2.bucket | PART2.pompom; // what would go through a low roof
/** What somebody puts beside him before he sits down at a wheel: bags, and what he had in his hands. */
const PACKS = PART.backpack | PART.messenger | PART.tote | PART.cup | PART.phone, PACKS2 = PART2.shoulderBag | PART2.sling | PART2.daypack | PART2.rolltop | PART2.straps | PART2.packAny | PART2.bottle | PART2.book | PART2.suitcase | PART2.mug;
const POSE_FADE = 0.35;                // s to blend between idle poses
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

/** Idle poses the player character can be put in (setPose). */
export const CHARACTER_POSES = ['auto', 'stand', 'wait', 'phone', 'sit', 'ride', 'drive', 'sitStep', 'wave', 'give', 'cheer', 'point', 'clap', 'cross', 'row'];
const IDLE_FN = { row: (p) => poseRow(p), stand: (p, t) => poseStand(p, t % 8), wait: (p, t) => poseWait(p, t % 8), phone: (p, t) => posePhone(p, t % 6), sit: (p, t) => poseSit(p, t % 4), sitStep: (p, t) => poseSitStep(p, t % 4), wave: (p, t) => poseWave(p, t % 2), give: (p, t) => poseGive(p, t % 4), cheer: (p, t) => poseCheer(p, t % 2), point: (p, t) => posePoint(p, t % 8), clap: (p, t) => poseClap(p, t % 2), cross: (p) => poseStand(p, 0) }; // (cross: `low` in createCharacter)
const GET_UP = 0.55, UP = 0.35;        // s from the ground on to the feet (down it takes SIT_TIME); below this much of the way down he can walk
const HANGING = PART2.hemAny | PART2.coatFar;
const LEANS = [poseSit, poseSitLegs];  // where there is a back to lean on: first the one, then the other
const PUT_DOWN = { wave: [PART.cup, PART2.bottle], clap: [PART.cup | PART.tote, PART2.book | PART2.bottle], cheer: [PART.cup | PART.tote, PART2.book | PART2.bottle], cross: [PART.cup | PART.tote, PART2.book | PART2.bottle | PART2.suitcase] }; // what the hands do not hold meanwhile

/**
 * One detailed, CPU-animated person (the player). Synchronous; no files.
 * @param {object|string} [look] a look object (LOOKS / randomLook) or a preset name
 * @returns {{
 *   object: THREE.Group,  faces -z, feet at y = 0; the lean is applied to it
 *   mesh: THREE.Mesh,     castShadow / receiveShadow set
 *   update(dt, motion: { speed, turnRate?, quick?, mount?, pedal?, crank?, lean? }): void,
 *                         quick: times the natural step rate (default 1), the stride shortened to
 *                         match, so the feet still hold the ground; the last four only matter in the 'ride' pose: mount 0..1 runs poseMount
 *                         (1, the default: on the bike), pedal 0..1 blends from astride with a
 *                         foot down to pedalling (default 1), crank sets the crank turn instead
 *                         of advancing it from speed, lean sets the roll instead of deriving it
 *   setLook(look): void, look,
 *   setPose(name, shiftX?, shiftZ?): void   'auto' (stand / walk / run from speed), 'stand',
 *                         'wait', 'phone', 'sit', 'ride'. Into and out of 'ride' the body blends
 *                         from where it was; shiftX / shiftZ (model metres) say how far the object
 *                         itself was moved at that moment, so the blend starts where the body stood
 *   setHold(name): void   a hand carries something while he walks: one of HOLDS, or null; handAt is where it is then
 *   ridePhase: number     crank turns, read/write while pose is 'ride' (advanced from speed otherwise)
 *   lift, height, state, pose (the current Pose), dispose()
 * }}
 */
export function createCharacter(look = LOOKS[0]) {
  if (typeof look === 'string') look = LOOKS.find((l) => l.name === look) ?? LOOKS[0];
  const { material, depth, uniforms } = createPersonMaterials();
  const body = createPersonInstanceGeometry(personGeometry(0), 1, personGeometry(1)), { geometry, data, buffer } = body; // (its shadow is the middle body's)
  geometry.instanceCount = 1;
  data[7] = 0;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.customDepthMaterial = depth;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  body.castWith(mesh);
  mesh.name = 'character-body';
  const object = new THREE.Group();
  object.name = 'character';
  object.add(mesh);

  let compiled = null, tall = 0, atWheel = true;
  function setLook(l) {
    if (typeof l === 'string') l = LOOKS.find((x) => x.name === l) ?? LOOKS[0];
    look = l;
    compiled = compileLook(l); tall = compiled.mask2 & PART2.afro ? 0.14 : compiled.mask2 & TALL ? 0.075 : compiled.mask & (PART.hairBun | PART.hairCurly | PART.beanie | PART.cap) ? 0.03 : 0;
    writeLook(data, 0, compiled);
    buffer.needsUpdate = true;
    body.wear(compiled.mask | PART.phone, (compiled.mask2 ?? 0) | PART2.fist); // (what the phone and the bike ask for too)
  }
  setLook(look);

  const gait = { ...WALK }, rate = { cadence: 0, stride: 0, run: 0, amp: 0 };
  const moving = new Pose(), idle = new Pose(), idlePrev = new Pose(), pose = new Pose(), from = new Pose();
  let fromT = 1;                   // 0..1 through the blend into or out of 'ride'
  let phase = 0, idleT = 0, moveW = 0, lastSpeed = 0, pitch = 0, roll = 0, ridePhase = 0;
  let aloft = 0; const air = new Pose(); let airW = 0, airT = 0, airLean = 0, airUp = 0, airBank = 0, airBoth = 0; // flying (poseFly)
  let poseName = 'auto', prevIdle = 'stand', idleBlend = 1;
  const rows = uniforms.uBones.value;
  let low = 0, sits = poseCross; const tilt = { pitch: 0, roll: 0 }; // on the ground: how far down he is, how he sits, how the ground lies there
  let chair = null, leans = 0, chairPose = poseSit; // what he sits on: null: the ground (sitOn())
  const seatOf = (p) => (chair ? poseSeated(p, chairPose, idleT % 8, chair.high / compiled.build[0], chair.out / compiled.build[0]) : sits(p, idleT % 8)), seatFor = () => (compiled.mask2 & HANGING ? poseStretched : poseCross); // (in a skirt or a long coat)
  let hold = null, heldAs = HOLDS.cup, holdW = 0; const handAt = new THREE.Vector3(0.2, 1.1, -0.3);

  function idleName() { return poseName === 'auto' || poseName === 'drive' ? 'stand' : poseName; }

  function update(dt, motion = NO_MOTION) {
    if (!(dt > 0)) return;
    const speed = motion.speed ?? 0, turnRate = motion.turnRate ?? 0;
    const h = compiled.build[0];
    gaitRate(speed, h, rate);
    const quick = motion.quick ?? 1; // same ground speed in more, shorter steps
    rate.cadence *= quick; rate.stride /= quick;
    if (poseName === 'ride') {
      const mount = motion.mount ?? 1, pedal = motion.pedal ?? 1;
      if (motion.crank != null) ridePhase = ((motion.crank % 1) + 1) % 1;
      else ridePhase = (ridePhase + speed / (RIDE.metresPerCrank * h) * dt) % 1;
      if (mount < 1 || pedal <= 0) poseMount(pose, mount, ridePhase);
      else if (pedal >= 1) poseRide(pose, ridePhase);
      else { poseMount(idle, 1, ridePhase); poseRide(moving, ridePhase); blendPose(pose, idle, moving, smoothstep(pedal, 0, 1)); }
      moveW = 0;
    } else if (poseName === 'drive' && motion.cabin) { const W = motion.enter; if (W && W.u < 1) poseEnter(pose, W.u, W, motion.wheel ?? 0, motion.cabin, tall); else poseDrive(pose, motion.wheel ?? 0, motion.cabin, tall); atWheel = !W || W.u > 0.8; moveW = 0; idleT += dt;
    } else {
      // moving: the generated gait at this speed
      const wantMove = poseName === 'auto' && speed > 0.05 && low < UP ? 1 : 0;
      moveW = clamp(moveW + (wantMove ? 1 : -1) * dt / IDLE_FADE, 0, 1);
      idleT += dt;
      if (moveW > 0) {
        mixGait(gait, WALK, RUN, rate.run);
        gait.stride = rate.stride; gait.amp = rate.amp;
        phase = (phase + rate.cadence * dt * (motion.back ? -1 : 1) + 1) % 1;
        poseGait(moving, phase, gait, Math.sin(idleT * 1.6));
      }
      if (moveW < 1) {
        idleBlend = Math.min(1, idleBlend + dt / POSE_FADE);
        IDLE_FN[idleName()](idle, idleT);
        if (idleBlend < 1) { IDLE_FN[prevIdle](idlePrev, idleT); blendPose(idle, idlePrev, idle, smoothstep(idleBlend, 0, 1)); }
      }
      const down = poseName === 'cross';
      if (down || low > 0) { // the feet stay where he stood and the body goes back on to the ground behind them; up again it is the same backwards
        if (low === 0) sits = seatFor();
        low = clamp(low + (down ? dt / SIT_TIME : -dt / GET_UP), 0, 1);
        const u = smoothstep(low, 0, 1), feet = chair ? chair.feet / h : FEET[POSE.cross];
        if (low >= 1) seatOf(idle); else { poseDown(idlePrev, seatOf, feet, u); blendPose(idle, idle, idlePrev, Math.min(1, low * 5)); }
        idle.root.z += feet * u;
      }
      if (moveW >= 1) pose.copy(moving);
      else if (moveW <= 0) { pose.copy(idle); phase = 0; }
      else blendPose(pose, idle, moving, smoothstep(moveW, 0, 1));
    }
    if (fromT < 1) {
      fromT = Math.min(1, fromT + dt / RIDE_FADE);
      blendPose(pose, from, pose, smoothstep(fromT, 0, 1));
    }
    airW = clamp(airW + (motion.air ? 1 : -1) * dt / AIR_FADE, 0, 1);
    if (airW > 0) {
      const k = damp(5, dt), on = !!motion.air; airT = (airT + dt) % 8;
      airLean += ((on ? motion.airLean : 0) - airLean) * k; airUp += ((on ? motion.airUp : 0) - airUp) * k;
      airBank += ((on ? clamp(-motion.airBank * 0.3, -0.7, 0.7) : 0) - airBank) * k; airBoth += ((on && motion.airFast ? 1 : 0) - airBoth) * k;
      poseFly(air, airT, airLean, airUp, airBank, airBoth); blendPose(pose, pose, air, smoothstep(airW, 0, 1));
    } else airLean = airUp = airBank = airBoth = 0;
    const L = motion.leap ?? null; aloft = L ? L.by : 0; // a hop, a vault (src/leap.js); and the knees give when he lands
    if (aloft > 0) blendPose(pose, pose, L.pose, smoothstep(aloft, 0, 1));
    if (L && L.dip > 0.001) { pose.root.y -= Math.min(0.12, L.dip); for (const b of [BONE.thighL, BONE.thighR]) { const a = Math.acos(1 - Math.min(0.12, L.dip) / (THIGH_LEN + SHIN_LEN)); pose.q[b].multiply(_q2.setFromAxisAngle(X_AXIS, a)); pose.q[b + 1].multiply(_q2.setFromAxisAngle(X_AXIS, -2 * a)); pose.q[b + 2].multiply(_q2.setFromAxisAngle(X_AXIS, a)); } }
    holdW = clamp(holdW + (hold && poseName === 'auto' && !motion.air ? 1 : -1) * dt / 0.25, 0, 1);
    if (holdW > 0) {
      const w = smoothstep(holdW, 0, 1);
      if (heldAs.both || !heldAs.left) holdArm(pose, 1, heldAs, w);
      if (heldAs.both || heldAs.left) holdArm(pose, -1, heldAs.other ?? heldAs, w);
    }
    const felled = motion.felled ?? null; // he tumbles (src/falls.js): that pose, by so much
    if (felled && motion.felledBy > 0) { if (motion.felledBy >= 1) pose.copy(felled); else blendPose(pose, pose, felled, motion.felledBy); }
    writeSkinRows(pose, rows, 0); uniforms.uTime.value = (uniforms.uTime.value + dt) % 3600;
    if (holdW > 0) { // the middle of the hand, 8 cm on from the wrist; of two hands the middle between them
      const l = heldAs.left || heldAs.both, b = l ? BONE.handL : BONE.handR;
      handAt.set(0, -0.08, 0).applyQuaternion(_wq[b]).add(_wp[b]);
      if (heldAs.both) handAt.add(_v.set(0, -0.08, 0).applyQuaternion(_wq[BONE.handR]).add(_wp[BONE.handR])).multiplyScalar(0.5);
    }
    const wheel = (poseName === 'drive' && atWheel) || poseName === 'row', fist = (airW > 0.5 && airLean > 0.3) || wheel;
    const free = low > UP ? PUT_DOWN.cross : PUT_DOWN[poseName];
    const mask = poseName === 'phone' ? compiled.mask | PART.phone : poseName === 'ride' || fist ? compiled.mask & ~(PART.open | (wheel ? PACKS : 0)) : free ? compiled.mask & ~free[0] : compiled.mask;
    const mask2 = ((compiled.mask2 ?? 0) & (wheel ? ~PACKS2 : -1) & (free ? ~free[1] : -1)) | (poseName === 'ride' || fist ? PART2.fist : 0);
    const bars = poseName === 'ride' && motion.steer ? steerCode(motion.steer) : 0;
    if (data[10] !== mask || data[7] !== mask2 || data[6] !== bars) { data[10] = mask; data[7] = mask2; data[6] = bars; buffer.needsUpdate = true; }

    // lean: forward when speeding up, back when braking, into turns
    const accel = (speed - lastSpeed) / dt;
    lastSpeed = speed;
    const k = damp(LEAN_RATE, dt);
    const riding = poseName === 'ride';
    pitch += (clamp(-accel * LEAN_PER_ACCEL, -MAX_LEAN_ACCEL, MAX_LEAN_ACCEL) * (riding ? 0.3 : 1) - pitch) * k;
    const lat = turnRate * speed;
    const rollTarget = riding ? clamp(Math.atan(lat / 9.81), -0.5, 0.5) : clamp(lat * LEAN_PER_LATERAL, -MAX_LEAN_TURN, MAX_LEAN_TURN);
    if (riding && motion.lean != null) roll = motion.lean; // the bike's own lean, so the two never part
    else roll += (rollTarget - roll) * k;
    if (poseName === 'drive') pitch = roll = 0; // (the car leans, and he with it: src/driving.js)
    const up = felled ? 1 - Math.min(1, motion.felledBy) : 1, lies = riding ? 0 : smoothstep(low, 0, 1); // (on a lawn he sits as the ground lies)
    object.rotation.set((pitch + tilt.pitch * lies) * up, 0, (roll + tilt.roll * lies) * up);
    object.position.y = riding ? 0 : Math.abs(Math.sin(roll)) * LEAN_FOOT_SIDE + Math.abs(Math.sin(pitch)) * LEAN_FOOT_FRONT;
    object.scale.setScalar(h);
  }

  /** What the pose 'cross' sits on from now on: null: the ground. Else { high: m over his feet, feet: m from where he stands to its front edge, out: m the feet stay before that, back: has it one to lean on? } (src/sit.js) */
  function sitOn(what) {
    if (what === chair) return;
    if (low > 0) low = 0; // (from one seat to another nobody slides)
    chair = what; leans++; if (what) chairPose = leaned();
  }
  /** Leaning on the back, now this way, now that; with a pack on one does not. */
  const leaned = () => (chair.back && !(compiled.mask & PART.backpack) && !((compiled.mask2 ?? 0) & PART2.packAny) ? LEANS[leans % LEANS.length] : poseSitForward);

  /** One of HOLDS, or null: hands free. */
  function setHold(name) { hold = name && HOLDS[name] ? name : null; if (hold) heldAs = HOLDS[hold]; }

  function setPose(name, shiftX = 0, shiftZ = 0, turned = 0, shiftY = 0) { // (shiftY: m up, where he stood higher or lower, on a kerb)
    if (!CHARACTER_POSES.includes(name) || name === poseName) return;
    if (name === 'ride' || poseName === 'ride') {
      from.copy(pose); from.root.x -= shiftX; from.root.z -= shiftZ;
      fromT = 0;
      if (name !== 'ride') { prevIdle = 'stand'; idleBlend = 1; moveW = 0; }
      low = 0;
    }
    if (name === 'drive') low = 0; // (at the wheel nobody sits as the lawn lay)
    if (name === 'drive' && turned !== null) { // from where he stood, the object having been moved and turned by so much
      from.copy(pose); from.root.applyAxisAngle(Y_AXIS, -turned); from.root.x -= shiftX; from.root.y -= shiftY; from.root.z -= shiftZ; from.q[0].premultiply(_q.setFromAxisAngle(Y_AXIS, -turned)); fromT = 0;
    }
    prevIdle = poseName === 'ride' ? 'stand' : idleName();
    poseName = name;
    if (idleName() !== prevIdle && name !== 'ride') idleBlend = 0;
  }

  // the instance itself is at the origin; the group carries position, yaw, lean and height
  data[0] = data[1] = data[2] = data[3] = 0; data[8] = data[9] = 0;
  data[12] = 1; // height is the group's scale (so the shadow camera and bounds see it)
  const writeLookUnscaled = setLook;
  function setLookPublic(l) { writeLookUnscaled(l); if (low > 0) sits = seatFor(); if (chair) chairPose = leaned(); data[12] = 1; buffer.needsUpdate = true; }
  setLookPublic(look);
  update(1e-3, { speed: 0 });

  return {
    object, mesh,
    update,
    setLook: setLookPublic,
    get look() { return look; },
    setPose, setHold, sitOn,
    /** Sitting (the pose 'cross', on the ground or on what sitOn() said): 0 he stands .. 1 he sits; tilt: how the ground rises there, ahead and to the right, radians (src/gestures.js). */
    get low() { return smoothstep(low, 0, 1); }, tilt,
    /** How much of his pace he can walk: 0 until he is up from the ground. */
    get afoot() { return low > 0 ? clamp(1 - low / UP, 0, 1) : 1; },
    /** s of the idle loops. */
    get idleTime() { return idleT; },
    /** Where the hand (or the middle between both) that holds something is, in the frame of `object`; how far it is there, 0..1. */
    handAt, get holding() { return holdW; },
    get poseName() { return poseName; },
    get ridePhase() { return ridePhase; }, set ridePhase(v) { ridePhase = ((v % 1) + 1) % 1; },
    get pose() { return pose; },
    /** How far the pelvis is above its standing height, m (for the blob shadow). */
    get lift() { return Math.max(0, (pose.root.y - 0.948) * compiled.build[0]); },
    get height() { return REFERENCE_HEIGHT * compiled.build[0]; },
    get phase() { return moveW > 0.3 && aloft < 0.4 ? phase : -1; }, // 0 the left heel comes down, 0.5 the right one; -1: stands
    /** 0: there, towards 1: melting away (the camera has come close). */
    set gone(k) { uniforms.uGone.value = k; },
    /** Seen through his own eyes: his head is not drawn, but it throws its shadow. */
    set own(on) { uniforms.uOwn.value = on ? 1 : 0; }, get own() { return uniforms.uOwn.value > 0; },
    /** Where his eyes are in this pose, in the frame of what `object` stands in (its matrix is brought up to date). */
    eyeAt(out) { bonePoint(pose, BONE.head, EYES, out); if (object.matrixAutoUpdate) object.updateMatrix(); return out.applyMatrix4(object.matrix); },
    get state() { return { phase, cadence: rate.cadence, stride: rate.stride, run: rate.run, amp: rate.amp, moveW, pitch, roll, pose: poseName }; },
    dispose() {
      object.removeFromParent();
      geometry.dispose(); // the shared body attributes stay (personGeometry cache)
      material.dispose(); depth.dispose();
    },
  };
}
