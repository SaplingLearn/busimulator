// The raised ways: which bridges, flyovers, footbridges and stairs really stand above the ground,
// how high they are at every point, and where one can pass under them. Pure: no three.js, no DOM.
//
//   const D = createDecks(groundData)
//     D.legs            every leg: { id, kind, st: stations, length, open: [s0, s1] | null, ... }
//     D.groundY(x, z, y)   height of the ground a walker at height y stands on: the deck's or the
//                          ground's (0), whichever is nearer to y. y undefined: the deck, except beside
//                          a way that runs at ground level under it. 0 away from every deck.
//     D.sunkY(x, z, y)     the cutting's floor for the player, who can fly down there; NaN elsewhere
//     D.standY(x, z)       for things that are put somewhere: on the river bridge its deck, under a flyover the street
//     D.laneY(x, z, layer) the same for a vehicle on a lane of that OSM layer
//     D.arch(leg)          [s0, s1] of the bridge's arch
//     D.banked(x, z, pad)  in a flyover's ramp or the turnpike's viaduct where it is a bank?
//     D.over(x, z)         metres of clear height under the lowest deck there; Infinity when open sky
//     D.walls()            collision walls (src/collision.js addWalls)
//                          (all three add how low the ground itself lies there, src/land.js: `low` is the street's
//                          own profile, 0 on a sidewalk)
//     D.cut                the turnpike's cutting below the streets (cutting.js); its viaduct is a leg (viaduct.js)
//   markDecks(groundData)  sets `deck: true` on every road, path and rail that is drawn here instead of
//                          painted by src/ground.js, and takes out the trees that stand in the way
//
// WHY THE HEIGHTS ARE WHAT THEY ARE. The campus is modelled flat at y = 0; the parkway and the river path lie 1 to 3 m
// under it (src/land.js), the water about 1.2 m under the path (src/streets/river.js). In reality Commonwealth Avenue
// lies about as high as the deck of the river bridge. Here it is level with the campus, so the bridge climbs 6.6 m from
// it (ESTIMATE, 6 % on the south side, 8 % on the north). The footbridges leave from the campus and cross the parkway
// with the clear height a car needs; their stairs and ramps end on the ground that is there (LAND in a profile).
//
// A leg runs along `line` (or the points of `chain`), with a height profile and a cross-section that
// are both given at points of the map and interpolated along the leg. Lateral distance u is positive to
// the RIGHT of the direction of travel.

import { atOnce, eachOf } from '../baked.js';
import { DEEP, DIVIDE, clipWater, cuttingSteps } from './cutting.js';
import { PIKE_WAYS, grades, pikeSpecs } from './viaduct.js';
import { RIVER_WALL, landWalls, landY } from '../land.js';
import { behindRails } from './parkway-sides.js';
import { hojoTop, hojoWalls, hojoY } from '../hojo-grounds.js';
import { lineOf, way, wayIds } from './ways.js';

const LAND = 'land';                 // in a profile: as high as the ground there
export const KERB = 0.15;            // READ: city standard, 6 in
export const STEP = 3;               // metres between stations (a long even ramp: `step`)
/** What on() fills, with its numbers in place from the start: one that gets them later makes a new object of each. */
const place0 = () => ({ hit: false, s: 0.5, u: 0.5, top: 0.5, i: 0, t: 0.5, road: false, y: 0.5 });
const SMOOTH = 1e-6;
const SLIT = 0.15;                   // m: how far beyond its edge a deck still carries whoever comes from another beside it

// profile: [x, z, y]; sect: [x, z, L, rl, rr, R]: half widths of the deck and of its carriageway
const BRIDGE_SECT = [
  [-276.6, -97, 15.9, 9, 6.7, 11.6], [-275.1, -113, 15.8, 9, 6.6, 9.0], [-273, -134, 15.8, 9, 6.6, 9.0], [-271.9, -145, 11.6, 8.0, 6.1, 9.2],
  [-271, -154, 9.6, 6.6, 5.8, 9.4], [-248, -384, 9.6, 6.6, 5.8, 9.4], // MAP: rail to rail 12.4 m, walks 2.9 and 3.5
];
export const BRIDGE = { towers: [-241, -302.5], sideArch: [-315, -341], crest: 6.6, ribs: [-6.78, 5.98] }; // z of the masonry towers (LOOK: photographs); u of the arch ribs
/** The arch's two chords over the deck's height y at t (0 to 1) of its length. */
export const archChords = (y, t) => { const h = Math.max(0, 4 * t * (1 - t)); return { top: y + 0.5 + 9.7 * h, bot: y - 4.1 + 12.2 * h ** 0.86 }; };
const WALK_LEAST = 2.6;             // m of walk between the kerb and the parapet where the approach is wide

