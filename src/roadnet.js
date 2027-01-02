// The road, bike and walking network that traffic and people move on, unpacked from the bake
// (public/data/roadnet.json, written by tools/bake_roadnet.mjs; `npm run roadnet`).
//
//   const roadnet = await loadRoadnet(ctx)   browser: fetch + buildRoadnet + ?debug=roadnet overlay
//   const roadnet = buildRoadnet(rawJson)    pure, also runs under node (tests, tools)
//
// World frame (src/frame.js): metres, +x east, +y up, north is -z. Everything is on the ground
// plane; `layer` (OSM layer, bridges 1.., cuttings -1) is given where it is not 0. Traffic drives
// on the RIGHT. HEADING CONVENTION (same as src/collision.js / src/player.js yaw): a heading h is
// the Object3D.rotation.y that turns a model whose front is -z to face the direction of travel,
// i.e. direction = (-sin h, -cos h); heading of a direction (dx, dz) = atan2(-dx, -dz).
//
// ---- THE OBJECT --------------------------------------------------------------------------------
// roadnet = {
//   bounds: { minX, maxX, minZ, maxZ },
//   lanes: [ {                     // every directed lane AND every connector, id = index
//     id, kind: 'lane' | 'connector',   // 'lane' runs along a road; 'connector' crosses a node
//     cls,                         // OSM highway class of the road ('primary', 'service', ...)
//     width, speed,                // m, m/s (speed limit; connectors: a turning speed)
//     length, pts: Float32Array [x,z, x,z ...], cum: Float32Array (arc length at each point),
//     next: [laneId ...],          // where a vehicle may go at the end (empty only for sinks)
//     prev: [laneId ...],
//     from, to,                    // intersection ids (a connector: from === to, its node)
//     past,                       // m of it that lie outside the map (joinLanes, src/beyond-ways.js), 0 else
//     isSource, isSink,            // starts / ends at the map edge (or a tunnel portal):
//                                  //   spawn on sources, despawn at the end of sinks
//     layer, bus, bikeOk, main,    // main: part of Commonwealth Ave; layer -2: down in a cutting (src/streets/cutting.js)
//     closed,                      // no car fits through (tools/clear_lanes.mjs)
//     under: Float32Array | null,  // [s0, s1, ...] stretches under a bridge deck: the ground is
//                                  //   drawn flat, so vehicles there are left out of the picture
//     road, dir, index, offset,    // 'lane' only: road id (lanes of one road share it),
//                                  //   dir +1/-1 along that road, index 0 = rightmost lane,
//                                  //   offset metres right of the road centre line
//     turn: 's'|'l'|'r'|'u'|null,  // connector: the movement; from: `source` lane
//     source: laneId|-1,           // connector: the lane it leaves from
//     stop: null | {               // a lane arriving at a junction, a crosswalk or the rail:
//       s,                         //   where the front of a vehicle stops (m along this lane)
//       control: 'signal'|'stop'|'yield'|'priority'|'rail',
//                                  //   signal: obey signals.lane(id); stop: full stop then go
//                                  //   when clear; yield: slow, give way; priority: you have
//                                  //   right of way (still give way to people on crossings);
//                                  //   rail: obey signals.lane(id) (train hold)
//       signal: signalId|-1, phase,  //   the signal group and its phase index (-1: none)
//       crossings: [crossingId ...], //  crossings ahead (to the next stop line): every movement
//                                  //   crosses them; a crossing with road: true in this list is a
//                                  //   reservation crossing: this stop line holds for trains
//       yieldCrossings: [crossingId ...], // crossed only by some turns (yield to walkers)
//       delay,                     //   s at the start of each green this lane stays red (bikes go
//                                  //   first: cyclist head start), usually 0
//     } } ],
//   A lane with no stop that runs between two nodes of one signal group (the link across the
//   reservation, short links inside a big junction) is driven straight through: vehicles were let
//   in at the group's outer stop line. Vehicles never stop on the reservation.
//   Lefts and U-turns from Comm Ave across the reservation exist only where the survey reads one
//   (eastbound onto the BU Bridge).
//   intersections: [ { id, x, z,   // every network node
//       kind: 'junction' | 'joint' | 'end' | 'edge' | 'xing' | 'rail',
//            // junction: 3+ roads; joint: a road changes lanes/width; end: dead end (U-turn);
//            // edge: map edge or tunnel portal; xing: mid-block crosswalk; ('rail' is no longer
//            // baked: the reservation is crossed inside a signal group, see crossings)
//       signalized, signal: signalId|-1, approaches: [laneId ...] (lanes with a stop here) } ],
//   walk: {
//     nodes: [ { id, x, z, layer } ],
//     edges: [ { id, a, b, length, kind: 'sidewalk'|'path'|'crossing'|'plaza'|'steps',
//                crossing: crossingId|null } ],
//     adjStart: Int32Array(nodes+1), adjEdge: Int32Array   // edges of node i:
//                                  //   adjEdge[adjStart[i] .. adjStart[i+1]-1]
//   },
//   crossings: [ { id,             // where walkers cross a roadway or the rail reservation,
//       a: [x,z], b: [x,z], width, //   and (road: true) where vehicles cross the reservation.
//                                  //   a-b is the centre line; paint a band `width` wide.
//       walk: bool, road: bool,    // walk: a walk edge (walkA, walkB nodes); road: vehicles
//       walkA, walkB,              // walk node ids at the two kerbs (walk crossings)
//       signal: signalId|-1, lanes: [laneId ...] (lanes and connectors physically crossed),
//       intersections: [id ...],   // the node(s) whose stop lines protect it
//       rail: bool, railS, railHalf, // B branch chainage and half-span along the line
//                                  //   (road crossings are held at the stop lines of the lanes that
//                                  //   lead onto them; their `signal` is that group)
//       busy, minor } ],           // busy: the busiest crosswalks; minor: only service roads
//   bikeways: [ { id, kind: 'lane'|'track'|'path'|'connector',
//       // lane: painted, in the roadway; track: raised, outside the kerb (Comm Ave);
//       // path: mapped cycle path; connector: across a junction
//       // Comm Ave: by stretch and side per the survey (tools/bake_roadnet.mjs BIKE_PLAN); the
//       // painted lane lies between the parked cars and the travel lanes
//       surface: null | 'brick',   // the raised red brick track at the student union block
//       stop: null | { s, signal, phase, lead },  // cyclist signal (signals.bike(id)); lead: s
//                                  //   head start given to riders over the car lane beside them
//       pts, cum, length, next: [bikewayId ...],
//       exits: [ { lane, s } ],    // or join this car lane / connector at s (cyclists may ride
//                                  //   any lane with bikeOk)
//       enter: [ { lane, s } ],    // riders in this car lane can turn into the bikeway's start at s
//       isSource, isSink } ],
//   busRoutes: [ { id, dir: 'east'|'west', line: 'main'|'shuttle', lanes: [laneId ...] (in order,
//       incl. connectors), stops: [ { lane, s } ] } ],  // main = route 57: 8 stops westbound, 7
//       // eastbound, offset per side; shuttle = the university shuttle on the same lanes (6 / 1)
//   places: [ { kind: 'plaza'|'lawn'|'platform'|'busy-crossing'|'bus-stop', x, z, r,
//       heading?, length?, far?, line? } ],  // bus-stop line: 'main' | 'shuttle' | 'crosstown'   // lawn: a long hotspot, `length` m along `heading`, r is
//                                  //   half its depth; bus-stop far: a far-side stop (island)
//   signalData: [...], headData: [...], pedHeadData: [...], bikeHeadData: [...] // for signals.js
//
//   sampleLane(laneOrBikeway, s, out) -> out { x, z, heading }   (lane id, lane or bikeway
//                                  //   object; s clamped to [0, length]; no allocation)
//   nearestLane(x, z, out?, filter?) -> out { lane, s, dist } | null   (within 60 m;
//                                  //   filter(lane) -> bool)
//   nearestWalkNode(x, z, maxDist = 60) -> node id | -1
//   nearestBikeway(x, z, out?) -> out { bikeway, s, dist } | null
//   walkPath(fromNode, toNode) -> [node ids] | null      (A*, allocates: for planning)
//   lanePath(fromLane, toLane) -> [lane ids] | null      (Dijkstra by length, allocates)
// }
//
// ---- RAW FORMAT (public/data/roadnet.json) ---------------------------------------------------
// { version: 1, attribution, bounds,
//   lanes: [ { k: 0 lane | 1 connector, c: class, w: width, v: speed, p: [x,z,...],
//              n: [next], f: from node, t: to node, y?: layer, b?: 1 bus, bk?: 1 bikeOk,
//              u?: [s0, s1, ...] under a deck, a?: turns marked on it ('l' 'r' 's' in that order),
//              cy?: 1 double yellow centre line, sh?: 1 shared lane marks, bx?: 1 a bicycle box at its stop,
//              hx?: [[r0, r1, kind], ...] hatched strips and edges of parked cars, r m right of the lane's
//              middle; tk?: 1 painted places for parked cars; kind 0 a bicycle buffer 1 the middle of the street 2 along a kerb 3 left of a
//              one-way street 4 only a line, at r0 (src/road-paint.js),
//              cx?: 1 a bicycle lane against the traffic on its left (that bikeway has cf: 1),
//              m?: 1 main, e/d/i/o: road, dir, index, offset (k 0), tn/sl: turn 0 s 1 l 2 r 3 u,
//              source lane (k 1), st?: [s, signal|-1, control 0 signal 1 stop 2 yield
//              3 priority 4 rail, phase, [crossings], [yieldCrossings], delay?] } ],
//   nodes: [ { x, z, k: 0 junction 1 joint 2 end 3 edge 4 xing 5 rail, s?: signal, a?: [lanes] } ],
//   walk: { n: [x,z,...], y?: [layer per node], e: [a, b, kind 0 sidewalk 1 path 2 crossing
//           3 plaza 4 steps, crossing|-1, ...] },
//   crossings: [ { a, b, w, s: signal|-1, l: [lanes], n: [nodes], wa?, wb? (walk) | road: 1,
//                  r?: [railS, railHalf], wt?: [[start, walkEnd, flashEnd] cycle seconds],
//                  busy?, minor? } ],
//   bikeways: [ { k, p, n, x?: [[lane, s]], e?: [[lane, s]], src?, snk?, sf?: surface, st?: [s, signal, phase, lead] } ],
//   signals: [ { x, z, n: [nodes], c: cycle, o: offset, p: [[green, yellow, allRed]],
//                pp: ped phase|-1, m?: main, busy?, ped? } ],
//   crosswalks: [ { a, b: on the kerb lines, w, s: signal|-1, st: painted 0 not 1 ladder 2 two lines 3 bars,
//                   e: [left side s0, s1, right side s0, s1, bars s0, s1] m from a along a -> b (the
//                   sides of the walk meet the kerb elsewhere than its middle), y?: layer, busy?,
//                   x: [crossing ids] } ],
//   ramps: [[x, z on the kerb line, nx, nz kerb's normal to the sidewalk, ux, uz the walk's direction
//            outwards, w, crosswalk, tactile pad: m from the kerb to its front edge, 0 none]]
//   paint: { lines, stops } (src/road-paint.js), marks: { glyphs, fields, bays } (src/road-marks.js),
//   heads: [[signal, x, z, heading, lane, poleX, poleZ, flags?]] (HEAD_FLAGS, src/signal-shapes.js), pedHeads: [[signal, x, z, heading, crossing]],
//   bikeHeads: [[signal, x, z, heading, bikeway]],
//   busRoutes: [ { dir, line, l: [lanes], s: [[lane, s]] } ], places: [ { kind, x, z, r, h?, len?, far? } ] }

