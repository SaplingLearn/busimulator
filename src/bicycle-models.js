// The shapes of the bikes of src/bicycle.js: fourteen kinds built in code, each in four levels of
// detail, all in ONE indexed geometry. A bike is drawn as a few ranges of it (the bike itself, then
// each thing it carries), so nothing that a bike does not have costs a triangle.
//
// Frame of reference: ground at y = 0, facing -z, right (the chain side) +x, bottom bracket over
// the origin. Every kind that can be ridden has its saddle, grips, bottom bracket, crank and pedals
// at the numbers of RIDE (src/character.js), which the rider's pose reaches for; the frame, wheels,
// head angle and all the rest differ by kind. Sizes are ESTIMATES of ordinary bikes of each sort
// (700 x 32 and 20 inch wheels, 28 to 40 mm tubes, 130 mm hubs ...). Plain paint, no marks.
//
// Per vertex: position, normal, aBike = (part, colour slot, shade 0..255, 0).

import { atOnce } from './baked.js';
import * as THREE from 'three';
import { RIDE } from './character.js';

/** The kinds, in the order of their numbers. */
export const BIKE_KIND = { city: 0, stepthrough: 1, road: 2, fixed: 3, mountain: 4, hybrid: 5, folding: 6, electric: 7, delivery: 8, share: 9, cruiser: 10, bmx: 11, scooter: 12, shareElectric: 13 };
export const BIKE_KINDS = Object.keys(BIKE_KIND);
/** Kinds nobody can ride (their saddle and bars are not where the rider's pose reaches). */
export const NOT_RIDEABLE = new Set([BIKE_KIND.bmx, BIKE_KIND.scooter]);
export const BIKE_LODS = 4;

export const PART = { frame: 0, rearWheel: 1, frontWheel: 2, steer: 3, crank: 4, pedalL: 5, pedalR: 6 };
/** Colour slots; the colours and gloss are in src/bicycle.js SLOTS, in this order. */
export const SLOT = Object.fromEntries(['frame', 'tire', 'alu', 'black', 'dark', 'basket', 'pannier', 'lampFront', 'lampRear', 'chrome', 'rimAlu', 'rimBlack',
  'chain', 'cog', 'leather', 'red', 'white', 'amber', 'tan', 'cable', 'bottle', 'bag', 'fork', 'crate', 'box', 'lock', 'grip', 'rotor', 'battery', 'grey', 'guard', 'field', 'deep', 'teal', 'orange'].map((n, i) => [n, i]));

/** What a bike can carry: each its own range. `body`, `front` (wheel) and `seat` are always there unless missing. */
export const ITEMS = ['body', 'front', 'seat', 'basket', 'rack', 'panniers', 'fenders', 'lamps', 'bottle', 'cover', 'lockFrame', 'lockLeft', 'lockRight', 'standDown', 'standUp', 'crate', 'box', 'reflectors', 'bell', 'guard'];
export const ITEM = Object.fromEntries(ITEMS.map((n, i) => [n, i]));

const D = Math.PI / 180, TAU = 2 * Math.PI;
const P = (x, y, z) => [x, y, z];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** A smooth path through points (Catmull-Rom), n steps between two of them. */
function smooth(pts, n) {
  if (n <= 1) return pts;
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(pts.length - 1, i + 2)];
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      out.push([0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3)));
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}

/** Collects vertices and triangles. Triangles turn themselves toward their vertices' normals. */
class Mesh {
  constructor() { this.p = []; this.n = []; this.b = []; this.i = []; this.part = 0; this.slot = 0; this.shade = 255; }
  set(part, slot, shade = 255) { this.part = part; this.slot = slot; this.shade = shade; return this; }
  v(p, n) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.b.push(this.part, this.slot, this.shade, 0); return this.p.length / 3 - 1; }
  tri(a, b, c) {
    const p = this.p, n = this.n, A = a * 3, B = b * 3, C = c * 3;
    const ux = p[B] - p[A], uy = p[B + 1] - p[A + 1], uz = p[B + 2] - p[A + 2], vx = p[C] - p[A], vy = p[C + 1] - p[A + 1], vz = p[C + 2] - p[A + 2];
    const s = (uy * vz - uz * vy) * (n[A] + n[B] + n[C]) + (uz * vx - ux * vz) * (n[A + 1] + n[B + 1] + n[C + 1]) + (ux * vy - uy * vx) * (n[A + 2] + n[B + 2] + n[C + 2]);
    if (s >= 0) this.i.push(a, b, c); else this.i.push(a, c, b);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  /** A flat four-sided face (two sided: both ways round). */
  face(a, b, c, d, both = false) {
    const n = unit(cross(sub(b, a), sub(c, a)));
    for (const k of both ? [1, -1] : [1]) { const m = mul(n, k); this.quad(this.v(a, m), this.v(b, m), this.v(c, m), this.v(d, m)); }
  }
  /**
   * A tube along `path`; r one radius or one per point; `flat` stretches it along its own second
   * axis (first axis: as near to x as can be). caps: 1 both ends, 2 only the last.
   */
  tube(path, r, segs, { caps = 0, flat = 1 } = {}) {
    const n = path.length, rings = [];
    let u = null, t = null;
    for (let i = 0; i < n; i++) {
      t = unit(sub(path[Math.min(n - 1, i + 1)], path[Math.max(0, i - 1)]));
      if (!u) u = Math.abs(t[0]) < 0.9 ? [1, 0, 0] : [0, 1, 0];
      u = unit(sub(u, mul(t, dot(u, t))));
      const w = cross(t, u), R = Array.isArray(r) ? r[i] : r, ring = [];
      for (let k = 0; k < segs; k++) {
        const a = ((k + 0.5) / segs) * TAU, c = Math.cos(a), s = Math.sin(a);
        ring.push(this.v(add(path[i], add(mul(u, R * c), mul(w, R * s * flat))), unit(add(mul(u, c * flat), mul(w, s)))));
      }
      rings.push(ring);
      if (caps && (i === n - 1 || (i === 0 && caps === 1)) && segs > 2) {
        const m = i ? t : mul(t, -1), f = [];
        for (let k = 0; k < segs; k++) { const q = ring[k] * 3; f.push(this.v([this.p[q], this.p[q + 1], this.p[q + 2]], m)); }
        for (let k = 1; k < segs - 1; k++) this.tri(f[0], f[k], f[k + 1]);
      }
    }
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < segs; k++) { const j = (k + 1) % segs; this.quad(rings[i][k], rings[i][j], rings[i + 1][j], rings[i + 1][k]); }
    return this;
  }
  rod(a, b, r, segs, o) { return this.tube([a, b], r, segs, o); }
  /** A box with rounded nothing: centre, size, turned by a about x. */
  box(c, s, a = 0) {
    const ca = Math.cos(a), sa = Math.sin(a), at = (x, y, z) => [c[0] + x, c[1] + y * ca - z * sa, c[2] + y * sa + z * ca];
    const [x, y, z] = [s[0] / 2, s[1] / 2, s[2] / 2];
    const f = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]];
    for (const [n, u, w] of f) for (const k of [1, -1]) {
      const q = (i, j) => at((n[0] * k + u[0] * i + w[0] * j) * x, (n[1] * k + u[1] * i + w[1] * j) * y, (n[2] * k + u[2] * i + w[2] * j) * z);
      const m = [n[0] * k, (n[1] * ca - n[2] * sa) * k, (n[1] * sa + n[2] * ca) * k];
      this.quad(this.v(q(-1, -1), m), this.v(q(1, -1), m), this.v(q(1, 1), m), this.v(q(-1, 1), m));
    }
    return this;
  }
  /**
   * A profile [[radius, x], ...] turned about the axis x through (y, z), n steps, from angle a0 (0
   * forward, up positive) through `arc`. The outside is on the left of the profile's way when it
   * runs from -x to +x over the outer side. sharp: every edge of the profile keeps its own normals.
   */
  ring(y, z, profile, n, { sharp = false, a0 = 0, arc = TAU, alt = null } = {}) {
    const full = arc >= TAU - 1e-6, m = full ? n : n + 1, nor = [], out = Math.max(...profile.map((q) => q[0]));
    for (let i = 0; i < profile.length - 1; i++) { const dr = profile[i + 1][0] - profile[i][0], dx = profile[i + 1][1] - profile[i][1], l = Math.hypot(dr, dx) || 1; nor.push([dx / l, -dr / l]); }
    const runs = sharp ? nor.map((q, i) => [[profile[i], q], [profile[i + 1], q]])
      : [profile.map((q, i) => { const a = nor[Math.max(0, i - 1)], b = nor[Math.min(nor.length - 1, i)], l = Math.hypot(a[0] + b[0], a[1] + b[1]) || 1; return [q, [(a[0] + b[0]) / l, (a[1] + b[1]) / l]]; })];
    for (const run of runs) {
      const rows = [];
      for (let k = 0; k < m; k++) {
        const a = a0 + (k / n) * arc, c = Math.cos(a), s = Math.sin(a), h = alt && k % 2 ? alt : 0; // teeth: every other step of the outermost edge
        rows.push(run.map(([[r, x], [nr, nx]]) => this.v([x, y + (r + (r === out ? h : 0)) * s, z - (r + (r === out ? h : 0)) * c], [nx, nr * s, -nr * c])));
      }
      for (let k = 0; k < n; k++) { const A = rows[k], B = rows[(k + 1) % m]; for (let j = 0; j < run.length - 1; j++) this.quad(A[j], A[j + 1], B[j + 1], B[j]); }
    }
    return this;
  }
  /** A closed skin over rows of points (each row a loop, all the same way round), smooth; ends closed. */
  skin(rows) {
    const R = rows.length, C = rows[0].length, mid = [0, 0, 0];
    for (const r of rows) for (const q of r) for (let j = 0; j < 3; j++) mid[j] += q[j] / (R * C);
    const nor = rows.map((r) => r.map(() => [0, 0, 0])), faces = [];
    let vol = 0; // its sign tells which way round the faces look outward
    for (let i = 0; i < R - 1; i++) for (let k = 0; k < C; k++) {
      const j = (k + 1) % C, a = rows[i][k], b = rows[i][j], c = rows[i + 1][j], d = rows[i + 1][k], n = cross(sub(c, a), sub(d, b));
      vol += dot(n, sub(mix(a, c, 0.5), mid));
      faces.push([[i, k], [i, j], [i + 1, j], [i + 1, k]]);
      for (const [p, q] of faces[faces.length - 1]) nor[p][q] = add(nor[p][q], n);
    }
    const o = vol < 0 ? -1 : 1, id = rows.map((r, i) => r.map((q, k) => this.v(q, unit(mul(nor[i][k], o)))));
    const put = (a, b, c) => { if (o > 0) this.i.push(a, b, c); else this.i.push(a, c, b); };
    for (const f of faces) { const [a, b, c, d] = f.map(([p, q]) => id[p][q]); put(a, b, c); put(a, c, d); }
    for (let k = 1; k < C - 1; k++) { put(id[0][0], id[0][k + 1], id[0][k]); put(id[R - 1][0], id[R - 1][k], id[R - 1][k + 1]); }
    return this;
  }
}

// ==== the kinds ==================================================================================
const FLAT = { saddleY: RIDE.saddle[1], saddleZ: RIDE.saddle[2], grip: [RIDE.grip[0], RIDE.grip[1] + 0.034, RIDE.grip[2] + 0.008] }; // the palms of the ride pose are a little above and behind RIDE.grip
/**
 * R wheel radius, tw half the tyre's width, rz / fz axles, rake and H the fork's offset and the head
 * angle, head [bottom, top] heights of the head tube, cluster height of the seat tube's top, tube
 * radii [top, down, seat, head, chain stay, seat stay], and the names of the parts it wears.
 */
