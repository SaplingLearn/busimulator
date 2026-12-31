#!/usr/bin/env node
// Waving and the like (src/gestures.js, src/wave-back.js, src/gesture-row.js): node --expose-gc tools/test_gestures.mjs [-v]
//   list    the six are poses of the character; what is said is short and names nobody
//   ground  one sits where it is nearly level: no slope over 8 degrees, no kerb, no step
//   row     opens on G and on the hand alone, goes by itself, is no use on a bike
//   keys    in the world of the robot player: each key puts the player into the pose, a step ends it before the feet move; nothing on a bike, in a car,
//           in the air, with something open over the game, while typing or with Ctrl
//   back    of all who are about four at most answer, all standing, near, in front, off the road; who walks never has a foot dragged; ten waves in a
//           row ask nobody twice within 20 s; afterwards all look where they looked
//   cost    nothing is allocated, and nobody asked, while there is no gesture
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) });
const { GESTURE, GESTURES, LINES, createGestures, seatAt } = await import('../src/gestures.js');
const { BACK } = await import('../src/wave-back.js'), { createGestureRow } = await import('../src/gesture-row.js');
const { CHARACTER_POSES } = await import('../src/character.js'), { POSE } = await import('../src/poses.js'), { KIND } = await import('../src/obstacles.js'), { loadWorld } = await import('./robot/world.mjs');
const verbose = process.argv.includes('-v'), began = performance.now(), wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, tell = (...a) => console.log('  ok  ', ...a);

// ---- list
assert.deepEqual(GESTURES.map((g) => g.id), ['wave', 'clap', 'cheer', 'point', 'phone', 'sit'], 'the order is that of the keys, and goes over the line'); assert.ok(GESTURES.every((g) => CHARACTER_POSES.includes(g.pose) && g.s > 1 && g.word));
{ const all = Object.values(LINES).flat(); assert.ok(all.length >= 8 && new Set(all).size === all.length); for (const l of all) assert.ok(l.length <= 60 && !/\b(press|key|click|tap)\b/i.test(l), l); assert.deepEqual(Object.keys(LINES), GESTURES.filter((g) => g.talks).map((g) => g.id)); }

// ---- ground
{
  const slope = (deg, dir) => (x, z) => Math.tan(deg * Math.PI / 180) * (x * Math.cos(dir) + z * Math.sin(dir));
  for (let h = 0; h < 6.3; h += 0.7) {
    for (const dir of [0, 1, 2.5]) { assert.ok(seatAt(slope(6, dir), 0, 0, 0, h), 'a lawn that falls by 6 degrees'); assert.equal(seatAt(slope(10, dir), 0, 0, 0, h), null, '10 are too steep'); }
    assert.deepEqual(seatAt(() => 3, 5, 3, 5, h), { pitch: 0, roll: 0 }); assert.equal(seatAt(() => undefined, 0, 0, 0, h), null, 'where there is no ground');
    const kerb = (x) => (x > 0.02 ? 0.15 : 0); assert.equal(seatAt(kerb, 0, 0, 0, h) && seatAt(kerb, 0.1, 0.15, 0, h), null, 'half on a kerb');
  }
  const up = seatAt((x, z) => -z * 0.1, 0, 0, 0, 0); assert.ok(Math.abs(up.pitch - Math.atan(0.1)) < 1e-9 && Math.abs(up.roll) < 1e-9, 'yaw 0 looks along -z: it rises ahead');
  const right = seatAt((x) => x * 0.1, 0, 0, 0, 0); assert.ok(Math.abs(right.roll - Math.atan(0.1)) < 1e-9 && Math.abs(right.pitch) < 1e-9);
  for (const hole of [[0, GESTURE.seat], [0, GESTURE.seat - GESTURE.legs], [0, GESTURE.seat + GESTURE.legs]]) for (const none of [NaN, undefined]) assert.equal(seatAt((x, z) => (Math.hypot(x - hole[0], z - hole[1]) < 0.05 ? none : 0), 0, 0, 0, 0), null, `no ground under the middle or the legs (${hole})`);
  tell('the ground: level or nearly, no kerb');
}

