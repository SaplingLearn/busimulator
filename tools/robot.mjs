// A robot that plays the game looking for places where a player gets stuck, falls, slips through
// something or bumps into nothing. It runs the game's real player, collision, ground height,
// furniture, lamps and parked cars under node (tools/robot/world.mjs); no browser.
//
//   node tools/robot.mjs                 full run: about ten minutes on 4 cores; writes the report
//   node tools/robot.mjs --quick         about a minute: a tenth of the walking, all the map checks
//   node tools/robot.mjs --check         the quick run, nothing written (npm test)
//   node tools/robot.mjs --replay edge:123:b:ride [--steps]     one walk again, step by step
//   node tools/robot.mjs --near 82,-30,60                        only the walks within 60 m of x, z
//   --seed 2   --jobs 4   --out docs/streets
//
// Writes robot-report.md (read this), robot-findings.json (every place) and robot-map.png.
// Exit code 1 when something of the worst kind is left that tools/robot/explained.json does not
// explain: trapped, thrown, slipped through a wall, no floor.
// An entry there may name kind, touch, a place (x, z, r) and `most`: the largest finding (m) it still explains.
//
// Parts: robot/world.mjs builds the world, robot/drawn.mjs lists what is drawn at body height,
// robot/static.mjs does the checks that need no walking, robot/walk.mjs walks, robot/report.mjs writes.

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { loadWorld, ROOT } from './robot/world.mjs';
import { indexDrawn } from './robot/drawn.mjs';
import * as S from './robot/static.mjs';
import { createRobot, rngOf } from './robot/walk.mjs';
import { join, writeReport, WORST } from './robot/report.mjs';

const args = process.argv.slice(2), has = (n) => args.includes(n), val = (n, d) => { const k = args.indexOf(n); return k >= 0 ? args[k + 1] : d; };
const SEED = Number(val('--seed', 1));

