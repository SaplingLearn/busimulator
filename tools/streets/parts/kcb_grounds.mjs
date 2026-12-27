// What grows round the Kenmore Classroom Building: the garden of 2026 with its drifts of pink stonecrop, red coneflowers,
// tufts along the brick and tall airy grasses towards the car park, shrubs under the wall; low green clumps in the car
// park's planted strips. The beds are those of src/kcb-grounds.js. Colours, heights and the order of the drifts are seen in three
// photographs of late summer 2026, single places are by eye; kinds are NOT RESOLVED (refs/survey/kcb-grounds.md).
import { leaf, shrubBody, shrubLeaves, tuft } from '../plants.mjs';
import { rand } from '../site.mjs';
import { GARDEN, KCB_TREES, STRIPS } from '../../../src/kcb-grounds.js';

export const id = 'kcb_grounds';
export const order = 26;
export const budget = 5200;
export const materials = {
  kcb_grounds_body: { color: 0x3f6a30, kind: 'leaf', vary: 0.16 }, kcb_grounds_leaf: { color: 0x5c9440, kind: 'leaf', vary: 0.18 }, kcb_grounds_leaf2: { color: 0x47782f, kind: 'leaf', vary: 0.18 },
  kcb_grounds_stem: { color: 0x51683f, kind: 'leaf', vary: 0.12 }, kcb_grounds_pink: { color: 0xd3958a, kind: 'plain', vary: 0.1 }, kcb_grounds_pink2: { color: 0xc47a80, kind: 'plain', vary: 0.1 },
  kcb_grounds_red: { color: 0xb5262b, kind: 'plain', vary: 0.08 }, kcb_grounds_lime: { color: 0x9fb84a, kind: 'leaf', vary: 0.12 }, kcb_grounds_airy: { color: 0xa7b56a, kind: 'leaf', vary: 0.14 }, kcb_grounds_airy2: { color: 0x86a04e, kind: 'leaf', vary: 0.14 },
};
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const toRing = (r, x, z) => { let d = Infinity; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) { const ex = r[i] - r[j], ez = r[i + 1] - r[j + 1], t = Math.max(0, Math.min(1, ((x - r[j]) * ex + (z - r[j + 1]) * ez) / (ex * ex + ez * ez || 1))); d = Math.min(d, Math.hypot(r[j] + ex * t - x, r[j + 1] + ez * t - z)); } return d; };
/** Places along a line, `step` apart: fn(x, z, unit x, unit z, number). */
function along(p, step, fn) {
  let left = step / 2, n = 0;
  for (let i = 0; i + 3 < p.length; i += 2) { const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], l = Math.hypot(ex, ez); for (; left < l; left += step) fn(p[i] + (ex * left) / l, p[i + 1] + (ez * left) / l, ex / l, ez / l, n++); left -= l; }
}
const DRIFTS = [[770.3, 71.6, 770, 74.5, 769.9, 77, 770.6, 79.4, 769.2, 81.9], [771.6, 84.2, 777, 85.2, 783.8, 86.2]]; // the middle of the pink double rows
const WALL = [774.2, 69.15, 782.8, 70.5], SHRUBS = [771.2, 71.6, 771.7, 74.6, 772.7, 77, 773.2, 78.6];
const BLOCK = [[795.4, 95.8], [796.8, 96], [798.2, 96.25]]; // clipped evergreens in the brick panel (air photo of 2025)

