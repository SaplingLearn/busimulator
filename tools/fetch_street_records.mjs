#!/usr/bin/env node
// Real places of street things, from public records -> public/data/street-records.json.
//
//   node tools/fetch_street_records.mjs             bake from tools/city-snapshot/ (offline)
//   node tools/fetch_street_records.mjs --refresh   fetch the records again first, then bake
//   node tools/fetch_street_records.mjs --check     bake, compare with the file, write nothing
//
// Run it after `ground`, `ground:patch` and `roadnet` (places are cleaned against that map) and after building
// changes (nothing may stand in a wall). Which source gives what, with licence and date: SOURCES
// below, tools/city-snapshot/README.md and docs/streets/reports/records.md. src/street-records.js
// reads the result and documents every list.
//
// Rules: nothing is fetched whose licence is not stated; the clients name themselves only as
// "street-records-bake"; names of inspectors, notes and the wording of signs are not kept.
import { WALKWAY } from '../src/warren-works.js';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { toWorld, fromWorld } from '../src/frame.js';
import { buildCollision, decodeGlbSegments, BAKED_SEGMENTS_PATH } from '../src/collision.js';
import { buildRoadnet } from '../src/roadnet.js';
import { trees_landscape_plan } from '../src/trees-landscape.js';
import { LAMP_LOOK_NAMES } from '../src/lamp-looks.js';
import { applyStreetRecords, inRing } from '../src/street-records.js';
import { placeCityLamps } from '../src/citylights.js';
import { COVER_PATH, withCover } from '../src/cover.js';
import { roofs } from './heights.mjs';
import { buildTransitLayout } from '../src/transit-data.js';
import { createSurface } from '../src/surface.js';
import { createDecks } from '../src/streets/decks.js';
import { levelWays } from '../src/streets/river.js';
import { trackRuns } from '../src/ground-paving.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SNAP = path.join(ROOT, 'tools/city-snapshot'), OUT = path.join(ROOT, 'public/data/street-records.json');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
const UA = 'street-records-bake/1.0';
const ground = readJson('public/data/ground.json'), B = ground.bounds;

// ---- sources -------------------------------------------------------------------------------------
const GIS = 'https://gisportal.boston.gov/arcgis/rest/services', AGO = 'https://services.arcgis.com/sFnw0xNflSi8J0uh/arcgis/rest/services';
const CITY = 'https://data.boston.gov/dataset/', CAM = 'https://data.cambridgema.gov/';
const PDDL = { licence: 'Public Domain Dedication and License (PDDL) 1.0', licenceUrl: 'https://opendatacommons.org/licenses/pddl/1-0/' };
const boston = (id, name, page, url, updated, fields, extra = {}) => ({ id, name, holder: 'City of Boston', page: page.startsWith('http') ? page : CITY + page, ...PDDL, updated, kind: 'arcgis', url, fields, ...extra });
const cambridge = (id, name, set, updated, fields) => ({ id, name, holder: 'City of Cambridge', page: `${CAM}d/${set}`, ...PDDL, updated, kind: 'socrata', url: `${CAM}resource/${set}.json`, fields });
export const SOURCES = [
  boston('boston-trees', 'BPRD Trees (street and park trees)', 'bprd-trees', `${AGO}/BPRD_Trees/FeatureServer/0`, '2026-12-21', ['spp_com', 'spp_bot', 'dbh', 'numberof_st']),
  boston('boston-lights', 'Streetlight Locations', 'streetlight-locations', `${GIS}/Infrastructure/OpenData/MapServer/11`, '2019', []),
  boston('boston-hydrants', 'Fire Hydrants', 'fire-hydrants', `${GIS}/PublicSafety/OpenData/MapServer/0`, '2019-01', []),
  boston('boston-signals', 'Traffic Signals', 'traffic-signals', `${GIS}/Infrastructure/OpenData/MapServer/12`, '2024-11-15', []),
  boston('boston-ramps', 'Pedestrian Ramp Inventory', 'pedestrian-ramp-inventory', `${GIS}/Infrastructure/OpenData/MapServer/3`, '2014', ['swk_matl', 'matl']),
  boston('boston-sidewalks', 'Sidewalk Inventory', 'sidewalk-inventory', `${GIS}/Infrastructure/OpenData/MapServer/0`, '2014', ['material', 'swk_width', 'curb_type', 'curb_rev'], { tol: 0.35, rings: true }),
  boston('boston-kerbs', 'Curbs', 'https://bostonopendata-boston.opendata.arcgis.com/', `${GIS}/Infrastructure/OpenData/MapServer/6`, '2011', [], { tol: 0.2 }),
  boston('boston-catch-basins', 'Catch Basin', 'https://bostonopendata-boston.opendata.arcgis.com/', `${AGO}/Catch_Basin/FeatureServer/0`, '2015-02', ['SYMBOL_ROT', 'CURB_OPEN_']),
  boston('boston-meters', 'Parking Meters', 'parking-meters', `${GIS}/Infrastructure/OpenData/MapServer/9`, '2024-05-20', []),
  boston('boston-bike-share', 'Blue Bike Stations', 'blue-bike-stations', `${AGO}/Blue_Bike_Stations/FeatureServer/0`, '2026-12-01', ['Total_docks']),
  boston('boston-signs', 'Signs (Cartegraph)', 'signs-cartegraph', `${CITY}915c8942-6309-412d-bb8c-28c17b003a17/resource/82e683a0-b2bb-4caf-b34c-7a6cbeadba0e/download/tmpp0a9nwy6.csv`, '2026-12-20',
    ['mutcd_code_field', 'width_field_amount', 'height_field_amount', 'sign_direction_field', 'support_field'], { kind: 'csv', key: 'oid', keep: (r) => !['Removed', 'Proposed'].includes(r.asset_status_field) && !r.retired_field }),
  boston('boston-compactors', 'Big Belly Locations', 'big-belly-locations', `${CITY}8ea35b68-534e-4ded-af07-c224cf4b71dc/resource/15e7fa44-b9a8-42da-82e1-304e43460095/download/big-belly-locations.csv`, '2014', [], { kind: 'csv', point: 'Location' }),
  boston('boston-contours', '2011 Contours, 1 ft', '2011-contours-1ft', `${GIS}/EnvironmentEnergy/Contours/MapServer/0`, '2011-04', ['elev'], { kind: 'contours' }),
  cambridge('cambridge-trees', 'Street Trees', '82zb-7qc9', '2026-12-16', ['commonname', 'scientific', 'diameter', 'sitetype']),
  cambridge('cambridge-hydrants', 'Hydrants', 'b3it-aidj', '2026-12-16', []),
  { id: 'openstreetmap', name: 'OpenStreetMap', holder: 'OpenStreetMap contributors', page: 'https://www.openstreetmap.org/copyright', licence: 'Open Database License (ODbL) 1.0', licenceUrl: 'https://opendatacommons.org/licenses/odbl/1-0/', updated: '2026-12-22', kind: 'overpass' },
  { id: 'openstreetmap-boundary', name: 'OpenStreetMap, town line of Boston', holder: 'OpenStreetMap contributors', page: 'https://www.openstreetmap.org/copyright', licence: 'Open Database License (ODbL) 1.0', licenceUrl: 'https://opendatacommons.org/licenses/odbl/1-0/', updated: '2026-12-22', kind: 'boundary' },
];

