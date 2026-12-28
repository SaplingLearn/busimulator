// The built rooms behind the panes of a ground floor (src/glass-inside.js): the rules that need no picture.
//   node tools/test_front_glass.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as THREE from 'three';
import { FAR, INSIDE_GLSL, NEAR, isPane, panesOf, toPane } from '../src/glass-inside.js';
import { kindOf } from '../src/inside-places.js';
import { decodeBuilding } from '../src/interiors-data.js';
import { CELL, STEP, collectLooks, coloursOf, frontUniforms, kitFor, useFronts } from '../src/front-looks.js';
import { KIT_NAMES } from '../src/room-kits.js';

let checks = 0;
const ok = (what, text) => { assert.ok(what, text); checks++; };
const root = new URL('../public/interiors/', import.meta.url);
const read = (ref) => { const b = fs.readFileSync(new URL(`${ref.replace('/', '-')}.bin`, root)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength); };

// what the picture's alpha says comes out of a half float as it went in: how much, and how far (closer than the shader asks for)
const [, range] = INSIDE_GLSL.match(/fract\(k\) \* ([\d.]+)/), [, share] = INSIDE_GLSL.match(/floor\(k\) \* ([\d.]+)/), [, off] = INSIDE_GLSL.match(/\* flat_ > ([\d.]+)/), steps = Math.round(1 / share);
for (let k = 1; k <= steps; k++) for (let d = 0.3; d < FAR + 8; d += 0.37) {
  const a = THREE.DataUtils.fromHalfFloat(THREE.DataUtils.toHalfFloat(k + Math.min(d / range, 0.99)));
  ok(Math.floor(a) === k && Math.abs((a % 1) * range - d) < off / 2, `share ${k} at ${d.toFixed(2)} m reads as ${a}`);
}
ok(FAR > NEAR && FAR < range, 'a pane is let go of before it is taken');

const index = JSON.parse(fs.readFileSync(new URL('index.json', root), 'utf8'));
let houses = 0, panes = 0;
const looks = collectLooks(), asked = [], bare = [];
for (const [ref] of index.buildings) {
  const b = await decodeBuilding(read(ref)), cos = Math.cos(b.yaw ?? 0), sin = Math.sin(b.yaw ?? 0);
  const list = panesOf(b, (x, z) => [b.x + x * cos + z * sin, b.z - x * sin + z * cos]);
  houses++; panes += list.length;
  for (const i of new Set(list.map((p) => p.o.a))) { // the made-up room seen from farther off: its kind and colours
    const room = b.rooms[i], kit = kitFor(room, kindOf(b, room)); if (!kit) continue;
    ok(KIT_NAMES.includes(kit), `${ref}: ${room.name}: no such kit as ${kit}`);
    const [wall, floor] = coloursOf(b, room); if (!wall || !floor) { bare.push(`${ref} ${room.name}`); continue; }
    ok([...wall, ...floor].every((v) => v >= 0 && v <= 1), `${ref}: ${room.name}: no colour`);
    const mine = list.filter((p) => p.o.a === i);
    ok(looks.put(kit, wall, floor, mine), `${ref}: too many looks`);
    for (const p of mine) if (p.o.w > CELL) asked.push([p, kit, `${ref} ${room.name}`]);
  }
  for (const p of list) {
    const { o } = p, at = `${ref}: ${o.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
    ok(isPane(o, b.down) && o.b < 0 && b.rooms[o.a], `${at}: no way to the street`);
    ok(Object.values(p).every((v) => typeof v !== 'number' || Number.isFinite(v)), `${at}: a number is missing`);
    ok(Math.abs(Math.hypot(p.nx, p.nz) - 1) < 1e-3, `${at}: no direction`);
    ok(p.r * 2 >= o.w - 0.02 && p.y1 > p.y0, `${at}: the mark is smaller than its opening`);
    // seen from the street, not from its own room; and the distance is that along the ground
    ok(Math.abs(toPane(p, p.x + p.nx * 5, p.z + p.nz * 5) - 5) < 1e-3 && toPane(p, p.x - p.nx, p.z - p.nz) === Infinity, `${at}: looks the wrong way`);
    // a mark must not reach into what another opening of the same wall shows
    for (const q of list) if (q !== p && q.nx * p.nx + q.nz * p.nz > 0.999 && Math.abs((q.x - p.x) * p.nx + (q.z - p.z) * p.nz) < 0.05 && q.o.y0 < o.y1 && o.y0 < q.o.y1) {
      const gap = Math.abs((q.x - p.x) * p.nz - (q.z - p.z) * p.nx) - p.r - q.r;
      ok(gap > -0.2, `${at}: its mark lies ${(-gap).toFixed(2)} m over the next one's`);
    }
  }
}
// the file, as the shader reads it: before the middle of a wide pane its own kind of room is found
const file = JSON.parse(JSON.stringify(looks.done())), rows = [];
ok(JSON.stringify(file).length < 60_000, 'the file has grown');
ok(useFronts(file, (i, texel, v) => { (rows[i] ??= [])[texel] = v; }) === file.looks.length && rows.every((r) => KIT_NAMES[r[0][0]] && r[1].length === 4), 'the looks do not arrive');
const { image } = frontUniforms.glassFronts.value, corner = frontUniforms.glassFrontsAt.value; let wrong = 0;
for (const [p, kit] of asked) {
  const x = Math.floor((p.x - p.nx * STEP) / CELL) - corner.x, z = Math.floor((p.z - p.nz * STEP) / CELL) - corner.y, k = image.data[z * image.width + x];
  ok(k > 0, 'a pane finds no look'); if (KIT_NAMES[rows[k - 1][0][0]] !== kit) wrong++;
}
ok(asked.length > 100 && wrong < asked.length * 0.03, `${wrong} of ${asked.length} wide panes find another kind of room`);
ok(bare.length < 12, `rooms without a wall or a floor: ${bare.join(', ')}`);
for (const [name, kit] of [['bicycle shop', 'bikes'], ['bakery and cafe 0', 'bakery'], ['lobby 0', 'lounge'], ['bedroom 0b', null], ['laundry -1', null], ['dining hall 0', 'dining'], ['staff kitchen -1', null], ['noodle bar', 'takeaway'], ['corner store 0', 'grocer'], ['cellar store -1', null]]) ok(kitFor({ name, use: '' }) === kit, `${name}: ${kitFor({ name, use: '' })}`);
ok(panes > 300, `only ${panes} panes in ${houses} houses`);
console.log(`front glass: ${checks} checks, ${panes} panes of ${houses} houses; ${file.looks.length} looks, ${image.width} x ${image.height} cells, ${(JSON.stringify(file).length / 1024).toFixed(1)} kB, ${wrong} of ${asked.length} wide panes with a neighbour's kind, ${bare.length} rooms without colours`);
