// The people in the rooms (src/inside-places.js, src/interiors-people.js), without a browser:
//
//   node tools/test_inside_people.mjs [way/277434241 ...] [--dir <folder of a trial build>]     (-v: also what is fine)
//
//   places    on every seat there is a seat under him at the height he sits at, and a floor under who stands; no body in a wall,
//             a table or a cupboard; nobody in a doorway or on a stair; two people are never in one place
//   ways      with somebody at every place at once each room can still be walked through, from any of its doors to any other, and
//             hardly less of its floor can be reached
//   hours     the same people at the same hour; nobody at night in what is shut; no room fuller than it may be; bedrooms empty
//   exams     the night from Wednesday to Thursday (src/year.js): the library full till morning, nobody gets up at midnight, everywhere else as on any night
//   665       somebody behind the counter and a line at noon, people on the project floor and the seat steps, a class at class time
//   in sight  through a whole day nobody comes or goes in the picture or beside the player; who is near looks up, E gets an answer
// Exit code 1 if any check fails.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { decodeBuilding, decodeKit } from '../src/interiors-data.js';
import { createWorld } from '../src/interiors-world.js';
import { ROOM_MOST, filled, isCounter, isSeat, kindOf, places, plainUse } from '../src/inside-places.js';
import { TALK } from '../src/inside-lines.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), dirAt = process.argv.indexOf('--dir'), DIR = dirAt > 0 ? path.resolve(process.argv[dirAt + 1]) : path.join(ROOT, 'public/interiors');
const only = process.argv.slice(2).filter((a) => /^(way|relation)\//.test(a)), verbose = process.argv.includes('-v');
const T0 = performance.now();
let failures = 0;
const check = (ok, what, detail = '') => { if (!ok) failures++; if (!ok || verbose) console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${detail ? `  (${detail})` : ''}`); return ok; };
const read = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')), kit = await decodeKit(read(path.join(DIR, 'kit.bin')));
const HOURS = [3, 7.5, 9, 10, 12.5, 15, 18, 20, 22], DAYS = [0, 3, 5];

/** Parts with a seat's or a counter's word in their name on which nobody sits and behind which nobody sells. */
const NOT_FOR_PEOPLE = /child|rocking|high_chair|stacked|table(?!t)|bench_(joiner|press|incline|flat|electric|sculpt|plants)|workbench|tv_bench|auto_booth|piano|^chairs_|flightcase|(type|trophy|display|suit|book)_?case/;

/** The height of the highest face that looks up at a point between lo and hi, of all furniture of a room: read from the triangles. */
function under(b, room, x, z, lo, hi) {
  const P = b.placed, Q = kit.quads; let best = null;
  if (!b.inRoom) { b.inRoom = new Map(); for (let i = 0; i < P.n; i++) { if (!b.inRoom.has(P.room[i])) b.inRoom.set(P.room[i], []); b.inRoom.get(P.room[i]).push(i); } }
  for (const i of b.inRoom.get(room) ?? []) {
    if (Math.abs(P.x[i] - x) > 5 || Math.abs(P.z[i] - z) > 5) continue;
    const part = kit.parts.get(b.parts[P.part[i]]), B = part.box, c = Math.cos(P.turn[i]), s = Math.sin(P.turn[i]), dx = x - P.x[i], dz = z - P.z[i], lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (lx < B[0] || lx > B[1] || lz < B[4] || lz > B[5] || P.y[i] + B[3] < lo || P.y[i] + B[2] > hi) continue;
    for (let q = part.near.first; q < part.near.first + part.near.opaque; q++) for (const t of Q.tri[q] ? [[0, 1, 2]] : [[0, 1, 2], [0, 2, 3]]) {
      const [a, d, e] = t.map((k) => [Q.pos[q * 12 + k * 3], Q.pos[q * 12 + k * 3 + 1], Q.pos[q * 12 + k * 3 + 2]]), D = (d[2] - e[2]) * (a[0] - e[0]) + (e[0] - d[0]) * (a[2] - e[2]);
      if (Math.abs(D) < 1e-9) continue;
      const u = ((d[2] - e[2]) * (lx - e[0]) + (e[0] - d[0]) * (lz - e[2])) / D, v = ((e[2] - a[2]) * (lx - e[0]) + (a[0] - e[0]) * (lz - e[2])) / D;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const y = P.y[i] + u * a[1] + v * d[1] + (1 - u - v) * e[1];
      if (y > lo && y < hi && (best === null || y > best)) best = y;
    }
  }
  return best;
}
/** How far a point is from a solid's outline; 0 inside. */
function gap(s, x, z) {
  let d = Infinity, out = false;
  for (let i = 0, j = s.ring.length - 1; i < s.ring.length; j = i++) {
    const [ax, az] = s.ring[j], ex = s.ring[i][0] - ax, ez = s.ring[i][1] - az, L = ex * ex + ez * ez || 1, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / L));
    if ((x - ax) * ez - (z - az) * ex > 0) out = true;
    d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
  }
  return out ? d : 0;
}
/** What of a room can be walked from its first door: the doors reached, and how many places of a grid. */
function walk(b, W, r) {
  const doors = r.ports.filter((o) => W.passable(o)), G = 0.3, seen = new Set(), stack = [], got = new Set();
  const at = (o, d) => { const q = o.a === r.i ? o.pa : o.pb, k = o.a === r.i ? d : -d; return [(q[0][0] + q[1][0]) / 2 + o.n[0] * k, (q[0][1] + q[1][1]) / 2 + o.n[1] * k]; };
  const mark = (x, z) => { for (const o of doors) { const [mx, mz] = at(o, 0.2); if (Math.hypot(mx - x, mz - z) < 0.45 + o.w / 2) got.add(o.i); } };
  const visit = (x, z, y) => { const id = `${Math.round(x / G)},${Math.round(z / G)},${Math.round(y * 2)}`; if (seen.has(id) || W.roomAt(x, y + 0.9, z) !== r.i) return; seen.add(id); mark(x, z); stack.push([x, z, y]); };
  if (!doors.length) return { got, n: 0 };
  const [x0, z0] = at(doors[0], 0.3); visit(x0, z0, W.ground(x0, z0, doors[0].y0) ?? doors[0].y0);
  while (stack.length) {
    const [x, z, y] = stack.pop();
    for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tx = (Math.round(x / G) + a) * G, tz = (Math.round(z / G) + c) * G;
      if (seen.has(`${Math.round(tx / G)},${Math.round(tz / G)},${Math.round(y * 2)}`)) continue;
      let q = { x, z, y };
      for (let s = 0; s < 6 && Math.hypot(tx - q.x, tz - q.z) > 0.02; s++) { const g = Math.hypot(tx - q.x, tz - q.z), m = Math.min(g, 0.12); q = W.step(q.x + (tx - q.x) / g * m, q.z + (tz - q.z) / g * m, q.x, q.z, q.y); }
      if (Math.hypot(q.x - x, q.z - z) > 0.12) visit(q.x, q.z, q.y);
    }
  }
  return { got, n: seen.size };
}

const sums = {}, all = { seats: 0, stand: 0, soft: 0, busy: 0, rooms: 0, sold: 0 }, wrong = { seat: [], floor: [], body: [], twice: [], door: [], way: [], less: [], full: [], again: [], words: [], private: [], staff: [], chairs: [], laptop: [] };
const LIBRARY = 'way/130209089', nights = { full: [], leap: [], other: [], read: {}, halls: {}, desk: 0 };
let campus = null, noon = 0, night = 0, perHouse = 0;
for (const [ref] of index.buildings) {
  if (only.length && !only.includes(ref)) continue;
  const b = await decodeBuilding(read(path.join(DIR, `${ref.replace('/', '-')}.bin`))), W = createWorld(b, kit);
  for (const d of b.doors) d.open = 1;
  const gen = places(b, W, kit); let s; do s = gen.next(); while (!s.done);
  const L = s.value, name = (p) => `${ref} ${b.rooms[p.room].name} at ${p.x.toFixed(2)}, ${(-p.z).toFixed(2)}`;
  if (ref === 'way/277434241') campus = { b, W, L };
  for (const h of [20.5, 23.9, 24.1, 25, 27, 29.5, 31.4]) { // the exam night: everybody at his place is held against the walls below, here only how many
    const d = h < 24 ? 3 : 4, t = h % 24, n = new Map();
    for (const p of L) if (filled(p, d, t)) { n.set(p.room, (n.get(p.room) ?? 0) + 1); if (h > 24 && h < 30 && !p.of.nights && !filled(p, 3, t)) nights.other.push(name(p)); if (ref === LIBRARY && h === 27 && p.role === 'staff') nights.desk++; }
    for (const [i, k] of n) { if (k > ROOM_MOST) nights.full.push(`${ref} ${b.rooms[i].name}: ${k} at ${t}`); if (kindOf(b, b.rooms[i]) === 'library') nights.read[h] = (nights.read[h] ?? 0) + k; if (ref === LIBRARY) nights.halls[h] = (nights.halls[h] ?? 0) + k; }
  }
  { let k = 0, l = 0; for (const p of L) if (p.of.nights) { const a = filled(p, 3, 23.99), b = filled(p, 4, 0.01); if (a || b) k++; if (a !== b) l++; } if (l > 2 + k * 0.1) nights.leap.push(`${ref}: ${l} of ${k}`); }
  const rooms = new Map(); for (const p of L) { if (!rooms.has(p.room)) rooms.set(p.room, []); rooms.get(p.room).push(p); }
  // what is sold needs somebody who sells it, and chairs before a till are for guests: whatever the room or the part is called
  const tills = new Set(), chairs = new Map(), P = b.placed;
  for (let i = 0; i < P.n; i++) { const n = b.parts[P.part[i]]; if (/(^|_)till$/.test(n)) tills.add(P.room[i]); if (isSeat(n)) chairs.set(P.room[i], (chairs.get(P.room[i]) ?? 0) + 1); }
  for (const i of tills) {
    const l = rooms.get(i) ?? [], r = b.rooms[i], n = l.filter((p) => p.seat).length, k = chairs.get(i) ?? 0;
    all.sold++;
    if (!kindOf(b, r) || !l.some((p) => p.role === 'staff')) wrong.staff.push(`${ref} ${r.name}`);
    if (k > 3 && n < k * 0.4) wrong.chairs.push(`${ref} ${r.name}: ${n} places on ${k} seats`);
  }
  L.forEach((p, i) => {
    if (p.busy) { all.busy++; return; } // on a machine, in the water, on a wall, on his lap: `moving` below
    const r = b.rooms[p.room], u = plainUse(r.use), hips = [p.x - Math.sin(p.turn) * 0.13, p.z - Math.cos(p.turn) * 0.13];
    if (/bed|bath|wash|double|single|triple|guest|child|closet|kitchen|living|studio/.test(u) && !tills.has(p.room)) // ("thai kitchen" is a restaurant: it has a till)
      wrong.private.push(name(p));
    if (p.soft) all.soft++;
    if (p.seat) {
      all.seats++;
      { const y = under(b, p.room, hips[0], hips[1], p.y + 0.3, p.y + 0.62); if (y === null || Math.abs(y - p.y - 0.45) > 0.1) wrong.seat.push(`${name(p)}: ${y === null ? 'nothing' : (y - p.y).toFixed(2)}`); }
    } else {
      all.stand++;
      if (Math.abs((W.ground(p.x, p.z, p.y) ?? 99) - p.y) > 0.03) wrong.floor.push(name(p));
    }
    const [x, z] = p.seat ? [p.x - Math.sin(p.turn) * 0.16, p.z - Math.cos(p.turn) * 0.16] : [p.x, p.z], lo = p.seat ? p.y + 0.6 : p.y + 0.1, hi = p.y + (p.seat ? 1.15 : 1.6);
    for (const q of W.near(x, z).solids) if (q.of !== (p.part ?? -1) && q.y1 > lo && q.y0 < hi && gap(q, x, z) < 0.11) { wrong.body.push(`${name(p)}: ${q.of < 0 ? 'a built piece' : b.parts[b.placed.part[q.of]]}`); break; }
    for (const w of W.near(x, z).walls) { if (w.door || w.y0 > lo + 0.2 || w.y1 < lo + 0.2) continue; const ex = w.bx - w.ax, ez = w.bz - w.az, k = ex * ex + ez * ez || 1, t = Math.min(1, Math.max(0, ((x - w.ax) * ex + (z - w.az) * ez) / k)); if (Math.hypot(x - w.ax - ex * t, z - w.az - ez * t) < 0.11) { wrong.body.push(`${name(p)}: a wall`); break; } }
    if (!p.seat) for (const o of r.ports) if (W.passable(o) && W.inHole(o, p.x, p.z, 0.35)) wrong.door.push(name(p));
    if (p.seat && p.table && p.prop ) for (const [a, d] of [[0, 0], [0.12, 0], [-0.12, 0]]) { // the laptop he may have: on the bare table
      const y = under(b, p.room, p.prop.x + Math.cos(p.turn) * a + Math.sin(p.turn) * d, p.prop.z - Math.sin(p.turn) * a + Math.cos(p.turn) * d, p.prop.y - 0.05, p.prop.y + 0.35);
      if (y !== null && y > p.prop.y + 0.02) { wrong.laptop.push(name(p)); break; }
    }
    if (p.talk && !TALK[p.talk]) wrong.words.push(name(p));
    for (const q of rooms.get(p.room)) if (q !== p && !q.busy && Math.abs(q.y - p.y) < 1 && Math.hypot(q.x - p.x, q.z - p.z) < 0.3) { wrong.twice.push(name(p)); break; }
  });
  for (const [i, l] of rooms) {
    const r = b.rooms[i];
    all.rooms++;
    if (r.like !== i && !only.length || l.every((p) => p.r <= 0.1)) continue; // the same room over again; everybody within the chair he sits on
    const free = walk(b, W, r);
    for (const p of l) p.folk.on = true;
    const with_ = walk(b, W, r);
    for (const p of l) p.folk.on = false;
    for (const d of free.got) if (!with_.got.has(d)) { wrong.way.push(`${ref} ${r.name}`); break; }
    if (free.n > 60 && with_.n < free.n * 0.72) wrong.less.push(`${ref} ${r.name}: ${with_.n} of ${free.n}`);
  }
  for (const d of DAYS) for (const h of HOURS) {
    const n = new Map();
    for (const p of L) { const on = filled(p, d, h); if (on !== filled(p, d, h)) wrong.again.push(name(p)); if (on) n.set(p.room, (n.get(p.room) ?? 0) + 1); }
    let t = 0; for (const [i, k] of n) { t += k; if (k > ROOM_MOST + 12) wrong.full.push(`${ref} ${b.rooms[i].name}: ${k} on day ${d} at ${h}`); }
    if (d === 3) { sums[h] = (sums[h] ?? 0) + t; if (h === 12.5) noon += t; if (h === 3) night += t; perHouse = Math.max(perHouse, t); }
  }
}
const say = (l) => `${l.length}${l.length ? `: ${l.slice(0, 5).join('; ')}` : ''}`;
console.log(`${all.seats} seats and ${all.stand} standing places (and ${all.busy} busy on machines, on laps, in the water) in ${all.rooms} rooms; people on a Wednesday by the hour: ${HOURS.map((h) => `${h} ${sums[h]}`).join(', ')}; at most ${perHouse} in one building`);
check(!wrong.seat.length, 'a seat under everybody who sits, at his height', say(wrong.seat));
check(!wrong.floor.length, 'a floor under everybody who stands', say(wrong.floor));
check(!wrong.body.length, 'nobody in a wall or a piece of furniture', say(wrong.body));
check(!wrong.laptop.length, 'laptops only where the table is clear', say(wrong.laptop));
check(!wrong.twice.length, 'one person a place', say(wrong.twice));
check(!wrong.door.length, 'nobody in a doorway', say(wrong.door));
check(!wrong.way.length, 'every room can be walked through with everybody there', say(wrong.way));
check(!wrong.less.length, 'and most of its floor', say(wrong.less));
check(all.soft < all.seats * 0.01, 'hardly anybody lets the player walk through him', `${all.soft} of ${all.seats}`);
check(!wrong.full.length, 'no room is too full', say(wrong.full));
check(!wrong.again.length, 'the same hour, the same people', say(wrong.again));
check(!wrong.private.length, 'bedrooms, bathrooms and kitchens are empty', say(wrong.private));
check(!wrong.words.length, 'who can be talked to has something to say', say(wrong.words));
check(!wrong.staff.length, 'somebody behind the counter wherever there is a till', `of ${all.sold}: ${say(wrong.staff)}`);
check(!wrong.chairs.length, 'and people on the chairs before it', say(wrong.chairs));
if (!only.length || only.includes(LIBRARY)) {
  const { halls: H, read: R } = nights;
  check(H[25] > 80 && H[27] > 70 && H[29.5] < H[27] * 0.5 && H[31.4] < 20, 'exams: the library is full at one and at three, and empties in the morning', JSON.stringify(H));
  check(nights.desk >= 1, 'exams: and somebody at the desk', String(nights.desk));
  check(only.length || R[25] > R[20.5] * 0.75, 'exams: and so are the other reading rooms', JSON.stringify(R));
}
check(!nights.full.length, 'exams: no room is too full', say(nights.full));
check(!nights.leap.length, 'exams: nobody gets up because it is midnight', say(nights.leap));
check(!nights.other.length, 'exams: everywhere else it is a night like any other', say(nights.other));
// a part of the kit that is called a seat is one, or is known not to be: else a new chair would stay empty and nobody would notice
const unknown = [...kit.parts.keys()].filter((n) => /chair|stool|booth|banquet|settee|couch|sofa|bench|counter$|_case$/.test(n) && !isSeat(n) && !isCounter(n) && !NOT_FOR_PEOPLE.test(n));
check(!unknown.length, 'every seat and counter of the kit is known', unknown.join(', '));
if (!only.length) check(noon > 400 && night < noon * 0.05, 'full at noon, empty at night', `${noon}, ${night}`);

// ---- 665 Commonwealth Avenue, and a day of it with the picture running
if (campus) {
  const { b, W, L } = campus, count = (h, f, d = 3) => L.filter((p) => f(p, b.rooms[p.room]) && filled(p, d, h)).length;
  check(count(12.5, (p) => p.talk === 'barista') === 1 && count(12.5, (p) => p.role === 'line' && b.rooms[p.room].name === 'lobby') >= 2, '665: somebody behind the counter and a line at noon');
  check(count(12.5, (p) => p.role === 'line') <= 5 && count(2, (p, r) => r.name === 'lobby') === 0, '665: a short line, and nobody at two in the morning');
  check(count(14.3, (p, r) => r.name === 'project floor') >= 8, '665: people on the project floor', String(count(14.3, (p, r) => r.name === 'project floor')));
  check(count(14.3, (p, r) => /^seat steps/.test(r.name)) >= 10, '665: people on the seat steps');
  check([10, 11.5, 13, 14.5].some((h) => L.some((p) => p.role === 'teacher' && filled(p, 3, h) && count(h, (q) => q.room === p.room) > 10)), '665: a class with a teacher at class time');
  const { createInsiders, INSIDERS } = await import('../src/interiors-people.js');
  const player = { position: new THREE.Vector3(), setInteract(i) { this.offer = i; } }, clock = { hours: 7, day: 3, seconds: 0 }, col = () => ({ value: new THREE.Color(1, 1, 1) });
  let said = null;
  const I = { data: { yaw: 0 }, places: L, seen: b.rooms.map(() => ({ on: false })), toWorld: (x, z) => [x, z], light: { at: (r, x, y, z, a, c, d, o) => { o[0] = o[1] = o[2] = 0.3; return o; } } };
  const folk = createInsiders({ inner: new THREE.Scene(), uniforms: { uDay: col(), uEve: col(), uAlw: col() }, player, clock, say: () => (s) => (said = s) });
  const eye = new THREE.PerspectiveCamera(60, 16 / 9, 0.05, 900), F = new THREE.Frustum(), M = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 0.9);
  folk.settle(I);
  const was = new Uint8Array(L.length); L.forEach((p, i) => (was[i] = p.on));
  let popped = 0, close = 0, changes = 0, most = 0, off = 0;
  const views = [[9.8, -20, 13.5, -25.5, 0], [61.6, -4.6, 45, -3, 0], [2.2, -10.9, 5, -22, 5.25], [67.5, -1.4, 76, -9, 0]];
  for (let step = 0; step < 15 * 60 * 5; step++) { // 15 game hours, five pictures a second
    const dt = 0.2, v = views[Math.floor(step / 90) % views.length], [x, z, tx, tz, y] = v;
    clock.seconds += dt; clock.hours += dt / 60;
    player.position.set(x, y, z);
    eye.position.set(x, y + 1.6, z); eye.lookAt(tx, y + 1.4, tz); eye.updateMatrixWorld(); eye.updateProjectionMatrix();
    for (const r of b.rooms) I.seen[r.i].on = Math.abs(r.y - y) < 1 && Math.hypot((r.box.x0 + r.box.x1) / 2 - x, (r.box.z0 + r.box.z1) / 2 - z) < 45;
    folk.update(dt, I, [], 'inside', eye);
    F.setFromProjectionMatrix(M.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    most = Math.max(most, folk.info.drawn);
    if (step % 90 > 5) L.forEach((p, i) => { // (the first pictures after a leap to another place belong to the leap)
      if (p.on === !!was[i]) return;
      changes++; ball.center.set(p.x, p.y + 0.9, p.z);
      if (I.seen[p.room].on && F.intersectsSphere(ball)) popped++;
      if (Math.hypot(p.x - x, p.z - z) < 1.5 && Math.abs(p.y0 - y) < 1) close++;
    });
    L.forEach((p, i) => { was[i] = p.on; });
    if (step % 450 === 449) off += L.filter((p) => p.on !== filled(p, clock.day, clock.hours)).length / L.length;
  }
  check(changes > 200 && !popped && !close, '665: a day in four rooms: nobody comes or goes in the picture or beside the player', `${changes} changes, ${popped} in the picture, ${close} close by`);
  check(off / 10 < 0.12, '665: the rooms keep up with the hour', `${(off * 10).toFixed(1)} % of the places behind`);
  check(most > 20 && most <= INSIDERS.most, '665: people drawn at most', String(most));
  // from the street, through the panes: a few, the near ones, and nobody to talk to
  { const J = { ...I, seen: b.rooms.map(() => ({ on: false })), paned: new Uint8Array(b.rooms.length).fill(1) }, x = 40, z = 6;
    folk.update(0.05, null, [], 'none', eye, []); clock.hours = 12.5; folk.settle(J); let most = 0, tris = 0, far = 0;
    for (let i = 0; i < 400; i++) { const at = x + i * 0.05; clock.seconds += 0.05; player.position.set(at, 0, z); eye.position.set(at, 1.6, z); eye.lookAt(at, 1.4, -20); eye.updateMatrixWorld(); folk.update(0.05, null, [], 'none', eye, [J]); most = Math.max(most, folk.info.drawn); if (i > 60) tris = Math.max(tris, folk.info.tris); for (const p of L) if (p.slot >= 0) far = Math.max(far, Math.hypot(p.x - at, p.z - z)); }
    check(most > 5 && most <= INSIDERS.panes && tris <= INSIDERS.glass && far <= INSIDERS.behind + 2 && !folk.talker, '665: people behind the panes, seen from the street', `${most} people, ${tris} triangles at most, the farthest at ${far.toFixed(0)} m`);
    folk.update(0.05, null, [], 'none', eye, []); check(folk.info.drawn === 0, '665: nobody left when no room shows'); }
  // to the barista: looks up, answers
  clock.hours = 12.5; folk.settle(I); const k = L.find((p) => p.talk === 'barista');
  player.position.set(k.x - 1.7, 0, k.z); eye.position.set(k.x - 1.7, 1.6, k.z); eye.lookAt(k.x, 1.4, k.z); eye.updateMatrixWorld();
  for (const r of b.rooms) I.seen[r.i].on = r.i === k.room;
  for (let i = 0; i < 6; i++) { clock.seconds += 0.1; folk.update(0.1, I, [], 'inside', eye); }
  check(folk.talker === k && /^E · /.test(player.offer.hint) && player.offer.act() && said?.line.length > 10, '665: the barista has a word for the player', JSON.stringify(said));
  // walking on a place where somebody stands is not possible
  k.folk.on = true; const q = W.resolve(k.x + 0.1, k.z, 0, k.x + 1, k.z); check(Math.hypot(q.x - k.x, q.z - k.z) > 0.4, '665: the player cannot walk through a person');
  if (globalThis.gc) { gc(); const h0 = process.memoryUsage().heapUsed; for (let i = 0; i < 2000; i++) { clock.seconds += 1e-3; folk.update(1e-3, I, [], 'inside', eye); } const grown = (process.memoryUsage().heapUsed - h0) / 2000; check(grown < 5000, // (nearly all of it in the crowd of the streets and in three.js)
    '665: hardly anything allocated from picture to picture', `${Math.round(grown)} bytes`); }
}
console.log(`${failures ? `${failures} FAILED` : 'ok'}: people in the rooms, ${((performance.now() - T0) / 1000).toFixed(1)} s`);
process.exit(failures ? 1 : 0);
