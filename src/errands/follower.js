// Who goes with the player: a dog on its lead, somebody who wants to be walked to a building. Pure: no picture, no three.js.
//
//   const f = createFollower(world, FOLLOW.dog)
//   f.start(x, y, z, h)                begins where the thing stood (in sight), or f.join(player) beside the player (after a reload)
//   f.step(dt, player, away)           player: { x, y, z, vx, vz }; away: he is in a building or in the air: it waits
//   f.x .y .z .h .v .vx .vz            where it is; f.dist: m to the player; f.waiting: a car is coming; f.behind: it cannot follow
//
// world = { free(x, z, r, y) -> may a body of radius r stand there with its feet at y?, height(x, z, from), road(x, z) -> m to the road
//           or the rails, < 0 on them, obstacles (src/obstacles.js) or null, seen(x, y, z) -> can the camera see it?, net, banned }
//
// It walks where the player walked: his way is kept as a trail of points STEP apart, every one of which had room for a wider body
// than its own. It cuts a corner only where the straight line is free, level and leads over no road, and walks beside him
// where there is room for two. Before a road it looks for cars and waits. What the trail cannot tell (he came out of
// another door, was put somewhere else) it finds on the walking map. It is never put anywhere while somebody could see it.
import { KIND, STOREY } from '../obstacles.js';

export const FOLLOW = {
  dog: { r: 0.22, gap: 1.25, run: 7.4, side: -0.72, back: 0.3, accel: 7, turn: 8 },
  person: { r: 0.27, gap: 1.15, run: 5, side: 0.82, back: 0.12, accel: 4.5, turn: 5 },
};
const STEP = 0.4, MOST = 6000;     // m between two points of the trail; how many are kept (2.4 km)
const AHEAD = 12;                  // points looked ahead for a short cut
const CLIMB = 0.3;                 // m up or down in a stride
const JUMP = 8;                    // m in one picture: he did not walk there
const PUT = 40;                    // m in one picture without a door or wings: it comes along
const HURRY = 11;                  // m/s, far behind and out of sight
const LOOK = 2.4;                  // s: cars that will be here so soon count
const DODGE = 3.4, SAFE = 0.9; // m/s out of the way of a car; m beside it that are enough
const ASIDE = [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2, 3.1];
const TURNS = [0.6, -0.6, 1.2, -1.2, 1.9, -1.9];
const hyp = (x, z) => Math.sqrt(x * x + z * z);
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

