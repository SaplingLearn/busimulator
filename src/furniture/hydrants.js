// Fire hydrants. v: 0 Boston, 1 Brookline, 2 Cambridge, 3 the red one in Cambridge, 4 Boston's older type:
// stepped bonnet, sun-faded yellow, a bare rusty nut and no weather cap.
// Seen in city photos of 2024 to 2026 (docs/streets/furniture.md P2, P3, P5): a black stand-pipe, the bolted
// ground flange 12 cm up, the barrel, a wide bonnet flange, a shouldered bonnet, a grey weather cap and nut.
import * as K from '../../tools/streets/kit.mjs';
import { rand } from './shared.js';
export const id = 'hydrants';
export const materials = {
  hydrants_black: { color: 0x212025, kind: 'paint', vary: 0.05 },
  hydrants_yellow: { color: 0xd99f06, kind: 'paint', vary: 0.08 },
  hydrants_faded: { color: 0xdcc63c, kind: 'paint', vary: 0.08 },
  hydrants_silver: { color: 0xb9bdc0, kind: 'paint', vary: 0.04 },
  hydrants_blue: { color: 0x2a5ca8, kind: 'paint', vary: 0.04 },
  hydrants_red: { color: 0xb3282d, kind: 'paint', vary: 0.04 },
  hydrants_cap: { color: 0x9a9ea2, kind: 'paint', vary: 0.12 },  // weather cap
  hydrants_flange: { color: 0x3a2e29, kind: 'iron', vary: 0.12 }, // black paint half gone to rust
  hydrants_rust: { color: 0x7a4a2c, kind: 'iron', vary: 0.12 },
  hydrants_chain: { color: 0x676b6e, kind: 'metal', vary: 0.1 },
  hydrants_dirt: { color: 0x55504a, kind: 'soil', vary: 0.1 },
  hydrants_dust: { color: 0x807a6e, kind: 'soil', vary: 0.08 },   // where the dirt thins out on the paving
  hydrants_patch: { color: 0x6a6d73, kind: 'concrete', vary: 0.1 }, // asphalt filled in round the pipe
};
/** By v: barrel and caps, bonnet and its flange, weather cap (or bare nut), nut. */
export const PAINT = [
  ['hydrants_black', 'hydrants_yellow', 'hydrants_cap', 'hydrants_cap'],
  ['hydrants_black', 'hydrants_black', 'hydrants_black', 'hydrants_black'],
  ['hydrants_silver', 'hydrants_blue', 'hydrants_blue', 'hydrants_silver'],
  ['hydrants_red', 'hydrants_red', 'hydrants_red', 'hydrants_red'],
  ['hydrants_black', 'hydrants_faded', 'hydrants_faded', 'hydrants_rust'],
];
/** Metres. Heights from the ground; reach: from the middle of the barrel to the outside of a cap. */
export const SIZE = {
  pipe: 0.093, barrel: 0.1, flange: 0.146, flangeY: [0.112, 0.134, 0.156], bonnetFlange: 0.148, bonnetY: [0.612, 0.638],
  outletY: 0.475, side: { r: 0.058, neck: 0.044, from: 0.13, reach: 0.17 }, front: { r: 0.086, neck: 0.068, from: 0.138, reach: 0.182 }, capNut: 0.03,
};
/** The bonnet above its flange (top: where the shape from afar ends it), the weather cap on it, and the nut [radius, bottom, top]. */
export const BONNET = (v) => (v === 4
  ? { top: [0.086, 0.715], shell: [[0.106, 0.638], [0.09, 0.662], [0.086, 0.7], [0.056, 0.722]], cap: [[0.062, 0.712], [0.056, 0.75], [0.03, 0.772]], nut: [0.018, 0.768, 0.812] }
  : { top: [0.074, 0.745], shell: [[0.092, 0.638], [0.087, 0.71], [0.043, 0.766]], cap: [[0.047, 0.75], [0.054, 0.788], [0.036, 0.826]], nut: [0.025, 0.822, 0.87] });