const KIND_SPECS = [
  { id: 'city', R: 0.343, tw: 0.018, rz: 0.44, fz: -0.62, rake: 0.05, H: 71, head: [0.735, 0.895], cluster: 0.79, tubes: [0.0135, 0.0155, 0.0145, 0.0185, 0.009, 0.0075], frame: 'diamond', fork: 'curved', bars: 'swept', saddle: 'comfort', brake: 'caliper', gears: 'multi', rim: 'rimAlu', spokes: 32 },
  { id: 'stepthrough', R: 0.343, tw: 0.019, rz: 0.445, fz: -0.63, rake: 0.055, H: 70, head: [0.735, 0.92], cluster: 0.74, tubes: [0.0135, 0.0155, 0.0145, 0.0185, 0.009, 0.0075], frame: 'step', fork: 'curved', bars: 'swept', saddle: 'wide', brake: 'caliper', gears: 'multi', rim: 'rimAlu', spokes: 32 },
  { id: 'road', R: 0.338, tw: 0.0135, rz: 0.412, fz: -0.6, rake: 0.045, H: 73, head: [0.735, 0.905], cluster: 0.825, tubes: [0.0145, 0.018, 0.0155, 0.02, 0.0085, 0.0065], frame: 'diamond', fork: 'straight', bars: 'drop', saddle: 'sport', brake: 'caliper', gears: 'multi', rim: 'rimAlu', spokes: 24 },
  { id: 'fixed', R: 0.338, tw: 0.0135, rz: 0.405, fz: -0.595, rake: 0.04, H: 73.5, head: [0.735, 0.89], cluster: 0.835, tubes: [0.0135, 0.0155, 0.0145, 0.0185, 0.0085, 0.007], frame: 'diamond', fork: 'straight', bars: 'riser', saddle: 'sport', brake: 'front', gears: 'single', rim: 'rimBlack', deep: 0.034, spokes: 32 },
  { id: 'mountain', R: 0.349, tw: 0.028, rz: 0.435, fz: -0.67, rake: 0.045, H: 68.5, head: [0.805, 0.915], cluster: 0.665, tubes: [0.0175, 0.0225, 0.0165, 0.0225, 0.0105, 0.0085], frame: 'diamond', fork: 'sus', bars: 'flat', saddle: 'sport', brake: 'disc', gears: 'multi', rim: 'rimBlack', spokes: 32, knobs: true },
  { id: 'hybrid', R: 0.345, tw: 0.0195, rz: 0.44, fz: -0.625, rake: 0.047, H: 71, head: [0.745, 0.895], cluster: 0.745, tubes: [0.017, 0.021, 0.016, 0.021, 0.01, 0.008], frame: 'diamond', fork: 'straight', bars: 'flat', saddle: 'sport', brake: 'v', gears: 'multi', rim: 'rimAlu', spokes: 32 },
  { id: 'folding', R: 0.249, tw: 0.02, rz: 0.4, fz: -0.6, rake: 0.028, H: 72, head: [0.53, 0.66], cluster: 0.6, tubes: [0.03, 0.03, 0.018, 0.022, 0.0095, 0.0085], frame: 'beam', fork: 'straight', bars: 'flat', saddle: 'comfort', brake: 'v', gears: 'multi', rim: 'rimAlu', spokes: 28 },
  { id: 'electric', R: 0.349, tw: 0.025, rz: 0.465, fz: -0.655, rake: 0.05, H: 69, head: [0.755, 0.915], cluster: 0.74, tubes: [0.019, 0.034, 0.0175, 0.026, 0.0115, 0.0095], frame: 'electric', fork: 'straight', bars: 'swept', saddle: 'comfort', brake: 'disc', gears: 'multi', rim: 'rimBlack', spokes: 32 },
  { id: 'delivery', R: 0.292, tw: 0.042, rz: 0.47, fz: -0.655, rake: 0.045, H: 69, head: [0.705, 0.86], cluster: 0.66, tubes: [0.03, 0.036, 0.0185, 0.026, 0.013, 0.011], frame: 'low', fork: 'sus', bars: 'swept', saddle: 'wide', brake: 'disc', gears: 'single', rim: 'rimBlack', spokes: 28, hub: 0.075 },
  { id: 'share', R: 0.334, tw: 0.0225, rz: 0.465, fz: -0.64, rake: 0.05, H: 70, head: [0.72, 0.9], cluster: 0.62, tubes: [0.036, 0.036, 0.024, 0.03, 0.014, 0.012], frame: 'share', fork: 'share', bars: 'swept', saddle: 'comfort', brake: 'drum', gears: 'hub', rim: 'rimAlu', spokes: 28, hub: 0.045 },
  { id: 'cruiser', R: 0.336, tw: 0.027, rz: 0.47, fz: -0.68, rake: 0.05, H: 69, head: [0.735, 0.885], cluster: 0.72, tubes: [0.0155, 0.0165, 0.0155, 0.0195, 0.01, 0.008], frame: 'cruiser', fork: 'curved', bars: 'cruiser', saddle: 'wide', brake: 'none', gears: 'single', rim: 'rimAlu', spokes: 32, wall: true },
  { id: 'bmx', R: 0.254, tw: 0.026, rz: 0.36, fz: -0.55, rake: 0.03, H: 74, head: [0.545, 0.655], cluster: 0.5, tubes: [0.016, 0.019, 0.0145, 0.02, 0.0095, 0.008], frame: 'diamond', fork: 'straight', bars: 'bmx', saddle: 'sport', brake: 'v', gears: 'single', rim: 'rimBlack', spokes: 32, saddleY: 0.6, saddleZ: 0.13, grip: [0.3, 0.87, -0.35], knobs: true },
  // (scooter, then the shared scheme's electric bike: a kind added later goes to the end, the numbers stay)
  { id: 'scooter', R: 0.108, tw: 0.022, rz: 0.36, fz: -0.44, rake: 0.0, H: 76, head: [0.19, 0.3], cluster: 0.2, tubes: [0.02, 0.02, 0.02, 0.024, 0.01, 0.01], frame: 'scooter', bars: 'flat', grip: [0.2, 1.1, -0.29] },
  { id: 'shareElectric', R: 0.334, tw: 0.0225, rz: 0.475, fz: -0.655, rake: 0.05, H: 70, head: [0.72, 0.9], cluster: 0.6, tubes: [0.046, 0.046, 0.026, 0.034, 0.014, 0.012], frame: 'share', fork: 'share', bars: 'swept', saddle: 'comfort', brake: 'drum', gears: 'hub', rim: 'rimAlu', spokes: 28, hub: 0.045 },
].map((k) => {
  const s = { ...FLAT, deep: 0.02, share: k.id.startsWith('share'), pale: k.id === 'shareElectric', ...k }, c = Math.cos(k.H * D), n = Math.sin(k.H * D);
  // the steering axis: a point at axle height and its direction (up and back)
  s.axisZ = k.fz + k.rake / n; s.dir = [0, n, c]; s.cot = c / n;
  s.at = (y, f = 0) => [0, y + f * c, s.axisZ + (y - k.R) * s.cot - f * n]; // a point of the axis at height y, f metres ahead of it
  return s;
});

/** Per kind for the shader: [rearZ, rearR, frontZ, frontR], and the head axis [y, z, dirY, dirZ]. */
export const KIND_AXLES = KIND_SPECS.map((s) => [s.rz, s.R, s.fz, s.R]);
export const KIND_HEADS = KIND_SPECS.map((s) => [s.R, s.axisZ, s.dir[1], s.dir[2]]);

// ==== wheels ======================================================================================
function wheel(g, s, z, part, lod, front) {
  const { R, tw } = s, y = R, S = SLOT, N = [34, 20, 14, 10][lod];
  const rimR = R - tw * 1.47 - 0.002, rw = Math.min(tw * 0.85, 0.021);
  if (lod === 3) { // a flat ring, both faces, and the tread
    g.set(part, S.tire).ring(y, z, [[rimR - 0.012, -tw * 0.8], [R, -tw * 0.8], [R, tw * 0.8], [rimR - 0.012, tw * 0.8]], N, { sharp: true });
    return;
  }
  // tyre: from one rim edge over the tread to the other
  const section = lod === 0 ? [-118, -82, -50, -17, 17, 50, 82, 118] : lod === 1 ? [-115, -60, 0, 60, 115] : [-110, -35, 35, 110];
  const tyre = section.map((a) => [R - tw + tw * Math.cos(a * D), tw * Math.sin(a * D)]);
  tyre[0] = [rimR, -rw]; tyre[tyre.length - 1] = [rimR, rw]; // tucked into the rim
  g.set(part, S.tire);
  if (s.wall && lod < 2) { // a pale band on the side walls
    const e = lod ? 0 : 1, m = tyre.length;
    g.set(part, S.white).ring(y, z, tyre.slice(e, e + 2), N).ring(y, z, tyre.slice(m - 2 - e, m - e), N);
    g.set(part, S.tire).ring(y, z, tyre.slice(e + 1, m - 1 - e), N);
    if (e) g.ring(y, z, tyre.slice(0, 2), N).ring(y, z, tyre.slice(-2), N);
  } else g.ring(y, z, tyre, N);
  if (s.knobs && lod === 0) {
    const n = 46, h = 0.005;
    for (let k = 0; k < n; k++) for (const [side, off] of [[1, 0], [-1, 0.5], [0.42, 0.25], [-0.42, 0.75]]) {
      const a = ((k + off) / n) * TAU, e = Math.abs(side) === 1, th = side * (e ? 52 : 48) * D, da = 0.012 / R, wd = e ? 0.2 : 0.21;
      const at = (t, b, q) => { const r = R - tw + (tw + q) * Math.cos(t), x = (tw + q) * Math.sin(t); return [x, y + r * Math.sin(b), z - r * Math.cos(b)]; };
      const A = at(th - wd, a - da, h), B = at(th + wd, a - da, h), C = at(th + wd, a + da, h), E = at(th - wd, a + da, h);
      const n0 = unit([Math.sin(th), Math.cos(th) * Math.sin(a), -Math.cos(th) * Math.cos(a)]);
      g.quad(g.v(A, n0), g.v(B, n0), g.v(C, n0), g.v(E, n0));
      const skirt = (p, q, b1, t1, b2, t2, n1) => g.quad(g.v(p, n1), g.v(q, n1), g.v(at(t2, b2, -0.001), n1), g.v(at(t1, b1, -0.001), n1));
      const along = [0, Math.cos(a), Math.sin(a)];
      if (e) { const o = side > 0 ? 1 : -1, t = th + o * wd, n1 = unit([o, 0.2 * Math.sin(a), -0.2 * Math.cos(a)]); skirt(o > 0 ? B : A, o > 0 ? C : E, a - da, t, a + da, t, n1); }
      skirt(A, B, a - da, th - wd, a - da, th + wd, mul(along, -1)); skirt(E, C, a + da, th - wd, a + da, th + wd, along);
    }
  }
  // rim: outer walls, inner face
  const r1 = rimR + 0.003, r0 = rimR - s.deep;
  g.set(part, S[s.rim]);
  if (lod === 2) g.ring(y, z, [[r1, rw], [r0, 0], [r1, -rw]], N);
  else g.ring(y, z, [[r1, rw], [r1 - 0.012, rw], [r0, rw * 0.45], [r0, -rw * 0.45], [r1 - 0.012, -rw], [r1, -rw]], N, { sharp: lod === 0 });
  // hub
  const disc = s.brake === 'disc', hr = s.hub && !front ? s.hub : s.share && front ? (s.pale ? 0.062 : 0.04) : 0.016, fx = 0.03;
  g.set(part, s.pale && front ? S.grey : hr > 0.03 ? S.dark : s.rim === 'rimAlu' ? S.alu : S.black);
  if (lod < 2) {
    const n = lod ? 7 : 14;
    g.ring(y, z, hr > 0.03 ? [[0.02, -fx - 0.012], [hr, -fx], [hr, fx], [0.02, fx + 0.012]] : [[0.009, -0.05], [0.012, -0.034], [0.024, -fx], [hr * 0.8, -fx + 0.006], [hr * 0.8, fx - 0.006], [0.024, fx], [0.012, 0.034], [0.009, 0.05]], n);
  } else if (hr > 0.03) g.ring(y, z, [[0.0, -fx], [hr, -fx], [hr, fx], [0, fx]], 8, { sharp: true });
  // spokes: laced to the two flanges
  const n = lod === 2 ? 9 : lod === 1 ? Math.min(s.spokes, 24) : s.spokes, hub = Math.max(0.021, hr * 0.95);
  g.set(part, s.rim === 'rimBlack' && s.id !== 'fixed' ? S.dark : S.alu);
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * TAU, side = k % 2 ? 1 : -1, tw_ = (k % 4 < 2 ? 1 : -1) * (s.id === 'road' && front ? 0 : lod === 2 ? 0.12 : 1.05);
    const A = [side * fx, y + hub * Math.sin(a + tw_), z - hub * Math.cos(a + tw_)], B = [side * 0.003, y + r0 * Math.sin(a), z - r0 * Math.cos(a)];
    if (lod === 0) g.rod(A, B, 0.00125, 3);
    else { // a ribbon seen from both sides
      const w = lod === 1 ? 0.0015 : 0.0028, t = [0, Math.cos(a) * w, Math.sin(a) * w];
      const q = [sub(A, t), add(A, t), add(B, t), sub(B, t)];
      for (const m of [[1, 0, 0], [-1, 0, 0]]) g.quad(...q.map((c) => g.v(c, m)));
    }
  }
  if (lod < 2) { // axle ends and nuts
    g.set(part, S.dark).rod(P(-0.076, y, z), P(0.076, y, z), 0.0055, lod ? 4 : 6, { caps: 1 });
    if (!lod) for (const x of [-1, 1]) g.rod(P(x * 0.066, y, z), P(x * 0.073, y, z), 0.0105, 6, { caps: 1 });
  }
  if (disc) {
    const n = lod ? 10 : 24, r = 0.08;
    g.set(part, S.rotor);
    if (lod < 2) g.ring(y, z, [[r - 0.016, -0.041], [r, -0.041], [r, -0.039], [r - 0.016, -0.039]], n, { sharp: true });
    if (!lod) for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; g.set(part, S.dark).tube([P(-0.04, y + 0.022 * Math.sin(a), z - 0.022 * Math.cos(a)), P(-0.04, y + 0.066 * Math.sin(a + 0.5), z - 0.066 * Math.cos(a + 0.5))], 0.003, 3); }
  }
  if (!lod) { // the valve
    g.set(part, S.dark).rod(P(0, y + r0, z), P(0, y + r0 - 0.03, z), 0.0025, 4, { caps: 1 });
  }
}

