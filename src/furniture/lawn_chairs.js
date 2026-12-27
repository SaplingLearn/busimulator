// What people sit on before the College of Communication: lawn chairs of slats with wide arms (v: the colour, CHAIR_COLOURS),
// red round tables with six fixed seats, plain granite benches without a back. Places: src/com-plaza.js. Sizes ESTIMATE, common ones.
import * as K from '../../tools/streets/kit.mjs';
import { CHAIR_COLOURS, COM_BENCHES, COM_CHAIRS, COM_TABLES } from '../com-plaza.js';
import { rand } from './shared.js';
export const id = 'lawn_chairs';
const TONE = { white: 0xe6e4dd, red: 0xc2403a, blue: 0x69aecb, green: 0xa3ba48, yellow: 0xe3bf42, orange: 0xdd7738 };
export const materials = {
  ...Object.fromEntries(CHAIR_COLOURS.map((c) => [`lawn_chairs_${c}`, { color: TONE[c], kind: 'paint', vary: 0.05 }])),
  lawn_chairs_table: { color: 0xb5382f, kind: 'paint', vary: 0.05 }, lawn_chairs_post: { color: 0x8f2c26, kind: 'paint', vary: 0.05 },
  lawn_chairs_granite: { color: 0xc4bdb3, kind: 'stone', vary: 0.05 }, lawn_chairs_block: { color: 0xa39c93, kind: 'stone', vary: 0.05 },
};
export const chairPaint = (v) => `lawn_chairs_${CHAIR_COLOURS[v]}`;
export const CHAIR = { w: 0.74, front: 0.41, back: 0.27, top: 0.98, arm: 0.6, z0: -0.3, z1: 0.36, lean: 0.36 };
export const TABLE = { r: 0.58, h: 0.74, seat: 0.45, at: 0.95, sr: 0.18 };
export const SLAB = { l: 2.4, d: 0.5, h: 0.44 };
/** The seats: [x, z of the front edge, turn, at a table]. */
export const seats = (t) => (t === 'lawnchair' ? [[0, 0.2, 0, false]] : t === 'redtable' ? Array.from({ length: 6 }, (_, k) => { const a = (k * Math.PI) / 3; return [Math.cos(a) * (TABLE.at - TABLE.sr), Math.sin(a) * (TABLE.at - TABLE.sr), Math.atan2(-Math.cos(a), -Math.sin(a)), true]; }) : [-0.75, 0, 0.75].map((x) => [x, SLAB.d / 2, 0, false]));

