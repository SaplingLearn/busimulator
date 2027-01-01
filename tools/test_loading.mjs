// node tools/test_loading.mjs: the loading screen's parts that need no browser (src/loading.js): downloads that fail, stop or
// are cut are begun anew and then reported; the bar only grows and ends at 100 %; its stages are those of the start. Then the menu's keys,
// focus and sizes (tools/menu_keys.mjs), where there is a Chromium.
import { fetchAhead } from '../src/ahead.js';
import { LATER, worldFile } from '../src/world-files.js';
import { inflated } from '../src/pack.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FILES, STAGES, createProgress, lostParts, patientFetch } from '../src/loading.js';
import { createFirstDraw } from '../src/first-draw.js';
import { createPace } from '../src/pace.js';
import { chipOf, defaultQuality, graphicsNote, oneLower, startQuality } from '../src/default-quality.js';

const quick = { tries: 3, again: 0.001, stall: 0.05 };
const body = (n, { stop = false, close = true } = {}) => new ReadableStream({ start(c) { c.enqueue(new Uint8Array(n)); if (stop) c.error(new Error('cut')); else if (close) c.close(); } });
const file = (n, o) => new Response(body(n, o), { headers: { 'content-length': String(o?.of ?? n) } });
/** A server that gives these answers one after the other; the last one for ever. */
function server(...answers) {
  const S = { asked: 0, async fetch(_, { signal }) {
    const r = answers[Math.min(S.asked++, answers.length - 1)]();
    if (r === 'silent') return new Promise((ok, no) => { signal.addEventListener('abort', () => no(signal.reason)); });
    if (r instanceof Error) throw r;
    return r;
  } };
  return S;
}
async function ask(S, init) {
  const seen = { bytes: [], failed: [] };
  const get = patientFetch(S.fetch, { bytes: (n, got, all) => seen.bytes.push([n, got, all]), failed: (n, why) => seen.failed.push([n, why]) }, quick);
  try { const r = await get('http://x/models/a.bin?v=1', init); seen.status = r.status; seen.size = (await r.arrayBuffer()).byteLength; } catch (err) { seen.error = err; }
  return seen;
}

{ const s = await ask(server(() => file(100))); assert.deepEqual([s.size, s.bytes, s.failed], [100, [['a.bin', 100, 100]], []]); }
{ const S = server(() => new Response('', { status: 503 }), () => new TypeError('no line'), () => file(9)), s = await ask(S); assert.deepEqual([S.asked, s.size, s.failed.length], [3, 9, 0]); }
{ const S = server(() => 'silent', () => file(9)), s = await ask(S); assert.deepEqual([S.asked, s.size, s.failed.length], [2, 9, 0]); }
{ const S = server(() => file(5, { of: 9 }), () => file(5, { stop: true }), () => file(9)), s = await ask(S); assert.deepEqual([S.asked, s.size], [3, 9], 'a short or cut file is not taken for a whole one'); }
{ const S = server(() => new Response('', { status: 503 })), s = await ask(S); assert.equal(S.asked, 3); assert.ok(s.error); assert.deepEqual(s.failed, [['a.bin', 'HTTP 503']]); }
{ const S = server(() => 'silent'), s = await ask(S); assert.equal(S.asked, 3); assert.ok(s.error); assert.match(s.failed[0][1], /nothing came/); }
{ const S = server(() => new Response('', { status: 404 })), s = await ask(S); assert.deepEqual([S.asked, s.status, s.failed.length], [1, 404, 1], 'what is not there is not asked for again'); }
{ const S = server(() => 'silent'), stop = new AbortController(), p = ask(S, { signal: stop.signal }); stop.abort(); const s = await p; assert.deepEqual([S.asked, s.failed.length], [1, 0], 'who asked may call it off'); assert.ok(s.error); }

