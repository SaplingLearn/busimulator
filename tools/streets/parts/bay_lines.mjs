// Bay lines of the car parks: worn yellow, 0.1 m wide (docs/streets/service.md 7, LOOK), on both sides of every mapped
// aisle that runs through a car park or a paved yard (src/cover.js), 2.5 m apart and 5 m long (ESTIMATE), and in the
// big lots whose aisles no map has. Never on a lane, a walk or a drive.
import { level, LAY } from '../kit.mjs';
import { LONG, bayRuns } from '../../cover/things.mjs';
import { inStuviLot } from '../../../src/stuvi-lot.js'; // its bays are drawn from the air photo
import { gasZone } from '../../../src/gas-station.js';
import { kcbZone } from '../../../src/kcb-grounds.js'; // and these

export const id = 'bay_lines';
export const order = 70; // paint goes where nothing else is
export const budget = 300;
export const materials = { bay_lines_yellow: { color: 0xd2ab3a, kind: 'plain', vary: 0.14 } };
const WIDE = 0.1;

export function claim(S) {
  const there = new Map(), key = (x, z) => Math.floor(x) * 100003 + Math.floor(z), ALONG = Array.from({ length: 21 }, (_, i) => (i / 20 - 0.5) * LONG);
  const line = (x, z, h) => {
    const s = Math.sin(h), c = Math.cos(h), pts = ALONG.map((v) => [x + s * v, z + c * v]);
    if (pts.some(([a, b]) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const q of there.get(key(a + i, b + j)) ?? []) if (Math.hypot(q[0] - a, q[1] - b) < 0.3) return true; return false; })) return;
    if (S.claimAt(x, z, 1.7, id) || !pts.every(([a, b]) => S.free(a, b, 0.12) && !S.buildingAt(a, b) && S.collision.isFree(a, b, 0.15) && Math.abs(S.y(a, b) - S.y(x, z)) < 0.3) || !S.claim(id, x, z, 0.3, { h })) return;
    for (const q of pts) { const k = key(...q); if (!there.has(k)) there.set(k, []); there.get(k).push(q); }
  };
  for (const run of bayRuns(S, (x, z) => { if (inStuviLot(x, z) || kcbZone(x, z) || gasZone(x, z)) return false; const on = S.surface(x, z); return on === 'parking' || (on === 'base' && S.cover(x, z) === 'lot'); })) for (const l of run.lines) line(l.x, l.z, run.h);
  // lots without a mapped aisle: a line on both sides of every bay that tools/bake_cover.mjs laid out
  for (const q of S.ground.cover?.stalls ?? []) if (q.kind) for (const s of [-1, 1]) line(q.x + Math.cos(q.h) * 1.35 * s, q.z - Math.sin(q.h) * 1.35 * s, q.h);
}
export function build(S, out) {
  for (const c of S.claimed(id)) out.at(c.x, c.z, c.h, (o) => {
    // worn: some lines have lost a piece, more often at the open end where the wheels turn
    const r = S.rand(id, c.x, c.z), m = 'bay_lines_yellow', a = -LONG / 2, b = LONG / 2;
    if (r < 0.35) { const g = a + 0.4 + r * 5, w = 0.15 + r; level(o, m, 0, (a + g) / 2, WIDE, g - a, LAY.sheet); level(o, m, 0.004, (g + w + b) / 2, WIDE * 0.9, b - g - w, LAY.sheet); } else level(o, m, 0, 0, WIDE, LONG, LAY.sheet);
  });
}
