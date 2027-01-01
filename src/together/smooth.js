// How a friend walks as smoothly as somebody who is really here: what is sent of a walk, and how it is made whole again. Pure, no allocation per picture.
//
//   const knots = createKnots()                     at the one who walks
//     knots.step(t, me, busy) -> state or null      once a picture. me: { x, y, z, h, mode, pose, cut, away }, t: s, the time of the picture (what
//                                                   requestAnimationFrame says: the player goes by the same). What comes back is to be sent
//                                                   (one object, used again); null: what was sent is still near enough. busy: the line is full, only what matters now
//     knots.again()                                 the next one is the first again (another line)
//   const smooth = createSmooth(most)               at the one who sees them
//     smooth.push(i, state, T, was)                 a state of friend i came at T. was: it is how the room last saw him, from no telling when
//     smooth.sample(i, T, out) -> boolean           where he is now: out.x, y, z, h, v (m/s, backwards: below nothing), mode, pose, away, fresh (put there, not walked); false: nothing known
//     smooth.quiet(i, T) -> s                       since anything came       smooth.clear(i)
//
// The walker keeps the places of the last pictures and sends one as soon as the curve between the last one sent and now would miss any of them by more than MISS; a straight walk is four a second.
// The other one shows him `late` s ago, on a curve through places and speeds (Hermite), so that the next place is there before it is needed. How late follows from the line: a bad one shows him
// a little later, not with jerks. The clocks need not agree: the smallest delay seen counts as none. Where nothing comes he goes on for a moment, slower and slower, and stands; what comes
// then is caught up with gently. Who was put somewhere (a door, a tram, the map) is put there here too.
import { WRAP } from './wire.js';

export const KNOTS = {
  miss: 0.04, turn: 0.16,      // m, rad: so far the curve may be off before another place is sent
  every: 0.25, least: 0.1,     // s between two: walking straight on; at most so often
  again: 0.5, still: 5,        // s after coming to stand, once more; and then "still here"
  each: 7, reserve: 13, spare: 3, // a second, at once, and kept for starting, stopping and waving: a little under what the room lets through (./room.js)
};
export const SMOOTH = {
  late: 0.33, latest: 1,       // s: how long ago he is shown, at the least and at the most
  spare: 0.05,                 // s more than what the line has needed of late
  calm: 0.06,                  // 1/s: how fast a bad moment of the line is forgotten
  creep: 0.001,                // the smallest delay goes up by so much a second: clocks drift, ways change
  bend: 0.12,                  // of the time: so much faster or slower he may go to come to the right lateness
  on: 0.4,                     // s he goes on when nothing comes
  jump: 12, fast: 15,          // m, m/s: farther and faster than that nobody walks: put there
  hole: 0.6, goes: 7,          // s without a word between two places; m/s he then makes up for it at
  ease: 6, makes: 2.6, off: 3, // 1/s: how a wrong guess goes away, at so many m/s at most; m: farther off than that it is no guess
  lost: 0.985,                 // of the widest gap between two places, kept from one to the next: a line that loses some is waited for
};
const TAU = 2 * Math.PI, wrap = (a) => a - Math.round(a / TAU) * TAU, clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Between a and b (two places of R numbers each in `a`), u 0..1, long s. Written to p[0..2] = x, y, z. */
const p = new Float64Array(3);
function curve(A, a, b, u, long) {
  const u2 = u * u, u3 = u2 * u, h1 = 2 * u3 - 3 * u2 + 1, h2 = u3 - 2 * u2 + u, h3 = 1 - h1, h4 = u3 - u2;
  p[0] = h1 * A[a + X] + h2 * long * A[a + VX] + h3 * A[b + X] + h4 * long * A[b + VX];
  p[2] = h1 * A[a + Z] + h2 * long * A[a + VZ] + h3 * A[b + Z] + h4 * long * A[b + VZ];
  p[1] = A[a + Y] + (A[b + Y] - A[a + Y]) * u;
}
const T_ = 0, X = 1, Y = 2, Z = 3, H = 4, VX = 5, VZ = 6, MODE = 7, POSE_ = 8, FLAGS = 9, R = 10; // the numbers of a place

