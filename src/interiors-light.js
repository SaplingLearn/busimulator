// The light inside a building, worked out once when it is loaded: one light map for the rooms' own
// floors, walls and ceilings, and light by the point for everything else (furniture, trims, people).
//
// Three sources, kept apart because the clock changes them separately (src/interiors.js):
//   day      sky light through the windows and glass doors
//   evening  lamps of rooms that are lit when it is dark
//   always   lamps of rooms that are lit all day (halls, corridors, shops)
// Light goes from room to room through openings and stair holes, and bounces off walls, floor and
// ceiling (their colours decide how much). Corners, and the floor and wall beside furniture, are
// shaded. Values are 0..4, kept as the square root in 8 bits.
//
// No DOM and no three.js. bake() is a generator: every `yield` is a place to stop for this frame.

const LAMP = 1.05;              // a lamp of power 1, one metre away
const SKY = 5.2;                // an unhindered sky seen through a window, against the outdoors' ambient light
const DOOR_LEAK = 0.12;         // share of an opening's light that a door (usually shut) lets by
const CORNER = 0.34, CORNER_AT = 0.2;
const UNDER = 0.55, UNDER_AT = 0.13;
const TEXEL_FLOOR = [[60, 0.16], [400, 0.3], [Infinity, 0.6]], TEXEL_WALL = [[60, 0.25], [400, 0.4], [Infinity, 0.7]];
const ATLAS_W = 1024, ATLAS_H = 2048;

export const encode = (x) => Math.min(255, Math.round(Math.sqrt(Math.max(0, x) / 4) * 255));

