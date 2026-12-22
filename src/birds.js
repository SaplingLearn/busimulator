// City animals: pigeons on the sidewalks and plazas, Canada geese on the river bank, herring gulls
// over the water, house sparrows by seats and trees, grey squirrels on the lawns.
//
// createBirds(ctx, { places, sites }) -> { update(dt, ctx), stats() }
//   places  src/people-places.js places (benches, racks, waiting spots are kept clear)
//   sites   other sites than SITES below (tests)
//
// Drawing: ONE BatchedMesh (one multi-draw call), no shadow pass. Each animal drawn this frame gets
// a slot: a geometry (species and one of four levels of detail) and TEXELS texels of pose in a small
// float texture. The vertex shader is the rig: body, a neck that is a Bezier curve to wherever the
// head is, wings that turn from folded to open and beat at the shoulder and the wrist, two-joint legs
// with planted feet, a tail that fans. The fragment shader paints the plumage from the place on the
// resting body, so the patterns are as sharp up close as the screen. The last two triangles of
// every animal are its shadow on the ground, worked out from the sun and two ellipsoids; it takes
// away only light that is really there, so it is right in the shade of a house and at night.
//
// Behaviour: every site (a flock and its patch of ground) has a grid of the cells an animal may stand
// on, made at load from ground.json and the collision world. Only sites near ctx.focus run.
// Time is ctx.clock.seconds, so ?t= holds everything still; ?seed= varies who stands where.
// No allocation in update().
//
// Sizes are the usual field guide ones: pigeon 0.33 m, Canada goose 0.9 m, herring gull 0.6 m with a
// wing span of 1.4 m, house sparrow 0.15 m, grey squirrel 0.25 m and as much tail.
// Local axes: x right, y up, f forward (world forward is (-sin h, -cos h), as everywhere here).

import * as THREE from 'three';
import { KIND } from './obstacles.js';

// ---- Tunables ------------------------------------------------------------------------------
const PIGEON = 0, GOOSE = 1, GULL = 2, SPARROW = 3, SQUIRREL = 4;
export const BIRDS = {
  maxTris: 5800,                    // in any view; the detail distances shrink until it fits
  slots: 96,                        // animals drawn at once
  far: [80, 90, 80, 45, 70],        // m: nothing beyond, per species
  gullFar: 200,                     // m: gulls in the air
  lod: [1.3, 4.2, 12],              // m for a pigeon: detail levels 0 | 1 | 2 | 3
  lodSize: [1, 2.3, 1.7, 0.55, 1.1],
  active: 100,                      // m from the focus: sites that run
  night: [0.35, 0.85],              // clock.night: animals leave one by one between these
  nightShare: [0.4, 0.55, 0, 0.3, 0], // share that stays all night, asleep
};

// Where they live: [species, world x, z, how many, radius m, extra]. Chosen with the grid below over
// the real ground (tools are not kept); a site whose ground is not there any more is left out.
export const SITES = [];

// ---- geometry --------------------------------------------------------------------------------
const D2R = Math.PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const PART = { body: 0, neck: 1, head: 2, wing: 3, tail: 4, leg: 5, foot: 6, blob: 7, brush: 8 };
const MAT = { plume: 0, bill: 1, eye: 2, skin: 3, wing: 4, tail: 5, blob: 6, brush: 7 };

// Stations of a loft: [f, y, tilt of the ring's axis in degrees, half width, half height up, half
// height down, coarsest detail level that keeps it]. body: rear to shoulder; then the neck from
// `base` to `top` along a Bezier curve ([f, y, tilt, radius]); then the head, rigid.
const SPECIES = [
  { // rock pigeon
    body: [[-0.122, 0.106, 0, 0.012, 0.009, 0.010, 3], [-0.100, 0.107, 3, 0.024, 0.017, 0.021, 0], [-0.072, 0.108, 6, 0.036, 0.028, 0.034, 2], [-0.035, 0.112, 9, 0.0465, 0.039, 0.045, 1], [0.005, 0.119, 14, 0.050, 0.044, 0.050, 3], [0.040, 0.131, 26, 0.046, 0.043, 0.049, 1]],
    base: [0.066, 0.150, 48, 0.0375], neck: [[0.35, 0.0290, 1], [0.7, 0.0215, 0]], top: [0.083, 0.196, 66, 0.0180],
    head: [[0.0885, 0.2065, 44, 0.0168, 0.0185, 0.0150, 2], [0.0965, 0.2115, 18, 0.0162, 0.0165, 0.0150, 0], [0.1040, 0.2115, 4, 0.0132, 0.0128, 0.0130, 1], [0.1105, 0.2085, -4, 0.0085, 0.0082, 0.0085, 0], [0.1140, 0.2070, -6, 0.0050, 0.0052, 0.0046, 1], [0.1220, 0.2058, -6, 0.0034, 0.0030, 0.0032, 0], [0.1300, 0.2030, -25, 0.0008, 0.0010, 0.0010, 3]],
    bill: 0.1125, eye: [0.0995, 0.2125, 0.0036, 0.0148],
    hips: [0.004, 0.090, 0.022, 0.004, 0.090, 0.022], legBend: 0.012, foot: 0.010, legR: [0.013, 0.0038], toe: [0.030, 0.0042, 0.016], web: 0,
    wing: { fs: 0.052, fe: -0.150, off: 0.0045, top: [58, 84], bot: [-4, 14, 40], root: [0.030, 0.148], span: 0.325, wrist: 0.15, le: [0.050, 0.075, 0.030, -0.055], chord: [0.115, 0.115, 0.085, 0.012] },
    tail: { f: -0.095, y: 0.112, len: 0.100, w0: 0.020, w1: [0.026, 0.072], drop: 0.016 },
  },
  { // Canada goose
    body: [[-0.345, 0.350, 0, 0.030, 0.020, 0.028, 3], [-0.285, 0.350, 2, 0.070, 0.048, 0.064, 1], [-0.195, 0.350, 4, 0.106, 0.082, 0.098, 2], [-0.080, 0.354, 6, 0.126, 0.104, 0.122, 1], [0.040, 0.366, 10, 0.124, 0.108, 0.124, 3], [0.135, 0.390, 24, 0.103, 0.094, 0.112, 1]],
    base: [0.195, 0.440, 58, 0.072], neck: [[0.2, 0.056, 1], [0.4, 0.043, 2], [0.6, 0.036, 0], [0.8, 0.032, 1]], top: [0.255, 0.735, 88, 0.0300],
    head: [[0.264, 0.762, 52, 0.0300, 0.0320, 0.0270, 2], [0.286, 0.776, 20, 0.0295, 0.0280, 0.0280, 0], [0.311, 0.773, 0, 0.0245, 0.0235, 0.0235, 1], [0.330, 0.765, -8, 0.0170, 0.0170, 0.0160, 0], [0.350, 0.760, -8, 0.0125, 0.0110, 0.0110, 1], [0.372, 0.755, -8, 0.0110, 0.0065, 0.0075, 0], [0.386, 0.751, -14, 0.0030, 0.0025, 0.0030, 3]],
    bill: 0.336, eye: [0.300, 0.780, 0.0055, 0.0262],
    hips: [0.005, 0.250, 0.060, 0.005, 0.250, 0.060], legBend: 0.030, foot: 0.020, legR: [0.034, 0.0085], toe: [0.090, 0.010, 0.045], web: 1,
    wing: { fs: 0.130, fe: -0.400, off: 0.012, top: [60, 86], bot: [-2, 12, 42], root: [0.075, 0.450], span: 0.80, wrist: 0.38, le: [0.130, 0.190, 0.100, -0.110], chord: [0.28, 0.27, 0.21, 0.06] },
    tail: { f: -0.290, y: 0.362, len: 0.170, w0: 0.060, w1: [0.055, 0.130], drop: 0.03 },
  },
  { // herring gull
    body: [[-0.215, 0.208, 0, 0.018, 0.013, 0.016, 3], [-0.170, 0.207, 2, 0.040, 0.028, 0.036, 1], [-0.105, 0.206, 4, 0.060, 0.048, 0.056, 2], [-0.040, 0.208, 6, 0.069, 0.058, 0.066, 1], [0.025, 0.217, 13, 0.067, 0.059, 0.067, 3], [0.075, 0.232, 26, 0.057, 0.053, 0.062, 1]],
    base: [0.108, 0.258, 46, 0.0465], neck: [[0.4, 0.0375, 1], [0.75, 0.0325, 0]], top: [0.140, 0.318, 66, 0.0300],
    head: [[0.150, 0.334, 44, 0.0290, 0.0300, 0.0265, 2], [0.167, 0.342, 16, 0.0280, 0.0255, 0.0265, 0], [0.185, 0.340, 2, 0.0230, 0.0200, 0.0220, 1], [0.200, 0.334, -4, 0.0150, 0.0130, 0.0150, 0], [0.210, 0.331, -4, 0.0080, 0.0095, 0.0085, 1], [0.236, 0.328, -4, 0.0062, 0.0078, 0.0088, 0], [0.252, 0.325, -14, 0.0045, 0.0055, 0.0065, 1], [0.262, 0.317, -40, 0.0010, 0.0015, 0.0015, 3]],
    bill: 0.206, eye: [0.178, 0.345, 0.0044, 0.0245],
    hips: [0.000, 0.150, 0.033, 0.000, 0.150, 0.033], legBend: 0.018, foot: 0.014, legR: [0.018, 0.0052], toe: [0.050, 0.006, 0.026], web: 1,
    wing: { fs: 0.075, fe: -0.330, off: 0.006, top: [58, 86], bot: [0, 16, 44], root: [0.040, 0.255], span: 0.70, wrist: 0.30, le: [0.070, 0.130, 0.060, -0.090], chord: [0.165, 0.160, 0.115, 0.010] },
    tail: { f: -0.180, y: 0.213, len: 0.130, w0: 0.034, w1: [0.032, 0.100], drop: 0.018 },
  },
  { // house sparrow
    body: [[-0.0470, 0.0500, 4, 0.0060, 0.0045, 0.0055, 3], [-0.0360, 0.0510, 8, 0.0135, 0.0100, 0.0125, 0], [-0.0180, 0.0540, 14, 0.0215, 0.0185, 0.0215, 2], [0.0000, 0.0595, 22, 0.0245, 0.0220, 0.0245, 3]],
    base: [0.0155, 0.0690, 44, 0.0215], neck: [[0.5, 0.0183, 0]], top: [0.0255, 0.0815, 58, 0.0163],
    head: [[0.0295, 0.0875, 38, 0.0158, 0.0155, 0.0142, 2], [0.0365, 0.0905, 12, 0.0147, 0.0132, 0.0137, 0], [0.0430, 0.0895, 0, 0.0110, 0.0098, 0.0105, 1], [0.0470, 0.0880, -4, 0.0066, 0.0062, 0.0064, 0], [0.0545, 0.0862, -6, 0.0034, 0.0030, 0.0034, 1], [0.0600, 0.0845, -10, 0.0004, 0.0005, 0.0005, 3]],
    bill: 0.0475, eye: [0.0400, 0.0915, 0.0023, 0.0122],
    hips: [-0.002, 0.040, 0.010, -0.002, 0.040, 0.010], legBend: 0.009, foot: 0.004, legR: [0.0065, 0.0013], toe: [0.013, 0.0015, 0.006], web: 0,
    wing: { fs: 0.013, fe: -0.066, off: 0.0022, top: [52, 82], bot: [2, 18, 42], root: [0.014, 0.074], span: 0.112, wrist: 0.045, le: [0.014, 0.022, 0.012, -0.012], chord: [0.050, 0.050, 0.042, 0.012] },
    tail: { f: -0.040, y: 0.0530, len: 0.058, w0: 0.0075, w1: [0.0085, 0.024], drop: 0.003 },
  },
  { // grey squirrel
    body: [[-0.128, 0.052, 25, 0.010, 0.010, 0.010, 3], [-0.112, 0.060, 20, 0.029, 0.026, 0.028, 1], [-0.080, 0.068, 10, 0.041, 0.041, 0.040, 2], [-0.038, 0.069, 0, 0.038, 0.040, 0.037, 1], [0.008, 0.065, 2, 0.030, 0.031, 0.032, 3]],
    base: [0.042, 0.068, 16, 0.0265], neck: [[0.5, 0.0232, 0]], top: [0.066, 0.078, 26, 0.0215],
    head: [[0.076, 0.083, 16, 0.0215, 0.0215, 0.0200, 2], [0.091, 0.085, -4, 0.0205, 0.0190, 0.0180, 0], [0.106, 0.080, -14, 0.0150, 0.0135, 0.0130, 1], [0.119, 0.075, -16, 0.0092, 0.0082, 0.0080, 0], [0.127, 0.072, -20, 0.0020, 0.0020, 0.0020, 3]],
    bill: 0.1225, eye: [0.0960, 0.0880, 0.0044, 0.0178], ears: [0.080, 0.100, 0.013],
    hips: [-0.074, 0.056, 0.030, 0.022, 0.054, 0.022], legBend: 0.016, foot: -0.074, legR: [0.024, 0.0065], toe: [0.036, 0.006, 0.010], web: 0, four: 0.026,
    brush: [[-0.120, 0.058, 0.010], [-0.150, 0.064, 0.022], [-0.176, 0.096, 0.034], [-0.176, 0.140, 0.040], [-0.156, 0.180, 0.041], [-0.152, 0.216, 0.036], [-0.172, 0.240, 0.022], [-0.190, 0.248, 0.004]],
  },
];

