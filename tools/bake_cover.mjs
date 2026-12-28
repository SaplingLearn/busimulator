#!/usr/bin/env node
// What lies on the ground that the map says nothing about: behind the houses, beside the railway, in the courts.
// Writes public/data/cover.json (read by src/cover.js, drawn by src/ground.js).
//
//   npm run cover                          after ground, ground:patch, buildings, roadnet, records; offline
//   node tools/bake_cover.mjs --refresh    fetches the survey again first (tools/cover/survey.mjs)
//   node tools/bake_cover.mjs --check      how much of the ground is still bare, and whether the kinds agree with the survey
//   node tools/bake_cover.mjs --look file.ppm   the result as a picture, 1 px = 0.5 m
//
// The survey (MassGIS and NOAA, 2016, 1 m) only says paved, lawn, tree or earth. The game's own buildings, streets,
// paths and mapped areas always win: the survey is asked for what is left between them, and what it says
// there is read like this:
//   paved   narrow (under 6 m), enclosed or belonging to a college: slabs (court; small yards behind rows: brick).
//           Wide, or beside a driveway: asphalt (lot)
//   lawn    lawn
//   tree    not known what is under it. A crown over paving hides the tree's own bed; a wide one is a grove (wood)
//   earth   ballast and gravel
// And where the survey sees only asphalt, but nobody drives: the leftover land between the streets is lawn, and so is a
// strip between a car park and the sidewalk; paving that lies in the green and leads nowhere goes to the lawn.
// Outlines: the grid's steps are blurred, simplified, turned along the walls and streets near by and evened out as a
// gardener or paver would lay them (tools/cover/outline.mjs); each kind goes on for some metres under what lies over it,
// so that no gap can show.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchSurvey, readSurvey, scan } from './cover/survey.mjs';
import { areaOf, blur, inRing, nearest, open, outlines, pieces, simplify } from './cover/grid.mjs';
import { railFences, setStalls } from './cover/things.mjs';
import { createCutting } from '../src/streets/cutting.js';
import { plazaTrees } from './cover/plaza_trees.mjs';
import { setTrees } from './cover/trees.mjs';
import { lawnTrees } from './cover/lawn_trees.mjs';
import { slits } from './cover/slits.mjs';
import { tidy } from './cover/outline.mjs';
import { createSite } from './streets/site.mjs';
import { encodeCover, COVER_KINDS, TREE_PLACES } from '../src/cover.js';
import { inStuviLot } from '../src/stuvi-lot.js';
import { stuviZone } from '../src/stuvi-grounds.js';
import { metcalfZone } from '../src/metcalf-plaza.js'; // the same before the science center
import { comZone } from '../src/com-plaza.js';
import { gasZone } from '../src/gas-station.js'; // and at the service station
import { cdsZone } from '../src/cds-grounds.js'; // and at the computing building
import { inKcbLot, kcbZone } from '../src/kcb-grounds.js'; // the same at the Kenmore Classroom Building

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), OUT = path.join(ROOT, 'public/data/cover.json');
const argv = process.argv.slice(2), arg = (n) => (argv.includes(n) ? argv[argv.indexOf(n) + 1] ?? true : null);
const LOT = 1, COURT = 2, BRICK = 3, GRAVEL = 4, WOOD = 5, LAWN = 6;
const T = {
  under: 5,           // m that a kind goes on under what lies over it
  narrow: 1.0,        // m: half the width under which a strip of any kind goes to its neighbour
  wide: 3,            // m: half the width from which paving is a yard or lot, not a passage or forecourt
  yard: 420,          // m2: an enclosed yard up to this size is paved in slabs
  front: 7.5,         // m from a street: what a crown hides here is as what lies beside it (a street tree stands in the walk)
  fore: 22, stoop: 12, neck: 7, // m from a street and from a house: a forecourt, where it is open to other asphalt no wider than this
  skirt: 2, court: 5, // m: the strip of slabs along a house, beside a lot at least twice this wide
  scrap: 24,          // m2: a lawn up to this size that lies in asphalt is none
  gap: 0.8,           // m: half the width up to which a gap between two walks is no strip of its own
  bed: 1.75,          // m that a crown hangs out over the paving beside its bed
  grove: 260,         // m2: from this on the ground under trees is a grove's
  least: { [LOT]: 24, [COURT]: 14, [BRICK]: 14, [GRAVEL]: 30, [WOOD]: 30, [LAWN]: 20 }, // m2
  verge: 2.4,         // m: the lawn between a car park and the sidewalk
  lead: 12, bend: 26, stub: 20, // m: a path that ends in the green goes on this far to other paving, straight or bent; one no longer than this is left out
  scrap: 34,          // m2: a lawn no larger than this at the foot of a street door's steps is paved
  sliver: 1.2, island: 14, // m, m2: what is no paving between two walks no wider than this is paved; and what lies in the paving by itself up to this size
  round: { [WOOD]: 1.8, [LAWN]: 1.5 }, // m: how round their corners are
  even: { [LOT]: 0.9, [COURT]: 0.9, [BRICK]: 0.7, [GRAVEL]: 1.2, [WOOD]: 1.4, [LAWN]: 1.2 }, // m: how far the steps are blurred
  line: { [LOT]: 0.6, [COURT]: 0.6, [BRICK]: 0.4, [GRAVEL]: 1.1, [WOOD]: 0.9, [LAWN]: 0.62 }, // m: how far the outline may lie off
  turn: 22,           // degrees: an edge this near the way of the wall or street beside it is turned along it
};

