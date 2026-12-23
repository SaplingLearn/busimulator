// The glass shelters at the bus stops from close by: feet and collars of the posts, the round clamps that hold the panes and
// their edges, the gutter lip and the lamp under the roof, hinges and locks of the blank poster case, the split seat.
// Place and size come from src/bus-stops.js, which also draws the far shape. docs/streets/furniture.md 1.3; fittings ESTIMATE.
import { box, bar, foot, lathe, disc, hinge, bolt } from '../kit.mjs';
import { busStopPlaces, BUS_SHELTER as B } from '../../../src/bus-stops.js';

export const id = 'bus_shelters';
export const order = 70;
export const budget = 2300;
export const materials = {
  bus_shelters_silver: { color: 0xb9bbbb, kind: 'metal', vary: 0.03 }, bus_shelters_black: { color: 0x15171a, kind: 'paint', vary: 0.03 },
  bus_shelters_edge: { color: 0x7fa39a, kind: 'glass', vary: 0.02 }, bus_shelters_seat: { color: 0x7e3236, kind: 'plastic', vary: 0.06 }, bus_shelters_lamp: { color: 0xd8dbd6, kind: 'plastic', vary: 0 },
};
const SILVER = 'bus_shelters_silver', BLACK = 'bus_shelters_black', EDGE = 'bus_shelters_edge';
const made = new WeakMap();
/** The stops of the game, one list for all parts. */
export function stops(S) { if (!made.has(S)) made.set(S, busStopPlaces({ net: S.net, ground: S.ground, surface: S.core, collision: S.collision })); return made.get(S); }
const shelters = (S) => stops(S).filter((p) => p.shelter).map((p) => p.shelter);

export function claim(S) { for (const s of shelters(S)) for (const x of [-1.5, -0.5, 0.5, 1.5]) S.claim(id, s.x + Math.cos(s.h) * x, s.z - Math.sin(s.h) * x, 0.8, {}); }

