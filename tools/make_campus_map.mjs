// The picture on the campus map tables of the sidewalk (src/furniture/campus_maps.js): our own map of the campus, drawn from the
// same OpenStreetMap data as the game, as flat triangles. No texture, no names.
//
//   node tools/make_campus_map.mjs          offline, a second; writes src/furniture/campus-map-data.js (what is seen from afar) and
//                                           tools/streets/campus-map-close.mjs (all of it, for the close part). Both are committed.
//   node tools/make_campus_map.mjs --svg F  also draws it into a file to look at
//
// The map is turned so that the avenue lies level, like the one of the start menu (src/menu.js): a = metres along the line from
// Packard's Corner to Kenmore, b = metres to the south of it. A face is eight whole numbers, a and b of its four corners, counter-clockwise seen from above; a triangle has its last
// corner twice.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { ShapeUtils, Vector2 } from 'three';
import { toWorld } from '../src/frame.js';
import { STOPS, KENMORE_LNGLAT } from '../src/transit-data.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f)));
/** What the map shows (m), 1.27 by 0.43 m on the table. */
const WINDOW = { a0: -30, a1: 2345, b0: -378, b1: 426 };
/** ESTIMATE, by what still reads at a metre: smallest house drawn (m2), widths of the streets as drawn (m). */
const LEAST = { campus: 260, other: 900, park: 1500 }, WIDE = { avenue: 26, main: 17, side: 11, pike: 20 };

const [x0, z0] = toWorld(...STOPS[STOPS.length - 1].lnglat), [x1, z1] = toWorld(...KENMORE_LNGLAT), long = Math.hypot(x1 - x0, z1 - z0);
const U = [(x1 - x0) / long, (z1 - z0) / long];
const turn = (x, z) => [(x - x0) * U[0] + (z - z0) * U[1], (z - z0) * U[0] - (x - x0) * U[1]];

