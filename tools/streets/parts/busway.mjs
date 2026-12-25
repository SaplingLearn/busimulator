// The bus station at Kenmore from close by: the stops' posts with blank plates, grey posts that keep buses off the kerb's ends. The canopy, its benches and
// boards are in the building model (tools/closeup/kenmore_station.py), the lamps and the fence elsewhere. Everything stands along the busway's own kerb, under the canopy's outline.
// docs/streets/kenmore.md 2.5; where the posts stand is ESTIMATE. No yellow strip along the kerb: photos of 2021, April 2025 and night 2025 show plain brick to the kerb stone.
import { foot, lathe, dome, plate, clamp } from '../kit.mjs';

export const id = 'busway';
export const order = 83;
export const budget = 1700;
export const materials = { busway_yellow: { color: 0xdda22c, kind: 'sheeting', vary: 0.04 }, busway_steel: { color: 0xb4b9bc, kind: 'metal', vary: 0.03 }, busway_dark: { color: 0x1c1e20, kind: 'paint', vary: 0.03 }, busway_white: { color: 0xe6e8e4, kind: 'sheeting', vary: 0.02 } };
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
    for (const u of [0.22, 0.415, 0.878]) things.push({ kind: 'post', ...at(u, 1.05) });
    for (const u of [0, 1]) things.push({ kind: 'bollard', ...at(u, 0.95) });
  }
  const p = { tiles, things }; made.set(S, p); return p;
}
const R = { post: 0.15, bollard: 0.2 };
export function claim(S) { const p = plan(S); p.keep = p.things.filter((t) => S.claim(id, t.x, t.z, R[t.kind], { kind: t.kind })); }

const DRAW = {
  post(o) {
    foot(o, { r: 0.09, bolts: 0, mat: STEEL }); lathe(o, STEEL, [[0.038, 0.03], [0.038, 2.95], ...dome(0.038, 2.95, 0.03, 2)], { n: 10 });
    for (const y of [2.3, 2.75]) clamp(o, 0.038, { lug: false, at: [0, y, 0] });
    for (const e of [1, -1]) o.put([e * 0.045, 2.52, 0], [0, e * Math.PI / 2, 0], () => { plate(o, DARK, 0.44, 0.6, { t: 0.004 }); o.quad('busway_white', [-0.205, -0.2, 0.0055], [0.205, -0.2, 0.0055], [0.205, 0.1, 0.0055], [-0.205, 0.1, 0.0055]); o.quad('busway_yellow', [-0.205, 0.13, 0.0055], [0.205, 0.13, 0.0055], [0.205, 0.27, 0.0055], [-0.205, 0.27, 0.0055]); });
  },
  bollard(o) { lathe(o, DARK, [[0.12, 0], [0.12, 0.03], [0.07, 0.06], [0.07, 0.86], ...dome(0.07, 0.86, 0.06, 3)], { n: 12 }); lathe(o, 'busway_white', [[0.0715, 0.68], [0.0715, 0.76]], { n: 12, cap: false }); },
};

export function build(S, out) {
  const { keep } = plan(S);
  for (const t of keep) out.stand(t.x, t.z, t.h, DRAW[t.kind]);
}
export const solid = (S) => plan(S).keep.map((t) => ({ post: { x: t.x, z: t.z, r: 0.06, top: 3 }, bollard: { x: t.x, z: t.z, r: 0.1, top: 0.95 } }[t.kind]));
