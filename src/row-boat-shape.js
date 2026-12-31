// What there is to see of the rowing: the boat, its oars, the buoys of the 400 metres and the board at each landing. Built with the kit of
// src/streets/mesh-kit.js. boatShape() and oarShape() are meshes of their own (they move): the boat's bow to +x, the rower's seat at 0, the
// water at y 0; an oar lies along +x, its rowlock at 0, the blade upright. Buoys and boards lie in the river's one batch.
import { FIN } from './streets/mesh-kit.js';
import { WATER_LOW } from './streets/water-light.js';
import { LETTERS, textWidth } from './print-letters.js';
import { BOAT } from './rowing.js';
import { landY } from './land.js';

const WOOD = 0x9a6b3c, LIGHT = 0xb98a54, DARK = 0x5c3d22, HULL = 0xe9e4d4, STRIPE = 0x1f4f57, OCHRE = 0xffc65c;
/** Stations from the stern to the bow: u, half width and height of the rail, the keel. */
const S = [[-2.85, 0.4, 0.5, -0.02], [-2.3, 0.55, 0.46, -0.08], [-1.5, 0.66, 0.42, -0.12], [-0.6, 0.71, 0.4, -0.13], [0.3, 0.7, 0.4, -0.13], [1.1, 0.61, 0.42, -0.12], [1.8, 0.43, 0.47, -0.1], [2.3, 0.22, 0.53, -0.05], [2.65, 0.015, 0.6, 0.02]];
/** A plank's edge between rail and keel: how far down, how far out amidships and at the ends. */
const RIB = [[0, 1, 1], [0.27, 0.985, 0.93], [0.52, 0.9, 0.76], [0.77, 0.66, 0.48], [1, 0.05, 0.04]];
const at = ([u, w, h, k], [d, mid, end], thin = 0) => { const t = Math.min(1, Math.abs(u) / 2.65) ** 3; return [u, h + (k - h) * d, Math.max(0.004, w * (mid + (end - mid) * t) - thin)]; };

