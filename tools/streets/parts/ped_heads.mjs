// What is on a pedestrian signal head close by: the door frame round its face, hinges and latch, the visor's
// closed edge, the joint between door and case, the folding bracket with its bands round the post, and where the
// cable goes in. The game goes on drawing the case, the visor and the lit symbols (src/signal-hardware.js):
// every piece here lies a few millimetres outside those surfaces and none in front of a symbol or a digit.
// Sizes: src/signal-shapes.js; docs/streets/poles_signs.md 1.2.
import { face, sheet, rect, lathe, box } from '../kit.mjs';
import { signalLayout, PED, MAST } from '../../../src/signal-shapes.js';

export const id = 'ped_heads';
export const order = 63;
export const budget = 1000; // 8 heads
export const materials = {};
export function claim() {} // hangs on what already stands there

const BLACK = 'signal_black', STEEL = 'galvanised', DARK = 'gap_dark';
const X = PED.w / 2, Y = PED.h / 2, Z = PED.d / 2, PIPE = 0.14; // the game's two pipes to the post are PIPE above and below the middle

function front(o) {
  // the visor's edge: over the top, down both sides, back to the case (the corners of the game's visor)
  const P = [[-Y, Z], [-Y * 0.7, Z + 0.07], [Y, Z + 0.12]];
  for (const s of [-1, 1]) for (let i = 0; i < 2; i++) {
    const [y0, z0] = P[i], [y1, z1] = P[i + 1], up = i;
    face(o, BLACK, [s * (X + 0.004), y0, z0 - 0.008], [s * (X + 0.004), y1 + up * 0.004, z1 - 0.008], [s * (X - 0.015), y1 - up * 0.015, z1 + 0.003], [s * (X - 0.015), y0, z0 + 0.003], [s, i ? 0 : -1, 1]);
  }
  face(o, BLACK, [-X - 0.004, Y + 0.004, Z + 0.112], [X + 0.004, Y + 0.004, Z + 0.112], [X - 0.015, Y - 0.015, Z + 0.123], [-X + 0.015, Y - 0.015, Z + 0.123], [0, 1, 1]);
  // the door frame: flat, then falling to the face; its lower edge shows, there is no visor below
  const F = (x, t, b, z) => [[-x, b, z], [x, b, z], [x, t, z], [-x, t, z]], out = F(X - 0.013, Y - 0.013, -Y + 0.002, Z + 0.011), mid = F(X - 0.024, Y - 0.026, -Y + 0.02, Z + 0.011), inn = F(X - 0.031, Y - 0.033, -Y + 0.027, Z + 0.004);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; o.quad(BLACK, out[i], out[j], mid[j], mid[i]); o.quad(BLACK, mid[i], mid[j], inn[j], inn[i]); }
  o.quad(BLACK, [-X + 0.013, -Y + 0.002, Z], [X - 0.013, -Y + 0.002, Z], out[1], out[0]);
}
function sides(o) {
  // the joint between door and case
  const z0 = 0.05, z1 = 0.056, x = X + 0.003, y = Y + 0.003;
  for (const s of [-1, 1]) { face(o, DARK, [s * x, -Y, z0], [s * x, Y, z0], [s * x, Y, z1], [s * x, -Y, z1], [s, 0, 0]); if (s < 0) face(o, DARK, [-X, s * y, z0], [X, s * y, z0], [X, s * y, z1], [-X, s * y, z1], [0, s, 0]); }
  // hinge barrels on one side, a latch on the other
  for (const h of [-0.14, 0.14]) for (const [a, b] of [[-1, 0], [0, 1]]) { const q = (k) => [X + (k ? 0 : 0.016), 0.053 + k * 0.018], [p, r] = [q(a), q(b)]; face(o, BLACK, [p[0], h - 0.04, p[1]], [r[0], h - 0.04, r[1]], [r[0], h + 0.04, r[1]], [p[0], h + 0.04, p[1]], [1, 0, a + b]); }
  box(o, BLACK, 0.045, 0.06, 0.02, { bevel: 0, open: '-z +y', at: [-X - 0.01, -0.03, 0.053], turn: [0, -Math.PI / 2, 0] });
  o.quad(STEEL, [-X - 0.023, -0.012, 0.053], [-X - 0.023, 0, 0.041], [-X - 0.023, 0.012, 0.053], [-X - 0.023, 0, 0.065]);
}
/** A band round a round post, r thick, middle at z = -d, from y0 to y1; open where the arm meets it [14]. */
function band(o, mat, r, y0, y1, d) {
  const at = (k, y) => { const a = ((k + 0.5) * Math.PI) / 4; return [Math.sin(a) * r, y, Math.cos(a) * r - d]; };
  for (let k = 0; k < 7; k++) o.quad(mat, at(k, y0), at(k + 1, y0), at(k + 1, y1), at(k, y1));
}
/** From the back of the case to the post, r thick, its middle at -d. n: bands of two heads on one post must not meet. */
function bracket(o, d, r, n) {
  sheet(o, BLACK, rect(0.13, 0.38), 0.008, { bevel: 0.006, at: [0, 0, -Z], turn: [0, Math.PI, 0] });
  const L = d - Z - r + 0.01;
  for (const y of [-PIPE, PIPE]) {
    box(o, BLACK, 0.054, 0.054, L, { bevel: 0, open: '-z +z', at: [0, y - 0.027, -Z - L / 2] });
    const b = y - 0.018 + n * 0.045;
    band(o, STEEL, r, b, b + 0.036, d);
  }
}

export function build(S, out) {
  const seen = new Map();
  for (const p of signalLayout(S.signals).peds) {
    const n = seen.get(p.post) ?? 0; seen.set(p.post, n + 1);
    const r0 = p.post.arms ? MAST.r0 + (MAST.r1 - MAST.r0) * p.y / MAST.height : p.post.r, d = Math.hypot(p.x - p.post.x, p.z - p.post.z);
    out.stand(p.x, p.z, p.h + Math.PI, (u) => u.put([0, p.y - S.foot(p.x, p.z), 0], null, (o) => {
      front(o); sides(o);
      bracket(o, d, (r0 * 1.03) / Math.cos(Math.PI / 8) + 0.003, n);
      lathe(o, BLACK, [[0.016, -Y - 0.035], [0.024, -Y + 0.001]], { n: 4, cap: false, at: [0.1, 0, -0.05] }); // the cable gland
    }));
  }
}
