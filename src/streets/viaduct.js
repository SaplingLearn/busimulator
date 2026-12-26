// The turnpike west of the avenue: out of its cutting (cutting.js) it climbs on to a viaduct, over the tracks that
// change sides under it, and stays up there to the edge of the map and a little beyond. Here is where it runs, how
// high and how wide; decks.js makes a leg of it, viaduct-draw.js draws it. Pure.
//
//   pikeLine(g)      the middle between the two carriageways from PIKE.start westwards: { pts, gap, edge }, or null
//                    gap[i]: metres between the carriageways' middles; edge: where the map ends, metres along it
//   pikeSpecs(g)     the legs (decks.js SPECS): the viaduct and the two slip roads that join it at the map's edge
//   isPike(road)     is it one of the turnpike's ways? (raised or dug, they keep their part in the cutting)
//
// HEIGHTS. READ: the federal laser survey of 2021 (public domain; refs/survey/street-levels.md has the numbers): the road
// stands 6 m over the avenue at x -528, 5.6 m at x -642 and 3 to 5 m over the campus from there to the map's edge, 8 to
// 10 m over the ground right under it. The game's ground is flat, so 7.5 m stands for both (ESTIMATE), 5 m at the
// map's edge, where it comes down again. 5 % of climb instead of the true 4: it has to pass over the freight track
// that crosses under it 130 m on. Piers, barriers and faces: ESTIMATE, plain concrete.

import { lineOf, way } from './ways.js';

export const PIKE = {
  start: [-441, -173.5],   // on the cutting's line: here the road is level with the ground
  climb: 150, top: 7.5, flat: 500, edgeY: 5, // m along it: where it is up, how high, where it begins to come down
  shut: 114,               // m: up to here it stands on a bank towards the river; beyond, one can look through under it
  beyond: 100,             // m past the edge of the map: down to the ground
  thick: 1.15, side: 1.55, // m: deck and girders; from the outer lane's edge to the outside
};
const WAYS = { out: ['r121', 'r658'], in: ['r227', 'r746', 'r115'], slips: [['r112', false], ['r654', true]] };
const hyp = Math.hypot, STEP = 8;

export const isPike = (r) => r.k === 'motorway' && r.w > 14;
/** Everything of the map that the viaduct stands for (decks.js marks it: nothing is painted on the ground). */
export const PIKE_WAYS = [...WAYS.out, ...WAYS.in, ...WAYS.slips.map(([id]) => id)];

const points = (g, ids) => { const o = []; for (const id of ids) { const w = way(g, id); if (!w) return null; const p = lineOf(w); for (let i = 0; i < p.length; i += 2) { const l = o[o.length - 1]; if (!l || hyp(l[0] - p[i], l[1] - p[i + 1]) > 0.05) o.push([p[i], p[i + 1]]); } } return o; };
const nearest = (L, x, z) => { let d = Infinity, q = null; for (let i = 0; i + 1 < L.length; i++) { const [ax, az] = L[i], ex = L[i + 1][0] - ax, ez = L[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))), e = hyp(ax + ex * t - x, az + ez * t - z); if (e < d) { d = e; q = [ax + ex * t, az + ez * t]; } } return { d, q }; };
const further = (p, m) => { const [ax, az] = p[p.length - 2], [bx, bz] = p[p.length - 1], L = hyp(bx - ax, bz - az); return [bx + ((bx - ax) / L) * m, bz + ((bz - az) / L) * m]; };

