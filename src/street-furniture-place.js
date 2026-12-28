// Where the street furniture stands: hydrants, bins, pay stations, bollards, free-paper boxes,
// signal cabinets, post boxes, bike hoops, street-name blades and sign posts along the sidewalks of
// every street in the map. Pure (no three.js, no DOM), deterministic (fixed seed, no Math.random),
// so it also runs under node. src/street-furniture.js draws the result and makes the solid pieces
// stop the player.
//
//   const items = placeStreetFurniture({ ground, net, collision, lamps, poles, avoid })
//     ground     public/data/ground.json (parsed): roads (kerbs), paths, rails, trees, areas.plaza
//     net        src/roadnet.js: crossings, bikeways, walk graph, intersections, parking strips,
//                places (bus stops)
//     collision  src/collision.js: isFree / clearance (buildings, stoops, props, transit walls)
//     lamps      Float32Array [x, z, height, kind, ...] (src/citylights.js cityLights.lamps)
//     poles      [{ x, z }] signal poles and pedestrian-signal posts (src/signals.js heads)
//     avoid      [{ x, z, r }] things of other systems on the sidewalk (people-places racks,
//                benches, docks, waiting spots)
//   items: [{ t, x, z, h, v, a1?, a2?, y? }]
//     t   type, one of SF_TYPE's keys
//     h   rotation about +y (Object3D.rotation.y) that turns the item's local +z (its front, the
//         side people use) away from the roadway, toward the sidewalk
//     v   variant (colour or sign kind)
//     plates  sign posts ('signpost', from the records): [{ kind, w, h }] (m), top to bottom; v 1: no
//             post of its own, strapped to the lamp or signal pole at (x, z)
//     a1, a2  blade sets: the two blades' rotations about +y (each blade's long side runs along
//             the street it would name)
//
// What the survey says (refs/survey/street-life-and-night.md, sidewalks.json, b5/02-vehicles.md):
//   READ: yellow fire hydrants, occasional; signal and utility cabinets at corners, head high, grey
//   or stainless; black inverted-U bike racks; green street-name blades; speed limit signs stacked
//   two to a post; parking meters and sign posts at the kerb east of Kenmore; pedestrian and
//   parking signs on posts at BU Central.
//   NOT RESOLVED (the survey parks them for a photo): bins, newspaper boxes, mailboxes, parking
//   meters (which blocks are metered), the Brookline side's hydrant and sign types. Those are
//   drawn as plain generic forms of the type, at ESTIMATE positions and densities (below). The
//   Brookline south side (west of St Mary's St) gets the same generic hydrant and sign posts.
// No lettering anywhere: plates, blades and screens are blank colour.
//
// Public records first (ground.records, src/street-records.js): hydrants, sign posts, pay machines,
// bins, benches, bike stands and post boxes stand where the records have them (nudged at most
// RECORD.reach m clear of the game's own trees, lamps, tracks and walking lines), and a rule adds one
// only where the records are not complete. items.records says how many were placed, nudged, dropped.

import { soilY } from './raised-beds.js';
import { toWorld } from './frame.js';
import { inRing } from './street-records.js';
import { landY } from './land.js';
import { CDS_KEEP } from './cds-grounds.js';
import { onHojo } from './hojo-grounds.js';
import { FURNITURE } from './furniture/index.js';
import { driveEnds } from './drive-shape.js';

/** Every type of item from src/furniture (one file a thing), by its name: { size, solid, mid, far, each, of: the file's module }. */
export const FURNITURE_TYPES = Object.fromEntries(FURNITURE.flatMap((m) => Object.entries(m.types).map(([t, d]) => [t, { ...d, of: m }])));
/** The types this file still places and src/street-furniture.js draws itself (signs, pay stations and signal
 *  cabinets belong to other crews). */
export const SF_TYPE = ['pay', 'cabinet', 'blade', 'bladeLamp', 'sign', 'signpost'];
/** Recorded things: nearest a rule may put one of the same type (m), and how far a record may move; how much a path's lantern
 *  and a mast more than 1 m away take on (m of plates). */
export const RECORD = { reach: 2.2, lampMount: 1.5, lantern: 0.95, mast: 2.2, oneStack: 0.8, benchWalk: 9 };
/** Plates of parking rules come in pairs, one for each way along the kerb; of any other a post carries one. */
const PAIRS = new Set(['parking', 'no-parking', 'no-stopping', 'cleaning', 'pay-here', 'plain', 'guide', 'route']);
const once = (plates) => plates.filter((p, i) => PAIRS.has(p.kind) || plates.findIndex((q) => q.kind === p.kind) === i);
/** Sign post variants (v of a 'sign'): blank plates. */
export const SF_SIGN = { parking: 0, parkingEnd: 1, speed: 2 };

// ---- Tunables: every size, density and clearance here is an ESTIMATE ---------------------------------
export const SF_PLACE = {
  seed: 7321,
  // half the footprint used for the placement tests (m) and the kerb distance range searched
  // (centre of the item, metres beyond the kerb line, k0 .. kMax)
  size: {
    pay: 0.26, cabinet: 0.5, blade: 0.12, bladeLamp: 0, sign: 0.1, signpost: 0.06,
    ...Object.fromEntries(Object.entries(FURNITURE_TYPES).map(([t, d]) => [t, d.size])),
  },
  k0: { hydrant: 0.62, pay: 0.45, cabinet: 0.55, blade: 0.35, sign: 0.3 },
  kMax: 3.4,
  frontage: 32,    // m: see needFrontage
  needFrontage: ['pay'],
  slack: 0.6,      // m into the sidewalk beyond its kerb-side edge that an item may be pushed
  // minimum distance between two items of one type (m)
  gap: { hydrant: 40, pay: 28, cabinet: 25, blade: 14, bladeLamp: 14, sign: 22 },
  // corners (share of corners that get one), main streets / side streets
  corner: { hydrant: [0.45, 0.3] },
  // mid-block spacing along a kerb (m), main streets / side streets; 0 = none
  along: { hydrant: [125, 115], sign: [0, 75], speed: [260, 0] },
  pay: { spacingEast: 42, spacingWest: 85 },   // m along Comm Ave's parking strips, east / west of bridgeLng
  // pay stations: the survey ESTIMATE is "Kenmore to the bridge metered; west of the bridge more
  // resident permit, metered at retail clusters". West of this lng the spacing is spacingWest.
  bridgeLng: -71.1112,
  // clearances (m, beyond the item's own half size)
  clear: {
    road: 0.3, service: 1.4, rail: 3.0, crossing: 0.9, crossingEnd: 1.8, bike: 1.0, tree: 1.05,
    lamp: 0.9, pole: 0.7, avoid: 1.2, busStop: 13, walk: 0.32, building: 1.0, own: 0.6,
  },
  mainClasses: ['primary', 'secondary', 'tertiary', 'primary_link', 'secondary_link', 'tertiary_link'],
  sideClasses: ['unclassified', 'residential', 'living_street', 'road', 'busway'],
  cornerMinDeg: 30, cornerMaxDeg: 160,
  bladeLampReach: 7,   // m: blades go on a street lamp this near the corner, else on their own post
  bollard: { minPathW: 2.4, minPathLen: 14, kerbBack: 4.0, spacing: 1.5, firstOff: 0.8 },
};

