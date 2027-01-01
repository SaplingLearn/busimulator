#!/usr/bin/env node
// Walking together in the world itself (src/together/others.js, index.js): the game's own player walks, runs, sits and rides, and somebody else sees him over a made-up line.
//   node --expose-gc tools/test_together_world.mjs [-v]      (a minute)
//   places   the friends' places in the crowd are nobody else's, and there are none where there is no server
//   walk     where he is drawn is where he was; on the ground; walking when he goes, standing when he stands; never knocked over
//   sit      down on a bench and up again without a jump; the place is the seat's
//   bike     on and off; the bike he leaves stands there until nobody looks
//   hour     three clocks within 0.02 h after ten minutes, and after somebody turned it; two at once; no loop of messages
//   away     in a car, a building, a trolley nothing of him is drawn; inside a car of this world neither; hidden, left, and when the line breaks: as in a game alone
import { registerHooks } from 'node:module';
import { createHall, rng } from './together_walks.mjs';
registerHooks({ load: (url, ctx, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx)) });
const { loadWorld } = await import('./robot/world.mjs'), { createTogether } = await import('../src/together/index.js'), { createRooms } = await import('../src/together/room.js'), { POSE, seated } = await import('../src/poses.js'), { KIND } = await import('../src/obstacles.js'), { createGestures } = await import('../src/gestures.js'), { createClock } = await import('../src/clock.js'), { placesFor } = await import('../src/together/where.js');

let bad = 0; const verbose = process.argv.includes('-v'), check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
const w = await loadWorld({ bodies: true, address: 'together=tabs' }), { ctx, player, people, traffic } = w, P = player.position, C = people.crowd, O = people.others, bikes = people.cyclists.bikes, wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

console.log('the places');
{
  const B = people.sim.N + people.sim.NB; check(O.first === B && O.most === 7 && people.guests.first === B + 7 && people.riders.first === people.guests.first + people.guests.most && O.bike === people.sim.NB, 'the friends stand between the cyclists and the guests', `${O.first} to ${O.first + 6}`);
  let seen = 0; for (let i = B; i < people.riders.first + people.riders.most; i++) if (C.visible[i]) seen++; check(!seen, 'and nobody of them is drawn before he comes'); check(placesFor(new URLSearchParams()) === 0 && placesFor(new URLSearchParams('together=wss://example.org')) === 0, 'without a server there are no places for them');
}

// ---- two in one world: a walks with the keys, b stands somewhere and looks ----
let now = 0; const hall = createHall(createRooms, { delay: () => 0.04 + 0.05 * line() }), line = rng(5), keys = [], systems = { people };
const G = createGestures(ctx, { systems, win: { addEventListener: (k, f) => keys.push(f) }, doc: { getElementById: () => null } }), digit = (n) => { for (const f of keys) f({ code: `Digit${n}`, repeat: false, target: {} }); };
const other = (at) => ({ position: { x: at[0], y: at[1], z: at[2] }, yaw: 0, speed: 0, velocity: { x: 0, y: 0 }, rideState: 0, characterName: 'puffer', character: { poseName: 'auto' } }), home = w.collision.spawn;
const clockOf = (hours) => { const c = createClock(new URLSearchParams(), () => 40); c.hours = hours; c.day = 3; return c; }; ctx.clock = clockOf(13);
const make = (key, o = {}) => createTogether(o.ctx ?? ctx, { code: 'bcdfg23456', open: hall.open(key), player: o.player ?? player, systems, gestures: o.gestures ?? (() => G), wardrobe: null, clockNow: () => now * 1000, doc: null, ...o });
const watcher = other([home.x + 6, 0, home.z + 6]), A = make('a', { drawn: false }), ctxB = { ...ctx, clock: clockOf(20), player: { ...watcher, groundAt: player.groundAt } }, B = make('b', { ctx: ctxB, player: watcher, gestures: () => null });
const past = [], slot = O.first + 6, bike = O.bike + 6; let worst = null, LIVE = false; // (the first friend gets the last place)
for (let i = 0; i < 7; i++) void i;
const friend = () => B.friends[0], of = () => B.others.list[friend().i];
function frame(dt = 1 / 60) {
  now += dt; ctx.clock.update(dt); ctxB.clock.update(dt); G.update(dt); player.update(dt); ctx.obstacles.swap(); ctx.obstacles.addCircle(P.x, P.z, 0.35, 0, 0, KIND.player, P.y); ctx.focus.copy(P); if (LIVE) traffic.update(dt, ctx);
  if (Math.hypot(watcher.position.x - P.x, watcher.position.z - P.z) > 60) { watcher.position.x = P.x + 8; watcher.position.z = P.z; } // (farther than 150 m apart they hear of each other every 2 s only)
  hall.run(now); A.update(dt, now * 1000); B.update(dt, now * 1000); people.update(dt, ctx); past.push([now, P.x, P.y, P.z, player.yaw, player.speed]); if (past.length > 600) past.shift(); each?.(dt);
}
let each = null; const run = (s, until = null) => { for (let t = 0; t < s; t += 1 / 60) { frame(); if (until?.()) return t; } return -1; }, then = (t) => past.findLast((q) => q[0] <= t) ?? past[0];
await new Promise((ok) => setTimeout(ok, 5)); player.teleport(home.x, home.z, home.yaw); run(2); await new Promise((ok) => setTimeout(ok, 5)); run(2);

