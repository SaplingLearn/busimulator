// Sitting down on a free bench, a low wall, two steps or the grass. The places are those the street's people sit at (people.spots, src/seats.js); steps are
// looked for where the player stands (stepSeat). Being seated and getting up are one thing with the gesture "sit" (key 6, src/gestures.js), which calls this.
//
//   createSit(ctx, { systems, ready, sits, idle, begin, up })      src/gestures.js
//     .near()             the best free seat within reach, or null: { x, z, y, h: where one stands before it and which way it faces, sx, sz: the place itself,
//                         high: m of the seat over the feet, feet: m from there to its front edge, out: m the feet stay before that (steps), back: one can lean }
//     .walk(p, s, dt)     the last steps there and round: true once he stands with his back to it
//     .update(dt)         E at the foot of the screen, and the view that goes round slowly while he sits and nobody touches anything
//     .lawn(x, z)         is that grass?      .snowed     does snow lie on it?
//   stepSeat(ground, x, y, z) -> the same for steps, pure
//
// THE PLAYER NEVER STANDS IN THE BENCH: his place stays where he stood before it, which is free ground, and only the body goes back on to the seat (poseDown,
// poseSeated in src/character.js). So a step, a jump on the map, a car or a fall while he sits needs nothing of its own.
//
// THE HINT. Seats are everywhere, so it only comes to who has walked up to one and stands still, and only when nothing else has a word to say (`last` in
// player.setInteract: doors, people, bikes, cars and trolleys come first). It goes after a few seconds and comes again once he has been away. E works all the same.
// Nothing runs while he walks. Test: node --expose-gc tools/test_sit.mjs
import { footing } from './land.js';
import { KIND } from './obstacles.js';
import { SPOT } from './people-places.js';
import { SPOT_FIELDS } from './poses.js';
import { nowInYear } from './season-choice.js';
import { createSoundGround } from './sound-ground.js';

export const SIT = {
  reach: 1.15, level: 0.5,      // m from him to where one stands before the seat, and no higher or lower
  body: 0.35,                   // m: his radius (PLAYER_RADIUS in src/player.js)
  feet: [0.26, 0.56],           // m before the front edge one stands: as near as there is room for him
  high: [0.26, 0.6],            // m a seat may be over the feet
  walk: 1.8, slow: 0.5, there: 0.02, most: 2.5, // m/s to the seat, the last bit; m; s: longer it does not take, or something is in the way
  round: 0.6, view: 0.06,       // rad: so near he has turned round when he begins to sit down; through his own eyes
  after: 0.7, shows: 7, away: 2.5, went: 1, // s he stands still before the hint comes, s it stays, m until it may come again; m he has walked since he was put there
  grass: 3, grassShows: 5, grassAgain: 240, // s: on a lawn, where one may sit anywhere, it takes longer and comes seldom
  up: 5,                        // s "get up" is said
  rests: 9, drift: 0.035,       // s without a hand on the view, rad/s it goes round from then on
  look: 0.5,                    // s between two looks whether the seat is still free
};
const HINT = 'E · sit down', HINT_GRASS = 'E · sit on the grass', HINT_UP = 'E · get up', CELL = 8, TAU = 2 * Math.PI;
const wrap = (a) => a - Math.round(a / TAU) * TAU, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/**
 * Steps that go up from (x, z), feet at y, near enough to sit down on the second one (or on the first that is high enough). ground(x, z, y) -> height.
 * What lies between, the lower step, is where no foot can be: `out`. null: none, too low, too high, too narrow.
 */
export function stepSeat(ground, x, y, z, S = SIT) {
  const at = (a, d, side = 0) => { const s = Math.sin(a), c = Math.cos(a), v = ground(x - s * d + c * side, z - c * d - s * side, y); return typeof v === 'number' ? v - y : NaN; };
  /** m ahead to where it first rises by `more`, to half a centimetre; NaN: it does not. */
  const rise = (a, more, most, side = 0) => { let d = 0; while (!(at(a, d, side) > more)) if ((d += 0.06) > most) return NaN; let lo = Math.max(0, d - 0.06), hi = d; while (hi - lo > 0.004) { const m = (lo + hi) / 2; if (at(a, m, side) > more) hi = m; else lo = m; } return hi; };
  let some = false; for (let k = 0; k < 8 && !some; k++) some = at(k * TAU / 8, 0.75) > 0.1; if (!some) return null; // (nearly everywhere)
  let a = NaN, first = 0.95; for (let k = 0; k < 24; k++) { const d = rise(k * TAU / 24, 0.08, first); if (d < first) { first = d; a = k * TAU / 24; } }
  if (!(a === a)) return null;
  for (let k = 0; k < 2; k++) { const l = rise(a, 0.08, 1.3, -0.2), r = rise(a, 0.08, 1.3, 0.2); if (!(Math.abs(l - r) < 0.2)) return null; a += Math.atan((r - l) / 0.4); } // square to the step
  first = rise(a, 0.08, 1.2); const edge = rise(a, S.high[0], first + 0.45); if (!(edge > 0)) return null;
  const high = at(a, edge + 0.1); if (!(high >= S.high[0] && high <= S.high[1])) return null;
  for (const [d, side] of [[0.05, 0], [0.27, 0], [0.12, -0.26], [0.12, 0.26], [0.27, -0.2], [0.27, 0.2]]) if (!(Math.abs(at(a, edge + d, side) - high) < 0.025)) return null; // level, wide and deep enough
  const out = edge - first > 0.04 ? edge - first + 0.1 : 0, feet = Math.max(0.32, out), d = edge - feet;
  for (const side of [-0.16, 0, 0.16]) for (const e of [0, 0.12]) if (!(Math.abs(at(a, d - e, side)) < 0.03)) return null; // where the feet are
  const s = Math.sin(a), c = Math.cos(a);
  return { x: x - s * d, z: z - c * d, y, h: wrap(a + Math.PI), sx: x - s * edge, sz: z - c * edge, high, feet, out, back: false };
}

