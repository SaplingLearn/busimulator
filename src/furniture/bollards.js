// Bollards. v 0 the city's plain black post (at path mouths, placed by src/street-furniture-place.js), v 1 the tapered
// granite ones of Marsh Plaza, v 2 dark green, fluted, with a ball on top, v 3 the clock garden's, joined by a chain,
// v 4 the round concrete base of a lantern that stands among cars (ESTIMATE).
import * as K from '../../tools/streets/kit.mjs';
export const id = 'bollards';
export const materials = {
  bollards_granite: { color: 0xbfb0a5, kind: 'stone', vary: 0.05 },
  bollards_granite_foot: { color: 0xa69a90, kind: 'stone', vary: 0.05 },
  bollards_concrete: { color: 0xb3aea3, kind: 'concrete', vary: 0.06 },
  bollards_green: { color: 0x1f2e2b, kind: 'paint', vary: 0.04 },
  bollards_rubbed: { color: 0x2b3d38, kind: 'paint', vary: 0.04 },
  bollards_garden: { color: 0x1d4a3c, kind: 'paint', vary: 0.04 },
  bollards_gold: { color: 0xb9893a, kind: 'metal', vary: 0.04 },
  bollards_chain: { color: 0x26272a, kind: 'metal', vary: 0.04 },
};
/** Half widths and heights. The granite ones stand over the plain grey ones of the building model: a little larger all round. */
export const POST = { r: 0.05, h: 0.95 }, GRANITE = { foot: 0.186, top: 0.15, h: 0.87, tip: 0.945 }, GARDEN = { side: 1.9, sag: 0.26, y: 0.72 };
/** The granite one's tapering shaft from height a to b, and its pyramid. c: width of its worn corner edges. */
export function granite(o, c = 0, a = 0, b = GRANITE.h, mat = 'bollards_granite', tip = true) {
  const at = (y) => { const w = GRANITE.foot + ((GRANITE.top - GRANITE.foot) * y) / GRANITE.h; return (c ? [[w - c, w], [w, w - c], [w, c - w], [w - c, -w], [c - w, -w], [-w, c - w], [-w, w - c], [c - w, w]] : [[w, w], [w, -w], [-w, -w], [-w, w]]).map(([x, z]) => [x, y, z]); };
  const A = at(a), B = at(b), n = A.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; o.quad(mat, A[i], A[j], B[j], B[i]); if (tip) o.tri(mat, B[i], B[j], [0, GRANITE.tip, 0]); }
}
const G = 'bollards_garden', AU = 'bollards_gold';
const box = (it) => (it.v === 1 ? [GRANITE.foot, GRANITE.foot, 0.9] : it.v === 2 ? [0.1, 0.1, 1.05] : it.v === 3 ? [0.11, 0.11, 1] : it.v === 4 ? [0.3, 0.3, BASE] : [0.05, 0.05, 0.95]);
/** The base: a drum that hides the lantern's own foot. */
export const BASE = 0.62, base = (o, n) => K.lathe(o, 'bollards_concrete', [[0.33, 0], [0.32, BASE - 0.04], [0.28, BASE], [0, BASE + 0.01]], { n });
export const types = { bollard: { size: 0.14, solid: box,
  mid(o, v) {
    if (v === 1) return granite(o);
    if (v === 4) return base(o, 10);
    if (v === 2) { K.lathe(o, 'bollards_green', [[0.13, 0], [0.12, 0.14], [0.095, 0.24], [0.092, 0.8], [0.06, 0.835], [0.115, 0.93], [0.075, 1.025], [0, 1.05]], { n: 6 }); return; }
    if (v === 3) { K.box(o, G, 0.23, 0.16, 0.23, { bevel: 0 }); K.lathe(o, G, [[0.092, 0.16], [0.09, 0.625, AU], [0.128, 0.63, AU], [0.112, 0.67, G], [0.084, 0.79, AU], [0.106, 0.79, AU], [0.092, 0.83, G], [0.07, 0.915, AU], [0, 1]], { n: 6 }); bed(o); chainMid(o); return; }
    K.lathe(o, 'black_paint', [[POST.r, 0], [POST.r, POST.h]], { n: 6 });
  },
  far(o, v) {
    if (v === 1) return granite(o);
    if (v === 4) return base(o, 6);
    if (v === 2) { K.box(o, 'bollards_green', 0.18, 0.84, 0.18, { bevel: 0 }); K.lathe(o, 'bollards_green', [[0.05, 0.82], [0.12, 0.93], [0, 1.05]], { n: 5 }); return; }
    if (v === 3) { K.box(o, G, 0.18, 0.66, 0.18, { bevel: 0 }); K.box(o, G, 0.21, 0.3, 0.21, { bevel: 0, at: [0, 0.64, 0] }); return; }
    K.box(o, 'black_paint', 0.09, 0.95, 0.09, { bevel: 0 });
  },
} };
/** Points of the hanging chain from this post to the next, along its +x. */
export const hang = (t) => [0.12 + t * (GARDEN.side - 0.24), GARDEN.y - GARDEN.sag * 4 * t * (1 - t), 0];
/** This post's quarter of the little bed the four stand round: a low granite edge and mulch, for a clock in its middle. */
export function bed(o) {
  const a = 0.1, g = GARDEN.side / 2, y = 0.13, m = 'granite';
  K.face(o, m, [0, 0, -a], [GARDEN.side, 0, -a], [GARDEN.side, y, -a], [0, y, -a], [0, 0, -1]);
  K.face(o, m, [0, y, a * 0.3], [0, y, -a], [GARDEN.side, y, -a], [GARDEN.side, y, a * 0.3], [0, 1, 0]);
  o.tri('mulch', [0, y - 0.02, 0], [g, y - 0.02, g], [GARDEN.side, y - 0.02, 0]);
}
function chainMid(o) { K.tube(o, 'bollards_chain', [0, 0.25, 0.5, 0.75, 1].map(hang), 0.018, { n: 3, caps: '' }); }

