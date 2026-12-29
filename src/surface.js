// The height of the street: which ground is carriageway (0.15 m down), which is sidewalk (0), where
// the kerb between them runs, and every ramp, apron and table that joins the two. Pure: no three.js,
// no DOM, so tests and bakes import it too.
//
//   const S = createSurface({ ground, layout, net, collision, posts })
//     ground     parsed public/data/ground.json (roads, paths, trees)
//     layout     buildTransitLayout(ground) (src/transit-data.js); null: no railway
//     net        buildRoadnet(...) ; null: no kerb ramps
//     collision  the collision world, null: ramps and corners are not kept clear of walls
//     posts      flat [x, z, ...] of things that stand on the sidewalk (lamps, signal poles), so that
//                a ramp or a rounded corner is not cut under them. Optional.
//
//   S.surfaceY(x, z)       metres: 0 sidewalk, -0.15 road, the slope of a ramp / apron / table /
//                          track crossing between them. Platforms and steps are not in it: ask
//                          places.groundY (src/people-places.js) for where somebody stands.
//   S.kerbDist(x, z)       metres to the nearest kerb line, NEGATIVE on the road, at most KERB_CAP
//   S.slopeAt(x, z, out)   out.nx, out.nz: the uphill gradient (rise per metre) there
//   S.isRoad(x, z)         inside a carriageway opening (ramps are not)
//   S.nearestKerb(x, z, max, out)  out { x, z, nx, nz (towards the sidewalk), d, kerb } | null
//   S.offRoad(x, z, margin, out)   (x, z) moved to at least `margin` behind the kerb when nearer
//   S.kerbs                the true kerb lines, for everybody who puts something along a street:
//     [ { pts: [x,z,...], cum: [m,...] (length along this line), length, closed,
//         cls (street class), road (index into ground.roads), layer, main (Commonwealth Avenue),
//         side: 1 left | -1 right of that street's direction, s: [m,...] (distance along the street
//         at each point), kind: 'street' | 'corner' (rounded) | 'reservation' (the railway's) |
//         'path' (a raised path over a road) } ]
//     The sidewalk is on the LEFT of the direction of `pts`, the road on its right.
//     A line runs on through the mouths of ramps and driveways; `gaps` gives those as [s0, s1] in
//     metres along the line.
//   S.ramps, S.aprons      [ { x, z (middle of the kerb), nx, nz (towards the sidewalk), half, flare,
//                          depth, lip, crossing | road, ... } ]
//   S.tables               [ { x, z, ux, uz (along the street), half, slope, width } ]
//   S.ends, S.bikeRamps    streets that rise to a lane at their end; cycle tracks that come down to the road
//   S.refused              crossing ends without a ramp: { crossing | crosswalk (-1: the other one), x, z, why }
//   S.bikeLinks            level stretches from one cycle track to the next, over a driveway: { connector, pts }
//   S.islands              small closed kerb lines round a traffic island: [x,z,...] rings
//   S.ways                 per road { pts, ends }: as drawn (run on past the edge of the map, cut back at a lane)
//   S.facets               the sloping pieces as drawn: { poly: [x,z,...], a, b, c, kind }, with
//                          y = a x + b z + c. surfaceY answers from the same list, so feet and eyes agree.
//   S.pieces               convex pieces of the openings (and what closes them again), for the mask
//
// How it works. A carriageway is the ribbon src/ground.js paints (mitred quads, discs at sharp bends
// and at the ends). Every piece is convex and carries a rank; at a point the highest rank decides
// whether the ground is open (road) or closed (sidewalk level): a street of a higher OSM layer lies
// over one below, a raised path lies over the street of its own layer, and the railway's kerbs and
// platforms lie over everything. The kerb is every stretch of a piece's edge with open ground on one
// side and closed ground on the other.

import { baked } from './baked.js';
import { ROAD_Y, KERB_WIDTH, RAIL_BED_Y, RAIL_PAVING_Y, RESERVATION, CROSSING_END } from './surface-levels.js';
export { ROAD_Y, KERB_WIDTH, RAIL_BED_Y, RAIL_PAVING_Y, RESERVATION };

export const KERB_CAP = 4;

/** Streets that keep the sidewalk's level: driveways, alleys, and the motorway. Everything else is lowered. */
const LEVEL_CLASSES = new Set(['service', 'motorway', 'motorway_link']);
/** `deck`: stands above the ground, src/streets/decks.js answers for it. */
export const isLowered = (r) => !r.deck && !LEVEL_CLASSES.has(r.k) && (r.l ?? 0) >= 0;

export const CORNER = { radius: 4.5, minor: 3.5, least: 0.6, angle: 24 };
/** A step in a straight kerb that is made good: at most `chord` long, a bump this deep, a dent this deep; the kerb runs
 *  within `turn` degrees of the straight line for `run` m on both sides. */
const NOTCH = { chord: 10.5, bump: 2.5, dent: 2.5, least: 0.1, turn: 11, run: 2.5 };
/** What is tried for a ramp, in this order: metres along the kerb from the walk's middle, half width, least
 *  flare, and whether it follows the walk instead of standing square to the kerb. */
const RAMP_TRIES = [[0, 1, 0.45], [0, 0.61, 0.45], ...[0.7, -0.7, 1.3, -1.3].map((u) => [u, 0.61, 0.45]), [0, 0.61, 0.15], [0, 0.61, 0.15, true], ...[0.7, -0.7, 1.3, -1.3].map((u) => [u, 0.5, 0.15])];
/** City of Boston Roadway Design Standards (October 2026), sheets R.2, R.5 and D.1. */
export const RAMP = { half: 0.915, narrow: 0.61, depth: 2.03, least: 0.9, flare: 1.6, flareLeast: 0.45, pad: 0.61 };
export const APRON = { depth: 0.91, flare: 0.61, lip: 0.025, half: [1.5, 3.2] };
/** Sheet R.16; the approach (city detail A723) was not found: 1 in 12 is an ESTIMATE. */
const TABLES = [{ x: -905.6, z: -180.8, half: 1.5 }];
const TABLE_SLOPE = 1 / 12;

const hyp = (a, b) => Math.sqrt(a * a + b * b);
const SAW = 0.01;       // metres either side of an edge where "road here, sidewalk there" is judged
const CELL = 8;
const WALL_FOOT = 0.6;       // m either side of a wall that stands over the carriageway
const ISLAND = 2.7;          // m: a crossing goes through an island narrower than this at road level
const END_SLOPE = 2;         // m: the rise at the end of a street that runs into a lane
const BIKE_RAMP = { half: 0.76, depth: 1.5 }; // 1 in 10 (ESTIMATE)
const RESERVATION_CUT = 4.5; // m beyond the reservation's kerb that a crossing is cut through

// ---- ribbons as convex pieces ------------------------------------------------------------------

/** The ribbon of FlatBuilder.ribbon as convex pieces: emit(poly [x,z,...], s0, s1, isDisc). */
export function ribbonPieces(pts, hl, hr, emit, ends = true) {
  const n = pts.length >> 1;
  if (n < 2) return;
  const dx = [], dz = [], cum = [0];
  for (let i = 0; i < n - 1; i++) {
    const x = pts[i * 2 + 2] - pts[i * 2], z = pts[i * 2 + 3] - pts[i * 2 + 1], len = hyp(x, z);
    cum.push(cum[i] + len);
    if (len > 1e-6) { dx.push(x / len); dz.push(z / len); } else if (i > 0) { dx.push(dx[i - 1]); dz.push(dz[i - 1]); } else { dx.push(1); dz.push(0); }
  }
  const r = Math.min(hl, hr);
  const edge = (i, nx, nz, s) => [pts[i * 2] + nx * hl * s, pts[i * 2 + 1] + nz * hl * s, pts[i * 2] - nx * hr * s, pts[i * 2 + 1] - nz * hr * s];
  const quad = (a, b, s0, s1) => {
    const q = [a[0], a[1], b[0], b[1], b[2], b[3], a[2], a[3]];
    const c = convexity(q);
    if (c) emit(c > 0 ? q : reversed(q), s0, s1, false);
    else for (const t of [[q[0], q[1], q[2], q[3], q[4], q[5]], [q[0], q[1], q[4], q[5], q[6], q[7]]]) { const k = convexity(t); if (k) emit(k > 0 ? t : reversed(t), s0, s1, false); }
  };
  const disc = (i) => { const sides = r < 3.5 ? 10 : 12, q = []; for (let k = 0; k < sides; k++) { const a = (k / sides) * Math.PI * 2; q.push(pts[i * 2] + Math.cos(a) * r, pts[i * 2 + 1] + Math.sin(a) * r); } emit(q, cum[i], cum[i], true); };
  let prev = edge(0, dz[0], -dx[0], 1);
  for (let i = 1; i < n; i++) {
    const n0x = dz[i - 1], n0z = -dx[i - 1];
    if (i === n - 1) { quad(prev, edge(i, n0x, n0z, 1), cum[i - 1], cum[i]); break; }
    const n1x = dz[i], n1z = -dx[i];
    if (dx[i - 1] * dx[i] + dz[i - 1] * dz[i] >= 0.5) {
      let mx = n0x + n1x, mz = n0z + n1z; const ml = hyp(mx, mz); mx /= ml; mz /= ml;
      const e = edge(i, mx, mz, 1 / (mx * n1x + mz * n1z));
      quad(prev, e, cum[i - 1], cum[i]); prev = e;
    } else {
      quad(prev, edge(i, n0x, n0z, 1), cum[i - 1], cum[i]); disc(i); prev = edge(i, n1x, n1z, 1);
    }
  }
  if (ends === true || ends[0]) disc(0);
  if (ends === true || ends[1]) disc(n - 1);
}
const reversed = (q) => { const o = []; for (let i = q.length - 2; i >= 0; i -= 2) o.push(q[i], q[i + 1]); return o; };
/** 1: convex, area positive (x right, z down: clockwise on the map); -1: the other way round; 0: neither. */
function convexity(q) {
  let pos = 0, neg = 0; const n = q.length;
  for (let i = 0; i < n; i += 2) {
    const j = (i + 2) % n, k = (i + 4) % n;
    const c = (q[j] - q[i]) * (q[k + 1] - q[j + 1]) - (q[j + 1] - q[i + 1]) * (q[k] - q[j]);
    if (c > 1e-7) pos++; else if (c < -1e-7) neg++;
  }
  return pos && neg ? 0 : pos ? 1 : neg ? -1 : 0;
}
/** Is (x, z) in the convex polygon (positive area), grown by `pad`? */
function inConvex(q, x, z, pad = 0) {
  for (let i = 0, n = q.length; i < n; i += 2) {
    const j = i + 2 === n ? 0 : i + 2, ex = q[j] - q[i], ez = q[j + 1] - q[i + 1];
    const c = ex * (z - q[i + 1]) - ez * (x - q[i]);
    if (c < 0 && c < -pad * hyp(ex, ez)) return false;
    if (pad < 0 && c < -pad * hyp(ex, ez)) return false;
  }
  return true;
}

