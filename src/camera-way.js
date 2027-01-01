// Where the camera behind the player may be. The one place that decides it outdoors: src/player.js asks here how far the camera may go
// from him, how much room the lens has where it ends up, and how close to the lens the picture may then begin.
//
// The lens is no point. Its picture begins at a small rectangle before it (the near plane), whose corners are half a metre away on a
// wide screen: a camera whose middle is free can still look into a wall beside it. So the way to the camera is a tube, TUBE thick,
// and where he himself stands closer to a wall than that, the rectangle comes nearer to the lens and so gets smaller.
//
//   const W = createCameraWay({ collision })
//     W.faces.push(F)                     more faces (src/camera-faces.js). F.slim: beams and struts, he is seen past them: the lens stays out of them, no more.
//                                         F.bare: nothing is drawn there, it only stops the camera: the picture may begin in it
//     W.ground = fn(x, z, from)           the height one walks on there
//     W.river = fn(x, z)                  the river's level there, NaN on land
//     W.bodies = obstacles                src/obstacles.js: trains and buses are too large to melt
//     W.reach(f, d, want, feet, floor)    metres the camera may be from f along d. What is thin (an awning, a strut, a parapet) does not end the way: it cuts it
//                                         into stretches, and the camera stands on one of them. W.sight: how far before something hides him from there
//     W.soon(f, d, want, feet, floor, boom)   the same for where he will be in a moment
//     W.follow(dt, boom, hard, soon, want)   the boom a picture later, right after reach(): always on a stretch, in at once only out of a wall, all else
//                                         gently, and never onto his neck for something he is seen past
//     W.head(x, y, z, high)               how high over his feet the camera looks: lower where a roof hangs on his head
//     W.between(a, x, y, z), W.enters(...)   is a face between two places? one that is seen from the first of them?
//     W.room(x, y, z, cap)                metres to what is nearest, the ground too
//     W.near(room, fov, aspect, dt)       the near plane for it, let out again after a while; W.nearest(...) at once
// Nothing is allocated by any of them. In rooms src/interiors.js answers for itself.

import { REACH } from './camera-faces.js';
import { DRIVEN, KIND } from './obstacles.js';

const TUBE = 0.2;              // m: the way is so far from everything on all sides
const STOP = 0.25;             // m: and the camera ends so far before what closes it
const GROUND = 0.36, FLOOR = 0.35; // m over the ground under it; over a floor that is given (he flies)
const OVER = 1.45;             // m: the line to the camera begins so far over the ground
const STEP = 0.55, LEAST = 0.06; // m: steps along the way, by the room there is
const WIDENS = 0.45;           // he may stand closer to a wall than TUBE: so the tube begins narrower and gets so much thicker a metre
const THIN = 1.4;              // m of the way: what closes no more of it, with the camera beyond in the open, hides him for a moment and does not stop it; more only where he is seen past it (a beam along the way)
const BODY = 0.3;              // m: he himself never comes closer to a wall (PLAYER_RADIUS of src/player.js, a little less)
const NECK = 1.3, BRIEF = 0.15, ASIDE = 0.45; // m: closer than this the camera does not come for something he is seen past; no stretch of the way is shorter; so far beside him is looked whether he is
const MORE = 1.2;              // m: so much farther than asked for it may stand for a moment, where a beam comes across its place
const BEAM = 0.3;              // m: nowhere inside a beam (F.slim) is there so much room
const ROOM = 12;               // m: nothing that is drawn from its outside only is larger
const PIER = 1.5;              // m: no round pier is thicker
const WALL = 0.9;              // m: what is wider than this to both sides of the way is a wall
const HEAD = 0.25;             // m: the point it looks at stays so far below a roof
const MOST = 12, HITS = 256;   // stretches of the way that are told apart; faces it goes through
const SPARE = 0.1;             // m: frames, sills and pipes stick out so far from the faces known here
const NEARS = [0.3, 0.2, 0.13, 0.08, 0.05]; // m: the near planes there are. Few, because what is far away trembles a little whenever it changes
const NEAR_WAIT = 0.35;        // s before it is let out again
const IN = 13, OUT = 5, REST = 0.35, SHY = 1.8, AGAIN = 4, PATIENCE = 0.35; // 1/s: in and out gently, from standing still and back to it; s: it rests before it goes out, and if it was called back within AGAIN; s he may be hidden by something thin
const TALL = { [KIND.bus]: 3.3, [KIND.train]: 3.5 }, ROUND = 0.4, SOON = 0.35; // m: roofs of what does not melt; kept from it; s it is seen coming

