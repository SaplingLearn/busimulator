// The animated character: one of the Kenney "Mini Characters" (public/models/character-*.glb, CC0),
// scaled to the player's height, lit like the rest of the scene, and animated from the player's
// actual speed over the ground so that the feet do not slide.
//
// THE MODELS: 7 bones (root, leg-left, leg-right, torso, arm-left, arm-right, head), two skinned
// meshes (body, head) on that one set of bones, one palette texture. In the file they are 0.67
// units tall (bare head), stand on y = 0 and FACE +z, so the model is turned half a turn here:
// the object handed back faces -z like everything else the player draws (src/player.js).
//
// THE GAIT: the legs are rigid and swing from the hip like scissors while the body hops, so a foot
// is on the ground only as its leg passes through vertical. At that moment it moves backward under
// the body at  (stride per cycle) x (cycles per second).  The stride constants below are that
// speed measured on the clips; the cycle rate is then chosen every frame as speed / stride, which
// is what keeps the planted foot still on the ground.
//
// Idle, walk and sprint are not three states with cross-fades between them but one blend, all
// three always playing: walk and sprint share one phase (they are re-timed to start at the same
// point of the stride), `sprint` slides between them with speed, and `amp` scales the whole stride
// down toward the idle pose (shorter steps, not slow-motion ones, when creeping along a wall).
// Both weights move at 1 / FADE_TIME per second, so nothing pops however fast the speed changes.
//
// This file imports only three.js itself at load time (the glb loader is fetched on first use), so
// it can be imported under node.

import * as THREE from 'three';

// ---- Tunables ------------------------------------------------------------------------------
export const CHARACTER_NAMES = [
  'character-male-a', 'character-male-b', 'character-male-c', 'character-male-d', 'character-male-e', 'character-male-f',
  'character-female-a', 'character-female-b', 'character-female-c', 'character-female-d', 'character-female-e', 'character-female-f',
];
export const DEFAULT_CHARACTER = 'character-male-a';
export const characterUrl = (name) => `/models/${name}.glb`;

export const CHARACTER_HEIGHT = 1.75;  // m, to the top of a bare head (hats and hair add up to 0.3 m); src/player.js PLAYER_HEIGHT
const MODEL_HEAD_TOP = 0.671;          // the same, in the file's units
/** File units to metres. One fixed number for all twelve: they share a skeleton, so they share strides. */
export const MODEL_SCALE = CHARACTER_HEIGHT / MODEL_HEAD_TOP;

// Metres the planted foot travels backward under the body per full cycle (two steps) of each
// clip, at MODEL_SCALE, after the clips are re-timed by symmetricGait() below. Measured, see
// measureStride(); tools can call character.measure() to check them.
export const WALK_STRIDE = 2.26;       // m per cycle: 3.39 m/s at the clip's own 0.667 s cycle
export const SPRINT_STRIDE = 3.27;     // m per cycle: 7.0 m/s at the clip's own 0.467 s cycle
const MIN_CADENCE = 1.05;              // cycles/s: below speed = stride x this, the steps get shorter instead of slower
const MAX_CADENCE = 2.4;               // cycles/s: never faster than this (only reached while a blend catches up)
const SPRINT_BLEND_FROM = 3.6;         // m/s: all walk below this ...
const SPRINT_BLEND_TO = 5.4;           // m/s: ... all sprint above this
const START_SPEED = 0.3;               // m/s: idle -> moving above this
const STOP_SPEED = 0.12;               // m/s: moving -> idle below this (hysteresis)
const FADE_TIME = 0.18;                // s for a blend weight to go all the way from 0 to 1
const WALK_BOB = 1;                    // scale of the clip's vertical hop (0.13 m as authored)
const SPRINT_BOB = 0.55;               // the sprint clip leaps 0.52 m per step as authored: too much

