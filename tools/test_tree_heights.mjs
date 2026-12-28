#!/usr/bin/env node
// Does everything that is planted or put up stand on the ground one sees there, over the whole map and round it?
//   node tools/test_tree_heights.mjs [--all]     half a minute; --all: every place, not the first few
//
// Trees, shrubs, hedges, street furniture, lamps, signal poles, planters, benches, the close tier's things and the trees and
// lamps of the town outside the map are held against what is DRAWN above and below them (tools/heights.mjs), never against
// the rule that gave them their height. Wrong is: no ground at the foot (it floats, or it is sunk), something level between
// foot and top (a deck, an awning, a stoop, a roof, a bed's soil), water, a wall through the trunk, a crown through a deck.
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { parseClose } from '../src/buildings-close.js';
import { ChunkedBatch } from '../src/chunks.js';
import { landY } from '../src/land.js';
import { BEDS as CDS_BEDS, RIM as CDS_BED_RIM, SOIL as CDS_BED_SOIL } from '../src/cds-grounds.js';
import { soilY } from '../src/raised-beds.js';
import { intoDeck } from '../src/stand-height.js';
import { inRing } from '../src/street-records.js';
import { TREES_LANDSCAPE } from '../src/trees-landscape.js';
import { treeAt } from '../src/trees/place.js';
import { drawnAt, readBeyond } from './heights.mjs';
import { loadWorld } from './robot/world.mjs';