if (argv.includes('--refresh')) await fetchSurvey(JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/ground.json'), 'utf8')).bounds, arg('--from'));
const t0 = performance.now(), say = (s) => console.log(`${((performance.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${s}`);
const g = readSurvey(), { w, h, step } = g, N = w * h, m2 = step * step, count = (f) => { let n = 0; for (let i = 0; i < N; i++) if (f(i)) n++; return Math.round(n * m2); };
const S = await createSite({ cover: false }), ground = S.ground;
say('survey and map read');

// ---- what the game has already ------------------------------------------------------------------------------
const HOUSE = 1, ROAD = 2, DRIVE = 3, WALK = 4, RAIL = 5, WATER = 6, HARD = 7, SOFT = 8, YARD = 9, PITCH = 10;
const own = new Uint8Array(N), street = new Uint8Array(N); // street: under a carriageway with a sidewalk
const put = (a, v) => (s, e, k) => a.fill(v, k * w + s, k * w + e + 1);
/** Quads and round joints of a line `half` metres wide to either side. */
function line(pts, half, fill, l = half, r = half) {
  for (let i = 0; i + 3 < pts.length; i += 2) {
    const [ax, az, bx, bz] = pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az); if (L < 1e-6) continue; const nx = (bz - az) / L, nz = -(bx - ax) / L;
    scan([[ax + nx * l, az + nz * l, bx + nx * l, bz + nz * l, bx - nx * r, bz - nz * r, ax - nx * r, az - nz * r]], g, fill);
    const R = Math.min(l, r); if (i) scan([Array.from({ length: 24 }, (_, k) => (k & 1 ? az : ax) + R * (k & 1 ? Math.sin((k - 1) * Math.PI / 12) : Math.cos(k * Math.PI / 12)))], g, fill);
  }
}
const A = ground.areas, ways = S.core.ways, lowered = new Set(['service', 'motorway', 'motorway_link']);
for (const p of A.water ?? []) scan(p, g, put(own, WATER));
{ const river = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/river.json'), 'utf8')); for (const p of river.polygons) scan([p.polygon.flatMap(([a, b]) => S.toWorld(a, b))], g, put(own, WATER)); }
for (const p of A.yard ?? []) scan(p, g, put(own, YARD));
for (const k of ['grass', 'wood', 'pitch']) for (const p of A[k] ?? []) scan(p, g, put(own, k === 'pitch' ? PITCH : SOFT));
for (const k of ['walk', 'parking', 'plaza']) for (const p of A[k] ?? []) scan(p, g, put(own, HARD));
ground.roads.forEach((r, i) => {
  if (r.deck || (r.l ?? 0) > 0) return; // (what stands above the ground covers none of it)
  const pts = ways[i].pts; if (!lowered.has(r.k)) { line(pts, r.w / 2 + 2.4, put(own, WALK), r.w / 2 + (r.ns === 1 || r.ns === 2 ? 0.4 : 2.4), r.w / 2 + (r.ns === 1 || r.ns === 3 ? 0.4 : 2.4)); line(pts, r.w / 2, put(street, 1)); }
});
for (const p of ground.paths) if ((p.l ?? 0) <= 0 && !p.deck) line(p.pts, p.w / 2, put(own, WALK));
ground.roads.forEach((r, i) => { if (!r.deck && (r.l ?? 0) <= 0) line(ways[i].pts, r.w / 2, put(own, r.k === 'service' ? DRIVE : ROAD)); });
for (const r of ground.rails) if ((r.l ?? 0) <= 0) line(r.pts, r.w / 2, put(own, RAIL));
// a street that crosses the turnpike or the railway at the level of the town (the avenue at the bridge): it and what lies along it
// is what one sees and walks on, not the road and the tracks far below
const over = new Uint8Array(N), aloft = ground.roads.map((r, i) => i).filter((i) => { const r = ground.roads[i]; return (r.l ?? 0) > 0 && !r.deck && !lowered.has(r.k); });
// (12 m on past both ends of the avenue's own pieces: the walk lies on the abutment there, the tracks still under it)
const past = (q, d) => { const n = q.length, e = (i, j) => { const x = q[i] - q[j], z = q[i + 1] - q[j + 1], l = Math.hypot(x, z) || 1; return [q[i] + x / l * d, q[i + 1] + z / l * d]; }; return [...e(0, 2), ...q, ...e(n - 2, n - 4)]; };
for (const i of aloft) line(ground.roads[i].k === 'primary' ? past(Array.from(ways[i].pts), 12) : ways[i].pts, ground.roads[i].w / 2 + T.front + 3, put(over, 1));
for (let i = 0; i < N; i++) if (over[i] && [ROAD, DRIVE, RAIL].includes(own[i]) && !street[i]) own[i] = 0;
for (const i of aloft) { const r = ground.roads[i], q = ways[i].pts; line(q, r.w / 2, put(street, 1)); line(q, r.w / 2, put(own, ROAD)); }
{ // houses: the outlines with their courts open, and what of the models stands outside them
  const F = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/building-footprints.json'), 'utf8'));
  for (const f of F) scan(f.rings.map((r) => r.flatMap(([a, b]) => S.toWorld(a, b))), g, put(own, HOUSE));
}
// round Student Village I everything is drawn from photographs (src/stuvi-grounds.js, src/stuvi-lot.js): paving, lawns, bays, trees
for (let i = 0; i < N; i++) if (!own[i]) { const x = g.x0 + ((i % w) + 0.5) * step, z = g.z0 + (Math.floor(i / w) + 0.5) * step; if (stuviZone(x, z) || inStuviLot(x, z) || metcalfZone(x, z) || comZone(x, z) || kcbZone(x, z) || cdsZone(x, z) || gasZone(x, z)) own[i] = HARD; }
const bare = (i) => own[i] === 0;
say(`the game's own ground: bare ${count(bare)} m2 of ${Math.round(N * m2)}`);

const cellAt = (x, z) => { const i = Math.floor((x - g.x0) / step), j = Math.floor((z - g.z0) / step); return i < 0 || j < 0 || i >= w || j >= h ? -1 : j * w + i; };
const SLAB = new Uint8Array(N); for (const k of ['walk', 'plaza']) for (const p of A[k] ?? []) scan(p, g, put(SLAB, 1)); // of HARD: what is no car park

// ---- what the survey says of the rest --------------------------------------------------------------------------------
const mask = (f) => { const o = new Uint8Array(N); for (let i = 0; i < N; i++) if (f(i)) o[i] = 1; return o; };
const label = new Uint8Array(N), toStreet = nearest(street, g).d2, near = (d2, i, r) => d2[i] <= (r / step) ** 2;
// under the trees: a bed or grove where it is wide enough once the crowns' overhang is taken off
say('nearest street');
const drives = nearest(mask((i) => own[i] === DRIVE), g).d2;
const paved = mask((i) => bare(i) && (g.kind[i] === 1 || g.kind[i] === 0 || g.kind[i] === 5 || (g.kind[i] === 3 && near(drives, i, 1.2))));
{
  const hard = nearest(mask((i) => paved[i] || own[i] === DRIVE || own[i] === HARD), g).d2, crown = mask((i) => bare(i) && g.kind[i] === 3 && !paved[i] && !near(hard, i, T.bed)), P = pieces(crown, g);
  for (let i = 0; i < N; i++) if (bare(i) && g.kind[i] === 3 && !paved[i]) { if (!crown[i] || near(toStreet, i, T.front)) continue; label[i] = P.list[P.id[i]].n * m2 >= T.grove ? WOOD : LAWN; }
}
// (bare earth in the strip along a street was a building site in the summer of the survey: it is paved like the walk beside it)
for (let i = 0; i < N; i++) if (bare(i) && !paved[i]) { if (g.kind[i] === 2) label[i] = LAWN; else if (g.kind[i] === 4) label[i] = near(toStreet, i, T.front) ? COURT : GRAVEL; }
say('under trees');
// paving: wide or narrow
{
  const hard = mask((i) => paved[i] || own[i] === DRIVE || own[i] === HARD), wide = open(hard, T.wide, g), P = pieces(mask((i) => wide[i] && paved[i]), g), touch = new Float32Array(P.list.length), college = new Float32Array(P.list.length), home = new Float32Array(P.list.length), front = new Float32Array(P.list.length), built = new Float32Array(P.list.length), green = new Float32Array(P.list.length), houses = nearest(mask((i) => own[i] === HOUSE), g).d2;
  for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) {
    const c = j * w + i, k = P.id[c]; if (k < 0) continue;
    if (g.use[c] === 4) college[k]++; if (g.use[c] === 2) home[k]++; if (near(toStreet, c, 9)) front[k]++; if (near(houses, c, 14)) built[k]++;
    for (const d of [c - 1, c + 1, c - w, c + w]) if (own[d] === DRIVE || (own[d] === HARD && P.id[d] < 0)) touch[k] += step; else if (own[d] === SOFT || own[d] === YARD || label[d] >= WOOD) green[k] += step;
  }
  const kindOf = P.list.map((p, k) => {
    const area = p.n * m2, rest = hash(p.x, p.z);
    if (touch[k] > 5) return LOT;
    if (area > 60 && built[k] < 0.15 * p.n) return area < 2500 && green[k] > 0.35 * Math.sqrt(area) * 4 ? GRAVEL : LOT; // paving far from any house, no way to it: trodden or driven ground among green, else asphalt
    if (area < T.yard) return home[k] > p.n / 2 && area < 180 && rest < 0.45 ? BRICK : COURT;
    return college[k] > p.n / 2 && area < 4000 ? COURT : LOT;
  });
  for (let i = 0; i < N; i++) if (paved[i]) label[i] = wide[i] ? kindOf[P.id[i]] : near(drives, i, 3.5) && !near(toStreet, i, 5) ? LOT : COURT;
}
{ // asphalt that comes round a house to its street side ends there: between a house and the walk lie slabs, where no driveway leads in
  const houses = nearest(mask((i) => own[i] === HOUSE), g).d2, P = pieces(mask((i) => paved[i] && label[i] === LOT && near(toStreet, i, T.fore) && near(houses, i, T.stoop)), g), way = new Uint8Array(P.list.length), join = new Float32Array(P.list.length); let m = 0;
  for (let i = w; i < N - w; i++) if (P.id[i] >= 0) for (const d of [i - 1, i + 1, i - w, i + w]) if (P.id[d] < 0 && label[d] === LOT) join[P.id[i]] += step;
  P.list.forEach((p, k) => { if (join[k] > T.neck && join[k] > 0.35 * Math.sqrt(p.n * m2)) way[k] = 1; }); // (the near part of a lot, no forecourt)
  for (let i = 0; i < N; i++) if (P.id[i] >= 0 && near(drives, i, 3)) way[P.id[i]] = 1;
  for (let i = 0; i < N; i++) if (P.id[i] >= 0 && !way[P.id[i]]) { label[i] = COURT; m++; if (argv.includes('--fore') && P.list[P.id[i]].n) { const q = P.list[P.id[i]]; if (q.n * m2 > 40) console.log('  forecourt', Math.round(q.x), Math.round(q.z), Math.round(q.n * m2), 'm2, open to asphalt', join[P.id[i]].toFixed(0), 'm'); q.n = 0; } }
  say(`forecourts: ${Math.round(m * m2)} m2 of slabs instead of asphalt`);
}
const FACADES = fs.readFileSync(path.join(ROOT, 'tools/interiors/facades.json'), 'utf8').split('\n').slice(1).filter((t) => t.trim()).map((t) => JSON.parse(t)); // (y there: north)
{ // the leftover land of the streets, where no way is mapped and no house stands: green, not asphalt
  const houses = nearest(mask((i) => own[i] === HOUSE), g).d2, roads = nearest(mask((i) => own[i] === ROAD || own[i] === RAIL), g).d2, was = label.slice();
  const M = open(mask((i) => paved[i] && label[i] === LOT && !near(drives, i, 1.1) && !near(roads, i, 2.4)), 1.6, g), P = pieces(M, g), land = new Float32Array(P.list.length), built = new Float32Array(P.list.length), way = new Float32Array(P.list.length);
  for (let i = 0; i < N; i++) { const k = P.id[i]; if (k < 0) continue; if (g.use[i] === 1 || g.use[i] === 5) land[k]++; if (near(houses, i, 9)) built[k]++; if (near(drives, i, 1.8)) way[k]++; }
  const yes = P.list.map((p, k) => (land[k] > 0.5 * p.n && built[k] < 0.3 * p.n) || (!way[k] && built[k] < 0.2 * p.n && p.n * m2 > 40));
  P.list.forEach((p, k) => { if (p.n * m2 > 250 && argv.includes('--lots')) console.log('  asphalt', Math.round(p.x), Math.round(p.z), Math.round(p.n * m2), 'm2, street land', (land[k] / p.n).toFixed(2), 'near houses', (built[k] / p.n).toFixed(2), 'beside a way', Math.round(way[k] * m2), yes[k] ? 'LAWN' : ''); });
  for (let i = 0; i < N; i++) if (P.id[i] >= 0 && yes[P.id[i]]) label[i] = LAWN;
  // what is left of it between the new lawn and the ways: too thin for anything but lawn, or part of the way
  const green = nearest(mask((i) => label[i] === LAWN && was[i] === LOT), g).d2; for (let i = 0; i < N; i++) if (paved[i] && label[i] === LOT && near(green, i, 1.6) && !near(drives, i, 0.6) && !near(roads, i, 1.6)) label[i] = LAWN;
  // a strip of lawn between a car park and the sidewalk; not at its mouth, and not where cars could not come in otherwise
  const walk = nearest(mask((i) => own[i] === WALK && near(toStreet, i, 7)), g).d2, lot = mask((i) => (paved[i] && label[i] === LOT) || own[i] === DRIVE || (own[i] === HARD && !SLAB[i])), deep = open(lot, 5.5, g), Q = pieces(mask((i) => lot[i] && label[i] !== LAWN), g), gate = new Uint8Array(Q.list.length);
  for (let i = 0; i < N; i++) if (Q.id[i] >= 0 && own[i] === DRIVE) gate[Q.id[i]] = 1;
  const V = open(mask((i) => paved[i] && label[i] === LOT && deep[i] && near(walk, i, T.verge) && !near(drives, i, 3) && !near(houses, i, 2.5) && gate[Q.id[i]]), 0.9, g), R = pieces(V, g); let strips = 0;
  for (let i = 0; i < N; i++) if (V[i] && R.list[R.id[i]].n * m2 > 14) { label[i] = LAWN; strips++; }
  say(`streets' leftover land: ${count((i) => was[i] === LOT && label[i] === LAWN) - Math.round(strips * m2)} m2 of lawn instead of asphalt, ${Math.round(strips * m2)} m2 along car parks`);
}
{ // asphalt squeezed in between two walks is walk; paving in the green that leads to no door and no way is lawn
  const O = open(mask((i) => (paved[i] && label[i] === LOT) || own[i] === DRIVE || own[i] === HARD), 1.2, g); for (let i = 0; i < N; i++) if (paved[i] && label[i] === LOT && !O[i] && !near(drives, i, 0.8)) label[i] = COURT;
  const P = pieces(mask((i) => paved[i] && label[i] && label[i] <= BRICK), g), hard = new Float32Array(P.list.length), soft = new Float32Array(P.list.length), door = new Uint8Array(P.list.length); let m = 0;
  for (let i = w; i < N - w; i++) { const k = P.id[i]; if (k >= 0) for (const d of [i - 1, i + 1, i - w, i + w]) if (P.id[d] !== k) { if (label[d] >= WOOD || own[d] === SOFT || own[d] === YARD || own[d] === PITCH) soft[k]++; else if (own[d] !== HOUSE) hard[k]++; } }
  for (const b of FACADES) for (const [x, y, nx, ny] of b.doors) for (const r of [0.6, 1.6]) { const c = cellAt(x + nx * r, -(y + ny * r)); if (c >= 0 && P.id[c] >= 0) door[P.id[c]] = 1; }
  const go = P.list.map((p, k) => p.n * m2 < 700 && !door[k] && soft[k] > 2.2 * hard[k]); for (let i = 0; i < N; i++) if (P.id[i] >= 0 && go[P.id[i]]) { label[i] = LAWN; m++; }
  say(`paving that leads nowhere: ${go.filter(Boolean).length} pieces, ${Math.round(m * m2)} m2, now lawn`);
}
{ // along the houses beside a wide lot runs a strip of slabs: no asphalt up to the wall. (An alley stays asphalt from wall to wall)
  const houses = nearest(mask((i) => own[i] === HOUSE), g).d2, wide = open(mask((i) => (paved[i] && label[i] === LOT) || own[i] === DRIVE || own[i] === HARD), T.court, g); let m = 0;
  for (let i = 0; i < N; i++) if (paved[i] && label[i] === LOT && wide[i] && near(houses, i, T.skirt) && !near(drives, i, 1)) { label[i] = COURT; m++; }
  say(`${Math.round(m * m2)} m2 of slabs along the houses beside wide lots`);
}
{ // from a door that looks at the street slabs lead to the sidewalk, and no scrap of lawn stays at the foot of its steps
  let doors = 0; const feet = new Uint8Array(N), way = (x, z, nx, nz, r, v) => cellAt(x + nx * r - nz * v, z + nz * r + nx * v);
  for (const b of FACADES) for (const [x, y, nx, ny] of b.doors) {
    let end = 0; for (let r = 0.5; r < 9 && !end; r += 0.5) { const c = way(x, -y, nx, -ny, r, 0); if (c < 0 || own[c] === HOUSE && r > 4 || own[c] === DRIVE || own[c] === ROAD) break; if (own[c] === WALK) end = r; }
    if (!end) continue; let cut = 0;
    for (let r = 0.25; r < end + 0.5; r += 0.25) for (let v = -0.9; v < 1; v += 0.3) { const c = way(x, -y, nx, -ny, r, v); if (c >= 0 && bare(c)) { feet[c] = 1; if (label[c] >= WOOD) { label[c] = COURT; cut = 1; } } }
    doors += cut;
  }
  const P = pieces(mask((i) => bare(i) && label[i] === LAWN), g), at = nearest(feet, g).d2, by = new Uint8Array(P.list.length); for (let i = 0; i < N; i++) if (P.id[i] >= 0 && near(at, i, 0.8)) by[P.id[i]] = 1;
  for (let i = 0; i < N; i++) if (P.id[i] >= 0 && by[P.id[i]] && P.list[P.id[i]].n * m2 < T.scrap) label[i] = COURT;
  say(`${doors} doors with slabs through the lawn to the sidewalk`);
}
{ // asphalt between the walk and the carriageway or cycle track, where no driveway goes over and no lot begins: slabs like the walk round it
  const P = pieces(mask((i) => paved[i] && label[i] === LOT && near(toStreet, i, T.front + 2)), g), way = new Uint8Array(P.list.length), join = new Float32Array(P.list.length); let m = 0;
  for (let i = w; i < N - w; i++) if (P.id[i] >= 0) { if (near(drives, i, 1.5)) way[P.id[i]] = 1; for (const d of [i - 1, i + 1, i - w, i + w]) if (P.id[d] < 0 && label[d] === LOT) join[P.id[i]] += step; }
  for (let i = 0; i < N; i++) { const k = P.id[i]; if (k >= 0 && !way[k] && join[k] <= T.neck) { label[i] = COURT; m++; } }
  say(`islands in the walk: ${Math.round(m * m2)} m2 of slabs instead of asphalt`);
}
for (let i = 0; i < N; i++) if (over[i] && bare(i)) label[i] = COURT; // (what the survey saw there is the cutting before the walks were made anew)
function hash(x, z) { const s = Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233) * 43758.5453; return s - Math.floor(s); }
say(`first reading: ${COVER_KINDS.map((k, i) => `${k} ${count((c) => label[c] === i + 1)}`).join(', ')}, open ${count((i) => bare(i) && !label[i])}`);

