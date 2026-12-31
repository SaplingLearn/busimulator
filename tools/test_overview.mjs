#!/usr/bin/env node
// The view from above (src/overview-places.js, src/overview-way.js), in the world of the robot player:  node tools/test_overview.mjs
//   1. what carries a sign: every kind is there, inside the border, the names are the game's own
//   2. a click: a ray from above on each kind of building meets it, a taller one before it first
//   3. every kind of thing has a card, and a free place to stand; so have all buildings but a handful
//   4. the player goes to twenty places and more: on the ground, free, off road and rails, reached on foot from the start, and
//      the keys move him there
//   5. from a bike (left behind), from a building, with the dog and with somebody who is lost: they come along
//   6. the way: from the start to each, along the walks, on the ground; the card says how many minutes it is
import fs from 'node:fs';
import { loadWorld } from './robot/world.mjs';
import { reachOf } from './passport_reach.mjs';
import { createOverviewPlaces, NAMES, until } from '../src/overview-places.js';
import { cardLines, dashes, findWay, wayTo } from '../src/overview-way.js';
import { createErrands } from '../src/errands/index.js';
import { createPassport } from '../src/passport.js';
import { ERRANDS } from '../src/errands/all.js';
import { EVENTS } from '../src/happenings/all.js';
import { footing } from '../src/land.js';
import { edge } from '../src/world-edge.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const none = (l, what) => check(!l.length, what, l.length ? `${l.length}: ${l.slice(0, 6).join('; ')}` : '');
const t0 = performance.now(), w = await loadWorld(), { ctx, player, people } = w, free = w.collision, places = people.places;
ctx.clock.day = 3; ctx.clock.hours = 13;
const passport = ctx.passport = createPassport({ clock: ctx.clock, events: EVENTS, storage: null });
const errands = createErrands(ctx, { people, storage: null });
const index = JSON.parse(fs.readFileSync(new URL('../public/interiors/index.json', import.meta.url), 'utf8')), doors = [];
for (const [ref, , list] of index.buildings) for (const [x, y, z, yaw, wd, h, run, port] of list) doors.push({ ref, x, y, z, yaw, w: wd, h, run, port });
let left = 0; const systems = { people, errands, streetFurniture: { items: w.items }, interiors: { doors, leave() { left++; player.setIndoors(null); } } };
const P = createOverviewPlaces({ ctx, systems, passport, events: EVENTS, errands: ERRANDS });
const dt = 1 / 30, tick = (n = 1) => { for (let i = 0; i < n; i++) { ctx.clock.seconds += dt; player.update(dt); errands.update(dt, ctx); } };
console.log(`the world took ${((performance.now() - t0) / 1000).toFixed(0)} s`);

console.log('\nsigns');
const marks = P.marks(), kinds = (k) => marks.filter((m) => m.kind === k);
for (const [k, n] of [['building', 20], ['stop', 7], ['place', 32], ['errand', 5], ['event', 2], ['bikes', 4]]) check(kinds(k).length >= n, `${k}: ${kinds(k).length}`);
check(new Set(marks.map((m) => m.id)).size === marks.length, 'each with an id of its own');
none(marks.filter((m) => !m.name || !Number.isFinite(m.x + m.y + m.z)).map((m) => m.id), 'each with a name and a place');
none(Object.keys(NAMES).filter((r) => !P.houses.some((b) => b.id === r)), 'every building with a name is there');
none(marks.filter((m) => m.kind !== 'building' && edge.distance(m.x, m.z) < -3).map((m) => m.id), 'inside the border');
const real = JSON.parse(fs.readFileSync(new URL('../public/data/building-models.json', import.meta.url), 'utf8')).campuses[0].buildings.map((b) => b.name).filter(Boolean);
none(P.houses.filter((b) => real.includes(b.name)).map((b) => b.name), 'none is called by its real name');
check(until({ open: (h) => h >= 11 && h < 14.5 }, 13, 3) === '14:30' && until({ open: () => true }, 13, 3) === '', 'until when something goes on');

