// The two grass banks between the south walk and the College of Communication's basement (BANKS of src/com-plaza.js): the painted
// ground is cut out there and laid on the slope. Nobody gets there (a rail and hedges stand along the upper edge), so
// src/land.js, which says how high people, cars and lamps stand, does not know of them. Pure: no three.js.
//
//   sinkBanks(b, low)   a FlatBuilder of src/ground.js: what lies over the banks is taken out of b and put, let down, into low
//   bankFloor(floor)    the banks' own surface as triangles at 0, for the depth of the low ground (the same call lets it down)

import { BANKS, frontAt } from './com-plaza.js';

/** Triangles [[x, z] x 3] with their planes y = a x + b z + c; columns: the same ground as convex outlines. */
const CELLS = [], COLUMNS = [];
for (const bank of BANKS) for (let i = 0; i + 1 < bank.length; i++) {
  const [p, q] = [bank[i], bank[i + 1]], at = ([s], d, y) => { const [x, z] = frontAt(s, d); return [x, z, y]; };
  const A = at(p, p[1], 0), B = at(q, q[1], 0), C = at(q, q[2], q[3]), D = at(p, p[2], p[3]), E = at(q, -0.1, q[3]), F = at(p, -0.1, p[3]);
  for (const t of [[A, B, C], [A, C, D], [D, C, E], [D, E, F]]) CELLS.push({ t: left(t), ...plane(t) });
  COLUMNS.push(left([A, B, E, F]));
}
const X0 = Math.min(...COLUMNS.flat().map((p) => p[0])), X1 = Math.max(...COLUMNS.flat().map((p) => p[0])), Z0 = Math.min(...COLUMNS.flat().map((p) => p[1])), Z1 = Math.max(...COLUMNS.flat().map((p) => p[1]));

function area(t) { let a = 0; for (let i = 0; i < t.length; i++) { const p = t[i], q = t[(i + 1) % t.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
function left(t) { return area(t) > 0 ? t : [...t].reverse(); }
function plane([p, q, r]) {
  const ux = q[0] - p[0], uz = q[1] - p[1], uy = q[2] - p[2], vx = r[0] - p[0], vz = r[1] - p[1], vy = r[2] - p[2], D = ux * vz - uz * vx, a = (uy * vz - uz * vy) / D, b = (ux * vy - uy * vx) / D;
  return { a, b, c: p[2] - a * p[0] - b * p[1] };
}
/** The part of p (vertices [x, y, z, ...]) on the left of a-b (keep 1) or on its right (-1). */
function half(p, a, b, keep) {
  const out = [], ex = b[0] - a[0], ez = b[1] - a[1], L = Math.hypot(ex, ez), side = (v) => ((ex * (v[2] - a[1]) - ez * (v[0] - a[0])) / L) * keep;
  for (let i = 0; i < p.length; i++) { const v = p[i], w = p[(i + 1) % p.length], s = side(v), t = side(w); if (s >= -1e-7) out.push(v); if ((s > 1e-7 && t < -1e-7) || (s < -1e-7 && t > 1e-7)) { const k = s / (s - t); out.push(v.map((q, j) => q + (w[j] - q) * k)); } }
  return out;
}
const size = (p) => Math.abs(area(p.map((v) => [v[0], v[2]])));
function within(p, t) { for (let i = 0; i < t.length && p.length > 2; i++) p = half(p, t[i], t[(i + 1) % t.length], 1); return p.length > 2 && size(p) > 1e-5 ? p : null; }
function without(p, t) { if (!within(p, t)) return [p]; const out = []; for (let i = 0; i < t.length && p.length > 2; i++) { const a = t[i], b = t[(i + 1) % t.length], o = half(p, a, b, -1); if (o.length > 2 && size(o) > 1e-5) out.push(o); p = half(p, a, b, 1); } return out; }

function put(B, p, idx, n) {
  const at = B.pos.length / 3;
  for (const v of p) { B.pos.push(v[0], v[1], v[2]); B.col.push(v[3], v[4], v[5]); for (let k = 0; k < n; k++) B.ext.push(v[6 + k]); }
  for (let k = 1; k + 1 < p.length; k++) { const [u, v, w] = [p[0], p[k], p[k + 1]], a = (v[0] - u[0]) * (w[2] - u[2]) - (v[2] - u[2]) * (w[0] - u[0]); if (Math.abs(a) > 1e-7) idx.push(at, ...(a < 0 ? [at + k, at + k + 1] : [at + k + 1, at + k])); }
}
export function sinkBanks(b, low) {
  const P = b.pos, n = b.ext.length / (P.length / 3), keep = [], runs = b.relist?.();
  for (let i = 0; i < b.idx.length; i += 3) {
    runs?.at(i, keep.length);
    const I = [b.idx[i], b.idx[i + 1], b.idx[i + 2]], x = I.map((k) => P[k * 3]), z = I.map((k) => P[k * 3 + 2]);
    if (Math.min(...x) >= X1 || Math.max(...x) <= X0 || Math.min(...z) >= Z1 || Math.max(...z) <= Z0) { keep.push(...I); continue; }
    const tri = I.map((k) => [P[k * 3], P[k * 3 + 1], P[k * 3 + 2], b.col[k * 3], b.col[k * 3 + 1], b.col[k * 3 + 2], ...b.ext.slice(k * n, k * n + n)]);
    let rest = [tri]; for (const c of COLUMNS) rest = rest.flatMap((p) => without(p, c));
    if (rest.length === 1 && rest[0] === tri) { keep.push(...I); continue; }
    for (const p of rest) put(b, p, keep, n);
    for (const c of CELLS) { const p = within(tri, c.t); if (p) put(low, p.map((v) => { const w = v.slice(); w[1] += c.a * v[0] + c.b * v[2] + c.c; return w; }), low.idx, n); }
  }
  if (runs) runs.done(keep); else b.idx = keep;
  return low;
}
export function bankFloor(floor, colour) { for (const { t } of CELLS) floor.tri(...t.map(([x, z]) => floor.vert(x, 0, z, colour))); }