/** Every cell without a kind, and those of the kinds that `weak` picks, take that of the nearest that has one, within `reach` m. */
function fill(reach, weak = null) { const src = mask((i) => label[i] && !weak?.(i)), { d2, at } = nearest(src, g), m = (reach / step) ** 2, old = label.slice(); for (let i = 0; i < N; i++) if (!src[i]) label[i] = d2[i] <= m && at[i] >= 0 ? old[at[i]] : 0; }
// strips too thin to be anything, and crumbs: to their neighbour, each kind held against itself and the hard edges beside it
for (let round = 0; round < 2; round++) {
  const thin = new Uint8Array(N);
  for (let k = 1; k <= 6; k++) {
    const same = (i) => label[i] === k, also = k <= BRICK ? (i) => label[i] && label[i] <= BRICK || own[i] === DRIVE || own[i] === HARD || own[i] === WALK : k === LAWN ? (i) => own[i] === YARD || own[i] === SOFT || own[i] === PITCH || label[i] === WOOD : k === GRAVEL ? (i) => own[i] === RAIL : (i) => label[i] === LAWN || own[i] === YARD || own[i] === SOFT || own[i] === PITCH;
    const M = mask((i) => same(i) || also(i)), O = open(M, k <= BRICK ? 0.7 : T.narrow, g); for (let i = 0; i < N; i++) if (same(i) && !O[i]) thin[i] = 1;
  }
  fill(60, (i) => thin[i]); for (let i = 0; i < N; i++) if (!bare(i)) label[i] = 0;
  const P = pieces(label, g), small = P.list.map((p) => p.n * m2 < T.least[p.value]);
  fill(60, (i) => P.id[i] >= 0 && small[P.id[i]]); for (let i = 0; i < N; i++) if (!bare(i)) label[i] = 0;
}
{ // a scrap of lawn at the edge of a car park or drive, no bed with a kerb of its own: what a crown left over in the survey
  const P = pieces(mask((i) => label[i] === LAWN), g), dark = new Float32Array(P.list.length), rim = new Float32Array(P.list.length); let m = 0;
  for (let i = w; i < N - w; i++) if (P.id[i] >= 0) for (const d of [i - 1, i + 1, i - w, i + w]) if (P.id[d] < 0) { rim[P.id[i]]++; if (label[d] === LOT || own[d] === DRIVE) dark[P.id[i]]++; }
  for (let i = 0; i < N; i++) { const k = P.id[i]; if (k >= 0 && P.list[k].n * m2 < T.scrap && dark[k] > 0.5 * rim[k]) { label[i] = LOT; m++; } }
  say(`scraps of lawn on asphalt: ${Math.round(m * m2)} m2`);
}
{ // the gap between two walks that lie side by side is paved like them: no green or black stripe along the slabs
  const wide = nearest(mask((i) => own[i] === WALK), g).d2, shut = nearest(mask((i) => !near(wide, i, T.gap)), g).d2; let m = 0;
  for (let i = 0; i < N; i++) if (bare(i) && label[i] && label[i] !== COURT && !near(shut, i, T.gap)) { label[i] = COURT; m++; }
  say(`gaps between walks: ${Math.round(m * m2)} m2 of slabs`);
}
const seen = label.slice();
say(`evened out:    ${COVER_KINDS.map((k, i) => `${k} ${count((c) => label[c] === i + 1)}`).join(', ')}, open ${count((i) => bare(i) && !label[i])}`);
fill(T.under); // on under houses, streets and mapped ground

