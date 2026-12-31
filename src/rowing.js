// The rowing boat as a body on the river: where it may go, how it takes a stroke, the oars, the 400 metres. Pure: no page, no three.js.
//
//   const R = createRowing({ water, edge })            water: what createRiver() returned (src/streets/river.js), edge: src/world-edge.js
//   R.start(x, z, a)                                   a: the way of the bow, radians from +x towards +z
//   R.step(dt, { pull, turn, hard }, calm)             pull -1 .. 1 (ahead), turn -1 .. 1 (to the right), calm: smaller strokes (seen by the rower)
//   R.x, z, a, v, ...                                  R.oars: how each lies (sweep, dip, feather); R.lean: the rower's back; R.strokes: how many
//   R.room(x, z)                                       metres of free water round a point, under 0 where the boat's middle line may not be
//   nearestLanding(x, z), createCourse()
//
// NOBODY GETS STUCK: the boat never drives into anything. room() falls evenly towards every bank, dock, buoy and the border; with the
// bow close to one the boat turns along it by itself, slower, and is pushed off where it would touch (step()).

/** Floats: middle, length, width, way. src/streets/river.js draws them. */
export const DOCKS = [[-213, -237.5, 34, 3.2, 0.03], [262, -165.4, 12, 2.4, 0.02], [705, -154.5, 14, 2.4, 0.42]];
/** Boats that lie at them, and the moorings out on the basin, past the border: [x, z, way, kind]. */
export const TIED = [[-222, -240.6, 0.05, 'dinghy'], [-214, -240.8, 0.02, 'dinghy'], [-205, -240.7, 0.04, 'dinghy'], [-199.6, -240.9, 0, 'launch'], [265.1, -168.3, 0, 'launch']];
export const MOORED = [[-60, -302, 0.4], [-20, -299, 0.55], [48, -303, 0.35], [122, -290, 0.5], [205, -296, 0.45], [310, -288, 0.6]];
/**
 * Where one gets into a boat. gate: the way down to the float; stand: where he is set down again, looking along yaw; berth: where the empty boat
 * lies; out: where he starts, a few lengths off, with the bow on the way; board: where BOATS stands, and the way one reads it.
 */
const D = { x: -0.985, z: -0.1725 }; // down the course, from its east end
export const LANDINGS = [
  { id: 'bridge', gate: [-206, -229.6], stand: [-206, -227.6], berth: [-192.4, -238.4, 0.03], out: [-178, -262, Math.atan2(-D.z, -D.x)], board: [-203.1, -228.7, [0.64, 0.77]] },
  { id: 'chapel', gate: [262, -160.6], stand: [262, -158.6], berth: [258.7, -167.75, 0.02], out: [268.1, -185.8, Math.atan2(D.z, D.x)], board: [265.3, -160.9, [0.8, 0.6]] },
  { id: 'east', gate: [708.6, -148.4], stand: [707.8, -146.5], berth: [705.85, -156.4, 0.42], out: [711, -170, Math.atan2(-0.2, -0.98)], board: [705, -148.7, [0.77, 0.64]] },
];
/** The 400 metres: from a (east) along (dx, dz); between two buoys at each end, small ones every 100 m. */
export const COURSE = { x: 244, z: -190, dx: D.x, dz: D.z, long: 400, gate: 8, lost: 45, marks: [0, 100, 200, 300, 400] };
/** Both buoys of mark s. */
export const buoysAt = (s) => [-1, 1].map((e) => [COURSE.x + COURSE.dx * s - COURSE.dz * COURSE.gate * e, COURSE.z + COURSE.dz * s + COURSE.dx * COURSE.gate * e]);

/** The boat: metres from the rower's seat to the bow and the stern, half its width, how high floor, seat and rowlocks are over the water, where the rowlocks are. */
export const BOAT = { bow: 2.65, stern: -2.85, half: 0.66, floor: 0.07, seat: 0.3, lock: { u: -0.36, v: 0.69, y: 0.52 }, inboard: 0.56, outboard: 2.0, blade: 0.52 };
export const ROW = {
  time: 1.95, hard: 1.5, slow: 2.5,       // s for a stroke: usual, with all one has, with a thumb that hardly pushes
  drive: 0.4,                             // the share of it in which the blades are in the water
  pace: 3.3, sprint: 4.4, back: 1.1,      // m/s
  drag: 0.042, rub: 0.04,                 // of the water: times v squared, times v
  turn: [0.27, 0.38], turnRate: 2.4,      // rad/s standing, under way; 1/s: how fast it gets there
  sweep: [0.6, -0.49], rest: 0.12,       // rad: the oar at the catch (the blade towards the bow) and at the finish; when he does not row
  lean: [0.36, -0.15],                    // rad: his back, forward and aft
  wet: -0.09, dry: 0.2,                   // m over the water: the middle of the blade in the pull, and on the way back
  calm: 0.62,                             // seen through his own eyes: so much of it (the head would swing)
  near: 6,                                // m of room in which the boat begins to turn along
};
const WEST = -198, EAST = 1108;           // the bridge; the narrows where the ramps begin
const KEEP = { bank: 2.9, edge: 4.6, float: 2.9, boat: 2.9, buoy: 1.05 }; // m from the boat's middle line (an oar reaches 2.6 m out)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t, soft = (t) => t * t * (3 - 2 * t);
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

