// The car from the future flies (docs/driving.md, "Flying"): only the body `hatchF`, for everybody, without a word typed.
//
//   createFlight(ctx, { mine, park, col, depth, hits, onRails, inner, say }) -> flight      made and asked by src/driving.js
//     rise()            Space was pressed: the second time within TAP seconds it takes off
//     fly(dt)           one step in the air; false: it stands on its wheels, and src/driving.js drives it
//     on, air, thrust   does it fly; the same, smoothed 0..1; how hard the jets push 0..1 (src/sound.js, src/vehicle-paint.js)
//     below             the height of what is under it (its shadow, the camera)
//     tilt(M), tip(eye, yaw)   how it is turned in the air, as a matrix and for the driver's eyes
//     stop()            it is somewhere else, on the ground (rescue, getting out)
//     frame(dt)         every picture, whoever drives: the trail (src/flying-trail.js)
//
// In the air: W pushes, S brakes and backs off, A and D turn, Space climbs, Shift sinks; with W held it also goes up and down where the
// player looks, never sideways. Nothing held: it comes to rest and hovers. Shift down near level ground sets it down.
//
// The car is a box here too. Each step goes no farther than STEP, and what the box then stands in pushes it back out: walls and
// moving bodies through driving's depth(), the crowns of the trees and what stands up out of the roofs (public/data/roofs.json,
// tools/bake_roofs.mjs) as bodies of their own. Under it lies a floor (ground, decks, water, roofs, the roofs of cars), over it a lid (the
// underside of a bridge or of a passage); it keeps a little above the one and below the other. If a step ends inside something
// all the same it is not taken. Nothing is allocated from picture to picture.
//
// Roofs: it lands only on the level, empty pieces roofs.json names (`pads`). There the ground is the roof, for the player's feet too
// (the wrapped groundAt), it ends at the pad's sides as at a wall, and the building below does not count (col.setPerch).
import { BODIES } from './vehicles.js';
import { footing, landY } from './land.js';
import { KIND } from './obstacles.js';
import { PIVOT, tilted } from './vehicle-tilt.js';
import { busShelterRoofs } from './bus-stops.js';
import { shelterRoofs } from './transit-data.js';
import { createFlyingTrail } from './flying-trail.js';
import { IMPACT, bounce, inertia } from './impact.js';

export const FLIES = 'hatchF';
export const AIR = {
  tap: 0.35,                          // s between the two presses of Space
  top: 42, back: 8,                   // m/s ahead and backwards
  push: 14, brake: 16, drag: 0.55,    // m/s^2, m/s^2, 1/s
  turn: 1.2, turnFast: 0.72,          // rad/s, standing and at full speed
  drift: 2.4,                         // 1/s: how fast it stops sliding sideways after a turn
  up: 11, down: 9, steep: 0.85,       // m/s with Space and Shift; rad it climbs or dives at most by looking
  ceiling: 180,                       // m over the campus
  low: 0.6, roof: 1.5,                // m it keeps over the ground, and over a roof
  high: 1.4,                          // m: the car's own height
  step: 0.35, radius: 2.5,            // m
  onto: 0.3,                          // m: so far under the roof of a car it still comes over it; lower it hits it
  lifts: 5, slips: 4,                 // m/s: up, out of a bus or a tram that drives into it; aside, from under a cornice that stops it on its way up
};
const HINT_UP = 'Space · up · Shift · down, and land', HINT_FIRST = 'Land first: Shift', HINT_ROUGH = 'Not level here: it hovers', LOOK_LEVEL = 0.05;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), damp = (r, dt) => 1 - Math.exp(-r * dt), ease = (t) => t * t * (3 - 2 * t);

let roofs = null; // roofs.json, once somebody sits in one: { pads: Float64Array x 7, tall: Float32Array x 7 }
export function setRoofs(json) {
  const pads = new Float64Array(json.pads.length * 7), tall = new Float32Array(json.tall.length);
  json.pads.forEach((p, i) => { for (let k = 0; k < 7; k++) pads[i * 7 + k] = p[k]; });
  for (let i = 0; i < tall.length; i++) tall[i] = json.tall[i] / (i % 7 === 2 ? 1000 : 10);
  roofs = { pads, tall };
}

