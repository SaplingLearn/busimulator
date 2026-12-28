// What the made-up rooms behind the ground-floor windows have to look like where a house has a real inside: public/data/fronts.json
// (src/front-looks.js). A second; after `npm run interiors`.
//   node tools/bake_fronts.mjs
import fs from 'node:fs';
import { FRONTS_URL, coloursOf, collectLooks, kitFor } from '../src/front-looks.js';
import { panesOf } from '../src/glass-inside.js';
import { kindOf } from '../src/inside-places.js';
import { decodeBuilding } from '../src/interiors-data.js';

const root = new URL('../public/', import.meta.url);
/** Every room with panes to the street and a kit: { ref, room, kit, wall, floor, panes }. */
export async function* fronts() {
  for (const [ref] of JSON.parse(fs.readFileSync(new URL('interiors/index.json', root), 'utf8')).buildings) {
    const f = fs.readFileSync(new URL(`interiors/${ref.replace('/', '-')}.bin`, root)), b = await decodeBuilding(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));
    const cos = Math.cos(b.yaw), sin = Math.sin(b.yaw), rooms = new Map();
    for (const p of panesOf(b, (x, z) => [b.x + x * cos + z * sin, b.z - x * sin + z * cos])) { const l = rooms.get(p.o.a); if (l) l.push(p); else rooms.set(p.o.a, [p]); }
    for (const [i, panes] of rooms) {
      const room = b.rooms[i], kit = kitFor(room, kindOf(b, room)); if (!kit) continue;
      const [wall, floor] = coloursOf(b, room); if (wall && floor) yield { ref, room, kit, wall, floor, panes };
    }
  }
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const all = collectLooks(); let n = 0, left = 0;
  for await (const f of fronts()) if (all.put(f.kit, f.wall, f.floor, f.panes)) n++; else left++;
  const text = JSON.stringify(all.done());
  fs.writeFileSync(new URL(FRONTS_URL, root), text);
  console.log(`fronts: ${n} rooms, ${JSON.parse(text).looks.length} looks, ${(text.length / 1024).toFixed(1)} kB${left ? `; ${left} rooms left out, too many looks` : ''}`);
}
