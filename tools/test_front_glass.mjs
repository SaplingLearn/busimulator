// The built rooms behind the panes of a ground floor (src/glass-inside.js): the rules that need no picture.
//   node tools/test_front_glass.mjs
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { INSIDE_GLSL, LAST, NEAR, SLACK, isPane, reachOf, sharesOf, toPane } from '../src/glass-inside.js';
import { fronts, homes, looksOf, student } from './bake_fronts.mjs';
import { CELL, STEP, STOREYS, frontUniforms, kitFor, layerOf, useFronts } from '../src/front-looks.js';
import { memory } from '../src/memory.js';
import { HALF_URL, LIST_URL, LOW, SHEET_URL, TEXELS, feedPictures, loadPictures, pictureUniforms, readPictures, unpack } from '../src/front-pictures.js';
import { stamp } from './bake_front_pictures.mjs';
import fs from 'node:fs';
import { KIT_NAMES } from '../src/room-kits.js';

let checks = 0;
const ok = (what, text) => { assert.ok(what, text); checks++; };

// what the picture's alpha says comes out of a half float as it went in: how much, and how far (closer than the shader asks for)
const [, range] = INSIDE_GLSL.match(/fract\(k\) \* ([\d.]+)/), [, share] = INSIDE_GLSL.match(/floor\(k\) \* ([\d.]+)/), [, off] = INSIDE_GLSL.match(/\* flat_ > ([\d.]+)/), steps = Math.round(1 / share);
for (let k = 1; k <= steps; k++) for (let d = 0.3; d < LAST * SLACK + 4; d += 0.37) {
  const a = THREE.DataUtils.fromHalfFloat(THREE.DataUtils.toHalfFloat(k + Math.min(d / range, 0.99)));
  ok(Math.floor(a) === k && Math.abs((a % 1) * range - d) < off / 2, `share ${k} at ${d.toFixed(2)} m reads as ${a}`);
}
ok(SLACK > 1 && LAST * SLACK < range, 'a pane is let go of before it is taken');

