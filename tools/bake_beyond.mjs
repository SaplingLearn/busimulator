#!/usr/bin/env node
// The town round the map (src/beyond.js), from tools/beyond-snapshot/ (offline; tools/fetch_beyond.mjs fetches it):
//
//   public/data/beyond.json   what the ground inside goes on with (src/beyond-ways.js): the streets and tracks of the first BAND
//                             metres outside, joined to the ends of ours, and the river's two ends
//   public/data/beyond.bin    the rest (src/pack.js, gzipped): outlines and heights of buildings, a map of the ground, trees,
//                             lamps, the river's far banks and bridges
//
//   node tools/bake_beyond.mjs        after `npm run ground` or a new snapshot
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gunzipSync, gzipSync } from 'node:zlib';
import { toWorld } from '../src/frame.js';
import { encodePack } from '../src/pack.js';
import { isLowered } from '../src/surface.js';
import { identifyBBranch } from '../src/transit-data.js';
import { PIKE } from '../src/streets/viaduct.js';
import { BAYS, SIDE, STYLE, ROOF, SURE } from '../src/beyond-kinds.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..'), at = (p) => resolve(ROOT, p);
const json = (p) => JSON.parse(readFileSync(at(p), 'utf8')), snap = (id) => JSON.parse(gunzipSync(readFileSync(at(`tools/beyond-snapshot/${id}.json.gz`)))).rows;
const ground = json('public/data/ground.json'), B = ground.bounds, footprints = json('public/data/building-footprints.json');

const BAND = 130;       // m: so far out the streets are the ground's own (src/ground.js); beyond it they are painted
const REACH = 900;      // m: every building, and the map of the ground
const FAR = 2300;       // m: only what is tall; the haze hides the rest (FOG_DAY in src/daynight.js)
const CELL = 3;         // m a pixel of the map of the ground
const hyp = Math.hypot, r1 = (v) => Math.round(v * 10) / 10, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hash = (x, z, s = 0) => { let h = (Math.round(x * 10) * 374761393 + Math.round(z * 10) * 668265263 + s * 1274126177) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const inBox = (x, z, m = 0) => x > B.minX - m && x < B.maxX + m && z > B.minZ - m && z < B.maxZ + m;
/** Metres outside the map (0 inside). */
const outBy = (x, z) => Math.max(B.minX - x, x - B.maxX, B.minZ - z, z - B.maxZ, 0);
const points = (d) => { const o = []; let x = 0, z = 0; for (let i = 0; i < d.length; i += 2) { x += d[i]; z += d[i + 1]; o.push([x / 10, z / 10]); } return o; };
const area = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };
const middle = (r) => { let x = 0, z = 0, A = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const c = r[j][0] * r[i][1] - r[i][0] * r[j][1]; A += c; x += (r[j][0] + r[i][0]) * c; z += (r[j][1] + r[i][1]) * c; } return Math.abs(A) < 1e-6 ? r[0] : [x / (3 * A), z / (3 * A)]; };
const inRing = (r, x, z) => { let o = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > z) !== (r[j][1] > z) && x < ((r[j][0] - r[i][0]) * (z - r[i][1])) / (r[j][1] - r[i][1]) + r[i][0]) o = !o; return o; };
const boxOf = (r) => { const b = [1e9, 1e9, -1e9, -1e9]; for (const [x, z] of r) { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], z); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], z); } return b; };
function thin(p, tol, closed = false) {
  if (closed) { let k = 0, d = -1; p.forEach((q, i) => { const e = hyp(q[0] - p[0][0], q[1] - p[0][1]); if (e > d) { d = e; k = i; } }); if (p.length < 5) return p; return [...thin(p.slice(0, k + 1), tol).slice(0, -1), ...thin([...p.slice(k), p[0]], tol).slice(0, -1)]; }
  if (p.length < 3) return p;
  const [ax, az] = p[0], dx = p.at(-1)[0] - ax, dz = p.at(-1)[1] - az, L = dx * dx + dz * dz || 1e-9; let far = tol, k = -1;
  for (let i = 1; i < p.length - 1; i++) { const t = clamp(((p[i][0] - ax) * dx + (p[i][1] - az) * dz) / L, 0, 1), d = hyp(ax + dx * t - p[i][0], az + dz * t - p[i][1]); if (d > far) { far = d; k = i; } }
  return k < 0 ? [p[0], p.at(-1)] : [...thin(p.slice(0, k + 1), tol).slice(0, -1), ...thin(p.slice(k), tol)];
}
/** What lies near a place, by boxes. */
class Near {
  constructor(cell = 40) { this.c = cell; this.m = new Map(); }
  add(b, v) { for (let i = Math.floor(b[0] / this.c); i <= Math.floor(b[2] / this.c); i++) for (let j = Math.floor(b[1] / this.c); j <= Math.floor(b[3] / this.c); j++) { const k = i * 100003 + j; if (!this.m.has(k)) this.m.set(k, []); this.m.get(k).push(v); } }
  at(x, z) { return this.m.get(Math.floor(x / this.c) * 100003 + Math.floor(z / this.c)) ?? []; }
}