/** Metres from (x, z) to a line of half length l and half width w round (cx, cz), way (c, s). */
function toBox(x, z, cx, cz, c, s, l, w) { const dx = x - cx, dz = z - cz, u = Math.abs(dx * c + dz * s) - l, v = Math.abs(dz * c - dx * s) - w, a = u > 0 ? u : 0, b = v > 0 ? v : 0; return a || b ? Math.sqrt(a * a + b * b) : Math.max(u, v); }

/** 0 at the catch .. 1 at the finish, for the stroke's phase p. */
export const sweepAt = (p) => (p < ROW.drive ? soft(p / ROW.drive) : 1 - soft((p - ROW.drive) / (1 - ROW.drive)));
/** How deep: 1 in the water. */
export const depthAt = (p) => (p < ROW.drive ? 1 - soft(clamp((p - ROW.drive + 0.05) / 0.05, 0, 1)) : soft(clamp((p - 0.94) / 0.06, 0, 1)));
/** How flat the blade lies: 0 upright (in the water) .. 1. */
export const featherAt = (p) => (p < ROW.drive ? 0 : soft(clamp((p - ROW.drive) / 0.1, 0, 1)) * (1 - soft(clamp((p - 0.8) / 0.12, 0, 1))));
const pushAt = (p) => { if (p >= ROW.drive) return 0; const s = Math.sin((Math.PI * p) / ROW.drive); return (2 / ROW.drive) * s * s; }; // 1 on the average of a stroke
/** m/s^2 that hold the pace v. */
const effort = (v) => ROW.drag * v * v + ROW.rub * v;

export const nearestLanding = (x, z) => { let b = 0, bd = Infinity; for (let i = 0; i < LANDINGS.length; i++) { const l = LANDINGS[i], d = Math.min(Math.hypot(l.gate[0] - x, l.gate[1] - z), Math.hypot(l.berth[0] - x, l.berth[1] - z)); if (d < bd) { bd = d; b = i; } } return b; };
/** m from the landing's float to (x, z). */
export const toFloat = (i, x, z) => { const [cx, cz, l, w, a] = DOCKS[i]; return Math.max(0, toBox(x, z, cx, cz, Math.cos(a), Math.sin(a), l / 2, w / 2)); };