// ==== saddle ======================================================================================
function saddle(g, s, lod) {
  const S = SLOT, y = s.saddleY, z = s.saddleZ, k = s.saddle;
  const W = k === 'sport' ? 0.072 : k === 'comfort' ? 0.09 : 0.112, Lb = k === 'sport' ? 0.125 : 0.115, Lf = k === 'sport' ? 0.15 : 0.135, H = k === 'sport' ? 0.032 : k === 'comfort' ? 0.05 : 0.062;
  const low = H + 0.012, post = seatLine(s, y - low); // the clamp holds the rails under the shell
  // seat post, clamp, rails
  const cl = clusterAt(s), r = s.id === 'folding' || s.share || s.id === 'delivery' ? 0.0165 : 0.0135;
  g.set(PART.frame, s.id === 'mountain' || s.id === 'electric' || s.id === 'delivery' || s.id === 'fixed' || (s.share && !s.pale) ? S.black : S.alu);
  g.rod(cl, add(post, P(0, -0.004, 0)), r, [10, 6, 4, 3][lod]);
  if (lod < 2) {
    g.set(PART.frame, S.dark).box(add(post, P(0, 0.004, 0)), [0.05, 0.018, 0.046]);
    if (!lod) for (const x of [-1, 1]) g.tube(smooth([P(x * 0.012, y - 0.03, z - Lf * 0.72), P(x * 0.021, y - H - 0.006, z - 0.04), P(x * 0.021, y - H - 0.004, z + 0.04), P(x * 0.03, y - H * 0.6, z + Lb * 0.75)], 3), 0.0035, 5);
    if (k === 'wide') for (const x of [-0.055, 0.055]) { // coil springs
      if (lod) g.set(PART.frame, S.dark).rod(P(x, y - 0.1, z + 0.08), P(x, y - 0.04, z + 0.08), 0.011, 5).rod(P(x, y - 0.098, z + 0.08), P(x * 0.3, y - 0.085, z + 0.02), 0.004, 3);
      else { const c = []; for (let i = 0; i <= 40; i++) { const a = (i / 40) * TAU * 5; c.push(P(x + 0.0125 * Math.cos(a), y - 0.1 + 0.06 * i / 40, z + 0.08 + 0.0125 * Math.sin(a))); } g.set(PART.frame, S.alu).tube(c, 0.0026, 4); g.set(PART.frame, S.dark).rod(P(x, y - 0.1, z + 0.08), P(x * 0.3, y - 0.085, z + 0.02), 0.004, 4); }
    }
  }
  // the shell: loops across it from the tail to the nose
  const [n, m] = [[11, 12], [7, 8], [4, 6], [3, 4]][lod], rows = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1), zz = z + Lb - (Lb + Lf) * t;
    // half width: rounded tail, waist, narrow nose
    const w = Math.max(0.006, t < 0.22 ? W * Math.sqrt(1 - ((0.22 - t) / 0.235) ** 2) : W * (0.2 + 0.8 * (0.5 + 0.5 * Math.cos(Math.PI * Math.min(1, (t - 0.22) / 0.46)))) * (t > 0.93 ? Math.sqrt(1 - ((t - 0.93) / 0.075) ** 2) : 1));
    const top = y + 0.004 + 0.012 * (1 - t) ** 3 - 0.007 * Math.max(0, t - 0.7) / 0.3 - 0.004 * Math.sin(Math.PI * Math.min(1, t * 1.4)), h = H * (0.55 + 0.45 * Math.min(1, w / (W * 0.6))) * (t > 0.96 || t < 0.02 ? 0.55 : 1);
    const loop = [];
    for (let j = 0; j < m; j++) { const a = (j / m) * TAU, c = Math.cos(a), q = Math.sin(a); loop.push(P(w * Math.sign(c) * Math.abs(c) ** 0.8, top - h / 2 + (h / 2) * (q > 0 ? q ** 0.75 : -(Math.abs(q) ** 0.7)), zz)); }
    rows.push(loop);
  }
  g.set(PART.frame, s.id === 'cruiser' || s.id === 'stepthrough' ? S.leather : S.black).skin(rows);
}
/** A point of the seat tube's line (74 degrees through the bottom bracket) at height y. */
function seatLine(s, y) { return P(0, y, (y - RIDE.bb[1]) * 0.29); }
const clusterAt = (s) => seatLine(s, s.cluster + 0.012);

// ==== frame, fork ==================================================================================
function frame(g, s, lod) {
  const S = SLOT, F = PART.frame, [rt, rd, rs, rh, rc, rq] = s.tubes, n = [10, 6, 4, 3][lod], n2 = [8, 5, 3, 3][lod];
  const BB = P(0, RIDE.bb[1], 0), rear = P(0, s.R, s.rz), head = (y) => s.at(y), [hb, ht] = s.head;
  g.set(F, S.frame);
  const seatFrom = seatLine(s, s.cluster + 0.015);
  g.rod(head(hb), head(ht), lod ? rh : rh, n, { caps: lod < 2 ? 1 : 0 });
  if (lod < 2) { // bearing cups and spacers
    g.set(F, S.black).rod(head(hb - 0.008), head(hb + 0.004), rh + 0.002, n, { caps: 1 }).rod(head(ht - 0.004), head(ht + 0.01), rh + 0.002, n, { caps: 1 });
    g.set(F, S.frame);
  }
  let clusterY = s.cluster;
  if (s.frame === 'diamond') {
    const slack = s.id === 'mountain' || s.id === 'bmx' || s.id === 'hybrid' ? 0.035 : 0.028;
    g.rod(BB, seatFrom, rs, n).rod(seatLine(s, s.cluster - 0.012), head(ht - slack), rt, n).rod(BB, head(hb + slack * 0.75), rd, n);
    if (s.id === 'mountain' && lod < 2) g.rod(seatLine(s, s.cluster + 0.0), mix(seatLine(s, s.cluster - 0.012), head(ht - slack), 0.2), rt * 0.6, n2); // gusset
  } else if (s.frame === 'step') { // two parallel tubes swept low
    g.rod(BB, seatFrom, rs, n);
    const q = [6, 3, 1, 1][lod];
    g.tube(smooth([head(ht - 0.05), P(0, 0.64, -0.29), P(0, 0.52, -0.1), seatLine(s, 0.475)], q), rt, n);
    g.tube(smooth([head(hb + 0.02), P(0, 0.505, -0.33), P(0, 0.365, -0.12), BB], q), rd, n);
  } else if (s.frame === 'cruiser') {
    const q = [7, 3, 2, 1][lod];
    g.rod(BB, seatFrom, rs, n);
    g.tube(smooth([seatLine(s, s.cluster - 0.015), P(0, 0.76, -0.06), P(0, 0.80, -0.24), head(ht - 0.035)], q), rt, n);
    g.tube(smooth([BB, P(0, 0.335, -0.17), P(0, 0.5, -0.36), head(hb + 0.018)], q), rd, n);
    if (lod < 3) for (const x of lod < 2 ? [-0.019, 0.019] : [0]) g.tube(smooth([seatLine(s, 0.6), P(x, 0.665, -0.12), P(x, 0.745, -0.32), head(ht - 0.075)], lod ? 2 : q), rt * 0.62, n2);
  } else if (s.frame === 'beam') { // a folder's one deep beam with its hinge
    g.rod(add(BB, P(0, -0.03, -0.008)), seatFrom, rs + 0.002, n);
    const A = head(0.595), B = seatLine(s, 0.445), m = P(0, 0.475, -0.23);
    g.tube([A, m, B], [0.024, rd, 0.027], n, { flat: 1.5 });
    g.rod(BB, mix(m, B, 0.55), 0.013, n2);
    if (lod < 3) { g.set(F, S.dark).box(P(0, 0.473, -0.235), [0.07, 0.1, 0.022], -0.25); if (!lod) g.set(F, S.alu).rod(P(-0.043, 0.5, -0.26), P(-0.047, 0.44, -0.17), 0.006, 6, { caps: 1 }); g.set(F, S.frame); }
  } else if (s.frame === 'electric' || s.frame === 'low') {
    const low = s.frame === 'low', q = [6, 3, 2, 1][lod];
    g.rod(BB, seatFrom, rs, n);
    const down = low ? smooth([head(hb + 0.045), P(0, 0.53, -0.37), P(0, 0.4, -0.22), P(0, 0.335, -0.07), add(BB, P(0, 0.02, 0.0))], q) : [head(hb + 0.045), mix(head(hb + 0.045), BB, 0.5), BB];
    g.tube(down, rd, n + (lod < 2 ? 2 : 0), { flat: 1.28, caps: lod < 2 ? 1 : 0 });
    if (!low) g.rod(seatLine(s, s.cluster - 0.02), head(ht - 0.035), rt, n);
    else g.tube(smooth([seatLine(s, 0.56), P(0, 0.47, -0.05), P(0, 0.44, -0.18)], q), 0.02, n2);
    if (lod < 3) { // the battery: a lid along the down tube's upper side, or a pack behind the seat tube
      g.set(F, S.battery);
      if (low) g.skin([-1, 1].map((k) => { const c = seatLine(s, 0.5 + k * 0.14), o = []; for (const [x, z] of [[-0.036, 0.022], [0.036, 0.022], [0.036, 0.095], [0.022, 0.108], [-0.022, 0.108], [-0.036, 0.095]]) o.push(add(c, P(x, 0, z))); return o; }));
      else { const a = mix(down[0], BB, 0.17), b = mix(down[0], BB, 0.8), u = unit(sub(b, a)), up = [0, -u[2], u[1]].map((v) => v * (u[2] > 0 ? -1 : 1)); const c = up[1] < 0 ? mul(up, -1) : up; g.tube([add(a, mul(c, 0.03)), add(b, mul(c, 0.03))], 0.037, n, { caps: 1 }); }
      // the motor round the bottom bracket
      if (!low) g.set(F, S.black).ring(RIDE.bb[1] + 0.012, -0.02, [[0.0, -0.05], [0.074, -0.05], [0.086, -0.03], [0.086, 0.03], [0.074, 0.046], [0.0, 0.046]], [16, 10, 6, 4][lod], { sharp: true });
      g.set(F, S.frame);
    }
  } else if (s.pale) { // the shared scheme's electric bike: a straight, much thicker beam with the battery in it, and a broad arm on each side of the back wheel
    const a = head(0.8), b = add(BB, P(0, 0.05, -0.015));
    g.rod(add(BB, P(0, 0.02, 0)), seatLine(s, s.cluster + 0.02), rs, n);
    g.tube(lod < 3 ? [a, mix(a, b, 0.12), mix(a, b, 0.9), b] : [a, b], lod < 3 ? [0.034, 0.045, 0.047, 0.05] : 0.046, n + (lod < 2 ? 2 : 0), { flat: 1.3, caps: lod < 2 ? 1 : 0 });
    if (lod < 2) { const o = P(0, 0.052, 0.022); g.set(F, S.grey); g.tube([add(mix(a, b, 0.14), o), add(mix(a, b, 0.86), o)], 0.012, 4, { caps: 1 }); g.set(F, S.frame); } // the battery's lid
    const m = [8, 5, 4, 3][lod], Y = BB[1], loop = (k) => { const o = []; for (let i = 0; i <= m; i++) { const t = -Math.PI / 2 + Math.PI * i / m; o.push([Y + 0.088 * k * Math.sin(t), -0.088 * k * Math.cos(t)]); } for (let i = 0; i <= m; i++) { const t = Math.PI / 2 + Math.PI * i / m; o.push([s.R + 0.044 * k * Math.sin(t), s.rz + 0.012 - 0.044 * k * Math.cos(t)]); } return o; };
    for (const x of [-1, 1]) g.skin([[0.036, 1], [0.058, 1], [0.064, 0.86]].slice(0, lod < 3 ? 3 : 2).map(([X, k]) => loop(k).map(([y, z]) => P(x * X, y, z))));
    if (lod < 3) g.rod(P(-0.04, Y, 0), P(0.04, Y, 0), 0.084, [14, 8, 6][lod]);
    return;
  } else if (s.frame === 'share') { // one deep beam, straight down from the head and round into the crank's shell
    const q = [7, 3, 2, 1][lod];
    g.rod(add(BB, P(0, 0.02, 0)), seatLine(s, s.cluster + 0.02), rs + 0.003, n);
    g.tube(smooth([head(0.8), P(0, 0.6, -0.315), P(0, 0.4, -0.175), P(0, 0.3, -0.07), add(BB, P(0, 0.02, 0.03))], q), [0.03, 0.032, ...Array(64).fill(0.033)].slice(0, 4 * q + 1), n + (lod < 2 ? 2 : 0), { flat: 1.75, caps: lod < 2 ? 1 : 0 });
    if (lod < 2) g.set(F, S.grey).ring(RIDE.bb[1], 0, [[0, -0.05], [0.05, -0.05], [0.055, -0.04], [0.055, 0.03]], lod ? 8 : 16);
    g.set(F, S.frame);
    clusterY = 0.56;
  }
  // stays: chain stays and seat stays to the drop-outs
  const xs = lod < 3 ? [-1, 1] : [1], wide = lod < 3 ? 1 : 0, dx = s.tw > 0.035 ? 0.079 : 0.068, gap = Math.max(0.034, s.tw + 0.013) * wide;
  const top = s.frame === 'step' ? seatLine(s, 0.72) : s.frame === 'beam' ? seatLine(s, 0.5) : seatLine(s, clusterY - 0.02);
  for (const x of xs) {
    const e = P(x * dx * wide, s.R, s.rz);
    if (lod < 2) {
      g.tube([add(BB, P(x * 0.026, 0, 0.012)), P(x * gap, mix(BB, rear, 0.33)[1], s.rz - s.R + s.tw * 0.5 + 0.02), P(x * (dx - 0.004), s.R - 0.006, s.rz - 0.03)], [rc, rc, rc * 0.8], n2);
      const m = mix(top, rear, 0.22); m[0] = x * gap;
      g.tube([add(top, P(x * (rs - 0.002), 0, 0.006)), m, P(x * (dx - 0.004), s.R + 0.025, s.rz - 0.008)], [rq * 0.8, rq, rq], n2);
      if (s.frame === 'step' && lod === 0) g.rod(seatLine(s, 0.475), P(x * (dx - 0.004), s.R + 0.02, s.rz - 0.02), rq * 0.85, n2);
      // drop-out plate
      g.box(P(x * (dx - 0.003), s.R + 0.004, s.rz - 0.008), [0.006, 0.042, 0.04], 0.3);
    } else {
      g.rod(BB, e, rc, n2).rod(top, e, rq, n2);
    }
  }
  if (lod < 2) {
    const b = P(0, mix(BB, rear, 0.36)[1], s.rz - s.R - 0.014);
    if (b[2] > 0.04) g.rod(add(b, P(-gap, 0, 0)), add(b, P(gap, 0, 0)), rq, n2);
    const m = mix(top, rear, 0.2); g.rod(P(-gap, m[1], m[2]), P(gap, m[1], m[2]), rq, n2);
    // bottom bracket shell, seat clamp
    g.rod(P(-0.036, BB[1], 0), P(0.036, BB[1], 0), Math.max(0.021, rs + 0.005), n, { caps: 1 });
    g.set(F, S.dark).rod(P(-0.045, BB[1], 0), P(0.045, BB[1], 0), 0.017, n, { caps: 1 });
    const c = seatLine(s, s.cluster + 0.008), c2 = seatLine(s, s.cluster + 0.024);
    g.set(F, S.black).rod(c, c2, rs + 0.004, n, { caps: 1 });
    if (!lod && s.id !== 'fixed' && s.id !== 'road') g.set(F, S.alu).tube([add(c, P(-0.02, 0.006, 0.014)), add(c, P(-0.026, 0.004, -0.01)), add(c, P(-0.024, 0, -0.035))], [0.005, 0.004, 0.0055], 5, { caps: 1 });
  }
}
function fork(g, s, lod) {
  const S = SLOT, ST = PART.steer, n = [8, 5, 4, 3][lod], xs = lod < 3 ? [-1, 1] : [0], [hb] = s.head;
  const crown = s.at(hb - 0.02), legX = Math.max(0.046, s.tw + 0.02), axle = P(0, s.R, s.fz);
  if (s.fork === 'sus') {
    const lx = legX + 0.012, on = (y) => add(s.at(y), P(0, -s.cot * s.rake * 0.6, -s.rake * 0.92)), top = hb - 0.022, mid = s.R + (top - s.R) * 0.56;
    for (const x of xs) {
      g.set(ST, S.chrome).rod(add(on(mid - 0.03), P(x * lx, 0, 0)), add(on(top + 0.018), P(x * lx, 0, 0)), 0.0155, n, { caps: lod < 2 ? 2 : 0 });
      g.set(ST, S.fork).tube([add(on(s.R - 0.012), P(x * lx, 0, 0)), add(on(s.R + 0.05), P(x * lx, 0, 0)), add(on(mid), P(x * lx, 0, 0))], [0.017, 0.02, 0.0215], n, { caps: lod < 2 ? 1 : 0 });
      if (!lod) g.set(ST, S.black).rod(add(on(mid - 0.004), P(x * lx, 0, 0)), add(on(mid + 0.008), P(x * lx, 0, 0)), 0.0225, n, { caps: 1 }).rod(add(on(top + 0.016), P(x * lx, 0, 0)), add(on(top + 0.024), P(x * lx, 0, 0)), 0.018, n, { caps: 1 });
    }
    if (lod < 3) {
      const c = on(top); g.set(ST, S.black).box(add(c, P(0, 0.002, 0.004)), [lx * 2 + 0.042, 0.032, 0.05], -0.35);
      g.box(add(c, P(0, 0.012, 0.028)), [0.05, 0.03, 0.05], -0.35);
      // the arch over the tyre
      const a = on(mid + 0.0), h = Math.min(0.035, s.R * 2 + 0.012 - a[1] + 0.03);
      g.set(ST, S.fork).tube([add(a, P(-lx, -0.01, -0.018)), add(a, P(-lx * 0.7, h, -0.022)), add(a, P(lx * 0.7, h, -0.022)), add(a, P(lx, -0.01, -0.018))], 0.0085, n);
    }
  } else {
    const slot = s.fork === 'share' ? S.frame : s.id === 'folding' || s.id === 'fixed' ? S.fork : S.frame, rr = s.fork === 'share' ? 0.018 : s.tubes[1] > 0.017 ? 0.0135 : 0.012;
    g.set(ST, slot);
    for (const x of xs) {
      const a = add(crown, P(x * legX * 0.86, 0, 0)), e = P(x * 0.056, s.R, s.fz + (s.fork === 'curved' ? 0.002 : 0.004));
      if (s.fork === 'curved' && lod < 3) g.tube(smooth([a, add(mix(crown, s.at(s.R), 0.55), P(x * legX, 0, 0)), P(x * 0.056, s.R + 0.06, s.at(s.R + 0.06)[2] - 0.026), e], [4, 2, 1][lod]), Array.from({ length: 3 * [4, 2, 1][lod] + 1 }, (_, i) => rr * (1.12 - 0.5 * i / (3 * [4, 2, 1][lod]))), n);
      else g.tube([a, e], [rr * 1.15, rr * 0.75], n);
      if (lod < 2) g.box(add(e, P(0, 0.004, 0)), [0.006, 0.036, 0.024], -0.2);
    }
    if (lod < 2) g.rod(add(crown, P(-legX * 0.86 - rr * 0.6, 0, 0)), add(crown, P(legX * 0.86 + rr * 0.6, 0, 0)), rr * 1.45, n, { caps: 1 }).rod(crown, s.at(hb), s.tubes[3] * 0.95, n);
    else if (lod === 2) g.rod(add(crown, P(-legX, 0, 0)), add(crown, P(legX, 0, 0)), rr, 3);
  }
}

