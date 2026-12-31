#!/usr/bin/env node
// Five shots at the goalkeeper in the arena:  node --expose-gc tools/test_shootout.mjs
//   the rules (src/arena/shootout.js), played some thousand times: how often it goes in, that the fifth keeper is better than the first, that the puck
//   stays inside the boards and never goes through the net, that nothing hangs or leaves garbage; and what takes the player over
//   (src/arena/shoot-view.js) with a made-up player, page and hall: every way off the ice puts them back where they stood.
import { registerHooks } from 'node:module';
registerHooks({ load(url, ctx, next) { return url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, ctx); } });
import { DONE, FLIGHT, IN, MISSED, OVER, READY, RESULT, RINK, RULE, SAVED, SHOTS, aimAt, createShootout, heightOf, inBoards, onIce, speedOf } from '../src/arena/shootout.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); };
let seed = 7; const R = () => { seed = (Math.imul(seed ^ (seed >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) | 0; return ((seed ^ (seed >>> 13)) >>> 0) / 4294967296; }, side = () => (R() < 0.5 ? -1 : 1);
const dt = 1 / 60, worst = { rink: 0, net: 0, round: 0 };
/** Five shots, each from pick(): { t, d: m from the goal line, at: m from the middle of the goal, p: power, first: looks there until just before }. */
function series(k, pick) {
  const g = createShootout(k * 77 + 5), me = { t: 0, s: 0, a: 0 }; g.begin();
  while (g.phase !== DONE) {
    const c = pick(); me.t = c.t; me.s = RINK.goal - c.d; me.a = aimAt(me.t, me.s, c.first ?? c.at);
    for (let t = 0.2 + R() * 1.5; t > 0; t -= dt) g.step(dt, me, false);
    for (let t = 0; g.phase === READY; t += dt) { if (t > c.p * RULE.charge - 0.12) me.a = c.a ?? aimAt(me.t, me.s, c.at); g.step(dt, me, t < c.p * RULE.charge - 1e-9); }
    const shot = g.shot; let t = 0, s0 = g.puck[1];
    for (; g.phase !== DONE && g.shot === shot && t < 20; t += dt) {
      g.step(dt, me, false); const [pt, ps, ph] = g.puck; if (g.phase === READY || g.phase === DONE) break;
      const P = [pt, ps]; inBoards(P, 0); worst.rink = Math.max(worst.rink, Math.hypot(P[0] - pt, P[1] - ps)); if (!g.puck.every(Number.isFinite) || ph < 0) worst.rink = 99;
      // through the back of the net, either way: in one picture from before it to behind it, between its sides and under its top
      const back = RINK.goal + RINK.deep; if ((s0 - back) * (ps - back) < 0 && Math.abs(pt) < RINK.half && ph < RINK.bar) worst.net++; s0 = ps;
      if (g.last === IN && (ps < RINK.goal || ps > back || Math.abs(pt) > RINK.half)) worst.net++;
    }
    worst.round = Math.max(worst.round, t);
  }
  return [...g.marks];
}
/** Share of shots that go in, in all and by the shot. */
function rate(n, pick) { const by = new Array(SHOTS).fill(0), what = {}; for (let i = 0; i < n; i++) series(i, pick).forEach((m, k) => { if (m === IN) by[k] += 100 / n; what[m] = (what[m] ?? 0) + 1; }); return { by, what, all: by.reduce((a, b) => a + b) / SHOTS, text: `${(by.reduce((a, b) => a + b) / SHOTS).toFixed(0)} %; by the shot ${by.map((v) => v.toFixed(0)).join(', ')}` }; }
const spot = () => ({ t: (R() - 0.5) * 6, d: 8 + R() * 4 });

console.log('the rules');
{
  const any = rate(400, () => ({ ...spot(), at: (R() - 0.5) * 1.8, p: 0.2 + R() * 0.75 })); check(any.all >= 25 && any.all <= 45, 'anywhere at the goal from 8 to 12 m, 2,000 of them: some go in', any.text);
  const mid = rate(400, () => ({ ...spot(), at: 0, p: 0.2 + R() * 0.7 })); check(mid.all < 10, 'straight at the middle: hardly one', mid.text);
  const corner = rate(400, () => ({ ...spot(), at: side() * 0.78, p: 0.75 })); check(corner.all > 60, 'into a corner, hard: most of them', corner.text);
  check(corner.by.every((v, i, l) => !i || v < l[i - 1] + 2) && corner.by[4] < corner.by[0] - 30, 'the fifth keeper holds more than the first', corner.by.map((v) => v.toFixed(0)).join(' > '));
  const good = rate(300, () => ({ t: (R() - 0.5) * 5, d: 7.5 + R() * 3, at: side() * (0.72 + (R() - 0.5) * 0.3), p: 0.72 + (R() - 0.5) * 0.3 })); check(good.all > 60 && good.by[4] > 30, 'aimed as people aim: three or four of five, and the last one can be done', good.text);
  const shy = rate(300, () => ({ t: (R() - 0.5) * 4, d: 3.6 + R(), at: side() * (0.72 + (R() - 0.5) * 0.3), p: 0.6 + (R() - 0.5) * 0.3 })), far = rate(200, () => ({ t: 0, d: 18, at: side() * 0.78, p: 0.75 })); check(shy.all < good.all && far.all < good.all / 2, 'going right up to him does not help, nor shooting from afar', `${shy.text}; from 18 m ${far.all.toFixed(0)} %`);
  const still = rate(400, () => ({ t: (R() - 0.5) * 4, d: 9, at: 0.75, p: 0.6 })), fake = rate(400, () => ({ t: (R() - 0.5) * 4, d: 9, first: -0.7, at: 0.75, p: 0.6 })); check(fake.by[4] > still.by[4] + 3, 'who turns away at the last moment fools the last keeper', `${still.by[4].toFixed(0)} %, ${fake.by[4].toFixed(0)} %`);
  const full = rate(60, () => ({ ...spot(), at: side() * 0.6, p: 1 })); check(!full.what[IN] && full.what[OVER] > 200, 'the full power goes over the bar', JSON.stringify(full.what)); check(heightOf(0.45) === 0 && heightOf(0.9) < RINK.bar && heightOf(1) > RINK.bar && speedOf(1) === 30, 'along the ice at first, under the bar at 0.9, over it at the end');
  const wild = rate(200, () => ({ t: (R() - 0.5) * 26, d: 3.5 + R() * 40, at: 0, a: R() * 7, p: 0.1 + R() * 0.95 })); check(wild.what[MISSED] > 700, 'shots all over the hall', JSON.stringify(wild.what));
  check(worst.rink < 0.02, 'the puck never leaves the boards', `${(worst.rink * 100).toFixed(1)} cm`); check(!worst.net, 'nor does it go through the back of the net, or out of it again'); check(worst.round < 6 && worst.round > RULE.rest, 'from the shot to the next one', `${worst.round.toFixed(1)} s at most`);
}
{
  const g = createShootout(3), me = { t: 0, s: 16, a: 0 }; g.begin(); const on = (s, held) => { for (let t = 0; t < s; t += dt) g.step(dt, me, held); };
  on(0.03, true); on(0.5, false); check(g.phase === READY && !g.power, 'a key only touched is no shot'); on(0.5, true); check(g.charging && g.power > 0.5, 'held: the power grows', g.power.toFixed(2)); g.drop(); on(0.5, false); check(g.phase === READY && !g.power, 'let go of behind the menu: no shot'); on(30, false); check(g.phase === READY && g.shot === 0, 'it waits as long as one likes');
  on(3, true); check(g.power === 1, 'no more than all of it'); on(dt, false); check(g.phase === FLIGHT, 'and off it goes'); g.step(5, me, false); on(8, false); check(g.phase === READY && g.shot === 1, 'one picture that takes five seconds does no harm'); for (let k = 0; k < 4; k++) { on(0.6, true); on(6, false); } check(g.phase === DONE && g.marks.every((m) => m) && g.scored === g.marks.filter((m) => m === IN).length, 'after five it is over', `${g.scored} in`); on(1, true); check(g.phase === DONE, 'and stays so'); g.begin(); check(g.phase === READY && !g.scored && !g.marks.some((m) => m) && g.shot === 0, 'until it begins again');
}
{ // a puck in the glove: he lands where he leapt to, he does not turn round in the air
  let caught = 0, back = 0; for (let k = 0; k < 1500; k++) {
    const g = createShootout(k * 31 + 2), me = { t: 6 * R() - 3, s: RINK.goal - 6 - 8 * R(), a: 0 }; g.begin(); me.a = aimAt(me.t, me.s, side() * (0.3 + 0.4 * R())); const p = 0.6 + 0.4 * R(); for (let t = 0; t < p * RULE.charge; t += dt) g.step(dt, me, true); g.step(dt, me, false); const from = g.keeper[0];
    let was = from; while (g.phase === FLIGHT) { was = g.keeper[0]; g.step(dt, me, false); } if (g.last !== SAVED || Math.abs(g.puck[4]) > 0 || Math.abs(g.keeper[0] - from) < 0.15) continue; caught++;
    const way = Math.sign(g.keeper[0] - from); for (let t = 0; t < 0.5 && g.phase === RESULT; t += dt) { const x = g.keeper[0]; g.step(dt, me, false); if ((g.keeper[0] - x) * way < -1e-6) { back++; break; } }
  }
  check(caught > 20 && !back, 'with the puck in his glove he lands where he leapt to', `${caught} caught, ${back} times he turned round`);
}
{ // where one may stand: from every side towards every side
  let out = 0, crease = 0, other = 0, n = 0; for (let i = 0; i < 20000; i++) { const P = [(R() - 0.5) * 40, (R() - 0.5) * 80]; onIce(P); const Q = [P[0], P[1]]; inBoards(Q, RULE.body - 0.01); out = Math.max(out, Math.hypot(P[0] - Q[0], P[1] - Q[1])); if (P[1] > RINK.goal - RULE.near + 1e-9) crease++; if (Math.hypot(P[0], P[1] + RINK.goal + 0.4) < RULE.net - 0.02) other++; n++; }
  check(!crease && !other && out < 0.02, `${n} places: inside the boards, off the crease, round the other goal`);
  let worstStep = 0; for (let i = 0; i < 200; i++) { const a = R() * 7, P = [0, 16]; for (let k = 0; k < 900; k++) { const x = P[0], y = P[1]; P[0] += Math.sin(a) * 0.11; P[1] += Math.cos(a) * 0.11; onIce(P); worstStep = Math.max(worstStep, Math.hypot(P[0] - x, P[1] - y)); } } check(worstStep < 0.13, 'running against them never throws anybody about', `${(worstStep * 100).toFixed(0)} cm a step at most`);
}
{ const g = createShootout(9), me = { t: 1, s: 17, a: 0.02 }; const play = (n) => { for (let i = 0; i < n; i++) { if (g.phase === DONE) g.begin(); me.t = 4 * Math.sin(i * 0.01); g.step(dt, me, i % 90 < 45); } }; play(60000); if (globalThis.gc) { let least = Infinity; for (let k = 0; k < 5; k++) { gc(); gc(); const h0 = process.memoryUsage().heapUsed; play(40000); least = Math.min(least, process.memoryUsage().heapUsed - h0); } check(least < 32 * 40000, 'no garbage in 40,000 steps', `${(least / 40000).toFixed(0)} bytes a step`); } else console.log('       (run with --expose-gc to look for garbage)');
  const t0 = performance.now(); play(20000); check((performance.now() - t0) / 20000 < 0.05, 'and next to no time', `${((performance.now() - t0) / 20).toFixed(1)} us a step`); }

// ---- who takes the player over ----------------------------------------------------------------------------------------------------------
console.log('on the ice and off it');
const { AGAIN, COME, HINT, RINK_AT, createShootView } = await import('../src/arena/shoot-view.js'), { readHint } = await import('../src/touch.js');
/** A player who can be put somewhere, a hall to walk in, a page with nothing on it. */
function hall() {
  const said = [], keys = new Map(), store = { shots: 0 }, w = { room: 'lobby', busy: false, free: true, said, store, indoors: 'the hall', placed: 0, held: [] };
  const win = { innerWidth: 1280, innerHeight: 720, addEventListener: (k, f) => { if (!keys.has(k)) keys.set(k, new Set()); keys.get(k).add(f); }, removeEventListener: (k, f) => keys.get(k)?.delete(f) };
  const player = w.player = { position: { x: -820, y: 0.03, z: -190 }, yaw: 1.1, cameraYaw: 1.1, cameraPitch: 0.2, lookSpeed: 1.5, rideState: 0, flying: false, character: { height: 1.7, poseName: 'auto', setHold: (h) => w.held.push(h) }, setInteract(o) { w.offer = o; }, setIndoors(i) { w.indoors = i; }, release() {}, turn(a, b) { this.cameraYaw += a * this.lookSpeed; this.cameraPitch += b * this.lookSpeed; }, place(x, y, z, yaw) { Object.assign(this.position, { x, y, z }); this.yaw = this.cameraYaw = yaw; w.placed++; } };
  w.shots = createShootView({ player, ctx: { sound: { play: (n) => said.push(n) }, records: { best: () => store.shots, take: (id, v) => { store[id] = Math.max(store[id], v); } } }, busy: () => w.busy, way: () => 'the hall', room: () => w.room, doc: null, win });
  w.key = (type, code = 'Space', more = {}) => { let kept = true; const e = { code, repeat: false, preventDefault() {}, stopImmediatePropagation() { kept = false; }, ...more }; for (const f of [...keys.get(type) ?? []]) f(e); return kept; }; w.listening = () => [...keys.values()].reduce((n, l) => n + l.size, 0);
  w.run = (s) => { for (let t = 0; t < s - 1e-9; t += dt) w.shots.update(dt, null, w.free); }; w.shoot = (power = 0.8) => { w.key('keydown'); w.run(power * RULE.charge); w.key('keyup'); };
  w.home = () => player.position.x === -820 && player.position.y === 0.03 && player.position.z === -190 && player.yaw === 1.1 && Math.abs(player.cameraPitch - 0.2) < 1e-9 && w.indoors === 'the hall' && !w.listening() && !w.shots.on && w.held.at(-1) === null;
  w.run(dt); return w;
}
{
  const w = hall(), P = w.player.position; check(w.offer.hint === COME && w.offer.distance === 3 && !w.listening(), 'in the lobby it is offered, after a door that is nearer'); w.room = 'west hall'; w.run(dt); check(!w.offer.hint && !w.offer.act(), 'not in the hall beside it');
  w.room = 'arena bowl'; Object.assign(P, { x: RINK_AT.x + 16, y: -4.47, z: RINK_AT.z }); w.run(dt); const by = w.offer.hint; P.y = 3; w.run(dt); const up = w.offer.hint; Object.assign(P, { x: RINK_AT.x + 26, y: -4.47 }); w.run(dt); check(by === COME && !up && !w.offer.hint, 'at the boards, not up in the seats'); w.free = false; Object.assign(P, { x: -820, y: 0.03, z: -190 }); w.room = 'lobby'; w.run(dt); check(!w.offer.hint, 'nor when there is a game');
  w.free = true; w.run(dt); w.offer.act(); const Y = -RINK_AT.tilt; check(w.shots.on && w.indoors.hold === 'stick' && Math.abs(P.y + 4.41) < 0.01 && Math.abs(w.player.yaw - Y) < 1e-9 && w.offer.hint === HINT && w.offer.distance < 0, 'E: on the ice, with a stick, the goal ahead'); check(readHint(HINT).acts.map((a) => a.label).join() === 'Hold: shoot,Leave the ice' && readHint(AGAIN).acts.length === 2, 'and with buttons for fingers', readHint(HINT).say);
  const ice = w.indoors, r = ice.resolve(P.x + 100, P.z, P.x, P.z); check(r.hit && Math.hypot(r.x - RINK_AT.x, r.z - RINK_AT.z) < 31, 'the boards hold'); const dir = { x: 0, y: 0.35, z: 1 }; check(ice.reach({ x: P.x, y: -3, z: P.z }, dir, 3.4) === 3.4 && ice.reach({ x: RINK_AT.x, y: -3, z: RINK_AT.z + 29 }, dir, 3.4) < 1.7, 'and the view stays inside them');
  w.key('keydown', 'KeyW'); check(!w.shots.game.power && w.key('keydown', 'KeyW') && !w.key('keydown', 'Space'), 'the key goes nowhere else, all others do'); w.run(0.4); check(w.shots.game.charging && w.offer.hint === HINT, 'held: the words under the finger do not change'); w.busy = true; w.run(dt); w.key('keyup'); w.busy = false; w.run(0.3); check(w.shots.game.phase === READY && !w.shots.game.power, 'the menu opens over it: no shot'); w.key('keydown'); w.run(0.4); w.key('blur'); w.run(0.2); check(w.shots.game.phase === READY && !w.shots.game.power, 'nor when the window loses the keys');
  for (let k = 0; k < SHOTS; k++) { w.shoot(0.5 + 0.09 * k); w.run(RULE.most + RULE.rest); } check(w.shots.game.phase === DONE && w.offer.hint === AGAIN && w.store.shots === w.shots.game.scored && ['whistle', 'puck'].every((n) => w.said.includes(n)), 'five shots: the result, kept as a record, and heard', `${w.shots.game.scored} in; ${[...new Set(w.said)].join(', ')}`); w.key('keydown'); w.run(0.3); w.key('keyup'); w.run(0.1); check(w.shots.game.phase === READY && w.shots.game.shot === 0 && !w.shots.game.power, 'the key once more: from the beginning'); w.offer.act(); check(w.home(), 'E: back where they stood');
}
{ // out of every phase, by every way
  const reach = { [READY]: () => {}, charging: (w) => { w.key('keydown'); w.run(0.3); }, [FLIGHT]: (w) => { w.shoot(0.4); w.run(0.05); }, [RESULT]: (w) => { w.shoot(0.9); w.run(1.2); }, [DONE]: (w) => { for (let k = 0; k < SHOTS; k++) { w.shoot(); w.run(4); } } }, wrong = [];
  for (const [phase, go] of Object.entries(reach)) {
    const w = hall(); w.offer.act(); go(w); if (`${w.shots.game.phase}` !== (phase === 'charging' ? `${READY}` : phase)) wrong.push(`${phase} not reached: ${w.shots.game.phase}`); w.shots.end(); if (!w.home()) wrong.push(`${phase}, end()`);
    const v = hall(); v.offer.act(); go(v); v.free = false; v.run(phase === `${FLIGHT}` ? 0.02 : 0.001); if (phase === `${FLIGHT}` && !v.shots.on) wrong.push('the shot in the air was cut off'); v.run(4); if (!v.home()) wrong.push(`${phase}, the doors open`);
    const u = hall(); u.offer.act(); go(u); const n = u.placed; Object.assign(u.player.position, { x: 1064, y: 0.1, z: 150 }); u.run(dt); if (u.shots.on || u.placed !== n || u.indoors !== 'the hall' || u.listening()) wrong.push(`${phase}, put somewhere else`);
    const m = hall(); m.offer.act(); go(m); const k = m.placed; Object.assign(m.player.position, { x: 1064, y: 0.1, z: 150 }); m.shots.end(); if (m.placed !== k) wrong.push(`${phase}, put somewhere else, then end()`);
  }
  check(!wrong.length, 'E, the doors that open, the map and the menu, in the middle of anything: back where they stood, or where they were put', wrong.join('; '));
  { // the photo mode or the menu lies over it: the ice waits, and their buttons get the key
    const w = hall(); w.offer.act(); w.run(0.2); let kept = 0; const up = () => { kept = 0; w.key('keyup', 'Space', { preventDefault() { kept++; } }); return kept; };
    w.player.cameraYaw = 0.4; check(w.indoors.face === 0.4 && up() === 1, 'on the ice he looks where one aims, and the key is the game\'s'); w.busy = true; check(w.indoors.face === undefined && up() === 0, 'under a page he can be turned, and a button that has the focus hears the key');
    w.free = false; w.run(2); const on = w.shots.on; w.free = true; w.busy = false; w.run(0.2); check(on && w.shots.on && w.shots.game.phase === READY, 'an evening hour chosen for a picture does not open the doors');
    const drawn = [], skaters = { put(i, x, y) { drawn[i] = y; }, send() {} }, puck = { matrix: { elements: [] }, matrixWorld: { elements: [] } }, stick = (pose) => { w.player.character.poseName = pose; w.shots.draw(skaters, puck); return drawn[1] - w.player.position.y; };
    check(stick('auto') === 0 && stick('wave') < -5 && stick('auto') === 0, 'who waves has put the stick away');
  }
  const w = hall(); for (let i = 0; i < 50; i++) { w.offer.act(); w.run(0.1); w.offer.act(); } check(w.home(), 'fifty times on and off: nothing is left behind');
}

console.log(bad ? `\n${bad} FAILED` : '\nall good'); process.exit(bad ? 1 : 0);
