#!/usr/bin/env node
// What OpenStreetMap knows about the playing fields: which sport, on what, lit or not, the running track, the small
// stands beside them, their fences and light masts. ground.json has only their outlines.
//
//   node tools/fetch_sports.mjs --refresh   ask Overpass again (only the box of the map and the query are sent) and keep
//                                           the answer in tools/city-snapshot/openstreetmap-sports.json.gz
//   node tools/fetch_sports.mjs             write src/sports-data.js from that file and ground.json (offline)
//
// Names, addresses and websites are left out of the snapshot. (c) OpenStreetMap contributors, ODbL 1.0.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { fromWorld, toWorld } from '../src/frame.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SNAP = path.join(ROOT, 'tools/city-snapshot/openstreetmap-sports.json.gz');
const ground = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/ground.json'), 'utf8')), B = ground.bounds;
const ENDPOINTS = ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];
const KEEP = ['leisure', 'landuse', 'barrier', 'building', 'man_made', 'tower:type', 'sport', 'surface', 'lit', 'hoops', 'layer', 'fence_type', 'height', 'material', 'description', 'lanes'];

if (process.argv.includes('--refresh')) {
  const [w, s] = fromWorld(B.minX - 5, B.maxZ + 5), [e, n] = fromWorld(B.maxX + 5, B.minZ - 5);
  const query = `[out:json][timeout:90][bbox:${[s, w, n, e].map((v) => v.toFixed(5))}];(nwr["leisure"~"^(pitch|track|bleachers|stadium)$"];way["landuse"="recreation_ground"]["sport"];way["barrier"~"^(fence|wall)$"];node["barrier"="gate"];node["tower:type"="lighting"];);out geom;`;
  let j = null;
  for (const url of ENDPOINTS) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'User-Agent': 'campus-sim-ground-bake/0.1' }, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(100_000) });
      if (!r.ok) throw new Error(`HTTP ${r.status}`);
      j = await r.json(); if (j.elements?.length) break;
    } catch (err) { console.warn(new URL(url).host, err.message); }
  }
  if (!j?.elements?.length) throw new Error('no answer from Overpass: the snapshot stays as it is');
  const r7 = (v) => Math.round(v * 1e7) / 1e7, line = (g) => g.filter(Boolean).flatMap((p) => [r7(p.lon), r7(p.lat)]);
  const pitches = ground.areas.pitch.map(([r]) => [Math.min(...r.filter((_, i) => !(i % 2))) - 30, Math.max(...r.filter((_, i) => !(i % 2))) + 30, Math.min(...r.filter((_, i) => i % 2)) - 30, Math.max(...r.filter((_, i) => i % 2)) + 30]);
  const nearPitch = (l) => { for (let i = 0; i < l.length; i += 2) { const [x, z] = toWorld(l[i], l[i + 1]); if (pitches.some((b) => x > b[0] && x < b[1] && z > b[2] && z < b[3])) return true; } return false; };
  const rows = [];
  for (const q of j.elements.sort((a, b) => a.id - b.id)) {
    const t = Object.fromEntries(KEEP.filter((k) => q.tags?.[k]).map((k) => [k, q.tags[k]]));
    const parts = q.type === 'node' ? [['', [r7(q.lon), r7(q.lat)]]] : q.type === 'way' ? [['', line(q.geometry ?? [])]] : (q.members ?? []).filter((m) => m.geometry).map((m) => [m.role, line(m.geometry)]);
    for (const [role, l] of parts) if (l.length && nearPitch(l)) rows.push([`${q.type}/${q.id}`, role, t, l]);
  }
  const day = new Date().toISOString().slice(0, 10);
  fs.writeFileSync(SNAP, gzipSync(JSON.stringify({ id: 'openstreetmap-sports', name: 'OpenStreetMap, playing fields', holder: 'OpenStreetMap contributors', page: 'https://www.openstreetmap.org/copyright',
    licence: 'Open Database License (ODbL) 1.0', licenceUrl: 'https://opendatacommons.org/licenses/odbl/1-0/', updated: j.osm3s?.timestamp_osm_base?.slice(0, 10) ?? day, fetched: day, fields: ['id', 'role', 'tags', 'line'], rows }), { level: 9 }));
  console.log(`${rows.length} rows, ${fs.statSync(SNAP).size} bytes`);
}

