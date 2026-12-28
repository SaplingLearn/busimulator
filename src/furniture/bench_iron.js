// The avenue's bench: separate slats on scrolled cast-iron ends with arms, a rod from end to end below.
// v = length + 2 * wood: length 0 1.8 m, 1 2.4 m with a middle strap; wood 0 brown, 1 grey, 2 newer reddish.
// +z is where the sitter looks. Sizes: docs/streets/furniture.md 1.2; the shape of the ends by eye from its photos.
// One drawing, ironBench(), in four grades: 'close' and 'cheap' (tools/streets/parts/bench_iron.mjs), 'mid', 'far'.
import * as K from '../../tools/streets/kit.mjs';
import { benchKind } from './bench_others.js';
export const id = 'bench_iron';
const wood = (color, vary = 0.09) => ({ color, kind: 'wood', vary });
export const materials = {
  bench_iron_brown: wood(0x6e6258), bench_iron_brown_a: wood(0x776a5e), bench_iron_brown_b: wood(0x655a51),
  bench_iron_grey: wood(0x8b8580), bench_iron_grey_a: wood(0x958f89), bench_iron_grey_b: wood(0x807a75),
  bench_iron_red: wood(0x7b5548), bench_iron_red_a: wood(0x855d4e), bench_iron_red_b: wood(0x714d41),
  bench_iron_iron: { color: 0x1f2123, kind: 'paint', vary: 0.05 },
};
export const WOODS = ['bench_iron_brown', 'bench_iron_grey', 'bench_iron_red'];
export const LENGTH = [1.8, 2.4];
export const SEAT = 0.445, HIGH = 0.83, DEEP = 0.61;

/** A flat bar bent along pts [[z, y], ...] in the plane across the bench: b wide in that plane (one number, or one a
 *  point), t thick along x, its middle at x. skip: faces left out, of 'l r + -' (left and right of the way it goes, +x, -x). */
export function rib(o, mat, pts, b, t, x, skip = '') {
  const n = pts.length, L = [], R = [], w = (i) => (typeof b === 'number' ? b : b[i]) / 2;
  for (let i = 0; i < n; i++) {
    const p = pts[Math.max(0, i - 1)], q = pts[i], r = pts[Math.min(n - 1, i + 1)], u = (a, c) => { const d = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1; return [(c[0] - a[0]) / d, (c[1] - a[1]) / d]; };
    const A = i ? u(p, q) : u(q, r), B = i < n - 1 ? u(q, r) : A, m = [-(A[1] + B[1]), A[0] + B[0]], k = Math.min(1.4, 2 / Math.max(0.3, Math.hypot(...m))) / Math.hypot(...m);
    L.push([q[0] + m[0] * k * w(i), q[1] + m[1] * k * w(i)]); R.push([q[0] - m[0] * k * w(i), q[1] - m[1] * k * w(i)]);
  }
  const at = (p, s) => [x + (s * t) / 2, p[1], p[0]];
  for (let i = 0; i + 1 < n; i++) {
    const g = [0, L[i][1] - R[i][1], L[i][0] - R[i][0]], h = g.map((v) => -v);
    if (!skip.includes('l')) K.face(o, mat, at(L[i], -1), at(L[i], 1), at(L[i + 1], 1), at(L[i + 1], -1), g);
    if (!skip.includes('r')) K.face(o, mat, at(R[i], -1), at(R[i], 1), at(R[i + 1], 1), at(R[i + 1], -1), h);
    for (const s of [1, -1]) if (!skip.includes(s > 0 ? '+' : '-')) K.face(o, mat, at(L[i], s), at(R[i], s), at(R[i + 1], s), at(L[i + 1], s), [s, 0, 0]);
  }
}
/** The round boss of a scroll at [z, y]: n sides, its outer face (side s) a flat cone that catches the light, the inner one flat. */
export function boss(o, mat, [z, y], r, t, x, s, n = 6, inner = true) {
  o.put([x, y, z], [0, (s * Math.PI) / 2, 0], () => {
    const C = K.circle(r, n, Math.PI / n).map(([a, b]) => [a, -b]), f = t / 2;
    for (let i = 0; i < n; i++) { const p = C[i], q = C[(i + 1) % n]; o.quad(mat, [...p, -f], [...q, -f], [...q, f], [...p, f]); }
    for (let i = 0; i < n; i += 2) { const p = C[i], q = C[(i + 1) % n], w = C[(i + 2) % n]; o.quad(mat, [0, 0, f + r * 0.3], [...p, f], [...q, f], [...w, f]); }
    if (inner) o.poly(mat, C.map((p) => [...p, -f]).reverse());
  });
}
/** A slat along x: middle [z, y] of its top (or front) face, `lean` how far that face is turned up from the front (0) to
 *  the sky (90 degrees); w wide, t thick. sides: of 'f' its face, 'b' back, 'u' upper edge, 'd' lower edge. */
