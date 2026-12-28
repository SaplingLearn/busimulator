// The game on the ice: two sides of five and a goalkeeper, four officials, a puck. Pure, no three.js, no allocation while it runs.
// Places in metres of the rink: x across (to the east), s along (to the north), 0, 0 the spot in the middle.
//
//   const m = createMatch(seed);  m.mode(OFF | WARM | GAME);  m.step(dt);  m.order(team): that side scores with its next attack
//   m.S: per skater x, s, vx, vs, heading (0 towards +s, positive towards +x), stride;  m.P: puck x, s;  m.cheer, m.goals
//
// Who has the puck carries it to the other goal in a bow, passes when he is pressed or somebody stands better, shoots from near;
// the others hold their places relative to the puck, the nearest of the other side goes for him, nobody waits offside. A shot is held or
// rebounds unless the evening wants a goal then (src/arena/schedule.js).
export const OFF = 0, WARM = 1, GAME = 2;
export const SKATERS = 16, F = 6, KEEPER = [5, 11];
const X = 0, Y = 1, VX = 2, VY = 3, H = 4, G = 5;
const WIDE = 13.715, LONG = 30.48, ROUND = 6.71, GOAL = LONG - 3.35, BLUE = 7.62;
const FACE = 1, LIVE = 2, SCORED = 3;
// left wing, centre, right wing, two in defence: across, and how far before the puck, with it and without it
const WITH = [[-8, 5], [1, 1.5], [8, 5], [-4.5, -9], [4.5, -9]], WITHOUT = [[-6, -3], [0, -5], [6, -3], [-3, -10], [3, -10]];
const SPOTS = [[0, 0], [6.71, GOAL - 6.1], [-6.71, GOAL - 6.1], [6.71, -GOAL + 6.1], [-6.71, -GOAL + 6.1]];
const START = [[-5.4, -0.9], [0, -1.0], [5.4, -0.9], [-3, -6], [3, -6]];
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export function createMatch(seed = 1) {
  const S = new Float64Array(SKATERS * F), P = new Float64Array(4), T = new Float64Array(8); // T: time, till, carried, pressed, passed, cheer, spot x, spot s
  const TIME = 0, TILL = 1, CARRY = 2, PRESS = 3, REST = 4, CHEER = 5, SX = 6, SY = 7;
  const n = new Int32Array(8), MODE = 0, STATE = 1, OWNER = 2, TO = 3, WANT = 4, GOES = 5, SEED = 6, SIDE = 7; // GOES: the shot under way goes in
  n[OWNER] = n[TO] = n[WANT] = -1; n[SEED] = seed | 1; n[SIDE] = 1;
  const goals = new Int32Array(2);
  const rnd = () => { n[SEED] = Math.imul(n[SEED] ^ (n[SEED] >>> 15), 0x2c1b3c6d) + 0x6d2b79f5 | 0; return ((n[SEED] ^ (n[SEED] >>> 13)) >>> 0) / 4294967296; };
  const teamOf = (i) => (i < 6 ? 0 : i < 12 ? 1 : 2);
  const ahead = (team) => (team === 0 ? n[SIDE] : -n[SIDE]);   // which way that side plays

  /** Keeps point o of array A inside the boards by m; bounce: what is left of the speed (0: just stops). */
  function hold(A, o, m, bounce) {
    const ax = Math.abs(A[o]), ay = Math.abs(A[o + 1]), cx = WIDE - ROUND, cy = LONG - ROUND;
    let nx = 0, ny = 0, deep = 0;
    if (ax > cx && ay > cy) { const dx = ax - cx, dy = ay - cy, d = Math.sqrt(dx * dx + dy * dy); deep = d - (ROUND - m); if (deep > 0) { nx = dx / d; ny = dy / d; } } else if (ax > WIDE - m) { deep = ax - WIDE + m; nx = 1; } else if (ay > LONG - m) { deep = ay - LONG + m; ny = 1; }
    if (deep <= 0 || !(nx || ny)) return;
    nx *= Math.sign(A[o]) || 1; ny *= Math.sign(A[o + 1]) || 1;
    A[o] -= nx * deep; A[o + 1] -= ny * deep;
    const v = A[o + 2] * nx + A[o + 3] * ny; if (v > 0) { A[o + 2] -= nx * v * (1 + bounce); A[o + 3] -= ny * v * (1 + bounce); }
  }
  function go(i, tx, ty, most, dt, push = 5.5) {
    const o = i * F, dx = tx - S[o + X], dy = ty - S[o + Y], d = Math.sqrt(dx * dx + dy * dy) + 1e-6, v = Math.min(most, d * 1.5);
    let ax = dx / d * v - S[o + VX], ay = dy / d * v - S[o + VY]; const a = Math.sqrt(ax * ax + ay * ay), k = a > push * dt ? push * dt / a : 1;
    S[o + VX] += ax * k; S[o + VY] += ay * k;
  }
  function turn(i, a, k) { const o = i * F + H; let d = a - S[o]; d -= Math.round(d / (2 * Math.PI)) * 2 * Math.PI; S[o] += d * k; }
  function faceOff(spot) {
    n[STATE] = FACE; n[OWNER] = n[TO] = -1; n[GOES] = 0; T[TILL] = T[TIME] + 3.6;
    T[SX] = SPOTS[spot][0]; T[SY] = SPOTS[spot][1];
  }
  function setOut() { for (let i = 0; i < 12; i++) { const t = teamOf(i), k = i % 6, a = ahead(t), o = i * F; if (k < 5) { S[o] = T[SX] + START[k][0] * a; S[o + 1] = T[SY] + START[k][1] * a; } else { S[o] = 0; S[o + 1] = -a * (GOAL - 1); } S[o + 2] = S[o + 3] = 0; S[o + H] = a > 0 ? 0 : Math.PI; } for (let k = 0; k < 4; k++) { const o = (12 + k) * F; S[o] = k === 0 ? 1.8 : k === 1 ? -10 : k === 2 ? 12.6 : -12.6; S[o + 1] = k === 0 ? 0 : k === 1 ? -12 : k === 2 ? BLUE : -BLUE; } }
  function kick(tx, ty, v) { const dx = tx - P[0], dy = ty - P[1], d = Math.sqrt(dx * dx + dy * dy) + 1e-6; P[2] = dx / d * v; P[3] = dy / d * v; n[OWNER] = -1; T[CARRY] = T[PRESS] = 0; }

  function game(dt) {
    const own = n[OWNER], has = own >= 0 ? teamOf(own) : n[TO] >= 0 ? teamOf(n[TO]) : -1, stop = n[STATE] !== LIVE;
    if (n[STATE] === FACE && T[TIME] > T[TILL]) { n[STATE] = LIVE; P[0] = T[SX]; P[1] = T[SY]; const w = n[WANT] >= 0 ? n[WANT] : rnd() < 0.5 ? 0 : 1; kick(T[SX] + (rnd() - 0.5) * 8, T[SY] - ahead(w) * 7, 6); }
    if (n[STATE] === SCORED && T[TIME] > T[TILL]) faceOff(0);
    // the nearest of each side to the puck
    let near0 = -1, near1 = -1, d0 = 1e9, d1 = 1e9;
    for (let i = 0; i < 12; i++) { if (i % 6 === 5) continue; const o = i * F, d = (S[o] - P[0] - P[2] * 0.35) ** 2 + (S[o + 1] - P[1] - P[3] * 0.35) ** 2; if (i < 6 ? d < d0 : d < d1) { if (i < 6) { d0 = d; near0 = i; } else { d1 = d; near1 = i; } } }
    for (let i = 0; i < 12; i++) {
      const t = teamOf(i), k = i % 6, a = ahead(t), o = i * F;
      if (k === 5) { // the goalkeeper: in the crease, on the line between puck and goal
        const c = Math.max(3, Math.abs(P[1] + a * GOAL)); go(i, clamp(P[0] / c * 1.6, -0.85, 0.85), -a * (GOAL - 0.95), 3.2, dt, 9);
        turn(i, Math.atan2(P[0] - S[o], (P[1] - S[o + 1]) || a), Math.min(1, dt * 6)); continue;
      }
      let tx, ty, v = 7;
      if (n[STATE] === FACE) { tx = T[SX] + START[k][0] * a; ty = T[SY] + START[k][1] * a; v = 5; } else if (n[STATE] === SCORED) {
        const o2 = own >= 0 ? own * F : 0; if (n[TO] === t) { tx = S[o2] + Math.cos(i * 1.2) * 1.1; ty = S[o2 + 1] + Math.sin(i * 1.2) * 1.1; if (i === own) { tx = 9 * Math.sign(S[o] || 1); ty = a * 20; v = 4; } } else { tx = START[k][0] * 1.4; ty = -a * 9; v = 3; }
      } else if (i === own) { // with the puck: in a bow to the goal, round behind it when he has come too far
        const left = GOAL - S[o + 1] * a; tx = clamp(Math.sin(T[TIME] * 0.55 + i) * 7, -9, 9) * clamp(left / 16, 0.15, 1); ty = a * (left > 5 ? S[o + 1] * a + 9 : GOAL - 4); v = 7.6;
      } else if (own < 0 && (n[TO] === i || n[TO] < 0 && i === (t ? near1 : near0)) || own >= 0 && has !== t && i === (t ? near1 : near0)) { tx = P[0] + P[2] * 0.3; ty = P[1] + P[3] * 0.3; v = 8.2; } else {
        const w = has === t ? WITH[k] : WITHOUT[k], bit = Math.sin(T[TIME] * 0.7 + i * 2.1);
        tx = clamp(P[0] * 0.35 + w[0] + bit * 1.6, -12, 12); let up = P[1] * a + w[1] + Math.cos(T[TIME] * 0.5 + i) * 1.8;
        if (P[1] * a < BLUE && up > BLUE - 0.8) up = BLUE - 0.8; // not offside
        ty = a * clamp(up, -GOAL + 1.5, GOAL - 2.5); v = 6.4;
      }
      go(i, tx, ty, v, dt);
    }
    for (let k = 0; k < 4; k++) { // two referees behind the play at the boards, a linesman at each blue line
      const i = 12 + k; if (k < 2) { const e = k ? -1 : 1; if (n[STATE] === FACE && k === 0) go(i, T[SX] + 1.7, T[SY], 5, dt); else go(i, e * 11.6, clamp(P[1] + e * 9, -26, 26), 5.5, dt, 4); } else go(i, (k === 2 ? 1 : -1) * 12.7, (k === 2 ? 1 : -1) * BLUE + clamp(P[1] * 0.12, -3, 3), 4, dt, 4);
    }
    if (stop) { if (n[STATE] === FACE && T[TILL] - T[TIME] < 2) { P[0] = T[SX]; P[1] = T[SY]; P[2] = P[3] = 0; } return; }

    T[REST] -= dt;
    if (own >= 0) {
      const o = own * F, t = teamOf(own), a = ahead(t), hx = Math.sin(S[o + H]), hy = Math.cos(S[o + H]), sway = Math.sin(T[TIME] * 7) * 0.28;
      P[0] += (S[o] + hx * 1.15 + hy * sway - P[0]) * Math.min(1, dt * 14); P[1] += (S[o + 1] + hy * 1.15 - hx * sway - P[1]) * Math.min(1, dt * 14); P[2] = S[o + 2]; P[3] = S[o + 3]; hold(P, 0, 0.12, 0);
      T[CARRY] += dt;
      const foe = t ? near0 : near1, fd = t ? d0 : d1, left = GOAL - S[o + 1] * a, wanted = n[WANT] === t;
      T[PRESS] = fd < 2.6 ? T[PRESS] + dt : Math.max(0, T[PRESS] - dt);
      if (left > 2 && left < (wanted ? 12 : 15) && Math.abs(S[o]) < 9 && T[CARRY] > 0.7 && (wanted || rnd() < dt * (left < 9 ? 2.4 : 0.8))) { // the shot
        n[GOES] = wanted ? 1 : 0; n[TO] = -1; T[REST] = 0.5;
        kick((rnd() - 0.5) * (wanted ? 1.3 : 2.6), a * (GOAL + 0.3), 24 + 6 * rnd()); lastShot = own; return;
      }
      if (n[WANT] >= 0 && !wanted && T[CARRY] > 1.2 || T[PRESS] > 1.5 && rnd() < dt * 1.6) { // he loses it
        n[OWNER] = foe; T[CARRY] = T[PRESS] = 0; T[REST] = 0.8; return;
      }
      if (T[CARRY] > 0.9 && (T[PRESS] > 0.5 && rnd() < dt * 3 || rnd() < dt * 0.45)) { // to whom?
        let best = -1, good = -1e9;
        for (let k = 0; k < 5; k++) { const j = t * 6 + k, q = j * F; if (j === own) continue; const d = Math.hypot(S[q] - S[o], S[q + 1] - S[o + 1]); if (d < 4 || d > 24) continue; const g = (S[q + 1] - S[o + 1]) * a - Math.abs(d - 11) * 0.5 + rnd() * 8; if (g > good) { good = g; best = j; } }
        if (best >= 0) { const q = best * F, d = Math.hypot(S[q] - P[0], S[q + 1] - P[1]), v = 15; kick(S[q] + S[q + 2] * d / v, S[q + 1] + S[q + 3] * d / v, v); n[TO] = best; T[REST] = 0.25; }
      }
      return;
    }
    // loose
    const was = P[1]; P[0] += P[2] * dt; P[1] += P[3] * dt; const drag = Math.exp(-dt * 0.35); P[2] *= drag; P[3] *= drag;
    const e = Math.sign(P[1]);
    if (Math.abs(was) < GOAL && Math.abs(P[1]) >= GOAL && Math.abs(P[0]) < 0.95 && T[REST] > 0) { // at the mouth of the goal
      if (n[GOES]) {
        const t = teamOf(lastShot); P[1] = e * (GOAL + 0.6); P[2] = P[3] = 0; goals[t]++; n[GOES] = 0; n[WANT] = -1; n[STATE] = SCORED; n[OWNER] = lastShot; n[TO] = t; T[TILL] = T[TIME] + 7; if (t === 0) T[CHEER] = 1; return;
      }
      P[1] = e * (GOAL - 1.2);
      if (rnd() < 0.4) { P[2] = P[3] = 0; T[CHEER] = Math.max(T[CHEER], 0.35); faceOff((e > 0 ? 1 : 3) + (rnd() < 0.5 ? 0 : 1)); return; }
      P[2] = (rnd() - 0.5) * 14; P[3] = -e * (3 + 5 * rnd());
    }
    hold(P, 0, 0.12, 0.6);
    if (T[REST] < 0.05) {
      for (let q = 0; q < 2; q++) { const i = q ? near1 : near0, o = i * F; if (n[TO] >= 0 && i !== n[TO] && rnd() > dt * 5) continue; if ((S[o] - P[0]) ** 2 + (S[o + 1] - P[1]) ** 2 < 1.9) { n[OWNER] = i; n[TO] = -1; T[CARRY] = T[PRESS] = 0; T[REST] = 0.4; break; } }
      if (n[TO] >= 0 && T[REST] < -2.2) n[TO] = -1;
    }
  }
  let lastShot = 0;

  function warm(dt) { // each side skates its rounds in its own half, one after the other, and slows down for a stretch
    for (let i = 0; i < 12; i++) {
      const t = teamOf(i), a = ahead(t), k = i % 6;
      if (k === 5) { go(i, Math.sin(T[TIME] * 0.9 + i) * 0.8, -a * (GOAL - 1), 2, dt); turn(i, a > 0 ? 0 : Math.PI, Math.min(1, dt * 3)); continue; }
      const w = (t ? -1 : 1) * (T[TIME] * 0.42 + k * 1.02 + Math.sin(T[TIME] * 0.21 + k) * 0.3); go(i, Math.cos(w) * (8.6 + k * 0.5), -a * (13.5 + Math.sin(w) * (8.8 + k * 0.3)), 5.4, dt);
    }
    for (let k = 0; k < 4; k++) go(12 + k, -11.5 + k * 0.1, -2.4 + k * 1.6, 2, dt);
    P[0] = 0; P[1] = -40;
  }

  function step(dt) {
    if (n[MODE] === OFF) return;
    for (let left = Math.min(dt, 0.25); left > 1e-6; left -= 0.034) {
      const d = Math.min(left, 0.034); T[TIME] += d; T[CHEER] = Math.max(0, T[CHEER] - d / 7);
      if (n[MODE] === WARM) warm(d); else game(d);
      for (let i = 0; i < SKATERS; i++) for (let j = i + 1; j < SKATERS; j++) { // nobody goes through another
        const a = i * F, b = j * F, dx = S[b] - S[a], dy = S[b + 1] - S[a + 1], q = dx * dx + dy * dy; if (q > 1 || q < 1e-9) continue;
        const r = Math.sqrt(q), p = (1 - r) * 0.5 * Math.min(1, d * 10), fa = i % 6 === 5 && i < 12 ? 0 : 1, fb = j % 6 === 5 && j < 12 ? 0 : 1; S[a] -= dx / r * p * fa; S[a + 1] -= dy / r * p * fa; S[b] += dx / r * p * fb; S[b + 1] += dy / r * p * fb;
      }
      for (let i = 0; i < SKATERS; i++) {
        const o = i * F; S[o] += S[o + VX] * d; S[o + 1] += S[o + VY] * d; hold(S, o, 0.45, 0);
        if (Math.abs(S[o]) < 1.5 && Math.abs(Math.abs(S[o + 1]) - GOAL - 0.5) < 0.95 && !(i % 6 === 5 && i < 12)) S[o] += (Math.sign(S[o]) || 1) * d * 8; // round the goals
        const v = Math.sqrt(S[o + VX] ** 2 + S[o + VY] ** 2); S[o + G] += d * (2.2 + v * 0.75);
        if (i % 6 !== 5 || i > 11) { if (v > 0.8) turn(i, Math.atan2(S[o + VX], S[o + VY]), Math.min(1, d * 6)); else if (n[MODE] === GAME) turn(i, Math.atan2(P[0] - S[o], P[1] - S[o + 1]), Math.min(1, d * 4)); }
      }
    }
  }
  return {
    S, P, goals, step,
    get cheer() { return T[CHEER]; }, get stopped() { return n[MODE] === GAME && n[STATE] !== LIVE; }, get scored() { return n[MODE] === GAME && n[STATE] === SCORED; },
    get wants() { return n[WANT]; },
    order(team) { n[WANT] = team; },
    /** side: 1: the home side plays to the north, -1: to the south. */
    mode(m, side = 1) { if (n[MODE] === m && n[SIDE] === side) return; n[MODE] = m; n[SIDE] = side; T[CHEER] = 0; n[WANT] = -1; if (m === GAME) { faceOff(0); setOut(); P[0] = P[1] = P[2] = P[3] = 0; } else if (m === WARM) { faceOff(0); setOut(); for (let k = 0; k < 40; k++) step(0.1); } },
  };
}
