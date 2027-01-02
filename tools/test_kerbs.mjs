#!/usr/bin/env node
// The player's car and kerbs (`bumped` in src/driving.js):  node tools/test_kerbs.mjs [-v]
// On a test ground of its own, bare of everything but the edge in question: a few seconds.
//   1. up squarely, aslant, down, over a median, along the edge with two wheels: it keeps its speed, in every kind of car
//   2. one thump an axle, no rattle; the body tips, leans and leaves the ground for an instant, and comes to rest again
//   3. a drift and a burnout go on over a kerb
//   4. the same at 20, 60 and 144 pictures a second, and softly from each to the next
//   5. a ledge, a drop, a stair and a wall stop it as ever
import * as THREE from 'three';
import { createDriving } from '../src/driving.js';
import { BODIES } from '../src/vehicles.js';
import { createObstacles } from '../src/obstacles.js';
import { listen } from '../src/sound-cue.js';

let bad = 0; const check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; }, LOUD = process.argv.includes('-v'), DEG = Math.PI / 180, ROAD = -0.15;

// ---- the test ground: G(x, z) is its height, stair(x, z) a building's step, wall: z of a wall across the way ----------------------------------------
let G = () => ROAD, stair = () => 0, wall = -Infinity, P = null, act = null, thumps = []; const keys = new Set(), KINDS = ['sedanA', 'hatchA', 'suvA', 'pickupA', 'boxtruck', 'bus'];
for (const B of BODIES) if (KINDS.includes(B.name)) { const b = B.build(0); B.wheels ??= b.wheels; B.cab ??= b.cab; } // (wheels and seat; the game has them from createVehicles)
const boxOut = { nx: 0, nz: 0, px: 0, pz: 0, name: 'wall' }, collision = { border: null, boxOut, isFree: () => false, stepAt: (x, z) => stair(x, z),
  boxDepth(x, z, h, hl, hw) { let most = 0; for (let i = 0; i < 4; i++) { const u = i & 1 ? hl : -hl, e = i & 2 ? hw : -hw, px = x - Math.sin(h) * u + Math.cos(h) * e, pz = z - Math.cos(h) * u - Math.sin(h) * e, d = wall - pz; if (d > most) { most = d; boxOut.nx = 0; boxOut.nz = 1; boxOut.px = px; boxOut.pz = pz; } } return most; } };
const player = { groundAt: (x, z) => G(x, z), setGround(f) { player.groundAt = f; }, setInteract(o) { act = o.act; }, setCar(make) {
  P = { pos: new THREE.Vector3(), vel: new THREE.Vector2(), yaw: 0, zoom: 5, lookYaw: 0, lookPitch: 0, lookIdle: 0, still: true, eyes: false, stick: null, held: (k) => keys.has(k), swing() {}, edge() {}, jolt() {}, eyesFront() {}, under: (x, z) => G(x, z) }; player.car_ = make(P); } };
const n = KINDS.length, list = (f) => Float64Array.from({ length: n }, (_, i) => f(BODIES.find((b) => b.name === KINDS[i]), i)), zero = () => new Float64Array(n);
const park = { n, body: list((B) => BODIES.indexOf(B)), type: zero(), color: zero(), x: list((B, i) => i * 20), z: list(() => 500), h: zero(), y: list(() => ROAD), py: zero(), steer: zero(), hl: list((B) => B.len / 2), hw: list((B) => B.wid / 2) };
const mine = { on: false, k: -1, x: 0, y: 0, z: 0, h: 0, v: 0, hl: 0, hw: 0, slope: 0, roll: 0, steer: 0, dip: 0, lean: 0, lights: 0, driver: false, runs: false, openL: 0, openR: 0, wings: false, air: 0, fold: 0, pitch: 0, bank: 0, hop: 0 };
const ctx = { scene: new THREE.Scene(), player, collision, obstacles: createObstacles(), roadnet: { lanes: [], nearestLane: () => null, sampleLane() {} }, clock: { seconds: 0, night: 0 } };
const drv = createDriving(ctx, { traffic: { driven: { mine, park, own: null, sim: null, fixed: () => false, bits: () => 0, take() {}, leave() {}, struck() {}, over: null } } }), car = drv.car;
listen((what, x, z, loud) => { if (what === 'kerb') thumps.push(loud ?? 1); });