/** The hull with its floor, seats and foot board. */
export function boatShape(K) {
  K.tier = 'main'; const last = S.length - 1;
  for (let i = 0; i < last; i++) for (let r = 0; r + 1 < RIB.length; r++) for (const e of [-1, 1]) {
    const P = (s, q, thin) => { const [u, y, v] = at(S[s], RIB[q], thin); return [u, y, v * e]; };
    const face = (a, b, c, d) => (e > 0 ? K.quad(a, b, c, d) : K.quad(d, c, b, a));
    K.fin = FIN.plain; K.col = r === 0 ? STRIPE : r % 2 ? HULL : 0xdfd9c7; face(P(i, r + 1, r * 0.004), P(i + 1, r + 1, r * 0.004), P(i + 1, r, r * 0.004), P(i, r, r * 0.004)); // outside, plank by plank
    if (S[i][2] + (S[i][3] - S[i][2]) * RIB[r][0] < BOAT.floor) continue; // (under the floor)
    K.fin = FIN.wood; K.col = r % 2 ? 0xa87a48 : LIGHT; face(P(i, r, 0.03), P(i + 1, r, 0.03), P(i + 1, r + 1, 0.03), P(i, r + 1, 0.03));
  }
  const rail = S.map(([u, w, h]) => [u, h + 0.012, w - 0.012]); K.fin = FIN.wood; K.col = DARK;
  for (let i = 0; i < last; i++) for (const e of [-1, 1]) K.beam([rail[i][0] - 0.01, rail[i][1], rail[i][2] * e], [rail[i + 1][0] + 0.01, rail[i + 1][1], rail[i + 1][2] * e], 0.055, 0.045, i === 0);
  { // the flat stern, from both sides, and the stem
    const b = RIB.map((r) => at(S[0], r)); K.fin = FIN.wood; K.col = WOOD;
    for (let r = 0; r + 1 < b.length; r++) K.sheet([b[r + 1][0], b[r + 1][1], -b[r + 1][2]], [b[r + 1][0], b[r + 1][1], b[r + 1][2]], [b[r][0], b[r][1], b[r][2]], [b[r][0], b[r][1], -b[r][2]]);
    K.col = DARK; K.beam([-2.85, 0.51, -0.4], [-2.85, 0.51, 0.4], 0.05, 0.05, true); K.beam([2.6, -0.1, 0], [2.68, 0.68, 0], 0.06, 0.07, true);
  }
  // the floor boards, end to end over the water, and the ribs up the sides
  const wide = (u, y) => { let i = 0; while (i + 2 < S.length && S[i + 1][0] < u) i++; const k = (u - S[i][0]) / (S[i + 1][0] - S[i][0]), v = (s) => { let r = 0; while (r + 2 < RIB.length && at(S[s], RIB[r + 1])[1] > y) r++; const a = at(S[s], RIB[r], 0.03), b = at(S[s], RIB[r + 1], 0.03); return a[2] + (b[2] - a[2]) * Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1]))); }; return v(i) * (1 - k) + v(i + 1) * k; };
  const F = [-2.84, -2.3, -1.5, -0.6, 0.3, 1.1, 1.8, 2.3, 2.62], fy = BOAT.floor; K.fin = FIN.wood;
  for (let i = 0; i + 1 < F.length; i++) { const a = F[i], b = F[i + 1], A = wide(a, fy) + 0.02, B = wide(b, fy) + 0.02; for (let n = 0; n < 4; n++) { const p = -1 + n / 2, q = p + 0.5; K.col = n % 2 ? 0x8d6a44 : 0x9a764e; K.quad([a, fy, A * q], [b, fy, B * q], [b, fy, B * p], [a, fy, A * p]); } }
  K.col = 0x8a5f34; for (const u of [-1.95, -1.05, 0.5, 0.95, 1.6]) for (const e of [-1, 1]) K.beam([u, fy, (wide(u, fy) - 0.005) * e], [u, 0.4, (wide(u, 0.4) - 0.005) * e], 0.04, 0.03);
  // seats: the rower's, one in the stern to lean back in, one in the bow
  const seat = (u, l, y, c) => { K.col = c; K.box([u, y - 0.018, 0], [l, 0.018, wide(u, y) - 0.015], [1, 0]); };
  seat(0.02, 0.13, BOAT.seat, WOOD); seat(1.32, 0.13, BOAT.seat, WOOD); seat(-2.42, 0.3, BOAT.seat, LIGHT);
  K.col = WOOD; K.beam([-2.74, BOAT.seat, 0], [-2.8, 0.66, 0], 0.62, 0.03, true); // its back
  K.fin = FIN.plain; K.col = STRIPE; K.box([-2.4, BOAT.seat + 0.03, 0], [0.24, 0.03, 0.4], [1, 0], 'b');
  K.fin = FIN.wood; K.col = DARK; K.beam([-0.72, 0.09, 0], [-0.86, 0.32, 0], 0.62, 0.025, true); // where the feet push
  for (const e of [-1, 1]) { // the rowlocks
    const { u, v } = BOAT.lock; K.fin = FIN.wood; K.col = DARK; K.box([u, 0.435, (v - 0.005) * e], [0.13, 0.022, 0.035], [1, 0], 'b'); K.fin = FIN.steel; K.col = 0xb08d4f;
    for (const d of [-1, 1]) K.beam([u + 0.02 * d, 0.45, v * e], [u + 0.045 * d, 0.56, v * e], 0.018, 0.018, true);
  }
  K.fin = FIN.steel; K.col = 0xb08d4f; K.box([2.52, 0.6, 0], [0.05, 0.014, 0.02], [1, 0]);
  return K;
}

export function oarShape(K) {
  const { inboard: a, outboard: b, blade: l } = BOAT; K.tier = 'main'; K.fin = FIN.wood; K.col = 0xc99b62;
  K.tube([-a + 0.2, 0, 0], [b - l + 0.03, 0, 0], 0.024, 6, 0.019); K.fin = FIN.plain; K.col = 0x2c2a28; K.tube([-a - 0.05, 0, 0], [-a + 0.2, 0, 0], 0.018, 6);
  K.col = 0x6a4a2c; K.tube([-0.07, 0, 0], [0.07, 0, 0], 0.031, 6); // the leather
  for (const [u, r, col] of [[-a - 0.05, 0.018, 0x2c2a28], [-a + 0.2, 0.024, 0xc99b62]]) { K.col = col; const p = (i) => [u, Math.sin((i * Math.PI) / 3) * r, Math.cos((i * Math.PI) / 3) * r]; for (let i = 0; i < 6; i++) K.tri([u, 0, 0], p(i), p(i + 1)); } // closed towards him: he has both ends before his eyes
  const T = [[b - l, 0.02], [b - l * 0.72, 0.075], [b - 0.05, 0.095], [b, 0.08]]; K.fin = FIN.plain; // the blade, a little hollow, its end painted
  for (let i = 0; i + 1 < T.length; i++) for (const e of [-1, 1]) { const [u, h] = T[i], [v, k] = T[i + 1], z = 0.009 * e, q = [[u, -h, z], [v, -k, z], [v, k, z], [u, h, z]]; K.col = i ? STRIPE : 0xc99b62; if (e > 0) K.quad(...q); else K.quad(...q.reverse()); }
  K.col = OCHRE; for (const e of [-1, 1]) { const q = [[b - 0.16, -0.0885, 0.0105 * e], [b - 0.1, -0.0915, 0.0105 * e], [b - 0.1, 0.0915, 0.0105 * e], [b - 0.16, 0.0885, 0.0105 * e]]; if (e > 0) K.quad(...q); else K.quad(...q.reverse()); }
  return K;
}