// ==== bars, stem, levers ============================================================================
/** The bar's path from the clamp to the right-hand end, and where the grip starts (index into the path). */
function barPath(s, lod) {
  const [gx, gy, gz] = s.grip, k = s.bars, q = [4, 2, 1, 1][lod];
  if (k === 'flat') return { c: P(0, gy - 0.012, gz - 0.036), p: [P(0.05, gy - 0.012, gz - 0.036), P(gx - 0.1, gy - 0.002, gz - 0.018), P(gx + 0.045, gy + 0.001, gz + 0.012)] };
  if (k === 'riser') return { c: P(0, gy - 0.03, gz - 0.034), p: smooth([P(0.04, gy - 0.03, gz - 0.034), P(gx - 0.145, gy - 0.008, gz - 0.026), P(gx - 0.09, gy + 0.001, gz - 0.016), P(gx + 0.04, gy + 0.001, gz + 0.01)], lod < 2 ? q >> 1 || 1 : 1) };
  if (k === 'swept') return { c: P(0, gy - 0.045, gz - 0.035), p: smooth([P(0.03, gy - 0.045, gz - 0.035), P(0.1, gy - 0.028, gz - 0.054), P(gx - 0.1, gy - 0.001, gz - 0.046), P(gx - 0.02, gy - 0.002, gz - 0.029), P(gx + 0.065, gy - 0.008, gz + 0.002)], q) }; // through the closed fists of the ride pose: x 0.20 to 0.29, 0.027 ahead of s.grip
  if (k === 'cruiser') return { c: P(0, gy - 0.07, gz - 0.035), p: smooth([P(0.03, gy - 0.07, gz - 0.035), P(0.095, gy - 0.02, gz - 0.075), P(gx - 0.1, gy + 0.002, gz - 0.056), P(gx - 0.02, gy - 0.002, gz - 0.029), P(gx + 0.065, gy - 0.01, gz + 0.006)], q) }; // (through the fists, like 'swept')
  if (k === 'bmx') return { c: P(0, gy - 0.19, gz - 0.03), p: smooth([P(0.03, gy - 0.19, gz - 0.03), P(0.1, gy - 0.17, gz - 0.03), P(0.17, gy - 0.01, gz - 0.012), P(gx - 0.09, gy, gz - 0.012), P(gx + 0.05, gy + 0.004, gz + 0.02)], q) };
  // drop bars: the tops, the corner, the ramp to the hoods, the drop and its end
  return { c: P(0, gy - 0.012, gz + 0.004), p: smooth([P(0.03, gy - 0.012, gz + 0.004), P(0.17, gy - 0.01, gz + 0.006), P(0.222, gy - 0.012, gz - 0.018), P(0.234, gy - 0.02, gz - 0.09), P(0.238, gy - 0.055, gz - 0.122), P(0.24, gy - 0.1, gz - 0.098), P(0.243, gy - 0.128, gz - 0.045), P(0.245, gy - 0.132, gz + 0.02)], [3, 2, 1, 1][lod]) };
}
function bars(g, s, lod) {
  const S = SLOT, ST = PART.steer, n = [8, 5, 4, 3][lod], { c, p } = barPath(s, lod), drop = s.bars === 'drop';
  const dark = ['mountain', 'fixed', 'electric', 'delivery', 'share', 'shareElectric', 'hybrid'].includes(s.id), metal = dark ? S.black : S.alu;
  const flip = (q) => P(-q[0], q[1], q[2]);
  // stem: steerer to the clamp
  const [, ht] = s.head, quill = s.id === 'city' || s.id === 'stepthrough' || s.id === 'cruiser' || s.share;
  const base = s.at(ht + 0.005), topY = Math.max(ht + 0.03, c[1] - (quill ? 0.004 : 0.012)), top = s.at(topY);
  g.set(ST, metal);
  if (s.id === 'folding') { // a tall folding stem
    g.rod(base, top, 0.0185, n, { caps: lod < 2 ? 2 : 0 });
    if (lod < 2) { g.set(ST, S.dark).box(s.at(ht + 0.045), [0.05, 0.05, 0.05], -0.3); if (!lod) g.set(ST, S.alu).rod(add(s.at(ht + 0.02), P(-0.034, 0, 0.01)), add(s.at(ht + 0.1), P(-0.034, 0, 0.012)), 0.006, 6, { caps: 1 }); g.set(ST, metal); }
  } else if (s.id === 'scooter') { g.set(ST, S.frame).rod(base, top, 0.019, n, { caps: lod < 2 ? 2 : 0 }); } else g.rod(base, top, quill ? 0.0125 : 0.0175, n, { caps: lod < 2 ? 2 : 0 });
  g.tube([add(top, P(0, -0.002, 0.004)), c], quill ? 0.0125 : 0.0155, n);
  if (lod < 2) g.rod(add(c, P(-0.024, 0, 0)), add(c, P(0.024, 0, 0)), 0.0195, n, { caps: 1 });
  // the bar, both sides, as one tube
  const br = s.bars === 'drop' ? 0.0125 : s.pale ? 0.0155 : 0.0113;
  g.set(ST, drop ? S.grip : s.pale ? S.frame : s.share ? S.black : metal);
  if (drop) g.set(ST, metal).rod(flip(mix(p[0], p[1], 0.5)), mix(p[0], p[1], 0.5), br, n);
  else g.tube([...p.slice().reverse().map(flip), ...p], br, n, { caps: lod < 2 ? 1 : 0 });
  if (s.bars === 'bmx' && lod < 3) g.rod(P(-0.155, s.grip[1] - 0.055, s.grip[2] - 0.018), P(0.155, s.grip[1] - 0.055, s.grip[2] - 0.018), 0.009, n);
  for (const x of [1, -1]) {
    const f = (q) => (x > 0 ? q : flip(q));
    if (drop) {
      g.set(ST, S.grip).tube(p.slice(1).map(f), 0.0152, n, { caps: lod < 2 ? 2 : 0 });
      // hood and brake lever
      const [, gy, gz] = s.grip;
      if (lod < 3) g.set(ST, S.black).tube([P(0.234, gy - 0.016, gz - 0.066), P(0.234, gy - 0.004, gz - 0.115), P(0.234, gy + 0.022, gz - 0.142)].map(f), [0.0165, 0.018, 0.0145], n, { caps: lod < 2 ? 2 : 0 });
      if (lod < 3) g.set(ST, S.dark).tube([P(0.234, gy - 0.0, gz - 0.14), P(0.238, gy - 0.055, gz - 0.152), P(0.242, gy - 0.115, gz - 0.138)].map(f), [0.007, 0.0065, 0.005], lod ? 3 : 5, { caps: lod ? 0 : 1 });
      continue;
    }
    // grip along the last piece of the bar
    const gl = s.bars === 'swept' || s.bars === 'cruiser' ? 0.14 : 0.125, tail = [];
    let left = gl; tail.unshift(p[p.length - 1]);
    for (let i = p.length - 2; i >= 0 && left > 0; i--) { const L = len(sub(p[i + 1], p[i])); if (L >= left) { tail.unshift(mix(p[i + 1], p[i], left / L)); left = 0; } else { tail.unshift(p[i]); left -= L; } }
    g.set(ST, s.id === 'city' || s.id === 'cruiser' || s.id === 'stepthrough' ? S.grip : S.black).tube(tail.map(f), 0.0163, n, { caps: lod < 2 ? 1 : 0 });
    if (!lod) for (const [q, r] of [[tail[0], 0.0185], [tail[tail.length - 1], 0.0185]]) { const e = q === tail[0] ? tail[1] : tail[tail.length - 2], u = mul(unit(sub(e, q)), 0.007); g.rod(f(q), f(add(q, u)), r, n, { caps: 1 }); }
    // brake lever ahead of the grip, its clamp, and the shifter
    const has = s.brake !== 'none' && !(s.brake === 'front' && x < 0) && !(s.id === 'bmx' && x < 0);
    if (has && lod < 3) {
      const a = tail[0], b = tail[tail.length - 1], u = unit(sub(b, a)), fw = P(0, -0.35, -0.94), r = add(a, mul(u, -0.028));
      if (lod < 2) g.set(ST, S.black).rod(f(add(r, mul(u, -0.009))), f(add(r, mul(u, 0.009))), 0.0165, n, { caps: 1 });
      const L = [add(r, mul(fw, 0.022)), add(add(r, mul(fw, 0.047)), mul(u, 0.028)), add(add(a, mul(fw, 0.05)), mul(u, 0.045)), add(add(a, mul(fw, 0.043)), mul(u, 0.085))];
      g.set(ST, dark ? S.dark : S.alu).tube(L.map(f), [0.0085, 0.0065, 0.0052, 0.0055], lod ? 3 : 5, { caps: lod ? 0 : 1 });
      if (s.gears !== 'single' && lod < 2) { const q = add(add(a, mul(u, -0.05)), P(0, -0.018, 0.006)); g.set(ST, S.black).box(f(q), [0.036, 0.02, 0.036], 0.3); if (!lod) g.set(ST, S.dark).rod(f(add(q, P(0, -0.006, 0.012))), f(add(q, P(0.016, -0.01, 0.036))), 0.004, 4, { caps: 1 }); }
    }
  }
}