import { atOnce, breathe, inSteps } from './baked.js';
import { WAYS_PATH, joinSteps } from './beyond-ways.js';
import { onStationWalk } from './kenmore-station.js';

const LANE_KIND = ['lane', 'connector'];
const CONTROL = ['signal', 'stop', 'yield', 'priority', 'rail'];
const TURN = ['s', 'l', 'r', 'u'];
const NODE_KIND = ['junction', 'joint', 'end', 'edge', 'xing', 'rail'];
const WALK_KIND = ['sidewalk', 'path', 'crossing', 'plaza', 'steps'];
const CELL = 20;

function cumulative(pts) {
  const n = pts.length >> 1, cum = new Float32Array(n);
  for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[2 * i] - pts[2 * i - 2], pts[2 * i + 1] - pts[2 * i - 1]);
  return cum;
}

/** Unpack the baked JSON into the roadnet object (see the header). Pure. */
export const buildRoadnet = (raw) => atOnce(roadnetSteps(raw));
/** The same, for inSteps() (src/baked.js). */
export function* roadnetSteps(raw) {
  const bounds = raw.bounds;
  const lanes = raw.lanes.map((r, id) => {
    const pts = Float32Array.from(r.p), cum = cumulative(pts);
    const l = {
      id, kind: LANE_KIND[r.k], cls: r.c, width: r.w, speed: r.v, length: cum[cum.length - 1], pts, cum,
      next: r.n, prev: [], from: r.f, to: r.t, isSource: false, isSink: false,
      layer: r.y ?? 0, past: r.past ?? 0, bus: !!r.b, bikeOk: !!r.bk, main: !!r.m, closed: !!r.z, under: r.u ? Float32Array.from(r.u) : null,
      road: r.k === 0 ? r.e : -1, dir: r.d ?? 0, index: r.i ?? 0, offset: r.o ?? 0,
      turns: r.a ?? null, centre: !!r.cy, shared: !!r.sh, box: !!r.bx, contra: !!r.cx, strips: r.hx ?? null, stalls: !!r.tk,
      turn: r.k === 1 ? TURN[r.tn] : null, source: r.k === 1 ? r.sl : -1,
      stop: r.st ? { s: r.st[0], signal: r.st[1], control: CONTROL[r.st[2]], phase: r.st[3], crossings: r.st[4], yieldCrossings: r.st[5], delay: r.st[6] ?? 0 } : null,
    };
    return l;
  });
  for (const l of lanes) for (const j of l.next) lanes[j].prev.push(l.id);
  const intersections = raw.nodes.map((n, id) => ({
    id, x: n.x, z: n.z, kind: NODE_KIND[n.k], signalized: n.s != null, signal: n.s ?? -1, approaches: n.a ?? [],
  }));
  for (const l of lanes) {
    if (l.kind !== 'lane') continue;
    if (intersections[l.from].kind === 'edge') l.isSource = true;
    if (intersections[l.to].kind === 'edge' && l.next.length === 0) l.isSink = true;
  }
  yield; // a frame may pass here (src/baked.js inSteps)
  // walk graph
  const nN = raw.walk.n.length >> 1;
  const nodeX = new Float32Array(nN), nodeZ = new Float32Array(nN);
  const wnodes = new Array(nN);
  for (let i = 0; i < nN; i++) {
    nodeX[i] = raw.walk.n[2 * i]; nodeZ[i] = raw.walk.n[2 * i + 1];
    const at = onStationWalk(nodeX[i], nodeZ[i]);
    if (at) [nodeX[i], nodeZ[i]] = at;
    wnodes[i] = { id: i, x: nodeX[i], z: nodeZ[i], layer: raw.walk.y ? raw.walk.y[i] : 0 };
  }
  yield;
  const E = raw.walk.e, wedges = [];
  for (let k = 0; k < E.length; k += 4) {
    const a = E[k], b = E[k + 1];
    wedges.push({ id: wedges.length, a, b, length: Math.hypot(nodeX[a] - nodeX[b], nodeZ[a] - nodeZ[b]), kind: WALK_KIND[E[k + 2]], crossing: E[k + 3] >= 0 ? E[k + 3] : null });
  }
  const adjStart = new Int32Array(nN + 1);
  for (const e of wedges) { adjStart[e.a + 1]++; adjStart[e.b + 1]++; }
  for (let i = 0; i < nN; i++) adjStart[i + 1] += adjStart[i];
  const adjEdge = new Int32Array(adjStart[nN]);
  const fill = adjStart.slice(0, nN);
  for (const e of wedges) { adjEdge[fill[e.a]++] = e.id; adjEdge[fill[e.b]++] = e.id; }
  const walk = { nodes: wnodes, edges: wedges, adjStart, adjEdge, nodeX, nodeZ };

  yield;
  const crossings = raw.crossings.map((c, id) => ({
    id, a: c.a, b: c.b, width: c.w, walk: !c.road, road: !!c.road, walkA: c.wa ?? -1, walkB: c.wb ?? -1,
    signal: c.s, lanes: c.l, intersections: c.n, rail: !!c.r, railS: c.r ? c.r[0] : 0, railHalf: c.r ? c.r[1] : 0,
    walkTimes: c.wt ?? null, busy: !!c.busy, minor: !!c.minor,
  }));
  const bikeways = raw.bikeways.map((b, id) => {
    const pts = Float32Array.from(b.p), cum = cumulative(pts);
    return {
      id, kind: b.k, pts, cum, length: cum[cum.length - 1], next: b.n, exits: (b.x ?? []).map(([lane, s]) => ({ lane, s })), enter: (b.e ?? []).map(([lane, s]) => ({ lane, s })), isSource: !!b.src, isSink: !!b.snk,
      surface: b.sf ?? null, contra: !!b.cf, green: b.g ?? 0, stop: b.st ? { s: b.st[0], signal: b.st[1], phase: b.st[2], lead: b.st[3] } : null,
    };
  });
  const busRoutes = raw.busRoutes.map((r, id) => ({ id, dir: r.dir, line: r.line ?? 'main', lanes: r.l, stops: r.s.map(([lane, s]) => ({ lane, s })) }));
  const places = raw.places.map((p) => ({ kind: p.kind, x: p.x, z: p.z, r: p.r, ...(p.h != null ? { heading: p.h } : {}), ...(p.len ? { length: p.len } : {}), ...(p.far ? { far: true } : {}), ...(p.line ? { line: p.line } : {}) }));

  yield;
  // ---- spatial grids: lane segments, walk nodes, bikeway segments (CSR, built once) -----------
  const gw = Math.ceil((bounds.maxX - bounds.minX) / CELL) + 1, gh = Math.ceil((bounds.maxZ - bounds.minZ) / CELL) + 1;
  const cellOf = (x, z) => {
    const i = Math.min(gw - 1, Math.max(0, Math.floor((x - bounds.minX) / CELL)));
    const j = Math.min(gh - 1, Math.max(0, Math.floor((z - bounds.minZ) / CELL)));
    return j * gw + i;
  };
  function segGrid(list) {
    const buckets = new Map();
    list.forEach((o, oi) => {
      const p = o.pts;
      for (let k = 0; k + 3 < p.length; k += 2) {
        const x0 = Math.min(p[k], p[k + 2]), x1 = Math.max(p[k], p[k + 2]), z0 = Math.min(p[k + 1], p[k + 3]), z1 = Math.max(p[k + 1], p[k + 3]);
        const seen = new Set();
        for (let x = x0; x <= x1 + CELL; x += CELL) for (let z = z0; z <= z1 + CELL; z += CELL) {
          const c = cellOf(Math.min(x, x1), Math.min(z, z1)); if (seen.has(c)) continue; seen.add(c);
          if (!buckets.has(c)) buckets.set(c, []); buckets.get(c).push(oi, k >> 1);
        }
      }
    });
    const start = new Int32Array(gw * gh + 1);
    for (const [c, a] of buckets) start[c + 1] = a.length;
    for (let i = 0; i < gw * gh; i++) start[i + 1] += start[i];
    const items = new Int32Array(start[gw * gh]);
    for (const [c, a] of buckets) items.set(a, start[c]);
    return { start, items };
  }
  const laneGrid = segGrid(lanes); yield;
  const bikeGrid = segGrid(bikeways); yield;
  const nodeStart = new Int32Array(gw * gh + 1), nodeCell = new Int32Array(nN);
  for (let i = 0; i < nN; i++) { nodeCell[i] = cellOf(nodeX[i], nodeZ[i]); nodeStart[nodeCell[i] + 1]++; }
  for (let i = 0; i < gw * gh; i++) nodeStart[i + 1] += nodeStart[i];
  const nodeItems = new Int32Array(nN); { const f = nodeStart.slice(0, gw * gh); for (let i = 0; i < nN; i++) nodeItems[f[nodeCell[i]]++] = i; }

  // ---- samplers -------------------------------------------------------------------------------
  function sampleLane(lane, s, out) {
    const l = typeof lane === 'number' ? lanes[lane] : lane;
    const p = l.pts, c = l.cum, n = c.length;
    if (s <= 0) s = 0; else if (s >= l.length) s = l.length;
    let lo = 0, hi = n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
    const L = c[hi] - c[lo], t = L > 0 ? (s - c[lo]) / L : 0;
    const ax = p[2 * lo], az = p[2 * lo + 1], dx = p[2 * hi] - ax, dz = p[2 * hi + 1] - az;
    out.x = ax + dx * t; out.z = az + dz * t;
    out.heading = Math.atan2(-dx, -dz);
    return out;
  }
  function nearestIn(list, grid, x, z, maxD, filter, out, key) {
    let best = maxD * maxD, bo = -1, bs = 0;
    const r = Math.ceil(maxD / CELL);
    const ci = Math.floor((x - bounds.minX) / CELL), cj = Math.floor((z - bounds.minZ) / CELL);
    for (let j = Math.max(0, cj - r); j <= Math.min(gh - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(gw - 1, ci + r); i++) {
      const c = j * gw + i;
      for (let k = grid.start[c]; k < grid.start[c + 1]; k += 2) {
        const o = list[grid.items[k]], seg = grid.items[k + 1];
        if (filter && !filter(o)) continue;
        const p = o.pts, ax = p[2 * seg], az = p[2 * seg + 1], ex = p[2 * seg + 2] - ax, ez = p[2 * seg + 3] - az;
        const L2 = ex * ex + ez * ez;
        let t = L2 > 0 ? ((x - ax) * ex + (z - az) * ez) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = ax + ex * t - x, qz = az + ez * t - z, d2 = qx * qx + qz * qz;
        if (d2 < best) { best = d2; bo = o.id; bs = o.cum[seg] + t * Math.sqrt(L2); }
      }
    }
    if (bo < 0) return null;
    out[key] = bo; out.s = bs; out.dist = Math.sqrt(best);
    return out;
  }
  const nl = { lane: -1, s: 0, dist: 0 }, nb = { bikeway: -1, s: 0, dist: 0 };
  function nearestLane(x, z, out = nl, filter = null) { return nearestIn(lanes, laneGrid, x, z, 60, filter, out, 'lane'); }
  function nearestBikeway(x, z, out = nb) { return nearestIn(bikeways, bikeGrid, x, z, 60, null, out, 'bikeway'); }
  function nearestWalkNode(x, z, maxDist = 60) {
    let best = maxDist * maxDist, bi = -1;
    const r = Math.ceil(maxDist / CELL);
    const ci = Math.floor((x - bounds.minX) / CELL), cj = Math.floor((z - bounds.minZ) / CELL);
    for (let j = Math.max(0, cj - r); j <= Math.min(gh - 1, cj + r); j++) for (let i = Math.max(0, ci - r); i <= Math.min(gw - 1, ci + r); i++) {
      const c = j * gw + i;
      for (let k = nodeStart[c]; k < nodeStart[c + 1]; k++) {
        const n = nodeItems[k];
        if (adjStart[n + 1] === adjStart[n]) continue;
        const dx = nodeX[n] - x, dz = nodeZ[n] - z, d2 = dx * dx + dz * dz;
        if (d2 < best) { best = d2; bi = n; }
      }
    }
    return bi;
  }
  // ---- route search (allocates; for planning, not per frame) ----------------------------------
  function heapPush(h, item) { h.push(item); let i = h.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (h[p][0] <= h[i][0]) break; [h[p], h[i]] = [h[i], h[p]]; i = p; } }
  function heapPop(h) { const top = h[0], last = h.pop(); if (h.length) { h[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < h.length && h[l][0] < h[m][0]) m = l; if (r < h.length && h[r][0] < h[m][0]) m = r; if (m === i) break; [h[m], h[i]] = [h[i], h[m]]; i = m; } } return top; }
  function walkPath(from, to) {
    if (from < 0 || to < 0) return null;
    const g = new Float64Array(nN).fill(Infinity), prev = new Int32Array(nN).fill(-1), done = new Uint8Array(nN);
    const hx = nodeX[to], hz = nodeZ[to];
    g[from] = 0; const open = [[Math.hypot(nodeX[from] - hx, nodeZ[from] - hz), from]];
    while (open.length) {
      const [, v] = heapPop(open);
      if (done[v]) continue; done[v] = 1;
      if (v === to) { const out = [v]; let k = v; while (prev[k] >= 0) { k = prev[k]; out.push(k); } return out.reverse(); }
      for (let k = adjStart[v]; k < adjStart[v + 1]; k++) {
        const e = wedges[adjEdge[k]], o = e.a === v ? e.b : e.a, nd = g[v] + e.length;
        if (nd < g[o]) { g[o] = nd; prev[o] = v; heapPush(open, [nd + Math.hypot(nodeX[o] - hx, nodeZ[o] - hz), o]); }
      }
    }
    return null;
  }
  function lanePath(from, to) {
    const g = new Float64Array(lanes.length).fill(Infinity), prev = new Int32Array(lanes.length).fill(-1);
    g[from] = 0; const open = [[0, from]];
    while (open.length) {
      const [d, v] = heapPop(open);
      if (d > g[v]) continue;
      if (v === to) { const out = [v]; let k = v; while (prev[k] >= 0) { k = prev[k]; out.push(k); } return out.reverse(); }
      for (const o of lanes[v].next) { const nd = d + lanes[o].length; if (nd < g[o]) { g[o] = nd; prev[o] = v; heapPush(open, [nd, o]); } }
    }
    return null;
  }

  return {
    bounds, lanes, intersections, walk, crossings, bikeways, busRoutes, places,
    // kerbside parking strips: { lane, s0, s1, offset (m right of the lane centre), width }
    parking: raw.parking ?? [],
    // crosswalks as painted: { a, b (kerb points), width, signal, style 'none' | 'ladder' | 'lines' | 'bars',
    // left: [s0, s1], right: [s0, s1], bars: [s0, s1] (m from a), layer, busy, crossings: [ids] };
    // ramps: { x, z (kerb point), nx, nz (kerb normal), ux, uz (the walk outwards), width, crosswalk, pad }
    crosswalks: (raw.crosswalks ?? []).map((c, id) => ({ id, a: c.a, b: c.b, width: c.w, signal: c.s, style: ['none', 'ladder', 'lines', 'bars'][c.st], left: c.e.slice(0, 2), right: c.e.slice(2, 4), bars: c.e.slice(4, 6), layer: c.y ?? 0, busy: !!c.busy, crossings: c.x })),
    ramps: (raw.ramps ?? []).map(([x, z, nx, nz, ux, uz, width, crosswalk, pad]) => ({ x, z, nx, nz, ux, uz, width, crosswalk, pad })),
    paint: raw.paint ?? { lines: [], stops: [] },
    marks: raw.marks ?? { glyphs: [], fields: [], bays: [] },
    signalData: raw.signals, headData: raw.heads, pedHeadData: raw.pedHeads, bikeHeadData: raw.bikeHeads ?? [],
    sampleLane, nearestLane, nearestBikeway, nearestWalkNode, walkPath, lanePath,
  };
}

/** Browser entry: fetch the bake, unpack it, add the ?debug=roadnet overlay. */
export async function loadRoadnet(ctx) {
  const base = import.meta.env?.BASE_URL ?? '/';
  const res = await fetch(`${base}data/roadnet.json`);
  if (!res.ok) throw new Error(`roadnet: data/roadnet.json -> HTTP ${res.status}`);
  const raw = await res.json(), more = await fetch(`${base}${WAYS_PATH}`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  await breathe();
  await inSteps(joinSteps(raw, more)); // out over the edge of the map
  await breathe();
  const net = await inSteps(roadnetSteps(raw));
  if (ctx?.params?.get('debug') === 'roadnet' && ctx.THREE && ctx.scene) {
    const { buildRoadnetDebug } = await import('./roadnet-debug.js');
    ctx.scene.add(buildRoadnetDebug(ctx.THREE, net));
  }
  return net;
}