/** The chair; slats: how many in the seat and in the back (0: one board each). */
export function chair(o, m, slats = 0) {
  const C = CHAIR, h = C.w / 2, s = h - 0.09, dz = C.z1 - C.z0, tilt = Math.atan2(C.front - C.back, dz), t = 0.022, len = Math.hypot(dz, C.front - C.back);
  const two = (a, b, c, d) => { o.quad(m, a, b, c, d); o.quad(m, d, c, b, a); };
  o.put([0, (C.front + C.back) / 2, (C.z0 + C.z1) / 2], [-tilt, 0, 0], () => { // the seat, falling to the back
    const n = slats || 1, p = len / n; for (let i = 0; i < n; i++) K.box(o, m, 2 * s, t, slats ? p - 0.012 : p, { bevel: 0, open: '', at: [0, -t, -len / 2 + (i + 0.5) * p] });
  });
  const n = slats ? 7 : 3, L = C.top - C.back; // the back: boards side by side, the middle ones longest
  o.put([0, C.back - 0.03, C.z0 + 0.03], [-C.lean, 0, 0], () => { for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) / ((n - 1) / 2 || 1), w = (2 * s) / n, x = u * (s - w / 2) , y = (L / Math.cos(C.lean)) * (1 - 0.16 * u * u), g = slats ? 0.006 : 0; if (slats) K.box(o, m, w - 2 * g, y, t, { bevel: 0, open: '-y', at: [x, 0, 0] }); else two([x - w / 2, 0, 0], [x + w / 2, 0, 0], [x + w / 2, y, 0], [x - w / 2, y, 0]); } });
  for (const e of [-1, 1]) {
    K.box(o, m, 0.12, 0.022, 0.72, { bevel: 0, open: '', at: [e * (h - 0.06), C.arm, 0.04] });                                      // arm
    K.bar(o, m, [e * (h - 0.09), 0, C.z1 - 0.05], [e * (h - 0.09), C.arm, C.z1 - 0.05], 0.03, 0.09, { ends: false });              // front leg
    K.bar(o, m, [e * (s - 0.015), C.front - 0.07, C.z1], [e * (s - 0.015), 0.03, C.z0 - 0.2], 0.03, 0.1, { ends: false });         // the long rail that is the back leg
    if (slats) K.bar(o, m, [e * (h - 0.09), C.arm, C.z0 + 0.02], [e * (h - 0.09), C.back - 0.05, C.z0 + 0.05], 0.03, 0.06, { ends: false });
  }
}
export function table(o, fine = false) {
  const T = TABLE, m = 'lawn_chairs_table', p = 'lawn_chairs_post', n = fine ? 24 : 10;
  K.lathe(o, m, fine ? [[T.r - 0.02, T.h - 0.035], [T.r, T.h - 0.028], [T.r, T.h - 0.006], [T.r - 0.01, T.h]] : [[T.r, T.h - 0.035], [T.r, T.h]], { n });
  K.lathe(o, p, [[0.05, 0], [0.05, T.h - 0.03]], { n: fine ? 10 : 5, cap: false }); if (fine) K.lathe(o, p, [[0.24, 0], [0.24, 0.012], [0.06, 0.03]], { n: 14, cap: false });
  for (let k = 0; k < 6; k++) o.put([0, 0, 0], [0, (k * Math.PI) / 3, 0], () => {
    K.bar(o, p, [0.04, 0.2, 0], [T.at, T.seat - 0.12, 0], 0.04, 0.04, { ends: false }); K.bar(o, p, [T.at, T.seat - 0.14, 0], [T.at, T.seat - 0.02, 0], 0.045, 0.045, { ends: false });
    K.lathe(o, m, [[T.sr, T.seat - 0.03], [T.sr, T.seat]], { n: fine ? 14 : 7, at: [T.at, 0, 0] });
  });
}
export function slab(o, bevel = 0) {
  K.box(o, 'lawn_chairs_granite', SLAB.l, 0.16, SLAB.d, { bevel, open: '', at: [0, SLAB.h - 0.16, 0] });
  for (const e of [-1, 1]) K.box(o, 'lawn_chairs_block', 0.32, SLAB.h - 0.16, SLAB.d - 0.1, { bevel, open: '-y +y', at: [e * 0.8, 0, 0] });
}
export const types = {
  lawnchair: { size: 0.4, solid: [CHAIR.w / 2, 0.42, 0.9], mid: (o, v) => chair(o, chairPaint(v)), far(o, v) {
    const m = chairPaint(v), C = CHAIR, h = C.w / 2; K.box(o, m, C.w, 0.05, 0.66, { bevel: 0, open: '', at: [0, 0.34, 0.03] });
    const b = [[-h + 0.09, 0.3, -0.25], [h - 0.09, 0.3, -0.25], [h - 0.12, C.top, -0.52], [-h + 0.12, C.top, -0.52]]; o.quad(m, ...b); o.quad(m, ...b.reverse());
    for (const e of [-1, 1]) K.box(o, m, 0.12, C.arm, 0.1, { bevel: 0, at: [e * (h - 0.06), 0, C.z1 - 0.05] });
  } },
  redtable: { size: 0.9, solid: [0.8, 0.8, TABLE.h], mid: (o) => table(o), far(o) {
    K.lathe(o, 'lawn_chairs_table', [[TABLE.r, TABLE.h - 0.05], [TABLE.r, TABLE.h]], { n: 6 }); K.box(o, 'lawn_chairs_post', 0.1, TABLE.h - 0.05, 0.1, { bevel: 0, open: '+y -y' });
    for (let k = 0; k < 6; k++) K.box(o, 'lawn_chairs_table', 0.3, 0.05, 0.3, { bevel: 0, open: '', at: [Math.cos((k * Math.PI) / 3) * TABLE.at, 0.4, Math.sin((k * Math.PI) / 3) * TABLE.at] });
  } },
  graniteslab: { size: 0.4, solid: [SLAB.l / 2, SLAB.d / 2, SLAB.h], mid: (o) => slab(o), far(o) { K.box(o, 'lawn_chairs_granite', SLAB.l, SLAB.h, SLAB.d, { bevel: 0 }); } },
};
export function place(P) {
  const put = (t, x, z, h, v, w, d) => { const ok = P.room(x, z, h, w, d, { walkOk: true, apart: 0.05 }); P.tally(t, ok ? { d: 0 } : null); if (ok) P.addBox(t, x, z, h, v, w, d); };
  for (const [x, z, h] of COM_BENCHES) put('graniteslab', x, z, h, 0, SLAB.l, SLAB.d);
  for (const [x, z] of COM_TABLES) put('redtable', x, z, rand(id, x, z) * 1.04, 0, 1.7, 1.7);
  for (const [x, z, tx, tz, v] of COM_CHAIRS) put('lawnchair', x, z, Math.atan2(tx - x, tz - z) + 0.35 * (rand(id, x, z, 'h') - 0.5), v, CHAIR.w, 0.84);
}
