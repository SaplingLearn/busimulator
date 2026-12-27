// Close-up faces of the recorded signs that stop or direct a car: STOP, the plate under it, yield, no entry, one way.
// Also home of the drawing helpers that sign_turns.mjs and sign_warning.mjs share.
// The game draws a square-cornered flat face from z - 0.001 to z + 0.008 (src/street-signs.js); these cover it.
import { rect, regular, inset } from '../kit.mjs';

export const id = 'sign_stop';
export const order = 62;
export const budget = 1500;

// ---- shared helpers ---------------------------------------------------------------------------------------
/** Depths in front of the plate's z: the sheet's front, then what is laid on it. Overlapping pieces differ. */
export const Z = [0.0095, 0.011, 0.0125, 0.014, 0.0155, 0.017];
const SHEET = 0.003,  TAU = Math.PI * 2;
const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
const turn = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
const convex = (p) => p.every((a, i) => turn(a, p[(i + 1) % p.length], p[(i + 2) % p.length]) > -1e-9);

/** A flat outline [[x, y], ...] filled at depth z, in either order; it may be concave (then cut up into quads). */
export function fill(o, mat, pts, z) {
  const p = area(pts) < 0 ? [...pts].reverse() : pts, draw = (q) => o.poly(mat, q.map(([x, y]) => [x, y, z]));
  if (convex(p)) return void draw(p);
  const left = p.map((_, i) => i), tris = [];
  while (left.length > 3) {
    const n = left.length; let best = -1, most = -Infinity;
    for (let i = 0; i < n; i++) {
      const ia = left[(i + n - 1) % n], ib = left[i], ic = left[(i + 1) % n], a = p[ia], b = p[ib], c = p[ic];
      if (turn(a, b, c) <= 1e-12 || left.some((k) => k !== ia && k !== ib && k !== ic && turn(a, b, p[k]) >= 0 && turn(b, c, p[k]) >= 0 && turn(c, a, p[k]) >= 0)) continue;
      const fat = -Math.hypot(a[0] - c[0], a[1] - c[1]); // the shortest cut first
      if (fat > most) { most = fat; best = i; }
    }
    if (best < 0) throw new Error('an outline that crosses itself');
    const n1 = left.length; tris.push([left[(best + n1 - 1) % n1], left[best], left[(best + 1) % n1]]); left.splice(best, 1);
  }
  tris.push([...left]);
  // a lone triangle costs as much as a quad: join neighbours where that stays convex
  while (tris.length) {
    const t = tris.shift(); let q = t;
    for (let k = 0; k < tris.length && q === t; k++) for (let e = 0; e < 3; e++) {
      const a = t[e], b = t[(e + 1) % 3], j = tris[k].findIndex((v, i) => v === b && tris[k][(i + 1) % 3] === a);
      if (j < 0) continue;
      const four = [t[(e + 2) % 3], a, tris[k][(j + 2) % 3], b];
      if (convex(four.map((i) => p[i]))) { q = four; tris.splice(k, 1); break; }
    }
    draw(q.map((i) => p[i]));
  }
}
/** A stroke of width t along points; joints are mitred, so nothing overlaps. */
export function stroke(o, mat, pts, t, z) {
  const n = pts.length, dir = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  const side = pts.map((p, i) => {
    const a = i ? dir(pts[i - 1], p) : dir(p, pts[1]), b = i < n - 1 ? dir(p, pts[i + 1]) : a, m = [-(a[1] + b[1]), a[0] + b[0]], k = t / (m[0] * m[0] + m[1] * m[1]);
    return [[p[0] + m[0] * k, p[1] + m[1] * k], [p[0] - m[0] * k, p[1] - m[1] * k]];
  });
  for (let i = 0; i + 1 < n; i++) fill(o, mat, [side[i][0], side[i][1], side[i + 1][1], side[i + 1][0]], z);
}
/** Points of an arc from angle a to b (degrees). */
export const arc = (cx, cy, rx, ry, a, b, steps) => Array.from({ length: steps + 1 }, (_, i) => { const g = ((a + ((b - a) * i) / steps) * Math.PI) / 180; return [cx + rx * Math.cos(g), cy + ry * Math.sin(g)]; });
export const bar = (o, mat, cx, cy, w, h, z) => o.quad(mat, [cx - w / 2, cy - h / 2, z], [cx + w / 2, cy - h / 2, z], [cx + w / 2, cy + h / 2, z], [cx - w / 2, cy + h / 2, z]);
export const disc = (o, mat, cx, cy, r, n, z) => fill(o, mat, arc(cx, cy, r, r, 180 / n, 180 / n + 360 - 360 / n, n - 1), z);
export const hoop = (o, mat, cx, cy, r0, r1, n, z) => { for (let i = 0; i < n; i++) { const at = (r, k) => [cx + r * Math.cos((k / n) * TAU), cy + r * Math.sin((k / n) * TAU), z]; o.quad(mat, at(r0, i), at(r1, i), at(r1, i + 1), at(r0, i + 1)); } };
/** A straight arrow round (cx, cy) that points along `a` (degrees, 0: +x). */
export function arrow(o, mat, cx, cy, a, len, t, z, head = t * 2.7) {
  const c = Math.cos((a * Math.PI) / 180), s = Math.sin((a * Math.PI) / 180), at = (u, v) => [cx + u * c - v * s, cy + u * s + v * c], neck = len / 2 - Math.min(len * 0.5, head * 0.62);
  fill(o, mat, [at(-len / 2, -t / 2), at(neck, -t / 2), at(neck, t / 2), at(-len / 2, t / 2)], z);
  fill(o, mat, [at(neck, -head / 2), at(len / 2, 0), at(neck, head / 2)], z);
}
/** The outline `pts` with corners rounded to r, let out just enough that the sharp corners stay behind it. */
export function rounded(pts, r, steps = 2) {
  const n = pts.length, half = pts.map((p, i) => { const a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]]; return Math.acos((u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)) / 2; });
  const out = 0.001 + Math.max(...half.map((h) => r * (1 - Math.sin(h)))), mid = inset(pts, r - out), res = [];
  mid.forEach((c, i) => {
    const a = pts[(i + n - 1) % n], p = pts[i], a0 = (Math.atan2(p[1] - a[1], p[0] - a[0]) * 180) / Math.PI - 90, sweep = 180 - (half[i] * 360) / Math.PI;
    res.push(...arc(c[0], c[1], r, r, a0, a0 + sweep, steps));
  });
  return res;
}
/** The aluminium sheet itself: a coloured front and a bare edge that hides the game's face behind it. */
export function plateSheet(o, mat, outline, lift = 0) {
  fill(o, mat, outline, Z[0] + lift);
  // 3 mm of bare metal; behind it the outline draws in, so the game's face stays hidden and no thick edge shows
  const z1 = Z[0] + lift, z0 = z1 - SHEET, k = 0.96, m = outline.reduce((c, q) => [c[0] + q[0] / outline.length, c[1] + q[1] / outline.length], [0, 0]), back = outline.map((q) => [m[0] + (q[0] - m[0]) * k, m[1] + (q[1] - m[1]) * k, 0]);
  outline.forEach((a, i) => { const j = (i + 1) % outline.length, b = outline[j]; o.quad('aluminium', [...a, z0], [...b, z0], [...b, z1], [...a, z1]); if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.05) o.quad('sign_back', back[i], back[j], [...b, z0], [...a, z0]); });
}
export const corner = (w, h) => Math.min(0.03, 0.12 * Math.min(w, h));
/** A rectangular plate with its border line set in; returns the width of what is left inside. */
export function bordered(o, w, h, face, line, { inner = face, gap = 0.009, thick = 0.011 } = {}) {
  const k = Math.min(1, Math.min(w, h) / 0.4), r = corner(w, h), g = gap * k, t = thick * k;
  plateSheet(o, face, rounded(rect(w, h), r));
  fill(o, line, rect(w - 2 * g, h - 2 * g, r * 0.9), Z[1]);
  if (inner) fill(o, inner, rect(w - 2 * (g + t), h - 2 * (g + t), r * 0.62), Z[2]);
  return g + t;
}
/** Every recorded plate of the kinds in `draw`: draw[kind](o, plate, rand, post) in the plate's own frame. */
export function eachPlate(S, out, part, draw) {
  for (const s of S.signs) for (const p of s.plates) if (draw[p.kind]) {
    const rand = (why) => S.rand(part, s.x, s.z, `${why}${Math.round(p.y * 100)}`);
    out.stand(s.x, s.z, s.h, (o) => o.put([p.x ?? 0, p.y, p.z], null, () => draw[p.kind](o, p, rand, s)));
  }
}