// ---- outlines -------------------------------------------------------------------------------------------------------
const CELL = 12, lines = new Map(); // the walls and ways that an edge may run along
const addLine = (ax, az, bx, bz, weight) => { const L = Math.hypot(bx - ax, bz - az); if (L < 2) return; const s = [ax, az, bx, bz, L * weight, Math.atan2(bz - az, bx - ax)]; for (let i = Math.floor((Math.min(ax, bx) - 10) / CELL); i <= Math.floor((Math.max(ax, bx) + 10) / CELL); i++) for (let j = Math.floor((Math.min(az, bz) - 10) / CELL); j <= Math.floor((Math.max(az, bz) + 10) / CELL); j++) { const k = i * 100003 + j; if (!lines.has(k)) lines.set(k, []); lines.get(k).push(s); } };
for (const f of JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/building-footprints.json'), 'utf8'))) for (const r of f.rings) { const p = r.map(([a, b]) => S.toWorld(a, b)); p.forEach((q, i) => { const e = p[(i + 1) % p.length]; addLine(...q, ...e, 1); }); }
for (const r of ground.roads) for (let i = 0; i + 3 < r.pts.length; i += 2) addLine(...r.pts.slice(i, i + 4), 0.8);
for (const r of [...ground.paths, ...ground.rails]) for (let i = 0; i + 3 < r.pts.length; i += 2) addLine(...r.pts.slice(i, i + 4), 0.4);
/** The way of what stands or runs beside (x, z), radians, or null. */
function wayAt(x, z, dir) {
  let best = null, most = 0;
  for (const s of lines.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) ?? []) {
    const ex = s[2] - s[0], ez = s[3] - s[1], t = Math.max(0, Math.min(1, ((x - s[0]) * ex + (z - s[1]) * ez) / (ex * ex + ez * ez))), d = Math.hypot(x - s[0] - ex * t, z - s[1] - ez * t); if (d > 10) continue;
    let turn = (dir - s[5]) % (Math.PI / 2); if (turn > Math.PI / 4) turn -= Math.PI / 2; if (turn < -Math.PI / 4) turn += Math.PI / 2;
    if (Math.abs(turn) > (T.turn * Math.PI) / 180) continue;
    const q = Math.min(20, s[4]) / (1 + d); if (q > most) { most = q; best = dir - turn; }
  }
  return best;
}
const MAIN = /^(primary|secondary|tertiary|trunk)/, lineNear = (p, x, z, r) => { for (let i = 0; i + 3 < p.length; i += 2) { const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * ex + (z - p[i + 1]) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(x - p[i] - ex * t, z - p[i + 1] - ez * t) < r) return true; } return false; };
const open_ = nearest(mask((i) => seen[i]), g).d2, hidden = (x, z) => { const c = cellAt(x, z); return c < 0 || open_[c] * m2 > 0.64; };
/** m that an outline may lie off here: more where nothing of it shows, but never so far that it would come out beside what covers it. */
const slack = (x, z, k) => { const c = cellAt(x, z); return c < 0 ? 3 : Math.max(T.line[k], Math.min(3, 0.8 * Math.sqrt(open_[c]) * step)); };
const areas = {};
let points = 0;
for (let k = 1; k <= 6; k++) {
  // each lies a little under the next, which is drawn over it: no gap between two outlines
  const over = nearest(mask((i) => label[i] === k), g).d2, M = mask((i) => label[i] === k || (label[i] > k && over[i] * m2 < 2.5)), rings = outlines(blur(M, T.even[k], g), 0.5, g);
  const list = rings.map((r) => tidy(simplify(simplify(r, (x, z) => slack(x, z, k)), () => 0.15), { wayAt, hidden, round: T.round[k] ?? 0 })).filter((r) => r.length >= 6 && Math.abs(areaOf(r)) >= T.least[k] * 0.8);
  const outer = list.filter((r) => areaOf(r) > 0).map((r) => [r]), holes = list.filter((r) => areaOf(r) < 0);
  outer.sort((a, b) => areaOf(a[0]) - areaOf(b[0])); // a hole belongs to the smallest that holds it
  for (const q of holes) {
    let shows = false; scan([q], g, (s, e, row) => { for (let i = row * w + s; i <= row * w + e && !shows; i++) if (seen[i] && seen[i] !== k) shows = true; }); // where only houses and streets are: no hole
    if (shows) outer.find((p) => inRing(p[0], q[0], q[1]) && Math.abs(areaOf(q)) < areaOf(p[0]))?.push(q);
  }
  // what is hidden wholly goes
  areas[COVER_KINDS[k - 1]] = outer.filter((p) => { let n = 0; scan(p, g, (s, e, row) => { for (let i = row * w + s; i <= row * w + e; i++) if (seen[i] === k) n++; }); return n * m2 >= T.least[k] * 0.5; });
  points += areas[COVER_KINDS[k - 1]].reduce((a, p) => a + p.reduce((b, r) => b + r.length / 2, 0), 0);
}
say(`outlines: ${Object.entries(areas).map(([k, l]) => `${k} ${l.length}`).join(', ')}; ${points} corners`);

