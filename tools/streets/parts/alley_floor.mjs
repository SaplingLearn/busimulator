// The floor of the alleys and back lanes: square iron grates on the line where the water runs, and old cut
// patches with a dark sealed edge (docs/streets/service.md 6). Drain places are not recorded anywhere, so they are a rule:
// one about every 30 m. Only on back lanes 2.7 to 5 m wide, not on the aisles of car parks. Cracks and stains
// belong to the ground shader; bins to the furniture.
import { border, grille, level, LAY } from '../kit.mjs';

export const id = 'alley_floor';
export const order = 60; // after covers and boxes
export const budget = 400;
export const materials = {
  alley_floor_new: { color: 0x6b6e74, kind: 'concrete', vary: 0.1 },
  alley_floor_old: { color: 0x9b9ca0, kind: 'concrete', vary: 0.08 },
  alley_floor_slab: { color: 0xb7b2a7, kind: 'concrete', vary: 0.07 },
  alley_floor_seal: { color: 0x35363a, kind: 'plain', vary: 0.05 },
};

export function claim(S) {
  for (const r of S.ground.roads) {
    if (r.k !== 'service' || (r.l ?? 0) !== 0 || r.w > 5) continue;
    let L = 0; for (let i = 0; i + 3 < r.pts.length; i += 2) L += Math.hypot(r.pts[i + 2] - r.pts[i], r.pts[i + 3] - r.pts[i + 1]);
    if (L < 25) continue;
    const seed = S.rand(id, r.pts[0], r.pts[1]);
    const lie = (x, z, h, rad, item) => { for (const [a, b] of [[0, 0], [rad, 0], [-rad, 0], [0, rad], [0, -rad]]) if (S.surface(x + a, z + b) !== 'driveway' || S.y(x + a, z + b) < -0.001) return; if (S.slope(x, z)) return; S.claim(id, x, z, rad, { h, ...item }); };
    S.along(r.pts, 30, (p) => { if (p.i || seed < 0.7) lie(p.x, p.z, p.h, 0.4, { grate: true }); }, 9 + seed * 12);
    S.along(r.pts, 13, (p) => {
      const q = S.rand(id, p.x, p.z, 'patch'), o = (S.rand(id, p.x, p.z, 'side') - 0.5) * (r.w - 1.9), w = 0.9 + q * 1.3, d = 0.6 + S.rand(id, p.x, p.z, 'd') * 0.6;
      if (q < 0.72) lie(p.x + p.nx * o, p.z + p.nz * o, p.h, Math.hypot(w, d) / 2, { w, d, mat: q < 0.12 ? 'alley_floor_slab' : q < 0.45 ? 'alley_floor_new' : 'alley_floor_old' });
    }, 3 + seed * 6);
  }
}
export function build(S, out) {
  for (const c of S.claimed(id)) out.at(c.x, c.z, c.h, (o) => {
    if (c.grate) { grille(o, 0.56, 0.56, { pitch: 0.07 }); return; }
    level(o, c.mat, 0, 0, c.w, c.d, LAY.sheet);
    border(o, 'alley_floor_seal', c.w + 0.1, c.d + 0.1, 0.05, LAY.sheet, 0);
  });
}