console.log('\nclicks');
{ // from the south and above, as the camera looks
  const miss = [], f = Math.hypot(0.8, 0.6);
  for (const b of P.houses.filter((q) => q.known)) { const p = b.parts.reduce((a, q) => (q.top > a.top ? q : a)); let x = 0, z = 0; for (let i = 0; i < p.ring.length; i += 2) { x += p.ring[i]; z += p.ring[i + 1]; } x /= p.ring.length / 2; z /= p.ring.length / 2;
    const L = 420, hit = P.pick(x, p.top + (L * 0.8) / f, z + (L * 0.6) / f, 0, -0.8 / f, -0.6 / f); if (hit !== b) miss.push(`${b.name}: ${hit?.name ?? 'nothing'}`); }
  check(miss.length <= 2, 'a click on its roof is a click on it', miss.join('; ') || `${P.houses.length} buildings`); // (an L-shaped one has its middle outside)
  check(P.pick(100, 300, -250, 0, -1, 0) === null, 'the river is none');
  const t = performance.now(); for (let i = 0; i < 1000; i++) P.pick(-600 + i, 300, 200, 0.05, -0.8, -0.6); const ms = (performance.now() - t) / 1000; check(ms < 1, 'and costs little', `${(ms * 1000).toFixed(0)} us`);
}

console.log('\ncards and places to stand');
const reach = reachOf(w), wrong = [], poor = [];
/** What is wrong with standing there? */
function look(g, range) {
  if (!g) return 'nowhere'; const f = footing(g.x, g.y, g.z);
  if (!Number.isFinite(g.x + g.y + g.z + g.yaw)) return 'no numbers';
  if (!free.isFree(g.x, g.z, player.radius, f, f + 1.75)) return 'not free';
  if (Math.abs(places.groundY(g.x, g.z, g.y) - g.y) > 0.05) return 'not on the ground';
  if (edge.distance(g.x, g.z) < 0.5) return 'outside';
  if ((!range || range[0] > 3) && places.roadClear(g.x, g.z) < 0) return 'on the road';
  if (!reach.near(g.x, g.z, 1.6).some((q) => Math.abs(q.y - g.y) < 0.7)) return 'not reached on foot';
  return '';
}
const all = marks.map((m) => [m, P.goal(m)]);
for (const [m, g] of all) { const c = P.card(m), bad = look(g, m.place?.y); if (bad) wrong.push(`${m.id} ${m.name}: ${bad}`); if (!c.name || !c.lines.length || c.lines.some((l) => !l || /undefined|NaN/.test(l))) poor.push(m.id); }
none(wrong, `${all.length} signs, a free place to stand for each`); none(poor, 'and a card');
{
  const l = [], t = performance.now(); let far = 0;
  for (const b of P.houses) { const g = P.goal(b), bad = look(g); if (bad) l.push(`${b.id} ${b.x.toFixed(0)},${b.z.toFixed(0)}: ${bad}`); else if (g.x < b.minX - 25 || g.x > b.maxX + 25 || g.z < b.minZ - 25 || g.z > b.maxZ + 25) far++; }
  check(l.length <= P.houses.length * 0.02, 'so have the buildings', `${l.length} of ${P.houses.length} have none, ${far} more than 25 m off, ${((performance.now() - t) / P.houses.length).toFixed(1)} ms each; ${l.slice(0, 5).join('; ')}`);
}

console.log('\ngoing there');
const some = [...kinds('stop'), ...kinds('building').slice(0, 8), ...kinds('place').filter((m, i) => i % 4 === 0), ...kinds('event'), ...kinds('errand').slice(0, 3), ...kinds('bikes').slice(0, 2)];
{
  const l = [];
  for (const m of some) {
    const g = P.goal(m); P.go(g); tick(6); const p = player.position, at = Math.hypot(p.x - g.x, p.z - g.z); let far = 0;
    if (at > 0.3 || Math.abs(p.y - g.y) > 0.2) l.push(`${m.id}: slid ${at.toFixed(2)} m, ${(p.y - g.y).toFixed(2)} up`);
    for (const k of ['KeyS', 'KeyA', 'KeyD', 'KeyW']) { const x = p.x, z = p.z; w.press(k); tick(20); w.releaseAll(); tick(4); far = Math.max(far, Math.hypot(p.x - x, p.z - z)); if (far > 1.5) break; }
    if (far <= 1.5) l.push(`${m.id}: cannot walk (${far.toFixed(1)} m)`);
  }
  none(l, `${some.length} places, and he walks on from each`);
}

