// The blank street-name plates under the mast arms, close up: a rolled white rim with round corners over the
// edge of the game's flat plate, and at each of its two rods a strap round the arm, a flat bar and a bolted
// clip on the plate's upper edge. The plate, its green and the rods are the game's (src/signal-hardware.js).
import { lathe, box, bar, bolt, rect } from '../kit.mjs';
import { signalLayout, armY, MAST } from '../../../src/signal-shapes.js';

export const id = 'signal_blades';
export const order = 63;
export const budget = 420; // two plates in one cell at two junctions; one plate is 208
export const materials = {};

export function claim() {} // it only adds to plates that already hang there

const OUT = 1.025, TILT = Math.atan(MAST.rise), LONG = Math.hypot(1, MAST.rise);
const RIM = { out: 0.012, flat: 0.006, in: 0.022, face: 0.0125, r: 0.026 }; // the game's green stands 9 mm off the plate's middle

export function build(S, out) {
  for (const m of signalLayout(S.signals).masts) for (const arm of m.arms) {
    const b = arm.blade; if (!b) continue;
    const metal = m.black ? 'signal_black' : 'galvanised', spin = Math.PI - arm.h - Math.PI / 8;
    out.stand(m.x, m.z, arm.h + Math.PI, (o) => { // +z along the arm, the plate looks to +x and -x
      o.put([0, b.y, b.d], [0, Math.PI / 2, 0], () => rim(o, b.w, b.h));
      for (const s of [-0.35, 0.35]) hold(o, arm, b, b.d + b.w * s, metal, spin);
    }, { tone: S.rand(id, m.x, m.z) * 0.6 - 0.3 });
  }
}

/** A band round the edge of the plate, on both faces, sloping off till they meet at the outer edge. */
function rim(o, w, h) {
  const { r, face } = RIM, grow = (g, q) => rect(w + 2 * g, h + 2 * g, q);
  const a = grow(RIM.out, r), b = grow(RIM.flat, 0.017), c = grow(-RIM.in, 0.012);
  for (let i = 0; i < a.length; i++) {
    const j = (i + 1) % a.length;
    for (const s of [1, -1]) {
      const q = (p, z) => [p[0], p[1], s * z], f = (...p) => o.quad('white_paint', ...(s > 0 ? p : p.reverse()));
      f(q(a[i], 0), q(a[j], 0), q(b[j], face), q(b[i], face));
      f(q(b[i], face), q(b[j], face), q(c[j], face), q(c[i], face));
    }
  }
}

/** One of the two hangers, d from the pole. */
function hold(o, arm, b, d, metal, spin) {
  const top = b.y + b.h / 2, r = OUT * (MAST.armR0 + ((MAST.armR1 - MAST.armR0) * d) / arm.len), w = 0.05;
  o.put([0, arm.y0, 0], [-TILT, 0, 0], () => lathe(o, metal === 'galvanised' ? 'stainless' : metal, [[r + 0.004, d * LONG - w / 2], [r + 0.004, d * LONG + w / 2]], { n: 8, spin, cap: false, turn: [Math.PI / 2, 0, 0] }));
  bar(o, metal, [0, top, d], [0, armY(arm, d) - r * 0.8, d], 0.03, 0.03, { ends: false });
  box(o, metal, 0.04, 0.075, 0.055, { bevel: 0, open: '', at: [0, top - 0.055, d] });
  for (const s of [-1, 1]) bolt(o, 0.011, { mat: metal, kind: 'square', washer: false, h: 0.01, at: [s * 0.02, top - 0.022, d], turn: [0, 0, -s * Math.PI / 2] });
}
