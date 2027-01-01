// Where the camera behind the player may be. The one place that decides it outdoors: src/player.js asks here how far the camera may go
// from him, how much room the lens has where it ends up, and how close to the lens the picture may then begin.
//
// The lens is no point. Its picture begins at a small rectangle before it (the near plane), whose corners are half a metre away on a
// wide screen: a camera whose middle is free can still look into a wall beside it. So the way to the camera is a tube, TUBE thick,
// and where he himself stands closer to a wall than that, the rectangle comes nearer to the lens and so gets smaller.
//
//   const W = createCameraWay({ collision })
//     W.faces.push(F)                     more faces (src/camera-faces.js)
//     W.ground = fn(x, z, from)           the height one walks on there
//     W.river = fn(x, z)                  the river's level there, NaN on land
//     W.bodies = obstacles                src/obstacles.js: trains and buses are too large to melt
//     W.reach(f, d, want, feet, floor)    metres the camera may be from f along d. W.sight: how far before something hides him from there
//     W.soon(f, d, want, feet, floor, boom)   the same for where he will be in a moment
//     W.follow(dt, boom, hard, soon, want)   the boom a picture later, right after reach(): in at once only out of a wall, all else gently
//     W.room(x, y, z, cap)                metres to what is nearest, the ground too
//     W.near(room, fov, aspect, dt)       the near plane for it, let out again after a while; W.nearest(...) at once
// Nothing is allocated by any of them. In rooms src/interiors.js answers for itself.

import { REACH } from './camera-faces.js';
import { DRIVEN, KIND } from './obstacles.js';

const TUBE = 0.2;              // m: the way is so far from everything on all sides
const STOP = 0.25;             // m: and the camera ends so far before what closes it
const GROUND = 0.36, FLOOR = 0.35; // m over the ground under it; over a floor that is given (he flies)
const STEP = 0.55, LEAST = 0.06; // m: steps along the way, by the room there is
const WIDENS = 0.45;           // he may stand closer to a wall than TUBE: so the tube begins narrower and gets so much thicker a metre
const THIN = 1.4;              // m of the way: what closes no more of it, with the camera beyond in the open, hides him for a moment and does not stop it
const BODY = 0.3;              // m: he himself never comes closer to a wall (PLAYER_RADIUS of src/player.js, a little less)
const SPARE = 0.1;             // m: frames, sills and pipes stick out so far from the faces known here
const NEARS = [0.3, 0.2, 0.13, 0.08, 0.05]; // m: the near planes there are. Few, because what is far away trembles a little whenever it changes
const NEAR_WAIT = 0.35;        // s before it is let out again
const IN = 13, OUT = 5, REST = 0.35, SHY = 1.8, AGAIN = 4, PATIENCE = 0.35; // 1/s: in and out gently, from standing still and back to it; s: it rests before it goes out, and if it was called back within AGAIN; s he may be hidden by something thin
const TALL = { [KIND.bus]: 3.3, [KIND.train]: 3.5 }, ROUND = 0.4, SOON = 0.35; // m: roofs of what does not melt; kept from it; s it is seen coming

