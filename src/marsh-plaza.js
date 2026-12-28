// Marsh Plaza before the chapel: one plan for all that is made there.
//   this file                                paving with its dark bands, lawns, the planted beds beside the steps, the seal from afar
//   tools/streets/parts/marsh_plaza.mjs      the seal close up: bronze lying in slate, letters, rings; the beds' stone edge
//   src/furniture/marsh_benches.js           the blocks of pink granite people sit on
//   src/furniture/bollards.js                the bollard row (its places: BOLLARDS)
//   tools/closeup/chapel_theology.py, chapel_plaza() in tools/make_building_models.py: bushes, flagpoles, bollards (read PLAN)
// Frame: u along the avenue to the east from the chapel's axis, v from the brick sidewalk's edge towards the chapel, metres.
// The paving is a grid of square granite pavers, SIDE wide, two of whose joints cross in the middle of the seal; the dark bands are
// one paver wide and lie in that grid. Sources, what is measured and what is not: refs/survey/marsh-plaza.md. Pure.
export const PLAN = {
  "o": [79.44, -26.347],
  "along": [0.98795, 0.15689],
  "side": 0.61,
  "seal": { "v": 15.5, "r": 1.632 },
  "bollards": { "n": 28, "every": 1.83, "v": 1.47 },
  "bed": { "in": 3.3, "out": 12.35, "front": 27.0, "back": 32.9 },
  "poles": [[-28.5, 4.0], [28.5, 4.0]],
  "bushes": [[4.3, 29.0, 0.6], [7.1, 30.9, 0.68], [8.8, 31.5, 0.62], [11.0, 31.2, 0.7]],
  "board": 28.35
};
const E = PLAN.along, O = PLAN.o, S = PLAN.side;
export const at = (u, v) => [O[0] + E[0] * u + E[1] * v, O[1] + E[1] * u - E[0] * v];
export const uv = (x, z) => [(x - O[0]) * E[0] + (z - O[1]) * E[1], (x - O[0]) * E[1] - (z - O[1]) * E[0]];
/** Heading of a thing whose front (+z) looks at the avenue; plus a quarter turn: to the east. */
export const HEAD = Math.atan2(-E[1], E[0]);
const [sx, sz] = at(0, PLAN.seal.v);
export const SEAL = { x: sx, z: sz, r: PLAN.seal.r };
export const BOLLARDS = Array.from({ length: PLAN.bollards.n }, (_, k) => at((k - (PLAN.bollards.n - 1) / 2) * PLAN.bollards.every, PLAN.bollards.v));

const EDGE = 42 * S, LAWN_OUT = [34.5, 35.3], KERB = 0.35;            // from the axis to the lawns; how far they go west, east
/** Blocks to sit on: middle u, v, the way the sitter looks (heading), kind 0 long, 1 short. */
export const BENCHES = [-1, 1].flatMap((s) => {
  const inward = HEAD - (s * Math.PI) / 2; // at the lawns, facing the middle of the plaza
  return [[s * (EDGE + 0.2), 8.2, inward, 0], [s * (EDGE + 0.2), 18.2, inward, 0], [s * 8, PLAN.bed.front + 0.28, HEAD, 0], [s * (PLAN.bed.out + 0.02), 30.3, HEAD + (s * Math.PI) / 2, 1]];
}).map(([u, v, h, kind]) => { const [x, z] = at(u, v); return { x, z, h, v: kind }; });

