// Bay lines of the car parks: worn yellow, 0.1 m wide (docs/streets/service.md 7, LOOK), on both sides of every mapped
// aisle that runs through a mapped car park, 2.5 m apart and 5 m long (ESTIMATE). Only where the paving is a car
// park: never on a lane, a walk or a drive.
import { level, LAY } from '../kit.mjs';
import { inTheWay } from '../alleys.mjs';
import { inStuviLot } from '../../../src/stuvi-lot.js'; // its bays are drawn from the air photo

export const id = 'bay_lines';
export const order = 70; // paint goes where nothing else is
export const budget = 300;
export const materials = { bay_lines_yellow: { color: 0xd2ab3a, kind: 'plain', vary: 0.14 } };
const BAY = 2.5, LONG = 5, WIDE = 0.1;

export function claim(S) {
  const taken = new Map(), key = (x, z) => `${Math.floor(x / 3)},${Math.floor(z / 3)}`, ALONG = [0, 1.25, 2.5, 3.75, LONG];
  /** Does a line, given by five of its points, come nearer than half a bay to one that is there? */
  const clash = (pts) => pts.some(([x, z]) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const q of taken.get(`${Math.floor(x / 3) + a},${Math.floor(z / 3) + b}`) ?? []) if (Math.hypot(q[0] - x, q[1] - z) < BAY * 0.6) return true; return false; });
  for (const r of S.ground.roads) {
    if (r.k !== 'service' || (r.l ?? 0) !== 0) continue;
    for (const side of [1, -1]) for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az); if (L < 2 * BAY || inStuviLot(ax, az)) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz * side, nz = ux * side, h = Math.atan2(nx, nz), n = Math.floor((L - 0.6) / BAY), s0 = (L - n * BAY) / 2;
      let run = [];
      const flush = () => { if (run.length >= 3) for (const [x, z, pts] of run) if (!clash(pts) && S.claim(id, x, z, 0.3, { h })) for (const q of pts) { const k = key(...q); if (!taken.has(k)) taken.set(k, []); taken.get(k).push(q); } run = []; }; // a lone line or two is no car park
      for (let k = 0; k <= n; k++) {
        const s = s0 + k * BAY, at = (v) => [ax + ux * s + nx * v, az + uz * s + nz * v], mid = at(r.w / 2 + 0.15 + LONG / 2);
        const ok = [0.2, 0.8, 1.4, 2, 2.6, 3.2, 3.8, 4.4, LONG].every((v) => { const [x, z] = at(r.w / 2 + 0.1 + v); return S.surface(x, z) === 'parking' && !inTheWay(S, x, z, 0.1) && S.collision.isFree(x, z, 0.1) && S.free(x, z, 0.4); }) && S.free(...mid, 1.65);
        if (ok) run.push([...mid, ALONG.map((v) => at(r.w / 2 + 0.15 + v))]); else flush();
      }
      flush();
    }
  }
}
export function build(S, out) {
  for (const c of S.claimed(id)) out.at(c.x, c.z, c.h, (o) => {
    // worn: some lines have lost a piece, more often at the open end where the wheels turn
    const r = S.rand(id, c.x, c.z), m = 'bay_lines_yellow', a = -LONG / 2, b = LONG / 2;
    if (r < 0.35) { const g = a + 0.4 + r * 5, w = 0.15 + r; level(o, m, 0, (a + g) / 2, WIDE, g - a, LAY.sheet); level(o, m, 0.004, (g + w + b) / 2, WIDE * 0.9, b - g - w, LAY.sheet); } else level(o, m, 0, 0, WIDE, LONG, LAY.sheet);
  });
}