const t0 = performance.now(), ALL = process.argv.includes('--all'), TOL = 0.2; // m: a kerb, the fall of a ramp under a foot
let bad = 0;
const check = (list, what, of) => { const ok = !list.length; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${of === undefined ? '' : `  (${of} looked at)`}`); if (!ok) { bad++; console.log(`         ${list.length}: ${list.slice(0, ALL ? 1e9 : 8).join('\n         ')}`); } };
const say = (p, more = '') => `${p.what} at ${p.x.toFixed(1)},${p.z.toFixed(1)}, foot ${p.y.toFixed(2)}${more}`;

/** Known and right: [what, x, z, radius, why]. */
const KNOWN = [
  ['bollard', 82, -26, 33, 'the granite bollards before the School of Theology are in its model too, at the same places'],
];
const known = (p) => KNOWN.some(([what, x, z, r]) => p.what === what && Math.hypot(p.x - x, p.z - z) < r);

Object.assign(TREES_LANDSCAPE, { land: 1e6, capTris: 4e6 }); // the near layer all at once
const w = await loadWorld({}), D = w.decks, pts = [];
/** size: how far up it reaches, as far as it matters what is over it. */
const add = (what, x, z, y, size, more = null) => { const p = { what, x, z, y, size, hits: [], ...more }; pts.push(p); return p; };
const trees = w.trees.trees.map((t) => add(t.kind === 'shrub' ? 'shrub' : `tree (${t.where})`, t.x, t.z, t.y, t.h * 0.9, { t }));
for (const i of w.items) add(i.t, i.x, i.z, i.y ?? 0, i.t === 'bladeLamp' ? 0 : /sign|blade/.test(i.t) ? 2.4 : 0.8);
for (let i = 0; i < w.lampFoot.length; i++) add('lamp', w.lamps[i * 4], w.lamps[i * 4 + 1], w.lampFoot[i], w.lamps[i * 4 + 2]);
for (const p of w.hardware.poles) add('signal pole', p.x, p.z, p.y ?? 0, 6); for (const p of w.hardware.posts) add('signal post', p.x, p.z, p.y ?? 0, p.height);
for (const k of ['planters', 'benches', 'racks', 'docks']) for (const p of w.places[k] ?? []) add(k, p.x, p.z, p.y ?? 0, 0.6);
// hedges, shrubs, kerbs and fences of the near layer: the lowest corner in every half metre
{
  w.landscape.update(0, { camera: w.camera }); const g = w.landscape.mesh.geometry, P = g.attributes.position.array, low = new Map();
  for (let i = 0; i < g.drawRange.count; i++) { const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = `${Math.floor(x * 2)},${Math.floor(z * 2)}`, o = low.get(k); if (!o || y < o.y) low.set(k, { x, y, z }); }
  for (const o of low.values()) if (o.y - landY(o.x, o.z) < 0.2) add('hedge, shrub or fence', o.x, o.z, o.y, 0); // (higher: a rail between two posts)
}
// the close tier (npm run streets): the lowest piece at every place
let close = 0;
if (fs.existsSync(new URL('../public/models/streets-close.bin', import.meta.url))) {
  let b = fs.readFileSync(new URL('../public/models/streets-close.bin', import.meta.url)); if (b[0] === 0x1f) b = zlib.gunzipSync(b);
  const q = parseClose(new Uint8Array(b.buffer, b.byteOffset, b.byteLength)), u = q.unit, low = new Map();
  for (let c = 0; c < q.cells; c++) for (let r = q.cellRun[c]; r < q.cellRun[c + 1]; r++) { const x = q.cellX[c] * q.cell + q.runX[r] * u, y = q.runY[r] * u, z = q.cellZ[c] * q.cell + q.runZ[r] * u, k = `${x.toFixed(2)},${z.toFixed(2)}`, o = low.get(k); if (!o || y < o.y) low.set(k, { x, y, z, m: q.materials[q.runMat[r]].name }); }
  for (const o of low.values()) { close++; add(`close: ${o.m}`, o.x, o.z, o.y, 0, { close: true }); }
}
const B = readBeyond(), A = B.arrays, kinds = B.meta.latin.map((latin) => ({ latin }));
for (let i = 0; i < A.treeKind.length; i++) { const t = treeAt(A.trees[i * 2] / 10, A.trees[i * 2 + 1] / 10, 'side', { kind: A.treeKind[i] || -1, dbh: A.treeSize[i], room: 99 }, kinds); t.y = 0; add('tree outside', t.x, t.z, 0, t.h * 0.9, { t, out: true }); }
for (let i = 0; i < A.lampKind.length; i++) add('lamp outside', A.lamps[i * 2] / 10, A.lamps[i * 2 + 1] / 10, 0, 7, { out: true });

const draw = drawnAt(pts, w), town = ChunkedBatch.thaw(B.town, new THREE.MeshBasicMaterial());
// (their roofs are drawn over the rectangle a house fills, so out there the true outlines say who stands in a house)
const inHouse = (() => { const cells = new Map(); let o = 0; for (const n of A.counts) { const r = Array.from(A.corners.subarray(o * 2, (o + n) * 2), (v) => v / 10), X = r.filter((_, i) => !(i & 1)), Z = r.filter((_, i) => i & 1); o += n; for (let i = Math.floor(Math.min(...X) / 40); i <= Math.floor(Math.max(...X) / 40); i++) for (let j = Math.floor(Math.min(...Z) / 40); j <= Math.floor(Math.max(...Z) / 40); j++) { const k = i * 100003 + j; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(r); } } return (x, z) => (cells.get(Math.floor(x / 40) * 100003 + Math.floor(z / 40)) ?? []).some((r) => inRing(r, x, z)); })();
for (let i = 0; i < town.chunks.count; i++) if (/^beyond-near$/.test(town.chunks.kind[i])) { // (true outlines; from farther away they are simpler)
  const r = town.getGeometryRangeAt(i); draw.mesh('beyond', town.geometry.attributes.position.array, town.geometry.index.array, r.start, r.count); }
// the soil of the low beds at the computing building, inside their rims: drawn by tools/streets/parts/cds_grounds.mjs, not by a model
for (const r of CDS_BEDS) for (const p of pts) {
  let c = true; for (let i = 0; i < 8 && c; i += 2) { const j = (i + 2) % 8, ex = r[j] - r[i], ez = r[j + 1] - r[i + 1]; c = (ex * (p.z - r[i + 1]) - ez * (p.x - r[i])) / Math.hypot(ex, ez) > CDS_BED_RIM; }
  if (c) p.hits.push({ y: CDS_BED_SOIL, of: 'soil' });
}
draw.sort();
for (const p of pts) if (p.out && !inHouse(p.x, p.z)) p.hits = p.hits.filter((h) => h.of !== 'beyond' || h.y < 0.2);
const b = w.ground.bounds, outside = (p) => p.out || p.x < b.minX || p.x > b.maxX || p.z < b.minZ || p.z > b.maxZ;
for (const p of pts) if (outside(p) && !p.hits.some((h) => h.y > -0.2 && h.y < 0.2)) p.hits.unshift({ y: 0, of: 'ground' }); // (out there the ground is one plane, src/beyond.js)

const near = (p) => p.hits.reduce((a, h) => (!a || Math.abs(h.y - p.y) < Math.abs(a.y - p.y) ? h : a), null), shown = (p) => p.hits.filter((h) => h.y < p.y + p.size).map((h) => `${h.of} ${h.y.toFixed(2)}`).join(', ') || 'nothing';
const own = pts.filter((p) => !p.close && !known(p));
// (a round shrub on the slope to the parkway stands in it on its upper side)
const deep = (p) => p.what === 'hedge, shrub or fence' && landY(p.x, p.z) < -0.02 && p.hits.some((h) => h.y > p.y && h.y < p.y + 0.75);
check(own.filter((p) => !(Math.abs((near(p)?.y ?? 99) - p.y) <= TOL) && !deep(p)).map((p) => say(p, `; there is: ${shown(p)}`)), 'everything has ground at its foot', own.length);
check(own.filter((p) => near(p)?.of === 'water').map((p) => say(p)), 'nothing stands on the water');
// (a flyover's lamps and signs stand in its barrier; between the trees of a bed grow the low shrubs of its model)
const least = (p) => ((p.what === 'lamp' || p.what === 'signpost') && near(p)?.of === 'deck' ? 0.9 : soilY(p.x, p.z) ? 0.5 : TOL);
check(own.filter((p) => p.hits.some((h) => h.y > p.y + least(p) && h.y < p.y + p.size)).map((p) => say(p, `; there is: ${shown(p)}`)), 'nothing goes up through a deck, a roof, an awning, a stoop or the soil of a bed');
check(trees.filter((p) => p.t.kind !== 'shrub').map((p) => [p, intoDeck(p.t, D)]).filter(([, d]) => d && d.over > 0.5).map(([p, d]) => say(p, `: ${d.over.toFixed(1)} m into ${d.leg.id}`)), 'no crown grows through a bridge or a flyover', trees.length);
check(trees.filter((p) => p.t.kind !== 'shrub' && (D.over(p.x, p.z) < p.t.h || D.cut.open(p.x, p.z, 0.3) || D.banked(p.x, p.z, 0.2))).map((p) => say(p)), 'no tree under a deck, in the cutting or on the bank of a raised road');
{
  const d = (s, p) => { const ex = s.bx - s.ax, ez = s.bz - s.az, t = Math.max(0, Math.min(1, ((p.x - s.ax) * ex + (p.z - s.az) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(s.ax + ex * t - p.x, s.az + ez * t - p.z); };
  const walls = w.thin.filter((s) => s.top > 0.3 && s.name !== 'bank'), stuck = [];
  for (const p of pts) if (!p.close && !outside(p) && p.what !== 'hedge, shrub or fence' && p.what !== 'bladeLamp' && !(p.what === 'lamp' && near(p)?.of === 'deck')) { const r = p.t ? Math.max(0.1, p.t.dbh / 2) : 0.08; for (const s of walls) if (Math.max(s.ax, s.bx) > p.x - 1 && Math.min(s.ax, s.bx) < p.x + 1 && Math.max(s.az, s.bz) > p.z - 1 && Math.min(s.az, s.bz) < p.z + 1 && s.base < p.y + 1 && s.top > p.y && d(s, p) < r) { stuck.push(say(p, `: ${s.name ?? 'a wall'}`)); break; } }
  check(stuck, 'no trunk or post in a parapet, a railing or a retaining wall', walls.length);
}
if (close) { // what a part lays or plants on the ground all but everywhere (grass, leaves, covers, feet), it lays there everywhere (what the edge of a
  // cell, 25 m, cuts in two begins anywhere, and what hangs on
  // posts, walls and fences: not looked at)
  const cut = (v) => Math.abs(v / 25 - Math.round(v / 25)) * 25 < 1.5, by = new Map(), off = (p) => p.y - (near(p)?.y ?? 99); for (const p of pts) if (p.close && !/railings|low_walls|grey_paint|paper|bike_docks/.test(p.what) && !outside(p) && !cut(p.x) && !cut(p.z)) { const l = by.get(p.what); if (l) l.push(p); else by.set(p.what, [p]); }
  const wrong = []; for (const l of by.values()) { const out = l.filter((p) => Math.abs(off(p)) > 1.6); if (out.length < l.length * 0.05) wrong.push(...out); else wrong.push(...out.filter((p) => p.hits.length && p.y < p.hits[0].y - 0.35)); }
  check(wrong.map((p) => say(p, `; there is: ${p.hits.map((h) => `${h.of} ${h.y}`).join(', ')}`)), 'what the close tier lays on the ground lies on it', close);
}
else console.log('  --   the close tier is not baked (npm run streets): not looked at');
if (process.env.DUMP) fs.writeFileSync(process.env.DUMP, JSON.stringify(pts.map(({ what, x, z, y, size, hits, close: c }) => ({ what, x, z, y, h: size, c, hits: hits.map((h) => [h.y, h.of]) }))));
console.log(`tree heights: ${bad ? `${bad} FAILED` : 'all passed'}, ${((performance.now() - t0) / 1000).toFixed(0)} s`); process.exit(bad ? 1 : 0);
