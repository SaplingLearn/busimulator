// The main thread's end of the traffic and people that are simulated in a worker (src/life-worker.js;
// docs/worker.md). Once per picture it tells the worker where the focus, the player and the camera are, and
// it stands in for the two simulations: `cars` and `people` carry the fields that src/traffic.js and src/people.js
// draw from, filled between the last two steps that arrived. No allocation of its own per frame; what the
// messages themselves cost is a few small objects.
//
//   const life = startLife(ctx)      null: no worker (none here, ?worker=0, or a picture that must come out
//                                    the same: ?t=, ?seed=; ?worker=1 insists). The simulations then run
//                                    on the main thread, as they always did under node.
//   life.update()                    first thing in a frame, before anything reads cars or people
//   life.parked(park)                what the worker cannot know by itself; life.moved({ k, x, z, h, y, home }): one of them stands elsewhere now;
//                                    life.struck([slot, serial, x, z, heading, what]): the player has run into that vehicle (src/loose.js)
//   life.cars.setShare(k), life.people.setShare(k)   as of the simulations: how many of them there are, 0..1
//   life.people.setPosts(list)       and what they walk round
//   life.empty                       true until the streets have been filled for the first time
//   life.failed                      the worker is gone: go on without it
import { gone } from './updated.js';
import { AT, carsJumped, IN, MOST, peopleJumped, readFrame, STEP, timeOf } from './life-core.js';
import { PEOPLE } from './people-sim.js';
import { nowInYear } from './season-choice.js';
import { worldFile } from './world-files.js';

const AHEAD_MOST = 0.3;     // s that the worker is asked to run ahead at most, on slow machines
const ON = 0.1;             // s that things move on by themselves when nothing new has come
const PATIENCE = 30;        // s of pictures without an answer: the worker hangs
const ROOM = 24;            // frames waiting to be shown
const FASTEST = 36;         // m/s: the player in a car (31 at most, src/car-pace.js), and some

export function startLife(ctx) {
  const p = ctx.params, wish = p?.get('worker');
  if (typeof Worker === 'undefined' || !ctx.roadnet || !ctx.transit?.layout) return null;
  if (wish === '0' || (wish !== '1' && (p.has('t') || p.has('seed')))) return null;
  let port;
  try { port = new Worker(new URL('./life-worker.js', import.meta.url), { type: 'module' }); } catch (err) { console.warn('[life] no worker:', err); return null; }
  const full = (url) => new URL(url, location.href).href;
  return createLife(port, ctx, { base: full(import.meta.env?.BASE_URL ?? '/'), baked: [full(worldFile('life.bin'))] });
}