// ---- shapes ----------------------------------------------------------------------------------------
const area = (r) => { let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return s / 2; };
/** Douglas-Peucker on an open line. */
function thin(p, tol) {
  if (p.length < 3) return p;
  const [a, b] = [p[0], p.at(-1)], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
  let k = 0, most = 0;
  for (let i = 1; i < p.length - 1; i++) { const d = L > 0.01 ? Math.abs((p[i][0] - a[0]) * dz - (p[i][1] - a[1]) * dx) / L : Math.hypot(p[i][0] - a[0], p[i][1] - a[1]); if (d > most) { most = d; k = i; } }
  return most <= tol ? [a, b] : [...thin(p.slice(0, k + 1), tol).slice(0, -1), ...thin(p.slice(k), tol)];
}
function thinRing(r, tol) {
  if (r.length > 1 && Math.hypot(r[0][0] - r.at(-1)[0], r[0][1] - r.at(-1)[1]) < 0.01) r = r.slice(0, -1);
  let far = 0; r.forEach((p, i) => { if (Math.hypot(p[0] - r[0][0], p[1] - r[0][1]) > Math.hypot(r[far][0] - r[0][0], r[far][1] - r[0][1])) far = i; });
  return [...thin(r.slice(0, far + 1), tol).slice(0, -1), ...thin([...r.slice(far), r[0]], tol).slice(0, -1)];
}
/** A convex or bent ring cut to the window. */
function cut(r, w = WINDOW) {
  for (const [k, v, s] of [[0, w.a0, 1], [0, w.a1, -1], [1, w.b0, 1], [1, w.b1, -1]]) {
    const out = [];
    for (let i = 0; i < r.length; i++) {
      const p = r[i], q = r[(i + 1) % r.length], pi = (p[k] - v) * s >= 0, qi = (q[k] - v) * s >= 0;
      if (pi) out.push(p);
      if (pi !== qi) { const t = (v - p[k]) / (q[k] - p[k]); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); }
    }
    r = out; if (r.length < 3) return [];
  }
  return r;
}
const layers = {};
const put = (layer, tri) => { const t = tri.flat().map(Math.round); if (Math.abs((t[2] - t[0]) * (t[5] - t[1]) - (t[4] - t[0]) * (t[3] - t[1])) >= 30) (layers[layer] ??= []).push(...t); };
function fill(layer, rings, tol) {
  const [o, ...holes] = rings.map((r) => cut(thinRing(r, tol))).filter((r) => r.length > 2 && Math.abs(area(r)) > 60);
  if (!o) return;
  const v = (r) => r.map(([a, b]) => new Vector2(a, b)), all = [o, ...holes].flat();
  for (const t of ShapeUtils.triangulateShape(v(o), holes.map(v))) put(layer, t.map((i) => all[i]));
}
/** A line drawn w wide, its corners mitred. */
function strip(layer, p, w) {
  const n = p.map((_, i) => {
    const d = (i0, i1) => { const x = p[i1][0] - p[i0][0], z = p[i1][1] - p[i0][1], L = Math.hypot(x, z) || 1; return [-z / L, x / L]; };
    const A = i ? d(i - 1, i) : d(0, 1), B = i < p.length - 1 ? d(i, i + 1) : A, m = [A[0] + B[0], A[1] + B[1]], L = Math.hypot(...m) || 1, k = 1 / Math.max(0.5, (m[0] * A[0] + m[1] * A[1]) / L);
    return [(m[0] / L) * k * w / 2, (m[1] / L) * k * w / 2];
  });
  for (let i = 0; i + 1 < p.length; i++) {
    const q = cut([[p[i][0] + n[i][0], p[i][1] + n[i][1]], [p[i + 1][0] + n[i + 1][0], p[i + 1][1] + n[i + 1][1]], [p[i + 1][0] - n[i + 1][0], p[i + 1][1] - n[i + 1][1]], [p[i][0] - n[i][0], p[i][1] - n[i][1]]]);
    for (let k = 1; k + 1 < q.length; k++) put(layer, [q[0], q[k], q[k + 1]]);
  }
}
/** Pieces that meet end to end become one line. */
function join(list) {
  const key = (p) => p.map((v) => Math.round(v)).join();
  const left = list.map((p) => [...p]);
  for (let again = true; again;) {
    again = false;
    for (let i = 0; i < left.length && !again; i++) for (let j = 0; j < left.length; j++) if (i !== j && key(left[i].at(-1)) === key(left[j][0])) { left[i].push(...left[j].slice(1)); left.splice(j, 1); again = true; break; }
  }
  return left;
}

// ---- the map ---------------------------------------------------------------------------------------
const ground = json('public/data/ground.json'), flat = (r) => { const o = []; for (let i = 0; i + 1 < r.length; i += 2) o.push(turn(r[i], r[i + 1])); return o; };
for (const p of json('public/data/river.json').polygons) fill('water', [p.polygon.map((q) => turn(...toWorld(...q)))], 7);
for (const k of ['grass', 'pitch']) for (const p of ground.areas[k]) { const r = p.map(flat); if (Math.abs(area(r[0])) > LEAST.park) fill('green', [r[0]], 6); }

