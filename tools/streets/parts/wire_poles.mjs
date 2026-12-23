// The poles that carry the tram wires from close by: a hand hole with its cover, the earth wire in its pipe, a blank number tag, rust and
// bare patches in the green paint, straps. The pole, its foot plate, bracket arm and insulators are drawn by src/transit.js.
// Dark green round steel, paint chipped (docs/streets/central.md section 3); fittings ESTIMATE.
import { box, bolt, tube, lathe, plate } from '../kit.mjs';
import { tramLine } from '../line.mjs';
import { RAIL_DROP } from '../../../src/surface-levels.js';

export const id = 'wire_poles';
export const order = 94;
export const budget = 1100;
export const materials = { wire_poles_green: { color: 0x22382f, kind: 'paint', vary: 0.12 }, wire_poles_bare: { color: 0x8a8a80, kind: 'metal', vary: 0.1 }, wire_poles_rust: { color: 0x5e3a26, kind: 'iron', vary: 0.12 }, wire_poles_tag: { color: 0xc8cac4, kind: 'metal', vary: 0.04 } };
const GREEN = 'wire_poles_green', R = 0.14, IN = R * Math.cos(Math.PI / 8);

export function claim() {}
export function build(S, out) {
  const T = tramLine(S);
  T.L.poles.forEach((p) => {
    if (p.s < T.D.cutLength) return;
    const y = p.base ? T.L.platformY(T.stop(p.s), p.s) : -RAIL_DROP + 0.5, r = (k) => S.rand(id, p.s, p.side, k), at = T.at(p.s, p.side, p.off);
    // the post has eight flat sides, turned with the world: +z of each piece on one of them
    const side = (o, k, fn, yy = 0) => o.put([Math.sin(k * Math.PI / 4 - at.h) * IN, yy, Math.cos(k * Math.PI / 4 - at.h) * IN], [0, k * Math.PI / 4 - at.h, 0], fn);
    T.put(out, p.s, p.side, p.off, y, (o) => {
      const k0 = Math.round(r('turn') * 8);
      lathe(o, GREEN, [[R + 0.02, 0.02], [R + 0.02, 0.1], [R + 0.004, 0.13]], { n: 8, spin: Math.PI / 8 + at.h, cap: false });
      side(o, k0, () => { box(o, GREEN, 0.1, 0.17, 0.012, { bevel: 0.003, open: '-z', at: [0, -0.085, 0.004] }); for (const v of [-0.065, 0.065]) bolt(o, 0.007, { kind: 'dome', at: [0, v, 0.01], turn: [Math.PI / 2, 0, 0] }); }, 0.55);
      side(o, k0 + 2, () => plate(o, 'wire_poles_tag', 0.07, 0.13, { t: 0.002, bolts: 0, at: [0, 0, 0.001] }), 2.05);
      side(o, k0 + 5, () => { tube(o, 'galvanised', [[0, -0.02, 0.014], [0, 2.6, 0.014]], 0.012, { n: 5 }); }, 0.02);
      for (const v of [0.6, 1.5, 2.4]) lathe(o, GREEN, [[R, v - 0.012], [R + 0.006, v - 0.012], [R + 0.006, v + 0.012], [R, v + 0.012]], { n: 8, spin: Math.PI / 8 + at.h, cap: false });
      // chips: bare steel or rust, more of them low down
      for (let c = 0; c < 9; c++) side(o, Math.floor(r(`side${c}`) * 8), () => {
        const w = 0.012 + 0.03 * r(`w${c}`), h = 0.015 + 0.05 * r(`h${c}`), x = (r(`x${c}`) - 0.5) * (0.1 - w), m = r(`m${c}`) > 0.55 ? 'wire_poles_bare' : 'wire_poles_rust';
        o.poly(m, [[-w / 2, -h * 0.3], [w * 0.1, -h / 2], [w / 2, -h * 0.1], [w * 0.35, h * 0.4], [-w * 0.2, h / 2]].map(([a, b]) => [x + a, b, 0.0022]));
      }, 0.15 + 1.7 * r(`y${c}`) ** 1.8);
    }, { tone: 0 });
  });
}

export const solid = (S) => { const T = tramLine(S); return T.L.poles.filter((p) => p.s >= T.D.cutLength).map((p) => { const q = T.at(p.s, p.side, p.off); return { x: q.x, z: q.z, r: 0.17, top: 3 }; }); };