const B = PLAN.bed, box = (u0, v0, u1, v1) => [u0, v0, u1, v0, u1, v1, u0, v1], both = (f) => [-1, 1].map(f);
/** Outlines, [u, v, ...]. */
export const LAWNS = both((s, i) => box(s * EDGE, KERB, s * LAWN_OUT[i], 22.3)), BEDS = both((s) => box(s * B.in, B.front, s * B.out, B.back));
const BED_LAWNS = both((s) => box(s * 6.6, B.front + 0.15, s * (B.out - 0.15), 29.6)), CORNERS = both((s) => box(s * EDGE, 27.4, s * 29.7, B.back));
export const world = (r) => { const o = []; for (let i = 0; i < r.length; i += 2) o.push(...at(r[i], r[i + 1])); return o; };
const inRing = (r, u, v) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > v !== r[j + 1] > v && u < ((r[j] - r[i]) * (v - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
/** Planted: nobody stands about there. */
export const marshGreen = (x, z) => { const [u, v] = uv(x, z); return Math.abs(u) < 36 && v > -1 && v < 34 && [...LAWNS, ...BEDS, ...CORNERS].some((r) => inRing(r, u, v)); };

/** Trees the records and the air survey put on the paving or in a wall beside their bed: from x, z to u, v. A list has only three
 *  of the four beside the steps. */
const TREES = [[79, -53.5, -5.9, 28.7], [88.3, -52, 5.9, 28.7], [96.7, -53.4, 10.3, 30.0], [56.7, -44.1, -27.4, 14]], FOURTH = [-10.3, 30.0];
/** The map with these trees where they grow (called by withCover() in src/cover.js). */
export function marshGround(g) {
  const near = (x, z) => TREES.find((t) => Math.hypot(t[0] - x, t[1] - z) < 0.3);
  for (let i = 0; i + 1 < (g.trees?.length ?? 0); i += 2) { const t = near(g.trees[i], g.trees[i + 1]); if (t) { const [x, z] = at(t[2], t[3]); g.trees[i] = x; g.trees[i + 1] = z; if (g.treeInfo?.[i / 2]) Object.assign(g.treeInfo[i / 2], { x, z }); } }
  for (const c of g.cover?.trees ?? []) { const t = near(c.x, c.z); if (t) [c.x, c.z] = at(t[2], t[3]); }
  if (g.cover?.trees) { const [x, z] = at(...FOURTH); g.cover.trees.push({ x, z, room: 3, place: 'back' }); }
  return g;
}

/** The dark band: one closed line on the half east of the axis, in pavers from the middle of the seal; the west half is its mirror
 *  image. 'arc': round the seal to the next point. */
export const BAND = [[4.5, 11.5], [4.5, 15.5], [22.5, 15.5], [22.5, 18.5], [26, 18.5], [27.5, 20], [27.5, 25.5], [35.5, 25.5], [35.5, 20], [37, 18.5], [39.5, 18.5], [39.5, 12.5], [37, 12.5], [35.5, 11],
  [35.5, -6], [37, -7.5], [39.5, -7.5], [39.5, -15.5], [37, -15.5], [35.5, -17], [35.5, -22.5], [27.5, -22.5], [27.5, -17], [26, -15.5], [21.5, -15.5], [21.5, -22.5], [4.5, -22.5], [4.5, -11.5], 'arc',
  [11.5, -4.5], [21.5, -4.5], [21.5, -7.5], [26, -7.5], [27.5, -6], [27.5, 6], [26, 7.5], [21.5, 7.5], [21.5, 4.5], [11.5, 4.5], 'arc'];
/** Its pieces, each four corners [u, v] in pavers, mitred. */
export function bandPieces() {
  const p = [];
  BAND.forEach((q, i) => {
    if (q !== 'arc') { p.push(q); return; }
    const a = BAND[i - 1], b = BAND[(i + 1) % BAND.length], a0 = Math.atan2(a[1], a[0]), a1 = Math.atan2(b[1], b[0]), r = Math.hypot(...a), n = 6;
    for (let k = 1; k < n; k++) { const t = a0 + ((a1 - a0) * k) / n; p.push([r * Math.cos(t), r * Math.sin(t)]); }
  });
  const n = p.length, dir = (i) => { const a = p[i % n], b = p[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  const side = p.map((q, i) => { const d = dir(i), e = dir((i + n - 1) % n), m = [-(d[1] + e[1]), d[0] + e[0]], k = 0.5 / ((m[0] * -d[1] + m[1] * d[0]) || 1); return [m[0] * k, m[1] * k]; });
  const half = p.map((q, i) => { const j = (i + 1) % n, a = side[i], b = side[j], w = p[j]; return [[q[0] - a[0], q[1] - a[1]], [w[0] - b[0], w[1] - b[1]], [w[0] + b[0], w[1] + b[1]], [q[0] + a[0], q[1] + a[1]]]; });
  return [...half, ...half.map((q) => q.map(([u, v]) => [-u, v]))];
}

// ---- the seal -----------------------------------------------------------------------------------------------------------
// The real one shows the university's arms and words. Ours keeps its place, size, stone, metal and rings, two scrolls with words and
// one big piece of bronze in the middle, and shows something of its own: a sun coming up behind an open book.
// Metres from its middle, x to the right, y towards the chapel: it is read by who comes from the avenue.
const R = SEAL.r;
export const RINGS = [[0.945 * R, 0.017], [0.871 * R, 0.017]], STUDS = { n: 16, r: 0.908 * R, half: 0.036 };
export const SCROLL = { r0: 1.0, r1: 1.3, line: 0.012, up: 0.98, down: 1.16 };   // the two scrolls: radii, half their outline, half their angle
export const WORDS = [{ text: 'MARSH PLAZA', up: true, h: 0.165, gap: 0.075 }, { text: 'WALK AROUND · FINISH ON TIME', up: false, h: 0.14, gap: 0.028 }];
export const SUN = { y: -0.06, r: 0.3, rays: 11, from: 0.36, long: [0.74, 0.58], wide: 0.075 };
/** The book's halves: convex pieces [x, y, ...] of the right page; the left is its mirror image. page: lying on it, a tone darker. */
export const BOOK = {
  leaf: [[0.012, -0.5, 0.2, -0.43, 0.2, -0.02, 0.012, -0.1], [0.2, -0.43, 0.42, -0.42, 0.42, -0.02, 0.2, -0.02], [0.42, -0.42, 0.7, -0.5, 0.7, -0.09, 0.42, -0.02]],
  cover: [[0, -0.6, 0.22, -0.52, 0.22, -0.465, 0, -0.545], [0.22, -0.52, 0.42, -0.51, 0.42, -0.455, 0.22, -0.465], [0.42, -0.51, 0.76, -0.6, 0.76, -0.54, 0.42, -0.455], [0.725, -0.56, 0.76, -0.57, 0.76, -0.11, 0.725, -0.1]],
  lines: [-0.13, -0.2, -0.27, -0.34], line: [0.08, 0.62, 0.011],
};
/** Tips of the rays: [angle from the right, inner radius, outer radius]. */
export const rays = () => Array.from({ length: SUN.rays }, (_, i) => [(Math.PI * (i + 0.5)) / SUN.rays, SUN.from, SUN.long[i % 2]]);

/** Paints it all on the sidewalk's level: P paving, L lines on it (src/markings.js). */
export function marshPlaza(P, L, col) {
  const V0 = PLAN.seal.v;
  /** a ring [u, v, ...]; the pavers' grid counts from the middle of the seal */
  const poly = (to, r, c) => { // convex
    const n = r.length / 2, id = []; for (let i = 0; i < n; i++) { const [x, z] = at(r[2 * i], r[2 * i + 1]); to.at = [r[2 * i], r[2 * i + 1] - V0, 0]; id.push(to.vert(x, to.y, z, c)); }
    to.at = null; for (let i = 1; i + 1 < n; i++) to.tri(id[0], id[i], id[i + 1]);
  };
  const around = (f, n, k) => { const a = (k / n) * Math.PI * 2; return [Math.cos(a) * f, V0 + Math.sin(a) * f]; };
  poly(P, box(-EDGE, 0, EDGE, B.back), col.marshPaver);
  for (const s of [-1, 1]) { poly(P, box(s * EDGE, 22.3, s * 29.7, 27.4), col.marshPaver); poly(P, box(s * EDGE, 0, s * LAWN_OUT[s < 0 ? 0 : 1], KERB), col.marshKerb); }
  for (const r of LAWNS) poly(P, r, col.stuviLawn);
  for (const r of [...CORNERS, ...BEDS]) poly(P, r, col.stuviMulch);
  for (const r of BED_LAWNS) poly(P, r, col.stuviLawn);
  for (const q of bandPieces()) poly(P, q.flatMap(([u, v]) => [u * S, V0 + v * S]), col.marshBand);
  // the beds' stone edge, front and outer side
  for (const s of [-1, 1]) { poly(L, box(s * B.in, B.front, s * B.out, B.front + 0.15), col.marshKerb); poly(L, box(s * (B.out - 0.15), B.front, s * B.out, B.back), col.marshKerb); }
  // the seal as it looks from beyond the close tier: stone, rings, scrolls, the bronze in its middle
  const N = 40; { const r = []; for (let k = 0; k < N; k++) r.push(...around(R, N, k)); poly(P, r, col.seal); }
  const hoop = (r, w, n, c, a0 = 0, a1 = n) => { for (let k = a0; k < a1; k++) poly(L, [...around(r - w, n, k), ...around(r + w, n, k), ...around(r + w, n, k + 1), ...around(r - w, n, k + 1)], c); };
  for (const [r, w] of RINGS) hoop(r, w, N, col.sealRing);
  for (const r of [SCROLL.r0, SCROLL.r1]) { hoop(r, SCROLL.line, N, col.sealRing, 4, 16); hoop(r, SCROLL.line, N, col.sealRing, 23, 37); }
  const put = (p, c) => poly(L, p.map((q, i) => (i & 1 ? q + V0 : q)), c);
  for (const s of [-1, 1]) for (const q of BOOK.leaf) put(q.map((c, i) => (i & 1 ? c : c * s)), col.sealBronze);
  for (const [a, r0, r1] of rays()) { const c = Math.cos(a), d = Math.sin(a), w = SUN.wide / 2; put([c * r0 - d * w, SUN.y + d * r0 + c * w, c * r0 + d * w, SUN.y + d * r0 - c * w, c * r1, SUN.y + d * r1], col.sealBronze); }
  { const r = []; for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI; r.push(Math.cos(a) * SUN.r, SUN.y + Math.sin(a) * SUN.r); } put(r, col.sealBronze); }
}
