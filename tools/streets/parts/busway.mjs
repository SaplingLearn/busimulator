// The bus station at Kenmore from close by: a yellow domed strip along the kerb where people board, the stops' posts with blank plates, a lean rail,
// blank timetable boards, grey posts that keep buses off the kerb's ends. The canopy, the lamps and the fence are drawn elsewhere, the
// benches come from the public list (src/people-places.js). Everything stands along the busway's own kerb, under the canopy's outline.
// docs/streets/kenmore.md 2.5; which boards and rails there are is ESTIMATE.
import { box, bar, tube, bend, foot, lathe, dome, level, plate, LAY, clamp } from '../kit.mjs';

export const id = 'busway';
export const order = 83;
export const budget = 1700;
export const materials = { busway_yellow: { color: 0xdda22c, kind: 'tactile', vary: 0.04 }, busway_steel: { color: 0xb4b9bc, kind: 'metal', vary: 0.03 }, busway_dark: { color: 0x1c1e20, kind: 'paint', vary: 0.03 }, busway_white: { color: 0xe6e8e4, kind: 'sheeting', vary: 0.02 } };
const TILE = 0.61, STEEL = 'busway_steel', DARK = 'busway_dark';
const CANOPY = 'way/308329579';

/** The boarding kerb: the long line of the busway whose sidewalk lies under the canopy. */
function kerbs(S) {
  const under = (x, z) => S.buildingPoly(x, z)?.osm === CANOPY;
  const out = [];
  for (const k of S.core.kerbs) {
    if (k.cls !== 'busway' || k.kind !== 'street') continue;
    const line = []; S.along([...k.pts].reduce((o, _, i, a) => (i % 2 ? o : [a[i], a[i + 1], ...o]), []), TILE, (p) => { if (under(p.x + p.nx * 0.8, p.z + p.nz * 0.8) && under(p.x + p.nx * 1.5, p.z + p.nz * 1.5) && Math.abs(S.y(p.x + p.nx * 0.5, p.z + p.nz * 0.5)) < 0.003) line.push(p); });
    const mid = (p) => [p.x + p.nx * 0.47, p.z + p.nz * 0.47]; let last = null; // in a bend the tiles would lie over each other
    for (const p of line) { const m = mid(p); if (last && Math.hypot(m[0] - last[0], m[1] - last[1]) < TILE - 0.006) continue; last = m; out.push(p); }
  }
  return out;
}
const made = new WeakMap();
function plan(S) {
  if (made.has(S)) return made.get(S);
  const tiles = kerbs(S), n = tiles.length, at = (u, back) => { const p = tiles[Math.max(0, Math.min(n - 1, Math.round(u * (n - 1))))]; return { x: p.x + p.nx * back, z: p.z + p.nz * back, h: p.h }; }, things = [];
  if (n > 20) {
    for (const u of [0.16, 0.5, 0.84]) things.push({ kind: 'post', ...at(u, 1.05) });
    for (const u of [0.24, 0.6]) things.push({ kind: 'board', ...at(u, 2.6) });
    for (const u of [0.36, 0.72]) things.push({ kind: 'rail', ...at(u, 2.7) });
    for (const u of [0, 1]) things.push({ kind: 'bollard', ...at(u, 0.95) });
  }
  const p = { tiles, things }; made.set(S, p); return p;
}
const R = { post: 0.15, board: 0.7, rail: 1.1, bollard: 0.2 };
export function claim(S) { const p = plan(S); p.keep = p.things.filter((t) => S.claim(id, t.x, t.z, R[t.kind], { kind: t.kind })); }

