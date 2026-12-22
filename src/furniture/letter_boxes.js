// Letter boxes. v: 0 the blue one, 1 the olive relay box.
import * as K from '../../tools/streets/kit.mjs';
export const id = 'letter_boxes';
export const materials = { letter_boxes_blue: { color: 0x1f3a73, kind: 'paint', vary: 0.05 }, letter_boxes_olive: { color: 0x5b5c48, kind: 'paint', vary: 0.05 } };
export const types = { postbox: { size: 0.32, solid: [0.265, 0.26, 1.25],
  mid(o, v) { K.box(o, v ? 'letter_boxes_olive' : 'letter_boxes_blue', 0.53, 1.25, 0.52, { bevel: 0.12 }); },
  far(o, v) { K.box(o, v ? 'letter_boxes_olive' : 'letter_boxes_blue', 0.53, 1.25, 0.52, { bevel: 0.12 }); },
} };
export function place(P) {
  for (const p of P.R?.postboxes ?? []) { const q = P.tally('postbox', P.settle(p.x, p.z, 0.32)); if (q) P.add('postbox', q.x, q.z, P.facing(q.x, q.z)); }
}
