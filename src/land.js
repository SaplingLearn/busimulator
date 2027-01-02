// The ground that does not lie level with the avenue, in three regions:
//   Student Village I  Buick Street falls to the river, and with it the street behind Student Village I, its north court,
//                      the car park behind it and the arena's yard, 4 to 6 m under the courts and lawns, which stay at 0.
//                      Steps lead from the street up to the court with the main door.
//   the river strip    between the campus and the Charles: the parkway, its ramps, the river path, the bank, 1 to 3 m
//                      under the campus, along the whole map; behind a wall or at the foot of a grass slope.
//   the former hotel   at 575 Commonwealth Avenue: the alley behind it, the lower garage and its ramps, 1.4 m under the
//                      street. The raised deck over them is not ground: src/hojo-deck.js, src/hojo-grounds.js.
// Pure: no three.js, no DOM.
//
//   landY(x, z)        how high the ground lies there: 0 everywhere but in the low part. The profile of the street
//                      (src/surface.js: kerbs, ramps) comes on top of it; src/streets/decks.js adds the two, so
//                      ask decks.groundY / standY / laneY for where somebody stands.
//   isLow(x, z)        in the low part (the steps count)
//   footing(x, y, z)   what the feet's height y counts as for the collision: 0 on the ground there and on the low things that
//                      stand on it, the height over that ground up on a deck; on the hotel's deck what hojoFeet says
//   landSlope(x, z, o) o.a, o.b: rise per metre of x and of z
//   sinkFlat(b, low, open)   the painted ground (FlatBuilder of src/ground.js): takes what lies in the low part out of
//                      b and lays it into `low`, cut along the ground's folds and let down on to it. open: convex
//                      outlines [x, z, ...] left out of `low` (the lowered carriageways and the ramps)
//   sinkPoly(p)        a flat upright or level piece [[x, y, z, ...more], ...]: its parts, let down likewise
//   landPieces(q)      the parts of a convex outline [x, z, ...] in the low part: [{ q: [x, y, z, ...] }]
//   landWalls()        walls for src/collision.js along every edge one could fall over
//   aboveLand(meshes)  [{ pos, idx }, ...] with every height counted from the ground there (what the collision reads)
//   OUTLINE            [[x, z, what stands on the stretch to the next point], ...]; STAIR: the steps (Student Village I)
//   RIVER_EDGE         the same of the river strip: zero (it runs on level), wall, water
//   LAND_BOXES         the regions' boxes [x0, z0, x1, z1]; LAND_BOX: Student Village I's
//
// HEIGHTS OUTSIDE THE GROUND. Whatever is told a height by the ground (people, cars, trees, lamps) has its true one.
// The collision world keeps heights ABOVE THE GROUND THERE for all that stands on it: with the feet at 0 a wall of
// 1 m stops one in the car park as it does on the avenue.
//
// Data: src/land-data.js and src/land-river.js, by tools/fit_land.py and tools/fit_river_land.py from the federal lidar of
// 2021; src/hojo-data.js, by tools/hojo_levels.mjs. Why these levels and what is an estimate: refs/survey/stuvi-levels.md,
// refs/survey/river-slope.md, refs/survey/hojo-decks-and-garage.md. What is built down there (kind `steps`) gets no painted ground.

import { atOnce } from './baked.js';
import { LAND } from './land-data.js';
import { RIVER_LAND } from './land-river.js';
import { HOJO } from './hojo-data.js';
import { hojoFeet } from './hojo-deck.js';

export const LAND_BOX = LAND.box;
export const LAND_BOXES = [LAND.box, RIVER_LAND.box, HOJO.box];
export const OUTLINE = LAND.outline;
export const RIVER_EDGE = RIVER_LAND.outline;
export const STAIR = LAND.stair;
export const KIND = { ground: 0, steps: 1, ledge: 2 }; // (steps: also the boards by the river; cut out of the level, built elsewhere)
/** The planted ledge north of the steps, between them and the tower: its height, its outline, its side towards the court. */
export const LEDGE = { y: -1.76, ring: [[-687.5, -222.5], [-688.1, -225], [-679.5, -223.6], [-679.1, -221.2]], back: [[-687.5, -222.4], [-688.1, -225]] };
const CELL = 5, WIDE = 40, RIM = 0.6;
/** One region, read for looking things up: its triangles { kind, t: [x, z, x, z, x, z] anticlockwise on the map seen from
 *  below, a, b, c }, the level ones round them, both by 5 m squares or by strips 40 m wide. */
