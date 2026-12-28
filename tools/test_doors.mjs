// Can one walk from the street up to every front door that has an inside, past everything that stands there: railings,
// bins, planters, benches, bicycles, trees? tools/test_interiors.mjs knows the walls only; this asks the world the robot
// walks in (tools/robot/world.mjs). Parked cars do not count: they stand at the kerb, and one walks round them. Nor do
// doors past the border of the player's world (src/world-edge.js): nobody gets there.
//
//   node tools/test_doors.mjs [-v] [way/... ...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadWorld } from './robot/world.mjs';
import { decodeBuilding, decodeKit } from '../src/interiors-data.js';
import { createWorld } from '../src/interiors-world.js';
import { edge } from '../src/world-edge.js';
import { hojoFeet } from '../src/hojo-deck.js';

const dirAt = process.argv.indexOf('--dir');
const DIR = dirAt > 0 ? path.resolve(process.argv[dirAt + 1]) : path.join(path.dirname(fileURLToPath(import.meta.url)), '../public/interiors');
const STEP = 0.15, AWAY = 6.5;      // m: the grid that is walked, and how far from the door one is out
const BEFORE = 1.3;                 // m past the steps: where one stands to go in
const only = process.argv.slice(2).filter((a) => /^(way|relation)\//.test(a)), verbose = process.argv.includes('-v');
const read = (f) => { const b = fs.readFileSync(path.join(DIR, f)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };

if (!fs.existsSync(path.join(DIR, 'index.json'))) { console.log('no public/interiors/index.json: npm run interiors'); process.exit(1); }
const world = await loadWorld(), kit = await decodeKit(read('kit.bin')), N = Math.ceil(AWAY / STEP) + 2, W = 2 * N + 1;
let level = 0;                      // m: what the house stands on, where that is not the street (the hotel's deck)
const up = (x, z) => Math.max(0, hojoFeet(x, level, z));
const free = (x, z) => world.collision.isFree(x, z, world.RADIUS - 0.03, up(x, z) || 0.3, up(x, z) + 1.75);
let doors = 0, shut = 0, past = 0;
for (const [ref, , list] of JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')).buildings) {
  if (only.length && !only.includes(ref)) continue;
  const b = await decodeBuilding(read(`${ref.replace('/', '-')}.bin`)), inside = createWorld(b, kit), c = Math.cos(b.yaw), s = Math.sin(b.yaw); level = b.down;
  const toWorld = (x, z) => [b.x + x * c + z * s, b.z - x * s + z * c];
  for (const e of inside.entries) {
    const o = e.port; inside.prepare(e, list.find((d) => d[7] === o.i)?.[6] ?? 0, (x, z) => { const q = toWorld(x, z); return world.collision.isFree(...q, world.RADIUS, up(...q), up(...q) + 1.75); }); // as src/interiors.js does
    const mx = (o.pb[0][0] + o.pb[1][0]) / 2, mz = (o.pb[0][1] + o.pb[1][1]) / 2, [ox, oz] = toWorld(mx, mz), seen = new Uint8Array(W * W), todo = [];
    if (edge.distance(ox, oz) < 0) { past++; if (verbose) console.log(`  past the border by ${(-edge.distance(ox, oz)).toFixed(1)} m: ${ref} door ${inside.entries.indexOf(e)} at ${ox.toFixed(1)}, ${oz.toFixed(1)}`); continue; }
    const go = (i, j) => { const k = (j + N) * W + i + N; if (Math.abs(i) > N || Math.abs(j) > N || seen[k] || !free(ox + i * STEP, oz + j * STEP)) return; seen[k] = 1; todo.push([i, j]); };
    for (let d = 0.3; d < e.run + BEFORE; d += 0.1) for (const a of [0, 0.25, -0.25]) { const [x, z] = toWorld(mx - o.n[0] * d - o.n[1] * a, mz - o.n[1] * d + o.n[0] * a); go(Math.round((x - ox) / STEP), Math.round((z - oz) / STEP)); }
    const first = todo.length; let out = false;
    while (todo.length && !out) { const [i, j] = todo.pop(); out = Math.hypot(i, j) * STEP > AWAY; go(i + 1, j); go(i - 1, j); go(i, j + 1); go(i, j - 1); }
    doors++; if (!out) shut++;
    if (!out || verbose) console.log(`  ${out ? 'ok  ' : 'FAIL'} ${ref}: door ${inside.entries.indexOf(e)} at ${ox.toFixed(1)}, ${oz.toFixed(1)}${out ? '' : first ? ' is shut in' : ' has no free spot before it'}`);
  }
}
if (past) console.log(`${past} front doors lie past the border of the player's world: not tried`);
console.log(shut ? `${shut} of ${doors} front doors CANNOT be reached` : `all ${doors} front doors can be reached from the street`);
process.exit(shut ? 1 : 0);