const LEAN_PER_ACCEL = 0.006;          // rad of forward lean per m/s^2 of acceleration (backward when braking)
const MAX_LEAN_ACCEL = 0.13;           // rad
const LEAN_PER_LATERAL = 0.022;        // rad of roll into a turn per m/s^2 of sideways acceleration (speed x turn rate)
const MAX_LEAN_TURN = 0.16;            // rad
const LEAN_RATE = 9;                   // 1/s smoothing of both
const LEAN_FOOT_SIDE = 0.3;            // m from the centre line to the outer edge of a sole ...
const LEAN_FOOT_FRONT = 0.2;           // ... and to its toe and heel: the lean lifts the body so that edge stays on the ground

const SHADOW_RADIUS = 0.72;            // m, where it has faded to nothing; it is half as dark at 0.55 of this
const SHADOW_OPACITY = 0.7;            // at the centre, feet on the ground (blended in linear light, so it reads lighter)
const SHADOW_COLOR = 0x10141c;
const SHADOW_Y = 0.03;                 // m above the ground plane (the ground's depth is written at y = 0)
const SHADOW_LIFT_FADE = 0.45;         // fraction of the opacity lost when the body is SHADOW_LIFT_FULL up
const SHADOW_LIFT_SHRINK = 0.18;       // fraction of the radius lost likewise
const SHADOW_LIFT_FULL = 0.3;          // m
// --------------------------------------------------------------------------------------------

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
const approach = (v, target, step) => (v < target ? Math.min(target, v + step) : Math.max(target, v - step));
const smoothstep = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/**
 * A soft round shadow to lie on the ground under the feet: one quad, a generated radial-gradient
 * texture, no depth write. Add `mesh` to the object that carries the character's position (not to
 * the part that leans). setLift(h) thins and shrinks it while the body is h metres off the ground.
 */
export function createBlobShadow(radius = SHADOW_RADIUS) {
  const N = 64, data = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) {
    for (let x = 0; x < N; x++) {
      const d = Math.hypot((x + 0.5) / N * 2 - 1, (y + 0.5) / N * 2 - 1);
      data.set([255, 255, 255, Math.round(255 * (1 - smoothstep(d, 0.1, 1)))], (y * N + x) * 4);
    }
  }
  const texture = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
  texture.magFilter = texture.minFilter = THREE.LinearFilter;
  texture.needsUpdate = true;
  const material = new THREE.MeshBasicMaterial({ color: SHADOW_COLOR, map: texture, transparent: true, opacity: SHADOW_OPACITY, depthWrite: false, toneMapped: false });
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
    dispose() { mesh.removeFromParent(); mesh.geometry.dispose(); material.dispose(); texture.dispose(); },
  };
}

// ---- clips -----------------------------------------------------------------------------------
const MIRROR_NAME = (name) => (name.includes('left') ? name.replace('left', 'right') : name.replace('right', 'left'));
/** The same pose seen in a mirror standing on the character's centre line (x -> -x). */
function mirrorInto(out, o, v, size, flipX = true) {
  if (size === 4) { out[o] = v[0]; out[o + 1] = -v[1]; out[o + 2] = -v[2]; out[o + 3] = v[3]; }
  else { out[o] = flipX ? -v[0] : v[0]; out[o + 1] = v[1]; out[o + 2] = v[2]; }
}

/**
 * Rebuild a walk or run cycle as one clean half (from the left leg's furthest-forward key to its
 * furthest-back one) followed by its own mirror image.
 *
 * Why: the Kenney clips ease in and out at their loop point, so as authored one foot crosses the
 * ground at full speed and the other at about half of it, and the exporter dropped the key before
 * the last one. No single playback rate can plant both feet. The half between the two extremes
 * has neither problem, and a gait is mirror-symmetric, so that half is all that is needed.
 *
 * The new clip starts with the left leg furthest forward; phase 0.25 and 0.75 are the two foot
 * contacts. Walk and sprint rebuilt this way are in phase with each other.
 * Returns the clip unchanged if it does not look like such a cycle.
 */