/** The neck's centre line: Bezier from the base to the top; the same as neckAt() in the shader. */
function neckRest(sp, w, out) {
  const [f0, y0, a0] = sp.base, [f3, y3, a3] = sp.top, L = Math.hypot(f3 - f0, y3 - y0) * 0.36;
  const f1 = f0 + Math.cos(a0 * D2R) * L, y1 = y0 + Math.sin(a0 * D2R) * L, f2 = f3 - Math.cos(a3 * D2R) * L, y2 = y3 - Math.sin(a3 * D2R) * L;
  const u = 1 - w, b0 = u * u * u, b1 = 3 * u * u * w, b2 = 3 * u * w * w, b3 = w * w * w;
  const df = u * u * (f1 - f0) + 2 * u * w * (f2 - f1) + w * w * (f3 - f2), dy = u * u * (y1 - y0) + 2 * u * w * (y2 - y1) + w * w * (y3 - y2);
  const l = Math.hypot(df, dy);
  out.f = b0 * f0 + b1 * f1 + b2 * f2 + b3 * f3; out.y = b0 * y0 + b1 * y1 + b2 * y2 + b3 * y3; out.cf = df / l; out.cy = dy / l;
  return out;
}
/** Values between stations: monotone cubic on every channel. s is a fractional station number. */
function between(st, s) {
  const n = st.length - 1, i = Math.min(n - 1, Math.floor(s)), t = s - i;
  if (t < 1e-6) return st[i];
  return st[i].map((v, k) => {
    const d = st[i + 1][k] - v;
    const slope = (j) => {
      if (j <= 0 || j >= n) return j <= 0 ? st[1][k] - st[0][k] : st[n][k] - st[n - 1][k];
      const a = st[j][k] - st[j - 1][k], b = st[j + 1][k] - st[j][k];
      return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
    };
    const m0 = slope(i), m1 = slope(i + 1), t2 = t * t, t3 = t2 * t;
    return v + (3 * t2 - 2 * t3) * d + (t3 - 2 * t2 + t) * m0 + (t3 - t2) * m1;
  });
}