function region({ box, cells, level, outline }) {
  const [x0, z0, x1, z1] = box, W = Math.ceil((x1 - x0) / CELL), H = Math.ceil((z1 - z0) / CELL), grid = new Array(W * H).fill(null);
  const turned = (t) => ((t[2] - t[0]) * (t[5] - t[1]) - (t[3] - t[1]) * (t[4] - t[0]) > 0 ? t : [t[0], t[1], t[4], t[5], t[2], t[3]]);
  const low = cells.map(([kind, ax, az, bx, bz, cx, cz, a, b, c]) => ({ kind, t: turned([ax, az, bx, bz, cx, cz]), a, b, c })), flat = level.map((t) => ({ t: turned(t) }));
  const strips = () => Array.from({ length: Math.ceil((x1 - x0) / WIDE) }, () => []), R = { x0, z0, x1, z1, W, H, grid, cells: low, cols: strips(), level: flat, levelCols: strips(), seen: 0 };
  for (const [list, cols] of [[low, R.cols], [flat, R.levelCols]]) for (const c of list) {
    const t = c.t; c.x0 = Math.min(t[0], t[2], t[4]); c.x1 = Math.max(t[0], t[2], t[4]); c.z0 = Math.min(t[1], t[3], t[5]); c.z1 = Math.max(t[1], t[3], t[5]); c.at = 0;
    for (let i = Math.max(0, Math.floor((c.x0 - x0) / WIDE)); i <= Math.min(cols.length - 1, Math.floor((c.x1 - x0) / WIDE)); i++) cols[i].push(c);
  }
  for (const c of low) for (let j = Math.max(0, Math.floor((c.z0 - 0.01 - z0) / CELL)); j <= Math.min(H - 1, Math.floor((c.z1 + 0.01 - z0) / CELL)); j++) for (let i = Math.max(0, Math.floor((c.x0 - 0.01 - x0) / CELL)); i <= Math.min(W - 1, Math.floor((c.x1 + 0.01 - x0) / CELL)); i++) (grid[j * W + i] ??= []).push(c);
  // beside the water the ground goes on level for a step: a path that ends on the shore line ends on ground
  const rim = R.rim = new Map();
  outline.forEach(([ax, az, k], i) => {
    if (k !== 'water') return; const [bx, bz] = outline[(i + 1) % outline.length], mx = (ax + bx) / 2, mz = (az + bz) / 2, ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez);
    const xa = Math.min(ax, bx) + 1e-6, xb = Math.max(ax, bx) - 1e-6, za = Math.min(az, bz) + 1e-6, zb = Math.max(az, bz) - 1e-6; // (its box holds both ends: asked first, this is done before anything is on the screen)
    const c = low.find((q) => q.x0 <= xa && q.x1 >= xb && q.z0 <= za && q.z1 >= zb && [0, 2, 4].some((n) => Math.hypot(q.t[n] - ax, q.t[n + 1] - az) < 1e-6) && [0, 2, 4].some((n) => Math.hypot(q.t[n] - bx, q.t[n + 1] - bz) < 1e-6)); if (!c || L < 1e-6) return;
    for (let q = Math.floor((Math.min(ax, bx) - RIM - x0) / CELL); q <= (Math.max(ax, bx) + RIM - x0) / CELL; q++) for (let r = Math.floor((Math.min(az, bz) - RIM - z0) / CELL); r <= (Math.max(az, bz) + RIM - z0) / CELL; r++) { const n = r * W + q; let l = rim.get(n); if (!l) rim.set(n, (l = [])); l.push({ mx, mz, ux: ex / L, uz: ez / L, h: L / 2 + RIM / 2, c }); }
  });
  return R;
}
const REGIONS = [region(LAND), region(RIVER_LAND), region(HOJO)];
export const CELLS = REGIONS.flatMap((R) => R.cells);
export const [VILLAGE_CELLS, RIVER_CELLS] = REGIONS.map((R) => R.cells);
/** The triangles of a region (its low ones, or cols: its level ones) whose boxes meet this one. */
function near(R, x0, x1, z0, z1, cols = R.cols) {
  const out = [], n = ++R.seen, last = Math.min(cols.length - 1, Math.floor((x1 - R.x0) / WIDE));
  for (let i = Math.max(0, Math.floor((x0 - R.x0) / WIDE)); i <= last; i++) for (const c of cols[i]) if (c.at !== n && c.x0 < x1 && c.x1 > x0 && c.z0 < z1 && c.z1 > z0) { c.at = n; out.push(c); }
  return out;
}
const beside = (R, x0, x1, z0, z1) => x0 >= R.x1 || x1 <= R.x0 || z0 >= R.z1 || z1 <= R.z0;

