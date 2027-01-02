// A train as something one can be in: where its rooms, doors, seats and standing places are, where every part of it is at a
// moment, when its doors open and how many ride in it. Pure, no three.js: the ride (src/tram-ride.js), the riders
// (src/tram-riders.js), the inside (src/tram-inside.js), src/transit.js and the simulation of the people, also in the worker, go by it.
//
// THE CAR'S OWN COORDINATES: d metres behind the train's front, w metres to the right of the way it goes (the platforms are
// there), h metres above the floor. The five sections are stiff and stand on the rails with both ends, so in a bend the
// train is a chain of straight pieces; in the bellows between two of them everything lies between the two (toWorld()).
//
// The lengths repeat TRAIN_SECTIONS and the doors of src/transit.js; tools/test_tram_ride.mjs holds them against each other.
import { B_BRANCH_LINE, SERVICE } from './transit-schedule.js';

export const CAR = {
  length: 45.5, half: 1.325,       // m: the train, half a body's width
  wall: 1.275, floor: 0.5, ceiling: 2.94, rail: 0.24, // the inside; heights in the section's frame, whose 0 is the top of the rails (rail: of these above the bed)
  body: 0.24,                      // m: how wide somebody is in here
  aisle: 0.46, gangway: 0.7,       // m from the middle: where the benches begin; half the opening between two sections
  edge: 1.45,                      // m: the platform's edge (DIMS.platformEdge)
  sill: 1.8,                       // m: farther out one stands on the platform
};
/** s of a stop: the doors begin to open, are open; begin to close, are shut. latest: for whoever stands in one it waits so long, and then he is taken along or let out. */
export const DOORS = { from: 0.8, open: 2, close: 17.3, shut: 18.5, latest: 18.4 };

const T8 = { room: 1.75, pitch: 0.84 }, T7 = { room: 1.45, pitch: 0.95 };
/** facing: does its +x end look forward? room: [from, to] of the room, d; door: its middle, d, and width; every section has one a side. */
export const SECTIONS = [
  { id: 't8a', car: 0, d0: 0, len: 9, facing: 1, cab: true, door: 5.22, width: 1.3, pitch: T8.pitch, room: [T8.room, 8.94] },
  { id: 't8m', car: 0, d0: 9.5, len: 3.6, facing: 1, cab: false, door: 11.3, width: 1.6, pitch: T8.pitch, room: [9.56, 13.04] },
  { id: 't8b', car: 0, d0: 13.6, len: 9, facing: -1, cab: true, door: 17.38, width: 1.3, pitch: T8.pitch, room: [13.66, 22.6 - T8.room] },
  { id: 't7a', car: 1, d0: 23.5, len: 10.75, facing: 1, cab: true, door: 26.295, width: 1.25, pitch: T7.pitch, room: [23.5 + T7.room, 34.19] },
  { id: 't7b', car: 1, d0: 34.75, len: 10.75, facing: -1, cab: true, door: 42.705, width: 1.25, pitch: T7.pitch, room: [34.81, 45.5 - T7.room] },
];
export const CARS = [{ from: SECTIONS[0].room[0], to: SECTIONS[2].room[1], a: 0, b: 3 }, { from: SECTIONS[3].room[0], to: SECTIONS[4].room[1], a: 3, b: 5 }];
/** d of a section's own x, and back (the same formula). */
export const xToD = (S, x) => S.d0 + S.len / 2 - S.facing * x;
export const dToX = (S, d) => (S.d0 + S.len / 2 - d) * S.facing;

const hash = (a, b = 0, c = 0, e = 0) => { let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 17, 0xc2b2ae35) ^ Math.imul(c + 101, 0x27d4eb2d) ^ Math.imul(e + 977, 0x165667b1); x ^= x >>> 15; x = Math.imul(x, 0x2c1b3c6d); x ^= x >>> 12; x = Math.imul(x, 0x297a2d39); return ((x ^ (x >>> 15)) >>> 0) / 4294967296; };

/** Where the benches stand: [from, to] along the car between door, bulkhead and bellows, in d. */
function rowsOf(S) {
  const [a, b] = S.room, da = S.door - S.width / 2 - 0.12, db = S.door + S.width / 2 + 0.12, out = [];
  for (let [p, q] of [[a, da], [db, b]]) {
    if (S.pitch === T7.pitch) { if (S.facing > 0 && q === b) q -= 1.2; if (S.facing < 0 && p === a) p += 1.2; } // room for standing beside the bellows
    const n = Math.floor((q - p) / S.pitch); if (n > 0) out.push({ from: p, to: q, n, pitch: (q - p) / n });
  }
  return out;
}
/** Of a seat, m: its front edge before the bench's middle; how high it is over the floor; how far before that edge one stands who is about to sit down. */
export const SEAT = { front: 0.25, high: 0.45, feet: 0.21 };
/** Benches: { k section, d of its middle, side (-1, 1), turn: looks forward (1) or back }; places: { k, d, w, turn, stand, rank 0..1: who comes first, side, lean }.
 *  d of a seat is its front edge, as the seated poses have it (src/character.js); foot: d of where the player stands before it, `feet` m from that edge, and stays while he sits. */
