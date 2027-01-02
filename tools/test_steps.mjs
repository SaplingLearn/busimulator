// The work of the start in steps (src/baked.js): no step holds the page for long, and what is made in steps is what is made in one go.
//   node tools/test_steps.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SLICE, SLICE_ASKED, atOnce, eachOf, inSteps, setBreath } from '../src/baked.js';
import { addWallsSlowly, buildCollision } from '../src/collision.js';
import { orderOf } from '../src/light-cells.js';
import { openSky } from '../src/open-sky.js';

// ---- how long the page is held: short steps first, then long ones (the clock must not be looked at too seldom) ----
const busy = (ms) => { const t = performance.now(); while (performance.now() - t < ms); };
function* uneven() { for (let i = 0; i < 20_000; i++) yield; for (let i = 0; i < 60; i++) { busy(2); yield; } return 'done'; }
for (const [name, asked, most] of [['in the menu', false, SLICE[1]], ['after Play', true, SLICE_ASKED]]) {
  let from = performance.now(), longest = 0, pauses = 0;
  setBreath(() => { longest = Math.max(longest, performance.now() - from); pauses++; return new Promise((ok) => setTimeout(() => { from = performance.now(); ok(); })); }, () => asked);
  from = performance.now(); assert.equal(await inSteps(uneven()), 'done');
  assert.ok(longest < most + 8 * 2 + 20, `${name} a step held the page for ${longest.toFixed(0)} ms`); // (20: another program may come between)
  assert.ok(pauses >= 120 / (most + 18) - 1, `${name} only ${pauses} pauses`);
  console.log(`${name}: ${pauses} pauses, the longest stretch ${longest.toFixed(1)} ms`);
}
assert.ok(SLICE_ASKED <= 16, 'a picture is due every 16 ms, after Play too');
setBreath(null);

// ---- eachOf: everything once, in its order, with a pause after every n ----
{ const seen = []; let stops = 0; for (const _ of eachOf(new Set('abcdefg'), 3, (v, i) => seen.push(v + i))) stops++; assert.deepEqual([seen.join(), stops], ['a0,b1,c2,d3,e4,f5,g6', 2]); }

// ---- the lit windows' order: by group, and in a group as they came ----
{
  const n = 5000, pos = new Float32Array(n * 12); let s = 5; const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) / 4294967296);
  for (let i = 0; i < n; i++) { const x = (rnd() - 0.5) * 300, z = (rnd() - 0.5) * 300, a = Math.floor(rnd() * 8) * Math.PI / 4, c = Math.cos(a), d = Math.sin(a); pos.set([x, 3, z, x + c, 3, z + d, x + c, 5, z + d, x, 5, z], i * 12); }
  const order = orderOf(pos, n), put = new Float32Array(pos.length); order.forEach((i, k) => put.set(pos.subarray(i * 12, i * 12 + 12), k * 12));
  assert.equal(new Set(order).size, n); assert.ok(orderOf(put, n).every((i, k) => i === k), 'what stands in that order stays as it is'); // (so groups are together, and in them nothing changed places)
}

// ---- walls by the hundred: the same solids in the same order, the same answers ----
{
  const world = () => { const c = buildCollision({ models: { campuses: [{ id: 'charles-river', buildings: [] }] }, footprints: [] }); c.setBounds({ minX: -200, maxX: 200, minZ: -200, maxZ: 200 }); return c; };
  const walls = Array.from({ length: 1234 }, (_, i) => ({ ax: (i % 40) * 9 - 180, az: Math.floor(i / 40) * 9 - 150, bx: (i % 40) * 9 - 176, bz: Math.floor(i / 40) * 9 - 149, top: 2 + (i % 3), pad: 0.1 }));
  const a = world(), b = world(), plain = (c) => c.solids.map((s) => [s.kind, s.base, s.top, s.pad, ...s.rings.flatMap((r) => [...r])].join());
  assert.equal(a.addWalls(walls, 'post'), await addWallsSlowly(b, walls, 'post')); assert.deepEqual(plain(a), plain(b)); assert.equal(a.stats.walls, b.stats.walls);
  for (let i = 0; i < 400; i++) { const x = (i * 37) % 360 - 180, z = (i * 53) % 270 - 150, p = a.resolve(x, z, 0.35), q = b.resolve(x, z, 0.35); assert.deepEqual([p.x, p.z, p.hit], [q.x, q.z, q.hit]); }
}

// ---- the map of the roofs, in rows ----
{
  const w = 301, h = 207, top = Uint8Array.from({ length: w * h }, (_, i) => (i * 7919) % 251), sky = openSky({ minX: 0, minZ: 0, w, h, cell: 1 }, top), got = sky.halved(160, 110), of = (c, r) => (c < w && r < h ? top[r * w + c] : 0);
  for (let r = 0; r < 110; r++) for (let c = 0; c < 160; c++) assert.equal(got[r * 160 + c], [of(c * 2, r * 2), of(c * 2 + 1, r * 2), of(c * 2, r * 2 + 1), of(c * 2 + 1, r * 2 + 1)].sort((x, y) => y - x)[1]);
}

// ---- who makes something in one go and who in steps take the same road: no second copy of the work ----
for (const f of ['roadnet', 'light-cells', 'facing', 'transit-data', 'parked-bikes', 'vehicles', 'happenings/index']) assert.match(fs.readFileSync(new URL(`../src/${f}.js`, import.meta.url), 'utf8'), /=> atOnce\(\w+Steps\(/, f);
assert.equal(atOnce((function* () { yield; return 3; })()), 3);
console.log('steps: ok');
