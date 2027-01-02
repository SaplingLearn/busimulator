#!/usr/bin/env node
// The evening shower, the snowflakes and the rainbow (src/shower.js, src/weather.js, src/sky.js): when it falls, where it stays dry, what it costs.
//   node --expose-gc tools/test_shower.mjs        some seconds, without a browser: the shaders' own rules are held against the text
import fs from 'node:fs';
import zlib from 'node:zlib';
import * as THREE from 'three';
import { createClock } from '../src/clock.js';
import { BOX, CYCLE, PIECES, createShower, isCovered, pieces, speedOf } from '../src/shower.js';
import { bakeDecks } from '../src/look-fields.js';
import { lookUniforms } from '../src/look.js';
import { OPEN_SKY_PATH, readOpenSky } from '../src/open-sky.js';
import { createSky } from '../src/sky.js';
import { createDecks, markDecks } from '../src/streets/decks.js';

let failures = 0;
const check = (ok, label, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail !== '' ? `  (${detail})` : ''}`); if (!ok) failures++; };
const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url)), text = (f) => read(f).toString();
const keys = []; globalThis.addEventListener = (type, f) => { if (type === 'keydown') keys.push(f); };
const { bowAt, createWeather, fallAt, wetAt } = await import('../src/weather.js');
const clockAt = (h) => { const c = createClock(new URLSearchParams('t=1'), () => 1); c.setHours(h); return c; }, up = (h) => clockAt(h).sunDir.y;

const params = new URLSearchParams(''), camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 3000), player = { position: new THREE.Vector3() }; camera.position.set(100, 1.7, -30); camera.lookAt(140, 1.7, -30); camera.updateMatrixWorld();
const weatherOf = (query) => { const params = new URLSearchParams(query), uBow = { value: 9 }, ctx = { params, camera, player, clock: clockAt(18), dayNight: { sky: { material: { uniforms: { uBow } } } } }, w = createWeather(ctx); w.fall = createShower(ctx); w.fall.mesh.onBeforeRender({ getCurrentViewport: (v) => v.set(0, 0, 1, 1) }, null, camera); return { ctx, w, uBow, to(h) { ctx.clock.setHours(h); for (let i = 0; i < 200; i++) w.update(0.05); return w; } }; };

console.log('what it costs'); // (first: as in the game, where every function meets one sort of thing only)
{
  const g = weatherOf(''); g.to(18.33); let each = Infinity;
  for (let k = 0; k < 6; k++) { for (let i = 0; i < 1e5; i++) g.w.update(0.0001); globalThis.gc?.(); const h0 = process.memoryUsage().heapUsed; for (let i = 0; i < 1e5; i++) g.w.update(0.0001); each = Math.min(each, (process.memoryUsage().heapUsed - h0) / 1e5); } // (the least of six: V8 makes the code anew meanwhile)
  check(!globalThis.gc || each < 100, 'nothing is allocated from picture to picture', `${each.toFixed(0)} bytes: some numbers that V8 puts on the heap${globalThis.gc ? '' : ', not looked at: --expose-gc'}`);
}

console.log('when');
{
  const step = 1 / 600, wrong = [], dryGround = []; let wet = 0, snow = 0, n = 0;
  for (let h = 0; h < 24; h += step, n++) {
    const f = fallAt(h); if (f > 0 && (h < 18.14 || h > 19)) wrong.push(h.toFixed(2)); if (f > 0) wet++; if (fallAt(h, 'winter') > 0) snow++;
    if (f > 0 && wetAt(Math.min(23.99, h + 0.12)) <= 0) dryGround.push(h.toFixed(2));
    if (fallAt(h, 'spring') !== f || fallAt(h, 'autumn') !== f || fallAt(h, 'summer', 0.45) !== 0 || fallAt(h, 'winter', 0) !== 0) wrong.push(`${h.toFixed(2)}!`);
  }
  check(!wrong.length, 'it rains from 18:09 to 19:00 and at no other hour, and never on ground that somebody holds', wrong.slice(0, 5).join());
  check(!dryGround.length, 'the ground is wet some seconds after it has begun', dryGround.slice(0, 5).join());
  check(wetAt(19) > 0.75 && wetAt(20) > 0.8 && wetAt(11) === 0 && wetAt(14) === 0 && wetAt(18.1) === 0, 'the streets are wet when it ends and dry by the late morning', `${wetAt(19).toFixed(2)} at 19:00`);
  check([[0, 0.85], [6, 0.7], [7.25, 0.525], [8.5, 0.35], [9.75, 0.175], [11, 0], [13, 0], [17.8, 0]].every(([h, v]) => Math.abs(wetAt(h) - v) < 1e-9), 'mornings, noon and the first minutes of the evening are as wet as they were');
  check(wet / n < 0.05 && snow / n <= 0.3, 'dry most of the time', `rain ${(wet / n * 100).toFixed(1)} %, in winter snow ${(snow / n * 100).toFixed(1)} % of the day`);
  check(fallAt(10, 'winter') > 0.2 && fallAt(17.9, 'winter') > 0.2 && fallAt(22, 'winter') > 0.2 && fallAt(13, 'winter') === 0, 'in winter it snows where a morning, an evening and a night begin, not at noon');
}

console.log('the rainbow');
{
  check(bowAt(1, up(19)) === 0 && bowAt(1, up(18.8)) === 0 && bowAt(1, up(3)) === 0 && bowAt(0, up(18.33)) === 0, 'none without rain, none when the sun is down');
  check(bowAt(1, up(18.33)) > 0.9 && bowAt(1, up(18.6)) < 0.6, 'whole at 18:20, fainter as the sun goes', `${bowAt(1, up(18.33)).toFixed(2)}, at 18:36 ${bowAt(1, up(18.6)).toFixed(2)}`);
  const s = clockAt(18 + 1 / 3).sunDir, top = 42 - Math.asin(s.y) * 180 / Math.PI, east = Math.atan2(-s.x, s.z) * 180 / Math.PI;
  check(top > 34 && top < 42 && east > 90 && east < 115, 'at 18:20 its top stands over the east-south-east, along the avenue', `${top.toFixed(0)} degrees high, compass ${east.toFixed(0)}`);
  const sh = createSky().mesh.material.fragmentShader, at = sh.indexOf('if (uBow > 0.0'), bow = sh.slice(at, sh.indexOf('// ---- stars', at));
  check(at > 0 && /acos\(clamp\(-cs/.test(bow) && /cs = dot\(d, sunDir\)/.test(sh), 'the shader measures from the point opposite the sun, and only while there is one');
  // the colours, worked out again here: violet inside, red outside, about half as wide as a hand
  const [c, w] = [/\(vec3\(t\) - vec3\(([^)]+)\)\) \/ vec3\(([^)]+)\)/.exec(sh)].flatMap((m) => [m[1], m[2]].map((v) => v.split(',').map(Number))), from = Number(/\(a - ([\d.]+)\) \/ ([\d.]+)\)/.exec(bow)[1]), wide = Number(/\(a - ([\d.]+)\) \/ ([\d.]+)\)/.exec(bow)[2]);
  const most = (k) => from + c[k] * wide; check(most(2) < most(1) && most(1) < most(0) && most(2) > 40 && most(0) < 43 && w.every((v) => v < 0.3), 'blue lies inside, red outside', `${most(2).toFixed(1)}, ${most(1).toFixed(1)}, ${most(0).toFixed(1)} degrees`);
  check(Number(/BOW = ([\d.]+)/.exec(sh)[1]) <= 0.12, 'and it is rather too faint than too strong');
}

console.log('where it is dry');
{
  const data = JSON.parse(text('public/data/ground.json')), b = data.bounds; markDecks(data);
  const fit = (cell) => [Math.ceil((b.maxX - b.minX) / cell) * cell, Math.ceil((b.maxZ - b.minZ) / cell) * cell], [W, H] = fit(1.5); lookUniforms.lookBox.value.set(b.minX, b.minZ, 1 / W, 1 / H); // as bakeFields() does
  bakeDecks(b, createDecks(data));
  const packed = read(`public/${OPEN_SKY_PATH}`), sky = await readOpenSky(packed[0] === 0x1f ? zlib.gunzipSync(packed) : packed); sky.intoDecks();
  const covered = [['a shelter at the stop before the chapel', 12, 1.6, -15], ['the glass canopy at Kenmore', 975, 2, 122], ['the chapel', 88, 2, -75], ['the bridge over the river, from below', -262, -2, -300]], open = [['the square before the chapel', 78, 1.7, -30], ['the middle of the avenue', 575, 1.7, 12], ['the lawn above the river', 88, 1.7, -165], ['over the canopy at Kenmore', 975, 9, 122], ['over the chapel', 88, 40, -75], ['the river', 300, -3, -330]];
  const wet = covered.filter(([, x, y, z]) => !isCovered(x, y, z)).map((p) => p[0]), dry = open.filter(([, x, y, z]) => isCovered(x, y, z)).map((p) => p[0]);
  check(!wet.length, 'under a shelter, a canopy, a bridge and in a building nothing falls', wet.join()); check(!dry.length, 'on squares, streets, lawns, the river and over the roofs it does', dry.join());
  // the map of the decks has cells of 2 m, the one that lookBox belongs to 1.5 m: at the far edge the two are not equally long
  const { data: px, width: w2, height: h2 } = lookUniforms.lookDeck.value.image, top = (c, r) => Math.max(px[(r * w2 + c) * 4] / 255 * 20, px[(r * w2 + c) * 4 + 2] / 255 * 127.5); let off = 0, asked = 0;
  for (let r = 0; r < h2; r += 3) for (let c = 0; c < w2; c++) for (const u of [0.04, 0.96]) { const roof = top(c, r); asked++; if (isCovered(b.minX + (c + u) * 2, 1.7, b.minZ + (r + u) * 2) !== (roof > 0.3 && roof > 1.7)) off++; }
  check(off === 0, 'each cell of the map lies where it was measured, to the far corner', `${off} of ${asked} points in the wrong one`);
}

console.log('the pieces');
{
  const a = pieces(), cells = new Set(), first = new Set(); for (let i = 0; i < a.length; i += 4) { const k = [0, 1, 2].map((j) => Math.floor(a[i + j] * 6)).join(); cells.add(k); if (i < 300 * 4) first.add([0, 1, 2].map((j) => Math.floor(a[i + j] * 4)).join()); }
  check(a.length === PIECES[2] * 4 && a.every((v) => v >= 0 && v < 1) && cells.size === 216 && first.size === 64, 'they fill the box evenly, the first three hundred too', `${cells.size} of 216, ${first.size} of 64 parts`);
  check(PIECES[2] * 2 <= 2400 && PIECES[0] <= 300, 'at most 2,400 triangles in one draw call', PIECES.map((n) => n * 2).join(', '));
  let off = 0; for (const snow of [true, false]) for (let own = 0; own < 1; own += 0.01) { const boxes = speedOf(own, snow) * CYCLE / BOX[1]; off = Math.max(off, Math.abs(boxes - Math.round(boxes))); }
  check(off < 1e-9 && speedOf(0, false) > 7 && speedOf(0.99, false) < 9.2 && speedOf(0, true) > 0.8 && speedOf(0.99, true) < 1.5, 'nothing jumps when their time goes round', `rain ${speedOf(0, false).toFixed(1)} to ${speedOf(0.99, false).toFixed(1)} m/s, snow ${speedOf(0, true).toFixed(1)} to ${speedOf(0.99, true).toFixed(1)}`);
  const fall = createShower({ params }), c = { camera, player }, m = fall.mesh, U = fall.uniforms, sh = { uniforms: {}, vertexShader: THREE.ShaderLib.basic.vertexShader, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  m.material.onBeforeCompile(sh); const own = sh.vertexShader + sh.fragmentShader;
  check(/vec4 vFall, vFallC;/.test(sh.fragmentShader) && sh.fragmentShader.includes('diffuseColor = vec4(vFallC.rgb, a);') && sh.vertexShader.includes('fallWrap(p)') && !/undefined|NaN|\$\{/.test(own) && !/\bLOOK_LEVEL\b/.test(own.replace(/#define[^\n]*/g, '')), 'its shader is whole, and the same at every level');
  check((sh.vertexShader.match(/uniform sampler2D ([^;]+)/g) ?? []).join().split(',').length <= 8 && sh.uniforms.lookDeck === lookUniforms.lookDeck, 'it reads the maps that are there, and few');
  check(sh.vertexShader.includes('sampler2D lookDeck') && /deck\.r \* 20\.0, deck\.b \* 127\.5/.test(sh.vertexShader), 'the same heights as here');
  fall.update(0.016, c, 0, false); check(m.visible && fall.count === 0, 'before the first picture it is there without a piece: its shader is asked for');
  m.onBeforeRender({ getCurrentViewport: (v) => v.set(0, 0, 1280, 720) }, null, camera); fall.update(0.016, c, 0, false); check(!m.visible, 'then it is gone while it is dry');
  check(Math.abs(U.uFall.value.w * 720 / 2 - Math.tan(Math.PI / 6)) < 1e-6, 'it knows how wide a pixel is', `${(U.uFall.value.w * 5000).toFixed(1)} mm in 5 m`);
  const counts = [0, 1, 2].map((l) => { lookUniforms.lookState.value.y = l; fall.update(0.016, c, 1, false); return fall.count; }); check(counts.join() === PIECES.join() && m.visible, 'more on a better preset', counts.join());
  fall.update(0.016, c, 0.25, true); check(fall.count === 300 && U.uFall.value.z === 1, 'a little is a part of them, and snow is snow');
  const at = U.uFallAt.value; check(Math.hypot(at.x - camera.position.x, at.z - camera.position.z) < BOX[0] / 2 - 4 && at.x > camera.position.x + 5, 'the box stands before the eye and still round it');
  camera.position.y = 120; camera.updateMatrixWorld(); fall.update(0.016, c, 1, false); check(fall.count === 0 && !m.visible, 'from high over the player nothing is seen of it'); player.position.y = 118; fall.update(0.016, c, 1, false); check(fall.count === PIECES[2], 'but whoever flies up there is in it');
  camera.position.y = 1.7; player.position.y = 0; camera.updateMatrixWorld();
  const frame = { p: new Float64Array(30).map((_, i) => i) }; fall.update(0.016, { camera, player, ride: { on: true, frame } }, 1, false); check(U.uFallCar.value[4].toArray().join() === '24,26,27,29' && U.uFallCarTop.value === 1 + 3.6, 'the trolley he rides in is a roof'); fall.update(0.016, c, 1, false); check(U.uFallCarTop.value < -1000, 'and is none when he is out');
  for (let i = 0; i < 90000; i++) fall.update(0.016, c, 1, i > 45000); const F = U.uFall.value, w = U.uFallWind.value; check(F.x >= 0 && F.x < CYCLE && w.x >= 0 && w.x < BOX[0] && w.y >= 0 && w.y < BOX[2], 'after 24 minutes its numbers are still small enough for a shader');
  const still = createShower({ params: new URLSearchParams('t=40') }); still.update(0.1, c, 1, false); still.update(0.1, c, 1, false); check(still.uniforms.uFall.value.x === 0 && still.uniforms.uFallWind.value.x === 0, 'in a picture with ?t= they hang still');
}

console.log('the weather sees to it');
{
  const g = weatherOf(''), log = []; for (const h of [10, 13, 17.8, 18.1, 18.33, 18.7, 19.05, 20, 22]) { g.to(h); log.push([h, g.w.falling, g.uBow.value, g.w.fall.count, g.w.wet]); }
  check(log.every(([h, f, b, n]) => (h > 18.15 && h < 19 ? f === 1 && n === PIECES[2] : f === 0 && n === 0 && b === 0)) && log[4][2] > 0.9, 'an evening goes by: dry, shower and rainbow, dry', log.filter((l) => l[1]).map(([h, , b]) => `${h}: bow ${b.toFixed(2)}`).join('; '));
  check(log[6][4] > 0.75 && log[2][4] === 0, 'and leaves wet streets');
  g.to(18.33); const press = (o = {}) => { for (const f of keys.slice(-1)) f({ code: 'KeyP', preventDefault() {}, ...o }); }; press(); for (let i = 0; i < 200; i++) g.w.update(0.05); check(g.w.falling === 0 && g.w.wet === 0 && g.uBow.value === 0, 'P for dry ends it'); press(); press(); press(); for (let i = 0; i < 200; i++) g.w.update(0.05); check(g.w.falling === 1, 'and by the hour brings it back');
  const h = weatherOf('rain=1'); h.to(13); check(h.w.falling === 1 && h.w.wet > 0.8 && h.uBow.value === 1, '?rain=1 holds it at any hour, on wet ground');
  const d = weatherOf('rain=1&wet=0'); d.to(13); check(d.w.falling === 0 && d.w.wet === 0, 'not on ground that is held dry'); const e = weatherOf('rain=1&wet=1'); e.to(13); check(e.w.falling === 1 && e.w.wet === 1, 'on ground that is held wet it does');
  const s = weatherOf('season=winter'); s.to(10); check(s.w.falling > 0.2 && s.w.snows && s.uBow.value === 0 && s.w.fall.uniforms.uFall.value.z === 1 && s.w.wet >= wetAt(10) && s.w.wet < 0.5, 'snow makes no rainbow and does not wet the ground as rain does'); s.to(18.33); check(s.uBow.value === 0 && s.w.snows, 'nor in the evening');
}

console.log('in the game');
{
  const start = text('src/world-start.js'), i = start.indexOf('sky.deckSteps()'), j = start.indexOf('createShower(ctx)'); check(i > 0 && j > i && start.indexOf('bakeDecks(data.bounds') < i, 'the roofs are in the map before anything falls'); check(text('index.html').includes("'/play' + location.search"), 'the first page hands ?rain on to the game');
}
console.log(failures ? `\n${failures} CHECK(S) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
