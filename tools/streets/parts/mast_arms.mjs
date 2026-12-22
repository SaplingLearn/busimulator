// What the far shape of a mast arm (src/signal-hardware.js) lacks close up: pole cap, hand-hole door, the
// bolted plates and the weld that hold the arm, the arm's end cap, and at each head the clamp of its hanger
// and the cable that leaves the arm in a slack loop. The pole's foot is another part's.
//
// Everything hugs the game's own prisms: eight sides, their flats turned by the WORLD's axes and not by the
// arm, corners 1.025 times the radius out. `spin` turns our eight sides the same way, so 3 to 6 mm clear them.
import { lathe, box, bolt, sheet, rect, tube, bend } from '../kit.mjs';
import { signalLayout, armY, MAST, HEAD } from '../../../src/signal-shapes.js';

export const id = 'mast_arms';
export const order = 62;
export const budget = 1150; // the two junctions where two masts stand in one cell; one mast is 560 to 930
export const materials = {};

export function claim() {} // it only adds to poles that already stand there

const OUT = 1.025, FLAT = Math.PI / 4, ALONG = [Math.PI / 2, 0, 0];
const poleR = (y) => OUT * (MAST.r0 + ((MAST.r1 - MAST.r0) * y) / MAST.height);          // to a corner
const armR = (arm, d) => OUT * (MAST.armR0 + ((MAST.armR1 - MAST.armR0) * d) / arm.len);
const TILT = Math.atan(MAST.rise), LONG = Math.hypot(1, MAST.rise);

/** Draw in the arm's own frame: z = 0 at the pole's middle, +z along the arm, x = y = 0 its middle line. */
const onArm = (o, arm, fn) => o.put([0, arm.y0, 0], [-TILT, 0, 0], fn);

export function build(S, out) {
  for (const m of signalLayout(S.signals).masts) {
    const metal = m.black ? 'signal_black' : 'galvanised', tone = S.rand(id, m.x, m.z) * 0.6 - 0.3;
    m.arms.forEach((arm, k) => {
      const spin = Math.PI - arm.h - FLAT / 2;
      const hang = (fn) => out.stand(m.x, m.z, arm.h + Math.PI, fn, { tone }); // +z along the arm
      if (!k) hang((o) => { cap(o, metal, spin); door(o, metal, arm); });
      hang((o) => onArm(o, arm, () => { joint(o, metal, arm, spin); end(o, metal, arm, spin); }));
      for (const h of arm.heads) hang((o) => hanger(o, arm, h, metal, spin, S.rand(id, h.x, h.z, 'slack')));
    });
  }
}

/** A pressed cap over the top of the pole. */
function cap(o, metal, spin) {
  const y = MAST.height, r = poleR(y) + 0.008;
  lathe(o, metal, [[poleR(y - 0.075), y - 0.075], [r, y - 0.06], [r, y + 0.012], [0, y + 0.05]], { n: 8, spin });
}

/** The hand hole: a raised frame let into the flat of the pole that looks away from the arm, and its cover. */
function door(o, metal, arm) {
  const y = 0.75, w = 0.1, h = 0.19, turn = Math.round((arm.h) / FLAT) * FLAT - (arm.h + Math.PI); // a flat of the pole, nearest to straight behind
  const z = poleR(y - h / 2) * Math.cos(FLAT / 2);
  o.put([0, 0, 0], [0, turn, 0], () => {
    box(o, metal, w + 0.028, h + 0.028, 0.05, { bevel: 0.004, open: '-z', at: [0, y - h / 2 - 0.014, z + 0.012 - 0.025] });
    o.put([0, y, z + 0.012], null, () => {
      o.poly('gap_dark', rect(w + 0.014, h + 0.014, 0.03, 1).map(([a, b]) => [a, b, 0.002]));
      o.put([0, 0, 0.002], null, () => sheet(o, metal, rect(w, h, 0.026, 1), 0.007));
      for (const s of [-1, 1]) bolt(o, 0.008, { mat: 'stainless', washer: false, at: [0, s * 0.07, 0.009], turn: ALONG });
    });
  });
}

