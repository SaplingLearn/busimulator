// Raised tree beds of the avenue: a granite edge 0.25 m wide with a rounded top, 0.18 m high, in pieces with
// tight joints, bark mulch 3 cm below its rim and low planting: grasses, clumps of flowers. LOOK: planting.md
// 1.5, furniture.md 2. Which trees: tree_beds.mjs.
import { treeBeds } from '../tree_beds.mjs';
import { weed } from './tree_pits.mjs';

export const id = 'granite_planters';
export const order = 24;
export const budget = 4200;
export const materials = {
  granite_planters_mulch: { color: 0x5a3f2c, kind: 'soil', vary: 0.12 },
  granite_planters_grass: { color: 0x7d9350, kind: 'leaf', vary: 0.2 },
  granite_planters_leaf: { color: 0x4d7040, kind: 'leaf', vary: 0.22 },
  granite_planters_pink: { color: 0xb95a86, kind: 'leaf', vary: 0.2 },
  granite_planters_yellow: { color: 0xd9b23a, kind: 'leaf', vary: 0.15 },
};
export const H = 0.18, B = 0.25;

export function claim() {}

export function build(S, out) {
  for (const t of treeBeds(S)) if (t.bed) out.stand(t.cx, t.cz, t.h, (o) => bed(S, o, t));
}

function bed(S, o, t) {
  const r = (k) => S.rand(id, t.x, t.z, k), W = t.w / 2, L = t.l / 2;
  // cross-section of the edge from outside to inside, rounded
  const prof = [[0, 0.0], [0, H - 0.05], [0.015, H - 0.018], [0.05, H], [B - 0.05, H], [B - 0.012, H - 0.02], [B, H - 0.06]];
  const run = (ax, az, bx, bz) => { // the outside on the right hand
    const l = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / l, uz = (bz - az) / l, nx = -uz, nz = ux, n = Math.max(1, Math.round(l / 1.2)), g = 0.004;
    for (let k = 0; k < n; k++) {
      const s0 = (l * k) / n + g, s1 = (l * (k + 1)) / n - g;
      const P = (s, [d, y]) => { const m = Math.max(d, Math.min(l - d, s)); return [ax + ux * m + nx * d, y, az + uz * m + nz * d]; }; // mitred
      for (let i = 0; i + 1 < prof.length; i++) o.quad('granite', P(s0, prof[i + 1]), P(s1, prof[i + 1]), P(s1, prof[i]), P(s0, prof[i]));
    }
  };
  run(L, W, -L, W); run(-L, W, -L, -W); run(-L, -W, L, -W); run(L, -W, L, W);
  const y = H - 0.035, X = L - B + 0.01, Z = W - B + 0.01;
  o.quad('granite_planters_mulch', [-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z]);
  const trunk = -t.mid, flower = r('kind') < 0.5 ? 'granite_planters_pink' : 'granite_planters_yellow', grass = r('grass') < 0.6;
  o.put([0, y, 0], [0, 0, 0], () => {
    for (let k = 0; k < 11; k++) {
      const x = -X + 0.1 + (2 * X - 0.2) * ((k + r(`x${k}`)) / 11), z = (r(`z${k}`) - 0.5) * 1.7 * Z;
      if (Math.hypot(x, z - trunk) < 0.3) continue;
      if (grass && k % 3 === 0) { weed(o, x, z, 0.45 + 0.25 * r(`h${k}`), r(`a${k}`) * 6, 'granite_planters_grass', 13); continue; }
      const h = 0.16 + 0.16 * r(`h${k}`); // a low clump: three crossed leafy cones
      for (let j = 0; j < 3; j++) weed(o, x + 0.09 * Math.cos(j * 2.1 + k), z + 0.09 * Math.sin(j * 2.1 + k), h * (0.8 + 0.2 * j), j + k, 'granite_planters_leaf', 7);
      if (k % 2) weed(o, x, z, h * 1.25, k, flower, 5);
    }
  });
}
