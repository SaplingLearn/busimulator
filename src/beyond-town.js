// The houses, the river's banks and the bridges of the town round the map (src/beyond.js), worked out from
// public/data/beyond.bin. No three.js here: src/beyond-worker.js does it off the main thread.
import earcut from 'three/src/extras/lib/earcut.js';
import { BAYS, ROOF, STYLE } from './beyond-kinds.js';
import { groupsOf, orderTriangles, packFacing } from './facing.js';
import { waterAt } from './streets/water-level.js';

/** m: nearer than `near` houses have their true outline and roof, small ones farther away than `low` and ordinary ones farther than `mid` are left out (there they are a few pixels in the haze); the grid's cell and sub-boxes are those of src/chunks.js. */
export const BEYOND = { near: 300, low: 750, mid: 1700, cell: 200, sub: 4, road: -0.15 };
const S = STYLE, R = ROOF, hyp = Math.hypot;
export const linear = (hex) => [hex >> 16, (hex >> 8) & 255, hex & 255].map((v) => { const c = v / 255; return Math.round(255 * (c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); });

/** Width of a bay and height of a storey (m), the colours a wall of this kind comes in (sRGB), and the colours of roofs. */
const WALLS = {
  [S.plain]: { bay: 0, up: 3, of: [0xa9a49a, 0x9a8f84, 0xb5ada0, 0x8d8f90] },
  [S.brick]: { bay: 2.8, up: 3.15, of: [0x955e4e, 0x84523f, 0x8a4a3c, 0xa06a52, 0x7d5446, 0x96705a, 0x6f4a40] },
  [S.brown]: { bay: 2.4, up: 3.4, of: [0x745242, 0x7c5a48, 0x68493c, 0x855f4a] },
  [S.wood]: { bay: 2.9, up: 2.95, of: [0xe9e6da, 0xcfd6dc, 0xb3bfa8, 0xa6b4c0, 0xb9b7ae, 0xc9b592, 0xd8c79a, 0x9c8468, 0xd9d3c2, 0x8fa0a4] },
  [S.buff]: { bay: 3.0, up: 3.1, of: [0xba9d7f, 0xc4ab8c, 0xad8f72, 0xc9b79c] },
  [S.pair]: { bay: 3.8, up: 3.1, of: [0xa5755e, 0x95634f, 0xb08a6c, 0x9a6a58] },
  [S.concrete]: { bay: 3.2, up: 3.3, of: [0xb3ada3, 0xa39d93, 0xc0b9ad, 0x9b958c] },
  [S.ribbon]: { bay: 3.6, up: 3.7, of: [0xa9a298, 0x8b6353, 0xb9b3a8, 0x84868a] },
  [S.glass]: { bay: 3.0, up: 3.8, of: [0x707c88, 0x66747c, 0x7c8890, 0x5f6b78] },
  [S.decks]: { bay: 5.0, up: 3.0, of: [0xbbab93, 0xb0aaa0] },
  [S.loft]: { bay: 4.2, up: 4.0, of: [0x9a6453, 0xbaa487, 0x8a5849, 0x7f6a5c] },
  [S.lime]: { bay: 3.4, up: 3.9, of: [0xcec5b2, 0xc2b9a6, 0xb8b0a0] },
  [S.shop]: { bay: 4.4, up: 4.4, of: [0x9a7f6a, 0xa9a49a, 0x8a5b4a, 0xb8ab94] },
};
const FLAT_ROOFS = [0x6d6c6a, 0x8d8a84, 0xa6a39c, 0x5c5b5a, 0xb9b6ae, 0x7b7873], PITCHED = [0x4d5053, 0x5a4f48, 0x444a4a, 0x6a5a50, 0x565a62];
const each = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, { ...v, of: v.of.map(linear) }]));