// ---- buckets -----------------------------------------------------------------------------------
class Grid {
  static from(plain) { return plain ? Object.assign(Object.create(Grid.prototype), plain) : null; }
  constructor(b, pad = 0) {
    this.x0 = b.minX - EDGE - 40; this.z0 = b.minZ - EDGE - 40; this.pad = pad;
    this.w = Math.ceil((b.maxX + EDGE + 40 - this.x0) / CELL); this.h = Math.ceil((b.maxZ + EDGE + 40 - this.z0) / CELL);
    this.lists = new Array(this.w * this.h).fill(null); this.seen = []; this.tick = 0;
  }
  cell(x, z) { const i = Math.floor((x - this.x0) / CELL), j = Math.floor((z - this.z0) / CELL); return i < 0 || j < 0 || i >= this.w || j >= this.h ? -1 : j * this.w + i; }
  add(id, x0, z0, x1, z1) {
    const c = (v, o, n) => Math.max(0, Math.min(n - 1, Math.floor((v - o) / CELL)));
    for (let j = c(z0 - this.pad, this.z0, this.h); j <= c(z1 + this.pad, this.z0, this.h); j++) for (let i = c(x0 - this.pad, this.x0, this.w); i <= c(x1 + this.pad, this.x0, this.w); i++) (this.lists[j * this.w + i] ??= []).push(id);
  }
  addPoly(id, q) { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); } this.add(id, x0, z0, x1, z1); }
  near(x, z) { const c = this.cell(x, z); return c < 0 ? NONE : this.lists[c] ?? NONE; }
  /** Every id near the box, once. */
  box(x0, z0, x1, z1) {
    const out = [], c = (v, o, n) => Math.max(0, Math.min(n - 1, Math.floor((v - o) / CELL)));
    const i0 = c(x0, this.x0, this.w), i1 = c(x1, this.x0, this.w), j0 = c(z0, this.z0, this.h), j1 = c(z1, this.z0, this.h);
    if (i0 === i1 && j0 === j1) return this.lists[j0 * this.w + i0] ?? NONE;
    const t = ++this.tick, seen = this.seen;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) for (const id of this.lists[j * this.w + i] ?? NONE) if (seen[id] !== t) { seen[id] = t; out.push(id); }
    return out;
  }
}
const NONE = [];
const EDGE = 150, OUTER = 130; // m that a street runs on past the edge of the map, so that none ends in sight in a round blob

// --------------------------------------------------------------------------------------------------

