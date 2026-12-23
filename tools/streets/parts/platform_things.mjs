// Single things on the platforms that the game does not draw: Blandford Street's green board on two black posts (blank) and the
// bare aluminium wheelchair lift by the green pole at the west end of its outbound platform (docs/streets/central.md section 3), the feet of
// the benches on every platform. No fare machines: nothing says that fares are taken on these platforms.
import { box, bar, tube, bend, lathe, foot, sheet, rect, bolt } from '../kit.mjs';
import { tramLine, D } from '../line.mjs';

export const id = 'platform_things';
export const order = 81;
export const budget = 1000;
export const materials = { platform_things_green: { color: 0x1f4d36, kind: 'paint', vary: 0.03 }, platform_things_black: { color: 0x1b1d1e, kind: 'paint', vary: 0.03 }, platform_things_alu: { color: 0xb6babb, kind: 'metal', vary: 0.03 } };
const GREEN = 'platform_things_green', BLACK = 'platform_things_black', ALU = 'platform_things_alu';

/** Where they stand: [{ kind, s, side, d }]. */
function places(S) {
  const T = tramLine(S), out = [];
  for (const st of T.L.stops) {
    const E = D.platformEdge;
    if (st.id === 'blandford') {
      for (const side of [1, -1]) {
        const sh = st.shelters.find((x) => x.side === side);
        out.push({ kind: 'board', st, s: sh ? sh.s0 - 4 : st.s, side, d: E + st.width - 0.55 });
      }
      const pole = T.L.poles.filter((p) => p.side === 1 && p.s > st.s0 && p.s < st.s1).pop();
      out.push({ kind: 'lift', st, s: Math.min(st.s1 - st.ramp - 0.8, Math.max(st.s0 + 20, (pole?.s ?? st.s1 - 5) + (pole && pole.s > st.s1 - 5 ? -1.6 : 1.6))), side: 1, d: E + st.width - 0.95 });
    }
  }
  return out;
}

function board(o) { // a blank board, seen from both ways, its long side across the line's direction of sight
  for (const x of [-0.62, 0.62]) { foot(o, { r: 0.075, bolts: 0, mat: BLACK, at: [x, 0, 0] }); lathe(o, BLACK, [[0.034, 0.03], [0.034, 2.42], [0.05, 2.44], [0.05, 2.47], [0.0, 2.53]], { n: 8, at: [x, 0, 0] }); }
  box(o, GREEN, 1.14, 0.62, 0.035, { bevel: 0.006, edges: 'all', open: '', at: [0, 1.66, 0] });
  for (const f of [1, -1]) o.put([0, 1.97, f * 0.0185], [0, f > 0 ? 0 : Math.PI, 0], () => { o.poly('white_paint', rect(1.06, 0.54).map(([x, y]) => [x, y, 0])); o.poly(GREEN, rect(1.03, 0.51).map(([x, y]) => [x, y, 0.0015])); });
  for (const x of [-0.585, 0.585]) for (const y of [1.78, 2.16]) box(o, BLACK, 0.05, 0.05, 0.05, { bevel: 0, open: '', at: [x, y, 0] });
}
function lift(o) { // folded away: a bare box on four small wheels, a hand crank, a folded ramp plate
  for (const [x, z] of [[-0.45, -0.3], [0.45, -0.3], [0.45, 0.3], [-0.45, 0.3]]) { o.put([x, 0.075, z], [Math.PI / 2, 0, 0], () => lathe(o, 'rubber', [[0.05, -0.02], [0.075, -0.016], [0.075, 0.016], [0.05, 0.02]], { n: 10 })); bar(o, ALU, [x, 0.07, z - 0.03], [x, 0.17, z - 0.03], 0.03, 0.012); }
  box(o, ALU, 1.05, 0.06, 0.74, { bevel: 0.004, open: '', at: [0, 0.16, 0] });
  for (const z of [-0.36, 0.36]) { sheet(o, ALU, rect(1.0, 0.66, 0.03), 0.004, { back: true, at: [0, 0.56, z] }); for (const x of [-0.5, 0.5]) bar(o, ALU, [x, 0.2, z], [x, 1.0, z], 0.04, 0.04); }
  for (const x of [-0.5, 0.5]) { bar(o, ALU, [x, 0.98, -0.36], [x, 0.98, 0.36], 0.04, 0.04); }
  for (const z of [-0.36, 0.36]) bar(o, ALU, [-0.5, 0.98, z], [0.5, 0.98, z], 0.04, 0.04);
  o.put([0.56, 0.62, 0], [0, 0, -0.12], () => { sheet(o, ALU, rect(0.68, 0.72, 0.02), 0.012, { back: true, turn: [0, Math.PI / 2, 0] }); for (const y of [-0.24, -0.08, 0.08, 0.24]) bar(o, 'galvanised', [0.016, y, -0.3], [0.016, y, 0.3], 0.02, 0.012); });
  tube(o, 'galvanised', bend([[-0.52, 0.72, 0.1], [-0.62, 0.72, 0.1], [-0.62, 0.52, 0.1], [-0.72, 0.52, 0.1]], 0.03, 2), 0.011);
  for (const y of [0.32, 0.82]) for (const x of [-0.42, 0.42]) bolt(o, 0.01, { kind: 'dome', at: [x, y, 0.364], turn: [Math.PI / 2, 0, 0] });
}

export function claim() {}
export function build(S, out) {
  const T = tramLine(S);
  for (const p of places(S)) T.put(out, p.s, p.side, p.d, T.L.platformY(p.st, p.s) + 0.002, p.kind === 'board' ? board : lift, { tone: 0 });
  // under every bench of the platforms: a foot plate at each support (src/transit.js bench())
  for (const st of T.L.stops) for (const sh of st.shelters) {
    const back = D.platformEdge + st.width, c = (sh.s0 + sh.s1) / 2, B = { redgreen: [2, back - 0.5 + 0.12 - 0.35], canopy: [1.6, back - 0.75], wavy: [2, back - 0.75], bus: [1.1, back - 0.6] }[sh.kind];
    if (!B) continue;
    const [half, d] = B, n = Math.max(1, Math.round((2 * half) / 1.8));
    for (let k = 0; k <= n; k++) { const s = c - half + 0.2 + ((2 * half - 0.4) * k) / n; T.put(out, s, sh.side, d, T.L.platformY(st, s) + 0.002, (o) => { box(o, GREEN, 0.12, 0.01, 0.36, { bevel: 0 }); for (const z of [-0.155, 0.155]) for (const x of [-0.045, 0.045]) box(o, 'galvanised', 0.018, 0.012, 0.018, { bevel: 0, at: [x, 0.01, z] }); }, { tone: 0 }); }
  }
}
export const solid = (S) => { const T = tramLine(S); return places(S).map((p) => { const q = T.at(p.s, p.side, p.d); return p.kind === 'board' ? { x: q.x, z: q.z, h: q.h, w: 1.35, d: 0.12, top: 2.5 } : { x: q.x, z: q.z, h: q.h, w: 1.2, d: 0.8, top: 1.2 }; }); };
