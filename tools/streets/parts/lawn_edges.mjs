// Where a lawn meets a walk: bare soil in tongues 0.1 to 0.4 m wide, a worn corner where feet cut across, and tufts of
// grass standing at the edge (docs/streets/planting.md 1.5, 1.6; ESTIMATE). The lawn itself is the ground's.
import { tuft } from '../plants.mjs';
import { LAY } from '../kit.mjs';

export const id = 'lawn_edges';
export const order = 85;
export const loose = 2; // gives way where something else lies or a cell is full (tidy in bake.mjs)
export const budget = 1600;
export const materials = {
  lawn_edges_soil: { color: 0x9c9470, kind: 'soil', vary: 0.06 },
  lawn_edges_thin: { color: 0xa9bd86, kind: 'soil', vary: 0.05 },
  lawn_edges_blade: { color: 0x9fc873, kind: 'leaf', vary: 0.14 },
  lawn_edges_blade2: { color: 0xc0dd98, kind: 'leaf', vary: 0.14 },
};
const PAVED = new Set(['sidewalk', 'path', 'plaza', 'base']), BLADES = ['lawn_edges_blade', 'lawn_edges_blade2'];

export function build(S, out) {
  const worn = new Map(), alone = (x, z) => { const i = Math.floor(x / 2), j = Math.floor(z / 2); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const [p, q] of worn.get((i + a) * 100003 + j + b) ?? []) if (Math.hypot(p - x, q - z) < 1.22) return false; const k = i * 100003 + j; if (worn.has(k)) worn.get(k).push([x, z]); else worn.set(k, [[x, z]]); return true; }; // no two tongues over each other
  /** What lies there; the lawns that no map names (src/cover.js) are lawns too. */
  const on = (x, z) => { const k = S.surface(x, z); return k === 'base' && S.cover(x, z) === 'lawn' ? 'grass' : k; };
  for (const poly of [...S.ground.areas.grass, ...(S.ground.cover?.areas.lawn ?? [])]) for (const ring of poly) {
    const n = ring.length / 2;
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, ax = ring[i * 2], az = ring[i * 2 + 1], L = Math.hypot(ring[j * 2] - ax, ring[j * 2 + 1] - az); if (L < 1) continue;
      const ux = (ring[j * 2] - ax) / L, uz = (ring[j * 2 + 1] - az) / L; let nx = -uz, nz = ux; // into the grass
      if (on(ax + ux * L / 2 + nx * 0.3, az + uz * L / 2 + nz * 0.3) !== 'grass') { nx = -nx; nz = -nz; }
      const h = S.facing(nx, nz), sign = ux * Math.cos(h) - uz * Math.sin(h) > 0 ? 1 : -1;
      // the mapped outline can lie under a walk: find the edge that is seen
      const edge = (t) => { const x = ax + ux * t, z = az + uz * t; for (let d = -0.4; d <= 2.6; d += 0.2) if (on(x + nx * (d + 0.12), z + nz * (d + 0.12)) === 'grass') { if (!PAVED.has(on(x + nx * (d - 0.2), z + nz * (d - 0.2)))) return null; return d; } return null; };
      for (let t = 0.6; t < L - 0.4; t += 1.2) {
        const px = ax + ux * t, pz = az + uz * t, zone = S.zone(px, pz); if (zone === 'far') continue;
        const q = S.rand(id, px, pz), busy = zone === 'path' ? 0.4 : 1; if (q > 0.85 * busy) continue;
        const d = edge(t); if (d === null) continue;
        const x = px + nx * d, z = pz + nz * d; if (S.lie(x + nx * 0.3, z + nz * 0.3) !== 0 || S.lie(x, z) !== 0 || !S.free(x, z, 0.1)) continue;
        const e2 = edge(Math.min(L, t + 0.6)), e0 = edge(Math.max(0, t - 0.6)); if (e2 === null || e0 === null || Math.abs(e2 - d) > 0.25 || Math.abs(e0 - d) > 0.25) continue;
        if (q < 0.5 * busy && S.free(x + nx * 0.2, z + nz * 0.2, 0.3) && alone(x, z)) out.at(x, z, h, (o) => { // a worn tongue: thin grass, bare soil in it
          const v = Math.floor(q * 40) % 4, W = [0.2, 0.13, 0.26, 0.1][v], w = [0.58, 0.5, 0.6, 0.55][v], s = v & 1 ? -1 : 1, P = (k, y) => [[-w, -0.03], [w, -0.03], [w * 0.62, W * 0.6 * k], [w * 0.2 * s, W * k], [-w * 0.5, W * 0.75 * k]].map(([a, b]) => [a * (k < 1 ? 0.72 : 1), y, b]).reverse();
          o.poly('lawn_edges_thin', P(1, LAY.sheet)); if (v & 1) o.poly('lawn_edges_soil', P(0.55, LAY.ring));
        });
        for (let k = 0; k < 2; k++) {
          const a = S.rand(id, x, z, k), b = S.rand(id, z, x, k), tx = x + ux * (a - 0.5) * 1.1 + nx * (0.03 + 0.16 * b), tz = z + uz * (a - 0.5) * 1.1 + nz * (0.03 + 0.16 * b);
          if (S.surface(tx + nx * 0.1, tz + nz * 0.1) === 'building') continue;
          out.stand(tx, tz, Math.floor(b * 12) * Math.PI / 6 * sign, (o) => tuft(o, BLADES, Math.floor(a * 5), k ? 0.07 : 0.1, 0.07));
        }
      }
    }
  }
}
