// The ground that the map says nothing about, by kind, as tools/bake_cover.mjs reads it from the land cover survey of
// MassGIS and NOAA (public/data/cover.json). Pure: no three.js, no DOM; the game, its worker, the bakes and the tests
// all go through withCover().
//
//   const ground = withCover(applyStreetRecords(map, records), cover)
//   ground.cover.trees   [{ x, z, place, room }]  trees the survey sees and no list has (src/trees-landscape.js)
//   ground.cover.stalls  [{ x, z, h, kind }]  parking bays: the middle, the way in (0: +z); kind 1: in a lot whose aisles no map has
//   ground.cover.openings [{ x, z, r }]   doors and windows down to a man's hip, all round the houses: nothing is put down before them
//   ground.cover.fences  [[x, z, ...]]          chain-link fence along the railway (tools/streets/parts/railings.mjs)
//   ground.cover.areas   { lot, court, brick, gravel, wood, lawn }: polygons like ground.areas (ring 0 the outer, holes)
//   ground.cover.seams   polygons of the same kind: slivers of lawn between two walks, which are paved as the walks are
//   ground.cover.stubs   [[x, z]]         ends of mapped footpaths that stop after a few steps in a lawn: not drawn (isStub)
//
// lot    asphalt: yards, alleys, lots        court  slabs: passages, forecourts, courts     brick  small yards behind rows
// gravel ballast and earth: the rail yard    wood   under groups of trees                   lawn   lawn
import { onHojo } from './hojo-grounds.js';
import { onField } from './sports-fields.js';
import { questromGround } from './questrom-walks.js';
import { marshGround } from './marsh-plaza.js';

export const COVER_PATH = 'data/cover.json';
/** In the order they are painted. */
export const COVER_KINDS = ['lot', 'court', 'brick', 'gravel', 'wood', 'lawn'];
const UNIT = 0.1; // m
/** Where a tree of the cover stands, the names of BY_PLACE in src/trees/place.js; shrub: a bush under the trees of a grove; plaza: in a pit on an empty square. */
export const TREE_PLACES = ['yard', 'grove', 'lawn', 'back', 'needles', 'shrub', 'plaza'];

const SIGN = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', VALUE = new Uint8Array(128); for (let i = 0; i < 64; i++) VALUE[SIGN.charCodeAt(i)] = i;
/** Whole numbers as letters: five bits in each, the smallest first, the sixth says that more follow; the lowest bit is the sign. */
const write = (list) => { let t = ''; for (const n of list) { let v = n < 0 ? -n * 2 + 1 : n * 2; while (v > 31) { t += SIGN[(v & 31) | 32]; v >>>= 5; } t += SIGN[v]; } return t; };
const read = (t) => { const out = []; for (let i = 0, v = 0, s = 0; i < t.length; i++) { const c = VALUE[t.charCodeAt(i)]; v |= (c & 31) << s; if (c & 32) { s += 5; continue; } out.push(v & 1 ? -(v >>> 1) : v >>> 1); v = s = 0; } return out; };
/** A ring as its first corner and the steps from one to the next, in decimetres. */
const pack = (r) => { let x = 0, z = 0; const o = []; for (let i = 0; i < r.length; i += 2) { const a = Math.round(r[i] / UNIT), b = Math.round(r[i + 1] / UNIT); if (i && a === x && b === z) continue; o.push(a - x, b - z); x = a; z = b; } return write(o); };
const unpack = (t) => { const d = read(t); let x = 0, z = 0; const o = new Array(d.length); for (let i = 0; i < d.length; i += 2) { x += d[i]; z += d[i + 1]; o[i] = Math.round(x * UNIT * 10) / 10; o[i + 1] = Math.round(z * UNIT * 10) / 10; } return o; };