/** port: { postMessage, onmessage, onerror, terminate }, a Worker or, in tools/test_life.mjs, something like it. */
export function createLife(port, ctx, files = {}) {
  const num = (name) => Number(ctx.params?.get(name)) || 0, frozen = !!ctx.params?.has('t');
  const cars = mirrorCars(ctx.roadnet), people = mirrorPeople();
  const life = { cars, people, update, parked, moved, struck, again, empty: true, failed: false, fills: 0, ahead: 0, warmMs: 0, starved: 0, behind: 0 };

  // ---- the world that the worker cannot fetch: what other systems add to it -----------------------------------
  const plain = (list) => Array.from(list, ({ ax, az, bx, bz, base, top, name, pad }) => ({ ax, az, bx, bz, base, top, name, pad }));
  const collision = ctx.collision, addWalls = collision.addWalls;
  collision.addWalls = (walls, kind, o) => { // (`extra` ones stop only the player)
    if (!life.failed) port.postMessage({ walls: plain(walls), kind, extra: !!o?.extra });
    return addWalls(walls, kind, o);
  };
  port.postMessage({ start: { ...files, seed: num('seed') || 1, busSpacing: num('busspacing'), warmSeconds: num('trafficwarm') || undefined, trees: ctx.ground.data.trees, walls: plain(ctx.transit.walls), year: nowInYear() } });
  function parked({ n, x, z, h, hl, hw, y }) { if (!life.failed) port.postMessage({ parked: { n, x: x.slice(0, n), z: z.slice(0, n), h: h.slice(0, n), hl: hl.slice(0, n), hw: hw.slice(0, n), y: y?.slice(0, n) } }); }
  function moved(to) { if (!life.failed) port.postMessage({ moved: to }); }
  function struck(what) { if (!life.failed) port.postMessage({ struck: what }); }
  for (const [name, m] of [['vehicles', cars], ['people', people]]) m.setShare = (k) => {
    if (k !== m.share && !life.failed) port.postMessage({ share: { [name]: k } });
    // told for the first time (src/main.js, before a system's first update), but the streets are full already: anew, with
    // so many from the start. Later on the simulation lets the number change out of sight
    if (m.share === undefined && k !== 1 && started && m === people) { epPeople++; people.clear(); }
    m.share = k;
  };
  people.setPosts = (posts) => { if (!life.failed) port.postMessage({ posts }); };
  people.fell = (...f) => { if (!life.failed) port.postMessage({ fell: f }); };
  people.setKeep = (keep) => { if (!life.failed) port.postMessage({ keep }); };
  let movers = null; people.setMovers = (list) => { movers = list; }; // (read at every question)
  people.setElectric = (electric) => { if (!life.failed) port.postMessage({ electric }); };
  people.setClasses = (on) => { if (!life.failed) port.postMessage({ classes: !!on }); };
  people.setSpots = (spots) => { if (!life.failed) port.postMessage({ spots }); };

  function fail(why) {
    if (life.failed) return;
    life.failed = true; life.empty = false;
    collision.addWalls = addWalls;
    port.terminate?.();
    console.warn('[life] traffic and people go on without a worker:', why);
  }
  port.onerror = (e) => (!e?.message && gone('life-worker')) || fail(e?.message ?? 'it did not start');
  port.onmessageerror = () => fail('unreadable message');

  // ---- what comes back -----------------------------------------------------------------------------------------
  const inputs = [new Float64Array(IN.length), new Float64Array(IN.length)]; // so many questions under way at most
  const queue = [], back = []; // frames by time; frames that are done with
  let epCars = 0, epPeople = 0;
  const current = (f) => f[AT.cars] === epCars && f[AT.people] === epPeople;
  port.onmessage = ({ data }) => {
    if (life.failed) return;
    if (data.error) { fail(data.error); return; }
    inputs.push(data.input); silent = 0;
    for (const f of data.frames) {
      if (!current(f)) { back.push(f); continue; } // from before a jump
      if (queue.length && (!current(queue[0]) || timeOf(f) <= timeOf(queue[queue.length - 1]))) { for (const q of queue) back.push(q); queue.length = 0; }
      if (queue.length >= ROOM) back.push(queue.shift());
      queue.push(f);
    }
  };

  // ---- every frame -----------------------------------------------------------------------------------------------
  let started = false, lastT = 0, lastX = 0, lastZ = 0, playerX = 0, playerZ = 0, playerVX = 0, playerVZ = 0, slow = 1 / 60, extra = 0, silent = 0, shown = null, next = null, shownCars = -1, shownPeople = -1;
  /** A warm start, as after a jump. */
  function again() { epCars++; epPeople++; }
  function update() {
    if (life.failed) return;
    const T = ctx.clock.seconds, f = ctx.focus, dT = T - lastT, moved = started ? Math.hypot(f.x - lastX, f.z - lastZ) : Infinity;
    if (carsJumped(moved, dT)) epCars++;
    if (peopleJumped(moved, dT)) epPeople++;
    // as far ahead as the pictures are apart, going by the slowest of late: the next one must find its steps here.
    // And as much more as they came too late (show())
    const apart = Math.min(AHEAD_MOST, Math.max(0, dT));
    if (started) slow = apart > slow ? apart : slow + (apart - slow) * 0.02;
    life.ahead = frozen ? 0 : Math.min(AHEAD_MOST, slow * 1.25 + 0.01 + extra);
    if ((silent += Math.min(0.1, apart)) > PATIENCE) { fail('no answer'); return; }
    const p = ctx.player?.position ?? f, vx = dT > 0.001 ? (p.x - playerX) / dT : 0, vz = dT > 0.001 ? (p.z - playerZ) / dT : 0, goes = started && vx * vx + vz * vz < FASTEST * FASTEST; // or he was put there
    playerVX = goes ? vx : 0; playerVZ = goes ? vz : 0; playerX = p.x; playerZ = p.z;
    show(T);
    ask(T);
    started = true; lastT = T; lastX = f.x; lastZ = f.z;
  }

  function ask(T) {
    const I = inputs.pop();
    if (!I) return; // it is busy (filling the streets, or a slow machine): next frame
    const f = ctx.focus, cam = ctx.camera, eye = cam.matrixWorld.elements, cull = ctx.culling?.tunables;
    I[IN.cars] = epCars; I[IN.people] = epPeople; I[IN.now] = T; I[IN.target] = T + life.ahead; I[IN.hours] = ctx.clock.hours; I[IN.fx] = f.x; I[IN.fz] = f.z;
    I[IN.px] = playerX + playerVX * life.ahead; I[IN.pz] = playerZ + playerVZ * life.ahead; I[IN.py] = ctx.player?.position.y ?? 0; // where he will be by then, if he goes on like this
    I[IN.occlusion] = cull?.occlusion === false ? 0 : 1; I[IN.near] = cam.near; I[IN.aspect] = cam.aspect;
    const own = ctx.player?.car, car = own && !(own.aloft && own.y - own.below > 3) ? own : null, c = IN.car; // (high up in the air it is nobody's business: src/flying-car.js)
    I[c] = car ? 1 : 0; if (car) { I[c + 1] = car.h + car.turn * life.ahead; I[c + 2] = car.v; I[c + 3] = car.hl; I[c + 4] = car.hw; }
    const n = I[IN.movers] = movers ? movers[0] : 0;
    for (let k = 1; k <= n * 4; k += 4) { const o = IN.movers + k; I[o] = movers[k] + movers[k + 2] * life.ahead; I[o + 1] = movers[k + 1] + movers[k + 3] * life.ahead; I[o + 2] = movers[k + 2]; I[o + 3] = movers[k + 3]; }
    for (let i = 0; i < 3; i++) I[IN.eye + i] = eye[12 + i];
    I.set(cam.matrixWorldInverse.elements, IN.view); I.set(cam.projectionMatrix.elements, IN.projection);
    for (let i = 0; i < 6; i++) { const q = ctx.frustum.planes[i], o = IN.planes + i * 4; I[o] = q.normal.x; I[o + 1] = q.normal.y; I[o + 2] = q.normal.z; I[o + 3] = q.constant; }
    question.input = I; transfer.push(I.buffer);
    for (const b of back) transfer.push(b.buffer);
    port.postMessage(question, transfer);
    back.length = transfer.length = 0;
  }
  const transfer = [], question = { input: null, back };

  /** Put cars and people where they are at T: between two steps, or a little beyond the last one. */
  function show(T) {
    if (!queue.length || !current(queue[0])) return; // the streets are being filled: what was there stays
    while (queue.length > 2 && timeOf(queue[1]) <= T) back.push(queue.shift());
    const A = queue[0], B = queue[1] ?? A;
    if (A !== shown || B !== next) {
      if (shownCars !== epCars || shownPeople !== epPeople) { shownCars = epCars; shownPeople = epPeople; life.fills++; }
      life.empty = false; life.warmMs = B[AT.warmMs];
      cars.read(A, B); people.read(A, B);
    }
    const t0 = timeOf(A), gap = timeOf(B) - t0, k = gap > 0 ? Math.max(0, Math.min((gap + ON) / gap, (T - t0) / gap)) : 0;
    if (k > 1) { life.starved++; extra = Math.min(0.15, extra + T - timeOf(B)); } else extra *= 0.999;
    life.behind = Math.max(0, T - t0 - k * gap); // s: what is shown is so old
    cars.at(k); people.at(k);
    shown = A; next = B;
  }
  return life;
}

