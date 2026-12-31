// Many people in very few draw calls.
//
// One InstancedBufferGeometry per level of detail (near: the player's own body, within a few metres
// only; middle: about a seventh of the triangles; distant, beyond `farDistance`: 284), each holding
// only the parts that somebody drawn has on (dress(), wear() in src/character.js), one
// blob-shadow InstancedMesh: four draw calls for any number of people (cyclists' riders can share
// them: createCyclists({ crowd })). Each person is one 36-float record (position, heading,
// animation and the second look mask, lean, look mask, build, who it is, 16 colours) in an interleaved
// instance buffer; the vertex shader (src/character.js)
// skins the body from a baked animation texture: every clip of CLIPS sampled at a few dozen
// frames, 15 bones x 3 rows of an affine matrix per frame, half floats, linearly filtered so
// that frames interpolate for free. Two clips are blended per person (stride blend inside a
// gait, or the cross-fade from one pose to the next).
//
// The caller (src/people.js) owns behaviour: where each person is, which way they face, how
// fast they move and what they are doing. This file turns that into animation: walk and run
// phases advance from speed so the feet stay planted, idle loops advance with time, pose
// changes cross-fade, and people lean into turns and speed changes. update() culls against the
// frustum, picks the level of detail by distance and packs the visible people into the three
// instance buffers. No allocation per frame.

import { atOnce } from './baked.js';
import { lean } from './lean.js';
import * as THREE from 'three';
import {
  CLIPS, CLIP, SKIN_ROWS, INSTANCE_FLOATS, RIDE, Pose, writeSkinRows, poseFromRows, compileLook, personGeometry,
  createPersonMaterials, createPersonInstanceGeometry, blobMaterial, BLOB_SHADOW_Y, randomLook, PART, PART2, steerCode, lightCode,
} from './character.js';

import { POSE, SIT_TIME, seated, swims, ease } from './poses.js';
export { POSE };
const POSE_NAMES = Object.keys(POSE);
/** The loop of each idle pose, and how he gets into it from standing; by pose number. */
const HANGING = PART2.hemAny | PART2.coatFar;
const LOOP = POSE_NAMES.map((n) => CLIP[n] ?? CLIP.stand), DOWN = POSE_NAMES.map((n, p) => CLIP[`${n}Down`] ?? (seated(p) ? CLIP.sitDown : -1));

const BLEND_TIME = 0.3;          // s, cross-fade between poses
const SEAT = 0.45, LOW = POSE_NAMES.map((n) => /^sit(?!Step)/.test(n)); // m; poses on a seat of that height
const STOP_SPEED = 0.12;         // m/s: a walker slower than this stands
const RUN_FROM = 2.4;            // m/s: a 'walk' faster than this runs (hysteresis 0.2)
const WALK_STRIDES = [0.95, 1.6];   // the two baked walk clips (metres per cycle, reference size)
const RUN_STRIDES = [2.1, 3.4];
const LEAN_RATE = 6;
const CLOSE_MOST = 45_000;        // triangles: of all detailed bodies together
const SHADOW_DISTANCE = 90;      // m: no blob shadow beyond this
const CONTACT = { opacity: 0.7, side: 0.28, front: 0.36, stride: 0.22, tyre: 0.18, distance: 45 }; // the blob while the sun casts shadows too (the map's texels are wider than a leg): small and soft, and as long as the step, so that it lies under both shoes, or both tyres
const CAST_DISTANCE = 120;       // m: nor one from the sun (a person is 14 pixels tall there, the shadow a line; it is the same body once more)

