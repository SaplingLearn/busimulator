#!/usr/bin/env node
// Bake the campus ground (roads, paths, plazas, grass, trees ...) from OpenStreetMap.
//
//   node tools/fetch_ground.mjs            use tools/cache/overpass-ground.json if present, else fetch
//   node tools/fetch_ground.mjs --refresh  refetch from Overpass, then bake
//
// Source: OpenStreetMap only (Overpass API). Node 22, no dependencies.
//
// Area: bbox of every building centre in public/data/building-models.json (campuses[0]) plus
// MARGIN_M metres. The raw Overpass response is cached at tools/cache/overpass-ground.json and is
// never refetched unless --refresh is given (a sidecar .meta.json records the query that made it).
//
// Output: public/data/ground.json, one compact JSON. Every coordinate is already in world metres
// (src/frame.js toWorld: +x east, +z south, north is -z), rounded to 0.1 m, as flat [x,z,x,z,...]
// arrays. Nothing is named: no street, place or business names are baked.
//
// {
//   version: 1,
//   attribution: "...",
//   bounds: { minX, maxX, minZ, maxZ },   // the map rectangle; all geometry is clipped to it
//   bbox:   [west, south, east, north],    // the same rectangle in lng/lat (what was queried)
//   roads: [ { k, w, pts, l?, ns? } ],     // drivable centre lines
//        k   highway class ("primary", "residential", "service", "motorway_link" ...)
//        w   carriageway width in metres (lanes * 3.3 + margin, else a plausible width tag, else
//            a per-class default; see roadWidth)
//        l   OSM layer when not 0 (bridges 1.., cuttings -1..); draw higher layers later
//        ns  sides WITHOUT a sidewalk per the sidewalk tags: 1 neither side has one, 2 none on
//            the left, 3 none on the right (left/right of the pts direction); absent = both
//   paths: [ { k, w, pts, l? } ],          // walkable centre lines
//        k   "f" footway/path/pedestrian, "c" cycleway, "s" steps, "x" road crossing
//            (footway=crossing), "b" foot/cycle bridge
//        l   OSM layer when not 0, as for roads (a footbridge over a road has l >= 1)
//   rails: [ { w, pts, l? } ],             // surface light rail / rail track centre lines
//   areas: {                               // polygons; each polygon is an array of rings,
//     plaza:   [ [outer, hole, ...], ... ] //   ring 0 the outer, any further rings are holes;
//     grass:   [...],                      //   rings are flat [x,z,...], NOT closed (first point
//     wood:    [...],                      //   is not repeated), winding not normalised
//     pitch:   [...],
//     parking: [...],
//     water:   [...]                       // ponds and the Charles, bank to bank and under the
//   },                                     //   bridges (public/data/river.json stops short of them)
//   trees: [x,z, x,z, ...]                 // natural=tree nodes + natural=tree_row sampled ~8 m
// }
//
// Multipolygon relations are assembled (member ways stitched into rings by shared end nodes) and
// their inner rings are kept as holes of the outer ring that contains them. Rings that cannot be
// closed are dropped. Polygons that leave the map are clipped to it (Sutherland-Hodgman, outer
// ring and holes separately). Tunnels are dropped; bridges are kept and drawn flat.

import { mkdir, readFile, writeFile, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { toWorld, fromWorld } from '../src/frame.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const BUILDINGS = resolve(ROOT, 'public/data/building-models.json');
const CACHE = resolve(ROOT, 'tools/cache/overpass-ground.json');
const CACHE_META = resolve(ROOT, 'tools/cache/overpass-ground.meta.json');
const OUT = resolve(ROOT, 'public/data/ground.json');

const ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];
const USER_AGENT = 'campus-sim-ground-bake/0.1';
const ATTRIBUTION = '© OpenStreetMap contributors, ODbL 1.0 (via Overpass API)';

const MARGIN_M = 150; // around the bbox of the building centres
const SIMPLIFY_M = 0.3; // Douglas-Peucker tolerance
const TREE_ROW_SPACING_M = 8;
const TREE_MIN_GAP_M = 2.5; // trees closer than this to an already kept tree are dropped
const MIN_AREA_M2 = 2; // polygons smaller than this are dropped