function take(name) { if (car.on) car.leave(); const i = KINDS.indexOf(name); G = () => ROAD; P.pos.set(park.x[i] + park.hw[i] + 0.5, ROAD, park.z[i]); act(); for (let q = 0; q < 9; q++) car.step(1 / 30); if (!car.on || car.stage) throw new Error(`not in ${name}`); }
/** From (0, 0) at v m/s: what the picture before the last and each one shows. flat: the same without the edge, for comparison. */
function drive({ ground, v, h = 0, x = 0, s, hold = [], hz = 60, each = null }) {
  G = ground; keys.clear(); mine.x = 9999; mine.z = 9999; mine.v = 0; for (let i = 0; i < 40; i++) car.step(1 / 60); // (at rest, as on any other day)
  mine.x = x; mine.z = 0; mine.h = h; mine.v = v; mine.y = G(x, 0); mine.slope = mine.dip = mine.lean = 0; drv.tail.calm(); drv.stoppedBy = ''; thumps = []; for (let i = 0; i < 300; i++) car.motor.idle(1 / 60, Math.abs(v), 1); // (in the gear for it)
  hold.forEach((k) => keys.add(k)); const r = { low: Infinity, jerk: 0, dip: 0, lean: 0, hop: 0, tail: 0, air: 0, rise: 0, high: 0 }; let was = v, up = mine.y;
  for (let i = 0; i < Math.round(s * hz); i++) { car.step(1 / hz); each?.(i / hz); r.low = Math.min(r.low, Math.abs(mine.v)); r.jerk = Math.max(r.jerk, Math.abs(mine.v - was) * hz); was = mine.v; r.dip = Math.max(r.dip, Math.abs(mine.dip)); r.lean = Math.max(r.lean, Math.abs(mine.bank + mine.lean)); r.hop = Math.max(r.hop, mine.hop); if (mine.hop > 0) r.air += 1 / hz; r.rise = Math.max(r.rise, Math.abs(mine.y + mine.hop - up)); up = mine.y + mine.hop; r.high = Math.max(r.high, Math.abs(mine.slope)); r.tail = Math.max(r.tail, Math.abs(car.drift)); }
  return Object.assign(r, { v: mine.v, x: mine.x, z: mine.z, h: mine.h, thumps: thumps.length, drift: Math.abs(car.drift), why: drv.stoppedBy, rest: Math.abs(mine.dip) + mine.hop, y: mine.y, slope: mine.slope });
}
const both = (o) => { const level = o.ground(o.x ?? 0, 0), a = drive(o), b = drive({ ...o, ground: () => level }); a.left = a.v / b.v; a.flat = b; if (LOUD) console.log(`       ${o.say ?? ''} ${o.v} m/s: ${a.v.toFixed(1)} of ${b.v.toFixed(1)}, ${(a.left * 100).toFixed(0)} %, ${a.thumps} thumps, dip ${a.dip.toFixed(3)}, lean ${a.lean.toFixed(3)}, ${(a.hop * 100).toFixed(1)} cm in the air, ${a.jerk.toFixed(0)} m/s2`); return a; };
const KERB = -12, up = (x, z) => (z < KERB ? 0 : ROAD), down = (x, z) => (z < KERB ? ROAD : 0), pedal = (v) => (v > 19 ? ['KeyW', 'ShiftLeft'] : ['KeyW']), long = (B, v, far = 12) => (far + B.len / 2 + 3) / v, least = (l, f) => l.reduce((m, q) => Math.min(m, f(q)), Infinity), most = (l, f) => l.reduce((m, q) => Math.max(m, f(q)), -Infinity), pc = (q) => `${(q * 100).toFixed(0)} %`;