// ---- small deterministic helpers ----------------------------------------------------------------
function hash01(a, b = 0, c = 0) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 374761393) ^ Math.imul((b | 0) + 0x632be5ab, 668265263) ^ Math.imul((c | 0) + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2654435761);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function segD2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  let t = L > 0 ? ((px - ax) * dx + (pz - az) * dz) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = ax + dx * t - px, ez = az + dz * t - pz;
  return ex * ex + ez * ez;
}
/** Segments with a radius each, bucketed on a grid. */
class StreetFurnitureSegs {
  constructor(cell = 20) { this.cell = cell; this.map = new Map(); }
  add(ax, az, bx, bz, r, tag = 0) {
    const c = this.cell, s = [ax, az, bx, bz, r, tag];
    const pad = r + 4;
    for (let i = Math.floor((Math.min(ax, bx) - pad) / c); i <= Math.floor((Math.max(ax, bx) + pad) / c); i++) {
      for (let j = Math.floor((Math.min(az, bz) - pad) / c); j <= Math.floor((Math.max(az, bz) + pad) / c); j++) {
        const k = i * 100003 + j;
        let l = this.map.get(k);
        if (!l) this.map.set(k, (l = []));
        l.push(s);
      }
    }
  }
  addLine(pts, r, tag = 0) { for (let i = 0; i + 3 < pts.length; i += 2) this.add(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], r, tag); }
  /** (x, z) within some segment's r + pad (pad up to 4 m) */
  hit(x, z, pad = 0, padTag = null) {
    const l = this.map.get(Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell));
    if (!l) return false;
    for (const s of l) {
      const rr = s[4] + pad + (padTag && padTag[s[5]] ? padTag[s[5]] : 0);
      if (segD2(x, z, s[0], s[1], s[2], s[3]) < rr * rr) return true;
    }
    return false;
  }
  /** distance to the nearest segment line minus its r (capped at 4) */
  dist(x, z) {
    const l = this.map.get(Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell));
    let best = 4;
    if (!l) return best;
    for (const s of l) { const d = Math.sqrt(segD2(x, z, s[0], s[1], s[2], s[3])) - s[4]; if (d < best) best = d; }
    return best;
  }
}
/** Nearest segment within 9 m of (x, z) (edge distance), among those whose tag passes: its nearest point. */
function nearestSeg(segs, x, z, tag = null) {
  let best = null, bd = 9;
  for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const s of segs.map.get((Math.floor(x / segs.cell) + i) * 100003 + Math.floor(z / segs.cell) + j) ?? []) {
    if (tag !== null && s[5] !== tag) continue;
    const dx = s[2] - s[0], dz = s[3] - s[1], L = dx * dx + dz * dz, t = L > 0 ? Math.max(0, Math.min(1, ((x - s[0]) * dx + (z - s[1]) * dz) / L)) : 0;
    const px = s[0] + dx * t, pz = s[1] + dz * t, d = Math.hypot(px - x, pz - z) - s[4];
    if (d < bd) { bd = d; best = { x: px, z: pz, d, ux: dx / Math.sqrt(L || 1), uz: dz / Math.sqrt(L || 1) }; }
  }
  return best;
}
class StreetFurniturePoints {
  constructor(cell = 16) { this.cell = cell; this.map = new Map(); }
  add(x, z, r = 0) {
    const k = Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell);
    let l = this.map.get(k);
    if (!l) this.map.set(k, (l = []));
    l.push(x, z, r);
  }
  /** some point within r (+ its own radius) of (x, z) */
  near(x, z, r) {
    const c = this.cell, n = Math.ceil((r + 2) / c), i0 = Math.floor(x / c), j0 = Math.floor(z / c);
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
      const l = this.map.get(i * 100003 + j);
      if (!l) continue;
      for (let k = 0; k < l.length; k += 3) { const rr = r + l[k + 2]; if ((l[k] - x) ** 2 + (l[k + 1] - z) ** 2 < rr * rr) return true; }
    }
    return false;
  }
}
function polyLen(p) { let L = 0; for (let i = 0; i + 3 < p.length; i += 2) L += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); return L; }
function sampleAt(p, s, out) {
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], L = Math.hypot(dx, dz);
    if (s <= L || i + 4 >= p.length) {
      const t = L > 0 ? Math.max(0, Math.min(1, s / L)) : 0;
      out.x = p[i] + dx * t; out.z = p[i + 1] + dz * t;
      out.dx = L > 0 ? dx / L : 1; out.dz = L > 0 ? dz / L : 0;
      return out;
    }
    s -= L;
  }
  return null;
}
function inRings(rings, x, z) {
  let inside = false;
  for (const r of rings) {
    const n = r.length >> 1;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = r[2 * i], zi = r[2 * i + 1], xj = r[2 * j], zj = r[2 * j + 1];
      if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
    }
  }
  return inside;
}

