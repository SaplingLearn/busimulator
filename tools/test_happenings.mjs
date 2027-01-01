#!/usr/bin/env node
// What goes on around the campus (src/happenings/): for every event and every day of the week it is open, in the world as the
// game builds it:  node tools/test_happenings.mjs [id ...]   (about 40 s, most of it the world)
//   1. every thing and person stands on free ground, not on a road, a mapped walk or the tracks, and the ground is level there
//   2. nobody and nothing stands in each other; who moves never walks into what stands, or through somebody
//   3. talk spots can be reached and have words; signs only letters that can be painted; pictures exist
//   4. it opens and closes by the clock, is all there while the clock is held, comes and goes in sight, and leaves nothing behind
//   5. the same time gives the same picture; next to no memory is taken from picture to picture (needs node --expose-gc); the size is within the budget
//   6. walkers go round it: none stays inside a thing while the plaza is busy
import * as THREE from 'three';
import { playStart } from './bake_world.mjs';
import { EVENTS, eventsOf } from '../src/happenings/all.js';
import { CLUBS } from '../src/happenings/clubs.js';
import { openOn, planOf } from '../src/happenings/index.js';
import { Parts, postsOf, solidsOf } from '../src/happenings/kit.js';
import { layPictures } from '../src/happenings/sheet.js';
import { createPocket } from '../src/happenings/pocket.js';
import { MARSH_SEAL } from '../src/people-places.js';
import { KIND } from '../src/obstacles.js';
import { POSE } from '../src/poses.js';
import { ST } from '../src/people-sim.js';

const only = process.argv.slice(2), events = EVENTS.filter((e) => !only.length || only.includes(e.id));
let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const some = (l) => `${l.length}: ${l.slice(0, 5).join('; ')}`;
const ctx = await playStart(() => {}), { people, happenings } = ctx.systems, places = people.places, free = ctx.collision.forPlayer ?? ctx.collision, net = ctx.roadnet;
const BODY = 0.25, MEMORY = 2200; // m; bytes a picture for each event that is set up (up to four are, near the chapel; 150 more for each person step() moves: his six numbers; the club tables: about 1,300; with one small list for each person 3,000 and more)
const toSeg = (x, z, ax, az, bx, bz) => { const ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); return Math.hypot(ax + ex * t - x, az + ez * t - z); };
const edges = net.walk.edges.filter((e, i) => !places.banned?.[i]).map((e) => { const a = net.walk.nodes[e.a], b = net.walk.nodes[e.b]; return [a.x, a.z, b.x, b.z]; });
const offWalk = (x, z) => { let d = 99; for (const e of edges) { if (Math.min(e[0], e[2]) > x + 3 || Math.max(e[0], e[2]) < x - 3 || Math.min(e[1], e[3]) > z + 3 || Math.max(e[1], e[3]) < z - 3) continue; d = Math.min(d, toSeg(x, z, ...e)); } return d; };
const name = (x, z) => `${x.toFixed(2)}, ${z.toFixed(2)}`, lay = layPictures(EVENTS);
const inThing = (t, x, z, r) => solidsOf(t).some((q) => { if (q.length === 3) return Math.hypot(q[0] - x, q[1] - z) < q[2] + r; const dx = x - q[0], dz = z - q[1], c = Math.cos(q[2]), s = Math.sin(q[2]), rt = Math.abs(dx * c - dz * s) - q[4], f = Math.abs(-dx * s - dz * c) - q[3]; return Math.hypot(Math.max(0, rt), Math.max(0, f)) < r && Math.max(rt, f) < r; });

