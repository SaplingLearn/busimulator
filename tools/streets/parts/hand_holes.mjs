// Hand holes: the small flat boxes in the walk where the cables of signals and lamps are joined. Grey polymer
// ones with rounded corners at signalled corners, iron ones by the lamps, rust-brown pull boxes round Kenmore. All blank.
// Study: docs/streets/markings_covers.md sections 2 to 4 (sizes READ, how many ESTIMATE), kenmore.md section 9 (LOOK).
import { LAY, border, disc, level, rect } from '../kit.mjs';

export const id = 'hand_holes';
export const order = 40;
export const budget = 200;
export const materials = {
  hand_holes_brown: { color: 0x634b3f, kind: 'lid', vary: 0.12 },   // checkered, rust brown (LOOK, kenmore.md 9)
  hand_holes_rim: { color: 0x7a604f, kind: 'iron', vary: 0.1 },     // its edges, rubbed by feet
  hand_holes_joint: { color: 0x6f6b64, kind: 'concrete', vary: 0.1 }, // the joint round a collar: sand and dirt
  hand_holes_mend: { color: 0x8a857b, kind: 'concrete', vary: 0.1 }, // darker mortar in a broken corner
  hand_holes_frame: { color: 0x8b8a85, kind: 'pebble', vary: 0.05 }, // the polymer frame, dirtier than its lid
};

// w along the kerb, d across it: the lid. f: frame in sight. r: corner radius. cost: triangles without a collar.
const KINDS = {
  polymer: { w: 0.775, d: 0.445, f: 0.0285, r: 0.045, cost: 54 },   // READ A8.2, frame 0.832 x 0.502
  iron: { w: 0.61, d: 0.305, f: 0.022, r: 0, cost: 34 },            // READ A8.1; frame ESTIMATE
  weave: { w: 0.61, d: 0.305, f: 0.022, r: 0, cost: 34 },           // the same with a square tread
  pull: { w: 0.6, d: 0.3, f: 0.02, r: 0, cost: 34 },                // LOOK, Kenmore
  pullBig: { w: 0.9, d: 0.45, f: 0.025, r: 0, cost: 24 },           // LOOK, Kenmore
};
const GAP = 0.007, COLLAR = [0, 0.07, 0.11], COLLAR_COST = 12;      // gap READ 5 to 8 mm; collar ESTIMATE
const WALK = ['sidewalk', 'plaza', 'path'], ROAD = ['carriageway', 'crossing', 'driveway', 'cycletrack', 'track'];
const EVERY = { main: 2, side: 3 };                                 // lamps to a box, ESTIMATE of the study
const KENMORE = (x, z) => x > 735 && x < 1240 && z > -60 && z < 230;

