// Where every B branch train is at a given moment. Pure: no three.js, no DOM, no clock of its
// own, so a server can run the same function and every client agrees.
//
//   trainsAt(seconds) -> [{ id, dir, s, v, dwelling, stop }]
//
// `seconds` is any clock value, normally Unix time in seconds (Date.now() / 1000); two callers
// with the same value get the same answer. `s` is chainage along the line's centre line
// (src/transit-data.js): metres west of the tunnel portal mouth, negative inside the tunnel.
// dir +1: outbound (westbound, s increasing, north track); dir -1: inbound (eastbound, south
// track). `s` is the middle of the train.
//
// Service: a train every `headway` seconds each way. Outbound trains come out of the tunnel at
// cruise speed, stop at each stop, and run off the west edge of the map; inbound trains come in
// from the west edge at cruise speed, stop at each stop and run into the tunnel. Between stops a
// train accelerates at `accel` to `cruise` (or as fast as the distance allows), then brakes at
// `decel` to stop exactly at the platform middle, and waits `dwell` seconds. Through every
// crossing and along the full length of every platform (B_BRANCH_LINE.slow, widened by half a
// train so the whole train is slow while any part of it is inside) it runs at no more than
// `slow` (NTSB RIR-22-15: 25 mph line speed, 10 mph through intersections, walkways and
// platforms).

// [s0, s1]: the crossing gaps and the platforms, east to west (layout.slow)
const SLOW_ZONES = [
  [110, 167.4], [169.4, 173.7], [179.1, 188.9], [192.5, 196.7], [422.4, 426.6], [436.4, 442.9],
  [448.4, 452.6], [454.6, 534.1], [542, 546.2], [550.7, 555.9], [667.6, 672.1], [677.3, 687.1],
  [694.2, 698.4], [700.4, 774.5], [910.9, 916], [922.6, 933.9], [1030.6, 1034.8], [1041, 1052],
  [1063.3, 1067.5], [1283.7, 1287.9], [1328.5, 1397.1], [1434.8, 1439], [1444.4, 1454.2], [1458, 1462.2],
  [1644.7, 1648.9], [1651.7, 1661.6], [1672.5, 1682.3], [1687.5, 1691.7], [1759.5, 1828.1], [1893.1, 1897.3],
  [1902.1, 1911.9], [1913.9, 1918.1], [2175.5, 2194.1], [2196.2, 2210.7], [2215.7, 2223.6], [2225.6, 2262.3],
];

const CRUISE = 11.2, BEYOND = 760; // m/s; m that trains run on beyond the point 60 m past the map's edge

/**
 * The line as the schedule sees it: chainages of the stopping points (platform middles), of
 * where trains appear and disappear, and of the restricted-speed zones (crossings and platforms,
 * src/transit-data.js slowZones). Measured from ground.json by src/transit-data.js;
 * tools/test_transit.mjs fails if these drift from what buildTransitLayout() computes.
 */
export const B_BRANCH_LINE = Object.freeze({
  length: 2264.3,                      // portal mouth to the west map edge
  enter: -150,                         // trains appear / vanish here, deep in the tunnel
  exit: 2264.3 + 60 + BEYOND,          // ... and here, past the west map edge, where they are too small to see
  stops: Object.freeze([
    Object.freeze({ id: 'blandford', s: 138.7 }),
    Object.freeze({ id: 'bu-east', s: 494.3 }),
    Object.freeze({ id: 'bu-central', s: 737.5 }),
    Object.freeze({ id: 'amory', s: 1362.8 }),
    Object.freeze({ id: 'babcock', s: 1793.8 }),
    Object.freeze({ id: 'packards', s: 2244.0 }),
  ]),
  slow: Object.freeze(SLOW_ZONES.map((z) => Object.freeze(z))),
});

export const SERVICE = Object.freeze({
  headway: 480,       // s between trains, each way (8 min, the weekday peak; 8-12 min otherwise)
  cruise: CRUISE,     // m/s (25 mph) between stops
  slow: 4.5,          // m/s (10 mph) through crossings and along platforms
  trainHalf: 23.4,    // half a two-car train (src/transit.js TRAIN_LENGTH / 2)
  accel: 1,           // m/s^2
  decel: 1,           // m/s^2
  dwell: 20,          // s at each stop
  outboundPhase: 0,   // an outbound train leaves `enter` when (t - phase) is a multiple of headway
  inboundPhase: 240 - BEYOND / CRUISE, // inbound trains pass a point 60 m past the map's edge half a headway later: how far out they appear changes nothing on the map
});

