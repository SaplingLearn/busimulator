// The close-up of src/furniture/lawn_chairs.js: slats with gaps, a rounded table, granite with an edge.
import { chair, chairPaint, materials, slab, table, types } from '../../../src/furniture/lawn_chairs.js';
export const id = 'lawn_chairs', order = 60, budget = 3800, replaces = Object.keys(types);
export { materials };
export function build(S, out) {
  for (const it of S.furniture) if (types[it.t]) out.stand(it.x, it.z, it.h, (o) => { if (it.t === 'lawnchair') chair(o, chairPaint(it.v), 5); else if (it.t === 'redtable') table(o, true); else slab(o, 0.012); });
}
