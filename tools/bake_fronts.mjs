// What the made-up rooms behind the windows have to look like where a house has a real inside: public/data/fronts.json
// (src/front-looks.js). A second; after `npm run interiors`.
//   node tools/bake_fronts.mjs [--blanks]      --blanks: which glass has no opening in the inside behind it, the most first
import fs from 'node:fs';
import { FRONTS_URL, MOST_LOOKS, blanksOf, coloursOf, collectLooks, kitFor, layerOf, STOREYS } from '../src/front-looks.js';
import { LIST_URL, LOW, unpack } from '../src/front-pictures.js';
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
export function looksOf(houses, pictures = null) {
  const all = collectLooks(), rooms = houses.flatMap((h) => h.rooms).filter((r) => r.kit && r.wall && r.floor); let left = 0;
  for (const [r] of rooms.map((r) => [r, wide(r)]).sort((a, c) => c[1] - a[1])) if (!all.put(r.kit, r.wall, r.floor, r.panes)) left++;
  // and the pictures of the real rooms take the ground floors. Their list says which panes each has (tools/bake_front_pictures.mjs)
  let n = 0; const taken = [];
  if (pictures) for (const [ref, , list] of pictures.houses) {
    const h = houses.find((q) => q.ref === ref), { b } = h ?? {};
    for (const row of list) {
      const p = unpack(row), nx = p.tz, nz = -p.tx, own = [];
      for (const q of h ? [...h.panes, ...h.blanks.filter((o) => o.room >= 0)] : []) {
        const s = (q.x - p.x) * p.tx + (q.z - p.z) * p.tz, deep = (q.x - p.x) * nx + (q.z - p.z) * nz, from = Math.max(s - q.r, p.c0), to = Math.min(s + q.r, p.c1);
        if (q.y < p.y - 0.3 || q.y > p.y + p.h + 0.3 || (q.o?.a ?? q.room) !== p.room || -(q.nx * nx + q.nz * nz) / Math.hypot(q.nx, q.nz) < 0.955 || Math.abs(deep) > 2.2 || to - from < 0.15 || to < p.x0 || from > p.x0 + p.w) continue;
        const at = (t) => [q.x + (t - s) * p.tx, q.z + (t - s) * p.tz], [x0, z0] = at(from), [x1, z1] = at(to); // (only its part of a pane that two pictures share)
        own.push({ ...q, x0, z0, x1, z1, x: (x0 + x1) / 2, z: (z0 + z1) / 2, r: (to - from) / 2 });
      }
      const room = h?.rooms.find((r) => r.room.i === p.room);
      if (own.length) all.picture(n, own, Math.min(...own.map((q) => q.y)) - b.down > LOW);
      taken.push([p, own, row]);
      row[row.length - 1] = room?.kit && room.wall && room.floor ? all.lookOf(room.kit, room.wall, room.floor) : 0;
      n++;
    }
  }
  // at a corner of a house one cell is for both walls, and before a basement for two floors: who has it knows the other
  for (const [i, [p, own]] of taken.entries()) for (const q of own) for (let t = 0.1; t < 1; t += 0.2) {
    const x = q.x0 + (q.x1 - q.x0) * t, z = q.z0 + (q.z1 - q.z0) * t, k = all.found(x, q.y, z, q.nx, q.nz) - MOST_LOOKS - 1;
    if (k < 0 || k === i) continue;
    const [o, , row] = taken[k], to = o.tx * p.tx + o.tz * p.tz < 0.95 ? ((x - o.x) * o.tx + (z - o.z) * o.tz < 0 ? 0 : 1) : q.y > o.y + o.h ? 2 : q.y < o.y ? 3 : -1;
    if (to >= 0) row[row.length - 5 + to] = i + 1;
  }
  return { file: all.done(), rooms: rooms.length, left, pictures: n };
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
  const at = new URL(LIST_URL, root), list = fs.existsSync(at) ? JSON.parse(fs.readFileSync(at, 'utf8')) : null;
  const { file, rooms: n, left, pictures } = looksOf(all, list), text = JSON.stringify(file);
  if (list) fs.writeFileSync(at, JSON.stringify(list)); // (each picture now knows the look that stands for it)
  fs.writeFileSync(new URL(FRONTS_URL, root), text);
  console.log(`fronts: ${n} rooms, ${pictures} pictures, ${file.looks.length} looks, ${(text.length / 1024).toFixed(1)} kB${left ? `; ${left} rooms left out, too many looks` : ''}; glass with its real room behind it ${Math.round(open)} m2, with a wall behind it ${Math.round(shut)} m2`);
  if (process.argv.includes('--blanks')) for (const [ref, m, low, none] of blank.sort((a, b) => b[1] - a[1])) console.log(`  ${ref}: ${Math.round(m)} m2, on the ground floor ${Math.round(low)}, ${none} panes with no room behind them either`);
}