export function slat(o, mat, L, [z, y], lean, w, t, sides = 'fub', x = 0) {
  o.put([x, y, z], [-lean, 0, 0], () => {
    const a = L / 2, h = w / 2, q = (...p) => o.quad(mat, ...p);
    if (sides.includes('f')) q([-a, -h, 0], [a, -h, 0], [a, h, 0], [-a, h, 0]);
    if (sides.includes('b')) q([a, -h, -t], [-a, -h, -t], [-a, h, -t], [a, h, -t]);
    if (sides.includes('u')) q([-a, h, 0], [a, h, 0], [a, h, -t], [-a, h, -t]);
    if (sides.includes('d')) q([-a, -h, -t], [a, -h, -t], [a, -h, 0], [-a, -h, 0]);
  });
}
// the line of the slats' faces: five in the seat (from the back forward), five in the back (from below up)
const LEAN = 0.24, UP = [Math.sin(LEAN), Math.cos(LEAN)], PITCH = 0.077, SLAT = 0.065;
const seatAt = (i) => { const z = -0.128 + i * PITCH; return { p: [z, [0.434, 0.429, 0.431, 0.438, 0.443][i]], lean: Math.PI / 2 - [0.1, 0.02, -0.06, -0.08, 0.1][i] }; };
const backAt = (i) => { const s = 0.055 + i * PITCH; return { p: [-0.158 - UP[0] * s, 0.436 + UP[1] * s], lean: LEAN }; };
const R = { top: [-0.268, 0.787], front: [0.262, 0.413], low: [-0.012, 0.192] };

