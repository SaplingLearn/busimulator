// The traffic simulation core: cars, vans, trucks and buses driving the lane network. Pure: no
// three.js, no DOM, so tools/test_traffic.mjs runs it under node. src/traffic.js draws it.
//
//   const sim = createTrafficSim({ net, signals, seed })
//   sim.reset(t, fx, fz, hours, env)       warm start around the focus (fx, fz): streets full and
//                                          consistent with the signals at time t (queues included)
//   sim.step(dt, t, fx, fz, hours, env)    advance; t is the simulation clock (signals are read
//                                          with signals.laneAt(lane, t), so they agree with what
//                                          src/signals.js shows at that moment)
//   sim.setShare(k)                        k (0..1) of the usual number of vehicles, for a slower computer. Buses
//                                          and double-parked vans stay. While it runs the number falls out of
//                                          sight and grows from outside the area; reset() starts with it
//   env = { people: obstacles reader (ctx.obstacles) | null, own: the player's cars (createOwnCars, src/life-core.js), trains: [{ x, z, heading, hl, hw, v }]
//           (boxes, see trainBoxes()), visible(x, z, r) -> bool | null }
//
//   sim.count, sim.act (Int32Array of slots, first `count` are live), and per slot:
//   sim.x, z, heading, speed, type, color, brake, len, wid, reason, still (seconds stationary)
//   (brake: 0, 1 braking, 2 hazard lights; + 4 blinker left, + 8 right while it wants into the next lane)
//
// Model: each vehicle follows a path of lanes and connectors picked ahead of it (weighted turns,
// buses follow their route). Longitudinal control is an intelligent-driver model against the
// nearest of: the vehicle ahead on its path (also merging from another connector, or the rear of
// one that just turned off), anything inside the swept corridor ahead (other vehicles, people,
// bikes, the player, trains; only near the focus), and a stop line it may not pass yet. Stop
// lines decide go / no go from the signal, the stop or yield control, conflicting movements
// (gap acceptance by rank: protected > permissive left > yield > stop; first come first served
// between equals), people on the crosswalks, the train hold, and whether the junction can be left
// (no blocking the box; a short chain of lanes across the rail reservation is decided as one).
//
// HEADING: direction = (-sin h, -cos h), as everywhere else (src/roadnet.js).

// ---- Tunables ------------------------------------------------------------------------------
// The mix, colours, densities and bus look are guesses until the street survey has numbers.
import { STOREY } from './obstacles.js';
import { DEEP } from './streets/cutting.js';

export const TRAFFIC = {
  radius: 330,            // m around the focus: vehicles are simulated and spawned inside this
  keepMargin: 60,         // ... and removed this far beyond it
  detailRadius: 240,      // corridor checks (people, crossing traffic) only this near the focus
  throughRadius: 520,     // the turnpike and the river parkway: simulated this far out
  throughClasses: ['motorway', 'motorway_link', 'trunk', 'trunk_link'],
  spawnInner: 0.62,       // steady state: new vehicles appear beyond this share of the radius ...
  spawnHidden: 260,       // ... and out of the camera's view (or beyond this distance)
  thinBeyond: 40,         // fewer wanted (setShare): out of view and at least this far from the focus they go
  // vehicles per km per lane at the busiest hour, by road class
  density: {
    primary: 28, secondary: 22, tertiary: 18, unclassified: 12, residential: 14, living_street: 4,
    service: 2.5, busway: 0, trunk: 10, trunk_link: 4, motorway: 12, motorway_link: 4, primary_link: 8,
    secondary_link: 8, tertiary_link: 6, default: 5,
  },
  // share of the peak by hour of day (0..23, interpolated): rush hours around 8 and 17:30
  hourly: [0.12, 0.08, 0.06, 0.06, 0.08, 0.18, 0.42, 0.8, 1.0, 0.85, 0.66, 0.66, 0.72, 0.7, 0.68,
    0.74, 0.9, 1.0, 0.92, 0.7, 0.52, 0.42, 0.3, 0.2],
  mainFloor: 0.22,        // Commonwealth Ave never drops below this share of its peak
  // route choice: weight of each turn and of the class of the road it leads onto
  turnWeight: { s: 1, r: 0.32, l: 0.26, u: 0.015 },
  classWeight: {
    motorway: 1, trunk: 1, primary: 1, secondary: 0.85, tertiary: 0.6, unclassified: 0.4,
    residential: 0.3, living_street: 0.1, service: 0.07, busway: 0, default: 0.3,
    motorway_link: 0.5, trunk_link: 0.5, primary_link: 0.5, secondary_link: 0.5, tertiary_link: 0.5,
  },
  // driving
  timeGap: 1.2, minGap: 2.0, comfortDecel: 2.2, maxDecel: 8, stopGap: 0.35,
  gapAccept: 4.5,         // s: a lower-ranked movement waits if a higher one arrives within this
  stopSignWait: 1.0,      // s: full stop at a stop sign
  stuckRemove: 75,        // s stationary for no legal reason: removed (out of sight)
  warmSeconds: 75,        // warm start: seconds of signal history driven before the first frame
  impatient: 40,          // s without progress (not at a red light): stop giving way to traffic still approaching
  leftPatience: 105,      // s at one light (more than a whole turn of it): who turns left across the others goes before those across have started
  roomPatience: 70, roomHeld: 50, // s at a light with green, but no room behind it: then the others hold back from that piece so long
  boxLeaving: true,       // enter a junction behind a leader that is under way and gaining speed
  wideOnly: 3.0,          // vans, trucks and buses keep off lanes narrower than this
  creepAfter: 6,          // s: who has stood this long at someone standing creeps past, if there is room for his outline
  pastPeople: 0.22,       // m: then so much between his side and the middle of a walker who stands still (half a body; they wait at the kerb for him to leave the crossing, he for them)
  ghostAfter: 90,         // s: two vehicles blocking each other for this long: one squeezes past
  // buses (survey b5): route 57 every 6 min at the peak, 8 min midday; at about 4 m/s with stops
  // that is ~1400 m between buses (~1900 midday). The university shuttle loop runs less often.
  busSpacing: { main: 1400, shuttle: 2400 },
  articShare: 0.3,        // shuttles on Comm Ave that are the 60 ft articulated ones (2 of the fleet)
  wrapShare: 0.2,         // shuttles in a full-flank one-colour wrap (2 or 3 of 13)
  cngShare: 0.5,          // city buses with the full-length CNG roof fairing (else the hybrid pack)
  // double-parked vehicles (survey: one or two per block in the right travel lane, daytime)
  doublePark: { perBlock: [1, 2], minLength: 80, startClear: 52, endClear: 50, busStopClear: 30, stay: [120, 360], hours: [7, 21], line: 3, patience: 45, away: 6, // startClear: so much room behind him that the line does not reach back into the crossing; he drives off in `away` s when `line` cars stand behind him, or one for `patience` s
    types: [[4, 45], [0, 15], [2, 20], [5, 20]] },
  laneChange: { duration: 3.0, span: 18, spanLong: 26, tight: 6, room: 5, stand: 5.6, cooldown: 6, // span: m of road for it (longer when fast: 2.6 s of it); tight: the shortest, out from behind somebody who stands; room: m to him it takes at least; stand: so far behind him one stops where there is another lane, and 0.65 of his own length (a long one 0.8): what it takes to swing out
    endClear: 30, minGapAhead: 5, minGapBehind: 6, queueGain: 20, letIn: 25 }, // letIn: s for which somebody on the other lane holds back for who wants to get in
  busDwell: [15, 25],     // s at each stop
};

// Vehicle types. share: of ordinary traffic (buses come from the routes). colors: palette
// indices drawn from with these weights (see PAINT).
// Shares from the b5 vehicle survey (02-vehicles.md, ride-hail folded into sedans and SUVs).
export const TYPES = [
  { name: 'sedan', len: 4.8, wid: 1.84, hei: 1.45, amax: 1.7, share: 0.33, v0: 1.0 },
  { name: 'hatchback', len: 4.2, wid: 1.78, hei: 1.5, amax: 1.7, share: 0.13, v0: 1.0 },
  { name: 'suv', len: 4.8, wid: 1.95, hei: 1.78, amax: 1.6, share: 0.43, v0: 1.0 },
  { name: 'pickup', len: 5.7, wid: 2.0, hei: 1.9, amax: 1.5, share: 0.04, v0: 0.98 },
  { name: 'van', len: 5.6, wid: 2.0, hei: 2.45, amax: 1.3, share: 0.05, v0: 0.95 },
  { name: 'boxtruck', len: 7.6, wid: 2.4, hei: 3.3, amax: 1.0, share: 0.02, v0: 0.88 },
  { name: 'bus', len: 12.2, wid: 2.59, hei: 3.1, amax: 1.0, share: 0, v0: 0.85 },     // 40 ft, city bus or shuttle
  { name: 'artic', len: 18.3, wid: 2.59, hei: 3.1, amax: 0.9, share: 0, v0: 0.82 },   // 60 ft articulated shuttle
];
export const PICKUP = 3, BUS = 6, ARTIC = 7;
export const ARTIC_FRONT = 11.0;  // m: front section length (pivot behind it), the rest trails

// Car paint: [sRGB hex, weight]. Mostly white, black, grey and silver, some blue and red.
// Weights from the b5 survey (greyscale ~78 %; winter skew white -1.5, blue +1.5).
export const PAINT = [
  [0xeeeeec, 22.5], [0x17181a, 23], [0x6d7073, 23], [0xb4b8bc, 8], [0x274a86, 9.5], [0x16243f, 3],
  [0x9b1b1e, 5.5], [0x5a1418, 1.5], [0x2f4b38, 2], [0xb7a789, 0.5], [0x55402f, 0.5], [0xc9b23a, 0.3],
  [0xc8642a, 0.5],
];
// vans and box trucks: mostly white
export const PAINT_WORK = [[0xeeeeec, 70], [0xb4b8bc, 12], [0x6d7073, 6], [0x274a86, 6], [0x9b1b1e, 3], [0x17181a, 3]];
// buses: a plain two-colour body (the upper body and roof take `body`, the skirt and window
// band are baked into the model in `band`)
export const BUS_COLORS = { body: 0xe9e9e4, band: 0xe2a72e };  // city bus: off-white, yellow sill band
// university shuttle: white with a deep scarlet sill band; a few in a one-colour full-flank wrap
export const SHUTTLE_COLORS = { body: 0xf4f4f1, band: 0x8e1820, wraps: [0x1f5fbf, 0xc8322a, 0x23935a, 0x6a3cb5, 0xe8a10e, 0x0f8c9a] };

// --------------------------------------------------------------------------------------------

const TURN = 0.6;         // m of margin per metre away for "out of sight": one may turn round 35 degrees before the next look
const CAP = 640;          // vehicle slots
const P = 8;              // lanes kept in each vehicle's path
const LOOK = 90;          // m: path planned at least this far ahead
const PCAP = 1024;        // people read per step
const R_ = { none: 0, red: 1, lead: 2, yield: 3, box: 4, ped: 5, dwell: 6, stopsign: 7, rail: 8, corridor: 9, struck: 10 };
const THIN = 0.5;
export const REASON = R_;
/** What src/loose.js says of a vehicle the player has run into: it stands where he shoved it; it may go on; nobody sees it, it can go. */
export const STRUCK = { stands: 1, goes: 0, leaves: 2 };
/** How far from its way and how askew (m, rad) a vehicle may stand and still just drive on. */
export const FIT = { aside: 2.1, turn: 0.5, before: 0.5 };
/**
 * Where a vehicle of length L that stands at (x, z), heading h, is on the lanes ids[from .. from + n - 1]: out.k which of them, .s its front on
 * it, .off m beside it to the right, .turn rad it is turned to the left of it, .gap m its front lies before or behind what the lanes cover. True: it can drive on.
 */
export function laneFit(net, ids, from, n, x, z, h, L, out) {
  const fx = x - Math.sin(h) * L / 2, fz = z - Math.cos(h) * L / 2; let best = Infinity; out.k = -1;
  for (let k = 0; k < n; k++) {
    const l = net.lanes[ids[from + k]]; if (!l) break; let near = 0, d1 = Infinity;
    for (let s = 0; ; s += 1) { const q = Math.min(s, l.length); net.sampleLane(l, q, fitAt); const d = (fitAt.x - fx) ** 2 + (fitAt.z - fz) ** 2; if (d < d1) { d1 = d; near = q; } if (q >= l.length) break; }
    for (let w = 0.5; w > 0.004; w /= 2) for (let e = -1; e < 2; e += 2) { const q = Math.min(l.length, Math.max(0, near + e * w)); net.sampleLane(l, q, fitAt); const d = (fitAt.x - fx) ** 2 + (fitAt.z - fz) ** 2; if (d < d1) { d1 = d; near = q; } }
    if (d1 < best - 1e-4) { best = d1; out.k = k; out.s = near; }
  }
  if (out.k < 0) return false;
  net.sampleLane(net.lanes[ids[from + out.k]], out.s, fitAt); const a = fitAt.heading, dx = fx - fitAt.x, dz = fz - fitAt.z, t = h - a;
  out.off = dx * Math.cos(a) - dz * Math.sin(a); out.gap = -dx * Math.sin(a) - dz * Math.cos(a); out.turn = t - Math.round(t / (2 * Math.PI)) * 2 * Math.PI; out.heading = a;
  return Math.abs(out.off) < FIT.aside && Math.abs(out.turn) < FIT.turn && Math.abs(out.gap) < FIT.before;
}
const fitAt = { x: 0, z: 0, heading: 0 };
export const PALETTE = PAINT.concat(PAINT_WORK).map(([c]) => c)
  .concat([BUS_COLORS.body, BUS_COLORS.band, SHUTTLE_COLORS.body, SHUTTLE_COLORS.band], SHUTTLE_COLORS.wraps);
const WORK_OFF = PAINT.length, BUS_COLOR = WORK_OFF + PAINT_WORK.length, BUS_BAND = BUS_COLOR + 1;
const SH_COLOR = BUS_COLOR + 2, SH_BAND = BUS_COLOR + 3, WRAP0 = BUS_COLOR + 4;

function mulberry(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
function hashStr(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

/** Train bodies as boxes from the B branch schedule: two per train (one per car). */
export function trainBoxes(trains, layout, out, cutoff = 40) {
  let n = 0;
  const q = trainBoxes.q || (trainBoxes.q = {});
  for (let k = 0; k < trains.length && n + 2 <= out.length; k++) {
    const tr = trains[k];
    for (let c = 0; c < 2; c++) {
      const s = tr.s + tr.dir * (c === 0 ? 11.85 : -11.85);
      if (s < cutoff) continue; // in the tunnel or the cut: below the street
      layout.at(s, q);
      const side = tr.dir > 0 ? 1 : -1;
      const b = out[n++];
      b.x = q.x + q.ox * side; b.z = q.z + q.oz * side;
      const tx = q.tx * tr.dir, tz = q.tz * tr.dir;
      b.heading = Math.atan2(-tx, -tz); b.hl = 11.9; b.hw = 1.35; b.v = tr.v;
    }
  }
  out.count = n;
  return out;
}

const NO_STOP = { s: 0, control: 'priority', signal: -1, phase: -1, crossings: [], yieldCrossings: [] };
function laneBoxes(lanes) {
  const bbox = new Float32Array(lanes.length * 4);
  for (const l of lanes) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let k = 0; k < l.pts.length; k += 2) { x0 = Math.min(x0, l.pts[k]); x1 = Math.max(x1, l.pts[k]); z0 = Math.min(z0, l.pts[k + 1]); z1 = Math.max(z1, l.pts[k + 1]); }
    bbox.set([x0, z0, x1, z1], l.id * 4);
  }
  return bbox;
}

/**
 * What the lanes have to do with each other: which cross, merge or run side by side, where a vehicle
 * must decide, where crosswalks lie on them. Depends on the road network alone; the slowest part of the
 * start, so src/traffic.js has it baked (src/baked.js). Plain data.
 */