// ---- 1. the ways -------------------------------------------------------------------------------------------
const flat = (p) => p.flatMap(([x, z]) => [r1(x), r1(z)]), pairs = (p) => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; };
const lines = snap('openstreetmap-lines').map(([k, w, l, ns, one, lanes, d]) => ({ k, w: w / 10, l, ns, one, lanes, p: points(d) }));
/** The pieces of a line that lie between `lo` and `hi` metres outside the map. */
function between(p, lo, hi) {
  const cut = (list, m, keepIn) => list.flatMap((q) => {
    const x0 = B.minX - m, x1 = B.maxX + m, z0 = B.minZ - m, z1 = B.maxZ + m, out = []; let cur = [];
    const push = () => { if (cur.length > 1) out.push(cur); cur = []; };
    for (let i = 0; i + 1 < q.length; i++) {
      const [ax, az] = q[i], [bx, bz] = q[i + 1], ts = [0, 1];
      for (const [a, b, v] of [[ax, bx, x0], [ax, bx, x1], [az, bz, z0], [az, bz, z1]]) if ((a < v) !== (b < v)) { const t = (v - a) / (b - a); if (t > 1e-6 && t < 1 - 1e-6) ts.push(t); }
      ts.sort((a, b) => a - b);
      for (let k = 0; k + 1 < ts.length; k++) {
        const A = [ax + (bx - ax) * ts[k], az + (bz - az) * ts[k]], C = [ax + (bx - ax) * ts[k + 1], az + (bz - az) * ts[k + 1]], inside = inBox((A[0] + C[0]) / 2, (A[1] + C[1]) / 2, m);
        if (inside !== keepIn) { push(); continue; }
        if (!cur.length) cur.push(A); cur.push(C);
      }
    }
    push(); return out;
  });
  return cut(cut([p], lo, false), hi, true);
}
// where our own streets leave the map: { x, z, u: direction out, w, k }
const exits = [];
ground.roads.forEach((r, i) => { for (const last of [false, true]) {
  const p = r.pts, n = p.length, e = last ? n - 2 : 0, q = last ? n - 4 : 2, x = p[e], z = p[e + 1]; let ux = x - p[q], uz = z - p[q + 1]; const L = hyp(ux, uz) || 1; ux /= L; uz /= L;
  if ((x < B.minX + 1 && ux < -0.2) || (x > B.maxX - 1 && ux > 0.2) || (z < B.minZ + 1 && uz < -0.2) || (z > B.maxZ - 1 && uz > 0.2)) exits.push({ x, z, ux, uz, w: r.w, k: r.k, l: r.l ?? 0, road: i });
} });
const STREETS = (o) => !/^(rail|light_rail|path|cycleway)$/.test(o.k);
let joined = 0;
const outer = []; // everything outside the map, joined to the exits
for (const o of lines) for (let p of between(o.p, 0, REACH + 40)) {
  const q = { ...o, p, join: 0 };
  if (STREETS(o)) for (const end of [0, 1]) {
    const e = end ? p.at(-1) : p[0], n = end ? p.at(-2) : p[1]; if (outBy(...e) > 0.5) continue;
    const L = hyp(n[0] - e[0], n[1] - e[1]) || 1, ux = (n[0] - e[0]) / L, uz = (n[1] - e[1]) / L;
    let best = null, score = 9; for (const x of exits) { const d = hyp(x.x - e[0], x.z - e[1]); if (x.used || (x.k === 'service') !== (o.k === 'service') || x.ux * ux + x.uz * uz < 0.6) continue; const s = d + (x.k === o.k ? 0 : 2); if (s < score) { score = s; best = x; } }
    if (!best) continue;
    best.used = true; joined++; q.join++; q.w = best.w; if (o.k !== best.k) q.k = best.k;
    // shifted on to the end of ours, less and less over the next 40 m
    const dx = best.x - e[0], dz = best.z - e[1], list = end ? [...p].reverse() : p; let s = 0; const cum = list.map((v, i) => (s += i ? hyp(v[0] - list[i - 1][0], v[1] - list[i - 1][1]) : 0));
    const moved = list.map((v, i) => { const f = Math.max(0, 1 - cum[i] / 40); return [v[0] + dx * f, v[1] + dz * f]; });
    if (cum.at(-1) > 45 && cum[1] > 45) { const t = 40 / cum[1]; moved.splice(1, 0, [list[0][0] + (list[1][0] - list[0][0]) * t, list[0][1] + (list[1][1] - list[0][1]) * t]); }
    p = q.p = end ? moved.reverse() : moved; if (end) p[p.length - 1] = [best.x, best.z]; else p[0] = [best.x, best.z];
    if (q.ns === 0 && o.k === best.k) q.ns = ground.roads[best.road].ns ?? 0;
  }
  outer.push(q);
}
const left = exits.filter((x) => !x.used);
const bandRoads = [];
for (const o of outer) if (STREETS(o)) for (const p of between(o.p, 0, BAND)) {
  const q = thin(p, 0.25); if (q.length < 2 || (q.length === 2 && hyp(q[1][0] - q[0][0], q[1][1] - q[0][1]) < 1)) continue;
  const starts = [p[0], p.at(-1)].some((e) => outBy(...e) < 0.05); void starts;
  bandRoads.push({ k: o.k, w: r1(o.w), pts: flat(q), ...(o.l > 0 && wetWay(o) ? { l: o.l } : {}), ...(o.ns ? { ns: o.ns } : {}), out: 1 });
}
// (footpaths too: three metres of path in pixels of three metres fall to pieces)
const bandPaths = [];
for (const o of outer) if (o.k === 'path' || o.k === 'cycleway') for (const p of between(o.p, 0, BAND)) { const q = thin(p, 0.25); if (q.length > 2 || hyp(q[1][0] - q[0][0], q[1][1] - q[0][1]) > 1) bandPaths.push({ k: o.k === 'path' ? 'f' : 'c', w: r1(Math.max(1.8, o.w)), pts: flat(q), out: 1 }); }
// our tracks that the edge cuts off, TRACK metres on from their ends (the trolley line of src/transit.js ends for itself)
const TRACK = 160, bandRails = [], ownRails = identifyBBranch(ground).ids, railsOut = outer.filter((o) => /rail/.test(o.k)).flatMap((o) => [o.p, [...o.p].reverse()]);
ground.rails.forEach((r, i) => { for (const e of [0, r.pts.length - 2]) {
  const line = [[r.pts[e], r.pts[e + 1]]], used = new Set(); if (ownRails.has(i) || inBox(...line[0], -1)) continue;
  for (let L = 0, on; L < TRACK && (on = railsOut.find((p) => !used.has(p) && hyp(p[0][0] - line.at(-1)[0], p[0][1] - line.at(-1)[1]) < 0.6));) {
    used.add(on).add(railsOut[railsOut.indexOf(on) ^ 1]);
    for (const q of on.slice(1)) { const a = line.at(-1), d = hyp(q[0] - a[0], q[1] - a[1]), t = Math.min(1, (TRACK - L) / (d || 1)); if (t <= 0) break; line.push([a[0] + (q[0] - a[0]) * t, a[1] + (q[1] - a[1]) * t]); L += d * t; }
  }
  if (line.length > 1) bandRails.push(flat(thin(line, 0.1)));
} });
/** Over water a way is a bridge of its own (below); elsewhere all lies in one plane out here. */
function wetWay() { return false; }

// ---- 2. the river's two ends --------------------------------------------------------------------------------
const waters = snap('openstreetmap-areas').filter((a) => a[0] === 'water').map(([, ...r]) => r.map(points)).filter((r) => r[0].length > 2);
/** Sutherland and Hodgman against a rectangle [x0, z0, x1, z1]. */
function clipRing(ring, [x0, z0, x1, z1]) {
  let p = ring;
  for (const [a, v, s] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) {
    const o = [];
    for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const A = p[j], C = p[i], da = (A[a] - v) * s, dc = (C[a] - v) * s; if ((da >= 0) !== (dc >= 0)) { const t = da / (da - dc), m = [A[0] + (C[0] - A[0]) * t, A[1] + (C[1] - A[1]) * t]; m[a] = v; o.push(m); } if (dc >= 0) o.push(C); }
    p = o; if (p.length < 3) return [];
  }
  return p;
}
const big = waters.filter((r) => Math.abs(area(r[0])) > 60000 && boxOf(r[0])[1] < -600), RIVER_REACH = 1500; // the Charles, both ways
const riverParts = [];
for (const r of big) for (const box of [[B.minX - 700, B.minZ - RIVER_REACH, B.maxX + RIVER_REACH, B.minZ], [B.maxX, B.minZ, B.maxX + RIVER_REACH, B.maxZ]]) { const c = thin(clipRing(thin(r[0], 1, true), box), 0.8, true); if (c.length > 3 && Math.abs(area(c)) > 400) riverParts.push(c); }
const wetRiver = (x, z) => big.some((r) => inRing(r[0], x, z));