/** opts: slats { seat: [mat...], back: [mat...] } ('' for a lost one); iron: its material; grade; screws; mid: the strap in the middle. */
export function ironBench(o, len, { iron = 'bench_iron_iron', slats, grade = 'close', strap = len > 2, screws = 'galvanised' }) {
  const E = len / 2 - 0.022, S = len - 0.07, seat = (i) => slats.seat[i % slats.seat.length], back = (i) => slats.back[i % slats.back.length];
  if (grade === 'far') { // two dark ends, a brown bar and a leaning board
    const m = seat(0), c = back(2);
    o.quad(m, [-E, 0.4, 0.26], [E, 0.4, 0.26], [E, 0.445, 0.25], [-E, 0.445, 0.25]); o.quad(m, [-E, 0.445, 0.25], [E, 0.445, 0.25], [E, 0.435, -0.16], [-E, 0.435, -0.16]);
    o.quad(c, [-E, 0.44, -0.16], [E, 0.44, -0.16], [E, 0.82, -0.255], [-E, 0.82, -0.255]); o.quad(c, [E, 0.4, -0.18], [-E, 0.4, -0.18], [-E, 0.82, -0.28], [E, 0.82, -0.28]);
    for (const s of [-1, 1]) rib(o, iron, [[-0.2, 0], [-0.27, 0.83]], 0.06, 0.06, s * E, s > 0 ? '-' : '+');
    for (const s of [-1, 1]) o.quad(iron, [s * E - 0.03, 0, 0.26], [s * E + 0.03, 0, 0.26], [s * E + 0.03, 0.62, 0.22], [s * E - 0.03, 0.62, 0.22]);
    return;
  }
  const mid = grade === 'mid', fine = grade === 'close';
  if (mid) {
    const m = seat(1), c = back(1);
    for (const [a, b] of [[-0.165, 0.03], [0.045, 0.25]]) o.quad(m, [-S / 2, 0.434, b], [S / 2, 0.434, b], [S / 2, 0.434, a], [-S / 2, 0.434, a]);
    o.quad(m, [-S / 2, 0.405, 0.252], [S / 2, 0.405, 0.252], [S / 2, 0.44, 0.252], [-S / 2, 0.44, 0.252]);
    for (const [a, b] of [[0.02, 0.2], [0.214, 0.396]]) slat(o, back(a > 0.1 ? 3 : 1), S, [-0.158 - UP[0] * (a + b) / 2, 0.436 + UP[1] * (a + b) / 2], LEAN, b - a, 0.022, a > 0.1 ? 'fbu' : 'fb');
  } else {
    for (let i = 0; i < 5; i++) { const { p, lean } = seatAt(i); if (seat(i)) slat(o, seat(i), len - 0.012, p, lean, SLAT, 0.022, i === 4 ? 'fd' : fine ? 'fd' : 'f'); }
    for (let i = 0; i < 5; i++) { const { p, lean } = backAt(i); if (back(i)) slat(o, back(i), S, p, lean, SLAT, 0.022, fine || i === 4 ? 'fub' : 'fb'); }
  }
  for (const s of [-1, 1]) {
    const x = s * E, t = mid ? 0.04 : 0.036, out = s > 0 ? '-' : '+';
    // back leg and back in one sweep, the seat rail, the front leg, the arch between the feet, the arm
    if (mid) {
      rib(o, iron, [[-0.262, 0], [-0.183, 0.4], [-0.268, 0.825]], [0.045, 0.06, 0.055], t, x);
      rib(o, iron, [[0.272, 0], [0.222, 0.24], [0.265, 0.45]], 0.045, t, x);
      rib(o, iron, [[-0.21, 0.6], [0.16, 0.638], [0.225, 0.47]], 0.03, t, x, 'r');
      continue;
    }
    rib(o, iron, fine ? [[-0.268, 0], [-0.205, 0.17], [-0.18, 0.4], [-0.202, 0.53], R.top] : [[-0.268, 0], [-0.2, 0.19], [-0.18, 0.41], R.top], fine ? [0.05, 0.036, 0.055, 0.055, 0.045] : [0.05, 0.036, 0.055, 0.045], t, x);
    rib(o, iron, fine ? [[-0.18, 0.402], [0, 0.4], R.front] : [[-0.18, 0.402], R.front], 0.034, t, x, 'l');
    rib(o, iron, fine ? [[0.274, 0], [0.216, 0.17], [0.258, 0.4]] : [[0.274, 0], [0.216, 0.17], [0.258, 0.4]], [0.05, 0.036, 0.045], t, x);
    rib(o, iron, fine ? [[-0.238, 0.055], [-0.14, 0.166], R.low, [0.13, 0.166], [0.244, 0.055]] : [[-0.238, 0.05], R.low, [0.244, 0.05]], 0.026, t * 0.8, x, fine ? 'r' : 'r' + out);
    rib(o, iron, fine ? [[-0.212, 0.588], [-0.12, 0.6], [0.09, 0.644], [0.176, 0.616], [0.188, 0.535], [0.12, 0.45]] : [[-0.212, 0.588], [0.12, 0.64], [0.186, 0.56], [0.12, 0.45]], fine ? [0.034, 0.024, 0.026, 0.026, 0.024, 0.024] : 0.026, t, x, 'r');
    boss(o, iron, R.top, 0.043, 0.05, x, s);
    boss(o, iron, R.front, 0.036, 0.046, x, s, fine ? 6 : 4);
    if (fine) {
      boss(o, iron, R.low, 0.034, 0.042, x, s, 6, false);
      for (const z of [-0.285, 0.29]) o.quad(iron, [x - 0.03, 0.012, z + 0.028], [x + 0.03, 0.012, z + 0.028], [x + 0.03, 0.012, z - 0.028], [x - 0.03, 0.012, z - 0.028]);
    }
  }
  if (fine && screws) { // the heads that show: bright on the back of the back posts, dull in the seat
    const B = 0.006, dot = (p) => o.quad(screws, ...p);
    for (const s of [-1, 1]) {
      const x = s * E;
      for (let i = 0; i < 4; i++) { const k = 0.1 + i * 0.25, z = -0.202 - 0.066 * k - 0.0278, y = 0.53 + 0.257 * k - 0.007; dot([[x + B, y - B, z + B * 0.26], [x - B, y - B, z + B * 0.26], [x - B, y + B, z - B * 0.26], [x + B, y + B, z - B * 0.26]]); }
      for (const i of [0, 2, 4]) if (seat(i)) { const { p, lean } = seatAt(i); o.put([s * (S / 2 - 0.02), p[1], p[0]], [-lean, 0, 0], () => dot([[-B, -B, 0.0015], [B, -B, 0.0015], [B, B, 0.0015], [-B, B, 0.0015]])); }
    }
  }
  // the rod below, from arch to arch, and the strap that holds the long slats in the middle
  if (mid) for (const s of [-1, 1]) o.quad(iron, [-s * E, 0.18, 0], [s * E, 0.18, 0], [s * E, 0.205, -0.01], [-s * E, 0.205, -0.01]);
  else K.tube(o, iron, [[-E, R.low[1], R.low[0]], [E, R.low[1], R.low[0]]], 0.012, { n: fine ? 4 : 3, caps: '' });
  if (strap) {
    if (mid) { const z = (k) => -0.182 - UP[0] * k, y = (k) => 0.42 + UP[1] * k; o.quad(iron, [0.022, y(0), z(0)], [-0.022, y(0), z(0)], [-0.022, y(0.41), z(0.41)], [0.022, y(0.41), z(0.41)]); }
    else rib(o, iron, [[0.255, 0.412], [-0.13, 0.402], [-0.187, 0.44], [-0.187 - UP[0] * 0.37, 0.44 + UP[1] * 0.37]], 0.014, 0.036, 0, fine ? '' : '+-');
  }
}
const plain = (v) => { const m = WOODS[v >> 1] ?? WOODS[0]; return { seat: [m], back: [m] }; };
export const types = { bench: { size: 0.5, solid: (it) => [LENGTH[it.v & 1] / 2, 0.3, HIGH],
  mid(o, v) { ironBench(o, LENGTH[v & 1], { slats: plain(v), grade: 'mid' }); },
  far(o, v) { ironBench(o, LENGTH[v & 1], { slats: plain(v), grade: 'far' }); },
} };
/** Mostly weathered brown, a third gone grey, some newer and reddish. */
export const woodOf = (P, p) => { const k = P.hash01(Math.round(p.x * 4), Math.round(p.z * 4), 7); return k < 0.5 ? 0 : k < 0.85 ? 1 : 2; };