export function claim(S) {
  const kerb = [];
  S.kerbs.forEach((k, line) => { if (k.layer === 0) S.along(k, 0.5, (p) => kerb.push({ x: p.x, z: p.z, h: p.h, nx: p.nx, nz: p.nz, s: p.s, gap: p.gap, line }), 0.25); });
  /** The nearest point of a kerb whose walk side this is, with `d`, how far behind it. */
  const kerbOf = (x, z, r = 4) => {
    let best = null, d = r;
    for (const p of S.near(kerb, x, z, r)) { const q = Math.hypot(p.x - x, p.z - z); if (q < d && (x - p.x) * p.nx + (z - p.z) * p.nz > -0.02) { d = q; best = p; } }
    return best && { ...best, d };
  };
  const posts = [...S.signals.poles, ...S.signals.posts, ...S.signals.bikePosts], cells = new Map();

  /** Take the ground for a box with its middle at x, z, or say no. */
  const take = (x, z, k, kind, by) => {
    const K = KINDS[kind], R = (w) => S.rand(id, x, z, w), collar = R('collar') < 0.5 ? 0 : R('wide') < 0.6 ? 1 : 2;
    const a = K.w / 2 + K.f + COLLAR[collar], b = K.d / 2 + K.f + COLLAR[collar], h = k.h, tx = k.nz, tz = -k.nx;
    const to = (u, v) => [x + tx * u + k.nx * v, z + tz * u + k.nz * v];
    for (let i = -4; i <= 4; i++) for (const v of [-1, -0.5, 0, 0.5, 1]) if (!WALK.includes(S.surface(...to((i / 4) * (a + 0.04), v * (b + 0.04))))) return false;
    // clear of the feet of signal posts (footings to 0.38 m) and of lamps (0.3 m), of the ways across and of ramps
    const from = (q) => { const dx = q.x - x, dz = q.z - z; return Math.hypot(Math.max(0, Math.abs(dx * tx + dz * tz) - a), Math.max(0, Math.abs(dx * k.nx + dz * k.nz) - b)); };
    if (S.near(posts, x, z, 2).some((q) => from(q) < (q.size > 0.15 ? 0.56 : 0.39)) || S.near(S.lamps, x, z, 2).some((q) => from(q) < 0.31)) return false;
    for (const c of S.near(S.crossings, x, z, 7)) { const dx = x - c.x, dz = z - c.z; if (Math.abs(dx * Math.cos(c.h) - dz * Math.sin(c.h)) < c.width / 2 + a * 0.6 && Math.abs(dx * Math.sin(c.h) + dz * Math.cos(c.h)) < 2.2) return false; }
    for (const q of [...S.near(S.ramps, x, z, 4), ...S.near(S.aprons, x, z, 8)]) if (Math.hypot(q.x - x, q.z - z) < (q.half ?? 1) + (q.flare ?? 0) + a) return false;
    // a budget for the cells its two ends lie in
    const cost = K.cost + (collar ? COLLAR_COST : 0), keys = new Set([to(-a, -b), to(a, -b), to(-a, b), to(a, b)].map((p) => p.map((q) => Math.floor(q / 25)).join()));
    for (const c of keys) if ((cells.get(c) ?? 0) + cost > budget) return false;
    const n = Math.max(1, Math.ceil(a / b)), discs = [];
    for (let i = 0; i < n; i++) discs.push(to(n === 1 ? 0 : (i / (n - 1) * 2 - 1) * (a - a / n), 0));
    const r = Math.hypot(a / n, b);
    if (!discs.every(([u, v]) => S.free(u, v, r, { ground: true }))) return false;
    // one disc to hold it: wide enough for its corners. What the game stands there was looked at above, more closely
    if (!S.claim(id, x, z, 0.65 * (a + b), { h, kind, by, collar }, { over: true })) return false;
    for (const c of keys) cells.set(c, (cells.get(c) ?? 0) + cost);
    return true;
  };

  // 1. one to a signalled corner, 1 to 2.5 m from a post, about as far behind the kerb as a post stands
  const corners = [];
  for (const p of [...S.signals.poles, ...S.signals.posts]) {
    const same = (c) => { // reached without stepping into the road?
      const L = Math.hypot(c.x - p.x, c.z - p.z); if (L < 6) return true; if (L > 14) return false;
      for (let t = 1; t < L; t++) if (ROAD.includes(S.surface(p.x + (c.x - p.x) * t / L, p.z + (c.z - p.z) * t / L))) return false;
      return true;
    };
    if (corners.some(same)) continue;
    const R = (w) => S.rand(id, p.x, p.z, w), t = R('kind'), kind = KENMORE(p.x, p.z) && t < 0.5 ? (t < 0.2 ? 'pullBig' : 'pull') : t < 0.72 ? 'polymer' : t < 0.88 ? 'iron' : 'weave';
    const tries = [];
    for (let i = 0; i < 16; i++) for (let j = 0; j < 7; j++) {
      const a = (i / 16) * Math.PI * 2, r = 1.05 + 0.23 * j, x = p.x + r * Math.cos(a), z = p.z + r * Math.sin(a), k = kerbOf(x, z);
      if (k && !k.gap && k.d > 0.45 && k.d < 1.8) tries.push({ x, z, k, bad: Math.abs(k.d - 0.75) * 1.5 + 0.7 * S.rand(id, x, z, 'try') });
    }
    tries.sort((a, b) => a.bad - b.bad);
    for (const q of tries) if (take(q.x, q.z, q.k, kind, 'signal')) { corners.push(q); break; }
  }

  // 2. beside every second lamp of a main street and every third of a side street, counted along the kerb
  const rows = new Map();
  for (const l of S.lamps) {
    if (l.layer !== 0 || !EVERY[l.kind]) continue;
    const k = kerbOf(l.x, l.z, 1.6); if (!k) continue;
    if (!rows.has(k.line)) rows.set(k.line, []); rows.get(k.line).push({ l, k });
  }
  let turn = { main: 0, side: 0 };
  for (const [, row] of [...rows].sort((a, b) => a[0] - b[0])) for (const { l, k } of row.sort((a, b) => a.k.s - b.k.s)) {
    if (turn[l.kind]++ % EVERY[l.kind]) continue;
    if (corners.some((c) => Math.hypot(c.x - l.x, c.z - l.z) < 5)) continue;                 // the corner's box serves it
    const R = (w) => S.rand(id, l.x, l.z, w), t = R('kind'), brown = KENMORE(l.x, l.z) && t < 0.7;
    const kind = brown ? (t < 0.25 ? 'pullBig' : 'pull') : l.kind === 'main' ? (t < 0.42 ? 'iron' : t < 0.68 ? 'weave' : t < 0.92 ? 'polymer' : 'pull') : t < 0.5 ? 'iron' : t < 0.8 ? 'weave' : 'pull';
    const side = R('side') < 0.5 ? -1 : 1, least = KINDS[kind].w / 2 + 0.36;
    let done = false;
    for (const more of [0, 0.15, 0.3]) for (const s of [side, -side]) for (const back of [0, 0.12, 0.25]) {
      if (done) continue;
      const u = s * (Math.min(1.1, least + 0.4 * R('far')) + more), v = back + 0.05 * (R('back') - 0.5);
      done = take(l.x + k.nz * u + k.nx * v, l.z - k.nx * u + k.nz * v, k, kind, 'lamp');
    }
  }
}

