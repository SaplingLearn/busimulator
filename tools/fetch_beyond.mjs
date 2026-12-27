#!/usr/bin/env node
// The town round the map, from public records: tools/beyond-snapshot/*.json.gz (its README says whose they are).
//
//   node tools/fetch_beyond.mjs            what tools/cache/beyond/ does not hold is fetched, then the snapshot is written
//
// After it `node tools/bake_beyond.mjs` (offline). Only boxes are sent, one after another with a pause; no names, addresses,
// parcels or owners are asked for or kept. Everything is stored in decimetres of the world (src/frame.js), as differences
// from the point before, so that the files stay small.
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { fromWorld, toWorld } from '../src/frame.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), RAW = resolve(ROOT, 'tools/cache/beyond'), OUT = resolve(ROOT, 'tools/beyond-snapshot');
export const MAP = { minX: -1469, maxX: 1564, minZ: -657, maxZ: 608 }; // `bounds` of public/data/ground.json
export const REACH = 900, FAR = 3400, TALL = 29;                          // m beyond it: every house; only what is at least TALL high
const AGENT = 'campus-sim-ground-bake/0.1', pause = (s) => new Promise((ok) => { setTimeout(ok, s * 1000); });

// ---- fetching -------------------------------------------------------------------------------------------
async function get(url, q) {
  for (let n = 0; ; n++) {
    try {
      const r = await fetch(q ? `${url}?${new URLSearchParams(q)}` : url, { headers: { 'User-Agent': AGENT }, signal: AbortSignal.timeout(90_000) });
      if (r.ok) return q ? await r.json() : await r.text();
      throw new Error(`${r.status} ${(await r.text()).slice(0, 200)}`);
    } catch (err) { if (n > 2) throw err; await pause(5); }
  }
}
async function arcgis(url, box, outFields, where = '1=1', n = 2000) {
  const out = [];
  for (;;) {
    const d = await get(url, { where, geometry: box.join(), geometryType: 'esriGeometryEnvelope', inSR: 4326, outSR: 4326, spatialRel: 'esriSpatialRelIntersects', outFields, returnGeometry: true, geometryPrecision: 6, resultOffset: out.length, resultRecordCount: n, orderByFields: 'OBJECTID', f: 'json' });
    if (d.error) throw new Error(JSON.stringify(d.error));
    out.push(...d.features);
    if (!d.exceededTransferLimit) return out;
    await pause(1);
  }
}
const box = (m) => { const [w, s] = fromWorld(MAP.minX - m, MAP.maxZ + m), [e, n] = fromWorld(MAP.maxX + m, MAP.minZ - m); return [w, s, e, n]; };
/** The ring round the map in twelve boxes. */
function ringBoxes() {
  const [W, S, E, N] = box(REACH + 60), [w, s, e, n] = box(-20), cut = (a, b, c, d, nx, ny) => Array.from({ length: nx * ny }, (_, k) => { const i = k % nx, j = Math.floor(k / nx); return [a + (c - a) * i / nx, b + (d - b) * j / ny, a + (c - a) * (i + 1) / nx, b + (d - b) * (j + 1) / ny]; });
  return [...cut(W, S, w, N, 1, 3), ...cut(e, S, E, N, 1, 3), ...cut(w, n, e, N, 3, 1), ...cut(w, S, e, s, 3, 1)];
}
async function raw(file, make) {
  const f = resolve(RAW, file);
  if (!existsSync(f)) { mkdirSync(dirname(f), { recursive: true }); console.log(`fetching ${file}`); const v = await make(); writeFileSync(f, typeof v === 'string' ? v : JSON.stringify(v)); await pause(5); }
  return f.endsWith('.json') ? JSON.parse(readFileSync(f, 'utf8')) : readFileSync(f, 'utf8');
}
const BOSTON = 'https://gis.bostonplans.org/hosting/rest/services/Boston_Building_Roofprints/FeatureServer/15/query';
const COVER = 'https://arcgisserver.digital.mass.gov/arcgisserver/rest/services/AGOL/LandCoverLandUse2016/FeatureServer/0/query';
const TREES = 'https://services.arcgis.com/sFnw0xNflSi8J0uh/arcgis/rest/services/BPRD_Trees/FeatureServer/0/query';
const CAMBRIDGE = 'https://data.cambridgema.gov/resource/';
const within = ([w, s, e, n]) => `within_box(the_geom,${n},${w},${s},${e})`;