// ==== brakes ========================================================================================
function brakes(g, s, lod) {
  if (lod > 1) return;
  const S = SLOT, n = lod ? 4 : 6, rimY = s.R - 2 * s.tw - 0.004;
  /** A brake on the wheel at angle a (from forward, up), on part q; out: away from the frame. */
  const on = (z, q, a) => {
    const at = (x, r) => P(x, s.R + r * Math.sin(a), z - r * Math.cos(a)), w = Math.max(0.02, s.tw * 0.9);
    if (s.brake === 'v') for (const x of [-1, 1]) {
      g.set(q, S.dark).tube([at(x * 0.034, rimY - 0.028), at(x * 0.035, rimY + 0.01), at(x * 0.028, rimY + 0.078)], [0.0065, 0.0065, 0.005], n, { caps: 1 });
      g.set(q, S.black).tube([add(at(x * (w + 0.006), rimY), P(0, 0.024 * Math.cos(a), 0.024 * Math.sin(a))), add(at(x * (w + 0.006), rimY), P(0, -0.024 * Math.cos(a), -0.024 * Math.sin(a)))], 0.0055, n, { caps: 1 });
      if (!lod && x > 0) g.set(q, S.alu).rod(at(-0.028, rimY + 0.075), at(0.028, rimY + 0.07), 0.0014, 3);
    } else {
      const r = s.R + 0.017;
      for (const x of [-1, 1]) {
        g.set(q, s.id === 'fixed' ? S.dark : S.alu).tube([at(0, r + 0.006), at(x * (w + 0.013), r - 0.004), at(x * (w + 0.015), r - 0.02), at(x * (w + 0.007), rimY + 0.004)], [0.0085, 0.008, 0.007, 0.0055], n, { caps: 1 });
        g.set(q, S.black).tube([add(at(x * (w + 0.004), rimY), P(0, 0.02 * Math.cos(a), 0.02 * Math.sin(a))), add(at(x * (w + 0.004), rimY), P(0, -0.02 * Math.cos(a), -0.02 * Math.sin(a)))], 0.0052, n, { caps: 1 });
      }
    }
  };
  const fa = Math.atan2(s.at(s.head[0] - 0.02)[1] - s.R, -(s.at(s.head[0] - 0.02)[2] - s.fz)); // up the fork
  const t = seatLine(s, s.cluster), ra = Math.atan2(t[1] - s.R, s.rz - t[2]);                 // up the seat stays
  if (s.brake === 'disc') {
    g.set(PART.steer, S.black).box(P(-0.045, s.R + 0.058, s.fz + 0.05), [0.032, 0.05, 0.028], 0.7);
    g.set(PART.frame, S.black).box(P(-0.045, s.R + 0.066, s.rz - 0.034), [0.032, 0.05, 0.028], -0.5);
  } else if (s.brake === 'caliper' || s.brake === 'v' || s.brake === 'front') {
    on(s.fz, PART.steer, fa - (s.brake === 'v' ? 0.13 : 0.06));
    if (s.brake !== 'front') on(s.rz, PART.frame, ra - (s.brake === 'v' ? 0.1 : -0.02));
  } else if (s.brake === 'drum') g.set(PART.frame, S.dark).ring(s.R, s.rz, [[0, -0.052], [0.045, -0.052], [0.05, -0.036]], lod ? 8 : 16, { sharp: true });
}

// ==== cranks, pedals, chain, gears ====================================================================
function drive(g, s, lod) {
  const S = SLOT, [, by, bz] = RIDE.bb, C = PART.crank, c = s.id === 'bmx' ? 0.16 : RIDE.crank, px = RIDE.pedalX, n = [8, 5, 4, 3][lod];
  const single = s.gears !== 'multi', chainX = 0.045, rr = single ? (s.id === 'fixed' ? 0.096 : 0.086) : s.id === 'mountain' ? 0.07 : 0.092;
  const arm = ['mountain', 'fixed', 'electric', 'delivery', 'hybrid', 'bmx'].includes(s.id) ? S.black : S.alu;
  // arms
  for (const x of [1, -1]) {
    const e = P(x * 0.074, by, bz - x * c);
    g.set(C, arm);
    if (lod < 2) g.tube([P(x * 0.058, by, bz), P(x * 0.066, by, bz - x * c * 0.5), e], [0.0135, 0.0105, 0.0095], n, { caps: 1, flat: 0.72 }); else g.rod(P(x * 0.06, by, bz), e, 0.0105, 3);
    if (lod < 2) g.set(C, S.dark).rod(P(x * 0.05, by, bz), P(x * 0.071, by, bz), 0.0125, n, { caps: 1 }).rod(e, P(x * (px + 0.03), by, e[2]), 0.0048, 4);
    // pedal: a cage round two bodies
    const q = x > 0 ? PART.pedalR : PART.pedalL, X = x * (px + 0.006), z = e[2];
    const steel = s.id === 'fixed' || s.id === 'road';
    if (lod) { g.set(q, steel ? S.alu : S.black); if (lod > 1) g.box(P(X, by, z), [0.085, 0.02, 0.07]); else { for (const k of [-1, 1]) g.box(P(X, by, z + k * 0.035), [0.09, 0.02, 0.01]); g.box(P(X, by, z), [0.07, 0.014, 0.024]); } continue; }
    g.set(q, steel ? S.alu : S.black);
    for (const k of [-1, 1]) g.box(P(X, by, z + k * 0.037), [0.088, 0.02, 0.006]);
    g.box(P(X - x * 0.038, by, z), [0.012, 0.018, 0.07]); g.box(P(X + x * 0.04, by, z), [0.008, 0.018, 0.07]);
    g.box(P(X, by, z), [0.07, 0.0135, 0.024]);
    if (!lod) { for (const k of [-1, 1]) g.set(q, S.amber).box(P(X, by, z + k * 0.0405), [0.045, 0.012, 0.004]); }
    if (steel && s.id === 'fixed' && !lod) { g.set(q, S.dark).tube(smooth([P(X - 0.03, by + 0.008, z - 0.042), P(X - 0.018, by + 0.052, z - 0.085), P(X + 0.018, by + 0.052, z - 0.085), P(X + 0.03, by + 0.008, z - 0.042)], 3), 0.003, 4); g.set(q, S.leather).tube([P(X - 0.044, by, z + 0.0), P(X - 0.03, by + 0.06, z - 0.02), P(X + 0.03, by + 0.06, z - 0.02), P(X + 0.044, by, z)], 0.004, 3); }
  }
  // chain rings: toothed rim, five arms
  if (lod < 3 && !s.share) {
    const T = [r0 => (r0 === rr ? 52 : 24), () => 12, () => 8][lod];
    for (const [r, x] of single || s.id === 'mountain' || lod ? [[rr, chainX]] : [[rr, chainX + 0.004], [rr * 0.76, chainX - 0.005]]) {
      g.set(C, single ? S.cog : S.dark);
      if (lod === 2) g.ring(by, bz, [[r, x - 0.002], [r, x + 0.002], [0, x + 0.002]], T(r), { sharp: true });
      else g.ring(by, bz, [[r - 0.018, x - 0.0015], [r, x - 0.0015], [r, x + 0.0015], [r - 0.018, x + 0.0015]], T(r), { sharp: true, alt: lod || r !== rr ? 0 : 0.004 });
    }
    if (lod < 2) for (let k = 0; k < 5; k++) { const a = (k / 5) * TAU + 0.3; g.set(C, arm).tube([P(chainX + 0.008, by, bz), P(chainX + 0.002, by + (rr - 0.012) * Math.sin(a), bz - (rr - 0.012) * Math.cos(a))], [0.011, 0.006], lod ? 3 : 5, { flat: 0.5 }); }
  }
  if (s.share) return;
  // sprockets
  const ry = s.R, rz = s.rz, rs = single ? 0.034 : 0.046;
  if (lod < 2) {
    if (single) g.set(PART.rearWheel, S.cog).ring(ry, rz, [[0.012, 0.042], [rs, 0.044], [rs, 0.047], [0.012, 0.049]], lod ? 9 : 32, { sharp: true, alt: lod ? 0 : 0.004 });
    else { const m = lod ? 2 : 6; for (let k = 0; k < m; k++) { const r = 0.05 - 0.0265 * (k / (m - 1)), x = 0.034 + 0.026 * (k / (m - 1)); g.set(PART.rearWheel, S.cog, 255 - (k % 2) * 60).ring(ry, rz, [[r, x - 0.001], [r, x + 0.001], [lod || k === m - 1 ? 0.012 : r - 0.012, x + 0.001]], lod ? 9 : 24, { sharp: true, alt: lod ? 0 : 0.003 }); } }
  }
  // the chain: over the ring, along the top, round the sprocket (and the derailleur's two wheels), back
  if (lod < 3) {
    const loop = [], arc = (y, z, r, a, b, m) => { for (let i = 0; i <= m; i++) { const t = a + (b - a) * (i / m); loop.push(P(chainX, y + r * Math.sin(t), z - r * Math.cos(t))); } };
    const q = [10, 4, 2][lod], w = lod < 2 ? 0.0042 : 0.006;
    arc(by, bz, rr, Math.PI * 1.5, Math.PI * 0.5, q);                       // round the front of the ring, bottom to top
    if (single) { arc(ry, rz, rs, Math.PI * 0.5, Math.PI, q >> 1); arc(ry, rz, rs, Math.PI, Math.PI * 1.5, q >> 1); loop.push(loop[0]); }
    else {
      const jy = ry - 0.085, jz = rz + 0.012, ty = ry - 0.165, tz = rz - 0.012;
      arc(ry, rz, 0.04, Math.PI * 0.5, Math.PI * 1.35, q);
      if (lod < 2) { arc(jy, jz, 0.021, Math.PI * 0.25, -Math.PI * 0.25, 3); arc(ty, tz, 0.021, Math.PI * 0.9, Math.PI * 1.5, 3); } else loop.push(P(chainX, ty - 0.02, tz));
      loop.push(loop[0]);
      if (lod < 2) { // derailleur: body, two cage plates, two wheels, and the arm to the drop-out
        const m = lod ? 3 : 6;
        g.set(PART.frame, S.black);
        for (const [y, z] of [[jy, jz], [ty, tz]]) g.ring(y, z, [[0, chainX - 0.004], [0.018, chainX - 0.004], [0.018, chainX + 0.004], [0, chainX + 0.004]], lod ? 5 : 11, { sharp: true });
        g.set(PART.frame, S.dark).tube([P(chainX + 0.01, jy + 0.02, jz + 0.002), P(chainX + 0.01, ty - 0.012, tz)], 0.011, m, { caps: 1, flat: 0.25 });
        if (!lod) g.tube([P(chainX - 0.008, jy + 0.015, jz + 0.002), P(chainX - 0.008, ty - 0.012, tz)], 0.0085, m, { caps: 1, flat: 0.25 });
        g.set(PART.frame, S.dark).tube([P(0.07, ry - 0.024, rz + 0.006), P(0.078, ry - 0.045, rz + 0.026), P(chainX + 0.014, jy + 0.006, jz + 0.004)], [0.0085, 0.013, 0.012], m, { caps: 1 });
        if (!lod && s.id !== 'mountain') { const f = seatLine(s, by + rr + 0.02); g.set(PART.frame, S.dark).box(add(f, P(0.026, 0.004, 0.0)), [0.03, 0.02, 0.022], 0.1).box(add(f, P(chainX + 0.006, -0.002, -0.004)), [0.002, 0.03, 0.05], 0.2).box(add(f, P(chainX - 0.009, -0.002, -0.004)), [0.002, 0.03, 0.05], 0.2); }
      }
    }
    g.set(PART.frame, S.chain).tube(loop, w, lod ? 3 : 4, { flat: 0.9 });
  }
}

/** Where the front rim brake sits: over the rim, just ahead of the fork. */
function forkBrake(s) { const t = s.at(s.head[0] - 0.02), a = Math.atan2(t[1] - s.R, s.fz - t[2]) - 0.1, r = s.R + 0.035; return P(0.01, s.R + r * Math.sin(a), s.fz - r * Math.cos(a)); }
/** Where the rear rim brake sits: over the rim, up the seat stays. */
function stayBrake(s) { const t = seatLine(s, s.cluster), a = Math.atan2(t[1] - s.R, s.rz - t[2]), r = s.R + 0.03; return P(0.012, s.R + r * Math.sin(a), s.rz - r * Math.cos(a)); }

