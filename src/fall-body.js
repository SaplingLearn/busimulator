// A figure that falls over: its own skeleton let loose for a moment, then up again (docs/falls.md). Of nobody in
// particular: src/falls.js uses it for the people in the streets, in the rooms and for the player.
//
//   const b = createFallBody()
//   b.start(pose, x, y, z, h, scale, how)   from the pose he is in; how: see START
//   b.step(dt, world)                       false once he stands again
//   b.x, y, z, h, pose                      what is to be drawn: the ground under him, where he faces, src/character.js Pose
//   b.phase                                 FALLS, LIES, RISES, SHAKES (brushes himself off), REELS (only a stagger), 0
//   world: { ground(x, z, y), free(x, z, r, y) -> nothing is built there, rails(x, z) -> m beside the tracks, under 0: on them,
//            boxes: { n, x, y, z, h, hl, hw, top, nose, vx, vz } }   cars and trams near him
//
// FALLS is fourteen points held together by lengths (Verlet: the speed is the way since the last step), at 120 steps a second.
// Knees bend one way only (an elbow does too, but the shoulder turns with it), the back and the neck a little. A point that would go into a wall, or onto the tracks from
// beside them, stays where it was; one in a car goes out of it, over the bonnet if that is nearer. What is drawn has the figure's
// own bones, turned towards the points: nothing can be stretched. Then the way up is a blend through three poses, always
// lowered or lifted so that the lowest part of him touches the ground. All in metres of a figure of 1.75 m.
import * as THREE from 'three';
import { BONE, Pose, RIG, blendPose, poseGait, poseStand, WALK } from './character.js';

const HURRIES = 2; // m/s off the rails
export const FALLS = 1, LIES = 2, RISES = 3, SHAKES = 4, REELS = 5;
const HL = 0, HR = 1, WA = 2, SL = 3, SR = 4, HD = 5, EL = 6, ER = 7, WL = 8, WR = 9, KL = 10, KR = 11, AL = 12, AR = 13, P = 14;
const RADIUS = [0.095, 0.095, 0.1, 0.09, 0.09, 0.108, 0.045, 0.045, 0.035, 0.035, 0.06, 0.06, 0.066, 0.066];
const LIGHT = [0.5, 0.5, 0.45, 0.5, 0.5, 0.8, 1.5, 1.5, 2, 2, 1, 1, 1.6, 1.6]; // 1 / mass
const GIRTH = [0.12, 0, 0.12, 0.05, 0.05, 0.1, 0.03, 0.03, 0.03, 0.03, 0.05, 0.05, 0.05, 0.05]; // m kept from walls
/** Two points and how near and far they may be of each other, m. */
const TIES = Float64Array.of(
  HL, HR, 0.178, 0.178, HL, WA, 0.228, 0.228, HR, WA, 0.228, 0.228, SL, SR, 0.344, 0.344, SL, WA, 0.333, 0.333, SR, WA, 0.333, 0.333,
  HL, SL, 0.44, 0.503, HR, SR, 0.44, 0.503, HL, SR, 0.5, 0.566, HR, SL, 0.5, 0.566, HD, SL, 0.225, 0.3, HD, SR, 0.225, 0.3, HD, WA, 0.43, 0.492,
  SL, EL, 0.295, 0.295, SR, ER, 0.295, 0.295, EL, WL, 0.255, 0.255, ER, WR, 0.255, 0.255, SL, WL, 0.2, 0.546, SR, WR, 0.2, 0.546,
  HL, KL, 0.42, 0.42, HR, KR, 0.42, 0.42, KL, AL, 0.415, 0.415, KR, AR, 0.415, 0.415, HL, AL, 0.3, 0.832, HR, AR, 0.3, 0.832,
  KL, KR, 0.14, 9, AL, AR, 0.14, 9, KL, AR, 0.12, 9, KR, AL, 0.12, 9, KL, SL, 0.3, 9, KR, SR, 0.3, 9,
  WL, WA, 0.19, 9, WR, WA, 0.19, 9, EL, WA, 0.2, 9, ER, WA, 0.2, 9, WL, HL, 0.13, 9, WR, HR, 0.13, 9, WL, HD, 0.14, 9, WR, HD, 0.14, 9, WL, WR, 0.08, 9,
);
const STEP = 1 / 120, ROUNDS = 7, G = 9.81, FASTEST = 14; // s; m/s: no part of him is ever faster
const GRIP = 1.15, BOUNCE = 0.12, AIR = 0.35;             // friction on the ground, how much of a knock comes back, 1/s the air takes
const CALM = 0.16, STILL = 0.22;                          // m/s and s: he lies
const IN = 0.13, OUT = 0.25;                              // s out of the pose he was in; and into the one he goes on in (src/crowd.js)
/** How it starts. vx, vz: m/s he was going; px, py, pz: m/s the push adds; low: 0 it takes him at the shoulders, 1 at the shins; spin: rad/s. */
export const START = { vx: 0, vz: 0, px: 0, py: 0, pz: 0, low: 0, spin: 0, longest: 2.4, within: 99, lie: 0.7, up: 1.35, after: 1, off: 6, seed: 0.5 }; // off: m, so far he stumbles to get off the rails once he is up

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _r = V(), _u = V(), _d = V(), _back = V(), _q = Q(), _q2 = Q(), _X = new THREE.Vector3(1, 0, 0), _m = new THREE.Matrix4();
const STANDS = new Pose(), SITS = new Pose(), SQUATS = new Pose(), FOURS = new Pose(), KNEELS = new Pose(), way = new Pose(), over = new Pose();
const { turn } = RIG; let made = false;
/** The poses on the way up. He faces -z; from his back over sitting and squatting, from his belly over all fours and one knee. */
function make() {
  made = true; const f = Q(), leg = (p, s, x, y, z, a, b, c, tip = 0) => RIG.leg(p, s, _a.set(x, y, z), _b.set(a, b, c), turn(f, tip, 0, 0)), arm = (p, s, x, y, z, a, b, c) => RIG.arm(p, s, _a.set(x, y, z), _b.set(a, b, c));
  const trunk = (p, y, z, tilt, chest, head) => { p.reset(); p.root.set(0, y, z); turn(p.q[BONE.pelvis], tilt, 0, 0); turn(p.q[BONE.chest], chest, 0, 0); turn(p.q[BONE.head], head, 0, 0); };
  poseStand(STANDS, 0);
  trunk(SITS, 0.115, 0, 0.12, -0.42, 0.05); leg(SITS, -1, -0.13, RIG.ANKLE_H, -0.5, -0.1, 1, -0.4); leg(SITS, 1, 0.12, RIG.ANKLE_H, -0.43, 0.1, 1, -0.4);
  arm(SITS, -1, -0.3, 0.05, 0.16, -0.6, 0.1, 1); arm(SITS, 1, 0.3, 0.05, 0.2, 0.6, 0.1, 1); turn(SITS.q[BONE.handL], 1.1, 0, 0); turn(SITS.q[BONE.handR], 1.1, 0, 0);
  trunk(SQUATS, 0.42, -0.28, -0.5, -0.4, 0.45); leg(SQUATS, -1, -0.14, RIG.ANKLE_H, -0.46, -0.3, 0.1, -1); leg(SQUATS, 1, 0.14, RIG.ANKLE_H, -0.4, 0.3, 0.1, -1);
  arm(SQUATS, -1, -0.2, 0.5, -0.74, -1, -0.3, 0.2); arm(SQUATS, 1, 0.26, 0.05, -0.36, 1, 0.1, 0.5); turn(SQUATS.q[BONE.handR], 1, 0, 0);
  trunk(FOURS, 0.47, 0.1, -1.3, 0.05, 0.5); leg(FOURS, -1, -0.11, 0.075, 0.5, 0, -1, -1, -2.75); leg(FOURS, 1, 0.11, 0.075, 0.5, 0, -1, -1, -2.75);
  arm(FOURS, -1, -0.21, 0.055, -0.38, -0.6, -0.1, 1); arm(FOURS, 1, 0.21, 0.055, -0.38, 0.6, -0.1, 1); turn(FOURS.q[BONE.handL], 1.4, 0, 0); turn(FOURS.q[BONE.handR], 1.4, 0, 0);
  trunk(KNEELS, 0.49, 0.0, -0.35, -0.35, 0.3); leg(KNEELS, -1, -0.1, 0.075, 0.44, 0, -1, -1, -2.6); leg(KNEELS, 1, 0.12, RIG.ANKLE_H, -0.36, 0.15, 0.5, -1);
  arm(KNEELS, 1, 0.16, 0.56, -0.42, 1, -0.2, 0.3); arm(KNEELS, -1, -0.28, 0.5, -0.12, -1, 0, 0.6);
}
const RISE_BACK = -0.43, RISE_FRONT = -0.3; // m: so far ahead he stands in the end