{ // the bar
  const p = createProgress([['a', 1, 'A'], ['b', 1, 'B']], [['models/f.bin', 2]]);
  assert.deepEqual([p.value, p.text], [0, 'A']);
  p.file('f.bin', 0.5); assert.equal(p.value, 0.25);
  p.file('f.bin', 0.1); assert.equal(p.value, 0.25, 'begun anew: it does not go back');
  p.done('b'); assert.equal(p.value, 1); assert.equal(p.text, '');
}
{ // a worker tells of the bytes while they come, and has all of them; the big files the bar counts are there under these names
  const was = globalThis.fetch, told = []; let how = null;
  globalThis.fetch = async (_, o) => { how = o; return new Response(new ReadableStream({ async start(c) { for (const b of [[1, 2, 3], [4], [5, 6]]) { c.enqueue(new Uint8Array(b)); await new Promise((ok) => { setTimeout(ok, 260); }); } c.close(); } }), { headers: { 'content-length': '6' } }); };
  assert.deepEqual([...await inflated('x', { tell: (got, all) => told.push([got, all]), priority: 'low' })], [1, 2, 3, 4, 5, 6]);
  assert.deepEqual([told[0], told.at(-1), how], [[3, 6], [6, 6], { priority: 'low' }]);
  globalThis.fetch = was;
  const baked = ['first', ...LATER, 'near', 'detail'].map((f) => `${f}.bin`);
  for (const [path] of FILES) assert.ok(baked.includes(path) || /^models\//.test(path), path);
}
{ // pieces of a stage move the bar and are named
  const p = createProgress([['a', 1, 'A'], ['b', 1, 'B']], []);
  p.done('a'); p.part(30, 40); assert.deepEqual([p.value, p.text], [0.875, 'B, 30 of 40']);
  p.done('b'); assert.deepEqual([p.value, p.text], [1, '']);
}
{ // a long stage moves on while it is worked at, slower and slower, and is not done before it is
  const p = createProgress([['a', 1, 'A'], ['b', 1, 'B']], []);
  p.goes(1000); p.goes(1040); const early = p.value; assert.ok(early > 0.1 && early < 0.3, String(early));
  p.done('a', 1100); assert.equal(p.value, 0.5);
  const at = [0, 50, 100, 200, 9000].map((t) => { p.goes(1100 + t); return p.value; }), step = at.slice(1).map((v, i) => v - at[i]);
  assert.ok(step.every((d) => d > 0) && step[0] > step[1] && at.at(-1) < 0.93, at.join());
  p.done('b', 20000); assert.equal(p.value, 1);
}
{ // every shader is drawn with once; a driver that never finishes is not waited for for ever
  const draws = []; let slow = false, t = 0, on = null;
  const gl = new Proxy({ useProgram(p) { on = p; }, drawArrays() { draws.push(on); }, getProgramParameter: () => 0, getParameter: () => 32, fenceSync: () => ({}), getSyncParameter: () => (slow ? 0 : 1), SIGNALED: 1, isContextLost: () => false }, { get: (o, k) => o[k] ?? (() => 0) });
  const programs = Array.from({ length: 20 }, (_, i) => ({ program: i + 1 }));
  const draw = createFirstDraw({ getContext: () => gl, info: { programs }, getRenderTarget: () => null, setRenderTarget() {}, resetState() {} }, { texture: {}, samples: 0 }, { now: () => t, pause: async () => { t += 100; } });
  const told = []; assert.equal(await draw((n, all) => told.push(`${n}/${all}`)), true);
  assert.deepEqual(draws, programs.map((p) => p.program)); assert.equal(told.at(-1), '20/20');
  assert.equal(await draw(), true); assert.equal(draws.length, 20);
  programs.push({ program: 21 }); const beside = draw(); programs.push({ program: 22 }); assert.equal(draw(), beside); await beside; assert.deepEqual(draws.slice(20), [21, 22]); // only what is new, also what comes meanwhile
  slow = true; t = 0; programs.push({ program: 23 }); assert.equal(await draw(), false); assert.ok(t > 74_000 && t < 77_000, `${t}`);
}
{ // the empty canvas is not on the page while the driver is at the shaders, and comes with the first whole picture
  const read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
  assert.match(read('play.html'), /<canvas id="view" style="visibility: hidden">/); assert.match(read('src/main.js'), /if \(!sending && canvas\.style\.visibility\) canvas\.style\.visibility = '';/);
}
{ // every stage is a mark that the start sets, and in that order
  const read = (f) => fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8');
  const main = read('main.js'), rest = [...read('world-start.js').matchAll(/yield \['([\w-]+)'/g)].map((m) => m[1]);
  const said = (after) => [...main.matchAll(/(?:stage|join)\('([\w-]+)'\)/g)].map((m) => m[1]).filter((n) => (after ? ['world-files', 'culling', 'later-files'] : ['street-solids', 'shaders', 'settled']).includes(n));
  const order = [...said(true), ...rest, ...said(false)];
  let at = -1;
  for (const [name] of STAGES) { const i = order.indexOf(name); assert.ok(i > at, `stage ${name} is missing or out of order in ${order.join(' ')}`); at = i; }
}
for (const [hz, want] of [[30, 30], [59.94, 59.94], [60, 60], [60.05, 60.05], [75, 60], [120, 60], [144, 60], [165, 60], [240, 60]]) { // the limit of 60 pictures a second
  const due = createPace(60); let drawn = 0, worst = 0, before = 0;
  for (let i = 0; i < hz * 60; i++) { const now = 1000 * i / hz + Math.sin(i * 7.3) * 0.4; if (due(now)) { drawn++; worst = Math.max(worst, now - before); before = now; } }
  assert.ok(Math.abs(drawn / 60 - want) < 1.5, `${hz} Hz: ${drawn / 60} pictures a second`);
  assert.ok(worst < Math.max(1000 / hz, 1000 / 60) + 1000 / hz + 1, `${hz} Hz: a gap of ${worst} ms`);
}
{ const due = createPace(0); assert.ok(due(0) && due(0.1)); }
// the preset of a player who chose none, by the name the browser gives the graphics
for (const [gpu, want] of [
  ['ANGLE (NVIDIA Corporation, NVIDIA GeForce RTX 4060 Laptop GPU/PCIe/SSE2, OpenGL ES 3.2)', 'high'], ['NVIDIA GeForce GTX 980, or similar', 'high'],
  ['ANGLE (Intel, Mesa Intel(R) Iris(R) Xe Graphics (RPL-P), OpenGL ES 3.2)', 'low'], ['Intel(R) HD Graphics, or similar', 'low'], ['Intel(R) Arc(TM) Graphics', 'low'],
  ['ANGLE (Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11)', 'high'], ['Apple M2', 'high'], ['AMD Radeon RX 7800 XT', 'high'], ['Radeon R9 200 Series, or similar', 'high'],
  ['AMD Radeon(TM) Graphics', 'low'], ['AMD Radeon RX Vega 8 Graphics', 'low'], ['AMD Radeon 780M (radeonsi)', 'low'], ['Google SwiftShader', 'low'], ['', 'high'],
]) assert.equal(defaultQuality({ gpu, cores: 16 }), want, gpu);
assert.equal(defaultQuality({ gpu: 'Apple GPU', mobile: true }), 'medium');
assert.equal(defaultQuality({ gpu: 'NVIDIA', lowered: oneLower('high') }), 'medium');
assert.equal(defaultQuality({ gpu: 'Intel', lowered: 'medium' }), 'low');

// what draws, a choice made on another chip, and what the settings page says about it
const INTEL = 'ANGLE (Intel, Mesa Intel(R) Iris(R) Xe Graphics (RPL-P), OpenGL ES 3.2)', CARD = 'NVIDIA GeForce GTX 980, or similar', SOFT = 'llvmpipe (LLVM 19.1, 256 bits)';
for (const [gpu, want] of [[INTEL, 'shared'], ['Intel(R) HD Graphics, or similar', 'shared'], ['AMD Radeon 780M (radeonsi)', 'shared'], ['AMD Radeon RX 7800 XT', 'card'], ['Apple M2', 'card'], [CARD, 'card'], [SOFT, 'software'], ['Google SwiftShader', 'software'], ['', '']]) assert.equal(chipOf(gpu), want, gpu);
const start = (o) => { const r = startQuality({ cores: 16, ...o }); return `${r.name} ${r.source} ${r.left}`; };
assert.equal(start({ gpu: INTEL, saved: 'high', savedChip: 'card' }), 'low auto high'); // chosen on the card, drawn by the weaker chip today
assert.equal(start({ gpu: INTEL, saved: 'high', savedChip: 'shared' }), 'high saved null'); // chosen on this one: his choice
assert.equal(start({ gpu: INTEL, saved: 'high' }), 'high saved null'); // from before the chip was kept
assert.equal(start({ gpu: SOFT, saved: 'medium', savedChip: 'shared' }), 'low auto medium');
assert.equal(start({ gpu: INTEL, saved: 'low', savedChip: 'card' }), 'low saved null');
assert.equal(start({ gpu: CARD, saved: 'low', savedChip: 'shared' }), 'low saved null');
assert.equal(start({ gpu: '', saved: 'high', savedChip: 'card' }), 'high saved null');
assert.equal(start({ gpu: CARD }), 'high auto null');
const WIN = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/140', MAC = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605', LINUX = 'Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0';
for (const gpu of [CARD, 'Apple M2', 'AMD Radeon RX 7800 XT', '']) assert.equal(graphicsNote({ gpu, system: WIN }), null, gpu);
assert.equal(graphicsNote({ gpu: INTEL, system: 'Mozilla/5.0 (Linux; Android 15) Mobile' }), null);
assert.match(graphicsNote({ gpu: INTEL, system: WIN }).how.join(), /^If your computer has a separate graphics card, open Windows/);
assert.match(graphicsNote({ gpu: INTEL, system: MAC }).how.join(), /Automatic graphics switching/);
assert.match(graphicsNote({ gpu: INTEL, system: LINUX }).how.join(), /Discrete Graphics Card/);
assert.equal(graphicsNote({ gpu: SOFT, system: LINUX }).how.length, 2); assert.match(graphicsNote({ gpu: SOFT, system: LINUX }).how[0], /In Firefox/);
assert.match(graphicsNote({ gpu: INTEL, system: WIN, left: 'high' }).text, /lower than your last choice/);

// what is told of files that did not come: what it means, no file name
assert.equal(lostParts(['way-1.bin', 'kit.bin']), 'The inside of the buildings');
assert.equal(lostParts(['roadnet.json', 'beyond.bin', 'who-knows.bin']), 'The traffic, the city around the campus and a part of the campus');

// what the front page fetches ahead of the game: scripts by the names in its page, then the first files; nothing where the line is paid by the byte
{
  const asked = [], get = (gone) => async (url, o) => { asked.push(url); assert.equal(o.priority, 'low'); return { ok: url !== gone, text: async () => '<script type="module" crossorigin src="/assets/play-1.js"></script><link rel="modulepreload" href="/assets/three-2.js"><link rel="icon" href="/favicon.ico">', arrayBuffer: async () => null }; };
  const files = ['first.bin', 'atlas.png', 'near.bin'].map((n) => worldFile(n, { 'first.bin': 'first.1.bin', 'atlas.png': 'atlas.2.png', 'near.bin': 'near.3.bin' }));
  const all = ['/assets/play-1.js', '/assets/three-2.js', ...files];
  assert.deepEqual(await fetchAhead({ get: get(), files, line: undefined }), all);
  assert.deepEqual(asked, ['/play', ...all]); asked.length = 0;
  assert.deepEqual(await fetchAhead({ get: get('/world/first.1.bin'), files, line: { effectiveType: '4g' } }), all.slice(0, 2));
  asked.length = 0;
  for (const line of [{ saveData: true, effectiveType: '4g' }, { effectiveType: '3g' }]) assert.deepEqual(await fetchAhead({ get: get(), files, line }), []);
  assert.deepEqual(await fetchAhead({ get: get(), line: undefined }), []); // the dev server
  assert.deepEqual(await fetchAhead({ get: async () => { throw new Error('no line'); }, files, line: undefined }), []);
  assert.equal(asked.length, 0);
}

// the menu by its keys alone, in a real browser (no graphics card is used)
await (await import('./menu_keys.mjs')).default();
await (await import('./test_updated.mjs')).default(); // the site is updated under the page
console.log('loading: ok');