// ---- the animation texture -------------------------------------------------------------------
let _anim = null;
/** Bake every clip once: { texture, rows, start[clip], frames[clip] }. */
export const animationTexture = () => _anim ?? atOnce(animationSteps());
/** The same ahead of its first use, for inSteps() (src/baked.js). */
export function* animationSteps() {
  if (_anim) return _anim;
  const start = [], frames = [];
  let rows = 0;
  for (const c of CLIPS) { start.push(rows); frames.push(c.frames); rows += c.frames + 1; }
  const live = rows; rows += LIVE; // the last rows are for bodies that move by themselves: setLive()
  const f32 = new Float32Array(rows * SKIN_ROWS * 4);
  const pose = new Pose();
  for (const [ci, c] of CLIPS.entries()) {
    for (let f = 0; f <= c.frames; f++) {
      if (!(f & 3)) yield;
      pose.reset();
      c.pose(pose, c.once ? f / c.frames : (f % c.frames) / c.frames);
      writeSkinRows(pose, f32, (start[ci] + f) * SKIN_ROWS * 4);
    }
  }
  const half = new Uint16Array(f32.length);
  for (let i = 0; i < f32.length; i++) { if (!(i & 8191)) yield; half[i] = THREE.DataUtils.toHalfFloat(f32[i]); }
  const texture = new THREE.DataTexture(half, SKIN_ROWS, rows, THREE.RGBAFormat, THREE.HalfFloatType);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  texture.wrapS = texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.needsUpdate = true;
  texture.name = 'crowd-animation';
  _anim = { texture, rows, start, frames, f32, live, half, there: false };
  texture.onUpdate = () => { _anim.there = true; };
  return _anim;
}
/** Bodies that move by themselves at once (src/falls.js), in all crowds together. */
export const LIVE = 8;
const rowOf = Array.from({ length: LIVE }, () => ({ start: 0, count: SKIN_ROWS * 4 }));
/** The pose of live body k (0 .. LIVE - 1), for this picture. Only its row is sent. */
export function setLive(k, pose) {
  const A = animationTexture(), o = (A.live + k) * SKIN_ROWS * 4; writeSkinRows(pose, A.f32, o);
  for (let i = o; i < o + SKIN_ROWS * 4; i++) A.half[i] = THREE.DataUtils.toHalfFloat(A.f32[i]);
  const R = A.texture.updateRanges, r = rowOf[k]; r.start = o; r.count = SKIN_ROWS * 4; if (A.there && !R.includes(r)) R.push(r); // (not sent at all yet: the whole of it goes)
  A.texture.needsUpdate = true;
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const wrapAngle = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const hash = (i, k) => { let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(k + 1, 0xc2b2ae35); x ^= x >>> 15; x = Math.imul(x, 0x27d4eb2d); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

let _sharedMaterials = null;
function sharedMaterials() {
  if (!_sharedMaterials) _sharedMaterials = createPersonMaterials({ texture: animationTexture().texture });
  return _sharedMaterials;
}

// What a person in these poses cannot be carrying (the hands are busy or the body is seated).
const PACKS = PART.backpack, PACKS2 = PART2.daypack | PART2.rolltop | PART2.straps | PART2.packAny; // (off for who leans back: it is under the seat, or a cushion)
const OFF = POSE_NAMES.map((n) => (/^(sit(?!Step|Forward).*|lie)$/.test(n) ? PACKS : 0) | (/^(sit(?!Step)|work|cross|stretched|knees|lie|arms)/.test(n) ? PART.cup | PART.tote : 0)), OFF2 = POSE_NAMES.map((n, p) => (seated(p) ? PART2.suitcase | PART2.book : 0) | (/^(phone|call|talk|arms|work)$/.test(n) ? PART2.book : 0) | (OFF[p] ? PACKS2 : 0));
const HANDS = PART.cup | PART.phone | PART.tote, HANDS2 = PART2.suitcase | PART2.book | PART2.mug; // what one drops
const HOLDS = POSE_NAMES.map((n) => (/^(phone|sitPhone|call)$/.test(n) ? PART.phone : 0)), HOLDS2 = POSE_NAMES.map((n) => (n === 'sitDrink' ? PART2.mug : 0)); // a phone in the left hand, a cup in the right one

/**
 * @param {{ capacity?: number, lodDistance?: number, farDistance?: number, maxDistance?: number,
 *           castShadow?: boolean, receiveShadow?: boolean, blobShadows?: boolean, riders?: boolean,
 *           camera?: THREE.Camera, room?: object }} options
 *   lodDistance: people nearer than this (m) get the detailed body; farDistance: people beyond
 *   this get the distant one (Infinity: never).
 *   riders: a crowd of cyclists only (bigger culling sphere). Whoever is in the 'ride' pose gets
 *   a blob shadow stretched along the bicycle and leans like a bicycle, in any crowd.
 *   room: { uDay, uEve, uAlw }: people inside a building, each in the light of his place (setLight).
 */
export function createCrowd({ capacity = 256, lodDistance = 15, farDistance = 40, maxDistance = 450, castShadow = false, receiveShadow = true, blobShadows = true, riders = false, camera = null, groundY = null, room = null } = {}) {
  const anim = animationTexture();
  const { material, depth, uniforms } = room ? createPersonMaterials({ texture: anim.texture, room }) : sharedMaterials();
  const near = createPersonInstanceGeometry(personGeometry(0), capacity, personGeometry(1)); // each throws its shadow with the next coarser body
  const far = createPersonInstanceGeometry(personGeometry(1), capacity, personGeometry(2));
  const dist = createPersonInstanceGeometry(personGeometry(2), capacity, personGeometry(3));
  near.level = 0; far.level = 1; dist.level = 2;
  const worn = new Int32Array(6); let wornIn = 0; // what those who are drawn have on, by level of detail
  /** The parts that nobody drawn wears leave the index: at once when one is missing, now and then when one is too many. */
  const dress = (g, often) => { const a = worn[g.level * 2], b = worn[g.level * 2 + 1]; if (often || !g.wears(a, b)) g.wear(a, b); };
  const fine = new Float32Array(capacity).fill(1); // setDetail()
  const lit = room ? new Float32Array(capacity * 3) : null; // the light where each person is, from above and from below packed into one number (lightCode)
  if (room) for (const g of [near, far, dist]) {
    g.lit = new THREE.InstancedInterleavedBuffer(new Float32Array(capacity * 3), 3, 1).setUsage(THREE.DynamicDrawUsage);
    g.geometry.setAttribute('iLit', new THREE.InterleavedBufferAttribute(g.lit, 3, 0));
  }
  const nearMesh = new THREE.Mesh(near.geometry, material);
  const farMesh = new THREE.Mesh(far.geometry, material);
  const distMesh = new THREE.Mesh(dist.geometry, material);
  for (const m of [nearMesh, farMesh, distMesh]) {
    m.frustumCulled = false;
    m.castShadow = castShadow; m.receiveShadow = receiveShadow;
    m.customDepthMaterial = depth;
  }
  near.castWith(nearMesh); far.castWith(farMesh); dist.castWith(distMesh, () => nCast);
  nearMesh.name = 'crowd-near'; farMesh.name = 'crowd-far'; distMesh.name = 'crowd-distant';
  const object = new THREE.Group();
  object.name = riders ? 'riders' : 'crowd';
  object.add(nearMesh, farMesh, distMesh);

  let shadowMesh = null, contact = false;
  if (blobShadows) {
    shadowMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), blobMaterial(riders ? 0.5 : 0.55), capacity);
    shadowMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    shadowMesh.frustumCulled = false;
    shadowMesh.count = 0;
    shadowMesh.renderOrder = -1;
    shadowMesh.name = 'crowd-shadows';
    object.add(shadowMesh);
  }

  function setSunShadows(on) {
    if (!shadowMesh || on === contact) return;
    contact = on; shadowMesh.material.opacity = on ? CONTACT.opacity : riders ? 0.5 : 0.55;
  }
  setSunShadows(castShadow);

  // ---- per person state ----
  const N = capacity;
  const px = new Float32Array(N), py = new Float32Array(N), pz = new Float32Array(N), hd = new Float32Array(N);
  const speed = new Float32Array(N), lastHd = new Float32Array(N), lastSpeed = new Float32Array(N);
  const want = new Uint8Array(N), eff = new Uint8Array(N), prev = new Uint8Array(N);
  const blend = new Float32Array(N).fill(1);
  let tight = 1, closeUp = lodDistance, middle = farDistance, glass = false, reach = maxDistance;
  const gait = new Float32Array(N), idleT = new Float32Array(N), ride = new Float32Array(N);
  const roll = new Float32Array(N), pitch = new Float32Array(N), steer = new Float32Array(N);
  const lieX = new Float32Array(N).fill(NaN), lieZ = new Float32Array(N), lieRoll = new Float32Array(N), liePitch = new Float32Array(N); // on a sloping lawn: where worked out, and how the ground tilts
  const visible = new Uint8Array(N).fill(1), fresh = new Uint8Array(N).fill(1);
  const runGait = new Uint8Array(N);
  const live = new Int8Array(N).fill(-1), liveW = new Float32Array(N), lastA = new Float32Array(N), lastB = new Float32Array(N), lastW = new Float32Array(N); // whose body moves by itself: which, how much of it; what was drawn last
  const seat = new Int8Array(N).fill(-1), sat = new Float32Array(N); // the seated pose he is in, on the way to or from; how far (s of SIT_TIME, 0..1)
  const LOOK = 27; // mask, inflate, build x4, colours x16, his four (fourMore), mask2
  const looks = new Float32Array(N * LOOK);
  const lookObj = new Array(N).fill(null);
  for (let i = 0; i < N; i++) {
    gait[i] = hash(i, 1); idleT[i] = hash(i, 2) * 24; ride[i] = hash(i, 3);
    want[i] = eff[i] = prev[i] = riders ? POSE.ride : POSE.walk;
    setLookData(i, compileLook(randomLook(i * 7919 + 17)));
  }
  let count = 0, gapFrom = 0, gapTo = 0;
  const animOut = new Float32Array(5);

  function setLookData(i, c) {
    const o = i * LOOK;
    looks[o] = c.mask; looks[o + 1] = c.inflate;
    for (let k = 0; k < 4; k++) looks[o + 2 + k] = c.build[k];
    for (let k = 0; k < 16; k++) looks[o + 6 + k] = c.colors[k];
    for (let k = 0; k < 4; k++) looks[o + 22 + k] = c.more[k];
    looks[o + 26] = c.mask2 ?? 0;
  }

  /** Texture v of clip `ci` at `phase`. */
  const vOf = (ci, phase) => (anim.start[ci] + (CLIPS[ci].once ? phase : phase - Math.floor(phase)) * anim.frames[ci] + 0.5) / anim.rows;
  /** The loop of pose p for person i: half of them stand and wait on the other leg. */
  const loopOf = (p, i) => (looks[i * LOOK + 22] < 0.5 ? LOOP[p] : LOOP[p] === CLIP.stand ? CLIP.standB : LOOP[p] === CLIP.wait ? CLIP.waitB : LOOP[p]);
  const idlePhase = (ci, i) => idleT[i] / CLIPS[ci].duration;

  /** The one clip that best stands for pose p of person i, and its phase (into animOut[0..1]). */
  function dominant(p, i, out, o) {
    switch (p) {
      case POSE.walk: { const w = strideWeight(i, false); out[o] = w < 0.5 ? CLIP.walkShort : CLIP.walkLong; out[o + 1] = gait[i]; break; }
      case POSE.run: { const w = strideWeight(i, true); out[o] = w < 0.5 ? CLIP.runShort : CLIP.runLong; out[o + 1] = gait[i]; break; }
      case POSE.ride: out[o] = CLIP.ride; out[o + 1] = ride[i]; break;
      default: out[o] = loopOf(p, i); out[o + 1] = idlePhase(out[o], i);
    }
  }
  /** 0..1 between the short and the long baked stride for person i at its speed. */
  function strideWeight(i, run) {
    const v = Math.abs(speed[i]), h = looks[i * LOOK + 2];
    const [s0, s1] = run ? RUN_STRIDES : WALK_STRIDES;
    const natural = run ? 1.2 + 0.05 * v : 0.74 + 0.2 * v;
    return clamp((v / (natural * h) - s0) / (s1 - s0), 0, 1);
  }
  function cadence(i, run) {
    const [s0, s1] = run ? RUN_STRIDES : WALK_STRIDES;
    const stride = s0 + (s1 - s0) * strideWeight(i, run);
    return speed[i] / (stride * looks[i * LOOK + 2]);
  }

  function effectivePose(i) {
    const w = want[i];
    if ((w === POSE.cross || w === POSE.knees) && looks[i * LOOK + 26] & HANGING) return POSE.stretched; // (in a skirt or a long coat)
    if (w !== POSE.walk && w !== POSE.run) return w;
    const v = Math.abs(speed[i]); // (below zero: backwards)
    if (v < STOP_SPEED) return POSE.stand;
    if (w === POSE.run) return v > 1.2 ? POSE.run : POSE.walk;
    const run = eff[i] === POSE.run ? v > RUN_FROM - 0.2 : v > RUN_FROM;
    return run ? POSE.run : POSE.walk;
  }

  /** How the ground under person i tilts, ahead and to the right (0.6 m each way). */
  function layDown(i) {
    const x = px[i], z = pz[i], s = Math.sin(hd[i]) * 0.6, c = Math.cos(hd[i]) * 0.6;
    lieX[i] = x; lieZ[i] = z;
    liePitch[i] = clamp(Math.atan((groundY(x - s, z - c) - groundY(x + s, z + c)) / 1.2), -0.4, 0.4);
    lieRoll[i] = clamp(Math.atan((groundY(x + c, z - s) - groundY(x - c, z + s)) / 1.2), -0.4, 0.4);
  }

  const sphere = new THREE.Sphere();
  const upload = (g, n) => {
    if (!n) return;
    g.buffer.clearUpdateRanges(); g.buffer.addUpdateRange(0, n * INSTANCE_FLOATS); g.buffer.needsUpdate = true;
    if (g.lit) { g.lit.clearUpdateRanges(); g.lit.addUpdateRange(0, n * 3); g.lit.needsUpdate = true; }
  };
  const camPos = new THREE.Vector3();
  let nNear = 0, nFar = 0, nDist = 0, nCast = 0, nShadow = 0, lastMs = 0; // nCast: the first of the distant ones, those near enough to throw a shadow

  function writeRecord(g, slot, i) {
    const dst = g.data; if (lit) for (let k = 0; k < 3; k++) g.lit.array[slot * 3 + k] = lit[i * 3 + k];
    const o = slot * INSTANCE_FLOATS, l = i * LOOK;
    const e = eff[i]; let m2 = (looks[l + 26] & ~OFF2[e]) | HOLDS2[e], m1 = (looks[l] & ~OFF[e]) | HOLDS[e]; const sits = seat[i] >= 0 && LOW[seat[i]] ? SEAT * (1 - looks[l + 2]) * 0.6 * ease(sat[i]) : 0; // a seat is as high for a small one
    dst[o] = px[i]; dst[o + 1] = py[i] + sits; dst[o + 2] = pz[i]; dst[o + 3] = hd[i];
    dst[o + 4] = animOut[2]; dst[o + 5] = animOut[3]; dst[o + 6] = animOut[4] + (e === POSE.ride ? steerCode(steer[i]) : 0);
    if (live[i] >= 0) { m1 &= ~HANDS; m2 &= ~HANDS2; } // (he has let go of it)
    dst[o + 7] = m2;
    dst[o + 8] = roll[i]; dst[o + 9] = pitch[i]; dst[o + 10] = m1; worn[g.level * 2] |= m1; worn[g.level * 2 + 1] |= m2; dst[o + 11] = looks[l + 1];
    for (let k = 0; k < 24; k++) dst[o + 12 + k] = looks[l + 2 + k];
  }

  /**
   * Advance animation, cull, choose detail and upload.
   * @param {number} dt seconds
   * @param {{ camera?: THREE.Camera, frustum?: THREE.Frustum }} [view] e.g. the shared ctx
   */
  function update(dt, view = null) {
    const t0 = performance.now();
    dt = Math.min(Math.max(dt, 0), 0.1);
    const cam = view?.camera ?? camera;
    const frustum = view?.frustum ?? null;
    uniforms.uTime.value = (uniforms.uTime.value + dt) % 3600; // (when they blink)
    if (cam) cam.getWorldPosition(camPos);
    const dd = dist.data;
    const sm = shadowMesh?.instanceMatrix.array;
    nNear = nFar = nDist = nCast = nShadow = 0; worn.fill(0);
    const kLean = 1 - Math.exp(-LEAN_RATE * dt);
    for (let i = 0; i < count; i++) {
      if (i >= gapFrom && i < gapTo) { i = gapTo - 1; continue; }
      if (!visible[i]) continue;
      const h = looks[i * LOOK + 2];
      // ---- animation state ----
      const p = effectivePose(i), was = fresh[i];
      if (fresh[i]) { eff[i] = prev[i] = p; blend[i] = 1; lastHd[i] = hd[i]; lastSpeed[i] = speed[i]; fresh[i] = 0; }
      else if (p !== eff[i]) { prev[i] = eff[i]; eff[i] = p; blend[i] = 0; }
      if (blend[i] < 1) blend[i] = Math.min(1, blend[i] + dt / BLEND_TIME);
      const e = eff[i], pr = blend[i] < 1 ? prev[i] : e, down = seated(e);
      if (was) { seat[i] = down ? e : -1; sat[i] = down ? 1 : 0; } else if (down) { if (seat[i] !== e && sat[i] <= 0) idleT[i] = -SIT_TIME; seat[i] = e; if (sat[i] < 1) sat[i] = Math.min(1, sat[i] + dt / SIT_TIME); } // (the loop starts as he has sat down)
      else if (seat[i] >= 0 && (sat[i] -= dt / SIT_TIME) <= 0) { sat[i] = 0; seat[i] = -1; }
      const gaitOn = e === POSE.walk || e === POSE.run || pr === POSE.walk || pr === POSE.run;
      if (gaitOn && Math.abs(speed[i]) > 1e-3) gait[i] = (gait[i] + cadence(i, e === POSE.run || (e !== POSE.walk && pr === POSE.run)) * dt) % 1;
      idleT[i] += dt;
      if (e === POSE.ride || pr === POSE.ride) ride[i] = (ride[i] + speed[i] / (RIDE.metresPerCrank * h) * dt) % 1;

      // lean into turns and speed changes
      const turn = dt > 0 ? wrapAngle(hd[i] - lastHd[i]) / dt : 0;
      const accel = dt > 0 ? (speed[i] - lastSpeed[i]) / dt : 0;
      lastHd[i] = hd[i]; lastSpeed[i] = speed[i];
      const lat = turn * speed[i];
      const rollT = e === POSE.ride ? clamp(Math.atan(lat / 9.81), -0.45, 0.45) : clamp(lat * 0.02, -0.14, 0.14);
      const lawn = groundY !== null && e >= POSE.cross && e <= POSE.lie; // on the grass he lies as the ground lies
      if (lawn && (lieX[i] !== px[i] || lieZ[i] !== pz[i])) layDown(i);
      if (was && lawn) { roll[i] = lieRoll[i]; pitch[i] = liePitch[i]; }
      roll[i] += ((lawn ? lieRoll[i] : rollT) - roll[i]) * kLean;
      pitch[i] += ((lawn ? liePitch[i] : clamp(-accel * 0.006, -0.1, 0.1) * (e === POSE.ride ? 0.3 : 1)) - pitch[i]) * kLean;

      // ---- cull ----
      let d = 0;
      if (cam) {
        const dx = px[i] - camPos.x, dy = py[i] + 0.9 * h - camPos.y, dz = pz[i] - camPos.z;
        d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d > reach) continue;
      }
      if (frustum) {
        const lies = swims(eff[i]) || live[i] >= 0;
        sphere.center.set(px[i], py[i] + (lies ? 0 : 0.9 * h), pz[i]);
        sphere.radius = (live[i] >= 0 ? 2.6 : riders || lies || eff[i] === POSE.ride ? 1.3 : 1.05) * h;
        if (!frustum.intersectsSphere(sphere)) continue;
      }

      // ---- clips ----
      if (seat[i] >= 0 && sat[i] < 1) { // sitting down or getting up
        const k = ease(sat[i]), first = Math.min(1, sat[i] * 5); // (out of the pose he stood in)
        dominant(down ? pr : e, i, animOut, 0);
        if (seated(down ? pr : e)) { animOut[0] = CLIP.stand; animOut[1] = 0; }
        animOut[2] = vOf(animOut[0], animOut[1]); animOut[3] = vOf(DOWN[seat[i]], k); animOut[4] = first;
      } else if (blend[i] >= 1) {
        if (e === POSE.walk || e === POSE.run) {
          const run = e === POSE.run;
          animOut[0] = run ? CLIP.runShort : CLIP.walkShort; animOut[1] = run ? CLIP.runLong : CLIP.walkLong;
          animOut[2] = vOf(animOut[0], gait[i]); animOut[3] = vOf(animOut[1], gait[i]); animOut[4] = strideWeight(i, run);
        } else {
          dominant(e, i, animOut, 0);
          animOut[2] = vOf(animOut[0], animOut[1]); animOut[3] = animOut[2]; animOut[4] = 0;
        }
      } else {
        dominant(pr, i, animOut, 0);
        const va = vOf(animOut[0], animOut[1]);
        dominant(e, i, animOut, 0);
        animOut[3] = vOf(animOut[0], animOut[1]); animOut[2] = va;
        const b = blend[i]; animOut[4] = b * b * (3 - 2 * b);
      }

      if (live[i] >= 0) {
        const w = liveW[i]; if (w < 1) animOut[3] = animOut[4] < 0.5 ? animOut[2] : animOut[3];
        animOut[2] = (anim.live + live[i] + 0.5) / anim.rows; if (w >= 1) animOut[3] = animOut[2]; animOut[4] = 1 - w; roll[i] *= 1 - w; pitch[i] *= 1 - w;
      } else { lastA[i] = animOut[2]; lastB[i] = animOut[3]; lastW[i] = animOut[4]; }

      if (!cam || (d < closeUp * tight * fine[i] && (!glass || fine[i] < 1))) writeRecord(near, nNear++, i);
      else if (d < middle * lean.near) writeRecord(far, nFar++, i);
      else if (d >= Math.min(CAST_DISTANCE, lean.cast) || lit) writeRecord(dist, nDist++, i);
      else { // the first one that throws no shadow makes room at the end
        if (nCast < nDist) dd.copyWithin(nDist * INSTANCE_FLOATS, nCast * INSTANCE_FLOATS, (nCast + 1) * INSTANCE_FLOATS);
        writeRecord(dist, nCast++, i); nDist++;
      }

      if (sm && d < (contact ? CONTACT.distance : SHADOW_DISTANCE)) {
        const o = nShadow++ * 16;
        const c = Math.cos(hd[i]), s = Math.sin(hd[i]);
        const rider = e === POSE.ride;
        const sx = (contact ? (rider ? CONTACT.tyre : CONTACT.side) : rider ? 0.42 : 0.5) * h, sz = (rider ? 1.05 : contact ? CONTACT.front + CONTACT.stride * Math.min(speed[i], 1.8) : 0.5) * h;
        sm[o] = c * sx; sm[o + 1] = 0; sm[o + 2] = -s * sx; sm[o + 3] = 0;
        sm[o + 4] = 0; sm[o + 5] = 1; sm[o + 6] = 0; sm[o + 7] = 0;
        sm[o + 8] = s * sz; sm[o + 9] = 0; sm[o + 10] = c * sz; sm[o + 11] = 0;
        sm[o + 12] = px[i] + (rider ? s * -0.08 : 0); sm[o + 13] = py[i] + BLOB_SHADOW_Y; sm[o + 14] = pz[i] + (rider ? c * -0.08 : 0); sm[o + 15] = 1;
      }
    }
    near.geometry.instanceCount = nNear; far.geometry.instanceCount = nFar; dist.geometry.instanceCount = nDist;
    nearMesh.visible = nNear > 0; farMesh.visible = nFar > 0; distMesh.visible = nDist > 0;
    { const often = --wornIn < 0; if (often) wornIn = 45; if (nNear) dress(near, often); if (nFar) dress(far, often); if (nDist) dress(dist, often); }
    { const t = nNear * near.triangles; if (t > CLOSE_MOST) tight = Math.max(0.35, tight - 0.04); else if (t < CLOSE_MOST * 0.6 && tight < 1) tight = Math.min(1, tight + 0.01); } // many close together: fewer of them in full
    upload(near, nNear); upload(far, nFar); upload(dist, nDist);
    if (shadowMesh) {
      shadowMesh.count = nShadow; shadowMesh.visible = nShadow > 0;
      shadowMesh.instanceMatrix.clearUpdateRanges(); shadowMesh.instanceMatrix.addUpdateRange(0, nShadow * 16);
      shadowMesh.instanceMatrix.needsUpdate = true;
    }
    lastMs = performance.now() - t0;
  }

  const mixed = new Float32Array(SKIN_ROWS * 4);
  /** Number k of the skinning rows at texture v, as the texture filters it. */
  const sampled = (v, k) => { const r = Math.max(0, v * anim.rows - 0.5), a = Math.floor(r), f = r - a, n = SKIN_ROWS * 4; return anim.f32[a * n + k] * (1 - f) + anim.f32[Math.min(anim.rows - 1, a + 1) * n + k] * f; };
  const poseIndex = (p) => (typeof p === 'number' ? p : POSE[p] ?? POSE.stand);
  const api = {
    object, capacity,
    get count() { return count; },
    /** The detailed body only up to this share of lodDistance (the triangle budget in src/main.js). */
    /** Person i gets the detailed body only within `share` of the usual distance. */
    setDetail(i, share) { fine[i] = share; },
    setCloseUp(share) { closeUp = lodDistance * share; },
    /** Seen from a room through its panes: nobody gets the detailed body, the middle one only up to `far` m, and nobody is drawn beyond `most`. */
    setGlass(on, far = farDistance, most = maxDistance) { glass = on; middle = on ? far : farDistance; reach = on ? most : maxDistance; },
    /** The middle body up to so many m. */
    setMiddle(d) { middle = d; },
    /** What light falls on person i (a crowd with `room`): up, down: [day, evening, always] of src/interiors-light.js. */
    setLight(i, l, o = 0) { for (let k = 0; k < 3; k++) lit[i * 3 + k] = lightCode(l[o + k], l[o + k + 3]); },
    /** Number of people in use (0..capacity); those beyond are not drawn. */
    setCount(n) { const old = count; count = clamp(n | 0, 0, capacity); for (let i = old; i < count; i++) fresh[i] = 1; },
    /** Does the sun cast shadows? Then the blobs shrink to what darkens the ground right under the feet. */
    setSunShadows,
    /** Nobody from slot `from` to below `to` is shown (the caller hid them): update() steps over them. */
    setGap(from, to) { gapFrom = from; gapTo = to; },
    setTransform(i, x, y, z, heading) { if (Math.abs(x - px[i]) + Math.abs(z - pz[i]) > 3) fresh[i] = 1; px[i] = x; py[i] = y; pz[i] = z; hd[i] = heading; }, // (put elsewhere: no half-way pose from what he did there)
    setPosition(i, x, y, z) { px[i] = x; py[i] = y; pz[i] = z; },
    setHeading(i, heading) { hd[i] = heading; },
    /** Speed over the ground, m/s: drives the walk / run cycle and the pedalling. Below zero he walks backwards. */
    setSpeed(i, v) { speed[i] = v; },
    /** rad: how far the bars are turned (left positive); the hands of a rider go with them. */
    setSteer(i, a) { steer[i] = a; },
    /** POSE.* or its name. Cross-fades unless `instant`. */
    setPose(i, pose, instant = false) { want[i] = poseIndex(pose); if (instant) fresh[i] = 1; },
    /** Gait phase (walk/run, 0 = left heel strike), or crank turn when riding, 0..1. */
    setPhase(i, phase) { if (want[i] === POSE.ride) ride[i] = phase; else gait[i] = phase; },
    getPhase(i) { return eff[i] === POSE.ride ? ride[i] : gait[i]; },
    /** Seconds into the idle loops (stand / wait / phone / sit), to desynchronise or sync people. */
    setIdleTime(i, t) { idleT[i] = t; },
    /** A look object (LOOKS, randomLook) or a compiled one (compileLook). */
    setLook(i, look) { lookObj[i] = look; setLookData(i, look.colors ? look : compileLook(look)); },
    getLook(i) { return lookObj[i]; },
    /** Has person i something in a hand that would go up with it (src/wave-back.js)? */
    carries(i) { return !!(looks[i * LOOK] & PART.cup || looks[i * LOOK + 26] & (PART2.book | PART2.bottle | PART2.suitcase)); },
    /** Person i is drawn as live body k (setLive), by w of 1; k under 0: as everybody. */
    setFelled(i, k, w = 1) { live[i] = k; liveW[i] = w; },
    /** The pose person i was drawn in last. false: he has not been drawn yet. */
    readPose(i, pose) { if (!lastA[i]) return false; const n = SKIN_ROWS * 4, w = lastW[i]; for (let k = 0; k < n; k++) mixed[k] = sampled(lastA[i], k) * (1 - w) + sampled(lastB[i], k) * w; poseFromRows(mixed, 0, pose); return true; },
    /** What he has in his hands: 1 a cup, 2 a bag or a book, for src/falls.js. */
    hands(i) { const l = i * LOOK, e = eff[i], m1 = looks[l] & ~OFF[e], m2 = looks[l + 26] & ~OFF2[e]; return ((m1 & PART.cup) ? 1 : 0) | ((m1 & PART.tote) || (m2 & PART2.book) ? 2 : 0); },
    /** Where person i is drawn, and what he does. */
    x: px, y: py, z: pz, h: hd, speed, visible, poseNow: (i) => want[i],
    setVisible(i, v) { visible[i] = v ? 1 : 0; if (v) fresh[i] = 1; },
    /** Convenience for the plan's sketch: any of { x, y, z, heading, speed, phase, look, pose }. */
    set(i, o) {
      if (o.x !== undefined) px[i] = o.x;
      if (o.y !== undefined) py[i] = o.y;
      if (o.z !== undefined) pz[i] = o.z;
      if (o.heading !== undefined) hd[i] = o.heading;
      if (o.speed !== undefined) speed[i] = o.speed;
      if (o.pose !== undefined) want[i] = poseIndex(o.pose);
      if (o.phase !== undefined) api.setPhase(i, o.phase);
      if (o.look !== undefined) api.setLook(i, o.look);
    },
    /** Height of person i (m), from its look. */
    height(i) { return 1.76 * looks[i * LOOK + 2]; },
    poseOf(i) { return POSE_NAMES[eff[i]]; },
    update,
    stats() {
      const tn = near.triangles, tf = far.triangles, td = dist.triangles;
      return `${riders ? 'riders' : 'crowd'} ${count}: ${nNear} near ${nFar} mid ${nDist} distant, ${(nNear ? 1 : 0) + (nFar ? 1 : 0) + (nDist ? 1 : 0) + (nShadow ? 1 : 0)} calls, ${((tn * nNear + tf * nFar + td * nDist) / 1000).toFixed(0)}k tris, ${lastMs.toFixed(2)} ms`;
    },
    get info() {
      return { count, near: nNear, far: nFar, distant: nDist, shadows: nShadow, ms: lastMs, trianglesNear: near.triangles, trianglesFar: far.triangles, trianglesDistant: dist.triangles };
    },
    dispose() {
      object.removeFromParent();
      near.geometry.dispose(); far.geometry.dispose(); dist.geometry.dispose();
      if (shadowMesh) { shadowMesh.geometry.dispose(); shadowMesh.material.dispose(); shadowMesh.dispose(); }
    },
  };
  return api;
}