/** The triangle of the low ground at (x, z), or null. */
function cellAt(x, z) {
  for (let r = 0; r < REGIONS.length; r++) {
    const R = REGIONS[r]; if (!(x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1)) continue;
    const at = Math.floor((z - R.z0) / CELL) * R.W + Math.floor((x - R.x0) / CELL), list = R.grid[at], rim = R.rim.get(at);
    if (list !== null) for (let k = 0; k < list.length; k++) {
      const t = list[k].t;
      if ((t[2] - t[0]) * (z - t[1]) - (t[3] - t[1]) * (x - t[0]) >= -1e-3 && (t[4] - t[2]) * (z - t[3]) - (t[5] - t[3]) * (x - t[2]) >= -1e-3 && (t[0] - t[4]) * (z - t[5]) - (t[1] - t[5]) * (x - t[4]) >= -1e-3) return list[k];
    }
    if (rim) for (let k = 0; k < rim.length; k++) { const e = rim[k], dx = x - e.mx, dz = z - e.mz; if (Math.abs(dx * e.ux + dz * e.uz) < e.h && Math.abs(dz * e.ux - dx * e.uz) < RIM) return e.c; }
  }
  return null;
}
export function landY(x, z) { const c = cellAt(x, z); return c === null ? 0 : c.a * x + c.b * z + c.c; }
export function footing(x, y, z) { const deck = hojoFeet(x, y, z); if (deck >= 0) return deck; const h = y - landY(x, z); return h > 1.5 ? h : 0; }
export const isLow = (x, z) => cellAt(x, z) !== null;
export function landSlope(x, z, out) { const c = cellAt(x, z); out.a = c ? c.a : 0; out.b = c ? c.b : 0; return out; }

// ---- cutting ------------------------------------------------------------------------------------------------------
// A polygon here is a list of vertices, each an array that starts x, y, z; what follows is carried along.
/** The part of p on the left (keep 1) or right (-1) of the line a-b. */
function half(p, ax, az, bx, bz, keep) {
  const out = [], n = p.length, ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez) || 1;
  for (let i = 0; i < n; i++) {
    const v = p[i], w = p[(i + 1) % n], s = ((ex * (v[2] - az) - ez * (v[0] - ax)) / L) * keep, t = ((ex * (w[2] - az) - ez * (w[0] - ax)) / L) * keep;
    if (s >= -1e-6) out.push(v);
    if ((s > 1e-6 && t < -1e-6) || (s < -1e-6 && t > 1e-6)) { // from the same end whichever way round, so that neighbours agree
      const turn = v[0] < w[0] || (v[0] === w[0] && v[2] < w[2]), a = turn ? v : w, b = turn ? w : v, u = turn ? s / (s - t) : t / (t - s);
      out.push(a.map((q, k) => q + (b[k] - q) * u));
    }
  }
  return out;
}
const areaOf = (p) => { let a = 0; for (let i = 0, n = p.length; i < n; i++) { const v = p[i], w = p[(i + 1) % n]; a += v[0] * w[2] - w[0] * v[2]; } return a / 2; };
const boxOf = (p) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (const v of p) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); z0 = Math.min(z0, v[2]); z1 = Math.max(z1, v[2]); } return [x0, x1, z0, z1]; };
/** p inside a convex outline t [x, z, ...], anticlockwise as the cells are. */
function within(p, t) { for (let i = 0; i < t.length && p.length > 2; i += 2) { const j = (i + 2) % t.length; p = half(p, t[i], t[i + 1], t[j], t[j + 1], 1); } return p.length > 2 ? p : null; }
/** p without a convex outline t: convex pieces. */
function without(p, t) {
  if (!within(p, t) || Math.abs(areaOf(within(p, t))) < 1e-5) return [p];
  const out = [];
  for (let i = 0; i < t.length && p.length > 2; i += 2) { const j = (i + 2) % t.length, o = half(p, t[i], t[i + 1], t[j], t[j + 1], -1); if (o.length > 2 && Math.abs(areaOf(o)) > 1e-5) out.push(o); p = half(p, t[i], t[i + 1], t[j], t[j + 1], 1); }
  return out;
}
const lined = (q) => { let a = 0; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) a += q[j] * q[i + 1] - q[i] * q[j + 1]; if (a > 0) return q; const r = []; for (let i = q.length - 2; i >= 0; i -= 2) r.push(q[i], q[i + 1]); return r; };

