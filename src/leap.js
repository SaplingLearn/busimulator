// The player's small jump, and the vault over what is low (Space, on foot). docs/leap.md.
//
//   createLeap(inner) -> L       src/player.js makes it, and hands in what it needs of itself
//   L.press()      Space: over the low thing ahead if there is room behind it, else a hop where he is
//   L.step(dt)     a vault moves him by itself (true); in a hop he walks on as ever (false)
//   L.after(dt)    the pose; once the keys have been asked
//   L.y            m that he is drawn over the ground; L.on, L.vaults; L.stop() -> that height, and it is over
//
// A hop is only something one sees: for walls, kerbs and floors he stays where his feet would be, so it opens no way anywhere.
// A vault is one movement along a line that was looked at beforehand, all of it: what is in the way is at most VAULT.high, nothing stands
// over it, and behind it is ground as high as here with room to walk on. So nobody lands in a bed of a square metre, or where
// the fence is there to keep him out (`never`).
import { Pose, poseHop, poseVault } from './character.js';
import { cue } from './sound-cue.js';

export const HOP = { v: 3.1, inside: 2.3, g: 11 };   // m/s up (indoors: there are lamps and door heads), m/s^2: 44 cm, 0.56 s; 24 cm
export const VAULT = {
  low: 0.28, high: 1.15,      // m over the feet: lower is a step, higher is a wall
  reach: 0.75, run: 0.16,     // m from his middle to it, and so much more for each m/s
  deep: 1.5,                  // m: the most it may measure from front to back
  slim: 0.2, tuck: 0.3, lean: 0.45, // m: half of him as he goes over; how far he draws his feet up; and leaning on a hand, his legs to the side
  hand: 0.6,                  // m: what is as high as this he rests a hand on
  pace: 3, least: 0.5, most: 0.95, // m/s at least, s
  stride: 0.4,                // s: so far the run carries him, where there is room
  down: 0.45, up: 0.3,        // m the ground behind may lie lower, higher
  cell: 0.5, cells: 40,       // room behind it: so many squares of this size that one can walk to
};
/** What is there to keep people out: the tracks, the river and the parkway, the banks before the college of communication. */
const never = (s) => s.walkOnly || s.kind === 'transit' || (s.kind === 'river' && s.name !== 'bench' && s.name !== 'post') || /bank|water|tunnel|com_plaza|bus shelter|busway/.test(s.name ?? '');
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (v, a, b) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const ASIDE = [0, 0.3, -0.3, 0.6, -0.6];