/** Everything the light needs to know about the rooms, and light at a point. */
export function createLight(b, kit, quick = false) { const s = lightSteps(b, kit, quick); let r; do r = s.next(); while (!r.done); return r.value; }
/** The same in pieces: every yield is a place to stop. */
export function* lightSteps(b, kit, quick = false) {
  const rooms = b.rooms.map((r) => ({ r, lamps: [], ports: [], solids: [], convex: isConvex(r.ring), bounce: [0, 0, 0], area: 0, rho: 0.6 }));
  const P = b.placed;
  for (let i = 0; i < P.n; i++) {
    if (i % 2000 === 1999) yield;
    const part = kit.parts.get(b.parts[P.part[i]]);
    if (!part) continue;
    const c = Math.cos(P.turn[i]), s = Math.sin(P.turn[i]), m = rooms[P.room[i]];
    for (const [x, y, z, power] of part.lights) m.lamps.push([P.x[i] + x * c + z * s, P.y[i] + y, P.z[i] - x * s + z * c, power * LAMP]);
    for (const [x0, x1, y0, y1, z0, z1] of part.solids) {
      m.solids.push({ x: P.x[i] + (x0 + x1) / 2 * c + (z0 + z1) / 2 * s, z: P.z[i] - (x0 + x1) / 2 * s + (z0 + z1) / 2 * c, c, s, hx: (x1 - x0) / 2, hz: (z1 - z0) / 2, y0: P.y[i] + y0, y1: P.y[i] + y1 });
    }
  }
  for (const l of b.lamps) rooms[l.room].lamps.push([l.x, l.y, l.z, l.power * LAMP]);
  for (const o of b.ports) {
    if (o.kind === 'shut' || o.link) continue; // no light from the next building
    const outside = o.b < 0;
    const clear = (o.door ? (o.door.clear ? 0.8 : DOOR_LEAK) : 1) * o.light;
    const w = o.w * (o.y1 - o.y0);
    for (const [k, face, n] of [[o.a, o.pa, o.n], [o.b, o.pb, [-o.n[0], -o.n[1]]]]) {
      if (k < 0) continue;
      // the light leaves the far side of the wall and comes in through the hole: thick walls take some
      const share = outside ? clear / (1 + 0.35 * o.gap) : clear;
      const from = outside ? -1 : k === o.a ? o.b : o.a;
      const p = { from, share: from < 0 && o.kind === 'entry' && !o.door?.clear ? 0.04 : share, area: w, n: [n[0], 0, n[1]], spots: [] };
      const nx = Math.min(6, Math.max(1, Math.ceil(o.w / 1.1))), ny = Math.min(3, Math.max(1, Math.ceil((o.y1 - o.y0) / 1.3)));
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) {
        const t = (i + 0.5) / nx;
        p.spots.push([face[0][0] + (face[1][0] - face[0][0]) * t, o.y0 + (o.y1 - o.y0) * (j + 0.5) / ny, face[0][1] + (face[1][1] - face[0][1]) * t, w / nx / ny]);
      }
      rooms[k].ports.push(p);
    }
  }
  for (const v of b.voids) {
    const w = (v.x1 - v.x0) * (v.z1 - v.z0), n = Math.max(1, Math.min(4, Math.ceil(Math.sqrt(w) / 1.5)));
    for (const [k, from, y, up] of [[v.lo, v.hi, v.y0, -1], [v.hi, v.lo, v.y1, 1]]) {
      const p = { from, share: 1, area: w, n: [0, up, 0], spots: [] };
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) p.spots.push([v.x0 + (v.x1 - v.x0) * (i + 0.5) / n, y, v.z0 + (v.z1 - v.z0) * (j + 0.5) / n, w / n / n]);
      rooms[k].ports.push(p);
    }
  }

  yield;

  // the light that has bounced about: even in each room, exchanged through the openings
  for (const m of rooms) {
    const { r } = m;
    let a = 0, wall = 0;
    for (let i = 0, j = r.ring.length - 1; i < r.ring.length; j = i++) {
      a += r.ring[j][0] * r.ring[i][1] - r.ring[i][0] * r.ring[j][1];
      wall += Math.hypot(r.ring[i][0] - r.ring[j][0], r.ring[i][1] - r.ring[j][1]) * r.h;
    }
    a = Math.abs(a) / 2;
    m.area = 2 * a + wall;
    m.rho = Math.min(0.8, (a * r.albedo[0] + wall * r.albedo[1] + a * r.albedo[2]) / m.area * 0.92);
    m.flux = [0, 0, 0];
    for (const p of m.ports) if (p.from < 0) m.flux[0] += p.area * p.share * SKY * 0.75;
    for (const l of m.lamps) m.flux[r.always ? 2 : 1] += l[3] * 4 * Math.PI * 0.75;
  }
  for (let k = 0; k < 10; k++) { if (k % 3 === 0) yield; for (const m of rooms) {
    for (let c = 0; c < 3; c++) {
      let into = m.flux[c], out = m.area * (1 - m.rho);
      for (const p of m.ports) if (p.from >= 0) { into += p.area * p.share * rooms[p.from].bounce[c]; out += p.area * p.share * m.rho; } else out += p.area * m.rho;
      m.bounce[c] = into * m.rho / out;
    }
  } }

  function seen(m, x, z, tx, tz) { // the straight way between two points of a room that is not convex
    const ring = m.r.ring;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, az] = ring[j], [bx, bz] = ring[i];
      const d1 = (bx - ax) * (z - az) - (bz - az) * (x - ax), d2 = (bx - ax) * (tz - az) - (bz - az) * (tx - ax);
      if (d1 * d2 >= 0) continue;
      const d3 = (tx - x) * (az - z) - (tz - z) * (ax - x), d4 = (tx - x) * (bz - z) - (tz - z) * (bx - x);
      if (d3 * d4 < 0) return false;
    }
    return true;
  }

  // Of every point that light comes from in such a room: which wall one meets first in each direction. The walls' ends part the
  // circle into sectors, and in each it is one and the same wall. Made when it is first asked for (`quick`: in the bake, where
  // thousands of points ask; a single point is quicker answered by seen()).
  function sectors(m, x, z) {
    const ring = m.r.ring, n = ring.length, turns = [...new Set(ring.map(([a, c]) => Math.atan2(c - z, a - x)))].sort((p, q) => p - q), k = turns.length, walls = new Float64Array(k * 4);
    for (let i = 0; i < k; i++) {
      const a = turns[i], c = i + 1 < k ? turns[i + 1] : turns[0] + 2 * Math.PI, dx = Math.cos((a + c) / 2), dz = Math.sin((a + c) / 2);
      let best = Infinity;
      for (let q = 0, j = n - 1; q < n; j = q++) {
        const ax = ring[j][0] - x, az = ring[j][1] - z, ex = ring[q][0] - ring[j][0], ez = ring[q][1] - ring[j][1], d = dx * ez - dz * ex;
        if (Math.abs(d) < 1e-12) continue;
        const t = (ax * ez - az * ex) / d, u = (ax * dz - az * dx) / d;
        if (t > 0 && t < best && u > -1e-9 && u < 1 + 1e-9) { best = t; const g = ax * ez - az * ex > 0 ? 1 : -1; walls[i * 4] = ez * g; walls[i * 4 + 1] = -ex * g; walls[i * 4 + 2] = (ax * ez - az * ex) * g; }
      }
      if (best === Infinity) walls[i * 4 + 2] = Infinity;
    }
    return { turns: Float64Array.from(turns), walls };
  }
  /** seen() from such a point: dx, dz from it to the other end. */
  function clear(s, dx, dz) {
    const a = Math.atan2(dz, dx), T = s.turns; let lo = 0, hi = T.length;
    while (lo < hi) { const c = (lo + hi) >> 1; if (T[c] <= a) lo = c + 1; else hi = c; }
    const i = (lo ? lo - 1 : T.length - 1) * 4, W = s.walls;
    return dx * W[i] + dz * W[i + 1] <= W[i + 2];
  }

  /** Flat lists of what gives light in a room: x, y, z, size, normal, its light three times. */
  function flat(m) {
    let n = 0; for (const p of m.ports) n += p.spots.length;
    const S = new Float64Array(n * 10); let k = 0;
    for (const p of m.ports) {
      const q = p.from < 0 ? [SKY, 0, 0] : rooms[p.from].bounce;
      for (const s of p.spots) { S[k++] = s[0]; S[k++] = s[1]; S[k++] = s[2]; S[k++] = s[3]; for (const v of p.n) S[k++] = v; for (const v of q) S[k++] = v * p.share * s[3]; }
    }
    m.spots = S; m.points = new Float64Array(m.lamps.flat());
    m.far = m.convex || !quick ? null : new Array(n + m.lamps.length).fill(null);
  }

  /** out[0..2] = day, evening, always light on a surface at p facing n (a unit vector). */
  function at(room, x, y, z, nx, ny, nz, out) {
    const m = rooms[room]; if (!m.spots) flat(m);
    const S = m.spots, L = m.points, F = m.far, convex = m.convex;
    let day = m.bounce[0], eve = m.bounce[1], alw = m.bounce[2], lx = NaN, lz = NaN, free = false;
    for (let i = 0, k = 0; i < S.length; i += 10, k++) {
      const dx = S[i] - x, dy = S[i + 1] - y, dz = S[i + 2] - z, face = dx * nx + dy * ny + dz * nz;
      if (face <= 0) continue;
      const front = -(dx * S[i + 4] + dy * S[i + 5] + dz * S[i + 6]); // in front of the opening
      if (front <= 0.001) continue;
      const d2 = dx * dx + dy * dy + dz * dz, e = front * face / (d2 * (Math.PI * d2 + S[i + 3]));
      if (!convex) {
        if (e * S[i + 3] < 1e-4) continue;
        const bx = S[i] + S[i + 4] * 0.02, bz = S[i + 2] + S[i + 6] * 0.02;
        if (bx !== lx || bz !== lz) { lx = bx; lz = bz; free = F ? clear(F[k] ??= sectors(m, bx, bz), x - bx, z - bz) : seen(m, x, z, bx, bz); } // (the points of a window stand over each other)
        if (!free) continue;
      }
      day += e * S[i + 7]; eve += e * S[i + 8]; alw += e * S[i + 9];
    }
    let own = 0;
    for (let i = 0, k = S.length / 10; i < L.length; i += 4, k++) {
      const dx = L[i] - x, dy = L[i + 1] - y, dz = L[i + 2] - z, d2 = dx * dx + dy * dy + dz * dz + 0.05;
      const face = (dx * nx + dy * ny + dz * nz) / Math.sqrt(d2);
      if (face <= -0.2) continue;
      const e = L[i + 3] * (face * 0.83 + 0.17) / d2;   // a shade is no point: a little goes round
      if (e < 2e-3 || !convex && !(F ? clear(F[k] ??= sectors(m, L[i], L[i + 2]), x - L[i], z - L[i + 2]) : seen(m, x, z, L[i], L[i + 2]))) continue;
      own += Math.min(e, 2.5);
    }
    if (m.r.always) alw += own; else eve += own;
    out[0] = day; out[1] = eve; out[2] = alw;
    return out;
  }

  /** The shade of the furniture near a point of the room's own surfaces. */
  function shade(room, x, y, z) {
    let k = 1;
    for (const s of rooms[room].solids) {
      const px = x - s.x, pz = z - s.z;
      if (px * px + pz * pz > (s.hx + s.hz + 0.7) ** 2) continue;
      const lx = Math.abs(px * s.c - pz * s.s) - s.hx, lz = Math.abs(px * s.s + pz * s.c) - s.hz;
      const ex = Math.max(0, lx), ez = Math.max(0, lz), ey = Math.max(0, s.y0 - y, y - s.y1);
      const d = Math.sqrt(ex * ex + ez * ez + ey * ey);
      k *= 1 - UNDER * Math.min(1, (s.y1 - s.y0) * 2) * Math.exp(-d / UNDER_AT) * (d > 0 ? 0.75 : 1);
    }
    return k;
  }
  return { rooms, at, shade };
}