check(new Set(EVENTS.map((e) => e.id)).size === EVENTS.length, `${EVENTS.length} events, each with a name of its own`);
check(lay.h <= 2048, 'their pictures fit on one sheet', `${lay.w} x ${lay.h}`);
for (const ev of events) {
  console.log(`\n${ev.id}: ${ev.title}`);
  const days = [0, 1, 2, 3, 4, 5, 6].filter((d) => openOn(ev, d)), wrong = { ground: [], walk: [], level: [], bodies: [], talk: [], words: [] }; let most = 0, folk = 0;
  check(days.length > 0, 'open on some day', `days ${days.join(' ')}`);
  for (const day of days) {
    const P = planOf(ev, day), solid = P.things.filter((t) => t.solid && !t.moves);
    let tris = 0; for (const t of P.things) { const p = new Parts(lay, ev.id); t.make(p); tris += p.triangles; }
    most = Math.max(most, tris); folk = Math.max(folk, P.people.length);
    for (const t of solid) for (const [x, z, r] of postsOf(t)) {
      if (!free.isFree(x, z, r, 0.05, 1.6)) wrong.ground.push(`thing ${name(x, z)}`);
      if (places.roadClear(x, z) < r + 0.3) wrong.ground.push(`road ${name(x, z)}`);
      if (offWalk(x, z) < r + 0.6) wrong.walk.push(`thing ${name(x, z)}`);
      if (Math.hypot(x - MARSH_SEAL.x, z - MARSH_SEAL.z) < MARSH_SEAL.r + r + 0.5) wrong.ground.push(`seal ${name(x, z)}`);
      const y = places.groundY(t.x, t.z), far = Math.hypot(x - t.x, z - t.z); if (!t.hangs && Math.abs(places.groundY(x, z) - y) > Math.max(0.06, far * 0.02)) wrong.level.push(`thing ${name(x, z)}`);
    }
    P.people.forEach((q, i) => {
      if (POSE[q.pose] === undefined) wrong.words.push(`pose ${q.pose}`);
      if (!q.y && !free.isFree(q.x, q.z, BODY - 0.03, 0.05, 1.7)) wrong.ground.push(`person ${name(q.x, q.z)}`);
      if (places.roadClear(q.x, q.z) < 0.2 || places.kerbClear(q.x, q.z) < 0.1) wrong.ground.push(`person on the road ${name(q.x, q.z)}`);
      if (!q.moves && offWalk(q.x, q.z) < 0.6) wrong.walk.push(`person ${name(q.x, q.z)}`);
      if ((q.y == null || q.y < 0.1) && !/^sit/.test(q.pose)) for (const t of solid) if (inThing(t, q.x, q.z, 0.17)) wrong.bodies.push(`${q.role ?? 'person'} in a thing ${name(q.x, q.z)}`);
      P.people.forEach((o, j) => { if (j > i && Math.hypot(o.x - q.x, o.z - q.z) < 0.5) wrong.bodies.push(`two people ${name(q.x, q.z)}`); });
    });
    solid.forEach((a, i) => solid.forEach((b, j) => { if (j > i) for (const [x, z, r] of postsOf(b)) if (inThing(a, x, z, r - 0.05) && !(a.solid.w > 1.5 && b.solid.w < 0.6)) wrong.bodies.push(`two things ${name(x, z)}`); })); // (a carton stands under the table)
    for (const t of P.talk) {
      if (!t.on && !P.people.some((q) => q.moves || Math.hypot(q.x - t.x, q.z - t.z) < 4)) wrong.talk.push(`nobody near ${name(t.x, t.z)}`);
      if (!t.lines?.length || !t.hint || t.lines.some((l) => l.length > 110)) wrong.words.push(t.hint);
      if (!solid.every((q) => !inThing(q, t.x, t.z, 0.3)) || !free.isFree(t.x, t.z, 0.35, 0.05, 1.7)) wrong.talk.push(name(t.x, t.z));
    }
  }
  check(!wrong.ground.length, 'everything stands on free ground', some(wrong.ground));
  check(!wrong.walk.length, 'and off the walks', some(wrong.walk));
  check(!wrong.level.length, 'on level ground', some(wrong.level));
  check(!wrong.bodies.length, 'nobody and nothing in each other', some(wrong.bodies));
  check(!wrong.talk.length, 'every talk spot can be reached', some(wrong.talk));
  check(!wrong.words.length, 'poses, hints and lines are in order', some(wrong.words));
  check(most <= 8000 && folk <= 48, 'its size', `${most} triangles, ${folk} people at most`);
  for (const [key, p] of Object.entries(ev.pictures ?? {})) { // painted once with a pen that only knows the letters
    const g = new Proxy({}, { get: (_, k) => (k === 'measureText' ? () => ({ width: 1 }) : () => {}), set: () => true });
    try { p.paint(g, p.w, p.h); } catch (err) { check(false, `picture ${key}`, err.message); }
  }

  // ---- as the game runs it
  const day = days[days.length >> 1], hour = [...Array(96)].map((_, i) => i / 4).filter((h) => ev.open(h, day)), mid = hour[hour.length >> 1], shut = [...Array(96)].map((_, i) => i / 4).find((h) => !ev.open(h, day) && !ev.open(h - 0.25, day));
  const clock = ctx.clock, cam = ctx.camera; ctx.frustum ??= new THREE.Frustum();
  ctx.focus.set(ev.at.x, 0, ev.at.z); cam.position.set(ev.at.x, 1.7, ev.at.z + 1); cam.updateMatrixWorld();
  const frame = (dt = 1 / 30) => { clock.seconds += dt; ctx.obstacles.swap(); happenings.update(dt, ctx); };
  const mine = () => happenings.active.find((e) => e.ev === ev);
  const there = () => { for (let i = 0; i < 90 && !mine(); i++) frame(0); }; // (its shapes are made a few a picture)
  clock.day = day; clock.hours = shut ?? 0; clock.seconds = 1000; ctx.focus.x += 5000; frame(); ctx.focus.x -= 5000; frame();
  check(shut === undefined || !mine(), 'shut, nothing is there');
  clock.hours = mid; there(); frame();
  const P = planOf(ev, day);
  check(mine()?.folk.length === P.people.length && mine().things.length === P.things.length, `open at ${mid}, all is there`, `${mine()?.things.length} things, ${mine()?.folk.length} people`);
  if (ev.step) {
    const solid = P.things.filter((t) => t.solid && !t.moves), hit = [], close = [], far = []; let nearest = 9;
    const was = P.people.map(() => [NaN, NaN]);
    for (let i = 0; i < 30 * 420; i++) {
      frame(); if (i % 3) continue;
      const F = mine().folk;
      F.forEach((f, a) => {
        if (!f.p.moves) return;
        if (f.y === null) for (const t of solid) if (inThing(t, f.x, f.z, 0.2)) hit.push(`${f.p.role} ${name(f.x, f.z)} at ${clock.seconds.toFixed(1)}`);
        if (!free.isFree(f.x, f.z, 0.2, places.groundY(f.x, f.z) + 0.05, 1.7) && f.y === null) hit.push(`${f.p.role} in the world ${name(f.x, f.z)}`);
        F.forEach((g, b) => { if (b === a || (g.p.moves && b < a)) return; const d = Math.hypot(f.x - g.x, f.z - g.z); nearest = Math.min(nearest, d); if (d < 0.36) close.push(`${f.p.role} and ${g.p.role} ${name(f.x, f.z)} at ${clock.seconds.toFixed(1)}`); });
        const [x, z] = was[a]; if (Math.hypot(f.x - x, f.z - z) > 0.9) far.push(`${f.p.role} ${name(f.x, f.z)} at ${clock.seconds.toFixed(1)}`); was[a][0] = f.x; was[a][1] = f.z; // (in a tenth of a second)
      });
    }
    check(!hit.length, 'who moves goes round what stands', some(hit)); check(!close.length, 'and round everybody', `nearest ${nearest.toFixed(2)} m; ${some(close)}`); check(!far.length, 'without a leap', some(far));
  }
  { // the same time, the same picture
    const snap = () => JSON.stringify([mine().folk.map((f) => [f.x.toFixed(4), f.z.toFixed(4), f.pose, f.h.toFixed(4)]), mine().things.map((o) => [o.x.toFixed(4), o.y.toFixed(4), o.z.toFixed(4), o.h.toFixed(4)])]);
    clock.seconds = 5000; frame(0); frame(0); const a = snap(); clock.seconds = 9000; frame(); ctx.focus.x += 5000; frame(); ctx.focus.x -= 5000; clock.seconds = 5000; there(); frame(0); frame(0);
    check(a === snap(), 'the same time gives the same picture');
  }
  if (days.length > 1) { // another day while it is set up: that day's things, not the old ones
    const next = days[(days.indexOf(day) + 1) % days.length] + (days.indexOf(day) + 1 < days.length ? 0 : 7), h = hour.find((q) => q >= 6 && ev.open(q, next));
    if (h !== undefined) { clock.hours = h; clock.day = next; frame(); there(); frame(); const N = planOf(ev, next); check(mine()?.day === next && mine().things.length === N.things.length && mine().folk.length === N.people.length, 'on another day it is that day\'s'); clock.day = day; clock.hours = mid; frame(); frame(); }
  }
  { // memory
    for (let i = 0; i < 3000; i++) frame();
    let each = Infinity; for (let k = 0; k < 3; k++) { globalThis.gc?.(); const m0 = process.memoryUsage().heapUsed; for (let i = 0; i < 3000; i++) frame(); each = Math.min(each, (process.memoryUsage().heapUsed - m0) / 3000); }
    let movers = 0; for (const e of happenings.active) for (const f of e.folk) if (f.p.moves) movers++; each = (each - movers * 150) / Math.max(1, happenings.active.length); if (globalThis.gc) check(each < MEMORY, 'next to no memory from picture to picture', `${each.toFixed(0)} bytes for each of ${happenings.active.length} events set up, numbers that V8 puts on the heap`); else console.log('       (node --expose-gc measures the memory)');
  }
  if (shut !== undefined) { // goes in sight: as slowly as it is seen
    clock.hours = mid; ctx.culling.sphereVisible = () => true; const last = hour.filter((h) => h >= mid && ev.open(h, day)); let h = mid; for (const q of last) { if (q - h > 0.3) break; h = q; }
    clock.hours = h; frame(); while (ev.open(clock.hours, day)) { clock.hours += 0.01; frame(); } const going = !!mine(), left = mine()?.folk ?? []; let s = 0; for (; s < 120 && mine(); s += 1 / 30) frame();
    check((going || ev.remark) && !mine(), 'at the end it packs up in sight', `${s.toFixed(0)} s`); check(left.every((f) => !f.shown), 'and none of them counts as there any more');
    const close = ({ x, z }) => Math.hypot(x - ev.at.x, z - ev.at.z) < ev.at.r + 1; // only the place itself is in view
    if (hour.includes(mid) && (planOf(ev, day).people.every((q) => !(q.way ?? ev.way)?.length) === false)) {
      ctx.culling.sphereVisible = (x, y, z) => close({ x, z }); const first = hour.find((q) => q >= 0.25 && !ev.open(q - 0.25, day));
      if (first !== undefined) {
        clock.hours = first - 0.02; frame(); frame(); clock.hours = first; frame(); there(); const early = [], seen = new Map(); let up = 0; const lifted = mine()?.folk.filter((f) => f.is === 1 && f.p.y > 0.1).length;
        for (let i = 0; i < 30 * 90; i++) { frame(); const e = mine(); if (!e) break; const there = e.folk.some((f) => f.is === 1); if (!there && e.things.some((o) => o.up > 0)) up++; e.folk.forEach((f, k) => { const w = seen.get(k); if (w && f.way.long > 3 && Math.hypot(f.x - w[0], f.z - w[1]) > 0.6 && close(f) && i < 1200) early.push(`${f.p.role} ${name(f.x, f.z)} after ${(i / 30).toFixed(1)} s`); seen.set(k, [f.x, f.z]); }); }
        const e = mine(); check(e && !early.length && e.folk.every((f) => f.is === 1) && e.things.every((o) => o.up === 1), 'at the beginning its people walk in, and all is there within 90 s', some(early)); check(!up, 'nothing is put up before somebody is there'); check(!lifted, 'nobody lies or stands in the air before that');
        clock.hours = shut; ctx.focus.x += 5000; frame(); ctx.focus.x -= 5000; frame();
      }
    }
    const back = happenings.batch.instanceCount; check(back === 0 || happenings.active.length > 0, 'and leaves nothing behind', `${back} things`);
  }
}

