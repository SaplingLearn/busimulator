// Those who ride in the car beside the player, or in the one he is in: people of the streets' crowd (src/people.js keeps some places in
// it for them), seated and standing at the places of src/tram-car.js. Farther off the trains have painted riders (src/tram-inside.js),
// as many as src/tram-car.js says; from there the first ones here are taken over, place by place.
//
// At a stop they change with those of src/people-sim.js: who comes in over the sill there and leaves the count goes on here with the
// same clothes, to a free seat; whoever is to get off stands up, walks to the door, and is one of the street's people from the
// moment that one appears there (people.dress()). So nobody comes out of nothing, as long as the simulation keeps to its times.
//
// Everything is in the car's own metres (d, w), so nobody trembles however fast it goes. Nobody walks through the player: they wait for
// him, look for another place, and only after some seconds squeeze past. Nothing is allocated from picture to picture.
import { CAR, CARS, DOORS, PLACES, SECTIONS, alightAt, alighting, fullness, hash, headingOf, lookOf, toCar, toWorld } from './tram-car.js';
import { POSE } from './poses.js';

const WALK = 1.05, FIRST = 25, DETAIL = 0.22; // m/s in the aisle; so many at most from the start (the rest of the places is for those who get on); share of the crowd's distance for the finest body
const SITS = [POSE.sit, POSE.sitPhone, POSE.sitPhone, POSE.sitLegs], STANDS = [POSE.stand, POSE.phone, POSE.phone, POSE.arms, POSE.wait];
const HERE = 1, IN = 2, OUT = 3, WAITS = 4;