export const SPECS = [
  { id: 'bu-bridge', kind: 'bridge', chain: [['r', 342], ['r', 311]],
    profile: [[-276.6, -99, 0], [-267, -193, 5.5], [-262, -243, 6.4], [-258, -285, 6.6], [-255, -312, 5.8], [-247.6, -386.9, 0]],
    sect: BRIDGE_SECT, kerbs: 'r342', open: [[-268, -186], [-252, -342]], thick: 1.05, lanes: 'bridge', sidewalk: true,
    gaps: [[-1, -278, -181, 1.5], [1, -259, -180, 1.5]] },
  // the iron stairs down to the path along the parkway (READ: "iron stairs from Storrow Drive")
  { id: 'bu-stair-w', kind: 'stair', line: [[-277.85, -198.4], [-279.35, -182.6]], w: 2, profile: [[-277.8, -198.4, LAND], [-279.3, -182.6, 4.88]] },
  { id: 'bu-stair-w-top', kind: 'landing', line: [[-278.75, -182.65], [-279.0, -179.4]], w: 3.4, y: 4.88, endRail: true },
  { id: 'bu-stair-e', kind: 'stair', line: [[-256.75, -194.6], [-257.9, -182]], w: 1.9, profile: [[-256.7, -194.6, LAND], [-257.9, -182, 4.85]] },
  { id: 'bu-stair-e-top', kind: 'landing', line: [[-258.4, -182.05], [-258.7, -178.6]], w: 3, y: 4.85, endRail: true },

  { id: 'cg-main', kind: 'flyover', line: [[1244.79, 50], [1245.58, 224]], profile: [[1244.79, 50, 5.2], [1245.3, 150, 5.2], [1245.58, 224, -KERB]],
    half: 7.8, road: 7.35, open: [[1244.79, 50], [1245.4, 178]], thick: 1.15, lanes: 'two' },
  // on along the ramp to the parkway: down to 2 m where the flyover of the parkway passes over it, up again over the two ramps and the
  // westbound carriageway that cross under it (MAP: it is the bridge), over the river path, and down beside the parkway. Grades to 8 % (ESTIMATE)
  { id: 'cg-n', kind: 'flyover', layer: 2, chain: [['r', 286], ['r', 274], ['r', 271], ['r', 269]], straight: true,
    profile: [[1244.8, 53.5, 5.2], [1249.2, -34, 5.2], [1252.4, -98, 1.7], [1249.4, -125, 1.5], [1218, -153.4, 5.1], [1165, -153.5, 4.95], [1114, -128, 3.7], [1050.5, -94.6, LAND]],
    half: 4.5, road: 4.05, narrow: { from: [1139, -143], to: [1109, -125], half: 3.05 }, open: [[1244.8, 53.5], [1250.6, -62]], open2: [[1230.1, -148.3], [1108.9, -124.8]], thick: 0.9, step: 4.5, lanes: 'one' },
  { id: 'cg-in', kind: 'flyover', chain: [['r', 275], ['r', 273]], straight: true, profile: [[1263.4, -106, 0], [1225, -158, 5.2], [1190, -159, 5.15], [1175, -156, 5.05]],
    half: 3.05, road: 2.6, taper: 2.6, open: [[1235, -156], [1175, -156]], thick: 0.9, step: 4.5, lanes: 'one' },
  { id: 'cg-nw', kind: 'flyover', layer: 2, chain: [['r', 812, true], ['r', 813, true, 2]], profile: [[1244.8, 53.5, 5.2], [1236, -20, 5.2], [1190, -101.7, 0]],
    half: 4.5, road: 4.05, open: [[1244.8, 53.5], [1217, -58]], thick: 1.0, lanes: 'one' },
  { id: 'cg-w', kind: 'flyover', layer: 2, chain: [['r', 266, true], ['r', 758, true]], profile: [[1244.8, 53.5, 5.2], [1192.6, -71.4, 5.0], [1101.5, -82.9, 0]],
    half: 4.5, road: 4.05, open: [[1244.8, 53.5], [1147, -87.5]], thick: 1.0, lanes: 'one', taper: 2.6 },
  { id: 'cg-ne', kind: 'flyover', layer: 2, chain: [['r', 814], ['r', 272, false, 5]], profile: [[1244.8, 53.5, 5.2], [1264, -51, 5.0], [1307, -107.9, 0]],
    half: 4.5, road: 4.05, open: [[1244.8, 53.5], [1277, -76]], thick: 1.0, lanes: 'one', taper: 2.6 },
  { id: 'storrow-over', kind: 'flyover', chain: [['r', 267], ['r', 610], ['r', 268, false, 4]], straight: true,
    profile: [[1103, -83.6, 0], [1172, -108.7, 5], [1238, -124.4, 7], [1254, -127, 6.9], [1343, -139.8, 0]],
    half: 4.5, road: 4.05, open: [[1160, -104.6], [1291, -131.8]], thick: 1.0, step: 5, lanes: 'one' },
  // the parkway on the Cambridge side, over the traffic circle at the end of the river bridge (its two carriageways' middle line)
  { id: 'circle-over', kind: 'flyover', line: [[-414.7, -581.8], [-343.5, -528.2], [-232.4, -445.9], [-216.5, -436], [-193.7, -423.5], [-174.2, -415], [-151.6, -407], [-128.4, -400.4]],
    profile: [[-381, -556.4, -KERB], [-319, -510, 4.9], [-215, -435.2, 4.9], [-147, -405.7, -KERB]],
    half: 8.4, road: 7.95, open: [[-322, -512.3], [-213, -434.1]], thick: 1.0, lanes: 'two' },

  // the stairs-only footbridge on the chapel's axis (READ: stairs, no ramps; heights ESTIMATE)
  { id: 'chapel-foot', kind: 'footbridge', line: [[82.15, -173.6], [78.56, -152.55]], w: 2.2, y: 1.5, thick: 0.55 },
  { id: 'chapel-s', kind: 'stair', line: [[77.1, -141.9], [78.6, -152.8]], w: 2, profile: [[77.1, -141.9, 0], [78.6, -152.8, 1.5]] },
  // on the river side the upper flight passes over the cycle track (MAP), then turns to the water
  { id: 'chapel-n', kind: 'stair', line: [[82.65, -176.65], [82.1, -173.4]], w: 2, openAll: true, profile: [[82.65, -176.65, 0.1], [82.1, -173.4, 1.5]], thick: 0.4 },
  { id: 'chapel-land', kind: 'landing', line: [[81.6, -177.8], [83.85, -177.55]], w: 2.3, y: 0.1, thick: 0.4, openAll: true, endRail: true },
  { id: 'chapel-n-low', kind: 'stair', line: [[77.1, -178.3], [81.6, -177.8]], w: 2, profile: [[77.1, -178.3, LAND], [81.6, -177.8, 0.1]] },

  // Silber Way: a few steps and a platform on the campus side, a ramp folded once on the river side (MAP)
  { id: 'silber-foot', kind: 'footbridge', line: [[563.1, -120.8], [560.6, -91.6]], w: 2.6, y: 0.9, thick: 0.55, endRail: true },
  { id: 'silber-deck', kind: 'landing', line: [[561.6, -92.95], [571.6, -92.1]], w: 2.4, y: 0.9, thick: 0.55 },
  { id: 'silber-stair', kind: 'stair', line: [[585.6, -90.9], [571.6, -92.1]], w: 2.4, profile: [[585.6, -90.9, 0], [571.6, -92.1, 0.9]] },
  { id: 'silber-ramp-a', kind: 'footramp', line: [[563.8, -119.3], [577.4, -117.7]], w: 2.2, profile: [[563.8, -119.3, 0.9], [577.4, -117.7, -0.47]] },
  { id: 'silber-turn', kind: 'landing', line: [[577.1, -118.98], [579.6, -118.7]], w: 4.8, y: -0.47, endRail: true },
  { id: 'silber-ramp-b', kind: 'footramp', line: [[557.6, -122.45], [577.4, -120.15]], w: 2.2, profile: [[557.6, -122.45, LAND], [577.4, -120.15, -0.47]] },

  // the freight bridge: a single track on plate girders, closed to walkers
  { id: 'rail', kind: 'rail', chain: [['t', 0, false, 0, 4], ['t', 3, true], ['t', 11], ['t', 12], ['t', 57], ['t', 10, true]],
    profile: [[-480, -215, 0], [-345, -200.5, 3.4], [-301.9, -226.2, 3.5], [-177.7, -339.6, 3.5], [-110, -407, 0]],
    half: 2.7, road: 0, open: [[-335, -204.5], [-181, -336.5]], thick: 0.8, closed: true },
];

