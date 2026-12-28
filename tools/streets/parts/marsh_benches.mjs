// The close-up of src/furniture/marsh_benches.js: worn edges, a joint, a foot set back.
import { block, materials, types } from '../../../src/furniture/marsh_benches.js';
export const id = 'marsh_benches', order = 60, budget = 400, replaces = Object.keys(types);
export { materials };
export function build(S, out) { for (const t of S.furniture) if (t.t === 'marshbench') out.stand(t.x, t.z, t.h, (o) => block(o, t.v, 0.014)); }
