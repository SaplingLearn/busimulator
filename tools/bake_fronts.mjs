// What the made-up rooms behind the windows have to look like where a house has a real inside: public/data/fronts.json
// (src/front-looks.js). A second; after `npm run interiors`.
//   node tools/bake_fronts.mjs [--blanks]      --blanks: which glass has no opening in the inside behind it, the most first
import fs from 'node:fs';
import { FRONTS_URL, blanksOf, coloursOf, collectLooks, kitFor, layerOf, STOREYS } from '../src/front-looks.js';
import { panesOf } from '../src/glass-inside.js';
import { kindOf } from '../src/inside-places.js';
import { decodeBuilding } from '../src/interiors-data.js';

const root = new URL('../public/', import.meta.url);
/** The university's residences: what lies behind their glass without an opening is a room nobody can enter and nobody built (tools/interiors/_residences.py). */
export const homes = JSON.parse(fs.readFileSync(new URL('interiors/residences.json', import.meta.url), 'utf8')).residences;
/** Glass upstairs in a large hall of residence with nothing behind it: a student's room, shut, so it keeps the made-up one with its curtains. */
export const student = (ref, p) => homes[ref]?.[1] === 'hall' && p.room < 0 && p.y >= STOREYS[0];
const size = (p) => p.r * 2 * (p.y1 - p.y0);
const wide = (r) => r.panes.reduce((s, p) => s + size(p), 0);
/** The looks of all houses. The rooms with the most glass choose their colours first: there is room for 255 looks. */
export function looksOf(houses) {
  const all = collectLooks(), rooms = houses.flatMap((h) => h.rooms).filter((r) => r.kit && r.wall && r.floor); let left = 0;
  for (const [r] of rooms.map((r) => [r, wide(r)]).sort((a, c) => c[1] - a[1])) if (!all.put(r.kit, r.wall, r.floor, r.panes)) left++;
  return { file: all.done(), rooms: rooms.length, left };
}
/** Every house with an inside: { ref, b, panes: panesOf(), blanks: blanksOf(), rooms: [{ room, kit, wall, floor, panes }] of all that has glass before it }. */
export async function* fronts() {
  const windows = new Map();
  for (const line of fs.readFileSync(new URL('interiors/facades.json', import.meta.url), 'utf8').split('\n').slice(1)) if (line.startsWith('{')) { const f = JSON.parse(line.replace(/,$/, '')); windows.set(f.ref, f.windows); }
  for (const [ref] of JSON.parse(fs.readFileSync(new URL('interiors/index.json', root), 'utf8')).buildings) {
    const f = fs.readFileSync(new URL(`interiors/${ref.replace('/', '-')}.bin`, root)), b = await decodeBuilding(f.buffer.slice(f.byteOffset, f.byteOffset + f.byteLength));
    const cos = Math.cos(b.yaw), sin = Math.sin(b.yaw), by = new Map();
    const panes = panesOf(b, (x, z) => [b.x + x * cos + z * sin, b.z - x * sin + z * cos]), blanks = blanksOf(b, windows.get(ref) ?? [], panes);
    const own = homes[ref]?.[1] === 'house', hall = (i) => own && kitFor(b.rooms[i], kindOf(b, b.rooms[i])) === 'entry'; // (a shut room is no stair hall: it keeps the made-up room of its front)
    for (const p of [...panes, ...blanks.filter((q) => q.room < 0 || !hall(q.room))]) { const i = p.o?.a ?? p.room; if (i < 0) continue; const l = by.get(i); if (l) l.push(p); else by.set(i, [p]); }
    const rooms = [...by].map(([i, list]) => { const room = b.rooms[i], [wall, floor] = coloursOf(b, room); return { room, kit: kitFor(room, kindOf(b, room)), wall, floor, panes: list }; });
    // nothing at all behind it: like the room of that storey with the most glass
    const told = rooms.filter((r) => r.kit && r.wall && r.floor).sort((a, c) => wide(c) - wide(a));
    for (const p of blanks) if (p.room < 0 && !own && !student(ref, p)) told.find((r) => layerOf(r.panes[0].y) === layerOf(p.y))?.panes.push(p);
    yield { ref, b, panes, blanks, rooms };
  }
}
if (process.argv[1] === new URL(import.meta.url).pathname) {
  const all = [], blank = []; let open = 0, shut = 0;
  for await (const h of fronts()) {
    all.push(h);
    const m = h.blanks.reduce((s, p) => s + size(p), 0); shut += m; open += h.panes.reduce((s, p) => s + p.o.w * (p.o.y1 - p.o.y0), 0);
    if (m > 1) blank.push([h.ref, m, h.blanks.filter((p) => p.y < h.b.down + 4).reduce((s, p) => s + size(p), 0), h.blanks.filter((p) => p.room < 0).length]);
  }
  const { file, rooms: n, left } = looksOf(all), text = JSON.stringify(file);
  fs.writeFileSync(new URL(FRONTS_URL, root), text);
  console.log(`fronts: ${n} rooms, ${file.looks.length} looks, ${(text.length / 1024).toFixed(1)} kB${left ? `; ${left} rooms left out, too many looks` : ''}; glass with its real room behind it ${Math.round(open)} m2, with a wall behind it ${Math.round(shut)} m2`);
  if (process.argv.includes('--blanks')) for (const [ref, m, low, none] of blank.sort((a, b) => b[1] - a[1])) console.log(`  ${ref}: ${Math.round(m)} m2, on the ground floor ${Math.round(low)}, ${none} panes with no room behind them either`);
}
