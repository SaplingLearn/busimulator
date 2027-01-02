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
// What it runs into gives it a blow (src/impact.js): along the way out of it, at the point where they touch, by the masses of both. That
// leaves it with a speed along its wheels (mine.v), one across them (`slip`, to the right) and a turning of its own (`spin`), which the tyres
// take away again within a second. What it has hit moves too: src/loose.js.
//
// src/traffic.js draws it (`driven.mine`, with the other vehicles: no draw call of its own) and keeps the list of parked cars;
// src/life-core.js tells the two simulations of it. Nothing is allocated from picture to picture.
import { Matrix4 } from 'three';
import { DRIVEN, KIND, STOREY } from './obstacles.js';
import { GONE } from './life-core.js';
import { footing } from './land.js';
import { HIT } from './falls.js';
import { cue } from './sound-cue.js';
import { BACK, brakeAt, carPace, createMotor, steerMost, steerSpeed, DRIFT, createTail } from './car-pace.js';
import { BODIES, LIGHT, VAR, WHEEL_TILT, wheelTurn } from './vehicles.js';
import { modelOf } from './car-models.js';
import { AIR, createFlight } from './flying-car.js';
import { createLoose, weightOf } from './loose.js';
import { IMPACT, contact, meet, meetRound, stepsFor } from './impact.js';
import { REFERENCE_HEIGHT, cabinOf, climbTime, doorAt, entryOf } from './character.js';

export const DRIVE = {
  reach: 1.3,                    // m from the car's side: E takes it
  // (how fast it goes, brakes and turns: one row a kind in src/car-pace.js)
  hand: 7,                       // m/s^2: Space
  lock: 0.75,                    // rad the front wheels turn at most; the faster, the less (steerMost)
  steerRate: 2.4, steerBack: 4.5, // 1/s: how fast the wheels follow the keys, and straighten
  held: 1.2,                     // m/s at most while it pushes and nothing gives way
  stop: 9, gap: 0.45,            // m/s^2 and m kept to whoever is in the way
  rise: 0.34, drop: 0.4,         // m the ground may rise or fall between wheel and bumper: a kerb and a steep ramp, not a stair
  step: 0.14,                    // m: the box is tried this often on its way
  boom: 7.2, eye: 1.5,           // m: the camera
  follow: 1.0, wait: 0.9,        // 1/s it swings behind the car; s after the player last turned it
  rescue: 1.1,                   // s that E is held: back onto the street
  look: 0.7, patience: 3,         // getting out: so far through (1 seated, 0 out) he looks who comes, and waits so many s at most
  enter: 1.3, exit: 1.15, across: 0.45, // s: in through the driver's door, out; so much more through the other one
  walk: 2.7, jog: 4.2, most: 8.5, // m/s round the car to the door, when it is far, and m that is at most
  open: 1.15, narrow: 0.5,       // rad: a door opens so far, where there is room; with less than the second he takes the other one
  hurry: 3.6,                    // times as fast after W or another E
  home: 160,                     // m: a car left in a lane is back at its old place once the player is so far away and does not see it
};
/**
 * A wheel goes over a kerb: a thump, never a wall. What it costs is paid by each wheel, square to the edge: the lift itself is next to nothing (the slope between
 * the axles takes it), the tyre and the spring swallow the rest.
 */
const KERB = {
  least: 0.06, high: 0.15,       // m in one small step: less is a ramp; as high as they are
  each: 0.011, fast: 0.0005,     // share of its speed for each wheel, and more for every m/s straight at the edge
  down: 0.4,                     // going down it costs so much of that
  wheel: 0.335,                  // m: a smaller wheel than this pays more, a larger one less
  walk: 2.5, hold: 0.25,         // m/s: below the first it is held back for a moment, by up to so much an axle
  again: 2,                      // m: the same wheel on the same edge again so soon pays less: it runs along it
  ease: 9,                       // 1/s: how soon the speed is gone, softly
  tip: 0.09,                     // rad/s a wheel's knock gives the body
  hop: 0.42, from: 9, full: 26,  // m/s upwards for each wheel, from so fast straight at it on, and all of it
  quiet: 0.3, soft: 0.25,        // s between two thumps of one axle; so faint is none
};
const SPIN = 3.5; // rad/s: no blow in the air turns it faster
const BOWL = { from: HIT.bold, touch: HIT.car, ease: HIT.carEase };
const SHOVE = { aside: 3.2, turn: 2.2, brush: 0.1, wedged: 0.5 }; // before a tram: m/s to the side, rad/s, m into a post on the way, m in the tram for a quarter of a second: it is put onto the street
const HINT_OUT = 'F · get out · E · horn (twice: its tune)', HINT_WINGS = `${HINT_OUT} · Space twice · fly`, HINT_FULL = 'No room to get out here · hold F: back onto the street', HINT_RAILS = 'Not on the tracks';
const ROOFS = [1.75, 1.75, 1.75, 1.5, 3.2, 3.6, 1.2]; // m, by KIND
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, damp = (r, dt) => 1 - Math.exp(-r * dt);
const EYES_DOWN = 0.07; // rad: how one looks out over the bonnet
const LEFT = -1, RIGHT = 1, DRIVES = 0, PLANS = 1, WALKS = 2, ENTERS = 3, LEAVES = 4;

