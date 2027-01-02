// Which triangles certainly face away: they are left out before the graphics card has to look at them.
//
// All opaque parts of the static world are one-sided, so the card throws away every triangle that is seen
// from behind: about half of a view. And the shadow map draws only the faces turned AWAY from the sun
// (three.js: the depth material of a FrontSide material is BackSide), so there the other half goes.
// The card still has to fetch and move their corners first. groupsOf() files the triangles of
// one part (a grid cell of src/chunks.js) by the direction they face, at build time; orderTriangles() puts
// them in that order; visibleRuns() then gives the runs of triangles worth drawing for one eye or one light. No picture changes by it.
//
// The groups: down, SECTORS round the compass (the axes are in the middle of one), up. In this order the ones to draw mostly lie side by side:
// one to three runs for a part, and gaps of up to JOIN triangles are drawn along, because each run costs a little.
//
// Exact on the safe side. Every group keeps up to four directions c whose cone holds all its normals
// (each normal is a sum of them, none taken negatively), and for each the least p.c over its corners p. An eye E
// with E.c <= least for every c then lies behind every one of its triangles. Pure: no three.js, no DOM.
import { atOnce } from './baked.js';

export const SECTORS = 12, GROUPS = SECTORS + 2;
const WIDTH = (2 * Math.PI) / SECTORS;
const JOIN = 24;          // triangles
const LEAST = 8;          // triangles: a smaller group is always drawn, its planes are not worth keeping
const STEEP = 0.9;        // |ny| above this: up or down
const SLACK = 0.002;      // m, and as a sine: rounding of the corners
/** Runs per part, at most: then the last one takes in the rest. */
export const MOST_RUNS = 3;
const NO_ROOM = new Float64Array(1); // for those who do not ask

/**
 * The groups of one part while they are being made: add() each triangle, close(), then bound() each corner.
 * blocks: the part cut into so many places, each with its own GROUPS groups (group = place x GROUPS + direction).
 */
export class Facing {
  constructor(blocks = 1) {
    const size = this.size = GROUPS * blocks;
    this.counts = new Uint32Array(size); // triangles
    this.lim = new Float64Array(size * 4); // angle from the sector's middle (or the lean in x and z of up and down), slope; both from ... to
    this.many = new Uint8Array(size);    // directions of each group; 0: always drawn
    this.planes = new Float64Array(size * 16); // four directions a group: x, y, z, least
    this.reset();
  }

  reset() {
    this.counts.fill(0);
    for (let i = 0; i < this.size * 4; i += 2) { this.lim[i] = Infinity; this.lim[i + 1] = -Infinity; }
    this.last = 0;
  }

  /** The group of the triangle with corners at a, b, c in pos. `as`: put it in this group (or return -1: the other half of a bent quad). */
  add(pos, a, b, c, as = -1, block = 0) {
    const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
    let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    const l = Math.sqrt(x * x + y * y + z * z);
    if (!(l > 1e-9)) { if (as < 0) as = this.last; this.counts[as]++; return as; } // no area: never drawn, stays with its neighbour
    x /= l; y /= l; z /= l;
    const up = Math.abs(y);
    let g, p, q;
    if (as >= 0) { block = Math.floor(as / GROUPS); as -= block * GROUPS; }
    if (as < 0 ? up > STEEP : as === 0 || as === GROUPS - 1) {
      g = as < 0 ? (y > 0 ? GROUPS - 1 : 0) : as;
      if (g ? y < 0.3 : y > -0.3) return -1;
      p = x / up; q = z / up;
    } else {
      const at = (Math.atan2(z, x) / WIDTH + SECTORS + 0.5) % SECTORS, s = as < 0 ? Math.floor(at) : as - 1;
      g = 1 + s; p = at - s - 0.5; q = y / Math.sqrt(x * x + z * z);
      if (p > SECTORS / 2) p -= SECTORS; else if (p < -SECTORS / 2) p += SECTORS;
      if (Math.abs(p) > 1.5 || !(Math.abs(q) < 20)) return -1;
    }
    g += block * GROUPS;
    const L = this.lim, o = g * 4;
    if (p < L[o]) L[o] = p; if (p > L[o + 1]) L[o + 1] = p; // (spoil: nothing is more than NaN)
    if (q < L[o + 2]) L[o + 2] = q; if (q > L[o + 3]) L[o + 3] = q;
    this.counts[g]++;
    return this.last = g;
  }