// ---- a worker: the same world again, a share of the tasks ---------------------------------------------
/** Findings of one worker: the first, the worst and the number of each kind in a 1 m square. */
function collector() {
  const m = new Map();
  return { m, add(f) { const k = `${f.kind}|${Math.floor(f.x)},${Math.floor(f.z)}|${f.touch}`, o = m.get(k); if (!o) m.set(k, { ...f, n: 1, len: f.size }); else { o.n++; o.len += f.size; if (f.much > o.much) { o.much = f.much; if (!o.how.startsWith('--replay') || f.how.startsWith('--replay')) Object.assign(o, { x: f.x, z: f.z }); } if (!o.how.startsWith('--replay') && f.how.startsWith('--replay')) Object.assign(o, { how: f.how, step: f.step, gait: f.gait }); } } };
}
function tools(w, drawn, r) {
  const D = indexDrawn(drawn, w.bounds), reach = S.openReach(r, w.bounds), edges = S.solidEdges(w.collision, w.HEIGHT);
  const cells = new Map(); for (const c of w.parked) { const k = `${Math.floor(c.x / 8)},${Math.floor(c.z / 8)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(c); }
  const inCar = (x, z, r2) => { const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const c of cells.get(`${i + a},${j + b}`) ?? []) { const s = Math.sin(c.h), q = Math.cos(c.h), dx = x - c.x, dz = z - c.z, f = Math.abs(-dx * s - dz * q), l = Math.abs(dx * q - dz * s); if (f < c.hl + r2 && l < c.hw + r2) return true; } return false; };
  return { D, reach, edges, inCar };
}
if (!isMainThread) {
  const w = await loadWorld();
  const { D, reach, edges, inCar } = tools(w, workerData.drawn, workerData.reach);
  const C = collector(), robot = createRobot(w, D, reach, edges, { seed: workerData.seed, add: C.add });
  const kinds = {};
  parentPort.on('message', (list) => {
    if (!list) { parentPort.postMessage({ done: [...C.m.values()], steps: robot.steps, kinds }); return; }
    for (const t of list) {
      const t0 = performance.now(), kind = t.split(':')[0], a = t.split(':').slice(1).map(Number);
      try {
        if (kind === 's-walk') S.walkThrough(w, D, reach, C.add, a[0], a[1]);
        else if (kind === 's-wall') S.invisibleWalls(w, D, reach, edges.slice(a[0], a[1]), C.add);
        else if (kind === 's-path') { for (let i = a[0]; i < Math.min(a[1], w.net.walk.edges.length); i++) S.corridor(w, w.net.walk.edges[i], inCar, C.add); }
        else if (kind === 's-ramp') for (const c of w.net.crossings) S.crossingRamps(w, c, C.add);
        else if (kind === 's-step') S.highSteps(w, reach, a[0], a[1], C.add);
        else if (kind === 's-floor') S.noFloor(w, reach, C.add);
        else robot.run(t);
      } catch (e) { parentPort.postMessage({ error: `${t}: ${e.stack}` }); }
      const k = (kinds[kind] ??= { n: 0, ms: 0 }); k.n++; k.ms += performance.now() - t0;
    }
    parentPort.postMessage({ next: list.length });
  });
  parentPort.postMessage({ next: 0 });
} else await main();

async function main() {
  const t0 = performance.now(), sec = () => ((performance.now() - t0) / 1000).toFixed(0);
  const w = await loadWorld({ drawn: true });
  const edges = S.solidEdges(w.collision, w.HEIGHT), reach = S.buildReach(w, edges);
  // the drawn segments in shared memory, for the workers
  const D0 = w.drawn, share = (a) => { const b = new a.constructor(new SharedArrayBuffer(a.byteLength)); b.set(a); return b; };
  const drawn = { n: D0.n, names: D0.names, doors: D0.doors }; for (const k of ['ax', 'az', 'bx', 'bz', 'lo', 'hi', 'src']) drawn[k] = share(D0[k]);
  console.log(`world: ${edges.length} solid edges, ${D0.n} drawn pieces at body height, ${D0.doors.length} doors, ${(reach.area / 1e4).toFixed(1)} ha in reach (${sec()} s)`);

  if (has('--replay')) {
    const id = val('--replay'), T = tools(w, drawn, reach), found = [];
    const robot = createRobot(w, T.D, T.reach, T.edges, { seed: SEED, add: (f) => { found.push(f); console.log(`  step ${f.step}: ${f.kind} at ${f.x.toFixed(2)}, ${f.z.toFixed(2)}: ${f.touch}`); }, trace: has('--steps') ? (n, x, z, d, look) => console.log(`${n} x ${x.toFixed(3)} z ${z.toFixed(3)} moved ${d.toFixed(3)} looking ${(look * 180 / Math.PI).toFixed(0)}`) : null });
    robot.run(id); console.log(`${found.length} findings`); return;
  }

  const quick = has('--quick') || has('--check');
  let tasks = plan(w, drawn, edges, S.openReach(reach, w.bounds), quick);
  const box = val('--near', null)?.split(',').map(Number);
  if (box) tasks = tasks.filter((t) => !t.at || Math.hypot(t.at[0] - box[0], t.at[1] - box[1]) < box[2]);
  // neighbours together (the ground and the cars near the robot change little), then dealt out in small hands
  const fixed = tasks.filter((t) => !t.at).map((t) => t.id), moving = tasks.filter((t) => t.at).sort((a, b) => a.cell - b.cell || (a.id < b.id ? -1 : 1)).map((t) => t.id);
  const hands = fixed.map((t) => [t]); for (let i = 0; i < moving.length; i += 40) hands.push(moving.slice(i, i + 40));
  const jobs = Math.max(1, Number(val('--jobs', Math.min(os.availableParallelism?.() ?? 4, Math.max(2, Math.floor((os.freemem() / 2 ** 30 - 4) / 1.2)), 8)))), /* (each has a world of its own, some 1 GB) */ all = [], kinds = {}; let steps = 0, next = 0, errors = 0;
  await Promise.all(Array.from({ length: jobs }, () => new Promise((ok, bad) => {
    const wk = new Worker(fileURLToPath(import.meta.url), { workerData: { drawn, reach, seed: SEED } });
    wk.on('error', bad);
    wk.on('message', (m) => {
      if (m.error) { errors++; if (errors < 6) console.error(m.error); return; }
      if (m.done) { all.push(...m.done); steps += m.steps; for (const k in m.kinds) { const q = (kinds[k] ??= { n: 0, ms: 0 }); q.n += m.kinds[k].n; q.ms += m.kinds[k].ms; } wk.terminate(); ok(); return; }
      wk.postMessage(next < hands.length ? hands[next++] : null);
      if (next % 100 === 0) console.log(`  ${next} of ${hands.length} hands (${sec()} s)`);
    });
  })));
  console.log(`${tasks.length} tasks, ${(steps / 1e6).toFixed(1)} million steps of the player (${sec()} s)`);
  console.log('  ' + Object.entries(kinds).map(([k, q]) => `${k} ${q.n} (${(q.ms / 1000).toFixed(0)} s)`).join(', '));
  if (!box) for (const c of S.cutOff(w, S.openReach(reach, w.bounds))) all.push({ kind: 'cut off', x: c.x, z: c.z, much: c.area, size: 1, n: 1, len: 1, touch: S.blockerAt(w, c.x, c.z), osm: S.blockerAt(w, c.x, c.z, true), how: 'static: open ground no route reaches' });

  const places = join(all, w), explained = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/robot/explained.json'), 'utf8'));
  for (const f of places) f.explained = explained.find((e) => (!e.kind || e.kind === f.kind) && (!e.touch || String(f.touch).includes(e.touch)) && (e.most === undefined || f.much <= e.most) && (e.near !== 'platform' || w.places.platformAt(f.x, f.z, {}) >= 0 || w.groundY(f.x, f.z) > 0.1) && (e.x === undefined || Math.hypot(e.x - f.x, e.z - f.z) <= (e.r ?? 3)))?.why ?? null;
  const open = places.filter((f) => !f.explained), worst = open.filter((f) => WORST.has(f.kind));
  const count = {}; for (const f of open) count[f.kind] = (count[f.kind] ?? 0) + 1;
  console.log(`${places.length} places, ${places.length - open.length} explained; open: ${Object.entries(count).map(([k, n]) => `${k} ${n}`).join(', ') || 'none'}`);
  if (!has('--check')) writeReport({ places, w, out: path.resolve(ROOT, val('--out', 'docs/streets')), info: { quick, seed: SEED, steps, tasks: tasks.length, seconds: Number(sec()), kinds } });
  for (const f of worst.slice(0, 20)) console.log(`  WORST ${f.kind} at ${f.x.toFixed(1)}, ${f.z.toFixed(1)}: ${f.touch}  (${f.how})`);
  if (errors) console.log(`  ${errors} walks ended in an error`);
  console.log(worst.length || errors ? 'FAILED' : `ok   nothing of the worst kind (${sec()} s)`);
  process.exit(worst.length || errors ? 1 : 0);
}

/** Every walk of a run: { id, at: [x, z], cell }. */
function plan(w, D, edges, reach, quick) {
  const out = [], rnd = rngOf(`plan:${SEED}`), B = w.bounds, N = w.net.walk.nodes;
  const add = (id, x, z) => out.push({ id, at: [x, z], cell: Math.floor((x - B.minX) / 100) * 100 + Math.floor((z - B.minZ) / 100) });
  const some = (share) => !quick || rnd() < share;
  for (let i = 0; i < D.n; i += 20000) out.push({ id: `s-walk:${i}:${Math.min(D.n, i + 20000)}` });
  for (let i = 0; i < edges.length; i += 2000) out.push({ id: `s-wall:${i}:${i + 2000}` });
  for (let i = 0; i < w.net.walk.edges.length; i += 200) out.push({ id: `s-path:${i}:${i + 200}` });
  for (let j = 1; j < reach.H; j += 250) out.push({ id: `s-step:${j}:${j + 250}` });
  out.push({ id: 's-ramp' }, { id: 's-floor' });
  const GAIT = ['walk', 'run', 'ride'];
  w.net.walk.edges.forEach((e, i) => { const a = N[e.a]; if (e.length < 0.8) return; GAIT.forEach((g, k) => { for (const d of ['a', 'b']) if (quick ? (i + SEED) % 6 === k * 2 + (d === 'b' ? 1 : 0) : true) add(`edge:${i}:${d}:${g}`, a.x, a.z); }); });
  edges.forEach((e, i) => {
    if (e.s.kind === 'river' && !some(0.2)) return;
    const L = Math.hypot(e.bx - e.ax, e.bz - e.az), mx = (e.ax + e.bx) / 2, mz = (e.az + e.bz) / 2; if (L < 0.3) return;
    let touch = false; const n = Math.max(1, Math.ceil(L / 4)); for (let k = 0; k <= n && !touch; k++) touch = reach.near(e.ax + (e.bx - e.ax) * k / n, e.az + (e.bz - e.az) * k / n, 1); if (!touch) return;
    if (some(0.12)) add(`hug:${i}:1:walk`, mx, mz); if (some(0.08)) add(`hug:${i}:0:run`, mx, mz); if (!quick && L > 1.5) add(`hug:${i}:${i % 2}:ride`, mx, mz);
    if (L > 0.8 && some(0.06)) add(`off:${i}:${i % 2}`, mx, mz);
  });
  for (let i = Math.floor(B.minX / 50); i <= B.maxX / 50; i++) for (let j = Math.floor(B.minZ / 50); j <= B.maxZ / 50; j++) for (let k = 0; k < (quick ? 2 : 30); k++) add(`line:${i},${j}:${k}:${GAIT[k % 3]}`, (i + 0.5) * 50, (j + 0.5) * 50);
  (w.places.platforms ?? []).forEach((pl, i) => out.push({ id: `platform:${i}`, at: [0, 0], cell: 2e6 + i }));
  D.doors.forEach((d, i) => d.x > w.bounds.minX + 2 && d.x < w.bounds.maxX - 2 && d.z > w.bounds.minZ + 2 && d.z < w.bounds.maxZ - 2 && w.edge.distance(d.x, d.z) > 2 && add(`door:${i}:${i % 2 ? 'run' : 'walk'}`, d.x, d.z));
  const T = { tree: w.trees.n, lamp: w.lamps.length / 4, item: w.items.filter((i) => i.t !== 'bladeLamp').length, post: w.signals.pedHeads.length + w.signals.heads.length };
  const at = { tree: (i) => [w.trees.x[i], w.trees.z[i]], lamp: (i) => [w.lamps[i * 4], w.lamps[i * 4 + 1]] };
  const its = w.items.filter((i) => i.t !== 'bladeLamp'), posts = [...w.signals.pedHeads.map((h) => [h.x, h.z]), ...w.signals.heads.map((h) => [h.poleX, h.poleZ])];
  at.item = (i) => [its[i].x, its[i].z]; at.post = (i) => posts[i];
  for (const k in T) for (let i = 0; i < T[k]; i++) GAIT.forEach((g, q) => { if (quick ? i % 9 === q : true) add(`ram:${k}:${i}:${q}:${g}`, ...at[k](i)); });
  for (let i = 0; i < (quick ? 60 : 4000); i++) out.push({ id: `wander:${i}:mix`, at: [0, 0], cell: 1e6 + i });
  w.bikes.forEach((b, i) => { for (let n = 0; n < 6; n++) if (some(Math.min(0.34, 18 / w.bikes.length))) add(`bike:${i}:${n}`, b.x, b.z); });
  return out;
}