export function encodeCover({ areas, edges, trees, stalls = [], fences = [], openings = [], seams = [], stubs = [], source }) {
  let px = 0, pz = 0; const flat = []; // [steps of 0.1 m from the tree before, x and z; room in half metres + 32 x place]
  for (const t of [...trees].sort((a, b) => Math.floor(a.x / 50) - Math.floor(b.x / 50) || a.z - b.z)) { const x = Math.round(t.x / UNIT), z = Math.round(t.z / UNIT); flat.push(x - px, z - pz, Math.min(31, Math.floor(t.room * 2)) + 32 * TREE_PLACES.indexOf(t.place)); px = x; pz = z; }
  let sx = 0, sz = 0; const bays = []; // [steps of 0.1 m from the bay before, x and z; half degrees x 2 + 1 where no aisle is mapped]
  for (const q of stalls) { const x = Math.round(q.x / UNIT), z = Math.round(q.z / UNIT); bays.push(x - sx, z - sz, (((Math.round((q.h * 360) / Math.PI) % 720) + 720) % 720) * 2 + (q.kind ? 1 : 0)); sx = x; sz = z; }
  let ox = 0, oz = 0; const free = []; // [steps of 0.1 m from the opening before, x and z; how far to either side, 0.1 m]
  for (const q of openings) { const x = Math.round(q.x / UNIT), z = Math.round(q.z / UNIT); free.push(x - ox, z - oz, Math.round(q.r / UNIT)); ox = x; oz = z; }
  return { version: 1, source, edges: write(edges), trees: write(flat), stalls: write(bays), fences: fences.map(pack), openings: write(free), seams: seams.map((p) => p.map(pack)), stubs, areas: Object.fromEntries(COVER_KINDS.map((k) => [k, (areas[k] ?? []).map((p) => p.map(pack))])) };
}
export function decodeCover(J) {
  const trees = []; let x = 0, z = 0;
  for (let i = 0, T = read(J.trees ?? ''); i + 2 < T.length; i += 3) { x += T[i]; z += T[i + 1]; trees.push({ x: Math.round(x * UNIT * 10) / 10, z: Math.round(z * UNIT * 10) / 10, room: (T[i + 2] % 32) / 2, place: TREE_PLACES[Math.floor(T[i + 2] / 32)] }); }
  const stalls = []; x = z = 0; // (where the hotel's raised deck stands its own cars are built: src/hojo-grounds.js)
  for (let i = 0, T = read(J.stalls ?? ''); i + 2 < T.length; i += 3) { x += T[i]; z += T[i + 1]; stalls.push({ x: Math.round(x * UNIT * 10) / 10, z: Math.round(z * UNIT * 10) / 10, h: (Math.floor(T[i + 2] / 2) * Math.PI) / 360, kind: T[i + 2] % 2 }); }
  const openings = []; x = z = 0;
  for (let i = 0, T = read(J.openings ?? ''); i + 2 < T.length; i += 3) { x += T[i]; z += T[i + 1]; openings.push({ x: x * UNIT, z: z * UNIT, r: T[i + 2] * UNIT }); }
  return { source: J.source, edges: read(J.edges ?? ''), trees: trees.filter((t) => !onHojo(t.x, t.z, 0.5)), stalls: stalls.filter((q) => !onHojo(q.x, q.z, 3)), openings, fences: (J.fences ?? []).map(unpack), seams: (J.seams ?? []).map((p) => p.map(unpack)), stubs: J.stubs ?? [], areas: Object.fromEntries(COVER_KINDS.map((k) => [k, (J.areas[k] ?? []).map((p) => p.map(unpack))])) };
}

// ---- drawing (src/ground.js, buildFlat) ------------------------------------------------------------------------
const NAME = { lot: 'coverLot', court: 'coverCourt', brick: 'coverBrick', gravel: 'coverGravel', wood: 'coverWood', lawn: 'coverLawn' };
/** By kind: how far one piece may be lighter or darker than the next. (Not the slabs: they go on from the sidewalk's.) */
const VARY = { lot: 0.05, court: 0, brick: 0.1, gravel: 0.04, wood: 0.06, lawn: 0.07 };
/** m: the width of the flush kerb round a lawn. */
export const EDGE = 0.16;
const tone = (x, z) => { const s = Math.sin(Math.round(x) * 12.9898 + Math.round(z) * 78.233) * 43758.5453; return s - Math.floor(s); };
/** b: the FlatBuilder of the sidewalk's level; col: its colours. */
export function paintCover(b, cover, col, y) {
  for (const k of COVER_KINDS) for (const rings of cover.areas[k]) {
    const c = col[NAME[k]], m = 1 + VARY[k] * (tone(rings[0][0], rings[0][1]) - 0.5) * 2;
    b.polygon(rings, y, Object.assign(c.map((v) => v * m), { kind: c.kind }));
  }
  // where a lawn or bed ends at paving: a flush kerb of concrete. Painted here, so that every walk and street that goes over
  // the lawn goes over its edge as well. [kind, polygon, ring, corner, segments]
  b.thin(() => { for (let i = 0; i + 4 < cover.edges.length; i += 5) {
    const [k, p, q, at, n] = cover.edges.slice(i, i + 5), ring = cover.areas[COVER_KINDS[k]][p]?.[q]; if (!ring) continue;
    const N = ring.length / 2, pts = []; for (let j = 0; j <= n; j++) pts.push(ring[((at + j) % N) * 2], ring[((at + j) % N) * 2 + 1]);
    b.ribbon(pts, EDGE / 2, EDGE / 2, y, col.coverKerb, null, 6);
  } });
}

/** Is a mapped path such a stub? */
export function isStub(cover) {
  const at = new Set((cover?.stubs ?? []).map(([x, z]) => `${x},${z}`));
  return (p) => at.size > 0 && (at.has(`${p.pts[0]},${p.pts[1]}`) || at.has(`${p.pts[p.pts.length - 2]},${p.pts[p.pts.length - 1]}`));
}

/** The map with its cover; without one it stays as it is. */
export function withCover(ground, json) {
  if (!json) return ground;
  const cover = decodeCover(json); cover.trees = cover.trees.filter((t) => !onField(t.x, t.z)); // (seen from the air a crown hangs over a court; its trunk does not stand in it)
  return marshGround(questromGround({ ...ground, cover }));
}
