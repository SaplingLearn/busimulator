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
// where things overlap, the nearer one comes later; and nobody stands in a shelf, a counter or an armchair, nor sits in a sofa's front
const BODIES = ['person', 'keeper', 'seated', 'runner'], side = (x) => (Array.isArray(x) ? x : x < 0 || Object.is(x, -0) ? [1, x] : [0, x]);
for (const name of KIT_NAMES) for (const W of [6, 9, 12.8, 14.4, 22]) {
  const { deep, list } = KITS[name];
  const L = list.map((t, i) => {
    const p = PLACES[t.name], wide = t.wide ?? p.width * (t.h && !t.low && t.type !== 2 ? t.h / p.height : 1), z = t.z < 0 ? deep + t.z : t.z, a = side(t.x), b = t.to === null ? [a[0], a[1] + wide + 0.01] : side(t.to);
    const x0 = a[0] * W + a[1], x1 = Math.min(b[0] * W + b[1], W), at = [];
    if (t.type === 2) { if (x1 - x0 > 0.3) at.push([x0, x1]); } else for (let x = x0; x + wide <= x1 + 0.02; x += t.every || wide) at.push([x - t.jit, x + wide + t.jit]);
    return { i, name: t.name, type: t.type, y: t.y, z, end: t.type > 1 ? z + t.deep : z, at };
  });
  const meet = (a, b, by) => a.at.some((p) => b.at.some((q) => p[0] + by < q[1] && q[0] < p[1] - by));
  for (const a of L) for (const b of L) {
    if (a.type === 3 || b.type === 3 || a === b) continue; // (a rug lies under it all)
    if (a.i < b.i && a.y < 0.1 && b.y < 0.1 && a.z < deep - 0.1) ok(b.z <= a.z + 0.001 || !meet(a, b, 0), `${name}, ${W} m wide: ${a.name} at ${a.z} m is drawn before ${b.name} at ${b.z} m`);
    if (!BODIES.includes(a.name) || b.y > 0.1 || (BODIES.includes(b.name) && b.i < a.i)) continue;
    if ((a.name === 'seated' && /sofa|set|chairs|settle|desk/.test(b.name)) || (a.name === 'runner' && b.name === 'treadmill')) continue; // (on it)
    const need = a.name === 'seated' ? 0.05 : a.name === 'keeper' ? 0.12 : b.name === 'armchair' ? 0.5 : 0.3;
    ok(Math.max(b.z - a.z, a.z - b.end) >= need - 1e-6 || !meet(a, b, 0.12), `${name}, ${W} m wide: ${a.name} at ${a.z} m stands in ${b.name} at ${b.z} m`);
  }
}
for (const name of LOT_NAMES) ok(LOTS[name].every((k) => k in KITS), `${name}: a room that does not exist`);
console.log(`rooms: ${checks} checks, ${KIT_NAMES.length} rooms, ${THINGS.length} things: all fine`);
