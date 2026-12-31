// Traffic and people away from the main thread (src/life.js, src/life-core.js, src/life-worker.js; docs/worker.md).
// Plain node, no browser: the worker's own file runs here behind a stand-in for the Worker whose messages
// take their time, and pictures are "drawn" at several rates.
//
//   node tools/test_life.mjs [seconds per rate, default 20]
//
// Fails on:
//   1. streets that stay empty at the start, or after a jump to another place
//   2. a vehicle, walker or cyclist that moves farther between two pictures than its speed allows, and not
//      because the simulation itself set it over in one step (it does so now and then: counted, not failed)
//   3. a vehicle or walker that appears or vanishes in the camera's sight while the camera turns, and not beside a
//      bus or a train: there people get on and off (counted, not failed)
//   4. a walker who walks into a moving vehicle, as shown on the screen
//   5. steps that are not there in time at a steady rate
//   6. a player who does not get out of the way of what is shown, or a car that drives through him
//   7. a worker that is used where it must not be (?worker=0, ?t=, ?seed=), or that breaks without being replaced
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { buildCollision, BAKED_SEGMENTS_PATH, decodeGlbSegments } from '../src/collision.js';
import { toWorld } from '../src/frame.js';
import { createClock } from '../src/clock.js';
import { createLife, startLife } from '../src/life.js';
import { createTrainBoxes, createVehicleBodies, readFrame, timeOf } from '../src/life-core.js';
import { createObstacles, KIND } from '../src/obstacles.js';
import { buildRoadnet } from '../src/roadnet.js';
import { joinLanes } from '../src/beyond-ways.js';
import { applyStreetRecords } from '../src/street-records.js';
import { DEEP } from '../src/streets/cutting.js';
import { createDecks, markDecks } from '../src/streets/decks.js';
import { ARTIC, ARTIC_FRONT, BUS, trainBoxes } from '../src/traffic-sim.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { trainsAt } from '../src/transit-schedule.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), SECONDS = Number(process.argv[2]) || 20;
const read = (rel) => fs.readFileSync(path.join(ROOT, 'public', rel)), json = (rel) => JSON.parse(read(rel));
let failures = 0;
const check = (ok, label, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`); if (!ok) failures++; };

// ---- the main side's world, as much of it as src/life.js asks for -------------------------------------------
const data = applyStreetRecords(json('data/ground.json'), json('data/street-records.json'));
markDecks(data);
const raw = json('data/roadnet.json'); joinLanes(raw, json('data/beyond.json')); // as the game does
const net = buildRoadnet(raw), layout = buildTransitLayout(data);
const collision = buildCollision({ models: json('data/building-models.json'), footprints: json('data/building-footprints.json'), river: json('data/river.json'), glbSegments: decodeGlbSegments(read(BAKED_SEGMENTS_PATH)).segments });
collision.setBounds(data.bounds); collision.addWalls(layout.walls, 'transit');
const place = (lng, lat) => { const [x, z] = toWorld(lng, lat); return new THREE.Vector3(x, 0, z); };
const KENMORE = place(-71.0955, 42.34885), PLAZA = place(-71.1062, 42.34992);
const params = (q) => new URLSearchParams(q);
const camera = new THREE.PerspectiveCamera(65, 16 / 9, 0.1, 2000), M = new THREE.Matrix4();
const ctx = {
  params: params(''), roadnet: net, collision, transit: { layout, walls: layout.walls }, ground: { data }, obstacles: createObstacles(), player: { position: new THREE.Vector3() },
  clock: { seconds: 1770000000, hours: 13 }, focus: new THREE.Vector3(), camera, frustum: new THREE.Frustum(), culling: { tunables: { occlusion: false } },
};
let yaw = 0;
function aim() {
  camera.position.copy(ctx.focus).setY(1.7); camera.rotation.set(0, yaw, 0); camera.updateMatrixWorld();
  ctx.frustum.setFromProjectionMatrix(M.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
}

// ---- a stand-in for the Worker: src/life-worker.js in this very thread, every message `lag` s late -------------
const post = []; let now = 0, lag = 0.004;
const port = {
  postMessage(m, t) { post.push({ at: now + lag, to: 'worker', m: structuredClone(m, { transfer: t ?? [] }) }); },
  terminate() { port.dead = true; }, onmessage: null, onerror: null,
};
const steps = { car: new Map(), walker: new Map(), bike: new Map() }, own = new Map(); // who was set over by the simulation itself, when and how far
let stepN = 0;
function noteStep(F) {
  stepN++;
  const T = timeOf(F), note = (kind, id, x, z, v) => {
    const b = steps[kind].get(id);
    // a bike has no name but its slot: one that was empty for a step has somebody else in it, though no picture may have shown it empty
    if (b && (b[3] < stepN - 1 ? kind === 'bike' : Math.hypot(x - b[0], z - b[1]) > Math.max(v, b[2]) * (T - b[4]) * 1.3 + 0.15)) { const k = `${kind} ${id}`; own.set(k, [...own.get(k) ?? [], [T, Math.hypot(x - b[0], z - b[1])]]); }
    steps[kind].set(id, [x, z, v, stepN, T]);
  };
  readFrame(F, (f, o) => note('car', f[o + 1], f[o + 2], f[o + 3], f[o + 5]), (f, o) => note('walker', f[o] * 65536 + f[o + 1], f[o + 2], f[o + 4], f[o + 6]), (f, o) => note('bike', f[o], f[o + 1], f[o + 2], f[o + 4]));
}
globalThis.self = { postMessage(m, t) { for (const f of m.frames ?? []) noteStep(f); post.push({ at: now + lag, to: 'main', m: structuredClone(m, { transfer: t ?? [] }) }); } };
globalThis.fetch = async (url) => { const f = path.join(ROOT, 'public', String(url)); return fs.existsSync(f) ? new Response(fs.readFileSync(f)) : new Response('', { status: 404 }); };
await import('../src/life-worker.js');
const turnOver = () => new Promise((ok) => setImmediate(ok));
async function deliver() {
  for (let k = 0; k < post.length;) {
    if (post[k].at > now) { k++; continue; }
    const [{ to, m }] = post.splice(k, 1);
    if (to === 'main') port.onmessage({ data: m }); else { self.onmessage({ data: m }); await turnOver(); }
  }
}

const life = createLife(port, ctx, { base: '', baked: [] }); // nothing baked: the worker works it all out
const parked = { n: 1, x: Float32Array.of(KENMORE.x + 500), z: Float32Array.of(0), h: new Float32Array(1), hl: Float32Array.of(2.3), hw: Float32Array.of(0.9) };
life.parked(parked);
// the first question; its answer comes when the worker has built its world
ctx.focus.copy(KENMORE); ctx.player.position.copy(KENMORE); aim(); life.update();
for (let k = 0; k < 3000 && !post.some((p) => p.to === 'main'); k++) { now += lag; await deliver(); await new Promise((ok) => setTimeout(ok, 10)); }

const decks = createDecks(data), bodies = createVehicleBodies({ net, decks }), trains = createTrainBoxes(), out = { x: 0, z: 0, hit: -1 };
/** One picture, `dt` seconds after the last. */
async function picture(dt) {
  now += dt; ctx.clock.seconds += dt;
  await deliver();
  aim(); life.update();
  const ob = ctx.obstacles; ob.swap();
  trainBoxes(trainsAt(ctx.clock.seconds), layout, trains); bodies.add(ob, life.cars, trains, parked, ctx.focus.x, ctx.focus.z); life.people.writeObstacles(ob, KIND.person, KIND.bike);
}
async function fill(name) {
  let t = 0; const f = life.fills;
  while (t < 5 && (life.fills === f || life.cars.count === 0)) { await picture(1 / 60); t += 1 / 60; }
  const near = (n, xs, zs, on) => { let k = 0; for (let q = 0; q < n; q++) { const i = on ? on(q) : q; if (i >= 0 && Math.hypot(xs[i] - ctx.focus.x, zs[i] - ctx.focus.z) < 220) k++; } return k; };
  const c = life.cars, p = life.people, cars = near(c.count, c.x, c.z, (q) => c.act[q]), walkers = near(p.N, p.x, p.z, (i) => (p.state[i] ? i : -1));
  check(cars > 15 && walkers > 60, `${name}: the streets are full`, `${cars} vehicles, ${walkers} walkers within 220 m`);
}
await fill('start, Kenmore Square');

// ---- pictures at several rates, the camera turning all the time -----------------------------------------------
const sphere = new THREE.Sphere();
const inSight = (x, y, z, r, most) => { if (Math.hypot(x - camera.position.x, z - camera.position.z) > most) return false; sphere.center.set(x, y, z); sphere.radius = r; return ctx.frustum.intersectsSphere(sphere); };
/** Beside a bus or a train? There the simulation lets people in and out at the doors. */
const beside = (x, z, bx, bz, h, hl, hw) => { const dx = x - bx, dz = z - bz, s = Math.sin(h), k = Math.cos(h); return Math.abs(dx * s + dz * k) < hl + DOOR && Math.abs(dx * k - dz * s) < hw + DOOR; };
const DOOR = 1.5; // m
function atDoors(x, z) {
  const c = life.cars;
  for (let q = 0; q < c.count; q++) { const i = c.act[q]; if (c.type[i] >= BUS && beside(x, z, c.x[i], c.z[i], c.heading[i], c.len[i] / 2, c.wid[i] / 2)) return true; }
  for (let k = 0; k < trains.count; k++) { const b = trains[k]; if (beside(x, z, b.x, b.z, b.heading, b.hl, b.hw)) return true; }
  return false;
}
const SIDEWAYS = 1.6; // m/s: pulling out, stepping aside, taking a place in a queue: not in anybody's `speed`
function watch() {
  const c = life.cars, p = life.people, was = { car: new Map(), walker: new Map(), bike: new Map() }, seen = { jumps: [], pops: [], hits: 0, n: 0, own: [], boarded: 0 };
  const pop = (kind, a, text) => { if (kind === 'car' && a[5] <= DEEP && !decks.cut.open(a[0], a[1])) return; /* (down in the cutting, a deck over it) */ if (kind === 'walker' && atDoors(a[0], a[1])) seen.boarded++; else seen.pops.push(text); };
  let behind = 0; // s: how late the picture before was
  return {
    seen,
    look(dt) {
      const is = { car: new Map(), walker: new Map(), bike: new Map() };
      for (let q = 0; q < c.count; q++) { const i = c.act[q]; is.car.set(c.serial[i], [c.x[i], c.z[i], c.speed[i], c.heading[i], c.len[i], net.lanes[c.lane[i]].layer, c.lane[i]]); }
      for (let i = 0; i < p.N; i++) if (p.state[i]) is.walker.set(i * 65536 + p.look[i], [p.x[i], p.z[i], p.speed[i], p.hd[i], 0]);
      for (let i = 0; i < p.NB; i++) if (p.bAlive[i]) is.bike.set(i, [p.bx[i], p.bz[i], p.bv[i], p.bh[i], 0]);
      for (const kind of ['car', 'walker', 'bike']) {
        for (const [id, a] of is[kind]) {
          const b = was[kind].get(id); seen.n++;
          const far = b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0, may = (Math.max(a[2], b?.[2] ?? 0) + SIDEWAYS) * (dt + behind + 0.04) * 1.3 + 0.05;
          const then = own.get(`${kind} ${id}`)?.filter(([T]) => T > ctx.clock.seconds - dt - behind - 0.134 && T < ctx.clock.seconds + 0.034) ?? [], set = then.find(([, m]) => far < may + m) ?? (kind === 'bike' && far < may + then.reduce((s, [, m]) => s + m, 0) ? then[0] : undefined) /* (two new riders in one slot, one after the other) */, excused = !!set; // in the time that went by between the two pictures (up to 0.1 s of it was guessed)
          if (b && far > may && excused) seen.own.push(`${kind} ${id} ${set[1].toFixed(1)} m`); else if (b && far > may) seen.jumps.push(`${kind} ${id}: ${far.toFixed(2)} m in ${(dt * 1000).toFixed(0)} ms at ${a[2].toFixed(1)} m/s (${b[0].toFixed(1)}, ${b[1].toFixed(1)} to ${a[0].toFixed(1)}, ${a[1].toFixed(1)}${kind === 'car' ? `, lane ${b[6]} to ${a[6]}, heading ${b[3].toFixed(2)} to ${a[3].toFixed(2)}` : ''})`);
          if (!b && was[kind].size && kind !== 'bike' && inSight(a[0], 1, a[1], 0.3, kind === 'car' ? 180 : 140)) pop(kind, a, `${kind} ${id} appears at ${Math.hypot(a[0] - camera.position.x, a[1] - camera.position.z).toFixed(0)} m`);
        }
        for (const [id, b] of was[kind]) if (kind !== 'bike' && !is[kind].has(id) && inSight(b[0], 1, b[1], 0.3, kind === 'car' ? 180 : 140)) pop(kind, b, `${kind} ${id} vanishes at ${Math.hypot(b[0] - camera.position.x, b[1] - camera.position.z).toFixed(0)} m (${b[0].toFixed(0)}, ${b[1].toFixed(0)}${kind === 'car' ? `, lane ${b[6]}` : ''})`);
        was[kind] = is[kind];
      }
      behind = life.behind;
      // walking into the body of something that moves
      for (let i = 0; i < p.N; i++) if (p.state[i] && p.speed[i] > 0.3) for (let q = 0; q < c.count; q++) {
        const j = c.act[q]; if (c.speed[j] < 0.5 || c.type[j] === ARTIC || bodies.underDeck(c, j)) continue;
        const dx = p.x[i] - c.x[j], dz = p.z[i] - c.z[j], s = Math.sin(c.heading[j]), k = Math.cos(c.heading[j]);
        if (Math.abs(dx * s + dz * k) < c.len[j] / 2 && Math.abs(dx * k - dz * s) < c.wid[j] / 2) seen.hits++;
      }
    },
  };
}
let st = 12345; const rnd = () => ((st = (st * 16807) % 2147483647) / 2147483647);
for (const [name, rate, late] of [['60 a second', () => 1 / 60, 0.004], ['20 a second, slow answers', () => 1 / 20, 0.03], ['uneven, now and then 0.2 s', () => (rnd() < 0.01 ? 0.2 : 0.012 + rnd() * 0.02), 0.012]]) {
  lag = late;
  for (let k = 0; k < 40; k++) await picture(rate());
  const w = watch(), starved = life.starved; let n = 0;
  for (let t = 0; t < SECONDS;) { const dt = rate(); yaw += dt * 1.6 * (1 + Math.sin(t)); await picture(dt); w.look(dt); t += dt; n++; }
  console.log(`${name}: ${n} pictures, ${life.cars.count} vehicles, ${life.people.alive} walkers, ${life.people.cyclists} cyclists, ${(life.ahead * 1000).toFixed(0)} ms ahead`);
  check(w.seen.n > 1000 && !w.seen.jumps.length, 'nobody jumps', w.seen.jumps.length ? w.seen.jumps.slice(0, 3).join('; ') : `${w.seen.own.filter((s) => s.startsWith('bike')).length} new cyclists; set over by the simulation itself: ${[...new Set(w.seen.own.filter((s) => !s.startsWith('bike')))].join(', ') || 'nobody'}`);
  check(!w.seen.pops.length, 'nobody appears or vanishes in sight', w.seen.pops.slice(0, 4).join('; ') || `${w.seen.boarded} got on or off beside a bus or train`);
  check(!w.seen.hits, 'nobody walks into a moving vehicle', w.seen.hits ? `${w.seen.hits} pictures` : '');
  check(life.starved - starved <= (name.startsWith('uneven') ? n * 0.04 : 2), 'the steps are there in time', `${life.starved - starved} of ${n} pictures without`);
}

// ---- a jump ------------------------------------------------------------------------------------------------------
lag = 0.004; ctx.focus.copy(PLAZA); ctx.player.position.copy(PLAZA);
await fill('after a jump to the plaza');

// ---- the player on a street: whoever comes stops for him, and what is shown pushes him out ---------------------
{
  const c = life.cars, P = ctx.player.position, tried = new Set(); let nearest = Infinity, came = 0;
  for (let round = 0; round < 8 && came < 3; round++) {
    let best = -1, d = Infinity;
    for (let q = 0; q < c.count; q++) { const i = c.act[q], e = Math.hypot(c.x[i] - PLAZA.x, c.z[i] - PLAZA.z); if (c.speed[i] > 6 && c.type[i] !== ARTIC && net.lanes[c.lane[i]].layer > DEEP && !tried.has(c.serial[i]) && !bodies.underDeck(c, i) && e < d) { d = e; best = i; } }
    if (best < 0) { await picture(1 / 60); continue; }
    const id = c.serial[best], h = c.heading[best]; tried.add(id);
    P.set(c.x[best] - Math.sin(h) * 30, 0, c.z[best] - Math.cos(h) * 30); ctx.focus.copy(P);
    let near = Infinity;
    for (let k = 0; k < 60 * 7 && c.serial[best] === id; k++) {
      await picture(1 / 60);
      const dx = P.x - c.x[best], dz = P.z - c.z[best], s = Math.sin(c.heading[best]), q = Math.cos(c.heading[best]);
      if (Math.abs(dx * q - dz * s) < c.wid[best] / 2 + 0.35) near = Math.min(near, Math.abs(dx * s + dz * q) - c.len[best] / 2 - 0.35); // he stands in its way
    }
    if (near < 10) came++;
    nearest = Math.min(nearest, near);
  }
  check(came > 0 && nearest > 0, 'cars stop for the player', `${came} came up to him, nearest ${nearest.toFixed(1)} m`);
  ctx.obstacles.swap();
  const i = Array.from(c.act.slice(0, c.count)).find((k) => net.lanes[c.lane[k]].layer > DEEP && !bodies.underDeck(c, k)), x = c.x[i], z = c.z[i]; // (not one down in the cutting)
  ctx.obstacles.swap(); bodies.add(ctx.obstacles, c, trains, parked, x, z); ctx.obstacles.swap();
  ctx.obstacles.pushOut(x + 0.2, z, 0.35, out, KIND.player);
  const s = Math.sin(c.heading[i]), q = Math.cos(c.heading[i]), dx = out.x - x, dz = out.z - z, half = (c.type[i] === ARTIC ? ARTIC_FRONT : c.len[i]) / 2;
  check(out.hit >= 0 && (Math.abs(dx * s + dz * q) > half + 0.3 || Math.abs(dx * q - dz * s) > c.wid[i] / 2 + 0.3), 'the player is moved out of a car where it is shown');
}

// ---- somebody knocked over (src/falls.js): the simulation hears of it, he lies where the fall ended, and goes on --------
{
  const p = life.people, c = life.cars, hyp = Math.hypot; for (let k = 0; k < 60; k++) await picture(1 / 60);
  let i = -1; for (let k = 0; k < p.N && i < 0; k++) if (p.state[k] === 1 && p.speed[k] > 0.8 && hyp(p.x[k] - ctx.focus.x, p.z[k] - ctx.focus.z) < 60) i = k; // walks
  const who = p.look[i], x = p.x[i] + 1, z = p.z[i]; p.fell(i, who, x, z, 1, 2); let off = 0, on = 0; for (let k = 0; k < 110; k++) { await picture(1 / 60); if (k > 20) off = Math.max(off, hyp(p.x[i] - x, p.z[i] - z)); }
  for (let k = 0; k < 480 && p.look[i] === who && p.state[i]; k++) { await picture(1 / 60); on = Math.max(on, hyp(p.x[i] - x, p.z[i] - z)); if (on > 1.5) break; }
  check(i >= 0 && off < 0.05 && on > 1.5, 'who has been knocked over lies there and walks on afterwards', `${off.toFixed(2)} m off, then ${on.toFixed(1)} m on`);
  const b = Array.from(p.bAlive).findIndex((v, k) => v && p.bv[k] > 1.5); let lay = null; if (b >= 0) { p.fell(p.N + b, 0, 0, 0, 0, 2); for (let k = 0; k < 90; k++) { await picture(1 / 60); if (k === 45) lay = [p.bx[b], p.bz[b]]; } }
  check(b >= 0 && hyp(p.bx[b] - lay[0], p.bz[b] - lay[1]) < 0.05, 'and a cyclist');
  // on a lane, 25 m before a car: it waits, then drives on
  let q = -1, d = 1e9; for (let k = 0; k < c.count; k++) { const j = c.act[k], e = hyp(c.x[j] - ctx.focus.x, c.z[j] - ctx.focus.z); if (c.speed[j] > 6 && c.type[j] !== ARTIC && net.lanes[c.lane[j]].layer > DEEP && net.lanes[c.lane[j]].length - c.s?.[j] !== 0 && e < d) { d = e; q = j; } }
  const id = c.serial[q], h = c.heading[q], fx = c.x[q] - Math.sin(h) * 25, fz = c.z[q] - Math.cos(h) * 25; let j = -1; for (let k = 0; k < p.N && j < 0; k++) if (k !== i && p.state[k] === 1 && p.speed[k] > 0.8) j = k;
  p.fell(j, p.look[j], fx, fz, 0, 5); let near = 99; for (let k = 0; k < 280 && c.serial[q] === id; k++) { await picture(1 / 60); const dx = fx - c.x[q], dz = fz - c.z[q], s = Math.sin(c.heading[q]), t = Math.cos(c.heading[q]); if (Math.abs(dx * t - dz * s) < c.wid[q] / 2) near = Math.min(near, Math.abs(dx * s + dz * t) - c.len[q] / 2); }
  check(near > 0, 'a car waits for who lies before it', near === 99 ? 'it went another way' : `${near.toFixed(1)} m before him`);
}

// ---- how many: said for the first time when the streets are full already ------------------------------------------
{
  const p = life.people, fills = life.fills, sent = []; const postMessage = port.postMessage;
  port.postMessage = (m, t) => { if (m.share) sent.push(JSON.stringify(m.share)); postMessage(m, t); };
  life.cars.setShare(0.7); life.cars.setShare(0.7); p.setShare(0.7);
  const gone = p.alive === 0 && !p.state.some((s) => s) && life.fills === fills;
  for (let k = 0; k < 120 && life.fills === fills; k++) await picture(1 / 60);
  check(sent.join() === '{"vehicles":0.7},{"people":0.7}' && life.cars.share === 0.7, 'how many there are to be is passed on, once');
  check(gone && life.fills === fills + 1 && p.alive > 20, 'the first time the people start anew', `${p.alive} walkers`);
  const again = life.fills; p.setShare(0.6); for (let k = 0; k < 30; k++) await picture(1 / 60);
  check(life.fills === again && p.alive > 20, 'later on they stay');
  const top = (list) => list.reduce((m, s, i) => (s ? i + 1 : m), 0);
  check(p.used === top(p.state) && p.usedB === top(p.bAlive), 'the slots in use are counted', `${p.used} and ${p.usedB}`);
  port.postMessage = postMessage;
}

// ---- the clock: the world goes on by as much as the player does ------------------------------------------------------
{
  let wall = 1770000000; const at = (q) => createClock(params(q), () => wall), c = at(''), still = at('t=5'), empty = at('t=');
  let gone = 0; for (const dt of [0.016, 0.1, 0.033]) { wall += dt === 0.1 ? 0.8 : dt; c.update(dt); empty.update(dt); gone += dt; } // one picture took 0.8 s: the player walked on by 0.1 s
  check(Math.abs(c.seconds - 1770000000 - gone) < 1e-4 && empty.seconds === c.seconds, 'after a picture that took long nobody is farther on than the player', `${(c.seconds - 1770000000).toFixed(3)} s`);
  still.seconds = 5; still.update(0.1); check(still.seconds === 5, '?t= stands still');
}

// ---- when there is to be no worker, and when it breaks -----------------------------------------------------------
{
  let made = 0; globalThis.location = { href: 'http://localhost/' };
  globalThis.Worker = class { constructor() { made++; } postMessage() {} terminate() {} };
  const start = (q) => { const was = collision.addWalls, l = startLife({ ...ctx, params: params(q) }); collision.addWalls = was; return l; };
  check(['worker=0', 't=5', 'seed=3', 't=5&view=street'].every((q) => start(q) === null) && made === 0, 'no worker with ?worker=0, ?t=, ?seed=');
  check(start('') !== null && start('t=5&worker=1') !== null && made === 2, 'a worker otherwise, and with ?worker=1');
  globalThis.Worker = class { constructor() { throw new Error('not allowed'); } };
  const warn = console.warn; let said = ''; console.warn = (...a) => { said = a.join(' '); };
  check(start('') === null, 'none where the browser refuses it');
  const before = life.cars.count, held = collision.addWalls;
  port.onmessage({ data: { error: 'a test' } }); life.update();
  console.warn = warn;
  check(life.failed && port.dead && !life.empty && before === life.cars.count && collision.addWalls !== held && /a test/.test(said), 'a worker that breaks says so and is left');
}
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