writeFileSync(at('public/data/beyond.json'), JSON.stringify({ attribution: '© OpenStreetMap contributors, ODbL 1.0', roads: bandRoads, paths: bandPaths, rails: bandRails, river: riverParts.map(flat) }));

// ---- 3. buildings -------------------------------------------------------------------------------------------
const known = new Near(); for (const f of footprints) { const r = f.rings[0].map(([a, b]) => toWorld(a, b)); known.add(boxOf(r), r); }
const isKnown = (r, m) => known.at(...m).some((q) => inRing(q, ...m)) || r.some((p) => known.at(...p).some((q) => { const c = middle(q); return inRing(r, ...c); }));
const S = STYLE, R = ROOF, list = [], taken = new Near();
const put = (o) => {
  const far = outBy(...o.r[0]), r = thin(o.r, far < 260 ? 0.35 : far < 520 ? 0.8 : 1.3, true); if (r.length < 3) return; const A = Math.abs(area(r)), m = middle(r); if (A < 26 || inBox(...m) || !inBox(...m, REACH) || isKnown(r, m) || wetRiver(...m)) return;
  if (area(r) < 0) r.reverse(); // seen from above with north up all run the same way
  const b = { ...o, r, A, m, box: boxOf(r) }; list.push(b); taken.add(b.box, b);
};
const pick = (u, ...parts) => { let n = u * parts.reduce((s, p) => s + p[1], 0); for (const [v, k] of parts) { if (n < k) return v; n -= k; } return parts[0][0]; };
const slim = (r) => { let P = 0; for (let i = 0; i < r.length; i++) P += hyp(r[i][0] - r[(i + 1) % r.length][0], r[i][1] - r[(i + 1) % r.length][1]); return Math.abs(area(r)) / P; }; // m2 of floor to a metre of wall
/** What the walls are made of. what: home, flats, shop, work, hall, plant, decks. */
function wallOf(what, h, A, x, z) {
  const u = hash(x, z, 1), west = x < -560 && z > -300, v = hash(Math.round(x / 45), Math.round(z / 45), 2); // neighbours tend to be alike
  const w = u * 0.55 + v * 0.45;
  if (what === 'home') return pick(w, [S.wood, west ? 85 : z < -600 ? 80 : 35], [S.brick, 55]);
  if (what === 'flats') {
    if (h > 26) return pick(u, [S.buff, 34], [S.pair, 30], [S.concrete, 24], [S.ribbon, 12]);
    if (h < 11.5 && A < 260 && (west || z < -600)) return pick(w, [S.wood, 70], [S.brick, 30]);
    if (x > 560 && A < 420) return pick(w, [S.brick, 62], [S.brown, 22], [S.lime, 6], [S.buff, 10]);
    return pick(w, [S.brick, 56], [S.pair, 18], [S.buff, 26]);
  }
  if (what === 'shop') return h < 6.5 ? S.shop : pick(u, [S.brick, 60], [S.buff, 20], [S.loft, 20]);
  if (what === 'decks') return S.decks;
  if (what === 'plant') return pick(u, [S.loft, 60], [S.brick, 25], [S.plain, 15]);
  if (what === 'hall') return h > 26 ? pick(u, [S.concrete, 40], [S.ribbon, 30], [S.glass, 30]) : pick(u, [S.brick, 45], [S.lime, 30], [S.buff, 15], [S.concrete, 10]);
  if (h > 45) return pick(u, [S.glass, 45], [S.ribbon, 25], [S.concrete, 20], [S.lime, 10]);
  if (h > 14) return pick(u, [S.ribbon, 26], [S.loft, 24], [S.glass, 20], [S.brick, 18], [S.concrete, 12]);
  return pick(u, [S.brick, 40], [S.loft, 25], [S.ribbon, 15], [S.buff, 20]);
}
const USE = { 'Residential - Multifamily': 'flats', 'Residential - 1 Family': 'home', 'Residential - 2 Family': 'home', 'Residential - 3 Family': 'home', 'Residential - Other': 'flats', 'Mixed-Use (Residential/Commercial)': 'flats', Commercial: 'work', 'Institutional Ed': 'hall', Institutional: 'hall', 'Institutional Med': 'work', Industrial: 'plant', Parking: 'decks', Government: 'hall', Recreational: 'hall', Transportation: 'plant', Other: 'work' };
const seedOf = new Map();
for (const [use, id, h, d] of snap('boston-buildings')) {
  let H = h / 10; const r = points(d), A = Math.abs(area(r)), m = middle(r); if (H < 2.2) { if (A < 200) continue; H = 4.5; }
  let what = USE[use] ?? 'work'; if (use === 'Commercial' && H < 6.5) what = 'shop'; if (what === 'home' && (H > 15 || A > 450)) what = 'flats';
  // a building broken into roofs keeps one wall: that of the first piece seen
  const key = id || `${m}`; if (!seedOf.has(key)) seedOf.set(key, { m, style: wallOf(what, H, A, ...m) });
  const s = seedOf.get(key); let style = s.style; if (H > 45 && style === S.brick) style = S.pair; if (H < 3.6 && style !== S.shop) style = S.plain;
  put({ r, h: H, style, what, seed: s.m, use });
}
for (const [, e, t, d] of snap('cambridge-buildings')) {
  const r = points(d), A = Math.abs(area(r)), m = middle(r), H = Math.max(e, t) / 10, eave = e / 10; if (H < 2.4) continue;
  const what = H < 13.5 && A < 330 ? 'home' : A > 1500 || H > 24 ? (hash(...m, 7) < 0.5 ? 'hall' : 'work') : H < 15 && A < 700 ? 'flats' : 'work';
  put({ r, h: H, eave: eave > 2.5 && eave < H - 0.8 ? eave : 0, style: wallOf(what, H, A, ...m), what, seed: m });
}
const KIND = { house: 'home', detached: 'home', semidetached_house: 'home', bungalow: 'home', terrace: 'flats', apartments: 'flats', residential: 'flats', dormitory: 'flats', hotel: 'flats', retail: 'shop', supermarket: 'shop', commercial: 'work', office: 'work', hospital: 'work', industrial: 'plant', warehouse: 'plant', garage: 'shed', garages: 'shed', shed: 'shed', carport: 'shed', hut: 'shed', outbuilding: 'shed', service: 'shed', parking: 'decks', train_station: 'hall' };
let gaps = 0;
for (const [k, lv, hd, roof, , d] of snap('openstreetmap-buildings')) {
  const r = points(d), A = Math.abs(area(r)), m = middle(r);
  if (taken.at(...m).some((b) => inRing(b.r, ...m)) || r.some((p) => taken.at(...p).some((b) => inRing(r, ...b.m)))) continue; // a city's own record is better
  const what = KIND[k] ?? (k === 'yes' ? (A < 60 ? 'shed' : A < 330 ? 'home' : A < 1300 ? 'flats' : 'work') : 'hall');
  let H = hd / 10; if (!(H > 2)) { const n = lv || { home: 2.5, flats: A < 420 ? 3 : 4, shop: 1, work: A < 500 ? 2 : 3, hall: 2.5, plant: 2, decks: 4, shed: 0.9 }[what]; H = n * (what === 'shop' || what === 'work' ? 4 : what === 'shed' ? 3 : 3.1) + (what === 'shed' ? 0 : 0.9); }
  put({ r, h: H, style: what === 'shed' ? S.plain : wallOf(what, H, A, ...m), what, seed: m, pitch: /gabl|salt|gambrel/.test(roof) ? 1 : /hip|pyr/.test(roof) ? 2 : /mans/.test(roof) ? 3 : roof === 'flat' ? -1 : 0 }); gaps++;
}
const nearCount = list.length;
for (const [h, d] of snap('tall-buildings')) {
  const r = thin(points(d), 1.5, true), m = middle(r), far = outBy(...m), H = h / 10; if (r.length < 3 || far > FAR || Math.abs(area(r)) < 120 || H < 29 + (far - REACH) * 0.012) continue;
  if (area(r) < 0) r.reverse(); list.push({ r, h: H, A: Math.abs(area(r)), m, box: boxOf(r), seed: m, tall: true, what: H > 60 ? 'work' : 'flats', style: wallOf(H > 60 || hash(...m, 3) < 0.5 ? 'work' : 'flats', H, 900, ...m) });
}
/** The smallest rectangle along one of its own walls: [cx, cz, ux, uz, half length, half width], u along the longer side. */
export function lying(r) {
  let best = null;
  for (let i = 0; i < r.length; i++) {
    const [ax, az] = r[i], [bx, bz] = r[(i + 1) % r.length], L = hyp(bx - ax, bz - az); if (L < 1.5) continue; const ux = (bx - ax) / L, uz = (bz - az) / L; let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (const [x, z] of r) { const a = x * ux + z * uz, b = -x * uz + z * ux; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); }
    const A = (a1 - a0) * (b1 - b0); if (best && A >= best.A) continue; const a = (a0 + a1) / 2, b = (b0 + b1) / 2, l = (a1 - a0) / 2, w = (b1 - b0) / 2;
    best = l >= w ? { A, v: [a * ux - b * uz, a * uz + b * ux, ux, uz, l, w] } : { A, v: [a * ux - b * uz, a * uz + b * ux, -uz, ux, w, l] };
  }
  return best;
}
// roofs, and the foot of every wall: 0 the ground, 255 there is none (a neighbour as high stands against it), else metres
let walls = 0, party = 0;
for (const b of list) {
  const o = lying(b.r), full = o ? b.A / o.A : 0, small = b.A < 380 && b.h < 16; b.roof = R.flat; b.eave ||= 0;
  if (!b.tall && o && small && (b.what === 'home' || b.pitch > 0) && (b.style === S.wood || b.pitch > 0 || hash(...b.m, 5) < 0.35)) {
    const p = b.pitch > 0 ? b.pitch : full < 0.82 ? 3 : pick(hash(...b.m, 6), [1, 55], [2, 45]);
    b.roof = p === 1 && full > 0.8 ? R.gable : p === 2 && full > 0.8 ? R.hip : R.inset;
    const rise = Math.min(b.roof === R.inset ? 2.2 : o.v[5] * (b.roof === R.hip ? 0.62 : 0.78), 4.2); if (!b.eave) b.eave = Math.max(b.h - rise, b.h * 0.6); if (b.h - b.eave < 0.8) b.eave = b.h * 0.72;
  } else if (b.pitch === -1 || !(small && b.what === 'home')) b.roof = R.flat;
  b.foot = b.r.map((p, i) => {
    walls++; if (b.tall) return 0; const q = b.r[(i + 1) % b.r.length], L = hyp(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L; let low = Infinity;
    for (const t of [0.12, 0.5, 0.88]) { const x = p[0] + (q[0] - p[0]) * t + nx * 0.6, z = p[1] + (q[1] - p[1]) * t + nz * 0.6; let top = 0; for (const o2 of taken.at(x, z)) if (o2 !== b && inRing(o2.r, x, z)) top = Math.max(top, o2.eave || o2.h); low = Math.min(low, top); }
    const top = b.eave || b.h; if (low >= top - 0.4) { party++; return 255; } return low < 2 ? 0 : Math.floor(low);
  });
}
// neighbours in the file are neighbours in the town
const cellOf = (b) => Math.floor(b.m[0] / 200) * 1000 + Math.floor(b.m[1] / 200);
list.sort((a, b) => (a.tall ? 1 : 0) - (b.tall ? 1 : 0) || cellOf(a) - cellOf(b) || a.m[0] - b.m[0]);

// ---- 4. the map of the ground: R metres to the kerb of a street, G lawn, B metres to the other surfaces, A which of them ------
const W = Math.ceil((B.maxX - B.minX + 2 * REACH) / CELL), H = Math.ceil((B.maxZ - B.minZ + 2 * REACH) / CELL), X0 = B.minX - REACH, Z0 = B.minZ - REACH;
const map = new Uint8Array(W * H * 4), street = new Float32Array(W * H).fill(99), other = new Float32Array(W * H).fill(99), kind = new Uint8Array(W * H), rank = new Float32Array(W * H).fill(99);
function ribbon(p, half, use, reach = 13) {
  for (let i = 0; i + 1 < p.length; i++) {
    const [ax, az] = p[i], dx = p[i + 1][0] - ax, dz = p[i + 1][1] - az, L = dx * dx + dz * dz || 1e-9, m = half + reach;
    for (let r = Math.max(0, Math.floor((Math.min(az, az + dz) - m - Z0) / CELL)); r <= Math.min(H - 1, (Math.max(az, az + dz) + m - Z0) / CELL); r++) for (let c = Math.max(0, Math.floor((Math.min(ax, ax + dx) - m - X0) / CELL)); c <= Math.min(W - 1, (Math.max(ax, ax + dx) + m - X0) / CELL); c++) {
      const x = X0 + (c + 0.5) * CELL - ax, z = Z0 + (r + 0.5) * CELL - az, t = clamp((x * dx + z * dz) / L, 0, 1), d = hyp(x - dx * t, z - dz * t) - half; if (d < reach) use(r * W + c, d);
    }
  }
}
const mark = (id) => (i, d) => { const s = d - (d < 0 ? 40 + id : 0); if (s < rank[i]) { rank[i] = s; kind[i] = id; } if (d < other[i]) other[i] = d; };
function patch(rings, use) { // signed distance to an outline
  const b = boxOf(rings[0]), edge = rings.flatMap((r) => r.map((p, i) => [p, r[(i + 1) % r.length]])), tmp = new Map();
  for (const e of edge) ribbon(e, 0, (i, d) => { if (d < (tmp.get(i) ?? 99)) tmp.set(i, d); });
  for (let r = Math.max(0, Math.floor((b[1] - 13 - Z0) / CELL)); r <= Math.min(H - 1, (b[3] + 13 - Z0) / CELL); r++) for (let c = Math.max(0, Math.floor((b[0] - 13 - X0) / CELL)); c <= Math.min(W - 1, (b[2] + 13 - X0) / CELL); c++) {
    const i = r * W + c, x = X0 + (c + 0.5) * CELL, z = Z0 + (r + 0.5) * CELL, d = tmp.get(i) ?? 13, inside = rings.reduce((o, q) => (inRing(q, x, z) ? !o : o), false); if (inside) use(i, -d); else if (d < 13) use(i, d);
  }
}
const areas = snap('openstreetmap-areas').map(([k, ...r]) => ({ k, r: r.map(points) }));
const cover = JSON.parse(gunzipSync(readFileSync(at('tools/beyond-snapshot/land-cover.json.gz')))), green = new Float32Array(cover.w * cover.h);
{ let i = 0; const q = cover.rows[0]; for (let k = 0; k < q.length; k += 2) { if (q[k] === 1 || q[k] === 2) green.fill(1, i, i + q[k + 1]); i += q[k + 1]; } }
const lawn = new Float32Array(W * H);
{ // smoothed twice, so that the edge of a lawn is a line and not a stair
  let g = green; const w = cover.w, h = cover.h;
  for (let n = 0; n < 1; n++) { const o = new Float32Array(w * h); for (let r = 1; r < h - 1; r++) for (let c = 1; c < w - 1; c++) { const i = r * w + c; o[i] = (4 * g[i] + 2 * (g[i - 1] + g[i + 1] + g[i - w] + g[i + w]) + g[i - w - 1] + g[i - w + 1] + g[i + w - 1] + g[i + w + 1]) / 16; } g = o; }
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const x = clamp((X0 + (c + 0.5) * CELL - cover.x0) / cover.cell - 0.5, 0, w - 1.01), z = clamp((Z0 + (r + 0.5) * CELL - cover.z0) / cover.cell - 0.5, 0, h - 1.01), i = Math.floor(z) * w + Math.floor(x), u = x % 1, v = z % 1; lawn[r * W + c] = (g[i] * (1 - u) + g[i + 1] * u) * (1 - v) + (g[i + w] * (1 - u) + g[i + w + 1] * u) * v; }
}
for (const a of areas) {
  if (a.k === 'grass' || a.k === 'wood' || a.k === 'yard') patch(a.r, (i, d) => { lawn[i] = Math.max(lawn[i], clamp(0.5 - d / 8, 0, 1)); });
  else if (a.k === 'water') patch(a.r, mark(SURE.water));
  else if (a.k === 'parking') patch(a.r, mark(SURE.parking)); else if (a.k === 'plaza') patch(a.r, mark(SURE.plaza)); else if (a.k === 'pitch') patch(a.r, mark(SURE.pitch)); else if (a.k === 'sand') patch(a.r, mark(SURE.sand));
}
for (const o of outer) {
  if (/rail/.test(o.k)) ribbon(o.p, 2, mark(SURE.rail));
  else if (o.k === 'path' || o.k === 'cycleway') { for (const p of between(o.p, BAND, 260)) ribbon(p, Math.max(2.2, o.w / 2), mark(SURE.path)); } // farther off nobody sees them
  else if (o.k === 'service') for (const p of between(o.p, 0, 420)) ribbon(p, Math.max(1.7, o.w / 2), mark(SURE.lane));
  else if (isLowered({ k: o.k })) ribbon(o.p, o.w / 2, (i, d) => { if (d < street[i]) street[i] = d; });
  else ribbon(o.p, o.w / 2, mark(SURE.motorway));
}
// What the survey calls paved and no map names is no square of slabs to the horizon: beside a street a car park with rows of
// bays and planted islands between them (BAYS), deeper in or with no way to it a lawn with trees
const LOTS = { rim: 3, walk: 4.5, core: 5, deep: 46, least: 300 }, seeds = []; // m from a house, from a kerb; half the least width; from the way in; m2
{
  const N = W * H, wall = new Float32Array(N).fill(99), at0 = (i) => [X0 + ((i % W) + 0.5) * CELL, Z0 + (Math.floor(i / W) + 0.5) * CELL];
  for (const b of list) patch([b.r], (i, d) => { if (d < wall[i]) wall[i] = d; });
  for (const f of footprints) { const q = f.rings[0].map(([a, b]) => toWorld(a, b)); if (q.some((v) => !inBox(...v, -20))) patch([q], (i, d) => { if (d < wall[i]) wall[i] = d; }); }
  /** Metres from every pixel to the nearest one where is(i) holds. */
  const away = (is) => {
    const d = new Float32Array(N), a = CELL, b = CELL * Math.SQRT2; for (let i = 0; i < N; i++) d[i] = is(i) ? 0 : 1e6;
    for (let z = 1; z < H - 1; z++) for (let x = 1; x < W - 1; x++) { const i = z * W + x; d[i] = Math.min(d[i], d[i - 1] + a, d[i - W] + a, d[i - W - 1] + b, d[i - W + 1] + b); }
    for (let z = H - 2; z > 0; z--) for (let x = W - 2; x > 0; x--) { const i = z * W + x; d[i] = Math.min(d[i], d[i + 1] + a, d[i + W] + a, d[i + W + 1] + b, d[i + W - 1] + b); }
    return d;
  };
  const inner = (i) => inBox(...at0(i), -CELL), open = new Uint8Array(N); for (let i = 0; i < N; i++) open[i] = lawn[i] < 0.5 && street[i] > LOTS.walk && wall[i] > LOTS.rim && other[i] > 0.5 && !inner(i) ? 1 : 0;
  const room = away((i) => !open[i]), wayIn = away((i) => street[i] < LOTS.walk + 2 || (kind[i] === SURE.lane && other[i] < 1)), what = new Uint8Array(N), seen = new Uint8Array(N);
  let lots = 0, lawns = 0;
  for (let i = 0; i < N; i++) {
    if (seen[i] || room[i] < LOTS.core) continue;
    const q = [i]; seen[i] = 1; let near = Infinity; for (let k = 0; k < q.length; k++) { const c = q[k]; near = Math.min(near, wayIn[c]); for (const n of [c - 1, c + 1, c - W, c + W]) if (!seen[n] && room[n] >= LOTS.core) { seen[n] = 1; q.push(n); } }
    if (q.length * CELL * CELL * 1.8 < LOTS.least) continue; // (about so much more lies round the core)
    for (const c of q) { what[c] = near < LOTS.core + 9 && wayIn[c] < LOTS.deep + 8 ? 1 : 2; if (what[c] === 1) lots++; else lawns++; }
  }
  const all = away((i) => what[i] > 0), lot = away((i) => what[i] === 1), green = away((i) => what[i] === 2);
  for (let i = 0; i < N; i++) {
    if (all[i] > 16 || inBox(...at0(i), -2 * CELL)) continue; const [x, z] = at0(i), named = kind[i] !== SURE.lane && kind[i] ? 1.5 - other[i] : -9;
    const free = Math.max(all[i] - LOTS.core - 2, LOTS.walk - street[i], LOTS.rim - wall[i], (lawn[i] - 0.5) * 8, named), deep = lot[i] < 1e5 ? wayIn[i] - LOTS.deep : 9, isLot = lot[i] <= green[i] + 9 && deep < 9;
    const turf = Math.max(free, isLot ? -deep : -9); if (turf < 4) { lawn[i] = Math.max(lawn[i], clamp(0.5 - turf / 8, 0, 1)); if (turf < -3 && outBy(x, z) > 0) seeds.push([x, z, 0]); }
    if (!isLot) continue;
    const v = x * BAYS.v[0] + z * BAYS.v[1], w = Math.abs(v - BAYS.row * Math.round(v / BAYS.row)), d = Math.max(free, deep, BAYS.island - w);
    if (d < 4) { mark(SURE.parking)(i, d); if (w < BAYS.island + 1.5 && free < 0 && deep < 0) { lawn[i] = 1; if (w < 1.5 && outBy(x, z) > 0) seeds.push([x, z, 1]); } }
  }
  console.log(`nameless paving: ${(lots * CELL * CELL / 1e4).toFixed(1)} ha of car parks, ${(lawns * CELL * CELL / 1e4).toFixed(1)} ha of lawn`);
}
const byte = (d) => clamp(128 + Math.round(d * 2) * 5, 0, 255); // half metres: between them the sampler draws a straight line anyway
for (let i = 0; i < W * H; i++) {
  const x = X0 + ((i % W) + 0.5) * CELL, z = Z0 + (Math.floor(i / W) + 0.5) * CELL; if (inBox(x, z, -2 * CELL)) { map[i * 4] = map[i * 4 + 2] = 255; continue; }
  // where the steps are not seen they are left out: the file is a third smaller
  map[i * 4] = byte(street[i] > 7 ? 12.5 : Math.max(street[i], -4)); map[i * 4 + 1] = Math.round(clamp((lawn[i] - 0.5) * 1.6 + 0.5, 0, 1) * 5) * 51; map[i * 4 + 2] = byte(other[i] > 3.4 ? 12.5 : Math.max(other[i], -3)); map[i * 4 + 3] = other[i] > 4 ? 0 : kind[i];
}
/** Every channel as the difference from the plane through its three neighbours. */
const planes = new Uint8Array(W * H * 4);
for (let c = 0; c < 4; c++) for (let i = 0, o = c * W * H; i < W * H; i++, o++) { const a = i % W ? map[(i - 1) * 4 + c] : 0, b = i >= W ? map[(i - W) * 4 + c] : 0, d = i % W && i >= W ? map[(i - W - 1) * 4 + c] : 0; planes[o] = map[i * 4 + c] - (c === 3 ? (i % W ? a : b) : a + b - d); }

