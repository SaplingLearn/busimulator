// The behaviour of pedestrians and cyclists: who is where, going where, waiting for what. No
// rendering (no three.js): src/people.js draws it, tools/test_people.mjs runs it headless.
//
//   const sim = createPeopleSim({ net, signals, collision, layout, places, obstacles, seed })
//   sim.reset(T, hours, fx, fz)          warm start around focus (fx, fz) at clock seconds T:
//                                        spots filled, walkers spread along their routes, then
//                                        WARM_SECONDS simulated so queues at reds have formed
//   sim.step(dt, T, hours, fx, fz)       advance; T = clock seconds after the step
//   sim.writeObstacles(obstacles)        add every walker and cyclist (ctx.obstacles)
//   sim.setMovers(list, at)              those of an event who move (src/happenings/): how many, then x, z, vx, vz of each; read every step
//   sim.setKeep(list)                    discs x, z, r where nobody stands about: something takes place there
//   sim.setPosts(list)                  thin things on the pavement that people walk round: x, z, radius, foot of each
//   sim.setClasses(on)                   it is a day with classes: when one ends people stream out of the buildings (src/class-times.js). Off unless told
//   sim.setShare(k)                      k (0..1) of the usual number, for a slower computer. The stops keep their
//                                        people. While it runs the number falls out of sight and grows from
//                                        outside the area; reset() starts with it
//   sim.visible = (x, y, z) => bool      set by the renderer: can the camera see this point?
//                                        (people appear and vanish only where it cannot)
//
// State is kept in typed arrays indexed by walker (0..capacity-1) and cyclist; see the fields
// returned at the bottom. Nothing is allocated per step except when collision.resolve() has to
// push someone out of a wall (rare).
//
// Walkers follow routes on the walk graph (src/roadnet.js walk) with a carrot a little ahead on
// the route, offset sideways by a personal lane (keep right, spread over the sidewalk), so corners
// are cut and nobody walks the centre line. At a crossing they decide at the kerb: signal 'walk',
// or a gap in the traffic for an unsignalized one, or (a few) a jaywalk when the road is empty;
// otherwise they wait in a loose cluster. Once on a crossing they finish it. They steer around
// each other, the player and vehicles (ctx.obstacles, last frame), and stop rather than walk into
// a moving vehicle.

import { landY } from './land.js';
import { DRIVEN } from './obstacles.js';
import { CAR, DOORS, SECTIONS, alightAt, alighting, doorS, served } from './tram-car.js';
import { stopTimes, B_BRANCH_LINE, SERVICE } from './transit-schedule.js';
import { SPOT, SEAT_HEIGHT } from './people-places.js';
import { SPOT_FIELDS } from './poses.js';
import { POSE, FEET, SIT_TIME, seated, ease } from './poses.js';
import { letOut, lull, sinceClass } from './class-times.js';
import { CLASS_DOORS } from './class-doors.js';
export { POSE };

/** sqrt(a² + b²): Math.hypot takes a rest argument and allocates on every call. */
const hyp = (a, b) => Math.sqrt(a * a + b * b);

export const ST = { dead: 0, walk: 1, waitX: 2, goto: 3, idle: 4, follow: 5 };
const ACT = { none: 0, spot: 1, vanish: 2, route: 3, wander: 4, groupStand: 5, board: 6 };
const GOAL = { edge: 0, front: 1, spot: 2, wander: 3, through: 4 };
const K = { player: 0, person: 1, bike: 2, car: 3, bus: 4, train: 5, other: 6 }; // src/obstacles.js KIND

export const PEOPLE = {
  capacity: 250,
  movers: 32,              // of setMovers()
  bikeCapacity: 30,
  thinBeyond: 25,          // m: fewer wanted (setShare): out of view and at least this far from the focus they go
  radius: 220,             // m: walkers are simulated within this of the focus
  bikeRadius: 240,
  WARM_SECONDS: 36,
  WARM_DT: 0.2,
  maxRoute: 160,           // nodes per stored route
  radiusBody: 0.28,
  look: 2.0,               // m: carrot ahead on the route
  jayShare: 0.07,          // walkers who cross on red when the road is empty
};

const TAU = Math.PI * 2;
const wrap = (a) => a - Math.round(a / TAU) * TAU;
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How busy the street is at `hours` (0..1): classes on the hour, quiet at night. */
export function busyness(hours) {
  const h = ((hours % 24) + 24) % 24;
  let f = allDay(h);
  if (h > 7.8 && h < 18.4) { // between classes: everyone is out
    const m = h - Math.round(h);
    f += 0.3 * Math.exp(-(((m + 0.02) / 0.09) ** 2));
  }
  return clamp(f, 0.05, 1);
}
/** The same without the minutes round the full hour: `usual` on a day with classes (setClasses). */
function allDay(h) {
  let f;
  if (h < 5) f = 0.17 - 0.08 * smooth(0, 3, h);
  else if (h < 7.5) f = 0.09 + 0.53 * smooth(5, 7.5, h);
  else if (h < 18) f = 0.62;
  else if (h < 23) f = 0.62 - 0.32 * smooth(18, 23, h);
  else f = 0.3 - 0.13 * smooth(23, 24, h);
  return f;
}
/** So many times that walk then: fewer just before a class ends, then everybody at once. */
const rush = (hours) => { const f = allDay(hours); return clamp(f - 0.06 * lull(hours) + 0.38 * letOut(hours), 0.05, 1) / f; };
/** How many sit out on the lawns (share of the grass spots taken): fine afternoons, ~12-17 h
 *  (b5 (e)4); a few in the morning and evening; nobody after the 22:00 close. */
export function lawnFactor(hours) {
  const h = ((hours % 24) + 24) % 24;
  if (h < 8 || h >= 22) return 0;
  if (h < 12) return 0.04 + 0.12 * smooth(8, 12, h);
  if (h < 17) return 0.4;
  return 0.4 - 0.35 * smooth(17, 21, h);
}
/** 0 day .. 1 night, for the destination mix. */
const nightness = (h) => { h = ((h % 24) + 24) % 24; return h >= 21 || h < 6 ? 1 : h >= 18.5 ? smooth(18.5, 21, h) : h < 7 ? 1 - smooth(6, 7, h) : 0; };

