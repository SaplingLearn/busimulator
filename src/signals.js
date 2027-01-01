// Traffic signals, pedestrian signals and train holds. Every state is a PURE function of
// simulation seconds (ctx.clock.seconds), so every client and every screenshot agrees.
//
//   const signals = createSignals(ctx)        ctx.roadnet must be loaded (src/roadnet.js)
//   signals.update(seconds)                   once per frame (main.js does it); caches the state
//
// signals = {
//   update(seconds),
//   list: [ { id, x, z, intersection,          // first node of the group (intersection id)
//             intersections: [ids],            // a divided-road junction is ONE group of nodes
//             cycle, offset,                   // s; phase 0 starts at (t - offset) mod cycle = 0
//             phases: [ { green, yellow, allRed, start } ],
//             pedPhase,                        // index of the exclusive walk phase, or -1
//             main, busy } ],                  // on Comm Ave (green wave); the busiest crossing
//   lane(laneId)       -> 'g' | 'y' | 'r' | null   // null: no signal and no train hold at this
//                                                  //   lane's stop (look at lane.stop.control)
//   crossing(crossId)  -> 'walk' | 'flash' | 'stop' | null   // null: unsignalized (walkers
//                                                  //   look and cross; cars yield)
//   crossingLeft(crossId) -> whole seconds left of the flashing hand (the countdown), or -1
//   trainHold(crossId) -> bool                      // a train is on, or within LEAD s of, the
//                                                  //   rail crossing (or cleared < CLEAR s ago)
//   heads:    [ { signal, x, z, heading, lane, poleX, poleZ, flags, post } ]  // vehicle heads: one over each
//             // approach lane on the far side (all of an approach on one mast arm from the pole to
//             // x,z), or on a post at the kerb (post: x,z is the post); flags:
//             // HEAD_FLAGS of src/signal-shapes.js;
//             // heading faces the approaching traffic (yaw convention of src/roadnet.js)
//   pedHeads: [ { signal, x, z, heading, crossing } ]  // one at each end of a signalized
//             // crosswalk, facing the people waiting at the other end
//   bike(bikewayId)    -> 'g' | 'y' | 'r' | null       // bikeway.stop: the cyclist signal (the
//             // phase of the car lane beside it; where bikeway.stop.lead > 0 the riders get a head
//             // start: that car lane's stop.delay keeps it red the first `delay` s of its green)
//   bikeHeads: [ { signal, x, z, heading, bikeway } ]   // small cyclist heads at bike stop lines
//   phase(signalId) -> { index, part: 0 green | 1 yellow | 2 all red, t }   (cached, shared)
//   laneAt(laneId, t), crossingAt(crossId, t), holdAt(crossId, t)   // pure, for tests/tools
//   stats() -> one line
// }
//
// Rail crossings (crossing.rail): the hold comes from the B branch schedule (src/transit-
// schedule.js trainsAt, read once over one headway into a bitmap). Trains never wait: road and
// walk movements across the reservation are held from LEAD s before a train reaches the
// crossing until CLEAR s after it has left; vehicle lanes show yellow YELLOW_BEFORE s before
// the hold, walkers 'flash' FLASH_BEFORE s before.

import { trainsAt, B_BRANCH_LINE, SERVICE } from './transit-schedule.js';

export const RAIL = { LEAD: 10, CLEAR: 2, YELLOW_BEFORE: 4, FLASH_BEFORE: 8, TRAIN_HALF: 23.6, BIN: 0.25 };

const mod = (a, n) => ((a % n) + n) % n;

