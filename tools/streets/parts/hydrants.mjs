import * as K from '../kit.mjs';
import { materials, types } from '../../../src/furniture/hydrants.js';
export const id = 'hydrants', order = 60, budget = 1700, replaces = ['hydrant'];
export { materials };
export function build(S, out) { for (const it of S.furniture) if (it.t === 'hydrant') out.stand(it.x, it.z, it.h, (o) => { types.hydrant.mid(o, it.v, it); K.box(o, 'white_paint', .5, .1, .5, { at: [0, .9, 0] }); }); }
