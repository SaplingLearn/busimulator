// The crossings from close by: the lag screws of the panels between the rails, the steel angle at their ends and the sloping
// deflector in front of it, the filler in the joint against the asphalt. The deck and the panels are drawn by src/transit.js.
import { bar, box, bolt, level } from '../kit.mjs';
import { tramLine, Y, RAIL, D } from '../line.mjs';
import { RAIL_PAVING_Y } from '../../../src/surface-levels.js';

export const id = 'track_crossings';
export const order = 92;
export const budget = 2600;
export const materials = { track_crossings_steel: { color: 0x5b4a3e, kind: 'iron', vary: 0.1 }, track_crossings_joint: { color: 0x1c1b1a, kind: 'rubber', vary: 0.05 } };
const STEEL = 'track_crossings_steel', PANEL = 0.914;

export function claim() {}
export function build(S, out) {
  const T = tramLine(S), w = 2 * (RAIL - D.railHead / 2 - 0.065) - 0.02, top = RAIL_PAVING_Y;
  for (const g of T.L.gaps) {
    if (g.s0 < D.cutLength || g.s1 > T.L.length - 3) continue;
    const road = g.kinds.includes('road'), len = g.s1 - g.s0;
    for (const side of [1, -1]) {
      // both ends: an angle over the panel's edge, a plate sloping down to the ballast that turns away what hangs from a train
      for (const e of [0, 1]) T.put(out, e ? g.s1 : g.s0, side, 0, top, (o) => o.put([0, 0, 0], [0, (e ? 1 : -1) * side > 0 ? 0 : Math.PI, 0], () => {
        for (const [z, ww] of [[0, w], [RAIL + 0.27, 0.4], [-RAIL - 0.27, 0.4]]) {
          if (road && z) continue;
          bar(o, STEEL, [-0.03, 0.002, z], [0.012, 0.002, z], ww, 0.012, { up: [0, 1, 0] });
          if (!z) o.quad(STEEL, [0.01, 0.0, ww / 2], [0.3, -0.12, ww / 2], [0.3, -0.12, -ww / 2], [0.01, 0.0, -ww / 2]);
          for (const k of [-1, 1]) bolt(o, 0.011, { mat: STEEL, kind: 'dome', at: [-0.015, 0.008, z + k * ww * 0.36] });
        }
      }), { tone: 0 });
      if (road) continue;
      // lag screws in their recesses, two at each end of every panel; the joint against the asphalt
      const first = Math.ceil(g.s0 / PANEL) * PANEL;
      for (let s = first; s < g.s1 - 0.1; s += PANEL) if (s > g.s0 + 0.15) T.put(out, s, side, 0, top, (o) => {
        for (const x of [-0.11, 0.11]) for (const z of [-w * 0.3, w * 0.3]) {
          level(o, 'gap_dark', x, z, 0.06, 0.06, 0.003); bolt(o, 0.014, { mat: STEEL, kind: 'dome', at: [x, 0.002, z] });
        }
      }, { tone: 0 });
      for (const z of [RAIL + D.railHead / 2 + 0.42]) for (let k = 0, m = Math.ceil(len / 5); k < m; k++) T.put(out, g.s0 + (len * (k + 0.5)) / m, side, z, top, (o) => level(o, 'track_crossings_joint', 0, 0, len / m - 0.02, 0.022, 0.003), { tone: 0 });
    }
  }
}