/** Triangles with everything a vertex of beyondMaterial() has. */
class Mass {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.wall = []; this.how = []; this.idx = []; }
  v(x, y, z, n, c, u = 0, s = 0, h = NONE) { this.pos.push(x, y, z); this.nor.push(n[0], n[1], n[2], 0); this.col.push(c[0], c[1], c[2], 255); this.wall.push(u, s); this.how.push(h[0], h[1], h[2], h[3]); return this.pos.length / 3 - 1; }
  /** a, b, c, d run round the face, seen from its front, against the clock. */
  quad(a, b, c, d, n, col) { const i = this.v(...a, n, col); this.v(...b, n, col); this.v(...c, n, col); this.v(...d, n, col); this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  tri(a, b, c, n, col) { const i = this.v(...a, n, col); this.v(...b, n, col); this.v(...c, n, col); this.idx.push(i, i + 1, i + 2); }
  /** The front of a wall from (ax, az) to (bx, bz), outside to the left of the way there seen from above with z down the page. */
  side(ax, az, bx, bz, y0, y1, c, bays, s0, s1, h) {
    const L = hyp(bx - ax, bz - az) || 1, n = [((bz - az) / L) * 127, 0, (-(bx - ax) / L) * 127], i = this.v(ax, y0, az, n, c, 0, s0, h);
    this.v(ax, y1, az, n, c, 0, s1, h); this.v(bx, y1, bz, n, c, bays, s1, h); this.v(bx, y0, bz, n, c, bays, s0, h);
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3);
  }
  lid(ring, y, c) {
    const faces = ring.length === 8 ? FOUR : earcut(ring), i = this.pos.length / 3;
    for (let k = 0; k < ring.length; k += 2) this.v(ring[k], y, ring[k + 1], UP, c);
    for (let k = 0; k < faces.length; k += 3) { const a = faces[k], b = faces[k + 1], d = faces[k + 2]; const s = (ring[b * 2] - ring[a * 2]) * (ring[d * 2 + 1] - ring[a * 2 + 1]) - (ring[d * 2] - ring[a * 2]) * (ring[b * 2 + 1] - ring[a * 2 + 1]); if (s > 0) this.idx.push(i + a, i + d, i + b); else this.idx.push(i + a, i + b, i + d); }
  }
  box(cx, cz, ux, uz, a, b, y0, y1, c, top = c) {
    const p = [[-a, -b], [a, -b], [a, b], [-a, b]].map(([s, t]) => [cx + ux * s - uz * t, cz + uz * s + ux * t]);
    for (let i = 0; i < 4; i++) { const q = p[i], r = p[(i + 1) % 4]; this.side(q[0], q[1], r[0], r[1], y0, y1, c, 0, 0, 0, NONE); }
    this.quad([p[0][0], y1, p[0][1]], [p[3][0], y1, p[3][1]], [p[2][0], y1, p[2][1]], [p[1][0], y1, p[1][1]], UP, top);
  }
}
const NONE = [0, 0, 0, 0], UP = [0, 127, 0], FOUR = [0, 1, 2, 0, 2, 3];

