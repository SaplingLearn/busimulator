// The rails along the parkway and the stone wall between it and the campus (LOOK 2018: big grey blocks, an iron fence on top):
// how far from the road they run, and what has to step aside for them. Trees and lamps come from lists that are a metre out,
// rails and wall from the parkway's kerb, so a few trunks would stand in them; they stand behind. Pure. Drawn by
// src/streets/parkway.js.
const hyp = Math.hypot;
export const RAIL = 1.5, RAMP_RAIL = 0.75; // m from the parkway's edge to its guard rail or picket fence; from a ramp's to its rail
export const STONE = { off: 3.6, x0: 337, x1: 720, half: 0.3 }; // m from the parkway's edge; from where to where; half its thickness
/** Is this the side (normal nz) and the stretch of the parkway where it stands? */
export const walled = (x, nz) => nz > 0.3 && x > STONE.x0 && x < STONE.x1;

/** The trees and posts ({ x, z } each, changed in place) that stand in a rail or the wall: a step back from the road. */
export function behindRails(roads, list, room) {
  for (const r of roads) if (r.parkway || (r.k === 'motorway_link' && !r.deck && (r.l ?? 0) >= 0)) for (let i = 0, p = r.pts; i + 3 < p.length; i += 2) {
    const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], L = hyp(ex, ez); if (L < 1e-3) continue;
    for (const side of [-1, 1]) {
      const nx = (-ez / L) * side, nz = (ex / L) * side;
      for (const t of list) {
        const s = ((t.x - p[i]) * ex + (t.z - p[i + 1]) * ez) / L; if (s < 0 || s > L) continue;
        for (const [off, near] of r.parkway ? [[RAIL, room], [STONE.off, STONE.half + room]] : [[RAMP_RAIL, room]]) {
          const d = (t.x - p[i]) * nx + (t.z - p[i + 1]) * nz - r.w / 2 - off;
          if (Math.abs(d) > near || (off === STONE.off && !walled(t.x, nz))) continue;
          t.x += nx * (near + 0.05 - d); t.z += nz * (near + 0.05 - d);
        }
      }
    }
  }
}
