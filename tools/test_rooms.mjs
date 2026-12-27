// The furnished rooms behind ground-floor windows (src/room-kits.js, src/room-sheet.js, public/models/rooms.png).
//   node tools/test_rooms.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { HEAD, KIT_NAMES, KIT_ROWS, KIT_W, KITS, kitTable, LOT_NAMES, LOTS, MOST, PER } from '../src/room-kits.js';
import { PLACES, SHEET, THINGS } from '../src/room-sheet.js';

let checks = 0;
const ok = (what, text) => { assert.ok(what, text); checks++; };

// the sheet: the file is as large as the list says (npm run rooms after a change), and no two pictures share a place
const png = fs.readFileSync(new URL(`../public${SHEET.url}`, import.meta.url));
ok(png.readUInt32BE(16) === SHEET.w && png.readUInt32BE(20) === SHEET.h, 'rooms.png is stale: npm run rooms');
ok(png.length < 600_000, `rooms.png has grown to ${png.length} bytes`);
const taken = THINGS.map(([name, , , n]) => { const p = PLACES[name]; return { name, x0: p.u - SHEET.pad, x1: p.u - SHEET.pad + p.step * n, y0: p.v - SHEET.pad, y1: p.v + p.h + SHEET.pad }; });
for (const a of taken) {
  ok(a.x1 <= SHEET.w && a.y1 <= SHEET.h, `${a.name} is off the sheet`);
  for (const b of taken) ok(a === b || a.x1 <= b.x0 || b.x1 <= a.x0 || a.y1 <= b.y0 || b.y1 <= a.y0, `${a.name} lies on ${b.name}`);
}

// the rooms: the numbers as the shader reads them
const D = kitTable(KIT_W), texel = (row, i) => [...D.subarray((row * KIT_W + i) * 4, (row * KIT_W + i) * 4 + 4)];
ok(D.length === KIT_W * KIT_ROWS * 4 && D.every(Number.isFinite), 'a number is missing');
KIT_NAMES.forEach((name, row) => {
  const [deep, many] = texel(row, 0), list = KITS[name].list;
  ok(many === list.length && many <= MOST, `${name}: ${many} things`);
  ok(deep >= 3 && deep <= 15, `${name}: ${deep} m deep`);
  let last = Infinity;
  for (let i = 0; i < many; i++) {
    const [z, foot, high, code] = texel(row, HEAD + i * PER), part = texel(row, HEAD + i * PER + 2), [every, wide] = texel(row, HEAD + i * PER + 3);
    ok(z > 0 && z <= deep && foot >= 0 && high > 0, `${name}: ${list[i].name} stands outside the room`);
    ok(code < 2 ** 24 && (code & 7) < 4, `${name}: ${list[i].name}: bad code`);
    ok(part[0] >= 0 && part[1] >= 0 && part[0] + part[2] <= 1 && part[1] + part[3] <= 1, `${name}: ${list[i].name}: off the sheet`);
    ok(every >= wide - 1e-6, `${name}: ${list[i].name}: copies overlap`);
    // from the back to the front, or what is behind would be drawn over what is before it (things on a counter come after it)
    if ((foot > 1.6 && z < deep - 0.5) || list[i].name === 'rug') continue; // (lamps hang above it all, a rug lies under it)
    ok(z <= last + 1.0, `${name}: ${list[i].name} at ${z} m comes after a thing at ${last} m`);
    last = Math.min(last, z);
  }
});
for (const name of LOT_NAMES) ok(LOTS[name].every((k) => k in KITS), `${name}: a room that does not exist`);
console.log(`rooms: ${checks} checks, ${KIT_NAMES.length} rooms, ${THINGS.length} things: all fine`);
