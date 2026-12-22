// The city's bike rack: a post with a ring in line with the kerb. Two bikes each.
import * as K from '../../tools/streets/kit.mjs';
import { placeRacks } from './rack_hoop.js';
export const id = 'rack_ring';
export const materials = {
  rack_ring_black: { color: 0x17181a, kind: 'paint', vary: 0.03 },
  rack_ring_scuff: { color: 0x85898b, kind: 'paint', vary: 0.08 },
  rack_ring_dirt: { color: 0x55473c, kind: 'plain', vary: 0.05 },
};
/** Post radius and height; ring: middle line radius, tube radius, height of its middle. */
export const SIZE = { p: 0.03, h: 0.88, R: 0.191, r: 0.019, y: 0.62 };
export const ringLine = (n) => K.circle(SIZE.R, n, Math.PI / n).map(([x, z]) => [x, SIZE.y + z, 0]);
export const types = { ring: { size: 0.3, solid: [0.03, 0.03, 0.88],
  mid(o) {
    K.lathe(o, 'rack_ring_black', [[SIZE.p, 0], [SIZE.p, SIZE.h]], { n: 5 });
    K.tube(o, 'rack_ring_black', ringLine(8).map(([x, y, z]) => [x * 1.03, SIZE.y + (y - SIZE.y) * 1.03, z]), 0.021, { n: 3, closed: true });
  },
  far(o) { // a post and the two sides of the ring
    const m = 'rack_ring_black';
    K.lathe(o, m, [[0.036, 0], [0.036, SIZE.h]], { n: 3, cap: false });
    for (const s of [-1, 1]) for (const f of [-1, 1]) K.face(o, m, [s * 0.15, 0.5, 0], [s * 0.21, 0.54, 0], [s * 0.21, 0.7, 0], [s * 0.15, 0.74, 0], [0, 0, f]);
  },
} };
export function place(P) { placeRacks(P, 'ring', { t: 'ring', most: 6, kerb: 0.61, ways: [{ across: false, pitch: 2.4, cost: 0 }, { across: false, pitch: 1.95, cost: 0.6 }] }); }
