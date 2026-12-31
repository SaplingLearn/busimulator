#!/usr/bin/env node
// The first steps (src/first-steps.js) and the bikes by the starts (src/start-bikes.js):  node tools/test_first_steps.mjs [-v]   (a minute)
//   lines   all of them in order; what is done before its line needs none; the mouse that is not caught; thumbs; they wait, they end; a reload;
//           who comes back sees one line, once a day; the switch; a broken or forbidden store
//   near    what one is led to, from every start at every hour
//   page    #steps: words, keys, arrow and metres; written only when something has changed
//   bikes   one fit to ride by every start: in reach, off the road, the cycle track and the rails, out of doors' ways and of what goes on, nobody walks through it; and
//           the player walks there with the real keys, gets on and rides away
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';

registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) });
const { HAND, KEY, LINES, STEP, createFirstSteps, createSteps, nearThing } = await import('../src/first-steps.js');
const { SPOT, startBikes, startsOf } = await import('../src/start-bikes.js');
const { PLACES } = await import('../src/menu.js');
const verbose = process.argv.includes('-v'), DT = 1 / 30;
const box = (data = new Map()) => ({ data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), removeItem: (k) => data.delete(k) });

// ---- lines ----------------------------------------------------------------------------------------------------------------------------
/** Plays for s seconds; what: a change of `see` each picture. -> the lines that were seen, [id, seconds] */
function play(steps, s, what = null) {
  const seen = [];
  for (let i = 0, n = Math.round(s / DT); i < n; i++) { what?.(steps.see, i * DT); const l = steps.step(DT); if (!l) continue; if (seen.at(-1)?.[0] !== l) seen.push([l, 0]); seen.at(-1)[1] += DT; }
  return seen;
}
const ids = (l) => l.map(([q]) => q.id).join(' '), walk = (see) => { see.walked += 3 * DT; }, run = (see) => { see.walked += 6 * DT; see.ran += 6 * DT; }, look = (see) => { see.turned += 1.5 * DT; };
let clock = 1e12; const now = () => clock;
{ // everything in its order, each goes by being done
  const store = box(), a = createSteps({ store, now }), see = a.see; see.locked = false; see.goals = 3; see.day = 4;
  let l = play(a, 3); assert.equal(ids(l), 'walk'); assert.equal(l[0][0], LINES.walk); assert.ok(l[0][1] < 3 - STEP.begin + 0.1, 'not before the view is behind them');
  play(a, 1.1, walk); assert.ok(a.did && a.has('walk'), 'three metres: they can walk'); l = play(a, 2); assert.equal(l.at(-1)[0], LINES.click, 'the mouse is not caught');
  see.locked = true; l = play(a, 1); assert.deepEqual(l.map(([q]) => q), [LINES.look], 'now it is');
  play(a, 0.6, look); l = play(a, 4, walk); assert.equal(ids(l), 'look run', 'they have walked ten metres and never run'); play(a, 0.6, run); assert.ok(a.has('run'));
  see.bikeFar = 9; l = play(a, 2); assert.equal(ids(l.filter(([q]) => q.id !== 'run')), 'bike');
  see.bikeFar = 2; see.offered = true; assert.equal(ids(play(a, 5)), '', 'the hint for E has taken over'); assert.equal(a.at, 'bike'); see.ride = 1; see.offered = false; see.thingFar = 70; l = play(a, STEP.up + 0.5); assert.ok(a.has('bike')); assert.equal(ids(l), 'next'); assert.ok(l[0][1] < 0.6, 'not while they get on');
  l = play(a, 60, (s) => { s.thingFar -= 0.95 * DT; }); assert.equal(ids(l), 'next', 'it stays while they come nearer'); see.thingFar = 11; play(a, 1); assert.ok(!a.live, 'they are there: that was all');
  assert.equal(play(a, 5, walk).length, 0); assert.deepEqual(JSON.parse(store.data.get(KEY)).done, ['walk', 'look', 'run', 'bike', 'next']);
  const b = createSteps({ store, now, known: true }); Object.assign(b.see, { goals: 3, day: 4 }); assert.equal(play(b, 90, walk).length, 0, 'the same day again: nothing at all'); assert.ok(!b.live);
  const c = createSteps({ store, now, known: true }); Object.assign(c.see, { goals: 3, day: 5 }); l = play(c, 90, walk); assert.equal(ids(l), 'today', 'another day: one line'); assert.ok(Math.abs(l[0][1] - STEP.today) < 0.1 && !c.live);
  const d = createSteps({ store, now, known: true }); Object.assign(d.see, { goals: 3, day: 5 }); assert.equal(play(d, 90, walk).length, 0, 'and only once');
}
{ // whoever walks about well is not told how
  const a = createSteps({ now }); Object.assign(a.see, { bikeFar: 200, thingFar: Infinity }); assert.equal(ids(play(a, 400, (s) => { run(s); look(s); })), '', 'runs at once and looks: no word'); assert.ok(!a.live, 'nor later');
  const b = createSteps({ now }); b.see.bikeFar = 5; let l = play(b, 20, (s, t) => { if (t < 2) walk(s); if (t < 1) look(s); }); assert.equal(ids(l), 'bike', 'walks and looks: only the bike');
  const c = createSteps({ now }); Object.assign(c.see, { ride: 3, thingFar: 100 }); c.see.walked = 4; assert.equal(ids(play(c, 5, look)), 'next', 'on a bike before a word was said');
  const d = createSteps({ now }); d.see.walked = 5; d.see.turned = 1; d.see.errand = true; assert.equal(play(d, 5).length, 0); assert.ok(!d.live, 'who has an errand has something to do');
}
{ // thumbs
  const a = createSteps({ now }); a.see.fingers = true; a.see.locked = false; a.see.bikeFar = 20; const l = play(a, 70, (s, t) => { if (t > 4 && t < 5.2) walk(s); if (t > 8 && t < 9) look(s); if (t > 10 && t < 14) walk(s); });
  assert.deepEqual(l.map(([q]) => q), [LINES.walkThumb, LINES.lookThumb, LINES.bike, LINES.runThumb]); assert.ok(l[3][1] <= STEP.run + DT);
  for (const k of ['walkThumb', 'lookThumb', 'runThumb', 'todayThumb', 'bike']) assert.ok(!/\{|key|mouse|click|\b(E|B|W|Shift)\b/i.test(LINES[k].text.replace('Menu', '')), LINES[k].text);
  for (const k in LINES) assert.ok(LINES[k].text.replace(/[{}]/g, '').length <= 60, LINES[k].text);
}
{ // they wait, and none stays too long
  const a = createSteps({ now }); a.see.busy = true; assert.equal(play(a, 100).length, 0, 'the menu, or somebody speaks'); a.see.busy = false; assert.equal(ids(play(a, 90)), 'walk', 'they have gone for tea: it waits for them'); a.see.turned = 0.2; const l = play(a, 100); assert.equal(ids(l), 'walk look'); for (const [q, s] of l) assert.ok(s <= STEP.long + DT, `${q.id} ${s}`);
  a.see.bikeFar = 5; a.see.thingFar = 50; assert.equal(play(a, 60).length, 0, 'who has not moved a step needs no bike'); const k = play(a, 52, (q, t) => { if (t < 1.2) walk(q); }); assert.equal(ids(k), 'bike next'); assert.ok(k[0][1] <= STEP.long + DT && k[1][1] < 12);
  a.see.busy = true; assert.equal(play(a, 1).length, 0); a.see.busy = false; assert.equal(ids(play(a, 60)), 'next', 'goes on where it was'); assert.ok(!a.live);
  const b = createSteps({ now }); Object.assign(b.see, { walked: 4, turned: 1, thingFar: 250, bikeFar: 99 }); let s = 0; for (const [, t] of play(b, 290, (q) => { q.thingFar = 100 + 90 * Math.exp(-s++ / 3000); })) assert.ok(t <= STEP.most + 1, `${t}`); assert.ok(!b.live);
  const c = createSteps({ now }); Object.assign(c.see, { walked: 4, turned: 1, bikeFar: 15 }); play(c, 3); c.see.away = true; assert.equal(play(c, 60).length, 0, 'indoors no arrow'); c.see.away = false; assert.equal(ids(play(c, 2)), 'bike'); c.see.bikeFar = 80; play(c, 1); assert.ok(c.has('bike'), 'they have left it behind');
  const d = createSteps({ now }); assert.equal(play(d, STEP.over + 5, (q) => { walk(q); q.ride = 3; }).length + 0, 1 - 0 * d.live, 'look, and then nothing for ever'); assert.ok(!d.live);
}
{ // a reload in the middle; coming back later; before there was this
  const store = box(); let a = createSteps({ store, now }); play(a, 3, walk); assert.ok(a.has('walk')); clock += 6e5; a = createSteps({ store, now, known: true }); assert.equal(ids(play(a, 3)), 'look', 'ten minutes later it goes on');
  clock += 9e6; a = createSteps({ store, now, known: true }); Object.assign(a.see, { goals: 3, day: 2 }); assert.equal(ids(play(a, 100)), 'today', 'hours later they come back');
  const none = box(); a = createSteps({ store: none, now }); play(a, 4); a = createSteps({ store: none, now }); assert.equal(ids(play(a, 3)), 'walk', 'looked in and never took a step: still new');
  a = createSteps({ store: box(), now, known: true }); Object.assign(a.see, { goals: 3, day: 2 }); assert.equal(ids(play(a, 100)), 'today', 'has played before there was this');
  a = createSteps({ store: box(), now, known: true }); Object.assign(a.see, { goals: 2, day: 2 }); assert.equal(play(a, 100).length, 0, 'one of the three is done: they are not new');
  a = createSteps({ store: box(), now, known: true }); Object.assign(a.see, { goals: 3, day: 2, busy: true }); play(a, 65); a.see.busy = false; assert.equal(ids(play(a, 10)), 'today', 'after the menu'); a = createSteps({ store: box(), now, known: true }); play(a, 65); assert.ok(!a.live, 'no goals: nothing to say');
}
{ // off for good, and all of it once more
  const store = box(); let a = createSteps({ store, now }); play(a, 3); a.set(false); assert.ok(!a.live && !a.on); assert.equal(play(a, 60).length, 0); a = createSteps({ store, now, known: true }); Object.assign(a.see, { goals: 3, day: 9 }); assert.ok(!a.live && !a.on, 'also tomorrow'); assert.equal(play(a, 60).length, 0);
  a.see.walked = 500; a.set(true); assert.ok(a.live && a.on); assert.equal(ids(play(a, 3)), 'walk', 'from the beginning');
}
for (const t of ['{', 'null', '7', '[]', '{"v":1}', '{"v":1,"done":{"walk":1}}', '{"v":9,"done":["walk","next"]}', '{"v":1,"done":["nonsense"],"day":"x","at":"y"}']) { const a = createSteps({ store: box(new Map([[KEY, t]])), now }); assert.equal(ids(play(a, 3)), 'walk', t); }
{ const no = () => { throw new Error('no'); }, a = createSteps({ store: { getItem: no, setItem: no }, now }); assert.equal(ids(play(a, 3)), 'walk'); play(a, 2, walk); assert.ok(a.has('walk')); }
console.log('lines: in order, done before they come, waiting, ending, coming back, off: all right');

// ---- near -----------------------------------------------------------------------------------------------------------------------------
const { EVENTS } = await import('../src/happenings/all.js'), { PLACES: STAMPS } = await import('../src/passport-places.js'), { goalOf, goalsFor } = await import('../src/passport-today.js'), { ERRANDS } = await import('../src/errands/all.js');
const spawn = { x: 80, z: -32.6, yaw: -0.17 }, starts = startsOf(spawn);
{
  assert.equal(starts.length, 7); let led = 0, all = 0; const table = [];
  for (const s of starts) {
    const row = [];
    for (const hours of [8.5, 10, 13, 17.8, 22]) for (let day = 1; day < 6; day++) {
      const goals = goalsFor({ day, hours, x: s.x, z: s.z, events: EVENTS, places: STAMPS }).map((id) => ({ ...goalOf(id, { events: EVENTS, places: STAMPS, day }), done: false, what: (id.startsWith('event/') ? EVENTS : STAMPS).find((q) => id.endsWith(`/${q.id}`)) }));
      const n = nearThing({ x: s.x, z: s.z, hours, day, goals, places: STAMPS }); all++; if (!n) { if (day === 1) row.push(`${hours}: none`); continue; } led++; if (day === 1) row.push(`${hours}: ${n.text} ${n.far.toFixed(0)} m`);
      assert.ok(n.far >= STEP.there && n.far <= (n.what.startsWith('place/') ? STEP.place : STEP.thing) && n.text.length <= 60 && Math.abs(Math.hypot(n.x - s.x, n.z - s.z) - n.far) < 1e-6);
      if (n.text === HAND) { const e = ERRANDS.find((q) => q.id === n.what); assert.ok(hours >= e.hours[0] && hours < e.hours[1], 'nobody waits at night'); assert.notEqual(nearThing({ x: s.x, z: s.z, hours, day, goals, isDone: (id) => id === e.id })?.what, e.id); }
    }
    table.push(`  ${s.id}: ${row.join(', ')}`);
  }
  if (verbose) console.log(table.join('\n')); assert.ok(led === all, `${led} of ${all}`);
  assert.equal(nearThing({ x: 9e4, z: 0, hours: 12, goals: [] }), null); assert.equal(nearThing({ x: 0, z: 0, hours: 12, errands: [], goals: [{ kind: 'way', text: 'x' }, { kind: 'place', x: 30, z: 0, done: true }] }), null);
  console.log(`near: something to do in all ${all} cases: seven starts, five hours, five days`);
}

// ---- the page -------------------------------------------------------------------------------------------------------------------------
{
  let writes = 0;
  class El { constructor(tag) { this.tag = tag; this.kids = []; this.dataset = {}; this.style = {}; this.hidden = false; this.set = new Set(); this.attrs = {}; this.classList = { toggle: (c, on) => { writes++; if (on) this.set.add(c); else this.set.delete(c); } }; } append(e) { this.kids.push(e); } replaceChildren(...l) { writes++; this.kids = l; } setAttribute(k, v) { this.attrs[k] = v; } querySelector(q) { return this.found?.[q] ?? null; } set textContent(t) { writes++; this.kids = [t]; } get textContent() { return this.kids.map((k) => (typeof k === 'string' ? k : k.textContent)).join(''); } }
  const doc = { body: new El('body'), createElement: (t) => new El(t), pointerLockElement: null, getElementById: (id) => doc[id] ?? null }; doc.say = new El('div'); doc.say.hidden = true;
  const state = new El('span'), sw = new El('button'); sw.found = { '[data-state]': state }; doc['menu-steps'] = new El('fieldset'); doc['menu-steps'].hidden = true; doc['menu-steps'].found = { button: sw };
  const player = { position: { x: 0, y: 0, z: 0 }, cameraYaw: 0, lookIdle: 9, speed: 0, pushing: false, rideState: 0, hint: '', bikes: { list: [{ x: 300, y: 0, z: 0 }, { x: 6, y: 0, z: -8 }] } }, ctx = { player, clock: { hours: 12, day: 3 }, passport: { marks: () => 0, has: () => false } };
  const touch = { on: false }, today = { day: 3, goals: [{ id: 'place/x', kind: 'place', text: 'Go and see: the chapel', x: 40, z: 40, done: false }] }, F = createFirstSteps({ ctx, today, touch, doc, storage: null, now }), tick = (n, f) => { for (let i = 0; i < n; i++) { f?.(); F.update(DT); } };
  assert.ok(!doc['menu-steps'].hidden && state.textContent === 'on'); tick(60); const el = doc.body.kids[0], [plate] = el.kids, [arrow, words, far] = plate.kids; assert.equal(el.id, 'steps'); assert.ok(!el.hidden && arrow.hidden && far.hidden); assert.equal(words.textContent, 'WASD to walk'); assert.equal(words.kids.filter((k) => k.tag === 'kbd').length, 4);
  writes = 0; tick(200); assert.equal(writes, 0, 'nothing is written while nothing changes'); player.hint = 'E · open the door'; tick(1); assert.ok(el.set.has('up'), 'above the hint, never over it'); player.hint = '';
  doc.say.hidden = false; tick(2); assert.ok(el.hidden, 'somebody speaks'); doc.say.hidden = true; tick(30);
  const go = () => { player.pushing = true; player.speed = 3; player.position.z -= 3 * DT; }, stop = () => { player.pushing = false; player.speed = 0; }; tick(32, go); stop(); assert.ok(el.set.has('did')); tick(40); assert.equal(words.textContent, LINES.click.text); doc.pointerLockElement = {}; tick(1); assert.equal(words.textContent, LINES.look.text);
  tick(30, () => { player.cameraYaw += 0.03; }); assert.ok(!F.steps.has('look'), 'the view that goes by itself is not their doing'); player.cameraYaw = 0; tick(30, () => { player.cameraYaw += 0.03; player.lookIdle = 0; }); player.lookIdle = 9; assert.ok(F.steps.has('look')); player.cameraYaw = 0; tick(50);
  assert.equal(el.dataset.step, 'bike'); assert.ok(!arrow.hidden); const d = Math.hypot(6, player.position.z + 8); assert.equal(far.textContent, `${Math.round(d)} m`); assert.equal(arrow.style.transform, `rotate(${Math.round((Math.atan2(6, player.position.z + 8) * 180) / Math.PI / 3) * 3}deg)`, 'the bike is ahead, to the right');
  player.hint = 'E · get on the bike'; tick(3); assert.ok(el.hidden, 'the hint says it now'); player.hint = ''; player.rideState = 3; tick(100); assert.equal(el.dataset.step, 'next'); assert.ok(!el.hidden); assert.equal(words.textContent, F.thing.text);
  const was = F.thing.what; player.position.x += 60; tick(60); assert.equal(F.thing.what, was, 'it does not change its mind'); sw.onclick(); assert.ok(el.hidden && state.textContent === 'off'); tick(200); assert.ok(el.hidden); player.rideState = 0; sw.onclick(); touch.on = true; tick(60); assert.equal(words.textContent, LINES.walkThumb.text);
  console.log('page: words, keys, the arrow, the switch, thumbs: all right');
}

// ---- the bikes --------------------------------------------------------------------------------------------------------------------------
assert.deepEqual(Object.keys(SPOT).sort(), Object.keys(PLACES).sort(), 'a place for a bike by every start');
assert.equal(startBikes(starts, () => false).length, 0); { const l = startBikes([{ id: 'new', x: 0, z: 0, yaw: 0 }]); assert.equal(l.length, 1); assert.ok(l[0].z < -3 && l[0].x > 1, 'a start without a place of its own: ahead, to the right'); }
const { loadWorld } = await import('./robot/world.mjs'), { keepOf } = await import('../src/happenings/index.js'), { BIKE_OPT } = await import('../src/bicycle.js');
const began = performance.now(), w = await loadWorld({ bodies: true }), { ctx, player, people, surface, places, net } = w, free = w.collision, list = player.bikes.list, crowd = player.bikes.crowd, ob = ctx.obstacles;
console.log(`the world took ${((performance.now() - began) / 1000).toFixed(0)} s, ${list.length} bikes fit to ride`);
const doors = JSON.parse(fs.readFileSync(new URL('../public/interiors/index.json', import.meta.url), 'utf8')).buildings.flatMap(([, , l]) => l.map(([x, , z]) => [x, z]));
const kept = [...EVENTS.flatMap(keepOf), ...ERRANDS.flatMap((e) => e.places.map((q) => [q.x, q.z, q.r ?? 3]))], wrong = [], rows = []; let kinds = '';
for (const s of startsOf(free.spawn)) {
  const at = free.findFree(s.x, s.z, player.radius), k = list.findIndex((b) => b.start && Math.hypot(b.x - at.x, b.z - at.z) < 9), b = list[k], say = (ok, what) => { if (!ok) wrong.push(`${s.id}: ${what}`); };
  if (!b) { say(false, 'no bike'); continue; }
  const d = Math.hypot(b.x - at.x, b.z - at.z), S = Math.sin(b.h), C = Math.cos(b.h), along = [-0.95, -0.5, 0, 0.5, 0.95].map((u) => [b.x - S * u, b.z - C * u]);
  say(d > 3 && d < 7.5, `${d.toFixed(1)} m off`); say(along.every(([x, z]) => !surface.isRoad(x, z) && places.roadClear(x, z) > 0.2), 'on the road'); say(along.every(([x, z]) => places.railSlack(x, z) > 0.35), 'on the rails'); { const n = net.nearestBikeway(b.x, b.z, { bikeway: -1, s: 0, dist: 0 }), k = n && net.bikeways[n.bikeway].kind; say(!n || k === 'connector' || n.dist > 1.7, `on the ${k} for bicycles, ${n?.dist.toFixed(1)} m off its middle`); } say(along.every(([x, z]) => free.isFree(x, z, 0.12)), 'in something');
  say(list.every((q) => q === b || Math.hypot(q.x - b.x, q.z - b.z) > 1.5), 'another bike there'); const door = Math.min(...doors.map(([x, z]) => Math.hypot(x - b.x, z - b.z))); say(door > 2.5, `a door ${door.toFixed(1)} m off`);
  say(kept.every((q) => { const [x, z, r] = Array.isArray(q) ? q : [q.x, q.z, q.r]; return Math.hypot(x - b.x, z - b.z) > r + 0.9; }), 'where something goes on'); say(Math.abs(b.y - places.groundY(b.x, b.z)) < 0.01, 'not on the ground');
  const o = crowd.getOptions(k); say((o & BIKE_OPT.bell) && (o & BIKE_OPT.stand), 'no bell or no stand'); kinds += ` ${crowd.getKind(k)}`;
  // with the real keys: they look at it, walk there, E, and away
  player.teleport(at.x, at.z, Math.atan2(at.x - b.x, at.z - b.z)); w.press('KeyW'); let t = 0, was = { x: b.x, z: b.z }; const frame = () => { ctx.clock.seconds += DT; player.update(DT); t += DT; };
  while (t < 6 && !/get on the/.test(w.player.hint) && Math.hypot(player.position.x - b.x, player.position.z - b.z) > 1.1) frame(); w.release('KeyW'); const near = Math.hypot(player.position.x - b.x, player.position.z - b.z); say(near < 2.4, `the way there is not free: stopped ${near.toFixed(1)} m off`); const came = t;
  w.press('KeyE'); w.release('KeyE'); while (t < came + 6 && !player.riding) frame(); say(player.riding, 'they cannot get on'); const yaw = b.h, from = { x: player.position.x, z: player.position.z };
  player.teleport(from.x, from.z, player.yaw); w.press('KeyW'); let road = 0; for (let i = 0; i < 60; i++) { frame(); if (surface.isRoad(player.position.x, player.position.z)) road++; } w.releaseAll(); const gone = Math.hypot(player.position.x - from.x, player.position.z - from.z); say(gone > 2.5, `rides ${gone.toFixed(1)} m in two seconds`); say(!road, 'and sets off into the road'); player.leaveBike(); Object.assign(b, was, { h: yaw });
  rows.push([s, b, at, `${s.id}: ${d.toFixed(1)} m, on it after ${(came).toFixed(1)} s, a door ${door.toFixed(0)} m off`]);
}
// two minutes of everybody else round each: nobody walks through it all day
for (const row of rows) {
  const [s, b, at] = row, S = Math.sin(b.h), C = Math.cos(b.h); player.teleport(at.x, at.z, s.yaw); ctx.focus.set(at.x, 0, at.z); let through = 0, ridden = 0, n = 0, inside = new Set();
  for (let i = 0; i < 60 * 15; i++) {
    ctx.clock.seconds += 1 / 15; people.update(1 / 15, ctx); const P = people.sim; const now = new Set();
    for (let k = 0; k < P.N; k++) { if (!P.state[k]) continue; const dx = P.x[k] - b.x, dz = P.z[k] - b.z; if (Math.abs(dx) > 20 || Math.abs(dz) > 20) continue; n++; if (Math.abs(dx * S + dz * C) < 0.8 && Math.abs(dx * C - dz * S) < 0.25) { now.add(k); if (!inside.has(k)) through++; } } inside = now;
    for (let k = 0; k < P.NB; k++) if (P.bAlive[k]) { const dx = P.bx[k] - b.x, dz = P.bz[k] - b.z; if (Math.abs(dx * S + dz * C) < 1.2 && Math.abs(dx * C - dz * S) < 0.5) ridden++; } ob.swap();
  }
  row[3] += `, ${through} of the people of a minute (${(n / 900).toFixed(0)} near) walk through it`; if (ridden) wrong.push(`${s.id}: cyclists ride through it`); if (through > 1) wrong.push(`${s.id}: ${through} walk through it in a minute`);
}
console.log(rows.map((r) => `  ${r[3]}`).join('\n')); console.log(`kinds:${kinds}`);
assert.deepEqual(wrong, []); console.log('bikes: all right'); process.exit(0);