// Heights: collar 4 mm, frame 7, the dark of the gap 10, lid 13, holes 17; every sheet lies whole on the one below.
const FRAME = LAY.ring, DARK = LAY.lid, LID = LAY.relief, HOLE = 0.017;
const flat = (o, mat, w, d, y, r = 0, steps = 2) => o.poly(mat, rect(w, d, r, steps).map(([x, q]) => [x, y, -q]));

function bolt(o, x, z, state) {
  disc(o, 'gap_dark', 0.017, { n: 6, y: HOLE, at: [x, 0, z] });     // the well it sits in
  if (state) disc(o, state, 0.011, { n: 6, y: 0.019, at: [x, 0, z] });
}

export function build(S, out) {
  for (const c of S.claimed(id)) {
    const K = KINDS[c.kind], R = (w) => S.rand(id, c.x, c.z, w);
    // a hand's turn off the line of the kerb, never more than 1 degree
    out.at(c.x, c.z, c.h + 0.03 * (Math.round(R('turn') * 4) / 4 - 0.5), (o) => {
      const grey = c.kind === 'polymer', brown = c.kind.startsWith('pull');
      const W = K.w + 2 * K.f, D = K.d + 2 * K.f, e = COLLAR[c.collar];
      if (e) collar(o, W, D, e, Math.floor(R('mix') * 3), Math.floor(R('patch') * 9), grey ? K.r + K.f : 0);
      flat(o, grey ? 'hand_holes_frame' : brown ? 'hand_holes_rim' : 'cast_iron', W, D, FRAME, grey ? K.r + K.f : 0);
      flat(o, 'gap_dark', K.w + 2 * GAP, K.d + 2 * GAP, DARK, grey ? K.r + GAP : 0);
      // the lid; one in five lies crooked in its frame, the joint a wedge
      const crooked = R('crooked') < 0.2 ? (R('way') < 0.5 ? 1 : -1) : 0;
      o.put([0.002 * crooked, 0, 0.002 * crooked], crooked ? [0.001 * crooked, 0.013 * crooked, 0.002] : null, () => (grey ? polymer : iron)(o, K, c.kind, Math.floor(R('wear') * 6)));
      // grit packed in the joint along one side
      if (R('grit') < 0.45 && !crooked) { const s = R('gritside') < 0.5 ? 1 : -1; level(o, 'soil', 0.1 * s, s * (K.d / 2 + GAP / 2), K.w * 0.55, GAP, LID); }
    });
  }
}

