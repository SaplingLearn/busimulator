// The solar compactors close up: bevelled front panels in a black moulded shell, the hopper plate in its dark
// mouth, bent handle, lock plate, foot pedal, poster frames, the solar panel let into the rounded top.
import * as K from '../kit.mjs';
import { materials, types, SIZE, TOP, POSTER, kindOf, unitsOf, posterOf, halfWidth, strip } from '../../../src/furniture/compactors.js';
export const id = 'compactors', order = 60, budget = 1500, replaces = ['compactor'];
export { materials };

const F = SIZE.body, FACE = F + 0.007, W = SIZE.w / 2, MOUTH = { x: 0.215, y0: 0.855, y1: 1.075 };
const at = (o, mat, x0, x1, y0, y1, z) => o.quad(mat, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);

/** The front of one unit, its middle at x = 0. recycle: blue plate and arrows; else black and a basket. */
function front(o, skin, recycle, plate, wear) {
  const X = 0.287, Y0 = 0.065, Y1 = 1.118, b = 0.008, M = MOUTH;
  // the sheet: four pieces round the mouth, and its bevelled edge
  at(o, skin, -X, X, Y0, M.y0, FACE); at(o, skin, -X, X, M.y1, Y1, FACE);
  at(o, skin, -X, -M.x, M.y0, M.y1, FACE); at(o, skin, M.x, X, M.y0, M.y1, FACE);
  const e = [[-X, Y0], [X, Y0], [X, Y1], [-X, Y1]], g = [[-X - b, Y0 - b], [X + b, Y0 - b], [X + b, Y1 + b], [-X - b, Y1 + b]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad(skin, [...g[i], F], [...g[j], F], [...e[j], FACE], [...e[i], FACE]); }
  // the mouth: cheeks and ceiling, and the plate leaning back into it
  const back = F - 0.05, lean = (y) => FACE - 0.002 - ((y - M.y0) / (M.y1 - M.y0)) * 0.03, py = M.y1 - 0.034;
  for (const s of [-1, 1]) K.face(o, 'gap_dark', [s * (M.x + 0.002), M.y0 - 0.02, FACE - 0.001], [s * (M.x + 0.002), M.y0 - 0.02, back], [s * (M.x + 0.002), M.y1 + 0.002, back], [s * (M.x + 0.002), M.y1 + 0.002, FACE - 0.001], [-s, 0, 0]);
  K.face(o, 'gap_dark', [-M.x, M.y1, FACE], [M.x, M.y1, FACE], [M.x, M.y1, back], [-M.x, M.y1, back], [0, -1, 0]);
  at(o, 'gap_dark', -M.x - 0.006, M.x + 0.006, py - 0.05, M.y1 + 0.004, back + 0.002);
  o.quad(plate, [-M.x, M.y0 - 0.02, FACE - 0.004], [M.x, M.y0 - 0.02, FACE - 0.004], [M.x - 0.004, py, lean(py)], [-M.x + 0.004, py, lean(py)]);
  o.quad(plate, [-M.x + 0.004, py, lean(py)], [M.x - 0.004, py, lean(py)], [M.x - 0.004, py, lean(py) - 0.015], [-M.x + 0.004, py, lean(py) - 0.015]);
  // what goes in, without a word: three arrows chasing round, or a basket with something falling in
  o.put([0, 0.932, lean(0.932) + 0.002], [-0.136, 0, 0], () => {
    if (recycle) for (let k = 0; k < 3; k++) o.put([0, 0, 0], [0, 0, (k * Math.PI * 2) / 3], () => { o.quad('compactors_pale', [-0.034, -0.032, 0], [0.012, -0.032, 0], [0.012, -0.018, 0], [-0.026, -0.018, 0]); o.tri('compactors_pale', [0.012, -0.039, 0], [0.035, -0.025, 0], [0.012, -0.011, 0]); });
    else { o.quad('compactors_pale', [-0.026, -0.045, 0], [0.012, -0.045, 0], [0.02, 0.0, 0], [-0.034, 0.0, 0]); o.quad('compactors_pale', [0.004, 0.012, 0], [0.018, 0.022, 0], [0.008, 0.036, 0], [-0.006, 0.026, 0]); }
  });
  // the handle: a bent bar on two flat ends
  const hy = 1.052, hz = FACE + 0.045;
  K.tube(o, 'compactors_pale', [[-0.17, 0.985, FACE + 0.006], [-0.135, hy - 0.014, hz], [0, hy, hz + 0.004], [0.135, hy - 0.014, hz], [0.17, 0.985, FACE + 0.006]], 0.0115, { n: 4, caps: '' });
  for (const s of [-1, 1]) K.box(o, 'compactors_pale', 0.05, 0.062, 0.01, { bevel: 0, open: '-z -y -x', at: [s * 0.17, 0.95, FACE + 0.004] });
  // lock plate, mid-left
  K.sheet(o, 'compactors_frame', K.rect(0.09, 0.1), 0.007, { bevel: 0.004, at: [-0.215, 0.75, FACE] });
  at(o, 'gap_dark', -0.241, -0.189, 0.722, 0.782, FACE + 0.0085); o.put([-0.203, 0.752, FACE + 0.0105], [Math.PI / 2, 0, 0], () => K.disc(o, 'stainless', 0.012, { n: 6, y: 0 }));
  // the foot pedal: pale housing, dark slot, tread with a rubbed edge
  K.sheet(o, 'compactors_pale', K.rect(0.47, 0.125), 0.024, { bevel: 0.022, at: [0, 0.158, FACE] });
  at(o, 'gap_dark', -0.19, 0.19, 0.135, 0.178, FACE + 0.026);
  const a = FACE + 0.026, t = 0.153, T = [[-0.185, a], [-0.15, a + 0.034], [0.15, a + 0.034], [0.185, a]];
  o.poly('aluminium', T.map(([x, z]) => [x, t + (z === a ? 0.008 : 0), z]));
  for (let i = 0; i < 3; i++) { const [p, q] = [T[i], T[i + 1]], y = (z) => t + (z === a ? 0.008 : 0); o.quad('stainless', [p[0], t - 0.014, p[1]], [q[0], t - 0.014, q[1]], [q[0], y(q[1]), q[1]], [p[0], y(p[1]), p[1]]); }
  // years: a sticker, a scrape above the pedal
  if (wear < 0.5) o.put([wear < 0.25 ? 0.17 : -0.12, 0.62 + wear * 0.3, FACE + 0.003], [0, 0, wear - 0.2], () => { at(o, wear < 0.25 ? 'paper' : 'signal_yellow', -0.035, 0.035, -0.025, 0.025, 0); at(o, 'compactors_navy', -0.026, 0.026, 0.002, 0.016, 0.003); });
  if (wear > 0.35) o.quad('cast_iron_worn', [-0.1, 0.262, FACE + 0.003], [0.06, 0.25, FACE + 0.003], [0.08, 0.262, FACE + 0.003], [-0.06, 0.27, FACE + 0.003]);
}

