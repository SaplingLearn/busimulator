// What one sees of a pay place from close by: bezel, keys, slots, hood, service door, foot. The game draws the
// case, the screen (it glows after dark) and a plain blue disc (src/street-signs.js payParts); the pieces here lie on
// that shape, about 4 mm outside it. +z: the sidewalk side, with screen and keys; -z: the road side, with the P.
// Main sizes come from PAY; everything fitted on it is an estimate (docs/streets/poles_signs.md 1.4).
import { box, sheet, panel, lathe, rect } from '../kit.mjs';
import { disc, bar } from './sign_stop.mjs';
import { letterP } from './sign_parking.mjs';
import { PAY } from '../../../src/street-signs.js';

export const id = 'pay_places';
export const order = 67;
export const budget = 900;

const FACE = [Math.PI / 2, 0, 0], BODY = 'signal_black', EDGE = 'plastic_black', DARK = 'gap_dark';
/** Draw on the road side of a case whose back lies at z = -d: x to the right as seen from the road. */
const behind = (o, d, fn) => o.put([0, 0, -d], [0, Math.PI, 0], fn);

/** A raised frame round an opening w x h, middle at y, from z0 out to z1. */
function bezel(o, mat, y, z0, z1, w, h, by) {
  const a = rect(w, h), b = rect(w + 2 * by, h + 2 * by), p = (q, z) => [q[0], q[1] + y, z];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    o.quad(mat, p(b[i], z1), p(b[j], z1), p(a[j], z1), p(a[i], z1));
    o.quad(mat, p(b[i], z0), p(b[j], z0), p(b[j], z1), p(b[i], z1));
    o.quad(DARK, p(a[j], z0), p(a[i], z0), p(a[i], z1), p(a[j], z1));
  }
}
/** Keys in their dark field; the two at the right end of the top and bottom row are coloured. */
function keys(o, x, y, z, nx, ny, pitch, size) {
  sheet(o, DARK, rect(nx * pitch + 0.006, ny * pitch + 0.006), 0.004, { at: [x, y, z] });
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) bar(o, i === nx - 1 && j === 0 ? 'sign_green' : i === nx - 1 && j === ny - 1 ? 'sign_red' : 'stainless', x + (i - (nx - 1) / 2) * pitch, y + (j - (ny - 1) / 2) * pitch, size, size * 0.8, z + 0.007);
}
function cardSlot(o, x, y, z, w) {
  box(o, 'stainless', w, 0.026, 0.012, { bevel: 0, open: '-z', at: [x, y - 0.013, z + 0.006] });
  bar(o, DARK, x, y, w * 0.78, 0.006, z + 0.0145);
}
function coinSlot(o, x, y, z, r) {
  lathe(o, 'stainless', [[r, 0], [r * 0.85, 0.006]], { n: 8, at: [x, y, z], turn: FACE });
  bar(o, DARK, x, y, 0.005, r * 1.1, z + 0.0085);
}
/** The service door on the road side: a leaf in a dark joint, two hinge pins, a round lock. */
function backDoor(o, w, h, y) {
  panel(o, 'black_paint', w, h, { fold: 0.006, bevel: 0.002, gap: 0.004, at: [0, y, 0.002] });
  for (const s of [-1, 1]) lathe(o, 'stainless', [[0.005, 0], [0.005, 0.05]], { n: 5, at: [-w / 2 - 0.002, y + s * h * 0.34 - 0.025, 0.004] });
  const x = w / 2 - 0.026;
  lathe(o, 'stainless', [[0.014, 0], [0.012, 0.004]], { n: 8, at: [x, y + h * 0.12, 0.008], turn: FACE });
  bar(o, DARK, x, y + h * 0.12, 0.004, 0.013, 0.0145);
}
/** The blue disc and its P, over the game's own disc, radius r. */
function mark(o, y, r) {
  disc(o, 'sign_white', 0, y, r + 0.003, 20, 0.0065);
  disc(o, 'sign_blue', 0, y, r * 0.93, 20, 0.009);
  letterP(o, 'sign_white', r * 0.04, y, r * 1.15, 0.0115);
}
const footBolt = (o, x, y, z, spin) => lathe(o, 'galvanised', [[0.01, 0], [0.01, 0.011]], { n: 5, at: [x, y, z], spin });