export function createRowing({ water, edge }) {
  const boxes = []; for (const [x, z, l, w, a] of DOCKS) boxes.push(x, z, Math.cos(a), Math.sin(a), l / 2, w / 2, KEEP.float);
  for (const [x, z, a, kind] of TIED) boxes.push(x, z, Math.cos(a), Math.sin(a), kind === 'launch' ? 2.4 : 1.6, 0.5, KEEP.boat);
  for (const [x, z, a] of MOORED) boxes.push(x, z, Math.cos(a), Math.sin(a), 2.8, 0.5, KEEP.boat);
  boxes.push(-209, -236.6, 1, 0, 21, 3, KEEP.float); // (behind the long float, and round its end: a pocket between the ramp, the boats and the bank)
  const buoys = COURSE.marks.flatMap(buoysAt).flat();
  const others = []; // boats under way: { on, x, z, c, s, half } of whoever puts them in (src/streets/river-bridges.js)
  function room(x, z) {
    if (!(x > WEST - 40 && x < EAST + 40 && z < -100 && z > -420)) return -20;
    let r = Math.min(x - WEST, EAST - x, water.shoreAt(x, z) - KEEP.bank); if (r < -8) return r;
    r = Math.min(r, edge.distance(x, z) - KEEP.edge);
    for (let i = 0; i < boxes.length; i += 7) if (Math.abs(boxes[i] - x) < 40) r = Math.min(r, toBox(x, z, boxes[i], boxes[i + 1], boxes[i + 2], boxes[i + 3], boxes[i + 4], boxes[i + 5]) - boxes[i + 6]);
    for (let i = 0; i < buoys.length; i += 2) if (Math.abs(buoys[i] - x) < 12) r = Math.min(r, Math.hypot(buoys[i] - x, buoys[i + 1] - z) - KEEP.buoy);
    for (let i = 0; i < others.length; i++) { const o = others[i]; if (o?.on && Math.abs(o.x - x) < 25) r = Math.min(r, toBox(x, z, o.x, o.z, o.c, o.s, o.half, 0.3) - (o.keep ?? KEEP.boat)); }
    return r;
  }
  let veer = 0; // the way it is turning along something: -1, 1; 0: nothing near
  const passing = () => { for (let i = 0; i < others.length; i++) if (others[i]?.on) return true; return false; };
  const G = { x: 0, z: 0 }, STEP = 0.4;
  /** The way in which there is more room, into G. */
  function away(x, z) { const gx = room(x + STEP, z) - room(x - STEP, z), gz = room(x, z + STEP) - room(x, z - STEP), l = Math.sqrt(gx * gx + gz * gz); if (l < 1e-6) { G.x = 0; G.z = 1; } else { G.x = gx / l; G.z = gz / l; } }
  let reach = 0, amount = 0; // of both hands together: how far they have come in, how much they do
  /** One oar at phase p; e: how it is to pull (under 0: push). */
  function oar(o, e, k, p, calm) {
    o.work += (Math.min(1, Math.abs(e)) - o.work) * k; o.back += ((e < -0.05 ? 1 : 0) - o.back) * k;
    const amp = R.amp * o.work, s = sweepAt(p), q = lerp(s, 1 - s, o.back), in_ = Math.min(1, amp * 2); reach += (amp * q) / 2; amount += amp / 2;
    o.sweep = lerp(ROW.rest, lerp(ROW.sweep[0], ROW.sweep[1], q) * calm, amp); o.y = lerp(0.02, lerp(ROW.dry * (0.55 + 0.45 * amp), ROW.wet, depthAt(p)), in_); o.feather = lerp(1, featherAt(p), in_);
  }
  const ENDS = [BOAT.bow - 0.25, 0, BOAT.stern + 0.25];

  const L = { sweep: ROW.rest, y: 0.02, feather: 1, work: 0, back: 0 }, Q = { ...L }; // the oar on the left (looking to the bow) and on the right
  const R = {
    x: 0, z: 0, a: 0, v: 0, w: 0, phase: 0, amp: 0, lean: 0.05, strokes: 0, finishes: 0, tilt: 0, list: 0, oars: { left: L, right: Q }, others, room, least: 0, went: 0,
    start(x, z, a) { Object.assign(R, { x, z, a, v: 0, w: 0, phase: 0, amp: 0, lean: 0.05, tilt: 0, list: 0, went: 0 }); for (const o of [L, Q]) Object.assign(o, { sweep: ROW.rest, y: 0.02, feather: 1, work: 0, back: 0 }); },
    /** Does the whole boat lie on free water there? */
    fits(x, z, a, slack = 0) { const c = Math.cos(a), s = Math.sin(a); for (const u of ENDS) if (room(x + c * u, z + s * u) < slack) return false; return true; },
    step(dt, want, calm = 1) {
      if (!(dt > 0)) return; dt = Math.min(dt, 0.1);
      const pull = clamp(want.pull || 0, -1, 1), turn = clamp(want.turn || 0, -1, 1), hard = !!want.hard && pull > 0.3, work = Math.max(Math.abs(pull), Math.abs(turn));
      // ---- the stroke
      if (work > 0.05 && R.amp < 0.03) R.phase = 0.87; // out with the arms first, then in with the blades
      R.amp += clamp((work > 0.05 ? 1 : 0) - R.amp, -dt * 1.8, dt * 5);
      const time = hard ? ROW.hard : lerp(ROW.slow, ROW.time, work), was = R.phase;
      if (R.amp > 0.02) { R.phase += dt / time; if (R.phase >= 1) { R.phase -= 1; if (R.amp > 0.4) R.strokes++; } if (was < ROW.drive && R.phase >= ROW.drive && R.amp > 0.4) R.finishes++; }
      const k = damp(6, dt), more = 1 - 0.35 * Math.abs(pull);
      const p = R.phase; reach = 0; amount = 0; oar(L, pull + turn * more, k, p, calm); oar(Q, pull - turn * more, k, p, calm);
      R.lean = lerp(0.04, 0, amount) + (ROW.lean[0] * amount + (ROW.lean[1] - ROW.lean[0]) * reach) * calm;
      // ---- the way through the water
      const v0 = R.v; let push = 0;
      if (pull > 0) push = effort(hard ? ROW.sprint : ROW.pace * (0.35 + 0.65 * pull)) * pushAt(p) * Math.min(1, R.amp * 1.5);
      R.v += (push - Math.sign(R.v) * effort(Math.abs(R.v))) * dt; if (Math.abs(R.v) < 0.01 && !push) R.v = 0;
      if (pull < 0) R.v += (R.v > 0 ? -0.9 : (-ROW.back * -pull - R.v) * 0.9) * dt * R.amp;
      const under = Math.min(1, Math.abs(R.v) / 2), wish = turn * lerp(ROW.turn[0], ROW.turn[1], under);
      R.w += (wish - R.w) * damp(ROW.turnRate, dt); R.v *= 1 - Math.abs(R.w) * 0.2 * dt;
      // the bank comes near: along it, not into it
      let c = Math.cos(R.a), q = Math.sin(R.a), help = 0; const end = R.v >= 0 ? ENDS[0] : ENDS[2], r = room(R.x + c * end, R.z + q * end);
      if (r < ROW.near && Math.abs(R.v) > 0.05) {
        away(R.x + c * end, R.z + q * end); const g = Math.sign(R.v), into = -(c * G.x + q * G.z) * g; // 1: straight at it
        if (into > 0) {
          if (!veer) veer = Math.abs(turn) > 0.3 ? Math.sign(turn) : (c * G.z - q * G.x) * g >= 0 ? 1 : -1; // which way round is shorter; then it stays with that (in a corner both would be, by turns)
          help = veer * (1 - Math.max(0, r) / ROW.near) * Math.min(1, into * 2.5) * 0.75 * Math.min(1, 0.4 + Math.abs(R.v));
          const most = (0.3 + Math.max(0, r) * 0.9) / into; if (Math.abs(R.v) > most) R.v += (g * most - R.v) * damp(5, dt);
        } else veer = 0;
      } else veer = 0;
      const x0 = R.x, z0 = R.z, a0 = R.a; R.a += (R.w + help) * dt; R.x += c * R.v * dt; R.z += q * R.v * dt;
      let least = 0;
      for (let n = 0; n < 5; n++) {
        c = Math.cos(R.a); q = Math.sin(R.a); least = Infinity;
        for (let i = 0; i < 3; i++) {
          const u = ENDS[i], X = R.x + c * u, Z = R.z + q * u, m = room(X, Z); if (m >= least) continue; least = m; if (m >= 0) continue;
          away(X, Z); const out = Math.min(-m, 0.25); R.x += G.x * out * (i === 1 ? 1 : 0.7); R.z += G.z * out * (i === 1 ? 1 : 0.7); if (i !== 1) R.a += clamp(((c * G.z - q * G.x) * out * 0.3) / u, -0.03, 0.03);
          c = Math.cos(R.a); q = Math.sin(R.a);
        }
        if (least >= 0) break;
      }
      if (least < -0.35 && !passing()) { R.x = x0; R.z = z0; R.a = a0; R.v *= 0.5; } // (no room there at all: it stays where it was)
      R.least = least; R.went += Math.hypot(R.x - x0, R.z - z0);
      // ---- how it lies: the bow rises in the pull, it leans a little out of a turn
      const e = damp(4, dt); R.tilt += (clamp(((R.v - v0) / dt) * 0.006, -0.012, 0.014) - R.tilt) * e; R.list += (clamp(-R.w * R.v * 0.022, -0.03, 0.03) - R.list) * e;
    },
  };
  return R;
}