/** Two square plates with a gap between, the box that carries the back one on the pole, bolts and the weld.
 *  The game's own round flange (0.10 to 0.20 m from the pole's middle) is the hub inside them. */
function joint(o, metal, arm, spin) {
  const P = 0.35, B = 0.135, r = poleR(arm.y0 - P / 2) + 0.003, side = 0.014;
  const slab = (z, t) => box(o, metal, P, P, t, { bevel: 0, open: '', at: [0, -P / 2, z + t / 2] });
  slab(0.116, 0.026); slab(0.152, 0.026);
  for (const s of [-1, 1]) box(o, metal, 0.03, 0.29, 0.086, { bevel: 0, open: '+z', at: [s * (r + side - 0.015), -0.145, 0.074] });
  box(o, metal, 2 * r, 0.014, 0.12, { bevel: 0, open: '+z -x +x', at: [0, -0.14, 0.057] });
  for (const x of [-B, B]) for (const y of [-B, B]) {
    bolt(o, 0.019, { mat: metal, washer: false, h: 0.024, at: [x, y, 0.178], turn: ALONG });
    if (y < 0) bolt(o, 0.018, { mat: metal, kind: 'square', washer: false, h: 0.022, at: [x, y, 0.116], turn: [-Math.PI / 2, 0, 0] });
  }
  const a = armR(arm, 0.2); lathe(o, metal, [[a + 0.026, 0.199], [a + 0.002, 0.226]], { n: 8, spin, cap: false, turn: ALONG });
}

/** A cap on the free end of the arm. */
function end(o, metal, arm, spin) {
  const L = arm.len * LONG, r = OUT * MAST.armR1 + 0.006;
  lathe(o, metal, [[r, L - 0.05], [r, L + 0.006], [r * 0.7, L + 0.02]], { n: 8, spin, turn: ALONG });
}

/** One head: the clamp that holds its pipe on the arm, and its cable. The pipe stands beside the arm, behind
 *  the head: at x = -s * 0.1, and ends at the arm's middle. */
function hanger(o, arm, h, metal, spin, chance) {
  const X = [-Math.cos(arm.h), Math.sin(arm.h)], s = -Math.sin(h.h) * X[0] - Math.cos(h.h) * X[1] > 0 ? 1 : -1; // which way it looks
  const r = armR(arm, h.d), pipe = HEAD.plateZ + 0.05, w = 0.075;
  onArm(o, arm, () => {
    const z = h.d * LONG;
    lathe(o, metal === 'galvanised' ? 'stainless' : metal, [[r + 0.004, z - w / 2], [r + 0.004, z + w / 2]], { n: 8, spin, cap: false, turn: ALONG });
    const a = r * 0.6, b = pipe + 0.044;
    box(o, metal, b - a, 0.095, w + 0.03, { bevel: 0, open: '', at: [-s * (a + b) / 2, -0.07, z] });
    for (const q of [-1, 1]) bolt(o, 0.012, { mat: metal, kind: 'square', washer: false, h: 0.016, at: [-s * b, -0.024, z + q * 0.032], turn: [0, 0, s * Math.PI / 2] });
  });
  // out of a rubber grommet under the arm, down past the edge of the back plate, up again and into the lid
  const z = h.d, g = z - 0.38, y0 = armY(arm, g) - armR(arm, g) * 0.93, top = h.y + HEAD.h / 2, x = s * 0.025, low = top - 0.02 - 0.05 * chance;
  lathe(o, 'rubber', [[0.016, y0 - 0.014], [0.024, y0 + 0.012]], { n: 6, cap: false, at: [0, 0, g] });
  const path = [[0, y0 - 0.01, g], [x, low, g - 0.03], [x, low, g + 0.075], [x, top + 0.075, z - 0.15], [x, top + 0.075, z - 0.06], [x, top - 0.004, z - 0.05]];
  tube(o, 'rubber', bend(path, 0.06, 1), 0.008, { n: 3, caps: '' });
  lathe(o, 'plastic_black', [[0.022, top], [0.013, top + 0.026]], { n: 5, cap: false, at: [x, 0, z - 0.05] });
}