// ---- small tools ----------------------------------------------------------------------------------------
const dm = (v) => Math.round(v * 10);
const world = (ring) => ring.map(([lng, lat]) => toWorld(lng, lat));
const inside = (x, z, m = 0) => x > MAP.minX - m && x < MAP.maxX + m && z > MAP.minZ - m && z < MAP.maxZ + m;
/** Douglas and Peucker; closed: a ring without its first point repeated. */
function thin(p, tol, closed = false) {
  if (p.length < 4) return p;
  if (closed) { // cut where it is farthest from the first point
    let k = 0, d = -1; p.forEach((q, i) => { const e = Math.hypot(q[0] - p[0][0], q[1] - p[0][1]); if (e > d) { d = e; k = i; } });
    return [...thin(p.slice(0, k + 1), tol).slice(0, -1), ...thin([...p.slice(k), p[0]], tol).slice(0, -1)];
  }
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const todo = [[0, p.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop(), [ax, az] = p[a], dx = p[b][0] - ax, dz = p[b][1] - az, L = dx * dx + dz * dz || 1e-9; let far = tol, at = -1;
    for (let i = a + 1; i < b; i++) { const t = Math.max(0, Math.min(1, ((p[i][0] - ax) * dx + (p[i][1] - az) * dz) / L)), d = Math.hypot(ax + dx * t - p[i][0], az + dz * t - p[i][1]); if (d > far) { far = d; at = i; } }
    if (at > 0) { keep[at] = 1; todo.push([a, at], [at, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
const area = (r) => { let a = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; }); return a / 2; };
const middle = (r) => { let x = 0, z = 0, A = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], c = p[0] * q[1] - q[0] * p[1]; A += c; x += (p[0] + q[0]) * c; z += (p[1] + q[1]) * c; }); return Math.abs(A) < 1e-6 ? r[0] : [x / (3 * A), z / (3 * A)]; };
const open = (r) => (r.length > 1 && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 0.01 ? r.slice(0, -1) : r);
/** Points as differences from the point before, in decimetres. */
const pack = (pts) => { let x = 0, z = 0; const out = []; for (const p of pts) { const a = dm(p[0]), b = dm(p[1]); out.push(a - x, b - z); x = a; z = b; } return out; };
function write(id, head, rows) {
  const f = resolve(OUT, `${id}.json.gz`), b = gzipSync(JSON.stringify({ id, ...head, rows }), { level: 9 });
  mkdirSync(OUT, { recursive: true }); writeFileSync(f, b); console.log(`${id}: ${rows.length} rows, ${(b.length / 1024).toFixed(0)} kB`);
}

// ---- OpenStreetMap ----------------------------------------------------------------------------------------
function readOsm(texts) {
  const nodes = new Map(), ways = new Map(), rels = new Map(), un = (s) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  for (const t of texts) {
    let cur = null;
    for (const line of t.split('\n')) {
      const s = line.trimStart(), a = (k) => s.match(new RegExp(` ${k}="([^"]*)"`))?.[1];
      if (s.startsWith('<node ')) nodes.set(a('id'), (cur = { p: toWorld(+a('lon'), +a('lat')), tags: {} }));
      else if (s.startsWith('<way ')) ways.set(a('id'), (cur = { nd: [], tags: {} }));
      else if (s.startsWith('<relation ')) rels.set(a('id'), (cur = { m: [], tags: {} }));
      else if (s.startsWith('<nd ')) cur.nd.push(a('ref'));
      else if (s.startsWith('<member ')) cur.m.push([a('type'), a('ref'), a('role')]);
      else if (s.startsWith('<tag ')) cur.tags[a('k')] = un(a('v'));
    }
  }
  const line = (w) => w.nd.map((n) => nodes.get(n)?.p).filter(Boolean), closed = (w) => w.nd.length > 3 && w.nd[0] === w.nd.at(-1);
  /** Everything with an area: { tags, rings } with the outer ring first. */
  const shapes = [];
  for (const w of ways.values()) if (closed(w)) shapes.push({ tags: w.tags, rings: [open(line(w))] });
  for (const r of rels.values()) {
    if (r.tags.type !== 'multipolygon') continue;
    const rings = { outer: [], inner: [] };
    for (const role of ['outer', 'inner']) {
      const parts = r.m.filter((m) => m[0] === 'way' && (m[2] || 'outer') === role).map((m) => ways.get(m[1])).filter(Boolean).map((w) => [...w.nd]);
      while (parts.length) { // member ways joined end to end
        let c = parts.pop();
        for (let go = true; go && c[0] !== c.at(-1);) { go = false; for (let i = 0; i < parts.length; i++) { const p = parts[i]; if (p[0] === c.at(-1)) c = [...c, ...p.slice(1)]; else if (p.at(-1) === c.at(-1)) c = [...c, ...p.reverse().slice(1)]; else if (p.at(-1) === c[0]) c = [...p, ...c.slice(1)]; else if (p[0] === c[0]) c = [...p.reverse(), ...c.slice(1)]; else continue; parts.splice(i, 1); go = true; break; } }
        const pts = c.map((n) => nodes.get(n)?.p).filter(Boolean);
        if (pts.length > 3) rings[role].push({ pts: c[0] === c.at(-1) ? open(pts) : pts, whole: c[0] === c.at(-1) }); // (a piece of a lake whose other ways lie outside every box: closed as it is)
      }
    }
    for (const o of rings.outer) shapes.push({ tags: r.tags, whole: o.whole, rings: [o.pts, ...(rings.outer.length === 1 ? rings.inner.map((q) => q.pts) : [])] });
  }
  return { nodes, ways, shapes, line };
}
// the widths and sides of tools/fetch_ground.mjs, so that a street is as wide on both sides of the map's edge
const WIDTH = { motorway: 11, trunk: 9, primary: 11, secondary: 9.5, tertiary: 8.5, unclassified: 7, residential: 7, living_street: 5.5, service: 4, busway: 4, road: 6, motorway_link: 5.5, trunk_link: 5.5, primary_link: 5, secondary_link: 5, tertiary_link: 5 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function roadWidth(t) {
  const k = t.highway; let d = k === 'service' ? { driveway: 3, alley: 3.6, parking_aisle: 5.5, 'drive-through': 3 }[t.service] ?? 4 : WIDTH[k];
  const lanes = parseInt(t.lanes, 10), w = parseFloat(t.width);
  if (lanes > 0 && k !== 'service') return clamp(lanes * 3.3 + (/^(motorway|trunk)/.test(k) ? 1.5 : /_link$/.test(k) ? 1 : 2), 3.5, 30);
  if (w > 0) return w <= d * 1.4 ? clamp(w, 2.5, 30) : t.oneway === 'yes' ? d : Math.min(w * 0.65, d * 1.4);
  if (t.oneway === 'yes' && !/_link$|^service$|^busway$/.test(k)) d *= 0.75;
  return d;
}
function noSidewalk(t) {
  const no = (v) => v === 'no' || v === 'none'; let l = no(t.sidewalk) || no(t['sidewalk:both']), r = l;
  if (t.sidewalk === 'left' || no(t['sidewalk:right'])) r = true;
  if (t.sidewalk === 'right' || no(t['sidewalk:left'])) l = true;
  return l && r ? 1 : l ? 2 : r ? 3 : 0;
}
const layer = (t) => { const l = parseInt(t.layer, 10); return Number.isFinite(l) ? l : t.bridge && t.bridge !== 'no' ? 1 : 0; };
const below = (t) => (t.tunnel && t.tunnel !== 'no') || t.location === 'underground' || t.indoor === 'yes' || t.covered === 'yes';
const AREA = (t) => (t.natural === 'water' || t.waterway === 'riverbank' ? 'water' : t.natural === 'sand' || t.natural === 'beach' ? 'sand' : t.leisure === 'pitch' ? 'pitch' : t.leisure === 'playground' ? 'yard' : t.natural === 'wood' || t.landuse === 'forest' ? 'wood'
  : /^(park|garden|common|dog_park|golf_course)$/.test(t.leisure ?? '') || /^(grass|recreation_ground|village_green|cemetery|allotments|meadow)$/.test(t.landuse ?? '') || t.natural === 'wetland' || t.natural === 'scrub' ? 'grass'
    : t.amenity === 'parking' && !/underground|multi-storey|rooftop/.test(t.parking ?? '') && !t.building ? 'parking' : (t.highway === 'pedestrian' || t.place === 'square') ? 'plaza' : null);

// ---- the snapshot -----------------------------------------------------------------------------------------
async function main() {
  const today = (process.env.FETCHED ?? new Date().toISOString().slice(0, 10));
  const osmHead = { name: 'OpenStreetMap', holder: 'OpenStreetMap contributors', page: 'https://www.openstreetmap.org/copyright', licence: 'Open Database License (ODbL) 1.0', licenceUrl: 'https://opendatacommons.org/licenses/odbl/1-0/', fetched: today, unit: 'decimetres of src/frame.js, each point as the difference from the one before' };
  const pddl = { licence: 'Public Domain Dedication and License (PDDL) 1.0', licenceUrl: 'https://opendatacommons.org/licenses/pddl/1-0/', fetched: today, unit: osmHead.unit };
  const kept = existsSync(resolve(RAW, 'osm')) ? readdirSync(resolve(RAW, 'osm')) : [], texts = [];
  if (kept.length) for (const f of kept) texts.push(readFileSync(resolve(RAW, 'osm', f), 'utf8'));
  else for (const [i, b] of ringBoxes().entries()) texts.push(await raw(`osm/${i}.osm`, () => get(`https://api.openstreetmap.org/api/0.6/map?bbox=${b.map((v) => v.toFixed(6)).join()}`)));
  const osm = readOsm(texts), near = (p, m = REACH) => p.some(([x, z]) => inside(x, z, m));

  const lines = [];
  for (const w of osm.ways.values()) {
    const t = w.tags, p = osm.line(w); if (p.length < 2 || below(t) || !near(p) || p.every(([x, z]) => inside(x, z, -30))) continue;
    if (WIDTH[t.highway] && !(t.highway === 'service' && /parking_aisle|driveway|drive-through/.test(t.service ?? ''))) lines.push([t.highway, dm(roadWidth(t)), layer(t), noSidewalk(t), t.oneway === 'yes' ? 1 : 0, parseInt(t.lanes, 10) || 0, pack(thin(p, 0.4))]);
    else if (/^(rail|light_rail)$/.test(t.railway ?? '')) lines.push([t.railway, 28, layer(t), 1, 0, 0, pack(thin(p, 0.4))]);
    else if (/^(cycleway|path|pedestrian|footway)$/.test(t.highway ?? '') && !/sidewalk|crossing|access_aisle|traffic_island/.test(t.footway ?? t.cycleway ?? '') && t.area !== 'yes') lines.push([t.highway === 'cycleway' ? 'cycleway' : 'path', dm(clamp(parseFloat(t.width) || (t.highway === 'cycleway' ? 2.8 : t.highway === 'pedestrian' ? 5 : 2.2), 1.5, 8)), layer(t), 1, 0, 0, pack(thin(p, 0.6))]);
  }
  write('openstreetmap-lines', { ...osmHead, fields: ['kind', 'width dm', 'layer', 'sides without a sidewalk: 1 both, 2 left, 3 right', 'one way', 'lanes', 'points'] }, lines);
  const areas = [];
  for (const s of osm.shapes) {
    const k = AREA(s.tags); if (!k || below(s.tags) || layer(s.tags) < 0 || s.rings[0].length < 3 || Math.abs(area(s.rings[0])) < 60 || !near(s.rings[0]) && k !== 'water' || s.rings[0].every(([x, z]) => inside(x, z, -30))) continue;
    areas.push([k, ...s.rings.map((r) => pack(thin(r, k === 'water' ? 1 : 0.7, true)))]);
  }
  write('openstreetmap-areas', { ...osmHead, fields: ['kind', 'outer ring', 'holes ...'] }, areas);
  const houses = [];
  for (const s of osm.shapes) {
    const t = s.tags, r = s.rings[0]; if (!t.building || t.building === 'no' || /^(roof|bridge|ruins|tent|container|guardhouse)$/.test(t.building) || below(t) || layer(t) < 0 || r.length < 3 || Math.abs(area(r)) < 30) continue;
    const [x, z] = middle(r); if (!inside(x, z, REACH) || inside(x, z)) continue;
    houses.push([t.building, parseFloat(t['building:levels']) || 0, dm(parseFloat(t.height) || 0), t['roof:shape'] ?? '', t.amenity === 'place_of_worship' ? 1 : 0, pack(thin(r, 0.35, true))]);
  }
  write('openstreetmap-buildings', { ...osmHead, fields: ['kind', 'storeys', 'height dm', 'roof', 'place of worship', 'outline'] }, houses);

  // ---- buildings with measured heights
  const boston = (list) => list.flatMap(({ attributes: a, geometry: g }) => {
    if (!g?.rings?.length || /demolish|proposed/i.test(a.Status ?? '')) return [];
    const rings = g.rings.map((r) => open(world(r))).filter((r) => r.length > 2 && Math.abs(area(r)) > 12), high = (a.Bld_Height_Ft ?? 0) * 0.3048;
    const outer = rings.filter((r) => area(r) * area(rings[0]) > 0); // esri: holes turn the other way round
    return outer.map((r) => [a.Bld_Use ?? '', +String(a.BLD_ID ?? '').replace(/\D/g, ''), high, r]);
  });
  const cambridge = (list) => list.flatMap((b) => (b.the_geom?.coordinates ?? []).map((p) => [b.type, (+b.elev_gl || 0) * 0.3048, (+b.top_gl || 0) * 0.3048, open(world(p[0]))])); // (feet)
  const put = (id, name, holder, page, updated, fields, rows) => write(id, { name, holder, page, ...pddl, updated, fields }, rows);
  const wanted = (r, m) => { const [x, z] = middle(r); return inside(x, z, m) && !inside(x, z); };
  const bHouses = boston(await raw('boston.json', () => arcgis(BOSTON, box(REACH + 30), 'OBJECTID,BLD_ID,Bld_Use,Bld_Height_Ft,Status')));
  put('boston-buildings', 'Boston Buildings with Roof Breaks', 'City of Boston', 'https://data.boston.gov/dataset/boston-buildings-with-roof-breaks', '2026-12-26', ['use', 'building', 'height dm', 'outline'], bHouses.filter((b) => wanted(b[3], REACH)).map(([u, id, h, r]) => [u, id, dm(h), pack(thin(r, 0.35, true))]));
  const bTall = boston(await raw('boston-tall.json', () => arcgis(BOSTON, box(FAR), 'OBJECTID,BLD_ID,Bld_Use,Bld_Height_Ft,Status', 'Bld_Height_Ft>95')));
  const cSelect = 'the_geom,type,elev_gl,top_gl', cAll = (where) => get(`${CAMBRIDGE}5zhg-nwb3.json`, { $limit: 20000, $where: where, $select: cSelect });
  const cHouses = cambridge(await raw('cambridge.json', () => cAll(within(box(REACH + 30)))));
  put('cambridge-buildings', 'Buildings', 'City of Cambridge', 'https://data.cambridgema.gov/d/5zhg-nwb3', '2026-12', ['kind', 'eaves dm', 'top dm', 'outline'], cHouses.filter((b) => b[0] === 'BLDG' && wanted(b[3], REACH)).map(([k, e, h, r]) => [k, dm(e), dm(h), pack(thin(r, 0.35, true))]));
  const cTall = cambridge(await raw('cambridge-tall.json', () => cAll(within(box(FAR))))).filter((b) => b[2] > TALL);
  const tall = [...bTall.map(([, , h, r]) => [h, r]), ...cTall.map(([, , h, r]) => [h, r])].filter(([h, r]) => h >= TALL && Math.abs(area(r)) > 80 && wanted(r, FAR) && !wanted(r, REACH));
  put('tall-buildings', 'Boston Buildings with Roof Breaks; Cambridge Buildings: only the tall ones farther out', 'City of Boston, City of Cambridge', 'https://data.boston.gov/dataset/boston-buildings-with-roof-breaks', '2026-12-26', ['height dm', 'outline'], tall.map(([h, r]) => [dm(h), pack(thin(r, 1.2, true))]));

  // ---- trees
  const trees = [], add = (lng, lat, kind, size) => { const [x, z] = toWorld(lng, lat); if (inside(x, z, REACH) && !inside(x, z)) trees.push([dm(x), dm(z), String(kind ?? '').toLowerCase().split(/[,(]/)[0].trim(), Math.round(+size || 0)]); };
  for (const [a, b, k, d] of await raw('trees-boston.json', async () => (await arcgis(TREES, box(REACH), 'spp_com,dbh')).map((f) => [f.geometry.x, f.geometry.y, f.attributes.spp_com, f.attributes.dbh]))) add(a, b, k, d);
  for (const t of await raw('trees-cambridge.json', () => get(`${CAMBRIDGE}82zb-7qc9.json`, { $limit: 20000, $select: 'the_geom,commonname,diameter,sitetype', $where: within(box(REACH)) }))) if (t.the_geom && t.sitetype === 'Tree') add(...t.the_geom.coordinates, t.commonname, t.diameter);
  let mapped = 0; for (const n of osm.nodes.values()) if (n.tags.natural === 'tree' && inside(...n.p, REACH) && !inside(...n.p)) { trees.push([dm(n.p[0]), dm(n.p[1]), String(n.tags.genus ?? n.tags.species ?? '').toLowerCase().split(' ')[0], 0]); mapped++; }
  trees.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  put('trees', `BPRD Trees; Cambridge Street Trees; and ${mapped} of OpenStreetMap (ODbL 1.0)`, 'City of Boston, City of Cambridge, OpenStreetMap contributors', 'https://data.boston.gov/dataset/bprd-trees', '2026-12-21', ['x dm', 'z dm', 'kind', 'trunk, inches'], trees);

  // ---- land cover: a raster of 4 m, row after row from the north-west, as runs [class, length]
  const S = 4, x0 = MAP.minX - REACH, z0 = MAP.minZ - REACH, w = Math.ceil((MAP.maxX - MAP.minX + 2 * REACH) / S), h = Math.ceil((MAP.maxZ - MAP.minZ + 2 * REACH) / S), cells = new Uint8Array(w * h);
  const CLASS = { Impervious: 0, 'Developed Open Space': 1, Grassland: 1, 'Deciduous Forest': 2, 'Evergreen Forest': 2, 'Scrub/Shrub': 2, 'Palustrine Forested Wetland': 2, 'Palustrine Emergent Wetland': 1, 'Palustrine Scrub/Shrub Wetland': 2, Water: 3, 'Bare Land': 4, 'Unconsolidated Shore': 4 };
  for (const [i, b] of ringBoxes().entries()) for (const { attributes: a, geometry: g } of await raw(`landcover/${i}.json`, () => arcgis(COVER, b, 'OBJECTID,COVERNAME', '1=1', 1000))) {
    const c = CLASS[a.COVERNAME]; if (!c || !g?.rings) continue;
    const E = []; let lo = Infinity, hi = -Infinity; // even-odd over all rings
    for (const r of g.rings) { const p = world(r); for (let k = 0; k + 1 < p.length; k++) { const [ax, az] = p[k], [bx, bz] = p[k + 1]; if (az === bz) continue; E.push(ax, az, bx, bz); lo = Math.min(lo, az, bz); hi = Math.max(hi, az, bz); } }
    for (let j = Math.max(0, Math.ceil((lo - z0) / S - 0.5)); j < h && z0 + (j + 0.5) * S <= hi; j++) {
      const z = z0 + (j + 0.5) * S, xs = [];
      for (let k = 0; k < E.length; k += 4) if ((E[k + 1] > z) !== (E[k + 3] > z)) xs.push(E[k] + (E[k + 2] - E[k]) * (z - E[k + 1]) / (E[k + 3] - E[k + 1]));
      xs.sort((p, q) => p - q);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let q = Math.max(0, Math.ceil((xs[k] - x0) / S - 0.5)); q < w && x0 + (q + 0.5) * S <= xs[k + 1]; q++) cells[j * w + q] = c;
    }
  }
  const runs = []; for (let i = 0; i < cells.length;) { let n = 1; while (i + n < cells.length && cells[i + n] === cells[i]) n++; runs.push(cells[i], n); i += n; }
  write('land-cover', { name: '2016 Land Cover/Land Use', holder: 'MassGIS (Bureau of Geographic Information), Commonwealth of Massachusetts', page: 'https://www.mass.gov/info-details/massgis-data-2016-land-coverland-use', licence: 'Public record of the Commonwealth of Massachusetts; MassGIS asks to be named as the source', fetched: today, x0, z0, cell: S, w, h, fields: ['runs: class, length ...'], classes: ['paved', 'grass', 'trees', 'water', 'bare'] }, [runs]);
}
await main();