console.log('he walks');
{
  const f = friend(); check(B.state === 'here' && B.friends.length === 1 && A.friends.length === 1 && f.here && f.drawn && C.visible[of().slot], 'they have met', `${B.me.name} sees ${f.name}, ${A.me.name}`); check(f.name === A.me.name && A.friends[0].name === B.me.name, 'each is called the same everywhere');
  const off = [], high = [], turned = [], jumps = [], feet = []; let late = 0, lx = NaN, lz = NaN, n = 0; const S = of().slot;
  each = (dt) => { let best = 1e9, q = null; for (const p of past) { if (now - p[0] > 1.2 || now - p[0] < 0.2) continue; const d = Math.hypot(p[1] - C.x[S], p[3] - C.z[S]); if (d < best) { best = d; q = p; } } if (!q) return; off.push(best); high.push(Math.abs(q[2] - C.y[S])); turned.push(Math.abs(wrap(q[4] - C.h[S]))); late += now - q[0]; n++; if (lx === lx) jumps.push(Math.hypot(C.x[S] - lx, C.z[S] - lz) / dt); lx = C.x[S]; lz = C.z[S]; const v = Math.abs(C.speed[S]); if (v > 0.5 && C.poseNow(S) !== POSE.walk) feet.push(v); };
  const r = rng(3), way = ['KeyW', 'KeyA', 'KeyS', 'KeyD']; for (let k = 0; k < 40; k++) { const c = way[Math.floor(r() * 4)]; if (k % 3 === 0) w.press('ShiftLeft'); w.press(c); w.mouse((r() - 0.5) * 600); run(0.4 + r() * 1.6); w.releaseAll(); if (r() < 0.4) run(r()); } each = null;
  const q = (l, u) => { l.sort((a, b) => a - b); return l[Math.floor((l.length - 1) * u)]; };
  check(q(off, 0.99) < 0.08 && q(off, 1) < 0.35, 'a minute of walking, running and turning with the keys: he is drawn on the way he went', `99 %: ${(q(off, 0.99) * 100).toFixed(1)} cm, at most ${(q(off, 1) * 100).toFixed(0)} cm`); check(q(high, 0.99) < 0.06, 'with his feet on the same ground', `${(q(high, 0.99) * 100).toFixed(1)} cm`); check(q(turned, 0.95) < 0.35, 'and his face to the same side', `95 %: ${(q(turned, 0.95) * 57).toFixed(0)}°`);
  check(q(jumps, 1) < 9, 'never faster than anybody runs', `${q(jumps, 1).toFixed(1)} m/s`); check(!feet.length, 'and never gliding'); if (verbose) console.log(`       ${(late / n).toFixed(2)} s behind`);
  run(1.5); check(Math.hypot(C.x[S] - P.x, C.z[S] - P.z) < 0.03 && C.speed[S] === 0, 'he stands where he stands, still');
  digit(1); run(0.8); check(C.poseNow(S) === POSE.wave, 'he waves'); w.press('KeyW'); run(0.8); w.releaseAll(); check(C.poseNow(S) !== POSE.wave, 'and stops when he walks on'); run(1);
  // somebody stands in his way, and he runs through him: nobody falls
  player.teleport(home.x, home.z, home.yaw); const q3 = other([home.x - Math.sin(home.yaw) * 6, P.y, home.z - Math.cos(home.yaw) * 6]), E = make('e', { ctx: { ...ctx, player: q3 }, player: q3, gestures: () => null, drawn: false }); await new Promise((ok) => setTimeout(ok, 5)); each = (dt) => { E.update(dt, now * 1000); ctx.falls.update(dt); }; run(1.5);
  const e = B.friends[1], T = B.others.list[e.i].slot, fell = ctx.falls.fell ?? 0, x0 = C.x[T], z0 = C.z[T]; w.press('KeyW'); w.press('ShiftLeft'); let least = 9; const was = each; each = (dt) => { was(dt); least = Math.min(least, Math.hypot(P.x - x0, P.z - z0)); }; run(2); w.releaseAll(); check(least < 0.35 && (ctx.falls.fell ?? 0) === fell && !player.fallen && C.x[T] === x0 && C.z[T] === z0, 'a friend is no body: one runs through him, and nobody falls', `${(least * 100).toFixed(0)} cm`); each = null; E.leave(); run(0.5);
}