console.log('kerbs: what is left of the speed, beside the same way without one');
const cost = {};
for (const name of KINDS) {
  take(name); const B = BODIES.find((b) => b.name === name), sq = [5, 10, 20, 30].map((v) => both({ say: `${name} squarely`, ground: up, v, s: long(B, v), hold: pedal(v) })), sl = [10, 30].flatMap((a) => [10, 20].map((v) => both({ say: `${name} at ${a} degrees`, ground: up, v, h: (90 - a) * DEG, s: (12 / Math.sin(a * DEG) + 14) / v, hold: pedal(v) }))), dn = [5, 10, 20].map((v) => both({ say: `${name} down`, ground: down, v, s: long(B, v), hold: pedal(v) }));
  cost[name] = sq[2].left;
  check(least(sq, (r) => r.left) > 0.87 && sq[3].left < 0.98 && sq.every((r) => !r.why), `${name}: squarely up, at 5, 10, 20, 30 m/s`, sq.map((r) => pc(r.left)).join(', ')); check(least(sl, (r) => r.left) > 0.95, '   aslant', `${pc(least(sl, (r) => r.left))} at least`); check(least(dn, (r) => r.left) > 0.95 && dn[2].left > sq[2].left, '   down it costs less', dn.map((r) => pc(r.left)).join(', '));
  check([...sq, ...sl].every((r) => Math.abs(r.y) < 0.02 && Math.abs(r.slope) < 0.02) && dn.every((r) => Math.abs(r.y - ROAD) < 0.02) && most(sq, (r) => r.high) > 0.015, '   it stands on what it has driven onto');
  check(sq.every((r) => r.thumps === 2) && dn.every((r) => r.thumps === 2) && sl.every((r) => r.thumps >= 1 && r.thumps <= 4), '   one thump an axle', `aslant ${sl.map((r) => r.thumps).join(', ')}`); check(most([...sq, ...sl, ...dn], (r) => r.jerk) < 22, '   softly', `${most([...sq, ...sl, ...dn], (r) => r.jerk).toFixed(0)} m/s2 at most`);
  const side = both({ say: `${name} two wheels up`, ground: (x) => (x > 0 ? 0 : ROAD), v: 15, s: 4, hold: ['KeyW'] }), edge = both({ say: `${name} on the edge`, ground: (x, z) => (x > B.wid / 2 - 0.12 + 0.05 * Math.sin(z * 2.1) ? 0 : ROAD), v: 15, s: 4, hold: ['KeyW'] });
  check(side.left > 0.99 && edge.left > 0.96 && side.thumps + edge.thumps < 3 && side.lean > 0.05 && side.lean < 0.16, '   60 m with two wheels on the sidewalk, and with one on its very edge', `${pc(side.left)}, ${pc(edge.left)}, it leans by ${(side.lean / DEG).toFixed(1)} degrees`);
}
check(cost.sedanA < cost.suvA && cost.suvA < cost.bus, 'small wheels pay more than large ones', `sedan ${(cost.sedanA * 100).toFixed(1)}, SUV ${(cost.suvA * 100).toFixed(1)}, bus ${(cost.bus * 100).toFixed(1)} %`);
take('sedanA');
{ const r = both({ say: 'median', ground: (x, z) => (z < -12 && z > -14 ? 0 : ROAD), v: 15, s: 1.7, hold: ['KeyW'] }); check(r.left > 0.9 && !r.why, 'over a median, up and off again', pc(r.left)); }
{ const r = drive({ ground: (x, z) => (z > 6 ? 0 : ROAD), v: -4, s: 4, hold: ['KeyS'] }); check(r.low > 3.5 && r.z > 12, 'backwards up a kerb', `never under ${r.low.toFixed(1)} m/s`); }
{ const r = drive({ ground: (x, z) => (z < -2.5 ? 0 : ROAD), v: 0, s: 3.5, hold: ['KeyW'] }), q = drive({ ground: (x, z) => (z < -2 ? 0 : ROAD), v: 1, s: 1.5, hold: ['KeyW'] }); check(r.z < -12 && q.z < -4, 'from standing before it, and at a walk', `${(-r.z).toFixed(0)} m in 3.5 s`); }
console.log('the body');
{ const slow = drive({ ground: up, v: 8, s: 3, hold: [] }), fast = drive({ ground: up, v: 28, s: 1.6, hold: ['KeyW', 'ShiftLeft'] }); check(slow.hop === 0 && fast.hop > 0.03 && fast.hop < 0.15 && fast.air < 0.6, 'fast it leaves the ground for an instant', `${(fast.hop * 100).toFixed(0)} cm, ${fast.air.toFixed(2)} s`); check(slow.dip > 0.015 && fast.dip > 0.03 && fast.dip < 0.0899 && slow.rest < 0.02 && fast.rest < 0.03, 'it tips on its springs and comes to rest', `${(slow.dip / DEG).toFixed(1)} and ${(fast.dip / DEG).toFixed(1)} degrees`); }
{ const o = { v: 15, h: 0.3, s: 1.6, hold: ['KeyW', 'KeyA', 'ShiftLeft'], ground: up, say: 'drift' }, r = both(o); check(r.left > 0.9 && r.tail > 0.85 * r.flat.tail && r.drift > 0.8 * r.flat.drift, 'a drift goes on over it', `${pc(r.left)}, the tail ${(r.drift / DEG).toFixed(0)} degrees out, without a kerb ${(r.flat.drift / DEG).toFixed(0)}`); }
{ const spin = (ground) => { let t = 0, last = 0; const r = drive({ ground, v: 0, s: 4, hold: ['KeyW', 'KeyS', 'KeyA'], each: () => { t += Math.atan2(Math.sin(mine.h - last), Math.cos(mine.h - last)); last = mine.h; } }); r.turned = t / DEG; return r; }, a = spin((x) => (x > 1.6 ? 0 : ROAD)), b = spin(() => ROAD); check(a.turned > 0.75 * b.turned && !a.why, 'a burnout swings its tail up a kerb and on', `${a.turned.toFixed(0)} degrees, without one ${b.turned.toFixed(0)}`); }
console.log('from picture to picture');
for (const [what, o] of [['squarely at 20', { ground: up, v: 20, s: 1.2, hold: ['KeyW', 'ShiftLeft'] }], ['aslant at 12', { ground: up, v: 12, h: 60 * DEG, s: 3, hold: ['KeyW'] }], ['along the edge', { ground: (x, z) => (x > 0.8 + 0.05 * Math.sin(z * 2.1) ? 0 : ROAD), v: 15, s: 3, hold: ['KeyW'] }]]) { const [a, b, c] = [20, 60, 144].map((hz) => drive({ ...o, hz })), dv = Math.max(Math.abs(a.v - b.v), Math.abs(c.v - b.v)), dz = Math.max(Math.hypot(a.x - b.x, a.z - b.z), Math.hypot(c.x - b.x, c.z - b.z)); check(dv < 0.3 && dz < 0.6 && b.rise < 0.06, `${what}: the same at 20, 60 and 144 a second`, `${dv.toFixed(2)} m/s, ${dz.toFixed(2)} m beside each other; it rises ${(b.rise * 100).toFixed(1)} cm a picture at most`); }
console.log('what stops a car still does');
for (const [what, ground] of [['a ledge of 30 cm', (x, z) => (z < KERB ? 0.15 : ROAD)], ['a drop of half a metre', (x, z) => (z < KERB ? ROAD - 0.5 : ROAD)], ['a bank as steep as a stair', (x, z) => ROAD + Math.max(0, Math.ceil((KERB - z) / 0.3)) * 0.17]]) { const r = [3, 12, 30].map((v) => drive({ ground, v, s: 16 / v + 2, hold: ['KeyW', 'ShiftLeft'] })); check(r.every((q) => q.z > KERB && q.low < 0.5), what, `its middle ${r.map((q) => (q.z - KERB).toFixed(1)).join(', ')} m before it`); }
{ stair = (x, z) => (z < KERB ? 0.15 : 0); const r = [3, 12, 30].map((v) => drive({ ground: () => ROAD, v, s: 16 / v + 2, hold: ['KeyW', 'ShiftLeft'] })); stair = () => 0; check(r.every((q) => q.z > KERB + mine.hl - 0.2), 'the steps of a house'); }
{ wall = KERB; const r = [3, 12, 30].map((v) => drive({ ground: (x, z) => (z < KERB + 4 ? 0 : ROAD), v, s: 16 / v + 2, hold: ['KeyW', 'ShiftLeft'] })); wall = -Infinity; check(r.every((q) => q.z > KERB + mine.hl - 0.15), 'a wall behind a kerb', `its bumper ${r.map((q) => ((q.z - KERB - mine.hl) * 100).toFixed(0)).join(', ')} cm before it`); }
console.log(bad ? `kerbs: ${bad} FAILED` : 'kerbs: all good'); process.exit(bad ? 1 : 0);