export const BENCHES = [], PLACES = [];
SECTIONS.forEach((S, k) => {
  S.rows = rowsOf(S);
  const turn = S.facing;
  for (const r of S.rows) for (let i = 0; i < r.n; i++) for (const side of [-1, 1]) {
    const d = turn > 0 ? r.from + r.pitch * (i + 0.58) : r.from + r.pitch * (i + 0.42), first = turn > 0 ? i === 0 : i === r.n - 1; BENCHES.push({ k, d, side, turn });
    const feet = Math.max(0.1, Math.min(SEAT.feet, (first ? r.pitch * 0.58 : Infinity) - SEAT.front - 0.14)), at = d - turn * SEAT.front; // (before the first of a row there is a screen)
    for (const w of [1.055, 0.67]) PLACES.push({ k, d: at, w: w * side, turn, stand: false, rank: 0, feet, foot: at - turn * feet });
  }
  // standing: beside the closed doors, never before those that open; and beside the bellows
  for (const [dd, w] of [[-0.42, -0.98], [0.42, -0.98]]) PLACES.push({ k, d: S.door + dd, w, turn: dd < 0 ? 1 : -1, stand: true, rank: 0, feet: 0, foot: S.door + dd });
});
PLACES.forEach((p, i) => { const h = hash(i, 5); p.rank = p.stand ? 0.45 + 0.55 * h : h; p.id = i; });
{ const by = [...PLACES].sort((a, b) => a.rank - b.rank); by.forEach((p, i) => { p.rank = i / by.length; }); }