const ROAD_CLASSES = [
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'unclassified', 'residential',
  'living_street', 'service', 'busway', 'road',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link', 'tertiary_link',
];
const PATH_CLASSES = ['footway', 'path', 'pedestrian', 'steps', 'cycleway'];

// carriageway width when there is no width / lanes tag
const ROAD_DEFAULT_W = {
  motorway: 11, trunk: 9, primary: 11, secondary: 9.5, tertiary: 8.5, unclassified: 7,
  residential: 7, living_street: 5.5, service: 4, busway: 4, road: 6,
  motorway_link: 5.5, trunk_link: 5.5, primary_link: 5, secondary_link: 5, tertiary_link: 5,
};
const SERVICE_W = { driveway: 3, alley: 3.6, parking_aisle: 5.5, 'drive-through': 3 };
const LANE_W = 3.3;
const PATH_DEFAULT_W = { footway: 2.2, path: 1.8, pedestrian: 5, steps: 2.4, cycleway: 2.6 };
const RAIL_W = 2.8;

// ---------------------------------------------------------------------------------------------
// area + query

async function buildingBBox() {
  const data = JSON.parse(await readFile(BUILDINGS, 'utf8'));
  const campus = data.campuses[0];
  let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
  for (const b of campus.buildings) {
    if (b.backdrop) continue; // scenery picked by the map's own edge (tools/closeup/backdrop.py)
    const [lng, lat] = b.center;
    if (lng < w) w = lng;
    if (lng > e) e = lng;
    if (lat < s) s = lat;
    if (lat > n) n = lat;
  }
  return { campus: campus.id, count: campus.buildings.length, w, s, e, n };
}

function expandBBox(bb, margin) {
  // work in world metres so the margin is a real distance, then go back through frame.js
  const [x0, z0] = toWorld(bb.w, bb.n); // north-west: min x, min z
  const [x1, z1] = toWorld(bb.e, bb.s); // south-east: max x, max z
  const [w, n] = fromWorld(x0 - margin, z0 - margin);
  const [e, s] = fromWorld(x1 + margin, z1 + margin);
  const r6 = (v) => Math.round(v * 1e6) / 1e6;
  return { w: r6(w), s: r6(s), e: r6(e), n: r6(n) };
}

function overpassQuery(bb) {
  const bbox = `${bb.s},${bb.w},${bb.n},${bb.e}`; // Overpass order: south,west,north,east
  return `[out:json][timeout:180][bbox:${bbox}];
(
  way["highway"~"^(${ROAD_CLASSES.join('|')})$"];
  way["highway"~"^(${PATH_CLASSES.join('|')})$"];
  relation["type"="multipolygon"]["highway"~"^(pedestrian|footway)$"];
  way["place"="square"];
  relation["type"="multipolygon"]["place"="square"];
  way["leisure"~"^(park|garden|pitch)$"];
  relation["type"="multipolygon"]["leisure"~"^(park|garden|pitch)$"];
  way["landuse"~"^(grass|recreation_ground|meadow|village_green)$"];
  relation["type"="multipolygon"]["landuse"~"^(grass|recreation_ground|meadow|village_green)$"];
  way["natural"~"^(wood|scrub|grassland)$"];
  relation["type"="multipolygon"]["natural"~"^(wood|scrub|grassland)$"];
  way["natural"="water"];
  relation["type"="multipolygon"]["natural"="water"];
  way["amenity"="parking"]["parking"!~"^(underground|multi-storey|rooftop)$"];
  relation["type"="multipolygon"]["amenity"="parking"]["parking"!~"^(underground|multi-storey|rooftop)$"];
  way["railway"~"^(light_rail|tram|rail)$"];
  way["natural"="tree_row"];
  node["natural"="tree"];
);
out geom;`;
}