// ---- fetching (only with --refresh) -------------------------------------------------------------
const [W0, S0] = fromWorld(B.minX - 5, B.maxZ + 5), [E0, N0] = fromWorld(B.maxX + 5, B.minZ - 5);
const inBox = (lng, lat) => lng > W0 && lng < E0 && lat > S0 && lat < N0;
const r6 = (v) => Math.round(v * 1e6) / 1e6, r7 = (v) => Math.round(v * 1e7) / 1e7;
async function get(url, opts = {}) {
  for (let k = 0; ; k++) {
    try {
      const res = await fetch(url, { ...opts, headers: { 'User-Agent': UA, ...opts.headers }, signal: AbortSignal.timeout(110000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (e) { if (k >= 2) throw new Error(`${url.slice(0, 100)}: ${e.message}`); await new Promise((r) => setTimeout(r, 2000 * (k + 1))); }
  }
}
/** Douglas-Peucker on [[lng, lat], ...] with a tolerance in metres */
function simplify(p, tol) {
  if (!tol || p.length < 3) return p;
  const w = p.map(([a, b]) => toWorld(a, b)), keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const st = [[0, p.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let bd = tol, bi = -1;
    const dx = w[b][0] - w[a][0], dz = w[b][1] - w[a][1], L = dx * dx + dz * dz;
    for (let i = a + 1; i < b; i++) {
      const t = L ? Math.max(0, Math.min(1, ((w[i][0] - w[a][0]) * dx + (w[i][1] - w[a][1]) * dz) / L)) : 0;
      const d = Math.hypot(w[a][0] + dx * t - w[i][0], w[a][1] + dz * t - w[i][1]);
      if (d > bd) { bd = d; bi = i; }
    }
    if (bi > 0) { keep[bi] = 1; st.push([a, bi], [bi, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
function* parseCsv(text) {
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell.replace(/\r$/, '')); yield row; row = []; cell = ''; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); yield row; }
}
async function arcgis(s) {
  const all = [];
  for (let off = 0; ; ) {
    const q = new URLSearchParams({ where: '1=1', geometry: [W0, S0, E0, N0].join(','), geometryType: 'esriGeometryEnvelope', inSR: '4326', outSR: '4326', spatialRel: 'esriSpatialRelIntersects', outFields: s.fields.join(',') || (s.url.includes('PublicSafety') ? 'objectid_1' : ''), geometryPrecision: '7', resultOffset: String(off), resultRecordCount: '1000', f: 'json' });
    const j = JSON.parse(await get(`${s.url}/query?${q}`));
    if (j.error) throw new Error(`${s.id}: ${JSON.stringify(j.error)}`);
    all.push(...j.features);
    if (!j.exceededTransferLimit || !j.features.length) break;
    off += j.features.length;
  }
  return all;
}
const tidy = (v) => (typeof v === 'string' ? v.trim() : v ?? '');
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
async function overpass(query) {
  let last;
  for (const host of OVERPASS) { try { return JSON.parse(await get(host, { method: 'POST', body: new URLSearchParams({ data: query }) })); } catch (e) { last = e; } }
  throw last;
}
/** outer ways of a boundary relation joined into rings, cut to the map box */
function joinRings(rel) {
  const parts = rel.members.filter((m) => m.type === 'way' && m.role === 'outer' && m.geometry).map((m) => m.geometry.map((p) => [p.lon, p.lat])), rings = [];
  const same = (a, b) => a[0] === b[0] && a[1] === b[1];
  while (parts.length) {
    let r = parts.shift();
    while (!same(r[0], r.at(-1))) {
      const i = parts.findIndex((p) => same(p[0], r.at(-1)) || same(p.at(-1), r.at(-1)));
      if (i < 0) throw new Error('the boundary does not close');
      const p = parts.splice(i, 1)[0]; r = r.concat((same(p[0], r.at(-1)) ? p : p.reverse()).slice(1));
    }
    rings.push(r);
  }
  return rings.map(clipRing).filter((r) => r.length > 2).map((r) => simplify(r, 0.5));
}
async function fetchSource(s) {
  if (s.kind === 'boundary') {
    const j = await overpass('[out:json][timeout:60];relation["boundary"="administrative"]["admin_level"="8"]["name"="Boston"](42.2,-71.2,42.4,-70.9);out geom;');
    return joinRings(j.elements[0]).map((r) => [r.flat().map(r6)]);
  }
  if (s.kind === 'arcgis') {
    const rows = [];
    for (const f of await arcgis(s)) {
      const a = s.fields.map((k) => tidy(f.attributes[k]));
      if (f.geometry?.x != null) { if (inBox(f.geometry.x, f.geometry.y)) rows.push([r7(f.geometry.x), r7(f.geometry.y), ...a]); }
      else if (s.rings) rows.push([...a, f.geometry.rings.map((p) => simplify(p, s.tol).flat().map(r6)).filter((p) => p.length > 6)]);
      else for (const p of f.geometry?.paths ?? f.geometry?.rings ?? []) {
        const pts = simplify(p, s.tol);
        if (pts.length > 1) rows.push([...a, pts.flat().map(r6)]);
      }
    }
    return rows;
  }
  if (s.kind === 'socrata') {
    const q = new URLSearchParams({ $limit: '5000', $where: `within_box(the_geom,${N0},${W0},${S0},${E0})` });
    return JSON.parse(await get(`${s.url}?${q}`)).map((r) => [...r.the_geom.coordinates.map(r7), ...s.fields.map((k) => tidy(r[k]))]);
  }
  if (s.kind === 'csv') {
    const it = parseCsv(await get(s.url)), head = it.next().value, seen = new Map();
    for (const c of it) {
      const r = Object.fromEntries(head.map((h, i) => [h, c[i] ?? '']));
      const [lat, lng] = s.point ? r[s.point].replace(/[()]/g, '').split(',').map(Number) : [Number(r.latitude), Number(r.longitude)];
      if (!inBox(lng, lat) || (s.keep && !s.keep(r))) continue;
      seen.set(s.key ? r[s.key] : seen.size, [r7(lng), r7(lat), ...s.fields.map((k) => tidy(r[k]))]);
    }
    return [...seen.values()];
  }
  if (s.kind === 'contours') return contourGrid(await arcgis(s));
  // OpenStreetMap: nodes only, the tags the bake reads
  const bb = `(${S0},${W0},${N0},${E0})`;
  const sel = { highway: 'street_lamp|traffic_signals|bus_stop', amenity: 'bench|bicycle_parking|bicycle_rental|waste_basket|recycling|post_box|drinking_water', emergency: 'fire_hydrant', natural: 'tree', leisure: 'picnic_table' };
  const query = `[out:json][timeout:90];(${Object.entries(sel).map(([k, v]) => `node["${k}"~"^(${v})$"]${bb};`).join('')});out;`;
  const tags = ['lamp_mount', 'height', 'direction', 'material', 'support', 'capacity', 'backrest', 'shelter', 'bench', 'leaf_type', 'species', 'genus'];
  const j = await overpass(query);
  return j.elements.sort((a, b) => a.id - b.id).map((e) => {
    const k = Object.keys(sel).find((q) => new RegExp(`^(${sel[q]})$`).test(e.tags[q] ?? ''));
    return [e.lon, e.lat, e.tags[k], Object.fromEntries(tags.filter((t) => e.tags[t]).map((t) => [t, e.tags[t]]))];
  });
}
/** Sutherland-Hodgman against the map box */
function clipRing(p) {
  const cut = (pts, inside, meet) => pts.flatMap((b, i) => { const a = pts[(i + pts.length - 1) % pts.length], ia = inside(a), ib = inside(b); return ib ? (ia ? [b] : [meet(a, b), b]) : ia ? [meet(a, b)] : []; });
  const atX = (X) => (a, b) => [X, a[1] + ((b[1] - a[1]) * (X - a[0])) / (b[0] - a[0])], atY = (Y) => (a, b) => [a[0] + ((b[0] - a[0]) * (Y - a[1])) / (b[1] - a[1]), Y];
  let q = cut(p, (v) => v[0] >= W0, atX(W0));
  q = cut(q, (v) => v[0] <= E0, atX(E0)); q = cut(q, (v) => v[1] >= S0, atY(S0));
  return cut(q, (v) => v[1] <= N0, atY(N0));
}
const LAND_STEP = 20;
/** land heights on a grid: the nearest contour in each of 8 directions, weighted by distance */
function contourGrid(features) {
  const cell = 20, map = new Map(), key = (i, j) => i * 100003 + j;
  for (const f of features) for (const p of f.geometry.paths) {
    const w = p.map(([a, b]) => toWorld(a, b));
    for (let i = 0; i + 1 < w.length; i++) {
      const n = Math.max(1, Math.ceil(Math.hypot(w[i + 1][0] - w[i][0], w[i + 1][1] - w[i][1]) / 4));
      for (let k = 0; k < n; k++) { const x = w[i][0] + ((w[i + 1][0] - w[i][0]) * k) / n, z = w[i][1] + ((w[i + 1][1] - w[i][1]) * k) / n, q = key(Math.floor(x / cell), Math.floor(z / cell)); if (!map.has(q)) map.set(q, []); map.get(q).push(x, z, f.attributes.elev * 0.3048); }
    }
  }
  const nx = Math.ceil((B.maxX - B.minX) / LAND_STEP) + 1, nz = Math.ceil((B.maxZ - B.minZ) / LAND_STEP) + 1, h = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = B.minX + i * LAND_STEP, z = B.minZ + j * LAND_STEP, best = Array.from({ length: 8 }, () => [Infinity, 0]);
    for (let a = -4; a <= 4; a++) for (let b = -4; b <= 4; b++) {
      const l = map.get(key(Math.floor(x / cell) + a, Math.floor(z / cell) + b)) ?? [];
      for (let k = 0; k < l.length; k += 3) { const dx = l[k] - x, dz = l[k + 1] - z, d = Math.hypot(dx, dz), s = Math.floor(((Math.atan2(dz, dx) + Math.PI) / (2 * Math.PI)) * 8) % 8; if (d < best[s][0]) best[s] = [d, l[k + 2]]; }
    }
    let sw = 0, sh = 0;
    for (const [d, v] of best) if (d < 60) { const w = 1 / (d + 0.5) ** 2; sw += w; sh += w * v; }
    h.push(sw ? Math.round((sh / sw) * 10) : null);
  }
  return [{ x0: B.minX, z0: B.minZ, step: LAND_STEP, nx, nz, h }];
}
if (process.argv.includes('--refresh')) {
  const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));   // source ids: fetch just these
  fs.mkdirSync(SNAP, { recursive: true });
  const fetched = new Date().toISOString().slice(0, 10);
  const res = await Promise.allSettled(SOURCES.filter((s) => !only.length || only.includes(s.id)).map(async (s) => {
    const rows = await fetchSource(s);
    if (!rows.length) throw new Error(`${s.id}: no rows`);
    const { id, name, holder, page, licence, licenceUrl, updated, fields = [] } = s;
    fs.writeFileSync(path.join(SNAP, `${id}.json.gz`), zlib.gzipSync(JSON.stringify({ id, name, holder, page, licence, licenceUrl, updated, fetched, fields, rows }), { level: 9 }));
    console.log(`  ${id}: ${rows.length}`);
  }));
  const bad = res.filter((r) => r.status === 'rejected');
  if (bad.length) { for (const b of bad) console.error('FAILED', b.reason.message); process.exit(1); }
}

// ==== the bake ====================================================================================
const snap = Object.fromEntries(SOURCES.map((s) => [s.id, JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(SNAP, `${s.id}.json.gz`))))]));
const pts = (id) => snap[id].rows.map(([lng, lat, ...a]) => { const [x, z] = toWorld(lng, lat); return { x, z, a }; }).filter((p) => p.x > B.minX + 1 && p.x < B.maxX - 1 && p.z > B.minZ + 1 && p.z < B.maxZ - 1);
const osm = pts('openstreetmap'), osmOf = (...k) => osm.filter((p) => k.includes(p.a[0])).map((p) => ({ x: p.x, z: p.z, t: p.a[1], k: p.a[0] }));

// ---- the map the places are cleaned against ----------------------------------------------------
const newCollision = () => buildCollision({
  models: readJson('public/data/building-models.json'), footprints: readJson('public/data/building-footprints.json'), river: readJson('public/data/river.json'),
  glbSegments: decodeGlbSegments(fs.readFileSync(path.join(ROOT, 'public', BAKED_SEGMENTS_PATH))).segments,
});
const collision = newCollision(); collision.setBounds(B);
class Segs {
  constructor() { this.m = new Map(); }
  add(p, w, tag) {
    for (let i = 0; i + 3 < p.length; i += 2) {
      const s = { ax: p[i], az: p[i + 1], bx: p[i + 2], bz: p[i + 3], w, tag }, R = w + 16;
      for (let a = Math.floor((Math.min(s.ax, s.bx) - R) / 20); a <= Math.floor((Math.max(s.ax, s.bx) + R) / 20); a++) for (let b = Math.floor((Math.min(s.az, s.bz) - R) / 20); b <= Math.floor((Math.max(s.az, s.bz) + R) / 20); b++) {
        const k = a * 100003 + b; let l = this.m.get(k); if (!l) this.m.set(k, (l = [])); l.push(s);
      }
    }
  }
  /** nearest edge within 16 m: { d (negative: inside), s, nx, nz (nearest centre-line point) } */
  near(x, z, ok = null) {
    let best = { d: 16, s: null };
    for (const s of this.m.get(Math.floor(x / 20) * 100003 + Math.floor(z / 20)) ?? []) {
      if (ok && !ok(s.tag)) continue;
      const dx = s.bx - s.ax, dz = s.bz - s.az, L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - s.ax) * dx + (z - s.az) * dz) / L)) : 0;
      const nx = s.ax + dx * t, nz = s.az + dz * t, d = Math.hypot(nx - x, nz - z) - s.w;
      if (d < best.d) best = { d, s, nx, nz };
    }
    return best;
  }
}
const roads = new Segs(), rails = new Segs();
for (const r of ground.roads) roads.add(r.pts, r.w / 2, r);
for (const r of ground.rails) rails.add(r.pts, 0, r);
// cycle tracks and crosswalks of the road network: nothing stands in them
const net = readJson('public/data/roadnet.json'), lanes = new Segs();
for (const b of buildRoadnet(net).bikeways) if (b.kind !== 'connector') lanes.add(Array.from(b.pts), 0.75, 'bike');
for (const c of buildRoadnet(net).crossings) if (!c.rail) lanes.add([c.a[0], c.a[1], c.b[0], c.b[1]], (c.width ?? 3) / 2, 'crossing');
// the true kerbs, ramps, aprons and rounded corners, made as src/main.js makes them
const surface = (() => {
  const layout = buildTransitLayout(ground), world = newCollision();
  world.setBounds(B); world.addWalls(layout.walls, 'transit');
  return createSurface({ ground, layout, net: buildRoadnet(net), collision: world });
})();
const LEAN = [[0.1, 0], [-0.1, 0], [0, 0.1], [0, -0.1]];   // places are stored in steps of a tenth of a metre
// (a track goes on past the network's line, down to the road or to the next one: src/ground-paving.js)
for (const r of trackRuns(surface, buildRoadnet(net)).runs) lanes.add(Array.from(r.pts), 0.75, 'bike');
// signal masts, posts and walk signals already stand (the road network has them)
const signalPoles = (() => { const n = buildRoadnet(net); return [...n.headData.map((h) => ({ x: h[5], z: h[6] })), ...n.pedHeadData.map((h) => ({ x: h[1], z: h[2] })), ...n.bikeHeadData.map((h) => ({ x: h[1], z: h[2] }))]; })();
const street = (r) => r.k !== 'service', drive = (r) => r.k === 'service';
const HIGHWAY = /^(motorway|trunk)/;
const water = ground.areas.water ?? [];
// outlines too: a few buildings (decks over the tracks) do not stop the player
const outlines = readJson('public/data/building-footprints.json').map((f) => { const rings = f.rings.map((r) => r.flatMap(([a, b]) => toWorld(a, b))), xs = rings[0].filter((_, i) => !(i & 1)), zs = rings[0].filter((_, i) => i & 1); return { rings, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }; });
const inOutline = (x, z) => outlines.some((o) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && inPoly(o.rings, x, z));
const inPoly = (poly, x, z) => poly.reduce((c, r) => c !== inRing(r, x, z), false);
/** Open water at (x, z) or a hand's breadth beside it: no way crosses at street level there, nor the river bridge. */
const crossings = levelWays(ground), decks = createDecks(ground);
const open = (x, z) => water.some((p) => inPoly(p, x, z)) && !crossings.some((l) => inRing(l.quad, x, z)) && !(decks.standY(x, z) > 0.3);
const overWater = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => open(x + a, z + b));
/** What hangs or lies there of a building and is no solid: awnings, eaves, stoops, the field of the ballpark (its models, tools/heights.mjs). */
const over = roofs(0.08, 12);
const onBridge = (x, z) => roads.near(x, z, (r) => (r.l ?? 0) > 0).d < 5;
/** why nothing can stand at (x, z), or null. T = { road, drive, wall, rail } clearances in m; tall: up to here nothing of a building over it */
function trouble(x, z, T) {
  if (overWater(x, z, Math.min(T.wall, 0.3)) && !(T.bridge && onBridge(x, z))) return 'in the river';
  if (T.tall && over(x, z, T.tall, 0.3)) return 'under an awning or on a stoop';
  if (roads.near(x, z, street).d < T.road) return 'in a carriageway';
  if (roads.near(x, z, drive).d < T.drive) return 'in a driveway';
  if (rails.near(x, z).d < T.rail) return 'on the tracks';
  if (surface.surfaceY(x, z) < -0.005 || LEAN.some(([a, b]) => surface.surfaceY(x + a, z + b) < -0.005) || surface.kerbDist(x, z) < Math.min(T.road, 0.35)) return 'on a ramp or at a rounded corner';
  const lane = lanes.near(x, z);
  if (lane.d < (lane.s?.tag === 'bike' ? T.track ?? 0.2 : 0.2)) return lane.s.tag === 'bike' ? 'in a cycle track' : 'on a crosswalk';
  if ([[0, 0], [T.wall, 0], [-T.wall, 0], [0, T.wall], [0, -T.wall]].some(([a, b]) => inOutline(x + a, z + b))) return 'in a building';
  if (!collision.isFree(x, z, T.wall)) {
    if (water.some((p) => inPoly(p, x, z))) return T.bridge && onBridge(x, z) ? null : 'in the river';
    return 'in a building';
  }
  return null;
}
const report = {};
/** others: [[things, metres]]: trunks and posts already placed that this must keep clear of.
 *  Moves a place that the map contradicts to the nearest one that it allows, or drops it. */