// EVERY house with an inside: which of its openings to the street show their real room, and what is seen of it from farther off
const all = [], asked = [], bare = [];
let panes = 0, real = 0, blank = 0;
for await (const h of fronts()) {
  const { ref, b, panes: list } = h, taken = new Set(list.map((p) => p.o)), m2 = (p) => p.r * 2 * (p.y1 - p.y0);
  all.push(h); panes += list.length;
  for (const o of b.ports) { // none is left out but for a reason: a way on into a neighbour, a door without glass, a pane one cannot see through, a small one upstairs
    if (o.b >= 0 || o.link || taken.has(o)) continue;
    ok(o.kind === 'shut' || (o.kind === 'entry' && !o.door?.clear) || o.light <= 0.6 || o.y1 - b.down <= 0.4 || (o.y1 - o.y0) * o.w <= 0.9, `${ref}: ${b.rooms[o.a].name}: ${o.kind} at ${o.y0} m shows no room`);
  }
  for (const r of h.rooms) {
    if (!r.kit) continue;
    ok(KIT_NAMES.includes(r.kit), `${ref}: ${r.room.name}: no such kit as ${r.kit}`);
    if (!r.wall || !r.floor) { bare.push(`${ref} ${r.room.name}`); continue; }
    ok([...r.wall, ...r.floor].every((v) => v >= 0 && v <= 1), `${ref}: ${r.room.name}: no colour`);
    if (r.kit !== 'entry' && r.kit !== 'parlour') for (const p of r.panes) if (p.r * 2 > CELL) asked.push([p, r.kit]);
  }
  const shut = homes[ref]?.[1] === 'house'; // a residence: behind most of its glass is a room nobody may enter, so none is built
  for (const p of h.blanks) { if (!shut && !student(ref, p)) blank += m2(p); ok(Math.abs(Math.hypot(p.nx, p.nz) - 1) < 1e-3, `${ref}: glass without a direction`); }
  for (const p of list) {
    const { o } = p, at = `${ref}: ${o.kind} at ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`;
    if (!shut) real += o.w * (o.y1 - o.y0);
    ok(b.ports[p.wide.i] === o, `${at}: its frame would be drawn inside the other`);
    ok(isPane(o, b.down) && o.b < 0 && b.rooms[o.a], `${at}: no way to the street`);
    ok(p.reach >= NEAR && p.reach <= LAST && p.reach >= reachOf(o.w * (o.y1 - o.y0)) - 1e-6, `${at}: reaches ${p.reach} m`);
    ok(Object.values(p).every((v) => typeof v !== 'number' || Number.isFinite(v)), `${at}: a number is missing`);
    ok(Math.abs(Math.hypot(p.nx, p.nz) - 1) < 1e-3, `${at}: no direction`);
    ok(p.r * 2 >= o.w - 0.02 && p.y1 > p.y0, `${at}: the mark is smaller than its opening`);
    // seen from the street, not from its own room; and the distance is the true one, up to an upper floor too
    // (the hole of a front door is turned exactly as the facade stands, up to two degrees against its room: 3 mm on 5 m)
    ok(Math.abs(toPane(p, p.x + p.nx * 5, p.z + p.nz * 5) - 5) < (o.door ? 4e-3 : 1e-3) && toPane(p, p.x - p.nx, p.z - p.nz) === Infinity, `${at}: looks the wrong way`);
    ok(Math.abs(toPane(p, p.x + p.nx * 4, p.z + p.nz * 4, p.y0 - 3) - 5) < (o.door ? 4e-3 : 1e-3), `${at}: does not count the height`);
    // a mark must not reach into what another opening of the same wall shows
    for (const q of list) if (q !== p && q.nx * p.nx + q.nz * p.nz > 0.999 && Math.abs((q.x - p.x) * p.nx + (q.z - p.z) * p.nz) < 0.05 && q.o.y0 < o.y1 && o.y0 < q.o.y1) {
      const gap = Math.abs((q.x - p.x) * p.nz - (q.z - p.z) * p.nx) - p.r - q.r;
      ok(gap > -0.2, `${at}: its mark lies ${(-gap).toFixed(2)} m over the next one's`);
    }
  }
}
// the file, as the shader reads it: before the middle of a wide pane, on its own storey, its own kind of room is found
// THE PICTURES of the real rooms (src/front-pictures.js): every pane of a ground floor with a room behind it has one, of that very room, taken of the inside as it is now.
// Until January 2027 there were none: from across the street the arena had a lounge with round lamps, and at the door another room altogether.
const PUBLIC = new URL('../public/', import.meta.url), pictures = JSON.parse(fs.readFileSync(new URL(LIST_URL, PUBLIC), 'utf8'));
const stale = pictures.houses.filter(([ref, was]) => stamp(ref) !== was).map(([ref]) => ref);
ok(!stale.length, `the insides have changed since their pictures were taken, run npm run fronts: ${stale.slice(0, 12).join(', ')}${stale.length > 12 ? ` and ${stale.length - 12} more` : ''}`);
const { file: made, left } = looksOf(all, pictures), file = JSON.parse(JSON.stringify(made)), rows = [];
for (const night of [0, 0.3, 0.7, 1]) for (const shops of [0, 0.2, 0.6, 1]) {
  const s = sharesOf(night, shops * (night > 0 ? 1 : 0), {}), day = sharesOf(0, 0, {}).wall, lamps = sharesOf(1, 0, {}).lit;
  ok(Math.abs(s.wall + s.lit - (day * (1 - night) + lamps * night)) < 1e-9 && s.wall >= 0 && s.lit >= 0, 'a lit window is as bright as before, whoever shows it');
}
ok(sharesOf(1, 1, {}).lit === 0 && sharesOf(1, 0.2, {}).wall === 0, 'the walls show it in the evening, only lit windows late at night');
ok(left === 0, `${left} rooms without a look`);
ok(JSON.stringify(file).length < 260_000, 'the file has grown');
ok(useFronts(file, (i, texel, v) => { (rows[i] ??= [])[texel] = v; }) === file.looks.length && rows.every((r) => KIT_NAMES[r[0][0]] && r[1].length === 4), 'the looks do not arrive');
const told = [], listed = pictures.houses.flatMap(([ref, , list]) => list.map((r) => ({ ref, ...unpack(r) })));
ok(readPictures(pictures, 4500, (i, v) => { (told[i / TEXELS | 0] ??= [])[i % TEXELS] = v; }) === listed.length && told.length === listed.length && told.flat(2).every(Number.isFinite), 'the pictures do not arrive, or there is no room for all of them (MOST_PICTURES in src/building-glass.js)');
ok(fs.statSync(new URL(SHEET_URL, PUBLIC)).size < 6.5e6 && fs.statSync(new URL(HALF_URL, PUBLIC)).size < 2.5e6, 'the sheets of pictures have grown');
for (const p of listed) ok(p.at[0] >= 1 && p.at[1] >= 1 && p.at[0] + p.size[0] < pictures.side && p.at[1] + p.size[1] < pictures.side && p.w > 0 && p.h > 0 && p.look <= file.looks.length, `${p.ref}: a picture lies beside the sheet`);
const { image } = frontUniforms.glassFronts.value, corner = frontUniforms.glassFrontsAt.value, ground = new Set(all.flatMap((h) => h.panes.filter((p) => p.y - h.b.down <= LOW))), wrong = [0, 0], of = [0, 0]; // [upstairs, ground floor]
// all storeys over the last of STOREYS share one layer: there the kind of any of them that lie over one another is right
const top = STOREYS.length, over = new Map(), cellOf = (p) => `${Math.floor((p.x - p.nx * STEP) / CELL)},${Math.floor((p.z - p.nz * STEP) / CELL)}`;
for (const [p, kit] of asked) if (layerOf(p.y) === top) over.set(cellOf(p), [...(over.get(cellOf(p)) ?? []), kit]);
for (const [p, kit] of asked) {
  const x = Math.floor((p.x - p.nx * STEP) / CELL) - corner.x, z = Math.floor((p.z - p.nz * STEP) / CELL) - corner.y, k = image.data[(z * image.width + x) * 4 + layerOf(p.y)];
  ok(k > 0, 'a pane finds no look'); const look = k > 255 ? listed[k - 256].look : k, got = KIT_NAMES[rows[look - 1]?.[0][0]]; // (a picture has one too, while it is not there yet)
  const low = +ground.has(p); of[low]++; if (got !== kit && !(layerOf(p.y) === top && over.get(cellOf(p)).includes(got))) wrong[low]++;
}
{ // as the shader goes about it: the cell before the pane's middle, and the picture beside it if the pane is that one's. Panes are at most as wide as a wall's bay
  let none = 0, other = 0, n = 0; const bad = [];
  for (const h of all) for (const p of h.panes) {
    if (p.y - h.b.down > LOW) continue;
    const l = p.r * 2, parts = Math.max(1, Math.round(l / 2));
    for (let i = 0; i < parts; i++) {
      const t = (i + 0.5) / parts, mx = p.x0 + (p.x1 - p.x0) * t, mz = p.z0 + (p.z1 - p.z0) * t, x = Math.floor((mx - p.nx * STEP) / CELL) - corner.x, z = Math.floor((mz - p.nz * STEP) / CELL) - corner.y;
      const k = image.data[(z * image.width + x) * 4 + layerOf(p.y)], m2 = l / parts * (p.y1 - p.y0); n += m2;
      if (!(k > 255)) { none += m2; bad.push([m2, `${h.ref} ${h.b.rooms[p.o.a].name} none`]); continue; }
      let j = k - 256, q = listed[j]; const s_ = () => (mx - q.x) * q.tx + (mz - q.z) * q.tz;
      if (Math.abs(p.nx * q.tz - p.nz * q.tx) < 0.95) { j = q.other[s_() < 0 ? 0 : 1] - 1; q = listed[j]; }
      if (!q) { none += m2; bad.push([m2, `${h.ref} ${h.b.rooms[p.o.a].name} none, at a corner ${mx.toFixed(1)} ${mz.toFixed(1)}`]); continue; }
      const up = p.y < q.y ? q.other[3] : p.y > q.y + q.h ? q.other[2] : 0; if (up) { j = up - 1; q = listed[j]; }
      if (s_() < q.c0) q = listed[j - 1]; else if (s_() > q.c1) q = listed[j + 1];
      const deep = (mx - q.x) * q.tz - (mz - q.z) * q.tx, at = (mx - q.x) * q.tx + (mz - q.z) * q.tz;
      if (q.ref !== h.ref || q.room !== p.o.a || Math.abs(deep) > 2.2 || at < q.x0 - 0.3 || at > q.x0 + q.w + 0.3 || p.y < q.y - 0.3 || p.y > q.y + q.h) { other += m2; bad.push([m2, `${h.ref} ${h.b.rooms[p.o.a].name}: ${q.ref} ${h.b.rooms[q.room]?.name} ${deep.toFixed(1)} ${at.toFixed(1)} of ${q.x0}..${(q.x0 + q.w).toFixed(1)}, ${q.c0}..${q.c1}, y ${p.y.toFixed(1)} of ${q.y}..${(q.y + q.h).toFixed(1)}`]); }
    }
  }
  const worst = bad.sort((a, b) => b[0] - a[0]).slice(0, 12).map(([m, t]) => `${t} ${m.toFixed(1)} m2`).join('; ');
  ok(none < n * 0.01, `${none.toFixed(0)} of ${n.toFixed(0)} m2 of ground-floor glass have no picture of their room: ${worst}`);
  ok(other < n * 0.02, `${other.toFixed(0)} of ${n.toFixed(0)} m2 of ground-floor glass show the picture of another room: ${worst}`);
  console.log(`front pictures: ${listed.length}, ${none.toFixed(0)} of ${n.toFixed(0)} m2 without one, ${other.toFixed(0)} with another room's`);
}
// THE SHEET'S WAY to the card as a player meets it (no ?view, no ?t): nothing of it counts before all of it is there, nothing is sent while the world is put together, then it comes up bit by bit.
{
  const U = pictureUniforms, D = U.frontDay.value, blank = U.frontSheet.value, was = [globalThis.fetch, globalThis.createImageBitmap]; let sent = 0, closed = false;
  const card = { initTexture() { sent++; }, copyTextureToTexture() { sent++; } };
  ok(D.w === 0, `before the sheet is there its pictures count ${D.w}, not 0: the glass shows an empty sheet`);
  globalThis.fetch = async () => ({ ok: true, blob: async () => ({}) }); globalThis.createImageBitmap = async () => ({ width: 64, height: 64, close() { closed = true; } });
  { const good = globalThis.fetch, room = memory.room; let asked = 0; globalThis.fetch = async () => { asked++; return { ok: false }; }; memory.room = 'bare'; await loadPictures(); memory.room = room; globalThis.fetch = good; ok(asked === 0, 'the start after a page died for want of memory fetches the pictures'); }
  await loadPictures(); [globalThis.fetch, globalThis.createImageBitmap] = was;
  feedPictures(card, 0.016, false, true); ok(sent === 0 && D.w === 0, 'the sheet is sent while the world is still being put together');
  let n = 0; for (; U.frontSheet.value === blank && n < 60; n++) { feedPictures(card, 0.016); ok(sent <= n + 1 && D.w === 0, 'more than one part of the sheet in a picture, or it counts before it is whole'); }
  ok(n < 60 && closed, 'the sheet never gets to the card');
  feedPictures(card, 0.016); ok(D.w > 0 && D.w < 0.1, `the pictures come at once (${D.w}), not bit by bit`);
  for (let i = 0; i < 80; i++) feedPictures(card, 0.016); ok(D.w === 1, 'the pictures never come up fully');
}
const houses = all.length;
// upstairs the made-up room is what one sees; on the ground floor only until the sheet of pictures is there (which room those show is held above)
ok(asked.length > 100 && wrong[0] < of[0] * 0.04, `upstairs ${wrong[0]} of ${of[0]} wide panes find another kind of room`);
ok(wrong[1] < of[1] * 0.11, `on the ground floor ${wrong[1]} of ${of[1]} wide panes find another kind of room before their picture is there`);
ok(bare.length < 40, `rooms without a wall or a floor: ${bare.length}: ${bare.slice(0, 20).join(', ')}`);
// (it was 3 while glass counted by its middle only; since 29 December 2026 what stands beside a door counts too: 31,266 to 10,473 m2)
ok(real > blank * 2.9, `only ${Math.round(real)} m2 of glass have their room behind them, ${Math.round(blank)} a wall (node tools/bake_fronts.mjs --blanks)`);
for (const [name, kit] of [['bicycle shop', 'bikes'], ['bakery and cafe 0', 'bakery'], ['lobby 0', 'lounge'], ['bedroom 0b', null], ['laundry -1', null], ['dining hall 0', 'dining'], ['staff kitchen -1', null], ['vestibule', 'entry'], ['stair hall 0', 'entry'], ['living room 0', 'parlour'], ['noodle bar', 'takeaway'], ['corner store 0', 'grocer'], ['cellar store -1', null]]) ok(kitFor({ name, use: '' }) === kit, `${name}: ${kitFor({ name, use: '' })}`);
ok(panes > 300, `only ${panes} panes in ${houses} houses`);
console.log(`front glass: ${checks} checks, ${panes} panes of ${houses} houses; ${Math.round(real)} m2 of glass with the real room behind them, ${Math.round(blank)} m2 with a wall (without the residences); ${file.looks.length} looks, ${image.width} x ${image.height} cells, ${(JSON.stringify(file).length / 1024).toFixed(1)} kB, ${wrong[0] + wrong[1]} of ${asked.length} wide panes with a neighbour's kind, ${bare.length} rooms without colours`);