/** Outline with corners left out that are nearer than tol to the line without them. */
function simpler(p, tol) {
  let q = p;
  for (let go = true; go && q.length > 8;) {
    go = false; let best = tol, at = -1; const n = q.length;
    for (let i = 0; i < n; i += 2) {
      const ax = q[(i + n - 2) % n], az = q[(i + n - 1) % n], bx = q[(i + 2) % n], bz = q[(i + 3) % n], L = hyp(bx - ax, bz - az) || 1e-6, d = Math.abs((q[i] - ax) * (bz - az) - (q[i + 1] - az) * (bx - ax)) / L;
      if (d < best) { best = d; at = i; }
    }
    if (at >= 0) { q = [...q.slice(0, at), ...q.slice(at + 2)]; go = true; }
  }
  return q;
}
/** The outline from afar: the rectangle that it all but fills, else fewer corners. */
function plain(p, tol) {
  const q = simpler(p, tol); if (q.length <= 8) return q;
  const o = lying(q); let a = 0; for (let i = 0, n = q.length; i < n; i += 2) a += q[i] * q[(i + 3) % n] - q[(i + 2) % n] * q[i + 1]; a /= 2;
  if (!o || Math.abs(a) < o.A * (tol > 2 ? 0.72 : 0.8)) return q;
  const r = [[-1, -1], [1, -1], [1, 1], [-1, 1]].flatMap(([s, t]) => [o.x + o.ux * o.l * s - o.uz * o.w * t, o.z + o.uz * o.l * s + o.ux * o.w * t]); // (runs like the outlines: see side())
  return a > 0 ? r : [r[6], r[7], r[4], r[5], r[2], r[3], r[0], r[1]];
}
/** feet for the simpler outline q: a side has no wall (255) where the true outline p, feet has none beside it. */
function shared(p, feet, q) {
  if (!feet.includes(255)) return null;
  const n = p.length, m = q.length, out = new Uint8Array(m / 2);
  for (let i = 0; i < m; i += 2) {
    const ax = q[i], az = q[i + 1], bx = q[(i + 2) % m], bz = q[(i + 3) % m]; let all = true;
    for (const t of [0.2, 0.5, 0.8]) {
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t; let d0 = 1e9, at = 0;
      for (let k = 0; k < n; k += 2) { const ux = p[k], uz = p[k + 1], ex = p[(k + 2) % n] - ux, ez = p[(k + 3) % n] - uz, l = ex * ex + ez * ez || 1e-6, s = Math.max(0, Math.min(1, ((x - ux) * ex + (z - uz) * ez) / l)), d = (ux + ex * s - x) ** 2 + (uz + ez * s - z) ** 2; if (d < d0) { d0 = d; at = k / 2; } }
      if (feet[at] !== 255) { all = false; break; }
    }
    if (all) out[i / 2] = 255;
  }
  return out;
}
/** The smallest rectangle along one of the outline's own walls: middle, direction of the longer side, half length, half width. */
function lying(p) {
  let best = null;
  for (let i = 0, n = p.length; i < n; i += 2) {
    const ex = p[(i + 2) % n] - p[i], ez = p[(i + 3) % n] - p[i + 1], L = hyp(ex, ez); if (L < 1.5) continue; const ux = ex / L, uz = ez / L; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (let k = 0; k < n; k += 2) { const a = p[k] * ux + p[k + 1] * uz, b = -p[k] * uz + p[k + 1] * ux; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; }
    const A = (a1 - a0) * (b1 - b0); if (best && A >= best.A) continue; const a = (a0 + a1) / 2, b = (b0 + b1) / 2, l = (a1 - a0) / 2, w = (b1 - b0) / 2;
    best = l >= w ? { A, x: a * ux - b * uz, z: a * uz + b * ux, ux, uz, l, w } : { A, x: a * ux - b * uz, z: a * uz + b * ux, ux: -uz, uz: ux, l: w, w: l };
  }
  return best;
}