function symmetricGait(clip, legName = 'leg-left') {
  const leg = clip.tracks.find((t) => t.name === `${legName}.quaternion`);
  if (!leg) return clip;
  let iMax = 0, iMin = 0;
  const swing = (i) => leg.values[i * 4] * Math.sign(leg.values[i * 4 + 3] || 1); // sin(half angle about x)
  for (let i = 1; i < leg.times.length; i++) { if (swing(i) > swing(iMax)) iMax = i; if (swing(i) < swing(iMin)) iMin = i; }
  // which of the two is "forward" does not matter, only that the half between them is clean
  const i0 = Math.min(iMax, iMin), i1 = Math.max(iMax, iMin);
  const t0 = leg.times[i0], t1 = leg.times[i1];
  const n = i1 - i0; // keys per half cycle
  if (n < 2 || Math.abs(swing(i0) + swing(i1)) > 0.05) return clip;
  const step = (t1 - t0) / n;
  const byName = new Map(clip.tracks.map((t) => [t.name, t]));
  const times = Float32Array.from({ length: 2 * n + 1 }, (_, k) => k * step);
  const tracks = [];
  for (const track of clip.tracks) {
    const size = track.getValueSize();
    if (size !== 3 && size !== 4) return clip;
    const partner = byName.get(MIRROR_NAME(track.name)) ?? track;
    const own = track.createInterpolant(), other = partner.createInterpolant();
    const values = new Float32Array((2 * n + 1) * size);
    const tmp = new Float32Array(size);
    const flipX = !track.name.endsWith('.scale'); // a scale swaps sides but keeps its sign
    for (let k = 0; k <= n; k++) values.set(own.evaluate(t0 + k * step), k * size);
    for (let k = 1; k < n; k++) mirrorInto(values, (n + k) * size, other.evaluate(t0 + k * step), size, flipX);
    // The two seams: what this half says and what the mirrored half says agree to within a degree;
    // split the difference so neither side has a kink.
    const blendSeam = (k, tMirror) => {
      mirrorInto(tmp, 0, other.evaluate(tMirror), size, flipX);
      let dot = 0;
      for (let c = 0; c < size; c++) dot += tmp[c] * values[k * size + c];
      const sign = size === 4 && dot < 0 ? -1 : 1;
      let len = 0;
      for (let c = 0; c < size; c++) { const v = (values[k * size + c] + sign * tmp[c]) / 2; values[k * size + c] = v; len += v * v; }
      if (size === 4) { len = Math.sqrt(len) || 1; for (let c = 0; c < 4; c++) values[k * size + c] /= len; }
    };
    blendSeam(0, t1);
    blendSeam(n, t0);
    values.copyWithin(2 * n * size, 0, size); // the loop closes exactly
    tracks.push(new track.constructor(track.name, times, values));
  }
  return new THREE.AnimationClip(clip.name, 2 * n * step, tracks);
}

/**
 * Keep the root bone's hop but none of its travel: x and z are zeroed (the collision circle is the
 * only thing that moves the character), and y is rebased so the lowest point of the cycle is on
 * the ground, then scaled by `bob`.
 */
function groundRoot(clip, bob, rootName = 'root') {
  const track = clip.tracks.find((t) => t.name === `${rootName}.position`);
  if (!track) return clip;
  const v = track.values;
  let rest = Infinity;
  for (let i = 1; i < v.length; i += 3) rest = Math.min(rest, v[i]);
  for (let i = 0; i < v.length; i += 3) { v[i] = 0; v[i + 1] = (v[i + 1] - rest) * bob; v[i + 2] = 0; }
  return clip;
}

/**
 * Load one character.
 * @param {string} url
 * @returns {Promise<{
 *   object: THREE.Group,   faces -z, feet at y = 0, about CHARACTER_HEIGHT tall; add it to the player
 *   update(dt: number, motion: { speed: number, turnRate?: number }): void,
 *   lift: number,          how far the body is off the ground right now, m (for the shadow)
 *   state: object,         the blend, for debugging: { amp, sprint, cadence, phase, moving, pitch, roll }
 *   bones: object,         the seven bones by name
 *   measure(): object,     the clips' strides measured on this skeleton (see WALK_STRIDE)
 *   dispose(): void,       frees the mixer, both geometries, the skeletons, the material and its texture
 * }>}
 */