export function place(P) {
  for (const [x, z, kind] of P.lamps) if (kind === 1 && P.inLot(x, z)) P.add('bollard', x, z, 0, 4);
  // Marsh Plaza: the row on the edge between the brick and the stone, at the very places where the building model has its own
  { const ax = 87.1, az = -23.2, L = Math.hypot(129.1, 20.5), dx = 129.1 / L, dz = 20.5 / L, t0 = (50 - ax) / dx, t1 = (113 - ax) / dx, n = Math.floor((t1 - t0) / 2.2), off = (t1 - t0 - n * 2.2) / 2;
    for (let k = 0; k <= n; k++) { const t = t0 + off + k * 2.2; P.add('bollard', ax + dx * t + dz * 2, az + dz * t - dx * 2, P.headingOf(dz, -dx), 1); } }
  // six along the kerb at Lansdowne and Ipswich, 1.6 apart, going west from the crossing
  { let last = null, n = 0;
    for (let x = 1061; x > 1040 && n < 6; x -= 0.1) { const s = P.street(x, 316); if (!s) continue; const len = Math.hypot(x - s.x, 316 - s.z) || 1, nx = (x - s.x) / len, nz = (316 - s.z) / len, k = 0.5 - s.d, bx = x + nx * k, bz = 316 + nz * k;
      if ((last && Math.hypot(bx - last[0], bz - last[1]) < 1.6) || !P.stands(bx, bz, 0.13, true, 0.3)) continue;
      P.add('bollard', bx, bz, P.headingOf(nx, nz), 2); last = [bx, bz]; n++; } }
  // the clock garden: a square of four west of the lamp, each with its chain to the next
  { const s = P.street(240, 5.2), h = s ? P.facing(240, 5.2) : 0, g = GARDEN.side / 2; let done = false;
    for (let d = 0; d < 2.5 && !done; d += 0.2) for (const [a, b] of [[0, 0], [d, 0], [-d, 0], [0, d], [0, -d], [d, d], [-d, d], [d, -d], [-d, -d]]) {
      const [cx, cz] = P.local(240, 5.2, h, a, b), four = [[-g, -g, 0], [g, -g, -1], [g, g, -2], [-g, g, -3]].map(([u, w, q]) => [...P.local(cx, cz, h, u, w), h + (q * Math.PI) / 2]);
      if (!P.room(cx, cz, h, GARDEN.side, GARDEN.side, { apart: 0.2 }) || !four.every(([x, z]) => P.stands(x, z, 0.13, false, 0.2))) continue;
      for (const [x, z, t] of four) P.add('bollard', x, z, t, 3); done = true; break;
    } }
}
