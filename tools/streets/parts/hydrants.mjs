// The fire hydrants close up: flanges with their bolts, caps with five-sided nuts, chains, rust and the dirt
// at the foot. Sizes, colours and the shapes from afar: src/furniture/hydrants.js.
import * as K from '../kit.mjs';
import { materials, PAINT, SIZE, BONNET, outlet } from '../../../src/furniture/hydrants.js';
export const id = 'hydrants', order = 60, budget = 1700, replaces = ['hydrant'];
export { materials };

const N = 10, IN = Math.cos(Math.PI / N); // sides of the barrel; how far its flats lie inside its radius
/** A small square bolt head [10]: they are 2 cm across, and there are fourteen. */
const head = (o, mat, r = 0.012, h = 0.013) => K.lathe(o, mat, [[r, 0], [r * 0.88, h]], { n: 4 });
/** An outlet: neck out of the barrel, cap with a worn edge, five-sided nut. */
function cap(o, way, mat, s, n, worn) {
  outlet(o, way, () => {
    K.lathe(o, mat, [[s.neck * 1.25, 0.08], [s.neck, s.from]], { n, cap: false });
    K.lathe(o, mat, s === SIZE.front ? [[s.r, s.from], [s.r, s.reach - 0.012], [s.r * 0.86, s.reach]] : [[s.r, s.from], [s.r * 0.95, s.reach]], { n });
    o.poly(mat, K.circle(s.r, n).reverse().map(([x, z]) => [x, s.from, z])); // its back, seen from behind the hydrant
    K.lathe(o, worn, [[0.019, s.reach], [0.017, s.reach + SIZE.capNut]], { n: 5 });
  });
}
/** A hanging chain of flat links, leaning to either side by turns so that never two in a row are seen edge-on [4 a link; the kit's are 24]. */
function links(o, a, b, sag, n) {
  const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * 4 * t * (1 - t), a[2] + (b[2] - a[2]) * t];
  const L = Math.hypot(b[0] - a[0], b[2] - a[2]), side = [(b[2] - a[2]) / L, 0, -(b[0] - a[0]) / L]; // level, across the loop
  for (let i = 0; i < n; i++) {
    const p = at((i - 0.2) / n), q = at((i + 1.2) / n), l = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const t = p.map((v, k) => (q[k] - v) / l), u = [side[1] * t[2] - side[2] * t[1], side[2] * t[0] - side[0] * t[2], side[0] * t[1] - side[1] * t[0]];
    const c = i % 2 ? [0.5, 0.87] : [-0.5, 0.87], w = side.map((v, k) => (v * c[0] + u[k] * c[1]) * 0.008), P = [[p, 1], [p, -1], [q, -1], [q, 1]].map(([g, sg]) => g.map((v, k) => v + sg * w[k]));
    o.quad('hydrants_chain', ...P); o.quad('hydrants_chain', ...P.reverse());
  }
}
/** A flat chip on side j of the barrel at height y [2]. */
const chip = (o, mat, j, x, y, w, h) => o.put([0, y, 0], [0, ((j + 0.5) / N) * Math.PI * 2 + Math.PI / 2, 0], () => { const z = SIZE.barrel * IN + 0.0015; o.quad(mat, [x - w / 2, -h * 0.3, z], [x + w * 0.2, -h / 2, z], [x + w / 2, h * 0.35, z], [x - w * 0.3, h / 2, z]); });

