#!/usr/bin/env node
// Checks public/data/street-records.json and what the placing code makes of it.
//   node tools/test_street_records.mjs            the checks
//   node tools/test_street_records.mjs --compare docs/streets/reports   also writes records-compare.md and
//                                                  records-map.svg: how far off the rules alone would be
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { toWorld } from '../src/frame.js';
import { buildCollision, decodeGlbSegments, BAKED_SEGMENTS_PATH } from '../src/collision.js';
import { buildRoadnet } from '../src/roadnet.js';
import { createSignals } from '../src/signals.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { buildPlaces } from '../src/people-places.js';
import { placeLamps } from '../src/citylights-place.js';
import { driveEnds } from '../src/drive-shape.js';
import { placeStreetFurniture, streetFurnitureAvoidList, streetFurnitureWalls } from '../src/street-furniture-place.js';
import { applyStreetRecords } from '../src/street-records.js';
import { knownKind } from '../src/trees/place.js';
import { createSurface } from '../src/surface.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'));
let failures = 0;
function check(ok, label, detail = '') { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail !== '' ? `  (${detail})` : ''}`); if (!ok) failures++; }

const RAW = 'public/data/street-records.json', J = readJson(RAW), plain = readJson('public/data/ground.json');
const ground = applyStreetRecords(plain, J), R = ground.records, B = plain.bounds;
const net = buildRoadnet(readJson('public/data/roadnet.json')), fp = readJson('public/data/building-footprints.json');
const newCollision = () => {
  const c = buildCollision({ models: readJson('public/data/building-models.json'), footprints: fp, river: readJson('public/data/river.json'), glbSegments: decodeGlbSegments(fs.readFileSync(path.join(ROOT, 'public', BAKED_SEGMENTS_PATH))).segments });
  c.setBounds(B); c.addWalls(layout.walls, 'transit'); return c;
};
const layout = buildTransitLayout(plain), collision = newCollision(), signals = createSignals({ roadnet: net, clock: { seconds: 0 } });
const surface = createSurface({ ground: plain, layout, net, collision });
const places = buildPlaces({ net, collision, layout, ground, surface });
// the lamp tunables live beside three.js code: read the literal
const LAMPS = (0, eval)(`(${fs.readFileSync(path.join(ROOT, 'src/citylights.js'), 'utf8').match(/export const LAMPS = (\{[\s\S]*?\n\});/)[1]})`);
const LAMPS_T = { ...LAMPS, sunk: (x, z) => surface.surfaceY(x, z) < -0.005 || surface.kerbDist(x, z) < 0.25 };
const lampsFor = (g) => placeLamps(g, fp, LAMPS_T, net).lamps;
const poles = [...signals.heads.map((h) => ({ x: h.poleX, z: h.poleZ })), ...signals.pedHeads, ...signals.bikeHeads];
const furnitureFor = (g, lamps) => {
  const flat = new Float32Array(lamps.flatMap((l) => [l.x, l.z, 8, l.kind === 1 ? 1 : 0]));
  return placeStreetFurniture({ ground: g, net, collision, surface, lamps: flat, poles, avoid: streetFurnitureAvoidList(places) });
};
const edge = (x, z, ok) => { let b = 99; for (const r of plain.roads) { if (!ok(r)) continue; const p = r.pts; for (let i = 0; i + 3 < p.length; i += 2) { if (Math.min(p[i], p[i + 2]) > x + 20 || Math.max(p[i], p[i + 2]) < x - 20 || Math.min(p[i + 1], p[i + 3]) > z + 20 || Math.max(p[i + 1], p[i + 3]) < z - 20) continue; const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(p[i] + dx * t - x, p[i + 1] + dz * t - z) - r.w / 2); } } return b; };
const street = (r) => r.k !== 'service';

console.log('1. the file');
const size = fs.statSync(path.join(ROOT, RAW)).size;
check(size < 400000, 'under 400 kB', `${(size / 1000).toFixed(0)} kB`);
check(J.sources.length > 0 && J.sources.every((s) => /PDDL|ODbL/.test(s.licence) && s.page.startsWith('https://')), 'every source names a page and an open licence', J.sources.length);
check(/OpenStreetMap contributors/.test(J.attribution) && /City of Boston/.test(J.attribution), 'the credit names its sources');
check(R.signs.every((s) => s.plates.every((p) => J.signs.kinds.includes(p.kind))) && !/"notes|"text|inspector/i.test(JSON.stringify(J.signs).slice(0, 2000)), 'signs hold kind, place and size only');
const known = R.trees.filter((t) => t.kind >= 0), shaped = known.filter((t) => knownKind(R.treeKinds[t.kind].latin));
check(shaped.length / known.length > 0.95, 'most recorded kinds have a shape', `${shaped.length} of ${known.length}; without: ${[...new Set(known.filter((t) => !knownKind(R.treeKinds[t.kind].latin)).map((t) => R.treeKinds[t.kind].latin))].join(', ')}`);

console.log('2. places against the map (run `npm run records` if the map changed)');
for (const [name, list, clear] of [['trees', R.trees, 0.35], ['lamps', R.lamps, 0.15], ['hydrants', R.hydrants, 0.2], ['sign posts', R.signs, 0.1], ['benches', R.benches, 0.2]]) {
  const road = list.filter((p) => edge(p.x, p.z, street) < clear).length;
  const wall = list.filter((p) => { const s = collision.solidAt(p.x, p.z, 0.2, 2); return s && s.kind !== 'river' && s.kind !== 'transit'; }).length;
  check(road === 0 && wall === 0, `no ${name} in a carriageway or a building`, `${list.length}: ${road}, ${wall}`);
}
{ const sp = collision.spawn, d = Math.min(...R.trees.map((t) => Math.hypot(t.x - sp.x, t.z - sp.z))); check(d > 1.5, 'no tree on the spawn', d.toFixed(1)); }

console.log('3. what the game places');
const lamps = lampsFor(ground), items = furnitureFor(ground, lamps), again = furnitureFor(ground, lampsFor(ground));
{ // rows of bollards close drives that end at nothing: not an aisle of a car park, not a garage (its open bay is no solid, so the mapped outline counts)
  const inside = (rings, x, z) => { let k = false; for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) k = !k; return k; };
  const posts = items.filter((i) => i.t === 'bollard'), ends = driveEnds(surface.roads, surface.ways ?? surface.roads, (x, z) => surface.isRoad(x, z)), rows = ends.filter((e) => posts.filter((b) => Math.hypot(b.x - e.x, b.z - e.z) < e.half + 0.6).length > 1);
  const lot = rows.filter((e) => [-1, 1].some((d) => (ground.areas.parking ?? []).some((q) => inside(q, e.x + e.ux * d, e.z + e.uz * d)))), bay = rows.filter((e) => [0.5, 2, 4].some((d) => collision.outlined(e.x + e.ux * d, e.z + e.uz * d)));
  check(rows.length > 20 && !lot.length && !bay.length, 'no bollards across an aisle of a car park or before a garage', `${rows.length} rows: ${lot.length}, ${bay.length} ${[...lot, ...bay].slice(0, 3).map((e) => `${e.x.toFixed(0)},${e.z.toFixed(0)}`).join(' ')}`);
}
check(JSON.stringify(items) === JSON.stringify(again), 'the same every time', `${items.length} items, ${lamps.length} lamps`);
const aside = R.lamps.map((l, i) => Math.hypot(lamps[i].x - l.x, lamps[i].z - l.z)), steps = (l) => l.look === 'acorn' || l.look === 'path'; // (a lantern steps off the asphalt cars use)
check(aside.every((d, i) => d === 0 || (steps(R.lamps[i]) && d <= LAMPS_T.street.asideReach + 0.01)), 'every recorded lamp stands where the record has it, a lantern on asphalt at its edge', `${R.lamps.length}, ${aside.filter((d) => d > 0).length} beside a lot`);
{ // only where the city's list has a hole; the arm's length and the kerb are why it is a little less than LAMPS.street.hole
  const own = lamps.slice(R.lamps.length).filter((l) => l.kind === 0 && l.cls !== 'service' && R.covered('lamps', l.x, l.z)), near = own.filter((l) => R.lamps.some((o) => !/^(path|acorn|cluster)$/.test(o.look) && Math.hypot(o.x - l.x, o.z - l.z) < 14));
  check(own.length < 100 && !near.length, 'street lamps by rule inside Boston only where the list has none for long', `${own.length}; ${near.length} by a recorded one`);
}
const hyd = items.filter((i) => i.t === 'hydrant'), ruled = hyd.filter((h) => R.covered('hydrants', h.x, h.z) && !R.hydrants.some((r) => Math.hypot(r.x - h.x, r.z - h.z) < 8.1)); // (8: out of a planted bed, src/furniture/hydrants.js)
check(ruled.length === 0, 'no hydrant by rule where the lists are complete', hyd.length);
for (const [t, c] of Object.entries(items.records)) check(c.dropped <= 0.03 * c.records + 1, `${t}: recorded ones are placed`, `${c.placed} of ${c.records}, ${c.nudged} nudged, ${c.dropped} dropped`);
{
  // the solid ones must not close a walking line
  const c2 = newCollision(); c2.addWalls(streetFurnitureWalls(items), 'street-furniture');
  const W = net.walk; let shut = 0, where = '';
  for (const e of W.edges) { const a = W.nodes[e.a], b = W.nodes[e.b], L = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.ceil(L / 0.5)); for (let k = 0; k <= n; k++) { const x = a.x + ((b.x - a.x) * k) / n, z = a.z + ((b.z - a.z) * k) / n; if (collision.isFree(x, z, 0.2) && !c2.isFree(x, z, 0.2)) { shut++; where ||= `${x.toFixed(0)}, ${z.toFixed(0)}`; break; } } }
  check(shut === 0, 'no walking line runs into the furniture', shut ? `${shut}, first at ${where}` : W.edges.length);
}

console.log('4. everything placed, by record or by rule');
{
  // the audit's rule: nothing in a road, a cycle track, a crossing, a wall, another trunk or post
  const seg = (list) => (x, z) => { let b = 99; for (const [p, w] of list) for (let i = 0; i + 3 < p.length; i += 2) { const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1], t = Math.max(0, Math.min(1, ((x - p[i]) * dx + (z - p[i + 1]) * dz) / (dx * dx + dz * dz || 1))); b = Math.min(b, Math.hypot(p[i] + dx * t - x, p[i + 1] + dz * t - z) - w); } return b; };
  const track = seg(net.bikeways.filter((b) => b.kind !== 'connector').map((b) => [b.pts, 0.75])), cross = seg(net.crossings.filter((c) => !c.rail).map((c) => [[...c.a, ...c.b], (c.width ?? 3) / 2]));
  const own = items.filter((i) => i.t !== 'bladeLamp' && !(i.t === 'signpost' && i.v === 1));
  const sets = { tree: R.trees, lamp: lamps, furniture: own };
  for (const [name, list] of Object.entries(sets)) {
    const bad = { road: [], ramp: [], track: [], crossing: [], wall: [] }, bridge = (p) => (p.layer ?? 0) > 0;
    for (const p of list) {
      if (!bridge(p) && edge(p.x, p.z, street) < 0.05) bad.road.push(p);
      if (surface.surfaceY(p.x, p.z) < -0.005) bad.ramp.push(p);
      if (track(p.x, p.z) < 0) bad.track.push(p);
      if (cross(p.x, p.z) < 0) bad.crossing.push(p);
      const s = collision.solidAt(p.x, p.z, 0.2, 2); if (s && s.kind !== 'river' && s.kind !== 'transit') bad.wall.push(p);
    }
    const n = Object.values(bad).reduce((a, l) => a + l.length, 0), first = Object.entries(bad).find((e) => e[1].length);
    check(n === 0, `${name}: none in a road, on a ramp, in a cycle track, crossing or wall`, n ? `${Object.entries(bad).map(([k, l]) => `${k} ${l.length}`).join(', ')}; first ${first[1][0].t ?? ''} ${first[1][0].x.toFixed(1)}, ${first[1][0].z.toFixed(1)}` : list.length);
  }
  const touch = (a, b, r) => a.filter((p) => b.some((q) => q !== p && Math.abs(p.x - q.x) < r && Math.hypot(p.x - q.x, p.z - q.z) < r));
  for (const [label, a, b, r] of [['lamps in a trunk', lamps, R.trees, 0.8], ['furniture in a trunk', own, R.trees, 0.3], ['signal poles in a trunk', poles, R.trees, 0.6], ['lamps in a signal pole', lamps, poles, 0.4], ['furniture in a lamp post', own.filter((i) => !(i.t === 'streetbox' && i.v === 0) && !(i.t === 'bollard' && i.v === 4)), lamps, 0.25] /* (the lamp's own supply box and its concrete base stand round its post) */, ['two lamps in one place', lamps, lamps, 1.5], ['furniture in furniture', own, own, 0.15], ['hydrants right by a lamp', hyd, lamps, 0.5]]) {
    const n = touch(a, b, r); check(n.length === 0, `no ${label}`, n.length ? `${n.length}, first ${n[0].t ?? ''} ${n[0].x.toFixed(1)}, ${n[0].z.toFixed(1)}` : a.length);
  }
}

// ---- comparison: the rules alone against the records --------------------------------------------------
const at = process.argv.indexOf('--compare');
if (at > 0) {
  const dir = path.resolve(ROOT, process.argv[at + 1] ?? 'docs/streets/reports');
  const lamps0 = lampsFor(plain), items0 = furnitureFor(plain, lamps0), trees0 = [];
  for (let i = 0; i < plain.trees.length; i += 2) trees0.push({ x: plain.trees[i], z: plain.trees[i + 1] });
  const ways = JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(ROOT, 'tools/osm-snapshot/736e6c676573b84d.json.gz')))).filter((w) => w.tags?.name && w.geometry).map((w) => ({ n: w.tags.name, p: w.geometry.map((q) => toWorld(q.lon, q.lat)) }));
  const nameAt = (x, z) => { let b = 18, n = null; for (const w of ways) for (let i = 0; i + 1 < w.p.length; i++) { const [ax, az] = w.p[i], dx = w.p[i + 1][0] - ax, dz = w.p[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(ax + dx * t - x, az + dz * t - z); if (d < b) { b = d; n = w.n; } } return n; };
  const near = (p, l) => l.reduce((m, q) => Math.min(m, Math.hypot(p.x - q.x, p.z - q.z)), 999);
  const med = (l) => (l.length ? l.sort((a, b) => a - b)[l.length >> 1].toFixed(1) : '');
  const sets = { lamps: [R.lamps, lamps0], hydrants: [R.hydrants, items0.filter((i) => i.t === 'hydrant')], trees: [R.trees, trees0] };
  const rows = new Map(), row = (n) => { if (!rows.has(n)) rows.set(n, Object.fromEntries(Object.keys(sets).map((k) => [k, { real: 0, old: 0, d: [] }]))); return rows.get(n); };
  const total = row('**All of the map**');
  for (const [k, [real, old]] of Object.entries(sets)) {
    for (const p of real) { const d = near(p, old); total[k].real++; total[k].d.push(d); const n = nameAt(p.x, p.z); if (n) { row(n)[k].real++; row(n)[k].d.push(d); } }
    for (const p of old) { total[k].old++; const n = nameAt(p.x, p.z); if (n) row(n)[k].old++; }
  }
  const list = [...rows].sort((a, b) => b[1].lamps.real + b[1].trees.real - a[1].lamps.real - a[1].trees.real).slice(0, 31);
  const cell = (c) => `${c.real} | ${c.old} | ${med(c.d)}`;
  fs.writeFileSync(path.join(dir, 'records-compare.md'), `# Rules against records, by street\n\nWritten by \`node tools/test_street_records.mjs --compare docs/streets/reports\`. "real" = records after cleaning, "rule" = what the\ngame drew without them, "off" = median distance in metres from a real one to the nearest one the rule had. A thing\ncounts for the nearest named street within 18 m; the 30 streets with most records.\n\n| Street | lamps real | rule | off | hydrants real | rule | off | trees real | before | off |\n|---|---|---|---|---|---|---|---|---|---|\n${list.map(([n, r]) => `| ${n} | ${cell(r.lamps)} | ${cell(r.hydrants)} | ${cell(r.trees)} |`).join('\n')}\n`);
  const dots = (l, r, c, o = 1) => `<g fill="${c}" fill-opacity="${o}">${l.map((p) => `<circle cx="${p.x.toFixed(0)}" cy="${p.z.toFixed(0)}" r="${r}"/>`).join('')}</g>`;
  const poly = (p) => { let s = ''; for (let i = 0; i < p.length; i += 2) s += `${p[i].toFixed(0)},${p[i + 1].toFixed(0)} `; return s; };
  const base = plain.roads.filter(street).map((r) => `<polyline points="${poly(r.pts)}" stroke-width="${r.w}"/>`).join('');
  const w = B.maxX - B.minX, h = B.maxZ - B.minZ;
  const panel = (title, y, body) => `<g transform="translate(${-B.minX + 20},${y - B.minZ + 60})"><text x="${B.minX}" y="${B.minZ - 14}" font-size="34" font-family="sans-serif" fill="#222">${title}</text><rect x="${B.minX}" y="${B.minZ}" width="${w}" height="${h}" fill="#f4f2ec"/><use href="#base"/>${body}</g>`;
  fs.writeFileSync(path.join(dir, 'records-map.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w + 40} ${(h + 70) * 2 + 20}"><rect width="100%" height="100%" fill="#fff"/><defs><g id="base" fill="none" stroke="#d3d0c8" stroke-linecap="round">${base}</g></defs>${
    panel('Before: trees on the map (green), lamps by rule (blue), hydrants by rule (red)', 0, dots(trees0, 4, '#3f8f46', 0.8) + dots(lamps0, 3.5, '#2f62c8') + dots(sets.hydrants[1], 7, '#d02c2c'))}${
    panel('After: recorded trees, lamps and hydrants; light blue: lamps still placed by rule', h + 70, dots(R.trees, 4, '#3f8f46', 0.8) + dots(lamps.slice(R.lamps.length), 3, '#8fb4f0') + dots(R.lamps, 3.5, '#2f62c8') + dots(R.hydrants, 7, '#d02c2c'))}</svg>`);
  console.log(`wrote records-compare.md and records-map.svg to ${path.relative(ROOT, dir)}`);
}
console.log(failures ? `\n${failures} checks failed` : '\nall street record checks passed');
process.exit(failures ? 1 : 0);