export function createSurface({ ground, layout = null, net = null, collision = null, posts = null, saved = null }) {
  const bounds = ground.bounds, roads = ground.roads ?? [];
  // `saved`: what save() gave at build time (savedSurface below). Only the questions are left to answer.
  const pieces = saved?.lists.pieces ?? []; // { q, open, rank, road, s0, s1, kind }
  const grid = Grid.from(saved?.grid) ?? new Grid(bounds, 0.1);
  const facets = saved?.lists.facets ?? [], facetGrid = Grid.from(saved?.facetGrid) ?? new Grid(bounds, 0.05);
  const kerbs = saved?.lists.kerbs ?? [], segs = saved?.lists.segs ?? [], kerbGrid = Grid.from(saved?.kerbGrid) ?? new Grid(bounds, KERB_CAP);
  let topPiece = null, hitFacet = null;
  const nk = {};
  const answers = (lists) => ({
    ROAD_Y, surfaceY, kerbDist, slopeAt, nearestKerb, offRoad, cast,
    isRoad: (x, z) => openAt(x, z), pieceAt: (x, z) => { openAt(x, z); return topPiece; },
    piecesAt: (x, z) => grid.near(x, z).map((id) => pieces[id]).filter((p) => inConvex(p.q, x, z)),
    roads, ...lists,
    save: () => ({ lists, grid: { ...grid }, facetGrid: { ...facetGrid }, kerbGrid: { ...kerbGrid } }),
  });
  if (saved) return answers(saved.lists);
  const addPiece = (p) => { box(p); p.id = pieces.length; pieces.push(p); grid.addPoly(p.id, p.q); return p; };

  // ---- 1. what opens and what closes ------------------------------------------------------------
  // rank: layer * 10 + 0 ways at sidewalk level on a bridge, and the bridge's own sidewalks;
  //                   + 5 carriageways; + 8 raised paths; 900 the railway; 990 cuts through it
  //                   (what passes over a street of a lower layer does not close it: the map is flat, and a
  //                   strip of sidewalk across the lanes looks worse than two streets that cross)
  const ways = roads.map((r) => ({ pts: r.pts, ends: [true, true] })), streetEnds = [];
  shapeEnds(roads, bounds, ways, streetEnds);
  roads.forEach((r, i) => {
    if (!isLowered(r)) return;
    const L = r.l ?? 0, h = r.w / 2, w = ways[i];
    ribbonPieces(w.pts, h, h, (q, s0, s1, disc) => addPiece({ q, open: true, rank: L * 10 + 5, road: i, s0, s1, kind: disc ? 'disc' : 'road' }), w.ends);
  });
  // raised paths beside or over a street; not where the path is really one of its crossings
  const onCrossing = (x, z) => {
    for (const c of net?.crossings ?? NONE) {
      if (!c.walk || c.rail) continue;
      const ex = c.b[0] - c.a[0], ez = c.b[1] - c.a[1], t = ((x - c.a[0]) * ex + (z - c.a[1]) * ez) / (ex * ex + ez * ez || 1);
      if (t > -0.05 && t < 1.05 && hyp(c.a[0] + ex * t - x, c.a[1] + ez * t - z) < 0.8) return true;
    }
    return false;
  };
  for (const p of ground.paths ?? []) {
    const L = p.l ?? 0;
    if (L <= 0 || p.k === 'x' || p.deck) continue;
    ribbonPieces(p.pts, p.w / 2, p.w / 2, (q, s0, s1) => {
      let cx = 0, cz = 0; for (let i = 0; i < q.length; i += 2) { cx += q[i]; cz += q[i + 1]; }
      if (onCrossing(cx / (q.length / 2), cz / (q.length / 2))) return;
      const n = Math.max(1, Math.ceil((s1 - s0) / 2)); // in short pieces: only what lies over no lower street
      if (q.length !== 8) { addPiece({ q, open: false, rank: L * 10 + 8, road: -1, s0, s1, kind: 'path' }); return; }
      const near = Math.abs(hyp(q[2] - q[0], q[3] - q[1]) - (s1 - s0)) < Math.abs(hyp(q[4] - q[2], q[5] - q[3]) - (s1 - s0));
      const [a, b, c, d] = near ? [0, 2, 4, 6] : [2, 4, 6, 0], mix = (i, j, t) => [q[i] + (q[j] - q[i]) * t, q[i + 1] + (q[j + 1] - q[i + 1]) * t];
      let from = -1;
      for (let k = 0; k <= n; k++) {
        const t = (k + 0.5) / n, p = k < n ? mix(a, b, t) : null, o = k < n ? mix(d, c, t) : null;
        let over = k === n;
        if (!over) for (const u of [0.1, 0.5, 0.9]) if (openAt(p[0] + (o[0] - p[0]) * u, p[1] + (o[1] - p[1]) * u) && topPiece.rank < L * 10) over = true;
        if (!over && from < 0) from = k;
        if (over && from >= 0) { addPiece({ q: [...mix(a, b, from / n), ...mix(a, b, k / n), ...mix(d, c, k / n), ...mix(d, c, from / n)], open: false, rank: L * 10 + 8, road: -1, s0, s1, kind: 'path' }); from = -1; }
      }
    }, [false, false]);
  }

  const addFacet = (f) => {
    const k = convexity(f.poly); if (!k) return null;
    if (k < 0) f.poly = reversed(f.poly);
    f.id = facets.length; facets.push(f); facetGrid.addPoly(f.id, f.poly); return f;
  };
  /** The plane through three points [x, z, y]. */
  const plane = (p, q, r) => {
    const ux = q[0] - p[0], uz = q[1] - p[1], uy = q[2] - p[2], vx = r[0] - p[0], vz = r[1] - p[1], vy = r[2] - p[2];
    const d = ux * vz - uz * vx, a = (uy * vz - uz * vy) / d, b = (ux * vy - uy * vx) / d;
    return { a, b, c: p[2] - a * p[0] - b * p[1] };
  };
  const facet3 = (kind, p, q, r, over = false, more = null) => addFacet({ poly: [p[0], p[1], q[0], q[1], r[0], r[1]], ...plane(p, q, r), kind, over, ...more });

  // the railway: its two kerbs, the platforms, the paved crossings
  if (layout) {
    const R = RESERVATION, D = layout.D, end = layout.length, q = {};
    const at = (s, lat) => { layout.at(s, q); const h = q.h || 1; return [q.x + (q.ox / h) * lat, q.z + (q.oz / h) * lat]; };
    const H = (s) => layout.at(s, q).h;
    const runs = (s0, s1) => { const n = Math.max(1, Math.ceil((s1 - s0) / 4)), o = []; for (let k = 0; k <= n; k++) o.push(s0 + ((s1 - s0) * k) / n); return o; };
    const band = (s0, s1, f, rank, open, kind) => {
      const ss = runs(s0, s1);
      for (let k = 0; k + 1 < ss.length; k++) {
        const [a0, a1] = f(ss[k]), [b0, b1] = f(ss[k + 1]);
        const p = [...at(ss[k], a0), ...at(ss[k + 1], b0), ...at(ss[k + 1], b1), ...at(ss[k], a1)], c = convexity(p);
        if (c) addPiece({ q: c > 0 ? p : reversed(p), open, rank, road: -1, s0: ss[k], s1: ss[k + 1], kind });
      }
    };
    const sTop = D.cutLength, gaps = layout.gaps.filter((g) => g.s1 > sTop && g.s0 < end);
    // the open cut and its parapets
    band(-0.4, sTop, (s) => [-(H(s) + D.cutWall + 0.5), H(s) + D.cutWall + 0.5], 900, false, 'rail');
    const stopAt = (s) => layout.stops.find((st) => s > st.s0 - 0.01 && s < st.s1 + 0.01) ?? null;
    const cuts = [...gaps.flatMap((g) => [g.s0, g.s1]), ...layout.stops.flatMap((st) => [st.s0, ...st.up, st.s1]), layout.fenceEnd].filter((s) => s > sTop && s < end);
    const marks = [sTop, ...cuts, end].sort((a, b) => a - b);
    for (let k = 0; k + 1 < marks.length; k++) {
      const s0 = marks[k], s1 = marks[k + 1], sm = (s0 + s1) / 2, inner = layout.bedEdge(sm);
      if (s1 - s0 < 0.02 || gaps.some((g) => sm > g.s0 && sm < g.s1)) continue;
      const st = stopAt(sm);
      band(s0, s1, (s) => [-(H(s) + inner), H(s) + inner], 901, true, 'bed');
      for (const side of [1, -1]) {
        const wall = st ? D.platformEdge + st.width : 0;
        const sunk = st && !st.low && inner > D.platformEdge + 0.01; // the foot of a ramp, below the sidewalk
        const back = sunk ? wall + 0.06 : st?.low ? wall + (st.back[side] === 'jersey' ? D.jerseyBase + 0.1 : 0.3) : st ? wall + (st.back[side] ? 0.06 : 0.02) : sm > layout.fenceEnd ? R.outerJersey : R.outer;
        band(s0, s1, (s) => side > 0 ? [H(s) + inner, H(s) + back] : [-(H(s) + back), -(H(s) + inner)], 902, false, st && !st.low && !sunk ? 'platform' : 'railkerb');
      }
    }
    // the crossings: the whole width of the reservation is cut through at the street's level, the
    // paving rises the last metre to the rail heads
    for (const g of gaps) {
      const out = R.outer + 0.15;
      band(g.s0, g.s1, (s) => [-(H(s) + out), H(s) + out], 903, true, 'xing');
      // a strip of sidewalk left between the reservation and the carriageway is cut through too, at
      // the street's level (a walker does not climb it to come down again)
      for (const side of [1, -1]) {
        // the two metres between the crossing and the foot of a platform's ramp
        for (const st of layout.stops) for (const [a, b] of [[st.s1, g.s0], [g.s1, st.s0]]) {
          if (b - a < 0.05 || b - a > 3.2) continue;
          band(a, b, (s) => side > 0 ? [H(s) + D.platformEdge, H(s) + D.platformEdge + st.width] : [-(H(s) + D.platformEdge + st.width), -(H(s) + D.platformEdge)], 904, true, 'foot');
        }
        const reach = [];
        for (const s of [g.s0 + 0.3, (g.s0 + g.s1) / 2, g.s1 - 0.3]) for (let d = out; d < out + RESERVATION_CUT; d += 0.2) { const [x, z] = at(s, side * (H(s) + d)); if (openAt(x, z) && topPiece.kind !== 'xing') { reach.push(d); break; } }
        if (reach.length < 2) continue;
        const far = Math.max(...reach) + 0.3;
        if (far > out + 0.3) band(g.s0, g.s1, (s) => side > 0 ? [H(s) + out - 0.05, H(s) + far] : [-(H(s) + far), -(H(s) + out - 0.05)], 880, true, 'xing');
      }
      // before and behind it the bed rises to the paving: the header, and the ballast banked up against it
      for (const [s, e] of [[g.s0, -1], [g.s1, 1]]) {
        const { head, fall } = CROSSING_END, S = [s, s + e * head, s + e * (head + fall)], Y = [RAIL_PAVING_Y, RAIL_PAVING_Y, RAIL_BED_Y];
        if (S[2] < sTop || S[2] > end) continue;
        for (const k of [0, 1]) {
          const w = [S[k], S[k + 1]].map((t) => H(t) + layout.bedEdge(t)), a = [...at(S[k], -w[0]), Y[k]], b = [...at(S[k + 1], -w[1]), Y[k + 1]], c = [...at(S[k + 1], w[1]), Y[k + 1]], d = [...at(S[k], w[0]), Y[k]];
          facet3('rail', a, b, c, true); facet3('rail', a, c, d, true);
        }
      }
      const ss = runs(g.s0, g.s1), bh = D.ballastHalf;
      for (let k = 0; k + 1 < ss.length; k++) {
        for (const [l0, l1, y0, y1] of [[-1, 1, RAIL_PAVING_Y, RAIL_PAVING_Y], [1, 2, RAIL_PAVING_Y, ROAD_Y], [-2, -1, ROAD_Y, RAIL_PAVING_Y]]) {
          const lat = (s, l) => Math.sign(l) * (H(s) + (Math.abs(l) === 1 ? bh : out));
          const a = [...at(ss[k], lat(ss[k], l0)), y0], b = [...at(ss[k + 1], lat(ss[k + 1], l0)), y0], c = [...at(ss[k + 1], lat(ss[k + 1], l1)), y1], d = [...at(ss[k], lat(ss[k], l1)), y1];
          facet3('rail', a, b, c, true); facet3('rail', a, c, d, true);
        }
      }
    }
  }

  // ---- 2. open or closed at a point ---------------------------------------------------------------
  function openAt(x, z) {
    const list = grid.near(x, z);
    let best = -1, open = false; topPiece = null;
    for (let k = 0; k < list.length; k++) {
      const p = pieces[list[k]];
      if (p.rank > best && x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1 && inConvex(p.q, x, z)) { best = p.rank; open = p.open; topPiece = p; }
    }
    return open;
  }

  // ---- 3. the kerb: edges with road on one side and sidewalk on the other ---------------------------
  // segment: { ax, az, bx, bz } with the sidewalk on the left (nx, nz towards the sidewalk)
  let settled = 0; // pieces already there at the last call: only what touches a newer one is worked out again
  function boundary() {
    const ts = [], stale = new Set();
    for (let k = settled; k < pieces.length; k++) { const p = pieces[k]; for (const id of grid.box(p.x0 - 0.05, p.z0 - 0.05, p.x1 + 0.05, p.z1 + 0.05)) stale.add(id); }
    settled = pieces.length;
    for (const id of stale) {
      const p = pieces[id], q = p.q, n = q.length, segs = (p.segs = []);
      for (let i = 0; i < n; i += 2) {
        const j = (i + 2) % n, ax = q[i], az = q[i + 1], ex = q[j] - ax, ez = q[j + 1] - az, L = hyp(ex, ez);
        if (L < 1e-4) continue;
        // inside is to the right-hand normal of a positive polygon (x right, z down)
        const ix = -ez / L, iz = ex / L;
        ts.length = 0; ts.push(0, 1);
        const same = []; // edges of earlier pieces on this very line: the stretch is theirs
        for (const id of grid.box(Math.min(ax, q[j]) - 0.02, Math.min(az, q[j + 1]) - 0.02, Math.max(ax, q[j]) + 0.02, Math.max(az, q[j + 1]) + 0.02)) {
          if (id === p.id) continue;
          const P = pieces[id], o = P.q;
          if (P.x0 > Math.max(ax, q[j]) + 0.02 || P.x1 < Math.min(ax, q[j]) - 0.02 || P.z0 > Math.max(az, q[j + 1]) + 0.02 || P.z1 < Math.min(az, q[j + 1]) - 0.02) continue;
          for (let u = 0, m = o.length; u < m; u += 2) {
            const v = (u + 2) % m, fx = o[v] - o[u], fz = o[v + 1] - o[u + 1], den = ex * fz - ez * fx;
            if (Math.abs(den) < 0.01 * L * hyp(fx, fz) && Math.abs((o[u] - ax) * ix + (o[u + 1] - az) * iz) < 0.006 && Math.abs((o[v] - ax) * ix + (o[v + 1] - az) * iz) < 0.006) {
              const t0 = ((o[u] - ax) * ex + (o[u + 1] - az) * ez) / (L * L), t1 = ((o[v] - ax) * ex + (o[v + 1] - az) * ez) / (L * L);
              if (t0 > 0 && t0 < 1) ts.push(t0); if (t1 > 0 && t1 < 1) ts.push(t1);
              if (id < p.id) same.push(Math.min(t0, t1), Math.max(t0, t1));
              continue;
            }
            if (Math.abs(den) < 1e-9 * L) continue;
            const t = ((o[u] - ax) * fz - (o[u + 1] - az) * fx) / den, w = ((o[u] - ax) * ez - (o[u + 1] - az) * ex) / den;
            if (t > 0 && t < 1 && w >= -0.02 && w <= 1.02) ts.push(t);
          }
        }
        ts.sort((a, b) => a - b);
        let from = -1, to = 0, dir = 0;
        const flush = () => {
          if (from < 0 || (to - from) * L < 0.03) { from = -1; return; }
          let s = { ax: ax + ex * from, az: az + ez * from, bx: ax + ex * to, bz: az + ez * to, piece: p };
          // sidewalk on the left of a -> b: left of (dx, dz) is (dz, -dx)
          const inX = dir > 0 ? -ix : ix, inZ = dir > 0 ? -iz : iz; // towards the sidewalk
          if ((s.bz - s.az) * inX - (s.bx - s.ax) * inZ < 0) s = { ax: s.bx, az: s.bz, bx: s.ax, bz: s.az, piece: p };
          s.nx = inX; s.nz = inZ;
          from = -1;
          segs.push(s);
        };
        for (let k = 0; k + 1 < ts.length; k++) {
          if ((ts[k + 1] - ts[k]) * L < 1e-4) { if (from >= 0) to = ts[k + 1]; continue; }
          const t = (ts[k] + ts[k + 1]) / 2, mx = ax + ex * t, mz = az + ez * t;
          const inside = openAt(mx + ix * SAW, mz + iz * SAW), outside = openAt(mx - ix * SAW, mz - iz * SAW);
          let d = inside === outside ? 0 : inside ? 1 : -1; // 1: road inside the piece
          for (let g = 0; d && g < same.length; g += 2) if (t > same[g] && t < same[g + 1]) d = 0;
          if (d !== dir || !d) flush();
          if (d) { if (from < 0) from = ts[k]; to = ts[k + 1]; dir = d; }
          else dir = 0;
        }
        flush();
      }
    }
    const all = []; for (const p of pieces) if (p.segs) all.push(...p.segs);
    return all;
  }

  /** Join the segments end to start into lines: { pts, segs, closed }. */
  function chain(segs) {
    const TOL = 0.06, at = new Map(), k2 = (x, z) => `${Math.round(x / TOL)},${Math.round(z / TOL)}`;
    segs.forEach((s, i) => { const k = k2(s.ax, s.az); (at.get(k) ?? at.set(k, []).get(k)).push(i); });
    const next = new Int32Array(segs.length).fill(-1), prev = new Int32Array(segs.length).fill(-1);
    segs.forEach((s, i) => {
      let best = -1, bd = TOL;
      const cx = Math.round(s.bx / TOL), cz = Math.round(s.bz / TOL);
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) for (const j of at.get(`${cx + dx},${cz + dz}`) ?? NONE) {
        if (j === i || prev[j] >= 0) continue;
        const d = hyp(segs[j].ax - s.bx, segs[j].az - s.bz);
        if (d < bd) { bd = d; best = j; }
      }
      if (best >= 0) { next[i] = best; prev[best] = i; }
    });
    const lines = [], used = new Uint8Array(segs.length);
    const walk = (i0) => {
      const list = []; let i = i0;
      while (i >= 0 && !used[i]) { used[i] = 1; list.push(segs[i]); i = next[i]; }
      const closed = i === i0 && list.length > 2;
      const pts = [list[0].ax, list[0].az]; for (const s of list) pts.push(s.bx, s.bz);
      if (closed) { pts[pts.length - 2] = pts[0]; pts[pts.length - 1] = pts[1]; }
      lines.push({ pts, segs: list, closed });
    };
    for (let i = 0; i < segs.length; i++) if (prev[i] < 0) walk(i);
    for (let i = 0; i < segs.length; i++) if (!used[i]) walk(i);
    return lines;
  }

  // ---- 4. rounded street corners -------------------------------------------------------------------
  const blocked = (x, z, r) => {
    if (collision && !collision.isFree(x, z, r)) return true;
    if (posts) for (let i = 0; i < posts.length; i += 2) if (Math.abs(posts[i] - x) < r && Math.abs(posts[i + 1] - z) < r) return true;
    return false;
  };
  let corners = 0;
  /** Within 300 m of the railway, which runs down the campus: arcs get their full number of steps there. */
  const spine = []; if (layout) for (let q = {}, s = 0; s < layout.length; s += 60) { layout.at(s, q); spine.push(q.x, q.z); }
  const nearLine = (x, z) => { if (!spine.length || x > 600) return true; for (let i = 0; i < spine.length; i += 2) if (hyp(spine[i] - x, spine[i + 1] - z) < 300) return true; return false; };
  /** Steps of a kerb line that runs on straight behind them, where two pieces of a street join: a bump of sidewalk is cut
   *  away, a dent in it filled. */
  let smoothed = 0;
  function smoothKerbs(lines) {
    const { chord, bump, dent, least, turn } = NOTCH, cos = Math.cos(turn * Math.PI / 180), plain = (g) => g.piece.rank < 860 && g.piece.kind !== 'path';
    for (const l of lines) {
      const p = l.pts, n = l.segs.length, len = l.segs.map((g) => hyp(g.bx - g.ax, g.bz - g.az)), at = (i) => (l.closed ? (i + n) % n : i);
      /** the kerb's direction over `NOTCH.run` m before point i, or after it; null where it bends there */
      const leg = (i, dir) => {
        let d = 0, ux = 0, uz = 0;
        for (let k = 0; k < 12 && d < NOTCH.run; k++) {
          const g = at(dir < 0 ? i - 1 - k : i + k); if (g < 0 || g >= n || !plain(l.segs[g])) return null;
          const vx = (l.segs[g].bx - l.segs[g].ax) / len[g], vz = (l.segs[g].bz - l.segs[g].az) / len[g];
          if (d && (vx * ux + vz * uz) / hyp(ux, uz) < cos) return null;
          ux += vx * len[g]; uz += vz * len[g]; d += len[g];
        }
        const L = hyp(ux, uz); return d < NOTCH.run ? null : [ux / L, uz / L];
      };
      for (let i = 0; i < n; i++) {
        const A = leg(i, -1); if (!A) continue;
        const ax = p[2 * i], az = p[2 * i + 1]; let run = 0, hit = 0;
        for (let k = 1; k <= Math.min(14, n - 2) && run < chord * 1.6 && !hit; k++) {
          const g = at(i + k - 1); if (g >= n || !plain(l.segs[g])) break;
          run += len[g]; if (k < 2) continue;
          const e = at(i + k), bx = l.segs[g].bx, bz = l.segs[g].bz, L = hyp(bx - ax, bz - az); if (L < 0.3 || L > chord) continue;
          const ux = (bx - ax) / L, uz = (bz - az) / L; if (ux * A[0] + uz * A[1] < cos) continue;
          let lo = 0, hi = 0; for (let m = 1; m < k; m++) { const q = at(i + m), v = (p[2 * q] - ax) * uz - (p[2 * q + 1] - az) * ux; lo = Math.min(lo, v); hi = Math.max(hi, v); } // + to the sidewalk
          if (Math.max(hi, -lo) < least || hi > dent || -lo > bump) continue;
          const B = leg(e, 1); if (!B || ux * B[0] + uz * B[1] < cos) continue;
          if (lo < -least / 2 && [0.2, 0.5, 0.8].some((t) => blocked(ax + ux * L * t + uz * 0.5, az + uz * L * t - ux * 0.5, 0.45))) continue;
          for (let m = 0; m + 1 < k + 1; m++) { // the strip between the step and the straight line, piece by piece
            const q0 = at(i + m), q1 = at(i + m + 1), P = [p[2 * q0], p[2 * q0 + 1]], Q = m + 1 === k ? [bx, bz] : [p[2 * q1], p[2 * q1 + 1]];
            const foot = ([x, z]) => { const t = Math.max(0, Math.min(L, (x - ax) * ux + (z - az) * uz)); return [ax + ux * t, az + uz * t]; }, off = ([x, z]) => (x - ax) * uz - (z - az) * ux;
            const v = off(P) + off(Q); if (Math.abs(v) < 0.02) continue;
            const q = hull([...P, ...Q, ...foot(Q), ...foot(P)]); if (q.length < 6) continue;
            const c = convexity(q); if (c) addPiece({ q: c > 0 ? q : reversed(q), open: v < 0, rank: v < 0 ? 855 : 854, road: l.segs[i].piece.road, s0: 0, s1: 0, kind: 'sliver' });
          }
          smoothed++; hit = k;
        }
        if (hit) i += hit - 1;
      }
    }
  }
  function roundCorners(lines) {
    for (const l of lines) {
      const n = l.segs.length;
      for (let i = 0; i < (l.closed ? n : n - 1); i++) {
        const s = l.segs[i], t = l.segs[(i + 1) % n];
        const sl = hyp(s.bx - s.ax, s.bz - s.az), tl = hyp(t.bx - t.ax, t.bz - t.az);
        const ux = (s.bx - s.ax) / sl, uz = (s.bz - s.az) / sl, vx = (t.bx - t.ax) / tl, vz = (t.bz - t.az) / tl;
        // the sidewalk is on the left: a turn to the left is a corner of the sidewalk that points into the road
        const turn = Math.atan2(uz * vx - ux * vz, ux * vx + uz * vz);
        if (turn < CORNER.angle * Math.PI / 180) continue;
        if (s.piece.rank >= 900 || t.piece.rank >= 900 || !['road', 'disc', 'sliver', 'cut', 'xing'].includes(s.piece.kind) || !['road', 'disc', 'sliver', 'cut', 'xing'].includes(t.piece.kind)) continue;
        const legOf = (dirStep) => {
          // straight on (within 9 degrees) away from the corner, at most 10 m
          let len = dirStep < 0 ? sl : tl, k = dirStep < 0 ? i : (i + 1) % n;
          const wx = dirStep < 0 ? ux : vx, wz = dirStep < 0 ? uz : vz;
          for (let g = 0; g < 20 && len < 10; g++) {
            let m = k + dirStep; if (l.closed) m = (m + n) % n; if (m < 0 || m >= n) return len * 0.95;
            const o = l.segs[m], ol = hyp(o.bx - o.ax, o.bz - o.az), c = ((o.bx - o.ax) * wx + (o.bz - o.az) * wz) / ol;
            if (c < 0.988) return c < 0.9 ? len * 0.48 : len * 0.9;
            len += ol; k = m;
          }
          return len;
        };
        const tan = Math.tan(Math.min(turn, 2.6) / 2);
        const big = (p) => p.road >= 0 && /^(primary|secondary|tertiary|trunk)/.test(roads[p.road].k);
        let r = Math.min(big(s.piece) || big(t.piece) ? CORNER.radius : CORNER.minor, Math.min(legOf(-1), legOf(1), 8) / tan);
        const cx = s.bx, cz = s.bz;
        // keep walls and posts on the sidewalk: the deepest point of the cut is on the bisector
        const bx = -ux + vx, bz = -uz + vz, bl = hyp(bx, bz) || 1;
        for (; r >= CORNER.least; r *= 0.8) {
          const deep = r * (1 / Math.cos(Math.min(turn, 2.6) / 2) - 1), px = cx + (bx / bl) * deep, pz = cz + (bz / bl) * deep;
          if (!blocked(px + (bx / bl) * 0.6, pz + (bz / bl) * 0.6, 0.6) && !blocked(cx + (bx / bl) * deep * 0.5, cz + (bz / bl) * deep * 0.5, 0.5)) break;
        }
        if (r < CORNER.least) continue;
        const leg = r * tan, ax = cx - ux * leg, az = cz - uz * leg;
        // centre of the arc: from the tangent point, towards the sidewalk (left)
        const ox = ax + uz * r, oz = az - ux * r, steps = Math.max(2, Math.min(9, Math.ceil(turn * Math.sqrt(r) * (nearLine(cx, cz) ? 1.7 : 0.9))));
        let px = ax, pz = az; const a0 = Math.atan2(az - oz, ax - ox);
        /** Where the kerb bends a little on the way to the tangent point: the kerb itself up to there, or a strip of sidewalk stays out in the road. */
        const bent = (dir) => {
          const out = []; let left = leg, k = dir < 0 ? i : (i + 1) % n; if (left <= (dir < 0 ? sl : tl)) return null;
          for (let g = 0; g < 22 && k >= 0 && k < n; g++) {
            const o = l.segs[k], ol = hyp(o.bx - o.ax, o.bz - o.az), h = Math.min(1, left / ol), f = dir < 0 ? 1 - h : h;
            out.push(o.ax + (o.bx - o.ax) * f, o.az + (o.bz - o.az) * f); if (left <= ol) return out;
            left -= ol; k += dir; if (l.closed) k = (k + n) % n;
          }
          return null;
        }, before = bent(-1), after = bent(1);
        for (let k = 1; k <= steps; k++) {
          const a = a0 - (turn * k) / steps, qx = ox + Math.cos(a) * r, qz = oz + Math.sin(a) * r;
          let q = [cx, cz, px, pz, qx, qz]; if (k === 1 && before) q = hull([cx, cz, ...before, qx, qz]); else if (k === steps && after) q = hull([cx, cz, px, pz, ...after]);
          const c = convexity(q);
          if (c) addPiece({ q: c > 0 ? q : reversed(q), open: true, rank: Math.max(s.piece.rank, t.piece.rank), road: s.piece.road >= 0 ? s.piece.road : t.piece.road, s0: 0, s1: 0, kind: 'corner' });
          px = qx; pz = qz;
        }
        corners++;
      }
    }
  }
  // a wall that the map puts over the carriageway keeps a strip of sidewalk at its foot
  let walls = 0;
  for (const b of collision?.solids ?? NONE) {
    if (b.base > 0.5 || (b.kind !== 'footprint' && b.kind !== 'volume') || b.walkOnly) continue;
    for (const r of b.rings) for (let i = 0; i < r.length; i += 2) {
      const j = (i + 2) % r.length, ax = r[i], az = r[i + 1], ex = r[j] - ax, ez = r[j + 1] - az, L = hyp(ex, ez); if (L < 0.05) continue;
      const n = Math.max(1, Math.ceil(L / 2)), nx = (-ez / L) * WALL_FOOT, nz = (ex / L) * WALL_FOOT;
      for (let k = 0; k < n; k++) {
        const x0 = ax + (ex * k) / n, z0 = az + (ez * k) / n, x1 = ax + (ex * (k + 1)) / n, z1 = az + (ez * (k + 1)) / n, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2;
        if (!openAt(x0, z0) && !openAt(x1, z1) && !openAt(mx, mz)) continue;
        if (topPiece?.rank >= 880) continue;
        const q = [x0 - nx, z0 - nz, x1 - nx, z1 - nz, x1 + nx, z1 + nz, x0 + nx, z0 + nz], c = convexity(q);
        addPiece({ q: c > 0 ? q : reversed(q), open: false, rank: 860, road: -1, s0: 0, s1: 0, kind: 'wall' }); walls++;
      }
    }
  }
  // an island a crossing runs over: too narrow for a ramp up and one down, so it is cut through at the
  // street's level (Boston does the same, sheet R.9: at least 1.5 m wide)
  let cuts = 0, clipped = 0;
  for (const c of net?.crossings ?? NONE) {
    if (!c.walk || c.rail) continue;
    const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], L = hyp(dx, dz); if (L < 1) continue;
    const ux = dx / L, uz = dz / L, half = Math.min(1.2, Math.max(0.75, (c.width || 3) / 2 - 0.3));
    let from = NaN, was = false;
    for (let t = -3.4; t <= L + 3.4; t += 0.2) {
      const open = openAt(c.a[0] + ux * t, c.a[1] + uz * t), rail = !open && topPiece?.rank >= 880;
      if (!open && was) from = rail ? NaN : t;
      if (open && !was && t - from < ISLAND) {
        const P = (v, u) => [c.a[0] + ux * v - uz * u, c.a[1] + uz * v + ux * u];
        // over a corner of the island only: the whole corner goes, off along the crossing's inner side, or a notch stays in the kerb
        let v0 = from - 0.5, v1 = t + 0.4;
        const road = (u) => { for (let v = from - 0.2; v <= t + 0.1; v += 0.2) if (!openAt(...P(v, u))) return false; return true; }, edge = (u) => !openAt(...P(v0, u)) || !openAt(...P(v1, u));
        const side = road(-half - 0.15) ? half : road(half + 0.15) ? -half : 0;
        if (side && edge(side)) { let k = 0; while (k++ < 20 && !openAt(...P(v0, side))) v0 -= 0.2; k = 0; while (k++ < 20 && !openAt(...P(v1, side))) v1 += 0.2; clipped++; }
        const q = [...P(v0, -half), ...P(v1, -half), ...P(v1, half), ...P(v0, half)];
        addPiece({ q: convexity(q) > 0 ? q : reversed(q), open: true, rank: 870, road: -1, s0: 0, s1: 0, kind: 'cut' }); cuts++;
      }
      was = open;
    }
  }
  // slivers of sidewalk between two carriageways that nearly touch: nobody lays a kerb round those
  const THIN = 1.1;
  let slivers = 0;
  {
    const segs = boundary(), g = new Grid(bounds, 0.05);
    segs.forEach((s, i) => g.add(i, Math.min(s.ax, s.bx), Math.min(s.az, s.bz), Math.max(s.ax, s.bx), Math.max(s.az, s.bz)));
    const across = (x, z, s) => { // width of the sidewalk at (x, z), going away from the road
      let best = THIN + 1;
      for (const id of g.box(Math.min(x, x + s.nx * THIN), Math.min(z, z + s.nz * THIN), Math.max(x, x + s.nx * THIN), Math.max(z, z + s.nz * THIN))) {
        const o = segs[id]; if (o === s || o.nx * s.nx + o.nz * s.nz > -0.3 || o.piece.rank >= 880) continue;
        const fx = o.bx - o.ax, fz = o.bz - o.az, den = s.nx * fz - s.nz * fx; if (Math.abs(den) < 1e-9) continue;
        const t = ((o.ax - x) * fz - (o.az - z) * fx) / den, w = ((o.ax - x) * s.nz - (o.az - z) * s.nx) / den;
        if (t > -0.001 && w > -0.02 && w < 1.02 && t < best) best = Math.max(0, t);
      }
      return best;
    };
    for (const s of segs) {
      if (s.piece.rank >= 880 || s.piece.kind === 'path') continue;
      const ex = s.bx - s.ax, ez = s.bz - s.az, L = hyp(ex, ez), n = Math.max(1, Math.ceil(L / 1.5));
      let t0 = across(s.ax + ex * 0.001, s.az + ez * 0.001, s);
      for (let k = 0; k < n; k++) {
        const b = (k + 1) / n, t1 = across(s.ax + ex * (b - 0.001), s.az + ez * (b - 0.001), s);
        if (t0 <= THIN && t1 <= THIN) {
          const ax = s.ax + ex * (k / n), az = s.az + ez * (k / n), bx = s.ax + ex * b, bz = s.az + ez * b, G = 0.03;
          let q = [ax - s.nx * G, az - s.nz * G, bx - s.nx * G, bz - s.nz * G, bx + s.nx * (t1 + G), bz + s.nz * (t1 + G), ax + s.nx * (t0 + G), az + s.nz * (t0 + G)];
          const c = convexity(q); if (c) { addPiece({ q: c > 0 ? q : reversed(q), open: true, rank: s.piece.rank, road: s.piece.road, s0: 0, s1: 0, kind: 'sliver' }); slivers++; }
        }
        t0 = t1;
      }
    }
  }
  smoothKerbs(chain(boundary()));
  roundCorners(chain(boundary()));
  // hairs of sidewalk left between a rounded corner and the edge of a street that bends there (a few centimetres)
  {
    const HAIR = 0.05;
    for (const b of boundary()) {
      const L = hyp(b.bx - b.ax, b.bz - b.az); if (L < 0.2 || b.piece.rank >= 860) continue;
      let thin = true;
      for (const t of [0.15, 0.5, 0.85]) if (!openAt(b.ax + (b.bx - b.ax) * t + b.nx * HAIR, b.az + (b.bz - b.az) * t + b.nz * HAIR) || topPiece.rank >= 860) thin = false;
      if (!thin) continue;
      const u = [-0.02, HAIR + 0.02], q = [b.ax + b.nx * u[0], b.az + b.nz * u[0], b.bx + b.nx * u[0], b.bz + b.nz * u[0], b.bx + b.nx * u[1], b.bz + b.nz * u[1], b.ax + b.nx * u[1], b.az + b.nz * u[1]], c = convexity(q);
      if (c) { addPiece({ q: c > 0 ? q : reversed(q), open: true, rank: b.piece.rank, road: b.piece.road, s0: 0, s1: 0, kind: 'sliver' }); slivers++; }
    }
  }
  let lines = chain(boundary());
  // crumbs: closed rings of sidewalk (or of road) too small to be anything, where ribbons nearly meet
  let crumbs = 0;
  for (const l of lines) {
    if (!l.closed) continue;
    let a = 0; const p = l.pts;
    for (let i = 0; i + 3 < p.length; i += 2) a += p[i] * p[i + 3] - p[i + 2] * p[i + 1];
    if (Math.abs(a) / 2 > 2.5) continue;
    const island = a < 0; // the sidewalk on the left: a ring that runs anticlockwise on the map is an island in the road
    let q = p.slice(0, -2); const c = convexity(q);
    if (!c) q = hull(q); else if (c < 0) q = reversed(q);
    if (q.length >= 6) { addPiece({ q, open: island, rank: 890, road: l.segs[0].piece.road, s0: 0, s1: 0, kind: 'crumb' }); crumbs++; }
  }
  if (crumbs) lines = chain(boundary());

  /** Traffic islands: closed kerb lines round at most 250 m2 of sidewalk, as rings. */
  const islands = lines.filter((l) => { if (!l.closed) return false; let a = 0; const p = l.pts; for (let i = 0; i + 3 < p.length; i += 2) a += p[i] * p[i + 3] - p[i + 2] * p[i + 1]; return a < 0 && a > -500; }).map((l) => l.pts.slice(0, -2));

  // ---- 5. the kerb lines as everybody else needs them -------------------------------------------------
  const mainRoad = new Uint8Array(roads.length);
  if (net) for (const l of net.lanes) { // Commonwealth Avenue: the ways its lanes run on
    if (!l.main || l.kind !== 'lane') continue;
    const o = { x: 0, z: 0, heading: 0 };
    for (let s = 2; s < l.length; s += 8) { net.sampleLane(l, s, o); openAt(o.x, o.z); if (topPiece?.road >= 0 && roads[topPiece.road].k === l.cls) mainRoad[topPiece.road] = 1; }
  }
  const along = (p, x, z, out) => { // distance along the street of piece p, and the side
    const r = roads[p.road].pts; let best = Infinity, s = 0;
    for (let i = 0; i + 3 < r.length; i += 2) {
      const ex = r[i + 2] - r[i], ez = r[i + 3] - r[i + 1], L2 = ex * ex + ez * ez, L = Math.sqrt(L2);
      const t = L2 > 0 ? Math.max(0, Math.min(1, ((x - r[i]) * ex + (z - r[i + 1]) * ez) / L2)) : 0;
      const d = hyp(r[i] + ex * t - x, r[i + 1] + ez * t - z);
      if (d < best) { best = d; out.s = s + t * L; out.side = (x - r[i]) * ez - (z - r[i + 1]) * ex >= 0 ? 1 : -1; }
      s += L;
    }
    return out;
  };
  for (const l of lines) {
    const kindOf = (p) => p.kind === 'corner' ? 'corner' : p.rank >= 900 ? 'reservation' : p.kind === 'path' || p.kind === 'wall' ? 'path' : 'street';
    const tmp = { s: 0, side: 1 };
    let cur = null;
    const total = l.segs.length;
    for (let i = 0; i < total; i++) {
      const g = l.segs[i], kind = kindOf(g.piece), road = g.piece.road;
      if (road >= 0) along(g.piece, (g.ax + g.bx) / 2, (g.az + g.bz) / 2, tmp); else tmp.side = 1;
      if (!cur || cur.kind !== kind || cur.road !== road || cur.side !== tmp.side) {
        cur = { id: kerbs.length, pts: [g.ax, g.az], cum: [0], length: 0, closed: false, cls: road >= 0 ? roads[road].k : null, road, layer: road >= 0 ? roads[road].l ?? 0 : 0, main: road >= 0 && !!mainRoad[road], side: tmp.side, s: [], kind, gaps: [], from: kerbs.length - 1, segs: [] };
        if (road >= 0) cur.s.push(along(g.piece, g.ax, g.az, tmp).s); else cur.s.push(g.piece.s0);
        kerbs.push(cur);
      }
      const len = hyp(g.bx - g.ax, g.bz - g.az);
      const id = segs.length;
      segs.push({ ax: g.ax, az: g.az, bx: g.bx, bz: g.bz, nx: g.nx, nz: g.nz, L: len, kerb: cur.id, c0: cur.length, prev: i > 0 ? id - 1 : l.closed ? id + total - 1 : -1, next: i < total - 1 ? id + 1 : l.closed ? id - total + 1 : -1, piece: g.piece.id, cut: null });
      cur.segs.push(id);
      kerbGrid.add(id, Math.min(g.ax, g.bx), Math.min(g.az, g.bz), Math.max(g.ax, g.bx), Math.max(g.az, g.bz));
      cur.length += len; cur.pts.push(g.bx, g.bz); cur.cum.push(cur.length);
      if (road >= 0) cur.s.push(along(g.piece, g.bx, g.bz, tmp).s); else cur.s.push(g.piece.s1);
    }
    if (l.closed && kerbs.length && cur && cur.segs.length === total) cur.closed = true;
  }

  /** The nearest kerb point within max metres. */
  function nearestKerb(x, z, max = KERB_CAP, out = {}) {
    const list = max <= KERB_CAP ? kerbGrid.near(x, z) : kerbGrid.box(x - max, z - max, x + max, z + max);
    let best = max, hit = -1, bx = 0, bz = 0;
    for (const id of list) {
      const s = segs[id], ex = s.bx - s.ax, ez = s.bz - s.az;
      let t = ((x - s.ax) * ex + (z - s.az) * ez) / (s.L * s.L); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = s.ax + ex * t, pz = s.az + ez * t, d = hyp(px - x, pz - z);
      if (d < best) { best = d; hit = id; bx = px; bz = pz; }
    }
    if (hit < 0) return null;
    const s = segs[hit];
    out.x = bx; out.z = bz; out.nx = s.nx; out.nz = s.nz; out.d = best; out.kerb = s.kerb; out.seg = hit;
    return out;
  }
  function kerbDist(x, z) {
    const list = kerbGrid.near(x, z);
    let best = KERB_CAP * KERB_CAP;
    for (let k = 0; k < list.length; k++) {
      const s = segs[list[k]], ex = s.bx - s.ax, ez = s.bz - s.az;
      let t = ((x - s.ax) * ex + (z - s.az) * ez) / (s.L * s.L); t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = s.ax + ex * t - x, pz = s.az + ez * t - z, d = px * px + pz * pz;
      if (d < best) best = d;
    }
    best = Math.sqrt(best);
    return openAt(x, z) ? -best : best;
  }

  /** The kerb crossed going from (x, z) along (dx, dz) (unit) within `max` m: { t, x, z, nx, nz, seg, up } (up: road -> sidewalk). */
  function cast(x, z, dx, dz, max, upOnly = false) {
    let best = null;
    for (const id of kerbGrid.box(Math.min(x, x + dx * max), Math.min(z, z + dz * max), Math.max(x, x + dx * max), Math.max(z, z + dz * max))) {
      const s = segs[id], fx = s.bx - s.ax, fz = s.bz - s.az, den = dx * fz - dz * fx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((s.ax - x) * fz - (s.az - z) * fx) / den, w = ((s.ax - x) * dz - (s.az - z) * dx) / den;
      if (t < 0 || t > max || w < -0.01 || w > 1.01 || (best && t >= best.t)) continue;
      const up = s.nx * dx + s.nz * dz > 0;
      if (upOnly && !up) continue;
      best = { t, x: x + dx * t, z: z + dz * t, nx: s.nx, nz: s.nz, seg: id, up };
    }
    return best;
  }

  // ---- 6. kerb ramps, driveway aprons, tables ----------------------------------------------------------
  const ramps = [], aprons = [], tables = [], skirts = [];
  let shared = 0;
  const refused = []; // crossing ends that stay without a ramp, each with its reason
  const WHY = { narrow: 'under 0.9 m of sidewalk behind the kerb', blocked: 'a wall or a post behind the kerb, or the kerb ends there', close: 'another ramp lies across it' };
  const noRamp = { island: 0, narrow: 0, blocked: 0, close: 0 };
  /** Leave the kerb face out of a mouth: every kerb segment within |u| < half of (x, z), facing the same way. */
  function openMouth(x, z, nx, nz, u0, u1, reach) {
    const tx = -nz, tz = nx; // u to the right of n on the map (x right, z down)
    for (const id of kerbGrid.box(x - u1 - reach, z - u1 - reach, x + u1 + reach, z + u1 + reach)) {
      const s = segs[id];
      if (s.nx * nx + s.nz * nz < 0.2) continue;
      const au = (s.ax - x) * tx + (s.az - z) * tz, av = (s.ax - x) * nx + (s.az - z) * nz;
      const bu = (s.bx - x) * tx + (s.bz - z) * tz, bv = (s.bx - x) * nx + (s.bz - z) * nz;
      if (Math.min(av, bv) > reach || Math.max(av, bv) < -reach || Math.abs(bu - au) < 1e-6) continue;
      let t0 = (u0 - au) / (bu - au), t1 = (u1 - au) / (bu - au); if (t0 > t1) [t0, t1] = [t1, t0];
      t0 = Math.max(0, t0); t1 = Math.min(1, t1);
      if (t1 - t0 < 1e-4) continue;
      (s.cut ??= []).push([t0, t1]);
      kerbs[s.kerb].gaps.push([s.c0 + t0 * s.L, s.c0 + t1 * s.L]);
    }
  }
  /** Where the kerb is, `u` along the kerb from (x, z): metres towards the sidewalk; null if it is not near. */
  const kerbAt = (x, z, nx, nz, u, reach) => { const h = cast(x - nz * u - nx * reach, z + nx * u - nz * reach, nx, nz, reach * 2, true); return h ? h.t - reach : null; };
  /** A flush sloping mouth in the kerb: the middle, then a flare on either side. */
  function mouth(kind, x, z, nx, nz, half, flareL, flareR, depth, lip, extra) {
    const y0 = ROAD_Y + lip, P = (u, v, y) => [x - nz * u + nx * v, z + nx * u + nz * v, y];
    const vL = kerbAt(x, z, nx, nz, -half - flareL, 1.4), vR = kerbAt(x, z, nx, nz, half + flareR, 1.4);
    if (vL === null || vR === null || Math.abs(vL) > 1.3 || Math.abs(vR) > 1.3) return null;
    const a = P(-half, 0, y0), b = P(half, 0, y0), c = P(half, depth, 0), d = P(-half, depth, 0), tl = P(-half - flareL, vL, 0), tr = P(half + flareR, vR, 0);
    const o = { x, z, nx, nz, half, flareL, flareR, flare: Math.max(flareL, flareR), depth, lip, kind, a, b, c, d, tl, tr, ...extra };
    const m = { of: o };
    addFacet({ poly: [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]], ...plane(a, b, c), kind, over: false, part: 'middle', ...m });
    facet3(kind, a, d, tl, false, { part: 'flare', ...m }); facet3(kind, b, tr, c, false, { part: 'flare', ...m });
    // in front of the slope the road runs up to it, also where the kerb bulges past the straight front
    {
      let q = [...P(-half - flareL * 0.8, vL * 0.8, 0).slice(0, 2), ...P(-half, -0.5, 0).slice(0, 2), ...P(half, -0.5, 0).slice(0, 2), ...P(half + flareR * 0.8, vR * 0.8, 0).slice(0, 2)];
      const k = convexity(q); if (k < 0) q = reversed(q);
      if (k) skirts.push({ q, open: true, rank: 990, road: -1, s0: 0, s1: 0, kind: 'skirt' });
    }
    openMouth(x, z, nx, nz, -half - flareL, half + flareR, 1.4);
    return o;
  }
  /** Free depth behind the kerb at (x, z) towards (nx, nz), at most `max`. */
  function roomBehind(x, z, nx, nz, half, max, radius = 0.12) {
    for (let v = 0.25; v <= max; v += 0.25) for (const u of [-half, 0, half]) {
      const px = x - nz * u + nx * v, pz = z + nx * u + nz * v;
      if (openAt(px, pz)) return { room: v - 0.25, road: true };
      if (blocked(px, pz, radius)) return { room: v - 0.25, road: false };
    }
    return { room: max, road: false };
  }

  // raised crossings: level with the sidewalk from kerb to kerb, a slope up and down along the street
  for (const T of TABLES) {
    openAt(T.x, T.z);
    if (!topPiece || topPiece.road < 0) continue;
    const r = roads[topPiece.road].pts, o = { d: Infinity };
    for (let i = 0; i + 3 < r.length; i += 2) {
      const ex = r[i + 2] - r[i], ez = r[i + 3] - r[i + 1], L = hyp(ex, ez) || 1, t = Math.max(0, Math.min(1, ((T.x - r[i]) * ex + (T.z - r[i + 1]) * ez) / (L * L)));
      const x = r[i] + ex * t, z = r[i + 1] + ez * t, d = hyp(x - T.x, z - T.z);
      if (d < o.d) Object.assign(o, { d, x, z, ux: ex / L, uz: ez / L });
    }
    const w = roads[topPiece.road].w / 2 + 0.05, run = -ROAD_Y / TABLE_SLOPE;
    const P = (a, l, y) => [o.x + o.ux * a - o.uz * l, o.z + o.uz * a + o.ux * l, y];
    const strip = (a0, a1, y0, y1, part) => { const a = P(a0, -w, y0), b = P(a1, -w, y1), c = P(a1, w, y1), d = P(a0, w, y0); addFacet({ poly: [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]], ...plane(a, b, c), kind: 'table', over: true, part }); };
    strip(-T.half, T.half, 0, 0, 'top'); strip(-T.half - run, -T.half, ROAD_Y, 0, 'slope'); strip(T.half, T.half + run, 0, ROAD_Y, 'slope');
    tables.push({ x: o.x, z: o.z, ux: o.ux, uz: o.uz, half: T.half, slope: run, width: w * 2 });
  }
  if (net) {
    const want = [];
    // where a crosswalk meets a kerb: the bake's list (roadnet.ramps); the point is put on this very kerb
    for (const r of net.ramps ?? NONE) {
      const h = cast(r.x - r.nx, r.z - r.nz, r.nx, r.nz, 2, true);
      if (!h) { noRamp.island++; continue; }
      want.push({ c: { id: -1, crosswalk: r.crosswalk, width: r.width, signal: net.crosswalks?.[r.crosswalk]?.signal ?? -1 }, h, wx: r.ux, wz: r.uz });
    }
    // and the crossings that are no crosswalk (unpainted ones), wherever that list has no ramp
    for (const c of net.crossings) {
      if (!c.walk || c.rail) continue;
      const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], L = hyp(dx, dz);
      if (L < 1) continue;
      const ux = dx / L, uz = dz / L;
      for (const [px, pz, wx, wz] of [[c.a[0], c.a[1], -ux, -uz], [c.b[0], c.b[1], ux, uz]]) {
        // outwards from 2.5 m inside the crossing to 3.5 m past its end: the last step up on to the sidewalk
        // (or from the first place on the road near there: the end may lie well behind the kerb of a wide street)
        const back = [2.5, 2, 1.5, 3, 3.5, 4].map((v) => Math.min(v, L * 0.45)).find((v) => openAt(px - wx * v, pz - wz * v)); if (!back) continue; // a driveway, a path: nothing to climb
        const ox = px - wx * back, oz = pz - wz * back;
        const h = cast(ox, oz, wx, wz, back + 3.5, true);
        if (!h) { noRamp.island++; refused.push({ crossing: c.id, crosswalk: -1, x: ox, z: oz, why: 'no kerb to climb within reach of its end' }); continue; }
        if (want.some((w) => hyp(w.h.x - h.x, w.h.z - h.z) < 1.5 && w.h.nx * h.nx + w.h.nz * h.nz > 0.5)) continue;
        want.push({ c: { id: c.id, crosswalk: undefined, width: c.width, signal: c.signal }, h, wx, wz });
      }
    }
    // nearest first to the crossing's own line; two ramps that would overlap share one
    for (const { c, h, wx, wz } of want) {
      const square = h.nx * wx + h.nz * wz;
      if (square < 0.3) { refused.push({ crossing: c.id, crosswalk: c.crosswalk ?? -1, x: h.x, z: h.z, why: 'the walk runs along the kerb' }); continue; }
      if (ramps.some((r) => (r.crossing === c.id && r.crosswalk === c.crosswalk) && r.wx * wx + r.wz * wz > 0.5 && hyp(r.x - h.x, r.z - h.z) < 3)) continue;
      const half = Math.min(RAMP.half, Math.max(RAMP.narrow, (c.width || 3) / 2 - 0.2));
      if (ramps.some((r) => hyp(r.x - h.x, r.z - h.z) < r.half + 0.6 && r.nx * h.nx + r.nz * h.nz > 0.5)) { shared++; continue; } // that ramp serves this walk too
      if (tables.some((T) => Math.abs((h.x - T.x) * T.ux + (h.z - T.z) * T.uz) < T.half + T.slope && hyp(T.x - h.x, T.z - h.z) < T.width)) { refused.push({ crossing: c.id, crosswalk: c.crosswalk ?? -1, x: h.x, z: h.z, why: 'it lies on the raised table' }); continue; } // level already
      let made = false, why = 'blocked';
      // straight ahead first; where another ramp, a post or a wall is in the way narrower, then a step along the kerb
      for (const [u0, width, least, along] of RAMP_TRIES) {
        const hw = Math.min(half, width);
        const nx = along ? wx : h.nx, nz = along ? wz : h.nz;
        let x = h.x, z = h.z;
        if (u0) { const v = kerbAt(h.x, h.z, nx, nz, u0, 1.4); if (v === null || Math.abs(u0) > (c.width || 3) / 2) continue; x += -nz * u0 + nx * v; z += nx * u0 + nz * v; }
        const r = roomBehind(x, z, nx, nz, hw, RAMP.depth + 0.2);
        if (r.room < RAMP.least) { why = r.road ? 'narrow' : 'blocked'; continue; }
        const depth = Math.min(RAMP.depth, r.road ? r.room * 0.45 + 0.3 : r.room);
        // flares: as wide as the free kerb allows (another ramp, the end of the kerb, a post)
        const flare = (sg) => {
          let f = RAMP.flare;
          for (const o of ramps) { const u = (o.x - x) * -nz + (o.z - z) * nx, v = (o.x - x) * nx + (o.z - z) * nz; if (Math.abs(v) < 2.2 && u * sg > 0 && u * sg < hw + o.half + f + o.flare) f = Math.max(least, u * sg - hw - o.half - o.flare - 0.05); }
          for (; f > least; f -= 0.2) {
            const v = kerbAt(x, z, nx, nz, sg * (hw + f), 1.4), u = sg * (hw + f * 0.6);
            if (v !== null && Math.abs(v) < 1 && !blocked(x - nz * u + nx * 0.4, z + nx * u + nz * 0.4, 0.12)) break;
          }
          return Math.max(least, f);
        };
        // two ramps round one corner may share a flare, never a slope
        const fl = flare(-1), fr = flare(1);
        let crosses = false;
        for (let v = 0.1; v < depth && !crosses; v += 0.3) for (const u of [-hw - fl * (1 - v / depth) * 0.8, -hw, 0, hw, hw + fr * (1 - v / depth) * 0.8]) {
          const px = x - nz * u + nx * v, pz = z + nx * u + nz * v;
          for (const id of facetGrid.near(px, pz)) if (facets[id].of && (facets[id].part === 'middle' || Math.abs(u) <= hw) && inConvex(facets[id].poly, px, pz)) crosses = true;
        }
        if (crosses) { why = 'close'; continue; }
        const m = mouth('ramp', x, z, nx, nz, hw, fl, fr, depth, 0, { crossing: c.id, crosswalk: c.crosswalk ?? -1, wx, wz, signal: c.signal >= 0, pad: c.id >= 0 || net.crosswalks?.[c.crosswalk]?.style === 'none' ? 0 : Math.min(RAMP.pad, depth * 0.45) }); // (a yellow pad only where a crosswalk begins)
        if (m) { ramps.push(m); made = true; break; }
      }
      if (!made) { noRamp[why]++; refused.push({ crossing: c.id, crosswalk: c.crosswalk ?? -1, x: h.x, z: h.z, why: WHY[why] }); }
    }
  }
  // driveways: wherever the middle of a way at sidewalk level goes over a kerb
  roads.forEach((r, i) => {
    if (isLowered(r) || (r.k === 'motorway' && (r.l ?? 0) < 0)) return;
    const p = r.pts;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const ex = p[k + 2] - p[k], ez = p[k + 3] - p[k + 1], L = hyp(ex, ez); if (L < 1e-3) continue;
      const ux = ex / L, uz = ez / L;
      for (const id of kerbGrid.box(Math.min(p[k], p[k + 2]), Math.min(p[k + 1], p[k + 3]), Math.max(p[k], p[k + 2]), Math.max(p[k + 1], p[k + 3]))) {
        const s = segs[id], fx = s.bx - s.ax, fz = s.bz - s.az, den = ex * fz - ez * fx; if (Math.abs(den) < 1e-9) continue;
        if (pieces[s.piece].rank >= 880) continue;
        const own = pieces[s.piece].road; if (own < 0 || (roads[own].l ?? 0) !== (r.l ?? 0)) continue; // over or under it
        const t = ((s.ax - p[k]) * fz - (s.az - p[k + 1]) * fx) / den, w = ((s.ax - p[k]) * ez - (s.az - p[k + 1]) * ex) / den;
        if (t < 0 || t > 1 || w < 0 || w > 1) continue;
        const x = p[k] + ex * t, z = p[k + 1] + ez * t, skew = Math.abs(ux * s.nx + uz * s.nz);
        if (skew < 0.3) continue;
        if (r.k !== 'service' && Math.min(hyp(x - p[0], z - p[1]), hyp(x - p[p.length - 2], z - p[p.length - 1])) > 20) continue; // passes through, does not join
        const ramped = r.k !== 'service'; // a slip road: a long rise, as wide as itself
        const half = ramped ? r.w / 2 : Math.max(APRON.half[0], Math.min(APRON.half[1], r.w / 2 / Math.max(0.6, skew)));
        if (aprons.some((a) => hyp(a.x - x, a.z - z) < a.half + half * 0.6 && a.nx * s.nx + a.nz * s.nz > 0.5)) continue;
        const room = roomBehind(x, z, s.nx, s.nz, 0.3, ramped ? 6 : 1.2, 0.05).room;
        if (room < 0.4) continue;
        const depth = Math.min(ramped ? 6 : APRON.depth, room), f = ramped ? 0.4 : APRON.flare;
        // a walkers' ramp whose middle it would cut stays whole: the car takes that one
        if (!ramped && ramps.some((q) => [0, 0.5, 1].some((t) => { const dx = q.x + q.nx * q.depth * t - x, dz = q.z + q.nz * q.depth * t - z; return Math.abs(-dx * s.nz + dz * s.nx) < half + f && Math.abs(dx * s.nx + dz * s.nz) < depth + 0.1; }))) continue;
        const m = mouth('apron', x, z, s.nx, s.nz, half, f, f, depth, ramped ? 0 : APRON.lip, { road: i });
        if (m) aprons.push(m);
      }
    }
  });
  // a street that ends at a lane or a driveway comes up to its level over its whole width
  const ends = [];
  for (const e of streetEnds) {
    const P = (u, v, y) => [e.x - e.nz * u + e.nx * v, e.z + e.nx * u + e.nz * v, y], a = P(-e.half, 0, ROAD_Y), b = P(e.half, 0, ROAD_Y), c = P(e.half, END_SLOPE, 0), d = P(-e.half, END_SLOPE, 0);
    if (!openAt(e.x - e.nx * 0.3, e.z - e.nz * 0.3)) continue;
    addFacet({ poly: [a[0], a[1], b[0], b[1], c[0], c[1], d[0], d[1]], ...plane(a, b, c), kind: 'end', over: false, part: 'middle' });
    openMouth(e.x, e.z, e.nx, e.nz, -e.half - 0.05, e.half + 0.05, 0.3);
    ends.push({ ...e, depth: END_SLOPE, a, b, c, d });
  }
  // A raised cycle track comes down to the road at every side street. The network's track stops short
  // of it; its riders go on along a connector, and so does the paving: to the kerb, and down it. Where
  // the connector meets no kerb (over a driveway) the track runs on level to the next one.
  const bikeRamps = [], bikeLinks = [], B = net?.bikeways ?? NONE, linked = new Set();
  for (const b of B) {
    if (b.kind !== 'track' || b.length < 2) continue;
    for (const last of [false, true]) {
      const isTrack = (x) => (last ? x.next.map((i) => B[i]) : B.filter((y) => y.next.includes(x.id))).some((y) => y?.kind === 'track');
      const near = (last ? b.next.map((i) => B[i]) : B.filter((x) => x.next.includes(b.id))).filter((x) => x?.kind === 'connector');
      const c = near.find(isTrack) ?? near[0], own = [], n = b.pts.length;
      own.push(...(last ? [b.pts[n - 2], b.pts[n - 1]] : [b.pts[0], b.pts[1]]));
      if (c) { const m = c.pts.length; for (let k = 0; k < m; k += 2) { const q = last ? k : m - 2 - k; if (hyp(c.pts[q] - own[own.length - 2], c.pts[q + 1] - own[own.length - 1]) > 0.05) own.push(c.pts[q], c.pts[q + 1]); } }
      else { const o = { x: 0, z: 0, heading: 0 }; net.sampleLane(b, last ? b.length : 0, o); const sg = last ? -1 : 1; own.push(own[0] + Math.sin(o.heading) * sg * 4, own[1] + Math.cos(o.heading) * sg * 4); }
      // the first kerb down along that line
      const path = [own[0], own[1]]; let h = null, dx = 0, dz = 0;
      if (openAt(own[0], own[1])) continue;
      for (let k = 0; k + 3 < own.length && !h; k += 2) {
        const ex = own[k + 2] - own[k], ez = own[k + 3] - own[k + 1], l = hyp(ex, ez) || 1; dx = ex / l; dz = ez / l;
        h = cast(own[k], own[k + 1], dx, dz, l + 0.01);
        if (h && h.up) h = null;
        if (h) path.push(h.x, h.z); else path.push(own[k + 2], own[k + 3]);
      }
      if (!h) { if (c && isTrack(c) && !linked.has(c.id)) { linked.add(c.id); bikeLinks.push({ connector: c.id, pts: Array.from(c.pts) }); } continue; }
      const hit = { x: h.x, z: h.z, bikeway: b.id, last, path };
      // it comes down along its own line, whatever way the kerb runs under it
      const nx = -dx, nz = -dz, W = BIKE_RAMP.half, va = kerbAt(h.x, h.z, nx, nz, -W, 2), vb = kerbAt(h.x, h.z, nx, nz, W, 2);
      const P = (u, v, y) => [h.x - nz * u + nx * v, h.z + nx * u + nz * v, y];
      let clear = va !== null && vb !== null && -(h.nx * dx + h.nz * dz) > 0.3;
      const top = clear ? Math.max(va, vb) + BIKE_RAMP.depth : 0;
      if (clear) for (let v = 0.1; v < top; v += 0.3) for (const u of [-W, 0, W]) { const [px, pz] = P(u, v, 0); for (const id of facetGrid.near(px, pz)) if (facets[id].part !== 'flare' && inConvex(facets[id].poly, px, pz)) clear = false; }
      if (!clear) { bikeRamps.push({ ...hit, ramp: null }); continue; } // it shares the walkers' ramp
      const m = { x: h.x, z: h.z, nx, nz, half: W, depth: top, kind: 'bike', a: P(-W, va, ROAD_Y), b: P(W, vb, ROAD_Y), c: P(W, top, 0), d: P(-W, top, 0) };
      facet3('bike', m.a, m.b, m.c); facet3('bike', m.a, m.c, m.d);
      openMouth(h.x, h.z, nx, nz, -W, W, 2);
      bikeRamps.push({ ...hit, ramp: m });
    }
  }
  for (const s of skirts) addPiece(s);
  for (const k of kerbs) k.gaps = merged(k.gaps);

  // ---- 7. the questions -----------------------------------------------------------------------------
  function surfaceY(x, z) {
    const list = facetGrid.near(x, z), open = openAt(x, z), base = open ? (topPiece.kind === 'bed' ? RAIL_BED_Y : ROAD_Y) : 0;
    let y = base, cut = -Infinity; hitFacet = null;
    for (let k = 0; k < list.length; k++) {
      const f = facets[list[k]];
      if (!inConvex(f.poly, x, z, 1e-4)) continue;
      const h = f.a * x + f.b * z + f.c;
      if (f.over) { if (open && h > y) { y = h; hitFacet = f; } }
      else if (h > cut && h <= 0) { cut = h; if (!open || h > y) hitFacet = f; }
    }
    if (cut > -Infinity) y = open ? Math.max(y, cut) : cut;
    return y;
  }
  function slopeAt(x, z, out = {}) {
    surfaceY(x, z);
    out.nx = hitFacet ? hitFacet.a : 0; out.nz = hitFacet ? hitFacet.b : 0;
    return out;
  }
  function offRoad(x, z, margin, out = {}) {
    out.x = x; out.z = z; out.moved = false;
    const h = nearestKerb(x, z, Math.max(KERB_CAP, margin), nk);
    if (!h) return out;
    const d = openAt(x, z) ? -h.d : h.d;
    if (d >= margin) return out;
    out.x = h.x + h.nx * margin; out.z = h.z + h.nz * margin; out.moved = true;
    if (kerbDist(out.x, out.z) < margin * 0.5) { out.x = h.x + h.nx * margin * 0.5; out.z = h.z + h.nz * margin * 0.5; } // a narrow island
    return out;
  }

  return answers({
    kerbs, segs, refused, islands, ramps, aprons, tables, ends, bikeRamps, bikeLinks, facets, pieces, ways,
    stats: { corners, smoothed, walls, cuts, clipped, slivers, crumbs, noRamp, shared, open: lines.filter((l) => !l.closed).length, lines: lines.length },
  });
}
function box(p) { const q = p.q; p.x0 = p.z0 = Infinity; p.x1 = p.z1 = -Infinity; for (let i = 0; i < q.length; i += 2) { p.x0 = Math.min(p.x0, q[i]); p.x1 = Math.max(p.x1, q[i]); p.z0 = Math.min(p.z0, q[i + 1]); p.z1 = Math.max(p.z1, q[i + 1]); } }
/** The same, worked out at build time (src/baked.js). args(): the arguments, only asked for when it is not. */
export async function savedSurface(ground, args) {
  let whole = null;
  const part = (name, pick) => baked(`surface-${name}`, async () => pick(await (whole ??= (async () => createSurface(await args()).save())()))); // in parts: each is handed over between two frames
  const third = (k) => part(`pieces-${k}`, (s) => { const p = s.lists.pieces, n = Math.ceil(p.length / 3); return p.slice(k * n, k * n + n).map(({ x0, x1, z0, z1, ...o }) => o); });
  const pieces = [...await third(0), ...await third(1), ...await third(2)], segs = await part('segs', (s) => s.lists.segs);
  const grids = await part('grids', ({ grid, facetGrid, kerbGrid }) => ({ grid, facetGrid, kerbGrid }));
  const rest = await part('rest', ({ lists: { pieces: p, segs: g, ...l } }) => l);
  for (const p of pieces) box(p);
  return createSurface({ ground, saved: { ...grids, lists: { ...rest, pieces, segs } } });
}

