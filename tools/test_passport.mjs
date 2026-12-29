#!/usr/bin/env node
// The campus passport (src/passport.js): node --expose-gc tools/test_passport.mjs (about a minute, nearly all of it the walk)
//   1. the places: ids of their own, a stamp each, words, a stretch, inside the border
//   2. each can be reached on foot from the start, at the height it asks for; rooms exist, and their door opens to the street
//   3. hours, also over midnight; the way one looks; nothing from the air, nothing from the street for a room
//   4. nothing is given twice; the store: kept, empty, broken, full, forbidden, older; starting over
//   5. next to no memory is taken from picture to picture
import fs from 'node:fs';
import { EVENTS } from '../src/happenings/all.js';
import { ERRANDS } from '../src/errands/all.js';
import { createPassport, isAt, KEY, KINDS, nextTitle, OLD_POCKET, titleOf, TITLES, within } from '../src/passport.js';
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
  const player = { position: { x: 480.5, y: 0, z: -20 }, cameraYaw: 0, cameraPitch: 0.3, flying: false }, clock = { hours: 3.9, day: 2 }, at = { player, clock }, pass = createPassport({ storage: null, clock, events: EVENTS }), out = { inside: null, room: null }, STEPS = 100000;
  let per = Infinity; // the least of a few goes: the first ones still hold what the engine needs to make the code fast, and on a busy machine that takes longer
  for (let go = 0; go < 60 && per >= 8; go++) { globalThis.gc?.(); const before = process.memoryUsage().heapUsed; for (let i = 0; i < STEPS; i++) { player.position.x = 480.5 + (i % 40); pass.update(0.3, at, out); } per = Math.min(per, (process.memoryUsage().heapUsed - before) / STEPS); }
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
check(TITLES.at(-1)[0] === PLACES.length && nextTitle(PLACES.length) === null && titleOf(0) === TITLES[0][1] && nextTitle(0).more === 1, 'the last title takes every stamp');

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
  check(told.length === PLACES.length && pass.count('place') === PLACES.length, 'each is given once when he comes three times', `${told.length}`);
  check(pass.add('place', ids[0]) === false && pass.add('gift', 'flyer/x') === true && pass.add('gift', 'flyer/x') === false && pass.add('nonsense', 'x') === false && pass.add('gift', '') === false && told.length === PLACES.length + 1, 'nothing is given twice, and nothing of no kind');
  check(pass.met('errand', 'e') && !pass.met('errand', 'e') && pass.isMet('errand', 'e') && pass.add('errand', 'e') && !pass.isMet('errand', 'e') && !pass.met('errand', 'e'), 'an errand is met, then done');
  const again = createPassport({ storage: store, clock, events: [] });
  check(KINDS.every((k) => again.count(k) === pass.count(k)) && again.when('gift', 'flyer/x').day === 3, 'all of it is there the next time');
  pass.clear(); check(told.at(-1) === null && KINDS.every((k) => !pass.count(k)) && !createPassport({ storage: store }).count('place'), 'starting over empties it for good');
}
{ // two tabs of one browser: what either has got is kept
  const store = shop(), a = createPassport({ storage: store }), b = createPassport({ storage: store }); a.met('errand', 'e'); a.add('place', ids[0]); a.add('place', ids[1]); b.add('place', ids[2]); b.add('errand', 'e'); a.add('gift', 'x');
  const all = createPassport({ storage: store }); check(all.count('place') === 3 && all.has('errand', 'e') && !all.isMet('errand', 'e') && all.count('gift') === 1 && b.count('place') === 3, 'two tabs do not wipe out each other\'s stamps');
  b.clear(); check(!createPassport({ storage: store }).count('place'), 'starting over in one of them empties it too');
}
{
  const pass = createPassport({ storage: shop(), clock, events: EVENTS }), got = [], shut = []; pass.on((w) => got.push(w.id));
  for (const e of EVENTS) { player.position.x = e.at.x; player.position.z = e.at.z; player.position.y = 0; for (let h = 0; h < 168 && !pass.has('event', e.id); h++) { clock.day = Math.floor(h / 24); clock.hours = h % 24 + 0.5; const n = got.length; pass.update(1, ctx, null); if (got.slice(n).some((i) => EVENTS.some((q) => q.id === i && !q.open(clock.hours, clock.day)))) shut.push(e.id); } }
  none([...EVENTS.filter((e) => !pass.has('event', e.id)).map((e) => e.id), ...shut], 'every event is seen by who stands there while it is on, and not before', `${EVENTS.length}`);
  const gifts = giftsOf(EVENTS), kinds = gifts.map((g) => g.key); check(new Set(kinds).size === kinds.length && gifts.every((g) => g.name && g.color), 'what is given away has a name and a colour', `${gifts.length} things`);
  check(new Set(ERRANDS.map((e) => e.id)).size === ERRANDS.length && ERRANDS.every((e) => e.id && e.title && e.blurb), 'errands have an id of their own, a title and a line', `${ERRANDS.length}`);
}

console.log('\nthe store');
const broken = ['', '{', 'null', '7', '[]', '"x"', '{"v":99,"got":{"place":{"arena":[1,2]}}}', '{"v":1}', '{"v":1,"got":[]}', '{"v":1,"got":{"place":["arena"],"gift":7},"met":{}}', '{"v":1,"got":null,"met":[3,null]}'];
none(broken.filter((t) => { const p = createPassport({ storage: shop({ [KEY]: t }) }); return KINDS.some((k) => p.count(k)) || !p.add('place', 'arena'); }), 'a broken one starts empty and works', `${broken.length} ways`);
{ const p = createPassport({ storage: shop({ [KEY]: '{"v":1,"got":{"place":{"arena":"x","dome":null}},"met":["errand/a"]}' }) }); check(p.has('place', 'arena') && p.has('place', 'dome') && p.when('place', 'arena').hours === 0 && p.isMet('errand', 'a'), 'a date that is no date costs no stamp'); }
{ const no = () => { throw new Error('no'); }, p = createPassport({ storage: { getItem: no, setItem: no, removeItem: no } }); check(p.add('place', 'arena') && p.has('place', 'arena') && createPassport({ storage: null }).add('place', 'arena'), 'a full or forbidden one is no reason to stop'); }
{ const s = shop({ [OLD_POCKET]: '{"flyer":["pigeons"],"button":["naps",3]}' }), p = createPassport({ storage: s }); check(p.has('gift', 'flyer/pigeons') && p.count('gift') === 2 && !s.m.has(OLD_POCKET) && createPassport({ storage: s }).count('gift') === 2 && createPocket(p).has({ kind: 'flyer', id: 'pigeons' }), 'what was in the pocket before moves over once'); }

console.log(bad ? `\n${bad} checks FAILED` : '\nall good');
process.exit(bad ? 1 : 0);