const turned = (a, b) => { const d = b - a; return d - Math.round(d / (2 * Math.PI)) * 2 * Math.PI; };
/**
 * Numbers of things in slots at two steps, and what lies between. outs: the arrays to fill; the first two are x and z.
 * angle: which of them are headings. at: where they lie in a record. who: tells one that took over a slot from the one
 * before; that one, and whoever moved farther than `most` metres in a step, is simply there.
 */
function track(outs, angle, at, most) {
  const cap = outs[0].length, n = outs.length, from = outs.map(() => new Float32Array(cap)), by = outs.map(() => new Float32Array(cap)), id = new Int32Array(cap);
  return {
    clear() { id.fill(-1); },
    first(slot, who, F, o) { id[slot] = who; for (let f = 0; f < n; f++) from[f][slot] = F[o + at[f]]; },
    second(slot, who, F, o) {
      const same = id[slot] === who && Math.abs(F[o + at[0]] - from[0][slot]) + Math.abs(F[o + at[1]] - from[1][slot]) < most;
      for (let f = 0; f < n; f++) {
        const v = F[o + at[f]];
        if (same) by[f][slot] = angle[f] ? turned(from[f][slot], v) : v - from[f][slot]; else { from[f][slot] = v; by[f][slot] = 0; }
      }
      return same;
    },
    /** One that was not there a step before goes on all the same: by (dx, dz) a step, field f and the next. */
    goes(slot, f, dx, dz) { from[f][slot] -= dx; by[f][slot] = dx; from[f + 1][slot] -= dz; by[f + 1][slot] = dz; },
    at(slot, k) { for (let f = 0; f < n; f++) outs[f][slot] = from[f][slot] + by[f][slot] * k; },
    speed: (f, slot) => by[f][slot] / STEP,
  };
}