const DRAW = {
  post(o) {
    foot(o, { r: 0.09, bolts: 0, mat: STEEL }); lathe(o, STEEL, [[0.038, 0.03], [0.038, 2.95], ...dome(0.038, 2.95, 0.03, 2)], { n: 10 });
    for (const y of [2.3, 2.75]) clamp(o, 0.038, { lug: false, at: [0, y, 0] });
    for (const e of [1, -1]) o.put([e * 0.045, 2.52, 0], [0, e * Math.PI / 2, 0], () => { plate(o, DARK, 0.44, 0.6, { t: 0.004 }); o.quad('busway_white', [-0.205, -0.2, 0.0055], [0.205, -0.2, 0.0055], [0.205, 0.1, 0.0055], [-0.205, 0.1, 0.0055]); o.quad('busway_yellow', [-0.205, 0.13, 0.0055], [0.205, 0.13, 0.0055], [0.205, 0.27, 0.0055], [-0.205, 0.27, 0.0055]); });
  },
  board(o) {
    for (const x of [-0.55, 0.55]) { box(o, STEEL, 0.07, 2.1, 0.07, { bevel: 0.004, at: [x, 0.012, 0] }); box(o, STEEL, 0.2, 0.012, 0.2, { bevel: 0, at: [x, 0, 0] }); }
    box(o, DARK, 1.03, 1.2, 0.05, { bevel: 0.006, edges: 'all', open: '', at: [0, 0.82, 0] });
    for (const f of [1, -1]) o.put([0, 1.42, f * 0.0262], [0, f > 0 ? 0 : Math.PI, 0], () => { for (const x of [-0.245, 0.245]) o.quad('busway_white', [x - 0.225, -0.54, 0], [x + 0.225, -0.54, 0], [x + 0.225, 0.54, 0], [x - 0.225, 0.54, 0]); });
  },
  rail(o) {
    for (const x of [-0.95, 0, 0.95]) { bar(o, STEEL, [x, 0, 0], [x, 0.78, 0], 0.05, 0.05); box(o, STEEL, 0.14, 0.01, 0.14, { bevel: 0, at: [x, 0, 0] }); }
    for (const [y, z] of [[0.78, -0.06], [0.72, -0.12], [0.6, -0.1]]) tube(o, STEEL, bend([[-1.05, y - 0.05, z + 0.05], [-1.02, y, z], [1.02, y, z], [1.05, y - 0.05, z + 0.05]], 0.03, 1), 0.02, { n: 6 });
    for (const x of [-0.95, 0, 0.95]) bar(o, STEEL, [x, 0.7, 0], [x, 0.7, -0.13], 0.03, 0.05);
  },
  bollard(o) { lathe(o, DARK, [[0.12, 0], [0.12, 0.03], [0.07, 0.06], [0.07, 0.86], ...dome(0.07, 0.86, 0.06, 3)], { n: 12 }); lathe(o, 'busway_white', [[0.0715, 0.68], [0.0715, 0.76]], { n: 12, cap: false }); },
};

export function build(S, out) {
  const { tiles, keep } = plan(S);
  for (const p of tiles) out.at(p.x + p.nx * (0.17 + TILE / 2), p.z + p.nz * (0.17 + TILE / 2), p.h, (o) => {
    level(o, 'gap_dark', 0, 0, TILE - 0.002, TILE + 0.006, LAY.sheet - 0.002); level(o, 'busway_yellow', 0, 0, TILE - 0.006, TILE - 0.006, LAY.ring);
    for (let i = 0; i < 4; i++) level(o, 'busway_yellow', 0, (i - 1.5) * 0.15, TILE - 0.05, 0.05, LAY.lid + 0.001);
  });
  for (const t of keep) out.stand(t.x, t.z, t.h, DRAW[t.kind]);
}
export const solid = (S) => plan(S).keep.map((t) => ({ post: { x: t.x, z: t.z, r: 0.06, top: 3 }, board: { x: t.x, z: t.z, h: t.h, w: 1.2, d: 0.1, top: 2.1 }, rail: { x: t.x, z: t.z, h: t.h, w: 2.1, d: 0.24, top: 0.9 }, bollard: { x: t.x, z: t.z, r: 0.1, top: 0.95 } }[t.kind]));