// ---------------------------------------------------------------------------------------------
// fetch with cache

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fetchOverpass(query) {
  const backoff = [0, 8000, 20000];
  let lastErr;
  for (const url of ENDPOINTS) {
    for (let attempt = 0; attempt < backoff.length; attempt++) {
      if (backoff[attempt]) {
        console.log(`  waiting ${backoff[attempt] / 1000}s before retry`);
        await sleep(backoff[attempt]);
      }
      try {
        console.log(`  POST ${url} (attempt ${attempt + 1})`);
        const res = await fetch(url, {
          method: 'POST',
          headers: {
            'User-Agent': USER_AGENT,
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            Accept: 'application/json',
          },
          body: 'data=' + encodeURIComponent(query),
          signal: AbortSignal.timeout(240000),
        });
        if (!res.ok) {
          lastErr = new Error(`HTTP ${res.status} ${res.statusText}`);
          console.log(`  ${lastErr.message}`);
          // 400 is a bad query, retrying the same endpoint will not help
          if (res.status === 400) break;
          continue;
        }
        const text = await res.text();
        let json;
        try {
          json = JSON.parse(text);
        } catch {
          lastErr = new Error('response is not JSON: ' + text.slice(0, 120).replace(/\s+/g, ' '));
          console.log(`  ${lastErr.message}`);
          continue;
        }
        if (!Array.isArray(json.elements)) {
          lastErr = new Error('response has no elements[]');
          console.log(`  ${lastErr.message}`);
          continue;
        }
        if (json.remark && /error|timed out|out of memory/i.test(json.remark)) {
          lastErr = new Error('Overpass remark: ' + json.remark);
          console.log(`  ${lastErr.message}`);
          continue;
        }
        return { text, url };
      } catch (err) {
        lastErr = err;
        console.log(`  ${err.name}: ${err.message}`);
      }
    }
  }
  throw new Error('all Overpass endpoints failed: ' + (lastErr?.message ?? 'unknown'));
}

async function loadRaw(query, refresh) {
  if (existsSync(CACHE) && !refresh) {
    console.log(`cache: using ${CACHE} (pass --refresh to refetch)`);
    if (existsSync(CACHE_META)) {
      const meta = JSON.parse(await readFile(CACHE_META, 'utf8'));
      if (meta.query !== query) {
        console.warn('cache: WARNING the cached response was made with a different query/bbox; ' +
          'run with --refresh to update it');
      }
    }
    return JSON.parse(await readFile(CACHE, 'utf8'));
  }
  console.log('fetching from Overpass ...');
  const { text, url } = await fetchOverpass(query);
  await mkdir(dirname(CACHE), { recursive: true });
  await writeFile(CACHE, text);
  await writeFile(CACHE_META, JSON.stringify({ fetched: new Date().toISOString(), endpoint: url, query }, null, 2) + '\n');
  console.log(`cache: wrote ${CACHE}`);
  return JSON.parse(text);
}

// ---------------------------------------------------------------------------------------------
// geometry helpers (all on arrays of [x, z] world points)

const project = (geom) => {
  const out = [];
  for (const g of geom) {
    if (!g) continue; // Overpass can emit null for nodes it has no geometry for
    out.push(toWorld(g.lon, g.lat));
  }
  return out;
};

function dedupe(pts, eps = 0.05) {
  const out = [];
  for (const p of pts) {
    const q = out[out.length - 1];
    if (!q || Math.abs(p[0] - q[0]) > eps || Math.abs(p[1] - q[1]) > eps) out.push(p);
  }
  return out;
}

function simplify(pts, tol) {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  const t2 = tol * tol;
  while (stack.length) {
    const [a, b] = stack.pop();
    const [ax, az] = pts[a];
    const dx = pts[b][0] - ax, dz = pts[b][1] - az;
    const len2 = dx * dx + dz * dz;
    let worst = -1, worstD = t2;
    for (let i = a + 1; i < b; i++) {
      const px = pts[i][0] - ax, pz = pts[i][1] - az;
      let d;
      if (len2 === 0) d = px * px + pz * pz;
      else {
        const t = Math.max(0, Math.min(1, (px * dx + pz * dz) / len2));
        const ex = px - t * dx, ez = pz - t * dz;
        d = ex * ex + ez * ez;
      }
      if (d > worstD) { worstD = d; worst = i; }
    }
    if (worst >= 0) {
      keep[worst] = 1;
      stack.push([a, worst], [worst, b]);
    }
  }
  return pts.filter((_, i) => keep[i]);
}

