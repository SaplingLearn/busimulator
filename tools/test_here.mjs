// Links that lead somewhere (src/here.js, src/share-pages.js, tools/vite-share.mjs):  node tools/test_here.mjs
//   pages    each of the seven addresses is the game's page with its own title, words and picture, the scripts are the same; a line that is missing stops the build
//   address  there and back; whatever makes no sense is ignored
//   menu     what a page and a link say about stop and hour (src/menu.js), and which of them wins
//   ground   in the real world: a link is where one stood; from a road, a wall, a parked car, the river it leads to a free place near by, on foot from the start; W moves him on
//   links    from a room, a car, a trolley, the air; copied, shared, neither
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { createClock, readWhen } from '../src/clock.js';
import { fromWorld, toWorld } from '../src/frame.js';
import { footing } from '../src/land.js';
import { clockText, createGround, createHere, linkTo, passOn, readSpot, stopNear } from '../src/here.js';
import { SHARE, SITE } from '../src/share-pages.js';
import { edge } from '../src/world-edge.js';
import { variant } from './vite-share.mjs';

registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) });
const { LINE, PLACES } = await import('../src/menu.js'), read = (f) => fs.readFileSync(new URL(`../${f}`, import.meta.url));
let seed = 11; const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const paramsOf = (url) => new URL(url).searchParams;