// ---- src/sports-data.js ---------------------------------------------------------------------------------------
const { rows } = JSON.parse(gunzipSync(fs.readFileSync(SNAP), 'utf8'));
const world = (l) => { const o = []; for (let i = 0; i < l.length; i += 2) { const [x, z] = toWorld(l[i], l[i + 1]); o.push(Math.round(x * 100) / 100, Math.round(z * 100) / 100); } return o; };
const open = (r) => (r.length > 4 && r[0] === r.at(-2) && r[1] === r.at(-1) ? r.slice(0, -2) : r);
const mid = (r) => { let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; } return [x / (r.length / 2), z / (r.length / 2)]; };
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
const areas = rows.filter(([, , t]) => t.leisure === 'pitch').map(([id, , t, l]) => ({ id, t, ring: open(world(l)) }));
// each area of ground.json (cut to the map there) is the mapped pitch that holds its middle and is most like it in size
const size = (r) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return Math.abs(a / 2); };
const fields = ground.areas.pitch.map(([r], i) => {
  const [x, z] = mid(r), a = size(r), best = areas.filter((p) => inside(p.ring, x, z)).sort((p, q) => Math.abs(size(p.ring) - a) - Math.abs(size(q.ring) - a))[0];
  if (!best) throw new Error(`no mapped pitch for area ${i} at ${x.toFixed(0)}, ${z.toFixed(0)}`);
  const { t } = best;
  return { area: i, osm: best.id, sport: t.sport ?? '', surface: t.surface ?? '', ...(t.lit === 'yes' ? { lit: 1 } : {}), ...(t.hoops ? { hoops: Number(t.hoops) } : {}), ring: best.ring };
});
// (a court the map calls a recreation ground)
for (const [id, , t, l] of rows) if (t.landuse === 'recreation_ground' && t.sport === 'basketball') fields.push({ area: -1, osm: id, sport: t.sport, surface: t.surface ?? '', ring: open(world(l)) });
const pick = (f) => rows.filter(([id, role, t]) => f(t, role, id)).map(([id, role, t, l]) => ({ id, role, t, l: world(l) }));
const track = pick((t) => t.leisure === 'track').map(({ role, l }) => [role, open(l)]);
const stands = pick((t) => t.leisure === 'bleachers' && !t.building).filter(({ l }) => l.length === 10 && !['way/813683146'].includes(l)).map(({ id, l }) => ({ osm: id, ring: open(l) }));
const gates = pick((t) => t.barrier === 'gate').map(({ l }) => l);
const fences = pick((t) => t.barrier === 'fence').map(({ id, t, l }) => ({ osm: id, type: t.fence_type ?? '', pts: l }));
const stadium = pick((t, role, id) => id === 'way/663514809').map(({ l }) => open(l))[0];
const js = (o) => JSON.stringify(o).replace(/"([a-z]+)":/gi, '$1: ').replace(/"/g, "'").replace(/,(?=\S)/g, ', ');
fs.writeFileSync(path.join(ROOT, 'src/sports-data.js'), `// Made by tools/fetch_sports.mjs: do not edit. The playing fields as OpenStreetMap has them, in world metres (src/frame.js).
// (c) OpenStreetMap contributors, ODbL 1.0. What is made of them: src/sports-fields.js.

/** One for each area of \`areas.pitch\` in ground.json, in its order (area: its place there; -1: not among them). ring: the whole
 *  outline, also where the map's edge cuts it. */
export const FIELDS = [
${fields.map((f) => `  ${js(f)},`).join('\n')}
];
/** The running track round the stadium's field: its outer and inner edge. */
export const TRACK = { ${track.map(([role, l]) => `${role}: ${js(l)}`).join(',\n  ')} };
/** Small stands beside the fields: four corners each. */
export const STANDS = [
${stands.map((f) => `  ${js(f)},`).join('\n')}
];
/** Fences and gates near a field. */
export const FENCES = [
${fences.map((f) => `  ${js(f)},`).join('\n')}
];
export const GATES = ${js(gates)};
/** The stadium's own ground, along its old wall. */
export const STADIUM = ${js(stadium)};
`);
console.log(`src/sports-data.js: ${fields.length} fields, ${stands.length} stands, ${fences.length} fences, ${gates.length} gates, ${fs.statSync(path.join(ROOT, 'src/sports-data.js')).size} bytes`);