/** Where ways end: on past the edge of the map; cut back, with a slope, where a street runs into a lane. */
function shapeEnds(roads, B, ways, streetEnds) {
  const distTo = (p, x, z) => { let d = Infinity; for (let i = 0; i + 3 < p.length; i += 2) { const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], L2 = ex * ex + ez * ez; let t = L2 ? ((x - p[i]) * ex + (z - p[i + 1]) * ez) / L2 : 0; t = Math.max(0, Math.min(1, t)); d = Math.min(d, hyp(p[i] + ex * t - x, p[i + 1] + ez * t - z)); } return d; };
  const boxes = roads.map((r) => { let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity; for (let i = 0; i < r.pts.length; i += 2) { x0 = Math.min(x0, r.pts[i]); x1 = Math.max(x1, r.pts[i]); z0 = Math.min(z0, r.pts[i + 1]); z1 = Math.max(z1, r.pts[i + 1]); } return [x0 - 12, z0 - 12, x1 + 12, z1 + 12]; });
  roads.forEach((r, i) => {
    for (const last of [false, true]) {
      const p = ways[i].pts, n = p.length, e = last ? n - 2 : 0, q = last ? n - 4 : 2, x = p[e], z = p[e + 1];
      let ux = x - p[q], uz = z - p[q + 1]; const l = hyp(ux, uz) || 1; ux /= l; uz /= l;
      const put = (pts, cap) => { ways[i].pts = pts; ways[i].ends[last ? 1 : 0] = cap; };
      const out = (x < B.minX + 1 && ux < -0.2) || (x > B.maxX - 1 && ux > 0.2) || (z < B.minZ + 1 && uz < -0.2) || (z > B.maxZ - 1 && uz > 0.2);
      if (r.out || r.goes?.[last ? 1 : 0]) { // the town outside goes on with it (src/beyond-ways.js), as far as the ground is drawn like ours
        if (r.out && Math.max(B.minX - x, x - B.maxX, B.minZ - z, z - B.maxZ) > OUTER - 1) put(p, false);
      } else if (out) { const run = r.goes && !isLowered(r) ? 8 : EDGE, add = [x + ux * run, z + uz * run]; put(last ? [...p, ...add] : [...add, ...p], false); continue; }
      if (!isLowered(r)) continue;
      let lane = null, street = false;
      roads.forEach((o, k) => {
        if (k === i || street || (o.l ?? 0) !== (r.l ?? 0) || x < boxes[k][0] || x > boxes[k][2] || z < boxes[k][1] || z > boxes[k][3]) return;
        const d = distTo(o.pts, x, z);
        if (isLowered(o)) { if (d < o.w / 2 + 0.3) street = true; } else if (o.k === 'service' && d < o.w / 2 + 0.4) {
          const m = o.pts.length, atEnd = Math.min(hyp(o.pts[0] - x, o.pts[1] - z), hyp(o.pts[m - 2] - x, o.pts[m - 1] - z)) < 0.5;
          lane = Math.max(lane ?? 0, atEnd ? 0 : o.w / 2);
        }
      });
      if (street || lane === null) continue;
      const back = lane + END_SLOPE;
      if (l < back + 1) continue;
      const nx = x - ux * back, nz = z - uz * back, c = Array.from(p); c[e] = nx; c[e + 1] = nz;
      put(c, false);
      streetEnds.push({ x: nx, z: nz, nx: ux, nz: uz, half: r.w / 2 - 0.02, road: i });
    }
  });
}

function merged(list) {
  list.sort((a, b) => a[0] - b[0]);
  const out = [];
  for (const [a, b] of list) { const l = out[out.length - 1]; if (l && a <= l[1] + 0.02) l[1] = Math.max(l[1], b); else out.push([a, b]); }
  return out;
}

function hull(q) {
  const P = []; for (let i = 0; i < q.length; i += 2) P.push([q[i], q[i + 1]]);
  P.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list) => { const h = []; for (const p of list) { while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (p[1] - h[h.length - 2][1]) - (h[h.length - 1][1] - h[h.length - 2][1]) * (p[0] - h[h.length - 2][0]) <= 0) h.pop(); h.push(p); } h.pop(); return h; };
  return [...half(P), ...half(P.slice().reverse())].flat();
}
