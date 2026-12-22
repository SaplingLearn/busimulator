// The city's bike rack: a post with a ring in line with the kerb. Two bikes each.
import * as K from '../../tools/streets/kit.mjs';
import { rackKind, placeRacks } from './rack_hoop.js';
export const id = 'rack_ring';
export const materials = { rack_ring_black: { color: 0x17181a, kind: 'paint', vary: 0.03 } };
export const types = { ring: { size: 0.3, solid: [0.03, 0.03, 0.88],
  mid(o) { K.box(o, 'rack_ring_black', 0.06, 0.88, 0.06, { bevel: 0 }); const c = K.circle(0.19, 10).map(([x, z]) => [x, 0.62 + z, 0]); K.tube(o, 'rack_ring_black', c, 0.019, { n: 4, closed: true }); },
  far(o) { K.box(o, 'rack_ring_black', 0.08, 0.88, 0.05, { bevel: 0 }); },
} };
export function place(P) { placeRacks(P, 'ring', { t: 'ring', pitch: 2.4, across: false }); }
