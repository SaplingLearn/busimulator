// What of a building's inside takes long to work out: its light, its triangles in one piece, where people can be. Pure (three.js for a few
// sums only), so that it can run in a worker (src/interiors-worker.js); src/interiors-building.js puts it on the graphics card.
//
//   makeInside(b, kit, { empty, front }) is a generator, every bare `yield` a place to stop. In between it yields two results:
//     { made }   everything; the light is right in the first rooms of `front` (a list; null: in all), elsewhere even, as it is on average
//     { rest }   the light of all rooms, and the people's places. Not with front null: then `made` holds the places already
//
// So the rooms behind the panes that somebody stands before are there in a fraction of the time.
import * as THREE from 'three';
import { inRing, partOf } from './interiors-data.js';
import { createWorld } from './interiors-world.js';
import { LAPTOP, places, seatsOf } from './inside-places.js';
import { cellsOf, inOrder } from './sun-cells.js';
import { bakeMap, createLight, encode, fillMap, layMap, soft } from './interiors-light.js';

const THIN = 0.06; // m: furniture narrower than this throws no shadow (a texel of the shadow map is 0.13 m)
const WALL = 0.12; // m: how thick a wall is to the sun
const LID = 0.32;  // m: how far a ceiling reaches over the wall, or the soft edge of the light runs along the top of the wall
const OVER = 0.8;  // m: the soft sun (src/look.js) asks up to 0.7 m along a wall, so also above the ceiling: where nothing is built there, a second one is

/** The rooms behind the panes within `far` metres of a point (world), and those one sees from there through an open way: the nearest first. */
export function frontRooms(b, eye, far, panes) {
  const near = new Map();
  for (const p of panes) {
    const dx = p.x - eye.x, dz = p.z - eye.z, d = Math.hypot(dx, dz) - p.r;
    if (d < far && dx * p.nx + dz * p.nz < 1) near.set(p.o.a, Math.min(near.get(p.o.a) ?? Infinity, d));
  }
  const list = [...near].sort((p, q) => p[1] - q[1]).map(([i]) => i), out = new Set(list);
  for (const i of list) for (const o of b.rooms[i].ports) {
    const k = o.a === i ? o.b : o.a;
    if (k >= 0 && !o.link && o.kind !== 'shut' && (!o.door || o.door.clear || o.door.state === 'open')) out.add(k);
  }
  for (const i of list) for (const v of b.rooms[i].voids) out.add(v.lo === i ? v.hi : v.lo);
  return [...out];
}

const SOON = 1.6e7;          // points of light looked at before the first result, about
export const INST_ROW = 256; // so many pieces stand in a row of the table that src/interiors-material.js reads (INST)
export const ITEM = 10;    // numbers of a piece of furniture: which part, room, where its foot is (3), its turn (cos, sin), its middle (3)