// where a lawn or a bed ends at paving, in the open
const edges = [];
for (const k of [WOOD, LAWN]) areas[COVER_KINDS[k - 1]].forEach((p, a) => p.forEach((r, q) => {
  const n = r.length / 2, side = areaOf(r) > 0 === (q === 0) ? 1 : -1, on = [];
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, ax = r[i * 2], az = r[i * 2 + 1], dx = r[j * 2] - ax, dz = r[j * 2 + 1] - az, L = Math.hypot(dx, dz) || 1; let good = 0, tried = 0;
    for (let t = Math.min(0.7, L / 2); t < L; t += 1.4) { tried++; const x = ax + (dx * t) / L, z = az + (dz * t) / L, o = 0.7 * side, at = (s) => cellAt(x + ((dz * s) / L) * o, z - ((dx * s) / L) * o), out = at(1), in_ = at(-1), mid = cellAt(x, z); if (mid >= 0 && out >= 0 && in_ >= 0 && bare(mid) && seen[in_] === k && ((seen[out] && seen[out] <= BRICK) || own[out] === DRIVE || own[out] === HARD || own[out] === WALK)) good++; }
    on.push(tried > 0 && good >= tried * 0.6);
  }
  let i = on.indexOf(false); if (i < 0) { edges.push(k - 1, a, q, 0, n); return; }
  for (let c = 0; c < n;) { const s = (i + c) % n; if (!on[s]) { c++; continue; } let m = 0; while (c + m < n && on[(s + m) % n]) m++; edges.push(k - 1, a, q, s, m); c += m; }
}));
say(`${edges.length / 5} edges between green and paving`);

