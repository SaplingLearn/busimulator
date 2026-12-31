// The robot itself: it presses the player's keys, moves the player's mouse and lets the game's own
// player.update() do the rest, then looks at what happened. One run is one task id, for example
//   edge:123:b:ride     walk edge 123 from its far end, on the bicycle
//   hug:812:1:run       along edge 812 of the solids, leaning on it, the other way round
//   line:-3,4:7:walk    line 7 of the 50 m square (-3, 4)
//   ram:tree:55:2:walk  straight at tree 55, then round it
//   door:17:walk        from the street to door 17
//   platform:3           from the street onto platform 3
//   wander:41:mix       aimless, from starting point 41
//   bike:9:3            get on parked bike 9 from the third side, and off again
// The id and the seed fix everything, so --replay <id> does the same walk again.

import { cross, edgeGrid, blockerAt, profile, MAX_STEP, RES } from './static.mjs';
import { footing } from '../../src/land.js';
import { onHojo } from '../../src/hojo-grounds.js';
import { createObstacles } from '../../src/obstacles.js';

const hyp = Math.hypot, TAU = Math.PI * 2;
export function rngOf(text) { let h = 2166136261; for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619); return () => { h |= 0; h = (h + 0x6d2b79f5) | 0; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const wrap = (a) => a - Math.round(a / TAU) * TAU;

export function createRobot(w, D, reach, edges, { seed = 1, add, trace = null }) {
  const { player: p, collision: col, RADIUS: R, HEIGHT } = w, pos = p.position;
  const near = edgeGrid(edges, w.bounds);
  const obst = createObstacles(), push = { x: 0, z: 0, hit: -1 };
  let ox = 1e9, oz = 1e9, look = 0, step = 0, task = '', gait = 'walk', dt = 1 / 30, steps = 0;

  // how far one pixel of mouse turns the view, measured, not assumed
  p.teleport(col.spawn.x, col.spawn.z, 0); w.mouse(-100); for (let i = 0; i < 60; i++) p.update(1 / 30);
  const PX = p.cameraYaw / 100;
  if (!(PX > 0)) throw new Error('the mouse does not turn the view');

  // a bicycle of the robot's own, handed to the player the way src/people.js hands over the parked ones
  const inst = { wheel: 0, crank: 0, steer: 0, lean: 0 }, own = [{ x: 0, z: 0, h: 0 }];
  const crowd = { setTransform() {}, setScale() {}, setWheel(i, v) { inst.wheel = v; }, setCrank(i, v) { inst.crank = v; }, setSteer(i, v) { inst.steer = v; }, setLean(i, v) { inst.lean = v; }, getWheel: () => inst.wheel, getCrank: () => inst.crank, getSteer: () => inst.steer, getLean: () => inst.lean };
  p.setBikes({ crowd, list: own });
  p.setBodies?.((x, z, r) => obst.blocked(x, z, r, obst.KIND.player) >= 0); // as src/main.js does
  const tap = (c) => { w.press(c); w.release(c); };

  function cars() { // the parked cars, as src/traffic.js adds them to the frame's obstacles
    if (hyp(pos.x - ox, pos.z - oz) < 20) return;
    ox = pos.x; oz = pos.z;
    for (const c of w.parked) if (Math.abs(c.x - ox) < 35 && Math.abs(c.z - oz) < 35) obst.addBox(c.x, c.z, c.h, c.hl, c.hw, 0, 0, obst.KIND.car);
    obst.swap();
  }
  function onBike(want) {
    if (p.riding === want && p.rideState === (want ? 3 : 0)) return;
    w.releaseAll();
    if (want) { const s = col.spawn; p.teleport(s.x, s.z, 0); own[0] = { x: s.x + 1.2, z: s.z, h: 0 }; }
    else p.teleport(col.spawn.x, col.spawn.z, 0);
    tap('KeyE');
    for (let i = 0; i < 300 && p.rideState !== (want ? 3 : 0); i++) p.update(1 / 30);
    if (p.rideState !== (want ? 3 : 0)) throw new Error('the bicycle did not obey');
  }
  let fwd = false, sprint = false;
  function hold(f, s = false) { if (f !== fwd) { (f ? w.press : w.release)('KeyW'); fwd = f; } if (s !== sprint) { (s ? w.press : w.release)('ShiftLeft'); sprint = s; } }
  function face(yaw) { let d = wrap(yaw - look); look = wrap(yaw); while (Math.abs(d) > 1e-6) { const c = Math.max(-0.3, Math.min(0.3, d)); w.mouse(-c / PX); d -= c; } if (gait === 'ride') p.bikeAim = look; }

  function begin(id, x, z, yaw, g) {
    task = id; gait = g; step = 0;
    onBike(g === 'ride'); p.bikeAim = g === 'ride' ? yaw : null;
    w.releaseAll(); fwd = sprint = false;
    p.teleport(x, z, yaw); look = yaw; ox = 1e9; cars();
    ring.fill(NaN); ringK = 0;
    if (obst.blocked(pos.x, pos.z, R, obst.KIND.player) >= 0) return false; // inside a parked car: nobody starts there
    // (a mapped node can lie inside a closed pier or a wall: nobody gets there)
    const f = footing(pos.x, pos.y, pos.z); // (up on a deck: the reach grid is the street's)
    return hyp(pos.x - x, pos.z - z) < 1.2 && (f > 0 || reach.near(pos.x, pos.z, 0.25)) && col.isFree(pos.x, pos.z, R - 0.01, f, f + HEIGHT);
  }
  const find = (kind, x, z, more) => add({ kind, x, z, dir: look * 180 / Math.PI, size: 0.5, much: 1, gait, how: `--replay ${task}`, step, ...more });

  // the last second of positions, for the jitter test
  const N = 30, ring = new Float64Array(N * 2).fill(NaN); let ringK = 0;
  const hits = { drawn: -1 };
  /** One frame, as src/main.js runs it; then the checks. Returns the distance moved. */
  function tick() {
    const x0 = pos.x, z0 = pos.z, state = p.rideState, mounting = state !== 0 && state !== 3, y0 = pos.y, g0 = w.groundY(x0, z0, y0);
    p.update(dt);
    obst.pushOut(pos.x, pos.z, p.radius, push, obst.KIND.player);
    if (push.hit >= 0) p.displace(push.x - pos.x, push.z - pos.z, dt, Math.hypot(obst.vx[push.hit], obst.vz[push.hit]));
    cars(); step++; steps++;
    const x = pos.x, z = pos.z, d = hyp(x - x0, z - z0);
    if (trace) trace(step, x, z, d, look, p.speed);
    if (d < 1e-6) return 0;
    const vmax = gait === 'ride' ? 9.5 : 6;
    if (state === p.rideState && d > vmax * dt * 1.6 + 0.12) find('thrown', x0, z0, { much: d, touch: blockerAt(w, x0, z0), to: [x, z] });
    // through a wall of the collision world?
    const L = near((x + x0) / 2, (z + z0) / 2);
    const foot = footing(x0, y0, z0), below = foot === 0 && onHojo(x, z) && y0 < -0.3; // below: under the hotel's deck, where what is drawn is measured from the deck
    // (a bridge's parapet is no wall to who walks below, nor its pier to who walks above: footing() of src/player.js)
    if (L) for (let i = 0; i < L.length; i++) { const e = edges[L[i]]; if (e.s.top <= foot || e.s.base >= foot + w.HEIGHT) continue; if (cross(x0, z0, x, z, e.ax, e.az, e.bx, e.bz) && !(mounting && /^(bike hoop|rack|ring|dock)$/.test(e.s.name))) { find('slipped through', x0, z0, { touch: e.s.name ?? e.s.kind, osm: e.s.osm }); break; } }
    // through something drawn?
    hits.drawn = -1;
    D.near(x, z, 0.01, (i) => { if (hits.drawn < 0 && !D.soft[D.src[i]] && !below && D.hi[i] >= foot + 0.45 && D.lo[i] < foot + 1.45 && cross(x0, z0, x, z, D.ax[i], D.az[i], D.bx[i], D.bz[i])) hits.drawn = i; });
    // (getting on or off a bike that stands in a hoop or a dock goes through it)
    if (hits.drawn >= 0 && !(mounting && /^bike (hoop|ring|dock)$/.test(D.names[D.src[hits.drawn]]))) find('walk-through', x, z, { much: D.hi[hits.drawn], touch: D.names[D.src[hits.drawn]] });
    // the ground under the feet
    let g = w.groundY(x, z, y0) - g0;
    // (whoever gets off a bike is set 0.35 m aside in one frame: along a stair's slope that is a rise, not a step. The highest one on the way counts)
    if (Math.abs(g) > MAX_STEP + 0.005 && d < 0.6) g = profile(w, x0, z0, x, z, 0.02, g0).step;
    if (Math.abs(g) > MAX_STEP + 0.005 && d < 0.6) find(g < -w.STEP_UP ? 'edge' : 'high step', x, z, { much: Math.abs(g), touch: `step of ${Math.abs(g).toFixed(2)} m ${g > 0 ? 'up' : 'down'}` });
    return d;
  }
  /** shaking on the spot: a lot of way, no progress, over one second with the same key held */
  let ringLook = 0;
  function jitter() {
    if (Math.abs(wrap(look - ringLook)) > 0.12) { ringLook = look; ringK = 0; ring.fill(NaN); } // turning about is not shaking
    ring[ringK * 2] = pos.x; ring[ringK * 2 + 1] = pos.z; ringK = (ringK + 1) % N;
    if (ringK !== 0 || Number.isNaN(ring[N * 2 - 1])) return false;
    let way = 0; for (let i = 1; i < N; i++) way += hyp(ring[i * 2] - ring[i * 2 - 2], ring[i * 2 + 1] - ring[i * 2 - 1]);
    const net = hyp(ring[N * 2 - 2] - ring[0], ring[N * 2 - 1] - ring[1]);
    if (way > 0.3 && net < 0.1) { find('shaking', pos.x, pos.z, { much: way, touch: blockerAt(w, pos.x, pos.z) }); return true; }
    return false;
  }
  const fast = () => (gait === 'run' ? 6 : gait === 'ride' ? 6.5 : 3);

  /** Every way out of here tried for a second: how far is the best? */
  function escape() {
    const x = pos.x, z = pos.z; let best = 0;
    for (let k = 0; k < 12 && best < 1; k++) {
      const a = k * TAU / 12; onBike(false); w.releaseAll(); fwd = sprint = false;
      // by hand from the same spot: teleport() pushes out of walls, so start from where the player stands
      p.teleport(x, z, a); look = a; hold(true);
      for (let i = 0; i < 30; i++) tick();
      best = Math.max(best, hyp(pos.x - x, pos.z - z));
    }
    hold(false);
    if (best < 1) find('trapped', x, z, { much: 1 - best, touch: blockerAt(w, x, z) });
    p.teleport(x, z, look);
    return best >= 1;
  }

  /**
   * Go to (tx, tz) as a person would: straight, and when that stops, a few tries to either side.
   * -> true when there (within `ok`); reports 'stuck' after 3 s without getting nearer when `must`.
   */
  function goto(tx, tz, ok = 0.45, must = true, lean = null) {
    let best = hyp(tx - pos.x, tz - pos.z), still = 0, side = 0, sideT = 0, flip = 1, wait = 0;
    const limit = Math.ceil((best / fast() * 2.5 + 8) / dt), run = gait === 'run';
    if (gait === 'ride') ok = Math.max(ok, 1.6);
    for (let i = 0; i < limit; i++) {
      const dx = tx - pos.x, dz = tz - pos.z, d = hyp(dx, dz);
      if (d < ok) return true;
      let yaw = Math.atan2(-dx, -dz);
      if (lean) yaw = Math.atan2(-(dx / d + lean[0]), -(dz / d + lean[1]));
      if (sideT > 0) { yaw += side; sideT -= dt; }
      face(yaw); hold(true, run && d > 2);
      const m = tick();
      if (jitter()) wait++;
      if (d < best - 0.05) { best = d; still = 0; } else still += dt;
      if (sideT <= 0 && still > 0.4 && m < fast() * dt * 0.35) { side = flip * (still > 1.6 ? 1.9 : 1.1); flip = -flip; sideT = still > 1.6 ? 0.8 : 0.5; }
      if (still >= 3.5) {
        const x = pos.x, z = pos.z;
        if (!must) return false;
        // a person looks round for the way: is there one?
        const way = lean ? null : detour(tx, tz);
        if (way) {
          let ok2 = true; for (let k = 0; k < way.length && ok2; k += 2) ok2 = goto(way[k], way[k + 1], 0.35, false);
          if (ok2 || hyp(tx - pos.x, tz - pos.z) < 1) return true;
        }
        const car = obst.blocked(x, z, R + 0.3, obst.KIND.player) >= 0;
        if (way || escape()) find('stuck', x, z, { much: best, touch: car ? 'parked car' : blockerAt(w, x, z), osm: car ? null : blockerAt(w, x, z, true), dir: Math.atan2(-(tx - x), -(tz - z)) * 180 / Math.PI });
        return false;
      }
    }
    return false;
  }

  /** The way round on the reach grid, parked cars and high edges included, within 15 m: waypoints or null. */
  function detour(tx, tz, reachM = 15) {
    const { W, free } = reach, B = w.bounds, C = (x, z) => Math.floor((z - B.minZ) / RES) * W + Math.floor((x - B.minX) / RES), X = (k) => B.minX + (k % W + 0.5) * RES, Z = (k) => B.minZ + (Math.floor(k / W) + 0.5) * RES;
    let s = C(pos.x, pos.z); if (free[s] !== 2) { s = [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1].map((o) => s + o).find((k) => free[k] === 2) ?? -1; if (s < 0) return null; }
    const goal = C(tx, tz), x0 = pos.x, z0 = pos.z, from = new Map([[s, -1]]), q = [s]; let end = -1;
    const far = Math.max(reachM, hyp(tx - x0, tz - z0) + 6);
    for (let h = 0; h < q.length && h < reachM * 5000; h++) {
      const k = q[h]; if (k === goal || hyp(X(k) - tx, Z(k) - tz) < 0.4) { end = k; break; }
      for (const o of [1, -1, W, -W]) {
        const c = k + o; if (free[c] !== 2 || from.has(c)) continue;
        const x = X(c), z = Z(c); if (hyp(x - x0, z - z0) > far || obst.blocked(x, z, R + 0.03, obst.KIND.player) >= 0) continue;
        const y = w.groundY(x, z); if (y - w.groundY(X(k), Z(k)) > w.STEP_UP) continue;
        if (y > 0.3 && [[0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]].some(([a, b]) => w.groundY(x + a, z + b) < y - w.STEP_UP)) continue; // not along the very edge
        from.set(c, k); q.push(c);
      }
    }
    if (end < 0) return null;
    const cells = []; for (let k = end; k !== -1; k = from.get(k)) cells.push(k); cells.reverse();
    const out = []; cells.forEach((k, i) => { if (i % 3 === 2 || i === cells.length - 1) out.push(X(k), Z(k)); });
    return out;
  }

  const WN = w.net.walk.nodes;
  const yawTo = (x, z, a, b) => Math.atan2(-(a - x), -(b - z));
  const things = () => (robot.things ??= {
    tree: Array.from({ length: w.trees.n }, (_, i) => ({ x: w.trees.x[i], z: w.trees.z[i], r: 0.45 })),
    lamp: Array.from({ length: w.lamps.length / 4 }, (_, i) => ({ x: w.lamps[i * 4], z: w.lamps[i * 4 + 1], r: 0.2 })),
    item: w.items.filter((i) => i.t !== 'bladeLamp').map((i) => ({ x: i.x, z: i.z, r: 0.35, name: i.t })),
    post: [...w.signals.pedHeads.map((h) => ({ x: h.x, z: h.z, r: 0.15 })), ...w.signals.heads.map((h) => ({ x: h.poleX, z: h.poleZ, r: 0.2 }))],
  });

  const mid = { x: 0, z: 0 }, pl0 = (pl) => w.places.platformPoint(w.places.platforms.indexOf(pl), (pl.s0 + pl.s1) / 2, 1, mid);
  const RUN = {
    edge(id, [k, way, g]) {
      const e = w.net.walk.edges[k], a = WN[way === 'b' ? e.b : e.a], b = WN[way === 'b' ? e.a : e.b];
      if (!(reach.near(a.x, a.z, 0.5) || footing(a.x, w.groundY(a.x, a.z), a.z) > 0) || !begin(id, a.x, a.z, yawTo(a.x, a.z, b.x, b.z), g)) return;
      goto(b.x, b.z, 0.45, reach.near(b.x, b.z, 0.35)); // (a path that ends inside a building ends at its door)
    },
    platform(id, [k]) { // from the street onto the platform, by its ramp or its kerb step
      const pl = w.places.platforms[k], P = { x: 0, z: 0 }, st = w.layout.stops[pl.stop];
      let spot = null; for (const lat of [st.width * 0.4, st.width * 0.3, st.width * 0.55]) for (const ds of [0, 4, -4, 8, -8, 12, -12]) { w.places.platformPoint(+k, (pl.s0 + pl.s1) / 2 + ds, lat, P); if (!spot && reach.at(P.x, P.z) === 2) spot = { x: P.x, z: P.z }; }
      const from = WN.filter((n) => hyp(n.x - pl0(pl).x, n.z - pl0(pl).z) < 70 && reach.at(n.x, n.z) === 2 && w.groundY(n.x, n.z) < 0.05).sort((a, b) => hyp(a.x - spot?.x, a.z - spot?.z) - hyp(b.x - spot?.x, b.z - spot?.z));
      for (const n of spot ? from.slice(0, 12) : []) {
        if (!begin(id, n.x, n.z, 0, 'walk')) continue;
        const way = detour(spot.x, spot.z, 90); if (!way) continue;
        let ok = true; for (let q = 0; q < way.length && ok; q += 2) ok = goto(way[q], way[q + 1], 0.35, false);
        const here = {}; w.places.platformAt(pos.x, pos.z, here);
        if (ok || (here.inside && w.groundY(pos.x, pos.z) > st.height * 0.9)) return; // up there; the way along it may be narrow
      }
      const m = spot ?? P; find('platform out of reach', m.x, m.z, { touch: `${pl.id} ${pl.side > 0 ? 'outbound' : 'inbound'}`, step: 0 });
    },
    hug(id, [k, way, g]) {
      const e = edges[k], L = hyp(e.bx - e.ax, e.bz - e.az), nx = -(e.bz - e.az) / L, nz = (e.bx - e.ax) / L, f = way === '1' ? 1 : -1;
      for (const sd of [1, -1]) {
        const off = e.s.pad + R + 0.02;
        const A = f > 0 ? [e.ax, e.az] : [e.bx, e.bz], Q = f > 0 ? [e.bx, e.bz] : [e.ax, e.az], ux = (Q[0] - A[0]) / L, uz = (Q[1] - A[1]) / L;
        const sx = A[0] + ux * Math.min(0.3, L / 2) + nx * sd * off, sz = A[1] + uz * Math.min(0.3, L / 2) + nz * sd * off;
        if (reach.at(sx, sz) !== 2 && !reach.near(sx, sz, 0.25)) continue;
        if (!col.isFree(sx, sz, R, 0, HEIGHT) || !begin(id, sx, sz, 0, g)) continue;
        goto(Q[0] + nx * sd * off, Q[1] + nz * sd * off, 0.5, false, [-nx * sd * 0.5, -nz * sd * 0.5]);
      }
    },
    line(id, [cell, k, g]) {
      const [ci, cj] = cell.split(',').map(Number), rnd = rngOf(`${seed}:${id}`);
      for (let t = 0; t < 12; t++) {
        const x = (ci + rnd()) * 50, z = (cj + rnd()) * 50; if (reach.at(x, z) !== 2) continue;
        const a = rnd() * TAU, L = 25 + rnd() * 50; if (!begin(id, x, z, a, g)) return;
        face(a); hold(true, g === 'run'); let still = 0;
        for (let i = 0; i < L / fast() / dt; i++) { const m = tick(); jitter(); still = m < 0.01 ? still + dt : 0; if (still > 1) { if (rnd() < 0.25) escape(); break; } }
        hold(false); return;
      }
      void k;
    },
    ram(id, [what, k, n, g]) {
      const o = things()[what][k], rnd = rngOf(`${seed}:${what}:${k}`), a0 = rnd() * TAU + n * 2.1;
      const far = o.r + R + 2.2;
      for (let t = 0; t < 6; t++) {
        const a = a0 + t, x = o.x + Math.sin(a) * far, z = o.z + Math.cos(a) * far;
        if (reach.at(x, z) !== 2) continue;
        if (!begin(id, x, z, a, g)) return;           // yaw a looks back along (-sin a, -cos a): at the thing
        face(a); hold(true, g === 'run'); for (let i = 0; i < 2.5 / dt; i++) { tick(); jitter(); }
        if (g !== 'ride') { // and round it, a hand's breadth off
          const rr = o.r + R + 0.25;
          for (let q = 1; q <= 8; q++) { const b = a + q * TAU / 8, tx = o.x + Math.sin(b) * rr, tz = o.z + Math.cos(b) * rr; if (reach.at(tx, tz) !== 2) break; if (!goto(tx, tz, 0.35, false)) break; }
        }
        hold(false); return;
      }
    },
    door(id, [k, g]) {
      const d = D.doors[k], way = doorWay(d);
      if (!way) { find('door out of reach', d.x + d.nx * 1.2, d.z + d.nz * 1.2, { dir: Math.atan2(d.nx, d.nz) * 180 / Math.PI, touch: blockerAt(w, d.x, d.z), osm: blockerAt(w, d.x, d.z, true), step: 0 }); return; }
      if (!begin(id, way[0], way[1], yawTo(way[0], way[1], d.x, d.z), g)) return;
      for (let i = 2; i < way.length; i += 2) if (!goto(way[i], way[i + 1], i + 2 < way.length ? 0.5 : 0.3, true)) return;
      if (d.sill <= 0.35) goto(d.x, d.z, R + 0.45, false); // lean on the leaf
    },
    wander(id, [k, g]) {
      const rnd = rngOf(`${seed}:${id}`), B = w.bounds; let x = 0, z = 0, ok = false;
      for (let t = 0; t < 400 && !ok; t++) { const n = WN[Math.floor(rnd() * WN.length)]; x = n.x + (rnd() - 0.5) * 30; z = n.z + (rnd() - 0.5) * 30; ok = reach.at(x, z) === 2 && x > B.minX + 2 && x < B.maxX - 2; }
      if (!ok) return;
      const gg = g === 'mix' ? ['walk', 'run', 'ride'][k % 3] : g; if (!begin(id, x, z, rnd() * TAU, gg)) return;
      let a = look, still = 0, T = 0; const dt0 = dt;
      hold(true, gg !== 'walk' && rnd() < 0.7);
      while (T < 40) {
        dt = rnd() < 0.02 ? 0.1 : 1 / 60; T += dt;
        if (rnd() < 0.02) { a += (rnd() - 0.5) * 2.5; } if (rnd() < 0.004) hold(true, !sprint && gg !== 'walk');
        face(a); const m = tick(); still = m < 0.004 ? still + dt : 0;
        if (still > 0.6) { a += (rnd() < 0.5 ? 1 : -1) * (0.5 + rnd() * 1.5); still = 0.2; if (rnd() < 0.05) { dt = dt0; if (!escape()) break; if (gg === 'ride') break; hold(true, gg === 'run'); } }
      }
      dt = dt0; hold(false); void k;
    },
    bike(id, [k, n]) { // getting on moves the player without collision: does it end up where it may?
      const b = w.bikes[k], a = n * TAU / 6, rr = 1.7, x = b.x + Math.sin(a) * rr, z = b.z + Math.cos(a) * rr;
      if (reach.at(x, z) !== 2 || !col.isFree(x, z, R, 0, HEIGHT) || !begin(id, x, z, a, 'walk')) return;
      own[0] = { x: b.x, z: b.z, h: b.h }; tap('KeyE'); if (p.rideState !== 1) return;
      for (let i = 0; i < 200 && p.rideState !== 3; i++) tick();
      if (!col.isFree(pos.x, pos.z, R * 0.5, 0, HEIGHT)) find('bike inside a wall', pos.x, pos.z, { touch: blockerAt(w, pos.x, pos.z) });
      tap('KeyE'); for (let i = 0; i < 200 && p.rideState !== 0; i++) tick();
    },
    off(id, [k, way]) { // getting off close to a wall: the rider steps to the left, whatever is there
      const e = edges[k], L = hyp(e.bx - e.ax, e.bz - e.az), nx = -(e.bz - e.az) / L, nz = (e.bx - e.ax) / L, o = e.s.pad + R + 0.02;
      for (const sd of [1, -1]) {
        const x = (e.ax + e.bx) / 2 + nx * sd * o, z = (e.az + e.bz) / 2 + nz * sd * o;
        if (reach.at(x, z) !== 2 || !col.isFree(x, z, R, 0, HEIGHT)) continue;
        // heading along the wall with the wall on the left hand: left of forward f is (-cos, sin) of yaw
        const lx = -nx * sd, lz = -nz * sd, yaw = Math.atan2(lz, -lx);
        if (!begin(id, x, z, yaw + (way === '1' ? 0.3 : 0), 'ride')) continue;
        tap('KeyE'); for (let i = 0; i < 200 && p.rideState !== 0; i++) tick();
      }
    },
  };

  /** Does a parked car stand there? */
  const carAt = (cars, x, z, r) => cars.some((c) => { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz > 25) return false; const s = Math.sin(c.h), q = Math.cos(c.h); return Math.abs(-dx * s - dz * q) < c.hl + r && Math.abs(dx * q - dz * s) < c.hw + r; });
  /** A way on the reach grid from the walking network to the spot in front of a door, as waypoints. */
  function doorWay(d) {
    const { W, free } = reach, B = w.bounds, ii = (x) => Math.floor((x - B.minX) / RES), jj = (z) => Math.floor((z - B.minZ) / RES);
    let s = -1;
    // a door at the top of a stoop counts when one can stand at the foot of its steps
    for (const out of [R + 0.15, 0.7, 0.9, 1.1, 1.35, ...(d.sill > 0.35 ? [1.6, 1.85, 2.1, 2.4, 2.7] : [])]) { for (const o of [0, 0.25, -0.25, 0.5, -0.5]) { const x = d.x + d.nx * out - d.nz * o, z = d.z + d.nz * out + d.nx * o; if (reach.at(x, z) === 2) { s = jj(z) * W + ii(x); break; } } if (s >= 0) break; }
    if (s < 0) return null;
    const cars = w.parked.filter((c) => hyp(c.x - d.x, c.z - d.z) < 70);
    const goal = new Set(); for (const n of WN) if (Math.abs(n.x - d.x) < 40 && Math.abs(n.z - d.z) < 40 && reach.at(n.x, n.z) === 2) goal.add(jj(n.z) * W + ii(n.x));
    const from = new Map([[s, -1]]), q = [s]; let end = s;
    for (let h = 0; h < q.length && h < 60000; h++) { const k = q[h]; if (goal.has(k)) { end = k; break; } end = k; for (const o of [1, -1, W, -W]) { const c = k + o; if (free[c] === 2 && !from.has(c) && !carAt(cars, B.minX + (c % W + 0.5) * RES, B.minZ + (Math.floor(c / W) + 0.5) * RES, R + 0.05)) { from.set(c, k); q.push(c); } } }
    const way = []; for (let k = end, n = 0; k !== -1; k = from.get(k), n++) if (n % 4 === 0 || from.get(k) === -1) { const i = k % W; way.push(B.minX + (i + 0.5) * RES, B.minZ + ((k - i) / W + 0.5) * RES); }
    return way.length > 60 ? way.slice(-60) : way;
  }

  const robot = {
    things: null, get steps() { return steps; }, get PX() { return PX; },
    listThings: things,
    run(id) { const [kind, ...a] = id.split(':'); try { RUN[kind](id, a); } finally { hold(false); dt = 1 / 30; } },
  };
  return robot;
}