export function build(S, out) {
  const a = B.L / 2, d = B.D / 2, gz = d - 0.05, r = B.post, [g0, g1] = B.glass, pitch = (B.L - 0.2) / 3;
  for (const s of shelters(S)) out.stand(s.x, s.z, s.h, (o) => {
    // feet, and the collar where a post meets the roof
    const posts = [[-a + r, -d * 0.94], [-a + r, d * 0.94], [a - B.caseT / 2, -B.caseW / 2 + 0.06], [a - B.caseT / 2, B.caseW / 2 - 0.06], [-a + 0.1 + pitch, d * 0.94], [-a + 0.1 + 2 * pitch, d * 0.94]];
    for (const [x, z] of posts) { foot(o, { r: 0.085, bolts: 0, grout: 0.012, t: 0.012, mat: SILVER, at: [x, 0, z] }); lathe(o, SILVER, [[r + 0.012, B.H - B.roof - 0.05], [r + 0.012, B.H - B.roof]], { n: 8, cap: false, at: [x, 0, z] }); }
    // the panes: green edges, two round clamps on each side
    const pane = (x0, x1) => {
      for (const y of [g0, g1]) bar(o, EDGE, [x0, y, 0], [x1, y, 0], 0.012, 0.012);
      for (const x of [x0, x1]) bar(o, EDGE, [x, g0, 0], [x, g1, 0], 0.012, 0.012, { ends: false });
      for (const x of [x0 + 0.05, x1 - 0.05]) for (const y of [g0 + 0.3, g1 - 0.3]) for (const f of [1, -1]) o.put([x, y, f * 0.006], [f * Math.PI / 2, 0, 0], () => lathe(o, SILVER, [[0.036, 0], [0.036, 0.012], [0.028, 0.017]], { n: 8 }));
    };
    o.put([0, 0, gz], null, () => { for (let k = 0; k < 3; k++) pane(-a + 0.12 + k * pitch, -a + 0.08 + (k + 1) * pitch); });
    o.put([-a + 0.05, 0, 0], [0, -Math.PI / 2, 0], () => pane(-d + 0.35, gz - 0.04));
    // roof: a thin lip along the edge, a seam across it, the lamp under it
    const w = B.L + 2 * B.over, z0 = -d - B.over, z1 = d + B.over * 0.4;
    for (const z of [z0, z1]) box(o, BLACK, w + 0.02, 0.03, 0.02, { bevel: 0, open: '', at: [0, B.H - 0.02, z] });
    for (const x of [-w / 2, w / 2]) box(o, BLACK, 0.02, 0.03, z1 - z0, { bevel: 0, open: '', at: [x, B.H - 0.02, (z0 + z1) / 2] });
    box(o, 'bus_shelters_lamp', 1.6, 0.045, 0.14, { bevel: 0, open: '+y', at: [-0.2, B.H - B.roof - 0.045, 0.05] });
    // the poster case: frame, hinges at the top, two locks
    for (const e of [1, -1]) o.put([a - B.caseT / 2 + e * (B.caseT / 2), 0, 0], [0, e * Math.PI / 2, 0], () => {
      const h0 = B.caseH[0] + 0.03, h1 = B.caseH[1] - 0.03, ww = B.caseW / 2 - 0.03;
      for (const y of [h0, h1]) bar(o, BLACK, [-ww, y, 0.008], [ww, y, 0.008], 0.05, 0.02);
      for (const x of [-ww, ww]) bar(o, BLACK, [x, h0, 0.008], [x, h1, 0.008], 0.05, 0.02, { ends: false });
      for (const x of [-0.4, 0.4]) hinge(o, 0.1, { mat: 'stainless', leaves: false, at: [x, B.caseH[1] - 0.005, 0.01], turn: [0, 0, Math.PI / 2] });
      for (const x of [-0.45, 0.45]) disc(o, 'stainless', 0.016, { n: 6, y: 0, at: [x, h0, 0.0195], turn: [Math.PI / 2, 0, 0] });
    });
    // the seat for two: a rounded front, a joint in the middle, an arm
    const q = B.seat, zc = gz - 0.12 - q.d / 2;
    box(o, 'bus_shelters_seat', q.w - 0.01, 0.022, q.d + 0.02, { bevel: 0.01, at: [-0.2, q.y - 0.002, zc] });
    o.put([-0.2, q.y + 0.021, zc], null, () => o.quad('gap_dark', [-0.005, 0, q.d / 2], [0.005, 0, q.d / 2], [0.005, 0, -q.d / 2], [-0.005, 0, -q.d / 2]));
    for (const z of [-0.12, 0.12]) bolt(o, 0.012, { mat: 'stainless', kind: 'dome', at: [-0.2 + 0.3, q.y + 0.02, zc + z] });
    bar(o, BLACK, [-0.2, q.y + 0.02, zc - 0.14], [-0.2, q.y + 0.2, zc - 0.14], 0.025, 0.025); bar(o, BLACK, [-0.2, q.y + 0.2, zc - 0.16], [-0.2, q.y + 0.2, zc + 0.16], 0.04, 0.025);
  });
}

/** The panes and the seat; posts, case and roof stop the player as drawn by src/transit.js. */
export const solid = (S) => shelters(S).flatMap((s) => {
  const p = (x, z, w, d, top) => ({ x: s.x + Math.cos(s.h) * x + Math.sin(s.h) * z, z: s.z - Math.sin(s.h) * x + Math.cos(s.h) * z, h: s.h, w, d, top });
  const a = B.L / 2, d = B.D / 2, q = B.seat;
  return [p(0, d - 0.05, B.L, 0.08, 2.2), p(-a + 0.05, 0.12, 0.08, B.D - 0.35, 2.2), p(a - B.caseT / 2, 0, B.caseT, B.caseW, 2.3), p(-0.2, d - 0.17 - q.d / 2, q.w, q.d, q.y)];
});