/** Where the people of an event come through a wall or a table on their way in. */
function walls(ev, d) {
  const D = planOf(ev, d), hard = D.things.filter((t) => t.solid?.w > 1.5), wall = [];
  for (const q of D.people) { const pts = [[q.x, q.z], ...(q.way ?? ev.way)]; for (let k = 1; k < pts.length; k++) { const [ax, az] = pts[k - 1], [bx, bz] = pts[k], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.2); for (let j = 0; j <= n; j++) { const x = ax + ((bx - ax) * j) / n, z = az + ((bz - az) * j) / n; if (!free.isFree(x, z, 0.2, 0.05, 1.7) || (k > 1 && hard.some((t) => inThing(t, x, z, 0.1)))) { wall.push(`day ${d}, ${q.role} ${name(x, z)}`); break; } } } }
  return wall;
}

// ---- walkers and the club tables ---------------------------------------------------------------------------------------------
if (!only.length || only.includes('club-tables')) {
  console.log('\nwalkers round the club tables');
  const ev = EVENTS.find((e) => e.id === 'club-tables'), sim = people.sim, clock = ctx.clock, day = 3, P = planOf(ev, day), solid = P.things.filter((t) => t.solid);
  Object.assign(clock, { day, hours: 13, seconds: 3000 }); ctx.focus.set(ev.at.x, 0, ev.at.z); sim.visible = () => false;
  const wall = [1, 2, 3, 4, 5].flatMap((d) => walls(ev, d));
  check(!wall.length, 'their people come by free ways, not through walls or tables', some(wall));
  const inside = new Map(), stuck = []; let near = 0;
  for (let i = 0; i < 30 * 150; i++) {
    clock.seconds += 1 / 30; ctx.obstacles.swap(); happenings.update(1 / 30, ctx); sim.step(1 / 30, clock.seconds, 13, ctx.focus.x, ctx.focus.z, ctx.obstacles); sim.writeObstacles(ctx.obstacles, KIND.person, KIND.bike);
    if (i < 300) continue;
    for (let k = 0; k < sim.N; k++) {
      if (!sim.state[k] || Math.hypot(sim.x[k] - ev.at.x, sim.z[k] - ev.at.z) > 24) { inside.delete(k); continue; } near++;
      const t = solid.some((q) => inThing(q, sim.x[k], sim.z[k], 0.08)); const n = t ? (inside.get(k) ?? 0) + 1 : 0; inside.set(k, n);
      if (n === 45) stuck.push(`${Object.keys(ST).find((q) => ST[q] === sim.state[k])} ${name(sim.x[k], sim.z[k])} at ${(i / 30).toFixed(0)} s`);
    }
  }
  check(near > 1000, 'the plaza is busy', `${(near / 4200).toFixed(1)} walkers near`); check(!stuck.length, 'nobody stays in a table or a canopy post', some(stuck));
}
if (!only.length || only.includes('clubfair')) {
  console.log('\nthe club fair');
  const by = (id) => EVENTS.find((e) => e.id === id), fair = by('clubfair'), P = planOf(fair, 2), at = [...Array(96)].map((_, i) => i / 4), gifts = new Set(P.talk.filter((t) => t.gift).map((t) => `${t.gift.kind}/${t.gift.id}`)), wall = walls(fair, 2);
  check(!wall.length, 'its people come through the gate, not through walls or tables', some(wall));
  check(Object.keys(CLUBS).every((id) => gifts.has(`${CLUBS[id].gift.kind}/${CLUBS[id].gift.id}`)) && P.talk.filter((t) => t.gift).length === 12, 'every club is there, on twelve tables, and gives what it gives on the plaza', `${gifts.size} gifts`);
  check([0, 1, 2, 3, 4, 5, 6].every((d) => at.every((h) => !(fair.open(h, d) && by('club-tables').open(h, d)))) && openOn(fair, 2) && !openOn(by('club-tables'), 2) && openOn(by('club-tables'), 1), 'that day the plaza is empty: no club is in two places');
  check(eventsOf('winter').find((e) => e.id === 'clubfair').usual && !fair.seasons.includes('winter'), 'and never in the snow');
}
if (!only.length || only.includes('longnight')) { // the only one that is on over midnight and not every day
  console.log('\nthe night the library stays open');
  const ev = EVENTS.find((e) => e.id === 'longnight'), clock = ctx.clock, wall = walls(ev, 3), mine = () => happenings.active.find((e) => e.ev === ev), frame = (dt = 1 / 30) => { clock.seconds += dt; ctx.obstacles.swap(); happenings.update(dt, ctx); };
  check(!wall.length, 'its people come by a free way', some(wall));
  check(ev.open(20, 3) && ev.open(23.9, 3) && ev.open(0, 4) && ev.open(4.9, 4) && !ev.open(5, 4) && !ev.open(19.9, 3) && !ev.open(20, 4) && !ev.open(1, 3), 'from Wednesday at eight till Thursday at five');
  ctx.focus.set(ev.at.x + 5000, 0, ev.at.z); Object.assign(clock, { day: 3, hours: 19.98 }); frame(); ctx.focus.x -= 5000; frame(); ctx.culling.sphereVisible = (x, y, z) => Math.hypot(x - ev.at.x, z - ev.at.z) < ev.at.r + 1; clock.hours = 20;
  let early = 0; for (let i = 0; i < 30 * 90; i++) { frame(); const e = mine(); if (e && !e.folk.some((f) => f.is === 1) && e.things.some((o) => o.up > 0)) early++; }
  const e = mine(); check(e && !early && e.folk.every((f) => f.is === 1) && e.things.every((o) => o.up === 1), 'its people walk in, and all is there within 90 s');
  clock.hours = 23.999; frame(); const who = mine()?.folk.map((f) => f.slot).join(); Object.assign(clock, { day: 4, hours: 0.001 }); for (let i = 0; i < 60; i++) frame();
  check(e && mine() === e && !e.closing && e.folk.map((f) => f.slot).join() === who && e.folk.every((f) => f.is === 1), 'and nobody goes or comes at midnight');
  clock.hours = 4.99; for (let i = 0; i < 90; i++) frame(); clock.hours = 5; let s = 0; for (; s < 120 && mine(); s += 1 / 30) frame(); check(!mine() && s > 5, 'in the morning it packs up in sight', `${s.toFixed(0)} s`);
}
{ // what the player is given
  const m = new Map(), s = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) }, p = createPocket(s);
  console.log('');
  check(p.take({ kind: 'flyer', id: 'a' }) && !p.take({ kind: 'flyer', id: 'a' }) && p.take({ kind: 'flyer', id: 'b' }) && p.take({ kind: 'cookie', id: 'a' }) && createPocket(s).line() === 'You have 2 flyers and 1 cookie.', 'what one is given is counted once and kept', createPocket(s).line());
  check(createPocket({ getItem: () => '{broken', setItem() {} }).line() === '', 'a broken note is forgotten');
}
console.log(bad ? `\nhappenings: ${bad} FAILED` : '\nhappenings: all good'); process.exit(bad ? 1 : 0);