// ---- pages
{
  const page = read('play.html').toString(), about = read('about.html').toString(), taken = fs.readdirSync(new URL('../public/', import.meta.url)).map((f) => f.split('.')[0]);
  assert.deepEqual(SHARE.map((r) => r.id).sort(), Object.keys(PLACES).sort(), 'one page for each stop');
  const seen = { title: new Set(), description: new Set() };
  for (const r of SHARE) {
    const html = variant(page, r), of = (key, name) => new RegExp(`<meta ${key}="${name}" content="([^"]*)"`).exec(html)?.[1];
    assert.ok(!taken.includes(r.id), `${r.id}: something in public/ has that name`); assert.ok(/^[a-z-]+$/.test(r.id));
    assert.equal(of('property', 'og:image'), `${SITE}/share/${r.id}.jpg`); assert.equal(of('property', 'og:image:alt'), r.alt); assert.equal(of('property', 'og:url'), undefined, 'it would hide the spot');
    assert.equal(of('property', 'og:title'), /<title>([^<]*)</.exec(html)[1]); assert.equal(of('property', 'og:description'), of('name', 'description'));
    seen.title.add(of('property', 'og:title')); seen.description.add(of('name', 'description')); assert.match(of('name', 'description'), /fan project/);
    for (const line of page.match(/<script[^>]*src=.*|<link rel="stylesheet".*/g)) assert.ok(html.includes(line), `${r.id} has lost ${line}`);
    assert.ok(!html.includes('/menu/campus.webp') && html.split(`/front/${r.id}.webp`).length === page.split('/menu/campus.webp').length, 'its own picture behind the menu, asked for early too');
    assert.doesNotMatch(html.replace(/\s(?:src|href)="(?:\/|https:|#)[^"]*"/g, ''), /\s(?:src|href)="[^"]/, 'every address in it begins at the root');
    assert.ok(about.includes(`href="/${r.id}"`), 'the page about the game leads there');
    assert.ok(fs.existsSync(new URL(`../public/front/${r.id}.webp`, import.meta.url)));
    const jpg = read(`public/share/${r.id}.jpg`); let at = 2; while (![0xc0, 0xc2].includes(jpg[at + 1])) at += 2 + jpg.readUInt16BE(at + 2);
    assert.deepEqual([jpg.readUInt16BE(at + 7), jpg.readUInt16BE(at + 5)], [1200, 630], `${r.id}.jpg`); assert.ok(jpg.length > 70e3 && jpg.length < 140e3, `${r.id}.jpg: ${jpg.length} bytes`);
  }
  assert.equal(seen.title.size, 7); assert.equal(seen.description.size, 7);
  for (const gone of ['<html lang="en">', '<meta property="og:title"', '<meta property="og:url"', '/menu/campus.webp']) assert.throws(() => variant(page.replaceAll(gone, ''), SHARE[0]), /vite-share/, gone);
  assert.throws(() => variant(page.replace('<title>', '<title>x</title><title>'), SHARE[0]), /2 times/);
  assert.ok(read('index.html').toString().includes("location.replace('/play' + location.search + location.hash)"), 'an address without /play goes on there with its spot');
  assert.match(page, /page\.startFrom/, 'the film behind the menu begins at the stop of the page');
}

// ---- address
{
  const url = linkTo({ x: 1012, z: 122, yaw: -1.7, hours: 17.75, day: 10 }, SITE);
  assert.match(url, /^https:\/\/campus\.proto\.boston\/kenmore\?spot=42\.\d{6},-71\.\d{6},263&when=17:45&day=3$/); assert.ok(url.length < 90, `${url.length} characters`);
  assert.equal(linkTo({ x: 80, z: -30, spot: false, hours: 9, day: 0 }, SITE), `${SITE}/bu-central?when=9:00&day=0`);
  for (let i = 0; i < 500; i++) {
    const x = -1400 + rnd() * 2500, z = -250 + rnd() * 400; if (!edge.inside(x, z)) continue;
    const yaw = (rnd() - 0.5) * 12, y = i % 3 ? undefined : rnd() * 8 - 2, hours = rnd() * 24, day = Math.floor(rnd() * 30), p = paramsOf(linkTo({ x, z, yaw, y, hours, day }, SITE)), s = readSpot(p);
    assert.ok(Math.hypot(s.x - x, s.z - z) < 0.15, 'the place'); assert.ok(Math.abs(Math.sin((s.yaw - yaw) / 2)) < 0.01, 'the view'); if (y === undefined) assert.equal(s.y, undefined); else assert.ok(Math.abs(s.y - y) < 0.06, 'the height');
    assert.ok(hours - readWhen(p) >= -1e-6 && hours - readWhen(p) < 1 / 60 + 1e-6, 'the hour'); assert.equal(+p.get('day'), day % 7);
  }
  const [lng, lat] = fromWorld(80, -30), good = `${lat},${lng}`; assert.ok(readSpot(new URLSearchParams({ spot: `${lat.toFixed(5)},${lng.toFixed(5)},90` })));
  for (const spot of ['', 'abc', good, `${good},north`, `NaN,NaN,0`, `${lng},${lat},0`, '0,0,0', '42.36,-71.05,0', `${lat.toFixed(5)},${lng.toFixed(5)},999`, `${lat.toFixed(5)},${lng.toFixed(5)},1,2,3`, `${lat.toFixed(5)},${lng.toFixed(5)},1e9`, '1'.repeat(5000), `${lat.toFixed(5)},${lng.toFixed(5)},0,Infinity`]) assert.equal(readSpot(new URLSearchParams({ spot })), null, spot.slice(0, 60));
  for (const when of ['99:99', '24:00', '-1', 'noon', '', '25', '1e9', '17:75']) { assert.equal(readWhen(new URLSearchParams({ when })), null, when); assert.equal(createClock(new URLSearchParams({ when }), () => 0).hours, 10); }
  const c = createClock(new URLSearchParams('when=17:45&day=5'), () => 0); assert.equal(c.hours, 17.75); assert.equal(c.day, 5); c.update(60); assert.ok(c.hours > 18.5, 'the clock goes on');
  assert.equal(createClock(new URLSearchParams('when=17:45&hour=9'), () => 0).hours, 9);
  for (const day of ['abc', '-3', '1e999', '1e30']) assert.ok(createClock(new URLSearchParams({ day }), () => 0).day < 7, `the weekday ${day}`);
  assert.equal(clockText(17.75), '17:45'); assert.equal(clockText(23.999), '23:59'); assert.equal(clockText(0), '0:00');
}

// ---- menu
const { createMenu } = await import('../src/menu.js');
/** Just enough of play.html: which stop and which time are chosen, where he is put. */
async function menuOf(address, { spawn = { x: 80, z: -33, yaw: 1 }, id = '' } = {}) {
  const el = (tag) => { const e = { tag, children: [], parentNode: null, dataset: {}, textContent: '', setAttribute() {}, querySelector: () => el('span'), append(...l) { for (const c of l) { c.parentNode = e; e.children.push(c); if (c.name) named.push(c); } }, addEventListener() {}, get lastElementChild() { return e.children.at(-1); }, get firstElementChild() { return e.children[0]; } }; return e; };
  const named = [], ids = {}, row = SHARE.find((r) => r.id === id);
  for (const value of ['morning', 'midday', 'evening', 'night']) named.push({ name: 'time', value, checked: value === 'morning' });
  globalThis.document = { documentElement: { dataset: row ? { startFrom: row.id, startAt: row.at } : {} }, getElementById: (i) => (ids[i] ??= el('div')), getElementsByName: (n) => named.filter((i) => i.name === n), createElement: el };
  globalThis.matchMedia = () => ({ matches: true }); globalThis.localStorage = { getItem: () => null, setItem() {} };
  const params = new URLSearchParams(address), clock = createClock(params, () => 0), player = { position: { x: spawn.x, y: 0, z: spawn.z }, radius: 0.35, cameraYaw: 0, yaw: 0, characterName: 'student', characterReady: true, teleport(x, z, yaw) { Object.assign(player.position, { x, z }); player.cameraYaw = yaw; }, place(x, y, z, yaw) { Object.assign(player.position, { x, y, z }); player.cameraYaw = yaw; } };
  const M = createMenu(params), on = (n) => named.find((i) => i.name === n && i.checked)?.value, pick = (n, value) => { for (const i of named) if (i.name === n) i.checked = i.value === value; named.find((i) => i.name === n && i.value === value).onchange?.(); };
  const open = () => M.open({ player, collision: { spawn, forPlayer: { findFree: (x, z) => ({ x, z }) } }, bodies: { count: 0 }, clock, quality: { name: 'high' }, setQuality() {}, camera: {} });
  return { M, clock, player, open, pick, on, note: (s) => named.find((i) => i.name === 'stop' && i.value === s).parentNode.lastElementChild.textContent, at: () => [player.position.x, player.position.z] };
}
{
  const [kx, kz] = toWorld(...PLACES.kenmore), near = (m, x, z) => Math.hypot(m.at()[0] - x, m.at()[1] - z) < 0.2;
  let m = await menuOf('', { id: 'kenmore' }); assert.deepEqual([m.on('stop'), m.on('time')], ['kenmore', 'night'], 'the page says stop and hour'); m.open(); assert.ok(near(m, kx, kz)); assert.equal(m.clock.hours, 22);
  m = await menuOf('from=amory&at=evening'); assert.deepEqual([m.on('stop'), m.on('time')], ['amory', 'evening'], '/play with the old names'); m.open(); assert.ok(Math.abs(m.clock.hours - 17.8) < 1e-6);
  m = await menuOf(''); assert.deepEqual([m.on('stop'), m.on('time')], ['bu-central', 'morning']); m.open(); assert.deepEqual(m.at(), [80, -33]); assert.equal(m.clock.hours, 10);
  m = await menuOf('spot=1,2,3&when=99:99&from=nowhere', { id: 'babcock' }); assert.deepEqual([m.on('stop'), m.on('time')], ['babcock', 'morning'], 'nonsense: the usual start of the page'); assert.equal(m.note('babcock'), LINE.babcock);
  m = await menuOf('hour=15', { id: 'kenmore' }); m.open(); assert.equal(m.clock.hours, 15, '?hour= is stronger than the page');
  const link = linkTo({ x: 1000, z: 118, yaw: 2, hours: 15.5, day: 4 }, SITE).split('?')[1], ways = (at) => ({ find: () => at });
  m = await menuOf(link, { id: 'kenmore' }); assert.deepEqual([m.on('stop'), m.on('time')], ['kenmore', undefined], 'half past three is none of the four'); assert.match(m.note('kenmore'), /your link/);
  m.open(); assert.ok(near(m, 1000, 118)); assert.ok(Math.abs(m.player.cameraYaw - 2) < 0.01); assert.equal(m.clock.hours, 15.5); assert.equal(m.clock.day, 4); assert.equal(m.on('time'), undefined);
  m.M.land(ways({ x: 1001, y: 0.5, z: 118 })); assert.deepEqual(m.player.position, { x: 1001, y: 0.5, z: 118 }, 'corrected once the world is whole');
  m.pick('stop', 'amory'); const amory = m.at(); assert.ok(!near(m, 1001, 118)); m.pick('stop', 'kenmore'); assert.ok(near(m, 1001, 118), 'chosen again it is the spot again');
  m = await menuOf(link, { id: 'kenmore' }); m.pick('stop', 'amory'); m.pick('time', 'night'); m.open(); assert.deepEqual(m.at(), amory, 'who chooses something else gets that'); assert.equal(m.clock.hours, 22); m.M.land(ways({ x: 1001, y: 0, z: 118 })); assert.deepEqual(m.at(), amory);
  m = await menuOf(link); m.open(); m.M.land(ways(null)); assert.ok(near(m, kx, kz), 'no place there at all: the start of the stop'); assert.equal(m.note('kenmore'), LINE.kenmore);
  m = await menuOf(link); m.open(); m.player.teleport(300, 20, 0); m.M.land(ways({ x: 1001, y: 0, z: 118 })); assert.deepEqual(m.at(), [300, 20], 'put elsewhere meanwhile (after a lost picture): he stays there');
  await new Promise((go) => setImmediate(go)); delete globalThis.document; delete globalThis.matchMedia; delete globalThis.localStorage;
}

// ---- given away
{
  const said = [], doc = (ok) => ({ activeElement: { focus: () => said.push('focus') }, createElement: () => ({ style: {}, select: () => said.push('select'), remove: () => said.push('remove') }), body: { append() {} }, execCommand: () => ok });
  const no = (name = 'NotAllowedError') => async () => { throw Object.assign(new Error(name), { name }); }, yes = (what) => async (x) => { said.push([what, x.url ?? x]); }, history = { state: 1, replaceState: (...a) => said.push(['address', a[2]]) }, u = 'https://x/kenmore?spot=1,2,3';
  const run = async (nav, o = {}, ok = false) => { said.length = 0; return [await passOn(u, { nav, doc: doc(ok), history, ...o }), ...said]; };
  assert.deepEqual(await run({ share: yes('share'), clipboard: { writeText: yes('copy') } }, { phone: true }), ['shared', ['share', u]]);
  assert.deepEqual(await run({ share: yes('share'), clipboard: { writeText: yes('copy') } }), ['copied', ['copy', u]], 'a computer copies, whatever it could share');
  assert.deepEqual(await run({ share: no('AbortError'), clipboard: { writeText: yes('copy') } }, { phone: true }), ['left'], 'who shuts the sheet wanted nothing');
  assert.deepEqual(await run({ share: no(), clipboard: { writeText: yes('copy') } }, { phone: true }), ['copied', ['copy', u]]);
  assert.deepEqual(await run({ clipboard: { writeText: yes('copy') } }, { phone: true }), ['copied', ['copy', u]]);
  assert.deepEqual(await run({}, { phone: true }, true), ['copied', 'select', 'remove', 'focus'], 'an old browser');
  assert.deepEqual(await run({ clipboard: { writeText: no() } }), ['shown', 'select', 'remove', 'focus', ['address', u]]);
}

// ---- ground
const { loadWorld } = await import('./robot/world.mjs'), { reachOf } = await import('./passport_reach.mjs'), { PLACES: STAMPS } = await import('../src/passport-places.js');
const t0 = performance.now(), w = await loadWorld(), reach = reachOf(w), { ctx, player, places } = w, col = ctx.collision.forPlayer, park = w.traffic.parkedCars;
console.log(`here: the world took ${((performance.now() - t0) / 1000).toFixed(0)} s`);
const systems = { people: w.people, traffic: w.traffic, interiors: { doors: [], inside: null }, ride: { on: false } };
const index = JSON.parse(read('public/interiors/index.json')); for (const [ref, , list] of index.buildings) for (const [x, y, z, yaw, wd, h, run] of list) systems.interiors.doors.push({ ref, x, y, z, yaw, w: wd, h, run, outX: -Math.sin(yaw), outZ: -Math.cos(yaw) });
const H = createHere({ ctx, systems, screen: null });
/** What is wrong with standing there? (asked of others than src/here.js where that is possible) */
function look(g) {
  const f = footing(g.x, g.y, g.z); if (!Number.isFinite(g.x + g.y + g.z)) return 'no numbers';
  if (!col.isFree(g.x, g.z, player.radius, f, f + 1.75)) return 'in a wall'; if (Math.abs(places.groundY(g.x, g.z, g.y) - g.y) > 0.05) return 'not on the ground'; if (edge.distance(g.x, g.z) < player.radius) return 'outside';
  if (places.railSlack(g.x, g.z) < 0) return 'on the rails'; if (Math.abs(g.y) < 1 && ctx.decks.over(g.x, g.z) === Infinity && places.roadClear(g.x, g.z) < 0) return 'on the road';
  for (let i = 0; i < park.n; i++) { const dx = g.x - park.x[i], dz = g.z - park.z[i], s = Math.sin(park.h[i]), c = Math.cos(park.h[i]); if (Math.abs(dx * s + dz * c) < park.hl[i] && Math.abs(dx * c - dz * s) < park.hw[i]) return 'in a parked car'; }
  return reach.near(g.x, g.z, 1.6).some((q) => Math.abs(q.y - g.y) < 0.8) ? '' : 'not reached on foot';
}
const none = (l, what) => assert.ok(!l.length, `${what}: ${l.length}, ${l.slice(0, 6).join('; ')}`), name = (g) => `${g.x.toFixed(1)},${g.z.toFixed(1)}`;
const from = (x, z, y, yaw = 0) => { player.place(x, y ?? places.groundY(x, z), z, yaw); return H.link(SITE); };
/** On the turnpike or the river road, or right beside: no place to begin. */
const beside = (q) => { const l = ctx.roadnet.nearestLane(q.x, q.z, {}); return places.onMotorway(q.x, q.z) && (l.dist - ctx.roadnet.lanes[l.lane].width / 2 < 0.35 || !places.clearNodes(q.x, q.z, 30).length); };
/** The link is opened: where he then is. */
const opened = (url) => { const s = readSpot(paramsOf(url)); return s && { ...H.find(s), yaw: s.yaw }; };
{
  const wrong = [], moved = []; let n = 0, exact = 0, slow = 0;
  for (const id in PLACES) { const p = PLACES[id], [x, z] = p ? toWorld(p[0], p[1]) : [w.collision.spawn.x, w.collision.spawn.z], l = from(x, z); assert.equal(l.how, 'here', id); assert.equal(new URL(l.url).pathname, `/${id}`); }
  while (n < 400) { // wherever one can walk to
    const x = edge.box.minX + rnd() * (edge.box.maxX - edge.box.minX), z = edge.box.minZ + rnd() * (edge.box.maxZ - edge.box.minZ), q = reach.near(x, z, 0.8)[0], f = q && footing(q.x, q.y, q.z); if (!q || edge.distance(q.x, q.z) < 0.5 || !col.isFree(q.x, q.z, 0.4, f, f + 1.75)) continue;
    n++; const yaw = rnd() * 6, t = performance.now(), l = from(q.x, q.z, q.y, yaw), g = opened(l.url); slow = Math.max(slow, performance.now() - t);
    if (!g) { if (!beside(q)) moved.push(`${name(q)} nowhere`); continue; }
    const bad = look(g); if (bad) wrong.push(`${name(q)} -> ${name(g)}: ${bad}`);
    const d = Math.hypot(g.x - q.x, g.z - q.z), onWay = beside(q) || places.roadClear(q.x, q.z) < 0.35 || ctx.surface.kerbDist(q.x, q.z) < 0.05 || places.railSlack(q.x, q.z) < 0.25 || ctx.decks.over(q.x, q.z) < Infinity;
    if (d < 0.15 && Math.abs(g.y - q.y) < 0.1) { exact++; assert.ok(Math.abs(Math.sin((g.yaw - yaw) / 2)) < 0.01); } else if (d > 3 && !onWay && !look(q)) moved.push(`${name(q)} by ${d.toFixed(1)}`);
  }
  none(wrong, 'a link leads to a bad place'); assert.ok(moved.length <= n * 0.03, `one who stands well is moved (far from every walk, as in the old rail yard, that is so): ${moved.length} of ${n}, ${moved.slice(0, 6).join('; ')}`);
  console.log(`here: ${n} places, ${exact} to the very spot, the others from roads, rails and the like; at most ${slow.toFixed(0)} ms for a link and its answer`);
}
{ // made up links, anywhere inside the border: a good place, or none and then the stop's own start
  const wrong = [], G = createGround({ collision: col, places, net: ctx.roadnet, surface: ctx.surface, decks: ctx.decks, cars: park }); let n = 0, no = 0, slow = 0;
  while (n < 400) {
    const x = edge.box.minX + rnd() * (edge.box.maxX - edge.box.minX), z = edge.box.minZ + rnd() * (edge.box.maxZ - edge.box.minZ); if (!edge.inside(x, z)) continue;
    n++; const t = performance.now(), g = G.find({ x, z, y: n % 4 ? undefined : rnd() * 12 - 4 }); slow = Math.max(slow, performance.now() - t); if (!g) { no++; continue; } const bad = look(g); if (bad) wrong.push(`${name({ x, z })} -> ${name(g)}: ${bad}`);
  }
  assert.ok(wrong.length <= n * 0.02, `made up links: ${wrong.length} of ${n}, ${wrong.slice(0, 8).join('; ')}`); console.log(`here: ${n} made up links, ${no} fall back to their stop, ${wrong.length} odd${wrong.length ? ` (${wrong.join('; ')})` : ''}; at most ${slow.toFixed(0)} ms`);
  for (let k = 0; k < park.n; k += 25) if (edge.distance(park.x[k], park.z[k]) > 5) { const g = G.find({ x: park.x[k], z: park.z[k] }); if (g) assert.equal(look(g), '', 'from the middle of a parked car'); }
}
{ // two levels, and on from there on his own feet
  const at = (id) => { const p = STAMPS.find((q) => q.id === id), y = p.y ? (p.y[0] + p.y[1]) / 2 : undefined; return { ...H.find({ x: p.x, z: p.z, y }), p }; };
  for (const id of ['bridge', 'boardwalk', 'court', 'stairs', 'landing', 'deck', 'boathouse', 'track', 'lawn']) {
    const a = at(id), g = opened(from(a.x, a.z, a.y, 0.5).url); assert.ok(Math.hypot(g.x - a.x, g.z - a.z) < 0.2 && Math.abs(g.y - a.y) < 0.2, `${id}: ${name(a)} at ${a.y.toFixed(1)} became ${name(g)} at ${g.y.toFixed(1)}`);
    if (a.p.y) assert.ok(g.y >= a.p.y[0] && g.y <= a.p.y[1], `${id} on its own level`);
    let far = 0; for (let k = 0; k < 4 && far < 1; k++) { player.place(g.x, g.y, g.z, (k * Math.PI) / 2); w.press('KeyW'); for (let i = 0; i < 45; i++) player.update(1 / 30); w.releaseAll(); far = Math.hypot(player.position.x - g.x, player.position.z - g.z); } assert.ok(far > 1, `${id}: he cannot walk on`);
  }
}

// ---- links
{
  const url = (l) => l.url, mid = systems.interiors.doors.filter((d) => edge.distance(d.x, d.z) > 6), refs = [...new Set(mid.map((d) => d.ref))].filter((_, i) => i % 12 === 0), lost = [];
  for (const ref of refs) { const d = mid.find((q) => q.ref === ref); player.place(d.x - d.outX * 4, d.y, d.z - d.outZ * 4, 0); systems.interiors.inside = { ref }; const l = H.link(SITE), g = l.how === 'door' ? opened(url(l)) : null, bad = g ? look(g) || (Math.hypot(g.x - d.x, g.z - d.z) > 45 ? 'far off' : '') : 'no place before the door'; if (bad) lost.push(`${ref}: ${bad}`); }
  assert.ok(lost.length <= refs.length * 0.05, `from a room: ${lost.length} of ${refs.length}, ${lost.slice(0, 5).join('; ')}`); systems.interiors.inside = null;
  const as = (more, ground = ctx) => createHere({ ctx: { ...ground, player: { position: player.position, cameraYaw: 1, ...more } }, systems, screen: null }).link(SITE);
  player.place(300, 0, 48, 1); for (const [what, more] of [['car', { car: {} }], ['air', { flying: true }]]) { const l = as(more); assert.equal(l.how, 'near', what); assert.equal(look(opened(url(l))), '', what); }
  systems.ride.on = { car: 1 }; const l = as({ indoors: true }); assert.equal(l.how, 'near'); assert.equal(look(opened(url(l))), '', 'a trolley'); systems.ride.on = false;
  player.place(-600, 40, -400, 0); const far = as({ flying: true }); assert.equal(far.how, 'stop'); assert.equal(new URL(far.url).searchParams.has('spot'), false, 'high over the river: the stop alone'); assert.equal(new URL(far.url).pathname, `/${stopNear(-600, -400)}`);
}
console.log('here: ok');
process.exit(0);
