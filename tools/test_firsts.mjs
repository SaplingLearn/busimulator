#!/usr/bin/env node
// The first times of the campus passport (src/passport-firsts.js), each done by the player with the game's own keys, in the world of
// the robot player and with the systems of the game (bikes, cars, trolley, insides, lifts):  node tools/test_firsts.mjs [-v]
//   after each play exactly what was done is in the passport and nothing else, and what is nearly it gives nothing.
// tools/test_passport.mjs asks the same of made-up numbers, for the edges. Nothing is drawn: the insides get a renderer that does nothing.
import { registerHooks } from 'node:module';
import * as THREE from 'three';
import { ARENA, gameDay, goals } from '../src/arena/schedule.js';
import { skyDir } from '../src/clock.js';
import { createDriving } from '../src/driving.js';
import { KIND } from '../src/obstacles.js';
import { FIRSTS, createFirsts, onTrack } from '../src/passport-firsts.js';
import { createPassport } from '../src/passport.js';
import { BENCH, SECRETS, createSecrets } from '../src/passport-secrets.js';
import { SEAL } from '../src/marsh-plaza.js';
import { BIKE_OPT, isElectric } from '../src/bicycle.js';
import { TRACK } from '../src/sports-data.js';
import { DOORS, SECTIONS, createFrame, frameAt, headingOf, toWorld } from '../src/tram-car.js';
import { createTramRide } from '../src/tram-ride.js';
import { SERVICE, stopTimes } from '../src/transit-schedule.js';
import { loadWorld } from './robot/world.mjs';

