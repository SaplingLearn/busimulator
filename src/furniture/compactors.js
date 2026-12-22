// Solar compactors. v: 0 the pair (rubbish and recycling), 1 one alone, 2 the dark pair of the west end.
import * as K from '../../tools/streets/kit.mjs';
export const id = 'compactors';
export const materials = { compactors_body: { color: 0x48454a, kind: 'paint', vary: 0.05 }, compactors_blue: { color: 0x1f4694, kind: 'paint', vary: 0.04 } };
const half = (it) => (it.v === 1 ? 0.3175 : 0.64);
export const types = { compactor: { size: 0.42, solid: (it) => [half(it), 0.34, 1.264],
  mid(o, v) { for (const x of v === 1 ? [0] : [-0.3195, 0.3195]) K.box(o, 'compactors_body', 0.635, 1.264, 0.68, { bevel: 0.06, at: [x, 0, 0] }); },
  far(o, v) { K.box(o, 'compactors_body', v === 1 ? 0.635 : 1.27, 1.264, 0.68, { bevel: 0 }); },
} };
/** The avenue's bins of the map are these pairs; elsewhere the city's own list of them. */
export function place(P) {
  for (const p of compactorPoints(P)) {
    const pair = p.pair, w = pair ? 1.27 : 0.635; let q = null;
    for (let d = 0; d <= 2.4 && !q; d += 0.2) for (let k = 0; k < (d ? 16 : 1) && !q; k++) { const x = p.x + Math.cos(k * Math.PI / 8) * d, z = p.z + Math.sin(k * Math.PI / 8) * d; if (P.room(x, z, P.facing(x, z), w, 0.68)) q = { x, z, d }; }
    P.tally('compactor', q); if (q) P.addBox('compactor', q.x, q.z, P.facing(q.x, q.z), pair ? (q.x < -900 ? 2 : 0) : 1, w, 0.68);
  }
}
/** True for a bin of the map that is one of these. Also asked by litter_baskets.js. */
export const isCompactor = (P, p) => p.type === 0 || (p.z > -260 + 0 && P.commAve(p.x, p.z));
export function compactorPoints(P) {
  const out = [];
  for (const p of P.R?.bins ?? []) if (isCompactor(P, p)) { const near = out.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 5); if (near) { near.pair = true; continue; } out.push({ x: p.x, z: p.z, pair: p.type !== 0 || P.hash01(Math.round(p.x), Math.round(p.z), 5) < 0.6 }); }
  return out;
}
