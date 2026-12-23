// Close-up detail of two lamps with a thin aluminium arm and a flat head, laid on the shapes of
// src/lamp-models.js (measures: src/lamp-looks.js): 'concrete', the six-sided exposed-stone post of the side
// streets, and 'timber', a wooden pole with a pipe, step irons and nails. Nothing below y 0.12: the foot
// belongs to lamp_feet. Sizes: docs/streets/poles_signs.md 1.1, 1.5 and 2; the small ones ESTIMATE.
import { box, lathe, tube } from '../kit.mjs';

export const id = 'lamp_concrete';
export const order = 63;
export const budget = 2000;
export const materials = {};

const PI = Math.PI;
/** The turn that lays an n-sided lathe corner on corner with the game's post. */
export const spin = (n) => PI / n - PI / 2;

/** The flat head at the arm's end: a tray under it with an opening for the lens, fins on its back, the fitter
 *  that takes the arm, a collar under the light sensor [66 + 10 a fin]. The game draws the plain boxes. */
export function flatHead(o, spec, mat = 'aluminium', fins = 4) {
  const { arm: A, lantern: T, lens: G } = spec, zc = -A.reach - T.long * 0.25, w = T.r + 0.007, d = T.long / 2 + 0.007, y = T.y0 - 0.006, top = T.y0 + 0.032;
  // the tray: underside round the lens, sides, and the ledge on which the lid rests [24]
  const q = G.r + 0.012, H = [[-q, -A.reach + q], [q, -A.reach + q], [q, -A.reach - q], [-q, -A.reach - q]], P = [[-w, zc + d], [w, zc + d], [w, zc - d], [-w, zc - d]];
  const I = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([i, k]) => [i * (T.r - 0.002), zc + k * (T.long / 2 - 0.002)]), at = ([x, z], h) => [x, h, z];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    o.quad(mat, at(P[i], y), at(H[i], y), at(H[j], y), at(P[j], y));
    o.quad(mat, at(P[i], y), at(P[j], y), at(P[j], top), at(P[i], top));
    o.quad(mat, at(P[i], top), at(P[j], top), at(I[j], top), at(I[i], top));
  }
  // the dark joint over the ledge, along both sides [4]
  const g = 0.0045, a = top + 0.001, b = top + 0.009;
  for (const s of [-1, 1]) { const x = s * (T.r + g), z0 = zc + s * T.long / 2, z1 = zc - s * T.long / 2; o.quad('gap_dark', [x, a, z0], [x, a, z1], [x, b, z1], [x, b, z0]); }
  // cooling fins across the back [10 each]
  for (let i = 0; i < fins; i++) box(o, mat, T.r * 1.86, 0.062, 0.012, { bevel: 0, at: [0, T.y0 + 0.108, zc - 0.2 + (i * 0.34) / (fins - 1)] });
  // the fitter: a block at the near end that holds the arm [10], and a sleeve on the arm before it [12]
  const slope = (z) => A.y + A.rise * (-z / A.reach), z0 = zc + T.long * 0.3, z1 = zc + T.long / 2 + 0.03, hz = (z0 + z1) / 2, up = slope(hz) + 0.05;
  box(o, mat, 0.12, up - T.y0 - 0.05, z1 - z0, { bevel: 0, at: [0, T.y0 + 0.05, hz] });
  tube(o, mat, [[0, slope(z1), z1], [0, slope(z1 + 0.09), z1 + 0.09]], A.r + 0.01, { n: 6, caps: 'end' });
  // collar under the light sensor [12]
  lathe(o, 'plastic_black', [[0.062, T.y0 + 0.158], [0.057, T.y0 + 0.178]], { n: 6, cap: false });
}

/** Where the arm leaves the post: a plate towards the road, a sleeve on the arm, two bolts [10 + 16 + 20]. flat: from the
 *  post's middle to its face there; half: half the height of the plate. */
export function armFoot(o, spec, flat, { half = 0.13, w = 0.07, mat = 'aluminium', bolts = true } = {}) {
  const { arm: A } = spec, t = 0.014, z = -flat - t - 0.002, rise = A.rise / A.reach;
  box(o, mat, w, 2 * half, t + 0.02, { bevel: 0, open: '+z', at: [0, A.y - half, z + (t + 0.02) / 2] });
  tube(o, mat, [[0, A.y - z * rise, z + 0.004], [0, A.y + (0.14 - z) * rise, z - 0.14]], A.r + 0.011, { n: 6, caps: bolts ? 'end' : '' });
  if (bolts) for (const s of [-1, 1]) box(o, 'galvanised', 0.026, 0.026, 0.014, { bevel: 0, open: '+z', at: [0, A.y + s * half * 0.62 - 0.013, z - 0.007] });
}