const none = () => {};
/** Of the vehicles: what src/traffic.js reads of a createTrafficSim(). The records: writeFrame() in src/life-core.js. */
function mirrorCars(net) {
  const CAP = MOST.cars, f32 = () => new Float32Array(CAP), u8 = () => new Uint8Array(CAP);
  const m = {
    count: 0, act: new Int32Array(CAP), serial: new Uint32Array(CAP), x: f32(), z: f32(), heading: f32(), speed: f32(), x2: f32(), z2: f32(), h2: f32(),
    type: u8(), color: u8(), band: u8(), variant: u8(), brake: u8(), reason: u8(), len: f32(), wid: f32(), lane: new Int32Array(CAP), s: f32(),
    P: 2, path: new Int32Array(CAP * 2), plen: u8(), layerOf: Int8Array.from(net.lanes, (l) => l.layer), ms: 0, share: undefined, setShare: null, read, at,
  };
  const T = track([m.x, m.z, m.heading, m.speed, m.x2, m.z2, m.h2], [0, 0, 1, 0, 0, 0, 1], [2, 3, 4, 5, 6, 7, 8], 4);
  const ENDS = [[0, 4], [4, 8]]; // the front and what it pulls: field of its x, where its heading lies in a record
  const first = (F, o) => T.first(F[o], F[o + 1], F, o);
  const second = (F, o) => {
    const i = F[o];
    m.act[m.count++] = i;
    // (new in this step, at 20 m/s perhaps: when the next steps come late it would stand still, then leap 3 m)
    if (!T.second(i, F[o + 1], F, o)) for (const [f, h] of ENDS) { const d = -F[o + 5] * STEP; T.goes(i, f, Math.sin(F[o + h]) * d, Math.cos(F[o + h]) * d); }
    m.serial[i] = F[o + 1]; m.type[i] = F[o + 9]; m.color[i] = F[o + 10]; m.band[i] = F[o + 11]; m.variant[i] = F[o + 12]; m.brake[i] = F[o + 13];
    m.len[i] = F[o + 14]; m.wid[i] = F[o + 15]; m.lane[i] = F[o + 16]; m.s[i] = F[o + 17]; m.reason[i] = F[o + 18]; m.plen[i] = F[o + 19]; m.path[i * 2 + 1] = F[o + 20];
  };
  function read(A, B) { T.clear(); readFrame(A, first, none, none); m.count = 0; readFrame(B, second, none, none); m.ms = B[AT.carsMs]; }
  function at(k) { for (let q = 0; q < m.count; q++) T.at(m.act[q], k); }
  return m;
}