/** One species at one detail level: vertices with everything the shader's rig needs. */
function buildAnimal(si, lod) {
  const sp = SPECIES[si];
  const P = [], N = [], A = [], B = [], I = [], tris = [];
  // position, normal: resting place (wings: folded); a: open position or resting place; b: open normal
  // (neck: resting normal); info: part + 16 * material, side, u, v
  const vert = (p, n, a, b, part, mat, side = 0, u = 0, v = 0) => {
    P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); A.push(a[0], a[1], a[2]); B.push(b[0], b[1], b[2]); I.push(part + mat * 16, side, u, v);
    return P.length / 3 - 1;
  };
  const Z3 = [0, 0, 0];
  const surfaceNormals = (pos, faces) => { // area weighted, y and f as in the local frame
    const n = pos.map(() => [0, 0, 0]);
    for (const [a, b, c] of faces) {
      const p = pos[a], q = pos[b], r = pos[c];
      const ux = q[0] - p[0], uy = q[1] - p[1], uf = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vf = r[2] - p[2];
      const c3 = [uy * vf - uf * vy, uf * vx - ux * vf, ux * vy - uy * vx];
      for (const k of [a, b, c]) for (let i = 0; i < 3; i++) n[k][i] += c3[i];
    }
    for (const v of n) { const l = Math.hypot(...v) || 1; v[0] /= l; v[1] /= l; v[2] /= l; }
    return n;
  };
  /** rings: [{ c:[f,y], a (rad), rx, rt, rb, ...}] -> positions, faces wound so that they face out (x, y, -f). */
  const loft = (rings, sides) => {
    const pos = [], faces = [];
    rings.forEach((r) => {
      for (let k = 0; k < sides; k++) {
        const th = (k / sides) * 2 * Math.PI + Math.PI / 2, s = Math.sin(th), o = s * (s > 0 ? r.rt : r.rb);
        pos.push([Math.cos(th) * r.rx, r.y + o * Math.cos(r.a), r.f - o * Math.sin(r.a)]);
      }
    });
    for (let i = 0; i + 1 < rings.length; i++) for (let k = 0; k < sides; k++) {
      const a = i * sides + k, b = i * sides + (k + 1) % sides, c = a + sides, d = b + sides;
      faces.push([a, b, d], [a, d, c]);
    }
    return { pos, faces };
  };

  // ---- body, neck and head in one skin ----
  const sides = [14, 9, 6, 4][lod];
  const st = [];
  const o = {};
  for (const b of sp.body) st.push([...b.slice(0, 6), 0, b[6]]);
  st.push([sp.base[0], sp.base[1], sp.base[2], sp.base[3], sp.base[3], sp.base[3] * 1.06, 0.0001, 1]);
  for (const [w, r, l] of sp.neck) { neckRest(sp, w, o); st.push([o.f, o.y, Math.atan2(o.cy, o.cf) / D2R, r, r, r * 1.04, w, l]); }
  st.push([sp.top[0], sp.top[1], sp.top[2], sp.top[3], sp.top[3], sp.top[3], 1, 2]);
  for (const h of sp.head) st.push([...h.slice(0, 6), 2, h[6]]);
  const rings = [];
  const steps = [];
  if (lod === 0) { for (let i = 0; i < st.length - 1; i++) { steps.push(i); if (i < sp.body.length || i > sp.body.length + 1) steps.push(i + 0.5); } steps.push(st.length - 1); }
  else st.forEach((s, i) => { if (s[7] >= lod) steps.push(i); });
  for (const s of steps) {
    const v = between(st, s), i = Math.floor(s), w = s === i ? st[i][6] : (st[i][6] + st[Math.min(st.length - 1, i + 1)][6]) / 2;
    const r = { f: v[0], y: v[1], a: v[2] * D2R, rx: v[3], rt: v[4], rb: v[5], w };
    if (w > 0 && w < 1) { neckRest(sp, w, o); r.f = o.f; r.y = o.y; r.a = Math.atan2(o.cy, o.cf); }
    rings.push(r);
  }
  {
    const { pos, faces } = loft(rings, sides), n = surfaceNormals(pos, faces), base = P.length / 3;
    pos.forEach((p, i) => {
      const r = rings[Math.floor(i / sides)], nn = n[i];
      if (r.w > 0 && r.w < 1) {
        const c = Math.cos(r.a), s = Math.sin(r.a), df = p[2] - r.f, dy = p[1] - r.y;
        vert([p[0], -df * s + dy * c, r.w], [nn[0], -nn[2] * s + nn[1] * c, nn[2] * c + nn[1] * s], p, nn, PART.neck, MAT.plume, 0, r.w);
      } else vert(p, nn, p, Z3, r.w >= 1 ? PART.head : PART.body, r.w >= 1 && r.f > sp.bill - 1e-4 && si !== SQUIRREL ? MAT.bill : MAT.plume, 0, r.w >= 1 ? 1 : 0);
    });
    for (const f of faces) tris.push(f.map((k) => k + base));
  }

  // ---- eyes ----
  if (lod === 0) {
    const [ef, ey, er, ex] = sp.eye;
    for (const side of [-1, 1]) {
      const M = 8, base = P.length / 3;
      const at = (q, t) => { const c = Math.cos(q), s = Math.sin(q); const n = [side * c, s * Math.sin(t), s * Math.cos(t)]; const p = [side * ex + n[0] * er * 0.62, ey + n[1] * er, ef + n[2] * er]; return [p, n]; };
      const [p0, n0] = at(0, 0); vert(p0, n0, p0, Z3, PART.head, MAT.eye, side, 0, 0);
      for (const q of [0.75, 1.45]) for (let k = 0; k < M; k++) { const [p, n] = at(q, (k / M) * 2 * Math.PI); vert(p, n, p, Z3, PART.head, MAT.eye, side, Math.sin(q), n[1]); }
      for (let k = 0; k < M; k++) { const a = base + 1 + k, b = base + 1 + (k + 1) % M; tris.push(side > 0 ? [base, b, a] : [base, a, b], side > 0 ? [a, b, b + M] : [a, b + M, b], side > 0 ? [a, b + M, a + M] : [a, a + M, b + M]); }
    }
  }
  if (sp.ears && lod < 3) for (const side of [-1, 1]) {
    const [ef, ey, er] = sp.ears, x = side * 0.0145;
    const pts = [[x - er * 0.5, ey - er * 0.45, ef + er * 0.1], [x + er * 0.5, ey - er * 0.45, ef + er * 0.1], [x + side * er * 0.25, ey + er * 0.95, ef - er * 0.2], [x, ey - er * 0.2, ef - er * 0.55]];
    const base = P.length / 3, nn = [[-0.7, 0.1, 0.7], [0.7, 0.1, 0.7], [0, 1, 0], [0, 0.3, -1]];
    pts.forEach((p, i) => vert(p, nn[i], p, Z3, PART.head, MAT.plume, side, 1.5));
    tris.push([base, base + 1, base + 2], [base + 1, base + 3, base + 2], [base + 3, base, base + 2]);
  }

  // ---- wings: one sheet, folded along the body or open ----
  const bodySt = [...sp.body, [...sp.base.slice(0, 3), sp.base[3], sp.base[3], sp.base[3]]];
  const bodyAt = (f) => {
    const n = bodySt.length - 1;
    if (f <= bodySt[0][0]) { const b = bodySt[0]; return { y: b[1], rx: b[3], rt: b[4], rb: b[5] }; }
    let i = 0; while (i < n - 1 && bodySt[i + 1][0] < f) i++;
    const v = between(bodySt, i + clamp((f - bodySt[i][0]) / (bodySt[i + 1][0] - bodySt[i][0]), 0, 0.9999));
    return { y: v[1], rx: v[3], rt: v[4], rb: v[5] };
  };
  if (sp.wing) {
    const W = sp.wing, ns = [11, 6, 4, 2][lod], nt = [5, 3, 2, 1][lod];
    const curve = (a, t) => { const x = t * (a.length - 1), i = Math.min(a.length - 2, Math.floor(x)); const st4 = a.map((v) => [v]); return between(st4, i + (x - i))[0]; };
    for (const side of [-1, 1]) {
      const fold = [], open = [], uv = [];
      for (let i = 0; i <= ns; i++) for (let j = 0; j <= nt; j++) {
        const s = i / ns, t = j / nt; // s along the wing to its tip, t from the back's ridge to the lower edge
        const f = lerp(W.fs, W.fe, s), b = bodyAt(Math.max(f, bodySt[0][0] + 0.002)), past = clamp((bodySt[0][0] + 0.25 * -bodySt[0][0] - f) / (0.6 * -bodySt[0][0]), 0, 1);
        const edge = smooth(0, 0.16, s), off = W.off * (edge * (0.7 + 0.5 * Math.sin(Math.PI * clamp(t * 1.05, 0, 1))) - (1 - edge) * 0.9);
        const th = lerp(lerp(W.top[0], W.top[1], s), s < 0.5 ? lerp(W.bot[0], W.bot[1], s * 2) : lerp(W.bot[1], W.bot[2], s * 2 - 1), t) * D2R;
        const rx = Math.max(b.rx, W.off * 3.4 * (1 - 0.55 * s)) + off, rt = Math.max(b.rt, W.off * 2.4) + off, rb = b.rb + off;
        fold.push([side * Math.cos(th) * rx, b.y + Math.sin(th) * (th > 0 ? rt : rb) + past * W.off * 0.6, f]);
        const lead = curve(W.le, s), ch = curve(W.chord, s), x = s * W.span;
        open.push([side * (W.root[0] + x), W.root[1] + ch * 0.16 * Math.sin(Math.PI * (0.25 + 0.75 * t)) + 0.05 * W.span * Math.sin(Math.PI * s), lead - ch * (1 - t)]);
        uv.push([s, t]);
      }
      const faces = [], m = nt + 1;
      for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
        const a = i * m + j, b = a + 1, c = a + m, d = c + 1;
        // outer (upper) face to the front; the local frame here is (x, y, f), left handed
        if (side > 0) faces.push([a, b, d], [a, d, c]); else faces.push([a, d, b], [a, c, d]);
      }
      const nf = surfaceNormals(fold, faces), no = surfaceNormals(open, faces), base = P.length / 3;
      fold.forEach((p, i) => vert(p, nf[i], open[i], no[i], PART.wing, MAT.wing, side, uv[i][0], uv[i][1]));
      for (const f of faces) tris.push(f.map((k) => k + base));
    }
  }

  // ---- tail fan ----
  if (sp.tail) {
    const T = sp.tail, nu = lod < 2 ? 2 : 1, nv = [8, 4, 2, 1][lod], fold = [], open = [], uv = [], faces = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) {
      const u = i / nu, v = (j / nv) * 2 - 1, w = (k) => lerp(T.w0, T.w1[k], u);
      const round = 1 - 0.09 * v * v * u;
      fold.push([v * w(0), T.y - T.drop * u - 0.18 * v * v * w(0), T.f - T.len * u * round]);
      open.push([v * w(1), T.y - T.drop * 0.3 * u - 0.05 * v * v * w(1), T.f - T.len * u * (1 - 0.2 * v * v * u)]);
      uv.push([u, v]);
    }
    const m = nv + 1;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * m + j, b = a + 1, c = a + m, d = c + 1; faces.push([a, b, d], [a, d, c]); }
    const nf = surfaceNormals(fold, faces), no = surfaceNormals(open, faces), base = P.length / 3;
    fold.forEach((p, i) => vert(p, nf[i], open[i], no[i], PART.tail, MAT.tail, 0, uv[i][0], uv[i][1]));
    for (const f of faces) tris.push(f.map((k) => k + base));
  }

  // ---- squirrel's tail: a brush along a curve; a: the same stretched out behind ----
  if (sp.brush) {
    const s2 = [8, 6, 4, 3][lod], n = sp.brush.length, pick = lod === 0 ? n * 2 - 1 : lod === 1 ? n : lod === 2 ? 5 : 4;
    const line = (kind, q) => {
      const v = between(sp.brush, Math.min(n - 1 - 1e-6, q * (n - 1)));
      return kind ? [sp.brush[0][0] - q * 0.225, sp.brush[0][1] + 0.022 * Math.sin(q * 2.6), v[2] * 0.82] : v;
    };
    const mk = (kind) => {
      const r = [];
      for (let i = 0; i < pick; i++) {
        const q = i / (pick - 1), c = line(kind, q), a = line(kind, Math.max(0, q - 0.05)), b = line(kind, Math.min(1, q + 0.05));
        r.push({ f: c[0], y: c[1], a: Math.atan2(b[1] - a[1], b[0] - a[0]), rx: c[2] * 1.05, rt: c[2] * 0.72, rb: c[2] * 0.72 });
      }
      return loft(r, s2);
    };
    const c = mk(0), r = mk(1);
    const nc = surfaceNormals(c.pos, c.faces), nr = surfaceNormals(r.pos, c.faces), base = P.length / 3;
    c.pos.forEach((p, i) => vert(p, nc[i], r.pos[i], nr[i], PART.brush, MAT.brush, 0, Math.floor(i / s2) / (pick - 1), (i % s2) / s2));
    for (const f of c.faces) tris.push(f.map((k) => k + base));
  }

  // ---- legs: position = (across, along the ring, how far down the leg) ----
  if (lod < 3) for (const pair of sp.four ? [0, 1] : [0]) for (const side of [-1, 1]) {
    const M = [6, 4, 3][lod], thin = sp.legR[1], thick = sp.legR[0] * (pair ? 0.62 : 1);
    const rs = lod === 0 ? [[0, 1], [0.2, 0.86], [0.38, 0.42], [0.5, 0.0], [0.56, 0.0], [1, 0.0]] : lod === 1 ? [[0, 1], [0.32, 0.6], [0.5, 0], [1, 0]] : [[0, 0.8], [0.5, 0.1], [1, 0]];
    const base = P.length / 3;
    rs.forEach(([t, w]) => {
      for (let k = 0; k < M; k++) {
        const th = (k / M) * 2 * Math.PI, r = lerp(thin, thick, w), c = Math.cos(th), s = Math.sin(th);
        vert([c * r, s * r * 1.15, t], [c, s, 0], [c * r, 0, 0], [0, 0, 0], PART.leg, w > 0.3 || sp.four ? MAT.plume : MAT.skin, side * (pair ? 2 : 1), 3, t);
      }
    });
    for (let i = 0; i + 1 < rs.length; i++) for (let k = 0; k < M; k++) { const a = base + i * M + k, b = base + i * M + (k + 1) % M; tris.push([a, a + M, b + M], [a, b + M, b]); }
    // toes: ridged darts on the ground, with a web between them on water birds
    const [tl, tw, ts] = [sp.toe[0] * (pair ? 0.45 : 1), sp.toe[1], sp.toe[2]];
    const fan = sp.four ? [[0, 1]] : lod === 2 ? [[0, 1]] : [[-1, 0.86], [0, 1], [1, 0.86], [0, -0.45]];
    const toe = (dx, len) => {
      const L = Math.hypot(dx * ts, len * tl), tx = dx * ts, tf = len * tl, px = (tf / L) * tw, pf = (-tx / L) * tw, b2 = P.length / 3;
      const up = [0, 1, 0], S = side * (pair ? 2 : 1), back = sp.four ? -0.35 : 0;
      for (const [p, nn] of [[[0, tw * 1.5, back * tf], up], [[px, 0, pf + back * tf], [px / tw, 0.4, pf / tw]], [[-px, 0, -pf + back * tf], [-px / tw, 0.4, -pf / tw]], [[tx, tw * 0.2, tf * (1 + back)], up]]) vert(p, nn, [0, 0, 0], Z3, PART.foot, sp.four ? MAT.plume : MAT.skin, S, 3, 1);
      tris.push([b2, b2 + 3, b2 + 1], [b2, b2 + 2, b2 + 3]);
    };
    for (const [dx, len] of fan) toe(dx, len);
    if (sp.web && lod < 3) {
      const b2 = P.length / 3, S = side;
      for (const p of [[0, tw * 0.7, 0], [-ts * 0.95, tw * 0.25, tl * 0.8], [0, tw * 0.3, tl * 0.94], [ts * 0.95, tw * 0.25, tl * 0.8]]) vert(p, [0, 1, 0], [0, 0, 0], Z3, PART.foot, MAT.skin, S, 3, 1);
      tris.push([b2, b2 + 1, b2 + 2], [b2, b2 + 2, b2 + 3]);
    }
  }

  // ---- the shadow on the ground ----
  {
    const base = P.length / 3;
    for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) vert([u, 0, v], [0, 1, 0], Z3, Z3, PART.blob, MAT.blob, 0, u, v);
    tris.push([base, base + 1, base + 2], [base, base + 2, base + 3]);
  }

  // The shader turns (x, y, f) into the world; that frame is left handed, so a face that looks the
  // way its normals do here is written the other way round.
  const idx = [];
  for (const [a, b, c] of tris) {
    const part = I[a * 4] % 16;
    if (part === PART.blob) { idx.push(a, b, c); continue; }
    if (part === PART.leg) { idx.push(a, b, c); continue; }
    if (part === PART.foot) { idx.push(a, c, b); continue; }
    const v = (k, i) => (I[k * 4] % 16 === PART.neck ? A : P)[k * 3 + i];
    const u = [0, 1, 2].map((i) => v(b, i) - v(a, i)), w = [0, 1, 2].map((i) => v(c, i) - v(a, i));
    const cr = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    let d = 0;
    for (const k of [a, b, c]) { const n = I[k * 4] % 16 === PART.neck ? B : N; for (let i = 0; i < 3; i++) d += n[k * 3 + i] * cr[i]; }
    if (d > 0) idx.push(a, c, b); else idx.push(a, b, c);
  }
  const g = new THREE.BufferGeometry();
  const attr = (name, arr, n) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(arr), n));
  attr('position', P, 3); attr('normal', N, 3); attr('aOpen', A, 3); attr('aOpenN', B, 3); attr('aInfo', I, 4);
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  return g;
}

