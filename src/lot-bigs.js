// The big vehicles that stand in the car parks, for the player to take: city buses, box trucks, step vans, small buses. Each lies along a row of
// bays, over as many as it is long, with free bays before it, so that it gets out into the aisle. Pure.
//
//   bigsIn(stalls, { fits }) -> { list: [{ x, z, h, body, type }], used: Set of stall numbers }     stalls: ground.cover.stalls (src/cover.js)
//
// The same ones every time. fits(x, z, h, body): is the ground there free (walls, paths)?
export const BIG_LOTS = {
  models: [['bus', 6, 12.2], ['boxtruck', 5, 7.6], ['stepvan', 5, 7.0], ['minibus', 5, 7.5]], // name, traffic-sim type, m
  ahead: 5.5, behind: 0.4, // m of free bays before and behind
  apart: 60,               // m between two of them
  most: 40,                // on the whole map
};
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** Rows of bays side by side: lists of stall numbers, along the way to the right of the way in. */
export function rowsOf(stalls) {
  const C = 4, cells = new Map(), key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);
  stalls.forEach((q, i) => { const k = key(q.x, q.z); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(i); });
  const next = (q, sd) => { // the bay beside it
    const rx = Math.cos(q.h) * sd, rz = -Math.sin(q.h) * sd; let best = -1, d = 0.9;
    for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const k of cells.get(key(q.x + i * C, q.z + j * C)) ?? []) {
      const p = stalls[k], dx = p.x - q.x, dz = p.z - q.z, along = dx * rx + dz * rz, off = Math.abs(dx * rz - dz * rx); if (p === q || along < 2 || along > 3.4 || off > 0.5 || Math.abs(wrap(p.h - q.h)) > 0.06) continue;
      if (Math.abs(along - 2.6) + off < d) { d = Math.abs(along - 2.6) + off; best = k; }
    }
    return best;
  };
  const seen = new Set(), rows = [];
  for (let i = 0; i < stalls.length; i++) {
    if (seen.has(i)) continue; const row = [i]; seen.add(i);
    for (const sd of [1, -1]) for (let k = next(stalls[i], sd); k >= 0 && !seen.has(k); k = next(stalls[k], sd)) { seen.add(k); if (sd > 0) row.push(k); else row.unshift(k); }
    rows.push(row);
  }
  return rows;
}

export function bigsIn(stalls, { fits = () => true } = {}) {
  const rows = rowsOf(stalls).filter((r) => r.length >= 5), list = [], used = new Set(), S = BIG_LOTS;
  // a fixed order that looks like none
  const mix = (r) => { const q = stalls[r[0]]; let x = Math.imul(Math.round(q.x * 10), 2246822519) ^ Math.imul(Math.round(q.z * 10), 3266489917); x ^= x >>> 15; return Math.imul(x, 2654435761) >>> 0; };
  rows.sort((a, b) => mix(a) - mix(b)); const count = S.models.map(() => 0);
  for (const row of rows) {
    if (list.length >= S.most) break;
    const order = S.models.map((_, i) => i).sort((a, b) => count[a] - count[b] || a - b); let done = false; // the one there are fewest of
    for (const m of order) {
      const [body, type, len] = S.models[m];
      for (const dir of [1, -1]) { // its nose to the right end of the row, or to the left
        const R = dir > 0 ? row : [...row].reverse(), A = stalls[R[0]], e = stalls[R.at(-1)], span = Math.hypot(e.x - A.x, e.z - A.z) + 2.5, need = S.behind + len + S.ahead; if (span < need) continue;
        const ux = (e.x - A.x) / (span - 2.5), uz = (e.z - A.z) / (span - 2.5), h = Math.atan2(-ux, -uz), end = span - 1.25; // it stands so that its free bays are the last of the row
        const c = end - S.ahead - len / 2, x = A.x + ux * c, z = A.z + uz * c;
        if (list.some((b) => (b.x - x) ** 2 + (b.z - z) ** 2 < S.apart ** 2) || !fits(x, z, h, body)) continue;
        for (const i of R) { const u = (stalls[i].x - A.x) * ux + (stalls[i].z - A.z) * uz; if (u > c - len / 2 - S.behind - 1.2) used.add(i); }
        list.push({ x, z, h, body, type }); count[m]++; done = true; break;
      }
      if (done) break;
    }
  }
  return { list, used };
}