/** One house. p: its outline [x, z, ...]; fine: with its own roof and what stands on it. */
function house(M, W, p, feet, b, fine) {
  const K = W[b.style], n = p.length, c = K.of[(b.seed * 7 + (b.seed >> 3)) % K.of.length], pitched = b.roof !== R.flat, eave = pitched ? b.eave : b.high;
  const storeys = Math.max(1, Math.min(255, Math.round((eave - (b.style === S.shop ? 0 : 0.6)) / K.up))), how = [b.style, b.seed, storeys, Math.min(255, Math.round((eave / storeys) * 20))];
  for (let i = 0; i < n; i += 2) {
    const foot = feet ? feet[i / 2] : 0; if (foot === 255) continue;
    const ax = p[i], az = p[i + 1], bx = p[(i + 2) % n], bz = p[(i + 3) % n], L = hyp(bx - ax, bz - az); if (L < 0.25) continue;
    const bays = K.bay && L > K.bay * 0.62 ? Math.max(1, Math.round(L / K.bay)) : 0;
    M.side(ax, az, bx, bz, foot, eave, c, bays, (foot / eave) * storeys, storeys, how);
  }
  if (!pitched) {
    const t = FLAT[(b.seed * 5 + 3) % FLAT.length]; M.lid(p, eave, t);
    if (fine && b.style !== S.plain) { const o = lying(p); if (o && o.l * o.w > 60 && o.A * 4 > 0) { const u = ((b.seed % 7) / 7 - 0.5) * o.l * 0.8, x = o.x + o.ux * u, z = o.z + o.uz * u, a = Math.min(4.5, o.l * 0.28), d = Math.min(3, o.w * 0.34); if (inside(p, x, z)) M.box(x, z, o.ux, o.uz, a, d, eave, eave + 2.6, b.seed & 1 ? GREY : c, t); } }
    return;
  }
  const t = PITCH[(b.seed * 3 + 1) % PITCH.length], o = lying(p), top = b.high;
  if (b.roof === R.inset || !o) {
    const q = [], d = Math.min(2.4, (o?.w ?? 3) * 0.42); // moved in by d along the bisectors
    for (let i = 0; i < n; i += 2) { const e = (k) => { const x = p[(k + 2 + n) % n] - p[(k + n) % n], z = p[(k + 3 + n) % n] - p[(k + 1 + n) % n], L = hyp(x, z) || 1; return [-z / L, x / L]; }, a = e(i - 2), c2 = e(i); let mx = a[0] + c2[0], mz = a[1] + c2[1]; const l = hyp(mx, mz) || 1; mx /= l; mz /= l; const f = d / Math.max(0.5, mx * c2[0] + mz * c2[1]); q.push(p[i] + mx * f, p[i + 1] + mz * f); }
    for (let i = 0; i < n; i += 2) { const j = (i + 2) % n, L = hyp(p[j] - p[i], p[j + 1] - p[i + 1]); if (L < 0.25) continue; const h = top - eave, l = hyp(h, d); M.quad([p[i], eave, p[i + 1]], [q[i], top, q[i + 1]], [q[j], top, q[j + 1]], [p[j], eave, p[j + 1]], [((p[j + 1] - p[i + 1]) / L) * 127 * h / l, 127 * d / l, (-(p[j] - p[i]) / L) * 127 * h / l], t); }
    M.lid(q, top, t); return;
  }
  // over the rectangle that the house fills, with eaves
  const l = o.l + 0.35, w = o.w + 0.35, P = (s, r, y) => [o.x + o.ux * s - o.uz * r, y, o.z + o.uz * s + o.ux * r], drop = eave - 0.1, h = top - drop, ridge = b.roof === R.hip ? Math.max(0, l - w) : l, k = hyp(h, w), N = (s, u) => [(o.ux * s - o.uz * u), 0, (o.uz * s + o.ux * u)];
  for (const e of [-1, 1]) { const m = N(0, e), nn = [m[0] * 127 * h / k, 127 * w / k, m[2] * 127 * h / k], A = P(-e * l, e * w, drop), B = P(e * l, e * w, drop), C = P(e * ridge, 0, top), D = P(-e * ridge, 0, top); M.quad(A, B, C, D, nn, t); }
  for (const e of [-1, 1]) {
    const m = N(e, 0);
    if (b.roof === R.hip) M.tri(P(e * l, e * w, drop), P(e * l, -e * w, drop), P(e * ridge, 0, top), [m[0] * 127 * h / k, 127 * w / k, m[2] * 127 * h / k], t);
    else { const s = e * o.l; M.tri(P(s, e * o.w, eave), P(s, -e * o.w, eave), P(s, 0, top - 0.12), [m[0] * 127, 0, m[2] * 127], c); }
  }
  if (fine && b.seed % 3) { const [x, , z] = P(o.l * ((b.seed % 5) / 5 - 0.4), 0.3, 0); M.box(x, z, o.ux, o.uz, 0.45, 0.35, top - 1.2, top + 0.9, CHIMNEY); }
}
const inside = (p, x, z) => { let o = false; for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > z) !== (p[j + 1] > z) && x < ((p[j] - p[i]) * (z - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) o = !o; return o; };
const FLAT = FLAT_ROOFS.map(linear), PITCH = PITCHED.map(linear), GREY = linear(0x97968f), CHIMNEY = linear(0x7d4d3e);