const hyp = Math.hypot;
// what is not painted on the ground any more: whole ways, with the legs above standing in for them
const PAINTED_HERE = ['r226', 'r3', 'r311', 'r286', 'r812', 'r266', 'r814', 'r610', 'r271', 'r273', 'p51', 'p358', 'p40', 'p2', 'p7', 'p437', 'p440', 'p29', 't3', 't10', 't11', 't12', 't57', ...PIKE_WAYS];
/** Does the map still have every way this rests on? If not, nothing is raised and tools/test_river.mjs fails. */
export const anchored = (g) => wayIds.every((id) => way(g, id) !== null);

export const markDecks = (g) => atOnce(markSteps(g));
/** The same, for inSteps() (src/baked.js). */
export function* markSteps(g) {
  if (!anchored(g)) return false;
  for (const id of PAINTED_HERE) way(g, id).deck = true;
  { // the freight track: level up to where its ramp begins, and only that is painted on the ground (the leg `rail` draws the rest)
    const t = way(g, 't0'), from = t.pts.slice(0, 10);
    if (!t.deck && Math.hypot(from[8] + 480, from[9] + 215) < 1) { t.deck = true; g.rails.push({ ...t, pts: from, deck: false }); }
  }
  way(g, 'r827').pts = [1245.8, 271.5, 1245.58, 224]; // what is left of the flyover's way at street level
  // track with real rails (src/streets/parkway.js): the painted ties go
  // the parkway's carriageways are 7.2 m, not the 8.1 m of the map's rule (docs/streets/river.md 3.1); the
  // river path is grey asphalt
  for (const r of g.roads) if (r.k === 'motorway' && r.w === 8.1) { r.w = 7.2; r.parkway = true; }
  for (const p of g.paths) if (p.k === 'c' && p.w >= 4 && p.pts[1] < -80) p.asphalt = true;
  g.rails.forEach((r) => { if (!r.deck && (r.l ?? 0) >= 0) r.track = true; });
  clipWater(g);
  yield;
  const D = yield* deckSteps(g), q = {};
  yield;
  const t = [], info = g.treeInfo && []; // (treeInfo[i] is the record of tree i: src/street-records.js)
  for (let i = 0; i < g.trees.length; i += 2) {
    if (!(i & 255)) yield;
    let hit = false;
    for (const l of D.legs) { D.on(l, g.trees[i], g.trees[i + 1], 1.2, q); if (q.hit) hit = true; }
    if (D.cut.open(g.trees[i], g.trees[i + 1], 1)) hit = true;
    if (!hit) { t.push(g.trees[i], g.trees[i + 1]); info?.push(g.treeInfo[i / 2]); }
  }
  yield;
  // the parkway's rails and stone wall: whose place is in them stands behind them
  const at = []; for (let i = 0; i < t.length; i += 2) at.push({ x: t[i], z: t[i + 1] });
  behindRails(g.roads, at, 0.45); behindRails(g.roads, g.cover?.trees ?? [], 0.45); yield; behindRails(g.roads, g.records?.lamps ?? [], 0.3); at.forEach((o, i) => { t[i * 2] = o.x; t[i * 2 + 1] = o.z; if (info?.[i]) Object.assign(info[i], o); });
  g.trees = t; if (info) g.treeInfo = info;
  // nor does anything of the city's records stand in the air over a cutting
  if (g.records) for (const k of ['trees', 'lamps', 'hydrants', 'signals', 'signs', 'pay', 'meters', 'bins', 'benches', 'racks', 'docks', 'postboxes', 'fountains', 'tables', 'busStops', 'catchBasins', 'pits']) { yield; g.records[k] = g.records[k]?.filter((o) => !D.cut.open(o.x, o.z, 0.4)); }
  yield;
  // The lists know a place on the plan and no height. A sign may stand on the river bridge, but never on stairs or a footbridge:
  // it stands on the ground beside them
  if (g.records) for (const k of ['signs', 'hydrants', 'bins', 'benches', 'racks']) yield* eachOf(g.records[k] ?? [], 32, (o) => beside(D, o));
  return true;
}
const SLIM = new Set(['stair', 'landing', 'footramp', 'footbridge']);
function beside(D, o, room = 0.45) {
  const q = {}, blocked = (x, z) => D.legs.some((l) => SLIM.has(l.kind) && D.on(l, x, z, room, q).hit);
  if (!blocked(o.x, o.z)) return;
  for (let r = 0.25; r < 4; r += 0.25) for (let k = 0; k < 16; k++) { const x = o.x + Math.cos(k * Math.PI / 8) * r, z = o.z + Math.sin(k * Math.PI / 8) * r; if (!blocked(x, z)) { o.x = x; o.z = z; return; } }
}

/** How far a street's line lies to the right of a point beside it (looking along its points); null past its ends. */
function aside(p, x, z) {
  let best = null;
  for (let i = 0; i + 3 < p.length; i += 2) {
    const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], L = hyp(ex, ez), t = ((x - p[i]) * ex + (z - p[i + 1]) * ez) / (L * L);
    if (t < -0.15 || t > 1.15) continue;
    const off = ((p[i] - x) * -ez + (p[i + 1] - z) * ex) / L; if (!best || Math.abs(off) < Math.abs(best.off)) best = { off };
  }
  return best;
}
/**
 * The true carriageway of the ways that a bridge carries from end to end, for tools/patch_ground.mjs: the city's kerb
 * lines stop at the abutment, the rails' own lines (BRIDGE_SECT) go on. shift: metres to the right of the map's line.
 */
export function deckRoads(g) {
  if (!anchored(g)) return [];
  return [{ road: way(g, 'r311'), row: BRIDGE_SECT[BRIDGE_SECT.length - 1] }].map(({ road, row: [, , , rl, rr] }) => ({ road, w: rl + rr, shift: (rr - rl) / 2 }));
}

