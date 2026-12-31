#!/usr/bin/env node
// The campus passport (src/passport.js): node --expose-gc tools/test_passport.mjs (about a minute, nearly all of it the walk)
//   1. the places: ids of their own, a stamp each, words, a stretch, inside the border
//   2. each can be reached on foot from the start, at the height it asks for; rooms exist, and their door opens to the street
//   3. hours, also over midnight; the way one looks; nothing from the air, nothing from the street for a room
//   4. nothing is given twice; the store: kept, empty, broken, full, forbidden, older; starting over
//   5. every event that is on somewhere has ground to stand on there, or a building that is there to go into
//   6. marks, stops, stretches; what the first version kept; what one does for the first time (src/passport-firsts.js)
//   7. next to no memory is taken from picture to picture
import fs from 'node:fs';
import { EVENTS } from '../src/happenings/all.js';
import { ERRANDS } from '../src/errands/all.js';
import { ENCOUNTERS } from '../src/encounters/all.js';
import { createPassport, isAt, KEY, KINDS, OLD_KEY, OLD_POCKET, stopOf, TITLES, within } from '../src/passport.js';
import { createFirsts, FIRSTS, onTrack } from '../src/passport-firsts.js';
import { goals } from '../src/arena/schedule.js';
import { TRACK } from '../src/sports-data.js';
import { giftsOf } from '../src/passport-gifts.js';
import { PLACES, STRETCHES } from '../src/passport-places.js';
import { hasStamp, STAMP_IDS, stampSvg } from '../src/passport-stamps.js';
import { createPocket } from '../src/happenings/pocket.js';
import { decodeBuilding } from '../src/interiors-data.js';
import { edge } from '../src/world-edge.js';
import { reachOf } from './passport_reach.mjs';
import { loadWorld } from './robot/world.mjs';

