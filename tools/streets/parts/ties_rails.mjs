// What is bolted to the rails: joint bars every 39 ft with their four bolts and the gap in the head, the bond wire over
// each joint, anchors against creeping. The rails, plates and spikes are drawn by src/transit.js. Sizes ESTIMATE.
import { box, bolt, tube, bend } from '../kit.mjs';
import { tramLine, Y, RAIL, D } from '../line.mjs';

export const id = 'ties_rails';
export const order = 91;
export const budget = 2100;
export const materials = {
  ties_rails_steel: { color: 0x54402f, kind: 'iron', vary: 0.12 }, ties_rails_bond: { color: 0x7b4a2c, kind: 'iron', vary: 0.1 },
};
const LENGTH = 11.89, STEEL = 'ties_rails_steel';

export function claim() {}
export function build(S, out) {
  const T = tramLine(S), rail = Y.rail, mid = rail - 0.062;
  for (const side of [1, -1]) for (const r of [-1, 1]) {
    for (let s = D.cutLength + 3 + (r > 0 ? LENGTH / 2 : 0); s < T.L.length - 2; s += LENGTH) {
      if (!T.on(s, 0.8)) continue;
      T.put(out, s, side, r * RAIL, rail, (o) => {
        o.quad('gap_dark', [-0.004, 0.0015, D.railHead / 2], [0.004, 0.0015, D.railHead / 2], [0.004, 0.0015, -D.railHead / 2], [-0.004, 0.0015, -D.railHead / 2]);
        for (const e of [-1, 1]) o.put([0, mid - rail, 0], [0, e > 0 ? 0 : Math.PI, 0], () => {
          box(o, STEEL, 0.62, 0.05, 0.02, { bevel: 0.006, at: [0, -0.025, 0.02], open: '-y -z' });
          for (const x of [-0.22, -0.075, 0.075, 0.22]) bolt(o, 0.013, { mat: STEEL, kind: 'square', washer: false, at: [x, 0, 0.03], turn: [Math.PI / 2, 0, 0] });
        });
        // the bond wire, on the side away from the other rail
        o.put([0, mid - rail - 0.01, 0], [0, r > 0 ? 0 : Math.PI, 0], () => tube(o, 'ties_rails_bond', bend([[-0.38, 0.0, 0.012], [-0.34, -0.02, 0.07], [0.34, -0.02, 0.07], [0.38, 0.0, 0.012]], 0.05, 2), 0.007, { n: 4, caps: '' }));
      }, { tone: 0 });
    }
    // anchors: a spring clip on the rail's foot, hard against every fourth tie
    for (let s = -40 + 0.3 + D.tieSpacing * 2, k = 0; s < T.L.length - 1; s += D.tieSpacing * 4, k++) {
      if (!T.on(s, 0.3)) continue;
      T.put(out, s + D.tieWidth / 2 + 0.02, side, r * RAIL, Y.tie + 0.014, (o) => box(o, STEEL, 0.03, 0.022, 0.19, { bevel: 0 }), { tone: 0.2 });
    }
  }
}