console.log('he sits down');
{
  const spots = people.spots ?? people.places.spots, S = of().slot; void spots; let sat = 0, leap = 0, lx = NaN, lz = NaN, ly = NaN, place = 0, tries = 0; const { SPOT_FIELDS } = await import('../src/poses.js'), { SPOT } = await import('../src/people-places.js');
  for (let o = 0, k = 0; o < people.spots.length && tries < 8; o += SPOT_FIELDS, k++) {
    if (k % 9 || people.spots[o + 4] !== SPOT.bench) continue; const x = people.spots[o], z = people.spots[o + 1], h = people.spots[o + 3]; player.teleport(x - Math.sin(h) * 0.7, z - Math.cos(h) * 0.7, h); run(1.2); const at = G.sit.near(); if (!at) continue; tries++;
    each = (dt) => { if (lx === lx) leap = Math.max(leap, Math.hypot(C.x[S] - lx, C.z[S] - lz, C.y[S] - ly) / dt); lx = C.x[S]; ly = C.y[S]; lz = C.z[S]; };
    digit(6); run(6); const chair = G.chair; if (chair && seated(C.poseNow(S))) { sat++; place = Math.max(place, Math.hypot(C.x[S] - chair.sx, C.z[S] - chair.sz), Math.abs(C.y[S] - (P.y + chair.high - 0.45))); } w.press('KeyW'); run(0.5); w.releaseAll(); run(2.5); each = null; if (seated(C.poseNow(S)) || Math.hypot(C.x[S] - P.x, C.z[S] - P.z) > 0.05) leap = 99; lx = NaN;
  }
  check(tries >= 5 && sat === tries, 'on benches all over the map, as he does', `${sat} of ${tries}`); check(place < 0.03, 'on the very seat', `${(place * 100).toFixed(1)} cm`); check(leap < 8.5, 'down and up without a jump', `${leap.toFixed(1)} m/s at most`);
  // in this world somebody else sits on his seat
  const sim = people.sim, st = sim.state, at = sim.shown ?? sim; let n = -1; player.teleport(home.x, home.z, home.yaw); run(3); for (let i = 0; i < sim.used; i++) if (st[i] && seated(at.pose[i]) && C.visible[i] && (n < 0 || Math.hypot(at.x[i] - P.x, at.z[i] - P.z) < Math.hypot(at.x[n] - P.x, at.z[n] - P.z))) n = i;
  const x = at.x[n], y = at.y[n], z = at.z[n], h = at.hd[n], q = other([x - Math.sin(h) * 0.5, y, z - Math.cos(h) * 0.5]); q.yaw = h; let g = null; const E = make('s', { ctx: { ...ctx, player: q }, player: q, gestures: () => g, drawn: false }); await new Promise((ok) => setTimeout(ok, 5)); each = (dt) => E.update(dt, now * 1000); watcher.position.x = x + 3; watcher.position.z = z; run(1.5); const before = C.visible[n];
  q.character.poseName = 'cross'; g = { chair: { h, sx: x, sz: z, high: 0.45, out: 0 } }; run(1.5);
  const seat = people.others.seats[0], gone = !C.visible[n], shut = ctx.obstacles.blocked(x, z, 0.25, KIND.player, y) >= 0; E.leave(); each = null; run(0.3); check(n >= 0 && before === 1 && seat > 0 && gone && shut && C.visible[n] === 1 && people.others.seats[0] === 0, 'somebody of this world sits on the same seat: he is not drawn as long as the friend sits there', `${n}, ${before} ${seat} ${gone} ${shut} ${C.visible[n]}`);
}