export const sinkFlat = (b, low, open) => atOnce(sinkSteps(b, low, open));
/** The same, for inSteps() (src/baked.js). */
export function* sinkSteps(b, low, open = []) {
  for (const R of REGIONS) yield* sinkInto(R, b, low, open);
  return low;
}
/** Convex parts of one flat triangle, joined again wherever the two together are convex too: fewer triangles for the same picture. */
function joined(parts) {
  const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-5 && Math.abs(a[2] - b[2]) < 1e-5, turn = (a, b, c) => (b[0] - a[0]) * (c[2] - b[2]) - (b[2] - a[2]) * (c[0] - b[0]);
  const tidy = (p) => p.filter((v, i) => { const a = p[(i + p.length - 1) % p.length], c = p[(i + 1) % p.length], L = Math.hypot(c[0] - a[0], c[2] - a[2]); return !same(v, c) && !(L > 1e-5 && Math.abs(turn(a, v, c)) / L < 1e-5); });
  const L = parts.map((p) => tidy(areaOf(p) < 0 ? [...p].reverse() : p)).filter((p) => p.length > 2);
  const two = (p, q) => {
    for (let i = 0; i < p.length; i++) for (let j = 0; j < q.length; j++) {
      const a = p[i], b = p[(i + 1) % p.length]; if (!same(a, q[(j + 1) % q.length]) || !same(b, q[j])) continue;
      const o = []; for (let k = 0; k < p.length; k++) o.push(p[(i + 1 + k) % p.length]); for (let k = 2; k < q.length; k++) o.push(q[(j + k) % q.length]);
      const t = tidy(o); return t.length > 2 && t.every((v, k) => turn(v, t[(k + 1) % t.length], t[(k + 2) % t.length]) > -1e-6) ? t : null;
    }
    return null;
  };
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const o = two(L[i], L[j]); if (o) { L[i] = o; L.splice(j, 1); j = i; } }
  return L;
}
function* sinkInto(R, b, low, open) {
  const drawn = new Map(), P = b.pos, C = b.col, E = b.ext, keep = [], n = E.length / (P.length / 3), runs = b.relist?.(), { x0: X0, x1: X1, z0: Z0, z1: Z1 } = R;
  const cuts = open.map((q) => { const t = lined(q); let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < t.length; i += 2) { x0 = Math.min(x0, t[i]); x1 = Math.max(x1, t[i]); z0 = Math.min(z0, t[i + 1]); z1 = Math.max(z1, t[i + 1]); } return { t, x0, x1, z0, z1 }; }).filter((c) => !beside(R, c.x0, c.x1, c.z0, c.z1));
  const put = (B, p, to) => {
    const at = [];
    for (const v of p) { at.push(B.pos.length / 3); B.pos.push(v[0], v[1], v[2]); B.col.push(v[3], v[4], v[5]); for (let k = 0; k < n; k++) B.ext.push(v[6 + k]); }
    for (let k = 1; k + 1 < p.length; k++) { const [u, v, w] = [p[0], p[k], p[k + 1]], a = (v[0] - u[0]) * (w[2] - u[2]) - (v[2] - u[2]) * (w[0] - u[0]); if (Math.abs(a) < 1e-7) continue; if (a < 0) to.push(at[0], at[k], at[k + 1]); else to.push(at[0], at[k + 1], at[k]); }
  };
  for (let i = 0; i < b.idx.length; i += 3) {
    if (i % 192 === 0) yield;
    runs?.at(i, keep.length);
    const I = [b.idx[i], b.idx[i + 1], b.idx[i + 2]], x = I.map((k) => P[k * 3]), z = I.map((k) => P[k * 3 + 2]);
    const x0 = Math.min(...x), x1 = Math.max(...x), z0 = Math.min(...z), z1 = Math.max(...z);
    if (beside(R, x0, x1, z0, z1)) { keep.push(...I); continue; }
    const tri = I.map((k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2], C[k * 3], C[k * 3 + 1], C[k * 3 + 2], ...E.slice(k * n, k * n + n)]);
    const hits = near(R, x0, x1, z0, z1).map((c) => [c, within(tri, c.t)]).filter(([, p]) => p && Math.abs(areaOf(p)) > 1e-6);
    if (!hits.length) { keep.push(...I); continue; }
    // on the level: beside the box, and in it
    let rest = tri;
    for (const [ax, az, bx, bz] of [[X0, Z0, X1, Z0], [X1, Z0, X1, Z1], [X1, Z1, X0, Z1], [X0, Z1, X0, Z0]]) { if (rest.length < 3) break; const o = half(rest, ax, az, bx, bz, -1); if (o.length > 2) put(b, o, keep); rest = half(rest, ax, az, bx, bz, 1); }
    if (rest.length > 2) for (const p of joined(near(R, x0, x1, z0, z1, R.levelCols).map((c) => within(rest, c.t)).filter((p) => p && Math.abs(areaOf(p)) > 1e-7))) put(b, p, keep);
    for (const [c, p] of hits) {
      if (c.kind !== KIND.ground) continue; // the steps and the bed beside them are built
      // (layers lie one over the other, the lowest first: what covers all of a cell leaves nothing to be seen of those below it)
      let layers = drawn.get(c); if (!layers) drawn.set(c, (layers = [])); if (Math.abs(areaOf(p)) > (c.area ??= Math.abs((c.t[2] - c.t[0]) * (c.t[5] - c.t[1]) - (c.t[3] - c.t[1]) * (c.t[4] - c.t[0])) / 2) - 1e-3) layers.length = 0;
      layers.push(p);
    }
  }
  for (const [c, layers] of drawn) for (const p of layers) {
    yield;
    let list = [p]; const [bx0, bx1, bz0, bz1] = boxOf(p);
    for (const q of cuts) if (q.x0 < bx1 && q.x1 > bx0 && q.z0 < bz1 && q.z1 > bz0) list = list.flatMap((o) => without(o, q.t));
    for (const o of list) if (Math.abs(areaOf(o)) > 1e-4) put(low, o.map((v) => { const w = v.slice(); w[1] += c.a * v[0] + c.b * v[2] + c.c; return w; }), low.idx);
  }
  if (runs) runs.done(keep); else b.idx = keep;
}