export function createCameraWay({ collision }) {
  const faces = [], hitAt = new Float64Array(HITS), hitSide = new Int8Array(HITS), solid = collision.roomAt ?? null, inSolid = collision.pointInSolid ?? null;
  let fx = 0, fy = 0, fz = 0, dx = 0, dy = 0, dz = 0, low = 0, gh = 0, fixed = NaN, crossed = false, hits = 0;

  /** Metres to the nearest building or face, at most cap; less than 0: in a building. */
  function walls(x, y, z, cap, drawn = false) {
    let r = solid ? solid(x, y, z, cap) : inSolid?.(x, y, z) ? -1 : cap;
    for (let i = 0; i < faces.length && r > 0; i++) if (!drawn || !faces[i].bare) r = faces[i].room(x, y, z, r);
    return r;
  }
  /** The ground at (x, z), for somebody who comes from the height h; over the river its level. */
  function under(x, z, h) { const r = W.river ? W.river(x, z) : NaN; return r === r ? r : W.ground ? W.ground(x, z, h) : 0; }
  /** Is the camera too low at s? Sets gh, the height of the ground there as somebody reaches it who comes along the way: under a deck or on it. */
  function sunk(s) {
    const y = fy + dy * s;
    if (y < fixed + FLOOR) return true; // (a floor that is given comes on top: the bank behind him may be higher)
    if (y > low && y > gh + 1.5) return false;
    const x = fx + dx * s, z = fz + dz * s; gh = under(x, z, Math.max(gh, y - OVER)); // (of a street with a tunnel under it the one the line to the camera is over)
    if (y < gh + GROUND && fixed === fixed) gh = Math.min(gh, under(x, z, fixed)); // (who flies may be right under a deck, and nearer to it than to the ground)
    return y < gh + GROUND;
  }
  const at = (s, cap) => walls(fx + dx * s, fy + dy * s, fz + dz * s, cap);
  /** All faces the way goes through, kept here: F.at and F.side are another line's as soon as somebody else asks. 2, -2: of a beam. */
  function castOnce(far) {
    if (crossed) return; crossed = true; hits = 0;
    for (let i = 0; i < faces.length; i++) { const F = faces[i]; for (let k = F.cross(fx, fy, fz, dx, dy, dz, far) - 1; k >= 0 && hits < HITS; k--) { hitAt[hits] = F.at[k]; hitSide[hits++] = F.slim ? F.side[k] * 2 : F.side[k]; } }
  }
  /** Of the faces that the way goes through before s (and after `from`): 1, the last is seen from where he is, so at s one is behind it, in something (2: in a beam); less than 0: one is out again; 0: none. */
  function lastFace(from, s) {
    let most = from, side = 0;
    for (let k = 0; k < hits; k++) if (hitAt[k] > most && hitAt[k] <= s) { most = hitAt[k]; side = hitSide[k]; }
    return side;
  }

  // ---- the stretches of the way on which the camera may stand, one behind the other: from[k] to till[k], best no farther than end[k]. What lies
  // between two of them is thin. The last ends where the way does.
  const from = new Float64Array(MOST), till = new Float64Array(MOST), end = new Float64Array(MOST); let spans = 0;
  function open(a) { if (spans < MOST) { from[spans] = till[spans] = end[spans] = a; spans++; } else till[spans - 1] = end[spans - 1] = a; }
  function close(b, best) { const k = spans - 1; if (k > 0 && b < from[k] + BRIEF) return end[--spans - 1]; till[k] = Math.max(from[k], b); end[k] = Math.min(till[k], Math.max(from[k], best)); return end[k]; }

  function reach(f, d, want, feet, floor = NaN) {
    fx = f.x; fy = f.y; fz = f.z; dx = d.x; dy = d.y; dz = d.z; gh = feet; fixed = floor; low = Math.max(feet, 1.5) + 0.4; crossed = false; W.sight = Infinity; spans = 0; open(0);
    const r0 = walls(fx, fy, fz, TUBE + 0.05);
    if (r0 < 0) return (W.sight = 0);
    let s = 0, free = 0, slim = r0 - 0.02, slimAt = 0;
    for (let n = 0; n < 600; n++) {
      const g0 = gh, wide = Math.min(TUBE, Math.max(0.03, slim) + (s - slimAt) * WIDENS), deep = sunk(s), c = deep ? 0 : at(s, REACH);
      if (!deep && c >= wide) {
        if (s >= want + STOP) return close(s, want);
        free = s; let step = Math.max(LEAST, Math.min(STEP, (c - wide) * 0.85)); // (never over anything: no longer than the room there is)
        if (fy + dy * s < Math.max(low, gh + 1.5)) step = Math.min(step, Math.max(LEAST, fy + dy * s - gh - GROUND + 0.05));
        s = Math.min(want + STOP, s + step); continue;
      }
      // closed between free and s: where
      let a = free, b = s; for (let i = 0; i < 5; i++) { const m = (a + b) / 2; gh = g0; if (sunk(m) || at(m, TUBE + 0.05) < Math.min(TUBE, Math.max(0.03, slim) + (m - slimAt) * WIDENS)) b = m; else a = m; }
      const best = Math.min(want, Math.max(0, a - (deep ? 0.05 : STOP * Math.min(1, a))));
      if (deep || a >= want) return close(a, best);
      // is it thin, or does it only come near the line from him to the camera, and is the camera in the open behind it? In steps no longer than
      // the room there is; where the lens itself has room (SPARE) it may stand, though the tube does not fit
      castOnce(want + MORE); gh = g0; const first = spans - 1; let good = a, out = -1, hides = false, shut = false, ever = false;
      for (let q = a, k = 0; ; q += Math.max(LEAST, Math.abs(k) - SPARE / 2)) {
        const t = Math.min(q, want + MORE), side = lastFace(a - 0.05, t); if (sunk(t)) break;
        k = at(t, REACH); if (k <= 0 || side !== 0) hides = true;
        if (k < 0 && t > a + THIN) break; // (a house)
        if (k < SPARE || (side === 2 ? k < BEAM || (k < REACH - 0.05 && cased(t)) : side > 0 && (k < REACH - 0.05 || within(t)))) { if (!shut) { shut = ever = true; close(good, good - 0.05); } } // (narrow sides are not among the faces: with so much room one may be out of it all the same)
        else { if (shut) { shut = false; open(t); } good = t; if (k >= TUBE && t > a + 0.05) { out = t; break; } }
        if (t >= want && (!shut || t >= want + MORE)) break;
      }
      const f0 = Math.min(first, spans - 1); if (ever && hides) { end[f0] = Math.max(from[f0], Math.min(till[f0], best)); if (W.sight > end[f0]) W.sight = end[f0]; }
      if (out > a + THIN && broad(out)) { spans = f0 + 1; return end[f0]; } // (a deck, a bank, a roof)
      if (out < 0) return shut ? end[spans - 1] : close(good, hides || good < want ? Math.min(best, good) : want);
      s = free = out; slim = TUBE; slimAt = s;
    }
    return close(free, free);
  }

  /** Can he be at `to` in a moment, on a straight line from f? (Who walks up to a wall is not behind it then, and what closes the way there does not matter.) */
  function goes(f, to) {
    for (let i = 1; i <= 3; i++) { const k = i / 3; if (walls(f.x + (to.x - f.x) * k, f.y + (to.y - f.y) * k, f.z + (to.z - f.z) * k, BODY) < BODY) return false; }
    return true;
  }
  /** Is something between two places close to each other? */
  function between(a, x, y, z) {
    const u = x - a.x, v = y - a.y, w = z - a.z, l = Math.sqrt(u * u + v * v + w * w); if (l < 0.02) return false;
    for (let i = 0; i < faces.length; i++) if (faces[i].cross(a.x, a.y, a.z, u / l, v / l, w / l, l)) return true;
    return false;
  }
  /** Is a face between two places that is seen from the first? (Beams do not count.) */
  function enters(ax, ay, az, bx, by, bz) {
    const u = bx - ax, v = by - ay, w = bz - az, l = Math.sqrt(u * u + v * v + w * w); if (l < 1e-4) return false;
    for (let i = 0; i < faces.length; i++) { const F = faces[i]; if (!F.slim) for (let k = F.cross(ax, ay, az, u / l, v / l, w / l, l) - 1; k >= 0; k--) if (F.side[k] > 0) return true; }
    return false;
  }
  /** How high over his feet the point is that the camera looks at: `high`, and under something that hangs lower so far below that. */
  function head(x, y, z, high) {
    if (walls(x, y + high, z, HEAD) >= HEAD) return high;
    let a = high * 0.4, b = high; if (walls(x, y + a, z, HEAD) < HEAD) return high; // (beside a wall: lower is no better)
    for (let i = 0; i < 6; i++) { const m = (a + b) / 2; if (walls(x, y + m, z, HEAD) < HEAD) b = m; else a = m; }
    return a;
  }
  /** Is there nothing between two places? */
  function clear(ax, ay, az, bx, by, bz) {
    const ux = bx - ax, uy = by - ay, uz = bz - az, far = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
    for (let i = 0; i < faces.length; i++) if (!faces[i].slim && faces[i].cross(ax, ay, az, ux / far, uy / far, uz / far, far)) return false;
    if (solid) for (let q = 0; q < far;) { const c = solid(ax + ux / far * q, ay + uy / far * q, az + uz / far * q, 1); if (c <= 0) return false; q += Math.max(LEAST, c); }
    return true;
  }
  /** Is s inside of something large that is drawn from its outside only, a bank, a pier, a plinth? Then the next face to one side, the other or above is seen from behind. */
  function within(s) {
    const l = Math.sqrt(dx * dx + dz * dz) || 1, x = fx + dx * s, y = fy + dy * s, z = fz + dz * s;
    return behind(x, y, z, 0, 1, 0) || behind(x, y, z, dz / l, 0, -dx / l) || behind(x, y, z, -dz / l, 0, dx / l) || behind(x, y, z, dx, dy, dz);
  }
  /** Or inside of a round pier, whose many sides are as narrow as a beam's? (Of a beam only the broader sides are known, so two of three must say it.) */
  function cased(s) {
    const l = Math.sqrt(dx * dx + dz * dz) || 1, x = fx + dx * s, y = fy + dy * s, z = fz + dz * s;
    return behind(x, y, z, dz / l, 0, -dx / l, PIER) + behind(x, y, z, -dz / l, 0, dx / l, PIER) + behind(x, y, z, dx, dy, dz, PIER) > 1;
  }
  function behind(x, y, z, u, v, w, far = ROOM) {
    const slim = far < ROOM; let side = 1;
    for (let i = 0; i < faces.length; i++) { const F = faces[i]; if (F.slim && !slim) continue; for (let k = F.cross(x, y, z, u, v, w, far) - 1; k >= 0; k--) if (F.at[k] < far) { far = F.at[k]; side = F.side[k]; } }
    return side < 0;
  }
  /** Is what stands between him and s as broad as a wall? Then the camera does not stay behind it. Past a post, a beam, a strut he is seen. */
  function broad(s) {
    const l = Math.sqrt(dx * dx + dz * dz) || 1, u = dz / l * WALL, w = -dx / l * WALL;
    return !clear(fx + u, fy, fz + w, fx + u + dx * s, fy + dy * s, fz + w + dz * s) && !clear(fx - u, fy, fz - w, fx - u + dx * s, fy + dy * s, fz - w + dz * s);
  }
  /** Is he hidden from a camera at s, and is it better to come in for that? */
  function covered(s) {
    if (s <= W.sight + 0.02) return false;
    const l = Math.sqrt(dx * dx + dz * dz) || 1, u = dz / l * ASIDE, w = -dx / l * ASIDE, x = fx + dx * s, y = fy + dy * s, z = fz + dz * s;
    return !clear(fx + u, fy, fz + w, x, y, z) && !clear(fx - u, fy, fz - w, x, y, z) && (W.sight >= NECK || broad(s));
  }

  /** The stretch that holds s; between two of them the one before. */
  function stretch(s) { let k = spans - 1; while (k > 0 && from[k] > s + 1e-6) k--; return k; }
  /** reach() for where he will be in a moment: what is thin counts as well if it is about to come over the camera, which stands at boom. */
  function soon(f, d, want, feet, floor, boom) { const r = reach(f, d, want, feet, floor), k = stretch(boom); return k < spans - 1 && boom > till[k] && end[k] > NECK ? Math.min(r, end[k]) : r; }

  // ---- how the boom follows ------------------------------------------------------------------------------------------------
  let rest = 0, hidden = 0, penned = 0, since = 9, least = 0, pace = 0; // pace: m/s, of the boom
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
   * The boom a picture later. boom: as it was; of the way: what reach() found just now, the last it was asked. soon: how far it will be free in a
   * moment. want: how far it may be. It always ends on one of the stretches where the lens has room: at once where it stood in something, all
   * else gently. What covers him for longer than a moment brings it in, and it does not go out before the way has been free for a while.
   */
  function follow(dt, boom, hard, soon, want, snap = false) {
    const last = spans - 1;
    if (snap) { rest = hidden = penned = pace = 0; since = 9; const b = covered(hard) ? W.sight : hard; least = b; return b; }
    since += dt; rest = Math.max(0, rest - dt);
    let k = stretch(boom);
    if (boom > till[k]) { // it stands in something: to the nearer side of it, but not onto his neck for something he is seen past
      const out = k < last && (from[k + 1] - boom < boom - till[k] || end[k] < NECK) && !covered(from[k + 1]);
      if (out) boom = from[++k]; else { boom = till[k]; pulled(boom); }
      pace = out ? 0 : Math.min(0, pace);
    }
    hidden = covered(boom) ? hidden + dt : 0;
    let to = end[k]; if (hidden > PATIENCE) to = Math.min(to, W.sight);
    // shut in on his neck by something he is seen past, with the open behind it: out there
    if (k < last && end[k] < NECK && soon > from[k + 1] && !covered(from[k + 1])) { penned += dt; if (penned > PATIENCE) { boom = from[++k]; pace = penned = 0; to = end[k]; } } else penned = 0;
    if (soon < to) to = soon;
    if (to < boom) {
      if (pace > 0) pace = 0; boom = glide(boom, to, IN, dt);
      if (boom < from[k]) { if (k > 0 && (hidden > PATIENCE || end[k - 1] > NECK)) boom = end[k - 1]; else boom = from[k]; }
      if (to < want - 0.02) pulled(boom);
    } else if (rest === 0) { if (pace < 0) pace = 0; boom = glide(boom, to, OUT, dt); least = Math.max(least, Math.min(boom, to)); }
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

  function room(x, y, z, cap) { const r = walls(x, y, z, cap, true); if (r <= 0) return r; return Math.min(r, Math.max(0, y - Math.max(under(x, z, gh), fixed === fixed ? fixed : -Infinity) + 0.05)); }

  /** The farthest near plane whose corners are still in the room there is. */
  function fits(r, fov, aspect) { const h = Math.tan(fov * Math.PI / 360), n = (r - SPARE) / Math.sqrt(1 + h * h * (1 + aspect * aspect)); let k = 0; while (k < NEARS.length - 1 && NEARS[k] > n) k++; return k; }
  let nearNow = 0, wait = 0;
  function near(r, fov, aspect, dt, snap = false) {
    const k = fits(r, fov, aspect);
    if (snap || k > nearNow) { nearNow = k; wait = 0; } else if (k < nearNow) { wait += dt; if (wait > NEAR_WAIT) { nearNow = k; wait = 0; } } else wait = 0;
    return NEARS[nearNow];
  }

  /** The stretches as text, for tools/test_camera.mjs. */
  const told = () => Array.from({ length: spans }, (_, k) => `${from[k].toFixed(2)} to ${till[k].toFixed(2)}`).join(', ');

  const W = { faces, ground: null, river: null, bodies: null, sight: Infinity, reach, soon, follow, goes, between, enters, head, covered, told, clearOfBodies: (f, d, want, feet) => Math.min(bodies(f, d, want, feet, 0), bodies(f, d, want, feet, SOON)), walls, room, near, nearest: (r, fov, aspect) => NEARS[fits(r, fov, aspect)] };
  return W;
}