// ---- 5. trees and lamps -------------------------------------------------------------------------------------------
const LATIN = [['', ''], ['honeylocust', 'Gleditsia'], ['pin oak', 'Quercus palustris'], ['oak', 'Quercus'], ['norway maple', 'Acer platanoides'], ['japanese maple', 'Acer palmatum'], ['hedge maple', 'Acer campestre'], ['maple', 'Acer'], ['elm', 'Ulmus'], ['zelkova', 'Zelkova'], ['linden', 'Tilia'], ['basswood', 'Tilia'], ['ash', 'Fraxinus'], ['pear', 'Pyrus'], ['ginkgo', 'Ginkgo'], ['sweetgum', 'Liquidambar'], ['hackberry', 'Celtis'], ['plane', 'Platanus'], ['apple', 'Malus'], ['cherry', 'Prunus'], ['plum', 'Prunus'], ['lilac', 'Syringa'], ['locust', 'Robinia'], ['coffeetree', 'Gymnocladus'], ['pagoda', 'Styphnolobium'], ['tupelo', 'Nyssa'], ['hawthorn', 'Crataegus'], ['serviceberry', 'Amelanchier'], ['birch', 'Betula'], ['pine', 'Pinus'], ['spruce', 'Picea'], ['willow', 'Salix'], ['redbud', 'Cercis'], ['tulip', 'Liriodendron']];
const trees = [], stood = new Near(8), inRoad = (x, z) => { const c = Math.floor((x - X0) / CELL), r = Math.floor((z - Z0) / CELL), i = r * W + c; return street[i] < 0.6 || (other[i] < 0.5 && [SURE.motorway, SURE.water, SURE.rail].includes(kind[i])); }, inHouse = (x, z) => taken.at(x, z).some((b) => inRing(b.r, x, z)) || known.at(x, z).some((r) => inRing(r, x, z)), // (known: the houses of the map's own that stand a little outside it, with their porches)
  atHouse = (x, z) => inHouse(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some((k) => { const c = Math.cos(k * Math.PI / 4), s = Math.sin(k * Math.PI / 4); return taken.at(x + c, z + s).some((b) => inRing(b.r, x + c, z + s)) || known.at(x + 4 * c, z + 4 * s).some((r) => inRing(r, x + 4 * c, z + 4 * s)); }); // no trunk in a wall or a porch
// (a ramp of the turnpike that is still up in the air at the edge of the map runs on straight until it is down: src/streets/viaduct.js)
const down = exits.filter((e) => e.l > 0 && /^(motorway|trunk)/.test(e.k)), onRamp = (x, z) => down.some((e) => { const dx = x - e.x, dz = z - e.z, s = dx * e.ux + dz * e.uz; return s > -5 && s < PIKE.beyond + 15 && Math.abs(dx * e.uz - dz * e.ux) < e.w / 2 + 2.5; });
const plant = (x, z, k, d) => { if (inRoad(x, z) || onRamp(x, z) || atHouse(x, z) || wetRiver(x, z) || inBox(x, z, 0.5)) return; if ([-1, 0, 1].some((i) => [-1, 0, 1].some((j) => stood.at(x + i * 8, z + j * 8).some((t) => hyp(t[0] - x, t[1] - z) < 5)))) return; const t = [x, z, k, d]; stood.add([x, z, x, z], t); trees.push(t); };
for (const [x, z, k, inch] of snap('trees')) {
  if (/pit|site|stump/.test(k)) continue; const far = outBy(x / 10, z / 10), u = hash(x, z, 9); if (u > (far < 260 ? 1 : far < 500 ? 0.62 : 0.34)) continue;
  plant(x / 10, z / 10, Math.max(0, LATIN.findIndex(([w]) => w && k.includes(w))), clamp(Math.round(inch * 2.54), 0, 130));
}
const listed = trees.length;
// woods, parks and gardens, which no list names: where the survey saw crowns
{ let i = 0; const q = cover.rows[0], wood = new Uint8Array(cover.w * cover.h); for (let k = 0; k < q.length; k += 2) { if (q[k] === 2) wood.fill(1, i, i + q[k + 1]); i += q[k + 1]; }
  for (let r = 2; r < cover.h - 2; r += 3) for (let c = 2; c < cover.w - 2; c += 3) { if (!wood[r * cover.w + c]) continue; const x = cover.x0 + (c + hash(c, r, 1) * 1.6 - 0.3) * cover.cell, z = cover.z0 + (r + hash(c, r, 2) * 1.6 - 0.3) * cover.cell, far = outBy(x, z); if (hash(c, r, 3) < (far < 200 ? 0.6 : far < 450 ? 0.3 : 0.15)) plant(x, z, 0, Math.round(26 + 40 * hash(c, r, 4) ** 1.5)); } }
// cars in the bays, where nobody comes near them: [x, z, way (0 or 1) + 2 * colour]
const cars = [];
{
  const bay = (x, z) => { const c = (x - X0) / CELL - 0.5, q = (z - Z0) / CELL - 0.5, i = Math.floor(q) * W + Math.floor(c), u = c % 1, v = q % 1; return kind[i] === SURE.parking && (other[i] * (1 - u) + other[i + 1] * u) * (1 - v) + (other[i + W] * (1 - u) + other[i + W + 1] * u) * v < -0.1; };
  const [ux, uz] = BAYS.u, [vx, vz] = BAYS.v, far = Math.ceil((hyp(B.maxX, B.maxZ) + 1400) / BAYS.wide);
  for (let k = -far; k < far; k++) for (let n = -Math.ceil((far * BAYS.wide) / BAYS.row); n * BAYS.row < far * BAYS.wide; n++) for (const side of [-1, 1]) {
    const u = (k + 0.5) * BAYS.wide, v = n * BAYS.row + side * (BAYS.island + BAYS.deep / 2), x = ux * u + vx * v, z = uz * u + vz * v, out = outBy(x, z); if (out < 45 || out > 300 || hash(x, z, 21) > 0.42) continue;
    if ([[-1.2, -2.3], [1.2, -2.3], [1.2, 2.3], [-1.2, 2.3], [0, 0]].every(([a, b]) => { const p = x + ux * a + vx * b, q = z + uz * a + vz * b; return bay(p, q) && !inHouse(p, q); })) cars.push(Math.round(x * 10), Math.round(z * 10), (hash(x, z, 22) < 0.5 ? 1 : 0) + 2 * Math.floor(hash(x, z, 23) * 8));
  }
  console.log(`${cars.length / 3} cars in them`);
}
// and on the lawns and islands that were made up above
{ const was = trees.length; for (const [x, z, island] of seeds) { const far = outBy(x, z), c = Math.round(x / CELL), q = Math.round(z / CELL); if (hash(c, q, 11) < (island ? 0.22 : 0.05) * (far < 200 ? 1 : far < 450 ? 0.4 : 0.12)) plant(x + hash(c, q, 12) - 0.5, z + hash(c, q, 13) - 0.5, 0, Math.round(16 + 30 * hash(c, q, 14))); } console.log(`${trees.length - was} trees on them`); }
trees.sort((a, b) => Math.floor(a[0] / 60) - Math.floor(b[0] / 60) || a[1] - b[1]);
const lamps = [], lit = new Near(20);
for (const o of outer) { if (!STREETS(o) || o.k === 'service') continue; let s = 14, k = 0;
  for (let i = 0; i + 1 < o.p.length; i++) { const [ax, az] = o.p[i], [bx, bz] = o.p[i + 1], L = hyp(bx - ax, bz - az); if (L < 0.01) continue; const ux = (bx - ax) / L, uz = (bz - az) / L;
    for (; s < L; s += 38, k++) { const e = (k % 2 ? 1 : -1) * (o.w / 2 + 0.7), x = ax + ux * s - uz * e, z = az + uz * s + ux * e, far = outBy(x, z); if (far < BAND || far > REACH - 20 || atHouse(x, z) || wetRiver(x, z)) continue; const c = Math.floor((x - X0) / CELL), r = Math.floor((z - Z0) / CELL); if (street[r * W + c] < -0.6 || lit.at(x, z).some((q) => hyp(q[0] - x, q[1] - z) < 16)) continue; const v = [x, z]; for (const dx of [-16, 0, 16]) for (const dz of [-16, 0, 16]) lit.add([x + dx, z + dz, x + dx, z + dz], v); lamps.push([x, z, /^(motorway|trunk|primary)/.test(o.k) ? 1 : 0]); }
    s -= L; } }

// ---- 6. the river's far banks, and the bridges over it ----------------------------------------------------------------
const banks = [], spans = [];
for (const r of big) { const p = thin(r[0], 1.2, true); if (area(p) < 0) p.reverse(); for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; if (outBy(...m) > 1 && outBy(...m) < 700 && outBy(...a) > 0 && outBy(...b) > 0) banks.push(...a, ...b); } }
for (const o of outer) { if (!STREETS(o) || o.k === 'service' || o.l < 1) continue; let run = null; const p = o.p; for (let i = 0; i + 1 < p.length; i++) { const L = hyp(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]); for (let s = 0; s <= L; s += 2) { const q = [p[i][0] + (p[i + 1][0] - p[i][0]) * s / L, p[i][1] + (p[i + 1][1] - p[i][1]) * s / L]; if (wetRiver(...q) && outBy(...q) > BAND - 8) { run ??= [q, q]; run[1] = q; } } } if (run && hyp(run[1][0] - run[0][0], run[1][1] - run[0][1]) > 12 && outBy(...run[0]) < 900) spans.push(...run[0], ...run[1], o.w, outBy(...run[0]) < BAND || outBy(...run[1]) < BAND ? 24.4 : o.w + 4.4); }