/** The parts of a convex outline that lie in the low part, on its ground: lists of [x, y, z]. */
export function landPieces(q, y = 0) {
  const p = []; for (let i = 0; i < q.length; i += 2) p.push([q[i], 0, q[i + 1]]);
  const [x0, x1, z0, z1] = boxOf(p), out = [];
  for (const R of REGIONS) if (!beside(R, x0, x1, z0, z1)) for (const c of near(R, x0, x1, z0, z1)) { if (c.kind !== KIND.ground) continue; const r = within(p, c.t); if (r && Math.abs(areaOf(r)) > 1e-5) out.push(r.map((v) => [v[0], c.a * v[0] + c.b * v[2] + c.c + y, v[2]])); }
  return out;
}

/** A small flat piece of the street (a kerb's face or top, a ramp): cut along the folds and let down. Off the low ground: as it is. */
export function sinkPoly(p) {
  const [x0, x1, z0, z1] = boxOf(p);
  if (REGIONS.every((r) => beside(r, x0, x1, z0, z1))) return [p];
  const mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; if (!isLow(mx, mz)) return [p];
  let list = [p];
  if (Math.max(x1 - x0, z1 - z0) > 1.2) for (const r of REGIONS) for (const c of near(r, x0 - 0.01, x1 + 0.01, z0 - 0.01, z1 + 0.01)) for (let i = 0; i < 6; i += 2) { // every fold that runs through it
    const j = (i + 2) % 6, [ax, az, bx, bz] = [c.t[i], c.t[i + 1], c.t[j], c.t[j + 1]];
    list = list.flatMap((o) => { const l = half(o, ax, az, bx, bz, 1), r = half(o, ax, az, bx, bz, -1); if (l.length < 3 || r.length < 3 || flat(l) || flat(r)) return [o]; return [l, r]; });
    if (list.length > 24) break;
  }
  return list.map((o) => o.map((v) => { const w = v.slice(); w[1] += landY(v[0], v[2]); return w; }));
}
const flat = (p) => { const [x0, x1, z0, z1] = boxOf(p); return Math.max(x1 - x0, z1 - z0) < 0.02; };