const ways = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tools/osm-snapshot/736e6c676573b84d.json.gz')))).filter((w) => w.geometry && w.tags?.highway);
const line = (w) => w.geometry.map((q) => turn(...toWorld(q.lon, q.lat)));
// the avenue has two roadways: one band down their middle
const bins = new Map();
for (const w of ways) if (w.tags.name === 'Commonwealth Avenue' && ['primary', 'secondary'].includes(w.tags.highway)) {
  const p = line(w);
  for (let i = 0; i + 1 < p.length; i++) { const L = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); for (let s = 0; s < L; s += 4) { const a = p[i][0] + ((p[i + 1][0] - p[i][0]) * s) / L, b = p[i][1] + ((p[i + 1][1] - p[i][1]) * s) / L, k = Math.round(a / 60); if (Math.abs(b) > 130) continue; const t = bins.get(k) ?? [0, 0, 0]; t[0] += a; t[1] += b; t[2]++; bins.set(k, t); } }
}
const avenue = [...bins].sort((a, b) => a[0] - b[0]).map(([, [a, b, n]]) => [a / n, b / n]);
strip('avenue', thin(avenue, 5), WIDE.avenue);
const KIND = { motorway: 'pike', trunk: 'main', primary: 'main', secondary: 'main', tertiary: 'main', residential: 'side', unclassified: 'side' };
const names = new Map();
for (const w of ways) { const k = KIND[w.tags.highway]; if (!k || w.tags.name === 'Commonwealth Avenue' || !w.tags.name) continue; const n = `${k}|${w.tags.name}`; if (!names.has(n)) names.set(n, []); names.get(n).push(line(w)); }
// (side streets first: where the two cross, the wider one is on top)
for (const kind of ['side', 'pike', 'main']) for (const [n, list] of names) if (n.startsWith(kind)) {
  const drawn = [];
  for (const p of join(list).map((q) => thin(q, 5)).sort((a, b) => b.length - a.length)) {
    const L = p.reduce((s, q, i) => s + (i ? Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) : 0), 0);
    // the second roadway of a divided street, close beside the first, is left out
    const beside = drawn.some((d) => p.every((q) => d.some((c, i) => { if (!i) return false; const e = d[i - 1], x = c[0] - e[0], z = c[1] - e[1], t = Math.max(0, Math.min(1, ((q[0] - e[0]) * x + (q[1] - e[1]) * z) / (x * x + z * z || 1))); return Math.hypot(q[0] - e[0] - x * t, q[1] - e[1] - z * t) < 16; })));
    if (L < 45 || beside) continue;
    drawn.push(p); strip(kind === 'pike' ? 'pike' : 'street', p, WIDE[kind]);
  }
}

const rings = new Map(json('public/data/building-footprints.json').map((b) => [b.osm, b.rings.map((r) => r.map((q) => turn(...toWorld(...q))))])), largest = [];
for (const b of json('public/data/building-models.json').campuses[0].buildings) {
  if (b.partOf || !rings.has(b.osm)) continue;
  const r = rings.get(b.osm), A = Math.abs(area(r[0]));
  if (A < (b.context ? LEAST.other : LEAST.campus)) continue;
  fill(b.context ? 'house' : 'campus', r.filter((q, i) => !i || Math.abs(area(q)) > 250), b.context ? 6 : 3.5);
  if (!b.context && cut(r[0]).length) largest.push([A, r[0]]);
}

// ---- from afar: the river, the avenue, the eighteen largest houses as boxes ----------------------------
const close = { ...layers }; for (const k of Object.keys(layers)) delete layers[k];
for (const p of json('public/data/river.json').polygons) fill('water', [p.polygon.map((q) => turn(...toWorld(...q)))], 45);
strip('avenue', thin(avenue, 25), WIDE.avenue * 1.4);
for (const [, r] of largest.sort((a, b) => b[0] - a[0]).slice(0, 18)) {
  // the box along the longest side, shrunk to the area of the house
  let c = 1, s = 0, most = 0; r.forEach((p, i) => { const q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > most) { most = L; c = (q[0] - p[0]) / L; s = (q[1] - p[1]) / L; } });
  const u = r.map(([a, b]) => a * c + b * s), v = r.map(([a, b]) => b * c - a * s), [u0, u1, v0, v1] = [Math.min(...u), Math.max(...u), Math.min(...v), Math.max(...v)];
  fill('campus', [[[u0, v0], [u1, v0], [u1, v1], [u0, v1]].map(([p, q]) => [p * c - q * s, p * s + q * c])], 0.1);
}
const mid = { ...layers };