let bad = 0; const verbose = process.argv.includes('-v'), check = (ok, what, more = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? ` (${more})` : ''}`); return ok; };
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI, began = performance.now();

// ---- the game without its pictures ---------------------------------------------------------------------------------------------
const w = await loadWorld({ bodies: true }), { ctx, player, people, traffic } = w, L = w.layout, ob = ctx.obstacles, col = w.collision, clock = ctx.clock;
const keys = []; globalThis.addEventListener = (kind, fn) => { if (kind === 'keydown') keys.push(fn); };
globalThis.location ??= { href: 'http://localhost/play' };
/** An element of a page that is not there: takes everything, shows nothing. */
const element = () => new Proxy({ style: { setProperty() {} }, classList: { toggle() {}, add() {}, remove() {}, contains: () => false }, dataset: {}, children: [] }, { get: (t, k) => (k in t ? t[k] : typeof k === 'string' && /^(append|replaceChildren|setAttribute|addEventListener|remove|blur)$/.test(k) ? () => {} : k === 'getContext' ? () => new Proxy({}, { get: (_, q) => (q === 'measureText' ? () => ({ width: 1 }) : q === 'createImageData' || q === 'getImageData' ? (a, b, c, d) => ({ data: new Uint8ClampedArray((c ?? a) * (d ?? b) * 4), width: c ?? a, height: d ?? b }) : /Gradient/.test(q) ? () => ({ addColorStop() {} }) : () => {}), set: () => true }) : undefined), set: (t, k, v) => { t[k] = v; return true; } });
globalThis.document = { body: element(), head: element(), createElement: element, getElementById: () => null, addEventListener() {}, hidden: false };
const nothing = () => {}, renderer = new Proxy({ shadowMap: { enabled: true }, info: { render: {}, programs: [] }, capabilities: { isWebGL2: true, maxTextureSize: 4096 }, getRenderTarget: () => null, compileAsync: async () => {}, extensions: { has: () => true, get: () => null } }, { get: (t, k) => (k in t ? t[k] : nothing), set: (t, k, v) => { t[k] = v; return true; } });
ctx.renderer = renderer; ctx.preset = 'low'; ctx.culling = { sphereVisible: () => true, manage() {}, tunables: { bands: {} } };
const hemi = new THREE.HemisphereLight(), key = new THREE.DirectionalLight(); hemi.name = 'daynight-hemi'; key.name = 'daynight-key'; ctx.scene.add(hemi, key, key.target);
clock.day = 3; clock.sunDir = new THREE.Vector3(); player.canFly = false;
const hour = (h) => { clock.hours = h; skyDir(h, 12 * Math.PI / 180, clock.sunDir); clock.sunElevation = Math.asin(clock.sunDir.y); clock.night = clock.sunElevation < 0 ? 1 : 0; };
hour(13);
const passport = ctx.passport = createPassport({ clock, storage: null, known: { first: FIRSTS.map((f) => f.id), secret: SECRETS.map((q) => q.id) } });
const drv = createDriving(ctx, { traffic, people }), ride = createTramRide(ctx, { people }); ctx.ride = ride;
registerHooks({ load: (url, more, next) => (url.endsWith('.css') ? { format: 'module', source: '', shortCircuit: true } : next(url, more)) }); // (a style sheet is nothing here)
const { createInteriors } = await import('../src/interiors.js'), target = { width: 1280, height: 720 }, interiors = createInteriors(ctx, () => target), systems = { ride, interiors }, firsts = createFirsts({ passport, systems }); let secrets = createSecrets({ passport, systems });
console.log(`first times (the world took ${((performance.now() - began) / 1000).toFixed(0)} s)`);

// ---- one picture, in the order of src/main.js -------------------------------------------------------------------------------------
const HZ = 30, P = player.position, push = { x: 0, z: 0, hit: -1 }, F = createFrame(), o = {}; let rooms = false;
function frame(dt = 1 / HZ) {
  clock.seconds += dt; ride.carry(dt); player.update(dt);
  if (!ride.on && !player.indoors && !player.car) { ob.pushOut(P.x, P.z, 0.35, push, KIND.player, P.y); if (push.hit >= 0) player.displace(push.x - P.x, push.z - P.z, dt, 0); }
  passport.update(dt, ctx, interiors); firsts.update(dt, ctx); secrets.update(dt, ctx);
  if (rooms) interiors.update(dt);
  ctx.focus.copy(P); ctx.camera.updateMatrixWorld(); ob.swap(); if (player.car) player.car.body(ob); else ob.addCircle(P.x, P.z, 0.35, 0, 0, KIND.player, P.y);
  ctx.transit.update(clock.seconds, ctx); ride.update(dt);
}
const press = (code) => { let on = true; const e = { code, repeat: false, preventDefault() {}, stopImmediatePropagation() { on = false; } }; for (const f of keys) if (on) f(e); if (on) w.press(code); };
const run = (s, held = [], until = null) => { held.forEach(press); let n = 0; for (; n < s * HZ; n++) { frame(); if (until?.()) break; } held.forEach(w.release); return n / HZ; };
const tap = (code) => { press(code); w.release(code); };
const look = (x, z) => { const e = wrap(player.cameraYaw - Math.atan2(-(x - P.x), -(z - P.z))); w.mouse(Math.max(-90, Math.min(90, e / 0.0024))); };
/** Along points with W, turning the view towards each; true when he got there. */
function along(points, held = ['KeyW'], near = 0.8, most = 60) {
  held.forEach(w.press); let ok = true;
  for (const [x, z] of points) { let n = 0; while (Math.hypot(x - P.x, z - P.z) > near && n++ < most * HZ) { look(x, z); frame(); } if (n > most * HZ) { ok = false; if (verbose) console.log(`       stuck at ${P.x.toFixed(1)}, ${P.y.toFixed(1)}, ${P.z.toFixed(1)} on the way to ${x.toFixed(1)}, ${z.toFixed(1)}`); break; } }
  held.forEach(w.release); return ok;
}
let had = []; const got = () => { const all = passport.list('first').map((g) => g.id ?? g), more = all.filter((i) => !had.includes(i)); had = all; return more.sort().join(' '); };
const gives = (want, what, more = '') => { const g = got(); return check(g === want, `${what}: ${want || 'nothing'}`, [g !== want && `it gave ${g || 'nothing'}`, more].filter(Boolean).join(', ')); };
const again = (id) => { passport.clear(); had = []; void id; };

// ---- nothing by accident: an hour of standing and walking about at noon --------------------------------------------------------------
run(2); for (let q = 0; q < 12; q++) { w.mouse(300 * (q % 3 ? 1 : -2)); run(5, ['KeyW', ...(q % 2 ? ['ShiftLeft'] : [])]); } gives('', 'a minute of walking and running about Marsh Plaza');

// ---- bikes -----------------------------------------------------------------------------------------------------------------------------
console.log('on two wheels');
{
  const list = player.bikes.list, TX = [TRACK.inner, TRACK.outer].map((r) => { let x = 0, z = 0; for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; } return [(2 * x) / r.length, (2 * z) / r.length]; })[0]; void TX;
  /** Mounts the nearest bike of a kind with E and rides `far` m with the keys; false: hemmed in, the next one. */
  function rideOne(electric, far) {
    for (let k = 0; k < list.length; k++) {
      const b = list[k]; if (!b || isElectric(player.bikes.crowd.getKind(k)) !== electric) continue; const s = Math.sin(b.h), c = Math.cos(b.h);
      const spot = [[-1, 0], [1, 0], [0, 1.2], [0, -1.2]].map(([a, u]) => [b.x + c * a - s * u, b.z - s * a - c * u]).find(([x, z]) => col.isFree(x, z, 0.35)); if (!spot) continue;
      player.teleport(...spot, 0); run(0.3); if (!player.byBike) continue; tap('KeyE'); run(4, [], () => player.riding); if (!player.riding) { run(1); continue; } if (!!player.bikePace.pace.electric !== electric) { off(); continue; } // (another one stood nearer)
      let m = 0, x = P.x, z = P.z, still = 0; w.press('KeyW');
      for (let n = 0; n < 90 * HZ && m < far; n++) { frame(); const d = Math.hypot(P.x - x, P.z - z); m += d; x = P.x; z = P.z; still = d < 0.01 ? still + 1 : 0; if (still > 5) w.mouse(120); }
      w.release('KeyW'); if (m < far) { off(); continue; } return { m };
    }
    return null;
  }
  const off = () => { run(6, ['KeyS'], () => (player.speed ?? 0) < 0.2); tap('KeyE'); run(4, [], () => !player.rideState); };
  let r = rideOne(false, 80); check(!!r, 'a bike is taken with E and ridden', r ? `80 m` : ''); gives('', '80 m, and off'); off(); check(!player.rideState, 'E gets off'); run(1);
  r = rideOne(false, 115); gives('bike', '115 m on one without a motor', r ? `${r.m.toFixed(0)} m` : 'no ride'); off();
  r = rideOne(true, 115); gives('electric', '115 m on one with a motor', r ? `${r.m.toFixed(0)} m` : 'no ride'); off();
}

// ---- a car -----------------------------------------------------------------------------------------------------------------------------
console.log('at the wheel');
{
  const { mine, park } = traffic.driven, inBox = (x, z, k, m) => { const s = Math.sin(park.h[k]), c = Math.cos(park.h[k]), dx = x - park.x[k], dz = z - park.z[k]; return Math.abs(-dx * s - dz * c) < park.hl[k] + m && Math.abs(dx * c - dz * s) < park.hw[k] + m; };
  const LONG = 46, able = [...Array(park.n).keys()].filter((k) => park.type[k] < 4 && !traffic.driven.fixed(k));
  /** Parked with `LONG` m of free, level road straight before it: the last of its row. */
  const clear = (k) => { const s = Math.sin(park.h[k]), c = Math.cos(park.h[k]); for (let d = 0; d <= LONG; d += 1) { const x = park.x[k] - s * d, z = park.z[k] - c * d; if (col.boxDepth(x, z, park.h[k], park.hl[k] + 0.2, park.hw[k] + 0.15, 0.2, 1.5) > 0 || Math.abs(w.groundY(x, z) - w.groundY(park.x[k], park.z[k])) > 0.6) return false; if (able.some((j) => j !== k && Math.abs(park.x[j] - x) < 8 && Math.abs(park.z[j] - z) < 8 && [-1, 0, 1].some((u) => inBox(x - s * u * park.hl[k], z - c * u * park.hl[k], j, park.hw[k] + 0.1)))) return false; } return true; };
  const enter = (k) => { const s = Math.sin(park.h[k]), c = Math.cos(park.h[k]); for (const sd of [-1, 1]) for (const u of [0.3, -1, 1.2]) { const x = park.x[k] - s * u + c * sd * (park.hw[k] + 0.55), z = park.z[k] - c * u - s * sd * (park.hw[k] + 0.55); if (!col.isFree(x, z, 0.35)) continue; player.teleport(x, z, park.h[k]); run(0.4); tap('KeyF'); run(1.5, [], () => drv.car.on); if (drv.car.on && drv.car.k === k) return true; if (drv.car.on) { tap('KeyF'); run(1); } } return false; };
  const out = () => { run(5, ['KeyS'], () => mine.v <= 0.05); run(1); tap('KeyF'); run(2, [], () => !drv.car.on); run(0.5); return !drv.car.on; };
  const good = able.filter(clear), dist = (k, x0, z0) => { void k; return Math.hypot(mine.x - x0, mine.z - z0); }; let k = good.find(enter); check(k !== undefined, 'a parked car with a free road before it is taken with E', `${good.length} of ${able.length} have one`);
  if (k !== undefined) {
    const x0 = mine.x, z0 = mine.z; let m = 0;
    const go = (keys_, until) => { let x = mine.x, z = mine.z; run(40, keys_, () => { m += Math.hypot(mine.x - x, mine.z - z); x = mine.x; z = mine.z; return until(); }); };
    const there = (far) => go(['KeyW'], () => dist(k, x0, z0) > far), back = () => { let least = 1e9; go(['KeyS'], () => { if (mine.v > 0) return false; const d = dist(k, x0, z0), past = d > least + 0.02; least = Math.min(least, d); return past || d < 1.2; }); run(2, ['KeyW'], () => mine.v >= -0.05); };
    for (let q = 0; q < 40 && m < 215; q++) { there(8); back(); } gives('', `to and fro before its bay, ${m.toFixed(0)} m`);
    check(out(), 'and out again'); gives('', 'nor for parking it after that'); check(enter(k), 'in once more'); m = 0; const X = mine.x, Z = mine.z; void X; void Z;
    for (let q = 0; q < 5 && m < 215; q++) { there(38); back(); } gives('car', `38 m up the road and back, ${m.toFixed(0)} m in all`);
    there(20); check(out(), 'out, 20 m from the bay'); gives('', 'which is not where it stood');
    check(enter(k), 'in at its new place'); m = 0; const x1 = mine.x, z1 = mine.z, off1 = () => Math.hypot(mine.x - x1, mine.z - z1);
    for (let q = 0; q < 6 && (m < 215 || off1() > 3); q++) { go(['KeyS'], () => off1() > 18); run(2, ['KeyW'], () => mine.v >= 0); go(['KeyW'], () => off1() < 1.5 || dist(k, x0, z0) > 38); run(2, ['KeyS'], () => mine.v <= 0.05); go(['KeyW'], () => off1() > 16 || dist(k, x0, z0) > 38); go(['KeyS'], () => off1() < 1.5); }
    gives('', `never more than 30 m away, ${m.toFixed(0)} m`); out(); got(); passport.clear(); had = [];
    const e = enter(k); if (e) { const x2 = mine.x, z2 = mine.z, d2 = () => Math.hypot(mine.x - x2, mine.z - z2); m = 0; const way = dist(k, x0, z0) > 12 ? ['KeyS', 'KeyW'] : ['KeyW', 'KeyS']; void way; const f = ['KeyW', 'KeyS'];
      for (let q = 0; q < 6 && m < 215; q++) { go([f[0]], () => d2() > 34); if (d2() < 31) break; let least = 1e9; go([f[1]], () => { if (mine.v > 0) return false; const d = d2(), past = d > least + 0.02; least = Math.min(least, d); return past || d < 1.2; }); run(2, [f[0]], () => mine.v >= -0.05); }
      const d = d2(); out(); gives('car parked', 'away, and parked where it was found', `${m.toFixed(0)} m, ${d.toFixed(1)} m from its place`); } else check(false, 'in a third time');
  }
}

// ---- the trolley -----------------------------------------------------------------------------------------------------------------------
console.log('in the trolley');
{
  again(); const times = stopTimes(), T0 = 1_700_000_000, dir = 1, i = 1, st = times.outbound.stops.find((s) => s.id === L.stops[i].id), n = Math.ceil((T0 - st.phase - st.arrive) / SERVICE.headway), at = st.phase + st.arrive + n * SERVICE.headway;
  const bits = ride.usable.get(dir * (i + 1)), k = [0, 1, 2, 3, 4].find((d) => bits & (1 << d)); clock.seconds = at - 3; frameAt(L, dir, L.stops[i].s, F); toWorld(F, SECTIONS[k].door, 2.4, 0, o); player.teleport(o.x, o.z, headingOf(o) + Math.PI / 2);
  run(3 + DOORS.open + 1); tap('KeyE'); run(3, [], () => ride.on && ride.at.w < 0.8); check(ride.on, 'E gets on'); run(20, [], () => ride.at.stop < 0); run(6); gives('', 'standing, from the stop and on');
  for (let q = 0; q < 12 && !ride.seated; q++) { run(4, [], () => /sit down/.test(player.hint)); /* (not before the train is well away from the stop) */ tap('KeyE'); run(0.5); if (!ride.seated) { w.mouse(180); run(0.5, ['KeyW']); run(0.3); } } check(ride.seated, 'E sits down'); run(2); gives('seat', 'on a seat');
  run(2, ['KeyW']); clock.seconds = at + 1e5; run(1); if (ride.on) { ride.off?.(); player.teleport(col.spawn.x, col.spawn.z, 0); run(1); }
}

// ---- lifts and the highest floor -----------------------------------------------------------------------------------------------------------
console.log('up a house');
{
  again(); rooms = true;
  const lifts = async (ref) => { const I = await interiors.visit({ ref, room: undefined, walk: true }); return I; };
  async function up(ref, clicks, first) {
    const I = await lifts(ref), b = I.data, high = Math.max(...b.rooms.map((r) => r.floor)), l = [...b.lifts].sort((x, y) => Math.max(...y.stops.map((s) => b.rooms[s.room].floor)) - Math.max(...x.stops.map((s) => b.rooms[s.room].floor)))[0], room = l.stops.map((s) => b.rooms[s.room]).sort((x, y) => x.y - y.y)[0];
    await interiors.visit({ ref, room: room.i, walk: true }); run(1.5); if (first) gives('', `standing in the lift of a house with ${high + 1} floors`);
    clicks(); tap('KeyE'); run(40, [], () => !interiors.inside || interiors.room.y > room.y + 1 && !player.indoors?.riding); run(2); return { high, at: interiors.room?.floor };
  }
  let r = await up('way/29927783', () => {}, true); // (the panel offers the next floor up)
  gives('lift', 'one floor up with E', `floor ${r.at} of ${r.high}`);
  r = await up('way/29927783', () => tap('End')); gives('top', 'End, E: to the last floor', `floor ${r.at} of ${r.high}`);
  again(); r = await up('way/813732836', () => { tap('End'); }); gives('lift top', 'and in another tall house', `floor ${r.at} of ${r.high}`);
  again(); r = await up('way/277434241', () => {}); gives('lift', 'the stack of books: its second floor is not the top', `floor ${r.at} of ${r.high}`); // floors 1, 2 and 17
  r = await up('way/277434241', () => tap('End')); gives('top', 'and its seventeenth is', `floor ${r.at} of ${r.high}`);
  const upAt = P.y; tap('Home'); tap('KeyE'); run(60, [], () => interiors.room?.floor === 0 && !player.indoors?.riding); run(1); check(upAt > 74 && P.y < 1 && interiors.room?.floor === 0, 'and down again without a stop', `from ${upAt.toFixed(1)} m to ${P.y.toFixed(1)} m`);
  again(); r = await up('way/102385045', () => tap('End')); gives('lift', 'the last floor of a low one', `floor ${r.at} of ${r.high}`);
  // the arena on a game night
  again(); let day = clock.day; while (!gameDay(day)) day++; const g = goals(day)[0].hours; clock.day = day; hour(g - 0.05); const A = await interiors.visit({ ref: ARENA, walk: true }); void A; run(2); gives('', 'in the arena three minutes before a goal'); hour(g + 0.01); run(1); gives('goal', 'and when it falls'); again(); hour(g + 0.3); run(1); gives('', 'too late for it');
  clock.day = day + 3; while (gameDay(clock.day)) clock.day++; hour(g + 0.01); run(1); gives('', 'on an evening without a game'); clock.day = 3; hour(13); interiors.leave(); player.teleport(col.spawn.x, col.spawn.z, 0); run(1); rooms = false; got();
}

// ---- over the bridge ------------------------------------------------------------------------------------------------------------------------
console.log('over the bridge');
{
  again(); const W = w.net.walk, y = (x, z) => w.groundY(x, z, 9), ways = W.edges.filter((e) => [e.a, e.b].some((n) => W.nodeX[n] > -320 && W.nodeX[n] < -200 && W.nodeZ[n] < -150 && W.nodeZ[n] > -335)); void ways;
  // the sidewalk of the deck, from the walking map: from the southern end to the northern one
  const near = (x, z) => [...W.nodeX.keys()].filter((n) => W.adjStart[n + 1] > W.adjStart[n]).sort((a, b) => Math.hypot(W.nodeX[a] - x, W.nodeZ[a] - z) - Math.hypot(W.nodeX[b] - x, W.nodeZ[b] - z))[0];
  const route = (a, b) => { const cost = new Map([[a, 0]]), came = new Map(), open = new Set([a]); while (open.size) { let u = null; for (const n of open) if (u === null || cost.get(n) < cost.get(u)) u = n; open.delete(u); if (u === b) break; for (let k = W.adjStart[u]; k < W.adjStart[u + 1]; k++) { const e = W.edges[W.adjEdge[k]]; if (w.places.banned[e.id]) continue; const v = e.a === u ? e.b : e.a, c = cost.get(u) + Math.hypot(W.nodeX[u] - W.nodeX[v], W.nodeZ[u] - W.nodeZ[v]); if (c < (cost.get(v) ?? 1e9)) { cost.set(v, c); came.set(v, u); open.add(v); } } } const out = []; for (let n = b; n !== undefined; n = came.get(n)) out.push([W.nodeX[n], W.nodeZ[n]]); return out.reverse(); };
  const A = near(-225, -145), B = near(-290, -335), path = route(A, B).filter(([x, z]) => col.border.distance(x, z) > 1.5); if (verbose) console.log('       ', path.map((p) => p.map(Math.round).join(',')).join('  '));
  player.teleport(...path[0], 0); run(0.5); let top = 0; const half = path.findIndex((p) => p[1] < -240), ok1 = along(path.slice(1, half + 1), ['KeyW', 'ShiftLeft'], 1.2); top = P.y; const ok2 = along(path.slice(0, half).reverse(), ['KeyW', 'ShiftLeft'], 1.2);
  check(ok1 && ok2, 'half over and back', `${top.toFixed(1)} m up in the middle, ${path.length} points`); gives('', 'to the middle and back');
  const ok3 = along(path, ['KeyW', 'ShiftLeft'], 1.2); check(ok3, 'from bank to bank', `at ${P.x.toFixed(0)}, ${P.z.toFixed(0)}`); gives('bridge', 'over it on foot'); void y;
  // round a few blocks, on the sidewalks
  again(); secrets = createSecrets({ passport, systems }); const corners = [[330, 30], [584, 58], [586, -90], [347, -104]].map(([x, z]) => near(x, z)), legs = corners.map((a, i) => route(a, corners[(i + 1) % 4])), round = legs.flat(); let long = 0; for (let i = 1; i < round.length; i++) long += Math.hypot(round[i][0] - round[i - 1][0], round[i][1] - round[i - 1][1]);
  player.teleport(...round[0], 0); run(0.5); const half2 = legs[0].concat(legs[1]); along(half2, ['KeyW', 'ShiftLeft'], 1.2); along([...half2].reverse(), ['KeyW', 'ShiftLeft'], 1.2); check(!passport.has('secret', 'loop'), 'two sides of the blocks and back: no secret'); const okR = along(round, ['KeyW', 'ShiftLeft'], 1.2); check(okR && passport.has('secret', 'loop'), 'round the blocks: the long way', `${long.toFixed(0)} m`); got();
  again(); player.canFly = true; player.teleport(-225, -140, 0); run(0.5); tap('Space'); run(0.12); tap('Space'); run(1.2, ['Space']); const up = player.flying; along([[-262, -240], [-290, -326]], ['KeyW'], 4); check(up, 'Space twice takes off'); gives('air', 'over it in the air'); tap('Space'); run(0.12); tap('Space'); run(6, ['ShiftLeft'], () => !player.flying); player.canFly = false; run(3);
}

// ---- round the track ------------------------------------------------------------------------------------------------------------------------
console.log('round the track');
{
  again(); const I = TRACK.inner, O = TRACK.outer, mid = [0, 0]; for (let i = 0; i < I.length; i += 2) { mid[0] += (2 * I[i]) / I.length; mid[1] += (2 * I[i + 1]) / I.length; }
  const ring = []; for (let q = 0; q < 72; q++) { const a = (q / 72) * 2 * Math.PI; let lo = 0, hi = 0; for (let r = 2; r < 140; r += 0.25) if (onTrack(mid[0] + Math.sin(a) * r, mid[1] + Math.cos(a) * r)) { lo ||= r; hi = r; } ring.push([mid[0] + Math.sin(a) * (lo * 0.6 + hi * 0.4), mid[1] + Math.cos(a) * (lo * 0.6 + hi * 0.4)]); } void O;
  const start = ring.findIndex(([x, z]) => col.isFree(x, z, 0.4) && (!col.border || col.border.distance(x, z) > 1)), turn = [...ring.slice(start), ...ring.slice(0, start)];
  player.teleport(...turn[0], 0); run(0.3); const h = along(turn.slice(1, 50), ['KeyW', 'ShiftLeft'], 1.5); gives('', 'two thirds of a lap'); const back = along(turn.slice(0, 49).reverse(), ['KeyW', 'ShiftLeft'], 1.5); gives('', 'and back again the same way');
  const all = along([...turn.slice(1), turn[0], turn[1]], ['KeyW', 'ShiftLeft'], 1.5); check(h && back && all, 'nothing stands in the way'); gives('lap', 'once round');
}

// ---- the sun ---------------------------------------------------------------------------------------------------------------------------------
console.log('the sun');
{
  again(); player.teleport(col.spawn.x, col.spawn.z, 0); const list = []; for (let h = 0; h < 24; h += 1 / 60) { hour(h); run(0.3); if (passport.has('first', 'sunrise') && !list.length) list.push(h); }
  gives('sunrise', 'a whole day outside', `at ${Math.floor(list[0])}:${String(Math.round((list[0] % 1) * 60)).padStart(2, '0')}`); check(list[0] > 4 && list[0] < 6.5, 'when it comes up, not when it goes down');
  again(); rooms = true; hour(12); await interiors.visit({ ref: 'way/29927783', walk: true }); for (let h = 4; h < 8; h += 1 / 30) { hour(h); run(0.3); } gives('', 'not from bed'); interiors.leave();
}
// ---- the secrets ------------------------------------------------------------------------------------------------------------------------------
console.log('six secrets');
{
  hour(13); rooms = false; const only = (want, what, more = '') => { const l = passport.list('secret').join(' '); return check(l === want, `${what}: ${want || 'nothing'}`, [l !== want && `it gave ${l || 'nothing'}`, more].filter(Boolean).join(', ')); }, anew = () => { again(); secrets = createSecrets({ passport, systems }); };
  // the bench: he walks up to it and looks where it looks
  anew(); const bx = BENCH.x + BENCH.look[0] * 0.9, bz = BENCH.z + BENCH.look[1] * 0.9; let from = null; for (let a = 0; a < 6.28 && !from; a += 0.3) { const x = bx + Math.sin(a) * 4, z = bz + Math.cos(a) * 4; if ([4, 3, 2, 1].every((q) => col.isFree(bx + Math.sin(a) * q, bz + Math.cos(a) * q, 0.35))) from = [x, z]; }
  if (check(!!from, 'there is a way to the bench')) { player.teleport(...from, 0); run(0.5); along([[bx, bz]], ['KeyW'], 0.5); run(1); only('', 'at the bench'); for (let q = 0; q < 40; q++) { look(P.x + BENCH.look[0] * 9, P.z + BENCH.look[1] * 9); frame(); } run(5); only('bench', 'looking at the wall with it'); }
  // the echo: a bike with a bell, on the boardwalk
  anew(); let bike = null; const list = player.bikes.list; for (let k = 0; k < list.length && !bike; k++) { const b = list[k], s = Math.sin(b.h), c = Math.cos(b.h), spot = [[-1, 0], [1, 0], [0, 1.2], [0, -1.2]].map(([a, u]) => [b.x + c * a - s * u, b.z - s * a - c * u]).find(([x, z]) => col.isFree(x, z, 0.35)); if (!spot || !(player.bikes.crowd.getOptions(k) & BIKE_OPT.bell)) continue; player.teleport(...spot, 0); run(0.3); tap('KeyE'); run(4, [], () => player.riding); if (player.riding) bike = b; else run(1); }
  const before = player.rings; tap('KeyR'); run(0.5); check(!!bike && player.rings === before + 1, 'R rings on a bike of the street'); only('', 'in the street');
  run(6, ['KeyS'], () => player.speed < 0.2); tap('KeyE'); run(4, [], () => !player.rideState); const y0 = w.groundY(-262, -222, -1); check(y0 < 1.5 && col.isFree(-262, -222, 0.5, y0 + 0.1, y0 + 1.7), 'the boardwalk under the bridge has room for a bike', `${y0.toFixed(1)} m`);
  // the last stop
  anew(); const times = stopTimes(), dir = 1, end = L.stops.length - 1, l = times.outbound.stops, st = l.at(-2), n = Math.ceil((1_700_000_000 - st.phase - st.arrive) / SERVICE.headway), si = L.stops.findIndex((q) => q.id === st.id), k = [0, 1, 2, 3, 4].find((d) => ride.usable.get(dir * (si + 1)) & (1 << d)); void end; clock.seconds = st.phase + st.arrive + n * SERVICE.headway - 3; frameAt(L, dir, L.stops[si].s, F); toWorld(F, SECTIONS[k].door, 2.4, 0, o); player.teleport(o.x, o.z, headingOf(o) + Math.PI / 2);
  run(3 + DOORS.open + 1); tap('KeyE'); run(3, [], () => ride.on && ride.at.w < 0.8); check(ride.on, 'on at the last stop but one'); run(4); only('', 'on the way'); run(400, [], () => !ride.on); run(1); only('last', 'and still in it when it turns back');
  // the arena at night
  anew(); rooms = true; let quiet = 3; while (gameDay(quiet)) quiet++; clock.day = quiet; hour(23); await interiors.visit({ ref: ARENA, room: 'lobby', walk: true }); run(1); only('', 'in the lobby of the arena at night'); await interiors.visit({ ref: ARENA, room: 'arena bowl', walk: true }); run(1); only('seats', 'in its bowl'); interiors.leave(); rooms = false; clock.day = 3; hour(13); player.teleport(col.spawn.x, col.spawn.z, 0); run(0.5);
  // over the plaza
  anew(); const by = SEAL.r + 1.6, wayOver = []; for (const q of [by, -by]) for (const t of [0, Math.PI / 4, Math.PI / 2, -Math.PI / 4]) { const c = Math.cos(t), s = Math.sin(t), p = [-13, -8, -4, 0, 4, 8, 13].map((u) => [SEAL.x + c * u - s * q, SEAL.z + s * u + c * q]); if (p.every(([x, z]) => col.isFree(x, z, 0.4))) wayOver.push(p); }
  if (check(wayOver.length > 0, 'there is a free way over the plaza beside the seal', `${wayOver.length}`)) { const p = wayOver[0]; player.teleport(...p[0], 0); run(0.5); for (let q = 0; q < 4; q++) along(q % 2 ? [...p].reverse() : p, ['KeyW'], 0.6); only('', 'four times over it', `${secrets.crossed}`); along(p, ['KeyW'], 0.6); only('seal', 'five'); }
}
console.log(bad ? `${bad} FAILED` : 'every first time is had by doing it', `(${((performance.now() - began) / 1000).toFixed(0)} s)`);
process.exit(bad ? 1 : 0);