export function createSignals(ctx) {
  const net = ctx.roadnet;
  const list = (net?.signalData ?? []).map((s, id) => {
    let t = 0;
    const phases = s.p.map(([green, yellow, allRed]) => { const p = { green, yellow, allRed, start: t }; t += green + yellow + allRed; return p; });
    return { id, x: s.x, z: s.z, intersection: s.n[0] ?? -1, intersections: s.n, cycle: s.c, offset: s.o, phases, pedPhase: s.pp, main: !!s.m, busy: !!s.busy };
  });
  const lanes = net?.lanes ?? [], crossings = net?.crossings ?? [];

  // ---- train holds: one bitmap per rail crossing over one headway --------------------------------
  const H = SERVICE.headway, NB = Math.round(H / RAIL.BIN);
  const railIdx = new Int32Array(crossings.length).fill(-1);
  const rails = crossings.filter((c) => c.rail);
  rails.forEach((c, i) => { railIdx[c.id] = i; });
  const hold = rails.map(() => new Uint8Array(NB));
  if (rails.length) {
    const occ = rails.map(() => new Uint8Array(NB));
    for (let k = 0; k < NB; k++) {
      for (const tr of trainsAt(k * RAIL.BIN, B_BRANCH_LINE, SERVICE)) {
        rails.forEach((c, i) => { if (Math.abs(tr.s - c.railS) < RAIL.TRAIN_HALF + c.railHalf) occ[i][k] = 1; });
      }
    }
    const lead = Math.ceil(RAIL.LEAD / RAIL.BIN), clear = Math.ceil(RAIL.CLEAR / RAIL.BIN);
    rails.forEach((c, i) => {
      for (let k = 0; k < NB; k++) if (occ[i][k]) for (let d = -lead; d <= clear; d++) hold[i][mod(k + d, NB)] = 1;
    });
  }
  const holdAt = (crossId, t) => { const i = railIdx[crossId]; return i >= 0 && hold[i][Math.floor(mod(t, H) / RAIL.BIN) % NB] === 1; };

  // the rail crossing (if any) each lane's stop protects
  const laneRail = new Int32Array(lanes.length).fill(-1);
  for (const l of lanes) if (l.stop) for (const c of l.stop.crossings) if (crossings[c]?.rail && crossings[c].road) laneRail[l.id] = c;
  const crossRail = new Int32Array(crossings.length).fill(-1);
  for (const c of crossings) if (c.rail) crossRail[c.id] = c.id;

  // ---- a green that a train has eaten --------------------------------------------------------------
  // A hold lasts 28 s and the side streets have 11 to 20 s of green: now and then a train takes all of it, and the street stood red for
  // three minutes. So, as real lights do after a train: it gets its green when the train is through. Till then the main street, which
  // runs beside the tracks, keeps its own (and its walkers theirs), and gives the seconds back in the next turn; where the walkers have
  // a phase of their own, they have it first.
  // sig.late: by how many seconds turn (cycle) n is late, -1 not at all, over the n after which turns and trains repeat; sig.keep: where it waits.
  const LATE = { least: 8, main: 8 }; // s of green a side street must have left; s of green the main street keeps
  const atTracks = list.map(() => []); // per signal: [phase, rail crossing] of the lanes that cross
  for (const l of lanes) if (l.stop?.signal >= 0 && l.stop.phase > 0 && laneRail[l.id] >= 0 && !atTracks[l.stop.signal].some((q) => q[0] === l.stop.phase && q[1] === laneRail[l.id])) atTracks[l.stop.signal].push([l.stop.phase, laneRail[l.id]]);
  for (const sig of list) {
    const ways = atTracks[sig.id], P = sig.phases; if (!ways.length || sig.cycle % 1 || H % 1) continue;
    let a = H, b = sig.cycle; while (b) [a, b] = [b, a % b];
    const turns = H / a; sig.keep = P[0].green - 0.5; sig.first = P.length === 3 && sig.pedPhase === 2 ? sig.cycle - P[2].start : 0; // (the walkers' own phase before the street's: how long it is)
    for (const c of crossings) if (c.signal === sig.id && c.walkTimes) for (const w of c.walkTimes) if (w[0] < P[0].green) sig.keep = Math.min(sig.keep, w[1] - 0.5);
    /** s of green that phase p has in turn n when it comes d s late. */
    const green = (n, d, p, rc) => { let g = 0; for (let u = 0.25; u < p.green; u += 0.5) { const t = sig.offset + n * sig.cycle + p.start + d + u; if (!holdAt(rc, t) && !holdAt(rc, t + RAIL.YELLOW_BEFORE)) g += 0.5; } return g; };
    const enough = (n, d, least) => ways.every(([k, rc]) => green(n, d, P[k], rc) >= Math.min(P[k].green, least));
    sig.late = new Float32Array(turns).fill(-1);
    for (let n = 0; n < turns; n++) {
      if (!enough(n, 0, LATE.least)) for (let d = 0; d <= sig.keep - LATE.main; d += 0.5) if (enough(n, d + sig.first, 99)) { sig.late[n] = d; break; }
    }
  }
  /** s into the turn, as the phases count them. */
  function turnAt(sig, t) {
    const u = mod(t - sig.offset, sig.cycle); if (!sig.late) return u;
    const n = Math.round((t - sig.offset - u) / sig.cycle), K = sig.late.length, was = sig.late[mod(n - 1, K)], d = sig.late[mod(n, K)];
    if (was >= 0 && u < sig.keep) return u < was ? inLate(sig, u + sig.cycle, was) : u - was;
    return d >= 0 ? inLate(sig, u, d) : u;
  }
  function inLate(sig, u, d) { // d s late
    if (u >= sig.keep) u = Math.max(sig.keep, u - d); const s1 = sig.phases[1].start; if (!sig.first || u < s1) return u;
    return u < s1 + sig.first ? sig.cycle - sig.first + u - s1 : u - sig.first;
  }

  // ---- pure state functions ----------------------------------------------------------------------
  function phaseAt(sig, t, out) {
    const u = turnAt(sig, t);
    let i = sig.phases.length - 1;
    while (i > 0 && sig.phases[i].start > u) i--;
    const p = sig.phases[i], v = u - p.start;
    out.index = i; out.part = v < p.green ? 0 : v < p.green + p.yellow ? 1 : 2; out.t = u;
    return out;
  }
  const tmp = { index: 0, part: 0, t: 0 };
  function baseLane(l, ph) {
    if (ph.index !== l.stop.phase) return 'r';
    if (ph.part === 0 && l.stop.delay && ph.t - list[l.stop.signal].phases[ph.index].start < l.stop.delay) return 'r'; // bikes go first
    return ph.part === 0 ? 'g' : ph.part === 1 ? 'y' : 'r';
  }
  function bikeState(b, ph) {
    if (ph.index !== b.stop.phase) return 'r';
    return ph.part === 0 ? 'g' : ph.part === 1 ? 'y' : 'r';
  }
  function railLane(rc, base, t) {
    if (holdAt(rc, t)) return 'r';
    if (base === 'g' && holdAt(rc, t + RAIL.YELLOW_BEFORE)) return 'y';
    return base;
  }
  function laneAt(laneId, t) {
    const l = lanes[laneId];
    if (!l?.stop) return null;
    const rc = laneRail[laneId];
    if (l.stop.signal >= 0 && l.stop.phase >= 0) {
      const base = baseLane(l, phaseAt(list[l.stop.signal], t, tmp));
      return rc >= 0 ? railLane(rc, base, t) : base;
    }
    return rc >= 0 ? railLane(rc, 'g', t) : null;
  }
  function walkState(c, u) {
    for (let k = 0; k < c.walkTimes.length; k++) { const w = c.walkTimes[k]; if (u >= w[0] && u < w[1]) return 'walk'; if (u >= w[1] && u < w[2]) return 'flash'; }
    return 'stop';
  }
  function railWalk(c, base, t) {
    if (holdAt(c.id, t)) return 'stop';
    if (base === 'walk' && holdAt(c.id, t + RAIL.FLASH_BEFORE)) return 'flash';
    return base;
  }
  function crossingAt(crossId, t) {
    const c = crossings[crossId];
    if (!c) return null;
    let base = null;
    if (c.signal >= 0 && c.walkTimes) base = walkState(c, turnAt(list[c.signal], t));
    if (c.rail) return railWalk(c, base ?? 'walk', t);
    return base;
  }

  // ---- cached per frame -----------------------------------------------------------------------
  const cache = list.map(() => ({ index: 0, part: 0, t: 0 }));
  let T = 0;
  const holdNow = new Uint8Array(crossings.length), holdSoonCar = new Uint8Array(crossings.length), holdSoonWalk = new Uint8Array(crossings.length);
  let ms = 0;
  function update(seconds) {
    const t0 = performance.now();
    T = seconds;
    for (let i = 0; i < list.length; i++) phaseAt(list[i], seconds, cache[i]);
    for (const c of rails) { holdNow[c.id] = holdAt(c.id, seconds) ? 1 : 0; holdSoonCar[c.id] = holdAt(c.id, seconds + RAIL.YELLOW_BEFORE) ? 1 : 0; holdSoonWalk[c.id] = holdAt(c.id, seconds + RAIL.FLASH_BEFORE) ? 1 : 0; }
    debug?.update(api);
    ms = ms * 0.95 + (performance.now() - t0) * 0.05;
  }
  function lane(laneId) {
    const l = lanes[laneId];
    if (!l?.stop) return null;
    const rc = laneRail[laneId];
    let base = null;
    if (l.stop.signal >= 0 && l.stop.phase >= 0) base = baseLane(l, cache[l.stop.signal]);
    if (rc < 0) return base;
    if (holdNow[rc]) return 'r';
    base ??= 'g';
    return base === 'g' && holdSoonCar[rc] ? 'y' : base;
  }
  function crossing(crossId) {
    const c = crossings[crossId];
    if (!c) return null;
    let base = null;
    if (c.signal >= 0 && c.walkTimes) base = walkState(c, cache[c.signal].t);
    if (!c.rail) return base;
    if (holdNow[c.id]) return 'stop';
    base ??= 'walk';
    return base === 'walk' && holdSoonWalk[c.id] ? 'flash' : base;
  }
  /** whole seconds until a flashing hand turns solid; -1 when it does not flash (or a train cut it short) */
  function crossingLeft(crossId) {
    const c = crossings[crossId];
    if (!c || !c.walkTimes || c.signal < 0 || (c.rail && (holdNow[c.id] || holdSoonWalk[c.id]))) return -1;
    const u = cache[c.signal].t;
    for (const [, w1, f1] of c.walkTimes) if (u >= w1 && u < f1) return Math.ceil(f1 - u);
    return -1;
  }
  const trainHold = (crossId) => holdNow[crossId] === 1;
  const bikeways = net?.bikeways ?? [];
  function bike(bikewayId) {
    const b = bikeways[bikewayId];
    if (!b?.stop || b.stop.signal < 0) return null;
    return bikeState(b, cache[b.stop.signal]);
  }
  function bikeAt(bikewayId, t) {
    const b = bikeways[bikewayId];
    if (!b?.stop || b.stop.signal < 0) return null;
    return bikeState(b, phaseAt(list[b.stop.signal], t, tmp));
  }

  const heads = (net?.headData ?? []).map(([signal, x, z, heading, lane, poleX, poleZ, flags = 0]) => ({ signal, x, z, heading, lane, poleX, poleZ, flags, post: !!(flags & 1) }));
  const pedHeads = (net?.pedHeadData ?? []).map(([signal, x, z, heading, crossing]) => ({ signal, x, z, heading, crossing }));
  const bikeHeads = (net?.bikeHeadData ?? []).map(([signal, x, z, heading, bikeway]) => ({ signal, x, z, heading, bikeway }));

  let debug = null;
  const api = {
    update, list, lane, crossing, crossingLeft, bike, trainHold, heads, pedHeads, bikeHeads,
    phase: (id) => cache[id],
    laneAt, crossingAt, bikeAt, holdAt,
    get seconds() { return T; },
    stats: () => `signals ${list.length} groups, ${heads.length} heads, ${rails.length} rail crossings, ${ms.toFixed(3)} ms`,
  };
  if (ctx?.params?.get?.('debug') === 'roadnet' && ctx.THREE && ctx.scene) {
    import('./roadnet-debug.js').then(({ buildSignalDebug }) => { debug = buildSignalDebug(ctx.THREE, net, api); ctx.scene.add(debug.object); });
  }
  update(ctx?.clock?.seconds ?? 0);
  return api;
}
