#!/usr/bin/env node
// The front doors of the buildings with class rooms -> src/class-doors.js: where the people come from when a class ends
// (src/people-sim.js, src/class-times.js).
//
//   node tools/make_class_doors.mjs            after `npm run interiors`, `collision` or `roadnet` (half a minute)
//   node tools/make_class_doors.mjs --check    is the file what it would be now? (tools/test_class_change.mjs asks that, too)
//
// Out of public/interiors/: every building with at least MIN_ROOMS class rooms (kindOf() in src/inside-places.js). Of its doors those
// from which a path of the walk graph is reached straight on: [x, z, rooms], the place one step out of the door, and the building's
// class rooms shared out among its doors.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeBuilding } from '../src/interiors-data.js';
import { kindOf } from '../src/inside-places.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), FILE = path.join(ROOT, 'src/class-doors.js');
const MIN_ROOMS = 3, NEAR = 30, OUT = [1, 2, 3]; // m; the two halls above the lawn by the river have 28 m to their path, all others less than 12

/** world: { collision, places }. */
export async function classDoors({ collision, places }) {
  const dir = path.join(ROOT, 'public/interiors'), index = JSON.parse(fs.readFileSync(path.join(dir, 'index.json'), 'utf8')), out = [];
  for (const [ref, , doors] of index.buildings) {
    const f = fs.readFileSync(path.join(dir, `${ref.replace('/', '-')}.bin`)), b = await decodeBuilding(f.buffer.slice(f.byteOffset, f.byteOffset + f.length), { faces: false });
    const rooms = b.rooms.filter((r) => kindOf(b, r) === 'class').length, at = [];
    if (rooms < MIN_ROOMS) continue;
    for (const [x, , z, h, , , steps] of doors) {
      let best = null;
      for (const d of OUT) { // before the lowest of its steps
        const px = x - Math.sin(h) * (steps + d), pz = z - Math.cos(h) * (steps + d);
        if (!best && collision.isFree(px, pz, 0.2) && places.nearestClearNode(px, pz, NEAR, true) >= 0) best = { x: px, z: pz };
      }
      if (best && !at.some((o) => Math.hypot(o.x - best.x, o.z - best.z) < 1.5)) at.push(best);
    }
    for (const o of at) out.push([+o.x.toFixed(1), +o.z.toFixed(1), +(rooms / at.length).toFixed(1)]);
    if (process.argv.includes('-v')) console.log(`${ref} ${rooms} class rooms, ${doors.length} doors, ${at.length} by a path: ${at.map((o) => `${o.x.toFixed(0)},${o.z.toFixed(0)}`).join(' ')}`);
  }
  return out;
}
export const written = (list) => `// Written by tools/make_class_doors.mjs: a step out of the front doors of the buildings with class rooms. x, z, class rooms to a door.
export const CLASS_DOORS = [
${list.map((d) => `  [${d.join(', ')}],`).join('\n')}
];
`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { loadWorld } = await import('./robot/world.mjs'), list = await classDoors(await loadWorld()), text = written(list);
  if (process.argv.includes('--check')) { const same = fs.existsSync(FILE) && fs.readFileSync(FILE, 'utf8') === text; console.log(same ? 'class doors: as they would be made now' : 'class doors: src/class-doors.js is out of date, run tools/make_class_doors.mjs'); process.exit(same ? 0 : 1); }
  fs.writeFileSync(FILE, text);
  console.log(`${list.length} doors -> src/class-doors.js`);
}
