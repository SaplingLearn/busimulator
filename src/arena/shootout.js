// Five shots at the goalkeeper: what the puck does, how hard a shot is, when it is held. Pure, no three.js, no page, no allocation
// while it runs; src/arena/shoot-view.js shows it and gives it the keys. Places in metres of the rink as in src/arena/match.js:
// t across (to the east), s along (to the north), h over the ice. One shoots at the goal in the north.
//
//   const g = createShootout(seed);  g.begin();  g.step(dt, me, held)  every picture
//     me: { t, s, a }  where the player stands and which way the view goes (0 towards +s, positive towards +t);  held: the key is down
//   g.phase READY | FLIGHT | RESULT | DONE, g.shot 0..4, g.marks[k] what became of shot k (IN, SAVED, ...), g.scored, g.power 0..1
//   g.puck t, s, h, vt, vs, vh;  g.keeper t, s, how far down 0..1, to which side -1..1;  g.drop()  the key is let go of and nothing flies
//
// THE RULES. The longer the key is held, the harder and the higher: along the ice up to a power of 0.45, just under the bar at 0.9, over
// it at the end. The keeper stands on the line from the puck to the goal, a little late, and shuffles to and fro. After a shot he needs a
// moment and then throws himself to where he thinks it goes. From shot to shot he sees sooner, waits less, goes farther and is less often
// wrong, and he begins to look where the stick points while it goes back: who turns away at the last moment has fooled him. Who comes near
// finds him farther out. tools/test_shootout.mjs plays it thousands of times; that is where to tune the numbers.
export const SHOTS = 5;
export const READY = 0, FLIGHT = 1, RESULT = 2, DONE = 3;
export const IN = 1, SAVED = 2, MISSED = 3, OVER = 4, POST = 5;
export const RINK = { wide: 13.715, long: 30.48, round: 6.71, goal: 27.13, half: 0.915, bar: 1.22, deep: 1.0 };
const { wide: WIDE, long: LONG, round: ROUND, goal: GOAL, half: HALF, bar: BAR, deep: DEEP } = RINK;
export const RULE = {
  charge: 0.9, least: 0.08,            // s to the full power; less than that was no shot
  slow: 14, fast: 16,                  // m/s at none, and what the full power adds
  low: 0.45, lift: 2.4,                // up to this power along the ice; m of height at the goal for each 1 more
  before: 1.08, aside: 0.42, body: 0.45,   // m: the puck lies so far before the player and to the right, at the stick; they keep so far from the boards
  near: 3.5, net: 1.7,                 // m from the goal line they get, and from the middle of the other goal
  most: 1.6, rest: 2.2,                // s a shot lasts at most, and what became of it is shown
  out: 0.65, meet: 9, come: 1.1, sees: 0.5,   // m: the keeper stands before his line; from here on he comes out, by so much at the very goal
  // the first keeper and the fifth, those between in even steps:
  late: [0.34, 0.16], walk: [2.6, 3.8],      // s he sees the puck late; m/s to the side
  read: [0.05, 0.25],                        // while the stick goes back he moves over by so much of the way to where it points
  wait: [0.33, 0.23], wrong: [0.60, 0.18],   // s after a shot until he throws himself; m he is wrong by at most
  leap: [1.4, 2.1], far: [0.16, 0.38],       // m/s and m of that; `sees` m more for each s beyond 0.4 that it is on its way
  sway: 0.27, reach: [0.28, 0.42, 0.18], pads: 0.14,   // m he shuffles to and fro; m he covers to each side: low, with glove and stick, above the shoulders; and more on the ice when he is down
};
/** How far from his middle he holds a puck at that height, m; down: how far he is down on his pads, 0..1 (as src/arena/bodies.js draws him). */
export const reachOf = (h, down) => { const a = RULE.reach[0] + RULE.pads * down, b = RULE.reach[1], c = RULE.reach[2] + 0.1 * (1 - down); return h < 0.3 ? a : h < 0.45 ? a + (h - 0.3) / 0.15 * (b - a) : h < 0.88 ? b : h < 1.0 ? b - (h - 0.88) / 0.12 * (b - c) : c; };
/** m over the ice at the goal line, for that power. */
export const heightOf = (power) => Math.max(0, power - RULE.low) * RULE.lift;
export const speedOf = (power) => RULE.slow + RULE.fast * power;
/** Which way to look from (t, s) so that the puck goes to `at` on the goal line. */
export const aimAt = (t, s, at) => Math.atan2(at - t, GOAL - s) - Math.asin(Math.min(1, RULE.aside / Math.hypot(at - t, GOAL - s)));
const PUCK = 0.04, G = 9.81, STEP = 1 / 240;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Keeps the point (A[0], A[1]) inside the boards by m, with their round corners. bounce: what is left of the speed in A[3], A[4]; less than 0: there is none. True if it was outside. */
export function inBoards(A, m, bounce = -1) {
  const ax = Math.abs(A[0]), ay = Math.abs(A[1]), cx = WIDE - ROUND, cy = LONG - ROUND; let nx = 0, ny = 0, deep = 0;
  if (ax > cx && ay > cy) { const dx = ax - cx, dy = ay - cy, d = Math.sqrt(dx * dx + dy * dy); deep = d - (ROUND - m); if (deep > 0) { nx = dx / d; ny = dy / d; } } else if (ax - WIDE > ay - LONG) { deep = ax - WIDE + m; nx = 1; } else { deep = ay - LONG + m; ny = 1; }
  if (!(deep > 0)) return false;
  nx *= A[0] < 0 ? -1 : 1; ny *= A[1] < 0 ? -1 : 1; A[0] -= nx * deep; A[1] -= ny * deep;
  if (bounce >= 0) { const v = A[3] * nx + A[4] * ny; if (v > 0) { A[3] -= nx * v * (1 + bounce); A[4] -= ny * v * (1 + bounce); } }
  return true;
}
/** The same for who stands on the ice: not into the goalkeeper's crease either, and round the other goal. P: t, s. */
export function onIce(P) {
  let hit = inBoards(P, RULE.body);
  const dt = P[0], ds = P[1] + GOAL + 0.4, d = Math.sqrt(dt * dt + ds * ds); if (d < RULE.net) { const k = d > 1e-6 ? RULE.net / d : 0; P[0] = dt * k; P[1] = (k ? ds * k : RULE.net) - GOAL - 0.4; hit = inBoards(P, RULE.body) || true; }
  if (P[1] > GOAL - RULE.near) { P[1] = GOAL - RULE.near; hit = true; }
  return hit;
}

