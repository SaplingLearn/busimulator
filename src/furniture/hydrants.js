// Fire hydrants. v: 0 Boston, 1 Brookline, 2 Cambridge, 3 the red one in Cambridge.
import * as K from '../../tools/streets/kit.mjs';
export const id = 'hydrants';
export const materials = {
  hydrants_black: { color: 0x212025, kind: 'paint', vary: 0.05 },
  hydrants_yellow: { color: 0xd99f06, kind: 'paint', vary: 0.08 },
  hydrants_silver: { color: 0xb9bdc0, kind: 'paint', vary: 0.04 },
  hydrants_blue: { color: 0x2a5ca8, kind: 'paint', vary: 0.04 },
  hydrants_red: { color: 0xb3282d, kind: 'paint', vary: 0.04 },
};
export const PAINT = [['hydrants_black', 'hydrants_yellow'], ['hydrants_black', 'hydrants_black'], ['hydrants_silver', 'hydrants_blue'], ['hydrants_red', 'hydrants_red']];
export const types = { hydrant: { size: 0.22, solid: [0.17, 0.17, 0.85],
  dress(it, P) { const t = P.town(it.x, it.z); it.v = t === 'boston' ? 0 : t === 'brookline' ? 1 : Math.hypot(it.x - 208, it.z + 493) < 4 ? 3 : 2; },
  mid(o, v) { const [a, b] = PAINT[v]; K.lathe(o, a, [[0.15, 0], [0.15, 0.13], [0.095, 0.14], [0.095, 0.6], [0.15, 0.61, b], [0.15, 0.65], [0.05, 0.83]], { n: 8 }); },
  far(o, v) { const [a, b] = PAINT[v]; K.box(o, a, 0.22, 0.6, 0.22, { bevel: 0 }); K.box(o, b, 0.24, 0.22, 0.24, { bevel: 0, at: [0, 0.6, 0] }); },
} };
/** The recorded ones; src/street-furniture-place.js adds some by rule where no list is complete. */
export function place(P) {
  for (const p of P.R?.hydrants ?? []) { const q = P.tally('hydrant', P.settle(p.x, p.z, types.hydrant.size)); if (q) P.add('hydrant', q.x, q.z, P.facing(q.x, q.z) + Math.PI); } // the large cap looks at the street
}
