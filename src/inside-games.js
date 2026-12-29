// The balls of the games that are played in a building: from hand to hand, bounced, at the basket, over the net, against the wall.
//
//   createGames(I) -> [game] or null     I: a building with its people (src/interiors-people.js); the games: src/inside-gym.js
//   game.play(seconds, dt, turnTo)       the ball, and those who stand look after it (turnTo(person, heading))
//
// A ball is a piece of the building's furniture that moves: no mesh and no draw call of its own. A game goes from throw to throw. A throw
// has one who has the ball, one who gets it, and flights between them; both may be running, so every flight ends where the hand is by
// then: the curve of a throw of that length in time, laid between two points of which the second one moves. Fewer than two there: it lies.
// Everything is in the building's own metres. No allocation while playing.
import { GYM_GAMES } from './inside-gym.js';
import { POSE } from './poses.js';
import { hash } from './inside-places.js';

const GAMES = { 'way/102385045': GYM_GAMES }, G = 9.81, R = 0.12; // R: the piece's own radius (tools/interiors/kit/sport.py)
const START = 0, LONG = 1, FROM = 2, TO = 3, KIND = 4, HOLD = 5, FLY = 6, AIM = 7, COUNT = 8, TOUCH = 9; // (TOUCH: of a team on the ball; at the basket how far the throw has come)
// of a throw: see next()
const PASS = 0, SHOT = 1, MISS = 2;
const rise = (t, T) => 0.5 * G * t * (T - t); // how far over the straight line between its ends a throw is
const mix = (a, b, t) => a + (b - a) * t;

export function createGames(I) {
  const list = GAMES[I.data.ref]; if (!list) return null;
  const out = [];
  for (const g of list) {
    const room = I.data.rooms.findIndex((r) => r.name === g.room), who = [];
    I.places.forEach((p, i) => { if (p.game === g.id) { who.push(i); p.plain = p.act; } });
    const ball = I.byRoom[room]?.find((it) => Math.hypot(it.x - g.rest[0], it.z + g.rest[1]) < 0.25 && Math.abs(it.y - I.data.rooms[room].y - R) < 0.05);
    if (!ball || who.length < 2) { console.warn(`inside: no ball or nobody for ${g.id}`); continue; }
    out.push(createGame(I, g, room, who, ball));
  }
  return out;
}