/** The clock of the 400 metres. see(x, z, dt) every picture -> '' or what has just happened: 'go', 'done', 'missed', 'left'. */
export function createCourse() {
  let s0 = NaN, q0 = 0; const C = COURSE;
  const T = {
    on: 0, time: 0, last: 0, // on: 1 westward, -1 eastward, 0: not under way
    stop() { T.on = 0; T.time = 0; s0 = NaN; },
    see(x, z, dt) {
      const dx = x - C.x, dz = z - C.z, s = dx * C.dx + dz * C.dz, q = dz * C.dx - dx * C.dz, a = s0, b = q0; s0 = s; q0 = q;
      if (a !== a || Math.abs(s - a) > 5) { T.on = 0; return ''; }
      const over = (line) => (a < line) !== (s < line) ? (line - a) / (s - a) : -1, near = over(0), far = over(C.long); let said = '';
      if (T.on) T.time += dt;
      for (const [at, way] of [[near, 1], [far, -1]]) {
        if (at < 0) continue; const inside = Math.abs(b + (q - b) * at) < C.gate, inward = (s - a) * way > 0;
        if (inward) { if (inside) { T.on = way; T.time = dt * (1 - at); said = 'go'; } }
        else if (T.on === -way) { T.last = inside ? T.time - dt * (1 - at) : 0; T.on = 0; said = inside ? 'done' : 'missed'; }
        else if (T.on === way) { T.on = 0; said = 'left'; } // back out where he came in
      }
      if (T.on && Math.abs(q) > C.lost) { T.on = 0; said = 'left'; }
      return said;
    },
    /** m still to go. */
    get left() { return T.on > 0 ? C.long - s0 : T.on < 0 ? s0 : 0; },
  };
  return T;
}