// ==== cables =======================================================================================
function cables(g, s, lod) {
  if (lod > 0 || s.pale || s.id === 'scooter' || s.brake === 'none') return;
  const S = SLOT, [gx, gy, gz] = s.grip, n = 3, r = 0.0023, hd = s.at(s.head[1] - 0.05), hx = s.tubes[3] + 0.004;
  const drop = s.bars === 'drop', st = drop ? P(0.05, gy - 0.02, gz - 0.006) : P(gx - 0.12, gy - 0.02, gz - 0.06);
  g.set(PART.steer, S.cable);
  const go = (x, mid, end) => g.tube(smooth([P(x * st[0], st[1], st[2]), mid, end], 5), r, n);
  // front brake: a loop down to the fork
  const f = s.brake === 'disc' ? P(-0.055, s.R + 0.1, s.fz + 0.045) : forkBrake(s);
  go(-1, P(-0.05, gy - 0.05, gz - 0.11), P(-0.028, s.head[0] + 0.03, s.at(s.head[0])[2] - 0.055));
  g.tube([P(-0.028, s.head[0] + 0.03, s.at(s.head[0])[2] - 0.055), f], r, n);
  if (s.brake === 'front') return;
  // rear brake and gears: past the head tube, then along the frame
  go(1, P(0.05, gy - 0.055, gz - 0.105), P(hx + 0.004, hd[1], hd[2] - 0.012));
  if (s.gears === 'multi') go(1, P(0.085, gy - 0.075, gz - 0.1), P(hx + 0.006, hd[1] - 0.03, hd[2] - 0.008));
  g.set(PART.frame, S.cable);
  const e = P(s.tubes[1] * 0.8 + 0.003, s.head[0] + 0.03, s.at(s.head[0])[2] + 0.02), BB = P(0.014, RIDE.bb[1] - 0.03, 0.0);
  g.tube([P(hx + 0.004, hd[1], hd[2] - 0.012), e], r, n);
  if (['diamond', 'electric'].includes(s.frame)) {
    if (s.frame === 'diamond') {
      g.tube([e, add(mix(e, BB, 0.96), P(0.0, 0.0, -0.02))], r * 0.8, n);
      const t0 = add(s.at(s.head[1] - 0.045), P(-0.006, -s.tubes[0] - 0.012, 0.03)), t1 = add(seatLine(s, s.cluster - 0.045), P(-0.006, -0.002, -0.03));
      g.tube([P(hx, hd[1] - 0.005, hd[2]), t0, t1], r * 0.8, n);
      if (s.brake !== 'disc') { const q = seatLine(s, s.cluster + 0.0); g.tube(smooth([t1, P(-0.022, t1[1] + 0.0, q[2] + 0.02), P(-0.02, q[1] + 0.012, q[2] + 0.06), stayBrake(s)], 4), r, n); }
    }
  }
  if (s.gears === 'multi') g.tube(smooth([P(0.066, s.R + 0.004, s.rz - 0.09), P(0.078, s.R - 0.005, s.rz + 0.02), P(0.082, s.R - 0.04, s.rz + 0.055), P(0.074, s.R - 0.06, s.rz + 0.03)], 4), r, n);
}