let bad = 0;
const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const none = (l, what, n = '') => check(!l.length, what, l.length ? l.slice(0, 6).join('; ') : n);
const shop = (o = {}) => { const m = new Map(Object.entries(o)); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
/** The way to look for a place that wants it: yaw, and pitch downwards, as the player has them. */
const towards = (p, x, y, z) => (p.look ? [Math.atan2(-(p.look[0] - x), -(p.look[2] - z)), -Math.atan2(p.look[1] - y - 1.7, Math.hypot(p.look[0] - x, p.look[2] - z))] : [0, 0.3]);
const mid = (h) => (!h ? 13 : h[0] < h[1] ? (h[0] + h[1]) / 2 : ((h[0] + h[1] + 24) / 2) % 24);

console.log('memory'); // (first, before the world fills it)
{
  const player = { position: { x: 480.5, y: 0, z: -20 }, cameraYaw: 0, cameraPitch: 0.3, flying: false }, clock = { hours: 3.9, day: 2 }, at = { player, clock }, pass = createPassport({ storage: null, clock, events: EVENTS }), firsts = createFirsts({ passport: pass, systems: {} }), out = { inside: null, room: null }, STEPS = 100000;
  let per = Infinity; // the least of a few goes: the first ones still hold what the engine needs to make the code fast, and on a busy machine that takes longer
  for (let go = 0; go < 60 && per >= 8; go++) { globalThis.gc?.(); const before = process.memoryUsage().heapUsed; for (let i = 0; i < STEPS; i++) { player.position.x = 480.5 + (i % 40); pass.update(0.3, at, out); firsts.update(0.3, at); } per = Math.min(per, (process.memoryUsage().heapUsed - before) / STEPS); }
  check(!globalThis.gc || per < 8, 'next to nothing is allocated from look to look', globalThis.gc ? `${per.toFixed(2)} bytes` : 'not measured: node --expose-gc');
}

console.log('\nplaces');
const ids = PLACES.map((p) => p.id);
check(new Set(ids).size === ids.length && ids.every((i) => /^[a-z]+$/.test(i)), `${ids.length} places, each with an id of its own`);
none([...ids.filter((i) => !hasStamp(i)), ...STAMP_IDS.filter((i) => !ids.includes(i))], 'each has a stamp, and no stamp is left over');
none(ids.filter((i) => { const s = stampSvg(i, { when: 'WED 14:20', turn: 3 }); return !/^<svg[^]*<\/svg>$/.test(s) || /NaN|undefined/.test(s); }), 'every stamp can be drawn');
check(new Set(ids.map((i) => stampSvg(i).replace(/st\d+/g, ''))).size === ids.length, 'no two stamps are alike');
none(PLACES.filter((p) => !p.name || !p.hint || !p.note || p.name.length > 34 || p.hint.length > 64 || p.note.length > 56).map((p) => p.id), 'names, hints and notes are there and fit');
none(PLACES.filter((p) => { const s = STRETCHES.find((q) => q.id === p.stretch); return !s || p.x < s.from || p.x >= s.to; }).map((p) => p.id), 'each lies on the stretch that lists it');
none(STRETCHES.filter((s) => PLACES.filter((p) => p.stretch === s.id).length > 8).map((s) => s.id), 'no more than eight to a stretch');
none(PLACES.filter((p) => edge.distance(p.x, p.z) < 0.5).map((p) => p.id), 'all lie inside the border');
none(PLACES.filter((p) => p.hours && !(p.hours.length === 2 && p.hours.every((h) => h >= 0 && h <= 24) && p.hours[0] !== p.hours[1])).map((p) => p.id), 'their hours are hours of a day', PLACES.filter((p) => p.hours).map((p) => `${p.id} ${p.hours.join(' to ')}`).join(', '));
const known = { gift: giftsOf(EVENTS).map((g) => g.key), errand: ERRANDS.map((e) => e.id), encounter: ENCOUNTERS.map((e) => e.id), first: FIRSTS.map((f) => f.id) };
{ // Not everybody can fly, and three encounters want luck: the last stop leaves over more than is hard to get
  const p = createPassport({ storage: null, events: EVENTS, known }), all = p.total(), last = TITLES.at(-1)[0];
  check(TITLES.every(([n], i) => !i || n > TITLES[i - 1][0]) && last <= 0.86 * all, 'the last stop does not take everything', `${last} of ${all} marks: ${KINDS.map((k) => `${p.total(k)} ${k}`).join(', ')}`);
  check(new Set(known.first).size === FIRSTS.length && FIRSTS.every((f) => /^[a-z]+$/.test(f.id) && f.name.length <= 34 && f.hint.length <= 64 && f.note.length <= 56), 'what one does for the first time has a name, a hint and a note that fit', `${FIRSTS.length}`);
}

console.log('\nthe way there');
const world = await loadWorld(), reach = reachOf(world), nearest = [], spawn = world.collision.spawn;
/** Nothing stands between his eyes and the thing up there (its own roof apart), no wall and no crown of a tree. */
const sees = (q, [x, y, z]) => { const n = Math.ceil(Math.hypot(x - q.x, z - q.z)), e = q.y + 1.7; for (let i = 2; i < n - 9; i++) { const t = i / n, h = e + (y - e) * t; if (!world.collision.isFree(q.x + (x - q.x) * t, q.z + (z - q.z) * t, 0.05, h, h + 0.1)) return false; }
  const ex = x - q.x, ez = z - q.z; return !world.trees.trees.some((o) => { const t = ((o.x - q.x) * ex + (o.z - q.z) * ez) / (ex * ex + ez * ez), h = e + (y - e) * t; return t > 0 && t < 1 && h < o.h && h > o.h * 0.2 && Math.hypot(q.x + ex * t - o.x, q.z + ez * t - o.z) < o.w / 2; }); };
for (const p of PLACES) {
  if (p.inside) {
    const b = fs.readFileSync(new URL(`../public/interiors/${p.inside.replace('/', '-')}.bin`, import.meta.url)), d = await decodeBuilding(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), names = new Set(d.rooms.map((r) => r.name));
    const doors = JSON.parse(fs.readFileSync(new URL('../public/interiors/index.json', import.meta.url), 'utf8')).buildings.find((q) => q[0] === p.inside)?.[2] ?? [];
    if (!p.rooms.every((r) => names.has(r))) nearest.push(`${p.id}: no room ${p.rooms.filter((r) => !names.has(r)).join(', ')}`);
    if (!doors.some(([x, , z]) => Math.hypot(x - p.x, z - p.z) < p.r && reach.near(x, z, 9).length)) nearest.push(`${p.id}: its door is not reached`);
    continue;
  }
  const spots = reach.near(p.x, p.z, p.r).filter((q) => isAt(p, q.x, q.y, q.z, ...towards(p, q.x, q.y, q.z), mid(p.hours)) && (!p.look || sees(q, p.look)));
  if (spots.length < 12 || (p.look && spots.length < 0.6 * reach.near(p.x, p.z, p.r).length)) nearest.push(`${p.id}: ${spots.length} m² of ${reach.near(p.x, p.z, p.r).length}`);
}
none(nearest, 'each can be reached on foot from the start', `${reach.count} m² walked`);
none(PLACES.filter((p) => isAt(p, spawn.x, 0, spawn.z, spawn.yaw, 0.3, 13)).map((p) => p.id), 'none is given for standing where the game starts');
none(PLACES.filter((p) => !p.inside && PLACES.some((q) => q !== p && !q.inside && Math.hypot(p.x - q.x, p.z - q.z) < Math.max(p.r, q.r) && !(p.y && q.y && (p.y[1] < q.y[0] || q.y[1] < p.y[0])))).map((p) => p.id), 'no two lie in each other');

none(EVENTS.filter((e) => !e.inside && reach.near(e.at.x, e.at.z, e.at.r + 1.5).length < 12).map((e) => `${e.id}: ${reach.near(e.at.x, e.at.z, e.at.r + 1.5).length} m²`), 'every event has ground to stand on, reached from the start', `${EVENTS.filter((e) => !e.inside).length}`);
const HOUSES = new Map(JSON.parse(fs.readFileSync(new URL('../public/interiors/index.json', import.meta.url), 'utf8')).buildings.map((b) => [b[0], b[2]]));
none(EVENTS.filter((e) => e.inside && !(HOUSES.get(e.inside) ?? []).some(([x, , z]) => reach.near(x, z, 9).length)).map((e) => e.id), 'or is in a building with a door that is reached', EVENTS.filter((e) => e.inside).map((e) => e.id).join());
{ // the track all round, and both ends of the bridge, for the first times
  const n = TRACK.inner.length / 2, gaps = []; for (let i = 0; i < n; i += 4) { const x = (TRACK.inner[2 * i] + TRACK.outer[2 * Math.round((i * (TRACK.outer.length / 2 - 1)) / (n - 1))]) / 2, z = (TRACK.inner[2 * i + 1] + TRACK.outer[2 * Math.round((i * (TRACK.outer.length / 2 - 1)) / (n - 1)) + 1]) / 2; if (!reach.near(x, z, 6).some((q) => onTrack(q.x, q.z))) gaps.push(`${x.toFixed(0)},${z.toFixed(0)}`); }
  none(gaps, 'the running track can be walked all round');
  const deck = reach.near(-260, -240, 110).filter((q) => q.x > -315 && q.x < -205 && q.y > 3), a = deck.filter((q) => q.z > -165).length, b = deck.filter((q) => q.z < -316).length; check(a > 12 && b > 12, 'both ends of the bridge can be stood on', `${a} and ${b} m²`);
}

console.log('\ngiving');
check(within(20, [19, 5]) && within(2, [19, 5]) && !within(5, [19, 5]) && !within(12, [19, 5]) && within(19, [19, 5]) && within(18, [17.5, 19.5]) && !within(19.5, [17.5, 19.5]) && within(3, undefined), 'hours, also over midnight');
const look = { id: 'l', x: 0, z: 0, r: 10, look: [0, 50, -95] };
check(isAt(look, 0, 0, 5, 0, -0.4, 13) && !isAt(look, 0, 0, 5, 0, 0.3, 13) && !isAt(look, 0, 0, 5, Math.PI, -0.4, 13) && !isAt(look, 0, 0, 5, Math.PI / 2, -0.4, 13) && isAt(look, 0, 0, 5, 2 * Math.PI + 0.3, -0.3, 13), 'a place to look from wants the view turned there');
const player = { position: { x: 9e3, y: 0, z: 9e3 }, cameraYaw: 0, cameraPitch: 0.3, flying: false }, clock = { hours: 13, day: 3 }, ctx = { player, clock };
const stand = (p) => { player.position.x = p.x; player.position.z = p.z; player.position.y = p.y ? (p.y[0] + p.y[1]) / 2 : 0; [player.cameraYaw, player.cameraPitch] = towards(p, p.x, 0, p.z); clock.hours = mid(p.hours); return p.inside ? { inside: { ref: p.inside }, room: { name: p.rooms[0] } } : { inside: null, room: null }; };
{
  const store = shop(), pass = createPassport({ storage: store, clock, events: [] }), told = []; pass.on((w) => told.push(w));
  player.flying = true; for (const p of PLACES) pass.update(1, ctx, stand(p)); check(!told.length, 'nothing from the air'); player.flying = false;
  const odd = PLACES.filter((p) => p.hours); for (const p of odd) { stand(p); clock.hours = (mid(p.hours) + 12) % 24; pass.update(1, ctx, null); } none(told.map((w) => w.id), 'the late ones not at the other end of the day'); told.length = 0;
  for (const p of PLACES.filter((q) => q.inside)) { stand(p); pass.update(1, ctx, { inside: null, room: null }); pass.update(1, ctx, { inside: { ref: p.inside }, room: { name: 'cellar' } }); } check(!told.length, 'a room not from the street, nor from another room');
  for (let k = 0; k < 3; k++) for (const p of PLACES) pass.update(1, ctx, stand(p));
  none(['west', 'bridge', 'chapel', 'east'].filter((s) => told.filter((w) => w.kind === 'district' && w.id === s).length !== 1), 'each stretch is said to be whole, once'); check(told.filter((w) => w.kind === 'stop').map((w) => +w.id).join() === '1,2,3' && pass.stop === stopOf(PLACES.length), 'and each stop on the way');
  for (let i = told.length; i--;) if (told[i].kind !== 'place') told.splice(i, 1);
  check(told.length === PLACES.length && pass.count('place') === PLACES.length, 'each is given once when he comes three times', `${told.length}`);
  check(pass.add('place', ids[0]) === false && pass.add('gift', 'flyer/x') === true && pass.add('gift', 'flyer/x') === false && pass.add('nonsense', 'x') === false && pass.add('gift', '') === false && told.length === PLACES.length + 1, 'nothing is given twice, and nothing of no kind');
  check(pass.met('errand', 'e') && !pass.met('errand', 'e') && pass.isMet('errand', 'e') && pass.add('errand', 'e') && !pass.isMet('errand', 'e') && !pass.met('errand', 'e'), 'an errand is met, then done');
  const again = createPassport({ storage: store, clock, events: [] });
  check(KINDS.every((k) => again.count(k) === pass.count(k)) && again.when('gift', 'flyer/x').day === 3 && again.stop === pass.stop && again.districts().length === 4, 'all of it is there the next time');
  pass.clear(); check(told.at(-1) === null && KINDS.every((k) => !pass.count(k)) && !pass.stop && !createPassport({ storage: store }).count('place'), 'starting over empties it for good');
}
{ // two tabs of one browser: what either has got is kept
  const store = shop(), a = createPassport({ storage: store }), b = createPassport({ storage: store }); a.met('errand', 'e'); a.add('place', ids[0]); a.add('place', ids[1]); b.add('place', ids[2]); b.add('errand', 'e'); a.add('gift', 'x');
  const all = createPassport({ storage: store }); check(all.count('place') === 3 && all.has('errand', 'e') && !all.isMet('errand', 'e') && all.count('gift') === 1 && b.count('place') === 3, 'two tabs do not wipe out each other\'s stamps');
  b.clear(); check(!createPassport({ storage: store }).count('place'), 'starting over in one of them empties it too');
}
{
  const pass = createPassport({ storage: shop(), clock, events: EVENTS }), got = [], shut = []; pass.on((w) => got.push(w.id));
  for (const e of EVENTS) { const at = e.inside ? { inside: { ref: e.inside }, room: { name: 'anywhere' } } : null; if (e.inside) { pass.update(1, ctx, null); clock.day = 5; clock.hours = 19.5; player.position.x = e.at.x; player.position.z = e.at.z; pass.update(1, ctx, null); pass.update(1, ctx, { inside: { ref: 'way/1' }, room: { name: 'x' } }); if (pass.has('event', e.id)) shut.push(`${e.id} from outside`); } player.position.x = e.at.x; player.position.z = e.at.z; player.position.y = 0; for (let h = 0; h < 168 && !pass.has('event', e.id); h++) { clock.day = Math.floor(h / 24); clock.hours = h % 24 + 0.5; const n = got.length; pass.update(1, ctx, at); if (got.slice(n).some((i) => EVENTS.some((q) => q.id === i && !q.open(clock.hours, clock.day)))) shut.push(e.id); } }
  none([...EVENTS.filter((e) => !pass.has('event', e.id)).map((e) => e.id), ...shut], 'every event is seen by who stands there while it is on, and not before', `${EVENTS.length}`);
  const gifts = giftsOf(EVENTS), kinds = gifts.map((g) => g.key); check(new Set(kinds).size === kinds.length && gifts.every((g) => g.name && g.color), 'what is given away has a name and a colour', `${gifts.length} things`);
  check(new Set(ERRANDS.map((e) => e.id)).size === ERRANDS.length && ERRANDS.every((e) => e.id && e.title && e.blurb), 'errands have an id of their own, a title and a line', `${ERRANDS.length}`);
}

console.log('\nthe store');
const broken = ['', '{', 'null', '7', '[]', '"x"', '{"v":99,"got":{"place":{"arena":[1,2]}}}', '{"v":2}', '{"v":2,"got":[]}', '{"v":2,"got":{"place":["arena"],"gift":7},"met":{},"stop":"x"}', '{"v":2,"got":null,"met":[3,null]}'];
none(broken.filter((t) => { return [KEY, OLD_KEY].some((key) => { const p = createPassport({ storage: shop({ [key]: t }) }); return KINDS.some((k) => p.count(k)) || p.stop || !p.add('place', 'arena'); }); }), 'a broken one starts empty and works', `${broken.length} ways`);
{ const p = createPassport({ storage: shop({ [KEY]: '{"v":2,"got":{"place":{"arena":"x","dome":null}},"met":["errand/a"]}' }) }); check(p.has('place', 'arena') && p.has('place', 'dome') && p.when('place', 'arena').hours === 0 && p.isMet('errand', 'a'), 'a date that is no date costs no stamp'); }
{ const no = () => { throw new Error('no'); }, p = createPassport({ storage: { getItem: no, setItem: no, removeItem: no } }); check(p.add('place', 'arena') && p.has('place', 'arena') && createPassport({ storage: null }).add('place', 'arena'), 'a full or forbidden one is no reason to stop'); }
{ const s = shop({ [OLD_POCKET]: '{"flyer":["pigeons"],"button":["naps",3]}' }), p = createPassport({ storage: s }); check(p.has('gift', 'flyer/pigeons') && p.count('gift') === 2 && !s.m.has(OLD_POCKET) && createPassport({ storage: s }).count('gift') === 2 && createPocket(p).has({ kind: 'flyer', id: 'pigeons' }), 'what was in the pocket before moves over once'); }

{ // the first version of the store: an entry of its own, titles for stamps alone
  const old = (n, more = {}, met = []) => JSON.stringify({ v: 1, got: { place: Object.fromEntries(ids.slice(0, n).map((i, k) => [i, [k % 7, 12.5]])), ...more }, met }), at = (n, more, met) => { const s = shop({ [OLD_KEY]: old(n, more, met) }); return [createPassport({ storage: s, events: EVENTS, known }), s]; };
  const wrong = [[0, 0], [1, 1], [4, 1], [5, 2], [10, 3], [16, 4], [22, 5], [28, 6], [31, 6], [32, 7]].filter(([n, stop]) => { const [p, s] = at(n); return p.stop !== stop || p.marks() !== n || createPassport({ storage: s, events: EVENTS, known }).stop !== stop; }); none(wrong.map(([n]) => `${n} stamps`), 'who had a title keeps it, today and the next time');
  const [p, s] = at(32, { gift: Object.fromEntries(known.gift.map((g) => [g, [1, 9]])), event: { doves: [2, 8] }, errand: { [ERRANDS[0].id]: [2, 8] }, encounter: { [ENCOUNTERS[0].id]: [3, 3] } }, ['errand/dog']);
  check(p.count('gift') === known.gift.length && p.has('event', 'doves') && p.count('errand') === 1 && p.count('encounter') === 1 && p.isMet('errand', 'dog') && p.when('place', ids[3]).hours === 12.5 && p.districts().length === 4 && s.m.get(OLD_KEY) !== undefined && JSON.parse(s.m.get(KEY)).v === 2, 'all of a full one comes over, with its dates and what is open; the old entry is left as it is');
  p.add('first', 'bike'); s.setItem(OLD_KEY, old(2)); const q = createPassport({ storage: s, events: EVENTS, known }); check(q.has('first', 'bike') && q.count('place') === 32 && q.stop === 7, 'a tab with the old game that writes again spoils nothing');
  q.clear(); check(!s.m.has(OLD_KEY) && !createPassport({ storage: s, events: EVENTS, known }).marks(), 'starting over takes the old one away too');
  const r = createPassport({ storage: null, events: EVENTS, known }); r.add('gift', 'flyer/nobody-knows'); check(r.count('gift') === 1 && !r.marks(), 'what is in no list counts no mark');
  const top = createPassport({ storage: null, events: EVENTS, known }), seen = []; top.on((w) => w.kind === 'stop' && seen.push(+w.id)); const all = [...ids.map((i) => ['place', i]), ...EVENTS.map((e) => ['event', e.id]), ...Object.entries(known).flatMap(([k, l]) => l.map((i) => [k, i]))]; let steady = true, n = 0;
  for (const [k, i] of all) { const need = top.next?.more; top.add(k, i); n++; steady &&= top.stop === stopOf(n) && (!top.next || top.next.more === TITLES[top.stop + 1][0] - n) && (need !== 1 || seen.at(-1) === top.stop); } check(steady && seen.join() === '1,2,3,4,5,6,7' && !top.next && top.marks() === top.total(), 'every mark counts one, and each stop comes when it is said to', `${n}`);
}

console.log('\nfor the first time');
{ // each played with nothing but numbers: what the systems would show
  const pass = createPassport({ storage: null, events: [], known }), P = { position: { x: 5000, y: 0, z: 5000 }, rideState: 0, riding: false, flying: false, car: null, bikePace: null }, c = { hours: 13, day: 3, sunElevation: 1 }, S = { ride: { on: false, seated: false }, interiors: { inside: null, room: null, riding: false } }, f = createFirsts({ passport: pass, systems: S }), at = { player: P, clock: c };
  const go = (x, z, v = 3) => { let n = 0; for (;;) { const dx = x - P.position.x, dz = z - P.position.z, d = Math.hypot(dx, dz), s = Math.min(d, v * 0.25); if (d > 0) { P.position.x += (dx / d) * s; P.position.z += (dz / d) * s; } f.update(0.25, at); if (d <= s || ++n > 1e5) return; } }, put = (x, z, y = 0) => { P.position.x = x; P.position.z = z; P.position.y = y; f.update(0.25, at); }, has = (i) => pass.has('first', i), did = {};
  put(5000, 5000); go(5400, 5000); const none_ = !pass.count('first');
  P.riding = true; P.rideState = 3; P.bikePace = { pace: { electric: false } }; go(5450, 5000, 6); const early = has('bike'); go(5600, 5000, 6); did.bike = !early && has('bike') && !has('electric'); P.bikePace.pace.electric = true; P.riding = false; f.update(0.25, at); P.riding = true; go(5750, 5000, 7); did.electric = has('electric'); P.riding = false; P.rideState = 0; P.bikePace = null;
  put(6000, 5000); P.car = {}; P.rideState = 5; go(6300, 5000, 11); did.car = has('car'); P.car = null; P.rideState = 0; go(6301, 5000); const away = has('parked'); P.car = {}; go(6500, 5000, 11); go(6303, 5000, 11); P.car = null; go(6303, 5001.5); did.parked = !away && has('parked');
  S.ride.on = true; f.update(0.25, at); const stood = has('seat'); S.ride.seated = true; f.update(0.25, at); did.seat = !stood && has('seat'); S.ride.on = S.ride.seated = false;
  const house = (ref, n) => ({ ref, data: { rooms: Array.from({ length: n + 1 }, (_, i) => ({ floor: i, name: `${i}` })) } }), I = S.interiors; I.inside = house('way/1', 5); I.room = I.inside.data.rooms[5]; f.update(0.25, at); I.inside = house('way/2', 12); I.room = I.inside.data.rooms[11]; f.update(0.25, at); const low = has('top'); I.riding = true; f.update(0.25, at); I.riding = false; I.room = I.inside.data.rooms[12]; f.update(0.25, at); did.top = !low && has('top'); did.lift = has('lift');
  I.inside = house('way/102384832', 3); I.room = I.inside.data.rooms[0]; const g = goals(5)[0].hours; c.day = 5; c.hours = g - 0.01; f.update(0.25, at); const before = has('goal'); c.day = 4; c.hours = g + 0.01; f.update(0.25, at); const other = has('goal'); c.day = 5; f.update(0.25, at); did.goal = !before && !other && has('goal'); I.inside = I.room = null; c.day = 3; c.hours = 13;
  put(-262, -150, 6); go(-262, -250); put(-262, -325, 6); const leapt = has('bridge'); go(-262, -150); did.bridge = !leapt && has('bridge');
  const ring = []; for (let i = 0; i < TRACK.inner.length; i += 2) { let b = 0, d = 1e9; for (let k = 0; k < TRACK.outer.length; k += 2) { const e = Math.hypot(TRACK.outer[k] - TRACK.inner[i], TRACK.outer[k + 1] - TRACK.inner[i + 1]); if (e < d) { d = e; b = k; } } ring.push([(TRACK.inner[i] + TRACK.outer[b]) / 2, (TRACK.inner[i + 1] + TRACK.outer[b + 1]) / 2]); }
  put(...ring[0]); for (const q of ring.slice(1, ring.length >> 1)) go(...q); for (const q of ring.slice(0, ring.length >> 1).reverse()) go(...q); const half = has('lap'); for (const q of [...ring, ring[0], ring[1]]) go(...q, 5); did.lap = !half && has('lap');
  c.hours = 18.8; c.sunElevation = 0; f.update(0.25, at); const dusk = has('sunrise'); c.hours = 5.3; f.update(0.25, at); did.sunrise = !dusk && has('sunrise'); P.flying = true; f.update(0.25, at); did.air = has('air');
  P.flying = false; at.falls = { fell: 0, bowled: 0 }; f.update(0.25, at); const upright = has('tumble') || has('skittle'); at.falls.fell = 1; f.update(0.25, at); did.tumble = !upright && has('tumble') && !has('skittle'); at.falls.bowled = 1; f.update(0.25, at); did.skittle = has('skittle');
  none([...(none_ ? [] : ['given for walking']), ...FIRSTS.filter((q) => !did[q.id]).map((q) => q.id)], 'each is given for doing it, and for nothing less', `${FIRSTS.length}`);
}

console.log(bad ? `\n${bad} checks FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
