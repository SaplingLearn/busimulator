// The rails along the parkway and the stone wall between it and the campus: how far from the road the rails run, where the
// wall stands, and what has to step aside for them. Trees and lamps come from lists that are a metre out, the rails from the
// parkway's kerb and the wall from the edge of the low ground (RIVER_EDGE of src/land.js), so a few trunks would stand in
// them; they stand behind. Pure. The rails are drawn by src/streets/parkway.js, the wall by src/streets/land-draw.js.
import { RIVER_EDGE, landY } from '../land.js';

const hyp = Math.hypot;
export const RAIL = 1.5, RAMP_RAIL = 0.75; // m from the parkway's edge to its guard rail or picket fence; from a ramp's to its rail
/** The wall with its cap: how far its middle lies behind the edge, towards the campus; half its thickness. */
export const STONE = { behind: 0.14, half: 0.34 };
/** Its stretches: { ax, az, bx, bz, L, nx, nz }, the normal towards the campus. */
export const STONE_WALL = RIVER_EDGE.flatMap(([ax, az, kind], i) => {
  const [bx, bz] = RIVER_EDGE[(i + 1) % RIVER_EDGE.length], L = hyp(bx - ax, bz - az); if (kind !== 'wall' || L < 0.05) return [];
  let nx = -(bz - az) / L, nz = (bx - ax) / L; const mx = (ax + bx) / 2, mz = (az + bz) / 2;
  if (landY(mx + nx * 0.3, mz + nz * 0.3) < landY(mx - nx * 0.3, mz - nz * 0.3)) { nx = -nx; nz = -nz; }
  return [{ ax, az, bx, bz, L, nx, nz }];
});

/** The trees and posts ({ x, z } each, changed in place) that stand in a rail: a step back from the road. In the wall: a step to the side they are on. */
export function behindRails(roads, list, room) {
  // filed by squares of SQUARE m: a road asks only those beside it (SHIFT: so far one may have been moved out of his square)
  const SQUARE = 32, SHIFT = 6, files = new Map(), key = (i, j) => i * 100003 + j;
  for (const t of list) { const k = key(Math.floor(t.x / SQUARE), Math.floor(t.z / SQUARE)); files.get(k)?.push(t) ?? files.set(k, [t]); }
  const beside = (ax, az, bx, bz, reach) => {
    const out = [], x1 = Math.floor((Math.max(ax, bx) + reach) / SQUARE), z0 = Math.floor((Math.min(az, bz) - reach) / SQUARE), z1 = Math.floor((Math.max(az, bz) + reach) / SQUARE);
    for (let i = Math.floor((Math.min(ax, bx) - reach) / SQUARE); i <= x1; i++) for (let j = z0; j <= z1; j++) { const f = files.get(key(i, j)); if (f) out.push(...f); }
    return out;
  };
  for (const r of roads) if (r.parkway || (r.k === 'motorway_link' && !r.deck && (r.l ?? 0) >= 0)) for (let i = 0, p = r.pts; i + 3 < p.length; i += 2) {
    const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], L = hyp(ex, ez); if (L < 1e-3) continue;
    const those = beside(p[i], p[i + 1], p[i + 2], p[i + 3], r.w / 2 + RAIL + room + SHIFT);
    for (const side of [-1, 1]) {
      const nx = (-ez / L) * side, nz = (ex / L) * side, off = r.parkway ? RAIL : RAMP_RAIL;
      for (const t of those) {
        const s = ((t.x - p[i]) * ex + (t.z - p[i + 1]) * ez) / L; if (s < 0 || s > L) continue;
        const d = (t.x - p[i]) * nx + (t.z - p[i + 1]) * nz - r.w / 2 - off; if (Math.abs(d) > room) continue;
        t.x += nx * (room + 0.05 - d); t.z += nz * (room + 0.05 - d);
      }
    }
  }
  const near = STONE.half + room;
  for (const w of STONE_WALL) for (const t of beside(w.ax, w.az, w.bx, w.bz, near + STONE.behind + SHIFT)) {
    const s = ((t.x - w.ax) * (w.bx - w.ax) + (t.z - w.az) * (w.bz - w.az)) / w.L; if (s < 0 || s > w.L) continue;
    const d = (t.x - w.ax) * w.nx + (t.z - w.az) * w.nz - STONE.behind; if (Math.abs(d) > near) continue;
    const go = Math.sign(d || 1) * (near + 0.05) - d; t.x += w.nx * go; t.z += w.nz * go;
  }
}