/** Triangles two and two into convex four-sided faces, where they share a side. */
function pairs(T) {
  const tri = [], used = new Set(), out = [], side = (p, q, r) => (r[0] - q[0]) * (q[1] - p[1]) - (q[0] - p[0]) * (r[1] - q[1]); // > 0: a left turn, b to the reader
  for (let i = 0; i < T.length; i += 6) { const t = [0, 2, 4].map((j) => [T[i + j], T[i + j + 1]]); tri.push(side(...t) > 0 ? t : [t[0], t[2], t[1]]); }
  const edges = new Map(), key = (p, q) => `${p}|${q}`;
  tri.forEach((t, i) => t.forEach((p, k) => edges.set(key(p, t[(k + 1) % 3]), [i, k])));
  tri.forEach((t, i) => {
    if (used.has(i)) return; used.add(i);
    let best = null;
    for (let k = 0; k < 3; k++) {
      const e = edges.get(key(t[(k + 1) % 3], t[k])); if (!e || used.has(e[0])) continue;
      const q = [t[k], tri[e[0]][(e[1] + 2) % 3], t[(k + 1) % 3], t[(k + 2) % 3]], turns = q.map((p, n) => side(p, q[(n + 1) % 4], q[(n + 2) % 4]));
      if (Math.min(...turns) > 1 && (!best || Math.min(...turns) > best[2])) best = [e[0], q, Math.min(...turns)];
    }
    if (best) used.add(best[0]);
    out.push(...(best ? best[1] : [...t, t[2]]).flat());
  });
  return out;
}
for (const o of [close, mid]) for (const k of Object.keys(o)) o[k] = pairs(o[k]);

// ---- the files ---------------------------------------------------------------------------------------
const head = '// GENERATED by tools/make_campus_map.mjs from the game\'s OpenStreetMap data (© OpenStreetMap contributors). Do not edit.\n';
const text = (o) => `{\n${Object.entries(o).map(([k, v]) => `  ${k}: [${v.join(',')}],`).join('\n')}\n}`;
fs.writeFileSync(path.join(ROOT, 'src/furniture/campus-map-data.js'), `${head}/** The part of the map shown (m), and how the world is turned into it: a = (x - x0) ux + (z - z0) uz, b = (z - z0) ux - (x - x0) uz. */
export const WINDOW = ${JSON.stringify({ ...WINDOW, x0: +x0.toFixed(2), z0: +z0.toFixed(2), ux: +U[0].toFixed(6), uz: +U[1].toFixed(6) }).replace(/"/g, '').replace(/,/g, ', ').replace(/:/g, ': ')};
/** Faces of the picture as seen from afar: a and b of the four corners. */
export const MAP_MID = ${text(mid)};\n`);
fs.writeFileSync(path.join(ROOT, 'tools/streets/campus-map-close.mjs'), `${head}/** Faces of the whole picture: a and b of the four corners, see WINDOW in src/furniture/campus-map-data.js. */\nexport const MAP_CLOSE = ${text(close)};\n`);
for (const [n, o] of [['close', close], ['mid', mid]]) console.log(n, Object.entries(o).map(([k, v]) => `${k} ${v.length / 8}`).join(', '), '=', Object.values(o).reduce((s, v) => s + v.length / 8, 0), 'faces');
const at = process.argv.indexOf('--svg');
if (at > 0) {
  const col = { water: '#A9D3E6', green: '#C4DDB4', street: '#F4F4F0', pike: '#c3c8ca', avenue: '#F1E3B0', house: '#b9b5ae', campus: '#B8323A' }, W = WINDOW, svg = (o, y) => `<g transform="translate(0 ${y})"><rect x="${W.a0}" y="${W.b0}" width="${W.a1 - W.a0}" height="${W.b1 - W.b0}" fill="#D9DEDB"/>${Object.keys(col).map((k) => (o[k] ?? []).reduce((s, v, i, a) => (i % 8 ? s : `${s}M${a.slice(i, i + 2)}L${a.slice(i + 2, i + 4)}L${a.slice(i + 4, i + 6)}L${a.slice(i + 6, i + 8)}Z`), '')).map((d, i) => `<path fill="${Object.values(col)[i]}" d="${d}"/>`).join('')}</g>`;
  const h = W.b1 - W.b0; fs.writeFileSync(process.argv[at + 1], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${W.a0} ${W.b0} ${W.a1 - W.a0} ${2 * h + 30}" width="1500">${svg(close, 0)}${svg(mid, h + 30)}</svg>`);
}