export function pikeLine(g) {
  const out = points(g, WAYS.out), back = points(g, WAYS.in); if (!out || !back) return null;
  const pts = [[...PIKE.start]], gap = [nearest(back, ...nearest(out, ...PIKE.start).q).d];
  const add = (x, z) => { const e = nearest(back, x, z); pts.push([(x + e.q[0]) / 2, (z + e.q[1]) / 2]); gap.push(e.d); };
  for (let i = 0; i + 1 < out.length; i++) {
    const [ax, az] = out[i], [bx, bz] = out[i + 1], n = Math.ceil(hyp(bx - ax, bz - az) / STEP);
    for (let k = 0; k < n; k++) { const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n; if (x < PIKE.start[0] - 14) add(x, z); }
  }
  add(...out[out.length - 1]);
  let edge = 0; for (let i = 1; i < pts.length; i++) edge += hyp(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  pts.push(further(pts, PIKE.beyond)); gap.push(gap[gap.length - 1]);
  return { pts, gap, edge };
}

export function pikeSpecs(g) {
  const L = pikeLine(g); if (!L) return [];
  const { edge } = L, end = edge + PIKE.beyond, open = [PIKE.shut, edge + 20], half = way(g, 'r121').w / 2;
  const keys = [[0, 0], [PIKE.climb, PIKE.top], [PIKE.flat, PIKE.top], [edge, PIKE.edgeY], [end, 0]];
  const cum = [0]; for (let i = 1; i < L.pts.length; i++) cum.push(cum[i - 1] + hyp(L.pts[i][0] - L.pts[i - 1][0], L.pts[i][1] - L.pts[i - 1][1]));
  const lay = (s) => { let i = 0; while (i + 2 < cum.length && s > cum[i + 1]) i++; const t = Math.max(0, Math.min(1, (s - cum[i]) / (cum[i + 1] - cum[i]))); return L.gap[i] + (L.gap[i + 1] - L.gap[i]) * t; };
  // (at its start it is as narrow as the cutting's walls)
  const wide = (s) => { const w = lay(s) / 2 + half + 0.75 + (PIKE.side - 0.75) * Math.min(1, s / 40); return [w, w - 0.45, w - 0.45, w]; };
  const height = (s) => { for (let i = 0; i + 1 < keys.length; i++) if (s <= keys[i + 1][0]) return keys[i][1] + ((keys[i + 1][1] - keys[i][1]) * (s - keys[i][0])) / (keys[i + 1][0] - keys[i][0]); return 0; };
  const out = [{ id: 'pike', kind: 'flyover', pike: true, line: L.pts, keys, wide, gap: lay, lane: half, open, thick: PIKE.thick, step: STEP, lanes: 'pike' }];
  for (const [id, turned] of WAYS.slips) {
    const p = points(g, [id]); if (turned) p.reverse();
    // where on the viaduct it leaves: as high as that, a hand lower, so that it comes out from under the wider deck
    let best = Infinity, from = 0; for (let i = 0; i < L.pts.length; i++) { const d = hyp(L.pts[i][0] - p[0][0], L.pts[i][1] - p[0][1]); if (d < best) { best = d; from = cum[i]; } }
    let len = 0; for (let i = 1; i < p.length; i++) len += hyp(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
    const w = way(g, id).w / 2 + 0.8; p.push(further(p, PIKE.beyond));
    out.push({ id: `pike-${id}`, kind: 'flyover', slip: true, line: p, keys: [[0, height(from) - 0.05], [len, PIKE.edgeY - 0.05], [len + PIKE.beyond, 0]], wide: () => [w, w - 0.45, w - 0.45, w], open: [-1, len + 20], thick: 1, step: STEP, lanes: 'one', bare: 60 });
  }
  return out;
}

/** Straight grades between keys [s, y] with rounded changes, exact at both ends. */
export function grades(keys) {
  const last = keys[keys.length - 1][0], at = (s) => { if (s <= keys[0][0]) return keys[0][1]; for (let i = 0; i + 1 < keys.length; i++) if (s <= keys[i + 1][0]) return keys[i][1] + ((keys[i + 1][1] - keys[i][1]) * (s - keys[i][0])) / (keys[i + 1][0] - keys[i][0]); return keys[keys.length - 1][1]; };
  return (s) => { const d = Math.max(0, Math.min(6, s / 3, (last - s) / 3)); let y = 0; for (let k = -3; k <= 3; k++) y += at(s + k * d); return y / 7; };
}