/** Draw fn with up turned to +x, -x or +z (to the road), at the height of the outlets. */
export const outlet = (o, way, fn) => o.put([0, SIZE.outletY, 0], way === 'front' ? [Math.PI / 2, 0, 0] : [0, 0, way === 'right' ? -Math.PI / 2 : Math.PI / 2], fn);

export const types = { hydrant: { size: 0.22, solid: [0.17, 0.17, 0.85],
  dress(it, P) {
    const t = P.town(it.x, it.z), r = rand(id, it.x, it.z, 'type');
    it.v = t === 'boston' ? (r < 0.3 ? 4 : 0) : t === 'brookline' ? 1 : Math.hypot(it.x - 208, it.z + 493) < 4 ? 3 : 2;
    it.h += (rand(id, it.x, it.z, 'turn') - 0.5) * 0.3; // none stands quite square to its kerb
  },
  mid(o, v) {
    const [a, b, c, d] = PAINT[v], S = SIZE, B = BONNET(v), [r, y0, y1] = B.nut, n = 6, k = 1.05;
    K.lathe(o, a, [[S.barrel * k, 0], [S.barrel * k, S.bonnetY[0]]], { n, cap: false });
    K.lathe(o, v === 2 || v === 3 ? a : 'hydrants_flange', [[S.flange * k, S.flangeY[0]], [S.flange * k, S.flangeY[2]]], { n });
    K.lathe(o, b, [[S.bonnetFlange * k, S.bonnetY[0]], [S.bonnetFlange * k, S.bonnetY[1]]], { n });
    K.lathe(o, b, [[B.shell[0][0] * k, S.bonnetY[1]], [B.top[0] * k, B.top[1]]], { n });
    K.lathe(o, c, [[B.cap[1][0] * 1.1, B.top[1]], [r, y1, d]], { n: 4 });
    for (const w of ['left', 'right']) outlet(o, w, () => K.lathe(o, a, [[S.side.r * 1.1, 0.08], [S.side.r * 1.1, S.side.reach]], { n: 4, spin: Math.PI / 4 }));
    outlet(o, 'front', () => K.lathe(o, a, [[S.front.r * k, 0.08], [S.front.r * k, S.front.reach]], { n: 5 }));
  },
  far(o, v) {
    const [a, b, c] = PAINT[v], S = SIZE, B = BONNET(v), q = Math.PI / 4;
    K.lathe(o, a, [[0.13, 0], [0.13, S.bonnetY[0]]], { n: 4, cap: false, spin: q });
    K.lathe(o, b, [[0.19, S.bonnetY[0]], [0.085, B.top[1]]], { n: 4, spin: q });
    K.lathe(o, c, [[0.05, B.top[1]], [0.035, B.nut[2]]], { n: 3, cap: false });
    const y = S.outletY, x = S.side.reach + 0.01, h = S.side.r;
    for (const s of [-1, 1]) o.quad(a, [-x * s, y - h, 0.095 * s], [x * s, y - h, 0.095 * s], [x * s, y + h, 0.095 * s], [-x * s, y + h, 0.095 * s]);
  },
} };
/** The recorded ones; src/street-furniture-place.js adds some by rule where no list is complete. */
export function place(P) {
  const beside = (x, z) => !P.inLot(x, z), size = types.hydrant.size, put = (p, more) => P.settle(p.x, p.z, size, false, 0.35, more);
  for (const p of P.R?.hydrants ?? []) {
    // at the edge of a car park, not between its cars; further off if a planted bed lies there; else four posts guard it
    const q = P.tally('hydrant', put(p, { where: beside }) ?? put(p, { where: beside, reach: 8 }) ?? put(p) ?? put(p, { reach: 8 })); if (!q) continue;
    P.add('hydrant', q.x, q.z, P.facing(q.x, q.z) + Math.PI); // the large cap looks at the street
    if (P.inLot(q.x, q.z)) for (const [a, b] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) { const x = q.x + a * 0.75, z = q.z + b * 0.75; if (P.stands(x, z, 0.1, false, 0.1)) P.add('bollard', x, z, 0, 0); }
  }
}
