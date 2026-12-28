// The low blocks of pink granite people sit on at Marsh Plaza: at the lawns' edges and at the beds beside the chapel's steps.
// v 0 the long one, 1 the short one. Places: src/marsh-plaza.js. That they are there and how long: photographs and air photos;
// height and depth ESTIMATE (refs/survey/marsh-plaza.md). +z: the plaza's side.
import * as K from '../../tools/streets/kit.mjs';
import { BENCHES } from '../marsh-plaza.js';
export const id = 'marsh_benches';
export const materials = {
  marsh_benches_granite: { color: 0xc3a498, kind: 'stone', vary: 0.05 }, marsh_benches_foot: { color: 0x9c847b, kind: 'stone', vary: 0.04 },
  marsh_benches_joint: { color: 0x7d6a63, kind: 'plain', vary: 0 },
};
export const LONG = [2.75, 1.2], DEEP = 0.56, HIGH = 0.45, FOOT = 0.06, IN = 0.03;
/** bevel 0: from afar. */
export function block(o, v, bevel = 0) {
  const l = LONG[v];
  if (!bevel) { K.box(o, 'marsh_benches_granite', l, HIGH, DEEP, { bevel: 0 }); return; }
  K.box(o, 'marsh_benches_foot', l - 2 * IN, FOOT, DEEP - 2 * IN, { bevel: 0, open: '-y +y' });
  K.box(o, 'marsh_benches_granite', l, HIGH - FOOT, DEEP, { bevel, edges: 'all', open: '', at: [0, FOOT, 0] });
  if (v === 0) { // of two stones
    const w = 0.003, z = DEEP / 2 + 0.001, y = HIGH + 0.001, m = 'marsh_benches_joint';
    o.quad(m, [-w, FOOT + 0.01, z], [w, FOOT + 0.01, z], [w, HIGH - bevel, z], [-w, HIGH - bevel, z]);
    o.quad(m, [-w, y, z - bevel], [w, y, z - bevel], [w, y, bevel - z], [-w, y, bevel - z]);
  }
}
export const types = { marshbench: { size: 0.4, solid: (it) => [LONG[it.v] / 2, DEEP / 2, HIGH], mid: (o, v) => block(o, v), far: (o, v) => block(o, v) } };
/** Seats: [x, z of the front edge]. */
export const seats = (v) => (v ? [[0, DEEP / 2 - 0.03]] : [-0.85, 0, 0.85].map((x) => [x, DEEP / 2 - 0.03]));
export function place(P) {
  for (const b of BENCHES) P.addBox('marshbench', b.x, b.z, b.h, b.v, LONG[b.v], DEEP);
}
