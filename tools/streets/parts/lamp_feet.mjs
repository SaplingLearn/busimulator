// What is at the foot of every street lamp. The game draws the post itself as a plain tapered cylinder; this dresses it:
//   main, side  the bell-shaped cast wrap in two halves (seams with screws), its mouldings and flutes, a hand-hole cover, and
//               either the skirt down to the paving or, where the wrap sits high, the square base plate with its anchor bolts;
//   path        a small round flange with 3 or 4 bolts, a collar where the thin pipe begins, on a concrete footing in grass.
// Sizes (docs/streets/poles_signs.md 1.1): wrap 0.73 m high, two pieces, fluted; plate 25 mm thick, 4 bolts: READ [L1].
// The plate is 0.38 m square there, under a 0.19 m shaft; ours grows with the post the game draws, or its corners would not
// show. The real bolts are mostly under the wrap (section on looks at 2 m), so more than half show none. Hand-hole cover,
// path flange, tags, tape and all shares: ESTIMATE.
// Every radius comes from S.lampRadius, so a new post shape carries this along. Nothing reaches 12 cm from the post: no solid.
import { lathe, around, bar, box, sheet, rect, circle } from '../kit.mjs';

export const id = 'lamp_feet';
export const order = 60;
export const budget = 1200;
export const materials = {};

export function claim() {} // it only adds to posts that already stand there

const N = 12, WRAP = 0.73, PLATE = 0.025, GROUT = 0.02;
const IN = 0.86; // a ring that closes against the post ends this far in: the game's shaft has six flat sides
const Q = Math.PI / 2, BLACK = 'lamp_black';

/** A low screw or nut, pointing up [14]. */
const head = (o, mat, r, h, opts) => lathe(o, mat, [[r, 0], [r * 0.8, h]], { n: 5, ...opts });

/** A ragged patch on the round wall from [ra, ya] up to [rb, yb], 1.5 mm proud of facet number `f` of n. pts: [across, up], each 0..1 of the facet. */
function patch(o, mat, n, f, [ra, ya], [rb, yb], pts) {
  const A = circle(ra, n), B = circle(rb, n), g = (f + 1) % n, L = Math.hypot(rb - ra, yb - ya), m = ((f + 0.5) / n) * Math.PI * 2;
  const d = [(Math.cos(m) * (yb - ya)) / L * 0.0015, ((ra - rb) / L) * 0.0015, (-Math.sin(m) * (yb - ya)) / L * 0.0015];
  o.poly(mat, pts.map(([u, v]) => [0, 1].map((k) => { const p = A[f][k] + (A[g][k] - A[f][k]) * u, q = B[f][k] + (B[g][k] - B[f][k]) * u; return p + (q - p) * v; })).map(([x, z], i) => [x + d[0], ya + (yb - ya) * pts[i][1] + d[1], z + d[2]]));
}
const RUST = [0.05, 0.22, 0.14, 0.38, 0.3, 0.09, 0.26, 0.12, 0.42, 0.2, 0.05]; // how high the rust has crept, from corner to corner

/** Something wound round the shaft at y: whole, or only `some` of its 12 sides (a torn strip of tape) [4 a side]. */
function wound(o, mat, r, y, h, t, from = 0, some = N) {
  const a = circle(r / Math.cos(Math.PI / N) + t, N), b = circle(r * IN, N), lean = some < N ? 0.004 : 0;
  for (let i = 0; i < some; i++) {
    const j = (from + i) % N, k = (j + 1) % N, y0 = y - h / 2 + lean * i, y1 = y0 + h, cut = some < N && i === some - 1 ? h * 0.45 : 0; // the torn end
    o.quad(mat, [a[j][0], y0, a[j][1]], [a[k][0], y0 + cut, a[k][1]], [a[k][0], y1, a[k][1]], [a[j][0], y1, a[j][1]]);
    o.quad(mat, [a[j][0], y1, a[j][1]], [a[k][0], y1, a[k][1]], [b[k][0], y1, b[k][1]], [b[j][0], y1, b[j][1]]);
  }
}