export function createSit(ctx, { systems = {}, ready = () => true, sits = () => false, idle = () => true, begin = () => false, up = () => {}, win = globalThis } = {}) {
  const P = () => ctx.player, wish = { x: 0, z: 0 };
  // ---- the places ----------------------------------------------------------------------------------------------------------------
  let from = null, cells = null, known = null; // the list they were read from; cell -> places in it; place -> a seat, or null: nobody can stand before it
  function read(spots) {
    from = spots; cells = new Map(); known = new Map();
    for (let o = 0; o < spots.length; o += SPOT_FIELDS) { const k = spots[o + 4]; if (k !== SPOT.bench && k !== SPOT.sit) continue; const key = Math.floor(spots[o] / CELL) * 65536 + Math.floor(spots[o + 1] / CELL); (cells.get(key) ?? cells.set(key, []).get(key)).push(o); }
  }
  const free = (x, z, y, r) => { const f = footing(x, y, z); return (ctx.collision.forPlayer ?? ctx.collision).isFree(x, z, r, f, f + 1.75); };
  function seatOf(o) {
    if (known.has(o)) return known.get(o);
    const x = from[o], z = from[o + 1], y = from[o + 2], h = from[o + 3], s = Math.sin(h), c = Math.cos(h); let seat = null;
    for (let d = SIT.feet[0]; d <= SIT.feet[1] && !seat; d += 0.02) {
      const X = x - s * d, Z = z - c * d, g = P().groundAt(X, Z, y + 0.3), high = y + 0.45 - g; if (!(high >= SIT.high[0] && high <= SIT.high[1])) break;
      if (free(X, Z, g, SIT.body)) seat = { x: X, z: Z, y: g, h, sx: x, sz: z, high, feet: d, out: 0, back: from[o + 4] === SPOT.bench };
    }
    known.set(o, seat); return seat;
  }
  const open = (s) => !ctx.obstacles?.blocked || (ctx.obstacles.blocked(s.sx, s.sz, 0.25, KIND.player, s.y) < 0 && ctx.obstacles.blocked(s.x, s.z, 0.25, KIND.player, s.y) < 0); // nobody there, nobody before it
  /** Can he walk straight there? Not through the bench from behind. */
  function way(s, p) { const { x, y, z } = p.position, n = Math.ceil(Math.hypot(s.x - x, s.z - z) / 0.12); for (let i = 1; i < n; i++) if (!free(x + (s.x - x) * i / n, z + (s.z - z) * i / n, y, 0.3)) return false; return true; }
  const outside = (p) => !p.indoors && !!p.groundAt && !p.flying && !p.car && !p.rideState && !p.fallen && !ctx.ride?.on;
  function near() {
    const p = P(); if (!outside(p)) return null;
    const { x, y, z } = p.position, spots = systems.people?.spots; let best = null, least = SIT.reach;
    if (spots && spots !== from) read(spots);
    if (cells) for (let i = Math.floor((x - 2) / CELL); i <= Math.floor((x + 2) / CELL); i++) for (let j = Math.floor((z - 2) / CELL); j <= Math.floor((z + 2) / CELL); j++) for (const o of cells.get(i * 65536 + j) ?? []) {
      if (Math.abs(from[o] - x) > 2 || Math.abs(from[o + 1] - z) > 2) continue;
      const s = seatOf(o); if (!s || Math.abs(s.y - y) > SIT.level) continue; const d = Math.hypot(s.x - x, s.z - z); if (d < least && open(s) && way(s, p)) { least = d; best = s; }
    }
    if (best) return best;
    const s = stepSeat(p.groundAt, x, y, z);
    return s && free(s.x, s.z, y, 0.3) && roomy(s, y) && open(s) && way(s, p) && clearOfWays(s) ? s : null;
  }
  /** No railing and no wall where the body will be, on the steps. */
  const roomy = (s, y) => { const x = s.sx + Math.sin(s.h) * 0.18, z = s.sz + Math.cos(s.h) * 0.18, f = footing(x, y, z) + s.high; return (ctx.collision.forPlayer ?? ctx.collision).isFree(x, z, 0.2, f + 0.1, f + 0.9); };
  const clearOfWays = (s) => { const q = systems.people?.places; return !q || (q.roadClear(s.x, s.z) >= 0.3 && !(q.railSlack?.(s.x, s.z) < 0.3)); };

  // ---- the ground ----------------------------------------------------------------------------------------------------------------
  let earth = null;
  const lawn = (x, z) => { const data = ctx.ground?.data; if (!data) return false; return (earth ??= createSoundGround({ data, surface: ctx.surface })).under(x, z) === 'grass'; };
  const cold = () => nowInYear().lawns === 0;

  // ---- there ---------------------------------------------------------------------------------------------------------------------
  function walk(p, s, dt) {
    const { x, z } = p.position, dx = s.x - x, dz = s.z - z, d = Math.hypot(dx, dz);
    if (d > SIT.there) { const v = Math.min(clamp(d * 5, SIT.slow, SIT.walk), d / dt); wish.x = (dx / d) * v; wish.z = (dz / d) * v; p.lead(wish); return false; }
    wish.x = wish.z = 0; p.lead(wish);
    const r = wrap(s.h - p.yaw); const v = p.seesOut ? wrap(s.h - p.view.yaw) : 0; if (Math.abs(r) < SIT.round && Math.abs(v) < SIT.view) return true;
    if (v) p.turn(v * (1 - Math.exp(-7 * dt)), 0, true); else p.yaw += clamp(r, -9 * dt, 9 * dt); // (through his own eyes the view turns, and he with it)
    return false;
  }

  // ---- what is said ---------------------------------------------------------------------------------------------------------------
  let said = '', at = null, grass = -1, quiet = false; // quiet: it has been said here, or he has just sat
  const m = { still: 0, went: 0, look: 0, t: 0, wait: 0, sat: 0, x: NaN, z: NaN, qx: 0, qz: 0 }; // s and m that change with every picture: in one object, writing them costs no memory
  const hush = (p) => { said = ''; quiet = true; m.qx = p.position.x; m.qz = p.position.z; };
  const calm = !!win.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  function update(dt) {
    const p = P(), { x, z } = p.position; m.wait -= dt;
    if (sits()) { m.sat += dt; m.still = 0; hush(p); if (!calm && m.sat > SIT.rests && p.lookIdle > SIT.rests && !p.seesOut && ready()) p.turn(SIT.drift * dt, 0, true); return; }
    m.sat = 0;
    const far = Math.abs(x - m.x) + Math.abs(z - m.z); m.x = x; m.z = z; if (!(far < 3)) m.went = 0; else if (far > 1e-4) m.went += far; // (put somewhere)
    if (far > 1e-3 || p.pushing || !idle() || !outside(p) || !ready()) { m.still = m.look = 0; said = ''; at = null; grass = -1; if (quiet && Math.hypot(x - m.qx, z - m.qz) > SIT.away) quiet = false; return; }
    if ((m.still += dt) < SIT.after || m.went < SIT.went || quiet) return;
    if ((m.look -= dt) <= 0 && m.still < SIT.after + SIT.shows + 1) { m.look = SIT.look; at = at && open(at) ? at : near(); if (at && !said) { said = HINT; m.t = 0; } else if (!at && said === HINT) said = ''; }
    if (!at && !said && m.still > SIT.grass && grass < 0) { grass = m.wait <= 0 && !cold() && lawn(x, z) && begin(true) ? 1 : 0; if (grass) { said = HINT_GRASS; m.t = 0; m.wait = SIT.grassAgain; } }
    if (said && (m.t += dt) > (at ? SIT.shows : SIT.grassShows)) hush(p);
  }
  P()?.setInteract?.({ last: true, get hint() { return said; }, act() {
    const p = P(); if (sits() || !idle() || !ready() || p.byBike || p.speed > 0.5 || p.pushing || !outside(p)) return false;
    return (said === HINT_GRASS || near()) ? begin() : false;
  } });
  P()?.setInteract?.({ distance: 45, get hint() { return sits() && m.sat > 0.9 && m.sat < SIT.up + 0.9 ? HINT_UP : ''; }, act() { if (!sits()) return false; up(); return true; } }); // (who can be talked to comes first, a signpost after)
  return { near, walk, update, lawn, get snowed() { return cold(); }, get said() { return said; } };
}