// ---- placement -------------------------------------------------------------------------------------
export function placeStreetFurniture({ ground, net, collision, surface = null, lamps = null, poles = [], avoid = [], places = null, decks = null }, T = SF_PLACE) {
  /** In the turnpike's cutting, where a flyover or its viaduct stands on a bank, on a building's steps or in a raised bed: no place for anything of the street's. */
  const onPike = (x, z, pad = 0.6) => (!!decks && (decks.cut.open(x, z, pad) || decks.banked(x, z, pad))) || collision.stepAt?.(x, z) > 0.05 || soilY(x, z) > 0;
  const roads = ground.roads ?? [], paths = ground.paths ?? [], B = ground.bounds;
  const C = T.clear, SZ = T.size;
  const MAIN = new Set(T.mainClasses), SIDE = new Set(T.sideClasses);
  const isStreet = (r) => (MAIN.has(r.k) || SIDE.has(r.k)) && (r.l ?? 0) === 0;
  const [bridgeX] = toWorldLng(T.bridgeLng);

  // obstacles
  const roadSegs = new StreetFurnitureSegs(20);
  roads.forEach((r) => roadSegs.addLine(r.pts, r.w / 2, r.k === 'service' ? 1 : 0));
  const roadPad = [0, C.service - C.road];
  const railSegs = new StreetFurnitureSegs(20);
  for (const r of ground.rails ?? []) railSegs.addLine(r.pts, (r.w ?? 2.8) / 2);
  const wire = new StreetFurnitureSegs(20); // the fences along the railway (src/cover.js)
  for (const w of ground.cover?.fences ?? []) wire.addLine(w, 0.05);
  const crossSegs = new StreetFurnitureSegs(20);
  for (const c of net.crossings ?? []) {
    const ax = c.a[0], az = c.a[1], bx = c.b[0], bz = c.b[1], L = Math.hypot(bx - ax, bz - az) || 1;
    const ux = (bx - ax) / L, uz = (bz - az) / L, e = C.crossingEnd;
    crossSegs.add(ax - ux * e, az - uz * e, bx + ux * e, bz + uz * e, (c.width ?? 3) / 2);
  }
  for (const p of paths) if (p.k === 'x') crossSegs.addLine(p.pts, (p.w ?? 3) / 2);
  const bikeSegs = new StreetFurnitureSegs(20);
  for (const b of net.bikeways ?? []) if (b.kind !== 'connector') bikeSegs.addLine(b.pts, 0.75);
  const walkSegs = new StreetFurnitureSegs(20);
  const W = net.walk;
  if (W) for (const e of W.edges) {
    if (e.kind === 'crossing') continue;
    const a = W.nodes[e.a], b = W.nodes[e.b];
    // (every layer: a walk on a bridge or under one is drawn on the same flat ground)
    walkSegs.add(a.x, a.z, b.x, b.z, 0);
  }
  const fixed = new StreetFurniturePoints(8);   // trees, lamps, poles, other systems' things
  const tr = ground.trees ?? [];
  for (let i = 0; i + 1 < tr.length; i += 2) fixed.add(tr[i], tr[i + 1], C.tree);
  for (const [x, z, r] of CDS_KEEP) fixed.add(x, z, r);
  const planted = (ground.cover?.trees ?? []).filter((t) => t.place !== 'shrub'); // (with its pit on a square)
  for (const t of planted) fixed.add(t.x, t.z, C.tree);
  const lampAt = [];
  if (lamps) for (let i = 0; i + 3 < lamps.length; i += 4) { fixed.add(lamps[i], lamps[i + 1], C.lamp); lampAt.push([lamps[i], lamps[i + 1], lamps[i + 3]]); }
  for (const p of poles) fixed.add(p.x, p.z, C.pole);
  for (const a of avoid) fixed.add(a.x, a.z, (a.r ?? 0) + C.avoid);
  const stops = (net.places ?? []).filter((p) => p.kind === 'bus-stop');
  const plazas = (ground.areas?.plaza ?? []).map((poly) => {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const o = poly[0];
    for (let i = 0; i < o.length; i += 2) { minX = Math.min(minX, o[i]); maxX = Math.max(maxX, o[i]); minZ = Math.min(minZ, o[i + 1]); maxZ = Math.max(maxZ, o[i + 1]); }
    return { poly, minX, maxX, minZ, maxZ };
  });
  const onPlaza = (x, z) => plazas.some((p) => x > p.minX && x < p.maxX && z > p.minZ && z < p.maxZ && inRings(p.poly, x, z));

  // the planted beds in a plaza, their kerb round them: only a bench or a sign post may stand in one
  const beds = (ground.areas?.grass ?? []).filter((g) => plazas.some((p) => g[0].filter((_, i) => !(i & 1) && inRings(p.poly, g[0][i], g[0][i + 1])).length > g[0].length / 8)).map((g) => { // (as src/ground.js draws them)
    const xs = g[0].filter((_, i) => !(i & 1)), zs = g[0].filter((_, i) => i & 1);
    return { g, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  });
  const lots = [...(ground.areas?.parking ?? []), ...(ground.cover?.areas?.lot ?? [])].map((g) => {
    const xs = g[0].filter((_, i) => !(i & 1)), zs = g[0].filter((_, i) => i & 1);
    return { g, minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
  });
  /** on the asphalt of a car park or a drive? */
  const inLot = (x, z) => lots.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && inRings(b.g, x, z));
  const inBed = (x, z, r) => beds.some((b) => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r &&
    (inRings(b.g, x, z) || b.g.some((o) => { for (let i = 0, j = o.length - 2; i < o.length; j = i, i += 2) if (segD2(x, z, o[j], o[j + 1], o[i], o[i + 1]) < r * r) return true; return false; })));

  const mine = new StreetFurniturePoints(8);
  const byType = {};
  for (const k of [...SF_TYPE, ...Object.keys(FURNITURE_TYPES)]) byType[k] = new StreetFurniturePoints(32);
  const items = [];

  /** Can an item of half size r stand at (x, z)? opts: walkOk (may stand on a walk line), plazaOk */
  function free(x, z, r, opts = {}) {
    if (!(x > B.minX + 3 && x < B.maxX - 3 && z > B.minZ + 3 && z < B.maxZ - 3)) return false;
    if (roadSegs.hit(x, z, r + C.road, roadPad)) return false;
    if (onPike(x, z, r)) return false;
    if (railSegs.hit(x, z, r + C.rail)) return false;
    if (crossSegs.hit(x, z, r + C.crossing)) return false;
    if (bikeSegs.hit(x, z, r + C.bike)) return false;
    if (fixed.near(x, z, r)) return false;
    if (mine.near(x, z, r + C.own)) return false;
    for (const s of stops) if ((s.x - x) ** 2 + (s.z - z) ** 2 < C.busStop * C.busStop) return false;
    if (!opts.walkOk && walkSegs.dist(x, z) < r + C.walk) return false;
    if (!opts.plazaOk && onPlaza(x, z)) return false;
    if (!collision.isFree(x, z, r + 0.12)) return false;
    if (surface && (surface.surfaceY(x, z) < -0.005 || surface.kerbDist(x, z) < Math.min(0.3, r + 0.1))) return false; // on the road, a ramp, an apron
    if (!opts.walkOk && collision.clearance(x, z, 0, 1.8, 3) < r + C.building) return false;
    return true;
  }
  /** Not a median or traffic island: no other carriageway just beyond, on the sidewalk side. */
  function kerbSide(x, z, nx, nz) {
    for (let d = 1.5; d <= 12; d += 1.0) if (roadSegs.hit(x + nx * d, z + nz * d, 0)) return false;
    return !railSegs.hit(x + nx * 4, z + nz * 4, 3.5);
  }
  /** Buildings within FRONTAGE m behind the spot (not the edge of a park, e.g. the Commonwealth
   *  Ave Mall east of Kenmore, where pay stations, paper boxes, post boxes and hoops do not stand). */
  function frontage(x, z, nx, nz) {
    for (let d = 2; d <= T.frontage; d += 1.5) if (!collision.isFree(x + nx * d, z + nz * d, 0.3)) return true;
    return false;
  }
  /** First free spot going out from the kerb point (kx, kz) along the outward normal: past the
   *  roadway and any cycle track, then at most `slack` m into the sidewalk (kerbside furniture zone). */
  function kerbSpot(kx, kz, nx, nz, r, k0, opts, slack = T.slack) {
    let edge = -1;
    for (let k = k0; k <= T.kMax; k += 0.15) {
      const x = kx + nx * k, z = kz + nz * k;
      if (edge < 0 && !roadSegs.hit(x, z, r + C.road, roadPad) && !bikeSegs.hit(x, z, r + C.bike)) edge = k;
      if (edge >= 0 && k > edge + slack) return null;
      if (free(x, z, r, opts)) return kerbSide(x, z, nx, nz) ? { x, z } : null;
    }
    return null;
  }
  function add(t, x, z, h, v = 0, extra = null) {
    const it = { t, x, z, h, v };
    if (extra) Object.assign(it, extra);
    FURNITURE_TYPES[t]?.dress?.(it, P);
    items.push(it);
    mine.add(x, z, SZ[t] ?? 0.2);
    byType[t].add(x, z, 0);
    return it;
  }
  const tooClose = (t, x, z) => T.gap[t] > 0 && byType[t].near(x, z, T.gap[t]);
  const headingOf = (nx, nz) => Math.atan2(nx, nz);

  // ---- recorded things ---------------------------------------------------------------------------
  const R = ground.records ?? null;
  const count = (items.records = {});
  const own = new StreetFurniturePoints(8);     // what other systems already stand there (their benches, hoops)
  for (const a of avoid) own.add(a.x, a.z, a.r ?? 0);
  for (const [x, z, r] of CDS_KEEP) own.add(x, z, r); // (nor in the beds round the computing building)
  // (nor at the foot of the steps to a door)
  for (const f of collision.flights ?? []) for (const d of [0.1, 0.8]) for (const s of f.w > 1.6 ? [-0.3, 0.3] : [0]) own.add(f.x + f.nx * (f.foot + d) - f.nz * s * f.w, f.z + f.nz * (f.foot + d) + f.nx * s * f.w, Math.min(f.w / 2, 0.8));
  for (const u of [-4.5, -2.7, -0.9, 0.9, 2.7, 4.5]) own.add(650.6 + 0.987 * u, 67.3 + 0.159 * u, 1.7); // (nor in the porch of 595 Commonwealth Ave: tools/closeup/questrom.py)
  const posts = new StreetFurniturePoints(8);   // trunks, lamps and signal poles by their own size
  for (let i = 0; i + 1 < tr.length; i += 2) posts.add(tr[i], tr[i + 1], 0.35);
  for (const t of planted) posts.add(t.x, t.z, t.place === 'plaza' ? 0.8 : 0.35);
  for (const L of lampAt) posts.add(L[0], L[1], 0.25);
  for (const p of poles) posts.add(p.x, p.z, 0.25);
  /** Looser than free(): a record is a fact, so only what would look wrong in this map moves it. */
  function stands(x, z, r, walkOk, apart = 0.35, soft = false) {
    if (!(x > B.minX + 1 && x < B.maxX - 1 && z > B.minZ + 1 && z < B.maxZ - 1)) return false;
    if (surface && (surface.surfaceY(x, z) < -0.005 || surface.kerbDist(x, z) < r + 0.05)) return false; // on the road, a ramp, an apron
    return !roadSegs.hit(x, z, r + 0.08) && !railSegs.hit(x, z, r + 1.7) && !wire.hit(x, z, r + 0.15) && !crossSegs.hit(x, z, r) && !bikeSegs.hit(x, z, r + 0.1) && !posts.near(x, z, r + apart - 0.15) &&
      !own.near(x, z, r + 0.15) && !mine.near(x, z, r + apart) && (walkOk || walkSegs.dist(x, z) >= r + 0.25) && collision.isFree(x, z, r + 0.05) && (soft || !inBed(x, z, r + 0.15)) && !onPike(x, z, r);
  }
  function settle(x, z, r, walkOk = false, apart = 0.35, { soft = false, reach = RECORD.reach, where = null } = {}) { // where(x, z): only there
    if (stands(x, z, r, walkOk, apart, soft) && (!where || where(x, z))) return { x, z, d: 0 };
    for (let d = 0.2; d <= reach; d += 0.2) {
      const n = Math.max(8, Math.ceil(d * 10));
      for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (stands(px, pz, r, walkOk, apart, soft) && (!where || where(px, pz))) return { x: px, z: pz, d }; }
    }
    return null;
  }
  const tally = (t, p) => { const c = (count[t] ??= { records: 0, placed: 0, nudged: 0, dropped: 0 }); c.records++; if (!p) c.dropped++; else { c.placed++; if (p.d > 0) c.nudged++; } return p; };
  /** rotation that turns the front away from the nearest street, else toward the nearest walk line */
  const facing = (x, z) => { const s = nearestSeg(roadSegs, x, z, 0) ?? nearestSeg(roadSegs, x, z); return s ? headingOf(x - s.x, z - s.z) : 0; };
  // ---- what the files of src/furniture place, each its own things, in the order of index.js ----------
  /** Which town (x, z) is in: 'boston', 'cambridge' or 'brookline'. */
  const town = (x, z) => (!R ? 'boston' : R.cover.boston.some((r) => inRing(r, x, z)) ? 'boston' : R.cover.cambridge.some((r) => inRing(r, x, z)) ? 'cambridge' : 'brookline');
  /** The discs that cover a box w (along local x) by d at (x, z) turned by h: [[x, z], ...] of radius r. */
  function discs(x, z, h, w, d) {
    const r = Math.min(w, d) / 2, L = Math.max(w, d) / 2 - r, n = Math.max(1, Math.ceil(L / r)), c = Math.cos(h), s2 = Math.sin(h), out = [];
    for (let k = L > 0.01 ? -n : 0; k <= (L > 0.01 ? n : 0); k++) { const u = (k / n) * L; out.push(w > d ? [x + c * u, z - s2 * u] : [x + s2 * u, z + c * u]); }
    return { r, list: out };
  }
  /** Is there room for a box w by d? walkOk: it may stand on a walking line. apart: metres to other things. soft: on a planted bed too. */
  function room(x, z, h, w, d, { walkOk = false, apart = 0.3, soft = false } = {}) { const D = discs(x, z, h, w, d); return D.list.every(([a, b]) => stands(a, b, D.r, walkOk, apart, soft)); }
  /** Put a wide thing (w by d): add() and keep its whole box. */
  function addBox(t, x, z, h, v, w, d, extra = null) { const it = add(t, x, z, h, v, extra), D = discs(x, z, h, w, d); for (const [a, b] of D.list) mine.add(a, b, D.r); return it; }
  const ave = []; for (const l of net.lanes ?? []) if (l.main && l.kind === 'lane') for (let i = 0; i + 3 < l.pts.length; i += 2) ave.push([l.pts[i], l.pts[i + 1], l.pts[i + 2], l.pts[i + 3]]);
  /** metres to the avenue's lanes, or Infinity beyond `most` */
  const aveDist = (x, z, most) => {
    let b = most * most, hit = false;
    for (const s of ave) { if (Math.min(s[0], s[2]) > x + most || Math.max(s[0], s[2]) < x - most || Math.min(s[1], s[3]) > z + most || Math.max(s[1], s[3]) < z - most) continue; const d = segD2(x, z, s[0], s[1], s[2], s[3]); if (d < b) { b = d; hit = true; } }
    return hit ? Math.sqrt(b) : Infinity;
  };
  /** Places along both sides of the streets (alley: of the lanes behind the houses) with a wall behind them, about one in
   *  1/share of those every `step` m: { x, z at the road's edge, nx, nz to the wall, deep (m from edge to wall), corner (m
   *  along the street to where the wall ends, at most 4.5), main, key }. */
  function* fronts(step, share = 0.25, alley = false, most = 7.5) {
    const wallAt = (x, z, nx, nz, to) => { for (let d = 0.1; d <= to; d += 0.12) if (!collision.isFree(x + nx * d, z + nz * d, 0.04)) return d; return 0; };
    /** under a house: 4 to 8 m up there is a front across the lane, close by both ways */
    const passage = (x, z, dx, dz) => [1, -1].every((g) => { for (let s = 0.5; s < 26; s += 0.4) if (!collision.isFree(x + dx * s * g, z + dz * s * g, 0.25, 4, 8)) return true; return false; });
    for (const [ri, r] of roads.entries()) {
      if ((r.l ?? 0) !== 0 || (alley ? r.k !== 'service' || !(r.w < 6.5) : !SIDE.has(r.k) && !MAIN.has(r.k))) continue;
      const L = polyLen(r.pts), q = {};
      for (let s = step / 2, i = 0; s < L; s += step, i++) for (const side of [1, -1]) {
        const key = hash01(ri + 1, i, side + 3); if (key > share) continue;
        const p = sampleAt(r.pts, s, q) ?? q, nx = -p.dz * side, nz = p.dx * side, x = p.x + (nx * r.w) / 2, z = p.z + (nz * r.w) / 2;
        const deep = wallAt(x, z, nx, nz, most); if (!deep || roadSegs.hit(x + nx * (deep - 0.05), z + nz * (deep - 0.05), 0) || onPike(x + nx * (deep + 0.5), z + nz * (deep + 0.5))) continue; // (a parapet of the turnpike's is no house)
        if (alley && passage(p.x, p.z, p.dx, p.dz)) continue;
        let corner = 4.5;
        for (let a = 0.5; a < 4.5 && corner === 4.5; a += 0.5) for (const g of [1, -1]) { const d = wallAt(x + p.dx * a * g, z + p.dz * a * g, nx, nz, deep + 0.6); if (!d || Math.abs(d - deep) > 0.5) corner = a; }
        yield { x, z, nx, nz, deep, corner, main: MAIN.has(r.k), key: key / share };
      }
    }
  }
  // doors and low windows (src/cover.js), by 4 m squares
  const panes = new Map(), pane = (x, z) => Math.floor(x / 4) * 100003 + Math.floor(z / 4);
  for (const o of ground.cover?.openings ?? []) { const k = pane(o.x, o.z); if (!panes.has(k)) panes.set(k, []); panes.get(k).push(o); }
  /** a door or a low window in the wall at (x, z), behind a thing `half` wide to either side? */
  const opening = (x, z, half) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of panes.get(pane(x + 4 * i, z + 4 * j)) ?? []) if (Math.hypot(o.x - x, o.z - z) < o.r + half + 0.35) return true; return false; };
  const P = {
    opening, inLot,
    R, ground, net, collision, places, items, town, add, addBox, room, stands, settle, tally, facing, inRings,
    free, kerbSpot, frontage, onPlaza, headingOf, hash01, nearestSeg, polyLen, sampleAt, toWorld,
    /** nearest street (not service) / any road / walking line within 9 m of (x, z): { x, z (nearest point), d (m beyond its edge), ux, uz } or null */
    street: (x, z) => nearestSeg(roadSegs, x, z, 0), road: (x, z) => nearestSeg(roadSegs, x, z), walk: (x, z) => nearestSeg(walkSegs, x, z),
    /** within `pad` m of Commonwealth Avenue's lanes? */
    commAve: (x, z, pad = 12) => aveDist(x, z, pad + 1.7) < pad + 1.7,
    /** the lamp posts: [x, z, kind], kind 1 a path's */
    lamps: lampAt,
    /** is (x, z) level paving: no road, no ramp? */
    level: (x, z) => !(surface && (surface.surfaceY(x, z) < -0.005 || surface.kerbDist(x, z) < 0.02)) && !roadSegs.hit(x, z, 0) && !bikeSegs.hit(x, z, 0),
    fronts,
    /** keep a disc of ground free of everything placed later */
    keep: (x, z, r) => mine.add(x, z, r),
    /** something of type t within r m of (x, z)? */
    near: (t, x, z, r) => byType[t].near(x, z, r),
    /** turn (x, z, h): local (a along +x, b along +z) to the world */
    local: (x, z, h, a, b) => [x + a * Math.cos(h) + b * Math.sin(h), z - a * Math.sin(h) + b * Math.cos(h)],
  };
  for (const m of FURNITURE) m.place?.(P);

  if (R) {
    for (const p of R.pay) { const q = tally('pay', settle(p.x, p.z, SZ.pay)); if (q) add('pay', q.x, q.z, facing(q.x, q.z), hash01(Math.round(p.x), Math.round(p.z), 5) < 0.2 ? 1 : 0); } // v 1: kiosk (share ESTIMATE)
    const hung = new Map(), here = (x, z) => Math.floor(x) * 100003 + Math.floor(z); // sign posts by square metres
    const beside = (x, z, r, fits) => { let b = null, bd = r; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of hung.get(here(x + i, z + j)) ?? []) { const d = Math.hypot(o.x - x, o.z - z); if (d < bd && fits(o)) { bd = d; b = o; } } return b; };
    const high = (plates) => plates.reduce((s, q) => s + (q.kind === 'button' ? 0 : q.h), 0);
    for (const p of R.signs) {
      // strapped to the lamp or signal pole it stands beside (to a path's lantern what goes under it), else on its own post
      const plates = once(p.plates); let at = null, bd = RECORD.lampMount;
      const full = (x, z, most) => high([...plates, ...(hung.get(here(x, z)) ?? []).flatMap((o) => (o.x === x && o.z === z ? o.plates : []))]) > most;
      for (const L of lampAt) {
        const d = Math.hypot(L[0] - p.x, L[1] - p.z); if (d >= bd) continue;
        if (L[2] === 1 ? full(L[0], L[1], RECORD.lantern) : d > 1 && full(L[0], L[1], RECORD.mast)) continue;
        bd = d; at = { x: L[0], z: L[1], d: 0 };
      }
      for (const L of poles) { const d = Math.hypot(L.x - p.x, L.z - p.z); if (d < bd && !(d > 1 && full(L.x, L.z, RECORD.mast))) { bd = d; at = { x: L.x, z: L.z, d: 0 }; } }
      const way = (h) => (o) => Math.cos(o.h - h) > 0.6;
      // another post a step away that looks the same way takes the plates too; one that looks elsewhere keeps its distance
      const next = !at && p.dir !== null && beside(p.x, p.z, RECORD.oneStack, (o) => o.v === 0 && way(p.dir)(o) && once([...o.plates, ...plates]).length <= 4);
      if (next) { tally('signpost', { d: 0 }); next.plates = once([...next.plates, ...plates]); continue; }
      const own = () => settle(p.x, p.z, SZ.signpost, true, RECORD.oneStack, { soft: true }) ?? settle(p.x, p.z, SZ.signpost, true, 0.15, { soft: true });
      const q = tally('signpost', at ?? own()); if (!q) continue;
      let h = p.dir;
      if (h === null) { const s = nearestSeg(roadSegs, q.x, q.z, 0), right = s && (q.z - s.z) * s.ux > (q.x - s.x) * s.uz ? -1 : 1; h = s ? Math.atan2(s.ux * right, s.uz * right) : 0; } // toward the cars that keep to its side
      // records that share a pole and look the same way are one stack
      const mate = at && beside(q.x, q.z, 0.01, (o) => o.v === 1 && way(h)(o));
      if (mate) { mate.plates = once([...mate.plates, ...plates]); continue; }
      const it = { t: 'signpost', x: q.x, z: q.z, h, v: at ? 1 : 0, plates }, k = here(q.x, q.z);
      items.push(it); byType.sign.add(q.x, q.z, 0); if (!hung.has(k)) hung.set(k, []); hung.get(k).push(it);
      if (!at) mine.add(q.x, q.z, SZ.signpost);
    }
  }
  /** may a rule put a t here, or do the records speak for the place? */
  const ruleOff = (t, x, z) => {
    if (!R) return false;
    if (t === 'hydrant') return R.covered('hydrants', x, z);
    if (t === 'pay') return R.covered('pay', x, z);
    if (t === 'sign' || t === 'blade') return R.covered('signs', x, z);
    return false;
  };

  // Try type t along a kerb: kerb point (kx, kz), along-kerb unit (ax, az), outward normal (nx, nz).
  // Returns the items placed (bins in pairs, paper boxes in a row, hoops in a run).
  function tryKerb(t, kx, kz, ax, az, nx, nz, seed) {
    if (tooClose(t, kx, kz) || ruleOff(t, kx, kz)) return null;
    const r = SZ[t], h = headingOf(nx, nz);
    const spot = kerbSpot(kx, kz, nx, nz, r, T.k0[t] ?? 0.45);
    if (!spot) return null;
    if (T.needFrontage.includes(t) && !frontage(spot.x, spot.z, nx, nz)) return null;
    add(t, spot.x, spot.z, t === 'hydrant' ? h + Math.PI : h, t === 'cabinet' ? (hash01(seed, 9) < 0.5 ? 0 : 1) : 0);
    return true;
  }

  // ---- junctions and their corners (ground.json street centre lines) ----------------------------
  const vmap = new Map();
  roads.forEach((r, ri) => {
    if (!isStreet(r)) return;
    const n = r.pts.length >> 1;
    for (let vi = 0; vi < n; vi++) {
      const key = Math.round(r.pts[vi * 2] * 2) * 100003 + Math.round(r.pts[vi * 2 + 1] * 2);
      let l = vmap.get(key);
      if (!l) vmap.set(key, (l = []));
      l.push([ri, vi]);
    }
  });
  const q = { x: 0, z: 0, dx: 0, dz: 0 };
  const junctions = [];
  for (const list of vmap.values()) {
    if (list.length < 2) continue;
    const [r0, v0] = list[0];
    const x0 = roads[r0].pts[v0 * 2], z0 = roads[r0].pts[v0 * 2 + 1];
    const arms = [];
    for (const [ri, vi] of list) {
      const p = roads[ri].pts, n = p.length >> 1;
      for (const dir of [-1, 1]) {
        if ((dir < 0 && vi === 0) || (dir > 0 && vi === n - 1)) continue;
        // point ~6 m along the road from the node, for a steady direction
        let acc = 0, px = p[vi * 2], pz = p[vi * 2 + 1], j = vi, tx = px, tz = pz;
        while (j + dir >= 0 && j + dir < n) {
          const nx = p[(j + dir) * 2], nz = p[(j + dir) * 2 + 1], L = Math.hypot(nx - px, nz - pz);
          if (acc + L >= 6) { const t = (6 - acc) / L; tx = px + (nx - px) * t; tz = pz + (nz - pz) * t; acc = 6; break; }
          acc += L; px = nx; pz = nz; j += dir; tx = px; tz = pz;
        }
        const dx = tx - x0, dz = tz - z0, L = Math.hypot(dx, dz);
        if (L < 2) continue;
        arms.push({ ri, ux: dx / L, uz: dz / L, hw: roads[ri].w / 2, main: MAIN.has(roads[ri].k), ang: Math.atan2(dz, dx) });
      }
    }
    if (arms.length < 2) continue;
    arms.sort((a, b) => a.ang - b.ang);
    const roadsHere = new Set(arms.map((a) => a.ri));
    if (arms.length === 2 && roadsHere.size === 1) continue;
    const corners = [];
    for (let i = 0; i < arms.length; i++) {
      const a1 = arms[i], a2 = arms[(i + 1) % arms.length];
      let gap = a2.ang - a1.ang;
      if (gap <= 0) gap += Math.PI * 2;
      const deg = (gap * 180) / Math.PI;
      if (deg < T.cornerMinDeg || deg > T.cornerMaxDeg) continue;
      corners.push({ a1, a2, sin: Math.sin(gap) });
    }
    if (!corners.length) continue;
    let sig = false;
    for (const it of net.intersections ?? []) if (it.signalized && (it.x - x0) ** 2 + (it.z - z0) ** 2 < 22 * 22) { sig = true; break; }
    junctions.push({ x: x0, z: z0, arms, corners, sig, main: arms.some((a) => a.main), id: junctions.length, nArms: arms.length });
  }

  /** The kerb point of corner c, d metres beyond the corner along arm `which` (1 or 2), with the
   *  along-kerb direction (away from the junction) and the outward normal (away from that arm). */
  function cornerKerb(j, c, which, d, out) {
    const a = which === 1 ? c.a1 : c.a2, o = which === 1 ? c.a2 : c.a1;
    const s = (o.hw + 0.4) / c.sin + d;
    // the normal of arm a that points to the other arm's side
    let nx = -a.uz, nz = a.ux;
    if (nx * o.ux + nz * o.uz < 0) { nx = -nx; nz = -nz; }
    out.x = j.x + a.ux * s + nx * a.hw; out.z = j.z + a.uz * s + nz * a.hw;
    out.ax = a.ux; out.az = a.uz; out.nx = nx; out.nz = nz; out.main = a.main;
    return out;
  }
  const ck = { x: 0, z: 0, ax: 0, az: 0, nx: 0, nz: 0, main: false };
  const DS = [2.5, 4, 5.5, 7, 9, 11.5];
  function tryCorner(t, j, c, seed) {
    for (let k = 0; k < DS.length; k++) {
      const which = hash01(seed, 31, k) < 0.5 ? 1 : 2;
      for (const w of [which, 3 - which]) {
        cornerKerb(j, c, w, DS[k], ck);
        if (tryKerb(t, ck.x, ck.z, ck.ax, ck.az, ck.nx, ck.nz, seed * 7 + k)) return true;
      }
    }
    return false;
  }
  const S = T.seed;
  // signal cabinets first (one per signalled junction), then the name blades (unsignalled), then
  // corner hydrants, bins, paper boxes and post boxes
  for (const j of junctions) {
    if (!j.sig) continue;
    const order = j.corners.map((c, i) => [hash01(S, j.id, i), c]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    for (const c of order) if (tryCorner('cabinet', j, c, j.id * 13 + 1)) break;
  }
  for (const j of junctions) {
    if (j.sig || (j.nArms < 3 && j.corners.length < 1)) continue;
    if (ruleOff('blade', j.x, j.z)) continue;   // recorded street-name plates
    const order = j.corners.map((c, i) => [hash01(S, j.id, 40 + i), c]).sort((a, b) => a[0] - b[0]).map((e) => e[1]);
    let done = false;
    for (const c of order) {
      if (done) break;
      if (byType.blade.near(j.x, j.z, T.gap.blade) || byType.bladeLamp.near(j.x, j.z, T.gap.blade)) break;
      // on a street lamp at this corner when there is one: blades on the pole
      const p0 = cornerKerb(j, c, 1, 0, ck);
      const cx = p0.x + p0.nx * 0.7, cz = p0.z + p0.nz * 0.7;
      let best = null, bd = T.bladeLampReach;
      for (const L of lampAt) { if (L[2] === 1) continue; const d = Math.hypot(L[0] - cx, L[1] - cz); if (d < bd) { bd = d; best = L; } }
      const a1 = Math.atan2(c.a1.ux, c.a1.uz), a2 = Math.atan2(c.a2.ux, c.a2.uz);
      if (best) { add('bladeLamp', best[0], best[1], 0, 0, { a1, a2 }); done = true; break; }
      for (const d of [1.2, 2.2, 3.4]) {
        for (const w of [1, 2]) {
          cornerKerb(j, c, w, d, ck);
          const spot = kerbSpot(ck.x, ck.z, ck.nx, ck.nz, SZ.blade, T.k0.blade);
          if (spot) { add('blade', spot.x, spot.z, headingOf(ck.nx, ck.nz), 0, { a1, a2 }); done = true; break; }
        }
        if (done) break;
      }
    }
  }
  const CP = T.corner;
  for (const j of junctions) {
    j.corners.forEach((c, i) => {
      const m = j.main && (c.a1.main || c.a2.main) ? 0 : 1, seed = S + j.id * 101 + i * 7;
      if (hash01(seed, 1) < CP.hydrant[m]) tryCorner('hydrant', j, c, seed + 1);
    });
  }

  // ---- Comm Ave parking strips: pay stations and parking sign posts -----------------------------
  const ls = { x: 0, z: 0, heading: 0 };
  (net.parking ?? []).forEach((pk, pi) => {
    const lane = net.lanes[pk.lane];
    if (!lane) return;
    const out = pk.offset + pk.width / 2;
    const kerbAt = (s) => {
      net.sampleLane(lane, s, ls);
      const dx = -Math.sin(ls.heading), dz = -Math.cos(ls.heading), nx = -dz, nz = dx; // right of travel
      return { x: ls.x + nx * out, z: ls.z + nz * out, ax: dx, az: dz, nx, nz };
    };
    const mid = kerbAt((pk.s0 + pk.s1) / 2);
    const spacing = mid.x < bridgeX ? T.pay.spacingWest : T.pay.spacingEast;
    for (let s = pk.s0 + 6 + hash01(S, pi, 61) * 10; s < pk.s1 - 4; s += spacing) {
      for (const nudge of [0, 3, -3, 6]) {
        const ss = s + nudge;
        if (ss < pk.s0 + 2 || ss > pk.s1 - 2) continue;
        const k = kerbAt(ss);
        if (tryKerb('pay', k.x, k.z, k.ax, k.az, k.nx, k.nz, pi * 31 + Math.round(ss))) break;
      }
    }
    // sign posts at each end of the strip (parking + no standing beyond) and between (parking)
    const signsAt = [[pk.s0 + 1.5, SF_SIGN.parkingEnd], [pk.s1 - 1.5, SF_SIGN.parkingEnd]];
    for (let s = pk.s0 + 30; s < pk.s1 - 20; s += 55) signsAt.push([s, SF_SIGN.parking]);
    for (const [s0, v] of signsAt) {
      for (const nudge of [0, 1.5, -1.5, 3]) {
        const ss = Math.min(pk.s1, Math.max(pk.s0, s0 + nudge));
        const k = kerbAt(ss);
        if (byType.sign.near(k.x, k.z, 8) || ruleOff('sign', k.x, k.z)) break;
        const spot = kerbSpot(k.x, k.z, k.nx, k.nz, SZ.sign, T.k0.sign);
        if (spot) { add('sign', spot.x, spot.z, headingOf(k.nx, k.nz), v); break; }
      }
    }
  });

  // ---- mid-block along every street kerb ------------------------------------------------------
  const AL = T.along;
  roads.forEach((r, ri) => {
    if (!isStreet(r)) return;
    const L = polyLen(r.pts);
    if (L < 20) return;
    const m = MAIN.has(r.k) ? 0 : 1;
    // ns: 1 no sidewalk either side, 2 none on the left, 3 none on the right
    const sides = r.ns === 1 ? [] : r.ns === 2 ? [-1] : r.ns === 3 ? [1] : [1, -1];
    for (const side of sides) {
      const plan = [['hydrant', AL.hydrant[m]], ['sign', AL.sign[m]], ['speed', AL.speed[m]]];
      plan.forEach(([t, spacing], ti) => {
        if (!spacing) return;
        for (let s = 10 + hash01(S, ri * 2 + (side > 0 ? 1 : 0), ti) * spacing; s < L - 10; s += spacing) {
          for (const nudge of [0, 4, -4, 8, -8]) {
            const ss = s + nudge;
            if (ss < 8 || ss > L - 8) continue;
            sampleAt(r.pts, ss, q);
            const nx = q.dz * side, nz = -q.dx * side;   // left normal times side
            const kx = q.x + nx * r.w / 2, kz = q.z + nz * r.w / 2;
            const seed = ri * 1009 + ti * 97 + Math.round(ss) * 3 + (side > 0 ? 1 : 0);
            if (t === 'sign' || t === 'speed') {
              if (ruleOff('sign', kx, kz)) break;
              if (byType.sign.near(kx, kz, t === 'speed' ? 60 : T.gap.sign)) break;
              const spot = kerbSpot(kx, kz, nx, nz, SZ.sign, T.k0.sign);
              if (spot) { add('sign', spot.x, spot.z, headingOf(nx, nz), t === 'speed' ? SF_SIGN.speed : SF_SIGN.parking); break; }
              continue;
            }
            if (tooClose(t, kx, kz)) break;
            if (tryKerb(t, kx, kz, q.dx, q.dz, nx, nz, seed)) break;
          }
        }
      });
    }
  });

  // ---- bollards where footpaths open onto a street's sidewalk ----------------------------------
  const BO = T.bollard;
  const streetSegs = new StreetFurnitureSegs(20);
  roads.forEach((r) => { if (isStreet(r)) streetSegs.addLine(r.pts, r.w / 2); });
  paths.forEach((p, pi) => {
    if (p.k !== 'f' || (p.l ?? 0) !== 0 || (p.w ?? 0) < BO.minPathW) return;
    const L = polyLen(p.pts);
    if (L < BO.minPathLen) return;
    for (const end of [0, 1]) {
      const n = p.pts.length >> 1, vi = end ? n - 1 : 0;
      const ex = p.pts[vi * 2], ez = p.pts[vi * 2 + 1];
      const kd = streetSegs.dist(ex, ez);           // metres beyond the nearest kerb
      if (kd < 0 || kd > 3.6) continue;
      // direction into the path, and the kerb direction there: roughly square to each other
      sampleAt(p.pts, end ? L - 3 : 3, q);
      let ux = q.x - ex, uz = q.z - ez; const ul = Math.hypot(ux, uz) || 1; ux /= ul; uz /= ul;
      const back = BO.kerbBack - kd;
      if (back > L * 0.4) continue;
      const bx = ex + ux * Math.max(0.4, back), bz = ez + uz * Math.max(0.4, back);
      if (streetSegs.dist(bx, bz) < BO.kerbBack - 0.6) continue;   // the path runs along the street
      if (onPlaza(bx, bz) && !onPlaza(ex, ez)) continue;
      const offs = [];
      for (let o = BO.firstOff; o <= p.w / 2 - 0.15; o += BO.spacing) offs.push(o, -o);
      if (offs.length < 2 || offs.length > 8) continue;
      const pts = offs.map((o) => [bx - uz * o, bz + ux * o]);
      if (!pts.every(([x, z]) => free(x, z, SZ.bollard, { walkOk: true, plazaOk: true }) && walkSegs.dist(x, z) > 0.55)) continue;
      for (const [x, z] of pts) add('bollard', x, z, Math.atan2(-ux, -uz), 0);
    }
  });

  // ---- and a row across the end of a driveway or an alley that leads nowhere (not at a wall, a street or in a car park) -------
  if (surface) {
    const lots = ground.areas?.parking ?? [], dead = driveEnds(surface.roads, surface.ways ?? surface.roads, (x, z) => surface.isRoad(x, z));
    const clear = (x, z) => surface.surfaceY(x, z) > -0.005 && surface.kerbDist(x, z) > 0.2 && !railSegs.hit(x, z, 1.8) && !crossSegs.hit(x, z, 0.1) && !bikeSegs.hit(x, z, 0.2) && !posts.near(x, z, 0.3) && !own.near(x, z, 0.3) && !mine.near(x, z, 0.4) && walkSegs.dist(x, z) > 0.35 && collision.isFree(x, z, 0.15);
    const under = (x, z) => collision.outlined?.(x, z) ?? false, inLot = (x, z) => lots.some((rings) => inRings(rings, x, z));
    const cars = (x, z) => (net.lanes ?? []).some((l) => { for (let i = 0, p = l.pts; i + 3 < p.length; i += 2) if (Math.abs(p[i] - x) + Math.abs(p[i + 1] - z) < 90 && segD2(x, z, p[i], p[i + 1], p[i + 2], p[i + 3]) < 1.7) return true; return false; });
    for (const e of dead) {
      if (e.x < B.minX + 6 || e.x > B.maxX - 6 || e.z < B.minZ + 6 || e.z > B.maxZ - 6 || inLot(e.x + e.ux, e.z + e.uz) || inLot(e.x - e.ux, e.z - e.uz)) continue;
      let on = true; for (let d = 0.4; d < 5 && on; d += 0.4) on = !surface.isRoad(e.x + e.ux * d, e.z + e.uz * d) && (d > 1.7 || collision.isFree(e.x + e.ux * d, e.z + e.uz * d, 0.3));
      if (!on || [0.5, 2, 4].some((d) => under(e.x + e.ux * d, e.z + e.uz * d))) continue; // (it goes on into a building: a garage)
      if (cars(e.x + e.ux * 1.2, e.z + e.uz * 1.2)) continue; // (cars go on there)
      const w = e.half - 0.2, n = Math.max(1, Math.ceil((2 * w) / 1.55)), row = []; for (let k = 0; k <= n; k++) { const o = -w + (2 * w * k) / n, x = e.x + e.ux * 0.35 - e.uz * o, z = e.z + e.uz * 0.35 + e.ux * o; if (clear(x, z)) row.push([x, z]); }
      if (row.length >= 2 && row.length >= n) for (const [x, z] of row) add('bollard', x, z, Math.atan2(-e.ux, -e.uz), 0);
    }
  }

  for (let i = items.length - 1; i >= 0; i--) if (onHojo(items[i].x, items[i].z, 0.6)) items.splice(i, 1); // (not on the hotel's deck and ramps; in place: the list carries more than its items)
  return items;
}