// ---- the faces --------------------------------------------------------------------------------------------
/** The four letters, H high, in strokes. */
function stopWord(o, H, z) {
  const m = 'sign_white', t = H * 0.19, w = H * 0.56, step = w + H * 0.135, a = (w - t) / 2, b = (H - t) / 4, x = (k) => (k - 1.5) * step;
  stroke(o, m, [...arc(x(0), b, a, b, 15, 270, 7), ...arc(x(0), -b, a, b, 90, -165, 7).slice(1)], t, z); // S
  bar(o, m, x(1), (H - t) / 2, w, t, z); bar(o, m, x(1), -t / 2, t, H - t, z);                              // T
  const k = H / 2 - t / 2 - a, O = [...arc(x(2), k, a, a, 0, 180, 6), ...arc(x(2), -k, a, a, 180, 360, 6)]; // O
  for (let i = 0; i < O.length; i++) { // closed: both ends of each piece on the rays of the outline
    const out = (p, d) => { const c = [x(2), p[1] > 1e-6 || (Math.abs(p[1] - k) < 1e-6) ? k : -k], L = Math.hypot(p[0] - c[0], p[1] - c[1]); return [p[0] + ((p[0] - c[0]) / L) * d, p[1] + ((p[1] - c[1]) / L) * d]; };
    const p = O[i], q = O[(i + 1) % O.length];
    fill(o, m, [out(p, -t / 2), out(p, t / 2), out(q, t / 2), out(q, -t / 2)], z);
  }
  const px = x(3) - w / 2 + t, r = (H * 0.56 - t) / 2, y = H / 2 - t / 2 - r;                                // P
  bar(o, m, px - t / 2, 0, t, H, z);
  stroke(o, m, [[px, y + r], ...arc(x(3) + w / 2 - t / 2 - r, y, r, r, 90, -90, 6), [px, y - r]], t, z);
}
function oneWay(o, p, dir) {
  bordered(o, p.w, p.h, 'sign_black', 'sign_white', { gap: 0.008, thick: 0.01 });
  const head = Math.min(p.h * 0.7, p.w * 0.5);
  arrow(o, 'sign_white', 0, 0, dir > 0 ? 0 : 180, p.w * 0.84, head * 0.5, Z[3], head);
}
const FACES = {
  stop(o, p) {
    const R = Math.min(p.w, p.h), out = regular(8, R + 0.002);
    plateSheet(o, 'sign_white', out);
    fill(o, 'sign_red', inset(out, R * 0.028), Z[1]);
    stopWord(o, R * 0.325, Z[2]);
  },
  'all-way': (o, p) => { bordered(o, p.w, p.h, 'sign_red', 'sign_white'); },
  yield(o, p) {
    const tri = [[-p.w / 2, p.h / 2], [0, -p.h / 2], [p.w / 2, p.h / 2]], s = Math.min(p.w, p.h * 1.15), out = rounded(tri, s * 0.04, 3);
    plateSheet(o, 'sign_red', out);
    fill(o, 'sign_white', rounded(inset(tri, s * 0.135), s * 0.012, 2), Z[1]);
  },
  'no-entry'(o, p) {
    const R = Math.min(p.w, p.h) / 2;
    plateSheet(o, 'sign_white', rounded(rect(p.w, p.h), corner(p.w, p.h)));
    disc(o, 'sign_red', 0, 0, R * 0.94, 28, Z[1]);
    bar(o, 'sign_white', 0, 0, R * 1.42, R * 0.3, Z[2]);
  },
  'one-way-left': (o, p) => oneWay(o, p, -1),
  'one-way-right': (o, p) => oneWay(o, p, 1),
};
export function build(S, out) { eachPlate(S, out, id, FACES); }
