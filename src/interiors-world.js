// Walking inside a building: walls with their open doors, furniture, stairs, landings, thresholds.
// Works in the building's own model space (x = u, z = -v). No DOM and no three.js.
//
// A place is free when it is in a room or in the hole of an open door. Everything a person bumps into
// is a wall segment (with a gap where a door stands open) or an upright convex solid. The feet follow
// the highest surface that is not more than STEP above them.

import { inRing } from './interiors-data.js';

export const STEP = 0.56;       // m: the highest thing one walks up onto without stairs
const HEAD = 1.62;              // m above the feet: what is higher is walked under
export const RADIUS = 0.27;     // m: a person indoors (outdoors 0.35: doors are narrower than streets)
const SLAB = 0.25;              // m: so thick is a flight or a landing for the camera
const DROP = 1.2;               // m: nobody walks off anything higher
const LIP = 0.06;               // m: how far a threshold reaches into the rooms beside it
const FRONT_FREE = 0.9;         // m of pavement in front of the last step that belong to an open front door

const TREAD = 0.04; // m between two heights of a flight before a door

export function createWorld(b, kit) { const s = worldSteps(b, kit); let r; do r = s.next(); while (!r.done); return r.value; }
/** The same in pieces: every yield is a place to stop. */
export function* worldSteps(b, kit) {
  let work = 0;
  const walls = [];             // { ax, az, bx, bz, y0, y1, door }: door blocks only while it is shut
  const passable = (o) => o.kind !== 'window' && o.kind !== 'shut' && o.y1 - o.y0 > 1.7;
  for (const r of b.rooms) {
    if (++work % 60 === 0) yield;
    const n = r.ring.length;
    for (let i = 0; i < n; i++) {
      const [ax, az] = r.ring[i], [bx, bz] = r.ring[(i + 1) % n];
      const L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L;
      const gaps = [];
      for (const o of r.ports) {
        if (!passable(o)) continue;
        const face = o.a === r.i ? o.pa : o.pb;
        const s = face.map(([x, z]) => [(x - ax) * dx + (z - az) * dz, Math.abs((x - ax) * dz - (z - az) * dx)]);
        if (s[0][1] > 0.03 || s[1][1] > 0.03) continue;
        const t0 = Math.min(s[0][0], s[1][0]), t1 = Math.max(s[0][0], s[1][0]);
        if (t0 > -0.01 && t1 < L + 0.01) gaps.push([t0, t1]);
      }
      gaps.sort((p, q) => p[0] - q[0]);
      let t = 0;
      for (const [t0, t1] of [...gaps, [L, L]]) {
        if (t0 - t > 0.005) walls.push({ ax: ax + dx * t, az: az + dz * t, bx: ax + dx * t0, bz: az + dz * t0, y0: r.y, y1: r.y + r.h, door: null });
        t = Math.max(t, t1);
      }
    }
  }
  for (const o of b.ports) {
    if (!passable(o)) continue;
    if (o.link) walls.push({ ax: o.pb[0][0], az: o.pb[0][1], bx: o.pb[1][0], bz: o.pb[1][1], y0: o.y0, y1: o.y1, door: null, link: o.link }); // while the next building is not there
    for (const k of [0, 1]) if (o.gap > 0.005) walls.push({ ax: o.pa[k][0], az: o.pa[k][1], bx: o.pb[k][0], bz: o.pb[k][1], y0: o.y0, y1: o.y1, door: null });
    if (o.door) {
      const m = o.door.port.kind === 'entry' ? 0.85 : 0.5; // where in the hole the shut leaf stands
      const at = (k) => [o.pa[k][0] + (o.pb[k][0] - o.pa[k][0]) * m, o.pa[k][1] + (o.pb[k][1] - o.pa[k][1]) * m];
      const [p, q] = [at(0), at(1)];
      walls.push({ ax: p[0], az: p[1], bx: q[0], bz: q[1], y0: o.y0, y1: o.y1, door: o.door });
    }
  }
  const solids = [];
  const addSolid = (ring, y0, y1, of = -1) => { // of: the piece of furniture it belongs to
    let a = 0, x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      a += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
      x0 = Math.min(x0, ring[i][0]); x1 = Math.max(x1, ring[i][0]); z0 = Math.min(z0, ring[i][1]); z1 = Math.max(z1, ring[i][1]);
    }
    solids.push({ ring: a < 0 ? [...ring].reverse() : ring, y0, y1, x0, x1, z0, z1, of });
  };
  for (const s of b.solids) addSolid(s.ring, s.y0, s.y1);
  const P = b.placed;
  for (let i = 0; i < P.n; i++) {
    if (++work % 800 === 0) yield;
    const part = kit.parts.get(b.parts[P.part[i]]);
    if (!part) continue;
    const c = Math.cos(P.turn[i]), s = Math.sin(P.turn[i]);
    for (const [x0, x1, y0, y1, z0, z1] of part.solids) {
      addSolid([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [P.x[i] + x * c + z * s, P.z[i] - x * s + z * c]), P.y[i] + y0, P.y[i] + y1, i);
    }
  }
  // what is near a point: walls and solids by cells of 2 m, each also in the cells it is a body's width from
  const cells = new Map(), CELL = 2, MARGIN = 0.4, NOTHING = { walls: [], solids: [], folk: [], slabs: [] };
  const file = (what, o, x0, x1, z0, z1) => {
    for (let i = Math.floor((x0 - MARGIN) / CELL); i <= Math.floor((x1 + MARGIN) / CELL); i++) for (let j = Math.floor((z0 - MARGIN) / CELL); j <= Math.floor((z1 + MARGIN) / CELL); j++) {
      const k = i * 4096 + j;
      if (!cells.has(k)) cells.set(k, { walls: [], solids: [], folk: [], slabs: [] });
      cells.get(k)[what].push(o);
    }
  };
  for (const w of walls) file('walls', w, Math.min(w.ax, w.bx), Math.max(w.ax, w.bx), Math.min(w.az, w.bz), Math.max(w.az, w.bz));
  for (const s of solids) { file('solids', s, s.x0, s.x1, s.z0, s.z1); if (++work % 1500 === 0) yield; }
  /** Somebody who is in the way of others while `on`: a circle on the floor at y (src/inside-places.js). r 0: lets everybody by. */
  function addFolk(x, y, z, r, moves = false) { // moves: runs about (src/interiors-people.js keeps x and z, and keeps him from running into the player)
    const f = { x, y, z, r, on: !moves };
    if (r > 0) { if (moves) movers.push(f); else file('folk', f, x - r, x + r, z - r, z + r); }
    return f;
  }
  const movers = [];
  function dropFolk(f) { f.on = false; for (const c of cells.values()) { const i = c.folk.indexOf(f); if (i >= 0) c.folk.splice(i, 1); } }
  const nearTo = (x, z) => cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? NOTHING;
  for (const w of b.walks) {
    if (!w.dir) continue;
    const d = w.ring.map(([x, z]) => x * w.dir[0] + z * w.dir[1]);
    w.from = Math.min(...d); w.len = Math.max(...d) - w.from;
  }
  // flights, landings and platforms from all sides: the camera's way ends at them (ray() below)
  for (const w of b.walks) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity, a = 0;
    w.ring.forEach(([x, z], i) => { const [px, pz] = w.ring.at(i - 1); a += px * z - x * pz; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); });
    const k = w.dir && w.len ? (w.y1 - w.y0) / w.len : 0;
    file('slabs', { ring: a < 0 ? [...w.ring].reverse() : w.ring, h: w.y0 - k * (w.from ?? 0), kx: k * (w.dir?.[0] ?? 0), kz: k * (w.dir?.[1] ?? 0) }, x0, x1, z0, z1);
  }
  const entries = b.ports.filter((o) => o.kind === 'entry').map((o) => ({ port: o, run: 0 }));

  /** In the hole of a door or opening? grow: metres it reaches into the rooms. */
  function inHole(o, x, z, grow = 0) {
    const dx = (o.pa[1][0] - o.pa[0][0]) / o.w, dz = (o.pa[1][1] - o.pa[0][1]) / o.w;
    const s = (x - o.pa[0][0]) * dx + (z - o.pa[0][1]) * dz;
    if (s < 0 || s > o.w) return false;
    const t = -((x - o.pa[0][0]) * o.n[0] + (z - o.pa[0][1]) * o.n[1]);
    return t >= -grow && t <= o.gap + grow;
  }
  const inRect = (v, x, z) => x > v.x0 && x < v.x1 && z > v.z0 && z < v.z1;

  /** The room at a point, or -1. */
  function roomAt(x, y, z) {
    for (const r of b.rooms) {
      if (y < r.y - 0.02 || y > r.y + r.h + 0.02 || x < r.box.x0 || x > r.box.x1 || z < r.box.z0 || z > r.box.z1) continue;
      if (inRing(r.ring, x, z)) return r.i;
    }
    for (const v of b.voids) if (y > v.y0 - 0.02 && y < v.y1 + 0.02 && inRect(v, x, z)) return v.hi;
    return -1;
  }
  /** The opening whose hole holds a point, or null. */
  function portAt(x, y, z) {
    for (const o of b.ports) if (y > o.y0 - 0.02 && y < o.y1 + 0.02 && inHole(o, x, z)) return o;
    return null;
  }
  const CRACK = 0.01, ROUND = [[CRACK, 0], [-CRACK, 0], [0, CRACK], [0, -CRACK]];
  /** Where somebody at a point is: { x, z, room }, or null outside. An opening counts as the room before it; between an opening and a
      room there may be a few millimetres that belong to neither (the bake rounds): then x and z are moved out of them. */
  function placeAt(x, y, z) {
    let room = roomAt(x, y, z);
    if (room < 0) room = portAt(x, y, z)?.a ?? -1;
    if (room >= 0) return { x, z, room };
    for (const [a, c] of ROUND) {
      room = roomAt(x + a, y, z + c);
      if (room < 0) room = portAt(x + a, y, z + c)?.a ?? -1;
      if (room >= 0) return { x: x + a, z: z + c, room };
    }
    return null;
  }
  /** Is a point in a room, and in none of its furniture? */
  function freeAt(x, y, z) {
    if (roomAt(x, y, z) < 0) return false;
    for (const s of solids) if (s.y0 < y + 0.6 && s.y1 > y - 0.85 && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && inRing(s.ring, x, z)) return false;
    return true;
  }
  /**
   * Which way a door swings for somebody at (x, z) who opens it: 1 as the plan has it, -1 the other way. Away from him, not into his
   * face, so out of the building for somebody who leaves. The plan's side is kept free of furniture; the other way only where nothing
   * stands in the way of a leaf. wall(x, y, z): is there a wall of the outdoors?
   */
  function swing(d, x, z, wall) {
    const o = d.port, l = d.leaves[0], a = l.turn + l.sign * Math.PI / 2;
    if (d.slides) return 1;
    const into = l.sign * (Math.cos(a) * o.n[0] - Math.sin(a) * o.n[1]) > 0 ? 1 : -1; // 1: into room a (a leaf of sign -1 reaches from its hinge to -x)
    const side = (x - (o.pa[0][0] + o.pb[1][0]) / 2) * o.n[0] + (z - (o.pa[0][1] + o.pb[1][1]) / 2) * o.n[1] > 0 ? 1 : -1;
    return side === into && (d.both ??= otherWay(d, wall)) ? -1 : 1;
  }
  function otherWay(d, wall) {
    const o = d.port, w = o.w / d.leaves.length, y = o.y0 + 0.9;
    for (const l of d.leaves) for (let i = 1; i <= 6; i++) for (const r of [0.55, 0.97]) {
      const a = l.turn - l.sign * i / 6 * 1.5, q = l.sign * w * r, x = l.x + Math.cos(a) * q, z = l.z - Math.sin(a) * q;
      if (inHole(o, x, z)) continue; // still between the sides of the hole
      if (o.b < 0 ? atEntry(o, x, z).d > 0.4 && wall(x, y, z) : !freeAt(x, y, z)) return false; // (0.4: a wall of the outdoors counts as 0.3 m thicker than it is drawn)
    }
    return true;
  }
  const blocks = (w) => (w.link ? !w.link.twin : !w.door || w.door.open < 0.55);

  /** The floor under (x, z) for feet at y, or null when there is none. */
  function ground(x, z, y) {
    let best = null;
    const up = (h) => { if (h <= y + STEP && (best === null || h > best)) best = h; };
    for (const r of b.rooms) {
      if (r.y > y + STEP || x < r.box.x0 - 0.01 || x > r.box.x1 + 0.01 || z < r.box.z0 - 0.01 || z > r.box.z1 + 0.01) continue;
      if (inRing(r.ring, x, z) && !r.floorVoids.some((v) => inRect(v, x, z))) up(r.y);
    }
    for (const o of b.ports) if (passable(o) && inHole(o, x, z, LIP)) up(o.y0);
    for (const w of b.walks) {
      if (Math.min(w.y0, w.y1) > y + STEP || !inRing(w.ring, x, z)) continue;
      up(w.dir ? w.y0 + (w.y1 - w.y0) * Math.min(1, Math.max(0, (x * w.dir[0] + z * w.dir[1] - w.from) / w.len)) : w.y0);
    }
    return best;
  }

  /** Move a circle that wants to be at (x, z) out of what it touches; (px, pz) is where it came from. */
  function resolve(x, z, y, px, pz, radius = RADIUS) {
    const lo = y + STEP, hi = y + HEAD;
    let hit = false;
    for (let k = 0; k < 6; k++) {
      let moved = false;
      const near = cells.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? NOTHING;
      for (const w of near.walls) {
        if (w.y1 < lo || w.y0 > hi - 0.2 || !blocks(w)) continue;
        if (Math.max(w.ax, w.bx) < x - radius || Math.min(w.ax, w.bx) > x + radius || Math.max(w.az, w.bz) < z - radius || Math.min(w.az, w.bz) > z + radius) continue;
        const ex = w.bx - w.ax, ez = w.bz - w.az, L = ex * ex + ez * ez;
        const t = L > 0 ? Math.min(1, Math.max(0, ((x - w.ax) * ex + (z - w.az) * ez) / L)) : 0;
        const dx = x - w.ax - ex * t, dz = z - w.az - ez * t, d = Math.hypot(dx, dz);
        if (d >= radius) continue;
        if (d > 1e-6) { x += dx / d * (radius - d); z += dz / d * (radius - d); } else { x = px; z = pz; }
        moved = true;
      }
      for (const s of near.solids) {
        if (s.y1 <= lo || s.y0 >= hi || s.x1 < x - radius || s.x0 > x + radius || s.z1 < z - radius || s.z0 > z + radius) continue;
        // inside: out through the nearest side; beside: away from the nearest point
        let inside = true, side = -Infinity, nx = 0, nz = 0, bd = Infinity, cx = 0, cz = 0;
        for (let i = 0, j = s.ring.length - 1; i < s.ring.length; j = i++) {
          const [ax, az] = s.ring[j], [bx, bz] = s.ring[i];
          const ex = bx - ax, ez = bz - az, L = Math.hypot(ex, ez) || 1;
          const out = ((x - ax) * ez - (z - az) * ex) / L;
          if (out > 0) inside = false;
          if (out > side) { side = out; nx = ez / L; nz = -ex / L; }
          const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (L * L)));
          const qx = ax + ex * t, qz = az + ez * t, d = Math.hypot(x - qx, z - qz);
          if (d < bd) { bd = d; cx = qx; cz = qz; }
        }
        if (inside) { x += nx * (radius - side); z += nz * (radius - side); moved = true; } else if (bd < radius) {
          const d = bd || 1;
          x += (x - cx) / d * (radius - bd); z += (z - cz) / d * (radius - bd); moved = true;
        }
      }
      for (let i = 0, n = near.folk.length; i < n + movers.length; i++) {
        const f = i < n ? near.folk[i] : movers[i - n];
        if (!f.on || Math.abs(f.y - y) > 1) continue;
        const dx = x - f.x, dz = z - f.z, d = Math.hypot(dx, dz), r = f.r + radius;
        if (d >= r - 1e-6) continue;
        if (d > 1e-6) { x += dx / d * (r - d); z += dz / d * (r - d); } else { x = px; z = pz; }
        moved = true;
      }
      if (!moved) break;
      hit = true;
    }
    return { x, z, hit };
  }

  const sees = (o) => passable(o) && (!o.link || o.link.twin) && (!o.door || o.door.open > 0.5 || o.door.clear);

  /** Where a ray meets a solid from outside, or `stop` where it does not do so before. */
  function meets(s, x, y, z, dx, dy, dz, stop) { // convex and upright: cut the ray to what is inside
    let t0 = 0, t1 = stop;
    const slab = s.h !== undefined, top = slab ? s.h + s.kx * x + s.kz * z : s.y1, low = slab ? top - SLAB : s.y0, v = slab ? dy - s.kx * dx - s.kz * dz : dy;
    if (Math.abs(v) < 1e-9) { if (y < low || y > top) return stop; } else { const p = (low - y) / v, q = (top - y) / v; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
    for (let i = 0, j = s.ring.length - 1; i < s.ring.length && t0 < t1; j = i++) {
      const ax = s.ring[j][0], az = s.ring[j][1], ex = s.ring[i][0] - ax, ez = s.ring[i][1] - az, a = (x - ax) * ez - (z - az) * ex, k = dx * ez - dz * ex; // a + k t <= 0
      if (Math.abs(k) < 1e-9) { if (a > 0) return stop; } else if (k > 0) t1 = Math.min(t1, -a / k); else t0 = Math.max(t0, -a / k);
    }
    return t0 > 0 && t0 < t1 ? t0 : stop;
  }

  /**
   * How far a ray from inside goes before it meets a wall, floor, ceiling or a solid (d: a unit vector).
   * { t, out, port }: out is true when it left through an open front door, or into the next building, at t,
   * still short of `len`.
   */
  function ray(x, y, z, dx, dy, dz, len) {
    let stop = len, last = null;
    for (let i = 0, n = Math.ceil(len * Math.hypot(dx, dz) / (MARGIN * 2)); i <= n; i++) { // by the cells it goes through
      const near = nearTo(x + dx * len * i / Math.max(1, n), z + dz * len * i / Math.max(1, n));
      if (near === last) continue;
      last = near;
      for (const s of near.solids) stop = meets(s, x, y, z, dx, dy, dz, stop);
      for (const s of near.slabs) stop = meets(s, x, y, z, dx, dy, dz, stop);
    }
    const from = placeAt(x, y, z);
    if (!from) return { t: 0, out: false };
    x = from.x; z = from.z;
    let hole = portAt(x, y, z), at = hole ? -1 : roomAt(x, y, z), t = 0;
    // Between two storeys (the eye of a stair) a floor's thickness has sides too: where the ray leaves the hole, it ends.
    const through = (v, up) => {
      const to = b.rooms[up ? v.hi : v.lo], end = ((up ? to.y : to.y + to.h) - y) / dy;
      const side = Math.min(dx > 0 ? (v.x1 - x) / dx : dx < 0 ? (v.x0 - x) / dx : Infinity, dz > 0 ? (v.z1 - z) / dz : dz < 0 ? (v.z0 - z) / dz : Infinity);
      return side < end ? -side : end; // negative: ends there
    };
    if (!hole && y < b.rooms[at].y - 0.02) { // he starts inside that thickness
      const v = b.voids.find((q) => q.hi === at && y > q.y0 - 0.02 && y < q.y1 + 0.02 && inRect(q, x, z));
      if (v) {
        const e = dy ? through(v, dy > 0) : through(v, true);
        if (!dy || e <= 0) return { t: Math.max(0, Math.min(stop, dy ? -e : Math.min(dx > 0 ? (v.x1 - x) / dx : dx < 0 ? (v.x0 - x) / dx : Infinity, dz > 0 ? (v.z1 - z) / dz : dz < 0 ? (v.z0 - z) / dz : Infinity))), out: false };
        t = e; at = dy > 0 ? v.hi : v.lo;
      }
    }
    for (let hop = 0; hop < 16; hop++) {
      if (t >= stop) break;
      if (hole) { // through the wall: out by one of its two sides, or against the reveal
        const o = hole, sx = (o.pa[1][0] - o.pa[0][0]) / o.w, sz = (o.pa[1][1] - o.pa[0][1]) / o.w;
        const kn = dx * o.n[0] + dz * o.n[1], ks = dx * sx + dz * sz;
        const n0 = (x - o.pa[0][0]) * o.n[0] + (z - o.pa[0][1]) * o.n[1], s0 = (x - o.pa[0][0]) * sx + (z - o.pa[0][1]) * sz;
        const side = ks > 0 ? (o.w - s0) / ks : ks < 0 ? -s0 / ks : Infinity, lid = dy > 0 ? (o.y1 - y) / dy : dy < 0 ? (o.y0 - y) / dy : Infinity;
        const thru = kn > 0 ? -n0 / kn : kn < 0 ? (-o.gap - n0) / kn : Infinity;
        const e = Math.min(side, lid, thru);
        if (e !== thru) return { t: Math.min(stop, Math.max(0, e)), out: false };
        t = Math.max(t, e);
        if (t >= stop) break;
        at = kn > 0 ? o.a : o.b; hole = null;
        if (at < 0) return { t, out: true, port: o };
        continue;
      }
      const r = b.rooms[at];
      let best = Infinity, next = null;
      for (let i = 0, j = r.ring.length - 1; i < r.ring.length; j = i++) {
        const [ax, az] = r.ring[j], ex = r.ring[i][0] - ax, ez = r.ring[i][1] - az, k = dx * ez - dz * ex;
        if (Math.abs(k) < 1e-9) continue;
        const u = ((ax - x) * ez - (az - z) * ex) / k, w = ((ax - x) * dz - (az - z) * dx) / k;
        if (u < t - 1e-4 || u >= best || w < -1e-6 || w > 1 + 1e-6 || inRing(r.ring, x + dx * (u + 1e-3), z + dz * (u + 1e-3))) continue;
        best = u; next = null;
        const px = x + dx * u, py = y + dy * u, pz = z + dz * u;
        for (const o of r.ports) if (sees(o) && py > o.y0 && py < o.y1 && inHole(o, px, pz, 0.01)) next = { port: o };
      }
      if (dy) {
        const up = dy > 0, u = ((up ? r.y + r.h : r.y) - y) / dy;
        if (u >= t - 1e-4 && u < best) {
          best = u; next = null;
          const v = r.voids.find((q) => (up ? q.lo : q.hi) === at && inRect(q, x + dx * u, z + dz * u));
          if (v) { const e = through(v, up); if (e < 0) best = Math.max(u, -e); else { best = Math.max(u, e); next = { room: up ? v.hi : v.lo }; } }
        }
      }
      t = Math.max(t, best);
      if (!next || t >= stop) break;
      if (next.port) hole = next.port; else at = next.room;
    }
    return { t: Math.min(t, stop), out: false };
  }

  /** The way into the next building that somebody at (x, z), feet at y, has gone through to its far end, or null. */
  function beyond(x, z, y) {
    for (const { port: o, twin } of b.links) {
      if (!twin || Math.abs(y - o.y0) > 0.8 || o.door && o.door.open < 0.55) continue;
      const dx = (o.pa[1][0] - o.pa[0][0]) / o.w, dz = (o.pa[1][1] - o.pa[0][1]) / o.w;
      const s = (x - o.pa[0][0]) * dx + (z - o.pa[0][1]) * dz, t = -((x - o.pa[0][0]) * o.n[0] + (z - o.pa[0][1]) * o.n[1]);
      if (s > -0.1 && s < o.w + 0.1 && t > o.gap && t < o.gap + 1.2) return o.link;
    }
    return null;
  }
  /** Where a point is relative to a front door: d metres out from its leaf, s metres along from its middle. */
  function atEntry(o, x, z) {
    const mx = (o.pb[0][0] + o.pb[1][0]) / 2, mz = (o.pb[0][1] + o.pb[1][1]) / 2;
    return { d: -((x - mx) * o.n[0] + (z - mz) * o.n[1]), s: (x - mx) * -o.n[1] + (z - mz) * o.n[0] };
  }
  /** The height of the way up to a front door, d metres in front of it. */
  const ramp = (e, d) => (e.foot ?? b.down) + (e.port.y0 - (e.foot ?? b.down)) * (e.rise > 0.3 ? Math.min(1, Math.max(0, 1 - (d - 0.5) / Math.max(0.3, e.rise - 0.35))) : Math.max(0, 1 - d / 0.4));
  /** The height of the ground d metres before a front door: of the steps as they are built where they are known, else an even slope. */
  const approach = (e, d) => (e.treads && d > 0 ? e.treads[Math.min(e.treads.length - 1, Math.round(d / TREAD))] : ramp(e, d));
  /** treads(x, z) -> how high a step stands there, 0 beside them. Only a flight that leads up to the door itself counts. */
  function flightOf(e, treads, mx, mz) {
    const o = e.port, at = [];
    if (o.y0 < 0.25 || e.foot || !(e.rise > 0.3)) return null;
    for (let i = 0; i * TREAD <= e.rise + 0.8; i++) at.push(treads(mx - o.n[0] * i * TREAD, mz - o.n[1] * i * TREAD));
    const top = at.findIndex((h) => h > 0);
    if (top < 0 || top * TREAD > 0.5 || Math.abs(at[top] - o.y0) > 0.2) return null;
    at.fill(at[top], 0, top);
    for (let i = 1; i < at.length; i++) if (at[i] > at[i - 1] + 0.01 || at[i - 1] - at[i] > 0.45) return null; // not one flight down
    return at[at.length - 1] < 0.3 ? at : null;
  }
  /** Does an open front door look after somebody at (x, z)? */
  function inFront(e, x, z, slack = 0) {
    const { d, s } = atEntry(e.port, x, z);
    return d > -0.02 && d < e.run + FRONT_FREE + slack && Math.abs(s) < e.port.w / 2 + 0.35 + Math.max(0, d - e.run) * 0.8 + slack;
  }
  /**
   * Somebody on the way up to an open front door wants to go from (px, pz) to (x, z): where he may be and how
   * high ({ x, z, y, hit }), or null when that is the open street, where the outdoors' own collision answers.
   */
  function onSteps(e, x, z, px, pz) {
    const o = e.port, mx = (o.pb[0][0] + o.pb[1][0]) / 2, mz = (o.pb[0][1] + o.pb[1][1]) / 2;
    // narrower towards the leaf, step by step: whoever comes at an angle is led in, not thrown back
    const room = (d) => Math.max(0.1, o.w / 2 - RADIUS + 0.02 + 0.28 * Math.min(1, Math.max(0, (d - 0.35) / 0.4)));
    const at = atEntry(o, x, z), wide = room(at.d);
    let { d, s } = at;
    if (d < e.run && Math.abs(s) > wide) { // past the side: a wall or a drop, unless one can walk on along the front there
      const from = atEntry(o, px, pz), k = Math.max(d, e.reach + 0.02);
      if (from.d >= e.run || Math.abs(from.s) > room(from.d) + 0.01) return null;
      if (d > e.reach - 0.2 && e.free(mx - o.n[0] * k - o.n[1] * s, mz - o.n[1] * k + o.n[0] * s)) {
        if (d > e.reach - 0.04) return null;
        d = Math.min(e.reach, d + Math.abs(s) - wide);      // what he cannot go to the side he goes out: the street's collision would put him there at once, 0.2 m in one frame
      }
    }
    if (d < e.run) s = Math.min(wide, Math.max(-wide, s));
    if (o.door && o.door.open < 0.55) d = Math.max(d, RADIUS + 0.05);
    if (d >= e.run && d >= RADIUS) return null;
    return { x: mx - o.n[0] * d - o.n[1] * s, z: mz - o.n[1] * d + o.n[0] * s, y: approach(e, d), hit: Math.abs(s - at.s) > 1e-6 || d !== at.d };
  }
  /** One step indoors from (px, pz) towards (x, z), feet at y: { x, z, y, hit }. Never off an edge. */
  function step(x, z, px, pz, y) {
    const r = resolve(x, z, y, px, pz), g = ground(r.x, r.z, y);
    if (g !== null && y - g < DROP) return { x: r.x, z: r.z, y: g, hit: r.hit };
    for (const [a, c] of [[r.x, pz], [px, r.z]]) { // slide along the edge
      const q = resolve(a, c, y, px, pz), h = ground(q.x, q.z, y);
      if (!q.hit && h !== null && y - h < DROP) return { x: a, z: c, y: h, hit: true };
    }
    return { x: px, z: pz, y: ground(px, pz, y) ?? y, hit: true };
  }
  /**
   * Measure the way up to a front door: steps as drawn, and how far out the street is free (free(x, z)).
   * The steps answer (e.run) from a little further out than the street lets a body come, or one would stick
   * between the two; the ground rises over e.rise.
   */
  function prepare(e, steps, free, land = null, treads = null) {
    const o = e.port, mx = (o.pb[0][0] + o.pb[1][0]) / 2, mz = (o.pb[0][1] + o.pb[1][1]) / 2;
    { const low = land?.(mx - o.n[0], mz - o.n[1]) ?? 0; e.foot = !b.down && low < -1.2 ? low : b.down; } // a door on low ground of a house that stands on the pavement
    e.door = o.door; e.run = e.rise = steps; e.reach = Infinity; e.free = free;
    for (let s = 0.1; s < 9; s += 0.1) if (free(mx - o.n[0] * s, mz - o.n[1] * s)) { e.reach = s; break; }
    if (e.reach < 9) { e.rise = Math.max(steps, e.reach - 0.3); e.run = Math.max(steps, e.reach + 0.05); }
    e.treads = treads && flightOf(e, treads, mx, mz);
    return e;
  }
  return { b, walls, solids, entries, addFolk, dropFolk, near: nearTo, passable, inHole, swing, roomAt, portAt, placeAt, ground, resolve, ray, atEntry, approach, inFront, onSteps, step, prepare, beyond };
}