// ==== things carried =================================================================================
const wires = (g, list, r, n = 3) => { for (const [a, b] of list) g.rod(a, b, r, n); };
const ITEM_BUILD = {
  basket(g, s, lod) {
    const S = SLOT, ST = PART.steer, w = 0.17, d = 0.125, y0 = Math.max(0.735, s.R * 2 + 0.055), h = 0.21, z = Math.min(s.fz - 0.03, s.grip[2] - 0.055 - d) , c = barPath(s, 3).c;
    const at = (x, y, k) => P(x * w * (0.86 + 0.14 * y), y0 + h * y, z + k * d * (0.86 + 0.14 * y));
    const rim = (y, r, n) => { const q = [at(-1, y, -1), at(1, y, -1), at(1, y, 1), at(-1, y, 1)]; for (let i = 0; i < 4; i++) g.rod(q[i], q[(i + 1) % 4], r, n); };
    if (s.share) { // a moulded tray, higher to the front; a plain white field with coloured corners on each side
      g.set(ST, s.pale ? S.grey : S.guard);
      const hi = (k) => 0.86 - 0.14 * k, side = (x, y, k) => add(at(x, y, k), P(x * 0.006, 0, 0));
      const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      g.face(at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1), true);
      for (let i = 0; i < 4; i++) { const a = cs[i], b = cs[(i + 1) % 4]; g.face(at(a[0], 0, a[1]), at(b[0], 0, b[1]), at(b[0], hi(b[1]), b[1]), at(a[0], hi(a[1]), a[1]), true); }
      if (lod < 2) for (let i = 0; i < 4; i++) { const a = cs[i], b = cs[(i + 1) % 4]; g.rod(at(a[0], hi(a[1]), a[1]), at(b[0], hi(b[1]), b[1]), 0.008, lod ? 4 : 6); }
      if (!s.pale) for (const x of [-1, 1]) for (const [slot, q] of [[S.field, [[-0.62, 0.14], [0.9, 0.14], [0.9, 0.68], [-0.55, 0.88]]], [S.deep, [[-0.94, 0.14], [-0.62, 0.14], [-0.55, 0.88], [-0.9, 0.93]]], ...(lod < 3 ? [[S.orange, [[-0.92, 0.55], [-0.55, 0.88], [-0.9, 0.93]]]] : [])]) {
        g.set(ST, slot); const v = q.map(([k, y]) => add(side(x, y, k), P(slot === S.orange ? x * 0.002 : 0, 0, 0))), m = P(x, 0, 0), id = v.map((p) => g.v(p, m)); for (let i = 1; i + 1 < id.length; i++) g.tri(id[0], id[i], id[i + 1]);
      }
      if (s.pale) { // the electric one's tall head: a screen to the rider, a ring of light to the front
        const c = s.at(s.head[1] + 0.05), A = -0.35, ca = Math.cos(A), sa = Math.sin(A), q = (x, y, z) => add(c, P(x, y * ca - z * sa, y * sa + z * ca)), N = lod < 2 ? 12 : 6;
        g.set(ST, S.frame).box(c, [0.1, 0.17, 0.075], A);
        if (lod < 3) { const m = [0, sa, -ca]; g.set(ST, S.lampFront); let p = null; for (let i = 0; i <= N; i++) { const t = (i / N) * TAU, e = [0.028, 0.042].map((k) => g.v(q(k * Math.cos(t), k * Math.sin(t) + Math.sign(Math.round(Math.sin(t) * 1e6)) * 0.03, -0.0395), m)); if (p) g.quad(p[0], e[0], e[1], p[1]); p = e; } }
        if (lod < 2) g.set(ST, S.black).box(q(0, 0.045, 0.039), [0.06, 0.05, 0.004], A);
      }
      g.set(ST, S.black); // the box with the bell and the numbers before the bars
      if (lod < 3 && !s.pale) g.box(add(s.at(s.head[1] + 0.035), P(0, 0, -0.005)), [0.105, 0.085, 0.085], -0.35);
      g.rod(P(0, y0 - 0.005, z + 0.05), add(s.at(s.head[0] + 0.05), P(0, 0, -0.02)), 0.014, lod < 2 ? 6 : 3);
      return;
    }
    g.set(ST, S.basket);
    if (lod > 1) { rim(1, 0.005, 3); rim(0.5, 0.004, 3); rim(0, 0.005, 3); for (const k of [-1, 1]) for (const x of [-1, 0, 1]) g.rod(at(x, 0, k), at(x, 1, k), 0.004, 3); g.face(at(-1, 0, -1), at(1, 0, -1), at(1, 0, 1), at(-1, 0, 1), true); return; }
    const L = [], nx = lod ? 7 : 11, nz = lod ? 5 : 8, ny = lod ? 3 : 5;
    for (let i = 0; i <= nx; i++) { const x = -1 + 2 * i / nx; for (const k of [-1, 1]) L.push([at(x, 0, k), at(x, 1, k)]); L.push([at(x, 0, -1), at(x, 0, 1)]); }
    for (let i = 1; i < nz; i++) { const k = -1 + 2 * i / nz; for (const x of [-1, 1]) L.push([at(x, 0, k), at(x, 1, k)]); L.push([at(-1, 0, k), at(1, 0, k)]); }
    wires(g, L, lod ? 0.0018 : 0.0015);
    for (let i = 0; i <= ny; i++) rim(i / ny, i === ny ? 0.0042 : 0.0018, i === ny && !lod ? 5 : 3);
    g.set(ST, S.dark);
    for (const x of [-0.05, 0.05]) { g.rod(P(x, y0 + h * 0.8, z + d * 0.97), P(x * 0.7, c[1], c[2]), 0.004, 3); g.rod(P(x * 1.4, y0, z), P(x * 1.25, s.R + 0.01, s.fz), 0.003, 3); }
  },
  rack(g, s, lod) {
    const S = SLOT, F = PART.frame, y = s.R * 2 + 0.045, z0 = s.rz - 0.17, z1 = s.rz + 0.19, n = lod ? 3 : 6, r = 0.005, t = seatLine(s, Math.min(s.cluster - 0.02, y));
    g.set(F, S.dark);
    if (lod === 3) { g.box(P(0, y, (z0 + z1) / 2), [0.13, 0.01, z1 - z0]).rod(P(0, y, s.rz + 0.05), P(0, s.R, s.rz), 0.006, 3); return; }
    for (const x of [-1, 1]) {
      g.tube([P(x * 0.03, y - 0.0, z0 - 0.02), P(x * 0.06, y, z0 + 0.02), P(x * 0.06, y, z1 - 0.03), P(x * 0.045, y, z1)], r, n);
      for (const k of lod < 2 ? [-0.09, 0.0, 0.11] : [0.05]) g.rod(P(x * 0.062, y, s.rz + k), P(x * 0.074, s.R + 0.03, s.rz + k * 0.1), r * 0.9, n);
      if (lod < 2) g.rod(P(x * 0.03, y, z0 - 0.02), P(x * 0.018, t[1], t[2] + 0.01), r * 0.8, n);
    }
    if (lod < 2) { for (const x of [-0.022, 0.022]) g.rod(P(x, y, z0 - 0.01), P(x, y, z1), r * 0.8, n); for (let k = 0; k <= 4; k++) g.rod(P(-0.06, y, z0 + 0.03 + (z1 - z0 - 0.04) * k / 4), P(0.06, y, z0 + 0.03 + (z1 - z0 - 0.04) * k / 4), r * 0.9, n); } else g.box(P(0, y, (z0 + z1) / 2), [0.11, 0.008, z1 - z0]);
  },
  panniers(g, s, lod) {
    const S = SLOT, F = PART.frame, y1 = s.R * 2 + 0.04, z = s.rz + 0.05, m = [10, 6, 4, 4][lod];
    for (const x of [-1, 1]) {
      const rows = [[0, 0.75], [0.12, 0.96], [0.5, 1], [0.86, 0.98], [1, 0.8]].filter((_, i) => lod < 2 || i % 2 === 0).map(([t, k]) => { const o = []; for (let j = 0; j < m; j++) { const a = ((j + 0.5) / m) * TAU, c = Math.cos(a), q = Math.sin(a), e = 0.45; o.push(P(x * 0.14 + 0.055 * k * Math.sign(c) * Math.abs(c) ** e, y1 - 0.3 + 0.3 * t, z + (0.125 + 0.015 * (1 - t)) * k * Math.sign(q) * Math.abs(q) ** e)); } return o; });
      g.set(F, S.pannier).skin(rows);
      if (lod < 2) { // the flap, two straps and buckles
        g.set(F, S.pannier, 200).box(P(x * 0.142, y1 - 0.035, z), [0.122, 0.09, 0.262]);
        for (const k of [-0.07, 0.07]) { g.set(F, S.black).box(P(x * 0.1985, y1 - 0.11, z + k), [0.006, 0.17, 0.018]); if (!lod) g.set(F, S.grey).box(P(x * 0.202, y1 - 0.1, z + k), [0.008, 0.018, 0.026]); }
        if (!lod) g.set(F, S.white).box(P(x * 0.197, y1 - 0.2, z), [0.004, 0.02, 0.07]);
      }
    }
  },
  fenders(g, s, lod) {
    const S = SLOT, r = s.R + 0.014, w = s.tw + 0.009, n = [16, 9, 5, 4][lod], share = s.share, slot = s.pale ? S.grey : share ? S.guard : s.id === 'cruiser' ? S.frame : S.fork, pr = lod < 2 ? [[r - 0.012, -w], [r, -w * 0.72], [r + 0.004, 0], [r, w * 0.72], [r - 0.012, w]] : [[r, -w], [r, w]];
    const inner = pr.slice().reverse().map(([a, x]) => [a - 0.004, x * 0.97]);
    for (const [z, q, a, arc] of [[s.rz, PART.frame, share ? 30 : 38, share ? 132 : 172], share ? [s.fz, PART.steer, 78, 118] : [s.fz, PART.steer, 25, 150]]) {
      const y = s.R;
      // measured from forward; the rear one goes from the seat tube over the top and down the back
      const a0 = (q === PART.frame ? a : a + 15) * D;
      g.set(q, slot).ring(y, z, pr, n, { a0, arc: arc * D });
      g.set(q, S.dark, 160).ring(y, z, inner, n, { a0, arc: arc * D });
      if (lod < 2) for (const t of [arc * 0.62, arc * 0.93]) for (const x of [-1, 1]) { const b = a0 + t * D; g.set(q, S.dark).rod(P(x * w * 0.95, y + r * Math.sin(b), z - r * Math.cos(b)), P(x * 0.062, y + 0.012, z + 0.004), 0.0019, 3); }
      if (lod < 2) { const b = a0 + arc * D, c = [0, y + r * Math.sin(b), z - r * Math.cos(b)]; g.set(q, S.black).face(add(c, P(-w * 0.8, 0.01, 0.002)), add(c, P(w * 0.8, 0.01, 0.002)), add(c, P(w * 0.95, -0.055, 0.004)), add(c, P(-w * 0.95, -0.055, 0.004)), true); }
    }
  },
  sidePanels(g, s, lod) { // the share bike's plates beside the back wheel: a white field, blue and teal sweeps before it, an orange tail; and its long red lamp
    const S = SLOT, F = PART.frame, y = s.R, z = s.rz, ro = s.R + 0.017, rp = s.R - 0.012, D1 = [3, 1, 1, 1][lod];
    const at = (x, a, r) => P(x, y + r * Math.sin(a * D), z - r * Math.cos(a * D)), low = (a) => (a < 80 ? 0.135 : 0.135 + (a - 80) * 0.0022);
    // [slot, where it begins at the edge and at the wheel's side, where it ends there]
    const bands = lod < 3 ? [[S.deep, 32, 32, 58, 44], [S.teal, 58, 44, 64, 50], [S.field, 64, 50, 120, 136], [S.orange, 120, 136, 152, 156]] : [[S.deep, 32, 32, 61, 47], [S.field, 61, 47, 120, 136], [S.orange, 120, 136, 152, 156]];
    for (const x of [-1, 1]) for (const [slot, a0, b0, a1, b1] of bands) {
      const n = slot === S.field ? D1 * 2 : slot === S.deep ? D1 : 1, m = P(x, 0, 0), X = x * (s.tw + 0.0105); g.set(F, slot); let p = null;
      for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, b = b0 + (b1 - b0) * i / n, q = [g.v(at(X, a, rp), m), g.v(at(X, b, low(b)), m)]; if (p) g.quad(p[0], q[0], q[1], p[1]); p = q; }
    }
    const w = s.tw + 0.014, l0 = s.pale ? 153 : 141, l1 = 161; g.set(F, S.lampRear);
    for (const x of [-1, 1]) g.quad(...[[l0, ro - 0.035], [l0, ro + 0.012], [l1, ro + 0.016], [l1, ro - 0.02]].map(([a, r]) => g.v(at(x * w, a, r), P(x, 0, 0))));
    const m = [0, Math.sin(151 * D), -Math.cos(151 * D)]; g.quad(...[[-w, l0, 0.012], [w, l0, 0.012], [w, l1, 0.016], [-w, l1, 0.016]].map(([x, a, r]) => g.v(at(x, a, ro + r), m)));
    const e = [0, -0.6, 0.8]; g.quad(...[[-w, 0.016], [w, 0.016], [w, -0.02], [-w, -0.02]].map(([x, r]) => g.v(at(x, 161, ro + r), e)));
  },
  lamps(g, s, lod) {
    const S = SLOT, n = [12, 7, 4, 3][lod], c = barPath(s, 3).c, k = s.share || s.id === 'electric' || s.id === 'delivery' ? 1.35 : 1;
    const f = s.share ? P(0, 0.715, s.fz - 0.01) : s.id === 'electric' || s.id === 'delivery' ? add(s.at(s.head[0] + 0.05), P(0, 0, -0.06)) : add(c, P(0.045, 0.026, -0.012));
    g.set(PART.steer, S.black).tube([add(f, P(0, 0, 0.035)), add(f, P(0, 0, -0.022))], [0.011 * k, 0.0185 * k], n, { caps: 1 });
    g.set(PART.steer, S.lampFront).tube([add(f, P(0, 0, -0.0215)), add(f, P(0, 0, -0.027))], [0.0165 * k, 0.014 * k], n, { caps: 2 });
    if (lod < 2 && k === 1) g.set(PART.steer, S.black).rod(add(c, P(0.036, 0, 0)), add(c, P(0.054, 0, 0)), 0.0165, n, { caps: 1 });
    if (s.share) return; // its rear lamp: sidePanels
    const t = s.id === 'electric' || s.id === 'delivery' ? P(0, s.R + (s.R + 0.03) * Math.sin(2.42), s.rz - (s.R + 0.03) * Math.cos(2.42)) : add(seatLine(s, Math.max(s.cluster + 0.055, s.saddleY - 0.14)), P(0, 0, 0.026));
    if (lod < 2) g.set(PART.frame, S.black).box(add(t, P(0, 0, -0.008)), [0.034, 0.05, 0.014], 0.1);
    g.set(PART.frame, S.lampRear).box(add(t, P(0, 0, 0.004)), [0.03, 0.044, 0.014], 0.1);
  },
  bottle(g, s, lod) {
    const S = SLOT, F = PART.frame, a = s.at(s.head[0] + 0.03), BB = P(0, RIDE.bb[1], 0);
    if (!['diamond', 'electric'].includes(s.frame) || s.id === 'bmx') return;
    const u = unit(sub(a, BB)), up = [0, u[2] * -1, u[1]], c = add(BB, add(mul(u, 0.15), mul(up[1] > 0 ? up : mul(up, -1), s.tubes[1] + 0.042 + (s.frame === 'electric' ? 0.012 : 0)))), n = [12, 7, 5, 4][lod];
    const q = (t) => add(c, mul(u, t));
    g.set(F, S.bottle).tube([q(0), q(0.004), q(0.075), q(0.085), q(0.095), q(0.105), q(0.15)], [0.033, 0.0365, 0.0365, 0.033, 0.033, 0.0365, 0.0355], n, { caps: 1 });
    if (lod < 3) g.set(F, S.black).tube([q(0.15), q(0.168), q(0.172), q(0.19)], [0.0345, 0.028, 0.012, 0.01], n, { caps: 2 });
    if (lod < 2) { g.set(F, S.alu); for (const x of [-1, 1]) g.tube(smooth([add(q(-0.006), P(0, 0, 0)), add(q(-0.004), P(x * 0.036, 0, 0)), add(q(0.07), P(x * 0.041, 0, 0)), add(q(0.115), add(P(x * 0.034, 0, 0), mul(up[1] > 0 ? up : mul(up, -1), -0.022)))], lod ? 1 : 3), 0.0028, 4); }
  },
  cover(g, s, lod) { // a shopping bag tied over the saddle
    const y = s.saddleY, z = s.saddleZ, m = [14, 9, 6, 4][lod], rows = [], W = 0.09 + (s.saddle === 'wide' ? 0.03 : s.saddle === 'comfort' ? 0.012 : 0);
    const prof = [[0.034, 0.18], [0.028, 0.8], [0.008, 1.04], [-0.03, 1.02], [-0.06, 0.94], [-0.078, 0.55]];
    for (const [h, k] of prof.filter((_, i) => lod < 2 || i % 2 === 0)) { const o = []; for (let j = 0; j < m; j++) { const a = (j / m) * TAU, w = 1 + (lod < 2 && h < 0.01 ? 0.06 * Math.sin(j * 2.6 + h * 90) : 0), nose = Math.sin(a) < 0 ? 1 - 0.55 * Math.abs(Math.sin(a)) ** 1.5 : 1; o.push(P(Math.cos(a) * W * k * w * nose, y + h + (lod < 2 ? 0.005 * Math.sin(j * 1.9) * (h < 0 ? 1.5 : 0.4) : 0), z - 0.008 + Math.sin(a) * 0.156 * k * w)); } rows.push(o); }
    g.set(PART.frame, SLOT.bag).skin(rows);
    if (!lod) g.tube(smooth([P(0.02, y - 0.066, z + 0.03), P(0.05, y - 0.1, z + 0.05), P(0.035, y - 0.14, z + 0.06)], 3), [0.008, 0.012, 0.011, 0.009, 0.007, 0.004, 0.002], 5);
  },
  lockFrame(g, s, lod) { // carried on the seat tube, not in use
    if (lod > 2) return;
    const c = seatLine(s, Math.min(s.cluster - 0.12, 0.6)), n = [7, 5, 3][lod], S = SLOT, o = P(0.0, 0, -s.tubes[2] - 0.026);
    const x = 0.052, h = 0.075, q = [add(c, add(o, P(-x, -h, 0.02))), add(c, add(o, P(-x, h * 0.6, 0)))];
    g.set(PART.frame, S.lock).tube(smooth([q[0], q[1], add(c, add(o, P(-x * 0.6, h, 0))), add(c, add(o, P(x * 0.6, h, 0))), add(c, add(o, P(x, h * 0.6, 0))), add(c, add(o, P(x, -h, 0.02)))], lod ? 1 : 3), 0.0075, n);
    g.rod(add(q[0], P(-0.022, 0, 0)), add(q[0], P(2 * x + 0.022, 0, 0)), 0.0145, n, { caps: 1 });
  },
  lockLeft(g, s, lod) { lockRack(g, s, lod, -1); },
  lockRight(g, s, lod) { lockRack(g, s, lod, 1); },
  standDown(g, s, lod) {
    if (lod > 2) return;
    const a = P(-0.034, s.R * 0.8, s.rz * 0.32), n = [6, 4, 3][lod], e = P(-0.17, 0.017, s.rz * 0.3 - 0.03);
    g.set(PART.frame, SLOT.dark).tube([a, mix(a, e, 0.1), e], [0.012, 0.0085, 0.0075], n, { caps: 1 });
    if (!lod) g.set(PART.frame, SLOT.black).rod(mix(a, e, 0.93), e, 0.0105, 6, { caps: 1 });
  },
  standUp(g, s, lod) {
    if (lod > 2) return;
    const a = P(-0.034, s.R * 0.8, s.rz * 0.32), n = [6, 4, 3][lod], e = P(-0.092, s.R * 0.8 - 0.02, s.rz * 0.32 + 0.27);
    g.set(PART.frame, SLOT.dark).tube([a, mix(a, e, 0.1), e], [0.012, 0.0085, 0.0075], n, { caps: 1 });
  },
  crate(g, s, lod) { // a slatted plastic crate strapped on the rack
    const S = SLOT, y0 = s.R * 2 + 0.053, z = s.rz + 0.03, w = 0.165, d = 0.165, h = 0.26;
    g.set(PART.frame, S.crate);
    const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]], at = (q, y) => P(q[0] * w, y0 + y * h, z + q[1] * d);
    g.face(at(cs[0], 0.02), at(cs[1], 0.02), at(cs[2], 0.02), at(cs[3], 0.02), true);
    for (let i = 0; i < 4; i++) {
      const a = cs[i], b = cs[(i + 1) % 4];
      for (const [lo, hi] of lod < 2 ? [[0, 0.17], [0.27, 0.42], [0.52, 0.67], [0.82, 1]] : [[0, 0.42], [0.52, 1]]) g.face(at(a, lo), at(b, lo), at(b, hi), at(a, hi), true);
      if (lod < 2) for (let k = 0; k < 4; k++) { const m = [a[0] + (b[0] - a[0]) * k / 4, a[1] + (b[1] - a[1]) * k / 4]; g.box(P(m[0] * w, y0 + h / 2, z + m[1] * d), k ? [0.012, h * 0.98, 0.012] : [0.022, h, 0.022]); }
    }
  },
  box(g, s, lod) { // a delivery box: a padded cube with a lid, plain
    const S = SLOT, y0 = s.R * 2 + 0.055, z = s.rz + 0.06, w = 0.21, h = 0.42;
    const rows = (ys, k) => ys.map(([y, e]) => { const o = [], c = lod < 2 ? 0.03 : 0; for (const [x, zz] of c ? [[-1, -1, 1], [1, -1, 0], [1, 1, 1], [-1, 1, 0]].flatMap(([a, b, f]) => (f ? [[a * w, b * (w - c)], [a * (w - c), b * w]] : [[a * (w - c), b * w], [a * w, b * (w - c)]])) : [[-w, -w], [w, -w], [w, w], [-w, w]]) o.push(P(x * e * k, y0 + y, z + zz * e * k)); return o; });
    g.set(PART.frame, S.box).skin(rows([[0, 0.96], [0.015, 1], [h - 0.09, 1.0], [h - 0.088, 0.98]], 1));
    g.set(PART.frame, S.box, 225).skin(rows([[h - 0.086, 0.985], [h - 0.08, 1.025], [h - 0.015, 1.025], [h, 0.97]], 1));
    if (lod < 3) { g.set(PART.frame, S.grey).box(P(0, y0 + 0.2, z + w + 0.001), [0.3, 0.022, 0.004]); for (const x of [-1, 1]) g.box(P(x * (w + 0.001), y0 + 0.2, z), [0.004, 0.022, 0.3]); }
    if (!lod) { g.set(PART.frame, S.black); for (const x of [-0.1, 0.1]) { g.box(P(x, y0 + 0.21, z + w + 0.004), [0.03, 0.4, 0.004]); g.set(PART.frame, S.grey).box(P(x, y0 + 0.29, z + w + 0.008), [0.04, 0.03, 0.01]); g.set(PART.frame, S.black); } g.tube(smooth([P(-0.06, y0 + h, z), P(-0.05, y0 + h + 0.03, z), P(0.05, y0 + h + 0.03, z), P(0.06, y0 + h, z)], 3), 0.007, 5); }
  },
  reflectors(g, s, lod) {
    if (lod > 1) return;
    const S = SLOT, r = s.R * 0.58, c = barPath(s, 3).c;
    for (const [q, z] of [[PART.rearWheel, s.rz]]) for (const a of [1.1, 1.1 + Math.PI]) { g.set(q, S.amber).box(P(0, s.R + r * Math.sin(a), z - r * Math.cos(a)), [0.012, 0.075, 0.022], a); }
    if (s.bars !== 'drop') g.set(PART.steer, S.white).box(add(c, P(0, -0.03, -0.026)), [0.05, 0.032, 0.008], 0.05);
    const t = add(seatLine(s, Math.max(s.cluster + 0.045, s.saddleY - 0.2)), P(0, 0, 0.024));
    g.set(PART.frame, S.red).box(t, [0.045, 0.036, 0.01], 0.1);
  },
  bell(g, s, lod) {
    if (lod > 1) return;
    const p = barPath(s, lod).p, q = add(mix(p[0], p[1], 0.7), P(0, 0.03, 0)), a = P(-q[0], q[1], q[2]), n = lod ? 6 : 12;
    if (s.bars === 'drop') { a[0] = -0.075; a[1] = s.grip[1] + 0.018; }
    g.set(PART.steer, SLOT.black).rod(add(a, P(0, -0.03, 0)), add(a, P(0, -0.008, 0)), 0.006, 5);
    g.set(PART.steer, SLOT.chrome).tube([add(a, P(0, -0.012, 0)), add(a, P(0, 0.0, 0)), add(a, P(0, 0.01, 0)), add(a, P(0, 0.015, 0))], [0.022, 0.0205, 0.013, 0.003], n, { caps: 2 });
  },
  guard(g, s, lod) { // a chain guard over the upper run
    if (s.pale) return; // its arms cover the chain
    const S = SLOT, F = PART.frame, [, by] = RIDE.bb, x = 0.056, full = s.share, r = full ? 0.105 : 0.112, n = [10, 6, 4, 3][lod];
    if (full) { // the closed chain case
      const o = []; for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI * i / n; o.push([by + r * Math.sin(a), -r * Math.cos(a)]); } const e = [];
      for (let i = 0; i <= n; i++) { const a = Math.PI / 2 + Math.PI * i / n; e.push([s.R - 0.004 + 0.04 * Math.sin(a), s.rz - 0.1 - 0.04 * Math.cos(a)]); }
      const L = [...o, ...e], rows = [[x - 0.03, 1], [x + 0.002, 1], [x + 0.008, 0.94]].map(([X, k]) => L.map(([y, z]) => { const cy = by + (s.R - by) * 0.5, cz = s.rz * 0.5; return P(X, cy + (y - cy) * k, cz + (z - cz) * (0.5 + k / 2)); }));
      g.set(F, S.black).skin(rows);
      if (lod < 2) g.set(PART.crank, S.chrome).ring(by, 0, [[0.052, x + 0.0085], [0.04, x + 0.012], [0, x + 0.013]], lod ? 8 : 16); // the bright disc of the crank
      return;
    }
    const L = []; for (let i = 0; i <= n; i++) { const a = -0.5 + (Math.PI / 2 + 0.5) * i / n; L.push([by + r * Math.sin(a), -r * Math.cos(a), i]); } L.push([s.R + 0.062, s.rz - 0.06, n + 1]);
    g.set(F, s.id === 'cruiser' ? S.frame : S.fork);
    for (let i = 0; i < L.length - 1; i++) { // a band along the outside and its top edge
      const [y0, z0] = L[i], [y1, z1] = L[i + 1], w = 0.036, d0 = i <= n ? unit([0, y0 - by, z0]) : [0, 1, 0], d1 = i + 1 <= n ? unit([0, y1 - by, z1]) : [0, 1, 0];
      g.face(P(x, y0, z0), P(x, y1, z1), sub(P(x, y1, z1), mul(d1, w)), sub(P(x, y0, z0), mul(d0, w)), true);
      if (lod < 2) g.face(P(x, y0, z0), P(x, y1, z1), P(x - 0.016, y1, z1), P(x - 0.016, y0, z0), true);
    }
  },
};
/** A U-lock from the seat tube round the leg of a rack beside the bike (on side x). */
function lockRack(g, s, lod, x) {
  if (lod > 2) return;
  const S = SLOT, c = seatLine(s, 0.585), n = [7, 5, 3][lod], z0 = c[2] - 0.03, z1 = c[2] + 0.105, a = x * -0.045, b = x * 0.14, y = c[1];
  g.set(PART.frame, S.lock).tube(smooth([P(a, y, z0), P(b * 0.75, y - 0.01, z0), P(b, y - 0.012, z0 + 0.03), P(b, y - 0.012, z1 - 0.03), P(b * 0.75, y - 0.01, z1), P(a, y, z1)], lod ? 1 : 3), 0.0078, n);
  g.rod(P(a, y, z0 - 0.025), P(a, y, z1 + 0.025), 0.0155, n, { caps: 1 });
  if (!lod) g.set(PART.frame, S.dark).rod(P(a, y, z1 + 0.025), P(a, y, z1 + 0.029), 0.012, n, { caps: 1 });
}