// ---- row, over a page that is only as much of one as it needs
class Node extends EventTarget {
  constructor(tag) { super(); this.tag = tag; this.children = []; this.attrs = {}; this.hidden = false; const set = new Set(); this.classList = { contains: (c) => set.has(c), toggle: (c, on) => (on ? set.add(c) : set.delete(c)) }; }
  setAttribute(k, v) { this.attrs[k] = v; } append(...l) { this.children.push(...l); } blur() {} click() { this.dispatchEvent(new Event('click')); }
}
const page = () => { const doc = { body: new Node('body'), createElement: (t) => new Node(t) }; return doc; };
{
  const doc = page(), side = new Node('div'); let touch = false; const row = createGestureRow({ list: GESTURES, side, fingers: () => touch, doc }), root = doc.body.children[0], hand = side.children[0], did = [], G = { can: true, walks: false, start: (id) => { did.push(id); return true; } };
  row.bind(G); const run = (s) => { for (let t = 0; t < s; t += 0.1) row.update(0.1, G); };
  run(60); assert.ok(root.hidden && hand.hidden && !row.open, 'never by itself');
  row.toggle(); assert.ok(!root.hidden); run(3.5); assert.ok(row.open); run(1); assert.ok(root.hidden, 'four seconds'); row.toggle(); row.toggle(); assert.ok(root.hidden, 'G again');
  row.toggle(); row.show(2); assert.deepEqual(root.children.map((b) => b.classList.contains('on')), [false, true, false, false, false, false]); G.walks = true; run(0.1); assert.ok(root.hidden, 'a step'); G.walks = false;
  touch = true; run(0.5); assert.ok(!hand.hidden, 'the hand is there for fingers'); hand.click(); assert.equal(hand.attrs['aria-expanded'], 'true'); root.children[5].click(); assert.deepEqual(did, ['sit']); assert.ok(root.hidden, 'chosen');
  hand.click(); G.can = false; run(0.5); assert.ok(hand.hidden && root.hidden, 'on a bike'); assert.deepEqual(root.children.map((b) => b.children[1].textContent), GESTURES.map((g) => g.word));
  tell('the row: four seconds, a step, a choice; the hand only for fingers and on foot');
}

