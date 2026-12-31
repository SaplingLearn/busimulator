// The player drives a car (docs/driving.md): any parked one, taken and left with E.
//
//   createDriving(ctx, { traffic, people }) -> { car, stats() }      after everything that stands is in ctx.collision
//   car: what src/player.js asks while it is `on` (setCar there): keys, press(), step(dt), sit(visual), leave(), hint, eye; for the
//   others h, v, turn, hl, hw and body(obstacles). ctx.player.car is it while the player is at the wheel, else null.
//
// The car is a box. Against what is built it asks collision.boxDepth (walls, trees, posts, railings, the water), against what
// moves ctx.obstacles, against the ground its height under the wheels and before the bumper. A move is allowed when it brings the
// box no deeper into anything, so there is always a way back out. The speed never exceeds what it can be stopped from before the next person, cyclist, animal
// or thing in its way (`before`), unless W is held and it is fast: then people fall over (src/falls.js, docs/falls.md).
//
// src/traffic.js draws it (`driven.mine`, with the other vehicles: no draw call of its own) and keeps the list of parked cars;
// src/life-core.js tells the two simulations of it. Nothing is allocated from picture to picture.
import { DRIVEN, KIND, STOREY } from './obstacles.js';
import { GONE } from './life-core.js';
import { footing } from './land.js';
import { HIT } from './falls.js';
import { cue } from './sound-cue.js';
import { BODIES, LIGHT, VAR } from './vehicles.js';

export const DRIVE = {
  reach: 1.3,                    // m from the car's side: E takes it
  top: 11.2, fast: 13.9, back: 4, // m/s: 40 km/h, with Shift 50, backwards
  push: 4.4, pushBack: 3,        // m/s^2 from standing; less the faster it goes
  brake: 8.5, hand: 7, roll: 1.1, // m/s^2: S, Space, no key
  lock: 0.75, grip: 6.2,         // rad the front wheels turn at most; m/s^2 to the side at most: the faster, the less they turn
  steerRate: 2.4, steerBack: 4.5, // 1/s: how fast the wheels follow the keys, and straighten
  kerb: 2.6,                     // m/s left when a wheel goes up a kerb
  stop: 9, gap: 0.45,            // m/s^2 and m kept to whoever is in the way
  rise: 0.34, drop: 0.4,         // m the ground may rise or fall between wheel and bumper: a kerb and a steep ramp, not a stair
  step: 0.14,                    // m: the box is tried this often on its way
  boom: 7.2, eye: 1.5,           // m: the camera
  follow: 1.0, wait: 0.9,        // 1/s it swings behind the car; s after the player last turned it
  rescue: 1.1,                   // s that E is held: back onto the street
  home: 160,                     // m: a car left in a lane is back at its old place once the player is so far away and does not see it
};
const BOWL = { from: HIT.bold, touch: HIT.car, ease: HIT.carEase };
const SHOVE = { aside: 3.2, turn: 2.2, brush: 0.1, wedged: 0.5 }; // before a tram: m/s to the side, rad/s, m into a post on the way, m in the tram for a quarter of a second: it is put onto the street
const HINT_IN = 'E · drive', HINT_OUT = 'E · get out · H · honk', HINT_FULL = 'No room to get out here · hold E: back onto the street', HINT_RAILS = 'Not on the tracks';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, damp = (r, dt) => 1 - Math.exp(-r * dt);
const LEFT = -1, RIGHT = 1;

