// Close-ups of the campus map tables and the pillars beside them (src/furniture/campus_maps.js places and draws them from afar).
// The whole map is tools/streets/campus-map-close.mjs, made by tools/make_campus_map.mjs. The words are strokes, not a texture.
import * as K from '../kit.mjs';
import { MAP_CLOSE } from '../campus-map-close.mjs';
import { materials, types, TABLE, PILLAR, WORD, row, onFace, onSide, onMap, drawMap, patch, dot, tableBox, picture, upright } from '../../../src/furniture/campus_maps.js';
export const id = 'campus_maps', order = 60, budget = 2800, replaces = Object.keys(types);
export { materials };

/** Letters as strokes: x 0 .. width, y 0 .. 1. [width, line, line, ...], a line x, y, x, y, ... */
const FONT = {
  A: [0.66, [0, 0, 0.33, 1, 0.66, 0], [0.13, 0.36, 0.53, 0.36]], C: [0.6, [0.6, 0.85, 0.42, 1, 0.15, 1, 0, 0.8, 0, 0.2, 0.15, 0, 0.42, 0, 0.6, 0.15]],
  E: [0.5, [0.5, 1, 0, 1, 0, 0, 0.5, 0], [0, 0.52, 0.42, 0.52]], H: [0.58, [0, 0, 0, 1], [0.58, 0, 0.58, 1], [0, 0.52, 0.58, 0.52]], I: [0, [0, 0, 0, 1]],
  L: [0.46, [0, 1, 0, 0, 0.46, 0]], M: [0.74, [0, 0, 0, 1, 0.37, 0.35, 0.74, 1, 0.74, 0]], N: [0.6, [0, 0, 0, 1, 0.6, 0, 0.6, 1]],
  O: [0.66, [0.16, 0, 0, 0.2, 0, 0.8, 0.16, 1, 0.5, 1, 0.66, 0.8, 0.66, 0.2, 0.5, 0, 0.16, 0]], P: [0.54, [0, 0, 0, 1, 0.4, 1, 0.54, 0.86, 0.54, 0.6, 0.4, 0.46, 0, 0.46]],
  R: [0.56, [0, 0, 0, 1, 0.4, 1, 0.54, 0.86, 0.54, 0.62, 0.4, 0.48, 0, 0.48], [0.32, 0.48, 0.56, 0]], S: [0.54, [0.54, 0.86, 0.4, 1, 0.14, 1, 0, 0.86, 0, 0.64, 0.54, 0.38, 0.54, 0.14, 0.4, 0, 0.14, 0, 0, 0.14]],
  T: [0.58, [0, 1, 0.58, 1], [0.29, 1, 0.29, 0]], U: [0.6, [0, 1, 0, 0.18, 0.15, 0, 0.45, 0, 0.6, 0.18, 0.6, 1]], V: [0.62, [0, 1, 0.31, 0, 0.62, 1]],  W: [0.84, [0, 1, 0.2, 0, 0.42, 0.7, 0.64, 0, 0.84, 1]], Y: [0.62, [0, 1, 0.31, 0.48, 0.62, 1], [0.31, 0.48, 0.31, 0]],
};
const GAP = 0.26, SPACE = 0.5, THICK = 0.15;
export const wide = (text, h) => h * ([...text].reduce((s, c) => s + (c === ' ' ? SPACE : FONT[c][0] + GAP), 0) - GAP);
/** Upright words, h high, from x, y on; put() turns them where they belong. */
export function words(o, mat, text, x, y, h, z = 0) {
  for (const c of text) {
    if (c === ' ') { x += SPACE * h; continue; }
    const [w, ...lines] = FONT[c];
    for (const l of lines) for (let i = 0; i + 3 < l.length; i += 2) {
      const ax = l[i], ay = l[i + 1], bx = l[i + 2], by = l[i + 3], L = Math.hypot(bx - ax, by - ay), ux = ((bx - ax) / L) * (THICK / 2), uy = ((by - ay) / L) * (THICK / 2);
      const p = (px, py) => [x + px * h, y + py * h, z];
      o.quad(mat, p(ax - ux + uy, ay - uy - ux), p(bx + ux + uy, by + uy - ux), p(bx + ux - uy, by + uy + ux), p(ax - ux - uy, ay - uy + ux));
    }
    x += (w + GAP) * h;
  }
}
/** The same lying on the table's face, its feet at z. */
const written = (o, mat, text, x, z, h, y) => o.put([x, y, z], [-Math.PI / 2, 0, 0], () => words(o, mat, text, 0, 0, h));

