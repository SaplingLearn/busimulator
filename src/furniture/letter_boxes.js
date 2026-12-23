// Letter boxes. v: 0 the blue one, 1 the olive relay box (slightly larger, no slot), 2 a blue one gone pale in the sun.
// Seen in city photos of 2023 and 2026 (docs/streets/furniture.md P15 to P17): the barrel lies along the kerb, its two
// ends are flat riveted sheets that stand a little proud of the curved one. Sizes are ESTIMATE. No emblem, no words.
import * as K from '../../tools/streets/kit.mjs';
import { rand } from './shared.js';
export const id = 'letter_boxes';
export const materials = {
  letter_boxes_blue: { color: 0x1f3a73, kind: 'paint', vary: 0.05 },
  letter_boxes_faded: { color: 0x3f5784, kind: 'paint', vary: 0.05 },
  letter_boxes_olive: { color: 0x5b5c48, kind: 'paint', vary: 0.05 },
  letter_boxes_rub: { color: 0x5673a6, kind: 'paint', vary: 0.05 },        // edges rubbed by sleeves and bags
  letter_boxes_rub_olive: { color: 0x83836a, kind: 'paint', vary: 0.05 },
  letter_boxes_rivet: { color: 0x3b5690, kind: 'paint', vary: 0.05 },
  letter_boxes_rivet_olive: { color: 0x74745c, kind: 'paint', vary: 0.05 },
  letter_boxes_label: { color: 0xc9ccc8, kind: 'plain', vary: 0.05 },      // blank
  letter_boxes_sticker: { color: 0xa9a59a, kind: 'plain', vary: 0.1 },
  letter_boxes_sticker_red: { color: 0x9c4a40, kind: 'plain', vary: 0.1 },
  letter_boxes_scratch: { color: 0x8a8f98, kind: 'metal', vary: 0.1 },     // bare steel
  letter_boxes_dirt: { color: 0x8b867b, kind: 'soil', vary: 0.08 },
};
/** By v: paint, its rubbed edge, its rivets. */
export const PAINT = [
  ['letter_boxes_blue', 'letter_boxes_rub', 'letter_boxes_rivet'],
  ['letter_boxes_olive', 'letter_boxes_rub_olive', 'letter_boxes_rivet_olive'],
  ['letter_boxes_faded', 'letter_boxes_rub', 'letter_boxes_rub'],
];
/** Metres: width, depth, height, where the body starts above its feet; skin: how far the curved sheet lies inside the ends. */
export const SIZE = (v) => (v === 1 ? { w: 0.6, d: 0.58, h: 1.34, y0: 0.12, skin: 0.006 } : { w: 0.53, d: 0.52, h: 1.25, y0: 0.115, skin: 0.006 });
/** The outline of an end, seen from outside: n steps round the top. */
export const arch = ({ d, h, y0 }, n, cut = 0) => {
  const r = d / 2 - cut, cy = h - d / 2;
  return [[-r, y0], [r, y0], ...Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [r * Math.cos(a), cy + r * Math.sin(a)]; })];
};
/** Draw fn on the end at +x (s 1) or -x (s -1): its +z looks outwards. */
export const end = (o, S, s, fn, off = 0) => o.put([s * (S.w / 2 - off), 0, 0], [0, (s * Math.PI) / 2, 0], fn);
/** The curved sheet, front to back, w wide. */
export function skin(o, mat, S, n, w, cut = 0) {
  const P = arch(S, n, cut).slice(1); P.push([-P[0][0], S.y0]);
  for (let i = 0; i + 1 < P.length; i++) { const [z0, a] = P[i], [z1, b] = P[i + 1]; if (Math.abs(z0 - z1) + Math.abs(a - b) > 1e-6) o.quad(mat, [-w / 2, a, z0], [w / 2, a, z0], [w / 2, b, z1], [-w / 2, b, z1]); }
}
function afar(o, v, n, near) {
  const S = SIZE(v), [paint, rub] = PAINT[v], z = S.d / 2, cy = S.h - z, q = (m, x, y, w, h, k = 0.004) => o.quad(m, [x - w / 2, y - h / 2, z + k], [x + w / 2, y - h / 2, z + k], [x + w / 2, y + h / 2, z + k], [x - w / 2, y + h / 2, z + k]);
  const B = near ? S : { ...S, y0: 0.06 };
  skin(o, paint, B, n, S.w);
  for (const s of [-1, 1]) end(o, B, s, () => o.poly(paint, arch(B, n).map(([x, y]) => [x, y, 0])));
  if (v !== 1) q('gap_dark', 0, cy - 0.022, 0.4, 0.05);
  if (!near) return;
  for (const x of [-1, 1]) for (const y of [-1, 1]) K.box(o, paint, 0.05, S.y0, 0.05, { bevel: 0, open: '-y +y', at: [x * (S.w / 2 - 0.04), 0, y * (z - 0.04)] });
  if (v !== 1) { q('letter_boxes_label', 0, cy - 0.11, 0.2, 0.06); q('letter_boxes_label', -0.06, 0.56, 0.13, 0.17); q(rub, 0, cy + 0.012, 0.3, 0.014, 0.03); }
  q('gap_dark', 0, v === 1 ? 0.27 : 0.2, S.w - 0.12, 0.008); // the lower edge of the service door
}
const half = (v) => { const S = SIZE(v); return [S.w / 2, S.d / 2, S.h]; };
export const types = { postbox: { size: 0.32, solid: (it) => half(it.v),
  mid(o, v) { afar(o, v, 6, true); },
  far(o, v) { afar(o, v, 3, false); },
} };
/** The recorded ones; the olive box stands beside the blue one opposite Granby St (seen 2023-09, P17). */
export function place(P) {
  for (const p of P.R?.postboxes ?? []) {
    const q = P.tally('postbox', P.settle(p.x, p.z, 0.32)); if (!q) continue;
    const h = P.facing(q.x, q.z), relay = Math.hypot(p.x - 196, p.z - 38) < 6;
    P.add('postbox', q.x, q.z, h, !relay && rand(id, q.x, q.z, 'faded') < 0.22 ? 2 : 0);
    if (relay) for (const a of [0.74, -0.74, 0.95, -0.95, 1.3, -1.3]) { const [x, z] = P.local(q.x, q.z, h, a, 0); if (P.stands(x, z, 0.3, false, 0.08)) { P.add('postbox', x, z, h, 1); break; } }
  }
}