export function* makeInside(b, kit, { empty = false, front = null } = {}) {
  const light = createLight(b, kit, true), map = layMap(b);
  yield;
  const own = b.quads, used = new Map(), P = b.placed;
  let total = own.n, work = 0;
  const need = (name) => {
    if (used.has(name)) return used.get(name);
    const p = partOf(b, kit, name);
    if (!p) { console.warn(`interiors: ${b.ref} needs ${name}, which the kit does not have`); used.set(name, null); return null; }
    const put = (r) => { const at = { first: total, opaque: r.opaque, glass: r.glass, from: r.first }; total += r.opaque + r.glass; return at; };
    const near = put(p.near), [x0, x1, y0, y1, z0, z1] = p.box;
    const u = { n: used.size, mount: p.mount, mine: !!b.own?.parts.has(name), near, far: p.far === p.near ? near : put(p.far), r: Math.hypot(x1 - x0, y1 - y0, z1 - z0) / 2, c: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2] };
    used.set(name, u);
    return u;
  };
  // ---- the furniture; a row of numbers each: ITEM
  const items = [], rows = [];
  let seats = 0;
  const item = (u, room, ox, oy, oz, c, s, tint, tint2, mine) => {
    const it = { u, id: items.length + 1, room, ox, oy, oz, c, s, tint, tint2, x: ox + u.c[0] * c + u.c[2] * s, y: oy + u.c[1], z: oz - u.c[0] * s + u.c[2] * c, door: null, own: mine };
    items.push(it); rows.push(u.n, room, ox, oy, oz, c, s, it.x, it.y, it.z);
    return it;
  };
  for (let i = 0; i < P.n; i++) {
    const name = b.parts[P.part[i]], u = need(name);
    if (!u) continue;
    if (!empty) seats += seatsOf(kit, name);
    item(u, P.room[i], P.x[i], P.y[i], P.z[i], Math.cos(P.turn[i]), Math.sin(P.turn[i]), P.tint[i], P.tint2[i], false);
  }
  const leaves = [];
  for (const d of b.doors) for (const l of d.leaves) {
    const u = need(l.part);
    if (!u) continue;
    const o = d.port;
    leaves.push({ u, id: items.length + 1 + leaves.length, room: o.a, x: (o.pa[0][0] + o.pb[1][0]) / 2, y: (o.y0 + o.y1) / 2, z: (o.pa[0][1] + o.pb[1][1]) / 2, door: d, tint: 0, tint2: 0 });
  }
  const laptop = seats ? need(LAPTOP) : null, spare = laptop ? seats : 0; // one for whoever may have one with him: shown while he has
  yield;

  // the underside of the upper floors: a pane may reach higher than the ceiling behind it, and nobody shall see the chairs upstairs from below
  const under = [];
  for (const r of b.rooms) {
    if (r.y < b.down + 1 || r.floorVoids.length) continue;
    const list = THREE.ShapeUtils.triangulateShape(r.ring.map(([x, z]) => new THREE.Vector2(x, z)), []);
    under.push({ room: r, first: total, list }); total += list.length;
  }

  const pos = new Float32Array(total * 12), nrm = new Int8Array(total * 16), aM = new Uint8Array(total * 16), aL = new Uint8Array(total * 16);
  const shift = b.mats.length;
  const n = [0, 0, 0];
  /** Copy quad i of `q` to place k; returns its normal in n. */
  const copy = (q, i, k, mat, flags) => {
    const a = i * 12, o = k * 12, p = q.pos;
    for (let j = 0; j < 12; j++) pos[o + j] = p[a + j];
    // diagonals: right for quads and for triangles whose last two corners are one
    const ux = p[a + 6] - p[a], uy = p[a + 7] - p[a + 1], uz = p[a + 8] - p[a + 2];
    const t = q.tri[i] ? 3 : 9, s = q.tri[i] ? 0 : 3;
    const vx = p[a + t] - p[a + s], vy = p[a + t + 1] - p[a + s + 1], vz = p[a + t + 2] - p[a + s + 2];
    n[0] = uy * vz - uz * vy; n[1] = uz * vx - ux * vz; n[2] = ux * vy - uy * vx;
    if (q.tri[i]) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
    const L = Math.hypot(n[0], n[1], n[2]) || 1;
    n[0] /= L; n[1] /= L; n[2] /= L;
    // does its longest side run along s, the horizontal axis of its pattern? (wood grain)
    const e1 = Math.hypot(p[a + 3] - p[a], p[a + 4] - p[a + 1], p[a + 5] - p[a + 2]), e2 = Math.hypot(p[a + 6] - p[a + 3], p[a + 7] - p[a + 4], p[a + 8] - p[a + 5]);
    const g = e1 >= e2 ? 0 : 3, dx = p[a + g + 3] - p[a + g], dy = p[a + g + 4] - p[a + g + 1], dz = p[a + g + 5] - p[a + g + 2];
    const alongS = Math.abs(n[1]) > 0.7 ? Math.abs(dx) > Math.abs(dz) : Math.hypot(dx, dz) > Math.abs(dy);
    for (let j = 0; j < 4; j++) {
      const v = k * 16 + j * 4;
      nrm[v] = Math.round(n[0] * 127); nrm[v + 1] = Math.round(n[1] * 127); nrm[v + 2] = Math.round(n[2] * 127);
      aM[v] = mat & 255; aM[v + 1] = mat >> 8; aM[v + 2] = q.shade[i * 4 + j]; aM[v + 3] = flags | (alongS ? 2 : 0);
    }
  };
  // ---- the building's own faces. Those that are not on the light map get their light by the corner, later: `loose`
  const e = [0, 0, 0], runs = [], sheets = [], loose = [];
  const face = (i, a, c, port) => {
    const s = own.surf[i], lit = s !== 65535, room = b.rooms[a];
    copy(own, i, i, own.mat[i], (lit ? 1 : 0) | (room.always ? 4 : 0));
    const o = i * 12;
    if (lit) {
      const q = map.list[s], [px, py, w, h] = map.place[s];
      const ss = q.s[0] ** 2 + q.s[1] ** 2 + q.s[2] ** 2, tt = q.t[0] ** 2 + q.t[1] ** 2 + q.t[2] ** 2;
      for (let j = 0; j < 4; j++) {
        const x = pos[o + j * 3] - q.o[0], y = pos[o + j * 3 + 1] - q.o[1], z = pos[o + j * 3 + 2] - q.o[2];
        const u = Math.min(1, Math.max(0, (x * q.s[0] + y * q.s[1] + z * q.s[2]) / ss)), v = Math.min(1, Math.max(0, (x * q.t[0] + y * q.t[1] + z * q.t[2]) / tt));
        const U = Math.round((px + 0.5 + u * (w - 1)) / map.width * 65535), V = Math.round((py + 0.5 + v * (h - 1)) / map.height * 65535);
        aL.set([U & 255, U >> 8, V & 255, V >> 8], i * 16 + j * 4);
      }
      return;
    }
    loose.push([i, a, c, port]);
  };
  // which opening a run belongs to: runs of openings come right after the rooms, in the file's order
  const portOf = (a, c, first, by = [0, 0, 0]) => {
    let best = null, bd = 1;
    const x = own.pos[first * 12] + by[0], y = own.pos[first * 12 + 1] + by[1], z = own.pos[first * 12 + 2] + by[2];
    for (const o of b.rooms[a].ports) {
      if ((o.b < 0 ? o.a : o.b) !== c && o.a !== c) continue;
      if (y < o.y0 - 0.2 || y > o.y1 + 0.2) continue;
      const mx = (o.pa[0][0] + o.pb[1][0]) / 2, mz = (o.pa[0][1] + o.pb[1][1]) / 2, d = Math.hypot(x - mx, z - mz) - o.w / 2 - o.gap / 2;
      if (d < bd) { bd = d; best = o; }
    }
    return bd < 0.35 ? best : null;
  };
  // What of an opening to the street is its frame, bars, lining or glass: from out there one sees the outdoors' own (look() leaves these
  // out where one looks in through it). Only the sill or threshold stays: the floor ends before the wall.
  const put = (out, r, port) => {
    if (!port || port.b >= 0 || port.link || (port.kind !== 'window' && port.kind !== 'entry')) { out.push({ ...r, port: -1 }); return; }
    let from = r.first, was = null;
    const y0 = port.y0 - (r.move ? b.moves[r.move - 1][1] : 0);
    for (let i = r.first; i <= r.first + r.count; i++) {
      const is = i < r.first + r.count ? !(nrm[i * 16 + 1] > 110 && Math.abs(own.pos[i * 12 + 1] - y0) < 0.04) : null;
      if (was !== null && is !== was) { out.push({ ...r, first: from, count: i - from, port: was ? port.i : -1 }); from = i; }
      was = is;
    }
  };
  for (const [list, out] of [[b.runs, runs], [b.glass, sheets]]) {
    for (let k = 0; k < list.length; k++) {
      const [first, count, a, c, move = 0] = list[k];
      if (move) { put(out, { first, count, a, b: c, move }, list === b.runs && k < b.rooms.length ? null : portOf(a, c, first, b.moves[move - 1])); continue; } // drawn before, for other rooms: shown again further on
      const port = list === b.runs && k < b.rooms.length ? null : portOf(a, c, first);
      for (let i = first; i < first + count; i++) { face(i, a, c, port); if (++work % 1500 === 0) yield; }
      put(out, { first, count, a, b: c, move: 0 }, port);
    }
  }
  // ---- the parts
  for (const u of used.values()) {
    if (!u) continue;
    const from = u.mine ? b.own.quads : kit.quads, by = u.mine ? 0 : shift; // (a house's own parts are of its own materials)
    for (const r of u.near === u.far ? [u.near] : [u.near, u.far]) for (let i = 0; i < r.opaque + r.glass; i++) { copy(from, r.from + i, r.first + i, from.mat[r.from + i] + by, 0); if (++work % 6000 === 0) yield; }
  }
  for (const { room: r, first, list } of under) {
    list.forEach((t, i) => {
      const [p, q, s] = t.map((k) => r.ring[k]), down = (q[1] - p[1]) * (s[0] - p[0]) - (q[0] - p[0]) * (s[1] - p[1]) < 0, k = first + i;
      for (const [j, [x, z]] of (down ? [p, q, s, s] : [p, s, q, q]).entries()) {
        pos.set([x, r.y - 0.03, z], k * 12 + j * 3); nrm[k * 16 + j * 4 + 1] = -127;
        const v = k * 16 + j * 4, m = own.mat[b.runs[r.i][0]]; aM[v] = m & 255; aM[v + 1] = m >> 8; aM[v + 2] = 255;
        aL.fill(encode(0.12), v, v + 3);
      }
    });
    runs.push({ first, count: list.length, a: r.i, b: r.i, move: 0, port: -1, under: true });
  }
  const idx = new Uint32Array(total * 6);
  for (let q = 0, i = 0; q < total; q++) { const v = q * 4; idx[i++] = v; idx[i++] = v + 1; idx[i++] = v + 2; idx[i++] = v; idx[i++] = v + 2; idx[i++] = v + 3; }
  yield;
  const dp = [];
  const { thick } = yield* shadows(b, runs, dp);
  yield;

  // ---- the light of what has none of the map: of rooms in `done` as it is, elsewhere even
  let done = null;
  const lit = (r, x, y, z, nx, ny, nz) => { if (!done || done.has(r)) light.at(r, x, y, z, nx, ny, nz, e); else { const m = light.rooms[r].bounce; e[0] = m[0] * 1.3; e[1] = m[1] * 1.3; e[2] = m[2] * 1.3; } };
  const faceLight = ([i, a, c, port]) => {
    const o = i * 12, n = [nrm[i * 16] / 127, nrm[i * 16 + 1] / 127, nrm[i * 16 + 2] / 127];
    for (let j = 0; j < 4; j++) {
      const x = pos[o + j * 3] + n[0] * 0.02, y = pos[o + j * 3 + 1] + n[1] * 0.02, z = pos[o + j * 3 + 2] + n[2] * 0.02;
      let r = a;
      if (c !== a) {
        if (port) { // in the wall between two rooms: the light of the nearer side
          const t = -((x - port.pa[0][0]) * port.n[0] + (z - port.pa[0][1]) * port.n[1]);
          if (t > port.gap / 2) r = c;
        } else { const hi = b.rooms[a].y > b.rooms[c].y ? a : c; r = y > b.rooms[hi].y - 0.15 ? hi : hi === a ? c : a; }
      }
      lit(r, x, y, z, n[0], n[1], n[2]);
      if (port && port.b < 0 && port.kind !== 'shut' && !port.link) { // the reveal of a window stands in the light itself
        const t = -((x - port.pa[0][0]) * port.n[0] + (z - port.pa[0][1]) * port.n[1]);
        if (t > 0.01 && (port.kind === 'window' || port.door?.clear)) e[0] = Math.max(e[0], n[0] * port.n[0] + n[2] * port.n[1] > 0.5 ? 0.4 : 0.6 + 0.6 * t);
      }
      for (let k = 0; k < 3; k++) aL[i * 16 + j * 4 + k] = encode(soft(e[k]) * 0.94);
    }
  };

  const moved = 1 + items.length + leaves.length, count = moved + b.moves.length + spare;
  const inst = new Uint8Array(4 * 4 * INST_ROW * Math.ceil(count / INST_ROW)), col = new THREE.Color();
  const tint = (i, k, t) => { if (!t) return; col.set(b.tints[t - 1]); inst.set([col.r, col.g, col.b].map((x) => Math.round(Math.sqrt(x) * 255)).concat(255), i * 16 + k * 4); };
  const firsts = new Map(); // the ids of each room's furniture begin here; that of like rooms comes in the same order
  for (const it of items) { if (!firsts.has(it.room)) firsts.set(it.room, it.id); }
  const itemLight = (it) => {
    const m = it.u.mount, o = it.id * 16, r0 = b.rooms[it.room];
    if (!it.door && !it.own && r0.like !== r0.i) { // lit like the one there
      const from = (firsts.get(r0.like) + it.id - firsts.get(r0.i)) * 16;
      inst.copyWithin(o, from, from + 4); inst.copyWithin(o + 12, from + 12, from + 16);
      tint(it.id, 1, it.tint); tint(it.id, 2, it.tint2);
      return;
    }
    let { x, y, z } = it;
    if (it.door) { // a leaf has two sides, each in the light of its own room (column 1; own.a of 0.75 says so): in the middle of the two a white one glowed in a dark store
      const p = it.door.port, two = p.b >= 0;
      const side = (r, s) => { const g = s * (p.gap / 2 + 0.06), X = x + p.n[0] * g, Z = z + p.n[1] * g; lit(r, X, y, Z, p.n[0] * s, 0, p.n[1] * s); return e.map((v) => encode(soft(v) * 0.94)); };
      const a = side(p.a, 1);
      inst.set([...a, 191], o); inst.set([...(two ? side(p.b, -1) : a), 0], o + 4);
      inst.set([Math.round((p.n[0] * 0.5 + 0.5) * 255), Math.round((p.n[1] * 0.5 + 0.5) * 255), r0.always ? 255 : 0, it.door.front ? 0 : 255], o + 12);
      return;
    }
    if (m === 'wall') { x += it.s * 0.12; z += it.c * 0.12; }
    if (m === 'ceiling') y -= 0.1; else y = Math.max(y, it.oy + 0.35);
    const sum = [0, 0, 0], day = [0, 0, 0, 0];
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, c], k) => { lit(it.room, x, y, z, a, 0, c); day[k] += e[0]; for (let j = 0; j < 3; j++) sum[j] += e[j] * 0.17; });
    lit(it.room, x, y, z, 0, m === 'ceiling' ? -1 : 1, 0);
    for (let j = 0; j < 3; j++) sum[j] += e[j] * 0.32;
    const all = day[0] + day[1] + day[2] + day[3] || 1;
    inst.set([encode(soft(sum[0])), encode(soft(sum[1])), encode(soft(sum[2])), 255], o);
    tint(it.id, 1, it.tint); tint(it.id, 2, it.tint2);
    const w = (d) => Math.round(Math.min(1, Math.max(0, 0.5 + d / all)) * 255);
    inst.set([w(day[0] - day[1]), w(day[2] - day[3]), b.rooms[it.room].always ? 255 : 0, 255], o + 12);
  };
  /** The light: of `rooms` (null: all) as it is, elsewhere even. had: these rooms have theirs already. */
  function* lights(rooms, had = null) {
    done = rooms;
    yield* fillMap(b, light, map, rooms, had);
    for (const f of loose) { if (had && had.has(f[1]) && had.has(f[2] < 0 ? f[1] : f[2])) continue; faceLight(f); if (++work % 200 === 0) yield; }
    for (const it of items) { if (had && had.has(it.room)) continue; itemLight(it); if (++work % 60 === 0) yield; }
    for (const it of leaves) itemLight(it);
  }
  /** Where people can be, and a laptop for whoever may have one with him; `at`: its place among `places`. */
  function* people() {
    const list = empty ? [] : yield* places(b, createWorld(b, kit), kit), mine = [];
    list.forEach((p, i) => {
      if (!laptop || !p.prop || mine.length >= spare || !p.does.some((d) => d === 'sitLaptop' || d === 'sitLap')) return;
      const q = p.prop, c = -Math.cos(q.turn), s = -Math.sin(q.turn), it = { u: laptop, id: count - spare + mine.length, room: p.room, ox: q.x, oy: q.y, oz: q.z, c, s, x: q.x, y: q.y + laptop.c[1], z: q.z, own: true, door: null, tint: 0, tint2: 0 };
      itemLight(it);
      mine.push({ at: i, room: p.room, ox: q.x, oy: q.y, oz: q.z, c, s, x: it.x, y: it.y, z: it.z, id: it.id });
    });
    return { places: list, laptops: mine };
  }
  const first = front && new Set();
  if (first) { // the nearest ones, until that takes about 0.4 s
    const cost = new Float64Array(b.rooms.length);
    map.list.forEach((q, i) => { const m = light.rooms[q.room]; cost[q.room] += map.place[i][2] * map.place[i][3] * m.ports.reduce((a, p) => a + p.spots.length, 4 + m.lamps.length); });
    let sum = 0;
    for (const i of front) { const k = b.rooms[i].like; if (first.has(k)) continue; if ((sum += cost[k]) > SOON && first.size) break; first.add(k); }
  }
  if (first) for (const r of b.rooms) if (first.has(r.like)) first.add(r.i);
  yield* lights(first);
  const wall = new Float32Array(dp), castA = cellsOf(castersOf(b, idx), pos), castB = cellsOf(inOrder(thick), wall); // (sorted: src/sun-cells.js)
  yield;
  const made = {
    floors: floorsOf(b),
    parts: [...used.values()].map((u) => u && { near: u.near, far: u.far, r: u.r, c: u.c }), leafParts: leaves.map((l) => l.u.n), laptop: laptop?.n ?? -1,
    items: Float64Array.from(rows), runs, sheets, pos, nrm, aM, idx, dp: wall, thick, castA: castA.index, castAAt: castA.at, castABox: castA.box, castB: castB.index, castBAt: castB.at, castBBox: castB.box, count, moved, spare, width: map.width, height: map.height,
  };
  if (!first) { Object.assign(made, { aL, inst, map: map.data }, yield* people()); yield { made }; return; }
  // (whoever gets this takes it away, src/interiors-worker.js: what the rest of the light still needs goes out as a copy)
  Object.assign(made, { pos: pos.slice(), nrm: nrm.slice(), aL: aL.slice(), inst: inst.slice(), map: map.data.slice(), places: null, laptops: null });
  yield { made };
  yield* lights(null, first);
  yield { rest: { aL, inst, map: map.data, ...yield* people() } };
}

