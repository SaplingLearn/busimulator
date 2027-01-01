// People, cyclists and cars where their ways cross or end (src/life-core.js, both simulations together, plain node):
//   node tools/test_meet.mjs [--seconds 40] [--seed 5] [--site kenmore]
//   1. nobody stands or walks inside a car that is driving and drawn: not on a crosswalk, and not on a bridge that the
//      cars pass under (lane.under, src/streets/decks.js)
//   2. a cyclist whose bikeway ends does not vanish, he rides on in the car lane; and nobody is set over by metres
//   3. no cyclist rides through a car, none waits for ever, and the cars do not come to a stop behind them
//   4. after a leap, when everybody is set down anew, no wheel of a cyclist is in a vehicle or in another cyclist, from
//      the first picture on
//   5. the player stands in a cyclist's way: it stops before him and rides on when he has gone; and a bike that touches him all the
//      same moves him aside, not along
import { landY } from '../src/land.js';
import fs from 'node:fs';
import { buildRoadnet } from '../src/roadnet.js';
import { buildCollision, decodeGlbSegments, BAKED_SEGMENTS_PATH } from '../src/collision.js';
import { buildTransitLayout } from '../src/transit-data.js';
import { createSurface } from '../src/surface.js';
import { createSignals } from '../src/signals.js';
import { buildPlaces } from '../src/people-places.js';
import { applyStreetRecords } from '../src/street-records.js';
import { createDecks, markDecks } from '../src/streets/decks.js';
import { DEEP } from '../src/streets/cutting.js';
import { createObstacles, KIND } from '../src/obstacles.js';
import { createLifeCore, createVehicleBodies, FRAME_LENGTH, IN } from '../src/life-core.js';

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i < 0 ? d : process.argv[i + 1]; };
const SECONDS = +arg('seconds', 40), SEED = +arg('seed', 5), ONLY = arg('site', '');
const read = (f) => JSON.parse(fs.readFileSync(new URL(`../public/data/${f}`, import.meta.url)));
const ground = applyStreetRecords(read('ground.json'), read('street-records.json')); markDecks(ground);
const net = buildRoadnet(read('roadnet.json'));
const collision = buildCollision({ models: read('building-models.json'), footprints: read('building-footprints.json'), river: read('river.json'), glbSegments: decodeGlbSegments(fs.readFileSync(new URL(`../public/${BAKED_SEGMENTS_PATH}`, import.meta.url))).segments });
collision.setBounds(ground.bounds);
const layout = buildTransitLayout(ground); collision.addWalls(layout.walls, 'transit');
const signals = createSignals({ roadnet: net, clock: { seconds: 0 } }), decks = createDecks(ground), surface = createSurface({ ground, layout, net, collision });
const places = buildPlaces({ net, collision, layout, ground, surface, decks }), bodies = createVehicleBodies({ net, decks });