export function createShootout(seed = 1) {
  const puck = new Float64Array(6), keeper = new Float64Array(4), marks = new Int32Array(SHOTS), n = new Int32Array(6), T = new Float64Array(12);
  const PHASE = 0, SHOT = 1, IN_ = 2, SEED = 3, HELD = 4, STUCK = 5; // STUCK: 1 in the net, 2 in his glove
  const TIME = 0, POWER = 1, AT = 2, TO = 3, FROM = 4, WAS = 5, REST = 6, SEEN = 7, SPED = 8, STICK = 9, DT = 10, GLOVE = 11; // GLOVE: where in his reach he holds the puck; AT: since the shot; TO, FROM: his leap; SEEN: where he thinks the puck is; STICK: and where it will go; DT: this step (a number handed on would be garbage)
  n[SEED] = seed | 1; n[PHASE] = DONE;
  const rnd = () => { n[SEED] = Math.imul(n[SEED] ^ (n[SEED] >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 | 0; return ((n[SEED] ^ (n[SEED] >>> 13)) >>> 0) / 4294967296; };
  const Q = new Float64Array(7), KEEPER = ['late', 'walk', 'read', 'wait', 'wrong', 'leap', 'far'], LATE = 0, WALK = 1, READ = 2, WAIT = 3, WRONG = 4, LEAP = 5, FAR = 6; // the keeper of this shot

  function begin() { marks.fill(0); n[SHOT] = n[IN_] = 0; T[TIME] = 0; T[SEEN] = T[STICK] = 0; keeper[0] = 0; keeper[1] = GOAL - RULE.out; next(); }
  function next() { for (let i = 0; i < 7; i++) { const two = RULE[KEEPER[i]]; Q[i] = two[0] + (two[1] - two[0]) * n[SHOT] / (SHOTS - 1); } n[PHASE] = READY; n[HELD] = n[STUCK] = 0; T[POWER] = 0; T[AT] = T[REST] = 0; puck[3] = puck[4] = puck[5] = puck[2] = 0; }
  function drop() { if (n[PHASE] !== READY) return; n[HELD] = 0; T[POWER] = 0; }
  function lie(me) { const f = Math.sin(me.a), c = Math.cos(me.a); puck[0] = me.t + f * RULE.before + c * RULE.aside; puck[1] = me.s + c * RULE.before - f * RULE.aside; puck[2] = 0; inBoards(puck, 0.1); }
  function end(what) { if (marks[n[SHOT]]) return; marks[n[SHOT]] = what; if (what === IN) n[IN_]++; n[PHASE] = RESULT; T[REST] = 0; }

  /** Where the keeper wants to be, and going there: on the line from the middle of the goal to the puck, as he saw it a moment ago. */
  function guard(me) {
    const dt = T[DT];
    const k = 1 - Math.exp(-dt / Q[LATE]); T[SEEN] += (Math.atan2(puck[0], Math.max(0.5, GOAL - puck[1])) - T[SEEN]) * k;
    const d = Math.sqrt(puck[0] * puck[0] + (GOAL - puck[1]) ** 2), out = RULE.out + RULE.come * clamp(1 - d / RULE.meet, 0, 1), beat = T[TIME] * (1.5 + 0.35 * n[SHOT]);
    let t = Math.sin(T[SEEN]) * out + RULE.sway * Math.sin(beat) * Math.cos(beat * 0.37);
    T[STICK] += ((n[HELD] && Math.cos(me.a) > 0.2 ? clamp(puck[0] + Math.tan(me.a) * (keeper[1] - puck[1]), -1, 1) - t : 0) - T[STICK]) * k; t += T[STICK] * Q[READ]; // the stick goes back: he looks where to
    t = clamp(t, -1.1, 1.1); const s = GOAL - Math.max(0.35, Math.cos(T[SEEN]) * out), v = Q[WALK] * dt;
    keeper[0] += clamp(t - keeper[0], -v, v); keeper[1] += clamp(s - keeper[1], -v, v);
    keeper[2] = Math.max(0, keeper[2] - dt * 2.2); if (!keeper[2]) keeper[3] = 0;
  }
  function shoot(me) {
    const p = T[POWER], v = speedOf(p), h = heightOf(p), c = Math.cos(me.a), far = GOAL - puck[1], time = c > 0.05 ? Math.max(0.05, far / (v * c)) : 1;
    puck[3] = Math.sin(me.a) * v; puck[4] = c * v; puck[5] = h > 0 ? (h + G * time * time / 2) / time : 0; T[SPED] = v; if (puck[5] > 7) puck[5] = 7;
    n[PHASE] = FLIGHT; n[HELD] = 0; T[AT] = 0; T[FROM] = keeper[0];
    const w = puck[4] > 0.5 ? puck[0] + puck[3] * (keeper[1] - puck[1]) / puck[4] : 0, off = (rnd() + rnd() - 1) * Q[WRONG]; // where it comes past him, as he sees it
    const most = Q[FAR] + RULE.sees * Math.max(0, time - 0.4); T[TO] = Math.abs(w) < 2.2 ? clamp(w + off, keeper[0] - most, keeper[0] + most) : keeper[0];
  }
  function leap() {
    const dt = T[DT];
    if (T[AT] < Q[WAIT]) return;
    keeper[2] = Math.min(1, keeper[2] + dt * 6); const d = T[TO] - keeper[0], v = Q[LEAP] * dt; if (Math.abs(T[TO] - T[FROM]) > 0.12) keeper[3] += clamp(Math.sign(T[TO] - T[FROM]) - keeper[3], -dt * 7, dt * 7); keeper[0] += clamp(d, -v, v);
  }
  /** One small step of a puck that slides or flies. */
  function fly() {
    const dt = T[DT];
    if (n[STUCK] === 2) { puck[0] = keeper[0] + T[GLOVE]; puck[1] = keeper[1] - 0.25; return; }
    const t0 = puck[0], s0 = puck[1], h0 = puck[2];
    puck[0] += puck[3] * dt; puck[1] += puck[4] * dt; puck[2] += puck[5] * dt;
    if (puck[2] > 0) puck[5] -= G * dt; else { puck[2] = 0; if (puck[5] < -0.6) puck[5] *= -0.35; else puck[5] = 0; const k = 1 - 0.12 * dt; puck[3] *= k; puck[4] *= k; }
    if (n[STUCK] === 1) { // in the net, which gives way and holds
      const k = Math.exp(-dt * (puck[1] > GOAL + DEEP * 0.6 ? 26 : 5)); puck[3] *= k; puck[4] *= k; puck[1] = clamp(puck[1], GOAL + 0.08, GOAL + DEEP - 0.12); puck[0] = clamp(puck[0], -HALF + 0.1, HALF - 0.1); if (puck[2] > BAR - 0.1) { puck[2] = BAR - 0.1; puck[5] = Math.min(0, puck[5]); } return;
    }
    const open = !marks[n[SHOT]], K = keeper[1];
    if (open && s0 < K && puck[1] >= K) { // past the keeper, or not
      const f = (K - s0) / (puck[1] - s0), t = t0 + (puck[0] - t0) * f, h = h0 + (puck[2] - h0) * f, d = t - keeper[0];
      if (Math.abs(d) < reachOf(h, keeper[2]) && h < 1.75) {
        puck[0] = t; puck[1] = K - 0.12; puck[2] = h; end(SAVED);
        if (h > 0.4) { n[STUCK] = 2; T[GLOVE] = clamp(d, -0.45, 0.45); puck[3] = puck[4] = puck[5] = 0; } else { puck[4] *= -0.22; puck[3] = puck[3] * 0.3 + (d >= 0 ? 1 : -1) * (1.5 + 2.5 * Math.abs(d)); puck[5] = 0.6; }
        return;
      }
    }
    if (s0 < GOAL && puck[1] >= GOAL) { // the goal line
      const f = (GOAL - s0) / (puck[1] - s0), t = t0 + (puck[0] - t0) * f, h = h0 + (puck[2] - h0) * f, a = Math.abs(t);
      if (a < HALF - PUCK && h < BAR - PUCK) { if (open) { end(IN); n[STUCK] = 1; } else { puck[1] = GOAL - 0.01; puck[4] *= -0.3; } return; }
      if (a < HALF + PUCK && h < BAR + PUCK) { // the post, or the bar
        puck[0] = t; puck[1] = GOAL - 0.02; puck[4] *= -0.35; if (a > HALF - PUCK) puck[3] = (t >= 0 ? 1 : -1) * (a > HALF ? 1 : -1) * 2.5; else puck[5] = h > BAR ? 2 : -1.5; if (open) end(POST); return;
      }
      if (open) end(a < HALF + PUCK ? OVER : MISSED);
    } else if (puck[1] > GOAL && puck[1] < GOAL + DEEP + PUCK && Math.abs(puck[0]) < HALF + PUCK && puck[2] < BAR + 0.02) { // against the net from outside
      const side = HALF + PUCK - Math.abs(puck[0]), back = GOAL + DEEP + PUCK - puck[1], top = BAR + 0.02 - puck[2];
      if (h0 >= BAR + 0.02 || (top < side && top < back)) { puck[2] = BAR + 0.02; puck[5] = 0; puck[3] *= 0.98; puck[4] = puck[4] * 0.98 + 0.02; } else if (side < back) { puck[0] = (puck[0] < 0 ? -1 : 1) * (HALF + PUCK); puck[3] *= -0.3; } else { puck[1] = GOAL + DEEP + PUCK; puck[4] = Math.abs(puck[4]) * 0.3; }
    }
    if (inBoards(puck, PUCK, 0.35) && open) end(MISSED);
    if (puck[2] > 1.7 && puck[5] > 0 && Math.abs(puck[1]) > LONG - 0.3) puck[5] = 0;
  }

  /** On by dt seconds. */
  function step(dt, me, held) {
    if (n[PHASE] === DONE || !(dt > 0)) { if (n[PHASE] === DONE) { keeper[2] = Math.max(0, keeper[2] - dt * 2.2); } return; }
    dt = Math.min(dt, 0.1); T[DT] = dt; T[TIME] += dt;
    if (n[PHASE] === READY) {
      lie(me); guard(me);
      if (held) { n[HELD] = 1; T[POWER] = Math.min(1, T[POWER] + dt / RULE.charge); } else if (n[HELD]) { if (T[POWER] >= RULE.least) shoot(me); else drop(); }
      return;
    }
    for (let left = dt; left > 1e-9; left -= STEP) {
      const d = Math.min(STEP, left); T[DT] = d; T[AT] += d;
      if (n[PHASE] === FLIGHT || T[AT] < 0.8) leap();
      fly();
      if (n[PHASE] === FLIGHT && (T[AT] >= RULE.most || (T[AT] > 0.3 && puck[3] * puck[3] + puck[4] * puck[4] < 4))) end(MISSED);
      if (n[PHASE] === RESULT && (T[REST] += d) >= RULE.rest) { if (n[SHOT] === SHOTS - 1) { n[PHASE] = DONE; T[POWER] = 0; } else { n[SHOT]++; next(); } return; }
    }
  }

  return {
    begin, step, drop, puck, keeper, marks,
    get phase() { return n[PHASE]; }, get shot() { return n[SHOT]; }, get scored() { return n[IN_]; }, get power() { return T[POWER]; }, get charging() { return n[PHASE] === READY && n[HELD] === 1; },
    /** What became of the last shot, 0 while it flies; s since then. */
    get last() { return marks[n[SHOT]]; }, get since() { return T[REST]; },
  };
}