/** Letters laid flat on an upright board: o its left foot as one reads, ax the way one reads [x, z], h high. */
function letters(K, text, o, ax, h, w = 0.15 * h) {
  let x = 0;
  for (const c of text) {
    const [wide, ...strokes] = LETTERS[c], W = wide * h, put = ([u, v]) => { const a = w / 2 + Math.min(1, Math.max(0, u)) * (W - w), y = h - w / 2 - Math.min(1, Math.max(0, v)) * (h - w); return [o[0] + ax[0] * (x + a), o[1] + y, o[2] + ax[1] * (x + a)]; };
    for (const s of strokes) { const p = (s[0] === 'o' ? [...s.slice(1), s[1]] : s).map(put); for (let i = 0; i + 1 < p.length; i++) bar(K, p[i], p[i + 1], ax, w); }
    x += W + 0.09 * h;
  }
}
/** A flat bar on an upright board, from p to q. */
function bar(K, p, q, ax, w) {
  let u = (q[0] - p[0]) * ax[0] + (q[2] - p[2]) * ax[1], v = q[1] - p[1]; const l = Math.hypot(u, v) || 1; u *= w / 2 / l; v *= w / 2 / l;
  const P = (b, along, off) => [b[0] + ax[0] * (u * along - v * off), b[1] + v * along + u * off, b[2] + ax[1] * (u * along - v * off)];
  K.quad(P(p, -1, -1), P(q, 1, -1), P(q, 1, 1), P(p, -1, 1));
}

/** The board at a landing: BOATS and two crossed oars, to be read from both sides. (x, z): its middle; ax: the way one reads from the front. */
export function board(K, x, z, ax) {
  const g = landY(x, z), n = [-ax[1], ax[0]], y = g + 1.72, W = 0.62, H = 0.36; K.tier = 'mid'; K.fin = FIN.wood; K.col = 0x3a2c20;
  for (const e of [-1, 1]) K.box([x + ax[0] * (W - 0.07) * e, g + 1.1, z + ax[1] * (W - 0.07) * e], [0.045, 1.12, 0.045], ax, 'b');
  K.fin = FIN.plain; K.col = STRIPE; K.box([x, y, z], [W, H, 0.055], ax); K.col = 0xd9d2c0; for (const e of [-1, 1]) K.box([x, y + H * e, z], [W + 0.015, 0.014, 0.065], ax);
  for (const e of [-1, 1]) {
    const a = [ax[0] * e, ax[1] * e], f = (u, v) => [x + a[0] * u + n[0] * 0.058 * e, y + v, z + a[1] * u + n[1] * 0.058 * e], h = 0.25, w = textWidth('BOATS', h); K.tier = 'mid'; K.col = 0xfbf6e9;
    letters(K, 'BOATS', f(-w / 2, -0.27), a, h); K.col = OCHRE;
    for (const s of [-1, 1]) { bar(K, f(-0.3 * s, 0.03), f(0.17 * s, 0.24), a, 0.028); bar(K, f(0.17 * s, 0.24), f(0.33 * s, 0.31), a, 0.07); }
  }
}

/** A buoy of the 400 metres: with a flag at the ends (pole and flag are drawn from far off, the buoy near by), a small one between. */
export function buoy(K, x, z, big) {
  const y = WATER_LOW; K.tier = 'mid'; K.fin = FIN.plain; K.col = big ? 0xd9542b : OCHRE;
  if (!big) { K.lathe(x, y - 0.12, z, [[0.24, 0], [0.29, 0.16], [0.2, 0.36], [0, 0.42]], 8); return; }
  K.lathe(x, y - 0.15, z, [[0.42, 0], [0.48, 0.28], [0.34, 0.6], [0.05, 0.72]], 9); K.col = 0xf4efe2; K.lathe(x, y + 0.08, z, [[0.487, 0], [0.475, 0.1]], 9);
  K.tier = 'main'; K.col = 0x2b3034; K.beam([x, y + 0.5, z], [x, y + 2.5, z], 0.06, 0.06); K.col = OCHRE; K.sheet([x + 0.03, y + 1.95, z], [x + 0.75, y + 2.16, z + 0.12], [x + 0.75, y + 2.24, z + 0.12], [x + 0.03, y + 2.45, z]);
}