// ---- at the one who walks ------------------------------------------------------------------------------------------------------------------------
export function createKnots(K = KNOTS) {
  const N = 48, A = new Float64Array((N + 2) * R), LAST = N * R, NOW = (N + 1) * R; // the pictures since the last one sent, in order; that one; this one
  const out = { t: 0, x: 0, y: 0, z: 0, vx: 0, vz: 0, h: 0, mode: 0, pose: 0, cut: false, away: false };
  let n = 0, had = false, sentAt = -1e9, left = K.reserve, lastT = NaN, settled = true, told = false, owed = false; // told: and said once more that he stands; owed: he was put somewhere and it could not be said
  const put = (o, t, s, vx, vz) => { A[o + T_] = t; A[o + X] = s.x; A[o + Y] = s.y; A[o + Z] = s.z; A[o + H] = s.h; A[o + VX] = vx; A[o + VZ] = vz; A[o + MODE] = s.mode; A[o + POSE_] = s.pose; A[o + FLAGS] = (s.cut ? 1 : 0) | (s.away ? 2 : 0); };
  function give(o) {
    out.t = A[o + T_]; out.x = A[o + X]; out.y = A[o + Y]; out.z = A[o + Z]; out.h = A[o + H]; out.vx = A[o + VX]; out.vz = A[o + VZ]; out.mode = A[o + MODE]; out.pose = A[o + POSE_]; out.cut = !!(A[o + FLAGS] & 1); out.away = !!(A[o + FLAGS] & 2);
    if (o !== LAST) A.copyWithin(LAST, o, o + R);
    sentAt = A[NOW + T_]; left -= 1; had = true; told = settled && Math.hypot(A[LAST + VX], A[LAST + VZ]) < 0.02; settled = Math.hypot(A[LAST + VX], A[LAST + VZ]) < 0.02;
    return out;
  }
  /** Pictures up to the one sent are done with. */
  function forget(upTo) { let k = 0; while (k < n && A[k * R + T_] <= upTo + 1e-9) k++; if (k) { A.copyWithin(0, k * R, n * R); n -= k; } }
  /** How far the curve from the last one sent to this picture misses those in between: 1 is as much as may be. */
  function misses() {
    const a = LAST, b = NOW, long = A[b + T_] - A[a + T_]; if (!(long > 0)) return 0;
    let worst = 0; const dh = wrap(A[b + H] - A[a + H]);
    for (let k = 0; k < n; k++) { const o = k * R, u = (A[o + T_] - A[a + T_]) / long; curve(A, a, b, u, long); worst = Math.max(worst, Math.hypot(p[0] - A[o + X], p[2] - A[o + Z]) / K.miss, Math.abs(wrap(A[o + H] - A[a + H] - dh * u)) / K.turn, Math.abs(p[1] - A[o + Y]) / 0.25); }
    return worst;
  }
  function step(t, me, busy = false) {
    const dt = t - lastT, b = NOW, prev = n ? (n - 1) * R : LAST;
    if (had && !(dt > 0)) return null;
    left = Math.min(K.reserve, left + K.each * clamp(dt || 0, 0, 5)); lastT = t;
    const moved = had ? Math.hypot(me.x - A[prev + X], me.z - A[prev + Z]) : 0, cut = !had || me.cut || owed || (moved > 1.5 && moved / dt > 40);
    const vx = cut ? 0 : (me.x - A[prev + X]) / dt, vz = cut ? 0 : (me.z - A[prev + Z]) / dt, was = Math.hypot(A[NOW + VX], A[NOW + VZ]);
    put(b, t, me, vx, vz); if (cut) A[b + FLAGS] |= 1;
    const turned = !had || cut || A[b + MODE] !== A[LAST + MODE] || A[b + POSE_] !== A[LAST + POSE_] || ((A[b + FLAGS] ^ A[LAST + FLAGS]) & 2);
    if (turned) { // at once, whatever else
      if (left < 1 || (busy && !cut)) { owed = cut; keep(); return null; }
      owed = false; n = 0; return give(NOW);
    }
    const speed = Math.hypot(vx, vz), stands = speed < 0.03, since = t - A[LAST + T_], away = Math.hypot(me.x - A[LAST + X], me.z - A[LAST + Z]), round = Math.abs(wrap(me.h - A[LAST + H]));
    if (stands && settled && away < 0.015) { // as the other one has it
      if (round > K.turn || (round > 0.03 && was < 0.03 && since > 0.4)) { if (!busy && t - sentAt >= K.least && left >= K.spare) { A[NOW + VX] = A[NOW + VZ] = 0; n = 0; return give(NOW); } keep(); return null; }
      if (t - sentAt >= (told ? K.still : K.again)) { A[NOW + VX] = A[NOW + VZ] = 0; n = 0; return give(NOW); }
      // (nothing to keep of who stands but the last picture: from there he will set out)
      n = 0; keep(); return null;
    }
    if (settled && !stands && since > K.least && n) { // he sets out: until the picture before he stood
      A[prev + VX] = A[prev + VZ] = 0; const at = A[prev + T_]; if (left >= 1 && !busy) { const s = give(prev); forget(at); keep(); settled = false; return s; }
    }
    if (stands && !settled) { // he has come to stand
      if (t - sentAt >= K.least * 0.6 && left >= 1 && !busy) { A[NOW + VX] = A[NOW + VZ] = 0; n = 0; return give(NOW); }
      keep(); return null;
    }
    if (busy || left < K.spare) { keep(); return null; }
    if (misses() > 1 && n) {
      const at = A[prev + T_];
      if (at - A[LAST + T_] >= K.least && t - sentAt >= K.least) { A[prev + VX] = (A[prev + VX] + vx) / 2; A[prev + VZ] = (A[prev + VZ] + vz) / 2; const s = give(prev); forget(at); keep(); return s; }
      if (since >= K.least && t - sentAt >= K.least) { n = 0; return give(NOW); }
      keep(); return null;
    }
    if (since >= K.every) { n = 0; return give(NOW); }
    keep(); return null;
  }
  function keep() { if (n === N) { A.copyWithin(R, 2 * R, N * R); n--; } A.copyWithin(n * R, NOW, NOW + R); n++; }
  return { step, again() { had = false; n = 0; } };
}