export function createDriving(ctx, { traffic, people = null }) {
  const player = ctx.player, col = { ...ctx.collision, ...(ctx.collision.forPlayer ?? {}) }, D = traffic?.driven; if (!player?.setCar || !D || !col.boxDepth) return null;
  const { park, mine, seats } = D, net = ctx.roadnet, places = people?.places ?? null, O = () => ctx.obstacles;
  const ground = (x, z, from) => (player.groundAt ? player.groundAt(x, z, from) : 0);
  const homes = new Map(); // of the cars taken: where they were parked
  let P = null;            // the inside of src/player.js
  let k = -1, base = 2.7, front = 1.4, rear = -1.3; // the axles, m before the middle
  let steer = 0, acc = 0, dipV = 0, leanV = 0, kick = 0, wish = 0, wantOut = false, heldT = 0, note = '', noteT = 0, zoomWas = 5, shown = null, seated = null, frames = 0;

  // ---- what is in the way -----------------------------------------------------------------------------------------------
  const out = { nx: 0, nz: 0, body: -1, fixed: 0 }; // fixed: the same for what is built alone
  /** How deep the box, put there, stands in walls and bodies; the way out of the deepest in `out`. soft: people count too. */
  function depth(x, z, h, soft = true) {
    const f = footing(x, mine.y, z); let worst = col.boxDepth(x, z, h, mine.hl, mine.hw, f + 0.2, f + 1.5);
    out.body = -1; out.fixed = worst; if (worst > 0) { out.nx = col.boxOut.nx; out.nz = col.boxOut.nz; }
    const o = O(), sn = Math.sin(h), cs = Math.cos(h), hl = mine.hl, hw = mine.hw, R = Math.sqrt(hl * hl + hw * hw);
    for (let i = 0; i < o.count; i++) {
      const dx = o.x[i] - x, dz = o.z[i] - z, r = R + o.r[i]; if (dx * dx + dz * dz > r * r || o.open[i] === DRIVEN || Math.abs(o.y[i] - mine.y) > STOREY) continue;
      const kind = o.kind[i]; if (kind === KIND.player || (kind < KIND.car && (!soft || (Math.abs(mine.v) >= BOWL.touch && ctx.falls?.bowls(i))))) continue; // (who is hit falls over: src/falls.js)
      const f = -dx * sn - dz * cs, s = dx * cs - dz * sn; let pen, nf = 0, ns = 0;
      if (!o.box[i]) {
        const ef = f - clamp(f, -hl, hl), es = s - clamp(s, -hw, hw), d = Math.sqrt(ef * ef + es * es);
        if (d > 1e-5) { pen = o.r[i] - d; nf = -ef / d; ns = -es / d; } else { const a = hl - Math.abs(f), b = hw - Math.abs(s); if (a < b) { pen = a + o.r[i]; nf = f > 0 ? -1 : 1; } else { pen = b + o.r[i]; ns = s > 0 ? -1 : 1; } }
      } else { // two boxes: the axis that parts them best
        const a = o.heading[i] - h, c = Math.cos(a), q = Math.sin(a), C = Math.abs(c), Q = Math.abs(q), L = o.hl[i], W = o.hw[i];
        pen = hl + L * C + W * Q - Math.abs(f); nf = f > 0 ? -1 : 1;
        const p2 = hw + L * Q + W * C - Math.abs(s); if (p2 < pen) { pen = p2; nf = 0; ns = s > 0 ? -1 : 1; }
        const u = f * c - s * q, v = f * q + s * c; // the middle in the other one's frame: its axes are (c, -q) and (q, c) in (forward, right)
        const p3 = L + hl * C + hw * Q - Math.abs(u); if (p3 < pen) { const t = u > 0 ? -1 : 1; pen = p3; nf = c * t; ns = -q * t; }
        const p4 = W + hl * Q + hw * C - Math.abs(v); if (p4 < pen) { const t = v > 0 ? -1 : 1; pen = p4; nf = q * t; ns = c * t; }
      }
      if (pen > worst) { worst = pen; out.nx = -nf * sn + ns * cs; out.nz = -nf * cs - ns * sn; out.body = i; }
    }
    return worst;
  }
  /** May the wheels go there? From (x0, z0, h0) to (x, z, h), dir: which end goes first. Also: does one of them climb a kerb (`climb`)? */
  let climb = 0;
  function level(x0, z0, h0, x, z, h, dir) {
    const s0 = Math.sin(h0), c0 = Math.cos(h0), s = Math.sin(h), c = Math.cos(h), w = mine.hw - 0.12, tip = dir > 0 ? mine.hl + 0.06 : -mine.hl - 0.06, ax = dir > 0 ? front : rear; climb = 0;
    for (let i = 0; i < 2; i++) {
      const e = i ? w : -w, bx = x - s * tip + c * e, bz = z - c * tip - s * e, wx = x - s * ax + c * e, wz = z - c * ax - s * e;
      const gy = ground(wx, wz, mine.y), by = ground(bx, bz, mine.y);
      if (by - gy > DRIVE.rise || gy - by > DRIVE.drop || col.stepAt?.(bx, bz) > 0.03) return false;
      for (let q = 0; q < 2; q++) { // each wheel: no ledge
        const u = q ? rear : front, y1 = ground(x - s * u + c * e, z - c * u - s * e, mine.y), y0 = ground(x0 - s0 * u + c0 * e, z0 - c0 * u - s0 * e, mine.y), d = y1 - y0;
        if (Math.abs(d) > 0.26 && Math.abs(y1 - mine.y) > Math.abs(y0 - mine.y)) return false;
        if (Math.abs(d) > Math.abs(climb)) climb = d;
      }
    }
    return true;
  }
  /** Metres to the border of the player's world from the corner nearest to it. */
  function toEdge(x, z, h) {
    const b = col.border; if (!b) return 99; const far = b.distance(x, z); if (far > 4) return far;
    const s = Math.sin(h), c = Math.cos(h); let least = 99;
    for (let i = 0; i < 4; i++) { const u = i & 1 ? mine.hl : -mine.hl, e = i & 2 ? mine.hw : -mine.hw; least = Math.min(least, b.distance(x - s * u + c * e, z - c * u - s * e)); }
    return least;
  }
  const deepEnough = 1e-3; let why = '', stoppedBy = ''; // (for the test: what stopped it last)
  /** Is the box there no worse off than here? d0: how deep it stands now. */
  function allowed(x, z, h, dir, d0, f0) {
    const d = depth(x, z, h); if ((d > deepEnough && d > d0 - 1e-5) || (out.fixed > deepEnough && out.fixed > f0 - 1e-5)) { why = out.body < 0 ? col.boxOut.name ?? 'wall' : 'body' + O().kind[out.body]; return false; }
    if (toEdge(x, z, h) < 0.05 && toEdge(x, z, h) < toEdge(mine.x, mine.z, mine.h) - 1e-6) { P.edge(); out.nx = out.nz = 0; why = 'border'; return false; }
    if (!level(mine.x, mine.z, mine.h, x, z, h, dir)) { out.nx = out.nz = 0; why = 'ledge'; return false; }
    return true;
  }
  function put(x, z, h) { mine.x = x; mine.z = z; mine.h = h; }
  /** One small step of `ds` m along the wheels' way; false: something stopped it. */
  function advance(ds) {
    const s = Math.sin(mine.h), c = Math.cos(mine.h), dir = ds >= 0 ? 1 : -1, dh = (ds * Math.tan(steer)) / base, h = mine.h + dh; // (to the left over 0, both)
    const rx = mine.x - s * rear, rz = mine.z - c * rear, x = rx - s * ds + Math.sin(h) * rear, z = rz - c * ds + Math.cos(h) * rear, d0 = depth(mine.x, mine.z, mine.h), f0 = out.fixed;
    if (allowed(x, z, h, dir, d0, f0)) { put(x, z, h); return true; }
    stoppedBy = why; const nx = out.nx, nz = out.nz, body = out.body, kind = body < 0 ? -1 : O().kind[body], on = -(s * nx + c * nz) * dir; // under 0: against it
    if (kind >= 0 && kind < KIND.car) return false; // (nobody is pushed aside)
    if ((nx || nz) && on > -0.55) { // along it: aside, and the nose turns with it
      const d = depth(x, z, h) + 0.004, turn = clamp((nx * c - nz * s) * dir * 0.02, -0.02, 0.02), hs = h - turn;
      const qx = x + nx * d, qz = z + nz * d;
      const turned = allowed(qx, qz, hs, dir, d0, f0); if (turned || allowed(qx, qz, h, dir, d0, f0)) { put(qx, qz, turned ? hs : h); mine.v *= 1 + on * 0.12; return true; }
    }
    const sx = mine.x - s * ds, sz = mine.z - c * ds;
    if (Math.abs(dh) > 1e-5 && allowed(sx, sz, mine.h, dir, d0, f0)) { put(sx, sz, mine.h); return true; } // straight on: the tail had touched
    return false;
  }

  /** The most the car may do now, m/s, so that it stands before whoever is in its way: people, cyclists, animals, tables. */
  function before(dir) {
    const o = O(), s = Math.sin(mine.h), c = Math.cos(mine.h), bend = Math.tan(steer) / base, v = Math.max(1, Math.abs(mine.v)), far = 6 + (v * v) / (2 * DRIVE.stop) + v; let most = 99;
    for (let i = 0; i < o.count; i++) {
      const kind = o.kind[i]; if ((kind !== KIND.person && kind !== KIND.bike && kind !== KIND.other) || Math.abs(o.y[i] - mine.y) > STOREY) continue;
      if (bold && kind !== KIND.other && ctx.falls?.bowls(i)) continue; // (W is held: they go over)
      const dx = o.x[i] - mine.x, dz = o.z[i] - mine.z; if (dx * dx + dz * dz > (far + mine.hl) * (far + mine.hl)) continue;
      const f = (-dx * s - dz * c) * dir, r = dx * c - dz * s, vf = (-o.vx[i] * s - o.vz[i] * c) * dir, vr = o.vx[i] * c - o.vz[i] * s, R = Math.min(o.r[i], 1.2), gap = f - mine.hl - R;
      if (f < mine.hl * 0.6 || gap > far) continue;
      const t = Math.min(1.6, Math.max(0, gap) / v), arc = (-bend * f * f) / 2, w = mine.hw + R + 0.22;
      const here = Math.abs(r - arc) < w, then = Math.abs(r + vr * t - arc) < w; if (!here && !then && (r - arc) * (r + vr * t - arc) > 0) continue;
      const free = gap - DRIVE.gap + Math.min(0, vf * 0.4);
      most = Math.min(most, free <= 0 ? 0 : Math.sqrt(2 * DRIVE.stop * free) + clamp(vf, 0, 4) * 0.7);
    }
    return most;
  }

  let bold = false; // the pedal is down and it is fast: it does not brake for people
  // ---- driving -------------------------------------------------------------------------------------------------------------
  function step(dt) {
    const W = P.held('KeyW'), S = P.held('KeyS'), hand = P.held('Space'), quick = P.held('ShiftLeft') || P.held('ShiftRight'), side = (P.held('KeyA') ? 1 : 0) - (P.held('KeyD') ? 1 : 0), v0 = mine.v;
    let v = v0; const top = quick ? DRIVE.fast : DRIVE.top;
    if (noteT > 0) noteT -= dt; if (api.horn && !P.held('KeyH')) api.honk(false);
    if (W && !P.held('KeyE')) wantOut = false;
    const slow = (a) => { v = Math.abs(v) <= a * dt ? 0 : v - Math.sign(v) * a * dt; };
    let braking = false;
    if (wantOut) { slow(DRIVE.brake); braking = true; }
    else if (hand) { slow(DRIVE.hand); braking = v !== 0; }
    else if (W && !S) { if (v < -0.05) { slow(DRIVE.brake); braking = true; } else if (v < top) v = Math.min(top, v + DRIVE.push * (1.06 - (v / top) ** 2) * dt); else slow(2); }
    else if (S && !W) { if (v > 0.05) { slow(DRIVE.brake); braking = true; } else v = Math.max(-DRIVE.back, v - DRIVE.pushBack * dt); }
    else slow(DRIVE.roll + Math.abs(v) * 0.09);

    api.gas = (W && !S && v0 > -0.05) || (S && !W && v0 <= 0.05) ? 1 : 0; api.hard = quick; api.hand = hand && v0 !== 0; api.brake = braking && !hand ? 1 : 0;

    // the front wheels
    const most = Math.min(DRIVE.lock, Math.atan((base * DRIVE.grip) / Math.max(1, v * v))), want = side * most;
    steer += clamp(want - steer, -(side ? DRIVE.steerRate : DRIVE.steerBack) * dt * 0.5, (side ? DRIVE.steerRate : DRIVE.steerBack) * dt * 0.5); steer = clamp(steer, -DRIVE.lock, DRIVE.lock);
    if (Math.abs(steer) > most) steer += (Math.sign(steer) * most - steer) * damp(8, dt);

    // nobody in the way
    bold = W && !S && !hand && v > BOWL.from;
    wish = 0;
    if (v) { const m = before(Math.sign(v)); if (m < 0.6 && (W || S) && !braking) wish = Math.sign(v) * 1.2; if (Math.abs(v) > m) { braking ||= Math.abs(v) > m + 0.05; v = Math.sign(v) * (ctx.falls ? Math.max(m, Math.abs(v) - BOWL.ease * dt) : m); } }
    // the end of the world: a glide to a stop
    if (v) { const e = toEdge(mine.x, mine.z, mine.h); if (e < 6) { const a = mine.h, d = toEdge(mine.x - Math.sin(a) * v * 0.1, mine.z - Math.cos(a) * v * 0.1, a); if (d < e) { const m = Math.max(0.2, Math.sqrt(2 * 5 * Math.max(0, e - 0.1))); if (Math.abs(v) > m) v = Math.sign(v) * m; if (e < 1) P.edge(); } } }

    mine.v = v; const hWas = mine.h, go = v * dt, n = Math.max(1, Math.ceil(Math.abs(go) / DRIVE.step)); let hit = false;
    if (go) for (let i = 0; i < n && !hit; i++) {
      if (!advance(go / n)) { hit = true; break; }
      if (Math.abs(climb) > 0.06) { const m = climb > 0 ? DRIVE.kerb : DRIVE.kerb * 2; if (Math.abs(mine.v) > m) { cue('kerb'); kick += climb > 0 ? -0.25 : 0.18; mine.v = Math.sign(v) * m; break; } }
    }
    if (hit) { if (Math.abs(v) > 0.7) cue('bump', 0, 0, Math.abs(v)); kick += clamp(v * 0.05, -0.3, 0.3); mine.v = 0; } // a bump, and it stands
    shoved(dt);

    // how it holds itself
    acc += ((mine.v - v0) / dt - acc) * damp(9, dt); const turn = wrap(mine.h - hWas) / dt; api.turn = turn;
    const T = Math.min(dt, 0.05), w = 8.5, dip = clamp(-acc, -9, 9) * 0.0062, lean = clamp(-turn * mine.v, -7, 7) * 0.0085;
    dipV += ((dip - mine.dip) * w * w - 2 * 0.34 * w * dipV) * T + kick; kick = 0; mine.dip = clamp(mine.dip + dipV * T, -0.09, 0.09);
    leanV += ((lean - mine.lean) * w * w - 2 * 0.34 * w * leanV) * T; mine.lean = clamp(mine.lean + leanV * T, -0.09, 0.09);
    mine.roll = (mine.roll + (mine.v * dt) / BODIES[park.body[k]].wheels[0].r) % (Math.PI * 2); mine.steer = steer;
    mine.lights = (braking || (!mine.v && !W && !S) ? LIGHT.brake : 0) | (mine.v < -0.05 || (S && !W && mine.v <= 0) ? LIGHT.reverse : 0);
    stand(damp(16, dt));

    // the player sits in it, the view swings round behind it
    P.pos.set(mine.x, mine.y, mine.z); P.vel.set(-Math.sin(mine.h) * mine.v, -Math.cos(mine.h) * mine.v); P.yaw = mine.h;
    if (mine.v > 1.5 && P.lookIdle > DRIVE.wait) P.lookYaw += wrap(mine.h - P.lookYaw) * damp(DRIVE.follow * Math.min(2.2, 0.6 + mine.v * 0.16), dt);
    else if (P.lookIdle > DRIVE.wait) P.lookYaw += wrap(mine.h - hWas) * 0.8;

    // E: brake, then get out; held: back onto the street
    if (P.held('KeyE')) { heldT += dt; if (heldT > DRIVE.rescue && heldT < 90) { heldT = 99; wantOut = false; rescue(); } } else { if (wantOut && Math.abs(mine.v) < 0.05) getOut(); heldT = 0; }
  }
  /** On its wheels: height and slope from the ground under them. */
  function stand(e) {
    const s = Math.sin(mine.h), c = Math.cos(mine.h), w = mine.hw - 0.15; let f = 0, r = 0;
    for (let i = -1; i < 2; i += 2) { f += ground(mine.x - s * front + c * w * i, mine.z - c * front - s * w * i, mine.y) / 2; r += ground(mine.x - s * rear + c * w * i, mine.z - c * rear - s * w * i, mine.y) / 2; }
    const slope = (f - r) / base, y = f - slope * front; mine.slope += (slope - mine.slope) * e; mine.y += (y - mine.y) * e;
  }
  /** A tram does not stop for a car on its rails: it is pushed off them. Out of anything else that came too close, slowly. */
  function shoved(dt) {
    const d = depth(mine.x, mine.z, mine.h, false), f0 = out.fixed; if (d < 0.01) return;
    const b = out.body, o = O(); if (b < 0 && d < 0.05) return;
    const speed = b >= 0 ? Math.sqrt(o.vx[b] ** 2 + o.vz[b] ** 2) : 0; if (b >= 0 && o.kind[b] !== KIND.train && speed > 0.3 && d < 0.3) return;
    if (b >= 0 && o.kind[b] === KIND.train && speed > 0.3) { offTrack(b, d, f0, speed, dt); return; }
    const q = Math.min(d + 0.01, (speed * 1.3 + 0.8) * dt), nx = out.nx, nz = out.nz, x = mine.x + nx * q, z = mine.z + nz * q;
    if (depth(x, z, mine.h, false) < d && out.fixed <= Math.max(f0, deepEnough) && toEdge(x, z, mine.h) > 0 && Math.abs(ground(x, z, mine.y) - mine.y) < 0.4) { put(x, z, mine.h); mine.v *= 0.8; }
  }

  /** The nearest place where the car stands free of the train and of all else, along the track or as it is. */
  function squeeze(along) {
    for (let r = 0.5; r < 9; r += 0.5) for (let k = 0; k < 16; k++) for (let q = 0; q < 2; q++) {
      const x = mine.x + Math.cos(k * Math.PI / 8) * r, z = mine.z + Math.sin(k * Math.PI / 8) * r, h = q ? mine.h : along, y = ground(x, z, mine.y);
      if (Math.abs(y - mine.y) > 0.4 || toEdge(x, z, h) < 0.05 || depth(x, z, h, false) > deepEnough) continue;
      put(x, z, h); mine.v = 0; return true;
    }
    return false;
  }

  /**
   * Before a train that runs: ahead with it, and meanwhile to the side where there is room beside the track, the car turned along
   * the rails. Straight ahead alone ends at the next pole or fence. Where neither side has room it is kept in the middle of the
   * track, where the train itself fits past everything; and what is wedged in all the same goes back onto the street, as with E held.
   */
  let stuckT = 0;
  function offTrack(b, d, f0, speed, dt) {
    const o = O(), ax = o.vx[b] / speed, az = o.vz[b] / speed, rx = -az, rz = ax, tx = o.x[b], tz = o.z[b], nx = out.nx, nz = out.nz; // ahead, and to its right
    const lat = (mine.x - tx) * rx + (mine.z - tz) * rz, fits = o.hw[b] + mine.hw + 0.12, along = Math.atan2(-ax, -az), turn = wrap((along - mine.h) * 2) / 2; // (either way round)
    let goal = 0, side = 0; const h1 = mine.h + turn;
    for (let u = 0; u < 7 && !side; u++) for (let q = 0; q < 2; q++) {
      const sd = (lat < 0) === !q ? -1 : 1, l = sd * (fits + u * 0.3), x = mine.x + rx * (l - lat), z = mine.z + rz * (l - lat);
      if (Math.abs(ground(x, z, mine.y) - mine.y) > 0.4 || toEdge(x, z, h1) < 0.05) continue; const f = footing(mine.x, mine.y, mine.z);
      if (depth(x, z, h1, false) > deepEnough || col.between?.(mine.x, mine.z, x, z, f + 0.2, f + 1.5)) continue; goal = l; side = sd; break;
    }
    const front = nx * ax + nz * az > 0.5, q = Math.min(d + 0.01, (speed * 1.3 + 0.8) * dt), w = clamp(goal - lat, -SHOVE.aside * dt, SHOVE.aside * dt), t = clamp(turn, -SHOVE.turn * dt, SHOVE.turn * dt);
    const px = front ? ax * q : nx * q, pz = front ? az * q : nz * q;
    const back = clamp(-lat, -SHOVE.aside * dt, SHOVE.aside * dt);
    for (let i = 0; i < 6; i++) { // all of it; without the turn; ahead and to the middle, past a pole; ahead alone; only aside
      const g = i > 3 ? 0 : 1, e = i === 2 ? back : i === 3 ? 0 : w, x = mine.x + px * g + rx * e, z = mine.z + pz * g + rz * e, h = mine.h + (i === 1 || i === 3 || i === 5 ? 0 : t);
      if (depth(x, z, h, false) < d + (g ? 0 : speed * dt) && out.fixed <= Math.max(f0, SHOVE.brush) && toEdge(x, z, h) > 0 && Math.abs(ground(x, z, mine.y) - mine.y) < 0.4) { put(x, z, h); mine.v *= 0.8; break; }
    }
    stuckT = d > SHOVE.wedged ? stuckT + dt : 0; if (stuckT > 0.25) { stuckT = 0; if (!squeeze(along)) rescue(); }
  }

  // ---- in and out ------------------------------------------------------------------------------------------------------------
  const spot = { k: -1, d: 0 };
  const mayDrive = (i) => park.type[i] < 4 && !D.fixed(i) && park.x[i] !== GONE && !(park.type[i] === 0 && D.bits(i) & VAR.rack);
  /** The parked car whose side is within reach. */
  function nearest() {
    spot.k = -1; spot.d = DRIVE.reach; if (!P.still || player.byBike) return;
    const { x, z } = P.pos;
    for (let i = 0; i < park.n; i++) {
      const dx = x - park.x[i]; if (dx > 5 || dx < -5) continue; const dz = z - park.z[i]; if (dz > 5 || dz < -5) continue;
      const s = Math.sin(park.h[i]), c = Math.cos(park.h[i]), f = -dx * s - dz * c, r = dx * c - dz * s, qf = clamp(f, -park.hl[i], park.hl[i]), qr = clamp(r, -park.hw[i], park.hw[i]), d = Math.sqrt((f - qf) ** 2 + (r - qr) ** 2);
      if (d >= spot.d || !mayDrive(i) || Math.abs(ground(park.x[i], park.z[i], P.pos.y) - P.pos.y) > 0.7) continue;
      const fy = footing(x, P.pos.y, z), nx = park.x[i] - s * qf + c * qr, nz = park.z[i] - c * qf - s * qr; if (d > 0.05 && col.between?.(x, z, nx, nz, fy + 0.2, fy + 1.4)) continue; // not through a fence
      spot.k = i; spot.d = d;
    }
  }
  function getIn(i) {
    const B = BODIES[park.body[i]]; k = i; front = B.wheels[0].u; rear = B.wheels[1].u; base = front - rear;
    if (!homes.has(i)) homes.set(i, { x: park.x[i], z: park.z[i], h: park.h[i], y: ground(park.x[i], park.z[i], P.pos.y), slope: park.py[i], steer: park.steer[i] });
    mine.k = i; put(park.x[i], park.z[i], park.h[i]); mine.v = 0; mine.hl = park.hl[i]; mine.hw = park.hw[i]; mine.y = ground(mine.x, mine.z, P.pos.y); mine.dip = mine.lean = 0; mine.slope = park.py[i]; mine.roll = 0; mine.driver = false;
    api.gas = api.brake = 0; api.hand = api.hard = false; steer = park.steer[i]; acc = dipV = leanV = kick = heldT = noteT = 0; wantOut = false; mine.on = true; D.take(i);
    stand(1); P.pos.set(mine.x, mine.y, mine.z); P.vel.set(0, 0); P.yaw = mine.h; zoomWas = P.zoom; P.zoom = Math.max(P.zoom, DRIVE.boom); api.turn = 0;
  }
  /** Free ground for somebody at (x, z), who comes from the car's side at (sx, sz)? */
  function free(x, z, sx, sz) {
    const y = ground(x, z, mine.y), f = footing(x, y, z), o = O(); if (Math.abs(y - mine.y) > 0.55 || (col.border && col.border.distance(x, z) < 0.4) || places?.railSlack?.(x, z) < 0.2) return false;
    if (!col.isFree(x, z, 0.35, f, f + 1.8) || col.between?.(sx, sz, x, z, f + 0.2, f + 1.6)) return false;
    for (let i = 0; i < o.count; i++) {
      if (o.open[i] === DRIVEN || o.kind[i] === KIND.player || Math.abs(o.y[i] - y) > STOREY) continue;
      for (let t = 0; t < 1.6; t += 0.5) { // nor in the way of what comes
        const dx = x - o.x[i] - o.vx[i] * t, dz = z - o.z[i] - o.vz[i] * t, s = Math.sin(o.heading[i]), c = Math.cos(o.heading[i]), a = -dx * s - dz * c, b = dx * c - dz * s, L = o.box[i] ? o.hl[i] : 0, W = o.box[i] ? o.hw[i] : 0, r = 0.4 + (o.box[i] ? 0 : o.r[i]);
        const ea = a - clamp(a, -L, L), eb = b - clamp(b, -W, W); if (ea * ea + eb * eb < r * r) return false;
        if (Math.abs(o.vx[i]) + Math.abs(o.vz[i]) < 0.3) break;
      }
    }
    return true;
  }
  const say = (text) => { note = text; noteT = 2.5; };
  const door = { x: 0, z: 0 };
  /** The driver's door, a little farther back, the other side, before and behind. */
  function findDoor() {
    const s = Math.sin(mine.h), c = Math.cos(mine.h), at = seats[park.body[k]] ? -(seats[park.body[k]].back + seats[park.body[k]].front) / 2 : 0;
    const test = (u, e, su, se) => { door.x = mine.x - s * u + c * e; door.z = mine.z - c * u - s * e; return free(door.x, door.z, mine.x - s * su + c * se, mine.z - c * su - s * se); };
    for (const sd of [LEFT, RIGHT]) for (const du of [0, -0.7, 0.7, -1.4]) for (const e of [0.45, 0.75]) if (test(at + du, sd * (mine.hw + e), at + du, sd * mine.hw)) return true;
    return test(-mine.hl - 0.55, 0, -mine.hl, 0) || test(mine.hl + 0.55, 0, mine.hl, 0);
  }
  function leave() {
    if (!mine.on) return; api.honk(false);
    mine.on = false; mine.v = 0; D.leave(k, mine.x, mine.z, mine.h, mine.y, mine.slope, steer);
    P.vel.set(0, 0); P.zoom = zoomWas; if (shown) { shown.position.set(0, 0, 0); shown = null; } seated?.setPose('auto'); seated = null; wantOut = false; k = -1;
    if (places?.railSlack && onRails()) back(mine.k);
  }
  function onRails() { const s = Math.sin(mine.h), c = Math.cos(mine.h); for (let u = -1; u < 2; u++) if (places.railSlack(mine.x - s * u * mine.hl, mine.z - c * u * mine.hl) < mine.hw * 0.7) return true; return false; }
  function getOut() {
    wantOut = false;
    if (places?.railSlack && onRails()) return say(HINT_RAILS);
    if (!findDoor()) return say(HINT_FULL);
    const { x, z } = door, h = mine.h, y = ground(x, z, mine.y); leave(); P.pos.set(x, y, z); P.yaw = h;
  }
  /** Car i stands where it was parked at first, if that place is still free. */
  function back(i) {
    const h = homes.get(i); if (!h) return false;
    for (let j = 0; j < D.own.n; j++) if ((D.own.x[j] - h.x) ** 2 + (D.own.z[j] - h.z) ** 2 < 25 && (D.own.x[j] !== park.x[i] || D.own.z[j] !== park.z[i])) return false;
    D.leave(i, h.x, h.z, h.h, h.y, h.slope, h.steer); return true;
  }
  const lane = {}, at = {};
  /** Does something drive towards (x, z), there within three seconds? */
  function coming(x, z) {
    const o = O(); for (let i = 0; i < o.count; i++) { if (o.kind[i] < KIND.car || o.kind[i] > KIND.train || o.open[i] === DRIVEN) continue; const v = Math.sqrt(o.vx[i] ** 2 + o.vz[i] ** 2), r = 5 + o.hl[i] + v * 3, dx = x - o.x[i], dz = z - o.z[i]; if (v > 0.4 && dx * dx + dz * dz < r * r && dx * o.vx[i] + dz * o.vz[i] > -4 * v) return true; }
    return false;
  }
  /** Held E: onto the nearest free piece of a lane, facing the way it goes. */
  function rescue() {
    const L = net.lanes, x0 = mine.x, z0 = mine.z, h0 = mine.h, y0 = mine.y; let best = 1e9, bx = 0, bz = 0, bh = 0, by = 0;
    for (let i = 0; i < L.length; i++) {
      if (L[i].width < 2.6 || L[i].layer < 0) continue;
      for (let s = 4; s < L[i].length - 4; s += 4) {
        net.sampleLane(i, s, at); const d = (at.x - x0) ** 2 + (at.z - z0) ** 2; if (d >= best || d < 4 || d > 150 * 150) continue;
        if (coming(at.x, at.z)) continue; const y = ground(at.x, at.z, y0); if (Math.abs(y - y0) > 3 || toEdge(at.x, at.z, at.heading) < 1) continue;
        mine.y = y; const ok = depth(at.x, at.z, at.heading) <= 0 && level(at.x, at.z, at.heading, at.x, at.z, at.heading, 1) && !(places?.railSlack?.(at.x, at.z) < 1.5); mine.y = y0;
        if (ok) { best = d; bx = at.x; bz = at.z; bh = at.heading; by = y; }
      }
    }
    if (best < 1e9) { put(bx, bz, bh); mine.y = by; mine.v = 0; steer = 0; stand(1); P.pos.set(bx, mine.y, bz); P.lookYaw += wrap(bh - h0); }
  }
  /** Now and then: a car left where others drive goes home when nobody looks. */
  function tidy() {
    const l = park.left; if (!l) return;
    for (let q = l.length - 1; q >= 0; q--) {
      const i = l[q], x = park.x[i], z = park.z[i], h = homes.get(i); if (!h || (x === h.x && z === h.z)) continue;
      if ((x - P.pos.x) ** 2 + (z - P.pos.z) ** 2 < DRIVE.home ** 2 || (h.x - P.pos.x) ** 2 + (h.z - P.pos.z) ** 2 < 60 ** 2) continue;
      if (ctx.culling?.sphereVisible?.(x, 1, z, 3) || ctx.culling?.sphereVisible?.(h.x, 1, h.z, 3)) continue;
      if (net.nearestLane(x, z, lane) && lane.dist < net.lanes[lane.lane].width / 2 + park.hw[i] - 0.2) back(i);
    }
  }

  const api = {
    get on() { return mine.on; }, keys: new Set(['Space', 'KeyH']), eye: DRIVE.eye, turn: 0, horn: false, gas: 0, brake: 0, hand: false, hard: false, // (what the pedals do: src/sound.js)
    get h() { return mine.h; }, /** m/s; also what he would drive if nobody stood there: those go out of the way. */ get v() { return Math.abs(mine.v) < Math.abs(wish) ? wish : mine.v; }, get hl() { return mine.hl; }, get hw() { return mine.hw; }, get y() { return mine.y; }, get k() { return mine.k; }, get steer() { return steer; },
    get hint() { return noteT > 0 ? note : !wantOut && Math.abs(mine.v) < 0.3 ? HINT_OUT : ''; },
    press() { wantOut = true; heldT = 0; }, /** The horn, as long as H is held; which one: src/horns.js, by the car (`k`). */ honk(on = true) { if (on !== api.horn) { api.horn = on; cue('horn', mine.x, mine.z, on ? 1 : 0); } }, step, leave, rescue,
    /** The figure on the driver's seat: src/character.js sits it on a bench 0.45 m high. */
    sit(visual) {
      const s = seats[park.body[k]]; if (!s) return; shown = visual; const who = player.character; if (who && who !== seated) { who.setPose('sit'); seated = who; }
      visual.position.set(s.x, s.top - 1.32 * (who ? who.height / 1.75 : 1), (s.back + s.front) / 2 + 0.06);
    },
    body(o) { o.addBox(mine.x, mine.z, mine.h, mine.hl, mine.hw, -Math.sin(mine.h) * api.v, -Math.cos(mine.h) * api.v, KIND.car, mine.y, DRIVEN); },
    /** For src/falls.js: m/s that it really goes; whoever it hits takes some of that. */ get speed() { return mine.v; }, lose(k, by) { mine.v = Math.sign(mine.v) * Math.max(0, Math.abs(mine.v) * k - by); kick -= 0.12; },
  };
  player.setCar((inner) => { P = inner; return api; });
  player.setInteract({
    get hint() { if (mine.on) return ''; if (++frames % 300 === 0) tidy(); nearest(); return spot.k >= 0 ? HINT_IN : ''; },
    get distance() { return spot.d; },
    act() { if (mine.on) return false; nearest(); if (spot.k < 0) return false; getIn(spot.k); return true; },
  });
  return { car: api, get inner() { return P; }, depth: (x, z, h) => depth(x, z, h), before, tidy, get stoppedBy() { return stoppedBy; }, stats: () => (mine.on ? `driving ${(mine.v * 3.6).toFixed(0)} km/h` : `${park.left?.length ?? 0} cars moved`) };
}
