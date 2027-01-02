// What the river mirrors from beyond the picture, and what swims in it, without a browser: does a house stand in the mirror where geometry
// says it must, does what is nearer hide what is farther, do windows keep their hours; do the fish stay in the water, turn away and settle?
//   node tools/test_water.mjs
import * as THREE from 'three';
import { COLS, LIGHT, ROWS, STEEP, BEND, column, enterDecks, enterHouses, enterLights, enterTrees, enterWater, rowOf, surveyMap } from '../src/streets/skyline.js';
import { WATER_LOW } from '../src/streets/water-light.js';
import { FISH, SHOALS, createWaterLife, lifeUniforms } from '../src/streets/water-life.js';

let bad = 0;
const check = (ok, name, note = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`); if (!ok) bad++; };
const all = (steps) => { for (const _ of steps); };

// ---- a river 200 m wide along z = 0, a red house 40 m high and 20 m wide on its far side, a grey one of 60 m behind it, one tree before it -------------
const box = { x0: -400, x1: 400, z0: -600, z1: 200 }, M = surveyMap(box), WATER = WATER_LOW;
all(enterWater(M, (x, z) => (z > -200 && z < 0 ? 5 : 0)));
const house = (x0, x1, z0, z1, h) => { const v = [], q = (a, b, c, d) => v.push(...a, ...b, ...c, ...a, ...c, ...d);
  q([x0, 0, z1], [x1, 0, z1], [x1, h, z1], [x0, h, z1]); q([x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0]); q([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, h, z1]); q([x0, 0, z0], [x0, 0, z1], [x0, h, z1], [x0, h, z0]);
  q([x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]); return new THREE.Float32BufferAttribute(v, 3); };
all(enterHouses(M, house(-10, 10, -260, -240, 40), null, (i, o) => { o[0] = 0.5; o[1] = o[2] = 0.05; }));
all(enterHouses(M, house(-30, 30, -330, -300, 60), null, (i, o) => { o[0] = o[1] = o[2] = 0.3; }));
all(enterTrees(M, [{ x: 60, z: -215, h: 12, w: 8, kind: 'elm' }]));
const window_ = [-1, 20, -240, 1, 20, -240, 1, 22, -240, -1, 22, -240]; // two metres of light on the red house, on from 18:00 to 23:00
all(enterLights(M, { position: new THREE.Float32BufferAttribute(window_, 3), col: new Uint8Array(16).fill(255), sched: new Uint8Array([60, 110, 60, 110, 60, 110, 60, 110]), n: 1, gain: 1 }, { n: 1, x: [60], y: [6], z: [-203] }));

const out = new Uint8Array(COLS * ROWS * 8), eye = [0, 1.7, 10], sun = { x: 0.3, y: 0.6, z: 0.74 };
const colAt = (x, z) => { const a = Math.atan2(z - eye[2], x - eye[0]) / (2 * Math.PI); return Math.round((((a % 1) + 1) % 1) * COLS - 0.5); };
const look = (x, z, hour = -1) => { const c = colAt(x, z); column(M, out, c, ...eye, sun, 1, hour); return { px: (r, k) => out[c * ROWS * 8 + r * 4 + k], glow: (r, k) => out[c * ROWS * 8 + (ROWS + r) * 4 + k] }; };
const rowFor = (y, d) => rowOf((y - (2 * WATER - eye[1])) / d); // the row where the mirror shows height y at distance d
{
  const c = look(0, -240), top = Math.max(...Array.from({ length: ROWS }, (_, r) => (c.px(r, 3) ? r : -1)));
  check(Math.abs(top + 1 - rowFor(60, 310)) < 1.2 || Math.abs(top + 1 - rowFor(40, 250)) < 1.2, 'the skyline ends where the higher of two houses ends', `row ${top + 1}, ${rowFor(60, 310).toFixed(1)} and ${rowFor(40, 250).toFixed(1)}`);
  const red = Math.floor(rowFor(30, 250)), grey = Math.floor(rowFor(55, 310));
  check(c.px(red, 0) > 2 * c.px(red, 1), 'the near house is red', `${c.px(red, 0)} ${c.px(red, 1)}`);
  check(rowFor(60, 310) - rowFor(40, 250) < 2 || Math.abs(c.px(grey, 0) - c.px(grey, 1)) < 25, 'the one behind it stands over its roof in its own colour');
  const d = (r) => 12 / (c.glow(r, 3) / 255) ** 2; check(Math.abs(d(red) - 250) < 12, 'and it knows how far away the house is', `${d(red).toFixed(0)} m`);
}
{
  const c = look(20, -240); let n = 0; for (let r = Math.ceil(rowFor(2, 250)); r < Math.floor(rowFor(58, 322)); r++) n += c.px(r, 3) ? 1 : 0;
  check(n > 5 && c.px(Math.floor(rowFor(30, 320)), 0) < 2 * c.px(Math.floor(rowFor(30, 320)), 1), 'beside the red house the grey one shows');
  const s = look(-150, -240); let up = 0; for (let r = Math.ceil(rowFor(1, 270)); r < ROWS; r++) up += s.px(r, 3) ? 1 : 0; check(up === 0, 'where nothing stands there is sky');
  const t = look(60, -215); check(t.px(Math.floor(rowFor(8, 233)), 1) > t.px(Math.floor(rowFor(8, 233)), 0), 'the tree is green');
}
{
  const r = Math.floor(rowFor(21, 250)), sum = (c) => c.glow(r, 0) + c.glow(r - 1, 0) + c.glow(r + 1, 0);
  check(sum(look(0, -240, 20)) > 60, 'at 20:00 the window is lit', `${sum(look(0, -240, 20))}`); check(sum(look(0, -240, 24)) === 0 && sum(look(0, -240)) === 0, 'at midnight and by day it is dark');
  let lamp = 0; const c = look(60, -203, 24); for (let q = 0; q < ROWS; q++) lamp = Math.max(lamp, c.glow(q, 0)); check(lamp > 60, 'the lamp on the far path shines all night', `${lamp}`);
}
{ // a bridge: air under it, and what stands beyond shows there
  const B = surveyMap(box); all(enterWater(B, (x, z) => (z > -400 && z < 0 ? 5 : 0)));
  all(enterDecks(B, { legs: [{ length: 700, thick: 1, kind: 'bridge' }], station: (l, s) => ({ x: -350 + s, z: -100, y: 7, nx: 0, nz: 1, l: 6, r: 6 }) }));
  const c = colAt(0, -100); column(B, out, c, ...eye, sun, 1, -1);
  const r = (y, d) => out[c * ROWS * 8 + Math.floor(rowFor(y, d)) * 4 + 3];
  check(r(7, 105) === 255 && r(3.5, 105) === 0, 'a bridge is a slab with air under it');
}
{
  let ms = Infinity; for (let n = 0; n < 4; n++) { const t0 = performance.now(); for (let c = 0; c < COLS; c++) column(M, out, c, ...eye, sun, 1, 20); ms = Math.min(ms, performance.now() - t0); }
  check(ms < 200, 'all the way round takes a fraction of a second, a block of 32 far less than a frame', `${ms.toFixed(0)} ms for ${COLS} directions`);
}
check(LIGHT > 1 && STEEP > 0.3 && BEND >= 1, 'the picture\'s scale');

// ---- fish -----------------------------------------------------------------------------------------------------------------------------
{
  const edges = [{ ax: -100, az: 0, bx: 100, bz: 0, nx: 0, nz: -1, L: 200 }], shore = 1.9; // the water north of z = -1.9
  const life = createWaterLife({ edges, covered: () => false, nearBank: (x, z) => Math.max(0, -z - shore) });
  check(life.places > 8, 'there are places for shoals along 200 m of bank', `${life.places}`);
  const ctx = { clock: { seconds: 100 }, player: { position: { x: 0, y: 0, z: 14 } }, camera: { position: { x: 0, y: 1.7, z: 14 } } }, f = life.fish, N = SHOALS * FISH;
  let dry = 0, out_ = 0, fastest = 0, turned = 0, last = null;
  const run = (s) => { for (let k = 0; k < s * 30; k++) { ctx.clock.seconds += 1 / 30; life.update(1 / 30, ctx, null); for (let i = 0; i < N; i++) { if (f.z[i] > -shore) dry++; if (f.z[i] < -shore - 7) out_++; fastest = Math.max(fastest, f.v[i]); if (last) turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(f.dir[i] - last[i]), Math.cos(f.dir[i] - last[i])))); } last = Float64Array.from(f.dir); } };
  run(120); const calm = fastest;
  check(!dry && !out_, 'left alone they stay in the shallows', `${dry} on land, ${out_} far out`); check(calm < 0.6, 'and take their time', `${calm.toFixed(2)} m/s`); check(turned < 0.45, 'nobody turns on the spot', `${turned.toFixed(2)} rad a frame`);
  let spread = 0; for (let k = 0; k < SHOALS; k++) { let mx = 0, mz = 0; for (let i = k * FISH; i < (k + 1) * FISH; i++) { mx += f.x[i] / FISH; mz += f.z[i] / FISH; } for (let i = k * FISH; i < (k + 1) * FISH; i++) spread = Math.max(spread, Math.hypot(f.x[i] - mx, f.z[i] - mz)); } check(spread < 2.2, 'a shoal keeps together', `${spread.toFixed(2)} m`);
  const mx = f.x[0], mz = f.z[0]; ctx.player.position.x = mx; ctx.player.position.z = 0; fastest = 0; const before = Math.hypot(f.x[0] - mx, f.z[0]); run(2.5); const after = Math.hypot(f.x[0] - mx, f.z[0]);
  check(fastest > 0.9 && after > before + 0.4, 'whoever comes near frightens them', `${fastest.toFixed(2)} m/s, from ${before.toFixed(1)} to ${after.toFixed(1)} m; first at ${mz.toFixed(1)}`); check(!dry, 'and not onto the land');
  life.update(1 / 30, ctx, null); const u = lifeUniforms.uFish.value[0].x; life.update(1 / 30, ctx, null); check(lifeUniforms.uFish.value[0].x === u, 'a frozen clock holds them still');
}
console.log(bad ? `${bad} check(s) FAILED` : 'all water checks passed'); process.exit(bad ? 1 : 0);