/** The name of the walls beside the parkway: src/streets/decks.js leaves them out where a footbridge passes over. */
export const RIVER_WALL = 'parkway wall';
/** Walls for src/collision.js (heights above the ground there, see the header): both ways, nobody passes. */
export function landWalls() {
  const out = [], T = STAIR, P = (s, t) => [T.head[0] + T.u[0] * s - T.u[1] * t, T.head[1] + T.u[1] * s + T.u[0] * t];
  const add = (a, b, name) => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) > 0.05) out.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], base: 0, top: 2.6, name }); };
  OUTLINE.forEach(([x, z, k], i) => { const n = OUTLINE[(i + 1) % OUTLINE.length]; if (k === 'parapet' || k === 'bank' || k === 'street' || k === 'bed' || k === 'ledge') add([x, z], n, `level ${k}`); });
  RIVER_EDGE.forEach(([x, z, k], i) => { if (k === 'wall') add([x, z], RIVER_EDGE[(i + 1) % RIVER_EDGE.length], RIVER_WALL); });
  add(...LEDGE.back, 'level ledge');
  // the steps' side walls, inner faces
  // (the south one ends where the lower steps turn the corner)
  for (const [t, end] of [[-T.half, T.end], [T.half, T.turn.s]]) add(P(-0.3, t), P(end, t), 'level steps');
  for (const [t, end] of [[-(T.half + T.wall), T.end], [T.half + T.wall, T.turn.s]]) add(P(0, t), P(end, t), 'level steps');
  for (const [s, end] of [[T.half, T.turn.s], [-T.half - T.wall, T.end]]) add(P(end, s), P(end, s + T.wall), 'level steps');
  for (const s of [T.half, -T.half - T.wall]) add(P(-0.3, s), P(-0.3, s + T.wall), 'level steps');
  return out;
}

/** On the ground of the former hotel, whose walls, columns and cars src/hojo-grounds.js tells the collision itself? */
const HOJO_HEAD = 4.5, RINGS = [HOJO.upper[0][1], ...Object.values(HOJO.ramps).map((r) => [...r.map((s) => [s[0], s[1]]), ...r.map((s) => [s[2], s[3]]).reverse()]), ...HOJO.upper.slice(1).map((u) => u[1])];
const ringHas = (q, x, z) => { let c = false; for (let i = 0, j = q.length - 1; i < q.length; j = i++) if ((q[i][1] > z) !== (q[j][1] > z) && x < ((q[j][0] - q[i][0]) * (z - q[i][1])) / (q[j][1] - q[i][1]) + q[i][0]) c = !c; return c; };
const planned = (x, z) => { const b = HOJO.box; if (!(x > b[0] && x < b[2] && z > b[1] && z < b[3])) return false; for (const q of RINGS) if (ringHas(q, x, z) || ringHas(q, x + 0.2, z) || ringHas(q, x - 0.2, z) || ringHas(q, x, z + 0.2) || ringHas(q, x, z - 0.2)) return true; return false; };

/** Drawn triangles ([{ pos, idx|null }]) with their heights counted from the ground they stand before, see the header. */
export function aboveLand(list) {
  const out = [], P = [], AT = 0.3;
  for (const { pos, idx } of list) {
    const keep = [], n = idx ? idx.length : pos.length / 3;
    for (let t = 0; t < n; t += 3) {
      const I = [0, 1, 2].map((k) => (idx ? idx[t + k] : t + k)), [a, b, c] = I.map((k) => k * 3);
      const mx = (pos[a] + pos[b] + pos[c]) / 3, mz = (pos[a + 2] + pos[b + 2] + pos[c + 2]) / 3;
      const x0 = Math.min(pos[a], pos[b], pos[c]), x1 = Math.max(pos[a], pos[b], pos[c]), z0 = Math.min(pos[a + 2], pos[b + 2], pos[c + 2]), z1 = Math.max(pos[a + 2], pos[b + 2], pos[c + 2]);
      if (REGIONS.every((r) => beside(r, x0, x1, z0, z1))) { keep.push(...I); continue; }
      if (planned(mx, mz) && Math.max(pos[a + 1], pos[b + 1], pos[c + 1]) < HOJO_HEAD) continue; // (its walls are listed in src/hojo-data.js)
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, L = Math.hypot(nx, ny, nz) || 1;
      const low = [a, b, c].map((k) => landY(pos[k] + (mx - pos[k]) * 0.02 + nx / L * AT, pos[k + 2] + (mz - pos[k + 2]) * 0.02 + nz / L * AT));
      if (!low[0] && !low[1] && !low[2]) { keep.push(...I); continue; }
      [a, b, c].forEach((k, i) => P.push(pos[k], pos[k + 1] - low[i], pos[k + 2]));
    }
    out.push({ pos, idx: Uint32Array.from(keep) });
  }
  if (P.length) out.push({ pos: Float32Array.from(P), idx: Uint32Array.from({ length: P.length / 3 }, (_, i) => i) });
  return out;
}