const PLAN_STEP = 0.5; // m: the speed profile is worked out on this grid

/**
 * A trip as a list of pieces of constant acceleration along the distance travelled from its
 * start: { t0, d0, v0, a, dur, stop? }. Starts and ends at cruise speed (or the restricted speed
 * if it starts or ends in a slow zone).
 * @param {number[]} stopDist distances from the start to each stopping point, ascending
 * @param {number} total distance from the start to the end
 * @param {number[][]} slow [d0, d1] distances from the start where the train must not exceed svc.slow
 */
export function planTrip(stopDist, total, svc = SERVICE, slow = []) {
  const { cruise: vmax, accel: a, decel: b, dwell } = svc;
  const vSlow = svc.slow ?? vmax;
  // grid nodes: every PLAN_STEP, plus the stops and the zone ends exactly
  const set = new Set();
  for (let d = 0; d < total; d += PLAN_STEP) set.add(d);
  set.add(total);
  for (const d of stopDist) set.add(d);
  for (const [z0, z1] of slow) { if (z0 > 0 && z0 < total) set.add(z0); if (z1 > 0 && z1 < total) set.add(z1); }
  const node = [...set].sort((p, q) => p - q);
  const n = node.length;
  const cap = new Float64Array(n).fill(vmax);
  const isStop = new Int32Array(n).fill(-1);
  for (let i = 0, z = 0; i < n; i++) {
    while (z < slow.length && slow[z][1] < node[i]) z++;
    for (let k = z; k < slow.length && slow[k][0] <= node[i]; k++) if (node[i] <= slow[k][1]) { cap[i] = Math.min(cap[i], vSlow); break; }
  }
  stopDist.forEach((d, k) => { const i = node.indexOf(d); cap[i] = 0; isStop[i] = k; });
  // fastest profile under the caps: accelerate forward, brake backward
  const v = Float64Array.from(cap);
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * a * (node[i] - node[i - 1])));
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * b * (node[i + 1] - node[i])));
  // pieces of constant acceleration between nodes (exact for v^2 linear in distance), merged
  const pieces = [];
  let t = 0;
  for (let i = 1; i < n; i++) {
    const dx = node[i] - node[i - 1], v0 = v[i - 1], v1 = v[i];
    const acc = (v1 * v1 - v0 * v0) / (2 * dx), dur = (2 * dx) / (v0 + v1);
    const last = pieces[pieces.length - 1];
    if (last && last.stop == null && Math.abs(last.a - acc) < 1e-9) last.dur += dur;
    else pieces.push({ t0: t, d0: node[i - 1], v0, a: acc, dur });
    t += dur;
    if (isStop[i] >= 0) { pieces.push({ t0: t, d0: node[i], v0: 0, a: 0, dur: dwell, stop: isStop[i] }); t += dwell; }
  }
  return { pieces, duration: t, total };
}

function evalTrip(trip, tau) {
  const ps = trip.pieces;
  let lo = 0, hi = ps.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ps[mid].t0 <= tau) lo = mid; else hi = mid - 1; }
  const p = ps[lo];
  const dt = Math.min(p.dur, Math.max(0, tau - p.t0));
  return { d: p.d0 + p.v0 * dt + 0.5 * p.a * dt * dt, v: p.v0 + p.a * dt, stop: p.stop ?? null, u: tau - p.t0 };
}

const cache = new WeakMap();
function trips(line, svc) {
  let byLine = cache.get(line);
  if (!byLine) cache.set(line, (byLine = new WeakMap()));
  let tr = byLine.get(svc);
  if (!tr) {
    const total = line.exit - line.enter;
    const sOut = line.stops.map((st) => st.s - line.enter);
    const sIn = line.stops.map((st) => line.exit - st.s).reverse();
    const pad = svc.trainHalf ?? 0;
    const zOut = (line.slow ?? []).map(([a, b]) => [a - pad - line.enter, b + pad - line.enter]);
    const zIn = (line.slow ?? []).map(([a, b]) => [line.exit - b - pad, line.exit - a + pad]).reverse();
    tr = { out: planTrip(sOut, total, svc, zOut), in: planTrip(sIn, total, svc, zIn) };
    byLine.set(svc, tr);
  }
  return tr;
}

/**
 * Every train on the line at clock value `t` (seconds).
 * @returns {{ id: string, dir: 1|-1, s: number, v: number, dwelling: boolean, stop: string|null }[]}
 */