/** P: { pos, vel, radius, height, collision, footing(), ground(x, z, y), body(x, z, r), way() -> yaw, indoors, scale, yaw } */
export function createLeap(P) {
  const { pos, vel, collision: C, radius, height } = P, pose = new Pose(), hand = { x: -0.55, y: 0, z: 0, w: 0 };
  const V = { x: 0, z: 0, dx: 0, dz: 0, near: 0, far: 0, long: 0, top: 0, v: 0, on: 2, time: 1, t: 0 };
  let mode = 0, y = 0, v = 0, t = 0, by = 0, dip = 0, dipV = 0, landed = 0; // mode: 0 none, 1 hop, 2 vault; by: how much of the pose is the leap's

  // ---- is there a way over? ------------------------------------------------------------------------------------------
  const seen = new Uint8Array(41 * 41), line = new Int16Array(41 * 41);
  /** Can one walk about there, or is it only a bed behind a hedge? */
  function roomy(x, z, f) {
    const S = VAULT.cell; seen.fill(0); let n = 0, k = 0; line[n++] = 20 * 41 + 20; seen[20 * 41 + 20] = 1;
    while (k < n) {
      if (n >= VAULT.cells) return true;
      const c = line[k++], i = c % 41, j = (c - i) / 41;
      for (let q = 0; q < 4; q++) {
        const a = i + (q === 0) - (q === 1), b = j + (q === 2) - (q === 3), d = b * 41 + a; if (a < 0 || b < 0 || a > 40 || b > 40 || seen[d]) continue;
        seen[d] = 1; if (C.isFree(x + (a - 20) * S, z + (b - 20) * S, radius, f, f + height)) line[n++] = d;
      }
    }
    return false;
  }
  /** Looks along `yaw`; fills V. */
  function over(yaw, speed) {
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw), f = P.footing(), S = 0.05, reach = VAULT.reach + VAULT.run * speed;
    let near = -1, top = 0;
    for (let d = S; d <= reach; d += S) { const h = C.topOver(pos.x + dx * d, pos.z + dz * d, 0.05, f, f + height, never); if (h > -Infinity) { near = d; break; } }
    if (near < 0) return false;
    let far = 0;
    for (let d = near; ; d += S) { // on to the first place with room for all of him
      if (d > near + VAULT.deep + radius * 2) return false;
      const x = pos.x + dx * d, z = pos.z + dz * d, h = C.topOver(x, z, VAULT.slim, f, f + height, never);
      if (h > top) top = h; if (top - f > VAULT.high) return false;
      if (h > -Infinity) { far = d; continue; }
      if (C.isFree(x, z, radius + 0.03, f, f + height)) { V.long = d; break; }
    }
    if (top - f < VAULT.low || far - near > VAULT.deep) return false;
    for (let d = V.long + 0.1; d <= speed * VAULT.stride; d += 0.1) { const x = pos.x + dx * d, z = pos.z + dz * d; if (!C.isFree(x, z, radius + 0.03, f, f + height) || Math.abs(P.ground(x, z, pos.y) - pos.y) > 0.25) break; V.long = d; } // who runs comes down farther on
    for (let d = Math.max(0, near - 0.3); d <= V.long; d += 0.1) { // nothing hangs over it, and nobody stands there
      const x = pos.x + dx * d, z = pos.z + dz * d;
      if (C.topOver(x, z, VAULT.slim, top + 0.02, top + 1.25, null) > -Infinity || P.body(x, z, VAULT.slim)) return false;
    }
    const x = pos.x + dx * V.long, z = pos.z + dz * V.long, g = P.ground(x, z, pos.y) - pos.y;
    if (g > VAULT.up || g < -VAULT.down || P.body(x, z, radius) || !roomy(x, z, f)) return false;
    V.x = pos.x; V.z = pos.z; V.dx = dx; V.dz = dz; V.near = near; V.far = far; V.top = top - f;
    V.v = Math.max(speed, VAULT.pace); V.on = Math.max(speed, 2); V.time = clamp(V.long / V.v, VAULT.least - 0.02 * speed, VAULT.most); V.t = 0;
    return true;
  }

  function press() {
    if (mode) return false;
    const speed = vel.length(), yaw = P.way();
    by = 0; dip = dipV = 0;
    if (!P.indoors && C.topOver) for (const a of ASIDE) if (over(yaw + a, speed)) { mode = 2; cue('leap', pos.x, pos.z, 0.5); return true; }
    mode = 1; v = P.indoors ? HOP.inside : HOP.v; t = 0; y = 0; cue('leap', pos.x, pos.z, 0.25);
    return true;
  }
  function land(hard) { mode = 0; y = 0; landed = hard; dipV = -1.1 * hard; cue('land', pos.x, pos.z, hard); }

  /** How high he goes at s metres of the way: up before it, over it, down behind it. */
  function lift(s) {
    const H = Math.max(0.16, V.top - (V.top < VAULT.hand ? VAULT.tuck : VAULT.lean)), a = Math.max(0.12, V.near - 0.1), b = Math.min(V.long - 0.12, V.far + 0.1);
    return H * smooth(s, Math.max(0, a - 0.75), a) * (1 - smooth(s, b, V.long));
  }
  function step(dt) {
    if (mode !== 2) return false;
    V.t += dt; const u = Math.min(1, V.t / V.time), s = V.long * u, p = V.long / V.time;
    pos.x = V.x + V.dx * s; pos.z = V.z + V.dz * s; y = lift(s);
    const left = Math.atan2(-V.dx, -V.dz) - P.yaw; P.yaw += Math.atan2(Math.sin(left), Math.cos(left)) * (1 - Math.exp(-14 * dt));
    const on = u < 1 ? Math.min(p, V.on) : V.on; vel.set(V.dx * on, V.dz * on); // (and he goes on as fast as he came)
    if (u >= 1) land(0.6);
    return true;
  }
  function after(dt) {
    if (mode === 1) { t += dt; v -= HOP.g * dt; y += v * dt; if (y <= 0 && v < 0) land(0.45); }
    if (mode === 1) { poseHop(pose, clamp(v / HOP.v, -1, 1), vel.length()); by = Math.min(0.9, by + dt / 0.09); }
    else if (mode === 2) {
      const s = V.long * Math.min(1, V.t / V.time), mid = (V.near + V.far) / 2, h = P.scale;
      hand.y = (V.top + 0.03 - y) / h; hand.z = -(mid - s) / h; hand.w = V.top < VAULT.hand ? 0 : 1 - smooth(Math.abs(mid - s), 0.35, 0.7);
      const a = Math.max(0.1, V.near - 0.15), b = Math.min(V.long - 0.1, V.far + 0.12);
      poseVault(pose, smooth(s, Math.max(0, a - 0.55), a) * (1 - smooth(s, b, V.long)), hand); by = Math.min(1, by + dt / 0.08);
    } else by = Math.max(0, by - dt / 0.14);
    // the knees give as he comes down
    if (dip || dipV) { dipV += (-dip * 260 - dipV * 26) * Math.min(dt, 0.03); dip += dipV * Math.min(dt, 0.03); if (mode || (Math.abs(dip) < 0.002 && Math.abs(dipV) < 0.03)) dip = dipV = 0; }
  }
  return {
    press, step, after, pose, V,
    stop() { const was = y; mode = 0; y = by = dip = dipV = 0; return was; },
    get on() { return mode !== 0; }, get vaults() { return mode === 2; }, get y() { return y; }, get by() { return by; }, get dip() { return Math.max(0, -dip); },
    /** tools/test_leap.mjs: would he go over something that way? */ over,
  };
}