// ---- where it is -----------------------------------------------------------------------------------------------------------
export const createFrame = () => ({ p: new Float64Array(SECTIONS.length * 6), y: 0, dir: 1, s: 0 });
// L.at() of the layout as a table, read without a new number in memory: x, y, z of the middle between the tracks and from there to the outbound one
const tables = new WeakMap(), FROM = -240, STEP = 0.5;
function tableOf(L) {
  let t = tables.get(L); if (t) return t; const n = Math.ceil((L.outside - FROM) / STEP) + 1, q = {}; t = new Float64Array(n * 5);
  for (let i = 0; i < n; i++) { L.at(FROM + i * STEP, q); t[i * 5] = q.x; t[i * 5 + 1] = q.y; t[i * 5 + 2] = q.z; t[i * 5 + 3] = q.ox; t[i * 5 + 4] = q.oz; }
  tables.set(L, t); return t;
}
/** The rails of direction dir at chainage s: writes x, y (the bed), z to A[o .. o + 2]. dir 0: the middle. */
export function railAt(L, dir, s, A, o = 0) {
  const t = tableOf(L), n = t.length / 5, f = (s - FROM) / STEP, i = Math.max(0, Math.min(n - 2, Math.floor(f))), k = f - i, a = i * 5, b = a + 5;
  A[o] = t[a] + (t[b] - t[a]) * k + dir * (t[a + 3] + (t[b + 3] - t[a + 3]) * k); A[o + 1] = t[a + 1] + (t[b + 1] - t[a + 1]) * k; A[o + 2] = t[a + 2] + (t[b + 2] - t[a + 2]) * k + dir * (t[a + 4] + (t[b + 4] - t[a + 4]) * k);
}
/** Both ends of every section on the rails, for a train whose middle is at chainage s. L: buildTransitLayout(). */
export function frameAt(L, dir, s, F) {
  F.dir = dir; F.s = s;
  for (let k = 0; k < SECTIONS.length; k++) for (let e = 0; e < 2; e++) {
    const S = SECTIONS[k], sc = s + dir * (CAR.length / 2 - S.d0 - S.len / 2) + dir * (e ? -S.len / 2 : S.len / 2), o = k * 6 + e * 3;
    railAt(L, dir, sc, F.p, o); F.p[o + 1] += CAR.rail;
  }
  return F;
}
/** Chainage of something at d. */
export const chainage = (F, d) => F.s + F.dir * (CAR.length / 2 - d);
const sectionAt = (d) => { for (let k = 0; k < SECTIONS.length; k++) if (d <= SECTIONS[k].d0 + SECTIONS[k].len) return k; return SECTIONS.length - 1; };
export { sectionAt };
function on(F, k, d, w, h, out) {
  const S = SECTIONS[k], o = k * 6, p = F.p, ax = p[o], ay = p[o + 1], az = p[o + 2], ex = p[o + 3] - ax, ey = p[o + 4] - ay, ez = p[o + 5] - az, l = Math.sqrt(ex * ex + ez * ez) || 1, l3 = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1, t = 0.5 + (d - S.d0 - S.len / 2) / l3; // (from its middle, as it is drawn: on the inner rails of a bend the two ends are nearer together than it is long)
  out.tx = -ex / l; out.tz = -ez / l; // the way it goes
  out.x = ax + ex * t - out.tz * w; out.y = ay + ey * t + h; out.z = az + ez * t + out.tx * w;
  return out;
}
const far = { x: 0, y: 0, z: 0, tx: 0, tz: 0 };
/** World point and direction (tx, tz) of (d, w, h), h in the section's frame. */
export function toWorld(F, d, w, h, out) {
  const k = sectionAt(d), S = SECTIONS[k];
  if (d >= S.d0 || k === 0) return on(F, k, d, w, h, out);
  const P = SECTIONS[k - 1], end = P.d0 + P.len, t = (d - end) / (S.d0 - end); // in the bellows
  on(F, k - 1, end, w, h, out); on(F, k, S.d0, w, h, far);
  out.x += (far.x - out.x) * t; out.y += (far.y - out.y) * t; out.z += (far.z - out.z) * t;
  const tx = out.tx + (far.tx - out.tx) * t, tz = out.tz + (far.tz - out.tz) * t, l = Math.sqrt(tx * tx + tz * tz) || 1; out.tx = tx / l; out.tz = tz / l;
  return out;
}
/** d and w of a world point beside or in the train. In the bellows of a bend a centimetre may be missing. */
export function toCar(F, x, z, out) {
  let best = Infinity;
  for (let k = 0; k < SECTIONS.length; k++) {
    const S = SECTIONS[k], o = k * 6, p = F.p, ex = p[o + 3] - p[o], ez = p[o + 5] - p[o + 2], l2 = ex * ex + ez * ez, l = Math.sqrt(l2), t = (((x - p[o]) * ex + (z - p[o + 2]) * ez) / l2 - 0.5) * (l / S.len) + 0.5, past = Math.max(0, -t, t - 1) * S.len;
    if (past < best) { best = past; out.d = S.d0 + t * S.len; out.w = ((x - p[o]) * ez - (z - p[o + 2]) * ex) / l; }
  }
  return out;
}
/** heading, as everywhere: forward = (-sin h, -cos h). */
export const headingOf = (o) => Math.atan2(-o.tx, -o.tz);

// ---- the doors -------------------------------------------------------------------------------------------------------------
const S0 = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** 0 shut .. 1 open, u seconds after the train has stopped (< 0: it drives). */
export const openAt = (u) => (u <= DOORS.from || u >= DOORS.shut ? 0 : u >= DOORS.open && u <= DOORS.close ? 1 : u < DOORS.open ? S0(DOORS.from, DOORS.open, u) : 1 - S0(DOORS.close, DOORS.shut, u));
/** Chainage of door k while a train of direction dir stands at the stop. */
export const doorS = (st, dir, k) => st.s + dir * (CAR.length / 2 - SECTIONS[k].door);
/** Does the platform reach as far as door k? Packard's Corner is shorter than the train. st: a stop of the layout. */
export const served = (st, dir, k) => { const s = doorS(st, dir, k), m = SECTIONS[k].width / 2 - 0.1; return s - m >= st.s0 - 0.05 && s + m <= st.s1 + 0.05; };

// ---- walking about -----------------------------------------------------------------------------------------------------------
// Where the middle of a body may be: rectangles in d and w that lap over each other. [d0, d1, w0, w1]
const FREE = CARS.map((c) => {
  const R = CAR.body, out = [[c.from + R, c.to - R, -CAR.aisle + R, CAR.aisle - R]];
  for (let k = c.a; k < c.b; k++) {
    const S = SECTIONS[k], w = CAR.wall - R; let from = S.room[0], to = S.room[1];
    for (const r of S.rows) if (r.to <= S.door) from = Math.max(from, r.to); else to = Math.min(to, r.from);
    out.push([from + R * (from === S.room[0] ? 1 : 0.6), to - R * (to === S.room[1] ? 1 : 0.6), -w, w]);
    for (const r of S.rows) { if (k + 1 < c.b && r.to < S.room[1] - 1 && r.from > S.door) out.push([r.to + R * 0.6, S.room[1] - R, -w, w]); if (k > c.a && r.from > S.room[0] + 1 && r.to < S.door) out.push([S.room[0] + R, r.from - R * 0.6, -w, w]); }
    if (k + 1 < c.b) out.push([S.room[1] - 1, SECTIONS[k + 1].room[0] + 1, -CAR.aisle + R, CAR.aisle - R]);
  }
  return out;
});
export { FREE };
const inRect = (r, d, w) => d >= r[0] && d <= r[1] && w >= r[2] && w <= r[3];
/** The way through door k: as wide as the door leaves room, out to the platform. */
export const doorway = (k, out) => { const S = SECTIONS[k], m = S.width / 2 - CAR.body - 0.03; out[0] = S.door - m; out[1] = S.door + m; out[2] = 0; out[3] = 2.2; return out; };
/**
 * Keep (d, w) in the free ground of car c: moves p { d, w } the shortest way, true if it had to. open: doors one can go through now, bit k.
 */