export function createTramRiders({ people }) {
  const { crowd, riders: R } = people, M = R.most;
  const st = new Uint8Array(M), pl = new Int16Array(M).fill(-1), look = new Int32Array(M), door = new Int8Array(M), pose = new Uint8Array(M), d = new Float64Array(M), w = new Float64Array(M), h = new Float64Array(M), held = new Float32Array(M), sat = new Float32Array(M);
  const taken = new Int16Array(PLACES.length).fill(-1), mine = 30000; // (that number: the player or who is with him)
  const N = people.sim.N, was = new Uint8Array(N), wasLook = new Int32Array(N), wasD = new Float64Array(N), wasW = new Float64Array(N); // was: 1 came in from outside, 2 began in here
  const at = { x: 0, y: 0, z: 0, tx: 0, tz: 0 }, c2 = { d: 0, w: 0 }, asked = new Uint8Array(SECTIONS.length);
  let car = -1, count = 0, askedStop = -1;
  for (let i = 0; i < M; i++) crowd.setDetail?.(R.first + i, DETAIL);

  function put(i, lk) {
    look[i] = lk; crowd.setLook(R.first + i, people.lookNo(lk)); crowd.setVisible(R.first + i, true); crowd.setIdleTime?.(R.first + i, hash(lk, i) * 20); count++;
  }
  function drop(i) { if (!st[i]) return; st[i] = 0; if (pl[i] >= 0 && taken[pl[i]] === i) taken[pl[i]] = -1; pl[i] = -1; crowd.setVisible(R.first + i, false); count--; }
  const free = () => { for (let i = 0; i < M; i++) if (!st[i]) return i; return -1; };
  /** m along the car from the edge of a seat to where one stands before he sits down. */
  const before = (p) => (p.stand ? 0 : p.turn * Math.min(0.26, p.feet + 0.05));
  const settledPose = (i) => { const p = PLACES[pl[i]], l = p.stand ? STANDS : SITS; return l[look[i] % l.length]; };
  function clear() { for (let i = 0; i < M; i++) drop(i); taken.fill(-1); was.fill(0); car = -1; askedStop = -1; }
  /** Fill car c as full as the train P is. */
  function seed(P, c, busy, night) {
    clear(); car = c; const f = fullness(P, busy, night); let n = 0;
    for (let q = 0; q < PLACES.length && n < Math.min(FIRST, M); q++) {
      const p = PLACES[q]; if (SECTIONS[p.k].car !== c || p.rank >= f) continue;
      const i = n++; st[i] = HERE; pl[i] = q; taken[q] = i; d[i] = p.d; w[i] = p.w; h[i] = p.turn > 0 ? 0 : Math.PI; sat[i] = 1; held[i] = 0; put(i, lookOf(P.n * 2 + (P.dir > 0 ? 1 : 0), q)); pose[i] = settledPose(i); crowd.setPose(R.first + i, pose[i], true); crowd.setSpeed(R.first + i, 0);
    }
  }
  /** A free place: near (from), with a seat rather than without; not on the other side of the player (pd). */
  function freePlace(from, pd) {
    let best = -1, bd = Infinity;
    for (let q = 0; q < PLACES.length; q++) {
      const p = PLACES[q]; if (taken[q] >= 0 || SECTIONS[p.k].car !== car) continue;
      if (pd === pd && (pd - from) * (pd - p.d) < 0) continue;
      const e = Math.abs(p.d - from) + (p.stand ? 3.5 : 0) + hash(q, count) * 2; if (e < bd) { bd = e; best = q; }
    }
    return best;
  }
  /** One step towards (gd, gw), by way of the aisle; true once there. pd, pw: the player. */
  function walk(i, gd, gw, dt, pd, pw) {
    const lane = st[i] === OUT ? -0.1 : 0.1, dd = gd - d[i]; let md = 0, mw = 0, left = WALK * dt;
    const along = Math.abs(dd) > 0.12; if (!along && Math.abs(gw - w[i]) < 0.03) { d[i] = gd; w[i] = gw; crowd.setSpeed(R.first + i, 0); return true; }
    if (along) { const off = lane - w[i]; if (Math.abs(off) > 0.05 && Math.abs(w[i]) > 0.24) mw = Math.sign(off) * Math.min(left, Math.abs(off)); else { md = Math.sign(dd) * Math.min(left, Math.abs(dd)); mw = Math.max(-left * 0.4, Math.min(left * 0.4, off)); } }
    else { md = Math.max(-left * 0.5, Math.min(left * 0.5, dd)); mw = Math.sign(gw - w[i]) * Math.min(left, Math.abs(gw - w[i])); }
    const nd = d[i] + md, nw = w[i] + mw, a = (nd - pd) ** 2 + (nw - pw) ** 2, b = (d[i] - pd) ** 2 + (w[i] - pw) ** 2; let stop = a < 0.36 && a < b && held[i] < 5;
    for (let j = 0; j < M && !stop; j++) if (j !== i && st[j] === st[i] && st[j] > HERE && (d[j] - nd) ** 2 + (w[j] - nw) ** 2 < 0.2 && (d[j] - d[i]) * md + (w[j] - w[i]) * mw > 0 && held[i] < 3) stop = true; // behind the one before him
    if (stop) { held[i] += dt; crowd.setSpeed(R.first + i, 0); return false; }
    held[i] = Math.max(0, held[i] - dt * 0.3); d[i] = nd; w[i] = nw; const v = Math.sqrt(md * md + mw * mw) / dt, want = Math.atan2(-mw, md < 0 ? 1 : -1) * (Math.abs(md) < Math.abs(mw) ? 1 : 0) + (Math.abs(md) >= Math.abs(mw) ? (md < 0 ? 0 : Math.PI) : 0);
    const turn = Math.abs(md) < Math.abs(mw) ? (mw > 0 ? -Math.PI / 2 : Math.PI / 2) : want; let e = turn - h[i]; e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI; h[i] += e * Math.min(1, dt * 7); crowd.setSpeed(R.first + i, v);
    return false;
  }
  const show = (i, p) => { if (pose[i] !== p) { pose[i] = p; crowd.setPose(R.first + i, p); } };

  const place = (F, i) => { toWorld(F, d[i], w[i], CAR.floor, at); crowd.setTransform(R.first + i, at.x, at.y, at.z, headingOf(at) + h[i]); };
  /** Every picture. F: the frame of the train P; pd, pw: where the player is in the car's metres (NaN: far away). */
  function step(dt, F, P, pd, pw, busy) {
    if (car < 0) return;
    const { a, b } = CARS[car], u = P.u;
    if (P.stop !== askedStop) { askedStop = P.stop; asked.fill(0); for (let i = 0; i < M; i++) if (st[i] === OUT || st[i] === WAITS) { st[i] = IN; held[i] = 0; if (pl[i] < 0) { pl[i] = freePlace(d[i], NaN); if (pl[i] < 0) drop(i); else taken[pl[i]] = i; } } } // (who did not get out sits down again)
    // who is to get off gets up in time
    if (P.stop >= 0 && u >= 0 && dt > 0) for (let k = a; k < b; k++) {
      const n = alighting(P.dir, P.n, P.stop, k, busy); if (asked[k] >= n) continue;
      let best = -1, bd = Infinity; for (let i = 0; i < M; i++) if (st[i] === HERE && sat[i] >= 1) { const e = Math.abs(d[i] - SECTIONS[k].door) + Math.abs(w[i]) + (hash(look[i], P.stop) < 0.5 ? 1.5 : 0); if (e < bd) { bd = e; best = i; } }
      if (best < 0) { asked[k] = n; continue; }
      if (u < alightAt(k, asked[k]) - bd / WALK - 1.6) continue;
      asked[k]++; st[best] = OUT; door[best] = k; held[best] = 0;
    }
    // those who go through the doors, as src/people-sim.js has them
    if (P.stop >= 0) exchange(F, a, b, busy);
    for (let i = 0; i < M; i++) {
      if (!st[i]) continue; const s = R.first + i;
      if (st[i] === HERE) {
        const p = PLACES[pl[i]]; if (sat[i] < 1) { sat[i] = Math.min(1, sat[i] + dt / 1.1); d[i] = p.d - before(p) * (1 - sat[i]); }
        const to = p.turn > 0 ? 0 : Math.PI; let e = to - h[i]; e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI; h[i] += e * Math.min(1, dt * 6);
        if (Math.abs(e) < 0.25 || sat[i] >= 1) show(i, settledPose(i));
      } else if (st[i] === IN) {
        show(i, POSE.walk); const p = PLACES[pl[i]];
        if (walk(i, p.d - before(p), p.w, dt, pd, pw)) { st[i] = HERE; sat[i] = p.stand ? 1 : 0; crowd.setSpeed(s, 0); show(i, POSE.stand); }
        else if (held[i] > 1.5 && held[i] < 4) { const q = freePlace(d[i], pd); if (q >= 0) { taken[pl[i]] = -1; pl[i] = q; taken[q] = i; } held[i] = q >= 0 ? 0 : 4; }
      } else if (st[i] === OUT) {
        if (pl[i] >= 0) { // up first, then off
          const p = PLACES[pl[i]]; if (!p.stand && sat[i] > 0) { show(i, POSE.stand); sat[i] = Math.max(0, sat[i] - dt / 0.7); d[i] = p.d - before(p) * (1 - sat[i]); if (sat[i] > 0) { place(F, i); continue; } }
          taken[pl[i]] = -1; pl[i] = -1;
        }
        show(i, POSE.walk);
        if (walk(i, SECTIONS[door[i]].door, CAR.body + 0.05, dt, pd, pw)) { st[i] = WAITS; show(i, POSE.stand); }
      } else { let e = -Math.PI / 2 - h[i]; e -= Math.round(e / (2 * Math.PI)) * 2 * Math.PI; h[i] += e * Math.min(1, dt * 6); }
      place(F, i);
    }
  }
  function exchange(F, a, b) {
    const sim = people.sim, B = sim.shown ?? sim;
    for (let i = 0; i < sim.used; i++) {
      let inside = false;
      if (sim.state[i]) {
        const dx = B.x[i] - F.p[0], dz = B.z[i] - F.p[2]; if (dx * dx + dz * dz < 60 * 60) { toCar(F, B.x[i], B.z[i], c2); inside = c2.w < 1.7 && c2.w > -0.5 && c2.d > SECTIONS[a].d0 && c2.d < SECTIONS[b - 1].d0 + SECTIONS[b - 1].len; }
      }
      if (inside && (!was[i] || wasLook[i] === sim.look[i])) {
        if (!was[i]) { // here for the first time: from outside, or out of the car
          was[i] = c2.w > 1.05 ? 1 : 2; wasLook[i] = sim.look[i];
          if (was[i] === 2) { let best = -1, bd = 1e9; for (let j = 0; j < M; j++) if (st[j] === OUT || st[j] === WAITS || st[j] === HERE) { const e = Math.abs(d[j] - c2.d) + Math.abs(w[j] - c2.w) + (st[j] === HERE ? 8 : 0); if (e < bd) { bd = e; best = j; } } if (best >= 0 && bd < 12) { people.dress(i, look[best]); drop(best); } }
        }
        wasD[i] = c2.d; wasW[i] = c2.w;
      } else if (was[i]) {
        if (was[i] === 1 && wasW[i] < 0.95) { // he has gone in
          const j = free(), q = j < 0 ? -1 : freePlace(wasD[i], NaN);
          if (q >= 0) { st[j] = IN; pl[j] = q; taken[q] = j; d[j] = wasD[i]; w[j] = wasW[i]; h[j] = Math.PI / 2; held[j] = 0; sat[j] = 0; pose[j] = POSE.walk; put(j, wasLook[i]); crowd.setPose(R.first + j, POSE.walk, true); crowd.setSpeed(R.first + j, WALK); }
        }
        was[i] = 0;
      }
    }
  }
  /** Moves p { d, w } out of whoever stands about in here, softly; true if it had to. */
  function push(p) {
    let hit = false;
    for (let i = 0; i < M; i++) {
      if (!st[i] || (st[i] === HERE && pl[i] >= 0 && !PLACES[pl[i]].stand)) continue;
      const x = p.d - d[i], y = p.w - w[i], l = Math.sqrt(x * x + y * y), r = 0.4; if (l >= r || l < 1e-4) continue;
      const k = Math.min(r - l, 0.03) / l; p.d += x * k; p.w += y * k; hit = true;
    }
    return hit;
  }
  return {
    seed, clear, step, push, freePlace: (from) => freePlace(from, NaN), isFree: (q) => taken[q] < 0, take(q) { taken[q] = mine; }, leave(q) { if (taken[q] === mine) taken[q] = -1; },
    get car() { return car; }, get count() { return count; }, get walking() { let n = 0; for (let i = 0; i < M; i++) if (st[i] > HERE) n++; return n; }, st, d, w, pl, DOORS,
  };
}