console.log('he rides');
{
  const L = player.bikes.list; let on = false; const S = of().slot; for (let k = 0; k < L.length && !on; k += 5) { const b = L[k]; player.teleport(b.x - Math.cos(b.h) * 0.7, b.z + Math.sin(b.h) * 0.7, 0); run(0.3); if (!player.byBike) continue; player.toggleBike(); on = run(5, () => player.riding) >= 0; }
  check(on, 'on a bike'); w.press('KeyW'); const off = []; each = () => { let best = 1e9; for (const p of past) if (now - p[0] < 1.3) best = Math.min(best, Math.hypot(p[1] - C.x[S], p[3] - C.z[S])); off.push(best); }; run(6); w.mouse(300); run(4); each = null; off.sort((a, b) => a - b);
  check(C.poseNow(S) === POSE.ride && of().rides && C.speed[S] > 2, 'his friend sees him ride', `${C.speed[S].toFixed(1)} m/s`); check(off[Math.floor(off.length * 0.99)] < 0.1, 'on the way he rides', `${(off[Math.floor(off.length * 0.99)] * 100).toFixed(1)} cm`);
  // (from a standstill, whatever he rode into before: he used to have some of the speed of that ride left, and 44 m in 9 s were only possible with it)
  w.releaseAll(); run(15, () => player.speed < 0.05); player.place(-269.5, player.groundAt(-269.5, -196, 30), -196, -0.1); watcher.position.x = -262; watcher.position.z = -240; run(1.5); w.press('KeyW'); const up = []; let low = 99; each = () => { let best = 1e9, q = null; for (const p of past) { const d = Math.hypot(p[1] - C.x[S], p[3] - C.z[S]); if (now - p[0] < 1.3 && d < best) { best = d; q = p; } } if (q) up.push(Math.abs(q[2] - C.y[S])); low = Math.min(low, C.y[S]); }; run(10); each = null; w.releaseAll(); up.sort((p, q) => p - q);
  check(P.z < -240 && low > 4 && up[Math.floor(up.length * 0.99)] < 0.08, 'over the river he is up on the bridge', `${(P.z + 196).toFixed(0)} m, never lower than ${low.toFixed(1)} m, 99 %: ${(up[Math.floor(up.length * 0.99)] * 100).toFixed(1)} cm off in height`);
  run(4); player.toggleBike(); run(4); check(!of().rides && of().left && C.poseNow(S) !== POSE.ride, 'he gets off, and his bike stands there'); w.press('KeyW'); run(3); w.releaseAll(); run(1); check(C.poseNow(S) === POSE.walk && Math.hypot(C.x[S] - P.x, C.z[S] - P.z) < 0.05, 'and he walks on'); player.teleport(home.x, home.z, home.yaw); run(1.5); check(Math.hypot(C.x[S] - P.x, C.z[S] - P.z) < 0.05, 'who goes somewhere on the map is there at once');
}

console.log('the hour');
{
  const third = { ...ctx, clock: clockOf(3), player: other([0, 0, 0]) }, D = make('d', { ctx: third, player: third.player, gestures: () => null, drawn: false }), all = [ctx.clock, ctxB.clock, third.clock], off = () => { const h = all.map((c) => c.hours); return Math.max(...h.map((a) => Math.max(...h.map((b) => Math.abs(a - b - Math.round((a - b) / 24) * 24))))); };
  await new Promise((ok) => setTimeout(ok, 5)); each = (dt) => { third.clock.update(dt); D.update(dt, now * 1000); }; const slow = (s) => { for (let t = 0; t < s; t += 1 / 20) frame(1 / 20); };
  slow(3); check(off() < 0.02, 'who comes has the hour of the group', `${ctx.clock.hours.toFixed(2)} h`); const heard = () => hall.heard; slow(600); check(off() < 0.02, 'after ten minutes all three are together', `${off().toFixed(4)} h`);
  let n = heard(); slow(30); const usual = heard() - n; ctxB.clock.addHours(5); n = heard(); slow(30); check(off() < 0.02 && heard() - n <= usual + 2, 'one turns the clock: all follow, and one message is all it took', `${ctx.clock.hours.toFixed(2)} h, ${heard() - n - usual} more`);
  ctx.clock.addHours(3); ctxB.clock.addHours(-4); third.clock.rate = 24 / 60; n = heard(); slow(20); check(off() < 0.05 && new Set(all.map((c) => c.rate)).size === 1 && heard() - n < usual + 4, 'three turn it at once: all end at the same', `${off().toFixed(3)} h`);
  ctx.clock.rate = 0; slow(5); check(all.every((c) => c.rate === 0) && off() < 0.02, 'it stands still for all'); for (let k = 0; k < 12; k++) { ctx.clock.addHours(1); slow(0.1); } slow(5); check(off() < 0.02, 'a key held down', `${ctx.clock.hours.toFixed(2)} h`); ctx.clock.rate = 1 / 60; ctx.clock.addHours(24 - ctx.clock.hours - 0.02); slow(10); check(off() < 0.02 && new Set(all.map((c) => c.day)).size === 1, 'over midnight the day is the same too', `day ${all.map((c) => c.day).join()}`);
  D.leave(); each = null; run(1); check(B.friends.length === 1, 'who leaves is gone');
}

