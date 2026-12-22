// The other litter bins, by place.
import * as K from '../../tools/streets/kit.mjs';
import { isCompactor } from './compactors.js';
export const id = 'litter_baskets';
export const materials = { litter_baskets_dark: { color: 0x2f3337, kind: 'paint', vary: 0.06 } };
export const types = { bin: { size: 0.32, solid: [0.29, 0.29, 1.0],
  mid(o) { K.box(o, 'litter_baskets_dark', 0.52, 1, 0.52, { bevel: 0.02 }); },
  far(o) { K.box(o, 'litter_baskets_dark', 0.52, 1, 0.52, { bevel: 0 }); },
} };
export function place(P) {
  const done = [];
  for (const p of P.R?.bins ?? []) { if (isCompactor(P, p) || done.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1.5)) continue; done.push(p); const q = P.tally('bin', P.settle(p.x, p.z, 0.32)); if (q) P.add('bin', q.x, q.z, P.facing(q.x, q.z), 0); }
}