/** Which material the floor of each room has: src/sound.js hears it. */
function floorsOf(b) {
  const of = new Map(b.rooms.filter((r) => r.like === r.i).map((r) => [r.surf, r.i])), out = new Int16Array(b.rooms.length).fill(-1);
  for (let i = 0; i < b.opaque; i++) { const r = of.get(b.quads.surf[i]); if (r !== undefined && out[r] < 0) out[r] = b.quads.mat[i]; }
  for (const r of b.rooms) out[r.i] = out[r.like];
  return out;
}

/** The corners of the faces that throw a shadow: without the furniture's narrower than half a texel of the shadow map (six in ten of a big house's), they throw none. */
function castersOf(b, idx) {
  const { surf, pos: p } = b.quads, out = new Uint32Array(b.opaque * 6); let n = 0;
  for (let i = 0; i < b.opaque; i++) {
    if (surf[i] === 65535) { // furniture; a wall, a floor, a ceiling always, or the sun comes through
      const o = i * 12, side = (j) => Math.hypot(p[o + j + 3] - p[o + j], p[o + j + 4] - p[o + j + 1], p[o + j + 5] - p[o + j + 2]);
      if (Math.min(side(0), side(3)) < THIN) continue;
    }
    for (let k = 0; k < 6; k++) out[n++] = idx[i * 6 + k];
  }
  return out.slice(0, n);
}