function mulberry(seed) {
  const st = new Uint32Array(1); st[0] = seed >>> 0; // state in a typed array: no boxed number per draw
  return () => { st[0] += 0x6d2b79f5; let t = st[0] | 0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function createPeopleSim({ net, signals, collision, layout, places, seed = 1, options = {} }) {
  const P = { ...PEOPLE, ...options };
  const N = P.capacity, NB = P.bikeCapacity, MR = P.maxRoute;
  const W = net.walk, nX = W.nodeX, nZ = W.nodeZ, nN = W.nodes.length;
  const edges = W.edges, crossings = net.crossings;
  let spots = places.spots; const hot = places.hotspots, roadEdge = places.roadEdge;
  const R = P.radius, RB = P.bikeRadius, BODY = P.radiusBody;

  // ---- walker state ------------------------------------------------------------------------
  const state = new Uint8Array(N), act = new Uint8Array(N), goal = new Uint8Array(N), pose = new Uint8Array(N), idlePose = new Uint8Array(N);
  const x = new Float32Array(N), z = new Float32Array(N), y = new Float32Array(N), hd = new Float32Array(N);
  const vx = new Float32Array(N), vz = new Float32Array(N), speed = new Float32Array(N), pref = new Float32Array(N);
  const lat = new Float32Array(N), aim = new Float32Array(N), nearWall = new Uint8Array(N), rise = new Float32Array(N), round = new Float32Array(N);
  const wx = new Float32Array(N), wz = new Float32Array(N);
  const tx = new Float32Array(N), tz = new Float32Array(N), tYaw = new Float32Array(N), ty = new Float32Array(N);
  const timer = new Float32Array(N), still = new Float32Array(N), stuck = new Float32Array(N), waited = new Float32Array(N);
  const look = new Uint16Array(N), trait = new Float32Array(N), jay = new Uint8Array(N), phoneWait = new Uint8Array(N);
  const leader = new Int16Array(N).fill(-1), gslot = new Float32Array(N), gsize = new Uint8Array(N);
  const spotOf = new Int32Array(N).fill(-1), dest = new Int32Array(N).fill(-1);
  const rN = new Int32Array(N * MR), rE = new Int32Array(N * MR), rLen = new Int16Array(N), rK = new Int16Array(N);
  const cleared = new Int16Array(N).fill(-1);   // route segment index of a crossing this walker may enter
  const waitKey = new Int32Array(N).fill(-1), waitBit = new Int8Array(N).fill(-1);
  const enteredX = new Int32Array(N).fill(-1);  // crossing id entered (events for tests)
  const enteredAt = new Float64Array(N), enteredState = new Uint8Array(N), enteredJay = new Uint8Array(N);
  const onEdgeCrossing = new Int32Array(N).fill(-1);
  let spotOcc = new Int32Array(spots.n).fill(-1);
  const spotsPerHot = new Float32Array(hot.length);
  const countSpots = () => { spotsPerHot.fill(0); for (let s = 0; s < spots.n; s++) if (spots.hot[s] >= 0) spotsPerHot[spots.hot[s]]++; };
  countSpots();
  /** The places to be used instead of places.spots (src/seats.js). Who is at one goes on standing or sitting there. */
  function setSpots(list) {
    const n = (list.length / SPOT_FIELDS) | 0, of = (k, A) => A.from({ length: n }, (_, s) => list[s * SPOT_FIELDS + k]), old = spots;
    spots = { n, x: of(0, Float32Array), z: of(1, Float32Array), y: of(2, Float32Array), h: of(3, Float32Array), kind: of(4, Uint8Array), hot: of(5, Int16Array), node: of(6, Int32Array) };
    spotOcc = new Int32Array(n).fill(-1);
    for (let i = 0; i < used; i++) { // (they are the same place if they are on it)
      const o = state[i] ? spotOf[i] : -1; if (o < 0) continue;
      let to = -1; for (let s = 0; s < n && to < 0; s++) if (spotOcc[s] < 0 && spots.kind[s] === old.kind[o] && hyp(spots.x[s] - old.x[o], spots.z[s] - old.z[o]) < 0.05) to = s;
      spotOf[i] = to; if (to >= 0) spotOcc[to] = i; else kill(i);
    }
    countSpots(); lastListH = -99; // (the lists round the player anew)
  }
  const waitMask = new Uint32Array(crossings.length * 2);
  const hwCache = new Float32Array(edges.length).fill(NaN);
  let alive = 0;
  let used = 0, usedB = 0; // walkers' and cyclists' slots in use lie below these: the loops of a step stop there

  // ---- cyclist state ----------------------------------------------------------------------
  const bAlive = new Uint8Array(NB), bw = new Int32Array(NB).fill(-1), bs = new Float32Array(NB), bv = new Float32Array(NB), bPref = new Float32Array(NB);
  const bx = new Float32Array(NB), bz = new Float32Array(NB), bh = new Float32Array(NB), bLat = new Float32Array(NB), bObey = new Uint8Array(NB);
  const bNose = new Float32Array(NB), bBack = new Float32Array(NB); // s it has stood before the nose of a car that stands; then: s it still keeps back, and lets it by
  const bvx = new Float32Array(NB), bvz = new Float32Array(NB), bFresh = new Uint8Array(NB), bLook = new Uint16Array(NB);
  const bikes = net.bikeways;
  // where no bikeway leads on a rider takes the car lane (b.exits), near its right edge, until one begins again (b.enter)
  const bl = new Int32Array(NB).fill(-1), bFree = new Uint8Array(NB), by = new Float32Array(NB), bSide = new Float32Array(NB), bNext = new Int32Array(NB).fill(-1); // the car lane (-1: on bikeway bw); steering for its line; height; metres it wants to be right of the lane's middle
  const joins = new Map(); // car lane -> [s, bikeway, s, bikeway ...]
  // a bikeway that ends where only cars may go on, and those that lead to nothing else: nobody turns into them
  const blind = new Uint8Array(bikes.length), goesOn = (b) => b.isSink || b.exits.length > 0 || b.next.some((n) => !blind[n]);
  for (let more = true; more;) { more = false; for (const b of bikes) if (!blind[b.id] && !goesOn(b)) { blind[b.id] = 1; more = true; } }
  const after = bikes.map((b) => b.next.filter((n) => !blind[n]));
  for (const b of bikes) if (!blind[b.id]) for (const e of b.enter ?? []) { if (!joins.has(e.lane)) joins.set(e.lane, []); joins.get(e.lane).push(e.s, b.id); }
  // per bikeway: the signalized car lane whose stop line it waits at, and where (s) to wait
  const bStopLane = new Int32Array(bikes.length).fill(-1), bStopS = new Float32Array(bikes.length);
  {
    const o = { x: 0, z: 0, heading: 0 }, e = { x: 0, z: 0, heading: 0 };
    const stopLanes = net.lanes.filter((l) => l.stop && (l.stop.control === 'signal' || l.stop.control === 'rail'));
    for (const b of bikes) {
      if (b.kind === 'connector' || b.length < 4) continue;
      net.sampleLane(b, b.length, e);
      let best = -1, bd = 14;
      for (const l of stopLanes) {
        net.sampleLane(l, l.stop.s, o);
        const d = hyp(o.x - e.x, o.z - e.z);
        if (d < bd && Math.abs(wrap(o.heading - e.heading)) < 0.6) { bd = d; best = l.id; }
      }
      if (best >= 0) {
        net.sampleLane(best, net.lanes[best].stop.s, o);
        // nearest s on the bikeway to the stop line, a metre short of it
        let bsBest = b.length, bdd = 1e9;
        for (let s = Math.max(0, b.length - 30); s <= b.length; s += 0.5) { net.sampleLane(b, s, e); const d = hyp(e.x - o.x, e.z - o.z); if (d < bdd) { bdd = d; bsBest = s; } }
        bStopLane[b.id] = best; bStopS[b.id] = Math.max(0, bsBest - 1.2);
      }
    }
  }
  /** Metres from (x, z) to the middle of the nearest cycle track, or 9 if none is within about two metres. */
  const trackAt = (() => {
    const C = 2, cells = new Map(), o = { x: 0, z: 0, heading: 0 }, key = (i, j) => i * 65536 + j;
    for (const b of bikes) for (let s = 0; s <= b.length; s += 0.5) {
      net.sampleLane(b, s, o);
      const k = key(Math.floor(o.x / C) + 32768, Math.floor(o.z / C) + 32768);
      if (!cells.has(k)) cells.set(k, []); cells.get(k).push(o.x, o.z);
    }
    return (px, pz) => {
      let best = 81; const i = Math.floor(px / C) + 32768, j = Math.floor(pz / C) + 32768;
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const l = cells.get(key(i + a, j + b)); if (l) for (let q = 0; q < l.length; q += 2) { const d = (l[q] - px) ** 2 + (l[q + 1] - pz) ** 2; if (d < best) best = d; } }
      return Math.sqrt(best);
    };
  })();
  const OFF_TRACK = 1, OFF_KERB = 0.35, OFF_KERB_BIKE = 0.6; // m from its middle: there a rider gets past
  const bikeMid = new Float32Array(bikes.length * 2);
  { const o = { x: 0, z: 0, heading: 0 }; for (const b of bikes) { net.sampleLane(b, b.length / 2, o); bikeMid[2 * b.id] = o.x; bikeMid[2 * b.id + 1] = o.z; } }

  // ---- transit: when a train stands at which platform ---------------------------------------
  const times = stopTimes(B_BRANCH_LINE, SERVICE);
  const stopIndex = new Map((layout?.stops ?? []).map((s, i) => [s.id, i]));
  // [stopIdx, side, arrive, depart, phase]
  const dwells = [];
  for (const [dirName, side] of [['outbound', 1], ['inbound', -1]]) for (const st of times[dirName].stops) if (stopIndex.has(st.id)) dwells.push([stopIndex.get(st.id), side, st.arrive, st.depart, st.phase]);
  const platformOf = new Int32Array(Math.max(1, (layout?.stops.length ?? 0) * 2)).fill(-1);
  places.platforms.forEach((p, k) => { platformOf[p.stop * 2 + (p.side > 0 ? 0 : 1)] = k; });
  const dwellState = new Float32Array(platformOf.length).fill(-1); // seconds into the dwell, or -1
  const dwellDone = new Uint8Array(platformOf.length), tripOf = new Int32Array(platformOf.length);
  const mod = (a, n) => ((a % n) + n) % n;

  // ---- RNG, local node lists ------------------------------------------------------------------
  let rng = mulberry(seed);
  const localN = new Int32Array(nN), localW = new Float32Array(nN); let nLocal = 0, wLocal = 0;
  const edgeN = new Int32Array(nN); let nEdge = 0;
  const frontN = new Int32Array(nN); let nFront = 0;
  const hotW = new Float32Array(hot.length); let hotSum = 0;
  const localB = new Int32Array(bikes.length), localBW = new Float32Array(bikes.length); let nLocalB = 0, wLocalB = 0;
  let fx = 0, fz = 0, hours = 12, night = 0, busy = 0.6, usual = 0.6, T = 0, frame = 0, warming = false, areaFactor = 1;
  let lfx = 1e9, lfz = 1e9, lastListH = -1, areaWeight = 0;
  const AREA_REF = options.areaRef ?? 330; // the summed node weight of a busy stretch of Comm Ave (Marsh Plaza: about 390)

  const SEAT_KIND = (k) => k === SPOT.bench || k === SPOT.sit || k === SPOT.table, seatN = [], restN = []; // the seats round the player; with the places on the lawns
  /** The share of the seats that is taken: about noon more than at breakfast, few at night. */
  const { lawns = 1, seats = 1 } = options, onLawns = (h) => lawns * lawnFactor(h); // (the season: src/season-choice.js)
  const seatShare = () => (0.06 + 0.42 * usual * (1 - 0.8 * night)) * share * seats;
  /** At the full share: how likely somebody sits or stands at spot s (not at a stop), how many groups talk on a plaza. */
  const usualAt = (s) => { const k = spots.kind[s]; return k === SPOT.grass ? onLawns(hours) : SEAT_KIND(k) ? seatShare() / share : spots.hot[s] >= 0 && hot[spots.hot[s]].kind === 'dorm' ? 0.3 + 0.25 * night : 0.08 + 0.7 * usual * (1 - night * 0.6); };
  const usualGroups = () => (1 + 4 * usual) * (1 - 0.7 * night);
  const atStop = (k) => k === SPOT.platform || k === SPOT.bus, GROUP = 2.6; // people in a group on average (spawnStandingGroup)
  let resting = 0; // so many sit and stand round the focus at the full share, those at the stops left out
  function refreshLists() {
    nLocal = 0; wLocal = 0; nEdge = 0; nFront = 0;
    const R2 = R * R, Re = (R * 0.8) ** 2;
    let wsum = 0;
    for (let n = 0; n < nN; n++) {
      const dx = nX[n] - fx, dz = nZ[n] - fz, d2 = dx * dx + dz * dz;
      if (d2 > R2) continue;
      const w = places.nodeDay[n] * (1 - night) + places.nodeNight[n] * night;
      if (w <= 0 || places.roadClear(nX[n], nZ[n]) < 0.6) continue; // not a node at the road's edge
      wsum += w;
      if (!places.onCrossing[n]) { localN[nLocal] = n; wLocal += w; localW[nLocal++] = wLocal; }
      if (d2 > Re && d2 < (R * 0.97) ** 2 && !places.onCrossing[n]) edgeN[nEdge++] = n;
      if (places.frontage[n]) frontN[nFront++] = n;
    }
    areaWeight = wsum;
    areaFactor = clamp(wsum / AREA_REF, 0.3, 1);
    hotSum = 0;
    for (let k = 0; k < hot.length; k++) {
      const h = hot[k], d = hyp(h.x - fx, h.z - fz);
      hotW[k] = d < R - 10 && h.nodes.length ? (h.day * (1 - night) + h.night * night) * (h.kind === 'lawn' ? onLawns(hours) / 0.5 : 1) : 0;
      if (h.kind === 'platform' || h.kind === 'bus') hotW[k] /= share; // of fewer people more go to the stops
      hotSum += hotW[k];
    }
    resting = 0;
    if (share < 1) {
      for (let s = 0; s < spots.n; s++) if (!atStop(spots.kind[s]) && hyp(spots.x[s] - fx, spots.z[s] - fz) <= R - 5) resting += usualAt(s);
      for (let k = 0; k < hot.length; k++) if (hot[k].kind === 'plaza' && hotW[k]) resting += Math.round(usualGroups()) * GROUP;
    }
    seatN.length = restN.length = 0;
    for (let s = 0; s < spots.n; s++) if ((SEAT_KIND(spots.kind[s]) || spots.kind[s] === SPOT.grass) && hyp(spots.x[s] - fx, spots.z[s] - fz) < R - 12) { restN.push(s); if (SEAT_KIND(spots.kind[s])) seatN.push(s); }
    nLocalB = 0; wLocalB = 0;
    for (const b of bikes) {
      if (blind[b.id]) continue;
      const dx = bikeMid[2 * b.id] - fx, dz = bikeMid[2 * b.id + 1] - fz;
      if (dx * dx + dz * dz > RB * RB || b.kind === 'connector') continue;
      const w = b.length * (b.kind === 'track' ? 3 : b.kind === 'lane' ? 2 : 0.6);
      wLocalB += w; localB[nLocalB] = b.id; localBW[nLocalB++] = wLocalB;
    }
    if (classes) doorsRound();
    lfx = fx; lfz = fz; lastListH = hours;
  }
  function pickWeighted(cum, n, total) {
    const r = rng() * total;
    let lo = 0, hi = n - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < r) lo = m + 1; else hi = m; }
    return lo;
  }

  // ---- route planning: A* on preallocated arrays ---------------------------------------------
  const gS = new Float32Array(nN), parE = new Int32Array(nN), stamp = new Uint32Array(nN), closed = new Uint32Array(nN);
  const heapN = new Int32Array(edges.length * 2 + 16), heapF = new Float32Array(edges.length * 2 + 16);
  let stampNow = 0, hs = 0, planCalls = 0, planIters = 0;
  const PLAN_BUDGET = 12000; // node expansions per step (about 2-3 ms)
  const tmpRoute = new Int32Array(4096), tmpEdge = new Int32Array(4096);
  function heapPush(n, f) { let i = hs++; heapN[i] = n; heapF[i] = f; while (i > 0) { const p = (i - 1) >> 1; if (heapF[p] <= heapF[i]) break; const tn = heapN[p], tf = heapF[p]; heapN[p] = heapN[i]; heapF[p] = heapF[i]; heapN[i] = tn; heapF[i] = tf; i = p; } }
  function heapPop() { const top = heapN[0]; hs--; if (hs > 0) { heapN[0] = heapN[hs]; heapF[0] = heapF[hs]; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < hs && heapF[l] < heapF[m]) m = l; if (r < hs && heapF[r] < heapF[m]) m = r; if (m === i) break; const tn = heapN[m], tf = heapF[m]; heapN[m] = heapN[i]; heapF[m] = heapF[i]; heapN[i] = tn; heapF[i] = tf; i = m; } } return top; }
  // Paths on the map that lead through something solid (a wall, a planter that was put there later): looked at once, when a
  // route first comes by.
  const looked = new Uint8Array(edges.length); // 1: there is a way through, 2: none
  function shut(e) {
    if (looked[e.id]) return looked[e.id] === 2;
    const ax = nX[e.a], az = nZ[e.a], ex = nX[e.b] - ax, ez = nZ[e.b] - az, L = hyp(ex, ez) || 1e-3;
    let ok = true;
    for (let s = 0; s <= L && ok; s += 0.5) {
      const px = ax + ex / L * s, pz = az + ez / L * s, gy = places.groundY(px, pz) - landY(px, pz);
      ok = false;
      for (let o = 0; o <= 2.5 && !ok; o += 0.35) ok = collision.isFree(px - ez / L * o, pz + ex / L * o, 0.24, gy, gy + 1.7) || (o > 0 && collision.isFree(px + ez / L * o, pz - ex / L * o, 0.24, gy, gy + 1.7));
    }
    looked[e.id] = ok ? 1 : 2;
    return !ok;
  }
  /** Plan i's route from node a to node b. false if there is none (within the area). */
  function plan(i, a, b) {
    if (a < 0 || b < 0 || a === b) return false;
    stampNow++; hs = 0;
    const hx = nX[b], hz = nZ[b], lim2 = (R + 60) ** 2;
    gS[a] = 0; stamp[a] = stampNow; parE[a] = -1;
    heapPush(a, hyp(nX[a] - hx, nZ[a] - hz));
    let found = false, it = 0;
    planCalls++;
    // a cap per search and a budget per step: one frame never spends more than a few ms on routes
    // (a walker who gets no route this frame tries again later)
    if (!warming && planIters > PLAN_BUDGET) return false;
    const cap = warming ? 6000 : Math.min(4000, PLAN_BUDGET - planIters + 200);
    while (hs > 0 && it++ < cap) {
      const v = heapPop();
      if (closed[v] === stampNow) continue;
      closed[v] = stampNow;
      if (v === b) { found = true; break; }
      for (let k = W.adjStart[v]; k < W.adjStart[v + 1]; k++) {
        const e = edges[W.adjEdge[k]], o = e.a === v ? e.b : e.a;
        if (closed[o] === stampNow || places.banned[e.id] || shut(e)) continue;
        const ox = nX[o] - fx, oz = nZ[o] - fz;
        if (ox * ox + oz * oz > lim2) continue;
        const c = e.kind === 'crossing' ? e.length * 1.4 + 7 : roadEdge[e.id] ? e.length * 1.4 + 5 : e.kind === 'steps' ? e.length * 1.3 : e.length;
        const g = gS[v] + c;
        if (stamp[o] !== stampNow || g < gS[o]) { stamp[o] = stampNow; gS[o] = g; parE[o] = e.id; heapPush(o, g + hyp(nX[o] - hx, nZ[o] - hz)); }
      }
    }
    planIters += it;
    if (!found) return false;
    let n = 0, v = b;
    while (v !== a && n < 4095) { const e = edges[parE[v]]; tmpRoute[n] = v; tmpEdge[n] = e.id; n++; v = e.a === v ? e.b : e.a; }
    tmpRoute[n++] = a;
    // reverse into the walker's route (truncated: it replans at the end)
    const len = Math.min(n, MR), base = i * MR;
    for (let k = 0; k < len; k++) { rN[base + k] = tmpRoute[n - 1 - k]; rE[base + k] = k < n - 1 ? tmpEdge[n - 2 - k] : -1; }
    rLen[i] = len; rK[i] = 0; cleared[i] = -1;
    dest[i] = b;
    return true;
  }

  /** Half the usable width of walk edge e (how far a walker may stray from its line). */
  function halfWidth(e) {
    let v = hwCache[e];
    if (v === v) return v;
    const ed = edges[e];
    if (ed.kind === 'crossing') { const c = crossings[ed.crossing]; v = c ? Math.max(0.3, c.width / 2 - 0.45) : 0.8; }
    else if (roadEdge[e]) v = 0.3; // an unmarked crossing: keep to the line
    else {
      v = ed.kind === 'plaza' ? 3 : ed.kind === 'steps' ? 0.8 : 1.6;
      for (let k = 0; k <= 2; k++) {
        const t = ed.length < 3 ? 0.5 : k / 2;
        const px = nX[ed.a] + (nX[ed.b] - nX[ed.a]) * t, pz = nZ[ed.a] + (nZ[ed.b] - nZ[ed.a]) * t;
        const c = collision.clearance(px, pz, 0, 1.8, 4);
        v = Math.min(v, c - 0.4);
        v = Math.min(v, places.roadClear(px, pz) - 0.55);
        const rs = places.railSlack(px, pz);
        if (rs < 5) v = Math.min(v, Math.max(0, rs + 0.1));
      }
      v = clamp(v, 0, 3);
    }
    hwCache[e] = v;
    return v;
  }

  // ---- spawning ---------------------------------------------------------------------------
  function freeSlot() { for (let i = 0; i < N; i++) if (!state[i]) return i; return -1; }
  function initWalker(i) {
    state[i] = ST.walk; act[i] = ACT.none; leader[i] = -1; gsize[i] = 1; gslot[i] = 0; through[i] = 0; doorOf[i] = -1; onPlat[i] = -1;
    spotOf[i] = -1; waitKey[i] = -1; waitBit[i] = -1; enteredX[i] = -1; onEdgeCrossing[i] = -1;
    trait[i] = rng();
    pref[i] = 1.12 + rng() * 0.5 + (rng() < 0.08 ? 0.45 : 0);
    lat[i] = (rng() + rng() - 1) * 0.75;
    aim[i] = NaN; nearWall[i] = 1; rise[i] = 0; round[i] = 0; mode[i] = FRESH; still[i] = 0; stuck[i] = 0; waited[i] = 0; timer[i] = 0; downT[i] = 0;
    jay[i] = rng() < P.jayShare && !(classes && (letting || lull(hours))) ? 1 : 0; // (when a class lets out more walk, but no more against the light)
    phoneWait[i] = rng() < 0.4 ? 1 : 0;
    look[i] = (rng() * 65535) | 0;
    vx[i] = vz[i] = speed[i] = 0; y[i] = 0; newY[i] = 1;
    pose[i] = POSE.walk; idlePose[i] = POSE.stand;
    alive++; if (i >= used) used = i + 1;
  }
  // the ground under a walker, eased; a new one asks which level it is on (a bridge, or the path below)
  const newY = new Uint8Array(N);
  function stand(i, dt) {
    if (newY[i]) { newY[i] = 0; y[i] = places.groundY(x[i], z[i]); return; }
    y[i] += (places.groundY(x[i], z[i], y[i]) - y[i]) * Math.min(1, dt * 8);
  }
  function kill(i) {
    if (!state[i]) return;
    releaseWait(i);
    if (spotOf[i] >= 0 && spotOcc[spotOf[i]] === i) spotOcc[spotOf[i]] = -1;
    spotOf[i] = -1;
    state[i] = ST.dead; alive--;
    // followers of a leader that leaves: go with it when unseen, else walk on alone
    for (let j = 0; j < used; j++) {
      if (state[j] && leader[j] === i) {
        if (hidden(j) || warming) kill(j);
        else { leader[j] = -1; gsize[j] = 1; state[j] = ST.walk; walkOn(j); }
      }
    }
  }
  /** The nearest walk node i can walk to in a straight line (not across a road or a fence). */
  const nearestNode = (i) => places.nearestClearNode(x[i], z[i], 40, true); // -1 when none is in straight reach
  /** Set off again from where i stands: a route from the nearest node it can walk straight to.
   *  With none in reach (on a lawn, behind a fence) it lingers out of sight's way a while and
   *  tries again, or quietly goes if nobody can see it. false: give up (the caller kills). */
  function walkOn(i) {
    const n = places.nearestClearNode(x[i], z[i], 40, true);
    if (n >= 0 && newDestination(i, n)) return true;
    if (hidden(i)) return false;
    if (toKerb(i)) return true;
    state[i] = ST.idle; act[i] = ACT.wander; timer[i] = 8 + rng() * 12; idlePose[i] = rng() < 0.5 ? POSE.phone : POSE.stand; tYaw[i] = hd[i]; ty[i] = y[i];
    return true;
  }
  /** Who would stop in the middle of the road goes to the nearest kerb and stops there. false: he is not on a road. */
  function toKerb(i) {
    if (y[i] > -0.05 || places.kerbClear(x[i], z[i]) > -0.12 || places.platformAt(x[i], z[i], pa) >= 0) return false;
    for (let r = 0.5; r <= 10; r += 0.5) for (let q = 0; q < 16; q++) {
      const px = x[i] + Math.cos(q * Math.PI / 8) * r, pz = z[i] + Math.sin(q * Math.PI / 8) * r; if (places.kerbClear(px, pz) < 0.4 || trackAt(px, pz) < OFF_TRACK || places.railSlack(px, pz) < 0.3 || !collision.isFree(px, pz, BODY)) continue;
      state[i] = ST.goto; act[i] = ACT.wander; tx[i] = px; tz[i] = pz; ty[i] = places.groundY(px, pz); tYaw[i] = Math.atan2(x[i] - px, z[i] - pz); timer[i] = 8 + rng() * 12; idlePose[i] = rng() < 0.5 ? POSE.phone : POSE.stand; still[i] = since[i] = 0; return true;
    }
    return false;
  }
  let viewFn = () => false;
  /** Can the camera see (x, z)? Never during the warm start, so it comes out the same however the camera looks. */
  const isVisible = (px, pz, r) => !warming && viewFn(px, pz, r);
  /** Room for walker i at (px, pz) at the height he is at: on a footbridge the walls down below are no concern of his, nor is the next tread of a stair. */
  // who has been knocked over (fell()): s until he goes on, and where he lies; cyclists after the walkers
  const downT = new Float32Array(N), downX = new Float32Array(N), downZ = new Float32Array(N), downH = new Float32Array(N), bDown = new Float32Array(NB), LYING = 0.55; // m, instead of BODY
  /** Walker i, if he still looks like that (from N on: cyclist i - N), lies at (x, z) facing h for s seconds, then goes on with what he was doing. */
  function fell(i, who, px, pz, h, s) {
    if (i >= N) { if (bAlive[i - N]) bDown[i - N] = Math.max(s, 1e-3); return true; }
    if (!state[i] || look[i] !== who || inDoor(i) || (state[i] === ST.idle && seated(idlePose[i]))) return false;
    if (!downT[i] && state[i] === ST.idle && act[i] !== ACT.wander) { state[i] = ST.goto; tx[i] = x[i]; tz[i] = z[i]; tYaw[i] = hd[i]; ty[i] = y[i]; } // back to where he stood, afterwards
    downT[i] = Math.max(s, 1e-3); downX[i] = px; downZ[i] = pz; downH[i] = h; return true;
  }
  function lies(i, dt) {
    downT[i] = Math.max(0, downT[i] - dt); x[i] = downX[i]; z[i] = downZ[i]; hd[i] = tYaw[i] = downH[i]; if (state[i] !== ST.idle) tYaw[i] = hd[i]; vx[i] = vz[i] = speed[i] = 0; still[i] = stuck[i] = since[i] = 0; aim[i] = NaN; onPlat[i] = -1; // (fallen off a platform he is not put back onto it at a jump)
    y[i] = places.groundY(x[i], z[i], y[i]); pose[i] = POSE.stand;
  }
  const over = (i) => y[i] - landY(x[i], z[i]); // over the ground there, as the collision counts (src/land.js)
  const feet = (h) => (h > 0.4 ? h + 0.3 : h);
  const ASIDE = 3; // m/s: how fast somebody is put out of a wall
  const clear = (i, px, pz, r) => { const h = over(i); return collision.isFree(px, pz, girth(i, r), feet(h), h + 1.7); };
  const girth = (i, r) => (state[i] === ST.goto && (act[i] === ACT.spot || act[i] === ACT.route) ? Math.min(r, 0.13) : r); // to and from a seat: past its arm, knees by the wall (src/seats.js has checked the way at 0.14)
  /** Well out of sight: the place he has to be at, and the body that is drawn after it (8 m: a head turns fast, the simulation is a moment ahead). */
  // (nor if one turns round quickly: 35 degrees of turning are 0.6 m per metre of distance)
  const hidden = (i) => { const r = Math.max(8, 0.6 * hyp(x[i] - fx, z[i] - fz)); return !isVisible(x[i], z[i], r) && (warming || !isVisible(shown.x[i], shown.z[i], r)); };

  /** Does the player sit at place s, or stand right before it? (the focus is where he is: src/sit.js) */
  const his = (s) => hyp(spots.x[s] - fx, spots.z[s] - fz) < 0.8 && (SEAT_KIND(spots.kind[s]) || spots.kind[s] === SPOT.step || spots.kind[s] === SPOT.grass);
  /** Choose where i goes from node `from` and plan it. */
  function newDestination(i, from) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const r = rng();
      let b = -1, g = GOAL.edge, sp = -1;
      if (attempt === 0 && seatN.length && !warming && gsize[i] === 1 && pref[i] < 2 && rng() < (classes ? 0.25 : 0.12)) { // to a bench, as long as not too many are taken
        let taken = 0, n = 0; for (const s of seatN) { if (spotOcc[s] >= 0) taken++; else if (spots.kind[s] !== SPOT.table && hyp(spots.x[s] - x[i], spots.z[s] - z[i]) < 120 && !his(s) && rng() * ++n < 1) sp = s; }
        if (sp >= 0 && taken < seatN.length * seatShare() && plan(i, from, spots.node[sp])) { goal[i] = GOAL.spot; spotOf[i] = sp; spotOcc[sp] = i; state[i] = ST.walk; return true; }
        sp = -1;
      }
      const pHot = 0.5 * (1 - 0.5 * night), pFront = 0.28;
      if (r < pHot && hotSum > 0) {
        let pick = rng() * hotSum, hi = 0;
        for (; hi < hot.length - 1; hi++) { pick -= hotW[hi]; if (pick <= 0 && hotW[hi] > 0) break; }
        const h = hot[hi];
        if (hotW[hi] <= 0) continue;
        if (h.kind === 'platform' || h.kind === 'bus' || (h.kind === 'plaza' && rng() < 0.3) || (h.kind === 'dorm' && rng() < 0.35) || (h.kind === 'lawn' && rng() < 0.6)) {
          sp = freeSpotAt(hi, h.kind === 'plaza' ? SPOT.sit : h.kind === 'dorm' ? SPOT.stand : h.kind === 'lawn' ? SPOT.grass : h.kind === 'bus' ? SPOT.bus : SPOT.platform, h.kind === 'plaza' ? SPOT.step : -2);
          if (sp >= 0) { b = spots.node[sp]; g = GOAL.spot; }
        }
        if (b < 0 && (h.kind === 'plaza' || h.kind === 'lawn')) {
          if (standingPoint(hi)) {
            b = net.nearestWalkNode(pt.x, pt.z, 40); g = GOAL.wander;
            if (b >= 0 && !straightClear(nX[b], nZ[b], pt.x, pt.z)) b = -1;
          }
        }
        if (b < 0 && h.pairs?.length) {
          // across a busy crosswalk: to whichever end is farther from here
          const k = ((rng() * (h.pairs.length >> 1)) | 0) * 2, p0 = h.pairs[k], p1 = h.pairs[k + 1];
          b = hyp(nX[p0] - nX[from], nZ[p0] - nZ[from]) > hyp(nX[p1] - nX[from], nZ[p1] - nZ[from]) ? p0 : p1;
          g = GOAL.through;
        }
        if (b < 0 && h.nodes.length) { b = h.nodes[(rng() * h.nodes.length) | 0]; g = GOAL.through; }
      } else if (r < pHot + pFront && nFront) { b = frontN[(rng() * nFront) | 0]; g = GOAL.front; }
      else if (nEdge) { b = edgeN[(rng() * nEdge) | 0]; g = GOAL.edge; }
      if (b < 0 || b === from) continue;
      if (hyp(nX[b] - nX[from], nZ[b] - nZ[from]) < 20 && g !== GOAL.spot && g !== GOAL.wander) continue;
      if (!plan(i, from, b)) continue;
      goal[i] = g;
      if (g === GOAL.spot) { spotOf[i] = sp; spotOcc[sp] = i; }
      if (g === GOAL.wander) { wx[i] = pt.x; wz[i] = pt.z; } // kept apart: tx/tz serve kerb waiting on the way
      state[i] = ST.walk;
      return true;
    }
    return false;
  }
  const pt = { x: 0, z: 0 };
  let keep = null;
  /** A free place to stand on a plaza or a lawn (into pt), or null. */
  function standingPoint(hi) {
    const p = places.plazaPoint(hi, rng, pt);
    for (let o = 0; p && keep && o < keep.length; o += 3) if (hyp(keep[o] - p.x, keep[o + 1] - p.z) < keep[o + 2] + 1) return null;
    return p;
  }
  /** A straight walk from a to b stays off roads and out of buildings. */
  function straightClear(ax, az, bx, bz) {
    const L = hyp(bx - ax, bz - az), n = Math.ceil(L / 1.5);
    for (let k = 1; k <= n; k++) {
      const t = k / n, px = ax + (bx - ax) * t, pz = az + (bz - az) * t;
      if (places.roadClear(px, pz) < 0.2 || !collision.isFree(px, pz, 0.2)) return false;
    }
    return true;
  }
  function freeSpotAt(hi, kind, kind2 = -2) {
    let n = 0, pick = -1;
    for (let s = 0; s < spots.n; s++) {
      if (spots.hot[s] !== hi || spotOcc[s] >= 0 || (kind >= 0 && spots.kind[s] !== kind && spots.kind[s] !== kind2) || his(s)) continue;
      n++; if (rng() * n < 1) pick = s;
    }
    return pick;
  }

  /** A walker on a route, warm: placed `frac` of the way along. Optionally with companions. */
  function spawnWalking(from, frac, allowGroup) {
    const i = freeSlot(); if (i < 0) return -1;
    initWalker(i);
    x[i] = nX[from]; z[i] = nZ[from];
    if (!toClass(i, from) && !newDestination(i, from)) { state[i] = ST.dead; alive--; return -1; }
    // runners on the river path
    if (places.riverNode?.[from] && places.riverNode[dest[i]] && rng() < 0.3) pref[i] = 2.6 + rng() * 0.7;
    if (frac > 0) placeAlong(i, frac);
    else { const base = i * MR; const a = rN[base], b2 = rN[base + 1]; hd[i] = Math.atan2(-(nX[b2] - nX[a]), -(nZ[b2] - nZ[a])); }
    // companions: pairs and threes walk side by side
    if (allowGroup && goal[i] !== GOAL.spot && pref[i] < 2) {
      const r = rng(), size = r < 0.16 ? 2 : r < 0.21 ? 3 : 1;
      if (size > 1) {
        gsize[i] = size; gslot[i] = size === 2 ? -0.38 : 0;
        for (let m = 1; m < size; m++) {
          const j = freeSlot(); if (j < 0) break;
          initWalker(j);
          leader[j] = i; gsize[j] = size; state[j] = ST.follow;
          gslot[j] = size === 2 ? 0.38 : m === 1 ? -0.72 : 0.72;
          const c = Math.cos(hd[i]), s = Math.sin(hd[i]);
          x[j] = x[i] + c * (gslot[j] - gslot[i]) * 1; z[j] = z[i] - s * (gslot[j] - gslot[i]);
          hd[j] = hd[i]; pref[j] = pref[i];
        }
        // groups amble
        pref[i] = Math.min(pref[i], 1.3);
      }
    }
    return i;
  }
  function placeAlong(i, frac) {
    const base = i * MR, n = rLen[i];
    let total = 0;
    for (let k = 0; k < n - 1; k++) total += hyp(nX[rN[base + k + 1]] - nX[rN[base + k]], nZ[rN[base + k + 1]] - nZ[rN[base + k]]);
    let d = total * frac;
    for (let k = 0; k < n - 1; k++) {
      const a = rN[base + k], b = rN[base + k + 1], L = hyp(nX[b] - nX[a], nZ[b] - nZ[a]);
      if (d <= L || k === n - 2) {
        // never start in the middle of a crossing: move to its far end
        const e = rE[base + k];
        let t = L > 0 ? Math.min(1, d / L) : 0;
        if (roadEdge[e]) t = 1;
        const ex = (nX[b] - nX[a]) / (L || 1), ez = (nZ[b] - nZ[a]) / (L || 1);
        const hw = halfWidth(e), off = clamp(lat[i] * hw + 0.25 * hw, -hw, hw);
        x[i] = nX[a] + ex * L * t - ez * off; z[i] = nZ[a] + ez * L * t + ex * off;
        hd[i] = Math.atan2(-ex, -ez);
        rK[i] = t >= 1 && k < n - 2 ? k + 1 : k;
        if (!clear(i, x[i], z[i], BODY)) { x[i] = nX[a] + ex * L * t; z[i] = nZ[a] + ez * L * t; }
        vx[i] = ex * pref[i]; vz[i] = ez * pref[i]; speed[i] = pref[i];
        return;
      }
      d -= L;
    }
  }

  /** Someone sitting, standing or waiting at spot s (warm start). */
  function spawnAtSpot(s, remaining) {
    const i = freeSlot(); if (i < 0) return -1;
    initWalker(i);
    x[i] = spots.x[s]; z[i] = spots.z[s]; hd[i] = spots.h[s]; tYaw[i] = spots.h[s]; ty[i] = spots.y[s]; y[i] = spots.y[s];
    settleAtSpot(i, s);
    timer[i] = remaining;
    return i;
  }
  /** What they do at a place of each kind (SPOT), the likelier the more often it is here. */
  const WAYS = [];
  WAYS[SPOT.sit] = ['sitForward', 'sitForward', 'sitPhone']; WAYS[SPOT.bench] = ['sit', 'sit', 'sitPhone', 'sitPhone', 'sitLegs', 'sitLegs', 'sitForward'];
  WAYS[SPOT.table] = ['sitTable', 'sitTable', 'sitPhone']; WAYS[SPOT.step] = ['sitStep']; WAYS[SPOT.grass] = ['cross', 'cross', 'stretched', 'stretched', 'knees', 'knees', 'lie'];
  WAYS[SPOT.stand] = ['stand', 'phone', 'phone', 'call', 'arms', 'wait']; WAYS[SPOT.platform] = WAYS[SPOT.bus] = ['phone', 'phone', 'phone', 'wait', 'wait', 'stand', 'arms', 'call'];
  const oneOf = (l) => POSE[l[(rng() * l.length) | 0]];
  function settleAtSpot(i, s) {
    spotOf[i] = s; spotOcc[s] = i;
    state[i] = ST.idle; act[i] = ACT.spot;
    tx[i] = spots.x[s]; tz[i] = spots.z[s]; tYaw[i] = spots.h[s]; ty[i] = spots.y[s];
    const k = spots.kind[s];
    idlePose[i] = oneOf(WAYS[k]);
    timer[i] = SEAT_KIND(k) || k === SPOT.step ? 60 + rng() * 360 : k === SPOT.stand ? 30 + rng() * 120 : 1e9; // platforms and stops: until the ride comes
    if (k === SPOT.bus) timer[i] = 120 + rng() * 400; // some give up and walk
    if (k === SPOT.grass) timer[i] = 180 + rng() * 1200;
  }

  /** A standing group on a plaza (warm start, or a walking group that stops to talk). */
  function formStandingGroup(i, cx, cz, duration) {
    const size = gsize[i];
    const a0 = rng() * TAU;
    const members = [i];
    for (let j = 0; j < used; j++) if (state[j] && leader[j] === i) members.push(j);
    const rad = size === 2 ? 0.52 : size === 3 ? 0.62 : 0.72; // (room for the hands of who talks)
    members.forEach((m, k) => {
      const a = a0 + (k / members.length) * TAU;
      tx[m] = cx + Math.cos(a) * rad; tz[m] = cz + Math.sin(a) * rad;
      // a member who cannot walk straight there (still across the road) carries on alone
      if (m !== i && !warming && !places.straightClear(x[m], z[m], tx[m], tz[m])) {
        leader[m] = -1; gsize[m] = 1; state[m] = ST.walk;
        if (!walkOn(m)) kill(m);
        return;
      }
      tYaw[m] = Math.atan2(-(cx - tx[m]), -(cz - tz[m])) + (rng() - 0.5) * 0.5;
      ty[m] = places.groundY(tx[m], tz[m]);
      state[m] = ST.goto; act[m] = ACT.groupStand;
      idlePose[m] = k === 0 ? POSE.talk : oneOf(['stand', 'stand', 'arms', 'talk', 'phone']); // one of them always talks
      timer[m] = duration;
    });
  }
  function spawnStandingGroup(hi) {
    if (!standingPoint(hi)) return;
    const size = rng() < 0.55 ? 2 : rng() < 0.7 ? 3 : 4;
    const i = freeSlot(); if (i < 0) return;
    initWalker(i);
    gsize[i] = size;
    x[i] = pt.x; z[i] = pt.z;
    for (let m = 1; m < size; m++) {
      const j = freeSlot(); if (j < 0) break;
      initWalker(j); leader[j] = i; gsize[j] = size; state[j] = ST.follow; gslot[j] = m % 2 ? 0.6 : -0.6;
      x[j] = pt.x; z[j] = pt.z;
    }
    formStandingGroup(i, pt.x, pt.z, 20 + rng() * 200);
    // already standing
    for (let j = 0; j < used; j++) if (state[j] && (j === i || leader[j] === i)) { x[j] = tx[j]; z[j] = tz[j]; hd[j] = tYaw[j]; y[j] = ty[j]; state[j] = ST.idle; }
  }

  // ---- when a class ends (src/class-times.js; only after setClasses(true)) ---------------------
  // Before the end fewer set out and nobody new sits down. Then the doors of the buildings with class rooms let people out, a few at a time
  // at each, and many of those who sit about get up. Out of a door one looks at comes nobody: then it is the next way out that is hidden,
  // round the corner. All of them are among the usual number (capacity).
  let classes = false, letting = 0, doorWays = null, nDoor = 0, wDoor = 0, atMost = N; // (atMost: so many people in all while it lasts; with a share below 1 not every slot)
  let calm = 0, lulled = false; // so many walked when this one was about to end (of the full share, and not many more than are wanted): no fewer do afterwards, until shortly before the next. In another area it is another number. 0: no class
  const doorN = new Int32Array(CLASS_DOORS.length), doorW = new Float32Array(CLASS_DOORS.length);
  const setClasses = (on) => { if (classes === !!on) return; classes = !!on; letting = nDoor = calm = 0; lulled = false; lastListH = -1; };
  /** The nodes within 30 m of node n0 that one gets to from it without crossing a road, the nearest first. */
  function waysOut(n0) {
    const far = new Map([[n0, 0]]), list = [];
    for (let n = n0; n >= 0;) {
      const d = far.get(n); far.set(n, -1 - d); if (!places.onCrossing[n] && places.roadClear(nX[n], nZ[n]) >= 0.6) list.push(n);
      for (let k = W.adjStart[n]; k < W.adjStart[n + 1]; k++) {
        const e = edges[W.adjEdge[k]], o = e.a === n ? e.b : e.a, t = d + e.length, was = far.get(o);
        if (roadEdge[e.id] || places.banned[e.id] || t > 45 || hyp(nX[o] - nX[n0], nZ[o] - nZ[n0]) > 30 || was < 0 || was <= t || shut(e)) continue;
        far.set(o, t);
      }
      n = -1; let best = 1e9; for (const [o, t] of far) if (t >= 0 && t < best) { best = t; n = o; }
    }
    return list;
  }
  /** The doors round the player, the near ones of large buildings first of all. */
  function doorsRound() {
    doorWays ??= CLASS_DOORS.map(([dx, dz, rooms]) => ({ x: dx, z: dz, rooms, next: 0, ways: null }));
    nDoor = wDoor = 0;
    doorWays.forEach((d, k) => {
      const r = hyp(d.x - fx, d.z - fz); if (r > R - 15) return;
      if (!d.ways) { const n = places.nearestClearNode(d.x, d.z, 30, true); d.ways = n < 0 ? [] : waysOut(n); }
      if (!d.ways.length) return;
      wDoor += d.rooms / (1 + (r / 70) ** 2); doorN[nDoor] = k; doorW[nDoor++] = wDoor;
    });
  }
  const aDoor = () => doorWays[doorN[pickWeighted(doorW, nDoor, wDoor)]];
  /** Where the next ones come out, or -1: nowhere just now. */
  function wayOut() {
    const d = aDoor(); if (T < d.next || alive >= atMost) return -1;
    d.next = T + (0.7 + rng() * 0.6) / clamp(d.rooms / 5, 1, 2.5); // (one party after the other)
    let found = -1; for (const n of d.ways) if (!isVisible(nX[n], nZ[n], 5)) { found = n; if (rng() < 0.6) break; }
    return found;
  }
  /** Most of them have another class in another building. */
  function toClass(i, from) {
    if (!letting || !nDoor || rng() > 0.6) return false;
    for (let n = 0; n < 3; n++) { const b = aDoor().ways[0]; if (hyp(nX[b] - nX[from], nZ[b] - nZ[from]) > 40 && plan(i, from, b)) { goal[i] = GOAL.front; state[i] = ST.walk; return true; } }
    return false;
  }
  /** It is over: many of those who sit about have another one, too, and get up, here and there one in the next seconds. And in the rush
   *  nobody at all sets out against the light. */
  function getUp() {
    atMost = Math.max(alive, Math.round(N * (0.25 + 0.75 * share)));
    for (let i = 0; i < used; i++) {
      jay[i] = 0;
      if (state[i] !== ST.idle || act[i] !== ACT.spot || atStop(spots.kind[spotOf[i]]) || spots.kind[spotOf[i]] === SPOT.table || rng() > 0.4) continue;
      timer[i] = Math.min(timer[i], rng() * 10);
    }
  }
  /** Too many are out, because a class begins or the rush is over: one after the other goes in where nobody sees it. And in the rush,
   *  when there is no room for those who come out, whoever is so far off that he is not drawn makes some. */
  function goIn(walking) {
    const over = calm > 0 && walking > targets() + 2; if (!over && !lull(hours) && sinceClass(hours) > 1) calm = 0;
    if (!over && !(letting > 0.3 && (alive > atMost - 6 || walking > targets() - 4))) return;
    for (let n = 0; n < 16; n++) {
      const i = thinAt++ % used, goes = state[i] === ST.walk || state[i] === ST.waitX;
      if (!(goes || (!over && state[i] === ST.idle && act[i] === ACT.spot)) || leader[i] >= 0 || (spotOf[i] >= 0 && atStop(spots.kind[spotOf[i]]))) continue;
      if (over ? !(unseen(x[i], z[i]) && unseen(shown.x[i], shown.z[i]) && unseen(x[i] - vx[i] * 0.05, z[i] - vz[i] * 0.05)) : hyp(x[i] - fx, z[i] - fz) < 155) continue;
      kill(i); return;
    }
  }

  // ---- population targets -------------------------------------------------------------------
  /** So many walk. Below the full share it is that share of those who really would: where many sit, stand and wait the
   *  slots are all taken before everybody walks who is wanted, and a share of the wish would be nearly all of them. */
  const wish = () => P.capacity * 0.68 * usual * areaFactor;
  function targets() {
    let walking = wish();
    if (share < 1) {
      let waiting = 0; for (let i = 0; i < used; i++) if (state[i] && act[i] === ACT.spot && spotOf[i] >= 0 && atStop(spots.kind[spotOf[i]])) waiting++;
      walking = Math.min(walking, Math.max(0, N - waiting - resting));
    }
    return Math.round(classes ? Math.max(walking, calm) * share * rush(hours) : walking * share);
  }
  const bikeTarget = () => Math.round(P.bikeCapacity * busy * 0.95 * (0.5 + 0.5 * areaFactor) * share);
  // the share of the usual number (setShare)
  let share = 1, thinAt = 0;
  function setShare(k) {
    if (k === share) return;
    share = k;
    lastListH = -1; // the lists again with the next step
  }
  const unseen = (px, pz) => hyp(px - fx, pz - fz) > P.thinBeyond && !isVisible(px, pz);
  /** Below the full share: while there are too many, a walker (with companions) and a cyclist a step go, where
   *  nobody sees it. Whoever is in sight, waits for a ride or is on the way to one stays. */
  function thinOut(walking) {
    const people = walking > targets() + 4, riders = nBikes > bikeTarget();
    for (let n = 0; people && n < 8; n++) { // (a few looks a step: visible() is not free)
      const i = thinAt++ % used, k = spotOf[i] >= 0 ? spots.kind[spotOf[i]] : -1;
      if ((state[i] !== ST.walk && state[i] !== ST.waitX) || leader[i] >= 0 || k === SPOT.platform || k === SPOT.bus) continue;
      if (unseen(x[i], z[i]) && unseen(shown.x[i], shown.z[i]) && unseen(x[i] - vx[i] * 0.05, z[i] - vz[i] * 0.05)) { kill(i); break; } // (nor the body, nor a moment ago)
    }
    for (let i = 0; riders && i < usedB; i++) if (bAlive[i] && unseen(bx[i], bz[i]) && unseen(bx[i] - bvx[i] * 0.05, bz[i] - bvz[i] * 0.05)) { bAlive[i] = 0; /* (nor a moment ago) */ nBikes--; break; }
  }
  function countWalking() { let n = 0; for (let i = 0; i < used; i++) if (state[i] && act[i] !== ACT.spot && act[i] !== ACT.groupStand) n++; return n; }

  // ---- crossings ----------------------------------------------------------------------------
  // vehicles near the focus, from last frame's obstacles
  const vList = new Int32Array(1024); let nV = 0, player = -1, driven = -1; // (of the obstacles: the player, or the car he drives)
  let OB = null;
  function gatherVehicles(ob) {
    OB = ob; nV = 0; player = driven = -1;
    if (!ob) return;
    const r2 = (Math.max(R, RB + 10) + 12) ** 2; // as far as the farthest cyclist rides
    for (let k = 0; k < ob.count; k++) {
      const kind = ob.kind[k];
      if (kind === K.player) { player = k; continue; }
      if (kind === K.person) continue;
      if (ob.open?.[k] === DRIVEN) driven = k;
      const dx = ob.x[k] - fx, dz = ob.z[k] - fz;
      if (dx * dx + dz * dz > r2 || nV >= vList.length) continue;
      // vehicles on the motorway in its cutting (under the footbridges and the bridge decks) are
      // nothing to people on the street
      if ((kind === K.car || kind === K.bus) && places.onMotorway(ob.x[k], ob.z[k])) continue;
      vList[nV++] = k;
    }
    // bucket them (16 m cells round the focus) so a walker looks only at the vehicles near it
    vgHead.fill(-1);
    vgx0 = fx - (R + 48); vgz0 = fz - (R + 48); // walkers stay within R (the grid serves them)
    for (let q = 0; q < nV; q++) {
      const k = vList[q];
      const cx = Math.floor((ob.x[k] - vgx0) / VC), cz = Math.floor((ob.z[k] - vgz0) / VC);
      if (cx < 0 || cz < 0 || cx >= VG || cz >= VG) { vgNext[q] = -1; continue; }
      vgNext[q] = vgHead[cz * VG + cx]; vgHead[cz * VG + cx] = q;
    }
  }
  const VC = 16, VG = Math.ceil((2 * (R + 48)) / VC), vgHead = new Int32Array(VG * VG), vgNext = new Int32Array(1024);
  let vgx0 = 0, vgz0 = 0;
  /** No vehicle on, or reaching within `horizon` s, the crossing c. */
  function roadClear(c, horizon) { return roadClearSeg(c.a[0], c.a[1], c.b[0], c.b[1], horizon); }
  function roadClearSeg(ax, az, bx, bz, horizon) {
    if (!OB) return true;
    const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez;
    for (let q = 0; q < nV; q++) {
      const k = vList[q], kind = OB.kind[k];
      if (kind !== K.car && kind !== K.bus && kind !== K.train && kind !== K.bike) continue;
      const ox = OB.x[k], oz = OB.z[k];
      let t = L2 > 0 ? ((ox - ax) * ex + (oz - az) * ez) / L2 : 0; t = clamp(t, 0, 1);
      const cx = ax + ex * t, cz = az + ez * t, dx = cx - ox, dz = cz - oz;
      const d = hyp(dx, dz) - OB.hl[k];
      if (d > 80) continue;
      const sp = hyp(OB.vx[k], OB.vz[k]);
      // a parked or queued vehicle only matters if it stands on the crossing itself
      if (sp < 0.3) { if (insideBox(k, cx, cz, 0.6)) return false; continue; }
      if (d < 2.5) return false;
      const closing = (OB.vx[k] * dx + OB.vz[k] * dz) / (hyp(dx, dz) || 1);
      if (closing > 0.3 && d / closing < horizon) return false;
    }
    return true;
  }
  function walkState(cid) { return signals ? signals.crossingAt(cid, T) : null; }
  /** May i start across crossing edge e from node `from`? sets jay flag in `goJay`. */
  let goJay = 0;
  /** Does walking node n lie in the carriageway: two pieces of a crossing that meet on the centre line, not on an island? */
  const midRoad = new Int8Array(nX.length).fill(-1);
  const inRoad = (n) => (midRoad[n] < 0 ? (midRoad[n] = places.kerbClear(nX[n], nZ[n]) < -0.15 && places.groundY(nX[n], nZ[n]) < -0.05 ? 1 : 0) : midRoad[n]) === 1;
  /** May he start on route piece k, and on every further one that begins in the road? Nobody stops half way. */
  function canStart(i, k) {
    const base = i * MR, from = rN[base + k];
    if (inRoad(from) && roadEdge[rE[base + k]] !== 0 && k > 0 && roadEdge[rE[base + k - 1]] !== 0) { // out there already: on, as soon as no car is in the way
      const ed = edges[rE[base + k]], c = ed.crossing != null ? crossings[ed.crossing] : null; goJay = 1;
      if (!c?.rail) return roadClearSeg(nX[ed.a], nZ[ed.a], nX[ed.b], nZ[ed.b], waited[i] > 3 ? 0.8 : 1.6);
    }
    if (!canCross(i, rE[base + k])) return false;
    const jayed = goJay, gap = waited[i] > 40 ? 1.8 : waited[i] > 20 ? 3 : 4.5;
    let there = edges[rE[base + k]].length / 1.4; // s until he is at the next stretch
    for (let m = k + 1; m < rLen[i] - 1 && m < k + 5 && rE[base + m] >= 0 && roadEdge[rE[base + m]] !== 0 && inRoad(rN[base + m]); m++) {
      const ed = edges[rE[base + m]], c = ed.crossing;
      if (c == null) { // no lights there: free all the way over, or he would stand in the middle of the road
        if (!roadClearSeg(nX[ed.a], nZ[ed.a], nX[ed.b], nZ[ed.b], waited[i] > 20 ? gap : gap + Math.min(there, 5))) return false;
        there += ed.length / 1.4; continue;
      }
      there += ed.length / 1.4;
      if (walkState(c) === 'stop' && !jayed) return false;
    }
    goJay = jayed;
    return true;
  }
  function canCross(i, e) {
    goJay = 0;
    const ed = edges[e], c = ed.crossing != null ? crossings[ed.crossing] : null;
    // the gap a walker waits for shrinks the longer they have waited (drivers yield to people
    // on a crossing): nobody stands at an unsignalized kerb for minutes in steady traffic
    const gapS = waited[i] > 40 ? 1.8 : waited[i] > 20 ? 3 : 4.5;
    if (!c) return roadClearSeg(nX[ed.a], nZ[ed.a], nX[ed.b], nZ[ed.b], gapS); // unmarked: look both ways
    const s = walkState(c.id);
    if (s === 'walk') return roadClear(c, 0.8);
    if (s === 'flash' || s === 'stop') {
      if (c.rail || !jay[i] || waited[i] < 2.5 || warming) return false;
      if (signals.holdAt && c.rail) return false;
      if (roadClear(c, 9)) { goJay = 1; return true; }
      return false;
    }
    return roadClear(c, gapS);
  }
  function releaseWait(i) {
    if (waitKey[i] >= 0 && waitBit[i] >= 0) waitMask[waitKey[i]] &= ~(1 << waitBit[i]);
    waitKey[i] = -1; waitBit[i] = -1;
  }
  /** Stand in a loose cluster at the kerb before route segment k+1 (a crossing). */
  function startWaiting(i, k) {
    const base = i * MR, kerb = rN[base + k + 1], far = rN[base + k + 2], e = rE[base + k + 1];
    const c = edges[e].crossing != null ? crossings[edges[e].crossing] : null;
    let bit = -1;
    if (c) {
      const key = c.id * 2 + (kerb === c.walkA ? 0 : 1);
      const m = waitMask[key];
      for (let b = 0; b < 15; b++) if (!(m & (1 << b))) { bit = b; break; }
      if (bit < 0) bit = 14 + ((rng() * 2) | 0);
      waitMask[key] |= 1 << bit; waitKey[i] = key; waitBit[i] = bit;
    } else bit = (rng() * 3) | 0;
    const wx = nX[far] - nX[kerb], wz = nZ[far] - nZ[kerb], wl = hyp(wx, wz) || 1;
    const ux = wx / wl, uz = wz / wl, px = -uz, pz = ux;
    const cols = [0, 1, -1, 2, -2];
    const col = cols[bit % 5] * 0.72 + (rng() - 0.5) * 0.3, row = Math.floor(bit / 5);
    const maxCol = c ? Math.max(0.6, c.width / 2 + 0.6) : 0.6;
    const prevCross = rE[base + k] >= 0 && roadEdge[rE[base + k]] !== 0;
    let back = prevCross ? 0.15 : 0.55 + row * 0.75 + rng() * 0.25;
    let cc = clamp(col, -maxCol, maxCol);
    let wx2 = nX[kerb] - ux * back + px * cc, wz2 = nZ[kerb] - uz * back + pz * cc;
    if (!collision.isFree(wx2, wz2, BODY)) { cc *= 0.4; back = Math.min(back, 0.6); wx2 = nX[kerb] - ux * back + px * cc; wz2 = nZ[kerb] - uz * back + pz * cc; }
    // never wait in the road: pull the place in toward the line of approach, else wait where we are
    if (places.kerbClear(wx2, wz2) < 0.15 && (!prevCross || places.roadClear(nX[kerb], nZ[kerb]) >= -0.2)) { // (also where the path is drawn on into the road)
      const a = rN[base + k], ax = nX[a] - nX[kerb], az = nZ[a] - nZ[kerb], al = hyp(ax, az) || 1;
      let ok = false;
      for (let t = 0.6; t <= Math.min(7, al) && !ok; t += 0.6) {
        const cx = nX[kerb] + ax / al * t + px * cc * 0.3, cz = nZ[kerb] + az / al * t + pz * cc * 0.3;
        if (places.kerbClear(cx, cz) >= 0.15 && collision.isFree(cx, cz, BODY)) { wx2 = cx; wz2 = cz; ok = true; }
      }
      if (!ok && places.kerbClear(x[i], z[i]) >= 0.15) { wx2 = x[i]; wz2 = z[i]; }
    }
    // nor on a cycle track, nor with his toes over the kerb: a step to the side, or everybody riding there stands until the light changes
    // (an end of a crosswalk that lies on a lane, come to from over another lane: whoever cannot go on at once steps aside, not ahead)
    const least = prevCross ? 0.15 : OFF_KERB, onLane = prevCross && places.roadClear(wx2, wz2) < -0.3;
    if (trackAt(wx2, wz2) < OFF_TRACK || onLane || (!prevCross && places.kerbClear(wx2, wz2) < 0.3)) {
      let found = false;
      for (let r = 0.4; r <= 2.8 && !found; r += 0.4) for (let q = 0; q < 12 && !found; q++) {
        const an = (q >> 1) * (q & 1 ? -1 : 1) * Math.PI / 6 + (q === 11 ? Math.PI : 0), cx = wx2 - (ux * Math.cos(an) + px * Math.sin(an)) * r, cz = wz2 - (uz * Math.cos(an) + pz * Math.sin(an)) * r;
        if (trackAt(cx, cz) >= OFF_TRACK && places.kerbClear(cx, cz) >= least && collision.isFree(cx, cz, BODY) && !(onLane && (cx - nX[kerb]) * ux + (cz - nZ[kerb]) * uz > 1)) { wx2 = cx; wz2 = cz; found = true; }
      }
    }
    tx[i] = wx2; tz[i] = wz2; tYaw[i] = Math.atan2(-ux, -uz) + (rng() - 0.5) * 0.5;
    state[i] = ST.waitX; waited[i] = 0;
    idlePose[i] = phoneWait[i] ? POSE.phone : POSE.wait;
  }

  // ---- neighbour grid ---------------------------------------------------------------------------
  const CELL = 2.5, GH = Math.ceil((2 * (R + 20)) / CELL), gHead = new Int32Array(GH * GH), gNext = new Int32Array(N);
  let gx0 = 0, gz0 = 0;
  function buildGrid() {
    gHead.fill(-1);
    gx0 = fx - (R + 20); gz0 = fz - (R + 20);
    for (let i = 0; i < used; i++) {
      if (!state[i]) continue;
      const cx = Math.floor((x[i] - gx0) / CELL), cz = Math.floor((z[i] - gz0) / CELL);
      if (cx < 0 || cz < 0 || cx >= GH || cz >= GH) { gNext[i] = -1; continue; }
      const c = cz * GH + cx; gNext[i] = gHead[c]; gHead[c] = i;
    }
  }

  /** Bodies never stay inside one another: pairs closer than MIN_GAP are pushed apart (sitters do not move). */
  const MIN_GAP = 2 * BODY - 0.06; // shoulder to shoulder
  const SIDES = [1, -1];
  const squeezes = (i) => state[i] === ST.walk && stuck[i] > 2.5 && stuck[i] < 6;
  // room for i there: no wall, and nobody is pushed off a kerb or on to the tracks
  const room = (i, px, pz) => clear(i, px, pz, 0.15) && (onEdgeCrossing[leader[i] >= 0 ? leader[i] : i] !== -1 ||
    ((places.roadClear(px, pz) >= 0 || places.roadClear(x[i], z[i]) < 0) && (places.railSlack(px, pz) >= 0 || places.railSlack(px, pz) >= places.railSlack(x[i], z[i]))));
  function relaxOverlaps(dt) {
    const most = warming ? 1 : 1.5 * dt; // m in one step
    for (let i = 0; i < used; i++) {
      if (!state[i]) continue;
      const cx = Math.floor((x[i] - gx0) / CELL), cz = Math.floor((z[i] - gz0) / CELL);
      const gi = leader[i] >= 0 ? leader[i] : i;
      for (let gzI = cz - 1; gzI <= cz + 1; gzI++) {
        if (gzI < 0 || gzI >= GH) continue;
        for (let gxI = cx - 1; gxI <= cx + 1; gxI++) {
          if (gxI < 0 || gxI >= GH) continue;
          for (let j = gHead[gzI * GH + gxI]; j >= 0; j = gNext[j]) {
            if (j <= i || !state[j] || inDoor(i) || inDoor(j)) continue;
            const dx = x[j] - x[i], dz = z[j] - z[i], d2 = dx * dx + dz * dz;
            if (d2 >= MIN_GAP * MIN_GAP) continue;
            const gj = leader[j] >= 0 ? leader[j] : j;
            const gap = gi === gj ? MIN_GAP : squeezes(i) || squeezes(j) ? 0.36 : MIN_GAP; // (who is held up squeezes past)
            if (d2 >= gap * gap) continue;
            const d = Math.sqrt(d2) || 1e-3, push = Math.min(gap - d, most);
            const ux = d2 > 1e-8 ? dx / d : ((i * 7 + j) & 1 ? 1 : -1), uz = d2 > 1e-8 ? dz / d : 0;
            const fi = downT[i] > 0 || (seated(idlePose[i]) && state[i] === ST.idle), fj = downT[j] > 0 || (seated(idlePose[j]) && state[j] === ST.idle);
            const si = state[i] === ST.idle, sj = state[j] === ST.idle, wi = fi ? 0 : fj ? 1 : si === sj ? 0.5 : si ? 0.15 : 0.85, wj = fi && fj ? 0 : 1 - wi; // who stands and talks gives way least
            // never pushed through a fence, a screen or a wall: who stands against one stays, and the
            // other takes the whole step; both against one: they slip past each other sideways
            const canI = wi > 0 && room(i, x[i] - ux * push * wi, z[i] - uz * push * wi);
            const canJ = wj > 0 && room(j, x[j] + ux * push * wj, z[j] + uz * push * wj);
            if (canI && (canJ || !wj)) { x[i] -= ux * push * wi; z[i] -= uz * push * wi; }
            else if (canI) { if (room(i, x[i] - ux * push, z[i] - uz * push)) { x[i] -= ux * push; z[i] -= uz * push; } else { x[i] -= ux * push * wi; z[i] -= uz * push * wi; } }
            if (canJ && (canI || !wi)) { x[j] += ux * push * wj; z[j] += uz * push * wj; }
            else if (canJ) { if (room(j, x[j] + ux * push, z[j] + uz * push)) { x[j] += ux * push; z[j] += uz * push; } else { x[j] += ux * push * wj; z[j] += uz * push * wj; } }
            if (!canI && !canJ) for (const s of SIDES) {
              const nx = x[j] - uz * push * s, nz = z[j] + ux * push * s;
              if (wj && room(j, nx, nz)) { x[j] = nx; z[j] = nz; break; }
            }
          }
        }
      }
    }
  }

  /** Whoever has been crowded off his way towards the tracks drifts back to it. He is never held: held, he would walk on the spot. */
  const BACK = 0.8; // m/s
  function offTracks(dt) {
    for (let i = 0; i < used; i++) {
      if (inDoor(i) || downT[i]) continue;
      if (state[i] === ST.goto || state[i] === ST.waitX) { // on the way to his place on the platform, or to where he waits for the light among many: a little away from the rails, as he walks
        const s0 = places.railSlack(x[i], z[i]); if (s0 >= 0 || places.railSlack(tx[i], tz[i]) < 0) continue;
        const gx = places.railSlack(x[i] + 0.1, z[i]) - s0, gz = places.railSlack(x[i], z[i] + 0.1) - s0, g = hyp(gx, gz); if (g < 0.02 || g > 0.2) continue; // (no way up there, or the end of the tracks' reach)
        const nx = x[i] + gx / g * BACK * dt, nz = z[i] + gz / g * BACK * dt; if (clear(i, nx, nz, 0.15)) { x[i] = nx; z[i] = nz; }
        continue;
      }
      const L = leader[i] >= 0 ? leader[i] : i;
      if ((state[i] !== ST.walk && state[i] !== ST.follow) || state[L] !== ST.walk) continue;
      if (onEdgeCrossing[L] >= 0) { // well beside the crosswalk (he waited there): back to it on the way over
        const e = rE[L * MR + rK[L]], { a, b } = edges[e], ux = nX[b] - nX[a], uz = nZ[b] - nZ[a], l = hyp(ux, uz) || 1, side = ((x[i] - nX[a]) * uz - (z[i] - nZ[a]) * ux) / l, over = Math.abs(side) - halfWidth(e) - 0.7;
        if (over > 0) { const m = Math.sign(side) * Math.min(over, BACK * dt) / l, nx = x[i] - uz * m, nz = z[i] + ux * m; if (clear(i, nx, nz, 0.15)) { x[i] = nx; z[i] = nz; } }
        continue;
      }
      if (onEdgeCrossing[L] !== -1 || onEdgeCrossing[i] !== -1) continue;
      const s0 = places.railSlack(x[i], z[i]); if (s0 >= 0) continue;
      const { a, b } = edges[rE[L * MR + rK[L]]], ax = nX[a], az = nZ[a], ex = nX[b] - ax, ez = nZ[b] - az, t = ((x[i] - ax) * ex + (z[i] - az) * ez) / (ex * ex + ez * ez || 1);
      if (t < 0 || t > 1) continue; // (straight across to it, never back along it)
      const px = ax + ex * t, pz = az + ez * t, d = hyp(px - x[i], pz - z[i]);
      const s1 = places.railSlack(px, pz); if (d < 0.05 || d > 6 || (s1 < 0.1 && s1 < s0 + 0.15)) continue; // (the way itself goes there: over the back of a platform, up to a crossing)
      const k = Math.min(1, BACK * dt / d), nx = x[i] + (px - x[i]) * k, nz = z[i] + (pz - z[i]) * k;
      if (clear(i, nx, nz, 0.15)) { x[i] = nx; z[i] = nz; }
    }
  }

  // ---- per-walker step ------------------------------------------------------------------------
  const carrot = { x: 0, z: 0, k: 0, ux: 0, uz: 0, hw: 0, end: 0 };
  const pa = { s: 0, lat: 0, side: 0, width: 0, inside: false, end: false, lane: -1 }, pp2 = { x: 0, z: 0 };
  // which platform each walker is on (places.platforms index) or -1: once on, it stays within
  // the platform's polygon and leaves only by an end
  const onPlat = new Int16Array(N).fill(-1);
  function keepOnPlatform(i) {
    const pk = places.platformAt(x[i], z[i], pa);
    if (onPlat[i] < 0) { if (pk >= 0 && pa.inside) onPlat[i] = pk; return; }
    if (pk !== onPlat[i]) { onPlat[i] = pk >= 0 && pa.inside ? pk : -1; return; }
    if (pa.inside) return;
    // outside the polygon: through an end is leaving; anywhere else it is put back
    if (pa.end && pa.lat > -0.2 && pa.lat < pa.width + 0.2) { onPlat[i] = -1; return; }
    const minLat = act[i] === ACT.vanish ? 0.2 : 0.3; // walking up to a train door
    const l = clamp(pa.lat, minLat, pa.width - 0.3);
    const sMin = places.platforms[pk].s0, sMax = places.platforms[pk].s1;
    places.platformPoint(pk, clamp(pa.s, sMin, sMax), l, pp2);
    x[i] = pp2.x; z[i] = pp2.z; vx[i] *= 0.3; vz[i] *= 0.3;
  }
  /** The point LOOK ahead of i on its route, offset to its lane. */
  function computeCarrot(i, along, k, lookAhead) {
    const base = i * MR, n = rLen[i];
    let rem = along + lookAhead, kk = k;
    for (;;) {
      const a = rN[base + kk], b = rN[base + kk + 1];
      const ex = nX[b] - nX[a], ez = nZ[b] - nZ[a], L = hyp(ex, ez) || 1e-3;
      // stop the carrot at a kerb this walker has not been cleared to cross
      const nextIsCross = kk + 1 < n - 1 && roadEdge[rE[base + kk + 1]] !== 0 && cleared[i] !== kk + 1;
      const last = kk >= n - 2;
      if (rem <= L || last || nextIsCross) {
        const t = Math.min(rem, L);
        const hw = halfWidth(rE[base + kk]);
        const ux = ex / L, uz = ez / L;
        const off = clamp(lat[i] * hw + 0.3 * hw, -hw - 0.15, hw + 0.15);
        carrot.x = nX[a] + ux * t - uz * off; carrot.z = nZ[a] + uz * t + ux * off;
        carrot.ux = ux; carrot.uz = uz; carrot.hw = hw; carrot.k = kk;
        carrot.end = (last || nextIsCross) && rem >= L ? 1 : 0;
        // on a platform beside a shelter: the mapped walkway runs into the shelter's end screens;
        // walk the lane in front of them instead
        if (onPlat[i] >= 0 && places.platformAt(carrot.x, carrot.z, pa) >= 0 && pa.inside && pa.lane >= 0) {
          const lane = pa.lane + clamp(lat[i] * 0.25, -0.2, 0.2);
          places.platformPoint(onPlat[i], pa.s, lane, pp2); carrot.x = pp2.x; carrot.z = pp2.z;
        }
        return carrot;
      }
      rem -= L; kk++;
    }
  }

  // ---- finding a way between the others -------------------------------------------------------
  // Everybody looks a few metres ahead (Moussaid, Helbing, Theraulaz 2011): of the directions round the one he wants to
  // go, which gets him nearest to where he would be, if nobody changes course? He takes that one, and is only as fast as
  // the free way allows. People coming towards each other make room early, those going the same way fall in behind.
  const TURNS = new Float32Array([0, 0.1, -0.1, 0.21, -0.21, 0.33, -0.33, 0.47, -0.47, 0.63, -0.63, 0.82, -0.82, 1.05, -1.05, 1.35, -1.35, 1.75, -1.75, 2.2, -2.2, 2.7, -2.7]); // rad, > 0: to the right; the last six: only along a wall that he stands before
  const STEPS = 1 / 30, ALONG = 17, SHUT = 500; // (a cost: that way there is a wall)
  const SEES = 5, REACT = 0.55; // m; s: nearer to a touch than that he slows down
  const MANY = 40, oX = new Float32Array(MANY), oZ = new Float32Array(MANY), oVX = new Float32Array(MANY), oVZ = new Float32Array(MANY), oR = new Float32Array(MANY);
  const boxes = new Int32Array(16); let nO = 0, nBox = 0;
  const other = (dx, dz, ux, uz, r) => { if (nO < MANY) { oX[nO] = dx; oZ[nO] = dz; oVX[nO] = ux; oVZ[nO] = uz; oR[nO++] = r; } };
  const free = (qx, qz, i) => clear(i, qx, qz, BODY - 0.08);
  // going to a place: where, how near he has got; on a route (stepRoute): from where; and for how long he has got no further
  const wayTo = new Float32Array(N), nearest = new Float32Array(N), since = new Float32Array(N), fromX = new Float32Array(N), fromZ = new Float32Array(N);
  /** How much slimmer walker i makes himself, m: held up, he turns a shoulder forward. */
  const heldUp = (i) => Math.max(stuck[i], still[i], state[i] === ST.walk ? since[i] - 1.2 : 0);
  const slim = (i) => { const held = heldUp(i); return clamp((held - 0.6) * 0.12, 0, held > 2.5 && held < 6 ? 0.3 : 0.17); };
  const WAY = { x: 0, z: 0, v: 0, sepX: 0, sepZ: 0, blocked: 0 };
  /**
   * The way for walker i who wants to go (ux, uz), a unit vector, at v m/s: WAY.x, z its direction, WAY.v how fast, WAY.sepX,
   * sepZ to be pushed besides (m/s). far: m to where he is going; what is behind that is no concern. road: he may step on it.
   */
  function findWay(i, ux, uz, v, far, road) {
    const px = x[i], pz = z[i], held = heldUp(i), thin = slim(i); // held up: a shoulder forward
    WAY.x = ux; WAY.z = uz; WAY.v = v; WAY.sepX = WAY.sepZ = WAY.blocked = 0;
    nO = nBox = 0;
    if (round[i]) round[i] = Math.sign(round[i]) * Math.max(0, Math.abs(round[i]) - v * STEPS); // (he goes about v: seconds are metres)
    const mine = leader[i] >= 0 ? leader[i] : i, cx = Math.floor((px - gx0) / CELL), cz = Math.floor((pz - gz0) / CELL);
    for (let gzI = Math.max(0, cz - 2); gzI <= Math.min(GH - 1, cz + 2); gzI++) for (let gxI = Math.max(0, cx - 2); gxI <= Math.min(GH - 1, cx + 2); gxI++) {
      for (let j = gHead[gzI * GH + gxI]; j >= 0; j = gNext[j]) {
        if (j === i) continue;
        const dx = x[j] - px, dz = z[j] - pz, d2 = dx * dx + dz * dz;
        if (d2 > SEES * SEES || Math.abs(y[j] - y[i]) > 1.5) continue;
        const same = (leader[j] >= 0 ? leader[j] : j) === mine && !downT[j], r = downT[j] ? BODY + LYING : same ? 0.52 : 2 * BODY + 0.06 - thin;
        if (d2 < r * r) { const d = Math.sqrt(d2) || 1e-3, k = (r - d) / r * (same && leader[i] < 0 ? 0.5 : 1.6); // (his own people make way for the one who leads)
          WAY.sepX -= dx / d * k; WAY.sepZ -= dz / d * k; }
        if (!(same && leader[i] < 0) && (dx * ux + dz * uz > -0.3 || d2 < 1)) other(dx, dz, vx[j], vz[j], same ? 0.33 : r); // (shoulder to shoulder with his own people: no reason to slow down)
      }
    }
    // the player: with more room, never through
    if (player >= 0 && OB) {
      const dx = OB.x[player] - px, dz = OB.z[player] - pz, d2 = dx * dx + dz * dz, r = BODY + OB.r[player] + 0.15;
      if (d2 < SEES * SEES) other(dx, dz, OB.vx[player], OB.vz[player], r);
      if (d2 < r * r) { const d = Math.sqrt(d2) || 1e-3, k = (r - d) / r * 3; WAY.sepX -= dx / d * k; WAY.sepZ -= dz / d * k; }
    }
    // whoever takes part in something and is on the move
    for (let m = movers ? movers[moversAt] : 0, o = moversAt + 1; m > 0; m--, o += 4) {
      const dx = movers[o] - px, dz = movers[o + 1] - pz, d2 = dx * dx + dz * dz, r = 2 * BODY + 0.06 - thin;
      if (d2 > SEES * SEES) continue;
      other(dx, dz, movers[o + 2], movers[o + 3], r);
      if (d2 < r * r) { const d = Math.sqrt(d2) || 1e-3, k = (r - d) / r * 2; WAY.sepX -= dx / d * k; WAY.sepZ -= dz / d * k; }
    }
    // posts and trunks
    const posted = postList && far > 0.8 ? postsAt(px, pz) : undefined;
    if (posted) for (let q = 0; q < posted.length; q++) { const o = posted[q]; if (Math.abs(postList[o + 3] - y[i]) < 1.5) other(postList[o] - px, postList[o + 1] - pz, 0, 0, postList[o + 2] + PASS + 0.05 - thin); }
    const aside = driven >= 0 && stepAside(driven, px, pz) ? driven : -1;
    // vehicles: never into one that moves, round one that stands
    if (OB) {
      const vcx = Math.floor((px - vgx0) / VC), vcz = Math.floor((pz - vgz0) / VC);
      for (let gz = Math.max(0, vcz - 1); gz <= Math.min(VG - 1, vcz + 1); gz++) for (let gx = Math.max(0, vcx - 1); gx <= Math.min(VG - 1, vcx + 1); gx++) for (let q = vgHead[gz * VG + gx]; q >= 0; q = vgNext[q]) {
        const k = vList[q], ddx = OB.x[k] - px, ddz = OB.z[k] - pz, rr = OB.r[k] + 3;
        if (ddx * ddx + ddz * ddz > rr * rr) continue;
        if (OB.kind[k] === K.bike && state[i] !== ST.walk) continue;
        const stands = Math.abs(OB.vx[k]) + Math.abs(OB.vz[k]) < 0.25;
        if (k === aside) continue;
        if (stands) { if (nBox < 16) boxes[nBox++] = k; } else if (insideBox(k, px + ux * v * 0.9, pz + uz * v * 0.9, 0.45) || insideBox(k, px + ux * v * 0.35, pz + uz * v * 0.35, 0.35)) WAY.blocked = 1;
        if (!insideBox(k, px, pz, 0.2)) continue;
        if (stands) { WAY.sepX += BP[0] * 2; WAY.sepZ += BP[1] * 2; } else { // out of its path sideways, never along it (it would carry us)
          const sn = Math.sin(OB.heading[k]), cs = Math.cos(OB.heading[k]), sg = (px - OB.x[k]) * cs - (pz - OB.z[k]) * sn >= 0 ? 1 : -1;
          WAY.sepX += cs * sg * 2.5; WAY.sepZ -= sn * sg * 2.5;
        }
      }
    }
    if (WAY.blocked) { WAY.v = 0; return WAY; }
    if (!(v > 0.01)) { WAY.v = 0; return WAY; }
    const walls = nearWall[i], kerb = !road && places.roadClear(px, pz) >= 0 && places.roadClear(px, pz) < 1, edge = onPlat[i] >= 0 && act[i] !== ACT.vanish;
    if (!nO && !nBox && !walls && !kerb && !edge) { aim[i] = Math.atan2(-ux, -uz); return WAY; }
    const H = Math.min(SEES, Math.max(0.5, far)), usual = Math.atan2(-ux, -uz), was = Number.isNaN(aim[i]) ? 0 : wrap(usual - aim[i]); // where he went a moment ago, seen from here
    // he stands before a wall or a fence: which end of it is nearer? That way, until he is past it
    if (walls && round[i] === 0 && held > 0.4 && !free(px + ux * 0.4, pz + uz * 0.4, i)) {
      for (let d = 0.4; d < 6 && !round[i]; d += 0.4) for (const s of SIDES) if (free(px - uz * d * s, pz + ux * d * s, i) && free(px - uz * d * s + ux * 0.9, pz + ux * d * s + uz * 0.9, i)) { round[i] = s * (1.5 + d); break; }
    }
    const go = Math.sign(round[i]);
    let best = Infinity, bx_ = ux, bz_ = uz, bf = 0;
    for (let n = 0; n < TURNS.length; n++) {
      if (n === ALONG && best < SHUT) break;
      const a = TURNS[n], ca = Math.cos(a), sa = Math.sin(a), qx = ux * ca - uz * sa, qz = uz * ca + ux * sa;
      const habit = 1.1 * Math.abs(a - was) + (a < 0 ? 0.35 * -a : 0); // no zigzag; and rather to the right
      if (H * H * sa * sa + habit >= best) continue; // not even with the way free
      let f = H, shut = 0;
      if (walls) { if (!free(px + qx * 0.4, pz + qz * 0.4, i)) { f = 0.06; shut = SHUT; } else if (!free(px + qx, pz + qz, i)) { f = Math.min(f, 0.75); if (go) shut = SHUT / 2; } }
      if (go && a * go < -0.05) shut += 40;
      if (kerb && f > 0.06 && places.roadClear(px + qx * 0.5, pz + qz * 0.5) < 0) { f = 0.03; shut = SHUT; }
      if (edge && f > 0.06) { const pk = places.platformAt(px + qx * 0.5, pz + qz * 0.5, pa); if (pk >= 0 && !pa.inside && !pa.end) { f = 0.05; shut = SHUT; } }
      for (let b = 0; b < nBox && f > 0.06; b++) { if (insideBox(boxes[b], px + qx * 0.45, pz + qz * 0.45, 0.26)) { f = 0.06; shut = SHUT; } else if (insideBox(boxes[b], px + qx * 1.1, pz + qz * 1.1, 0.26)) f = Math.min(f, 0.85); }
      for (let o = 0; o < nO; o++) {
        // when do we touch, if both go on like this?
        const wx_ = qx * v - oVX[o], wz_ = qz * v - oVZ[o], b = oX[o] * wx_ + oZ[o] * wz_;
        if (b <= 0) continue;
        const ww = wx_ * wx_ + wz_ * wz_, c = oX[o] * oX[o] + oZ[o] * oZ[o] - oR[o] * oR[o];
        if (c <= 0) { f = Math.min(f, 0.05 + 0.3 * Math.max(0, 1 - b / (Math.sqrt(ww * (c + oR[o] * oR[o])) || 1))); continue; } // touching: away, if need be along
        const disc = b * b - ww * c;
        if (disc <= 0) continue;
        const way = (b - Math.sqrt(disc)) / ww * v;
        if (way < f) f = way;
      }
      const cost = H * H + f * f - 2 * H * f * ca + habit + shut;
      if (cost < best) { best = cost; bx_ = qx; bz_ = qz; bf = f; }
    }
    WAY.x = bx_; WAY.z = bz_; WAY.v = Math.min(v, Math.max(0, bf - 0.04) / REACT);
    aim[i] = Math.atan2(-bx_, -bz_);
    return WAY;
  }
  /** The player's car comes this way: aside, to the nearer side, before it is here. It drives where no other car does. */
  function stepAside(k, px, pz) {
    const h = OB.heading[k], sn = Math.sin(h), cs = Math.cos(h), dx = px - OB.x[k], dz = pz - OB.z[k], v = -OB.vx[k] * sn - OB.vz[k] * cs;
    if (Math.abs(v) < 0.25 || dx * dx + dz * dz > 45 * 45) return false;
    const f = (-dx * sn - dz * cs) * Math.sign(v), rt = dx * cs - dz * sn, fast = Math.abs(v), gap = f - OB.hl[k];
    if (gap < -2 * OB.hl[k] - 0.3 || gap > 1.5 + fast * 2.6 || Math.abs(rt) > OB.hw[k] + 0.75) return false;
    const sg = rt >= 0 ? 1 : -1, hurry = gap < fast * 1.3 + 1 ? 3 : 1.8;
    WAY.sepX += cs * sg * hurry; WAY.sepZ -= sn * sg * hurry; WAY.blocked = 1;
    return true;
  }
  const AV = places.avoid ?? [];
  /** Bend the walking direction (dx, dz) round any avoid disc ahead; result in AVD. */
  const AVD = { x: 0, z: 0 };
  function aroundDiscs(i, dx, dz) {
    AVD.x = dx; AVD.z = dz;
    for (let a = 0; a < AV.length; a++) {
      const d = AV[a], ox = d.x - x[i], oz = d.z - z[i];
      const ahead = ox * dx + oz * dz;
      if (ahead < -0.3 || ahead > 5) continue;
      const side = ox * -dz + oz * dx;             // > 0: the disc is to my right
      const clear = d.r + 0.55;
      if (Math.abs(side) >= clear) continue;
      // steer to pass on the side we are already on, harder the closer it is
      const k = (clear - Math.abs(side)) / clear * (1.4 - Math.min(1, ahead / 5));
      const sg = side > 0 ? -1 : 1;                // step left of a disc on the right, and back
      let nx = dx + -dz * sg * k, nz = dz + dx * sg * k;
      const l = hyp(nx, nz) || 1; AVD.x = nx / l; AVD.z = nz / l;
    }
    return AVD;
  }
  // ---- trunks, lamp posts and the like: known by the cells of a grid they are near to ----
  const GRID = 4, NEAR = 1.6, PASS = 0.2, posts = new Map(); // m; NEAR: how far off a post is in a cell's list; PASS: half a body, an arm may brush by
  let postList = null, movers = null, moversAt = 0;
  const setMovers = (list, at = 0) => { movers = list; moversAt = at; };
  function setPosts(list) {
    posts.clear(); postList = list?.length ? list : null;
    for (let o = 0; postList && o < list.length; o += 4) {
      const cx = list[o], cz = list[o + 1], m = NEAR + list[o + 2];
      for (let a = Math.floor((cx - m) / GRID); a <= Math.floor((cx + m) / GRID); a++) for (let b = Math.floor((cz - m) / GRID); b <= Math.floor((cz + m) / GRID); b++) {
        const key = a * 65536 + b, l = posts.get(key); if (l) l.push(o); else posts.set(key, [o]);
      }
    }
  }
  const postsAt = (px, pz) => posts.get(Math.floor(px / GRID) * 65536 + Math.floor(pz / GRID));
  /** Out of a post, a little every step, unless that leads onto the road or into a wall. */
  function besidePosts(i, dt) {
    const l = postsAt(x[i], z[i]); if (!l) return;
    const thin = slim(i); // (between a post and a wall he turns a shoulder)
    for (let q = 0; q < l.length; q++) {
      const o = l[q], ex = x[i] - postList[o], ez = z[i] - postList[o + 1], lim = postList[o + 2] + PASS - thin, dd = hyp(ex, ez);
      if (dd >= lim || dd < 1e-3 || Math.abs(postList[o + 3] - y[i]) > 1.5) continue;
      const k = Math.min(lim - dd, 1.5 * dt) / dd, nx = x[i] + ex * k, nz = z[i] + ez * k;
      if ((places.roadClear(nx, nz) < 0 && places.roadClear(x[i], z[i]) >= 0) || !clear(i, nx, nz, BODY - 0.04)) continue;
      x[i] = nx; z[i] = nz;
    }
  }
  // the push direction out of the last box hit (a typed array: a captured number would be boxed)
  const BP = new Float64Array(2);
  function insideBox(k, px, pz, pad) {
    const dx = px - OB.x[k], dz = pz - OB.z[k];
    if (!OB.box[k]) { const d = hyp(dx, dz), r = OB.r[k] + pad; if (d < r) { BP[0] = dx / (d || 1); BP[1] = dz / (d || 1); return true; } return false; }
    const h = OB.heading[k], s = Math.sin(h), c = Math.cos(h);
    const f = -dx * s - dz * c, rt = dx * c - dz * s;
    const hl = OB.hl[k] + pad, hw = OB.hw[k] + pad;
    if (Math.abs(f) < hl && Math.abs(rt) < hw) {
      if (hl - Math.abs(f) < hw - Math.abs(rt)) { const sg = Math.sign(f) || 1; BP[0] = -s * sg; BP[1] = -c * sg; }
      else { const sg = Math.sign(rt) || 1; BP[0] = c * sg; BP[1] = -s * sg; }
      return true;
    }
    return false;
  }

  function integrate(i, dt, dvx, dvz, accel) {
    const k = Math.min(1, dt * accel);
    vx[i] += (dvx - vx[i]) * k; vz[i] += (dvz - vz[i]) * k;
    const sp = hyp(vx[i], vz[i]);
    speed[i] = sp;
    const x0 = x[i], z0 = z[i];
    x[i] += vx[i] * dt; z[i] += vz[i] * dt;
    // the seal in the Marsh Plaza paving and any other disc nobody steps on
    for (let a = 0; a < AV.length; a++) {
      const d = AV[a], ex = x[i] - d.x, ez = z[i] - d.z, dd = hyp(ex, ez), lim = d.r + 0.25;
      if (dd < lim) { const k = (lim - dd) / (dd || 1e-3); x[i] += ex * k; z[i] += ez * k; }
    }
    if (sp > 0.15) {
      const target = Math.atan2(-vx[i], -vz[i]);
      const d = wrap(target - hd[i]), mx = 5 * dt;
      hd[i] = wrap(hd[i] + clamp(d, -mx, mx));
    }
    // walls: every step close to one (known every fifth step)
    if ((i + frame) % 5 === 0) nearWall[i] = clear(i, x[i], z[i], BODY + 1) ? 0 : 1;
    if (nearWall[i] && !clear(i, x[i], z[i], BODY - 0.04)) {
      const h = over(i), r = collision.resolve(x[i], z[i], girth(i, BODY), feet(h), h + 1.7);
      // a big jump means the wall was thin (a fence) and the way out is the far side: stay put
      if (hyp(r.x - x0, r.z - z0) > 0.6) {
        // a big jump goes over a fence or a screen: stay, or step to the nearest free spot close by
        vx[i] = vz[i] = 0;
        if (clear(i, x0, z0, BODY - 0.08)) { x[i] = x0; z[i] = z0; }
        else if (nearFree(i, x0, z0)) { x[i] = nf.x; z[i] = nf.z; }
        else { x[i] = r.x; z[i] = r.z; }
      }
      else { // out of it, but no faster than one steps aside: a shoulder in a thin wall was set 0.4 m over from one picture to the next
        const m = hyp(r.x - x0, r.z - z0), k = Math.min(1, Math.max(hyp(x[i] - x0, z[i] - z0), ASIDE * dt) / (m || 1));
        x[i] = x0 + (r.x - x0) * k; z[i] = z0 + (r.z - z0) * k;
      }
      // against a wall he goes no faster than he gets on: who only pushes is held up, and looks for a way round
      if (dt > 0) { const mx = (x[i] - x0) / dt, mz = (z[i] - z0) / dt, m = hyp(mx, mz); if (m < sp) { vx[i] = mx; vz[i] = mz; speed[i] = m; } }
      lat[i] *= 0.7;
    }
    // platforms: never over the edge onto the tracks
    if (onEdgeCrossing[i] === -1 && places.keepOffTracks(x[i], z[i], kot, act[i] === ACT.vanish ? 0.25 : 0.3)) { x[i] = kot.x; z[i] = kot.z; }
    // standing at a kerb for the walk signal is not standing still (a 100 s cycle can hold
    // someone 90 s)
    const atKerb = state[i] === ST.waitX || (state[i] === ST.follow && leader[i] >= 0 && state[leader[i]] === ST.waitX);
    still[i] = speed[i] < 0.08 && !atKerb ? still[i] + dt : 0;
  }
  const kot = { x: 0, z: 0 };

  const nf = { x: 0, z: 0 };
  /** The nearest free spot within a metre of (px, pz), searched in rings; false if none. */
  function nearFree(i, px, pz) {
    for (let r = 0.15; r <= 1.0; r += 0.15) for (let a = 0; a < 12; a++) {
      const qx = px + Math.cos(a * 0.5236) * r, qz = pz + Math.sin(a * 0.5236) * r;
      if (clear(i, qx, qz, BODY - 0.04)) { nf.x = qx; nf.z = qz; return true; }
    }
    return false;
  }
  function turnTo(i, dt, yaw) { const d = wrap(yaw - hd[i]), mx = 3 * dt; hd[i] = wrap(hd[i] + clamp(d, -mx, mx)); }

  function stepRoute(i, dt) {
    const base = i * MR, n = rLen[i];
    let k = rK[i];
    // progress along the route: advance past nodes we have reached or passed
    let along = 0;
    for (let guard = 0; guard < 6; guard++) {
      const a = rN[base + k], b = rN[base + k + 1];
      const ex = nX[b] - nX[a], ez = nZ[b] - nZ[a], L = hyp(ex, ez) || 1e-3;
      along = ((x[i] - nX[a]) * ex + (z[i] - nZ[a]) * ez) / L;
      const db = hyp(x[i] - nX[b], z[i] - nZ[b]);
      const nextCross = k + 1 < n - 1 && roadEdge[rE[base + k + 1]] !== 0;
      // (a way that turns straight back: not to its very tip, the pull forward and the pull back would hold him there)
      const c = rN[base + k + 2], back = nextCross && db < 1.4 && ((nX[c] - nX[b]) * ex + (nZ[c] - nZ[b]) * ez) < -0.3 * L * hyp(nX[c] - nX[b], nZ[c] - nZ[b]);
      if (k < n - 2 && (along >= L - 0.15 || (db < 1.4 && !nextCross) || back)) {
        if (nextCross && cleared[i] !== k + 1) break; // decided at the kerb below
        // cleared on 'walk' but held up since, and now it shows stop: wait for the next one
        if (nextCross && !goJayOf[i] && walkState(edges[rE[base + k + 1]].crossing) === 'stop') { rK[i] = k; cleared[i] = -1; startWaiting(i, k); return; }
        k++;
        const e = rE[base + k];
        if (edges[e].kind === 'crossing') { onEdgeCrossing[i] = edges[e].crossing; enteredX[i] = edges[e].crossing; enteredAt[i] = T; enteredJay[i] = goJayOf[i]; }
        else onEdgeCrossing[i] = roadEdge[e] ? -2 : -1; // -2: an unmarked crossing
        continue;
      }
      break;
    }
    rK[i] = k;
    // the kerb: decide before stepping onto a crossing
    if (k + 1 < n - 1 && cleared[i] !== k + 1 && roadEdge[rE[base + k + 1]] !== 0) {
      const b = rN[base + k + 1];
      const db = hyp(x[i] - nX[b], z[i] - nZ[b]);
      if (db < 3.2) {
        if (canStart(i, k + 1)) { cleared[i] = k + 1; goJayOf[i] = goJay; }
        else { startWaiting(i, k); return; }
      }
    }
    // the end of the route
    const aE = rN[base + n - 1];
    const dEnd = hyp(x[i] - nX[aE], z[i] - nZ[aE]);
    const aL = rN[base + Math.max(0, n - 2)], past = k >= n - 2 && n > 1 && along >= hyp(nX[aE] - nX[aL], nZ[aE] - nZ[aL]) - 0.3; // beside it
    if ((k >= n - 2 && dEnd < 1.3 && (dEnd < 0.4 || places.roadClear(nX[aE], nZ[aE]) < 0 || !cutsRoad(i))) || past || n < 2) { arrive(i); return; }

    const c = computeCarrot(i, along, k, P.look);
    let dx = c.x - x[i], dz = c.z - z[i];
    const dl = hyp(dx, dz) || 1e-3;
    // pushed well off the route (by a crowd, a car, a wall): if the way back crosses a fence, a
    // kerb or a wall, set off again from a node on this side instead of cutting across
    if (dl > c.hw + 3 && (i + frame) % 15 === 0 && !places.straightClear(x[i], z[i], c.x, c.z)) {
      if (!walkOn(i)) kill(i);
      return;
    }
    dx /= dl; dz /= dl;
    if (AV.length) { aroundDiscs(i, dx, dz); dx = AVD.x; dz = AVD.z; }
    const onX = onEdgeCrossing[i] >= 0;
    let v = pref[i] * (onX ? 1.15 : 1);
    if (c.end) v = Math.min(v, 0.4 + dl * 0.8);
    // the road is entered only over a crossing (marked or not) of this route: anywhere else a
    // step off the kerb is refused (a route that would cut a corner over the road goes along the kerb)
    const crossingHere = roadEdge[rE[base + k]] !== 0 || (k + 1 < n - 1 && cleared[i] === k + 1 && roadEdge[rE[base + k + 1]] !== 0);
    const w = findWay(i, dx, dz, v, 1e3, crossingHere);
    integrate(i, dt, w.x * w.v + w.sepX, w.z * w.v + w.sepZ, 3.5);
    if (postList) besidePosts(i, dt);
    // stuck: reroute, or (unseen) vanish
    if (hyp(x[i] - fromX[i], z[i] - fromZ[i]) > 0.5) { fromX[i] = x[i]; fromZ[i] = z[i]; since[i] = 0; } else since[i] += dt;
    if (since[i] > 7) { since[i] = 0; if (hidden(i)) kill(i); else walkOn(i); return; }
    if (speed[i] < 0.15) {
      stuck[i] += dt;
      if (stuck[i] > 12) { stuck[i] = 0; if (hidden(i)) kill(i); else walkOn(i); }
    } else stuck[i] = Math.max(0, stuck[i] - dt * 2);
    pose[i] = POSE.walk;
  }
  const goJayOf = new Uint8Array(N);

  /** The straight way from here to his place leads over the corner of a road: he goes on to the end of the path first. */
  function cutsRoad(i) {
    const s = goal[i] === GOAL.spot ? spotOf[i] : -1; if (s < 0 && goal[i] !== GOAL.wander) return false;
    const dx = (s < 0 ? wx[i] : spots.x[s]) - x[i], dz = (s < 0 ? wz[i] : spots.z[s]) - z[i], d = hyp(dx, dz) || 1;
    for (let t = 0.4; t < Math.min(d, 4); t += 0.4) if (places.roadClear(x[i] + dx / d * t, z[i] + dz / d * t) < 0) return true;
    return false;
  }
  function arrive(i) {
    const g = goal[i];
    onEdgeCrossing[i] = -1;
    // a long route is stored truncated: plan the rest from here
    const last = rN[i * MR + rLen[i] - 1];
    if (dest[i] >= 0 && last !== dest[i]) { const d = dest[i]; if (plan(i, last, d)) return; }
    if (g === GOAL.spot && spotOf[i] >= 0) {
      const s = spotOf[i];
      state[i] = ST.goto; act[i] = ACT.spot; tx[i] = spots.x[s]; tz[i] = spots.z[s]; tYaw[i] = spots.h[s]; ty[i] = spots.y[s];
      return;
    }
    if (g === GOAL.wander) {
      tx[i] = wx[i]; tz[i] = wz[i];
      if (gsize[i] > 1 && leader[i] < 0) { formStandingGroup(i, tx[i], tz[i], 30 + rng() * 150); return; }
      state[i] = ST.goto; act[i] = ACT.wander; tYaw[i] = hd[i] + (rng() - 0.5) * 2; ty[i] = places.groundY(tx[i], tz[i]);
      idlePose[i] = rng() < 0.5 ? POSE.phone : POSE.stand; timer[i] = 4 + rng() * 25;
      return;
    }
    if ((g === GOAL.front || g === GOAL.edge) && hidden(i)) { kill(i); return; }
    // in view, or passing through: carry on somewhere else
    if (!newDestination(i, rN[i * MR + rLen[i] - 1])) { if (hidden(i)) kill(i); else if (!toKerb(i)) { state[i] = ST.idle; act[i] = ACT.wander; timer[i] = 10; idlePose[i] = POSE.phone; tYaw[i] = hd[i]; } }
  }

  const OFF_ROAD = 1.25; // m/s at least, while a foot is still on the carriageway
  function stepGoto(i, dt) {
    let dx = tx[i] - x[i], dz = tz[i] - z[i], d = hyp(dx, dz);
    const goal_ = tx[i] + tz[i] * 1.7; if (wayTo[i] !== Math.fround(goal_) || d < nearest[i] - 0.1) { wayTo[i] = goal_; nearest[i] = d; since[i] = 0; } else since[i] += dt;
    const lost = act[i] === ACT.spot && spotOf[i] >= 0 && d < 4 && his(spotOf[i]); // the player was there first
    if (still[i] > 5 || since[i] > 6 || lost) {
      // cannot get there (someone or something in the way)
      if (d < 1.0 && act[i] !== ACT.vanish && !lost) { tx[i] = x[i]; tz[i] = z[i]; dx = dz = d = 0; }
      else {
        still[i] = since[i] = 0;
        if (act[i] === ACT.vanish && hidden(i)) { kill(i); return; }
        if (spotOf[i] >= 0 && spotOcc[spotOf[i]] === i) spotOcc[spotOf[i]] = -1;
        spotOf[i] = -1; act[i] = ACT.none;
        if (!walkOn(i)) kill(i);
        return;
      }
    }
    if (d < 0.12 || (d < 0.6 && still[i] > 1.5) || (act[i] === ACT.spot && d < 1.0 && still[i] > 0.8)) {
      vx[i] = vz[i] = speed[i] = 0; still[i] = 0;
      if (act[i] === ACT.vanish) {
        // the bus or train left without them: nobody dissolves in sight, they walk on
        if (!hidden(i) && !atDoors(x[i], z[i])) { act[i] = ACT.none; if (walkOn(i)) return; }
        kill(i); return;
      }
      if (act[i] === ACT.route) { act[i] = ACT.none; if (!walkOn(i)) kill(i); return; }
      if (d < 0.12 || act[i] === ACT.spot) { x[i] = tx[i]; z[i] = tz[i]; } // sit down where the seat is
      if (act[i] === ACT.wander && toKerb(i)) return;
      state[i] = ST.idle;
      if (act[i] === ACT.spot && spotOf[i] >= 0) settleAtSpot(i, spotOf[i]);
      return;
    }
    let v = Math.min(pref[i] * 0.95, 0.25 + d * 0.9);
    if (v < OFF_ROAD && act[i] !== ACT.vanish && places.roadClear(x[i], z[i]) < 0) v = OFF_ROAD; // off the road first, then slow down
    let ux = dx / d, uz = dz / d;
    if (AV.length && d > 1.2) { aroundDiscs(i, ux, uz); ux = AVD.x; uz = AVD.z; }
    // never step off the kerb on the way (the road is crossed only on a route, at a crossing)
    const x0 = x[i], z0 = z[i], onWalk = act[i] !== ACT.vanish && places.roadClear(x0, z0) >= 0;
    const w = findWay(i, ux, uz, v, d, act[i] === ACT.vanish && d <= 3), k = d < 0.8 ? 0.3 : 1;
    integrate(i, dt, w.x * w.v + w.sepX * k, w.z * w.v + w.sepZ * k, 4);
    if (postList && d > 1.2) besidePosts(i, dt);
    // nor does making room for others push anybody off it
    // (an alley without a kerb, between the path and the lawn, he crosses: once nothing is coming)
    if (onWalk && places.roadClear(x[i], z[i]) < 0 && !(places.level(x[i], z[i]) && roadClearSeg(x0, z0, x0 + ux * 4, z0 + uz * 4, 2.5))) {
      if (places.level(x[i], z[i])) since[i] = Math.max(0, since[i] - dt * 1.02);
      x[i] = x0; z[i] = z0; vx[i] *= 0.3; vz[i] *= 0.3;
    }
    stand(i, dt);
    pose[i] = POSE.walk;
  }

  /** At the tables, on the benches and on the lawns people come and go while nobody looks: more leave than walk there. */
  let turn = 0;
  const REST = [(k) => k === SPOT.table, (k) => k === SPOT.bench || k === SPOT.sit, (k) => k === SPOT.grass];
  function refillSeats() {
    const mine = REST[turn = (turn + 1) % REST.length]; let want = 0, taken = 0, pick = -1, n = 0;
    for (const s of restN) { if (!mine(spots.kind[s])) continue; want += usualAt(s) * share; if (spotOcc[s] >= 0) taken++; else if (!isVisible(spots.x[s], spots.z[s], 3) && !his(s) && rng() * ++n < 1) pick = s; }
    if (pick >= 0 && taken < want - 0.5) spawnAtSpot(pick, spots.kind[pick] === SPOT.grass ? 60 + rng() * 900 : 60 + rng() * 360);
  }
  function leaveSpot(i) {
    const s = spotOf[i];
    if (s >= 0 && spotOcc[s] === i) spotOcc[s] = -1;
    spotOf[i] = -1;
    const n = s >= 0 ? spots.node[s] : nearestNode(i);
    if (seated(idlePose[i]) && !warming) { x[i] -= Math.sin(tYaw[i]) * FEET[idlePose[i]]; z[i] -= Math.cos(tYaw[i]) * FEET[idlePose[i]]; idlePose[i] = POSE.stand; } // he sets out where his feet are, not in the seat
    if (n < 0) { if (!walkOn(i)) kill(i); return; }
    // walk to the node first (off a platform, off a bench), then a route
    state[i] = ST.goto; act[i] = ACT.route; tx[i] = nX[n]; tz[i] = nZ[n];
  }

  function stepIdle(i, dt) {
    // stay put, face the way the spot faces; only the player can nudge (and relaxOverlaps(), when somebody has to get past)
    vx[i] = vz[i] = 0;
    if (player >= 0 && OB && !seated(idlePose[i])) {
      const dx = x[i] - OB.x[player], dz = z[i] - OB.z[player], d = hyp(dx, dz) || 1e-3, r = BODY + OB.r[player] + 0.1;
      if (d < r) {
        const nx = x[i] + dx / d * 0.6 * dt, nz = z[i] + dz / d * 0.6 * dt;
        if ((places.kerbClear(nx, nz) >= 0 || places.kerbClear(x[i], z[i]) < 0) && places.roadClear(nx, nz) >= 0 && clear(i, nx, nz, BODY - 0.05)) { x[i] = nx; z[i] = nz; }
      }
    }
    if ((i + frame) % 4 === 0 && places.keepOffTracks(x[i], z[i], kot, 0.3)) { x[i] = kot.x; z[i] = kot.z; }
    speed[i] = 0;
    turnTo(i, dt, tYaw[i]);
    y[i] = ty[i];
    pose[i] = idlePose[i];
    if (leader[i] >= 0) return; // a follower waits for its leader
    if (rise[i] > 0) { if ((rise[i] -= dt) <= 0) leaveSpot(i); return; } // on his feet again: off he goes
    timer[i] -= dt;
    if (timer[i] <= 0) {
      if (act[i] === ACT.groupStand) {
        // the group walks on together
        for (let j = 0; j < used; j++) if (state[j] && leader[j] === i) { state[j] = ST.follow; act[j] = ACT.none; }
        act[i] = ACT.none;
        if (!walkOn(i)) kill(i);
        return;
      }
      if (act[i] === ACT.spot) {
        if (spots.kind[spotOf[i]] === SPOT.table) { if (warming || !isVisible(x[i], z[i], 3)) kill(i); else timer[i] = 5 + rng() * 10; return; } // (from a table nobody goes in view: he would walk through it)
        if (!seated(idlePose[i]) || warming) { leaveSpot(i); return; }
        x[i] -= Math.sin(tYaw[i]) * FEET[idlePose[i]]; z[i] -= Math.cos(tYaw[i]) * FEET[idlePose[i]]; // he gets up: over his feet
        idlePose[i] = POSE.stand; rise[i] = SIT_TIME + 0.1; return;
      }
      act[i] = ACT.none;
      if (!walkOn(i)) kill(i);
    }
  }

  function stepWaitX(i, dt) {
    waited[i] += dt;
    const base = i * MR, k = rK[i];
    if (canStart(i, k + 1)) {
      releaseWait(i);
      cleared[i] = k + 1; goJayOf[i] = goJay; state[i] = ST.walk;
      stepRoute(i, dt);
      return;
    }
    // (still: how long he has not got on. So long he keeps to the place he has chosen, and turns a shoulder between the others: slim())
    if ((frame + i) % 30 === 0 && waited[i] > 2 && speed[i] < 0.1 && (still[i] < 0.1 || still[i] > 6 || waited[i] < 3) && places.kerbClear(x[i], z[i]) < 0) offRoad(i);
    // drift into the waiting place, then stand
    const dx = tx[i] - x[i], dz = tz[i] - z[i], d = hyp(dx, dz);
    if (d > 0.1) {
      const v = Math.min(1.1, d * 1.5);
      const w = findWay(i, dx / d, dz / d, v, d, false), x0 = x[i], z0 = z[i], held = still[i];
      integrate(i, dt, w.x * w.v + w.sepX * 0.5, w.z * w.v + w.sepZ * 0.5, 4);
      // (the others who wait do not push him off the kerb; who stands in the road goes on to his place off it)
      const c0 = places.kerbClear(x0, z0), c1 = places.kerbClear(x[i], z[i]);
      if (c1 < 0.15 && c1 < c0 && (c0 >= 0.15 || places.kerbClear(tx[i], tz[i]) < 0.15)) { x[i] = x0; z[i] = z0; vx[i] = vz[i] = speed[i] = 0; }
      if (speed[i] < 0.1) still[i] = (c0 < 0 ? held : 0) + dt; // (integrate() begins again for all who wait)
      if (still[i] > 0.8 && places.railSlack(x[i], z[i]) >= 0 && places.kerbClear(x[i], z[i]) >= 0) { tx[i] = x[i]; tz[i] = z[i]; } // no getting closer: here, then (but not on the tracks, nor in the road)
      pose[i] = POSE.walk;
    } else { vx[i] = vz[i] = speed[i] = 0; turnTo(i, dt, tYaw[i]); pose[i] = idlePose[i]; still[i] = 0; }
  }

  const standable = (i, px, pz) => places.kerbClear(px, pz) >= 0.15 && clear(i, px, pz, BODY) && places.railSlack(px, pz) >= 0;
  /** Where many come at once, somebody finds no room on the island and waits in the lane: then a car waits for him, he for the car,
   *  and everybody for both. So he goes where there is room, a little further along. */
  function offRoad(i) {
    const turn = rng() * TAU; still[i] = 0;
    for (let r = 0.6; r <= 4.3; r += 0.6) for (let q = 0; q < 12; q++) {
      const px = x[i] + Math.cos(turn + q * Math.PI / 6) * r, pz = z[i] + Math.sin(turn + q * Math.PI / 6) * r;
      if (!standable(i, px, pz) || trackAt(px, pz) < OFF_TRACK) continue;
      let room = true; for (let j = 0; j < used && room; j++) if (j !== i && state[j] && hyp(x[j] - px, z[j] - pz) < 0.65) room = false;
      if (room) { tx[i] = px; tz[i] = pz; return; }
    }
  }
  function stepFollow(i, dt) {
    const L = leader[i];
    if (L < 0 || !state[L]) { leader[i] = -1; state[i] = ST.walk; if (!walkOn(i)) kill(i); return; }
    if (state[L] === ST.goto && act[L] === ACT.groupStand) return; // set up by formStandingGroup
    // formation beside the leader, at the leader's pace
    const c = Math.cos(hd[L]), s = Math.sin(hd[L]);
    // on a crossing the group closes up (crossings are narrow; a rail crossing is 3 m wide)
    // and there, and where the way is narrow, the third falls in behind
    const e = state[L] === ST.walk ? rE[L * MR + rK[L]] : -1, tight = e >= 0 && halfWidth(e) < 1.4, row = (tight || onEdgeCrossing[L] !== -1) && gslot[i] > 0 && gsize[i] > 2 ? 0.85 : 0.15;
    const off = row > 0.5 ? 0.15 : (gslot[i] - gslot[L]) * (onEdgeCrossing[L] !== -1 ? 0.72 : tight ? 0.8 : 1);
    let gx = x[L] + c * off + s * row, gz = z[L] - s * off + c * row;
    // no room beside the leader (the kerb, a wall): fall in behind; and where that is the road they have just crossed, on the other side, or ahead
    const road = onEdgeCrossing[L] !== -1 || (e >= 0 && roadEdge[e] > 0);
    // past the edge of the crosswalk: behind, too
    if (onEdgeCrossing[L] >= 0 && e >= 0 && row < 0.5) {
      const { a, b } = edges[e], ux = nX[b] - nX[a], uz = nZ[b] - nZ[a], l = hyp(ux, uz) || 1, side = Math.abs(((gx - nX[a]) * uz - (gz - nZ[a]) * ux) / l);
      if (side > halfWidth(e) + 0.1 && side > Math.abs(((x[L] - nX[a]) * uz - (z[L] - nZ[a]) * ux) / l)) { gx = x[L] + s * 0.8; gz = z[L] + c * 0.8; }
    }
    if (!road && !standable(i, gx, gz)) {
      const bx0 = x[L] + s * 0.8, bz0 = z[L] + c * 0.8; gx = bx0; gz = bz0;
      if (!standable(i, gx, gz)) { gx = x[L] - c * off; gz = z[L] + s * off; if (!standable(i, gx, gz)) { gx = x[L] - s * 0.8; gz = z[L] - c * 0.8; if (!standable(i, gx, gz)) { gx = bx0; gz = bz0; } } }
    }
    const dx = gx - x[i], dz = gz - z[i], d = hyp(dx, dz);
    const lv = speed[L];
    const fwdX = -s, fwdZ = -c;
    const leaderStill = state[L] === ST.idle || lv < 0.15; // (on his last steps to where he waits he is still followed)
    if (d > 7 || (still[i] > 6 && !leaderStill)) {
      // lost the group: carry on alone to the same place
      leader[i] = -1; gsize[i] = 1; still[i] = 0; state[i] = ST.walk;
      const from = nearestNode(i);
      if (from < 0 || dest[L] < 0 || !plan(i, from, dest[L])) { if (!walkOn(i)) kill(i); } else goal[i] = GOAL.through;
      return;
    }
    if (leaderStill && (d < 0.3 || (d < 1.2 && still[i] > 0.6 && hyp(x[L] - x[i], z[L] - z[i]) > 0.45 && (road || places.roadClear(x[i], z[i]) >= 0)))) { // (never in the one it goes with, nor on the road)
      const kept = still[i];
      vx[i] = vz[i] = speed[i] = 0; still[i] = d < 0.3 ? 0 : Math.min(2, kept);
      turnTo(i, dt, hd[L] + (gslot[i] > 0 ? 0.4 : -0.4) * (state[L] === ST.idle ? 1 : 0.3));
      pose[i] = state[L] === ST.waitX ? idlePose[L] : state[L] === ST.idle ? POSE.stand : POSE.stand;
      y[i] = y[L];
      return;
    }
    // velocity: the leader's, plus a correction toward the slot
    let wx = (leaderStill ? 0 : vx[L]) + dx * 1.4, wz = (leaderStill ? 0 : vz[L]) + dz * 1.4;
    const wl = hyp(wx, wz), vmax = Math.max(lv * 1.25, 1.0) + 0.3;
    if (wl > vmax) { wx *= vmax / wl; wz *= vmax / wl; }
    else if (wl < OFF_ROAD && wl > 0.1 && state[L] !== ST.walk && state[L] !== ST.waitX && places.roadClear(x[i], z[i]) < 0) { wx *= OFF_ROAD / wl; wz *= OFF_ROAD / wl; } // he has arrived, they are still on the road
    const wv = hyp(wx, wz) || 1e-3, w = findWay(i, wx / wv, wz / wv, wv, leaderStill ? d : 1e3, onEdgeCrossing[L] !== -1 || places.roadClear(x[L], z[L]) < -0.3); // (he who only brushes the corner of a road crosses none)
    integrate(i, dt, w.x * w.v + w.sepX * 0.6, w.z * w.v + w.sepZ * 0.6, 5);
    if (postList) besidePosts(i, dt);
    stand(i, dt);
    // so the test does not count a follower standing beside a waiting leader as stuck
    if (leaderStill) still[i] = Math.min(still[i], 2);
    pose[i] = POSE.walk;
    void fwdX; void fwdZ;
  }

  // ---- trains and buses: boarding and alighting --------------------------------------------
  /** Who walks with i gets on with him. */
  function together(i) {
    for (let j = 0; j < used; j++) if (state[j] === ST.follow && leader[j] === i) { leader[j] = -1; gsize[j] = 1; still[j] = 0; state[j] = ST.goto; act[j] = ACT.vanish; tx[j] = tx[i]; tz[j] = tz[i]; }
  }
  function stepTransit(dt) {
    if (!layout) return;
    for (let p = 0; p < platformOf.length; p++) dwellState[p] = -1;
    for (const [si, side, arrive, depart, phase] of dwells) {
      const u = mod(T - phase - arrive, SERVICE.headway);
      const key = si * 2 + (side > 0 ? 0 : 1);
      if (u < depart - arrive) { dwellState[key] = u; tripOf[key] = Math.round((T - phase - arrive - u) / SERVICE.headway); }
    }
    for (let key = 0; key < platformOf.length; key++) {
      const pk = platformOf[key]; if (pk < 0) continue;
      const pl = places.platforms[pk];
      const u = dwellState[key], trip = tripOf[key];
      if (u < 0) { if (dwellDone[key]) closeDoors(key); dwellDone[key] = 0; continue; }
      const h = hot[pl.hot];
      if (hyp(h.x - fx, h.z - fz) > R) continue;
      stepDoors(pl, key, pk, u, trip, dt);
    }
    // buses: a bus standing at a stop takes its queue
    if (!OB) return;
    for (let q = 0; q < nV; q++) {
      const k = vList[q];
      if (OB.kind[k] !== K.bus || !OB.open[k]) continue; // (one that only waits in the traffic takes nobody)
      for (let hi = 0; hi < hot.length; hi++) {
        const h = hot[hi];
        if (h.kind !== 'bus' || hyp(OB.x[k] - h.x, OB.z[k] - h.z) > 12 || busCool[hi] > T) continue;
        const s = Math.sin(OB.heading[k]), c = Math.cos(OB.heading[k]);
        // the front door: the bus's front right corner (right = (cos h, -sin h))
        const doorX = OB.x[k] - s * (OB.hl[k] - 1.2) + c * (OB.hw[k] + 0.25), doorZ = OB.z[k] - c * (OB.hl[k] - 1.2) - s * (OB.hw[k] + 0.25);
        busCool[hi] = T + 30; // one bus at a time
        // a stop may serve more than one line: most of the queue boards, a few wait for another
        for (let i = 0; i < used; i++) {
          if (state[i] !== ST.idle || act[i] !== ACT.spot || spotOf[i] < 0 || spots.hot[spotOf[i]] !== hi) continue;
          if (h.lines.length > 1 && ((i * 13 + hi) % 10) < 4) continue;
          spotOcc[spotOf[i]] = -1; spotOf[i] = -1; toBus++;
          state[i] = ST.goto; act[i] = ACT.vanish;
          tx[i] = doorX; tz[i] = doorZ;
          together(i);
        }
        // and a few get off and walk away
        const nOff = Math.floor(rng() * (1 + 3 * busy));
        for (let m = 0; m < nOff; m++) {
          const i = freeSlot(); if (i < 0) break;
          initWalker(i);
          // stepped off onto the kerb, clear of the road, then on their way from there
          let ok = false;
          for (let off = 0.8; off <= 3.2 && !ok; off += 0.6) {
            x[i] = doorX + c * off + (rng() - 0.5) * 0.5; z[i] = doorZ - s * off + (rng() - 0.5) * 0.5;
            ok = places.kerbClear(x[i], z[i]) >= 0.3 && collision.isFree(x[i], z[i], BODY);
          }
          y[i] = places.groundY(x[i], z[i]);
          hd[i] = Math.atan2(-c, s);
          const from = ok ? places.nearestClearNode(x[i], z[i], 25) : -1;
          if (!ok || from < 0 || !places.straightClear(x[i], z[i], nX[from], nZ[from]) || !newDestination(i, from)) { state[i] = ST.dead; alive--; }
        }
      }
    }
  }
  const lq = {}, dp = { x: 0, z: 0 };
  let toTrain = 0, toBus = 0;
  const busCool = new Float64Array(hot.length);
  /** Fewer walk to a platform than its trains take away: new riders appear on it out of sight, to about the number
   *  that stood there at the start (at one the walk graph reaches, one at a time). */
  function refillPlatforms() {
    for (const pl of places.platforms) {
      const h = hot[pl.hot];
      if (hyp(h.x - fx, h.z - fz) > R - 10) continue;
      const want = Math.round(2 + 9 * busy * (1 - 0.6 * night));
      let have = 0;
      for (let s = 0; s < spots.n; s++) if (spots.hot[s] === pl.hot && spotOcc[s] >= 0) have++;
      for (let tries = 0; have < want && tries < (pl.access >= 0 ? 1 : 4); tries++) {
        const s = freeSpotAt(pl.hot, SPOT.platform);
        if (s < 0 || isVisible(spots.x[s], spots.z[s])) continue;
        if (spawnAtSpot(s, 1e9) >= 0) have++;
      }
    }
  }
  // At a train that stands (src/tram-car.js: where its doors are, when they are open, how many get off at each): those who wait
  // come to stand beside the nearest door, let out who comes out of it, then go in one after the other, over the sill and into the
  // car, and are taken out of the count there. Who comes out starts inside. On his way through a door he goes straight and at
  // his own pace: no kerb, rail or other body moves him (`through`), but he waits for the player and for whoever is before him.
  const NDOOR = SECTIONS.length, INSIDE = 0.35, BEFORE = CAR.edge + 0.55, APART = 0.85; // m from the track's middle: where he goes to in there, stands before the door, and how far they keep apart
  const outs = new Uint8Array(platformOf.length * NDOOR), doorAt = new Float64Array(platformOf.length * NDOOR), through = new Int8Array(N), doorOf = new Int16Array(N).fill(-1); // through: 1 in, -1 out; doorAt: when the last one set out
  const dq = { x: 0, z: 0, nx: 0, nz: 0 };
  /** A point before or in door k of the train at platform key: `o` m from the track's middle, `side` m along. */
  function doorPoint(pl, k, o, side = 0) {
    layout.at(doorS(layout.stops[pl.stop], pl.side, k) + side, lq); dq.nx = (lq.ox / lq.h) * pl.side; dq.nz = (lq.oz / lq.h) * pl.side;
    dp.x = lq.x + dq.nx * (lq.h + o); dp.z = lq.z + dq.nz * (lq.h + o); return dp;
  }
  const playerNear = (px, pz, r) => player >= 0 && hyp(OB.x[player] - px, OB.z[player] - pz) < r;
  const byPlatform = (key) => places.platforms[platformOf[key]];
  function stepDoors(pl, key, pk, u, trip, dt) {
    const st = layout.stops[pl.stop];
    if (!dwellDone[key]) { dwellDone[key] = 1; for (let k = 0; k < NDOOR; k++) { outs[key * NDOOR + k] = 0; doorAt[key * NDOOR + k] = 0; } }
    if (u > DOORS.close) { closeDoors(key); return; }
    // to the doors
    if (u > 0.5 && u < DOORS.close - 4) for (let i = 0; i < used; i++) {
      if (state[i] !== ST.idle || act[i] !== ACT.spot || spotOf[i] < 0) continue;
      const s = spotOf[i]; if (spots.kind[s] !== SPOT.platform || spots.hot[s] !== pl.hot) continue;
      if (((i * 7 + key) % 10) / 10 > (u - 0.5) / 5) continue; // not all at once
      let best = -1, bd = Infinity; for (let k = 0; k < NDOOR; k++) if (served(st, pl.side, k)) { doorPoint(pl, k, BEFORE); const d = hyp(dp.x - x[i], dp.z - z[i]); if (d < bd) { bd = d; best = k; } }
      if (best < 0) continue;
      spotOcc[s] = -1; spotOf[i] = -1; toDoor(i, key, best);
      for (let j = 0; j < used; j++) if (state[j] === ST.follow && leader[j] === i) { leader[j] = -1; gsize[j] = 1; still[j] = 0; toDoor(j, key, best); } // who walks with him gets on with him
    }
    if (u < DOORS.open - 0.3) return;
    // out
    for (let k = 0; k < NDOOR; k++) {
      const c = key * NDOOR + k, n = pl.access >= 0 && served(st, pl.side, k) ? alighting(pl.side, trip, pl.stop, k, busy) : 0;
      if (outs[c] >= n) continue;
      if (u > DOORS.close - 2.6) { outs[c] = n; continue; } // (the player stood in the door all the time: they stay in)
      if (u < alightAt(k, outs[c]) || T - doorAt[c] < 0.9 || T < doorAt[c]) continue;
      doorPoint(pl, k, INSIDE); if (playerNear(dp.x, dp.z, 0.9)) continue; doorPoint(pl, k, CAR.edge); if (playerNear(dp.x, dp.z, 0.8)) continue;
      const i = freeSlot(); if (i < 0) { outs[c] = n; continue; }
      initWalker(i); doorPoint(pl, k, INSIDE); x[i] = dp.x; z[i] = dp.z; y[i] = carFloor(lq.s); newY[i] = 0; hd[i] = Math.atan2(-dq.nx, -dq.nz);
      state[i] = ST.goto; act[i] = ACT.board; through[i] = -1; doorOf[i] = c; doorAt[c] = T; outs[c]++; still[i] = 0;
      doorPoint(pl, k, CAR.edge + Math.min(1.5, st.width - 0.55), (outs[c] % 2 ? 1 : -1) * 0.35); tx[i] = dp.x; tz[i] = dp.z;
    }
  }
  const carFloor = () => lq.y + CAR.rail + CAR.floor;
  /** Beside door k, on the side he comes from, leaving the way out free. */
  function toDoor(i, key, k) {
    const pl = byPlatform(key), c = key * NDOOR + k, st = layout.stops[pl.stop]; let n = 0; for (let j = 0; j < used; j++) if (j !== i && state[j] && act[j] === ACT.board && doorOf[j] === c && through[j] === 0) n++;
    doorPoint(pl, k, BEFORE); const along = (x[i] - dp.x) * lq.tx + (z[i] - dp.z) * lq.tz >= 0 ? 1 : -1;
    doorPoint(pl, k, CAR.edge + Math.min(0.55 + (n >> 1) * 0.35, st.width - 0.5), along * (1.0 + (n >> 1) * 0.55));
    state[i] = ST.goto; act[i] = ACT.board; doorOf[i] = c; through[i] = 0; tx[i] = dp.x; tz[i] = dp.z; still[i] = 0; tYaw[i] = Math.atan2(dq.nx, dq.nz);
  }
  /** The doors shut: who still stands outside waits for the next train or walks on; who is in one gets through. */
  function closeDoors(key) {
    for (let i = 0; i < used; i++) {
      if (!state[i] || act[i] !== ACT.board || Math.floor(doorOf[i] / NDOOR) !== key) continue;
      if (through[i] === 0) { act[i] = ACT.none; doorOf[i] = -1; const s = freeSpotAt(byPlatform(key).hot, SPOT.platform); if (s >= 0) { state[i] = ST.goto; act[i] = ACT.spot; spotOf[i] = s; spotOcc[s] = i; tx[i] = spots.x[s]; tz[i] = spots.z[s]; tYaw[i] = spots.h[s]; ty[i] = spots.y[s]; } else if (!walkOn(i)) kill(i); }
      else if (dwellState[key] < 0 || dwellState[key] > DOORS.shut) { if (through[i] > 0) { toTrain++; kill(i); } else out(i, key); }
    }
  }
  /** He is out: on to wherever he goes. */
  function out(i, key) {
    const pl = byPlatform(key); act[i] = ACT.none; through[i] = 0; doorOf[i] = -1; still[i] = 0;
    if (pl.access < 0) { if (!walkOn(i)) kill(i); return; }
    state[i] = ST.goto; act[i] = ACT.route; tx[i] = nX[pl.access]; tz[i] = nZ[pl.access];
  }
  const PACE = 1.15; // m/s through a door
  function stepBoard(i, dt) {
    const c = doorOf[i], key = Math.floor(c / NDOOR), k = c - key * NDOOR, pl = byPlatform(key), st = layout.stops[pl.stop];
    if (through[i] === 0) { // to his place beside the door, then in when it is his turn
      const dx = tx[i] - x[i], dz = tz[i] - z[i], d = hyp(dx, dz), u = dwellState[key];
      if (d > 0.15 && !(d < 0.7 && still[i] > 0.5)) {
        const v = Math.min(pref[i], 0.35 + d * 1.2), w = findWay(i, dx / d, dz / d, v, d, false); integrate(i, dt, w.x * w.v + w.sepX * 0.4, w.z * w.v + w.sepZ * 0.4, 4); stand(i, dt); pose[i] = POSE.walk;
        if (u > DOORS.close - 3 && d > 3) act[i] = ACT.board; // (too far: closeDoors() finds him another place)
        if (d > 1.3) return;
      } else { vx[i] = vz[i] = speed[i] = 0; turnTo(i, dt, tYaw[i]); pose[i] = POSE.stand; }
      const n = pl.access >= 0 ? alighting(pl.side, tripOf[key], pl.stop, k, busy) : 0;
      if (u < DOORS.open || u > DOORS.close - 2.2 || outs[c] < n || T - doorAt[c] < 1 || T < doorAt[c]) return;
      for (let j = 0; j < used; j++) { // the nearest to the door goes first, and nobody while one comes out
        if (j === i || !state[j] || act[j] !== ACT.board || doorOf[j] !== c) continue;
        if (through[j] < 0) return;
      }
      doorPoint(pl, k, CAR.edge + 0.15); if (playerNear(dp.x, dp.z, 0.95)) return; doorPoint(pl, k, INSIDE + 0.2); if (playerNear(dp.x, dp.z, 0.75)) return;
      through[i] = 1; doorAt[c] = T; still[i] = 0;
    }
    // through the door: first before it, then straight
    doorPoint(pl, k, 0); const u = (x[i] - dp.x) * dq.nx + (z[i] - dp.z) * dq.nz, along = (x[i] - dp.x) * lq.tx + (z[i] - dp.z) * lq.tz; // m from the track's middle, m beside the door's
    const fx0 = dq.nx, fz0 = dq.nz, ax = lq.tx, az = lq.tz, m = SECTIONS[k].width / 2 - 0.36; let gu, ga;
    if (through[i] > 0) { gu = Math.abs(along) > m && u > CAR.edge - 0.1 ? Math.max(u - 0.15, CAR.edge + 0.3) : INSIDE; ga = clamp(along, -m * 0.6, m * 0.6); } else { gu = (tx[i] - dp.x) * fx0 + (tz[i] - dp.z) * fz0; ga = u < CAR.edge + 0.2 ? along * 0.8 : (tx[i] - dp.x) * ax + (tz[i] - dp.z) * az; }
    const du = gu - u, da = ga - along, l = hyp(du, da), dirU = du / (l || 1), dirA = da / (l || 1); let v = Math.min(PACE, 0.4 + l * 2);
    const px = x[i] + (fx0 * dirU + ax * dirA) * 0.45, pz = z[i] + (fz0 * dirU + az * dirA) * 0.45; if (playerNear(px, pz, 0.62)) v = 0;
    for (let j = 0; j < used && v > 0; j++) if (j !== i && state[j] && hyp(x[j] - px, z[j] - pz) < 0.36 && (act[j] !== ACT.board || doorOf[j] !== c || through[j] === through[i])) v = still[i] > 1.5 ? 0.5 : 0; // (after a while he squeezes past)
    const kv = Math.min(1, dt * 6), wantX = (fx0 * dirU + ax * dirA) * v, wantZ = (fz0 * dirU + az * dirA) * v;
    vx[i] += (wantX - vx[i]) * kv; vz[i] += (wantZ - vz[i]) * kv; speed[i] = hyp(vx[i], vz[i]); x[i] += vx[i] * dt; z[i] += vz[i] * dt; still[i] = speed[i] < 0.08 ? still[i] + dt : 0;
    if (speed[i] > 0.15) { const d = wrap(Math.atan2(-vx[i], -vz[i]) - hd[i]), mx = 6 * dt; hd[i] = wrap(hd[i] + clamp(d, -mx, mx)); }
    pose[i] = speed[i] > 0.06 ? POSE.walk : POSE.stand;
    const g = u < CAR.edge - 0.02 ? carFloor() : layout.platformY(st, doorS(st, pl.side, k)); y[i] += (g - y[i]) * Math.min(1, dt * 9);
    if (through[i] > 0 && u < INSIDE + 0.12) { toTrain++; kill(i); } else if (through[i] < 0 && (u > gu - 0.25 || (u > CAR.edge + 0.45 && still[i] > 1))) out(i, key);
  }
  const inDoor = (i) => act[i] === ACT.board && through[i] !== 0;

  // ---- cyclists ----------------------------------------------------------------------------
  // Who has a motor (setElectric: 1 for each such slot) rides at the upper end of the speeds there are, never faster than others can be: 5.8 to 7 m/s
  let electric = null;
  const pace = (i, v) => (electric?.[i] ? 5.8 + (v - 4) * 0.4 : v);
  function setElectric(list) { for (let i = 0; i < usedB; i++) if (bAlive[i] && list?.[i] && !electric?.[i]) bPref[i] = 5.8 + (bPref[i] - 4) * 0.4; electric = list; }
  const bq = { x: 0, z: 0, heading: 0 };
  function spawnBike(warm) {
    let i = -1; for (let k = 0; k < NB; k++) if (!bAlive[k]) { i = k; break; }
    if (i < 0 || !nLocalB) return;
    for (let attempt = 0; attempt < 6; attempt++) {
      const b = localB[pickWeighted(localBW, nLocalB, wLocalB)];
      const bw0 = bikes[b];
      let s = rng() * bw0.length;
      if (!warm) {
        // appear where nobody sees it
        net.sampleLane(bw0, s, bq);
        if (isVisible(bq.x, bq.z) || hyp(bq.x - fx, bq.z - fz) < 60) continue;
      }
      // never on top of (or right beside) a vehicle sharing the lane
      net.sampleLane(bw0, s, bq);
      if (OB && nearVehicle(bq.x, bq.z, 2.5)) continue;
      if (nearRider(bq.x, bq.z, 4)) continue; // nor on another rider
      bAlive[i] = 1; bDown[i] = 0; bNose[i] = bBack[i] = 0; if (i >= usedB) usedB = i + 1;
      bw[i] = b; bl[i] = bNext[i] = -1; bFree[i] = 0; bs[i] = s; bPref[i] = pace(i, 4 + rng() * 3); bv[i] = bPref[i];
      bLat[i] = bw0.kind === 'lane' ? 0.25 : bw0.kind === 'path' ? 0.5 : 0;
      bObey[i] = rng() < 0.88 ? 1 : 0; bFresh[i] = 1; bLook[i] = (rng() * 65535) | 0;
      net.sampleLane(bw0, s, bq);
      bh[i] = bq.heading; bx[i] = bq.x; bz[i] = bq.z; by[i] = places.groundY(bq.x, bq.z);
      return;
    }
  }
  function countBikes() { let n = 0; for (let i = 0; i < usedB; i++) n += bAlive[i]; return n; }
  function nearRider(px, pz, r) { for (let j = 0; j < usedB; j++) if (bAlive[j] && hyp(bx[j] - px, bz[j] - pz) < r) return true; return false; }
  function nearVehicle(px, pz, pad) {
    for (let q = 0; q < nV; q++) { const k = vList[q]; if (OB.kind[k] >= K.car && insideBox(k, px, pz, pad)) return true; }
    return false;
  }
  /** Beside a bus or a train that stands? (Not any car that drives by.) */
  function atDoors(px, pz) {
    for (let q = 0; q < nV; q++) { const k = vList[q]; if (OB.kind[k] >= K.car && OB.hl[k] > 4 && hyp(OB.vx[k], OB.vz[k]) < 0.7 && insideBox(k, px, pz, 1.2)) return true; }
    return false;
  }
  const bikeInVehicle = (i) => nearVehicle(bx[i], bz[i], 0.3);
  /** Is (px, pz) inside a vehicle, or so close ahead of a moving one that it cannot stop? */
  function inVehiclePath(px, pz) {
    for (let q = 0; q < nV; q++) {
      const k = vList[q];
      if (OB.kind[k] < K.car || !OB.box[k]) continue;
      const dx = px - OB.x[k], dz = pz - OB.z[k], h = OB.heading[k], sn = Math.sin(h), cs = Math.cos(h);
      const f = -dx * sn - dz * cs, rt = dx * cs - dz * sn, v = hyp(OB.vx[k], OB.vz[k]);
      if (Math.abs(rt) < OB.hw[k] + 0.4 && f > -OB.hl[k] - 0.3 && f < OB.hl[k] + 0.3 + v * 0.3 + v * v / 8) return true;
    }
    return false;
  }
  const trackOf = (i) => (bl[i] >= 0 ? net.lanes[bl[i]] : bikes[bw[i]]);
  /** What the light at the end of its track shows rider i: '' (none, or the rider does not care), 'g', 'y' or 'r'; stopAt: metres along the track. */
  let stopAt = 0;
  function bikeLight(i) {
    if (!signals) return '';
    if (bl[i] >= 0) {
      const l = net.lanes[bl[i]], st = l.stop;
      if (!st || st.signal < 0 || (!bObey[i] && st.control !== 'rail')) return '';
      stopAt = st.s; return signals.laneAt(l.id, T) ?? '';
    }
    if (!bObey[i]) return '';
    const b = bikes[bw[i]];
    if (b.stop && b.stop.signal >= 0 && signals.bikeAt) { stopAt = b.stop.s - 0.8; return signals.bikeAt(b.id, T) ?? ''; }
    if (bStopLane[b.id] < 0) return '';
    stopAt = bStopS[b.id]; return signals.laneAt(bStopLane[b.id], T) ?? '';
  }
  // where a cyclist rides in a car lane, m right of its middle: at the side, but not with the pedal over the kerb
  const rightOf = new Float32Array(net.lanes.length).fill(NaN);
  const keepRight = (l) => {
    let o = rightOf[l.id]; if (o === o) return o;
    o = l.turn === 'l' ? 0.4 : Math.max(0.3, l.width / 2 - 0.65);
    for (let s = 0; s <= l.length && o > 0.1; s += 1.5) {
      net.sampleLane(l, s, bq); const c = Math.cos(bq.heading), n = Math.sin(bq.heading);
      while (o > 0.1 && l.layer === 0 && places.kerbClear(bq.x + c * o, bq.z - n * o) > -OFF_KERB_BIKE) o -= 0.15;
    }
    return (rightOf[l.id] = Math.max(0, o));
  };
  /** The car lane to go on in: straight on or to the right rather than left, and rather where a bikeway begins. */
  function pickLane(list, from, look = false) {
    let best = 1e9, id = -1, at = 0;
    for (let k = 0; k < list.length; k++) {
      const n = from ? list[k] : list[k].lane, l = net.lanes[n];
      if (!l.bikeOk || (bNext[i_] >= 0 && n !== bNext[i_])) continue;
      let c = rng() * 1.2 + (l.turn === 'l' ? 3 : l.turn === 'u' ? 9 : l.turn === 'r' ? 1 : 0);
      for (let q = 0; q < l.next.length; q++) if (joins.has(l.next[q])) { c -= 1.5; break; }
      if (c < best) { best = c; id = n; at = from ? 0 : list[k].s; }
    }
    if (id < 0) return false;
    if (look) { bNext[i_] = id; return true; }
    const l = net.lanes[id];
    bNext[i_] = -1; bl[i_] = id; bs[i_] = at + Math.max(0, bs[i_]); bFree[i_] = 1;
    bLat[i_] = bSide[i_] = keepRight(l);
    return true;
  }
  let i_ = 0;
  /** Rider i has come to the end of its track: on to the next. False: there is none. */
  function rideOn(i) {
    const cur = trackOf(i); i_ = i;
    bs[i] = Math.max(0, bs[i] - cur.length);
    if (bl[i] >= 0) return pickLane(cur.next, true);
    const next = after[bw[i]];
    if (!next.length) return pickLane(cur.exits, false);
    // the straightest, sometimes another
    let pick = next[0];
    if (next.length > 1) {
      if (rng() < 0.75) {
        let best = 9;
        for (const nb of next) { net.sampleLane(bikes[nb], 1, bq); const d = Math.abs(wrap(bq.heading - bh[i])); if (d < best) { best = d; pick = nb; } }
      } else pick = next[(rng() * next.length) | 0];
    }
    takeBikeway(i, pick);
    return true;
  }
  function takeBikeway(i, b) {
    const p = bikes[b];
    bw[i] = b; bl[i] = -1; bNext[i] = -1;
    bLat[i] = p.kind === 'lane' ? 0.25 : p.kind === 'path' ? 0.5 : bLat[i];
    if (hyp(p.pts[0] - bx[i], p.pts[1] - bz[i]) > 0.9) bFree[i] = 1; // it does not begin just here
  }
  /** In a car lane, from s0 to where rider i is now: does a bikeway begin? */
  function turnIn(i, s0) {
    const j = bl[i] >= 0 ? joins.get(bl[i]) : null;
    if (j) for (let q = 0; q < j.length; q += 2) if (j[q] >= s0 && j[q] <= bs[i]) { bs[i] -= j[q]; takeBikeway(i, j[q + 1]); bFree[i] = 1; return; }
  }
  /**
   * A rider who is not on its line steers for a point of it a few metres on (bs runs ahead of the rider), until it is there.
   * hold: do not look beyond the end of this track (a red light, or nothing after it).
   */
  const AHEAD = 3.6;
  function findLine(i, dt, hold) {
    let tx = 0, tz = 0;
    for (let k = 0; k < 24; k++) {
      const tr = trackOf(i); net.sampleLane(tr, Math.min(bs[i], tr.length), bq);
      const c = Math.cos(bq.heading), s = Math.sin(bq.heading);
      tx = bq.x + c * bLat[i]; tz = bq.z - s * bLat[i];
      if (hyp(tx - bx[i], tz - bz[i]) >= AHEAD) break;
      if (bs[i] + 0.4 > tr.length) { if (hold) { bs[i] = tr.length; break; } bs[i] += 0.4; if (!rideOn(i)) { bs[i] = tr.length; break; } } else { const s0 = bs[i]; bs[i] += 0.4; turnIn(i, s0); }
    }
    const mx = (1.2 + bv[i] * 0.4) * dt;
    if (hyp(tx - bx[i], tz - bz[i]) > 0.3) bh[i] = wrap(bh[i] + clamp(wrap(Math.atan2(bx[i] - tx, bz[i] - tz) - bh[i]), -mx, mx));
    bx[i] -= Math.sin(bh[i]) * bv[i] * dt; bz[i] -= Math.cos(bh[i]) * bv[i] * dt;
    // there? then it keeps to the line again
    const s = Math.sin(bq.heading), c = Math.cos(bq.heading), ex = bx[i] - tx, ez = bz[i] - tz, on = -ex * s - ez * c, side = ex * c - ez * s;
    if (Math.abs(side) < 0.25 && Math.abs(wrap(bq.heading - bh[i])) < 0.2 && bs[i] + on > 0) { bs[i] += on; bFree[i] = 0; }
  }
  /**
   * Rider i in a car lane with a standing car in front of it: where to ride past, in metres right of the lane's middle. On the
   * right, between the queue and the kerb, else on the left, else stay (what it has now).
   */
  function pastStanding(i, l) {
    const usual = keepRight(l);
    let k0 = -1, near = 16, mid = 0;
    for (let q = 0; q < nV; q++) {
      const k = vList[q];
      if (OB.kind[k] !== K.car && OB.kind[k] !== K.bus) continue;
      const dx = OB.x[k] - bx[i], dz = OB.z[k] - bz[i];
      if (dx * dx + dz * dz > 20 * 20 || hyp(OB.vx[k], OB.vz[k]) > 0.6 || Math.abs(wrap(OB.heading[k] - bh[i])) > 0.7) continue;
      const sn = Math.sin(OB.heading[k]), cs = Math.cos(OB.heading[k]), on = -dx * sn - dz * cs, side = dx * cs - dz * sn; // the car as it stands: metres ahead, and to the right
      if (on < -OB.hl[k] - 0.6 || on - OB.hl[k] > near || Math.abs(side + bLat[i] - usual) > OB.hw[k] + 0.45) continue; // (from the usual line)
      near = on - OB.hl[k]; k0 = k; mid = side + bLat[i];
    }
    if (k0 < 0) return usual;
    const right = mid + OB.hw[k0] + 0.45, left = mid - OB.hw[k0] - 0.6;
    if (right < l.width / 2 + 0.25 && gapAt(i, right - bLat[i], k0)) return right;
    if (left > -l.width / 2 - 0.35 && gapAt(i, left - bLat[i], k0)) return left;
    return bSide[i];
  }
  /** Does a rider stand (or creep) at the beginning of car lane l, where rider i would come out? */
  function full(i, l) {
    for (let j = 0; j < usedB; j++) if (j !== i && bAlive[j] && bv[j] < 0.8 && ((bl[j] === l.id && bs[j] < 6) || (bl[j] >= 0 && net.lanes[bl[j]].kind === 'connector' && net.lanes[bl[j]].next[0] === l.id))) return true;
    return false;
  }
  /** Is there room beside vehicle k0 for rider i, `side` metres to its right? */
  function gapAt(i, side, k0) {
    const sn = Math.sin(OB.heading[k0]), cs = Math.cos(OB.heading[k0]), px = bx[i] + cs * side, pz = bz[i] - sn * side;
    const on = -(OB.x[k0] - bx[i]) * sn - (OB.z[k0] - bz[i]) * cs, a1 = on + OB.hl[k0] + 1;
    for (let a = Math.max(0, on - OB.hl[k0] - 1); a <= a1; a += 1.2) for (let q = 0; q < nV; q++) if (OB.kind[vList[q]] >= K.car && insideBox(vList[q], px - sn * a, pz - cs * a, 0.3)) return false;
    return true;
  }
  function offCrossings() {
    for (let i = 0; i < used; i++) {
      if (!state[i]) continue;
      const L = leader[i] >= 0 ? leader[i] : i;
      if ((onEdgeCrossing[i] !== -1 || onEdgeCrossing[L] !== -1) && inVehiclePath(x[i], z[i])) kill(i);
    }
  }
  /** Is rider i in or right at a vehicle (or so close ahead of one that it cannot slow down behind it), or in a rider before it? */
  function badlySet(i) {
    for (let q = 0; q < nV; q++) {
      const k = vList[q]; if (OB.kind[k] < K.car || Math.abs(OB.y[k] - by[i]) > 2.5) continue;
      const dx = bx[i] - OB.x[k], dz = bz[i] - OB.z[k]; if (dx * dx + dz * dz > (OB.r[k] + 14) ** 2) continue;
      const h = OB.heading[k], sn = Math.sin(h), cs = Math.cos(h), c = Math.abs(Math.cos(bh[i] - h)), s = Math.abs(Math.sin(bh[i] - h)), f = -dx * sn - dz * cs;
      const faster = Math.max(0, -OB.vx[k] * sn - OB.vz[k] * cs - bv[i] * Math.cos(bh[i] - h));
      if (Math.abs(dx * cs - dz * sn) < OB.hw[k] + 0.32 * c + 0.9 * s + 0.1 && Math.abs(f) < OB.hl[k] + 0.9 * c + 0.32 * s + 1.5 + (f > 0 ? faster * faster / 8 : 0)) return true;
    }
    for (let j = 0; j < i; j++) {
      if (!bAlive[j]) continue;
      const dx = bx[j] - bx[i], dz = bz[j] - bz[i], sn = Math.sin(bh[i]), cs = Math.cos(bh[i]);
      if (Math.abs(dx * sn + dz * cs) < 2.4 && Math.abs(dx * cs - dz * sn) < 0.7) return true;
    }
    return false;
  }
  const KEEPS = 14; // s
  /** Nobody right behind bike i, which looks along (fx, fz). */
  function roomBehind(i, fx, fz) {
    const near = (px, pz, r) => { const dx = px - bx[i], dz = pz - bz[i], back = -dx * fx - dz * fz; return back > 0 && back < r && Math.abs(dx * fz - dz * fx) < 0.7; };
    for (let j = 0; j < usedB; j++) if (j !== i && bAlive[j] && near(bx[j], bz[j], 2.4)) return false;
    for (let j = 0; j < used; j++) if (state[j] && near(x[j], z[j], 1.5)) return false;
    if (OB) for (let q = 0; q < nV; q++) if (insideBox(vList[q], bx[i] - fx * 1.4, bz[i] - fz * 1.4, 0.3)) return false;
    return !(player >= 0 && OB && near(OB.x[player], OB.z[player], 1.6));
  }
  function stepBikes(dt) {
    for (let i = 0; i < usedB; i++) {
      if (!bAlive[i]) continue;
      if (bDown[i]) { bDown[i] = Math.max(0, bDown[i] - dt); bv[i] = bvx[i] = bvz[i] = 0; continue; }
      const b = trackOf(i);
      let vT = bPref[i];
      // the warm start placed this rider inside a vehicle (the two warm starts are independent):
      // gone within the first second, before anyone has looked
      if (frame - resetFrame < 60 && OB && bikeInVehicle(i)) { bAlive[i] = 0; continue; }
      const fwdX = -Math.sin(bh[i]), fwdZ = -Math.cos(bh[i]);
      // red at the junction ahead: the cyclist signal where the bikeway has one (with its head
      // start), else the signal of the car lane beside it
      const light = bikeLight(i);
      let hold = false;
      if (light === 'r' || light === 'y') {
        let gap = stopAt - bs[i];
        if (bFree[i]) { net.sampleLane(b, Math.min(bs[i], b.length), bq); gap += hyp(bq.x - bx[i], bq.z - bz[i]); }
        if (gap > -0.5 && gap < 30 && (light === 'r' || gap > bv[i] * 1.2)) { vT = Math.min(vT, Math.sqrt(Math.max(0, gap) * 2 * 2.2)); hold = true; }
      }
      if (bl[i] >= 0 && b.stop && b.stop.signal < 0 && b.stop.s - bs[i] < 12 && b.stop.s > bs[i]) vT = Math.min(vT, 2.6); // a stop sign, a side street: slowly
      // on to the road over a junction: not before there is room behind it
      if (b.kind !== 'connector' && b.length - bs[i] < 14 && (bl[i] >= 0 || !after[bw[i]].length)) {
        i_ = i;
        if (bNext[i] < 0) { if (bl[i] >= 0) pickLane(b.next, true, true); else pickLane(b.exits, false, true); }
        const c = bNext[i] >= 0 ? net.lanes[bNext[i]] : null;
        if (c && c.kind === 'connector' && c.next.length && full(i, net.lanes[c.next[0]])) {
          const gap = (b.stop && b.stop.s > 0 ? b.stop.s : b.length) - 0.6 - bs[i];
          if (gap > -1) { vT = Math.min(vT, Math.sqrt(Math.max(0, gap) * 2 * 2.2)); hold = true; }
        }
      }
      // nothing leads on: to a halt there (and gone as soon as nobody looks)
      if (!b.isSink && !b.next.length && (bl[i] >= 0 || !b.exits.length)) vT = Math.min(vT, Math.sqrt(Math.max(0, b.length - 0.3 - bs[i]) * 2 * 1.6));
      // people ahead (on or crossing the track)
      const lx = bx[i] + fwdX * 3, lz = bz[i] + fwdZ * 3;
      const cx = Math.floor((lx - gx0) / CELL), cz = Math.floor((lz - gz0) / CELL);
      for (let gzI = cz - 2; gzI <= cz + 2; gzI++) for (let gxI = cx - 2; gxI <= cx + 2; gxI++) {
        if (gzI < 0 || gxI < 0 || gzI >= GH || gxI >= GH) continue;
        for (let j = gHead[gzI * GH + gxI]; j >= 0; j = gNext[j]) {
          const dx = x[j] - bx[i], dz = z[j] - bz[i];
          const ahead = dx * fwdX + dz * fwdZ, side = Math.abs(-dx * fwdZ + dz * fwdX);
          if (ahead > 0.3 && ahead < 7 && side < 1.1) {
            const stands = vx[j] * vx[j] + vz[j] * vz[j] < 0.02 && side > (state[j] === ST.waitX ? 0.45 : 0.62); // beside the way, not on it: past, slowly
            vT = Math.min(vT, stands ? Math.max(1.6, (ahead - 1.6) * 0.9) : Math.max(0, ahead - 1.6) * 0.9);
          }
        }
      }
      // the player, as anybody else; he may ride along before this one
      if (player >= 0 && OB && driven < 0) {
        const dx = OB.x[player] - bx[i], dz = OB.z[player] - bz[i], ahead = dx * fwdX + dz * fwdZ, side = Math.abs(-dx * fwdZ + dz * fwdX);
        if (ahead > 0.3 && ahead < 9 && side < 1.1 && Math.abs(OB.y[player] - by[i]) < 2.5) {
          const along = Math.max(0, OB.vx[player] * fwdX + OB.vz[player] * fwdZ), stands = side > 0.8 && hyp(OB.vx[player], OB.vz[player]) < 0.15;
          vT = Math.min(vT, stands ? Math.max(1.6, (ahead - 1.6) * 0.9) : along + Math.max(0, ahead - 1.8) * 0.9);
        }
      }
      // vehicles and other bikes ahead
      let nose = false;
      if (OB) {
        for (let q = 0; q < nV; q++) {
          const k = vList[q];
          const ddx = OB.x[k] - bx[i], ddz = OB.z[k] - bz[i];
          if (ddx * ddx + ddz * ddz > (OB.r[k] + 9) ** 2) continue;
          if (OB.kind[k] === K.bike) continue; // bikes: below, from this frame
          for (let a = 1.2; a <= 6; a += 1.6) {
            if (insideBox(k, bx[i] + fwdX * a, bz[i] + fwdZ * a, bl[i] >= 0 ? 0.25 : 0.35)) { vT = Math.min(vT, Math.max(0, a - 1.4) * 0.8); if (a < 1.4 && Math.abs(OB.vx[k]) + Math.abs(OB.vz[k]) < 0.1) nose = true; break; }
          }
          // a vehicle about to cross the path ahead (across a junction): where will it be when we
          // get there? Give way if that is about where we will be.
          const cvx = OB.vx[k], cvz = OB.vz[k];
          if (cvx * fwdX + cvz * fwdZ > 0.94 * hyp(cvx, cvz)) continue; // it goes the same way: beside, ahead or behind
          // a moving vehicle sweeping across right in front: hold until it has gone by
          if (cvx * cvx + cvz * cvz > 1 && (insideBox(k, bx[i] + fwdX * 0.8, bz[i] + fwdZ * 0.8, 0.9) || insideBox(k, bx[i] + fwdX * 2, bz[i] + fwdZ * 2, 0.6))) vT = 0;
          if (cvx * cvx + cvz * cvz > 1) {
            // (wide margin: a car yielding to the rider can still stop with its nose in the lane)
            for (let a = 1.5; a <= 9; a += 1.5) {
              const tb = a / Math.max(bv[i], 1.5);
              const px = bx[i] + fwdX * a, pz = bz[i] + fwdZ * a;
              const qx = OB.x[k] + cvx * tb, qz = OB.z[k] + cvz * tb;
              if (hyp(px - qx, pz - qz) < OB.hl[k] + 1.8) { vT = Math.min(vT, Math.max(0, a - 2.5) * 0.7); break; }
            }
          }
        }
      }
      for (let j = 0; j < usedB; j++) {
        if (j === i || !bAlive[j]) continue;
        const dx = bx[j] - bx[i], dz = bz[j] - bz[i];
        const ahead = dx * fwdX + dz * fwdZ, side = Math.abs(-dx * fwdZ + dz * fwdX);
        if (ahead <= 0 || ahead > 13 || side > 0.8) continue;
        const along = bv[j] * Math.cos(bh[j] - bh[i]); if (ahead > 6 && along < 0.7 * bv[j]) continue; // (far off, and it crosses)
        vT = Math.min(vT, ahead > 2.2 ? Math.sqrt(Math.max(0, along) ** 2 + 2 * 2 * (ahead - 2.2)) : Math.max(0, along - 0.6)); // it can stop a wheel's breadth behind that one
      }
      // a car on its way across stands with its nose in his line: it waits for him, he for it. He rolls back half a step or two, and lets it by
      if (bBack[i] > 0) { bBack[i] -= dt; vT = 0; if (bBack[i] > KEEPS - 4 && bv[i] < 0.05 && bs[i] > 0.5 && roomBehind(i, fwdX, fwdZ)) bs[i] -= 0.5 * dt; }
      else if ((bNose[i] = nose && bv[i] < 0.05 && bl[i] < 0 && !bFree[i] ? bNose[i] + dt : 0) > 5) { bNose[i] = 0; bBack[i] = KEEPS; }
      vT = Math.max(0, vT);
      // a hard stop when something is right in the way (a car nosing out of a side street)
      const acc = vT > bv[i] ? 1.4 : vT < bv[i] * 0.4 ? 7 : 3.5;
      bv[i] += clamp(vT - bv[i], -acc * dt, acc * dt);
      if (bl[i] >= 0 && OB) {
        bSide[i] = pastStanding(i, b);
        const most = Math.max(0.4, bv[i] * 0.35) * dt, d = clamp(bSide[i] - bLat[i], -most, most), sx = Math.cos(bh[i]) * d, sz = -Math.sin(bh[i]) * d;
        if (bFree[i] ? bv[i] < 1 && Math.abs(bSide[i] - keepRight(b)) > 0.05 && !nearVehicle(bx[i] + sx * 4, bz[i] + sz * 4, 0.25) : bv[i] > 1 || !nearVehicle(bx[i] + sx * 4, bz[i] + sz * 4, 0.25)) {
          bLat[i] += d;
          if (bFree[i]) { bx[i] += sx; bz[i] += sz; } // on foot, round the car it stands behind
        } else if (bFree[i]) bLat[i] = bSide[i];
      }
      const ox = bx[i], oz = bz[i];
      if (!bFree[i] || bFresh[i]) {
        const s0 = bs[i]; bs[i] += bv[i] * dt; turnIn(i, s0);
        for (let k = 0; k < 4 && bs[i] > trackOf(i).length; k++) {
          const end = trackOf(i).length;
          if (rideOn(i)) continue;
          const out = trackOf(i).isSink; // the edge of the map
          bs[i] = end; if (!out) bv[i] = 0;
          if (out || !isVisible(bx[i], bz[i])) bAlive[i] = 0;
          break;
        }
        if (!bAlive[i]) continue;
      }
      if (bFree[i] && !bFresh[i]) findLine(i, dt, hold);
      else {
        net.sampleLane(trackOf(i), bs[i], bq);
        const c = Math.cos(bq.heading), s = Math.sin(bq.heading);
        const nxp = bq.x + c * bLat[i], nzp = bq.z - s * bLat[i];
        if (bFresh[i]) { bh[i] = bq.heading; bFresh[i] = 0; bx[i] = nxp; bz[i] = nzp; }
        else {
          // smooth the polyline corners
          const k = Math.min(1, dt * 8);
          bx[i] += (nxp - bx[i]) * k; bz[i] += (nzp - bz[i]) * k;
          const d = wrap(bq.heading - bh[i]), mx = (1.2 + bv[i] * 0.4) * dt;
          bh[i] = wrap(bh[i] + clamp(d, -mx, mx));
        }
      }
      by[i] = places.groundY(bx[i], bz[i], by[i]);
      bvx[i] = dt > 0 ? (bx[i] - ox) / dt : 0; bvz[i] = dt > 0 ? (bz[i] - oz) / dt : 0;
      if (hyp(bx[i] - fx, bz[i] - fz) > RB + 10) bAlive[i] = 0;
    }
    let n = countBikes();
    if (n < bikeTarget() && !warming) spawnBike(false);
    return n;
  }

  // ---- what is shown ---------------------------------------------------------------------------------
  // The positions above are where the walkers have to be: put back out of walls, off kerbs and apart from each other, a little
  // here and there every step. Nobody moves like that. So everybody has a body that goes after that place the way people do: it
  // gathers speed and slows down, turns before it walks, puts its feet where it is going, does not stir for a hand's breadth,
  // and sits down and gets up without its feet slipping. This one is drawn (life-core.js sends it to the main thread).
  const FRESH = 0, UP = 1, DOWN = 2, SITS = 3, RISES = 4; // mode
  const mode = new Uint8Array(N), sx = new Float32Array(N), sy = new Float32Array(N), sz = new Float32Array(N), sh = new Float32Array(N), sv = new Float32Array(N), sPose = new Uint8Array(N);
  const swx = new Float32Array(N), swz = new Float32Array(N), swh = new Float32Array(N), sT = new Float32Array(N), stay = new Uint8Array(N), seat = new Uint8Array(N), rested = new Float32Array(N);
  const shown = { x: sx, y: sy, z: sz, hd: sh, speed: sv, pose: sPose, mode }; // mode: SITS and above, or on the way down or up (the feet are planted then, the origin moves)
  const SPEED_UP = 3.2, TURN = 3.4, TURN_UP = 16, NEAR_ENOUGH = 0.2; // m/s2; rad/s; rad/s2; m
  const push = { x: 0, z: 0 };
  /** Whoever catches up is drawn off its place, and so might be drawn in somebody: how deep (m), and in `push` the way out (m/s). */
  function crowded(i) {
    let most = push.x = push.z = 0;
    const cx = Math.floor((x[i] - gx0) / CELL), cz = Math.floor((z[i] - gz0) / CELL);
    for (let b = Math.max(0, cz - 1); b <= Math.min(GH - 1, cz + 1); b++) for (let a = Math.max(0, cx - 1); a <= Math.min(GH - 1, cx + 1); a++) for (let j = gHead[b * GH + a]; j >= 0; j = gNext[j]) {
      if (j === i || !state[j] || mode[j] === FRESH) continue;
      const dx = sx[i] - sx[j], dz = sz[i] - sz[j], d = hyp(dx, dz), deep = MIN_GAP - 0.02 - d;
      if (deep <= 0 || Math.abs(sy[i] - sy[j]) > 1) continue;
      most = Math.max(most, deep); const k = 3 * deep / Math.max(d, 0.05); push.x += dx * k; push.z += dz * k;
    }
    return most;
  }
  function show(dt) {
    for (let i = 0; i < used; i++) {
      if (!state[i]) { mode[i] = FRESH; continue; }
      if (downT[i]) { sx[i] = x[i]; sy[i] = y[i]; sz[i] = z[i]; sh[i] = hd[i]; sv[i] = swx[i] = swz[i] = swh[i] = 0; sPose[i] = POSE.stand; mode[i] = UP; stay[i] = 1; rested[i] = 9; continue; }
      const sits = state[i] === ST.idle && seated(idlePose[i]);
      if (mode[i] === FRESH || warming || !(dt > 0)) {
        if (mode[i] !== FRESH && !warming) continue;
        sx[i] = x[i]; sy[i] = y[i]; sz[i] = z[i]; sh[i] = hd[i]; sv[i] = speed[i]; sPose[i] = pose[i]; swx[i] = vx[i]; swz[i] = vz[i]; swh[i] = 0; stay[i] = 0; rested[i] = 9; seat[i] = pose[i];
        mode[i] = sits ? SITS : UP;
        continue;
      }
      const m = mode[i];
      if (m === DOWN || m === RISES) {
        sT[i] = Math.min(1, sT[i] + dt / SIT_TIME);
        const e = ease(m === DOWN ? sT[i] : 1 - sT[i]), f = FEET[seat[i]] * (1 - e), s = Math.sin(sh[i]), c = Math.cos(sh[i]);
        // (swx, swz: the seat)
        sx[i] = swx[i] - s * f; sz[i] = swz[i] - c * f; sy[i] += (ty[i] - sy[i]) * Math.min(1, dt * 5);
        if (sT[i] >= 1) { if (m === DOWN) mode[i] = SITS; else { mode[i] = UP; swx[i] = swz[i] = swh[i] = 0; rested[i] = 9; stay[i] = 1; } }
        sv[i] = 0; sPose[i] = m === DOWN ? seat[i] : POSE.stand;
        continue;
      }
      if (m === SITS) {
        if (sits) { sx[i] = x[i]; sz[i] = z[i]; sy[i] = y[i]; sh[i] = tYaw[i]; sv[i] = 0; sPose[i] = seat[i] = idlePose[i]; continue; }
        mode[i] = RISES; sT[i] = 0; swx[i] = sx[i]; swz[i] = sz[i]; sPose[i] = POSE.stand; continue;
      }
      // on his feet: after the walker, or to where he stands before he sits down
      let gx = x[i], gz = z[i];
      if (sits) { gx -= Math.sin(tYaw[i]) * FEET[idlePose[i]]; gz -= Math.cos(tYaw[i]) * FEET[idlePose[i]]; }
      const ex = gx - sx[i], ez = gz - sz[i], err = hyp(ex, ez), stands = pose[i] !== POSE.walk || speed[i] < 0.08;
      const near = crowded(i);
      if (stay[i]) { if (err > NEAR_ENOUGH || (near > 0.1 && err > 0.05) || (sits && err > 0.05) || (!stands && err > 0.06)) stay[i] = 0; } else if (stands && err < 0.04 && hyp(swx[i], swz[i]) < 0.12) stay[i] = 1;
      let wx_ = 0, wz_ = 0;
      if (!stay[i]) {
        const k = stands ? 2.2 : 2.6; wx_ = (stands ? 0 : vx[i]) + ex * k; wz_ = (stands ? 0 : vz[i]) + ez * k;
        const w = hyp(wx_, wz_), most = Math.max(speed[i] * 1.3, pref[i]) + 0.2 + Math.max(0, err - 0.8); if (w > most) { wx_ *= most / w; wz_ *= most / w; }
      }
      if (near > 0 && !stay[i]) { wx_ += push.x; wz_ += push.z; }
      let want = hyp(wx_, wz_);
      // first round, then off: nobody sets out sideways
      const goes = want > 0.12, to = goes ? Math.atan2(-wx_, -wz_) : sits ? tYaw[i] : stands ? (state[i] === ST.idle ? tYaw[i] : hd[i]) : sh[i], off = wrap(to - sh[i]);
      if (goes) { const c = Math.cos(off), k = err > 1.2 ? 1 : clamp(c, hyp(swx[i], swz[i]) > 0.7 ? 0.45 : 0.08, 1); wx_ *= k; wz_ *= k; want *= k; }
      const ax = wx_ - swx[i], az = wz_ - swz[i], a = hyp(ax, az), up = (SPEED_UP + 6 * Math.max(0, err - 0.35)) * dt, k = a > up ? up / a : 1;
      swx[i] += ax * k * Math.min(1, dt * 60); swz[i] += az * k * Math.min(1, dt * 60);
      sx[i] += swx[i] * dt; sz[i] += swz[i] * dt;
      sy[i] += (y[i] - sy[i]) * Math.min(1, dt * 12);
      const now = hyp(swx[i], swz[i]), face = now > 0.3 ? wrap(Math.atan2(-swx[i], -swz[i]) - sh[i]) : off;
      const rate = Math.abs(face) < 0.02 && !goes ? 0 : clamp(face * 5, -TURN, TURN), ups = TURN_UP * dt;
      swh[i] += clamp(rate - swh[i], -ups, ups); sh[i] = wrap(sh[i] + swh[i] * dt);
      // the legs: as fast as the ground goes by; a step or two for turning on the spot
      const turns = Math.abs(swh[i]) > 0.7 && now < 0.2, moves = now > (sPose[i] === POSE.walk ? 0.08 : 0.16) || turns; // (from rest it takes a real step: no fidgeting)
      rested[i] = moves ? 0 : rested[i] + dt;
      sv[i] = turns ? Math.max(now, 0.22) : now;
      sPose[i] = moves || rested[i] < 0.25 ? POSE.walk : stands ? (sits ? POSE.stand : pose[i] === POSE.walk ? POSE.stand : pose[i]) : POSE.walk;
      if (sits && stay[i] && Math.abs(wrap(tYaw[i] - sh[i])) < 0.06 && Math.abs(swh[i]) < 0.3) { mode[i] = DOWN; sT[i] = 0; seat[i] = idlePose[i]; swx[i] = x[i]; swz[i] = z[i]; sh[i] = tYaw[i]; }
    }
  }

  // ---- the step ------------------------------------------------------------------------------
  let lastMs = 0, nWaiting = 0, nBikes = 0, resetFrame = 0;
  function step(dt, tNow, h, focusX, focusZ, ob = null) {
    const t0 = performance.now();
    T = tNow; hours = h; frame++; planCalls = 0; planIters = 0;
    fx = focusX; fz = focusZ;
    night = nightness(h); busy = busyness(h); usual = classes ? allDay(h) : busy;
    if (classes) { const was = letting; letting = letOut(h); const before = lull(h) > 0; if (before && !lulled && !warming) calm = clamp(countWalking() / Math.max(0.05, share), 1, 1.25 * wish() + 1); lulled = before; if (letting && !was && !warming) getUp(); }
    { const moved = hyp(fx - lfx, fz - lfz) > 15, was = areaFactor; if (moved || Math.abs(h - lastListH) > 0.25) refreshLists(); if (moved && calm) calm *= areaFactor / was; }
    gatherVehicles(ob);
    while (used > 0 && !state[used - 1]) used--;
    while (usedB > 0 && !bAlive[usedB - 1]) usedB--;
    // The warm start put this walker on a crossing where a vehicle is, or right in front of one
    // that cannot stop any more (the two warm starts are independent; the first frames showed a
    // car driving through someone on a crosswalk). Gone in the first frames, before anyone has
    // looked: the same as the cyclists in stepBikes.
    if (OB && nV && !warming && frame - resetFrame <= 6) {
      offCrossings();
    }
    buildGrid();
    stepTransit(dt);
    nWaiting = 0;
    for (let i = 0; i < used; i++) {
      if (downT[i]) { if (state[i]) lies(i, dt); continue; }
      switch (state[i]) {
        case ST.walk: stepRoute(i, dt); break;
        case ST.waitX: stepWaitX(i, dt); nWaiting++; break;
        case ST.goto: if (act[i] === ACT.board) stepBoard(i, dt); else stepGoto(i, dt); break;
        case ST.idle: stepIdle(i, dt); if (act[i] === ACT.spot && spotOf[i] >= 0 && (spots.kind[spotOf[i]] === SPOT.platform || spots.kind[spotOf[i]] === SPOT.bus)) nWaiting++; break;
        case ST.follow: stepFollow(i, dt); break;
        default: continue;
      }
      if (!state[i]) continue;
      if (state[i] === ST.walk || state[i] === ST.waitX) stand(i, dt);
      // out of the area: gone
      const dx = x[i] - fx, dz = z[i] - fz;
      if (dx * dx + dz * dz > (R + 8) ** 2 && leader[i] < 0) kill(i);
    }
    relaxOverlaps(dt);
    offTracks(dt);
    for (let i = 0; i < used; i++) if (state[i] && !inDoor(i) && !downT[i]) keepOnPlatform(i);
    if (frame % 240 === 0) refillPlatforms();
    if (classes ? frame % 12 === 5 && letting < 0.3 && !lull(h) : frame % 50 === 25) refillSeats(); // (the seats the last class has left)
    // keep the streets populated: new walkers where nobody can see them appear
    const want = targets();
    let walking = countWalking();
    for (let tries = 0; walking < want && tries < (warming ? 6 : letting ? 4 : 2); tries++) {
      const wave = letting > 0.15 && nDoor && rng() < 0.97, useEdge = wave || rng() < 0.6 || !nFront;
      const from = wave ? wayOut() : useEdge ? (nEdge ? edgeN[(rng() * nEdge) | 0] : -1) : frontN[(rng() * nFront) | 0];
      if (wave && from < 0) continue;
      if (from < 0) break;
      if (!warming && isVisible(nX[from], nZ[from], 5)) continue; // (nor in a moment, when the camera turns)
      const i = spawnWalking(from, 0, true);
      if (i >= 0) walking += gsize[i];
    }
    nBikes = stepBikes(dt);
    if (share < 1) thinOut(walking);
    if (classes && frame % 6 === 0 && !warming) goIn(walking);
    show(dt); // last: whoever is new has a body from the start
    lastMs = performance.now() - t0;
  }

  /** Warm start: a settled street around (focusX, focusZ) at seconds T. */
  function reset(tNow, h, focusX, focusZ, s = seed, ob = null) {
    rng = mulberry((s * 2654435761) ^ Math.floor(tNow * 10) ^ (Math.round(focusX) * 73856093) ^ (Math.round(focusZ) * 19349663));
    state.fill(0); downT.fill(0); bDown.fill(0); alive = used = usedB = 0; spotOcc.fill(-1); busCool.fill(0); waitMask.fill(0); bAlive.fill(0); leader.fill(-1);
    fx = focusX; fz = focusZ; hours = h; T = tNow - P.WARM_SECONDS;
    night = nightness(h); busy = busyness(h); usual = classes ? allDay(h) : busy; if (classes) { letting = letOut(h); calm = letting ? 1 : 0; lulled = false; doorWays?.forEach((d) => { d.next = 0; }); }
    refreshLists();
    warming = true;
    // sitting, standing and waiting at their spots
    for (let s = 0; s < spots.n; s++) {
      if (hyp(spots.x[s] - fx, spots.z[s] - fz) > R - 5) continue;
      const k = spots.kind[s];
      const p = k === SPOT.platform ? (2 + 9 * busy * (1 - 0.6 * night)) / spotsPerHot[spots.hot[s]] : k === SPOT.bus ? 0.15 + 0.45 * busy
        : usualAt(s) * share;
      if (rng() < p && !his(s)) spawnAtSpot(s, SEAT_KIND(k) || k === SPOT.step || k === SPOT.stand ? 10 + rng() * 300 : k === SPOT.bus ? 30 + rng() * 300 : k === SPOT.grass ? 60 + rng() * 900 : 1e9);
    }
    // groups talking on the plazas
    for (let hi = 0; hi < hot.length; hi++) {
      if (hot[hi].kind !== 'plaza' || !hotW[hi]) continue;
      const all = usualGroups(), n = Math.max(Math.min(1, Math.round(all)), Math.round(all * share));
      for (let g = 0; g < n; g++) spawnStandingGroup(hi);
    }
    // walkers on their way, spread along their routes
    const want = targets();
    let walking = countWalking(), guard = 0;
    while (walking < want && guard++ < want * 3) {
      const from = localN[pickWeighted(localW, nLocal, wLocal)];
      const i = spawnWalking(from, rng(), true);
      if (i >= 0) walking += gsize[i];
    }
    // cyclists
    const bt = bikeTarget();
    for (let k = 0; k < bt; k++) spawnBike(true);
    // let it settle: queues at red lights form, groups line up
    for (let t = 0; t < P.WARM_SECONDS; t += P.WARM_DT) step(P.WARM_DT, tNow - P.WARM_SECONDS + t + P.WARM_DT, h, focusX, focusZ, null);
    // so far nobody has seen the vehicles, which are set down on their own: who came to be in one, or in another rider, goes
    if (ob) {
      gatherVehicles(ob); offCrossings();
      for (let round = 0; round < 4; round++) { // those who take their places are looked at in the same way
        for (let i = 0; i < usedB; i++) if (bAlive[i] && badlySet(i)) bAlive[i] = 0;
        if (round < 3) for (let k = countBikes(); k < bt; k++) spawnBike(true);
      }
      nBikes = countBikes(); gatherVehicles(null);
    }
    warming = false;
    T = tNow; resetFrame = frame;
  }

  function writeObstacles(ob, kindPerson = K.person, kindBike = K.bike) {
    for (let i = 0; i < used; i++) if (state[i]) ob.addCircle(x[i], z[i], downT[i] ? LYING : BODY, vx[i], vz[i], kindPerson, y[i]);
    for (let i = 0; i < usedB; i++) if (bAlive[i]) ob.addBox(bx[i], bz[i], bh[i], 0.9, bDown[i] ? 0.7 : 0.32, bvx[i], bvz[i], kindBike, by[i]);
  }

  return {
    N, NB, P,
    ACT, state, act, x, y, z, hd, speed, pose, look, leader, vx, vz, still, enteredX, enteredAt, enteredJay, onEdgeCrossing, rE, rN, rK, rLen, goal, tx, tz, tYaw, spotOf,
    bAlive, bx, by, bz, bh, bv, bLook, bw, bl,
    shown, step, reset, writeObstacles, fell, down: downT, downBikes: bDown, setPosts, setMovers, setKeep(list) { keep = list?.length ? list : null; }, setSpots, setElectric, setClasses, get spots() { return spots; }, setShare, get share() { return share; },
    /** Slots in use lie below these. */
    get used() { return used; }, get usedB() { return usedB; },
    set visible(fn) { viewFn = fn; },
    get alive() { return alive; },
    get waiting() { return nWaiting; },
    get cyclists() { return nBikes; },
    get ms() { return lastMs; },
    /** Route searches and their node expansions in the last step (for profiling). */
    get plans() { return planCalls; }, get planIters() { return planIters; },
    get busy() { return busy; },
    get areaFactor() { return areaFactor; },
    /** People who have walked to a train's or a bus's door since the start. */
    get boarded() { return toTrain + toBus; },
    get boardedBus() { return toBus; },
    get areaWeight() { return areaWeight; },
    get target() { return targets(); },
  };
}