// ---- the material ------------------------------------------------------------------------------
const TEXELS = 6;
// texel 0: x, y (soles of the feet), z, heading          1: pitch, roll, scale, species + 8 * variant
//       2: head: f, y, pitch, yaw (in the body's frame)  3: wings open, shoulder, wrist, tail fan
//       4: feet: f, y of the left (hind) one, f, y of the right (fore) one, above the soles
//       5: height above the ground, legs tucked in (squirrel: climbing), random, neck angle at the head
const glf = (v) => { const s = String(Math.round(v * 1e5) / 1e5); return /[.e]/.test(s) ? s : `${s}.0`; };
const _col = new THREE.Color();
const hex = (h) => { _col.setHex(h); return `vec3(${glf(_col.r)}, ${glf(_col.g)}, ${glf(_col.b)})`; };
const table = (name, type, rows) => `const ${type} ${name}[${rows.length}] = ${type}[${rows.length}](${rows.map((r) => `${type}(${r.map(glf).join(', ')})`).join(', ')});`;

function rigTables() {
  const S = SPECIES, neckLen = (s) => Math.hypot(s.top[0] - s.base[0], s.top[1] - s.base[1]);
  return [
    table('NECK0', 'vec4', S.map((s) => [s.base[0], s.base[1], s.base[2] * D2R, neckLen(s)])),
    table('NECK1', 'vec4', S.map((s) => [s.top[0], s.top[1], s.top[2] * D2R, 0])),
    table('HIPS', 'vec4', S.map((s) => [s.hips[0], s.hips[1], s.hips[3], s.hips[4]])),
    table('LEGS', 'vec4', S.map((s) => [s.hips[2], s.hips[5], s.legBend, s.toe[0]])),
    table('WING', 'vec4', S.map((s) => (s.wing ? [s.wing.root[0], s.wing.root[1], s.wing.root[0] + s.wing.wrist, s.wing.span] : [0, 0, 1, 1]))),
    // body ellipsoid of the shadow: centre f, y, half length; half width / height
    table('SHB', 'vec4', S.map((s) => { const a = s.body[0], b = s.base; const m = s.body[s.body.length - 2]; return [(a[0] * 0.75 + b[0]) / 2, m[1], (b[0] - a[0]) * 0.56, m[3]]; })),
  ].join('\n');
}

const VERT_PARS = /* glsl */`
attribute vec3 aOpen;
attribute vec3 aOpenN;
attribute vec4 aInfo;
uniform highp sampler2D uPose;
uniform vec3 uSun;
varying vec3 vRest;
varying vec4 vTex;
flat varying vec4 vKind;   // part, material, species, variant
flat varying vec3 vRnd;    // random, height above ground, wet
flat varying vec3 vLight;  // the sun in the animal's own frame (blob)
flat varying vec4 vNeckS;  // head and neck base f, y (blob)
${'' /* tables follow */}
vec2 rot2(vec2 v, float a) { float c = cos(a), s = sin(a); return vec2(v.x * c - v.y * s, v.x * s + v.y * c); }
vec4 tx(int k, int id) { return texelFetch(uPose, ivec2(k, id), 0); }
`;