export async function createCharacter(url) {
  const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
  const gltf = await new GLTFLoader().loadAsync(url);

  // Each load parses its own scene, so there is nothing shared to clone.
  const model = gltf.scene;
  model.scale.setScalar(MODEL_SCALE);
  model.rotation.y = Math.PI; // the files face +z
  const object = new THREE.Group(); // the lean is applied here, about the feet
  object.name = 'character';
  object.add(model);

  // One flat material for both meshes, with the palette texture the file came with.
  const meshes = [], oldMaterials = new Set(), skeletons = new Set();
  let map = null, side = THREE.FrontSide;
  model.traverse((o) => {
    if (!o.isMesh) return;
    meshes.push(o);
    for (const m of [o.material].flat()) { oldMaterials.add(m); map ??= m.map; if (m.side === THREE.DoubleSide) side = THREE.DoubleSide; }
    if (o.skeleton) skeletons.add(o.skeleton);
  });
  if (map) {
    map.colorSpace = THREE.SRGBColorSpace; // GLTFLoader sets this already
    // The texture is a palette of smooth colour ramps and every face sits inside one ramp, so
    // there is no detail to keep sharp and nothing for mipmaps to do except bleed between ramps.
    map.magFilter = map.minFilter = THREE.LinearFilter;
    map.generateMipmaps = false;
    map.needsUpdate = true;
  }
  const material = new THREE.MeshLambertMaterial({ map, side });
  material.name = 'character';
  for (const m of meshes) {
    m.material = material;
    // The bounding sphere is that of the bind pose (arms out, unscaled, not hopping): never cull.
    m.frustumCulled = false;
    m.geometry.deleteAttribute('tangent');
    m.geometry.deleteAttribute('uv1');
  }
  for (const m of oldMaterials) m.dispose();

  const bones = {};
  model.traverse((o) => { if (o.isBone) bones[o.name] = o; });
  const root = bones.root ?? null;

  // ---- animation ------------------------------------------------------------------------------
  const mixer = new THREE.AnimationMixer(model);
  const find = (name) => THREE.AnimationClip.findByName(gltf.animations, name)?.clone() ?? null;
  const gait = (name, bob) => { const c = find(name); return c && groundRoot(symmetricGait(c), bob); };
  const clips = { idle: find('idle'), walk: gait('walk', WALK_BOB), sprint: gait('sprint', SPRINT_BOB) };
  const actions = { idle: null, walk: null, sprint: null };
  for (const [name, clip] of Object.entries(clips)) {
    if (!clip) continue; // a file without that clip: the others still play
    actions[name] = mixer.clipAction(clip).setLoop(THREE.LoopRepeat, Infinity).play();
    // walk and sprint are positioned by `phase` every frame, not advanced by the mixer
    if (name !== 'idle') actions[name].timeScale = 0;
  }

  const CONTACT_PHASE = 0.25; // legs vertical, body down: the pose that matches standing still
  let amp = 0, sprint = 0, phase = CONTACT_PHASE, cadence = MIN_CADENCE;
  let moving = false, lastSpeed = 0, pitch = 0, roll = 0;

  function applyBlend() {
    const s = actions.sprint ? sprint : 0, a = actions.walk ? amp : 0;
    actions.idle?.setEffectiveWeight(1 - a);
    if (actions.walk) { actions.walk.setEffectiveWeight(a * (1 - s)); actions.walk.time = phase * clips.walk.duration; }
    if (actions.sprint) { actions.sprint.setEffectiveWeight(a * s); actions.sprint.time = phase * clips.sprint.duration; }
  }

  /**
   * @param {number} dt seconds
   * @param {{ speed: number, turnRate?: number }} motion  speed over the ground in m/s and how
   *        fast the body is turning in rad/s (positive = to the left, as the player's yaw)
   */
  function update(dt, { speed = 0, turnRate = 0 } = {}) {
    if (!(dt > 0)) return;
    moving = speed > (moving ? STOP_SPEED : START_SPEED);

    const fade = dt / FADE_TIME;
    sprint = approach(sprint, smoothstep(speed, SPRINT_BLEND_FROM, SPRINT_BLEND_TO), fade);
    const stride = WALK_STRIDE + (SPRINT_STRIDE - WALK_STRIDE) * (actions.sprint ? sprint : 0);
    // full stride once the speed is worth MIN_CADENCE of it; shorter steps below that
    amp = approach(amp, moving ? clamp(speed / (stride * MIN_CADENCE), 0, 1) : 0, fade);
    if (amp > 0) {
      // feet on the ground: (stride x amp) metres per cycle must cover `speed` metres per second
      cadence = clamp(speed / (stride * amp), MIN_CADENCE, MAX_CADENCE);
      phase = (phase + cadence * dt) % 1;
    } else {
      phase = CONTACT_PHASE; // the next first step starts from the standing pose
    }
    applyBlend();
    mixer.update(dt);

    // Lean: forward when speeding up, back when braking, and into turns like a bicycle.
    const accel = (speed - lastSpeed) / dt;
    lastSpeed = speed;
    const k = damp(LEAN_RATE, dt);
    pitch += (clamp(-accel * LEAN_PER_ACCEL, -MAX_LEAN_ACCEL, MAX_LEAN_ACCEL) - pitch) * k;
    roll += (clamp(turnRate * speed * LEAN_PER_LATERAL, -MAX_LEAN_TURN, MAX_LEAN_TURN) - roll) * k;
    object.rotation.set(pitch, 0, roll); // facing -z: -x rotation tips the head forward, +z to the left
    object.position.y = Math.abs(Math.sin(roll)) * LEAN_FOOT_SIDE + Math.abs(Math.sin(pitch)) * LEAN_FOOT_FRONT;
  }

  /**
   * Measure, on this skeleton, how far a planted foot travels per cycle of each gait clip (the
   * numbers WALK_STRIDE and SPRINT_STRIDE should hold): the clip is stepped through one cycle
   * and the sole's backward travel is summed over the steps in which the sole is within
   * `contactHeight` of the ground, then scaled up to the whole cycle by the time that took.
   * Leaves the character as it found it. For tools and the console; not used at run time.
   */
  function measure(contactHeight = 0.03, steps = 2000) {
    const keep = { amp, sprint, phase };
    const out = {};
    const legs = [bones['leg-left'], bones['leg-right']].filter(Boolean);
    if (!legs.length || !root) return out;
    const hip = legs[0].position.y; // the sole is this far below the hip, in the leg's own frame
    const sole = new THREE.Vector3(), inv = new THREE.Matrix4();
    const at = (name, p) => {
      amp = 1; sprint = name === 'sprint' ? 1 : 0; phase = p;
      applyBlend(); mixer.update(0);
      object.updateMatrixWorld(true);
      inv.copy(object.matrixWorld).invert();
      // sole positions in the character's own frame, metres (forward is -z)
      return legs.map((leg) => sole.set(0, -hip, 0).applyMatrix4(leg.matrixWorld).applyMatrix4(inv).clone());
    };
    for (const name of ['walk', 'sprint']) {
      if (!actions[name]) continue;
      let travel = 0, time = 0, minY = Infinity, prev = at(name, 0);
      for (let i = 1; i <= steps; i++) {
        const cur = at(name, i / steps);
        cur.forEach((c, j) => {
          minY = Math.min(minY, c.y);
          const back = c.z - prev[j].z; // +z is backward
          if (back > 0 && Math.max(c.y, prev[j].y) < contactHeight) { travel += back; time += 1 / steps; }
        });
        prev = cur;
      }
      out[name] = { duration: clips[name].duration, stride: time > 0 ? travel / time : 0, contactFraction: time / legs.length, lowestSole: minY };
    }
    ({ amp, sprint, phase } = keep);
    applyBlend(); mixer.update(0);
    return out;
  }

  function dispose() {
    mixer.stopAllAction();
    mixer.uncacheRoot(model);
    object.removeFromParent();
    for (const m of meshes) m.geometry.dispose();
    for (const s of skeletons) s.dispose();
    material.dispose();
    map?.dispose();
  }

  applyBlend();
  mixer.update(0);

  return {
    object,
    update,
    measure,
    dispose,
    bones,
    /** How far the body is off the ground right now, m. */
    get lift() { return root ? root.position.y * MODEL_SCALE : 0; },
    get state() { return { amp, sprint, cadence, phase, moving, pitch, roll }; },
  };
}
