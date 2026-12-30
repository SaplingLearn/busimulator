// Rounded, closed shapes with smooth normals for the animals of the encounters, written into the Parts of src/happenings/kit.js
// (one batch, one material with everything else there; no shader of their own). All of it runs once, when a scene is set up.
//   loft(p, stations, { n, rings, color, at, yaw, pitch, roll, side })
//     stations: [f, y, w, up, down] from back to front: how far forward, how high, half the width, half the height above and
//     below the middle; between them everything is smooth, and an end with w = 0 is closed and round.
//     cap 'a', 'b': the first or last part is half an egg, on which the next piece can turn
//     n round the ring, rings along it (both fewer for the simple shape: q(p))
//     color: a hex, or (x, y, f, up, k) -> a hex: the place in the shape's own frame, how far the skin looks up (-1..1), k 0..1 along
//     turn: at the very end round the axis from back to front (the feathers of a wheel)
//     at [x, y, f], yaw, pitch, roll: the shape is turned and put there. pitch PI/2: it points up, -PI/2: down.
// The front of an animal is -z, so f = -z.
import * as THREE from 'three';

const _c = new THREE.Color(), _m = new THREE.Matrix4(), _t = new THREE.Matrix4(), _e = new THREE.Euler();
export const PI = Math.PI;
/** The simple shape for afar is made with p.simple: fewer rings, fewer corners. */
const q = (p, n, least) => (p.simple ? Math.max(least, Math.round(n * 0.45)) : n);
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const soft = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** From colour a to colour b, t 0..1. */
export const mix = (a, b, t) => { t = clamp(t); const f = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t); return (f(16) << 16) | (f(8) << 8) | f(0); };

/** Values of the stations at s (0 .. their number less one): monotone and smooth. */
function between(st, s) {
  const n = st.length - 1, i = Math.min(n - 1, Math.floor(s)), t = s - i, t2 = t * t, t3 = t2 * t;
  return st[i].map((v, k) => {
    const d = st[i + 1][k] - v, slope = (j) => { if (j <= 0) return st[1][k] - st[0][k]; if (j >= n) return st[n][k] - st[n - 1][k]; const a = st[j][k] - st[j - 1][k], b = st[j + 1][k] - st[j][k]; return a * b <= 0 ? 0 : (2 * a * b) / (a + b); };
    // (a closed end is round: the widths leave it like a circle, not like a cone)
    const w = k > 1 ? (i === 0 && st[0][2] === 0 ? 0 : i === n - 1 && st[n][2] === 0 ? 1 : -1) : -1;
    if (w === 0) return v + d * Math.sqrt(1 - (1 - t) * (1 - t)); if (w === 1) return v + d * (1 - Math.sqrt(Math.max(0, 1 - t * t)));
    return v + (3 * t2 - 2 * t3) * d + (t3 - 2 * t2 + t) * slope(i) + (t3 - t2) * slope(i + 1);
  });
}