function clean(kind, list, T, others = []) {
  const R = (report[kind] = { records: list.length, kept: 0, moved: 0, movedBy: 0, dropped: 0, why: {} }), out = [], far = [], grid = new Map();
  const note = (w) => { R.why[w] = (R.why[w] ?? 0) + 1; };
  const taken = others.flatMap(([l, r]) => l.map((o) => ({ x: o.x, z: o.z, r })));
  const wrong = (x, z, near) => trouble(x, z, T) ?? (near.some((o) => (o.x - x) ** 2 + (o.z - z) ** 2 < o.r * o.r) ? 'against a trunk or post' : null);
  for (const p of list) {
    const near = taken.filter((o) => Math.abs(o.x - p.x) < 8 && Math.abs(o.z - p.z) < 8);
    let q = p, why = wrong(p.x, p.z, near);
    if (why) {
      q = null;
      for (let r = 0.25; r <= T.reach && !q; r += 0.25) {
        const n = Math.max(12, Math.ceil(r * 12));
        for (let k = 0; k < n; k++) { const x = p.x + r * Math.cos((k / n) * 2 * Math.PI), z = p.z + r * Math.sin((k / n) * 2 * Math.PI); if (!wrong(x, z, near)) { q = { ...p, x, z, moved: r }; break; } }
      }
      if (!q) { R.dropped++; note(`dropped: ${why}`); continue; }
    }
    const g = Math.floor(q.x / 8), h = Math.floor(q.z / 8);
    let twin = false;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const o of grid.get((g + a) * 100003 + h + b) ?? []) if (Math.hypot(o.x - q.x, o.z - q.z) < T.gap) twin = true;
    if (twin) { R.dropped++; note('dropped: same thing twice'); continue; }
    if (why) { R.moved++; far.push(q.moved); note(`moved: ${why}`); } else R.kept++;
    const k = g * 100003 + h; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q);
    out.push(q);
  }
  R.movedBy = far.sort((a, b) => a - b)[far.length >> 1] ?? 0;   // median, m
  return out;
}
/** b without the points that have one of a within r metres; with onPair(a, b) for each pair */
function without(a, b, r, onPair = null) {
  return b.filter((q) => { let best = null, bd = r; for (const p of a) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (d < bd) { bd = d; best = p; } } if (best) onPair?.(best, q); return !best; });
}
const dm = (v) => Math.round(v * 10);