export function place(P) {
  for (const p of P.places?.benches ?? []) P.addBox('bench', p.x, p.z, p.h + Math.PI, 0, 1.8, 0.6, { plaza: true });
  placeBenches(P, 'iron', (p, ring) => {
    const w = 2 * woodOf(P, p), short = { t: 'bench', v: w, w: 1.88, d: 0.61 };
    return !ring && P.hash01(Math.round(p.x), Math.round(p.z), 3) < 0.35 ? [{ t: 'bench', v: w + 1, w: 2.48, d: 0.61 }, short] : [short];
  });
}
/** Four benches round one tree (or one middle) sit with their backs to it: that middle, or null. */
function ringOf(P, p) {
  const all = P.R.benches, T = P.R.trees ?? [];
  let best = null, bd = 2.4;
  for (const t of T) { const d = Math.hypot(t.x - p.x, t.z - p.z); if (d < bd && d > 0.6 && all.filter((b) => Math.hypot(b.x - t.x, b.z - t.z) < 2.4).length >= 3) { bd = d; best = t; } }
  if (best) return best;
  const g = all.filter((b) => Math.hypot(b.x - p.x, b.z - p.z) < 3.8); if (g.length !== 4) return null;
  const c = { x: g.reduce((s, b) => s + b.x, 0) / 4, z: g.reduce((s, b) => s + b.z, 0) / 4 };
  return g.every((b) => { const d = Math.hypot(b.x - c.x, b.z - c.z); return d > 1 && d < 2.4; }) ? c : null;
}
/** Which way a bench at (x, z) looks: as recorded; away from the tree it stands round; on the north side of the avenue away
 *  from the road (the study); else to the walking line. */
export function lookOf(P, p, ring, x, z) {
  if (Math.hypot(x + 118.7, z + 61.7) < 2.5) return 5.33; // the walk it would look at lies behind a low wall (tools/streets/alleys.json)
  if (p.dir !== null && p.dir !== undefined) return p.dir;
  if (ring) return P.headingOf(x - ring.x, z - ring.z);
  const s = P.street(x, z); if (s && s.d < 4.5 && s.z > z && P.commAve(x, z)) return P.facing(x, z);
  const w = P.walk(x, z); return w && w.d < 9 && w.d > 0.05 ? P.headingOf(w.x - x, w.z - z) : P.facing(x, z);
}
/** Recorded benches of one kind (bench_others.js benchKind); give(p, ring) lists what may stand there, first choice first: { t, v, w, d }. */
export function placeBenches(P, kind, give) {
  for (const p of P.R?.benches ?? []) {
    if (benchKind(P, p) !== kind || (P.places?.benches ?? []).some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 1.5)) continue;
    P.tally('bench', settleBench(P, p, give(p, ringOf(P, p)), ringOf(P, p)));
  }
}
/** Put the first of `list` that finds room within `reach` of p. */
export function settleBench(P, p, list, ring = null, reach = 2.2) {
  for (const far of [Math.min(0.8, reach), reach]) for (const g of list) for (let d = 0; d <= far + 1e-9; d += 0.2) for (let k = 0; k < (d ? 16 : 1); k++) {
    const x = p.x + Math.cos((k * Math.PI) / 8) * d, z = p.z + Math.sin((k * Math.PI) / 8) * d, h = p.h ?? lookOf(P, p, ring, x, z);
    if (P.room(x, z, h, g.w, g.d, { soft: true })) { P.addBox(g.t, x, z, h, g.v, g.w, g.d); return { x, z, d }; }
  }
  return null;
}