export function createCameraWay({ collision }) {
  const faces = [], hits = [0, 0, 0, 0], solid = collision.roomAt ?? null, inSolid = collision.pointInSolid ?? null;
  let fx = 0, fy = 0, fz = 0, dx = 0, dy = 0, dz = 0, low = 0, gh = 0, fixed = NaN, earth = false, crossed = false;

  /** Metres to the nearest building or face, at most cap; less than 0: in a building. */
  function walls(x, y, z, cap) {
    let r = solid ? solid(x, y, z, cap) : inSolid?.(x, y, z) ? -1 : cap;
    for (let i = 0; i < faces.length && r > 0; i++) r = faces[i].room(x, y, z, r);
    return r;
  }
  /** The ground at (x, z), for somebody who comes from the height h; over the river its level. */
  function under(x, z, h) { const r = W.river ? W.river(x, z) : NaN; return r === r ? r : W.ground ? W.ground(x, z, h) : 0; }
  /** Is the camera too low at s? Sets gh, the height of the ground there as somebody reaches it who comes along the way: under a deck or on it. */
  function sunk(s) {
    const y = fy + dy * s; earth = false;
    if (fixed === fixed) return (earth = y < fixed + FLOOR);
    if (y > low && y > gh + 1.5) return false;
    gh = under(fx + dx * s, fz + dz * s, gh);
    return (earth = y < gh + GROUND);
  }
  const at = (s, cap) => walls(fx + dx * s, fy + dy * s, fz + dz * s, cap);
  function castOnce(want) { if (crossed) return; crossed = true; for (let i = 0; i < faces.length; i++) hits[i] = faces[i].cross(fx, fy, fz, dx, dy, dz, want + TUBE); }
  /** Of the faces that the way goes through before s (and after `from`): 1, the last is seen from where he is, so at s one is behind it, in something; -1: one is out again; 0: none. */
  function lastFace(from, s) {
    let most = from, side = 0;
    for (let i = 0; i < faces.length; i++) { const F = faces[i]; for (let k = 0; k < hits[i]; k++) if (F.at[k] > most && F.at[k] <= s) { most = F.at[k]; side = F.side[k]; } }
    return side;
  }

  function reach(f, d, want, feet, floor = NaN) {
    fx = f.x; fy = f.y; fz = f.z; dx = d.x; dy = d.y; dz = d.z; gh = feet; fixed = floor; low = Math.max(feet, 1.5) + 0.4; crossed = false; W.sight = Infinity; W.beyond = 0;
    const r0 = walls(fx, fy, fz, TUBE + 0.05);
    if (r0 <= 0) return (W.sight = 0);
    let s = 0, free = 0, slim = r0 - 0.02, slimAt = 0;
    for (let n = 0; n < 600; n++) {
      const g0 = gh, wide = Math.min(TUBE, Math.max(0.03, slim) + (s - slimAt) * WIDENS), deep = sunk(s), c = deep ? 0 : at(s, REACH);
      if (!deep && c >= wide) {
        if (s >= want + STOP) return want;
        free = s; let step = Math.max(LEAST, Math.min(STEP, (c - wide) * 0.85)); // (never over anything: no longer than the room there is)
        if (fixed === fixed ? dy < 0 : fy + dy * s < Math.max(low, gh + 1.5)) step = Math.min(step, Math.max(LEAST, fixed === fixed ? STEP : fy + dy * s - gh - GROUND + 0.05));
        s = Math.min(want + STOP, s + step); continue;
      }
      // closed between free and s: where
      const byEarth = deep; let a = free, b = s; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; gh = g0; if (sunk(m) || at(m, TUBE + 0.05) < Math.min(TUBE, Math.max(0.03, slim) + (m - slimAt) * WIDENS)) b = m; else a = m; }
      const end = Math.min(want, Math.max(0, a - (byEarth ? 0.05 : STOP * Math.min(1, a))));
      if (byEarth || a >= want) return end;
      // is it thin, or does it only come near the line from him to the camera, and is the camera in the open behind it?
      castOnce(want); gh = g0; let out = -1, hides = false, least = TUBE;
      for (let q = a + 0.15, k = 0; out < 0 && (!(hides || least < SPARE) || q <= a + THIN); q += Math.max(0.15, k * 0.9)) {
        const t = Math.min(q, want), side = lastFace(a - 0.05, t); if (sunk(t)) break;
        k = at(t, TUBE + 0.05); if (k < least) least = k; if (k <= 0 || side !== 0) hides = true;
        if (k >= TUBE && side <= 0) out = t; else if (t === want) break;
      }
      if (out < 0) return end;
      if (hides) { if (W.sight > end) W.sight = end; W.beyond = out; }
      s = out; slim = TUBE; slimAt = s;
    }
    return free;
  }

  /** Can he be at `to` in a moment, on a straight line from f? (Who walks up to a wall is not behind it then, and what closes the way there does not matter.) */
  function goes(f, to) {
    for (let i = 1; i <= 3; i++) { const k = i / 3; if (walls(f.x + (to.x - f.x) * k, f.y + (to.y - f.y) * k, f.z + (to.z - f.z) * k, BODY) < BODY) return false; }
    return true;
  }

  /** reach() for where he will be in a moment: what is thin counts as well if it is about to come over the camera, which stands at boom. */
  function soon(f, d, want, feet, floor, boom) { const r = reach(f, d, want, feet, floor); return boom > W.sight && boom < W.beyond + STOP ? Math.min(r, W.sight) : r; }

  // ---- how the boom follows ------------------------------------------------------------------------------------------------
  let rest = 0, hidden = 0, since = 9, least = 0, pace = 0; // pace: m/s, of the boom
  /** The boom a picture later on its way to `to`, as a weight on a well damped spring: the same way at every number of pictures. */
  function glide(boom, to, w, dt) {
    const x = boom - to, c = pace + w * x, e = Math.exp(-w * dt), y = (x + c * dt) * e;
    pace = (pace - w * c * dt) * e;
    if (x * y <= 0) { pace = 0; return to; }
    return to + y;
  }
  /** It had to come nearer: it stays there for a moment, and for longer where it has been let out and called back just now (a row of bays). */
  function pulled(boom) { if (boom > least + 0.3) { rest = since < AGAIN ? SHY : REST; since = 0; } else rest = Math.max(rest, REST); least = boom; }
  /**
   * boom: as it was. hard: what reach() said just now, the last it was asked. soon: how far it will be free in a moment. want: how far it may be.
   * In at once where the camera would be inside something; for what will close the way in a moment, or hides him for longer than a moment, in
   * gently; out gently, and not before the way has been free for a while.
   */
  function follow(dt, boom, hard, soon, want, snap = false) {
    const sight = Math.min(hard, W.sight);
    if (snap) { rest = hidden = pace = 0; since = 9; least = sight; return sight; }
    since += dt; rest = Math.max(0, rest - dt);
    if (boom > hard) { boom = hard; pace = Math.min(0, pace); pulled(boom); }
    let to = hard;
    if (boom > sight + 0.02) { // something thin stands between him and the camera
      hidden += dt; if (hidden > PATIENCE) to = sight;
      if (at(boom, TUBE) < SPARE || lastFace(sight, boom) > 0) { boom = to = sight; pace = 0; pulled(boom); }
    } else { hidden = 0; to = sight; }
    if (soon < to) to = soon;
    if (to < boom) { if (pace > 0) pace = 0; boom = glide(boom, to, IN, dt); if (to < want - 0.02) pulled(boom); }
    else if (rest === 0) { if (pace < 0) pace = 0; boom = glide(boom, to, OUT, dt); least = Math.max(least, Math.min(boom, to)); }
    else pace = 0;
    return boom;
  }

  /** How far the way is free of trains, buses and trucks, t seconds from now. Nobody rides in them here (src/tram-ride.js answers then). */
  function bodies(f, d, want, feet, t) {
    const o = W.bodies; let best = want; if (!o) return best;
    for (let i = 0; i < o.count; i++) {
      const k = o.kind[i]; if ((k !== KIND.bus && k !== KIND.train) || o.open[i] === DRIVEN) continue;
      const x = f.x - o.x[i] - o.vx[i] * t, z = f.z - o.z[i] - o.vz[i] * t, R = o.r[i] + want + 1; if (x * x + z * z > R * R) continue;
      const base = o.y[i]; if (base - feet > 2.5 || feet - base > 2.5) continue;
      const h = o.heading[i], sn = Math.sin(h), c = Math.cos(h), u = -x * sn - z * c, v = x * c - z * sn, du = -d.x * sn - d.z * c, dv = d.x * c - d.z * sn, hl = o.hl[i], hw = o.hw[i];
      const beside = Math.max(Math.abs(u) - hl, Math.abs(v) - hw); if (beside < 0.05) continue; // (he stands in it, or it drives through him)
      const more = Math.min(ROUND, beside - 0.02), top = base + TALL[k] + ROUND - f.y;
      let a = 0, b = best;
      if (Math.abs(du) > 1e-6) { const p = (-hl - more - u) / du, q = (hl + more - u) / du; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } else if (Math.abs(u) > hl + more) continue;
      if (Math.abs(dv) > 1e-6) { const p = (-hw - more - v) / dv, q = (hw + more - v) / dv; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); } else if (Math.abs(v) > hw + more) continue;
      if (d.y > 1e-6) b = Math.min(b, top / d.y);
      if (a < b && a > 0) best = a;
    }
    return best;
  }

  function room(x, y, z, cap) { const r = walls(x, y, z, cap); if (r <= 0) return r; const g = fixed === fixed ? fixed : under(x, z, gh); return Math.min(r, Math.max(0, y - g + 0.05)); }

  /** The farthest near plane whose corners are still in the room there is. */
  function fits(r, fov, aspect) { const h = Math.tan(fov * Math.PI / 360), n = (r - SPARE) / Math.sqrt(1 + h * h * (1 + aspect * aspect)); let k = 0; while (k < NEARS.length - 1 && NEARS[k] > n) k++; return k; }
  let nearNow = 0, wait = 0;
  function near(r, fov, aspect, dt, snap = false) {
    const k = fits(r, fov, aspect);
    if (snap || k > nearNow) { nearNow = k; wait = 0; } else if (k < nearNow) { wait += dt; if (wait > NEAR_WAIT) { nearNow = k; wait = 0; } } else wait = 0;
    return NEARS[nearNow];
  }

  const W = { faces, ground: null, river: null, bodies: null, sight: Infinity, beyond: 0, reach, soon, follow, goes, clearOfBodies: (f, d, want, feet) => Math.min(bodies(f, d, want, feet, 0), bodies(f, d, want, feet, SOON)), walls, room, near, nearest: (r, fov, aspect) => NEARS[fits(r, fov, aspect)] };
  return W;
}