export function trainsAt(t, line = B_BRANCH_LINE, svc = SERVICE) {
  const tr = trips(line, svc);
  const out = [];
  for (const [dir, trip, phase] of [[1, tr.out, svc.outboundPhase], [-1, tr.in, svc.inboundPhase]]) {
    const H = svc.headway;
    const nLast = Math.floor((t - phase) / H);
    const nFirst = Math.ceil((t - phase - trip.duration) / H);
    for (let n = nFirst; n <= nLast; n++) {
      const tau = t - (phase + n * H);
      if (tau < 0 || tau > trip.duration) continue;
      const e = evalTrip(trip, tau);
      const stops = dir === 1 ? line.stops : [...line.stops].reverse();
      out.push({
        id: `${dir === 1 ? 'out' : 'in'}-${n}`,
        dir,
        s: dir === 1 ? line.enter + e.d : line.exit - e.d,
        v: e.v,
        dwelling: e.stop !== null,
        stop: e.stop !== null ? stops[e.stop].id : null,
        n, u: e.stop !== null ? e.u : -1, // the number of the trip; seconds since it stopped, or -1
      });
    }
  }
  return out;
}

/** An empty answer for placeOf(). */
export const createPlace = () => ({ dir: 1, n: 0, on: false, s: 0.5, v: 0.5, stop: -1, next: -1, u: 0.5 });
/**
 * One train at clock value t, without a new object: trip n of direction dir into `out`: on: is it on its way?, s, v as in trainsAt();
 * stop: where it stands, next: where it stops next (numbers in line.stops, -1: nowhere); u: seconds since it stopped, or -1.
 */
export function placeOf(dir, n, t, out, line = B_BRANCH_LINE, svc = SERVICE) {
  const tr = trips(line, svc), trip = dir === 1 ? tr.out : tr.in, ps = trip.pieces, tau = t - ((dir === 1 ? svc.outboundPhase : svc.inboundPhase) + n * svc.headway), many = line.stops.length;
  let lo = 0, hi = ps.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ps[mid].t0 <= tau) lo = mid; else hi = mid - 1; }
  const p = ps[lo], dt = Math.min(p.dur, Math.max(0, tau - p.t0)), d = p.d0 + p.v0 * dt + 0.5 * p.a * dt * dt;
  out.dir = dir; out.n = n; out.on = tau >= 0 && tau <= trip.duration; out.s = dir === 1 ? line.enter + d : line.exit - d; out.v = p.v0 + p.a * dt;
  const stops = (k) => (dir === 1 ? k : many - 1 - k), at = p.stop ?? -1; let next = -1;
  for (let i = lo + 1; i < ps.length && next < 0; i++) if (ps[i].stop != null) next = stops(ps[i].stop);
  out.stop = at < 0 ? -1 : stops(at); out.next = next; out.u = at < 0 ? -1 : tau - p.t0;
  return out;
}
/** The first moment from t on at which a train of direction dir passes chainage s; out: which one, n. */
export function whenAt(dir, s, t, out = {}, line = B_BRANCH_LINE, svc = SERVICE) {
  const q = createPlace(), phase = dir === 1 ? svc.outboundPhase : svc.inboundPhase, most = stopTimes(line, svc)[dir === 1 ? 'outbound' : 'inbound'].duration;
  for (let n = Math.floor((t - phase - most) / svc.headway); ; n++) {
    let a = phase + n * svc.headway, b = a + most; placeOf(dir, n, Math.max(a, t), q, line, svc);
    if (b < t || (q.s - s) * dir > 0) continue; // it is past it
    a = Math.max(a, t); for (let k = 0; k < 60; k++) { const m = (a + b) / 2; if ((placeOf(dir, n, m, q, line, svc).s - s) * dir >= 0) b = m; else a = m; }
    out.n = n; out.t = b; return out;
  }
}

/** Arrival and departure times (seconds after a trip starts) at each stop, for each direction. */
export function stopTimes(line = B_BRANCH_LINE, svc = SERVICE) {
  const tr = trips(line, svc);
  const list = (trip, stops, phase) => trip.pieces.filter((p) => p.stop != null).map((p) => ({
    id: stops[p.stop].id, arrive: p.t0, depart: p.t0 + p.dur, phase,
  }));
  return {
    outbound: { duration: tr.out.duration, stops: list(tr.out, line.stops, svc.outboundPhase) },
    inbound: { duration: tr.in.duration, stops: list(tr.in, [...line.stops].reverse(), svc.inboundPhase) },
  };
}