function toWorldLng(lng) { return toWorld(lng, 42.35); }

/** What src/people-places.js already put on the ground (racks, benches, docks, the repair station,
 *  planters, waiting spots), as discs to keep clear of. */
export function streetFurnitureAvoidList(places) {
  const out = [];
  if (!places) return out;
  for (const r of places.racks ?? []) out.push({ x: r.x, z: r.z, r: 0.5 });
  for (const b of places.benches ?? []) out.push({ x: b.x, z: b.z, r: 1.0 });
  for (const s of places.stations ?? []) out.push({ x: s.x, z: s.z, r: 0.5 });
  for (const p of places.planters ?? []) out.push({ x: p.x, z: p.z, r: Math.hypot(p.w ?? 1.4, p.l ?? 3) / 2 });
  const sp = places.spots;
  if (sp) for (let i = 0; i < sp.n; i++) out.push({ x: sp.x[i], z: sp.z[i], r: 0.3 });
  return out;
}

/** Collision footprint per solid type: half size along the kerb (local x), across it (local z), top. */
export const SF_SOLID = {
  pay: [0.17, 0.15, 1.5], cabinet: [0.5, 0.31, 1.62],
  ...Object.fromEntries(Object.entries(FURNITURE_TYPES).filter(([, d]) => Array.isArray(d.solid)).map(([t, d]) => [t, d.solid])),
};
/** Thin walls (src/collision.js addWalls) closing a rectangle round every solid item. */
export function streetFurnitureWalls(items) {
  const walls = [];
  for (const it of items) {
    const own = FURNITURE_TYPES[it.t]?.solid, s = typeof own === 'function' ? own(it) : SF_SOLID[it.t];
    if (!s) continue;
    const c = Math.cos(it.h), sn = Math.sin(it.h), z0 = s[3] ?? 0, y = (it.y ?? 0) - landY(it.x, it.z); // (above the ground there)
    const pts = [[-s[0], z0 - s[1]], [s[0], z0 - s[1]], [s[0], z0 + s[1]], [-s[0], z0 + s[1]]].map(([lx, lz]) => [it.x + lx * c + lz * sn, it.z - lx * sn + lz * c]);
    for (let k = 0; k < 4; k++) {
      const a = pts[k], b = pts[(k + 1) % 4];
      walls.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], base: y, top: y + s[2], name: it.t });
    }
  }
  return walls;
}
