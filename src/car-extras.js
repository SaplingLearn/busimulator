// What one car in twelve or so carries about: a bicycle at its tail, a surfboard, the sign of who delivers supper, a cup somebody forgot on
// the roof, fuzzy dice. Shapes of their own beside the wheels in the vehicles' batch, drawn only where a car has one: no draw call.
//
//   EXTRAS      [{ mark, at, faces() }]: mark as in src/car-models.js; at: which place of the body it hangs on
//   anchorsOf(built, b)  { roof: [y, z], tail: [y, z], glass: [y, z] } of a body, in its frame; null where it has none
import { MARK } from './car-models.js';
import { CODE } from './car-badges.js';
import { MATS as T, CLS } from './vehicle-bodies.js';
import { blob, box, flat, lathe, move, tube, turn } from './vehicle-kit.js';

const own = (hex, cls = 0, o = {}) => ({ c: [16, 8, 0].map((s) => (((hex >> s) & 255) / 255) ** 2.2), cls, paint: 0, lamp: 0, var: 0, ao: 1, ...o });
const GO = own(0x1f6f63, CLS.gloss), SEAT = own(0x3a2a1e), FOAM = own(0xe9dfc8, CLS.gloss), FOAM2 = own(0xd1603a, CLS.gloss), STRAP = own(0x2a3f7a), PINK = own(0xe07aa0), DOT = own(0xf4efe6), CUP = own(0xe9e4d8), SLEEVE = own(0x8a5a34), CASE = own(0xe2c27a), CASE2 = own(0x7c1512);
const LIT = { ...own(0xffffff), cls: CLS.badge, patch: true, kind: CODE.sign / 255 };
const ring = (x, y, z, r, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 2 * Math.PI; return [x + r * Math.cos(a), y + r * Math.sin(a), z]; });