// bays in the lots (cars: src/traffic.js), the fence along the railway
const parking = new Uint8Array(N); for (const p of A.parking ?? []) scan(p, g, put(parking, 1));
const lotAt = (x, z) => { if (inStuviLot(x, z) || inKcbLot(x, z) || kcbZone(x, z) || cdsZone(x, z) || gasZone(x, z)) return false; const c = cellAt(x, z); return c >= 0 && ((bare(c) && label[c] === LOT) || (own[c] === HARD && parking[c] === 1)); }, wayAt_ = (x, z) => { const c = cellAt(x, z); return c >= 0 && own[c] === DRIVE; };
const lots = [];
{
  const M = mask((i) => (bare(i) && label[i] === LOT) || own[i] === DRIVE || (own[i] === HARD && parking[i])), W = open(M, 8.5, g), P = pieces(mask((i) => W[i] && bare(i) && label[i] === LOT && !near(toStreet, i, 3)), g), row = new Float32Array(P.list.length), stony = new Float32Array(P.list.length), gate = new Float32Array(P.list.length), far = new Float32Array(P.list.length), rail = nearest(mask((i) => label[i] === GRAVEL && bare(i)), g).d2;
  for (let i = 0; i < N; i++) { const k = P.id[i]; if (k < 0) continue; if (g.use[i] === 1) row[k]++; if (near(rail, i, 6)) stony[k]++; if (near(drives, i, 1.5) || near(toStreet, i, 5)) gate[k]++; const p = P.list[k]; far[k] = Math.max(far[k], Math.hypot(g.x0 + ((i % w) + 0.5) * step - p.x, g.z0 + (Math.floor(i / w) + 0.5) * step - p.z)); }
  P.list.forEach((p, k) => {
    if (p.n * m2 < 260 || gate[k] * m2 < 6 || // (no way in)
       row[k] > p.n * 0.5 || stony[k] > p.n * 0.12) return;
    let dir = 0, long = 0; for (const q of areas.lot) if (inRing(q[0], g.x0 + ((p.first % w) + 0.5) * step, g.z0 + (Math.floor(p.first / w) + 0.5) * step)) q[0].forEach((_, i, r) => { if (i & 1) return; const j = (i + 2) % r.length, L = Math.hypot(r[j] - r[i], r[j + 1] - r[i + 1]); if (L > long) { long = L; dir = Math.atan2(r[j + 1] - r[i + 1], r[j] - r[i]); } });
    lots.push({ x: p.x, z: p.z, dir, r: far[k] + 2 });
  });
}
const { stalls, mapped } = setStalls({ S, isLot: lotAt, isWay: wayAt_, lots });
say(`${stalls.length} parking bays, ${mapped} beside mapped aisles, the others in ${lots.length} lots without`);
const inStreet = (r) => { let n = 0, on = 0; for (let i = 0; i + 3 < r.pts.length; i += 2) for (const t of [0.25, 0.75]) { n++; if (ground.roads.some((q) => MAIN.test(q.k) && (q.l ?? 0) === 0 && lineNear(q.pts, r.pts[i] + (r.pts[i + 2] - r.pts[i]) * t, r.pts[i + 1] + (r.pts[i + 3] - r.pts[i + 1]) * t, 13))) on++; } return on > n * 0.6; };
const railway = new Uint8Array(N); for (const r of ground.rails) if ((r.l ?? 0) <= 0 && !inStreet(r)) line(r.pts, 9, put(railway, 1));
const fences = railFences({
  rings: areas.gravel.filter((p) => { let n = 0; scan(p, g, (s, e, row) => { for (let i = row * w + s; i <= row * w + e; i++) n += railway[i]; }); return n * m2 > 150; }).flat().map((r) => simplify(r, () => 1.6)),
  open: (ox, oz, x, z) => { const o = cellAt(ox, oz), c = cellAt(x, z); return o >= 0 && c >= 0 && (bare(o) ? seen[o] && seen[o] !== GRAVEL : [DRIVE, WALK, HARD, SOFT, YARD, PITCH].includes(own[o])) && (bare(c) || own[c] === own[o]) && !near(toStreet, c, T.front); }, // (a street has its own railing, and no fence stands across a walk)
});
say(`${fences.length} fences along the railway, ${Math.round(fences.reduce((a, f) => { for (let i = 2; i < f.length; i += 2) a += Math.hypot(f[i] - f[i - 2], f[i + 1] - f[i - 1]); return a; }, 0))} m`);
const trees = setTrees({ g, own, seen, S, code: { HOUSE, ROAD, DRIVE, WALK, RAIL, WATER, HARD, SOFT, YARD, PITCH, WOOD }, green: (k) => k >= WOOD });
say(`${trees.length} trees where the survey sees crowns: ${TREE_PLACES.map((n) => `${n} ${trees.filter((t) => t.place === n).length}`).join(', ')}`);