/** Points of him that may touch the ground, in the bind pose from the joint of a bone: x, y, z, radius. */
export const TOUCH = [[BONE.pelvis, -0.09, -0.03, 0.0, 0.09], [BONE.pelvis, 0.09, -0.03, 0, 0.09], [BONE.chest, -0.14, 0.27, 0.01, 0.085], [BONE.chest, 0.14, 0.27, 0.01, 0.085], [BONE.chest, 0, 0.05, 0, 0.1], [BONE.head, 0, 0.13, 0, 0.105],
  ...[3, 4].flatMap((b) => [[b + 1, 0, 0, 0, 0.04], [b + 4, 0, 0, 0, 0.04]]).slice(0, 2), [BONE.handL, 0, 0, 0, 0.03], [BONE.handR, 0, 0, 0, 0.03], [BONE.handL, 0, -0.15, 0, 0.012], [BONE.handR, 0, -0.15, 0, 0.012],
  [BONE.shinL, 0, 0, -0.01, 0.052], [BONE.shinR, 0, 0, -0.01, 0.052], ...[BONE.footL, BONE.footR].flatMap((b) => [[b, 0, -0.085, 0.065, 0], [b, 0, -0.085, -0.175, 0], [b, 0, -0.02, -0.14, 0.02]])];
/** The lowest part of him in `pose`, m over his ground (under 0: in it). */
export function lowest(pose, part = null) {
  RIG.pose(pose); let y = 9;
  for (let i = 0; i < TOUCH.length; i++) { const t = TOUCH[i], b = t[0]; _a.set(t[1], t[2], t[3]).applyQuaternion(RIG.turned[b]); const w = RIG.at[b].y + _a.y - t[4]; if (w < y) { y = w; if (part) part.k = i; } }
  return y;
}