export function keepIn(c, p, open = 0) {
  const L = FREE[c]; let best = Infinity, bd = p.d, bw = p.w;
  for (let i = 0; i < L.length; i++) { const r = L[i]; if (inRect(r, p.d, p.w)) return false; const d = p.d < r[0] ? r[0] : p.d > r[1] ? r[1] : p.d, w = p.w < r[2] ? r[2] : p.w > r[3] ? r[3] : p.w, e = (d - p.d) ** 2 + (w - p.w) ** 2; if (e < best) { best = e; bd = d; bw = w; } }
  for (let k = CARS[c].a; k < CARS[c].b; k++) if (open & (1 << k)) { const r = doorway(k, way); if (inRect(r, p.d, p.w)) return false; const d = p.d < r[0] ? r[0] : p.d > r[1] ? r[1] : p.d, w = p.w < r[2] ? r[2] : p.w > r[3] ? r[3] : p.w, e = (d - p.d) ** 2 + (w - p.w) ** 2; if (e < best) { best = e; bd = d; bw = w; } }
  p.d = bd; p.w = bw; return true;
}
const way = [0, 0, 0, 0];

// ---- who rides ---------------------------------------------------------------------------------------------------------------
// All of it follows from the train's number, the stop and how busy the hour is (busyness() in src/people-sim.js), so that the
// picture and the worker agree without a word.
const MOST_OFF = 3;
/** So many get off at door k: one after the other, from alightAt() on. n: number of the train. */
export function alighting(dir, n, stop, k, busy) { return Math.min(MOST_OFF, Math.floor((0.15 + 0.85 * busy) * 2.6 * hash(n, stop, k, dir > 0 ? 1 : 2) + 0.35)); }
export const alightAt = (k, m) => DOORS.open + 0.35 + m * 1.25 + k * 0.17;
/** Those who get on, all doors together: about as many as wait (src/people-sim.js puts 2 to 11 on a platform). */
const boarding = (dir, n, stop, busy, night) => Math.round((2 + 9 * busy * (1 - 0.6 * night)) * (0.7 + 0.6 * hash(n, stop, 91, dir > 0 ? 1 : 2)));
/** People in the whole train: at stop `stop` (its number in the timetable's list, east to west) before anybody has moved. */
export function loadBefore(dir, n, stop, busy, night = 0) {
  const last = B_BRANCH_LINE.stops.length - 1; let load = dir > 0 ? 18 + 44 * busy * (0.6 + 0.6 * hash(n, 77)) : 8 + 20 * busy * (0.6 + 0.6 * hash(n, 78));
  for (let i = dir > 0 ? 0 : last; i !== stop && i >= 0 && i <= last; i += dir) { for (let k = 0; k < SECTIONS.length; k++) load -= alighting(dir, n, i, k, busy); load = Math.max(3, load + boarding(dir, n, i, busy, night)); }
  return Math.min(PLACES.length - 6, load);
}
/** The same now, 0..1 of all places. P: placeOf() of the train. */
export function fullness(P, busy, night = 0) {
  const at = P.stop >= 0 ? P.stop : P.next < 0 ? (P.dir > 0 ? B_BRANCH_LINE.stops.length : -1) : P.next; let load = loadBefore(P.dir, P.n, at, busy, night);
  if (P.stop >= 0) { let off = 0; for (let k = 0; k < SECTIONS.length; k++) off += alighting(P.dir, P.n, at, k, busy); load += -off * S0(2, 7, P.u) + boarding(P.dir, P.n, at, busy, night) * S0(5, 15, P.u); }
  return Math.max(3, Math.min(PLACES.length - 6, load)) / PLACES.length;
}
export const lookOf = (n, i) => Math.floor(hash(n, i, 3) * 65535);
export { hash };
export const DWELL = SERVICE.dwell;