// ---- at the one who sees them --------------------------------------------------------------------------------------------------------------------
export function createSmooth(most, S = SMOOTH) {
  const Q = 8, A = new Float64Array(most * Q * R), n = new Uint8Array(most), known = new Uint8Array(most); // known: 1 only how the room saw him, 2 himself
  // off: own clock less his, by the quickest message; slack: s the line has needed on top of that lately; late: s he is shown after the quickest; play: his time that is shown now
  const f = () => new Float64Array(most), off = f(), slack = f(), gap = f(), play = f(), came = f(), seen = f(), sx = f(), sy = f(), sz = f(), sh = f(), ux = f(), uz = f(), rx = f(), ry = f(), rz = f(), rh = f(), v = f();
  const state = new Uint8Array(most), bent = new Uint8Array(most), on = f(); // state: 0 never shown, 1 shown; bent: a guess was shown and now he is known; on: the place he goes from, by its time

  function clear(i) { n[i] = known[i] = state[i] = bent[i] = 0; slack[i] = gap[i] = rx[i] = ry[i] = rz[i] = rh[i] = ux[i] = uz[i] = v[i] = 0; }
  const put = (o, t, s) => { A[o + T_] = t; A[o + X] = s.x; A[o + Y] = s.y; A[o + Z] = s.z; A[o + H] = s.h; A[o + VX] = s.vx; A[o + VZ] = s.vz; A[o + MODE] = s.mode; A[o + POSE_] = s.pose; A[o + FLAGS] = (s.cut ? 1 : 0) | (s.away ? 2 : 0); };

  function push(i, s, T, was = false) {
    const base = i * Q * R;
    if (was) { if (known[i] === 2) return; n[i] = 1; put(base, 0, s); A[base + VX] = A[base + VZ] = 0; known[i] = 1; came[i] = T; return; }
    if (known[i] !== 2) { n[i] = 0; known[i] = 2; off[i] = T - s.t; slack[i] = 0; came[i] = T; play[i] = s.t - S.late; bent[i] = 1; }
    const t = s.t + WRAP * Math.round((T - off[i] - s.t) / WRAP), apart = Math.max(0, T - came[i]), late = T - t;
    off[i] = Math.min(late, off[i] + S.creep * Math.min(apart, 30)); slack[i] = Math.max(slack[i] * Math.exp(-S.calm * apart), Math.min(1, late - off[i])); came[i] = T;
    let k = n[i]; while (k > 0 && A[base + (k - 1) * R + T_] > t) k--;
    if (k > 0 && Math.abs(A[base + (k - 1) * R + T_] - t) < 0.002) return; // (the same once more)
    if (n[i] === Q) { if (k === 0) return; A.copyWithin(base, base + R, base + Q * R); n[i]--; k--; }
    const at = base + k * R; A.copyWithin(at + R, at, base + n[i] * R); put(at, t, s); n[i]++;
    if (k === n[i] - 1 && k > 0) { const was_ = at - R, moving = Math.hypot(A[was_ + VX], A[was_ + VZ]) > 0.02; if (moving) gap[i] = Math.max(gap[i] * S.lost, Math.min(0.5, t - A[was_ + T_])); }
    if (k < n[i] - 1 || (k > 0 && play[i] > A[at - R + T_])) bent[i] = 1; // what is shown just now was a guess, or has become another curve
  }

  /** Where he is at time t of his own; false: that is a guess. Sets p, hh, from. */
  let hh = 0, from = 0;
  function at(i, t) {
    const base = i * Q * R; let k = n[i] - 1; while (k > 0 && A[base + k * R + T_] > t) k--;
    const a = from = base + k * R, b = a + R; hh = A[a + H];
    if (t <= A[a + T_]) { p[0] = A[a + X]; p[1] = A[a + Y]; p[2] = A[a + Z]; return true; }
    const speed = Math.hypot(A[a + VX], A[a + VZ]);
    if (k === n[i] - 1) { const s = Math.min(S.on, t - A[a + T_]), g = s - (s * s) / (2 * S.on); p[0] = A[a + X] + A[a + VX] * g; p[1] = A[a + Y]; p[2] = A[a + Z] + A[a + VZ] * g; return speed < 0.02; }
    const long = A[b + T_] - A[a + T_], far = Math.hypot(A[b + X] - A[a + X], A[b + Z] - A[a + Z]);
    if (A[b + FLAGS] & 1 || (far > S.jump && far / long > S.fast)) { const s = Math.min(S.on, t - A[a + T_]), g = s - (s * s) / (2 * S.on); p[0] = A[a + X] + A[a + VX] * g; p[1] = A[a + Y]; p[2] = A[a + Z] + A[a + VZ] * g; return true; } // until he is put there
    let u = (t - A[a + T_]) / long, over = long;
    if (long > S.hole && speed < 0.05) { over = Math.min(long, Math.max(0.25, far / S.goes)); u = Math.max(0, 1 - (A[b + T_] - t) / over); } // he stood, and the place he set out from is missing
    curve(A, a, b, u, over); hh = A[a + H] + wrap(A[b + H] - A[a + H]) * u;
    return true;
  }

  function sample(i, T, out) {
    if (!n[i]) return false;
    const dt = state[i] ? Math.max(0, T - seen[i]) : 0; seen[i] = T;
    const first = !state[i], base = i * Q * R;
    if (known[i] === 1) play[i] = 0; else {
      const late = clamp(Math.max(gap[i], 0.25) + slack[i] + S.spare, S.late, S.latest), to = T - off[i] - late, by = to - play[i] - dt;
      if (first || Math.abs(by) > 1.2) { play[i] = to; bent[i] = 1; } else play[i] += dt + clamp(by * dt * 3, -S.bend * dt, S.bend * dt);
    }
    const sure = at(i, play[i]), a = from, put_ = !first && A[a + T_] !== on[i] && (A[a + FLAGS] & 1) === 1;
    if (first || put_) { rx[i] = ry[i] = rz[i] = rh[i] = 0; bent[i] = 0; } else if (bent[i]) {
      rx[i] = sx[i] + ux[i] * dt - p[0]; rz[i] = sz[i] + uz[i] * dt - p[2]; ry[i] = sy[i] - p[1]; rh[i] = wrap(sh[i] - hh); bent[i] = 0;
      if (rx[i] * rx[i] + rz[i] * rz[i] > S.off * S.off) { rx[i] = ry[i] = rz[i] = rh[i] = 0; out.fresh = true; }
    }
    const wrong = Math.hypot(rx[i], rz[i]), k = Math.max(Math.exp(-S.ease * dt), wrong > 0 ? 1 - (S.makes * dt) / wrong : 0), e = Math.exp(-S.ease * dt); rx[i] *= k; rz[i] *= k; ry[i] *= e; rh[i] *= e * e;
    const x = p[0] + rx[i], y = p[1] + ry[i], z = p[2] + rz[i], h = wrap(hh + rh[i]), leap = first || put_ || Math.hypot(x - sx[i], z - sz[i]) > S.off;
    if (leap) { ux[i] = uz[i] = v[i] = 0; } else if (dt > 0) {
      ux[i] = (x - sx[i]) / dt; uz[i] = (z - sz[i]) / dt;
      const ahead = -ux[i] * Math.sin(h) - uz[i] * Math.cos(h), speed = Math.hypot(ux[i], uz[i]); v[i] += ((ahead < -0.3 * speed ? -speed : speed) - v[i]) * Math.min(1, dt * 14);
    }
    sx[i] = x; sy[i] = y; sz[i] = z; sh[i] = h; state[i] = 1; on[i] = A[a + T_];
    out.x = x; out.y = y; out.z = z; out.h = h; out.v = Math.abs(v[i]) < 0.02 ? 0 : v[i]; out.mode = A[a + MODE]; out.pose = A[a + POSE_]; out.away = !!(A[a + FLAGS] & 2); out.fresh = leap; out.sure = sure; out.t = play[i];
    return true;
  }
  return { push, sample, clear, quiet: (i, T) => (n[i] ? T - came[i] : Infinity), lateness: (i) => clamp(Math.max(gap[i], 0.25) + slack[i] + S.spare, S.late, S.latest), newest(i, out) { if (!n[i]) return false; const o = (i * Q + n[i] - 1) * R; out.x = A[o + X]; out.y = A[o + Y]; out.z = A[o + Z]; out.mode = A[o + MODE]; return true; } };
}