const lists = new WeakMap();
export function plants(S) {
  let L = lists.get(S); if (L) return L; L = { pink: [], red: [], tufts: [], shrubs: [], airy: [], low: [] }; lists.set(S, L);
  const put = (k, x, z, more = {}) => L[k].push({ x, z, v: Math.floor(rand(id, x, z, 'v') * 4), h: (Math.floor(rand(id, z, x, 'h') * 12) * Math.PI) / 6, y: 0, ...more }), near = (k, x, z, r) => L[k].some((q) => Math.hypot(q.x - x, q.z - z) < r);
  // (at the tip before the doors in the corner the brick is not 0.8 m wide beside the end of their rail: nothing that stops a walker)
  const tip = (x, z) => x > 769 && x < 771.4 && z < 71.05;
  const bed = (x, z, r) => !tip(x, z) && (['north', 'south'].some((k) => inside(GARDEN[k], x, z) && toRing(GARDEN[k], x, z) > r)) && !(inside(GARDEN.green, x, z) || toRing(GARDEN.green, x, z) < r);
  for (const [k, d] of DRIFTS.entries()) along(d, k ? 1.15 : 1.35, (x, z, ux, uz, n) => { for (const s of [-1, 1]) { const o = 0.48 * s + 0.12 * (rand(id, n, s, k) - 0.5), a = s * 0.28, X = x - uz * o + ux * a, Z = z + ux * o + uz * a; if (bed(X, Z, 0.35)) put('pink', X, Z, { r: 0.34 + 0.1 * rand(id, n, s, 'r'), m: rand(id, n, k, 'm') < 0.6 ? '' : '2' }); } });
  along(SHRUBS, 0.95, (x, z, ux, uz, n) => { if (bed(x, z, 0.4)) put('shrubs', x, z, { r: 0.48, tall: 0.7 + 0.25 * rand(id, n, 'a') }); });
  along(WALL, 1.3, (x, z, ux, uz, n) => put('shrubs', x, z, { r: 0.4, tall: 0.5 + 0.2 * rand(id, n, 'w') }));
  for (const [x, z] of BLOCK) put('shrubs', x, z, { r: 0.8, tall: 1.05 });
  // tufts just inside the beds' edges on the brick, not on the lawns' side
  for (const k of ['north', 'south']) along([...GARDEN[k], GARDEN[k][0], GARDEN[k][1]], 0.62, (x, z, ux, uz) => {
    for (const s of [1, -1]) { const X = x - uz * 0.32 * s, Z = z + ux * 0.32 * s; if (inside(GARDEN[k], X, Z) && bed(X, Z, 0.24) && toRing(GARDEN.brick, x, z) < 0.12 && !near('pink', X, Z, 0.42) && rand(id, X, Z, 't') < 0.85) put('tufts', X, Z); }
  });
  // the coneflowers between them, the airy grasses over what is left of the southern bed
  for (let z = 69; z < 88; z += 0.55) for (let x = 767; x < 787; x += 0.55) {
    const X = x + 0.4 * (rand(id, x, z, 'a') - 0.5), Z = z + 0.4 * (rand(id, x, z, 'b') - 0.5), q = rand(id, x, z, 'q');
    if (!bed(X, Z, 0.3) || near('pink', X, Z, 0.48) || near('shrubs', X, Z, 0.6) || near('tufts', X, Z, 0.3)) continue;
    const nearPink = near('pink', X, Z, 0.95);
    if (nearPink ? q < 0.62 : inside(GARDEN.north, X, Z) && q < 0.3) put('red', X, Z);
    else if (inside(GARDEN.south, X, Z) && !nearPink && !near('airy', X, Z, 0.66) && X < 785.9 - (Z - 75) * 0.155) put('airy', X, Z);
  }
  for (const [k, step, y] of [['avenue', 0.95, 0], ['east', 1.05, 0.32], ['way', 0.8, 0.2]]) {
    const r = STRIPS[k], b = [Infinity, Infinity, -Infinity, -Infinity]; for (let i = 0; i < r.length; i += 2) { b[0] = Math.min(b[0], r[i]); b[1] = Math.min(b[1], r[i + 1]); b[2] = Math.max(b[2], r[i]); b[3] = Math.max(b[3], r[i + 1]); }
    for (let z = b[1]; z < b[3]; z += 0.35) for (let x = b[0]; x < b[2]; x += 0.35) if (inside(r, x, z) && toRing(r, x, z) > (k === 'avenue' ? 0.62 : 0.42) && !near('low', x, z, step * (0.75 + 0.5 * rand(id, x, z, 's'))) && !(k === 'way' && x > 825.4) && !KCB_TREES.some(([a, c]) => Math.hypot(a - x, c - z) < 0.5)) put('low', x, z, { y });
  }
  return L;
}
/** Tall thin blades from one root that lean out, seen from both sides [2 each]. */
function spray(o, v, n, H, lean, w) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + v, h = H * (0.7 + 0.4 * rand('kcb', v, i)), l = lean * (0.35 + 0.8 * rand('kcb', v, i, 'l')), c = Math.cos(a), s = Math.sin(a), r = 0.04 + 0.12 * rand('kcb', v, i, 'r'), m = i % 3 ? 'kcb_grounds_airy' : 'kcb_grounds_airy2';
    const A = [c * r + s * w, 0, s * r - c * w], B = [c * r - s * w, 0, s * r + c * w], T = [c * (r + l), h, s * (r + l)];
    o.tri(m, A, B, T); o.tri(m, B, A, T);
  }
}
/** Stonecrop: a round clump of leafy stems and on it flat heads of flowers, each its own, at several heights [48]. */
function stonecrop(o, r, v, m) {
  const n = 6, ring = (k, y) => Array.from({ length: n }, (_, i) => { const a = (-i / n) * Math.PI * 2, q = 0.88 + 0.24 * rand('sc', v, i); return [Math.cos(a) * r * k * q, y, Math.sin(a) * r * k * q]; }), a = ring(0.7, 0), b = ring(0.92, 0.26);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; o.quad('kcb_grounds_stem', a[i], a[j], b[j], b[i]); o.tri('kcb_grounds_stem', b[i], b[j], [0, 0.36, 0]); }
  for (let k = 0; k < 6; k++) {
    const t = k * 1.257 + v, d = k === 5 ? 0 : r * (0.6 + 0.1 * rand('sc', v, k, 'd')), X = d * Math.cos(t), Z = d * Math.sin(t), y = (k === 5 ? 0.42 : 0.31) + 0.08 * rand('sc', v, k, 'y'), R = r * ((k === 5 ? 0.46 : 0.38) + 0.1 * rand('sc', v, k, 'r'));
    const e = Array.from({ length: 5 }, (_, i) => { const q = (-i / 5) * Math.PI * 2 + v + k; return [X + R * Math.cos(q), y - 0.05, Z + R * Math.sin(q)]; });
    const M = `kcb_grounds_pink${(rand('sc', v, k, 'm') < 0.25) !== (m === '2') ? '2' : ''}`;
    for (let i = 0; i < 5; i++) o.tri(M, e[i], e[(i + 1) % 5], [X, y + 0.035, Z]);
  }
}
function coneflowers(o, v, close) {
  tuft(o, ['kcb_grounds_body', 'kcb_grounds_leaf2'], v, 0.3, 0.12, 7);
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7 + v, r = 0.05 + 0.13 * rand('cf', v, i), x = r * Math.cos(a), z = r * Math.sin(a), y = 0.34 + 0.12 * rand('cf', v, i, 'y');
    leaf(o, 'kcb_grounds_red', [x, y, z], [0.3 * Math.cos(a), 1, 0.3 * Math.sin(a)], 0.13, a, 0.95);
    leaf(o, 'kcb_grounds_red', [x, y - 0.015, z], [Math.cos(a), 0.35, Math.sin(a)], 0.11, a, 0.8);
    if (close) o.tri('kcb_grounds_stem', [x - 0.008, 0, z], [x + 0.008, 0, z], [x, y, z]);
  }
}
/** A low clump of broad leaves. */
function clump(o, v, n) { for (let i = 0; i < n; i++) { const a = i * 2.4 + v, r = 0.08 + 0.2 * Math.sqrt((i + 0.5) / n); leaf(o, i % 3 ? 'kcb_grounds_leaf2' : 'kcb_grounds_leaf', [r * Math.cos(a), 0.3 - 0.55 * r, r * Math.sin(a)], [Math.cos(a) * 0.7, 1, Math.sin(a) * 0.7], 0.27, -a, 0.6); } }