console.log('he is not there');
{
  const f = friend(), S = of().slot, was = { get: player.indoors }; void was; const hide = (o) => { A.leave(); return o; }; void hide; run(1); check(C.visible[S] === 1, 'first he is');
  B.hide(f.n); run(0.2); const hidden = !C.visible[S]; A.say(0); run(0.5); const quiet = f.phrase === ''; B.hide(f.n, false); run(0.2); check(hidden && quiet && C.visible[S] === 1, 'who is hidden is not drawn and says nothing'); run(1.5); A.say(1); run(0.5); check(f.phrase === 'This way.', 'a phrase'); run(4); check(f.phrase === '', 'goes after a while');
  const ob = ctx.obstacles, add = people.sim.writeObstacles; people.sim.writeObstacles = (o, a, b) => { add(o, a, b); o.addBox(P.x + 0.5, P.z, 0, 2.3, 0.9, 0, 0, KIND.car, P.y); }; void ob; run(0.3); const inCar = !C.visible[S]; people.sim.writeObstacles = add; run(0.8); check(inCar && C.visible[S] === 1, 'a car of this world goes through him: he is not drawn, and a moment later he is');
  const mode = (key, v) => { const d = Object.getOwnPropertyDescriptor(player, key); Object.defineProperty(player, key, { configurable: true, get: () => v }); run(1); const gone = !C.visible[S], m = f.mode; Object.defineProperty(player, key, d); run(1); return gone && m > 0 && C.visible[S] === 1; }; check(mode('indoors', true) && mode('car', {}) && mode('flying', true), 'in a building, a car or the air nothing of him is drawn, and then he is back');
  { const name = A.me.name; let out = 0, leap = 0, lx = C.x[S], lz = C.z[S]; each = (dt) => { if (!C.visible[S]) out++; leap = Math.max(leap, Math.hypot(C.x[S] - lx, C.z[S] - lz) / dt); lx = C.x[S]; lz = C.z[S]; }; w.press('KeyW'); run(1); hall.stop(); run(2.5); hall.start(); hall.again(); run(3); w.releaseAll(); run(1.5); each = null;
    check(out <= 2 && B.state === 'here' && B.friends[0].name === name && Math.hypot(C.x[S] - P.x, C.z[S] - P.z) < 0.05, 'the line breaks for two seconds while he walks: he stays in the picture and goes on', `${out} pictures without him`); if (verbose) console.log(`       fastest ${leap.toFixed(1)} m/s`); }
  hall.stop(); run(6.5); check(B.state === 'lost' && !B.friends.length && ![0, 1, 2, 3, 4, 5, 6].some((i) => C.visible[O.first + i]), 'for longer: nobody is left in the picture'); hall.start(); const name = A.me.name; hall.again(); run(2); check(B.state === 'here' && B.friends[0]?.drawn && B.friends[0].name === name, 'it is there again, and so is he, by the same name');
  B.leave(); A.leave(); run(0.5); let any = 0; for (let i = 0; i < 7; i++) if (C.visible[O.first + i]) any++; check(!any && hall.rooms.people === 0, 'both leave: as in a game alone');
}
void worst; void slot; void bike; void bikes;
if (bad) { console.log(`${bad} wrong`); process.exit(1); } console.log('all well'); process.exit(0);
