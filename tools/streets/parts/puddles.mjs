// Damp places: a dark wet patch with a little water in it at the foot of some kerb ramps and in a few gutters
// (docs/streets/planting.md 1.6, sizes ESTIMATE). The close tier has no mirror: the water is the tone of an overcast
// sky, small, inside a wide damp rim, so that it reads as wet asphalt first.
import { LAY } from '../kit.mjs';
import { rand } from '../site.mjs';

export const id = 'puddles';
export const order = 70;
export const budget = 160;
export const materials = { puddles_damp: { color: 0x7d838f, kind: 'plain', vary: 0.04 }, puddles_wet: { color: 0x666d79, kind: 'plain', vary: 0.04 }, puddles_water: { color: 0xa9bccb, kind: 'glass', vary: 0.05 } };
/** The outline of a puddle a long and b wide, uneven, against the kerb at z = +0.0 of the item. */
const shape = (v, a, b, k, y) => Array.from({ length: 12 }, (_, i) => { const t = -(i / 12) * Math.PI * 2, q = k * (0.82 + 0.3 * rand('puddle', v, i)); return [Math.cos(t) * a * q, y, Math.sin(t) * b * q]; });

export function claim(S) {
  for (const r of S.ramps) { // the ramp's foot, on the road
    if (S.rand(id, r.x, r.z) > 0.16 || S.zone(r.x, r.z) === 'far') continue;
    const v = Math.floor(S.rand(id, r.z, r.x) * 5), side = (S.rand(id, r.x, r.z, 's') - 0.5) * r.half, x = r.x - r.nx * 0.34 - r.nz * side, z = r.z - r.nz * 0.34 + r.nx * side;
    if (S.surface(x, z) !== 'carriageway' && S.surface(x, z) !== 'crossing') continue;
    S.claim(id, x, z, 0.32, { h: S.facing(r.nx, r.nz), v, a: 0.5 + 0.35 * S.rand(id, x, z, 'a') });
  }
}
export function build(S, out) {
  for (const p of S.claimed(id)) out.at(p.x, p.z, p.h, (o) => {
    o.poly('puddles_damp', shape(p.v, p.a * 1.25, 0.32, 1, LAY.sheet)); o.poly('puddles_wet', shape(p.v, p.a, 0.24, 1, LAY.ring)); o.poly('puddles_water', shape(p.v + 9, p.a * 0.72, 0.15, 1, LAY.lid));
  });
}