export function createDriving(ctx, { traffic, people = null }) {
  const player = ctx.player, col = { ...ctx.collision, ...(ctx.collision.forPlayer ?? {}) }, D = traffic?.driven; if (!player?.setCar || !D || !col.boxDepth) return null;
  const { park, mine } = D, net = ctx.roadnet, places = people?.places ?? null, O = () => ctx.obstacles;
  const ground = (x, z, from) => (player.groundAt ? player.groundAt(x, z, from) : 0);
  const homes = new Map(); // of the cars taken: where they were parked
  let P = null;            // the inside of src/player.js
  const motor = createMotor(), tail = createTail(), HOW = { gas: 0, hard: false, hand: false, wet: 0, both: false, turning: 0 }; let footT = 0; // the motor and its gears (src/sound.js plays the same one); s the brake has been pressed
  let tall = 1.5, longer = 0; // m: how high what it runs into may begin; how much longer it is than a car
  let k = -1, base = 2.7, front = 1.4, rear = -1.3; // the axles, m before the middle
  let steer = 0, acc = 0, dipV = 0, leanV = 0, kick = 0, wish = 0, wantOut = false, heldT = 0, note = '', noteT = 0, zoomWas = 5, stage = DRIVES, shown = null, seated = null, frames = 0;

  // ---- what is in the way -----------------------------------------------------------------------------------------------
  const loose = createLoose(ctx, { D, mine, col, ground, places, homes, over: (k) => passes(k) }), LB = loose.B, ME = loose.ME, hitC = Object.assign(contact(), { j: -1, o: -1, ux: 0, uz: 0 }); // what moves because he has run into it
  let slip = 0, spin = 0; // m/s across its wheels, to the right, and rad/s to the left that no steering wheel asked for: after a blow
  const out = { nx: 0, nz: 0, body: -1, fixed: 0, j: -1 }; // fixed: the same for what is built alone; j: one of the loose ones
  let late = 0; // s since the last picture, while he drives through this one: so far have the others driven on
  /** m over its feet: the roof of body i of ctx.obstacles (from there on a flying car is over it). */
  function roof(i) { const o = O(), id = o.id[i], kind = o.kind[i]; return kind === KIND.car && id ? BODIES[id > 0 ? park.body[id - 1] : D.bodyOf(-id - 1)]?.hei ?? ROOFS[kind] : ROOFS[kind]; }
  /** Is body i over or under him? */
  const passes = (i) => { const y = O().y[i]; return mine.wings ? mine.y > (y || 0) + roof(i) - AIR.onto || mine.y + AIR.high < y : Math.abs(y - mine.y) > STOREY; };
  /** How deep the box, put there, stands in walls and bodies; the way out of the deepest in `out`. soft: people count too. */
  function depth(x, z, h, soft = true) {
    const f = footing(x, mine.y, z); let worst = col.boxDepth(x, z, h, mine.hl, mine.hw, f + 0.2, f + tall, !!mine.wings);
    out.body = out.j = -1; out.fixed = worst; if (worst > 0) { out.nx = col.boxOut.nx; out.nz = col.boxOut.nz; }
    const o = O(), sn = Math.sin(h), cs = Math.cos(h), hl = mine.hl, hw = mine.hw, R = Math.sqrt(hl * hl + hw * hw);
    for (let i = 0; i < o.count; i++) {
      const l = late && (o.kind[i] === KIND.car || o.kind[i] === KIND.bus) ? late : 0, dx = o.x[i] + o.vx[i] * l - x, dz = o.z[i] + o.vz[i] * l - z, r = R + o.r[i]; if (dx * dx + dz * dz > r * r || o.open[i] === DRIVEN || (o.id[i] && loose.n && loose.skip(i)) || passes(i)) continue;
      const kind = o.kind[i]; if (kind === KIND.player || (kind < KIND.car && (!soft || (Math.sqrt(mine.v * mine.v + slip * slip) >= BOWL.touch && ctx.falls?.bowls(i))))) continue; // (who is hit falls over: src/falls.js)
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
    if (loose.n && mine.on) { const d = loose.deep(ME, x, z, h, hitC, worst); if (d > worst) { worst = d; out.nx = hitC.nx; out.nz = hitC.nz; out.body = -1; out.j = hitC.j; } }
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
  const flight = createFlight(ctx, { mine, park, col, depth, hits: inAir(), onRails: () => !!places?.railSlack && onRails(), inner: () => P, say: (t) => say(t) });
  const deepEnough = 1e-3; let why = '', stoppedBy = ''; // (for the test: what stopped it last)
  /** Is the box there no worse off than here? d0: how deep it stands now. */
  function allowed(x, z, h, dir, d0, f0) {
    const d = depth(x, z, h); if ((d > deepEnough && d > d0 - 1e-5) || (out.fixed > deepEnough && out.fixed > f0 - 1e-5)) { why = out.j >= 0 ? 'loose' : out.body < 0 ? col.boxOut.name ?? 'wall' : 'body' + O().kind[out.body]; return false; }
    if (toEdge(x, z, h) < 0.05 && toEdge(x, z, h) < toEdge(mine.x, mine.z, mine.h) - 1e-6) { P.edge(); out.nx = out.nz = 0; out.body = out.j = -1; why = 'border'; return false; }
    if (!level(mine.x, mine.z, mine.h, x, z, h, dir)) { out.nx = out.nz = 0; out.body = out.j = -1; why = 'ledge'; return false; }
    return true;
  }
  const EDGE = { owed: 0.5, odo: 0.5, hopV: 0.5, cant: 0.5, time: 0.5 }, from = new Float64Array(3), lastAt = new Float64Array(4), thumpT = new Float64Array(2); let tread = 1; // m/s that kerbs still take; m driven; the body over its wheels, m/s; how the ground leans, rad (numbers written in every step: in an object that began with fractions V8 writes them in place); how much its wheels pay; where each wheel met the last one, when each axle was heard
  const leaves = () => { from[0] = mine.x; from[1] = mine.z; from[2] = mine.h; };
  /** From where it was at leaves() to where it stands now, in T seconds, `far` m on in this picture, a wheel went up or down an edge: what that does to the body, and how many m/s it costs. */
  function bumped(T, far) {
    const odo = EDGE.odo + far, x0 = from[0], z0 = from[1], h0 = from[2], s0 = Math.sin(h0), c0 = Math.cos(h0), s = Math.sin(mine.h), c = Math.cos(mine.h), w = mine.hw - 0.12; let costs = 0;
    for (let q = 0; q < 2; q++) {
      let loud = 0; const u = q ? rear : front; for (let i = 0; i < 2; i++) {
        const e = i ? w : -w, xa = x0 - s0 * u + c0 * e, za = z0 - c0 * u - s0 * e, xb = mine.x - s * u + c * e, zb = mine.z - c * u - s * e, d = ground(xb, zb, mine.y) - ground(xa, za, mine.y), dx = xb - xa, dz = zb - za, m = Math.sqrt(dx * dx + dz * dz);
        if (Math.abs(d) < KERB.least || m < 1e-5) continue;
        let nx = 0, nz = 0; for (let a = 0.5; a < 32; a++) { const p = Math.cos(a * Math.PI / 16), r = Math.sin(a * Math.PI / 16), g = ground((xa + xb) / 2 + p * 0.3, (za + zb) / 2 + r * 0.3, mine.y); nx += p * g; nz += r * g; } // (square to the edge)
        const l = Math.sqrt(nx * nx + nz * nz), sq = l > 1e-6 ? Math.min(1, Math.abs(nx * dx + nz * dz) / (l * m)) : 1, v = m / T, at = v * sq, up = d > 0, k = q * 2 + i, size = Math.min(1.5, Math.abs(d) / KERB.high) * (1 - Math.exp((lastAt[k] - odo) / KERB.again)); lastAt[k] = odo;
        const a = size * sq * (0.3 + 0.7 * sq), b = size * (0.35 + 0.65 * sq) * (up ? 1 : -0.7) * KERB.tip * (0.4 + Math.min(1.6, at / 12));
        costs += a * (v * (KERB.each + KERB.fast * at) * tread * (up ? 1 : KERB.down) + (up ? Math.max(0, 1 - v / KERB.walk) * KERB.hold * 0.5 : 0));
        kick += q ? b : -b; leanV += i ? b : -b; EDGE.hopV = Math.min(1.8, EDGE.hopV + size * sq * KERB.hop * clamp((at - KERB.from) / (KERB.full - KERB.from), 0, 1) * (up ? 1 : 0.5));
        loud = Math.max(loud, size * (0.4 + 0.6 * sq) * Math.min(1.1, 0.4 + at / 14) * (up ? 1 : 0.7));
      }
      if (loud > KERB.soft && EDGE.time - thumpT[q] > KERB.quiet) { cue('kerb', 0, 0, loud); thumpT[q] = EDGE.time; } // (one for each axle)
    }
    return costs;
  }
  let course = 0; // 1/m: how the way bends, for who stands in it
  function put(x, z, h) { mine.x = x; mine.z = z; mine.h = h; }
  /** One small step of T seconds, `ds` m along the wheels' way and what is left of a blow on top; false: something stopped it. */
  function advance(ds, T = 0) {
    const way = mine.h - tail.angle, s = Math.sin(way), c = Math.cos(way), s0 = Math.sin(mine.h), c0 = Math.cos(mine.h), dir = ds >= 0 ? 1 : -1, slips = slip !== 0 || spin !== 0, dh = ds * tail.bend(steer, base), hb = mine.h + dh, h = hb + spin * T; // (to the left over 0, both; way: where it goes, which is not where it points while the tail is out)
    const rx = mine.x - s0 * rear, rz = mine.z - c0 * rear, x = rx - s * ds + Math.sin(hb) * rear + c0 * slip * T, z = rz - c * ds + Math.cos(hb) * rear - s0 * slip * T, d0 = depth(mine.x, mine.z, mine.h), f0 = out.fixed;
    if (allowed(x, z, h, dir, d0, f0)) { put(x, z, h); if (slips) turned(spin * T); else tail.went(dh, T, mine.v); return true; }
    stoppedBy = why; const nx = out.nx, nz = out.nz, body = out.body, j = out.j, kind = body < 0 ? -1 : O().kind[body], on = -(s * nx + c * nz) * dir; // under 0: against it
    if (kind >= 0 && kind < KIND.car) { slip = spin = 0; return false; } // (nobody is pushed aside)
    if (!nx && !nz) { // a ledge, the end of the world: straight on, or along it as along a wall, the nose a little to this side or to that
      slip = spin = 0; const a = Math.min(0.02, Math.abs(ds) * 0.4); for (let q = 0; q < 3; q++) { const e = q ? (q > 1 ? a : -a) : 0, x1 = mine.x - Math.sin(way + e) * ds, z1 = mine.z - Math.cos(way + e) * ds; if (allowed(x1, z1, mine.h + e, dir, d0, f0)) { put(x1, z1, mine.h + e); tail.angle *= 0.6; return true; } } return false;
    }
    const blown = T ? struck(x, z, h, nx, nz, body, j) : 0; if (blown) { // a blow: what is left of this step it stands, as near as it gets
      for (let q = 0.5; q > 0.2; q /= 2) { const x1 = mine.x + (x - mine.x) * q, z1 = mine.z + (z - mine.z) * q, h1 = mine.h + (h - mine.h) * q; if (Math.abs(ds) > 0.02 && allowed(x1, z1, h1, dir, d0, f0)) { put(x1, z1, h1); return true; } }
      if (blown > IMPACT.quiet || on <= -0.55) return true;
    }
    tail.angle *= 0.6; // it only leans on it: along it, aside, and the nose turns with it
    if (on > -0.55) {
      const d = depth(x, z, h) + 0.004, turn = clamp((nx * c - nz * s) * dir * 0.02, -0.02, 0.02), hs = h - turn;
      const qx = x + nx * d, qz = z + nz * d;
      const turned = allowed(qx, qz, hs, dir, d0, f0); if (turned || allowed(qx, qz, h, dir, d0, f0)) { put(qx, qz, turned ? hs : h); mine.v *= 1 + on * 0.12; return true; }
    }
    const sx = mine.x - s * ds, sz = mine.z - c * ds;
    if (Math.abs(h - mine.h) > 1e-5 && allowed(sx, sz, mine.h, dir, d0, f0)) { put(sx, sz, mine.h); spin = 0; return true; } // straight on: the tail had touched
    if (slips) { slip = spin = 0; return true; } return blown > 0;
  }
  /** It has turned by `a` under its own speed: that stays where it was pointing, so along the wheels and across them it is another one now. */
  function turned(a) { const c = Math.cos(a), s = Math.sin(a), v = mine.v; mine.v = v * c - slip * s; slip = slip * c + v * s; }
  /** What the tyres do about it: together no more than they hold sideways. */
  function grips(T) {
    const arm = base / 2, y = spin * arm, q = Math.sqrt(slip * slip + y * y), a = motor.kind.grip * T; if (q <= a * 0.5 || q < 0.02) { slip = spin = 0; return; }
    slip -= (slip / q) * Math.min(a, Math.abs(slip)); const b = a * ((arm * arm) / ((mine.hl * mine.hl + mine.hw * mine.hw) / 3)) * (Math.abs(y) / q); spin = Math.abs(y) <= b ? 0 : spin - (Math.sign(spin) * b) / arm;
  }
  /** Him as a body, and back: speed along him, across him (what is left of a blow, and his own while the tail is out), turning. The rear wheels only roll, so the middle goes sideways in a bend. */
  function asBody() {
    if (flight.on) { const V = flight.velocity; LB.x[ME] = mine.x; LB.z[ME] = mine.z; LB.h[ME] = mine.h; LB.vx[ME] = V.x; LB.vz[ME] = V.z; LB.w[ME] = flight.spin; return; }
    const s = Math.sin(mine.h), c = Math.cos(mine.h), a = tail.angle, v = mine.v * Math.cos(a), w = mine.v * tail.bend(steer, base), r = slip + mine.v * Math.sin(a) + w * rear;
    LB.x[ME] = mine.x; LB.z[ME] = mine.z; LB.h[ME] = mine.h; LB.vx[ME] = -s * v + c * r; LB.vz[ME] = -c * v - s * r; LB.w[ME] = w + spin;
  }
  function fromBody() {
    if (flight.on) { const V = flight.velocity, x = LB.vx[ME], z = LB.vz[ME]; felt(0, x - V.x, z - V.z); V.x = x; V.z = z; flight.spin = clamp(LB.w[ME], -SPIN, SPIN); return; }
    const s = Math.sin(mine.h), c = Math.cos(mine.h), vx = LB.vx[ME], vz = LB.vz[ME], v = -vx * s - vz * c, r = vx * c - vz * s, a = tail.angle, w0 = mine.v * tail.bend(steer, base), d = v - mine.v * Math.cos(a), e = r - w0 * rear - slip - mine.v * Math.sin(a);
    jolt = Math.max(jolt, Math.sqrt(d * d + e * e)); joltV += d; joltS += e;
    // It slides in one way at a time: with the tail out (src/car-pace.js) or from a blow. Both at once would push each other along.
    if (a && v > 1 && !slip && !spin) { const q = r - w0 * rear, b = Math.atan2(q, v); if (Math.abs(b - a) < 0.15 && Math.abs(LB.w[ME] - w0) < 0.3) { tail.angle = b; mine.v = Math.sqrt(v * v + q * q); return; } } // (a bin: the tail stays out)
    if (a) { tail.calm(); const most = steerMost(motor.kind, v, base, DRIVE.lock); steer = clamp(steer, -most, most); } // (as far round as in a drift the wheels hold nothing now)
    const w = (v * Math.tan(steer)) / base; slip = r - w * rear; mine.v = v; spin = LB.w[ME] - w;
  }
  /** A blow has changed how it goes by (dx, dz), m/s; v: how fast they met. */
  function felt(v, dx, dz) { const s = Math.sin(mine.h), c = Math.cos(mine.h); met = Math.max(met, v); jolt = Math.max(jolt, Math.sqrt(dx * dx + dz * dz)); joltV += -dx * s - dz * c; joltS += dx * c - dz * s; }
  let jolt = 0, joltV = 0, joltS = 0, met = 0; // m/s that the blows of this picture have changed its speed by, along and across; how fast they met
  /** It would stand in something at (x, z, h), the way out is (nx, nz): a blow, if they meet fast enough or the other one gives way. How fast they met, m/s; 0: none. */
  function struck(x, z, h, nx, nz, body, j, thing = false, px = 0, pz = 0) { // thing: one that only src/flying-car.js knows, touched at (px, pz)
    const C = hitC, o = O(); if (j < 0) {
      C.j = -1; C.o = body; C.ux = C.uz = 0; C.nx = nx; C.nz = nz;
      if (body < 0) { C.n = 1; C.px = thing ? px : col.boxOut.px; C.pz = thing ? pz : col.boxOut.pz; } else { if (o.box[body]) meet(x, z, h, mine.hl, mine.hw, o.x[body] + o.vx[body] * late, o.z[body] + o.vz[body] * late, o.heading[body], o.hl[body], o.hw[body], C); else meetRound(x, z, h, mine.hl, mine.hw, o.x[body], o.z[body], o.r[body], C); C.ux = o.vx[body]; C.uz = o.vz[body]; }
    } else C.n = loose.deep(ME, x, z, h, C) > 0 ? C.n : 0;
    if (!C.n) return 0; asBody(); const rx = (C.n > 1 ? (C.px + C.qx) / 2 : C.px) - mine.x, rz = (C.n > 1 ? (C.pz + C.qz) / 2 : C.pz) - mine.z, into = -((LB.vx[ME] + LB.w[ME] * rz - C.ux) * C.nx + (LB.vz[ME] - LB.w[ME] * rx - C.uz) * C.nz);
    if (into < (body < 0 && C.j < 0 && !thing && ctx.light?.is(col.boxOut.name) ? 0.15 : IMPACT.quiet) && C.j < 0 && !(body >= 0 && o.id[body])) return 0;
    const m = thing ? LB.hit(ME, -1, C) : loose.strike(ME, C); if (!(m > 0)) return 0; met = Math.max(met, m); fromBody(); return m;
  }

  /** The most the car may do now, m/s, so that it stands before whoever is in its way: people, cyclists, animals, tables. */
  function before(dir) {
    const o = O(), s = Math.sin(mine.h), c = Math.cos(mine.h), v = Math.max(1, Math.abs(mine.v)), bend = flight.on ? flight.spin / v : tail.angle ? course : Math.tan(steer) / base, far = 6 + (v * v) / (2 * DRIVE.stop) + v; let most = 99;
    for (let i = 0; i < o.count; i++) {
      const kind = o.kind[i]; if ((kind !== KIND.person && kind !== KIND.bike && kind !== KIND.other) || passes(i)) continue;
      if (bold && kind !== KIND.other && ctx.falls?.bowls(i)) continue; // (W is held: they go over)
      const dx = o.x[i] - mine.x, dz = o.z[i] - mine.z; if (dx * dx + dz * dz > (far + mine.hl) * (far + mine.hl)) continue;
      const f = (-dx * s - dz * c) * dir, r = dx * c - dz * s, vf = (-o.vx[i] * s - o.vz[i] * c) * dir, vr = o.vx[i] * c - o.vz[i] * s, R = Math.min(o.r[i], 1.2), gap = f - mine.hl - R;
      if (f < mine.hl * 0.6 || gap > far) continue;
      const t = Math.min(Math.max(1.6, v / 11), Math.max(0, gap) / v), arc = (-bend * f * f) / 2, w = mine.hw + R + 0.22;
      const here = Math.abs(r - arc) < w, then = Math.abs(r + vr * t - arc) < w; if (!here && !then && (r - arc) * (r + vr * t - arc) > 0) continue;
      const free = gap - DRIVE.gap + Math.min(0, vf * 0.4);
      most = Math.min(most, free <= 0 ? 0 : Math.sqrt(2 * DRIVE.stop * free) + clamp(vf, 0, 4) * 0.7);
    }
    return most;
  }

  /** What src/flying-car.js asks of the ground's hits: the same blows, the same bodies, people too. */
  function inAir() {
    return {
      roof, felt, /** m/s: of what it touches. */ ux: 0.5, uz: 0.5, /** ... and that gives way. */ gives: false, set late(v) { late = v; },
      /** Who has run into it since the last picture. */ begin(dt) { jolt = joltV = joltS = met = 0; loose.me(weight); asBody(); loose.begin(dt); if (loose.hit) fromBody(); stepped = true; },
      steps: (dt) => (loose.n ? stepsFor(dt, loose.speed) : 1),
      /** The others go on. */ sub(T) { if (!loose.n) return; asBody(); loose.hit = false; loose.sub(T); if (loose.hit) fromBody(); },
      /** m/s: of the vehicle it stands in. */ pushes() { const b = out.body, o = O(); return b >= 0 && o.kind[b] >= KIND.car ? Math.sqrt(o.vx[b] ** 2 + o.vz[b] ** 2) : 0; },
      struck(x, z, h, nx, nz, thing, px, pz) {
        const b = thing ? -1 : out.body, j = thing ? -1 : out.j, o = O(); this.gives = false; this.ux = b >= 0 ? o.vx[b] : j >= 0 ? LB.vx[j] : 0; this.uz = b >= 0 ? o.vz[b] : j >= 0 ? LB.vz[j] : 0; if (b >= 0 && o.kind[b] < KIND.car) return 0; // (nobody is pushed aside)
        const m = struck(x, z, h, nx, nz, b, j, thing, px, pz); this.gives = m > 0 && (j >= 0 || (b >= 0 && loose.skip(b))); return m;
      },
      /** With W held and fast it goes on through people, who fall; else it stops before them. */
      yields(u, W, S, dt) {
        bold = W && u > BOWL.from; wish = 0; if (!u) return u; const m = before(Math.sign(u)), a = Math.abs(u); if (m < 0.6 && (W || S)) wish = Math.sign(u) * 1.2; return a > m ? Math.sign(u) * (ctx.falls ? Math.max(m, a - BOWL.ease * dt) : m) : u;
      },
      end(dt) {
        late = 0; loose.end(dt); met = Math.max(met, loose.met); const V = flight.velocity, s = Math.sin(mine.h), c = Math.cos(mine.h), r = V.x * c - V.z * s;
        if (Math.abs(r) > 0.5 && V.x * V.x + V.z * V.z >= BOWL.touch ** 2) for (let q = ctx.falls?.swept?.(mine.x, mine.y, mine.z, mine.h, mine.hl, mine.hw, V.x, V.z, dt) ?? 0; q > 0; q--) api.lose(HIT.slows, HIT.costs);
        shows(dt); sways(dt, 0, 0);
      },
    };
  }

  let pushT = 0; // s that it has pushed and not got on
  let bumpT = 9, bumpA = 0; // s since the last one was heard, and how hard it was
  let weight = 1500, stepped = false; // kg; the loose ones have had their turn in this picture
  let bold = false; // the pedal is down and it is fast: it does not brake for people
  /** What the blows of this picture were like: heard, and seen in the view. */
  function shows(dt) {
    bumpT += dt; if (met > 0.7) { const a = Math.max(jolt, met * 0.5); if (bumpT > 0.25 || a > bumpA * 1.4) { cue('bump', 0, 0, a); bumpT = 0; bumpA = a; } kick += clamp(-joltV * 0.05, -0.3, 0.3); leanV += clamp(joltS * 0.05, -0.25, 0.25); P.jolt?.(joltV, joltS); }
  }
  /** It rocks on its springs, towards so much. */
  function sways(dt, dip, lean) {
    const T = Math.min(dt, 0.05), w = 8.5;
    dipV += ((dip - mine.dip) * w * w - 2 * 0.34 * w * dipV) * T + kick; kick = 0; mine.dip = clamp(mine.dip + dipV * T, -0.09, 0.09);
    leanV += ((lean - mine.lean) * w * w - 2 * 0.34 * w * leanV) * T; mine.lean = clamp(mine.lean + leanV * T, -0.09, 0.09);
  }
  // ---- driving -------------------------------------------------------------------------------------------------------------
  function step(dt) {
    if (++frames % 300 === 0) tidy(); // (on foot: with the hint)
    if (stage) { through(dt); return; }
    if (flight.fly(dt)) { slip = spin = EDGE.owed = EDGE.hopV = mine.hop = 0; EDGE.cant = mine.bank; if (tail.slides || tail.burn || tail.swing) { tail.calm(); api.drift = api.burn = api.loose = api.swing = 0; } if (wantOut) { wantOut = false; flight.first(); } if (noteT > 0) noteT -= dt; steer = mine.steer; api.gas = flight.thrust; api.brake = 0; api.hand = false; airView(dt); rescueKey(dt); return; }
    // (a thumb on the stick, src/touch.js: anywhere but down is gas, so that one can steer hard and still roll; down brakes and backs)
    const T0 = P.stick, by = T0?.on && Math.hypot(T0.x, T0.y) > 0.12, W = by ? (T0.two ? T0.y > 0 : T0.y > -0.4) : P.held('KeyW'), S = by ? (T0.two ? T0.y < 0 : T0.y <= -0.4) : P.held('KeyS'), hand = P.held('Space');
    const quick = by ? T0.run : P.held('ShiftLeft') || P.held('ShiftRight'), side = by ? -Math.sign(T0.x) * Math.min(1, Math.abs(T0.x) * 1.15) : (P.held('KeyA') ? 1 : 0) - (P.held('KeyD') ? 1 : 0), v0 = mine.v;
    let v = v0; const K = motor.kind, go_ = W && !S && !hand && !wantOut && v0 > -0.05, both = W && S && !hand && !wantOut && v0 > -0.05 && tail.much > 0.3;
    if (noteT > 0) noteT -= dt; if (api.horn && !P.held('KeyE')) api.honk(false);
    if (W && !by && !P.held('KeyF')) wantOut = false;
    const slow = (a) => { v = Math.abs(v) <= a * dt ? 0 : v - Math.sign(v) * a * dt; };
    let braking = false;
    if (wantOut) { slow(brakeAt(K, footT)); braking = true; }
    else if (hand) { slow(DRIVE.hand); braking = v !== 0; }
    else if (both) { if (v > DRIFT.from) { slow(brakeAt(K, footT)); braking = true; } else { slow(4); v = Math.max(v, DRIFT.creep); } } // gas and brake at once: the front holds it, the back wheels spin
    else if (go_) v = motor.step(dt, Math.max(0, v), true, quick, mine.slope);
    else if (W && !S) { slow(brakeAt(K, footT)); braking = true; }
    else if (S && !W) { if (v > 0.05) { slow(brakeAt(K, footT)); braking = true; } else v = Math.max(-BACK.top, v - BACK.push * dt); }
    else if (v > 0) v = motor.step(dt, v, false, false, Math.max(-0.02, mine.slope)); // (it does not roll away down a hill)
    else slow(1.1 + Math.abs(v) * 0.09);
    const burns = both && v <= DRIFT.from; HOW.gas = go_ ? 1 : 0; HOW.hard = quick; HOW.hand = hand; HOW.wet = ctx.weather?.wet ?? 0; HOW.both = burns; HOW.turning = side; tail.grip(dt, v, HOW); v = tail.scrub(dt, v); const slides = tail.slides && !slip && !spin;
    motor.spin = Math.max(tail.burn, go_ ? 0.8 * tail.loose * Math.min(1, Math.abs(tail.angle) * 4) : 0);
    footT = braking && !hand ? footT + dt : 0; if (!go_ && !(v0 > 0 && !W && !S && !wantOut && !hand)) motor.idle(dt, v, burns ? 1 : S && !W && v <= 0 ? 0.5 : 0);

    api.gas = (W && !S && v0 > -0.05) || (S && !W && v0 <= 0.05) ? 1 : 0; api.hard = quick; api.hand = hand && v0 !== 0; api.brake = braking && !hand ? 1 : 0; api.burn = tail.burn; api.loose = tail.loose; api.swing = tail.swing * base;

    // the front wheels
    const most = steerMost(K, v, base, DRIVE.lock), want = slides ? tail.ask(side, most, DRIVE.lock) : side * most, rate = (slides ? 3.4 : steerSpeed(most, side ? DRIVE.steerRate : DRIVE.steerBack, !!side)) * dt * (slides ? 1 : 0.5);
    steer += clamp(want - steer, -rate, rate); steer = clamp(steer, -DRIVE.lock, DRIVE.lock);
    course = tail.angle ? tail.bend(steer, base) * 0.6 : 0; if (Math.abs(steer) > most && !slides) steer += (Math.sign(steer) * most - steer) * damp(8, dt);

    // nobody in the way
    bold = (by ? T0.y > 0.4 : W) && !S && !hand && v > BOWL.from; // (a thumb: only pushed clearly ahead; to the side it is gas too, and he may be steering round them)
    wish = 0;
    if (v) { const m = before(Math.sign(v)); if (m < 0.6 && (W || S) && !braking) wish = Math.sign(v) * 1.2; if (Math.abs(v) > m) { braking ||= Math.abs(v) > m + 0.05; v = Math.sign(v) * (ctx.falls ? Math.max(m, Math.abs(v) - BOWL.ease * dt) : m); } }
    // the end of the world: a glide to a stop
    if (v) { const e = toEdge(mine.x, mine.z, mine.h); if (e < 6 + (v * v) / 14) { const a = mine.h, d = toEdge(mine.x - Math.sin(a) * v * 0.1, mine.z - Math.cos(a) * v * 0.1, a); if (d < e) { const m = Math.max(0.2, Math.sqrt(2 * 7 * Math.max(0, e - 0.1))); if (Math.abs(v) > m) v = Math.sign(v) * m; if (e < 1) P.edge(); } } }

    mine.v = v; const hWas = mine.h; jolt = joltV = joltS = met = 0; loose.me(weight); asBody(); loose.begin(dt); if (loose.hit) fromBody(); stepped = true;
    if (tail.whirl(dt, steer, base, burns, HOW.wet)) { // round its front wheels, which creep the way they point
      const aside = burns ? mine.v * Math.sin(steer) * tail.burn * dt : 0, h = mine.h + tail.swing * dt, s0 = Math.sin(mine.h), c0 = Math.cos(mine.h), x = mine.x - s0 * front + Math.sin(h) * front - c0 * aside, z = mine.z - c0 * front + Math.cos(h) * front + s0 * aside, d = depth(mine.x, mine.z, mine.h), f = out.fixed; leaves();
      if (allowed(x, z, h, 1, d, f)) { put(x, z, h); if (Math.abs(climb) > KERB.least) tail.swing *= Math.max(0, 1 - bumped(dt, 0) / Math.max(1, Math.abs(tail.swing) * base)); } else { stoppedBy = why; met = Math.max(met, Math.abs(tail.swing) * base * 0.5); tail.swing = Math.abs(tail.swing) < 0.3 ? 0 : -0.25 * tail.swing; } // (the tail meets something)
    }
    const xWas = mine.x, zWas = mine.z; if (mine.v || slip || spin || loose.n) {
      const n = stepsFor(dt, Math.max(Math.abs(mine.v) + Math.abs(slip) + Math.abs(spin) * mine.hl, loose.speed)), T = dt / n; let goes = true, slid = 0, sx = 0, sz = 0; // the fastest it slid at, and which way
      for (let i = 0; i < n; i++) {
        late = (i + 1) * T; if (slip || spin) grips(T); if (EDGE.owed) { const o = EDGE.owed * damp(KERB.ease, T); EDGE.owed = EDGE.owed > 1e-3 && mine.v ? EDGE.owed - o : 0; mine.v = Math.sign(mine.v) * Math.max(0, Math.abs(mine.v) - o); }
        if (goes && (mine.v || slip || spin)) {
          const a = Math.abs(mine.v), l = mine.v * Math.cos(tail.angle), r = slip + mine.v * Math.sin(tail.angle), q = Math.sqrt(l * l + r * r); if (q >= BOWL.touch && (Math.abs(r) > 0.5 || a < BOWL.touch) && q > slid) { const s = Math.sin(mine.h), c = Math.cos(mine.h); slid = q; sx = -s * l + c * r; sz = -c * l - s * r; } // (along it and across)
          leaves();
          if (!advance(mine.v * T, T)) { if (a > 0.7) met = Math.max(met, a); kick += clamp(mine.v * 0.05, -0.3, 0.3); mine.v = EDGE.owed = 0; tail.calm(); goes = false; } // somebody, or a ledge: a bump, and it stands
          else if (Math.abs(climb) > KERB.least) { const o = bumped(T, a * (i + 1) * T); EDGE.owed += o; slip *= Math.max(0, 1 - 2 * o / Math.max(1, a)); }
        }
        if (loose.n) { asBody(); loose.hit = false; loose.sub(T); if (loose.hit) fromBody(); }
      }
      late = 0; loose.end(dt); met = Math.max(met, loose.met);
      if (slid) for (let q = ctx.falls?.swept?.(mine.x, mine.y, mine.z, mine.h, mine.hl, mine.hw, sx, sz, dt) ?? 0; q > 0; q--) api.lose(HIT.slows, HIT.costs); // (who is ahead: falls.drives)
    }
    if (Math.abs(mine.v) > DRIVE.held && Math.hypot(mine.x - xWas, mine.z - zWas) < 0.15 * Math.abs(mine.v) * dt) { if ((pushT += dt) > 0.3) mine.v = Math.sign(mine.v) * DRIVE.held; } else pushT = 0; // (it pushes, and nothing gives way)
    EDGE.time += dt; EDGE.odo += Math.abs(mine.v) * dt; if (!mine.v) { EDGE.owed = 0; lastAt.fill(EDGE.odo - 99); } // (who has stood pays anew)
    shows(dt);
    shoved(dt);

    // how it holds itself
    acc += (clamp((mine.v - v0) / dt, -14, 14) - acc) * damp(9, dt); const turn = wrap(mine.h - hWas) / dt; api.turn = burns ? 0 : turn; api.drift = tail.angle;
    sways(dt, clamp(-acc, -9, 9) * 0.0062, clamp(-turn * mine.v, -7, 7) * 0.0085 * (burns ? 0 : 1));
    mine.roll = (mine.roll + (mine.v * dt) / BODIES[park.body[k]].wheels[0].r) % (Math.PI * 2); mine.steer = steer;
    mine.lights = (braking || both || (!mine.v && !W && !S) ? LIGHT.brake : 0) | (mine.v < -0.05 || (S && !W && mine.v <= 0) ? LIGHT.reverse : 0);
    stand(damp(16, dt)); mine.bank = EDGE.cant;
    if (EDGE.hopV || mine.hop) { mine.hop += EDGE.hopV * dt - 4.905 * dt * dt; EDGE.hopV -= 9.81 * dt; if (mine.hop <= 0) { kick -= EDGE.hopV * 0.03; mine.hop = EDGE.hopV = 0; } } // off the ground for an instant, and down on its springs again

    api.revs = clamp((motor.revs - 20) / 125, 0.04, 1); api.gear = v < -0.05 || (S && !W && v <= 0) ? 0 : motor.gear + 1;

    // the player sits in it, the view swings round behind it
    P.pos.set(mine.x, mine.y, mine.z); const to = mine.h - tail.angle; P.vel.set(-Math.sin(to) * mine.v + Math.cos(mine.h) * slip, -Math.cos(to) * mine.v - Math.sin(mine.h) * slip); P.yaw = mine.h; const faces = mine.h - 0.55 * tail.angle; // (the view follows the way more than the nose)
    if (P.eyes) P.eyesFront(dt, wrap(mine.h - hWas), EYES_DOWN);
    else if (mine.v > 1.5 && P.lookIdle > DRIVE.wait) { // (as if it followed without a break: see the camera's focus in src/player.js)
      const r = DRIVE.follow * Math.min(2.2, 0.6 + mine.v * 0.16), k = damp(r, dt); P.swing(wrap(faces - P.lookYaw) * k + wrap(mine.h - hWas) * (1 - k / (r * dt) - k));
    } else if (P.lookIdle > DRIVE.wait) P.swing(wrap(mine.h - hWas) * 0.8);

    rescueKey(dt);
  }
  /** In the air the view turns with the car, and comes round behind it when the player lets it. Up and down stays as he looks: he steers with it. */
  let owed = 0;
  function airView(dt) {
    const all = flight.turn * dt, own = clamp(all, -AIR.turn * dt, AIR.turn * dt), late = (owed += all - own) * damp(5, dt), turned = own + late; owed -= late; api.turn = flight.turn; P.yaw = mine.h; // (a blow turns the car at once, the view a little later)
    if (P.eyes) P.eyesFront(dt, turned, P.lookPitch); else { P.swing(turned); if (Math.abs(mine.v) > 1.5 && P.lookIdle > DRIVE.wait) P.swing(wrap(mine.h - P.lookYaw) * damp(1.6, dt)); }
  }
  function rescueKey(dt) {
    // F: brake, then get out; held: back onto the street
    if (P.held('KeyF')) { heldT += dt; if (heldT > DRIVE.rescue && heldT < 90) { heldT = 99; wantOut = false; rescue(); } } else { if (wantOut && Math.abs(mine.v) < 0.05) getOut(); heldT = 0; }
  }
  /** On its wheels: height and slope from the ground under them. */
  function stand(e) {
    const s = Math.sin(mine.h), c = Math.cos(mine.h), w = mine.hw - 0.15; let f = 0, r = 0, lop = 0;
    for (let i = -1; i < 2; i += 2) { const a = ground(mine.x - s * front + c * w * i, mine.z - c * front - s * w * i, mine.y) / 2, b = ground(mine.x - s * rear + c * w * i, mine.z - c * rear - s * w * i, mine.y) / 2; f += a; r += b; lop += i * (a + b); }
    const slope = (f - r) / base, y = f - slope * front; EDGE.cant += (clamp(lop / (2 * w), -0.2, 0.2) - EDGE.cant) * e; mine.slope += (slope - mine.slope) * e; mine.y += (y - mine.y) * e; // (two wheels on the kerb: it leans)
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
      put(x, z, h); mine.v = slip = spin = 0; return true;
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
  const spot = { k: -1, d: 0 }, cabin = {}, lean = new Matrix4();
  const mayDrive = (i) => !!BODIES[park.body[i]].cab && park.type[i] >= 0 && !D.fixed(i) && park.x[i] !== GONE && !loose.has(i) && !(park.type[i] === 0 && D.bits(i) & VAR.rack);
  /** The parked car whose side is within reach. */
  function nearest() {
    spot.k = -1; spot.d = DRIVE.reach; if (!P.still) return; // (a bike beside it has another key)
    const { x, z } = P.pos;
    for (let i = 0; i < park.n; i++) {
      const dx = x - park.x[i]; if (dx > 8 || dx < -8) continue; const dz = z - park.z[i]; if (dz > 8 || dz < -8) continue;
      const s = Math.sin(park.h[i]), c = Math.cos(park.h[i]), f = -dx * s - dz * c, r = dx * c - dz * s, qf = clamp(f, -park.hl[i], park.hl[i]), qr = clamp(r, -park.hw[i], park.hw[i]), d = Math.sqrt((f - qf) ** 2 + (r - qr) ** 2);
      if (d >= spot.d || !mayDrive(i) || Math.abs(ground(park.x[i], park.z[i], P.pos.y) - P.pos.y) > 0.7) continue;
      const fy = footing(x, P.pos.y, z), nx = park.x[i] - s * qf + c * qr, nz = park.z[i] - c * qf - s * qr; if (d > 0.05 && col.between?.(x, z, nx, nz, fy + 0.2, fy + 1.4)) continue; // not through a fence
      spot.k = i; spot.d = d;
    }
  }
  function getIn(i) {
    const B = BODIES[park.body[i]]; k = i; motor.on(carPace(B.name)); weight = weightOf(park.body[i]); slip = spin = 0; loose.home(i); footT = 0; api.revs = 0.04; api.gear = 1; front = B.wheels[0].u; rear = B.wheels[1].u; base = front - rear;
    if (!homes.has(i)) homes.set(i, { x: park.x[i], z: park.z[i], h: park.h[i], y: ground(park.x[i], park.z[i], P.pos.y), slope: park.py[i], steer: park.steer[i] });
    stage = PLANS; flight.ready(); mine.air = mine.fold = mine.pitch = mine.bank = 0; mine.wings = false; ticks = 0; hurried = false; waited = 0; mine.runs = false; mine.openL = mine.openR = 0; mine.lights = 0; api.opened = api.shut = 0;
    tall = Math.max(1.5, B.hei - 0.45); longer = Math.max(0, B.len - 5.2);
    mine.k = i; put(park.x[i], park.z[i], park.h[i]); mine.v = 0; mine.hl = park.hl[i]; mine.hw = park.hw[i]; mine.y = ground(mine.x, mine.z, P.pos.y); mine.dip = mine.lean = 0; tail.on(motor.kind); api.drift = api.burn = api.loose = 0; mine.slope = park.py[i]; mine.roll = 0; mine.driver = false;
    api.gas = api.brake = 0; api.hand = api.hard = false; steer = park.steer[i]; acc = dipV = leanV = kick = noteT = 0; heldT = 99; wantOut = false; mine.on = true; D.take(i);
    stand(1); EDGE.cant = EDGE.owed = EDGE.hopV = mine.hop = 0; lastAt.fill(EDGE.odo - 99); tread = clamp(KERB.wheel / B.wheels[0].r, 0.65, 1.15); P.vel.set(0, 0); zoomWas = P.zoom; api.turn = 0;
  }

  // ---- through the door: he walks round to it, opens it, gets in and shuts it; and the same backwards ----------------------------------------------------
  // The way is looked for when it begins, in free ground only (free()), so nobody is ever led into a wall, a rail or another car; where neither door can
  // be used it is as it always was: he is in, or he stands where there is room.
  let ticks = 0, hurried = false, waited = 0; const wp = { n: 0, i: 0, x: [0, 0, 0, 0], z: [0, 0, 0, 0] };
  const enter = { u: 1, side: LEFT, x: 0, z: 0, shift: 0, hx: 0, hz: 0, len: 1, grip: 1, open: 0, rise: 0, most: 0, wx: 0, wz: 0 };
  const cabOf = () => BODIES[park.body[k]].cab, wx = (u, r) => mine.x - Math.sin(mine.h) * u + Math.cos(mine.h) * r, wz = (u, r) => mine.z - Math.cos(mine.h) * u - Math.sin(mine.h) * r;
  /** How far the door on side sd can swing before it meets a wall, a post or another car, rad. */
  function swing(sd) {
    const c = cabOf(), L = c.door[0] - c.hinge[1], f = footing(mine.x, mine.y, mine.z), o = O(); let most = 0;
    for (let a = 0.35; a <= DRIVE.open + 0.01; a += 0.2) {
      for (let q = 0.5; q <= 1; q += 0.25) {
        const r = sd * (c.hinge[0] + Math.sin(a) * L * q), u = -c.hinge[1] - Math.cos(a) * L * q, x = wx(u, r), z = wz(u, r);
        if (!col.isFree(x, z, 0.06, f + 0.25, f + 1.4)) return most;
        for (let i = 0; i < o.count; i++) {
          if (o.open[i] === DRIVEN || o.kind[i] === KIND.player || Math.abs(o.y[i] - mine.y) > STOREY) continue; const dx = x - o.x[i], dz = z - o.z[i], s = Math.sin(o.heading[i]), n = Math.cos(o.heading[i]), e = -dx * s - dz * n, g = dx * n - dz * s, hl = o.box[i] ? o.hl[i] : 0, hw = o.box[i] ? o.hw[i] : 0, er = Math.max(0, Math.abs(e) - hl), gr = Math.max(0, Math.abs(g) - hw), rr = o.box[i] ? 0.05 : Math.min(o.r[i], 0.3);
          if (er * er + gr * gr < rr * rr) return most;
        }
      }
      most = a;
    }
    return most;
  }
  /** Can the door on side sd be used? Then `enter` has where he stands before it, and all that src/character.js wants to know. */
  function doorway(sd) {
    const c = cabOf(); if (!c?.hinge) return false; const most = swing(sd); if (most < DRIVE.narrow) return false; const h = player.character ? player.character.height / REFERENCE_HEIGHT : 1, u0 = -c.door[0] - 0.18;
    for (const e of [0.5, 0.42, 0.62]) for (const du of [0, -0.2]) {
      const u = u0 + du, r = sd * (mine.hw + e), x = wx(u, r), z = wz(u, r); if (!free(x, z, wx(u, sd * mine.hw), wz(u, sd * mine.hw))) continue;
      entryOf(c, h, sd, r, u, ground(x, z, mine.y) - mine.y, enter); enter.most = most; enter.wx = x; enter.wz = z; return true;
    }
    return false;
  }
  const add = (x, z) => { wp.x[wp.n] = x; wp.z[wp.n++] = z; };
  /** Free from (ax, az) to (bx, bz)? */
  function clear(ax, az, bx, bz) { const d = Math.sqrt((bx - ax) ** 2 + (bz - az) ** 2), n = Math.max(1, Math.ceil(d / 0.3)); let x0 = ax, z0 = az; for (let i = 1; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (!free(x, z, x0, z0)) return false; x0 = x; z0 = z; } return true; }
  /** The way from where he is round the car to that spot: m, or Infinity. Into `wp`. */
  function route(sd) {
    const s = Math.sin(mine.h), c = Math.cos(mine.h), dx = P.pos.x - mine.x, dz = P.pos.z - mine.z, f = -dx * s - dz * c, r = dx * c - dz * s, L = mine.hl + 0.42, W = mine.hw + 0.42; let best = Infinity, end = 0;
    for (const e of Math.abs(r) >= mine.hw - 0.05 && r * sd > 0 ? [0] : f > 0 ? [1, -1] : [-1, 1]) { // straight there; round the front, round the back
      wp.n = 0; if (e) { if (Math.abs(f) < mine.hl || f * e < 0) add(wx(e * L, r > 0 ? W : -W), wz(e * L, r > 0 ? W : -W)); if (r * sd < 0 || Math.abs(r) < mine.hw) add(wx(e * L, sd * W), wz(e * L, sd * W)); } add(enter.wx, enter.wz);
      let d = 0, x = P.pos.x, z = P.pos.z, ok = true; for (let i = 0; i < wp.n && ok; i++) { d += Math.sqrt((wp.x[i] - x) ** 2 + (wp.z[i] - z) ** 2); ok = d < Math.min(best, DRIVE.most + 2 * longer) && clear(x, z, wp.x[i], wp.z[i]); x = wp.x[i]; z = wp.z[i]; }
      if (ok) { best = d; end = e; if (!e) break; }
    }
    if (best < Infinity && end) { wp.n = 0; const e = end; if (Math.abs(f) < mine.hl || f * e < 0) add(wx(e * L, r > 0 ? W : -W), wz(e * L, r > 0 ? W : -W)); if (r * sd < 0 || Math.abs(r) < mine.hw) add(wx(e * L, sd * W), wz(e * L, sd * W)); add(enter.wx, enter.wz); }
    wp.i = 0; return best;
  }
  /** What has no door that swings (a bus, a step van) is climbed into at its step: he walks there, and is in. */
  function doorstep() {
    const c = cabOf(); if (!c?.step) return false; const [sd, u] = c.step;
    for (const e of [0.5, 0.7]) for (const du of [0, -0.3, 0.3]) { const x = wx(u + du, sd * (mine.hw + e)), z = wz(u + du, sd * (mine.hw + e)); if (free(x, z, wx(u + du, sd * mine.hw), wz(u + du, sd * mine.hw))) { enter.wx = x; enter.wz = z; return true; } }
    return false;
  }
  const boom = () => DRIVE.boom + longer * 1.15; // m
  /** At the wheel, the motor runs. */
  function seat() { stage = DRIVES; enter.u = 1; enter.open = mine.openL = mine.openR = 0; mine.runs = true; P.zoom = Math.max(P.zoom, boom()); inside(); }
  function inside() { P.pos.set(mine.x, mine.y, mine.z); P.vel.set(0, 0); P.yaw = mine.h; }
  function begin() {
    const h = player.character ? player.character.height / REFERENCE_HEIGHT : 1, dx = P.pos.x - mine.x, dz = P.pos.z - mine.z, s = Math.sin(mine.h), c = Math.cos(mine.h); // where he stands, as the seat sees it
    if (player.character) { player.character.setPose('drive', (cabOf().x - (dx * c - dz * s)) / h, -(dx * s + dz * c) / h, wrap(mine.h - P.yaw), (mine.y - P.pos.y) / h); seated = player.character; }
    stage = ENTERS; enter.u = 0; P.zoom = Math.max(P.zoom, boom()); inside();
  }
  function through(dt) {
    if (EDGE.cant) { EDGE.cant *= 1 - damp(4, dt); mine.bank = Math.abs(EDGE.cant) < 1e-3 ? EDGE.cant = 0 : EDGE.cant; } // (half on a kerb it settles while he gets out: who is parked stands level)
    if (noteT > 0) noteT -= dt; if ((P.held('KeyW') || (P.stick?.on && P.stick.y > 0.4)) && !P.held('KeyF')) hurried = true; const fast = hurried ? DRIVE.hurry : 1;
    if (stage === PLANS) {
      if (++ticks < 3) return; // (the bodies of this picture and the last still have it parked there)
      let far = doorway(LEFT) ? route(LEFT) : Infinity; if (far === Infinity) far = doorway(RIGHT) ? route(RIGHT) : Infinity; if (far === Infinity && doorstep()) far = route(cabOf().step[0]);
      if (far === Infinity) { seat(); return; }
      stage = WALKS; wp.fast = far > 3.4 ? DRIVE.jog : DRIVE.walk;
    }
    if (stage === WALKS) {
      let go = wp.fast * fast * dt; const x0 = P.pos.x, z0 = P.pos.z;
      while (go > 1e-6 && wp.i < wp.n) {
        const dx = wp.x[wp.i] - P.pos.x, dz = wp.z[wp.i] - P.pos.z, d = Math.sqrt(dx * dx + dz * dz); if (d < 1e-3) { wp.i++; continue; } const q = Math.min(go, d), x = P.pos.x + dx / d * q, z = P.pos.z + dz / d * q;
        if (O().blocked(x + dx / d * 0.1, z + dz / d * 0.1, 0.2, KIND.player, P.pos.y) >= 0 && O().blocked(P.pos.x, P.pos.z, 0.2, KIND.player, P.pos.y) < 0) { waited += dt; go = 0; break; } // somebody came into the way: a moment, then he is in
        P.pos.x = x; P.pos.z = z; go -= q; P.yaw = P.yaw + wrap(Math.atan2(-dx, -dz) - P.yaw) * damp(16, dt);
      }
      if (P.eyes && P.lookIdle > 0.3) P.lookYaw += wrap(P.yaw - P.lookYaw) * damp(7, dt);
      P.pos.y += (ground(P.pos.x, P.pos.z, P.pos.y) - P.pos.y) * damp(14, dt); P.vel.set((P.pos.x - x0) / dt, (P.pos.z - z0) / dt); const v = Math.sqrt(P.vel.x ** 2 + P.vel.y ** 2); if (v > DRIVE.jog) P.vel.multiplyScalar(DRIVE.jog / v);
      if (waited > 0.8) { seat(); return; } if (wp.i >= wp.n) { if (cabOf().step) { api.opened++; api.shut++; seat(); } else begin(); } return;
    }
    // in, or out
    if (P.eyes && P.lookIdle > 0.3) { P.lookYaw += wrap(mine.h - P.lookYaw) * damp(4, dt); P.lookPitch += (EYES_DOWN - P.lookPitch) * damp(4, dt); }
    const was = enter.u, more = enter.side > 0 ? DRIVE.across : 0; inside();
    // something drives by just where he would step out: he waits in the open door till it is past
    if (stage === LEAVES && was <= DRIVE.look && was > DRIVE.look - 0.1 && waited < DRIVE.patience && !free(enter.wx, enter.wz, enter.wx, enter.wz)) { waited += dt; return; }
    enter.u = stage === ENTERS ? Math.min(1, was + dt * fast / ((DRIVE.enter + more) * climbTime(cabOf()))) : Math.max(0, was - dt * fast / ((DRIVE.exit + more) * climbTime(cabOf())));
    const wide = doorAt(enter.u, enter.side); enter.open = wide * enter.most; mine[enter.side < 0 ? 'openL' : 'openR'] = enter.open;
    if (wide > 0 && !ajar) { ajar = true; api.opened++; } else if (wide === 0 && ajar) { ajar = false; api.shut++; }
    if (stage === ENTERS && enter.u >= 1) seat();
    else if (stage === LEAVES && enter.u <= 0) { const { wx: x, wz: z, side } = enter, y = ground(x, z, mine.y), yaw = mine.h + side * 1.2; leave(); P.pos.set(x, y, z); P.yaw = yaw; }
  }
  let ajar = false;
  /** Free ground for somebody at (x, z), who comes from the car's side at (sx, sz)? */
  function free(x, z, sx, sz) {
    const y = ground(x, z, mine.y), f = footing(x, y, z), o = O(); if (Math.abs(y - mine.y) > 0.55 || (col.border && col.border.distance(x, z) < 0.4) || places?.railSlack?.(x, z, true) < 0.2) return false;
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
    const s = Math.sin(mine.h), c = Math.cos(mine.h), { back, step } = cabOf(), at = step ? step[1] : 0.2 - back;
    const test = (u, e, su, se) => { door.x = mine.x - s * u + c * e; door.z = mine.z - c * u - s * e; return free(door.x, door.z, mine.x - s * su + c * se, mine.z - c * su - s * se); };
    for (const sd of step?.[0] === RIGHT ? [RIGHT, LEFT] : [LEFT, RIGHT]) for (const du of [0, -0.7, 0.7, -1.4]) for (const e of [0.45, 0.75]) if (test(at + du, sd * (mine.hw + e), at + du, sd * mine.hw)) return true;
    return test(-mine.hl - 0.55, 0, -mine.hl, 0) || test(mine.hl + 0.55, 0, mine.hl, 0);
  }
  function leave() {
    if (!mine.on) return; api.honk(false); stage = DRIVES; enter.u = 1; ajar = false; mine.runs = false; mine.openL = mine.openR = 0;
    const aloft = flight.on; if (aloft) { flight.stop(); mine.y = ground(mine.x, mine.z, 0); } flight.left(k);
    mine.on = false; mine.v = mine.hop = slip = spin = EDGE.owed = EDGE.cant = 0; loose.me(null); tail.calm(); api.drift = api.burn = api.loose = api.swing = 0; D.leave(k, mine.x, mine.z, mine.h, mine.y, mine.slope, steer);
    P.vel.set(0, 0); P.zoom = zoomWas; if (shown) { shown.position.set(0, 0, 0); shown.matrixAutoUpdate = true; shown = null; } seated?.setPose('auto'); seated = null; wantOut = false; k = -1;
    if (aloft || (places?.railSlack && onRails())) back(mine.k);
  }
  function onRails() { const s = Math.sin(mine.h), c = Math.cos(mine.h); for (let u = -1; u < 2; u++) if (places.railSlack(mine.x - s * u * mine.hl, mine.z - c * u * mine.hl, true) < mine.hw * 0.7) return true; return false; }
  function getOut() {
    wantOut = false;
    if (places?.railSlack && onRails()) return say(HINT_RAILS);
    if (doorway(LEFT) || doorway(RIGHT)) { stage = LEAVES; hurried = false; waited = 0; enter.u = 1; mine.runs = false; mine.lights = 0; mine.v = 0; api.gas = api.brake = 0; return; }
    if (!findDoor()) return say(HINT_FULL);
    const { x, z } = door, h = mine.h, y = ground(x, z, mine.y); leave(); P.pos.set(x, y, z); P.yaw = h;
  }
  /** Car i stands where it was parked at first, if that place is still free. */
  function back(i) {
    const h = homes.get(i); if (!h || taken(h.x, h.z, h.h, park.hl[i], park.hw[i], i)) return false;
    D.leave(i, h.x, h.z, h.h, h.y, h.slope, h.steer, true); loose.home(i); return true;
  }
  /** Does a car that is not where it was parked stand in this box: one he has left or pushed (not car `but`), his own, one of the traffic that he has hit? */
  function taken(x, z, h, hl, hw, but = -1) {
    if (mine.on && !flight.on && meet(x, z, h, hl, hw, mine.x, mine.z, mine.h, mine.hl, mine.hw, box2) > 0.05) return true;
    const l = park.left; if (l) for (let q = 0; q < l.length; q++) { const i = l[q], dx = park.x[i] - x, dz = park.z[i] - z; if (i !== but && dx * dx + dz * dz < 300 && meet(x, z, h, hl, hw, park.x[i], park.z[i], park.h[i], park.hl[i], park.hw[i], box2) > 0.05) return true; }
    return loose.rideIn(x, z, h, hl, hw);
  }
  const box2 = contact(); if (ctx.light) ctx.light.taken = taken;
  const lane = {}, at = {};
  /** Does something drive towards (x, z), there within three seconds? */
  function coming(x, z) {
    const o = O(); for (let i = 0; i < o.count; i++) { if (o.kind[i] < KIND.car || o.kind[i] > KIND.train || o.open[i] === DRIVEN) continue; const v = Math.sqrt(o.vx[i] ** 2 + o.vz[i] ** 2), r = 5 + o.hl[i] + v * 3, dx = x - o.x[i], dz = z - o.z[i]; if (v > 0.4 && dx * dx + dz * dz < r * r && dx * o.vx[i] + dz * o.vz[i] > -4 * v) return true; }
    return false;
  }
  /** Held E: onto the nearest free piece of a lane, facing the way it goes. */
  function rescue() {
    const L = net.lanes, x0 = mine.x, z0 = mine.z, h0 = mine.h, y0 = flight.on || flight.pad >= 0 ? 0 : mine.y; mine.wings = false; let best = 1e9, bx = 0, bz = 0, bh = 0, by = 0; const yWas = mine.y;
    for (let i = 0; i < L.length; i++) {
      if (L[i].width < 2.6 || L[i].layer < 0) continue;
      for (let s = 4; s < L[i].length - 4; s += 4) {
        net.sampleLane(i, s, at); const d = (at.x - x0) ** 2 + (at.z - z0) ** 2; if (d >= best || d < 4 || d > 150 * 150) continue;
        if (coming(at.x, at.z)) continue; const y = ground(at.x, at.z, y0); if (Math.abs(y - y0) > 3 || toEdge(at.x, at.z, at.heading) < 1) continue;
        mine.y = y; const ok = depth(at.x, at.z, at.heading) <= 0 && level(at.x, at.z, at.heading, at.x, at.z, at.heading, 1) && !(places?.railSlack?.(at.x, at.z, true) < 1.5); mine.y = yWas;
        if (ok) { best = d; bx = at.x; bz = at.z; bh = at.heading; by = y; }
      }
    }
    mine.wings = flight.on; if (best < 1e9) { flight.stop(); put(bx, bz, bh); mine.y = by; mine.v = slip = spin = 0; tail.calm(); steer = 0; stand(1); P.pos.set(bx, mine.y, bz); P.lookYaw += wrap(bh - h0); }
  }
  /** Now and then: a car left where others drive goes home when nobody looks. */
  function tidy() {
    const l = park.left; if (!l) return;
    for (let q = l.length - 1; q >= 0; q--) {
      const i = l[q], x = park.x[i], z = park.z[i], h = homes.get(i); if (!h || (x === h.x && z === h.z)) continue;
      if ((x - P.pos.x) ** 2 + (z - P.pos.z) ** 2 < DRIVE.home ** 2 || (h.x - P.pos.x) ** 2 + (h.z - P.pos.z) ** 2 < 60 ** 2) continue;
      if (ctx.culling?.sphereVisible?.(x, 1, z, 3) || ctx.culling?.sphereVisible?.(h.x, 1, h.z, 3)) continue;
      if (flight.high(i) || loose.knocked[i] || (net.nearestLane(x, z, lane) && lane.dist < net.lanes[lane.lane].width / 2 + park.hw[i] - 0.2)) back(i);
    }
  }

  const api = {
    get on() { return mine.on; }, /** For src/tire-marks.js: which body it is, where its middle is, how the road climbs. */ get bodyNo() { return park.body[k]; }, mine, /** Which car it is: src/car-models.js. */ get model() { return modelOf(park.body[k], k + 4096); }, keys: new Set(['Space', 'KeyF']), get eye() { return DRIVE.eye + Math.max(0, BODIES[park.body[k]].hei - 1.9) * 0.55; }, turn: 0, horn: false, gas: 0, brake: 0, hand: false, hard: false, // (what the pedals do: src/sound.js)
    get h() { return mine.h; }, /** m/s; also what he would drive if nobody stood there: those go out of the way. */ get v() { return Math.abs(mine.v) < Math.abs(wish) ? wish : mine.v; }, get hl() { return mine.hl; }, get hw() { return mine.hw; }, get y() { return mine.y; }, get k() { return mine.k; }, get steer() { return steer; },
    get hint() { return noteT > 0 ? note : stage ? '' : flight.on ? flight.hint : !wantOut && Math.abs(mine.v) < 0.3 ? (flight.can() ? HINT_WINGS : HINT_OUT) : ''; },
    /** Can it fly (src/flying-car.js)? Does it: 0 on the ground .. 1 in the air, smoothed; how hard its jets push, 0..1. */ get flies() { return flight.can(); }, get air() { return flight.air; }, get thrust() { return flight.thrust; },
    /** Space was pressed: twice, and it takes off (at once: a button). */ rise(at_once) { if (!stage) flight.rise(at_once); }, /** m: what is under it. */ get below() { return flight.on ? flight.below : mine.y; }, get aloft() { return flight.on; }, tip(eye, yaw) { flight.tip(eye, yaw); eye.y += mine.hop; },
    /** How the car stands, for the eyes in it: nose up and leaning to its left, rad. */ get nose() { return mine.slope - mine.dip + mine.pitch; }, get list() { return mine.lean + mine.bank; }, /** m: they are never higher over the car's feet than this. */ get top() { return BODIES[park.body[k]].cab.ceil - 0.16; },
    /** For the instruments (src/vehicle-paint.js): how fast the motor turns 0..1, the gear (0 back, -1 off). */ revs: 0, gear: 1, get inside() { return !!P?.eyes; },
    /** Its motor, for src/sound.js (revs, load, shifts); share: 0 slow .. 1 as fast as such a car goes (src/player.js: the camera). */ motor, get share() { return flight.on ? Math.max(0, mine.v) / 42 : Math.max(0, mine.v) / motor.kind.top; },
    opened: 0, shut: 0, /** Does the motor run? opened, shut: how often its doors were (src/sound.js). */ get runs() { return mine.runs; }, /** Still, or again, on his feet beside it. */ get afoot() { return stage === PLANS || stage === WALKS; }, get stage() { return stage; }, get enter() { return enter; },
    press() { if (stage) { hurried = true; return; } wantOut = true; heldT = 0; }, /** The horn, as long as E is held, and its tune for twice quickly: src/car-sound.js. While getting in: hurry. */ honk(on = true) { if (stage && on) { hurried = true; return; } if (on !== api.horn) { api.horn = on; cue('horn', mine.x, mine.z, on ? 1 : 0); } }, step, leave, rescue,
    /** Before the figure is posed (src/character.js, poseDrive): the car round him, and how far the steering wheel is turned. */
    drives(motion, who) {
      if (api.afoot) { motion.cabin = motion.enter = null; return; } motion.enter = enter;
      if (who && who !== seated) { who.setPose('drive', 0, 0, null); seated = who; }
      motion.cabin = cabinOf(BODIES[park.body[k]].cab, who ? who.height / REFERENCE_HEIGHT : 1, WHEEL_TILT, cabin); motion.wheel = wheelTurn(steer);
    },
    /** ... and after it: on his seat, leaning with the car, which src/vehicles.js draws so (put()). */
    sit(visual) {
      if (api.afoot) return;
      shown = visual; const c = BODIES[park.body[k]].cab, e = visual.matrix.elements, p = mine.slope, l = mine.lean, d = mine.dip, s = visual.scale.x;
      visual.matrixAutoUpdate = false; lean.set(1, -l, 0, l * 0.35, l, 1, d, 0, 0, -d, 1, d * 0.35, 0, 0, 0, 1); visual.matrix.makeScale(s, s, s).setPosition(c.x, 0, 0).premultiply(lean);
      e[1] -= p * e[2]; e[5] -= p * e[6]; e[9] -= p * e[10]; e[13] -= p * e[14]; if (mine.pitch || mine.bank) visual.matrix.premultiply(flight.tilt(lean)); if (mine.hop) e[13] += mine.hop; visual.matrixWorldNeedsUpdate = true;
    },
    body(o) { if (api.afoot) o.addCircle(P.pos.x, P.pos.z, 0.35, 0, 0, KIND.player, P.pos.y); o.addBox(mine.x, mine.z, mine.h, mine.hl, mine.hw, -Math.sin(mine.h - tail.angle) * api.v + Math.cos(mine.h) * slip, -Math.cos(mine.h - tail.angle) * api.v - Math.sin(mine.h) * slip, KIND.car, mine.y, DRIVEN); },
    /** For src/falls.js: m/s that it really goes; whoever it hits takes some of that. */ get speed() { return mine.v; }, lose(k, by) { if (flight.on) flight.slow(k, by); mine.v = Math.sign(mine.v) * Math.max(0, Math.abs(mine.v) * k - by); slip *= k; spin *= k; kick -= 0.12; },
  };
  player.setCar((inner) => { P = inner; return api; }); depth.out = out;
  player.setInteract({ key: 'KeyF',
    get hint() { if (mine.on) return ''; if (++frames % 300 === 0) tidy(); nearest(); return spot.k >= 0 ? modelOf(park.body[spot.k], spot.k + 4096).hint : ''; },
    get distance() { return spot.d; },
    act() { if (mine.on) return false; nearest(); if (spot.k < 0) return false; getIn(spot.k); say(api.model.hello); return true; },
  });
  /** Every picture, in the car or not. */
  function frame(dt) {
    flight.frame(dt); if (!stepped) { loose.me(mine.on && !flight.on ? (stage ? Infinity : weight) : null); if (mine.on) { LB.vx[ME] = LB.vz[ME] = LB.w[ME] = 0; } loose.frame(dt); bumpT += dt; if (mine.on && loose.met > 0.7 && bumpT > 0.25) { cue('bump', 0, 0, loose.met * 0.5); bumpT = 0; bumpA = loose.met * 0.5; } } stepped = false;
  }
  return { car: api, flight, loose, frame, tail, get slip() { return slip; }, get spin() { return spin; }, get inner() { return P; }, depth: (x, z, h) => depth(x, z, h), before, tidy, /** For tests: a blow that changes its speed so, ahead, to the right, turning. */ blow(v, across, turns = 0) { mine.v += v; slip += across; spin += turns; }, get stoppedBy() { return stoppedBy; }, set stoppedBy(v) { stoppedBy = v; }, stats: () => (mine.on ? `driving ${(mine.v * 3.6).toFixed(0)} km/h` : `${park.left?.length ?? 0} cars moved`) };
}