// ---- held against the survey, as it will be drawn ------------------------------------------------------------------------
const drawn = new Uint8Array(N);
COVER_KINDS.forEach((k, i) => { for (const p of areas[k]) scan(p, g, put(drawn, i + 1)); });
// slivers of green, asphalt or gravel between two walks, narrower than a mower: paved across, whoever's they are
const seams = [], stubs = [];
{
  // (a gap may be narrower than a cell: the walks are taken `thin` narrower on each side, and the gaps wider by as much)
  const thin = 0.35, core = new Uint8Array(N), slim = (pts, l, r) => line(pts, 0, put(core, 1), l - thin, r - thin);
  ground.roads.forEach((r, i) => { if (!r.deck && !((r.l ?? 0) > 0) && !lowered.has(r.k)) slim(ways[i].pts, r.w / 2 + (r.ns === 1 || r.ns === 2 ? 0.4 : 2.4), r.w / 2 + (r.ns === 1 || r.ns === 3 ? 0.4 : 2.4)); });
  for (const p of ground.paths) if ((p.l ?? 0) <= 0 && !p.deck) slim(p.pts, p.w / 2, p.w / 2);
  const green = mask((i) => own[i] === SOFT || own[i] === YARD || (bare(i) && drawn[i] >= WOOD)), paving = mask((i) => (own[i] === HARD && SLAB[i]) || (bare(i) && (drawn[i] === COURT || drawn[i] === BRICK))), beside = nearest(paving, g).d2;
  const firm = mask((i) => paving[i] || (own[i] === WALK && (core[i] || near(beside, i, 0.8)))), loose = mask((i) => green[i] || (bare(i) && (drawn[i] === LOT || drawn[i] === GRAVEL)) || (own[i] === WALK && !firm[i]));
  const wide = open(loose, T.sliver / 2 + thin, g), go = new Uint8Array(N);
  const enclosed = (m, least, most, share) => { // the pieces of m that lie between paving
    const P = pieces(m, g), rim = new Float32Array(P.list.length), at = new Float32Array(P.list.length);
    for (let i = w; i < N - w; i++) { const k = P.id[i]; if (k >= 0) for (const d of [i - 1, i + 1, i - w, i + w]) if (P.id[d] !== k) { rim[k]++; if (firm[d]) at[k]++; } }
    for (let i = 0; i < N; i++) { const k = P.id[i]; if (k >= 0 && P.list[k].n * m2 >= least && P.list[k].n * m2 < most && at[k] > share * rim[k]) go[i] = 1; }
  };
  enclosed(mask((i) => loose[i] && !wide[i]), 0.75, 1e9, 0.72); enclosed(loose, 0.75, T.island, 0.9);
  const by = nearest(go, g).d2;
  for (const r of outlines(blur(mask((i) => near(by, i, 0.2) || (firm[i] && near(by, i, 0.8))), 0.4, g), 0.5, g)) { const q = simplify(r, () => 0.2); if (areaOf(q) > 0.8) seams.push([q]); }
  say(`${seams.length} slivers between walks paved`);
  // a walk from a house door that ends in the lawn goes on to the next paving, straight ahead or round one corner
  let longer = 0;
  const soft = (i) => i >= 0 && green[i] && own[i] !== HOUSE, paved = (i) => i >= 0 && (own[i] === WALK || own[i] === DRIVE || own[i] === ROAD || own[i] === HARD || (bare(i) && drawn[i] > 0 && drawn[i] < WOOD));
  const reach = (x, z, nx, nz, most) => { for (let d = 0.6; d < most; d += 0.4) { const i = cellAt(x + nx * d, z + nz * d); if (paved(i)) return d + 0.5; if (!soft(i)) return 0; } return 0; };
  const slab = (x, z, nx, nz, from, to, half) => seams.push([[from, -1, from, 1, to, 1, to, -1].reduce((r, _, k, a) => { if (!(k & 1)) r.push(x + nx * a[k] - nz * half * a[k + 1], z + nz * a[k] + nx * half * a[k + 1]); return r; }, [])]);
  for (const [r] of A.walk ?? []) {
    if (r.length !== 8) continue;
    const x0 = (r[0] + r[2]) / 2, z0 = (r[1] + r[3]) / 2, x = (r[4] + r[6]) / 2, z = (r[5] + r[7]) / 2, L = Math.hypot(x - x0, z - z0), half = Math.hypot(r[2] - r[0], r[3] - r[1]) / 2; if (L < 0.5) continue;
    const nx = (x - x0) / L, nz = (z - z0) / L; if (!soft(cellAt(x + nx * 0.6, z + nz * 0.6))) continue;
    const on = reach(x, z, nx, nz, 16); if (on) { slab(x, z, nx, nz, -0.2, on, half); longer++; continue; }
    let best = null; // (round a corner: the shortest way in all)
    for (let a = 0; a <= 8; a += 1) { const px = x + nx * a, pz = z + nz * a; if (a && !soft(cellAt(px, pz))) break; for (const s of [-1, 1]) { const d = reach(px, pz, -nz * s, nx * s, 16); if (d && (!best || a + d < best.a + best.d)) best = { a, d, s }; } }
    if (best) { slab(x, z, nx, nz, -0.2, best.a + half, half); slab(x + nx * best.a, z + nz * best.a, -nz * best.s, nx * best.s, -half, best.d, half); longer++; }
  }
  say(`${longer} walks from house doors led on to the next paving`);
  // a mapped footpath whose end lies in the green, far from any house: led on where paving lies ahead; a mere stub is left out
  const flat = (r) => !r.deck && (r.l ?? 0) <= 0; let on = 0;
  const touches = (x, z, not) => [ground.paths, ground.roads].some((l, k) => l.some((r) => { if (r === not || !flat(r)) return false; for (let i = 0; i + 3 < r.pts.length; i += 2) { const [ax, az, bx, bz] = r.pts.slice(i, i + 4), ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(ax + ex * t - x, az + ez * t - z) < r.w / 2 + (k ? 3 : 0.3)) return true; } return false; }));
  for (const p of ground.paths) {
    if (!flat(p) || p.k === 'x') continue;
    const q = p.pts, n = q.length; let L = 0; for (let i = 2; i < n; i += 2) L += Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]);
    for (const [a, b] of [[0, 2], [n - 2, n - 4]]) {
      const x = q[a], z = q[a + 1], l = Math.hypot(x - q[b], z - q[b + 1]) || 1, nx = (x - q[b]) / l, nz = (z - q[b + 1]) / l, e = p.w / 2;
      if (!soft(cellAt(x + nx * (e + 0.6), z + nz * (e + 0.6))) || touches(x, z, p)) continue;
      const d = reach(x + nx * e, z + nz * e, nx, nz, T.lead); let turn = null;
      // or it bends, to other paving or to a playing field, clear of trunks and walls
      if (!d) for (let k = -5; k <= 5; k++) {
        const c = Math.cos(k * Math.PI / 12), s = Math.sin(k * Math.PI / 12), ux = nx * c - nz * s, uz = nx * s + nz * c;
        for (let v = e + 0.6; v < T.bend; v += 0.4) {
          const i = cellAt(x + ux * v, z + uz * v); if (paved(i) || (i >= 0 && own[i] === PITCH)) { const cost = v * (1 + Math.abs(k) * 0.06); if (!turn || cost < turn.cost) turn = { ux, uz, v, cost }; break; }
          if (!soft(i) || !S.collision.isFree(x + ux * v, z + uz * v, e + 0.2)) break;
        }
      }
      if (d) { slab(x, z, nx, nz, 0, e + d, e); on++; } else if (turn) { slab(x, z, turn.ux, turn.uz, 0, turn.v + 0.4, e); on++; } else if (L < T.stub && S.collision.isFree(x, z, 3.5)) { stubs.push([x, z]); break; }
    }
  }
  say(`${on} footpaths led on to the next paving, ${stubs.length} stubs in the lawn left out`);
}
const left = count((i) => bare(i) && !drawn[i]), agree = [0, 0, 0, 0, 0, 0].map((_, k) => [count((i) => bare(i) && g.kind[i] === k), count((i) => bare(i) && g.kind[i] === k && (k === 1 ? drawn[i] <= BRICK : k === 2 ? drawn[i] >= WOOD : k === 3 ? drawn[i] >= WOOD : k === 4 ? drawn[i] === GRAVEL : true))]);
say(`left to the plain asphalt under everything: ${left} m2; as the survey has it: paved ${agree[1][1]} of ${agree[1][0]}, lawn ${agree[2][1]} of ${agree[2][0]}, green under trees ${agree[3][1]} of ${agree[3][0]}, earth ${agree[4][1]} of ${agree[4][0]} m2`);
if (arg('--look')) {
  const C = [[60, 60, 60], [120, 120, 126], [200, 196, 186], [170, 90, 70], [190, 160, 120], [40, 110, 50], [140, 200, 100]], O = [null, [90, 50, 40], [60, 60, 64], [84, 84, 90], [225, 220, 205], [150, 130, 110], [120, 160, 200], [210, 205, 215], [110, 170, 90], [160, 205, 135], [90, 190, 140]], px = Buffer.alloc(N * 3);
  for (let i = 0; i < N; i++) { const c = own[i] ? O[own[i]] : C[drawn[i]]; px[i * 3] = c[0]; px[i * 3 + 1] = c[1]; px[i * 3 + 2] = c[2]; }
  const dot = (x, z, r, c) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const k = cellAt(x + i * step, z + j * step); if (k >= 0 && i * i + j * j <= r * r) px.set(c, k * 3); } };
  for (const q of stalls) for (let v = -2; v <= 2; v += 0.5) dot(q.x + Math.sin(q.h) * v, q.z + Math.cos(q.h) * v, 1, q.kind ? [250, 210, 60] : [255, 255, 255]); for (const f of fences) for (let i = 2; i < f.length; i += 2) { const L = Math.hypot(f[i] - f[i - 2], f[i + 1] - f[i - 1]); for (let t = 0; t < L; t += 0.5) dot(f[i - 2] + ((f[i] - f[i - 2]) * t) / L, f[i - 1] + ((f[i + 1] - f[i - 1]) * t) / L, 1, [255, 0, 200]); }
  for (const t of S.treePlan.trees) if (t.kind !== 'shrub') dot(t.x, t.z, 2, [20, 60, 160]); for (const t of trees) dot(t.x, t.z, 2, t.place === 'needles' ? [0, 0, 0] : [220, 30, 30]);
  fs.writeFileSync(arg('--look'), Buffer.concat([Buffer.from(`P6 ${w} ${h} 255\n`), px]));
}
// ---- where nothing may stand against a wall: the doors and low windows of every front (tools/interiors/facades.json) -------
const openings = [], keepOff = (x, z, r) => openings.push({ x, z, r });
for (const text of fs.readFileSync(path.join(ROOT, 'tools/interiors/facades.json'), 'utf8').split('\n')) {
  if (!text.trim()) continue; const row = JSON.parse(text), b = row.plain ?? row;
  for (const [x, y, , , half, foot] of b.doors) if (foot < 1.6) keepOff(x, -y, half + 0.9); // (y: north)
  for (const [x0, y0, x1, y1, low] of b.windows) if (low < 1.1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 1.6), r = Math.hypot(x1 - x0, y1 - y0) / n / 2 + 0.2; for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; keepOff(x0 + (x1 - x0) * t, -(y0 + (y1 - y0) * t), r); } }
}
say(`${openings.length} pieces of doors and low windows`);
{ const list = plazaTrees({ S, courts: areas.court, openings, trees, fences }); trees.push(...list); say(`${list.length} trees on empty squares: ${list.map((t) => `${t.x},${t.z}`).join(' ')}`); }
{ const list = lawnTrees({ g, lawn: mask((i) => bare(i) && drawn[i] === LAWN), trees, openings, S }); trees.push(...list); say(`${list.length} trees on large empty lawns`); }
if (argv.includes('--check')) process.exit(left > 0.03 * count(bare) ? 1 : 0);
// a hand's breadth of lawn between the edge of a walk and the slabs beside it is paved
{ const list = slits({ S, areas, seams }); seams.push(...list); say(`${list.length} thin strips of lawn along walks paved`); }
// no tree stands in what has been paved since
const cutting = createCutting(ground), stand = trees.filter((t) => !seams.some((p) => inRing(p[0], t.x, t.z)) && !cutting.open(t.x, t.z, 1)); // (none on the brink of the turnpike's cutting)
const json = JSON.stringify(encodeCover({ areas, edges, trees: stand, stalls, fences, openings, seams, stubs, source: 'Land Cover Land Use (2016), MassGIS (Bureau of Geographic Information), Commonwealth of Massachusetts EOTSS, and NOAA Office for Coastal Management' }));
fs.writeFileSync(OUT, json); say(`${path.relative(ROOT, OUT)}: ${Math.round(json.length / 1024)} kB`);