/** Of the walkers and cyclists: what src/people.js reads of a createPeopleSim(). */
function mirrorPeople() {
  const N = MOST.people, NB = MOST.bikes, f32 = (n) => new Float32Array(n);
  const m = {
    N, NB, state: new Uint8Array(N), look: new Uint16Array(N), pose: new Uint8Array(N), x: f32(N), y: f32(N), z: f32(N), hd: f32(N), speed: f32(N),
    bAlive: new Uint8Array(NB), bx: f32(NB), bz: f32(NB), bh: f32(NB), bv: f32(NB), alive: 0, cyclists: 0, waiting: 0, ms: 0, share: undefined, setShare: null, read, at, clear, writeObstacles,
    used: 0, usedB: 0, // all slots in use lie below these
  };
  const W = track([m.x, m.z, m.y, m.hd, m.speed], [0, 0, 0, 1, 0], [2, 4, 3, 5, 6], 1), C = track([m.bx, m.bz, m.bh, m.bv], [0, 0, 1, 0], [1, 2, 3, 4], 2);
  const walker1 = (F, o) => W.first(F[o], F[o + 1], F, o), bike1 = (F, o) => C.first(F[o], 0, F, o);
  const walker2 = (F, o) => { const i = F[o]; W.second(i, F[o + 1], F, o); m.state[i] = 1; m.look[i] = F[o + 1]; m.pose[i] = F[o + 7]; if (i >= m.used) m.used = i + 1; };
  const bike2 = (F, o) => { const i = F[o]; C.second(i, 0, F, o); m.bAlive[i] = 1; if (i >= m.usedB) m.usedB = i + 1; };
  function clear() { m.state.fill(0); m.bAlive.fill(0); m.used = m.usedB = m.alive = m.cyclists = m.waiting = 0; }
  function read(A, B) {
    W.clear(); C.clear(); readFrame(A, none, walker1, bike1);
    clear(); readFrame(B, none, walker2, bike2);
    m.alive = B[AT.alive]; m.cyclists = B[AT.cyclists]; m.waiting = B[AT.waiting]; m.ms = B[AT.peopleMs];
  }
  function at(k) { for (let i = 0; i < m.used; i++) if (m.state[i]) W.at(i, k); for (let i = 0; i < m.usedB; i++) if (m.bAlive[i]) C.at(i, k); }
  function writeObstacles(ob, person, bike) {
    for (let i = 0; i < m.used; i++) if (m.state[i]) ob.addCircle(m.x[i], m.z[i], PEOPLE.radiusBody, W.speed(0, i), W.speed(1, i), person, m.y[i]);
    for (let i = 0; i < m.usedB; i++) if (m.bAlive[i]) ob.addBox(m.bx[i], m.bz[i], m.bh[i], 0.9, 0.32, C.speed(0, i), C.speed(1, i), bike, NaN); // (its height is not sent)
  }
  return m;
}
