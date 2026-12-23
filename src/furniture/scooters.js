// Private stand-up scooters that somebody left at a busy rack (docs/streets/furniture.md 1.4: one or two at every busy rack on
// campus, black, LOOK). v: 0 black, 1 dark grey with a pale deck edge. +x is the way it rolls. It leans on its side stand.
import * as K from '../../tools/streets/kit.mjs';
import { rand } from './shared.js';
export const id = 'scooters';
export const materials = {
  scooters_black: { color: 0x1b1c1e, kind: 'paint', vary: 0.05 }, scooters_grey: { color: 0x4a4e53, kind: 'paint', vary: 0.05 },
  scooters_grip: { color: 0x26272a, kind: 'rubber', vary: 0.05 }, scooters_edge: { color: 0x9da2a6, kind: 'metal', vary: 0.05 },
  scooters_mark: { color: 0xb2452f, kind: 'paint', vary: 0.05 },      // rear reflector
};
/** wheel radius and distance between the axles, deck height, bar height, half the bar, how far the stem leans back, how far the whole leans (rad) and stands aside so that its middle is the item's. */
export const SIZE = { r: 0.108, base: 0.86, deck: 0.15, bar: 1.12, half: 0.23, rake: 0.12, lean: 0.13, aside: 0.07 };
export const PAINT = ['scooters_black', 'scooters_grey'];
export const types = { scooter: { size: 0.3, solid: [0.52, 0.17, 1.0],
  mid(o, v) {
    const { r, base, deck, bar, half, rake, lean } = SIZE, x = base / 2, m = PAINT[v];
    o.put([0, 0, -SIZE.aside], [lean, 0, 0], () => {
      for (const s of [-1, 1]) o.put([s * x, r, 0], [Math.PI / 2, 0, 0], () => K.lathe(o, 'rubber', [[r, -0.022], [r, 0.022]], { n: 8 }));
      K.box(o, m, 0.56, 0.045, 0.15, { bevel: 0, open: '', at: [-0.06, deck - 0.045, 0] });
      K.bar(o, m, [0.2, deck - 0.03, 0], [x - 0.03, deck + 0.1, 0], 0.05, 0.05);
      K.bar(o, m, [x - 0.01, r, 0], [x - rake, bar, 0], 0.045, 0.045); K.bar(o, 'scooters_grip', [x - rake, bar, -half], [x - rake, bar, half], 0.03, 0.03);
    });
  },
} };
export function place(P) {
  const racks = P.items.filter((i) => i.t === 'rack' || i.t === 'ring'), done = [];
  for (const k of racks) {
    if (!P.commAve(k.x, k.z, 45) || rand(id, k.x, k.z) > 0.3 || done.filter((d) => Math.hypot(d.x - k.x, d.z - k.z) < 45).length > 0) continue;
    // beside the group: past the end of the hoop, or next to the last one, never in a bicycle's place
    const spots = []; for (const b of [0.8, -0.8, 1.1, -1.1, 1.4, -1.4]) for (const a of [0, 0.4, -0.4]) spots.push([a, b, 0]); for (const a of [1.5, -1.5, 1.8, -1.8]) spots.push([a, 0, Math.PI / 2]);
    for (const [a, b, t] of spots) { const [x, z] = P.local(k.x, k.z, k.h, a, b), h = k.h + t + 0.25 * (rand(id, k.x, k.z, 'turn') - 0.5); if (P.room(x, z, h, 1.1, 0.44, { apart: 0.06 })) { P.addBox('scooter', x, z, h + (rand(id, k.x, k.z, 'way') < 0.5 ? Math.PI : 0), rand(id, k.x, k.z, 'v') < 0.7 ? 0 : 1, 1.1, 0.4); done.push({ x, z }); break; } }
  }
}