/** Into dp: what stands between the sun and the floor besides the rooms' own faces, as triangles. */
function* shadows(b, runs, dp) {
  // the walls a second time, a little further out: a wall has a thickness, or the soft edge of its shadow lies along its foot
  const Q = b.quads;
  const wall = (i, m) => {
    if (Q.surf[i] === 65535) return;
    let p = Q.pos.subarray(i * 12, i * 12 + 12);
    if (m) { // of a room drawn again further on: the face itself too
      p = p.map((x, k) => x + m[k % 3]);
      for (const k of Q.tri[i] ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) dp.push(p[k * 3], p[k * 3 + 1], p[k * 3 + 2]);
    }
    const ux = p[3] - p[0], uy = p[4] - p[1], uz = p[5] - p[2], vx = p[6] - p[3], vy = p[7] - p[4], vz = p[8] - p[5];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz);
    if (l < 1e-6 || Math.abs(ny) > 0.01 * l) return;
    const ox = -nx / l * WALL, oz = -nz / l * WALL;
    for (const k of Q.tri[i] ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]) dp.push(p[k * 3] + ox, p[k * 3 + 1], p[k * 3 + 2] + oz);
  };
  for (let i = 0; i < b.opaque; i++) wall(i, null);
  for (const r of runs) if (r.move) for (let i = r.first; i < r.first + r.count; i++) wall(i, b.moves[r.move - 1]);
  // the slit over each wall, between the ceiling and that second face, is closed; so is the corner between two such faces
  const both = (p, q, r, s) => { for (const v of [p, q, r, p, r, s, p, r, q, p, s, r]) dp.push(v[0], v[1], v[2]); };
  let n = 0;
  for (const r of b.rooms) {
    if (++n % 20 === 0) yield;
    const R = r.ring, top = r.y + r.h, bare = !b.rooms.some((o) => o !== r && o.y > top - 0.05 && o.y < top + OVER + 0.4 && o.box.x0 < r.box.x1 + OVER && o.box.x1 > r.box.x0 - OVER && o.box.z0 < r.box.z1 + OVER && o.box.z1 > r.box.z0 - OVER);
    let turn = 0;
    for (let i = 0, j = R.length - 1; i < R.length; j = i++) turn += R[j][0] * R[i][1] - R[i][0] * R[j][1];
    const side = turn > 0 ? 1 : -1;
    for (let i = 0; i < R.length; i++) {
      const p = R[i], q = R[(i + 1) % R.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (l < 1e-3) continue;
      const dx = (q[0] - p[0]) / l, dz = (q[1] - p[1]) / l, nx = dz * side, nz = -dx * side; // n: out of the room
      const mx = (p[0] + q[0]) / 2 + nx * LID, mz = (p[1] + q[1]) / 2 + nz * LID;
      // not out into a higher room next door
      const w = b.rooms.some((o) => o !== r && o.y < top - 0.05 && o.y + o.h > top + 0.05 && inRing(o.ring, mx, mz)) ? WALL : LID;
      const at = (s, o, y) => [p[0] + dx * s + nx * o, y, p[1] + dz * s + nz * o];
      both(at(-w, 0, top), at(l + w, 0, top), at(l + w, w, top), at(-w, w, top));
      if (bare) both(at(-OVER, 0, top + OVER), at(l + OVER, 0, top + OVER), at(l + OVER, LID, top + OVER), at(-OVER, LID, top + OVER));
      const inward = (o) => ((o[0] - p[0]) * nx + (o[1] - p[1]) * nz) < 0.01; // the wall round the corner stays on the room's side
      const ends = [];
      if (inward(R[(i + R.length - 1) % R.length])) ends.push([-WALL, 0]);
      if (inward(R[(i + 2) % R.length])) ends.push([l, l + WALL]);
      for (const s of ends) both(at(s[0], WALL, r.y), at(s[1], WALL, r.y), at(s[1], WALL, top), at(s[0], WALL, top));
    }
  }
  for (const r of b.rooms) {
    const top = r.y + r.h, y = top + OVER;
    const under = b.rooms.filter((o) => o !== r && o.y > top - 0.05 && o.y < y + 0.4);
    const R = r.ring.map(([x, z]) => new THREE.Vector2(x, z));
    for (const t of THREE.ShapeUtils.triangulateShape(R, [])) {
      const [p, q, s] = t.map((i) => r.ring[i]), x0 = Math.min(p[0], q[0], s[0]), x1 = Math.max(p[0], q[0], s[0]), z0 = Math.min(p[1], q[1], s[1]), z1 = Math.max(p[1], q[1], s[1]);
      if (under.some((o) => o.box.x0 < x1 - 0.1 && o.box.x1 > x0 + 0.1 && o.box.z0 < z1 - 0.1 && o.box.z1 > z0 + 0.1)) continue;
      for (const v of [p, q, s, p, s, q]) dp.push(v[0], y, v[1]);
    }
  }
  // and the ways into the next building, and the front doors while they are shut
  const fronts = b.doors.filter((d) => d.port.kind === 'entry' && !d.clear), thick = dp.length / 3 + b.links.length * 12;
  for (const o of [...b.links.map((l) => l.port), ...fronts.map((d) => d.port)]) for (const [p, q] of [[o.pb[0], o.pb[1]], [o.pb[1], o.pb[0]]]) dp.push(p[0], o.y0, p[1], q[0], o.y0, q[1], q[0], o.y1, q[1], p[0], o.y0, p[1], q[0], o.y1, q[1], p[0], o.y1, p[1]);
  return { thick };
}