// ==== the kick scooter ================================================================================
function scooter(g, s, lod) {
  const S = SLOT, F = PART.frame, ST = PART.steer, N = [22, 14, 9, 7][lod], n = [10, 6, 4, 3][lod];
  for (const [z, part] of [[s.rz, PART.rearWheel], [s.fz, PART.frontWheel]]) {
    const w = s.tw, r = s.R;
    g.set(part, S.tire).ring(r, z, lod < 2 ? [[r - 0.03, -w], [r - 0.01, -w], [r, -w * 0.5], [r, w * 0.5], [r - 0.01, w], [r - 0.03, w]] : [[r - 0.03, -w], [r, -w], [r, w], [r - 0.03, w]], N);
    g.set(part, S.dark).ring(r, z, [[0, -w * 0.8], [r - 0.028, -w * 0.8], [r - 0.028, w * 0.8], [0, w * 0.8]], N, { sharp: true });
  }
  // deck with rounded ends and its grip mat, neck to the head tube
  const deck = [[0.27, 0.05, 0.09, 0.128], [0.24, 0.075, 0.082, 0.13], [-0.2, 0.08, 0.082, 0.13], [-0.27, 0.045, 0.1, 0.132]].map(([z, w, a, b]) => [P(-w, a, z), P(w, a, z), P(w, b, z), P(-w, b, z)]);
  g.set(F, S.frame).skin(deck);
  g.set(F, S.black).box(P(0, 0.1315, 0.02), [0.135, 0.004, 0.43]);
  g.set(F, S.frame).tube([P(0, 0.115, -0.24), P(0, 0.16, -0.34), s.at(0.25)], [0.034, 0.028, 0.024], n);
  g.rod(s.at(0.19), s.at(0.32), 0.026, n, { caps: 1 });
  if (lod < 3) for (const x of [-1, 1]) { g.set(F, S.frame).box(P(x * 0.036, 0.108, 0.31), [0.01, 0.036, 0.13]); g.set(ST, S.dark).box(P(x * 0.036, s.R + 0.03, s.fz + 0.01), [0.01, 0.1, 0.036], -0.25); }
  if (lod < 3) g.set(ST, S.dark).box(add(s.at(0.2), P(0, 0.012, -0.004)), [0.082, 0.024, 0.05]);
  // rear guard with its lamp, lamp and display on the stem
  g.set(F, S.black).ring(s.R, s.rz, [[s.R + 0.012, -0.034], [s.R + 0.014, 0.034]], [10, 6, 4, 3][lod], { a0: 0.7, arc: 1.9 });
  g.set(F, S.black).ring(s.R, s.rz, [[s.R + 0.011, 0.034], [s.R + 0.01, -0.034]], [10, 6, 4, 3][lod], { a0: 0.7, arc: 1.9 });
  g.set(F, S.red).box(P(0, s.R + 0.085, s.rz + 0.1), [0.04, 0.022, 0.012], 0.7);
  const h = s.at(1.04);
  if (lod < 3) { g.set(ST, S.black).box(add(h, P(0, 0, -0.028)), [0.036, 0.034, 0.03]); g.set(ST, S.lampFront).box(add(h, P(0, 0, -0.044)), [0.026, 0.024, 0.004]); }
  if (lod < 2) { g.set(ST, S.battery).box(add(s.at(1.105), P(0, 0.012, -0.004)), [0.05, 0.018, 0.07], -0.3); g.set(ST, S.dark).box(add(s.at(0.36), P(0, 0, 0.022)), [0.03, 0.06, 0.018], -0.2); }
  if (!lod) g.set(ST, S.cable).tube(smooth([add(s.at(1.09, 0.04), P(0.08, 0, 0)), add(s.at(1.0, 0.06), P(0.05, 0, 0)), add(s.at(0.86, 0.026), P(0.01, 0, 0)), add(s.at(0.42, 0.024), P(0.006, 0, 0))], 4), 0.0028, 3);
  bars(g, { ...s, brake: lod < 2 ? 'v' : 'none', gears: 'single' }, lod);
  if (lod < 3) g.set(F, S.dark).rod(P(-0.07, 0.085, 0.02), P(-0.15, 0.012, 0.05), 0.0075, lod ? 4 : 6, { caps: 1 });
}

/** The dark line where a tyre meets the ground (the sun's shadow map is too coarse for it). */
function patch(g, s, z) {
  const w = s.tw * 0.8, l = Math.sqrt(s.R * 0.028), up = [0, 1, 0], q = [[0, -l], [w, -l * 0.6], [w, l * 0.6], [0, l], [-w, l * 0.6], [-w, -l * 0.6]];
  g.set(PART.frame, SLOT.black, 90);
  const id = q.map(([x, d]) => g.v(P(x, 0.006, z + d), up));
  for (let k = 1; k < 5; k++) g.tri(id[0], id[k], id[k + 1]);
}

/** What a kind can wear besides the bike (the share bike and the scooter have theirs built in). */
const SHARED = ['basket', 'fenders', 'sidePanels', 'lamps', 'guard'], NOT_SHARED = ['rack', 'panniers', 'crate', 'box', 'bottle', 'lockFrame'];
const FIXED = { share: SHARED, shareElectric: SHARED, delivery: ['fenders'] };
const NONE = { scooter: ITEMS.slice(2), share: NOT_SHARED, shareElectric: NOT_SHARED, bmx: ['rack', 'panniers', 'crate', 'box', 'bottle', 'basket', 'guard', 'fenders'], electric: ['guard', 'box'], folding: ['bottle', 'crate', 'box', 'guard'], mountain: ['fenders', 'guard', 'box'], road: ['basket', 'guard', 'box', 'crate'] };

let _built = null;
/**
 * All kinds at all levels: { geometry, ranges } with ranges[(kind * BIKE_LODS + lod) * ITEMS.length * 2 + item * 2]
 * = first index, + 1 = index count (0: this kind has no such thing at this level). body, front and seat follow each other.
 */
export const bikeModels = () => _built ?? atOnce(bikeSteps());
/** The same ahead of its first use, for inSteps() (src/baked.js). */
export function* bikeSteps() {
  if (_built) return _built;
  const g = new Mesh(), I = ITEMS.length, ranges = new Int32Array(KIND_SPECS.length * BIKE_LODS * I * 2);
  for (const [k, s] of KIND_SPECS.entries()) {
    for (let lod = 0; lod < BIKE_LODS; lod++) {
      const base = (k * BIKE_LODS + lod) * I * 2;
      for (let it = 0; it < I; it++) {
        const name = ITEMS[it], start = g.i.length;
        if (name === 'body') {
          if (s.id === 'scooter') scooter(g, s, lod);
          else {
            frame(g, s, lod); fork(g, s, lod); wheel(g, s, s.rz, PART.rearWheel, lod, false); bars(g, s, lod); brakes(g, s, lod); drive(g, s, lod); cables(g, s, lod);
            for (const f of FIXED[s.id] ?? []) ITEM_BUILD[f](g, s, lod);
            if (lod < 2) patch(g, s, s.rz);
            if (s.share && lod < 3) g.set(PART.steer, SLOT.black).box(add(s.at(0.71), P(0, 0, -0.1)), [0.07, 0.045, 0.13]); // the plate the dock grips
          }
        } else if (s.id === 'scooter') { /* one piece */ } else if (name === 'front') { wheel(g, s, s.fz, PART.frontWheel, lod, true); if (lod < 2) patch(g, s, s.fz); }
        else if (name === 'seat') saddle(g, s, lod);
        else if (!(FIXED[s.id] ?? []).includes(name) && !(NONE[s.id] ?? []).includes(name)) ITEM_BUILD[name](g, s, lod);
        ranges[base + it * 2] = start; ranges[base + it * 2 + 1] = g.i.length - start;
        yield;
      }
    }
  }
  const nv = g.p.length / 3, geometry = new THREE.BufferGeometry(), nor = new Int8Array(nv * 4);
  for (let i = 0; i < nv; i++) for (let j = 0; j < 3; j++) nor[i * 4 + j] = Math.round(g.n[i * 3 + j] * 127);
  geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(g.p), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  geometry.setAttribute('aBike', new THREE.BufferAttribute(new Uint8Array(g.b), 4));
  geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(g.i), 1));
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  geometry.name = 'bicycles';
  _built = { geometry, ranges };
  return _built;
}
/** Triangles of a kind at a level: the bike alone. */
export function bikeTriangles(kind, lod) {
  const { ranges } = bikeModels(), b = (kind * BIKE_LODS + lod) * ITEMS.length * 2;
  return (ranges[b + 1] + ranges[b + 3] + ranges[b + 5]) / 3;
}