// Local working frame: vec3(x, y, f). Everything ends in `bP`, `bN` (world) for the chunks below.
const VERT_RIG = /* glsl */`
int bId = int(getIndirectIndex(gl_DrawID));
vec4 t0 = tx(0, bId), t1 = tx(1, bId), t2 = tx(2, bId), t3 = tx(3, bId), t4 = tx(4, bId), t5 = tx(5, bId);
int part = int(mod(aInfo.x + 0.5, 16.0)), sp = int(mod(t1.w + 0.5, 8.0));
vec3 p = position, n = normal;
vRest = part == 3 || part == 4 || part == 8 ? position : aOpen;
vTex = vec4(aInfo.yzw, t3.x);
vKind = vec4(float(part), floor(aInfo.x / 16.0 + 0.01), float(sp), floor(t1.w / 8.0 + 0.01));
vRnd = vec3(t5.z, t5.x, 0.0);
vLight = vec3(0.0); vNeckS = vec4(0.0);
vec2 hip = HIPS[sp].xy;
bool bodyPart = true;
float climb = sp == 4 ? t5.y : 0.0, tuck = sp == 4 ? 0.0 : t5.y;
if (part == 1) {                                 // neck: a Bezier curve from the shoulders to the head
  vec2 a = NECK0[sp].xy, d = t2.xy, r0 = NECK1[sp].xy;
  float Lr = NECK0[sp].w, L = max(length(d - a), 0.3 * Lr), k = 0.36 * max(L, 0.75 * Lr);
  vec2 d0 = vec2(cos(NECK0[sp].z), sin(NECK0[sp].z));
  d0 = normalize(d0 + 0.95 * ((d - a) / L - (r0 - a) / Lr));
  float a1 = NECK1[sp].z + t5.w;
  vec2 d1 = vec2(cos(a1), sin(a1)), b = a + d0 * k, c = d - d1 * k;
  float w = position.z, u = 1.0 - w;
  vec2 ct = u * u * u * a + 3.0 * u * u * w * b + 3.0 * u * w * w * c + w * w * w * d;
  vec2 tg = normalize(u * u * (b - a) + 2.0 * u * w * (c - b) + w * w * (d - c)), nn = vec2(-tg.y, tg.x);
  p = vec3(position.x, 0.0, 0.0); p.zy = ct + nn * position.y;
  n = vec3(normal.x, 0.0, 0.0); n.zy = tg * normal.z + nn * normal.y;
  float y = t2.w * w * w * 0.6; vec2 q = vec2(p.x, p.z - ct.x); q = rot2(q, y); p.x = q.x; p.z = ct.x + q.y; n.xz = rot2(n.xz, y);
} else if (part == 2) {                          // head: rigid
  vec2 r0 = NECK1[sp].xy;
  vec3 q = vec3(position.x, rot2(vec2(position.z, position.y) - r0, t2.z)).xzy;
  n = vec3(normal.x, rot2(vec2(normal.z, normal.y), t2.z)).xzy;
  q.xz = rot2(q.xz, t2.w); n.xz = rot2(n.xz, t2.w);
  p = vec3(q.x, q.y + t2.y, q.z + t2.x);
} else if (part == 3) {                          // wing: unfold, then beat at the wrist and the shoulder
  float o = smoothstep(0.0, 1.0, t3.x), side = aInfo.y;
  p = mix(position, aOpen, o); n = normalize(mix(normal, aOpenN, o));
  vec4 W = WING[sp];
  float out1 = smoothstep(-0.25, 0.35, (abs(p.x) - W.z) / W.w), a2 = side * t3.z * out1 * o, a1 = side * t3.y * o;
  vec2 c = vec2(side * W.z, W.y);
  p.xy = c + rot2(p.xy - c, a2); n.xy = rot2(n.xy, a2);
  c = vec2(side * W.x, W.y);
  p.xy = c + rot2(p.xy - c, a1); n.xy = rot2(n.xy, a1);
} else if (part == 4) {
  p = mix(position, aOpen, t3.w); n = normalize(mix(normal, aOpenN, t3.w));
} else if (part == 8) {                          // squirrel's brush: curled up, or streaming behind
  p = mix(position, aOpen, t3.w); n = normalize(mix(normal, aOpenN, t3.w));
  p.x += aInfo.z * aInfo.z * t3.y; p.z += aInfo.z * aInfo.z * t3.z;
} else if (part == 5 || part == 6) {             // leg: hip on the body, sole where the gait put it
  bool fore = abs(aInfo.y) > 1.5;
  float side = sign(aInfo.y);
  vec2 h = fore ? HIPS[sp].zw : hip, ft = sp == 4 ? (fore ? t4.zw : t4.xy) : (side < 0.0 ? t4.xy : t4.zw);
  float hx = side * (fore ? LEGS[sp].y : LEGS[sp].x);
  h = hip + rot2(h - hip, t1.x);
  float toeUp = clamp((ft.y) * 9.0, 0.0, 0.9);
  vec2 tk = h + rot2(vec2(-LEGS[sp].w * 1.1 - 0.35 * hip.y, 0.12 * hip.y), t1.x);
  ft = mix(ft, tk, tuck);
  float bend = LEGS[sp].z * (1.0 + 2.2 * clamp(ft.y / hip.y, 0.0, 1.0)) * (1.0 - tuck) * (fore ? 0.8 : 1.0);
  vec2 mid = mix(h, ft, 0.52) + vec2(fore ? -bend : (sp == 4 ? bend : -bend), 0.0);
  float t = part == 6 ? 1.0 : position.z;
  vec2 a = t < 0.5 ? h : mid, b = t < 0.5 ? mid : ft, dd = normalize(b - a + vec2(0.0, -1e-5)), nn = vec2(-dd.y, dd.x);
  float spread = mix(1.0, 0.75, t);
  if (part == 5) {
    vec2 c = mix(a, b, t < 0.5 ? t * 2.0 : t * 2.0 - 1.0) + nn * position.y;
    p = vec3(hx * spread + position.x, c.y, c.x);
    n = vec3(normal.x, nn.y * normal.y, nn.x * normal.y);
  } else {
    float ang = -mix(toeUp, 2.5, tuck);
    vec2 c = ft + rot2(vec2(position.z, position.y), ang);
    n = vec3(normal.x, rot2(vec2(normal.z, normal.y), ang)).xzy;
    p = vec3(hx * spread + position.x * (1.0 - 0.6 * tuck), c.y, c.x);
  }
  bodyPart = false;
}
if (bodyPart && part != 7) {
  p.zy = hip + rot2(p.zy - hip, t1.x); n.zy = rot2(n.zy, t1.x);
}
if (part != 7) {
  vec2 c = vec2(0.0, hip.y);
  p.xy = c + rot2(p.xy - c, -t1.y); n.xy = rot2(n.xy, -t1.y);
  if (climb > 0.001) { p.zy = rot2(p.zy, climb); n.zy = rot2(n.zy, climb); }
}
float hs = sin(t0.w), hc = cos(t0.w);
vec3 bP, bN;
if (part == 7) {                                 // the shadow: a quad over the two ellipsoids' shadows
  vec3 l = vec3(uSun.x * hc - uSun.z * hs, max(uSun.y, 0.16), -uSun.x * hs - uSun.z * hc);
  vec2 hd = hip + rot2(t2.xy - hip, t1.x), nb = hip + rot2(NECK0[sp].xy - hip, t1.x);
  vec4 B = SHB[sp];
  float gy = t5.x / t1.z, reach = B.z * 1.25, top = max(hd.y, B.y + B.w) * 1.25;
  vec2 dir = normalize(-l.xz + vec2(0.0, 1e-4)), ac = vec2(-dir.y, dir.x);
  float k = length(l.xz) / l.y, from = max(gy * k - reach - 0.4 * B.z, gy > 0.05 ? -1e3 : -reach * 1.3), to = (gy + top) * k + reach;
  vec2 g = dir * mix(from, to, aInfo.w) + ac * aInfo.z * reach;
  vRest = vec3(g.x, -gy, g.y);
  vLight = l; vNeckS = vec4(hd, nb);
  vTex = vec4(0.0, t1.x, t1.z, 0.0);
  bP = vec3(t0.x, t0.y - t5.x + 0.012, t0.z) + t1.z * vec3(g.x * hc - g.y * hs, 0.0, -g.x * hs - g.y * hc);
  bN = vec3(0.0, 1.0, 0.0);
} else {
  p *= t1.z;
  bP = t0.xyz + vec3(p.x * hc - p.z * hs, p.y, -p.x * hs - p.z * hc);
  bN = vec3(n.x * hc - n.z * hs, n.y, -n.x * hs - n.z * hc);
}
vec3 objectNormal = bN;
`;