/** The tall lamp's foot, in metres of the full-size lamp. R(y): radius of the post; v: this lamp's own chances. */
function tall(o, R, v) {
  const open = v.base < 0.42, lift = open ? (v.grout ? GROUT : 0) + PLATE : 0;
  if (open) o.put([0, 0, 0], [0, v.skew, 0], () => { // the plate and its bolts, seen at the corners
    const c = R(0) + 0.105, w = c * Math.SQRT2, y = lift - PLATE;
    if (v.grout) lathe(o, 'grout', [[c + 0.012, 0], [c - 0.004, y + 0.001]], { n: 4, spin: Math.PI / 4, cap: false });
    box(o, BLACK, w, PLATE, w, { bevel: 0.004, at: [0, y, 0] });
    around(o, 4, R(0) + 0.062, (_, i) => {
      if (i === v.lost) lathe(o, 'rust', [[0.008, 0], [0.007, 0.032]], { n: 5 });          // the nut is gone, the thread stands bare
      else head(o, v.rusty ? 'rust' : v.newNuts ? 'galvanised' : 'cast_iron_worn', 0.017, 0.02, { spin: i });
    }, { y: lift, from: Math.PI / 4 });
  });
  else if (v.grout && !v.plain) lathe(o, 'grout', [[R(0) + 0.085, 0], [R(0) + 0.045, 0.014]], { n: N, cap: false }); // mortar round the skirt

  o.put([0, 0, 0], [0, v.turn * Q, 0], () => { // the wrap, turned as a whole: its cover may look any of four ways
    const y0 = lift, lo = 0.17, hi = WRAP - 0.075, out = open ? 0.009 : 0.052; // on the plate it stays within the plate
    const skirt = [[R(0) + out, y0], [R(0) + out, y0 + 0.035], [R(lo) + 0.021, lo]];
    lathe(o, BLACK, skirt, { n: N, cap: false });
    // the flutes: 12 grooves that run out just above the skirt, so that the two meet without a gap (8 mm inside it)
    const ring = (y, deep) => circle(1, 2 * N).map(([x, z], i) => { const r = R(y) + (i % 2 ? deep : 0.021); return [x * r, y, z * r]; }), a = ring(lo - 0.008, (R(lo) + 0.021) * Math.cos(Math.PI / N) - R(lo)), b = ring(hi, 0.004);
    for (let i = 0; i < 2 * N; i++) { const k = (i + 1) % (2 * N); o.quad(BLACK, a[i], a[k], b[k], b[i]); }
    lathe(o, BLACK, [[R(hi) + 0.021, hi], [R(hi) + 0.032, hi + 0.057], [R(WRAP) * IN, WRAP]], { n: N, cap: false });
    // the two seams, each a raised strip with two screws
    for (const s of [-1, 1]) {
      const p = [s * (R(lo) + 0.021), lo - 0.01, 0], q = [s * (R(hi) + 0.021), hi + 0.004, 0];
      bar(o, BLACK, p, q, 0.022, 0.01, { ends: false, up: [0, 0, 1] });
      for (const t of v.plain ? [0.88] : [0.12, 0.88]) head(o, v.newNuts ? 'galvanised' : 'cast_iron_worn', 0.0075, 0.005, { at: p.map((e, k) => e + (q[k] - e) * t + (k === 0 ? s * 0.004 : 0)), turn: [0, 0, -s * Q] });
    }
    // the hand hole: a flat boss on the round wall, a cover on it, one screw
    const W = 0.1, H = 0.25, sill = 0.27, z0 = R(sill) + 0.026, tilt = Math.atan((R(sill) - R(sill + H)) / H);
    o.put([0, sill, z0], [-tilt, 0, 0], () => {
      box(o, BLACK, W + 0.022, H + 0.03, 0.04, { bevel: 0.006, open: '-z', at: [0, -0.015, -0.02] });
      sheet(o, v.cover, rect(W, H), 0.007, { bevel: 0.003, at: [0, H / 2, 0] });
      head(o, 'stainless', 0.009, 0.004, { at: [0, H * 0.86, 0.007], turn: [Q, 0, 0] });
    });
    if (v.rust) for (let i = 0; i < v.rust; i++) {
      const f = (v.spot + i) % N, a = i ? RUST[v.creep + i] : 0.02, b = i < v.rust - 1 ? RUST[v.creep + i + 1] : 0.02;
      patch(o, 'rust', N, f, skirt[1], skirt[2], [[0, 0], [1, 0], [1, b], [0.55, (a + b) * 0.62], [0, a]]);
      if (i % 3 !== 2) patch(o, 'rust', N, f, skirt[0], skirt[1], [[0, 0], [1, 0], [1, 1], [0, 1]]);
    }
    else { // paint knocked off by shoes and shovels
      patch(o, 'cast_iron_worn', N, v.spot, skirt[1], skirt[2], [[0.2, 0], [0.55, 0], [0.42, 0.1]]);
      patch(o, 'cast_iron_worn', N, (v.spot + 1) % N, skirt[1], skirt[2], [[0.6, 0.2], [0.72, 0.17], [0.7, 0.34]]);
      patch(o, 'cast_iron_worn', N, (v.spot + 3) % N, skirt[0], skirt[1], [[0.1, 0.55], [0.7, 0.75], [0.8, 1], [0.05, 1]]);
    }
  });
  const STEP = 1; // the game's base is 1 m high
  // where the base ends and the shaft begins: a sloping shoulder in place of the flat step
  lathe(o, BLACK, [[R(STEP - 0.01) + 0.015, STEP - 0.002], [R(STEP + 0.06) * IN, STEP + 0.06]], { n: N, cap: false });
  extras(o, R, v, 1.2, 0.5);
}

