// Close-up of the avenue's bench (src/furniture/bench_iron.js draws it; here: which slats, what lies at its feet).
import { materials, LENGTH, WOODS, ironBench } from '../../../src/furniture/bench_iron.js';
export const id = 'bench_iron', order = 60, budget = 2600, replaces = ['bench'];
export { materials };
const SHADES = ['', '_a', '_b'];
export function build(S, out) {
  const all = S.furniture.filter((f) => f.t === 'bench'), cell = (f) => `${Math.floor(f.x / 25)},${Math.floor(f.z / 25)}`, n = {};
  for (const f of all) n[cell(f)] = (n[cell(f)] ?? 0) + 1;
  for (const it of all) out.stand(it.x, it.z, it.h, (o) => {
    const r = (...k) => S.rand(id, it.x, it.z, ...k), wood = it.v >> 1, pick = (row) => Array.from({ length: 5 }, (_, i) => WOODS[wood] + SHADES[Math.floor(r(row, i) * 3)]);
    const slats = { seat: pick('seat'), back: pick('back') }, fault = r('fault');
    // now and then a slat has been renewed, or one of the back is gone (never where the game seats people)
    if (fault < 0.16) slats[r('row') < 0.5 ? 'seat' : 'back'][Math.floor(r('which') * 5)] = WOODS[wood === 2 ? 1 : 2] + '_a';
    else if (fault > 0.95 && !it.plaza) slats.back[1 + Math.floor(r('which') * 3)] = '';
    const crowd = n[cell(it)] > 5;
    ironBench(o, LENGTH[it.v & 1], { slats, grade: crowd ? 'cheap' : 'close' });
    if (!crowd) leaves(o, r, LENGTH[it.v & 1]);
  });
}
/** Leaves blown against the feet, a few of them on half the benches. */
export function leaves(o, r, L, most = 5) {
  const k = r('leaves') < 0.5 ? 0 : 2 + Math.floor(r('many') * (most - 1));
  for (let i = 0; i < k; i++) {
    const s = r('side') < 0.5 ? -1 : 1, x = s * (L / 2 - 0.12 - r('lx', i) * 0.45), z = -0.22 + r('lz', i) * 0.5, a = 0.03 + r('la', i) * 0.025;
    o.put([x, 0.02 + i * 0.004, z], [(r('lt', i) < 0.5 ? -1 : 1) * (0.2 + 0.15 * r('lq', i)), r('ly', i) * 6.28, 0.3 * (r('lu', i) - 0.5)], () => o.quad('leaf_brown', [-a, 0, 0], [0, 0, a * 0.62], [a * 1.1, 0.004, 0], [0, 0, -a * 0.62]));
  }
}