// ---- 7. lane lines of the main streets near by --------------------------------------------------------------------------
const marks = [], corners = new Map(), nodeKey = (p) => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`;
for (const o of outer) if (STREETS(o) && o.k !== 'service') o.p.forEach((p, i) => { const k = nodeKey(p); if (!corners.has(k)) corners.set(k, { p, n: 0, w: 0 }); const c = corners.get(k); c.n += i && i < o.p.length - 1 ? 2 : 1; c.w = Math.max(c.w, o.w); });
const crossings = [...corners.values()].filter((c) => c.n > 2), cross = new Near(); for (const c of crossings) { const m = c.w / 2 + 3; cross.add([c.p[0] - m, c.p[1] - m, c.p[0] + m, c.p[1] + m], c); }
const besides = (p, d) => p.map((q, i) => { const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = hyp(b[0] - a[0], b[1] - a[1]) || 1; return [q[0] - ((b[1] - a[1]) / L) * d, q[1] + ((b[0] - a[0]) / L) * d]; });
for (const o of outer) {
  if (!/^(motorway|trunk|primary|secondary|tertiary)$/.test(o.k)) continue;
  for (const [lo, hi] of [[0, BAND], [BAND, 420]]) for (const piece of between(o.p, lo, hi)) {
    // in steps of 3 m at the most, without the stretches across a junction
    const fine = []; for (let i = 0; i + 1 < piece.length; i++) { const [a, b] = [piece[i], piece[i + 1]], n = Math.max(1, Math.ceil(hyp(b[0] - a[0], b[1] - a[1]) / 3)); for (let k = 0; k < n; k++) fine.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]); } fine.push(piece.at(-1));
    let run = []; const runs = []; for (const q of fine) { if (cross.at(...q).some((c) => hyp(c.p[0] - q[0], c.p[1] - q[1]) < c.w / 2 + 3)) { if (run.length > 1) runs.push(run); run = []; } else run.push(q); } if (run.length > 1) runs.push(run);
    for (const r of runs) {
      const q = thin(r, 0.12); if (q.length < 2 || hyp(q.at(-1)[0] - q[0][0], q.at(-1)[1] - q[0][1]) < 6) continue;
      const line = (kind, d) => { const v = d ? besides(q, d) : q; marks.push(kind, v.length, ...v.flatMap(([x, z]) => [Math.round(x * 10), Math.round(z * 10)])); }, two = !o.one && o.k !== 'motorway', n = o.lanes || Math.max(1, Math.round((o.w - 2) / 3.3));
      if (two) { if (o.w >= 7.5) line(0, 0); if (n >= 4) for (const e of [-1, 1]) line(1, e * 3.3); }
      else { for (let k = 1; k < n; k++) line(1, (k - n / 2) * 3.3); if (o.k === 'motorway') for (const e of [-1, 1]) line(2, e * (o.w / 2 - 0.6)); }
    }
  }
}

// ---- the file --------------------------------------------------------------------------------------------------------
const dm = (v) => Math.round(v * 10), n = list.length, P = list.flatMap((b) => b.r.flatMap(([x, z]) => [dm(x), dm(z)]));
const pack = encodePack({ attribution: '© OpenStreetMap contributors (ODbL 1.0); City of Boston and City of Cambridge open data; MassGIS (Bureau of Geographic Information), Commonwealth of Massachusetts', band: BAND, map: { x0: X0, z0: Z0, cell: CELL, w: W, h: H }, bounds: B, latin: LATIN.map((l) => l[1]) }, [
  { name: 'corners', array: Int32Array.from(P), k: 2 }, { name: 'counts', array: Uint8Array.from(list, (b) => Math.min(255, b.r.length)) }, { name: 'feet', array: Uint8Array.from(list.flatMap((b) => b.foot)) },
  { name: 'high', array: Uint16Array.from(list, (b) => dm(b.h)) }, { name: 'eaves', array: Uint16Array.from(list, (b) => dm(b.eave)) }, { name: 'style', array: Uint8Array.from(list, (b) => b.style) }, { name: 'roof', array: Uint8Array.from(list, (b) => b.roof) },
  { name: 'seed', array: Uint8Array.from(list, (b) => Math.floor(hash(...b.seed, 11) * 256)) }, { name: 'tall', array: Uint8Array.from(list, (b) => (b.tall ? 1 : 0)) },
  { name: 'map', array: planes, how: 'raw' },
  { name: 'trees', array: Int32Array.from(trees.flatMap(([x, z]) => [dm(x), dm(z)])), k: 2 }, { name: 'treeKind', array: Uint8Array.from(trees, (t) => t[2]) }, { name: 'treeSize', array: Uint8Array.from(trees, (t) => t[3]) },
  { name: 'lamps', array: Int32Array.from(lamps.flatMap(([x, z]) => [dm(x), dm(z)])), k: 2 }, { name: 'lampKind', array: Uint8Array.from(lamps, (l) => l[2]) },
  { name: 'banks', array: Int32Array.from(banks, dm), k: 4 }, { name: 'spans', array: Int32Array.from(spans, dm), k: 6 }, { name: 'lines', array: Int32Array.from(marks) }, { name: 'cars', array: Int32Array.from(cars), k: 3 },
]);
if (list.some((b) => b.r.length > 255)) throw new Error('an outline with more than 255 corners');
const file = gzipSync(pack, { level: 9 }); writeFileSync(at('public/data/beyond.bin'), file);
const kB = (v) => `${(v / 1024).toFixed(0)} kB`, many = (f) => { const m = {}; for (const b of list) { const k = f(b); m[k] = (m[k] ?? 0) + 1; } return JSON.stringify(m); };
console.log(`ways: ${exits.length} streets leave the map, ${joined} go on (${left.length} do not: ${left.slice(0, 40).map((x) => `${x.k} ${Math.round(x.x)},${Math.round(x.z)}`).join('; ')}); ${bandRoads.length} pieces in the first ${BAND} m`);
console.log(`river: ${riverParts.length} parts, ${riverParts.reduce((s, r) => s + r.length, 0)} corners, ${banks.length / 4} banks, ${spans.length / 6} bridges`);
console.log(`buildings: ${nearCount} within ${REACH} m (${gaps} from OpenStreetMap), ${list.length - nearCount} tall ones to ${FAR} m; ${P.length / 2} corners, ${walls} walls, ${party} against a neighbour`);
console.log(`  styles ${many((b) => Object.keys(S)[b.style])}\n  roofs ${many((b) => Object.keys(R)[b.roof])}`);
console.log(`trees: ${trees.length} (${listed} from lists), lamps ${lamps.length}; map ${W} x ${H}`);
console.log(`beyond.json ${kB(gzipSync(readFileSync(at('public/data/beyond.json'))).length)} gzipped, beyond.bin ${kB(file.length)}`);
if (process.argv.includes('-v')) for (const [name, a] of Object.entries({ corners: Int32Array.from(P), map: planes })) console.log(name, kB(gzipSync(a, { level: 9 }).length));
if (process.argv.includes('-v')) for (let c = 0; c < 4; c++) console.log('map channel', c, kB(gzipSync(planes.subarray(c * W * H, (c + 1) * W * H), { level: 9 }).length));
void SIDE;