/** The slim lamp's foot. */
function slim(o, R, v) {
  const y0 = v.soft ? 0.03 : 0, r = R(0) + 0.05, n = 10, four = v.base < 0.5, S0 = 0.4; // S0: where its base ends
  if (v.soft) lathe(o, 'concrete', [[R(0) + 0.105, 0], [R(0) + 0.095, y0], [R(0) + 0.03, y0 + 0.003]], { n, cap: false });
  lathe(o, BLACK, [[r, y0], [r, y0 + 0.014], [R(0) * IN, y0 + 0.02]], { n, cap: false });
  around(o, four ? 4 : 3, R(0) + 0.028, (_, i) => {
    if (i === v.lost) lathe(o, 'rust', [[0.006, 0], [0.005, 0.022]], { n: 5 });
    else head(o, v.rusty ? 'rust' : 'cast_iron_worn', 0.012, 0.013, { spin: i });
  }, { y: y0 + 0.015, from: v.turn * Q + Math.PI / 4 });
  lathe(o, BLACK, [[R(S0 - 0.02) + 0.006, S0 - 0.03], [R(S0 - 0.02) + 0.006, S0 + 0.003], [R(S0 + 0.05) * IN, S0 + 0.05]], { n, cap: false });
  if (v.cover !== BLACK) o.put([0, 0, 0], [0, v.turn * Q, 0], () => { // some have a small cover
    box(o, v.cover, 0.06, 0.1, 0.03, { bevel: 0.003, open: '-y -z', at: [0, 0.15, R(0.15) - 0.01] });
    head(o, 'stainless', 0.007, 0.004, { at: [0, 0.2, R(0.15) + 0.005], turn: [Q, 0, 0] });
  });
  extras(o, R, v, 1.15, 0.4);
}

/** Old tape, a steel band, a blank tag, at 1.2 to 1.8 m. */
function extras(o, R, v, low, span) {
  const y = low + v.high * span, r = R(y);
  if (v.extra === 'tape') wound(o, v.high < 0.5 ? 'grey_paint' : 'paper', r, y, 0.045, 0.003, v.spot, 5 + (v.spot % 3));
  if (v.extra === 'band') wound(o, 'stainless', r, y, 0.019, 0.003);                          // 19 mm steel, a sign once hung on it: LOOK
  if (v.extra === 'tag') sheet(o, 'aluminium', rect(0.055, 0.085), r * 0.16 + 0.004, { turn: [0, v.turn * Q + Q, 0], at: [Math.cos(v.turn * Q) * r * 0.86, y + 0.1, -Math.sin(v.turn * Q) * r * 0.86] });
}

export function build(S, out) {
  const cell = (l) => `${Math.floor(l.x / 25)},${Math.floor(l.z / 25)}`, crowd = new Map(); // where three stand in one cell they get no extras
  for (const l of S.lamps) crowd.set(cell(l), (crowd.get(cell(l)) ?? 0) + 1);
  for (const l of S.lamps) {
    if (l.layer > 0) continue; // on a bridge the post does not stand on this ground
    const on = S.surface(l.x, l.z); if (on === 'water') continue;
    const c = (why) => S.rand(id, l.x, l.z, why), pick = (why, list) => list[Math.floor(c(why) * list.length)], path = l.kind === 'path', k = path ? 1 : l.scale;
    const v = {
      base: c('base'), grout: c('grout') < 0.5, skew: (c('skew') - 0.5) * 0.12,
      turn: pick('turn', [0, 0, 0, 1, 3, 2]),                       // mostly to the walk, some along the kerb, a few to the road
      lost: c('lost') < 0.22 ? Math.floor(c('which') * 4) : -1, rusty: c('rusty') < 0.25, newNuts: c('new') < 0.2,
      rust: c('rust') < 0.3 ? 3 + Math.floor(c('much') * 4) : 0, creep: Math.floor(c('creep') * 5), spot: Math.floor(c('spot') * N),
      cover: path ? pick('cover', [BLACK, BLACK, 'black_paint', 'cast_iron']) : pick('cover', ['black_paint', 'black_paint', 'cast_iron', 'cast_iron', 'cast_iron', 'galvanised']),
      extra: pick('extra', path ? ['tape', 'tag', '', '', '', ''] : ['tape', 'tape', 'band', 'tag', '', '', '']), high: Math.floor(c('high') * 6) / 5,
      soft: !['sidewalk', 'plaza', 'path', 'parking', 'pitch'].includes(on),
    };
    const R = (y) => S.lampRadius(l, y * k) / k;
    if (crowd.get(cell(l)) > 2) { v.plain = true; v.extra = ''; v.rust = Math.min(v.rust, 3); }
    out.stand(l.x, l.z, l.h, (o) => o.put([0, 0, 0], null, () => (path ? slim : tall)(o, R, v), k));
  }
}