export function createFlight(ctx, { mine, park, col, depth, hits, onRails, inner, say }) {
  const player = ctx.player, places = ctx.people?.places ?? null, plain = player.groundAt, decks = ctx.decks, O = () => ctx.obstacles;
  const trail = createFlyingTrail(ctx);
  const V = { x: 0.5, y: 0.5, z: 0.5 }, N = new Float64Array(3), S = new Float64Array(3), F = new Float64Array(3), E = new Float64Array(2), way = { x: 0.5, z: 0.5 }, LID = 1, LOW = 2; let roofed = false; // F: the floor, the lid, the ground alone; E: the way out from under a cornice, if that is the lid; roofed: is the floor a roof? (arrays: a number put into an object may be a new one to the collector)
  let on = false, tapT = 9, twice = false, yawV = 0, acc = 0, stall = 0, moves = false, thrust = 0, landing = false, spot = 0, spotPad = -1, clock = 0, since = 0, noteT = 0, below = 0, pad = -1, resting = -1, asked = false;

  // ---- the roof it stands on is ground ---------------------------------------------------------------------------------------------------
  /** Is (x, z) on pad i, m farther out counts too? */
  const onPad = (i, x, z, m = 0) => { const P = roofs.pads, o = i * 7, dx = x - P[o], dz = z - P[o + 1], s = Math.sin(P[o + 2]), c = Math.cos(P[o + 2]); return Math.abs(dx * s + dz * c) <= P[o + 3] + m && Math.abs(dx * c - dz * s) <= P[o + 4] + m; };
  if (plain) player.setGround((x, z, from) => {
    if (pad >= 0 && !on && from !== undefined && !player.flying && Math.abs(from - roofs.pads[pad * 7 + 5]) < 0.8 && onPad(pad, x, z, 1.5)) return onPad(pad, x, z) ? roofs.pads[pad * 7 + 5] : from + 1000; // (nobody steps up there: the pad ends as at a wall)
    return plain(x, z, from);
  });
  col.setPerch?.((x, z, y) => { if (pad < 0) return y; const h = roofs.pads[pad * 7 + 5]; return y > h - 0.6 && y < h + roofs.pads[pad * 7 + 6] && onPad(pad, x, z, 1.5) ? h + roofs.pads[pad * 7 + 6] + 0.01 : y; });

  // ---- what collision does not know: crowns, and what stands on the roofs --------------------------------------------------------------------
  // By squares of CELL m: things[k * 8] = x, z, half length, half width (0: round), base, top, sine and cosine of its heading
  const NOTHING = 0, BUILT = 1, THING = 2, LEAVES = 3, X = new Float64Array(2); let what = NOTHING, firm = 0, held = 0; // what bite() found the deepest, and where it touches; how deep in what never moves, there and where it is now
  const CELL = 12; let things = null, first = null, next = null, gx = 0, gz = 0, cols = 0, rows = 0, withRoofs = false;
  function gather() {
    const trees = ctx.ground?.treePlan?.trees ?? [], T = roofs?.tall ?? [], tram = ctx.transit, shelters = [], shelter = (...a) => shelters.push(a); if (tram?.layout) shelterRoofs(tram.layout, shelter); busShelterRoofs(tram?.busStops, shelter);
    const n = trees.length + T.length / 7 + shelters.length, B = col.border?.box ?? { minX: -2000, maxX: 2000, minZ: -1200, maxZ: 1200 };
    things = new Float32Array(n * 8); withRoofs = !!roofs; let k = 0; const thing = (x, z, a, b, y0, y1, h) => { const o = 8 * k++; things[o] = x; things[o + 1] = z; things[o + 2] = a; things[o + 3] = b; things[o + 4] = y0; things[o + 5] = y1; things[o + 6] = Math.sin(h); things[o + 7] = Math.cos(h); };
    for (const t of trees) { if (!(t.h > 2.5)) continue; const y = t.y ?? 0; thing(t.x, t.z, t.w * 0.46, 0, y + Math.min(t.h * 0.34, 4), y + t.h * 0.97, 0); }
    for (const a of shelters) thing(...a);
    for (let i = 0; i < T.length; i += 7) thing(T[i], T[i + 1], T[i + 3], T[i + 4], T[i + 5], T[i + 6], T[i + 2]);
    gx = B.minX - 40; gz = B.minZ - 40; cols = Math.ceil((B.maxX - gx + 40) / CELL); rows = Math.ceil((B.maxZ - gz + 40) / CELL); first = new Int32Array(cols * rows).fill(-1);
    const cells = []; for (let i = 0; i < k; i++) { const o = i * 8, w = things[o + 3], sn = Math.abs(things[o + 6]), cs = things[o + 7] < 0 ? -things[o + 7] : things[o + 7], r = w ? things[o + 2] * sn + w * cs : things[o + 2], q = w ? things[o + 2] * cs + w * sn : r; for (let b = Math.floor((things[o + 1] - q - 2.4 - gz) / CELL); b <= (things[o + 1] + q + 2.4 - gz) / CELL; b++) for (let a = Math.floor((things[o] - r - 2.4 - gx) / CELL); a <= (things[o] + r + 2.4 - gx) / CELL; a++) { if (a < 0 || b < 0 || a >= cols || b >= rows) continue; const c = b * cols + a; cells.push(i, first[c]); first[c] = cells.length / 2 - 1; } }
    next = Int32Array.from(cells);
  }
  const cellOf = (x, z) => { const a = Math.floor((x - gx) / CELL), b = Math.floor((z - gz) / CELL); return a < 0 || b < 0 || a >= cols || b >= rows ? -1 : first[b * cols + a]; };
  function ready() { // (when somebody gets in)
    if (!things) gather();
    if (roofs || asked) return; asked = true;
    const base = import.meta.env?.BASE_URL ?? '/'; if (typeof document === 'undefined' || !globalThis.fetch) return;
    fetch(`${base}data/roofs.json`).then((r) => (r.ok ? r.json() : null)).then((j) => { if (!j) return; setRoofs(j); if (!on) gather(); }).catch(() => { asked = false; }); // (without it: no landing on roofs)
  }

  /** How deep the car stands in something at (x, y, z), heading h: m; the way out in N. Without the leaves of trees: `leaves` false. */
  function bite(x, y, z, h, leaves = true) {
    const was = mine.y; mine.y = y; let worst = depth(x, z, h); mine.y = was; N[0] = depth.out.nx; N[1] = 0; N[2] = depth.out.nz; what = worst > 0 ? BUILT : NOTHING; firm = depth.out.fixed;
    const sn = Math.sin(h), cs = Math.cos(h);
    for (let c = cellOf(x, z); c >= 0; c = next[c * 2 + 1]) {
      const o = next[c * 2] * 8, y0 = things[o + 4], y1 = things[o + 5]; if (y > y1 - 0.01 || y + AIR.high < y0 + 0.02) continue;
      const tx = things[o], tz = things[o + 1], a = things[o + 2], b = things[o + 3], dx = x - tx, dz = z - tz;
      if (b) { // a box: the car as a circle round its middle and one at each end
        const S0 = things[o + 6], C0 = things[o + 7];
        for (let u = -1; u < 2; u++) {
          const qx = dx - sn * u * 1.25, qz = dz - cs * u * 1.25, pu = -qx * S0 - qz * C0, pv = qx * C0 - qz * S0, ou = Math.abs(pu) - a, ov = Math.abs(pv) - b, ey = y1 - y; if (ou >= 0.9 || ov >= 0.9) continue;
          const round = ou > 0 && ov > 0 ? Math.sqrt(ou * ou + ov * ov) : 0, d = round ? Math.min(0.9 - round, ey) : Math.min(0.9 - Math.max(ou, ov), ey); if (d > firm) firm = d; if (d <= worst) continue; worst = d; what = THING; X[0] = x - sn * u * 1.25; X[1] = z - cs * u * 1.25; // (round its corners)
          let fu = 0, fv = 0; if (d === ey) { N[0] = N[2] = 0; N[1] = 1; continue; } if (round) { fu = ou / round; fv = ov / round; } else if (ou > ov) fu = 1; else fv = 1;
          if (pu < 0) fu = -fu; if (pv < 0) fv = -fv; N[0] = -S0 * fu + C0 * fv; N[1] = 0; N[2] = -C0 * fu - S0 * fv; X[0] -= N[0] * 0.9; X[1] -= N[2] * 0.9;
        }
      } else if (leaves) { // a crown: an egg, the car three balls
        const m = (y0 + y1) / 2, ry = (y1 - y0) / 2 + 0.6, r = a + 0.8, py = (y + 0.7 - m) / ry; if (dx * dx + dz * dz > (r + 1.3) * (r + 1.3)) continue;
        for (let u = -1; u < 2; u++) {
          const px = (dx - sn * u * 1.25) / r, pz = (dz - cs * u * 1.25) / r, q = Math.sqrt(px * px + py * py + pz * pz); if (q >= 1 || py < -0.5 * q) continue; // (from below it goes up through the leaves, or it would be caught between a tree and a wall)
          const d = (1 - q) * Math.min(r, ry); if (d <= worst) continue; worst = d; what = LEAVES; X[0] = x - sn * u * 1.25; X[1] = z - cs * u * 1.25; if (q > 0.05) { N[0] = px / q; N[1] = Math.max(0, py / q); N[2] = pz / q; } else { N[0] = 0; N[1] = 1; N[2] = 0; }
          const l = Math.sqrt(N[0] * N[0] + N[1] * N[1] + N[2] * N[2]); N[0] /= l; N[1] /= l; N[2] /= l;
        }
      }
    }
    return worst;
  }
  /** What is under and over the car there, into F. */
  function scan(x, y, z, h) {
    const sn = Math.sin(h), cs = Math.cos(h), hl = mine.hl - 0.05, hw = mine.hw - 0.05; F[0] = -Infinity; F[LOW] = -Infinity; F[LID] = Infinity; E[0] = E[1] = 0; roofed = false;
    for (let u = -1; u < 2; u++) for (let v = -1; v < 2; v++) {
      const px = x - sn * u * hl + cs * v * hw, pz = z - cs * u * hl - sn * v * hw, land = landY(px, pz), over = decks?.over ? decks.over(px, pz) + land : Infinity, under = y + AIR.high < over + 0.3 && over < 1e6;
      if (under) F[LID] = Math.min(F[LID], over);
      const g = Math.max(land - 0.4, inner().under(px, pz, under ? land : Math.max(y, land))); // (over the turnpike's cutting it stays up)
      F[LOW] = Math.max(F[LOW], g); if (g > F[0]) { F[0] = g; roofed = false; }
      if (col.spanAt) {
        const f = footing(px, y, pz), off = y - f; col.spanAt(px, pz, f, S, AIR.high); if (S[1] < 1e6) F[LID] = Math.min(F[LID], S[1] + (f > 0 ? off : land)); // (close to the ground every height counts as 0: what hangs there does not rise with the car)
        const top = Math.max(S[0], S[2]); if (top > -1e6) { const home = pad >= 0 && onPad(pad, px, pz) && y > roofs.pads[pad * 7 + 5] - 0.3, t = home ? roofs.pads[pad * 7 + 5] : top + off; if (t > F[0]) { F[0] = t; roofed = t > g + 1.5; } }
      }
    }
    for (let c = cellOf(x, z); c >= 0; c = next[c * 2 + 1]) { // what stands on a roof, or out of a wall: over it, under it
      const o = next[c * 2] * 8, b = things[o + 3], y1 = things[o + 5]; if (!b || (y > y1 - 0.4 ? y1 <= F[0] : y + AIR.high > things[o + 4] + 0.3)) continue; const dx = x - things[o], dz = z - things[o + 1], S0 = things[o + 6], C0 = things[o + 7];
      const q = Math.abs(sn * S0 + cs * C0), p = Math.abs(sn * C0 - cs * S0), v = dx * C0 - dz * S0, u = -dx * S0 - dz * C0, eu = things[o + 2] + hl * q + hw * p - Math.abs(u), ev = b + hl * p + hw * q - Math.abs(v); if (eu <= 0 || ev <= 0) continue;
      if (y > y1 - 0.4) { F[0] = y1; roofed = true; } else if (things[o + 4] < F[LID]) { F[LID] = things[o + 4]; if (ev < eu) { const t = v < 0 ? -1 : 1; E[0] = C0 * t; E[1] = -S0 * t; } else { const t = u < 0 ? 1 : -1; E[0] = S0 * t; E[1] = C0 * t; } }
    }
    const o = O(), R = hl + 0.3; // whoever is under it: a bus, a tram, people
    for (let i = 0; i < o.count; i++) {
      if (o.open[i] === 2 || o.kind[i] === KIND.player) continue; const dx = x - o.x[i], dz = z - o.z[i], r = R + o.r[i]; if (dx * dx + dz * dz > r * r) continue;
      const top = (o.y[i] || 0) + hits.roof(i); if (top <= F[0] || y < top - AIR.onto || y > top + 6) continue; // (lower than that it does not come over it, it runs into it)
      const s = Math.sin(o.heading[i]), c = Math.cos(o.heading[i]); if (Math.abs(dx * s + dz * c) < o.hl[i] + R && Math.abs(dx * c - dz * s) < o.hw[i] + 1.5) F[0] = top;
    }
  }

  // ---- landing -------------------------------------------------------------------------------------------------------------------------------
  /** Can it stand here? Its height then in `spot`, the pad in `spotPad` (-1: the ground). */
  function level(x, z, h) {
    const sn = Math.sin(h), cs = Math.cos(h), hl = mine.hl, hw = mine.hw; spotPad = -1;
    if (roofed) {
      if (roofs) for (let i = 0, P = roofs.pads; i < P.length / 7; i++) {
        const o = i * 7; if (Math.abs(P[o] - x) > P[o + 3] + 3 || Math.abs(P[o + 1] - z) > P[o + 3] + 3 || Math.abs(P[o + 5] - F[0]) > P[o + 6] + 0.4) continue; let all = true;
        for (let q = 0; q < 4 && all; q++) { const u = (q & 1 ? 1 : -1) * (hl + 0.1), v = (q & 2 ? 1 : -1) * (hw + 0.1); all = onPad(i, x - sn * u + cs * v, z - cs * u - sn * v); }
        if (all) { spot = P[o + 5]; spotPad = i; return true; }
      }
      return false;
    }
    const at = (u, v) => inner().under(x - sn * u + cs * v, z - cs * u - sn * v, Math.max(F[LOW], mine.y - 1)), W = BODIES[park.body[mine.k]].wheels, a = W[0].u, b = W[1].u, w = hw - 0.15;
    const fl = at(a, -w), fr = at(a, w), rl = at(b, -w), rr = at(b, w), f = (fl + fr) / 2, r = (rl + rr) / 2, slope = (f - r) / (a - b), side = (fr + rr - fl - rl) / 2, twist = fr - fl - rr + rl;
    if (Math.abs(slope) > 0.11 || Math.abs(side) > 0.16 || Math.abs(twist) > 0.18) return false;
    const nose = at(hl, 0) - (f + slope * (hl - a)), tail = at(-hl, 0) - (r - slope * (hl + b)); if (Math.abs(nose) > 0.2 || Math.abs(tail) > 0.2) return false;
    if (Math.min(fl, fr, rl, rr) < landY(x, z) - 0.6 || (col.border && col.border.distance(x, z) < mine.hl + 0.2)) return false; // (the cutting, the river)
    const was = mine.y; mine.y = f - slope * a; mine.wings = false; const d = depth(x, z, h); mine.wings = true; if (d > 0 || onRails()) { mine.y = was; return false; }
    spot = mine.y; mine.y = was; return true;
  }
  function takeOff() {
    ready(); on = true; mine.wings = true; since = 0; landing = false; twice = false; if (roofs && !withRoofs) gather();
    V.x = -Math.sin(mine.h) * mine.v; V.z = -Math.cos(mine.h) * mine.v; V.y = 2.5; acc = 0; yawV = 0;
  }
  function touchDown() {
    on = false; mine.wings = false; landing = false; mine.y = spot; pad = spotPad; resting = -1; mine.v = -Math.sin(mine.h) * V.x - Math.cos(mine.h) * V.z; if (Math.abs(mine.v) < 0.4) mine.v = 0;
    V.x = V.y = V.z = 0; yawV = 0; flight.touched++;
  }
  /** Back on the ground without having landed. */
  function stop() { if (on) { on = false; mine.wings = false; } if (mine.on) { mine.air = mine.fold = mine.pitch = mine.bank = 0; pad = -1; } landing = twice = false; V.x = V.y = V.z = yawV = thrust = 0; trail.clear(); }

  // ---- one step ---------------------------------------------------------------------------------------------------------------------------------
  function fly(dt) {
    tapT += dt; clock += dt; noteT = Math.max(0, noteT - dt); if (noteT === 0) flight.note = '';
    if (twice && !on) takeOff();
    mine.air = clamp(mine.air + (on ? dt : -dt) * 1.6, 0, 1);
    if (!on) { const k = damp(7, dt); mine.pitch -= mine.pitch * k; mine.bank -= mine.bank * k; mine.fold = Math.max(0, mine.fold - dt * 3); thrust -= thrust * damp(3, dt); if (mine.air === 0 && Math.abs(mine.pitch) + Math.abs(mine.bank) < 1e-4) mine.pitch = mine.bank = 0; below = mine.y; return false; }
    since += dt; const P = inner(), T0 = P.stick, by = T0?.on && Math.hypot(T0.x, T0.y) > 0.12, W = by ? T0.y > 0.3 : P.held('KeyW') && !P.held('KeyS'), B = by ? T0.y < -0.4 : P.held('KeyS') && !P.held('KeyW');
    const rise = P.held('Space'), sink = (P.held('ShiftLeft') || P.held('ShiftRight')) && !rise, side = by ? -clamp(T0.x * 1.15, -1, 1) : (P.held('KeyA') ? 1 : 0) - (P.held('KeyD') ? 1 : 0);
    if (col.border?.soften(mine.x, mine.z, V, 'x', 'z', AIR.radius)) P.edge();
    moves = rise || sink; hits.begin(dt); scan(mine.x, mine.y, mine.z, mine.h); const over = mine.y - F[0]; below = F[0];
    if (!rise || (E[0] === 0 && E[1] === 0) || F[LID] - mine.y - AIR.high > 0.4) stall = 0; else { // out to the side; where that way is shut, after a while another
      stall += dt; for (let q = Math.floor(stall / 0.7) % 4; q > 0; q--) { const e = E[0]; E[0] = E[1]; E[1] = -e; } const v = V.x * E[0] + V.z * E[1]; if (v < AIR.slips) { const a = Math.min(AIR.slips - v, 14 * dt); V.x += E[0] * a; V.z += E[1] * a; } }

    // ahead
    const s0 = Math.sin(mine.h), c0 = Math.cos(mine.h); let u = -V.x * s0 - V.z * c0, a;
    if (W) a = Math.min(AIR.push, (AIR.top - u) * 0.75); else if (B) a = u > 0 ? -AIR.brake : -(u + AIR.back) * 1.4; else a = -u * AIR.drag - clamp(u, -0.5, 0.5);
    if (sink && !W && over < 7) a = -u * 2.2; // coming down it comes to rest
    acc += (a - acc) * damp(5, dt); u = hits.yields(u + acc * dt, W, B, dt); thrust += ((W ? 0.55 + 0.45 * clamp(1 - u / AIR.top, 0, 1) : B ? 0.25 : rise ? 0.4 : 0.1) - thrust) * damp(3.5, dt);
    const fast = clamp(u / AIR.top, 0, 1); yawV += (side * (AIR.turn + (AIR.turnFast - AIR.turn) * fast) - yawV) * damp(4, dt);
    // sideways: what is left of the way it went before the turn
    const h1 = mine.h + yawV * dt, s1 = Math.sin(h1), c1 = Math.cos(h1), slip = (V.x * c0 - V.z * s0) * Math.exp(-(landing ? 6 : AIR.drift) * dt);
    { const vx = -s0 * u + c0 * slip, vz = -c0 * u - s0 * slip, f = -vx * s1 - vz * c1, r = (vx * c1 - vz * s1); V.x = -s1 * f + c1 * r; V.z = -c1 * f - s1 * r; }

    // up and down
    const up = P.up + (P.eyes ? 0.07 : 0), off = Math.max(0, Math.abs(up) - LOOK_LEVEL) * Math.sign(up), climb = W ? clamp(off * (P.eyes ? 1.1 : 1.5), -AIR.steep, AIR.steep) : 0;
    let want = Math.sin(climb) * Math.max(0, u) * 0.8 + (rise ? AIR.up + u * 0.12 : 0) - (sink ? AIR.down : 0) + Math.sin(clock * 1.7) * 0.07 * (1 - fast);
    landing = sink && !W && over < 4.5 && Math.abs(u) < 5 && level(mine.x, mine.z, mine.h);
    if (landing && spotPad >= 0) pad = spotPad;
    const rest = landing ? spot : F[0] + (roofed ? AIR.roof : AIR.low), gap = mine.y - rest;
    if (landing) want = -clamp(gap * 1.6, 0.35, 6) * (gap < 0.5 && mine.fold > 0.1 ? 0 : 1);
    else {
      want = Math.max(want, gap > 0 ? -(gap * 2.2) : Math.min(6, -gap * 2.5));
      if (sink && gap < 0.3 && !W && Math.abs(u) < 3 && since > 1.5 && noteT === 0) { flight.note = HINT_ROUGH; noteT = 1.2; }
      if (u > 3 && mine.y < 60) { scan(mine.x + V.x * 0.5, mine.y, mine.z + V.z * 0.5, h1); const more = F[0] + (roofed ? AIR.roof : AIR.low) - mine.y; if (more > 0 && more < 3.2) want = Math.max(want, more * 2.4); } // over a kerb, a car, a rise of the ground
    }
    want = Math.min(want, (AIR.ceiling - mine.y) * 1.0); V.y += (want - V.y) * damp(landing ? 6 : gap < 1 && V.y < want ? 7 : 3.2, dt);

    // the way: what it meets there gives it a blow, as on the ground (`hits` in src/driving.js)
    const far = Math.sqrt(V.x * V.x + V.y * V.y + V.z * V.z) * dt, n = Math.max(1, Math.ceil(far / AIR.step), hits.steps(dt)), t = dt / n, h0 = mine.h; let b0 = bite(mine.x, mine.y, mine.z, mine.h); held = firm;
    for (let i = 0; i < n; i++) { hits.late = (i + 1) * t; b0 = go(t, mine.h + yawV * t, b0); hits.sub(t); }
    hits.end(dt);
    const at = P.pos; way.x = mine.x; way.z = mine.z;

    // how it holds itself
    const v2 = -V.x * Math.sin(mine.h) - V.z * Math.cos(mine.h), near = clamp((mine.y - rest) / 2, landing ? 0 : 0.35, 1), k = damp(3.2, dt);
    mine.pitch += (clamp(Math.atan2(V.y, Math.max(Math.abs(v2), 26)) * 0.85 + clamp(acc, -10, 10) * 0.007, -0.5, 0.5) * near - mine.pitch) * k; mine.bank += (clamp(yawV * (0.12 + Math.max(0, v2) * 0.018), -0.55, 0.55) * near - mine.bank) * k;
    mine.fold = clamp(mine.fold + ((landing || over < 0.35) ? -dt * 2.6 : since > 0.25 ? dt * 1.5 : 0), 0, 1);
    mine.v = v2; mine.steer -= mine.steer * damp(5, dt); mine.slope -= mine.slope * damp(4, dt); mine.roll = (mine.roll + dt * (2 + 9 * thrust)) % (Math.PI * 2); mine.lights = B && v2 > 1 ? 2 : 0;
    flight.turn = (mine.h - h0) / dt; at.set(mine.x, mine.y, mine.z); P.vel.set(V.x, V.z);
    if (landing && mine.y <= spot + 0.03 && mine.fold <= 0.02) touchDown();
    return true;
  }
  /** It would stand in something there, as bite() has just said: a blow if they meet fast enough, else it only leans on it. */
  function meets(x, z, h) {
    const nx = N[0], ny = N[1], nz = N[2]; let hit = 0; if (what === LEAVES || ny) { hits.ux = hits.uz = 0; hit = brushes(nx, ny, nz, h); } else hit = hits.struck(x, z, h, nx, nz, what === THING, X[0], X[1]); if (hit > IMPACT.quiet) acc = Math.min(acc, 0); if (hit > 0 && what !== LEAVES && !ny && hits.gives) return; // (it goes on with what it pushes)
    const into = (V.x - hits.ux) * nx + V.y * ny + (V.z - hits.uz) * nz; if (into < 0) { V.x -= nx * into; V.y -= ny * into; V.z -= nz * into; }
  }
  /** Leaves, and what has a top: a blow in space. They met at so many m/s; 0: none. */
  function brushes(nx, ny, nz, h) {
    const into = -(V.x * nx + V.y * ny + V.z * nz); if (into < IMPACT.quiet) return 0; const an = (X[1] - mine.z) * nx - (X[0] - mine.x) * nz, I = inertia(mine.hl, mine.hw), J = (into * (1 + bounce(into))) / (1 + (an * an) / I);
    const vx = V.x, vz = V.z; V.x += nx * J; V.y += ny * J; V.z += nz * J; yawV += (an * J) / I; hits.felt(what === LEAVES ? into * 0.6 : into, V.x - vx, V.z - vz); return into;
  }
  /** A small step of t seconds; how deep it stands after it. */
  function go(t, h, b0) {
    const y0 = mine.y; let x = mine.x + V.x * t, y = y0 + V.y * t, z = mine.z + V.z * t, b = 0;
    if (col.border) { way.x = x; way.z = z; if (col.border.keep(way, AIR.radius * 0.9)) inner().edge(); const d = Math.abs(way.x - x) + Math.abs(way.z - z); if (d < 1) { x = way.x; z = way.z; } }
    // up into what hangs over it, down onto a post: that it does not do, but slips aside (else it would stand in it, and be thrown out)
    if (V.y > 0) { scan(mine.x, y0, mine.z, mine.h); const top = F[LID] - AIR.high; if (y > top && y0 <= top + 0.02) { y = Math.max(y0, top); if (V.y > 3) hits.felt(V.y, 0, 0); V.y = 0; } }
    if (y !== y0 && !landing && bite(mine.x, y, mine.z, mine.h, false) > 1e-3 && firm > held + 1e-3) {
      if (Math.abs(V.y) > 3) hits.felt(Math.abs(V.y), 0, 0); y = y0; V.y = 0; if (moves && stall === 0) { const v = V.x * N[0] + V.z * N[2], a = clamp(AIR.slips - v, 0, 14 * t); V.x += N[0] * a; V.z += N[2] * a; x = mine.x + V.x * t; z = mine.z + V.z * t; }
    }
    const freed = b0 <= 1e-3; // (else something has come into it: it is let out slowly)
    for (let turn = 0; turn < 2; turn++) { // with the turn of the nose, else without
      let room = freed ? Math.min(AIR.step * 1.5, 0.03 + (Math.sqrt(V.x * V.x + V.y * V.y + V.z * V.z) * 1.15 + Math.abs(h - mine.h) / t * 2.4) * t) : 4 * t; // (no farther out than it has come in)
      for (let i = 0; i < 5; i++) {
        b = bite(x, y, z, h); if (b <= 1e-3 || room <= 0) break; if (i === 0 && !freed) { const v = hits.pushes(); room += v * t * 1.3; if (v > 1 && b > 0.3) V.y = Math.max(V.y, AIR.lifts); } // (a tram does not stop for it)
        const p = Math.min(b + 0.004, room), n0 = N[0], n1 = N[1], n2 = N[2]; room -= p; meets(x, z, h); x += n0 * p; y += n1 * p; z += n2 * p;
      }
      if (b <= 1e-3 || turn) break; h = mine.h; x = mine.x + V.x * t; y = mine.y + V.y * t; z = mine.z + V.z * t;
    }
    const sunk = firm; scan(x, y, z, h);
    if (landing) { if (y < spot) y = spot; } else if (y < F[0]) { // the edge of a deck or a platform: a wall when it is high
      if (F[0] - y > 0.7 && F[0] - y0 > 0.7) { scan(mine.x, y0, mine.z, mine.h); if (y0 >= F[0] - 0.7) { const v = Math.sqrt(V.x * V.x + V.z * V.z); if (v < 1 || !hits.struck(x, z, h, -V.x / v, -V.z / v, true, mine.x, mine.z)) { V.x *= 0.5; V.z *= 0.5; } mine.y = Math.max(y0, Math.min(y, y0 + 0.2)); return b0; } y = Math.max(y, y0 + Math.max(0, V.y) * t); } else { y = Math.min(F[0], y0 + 0.3); if (V.y < 0) { const v = -V.y; V.y = v * bounce(v); if (v > IMPACT.quiet) hits.felt(v, 0, 0); } }
    }
    if (y + AIR.high > F[LID]) { const under = F[LID] - AIR.high; if (y0 <= under + 0.02) { y = Math.min(y, Math.max(under, Math.min(y0, y))); y = Math.min(y, Math.max(y0, under)); if (V.y > 0) { if (V.y > 3) hits.felt(V.y, 0, 0); V.y = 0; } } }
    if (!(b <= 1e-3 || (sunk <= 1e-3 && what === LEAVES) || ((b < b0 - 1e-5 || (b <= b0 && b < 0.05)) && (sunk <= 1e-3 || sunk <= held)))) { // no way out of it, or only into a wall: it is not taken; up is always open (leaves give way: between a tree and a post it would be caught)
      V.x *= 0.3; V.z *= 0.3; let up = mine.y + Math.max(V.y, 0) * t; if (up > mine.y) { scan(mine.x, mine.y, mine.z, mine.h); if (mine.y + AIR.high <= F[LID] + 0.02 && up + AIR.high > F[LID]) { up = mine.y; V.y = 0; } } // (but not into what hangs over it)
      if (up > mine.y && bite(mine.x, up, mine.z, mine.h, false) <= Math.max(1e-3, bite(mine.x, mine.y, mine.z, mine.h, false)) + 1e-6) mine.y = up; else if (V.y < 0) V.y *= 0.3; return b0;
    }
    if (!(x - x === 0 && y - y === 0 && z - z === 0)) return b0;
    mine.x = x; mine.y = y; mine.z = z; mine.h = h; held = sunk; return b;
  }

  // ---- how it is drawn ------------------------------------------------------------------------------------------------------------------------------
  const flight = {
    trail, touched: 0, note: '', turn: 0, ready, stop, fly, get on() { return on; }, get landing() { return landing; }, get air() { return ease(mine.air); }, get thrust() { return on ? thrust : thrust * mine.air; }, get below() { return below; }, get velocity() { return V; }, get pad() { return pad; },
    /** Is this the kind that can? */ can: () => mine.on && BODIES[park.body[mine.k]].name === FLIES,
    rise(at_once = false) { if (on || !mine.runs || !flight.can()) return; if (at_once || tapT < AIR.tap) { twice = true; tapT = 9; } else tapT = 0; },
    get hint() { return !on ? '' : flight.note || (since < 7 ? HINT_UP : ''); }, first() { say(HINT_FIRST); },
    /** Car k is left standing on a roof (or k is taken home from there). */
    left(k) { resting = pad >= 0 ? k : -1; }, high: (k) => k === resting,
    tilt(M) { return tilted(M, mine.pitch, mine.bank); },
    tip(eye, yaw) { // eye: from the car's feet, in the world's directions
      if (!mine.pitch && !mine.bank) return; const c = Math.cos(yaw), s = Math.sin(yaw), x = eye.x * c - eye.z * s, z = eye.x * s + eye.z * c, y = eye.y - PIVOT;
      const cb = Math.cos(mine.bank), sb = Math.sin(mine.bank), cp = Math.cos(mine.pitch), sp = Math.sin(mine.pitch), x1 = x * cb - y * sb, y1 = x * sb + y * cb, y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp;
      eye.set(x1 * c + z2 * s, y2 + PIVOT, -x1 * s + z2 * c);
    },
    frame(dt) { trail.update(dt, mine.on && flight.can() ? mine : null, on ? Math.sqrt(V.x * V.x + V.y * V.y + V.z * V.z) : 0, thrust); },
    // for the test
    /** rad/s to the left: what a blow changes. */ get spin() { return yawV; }, set spin(v) { yawV = v; },
    /** Whom it hits costs it some of its speed. */ slow(k, by) { const v = Math.sqrt(V.x * V.x + V.z * V.z), q = v > 0 ? Math.max(0, v * k - by) / v : 0; V.x *= q; V.z *= q; },
    bite, scan, F, get roofed() { return roofed; }, level: (x, z, h) => { scan(x, mine.y, z, h); return level(x, z, h) ? spot : NaN; }, roofs: () => roofs,
  };
  return flight;
}