/** Monotone cubic through (s, v) pairs: no overshoot at the crest. */
function curve(keys) {
  const n = keys.length;
  if (n === 1) return () => keys[0][1];
  const d = [], m = [];
  for (let i = 0; i + 1 < n; i++) d.push((keys[i + 1][1] - keys[i][1]) / (keys[i + 1][0] - keys[i][0]));
  for (let i = 0; i < n; i++) m.push(i === 0 ? (keys[0][1] < 0.01 ? d[0] * 0.8 : 0) : i === n - 1 ? (keys[i][1] < 0.01 ? d[n - 2] * 0.8 : 0) : d[i - 1] * d[i] <= 0 ? 0 : (2 * d[i - 1] * d[i]) / (d[i - 1] + d[i]));
  return (s) => {
    if (s <= keys[0][0]) return keys[0][1];
    if (s >= keys[n - 1][0]) return keys[n - 1][1];
    let i = 0; while (s > keys[i + 1][0]) i++;
    const h = keys[i + 1][0] - keys[i][0], t = (s - keys[i][0]) / h, a = t * t, b = a * t;
    return (2 * b - 3 * a + 1) * keys[i][1] + (b - 2 * a + t) * h * m[i] + (3 * a - 2 * b) * keys[i + 1][1] + (b - a) * h * m[i + 1];
  };
}
const linear = (keys) => (s) => { // linear between keys, flat beyond
  if (s <= keys[0][0]) return keys[0][1];
  for (let i = 0; i + 1 < keys.length; i++) if (s <= keys[i + 1][0]) return keys[i][1] + (keys[i + 1][1] - keys[i][1]) * ((s - keys[i][0]) / (keys[i + 1][0] - keys[i][0] || 1));
  return keys[keys.length - 1][1];
};