/** What lies round the foot, level whatever the lean: old dirt that thins out, or a patch of asphalt. */
function ground(o, patch) {
  const flat = (mat, y, R) => o.poly(mat, K.circle(1, R.length, 0.4).map(([x, z], i) => [x * R[i], y, z * R[i]]));
  if (patch) flat('hydrants_patch', K.LAY.sheet, [0.31, 0.33, 0.27, 0.29, 0.32, 0.27, 0.3, 0.33, 0.28]);
  else flat('hydrants_dust', K.LAY.sheet, [0.225, 0.2, 0.17, 0.19, 0.18, 0.215, 0.25, 0.21, 0.18]);
  flat('hydrants_dirt', K.LAY.ring, [0.15, 0.135, 0.14, 0.16, 0.145, 0.155, 0.14]);
}
function close(o, v, lost) {
  const [a, b, c, d] = PAINT[v], S = SIZE, B = BONNET(v), dark = v === 0 || v === 1 || v === 4, iron = dark ? 'hydrants_flange' : a;
  // stand-pipe, the two bolted plates of the ground flange, barrel
  K.lathe(o, a, [[S.pipe, -0.02], [S.pipe, S.flangeY[0]]], { n: N, cap: false });
  K.lathe(o, iron, [[S.flange, S.flangeY[0]], [S.flange, S.flangeY[1], 'hydrants_rust'], [S.flange - 0.004, S.flangeY[1] + 0.004, a], [S.flange - 0.002, S.flangeY[2]]], { n: N, cap: false });
  K.disc(o, iron, S.flange - 0.002, { n: N, y: S.flangeY[2] });
  K.lathe(o, a, [[S.barrel, S.flangeY[2]], [S.barrel, S.bonnetY[0] + 0.002]], { n: N, cap: false });
  K.around(o, 8, 0.123, () => head(o, 'hydrants_rust', 0.013, 0.017), { y: S.flangeY[2], from: 0.39 });
  // bonnet
  K.lathe(o, b, [[S.bonnetFlange, S.bonnetY[0]], [S.bonnetFlange, S.bonnetY[1]]], { n: N });
  K.lathe(o, b, B.shell, { n: N, cap: false });
  K.around(o, 6, 0.122, () => head(o, v === 4 ? 'hydrants_rust' : dark && v ? a : 'hydrants_cap', 0.011, 0.01), { y: S.bonnetY[1], from: 0.2 });
  K.lathe(o, c, B.cap, { n: 7 });
  K.lathe(o, d, [[B.nut[0], B.nut[1]], [B.nut[0] * 0.92, B.nut[2]]], { n: 5 });
  // outlets and chains
  const worn = dark ? 'hydrants_flange' : 'hydrants_cap';
  for (const w of ['left', 'right']) cap(o, w, a, S.side, 8, worn);
  cap(o, 'front', a, S.front, 9, worn);
  if (lost !== 1) links(o, [0.178, 0.462, 0.018], [0.035, 0.4, 0.105], 0.17, 13);
  if (lost !== 2) links(o, [-0.178, 0.462, 0.018], [-0.04, 0.4, 0.105], 0.13, 11);
  // chips
  if (dark) { chip(o, 'hydrants_rust', 6, 0.004, 0.3, 0.026, 0.05); chip(o, 'hydrants_rust', 8, -0.008, 0.21, 0.02, 0.028); chip(o, 'hydrants_cap', 2, 0.006, 0.57, 0.012, 0.02); }
  else { chip(o, 'hydrants_rust', 6, 0.004, 0.24, 0.018, 0.03); chip(o, 'hydrants_rust', 1, -0.004, 0.19, 0.02, 0.02); }
}

const LEAN = [[0, 0], [0.0175, 0], [0, -0.0175], [0, 0]];
export function build(S, out) {
  for (const it of S.furniture) {
    if (it.t !== 'hydrant') continue;
    const pick = (why, n) => Math.floor(S.rand(id, it.x, it.z, why) * n), k = pick('kind', 4); // four versions of each v
    const [rx, rz] = LEAN[k], lost = k === 1 ? 1 : k === 3 ? 2 : 0;
    out.at(it.x, it.z, it.h, (o) => ground(o, k === 2));
    out.stand(it.x, it.z, it.h, (o) => o.put([0, 0, 0], [rx, 0, rz], () => close(o, it.v, lost)));
  }
}
