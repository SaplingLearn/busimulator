// Writes tools/streets/alleys.json: what the map and the street study know about steps, fences, walls,
// docks, garage mouths, car parks and the streets with timber poles. The parts read it through alleys.mjs.
//
//   node tools/streets/make_alleys_data.mjs <docs/streets/places/service.json>
//
// The study file holds OpenStreetMap data ((c) OpenStreetMap contributors, ODbL) and open city data; the
// street lines come from tools/osm-snapshot. World metres of src/frame.js, to a decimetre.
import fs from 'node:fs';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { toWorld } from '../../src/frame.js';

const HERE = path.dirname(fileURLToPath(import.meta.url)), ROOT = path.resolve(HERE, '../..');
const study = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const r1 = (v) => Math.round(v * 10) / 10, line = (l) => l.flatMap(([x, z]) => [r1(x), r1(z)]);
const B = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/data/ground.json'), 'utf8')).bounds;
const inMap = (x, z) => x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ;

// ---- steps ------------------------------------------------------------------------------------------
const steps = study.steps.map((s) => ({ a: s.start.map(r1), b: s.end.map(r1), n: Number(s.tags.step_count) || 0, of: s.tags.surface ?? '', rail: s.tags.handrail !== 'no', up: s.tags.incline === 'down' ? -1 : 1 }));

// ---- fences and walls ---------------------------------------------------------------------------------
// Not here: hedges (planting), the motorway's barriers and chain-link and the parkway (crew river)
const RIVER = (x, z) => x > -450 && z < -140;
const kindOf = (t) => {
  const f = t.fence_type ?? t.material ?? t.wall ?? '';
  if (t.barrier === 'retaining_wall') return `wall_${f || 'concrete'}`;
  if (t.barrier === 'wall') return f === 'chain_link' ? null : `wall_${f || 'brick'}`;
  if (t.barrier === 'fence') return f === 'chain_link' ? 'chain' : f === 'wood' ? 'wood' : f === 'railing' ? 'rail' : 'bars';
  return null;
};
const HIGH = { chain: 2, wood: 1.8, rail: 1, bars: 1.1, wall_brick: 0.9, wall_stone: 0.8, wall_concrete: 0.8, wall_masonry: 0.9 };
const barriers = [];
for (const b of study.barriers) {
  const kind = kindOf(b.tags), [mx, mz] = b.line[b.line.length >> 1];
  if (!kind || !inMap(mx, mz) || RIVER(mx, mz) || (kind === 'chain' && b.length > 500)) continue;
  const h = Number.parseFloat(b.tags.height);
  barriers.push({ kind, h: h > 0.3 && h < 8 ? h : HIGH[kind], pts: line(b.line) });
}

// ---- docks, garage mouths, gates -----------------------------------------------------------------------------
const nodes = (kinds) => study.nodes.filter((n) => kinds.includes(n.kind) && inMap(n.x, n.z)).map((n) => ({ x: r1(n.x), z: r1(n.z), w: Number.parseFloat(n.tags.width) || 0, h: Number.parseFloat(n.tags.height) || 0, colour: n.tags.colour ?? '' }));
const docks = nodes(['loading_dock']), garages = nodes(['parking_entrance']), gates = nodes(['gate', 'swing_gate', 'lift_gate']).map((g) => [g.x, g.z]);

// ---- car parks on the ground ------------------------------------------------------------------------------------
const lots = study.lots.filter((l) => l.kind === 'surface' && l.outline?.length > 3 && inMap(l.x, l.z)).map((l) => ({ m2: l.m2, pts: line(l.outline) }));

// ---- streets where timber poles with wires were seen (poles_signs.md 1.5, south.md), or stand for sure -------------------------------
const STREETS = ['Ashford Street', 'Gardner Street', 'Malvern Street', 'Buswell Street', 'Mountfort Street', 'Medfield Street', 'Monmouth Street',
  // ESTIMATE: the streets of wooden houses in the west, where most of what stands along them is a small house
  'Copley Street', 'Adams Street', 'Stetson Street', 'Osborne Road', 'Abbottsford Road', 'Beals Street', 'Stedman Street', 'Gibbs Street', 'Crowninshield Road', 'Elba Street', 'Dwight Street',
  'Naples Road', 'Manchester Road', 'Fuller Street', 'Winslow Road', 'Parkman Street', 'Browne Street', 'Pleasant Street'];
const ways = Object.values(JSON.parse(gunzipSync(fs.readFileSync(path.join(ROOT, 'tools/osm-snapshot/736e6c676573b84d.json.gz')), 'utf8')));
const poleStreets = [];
for (const w of ways) if (STREETS.includes(w.tags?.name) && w.geometry) {
  const pts = w.geometry.map((g) => toWorld(g.lon, g.lat));
  if (pts.some(([x, z]) => inMap(x, z))) poleStreets.push({ name: w.tags.name, pts: line(pts) });
}
const out = { about: 'Made by tools/streets/make_alleys_data.mjs. Steps, fences, docks and car parks: (c) OpenStreetMap contributors, ODbL.', steps, barriers, docks, garages, gates, lots, poleStreets };
fs.writeFileSync(path.join(HERE, 'alleys.json'), `{\n${Object.entries(out).map(([k, v]) => `"${k}": ${Array.isArray(v) ? `[\n${v.map((e) => JSON.stringify(e)).join(',\n')}\n]` : JSON.stringify(v)}`).join(',\n')}\n}\n`);
console.log(Object.entries(out).map(([k, v]) => `${k} ${v.length}`).join(', '), fs.statSync(path.join(HERE, 'alleys.json')).size, 'bytes');