  /** Group g has triangles that face elsewhere: always draw it. */
  spoil(g) { this.lim[g * 4 + 1] = NaN; }

  /** All triangles are in: the directions. */
  close() {
    const { lim, planes, many, counts } = this;
    for (let g = 0; g < this.size; g++) {
      const p0 = lim[g * 4], p1 = lim[g * 4 + 1], q0 = lim[g * 4 + 2], q1 = lim[g * 4 + 3];
      many[g] = 0;
      if (!(p1 >= p0) || counts[g] < LEAST) continue;
      const way = g % GROUPS, flat = way === 0 || way === GROUPS - 1, mid = (way - 1) * WIDTH;
      // between two directions the normal is their sum times up to 1 / cos(half the angle): the slopes shrink by as much
      const bow = Math.cos(((p1 - p0) * WIDTH) / 2), lo = Math.min(q0, q0 * bow), hi = Math.max(q1, q1 * bow);
      for (let k = 0; k < 4; k++) {
        const p = k & 2 ? p1 : p0;
        const x = flat ? p : Math.cos(mid + p * WIDTH), y = flat ? (way ? 1 : -1) : k & 1 ? hi : lo, z = flat ? (k & 1 ? q1 : q0) : Math.sin(mid + p * WIDTH);
        const l = Math.sqrt(x * x + y * y + z * z), first = g * 16;
        let same = false;
        for (let o = first, e = first + many[g] * 4; o < e; o += 4) if (Math.abs(planes[o] - x / l) + Math.abs(planes[o + 1] - y / l) + Math.abs(planes[o + 2] - z / l) < 1e-7) same = true;
        if (same) continue;
        const o = first + 4 * many[g]++;
        planes[o] = x / l; planes[o + 1] = y / l; planes[o + 2] = z / l; planes[o + 3] = Infinity;
      }
    }
  }

  /** One corner (at o in pos) of a triangle of group g. */
  bound(pos, o, g) {
    const P = this.planes, x = pos[o], y = pos[o + 1], z = pos[o + 2];
    for (let i = g * 16, e = i + this.many[g] * 4; i < e; i += 4) { const d = x * P[i] + y * P[i + 1] + z * P[i + 2]; if (d < P[i + 3]) P[i + 3] = d; }
  }

  /** The least p.c of plane i, rounded to the safe side (and it zips). */
  least(i) { return Math.floor(this.planes[i + 3] * 256) / 256; }
}

/**
 * Files the triangles by their direction. orderTriangles() keeps the order within a group, so two faces in
 * one plane are drawn one after the other as before.
 * @param {Float32Array} pos  corners, three numbers each
 * @param {ArrayLike<number> | null} index  or null: three corners in a row are a triangle
 * @returns {{ group: Uint8Array, counts: Uint32Array, planes: number[][] }} group: of each triangle;
 *   counts: triangles of each group; planes: per group [cx, cy, cz, least, ...]
 */
export const groupsOf = (pos, index) => atOnce(groupSteps(pos, index));
/** The same, for inSteps() (src/baked.js): a pause after every so many triangles. */
export function* groupSteps(pos, index) {
  const n = (index ? index.length : pos.length / 3) / 3, group = new Uint8Array(n), F = new Facing();
  for (let from = 0; from < n; from += AT_ONCE) { addAll(F, pos, index, group, from, Math.min(n, from + AT_ONCE)); yield; }
  F.close();
  for (let from = 0; from < n; from += AT_ONCE) { boundAll(F, pos, index, group, from, Math.min(n, from + AT_ONCE)); yield; }
  const planes = Array.from({ length: GROUPS }, (_, g) => {
    const out = [];
    for (let i = g * 16, e = i + F.many[g] * 4; i < e; i += 4) out.push(F.planes[i], F.planes[i + 1], F.planes[i + 2], F.least(i));
    return out;
  });
  return { group, counts: F.counts, planes };
}

