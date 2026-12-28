// The things in the courts behind the buildings seen close by: the units with their coils, fan guard and pipes to the wall,
// pallets board by board, crates (sizes and places: src/furniture/yard_things.js).
import * as K from '../kit.mjs';
import { CRATES, PALLETS, boxOf, materials as own } from '../../../src/furniture/yard_things.js';

export const id = 'yard_things';
export const order = 50;
export const budget = 2600;
export const materials = { ...own, yard_things_pipe: { color: 0x2c2d2f, kind: 'rubber', vary: 0.06 } };
export function claim() {} // the game stands them there

function fan(o, y) { // the guard over the fan, seen from outside: a dark disc, rings, spokes, a hub
  o.poly('yard_things_fan', K.circle(0.32, 14).map(([x, z]) => [x, y, -z]));
  for (const r of [0.32, 0.23, 0.14]) { const P = K.circle(r, 14); for (let i = 0; i < 14; i++) { const a = P[i], b = P[(i + 1) % 14], q = (r - 0.012) / r; o.quad('yard_things_coil', [a[0], y + 0.012, -a[1]], [b[0], y + 0.012, -b[1]], [b[0] * q, y + 0.012, -b[1] * q], [a[0] * q, y + 0.012, -a[1] * q]); } }
  o.poly('yard_things_case', K.circle(0.075, 8).map(([x, z]) => [x, y + 0.016, -z]));
}
/** The two pipes of a unit: out of its back, up a little and level into the wall, where a cover plate closes the hole. */
function pipes(o, { d, foot }, back) {
  const wall = -d / 2 - back, y = foot + 0.42;
  for (const [x, r] of [[0.2, 0.02], [0.27, 0.012]]) K.tube(o, 'yard_things_pipe', [[x, foot + 0.2, -d / 2 + 0.01], [x, foot + 0.2, -d / 2 - 0.1], [x, y, -d / 2 - 0.16], [x, y, wall - 0.02]], r, { n: 5 });
  o.put([0.235, y - 0.07, wall], null, () => K.box(o, 'yard_things_case', 0.15, 0.14, 0.02, { bevel: 0, open: '-z' }));
}
function unit(o, v) {
  const b = boxOf(v), { w, d, h, foot } = b, top = foot + h;
  K.box(o, 'yard_things_slab', w + 0.16, foot, d + 0.16, { bevel: 0.012, edges: 'top', open: '-y' });
  K.box(o, 'yard_things_coil', w - 0.05, h - 0.13, d - 0.05, { bevel: 0, open: '-y+y', at: [0, foot + 0.06, 0] });
  K.box(o, 'yard_things_case', w, 0.07, d, { bevel: 0.01, edges: 'top', at: [0, top - 0.07, 0] }); K.box(o, 'yard_things_case', w, 0.06, d, { bevel: 0, open: '-y', at: [0, foot, 0] });
  for (const x of [-1, 1]) for (const z of [-1, 1]) K.box(o, 'yard_things_case', 0.05, h - 0.13, 0.05, { bevel: 0, open: '-y+y', at: [x * (w / 2 - 0.025), foot + 0.06, z * (d / 2 - 0.025)] });
  for (let y = foot + 0.13; y < top - 0.1; y += 0.075) for (const s of [0, 1, 2, 3]) { if (v && s === 0) continue; const L = (s % 2 ? d : w) / 2 - 0.05, e = (s % 2 ? w : d) / 2 - 0.014; o.put([0, 0, 0], [0, (s * Math.PI) / 2, 0], () => o.quad('yard_things_case', [-L, y, e], [L, y, e], [L, y + 0.022, e + 0.006], [-L, y + 0.022, e + 0.006])); }
  if (v) o.put([-0.06, foot + 0.41, d / 2 - 0.02], [Math.PI / 2, 0, 0], () => fan(o, 0.02)); else fan(o, top + 0.002);
}
function pallets(o, R) {
  const { w, d, one } = PALLETS;
  for (let i = 0; i < 6; i++) o.put([0.05 * (R(`x${i}`) - 0.5), i * one, 0.05 * (R(`z${i}`) - 0.5)], [0, 0.05 * (R(`t${i}`) - 0.5), 0], () => {
    for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) K.box(o, 'yard_things_wood_dark', 0.1, 0.095, 0.12, { bevel: 0, open: '-y+y', at: [x * (w / 2 - 0.05), 0.012, z * (d / 2 - 0.06)] });
    for (const z of [-1, 0, 1]) K.box(o, 'yard_things_wood_dark', w, 0.012, 0.1, { bevel: 0, at: [0, 0, z * (d / 2 - 0.05)] });
    for (let k = 0; k < (i === 5 ? 7 : 3); k++) { const n = i === 5 ? 6 : 2; K.box(o, 'yard_things_wood', i === 5 ? w : w, 0.022, 0.1, { bevel: 0, at: [0, 0.107, (k / n - 0.5) * (d - 0.1)] }); }
  });
}
function crates(o, R) {
  const { w, d, one } = CRATES;
  for (let i = 0; i < 4; i++) o.put([0, i * one, 0], [0, 0.07 * (R(`c${i}`) - 0.5), 0], () => {
    K.box(o, 'yard_things_crate', w - 0.03, one - 0.03, d - 0.03, { bevel: 0, open: i ? '-y' : '' }); K.box(o, 'yard_things_crate', w, 0.035, d, { bevel: 0.006, at: [0, one - 0.045, 0] });
    for (const s of [0, Math.PI]) o.put([0, 0, 0], [0, s, 0], () => o.quad('yard_things_fan', [-0.07, one - 0.11, d / 2 - 0.013], [0.07, one - 0.11, d / 2 - 0.013], [0.07, one - 0.075, d / 2 - 0.013], [-0.07, one - 0.075, d / 2 - 0.013]));
  });
}
export function build(S, out) {
  for (const it of S.furniture) if (it.t === 'yardthing') { const k = Math.floor(S.rand(id, it.x, it.z, 'v') * 5), R = (w) => S.rand(id, k, w); out.stand(it.x, it.z, it.h, (o) => (it.v < 2 ? unit(o, it.v) : it.v === 2 ? pallets(o, R) : crates(o, R)));
    // the pipes by themselves (nobody gets behind a unit), where the wall is the first thing behind it
    if (it.v < 2) { const b = boxOf(it.v), far = it.back ?? 0.32, inWall = (v) => S.buildingPoly(it.x - Math.sin(it.h) * (b.d / 2 + v), it.z - Math.cos(it.h) * (b.d / 2 + v)); let back = far - 0.15; if (inWall(back)) continue; while (back < far && !inWall(back + 0.02)) back += 0.02; out.stand(it.x, it.z, it.h, (o) => pipes(o, b, back)); }
  }
}