/** A framed poster without words, on a wall at z = 0. */
function poster(o, C) {
  const { w, h } = POSTER, z = 0.0115;
  o.put([0, POSTER.y, 0], null, () => {
    K.sheet(o, 'compactors_frame', K.rect(w + 0.044, h + 0.044), 0.012, { bevel: 0.006 });
    at(o, C[0], -w / 2, w / 2, -h / 2, h * 0.18, z + 0.0035); at(o, C[1], -w / 2, w / 2, h * 0.18, h / 2, z + 0.0035);
    o.put([0.06, -0.12, z + 0.007], [Math.PI / 2, 0, 0], () => K.disc(o, C[2], 0.12, { n: 8, y: 0 }));
    at(o, C[0], -w * 0.4, w * 0.22, h * 0.36, h * 0.41, z + 0.007); at(o, C[0], -w * 0.4, w * 0.05, h * 0.27, h * 0.32, z + 0.007);
  });
}

function close(o, it, S) {
  const v = it.v, kind = kindOf(v), west = kind === 2, C = posterOf(v), H = halfWidth(v), skin = west ? 'compactors_dark' : 'compactors_body', U = unitsOf(v), r = (w) => S.rand(id, it.x, it.z, w);
  U.forEach((x, i) => o.put([x, 0, 0], null, () => {
    strip(o, 'compactors_frame', [[F - 0.012, 0], [F - 0.012, 0.045], [F, 0.045]], -W, W); // plinth
    for (const [a, b, y0, y1] of [[-W - 0.0015, -0.29, 0.045, SIZE.lid], [0.29, W + 0.0015, 0.045, SIZE.lid], [-0.29, 0.29, 0.045, 0.06], [-0.29, 0.29, 1.12, SIZE.lid]]) at(o, 'compactors_frame', a, b, y0, y1, F); // the shell round the door
    strip(o, 'compactors_frame', [[-F, SIZE.lid], [-F, 0.045], [-F + 0.012, 0.045], [-F + 0.012, 0]], -W - 0.0015, W + 0.0015);
    front(o, skin, kind === 0 && i === 0, kind === 0 && i === 0 ? 'compactors_blue' : 'compactors_frame', r(`wear${i}`));
    // the top: a lip, the curve, the panel in its frame with the lines between its cells
    strip(o, 'compactors_lid', [[F, SIZE.lid], ...TOP, [-F, SIZE.lid]], -W, W);
    o.put([0, 1.249, 0], null, () => { K.box(o, 'compactors_frame', 0.54, 0.0135, 0.42, { bevel: 0.006 }); });
    for (const s of [-1, 0, 1]) K.level(o, 'compactors_solar', s * 0.165, 0, 0.158, 0.375, 1.264);
    // the back: a pressed panel with its vent on campus
    if (!west) o.put([0, 0, -F], [0, Math.PI, 0], () => { K.sheet(o, 'compactors_frame', K.rect(0.54, 0.96), 0.006, { bevel: 0.006, at: [0, 0.6, 0] }); for (let k = 0; k < 2; k++) at(o, 'gap_dark', -0.12, 0.12, 0.2 + k * 0.03, 0.212 + k * 0.03, 0.0075); });
  }));
  for (const s of [-1, 1]) o.put([s * H, 0, 0], [0, (s * Math.PI) / 2, 0], () => { // the moulded ends
    o.poly('compactors_frame', [[-F, 0, 0], [F, 0, 0], [F, SIZE.lid, 0], [-F, SIZE.lid, 0]]);
    o.poly('compactors_lid', [[-0.34, SIZE.lid, 0], ...TOP.slice(0, -1).map(([z, y]) => [z, y, 0])]);
    poster(o, C);
  });
  if (kind !== 1) { // the joint between the two: dark just behind the faces
    const k = 0.016; strip(o, 'gap_dark', [[F - k, 0.02], [F - k, SIZE.lid], ...TOP.map(([z, y]) => [z * 0.975, y - 0.007]), [-F + k, SIZE.lid], [-F + k, 0.02]], -0.06, 0.06);
  }
  if (west) o.put([0, 0, -F], [0, Math.PI, 0], () => { // the poster over the whole street side, one sheet a unit
    for (const x of U) o.put([x, 0, 0], null, () => { K.sheet(o, C[0], K.rect(0.61, 0.74), 0.005, { bevel: 0.004, at: [0, 0.45, 0] }); at(o, C[1], -0.305, 0.305, 0.82, 1.1, 0.005); });
    at(o, C[2], 0.02, 0.27, 0.16, 0.76, 0.009); at(o, 'compactors_cream', 0.05, 0.24, 0.24, 0.3, 0.013); at(o, 'compactors_navy', 0.05, 0.13, 0.62, 0.71, 0.013);
    for (const x of [-0.5, -0.27]) at(o, 'compactors_cream', x, x + 0.17, 0.4, 0.57, 0.009);
    at(o, 'compactors_cream', -0.5, 0.2, 1.0, 1.035, 0.009); at(o, 'compactors_cream', -0.5, -0.05, 0.92, 0.955, 0.009);
  });
  for (let k = 0; k < 4; k++) { // leaves blown against the plinth
    const x = (r(`leaf${k}`) * 2 - 1) * (H - 0.05); o.put([x, 0.008 + k * 0.004, F + 0.03 + r(`lz${k}`) * 0.1], [0.12, r(`la${k}`) * 6, 0], () => o.quad('leaf_brown', [-0.035, 0, 0], [0, 0, 0.022], [0.04, 0.006, 0], [0, 0, -0.022]));
  }
}
export function build(S, out) { for (const it of S.furniture) if (it.t === 'compactor') out.stand(it.x, it.z, it.h, (o) => close(o, it, S)); }
