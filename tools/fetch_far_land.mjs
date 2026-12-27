#!/usr/bin/env node
// Fetch what lies outside the walkable map, for the plain land beyond it (tools/bake_far_land.mjs, src/far-land.js).
//
//   node tools/fetch_far_land.mjs            build the snapshot from tools/cache/far-*.txt, fetching what is not there
//   node tools/fetch_far_land.mjs --refresh  fetch again
//
// Source: OpenStreetMap only (Overpass API), the same servers, one question at a time. Output:
// tools/osm-snapshot/far-land.json.gz, committed, so that the bake runs offline. Already in world metres
// (src/frame.js), whole metres, flat [x,z,x,z,...] lists. No names, addresses or ids: nothing in it says whose
// building it is.
//   { attribution, near: [x0,z0,x1,z1], wide: [x0,z0,x1,z1],
//     roads:  [ { k, w, pts } ]        near: every street; wide: main roads only
//     rails:  [ { pts } ]
//     areas:  { water: [rings], green: [rings], wood: [rings] }     ring 0 the outline, then holes
//     houses: [ { p: ring, h, k } ]    near: every building; h metres (0: not mapped), k h house, s shed, b other
//     towers: [ { p: ring, h } ]       wide: only what is mapped as 30 m or more
//     count:  { cell, x0, z0, nx, nz, n: [...], h: [...] }   wide: buildings in each square and their usual storeys }
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { fromWorld, toWorld } from '../src/frame.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = resolve(ROOT, 'tools/osm-snapshot/far-land.json.gz');
const ENDPOINTS = ['https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter'];
const USER_AGENT = 'low-poly-map-bake/0.1'; // (a plain name: says nothing about anybody)
const NEAR = [-2500, -1750, 2650, 1700], WIDE = [-6000, -4500, 6200, 4500], COUNTED = [-4200, -3450, 4350, 3450], CELL = 150;
const WIDTH = { motorway: 22, trunk: 16, primary: 13, secondary: 12, tertiary: 10, unclassified: 8, residential: 8, living_street: 6, motorway_link: 6, trunk_link: 6, primary_link: 6, secondary_link: 6, tertiary_link: 6 };
const refresh = process.argv.includes('--refresh');