export function far(S, out) {
  const L = plants(S);
  for (const s of L.shrubs) out.stand(s.x, s.z, s.h, (o) => shrubBody(o, 'kcb_grounds_body', s.r, s.tall, s.v), { y: -0.02 });
  for (const s of L.pink) out.stand(s.x, s.z, s.h, (o) => stonecrop(o, s.r, s.v, s.m));
  for (const s of L.airy) out.stand(s.x, s.z, s.h, (o) => spray(o, s.v, 10, 1.1, 0.42, 0.022));
  for (const s of L.tufts) out.stand(s.x, s.z, s.h, (o) => tuft(o, ['kcb_grounds_lime'], s.v, 0.38, 0.07, 9));
  for (const s of L.red) out.stand(s.x, s.z, s.h, (o) => coneflowers(o, s.v, false));
  for (const s of L.low) out.stand(s.x, s.z, s.h, (o) => clump(o, s.v, 8), { y: s.y });
}
export function build(S, out) {
  const L = plants(S);
  for (const s of L.shrubs) out.stand(s.x, s.z, s.h, (o) => shrubLeaves(o, ['kcb_grounds_leaf', 'kcb_grounds_leaf2'], s.r, s.tall, s.v, 26, 0.15), { y: -0.02 });
  for (const s of L.airy) out.stand(s.x, s.z, s.h, (o) => spray(o, s.v + 7, 8, 1.2, 0.5, 0.01));
  for (const s of L.tufts) out.stand(s.x, s.z, s.h, (o) => tuft(o, ['kcb_grounds_lime', 'kcb_grounds_airy2'], s.v + 1, 0.42, 0.09, 8));
}
/** What grows in the garden stops the player (as round Student Village I); the low clumps in the car park's strips give way. */
export const solid = (S) => { const L = plants(S), box = (s, w, top) => ({ x: s.x, z: s.z, h: 0, w, d: w, top }); return [...L.shrubs.map((s) => box(s, s.r * 1.3, s.tall)), ...L.pink.map((s) => box(s, s.r * 1.3, 0.5)), ...L.airy.map((s) => box(s, 0.5, 1.1)), ...L.red.map((s) => box(s, 0.35, 0.45)), ...L.tufts.map((s) => box(s, 0.35, 0.4))]; };
