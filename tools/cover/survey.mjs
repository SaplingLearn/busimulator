// The survey behind the ground nobody mapped: "Land Cover Land Use (2016)" of MassGIS and NOAA, as a grid of
// half metres over the map (tools/city-snapshot/massgis-land-cover.bin.gz). Made from aerial pictures of 2016 at 1 m.
//
//   readSurvey()                     -> { x0, z0, step, w, h, kind: Uint8Array, use: Uint8Array, ever: Uint8Array, about }
//   await fetchSurvey(bounds, file)  fetches it again (or reads `file`, the features as fetched) and writes the snapshot
//
// kind: 0 nothing known 1 paved or built 2 lawn 3 under a tree 4 bare earth 5 water
// ever: 1 under a tree that keeps its needles
// use:  0 not known 1 street (right of way) 2 homes 3 shops, offices, works 4 institutions 5 open land
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { fromWorld, toWorld } from '../../src/frame.js';

const FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), '../city-snapshot/massgis-land-cover.bin.gz');
const LAYER = 'https://arcgisserver.digital.mass.gov/arcgisserver/rest/services/AGOL/LandCoverLandUse2016/FeatureServer/0';
const KIND = { Impervious: 1, 'Developed Open Space': 2, Grassland: 2, 'Scrub/Shrub': 3, 'Deciduous Forest': 3, 'Evergreen Forest': 6, 'Bare Land': 4, Water: 5, 'Unconsolidated Shore': 4 };
const USE = [[/right-of-way/i, 1], [/residential/i, 2], [/commercial|industrial|mixed use, other/i, 3], [/tax exempt/i, 4], [/open land|recreation|agric/i, 5]];
const STEP = 0.5;

/** fill(x0, x1, row) for every run of the grid inside the rings (even-odd), at the middle of each cell. */
export function scan(rings, { x0, z0, step, w, h }, fill) {
  let lo = Infinity, hi = -Infinity;
  for (const r of rings) for (let i = 1; i < r.length; i += 2) { if (r[i] < lo) lo = r[i]; if (r[i] > hi) hi = r[i]; }
  const a = Math.max(0, Math.ceil((lo - z0) / step - 0.5)), b = Math.min(h - 1, Math.floor((hi - z0) / step - 0.5)), cut = Array.from({ length: Math.max(0, b - a + 1) }, () => []);
  for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const az = r[j + 1], bz = r[i + 1]; if (az === bz) continue;
    const p = Math.max(a, Math.ceil((Math.min(az, bz) - z0) / step - 0.5)), q = Math.min(b, Math.ceil((Math.max(az, bz) - z0) / step - 0.5) - 1);
    for (let k = p; k <= q; k++) cut[k - a].push(r[j] + ((r[i] - r[j]) * (z0 + (k + 0.5) * step - az)) / (bz - az));
  }
  cut.forEach((c, k) => {
    c.sort((p, q) => p - q);
    for (let i = 0; i + 1 < c.length; i += 2) { const s = Math.max(0, Math.ceil((c[i] - x0) / step - 0.5)), e = Math.min(w - 1, Math.ceil((c[i + 1] - x0) / step - 0.5) - 1); if (e >= s) fill(s, e, k + a); }
  });
}

const varint = (out, v) => { while (v > 127) { out.push((v & 127) | 128); v >>>= 7; } out.push(v); };
export async function fetchSurvey(B, file = null) {
  let list = [];
  if (file) list = JSON.parse(fs.readFileSync(file, 'utf8'));
  else for (let at = 0; ;) { // only the box of the map is sent
    const [w, n] = fromWorld(B.minX - 20, B.minZ - 20), [e, s] = fromWorld(B.maxX + 20, B.maxZ + 20);
    const q = new URLSearchParams({ where: '1=1', geometry: [w, s, e, n].map((v) => v.toFixed(5)).join(), geometryType: 'esriGeometryEnvelope', inSR: 4326, outSR: 4326, spatialRel: 'esriSpatialRelIntersects', outFields: 'COVERNAME,USEGENNAME', geometryPrecision: 6, resultOffset: at, resultRecordCount: 1000, orderByFields: 'OBJECTID', f: 'json' });
    const got = await (await fetch(`${LAYER}/query?${q}`)).json(); if (got.error) throw new Error(JSON.stringify(got.error));
    list.push(...got.features); at += got.features.length; console.log(`  ${list.length} pieces`); if (!got.exceededTransferLimit && got.features.length < 1000) break;
  }
  const g = { x0: B.minX, z0: B.minZ, step: STEP, w: Math.round((B.maxX - B.minX) / STEP), h: Math.round((B.maxZ - B.minZ) / STEP) }, cell = new Uint8Array(g.w * g.h);
  for (const f of list) {
    const a = f.attributes, v = (KIND[a.COVERNAME] ?? 2) + 8 * (USE.find(([re]) => re.test(a.USEGENNAME ?? ''))?.[1] ?? 0);
    scan(f.geometry.rings.map((r) => r.flatMap(([p, q]) => toWorld(p, q))), g, (s, e, k) => cell.fill(v, k * g.w + s, k * g.w + e + 1));
  }
  const out = [], head = Buffer.from(JSON.stringify({ ...g, about: 'Land Cover Land Use (2016), MassGIS and NOAA; tools/cover/survey.mjs', fetched: new Date().toISOString().slice(0, 10), page: 'https://www.mass.gov/info-details/massgis-data-2016-land-coverland-use' }));
  for (let i = 0; i < cell.length;) { let n = 1; while (i + n < cell.length && cell[i + n] === cell[i]) n++; out.push(cell[i]); varint(out, n); i += n; }
  const len = Buffer.alloc(4); len.writeUInt32LE(head.length);
  fs.writeFileSync(FILE, zlib.gzipSync(Buffer.concat([len, head, Buffer.from(out)]), { level: 9 }));
  console.log(`${FILE}: ${list.length} pieces, ${Math.round(fs.statSync(FILE).size / 1024)} kB`);
}

export function readSurvey() {
  const b = zlib.gunzipSync(fs.readFileSync(FILE)), n = b.readUInt32LE(0), g = JSON.parse(b.subarray(4, 4 + n)), kind = new Uint8Array(g.w * g.h), use = new Uint8Array(g.w * g.h), ever = new Uint8Array(g.w * g.h);
  for (let p = 4 + n, i = 0; p < b.length;) { const v = b[p++]; let len = 0, s = 0, c; do { c = b[p++]; len += (c & 127) * 2 ** s; s += 7; } while (c & 128); kind.fill((v & 7) === 6 ? 3 : v & 7, i, i + len); if ((v & 7) === 6) ever.fill(1, i, i + len); use.fill(v >> 3, i, i + len); i += len; }
  return { ...g, kind, use, ever };
}
