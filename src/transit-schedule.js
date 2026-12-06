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
// `decel` to stop exactly at the platform middle, and waits `dwell` seconds.

/**
 * The line as the schedule sees it: chainages of the stopping points (platform middles) and of
 * where trains appear and disappear. Measured from ground.json by src/transit-data.js;
 * tools/test_transit.mjs fails if these drift from what buildTransitLayout() computes.
 */
export const B_BRANCH_LINE = Object.freeze({
  length: 2264.3,                      // portal mouth to the west map edge
  enter: -150,                         // trains appear / vanish here, deep in the tunnel
  exit: 2264.3 + 60,                   // ... and here, past the west map edge
  stops: Object.freeze([
    Object.freeze({ id: 'blandford', s: 138.7 }),
    Object.freeze({ id: 'bu-east', s: 485.6 }),
    Object.freeze({ id: 'bu-central', s: 731.4 }),
    Object.freeze({ id: 'amory', s: 1362.8 }),
    Object.freeze({ id: 'babcock', s: 1793.8 }),
  ]),
});

export const SERVICE = Object.freeze({
  headway: 360,       // s between trains, each way
  cruise: 9,          // m/s
  accel: 1,           // m/s^2
  decel: 1,           // m/s^2
  dwell: 20,          // s at each stop
  outboundPhase: 0,   // an outbound train leaves `enter` when (t - phase) is a multiple of headway
  inboundPhase: 180,  // inbound trains leave `exit` half a headway later
});

/**
 * A trip as a list of pieces of constant acceleration along the distance travelled from its
 * start: { t0, d0, v0, a, dur, stop? }. Starts and ends at cruise speed.
 * @param {number[]} stopDist distances from the start to each stopping point, ascending
 * @param {number} total distance from the start to the end
 */
export function planTrip(stopDist, total, svc = SERVICE) {
  const { cruise: vmax, accel: a, decel: b, dwell } = svc;
  const pieces = [];
  let t = 0, d = 0, v = vmax;
  const push = (acc, dur, extra) => {
    if (dur <= 0) return;
    pieces.push({ t0: t, d0: d, v0: v, a: acc, dur, ...extra });
    d += v * dur + 0.5 * acc * dur * dur;
    v += acc * dur;
    t += dur;
  };
  stopDist.forEach((target, i) => {
    const dist = target - d;
    // fastest speed reachable while still stopping in `dist`
    let vp = Math.sqrt((dist + (v * v) / (2 * a)) / (1 / (2 * a) + 1 / (2 * b)));
    if (vp < v) vp = v; // cannot happen with these numbers unless a stop is too close to the entry
    vp = Math.min(vp, vmax);
    const dAcc = (vp * vp - v * v) / (2 * a), dDec = (vp * vp) / (2 * b);
    push(a, (vp - v) / a);
    push(0, Math.max(0, dist - dAcc - dDec) / vp);
    push(-b, vp / b);
    d = target; v = 0; // pin out rounding
    push(0, dwell, { stop: i });
  });
  // away: accelerate to cruise, then cruise to the end
  const dAcc = Math.min(total - d, (vmax * vmax - v * v) / (2 * a));
  const vEnd = Math.sqrt(v * v + 2 * a * dAcc);
  push(a, (vEnd - v) / a);
  push(0, (total - d) / vEnd);
  return { pieces, duration: t, total };
}

function evalTrip(trip, tau) {
  const ps = trip.pieces;
  let lo = 0, hi = ps.length - 1;
  while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (ps[mid].t0 <= tau) lo = mid; else hi = mid - 1; }
  const p = ps[lo];
  const dt = Math.min(p.dur, Math.max(0, tau - p.t0));
  return { d: p.d0 + p.v0 * dt + 0.5 * p.a * dt * dt, v: p.v0 + p.a * dt, stop: p.stop ?? null };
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
    tr = { out: planTrip(sOut, total, svc), in: planTrip(sIn, total, svc) };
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
      });
    }
  }
  return out;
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