export function loft(p, st, { n = 10, rings = (st.length - 1) * 2, color = 0x888888, at = [0, 0, 0], yaw = 0, pitch = 0, roll = 0, flat = null, turn = 0, cap = '' } = {}) {
  n = q(p, n, 4); rings = q(p, rings, Math.min(rings, 2));
  const last = st.length - 1, P = [], N = [], K = [], ca = cap.includes('a') ? 1 : 0, cb = cap.includes('b') ? 1 : 0, half = n > 11 && !p.simple ? 3 : 2;
  // a cap is half an egg on the ring where the next piece begins: bent or not, the two make one skin
  const end = (v, tip, c, s) => { const m = Math.sin(c), g = Math.cos(c), d = Math.abs(tip[0] - v[0]) || 1e-6, row = [], nor = []; for (let k = 0; k < n; k++) { const t = (k / n) * 2 * PI, sn = Math.sin(t), cs = Math.cos(t), h = sn > 0 ? v[3] : v[4]; row.push([cs * v[2] * m, v[1] + (tip[1] - v[1]) * g + sn * h * m, -(v[0] + s * d * g)]); const x = (cs * m) / v[2], y = (sn * m) / h, z = (-s * g) / d, L = Math.hypot(x, y, z) || 1; nor.push([x / L, y / L, z / L]); } P.push(row); N.push(nor); };
  if (ca) for (let i = 0; i < half; i++) { end(st[1], st[0], (i / half) * PI / 2, -1); K.push(0); }
  const first = P.length;
  for (let i = 0; i <= rings; i++) {
    const s = ca + ((last - ca - cb) * i) / rings, v = between(st, s), a = between(st, Math.max(ca, s - 0.02)), b = between(st, Math.min(last - cb, s + 0.02)), L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, cf = (b[0] - a[0]) / L, cy = (b[1] - a[1]) / L, row = [];
    for (let k = 0; k < n; k++) { const t = (k / n) * 2 * PI, sn = Math.sin(t), h = sn * (sn > 0 ? v[3] : v[4]); let y = v[1] + cf * h; if (flat !== null) y = Math.max(flat, y); row.push([Math.cos(t) * v[2], y, -(v[0] - cy * h)]); }
    P.push(row); K.push(s / last);
  }
  // normals: from the neighbours along and round; at a closed end straight on
  for (let i = first; i <= first + rings; i++) N.push(P[i].map((c, k) => {
    const row = P[i];
    if (Math.abs(row[0][0] - row[n >> 1][0]) < 1e-5) { const o = P[i === first ? i + 1 : i - 1], m = [0, 0, 0]; for (const w of o) for (let d = 0; d < 3; d++) m[d] += w[d] / n; const v = [c[0] - m[0], c[1] - m[1], c[2] - m[2]], L = Math.hypot(...v) || 1; return v.map((w) => w / L); }
    const a = P[Math.max(first, i - 1)][k], b = P[Math.min(first + rings, i + 1)][k], l = row[(k + n - 1) % n], r = row[(k + 1) % n];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = r[0] - l[0], vy = r[1] - l[1], vz = r[2] - l[2];
    const x = vy * uz - vz * uy, y = vz * ux - vx * uz, z = vx * uy - vy * ux, L = Math.hypot(x, y, z) || 1; return [-x / L, -y / L, -z / L];
  }));
  if (cb) for (let i = half - 1; i >= 0; i--) { end(st[last - 1], st[last], (i / half) * PI / 2, 1); K.push(1); }
  rings = P.length - 1;
  const col = P.map((row, i) => row.map((c, k) => { _c.setHex(typeof color === 'function' ? color(c[0], c[1], -c[2], N[i][k][1], K[i]) : color); return [_c.r, _c.g, _c.b]; }));
  _m.makeRotationFromEuler(_e.set(pitch, yaw, roll, 'YXZ')); if (turn) _m.premultiply(_t.makeRotationZ(turn)); const E = _m.elements, [pu, pv] = p.lay.plain;
  const put = (i, k) => {
    const c = P[i][k], m = N[i][k], w = col[i][k];
    p.pos.push(E[0] * c[0] + E[4] * c[1] + E[8] * c[2] + at[0], E[1] * c[0] + E[5] * c[1] + E[9] * c[2] + at[1], E[2] * c[0] + E[6] * c[1] + E[10] * c[2] - at[2]);
    p.nor.push(E[0] * m[0] + E[4] * m[1] + E[8] * m[2], E[1] * m[0] + E[5] * m[1] + E[9] * m[2], E[2] * m[0] + E[6] * m[1] + E[10] * m[2]);
    p.col.push(w[0], w[1], w[2], 1); p.uv.push(pu, pv);
  };
  const same = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) < 1e-6;
  for (let i = 0; i < rings; i++) for (let k = 0; k < n; k++) {
    const l = (k + 1) % n;
    if (!same(P[i][k], P[i][l])) { put(i, k); put(i + 1, l); put(i, l); }
    if (!same(P[i + 1][k], P[i + 1][l])) { put(i, k); put(i + 1, k); put(i + 1, l); }
  }
}
/** A square of a skin whose corners [place, normal] and colours are known; against the clock from outside. */
export function smooth(p, a, b, c, d, [ca, cb, cc, cd]) {
  const [pu, pv] = p.lay.plain, put = (v, h) => { const n = v[1], L = Math.hypot(n[0], n[1], n[2]) || 1; _c.setHex(h); p.pos.push(v[0][0], v[0][1], v[0][2]); p.nor.push(n[0] / L, n[1] / L, n[2] / L); p.col.push(_c.r, _c.g, _c.b, 1); p.uv.push(pu, pv); };
  put(a, ca); put(b, cb); put(c, cc); put(a, ca); put(c, cc); put(d, cd);
}
/** Something small and round. Half its length, width, height. */
export const egg = (p, x, y, f, l, w, h, color, o = {}) => loft(p, [[-l, 0, 0, 0, 0], [0, 0, w, h, h], [l, 0, 0, 0, 0]], { n: 6, rings: 4, color, at: [x, y, f], ...o });
/** A limb from the joint at 0 straight down L, with round ends: r0 above, r1 below, `belly` more behind in the upper half; wide: how much of it sideways. */
export function limb(p, L, r0, r1, color, { belly = 0, wide = 1, n = 6, rings = 2, cap = 'a' } = {}) {
  loft(p, [[-r0, 0, 0, 0, 0], [0, 0, r0 * wide, r0, r0 + belly * 0.6], [L * 0.38, 0, (r0 * 0.6 + r1 * 0.4) * wide, r0 * 0.62 + r1 * 0.38, r0 * 0.62 + r1 * 0.38 + belly], [L, 0, r1, r1, r1], ...(cap.includes('b') ? [[L + r1, 0, 0, 0, 0]] : [])], { n, rings, color, cap, pitch: -PI / 2 });
}
/** An eye with its glint. */
export function eye(p, x, y, f, r, color, pupil = 0x14110f) {
  egg(p, x, y, f, r, r * 0.72, r, color, { n: 6, rings: 4 }); if (p.simple) return;
  if (pupil !== color) egg(p, x + Math.sign(x) * r * 0.36, y, f + r * 0.5, r * 0.52, r * 0.42, r * 0.66, pupil, { n: 6, rings: 3 });
  egg(p, x + Math.sign(x) * r * 0.42, y + r * 0.42, f + r * 0.62, r * 0.24, r * 0.26, r * 0.24, 0xffffff, { n: 4, rings: 2 });
}
/** An ear like a leaf, standing at (x, y, f): w half as wide, h high, inside another colour. */
export function ear(p, x, y, f, w, h, outer, inner, { turn = 0, lean = 0, yaw = 0, round = 0.35 } = {}) {
  loft(p, [[-w * 0.5, 0, 0, 0, 0], [0, 0, w, w * 0.45, w * 0.1], [h * round, 0, w * 0.92, w * 0.3, 0.001], [h * 0.72, 0, w * 0.55, w * 0.16, 0.001], [h, 0, 0, 0, 0]], { n: 6, rings: 4, at: [x, y, f], pitch: PI / 2 + lean, turn, yaw, color: (a, b, c, up) => (up < -0.35 && Math.abs(a) < w * 0.6 && c < h * 0.8 ? inner : outer) });
}
/** A flat blade (feather, web, toe): from (x, y, f), long, half as wide, thick, turned. */
export function blade(p, x, y, f, long, w, thick, color, o = {}) { loft(p, [[0, 0, w * 0.45, thick, thick], [long * 0.55, 0, w, thick, thick], [long * 0.88, 0, w * 0.75, thick, thick], [long, 0, 0, 0, 0]], { n: 4, rings: 3, color, at: [x, y, f], ...o }); }