export function createFallBody() {
  if (!made) make();
  const x = new Float64Array(P * 3), o = new Float64Array(P * 3), gy = new Float64Array(P), ok = new Uint8Array(P), was = new Float64Array(P * 2); // where they are, where they were, the ground under each, may a wall stop it
  const from = new Pose(), rest = new Pose(), best = new Pose(), pose = new Pose(), how = { ...START }, backs = [V(), V(), V(), V()]; // of the arms and legs: which way their back is
  const N = new Float64Array(8); // time in this phase, in the fall altogether, not yet stepped, since he touched ground, still for; the feet of the pose he lay in; turn of the head
  const [T, ALL, LEFT, DOWN, REST, LOW, HURRY, WAY] = N.keys();
  const b = { x: 0, y: 0, z: 0, h: 0, pose, phase: 0, front: false, walls: false, start, step, reel, hurry() { N[HURRY] = 1; }, get time() { return N[ALL]; }, get endX() { return endX; }, get endZ() { return endZ; }, get upX() { return upX; }, get upZ() { return upZ; }, get grounded() { return N[DOWN] > 0; }, out: 0, stop() { b.phase = 0; }, points: x, spot, scale: 1, reelX: 0, reelZ: 0 };
  let ox = 0, oy = 0, oz = 0, s = 1, h0 = 0, endX = 0, endZ = 0, x0 = 0, z0 = 0, y0 = 0, endY = 0, upX = 0, upZ = 0; // points are over (ox, oy, oz), in figures' metres

  /** Joint i of him in the world. */
  function spot(i, out) { out.x = ox + x[i * 3] * s; out.y = oy + x[i * 3 + 1] * s; out.z = oz + x[i * 3 + 2] * s; return out; }

  function begin(p, px, py, pz, h, scale, opts) {
    for (const k in START) how[k] = opts?.[k] ?? START[k];
    from.copy(p); pose.copy(p); N.fill(0); b.x = ox = px; b.y = oy = py; b.z = oz = pz; b.h = h0 = h; b.scale = s = scale; b.out = 0;
  }
  function start(p, px, py, pz, h, scale, opts, world) {
    begin(p, px, py, pz, h, scale, opts); b.phase = FALLS;
    RIG.pose(p); const { at, turned } = RIG, c = Math.cos(h), n = Math.sin(h);
    const put = (i, bone, dx, dy, dz) => { _a.set(dx, dy, dz).applyQuaternion(turned[bone]).add(at[bone]); x[i * 3] = _a.x * c + _a.z * n; x[i * 3 + 1] = _a.y; x[i * 3 + 2] = -_a.x * n + _a.z * c; };
    put(HL, BONE.thighL, 0, 0, 0); put(HR, BONE.thighR, 0, 0, 0); put(WA, BONE.chest, 0, 0, 0); put(SL, BONE.uarmL, 0, 0, 0); put(SR, BONE.uarmR, 0, 0, 0); put(HD, BONE.head, 0, 0.14, 0);
    put(EL, BONE.farmL, 0, 0, 0); put(ER, BONE.farmR, 0, 0, 0); put(WL, BONE.handL, 0, 0, 0); put(WR, BONE.handR, 0, 0, 0); put(KL, BONE.shinL, 0, 0, 0); put(KR, BONE.shinR, 0, 0, 0); put(AL, BONE.footL, 0, 0, 0); put(AR, BONE.footR, 0, 0, 0);
    for (let k = 0; k < 4; k++) backs[k].set(0, 0, 0);
    for (let i = 0; i < P; i++) {
      const y = x[i * 3 + 1], w = how.low > 0 ? 1.25 - 0.6 * clamp(y / 1.6, 0, 1) * how.low * 1.4 : 0.25 + 1.1 * clamp(y / 1.35, 0, 1), f = how.seed * 6.28 + i * 2.4, wild = i >= EL ? 0.8 : 0.2, knee = i === KL || i === KR ? 0.9 + Math.sin(f) * 0.9 : 0; // (the knees give way, one more than the other)
      const vx = how.vx + how.px * w + (x[i * 3 + 2]) * how.spin + Math.sin(f) * wild - n * knee, vz = how.vz + how.pz * w - x[i * 3] * how.spin + Math.cos(f) * wild - c * knee, vy = how.py + (i >= EL && i <= WR ? 0.9 + 0.8 * how.seed : 0); // (the arms fly up)
      o[i * 3] = x[i * 3] - vx / s * STEP; o[i * 3 + 1] = y - vy / s * STEP; o[i * 3 + 2] = x[i * 3 + 2] - vz / s * STEP; ok[i] = 0; was[i * 2] = 1e9;
    }
    x0 = px; z0 = pz; look(world, true);
  }
  /** What the ground under each point is like, and whether something is built near by. */
  function look(world, first) {
    let mx = 0, mz = 0; for (let i = 0; i < 2; i++) { mx += x[i * 3] / 2; mz += x[i * 3 + 2] / 2; }
    b.walls = !world.free(ox + mx * s, oz + mz * s, 1.5, b.y) || world.rails(ox + mx * s, oz + mz * s) < 2;
    for (let i = 0; i < P; i++) {
      const wx = ox + x[i * 3] * s, wz = oz + x[i * 3 + 2] * s; gy[i] = (world.ground(wx, wz, b.y) - oy) / s;
      if (first) ok[i] = GIRTH[i] && world.free(wx, wz, GIRTH[i], b.y) ? (world.rails(wx, wz) < 0 ? 1 : 2) : 0;
    }
  }
  // (what these hand to each other lies in W: a number with a fraction as an argument may get a box of its own, 60,000 a second)
  const W = new Float64Array(8), [AX, AY, AZ, NX, NY, NZ, SIGN, MOST_] = W.keys(); // an axis; a shift; which way; the most
  /** Two points at the end of what a joint allows, going on that way (SIGN: apart or together) along A: that speed is gone. */
  function stopAlong(i, j) {
    const a = i * 3, c = j * 3, ax = W[AX], ay = W[AY], az = W[AZ], la = LIGHT[i], lc = LIGHT[j], v = (x[c] - o[c] - x[a] + o[a]) * ax + (x[c + 1] - o[c + 1] - x[a + 1] + o[a + 1]) * ay + (x[c + 2] - o[c + 2] - x[a + 2] + o[a + 2]) * az; if (v * W[SIGN] <= 0) return;
    const p = v * la / (la + lc), q = v * lc / (la + lc); o[a] -= ax * p; o[a + 1] -= ay * p; o[a + 2] -= az * p; o[c] += ax * q; o[c + 1] += ay * q; o[c + 2] += az * q;
  }
  /** Tie k of TIES. */
  function tie(k) {
    const i = TIES[k] | 0, j = TIES[k + 1] | 0, least = TIES[k + 2], most = TIES[k + 3], a = i * 3, c = j * 3, dx = x[c] - x[a], dy = x[c + 1] - x[a + 1], dz = x[c + 2] - x[a + 2], d2 = dx * dx + dy * dy + dz * dz;
    if (d2 >= least * least && d2 <= most * most && least !== most) return;
    const near = d2 < least * least, d = Math.sqrt(d2) || 1e-6, f = (d - (near ? least : most)) / d / (LIGHT[i] + LIGHT[j]), p = f * LIGHT[i], q = f * LIGHT[j];
    x[a] += dx * p; x[a + 1] += dy * p; x[a + 2] += dz * p; x[c] -= dx * q; x[c + 1] -= dy * q; x[c + 2] -= dz * q; if (least === most) return;
    o[a] += dx * p; o[a + 1] += dy * p; o[a + 2] += dz * p; o[c] -= dx * q; o[c + 1] -= dy * q; o[c + 2] -= dz * q; W[AX] = dx / d; W[AY] = dy / d; W[AZ] = dz / d; W[SIGN] = near ? -1 : 1; stopAlong(i, j); // (near: asked of the squares as above; the root may round to `least` itself, and he was pulled out to `most`, 9 m)
  }
  const SHARES = [-1, 0.7, 0.3, -0.7, -0.6, 0.2];
  /** A point put where a joint allows it, SHARES[k] of the shift N: that alone gives it no speed (else a joint at its end would drive him about). */
  function nudge(a, k) { const f = SHARES[k], dx = W[NX] * f, dy = W[NY] * f, dz = W[NZ] * f; x[a] += dx; x[a + 1] += dy; x[a + 2] += dz; o[a] += dx; o[a + 1] += dy; o[a + 2] += dz; }
  /** The knee j between i and k bends only one way, about the axis A from left to right. */
  function hinge(i, j, k) {
    const a = i * 3, c = j * 3, e = k * 3, tx = x[c] - x[a], ty = x[c + 1] - x[a + 1], tz = x[c + 2] - x[a + 2], sx = x[e] - x[c], sy = x[e + 1] - x[c + 1], sz = x[e + 2] - x[c + 2];
    const wrong = (ty * sz - tz * sy) * W[AX] + (tz * sx - tx * sz) * W[AY] + (tx * sy - ty * sx) * W[AZ]; if (wrong <= 0.003) return;
    const wx = x[e] - x[a], wy = x[e + 1] - x[a + 1], wz = x[e + 2] - x[a + 2], u = (tx * wx + ty * wy + tz * wz) / (wx * wx + wy * wy + wz * wz || 1), qx = tx - wx * u, qy = ty - wy * u, qz = tz - wz * u;
    const f = W[MOST_] * Math.min(1, wrong * 12) * Math.min(0.5, 0.004 / (Math.sqrt(qx * qx + qy * qy + qz * qz) || 1)); W[NX] = qx * f; W[NY] = qy * f; W[NZ] = qz * f; // off the straight line: back to it, a little each time
    nudge(c, 0); nudge(e, 1); nudge(a, 2);
  }
  /** Point j, seen from i, no farther than FAR[k] along the axis A. */
  const FAR = [0.12, 0.2, 0.27, 0.1];
  function limit(i, j, k) {
    const a = i * 3, c = j * 3; let d = (x[c] - x[a]) * W[AX] + (x[c + 1] - x[a + 1]) * W[AY] + (x[c + 2] - x[a + 2]) * W[AZ] - FAR[k]; if (d <= 0) return; d *= W[MOST_];
    W[NX] = W[AX] * d; W[NY] = W[AY] * d; W[NZ] = W[AZ] * d; nudge(c, 3); nudge(a, 2); W[SIGN] = 1; stopAlong(i, j);
  }
  function joints() {
    // the hips' own axes: r to his right, u up, f ahead
    let rx = x[3] - x[0], ry = x[4] - x[1], rz = x[5] - x[2], d = 1 / (Math.sqrt(rx * rx + ry * ry + rz * rz) || 1); rx *= d; ry *= d; rz *= d;
    let ux = x[6] - (x[0] + x[3]) / 2, uy = x[7] - (x[1] + x[4]) / 2, uz = x[8] - (x[2] + x[5]) / 2; d = ux * rx + uy * ry + uz * rz; ux -= rx * d; uy -= ry * d; uz -= rz * d; d = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1); ux *= d; uy *= d; uz *= d;
    const fx = uy * rz - uz * ry, fy = uz * rx - ux * rz, fz = ux * ry - uy * rx;
    const lain = clamp((N[DOWN] - 0.25) / 0.5, 0, 1), loose = 1 - lain * lain * (3 - 2 * lain); W[MOST_] = loose; // (once he lies the ground holds his legs; the two at odds would keep him twitching)
    if (loose > 0) { W[AX] = rx; W[AY] = ry; W[AZ] = rz; hinge(HL, KL, AL); hinge(HR, KR, AR); }
    if (loose > 0) for (let k = 0; k < 2; k++) { const i = HL + k, j = KL + k, t = k ? 1 : -1; W[AX] = -fx; W[AY] = -fy; W[AZ] = -fz; limit(i, j, 0); W[AX] = ux; W[AY] = uy; W[AZ] = uz; limit(i, j, 1);
      W[AX] = rx * t; W[AY] = ry * t; W[AZ] = rz * t; limit(i, j, 2); W[AX] = -rx * t; W[AY] = -ry * t; W[AZ] = -rz * t; limit(i, j, 3); }
    // the back: bent forward more than backward (the waist beside the line from hips to shoulders)
    const wx = (x[9] + x[12]) / 2 - (x[0] + x[3]) / 2, wy = (x[10] + x[13]) / 2 - (x[1] + x[4]) / 2, wz = (x[11] + x[14]) / 2 - (x[2] + x[5]) / 2;
    const w = (x[6] - (x[0] + x[3]) / 2 - wx * 0.424) * fx + (x[7] - (x[1] + x[4]) / 2 - wy * 0.424) * fy + (x[8] - (x[2] + x[5]) / 2 - wz * 0.424) * fz, e = w > 0.035 ? w - 0.035 : w < -0.1 ? w + 0.1 : 0;
    if (e) { W[NX] = fx * e; W[NY] = fy * e; W[NZ] = fz * e; nudge(6, 4); for (let k = 0; k < 4; k++) nudge(k < 2 ? k * 3 : k * 3 + 3, 5); }
  }
  /** Out of the cars and trams near by: over their tops where that is nearer, else aside. */
  function outOf(B) {
    for (let k = 0; k < B.n; k++) {
      const bx = (B.x[k] - ox) / s, bz = (B.z[k] - oz) / s, by = (B.y[k] - oy) / s, sn = Math.sin(B.h[k]), cs = Math.cos(B.h[k]), hl = B.hl[k] / s, hw = B.hw[k] / s;
      for (let i = 0; i < P; i++) {
        const a = i * 3, r = RADIUS[i] * 0.8, dx = x[a] - bx, dz = x[a + 2] - bz, f = -dx * sn - dz * cs, q = dx * cs - dz * sn;
        const ef = hl + r - Math.abs(f), eq = hw + r - Math.abs(q); if (ef <= 0 || eq <= 0) continue;
        const top = by + (f > hl * 0.3 ? B.nose[k] : B.top[k]) / s + r - x[a + 1]; if (top <= 0 || x[a + 1] < by - 0.5) continue;
        const vx = B.vx[k] / s * STEP, vz = B.vz[k] / s * STEP;
        if (top < 0.38 && top < eq) { const off = (x[HL * 3] - bx) * cs - (x[HL * 3 + 2] - bz) * sn < 0 ? -7 : 7; x[a] += cs * off * STEP * STEP; x[a + 2] -= sn * off * STEP * STEP; // (nobody stays lying up there)
          const up = Math.max(x[a + 1] - o[a + 1], 1.5 / s * STEP); x[a + 1] += Math.min(top, 0.05); o[a + 1] = x[a + 1] - up; o[a] += (x[a] - vx - o[a]) * 0.04; o[a + 2] += (x[a + 2] - vz - o[a + 2]) * 0.04; continue; }
        const side = eq < ef, m = Math.min(side ? eq : ef, 0.12) * (side ? (q < 0 ? -1 : 1) : (f < 0 ? -1 : 1)), mx = side ? cs * m : -sn * m, mz = side ? -sn * m : -cs * m;
        x[a] += mx; x[a + 2] += mz; const vn = side ? 0.3 : 1; o[a] += mx * 0.6 + (x[a] - vx - o[a]) * 0.1 * vn; o[a + 2] += mz * 0.6 + (x[a + 2] - vz - o[a + 2]) * 0.1 * vn;
      }
    }
  }
  /** In the air he rows with his arms and pedals with his legs. */
  function flail() {
    const t = N[T] * 13 + how.seed * 6, c = Math.cos(b.h), n = Math.sin(b.h);
    for (let i = WL; i <= AR; i++) { if (i === KL || i === KR) continue; const a = i * 3, k = (i < KL ? 26 : 20) * STEP * STEP, w = t + (i & 1 ? Math.PI : 0) + (i > WR ? 1.5 : 0), f = Math.cos(w) * k; x[a] -= n * f; x[a + 2] -= c * f; x[a + 1] += Math.sin(w) * k * 0.7; }
  }
  function physics(world) {
    const calm = 1 - STEP * (AIR + 5 * smooth(N[DOWN], 0.1, 1.2) + 14 * smooth(N[DOWN], 0.9, 1.7)), late = smooth(N[DOWN], 0.8, 1.4), grip = GRIP * (1 - (x[1] - gy[0] > 0.24 || x[10] - gy[SL] > 0.3 ? late : 0)); // (nor does he end on his head)
    const most = FASTEST / s * STEP; let touch = false, fast = 0;
    for (let i = 0; i < P; i++) {
      const a = i * 3, high = x[a + 1] - gy[i] > 0.24, slow = high ? 1 - STEP * AIR : calm; let vx = (x[a] - o[a]) * slow, vy = (x[a + 1] - o[a + 1]) * slow, vz = (x[a + 2] - o[a + 2]) * slow; const v = Math.sqrt(vx * vx + vy * vy + vz * vz); if (v > most) { const k = most / v; vx *= k; vy *= k; vz *= k; }
      o[a] = x[a]; o[a + 1] = x[a + 1]; o[a + 2] = x[a + 2]; x[a] += vx; x[a + 1] += vy - G / s * STEP * STEP * (high ? 1 + late : 1); // (what still stands up in the end comes down)
      x[a + 2] += vz;
    }
    if (!N[DOWN] && N[T] > 0.1) flail();
    for (let n = 0; n < ROUNDS; n++) {
      joints(); for (let k = 0; k < TIES.length; k += 4) tie(k);
      for (let i = 0; i < P; i++) { const y = gy[i] + RADIUS[i]; if (x[i * 3 + 1] < y) x[i * 3 + 1] = y; }
    }
    if (world.boxes?.n) outOf(world.boxes);
    for (let i = 0; i < P; i++) { // the ground holds what lies on it, walls stop
      const a = i * 3, y = gy[i] + RADIUS[i];
      if (x[a + 1] <= y + 1e-4) {
        x[a + 1] = y; const vy = y - o[a + 1]; if (i < EL && !touch) touch = true;
        o[a + 1] = y + (vy < 0 ? vy * BOUNCE : 0); const vx = x[a] - o[a], vz = x[a + 2] - o[a + 2], v = Math.sqrt(vx * vx + vz * vz), drop = grip * (G / s * STEP * STEP * 2.2 + Math.max(0, -vy) * 0.5), k = v > drop ? drop / v : 1; o[a] += vx * k; o[a + 2] += vz * k;
      }
      if (b.walls && GIRTH[i] && Math.abs(x[a] - was[i * 2]) + Math.abs(x[a + 2] - was[i * 2 + 1]) > 0.004) { // (asked anew once it has moved)
        was[i * 2] = 1e9;
        const wx = ox + x[a] * s, wz = oz + x[a + 2] * s;
        if (ok[i] && !(world.free(wx, wz, GIRTH[i], b.y) && (ok[i] === 1 || world.rails(wx, wz) >= 0))) {
          const oxw = ox + o[a] * s, ozw = oz + o[a + 2] * s; // along it, or back
          if (world.free(wx, ozw, GIRTH[i], b.y) && (ok[i] === 1 || world.rails(wx, ozw) >= 0)) { x[a + 2] = o[a + 2]; } else if (world.free(oxw, wz, GIRTH[i], b.y) && (ok[i] === 1 || world.rails(oxw, wz) >= 0)) x[a] = o[a];
          else { const vx = x[a] - o[a], vz = x[a + 2] - o[a + 2]; x[a] = o[a]; x[a + 2] = o[a + 2]; o[a] += vx * 0.3; o[a + 2] += vz * 0.3; }
        } else if (!ok[i] && world.free(wx, wz, GIRTH[i], b.y)) ok[i] = world.rails(wx, wz) < 0 ? 1 : 2; else if (ok[i]) { was[i * 2] = x[a]; was[i * 2 + 1] = x[a + 2]; }
      }
      const vx = x[a] - o[a], vy = x[a + 1] - o[a + 1], vz = x[a + 2] - o[a + 2], v = vx * vx + vy * vy + vz * vz; if (v > fast) fast = v;
    }
    if (touch) N[DOWN] += STEP; N[REST] = touch && Math.sqrt(fast) * s < CALM * STEP ? N[REST] + STEP : 0;
  }

  // ---- from the points to the figure -------------------------------------------------------------------------------------------
  const local = (i, out) => { const c = Math.cos(b.h), n = Math.sin(b.h), dx = x[i * 3] - (b.x - ox) / s, dz = x[i * 3 + 2] - (b.z - oz) / s; return out.set(dx * c - dz * n, x[i * 3 + 1] - (b.y - oy) / s, dx * n + dz * c); };
  const basis = (out, r, u) => { _c.crossVectors(r, u).normalize(); _d.crossVectors(u, _c).normalize(); _b.copy(u).normalize(); _d.crossVectors(_b, _c); return out.setFromRotationMatrix(_m.makeBasis(_d, _b, _c)); };
  const set = (p, bone, world) => { const q = p.q[bone], up = RIG.PARENT[bone]; if (up < 0) q.copy(world); else q.copy(_q2.copy(RIG.turned[up]).invert()).multiply(world); RIG.turned[bone].copy(world); };
  const A = V(), B = V(), C = V(), D = V(), qw = Q();
  /** Two bones from joint i over j to k; k4: which limb; leg: their back is away from the bend. */
  function limb(p, bone, i, j, k, k4, leg, rx, dt) {
    local(i, A); local(j, B); local(k, C); _u.subVectors(C, A); const l2 = _u.lengthSq() || 1; _r.subVectors(B, A); _r.addScaledVector(_u, -_r.dot(_u) / l2); if (leg) _r.negate(); // from the straight line to the joint
    _back.crossVectors(_u, rx).normalize().multiplyScalar(0.05).add(_r); const K = backs[k4]; if (K.lengthSq() < 0.1) K.set(0, 0, 0); if (_back.lengthSq() > 1e-8) { _back.normalize(); K.addScaledVector(_back, K.lengthSq() ? 1 - Math.exp(-14 * dt) : 1); if (K.dot(_back) < -0.2) K.copy(_back); K.normalize(); }
    _d.subVectors(B, A).normalize(); RIG.basis(qw, _d, K); set(p, bone, qw);
    _d.subVectors(C, B).normalize(); RIG.basis(qw, _d, K); set(p, bone + 1, qw);
  }
  /** The foot or hand at the end of a limb: bent as little as it can be without going into the ground. */
  function end(p, bone, i, tx, ty, tz, base, least, most) {
    local(i, A); const g = gy[i] - (b.y - oy) / s + 0.012, up = RIG.turned[bone - 1]; let best = base, bd = 9;
    for (let k = 0; k <= 12; k++) { const a = least + (most - least) * k / 12; _q.setFromAxisAngle(_X, a).premultiply(up); _a.set(tx, ty, tz).applyQuaternion(_q); const sunk = Math.max(0, g - A.y - _a.y) * 40 + Math.abs(a - base); if (sunk < bd) { bd = sunk; best = a; } }
    _q.setFromAxisAngle(_X, best); return p.q[bone].slerp(_q, 0.35);
  }
  const R1 = V(), R2 = V();
  /** `p` as the points lie, seen from (b.x, b.y, b.z) facing b.h. */
  function draw(p, dt) {
    local(HL, A); local(HR, B); local(WA, C); R1.subVectors(B, A); _a.addVectors(A, B).multiplyScalar(0.5); _u.subVectors(C, _a); basis(qw, R1, _u); set(p, BONE.pelvis, qw); p.root.copy(_a).add(_b.set(0, 0.03, 0).applyQuaternion(qw));
    local(SL, A); local(SR, B); R2.subVectors(B, A); D.addVectors(A, B).multiplyScalar(0.5); _u.subVectors(D, C); basis(qw, R2, _u); set(p, BONE.chest, qw);
    local(HD, A); _u.subVectors(A, D); basis(qw, R2, _u); set(p, BONE.head, qw); R1.normalize(); R2.normalize();
    limb(p, BONE.uarmL, SL, EL, WL, 0, false, R2, dt); limb(p, BONE.uarmR, SR, ER, WR, 1, false, R2, dt); limb(p, BONE.thighL, HL, KL, AL, 2, true, R1, dt); limb(p, BONE.thighR, HR, KR, AR, 3, true, R1, dt);
    end(p, BONE.handL, WL, 0, -0.16, 0, 0.15, -0.9, 1.3); end(p, BONE.handR, WR, 0, -0.16, 0, 0.15, -0.9, 1.3); end(p, BONE.footL, AL, 0, -0.05, -0.17, -0.5, -1.5, 0.3); end(p, BONE.footR, AR, 0, -0.05, -0.17, -0.5, -1.5, 0.3);
    return p;
  }
  /** Where he is by the middle of his hips; the ground there. */
  function follow(world) { b.x = ox + (x[0] + x[3]) / 2 * s; b.z = oz + (x[2] + x[5]) / 2 * s; b.y = world.ground(b.x, b.z, b.y); }

  /** The pose he rests in, with hands and feet as flat as they get. */
  function lay() { draw(rest, 1); for (const e of [BONE.handL, BONE.handR, BONE.footL, BONE.footR]) for (let k = 0; k < 12; k++) end(rest, e, e === BONE.handL ? WL : e === BONE.handR ? WR : e === BONE.footL ? AL : AR, 0, e < BONE.thighL ? -0.16 : -0.05, e < BONE.thighL ? 0 : -0.17, e < BONE.thighL ? 0.15 : -0.5, e < BONE.thighL ? -0.9 : -1.5, e < BONE.thighL ? 1.3 : 0.3); }
  /** Knees, feet, hands and head that lie too deep, a little higher; true: something was. */
  function raise() {
    let any = false; RIG.pose(rest);
    for (let i = 5; i < TOUCH.length; i++) {
      if (i === 6 || i === 7) continue; const t = TOUCH[i], bone = t[0]; _a.set(t[1], t[2], t[3]).applyQuaternion(RIG.turned[bone]); const d = -(RIG.at[bone].y + _a.y - t[4]) - 0.012 + (gy[HL] - (b.y - oy) / s); if (d <= 0) continue;
      const p = i === 5 ? HD : i < 12 ? (i & 1 ? WR : WL) : i < 14 ? KL + i - 12 : i < 17 ? AL : AR; x[p * 3 + 1] += Math.min(d, 0.08); any = true;
    }
    return any;
  }

  /** He lies: which way round he gets up, and where he will stand. */
  /** Point j, held up in the air by nothing, swings down about joint i onto the ground; h: the joint before i, whose limb it goes on from when it had folded back. */
  function sink(h, i, j) {
    const a = i * 3, c = j * 3, y = gy[j] + RADIUS[j]; if (x[c + 1] < y + 0.09) return;
    const dx = x[c] - x[a], dy = x[c + 1] - x[a + 1], dz = x[c + 2] - x[a + 2], l2 = dx * dx + dy * dy + dz * dz, hx = x[a] - x[h * 3], hz = x[a + 2] - x[h * 3 + 2], hl = Math.sqrt(hx * hx + hz * hz) || 1, m = Math.sqrt(dx * dx + dz * dz); let ux = dx, uz = dz;
    if (dx * hx + dz * hz < 0.3 * m * hl || m < 0.05) { ux = hx; uz = hz; } const u = Math.sqrt(ux * ux + uz * uz); if (u < 1e-3) return;
    const ny = Math.max(y, x[a + 1] - Math.sqrt(l2) * 0.98), k = Math.sqrt(Math.max(0, l2 - (ny - x[a + 1]) ** 2)) / u; x[c] = x[a] + ux * k; x[c + 1] = ny; x[c + 2] = x[a + 2] + uz * k;
  }
  function settle(world) {
    soft = 0.18; if (how.lie > 0.4) for (let k = 0; k < 2; k++) { if (x[(AL + k) * 3 + 1] - gy[AL + k] < 0.2) continue; soft = 0.38; if (x[(AL + k) * 3 + 1] > x[(KL + k) * 3 + 1]) sink(SL + k, HL + k, KL + k); sink(HL + k, KL + k, AL + k); } // no foot stays in the air
    for (let k = 0; k < 2; k++) { // a knee that lies the wrong way: to the other side of the line from hip to ankle
      const a = (HL + k) * 3, c = (KL + k) * 3, e = (AL + k) * 3; _a.set(x[3] - x[0], x[4] - x[1], x[5] - x[2]); _b.set(x[c] - x[a], x[c + 1] - x[a + 1], x[c + 2] - x[a + 2]); _c.set(x[e] - x[c], x[e + 1] - x[c + 1], x[e + 2] - x[c + 2]);
      if (_d.crossVectors(_b, _c).dot(_a) <= 0.004) continue; _c.set(x[e] - x[a], x[e + 1] - x[a + 1], x[e + 2] - x[a + 2]); _b.addScaledVector(_c, -_b.dot(_c) / (_c.lengthSq() || 1));
      x[c] -= 2 * _b.x; x[c + 1] = Math.max(gy[KL + k] + RADIUS[KL], x[c + 1] - 2 * _b.y); x[c + 2] -= 2 * _b.z; backs[2 + k].set(0, 0, 0);
    }
    follow(world); draw(rest, 1); _u.set(0, 1, 0).applyQuaternion(RIG.turned[BONE.chest]); _r.set(0, 0, -1).applyQuaternion(RIG.turned[BONE.chest]); b.front = _r.y < -0.15;
    let hx = _u.x, hz = _u.z; if (!b.front) { hx = -hx; hz = -hz; } // from the belly over the head, from the back over the feet
    if (hx * hx + hz * hz < 0.05) { _u.set(0, 0, -1).applyQuaternion(RIG.turned[BONE.pelvis]); hx = _u.x; hz = _u.z; }
    b.h = wrap(b.h + Math.atan2(-hx, -hz)); N[LOW] = -9; for (let n = 0; n < 8; n++) { lay(); const low = lowest(rest); if (low > N[LOW]) { N[LOW] = low; best.copy(rest); } if (!raise()) break; } rest.copy(best); // (a hand that is lifted may turn over: the best of them)
    x0 = b.x; z0 = b.z; y0 = b.y;
    const go = (b.front ? RISE_FRONT : RISE_BACK) * s, ex = x0 + Math.sin(b.h) * go, ez = z0 + Math.cos(b.h) * go, good = (px, pz) => world.free(px, pz, 0.26, y0) && world.rails(px, pz) >= 0.1 && !inBox(world.boxes, px, pz) && Math.abs(world.ground(px, pz, y0) - y0) < 0.45;
    endX = ex; endZ = ez; let found = good(ex, ez); if (!found) { found = good(x0, z0); if (found) { endX = x0; endZ = z0; } for (let r = 0.3; r < 3 && !found; r += 0.3) for (let k = 0; k < 12 && !found; k++) { const px = x0 + Math.cos(k * 0.5236) * r, pz = z0 + Math.sin(k * 0.5236) * r; if (good(px, pz)) { found = true; endX = px; endZ = pz; } } }
    // nothing free so near, and he lies between the rails: up where he is, and then some quick steps off them
    upX = endX; upZ = endZ; if (!found && world.rails(ex, ez) < 0.1) for (let r = 3; r <= how.off && !found; r += 0.4) for (let k = 0; k < 16 && !found; k++) {
      const c = Math.cos(k * 0.3927), n = Math.sin(k * 0.3927), px = ex + c * r, pz = ez + n * r; if (!good(px, pz)) continue;
      found = true; for (let d = 0.4; d < r && found; d += 0.4) found = world.free(ex + c * d, ez + n * d, 0.24, y0) && Math.abs(world.ground(ex + c * d, ez + n * d, y0) - y0) < 0.4; if (found) { endX = px; endZ = pz; }
    }
    endY = world.ground(upX, upZ, y0);
  }
  function inBox(B, px, pz) { if (B) for (let k = 0; k < B.n; k++) { const dx = px - B.x[k], dz = pz - B.z[k], n = Math.sin(B.h[k]), c = Math.cos(B.h[k]); if (Math.abs(dx * n + dz * c) < B.hl[k] + 0.25 && Math.abs(dx * c - dz * n) < B.hw[k] + 0.25) return true; } return false; }

  /** Lying: over from the last of the fall into the pose he rests in, which is seen from another heading. */
  let hWas = 0, spun = 0, soft = 0.18;
  function lie() {
    const k = smooth(N[T], 0, Math.min(how.lie, soft)); if (k >= 1) { pose.copy(rest); return; }
    _q.setFromAxisAngle(_b.set(0, 1, 0), -spun); way.copy(from); way.q[0].premultiply(_q); way.root.applyQuaternion(_q); blendPose(pose, way, rest, k);
  }
  function rise(u) {
    const first = b.front ? FOURS : SITS, second = b.front ? KNEELS : SQUATS, go = b.front ? RISE_FRONT : RISE_BACK;
    blendPose(pose, rest, first, smooth(u, 0, 0.42)); blendPose(pose, pose, second, smooth(u, 0.3, 0.72));
    over.copy(STANDS); over.root.z += go; blendPose(pose, pose, over, smooth(u, 0.58, 1));
    pose.root.y += N[LOW] * (1 - smooth(u, 0, 0.5)) - lowest(pose);
    // to where he will stand; the body's own way forward is part of the poses
    const e = smooth(u, 0.2, 1); pose.root.z -= go * e; b.x = x0 + (upX - x0) * e; b.z = z0 + (upZ - z0) * e; b.y = y0 + (endY - y0) * smooth(u, 0.4, 0.9);
  }
  /** He brushes his trousers off, or shakes his head and holds it. */
  function shake(u, t) {
    pose.copy(STANDS); const w = smooth(u, 0, 0.25) * (1 - smooth(u, 0.75, 1)); if (w <= 0) return; over.copy(STANDS);
    if (how.seed < 0.6) {
      turn(over.q[BONE.pelvis], -0.22, 0, 0); turn(over.q[BONE.chest], -0.3, 0.12 * Math.sin(t * 9), 0); turn(over.q[BONE.head], -0.25, 0, 0); over.root.y -= 0.02; over.root.z += 0.05;
      for (let i = -1; i < 2; i += 2) { const k = Math.max(0, Math.sin(t * 11 + (i > 0 ? Math.PI : 0))); RIG.leg(over, i, _a.set(0.1 * i, RIG.ANKLE_H, 0.01 * i), _b.set(0.08 * i, 0, -1), _q.identity()); RIG.arm(over, i, _a.set((0.17 + 0.05 * k) * i, 0.94 - 0.22 * k, -0.17 - 0.05 * k), _b.set(i, 0, 0.6)); }
    } else {
      turn(over.q[BONE.head], -0.12, 0.55 * Math.sin(t * 13) * (1 - smooth(u, 0.5, 0.85)), 0.06); turn(over.q[BONE.chest], -0.06, 0, 0);
      RIG.arm(over, 1, _a.set(0.15, 1.62, -0.1), _b.set(1, -0.5, -0.2));
    }
    blendPose(pose, pose, over, w);
  }
  /** Only a stagger: some steps the way he was pushed, the arms going round. dx, dz: m; for t seconds. */
  function reel(p, px, py, pz, h, scale, dx, dz, t, seed = 0.5) { begin(p, px, py, pz, h, scale, { up: t, seed }); b.phase = REELS; b.reelX = dx; b.reelZ = dz; x0 = px; z0 = pz; y0 = py; }
  const gait = { ...WALK, stride: 1.05, hipH: 0.92, footX: 0.12, lift: 0.09, lean: 0 };
  function reeling(u, dt, world) {
    const was = N[WAY], k = 1 - (1 - u) ** 2, d = Math.hypot(b.reelX, b.reelZ), nx = b.x + b.reelX * (k - was), nz = b.z + b.reelZ * (k - was); N[WAY] = k;
    if (world.free(nx, nz, 0.24, b.y) && world.rails(nx, nz) >= Math.min(0.1, world.rails(b.x, b.z)) && Math.abs(world.ground(nx, nz, b.y) - b.y) < 0.4) { b.x = nx; b.z = nz; }
    b.y += (world.ground(b.x, b.z, b.y) - b.y) * (1 - Math.exp(-14 * dt));
    const c = Math.cos(b.h), n = Math.sin(b.h), fx = (b.reelX * c - b.reelZ * n) / (d || 1), fz = (b.reelX * n + b.reelZ * c) / (d || 1), w = (1 - u) * smooth(u, 0, 0.12), t = N[T];
    poseGait(way, (((how.seed + (fz < 0.3 ? 1 : -1) * k * Math.max(0.9, d) / gait.stride) % 1) + 1) % 1, gait); blendPose(way, way, STANDS, smooth(u, 0.6, 1));
    turn(way.q[BONE.pelvis], fz * 0.3 * w, 0, -fx * 0.25 * w); turn(way.q[BONE.chest], fz * 0.35 * w + 0.12 * w * Math.sin(t * 9), 0.2 * w * Math.sin(t * 7), -fx * 0.3 * w); turn(way.q[BONE.head], -fz * 0.3 * w, 0, fx * 0.2 * w);
    over.copy(way); for (let i = -1; i < 2; i += 2) { const a = t * 13 * i + how.seed * 6; RIG.arm(over, i, _a.set(0.5 * i, 1.34 + 0.24 * Math.sin(a), -0.05 + 0.24 * Math.cos(a)), _b.set(0.2 * i, -1, 0.5)); }
    for (let e = BONE.uarmL; e <= BONE.handR; e++) way.q[e].slerp(over.q[e], Math.min(1, w * 1.5));
    way.root.y -= lowest(way); pose.copy(way);
  }

  function step(dt, world) {
    if (!b.phase) return false; N[ALL] += dt; N[T] += dt * (N[HURRY] && b.phase > FALLS ? 1.9 : 1);
    if (b.phase === FALLS) {
      look(world, false); N[LEFT] = Math.min(N[LEFT] + dt, 0.1); while (N[LEFT] >= STEP) { N[LEFT] -= STEP; physics(world); }
      follow(world); draw(pose, dt); if (N[T] < IN) { const k = smooth(N[T], 0, IN); for (let i = 0; i < pose.q.length; i++) { over.q[i].copy(pose.q[i]); pose.q[i].slerpQuaternions(from.q[i], over.q[i], k); } }
      if (N[REST] > STILL || (N[T] > how.longest && N[DOWN] > 0.25 && (x[1] - gy[0] < 0.2 || N[T] > how.longest * 1.35)) || N[T] > how.longest * 1.7 || (N[T] > how.within - 0.65 && N[DOWN] > 0.05)) { from.copy(pose); hWas = b.h; settle(world); spun = wrap(b.h - hWas); b.phase = LIES; N[T] = 0; how.up = Math.max(0.45, Math.min(how.up, how.within - N[ALL] - how.lie)); lie(); }
    } else if (b.phase === LIES) { lie(); if (N[T] >= how.lie || N[HURRY]) { b.phase = RISES; N[T] = 0; rise(0); } }
    else if (b.phase === RISES) {
      const u = Math.min(1, N[T] / how.up); rise(u);
      if (u >= 1) {
        b.x = upX; b.z = upZ; b.y = endY; pose.copy(STANDS); pose.root.y -= lowest(pose); N[T] = 0; b.phase = how.after > 0 ? SHAKES : 0;
        if (upX !== endX || upZ !== endZ) { from.copy(pose); b.reelX = endX - upX; b.reelZ = endZ - upZ; how.up = Math.hypot(b.reelX, b.reelZ) / HURRIES; N[WAY] = 0; b.phase = REELS; }
      }
    } else if (b.phase === SHAKES) { const u = Math.min(1, N[T] / how.after); shake(u, N[T]); pose.root.y -= lowest(pose); if (u >= 1) b.phase = 0; }
    else if (b.phase === REELS) { const u = Math.min(1, N[T] / how.up); reeling(u, dt, world); if (N[T] < IN) blendPose(pose, from, pose, smooth(N[T], 0, IN)); if (u >= 1) b.phase = 0; }
    b.out = b.phase ? 0 : OUT; return b.phase > 0;
  }
  return b;
}