function createGame(I, g, room, who, ball) {
  const y = I.data.rooms[room].y, r = R * g.size, W = new Float64Array(10), A = new Float64Array(3), B = new Float64Array(3), Q = new Float64Array(3), n = who.length;
  W[START] = -1; I.moveBall(ball, g.rest[0], y + r, -g.rest[1], g.size);
  const at = (k) => I.places[who[k]], rnd = (k) => hash(who[0], W[COUNT], k);
  const heading = (p) => (p.path ? p.way[p.path.length * 5 + 8] : p.h ?? (p.h = p.turn + Math.PI + I.data.yaw));
  /** The point `ahead` of player k and to his right, `up` over the floor. */
  function hand(k, ahead, right, up, o) {
    const p = at(k), h = heading(p) - I.data.yaw, X = I.spots[who[k] * 3] - I.data.x, Z = I.spots[who[k] * 3 + 2] - I.data.z, s = Math.sin(h), c = Math.cos(h);
    o[0] = X * I.cos - Z * I.sin - s * ahead + c * right; o[1] = y + up; o[2] = X * I.sin + Z * I.cos - c * ahead - s * right;
  }
  const reach = (k, o) => { if (g.kind === 'volley') hand(k, 0.18, 0, 2.12, o); else if (g.kind === 'wall') hand(k, 0.35, 0.45, 0.85, o); else hand(k, 0.34, 0, 1.14, o); };
  const apart = (a, b) => { reach(a, A); reach(b, B); return Math.hypot(A[0] - B[0], A[2] - B[2]); };
  /** Somebody else who is there and whom `ok` allows (kept: the one asked last), or -1. */
  function other(than, ok) {
    let best = -1, least = Infinity;
    for (let k = 0; k < n; k++) if (k !== than && at(k).on && ok(k)) { const q = rnd(k + 5); if (q < least) { least = q; best = k; } }
    return best;
  }
  const any = () => true, close = (k) => apart(W[FROM], k) < 9;
  const mine = (k) => side(k) === side(W[FROM]), theirs = (k) => side(k) !== side(W[FROM]);
  const side = (k) => { reach(k, B); return -B[2] > g.net ? 1 : 0; };
  /** The next throw: from whom, to whom, what kind, how long he keeps it (HOLD) and how long it flies (FLY), all of it LONG. False: nobody to play with. */
  function next(from) {
    W[COUNT]++; W[FROM] = from; W[KIND] = PASS;
    if (g.kind === 'volley') {
      const over = W[TOUCH] >= 2 || W[TOUCH] > 0 && rnd(1) < 0.3;
      let to = other(from, over ? theirs : mine); if (to < 0) to = other(from, any);
      if (to < 0) return false;
      W[TOUCH] = side(to) === side(from) ? W[TOUCH] + 1 : 0;
      W[TO] = to; W[HOLD] = 0; W[FLY] = 0.95 + 0.055 * apart(from, to); W[LONG] = W[FLY];
      return true;
    }
    let to = other(from, g.kind === 'wall' ? any : close); if (to < 0) to = other(from, any);
    if (to < 0) return false;
    W[TO] = to;
    if (g.kind === 'wall') { // to the wall, down to the floor, up to the other's racket
      reach(from, A); W[AIM] = 1.0 + 1.3 * rnd(2); W[HOLD] = 0; W[FLY] = 0.05 + Math.abs((g.wall[0] ? -A[2] : A[0]) - g.wall[1]) / 13; W[LONG] = W[FLY] * 2.2 + 0.55;
      return true;
    }
    W[TOUCH] = 0; W[HOLD] = 1.1 + 1.9 * rnd(2); W[FLY] = passing(); W[LONG] = W[HOLD] + W[FLY];
    reach(from, A);
    for (let k = 0; k < 2; k++) {
      const d = Math.hypot(A[0] - g.hoops[k][0], A[2] + g.hoops[k][1]);
      if (d < 1.4 || d > 7.5 || rnd(3) > 0.6) continue;
      // at the basket: whoever is nearest to it gets the ball afterwards
      W[AIM] = k; W[KIND] = rnd(4) < 0.55 ? SHOT : MISS; W[FLY] = 0.75 + 0.05 * d;
      W[LONG] = W[HOLD] + W[FLY] + (W[KIND] === SHOT ? DROP : 0) + rebound();
    }
    return true;
  }
  const passing = () => 0.3 + 0.065 * apart(W[FROM], W[TO]);
  /** Who gets the ball under the basket: the nearest but the one who threw. How long it is on its way to him. */
  function rebound() {
    const h = g.hoops[W[AIM]]; let least = Infinity;
    for (let j = 0; j < n; j++) if (j !== W[FROM] && at(j).on) { reach(j, B); const e = Math.hypot(B[0] - h[0], B[2] + h[1]); if (e < least) { least = e; W[TO] = j; } }
    return 0.5 + 0.08 * least;
  }
  const DROP = Math.sqrt(2 * (3.0 - r) / G);
  /** The ball t of T seconds on its way from A to B. */
  const fly = (t, T) => { const s = Math.min(1, t / T); Q[0] = mix(A[0], B[0], s); Q[2] = mix(A[2], B[2], s); Q[1] = mix(A[1], B[1], s) + rise(Math.min(t, T), T); };
  const ring = (o, off) => { const h = g.hoops[W[AIM]]; o[0] = h[0] + off; o[1] = y + 3.07 + (off ? r : 0); o[2] = -h[1]; };

  function basket(t) {
    const from = W[FROM], hold = W[HOLD], p = at(from), shoots = W[KIND] !== PASS;
    if (t < hold) { // keeps it before his chest or bounces it beside him; at the end up for the shot
      reach(from, A);
      const w = p.path ? Math.max(0, Math.min(1, t / 0.3, (hold - t) / 0.3)) : 0, up = shoots ? Math.max(0, 1 - (hold - t) / 0.35) : 0;
      if (w > 0) { hand(from, 0.42, 0.3, 0, B); const q = (t * 1.7) % 1; B[1] = y + r + 0.78 * 4 * q * (1 - q); }
      for (let k = 0; k < 3; k++) Q[k] = mix(A[k], B[k], w);
      Q[1] += 0.9 * up;
      return;
    }
    // both have run on since: how far is it now?
    if (W[TOUCH] === 0) { W[TOUCH] = 1; if (!shoots) { W[FLY] = passing(); W[LONG] = hold + W[FLY]; } }
    t -= hold; reach(from, A);
    if (!shoots) { reach(W[TO], B); fly(t, W[FLY]); return; }
    A[1] += 0.9; const off = W[KIND] === MISS ? 0.24 : 0;
    ring(B, off);
    if (t < W[FLY]) { fly(t, W[FLY]); return; }
    t -= W[FLY]; if (W[TOUCH] === 1) { W[TOUCH] = 2; W[LONG] = hold + W[FLY] + (off ? 0 : DROP) + rebound(); }
    ring(A, off);
    if (!off) {
      if (t < DROP) { Q[0] = A[0]; Q[2] = A[2]; Q[1] = Math.max(y + r, A[1] - 0.5 * G * t * t); return; }
      t -= DROP; A[1] = y + r;
    }
    reach(W[TO], B); fly(t, W[LONG] - hold - W[FLY] - (off ? 0 : DROP));
  }
  function wall(t) {
    const a = g.wall[0] ? 2 : 0, b = 2 - a, f = W[FLY], level = g.wall[0] ? -g.wall[1] : g.wall[1];
    reach(W[FROM], A); reach(W[TO], B);
    const x = level + Math.sign(A[a] - level) * r, side = mix(A[b], B[b], 0.45), back = B[a], over = B[b], high = B[1];
    if (t < f) { B[a] = x; B[b] = side; B[1] = y + W[AIM]; fly(t, f); return; }
    t -= f; A[a] = x; A[b] = side; A[1] = y + W[AIM];
    const T = f * 1.2, fx = mix(x, back, 0.62), fs = mix(side, over, 0.62);
    if (t < T) { B[a] = fx; B[b] = fs; B[1] = y + r; const s = t / T; Q[a] = mix(x, fx, s); Q[b] = mix(side, fs, s); Q[1] = mix(A[1], B[1], s * s); return; }
    A[a] = fx; A[b] = fs; A[1] = y + r; B[a] = back; B[b] = over; B[1] = high; fly(t - T, W[LONG] - f - T);
  }
  function play(now, dt, turnTo) {
    let there = 0; for (let k = 0; k < n; k++) if (at(k).on) there++;
    if (there < 2) {
      if (W[START] !== -1) { W[START] = -1; I.moveBall(ball, g.rest[0], y + r, -g.rest[1], g.size); for (let k = 0; k < n; k++) at(k).act = at(k).plain; }
      return;
    }
    let t = now - W[START];
    if (W[START] < 0 || t < 0 || t > W[LONG] + 2 || !at(W[FROM]).on || !at(W[TO]).on) { W[TOUCH] = 0; if (!next(other(-1, any))) return; W[START] = now; t = 0; }
    while (t >= W[LONG]) { const long = W[LONG]; if (!next(W[TO])) return; W[START] += long; t -= long; }
    if (g.kind === 'basket') basket(t); else if (g.kind === 'wall') wall(t); else { reach(W[FROM], A); reach(W[TO], B); fly(t, W[FLY]); }
    I.moveBall(ball, Q[0], Q[1], Q[2], g.size);
    for (let k = 0; k < n; k++) {
      const p = at(k); if (p.path || !p.on) continue;
      if (g.kind === 'volley') p.act = k === W[TO] && t > W[LONG] - 0.4 || k === W[FROM] && t < 0.3 ? POSE.cheer : p.plain;
      else p.act = k === W[FROM] && t < W[HOLD] || k === W[TO] && t > W[LONG] - 0.35 ? POSE.hold : p.plain;
      hand(k, 0, 0, 0, A); const dx = Q[0] - A[0], dz = Q[2] - A[2]; if (dx * dx + dz * dz < 0.3) continue;
      const h = heading(p), to = Math.atan2(-dx, -dz) + I.data.yaw - h, a = to - Math.round(to / (2 * Math.PI)) * 2 * Math.PI, most = 4 * dt;
      turnTo(p, h + Math.max(-most, Math.min(most, a)));
    }
  }
  return { room, play, ball, id: g.id, get state() { return W; } };
}