let failed = 0;
const check = (ok, what, more = '') => { if (!ok) failed++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `: ${more}` : ''}`); };

// ---- the map: everything that passes over a motorway lane covers it --------------------------------------------
{
  const walk = net.walk, over = [];
  for (const e of walk.edges) if (e.crossing == null || e.crossing < 0) over.push([walk.nodeX[e.a], walk.nodeZ[e.a], walk.nodeX[e.b], walk.nodeZ[e.b]]);
  let open = 0, covered = 0; const at = [];
  for (const l of net.lanes) {
    if (!/^motorway/.test(l.cls) || l.layer > 0) continue;
    for (let i = 0; i + 3 < l.pts.length; i += 2) {
      const ax = l.pts[i], az = l.pts[i + 1], ex = l.pts[i + 2] - ax, ez = l.pts[i + 3] - az;
      for (const [px, pz, qx, qz] of over) {
        const dx = qx - px, dz = qz - pz, d = ex * dz - ez * dx; if (Math.abs(d) < 1e-9) continue;
        const t = ((px - ax) * dz - (pz - az) * dx) / d, u = ((px - ax) * ez - (pz - az) * ex) / d; if (t < 0 || t > 1 || u < 0 || u > 1) continue;
        const s = l.cum[i / 2] + t * Math.hypot(ex, ez), U = l.under; let hidden = false;
        if (U) for (let k = 0; k < U.length; k += 2) hidden ||= s >= U[k] && s <= U[k + 1];
        if (l.layer <= DEEP && !decks.cut.open(ax + t * ex, az + t * ez)) hidden = true; // (down in the cutting, a deck over it)
        const foot = landY(ax + t * ex, az + t * ez); if (decks.groundY(ax + t * ex, az + t * ez, foot + 4.5) - foot > 3.5) hidden = true; // (a footbridge)
        if (hidden) covered++; else { open++; at.push(`${(ax + t * ex).toFixed(0)}, ${(az + t * ez).toFixed(0)}`); }
      }
    }
  }
  console.log('the map');
  check(covered > 60 && open <= 4, 'paths over a motorway lane cover it', `${covered} do, ${open} do not${open ? ` (${[...new Set(at)].slice(0, 4).join('; ')})` : ''}`);
}

// ---- a while at three places --------------------------------------------------------------------------------
const SITES = { kenmore: [920, 145], bridge: [55, 110], pike: [-290, -60] };
const T0 = 1_770_000_000;
for (const [name, [fx, fz]] of Object.entries(SITES)) {
  if (ONLY && ONLY !== name) continue;
  const core = createLifeCore({ net, signals, layout, decks, places, collision, seed: SEED }), I = new Float64Array(IN.length), F = new Float32Array(FRAME_LENGTH);
  core.electric(Uint8Array.from({ length: 64 }, (_, i) => (i % 4 === 1 ? 1 : 0))); // every fourth rider has an e-bike
  I[IN.cars] = I[IN.people] = 1; I[IN.hours] = 13; I[IN.fx] = I[IN.px] = I[IN.eye] = fx; I[IN.fz] = I[IN.pz] = I[IN.eye + 2] = fz; I[IN.eye + 1] = 2; I[IN.near] = 0.1; I[IN.aspect] = 1.7;
  for (let k = 0; k < 6; k++) I[IN.planes + k * 4 + 3] = 1e6; // all round, so that nobody may come or go in sight
  const p = core.people, t = core.cars, last = new Float64Array(p.NB * 4), stands = new Float32Array(p.NB), notes = [];
  let gone = 0, far = 0, through = 0, hit = 0, road = 0, riders = 0, cars = 0, speed = 0, steps = 0, most = 0;
  const see = () => {
    steps++;
    for (let i = 0; i < p.NB; i++) {
      const o = i * 4, x = p.bx[i], z = p.bz[i];
      if (last[o]) {
        const d = Math.hypot(x - last[o + 1], z - last[o + 2]), near = Math.hypot(last[o + 1] - fx, last[o + 2] - fz) < 130;
        if ((!p.bAlive[i] || d > 3) && near) { gone++; notes.push(`a cyclist vanishes at ${last[o + 1].toFixed(0)}, ${last[o + 2].toFixed(0)}`); }
        else if (p.bAlive[i] && d <= 3 && d > last[o + 3] / 30 + 0.7) { far++; notes.push(`a cyclist is set over by ${d.toFixed(1)} m at ${x.toFixed(0)}, ${z.toFixed(0)}`); }
      }
      last[o] = p.bAlive[i]; last[o + 1] = x; last[o + 2] = z; last[o + 3] = p.bv[i];
      if (!p.bAlive[i]) { stands[i] = 0; continue; }
      riders++; if (p.bl[i] >= 0) road++;
      stands[i] = p.bv[i] < 0.2 ? stands[i] + 1 / 30 : 0; most = Math.max(most, stands[i]);
    }
    for (let q = 0; q < t.count; q++) {
      const j = t.act[q], cx = t.x[j], cz = t.z[j]; if (Math.hypot(cx - fx, cz - fz) > 160) continue;
      cars++; speed += t.speed[j];
      if (steps % 2 || bodies.underDeck(t, j)) continue;
      const sn = Math.sin(t.heading[j]), cs = Math.cos(t.heading[j]), hl = t.len[j] / 2, hw = t.wid[j] / 2, y = decks.laneY(cx, cz, net.lanes[t.lane[j]].layer);
      const inside = (x, z, pad) => { const dx = x - cx, dz = z - cz; return Math.abs(-dx * sn - dz * cs) < hl - pad && Math.abs(dx * cs - dz * sn) < hw - pad; };
      if (t.speed[j] > 0.5) for (let i = 0; i < p.N; i++) if (p.state[i] && inside(p.x[i], p.z[i], 0) && Math.abs(p.y[i] - y) < 2.5) { hit++; if (notes.length < 40) notes.push(`somebody inside a moving car at ${p.x[i].toFixed(0)}, ${p.z[i].toFixed(0)}`); }
      for (let i = 0; i < p.NB; i++) if (p.bAlive[i] && inside(p.bx[i], p.bz[i], 0.15) && Math.abs(p.by[i] - y) < 2.5) { through++; if (notes.length < 40) notes.push(`a cyclist inside a car at ${p.bx[i].toFixed(0)}, ${p.bz[i].toFixed(0)}`); }
    }
  };
  for (let T = 0; T < SECONDS; T += 0.5) { I[IN.now] = I[IN.target] = T0 + T; core.go(I, () => F, () => { if (T > 2) see(); }); }
  console.log(`${name}: ${SECONDS} s, seed ${SEED}, ${p.alive} people, ${(riders / steps).toFixed(0)} cyclists, ${(100 * road / riders).toFixed(0)} % of their time in a car lane, cars at ${(speed / cars).toFixed(1)} m/s`);
  check(hit <= 8, 'nobody is inside a moving car', `${(hit / 15).toFixed(1)} s`);
  check(!gone, 'no cyclist vanishes within 130 m', `${gone}`);
  check(far <= 3, 'nor is set over', `${far}`);
  check(through <= 15, 'nor rides through a car', `${(through / 15).toFixed(1)} s`);
  if (name === 'kenmore') check(road / riders > 0.05 && speed / cars > 1.2, 'they ride on in the car lanes, and the cars get along');
  for (const n of [...new Set(notes)].slice(0, 6)) console.log(`       ${n}`);
}

// ---- leaps: everybody is set down anew, and seen at once ----------------------------------------------------------
if (!ONLY) {
  const core = createLifeCore({ net, signals, layout, decks, places, collision, seed: SEED }), I = new Float64Array(IN.length), F = new Float32Array(FRAME_LENGTH), p = core.people, t = core.cars, notes = [];
  for (let k = 0; k < 6; k++) I[IN.planes + k * 4 + 3] = 1e6;
  /** two boxes [x, z, heading, half length, half width] in one another by more than a hand */
  const meet = (a, b) => [a, b].every(([, , h]) => [[-Math.sin(h), -Math.cos(h)], [Math.cos(h), -Math.sin(h)]].every(([ux, uz]) => {
    const reach = ([, , g, l, w]) => Math.abs(l * (Math.sin(g) * ux + Math.cos(g) * uz)) + Math.abs(w * (Math.cos(g) * ux - Math.sin(g) * uz)); return Math.abs((a[0] - b[0]) * ux + (a[1] - b[1]) * uz) < reach(a) + reach(b) - 0.1; }));
  let riders = 0, first = 0, later = 0, n = 0;
  // (the bridge road at the east end, where cyclists share the lane with the cars; the avenue; Kenmore)
  for (const [k, [fx, fz]] of [[1307, -543], [1321, -506], [1326, -549], [1360, -420], [1300, -580], [920, 145], [55, 110], [1340, -470], [600, 90], [1390, -330]].entries()) {
    I[IN.cars] = I[IN.people] = k + 1; I[IN.hours] = [11, 8.5, 17][k % 3]; I[IN.fx] = I[IN.px] = I[IN.eye] = fx; I[IN.fz] = I[IN.pz] = I[IN.eye + 2] = fz; I[IN.eye + 1] = 2; I[IN.near] = 0.1; I[IN.aspect] = 1.7;
    let pictures = 0;
    const see = () => {
      if (pictures++ === 0) { n++; riders += p.cyclists; }
      for (let i = 0; i < p.NB; i++) if (p.bAlive[i]) {
        const me = [p.bx[i], p.bz[i], p.bh[i], 0.9, 0.25], bad = (what) => { if (pictures === 1) first++; else later++; if (notes.length < 40) notes.push(`a cyclist in ${what} at ${me[0].toFixed(0)}, ${me[1].toFixed(0)}, picture ${pictures}`); };
        for (let j = 0; j < i; j++) if (p.bAlive[j] && meet(me, [p.bx[j], p.bz[j], p.bh[j], 0.9, 0.25])) bad('another');
        for (let q = 0; q < t.count; q++) { const c = t.act[q]; if (Math.hypot(t.x[c] - me[0], t.z[c] - me[1]) < 12 && !bodies.underDeck(t, c) && Math.abs(decks.laneY(t.x[c], t.z[c], net.lanes[t.lane[c]].layer) - p.by[i]) < 2.5 /* (not the turnpike 6 m under his bridge) */ && meet(me, [t.x[c], t.z[c], t.heading[c], t.len[c] / 2, t.wid[c] / 2])) bad('a vehicle'); }
      }
    };
    for (let T = 0; T < 3; T += 0.5) { I[IN.now] = I[IN.target] = T0 + 100 * k + T; core.go(I, () => F, see); }
  }
  console.log(`leaps: ${n} places, ${(riders / n).toFixed(0)} cyclists each`);
  check(riders / n > 8 && !first, 'nobody is set down in a vehicle or in another cyclist', `${first}`);
  check(later <= 6, 'nor in one within three seconds', `${(later / 30).toFixed(1)} s`);
  for (const s of [...new Set(notes)].slice(0, 6)) console.log(`       ${s}`);
}
// ---- the player in a cyclist's way --------------------------------------------------------------------------------
if (!ONLY || ONLY === 'player') {
  console.log('the player in the way');
  for (const [fx, fz] of [[66, -18], [300, 20], [-290, -60]]) {
    const core = createLifeCore({ net, signals, layout, decks, places, collision, seed: SEED }), I = new Float64Array(IN.length), F = new Float32Array(FRAME_LENGTH), p = core.people; let T = 0;
    I[IN.cars] = I[IN.people] = 1; I[IN.hours] = 13; I[IN.fx] = I[IN.eye] = fx; I[IN.fz] = I[IN.eye + 2] = fz; I[IN.px] = fx; I[IN.pz] = fz + 400; I[IN.eye + 1] = 2; I[IN.near] = 0.1; I[IN.aspect] = 1.7; for (let k = 0; k < 6; k++) I[IN.planes + k * 4 + 3] = 1e6;
    const run = (s, see = () => {}) => { for (const end = T + s; T < end; T += 0.1) { I[IN.now] = I[IN.target] = T0 + T; core.go(I, () => F, see); } };
    let met = 0, touched = 0, stopped = 0, on = 0; const at = [];
    for (let n = 0; n < 4; n++) {
      let i = -1; for (let q = 0; q < 100 && i < 0; q++) { run(0.3); for (let k = 0; k < p.NB && i < 0; k++) if (p.bAlive[k] && p.bl[k] < 0 && p.bv[k] > 4.5 && Math.hypot(p.bx[k] - fx, p.bz[k] - fz) < 90) { const x = p.bx[k] - Math.sin(p.bh[k]) * 14, z = p.bz[k] - Math.cos(p.bh[k]) * 14; if (!p.bAlive.some((a, j) => a && j !== k && Math.hypot(p.bx[j] - x, p.bz[j] - z) < 6)) i = k; } }
      if (i < 0) continue; met++;
      const x = I[IN.px] = p.bx[i] - Math.sin(p.bh[i]) * 14, z = I[IN.pz] = p.bz[i] - Math.cos(p.bh[i]) * 14; I[IN.py] = p.by[i]; let slow = 9, hit = false;
      run(7, () => { if (p.bAlive[i]) slow = Math.min(slow, p.bv[i]); for (let k = 0; k < p.NB; k++) if (p.bAlive[k]) { const dx = x - p.bx[k], dz = z - p.bz[k], s = Math.sin(p.bh[k]), c = Math.cos(p.bh[k]); if (Math.hypot(Math.max(0, Math.abs(dx * s + dz * c) - 0.9), Math.max(0, Math.abs(dx * c - dz * s) - 0.32)) < 0.3) hit = true; } });
      if (hit) { touched++; at.push(`${x.toFixed(0)}, ${z.toFixed(0)}`); } if (slow < 1) stopped++;
      I[IN.pz] = fz + 400; run(6); if (!p.bAlive[i] || p.bv[i] > 1.5) on++;
    }
    check(met > 1 && !touched && stopped >= met - 1 /* (in a bend he may not be in its way) */, `near ${fx}, ${fz}: they stop before him`, `${met} came, ${stopped} stopped, ${touched} touched him ${at.join('; ')}`); check(on >= met - 1, 'and ride on when he has gone', `${on}`);
  }
  // all the same: one that does not see him comes up from behind, half beside him
  const ob = createObstacles(), out = { x: 0, z: 0, hit: -1 }; let x = 0.3, z = 0;
  for (let t = 0; t < 3; t += 1 / 30) { ob.addBox(0, 4 - 6.8 * t, 0, 0.9, 0.32, 0, -6.8, KIND.bike, 0); ob.swap(); ob.pushOut(x, z, 0.35, out, KIND.player, 0); x = out.x; z = out.z; }
  check(Math.abs(z) < 2 && x > 0.6, 'a bike that touches him moves him aside, not along', `${x.toFixed(1)} m aside, ${Math.abs(z).toFixed(1)} m along`);
}
console.log(failed ? `\n${failed} FAILED` : '\nall passed');
process.exit(failed ? 1 : 0);
