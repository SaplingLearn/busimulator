// Close up on the raised beds before the science center: the joints between the wall's pieces, the slats of the long wooden seat,
// grass standing at the lawns' edges and thinly all over them. The walls and lawns themselves are tools/closeup/metcalf_plaza.py's,
// from the same PLAN (src/metcalf-plaza.js). Lengths of the pieces and the look of the slats are an ESTIMATE.
import { tuft } from '../plants.mjs';
import { rand } from '../site.mjs';
import { ALONG, METCALF_TREES, PLAN, at, steppedOutline, steppedSeats } from '../../../src/metcalf-plaza.js';
import { soilY } from '../../../src/raised-beds.js';

export const id = 'metcalf_plaza';
export const order = 26;
export const budget = 5000;
export const materials = {
  metcalf_plaza_joint: { color: 0x8f8a7e, kind: 'concrete', vary: 0.05 },
  metcalf_plaza_slat: { color: 0x564a41, kind: 'wood', vary: 0.12 }, metcalf_plaza_slat2: { color: 0x4b4139, kind: 'wood', vary: 0.12 },
  metcalf_plaza_gap: { color: 0x1d1a18, kind: 'plain', vary: 0 },
  metcalf_plaza_blade: { color: 0x8fb469, kind: 'leaf', vary: 0.14 }, metcalf_plaza_blade2: { color: 0xa9c983, kind: 'leaf', vary: 0.14 },
};
const PIECE = 2.4, LIP = 0.05, HEAD = Math.atan2(ALONG[1], ALONG[0]), W = 0.006, UP = 0.004; // m: a piece of wall; how far the soil lies under its top
const BLADES = ['metcalf_plaza_blade', 'metcalf_plaza_blade2'], S4 = PLAN.stepped;

/** Raised things, from the plan's own numbers: { ring [u, v], top, wall, mound, slope, lawn, seats }. */
const BEDS = [
  ...S4.at.map((p, i) => ({ ring: steppedOutline(p), top: S4.top, wall: S4.wall, mound: S4.mound[i], slope: 1.2, lawn: true, seats: steppedSeats(p) })),
  ...PLAN.beds.map((b) => ({ ring: [[b.box[0], b.box[2]], [b.box[1], b.box[2]], [b.box[1], b.box[3]], [b.box[0], b.box[3]]], top: b.top, wall: b.wall, mound: b.mound, slope: 1.3, lawn: b.id !== 'small', seats: [] })),
];
const inside = (r, u, v) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if (r[i][1] > v !== r[j][1] > v && u < ((r[j][0] - r[i][0]) * (v - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
const edge = (r, u, v) => { let d = Infinity; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const ex = r[i][0] - r[j][0], ey = r[i][1] - r[j][1], t = Math.max(0, Math.min(1, ((u - r[j][0]) * ex + (v - r[j][1]) * ey) / (ex * ex + ey * ey))); d = Math.min(d, Math.hypot(r[j][0] + ex * t - u, r[j][1] + ey * t - v)); } return d; };

export function build(S, out) {
  /** draws at (u, v) with y = 0 on the plaza, whatever soil the place itself lies on; +x along the plaza, +z away from the avenue */
  const put = (u, v, fn, turn = 0, y = 0) => { const [x, z] = at(u, v); out.stand(x, z, -HEAD + turn, fn, { y: y - soilY(x, z) }); };
  for (const b of BEDS) {
    const n = b.ring.length;
    for (let i = 0; i < n; i++) { // clockwise seen from above (v grows southward): the bed lies to the right of a -> c
      const a = b.ring[i], c = b.ring[(i + 1) % n], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 2) continue;
      const du = (c[0] - a[0]) / L, dv = (c[1] - a[1]) / L, k = Math.round(L / PIECE), turn = -Math.atan2(dv, du);
      for (let j = 1; j < k; j++) {
        const t = (j / k) * L, u = a[0] + du * t, v = a[1] + dv * t, seat = b.seats.some((s) => Math.abs(s.a[1] - v) < 0.01 && Math.abs(dv) < 0.1 && u > s.a[0] - 0.01 && u < s.b[0] + 0.01);
        put(u, v, (o) => { // +z into the bed
          const F = (z, y0, y1) => o.quad('metcalf_plaza_joint', [W, y0, z], [-W, y0, z], [-W, y1, z], [W, y1, z]), H = (y, z0, z1) => o.quad('metcalf_plaza_joint', [-W, y, z1], [W, y, z1], [W, y, z0], [-W, y, z0]);
          if (seat) { F(-UP, 0, S4.seat); H(S4.seat + UP, 0, S4.deep); F(S4.deep - UP, S4.seat, b.top); H(b.top + UP, S4.deep, b.wall); }
          else { F(-UP, 0, b.top); H(b.top + UP, 0, b.wall); }
        }, turn);
      }
    }
    if (!b.lawn) continue;
    const us = b.ring.map((p) => p[0]), vs = b.ring.map((p) => p[1]);
    for (let u = Math.min(...us); u < Math.max(...us); u += 0.36) for (let v = Math.min(...vs); v < Math.max(...vs); v += 0.36) {
      const q = rand(id, u, v, 'q'), pu = u + 0.3 * rand(id, u, v, 'u'), pv = v + 0.3 * rand(id, u, v, 'v'); if (!inside(b.ring, pu, pv)) continue;
      const d = edge(b.ring, pu, pv) - b.wall; if (d < 0.03 || q > (d < 0.4 ? 0.95 : 0.2)) continue; // thick at the edge, where one stands; the soil below has the lawn's colour
      const [x, z] = at(pu, pv); if (METCALF_TREES.some((t) => Math.hypot(t.x - x, t.z - z) < 0.45)) continue;
      const y = b.top - LIP + (b.mound - b.top + LIP) * Math.min(1, d / b.slope);
      put(pu, pv, (o) => tuft(o, BLADES, Math.floor(q * 97) % 5, d < 0.4 ? 0.1 : 0.07, 0.07), Math.floor(q * 61) * 0.5236, y - 0.01);
    }
  }
  // the long seat: slats along it on the dark board that is seen from afar
  const [u0, u1] = PLAN.slats, B = PLAN.beds[1], n = Math.round((u1 - u0) / 1.8), l = (u1 - u0) / n, y = B.top + 0.05;
  for (let i = 0; i < n; i++) put(u0 + l * (i + 0.5), B.box[3] - 0.195, (o) => {
    o.quad('metcalf_plaza_gap', [-l / 2, y + 0.003, 0.24], [l / 2, y + 0.003, 0.24], [l / 2, y + 0.003, -0.24], [-l / 2, y + 0.003, -0.24]);
    for (let s = 0; s < 5; s++) { const z = -0.196 + s * 0.098, a = l / 2 - 0.006, m = s % 2 ? 'metcalf_plaza_slat' : 'metcalf_plaza_slat2', t = y + 0.022; o.quad(m, [-a, t, z + 0.042], [a, t, z + 0.042], [a, t, z - 0.042], [-a, t, z - 0.042]); o.quad(m, [-a, y, z + 0.042], [a, y, z + 0.042], [a, t, z + 0.042], [-a, t, z + 0.042]); }
  });
}