/** Everything that stands: the parts of the batch. A step for every cell of the grid. */
export function* townSteps(A, meta, palette) {
  const mid = (b) => b.high < 17, low = (b, q) => b.high < 10.5 && Math.abs(q.reduce((a, v, i) => a + (i & 1 ? 0 : v * q[(i + 3) % q.length] - q[(i + 2) % q.length] * q[i + 1]), 0)) < 400; // under 200 square metres
  const W = each(WALLS), cells = new Map(), B = meta.bounds, cell = (x, z) => { const i = Math.floor(x / BEYOND.cell), j = Math.floor(z / BEYOND.cell), k = i * 4096 + j; if (!cells.has(k)) cells.set(k, { cell: [i, j], near: null, far: new Mass(), mid: new Mass(), low: new Mass() }); return cells.get(k); };
  let o = 0, last = null;
  for (let i = 0; i < A.counts.length; i++) {
    const n = A.counts[i], p = new Array(n * 2), feet = A.feet.subarray(o, o + n); for (let k = 0; k < n * 2; k++) p[k] = A.corners[o * 2 + k] / 10; o += n;
    let x = 0, z = 0; for (let k = 0; k < n * 2; k += 2) { x += p[k] / n; z += p[k + 1] / n; }
    const b = { style: A.style[i], roof: A.roof[i], seed: A.seed[i], high: A.high[i] / 10, eave: A.eaves[i] / 10 }, c = cell(x, z), out = Math.max(B.minX - x, x - B.maxX, B.minZ - z, z - B.maxZ);
    if (out < BEYOND.near + BEYOND.cell) house(c.near ??= new Mass(), W, p, feet, b, true); // nobody gets nearer than the edge
    const q = plain(p, out > 450 ? 2.6 : 1.6); house(low(b, q) ? c.low : mid(b) ? c.mid : c.far, W, q, q.length === p.length ? feet : shared(p, feet, q), b, false);
    if (last !== c) { if (last) yield; last = c; }
  }
  // the banks of the river: a wall of stone or a slope of stones into the water, and what carries the streets over it
  const stone = linear(0x9c968a), rocks = linear(0x77746a), road = linear(palette.road), walk = linear(palette.sidewalk), side = linear(0xa39d92), rail = linear(0x7f857f);
  for (let i = 0; i < A.banks.length; i += 4) {
    const [ax, az, bx, bz] = A.banks.subarray(i, i + 4).map((v) => v), M = cell((ax + bx) / 20, (az + bz) / 20), L = hyp(bx - ax, bz - az) || 1, nx = -(bz - az) / L, nz = (bx - ax) / L;
    const low = waterAt((az + bz) / 20) - 0.45, d = hyp(2.5, low) / 127;
    for (const m of [M.near ??= new Mass(), M.far]) m.quad([bx / 10 - nx * 0.6, 0, bz / 10 - nz * 0.6], [ax / 10 - nx * 0.6, 0, az / 10 - nz * 0.6], [ax / 10 + nx * 1.9, low, az / 10 + nz * 1.9], [bx / 10 + nx * 1.9, low, bz / 10 + nz * 1.9], [(nx * -low) / d, 2.5 / d, (nz * -low) / d], i % 3 ? rocks : stone);
  }
  for (let i = 0; i < A.spans.length; i += 6) {
    const [ax, az, bx, bz, w, all] = Array.from(A.spans.subarray(i, i + 6), (v) => v / 10), L = hyp(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L, x = (ax + bx) / 2, z = (az + bz) / 2, M = cell(x, z), h = L / 2 + 5, hw = all / 2, foot = (hw - w / 2) / 2;
    for (const m of [M.near ??= new Mass(), M.far]) {
      m.box(x, z, ux, uz, h, hw, -0.75, BEYOND.road, side, road);
      for (const e of [-1, 1]) { const cx = x - uz * e * (hw - foot), cz = z + ux * e * (hw - foot); m.box(cx, cz, ux, uz, h, foot, BEYOND.road, 0.01, walk); m.box(x - uz * e * hw, z + ux * e * hw, ux, uz, h, 0.09, -0.5, 1.1, rail); }
      const k = Math.max(2, Math.round(L / 26)); for (let j = 1; j < k; j++) { const s = -L / 2 + (L * j) / k; m.box(x + ux * s, z + uz * s, ux, uz, 1.3, hw - 0.3, waterAt(z) - 0.95, -0.7, stone); }
    }
  }
  // cars in the car parks, seen from 45 m on: body, a cabin that leans in on all sides, the dark under it
  const paint = [0xb9bcc0, 0x2b2d31, 0x6f747a, 0xe4e4e0, 0x26364f, 0x7a2222, 0x8f8a80, 0x3d4a42].map(linear), glass = linear(0x262c31), under = linear(0x17181a), [ux, uz] = BAYS.v;
  for (let i = 0; i < (A.cars?.length ?? 0); i += 3) {
    const x = A.cars[i] / 10, z = A.cars[i + 1] / 10, k = A.cars[i + 2], c = paint[k >> 1 & 7], w = k & 1 ? 1 : -1, M = cell(x, z).near ??= new Mass(), big = k % 5 === 0 ? 0.28 : 0;
    const at = (s, t, y) => [x + ux * s * w - uz * t, y, z + uz * s * w + ux * t], y0 = 0.82 + big / 2, y1 = 1.42 + big, foot = [[-2.0 - big / 4, -0.84], [0.95, -0.84], [0.95, 0.84], [-2.0 - big / 4, 0.84]], roof = [[-1.45 - big, -0.66], [0.2, -0.66], [0.2, 0.66], [-1.45 - big, 0.66]];
    M.box(x, z, ux, uz, 2.1, 0.8, 0.02, 0.34, under); M.box(x, z, ux, uz, 2.28, 0.89, 0.3, y0, c);
    const low = foot.map((v) => at(...v, y0)), top = roof.map((v) => at(...v, y1)), face = (a, b, c0, d, n, col) => { const y = (b[2] - a[2]) * (c0[0] - a[0]) - (b[0] - a[0]) * (c0[2] - a[2]), h = (b[1] - a[1]) * (c0[2] - a[2]) - (b[2] - a[2]) * (c0[1] - a[1]), g = (b[0] - a[0]) * (c0[1] - a[1]) - (b[1] - a[1]) * (c0[0] - a[0]); if (h * n[0] + y * n[1] + g * n[2] > 0) M.quad(a, b, c0, d, n, col); else M.quad(a, d, c0, b, n, col); };
    for (let e = 0; e < 4; e++) {
      const f = (e + 1) % 4, nx = low[e][0] + low[f][0] - low[(e + 2) % 4][0] - low[(e + 3) % 4][0], nz = low[e][2] + low[f][2] - low[(e + 2) % 4][2] - low[(e + 3) % 4][2], l = hyp(nx, nz);
      face(low[e], low[f], top[f], top[e], [(nx / l) * 114, 55, (nz / l) * 114], glass);
    }
    face(...top, UP, c);
  }
  yield;
  const parts = [];
  for (const c of cells.values()) {
    if (c.near) parts.push({ mass: c.near, kind: 'beyond-near', near: 0, far: BEYOND.near, cell: c.cell });
    // (a kind has one band for all its parts: src/culling.js)
    parts.push({ mass: c.far, kind: c.near ? 'beyond-far' : 'beyond-out', near: c.near ? BEYOND.near : 0, far: Infinity, cell: c.cell });
    parts.push({ mass: c.mid, kind: c.near ? 'beyond-far-mid' : 'beyond-out-mid', near: c.near ? BEYOND.near : 0, far: BEYOND.mid, cell: c.cell });
    parts.push({ mass: c.low, kind: c.near ? 'beyond-far-low' : 'beyond-out-low', near: c.near ? BEYOND.near : 0, far: BEYOND.low, cell: c.cell });
  }
  return yield* frozen(parts.filter((p) => p.mass.idx.length));
}
/** All of it as the one batch that ChunkedBatch.thaw() takes (src/chunks.js: freeze()), its triangles in the order of src/facing.js. */
function* frozen(parts) {
  const n = parts.length, V = parts.reduce((s, p) => s + p.mass.pos.length / 3, 0), T = parts.reduce((s, p) => s + p.mass.idx.length, 0), SUB = BEYOND.sub;
  const at = { position: { array: new Float32Array(V * 3), itemSize: 3, normalized: false }, normal: { array: new Int8Array(V * 4), itemSize: 4, normalized: true }, color: { array: new Uint8Array(V * 4), itemSize: 4, normalized: true }, aWall: { array: new Float32Array(V * 2), itemSize: 2, normalized: false }, aHow: { array: new Uint8Array(V * 4), itemSize: 4, normalized: false } };
  const from = { position: 'pos', normal: 'nor', color: 'col', aWall: 'wall', aHow: 'how' }, index = new Uint32Array(T), verts = new Uint32Array(n), indices = new Uint32Array(n);
  const chunks = { count: n, box: new Float32Array(n * 6), near: new Float32Array(n), far: new Float32Array(n), kind: [], occluder: new Uint8Array(n), tris: new Uint32Array(n), cellX: new Int32Array(n), cellZ: new Int32Array(n), outside: new Uint8Array(n), sub: new Float32Array(n * SUB * SUB * 6), main: new Uint8Array(n), shadow: new Uint8Array(n), noShadow: new Uint8Array(n).fill(1) };
  const faces = [], grow = (B, o, x, y, z) => { B[o] = Math.min(B[o], x); B[o + 1] = Math.min(B[o + 1], y); B[o + 2] = Math.min(B[o + 2], z); B[o + 3] = Math.max(B[o + 3], x); B[o + 4] = Math.max(B[o + 4], y); B[o + 5] = Math.max(B[o + 5], z); }, NO = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
  let v = 0, x = 0;
  for (let i = 0; i < n; i++) {
    const { mass: M, kind, near, far, cell } = parts[i], pos = Float32Array.from(M.pos), idx = Uint32Array.from(M.idx), b = chunks.box, o = i * 6;
    const f = groupsOf(pos, idx); orderTriangles(idx, 0, 3, f.group, 0, idx.length / 3); faces.push(f);
    for (const k in from) at[k].array.set(M[from[k]], v * at[k].itemSize);
    for (let k = 0; k < idx.length; k++) index[x + k] = idx[k] + v; // (corners counted through the whole batch)
    verts[i] = pos.length / 3; indices[i] = idx.length; v += verts[i]; x += idx.length;
    b.set(NO, o); for (let k = 0; k < pos.length; k += 3) grow(b, o, pos[k], pos[k + 1], pos[k + 2]);
    const sx = (b[o + 3] - b[o]) / SUB || 1, sz = (b[o + 5] - b[o + 2]) / SUB || 1, s0 = i * SUB * SUB * 6, clamp = (q) => Math.min(SUB - 1, Math.max(0, Math.floor(q)));
    for (let k = 0; k < SUB * SUB; k++) chunks.sub.set(NO, s0 + k * 6);
    for (let t = 0; t < idx.length; t += 3) { const a = idx[t] * 3, c = idx[t + 1] * 3, d = idx[t + 2] * 3, q = s0 + (clamp(((pos[a + 2] + pos[c + 2] + pos[d + 2]) / 3 - b[o + 2]) / sz) * SUB + clamp(((pos[a] + pos[c] + pos[d]) / 3 - b[o]) / sx)) * 6; for (const e of [a, c, d]) grow(chunks.sub, q, pos[e], pos[e + 1], pos[e + 2]); }
    chunks.near[i] = near; chunks.far[i] = far; chunks.kind.push(kind); chunks.tris[i] = idx.length / 3; [chunks.cellX[i], chunks.cellZ[i]] = cell; chunks.main[i] = near > 0 ? 0 : 1;
    parts[i] = null; if (i % 24 === 23) yield;
  }
  chunks.facing = packFacing(faces);
  return { name: 'beyond-town', chunks, attributes: at, index, verts, indices };
}

/** The map of the ground out of its four planes (each number is the difference from the plane through its neighbours). */
export function* mapSteps(planes, w, h) {
  const px = new Uint8Array(w * h * 4), N = w * h;
  for (let c = 0; c < 4; c++) {
    for (let r = 0, i = 0, o = c * N, p = c; r < h; r++) {
      let left = 0, leftUp = 0;
      for (let q = 0; q < w; q++, i++, o++, p += 4) {
        const up = r ? px[p - w * 4] : 0, v = c === 3 ? planes[o] + (q ? left : up) : planes[o] + left + up - (q && r ? leftUp : 0);
        px[p] = v; left = px[p]; leftUp = up;
      }
      if (r % 256 === 255) yield;
    }
  }
  return px;
}