/** Across the tail, on two arms: origin in the middle of the tail, y the road. */
function bicycle() {
  const f = [], y = 0.98, z = 0.3, R = 0.32, a = [-0.5, y], b = [0.52, y], crank = [-0.06, y - 0.03], seat = [-0.2, y + 0.42], head = [0.38, y + 0.4];
  for (const s of [-0.28, 0.2]) f.push(...tube([[s, 0.72, -0.02], [s, 0.86, 0.14], [s, 1.3, 0.24], [s, 1.32, 0.4]], 0.017, T.trim, 5), ...box(s, 1.31, 0.3, 0.05, 0.04, 0.09, STRAP));
  f.push(...box(0, 0.7, 0.0, 0.7, 0.05, 0.05, T.trim));
  for (const [x, w] of [a, b]) { f.push(...tube(ring(x, w, z, R), 0.02, T.rubber, 5, false), ...tube(ring(x, w, z, R - 0.028, 10), 0.009, T.satin, 4, false)); for (let k = 0; k < 5; k++) { const q = (k / 5) * Math.PI + 0.3, c = Math.cos(q) * (R - 0.03), d = Math.sin(q) * (R - 0.03); f.push(...tube([[x - c, w - d, z], [x + c, w + d, z]], 0.003, T.satin, 3, false)); } }
  const bar = (p, q, r = 0.017, m = GO) => f.push(...tube([[...p, z], [...q, z]], r, m, 5, false));
  bar(crank, head); bar(crank, seat); bar([seat[0] + 0.015, seat[1] - 0.05], [head[0], head[1] + 0.02]); bar(crank, a, 0.011); bar(a, [seat[0], seat[1] - 0.06], 0.01); bar([head[0] - 0.02, head[1] + 0.07], b, 0.014);
  f.push(...box(seat[0] - 0.02, seat[1] + 0.06, z, 0.24, 0.045, 0.1, SEAT), ...tube([[head[0] - 0.02, head[1] + 0.09, z - 0.16], [head[0], head[1] + 0.11, z], [head[0] - 0.02, head[1] + 0.09, z + 0.16]], 0.013, T.trim, 5), ...lathe([[0, 0.012], [0.085, 0.01], [0.085, -0.01], [0, -0.012]], 0, 0, 12, T.steel).map((q) => ({ m: q.m, v: q.v.map((v) => { const w = [...v]; w[0] = crank[0] + v[2]; w[1] = crank[1] + v[1]; w[2] = z + v[0]; w[3] = v[5]; w[5] = v[3]; return w; }) .reverse() })));
  return f;
}
/** On the roof, nose ahead: origin on the roof. */
function board() {
  const f = [...blob(0, 0.085, 0, 0.56, 0.075, 2.15, FOAM, { p: 2.2, nu: 14, nv: 4 }), ...blob(0, 0.1, -0.05, 0.12, 0.052, 1.9, FOAM2, { p: 2.2, nu: 8, nv: 4 })];
  for (const z of [-0.42, 0.45]) f.push(...tube([[-0.62, -0.05, z], [-0.32, 0.12, z], [0.32, 0.12, z], [0.62, -0.05, z]], 0.014, STRAP, 4), ...box(0, 0.02, z, 0.6, 0.05, 0.07, T.rubber));
  f.push(...flat([[0.006, 0.12, 0.72], [0.006, 0.12, 0.93], [0.006, 0.28, 0.98]], T.trim, [1, 0, 0]), ...flat([[-0.006, 0.28, 0.98], [-0.006, 0.12, 0.93], [-0.006, 0.12, 0.72]], T.trim, [-1, 0, 0]));
  return f;
}
/** The lit sign on a magnet: its word on both faces. */
function sign() {
  const w = 0.31, W = 0.35, h = 0.2, d = 0.055, D = 0.085, y = 0.035, f = [...box(0, 0.018, 0, 0.66, 0.036, 0.2, CASE2)];
  const face = (s) => { const v = [[-W, y, D], [W, y, D], [w, y + h, d], [-w, y + h, d]].map(([a, b, c]) => [a * s, b, c * s]), q = flat(v, LIT)[0]; q.v.forEach((p, i) => { p[8] = i === 1 || i === 2 ? 1 : 0; p[9] = i < 2 ? 1 : 0; }); return q; };
  f.push(face(1), face(-1));
  for (const s of [1, -1]) f.push(...flat([[s * W, y, s * D], [s * W, y, -s * D], [s * w, y + h, -s * d], [s * w, y + h, s * d]], CASE)); f.push(...flat([[-w, y + h, d], [w, y + h, d], [w, y + h, -d], [-w, y + h, -d]], CASE, [0, 1, 0]));
  return f;
}
const cup = () => { const up = (prof, n, m) => lathe(prof, 0, 0, n, m).map((q) => ({ m: q.m, v: q.v.map((v) => { const w = [...v]; w[0] = -v[1]; w[1] = v[0]; w[3] = -v[4]; w[4] = v[3]; return w; }) })); return move([...up([[0, 0.142], [0.03, 0.142], [0.042, 0.13], [0.044, 0.122], [0.041, 0.12]], 10, DOT), ...up([[0.041, 0.12], [0.029, 0]], 10, CUP), ...up([[0.0395, 0.092], [0.0335, 0.036]], 10, SLEEVE)], 0.42, -0.004, 0.1); };
/** Behind the windscreen, from the mirror: origin at the mirror. */
function dice() {
  const f = []; for (const [x, y, z, a] of [[-0.022, -0.17, 0, 0.4], [0.038, -0.125, 0.012, -0.5]]) {
    const q = [...box(0, 0, 0, 0.056, 0.056, 0.056, PINK)]; for (const s of [1, -1]) for (const [u, v] of [[-0.014, -0.014], [0.014, 0.014], [0, 0]]) { q.push(...box(u, v, s * 0.0285, 0.009, 0.009, 0.002, DOT)); if (u) q.push(...box(s * 0.0285, v, u, 0.002, 0.009, 0.009, DOT)); }
    f.push(...move(turn(turn(q, 'y', a), 'x', 0.2), x, y, z), ...tube([[x, y + 0.026, z], [0.006, -0.02, 0]], 0.0025, DOT, 3, false));
  }
  return f;
}
export const EXTRAS = [
  { mark: MARK.rack, at: 'tail', faces: bicycle }, { mark: MARK.board, at: 'roof', faces: board }, { mark: MARK.sign, at: 'roof', faces: sign }, { mark: MARK.cup, at: 'roof', faces: cup }, { mark: MARK.dice, at: 'glass', faces: dice },
];
export const extraOf = (mark) => (mark >= MARK.rack ? mark - MARK.rack : -1);

export function anchorsOf(built, b) {
  const S = built.S; if (!(b.type < 4) || !S.gh) return { roof: null, tail: null, glass: null };
  const mid = (S.gh.ws[1] + S.gh.rg[1]) / 2, z = -mid; let roof = 0; // the skin over the middle of the cabin
  for (const f of built.faces) if (!f.m.var && f.v[0][4] > 0.8) for (let i = 1; i + 1 < f.v.length; i++) {
    const [a, p, q] = [f.v[0], f.v[i], f.v[i + 1]], d = (p[0] - a[0]) * (q[2] - a[2]) - (q[0] - a[0]) * (p[2] - a[2]); if (Math.abs(d) < 1e-10) continue;
    const x = 0.02, s = ((x - a[0]) * (q[2] - a[2]) - (q[0] - a[0]) * (z - a[2])) / d, t = ((p[0] - a[0]) * (z - a[2]) - (x - a[0]) * (p[2] - a[2])) / d; if (s < 0 || t < 0 || s + t > 1) continue;
    roof = Math.max(roof, a[1] + (p[1] - a[1]) * s + (q[1] - a[1]) * t);
  }
  return { roof: [roof, z], tail: S.bed ? null : [0, b.len / 2], glass: [S.hei - 0.19, -(S.gh.ws[1] + 0.12)] };
}