const AT_ONCE = 8192; // triangles: a millisecond
// (functions of their own: a loop inside a generator runs slower)
function addAll(F, pos, index, group, from, to) {
  for (let t = from; t < to; t++) { const i = t * 3; group[t] = index ? F.add(pos, index[i] * 3, index[i + 1] * 3, index[i + 2] * 3) : F.add(pos, i * 3, i * 3 + 3, i * 3 + 6); }
}
function boundAll(F, pos, index, group, from, to) {
  for (let t = from; t < to; t++) for (let i = t * 3, e = i + 3; i < e; i++) F.bound(pos, (index ? index[i] : i) * 3, group[t]);
}

const next = new Uint32Array(GROUPS);
/**
 * Puts one part's triangles (from `at` on in `list`, `size` numbers each) in the order of their groups, or, with
 * `undo`, back in the order they had. The groups alone say how, both ways: group[g0] is the first triangle's.
 */
export function orderTriangles(list, at, size, group, g0, n, undo = false) {
  const old = list.slice(at, at + n * size);
  next.fill(0);
  for (let t = 0; t < n; t++) next[group[g0 + t]]++;
  for (let g = 0, sum = 0; g < GROUPS; g++) { const c = next[g]; next[g] = sum; sum += c; }
  for (let t = 0; t < n; t++) {
    const to = next[group[g0 + t]]++;
    for (let k = 0, a = undo ? to * size : t * size, b = at + (undo ? t * size : to * size); k < size; k++) list[b + k] = old[a + k];
  }
}

/**
 * The groups of many parts, for reading every frame: `counts` GROUPS numbers a part; `first` where a group's
 * planes begin in `planes` (four numbers each), one more entry at the end.
 */
export function packFacing(list) {
  const counts = new Uint32Array(list.length * GROUPS), first = new Uint32Array(list.length * GROUPS + 1);
  let n = 0;
  for (const f of list) for (const P of f.planes) n += P.length;
  const planes = new Float32Array(n);
  n = 0;
  list.forEach((f, i) => { counts.set(f.counts, i * GROUPS); f.planes.forEach((P, g) => { first[i * GROUPS + g] = n / 4; planes.set(P, n); n += P.length; }); });
  first[list.length * GROUPS] = n / 4;
  return { counts, first, planes };
}

/**
 * The runs of part i's triangles that may show their front to E: an eye at (ex, ey, ez) with w = 1, or very
 * far away in that direction, w = 0. Turn the light's direction round for the shadow map.
 * Writes [first triangle, how many] pairs to `out` from `o` on and returns where it stopped. No allocation.
 * Several parts in one list: at, the triangles before this part; o0, where the list began; most, runs in all.
 * room[0] becomes smaller where E may move less than that before this part's runs change (the planes are of length 1).
 */
export function visibleRuns(F, i, ex, ey, ez, w, out, o, at = 0, o0 = o, most = MOST_RUNS, room = NO_ROOM) {
  const { counts, first, planes } = F, eps = SLACK;
  let least = Infinity;
  for (let g = 0, k = i * GROUPS; g < GROUPS; g++, k++) {
    const n = counts[k];
    if (!n) continue;
    let away = first[k] < first[k + 1], most0 = Infinity;
    for (let p = first[k] * 4, e = first[k + 1] * 4; p < e; p += 4) {
      const d = ex * planes[p] + ey * planes[p + 1] + ez * planes[p + 2] - (w ? planes[p + 3] : 0) + eps;
      if (d > 0) { away = false; most0 = d; break; }
      if (-d < most0) most0 = -d;
    }
    if (most0 < least) least = most0;
    if (!away) {
      if (o > o0 && (at - out[o - 2] - out[o - 1] <= JOIN || o - o0 >= 2 * most)) out[o - 1] = at + n - out[o - 2];
      else { out[o] = at; out[o + 1] = n; o += 2; }
    }
    at += n;
  }
  if (least < room[0]) room[0] = least;
  return o;
}
