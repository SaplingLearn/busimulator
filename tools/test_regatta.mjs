// The boat race (src/regatta.js, src/happenings/boatrace.js): eight boats down the basin and through the arch, each at its own pace, clear of each
// other, of the banks and of the player's boat; only on its days.   node --expose-gc tools/test_regatta.mjs
import fs from 'node:fs';
import { buildCollision, decodeGlbSegments } from '../src/collision.js';
import { buildRoadnet } from '../src/roadnet.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { createSurface } from '../src/surface.js';
import { markDecks } from '../src/streets/decks.js';
import { planRiverBridges } from '../src/streets/river-bridges.js';
import { applyStreetRecords } from '../src/street-records.js';
import { edge } from '../src/world-edge.js';
import { FLEET, LONG, RACE, RACE_TIME, ROW, boatAt, createRegatta, nearest } from '../src/regatta.js';
import { BOAT, COURSE, createRowing } from '../src/rowing.js';
import { boat as hull } from '../src/streets/river.js';
import boatrace from '../src/happenings/boatrace.js';

const J = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
let bad = 0; const check = (ok, name, note = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${name}${note ? `  (${note})` : ''}`); if (!ok) bad++; };
let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const data = applyStreetRecords(J('ground.json'), J('street-records.json')), river = J('river.json'), net = buildRoadnet(J('roadnet.json'));
const buf = fs.readFileSync(new URL('../public/data/collision-glb-segments.bin', import.meta.url));
const collision = buildCollision({ models: J('building-models.json'), footprints: J('building-footprints.json'), river, glbSegments: decodeGlbSegments(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length)).segments });
collision.setBounds(data.bounds); markDecks(data);
const surface = createSurface({ ground: data, layout: buildTransitLayout(data), net, collision }), { water } = planRiverBridges({ data, river, surface, collision, net });
const N = RACE.pace.length, hyp = Math.hypot, turnOf = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** m between two boats, given their middles, ways and halves. */
const gap = (a, ha, b, hb) => { let d = Infinity; for (let p = -1; p <= 1; p += 0.25) for (let q = -1; q <= 1; q += 0.25) d = Math.min(d, hyp(a.x + Math.cos(a.a) * p * ha - b.x - Math.cos(b.a) * q * hb, a.z + Math.sin(a.a) * p * ha - b.z - Math.sin(b.a) * q * hb)); return d; };

// ---- the race by itself ----
{
  const B = Array.from({ length: N }, () => ({})), was = B.map(() => ({ on: -1 })); let near = Infinity, bank = Infinity, fast = 0, turn = 0, lane = Infinity; const order = [];
  for (let t = 0; t < RACE_TIME + 1; t += 0.1) {
    for (let i = 0; i < N; i++) {
      const b = boatAt(i, t, B[i]), w = was[i]; if (b.on === 2) { if (w.on === 1) order.push(i); w.on = 2; continue; }
      bank = Math.min(bank, water.shoreAt(b.x, b.z)); if (w.on >= 0) { fast = Math.max(fast, hyp(b.x - w.x, b.z - w.z) / 0.1); turn = Math.max(turn, turnOf(b.a, w.a) / 0.1); }
      const u = (b.x - COURSE.x) * COURSE.dx + (b.z - COURSE.z) * COURSE.dz; if (u > -10 && u < COURSE.long + 10) lane = Math.min(lane, Math.abs((b.x - COURSE.x) * COURSE.dz - (b.z - COURSE.z) * COURSE.dx) - COURSE.gate); Object.assign(w, b);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < i; j++) if (B[i].on < 2 && B[j].on < 2) near = Math.min(near, gap(B[i], RACE.half, B[j], RACE.half));
  }
  check(N === 8 && RACE.pace.every((v) => v >= 4.2 && v <= 5.2), 'eight boats, each at its own pace'); check(order.length === N && order.some((v, k) => v !== k), 'they come in, some past others', order.map((i) => i + 1).join(' '));
  check(near > 3, 'never into each other', `${near.toFixed(1)} m`); check(bank > 8, 'nor near a bank', `${bank.toFixed(1)} m`); check(lane > 8, 'nor into the lane of the 400 metres', `${lane.toFixed(0)} m off`);
  check(fast < 5.6 && turn < 0.2, 'without a jump', `${fast.toFixed(1)} m/s, ${turn.toFixed(2)} rad/s`); check(Math.abs(LONG - 1192) < 5 && ROW.length === 7, 'the whole way', `${LONG.toFixed(0)} m in ${RACE_TIME.toFixed(0)} s`);
  const a = boatAt(3, 88.8, {}), b = boatAt(3, 88.8, {}); check(JSON.stringify(a) === JSON.stringify(b), 'the same time gives the same picture');
}

// ---- as the game has it: on its days, and round the player's boat ----
const make = () => { let mesh = null; const R = createRowing({ water, edge }), boat = { on: false, get x() { return R.x; }, get z() { return R.z; }, get a() { return R.a; }, get v() { return R.v; }, meet(i, going, x, z, a, half, keep) { const o = R.others[i] ??= {}; o.on = going; o.x = x; o.z = z; o.c = Math.cos(a); o.s = Math.sin(a); o.half = half; o.keep = keep; } };
  const c = { clock: { hours: 13, day: 4, seconds: 0 }, camera: { position: { x: 262, y: 0, z: -156 } }, boat }, G = createRegatta({ add: (m) => { mesh = m; } }, hull); return { G, R, c, boat, mesh: () => mesh, step(dt = 1 / 30) { c.clock.seconds += dt; return G.update(dt, c); } }; };
{
  const w = make(); let any = false; for (const [h, d] of [[13.9, 4], [15, 3], [15, 5], [9, 4], [17.5, 4]]) { w.c.clock.hours = h; w.c.clock.day = d; for (let k = 0; k < 20; k++) any ||= w.step(); }
  check(!any && !w.mesh(), 'on other days and at other hours: nothing, not even its geometry');
  w.c.clock.hours = 14.01; w.c.clock.day = 4; let on = true, seen = 0; for (let k = 0; k < 30 * 100; k++) { w.c.clock.hours += 1 / 1800; on &&= w.step(); seen ||= w.mesh().visible ? k / 30 : 0; } check(on && seen > 0, 'on a race day at two it begins', `the first one is seen from the landing after ${seen.toFixed(0)} s`);
  const tris = w.mesh().geometry.attributes.position.count / 3; check(tris < 5000, 'one draw call', `${tris} triangles`); check(w.G.wake.on === (Math.min(...FLEET.map((b) => (b.on === 1 ? hyp(b.x - 262, b.z + 156) : 999))) < 170), 'whoever is near has a wake');
  check([...w.mesh().geometry.attributes.position.array, ...w.mesh().geometry.attributes.normal.array].every(Number.isFinite), 'all its corners are somewhere');
  w.c.clock.hours = 18; let left = 0; while (w.step() && left < 600 * 30) left++; check(left > 30 && left < 400 * 30 && !RACE.now.on && !w.mesh().visible && nearest(0, -270) === Infinity, 'it is rowed to its end, and then they are gone', `${(left / 30).toFixed(0)} s`);
}
{ // somebody who gets in their way with all they have
  let near = Infinity, side = 0, rel = 0, spent = 0, n = 0; const was = FLEET.map(() => ({ x: NaN, z: 0 }));
  for (let ride = 0; ride < 14; ride++) {
    const w = make(), t0 = [40, 90, 140, 200][ride % 4], still = ride % 3 === 0; w.c.clock.hours = 15; const o = {}; w.step(); RACE.now.t = t0; boatAt(ride % N, t0, o); if (o.on !== 1) boatAt(2, t0, o);
    w.R.start(o.x + Math.cos(o.a) * 45, o.z + Math.sin(o.a) * 45, o.a + rnd() * 6); w.boat.on = true; const want = { pull: 0, turn: 0, hard: false }; for (const q of was) q.x = NaN;
    for (let k = 0; k < 60 * 90; k++) {
      if (!still && k % 90 === 0) { let t = null; for (const b of FLEET) if (b.on === 1 && (!t || hyp(b.x - w.R.x, b.z - w.R.z) < hyp(t.x - w.R.x, t.z - w.R.z))) t = b; const to = t ? Math.atan2(t.z + Math.sin(t.a) * 15 - w.R.z, t.x + Math.cos(t.a) * 15 - w.R.x) : 0, off = Math.atan2(Math.sin(to - w.R.a), Math.cos(to - w.R.a)); want.pull = rnd() < 0.85 ? 1 : -1; want.turn = Math.max(-1, Math.min(1, off * 2)); want.hard = rnd() < 0.5; }
      w.R.step(1 / 60, want); const s = performance.now(); w.c.clock.seconds += 1 / 60; w.G.update(1 / 60, w.c); spent += performance.now() - s; n++; const me = { x: w.R.x + Math.cos(w.R.a) * (BOAT.bow + BOAT.stern) / 2, z: w.R.z + Math.sin(w.R.a) * (BOAT.bow + BOAT.stern) / 2, a: w.R.a };
      FLEET.forEach((b, i) => { if (b.on !== 1) { was[i].x = NaN; return; } if (Math.abs(b.x - me.x) < 20 && k > 60) { const d = gap(b, RACE.half, me, 2.75); if (d < near) near = d; } const p = was[i]; if (Number.isFinite(p.x)) rel = Math.max(rel, hyp(b.x - p.x, b.z - p.z) * 60); p.x = b.x; p.z = b.z; side = Math.max(side, water.shoreAt(b.x, b.z) < 5 ? 1 : 0); });
    }
    w.boat.on = false; w.c.clock.day = 5; w.c.clock.hours = 10; w.step();
  }
  check(near > 1.6, 'nobody runs into the player, not even when chased', `${near.toFixed(1)} m between the middles of the hulls at the least`); check(!side && rel < 7.5, 'and going round him they stay on the water, without a jump', `${rel.toFixed(1)} m/s at most`);
  check(spent / n < 0.35, 'it costs little', `${((spent / n) * 1000).toFixed(0)} µs a picture`);
}
{ // broken off while its boats are in sight, and the next one seen from the start only: nobody lies where the last race left him
  const w = make(), each = () => w.mesh().geometry.attributes.position.array.length / N, drawn = (i) => { const a = w.mesh().geometry.attributes.position.array; let x = 0, n = 0; for (let k = i * each(); k < (i + 1) * each(); k += 3) if (a[k]) { x += a[k]; n++; } return n ? x / n : null; };
  w.c.camera.position.x = 300; w.c.camera.position.z = -170; w.c.culling = { sphereVisible: () => true }; w.c.clock.hours = 14; for (let k = 0; k < 30 * 110; k++) w.step(); const before = RACE.pace.filter((_, i) => drawn(i) !== null).length;
  w.c.clock.hours = 9; for (let k = 0; k < 30; k++) w.step(); const gone = !w.mesh().visible; w.c.clock.hours = 14; w.c.culling.sphereVisible = (x) => x > 640; let off = 0, seen = 0; for (let k = 0; k < 30 * 40; k++) { w.step(); if (k % 30 === 0 && w.mesh().visible) FLEET.forEach((b, i) => { const x = drawn(i); if (x === null) return; seen++; off = Math.max(off, Math.abs(x - b.x)); }); }
  check(before > 3 && gone && seen > 20 && off < 8, 'broken off and begun anew, each boat is drawn where it is, and nowhere else', `${before} were in sight, then at most ${off.toFixed(1)} m off`); w.c.clock.hours = 9; w.step();
}
{ // memory
  const w = make(); w.c.clock.hours = 15; for (let k = 0; k < 3000; k++) w.step(); globalThis.gc?.(); const m = process.memoryUsage().heapUsed; for (let k = 0; k < 6000; k++) w.step(); const used = (process.memoryUsage().heapUsed - m) / 6000; if (globalThis.gc) check(used < 1200, 'and next to no memory', `${used.toFixed(0)} bytes a picture`);
}
// ---- the people at the landing ----
check([0, 1, 2, 3, 4, 5, 6].filter((d) => boatrace.open(15, d)).join() === '4' && !boatrace.open(13.9, 4) && !boatrace.open(17, 4), 'people stand at the wall while it is on');
{ const said = []; const out = { person: (i, x, z, h, pose) => (said[i] = pose), prop() {} }; RACE.now.on = false; boatrace.step(0, out); const quiet = said.join(); RACE.now.on = true; Object.assign(FLEET[0], { on: 1, x: 275, z: -240 }); boatrace.step(0, out); RACE.now.on = false; check(!quiet.includes('clap') && said.filter((p) => p === 'clap').length >= 3, 'and clap when a boat goes by'); }
console.log(bad ? `${bad} check(s) FAILED` : 'all race checks passed'); process.exit(bad ? 1 : 0);
