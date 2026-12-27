// Plants of the close tier, drawn from single leaves and blades: one-sided quads that look outwards. Used by the
// parts front_gardens, hedges, beds, lawn_edges, river_plants, ivy_weeds, leaves and drifts. `o` is what
// out.at() / out.stand() hand over; metres; numbers in [brackets] are triangles.
//
// Every plant exists in a few fixed versions (`v`): the same quads again cost the file nothing. The versions come
// from a fixed row of numbers, never from chance at run time.
import { rand } from './site.mjs';

const TAU = Math.PI * 2, r3 = (v) => Math.round(v * 1000) / 1000;
/** One leaf: a pointed rhomb round p, widest near its stem, looking along n = [x, y, z], `long` metres long, its tip turned by `spin` [2]. */
export function leaf(o, mat, p, n, long, spin, wide = 0.62) {
  const L = Math.hypot(...n), N = [n[0] / L, n[1] / L, n[2] / L];
  let a = Math.abs(N[1]) > 0.95 ? [1, 0, 0] : [N[2], 0, -N[0]]; const l = Math.hypot(...a); a = a.map((v) => v / l);
  const b = [N[1] * a[2] - N[2] * a[1], N[2] * a[0] - N[0] * a[2], N[0] * a[1] - N[1] * a[0]], c = Math.cos(spin), s = Math.sin(spin);
  const u = a.map((v, i) => (v * c + b[i] * s) * long / 2), w = a.map((v, i) => (-v * s + b[i] * c) * long * wide / 2);
  const at = (i, j) => [r3(p[0] + u[0] * i + w[0] * j), r3(p[1] + u[1] * i + w[1] * j), r3(p[2] + u[2] * i + w[2] * j)];
  o.quad(mat, at(-1, 0), at(-0.25, -1), at(1, 0), at(-0.25, 1));
}
const made = new Map();
/** The list of leaves of version v of a plant, made once. */
function version(name, v, n, one) { const k = name + v; let l = made.get(k); if (!l) made.set(k, (l = Array.from({ length: n }, (_, i) => one((q) => rand(name, v, i, q), i)))); return l; }

/** A patch of ground ivy about 0.7 m across, 0.03 to 0.1 m deep [20]. mats: two or three greens. */
export function ivyPatch(o, mats, v = 0, k = 1) {
  for (const l of version('ivy', v, 10, (q, i) => {
    const a = i * 2.4 + q('a') * 0.8, r = 0.06 + 0.3 * Math.sqrt((i + 0.5) / 10), t = 0.25 + 0.55 * q('t'), b = q('b') * TAU;
    return { p: [r * Math.cos(a), 0.035 + 0.05 * q('y') * (1.2 - r), r * Math.sin(a)], n: [Math.cos(b) * t, 1, Math.sin(b) * t], s: 0.085 + 0.035 * q('s'), spin: q('spin') * TAU, m: i % mats.length };
  })) leaf(o, mats[l.m], l.p.map((c) => c * k), l.n, l.s * Math.min(k, 1.1), l.spin, 0.7);
}
/** A tuft of grass [2 a blade, 5 blades]: blades of height h that lean outwards. */
export function tuft(o, mats, v = 0, h = 0.09, spread = 0.05, n = 5) {
  for (const l of version(`tuft${n}`, v, n, (q, i) => ({ a: i * 2.4 + q('a'), h: 0.6 + 0.5 * q('h'), lean: 0.25 + 0.6 * q('l'), r: q('r') }))) {
    const c = Math.cos(l.a), s = Math.sin(l.a), x = c * l.r * spread, z = s * l.r * spread, w = Math.max(0.005, h * 0.1), H = h * l.h, i = Math.round(l.a * 7) % mats.length;
    // seen from outside and above: the blade leans away from the middle
    o.tri(mats[i], [r3(x - s * w), 0, r3(z + c * w)], [r3(x + s * w), 0, r3(z - c * w)], [r3(x + c * H * l.lean), r3(H), r3(z + s * H * l.lean)]);
  }
}
/** The corners of a round shrub's body, radius 1 and height 1: three rings of six, and the top. */
const SIDES = 6, rings = (v) => [[0.72, 0], [1, 0.42], [0.66, 0.84]].map(([k, y]) => Array.from({ length: SIDES }, (_, i) => { const a = -(i / SIDES) * TAU, q = k * (0.78 + 0.36 * rand('shrub', v, k, i)); return [Math.cos(a) * q, y, Math.sin(a) * q]; }));
/** The body of a round shrub, radius r and height h, from afar and below its leaves [30]. */
export function shrubBody(o, mat, r, h, v = 0) {
  const [a, b, c] = rings(v).map((l) => l.map(([x, y, z]) => [r3(x * r), r3(y * h), r3(z * r)])), top = [0, r3(h), 0];
  for (let i = 0; i < SIDES; i++) { const j = (i + 1) % SIDES; o.quad(mat, a[i], a[j], b[j], b[i]); o.quad(mat, b[i], b[j], c[j], c[i]); o.tri(mat, c[i], c[j], top); }
}
/** Its leaves, growing out of the body, their tips lifted off it [2 each, 44]. */
export function shrubLeaves(o, mats, r, h, v = 0, n = 44, size = 0.12) {
  const [a, b, c] = rings(v), top = [0, 1, 0];
  for (const l of version(`sl${n}`, v, n, (q, i) => ({ y: 0.06 + 0.9 * ((i + 0.5) / n), a: (i * 0.618 + q('a') * 0.1) % 1, s: 0.75 + 0.6 * q('s'), spin: (q('spin') - 0.5) * 2.6 + Math.PI / 2, t: 0.25 + 0.4 * q('t'), m: q('m') }))) {
    const i = Math.floor(l.a * SIDES), j = (i + 1) % SIDES, f = l.a * SIDES - i, mix = (p, q, k) => p.map((e, g) => e + (q[g] - e) * k), side = (R) => (R === top ? top : mix(R[i], R[j], f));
    const [A, B, k] = l.y < 0.42 ? [side(a), side(b), l.y / 0.42] : l.y < 0.84 ? [side(b), side(c), (l.y - 0.42) / 0.42] : [side(c), top, (l.y - 0.84) / 0.16], p = mix(A, B, k);
    // out from the body and up; a leaf leans back, so that its lower end is in the plant and its tip stands off
    const w = Math.hypot(p[0], p[2]) || 1, N = [p[0] / w * (1.1 - l.y * 0.7), 0.2 + l.y * 0.8, p[2] / w * (1.1 - l.y * 0.7)], g = Math.hypot(...N), long = size * l.s, up = Math.sin(l.spin) * l.t;
    leaf(o, mats[Math.floor(l.m * mats.length)], [p[0] * r + N[0] / g * long * 0.22, p[1] * h + N[1] / g * long * 0.22, p[2] * r + N[2] / g * long * 0.22], [N[0] / g, N[1] / g - up, N[2] / g], long, l.spin, 0.56);
  }
}
/** One fallen leaf of a round tree: lies nearly flat, at height y [2]. k: one of 16 ways it can lie. */
export function fallen(o, mat, x, z, k, size, y = 0.006, wide = 0.7) {
  const a = (k % 8) * TAU / 8 + 0.2, t = k >= 8 ? 0.36 : 0.27, b = a * 3.1;
  o.put([r3(x), y + size * t * 0.35, r3(z)], null, () => leaf(o, mat, [0, 0, 0], [Math.cos(b) * t, 1, Math.sin(b) * t], size, a, wide));
}