// ---- trees -----------------------------------------------------------------------------------------
const kinds = new Map();
/** "Maple, Red 'October Glory'" and "Red maple" -> one name, one index */
function treeKind(common, latin) {
  latin = latin.replace(/['"‘].*$/, '').replace(/\b(var|x|spp?)\b\.?.*$/i, '').trim().toLowerCase().replace(/^./, (c) => c.toUpperCase());
  common = common.replace(/['"].*$/, '').replace(/\s*(spp?\.?|genus)$/i, '').trim();
  const c = common.split(',').map((s) => s.trim()).filter(Boolean); if (c.length === 2) common = `${c[1]} ${c[0]}`;
  common = common.toLowerCase().replace(/^./, (s) => s.toUpperCase());
  const key = latin || common; if (!key) return -1;
  if (!kinds.has(key)) kinds.set(key, { i: kinds.size, name: common, latin });
  return kinds.get(key).i;
}
const EMPTY = /empty pit|planting site|stump|vacant/i;
const cityTrees = [], emptyPits = [];
// six red maples on the south footway of Cummington Mall: only cut stumps in their pits in photographs of 2022, 2023 and 2026
const felled = ([x, z]) => (p) => Math.hypot(p.x - x, p.z - z) < 1.5;
const FELLED = [[266.6, 124], [292.6, 130.1], [306.1, 132.6], [316.4, 135], [325.4, 137.5], [339.4, 140.1]].map(felled);
// one small tree east on Warren Towers' front is recorded 0.7 m inside the posts of the works' covered walkway
// (src/warren-works.js); its neighbours stand in a row 1.7 m farther out, and so does it here
const clearOfWarren = (x, z) => (WALKWAY && Math.hypot(x - 360.3, z - 65.5) < 1 ? { x: x + 0.28, z: z - 1.68 } : { x, z });
for (const { x, z, a: [common, latin, dbh] } of pts('boston-trees')) {
  if (EMPTY.test(common) || FELLED.some((f) => f({ x, z }))) emptyPits.push({ x, z });
  else cityTrees.push({ ...clearOfWarren(x, z), kind: treeKind(common, latin), dbh: Math.round((Number(dbh) || 0) * 2.54), src: 0 });
}
for (const { x, z, a: [common, latin, dia, site] } of pts('cambridge-trees')) {
  if (/retired|stump|planting|proposed|not installed/i.test(site) || !(common || latin)) continue;
  cityTrees.push({ x, z, kind: treeKind(common, latin), dbh: Math.round((Number(dia) || 0) * 2.54), src: 1 });
}
// OpenStreetMap's trees are the ones the map file already has (tree rows filled in, moved off the
// widened avenue); the fresh nodes add leaf type and species
const osmTrees = [], osmNodes = osmOf('tree');
for (let i = 0; i < ground.trees.length; i += 2) osmTrees.push({ x: ground.trees[i], z: ground.trees[i + 1], kind: -1, dbh: 0, src: 2 });
without(osmNodes, osmTrees, 4, (n, t) => {
  if (n.t.species || n.t.genus) t.kind = treeKind(n.t.genus ?? n.t.species, n.t.species ?? n.t.genus);
  else if (n.t.leaf_type === 'needleleaved') t.kind = treeKind('Conifer', 'Pinopsida');
});
// two that no list has: beside the steps of Marsh Chapel (photographs of 2021, 2022 and 2025; kind NOT RESOLVED)
for (const [x, z] of [[79.0, -53.5], [88.3, -52.0]]) osmTrees.push({ x, z, kind: -1, dbh: 0, src: 2 });
const treeT = { track: 0.8, road: 0.5,   // the brick round a tree (0.75 m) stays out of the cycle track too
  drive: 0.2, wall: 0.8, rail: 2.4, reach: 4, gap: 1.2, tall: 12 };
const trees = clean('trees', [...cityTrees, ...without(cityTrees, osmTrees, 3.5)], treeT, [[signalPoles, 0.9]]);
for (const t of trees) { let r = 1; while (r < 9.9 && collision.clearance(t.x, t.z, 0, 8, 10.5) > r) r += 0.3; t.room = Math.min(9.9, r); }
trees.sort((a, b) => a.x - b.x || a.z - b.z);
// the pit each stands in, by its place (the same rule the game uses)
{
  const plan = trees_landscape_plan({ ...ground, trees: trees.flatMap((t) => [t.x, t.z]) }, { canopy: [0x86c98a] });
  trees.forEach((t, i) => { t.pit = plan.pit[i]; });
}
const pits = clean('pits', without(trees, emptyPits, 1.5), treeT);

// ---- lamps ----------------------------------------------------------------------------------------
const NUM = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
const lampsCity = pts('boston-lights').map((p) => ({ x: p.x, z: p.z, src: 0, t: {} })), lampsOsm = osmOf('street_lamp').map((p) => ({ ...p, src: 2 }));
const lampsRest = without(lampsCity, lampsOsm, 5, (c, o) => { c.t = o.t; });
const lamps = clean('lamps', [...lampsCity, ...lampsRest], { road: 0.3, drive: 0.1, wall: 0.3, rail: 2.2, reach: 4.5, gap: 2.5, bridge: true, tall: 8 }, [[trees, 0.95], [signalPoles, 0.6]]);
const classes = [], MAIN_CLASS = /^(primary|secondary|tertiary)/;
const named = new Segs();
for (const w of JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tools/osm-snapshot/736e6c676573b84d.json.gz'))))) if (w.tags?.name && w.geometry) named.add(w.geometry.flatMap((q) => toWorld(q.lon, q.lat)), 0, w.tags.name);
const streetName = (x, z) => { const n = named.near(x, z); return n.d < 15 ? n.s.tag : null; };
for (const l of lamps) {
  const near = roads.near(l.x, l.z, street), rail = rails.near(l.x, l.z), r = near.s?.tag, mount = l.t.lamp_mount;
  const platform = rail.d < 7.5 && near.d > 1.5;
  l.type = /wood/.test(l.t.material ?? '') ? 3 : mount === 'straight_mast' || (!mount && (platform || near.d > 6)) ? 1 : r && HIGHWAY.test(r.k) ? 2 : near.d <= 9 || mount ? 0 : 1;
  let dir = NUM(l.t.direction);                         // compass degrees, clockwise from north
  if (dir !== null) dir = 180 - dir; else if (near.s) dir = (Math.atan2(near.nx - l.x, near.nz - l.z) * 180) / Math.PI; else dir = 0;
  l.dir = ((Math.round(dir) % 360) + 360) % 360;
  // which lamp stands there (docs/streets/poles_signs.md 1.1): by street, else by the kind of street
  const name = streetName(l.x, l.z);
  l.look = l.type === 3 ? 'timber' : platform || (l.type === 1 && name && /^(Lansdowne Street|Van Ness Street|Jersey Street)$/.test(name)) ? 'acorn' : l.type === 1 ? 'path' : l.type === 2 ? 'highway'
    : /^Bay State Road$/.test(name ?? '') ? 'octagon' : r && MAIN_CLASS.test(r.k) && !/^(Brookline Avenue|Hemenway Street)$/.test(name ?? '') ? 'avenue' : /^Lansdowne Street$/.test(name ?? '') ? 'acorn' : 'concrete';
  const cls = platform ? 'platform' : l.type === 1 || !r ? 'path' : r.k; if (!classes.includes(cls)) classes.push(cls);
  l.cls = classes.indexOf(cls); l.layer = r && near.d < 4 ? Math.max(0, r.l ?? 0) : 0; l.h = NUM(l.t.height) ?? 0;
}

// ---- hydrants, signals, bins, benches and the rest ---------------------------------------------------
const small = { road: 0.35, drive: 0.2, wall: 0.3, rail: 3.2, reach: 4.5, gap: 1.5 };
const city = (id, src = 0) => pts(id).map((p) => ({ ...p, src }));
const more = (a, b, r) => [...a, ...without(a, b.map((p) => ({ ...p, src: 2 })), r)];
const hydrants = clean('hydrants', more([...city('boston-hydrants'), ...city('cambridge-hydrants', 1)], osmOf('fire_hydrant'), 12), { ...small, gap: 4 }, [[trees, 0.9], [lamps, 0.9]]);
const signals = city('boston-signals');
for (const p of osmOf('traffic_signals')) if (!signals.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 40)) signals.push({ ...p, src: 2 });
const bins = clean('bins', [...pts('boston-compactors').map((p) => ({ ...p, type: 0, src: 0 })), ...osmOf('waste_basket').map((p) => ({ ...p, type: 1, src: 2 })), ...osmOf('recycling').map((p) => ({ ...p, type: 2, src: 2 }))], { ...small, gap: 0.6 });
const benches = clean('benches', osmOf('bench'), { ...small, wall: 0.5, gap: 1.2 });
const racks = clean('racks', osmOf('bicycle_parking'), { ...small, wall: 0.5, gap: 1.5 });
// the city's list leaves out some stations across its border: the map adds those
const docks = pts('boston-bike-share').map((p) => ({ x: p.x, z: p.z, n: NUM(p.a[0]) ?? 0 }));
docks.push(...without(docks, osmOf('bicycle_rental'), 60).map((p) => ({ x: p.x, z: p.z, n: NUM(p.t.capacity) ?? 0 })));
const postboxes = clean('postboxes', osmOf('post_box'), small), fountains = clean('fountains', osmOf('drinking_water'), small), tables = clean('tables', osmOf('picnic_table'), { ...small, wall: 0.9 });
const busStops = osmOf('bus_stop'), meters = pts('boston-meters'), basins = pts('boston-catch-basins').filter((p) => p.a[1] !== 'PAVED OVER');

// ---- signs: kind and place only ----------------------------------------------------------------------
const SIGN_KINDS = ['stop', 'all-way', 'yield', 'no-entry', 'one-way-left', 'one-way-right', 'no-turn', 'lane-arrow', 'no-turn-on-red', 'turn-yield', 'button', 'bike', 'walker', 'warning', 'warning-plate', 'speed', 'route', 'street-name', 'guide', 'bus', 'no-parking', 'no-stopping', 'cleaning', 'parking', 'pay-here', 'accessible', 'plain'];
const SIGN_RULES = [ // first match wins; the city's own codes (T-, S-, MP-, PB-, MS-, R-1 ...) as well as the national ones
  [/^(R-1|R1-1)\b/, 'stop'], [/^R1-3P/, 'all-way'], [/^(R1-2|R-2$)/, 'yield'], [/^R5-(1|1a|1B)$/i, 'no-entry'], [/^R5-(2|2a|3|11)/, 'plain'],
  [/^R6-1L/, 'one-way-left'], [/^R6-/, 'one-way-right'], [/^R3-(1|2|3|4|18)$/, 'no-turn'], [/^R3-17/, 'bike'], [/^R3-/, 'lane-arrow'], [/^R10-1[15](R|L)?/, null],
  [/^R10-(3|2)/, 'button'], [/^R10-/, 'plain'], [/^(W11-2|S1-1|W11A?-2)/, 'walker'], [/^W16|^W13|P$/, 'warning-plate'], [/^(W|OM)/, 'warning'], [/^R2-/, 'speed'],
  [/^(M|MA-M)\d?/, null], [/^D3-/, 'street-name'], [/^(D|E|G)\d/, 'guide'], [/^R7-107/, 'bus'], [/^(R7-8|AC)/, 'accessible'], [/^MS-7/, 'pay-here'],
  [/^(T-23|T-4|T-5|R7-(201|203|4|6)|R8)/, 'no-stopping'], [/^(T-1|T-7|T-36|R7-[123]\b|R7-2a)/, 'no-parking'], [/^(S-|TC)/, 'cleaning'], [/^(MP|PB|P-|R7-108|R7-21|TS|MS|EV)/, 'parking'],
];
function signKind(code) {
  if (/^R10-15/.test(code)) return 'turn-yield';
  if (/^R10-11/.test(code)) return 'no-turn-on-red';
  if (/^MP/.test(code)) return 'parking';
  if (/^(M\d|MA-M)/.test(code)) return 'route';
  for (const [re, k] of SIGN_RULES) if (k && re.test(code)) return k;
  return 'plain';
}
const SIGN_SIZE = { stop: [61, 61], parking: [30, 46], 'pay-here': [30, 46], 'warning-plate': [61, 30], button: [15, 15], 'street-name': [91, 15] };
const ONCE = new Set(['stop', 'all-way', 'yield', 'no-entry', 'one-way-left', 'one-way-right', 'no-turn', 'no-turn-on-red', 'turn-yield', 'button', 'speed', 'bus', 'no-stopping']);
const COMPASS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const posts = [];
for (const { x, z, a: [code, w, h, dir] } of pts('boston-signs')) {
  let p = posts.find((q) => Math.abs(q.x - x) < 0.6 && Math.abs(q.z - z) < 0.6);
  if (!p) posts.push((p = { x, z, dirs: [], plates: [] }));
  const k = signKind(code), size = SIGN_SIZE[k] ?? [30, 46], W = Math.round((Number(w) || 0) * 2.54) || size[0], H = Math.round((Number(h) || 0) * 2.54) || size[1];
  if (k === 'street-name' && W > 140) continue;          // the big ones hang from a signal arm, where the signal hardware draws them
  if (W > 260 || H > 200) continue;                      // overhead boards of the highway: not on a post
  if (COMPASS.includes(dir)) p.dirs.push(COMPASS.indexOf(dir));
  p.plates.push([SIGN_KINDS.indexOf(k), W, H]);
}
const signs = clean('signs', posts.filter((p) => p.plates.length), { road: 0.25, drive: 0.1, wall: 0.12, rail: 3.2, reach: 4.5, gap: 0.4, tall: 2.6 });
for (const s of signs) {
  // the compass direction is the way the plate looks: to rotation.y of +z (south) = 180 - bearing
  const c = {}; for (const d of s.dirs) c[d] = (c[d] ?? 0) + 1;
  const top = Object.entries(c).sort((a, b) => b[1] - a[1] || a[0] - b[0])[0];
  s.dir = top ? (24 - Number(top[0])) % 16 : -1;
  s.plates.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  // the list holds a plate twice where it was put up anew, and both sides of a post one by one: of a sign that says the
  // same whichever way one reads it, one is left, the largest (parking plates differ by their arrows and hours, which are not kept)
  s.plates = s.plates.filter(([k], i) => !ONCE.has(SIGN_KINDS[k]) || s.plates.findIndex((p) => p[0] === k) === i);
}
// a pay machine stands under every pay plate; two plates within 4 m share one
const pay = clean('pay', signs.filter((s) => s.plates.some((p) => SIGN_KINDS[p[0]] === 'pay-here')).map((s) => ({ x: s.x, z: s.z })), { ...small, gap: 4 });

// ---- surfaces ------------------------------------------------------------------------------------------
const MATERIALS = ['unknown', 'concrete', 'brick', 'concrete and brick', 'asphalt', 'granite block', 'other', 'granite', 'sloped granite'];
const MAT = { CC: 1, BR: 2, CB: 3, BC: 4, GB: 5, OT: 6, 'Vertical Granite': 7, 'Sloped Granite': 8, Asphalt: 4, Concrete: 1 };
const mat = (v) => MAT[v] ?? MAT[String(v).slice(0, 2)] ?? 0;
const clampLine = (flat) => { const o = []; let px = 0, pz = 0; for (let i = 0; i < flat.length; i += 2) { const [x, z] = toWorld(flat[i], flat[i + 1]), X = dm(x), Z = dm(z); o.push(X - px, Z - pz); px = X; pz = Z; } return o; };
const touches = (d) => { let x = 0, z = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; z += d[i + 1]; if (x > dm(B.minX) && x < dm(B.maxX) && z > dm(B.minZ) && z < dm(B.maxZ)) return true; } return false; };
const kerbs = snap['boston-kerbs'].rows.map((r) => clampLine(r[0])).filter(touches);
const sidewalks = snap['boston-sidewalks'].rows.map(([m, w, c, rev, rings]) => [mat(m), Math.round((Number(w) || 0) * 3.048), mat(c), Math.round((Number(rev) || 0) * 2.54), ...rings.map(clampLine)]).filter((s) => touches(s[4]));

// ---- where the lists are complete ----------------------------------------------------------------------
const bostonCover = snap['openstreetmap-boundary'].rows.map((r) => clampLine(r[0]));
// Cambridge: everything north of the river that is not Boston; the river's south bank is Boston's
const bostonRings = bostonCover.map((d) => { let x = 0, z = 0; return d.map((v, i) => (i % 2 ? (z += v) : (x += v)) / 10); });
const northEdge = [];
for (let x = B.minX - 6; x <= B.maxX + 6; x += 40) { let z = B.minZ - 6; while (z < B.maxZ && !bostonRings.some((r) => inRing(r, Math.min(B.maxX, Math.max(B.minX, x)), z + 2))) z += 4; northEdge.push(dm(x), dm(z)); }
const camAbs = [...northEdge, dm(B.maxX + 6), dm(B.minZ - 10), dm(B.minX - 6), dm(B.minZ - 10)];
const cambridgeCover = camAbs.map((v, i) => v - (i > 1 ? camAbs[i - 2] : 0));

// ---- write -----------------------------------------------------------------------------------------------
const flat = (list, f) => list.flatMap((p) => [dm(p.x), dm(p.z), ...f(p)]);
const table = (stride, list, f = () => []) => ({ stride, data: flat(list, f) });
const usedKinds = [...new Set(trees.map((t) => t.kind).filter((k) => k >= 0))].sort((a, b) => a - b), kindAt = new Map(usedKinds.map((k, i) => [k, i])), kindList = [...kinds.values()];
const deg = (d) => { const v = NUM(d); return v === null ? -1 : ((Math.round(180 - v) % 360) + 360) % 360; };
const out = {
  version: 1, unit: 0.1,
  attribution: 'Trees, lamps, hydrants, signs and kerbs: City of Boston and City of Cambridge open data (public domain); © OpenStreetMap contributors, ODbL 1.0',
  sources: SOURCES.map(({ id }) => { const { name, holder, page, licence, updated, fetched } = snap[id]; return { id, name, holder, page, licence, updated, fetched }; }),
  cover: { boston: bostonCover, cambridge: [cambridgeCover] },
  trees: { stride: 7, fields: 'x z kind dbh_cm room_dm src pit', kinds: usedKinds.map((k) => [kindList[k].name, kindList[k].latin]), data: flat(trees, (t) => [kindAt.get(t.kind) ?? -1, t.dbh, dm(t.room), t.src, t.pit]) },
  pits: table(2, pits),
  lamps: { stride: 9, fields: 'x z type dir_deg class layer height_dm src look', classes, looks: LAMP_LOOK_NAMES, data: flat(lamps, (l) => [l.type, l.dir, l.cls, l.layer, dm(l.h), l.src, LAMP_LOOK_NAMES.indexOf(l.look)]) },
  hydrants: table(3, hydrants, (p) => [p.src]), signals: table(3, signals, (p) => [p.src]),
  signs: { fields: 'x z dir16 (kind width_cm height_cm)...', kinds: SIGN_KINDS, posts: signs.map((s) => [dm(s.x), dm(s.z), s.dir, ...s.plates.flat()]) },
  pay: table(2, pay), meters: table(2, meters),
  bins: table(4, bins, (p) => [p.type, p.src]), benches: table(4, benches, (p) => [deg(p.t.direction), p.t.backrest === 'no' ? 0 : 1]),
  racks: table(3, racks, (p) => [NUM(p.t.capacity) ?? 0]), docks: table(3, docks, (p) => [p.n]),
  postboxes: table(2, postboxes), fountains: table(2, fountains), tables: table(2, tables),
  busStops: table(4, busStops, (p) => [p.t.shelter === 'yes' ? 1 : 0, p.t.bench === 'yes' ? 1 : 0]),
  catchBasins: table(3, basins, (p) => [Math.round(NUM(p.a[0]) ?? 0)]), ramps: table(3, pts('boston-ramps'), (p) => [mat(p.a[1]) || mat(p.a[0])]),
  materials: MATERIALS, kerbs, sidewalks, land: snap['boston-contours'].rows[0], report,
};
// The lamps that stand by rule (src/citylights-place.js) know the houses' outlines only: where one would come up through
// an awning, an eave or a stoop, the place is noted and the rule looks for the next one, until none does.
{
  const cover = fs.existsSync(path.join(ROOT, 'public', COVER_PATH)) ? readJson(`public/${COVER_PATH}`) : null, prints = readJson('public/data/building-footprints.json'), n = buildRoadnet(net), spots = [];
  out.roofed = table(2, spots);
  for (let round = 0, found = 1; found && round < 12; round++) {
    found = 0;
    for (const l of placeCityLamps(withCover(applyStreetRecords(ground, out), cover), prints, n, surface).placed.slice(lamps.length)) {
      if (l.layer || !over(l.x, l.z, l.kind ? 4.5 : 8, 0.15) || spots.some((p) => Math.hypot(p.x - l.x, p.z - l.z) < 0.5)) continue;
      spots.push({ x: l.x, z: l.z }); found++;
    }
    out.roofed = table(2, spots);
  }
  console.log(`no lamp by rule at ${spots.length} places under an awning or on a stoop: ${spots.map((p) => `${p.x.toFixed(0)},${p.z.toFixed(0)}`).join(' ')}`);
}
const text = JSON.stringify(out);
console.log(Object.entries(report).map(([k, r]) => `${k}: ${r.records} records, ${r.kept} as recorded, ${r.moved} moved (median ${r.movedBy} m), ${r.dropped} dropped ${JSON.stringify(r.why)}`).join('\n'));
console.log(`signals ${signals.length}, sign posts ${signs.length} with ${signs.reduce((n, s) => n + s.plates.length, 0)} plates, kerb lines ${kerbs.length}, sidewalks ${sidewalks.length}`);
console.log(`size ${(text.length / 1000).toFixed(0)} kB: ${Object.entries(out).map(([k, v]) => [k, JSON.stringify(v).length / 1000]).filter((e) => e[1] > 3).map(([k, v]) => `${k} ${v.toFixed(0)}`).join(', ')}`);
if (process.argv.includes('--check')) {
  if (fs.readFileSync(OUT, 'utf8') !== text) { console.error('public/data/street-records.json is not what this bake writes: run npm run records'); process.exit(1); }
  console.log('up to date');
} else { fs.writeFileSync(OUT, text); console.log(`wrote ${path.relative(ROOT, OUT)}`); }