function concrete(S, o, lamp) {
  const L = lamp.spec, A = L.arm, R = (y) => S.lampRadius(lamp, y), n = 6, flat = (y) => R(y) * Math.cos(PI / n), top = L.post.at(-1)[1];
  // steel bands low on the post, and the two that hold the arm's plate
  lathe(o, 'galvanised', [[R(1.16) + 0.006, 1.145], [R(1.16) + 0.006, 1.175], [R(1.16) - 0.002, 1.175]], { n, cap: false, spin: spin(n) });
  for (const s of [-1, 1]) lathe(o, 'galvanised', [[R(A.y) + 0.001, A.y + s * 0.105 - 0.013], [R(A.y) + 0.006, A.y + s * 0.105 - 0.013], [R(A.y) + 0.006, A.y + s * 0.105 + 0.013]], { n, cap: false, spin: spin(n) });
  // the small zinc door on the face towards the sidewalk: its dark joint and the leaf [10 + 10]
  const z = flat(1.38) + 0.003;
  box(o, 'gap_dark', 0.06, 0.212, 0.02, { bevel: 0, open: '-z', at: [0, 1.394, z - 0.009] });
  box(o, 'galvanised', 0.05, 0.2, 0.02, { bevel: 0, open: '-z', at: [0, 1.4, z - 0.004] });
  // the cap on the open top [16]
  lathe(o, 'aluminium', [[R(top) + 0.007, top - 0.03], [R(top) + 0.007, top + 0.012]], { n, spin: spin(n) });
}

function timber(S, o, lamp) {
  const L = lamp.spec, A = L.arm, R = (y) => S.lampRadius(lamp, y), n = 8, flat = (y) => R(y) * Math.cos(PI / n), top = L.post.at(-1)[1];
  // a grey pipe up the side, with a weather head, and its straps
  const px = (y) => R(y) + 0.028, up = A.y - 0.9;
  tube(o, 'grey_paint', [[px(0.125), 0.125, 0], [px(up), up, 0], [px(up) + 0.09, up + 0.1, 0]], 0.024, { n: 6, caps: 'end' });
  for (const y of [0.9, 3.4, 6.0]) box(o, 'galvanised', 0.034, 0.03, 0.1, { bevel: 0, open: '-x -y', at: [px(y) + 0.012, y, 0] });
  // step irons, left and right in turn, from above anyone's reach [12 each]
  for (let i = 0; i < 4; i++) { const y = 4.9 + i * 0.5, s = i % 2 ? 1 : -1, a = s * 0.75, u = [Math.sin(a), Math.cos(a)], r = flat(y) - 0.01, e = R(y) + 0.14;
    tube(o, 'galvanised', [[u[0] * r, y, u[1] * r], [u[0] * e, y, u[1] * e], [u[0] * e, y + 0.055, u[1] * e]], 0.012, { n: 3, caps: '' }); }
  // the band that holds the arm's plate, and an old one below that holds nothing any more
  for (const [y, w] of [[A.y - 0.09, 0.02], [3.1, 0.012]]) lathe(o, 'galvanised', [[R(y) + 0.006, y - w], [R(y) + 0.006, y + w]], { n, cap: false, spin: spin(n) });
  // long cracks, two blank tags [2 each], and a sheet cap on the top
  for (const [k, y0, y1, w] of [[0, 0.5, 1.7, 0.012], [7, 1.2, 2.9, 0.01], [3, 0.4, 2.1, 0.012], [5, 1.5, 3.0, 0.01]]) o.put([0, 0, 0], [0, (k / n) * 2 * PI, 0], () => {
    const f = (y) => flat(y) + 0.0045, m = y0 + (y1 - y0) * 0.4, x = 0.02; o.quad('timber_dark', [x, y0, f(y0)], [x + w, m, f(m)], [x + 0.006, y1, f(y1)], [x - 0.004, m, f(m)]);
  });
  for (const [y, w, h] of [[1.72, 0.05, 0.075], [1.58, 0.06, 0.03]]) o.put([0, y, flat(y - 0.05) + 0.006], null, () => o.quad('aluminium', [-w / 2 - 0.012, 0, 0], [w / 2 - 0.012, 0, 0], [w / 2 - 0.012, h, 0], [-w / 2 - 0.012, h, 0]));
  lathe(o, 'galvanised', [[R(top) + 0.008, top - 0.03], [R(top) + 0.008, top + 0.008]], { n, spin: spin(n) });
}

function arm(S, o, lamp) {
  const wood = lamp.look === 'timber', n = wood ? 8 : 6;
  armFoot(o, lamp.spec, S.lampRadius(lamp, lamp.spec.arm.y) * Math.cos(PI / n), wood ? { w: 0.08, half: 0.15 } : {});
  flatHead(o, lamp.spec, 'aluminium', wood ? 2 : 4);
}

export function claim() {} // it only adds to posts that already stand there

export function build(S, out) {
  for (const lamp of S.lamps) {
    const draw = { concrete, timber }[lamp.look];
    if (draw && !S.buildingPoly(lamp.x, lamp.z)) { // two items: what reaches out over the road is one of its own
      out.stand(lamp.x, lamp.z, lamp.h, (o) => draw(S, o, lamp));
      out.stand(lamp.x, lamp.z, lamp.h, (o) => arm(S, o, lamp));
    }
  }
}