/** What it was set in: a band of newer concrete or mortar in a sealed joint; one in three has a mended corner. */
function collar(o, W, D, e, mix, patch, round) {
  const a = W / 2 + e, b = D / 2 + e, j = 0.008;
  level(o, 'hand_holes_joint', 0, 0, 2 * a, 2 * b, 0.001);
  level(o, ['grout', 'concrete', 'grout'][mix], 0, 0, 2 * (a - j), 2 * (b - j), LAY.sheet);
  if (patch < 3) { // a corner broken off and filled with something darker; the cracks at both ends of the filling
    const sx = patch % 2 ? 1 : -1, sz = patch < 2 ? 1 : -1, w = W / 2, d = D / 2, u = w * 0.55, v = d * 0.2, k = 0.007;
    const q = (mat, ...P) => { P = P.map(([x, z]) => [x * sx, LAY.ring, z * sz]); o.poly(mat, sx * sz > 0 ? P.reverse() : P); };
    q('hand_holes_mend', [u, d], [a, d], [a, b], [u - 0.03, b]); q('gap_dark', [u - k, d], [u, d], [u - 0.03, b], [u - 0.03 - k, b]);
    q('hand_holes_mend', [w, v], [a, v + 0.04], [a, d], [w, d]); q('gap_dark', [w, v - k], [a, v + 0.04 - k], [a, v + 0.04], [w, v]);
    if (round) { const m = [w - round * (1 - Math.SQRT1_2), d - round * (1 - Math.SQRT1_2)]; q('hand_holes_mend', [w - round, d], m, [w, d]); q('hand_holes_mend', m, [w, d - round], [w, d]); }   // behind the frame's round corner
  }
}

/** Grey, pebbled, two bolts and two lifting slots. */
function polymer(o, K, kind, wear) {
  flat(o, 'polymer_concrete', K.w, K.d, LID, K.r);
  for (const s of [-1, 1]) {
    bolt(o, s * (K.w / 2 - 0.05), s * (K.d / 2 - 0.06), wear === 0 && s > 0 ? null : wear === 1 ? 'rust' : 'stainless'); // one bolt gone
    level(o, 'gap_dark', s * (K.w / 2 - 0.13), 0, 0.022, 0.1, HOLE);
  }
}

/** Iron or steel: a smooth rubbed edge, the patterned field, two holes; the big one with a joint across. */
function iron(o, K, kind, wear) {
  const brown = kind.startsWith('pull'), edge = 0.014;
  border(o, brown ? 'hand_holes_rim' : wear === 2 ? 'rust' : 'cast_iron_worn', K.w - 2 * edge, K.d - 2 * edge, edge, LID, 0);
  level(o, brown ? 'hand_holes_brown' : kind === 'weave' ? 'cast_iron_weave' : 'cast_iron_lid', 0, 0, K.w - 2 * edge, K.d - 2 * edge, LID);
  if (kind === 'pullBig') level(o, 'gap_dark', 0, 0, 0.008, K.d, HOLE);
  for (const s of [-1, 1]) {
    if (kind === 'iron' || kind === 'pullBig') level(o, 'gap_dark', s * (K.w / 2 - 0.06), 0, 0.02, 0.055, HOLE);
    else bolt(o, s * (K.w / 2 - 0.04), 0, wear === 0 && s > 0 ? null : 'rust');
  }
}