const PAINT = /* glsl */`
float h13(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h13(i), h13(i + vec3(1, 0, 0)), f.x), mix(h13(i + vec3(0, 1, 0)), h13(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h13(i + vec3(0, 0, 1)), h13(i + vec3(1, 0, 1)), f.x), mix(h13(i + vec3(0, 1, 1)), h13(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
// a soft step no sharper than the pixel
float edge(float at, float v, float soft) { float w = max(soft, fwidth(v) * 0.7); return smoothstep(at - w, at + w, v); }
float band(float a, float b, float v, float soft) { return edge(a, v, soft) * (1.0 - edge(b, v, soft)); }
/** Overlapping feathers: x how near the tip of its feather, y a number per feather, z fades with distance. */
vec3 feathers(vec2 uv, vec2 n) {
  vec2 q = uv * n; float row = floor(q.x); q.y += 0.5 * mod(row, 2.0);
  vec2 f = vec2(fract(q.x), fract(q.y) - 0.5);
  float tip = f.x + 1.3 * f.y * f.y;              // rounded ends
  if (tip > 1.0) { row += 1.0; tip -= 1.0; }
  float fade = 1.0 - smoothstep(0.25, 0.7, max(fwidth(q.x), fwidth(q.y)));
  return vec3(tip, h13(vec3(row, floor(q.y), 3.7)), fade);
}
vec3 paint(int part, int mat, int sp, float va, vec3 q, vec4 tex, bool front, vec3 N, vec3 V, float rnd, inout vec3 bend, inout float gloss) {
  // q: place on the resting body (x, y, f); tex: side, u, v, wings open
  float f = q.z, y = q.y, u = tex.y, v = tex.z, open = tex.w, c = 1.0 - v;
  float soft = vnoise(q * (sp == 3 ? 900.0 : sp == 1 ? 130.0 : 330.0));
  float nv = max(dot(N, V), 0.0);
  vec3 col = vec3(0.5);
  if (sp == 0) {
    // ---- pigeon: 0 blue-grey with bars, 1 chequered, 2 dark, 3 white or pied, 4 red-brown ----
    vec3 pale = ${hex(0xa9b1bb)}, grey = ${hex(0x7d8692)}, dark = ${hex(0x565d69)}, bar = ${hex(0x26282d)}, prim = ${hex(0x4b4d54)};
    if (va == 2.0) { pale = ${hex(0x4c515b)}; grey = ${hex(0x474c56)}; dark = ${hex(0x343841)}; prim = ${hex(0x33353b)}; }
    if (va == 4.0) { pale = ${hex(0xb79a8a)}; grey = ${hex(0x9a7868)}; dark = ${hex(0x7c4a3a)}; bar = ${hex(0x6e3a2c)}; prim = ${hex(0xa79a92)}; }
    pale *= 0.93 + 0.14 * rnd; grey *= 0.93 + 0.14 * rnd;
    if (mat == 0 && part != 5) {
      col = mix(grey * 0.96, pale * 0.9, band(-0.13, -0.045, f, 0.012) * edge(0.115, y, 0.008));
      float rump = band(-0.098, -0.052, f, 0.006) * edge(0.118, y, 0.005);
      col = mix(col, ${hex(0xd9dcde)}, rump * (va == 2.0 ? 0.0 : 0.9));
      float neck = smoothstep(0.135, 0.178, y + 0.25 * (f - 0.06));
      col = mix(col, dark, neck);
      // the neck's shot green and purple
      float ring = smoothstep(0.138, 0.158, y + 0.2 * (f - 0.06)) * (1.0 - smoothstep(0.182, 0.200, y));
      float turn = nv * 2.2 + (y - 0.165) * 46.0 + 0.5 * soft + 0.7 * N.y;
      vec3 shot = mix(${hex(0x3f8a68)}, ${hex(0x85537f)}, 0.5 + 0.5 * sin(turn * 2.1));
      col = mix(col, shot * (0.62 + 0.75 * pow(1.0 - nv, 1.5)), ring * (va == 3.0 ? 0.25 : 0.72));
      if (va == 3.0) col = mix(${hex(0xe4e2dc)}, col, edge(0.60, vnoise(q * 17.0 + rnd * 40.0), 0.03) * (rnd > 0.35 ? 1.0 : 0.0));
      col *= 0.95 + 0.1 * soft;
    } else if (mat == 4) {
      // folded: pale coverts, two slanting bars, dark tips crossing over the tail
      float k = u + 0.10 * (v - 0.45), t3 = 0.0;
      vec3 ft = feathers(vec2(u, v * 0.42 + u * 0.1), vec2(15.0, 15.0));
      vec3 fold = pale * (0.94 + 0.12 * ft.y * ft.z);
      fold *= 1.0 - 0.10 * smoothstep(0.75, 1.0, ft.x) * ft.z;
      float bars = max(band(0.545, 0.600, k, 0.006) * edge(0.10, v, 0.02), band(0.680, 0.745, k, 0.006));
      if (va == 1.0) { fold = mix(fold, bar, step(0.42, ft.y) * smoothstep(0.35, 0.5, ft.x) * edge(0.12, u, 0.03) * mix(0.55, 1.0, ft.z) * (1.0 - edge(0.8, k, 0.01))); }
      fold = mix(fold, bar, bars * (va == 2.0 ? 0.5 : 0.95));
      fold = mix(fold, prim, edge(0.80, k, 0.01));
      float lines = smoothstep(0.8, 1.0, abs(fract(v * 5.0 + u * 2.0) * 2.0 - 1.0)) * edge(0.80, k, 0.01);
      fold = mix(fold, pale * 0.8, lines * 0.35);
      // open: bars along the inner wing, darker outer feathers; white underneath
      float inner = 1.0 - edge(0.52, u, 0.02);
      vec3 wide = mix(pale, prim, edge(0.42, c, 0.05) * (1.0 - inner) * 0.85);
      wide = mix(wide, prim, edge(0.80, u + c * 0.12, 0.04) * 0.8);
      wide = mix(wide, bar, inner * max(band(0.50, 0.60, c, 0.01), band(0.76, 0.90, c, 0.01)) * (va == 2.0 ? 0.4 : 0.95));
      float vane = smoothstep(0.86, 1.0, abs(fract(u * 20.0) * 2.0 - 1.0)) * edge(0.35, c, 0.05) * (1.0 - smoothstep(0.2, 0.5, fwidth(u * 20.0)));
      wide *= 1.0 - 0.3 * vane;
      if (!front) wide = mix(${hex(0xd4d7da)}, wide, 0.25 + 0.35 * edge(0.72, c, 0.08));
      col = mix(fold, wide, smoothstep(0.25, 0.7, open));
      if (va == 3.0) col = mix(${hex(0xe8e6e0)}, col, edge(0.66, vnoise(vec3(u * 3.0, v * 2.0, tex.x * 2.0 + rnd * 40.0)), 0.03) * (rnd > 0.35 ? 1.0 : 0.0));
    } else if (mat == 5) {
      col = mix(grey, bar, band(0.72, 0.93, u, 0.015));
      col *= 1.0 - 0.2 * smoothstep(0.8, 1.0, abs(fract(v * 6.0) * 2.0 - 1.0));
      if (va == 3.0) col = mix(col, ${hex(0xe8e6e0)}, 0.85);
      if (!front) col *= 0.8;
    } else if (mat == 1) {
      col = ${hex(0x37353a)};
      col = mix(col, ${hex(0xd8d4cf)}, (1.0 - edge(0.1182, f, 0.0006)) * edge(0.2068, y, 0.0005)); // the white cere
      col *= 1.0 - 0.6 * band(0.2052 - (f - 0.114) * 0.12 - 0.0004, 0.2052 - (f - 0.114) * 0.12 + 0.0003, y, 0.0002);
      gloss = 0.4;
    } else if (mat == 3) col = ${hex(0xb4545a)} * (0.85 + 0.25 * soft);
    else col = grey * 0.85;
  } else if (sp == 1) {
    // ---- Canada goose ----
    vec3 brown = ${hex(0x7d6a57)}, buff = ${hex(0xb8a48c)}, breast = ${hex(0xcbbda8)}, black = ${hex(0x17161a)}, white = ${hex(0xe9e6df)};
    brown *= 0.92 + 0.16 * rnd;
    if (mat == 0 && part != 5) {
      vec3 ft = feathers(vec2(-f * 1.0, atan(q.x, y - 0.36) * 0.16), vec2(30.0, 34.0));
      col = mix(breast, mix(brown, breast, 0.35), smoothstep(-0.02, -0.2, f) * 0.8);
      col = mix(col, brown, smoothstep(0.37, 0.44, y));
      col = mix(col, buff, smoothstep(0.62, 0.9, ft.x) * 0.38 * ft.z) * (1.0 - 0.13 * smoothstep(0.6, 0.35, ft.x) * ft.z);
      col = mix(col, white, smoothstep(-0.20, -0.255, f) * (1.0 - smoothstep(0.355, 0.375, y)));      // under the tail
      col = mix(col, white, band(-0.335, -0.285, f, 0.008) * edge(0.36, y, 0.01));                      // rump
      float line = 0.448 + 0.30 * (0.2 - f);
      if (part == 1 || part == 2 || f > 0.15) col = mix(col, black, edge(line + 0.004 * soft, y, 0.004));
      if (part == 2) {
        float strap = 1.0 - edge(0.0, length((vec2(f, y) - vec2(0.274, 0.766)) * mat2(0.86, 0.5, -0.5, 0.86) / vec2(0.0155, 0.030)) - 1.0, 0.06);
        col = mix(col, white, strap);
      }
    } else if (mat == 4) {
      vec3 ft = feathers(vec2(u, v * 0.5 + u * 0.12), vec2(13.0, 13.0));
      vec3 fold = brown * (0.86 + 0.2 * ft.y * ft.z);
      fold = mix(fold, buff * 1.06, smoothstep(0.74, 0.92, ft.x) * 0.8 * ft.z + 0.15 * (1.0 - ft.z));
      fold = mix(fold, ${hex(0x3c342e)}, edge(0.80, u, 0.02));
      vec3 wide = mix(brown, ${hex(0x4a4038)}, max(edge(0.55, c, 0.1), edge(0.62, u, 0.08)));
      wide *= 1.0 - 0.28 * smoothstep(0.86, 1.0, abs(fract(u * 22.0) * 2.0 - 1.0)) * edge(0.3, c, 0.05);
      if (!front) wide = mix(wide, ${hex(0x9a8b7a)}, 0.6);
      col = mix(fold, wide, smoothstep(0.25, 0.7, open));
    } else if (mat == 5) { col = black * 1.4; if (!front) col = mix(col, white, 0.2); }
    else if (mat == 1) { col = black * 1.25; gloss = 0.5; }
    else if (mat == 3) col = ${hex(0x24231f)};
    else col = mix(brown, breast, 0.6);
  } else if (sp == 2) {
    // ---- herring gull: 0 adult, 1 young (mottled brown) ----
    vec3 white = ${hex(0xeeeeea)}, mantle = ${hex(0xa7b0ba)}, black = ${hex(0x1d1e21)};
    bool young = va == 1.0;
    float mott = vnoise(q * 85.0) * 0.6 + vnoise(q * 190.0) * 0.4;
    if (mat == 0 && part != 5) {
      col = white * (0.97 + 0.04 * soft);
      if (young) col = mix(${hex(0xcfc6b8)}, ${hex(0x8b7b69)}, smoothstep(0.35, 0.65, mott) * (part == 2 ? 0.45 : 0.85));
      else col = mix(col, mantle, edge(0.243, y - max(0.0, f - 0.04) * 0.55, 0.006) * band(-0.12, 0.085, f, 0.01));
    } else if (mat == 4) {
      vec3 ft = feathers(vec2(u, v * 0.5 + u * 0.1), vec2(12.0, 12.0));
      vec3 fold = mantle * (0.97 + 0.06 * ft.y * ft.z);
      fold = mix(fold, white, band(0.70, 0.735, u + 0.06 * v, 0.006) * edge(0.15, v, 0.05));
      fold = mix(fold, black, edge(0.735, u + 0.06 * v, 0.006));
      fold = mix(fold, white, smoothstep(0.86, 0.95, fract(u * 11.0)) * edge(0.76, u, 0.004) * edge(0.35, v, 0.03));
      vec3 wide = mix(mantle, white, max(edge(0.88, c, 0.02), 1.0 - edge(0.05, c, 0.02)));
      float tip = edge(0.80 - 0.14 * v, u, 0.01);
      wide = mix(wide, black, tip); wide = mix(wide, white, band(0.945, 0.975, u, 0.006));
      if (!front) wide = mix(white, wide, 0.12 + 0.75 * tip);
      if (young) { fold = mix(${hex(0xc9bdab)}, ${hex(0x7b6a59)}, smoothstep(0.3, 0.75, ft.x)); fold = mix(fold, ${hex(0x3b332d)}, edge(0.74, u, 0.02)); wide = mix(${hex(0xa89a88)}, ${hex(0x4b413a)}, max(edge(0.7, c, 0.08), edge(0.62, u, 0.06))); if (!front) wide = mix(wide, ${hex(0xb5a795)}, 0.5); }
      col = mix(fold, wide, smoothstep(0.25, 0.7, open));
    } else if (mat == 5) { col = young ? mix(${hex(0xb0a290)}, ${hex(0x4a3f37)}, edge(0.45, u, 0.06)) : white; col *= 1.0 - 0.08 * smoothstep(0.8, 1.0, abs(fract(v * 6.0) * 2.0 - 1.0)); }
    else if (mat == 1) {
      col = young ? mix(${hex(0x6b5a50)}, ${hex(0x252322)}, edge(0.225, f, 0.006)) : ${hex(0xe3b43c)};
      if (!young) col = mix(col, ${hex(0xc7402c)}, 1.0 - edge(1.0, length((vec2(f, y) - vec2(0.2435, 0.3205)) / vec2(0.006, 0.004)), 0.12));
      float gape = 0.3275 - (f - 0.206) * 0.06;
      col *= 1.0 - 0.45 * band(gape - 0.0006, gape + 0.0005, y, 0.0003);
      gloss = 0.35;
    } else if (mat == 3) col = ${hex(0xd9a3a0)} * (young ? 0.8 : 1.0);
    else col = young ? ${hex(0xa99a88)} : white;
  } else if (sp == 3) {
    // ---- house sparrow: 0 male, 1 female ----
    bool male = va == 0.0;
    vec3 back = male ? ${hex(0x8a5a37)} : ${hex(0x96805f)}, under = male ? ${hex(0xa9a49b)} : ${hex(0xb3a48e)}, streak = ${hex(0x33281f)}, chest = ${hex(0x7c4526)};
    if (mat == 0 && part != 5) {
      float up = smoothstep(0.058, 0.066, y - f * 0.25);
      float st = smoothstep(0.35, 0.85, sin(q.x * 1500.0)) * up * (1.0 - smoothstep(0.012, 0.024, f)) * (1.0 - smoothstep(0.3, 1.2, fwidth(q.x * 1500.0)));
      col = mix(under * (0.94 + 0.12 * soft), back, up);
      col = mix(col, streak, st * 0.8);
      if (part == 2 || part == 1 || f > 0.016) {
        float side = abs(q.x);
        if (male) {
          vec3 h = mix(${hex(0xb9b5ac)}, ${hex(0x6e6b68)}, edge(0.0952 - 0.12 * (f - 0.034), y, 0.0008));    // cheek, grey crown
          float eyeline = band(0.0885, 0.0968, y - (0.040 - f) * 0.05, 0.0009) * (1.0 - edge(0.0395, f, 0.0014));
          h = mix(h, chest, eyeline * edge(0.0065, side, 0.001));
          h = mix(h, chest, (1.0 - edge(0.0225, f, 0.002)) * edge(0.074, y, 0.004) * up);
          float bib = edge(0.0270 + 0.35 * max(0.0, 0.0800 - y), f, 0.0012) * (1.0 - edge(0.0855 - (0.045 - f) * 0.35, y, 0.0009)) * edge(0.066, y, 0.003);
          h = mix(h, ${hex(0x1c1a19)}, max(bib, edge(0.0432, f, 0.001) * band(0.0855, 0.0925, y, 0.0008)));
          col = mix(col, h, smoothstep(0.016, 0.022, f + (y - 0.075) * 0.5));
        } else {
          vec3 h = mix(${hex(0xb0a18b)}, ${hex(0x857259)}, edge(0.0945, y, 0.001));
          h = mix(h, ${hex(0xcdbd9f)}, band(0.0925, 0.0962, y + (0.040 - f) * 0.05, 0.0006) * (1.0 - edge(0.041, f, 0.001)) * edge(0.007, side, 0.001));
          h = mix(h, ${hex(0x6f5d46)}, band(0.0895, 0.0922, y, 0.0006) * (1.0 - edge(0.0385, f, 0.001)));
          col = mix(col, h, smoothstep(0.018, 0.026, f + (y - 0.075) * 0.5));
        }
      }
    } else if (mat == 4) {
      vec3 ft = feathers(vec2(u, v * 0.5 + u * 0.1), vec2(9.0, 10.0));
      vec3 fold = mix(back, streak, smoothstep(0.75, 0.3, ft.x) * 0.75 * ft.z + 0.3 * (1.0 - ft.z));
      fold = mix(fold, chest, male ? (1.0 - edge(0.22, u, 0.02)) * 0.85 : 0.0);
      fold = mix(fold, ${hex(0xe4ddcf)}, band(0.235, 0.285, u + 0.1 * v, 0.012) * edge(0.25, v, 0.05) * (male ? 0.95 : 0.6));
      fold = mix(fold, streak * 1.7, edge(0.72, u, 0.02) * 0.6);
      vec3 wide = mix(back, streak * 1.8, max(edge(0.4, c, 0.08), edge(0.55, u, 0.08)) * 0.8);
      if (!front) wide = mix(wide, under, 0.7);
      col = mix(fold, wide, smoothstep(0.25, 0.7, open));
    } else if (mat == 5) col = mix(streak * 1.9, back, smoothstep(0.7, 1.0, abs(fract(v * 5.0) * 2.0 - 1.0)) * 0.6);
    else if (mat == 1) { col = male ? ${hex(0x24211f)} : mix(${hex(0x6b5a48)}, ${hex(0xa58a62)}, 1.0 - edge(0.0868, y, 0.0004)); gloss = 0.3; }
    else if (mat == 3) col = ${hex(0xa97a66)};
    else col = under;
  } else {
    // ---- grey squirrel ----
    float fur = vnoise(vec3(q.x, q.y, q.z * 0.35) * 900.0), fur2 = vnoise(vec3(q.x, q.y, q.z * 0.45) * 330.0);
    vec3 grey = ${hex(0x8b867d)} * (0.94 + 0.12 * rnd), rust = ${hex(0x9a7650)}, belly = ${hex(0xe6e1d6)};
    float grain = mix(0.72, 1.24, fur * 0.6 + fur2 * 0.4);
    if (mat == 7) {
      float rim = pow(1.0 - nv, 1.6);
      col = mix(${hex(0x6f6860)} * mix(0.6, 1.3, fur2), ${hex(0xd5d2ca)}, smoothstep(0.25, 0.9, rim + 0.35 * (fur - 0.5)));
      col = mix(col, rust * 0.9, 0.22 * (1.0 - rim));
    } else {
      col = grey * grain;
      float under = 1.0 - smoothstep(0.044, 0.056, y + 0.25 * (abs(q.x) - 0.02) + 0.006 * (fur2 - 0.5));
      if (part == 5) { col = mix(col, rust * grain, v > 0.55 ? 0.55 : 0.15); }
      else if (part == 6) col = ${hex(0x9b8f80)} * grain;
      else {
        if (part == 2) under = 1.0 - smoothstep(0.069, 0.0775, y + 0.25 * (f - 0.09) + 0.004 * (fur2 - 0.5));
        col = mix(col, rust * grain, 0.35 * band(0.05, 0.075, y, 0.012));
        col = mix(col, belly, under);
        if (part == 2) {
          col = mix(col, rust * grain * 1.1, 0.45 * smoothstep(0.085, 0.105, f) * (1.0 - under));
          float ring = length((vec2(f, y) - vec2(0.0960, 0.0880)) / vec2(0.0085, 0.0072));
          col = mix(col, belly * 0.95, band(0.6, 1.0, ring, 0.12) * 0.7);
          col = mix(col, ${hex(0x4a3834)}, edge(0.1242, f, 0.0007));
          if (tex.y > 1.2) col = mix(rust, grey, 0.5) * grain;
        }
      }
    }
    bend += (vec3(fur, fur2, vnoise(q * 700.0 + 9.0)) - 0.5) * 0.55;
  }
  // ---- eyes: painted on the head too, for the levels without an eyeball ----
  vec4 E = EYES[sp];
  if (part == 2 && mat != 1) {
    float d = length(vec2(f, y) - E.xy) / E.z;
    vec3 iris = sp == 0 ? ${hex(0xd8622a)} : sp == 2 ? (va == 1.0 ? ${hex(0x4a3a2c)} : ${hex(0xe6d58a)}) : ${hex(0x2c1c14)};
    vec3 lid = sp == 0 ? ${hex(0x8c8a90)} : sp == 2 ? ${hex(0xd89a3c)} : sp == 1 ? ${hex(0x2a2828)} : sp == 4 ? ${hex(0x3a302a)} : ${hex(0x3a322c)};
    if (abs(q.x) > E.w * 0.6 && d < 1.35 && tex.y < 1.2) {
      vec3 e = mix(iris, vec3(0.006), 1.0 - edge(sp == 0 || sp == 2 ? 0.52 : 0.85, d, 0.05));
      col = mix(e, col, edge(1.18, d, 0.07));
      col = mix(col, lid, band(0.95, 1.2, d, 0.06));
      gloss = d < 1.0 ? 1.0 : gloss;
    }
  }
  if (sp != 4 && mat == 0) bend += (vec3(soft, vnoise(q * 260.0 + 5.0), vnoise(q * 210.0 + 11.0)) - 0.5) * (sp == 1 ? 0.18 : 0.22);
  return col;
}
/** Shadow of an ellipsoid (centre c, half axes r, turned by a in the y-f plane) at x, light from l. */
float ovalShade(vec3 x, vec3 c, vec3 r, float a, vec3 l, float soft) {
  float s = sin(a), k = cos(a);
  vec3 q = x - c; q = vec3(q.x, -q.z * s + q.y * k, q.z * k + q.y * s) / r;
  vec3 d = vec3(l.x, -l.z * s + l.y * k, l.z * k + l.y * s) / r;
  float t = dot(q, d);
  float e = sqrt(max(dot(q, q) - t * t / dot(d, d), 0.0));
  return 1.0 - smoothstep(1.0 - soft, 1.0 + soft, e);
}
`;

