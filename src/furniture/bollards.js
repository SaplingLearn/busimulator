// Bollards: v 0 the city's plain black post. Those at path mouths come from src/street-furniture-place.js.
import * as K from '../../tools/streets/kit.mjs';
export const id = 'bollards';
export const materials = {};
export const types = { bollard: { size: 0.14, solid: [0.06, 0.06, 0.95],
  mid(o) { K.lathe(o, 'black_paint', [[0.05, 0], [0.05, 0.9], ...K.dome(0.05, 0.9, 0.05, 2)], { n: 8 }); },
  far(o) { K.box(o, 'black_paint', 0.09, 0.94, 0.09, { bevel: 0 }); },
} };
