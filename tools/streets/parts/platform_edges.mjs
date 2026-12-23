// The platforms' floor from close by: steel plates over the joints of the edge stones, slotted drains along the back, a lifting
// cover in the deck, scuffed kerb ends at the ramps. The tactile domes, the worn paint, the pavers and the grain of the asphalt are drawn
// by the shader (src/transit-surface.js). docs/streets/central.md section 3 names the round iron cover; the rest is ESTIMATE.
import { grille, level, lid, bolt } from '../kit.mjs';
import { tramLine, D } from '../line.mjs';

export const id = 'platform_edges';
export const order = 80;
export const budget = 700;
export const materials = { platform_edges_plate: { color: 0x8b8f91, kind: 'metal', vary: 0.05 } };

export function claim() {}
export function build(S, out) {
  const T = tramLine(S), E = D.platformEdge;
  for (const st of T.L.stops) for (const side of [1, -1]) {
    const a = st.s0 + st.ramp, b = st.s1 - st.ramp, y = (s) => T.L.platformY(st, s) + 0.002, domes = st.edge === 'domes', edge = domes ? 0.66 : 0.76;
    const clear = (s, w) => !st.shelters.some((sh) => sh.side === side && s > sh.s0 - w && s < sh.s1 + w) && !(st.miniHigh?.side === side && s > st.miniHigh.s0 - 1 && s < st.miniHigh.rampEnd + 1);
    const drains = []; for (let s = a + 4; s < b - 1; s += 11.5) if (clear(s, 0.4)) drains.push(s);
    const s1 = [0.36, 0.44, 0.52, 0.6, 0.68].map((u) => a + (b - a) * u).find((s) => clear(s, 0.6));
    // expansion joints right across, every 6 m on the concrete floors: a dark line, a plate where it meets the edge
    if (st.floor !== 'asphalt') for (let s = a + 3; s < b - 1; s += 6) if (!drains.some((v) => Math.abs(v - s) < 0.5) && !(s1 && Math.abs(s1 - s) < 0.6)) T.put(out, s, side, E + edge, y(s), (o) => { const w = st.width - edge - 0.2; level(o, 'gap_dark', 0, w / 2, 0.012, w, 0.0015); }, { tone: 0 });
    // slotted drains at the back
    for (const s of drains) T.put(out, s, side, E + st.width - 0.42, y(s), (o) => grille(o, 0.62, 0.2, { pitch: 0.045, bar: 0.022, frame: 0.02 }), { tone: 0 });
    // a round iron cover
    if (s1 && st.width > 2) T.put(out, s1, side, E + edge + 0.62, y(s1), (o) => lid(o, 0.29), { tone: 0 });
    // the edge stones' ends at the ramps: a steel nosing plate with two bolts
    if (st.ramp > 0) for (const s of [a, b]) T.put(out, s, side, E + 0.075, y(s) + 0.006, (o) => { level(o, 'platform_edges_plate', 0, 0, 0.1, 0.06, 0.004); for (const x of [-0.035, 0.035]) bolt(o, 0.007, { kind: 'dome', at: [x, 0.004, 0] }); }, { tone: 0 });
  }
}