function isConvex(ring) {
  let sign = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], c = ring[(i + 2) % ring.length];
    const t = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
    if (Math.abs(t) < 1e-6) continue;
    if (sign && Math.sign(t) !== sign) return false;
    sign = Math.sign(t);
  }
  return true;
}

/** Soften what is brighter than a well lit room, so that a window sill does not burn out. */
const soft = (x) => (x < 0.5 ? x : 0.5 + (1 - Math.exp(-(x - 0.5) / 0.5)) * 0.5);

/**
 * The light map: { width, height, data (RGBA8), place: [x, y, w, h, o, s, t] of every surface }.
 * Surfaces are numbered as in the file: floor, ceiling and walls of each room, then the platforms.
 */
export function* bakeMap(b, light) { const map = layMap(b); yield* fillMap(b, light, map); return map; }
/** Its surfaces and where each lies, still dark. */
export function layMap(b) {
  const list = [];
  for (const r of b.rooms) {
    if (r.like !== r.i) continue; // has the light of the room it is like
    const size = (r.box.x1 - r.box.x0) * (r.box.z1 - r.box.z0);
    const pick = (t) => t.find(([a]) => size <= a)[1];
    const f = pick(TEXEL_FLOOR), w = pick(TEXEL_WALL);
    const { x0, x1, z0, z1 } = r.box;
    list.push({ room: r.i, o: [x0, r.y, z0], s: [x1 - x0, 0, 0], t: [0, 0, z1 - z0], n: [0, 1, 0], d: f, kind: 0 });
    list.push({ room: r.i, o: [x0, r.y + r.h, z0], s: [x1 - x0, 0, 0], t: [0, 0, z1 - z0], n: [0, -1, 0], d: w, kind: 1 });
    r.ring.forEach(([ax, az], i) => {
      const [bx, bz] = r.ring[(i + 1) % r.ring.length], L = Math.hypot(bx - ax, bz - az);
      // the ring runs so that the room is on its left on the plan: with z = -v the inward normal is (dz, -dx)
      list.push({ room: r.i, o: [ax, r.y, az], s: [bx - ax, 0, bz - az], t: [0, r.h, 0], n: [(bz - az) / L, 0, -(bx - ax) / L], d: w, kind: 2, bend: [bend(r.ring, i), bend(r.ring, (i + 1) % r.ring.length)] });
    });
  }
  for (const e of b.extra) list.push({ room: e.room, o: e.o, s: e.s, t: e.t, n: e.n, d: 0.3, kind: 0 });
  let grow = 1;
  const place = [];
  let height = 0;
  for (;;) { // shelves, highest first; coarser when it does not fit
    const order = list.map((q, i) => {
      const w = Math.min(ATLAS_W, Math.max(2, Math.ceil(Math.hypot(...q.s) / (q.d * grow)) + 1)), h = Math.min(ATLAS_W, Math.max(2, Math.ceil(Math.hypot(...q.t) / (q.d * grow)) + 1));
      return { i, w, h };
    }).sort((p, q) => q.h - p.h || p.i - q.i);
    let x = 0, y = 0, row = 0;
    for (const o of order) {
      if (x + o.w > ATLAS_W) { x = 0; y += row; row = 0; }
      place[o.i] = [x, y, o.w, o.h];
      x += o.w; row = Math.max(row, o.h);
    }
    height = y + row;
    if (height <= ATLAS_H) break;
    grow *= 1.3;
  }
  let H = 64;
  while (H < height) H *= 2;
  const data = new Uint8Array(ATLAS_W * H * 4);
  return { width: ATLAS_W, height: H, data, place, list };
}
/** Work the light out: of `rooms` (a Set; null: all) as it is, on the other rooms' surfaces even, as it is on average there. had: rooms to leave alone. */
export function* fillMap(b, light, { data, place, list }, rooms = null, had = null) {
  const e = [0, 0, 0];
  let work = 0;
  for (let i = 0; i < list.length; i++) {
    if (had?.has(list[i].room)) continue;
    if (rooms && !rooms.has(list[i].room)) {
      const [px, py, w, h] = place[i], m = light.rooms[list[i].room].bounce;
      for (let k = 0; k < 3; k++) e[k] = encode(soft(m[k] * 1.3));
      for (let v = 0; v < h; v++) for (let o = ((py + v) * ATLAS_W + px) * 4, u = 0; u < w; u++, o += 4) { data[o] = e[0]; data[o + 1] = e[1]; data[o + 2] = e[2]; data[o + 3] = 255; }
      if ((work += w * h) > 60000) { work = 0; yield; }
      continue;
    }
    const q = list[i], [px, py, w, h] = place[i], r = b.rooms[q.room], m = light.rooms[q.room], n = q.n;
    const cost = 4 + m.ports.reduce((a, p) => a + p.spots.length, 0) + m.lamps.length;
    const edges = r.ring;
    for (let v = 0; v < h; v++) for (let u = 0; u < w; u++) {
      const a = u / (w - 1), c = v / (h - 1);
      const x = q.o[0] + q.s[0] * a + q.t[0] * c + n[0] * 0.01, y = q.o[1] + q.t[1] * c + n[1] * 0.01, z = q.o[2] + q.s[2] * a + q.t[2] * c + n[2] * 0.01;
      light.at(q.room, x, y, z, n[0], n[1], n[2], e);
      let k = 1; // shade in the corners
      if (q.kind === 2) {
        const L = Math.hypot(q.s[0], q.s[2]);
        k *= corner(a * L, q.bend[0]) * corner((1 - a) * L, q.bend[1]) * corner(c * r.h) * corner((1 - c) * r.h);
      } else for (let j = 0, l = edges.length - 1; j < edges.length; l = j++) k *= corner(toSegment(x, z, edges[l], edges[j]));
      if (q.kind !== 1) k *= light.shade(q.room, x, y, z);
      const o = ((py + v) * ATLAS_W + px + u) * 4;
      data[o] = encode(soft(e[0]) * k); data[o + 1] = encode(soft(e[1]) * k); data[o + 2] = encode(soft(e[2]) * k); data[o + 3] = 255;
      if (u === w - 1 && (work += cost * w) > 60000) { work = 0; yield; }
    }
  }
}
const corner = (d, much = 1) => 1 - CORNER * much * Math.exp(-Math.max(0, d) / CORNER_AT);
/** How much of a corner there is at point i of a room's outline: none where a round wall goes on (under 15 degrees), all from 45 on. */
function bend(ring, i) {
  const n = ring.length, p = ring[(i + n - 1) % n], q = ring[i], r = ring[(i + 1) % n];
  const a = Math.abs(Math.atan2((q[0] - p[0]) * (r[1] - q[1]) - (q[1] - p[1]) * (r[0] - q[0]), (q[0] - p[0]) * (r[0] - q[0]) + (q[1] - p[1]) * (r[1] - q[1]))) * 180 / Math.PI;
  return Math.min(1, Math.max(0, (a - 15) / 30));
}
function toSegment(x, z, a, b) {
  const ex = b[0] - a[0], ez = b[1] - a[1], L = ex * ex + ez * ez;
  const t = L ? Math.min(1, Math.max(0, ((x - a[0]) * ex + (z - a[1]) * ez) / L)) : 0;
  return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t);
}
export { soft };