// ---- the world
// chance is the same every time, or the crowd would be another one in every run; SEED=7: another one
{ let a = Number(process.env.SEED ?? 1) >>> 0; Math.random = () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const w = await loadWorld({ bodies: true }), { ctx, player, people, traffic } = w, P = player.position, clock = ctx.clock, crowd = people.crowd, char = () => player.character;
if (verbose) console.log(`the world took ${((performance.now() - began) / 1000).toFixed(0)} s`);
const keys = [], heard = [], said = [], say = { hidden: true }; let ready = true, open = false; ctx.sound = { play: (name) => { heard.push(name); return true; } };
const systems = { people, happenings: { active: [], say: (s) => said.push(s) } };
const G = createGestures(ctx, { systems, ready: () => ready, up: () => open, win: { addEventListener: (k, f) => keys.push(f) }, doc: { getElementById: () => say } });
const raised = new Map(); { const set = crowd.setPose; let inLate = false; const late = people.setLate; people.setLate = (fn) => late(fn && ((T, B) => { inLate = true; fn(T, B); inLate = false; })); crowd.setPose = (i, p, now) => { if (inLate) raised.set(i, p); return set.call(crowd, i, p, now); }; }
const key = (code, more = {}) => { for (const f of keys) f({ code, repeat: false, target: {}, ...more }); };
let each = null; function frame(dt = 1 / 30) { clock.seconds += dt; G.update(dt); player.update(dt); ctx.focus.copy(P); ctx.obstacles.swap(); ctx.obstacles.addCircle(P.x, P.z, 0.35, 0, 0, KIND.player, P.y); traffic.update(dt, ctx); raised.clear(); people.update(dt, ctx); each?.(); }
const run = (s) => { for (let t = 0; t < s - 1e-6; t += 1 / 30) frame(); };
const home = () => { player.teleport(w.collision.spawn.x, w.collision.spawn.z, w.collision.spawn.yaw); run(0.5); };
clock.hours = 13; home(); run(12);

// keys: the pose, and no foot slides when one walks off
for (let k = 0; k < GESTURES.length; k++) {
  const g = GESTURES[k]; home(); key(`Digit${k + 1}`); assert.equal(G.now, k + 1); assert.equal(char().poseName, g.pose, `${k + 1}: ${g.id}`);
  run(1.6); assert.equal(G.now, k + 1); if (g.id === 'sit') assert.equal(char().low, 1, 'on the ground');
  w.press('KeyW'); let x = P.x, z = P.z, slid = 0, up = 0; each = () => { const d = Math.hypot(P.x - x, P.z - z); x = P.x; z = P.z; if (char().poseName !== 'auto' || char().low > 0.75) slid += d; if (!d) up += 1 / 30; }; run(2); each = null; w.releaseAll(); run(0.5);
  assert.equal(G.now, 0); assert.equal(char().poseName, 'auto'); assert.equal(slid, 0, `${g.id}: the feet stay while the pose is there`); assert.ok(up < 0.7, `${g.id}: walks after ${up} s`); assert.ok(Math.hypot(P.x - w.collision.spawn.x, P.z - w.collision.spawn.z) > 1, 'and walks');
  home(); key(`Digit${k + 1}`); run(5); if (g.s === Infinity) { assert.equal(G.now, k + 1, `${g.id} lasts`); key(`Digit${k + 1}`); } assert.equal(G.now, 0, `${g.id} is over`); run(1); assert.equal(char().low, 0); assert.equal(char().poseName, 'auto');
}
{ // from the lawn straight to the wheel: he sits as the car does, not as the ground lay
  home(); key('Digit6'); run(3); const c = char(); assert.equal(c.low, 1); G.stop(); c.setPose('cross'); c.setPose('drive'); assert.equal(c.low, 0, 'nothing of the lawn is left'); c.setPose('auto'); run(1);
}
tell('1 to 6: six poses, and a step ends each before a foot moves');

{ // who is knocked over while sitting or waving falls, and gets up as himself (src/falls.js); lying there nothing begins
  for (const n of [1, 6]) {
    home(); key(`Digit${n}`); run(1.6); assert.equal(G.now, n); ctx.falls.trip({ px: 3, pz: 2 }); run(0.1); assert.ok(player.fallen); assert.equal(G.now, 0, `${n} is over`); assert.ok(!G.can); key('Digit1'); assert.equal(G.now, 0, 'not while he lies');
    let t = 0; while (player.fallen && t < 5) { frame(); t += 1 / 30; } run(1); assert.ok(t < 3); assert.equal(char().poseName, 'auto'); assert.equal(char().low, 0, 'on his feet'); key('Digit1'); assert.equal(G.now, 1, 'and waves again');
  }
  G.stop(); home(); run(1);
  tell('knocked over: the gesture is over, and he stands up from the ground');
}

// not now
const not = (what) => { for (let k = 1; k <= 6; k++) { key(`Digit${k}`); assert.equal(G.now, 0, what); } };
ready = false; not('with the map open'); assert.equal(G.start('wave'), false); ready = true;
key('Digit1', { ctrlKey: true }); key('Digit1', { metaKey: true }); key('Digit1', { altKey: true }); key('Digit1', { repeat: true }); key('Digit1', { target: { tagName: 'INPUT' } }); key('Digit7'); key('Digit0'); key('Numpad1'); assert.equal(G.now, 0, 'not while typing, nor with Ctrl');
key('Digit6'); run(0.2); open = true; run(0.1); assert.equal(G.now, 0, 'the progress wants the player on their feet'); open = false; run(1);
key('Digit1'); player.setPose('stand'); run(0.1); assert.equal(G.now, 0); assert.equal(char().poseName, 'stand', 'who takes over keeps it'); player.setPose('auto');
{ // on a bike
  const list = player.bikes.list, b = list.reduce((a, q) => (Math.hypot(q.x - P.x, q.z - P.z) < Math.hypot(a.x - P.x, a.z - P.z) ? q : a)), f = w.collision.forPlayer.findFree(b.x - Math.cos(b.h) * 0.8, b.z + Math.sin(b.h) * 0.8, 0.35); player.teleport(f.x, f.z, b.h); run(0.2);
  w.press('KeyE'); w.release('KeyE'); run(0.2); assert.ok(player.rideState !== 0, 'gets on the bike'); not('on a bike'); run(3); not('on a bike'); w.press('KeyE'); w.release('KeyE'); run(4); assert.equal(player.rideState, 0);
}
player.canFly = true; w.press('KeyF'); w.release('KeyF'); run(1); assert.ok(player.flying); not('in the air'); home(); assert.ok(!player.flying);
{ const real = ctx.ride; ctx.ride = { on: true }; not('in the trolley'); ctx.ride = real; }
{ const car = createGestures({ ...ctx, player: Object.create(player, { car: { value: {} } }) }, { systems, win: { addEventListener() {} } }); for (const g of GESTURES) assert.equal(car.start(g.id), false, 'in a car'); }
{ // with the back to a wall there is no room to sit
  const at = w.collision.spawn; let q = null; for (let a = 0; a < 6.3 && !q; a += 0.2) for (let r = 4; r < 40; r += 0.2) { const x = at.x + Math.cos(a) * r, z = at.z + Math.sin(a) * r; if (!w.collision.isFree(x, z, 0.36, 0, 1.7)) { const X = x - Math.cos(a) * 0.2, Z = z - Math.sin(a) * 0.2; if (w.collision.isFree(X, Z, 0.36, 0, 1.7) && seatAt(player.groundAt, X, player.groundAt(X, Z), Z, Math.atan2(Math.cos(a), Math.sin(a)))) q = [X, Z, Math.atan2(Math.cos(a), Math.sin(a))]; break; } }
  assert.ok(q, 'there is a wall'); player.teleport(...q); run(0.3); key('Digit6'); assert.equal(G.now, 0, 'the back in a wall'); player.teleport(q[0], q[1], q[2] + Math.PI); run(0.3); key('Digit6'); assert.equal(G.now, 6, 'but with the back to the open'); home();
}
tell('nothing on a bike, in a car, in the air, in the trolley, with something open, while typing');

// ---- who answers
const near = () => { const S = people.sim, B = S.shown ?? S; let n = 0; for (let i = 0; i < S.used; i++) if (S.state[i] && Math.hypot(B.x[i] - P.x, B.z[i] - P.z) < 40) n++; return n; };
/** To the largest group of people who stand, a few steps before one of them. */
function toGroup() {
  const S = people.sim, B = S.shown ?? S, stands = []; for (let i = 0; i < S.used; i++) if (S.state[i] && B.speed[i] < 0.05 && ['stand', 'wait', 'phone', 'talk', 'arms'].some((p) => POSE[p] === B.pose[i]) && people.places.roadClear(B.x[i], B.z[i]) > 1 && Math.hypot(B.x[i] - w.collision.spawn.x, B.z[i] - w.collision.spawn.z) < 160) stands.push(i);
  const size = (i) => stands.filter((j) => Math.hypot(B.x[i] - B.x[j], B.z[i] - B.z[j]) < 5).length, i = stands.reduce((a, q) => (size(q) > size(a) ? q : a), stands[0]);
  const f = w.collision.forPlayer.findFree(B.x[i] - Math.sin(B.hd[i]) * 4, B.z[i] - Math.cos(B.hd[i]) * 4, 0.35); player.teleport(f.x, f.z, Math.atan2(f.x - B.x[i], f.z - B.z[i])); run(0.6);
}
home(); run(25); toGroup(); let most = 0, sum = 0, waves = 0, bodies = 0; const last = new Map(); // place -> when it was last asked
for (let k = 0; k < 24; k++) {
  if (k >= 10) toGroup();
  const S = people.sim, B = S.shown ?? S; bodies = Math.max(bodies, near()); const id = GESTURES[k % 3].id, T = clock.seconds;
  const yaw = player.yaw, view = player.cameraYaw, busy = !!G.back?.busy, was = busy ? G.back.list.filter((a) => a.on) : []; key(`Digit${(k % 3) + 1}`); const all = G.back.list.filter((a) => a.on), L = busy ? [] : all; if (busy) assert.deepEqual(all, was, 'while some answer nobody else is asked'); waves++; most = Math.max(most, L.length); sum += L.length; assert.ok(L.length <= BACK.most);
  if (verbose) console.log(`       ${id}: now ${G.now}, ${L.length} answer, at ${P.x.toFixed(1)} ${P.z.toFixed(1)} yaw ${yaw.toFixed(2)} view ${view.toFixed(2)}, ${[...Array(S.used).keys()].filter((i) => S.state[i] && Math.hypot(B.x[i] - P.x, B.z[i] - P.z) < 10).map((i) => `${i}:${B.pose[i]}:${B.speed[i].toFixed(1)}`).join(' ')}`);
  const who = all.map((a) => ({ slot: a.slot, look: a.look, up: 0 }));
  for (const a of L) {
    const i = a.slot, d = Math.hypot(B.x[i] - P.x, B.z[i] - P.z), side = Math.min(...[yaw, view].map((h) => Math.abs(wrap(Math.atan2(P.x - B.x[i], P.z - B.z[i]) - h)))); // (yaw: ahead is -z)
    assert.ok(B.speed[i] < BACK.still && ['stand', 'wait', 'phone', 'talk', 'arms'].some((p) => POSE[p] === B.pose[i]), 'only who stands'); assert.ok(d <= BACK.near && Math.abs(B.y[i] - P.y) <= BACK.high, 'near'); assert.ok(side <= BACK.side + 1e-6, `in front (${side})`);
    assert.ok(people.places.roadClear(B.x[i], B.z[i]) >= BACK.road, 'off the road'); assert.ok(a.from - T >= BACK.wait[0] - 1e-6 && a.from - T <= BACK.wait[1] + 1e-6, 'a moment later');
    const key2 = `${i}:${a.look}`; if (last.has(key2)) assert.ok(T - last.get(key2) >= 20, 'the same one again'); last.set(key2, T);
  }
  each = () => { for (const [i] of raised) { assert.ok(B.speed[i] < BACK.still, 'who walks has no foot dragged'); const q = who.find((v) => v.slot === i); assert.ok(q, 'only those asked'); q.up++; } for (const q of who) if (S.look[q.slot] !== q.look || B.speed[q.slot] >= BACK.still || people.felled[q.slot]) q.left = true; };
  run(k < 10 ? 2.6 : 5); each = null;
  if (k >= 10) for (const q of who) if (!q.left) assert.ok(q.up > 20 && q.up < 90, `waves for about two seconds (${q.up} pictures)`);
}
run(6); assert.equal(G.back.busy, false, 'all done');
assert.ok(bodies >= 25, `${bodies} about`); assert.ok(most >= 2 && sum >= 6, `${sum} answers to ${waves}, at most ${most} at once`);
tell(`${sum} answers to ${waves} gestures among ${bodies} people, at most ${most} at once, nobody twice within 20 s`);
assert.ok(said.length >= 1 && said.length <= 1 + clock.seconds / GESTURE.say && said.every((s) => Object.values(LINES).flat().includes(s.line)), `${said.length} lines`); assert.ok(heard.includes('hey') && heard.includes('applause-one'));
say.hidden = false; const lines = said.length; run(65); key('Digit1'); run(4); assert.equal(said.length, lines, 'nobody talks into what somebody else says'); say.hidden = true;

{ // one at a table of a happening, right ahead
  const slot = people.guests.first, s = Math.sin(player.yaw), c = Math.cos(player.yaw), f = { p: {}, slot, x: P.x - s * 3, z: P.z - c * 3, y: P.y, h: 0, turned: player.yaw + Math.PI, pose: POSE.stand, speed: 0, is: 1, shown: true };
  run(30); systems.happenings.active = [{ ev: {}, folk: [f] }]; let up = 0; each = () => { if (raised.get(slot) === POSE.wave) up++; }; key('Digit1'); assert.ok(G.back.list.some((a) => a.on && a.slot === slot)); run(4); each = null; assert.ok(up > 40, 'waves from the table');
  // the back turned to the player, and never quite still: left or right round is as far, but they make up their mind
  run(25); const back = Math.atan2(P.x - f.x, P.z - f.z); let n = 0; up = 0; each = () => { f.turned = back + (n++ % 2 ? 0.01 : -0.01); if (raised.get(slot) === POSE.clap) up++; }; key('Digit2'); assert.ok(G.back.list.some((a) => a.on && a.slot === slot)); run(4); each = null; assert.ok(up > 20, `turns round and claps (${up} pictures)`); f.turned = player.yaw + Math.PI;
  run(25); systems.happenings.active[0].ev.encounter = true; key('Digit1'); assert.ok(!G.back.list.some((a) => a.on && a.slot === slot), 'who has a part to play does not'); run(4); systems.happenings.active = [];
}

{ // who lies there, run into, does not clap along (src/falls.js)
  run(25); let up = 0; for (let k = 0; k < 6 && !up; k++) { toGroup(); const was = [...people.felled], asked = () => { G.stop(); key('Digit2'); return G.back.list.filter((a) => a.on).length; }; people.felled.fill(1); assert.equal(asked(), 0, 'nobody answers from the ground'); was.forEach((v, i) => { people.felled[i] = v; }); up = asked(); run(4); }
  assert.ok(up > 0, 'who stands does'); tell('who has been knocked over does not answer');
}

// ---- cost
{
  run(5); let asked = 0; const was = people.setLate; people.setLate = (f) => { asked++; was(f); };
  if (globalThis.gc) { let least = Infinity; for (let k = 0; k < 4; k++) { globalThis.gc(); const m0 = process.memoryUsage().heapUsed; for (let i = 0; i < 20000; i++) G.update(1 / 60); least = Math.min(least, (process.memoryUsage().heapUsed - m0) / 20000); } assert.ok(least < 2, `${least.toFixed(1)} bytes a picture`); tell(`${Math.max(0, least).toFixed(2)} bytes a picture while nothing is done`); }
  else console.log('  --   memory not measured: node --expose-gc');
  assert.equal(asked, 0);
}
console.log(`gestures: ok (${((performance.now() - began) / 1000).toFixed(0)} s)`);
process.exit(0);