function createMaterial(uniforms) {
  const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide, transparent: true });
  material.forceSinglePass = true; // both sides in one draw
  material.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    const rep = (which, a, b) => { sh[which] = sh[which].replace(a, () => b); };
    rep('vertexShader', '#include <common>', `#include <common>\n${rigTables()}\n${VERT_PARS}`);
    rep('vertexShader', '#include <beginnormal_vertex>', VERT_RIG);
    rep('vertexShader', '#include <begin_vertex>', 'vec3 transformed = bP;');
    rep('fragmentShader', '#include <common>', `#include <common>
varying vec3 vRest; varying vec4 vTex;
flat varying vec4 vKind; flat varying vec3 vRnd; flat varying vec3 vLight; flat varying vec4 vNeckS;
${table('EYES', 'vec4', SPECIES.map((s) => s.eye))}
${table('HIPS', 'vec4', SPECIES.map((s) => [s.hips[0], s.hips[1], s.hips[3], s.hips[4]]))}
${table('SHB', 'vec4', SPECIES.map((s) => { const a = s.body[0], b = s.base, m = s.body[s.body.length - 2]; return [(a[0] * 0.75 + b[0]) / 2, m[1], (b[0] - a[0]) * 0.56, m[3]]; }))}
${table('HEAD', 'vec2', SPECIES.map((s) => [s.head[1][0] - s.top[0], s.head[0][3]]))}
${PAINT}`);
    rep('fragmentShader', '#include <normal_fragment_maps>', /* glsl */`
int bPart = int(vKind.x + 0.5), bMat = int(vKind.y + 0.5), bSp = int(vKind.z + 0.5);
float bGloss = 0.0;
if (bPart == 7) { normal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz); diffuseColor.rgb = vec3(1.0); }
else {
  // ragged ends: separate feather tips on open wings and tail, loose hair round the brush
  if (bPart == 3 && vTex.w > 0.5) { float k = bSp == 1 || bSp == 0 ? 20.0 : 24.0; float d = abs(fract(vTex.y * k) * 2.0 - 1.0); if (vTex.z < 0.10 * d * d * smoothstep(0.35, 0.6, vTex.y)) discard; }
  if (bPart == 8 && abs(dot(normal, normalize(vViewPosition))) < 0.45 * vnoise(vec3(vRest.xy, vRest.z) * 420.0) * (1.0 - smoothstep(4.0, 12.0, vViewPosition.z))) discard;
  vec3 bend = vec3(0.0);
  diffuseColor.rgb = paint(bPart, bMat, bSp, vKind.w, vRest, vTex, gl_FrontFacing, normal, normalize(vViewPosition), vRnd.x, bend, bGloss);
  float bFar = smoothstep(2.0, 7.0, vViewPosition.z);
  normal = normalize(normal + bend * (1.0 - bFar));
}`);
    rep('fragmentShader', '#include <opaque_fragment>', /* glsl */`
if (bPart == 7) {
  // how much of the light that reaches this bit of ground the animal keeps off
  vec3 lum = vec3(0.2126, 0.7152, 0.0722);
  float sun = dot(reflectedLight.directDiffuse, lum), sky = dot(reflectedLight.indirectDiffuse, lum), gy = -vRest.y, pt = vTex.y;
  vec4 S = SHB[bSp]; vec2 hip = HIPS[bSp].xy;
  float cp = cos(pt), spn = sin(pt);
  vec2 b = S.xy - hip; b = hip + vec2(b.x * cp - b.y * spn, b.x * spn + b.y * cp);
  float soft = 0.16 + 0.10 * gy / S.w;
  float body = ovalShade(vRest, vec3(0.0, b.y, b.x), vec3(S.w, S.w * 0.88, S.z), pt, vLight, min(soft, 0.9));
  vec2 hd = vNeckS.xy, nb = vNeckS.zw, ax = hd - nb; float al = length(ax);
  float neck = ovalShade(vRest, vec3(0.0, (hd.y + nb.y) * 0.5, (hd.x + nb.x) * 0.5), vec3(HEAD[bSp].y * 1.15, HEAD[bSp].y * 1.15, al * 0.62 + HEAD[bSp].y), atan(ax.y, ax.x), vLight, min(soft + 0.1, 0.9));
  float head = ovalShade(vRest, vec3(0.0, hd.y + HEAD[bSp].x * 0.4, hd.x + HEAD[bSp].x), vec3(HEAD[bSp].y, HEAD[bSp].y, HEAD[bSp].y * 1.6), 0.0, vLight, min(soft + 0.1, 0.9));
  float direct = 1.0 - (1.0 - body) * (1.0 - neck * 0.9) * (1.0 - head * 0.9);
  direct *= 0.92 / (1.0 + 0.5 * gy / S.z) * (1.0 - smoothstep(6.0, 14.0, vRnd.y));
  float r = length(vec2(vRest.x / (S.w * 1.5), (vRest.z - b.x) / (S.z * 1.15)));
  float near = 0.42 * exp(-2.2 * r * r) * exp(-gy / S.w * 1.5);
  float left = sun * (1.0 - direct) + sky * (1.0 - near);
  diffuseColor.a = 1.0 - left / max(sun + sky, 1e-5);
  float rim = max(abs(vRest.x), abs(vRest.z)); // nothing at the quad's border
  if (diffuseColor.a < 0.012) discard;
  outgoingLight = vec3(0.0);
} else {
  diffuseColor.a = 1.0;
  if (bGloss > 0.0) { // a point of sky on eyes and bills
    vec3 R = reflect(-normalize(vViewPosition), normal);
    vec3 upV = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
    outgoingLight += reflectedLight.indirectDiffuse * 0.0 + bGloss * smoothstep(0.80, 0.93, dot(R, normalize(upV + 0.45 * vec3(0.0, 0.0, 1.0)))) * 0.55 * irradianceSky();
  }
}
#include <opaque_fragment>`);
    // the sky light alone, for that glint
    rep('fragmentShader', 'void main() {', `vec3 irradianceSky() {
#if NUM_HEMI_LIGHTS > 0
  return hemisphereLights[0].skyColor * 0.4;
#else
  return vec3(0.3);
#endif
}
void main() {`);
  };
  material.customProgramCacheKey = () => 'birds';
  return material;
}