console.log('\nwho goes with him');
{
  const p = player.position, home = P.goal(kinds('stop').find((m) => m.stop === 'bu-central'));
  const one = w.bikes[0], l = []; // (those that can be ridden come first)
  for (const wait of [0.2, 0.9, 6]) { // on the way to it, getting on, riding
    if (!one) break;
    let got = false; for (let k = 0; k < 40 && !got; k++) { const a = (k / 40) * 6.283; if (free.isFree(one.x + Math.sin(a) * 1.4, one.z + Math.cos(a) * 1.4, 0.36)) { player.teleport(one.x + Math.sin(a) * 1.4, one.z + Math.cos(a) * 1.4, 0); tick(2); player.toggleBike(); got = player.rideState !== 0; } }
    if (!got) { l.push(`no bike taken (${wait})`); continue; }
    tick(Math.round(wait / dt)); const was = player.rideState, x = p.x, z = p.z, said = P.go(home); tick(20);
    if (player.rideState || !/bike/.test(said) || Math.hypot(p.x - home.x, p.z - home.z) > 1 || Math.min(...w.bikes.map((q) => Math.hypot(q.x - x, q.z - z))) > 3) l.push(`state ${was}: ${said}, ${player.rideState}`);
  }
  check(one && !l.length, 'a bike is left where it is, whatever he was doing with it', l.join('; '));
  systems.interiors.leave(); left = 0; P.go(home); check(left === 1, 'out of the building he was in');
  for (const [id, who] of [['first-day', 'person'], ['dog', 'dog']]) {
    P.go(home); errands.take(id); if (id === 'dog') { errands.state.step = 3; } tick(5);
    const F = errands.followers[who], far = P.goal(kinds('stop').find((m) => m.stop === 'babcock')), next = P.marks().find((m) => m.kind === 'next');
    const said = P.go(far); tick(1); const d1 = Math.hypot(F.x - p.x, F.z - p.z); w.press('KeyW'); tick(60); w.releaseAll(); tick(60); const d2 = Math.hypot(F.x - p.x, F.z - p.z), on = free.isFree(F.x, F.z, 0.18, F.y + 0.28, F.y + 1.5);
    check(errands.with === who && d1 < 3 && d2 < 5 && on && /comes along/.test(said) && errands.state?.id === id && next, `${id}: goes along, and on with him`, `${d1.toFixed(1)} m, then ${d2.toFixed(1)} m; "${said}"`);
    const g = next && P.goal(P.marks().find((m) => m.kind === 'next')); check(!look(g), 'and one can go to where it leads', look(g)); errands.drop();
  }
}

console.log('\nthe way');
{
  const l = [], s = w.collision.spawn; let longest = 0, most = 0;
  for (const m of marks) {
    const g = P.goal(m), t = performance.now(), way = g && findWay(w.net, places, s.x, s.z, g.x, g.z); most = Math.max(most, performance.now() - t); if (!way) { l.push(`${m.id}: none`); continue; }
    let len = 0; for (let i = 1; i < way.length; i++) len += Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]); longest = Math.max(longest, len);
    if (len > 3 * Math.hypot(g.x - s.x, g.z - s.z) + 200) l.push(`${m.id}: ${len.toFixed(0)} m`);
    if (Math.hypot(way.at(-1)[0] - g.x, way.at(-1)[1] - g.z) > 0.01) l.push(`${m.id}: ends elsewhere`);
  }
  none(l, `to each from the start (the longest ${longest.toFixed(0)} m, ${most.toFixed(0)} ms at most)`);
  const far = P.goal(kinds('stop').find((m) => m.stop === 'packards')), d = dashes(findWay(w.net, places, s.x, s.z, far.x, far.z), places.groundY, 0); let off = 0;
  for (let i = 0; i < d.pos.length; i += 3) if (!Number.isFinite(d.pos[i + 1]) || Math.abs(d.pos[i + 1]) > 4) off++; check(!off && d.index.length / 3 < 6000, 'drawn on the ground', `${d.index.length / 3} triangles to the far end`);
}
{
  const s = w.collision.spawn, says = (m) => cardLines(P.card(m), wayTo(w.net, places, s, m, P.goal(m))), lib = marks.find((m) => m.name === 'The library'), l = [];
  for (const m of marks) if (!/^\d+ minutes? on foot$/.test(says(m)[0]) || says(m).length !== P.card(m).lines.length + 1) l.push(m.id);
  none(l, 'every card says how long the walk is'); check(/^\d+ minutes on foot$/.test(says(lib)[0]), 'the library', says(lib)[0]);
  const apart = P.houses.filter((b) => !P.goal(b)); check(![...apart, { ...lib, goal: null }].some((b) => cardLines(P.card(b), wayTo(w.net, places, s, b, null)).some((t) => /on foot/.test(t))), 'no such line where there is no way', `${apart.length} buildings`);
  check(places.hops?.size > 50, 'the squares can be walked over', `${places.hops?.size} ends of walks`);
}
console.log(`\n${bad ? `${bad} FAILED` : 'all well'}, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
process.exit(bad ? 1 : 0);
