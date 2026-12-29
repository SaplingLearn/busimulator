// The games, the laps and the swimmers in the recreation center (src/inside-gym.js, src/inside-games.js, src/interiors-people.js), without a browser:
//
//   node [--expose-gc] tools/test_games.mjs     (-v: also what is fine)
//
//   balls     each game has its ball; it never leaps, never lies in the floor or outside its room, is thrown on and on, and lies still at night
//   swimmers  between the walls of the pool, in their own lane, at the speed of people who swim, turned the way they go
//   runners   never run into a player who stands, walks across or stands in their lane, and none waits for ever; the player cannot walk through
//             one, and is not pushed
import fs from 'node:fs';
import * as THREE from 'three';
import { decodeBuilding, decodeKit } from '../src/interiors-data.js';
import { createWorld } from '../src/interiors-world.js';
import { places } from '../src/inside-places.js';
import { createInsiders } from '../src/interiors-people.js';
import { GYM_GAMES } from '../src/inside-gym.js';
import { POSE, swims } from '../src/poses.js';

const REF = 'way/102385045', DIR = new URL('../public/interiors/', import.meta.url), verbose = process.argv.includes('-v'), T0 = performance.now();
let failures = 0;
const check = (ok, what, detail = '') => { if (!ok) failures++; if (!ok || verbose) console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? `  (${detail})` : ''}`); };
const read = (f) => { const b = fs.readFileSync(new URL(f, DIR)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const kit = await decodeKit(read('kit.bin')), b = await decodeBuilding(read(`${REF.replace('/', '-')}.bin`)), W = createWorld(b, kit);
for (const d of b.doors) d.open = 1;
const gen = places(b, W, kit); let s; do s = gen.next(); while (!s.done);
const L = s.value, P = b.placed, cos = Math.cos(b.yaw), sin = Math.sin(b.yaw), room = (n) => b.rooms.findIndex((r) => r.name === n);
const I = { data: b, world: W, places: L, cos, sin, seen: b.rooms.map(() => ({ on: false })), light: { at: (r, x, y, z, a, c, d, o) => { o[0] = o[1] = o[2] = 0.3; return o; } },
  toWorld: (x, z) => [b.x + x * cos + z * sin, b.z - x * sin + z * cos], toLocal: (x, z) => { const X = x - b.x, Z = z - b.z; return [X * cos - Z * sin, X * sin + Z * cos]; },
  byRoom: b.rooms.map(() => []), moveBall(it, x, y, z, k) { it.x = x; it.y = y; it.z = z; it.k = k; } };
for (let i = 0; i < P.n; i++) if (b.parts[P.part[i]] === 'ball_play') I.byRoom[P.room[i]].push({ x: P.x[i], y: P.y[i] + 0.12, z: P.z[i] });
const player = { position: new THREE.Vector3(0, -100, 0), setInteract() {} }, clock = { hours: 17.5, day: 3, seconds: 1000 }, col = () => ({ value: new THREE.Color(1, 1, 1) });
const folk = createInsiders({ inner: new THREE.Scene(), uniforms: { uDay: col(), uEve: col(), uAlw: col() }, player, clock, say: () => null });
const eye = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 900), DT = 1 / 30;
folk.settle(I);
const show = (...names) => { for (const r of b.rooms) I.seen[r.i].on = names.includes(r.name); };
const tick = () => { clock.seconds += DT; folk.update(DT, I, [], 'inside', eye); };
const put = (u, v, y) => { const [x, z] = I.toWorld(u, -v); player.position.set(x, y, z); eye.position.set(x, y + 1.6, z); eye.updateMatrixWorld(); };

// ---- balls
show(...GYM_GAMES.map((g) => g.room)); tick();
check(I.games?.length === GYM_GAMES.length, 'every game has its ball and its people', `${I.games?.length} of ${GYM_GAMES.length}`);
const seen = I.games.map((g) => ({ fast: 0, low: Infinity, high: 0, out: 0, throws: 0, last: null, n: g.state[8], r: 0.12 * g.ball.k }));
for (let k = 0; k < 30 * 240; k++) {
  tick();
  I.games.forEach((g, i) => {
    const q = seen[i], o = g.ball, r = b.rooms[g.room];
    if (q.last) q.fast = Math.max(q.fast, Math.hypot(o.x - q.last[0], o.y - q.last[1], o.z - q.last[2]) / DT);
    q.last = [o.x, o.y, o.z]; q.low = Math.min(q.low, o.y - r.y - q.r); q.high = Math.max(q.high, o.y + q.r - r.y); q.throws = g.state[8] - q.n;
    if (o.x < r.box.x0 || o.x > r.box.x1 || o.z < r.box.z0 || o.z > r.box.z1) q.out++;
  });
}
I.games.forEach((g, i) => { const q = seen[i], what = `${g.id}: up to ${q.fast.toFixed(1)} m/s, ${q.low.toFixed(3)} to ${q.high.toFixed(1)} m high, ${q.throws} throws in 4 minutes`;
  check(q.fast < 24, 'a ball does not leap', what); check(q.low > -0.01 && q.high < 8, 'nor lie in the floor or in the roof', what); check(!q.out, 'nor leave its room', what); check(q.throws > 40, 'and is thrown on', what); });

// ---- swimmers
const pools = [[room('competition pool'), 14.45, 37.3, 41.35, 64.21, 2.285, 0], [room('recreation pool'), 11.7, 30, 79.9, 85.7, 5.8 / 3, 1]];
const swimmers = L.map((p, i) => ({ p, i, pool: pools.find((q) => q[0] === p.room), low: Infinity, high: 0, lanes: new Set(), acts: new Set(), last: null, back: 0 })).filter((q) => q.p.acts);
for (let k = 0; k < 30 * 90; k++) { tick(); for (const q of swimmers) {
  if (!q.p.on) continue;
  q.x = I.spots[q.i * 3]; q.z = I.spots[q.i * 3 + 2];
  const [x, z] = I.toLocal(q.x, q.z), [, u0, u1, v0, v1, w, along] = q.pool, side = along ? -z - v0 : x - u0;
  q.lanes.add(Math.floor(side / w)); q.edge = Math.min(side - Math.floor(side / w) * w, Math.ceil(side / w) * w - side, q.edge ?? 9); q.acts.add(q.p.act);
  q.wall = Math.min(q.wall ?? 9, along ? Math.min(x - u0, u1 - x) : Math.min(-z - v0, v1 + z));
  if (q.p.act !== POSE.poolEdge) q.reach = Math.min(q.reach ?? 9, along ? Math.min(x - u0, u1 - x) : Math.min(-z - v0, v1 + z));
  if (q.last) { const v = Math.hypot(q.x - q.last[0], q.z - q.last[1]) / DT; q.low = Math.min(q.low, v); q.high = Math.max(q.high, v); if (v > 0.1 && (q.x - q.last[0]) * -Math.sin(q.p.way[q.p.path.length * 5 + 8]) + (q.z - q.last[1]) * -Math.cos(q.p.way[q.p.path.length * 5 + 8]) < 0) q.back++; }
  q.last = [q.x, q.z];
} }
const swim = swimmers.filter((q) => q.last);
check(swim.length >= 7, 'people swim at half past five', String(swim.length));
for (const q of swim) check(q.lanes.size === 1 && q.edge > 0.3 && q.wall > 0.4 && q.reach > 1.05 && q.low > 0.65 * q.high && q.high < 1.6 && q.back === 0 && q.acts.size === 2 && [...q.acts].every(swims), 'a swimmer keeps to his lane and turns at its walls', JSON.stringify({ lanes: [...q.lanes], edge: q.edge, wall: q.wall, reach: q.reach, low: q.low, high: q.high, back: q.back }));

// ---- runners and the player
const runners = L.map((p, i) => ({ p, i })).filter(({ p }) => p.path && p.folk.r > 0);
show('track south', 'track ring', 'track east', 'track north', '4-court gym', '3-court gym');
const SPOTS = [['in the second lane', 'track south', 70, 3.7], ['at the rail', 'track south', 80, 4.7], ['in the ring', 'track ring', 26.02 - 14.9, 17.56], ['in a corner', 'track east', 112.9, 30.6], ['on a court', '4-court gym', 72, 18], ['on another', '3-court gym', 70, 21]];
for (const [what, name, u, v] of SPOTS) {
  const r = b.rooms[room(name)]; put(u, v, r.y);
  const last = runners.map(() => null), still = runners.map(() => 0); let least = Infinity, jump = 0, wait = 0, pushed = 0, met = 0;
  for (let k = 0; k < 30 * 120; k++) {
    tick();
    const [x, z] = I.toLocal(player.position.x, player.position.z), q = W.resolve(x, z, r.y, x, z); if (k > 60) pushed = Math.max(pushed, Math.hypot(q.x - x, q.z - z));
    runners.forEach(({ p, i: j }, i) => {
      if (!p.on) return;
      const px = I.spots[j * 3], pz = I.spots[j * 3 + 2];
      const d = Math.abs(p.y0 - r.y) < 1 ? Math.hypot(px - player.position.x, pz - player.position.z) : 99;
      if (k > 60) least = Math.min(least, d); if (d < 1.2) met++;
      if (last[i]) { const m = Math.hypot(px - last[i][0], pz - last[i][1]); jump = Math.max(jump, m / DT); still[i] = m < 1e-4 ? still[i] + DT : 0; wait = Math.max(wait, still[i]); }
      last[i] = [px, pz];
    });
  }
  const say = `never nearer than ${least.toFixed(2)} m, ${jump.toFixed(1)} m/s at most, waits ${wait.toFixed(1)} s, ${met} pictures beside him`;
  check(least > 0.54 && pushed < 0.02, `a player ${what} is not run into`, say); check(jump < 6, 'they go round him without a leap', say); check(wait < 4, 'and do not stop for good', say); check(met > 0, 'somebody came by', say);
}
{ // across the track and across a court, again and again: never through anybody, never thrown, never held
  let least = Infinity, far = 0, lost = 0;
  for (const [name, u, v, du, dv, n] of [['track south', 60, 2, 1, 0, 60], ['4-court gym', 70, 8, 0.2, 1, 20]]) {
    const r = b.rooms[room(name)]; let x = u, z = -v, sign = 1;
    for (let lap = 0; lap < 6; lap++) { let got = 0; for (let k = 0; k < 30 * n / 3; k++) {
      put(x, -z, r.y); tick();
      const m = 3 * DT, q = W.step(x + du * sign * m, z - dv * sign * m, x, z, r.y), went = Math.hypot(q.x - x, q.z - z); far = Math.max(far, went / DT); got += went; x = q.x; z = q.z;
      for (const { p } of runners) if (p.on && Math.abs(p.y0 - r.y) < 1) least = Math.min(least, Math.hypot(p.folk.x - x, p.folk.z - z));
    } if (got < n * 0.5) lost++; sign = -sign; }
  }
  check(least > 0.45, 'who walks about never stands in a runner', `${least.toFixed(2)} m`); check(far < 6, 'nor is thrown', `${far.toFixed(1)} m/s`); check(!lost, 'nor held', String(lost));
}
if (globalThis.gc) { show('4-court gym'); put(78, 25, b.rooms[room('4-court gym')].y); for (let i = 0; i < 3000; i++) tick(); gc(); const h0 = process.memoryUsage().heapUsed; for (let i = 0; i < 3000; i++) tick(); const grown = (process.memoryUsage().heapUsed - h0) / 3000; check(grown < 2000, 'next to nothing is allocated from picture to picture', `${grown.toFixed(0)} bytes`); }
show(...GYM_GAMES.map((g) => g.room)); clock.hours = 3.5; put(0, 0, -100); tick(); tick();
check(I.games.every((g) => Math.hypot(g.ball.x - GYM_GAMES.find((q) => q.id === g.id).rest[0], g.ball.z + GYM_GAMES.find((q) => q.id === g.id).rest[1]) < 0.01), 'at night the balls lie still');
console.log(`${failures ? `${failures} FAILED` : 'ok'}: ${I.games.length} games, ${swim.length} swimmers, ${runners.filter(({ p }) => p.path).length} runners, ${((performance.now() - T0) / 1000).toFixed(1)} s`);
process.exit(failures ? 1 : 0);