export const createDecks = (g) => atOnce(deckSteps(g));
/** The same, for inSteps() (src/baked.js). */
export function* deckSteps(g) {
  const legs = [], cut = yield* cuttingSteps(g);
  if (anchored(g)) for (const spec of [...SPECS, ...pikeSpecs(g)]) { legs.push(buildLeg(spec)); yield; }

  function buildLeg(spec) {
    let line = spec.line?.map((p) => [...p]);
    if (!line) {
      line = [];
      for (const [k, i, rev, take, from] of spec.chain) {
        const p = lineOf(way(g, k + i)), a = [];
        for (let j = 0; j < p.length; j += 2) a.push([p[j], p[j + 1]]);
        if (rev) a.reverse();
        const part = a.slice(from ?? 0, take ? take : undefined);
        for (const q of part) { const l = line[line.length - 1]; if (!l || hyp(l[0] - q[0], l[1] - q[1]) > 0.05) line.push(q); }
      }
    }
    const cum = [0];
    for (let i = 1; i < line.length; i++) cum.push(cum[i - 1] + hyp(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    let total = cum[cum.length - 1];
    const at = (s) => { let i = 0; while (i + 2 < line.length && s > cum[i + 1]) i++; const t = (s - cum[i]) / (cum[i + 1] - cum[i]); return [line[i][0] + (line[i + 1][0] - line[i][0]) * t, line[i][1] + (line[i + 1][1] - line[i][1]) * t]; };
    const project = (x, z) => {
      let best = Infinity, bs = 0;
      for (let i = 0; i + 1 < line.length; i++) {
        const ex = line[i + 1][0] - line[i][0], ez = line[i + 1][1] - line[i][1], L2 = ex * ex + ez * ez;
        const t = Math.max(0, Math.min(1, ((x - line[i][0]) * ex + (z - line[i][1]) * ez) / L2)), d = hyp(line[i][0] + ex * t - x, line[i][1] + ez * t - z);
        if (d < best) { best = d; bs = cum[i] + Math.sqrt(L2) * t; }
      }
      return bs;
    };
    const keys = spec.keys ?? (spec.profile ? spec.profile.map(([x, z, y]) => [project(x, z), y === LAND ? landY(x, z) : y]) : [[0, spec.y]]);
    const straight = spec.kind === 'stair' || spec.kind === 'footramp';
    const yOf = spec.keys || spec.straight ? grades(keys) : (straight ? linear : curve)(keys);
    let s0 = 0, s1 = total;
    if (spec.kind === 'bridge' || spec.kind === 'flyover' || spec.kind === 'rail') { if (keys[0][1] < 0.01) s0 = keys[0][0]; if (keys[keys.length - 1][1] < 0.01) s1 = keys[keys.length - 1][0]; }
    let sect = spec.wide;
    if (sect) { /* given: the turnpike (viaduct.js) */ } else if (spec.sect) {
      // the approach has the city's kerbs (tools/true_widths.mjs), wherever they lie beside this line
      const street = spec.kerbs && way(g, spec.kerbs), rows = spec.sect.map((r) => {
        if (!street?.kerb) return r;
        const i = aside(street.pts, r[0], r[1]); if (!i) return r;
        const rl = street.w / 2 - i.off, rr = street.w / 2 + i.off; return [r[0], r[1], Math.max(r[2], rl + WALK_LEAST), rl, rr, Math.max(r[5], rr + WALK_LEAST)];
      });
      const f = [0, 1, 2, 3].map((k) => linear(rows.map((r) => [project(r[0], r[1]), r[2 + k]])));
      sect = (s) => f.map((q) => q(s));
    } else if (spec.half) {
      const t0 = spec.taper ? spec.taper : spec.half; // the slip road it becomes is narrower
      const ds = linear([[s1 - 60, 0], [s1 - 10, 1]]);
      const to = spec.narrow && linear([[project(...spec.narrow.from), spec.half], [project(...spec.narrow.to), spec.narrow.half]]); // (where a slip road goes on narrower)
      sect = (s) => { const h = to ? to(s) : spec.taper ? spec.half + (t0 + 0.45 - spec.half) * ds(s) : spec.half, r = Math.max(0, h - (spec.half - spec.road)); return [h, r, r, h]; };
      if (spec.kind === 'rail') sect = () => [spec.half, 0, 0, spec.half];
    } else sect = () => [spec.w / 2, 0, 0, spec.w / 2];
    const n = Math.max(1, Math.ceil((s1 - s0) / (spec.step ?? STEP))), st = [];
    for (let k = 0; k <= n; k++) {
      const s = s0 + ((s1 - s0) * k) / n, p = at(s), e = Math.min(2, (s1 - s0) / 2), a = at(Math.max(0, s - e)), b = at(Math.min(total, s + e));
      const tx = b[0] - a[0], tz = b[1] - a[1], L = hyp(tx, tz) || 1, [l, rl, rr, r] = sect(s);
      st.push({ s: s - s0, x: p[0], z: p[1], tx: tx / L, tz: tz / L, nx: -tz / L, nz: tx / L, y: yOf(s), l, rl, rr, r });
    }
    // on a station, so that walls, faces and floors all change over at the same place
    const onto = (o) => { const q = typeof o === 'number' ? o : project(...o) - s0, d = (s1 - s0) / n; return Math.round(q / d) * d; }, open = spec.open ? spec.open.map(onto) : spec.kind === 'footbridge' || spec.openAll ? [-1, s1 - s0 + 1] : null, open2 = spec.open2?.map(onto) ?? null; // (open2: a leg that comes down between two bridges; the second is of layer 1)
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const q of st) { const w = Math.max(q.l, q.r) + 2; x0 = Math.min(x0, q.x - w); x1 = Math.max(x1, q.x + w); z0 = Math.min(z0, q.z - w); z1 = Math.max(z1, q.z + w); }
    return { ...spec, st, open, open2, length: s1 - s0, x0, x1, z0, z1, project: (x, z) => project(x, z) - s0, thick: spec.thick ?? 0.5 };
  }

  /** Where (x, z) lies on a leg: out.hit, s, u, y (of the surface there), st index. */
  function on(l, x, z, pad, out) {
    out.hit = false;
    if (x < l.x0 - pad || x > l.x1 + pad || z < l.z0 - pad || z > l.z1 + pad) return out;
    let best = Infinity;
    for (let i = 0; i + 1 < l.st.length; i++) {
      const a = l.st[i], b = l.st[i + 1], ex = b.x - a.x, ez = b.z - a.z, L2 = ex * ex + ez * ez;
      let t = ((x - a.x) * ex + (z - a.z) * ez) / L2;
      const slack = i === 0 || i === l.st.length - 2 ? SMOOTH : 0.4;
      if (t < (i === 0 ? -SMOOTH - pad / Math.sqrt(L2) : -slack) || t > (i === l.st.length - 2 ? 1 + SMOOTH + pad / Math.sqrt(L2) : 1 + slack)) continue;
      t = Math.max(0, Math.min(1, t));
      const dx = x - (a.x + ex * t), dz = z - (a.z + ez * t), u = dx * (a.nx + (b.nx - a.nx) * t) + dz * (a.nz + (b.nz - a.nz) * t), d = hyp(dx, dz);
      const L = a.l + (b.l - a.l) * t, R = a.r + (b.r - a.r) * t;
      if (u < -L - pad || u > R + pad || d >= best) continue;
      best = d;
      const rl = a.rl + (b.rl - a.rl) * t, rr = a.rr + (b.rr - a.rr) * t, Y = a.y + (b.y - a.y) * t;
      out.hit = true; out.s = a.s + (b.s - a.s) * t; out.u = u; out.top = Y; out.i = i; out.t = t;
      out.road = rl > 0 && u > -rl && u < rr;
      out.y = out.road && l.kind === 'bridge' ? Y - KERB : Y;
    }
    return out;
  }

  // where a height is asked for without knowing from where (somebody appears on the spot), the nearest
  // walking line decides: one that runs on a deck, or one that passes under it
  const lines = [];
  for (const f of g.paths ?? []) for (let i = 0; i + 3 < f.pts.length; i += 2) {
    const [ax, az, bx, bz] = f.pts.slice(i, i + 4);
    if (legs.some((l) => l.open && Math.max(ax, bx) > l.x0 && Math.min(ax, bx) < l.x1 && Math.max(az, bz) > l.z0 && Math.min(az, bz) < l.z1)) lines.push([ax, az, bx, bz, f.deck ? 1 : 0]);
  }
  const nearLow = (x, z) => {
    let up = 1e9, down = 1e9;
    for (const [ax, az, bx, bz, d] of lines) { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), e = hyp(ax + ex * t - x, az + ez * t - z); if (d) up = Math.min(up, e); else down = Math.min(down, e); }
    return down < 3 && down < up;
  };

  const q = place0(), walk = legs.filter((l) => !l.closed);
  // which of them can lie at a place at all, by squares: over most of the campus none does, and heights are asked for
  // hundreds of times a picture
  const SQ = 24, ROOM = SLIT + 3, NONE = [];
  /** (x, z) -> those of `list` that can lie there. */
  function bySquares(list) {
    let gx0 = Infinity, gx1 = -Infinity, gz0 = Infinity, gz1 = -Infinity;
    for (const l of list) { gx0 = Math.min(gx0, l.x0); gx1 = Math.max(gx1, l.x1); gz0 = Math.min(gz0, l.z0); gz1 = Math.max(gz1, l.z1); }
    const cols = list.length ? Math.ceil((gx1 - gx0 + 2 * SQ) / SQ) : 0, rows = list.length ? Math.ceil((gz1 - gz0 + 2 * SQ) / SQ) : 0, squares = new Array(cols * rows).fill(NONE);
    const col = (x) => Math.floor((x - gx0) / SQ) + 1, row = (z) => Math.floor((z - gz0) / SQ) + 1;
    for (const l of list) for (let i = 0; i + 1 < l.st.length; i++) {
      const a = l.st[i], b = l.st[i + 1], w = Math.max(a.l, b.l, a.r, b.r) + 0.4 * hyp(b.x - a.x, b.z - a.z) + ROOM; // (0.4: the slack of on())
      for (let r = Math.max(0, row(Math.min(a.z, b.z) - w)); r <= Math.min(rows - 1, row(Math.max(a.z, b.z) + w)); r++) for (let c = Math.max(0, col(Math.min(a.x, b.x) - w)); c <= Math.min(cols - 1, col(Math.max(a.x, b.x) + w)); c++) {
        const k = r * cols + c; if (squares[k] === NONE) squares[k] = [l]; else if (squares[k][squares[k].length - 1] !== l) squares[k].push(l);
      }
    }
    return (x, z) => { const c = col(x), r = row(z); return c >= 0 && r >= 0 && c < cols && r < rows ? squares[r * cols + c] : NONE; };
  }
  const legsAt = bySquares(walk), allAt = bySquares(legs);
  const isOpen = (l, s) => (l.open !== null && s > l.open[0] && s < l.open[1]) || (l.open2 !== null && s > l.open2[0] && s < l.open2[1]);
  const groundY = (x, z, y, low = 0) => { const g = low + landY(x, z), h = hojoY(x, z, y, g); return h === h ? h : overGround(x, z, y, g); }; // (the deck of the former hotel)
  function overGround(x, z, y, low) {
    const walk = legsAt(x, z); if (walk.length === 0) return low;
    let best = NaN, solid = NaN, bd = Infinity;
    for (let k = 0; k < walk.length; k++) {
      const l = walk[k];
      on(l, x, z, 0, q);
      if (!q.hit) continue;
      if (!isOpen(l, q.s)) { if (!(solid >= q.y)) solid = q.y; }
      const d = y === undefined ? -q.y : Math.abs(q.y - y);
      if (d < bd) { bd = d; best = q.y; }
    }
    if (y !== undefined && y > low + 1 && !(bd < 0.6)) { // up here, and no deck under the feet: a slit where two of them part
      for (let k = 0; k < walk.length; k++) { on(walk[k], x, z, SLIT, q); if (q.hit && Math.abs(q.y - y) < 0.6) return q.y; }
    }
    if (best !== best) return low;
    if (solid === solid) return y === undefined || !(best > solid) ? solid : Math.abs(best - y) < Math.abs(solid - y) ? best : solid;
    if (y === undefined) return nearLow(x, z) ? low : best;
    return Math.abs(y - low) < bd ? low : best;
  }
  /**
   * The floor of the cutting for somebody who can fly into it: over an opening the road or the tracks below, and once
   * down there also under the decks. NaN anywhere else, and for whoever stands on the viaduct above. (On foot nobody
   * gets in: its parapets are walls.)
   */
  function sunkY(x, z, y) {
    if (y === undefined || !(y < -1 ? cut.within(x, z) : cut.open(x, z))) return NaN;
    const c = cut.find(x, z); if (!c.in) return NaN;
    const f = !c.sec.pit && !c.sec.lanes && c.u > c.st.down.u + c.st.down.h + DIVIDE ? c.bed : c.y;
    for (let k = 0; k < walk.length; k++) if ((walk[k].pike || walk[k].slip) && on(walk[k], x, z, 0, q).hit && Math.abs(q.top - y) < Math.abs(f - y)) return NaN;
    return f;
  }
  /**
   * The height for a thing that stands at (x, z) and says nothing of its level (a sign, a hydrant, a bench): the
   * bridges people walk on; under a flyover the street, because nothing but its own lamps stands up there.
   */
  function standY(x, z, low = 0) {
    const h = hojoTop(x, z); if (h === h) return h;
    low += landY(x, z);
    const walk = legsAt(x, z);
    for (let k = 0; k < walk.length; k++) { if (walk[k].kind === 'flyover') continue; on(walk[k], x, z, 0, q); if (q.hit) return overGround(x, z, undefined, low); }
    return overGround(x, z, 0, low);
  }
  function laneY(x, z, layer, low = 0) {
    const deep = layer <= DEEP; if (deep) { const y = cut.floorY(x, z); if (y === y) return y; layer = 0; } // (before and after it, a road like any other; the turnpike goes up on its viaduct)
    const walk = legsAt(x, z);
    let top = NaN;
    for (let k = 0; k < walk.length; k++) {
      const l = walk[k];
      if (l.kind !== 'bridge' && l.kind !== 'flyover') continue;
      on(l, x, z, 0, q);
      if (q.hit && !(q.y <= top) && (layer >= (l.open2 && q.s > l.open2[0] ? 1 : l.layer ?? 1) || (deep && l.pike) || !isOpen(l, q.s))) top = q.y;
    }
    return top === top ? top : low + landY(x, z);
  }
  /** On the river side the viaduct's barrier begins a step outside the cutting's parapet: [the parapet's end, the barrier's]. */
  function pikeSeam() {
    const l = legs.find((m) => m.pike), w = cut.sections.find((c) => c.id === 'west'); if (!l || !w) return null;
    const p = l.st[0], u = p.r - 0.12; return [[...w.north[0]], [p.x + p.nx * u, p.z + p.nz * u]];
  }
  /** Is this in the solid part of a flyover's ramp, or on the turnpike where it stands on a bank (and not on columns)? */
  function banked(x, z, pad = 0) {
    for (const l of legs) if (l.kind === 'flyover' && on(l, x, z, pad, q).hit && !isOpen(l, q.s)) return true;
    return false;
  }
  function over(x, z) {
    const at = allAt(x, z); let h = Infinity;
    for (let k = 0; k < at.length; k++) { on(at[k], x, z, 0, q); if (q.hit) h = Math.min(h, q.top - at[k].thick - landY(x, z)); }
    return h;
  }

  /** Is this point of the map on another leg at about the same height? (then no parapet between them) */
  const o2 = place0();
  function joined(l, x, z, y, tol = 0.6) {
    for (const m of legs) { if (m === l || m.closed !== l.closed) continue; on(m, x, z, 0, o2); if (o2.hit && Math.abs(o2.top - y) < tol) return true; }
    return false;
  }
  /** The pieces of a station interval that leads onto another deck where that deck does not reach (its corner, the
   *  foot of a ramp beside it): nobody may step off there. [[from, to]] as fractions. */
  const HOLE = 12;
  function holes(l, a, b, w, side) {
    const out = []; let from = -1;
    for (let k = 0; k <= HOLE; k++) {
      const t = (k + 0.5) / HOLE, m = (p, q) => p + (q - p) * t, y = m(a.y, b.y), u = m(w(a), w(b)) + side * 0.12, nx = m(a.nx, b.nx), nz = m(a.nz, b.nz);
      const px = m(a.x, b.x) + nx * u, pz = m(a.z, b.z) + nz * u, hole = k < HOLE && y - landY(px, pz) > 1.5 && !joined(l, px, pz, y);
      if (hole && from < 0) from = k;
      if (!hole && from >= 0) { out.push([from / HOLE, k / HOLE]); from = -1; }
    }
    return out;
  }
  const between = (a, b, t) => { const o = { ...a }; for (const k of ['s', 'x', 'z', 'y', 'tx', 'tz', 'nx', 'nz', 'l', 'rl', 'rr', 'r']) o[k] = a[k] + (b[k] - a[k]) * t; return o; };
  /** Runs of a leg's edge that need a parapet: emit(k, side, a, b) for each station interval, or a piece of one. */
  function edges(l, emit) {
    for (const side of [-1, 1]) for (let i = 0; i + 1 < l.st.length; i++) {
      const a = l.st[i], b = l.st[i + 1], w = (p) => (side < 0 ? p.l : p.r) * side;
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, nx = (a.nx + b.nx) / 2, nz = (a.nz + b.nz) / 2, mu = (w(a) + w(b)) / 2, my = (a.y + b.y) / 2;
      if (joined(l, mx + nx * (mu + side * 0.25), mz + nz * (mu + side * 0.25), my) || joined(l, mx + nx * (mu - side * 0.3), mz + nz * (mu - side * 0.3), my, 0.3) && l.kind === 'flyover') { for (const [f, t] of holes(l, a, b, w, side)) emit(i, side, between(a, b, f), between(a, b, t), w); continue; }
      if (l.gaps?.some(([sd, x, z, h]) => sd === side && Math.abs(l.project(x, z) - (a.s + b.s) / 2) < h)) { for (const [f, t] of holes(l, a, b, w, side)) emit(i, side, between(a, b, f), between(a, b, t), w); continue; }
      emit(i, side, a, b, w);
    }
  }

  /** Where a flyover, a footbridge or a landing ends high up, the parts of that end nobody goes on from: [{ p, end, u0, u1 }]. */
  function shoulders(l) {
    const out = [];
    if (l.kind !== 'flyover' && l.kind !== 'footbridge' && l.kind !== 'landing') return out;
    for (const [p, end] of [[l.st[0], -1], [l.st[l.st.length - 1], 1]]) {
      if (p.y - landY(p.x, p.z) < 1 || (end > 0 && l.endRail)) continue;
      const n = Math.ceil((p.l + p.r) / 0.1); let from = null;
      for (let k = 0; k <= n; k++) {
        const u = -p.l + ((p.l + p.r) * (k + 0.5)) / n, free = k < n && !joined(l, p.x + p.nx * u + p.tx * end * 0.3, p.z + p.nz * u + p.tz * end * 0.3, p.y);
        if (free && from === null) from = u;
        if (!free && from !== null) { if (u - from > 0.3) out.push({ p, end, u0: from, u1: u }); from = null; }
      }
    }
    return out;
  }

  const RAIL_H = 1.3, GROUND = null; // GROUND, as a base: from the ground up
  function walls() {
    const W = [];
    // (true heights are given; the collision counts them from the ground there, see src/land.js. Where that jumps, at the
    // wall beside the parkway, a piece is cut small.)
    const add = (ax, az, bx, bz, base, top, name) => {
      const L = hyp(ax - bx, az - bz), p = landY(ax, az), q = landY(bx, bz), m = landY((ax + bx) / 2, (az + bz) / 2), lo = Math.min(p, q, m), hi = Math.max(p, q, m);
      if (hi - lo > 0.4 && L > 0.6) { const x = (ax + bx) / 2, z = (az + bz) / 2; add(ax, az, x, z, base, top, name); add(x, z, bx, bz, base, top, name); return; }
      const b = base === GROUND ? 0 : base - hi, t = top - lo; if (L > 0.05 && t > b) W.push({ ax, az, bx, bz, base: b, top: t, name });
    };
    for (const l of legs) {
      edges(l, (i, side, a, b, w) => {
        const sm = (a.s + b.s) / 2, u = (p) => w(p) - side * 0.12;
        const lo = Math.min(a.y, b.y), hi = Math.max(a.y, b.y), open = isOpen(l, sm);
        add(a.x + a.nx * u(a), a.z + a.nz * u(a), b.x + b.nx * u(b), b.z + b.nz * u(b), open ? lo - 0.3 : GROUND, hi + (l.closed ? 2 : RAIL_H), l.id);
      });
      for (const { p, end, u0, u1 } of shoulders(l)) { const e = -end * 0.12; add(p.x + p.nx * u0 + p.tx * e, p.z + p.nz * u0 + p.tz * e, p.x + p.nx * u1 + p.tx * e, p.z + p.nz * u1 + p.tz * e, p.y - 0.3, p.y + RAIL_H, l.id); }
      // a solid part under a side that joins another leg still closes the way from below
      for (const side of [-1, 1]) for (let i = 0; i + 1 < l.st.length; i++) {
        const a = l.st[i], b = l.st[i + 1], lo = Math.min(a.y, b.y);
        if (isOpen(l, (a.s + b.s) / 2) || lo - landY(a.x, a.z) < 1.9) continue;
        // (nothing beside it: a little before its face, where the ground on() gives already is the deck's)
        const m = (p) => (side < 0 ? -p.l : p.r), alone = !joined(l, (a.x + b.x) / 2 + a.nx * (m(a) + side * 0.3), (a.z + b.z) / 2 + a.nz * (m(a) + side * 0.3), 0, 99), u = (p) => m(p) + side * (alone ? 0.1 : -0.12);
        add(a.x + a.nx * u(a), a.z + a.nz * u(a), b.x + b.nx * u(b), b.z + b.nz * u(b), GROUND, lo - 0.6, `${l.id} foot`);
      }
      const across = (p, base, top, name) => add(p.x - p.nx * p.l, p.z - p.nz * p.l, p.x + p.nx * p.r, p.z + p.nz * p.r, base, top, name);
      if (l.open) for (const s of [...l.open, ...(l.open2 ?? [])]) if (s > 1 && s < l.length - 1) { const p = station(l, s); across(p, GROUND, p.y - 0.7, `${l.id} abutment`); }
      if (l.endRail) { const p = l.st[l.st.length - 1]; across(p, p.y - 0.4, p.y + RAIL_H, `${l.id} end`); if (!l.open) across(p, GROUND, p.y - 0.6, `${l.id} end foot`); }
      else if (l.kind === 'stair' || l.kind === 'footramp') { const hiEnd = l.st[0].y > l.st[l.st.length - 1].y ? l.st[0] : l.st[l.st.length - 1]; if (hiEnd.y - landY(hiEnd.x, hiEnd.z) > 1.9) across(hiEnd, GROUND, hiEnd.y - 0.6, `${l.id} foot`); } // (lower: who stands on it would run into it, his feet count from the ground)
      if (l.closed) for (const p of [station(l, 2), station(l, l.length - 2)]) across(p, GROUND, p.y + 2, `${l.id} gate`);
    }
    const seam = pikeSeam(); if (seam) add(...seam[0], ...seam[1], -1, 2.6, 'pike seam');
    for (const p of piers(legs)) for (let k = 0; k < 4; k++) {
      const c = p.box, n = (k + 1) % 4;
      add(c[k * 2], c[k * 2 + 1], c[n * 2], c[n * 2 + 1], p.foot === undefined ? GROUND : Math.min(-2, p.foot), p.top - 0.8, 'pier');
    }
    for (const w of landWalls()) if (w.name === RIVER_WALL) W.push(...underDecks(w)); else W.push(w);
    W.push(...hojoWalls());
    return W;
  }
  /**
   * The wall beside the parkway where a footbridge passes over it: a step out into the low ground, so that who is on the
   * bridge has it behind him while his feet count from the street, and under him when they count from the road.
   */
  function underDecks(w) {
    const L = hyp(w.bx - w.ax, w.bz - w.az), n = Math.max(1, Math.round(L / 0.4)), P = (t) => [w.ax + (w.bx - w.ax) * t, w.az + (w.bz - w.az) * t], out = [];
    let nx = -(w.bz - w.az) / L * 0.5, nz = (w.bx - w.ax) / L * 0.5; { const [x, z] = P(0.5); if (landY(x + nx, z + nz) > landY(x - nx, z - nz)) { nx = -nx; nz = -nz; } }
    const above = (t) => { const [x, z] = P(t); return legs.some((l) => { if (l.closed) return false; on(l, x, z, 0.4, q); return q.hit && isOpen(l, q.s); }); };
    const put = (a, b) => { if (hyp(a[0] - b[0], a[1] - b[1]) > 0.02) out.push({ ...w, ax: a[0], az: a[1], bx: b[0], bz: b[1] }); };
    let from = 0, was = above(0.5 / n);
    for (let k = 1; k <= n; k++) {
      const now = k < n ? above((k + 0.5) / n) : !was; if (now === was) continue;
      const a = P(from / n), b = P(k / n), d = (p) => [p[0] + nx, p[1] + nz];
      if (was) { put(a, d(a)); put(d(a), d(b)); put(d(b), b); } else put(a, b);
      from = k; was = now;
    }
    return out;
  }
  const station = (l, s) => {
    let i = 0; while (i + 2 < l.st.length && s > l.st[i + 1].s) i++;
    const a = l.st[i], b = l.st[i + 1], t = Math.max(0, Math.min(1, (s - a.s) / (b.s - a.s))), o = { s };
    for (const k of ['x', 'z', 'y', 'tx', 'tz', 'nx', 'nz', 'l', 'rl', 'rr', 'r']) o[k] = a[k] + (b[k] - a[k]) * t;
    return o;
  };

  // ---- piers: never on a road, a path or in front of a stair -------------------------------------
  const clearOfWays = (x, z, r) => {
    for (const f of [...g.roads, ...g.paths, ...g.rails]) {
      if (f.deck || (f.l ?? 0) > 1) continue;
      for (let i = 0; i + 3 < f.pts.length; i += 2) {
        const ax = f.pts[i], az = f.pts[i + 1], ex = f.pts[i + 2] - ax, ez = f.pts[i + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1)));
        if (hyp(ax + ex * t - x, az + ez * t - z) < f.w / 2 + r) return false;
      }
    }
    return true;
  };
  let pierList = null;
  function piers() {
    if (pierList) return pierList;
    pierList = [];
    const put = (l, s, hw, hl, kind, u = 0) => {
      const p = station(l, s), cx = p.x + p.nx * u, cz = p.z + p.nz * u, box = [];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) box.push(cx + p.nx * hw * a + p.tx * hl * b, cz + p.nz * hw * a + p.tz * hl * b);
      pierList.push({ leg: l, s, x: cx, z: cz, tx: p.tx, tz: p.tz, nx: p.nx, nz: p.nz, hw, hl, top: p.y - l.thick, kind, box });
    };
    for (const l of legs) {
      if (l.id === 'chapel-land') put(l, 1.6, 0.9, 0.16, 'foot');
      if (l.kind === 'bridge') { // a wall pier behind the parkway and the two masses the arch stands on
        for (const [z, hl] of [[-221.5, 0.8], [BRIDGE.towers[0], 1.7], [BRIDGE.towers[1], 1.7]]) put(l, l.project(-262 + (z + 243) * -0.1, z), 8.7, hl, hl > 1 ? 'mass' : 'wall');
        continue;
      }
      if (!l.open) continue;
      const [o0, o1] = l.open;
      if (l.pike) { // four columns under a cross beam every 26 m, each moved aside until it stands clear of tracks and roads (ESTIMATE)
        for (let s = o0 + 9; s < o1 - 8; s += 26) {
          let best = [];
          for (const d of [0, 3, -3, 6, -6]) {
            const p = station(l, s + d), us = [];
            for (const m of [-13.2, -4.6, 4.6, 13.2]) for (const e of [0, 1, -1, 2, -2, 3, -3]) {
              const u = m + e, x = p.x + p.nx * u, z = p.z + p.nz * u, c = cut.find(x, z, 2.5);
              if (Math.abs(u) > p.r - 2 || us.some((v) => Math.abs(v - u) < 5) || !clearOfWays(x, z, 0.85) || (c.in && c.sec.pit && Math.abs(c.u - c.l) < 1.2)) continue;
              us.push(u); break;
            }
            if (us.length > best.length) best = Object.assign(us, { s: s + d }); if (best.length === 4) break;
          }
          for (const u of best) { put(l, best.s, 0.55, 0.55, 'column', u); const e = pierList[pierList.length - 1], f = cut.bedY(e.x, e.z); if (f === f) e.foot = f - 0.2; }
        }
      } else if (l.slip) {
        for (let s = 70; s < o1 - 8; s += 26) { const p = station(l, s); if (!joined(l, p.x, p.z, p.y, 0.6) && clearOfWays(p.x, p.z, 0.9)) put(l, s, 0.7, 0.7, 'column', 0); }
      } else if (l.kind === 'flyover') {
        // two round columns under a cross beam every 22 m or so (ESTIMATE), moved along to stand clear
        const cols = l.half > 6 ? [-4.6, 4.6] : [-2.2, 2.2];
        for (const [a0, a1] of l.open2 ? [l.open, l.open2] : [l.open]) for (let s = a0 + 14; s < a1 - 8; s += 22) {
          for (const d of [0, 2, -2, 4, -4, 6, -6, 8, -8]) {
            const p = station(l, s + d);
            if (!cols.every((u) => clearOfWays(p.x + p.nx * u, p.z + p.nz * u, 1.0) && !legs.some((m) => { if (m === l) return false; on(m, p.x + p.nx * u, p.z + p.nz * u, 0.8, o2); return o2.hit && o2.top < p.y - 0.5; }))) continue;
            if (pierList.some((e) => hyp(e.x - p.x, e.z - p.z) < 7)) break;
            for (const u of cols) put(l, s + d, 0.5, 0.5, 'column', u);
            break;
          }
        }
      } else if (l.kind === 'footbridge') {
        if (l.id === 'silber-deck') put(l, 7.5, 0.9, 0.22, 'foot');
        else if (l.id === 'chapel-foot') { put(l, 1.2, 0.9, 0.22, 'foot'); put(l, l.length - 0.4, 0.9, 0.22, 'foot'); }
        else for (const s of [1.4, l.length - 1.4]) { const p = station(l, s); if (clearOfWays(p.x, p.z, 0.3)) put(l, s, 0.9, 0.22, 'foot'); }
      } else if (l.kind === 'rail') {
        for (const s of [l.project(-301, -227.5), l.project(-284.6, -241.4)]) put(l, s, 2.6, 0.9, 'masonry');
        for (const x of [-266, -248, -230, -212, -196]) { const s = l.project(x, -287.5 + (x + 234.4) * -0.92); put(l, s, 3.1, 1.25, 'masonry'); }
      }
    }
    return pierList;
  }

  /** Between which stations the arch stands. */
  const arch = (l) => [l.project(-262, BRIDGE.towers[0]), l.project(-255, BRIDGE.towers[1])];
  return { legs, cut, on, groundY, sunkY, standY, laneY, over, banked, pikeSeam, walls, edges, shoulders, joined, station, piers, isOpen, nearLow, arch };
}
