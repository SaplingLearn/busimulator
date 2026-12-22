// The other benches, each at its place. benchOther v: 0 grey metal, 1 bleached teak, 2 backless slats on iron,
// 3 slats on stone blocks, 4 granite slab.
import * as K from '../../tools/streets/kit.mjs';
import { placeBenches } from './bench_iron.js';
export const id = 'bench_others';
export const materials = { bench_others_slat: { color: 0x6e6258, kind: 'wood', vary: 0.12 } };
export const KINDS = ['grey', 'teak', 'backless', 'blocks', 'granite'];
export const LENGTH = [1.8, 1.6, 1.5, 2.4, 1.8];
/** Which bench stands at a recorded place: 'iron' (bench_iron.js) or one of KINDS. */
export function benchKind(P, p) {
  if (p.x > 690 && p.x < 730 && p.z > 105 && p.z < 135) return 'grey';
  if (p.x > 175 && p.x < 215 && p.z > 25 && p.z < 60) return 'teak';
  if (p.x > -830 && p.x < -770 && p.z > -140 && p.z < -110) return 'blocks';
  if (p.x > 636 && p.x < 668 && p.z > 60 && p.z < 82) return 'granite';
  return p.back ? 'iron' : 'backless';
}
export const types = { benchOther: { size: 0.5, solid: (it) => [LENGTH[it.v] / 2, 0.24, 0.45],
  mid(o, v) { K.box(o, 'bench_others_slat', LENGTH[v], 0.45, 0.45, { bevel: 0 }); },
  far(o, v) { K.box(o, 'bench_others_slat', LENGTH[v], 0.45, 0.45, { bevel: 0 }); },
} };
export function place(P) { KINDS.forEach((k, v) => placeBenches(P, k, () => ({ t: 'benchOther', v, w: LENGTH[v], d: 0.55 }))); }