function meter(o, rand) {
  const { pole, w, d, y0, y1, screen: [sw, sh, sy] } = PAY.meter, f = d / 2;
  // the head: hood, screen, keys, slots
  box(o, BODY, w + 0.012, 0.022, d + 0.012, { bevel: 0.007, at: [0, y1 - 0.004, 0] });
  bezel(o, EDGE, sy, f, f + 0.018, sw, sh, 0.013);
  const e = sy + sh / 2 + 0.013, wide = sw / 2 + 0.018; // the small roof over the screen
  o.quad(EDGE, [-wide, e, f + 0.034], [wide, e, f + 0.034], [wide, e + 0.024, f], [-wide, e + 0.024, f]);
  o.quad(EDGE, [-wide, e, f], [wide, e, f], [wide, e, f + 0.034], [-wide, e, f + 0.034]);
  for (const s of [-1, 1]) { const q = [[s * wide, e, f], [s * wide, e, f + 0.034], [s * wide, e + 0.024, f]]; o.tri(EDGE, ...(s < 0 ? q : [q[0], q[2], q[1]])); }
  keys(o, 0, sy - 0.115, f, 4, 3, 0.026, 0.019);
  cardSlot(o, -0.024, sy - 0.19, f, 0.084); coinSlot(o, 0.054, sy - 0.19, f, 0.016);
  panel(o, 'black_paint', w - 0.024, 0.27, { fold: 0.005, bevel: 0.002, gap: 0.004, at: [0, y0 + 0.165, f + 0.001] });
  for (const s of [-1, 1]) { const x = s * (w / 2 + 0.002), a = [x, y0 + 0.02, 0.012], b = [x, y1 - 0.03, 0.012]; o.quad(DARK, ...(s > 0 ? [a, [x, a[1], 0.008], [x, b[1], 0.008], b] : [[x, a[1], 0.008], a, b, [x, b[1], 0.008]])); } // the two halves of the case meet
  behind(o, f, () => { backDoor(o, w - 0.034, 0.42, y0 + 0.25); mark(o, 1.36, 0.06); });
  // the pole: collar under the case, flange on the paving
  lathe(o, BODY, [[pole + 0.006, y0 - 0.06], [pole + 0.012, y0 - 0.045], [pole + 0.018, y0 + 0.001]], { n: 8, cap: false });
  lathe(o, BODY, [[0.085, 0], [0.085, 0.012]], { n: 10 });
  for (let i = 0; i < 4; i++) footBolt(o, Math.cos((i + 0.5) * Math.PI / 2) * 0.063, 0.012, Math.sin((i + 0.5) * Math.PI / 2) * 0.063, i);
  // knocks on the pole: slivers of bare metal on its flat sides (six, their middles at 30 degrees and on)
  for (let i = 0; i < 4; i++) o.put([0, 0, 0], [0, (Math.floor(rand(`side${i}`) * 6) + 0.5) * Math.PI / 3, 0], () => { const y = 0.05 + 0.05 * i + rand(`y${i}`) * 0.05, x = (rand(`x${i}`) - 0.5) * 0.012, t = rand(`t${i}`) * 0.01; o.quad('galvanised', [x - 0.006, y, pole * 0.866 + 0.0015], [x + 0.007, y + t, pole * 0.866 + 0.0015], [x + 0.006, y + t + 0.004, pole * 0.866 + 0.0015], [x - 0.005, y + 0.003, pole * 0.866 + 0.0015]); });
}
function kiosk(o, rand) {
  const { w, d, y1, slope, screen: [sw, sh, sy] } = PAY.kiosk, f = d / 2, lean = Math.atan2(slope, d), long = Math.hypot(slope, d);
  // the slanting top: a lid that reaches over the front and the sides
  o.put([0, y1 - slope / 2, 0], [lean, 0, 0], () => box(o, BODY, w + 0.024, 0.026, long + 0.05, { bevel: 0.007, open: '', at: [0, -0.004, 0.012] }));
  bezel(o, EDGE, sy, f, f + 0.02, sw, sh, 0.016);
  keys(o, -0.055, sy - 0.165, f, 4, 3, 0.034, 0.026);
  cardSlot(o, 0.095, sy - 0.135, f, 0.09); coinSlot(o, 0.095, sy - 0.195, f, 0.018);
  // the tray the ticket falls in
  bezel(o, EDGE, sy - 0.325, f, f + 0.014, 0.15, 0.06, 0.012); bar(o, DARK, 0, sy - 0.325, 0.15, 0.06, f + 0.002);
  panel(o, 'black_paint', w - 0.05, 0.58, { fold: 0.006, bevel: 0.002, gap: 0.005, at: [0, 0.42, f + 0.001] });
  for (const s of [-1, 1]) { const x = s * (w / 2 + 0.002), z = -f + 0.05; o.quad(DARK, ...(s > 0 ? [[x, 0.07, z + 0.005], [x, 0.07, z], [x, 1.4, z], [x, 1.4, z + 0.005]] : [[x, 0.07, z], [x, 0.07, z + 0.005], [x, 1.4, z + 0.005], [x, 1.4, z]])); }
  behind(o, f, () => { backDoor(o, w - 0.05, 0.84, 0.53); mark(o, 1.12, 0.1); });
  // the foot: a skirt and a broad plate with its bolts
  box(o, EDGE, w + 0.012, 0.05, d + 0.012, { bevel: 0.005, at: [0, 0.01, 0] });
  box(o, 'galvanised', w + 0.11, 0.012, d + 0.03, { bevel: 0 });
  for (const s of [-1, 1]) for (const k of [-1, 1]) footBolt(o, s * (w / 2 + 0.031), 0.012, k * (d / 2 - 0.03), s + k);
  for (let i = 0; i < 4; i++) { const x = (rand(`x${i}`) - 0.5) * (w - 0.12), y = 0.16 + rand(`y${i}`) * 0.13, t = (rand(`t${i}`) - 0.5) * 0.03, z = f + 0.0095; o.quad('galvanised', [x - 0.02, y, z], [x + 0.025, y + t, z], [x + 0.022, y + t + 0.004, z], [x - 0.018, y + 0.0025, z]); }
}
export function build(S, out) {
  for (const p of S.furniture) if (p.t === 'pay') { const rand = (why) => S.rand(id, p.x, p.z, why); out.stand(p.x, p.z, p.h, (o) => (p.v === 1 ? kiosk : meter)(o, rand)); }
}