export function prepareLanes(net) {
  const lanes = net.lanes, NL = lanes.length, crossings = net.crossings;
  const bbox = laneBoxes(lanes);
  const risky = new Uint8Array(NL), sepSet = new Set();
  const tangent = (l, ss) => { const o = net.sampleLane(l, ss, {}); return [-Math.sin(o.heading), -Math.cos(o.heading)]; };
  const confK = [], confX = [];
  const confStart = new Int32Array(NL + 1), confList = [], confSA = [], confSB = [], confMerge = [];
  {
    // candidate pairs: lanes whose segments share a 10 m cell, same layer
    const G = new Map();
    for (const l of lanes) {
      const p = l.pts;
      for (let k = 0; k + 3 < p.length; k += 2) {
        const n = Math.max(1, Math.ceil(Math.hypot(p[k + 2] - p[k], p[k + 3] - p[k + 1]) / 4));
        for (let u = 0; u <= n; u++) {
          const px = p[k] + (p[k + 2] - p[k]) * u / n, pz = p[k + 1] + (p[k + 3] - p[k + 1]) * u / n;
          for (const ox of [-3.5, 3.5]) for (const oz of [-3.5, 3.5]) {
            const key = Math.floor((px + ox) / 10) * 65536 + Math.floor((pz + oz) / 10);
            let set = G.get(key); if (!set) G.set(key, (set = new Set())); set.add(l.id);
          }
        }
      }
    }
    const pairSeen = new Set(), cand = [], decks = [];
    for (const set of G.values()) {
      if (set.size < 2) continue;
      const arr = [...set];
      for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) {
        const a = Math.min(arr[i], arr[j]), b = Math.max(arr[i], arr[j]), key = a * NL + b;
        if (pairSeen.has(key)) continue; pairSeen.add(key);
        if (lanes[a].layer !== lanes[b].layer) { if (lanes[a].cls.startsWith('motorway') !== lanes[b].cls.startsWith('motorway')) decks.push(a, b); continue; }
        cand.push(a, b);
      }
    }
    const per = Array.from({ length: NL }, () => []);
    const segX = (a, b, near = 3.0) => { // first intersection of two polylines -> [sA, sB] or null; else closest approach
      let best = null, bd = near;
      const pa = a.pts, pb = b.pts;
      for (let i = 0; i + 3 < pa.length; i += 2) for (let j = 0; j + 3 < pb.length; j += 2) {
        const ax = pa[i], az = pa[i + 1], bx = pa[i + 2], bz = pa[i + 3], cx = pb[j], cz = pb[j + 1], dx = pb[j + 2], dz = pb[j + 3];
        const rx = bx - ax, rz = bz - az, sx = dx - cx, sz = dz - cz, den = rx * sz - rz * sx;
        if (Math.abs(den) > 1e-9) {
          const u = ((cx - ax) * sz - (cz - az) * sx) / den, w = ((cx - ax) * rz - (cz - az) * rx) / den;
          if (u >= 0 && u <= 1 && w >= 0 && w <= 1) return [a.cum[i >> 1] + u * Math.hypot(rx, rz), b.cum[j >> 1] + w * Math.hypot(sx, sz), 0];
        }
        // closest approach of the segment ends
        for (const [px, pz, onA, sOwn] of [[ax, az, true, a.cum[i >> 1]], [bx, bz, true, a.cum[(i >> 1) + 1]], [cx, cz, false, b.cum[j >> 1]], [dx, dz, false, b.cum[(j >> 1) + 1]]]) {
          const [ex, ez, fx, fz, s0] = onA ? [cx, cz, dx, dz, b.cum[j >> 1]] : [ax, az, bx, bz, a.cum[i >> 1]];
          const gx = fx - ex, gz = fz - ez, L2 = gx * gx + gz * gz;
          let tt = L2 > 0 ? ((px - ex) * gx + (pz - ez) * gz) / L2 : 0; tt = Math.max(0, Math.min(1, tt));
          const d = Math.hypot(ex + gx * tt - px, ez + gz * tt - pz);
          if (d < bd) { bd = d; best = onA ? [sOwn, s0 + tt * Math.sqrt(L2), d] : [s0 + tt * Math.sqrt(L2), sOwn, d]; }
        }
      }
      return best;
    };
    for (let k = 0; k < cand.length; k += 2) {
      const a = lanes[cand[k]], b = lanes[cand[k + 1]];
      const linked = a.from === b.from || a.from === b.to || a.to === b.from || a.to === b.to;
      if (a.kind === 'connector' && b.kind === 'connector') {
        if (a.source === b.source) continue;
        // a merge: both lead into the same lane
        if (a.next[0] === b.next[0]) { per[a.id].push([b.id, a.length, b.length, 1]); per[b.id].push([a.id, b.length, a.length, 1]); continue; }
        const x = segX(a, b, 2.4);
        if (!x) continue;
        if (x[2] > 0) { // a near miss, not a crossing: side by side lanes are no conflict
          const ta0 = tangent(a, x[0]), tb0 = tangent(b, x[1]);
          if (Math.abs(ta0[0] * tb0[0] + ta0[1] * tb0[1]) > 0.97 && x[2] > 1.9) continue;
        }
        const ta = tangent(a, x[0]), tb = tangent(b, x[1]);
        const sn = Math.abs(ta[0] * tb[1] - ta[1] * tb[0]), K = 1 / Math.max(0.3, sn); // shallow crossings reach further
        per[a.id].push([b.id, x[0], x[1], 0, K, x[2]]); per[b.id].push([a.id, x[1], x[0], 0, K, x[2]]);
        if (!linked) { risky[a.id] = 1; risky[b.id] = 1; }
        continue;
      }
      // lanes meeting without a node (unmarked bridges, slip lanes): watch them with the corridor
      if (linked || (a.road >= 0 && a.road === b.road)) continue;
      // (9 m: the tail of a bus that has just come off the bridge over the turnpike still hangs above its lanes)
      const xx = segX(a, b, a.cls.startsWith('motorway') !== b.cls.startsWith('motorway') ? 9.0 : 3.0);
      if (!xx) continue;
      // crossing at an angle without a node, or the turnpike (in its trench) beside anything:
      // an unmarked grade separation; they ignore each other
      const ha = tangent(a, xx[0]), hb = tangent(b, xx[1]);
      const cosang = Math.abs(ha[0] * hb[0] + ha[1] * hb[1]);
      if (true || cosang < 0.87 || a.cls.startsWith('motorway') !== b.cls.startsWith('motorway')) { sepSet.add(a.id * NL + b.id); sepSet.add(b.id * NL + a.id); continue; }
      risky[a.id] = 1; risky[b.id] = 1;
    }
    // a separation holds for the lanes and connectors either side too (bodies span them)
    for (const key of [...sepSet]) {
      const a = Math.floor(key / NL), b = key % NL;
      for (const a2 of [a, ...lanes[a].prev, ...lanes[a].next]) for (const b2 of [b, ...lanes[b].prev, ...lanes[b].next]) {
        const A2 = lanes[a2], B2 = lanes[b2];
        if (a2 === b2 || A2.layer !== B2.layer || (A2.kind === 'connector' && B2.kind === 'connector')) continue;
        if (A2.from === B2.from || A2.from === B2.to || A2.to === B2.from || A2.to === B2.to) continue;
        sepSet.add(a2 * NL + b2); sepSet.add(b2 * NL + a2);
      }
    }
    // and for a street that comes off a bridge over the turnpike: the front of a bus is on the
    // street already while its body is still on the deck above the traffic in the trench
    for (let k = 0; k < decks.length; k += 2) {
      const mw = lanes[decks[k]].cls.startsWith('motorway') ? decks[k] : decks[k + 1], deck = decks[k] === mw ? decks[k + 1] : decks[k];
      const off = new Set([...lanes[deck].prev, ...lanes[deck].next]);
      for (const c of [...off]) if (lanes[c].kind === 'connector') for (const c2 of [...lanes[c].prev, ...lanes[c].next]) off.add(c2);
      for (const m of [mw, ...lanes[mw].prev, ...lanes[mw].next]) for (const c of off) {
        const M = lanes[m], C = lanes[c];
        if (C.cls.startsWith('motorway') || M.layer !== C.layer || M.from === C.from || M.from === C.to || M.to === C.from || M.to === C.to) continue;
        sepSet.add(m * NL + c); sepSet.add(c * NL + m);
      }
    }
    for (let i = 0; i < NL; i++) {
      confStart[i] = confList.length;
      for (const [o, sa, sb, m, K, dd] of per[i]) { confList.push(o); confSA.push(sa); confSB.push(sb); confMerge.push(m); confK.push(K ?? 1); confX.push(dd === 0 ? 1 : 0); }
    }
    confStart[NL] = confList.length;
  }

  // where each lane's vehicles must decide: its stop line, or (no stop line but the connectors after
  // it cross or merge with others) its end, treated as an implicit priority junction
  const stopPos = new Float32Array(NL).fill(-1);
  for (const l of lanes) {
    if (l.stop) {
      // a stop line drawn where the lane already runs beside another (a ramp ending at the
      // road it joins): stop earlier, clear of the other lane
      let sp = l.stop.s;
      const ok = (ss) => {
        const q = net.sampleLane(l, ss, {});
        const r = net.nearestLane(q.x, q.z, {}, (o) => o.id !== l.id && o.kind === 'lane' && o.layer === l.layer && o.road !== l.road && !l.next.includes(o.id) && !l.prev.includes(o.id) && o.from !== l.to && o.to !== l.to);
        // (and the opposite lane of a narrow two-way road where the two pinch together at the mouth)
        const r2 = net.nearestLane(q.x, q.z, {}, (o) => o.road === l.road && o.dir !== l.dir && o.kind === 'lane');
        return (!r || r.dist > 2.6) && (!r2 || r2.dist > 2.1);
      };
      if (!ok(sp)) { for (let back = 0.5; back <= 8; back += 0.5) if (sp - back > 1 && ok(sp - back)) { sp -= back; break; } }
      stopPos[l.id] = sp; continue;
    }
    if (l.kind === 'lane' && l.next.some((n) => confStart[n + 1] > confStart[n])) stopPos[l.id] = l.length;
  }

  // diverging siblings (connectors leaving the same lane): how far along before they are a car's
  // width apart; until then a vehicle on one is in the way of the other
  const divLen = new Float32Array(NL);
  for (const l of lanes) {
    if (l.next.length < 2) continue;
    for (const q of l.next) {
      const Q = lanes[q];
      let dv = 0;
      for (const r of l.next) {
        if (r === q) continue;
        const R = lanes[r];
        let ss = 0;
        for (; ss <= Q.length + 12; ss += 1) {
          const a = pointAhead(Q, ss);
          const near = R.pts; let best = Infinity;
          for (let k = 0; k + 3 < near.length; k += 2) {
            const ax = near[k], az = near[k + 1], ex = near[k + 2] - ax, ez = near[k + 3] - az, L2 = ex * ex + ez * ez;
            let tt = L2 > 0 ? ((a[0] - ax) * ex + (a[1] - az) * ez) / L2 : 0; tt = Math.max(0, Math.min(1, tt));
            best = Math.min(best, Math.hypot(ax + ex * tt - a[0], az + ez * tt - a[1]));
          }
          if (R.next.length) { const R2 = lanes[R.next[0]], p2 = R2.pts; for (let k = 0; k + 3 < p2.length && k < 8; k += 2) { const ax = p2[k], az = p2[k + 1], ex = p2[k + 2] - ax, ez = p2[k + 3] - az, L2 = ex * ex + ez * ez; let tt = L2 > 0 ? ((a[0] - ax) * ex + (a[1] - az) * ez) / L2 : 0; tt = Math.max(0, Math.min(1, tt)); best = Math.min(best, Math.hypot(ax + ex * tt - a[0], az + ez * tt - a[1])); } }
          if (best > 2.4) break;
        }
        dv = Math.max(dv, ss);
      }
      divLen[q] = Math.max(divLen[q], dv);
    }
  }
  function pointAhead(Q, ss) {
    if (ss <= Q.length || !Q.next.length) { const o = net.sampleLane(Q, ss, {}); return [o.x, o.z]; }
    const o = net.sampleLane(lanes[Q.next[0]], ss - Q.length, {}); return [o.x, o.z];
  }

  // crosswalk bands lying on each lane and connector: [s0, s1] pairs (keep them clear in a queue)
  const xwStart = new Int32Array(NL + 1), xwS = [];
  {
    const per = Array.from({ length: NL }, () => []);
    const q = { lane: -1, s: 0, dist: 0 };
    for (const c of crossings) {
      if (!c.walk || c.rail) continue;
      const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]);
      const hits = new Map();
      const near = lanesNear(Math.min(c.a[0], c.b[0]), Math.min(c.a[1], c.b[1]), Math.max(c.a[0], c.b[0]), Math.max(c.a[1], c.b[1]));
      for (let u = 0; u <= L; u += 0.75) {
        const px = c.a[0] + (c.b[0] - c.a[0]) * u / L, pz = c.a[1] + (c.b[1] - c.a[1]) * u / L;
        for (const id of near) {
          const r = net.nearestLane(px, pz, q, (o) => o.id === id);
          if (!r || r.dist > lanes[id].width / 2) continue;
          const h = hits.get(id); if (!h) hits.set(id, [r.s, r.s]); else { h[0] = Math.min(h[0], r.s); h[1] = Math.max(h[1], r.s); }
        }
      }
      for (const [id, [a, b]] of hits) per[id].push(Math.max(0, a - c.width / 2 - 0.3), Math.min(lanes[id].length, b + c.width / 2 + 0.3), c.id);
    }
    for (let i = 0; i < NL; i++) { xwStart[i] = xwS.length; for (const v of per[i]) xwS.push(v); }
    xwStart[NL] = xwS.length;
  }
  function lanesNear(x0, z0, x1, z1) { // lane ids whose bbox comes within 3 m of a box (build time only)
    const out = [];
    for (let id = 0; id < NL; id++) { const b = id * 4; if (x1 > bbox[b] - 3 && x0 < bbox[b + 2] + 3 && z1 > bbox[b + 1] - 3 && z0 < bbox[b + 3] + 3) out.push(id); }
    return out;
  }

  return { risky, sepSet, confK, confX, confStart, confList, confSA, confSB, confMerge, stopPos, divLen, xwStart, xwS };
}

