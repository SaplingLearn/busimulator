// Close-up faces of the recorded street names: a green blade with a white rim, blank, gripped at one end by a
// cast bracket whose arm runs behind it to the pole. On a pole the blade stands out from its end (src/street-signs.js);
// on a tube of its own it sits on the middle, with an arm half a blade long. Sizes: docs/streets/poles_signs.md 1.3; the bracket is an estimate.
import { eachPlate, plateSheet, rounded, fill, Z } from './sign_stop.mjs';
import { rect, box } from '../kit.mjs';

export const id = 'sign_blades';
export const order = 66;
export const budget = 600;

const FACES = {
  'street-name'(o, p, rand, post) {
    const m = Math.min(p.w, p.h), r = Math.min(0.038, 0.12 * m), rim = m < 0.2 ? 0.008 : m < 0.4 ? 0.013 : 0.018;
    plateSheet(o, 'sign_white', rounded(rect(p.w, p.h), r));
    fill(o, 'sign_green', rect(p.w - 2 * rim, p.h - 2 * rim, r * 0.8, 1), Z[1]);
    // the bracket: a clasp over the end, from 6 mm in front of the sheet to 12 mm behind it, and the arm
    const s = p.x ? -Math.sign(p.x) : rand('end') < 0.5 ? -1 : 1, grip = m < 0.2 ? 0.045 : 0.06, high = Math.min(p.h * 0.62, 0.22), x = s * (p.w / 2 + 0.014 - grip / 2), arm = Math.min(0.05, p.h * 0.28), end = p.x ? p.w / 2 : 0.03;
    box(o, 'galvanised', grip, high, 0.03, { bevel: 0, open: '', at: [x, -high / 2, 0.002] });
    const a = s * end, b = x - s * grip / 2, len = Math.abs(b - a);
    if (!p.x && len > 0.05) box(o, 'galvanised', len, arm, 0.009, { bevel: 0, open: s > 0 ? '+x +z' : '-x +z', at: [(a + b) / 2, -arm / 2, -0.0075] });
  },
};
export function build(S, out) { eachPlate(S, out, id, FACES); }