/** Simplify a ring given WITHOUT a repeated closing point. */
function simplifyRing(ring, tol) {
  if (ring.length < 5) return ring;
  // anchor on the two points furthest apart-ish: point 0 and the one furthest from it
  let far = 0, farD = -1;
  for (let i = 1; i < ring.length; i++) {
    const d = (ring[i][0] - ring[0][0]) ** 2 + (ring[i][1] - ring[0][1]) ** 2;
    if (d > farD) { farD = d; far = i; }
  }
  const a = simplify(ring.slice(0, far + 1), tol);
  const b = simplify([...ring.slice(far), ring[0]], tol);
  return [...a.slice(0, -1), ...b.slice(0, -1)];
}

function ringArea(ring) {
  let a = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  }
  return a / 2;
}

function pointInRing(p, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i], [xj, zj] = ring[j];
    if ((zi > p[1]) !== (zj > p[1]) && p[0] < ((xj - xi) * (p[1] - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const inRect = (p, r) => p[0] >= r.minX && p[0] <= r.maxX && p[1] >= r.minZ && p[1] <= r.maxZ;

/** Clip a polyline to the rectangle. Returns 0..n polylines (Liang-Barsky per segment). */
function clipLine(pts, r) {
  const out = [];
  let cur = null;
  for (let i = 0; i + 1 < pts.length; i++) {
    const [x0, z0] = pts[i], [x1, z1] = pts[i + 1];
    const dx = x1 - x0, dz = z1 - z0;
    let t0 = 0, t1 = 1, ok = true;
    for (const [p, q] of [[-dx, x0 - r.minX], [dx, r.maxX - x0], [-dz, z0 - r.minZ], [dz, r.maxZ - z0]]) {
      if (p === 0) { if (q < 0) { ok = false; break; } continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) { ok = false; break; } if (t > t0) t0 = t; }
      else { if (t < t0) { ok = false; break; } if (t < t1) t1 = t; }
    }
    if (!ok) { cur = null; continue; }
    const a = [x0 + t0 * dx, z0 + t0 * dz], b = [x0 + t1 * dx, z0 + t1 * dz];
    if (cur && t0 === 0) cur.push(b);
    else { cur = [a, b]; out.push(cur); }
    if (t1 < 1) cur = null;
  }
  return out;
}

/** Sutherland-Hodgman clip of a ring (no closing point) against the rectangle. */
function clipRing(ring, r) {
  if (ring.every((p) => inRect(p, r))) return ring;
  const edges = [
    [(p) => p[0] >= r.minX, (a, b) => { const t = (r.minX - a[0]) / (b[0] - a[0]); return [r.minX, a[1] + t * (b[1] - a[1])]; }],
    [(p) => p[0] <= r.maxX, (a, b) => { const t = (r.maxX - a[0]) / (b[0] - a[0]); return [r.maxX, a[1] + t * (b[1] - a[1])]; }],
    [(p) => p[1] >= r.minZ, (a, b) => { const t = (r.minZ - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), r.minZ]; }],
    [(p) => p[1] <= r.maxZ, (a, b) => { const t = (r.maxZ - a[1]) / (b[1] - a[1]); return [a[0] + t * (b[0] - a[0]), r.maxZ]; }],
  ];
  let cur = ring;
  for (const [inside, cross] of edges) {
    const next = [];
    for (let i = 0; i < cur.length; i++) {
      const a = cur[(i + cur.length - 1) % cur.length], b = cur[i];
      const ia = inside(a), ib = inside(b);
      if (ib) { if (!ia) next.push(cross(a, b)); next.push(b); }
      else if (ia) next.push(cross(a, b));
    }
    cur = next;
    if (cur.length < 3) return [];
  }
  return cur;
}

const r1 = (v) => { const n = Math.round(v * 10) / 10; return n === 0 ? 0 : n; }; // no -0
const flat = (pts) => { const out = []; for (const p of pts) out.push(r1(p[0]), r1(p[1])); return out; };
/** Round to the 0.1 m grid and drop points that collapse onto their neighbour. */
const snap = (pts) => dedupe(pts.map((p) => [r1(p[0]), r1(p[1])]), 0.01);

// ---------------------------------------------------------------------------------------------
// tag helpers

function parseMetres(v) {
  if (v == null) return null;
  const s = String(v).trim().toLowerCase();
  let m = s.match(/^(\d+(?:\.\d+)?)\s*(m|metres?|meters?)?$/);
  if (m) return parseFloat(m[1]);
  m = s.match(/^(\d+(?:\.\d+)?)\s*(ft|feet|')$/);
  if (m) return parseFloat(m[1]) * 0.3048;
  m = s.match(/^(\d+)'\s*(\d+)"?$/);
  if (m) return parseInt(m[1], 10) * 0.3048 + parseInt(m[2], 10) * 0.0254;
  return null;
}

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

function roadWidth(tags) {
  const k = tags.highway;
  let def = ROAD_DEFAULT_W[k] ?? 6;
  if (k === 'service' && SERVICE_W[tags.service]) def = SERVICE_W[tags.service];
  const oneway = tags.oneway === 'yes';
  const lanes = parseInt(tags.lanes, 10);
  if (lanes > 0 && k !== 'service') {
    // tagged lanes are travel lanes only; city streets also carry parking / shoulders
    const extra = /^(motorway|trunk)/.test(k) ? 1.5 : /_link$/.test(k) ? 1 : 2;
    return clamp(lanes * LANE_W + extra, 3.5, 30);
  }
  const w = parseMetres(tags.width);
  if (w) {
    // In Massachusetts most width tags come from the MassGIS import and are the right-of-way
    // (building line to building line, both carriageways of a divided street), not the roadway.
    // Believe the tag only while it is plausible for the class; otherwise treat it as a
    // right-of-way and take the roadway share of it.
    const cap = def * 1.4;
    if (w <= cap) return clamp(w, 2.5, 30);
    return oneway ? def : Math.min(w * 0.65, cap);
  }
  if (oneway && !/_link$|^service$|^busway$/.test(k)) def *= 0.75;
  return def;
}

/** Which sides have NO sidewalk according to OSM: 0 both have one, 1 neither, 2 left none, 3 right none. */
function noSidewalk(t) {
  const no = (v) => v === 'no' || v === 'none';
  let left = false, right = false;
  if (no(t.sidewalk) || no(t['sidewalk:both'])) left = right = true;
  if (t.sidewalk === 'left') right = true;
  if (t.sidewalk === 'right') left = true;
  if (no(t['sidewalk:left'])) left = true;
  if (no(t['sidewalk:right'])) right = true;
  return left && right ? 1 : left ? 2 : right ? 3 : 0;
}

function pathWidth(tags) {
  const w = parseMetres(tags.width);
  if (w) return clamp(w, 1, 12);
  if (tags.footway === 'sidewalk') return 2.4;
  if (tags.footway === 'crossing' || tags.cycleway === 'crossing') return 3;
  return PATH_DEFAULT_W[tags.highway] ?? 2;
}

const isTunnel = (t) => (t.tunnel && t.tunnel !== 'no') || t.location === 'underground' || t.indoor === 'yes';
const layerOf = (t) => { const l = parseInt(t.layer, 10); return Number.isFinite(l) ? l : (t.bridge && t.bridge !== 'no' ? 1 : 0); };

function areaKind(t) {
  if (t.highway === 'pedestrian' || t.highway === 'footway' || t.place === 'square') return 'plaza';
  if (t.leisure === 'pitch') return 'pitch';
  if (t.natural === 'wood' || t.natural === 'scrub') return 'wood';
  if (t.leisure === 'park' || t.leisure === 'garden') return 'grass';
  if (['grass', 'recreation_ground', 'meadow', 'village_green'].includes(t.landuse)) return 'grass';
  if (t.natural === 'grassland') return 'grass';
  if (t.natural === 'water') return 'water';
  if (t.amenity === 'parking') return 'parking';
  return null;
}

// ---------------------------------------------------------------------------------------------
// multipolygon assembly

const nodeKey = (g) => `${g.lat},${g.lon}`;

/** Stitch member way geometries (arrays of {lat,lon}) into closed rings of {lat,lon}. */
function stitchRings(segments) {
  const rings = [];
  let open = 0;
  const pool = segments.filter((s) => s && s.length >= 2).map((s) => s.filter(Boolean));
  const used = new Array(pool.length).fill(false);
  for (let i = 0; i < pool.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    let ring = pool[i].slice();
    for (;;) {
      if (ring.length > 3 && nodeKey(ring[0]) === nodeKey(ring[ring.length - 1])) break;
      const tail = nodeKey(ring[ring.length - 1]);
      let found = false;
      for (let j = 0; j < pool.length; j++) {
        if (used[j]) continue;
        const s = pool[j];
        if (nodeKey(s[0]) === tail) ring = ring.concat(s.slice(1));
        else if (nodeKey(s[s.length - 1]) === tail) ring = ring.concat(s.slice(0, -1).reverse());
        else continue;
        used[j] = true;
        found = true;
        break;
      }
      if (!found) break;
    }
    if (ring.length > 3 && nodeKey(ring[0]) === nodeKey(ring[ring.length - 1])) rings.push(ring);
    else open++;
  }
  return { rings, open };
}

// ---------------------------------------------------------------------------------------------
// bake

function bake(raw, bb) {
  const [minX, minZ] = toWorld(bb.w, bb.n);
  const [maxX, maxZ] = toWorld(bb.e, bb.s);
  const bounds = { minX: Math.floor(minX), maxX: Math.ceil(maxX), minZ: Math.floor(minZ), maxZ: Math.ceil(maxZ) };

  const roads = [], paths = [], rails = [], treePts = [];
  const areas = { plaza: [], grass: [], wood: [], pitch: [], parking: [], water: [] };
  const n = {
    tunnels: 0, openRings: 0, holes: 0, orphanHoles: 0, clippedPolys: 0, tinyPolys: 0,
    treeNodes: 0, treeRows: 0, treeRowSamples: 0, treeDupes: 0, relations: 0, relationsSkipped: 0,
  };

  const addLine = (list, pts, props) => {
    for (const piece of clipLine(dedupe(pts), bounds)) {
      const s = snap(simplify(piece, SIMPLIFY_M));
      if (s.length >= 2) list.push({ ...props, pts: flat(s) });
    }
  };

  /** rings: world-space rings WITHOUT closing point; rings[0] is the outer. */
  const addPolygon = (kind, outer, holes) => {
    const needsClip = !outer.every((p) => inRect(p, bounds));
    if (needsClip && !outer.some((p) => inRect(p, bounds)) && !pointInRing([(bounds.minX + bounds.maxX) / 2, (bounds.minZ + bounds.maxZ) / 2], outer)) {
      // no vertex inside the map; only keep it if an edge actually crosses the rectangle
      if (clipRing(outer, bounds).length < 3) return;
    }
    if (needsClip) n.clippedPolys++;
    const prep = (ring) => {
      let r = dedupe(ring);
      if (r.length > 1 && Math.abs(r[0][0] - r[r.length - 1][0]) < 0.05 && Math.abs(r[0][1] - r[r.length - 1][1]) < 0.05) r.pop();
      if (needsClip) r = dedupe(clipRing(r, bounds));
      r = snap(simplifyRing(r, SIMPLIFY_M));
      if (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) r.pop();
      return r;
    };
    const o = prep(outer);
    if (o.length < 3 || Math.abs(ringArea(o)) < MIN_AREA_M2) { n.tinyPolys++; return; }
    const rings = [flat(o)];
    for (const h of holes) {
      const hr = prep(h);
      if (hr.length < 3 || Math.abs(ringArea(hr)) < 1) continue;
      rings.push(flat(hr));
      n.holes++;
    }
    areas[kind].push(rings);
  };

  for (const el of raw.elements) {
    const t = el.tags ?? {};

    if (el.type === 'node') {
      if (t.natural === 'tree') { treePts.push(toWorld(el.lon, el.lat)); n.treeNodes++; }
      continue;
    }

    if (el.type === 'way') {
      const pts = project(el.geometry ?? []);
      if (pts.length < 2) continue;
      const closed = pts.length > 3 && el.nodes && el.nodes[0] === el.nodes[el.nodes.length - 1];

      if (t.natural === 'tree_row') {
        n.treeRows++;
        let carry = TREE_ROW_SPACING_M / 2; // distance until the next tree
        for (let i = 0; i + 1 < pts.length; i++) {
          const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1];
          const len = Math.hypot(dx, dz);
          let d = carry;
          while (d <= len) {
            treePts.push([pts[i][0] + (dx * d) / len, pts[i][1] + (dz * d) / len]);
            n.treeRowSamples++;
            d += TREE_ROW_SPACING_M;
          }
          carry = d - len;
        }
        continue;
      }

      if (t.railway && !t.highway) {
        if (isTunnel(t)) { n.tunnels++; continue; }
        const l = layerOf(t);
        addLine(rails, pts, { w: RAIL_W, ...(l ? { l } : {}) });
        continue;
      }

      const hw = t.highway;
      const isAreaHighway = hw && closed && t.area === 'yes';
      if (hw && !isAreaHighway) {
        if (isTunnel(t)) { n.tunnels++; continue; }
        if (ROAD_CLASSES.includes(hw)) {
          const l = layerOf(t);
          const ns = noSidewalk(t);
          addLine(roads, pts, { k: hw, w: r1(roadWidth(t)), ...(l ? { l } : {}), ...(ns ? { ns } : {}) });
        } else if (PATH_CLASSES.includes(hw)) {
          let k = 'f';
          if (hw === 'steps') k = 's';
          else if (t.footway === 'crossing' || t.cycleway === 'crossing' || t.path === 'crossing') k = 'x';
          else if (t.bridge && t.bridge !== 'no') k = 'b';
          else if (hw === 'cycleway') k = 'c';
          const l = layerOf(t);
          addLine(paths, pts, { k, w: r1(pathWidth(t)), ...(l ? { l } : {}) });
        }
        continue;
      }

      if (!closed) continue;
      let kind;
      if (isAreaHighway) kind = PATH_CLASSES.includes(hw) ? 'plaza' : 'parking';
      else kind = areaKind(t);
      if (!kind) continue;
      addPolygon(kind, pts.slice(0, -1), []);
      continue;
    }

    if (el.type === 'relation') {
      n.relations++;
      const kind = areaKind(t);
      if (!kind || !el.members) { n.relationsSkipped++; continue; }
      const ways = el.members.filter((m) => m.type === 'way' && m.geometry);
      const outerS = stitchRings(ways.filter((m) => m.role !== 'inner').map((m) => m.geometry));
      const innerS = stitchRings(ways.filter((m) => m.role === 'inner').map((m) => m.geometry));
      n.openRings += outerS.open + innerS.open;
      const outers = outerS.rings.map((r) => project(r).slice(0, -1));
      const inners = innerS.rings.map((r) => project(r).slice(0, -1));
      const holesOf = outers.map(() => []);
      for (const h of inners) {
        // smallest outer ring that contains the hole
        let best = -1, bestA = Infinity;
        outers.forEach((o, i) => {
          if (!pointInRing(h[0], o)) return;
          const a = Math.abs(ringArea(o));
          if (a < bestA) { bestA = a; best = i; }
        });
        if (best < 0) n.orphanHoles++;
        else holesOf[best].push(h);
      }
      outers.forEach((o, i) => {
        addPolygon(kind, o, holesOf[i]);
      });
    }
  }

  // trees: inside the map, de-duplicated on a grid, sorted so the bake is stable between runs
  const cell = TREE_MIN_GAP_M;
  const grid = new Map();
  const trees = [];
  treePts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  for (const p of treePts) {
    if (!inRect(p, bounds)) continue;
    const cx = Math.floor(p[0] / cell), cz = Math.floor(p[1] / cell);
    let clash = false;
    for (let ix = cx - 1; ix <= cx + 1 && !clash; ix++) {
      for (let iz = cz - 1; iz <= cz + 1 && !clash; iz++) {
        for (const q of grid.get(ix + ',' + iz) ?? []) {
          if (Math.hypot(q[0] - p[0], q[1] - p[1]) < TREE_MIN_GAP_M) { clash = true; break; }
        }
      }
    }
    if (clash) { n.treeDupes++; continue; }
    const key = cx + ',' + cz;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(p);
    trees.push(r1(p[0]), r1(p[1]));
  }

  const ground = {
    version: 1,
    attribution: ATTRIBUTION,
    bounds,
    bbox: [bb.w, bb.s, bb.e, bb.n],
    roads, paths, rails, areas, trees,
  };
  return { ground, notes: n };
}

// ---------------------------------------------------------------------------------------------

const kb = (bytes) => (bytes / 1024).toFixed(1) + ' kB';

async function main() {
  const refresh = process.argv.includes('--refresh');
  const b = await buildingBBox();
  const bb = expandBBox(b, MARGIN_M);
  console.log(`campus "${b.campus}": ${b.count} building centres`);
  console.log(`  centres bbox  W ${b.w} S ${b.s} E ${b.e} N ${b.n}`);
  console.log(`  query bbox    W ${bb.w} S ${bb.s} E ${bb.e} N ${bb.n}  (+${MARGIN_M} m)`);

  const query = overpassQuery(bb);
  const raw = await loadRaw(query, refresh);

  const types = { node: 0, way: 0, relation: 0 };
  for (const el of raw.elements) types[el.type]++;
  console.log(`raw: ${raw.elements.length} elements (${types.node} nodes, ${types.way} ways, ${types.relation} relations)`);
  if (raw.osm3s?.timestamp_osm_base) console.log(`raw: OSM data as of ${raw.osm3s.timestamp_osm_base}`);

  const { ground, notes } = bake(raw, bb);
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, JSON.stringify(ground));

  const { bounds } = ground;
  const count = (list) => list.reduce((s, f) => s + f.pts.length / 2, 0);
  console.log(`bounds: x ${bounds.minX}..${bounds.maxX}  z ${bounds.minZ}..${bounds.maxZ}  ` +
    `(${bounds.maxX - bounds.minX} m x ${bounds.maxZ - bounds.minZ} m)`);
  console.log(`roads:  ${ground.roads.length} lines, ${count(ground.roads)} points`);
  const byClass = {};
  for (const r of ground.roads) byClass[r.k] = (byClass[r.k] ?? 0) + 1;
  console.log('        ' + Object.entries(byClass).sort((a, c) => c[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log(`paths:  ${ground.paths.length} lines, ${count(ground.paths)} points`);
  const byKind = {};
  for (const p of ground.paths) byKind[p.k] = (byKind[p.k] ?? 0) + 1;
  console.log('        ' + Object.entries(byKind).map(([k, v]) => `${k} ${v}`).join(', '));
  console.log(`rails:  ${ground.rails.length} lines, ${count(ground.rails)} points`);
  for (const [k, polys] of Object.entries(ground.areas)) {
    const pts = polys.reduce((s, rings) => s + rings.reduce((q, r) => q + r.length / 2, 0), 0);
    const holes = polys.reduce((s, rings) => s + rings.length - 1, 0);
    console.log(`areas.${k}: ${polys.length} polygons, ${holes} holes, ${pts} points`);
  }
  console.log(`trees:  ${ground.trees.length / 2}  (${notes.treeNodes} tree nodes, ${notes.treeRows} rows -> ` +
    `${notes.treeRowSamples} samples, ${notes.treeDupes} dropped as closer than ${TREE_MIN_GAP_M} m, rest outside the map)`);
  console.log(`notes:  ${notes.tunnels} tunnel ways dropped, ${notes.relations} relations ` +
    `(${notes.relationsSkipped} skipped), ${notes.openRings} unclosable rings dropped, ${notes.holes} holes kept, ` +
    `${notes.orphanHoles} holes without an outer, ${notes.clippedPolys} polygons clipped to the map, ` +
    `${notes.tinyPolys} tiny polygons dropped`);
  console.log(`files:  ${CACHE} ${kb((await stat(CACHE)).size)}`);
  console.log(`        ${OUT} ${kb((await stat(OUT)).size)}`);
}

main().catch((err) => {
  console.error('fetch_ground failed:', err.message);
  process.exit(1);
});