export function createFollower(w, F) {
  const TX = new Float64Array(MOST), TZ = new Float64Array(MOST), TY = new Float64Array(MOST);
  let head = 0, at = 0;            // points written, the next one to go to; both count on, the arrays go round
  let lastX = NaN, lastZ = 0, lost = false, lostFor = 0, tryIn = 0, look = 0, stuckFor = 0, markX = 0, markZ = 0, seen = true, seenIn = 0, aside = false, wasAway = false, side = 1, resting = false, onRoad = false;
  const f = { x: 0, y: 0, z: 0, h: 0, v: 0, vx: 0, vz: 0, dist: 0, waiting: false, behind: false, gone: 0 };

  const push = (x, y, z) => { const k = head++ % MOST; TX[k] = x; TY[k] = y; TZ[k] = z; };
  const forget = () => { at = head; };
  /** Is there room for it at x, z, coming from height y? Its new height in `foot`. */
  let foot = 0;
  function room(x, z, y) { foot = w.height(x, z, y); return Math.abs(foot - y) <= CLIMB && w.free(x, z, F.r, foot); }
  /** Straight from where it is to x, z: free, level, and over no road that is not on the way anyhow. */
  function clearTo(x, z) {
    const dx = x - f.x, dz = z - f.z, d = hyp(dx, dz), n = Math.max(1, Math.ceil(d / 0.28)), street = onRoad || w.road(x, z) < 0.15; let y = f.y;
    for (let k = 1; k <= n; k++) { const X = f.x + (dx * k) / n, Z = f.z + (dz * k) / n; if (!room(X, Z, y) || (!street && w.road(X, Z) < 0.15)) return false; y = foot; }
    return true;
  }

  // ---- cars and trains ---------------------------------------------------------------------------------------------
  /** Will something that drives be where it is within LOOK seconds, if it goes on at ux, uz (m/s)? 0 no, 1 only when it goes, 2 also when it stands. */
  function danger(ux, uz) {
    const o = w.obstacles; if (!o) return 0;
    let worst = 0;
    for (let i = 0; i < o.count; i++) {
      const k = o.kind[i]; if (k !== KIND.car && k !== KIND.bus && k !== KIND.train) continue;
      const vx = o.vx[i], vz = o.vz[i]; if (vx * vx + vz * vz < 0.1) continue;
      const dx = f.x - o.x[i], dz = f.z - o.z[i], far = o.r[i] + 4 + hyp(vx, vz) * LOOK + hyp(ux, uz) * LOOK;
      if (dx * dx + dz * dz > far * far || Math.abs(o.y[i] - f.y) > STOREY) continue;
      const s = Math.sin(o.heading[i]), c = Math.cos(o.heading[i]), hl = o.hl[i] + 0.9, hw = o.hw[i] + 0.55; let go = false, stay = false;
      for (let t = 0; t <= LOOK; t += 0.2) {
        const ax = dx - vx * t, az = dz - vz * t, bx = ax + ux * t, bz = az + uz * t;
        if (Math.abs(ax * s + az * c) < hl && Math.abs(ax * c - az * s) < hw) stay = true;
        if (Math.abs(bx * s + bz * c) < hl && Math.abs(bx * c - bz * s) < hw) go = true;
      }
      if (stay) worst = 2; else if (go && !worst) worst = 1;
    }
    return worst;
  }
  /** m between it and the nearest side of anything that drives, at the worst moment of the next LOOK seconds, if it makes for ux, uz from now on (it takes a
   *  moment to get going, or to stop); < 0 under it. Not over SAFE. */
  function clearance(ux, uz) {
    const o = w.obstacles; let least = SAFE;
    for (let i = 0; i < o.count; i++) {
      const k = o.kind[i]; if (k !== KIND.car && k !== KIND.bus && k !== KIND.train) continue;
      const vx = o.vx[i], vz = o.vz[i], dx = f.x - o.x[i], dz = f.z - o.z[i], far = o.r[i] + 4 + (hyp(vx, vz) + hyp(ux, uz)) * LOOK;
      if (dx * dx + dz * dz > far * far || Math.abs(o.y[i] - f.y) > STOREY) continue;
      const s = Math.sin(o.heading[i]), c = Math.cos(o.heading[i]);
      for (let t = 0; t <= LOOK; t += 0.2) {
        const late = (1 - Math.exp(-F.accel * t)) / F.accel, bx = dx + (ux - vx) * t + (f.vx - ux) * late, bz = dz + (uz - vz) * t + (f.vz - uz) * late;
        least = Math.min(least, Math.max(Math.abs(bx * s + bz * c) - o.hl[i], Math.abs(bx * c - bz * s) - o.hw[i]));
      }
    }
    return least;
  }
  /** Which way out of the way of what comes, at v m/s: the one that keeps farthest from it; of those that are as good, rather towards px, pz, off the road,
   *  and into nobody. In `out`; false: nothing is better than to stand. */
  const out = { x: 0, z: 0 };
  function flee(v, px, pz) {
    let most = clearance(0, 0) + 0.05, any = false; // (a car that drives off a metre away is too near for any way to be quite safe: then the best one)
    for (let q = px || pz ? -1 : 0; q < 8; q++) {
      const a = f.h + ((q + 1) >> 1) * (q & 1 ? -1 : 1) * (Math.PI / 4), x = q < 0 ? px : -Math.sin(a), z = q < 0 ? pz : -Math.cos(a), X = f.x + x * 0.45, Z = f.z + z * 0.45;
      if (!room(X, Z, f.y)) continue;
      const c = clearance(x * v, z * v) + 0.1 * (x * px + z * pz) + 0.1 * Math.min(1, Math.max(-1, w.road(f.x + x, f.z + z) - w.road(f.x, f.z))) - (bodyAt(X, Z, F.r) >= 0 ? 0.3 : 0);
      if (c > most) { most = c; out.x = x; out.z = z; any = true; }
    }
    return any;
  }
  const bodyAt = (x, z, r) => (w.obstacles ? w.obstacles.blocked(x, z, r, KIND.player, f.y) : -1);

  // ---- the walking map, when the trail does not help ------------------------------------------------------------------
  /** A way from where it is to x, z along the paths; written into the trail. Seldom asked, and allowed to allocate. */
  function plan(x, y, z) {
    const W = w.net?.walk; if (!W) return false;
    const N = W.nodeX.length;
    const near = (px, pz, ok) => {
      const l = []; for (let n = 0; n < N; n++) { const d = hyp(W.nodeX[n] - px, W.nodeZ[n] - pz); if (d < 60 && W.adjStart[n + 1] > W.adjStart[n]) l.push([d, n]); }
      l.sort((a, b) => a[0] - b[0]); return l.slice(0, 24).filter(([, n]) => ok(n)).slice(0, 4);
    };
    const straight = (ax, ay, az, bx, bz) => { const d = hyp(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 0.3)); let h = ay; for (let k = 1; k <= n; k++) { if (!room(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, h)) return false; h = foot; } return true; };
    const from = near(f.x, f.z, (n) => straight(f.x, f.y, f.z, W.nodeX[n], W.nodeZ[n]));
    const to = new Map(near(x, z, (n) => straight(x, y, z, W.nodeX[n], W.nodeZ[n])).map(([d, n]) => [n, d]));
    if (!from.length || !to.size) return false;
    const cost = new Float64Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), heap = [];
    const swap = (i, j) => { const t = heap[i]; heap[i] = heap[j]; heap[j] = t; };
    const put = (c, n) => { let i = heap.push([c, n]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; swap(p, i); i = p; } };
    const take = () => {
      const top = heap[0], l = heap.pop();
      if (heap.length) { heap[0] = l; for (let i = 0; ;) { let m = i; for (let c = 2 * i + 1; c < 2 * i + 3 && c < heap.length; c++) if (heap[c][0] < heap[m][0]) m = c; if (m === i) break; swap(m, i); i = m; } }
      return top;
    };
    for (const [d, n] of from) { cost[n] = d; put(d, n); }
    let best = -1, most = Infinity;
    while (heap.length) {
      const [c, n] = take(); if (c > cost[n]) continue; if (c >= most) break;
      if (to.has(n) && c + to.get(n) < most) { most = c + to.get(n); best = n; }
      for (let k = W.adjStart[n]; k < W.adjStart[n + 1]; k++) {
        const e = W.edges[W.adjEdge[k]]; if (w.banned?.[e.id]) continue;
        const m = e.a === n ? e.b : e.a, q = c + e.length; if (q < cost[m]) { cost[m] = q; came[m] = n; put(q, m); }
      }
    }
    if (best < 0) return false;
    const pts = [[x, z]]; for (let n = best; n >= 0; n = came[n]) pts.push([W.nodeX[n], W.nodeZ[n]]);
    pts.push([f.x, f.z]); pts.reverse();
    at = head = 0; let h = f.y;
    for (let k = 1; k < pts.length; k++) {
      const [ax, az] = pts[k - 1], [bx, bz] = pts[k], n = Math.max(1, Math.ceil(hyp(bx - ax, bz - az) / STEP));
      for (let i = 1; i <= n && head < MOST - 1; i++) { const X = ax + ((bx - ax) * i) / n, Z = az + ((bz - az) * i) / n; h = w.height(X, Z, h); push(X, h, Z); }
    }
    lastX = x; lastZ = z;
    return true;
  }

  // ---- where to begin -------------------------------------------------------------------------------------------------
  function start(x, y, z, h) {
    f.x = x; f.y = y; f.z = z; f.h = h; f.v = f.vx = f.vz = 0; f.waiting = f.behind = false;
    head = at = 0; lastX = NaN; lost = false; lostFor = stuckFor = tryIn = 0; markX = x; markZ = z; resting = seen = true;
  }
  function join(p, yaw = 0) {
    f.x = p.x; f.z = p.z; f.y = p.y; onRoad = w.road(p.x, p.z) < 0.15;
    let X = p.x, Z = p.z, Y = p.y;
    find: for (const d of [1.1, 0.9, 1.5, 0.7]) for (const a of [1.9, -1.9, 2.5, -2.5, 3.1, 1.2, -1.2, 0.5, -0.5]) {
      const x = p.x - Math.sin(yaw + a) * d, z = p.z - Math.cos(yaw + a) * d;
      if (clearTo(x, z) && bodyAt(x, z, F.r) < 0) { X = x; Z = z; Y = w.height(x, z, p.y); break find; }
    }
    start(X, Y, Z, yaw);
  }

  // ---- every step -------------------------------------------------------------------------------------------------------
  function step(dt, p, away = false) {
    if (!(dt > 0)) return f;
    if (away) { wasAway = true; f.v = f.vx = f.vz = 0; f.waiting = false; return f; }
    const pv = hyp(p.vx, p.vz), moved = lastX === lastX ? hyp(p.x - lastX, p.z - lastZ) : 0;
    if (lastX !== lastX) { lastX = p.x; lastZ = p.z; if (hyp(p.x - f.x, p.z - f.z) > JUMP) lost = true; push(p.x, p.y, p.z); }
    else if (moved > PUT && !wasAway) { join(p); lastX = p.x; lastZ = p.z; } // (the start menu put him there: the whole picture is another)
    else if (moved > JUMP) { lost = true; lastX = p.x; lastZ = p.z; }
    else if (moved >= STEP) { push(p.x, p.y, p.z); lastX = p.x; lastZ = p.z; }
    wasAway = false;
    if (head - at >= MOST - 2) lost = true;
    const dx = p.x - f.x, dz = p.z - f.z, dist = f.dist = hyp(dx, dz);
    onRoad = w.road(f.x, f.z) < 0.15;
    if ((seenIn -= dt) <= 0) { seenIn = 0.25; seen = w.seen(f.x, f.y, f.z); }

    if (lost) {
      lostFor += dt;
      if (dist < 6 && Math.abs(p.y - f.y) < 1 && clearTo(p.x, p.z)) { lost = false; forget(); }
      else if ((tryIn -= dt) <= 0) { tryIn = 2; if (plan(p.x, p.y, p.z)) lost = false; }
      if (lost && lostFor > 12 && !seen && !w.seen(p.x, p.y, p.z)) { join(p); lost = false; } // (nobody looks at either place)
    } else lostFor = 0;
    f.behind = lost;

    // where to: beside him, straight to him, or on along his way
    let tx = f.x, tz = f.z, want = 0;
    if (!lost) {
      if (dist < 2.6 && at < head && Math.abs(p.y - f.y) < 0.8 && clearTo(p.x, p.z)) forget();
      if ((look -= dt) <= 0 && at < head) { // a short cut
        look = 0.1;
        for (let j = Math.min(at + AHEAD, head - 1); j > at; j--) { const k = j % MOST; if (Math.abs(TY[k] - f.y) < 1.2 && clearTo(TX[k], TZ[k])) { at = j; break; } }
      }
      while (at < head && hyp(TX[at % MOST] - f.x, TZ[at % MOST] - f.z) < 0.3) at++;
      let beside = false;
      if (dist < 3.4 && pv > 0.5 && pv < 4.4 && !onRoad && Math.abs(p.y - f.y) < 0.6) {
        const ux = p.vx / pv, uz = p.vz / pv, sx = p.x - uz * F.side - ux * F.back + p.vx * 0.35, sz = p.z + ux * F.side - uz * F.back + p.vz * 0.35;
        if (w.road(sx, sz) > 0.35 && clearTo(sx, sz) && bodyAt(sx, sz, F.r) < 0) {
          const e = (sx - f.x) * ux + (sz - f.z) * uz - pv * 0.35;
          beside = true; tx = sx; tz = sz; want = hyp(sx - f.x, sz - f.z) < 0.12 ? pv : Math.max(0, Math.min(F.run, pv + e * 1.6)); forget();
        }
      }
      if (!beside) {
        let left = dist; tx = p.x; tz = p.z;
        if (at < head) { const k = at % MOST; tx = TX[k]; tz = TZ[k]; left = hyp(tx - f.x, tz - f.z) + (head - 1 - at) * STEP + hyp(p.x - lastX, p.z - lastZ); }
        if (resting ? left > F.gap + 0.55 : left > F.gap) want = Math.min(!seen && left > 25 ? HURRY : F.run, Math.max(0.5, pv * 0.9 + (left - F.gap) * 1.1));
        resting = want === 0;
        // he stopped on the very spot where it stands (at the door of a tram, in a corner): a step to the side
        if (!resting || dist > 0.8 || pv > 0.6 || Math.abs(p.y - f.y) > 0.6) aside = false; else if (dist < 0.5) aside = true;
        if (aside) {
          const a0 = dist > 0.05 ? Math.atan2(-dx, -dz) : f.h + Math.PI / 2;
          for (const a of ASIDE) {
            const x = p.x + Math.sin(a0 + a) * 0.95, z = p.z + Math.cos(a0 + a) * 0.95;
            if (clearTo(x, z) && bodyAt(x, z, F.r) < 0 && (onRoad || w.road(x, z) > 0.15)) { tx = x; tz = z; want = 1.1; break; }
          }
        }
      } else resting = false;
    }

    // which way exactly: not into anybody, not under anything
    let gx = 0, gz = 0; const d = hyp(tx - f.x, tz - f.z); f.waiting = false;
    if (want > 0 && d > 0.02) {
      let ux = (tx - f.x) / d, uz = (tz - f.z) / d;
      const reach = Math.max(0.35, want * 0.25), nx = f.x + ux * reach, nz = f.z + uz * reach, street = onRoad || w.road(f.x + ux * 0.9, f.z + uz * 0.9) < 0.3 || w.road(nx, nz) < 0.3;
      const risk = street ? danger(ux * want, uz * want) : 0;
      if (risk === 1) { want = 0; f.waiting = true; } else if (risk === 2) { want = Math.max(want, Math.min(F.run, 4.5)); if (flee(want, ux, uz)) { gx = out.x * want; gz = out.z * want; want = 0; } } // (standing still would be worse; on, if that is as good as any way)
      if (want > 0) {
        const b = bodyAt(nx, nz, F.r), inIt = bodyAt(f.x, f.z, F.r * 0.6) >= 0;
        if (b >= 0 && !inIt) { // round it, on the side that worked last
          let ok = false;
          for (let k = 0; k < TURNS.length && !ok; k++) {
            const a = TURNS[k] * side, c = Math.cos(a), s = Math.sin(a), vx = ux * c - uz * s, vz = ux * s + uz * c, X = f.x + vx * 0.45, Z = f.z + vz * 0.45;
            if (bodyAt(X, Z, F.r) < 0 && room(X, Z, f.y) && (onRoad || w.road(X, Z) > 0.1 || w.road(tx, tz) < 0.15)) { ux = vx; uz = vz; want = Math.min(want, 2.2); ok = true; if (k & 1) side = -side; }
          }
          if (!ok && (w.obstacles.kind[b] !== KIND.person || stuckFor < 2)) want = 0; // (people get out of the way; else it squeezes past them)
          if (want === 0) stuckFor += dt;
        }
        gx = ux * want; gz = uz * want;
      }
    }
    if (gx === 0 && gz === 0 && onRoad && danger(0, 0) === 2) { // it stands in a lane (the player does too) and something comes: out of its way
      if (flee(DODGE, 0, 0)) { gx = out.x * DODGE; gz = out.z * DODGE; want = DODGE; f.waiting = false; }
    }
    const k = 1 - Math.exp(-F.accel * dt * (want === 0 ? 1.6 : 1)); f.vx += (gx - f.vx) * k; f.vz += (gz - f.vz) * k;
    if (want === 0 && hyp(f.vx, f.vz) < 0.05) f.vx = f.vz = 0;

    // the step itself: every bit of it on free ground, or not at all
    const left = hyp(f.vx, f.vz) * dt, n = Math.max(1, Math.ceil(left / 0.15)), x0 = f.x, z0 = f.z;
    for (let i = 0; i < n && left > 0; i++) {
      const sx = (f.vx * dt) / n, sz = (f.vz * dt) / n;
      if (room(f.x + sx, f.z + sz, f.y)) { f.x += sx; f.z += sz; f.y = foot; }
      else if (Math.abs(sx) > 1e-4 && room(f.x + sx, f.z, f.y)) { f.x += sx; f.y = foot; f.vz = 0; }
      else if (Math.abs(sz) > 1e-4 && room(f.x, f.z + sz, f.y)) { f.z += sz; f.y = foot; f.vx = 0; }
      else { f.vx = f.vz = 0; break; }
    }
    const gone = hyp(f.x - x0, f.z - z0); f.gone += gone; f.v = gone / dt;
    if (f.v > 0.25) f.h += wrap(Math.atan2(-(f.x - x0), -(f.z - z0)) - f.h) * Math.min(1, dt * F.turn);
    else if (resting && dist > 0.3) f.h += wrap(Math.atan2(-dx, -dz) - f.h) * Math.min(1, dt * 2.5);

    // no way on although it wants to: then the walking map; out of everybody's sight also a point farther on
    if (!resting && !f.waiting && !lost) {
      if (hyp(f.x - markX, f.z - markZ) > 0.5) { markX = f.x; markZ = f.z; stuckFor = 0; } else if (want > 0) stuckFor += dt;
      if (stuckFor > 4) {
        stuckFor = 1;
        if (!plan(p.x, p.y, p.z)) lost = true;
        else if (!seen) for (let j = at + 3; j < Math.min(at + 40, head); j++) { const q = j % MOST; if (!w.seen(TX[q], TY[q], TZ[q]) && w.free(TX[q], TZ[q], F.r, TY[q]) && bodyAt(TX[q], TZ[q], F.r) < 0) { f.x = TX[q]; f.y = TY[q]; f.z = TZ[q]; at = j; break; } }
      }
    } else { markX = f.x; markZ = f.z; stuckFor = 0; }
    return f;
  }
  return Object.assign(f, { start, join, step });
}