export function createTrafficSim({ net, signals, seed = 1, tunables = TRAFFIC, prepared = prepareLanes(net) }) {
  const T = tunables;
  const lanes = net.lanes, NL = lanes.length;
  const crossings = net.crossings;
  let rand = mulberry(seed);

  // ---- static lane data ------------------------------------------------------------------------
  const throughSet = new Set(T.throughClasses);
  const layerOf = new Int8Array(NL);
  for (const l of lanes) layerOf[l.id] = l.layer;
  const nodeA = new Int32Array(NL), nodeB = new Int32Array(NL);
  for (const l of lanes) { nodeA[l.id] = l.from >= 0 ? l.from : -1 - 2 * l.id; nodeB[l.id] = l.to >= 0 ? l.to : -2 - 2 * l.id; }
  /** May vehicles on these lanes be in each other's way? Not a street and the bridge over it; but the street that leads
   *  onto a bridge and the crossing where the bridge begins meet at one height, whatever their layers are called. */
  const sameStorey = (a, b) => layerOf[a] === layerOf[b] || nodeA[a] === nodeA[b] || nodeA[a] === nodeB[b] || nodeB[a] === nodeA[b] || nodeB[a] === nodeB[b];
  const isThrough = new Uint8Array(NL), closed = new Uint8Array(NL), isConn = new Uint8Array(NL);
  const bbox = laneBoxes(lanes);
  for (const l of lanes) {
    isConn[l.id] = l.kind === 'connector' ? 1 : 0;
    isThrough[l.id] = throughSet.has(l.cls) ? 1 : 0;
    closed[l.id] = l.closed ? 1 : 0;
  }

  const badTurn = new Uint8Array(NL); // (kept for route weights; the re-baked network needs no filters)
  // dead ends: lanes that lead to nothing but a turn on the spot. Pickups, vans and trucks do not go in there,
  // they would sweep over the walls beside the turn.
  const deadEnd = new Uint8Array(NL);
  for (let more = true; more;) {
    more = false;
    for (let l = 0; l < NL; l++) if (!deadEnd[l] && lanes[l].next.length && lanes[l].next.every((n) => lanes[n].turn === 'u' || deadEnd[n])) { deadEnd[l] = 1; more = true; }
  }

  // connector conflicts (same node, different source lanes): crossing paths and merges
  const railLane = new Uint8Array(NL);
  for (const c of crossings) if (c.rail && c.road) for (const l of c.lanes) railLane[l] = 1;
  for (const l of lanes) if (l.stop && l.stop.control === 'rail') railLane[l.id] = 1;
  // rail-controlled lanes: how far before the lane's start the reservation crossing begins
  const railPre = new Float32Array(NL);
  for (const l of lanes) {
    if (!l.stop || l.stop.control !== 'rail') continue;
    const c = crossings[l.stop.crossings.find((cc) => crossings[cc]?.rail && crossings[cc]?.road) ?? -1];
    if (!c) continue;
    const ax = c.a[0], az = c.a[1], ex = c.b[0] - ax, ez = c.b[1] - az, LL = Math.hypot(ex, ez) || 1;
    const al = (px, pz) => ((px - ax) * ex + (pz - az) * ez) / LL;
    const a0 = al(l.pts[0], l.pts[1]), a1 = al(l.pts[l.pts.length - 2], l.pts[l.pts.length - 1]);
    railPre[l.id] = Math.max(0.01, (a1 >= a0 ? a0 : LL - a0) + 0.8);
  }
  const { risky, sepSet, confK, confX, confStart, confList, confSA, confSB, confMerge, stopPos, divLen, xwStart, xwS } = prepared;
  const separated = (a, b) => sepSet.size > 0 && sepSet.has(a * NL + b);
  // neighbouring lanes of the same road and direction between the same two nodes (lane changes)
  const leftOf = new Int32Array(NL).fill(-1), rightOf = new Int32Array(NL).fill(-1);
  {
    const key = new Map();
    for (const l of lanes) if (l.kind === 'lane' && l.road >= 0) key.set(`${l.road}:${l.dir}:${l.from}:${l.to}:${l.index}`, l.id);
    for (const l of lanes) {
      if (l.kind !== 'lane' || l.road < 0 || l.length < 40) continue;
      const L = key.get(`${l.road}:${l.dir}:${l.from}:${l.to}:${l.index + 1}`), R = key.get(`${l.road}:${l.dir}:${l.from}:${l.to}:${l.index - 1}`);
      if (L != null && Math.abs(lanes[L].length - l.length) < 0.15 * l.length) leftOf[l.id] = L;
      if (R != null && Math.abs(lanes[R].length - l.length) < 0.15 * l.length) rightOf[l.id] = R;
    }
  }
  // double-parking blocks: the kerb-side travel lane of Comm Ave between junctions
  const dpBlocks = [];
  for (const l of lanes) if (l.kind === 'lane' && l.main && l.index === 0 && l.length >= T.doublePark.minLength && leftOf[l.id] >= 0) dpBlocks.push(l.id);
  const dpTarget = new Uint8Array(NL);
  for (const id of dpBlocks) { const h = Math.imul(id + 7, 2654435761) >>> 0; dpTarget[id] = lanes[id].length > 140 ? T.doublePark.perBlock[1] - ((h >>> 3) % 2) : T.doublePark.perBlock[0] - ((h >>> 5) % 3 === 0 ? 1 : 0); }

  // bus routes: lane -> index along the route
  const routes = net.busRoutes.map((r) => {
    const idx = new Map(); r.lanes.forEach((l, i) => { if (!idx.has(l)) idx.set(l, i); });
    let len = 0; for (const l of r.lanes) len += lanes[l].length;
    return { ...r, idx, len, stopIdx: r.stops.map((s) => idx.get(s.lane) ?? -1) };
  });

  // ---- vehicle state ---------------------------------------------------------------------------
  const alive = new Uint8Array(CAP), act = new Int32Array(CAP), slotOf = new Int32Array(CAP);
  let count = 0;
  const lane = new Int32Array(CAP), s = new Float64Array(CAP), v = new Float32Array(CAP), acc = new Float32Array(CAP);
  const type = new Uint8Array(CAP), color = new Uint8Array(CAP), len = new Float32Array(CAP), wid = new Float32Array(CAP);
  const drv = new Float32Array(CAP), amax = new Float32Array(CAP);
  const path = new Int32Array(CAP * P), plen = new Uint8Array(CAP), hist0 = new Int32Array(CAP), hist1 = new Int32Array(CAP), hist2 = new Int32Array(CAP), hist3 = new Int32Array(CAP); // (the lanes behind: between two junctions there are pieces of three metres, a bus lies over four of them)
  const route = new Int16Array(CAP), busRoute = new Int16Array(CAP), rpos = new Int16Array(CAP), rstop = new Int16Array(CAP), dwell = new Float32Array(CAP);
  const waitLane = new Int32Array(CAP), waitT = new Float32Array(CAP), waitAt = new Float64Array(CAP), commit = new Int32Array(CAP), goLane = new Int32Array(CAP), goExit = new Int32Array(CAP);
  const still = new Float32Array(CAP), reason = new Uint8Array(CAP), brake = new Uint8Array(CAP), near = new Uint8Array(CAP);
  const x = new Float32Array(CAP), z = new Float32Array(CAP), heading = new Float32Array(CAP), fx_ = new Float32Array(CAP), fz_ = new Float32Array(CAP);
  const stuckT = new Float32Array(CAP), odo = new Float32Array(CAP);
  const enterT = new Float64Array(CAP), blockBy = new Int32Array(CAP).fill(-1); let BLK = -1;
  const gapOut = new Float32Array(CAP), nextV = new Float32Array(CAP), serial = new Uint32Array(CAP);
  // liveries (buses), double parking, lane changes, the articulated bus's trailing section
  const band = new Uint8Array(CAP), variant = new Uint8Array(CAP), dpark = new Float32Array(CAP), blink = new Int8Array(CAP); // blink: 1 left, -1 right, for a change of lane
  const latOff = new Float32Array(CAP), lat0 = new Float32Array(CAP); // a lane change: how far beside the new lane his front is, and was at first (m, to the right)
  const held = new Uint8Array(CAP), fit = {}; let holds = 0; // the player has run into it (struck)
  const offOn = new Uint8Array(CAP), offF = new Float32Array(CAP), offR = new Float32Array(CAP), offGo = new Float32Array(CAP), offSpan = new Float32Array(CAP); // ... and afterwards: how far beside its way its front and its rear were when it went on, m it has driven since, on how many it gets back
  const lcGo = new Float32Array(CAP), lcSpan = new Float32Array(CAP), lcTop = new Float32Array(CAP); // lcTop: m/s, no faster on a curve round who stands there (0: a free one, which grows with the speed); m driven since it began; on how many the front gets over
  const lcOn = new Uint8Array(CAP);
  const gLane = new Int32Array(CAP).fill(-1), gRatio = new Float32Array(CAP), lcCool = new Float32Array(CAP);
  const x2 = new Float32Array(CAP), z2 = new Float32Array(CAP), h2 = new Float32Array(CAP);
  const ghostHead = new Int32Array(NL).fill(-1), ghostNext = new Int32Array(CAP), ghostTouched = new Int32Array(CAP);
  let nGhostTouched = 0;
  const gSof = (j) => s[j] * gRatio[j];
  const stuckLog = new Float32Array(64 * 3);
  let lcCount = 0, stepN = 0;
  const lcInto = new Int32Array(NL).fill(-1);
  let serialN = 0, spawned = 0, removedStuck = 0;

  // per-lane occupancy lists (ascending s)
  const laneHead = new Int32Array(NL).fill(-1), nextIn = new Int32Array(CAP), laneCount = new Uint16Array(NL);
  const touched = new Int32Array(CAP); let nTouched = 0;
  // spatial grid of vehicle centres
  const B = net.bounds, CELL = 16;
  const gw = Math.ceil((B.maxX - B.minX) / CELL) + 3, gh = Math.ceil((B.maxZ - B.minZ) / CELL) + 3;
  const cellHead = new Int32Array(gw * gh).fill(-1), cellNext = new Int32Array(CAP), cellOfV = new Int32Array(CAP);
  const cellIdx = (px, pz) => { const i = Math.max(0, Math.min(gw - 1, Math.floor((px - B.minX) / CELL) + 1)); const j = Math.max(0, Math.min(gh - 1, Math.floor((pz - B.minZ) / CELL) + 1)); return j * gw + i; };
  // people from the obstacles list
  const pX = new Float32Array(PCAP), pZ = new Float32Array(PCAP), pR = new Float32Array(PCAP), pVX = new Float32Array(PCAP), pVZ = new Float32Array(PCAP), pY = new Float32Array(PCAP);
  const pSlim = new Float32Array(PCAP), pLX = new Float32Array(PCAP), pLZ = new Float32Array(PCAP); // so much room half a walker takes, or half the width of a cyclist, for a car that creeps past (-1: nobody does that past the player, or who lies there); from a bike's middle to its end
  let pN = 0;
  const pCellHead = new Int32Array(gw * gh).fill(-1), pNext = new Int32Array(PCAP), pCell = new Int32Array(PCAP);

  const tmp = { x: 0, z: 0, heading: 0 }, tmp2 = { x: 0, z: 0, heading: 0 };
  let T_ = 0, FX = 0, FZ = 0, HOURS = 12, env = null;

  // ---- helpers ---------------------------------------------------------------------------------
  function hourly(h) {
    const a = T.hourly, i = Math.floor(h) % 24, f = h - Math.floor(h);
    return a[i] * (1 - f) + a[(i + 1) % 24] * f;
  }
  function densityOf(l) {
    if (closed[l.id] || l.cls === 'busway') return 0;
    const d = (T.density[l.cls] ?? T.density.default) / 1000;
    let k = hourly(HOURS);
    if (l.main) k = Math.max(k, T.mainFloor);
    return d * k * share;
  }
  function pickWeighted(list, wfn) {
    let tot = 0; for (let k = 0; k < list.length; k++) tot += wfn(list[k]);
    if (tot <= 0) return list[Math.floor(rand() * list.length)];
    let r = rand() * tot;
    for (let k = 0; k < list.length; k++) { r -= wfn(list[k]); if (r <= 0) return list[k]; }
    return list[list.length - 1];
  }
  function laneWeight(id) {
    const c = lanes[id];
    if (closed[id] || badTurn[id]) return 0;
    let w = c.kind === 'connector' ? (T.turnWeight[c.turn] ?? 0.5) : 1;
    const tgt = c.kind === 'connector' ? lanes[c.next[0]] : c;
    if (!tgt) return w * 0.01;
    w *= T.classWeight[tgt.cls] ?? T.classWeight.default;
    if (tgt.next.length === 0 && !tgt.isSink) w *= 0.05;
    return w;
  }
  let W_TYPE = 0, W_CAR = 0;
  /** Does way `id` lead i back to a junction he goes through on his path? Then he drives round a block of short lanes to where he
   *  came from: nobody does, and with others on their way in such a ring stands still for good, each waiting for the room of the next. */
  function leadsBack(i, id) {
    const c = lanes[id], n = c.kind === 'connector' ? lanes[c.next[0]] : c; if (!n) return false;
    for (let k = 0, o = i * P; k < plen[i]; k++) { const l = lanes[path[o + k]]; if (l.kind !== 'connector' && l.from === n.to) return true; }
    return false;
  }
  function typedWeight(id) {
    const w = laneWeight(id) * (leadsBack(W_CAR, id) ? 1e-3 : 1) * (W_TYPE >= PICKUP && deadEnd[id] ? 1e-4 : 1), narrow = lanes[id].width < T.wideOnly ? 0 : 1;
    if (W_TYPE >= BUS) return (lanes[id].bus ? 1 : 0.02) * Math.max(0.001, w) * (narrow || 1e-6);
    if (w > 0 && W_CAR >= 0 && roundAgain(W_CAR, id)) return 1e-6;
    return W_TYPE >= 4 ? w * (narrow || 1e-6) : w; // (never 0: if all ways on are narrow, one of them and not a closed one)
  }
  /** Would connector id take vehicle i back to a short piece inside a junction that it has just been on? (At the end of a U-turn both ways on lead back: leadsBack() cannot tell them apart, and two who circled there shut each other in.) */
  function roundAgain(i, id) {
    const to = lanes[id].next[0]; if (to === undefined || lanes[to].length > 15 || stopPos[to] < 0) return false;
    for (let k = Math.max(0, plen[i] - 5), o = i * P; k < plen[i]; k++) if (path[o + k] === to) return true;
    return hist0[i] === to || hist1[i] === to;
  }
  function chooseNext(i, from) {
    const nx = lanes[from].next;
    if (nx.length === 0) return -1;
    if (nx.length === 1) return nx[0];
    W_TYPE = type[i]; W_CAR = i;
    return pickWeighted(nx, typedWeight);
  }
  function extendPath(i) {
    const o = i * P;
    let ahead = lanes[path[o]].length - s[i];
    for (let k = 1; k < plen[i]; k++) ahead += lanes[path[o + k]].length;
    while (plen[i] < P && ahead < LOOK) {
      const last = path[o + plen[i] - 1];
      let nx = -1;
      if (route[i] >= 0) {
        const r = routes[route[i]];
        if (rpos[i] + 1 < r.lanes.length && lanes[last].next.includes(r.lanes[rpos[i] + 1])) { nx = r.lanes[rpos[i] + 1]; rpos[i]++; }
        else route[i] = -1;
      }
      if (nx < 0) {
        nx = chooseNext(i, last);
        // a bus that left its route lane (a lane change) picks it up again where they meet
        if (nx >= 0 && route[i] < 0 && busRoute[i] >= 0) { const ix = routes[busRoute[i]].idx.get(nx); if (ix != null) { route[i] = busRoute[i]; rpos[i] = ix; } }
      }
      if (nx < 0) break;
      path[o + plen[i]++] = nx;
      ahead += lanes[nx].length;
    }
  }
  function shiftPath(i) {
    const o = i * P;
    for (let k = 1; k < plen[i]; k++) path[o + k - 1] = path[o + k];
    plen[i]--;
  }
  /** Point at distance d along vehicle i's path from its front (d may be negative: behind). */
  function pathPoint(i, d, out) {
    const o = i * P;
    let ss = s[i] + d, k = 0;
    if (ss < 0) {
      // behind: the lanes it came from
      let h = hist0[i];
      if (h >= 0) { ss += lanes[h].length; if (ss >= 0) return net.sampleLane(lanes[h], ss, out); h = hist1[i]; if (h >= 0) { ss += lanes[h].length; if (ss >= 0 || hist2[i] < 0) return net.sampleLane(lanes[h], Math.max(0, ss), out); h = hist2[i]; ss += lanes[h].length; if (ss >= 0 || hist3[i] < 0) return net.sampleLane(lanes[h], Math.max(0, ss), out); h = hist3[i]; ss += lanes[h].length; return net.sampleLane(lanes[h], Math.max(0, ss), out); } }
      // no history: extend the first segment straight back
      net.sampleLane(lanes[path[o]], 0, out);
      const dx = -Math.sin(out.heading), dz = -Math.cos(out.heading);
      out.x += dx * ss; out.z += dz * ss;
      return out;
    }
    while (k < plen[i] - 1 && ss > lanes[path[o + k]].length) { ss -= lanes[path[o + k]].length; k++; }
    return net.sampleLane(lanes[path[o + k]], ss, out);
  }
  /** Changing lanes: how far beside the new lane the point `back` metres behind his front is. Front and rear go along the same curve, so he turns and never slides. */
  function beside(i, back) {
    const at = (b) => { const u = Math.min(1, Math.max(0, (lcGo[i] - b) / lcSpan[i])); return lat0[i] * (1 - u * u * (3 - 2 * u)); };
    if (!back) return at(0);
    const f = lcTop[i] ? 1 : lcSpan[i] / Math.max(lcSpan[i], v[i] * 2.6), a = at(0); return a + (at(back) - a) * f; // (faster than when he began: the curve is longer, and flatter)
  }
  const ahead1 = { x: 0, z: 0, heading: 0 }, behind1 = { x: 0, z: 0, heading: 0 };
  /** Point p of vehicle i, `back` metres behind its front, `by` metres beside the lane (the lane's way over 3 m: at a corner of its line p would jump aside otherwise). */
  function shift(p, by, i, back) {
    pathPoint(i, 1.5 - back, ahead1); pathPoint(i, -1.5 - back, behind1); const dx = ahead1.x - behind1.x, dz = ahead1.z - behind1.z, d = Math.sqrt(dx * dx + dz * dz), c = Math.cos(p.heading), n = Math.sin(p.heading);
    if (-dx * n - dz * c > 0.95 * d) { p.x -= dz / d * by; p.z += dx / d * by; } else { p.x += c * by; p.z -= n * by; }
  }
  /** Back into its lane after the player has shoved it aside: front and rear along the same kind of curve, the rear later. */
  const asideBy = (i, back) => { const u = Math.min(1, Math.max(0, (offGo[i] - back) / offSpan[i])); return (back ? offR[i] : offF[i]) * (1 - u * u * (3 - 2 * u)); };
  function askew(p, by) { p.x += Math.cos(p.heading) * by; p.z -= Math.sin(p.heading) * by; } // (in curves too: straight to the side of the lane at this point)
  function place(i) {
    if (held[i]) return; // (src/loose.js says where)
    pathPoint(i, 0, tmp); if (lcOn[i]) shift(tmp, beside(i, 0), i, 0); if (offOn[i]) askew(tmp, asideBy(i, 0)); fx_[i] = tmp.x; fz_[i] = tmp.z;
    const fh = tmp.heading;
    pathPoint(i, -len[i], tmp2); if (lcOn[i]) shift(tmp2, beside(i, len[i]), i, len[i]); if (offOn[i]) askew(tmp2, asideBy(i, len[i]));
    let dx = tmp.x - tmp2.x, dz = tmp.z - tmp2.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.5) { dx = -Math.sin(fh); dz = -Math.cos(fh); x[i] = tmp.x - dx * len[i] / 2; z[i] = tmp.z - dz * len[i] / 2; heading[i] = fh; return; }
    x[i] = (tmp.x + tmp2.x) / 2; z[i] = (tmp.z + tmp2.z) / 2;
    heading[i] = Math.atan2(-dx, -dz); if (offOn[i]) { x[i] = tmp.x - dx / d * len[i] / 2; z[i] = tmp.z - dz / d * len[i] / 2; } // (askew its two ends are not its length apart on the lane)
    if (type[i] === ARTIC) {
      // two sections: the front one ends at the pivot, the trailing one follows the path behind it
      pathPoint(i, -ARTIC_FRONT, tmp2); if (lcOn[i]) shift(tmp2, beside(i, ARTIC_FRONT), i, ARTIC_FRONT);
      const px = tmp2.x, pz = tmp2.z;
      x[i] = (tmp.x + px) / 2; z[i] = (tmp.z + pz) / 2; heading[i] = Math.atan2(-(tmp.x - px), -(tmp.z - pz));
      pathPoint(i, -len[i], tmp); if (lcOn[i]) shift(tmp, beside(i, len[i]), i, len[i]);
      x2[i] = (px + tmp.x) / 2; z2[i] = (pz + tmp.z) / 2; h2[i] = Math.atan2(-(px - tmp.x), -(pz - tmp.z));
    }
  }

  // oriented box overlap (SAT) between vehicle i and a box
  const boxAxes = new Float64Array(8);
  function boxOverlap(ax, az, ah, ahl, ahw, bx, bz, bh, bhl, bhw, margin = 0) {
    const ca = Math.cos(ah), sa = Math.sin(ah), cb = Math.cos(bh), sb = Math.sin(bh);
    const axes = boxAxes;
    axes[0] = -sa; axes[1] = -ca; axes[2] = ca; axes[3] = -sa; axes[4] = -sb; axes[5] = -cb; axes[6] = cb; axes[7] = -sb;
    const dx = bx - ax, dz = bz - az;
    for (let k = 0; k < 8; k += 2) {
      const ux = axes[k], uz = axes[k + 1];
      const ra = Math.abs(ahl * (-sa * ux - ca * uz)) + Math.abs(ahw * (ca * ux - sa * uz));
      const rb = Math.abs(bhl * (-sb * ux - cb * uz)) + Math.abs(bhw * (cb * ux - sb * uz));
      if (Math.abs(dx * ux + dz * uz) > ra + rb + margin) return false;
    }
    return true;
  }

  // ---- spawning --------------------------------------------------------------------------------
  function pickType() {
    let r = rand(), k = 0;
    for (; k < TYPES.length - 1; k++) { r -= TYPES[k].share; if (r <= 0) break; }
    return Math.min(k, BUS - 1);
  }
  function pickPaint(t) {
    const tbl = t === 4 || t === 5 ? PAINT_WORK : PAINT, off = tbl === PAINT_WORK ? WORK_OFF : 0;
    let tot = 0; for (const [, w] of tbl) tot += w;
    let r = rand() * tot;
    for (let k = 0; k < tbl.length; k++) { r -= tbl[k][1]; if (r <= 0) return off + k; }
    return off;
  }
  /** Is there room for a vehicle of length L with its front at (laneId, ss)? */
  function free(laneId, ss, L, W) {
    net.sampleLane(lanes[laneId], ss, tmp);
    const h = tmp.heading, cx = tmp.x + Math.sin(h) * L / 2, cz = tmp.z + Math.cos(h) * L / 2;
    if (ownNear(cx, cz, h, L / 2 + 6, L / 2 + 6)) return false;
    const c = cellIdx(cx, cz);
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const cc = c + dj * gw + di; if (cc < 0 || cc >= cellHead.length) continue;
      for (let j = cellHead[cc]; j >= 0; j = cellNext[j]) {
        if (!sameStorey(lane[j], laneId)) continue;
        if (boxOverlap(cx, cz, h, L / 2 + 2.5, W / 2, x[j], z[j], heading[j], len[j] / 2, wid[j] / 2, 0.15)) return false;
      }
    }
    // also vehicles spawned this step (not in the grid yet): check the lane list
    for (let j = laneHead[laneId]; j >= 0; j = nextIn[j]) if (Math.abs(s[j] - ss) < L + len[j] + 4) return false;
    return true;
  }
  function addToGrid(i) { const c = cellIdx(x[i], z[i]); cellOfV[i] = c; cellNext[i] = cellHead[c]; cellHead[c] = i; }
  function laneInsert(i) {
    const l = lane[i];
    if (laneHead[l] === -1 && laneCount[l] === 0) touched[nTouched++] = l;
    laneCount[l]++;
    let p = -1, q = laneHead[l];
    while (q >= 0 && s[q] < s[i]) { p = q; q = nextIn[q]; }
    nextIn[i] = q; if (p < 0) laneHead[l] = i; else nextIn[p] = i;
  }
  function spawn(laneId, ss, t, routeId, rIdx, speed) {
    if (count >= CAP - 1) return -1;
    if (t >= 4 && t < BUS && lanes[laneId].width < T.wideOnly || t >= PICKUP && t < BUS && deadEnd[laneId]) t = 0;
    const L = TYPES[t].len, W = TYPES[t].wid;
    if (ss < L + 0.5 || ss > lanes[laneId].length - 0.5) return -1;
    if (stopPos[laneId] >= 0 && ss > stopPos[laneId] - 1.5) return -1; // never past a stop line undecided
    if (!free(laneId, ss, L, W)) return -1;
    for (let j = laneHead[laneId]; j >= 0; j = nextIn[j]) if (dpark[j] > 0 && s[j] > ss && s[j] - len[j] - ss < roomFor(L) + 1) return -1; // (so near behind a double-parked one he could not swing out)
    let i = 0; while (alive[i]) i++;
    alive[i] = 1; slotOf[i] = count; act[count++] = i;
    lane[i] = laneId; s[i] = ss; type[i] = t; len[i] = L; wid[i] = W;
    color[i] = pickPaint(t); band[i] = 0; variant[i] = 0;
    if (t >= BUS) {
      const shuttle = routeId >= 0 && routes[routeId].line === 'shuttle';
      if (shuttle && rand() < T.wrapShare) { color[i] = band[i] = WRAP0 + Math.floor(rand() * SHUTTLE_COLORS.wraps.length); }
      else if (shuttle) { color[i] = SH_COLOR; band[i] = SH_BAND; }
      else { color[i] = BUS_COLOR; band[i] = BUS_BAND; }
      variant[i] = shuttle ? 1 : (rand() < T.cngShare ? 0 : 1);
    }
    held[i] = offOn[i] = 0; dpark[i] = 0; blink[i] = 0; letLane[i] = -1; latOff[i] = 0; lat0[i] = 0; lcGo[i] = 0; gLane[i] = -1; lcOn[i] = 0; lcCool[i] = 0;
    drv[i] = TYPES[t].v0 * (0.9 + rand() * 0.18); amax[i] = TYPES[t].amax * (0.85 + rand() * 0.3);
    path[i * P] = laneId; plen[i] = 1; hist0[i] = -1; hist1[i] = -1; hist2[i] = -1; hist3[i] = -1;
    route[i] = routeId; busRoute[i] = routeId; rpos[i] = rIdx; dwell[i] = 0; rstop[i] = -1;
    if (routeId >= 0) {
      const r = routes[routeId];
      rstop[i] = r.stops.length;
      for (let k = 0; k < r.stops.length; k++) if (r.stopIdx[k] > rIdx || (r.stopIdx[k] === rIdx && r.stops[k].s > ss + 1)) { rstop[i] = k; break; }
    }
    waitLane[i] = -1; waitT[i] = 0; commit[i] = -1; enterT[i] = T_; goLane[i] = -1; goExit[i] = -1;
    still[i] = 0; stuckT[i] = 0; odo[i] = 0; reason[i] = 0; brake[i] = 0; acc[i] = 0;
    serial[i] = serialN++;
    extendPath(i);
    const stop = lanes[laneId].stop;
    v[i] = Math.min(speed, lanes[laneId].speed * drv[i]);
    if (stop && stop.s > ss) v[i] = Math.min(v[i], Math.sqrt(2 * T.comfortDecel * (stop.s - ss)) * 0.7);
    place(i); addToGrid(i); laneInsert(i);
    pathLeader(i);
    if (LG < Infinity) v[i] = Math.min(v[i], Math.sqrt(2 * 2.5 * Math.max(0, LG - T.minGap)));
    spawned++;
    return i;
  }
  /** The player has run into vehicle i, who: its serial (STRUCK). It is in nobody's lane then; the others meet it as a car of his (env.own). */
  function struck(i, who, px, pz, h, what) {
    if (!(alive[i] && serial[i] === who)) return; const was = held[i];
    if (what === STRUCK.leaves) { held[i] = 0; holds -= was; remove(i); return; }
    if (what === STRUCK.stands) {
      if (!was) { held[i] = 1; holds++; lcOn[i] = offOn[i] = 0; latOff[i] = lat0[i] = 0; gLane[i] = -1; goLane[i] = waitLane[i] = letLane[i] = -1; blink[i] = dpark[i] = dwell[i] = 0; }
      x[i] = px; z[i] = pz; heading[i] = h; v[i] = acc[i] = 0; brake[i] = 2; reason[i] = R_.struck; blockBy[i] = -1; return;
    }
    if (!was) return; const o = i * P; if (!laneFit(net, path, o, Math.min(plen[i], 2), px, pz, h, len[i], fit)) return; // (two lanes, as many as src/loose.js knows of; it asks again)
    for (let k = 0; k < fit.k; k++) { const old = lane[i]; shiftPath(i); hist3[i] = hist2[i]; hist2[i] = hist1[i]; hist1[i] = hist0[i]; hist0[i] = old; lane[i] = path[o]; if (isConn[lane[i]]) enterT[i] = T_; }
    held[i] = 0; holds--; s[i] = fit.s; v[i] = acc[i] = 0; stuckT[i] = still[i] = odo[i] = 0; brake[i] = 1; reason[i] = 0; extendPath(i);
    // its front lies fit.off beside the lane; its rear where it is turned to
    pathPoint(i, 0, tmp); const a = tmp.heading, X = tmp.x + Math.cos(a) * fit.off, Z = tmp.z - Math.sin(a) * fit.off; pathPoint(i, -len[i], tmp2);
    const b = tmp2.heading, ux = -Math.sin(h), uz = -Math.cos(h), nx = Math.cos(b), nz = -Math.sin(b), cross = nx * uz - nz * ux;
    offF[i] = fit.off; offR[i] = Math.abs(cross) > 0.2 ? ((X - tmp2.x) * uz - (Z - tmp2.z) * ux) / cross : fit.off; offGo[i] = 0; offSpan[i] = Math.min(18, 7 + 4 * Math.max(Math.abs(offF[i]), Math.abs(offR[i]))); offOn[i] = Math.abs(offF[i]) + Math.abs(offR[i]) > 0.02 ? 1 : 0; place(i);
  }
  function remove(i) {
    alive[i] = 0;
    const k = slotOf[i], last = act[--count];
    act[k] = last; slotOf[last] = k;
  }

  // spawn candidates: lanes with part of them inside the radius, with their target counts
  const candLane = new Int32Array(NL), candTarget = new Float32Array(NL), candS0 = new Float32Array(NL), candS1 = new Float32Array(NL), candCum = new Float64Array(NL);
  let nCand = 0, candFX = 1e9, candFZ = 1e9, candHours = -1;
  const routeTarget = new Float32Array(routes.length);
  // the share of the usual traffic (setShare)
  let share = 1, thinAt = 0;
  function setShare(k) {
    if (k === share) return;
    share = k;
    candHours = -1; // the targets again with the next step
  }
  /** Below the full share: while there are too many, one a step goes, where nobody sees it. Whoever is in sight
   *  drives on. (New ones come up to 4 over the target: trySpawn.) */
  function thinOut() {
    if (count <= (nCand ? candCum[nCand - 1] : 0) + 6) return;
    for (let n = 0; n < 8; n++) { // (a few looks a step: visible() is not free)
      const i = act[thinAt++ % count], dx = x[i] - FX, dz = z[i] - FZ, d2 = dx * dx + dz * dz;
      if (held[i] || busRoute[i] >= 0 || dpark[i] > 0 || d2 < T.thinBeyond * T.thinBeyond) continue;
      if (env?.visible && env.visible(x[i], z[i], Math.max(len[i], TURN * Math.hypot(x[i] - FX, z[i] - FZ)))) continue;
      remove(i); return;
    }
  }
  function radiusOf(id) { return isThrough[id] ? T.throughRadius : T.radius; }
  function buildCandidates() {
    nCand = 0;
    const R0 = T.radius, R1 = T.throughRadius;
    for (let id = 0; id < NL; id++) {
      const l = lanes[id];
      if (l.kind !== 'lane' || closed[id]) continue;
      const R = isThrough[id] ? R1 : R0;
      const b = id * 4;
      const dx = Math.max(bbox[b] - FX, 0, FX - bbox[b + 2]), dz = Math.max(bbox[b + 1] - FZ, 0, FZ - bbox[b + 3]);
      if (dx * dx + dz * dz > R * R) continue;
      // the stretch inside the radius
      let s0 = -1, s1 = -1;
      const p = l.pts, c = l.cum;
      for (let k = 0; k < c.length; k++) {
        const ddx = p[2 * k] - FX, ddz = p[2 * k + 1] - FZ;
        if (ddx * ddx + ddz * ddz <= R * R) { if (s0 < 0) s0 = c[k]; s1 = c[k]; }
      }
      if (s0 < 0) { s0 = 0; s1 = l.length; } // passes through between points
      s0 = Math.max(0, s0 - 20); s1 = Math.min(l.length, s1 + 20);
      const dens = densityOf(l);
      if (dens <= 0 || s1 - s0 < 6) continue;
      candLane[nCand] = id; candS0[nCand] = s0; candS1[nCand] = s1;
      candTarget[nCand] = dens * (s1 - s0) * (1 - THIN * l.past / l.length); // fewer on their way in from outside the map: as many drive in as without it
      candCum[nCand] = (nCand ? candCum[nCand - 1] : 0) + candTarget[nCand];
      nCand++;
    }
    // buses: route length inside the radius / spacing
    routes.forEach((r, k) => {
      let L = 0;
      for (const id of r.lanes) { const l = lanes[id], b = id * 4; const cx = (bbox[b] + bbox[b + 2]) / 2 - FX, cz = (bbox[b + 1] + bbox[b + 3]) / 2 - FZ; if (cx * cx + cz * cz < R0 * R0) L += l.length; }
      routeTarget[k] = L / (T.busSpacing[r.line] ?? T.busSpacing.main) * Math.max(0.35, Math.min(1, hourly(HOURS) * 1.4));
    });
    candFX = FX; candFZ = FZ; candHours = HOURS;
  }
  /** Would a new one of length L, his nose at tmp (d from the focus), appear in sight? His middle counts, L / 2 nearer perhaps. */
  const LONGEST = Math.max(...TYPES.slice(0, BUS).map((q) => q.len));
  const inSight = (d, L, margin) => d - L / 2 < T.spawnHidden && !!env?.visible && env.visible(tmp.x, tmp.z, Math.max(margin, TURN * d));
  function trySpawn(warm) {
    if (!nCand) return;
    const r = rand() * candCum[nCand - 1];
    let lo = 0, hi = nCand - 1;
    while (lo < hi) { const m = (lo + hi) >> 1; if (candCum[m] < r) lo = m + 1; else hi = m; }
    const id = candLane[lo], l = lanes[id];
    if (count >= candCum[nCand - 1] + 4) return;
    if (laneCount[id] >= Math.ceil(candTarget[lo] * 1.3)) return;
    const R = radiusOf(id);
    let ss;
    if (!warm && l.isSource && rand() < 0.5) ss = 8 + rand() * 12;
    else ss = candS0[lo] + rand() * (candS1[lo] - candS0[lo]);
    net.sampleLane(l, ss, tmp);
    const dx = tmp.x - FX, dz = tmp.z - FZ, d = Math.hypot(dx, dz);
    if (d > R) return;
    if (!warm) {
      if (d < R * T.spawnInner && !(l.isSource && ss < 25)) return;
      if (inSight(d, LONGEST, 8)) return;
    }
    // speed: free flow, slower close to a stop line
    spawn(id, ss, pickType(), -1, -1, l.speed * 0.8);
  }
  function trySpawnBus(warm) {
    for (let k = 0; k < routes.length; k++) {
      if (routeTarget[k] <= 0) continue;
      let n = 0; for (let q = 0; q < count; q++) if (busRoute[act[q]] === k) n++;
      if (n >= Math.ceil(routeTarget[k] - 0.3)) continue;
      const r = routes[k];
      const bt = r.line === 'shuttle' && rand() < T.articShare ? ARTIC : BUS;
      for (let t = 0; t < 4; t++) { // as many tries as a car has: most of a route lies outside the circle
        const ri = Math.floor(rand() * r.lanes.length), id = r.lanes[ri], l = lanes[id];
        if (l.kind !== 'lane') continue;
        const ss = TYPES[bt].len + 1 + rand() * Math.max(0, l.length - TYPES[bt].len - 3);
        net.sampleLane(l, ss, tmp);
        const d = Math.hypot(tmp.x - FX, tmp.z - FZ);
        if (d > T.radius) continue;
        if (!warm && (d < T.radius * T.spawnInner || inSight(d, TYPES[bt].len, 12))) continue;
        spawn(id, ss, bt, k, ri, l.speed * 0.7);
        break;
      }
    }
  }

  // ---- per-step structures ---------------------------------------------------------------------
  function rebuildLists() {
    for (let k = 0; k < nTouched; k++) { laneHead[touched[k]] = -1; laneCount[touched[k]] = 0; }
    nTouched = 0;
    for (let q = 0; q < count; q++) if (!held[act[q]]) laneInsert(act[q]);
    // vehicles still partly in the lane they are leaving: a ghost entry there (ascending s)
    for (let k = 0; k < nGhostTouched; k++) ghostHead[ghostTouched[k]] = -1;
    nGhostTouched = 0;
    for (let q = 0; q < count; q++) {
      const i = act[q], g = gLane[i];
      if (held[i] || g < 0 || lcGo[i] > (lcSpan[i] + len[i]) * 0.95) continue;
      if (ghostHead[g] === -1) ghostTouched[nGhostTouched++] = g;
      const si = gSof(i);
      let p = -1, c = ghostHead[g];
      while (c >= 0 && gSof(c) < si) { p = c; c = ghostNext[c]; }
      ghostNext[i] = c; if (p < 0) ghostHead[g] = i; else ghostNext[p] = i;
    }
    cellHead.fill(-1);
    for (let q = 0; q < count; q++) if (!held[act[q]]) addToGrid(act[q]);
  }
  function readPeople() {
    for (let k = 0; k < pN; k++) pCellHead[pCell[k]] = -1;
    pN = 0;
    const ob = env?.people;
    if (!ob) return;
    const R = T.detailRadius + 40;
    const n = ob.count, K = ob.kind, X = ob.x, Z = ob.z;
    for (let k = 0; k < n && pN < PCAP; k++) {
      const kd = K[k];
      if (kd > 2) continue; // player 0, person 1, bike 2
      const dx = X[k] - FX, dz = Z[k] - FZ;
      if (dx * dx + dz * dz > R * R) continue;
      pX[pN] = X[k]; pZ[pN] = Z[k]; pR[pN] = ob.r[k]; pVX[pN] = ob.vx[k]; pVZ[pN] = ob.vz[k]; pY[pN] = ob.y ? ob.y[k] : 0;
      const c = cellIdx(X[k], Z[k]); pCell[pN] = c; pNext[pN] = pCellHead[c]; pCellHead[c] = pN;
      const bike = kd === 2 && ob.hl, out = bike ? ob.hl[k] - ob.hw[k] : 0;
      pSlim[pN] = kd === 1 && ob.r[k] < 0.4 ? T.pastPeople : bike && ob.hw[k] < 0.5 ? ob.hw[k] + 0.15 : -1; pLX[pN] = bike ? Math.sin(ob.heading[k]) * out : 0; pLZ[pN] = bike ? Math.cos(ob.heading[k]) * out : 0; pN++;
    }
  }

  // ---- leaders ---------------------------------------------------------------------------------
  let LG = Infinity, LV = 0, LJ = -1;
  function behind(j, l, sI) { const o = j * P; let D = lanes[lane[j]].length - s[j]; for (let k = 1; k < plen[j]; k++) { if (path[o + k] === l) return D + sI; D += lanes[path[o + k]].length; } return Infinity; }
  /** Nearest vehicle ahead along i's path: sets LG (bumper gap), LV (its speed), LJ. */
  let LH = Infinity; // how far he may go at most: LG, but not of one who is still beside him on the way to a merge
  const MERGE = 6;   // m before the merge from which on that counts too
  function pathLeader(i) {
    LG = Infinity; LV = 0; LJ = -1; LH = Infinity;
    const o = i * P;
    // half way through a lane change: what is still ahead in the lane being left
    if (gLane[i] >= 0) {
      const gs = gSof(i), over = Math.abs(lat0[i] - latOff[i]);
      for (let j = laneHead[gLane[i]]; j >= 0; j = nextIn[j]) {
        if (j === i || s[j] <= gs) continue;
        if (over > (wid[i] + wid[j]) / 2 + 0.03) break; // his front is past it
        const g = s[j] - len[j] - gs; if (g < LH) LH = g;
        if (g < LG) { LG = g; LV = v[j]; LJ = j; }
        break;
      }
    }
    let D = -s[i];
    for (let k = 0; k < plen[i] && D < LOOK; k++) {
      const id = path[o + k];
      for (let j = laneHead[id]; j >= 0; j = nextIn[j]) {
        if (j === i || (k === 0 && (s[j] < s[i] || (s[j] === s[i] && j < i)))) continue;
        const g = D + s[j] - len[j];
        if (k > 0 && behind(j, lane[i], s[i]) < g) continue; // a short loop in the path: it is coming up behind
        if (g < LH) LH = g;
        if (g < LG) { LG = g; LV = v[j]; LJ = j; }
        break;
      }
      for (let j = ghostHead[id]; j >= 0; j = ghostNext[j]) {
        const sj = gSof(j);
        if (j === i || (k === 0 && sj <= s[i])) continue;
        const g = D + sj - len[j]; if (g < LH) LH = g;
        if (g < LG) { LG = g; LV = v[j]; LJ = j; }
        break;
      }
      if (k >= 1 && D < 70) {
        const L = lanes[id];
        // merging from another lane into this one: whoever is nearer the merge point goes first
        for (const p of L.prev) {
          if (p === path[o + k - 1]) continue;
          for (let j = laneHead[p]; j >= 0; j = nextIn[j]) {
            if (plen[j] < 2 || path[j * P + 1] !== id) continue;
            const rem = lanes[p].length - s[j];
            if (rem < D || (rem === D && j < i)) { const g = D - rem - len[j], h = Math.max(g, D - MERGE); if (h < LH) LH = h; if (g < LG) { LG = g; LV = v[j]; LJ = j; } } // (still beside him: brake and fall in behind, no dead stop)
          }
          // the way in is short: also who is about to take it, one lane further back
          if (lanes[p].length < 40) for (const p2 of lanes[p].prev) for (let j = laneHead[p2]; j >= 0; j = nextIn[j]) {
            if (j === i || p2 === lane[i] || plen[j] < 3 || path[j * P + 1] !== p || path[j * P + 2] !== id) continue;
            if (stopPos[p2] >= 0 && s[j] < stopPos[p2] + 0.05 && goLane[j] !== p2) continue; // (he waits at his line, maybe for this very one: they would wait for each other for ever)
            const rem = lanes[p].length + lanes[p2].length - s[j];
            if (rem < D || (rem === D && j < i)) { const g = D - rem - len[j], h = Math.max(g, D - MERGE); if (h < LH) LH = h; if (g < LG) { LG = g; LV = v[j]; LJ = j; } }
          }
        }
        // the rear of a vehicle that just turned off onto a sibling lane
        const prevL = lanes[path[o + k - 1]];
        // (until the two lanes have drawn apart: divLen)
        for (const q of prevL.next) {
          if (q === id) continue;
          const dv = divLen[q], Lq = lanes[q].length;
          for (let j = laneHead[q]; j >= 0; j = nextIn[j]) {
            const rp = s[j] - len[j];
            if (rp >= dv) break;
            if (rp < 0 && hist0[j] !== path[o + k - 1]) continue; // out of another lane: its rear is not in front of him (corridor() looks at the bodies)
            if (D + rp < LH) LH = D + rp;
            if (D + rp < LG) { LG = D + rp; LV = 0; LJ = j; }
          }
          for (const q2 of lanes[q].next) for (let j = laneHead[q2]; j >= 0; j = nextIn[j]) { // front past it, rear still on it
            const rp = Lq + s[j] - len[j];
            if (rp >= dv) break;
            if (rp < 0 && hist1[j] !== path[o + k - 1]) continue;
            if (D + rp < LH) LH = D + rp;
            if (D + rp < LG) { LG = D + rp; LV = 0; LJ = j; }
          }
        }
      }
      D += lanes[id].length;
      if (LG < D - 13 && !(k + 1 < plen[i] && lanes[path[o + k + 1]].prev.length > 1)) break; // (a merge ahead can still be nearer)
    }
  }

  // corridor: sampled points ahead along the path against nearby bodies
  const SAMPLES = 24, sX = new Float32Array(SAMPLES), sZ = new Float32Array(SAMPLES), sD = new Float32Array(SAMPLES);
  const nb = new Int32Array(64);
  let CG = Infinity, CV = 0, CKIND = 0, CJ = -1;
  function onPath(i, laneId) { const o = i * P; for (let k = 0; k < plen[i]; k++) if (path[o + k] === laneId) return true; return false; }
  /** a vehicle still in a turn, with its front or (front past the connector) its tail */
  const TAIL_SWING = 0.6; // m: the tail of a bus in a turn swings out into the lane beside; cars stay behind it until it is round
  function turning(j) {
    const l = isConn[lane[j]] ? lane[j] : s[j] < len[j] && hist0[j] >= 0 && isConn[hist0[j]] ? hist0[j] : -1;
    if (l < 0) return false;
    const tn = lanes[l].turn; return tn === 'l' || tn === 'r' || tn === 'u';
  }
  /** Does i, d metres on, at (px, pz), pass below (or above) someone who stands at height y? */
  function passesUnder(i, d, px, pz, y) {
    let q = s[i] + d, k = 0; const o = i * P;
    while (k < plen[i] - 1 && q > lanes[path[o + k]].length) q -= lanes[path[o + k++]].length;
    const l = lanes[path[o + k]], u = l.under;
    if (l.layer <= DEEP) return true;
    if (u) for (let j = 0; j < u.length; j += 2) if (q >= u[j] && q <= u[j + 1]) return true; // the bridge over it is painted on the flat ground: whoever is there is on it
    return !!env?.decks && Math.abs(env.decks.laneY(px, pz, l.layer) - y) > STOREY;
  }
  const inBox = (i) => isConn[lane[i]] === 1 || commit[i] >= 0; // in a junction, or past the point of stopping before it
  function corridor(i, look) {
    CG = Infinity; CV = 0; CKIND = 0; CJ = -1;
    let cg = Infinity, cv = 0, kind = 0, cj = -1; // written back once: a number kept in an outer variable is a new object each time
    const step = 1.5;
    let n = 0;
    for (let d = 0.5; d <= look && n < SAMPLES; d += step) { pathPoint(i, d, tmp); sX[n] = tmp.x; sZ[n] = tmp.z; sD[n] = d; n++; }
    if (!n) return;
    let rr = wid[i] * 0.45;
    for (let k = 0; k < 2 && k < plen[i] && (!k || lanes[lane[i]].length - s[i] < 12); k++) { // (a turn far ahead asks for no room yet)
      const tn = lanes[path[i * P + k]].turn; if (tn === 'l' || tn === 'r' || tn === 'u') { rr = wid[i] * 0.5 + 0.35 + (len[i] > 6 ? 0.4 : 0); break; } }
    const midx = (fx_[i] + sX[n - 1]) / 2, midz = (fz_[i] + sZ[n - 1]) / 2;
    const reach = look / 2 + 10, cr = Math.ceil(reach / CELL);
    const c0 = cellIdx(midx, midz);
    // vehicles
    let nn = 0;
    for (let dj = -cr; dj <= cr; dj++) for (let di = -cr; di <= cr; di++) {
      const cc = c0 + dj * gw + di; if (cc < 0 || cc >= cellHead.length) continue;
      for (let j = cellHead[cc]; j >= 0 && nn < 64; j = cellNext[j]) {
        if (j === i || !sameStorey(lane[i], lane[j]) || onPath(i, lane[j]) || separated(lane[i], lane[j])) continue;
        // a standoff (each in the other's way) that has lasted: one squeezes past, the one who is in the junction before the one at its line (who may not be allowed to go), else the older
        // (still, too: stuckT starts over whenever a light is red for one of them)
        if ((stuckT[i] > T.ghostAfter || stuckT[j] > T.ghostAfter || (blockBy[i] === j && Math.min(still[i], still[j]) > T.ghostAfter)) && blockBy[j] === i && (inBox(i) === inBox(j) ? serial[i] < serial[j] : inBox(i))) continue;
        // sibling-lane rear and merges are handled exactly in pathLeader
        if (plen[j] >= 2 && onPath(i, path[j * P + 1]) && isConn[lane[j]]) continue;
        nb[nn++] = j;
      }
    }
    const creep = stuckT[i] > T.creepAfter && v[i] < 2; // who has stood for a while creeps past someone who stands too: the real outlines count then, not the usual margin
    const room = stuckT[i] > 25 ? 0.12 : 0.25; // m
    passAt = creep ? wid[i] / 2 + T.pastPeople : Infinity;
    for (let q = 0; q < nn; q++) {
      const j = nb[q];
      if (creep && v[j] < 0.05 && still[j] > 2) {
        for (let d = 0.6; d <= Math.min(14, look) && d < cg + 0.6; d += 0.6) {
          pathPoint(i, d, tmp); pathPoint(i, d - len[i], tmp2);
          if (boxOverlap((tmp.x + tmp2.x) / 2, (tmp.z + tmp2.z) / 2, Math.atan2(tmp2.x - tmp.x, tmp2.z - tmp.z), len[i] / 2, wid[i] / 2, x[j], z[j], heading[j], len[j] / 2, wid[j] / 2, room)) { cg = Math.max(0, d - 0.6); cv = 0; kind = 1; cj = j; break; }
        }
        continue;
      }
      const sh = Math.sin(heading[j]), ch = Math.cos(heading[j]), hl = len[j] / 2 + rr, hw = wid[j] / 2 + rr + (len[j] > 8 && turning(j) ? TAIL_SWING : 0);
      for (let k = 0; k < n; k++) {
        if (sD[k] - 1.5 >= cg) break;
        const dx = sX[k] - x[j], dz = sZ[k] - z[j];
        const f = -dx * sh - dz * ch, r = dx * ch - dz * sh;
        if (Math.abs(f) < hl && Math.abs(r) < hw) {
          const g = Math.max(0, sD[k] - step);
          if (g < cg) { cg = g; cv = Math.max(0, v[j] * Math.cos(heading[j] - heading[i])); kind = 1; cj = j; }
          break;
        }
      }
    }
    // long vehicles turning: the body sweeps inside the curve; check the whole body a few metres on
    if ((len[i] > 6 || lanes[lane[i]].width < 2.6) && nn) { // (and on narrow two-way roads, which pinch at the mouths)
      const spare = stuckT[i] > 4 ? 0.03 : 0.15; // m at each side; who has stood behind a hand's breadth for a while creeps through
      for (let d = 1.5; d <= Math.min(12, look) && d < cg + 1.5; d += 1.5) {
        pathPoint(i, d, tmp); pathPoint(i, d - len[i], tmp2);
        const bx = (tmp.x + tmp2.x) / 2, bz = (tmp.z + tmp2.z) / 2, bh = Math.atan2(-(tmp.x - tmp2.x), -(tmp.z - tmp2.z));
        let hit = -1;
        for (let q = 0; q < nn; q++) { const j = nb[q]; if (boxOverlap(bx, bz, bh, len[i] / 2, wid[i] / 2 + spare, x[j], z[j], heading[j], len[j] / 2, wid[j] / 2, spare / 3)) { hit = j; break; } }
        if (hit >= 0) { const g = Math.max(0, d - 1.5); if (g < cg) { cg = g; cv = 0; kind = 1; cj = hit; } break; }
      }
    }
    // trains
    const tr = env?.trains;
    if (tr) for (let q = 0; q < tr.count; q++) {
      const b = tr[q];
      const dxc = b.x - midx, dzc = b.z - midz; if (dxc * dxc + dzc * dzc > (reach + 14) * (reach + 14)) continue;
      const sh = Math.sin(b.heading), ch = Math.cos(b.heading);
      for (let k = 0; k < n; k++) {
        if (sD[k] - 1.5 >= cg) break;
        const dx = sX[k] - b.x, dz = sZ[k] - b.z, f = -dx * sh - dz * ch, r = dx * ch - dz * sh;
        if (Math.abs(f) < b.hl + rr + 1 && Math.abs(r) < b.hw + rr + 0.5) { const g = Math.max(0, sD[k] - 2.5); if (g < cg) { cg = g; cv = 0; kind = 3; } break; }
      }
    }
    // the car the player drives and those he has left somewhere: followed, or waited for, also where it will be when he gets there
    const own = env?.own;
    if (own) for (let q = 0; q < own.n; q++) {
      const ox = own.x[q], oz = own.z[q], far = reach + own.hl[q] + 25; if ((ox - midx) * (ox - midx) + (oz - midz) * (oz - midz) > far * far) continue;
      const sh = Math.sin(own.h[q]), ch = Math.cos(own.h[q]), ov = own.v[q], cos = Math.cos(own.h[q] - heading[i]), hl = own.hl[q] + rr, hw = own.hw[q] + rr, across = Math.abs(cos) < 0.9 && Math.abs(ov) > 1;
      for (let k = 0; k < n; k++) {
        if (sD[k] - step >= cg) break;
        const dx = sX[k] - ox, dz = sZ[k] - oz, f = -dx * sh - dz * ch, r = Math.abs(dx * ch - dz * sh);
        if (r >= hw || !(Math.abs(f) < hl || (across && Math.abs(f - ov * Math.min(2, sD[k] / Math.max(v[i], 3))) < hl))) continue;
        if (passesUnder(i, sD[k], sX[k], sZ[k], own.y[q])) continue;
        cg = Math.max(0, sD[k] - step); cv = across ? 0 : Math.max(0, ov * cos); kind = 4;
        break;
      }
    }
    // people, bikes and the player: where they will be in a moment
    if (pN) {
      // a long one that crawls round a corner: his tail comes over the crossing seconds after his nose, so whoever would meet it is waited for too
      const tail = len[i] > 6 && v[i] < 5 ? Math.min(4, len[i] / Math.max(v[i], 2)) : 0;
      for (let dj = -cr; dj <= cr; dj++) for (let di = -cr; di <= cr; di++) {
        const cc = c0 + dj * gw + di; if (cc < 0 || cc >= pCellHead.length) continue;
        for (let p = pCellHead[cc]; p >= 0; p = pNext[p]) {
          const moving = pVX[p] * pVX[p] + pVZ[p] * pVZ[p] > 0.04;
          const px = pX[p] + pVX[p] * 0.6, pz = pZ[p] + pVZ[p] * 0.6, slim = creep && !moving && pSlim[p] > 0, R = wid[i] / 2 + (slim ? pSlim[p] : pR[p] + (moving ? 0.35 : 0.12));
          for (let k = 0; k < n; k++) {
            if (sD[k] - 1 >= cg) break;
            let dx = sX[k] - px, dz = sZ[k] - pz;
            if (slim && (pLX[p] || pLZ[p])) { const u = Math.max(-1, Math.min(1, (dx * pLX[p] + dz * pLZ[p]) / (pLX[p] * pLX[p] + pLZ[p] * pLZ[p]))); dx -= pLX[p] * u; dz -= pLZ[p] * u; } // (a bike: from the nearest point of it)
            let hit = dx * dx + dz * dz < R * R;
            if (!hit && !slim) { dx = sX[k] - pX[p]; dz = sZ[k] - pZ[p]; hit = dx * dx + dz * dz < R * R; }
            // someone walking toward the path: where they will be when the car gets there
            if (!hit && moving) { const tk = Math.min(2.5, sD[k] / Math.max(v[i], 2)); dx = sX[k] - (pX[p] + pVX[p] * tk); dz = sZ[k] - (pZ[p] + pVZ[p] * tk); hit = dx * dx + dz * dz < R * R;
              const w2 = pVX[p] * pVX[p] + pVZ[p] * pVZ[p], al = pVX[p] * Math.sin(heading[i]) + pVZ[p] * Math.cos(heading[i]);
              if (!hit && tail && al * al < 0.5 * w2) { const u = Math.max(0, Math.min(tail, (dx * pVX[p] + dz * pVZ[p]) / w2)); dx -= pVX[p] * u; dz -= pVZ[p] * u; hit = dx * dx + dz * dz < R * R; } } // (not who goes the same way beside him)
            if (hit && passesUnder(i, sD[k], sX[k], sZ[k], pY[p])) break;
            if (hit) {
              const g = Math.max(0, sD[k] - 1.8);
              if (g < cg) { // a cyclist riding the same way is followed, anyone else is waited for
                const along = -pVX[p] * Math.sin(heading[i]) - pVZ[p] * Math.cos(heading[i]);
                cg = g; cv = along > 2 && along * along > 0.8 * (pVX[p] * pVX[p] + pVZ[p] * pVZ[p]) ? along * 0.9 : 0; kind = 2;
              }
              break;
            }
          }
        }
      }
    }
    CG = cg; CV = cv; CKIND = kind; CJ = cj;
  }

  // ---- stop lines ------------------------------------------------------------------------------
  function sigAt(id) { return signals.laneAt(id, T_); }
  function rankOf(srcLane, conn, st) {
    const stop = lanes[srcLane].stop;
    const turnLow = conn >= 0 && (lanes[conn].turn === 'l' || lanes[conn].turn === 'u');
    if (!stop) return turnLow ? 2 : 3;
    const c = stop.control;
    if (c === 'signal' || c === 'rail' || c === 'priority') {
      if (st === 'r') return -1;
      return turnLow ? 2 : 3;
    }
    if (c === 'yield') return 1;
    return 0;
  }
  /** Where along crosswalk crossId (m from its end a) the lane laneId crosses it, NaN if it does not. */
  const xwAt = new Float32Array(xwS.length / 3).fill(-1e9);
  function crossedAt(laneId, crossId) {
    if (laneId < 0) return NaN;
    for (let q = xwStart[laneId]; q < xwStart[laneId + 1]; q += 3) {
      if (xwS[q + 2] !== crossId) continue;
      const k = q / 3;
      if (xwAt[k] < -1e8) {
        const c = crossings[crossId], ex = c.b[0] - c.a[0], ez = c.b[1] - c.a[1], L = Math.hypot(ex, ez) || 1;
        net.sampleLane(lanes[laneId], (xwS[q] + xwS[q + 1]) / 2, tmp3); xwAt[k] = ((tmp3.x - c.a[0]) * ex + (tmp3.z - c.a[1]) * ez) / L;
      }
      return xwAt[k];
    }
    return NaN;
  }
  const tmp3 = { x: 0, z: 0, heading: 0 };
  const NEARBY = 2.4, COMING = 3.2; // m beside his path, s of walking towards it: who is farther off on the crosswalk does not hold him
  let passAt = Infinity; // m from the middle of his lane: who stands still further off than this is not in the way of the car in hand (corridor)
  function peopleOn(crossId, at, lane = -1) {
    if (!pN) return false;
    const c = crossings[crossId];
    const ax = c.a[0], az = c.a[1], ex = c.b[0] - ax, ez = c.b[1] - az, L = Math.hypot(ex, ez) || 1, ux = ex / L, uz = ez / L;
    const half = c.width / 2 + 0.6;
    const c0 = cellIdx(ax + ex / 2, az + ez / 2), cr = Math.ceil((L / 2 + 4) / CELL);
    for (let dj = -cr; dj <= cr; dj++) for (let di = -cr; di <= cr; di++) {
      const cc = c0 + dj * gw + di; if (cc < 0 || cc >= pCellHead.length) continue;
      for (let p = pCellHead[cc]; p >= 0; p = pNext[p]) {
        const dx = pX[p] - ax, dz = pZ[p] - az;
        const along = dx * ux + dz * uz, across = Math.abs(dx * uz - dz * ux);
        if (across < half && along > -0.8 && along < L + 0.8) {
          // at either kerb: only someone stepping out counts; people standing there waiting (or
          // walking away) do not hold the traffic, or both would wait for ever (corridor() still keeps clear of them)
          if (along < 0.6 || along > L - 0.6) {
            const va = (pVX[p] * ux + pVZ[p] * uz) * (along < 0.6 ? 1 : -1);
            if (va < 0.35) continue;
          }
          if (at === at) { // (not NaN)
            const off = Math.abs(along - at), va = pVX[p] * ux + pVZ[p] * uz;
            if (lane >= 0 && off > Math.min(lanes[lane].width / 2 - 0.5, passAt) && pVX[p] * pVX[p] + pVZ[p] * pVZ[p] < 0.04) continue; // somebody stands beside this lane and waits for it (where there is no island, between two lanes): or both would wait for ever (corridor() still keeps clear of them)
            if (off > NEARBY && ((along - at) * va >= 0 || off > NEARBY + Math.abs(va) * COMING)) continue;
          }
          return true;
        }
      }
    }
    return false;
  }
  function crossingBlocks(crossId, laneId = -1, laneId2 = -1) {
    const c = crossings[crossId];
    if (!c || !c.walk || c.rail) return false;
    const st = signals.crossingAt(crossId, T_);
    if (st === 'stop') return false;
    let at = crossedAt(laneId, crossId); if (at !== at) at = crossedAt((laneId = laneId2), crossId);
    return peopleOn(crossId, at, laneId);
  }
  let EXIT = -1, WHY = 0;
  const apJ = new Int32Array(64), apD = new Float32Array(64);
  let nAp = 0;
  /** Collect vehicles whose path reaches connector c (via lane l) within `depth` lanes back. */
  function approach(l, c, dist, depth) {
    // dist: distance from the start of lane l to the decision point
    for (let jj = laneHead[l]; jj >= 0 && nAp < 64; jj = nextIn[jj]) {
      const o = jj * P;
      let hit = false;
      for (let k = 1; k < plen[jj] && k <= 5; k++) if (path[o + k] === c) { hit = true; break; }
      if (hit) { apJ[nAp] = jj; apD[nAp] = dist - s[jj]; nAp++; }
    }
    if (depth > 0 && dist < 50) for (const p of lanes[l].prev) approach(p, c, dist + lanes[p].length, depth - 1);
  }
  /** May vehicle i pass the stop line at the end of path[k] (D m ahead)? Sets EXIT, WHY. */
  /** Is j next behind i, or does he come to connector c only through the lane i stands in? He cannot be there first, so i need not wait for him. */
  function onlyBehind(j, i, c) {
    const o = j * P, me = lane[i];
    if (plen[j] > 1 && path[o + 1] === me) return true; // (also when i comes round the block to c again: his way looks that far ahead)
    for (let k = 0; k < plen[j]; k++) { const l = path[o + k]; if (l === c) return false; if (l === me) return k > 0 || s[j] < s[i]; }
    return false;
  }
  const roomFrom = new Int32Array(NL).fill(-1), roomAt = new Float64Array(NL); // per short piece behind a light: from which lane somebody waits for room on it, and since when
  /** Has vehicle i stood at the light of lane id for more than a whole turn of it? */
  const isPassedOver = (i, id) => waitLane[i] === id && T_ - waitAt[i] > T.leftPatience;
  /** Is one of `ls` on the way of vehicle i? */
  function goesBy(i, ls) { for (let k = 0, o = i * P; k < plen[i]; k++) if (ls.includes(path[o + k])) return true; return false; }
  /** Conflicting movements for vehicle i leaving lane `id` (decision point D m ahead) by `conn`. */
  function conflictBlock(i, id, conn, sig, D) {
    if (conn < 0 || !isConn[conn]) return false;
      const myRank = rankOf(id, conn, sig), passedOver = myRank === 2 && D < 3 && isPassedOver(i, id);
      for (let q = confStart[conn]; q < confStart[conn + 1]; q++) {
        const c2 = confList[q], merge = confMerge[q];
        const c2s = lanes[c2].source;
        // on the conflicting connector, short of the conflict point
        for (let jj = laneHead[c2]; jj >= 0; jj = nextIn[jj]) {
          if (jj === i || s[jj] - len[jj] > confSB[q] + 1.6 * confK[q] || onlyBehind(jj, i, c2)) continue;
          if (merge) { // a merge: the follower logic handles equals; lower ranks wait for traffic on it
            const r2 = rankOf(c2s, c2, sigAt(c2s));
            if (r2 <= myRank) continue;
          }
          WHY = R_.yield; BLK = jj; return true;
        }
        // ... or already past it with its rear still across the conflict point
        if (!merge) for (const n2 of lanes[c2].next) for (let jj = laneHead[n2]; jj >= 0; jj = nextIn[jj]) {
          if (s[jj] >= len[jj]) break;
          if (lanes[c2].length + s[jj] - len[jj] < confSB[q] + 1.6 * confK[q] && hist0[jj] === c2) { WHY = R_.yield; BLK = jj; return true; }
        }
        if (c2s < 0) continue;
        const sig2 = sigAt(c2s);
        const r2 = rankOf(c2s, c2, sig2);
        const L2 = lanes[c2s], stop2 = stopPos[c2s] >= 0 ? stopPos[c2s] : L2.length;
        if (r2 < 0 || r2 < myRank) {
          // one who turns left across i and was passed over in the whole last green goes before i starts (passedOver, seen from the other side)
          if (r2 === 2 && !merge && D < 3 && v[i] < 0.5 && goLane[i] !== id) for (let j = laneHead[c2s]; j >= 0; j = nextIn[j]) {
            const why = reason[j]; if (stop2 - s[j] < 3 && path[j * P + 1] === c2 && isPassedOver(j, c2s) && (why === R_.none || why === R_.red || why === R_.yield)) { WHY = R_.yield; BLK = j; return true; }
          }
          continue;
        }
        // vehicles heading for c2: on its source lane, or up to two lanes before it
        nAp = 0; approach(c2s, c2, stop2, 3);
        // the first one over there came before him, but his way out is full, and the others stand behind him: between equals who can go goes
        // (not when i needs the same way out, or the two would shut each other in)
        let full = false; if (r2 === myRank && !merge && v[i] < 0.5 && stuckT[i] > 4 && !goesBy(i, lanes[c2].next)) for (let j = laneHead[c2s]; j >= 0 && !full; j = nextIn[j]) full = reason[j] === R_.box && v[j] < 0.5 && commit[j] < 0 && stop2 - s[j] < 3;
        for (let a = 0; a < nAp; a++) {
          const jj = apJ[a], Dj = apD[a];
          if (jj === i || onlyBehind(jj, i, c2)) continue;
          if (stuckT[i] > T.impatient && Dj > 3 * Math.max(v[jj], 1) + 3) continue; // a long wait: only give way to traffic about to arrive
          if (Dj < -0.5) continue;
          if (stuckT[i] > 25 && Dj > 12) continue; // waited long enough: take a shorter gap
          if (passedOver && v[jj] < 0.5 && goLane[jj] !== c2s) continue; // he found no gap in the whole last green: now he goes first, before those across have started (they wait for him, above)
          if (r2 > myRank) {
            if (sig2 === 'y' && v[jj] * v[jj] / 6 < Dj - 0.3) continue; // it will stop
            if (Dj < 3 && v[jj] < 0.5 && commit[jj] < 0 && goLane[jj] !== c2s) {
              // waiting at its own line for something else: only blocks if it could go now
              if (reason[jj] !== R_.none) continue;
            }
            // time to clear the conflict point from here (from standing, at worst)
            const clear = Math.sqrt(2 * (confSA[q] + D + len[i]) / amax[i]) + 1.0;
            if (Dj / Math.max(v[jj], 1.0) < Math.max(T.gapAccept, clear) || Dj < 4) { WHY = R_.yield; BLK = jj; return true; }
          } else if (!merge) {
            // equal rank: first come first served (both waiting at the line: who waited longer)
            const jWait = Dj < 3 && v[jj] < 0.5, iWait = D < 3 && v[i] < 0.5;
            if (full && v[jj] < 0.5 && commit[jj] < 0) continue;
            if (jWait && iWait) {
              if (goLane[jj] === c2s && goLane[i] !== id) { WHY = R_.yield; BLK = jj; return true; } // he is off already
              // (by the moment they came, not by how long they have waited: that is counted up one after the other within a step, and two who came together would each see the other as the first, for ever)
              const aj = waitLane[jj] === c2s ? waitAt[jj] : T_, ai = waitLane[i] === id ? waitAt[i] : T_;
              if (aj < ai || (aj === ai && serial[jj] < serial[i])) { WHY = R_.yield; BLK = jj; return true; }
            } else {
              const zK = 1.6 * confK[q];
              const tI = (D + confSA[q] - zK) / Math.max(v[i], 2), tJ = (Dj + confSB[q] - zK) / Math.max(v[jj], 2);
              if (tJ < 8 && (tJ < tI - 0.2 || (Math.abs(tJ - tI) <= 0.2 && serial[jj] < serial[i]))) { WHY = R_.yield; BLK = jj; return true; }
            }
          }
        }
      }
        return false;
  }
  function mayGo(i, k, D) {
    const o = i * P, id = path[o + k], L = lanes[id], st = L.stop || NO_STOP;
    const conn = k + 1 < plen[i] ? path[o + k + 1] : -1;
    WHY = 0; EXIT = -1;
    const sig = sigAt(id);
    let dilemma = false, yellow = false;
    if (sig === 'r') { WHY = st.control === 'rail' ? R_.rail : R_.red; return false; }
    if (sig === 'y') {
      if (v[i] * v[i] / (2 * 3.0) > D - 0.3 && goLane[i] === id) dilemma = true;
      // a permissive left waiting at the line clears on the yellow
      else if (D < 3 && waitT[i] > 2 && conn >= 0 && (lanes[conn].turn === 'l') && st.control === 'signal') yellow = true;
      else { WHY = R_.red; return false; }
    }
    if (st.control === 'stop' && !(waitLane[i] === id && waitT[i] >= T.stopSignWait)) { WHY = R_.stopsign; return false; }
    // the chain across the junction (connector, then short lanes with their own stops)
    let chain = 0, j = k + 1, overRails = false;
    for (; j < plen[i]; j++) {
      const q = lanes[path[o + j]];
      if (railLane[q.id]) overRails = true;
      if (q.kind === 'connector') { chain += q.length; continue; }
      if (q.length < 15 && stopPos[q.id] >= 0) {
        // a median stop line of another phase (a divided junction): drive up to it and wait
        // there, unless it guards the tracks
        const qs0 = q.stop;
        if (!railLane[q.id] && qs0 && qs0.signal >= 0 && (qs0.signal !== st.signal || qs0.phase !== st.phase)) break;
        if (q.to === L.from) break; // back round the block of short lanes to the junction he came from: that far he need not have room
        if (!dilemma) {
          const s2 = sigAt(q.id), qs = q.stop || NO_STOP;
          if (railLane[q.id] && sigAt(q.id) === 'g' && signals.laneAt(q.id, T_ + (D + chain) / Math.max(v[i], 2.5) + 2) !== 'g') { WHY = R_.rail; return false; }
          if (s2 === 'r' || (s2 === 'y' && !yellow)) { WHY = qs.control === 'rail' ? R_.rail : R_.red; return false; }
          for (const c of qs.crossings) if (crossingBlocks(c, q.id, j + 1 < plen[i] ? path[o + j + 1] : -1)) { WHY = R_.ped; return false; }
          if (j + 1 < plen[i] && conflictBlock(i, q.id, path[o + j + 1], s2, D + chain + stopPos[q.id])) return false;
        }
        chain += q.length; continue;
      }
      break;
    }
    EXIT = j < plen[i] ? path[o + j] : -1;
    if (dilemma) return true;
    // the box: room to leave the junction
    const room = LG - (D + chain);
    const impatient = stuckT[i] > 25;
    // (a leader that is under way and still gaining speed is leaving, not stopping in the way:
    // waiting for it to reach 3 m/s or clear the whole chain made a queue at a green light
    // discharge one car every six or seven seconds. Not across the tracks: if the leader stops
    // again, the one behind it is left standing on the rails.)
    // (nor into a short piece before the next light, where he will stand again: the one behind would be left across the junction)
    const again = EXIT >= 0 && lanes[EXIT].length < 80 && stopPos[EXIT] >= 0 && (LV < 2 || sigAt(EXIT) !== 'g' || signals.laneAt(EXIT, T_ + 6) !== 'g');
    const leaving = T.boxLeaving && !overRails && !again && LJ >= 0 && v[LJ] > 0.8 && acc[LJ] > 0.2 && (reason[LJ] === R_.none || reason[LJ] === R_.lead);
    if (again) { // what is on that piece already, or on its way there, has to fit in front of him
      let taken = 0;
      for (let j = laneHead[EXIT]; j >= 0; j = nextIn[j]) if (j !== i && s[j] <= stopPos[EXIT] + 0.1) { taken += len[j] + T.minGap; BLK = j; }
      for (const p of lanes[EXIT].prev) for (let j = laneHead[p]; j >= 0; j = nextIn[j]) if (j !== i && isConn[p]) { taken += len[j] + T.minGap; BLK = j; }
      // whoever has stood at his light for a whole turn because the others fill this piece every time gets the next room on it
      const since = waitLane[i] === id ? T_ - waitAt[i] : 0;
      if (taken > 0 && stopPos[EXIT] - taken < len[i] + 0.3) { if (D < 3 && since > T.roomPatience) { roomFrom[EXIT] = id; roomAt[EXIT] = T_; } WHY = R_.box; return false; }
      if (roomFrom[EXIT] >= 0 && roomFrom[EXIT] !== id && T_ - roomAt[EXIT] < T.roomHeld && since < T.roomPatience) { WHY = R_.box; return false; }
      BLK = -1;
    }
    if (LG < Infinity && room < len[i] + 1.0 && LV < 3 && !leaving && !(LJ >= 0 && onlyBehind(LJ, i, -1)) && !(impatient && room > len[i] + 0.2)) { WHY = R_.box; BLK = LJ; return false; }
    // people on the crosswalks this movement crosses
    for (const c of st.crossings) if (crossingBlocks(c, id, conn)) { WHY = R_.ped; return false; }
    if (conn >= 0) for (const c of st.yieldCrossings) if (crossings[c].lanes.includes(conn) && crossingBlocks(c, conn, k + 2 < plen[i] ? path[o + k + 2] : -1)) { WHY = R_.ped; return false; }
    if (conflictBlock(i, id, conn, sig, D)) return false;
    if (EXIT >= 0 && roomFrom[EXIT] === id && D < 3) roomFrom[EXIT] = -1; // (the one at the line goes: not for one behind him who would fit in)
    return true;
  }

  // ---- the step ----------------------------------------------------------------------------------
  function idm(vi, v0, gap, vl, s0, a, b) {
    let r = a * (1 - Math.pow(vi / Math.max(v0, 0.1), 4));
    if (gap < Infinity) {
      const ss = s0 + Math.max(0, vi * T.timeGap + vi * (vi - vl) / (2 * Math.sqrt(a * b)));
      r -= a * (ss / Math.max(gap, 0.05)) ** 2;
    }
    return r;
  }
  /** How far behind somebody who stands there for a while a vehicle of length L stops: so that it can swing out. */
  const roomFor = (L) => T.laneChange.stand + (L > 6 ? 0.8 : 0.65) * L;
  /** To a stop `room` metres behind who stands there, g metres ahead. (Not idm() with so wide a gap: it brakes to miss him, not to stand
   *  there, and rolls on into the room. Buses ended 11 m behind a double-parked car, where they need 12 to swing out, and the whole street stood behind them.) */
  const keepOff = (i, v0, g, room) => (g > room ? idm(v[i], v0, g - room + 0.35, 0, 0.3, amax[i], T.comfortDecel) : Math.min(-T.comfortDecel, idm(v[i], v0, g, 0, T.minGap, amax[i], T.comfortDecel)));
  let ownGap = Infinity; // m to a car of the player's that stands before the vehicle that is thinking
  /** Does a car of the player's stand (or drive) at (px, pz), or so near before or behind it along h that nobody fits in? */
  function ownNear(px, pz, h, ahead, behindIt) {
    const own = env?.own; if (!own) return false;
    const sn = Math.sin(h), cs = Math.cos(h);
    for (let q = 0; q < own.n; q++) { const dx = own.x[q] - px, dz = own.z[q] - pz, f = -dx * sn - dz * cs; if (Math.abs(dx * cs - dz * sn) < own.hw[q] + 1.3 && f < ahead + own.hl[q] && f > -behindIt - own.hl[q]) return true; }
    return false;
  }
  /** Double-parked, a bus at its stop, or behind one of those for long. */
  const standsLong = (j) => dpark[j] > 0 || (type[j] >= BUS && dwell[j] > 0) || (stuckT[j] > 20 && reason[j] === R_.dwell);
  function think(i, dt) {
    if (held[i]) return;
    const o = i * P;
    const cur = lanes[lane[i]];
    if (dpark[i] > 0) { // double-parked, hazards on; drives off when the time is up
      dpark[i] -= dt; acc[i] = -9; gapOut[i] = 0; reason[i] = R_.dwell; blockBy[i] = -1;
      if (dpark[i] <= 0) dpark[i] = 0;
      return;
    }
    if (lcCool[i] > 0) lcCool[i] -= dt;
    pathLeader(i);
    blockBy[i] = LJ; BLK = -1;
    let gapMin = LH, a, why = LG < 60 ? R_.lead : R_.none;
    // desired speed with the speed limits ahead
    let v0 = cur.speed * drv[i];
    if (lcOn[i] && lcTop[i]) v0 = Math.min(v0, lcTop[i]);
    if (offOn[i]) v0 = Math.min(v0, 5);
    let D = cur.length - s[i];
    for (let k = 1; k < plen[i] && D < 80; k++) {
      const vl = lanes[path[o + k]].speed * drv[i];
      v0 = Math.min(v0, Math.sqrt(vl * vl + 2 * 1.6 * D));
      D += lanes[path[o + k]].length;
    }
    let roomy = lcOn[i] ? 0 : roomFor(len[i]); // behind one who stands there for a while: so that he can pull out
    { const l = LJ >= 0 && LG < 60 ? lane[LJ] : lane[i]; if ((leftOf[l] < 0 && rightOf[l] < 0) || (l !== lane[i] && s[LJ] - len[LJ] - roomy < len[i] + 1)) roomy = 0; } // (asked of the lane where that one stands: he may still be on the one before)
    a = roomy && LJ >= 0 && standsLong(LJ) ? keepOff(i, v0, LG, roomy) : idm(v[i], v0, LG, LV, lcOn[i] ? 0.3 : T.minGap, amax[i], T.comfortDecel);
    if (roomy) for (let j = laneHead[lane[i]]; j >= 0; j = nextIn[j]) { // (nor does he follow one who swings out right up to who stands there)
      const g = s[j] - len[j] - s[i]; if (s[j] <= s[i] || j === i) continue; if (g > 45) break;
      if (j !== LJ && standsLong(j)) { const as = keepOff(i, v0, g, roomy); if (as < a) { a = as; blockBy[i] = j; } break; }
    }
    if (!lcOn[i]) a = letsIn(i, v0, a, dt);
    ownGap = Infinity;
    // corridor near the focus
    const dfx = x[i] - FX, dfz = z[i] - FZ;
    near[i] = dfx * dfx + dfz * dfz < T.detailRadius * T.detailRadius ? 1 : 0;
    let watch = near[i] || stuckT[i] > 20 || wid[i] > 2.2 || cur.width < 2.6 ? 1 : 0;
    if (!watch) {
      // always in and near junctions, and on lanes that meet others without a node
      if (isConn[lane[i]] || (plen[i] > 1 && isConn[path[o + 1]] && cur.length - s[i] < 25)) watch = 1;
      else for (let k = 0; k < plen[i] && k < 3; k++) if (risky[path[o + k]]) { watch = 1; break; }
    }
    if (watch) {
      corridor(i, Math.min(34, 7 + v[i] * v[i] / (2 * T.comfortDecel) + v[i] * 1.2));
      if (CG < Infinity) {
        const ac = CKIND === 4 && CV < 0.5 && roomy ? keepOff(i, v0, CG, roomy) : idm(v[i], v0, CG, CV, CKIND === 2 ? 1.0 : 1.2, amax[i], T.comfortDecel);
        if (ac < a) { a = ac; why = CKIND === 2 ? R_.ped : R_.corridor; blockBy[i] = CKIND === 1 ? CJ : -2 - CKIND; }
        gapMin = Math.min(gapMin, CG + 0.3);
        if (CKIND === 4 && CV < 0.5) ownGap = CG;
      }
    }
    // inside junctions: whoever entered a crossing connector first goes first; the others hold
    // short of the conflict point (also when committed)
    // (not on or at the tracks: clear them first, the corridor still keeps it from hitting anyone)
    let onTracks = railLane[lane[i]] === 1;
    if (!onTracks && plen[i] > 1 && railPre[path[o + 1]] > 0 && cur.length - s[i] < railPre[path[o + 1]]) onTracks = true;
    D = onTracks ? 1e9 : -s[i];
    for (let k = 0; k < plen[i] && k < 3 && D < 40; k++) {
      const c = path[o + k];
      if (isConn[c]) {
        for (let q = confStart[c]; q < confStart[c + 1]; q++) {
          if (confMerge[q]) continue;
          const c2 = confList[q];
          const K = confK[q];
          const hold = D + confSA[q] - 1.6 * K;
          if (hold < -0.5 || stuckT[i] > 30) continue; // in the conflict zone already, or waited long enough: the corridor still keeps it clear
          for (let jj = laneHead[c2]; jj >= 0; jj = nextIn[jj]) {
            if (jj === i || s[jj] - len[jj] > confSB[q] + 1.6 * K) continue; // cleared it
            const inZone = s[jj] > confSB[q] - (1.6 + wid[i] / 2) * K;
            const first = k > 0 || enterT[jj] < enterT[i] - 1e-6 || (enterT[jj] <= enterT[i] + 1e-6 && serial[jj] < serial[i]);
            if (!(first || inZone)) continue;
            const g = Math.max(0, hold - (wid[jj] / 2 + 0.6) * K - (len[jj] > 6 ? 1.6 : 0));
            const ac = idm(v[i], v0, g, 0, 0.3, amax[i], T.comfortDecel);
            if (ac < a) { a = ac; why = R_.yield; blockBy[i] = jj; }
            gapMin = Math.min(gapMin, g + 0.2);
          }
          for (const n2 of lanes[c2].next) for (let jj = laneHead[n2]; jj >= 0; jj = nextIn[jj]) {
            if (s[jj] >= len[jj]) break;
            if (hist0[jj] !== c2 || lanes[c2].length + s[jj] - len[jj] > confSB[q] + 1.6 * K) continue;
            const g = Math.max(0, hold - (wid[jj] / 2 + 0.6) * K);
            const ac = idm(v[i], v0, g, 0, 0.3, amax[i], T.comfortDecel);
            if (ac < a) { a = ac; why = R_.yield; blockBy[i] = jj; }
            gapMin = Math.min(gapMin, g + 0.2);
          }
        }
      }
      D += lanes[c].length;
    }
    // crosswalk bands on the path (from the geometry, whatever the network lists for the stop
    // lines): give way to people on them, and do not roll onto one unless there is room past it
    {
      let Dx = -s[i];
      const reachX = Math.max(25, v[i] * v[i] / (2 * T.comfortDecel) + 10);
      for (let k = 0; k < plen[i] && k < 4 && Dx < reachX; k++) {
        const id = path[o + k];
        for (let q = xwStart[id]; q < xwStart[id + 1]; q += 3) {
          const a0 = Dx + xwS[q], a1 = Dx + xwS[q + 1];
          if (a0 < 0.3) continue; // already on it (or past): carry on
          let hold = LG < 40 && LG < a1 + len[i] + 1 && LV < 2; // the queue would leave us standing on it
          let ped = false;
          if (!hold && pN && a0 < reachX && v[i] * v[i] / (2 * 7.5) < a0 + 0.2 && crossingBlocks(xwS[q + 2], id)) hold = ped = true;
          if (hold) {
            const g = a0 - 0.3;
            const ax = idm(v[i], v0, g, 0, 0.3, amax[i], T.comfortDecel);
            if (ax < a) { a = ax; why = ped ? R_.ped : R_.lead; }
            gapMin = Math.min(gapMin, g + 0.2);
          }
        }
        Dx += lanes[id].length;
      }
    }
    // stop lines ahead
    let commitIdx = -1;
    if (commit[i] >= 0) for (let k = 0; k < plen[i]; k++) if (path[o + k] === commit[i]) { commitIdx = k; break; }
    if (commit[i] >= 0 && commitIdx < 0) commit[i] = -1;
    D = -s[i];
    for (let k = 0; k < plen[i] && D < 110; k++) {
      const L = lanes[path[o + k]];
      if (k < commitIdx && railPre[L.id] > 0 && k > 0) {
        // committed toward the tracks but the train hold is coming: wait short of the reservation
        // crossing if that can still be done comfortably (the rail stop lines are drawn on it)
        const Dh = D - railPre[L.id];
        const sg = sigAt(L.id);
        if ((sg === 'r' || sg === 'y') && Dh > -0.05 && v[i] * v[i] / (2 * 4) < Dh) {
          const as = idm(v[i], v0, Math.max(0, Dh - T.stopGap), 0, 0.25, amax[i], T.comfortDecel);
          if (as < a) { a = as; why = R_.rail; }
          gapMin = Math.min(gapMin, Math.max(0, Dh));
          break;
        }
      }
      if (stopPos[L.id] >= 0 && k < commitIdx && D + stopPos[L.id] >= -0.05 && !railLane[L.id]) {
        // committed through a divided junction, but its median stop line turned red: wait there
        // if that can be done comfortably (never on the tracks)
        const Ds = D + stopPos[L.id];
        if (sigAt(L.id) === 'r' && v[i] * v[i] / (2 * 3.5) < Ds - 0.2) {
          const as = idm(v[i], v0, Math.max(0, Ds - T.stopGap), 0, 0.25, amax[i], T.comfortDecel);
          if (as < a) { a = as; why = R_.red; }
          gapMin = Math.min(gapMin, Math.max(0, Ds));
          break;
        }
      }
      if (stopPos[L.id] >= 0 && k >= commitIdx) {
        const Ds = D + stopPos[L.id];
        if (Ds >= -0.05) {
          if (Ds < 6 + v[i] * v[i] / (2 * T.comfortDecel) + v[i] * 2.5 || Ds < 45) {
            const go = mayGo(i, k, Ds);
            if (go) { goLane[i] = L.id; goExit[i] = EXIT; }
            // he had his turn and cannot stop any more: on he goes (corridor() still stops him for what is in his way)
            else if (goLane[i] === L.id && WHY !== R_.rail && v[i] > 1.2 && v[i] * v[i] / (2 * T.maxDecel) > Ds - 0.15) { /* as decided */ }
            else {
              if (goLane[i] === L.id) goLane[i] = -1;
              const g = Math.max(0, Ds - T.stopGap);
              const as = idm(v[i], v0, g, 0, 0.25, amax[i], T.comfortDecel);
              if (as < a) { a = as; why = WHY; blockBy[i] = BLK; }
              gapMin = Math.min(gapMin, Math.max(0, Ds));
              // stop sign / waiting at the line bookkeeping
              if (Ds < 3.5 && v[i] < 0.4) { if (waitLane[i] !== L.id) { waitLane[i] = L.id; waitT[i] = 0; waitAt[i] = T_; } waitT[i] += dt; }
              break;
            }
            if (Ds < 3.5 && v[i] < 0.4) { if (waitLane[i] !== L.id) { waitLane[i] = L.id; waitT[i] = 0; waitAt[i] = T_; } waitT[i] += dt; }
            // a second line close behind this one, and red: he sees that one too (or he finds it under his wheels)
            for (let k2 = k + 1, D2 = D + L.length; k2 < plen[i] && D2 < 45; k2++) {
              const M = lanes[path[o + k2]], sp = stopPos[M.id];
              if (sp >= 0) {
                if (sigAt(M.id) === 'r' && D2 + sp > 0) { const as = idm(v[i], v0, Math.max(0, D2 + sp - T.stopGap), 0, 0.25, amax[i], T.comfortDecel); if (as < a) { a = as; why = R_.red; } }
                break;
              }
              D2 += M.length;
            }
          }
          break;
        }
      }
      D += L.length;
    }
    // bus stops
    // (also with a change of lane still ahead, when the route is out of the path for a moment)
    if (type[i] >= BUS && busRoute[i] >= 0 && rstop[i] >= 0 && rstop[i] < routes[busRoute[i]].stops.length) {
      const st = routes[busRoute[i]].stops[rstop[i]];
      let Db = -s[i], found = false;
      for (let k = 0; k < plen[i]; k++) { if (path[o + k] === st.lane) { Db += st.s; found = true; break; } Db += lanes[path[o + k]].length; }
      if (found) {
        if (Db < -1.5) rstop[i]++;
        else if (dwell[i] > 0) {
          dwell[i] -= dt; a = Math.min(a, -3); why = R_.dwell; gapMin = 0;
          if (dwell[i] <= 0) { dwell[i] = 0; rstop[i]++; }
        } else if (Db < 0.8 && v[i] < 0.3) {
          dwell[i] = T.busDwell[0] + rand() * (T.busDwell[1] - T.busDwell[0]); why = R_.dwell; gapMin = 0;
        } else {
          const ab = idm(v[i], v0, Math.max(0, Db), 0, 0.2, amax[i], T.comfortDecel);
          if (ab < a) { a = ab; why = R_.dwell; }
          gapMin = Math.min(gapMin, Math.max(0, Db + 0.3));
        }
      } else if (route[i] >= 0 && routes[route[i]].stopIdx[rstop[i]] >= 0 && routes[route[i]].stopIdx[rstop[i]] < rpos[i] - plen[i] + 1) rstop[i]++;
    }
    acc[i] = Math.max(-T.maxDecel, Math.min(amax[i], a));
    gapOut[i] = gapMin;
    reason[i] = why;
    if (lcCool[i] <= 0 && !lcOn[i] && !offOn[i] && !isConn[lane[i]] && (leftOf[lane[i]] >= 0 || rightOf[lane[i]] >= 0)) considerLaneChange(i);
  }

  // ---- lane changes ----------------------------------------------------------------------------
  // The zip: who stands behind somebody who stands there for long, and finds no gap beside him, asks to be let in (askBy, per lane he wants
  // to get into), and the first one on that lane who can still stop without trouble holds back behind him; each lets in one a lane.
  const askBy = new Int32Array(NL).fill(-1), askAt = new Float64Array(NL), askS = new Float32Array(NL), letLane = new Int32Array(CAP), letWho = new Int32Array(CAP), letT = new Float32Array(CAP);
  function asks(i, l2, sT) {
    const q = askBy[l2]; if (q >= 0 && q !== i && T_ - askAt[l2] < 0.7 && askS[l2] > sT) return; // (the foremost first)
    askBy[l2] = i; askAt[l2] = T_; askS[l2] = sT;
  }
  /** Vehicle i holds back for somebody who wants to get into its lane: the acceleration, at most a. */
  function letsIn(i, v0, a, dt) {
    const o = i * P; let D = -s[i];
    for (let k = 0; k < plen[i] && k < 3 && D < 45; k++) {
      const l = path[o + k], j = askBy[l];
      if (j >= 0 && j !== i && T_ - askAt[l] < 0.7 && T_ >= askAt[l] && alive[j] && !lcOn[j]) {
        const rear = D + askS[l] - len[j], room = T.laneChange.minGapBehind + 0.6, mine = letLane[i] === l && letWho[i] === serial[j];
        if (!mine && (letLane[i] === l || rear - room < v[i] * v[i] / (2 * T.comfortDecel) || rear > 40 || (LJ >= 0 && LG + len[LJ] < rear))) return a; // he has let one in, is too near already, or another one is between them
        if (!mine) { letLane[i] = l; letWho[i] = serial[j]; letT[i] = 0; }
        if (rear < 1 || (letT[i] += dt) > T.laneChange.letIn) return a;
        const as = keepOff(i, v0, rear, room); if (as < a) { blockBy[i] = j; return as; }
        return a;
      }
      D += lanes[l].length;
    }
    return a;
  }
  /** Room for vehicle i at sT in lane l2 (and on the lanes leading into it)? */
  function roomIn(i, l2, sT) {
    const LC = T.laneChange;
    const ahead = Math.max(LC.minGapAhead, v[i] * 0.7), rear = sT - len[i];
    for (let pass = 0; pass < 2; pass++) {
      for (let j = pass ? ghostHead[l2] : laneHead[l2]; j >= 0; j = pass ? ghostNext[j] : nextIn[j]) {
        if (j === i) continue;
        const sj = pass ? gSof(j) : s[j];
        if (sj >= sT) { if (sj - len[j] - sT < ahead) return false; }
        else if (rear - sj < Math.max(LC.minGapBehind, v[j] * 1.4 + (v[j] - v[i]) * 1.2)) return false;
      }
    }
    for (const p of lanes[l2].prev) for (let j = laneHead[p]; j >= 0; j = nextIn[j]) {
      const gap = rear + lanes[p].length - s[j];
      if (gap < Math.max(LC.minGapBehind, v[j] * 1.4 + (v[j] - v[i]) * 1.2)) return false;
    }
    return true;
  }
  /** First vehicle ahead of sT in lane l2: sets LG2 / LJ2. */
  let LG2 = Infinity, LJ2 = -1;
  function leaderIn(l2, sT) {
    LG2 = Infinity; LJ2 = -1;
    for (let j = laneHead[l2]; j >= 0; j = nextIn[j]) if (s[j] > sT) { LG2 = s[j] - len[j] - sT; LJ2 = j; return; }
  }
  /** On a curve of `span` metres, `by` metres over: is a vehicle of length L all of `need` metres over wherever it is beside who stands `gap` metres ahead? (The side of a long one cuts in behind its front.) */
  function getsPast(span, L, by, gap, need) {
    const over = (at) => { const u = Math.min(1, Math.max(0, at / span)); return by * u * u * (3 - 2 * u); };
    for (let d = 0; d <= L; d += 0.5) { const front = over(gap + d), rear = over(gap + d - L); if (front + (rear - front) * d / L < need) return false; }
    return true;
  }
  function considerLaneChange(i) {
    const LC = T.laneChange, l = lane[i], L1 = lanes[l]; blink[i] = 0;
    const toStop = (stopPos[l] >= 0 ? stopPos[l] : L1.length) - s[i];
    const stands = LJ >= 0 && LG < 45 && standsLong(LJ), obstacle = stands || ownGap < 30;
    if (toStop < (obstacle ? 14 : LC.endClear) + Math.max(v[i], 6) * LC.duration) return; // finish the move well before the junction
    const slow = !obstacle && LJ >= 0 && LG < 25 && LV < 2 && L1.speed * drv[i] > 6 && toStop > 70 && reason[i] === R_.lead;
    // a bus: over to the lane its route goes on in; off its route, back towards the kerb
    let want = -1;
    if (type[i] >= BUS && busRoute[i] >= 0) { const r = routes[busRoute[i]], ix = r.idx.get(l), n2 = ix == null ? -1 : r.lanes[ix + 1] ?? -1; if (ix == null) want = rightOf[l]; else if (n2 >= 0 && (n2 === leftOf[l] || n2 === rightOf[l])) want = n2; }
    else if (type[i] >= BUS) want = rightOf[l];
    const keepRight = !obstacle && !slow && want >= 0;
    if (!obstacle && !slow && !keepRight) return;
    const full = Math.max(len[i] > 6 ? LC.spanLong : LC.span, v[i] * 2.6); let gap = ownGap, broad = 2; // whom he has to get out from behind: m to him, and his width
    if ((stands || slow) && LG < gap) { gap = LG; broad = wid[LJ]; }
    if (keepRight && LJ >= 0 && LG + LV * LV / 4 < gap) { gap = LG + LV * LV / 4; broad = wid[LJ]; } // (should that one stop now: or a bus is caught behind him with half its length over)
    for (let j = laneHead[l]; j >= 0; j = nextIn[j]) if (s[j] > s[i] && standsLong(j)) { const g = s[j] - len[j] - s[i]; if (g < gap && g < 45) { gap = g; broad = wid[j]; } break; } // (also behind those who drive before him)
    const keen = still[i] > 8, tight = (keen ? 5 : LC.tight) + (len[i] > 6 ? 2 : 0); // (who has stood there for a while turns the wheel as far as it goes)
    if (gap < (keen ? 4 : LC.room)) return; // too near to turn out: he waits
    if (toStop < full + len[i]) return;
    lcCool[i] = 0.4 + (serial[i] % 5) * 0.05; // look again in a moment, not every step
    for (let side = 0; side < 2; side++) {
      const l2 = keepRight ? (side ? -1 : want) : (side ? rightOf[l] : leftOf[l]);
      if (l2 < 0 || lanes[l2].layer !== L1.layer || lcInto[l2] === stepN || lcInto[l] === stepN) continue;
      // the same place on the other lane: not by the share of its length alone, or the car would leap a metre or two on a bend
      net.sampleLane(L1, s[i], tmp);
      let sT = s[i] * (lanes[l2].length / L1.length);
      for (let n = 0; n < 3; n++) { net.sampleLane(lanes[l2], sT, tmp2); sT += -(tmp.x - tmp2.x) * Math.sin(tmp2.heading) - (tmp.z - tmp2.z) * Math.cos(tmp2.heading); }
      if (sT > lanes[l2].length - 1) continue;
      const ratio = sT / Math.max(0.01, s[i]);
      if (sT < len[i] + 0.5) continue;
      leaderIn(l2, sT);
      if (LJ2 >= 0 && LG2 < 45 && (dpark[LJ2] > 0 || (type[LJ2] >= BUS && dwell[LJ2] > 0))) continue; // no better there
      if (slow && LG2 < LG + LC.queueGain) continue;
      if (keepRight && LG2 < 12 || keepRight && LJ2 >= 0 && LG2 + v[LJ2] * v[LJ2] / 4 < full + len[i] + 1) continue; // (should the one ahead stop now, he still gets over whole: half way he would hold up both lanes until the next green)
      net.sampleLane(lanes[l2], sT, tmp2);
      const rx = Math.cos(tmp2.heading), rz = -Math.sin(tmp2.heading);
      const by = Math.abs((tmp.x - tmp2.x) * rx + (tmp.z - tmp2.z) * rz); let span = full;
      if (gap < 45) { while (span && !getsPast(span, len[i], by, gap - (keen ? 0.4 : 0.8), (wid[i] + broad) / 2 + (keen ? 0.05 : 0.12))) span = span > tight ? Math.max(tight, span - 1.5) : 0; if (!span) continue; }
      if (obstacle && !blink[i]) blink[i] = side ? -1 : 1;
      if (ownNear(tmp2.x, tmp2.z, tmp2.heading, 14, len[i] + 8)) continue;
      if (!roomIn(i, l2, sT)) { if (obstacle) asks(i, l2, sT); continue; }
      // go: the vehicle belongs to the new lane now and drives over to it
      lat0[i] = latOff[i] = (tmp.x - tmp2.x) * rx + (tmp.z - tmp2.z) * rz; blink[i] = lat0[i] > 0 ? 1 : -1;
      lcGo[i] = 0; lcSpan[i] = span; lcTop[i] = gap < 45 ? Math.max(2, span * 0.4) : 0; gLane[i] = l; lcOn[i] = 1; gRatio[i] = 1 / ratio;
      lane[i] = l2; s[i] = sT; path[i * P] = l2; plen[i] = 1;
      if (busRoute[i] >= 0) { const ix = routes[busRoute[i]].idx.get(l2); if (ix != null) { route[i] = busRoute[i]; rpos[i] = ix; } else route[i] = -1; } // (else re-joined in extendPath where the route continues)
      extendPath(i);
      commit[i] = -1; goLane[i] = -1; waitLane[i] = -1; lcCool[i] = LC.cooldown + LC.duration;
      lcInto[l2] = stepN; lcInto[l] = stepN; // one change per lane per step (the lists are rebuilt next step)
      lcCount++;
      return;
    }
  }
  function move(i, dt) {
    if (held[i]) return;
    if (dpark[i] > 0) { v[i] = 0; brake[i] = 2; still[i] += dt; return; }
    let vn = Math.max(0, v[i] + acc[i] * dt);
    let ds = (v[i] + vn) / 2 * dt;
    const lim = Math.max(0, gapOut[i] - 0.05);
    if (ds > lim) { ds = lim; vn = Math.min(vn, ds / dt); }
    brake[i] = (acc[i] < -0.9 || (vn < 0.3 && reason[i] !== R_.none) ? 1 : 0) | (!blink[i] || isConn[lane[i]] ? 0 : blink[i] > 0 ? 4 : 8);
    const prevS = s[i];
    v[i] = vn; s[i] += ds;
    // passing a stop line that was cleared: commit through the junction chain
    const sp = stopPos[lane[i]];
    if (sp >= 0 && prevS < sp && s[i] >= sp && goLane[i] === lane[i]) commit[i] = goExit[i] >= 0 ? goExit[i] : -1;
    while (s[i] >= lanes[lane[i]].length) {
      const old = lane[i];
      if (plen[i] < 2) extendPath(i);
      if (plen[i] < 2) { remove(i); return; } // the end of a sink
      s[i] -= lanes[old].length;
      shiftPath(i);
      if (lcOn[i]) { // still sliding across: the ghost moves on to the matching neighbour of the new lane
        const nl = path[i * P], nb2 = lat0[i] > 0 ? rightOf[nl] : leftOf[nl];
        gLane[i] = nb2; gRatio[i] = nb2 >= 0 ? lanes[nb2].length / lanes[nl].length : 1;
      } else gLane[i] = -1;
      hist3[i] = hist2[i]; hist2[i] = hist1[i]; hist1[i] = hist0[i]; hist0[i] = old;
      lane[i] = path[i * P];
      if (isConn[lane[i]]) enterT[i] = T_;
      if (commit[i] === lane[i]) commit[i] = -1;
      const sp2 = stopPos[lane[i]];
      if (sp2 >= 0 && s[i] >= sp2 && goLane[i] === lane[i]) commit[i] = goExit[i];
    }
    extendPath(i);
    if (lcOn[i]) {
      lcGo[i] += ds * (lcTop[i] ? 1 : lcSpan[i] / Math.max(lcSpan[i], vn * 2.6)) * (gLane[i] >= 0 ? 1 : 1.4); // (by the metres he drives: who stands stays where he is; no ghost to cover him any more: a little quicker)
      latOff[i] = beside(i, 0);
      if (lcGo[i] >= lcSpan[i] + len[i]) { gLane[i] = -1; lcOn[i] = 0; latOff[i] = lat0[i] = 0; blink[i] = 0; }
    }
    if (offOn[i] && (offGo[i] += ds) >= offSpan[i] + len[i]) offOn[i] = 0;
    if (vn < 0.1) still[i] += dt; else still[i] = 0;
    odo[i] += ds;
    if (odo[i] > 3) { odo[i] = 0; stuckT[i] = 0; } else stuckT[i] += dt;
  }

  /** Is i (or the vehicle at the head of the queue it waits in) held by a red light, a train hold,
   *  a bus stop or a double-parked vehicle, or already moving off? Then its wait is legitimate, however long. */
  function waitingLegally(i) {
    let j = i;
    for (let n = 0; n < 40; n++) {
      const r = reason[j];
      if (r === R_.red || r === R_.rail || r === R_.dwell || r === R_.stopsign || r === R_.ped) return true;
      if (r === R_.none && v[j] > 0) return true; // the light has just turned, the first of them pulls away: it takes a third of a second to pass 0.5 m/s
      const b = blockBy[j];
      if (b < 0 || b === i || !alive[b]) return false;
      if ((r === R_.lead || r === R_.box) && (v[b] > 0.5 || still[b] < 5)) return true; // a queue that is moving off ahead of him, or moved up just now
      j = b;
    }
    return false;
  }
  function cleanup(warm) {
    for (let q = count - 1; q >= 0; q--) {
      const i = act[q]; if (held[i]) continue;
      const dx = x[i] - FX, dz = z[i] - FZ, d = Math.hypot(dx, dz);
      const R = radiusOf(lane[i]) + T.keepMargin;
      const hidden = warm || !env?.visible || d > 420 || !env.visible(x[i], z[i], Math.max(len[i], TURN * d));
      if (d > R && hidden) { remove(i); continue; }
      const legal = waitingLegally(i);
      if (legal) stuckT[i] = Math.min(stuckT[i], T.stuckRemove - 20); // (he gets the time to drive off when his light turns green)
      if (!legal && stuckT[i] > T.stuckRemove && (hidden || d > 330)) {
        const r = (removedStuck % 64) * 3; stuckLog[r] = lane[i]; stuckLog[r + 1] = reason[i]; stuckLog[r + 2] = s[i];
        remove(i); removedStuck++;
      }
    }
    if (share < 1) thinOut();
  }

  /** Keep one or two double-parked vehicles per Comm Ave block by day (new ones out of sight). */
  const dpCount = new Uint8Array(NL);
  function tryDoublePark(warm) {
    const DP = T.doublePark;
    if (HOURS < DP.hours[0] || HOURS > DP.hours[1]) return;
    for (const id of dpBlocks) dpCount[id] = 0;
    for (let q = 0; q < count; q++) {
      const i = act[q]; if (!(dpark[i] > 0)) continue; dpCount[lane[i]]++; if (stepN % 15 || dpark[i] <= DP.away) continue;
      let n = 0, longest = 0; for (let j = laneHead[lane[i]]; j >= 0 && s[j] < s[i]; j = nextIn[j]) if (still[j] > 8 && reason[j] !== R_.red && !(dpark[j] > 0)) { n++; longest = Math.max(longest, still[j]); } // (the lanes' lists are in order)
      if (n >= DP.line || longest > DP.patience) dpark[i] = DP.away;
    }
    for (const id of dpBlocks) {
      if (dpCount[id] >= dpTarget[id]) continue;
      const l = lanes[id], b = id * 4;
      const cx = Math.max(bbox[b] - FX, 0, FX - bbox[b + 2]), cz = Math.max(bbox[b + 1] - FZ, 0, FZ - bbox[b + 3]);
      if (cx * cx + cz * cz > T.radius * T.radius) continue;
      if (!warm && rand() > 0.02) continue; // not all at once
      const end = (stopPos[id] >= 0 ? stopPos[id] : l.length) - DP.endClear;
      const ss = DP.startClear + rand() * (end - DP.startClear);
      if (end < DP.startClear) continue;
      let clear = true;
      for (const r of routes) for (const st of r.stops) if (st.lane === id && Math.abs(st.s - ss) < DP.busStopClear) clear = false;
      for (let j = laneHead[id]; j >= 0; j = nextIn[j]) if (s[j] > ss - 26 && s[j] < ss + 1) clear = false; // (who comes behind him must have room to swing out)
      if (!clear) continue;
      net.sampleLane(l, ss, tmp);
      const d = Math.hypot(tmp.x - FX, tmp.z - FZ);
      if (!warm && inSight(d, LONGEST, 8)) continue;
      let tt = 0, tot = 0; for (const [, w] of DP.types) tot += w;
      let r = rand() * tot; for (const [k, w] of DP.types) { r -= w; if (r <= 0) { tt = k; break; } }
      const i = spawn(id, ss, tt, -1, -1, 0);
      if (i >= 0) { dpark[i] = DP.stay[0] + rand() * (DP.stay[1] - DP.stay[0]); v[i] = 0; brake[i] = 2; }
    }
  }

  function step(dt, t, fx, fz, hours, e, warm = false) {
    T_ = t; FX = fx; FZ = fz; HOURS = hours; env = e;
    if (Math.hypot(FX - candFX, FZ - candFZ) > 25 || Math.abs(HOURS - candHours) > 0.05) buildCandidates();
    if (dt <= 0) return;
    stepN++;
    rebuildLists();
    readPeople();
    for (let q = 0; q < count; q++) think(act[q], dt);
    for (let q = count - 1; q >= 0; q--) move(act[q], dt);
    for (let q = 0; q < count; q++) place(act[q]);
    cleanup(warm);
    rebuildLists();
    const tries = warm ? 30 : 4;
    for (let k = 0; k < tries; k++) trySpawn(warm);
    trySpawnBus(warm);
    tryDoublePark(warm);
  }

  /** Warm start: fill the streets around the focus and settle them against the signals. */
  function reset(t, fx, fz, hours, e, settle = T.warmSeconds) {
    rand = mulberry(hashStr(`${seed}:${Math.floor(t)}:${Math.round(fx)}:${Math.round(fz)}`));
    for (let q = 0; q < count; q++) alive[act[q]] = 0;
    count = 0; spawned = 0; removedStuck = 0; roomFrom.fill(-1); holds = 0; held.fill(0);
    FX = fx; FZ = fz; HOURS = hours; env = e; T_ = t - settle;
    buildCandidates();
    rebuildLists();
    // fill every candidate lane to its target, evenly spaced with jitter
    for (let c = 0; c < nCand; c++) {
      const id = candLane[c], l = lanes[id];
      const n = Math.floor(candTarget[c] + rand());
      const span = candS1[c] - candS0[c];
      for (let k = 0; k < n; k++) {
        const ss = candS0[c] + (k + 0.2 + rand() * 0.6) * span / n;
        net.sampleLane(l, ss, tmp);
        if (Math.hypot(tmp.x - fx, tmp.z - fz) > radiusOf(id)) continue;
        spawn(id, ss, pickType(), -1, -1, l.speed * 0.7);
      }
    }
    for (let k = 0; k < 6; k++) trySpawnBus(true);
    tryDoublePark(true);
    // settle: drive the last `settle` seconds of signal history
    const h = 0.25;
    for (let tt = t - settle; tt < t - 1e-6; tt += h) step(h, tt, fx, fz, hours, { people: null, trains: e?.trains ?? null, own: e?.own ?? null, visible: null }, true);
    T_ = t;
  }

  return {
    TYPES, PALETTE, routes,
    get count() { return count; }, act,
    x, z, heading, speed: v, x2, z2, h2, band, variant, dpark, blink, latOff, gLane, get laneChanges() { return lcCount; }, layerOf, blockBy, stuckT, gap: gapOut, path, plen, P, type, color, brake, len, wid, dwell, reason, still, lane, s, near, alive, accel: acc, serial,
    struck, held, offOn, get holds() { return holds; },
    reset, step, trainBoxes, setShare, get share() { return share; },
    get spawned() { return spawned; }, get removedStuck() { return removedStuck; },
    closed, badTurn, risky, separated, stopPos, stuckLog, waitingLegally,
    explain(i) {
      pathLeader(i);
      const o = i * P; let D = -s[i]; const out = { path: Array.from(path.subarray(o, o + plen[i])), commit: commit[i], LG, LJ };
      for (let k = 0; k < plen[i]; k++) { const L = lanes[path[o + k]]; if (stopPos[L.id] >= 0 && D + stopPos[L.id] >= -0.05) { out.stopLane = L.id; out.D = D + stopPos[L.id]; out.go = mayGo(i, k, D + stopPos[L.id]); out.why = WHY; out.BLK = BLK; out.exit = EXIT; out.blk = BLK; break; } D += L.length; }
      return out;
    },
    crosswalksOn: (id) => Array.from(xwS.slice(xwStart[id], xwStart[id + 1])),
    conflicts: (id) => { const r = []; for (let q = confStart[id]; q < confStart[id + 1]; q++) r.push([confList[q], +confSA[q].toFixed(1), +confSB[q].toFixed(1), confMerge[q]]); return r; },
  };
}
