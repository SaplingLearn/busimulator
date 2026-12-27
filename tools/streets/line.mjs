// The tram line for the parts that belong to it: places by chainage, heights in the world, and the posts of its fences,
// from src/transit-data.js, exactly where src/transit.js draws the far shapes.
//
//   const T = tramLine(S)
//   T.put(out, s, side, d, y, (o) => { ... })   an item at chainage s, d metres beyond the track's centre on `side` (+1 outbound,
//                                               -1 inbound; 0: the middle between the tracks), its foot at the world height y.
//                                               +z points away from the tracks, +x along them.
//   T.on(s)     true between the top of the tunnel ramp and the map's edge, outside the crossings
//   T.posts     [{ s, side, d, y, style, end }] every fence post
import { FENCES, GUARD, DIMS as D } from '../../src/transit-data.js';
import { RAIL_DROP } from '../../src/surface-levels.js';

export { FENCES, GUARD, D, RAIL_DROP };
export const RAIL = D.gauge / 2 + D.railHead / 2;       // the middle of a rail's head, from the track's centre
export const Y = { bed: D.ballastTop - RAIL_DROP, tie: D.tieTop - RAIL_DROP, rail: D.railTop - RAIL_DROP };

const made = new WeakMap();
export function tramLine(S) {
  if (made.has(S)) return made.get(S);
  const L = S.transit, q = {}, T = { L, D };
  T.H = (s) => L.at(s, q).h;
  T.at = (s, side, d) => { L.at(s, q); const m = side || 1, w = side === 0 ? d : q.h + d, nx = (q.ox / q.h) * m, nz = (q.oz / q.h) * m; return { x: q.x + nx * w, z: q.z + nz * w, h: S.facing(nx, nz), nx, nz }; };
  T.put = (out, s, side, d, y, fn, opts = {}) => { const p = T.at(s, side, d); return out.stand(p.x, p.z, p.h + (opts.turn ?? 0), fn, { ...opts, y: y - S.foot(p.x, p.z) }); };
  T.inGap = (s, pad = 0) => L.gaps.some((g) => s > g.s0 - pad && s < g.s1 + pad);
  T.on = (s, pad = 0) => s > D.cutLength + 0.5 && s < L.length - 1 && !T.inGap(s, pad);
  T.edge = (s, side) => L.edges.find((e) => e.side === side && s >= e.s0 && s <= e.s1) ?? null;
  T.stop = (s) => L.stops.find((st) => s >= st.s0 && s <= st.s1) ?? null;
  T.posts = [];
  const run = (s0, s1, side, d, style, y) => { const n = Math.max(1, Math.round((s1 - s0) / FENCES[style].post)); for (let k = 0; k <= n; k++) { const s = s0 + ((s1 - s0) * k) / n; T.posts.push({ s, side, d, style, y: y(s), end: k === 0 || k === n, pitch: (s1 - s0) / n }); } };
  for (const b of L.barriers) if (b.kind === 'fence') run(b.s0, b.s1, b.side, D.fenceOffset, b.style, () => 0);
  for (const m of L.middle) run(m.s0, m.s1, 0, 0, m.style, (s) => L.profileY(s) + D.ballastTop - 0.03);
  for (const st of L.stops) for (const side of [1, -1]) if (st.back[side]?.startsWith('bar')) run(st.s0 + st.ramp, st.s1 - st.ramp, side, D.platformEdge + st.width - 0.08, 'black', (s) => L.platformY(st, s) + (st.back[side] === 'barwall' ? 0.36 : 0));
  made.set(S, T);
  return T;
}
