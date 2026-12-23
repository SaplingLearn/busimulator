// Close-ups of the other benches (src/furniture/bench_others.js draws them).
import { materials, LENGTH, drawOther } from '../../../src/furniture/bench_others.js';
import { leaves } from './bench_iron.mjs';
export const id = 'bench_others', order = 60, budget = 1500, replaces = ['benchOther'];
export { materials };
export function build(S, out) {
  for (const it of S.furniture) if (it.t === 'benchOther') out.stand(it.x, it.z, it.h, (o) => { drawOther(o, it.v, 'close'); leaves(o, (...k) => S.rand(id, it.x, it.z, ...k), LENGTH[it.v], 4); });
}