const bbox = ([x0, z0, x1, z1]) => { const [w, n] = fromWorld(x0, z0), [e, s] = fromWorld(x1, z1); return [s, w, n, e].map((v) => v.toFixed(5)).join(','); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function ask(name, query) {
  const file = resolve(ROOT, `tools/cache/far-${name}.txt`);
  if (existsSync(file) && !refresh) return readFile(file, 'utf8');
  for (const pause of [0, 15, 40, 60, 90, 120]) for (const url of ENDPOINTS) {
    if (pause) await sleep(pause * 1000);
    console.log(`${name}: asking ${url}`);
    try {
      const res = await fetch(url, { method: 'POST', headers: { 'User-Agent': USER_AGENT, 'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8' }, body: 'data=' + encodeURIComponent(query), signal: AbortSignal.timeout(280000) });
      const text = await res.text();
      if (!res.ok || /"remark":\s*"runtime error/.test(text) || /^\s*</.test(text)) { console.log(`  ${res.status} ${text.slice(0, 160).replace(/\s+/g, ' ')}`); continue; }
      await mkdir(dirname(file), { recursive: true });
      await writeFile(file, text);
      await sleep(3000);
      return text;
    } catch (err) { console.log(`  ${err.message}`); }
  }
  throw new Error(`${name}: no server answered`);
}

const n = bbox(NEAR), w = bbox(WIDE);
const J = (area) => `[out:json][timeout:240][bbox:${area}];`;
const roadsNear = JSON.parse(await ask('roads-near', `${J(n)}(way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"]["tunnel"!="yes"];way["railway"~"^(rail|light_rail)$"]["tunnel"!="yes"]["service"!~"."];);out tags geom;`)).elements;
const roadsWide = JSON.parse(await ask('roads-wide', `${J(w)}(way["highway"~"^(motorway|trunk|primary|secondary)$"]["tunnel"!="yes"];);out tags geom;`)).elements;
const areasRaw = [];
for (const [name, what] of [
  ['water', 'way["natural"="water"];'],
  ['park', 'way["leisure"~"^(park|golf_course|pitch)$"];'],
  ['wood', 'way["landuse"~"^(cemetery|forest|recreation_ground|grass)$"];way["natural"="wood"];'],
]) areasRaw.push(...JSON.parse(await ask(`areas-${name}`, `${J(w)}(${what});out tags geom;`)).elements.filter((e) => e.type === 'way'));
// (what is made of several ways: with its members, or there is no outline)
for (const [name, area, what] of [
  ['rel-water', WIDE, 'relation["type"="multipolygon"]["natural"="water"];'],
  ['rel-green', WIDE, 'relation["type"="multipolygon"]["leisure"~"^(park|golf_course)$"];relation["type"="multipolygon"]["landuse"~"^(cemetery|forest)$"];relation["type"="multipolygon"]["natural"="wood"];'],
]) areasRaw.push(...JSON.parse(await ask(name, `${J(bbox(area))}(${what});out geom;`)).elements);
/** A question about a wide area, asked in parts: what lies across a seam comes twice and is taken once. */
async function tiles(name, area, nx, nz, what) {
  const all = new Map();
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = (k) => area[0] + (area[2] - area[0]) * k / nx, z = (k) => area[1] + (area[3] - area[1]) * k / nz;
    for (const e of JSON.parse(await ask(`${name}-${i}-${j}`, `${J(bbox([x(i), z(j), x(i + 1), z(j + 1)]))}(${what});out tags geom;`)).elements) all.set(`${e.type}${e.id}`, e);
  }
  return [...all.values()];
}
const housesRaw = await tiles('houses', NEAR, 4, 3, 'way["building"];');
housesRaw.push(...JSON.parse(await ask('rel-houses', `${J(n)}(relation["type"="multipolygon"]["building"];);out geom;`)).elements);
const towersRaw = await tiles('towers', WIDE, 2, 2, 'way["building"]["building:levels"~"^([1-9][0-9])$"];way["building"]["height"~"^([3-9][0-9]|[1-9][0-9][0-9])"];way["building:part"]["height"~"^([6-9][0-9]|[1-9][0-9][0-9])"];');
towersRaw.push(...JSON.parse(await ask('rel-towers', `${J(w)}(relation["type"="multipolygon"]["building"]["building:levels"~"^([1-9][0-9])$"];relation["type"="multipolygon"]["building"]["height"~"^([3-9][0-9]|[1-9][0-9][0-9])"];);out geom;`)).elements);
let counts = '';
for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { // (as far as the haze lets one see; every building has its middle in one part only)
  const part = [COUNTED[0] + (COUNTED[2] - COUNTED[0]) * i / 3, COUNTED[1] + (COUNTED[3] - COUNTED[1]) * j / 3, COUNTED[0] + (COUNTED[2] - COUNTED[0]) * (i + 1) / 3, COUNTED[1] + (COUNTED[3] - COUNTED[1]) * (j + 1) / 3];
  counts += `${await ask(`count-${i}-${j}`, `[out:csv(::id,::lat,::lon,"building:levels";false)][timeout:240][bbox:${bbox(part)}];way["building"];out center;`)}\n`;
}

// ---- to world metres -----------------------------------------------------------------------------
const pts = (geom) => { const o = []; for (const g of geom ?? []) { if (!g) continue; const [x, z] = toWorld(g.lon, g.lat).map(Math.round), k = o.length; if (!k || o[k - 2] !== x || o[k - 1] !== z) o.push(x, z); } return o; };
const closed = (r) => r.length >= 8 && r[0] === r[r.length - 2] && r[1] === r[r.length - 1];
const area = (r) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return Math.abs(a / 2); };
/** Member ways of a relation, joined end to end. */
function rings(members, role) {
  const open = members.filter((m) => m.type === 'way' && (m.role || 'outer') === role).map((m) => pts(m.geometry)).filter((p) => p.length >= 4), out = [];
  while (open.length) {
    let r = open.pop();
    for (let again = true; again && !closed(r);) {
      again = false;
      for (let i = 0; i < open.length; i++) {
        const p = open[i], ex = r[r.length - 2], ez = r[r.length - 1], n = p.length;
        const turned = () => { const q = []; for (let k = n - 2; k >= 0; k -= 2) q.push(p[k], p[k + 1]); return q; };
        const q = p[0] === ex && p[1] === ez ? p : p[n - 2] === ex && p[n - 1] === ez ? turned() : null;
        if (q) { r = r.concat(q.slice(2)); open.splice(i, 1); again = true; break; }
      }
    }
    if (closed(r)) out.push(r.slice(0, -2));
  }
  return out;
}
const outlines = (e) => {
  if (e.type === 'way') { const p = pts(e.geometry); return closed(p) ? [[p.slice(0, -2)]] : []; }
  if (!e.members) return []; // (its own question brings it with them)
  const holes = rings(e.members, 'inner');
  return rings(e.members, 'outer').map((o, i) => (i ? [o] : [o, ...holes]));
};
const metres = (t) => { const h = parseFloat(t.height); if (h > 0) return Math.round(/'|ft/.test(t.height) ? h * 0.3048 : h); const l = parseFloat(t['building:levels']); return l > 0 ? Math.round(l * 3.4 + 1) : 0; };

const roads = [], rails = [], seen = new Set();
for (const e of [...roadsNear, ...roadsWide]) {
  if (seen.has(e.id)) continue;
  seen.add(e.id);
  const p = pts(e.geometry);
  if (p.length < 4) continue;
  if (e.tags.railway) rails.push({ pts: p });
  else { const k = e.tags.highway, l = parseFloat(e.tags.lanes); roads.push({ k, w: l > 0 && l < 9 ? Math.round(l * 3.3 + 1) : WIDTH[k], pts: p }); }
}
const areas = { water: [], green: [], wood: [] };
for (const e of areasRaw) {
  const t = e.tags ?? {}, kind = t.natural === 'water' ? 'water' : t.natural === 'wood' || t.landuse === 'forest' ? 'wood' : 'green';
  for (const o of outlines(e)) if (area(o[0]) > (kind === 'water' ? 1500 : 2500)) areas[kind].push(o);
}
const houses = [], towers = [];
for (const e of housesRaw) { const t = e.tags, k = /^(house|detached|semidetached_house|residential|terrace)$/.test(t.building) ? 'h' : /^(garage|garages|shed|roof|carport)$/.test(t.building) ? 's' : 'b'; for (const [o] of outlines(e)) houses.push({ p: o, h: metres(t), k }); }
for (const e of towersRaw) { const h = metres(e.tags ?? {}); if (h >= 30) for (const [o] of outlines(e)) towers.push({ p: o, h }); }

const nx = Math.ceil((WIDE[2] - WIDE[0]) / CELL), nz = Math.ceil((WIDE[3] - WIDE[1]) / CELL), num = new Array(nx * nz).fill(0), lev = num.map(() => []);
for (const line of new Set(counts.split('\n'))) {
  const [, lat, lon, l] = line.split('\t'); if (!lon) continue;
  const [x, z] = toWorld(Number(lon), Number(lat)), i = Math.floor((x - WIDE[0]) / CELL), j = Math.floor((z - WIDE[1]) / CELL);
  if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
  num[j * nx + i]++; if (parseFloat(l) > 0) lev[j * nx + i].push(parseFloat(l));
}
const count = { cell: CELL, x0: WIDE[0], z0: WIDE[1], nx, nz, n: num, h: lev.map((l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1] : 0)) };

const data = { attribution: '© OpenStreetMap contributors, ODbL 1.0 (via Overpass API)', near: NEAR, wide: WIDE, roads, rails, areas, houses, towers, count };
const bytes = gzipSync(JSON.stringify(data), { level: 9 });
await writeFile(OUT, bytes);
console.log(`${roads.length} roads, ${rails.length} rails, ${areas.water.length} waters, ${areas.green.length} greens, ${areas.wood.length} woods, ${houses.length} houses, ${towers.length} towers, ${num.reduce((a, b) => a + b, 0)} counted; ${(bytes.length / 1024).toFixed(0)} KB`);