function table(o, it, rand) {
  const { w, d, foot, half, edge, split } = TABLE, [x, z] = onMap(it.x, it.z), bar = split + 0.055;
  K.box(o, 'campus_maps_foot', 0.79, foot, 0.49, { bevel: 0.012, edges: 'top' });
  tableBox(o);
  for (const s of [-1, 1]) o.quad('campus_maps_joint', ...[[-0.004, foot], [0.004, foot], [0.004, 1], [-0.004, 1]].map(([a, y]) => [s * a, y === 1 ? (s > 0 ? 0.755 : 0.97) : y, s * (d / 2 + 0.002)])); // one upright joint, front and back
  for (const s of [-1, 1]) for (const y of [0.13, 0.62]) for (const a of [-0.31, 0.31]) K.bolt(o, 0.009, { kind: 'dome', washer: false, at: [a, y, s * (d / 2)], turn: [(s * Math.PI) / 2, 0, 0] });
  onFace(o, () => {
    K.box(o, 'campus_maps_red', TABLE.W, TABLE.t, TABLE.D, { bevel: 0.006, edges: 'all', at: [0, -TABLE.t, 0] });
    patch(o, 'campus_maps_ground', -half, half, -edge, edge, 0.002);
    o.put([0, 0.002, 0], null, () => drawMap(o, MAP_CLOSE, 0.002));
    written(o, 'campus_maps_bar', 'RIVER', 0.235, -0.325, 0.02, 0.006);
    // the index: a dark bar with the words, three columns of lines nobody can read, each with its little square
    patch(o, 'campus_maps_bar', -half, half, split, bar, 0.006);
    written(o, 'campus_maps_street', 'CAMPUS MAP', -half + 0.025, bar - 0.014, 0.027, 0.008);
    const here = wide('YOU ARE HERE', 0.024); written(o, 'campus_maps_street', 'YOU ARE HERE', half - 0.025 - here, bar - 0.0155, 0.024, 0.008);
    dot(o, half - 0.065 - here, bar - 0.0275, 0.009, 0.0125, 10);
    for (let c = 0; c < 3; c++) for (let r = 0; r < 10; r++) {
      const a = -half + 0.025 + c * 0.42, b = bar + 0.027 + r * 0.026, L = r % 5 ? 0.17 + 0.17 * rand('line', c, r) : 0.24;
      if (r % 5) patch(o, 'campus_maps_campus', a, a + 0.012, b, b + 0.012, 0.005);
      patch(o, r % 5 ? 'campus_maps_line' : 'campus_maps_bar', a + (r % 5 ? 0.022 : 0), a + 0.022 + L, b + 0.001, b + 0.011, 0.005);
    }
    dot(o, x, z, 0.0145, 0.016, 12);
  });
}
function pillar(o, v) {
  const { w, h, foot, footW, cap, rows, strip } = PILLAR, a = w / 2 - strip;
  K.box(o, 'campus_maps_foot', footW, foot, footW, { bevel: 0.012, edges: 'top' });
  K.box(o, 'campus_maps_strip', w, h - cap - foot, w, { bevel: 0.006, edges: 'all', open: '-y +y', at: [0, foot, 0] });
  K.box(o, 'campus_maps_cap', footW, cap, footW, { bevel: 0.008, edges: 'all', at: [0, h - cap, 0] });
  for (let k = 0; k < 4; k++) onSide(o, k, () => {
    for (let r = 0; r < rows; r++) {
      const [lo, hi] = row(r);
      upright(o, 'campus_maps_joint', -a - 0.004, a + 0.004, lo - 0.004, hi + 0.004, 0.002); // the shadow round each panel
      upright(o, 'campus_maps_red', -a, a, lo, hi, 0.004);
    }
    const [lo] = row(4), t = WORD[v] ?? WORD[1], H = Math.min(0.11, 0.46 / wide(t, 1)), S = 0.052;
    words(o, 'campus_maps_pale', t, -wide(t, H) / 2, lo + 0.21, H, 0.007);
    words(o, 'campus_maps_pale', 'CAMPUS', -wide('CAMPUS', S) / 2, lo + 0.1, S, 0.007);
    if (!k) picture(o, 0.006, 0.0015);
    else for (const [i, L] of [0.36, 0.3, 0.4, 0.24].entries()) upright(o, 'campus_maps_pale', -0.21, -0.21 + L, 2.46 - i * 0.09, 2.48 - i * 0.09, 0.007); // directions nobody can read
  });
}
export function build(S, out) {
  for (const it of S.furniture) {
    if (it.t === 'campusmap') out.stand(it.x, it.z, it.h, (o) => table(o, it, (...k) => S.rand(id, ...k)));
    else if (it.t === 'campuspillar') out.stand(it.x, it.z, it.h, (o) => pillar(o, it.v));
  }
}
