// A game night in the arena (docs/reports/area-arena-inside.md): who sits in the stands, the game on the ice, the boards, the people on
// the concourse and in the lobby. Hooked into src/interiors.js: drawn in the scene of the inside, only while the arena is the building shown.
//
//   createArenaNight({ inner, uniforms, player, clock, ctx, busy, way, room }) -> { update(dt, shown, eye), shots, info, stats() }
//
// Without a game the ice is free: five shots at the goalkeeper (shots, src/arena/shoot-view.js), drawn with the figures and the puck of a game.
//
// When: src/arena/schedule.js. The stands are read off the placed seats (parts `arena_seats_N`), so they follow the building's file.
// WHAT IT COSTS. Every spectator is a figure of 28 triangles in one of eight blocks (a draw call each, only those in the picture; 16 and 8
// triangles of it farther off). Up to 25 m he has a body like the street's people instead (one draw call), into which the simple one
// dissolves as one comes nearer. The nearest are real people, drawn by a crowd of their own, which on the concourse draws the lines and
// those who walk. Whoever sits where the player comes along the row gets up and steps back to his seat, and sits down again. Those on
// the ice and on the benches are one draw call, the boards one, the net one, the light on the ice one. Nothing is allocated from picture
// to picture; the boards are painted anew when the clock on them moves on, twice a second at most.
import * as THREE from 'three';
import { createCrowd } from '../crowd.js';
import { compileLook, randomLook } from '../character.js';
import { POSE } from '../poses.js';
import { BACK, createFans, createNear, createSkaters } from './bodies.js';
import { createBoards } from './board.js';
import { createMatch, F, GAME, OFF, SKATERS, WARM } from './match.js';
import { ARENA, BREAK, DOORS, NONE, PLAY, WARMUP, gameDay, gameOn, goals, look, mix } from './schedule.js';
import { RINK_AT, createShootView } from './shoot-view.js';

export const NIGHT = {
  near: 15, reach: 7,           // so many spectators at most as real people, no farther than this (m)
good: 25, most: 132e3,        // up to so many m the nearer ones have a body like the street people's (bodies.js); so many triangles all together: where more are in view it begins nearer
  walkers: 84, lines: 34, hall: 18, see: 46,   // on the 96 m of the concourse round the camera, in line at its stands, in the lobby; m: drawn up to here
  every: 0.12, paint: 0.5,      // s between two looks at who is near; between two paintings of the boards
};
const MIDDLE = [RINK_AT.x, RINK_AT.z], TILT = RINK_AT.tilt, C = Math.cos(TILT), S = Math.sin(TILT), ICE = RINK_AT.y, UP = 5.1;
const at = (t, s) => [MIDDLE[0] + C * t + S * s, MIDDLE[1] + S * t - C * s];                 // t to the east, s to the north
const FAR = [28.4, 37.03, 43.38, 46.51, 45.9, 46.51, 43.38, 37.03], LANE = 5.85;              // the concourse's middle, outside the last row (tools/interiors/_arena_plan.py)
const TOPS = [0xa3202c, 0xb52532, 0xc8202f, 0xf0ede4, 0xe4e1d8, 0x2b2d33, 0x3c3f45, 0x24344f, 0x7d8288, 0x8b1a24], FANS = [0xb52532, 0xc8202f, 0xf0ede4, 0xc8202f, 0xa3202c];
const SKIN = [0xf0c8a4, 0xe2b08a, 0xc68d62, 0x9a6540, 0x6f452b, 0xf3d2b4], HAIR = [0x2a1d14, 0x16120f, 0x5a3a22, 0x8a6236, 0xc49a58, 0x3b2a1e, 0xa3202c, 0xe7e5e0], LEGS = [0x2b3140, 0x22242a, 0x3d4a63, 0x5b5348];
const HOME = { jersey: 0xc8202f, stripe: 0xf4f1e8, breeches: 0x7c1822, helmet: 0 }, AWAY = { jersey: 0xf4f1e8, stripe: 0x28415f, breeches: 0x28415f, helmet: 1 }, JUDGE = { jersey: 0xf0f0f0, stripe: 0x17181a, breeches: 0x17181a, helmet: 0, stick: false };
const BENCH = 9;

export function createArenaNight({ inner, uniforms, player, clock, ctx, busy, way, room }) {
  const shots = createShootView({ player, ctx, busy, way, room }); let dressed_ = false; // (dressed for the shots)
  const U = { uAlw: uniforms.uAlw, uTime: { value: 0 }, uCheer: { value: 0 }, uFill: { value: 0 }, uBeat: { value: 0 }, uIce: { value: 1 }, uFlood: { value: 0 }, uGoal: { value: 0 }, uGlow: { value: 0 }, uReach: { value: NIGHT.good } };
  const now = { phase: 0, period: 0, left: 0, fill: 0 }, match = createMatch(11), N = new Float64Array(12), NEXT = 0, PAINT = 1, HOURS = 2, BEAT = 3, MS = 4, SHARE = 5, OFF_ = 6, REACH = 8, LX = 9, LZ = 10, SPENT = 11; N[SHARE] = 0.35; N[OFF_] = 3; N[REACH] = NIGHT.good;
  let set = null, I = null, crowd = null, plan = null, planDay = -1, score = [0, 0], shown = false;
  const ball = new THREE.Sphere(), frustum = new THREE.Frustum(), m4 = new THREE.Matrix4(), view = { camera: null, frustum };
  N[HOURS] = -1; N[NEXT] = N[PAINT] = -1;

  // ---- set up, once, in pieces: a generator, some seats a picture
  function* setUp(I) {
    const b = I.data, P = b.placed, group = new THREE.Group(), blocks = Array.from({ length: 8 }, () => []), seats = [], up = [0, 0, 0], bowl = b.rooms.findIndex((r) => r.name === 'arena bowl');
    group.name = 'arena-night'; group.visible = false; inner.add(group);
    let k = 0;
    for (let i = 0; i < P.n; i++) {
      const m = /^arena_seats_(\d)$/.exec(b.parts[P.part[i]]); if (!m) continue;
      const n = +m[1], c = Math.cos(P.turn[i]), s = Math.sin(P.turn[i]), y = P.y[i]; I.light.at(bowl, P.x[i], y + 1.2, P.z[i], 0, 1, 0, up); const light = Math.min(1, up[2] / 4);
      for (let q = 0; q < n; q++) {
        const lx = (q - (n - 1) / 2) * 0.497, lz = 0.36, x = P.x[i] + lx * c + lz * s, z = P.z[i] - lx * s + lz * c, [wx, wz] = I.toWorld(x, z), dx = wx - MIDDLE[0], dz = wz - MIDDLE[1];
        const t = C * dx + S * dz, u = S * dx - C * dz, id = seats.length, r = (j) => mix(id, j, 5), a = (Math.atan2(u, t) / (2 * Math.PI) + 1.0625) % 1;
        const band = u > 36 && y > 2.0 && Math.abs(t) < 5.5, students = u > 30 && Math.abs(t) < 17 && !band, guest = u < -30 && t > 4 && t < 14, keen = students || band;
        const top = band ? 0xc8202f : guest ? (r(1) < 0.6 ? 0x28415f : 0xe4e1d8) : (students ? FANS : TOPS)[Math.floor(r(1) * (students ? FANS.length : TOPS.length))];
        const f = { x: wx, y, z: wz, h: P.turn[i] + Math.PI + b.yaw, r: keen ? r(2) * 0.5 : r(2) * 1.07, stands: keen && r(3) < 0.93, light, top, skin: SKIN[Math.floor(r(4) * SKIN.length)], hair: HAIR[Math.floor(r(5) ** 1.3 * HAIR.length)], legs: LEGS[Math.floor(r(6) * LEGS.length)], band, slot: -1, back: 0, v: 0, bare: false, long: false, block: Math.floor(a * 8), at: 0, room: bowl, k: id };
        f.v = Math.floor((((f.r * 254 + 1) | 0) / 255 * 57 % 1) * 5); f.bare = f.v === 2; f.long = f.v % 2 === 1 && f.hair !== 0xa3202c && f.hair !== 0xe7e5e0; // (how tall he is, as the shader has it, and what he has on)
        if (f.r > 1) { seats.push(f); f.r = 2; continue; } // stays empty
        f.at = blocks[f.block].length; blocks[f.block].push(f); seats.push(f);
      }
      if (++k % 60 === 0) yield;
    }
    const fans = createFans(U), meshes = [];
    for (const l of blocks) { if (l.length) { const m = fans(l), c = l.mid = [0, 0, 0, 0]; for (const f of l) { c[0] += f.x / l.length; c[1] += f.z / l.length; c[2] -= Math.sin(f.h); c[3] -= Math.cos(f.h); } const w = Math.hypot(c[2], c[3]); c[2] /= w; c[3] /= w; meshes.push(m); group.add(m); l.mesh = m; l.wide = 0; for (const f of l) l.wide = Math.max(l.wide, Math.abs((f.z - c[1]) * c[2] - (f.x - c[0]) * c[3])); } yield; }
    const bodies = createNear(U, 900); group.add(bodies.mesh); yield;
    const boards = createBoards(U, at); group.add(boards.mesh, boards.net, boards.flood); yield;
    const skaters = createSkaters(U, SKATERS + BENCH * 2);
    for (let i = 0; i < SKATERS + BENCH * 2; i++) suit(skaters, i);
    const puck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.05, 10), new THREE.MeshBasicMaterial({ color: 0x08080a })); puck.matrixAutoUpdate = false; puck.frustumCulled = false; group.add(skaters.mesh, puck); yield;
    // the ring of the concourse as a walk: [x, z, way, room, light x 6] every metre
    const ring = []; { const pts = []; for (let i = 0; i < 16; i++) { const d = (j) => FAR[((j % 8) + 8) % 8] + LANE, a = (i * Math.PI) / 8, s1 = Math.sin(Math.PI / 8), c1 = Math.cos(Math.PI / 8), x = (d(i + 1) - d(i) * c1) / s1; pts.push([Math.cos(a) * d(i) - Math.sin(a) * x, Math.sin(a) * d(i) + Math.cos(a) * x]); }
      let rest = 0; for (let i = 0; i < 16; i++) { const p = pts[i], q = pts[(i + 1) % 16], l = Math.hypot(q[0] - p[0], q[1] - p[1]); let d = rest; for (; d < l; d += 1) { const t = p[0] + (q[0] - p[0]) * d / l, s = p[1] + (q[1] - p[1]) * d / l, [x, z] = at(t, s); ring.push({ x, z, dx: (C * (q[0] - p[0]) + S * (q[1] - p[1])) / l, dz: (S * (q[0] - p[0]) - C * (q[1] - p[1])) / l }); } rest = d - l; } }
    const lightAt = (x, y, z, room) => { const l = new Float32Array(6), u = [0, 0, 0], d = [0, 0, 0]; I.light.at(room, x, y + 1.1, z, 0, 1, 0, u); I.light.at(room, x, y + 1.1, z, 0, -1, 0, d); for (let k = 0; k < 3; k++) { l[k] = u[k]; l[k + 3] = d[k] * 0.65 + u[k] * 0.35; } return l; };
    for (const r of ring) { const [x, z] = I.toLocal(r.x, r.z); r.room = Math.max(0, I.world.roomAt(x, UP + 1, z)); r.light = lightAt(x, UP, z, r.room); } yield;
    // the lines: before the tills of the stands, from the counter out and then along the wall; and people in twos and threes in the lobby
    const still = [], tills = [], free = (x, y, z) => I.world.roomAt(x, y + 1, z);
    for (let i = 0; i < P.n; i++) if (/^till$/.test(b.parts[P.part[i]]) && P.y[i] > UP) tills.push(i);
    const stand = (x, z, y, h, pose, room) => { const [wx, wz] = I.toWorld(x, z), o = { x: wx, y, z: wz, h, pose, room, light: lightAt(x, y, z, room), slot: -1, k: 9000 + still.length, folk: I.world.addFolk(x, y, z, 0.2) }; o.folk.on = false; still.push(o); };
    for (const i of tills) {
      const [wx, wz] = I.toWorld(P.x[i], P.z[i]); let best = null, d0 = 1e9; for (const r of ring) { const d = (r.x - wx) ** 2 + (r.z - wz) ** 2; if (d < d0) { d0 = d; best = r; } }
      const d = Math.sqrt(d0), nx = (best.x - wx) / d, nz = (best.z - wz) / d; // from the till to the middle of the corridor
      for (let k = 0; k < 3; k++) { const o = 1.95 + (k === 0 ? 0 : 0.18), a = k * 0.78, x = wx + nx * o + best.dx * a, z = wz + nz * o + best.dz * a, [lx, lz] = I.toLocal(x, z), r = free(lx, UP, lz); if (r < 0 || still.length >= NIGHT.lines) continue; stand(lx, lz, UP, k ? Math.atan2(best.dx, best.dz) : Math.atan2(nx, nz), [POSE.wait, POSE.stand, POSE.phone][(k + i) % 3], r); }
    }
    const lobby = still.length, named = (n) => b.rooms.findIndex((r) => r.name === n), hall = named('lobby'), booths = named('ticket hall');
    for (let k = 0; k < 6; k++) { const u = 80.2 + 0.93 * k; for (let q = 0; q < 1 + (k * 7) % 3; q++) stand(u, -(26.05 - q * 0.85), 0, b.yaw, q ? POSE.wait : POSE.stand, booths); } // before the ticket windows
    for (const [u, v] of [[44, 6.4], [57.4, 5.6], [66.5, 7.4], [35.5, 6.6]]) for (const e of [-1, 1]) stand(u + e * 0.42, -v, 0, b.yaw + e * Math.PI / 2, e > 0 ? POSE.talk : POSE.stand, hall);
    yield;
    const walk = Array.from({ length: NIGHT.walkers }, (_, i) => ({ from: mix(i, 1) * 96, v: (0.85 + 0.5 * mix(i, 2)) * (i % 2 ? 1 : -1), lane: (i % 2 ? 1 : -1) * (0.35 + 0.95 * mix(i, 3)), slot: -1, side: 0, k: 7000 + i, cell: -1 }));
    const looks = Array.from({ length: 64 }, (_, i) => compileLook(dressed(i, i % 8 < 5 ? FANS[i % 5] : -1)));
    if (!crowd) { crowd = createCrowd({ capacity: NIGHT.near + NIGHT.walkers + NIGHT.lines + NIGHT.hall + 8, lodDistance: 2, farDistance: 7, maxDistance: NIGHT.see, castShadow: false, receiveShadow: true, blobShadows: false, room: { uDay: uniforms.uDay, uEve: uniforms.uEve, uAlw: uniforms.uAlw } }); crowd.setCount(crowd.capacity); for (let i = 0; i < crowd.capacity; i++) crowd.setVisible(i, false); inner.add(crowd.object); }
    set = { I, group, bodies, bins: new Uint16Array(NIGHT.good + 5), few: new Uint16Array(NIGHT.reach * 4 + 2), blocks, seats, boards, skaters, puck, ring, still, lobby, walk, looks, bowl, near: new Array(NIGHT.near).fill(null), lookOf: (k) => looks[Math.floor(mix(k, 9) * looks.length)] };
  }
  /** What figure i wears at a game. */
  function suit(skaters, i) { const team = i < 6 ? 0 : i < 12 ? 1 : i < 16 ? 2 : i < 16 + BENCH ? 0 : 1; skaters.dress(i, { ...[HOME, AWAY, JUDGE][team], keeper: i === 5 || i === 11, stick: team < 2 && i < 16 }, SKIN[(i * 5) % SKIN.length]); }
  let steps = null;
  /** Somebody at the game: bare hands, and in the colours if `top` says so. */
  function dressed(i, top) {
    const l = randomLook(i * 4391 + 77, { season: 0.35 }); delete l.bag; delete l.hand; delete l.headphones; if (l.glasses === 'shades') delete l.glasses;
    if (l.top.kind === 'puffer' || l.top.kind === 'coat' || l.top.kind === 'dress') { l.top = { kind: 'hoodie', color: l.top.color, accent: l.top.color }; if (l.bottom.kind === 'dress') l.bottom = { kind: 'jeans', color: 0x2b3a55 }; }
    if (top >= 0) { l.top = { kind: ['hoodie', 'longsleeve', 'tshirt', 'sweater'][i % 4], color: top, accent: top === 0xf0ede4 ? 0xc8202f : 0xf0ede4 }; if (i % 3 === 0) l.scarf = i % 2 ? 0xc8202f : 0xf0ede4; }
    return l;
  }
  /** The real person for a far figure: the same colours, so that nobody changes his coat when one comes near. */
  const doubles = new Map();
  function double(f) {
    const v = f.v, key = ((TOPS.indexOf(f.top) + 1) * 20 + SKIN.indexOf(f.skin)) * 100 + HAIR.indexOf(f.hair) * 10 + v; let c = doubles.get(key); if (c) return c;
    const l = dressed(key, f.top), hat = f.hair === 0xa3202c || f.hair === 0xe7e5e0; delete l.scarf; delete l.headwear; l.skin = f.skin; l.top.kind = ['hoodie', 'longsleeve', 'tshirt', 'sweater', 'hoodie'][v]; l.top.accent = f.top;
    if (hat) { l.headwear = { kind: v % 2 ? 'cap' : 'beanie', color: f.hair }; l.hair = { style: 'short', color: 0x2a1d14 }; } else l.hair = { style: f.long ? 'long' : 'short', color: f.hair };
    l.bottom = { kind: 'jeans', color: f.legs }; l.height = 0.952 + 0.024 * v; l.shoulders = l.hips = l.girth = 1; c = compileLook(l); doubles.set(key, c); return c;
  }

  // ---- each picture
  function hour() {
    look(clock.day, clock.hours, now);
    if (planDay !== clock.day) { planDay = clock.day; plan = gameDay(clock.day) ? goals(clock.day) : []; N[HOURS] = -1; }
    const step = clock.hours - N[HOURS], leapt = N[HOURS] < 0 || step < 0 || step > 0.3; N[HOURS] = clock.hours;
    const playing = now.phase === PLAY, side = now.period === 2 ? -1 : 1;
    match.mode(playing ? GAME : now.phase === WARMUP ? WARM : OFF, side);
    let a = 0, b = 0; for (let i = 0; i < plan.length; i++) if (plan[i].hours <= clock.hours) { if (plan[i].team) b++; else a++; }
    if (leapt || !playing) { if (playing && leapt) for (let k = 0; k < 90; k++) match.step(0.1); match.goals[0] = a; match.goals[1] = b; match.order(-1); } else if (match.wants < 0 && !match.scored) { if (match.goals[0] < a) match.order(0); else if (match.goals[1] < b) match.order(1); }
    score[0] = match.goals[0]; score[1] = match.goals[1];
    return leapt;
  }
  /** Within the distance and in the picture, m round him: who is not seen needs no real body, and changes where nobody sees it. */
  function close(f, x, y, z, far, m) { const c = ball.center; c.x = f.x; c.y = f.y + 0.9; c.z = f.z; ball.radius = m; const a = c.x - x, b = c.y - y, d = c.z - z; return a * a + b * b + d * d < far && frustum.intersectsSphere(ball); }
  function people(dt, eye, leapt) {
    const { seats, blocks, near, still, walk, ring, lookOf } = set, e = eye.matrixWorld.elements, cx = e[12], cy = e[13], cz = e[14], P = player.position, night = now.phase !== NONE, inBowl = I.seen[set.bowl].on;
    // the nearest spectators are real: chosen anew now and then, with a margin, so that nobody changes back and forth
    if ((N[NEXT] -= dt) <= 0 || leapt) {
      N[NEXT] = NIGHT.every;
      // as far as there are enough of them
      const few = set.few; few.fill(0); let far = 0, n = 0;
      if (inBowl && night) { for (let i = 0; i < seats.length; i++) { const f = seats[i]; if (f.r <= now.fill && close(f, cx, cy, cz, NIGHT.reach ** 2, 0.8)) few[Math.floor(Math.hypot(f.x - cx, f.y + 0.9 - cy, f.z - cz) * 4)]++; } while (far < NIGHT.reach * 4 && (n += few[far]) <= NIGHT.near - 3) far++; far /= 4; }
      for (let s = 0; s < near.length; s++) { const f = near[s]; if (f && (!far || f.r > now.fill || !close(f, cx, cy, cz, (far + 0.4) ** 2, 1.3))) { near[s] = null; f.slot = -1; crowd.setVisible(s, false); blocks[f.block].mesh.userData.hide(f.at, false); } }
      if (far) for (let i = 0; i < seats.length; i++) {
        const f = seats[i]; if (f.slot >= 0 || f.r > now.fill || !close(f, cx, cy, cz, far * far, 0.8)) continue;
        let s = 0; while (s < near.length && near[s]) s++; if (s === near.length) break;
        near[s] = f; f.slot = s; crowd.setLook(s, double(f)); crowd.setTransform(s, f.x, f.y, f.z, f.h); crowd.setSpeed(s, 0); crowd.setIdleTime(s, mix(f.k, 3) * 24); crowd.setPose(s, f.stands || f.back > 0.05 ? POSE.stand : POSE.sit, true); f.pose = -1;
        LIT[2] = f.light * 4; LIT[5] = f.light * 1.9; crowd.setLight(s, LIT); crowd.setVisible(s, true); blocks[f.block].mesh.userData.hide(f.at, true);
      }
    }
    if (inBowl) stands(dt, cx, cy, cz, leapt);
    // those who stand in line, and in the lobby
    const base = NIGHT.near, busy = night && now.phase !== PLAY || now.phase === BREAK ? 1 : 0.72, far = NIGHT.see * NIGHT.see;
    for (let i = 0; i < still.length; i++) {
      const o = still[i], here = night && clock.hours < 22 && (i < set.lobby ? mix(o.k, 4) < busy : clock.hours < 19.6), s = base + i, show = here && I.seen[o.room].on && (o.x - cx) ** 2 + (o.z - cz) ** 2 < far; o.folk.on = here;
      if (show === (o.slot >= 0)) continue; o.slot = show ? s : -1; crowd.setVisible(s, show); if (!show) continue;
      crowd.setLook(s, lookOf(o.k)); crowd.setTransform(s, o.x, o.y, o.z, o.h); crowd.setSpeed(s, 0); crowd.setPose(s, o.pose, true); crowd.setIdleTime(s, mix(o.k, 3) * 24); crowd.setLight(s, o.light);
    }
    // round and round the concourse, two streams; round the player, not through him
    const from = base + still.length, L = ring.length, R = 96;
    let mid = 0, d0 = 1e9; for (let k = 0; k < L; k++) { const d = (ring[k].x - cx) ** 2 + (ring[k].z - cz) ** 2; if (d < d0) { d0 = d; mid = k; } } // they turn back out of sight and come again from the other side
    const many = !night ? 0 : now.phase === PLAY ? walk.length * 0.35 : walk.length;
    for (let i = 0; i < walk.length; i++) {
      const w = walk[i], s = from + i, u = (((w.from + w.v * clock.seconds - mid) % R) + R) % R - R / 2, q = (((mid + u) % L) + L) % L, k = Math.floor(q), a = ring[k], b = ring[(k + 1) % L], r = q - k, x0 = a.x + (b.x - a.x) * r, z0 = a.z + (b.z - a.z) * r;
      if (!(i < many && I.seen[a.room].on && (x0 - cx) ** 2 + (z0 - cz) ** 2 < far)) { if (w.slot >= 0) { w.slot = -1; crowd.setVisible(s, false); } continue; }
      const dx = a.dx + (b.dx - a.dx) * r, dz = a.dz + (b.dz - a.dz) * r, px = P.x - x0, pz = P.z - z0, along = px * dx + pz * dz, across = px * dz - pz * dx; let want = 0;
      if (Math.abs(P.y - UP) < 1 && Math.abs(along) < 2.6) { const gap = w.lane + w.side - across; if (Math.abs(w.lane - across) < 0.85) want = (gap >= 0 ? across + 0.9 : across - 0.9) - w.lane; }
      w.side += (want - w.side) * Math.min(1, dt * 3.5); const l = w.lane + w.side, dir = w.v > 0 ? 1 : -1, x = x0 + dz * l, z = z0 - dx * l;
      if (w.slot < 0) { w.slot = s; w.cell = -1; w.side = want; crowd.setLook(s, lookOf(w.k)); crowd.setPose(s, POSE.walk, true); crowd.setVisible(s, true); }
      if (w.cell !== k) { w.cell = k; crowd.setLight(s, a.light); }
      crowd.setTransform(s, x, UP, z, Math.atan2(-dx * dir, -dz * dir)); crowd.setSpeed(s, Math.abs(w.v));
    }
  }
  /** The nearer spectators, each picture: which figure each has, and who gets up to let the player by. */
  function stands(dt, cx, cy, cz, leapt) {
    const { seats, near, bodies, bins } = set, cheer = U.uCheer.value, P = player.position, most = (NIGHT.good + 2) ** 2, night = now.phase !== NONE;
    // how the player goes, m/s; a jump is no walk
    const vx = dt > 0 ? (P.x - N[LX]) / dt : 0, vz = dt > 0 ? (P.z - N[LZ]) / dt : 0, still = !(vx * vx + vz * vz < 60); N[LX] = P.x; N[LZ] = P.z;
    bodies.begin(); bins.fill(0);
    if (night) for (let i = 0; i < seats.length; i++) {
      const f = seats[i], a = f.x - cx, b = f.y + 0.9 - cy, c = f.z - cz, d2 = a * a + b * b + c * c; if (d2 > most || f.r > now.fill) continue;
      // along the row: he comes past in front of him, and is not only crossing the row on the steps beside it
      const px = P.x - f.x, pz = P.z - f.z; let to = 0;
      if (Math.abs(P.y - f.y) < 0.3 && px * px + pz * pz < 18) {
        const s = Math.sin(f.h), k = Math.cos(f.h), ahead = -px * s - pz * k, side = px * k - pz * s, v = still ? 0 : vx * k - vz * s, down = still ? 0 : Math.abs(vx * s + vz * k), toward = side > 0 ? -v : v;
        if (ahead > -0.15 && ahead < 0.55 && (Math.abs(side) < 0.6 + (down < Math.abs(v) ? Math.max(0, toward) * 0.8 : 0))) to = 1;
      }
      if (f.back !== to) f.back = to ? Math.min(1, f.back + (dt || 1) * 2.2) : Math.max(0, f.back - (dt || 1) * 1.3);
      if (f.slot >= 0) continue;
      ball.center.set(f.x, f.y + 0.9, f.z); ball.radius = 1; if (!frustum.intersectsSphere(ball)) continue;
      const d = Math.sqrt(d2); bins[Math.floor(d)]++; if (d < N[REACH] + 1.5) bodies.put(f);
    }
    bodies.send();
    // so far that not too many are drawn that way; the edge walks, it does not jump
    let far = 0, n = 0; while (far < NIGHT.good && (n += bins[far]) <= Math.max(300, (NIGHT.most - N[SPENT]) / bodies.mesh.userData.triangles)) far++;
    N[REACH] = leapt || !(dt > 0) ? far : N[REACH] > far ? Math.max(far, N[REACH] - dt * 10) : Math.min(far, N[REACH] + dt * 5); U.uReach.value = N[REACH];
    for (let s = 0; s < near.length; s++) { // sits, stands and cheers
      const f = near[s]; if (!f) continue; const by = f.back;
      const pose = by > 0.05 ? POSE.stand : cheer > f.r * 0.6 + 0.15 ? POSE.cheer : f.band && U.uBeat.value > 0.5 ? POSE.horn : f.stands ? (U.uBeat.value > 0.5 ? POSE.clap : POSE.stand) : POSE.sit;
      if (pose !== f.pose) { f.pose = pose; crowd.setPose(s, pose); } const o = BACK * by * by * (3 - 2 * by); crowd.setPosition(s, f.x + Math.sin(f.h) * o, f.y, f.z + Math.cos(f.h) * o);
    }
  }
  function ice() {
    const { skaters, puck } = set, M = match.S; let n = 0;
    if (dressed_ !== shots.on) { dressed_ = shots.on; for (let i = 0; i < shots.figures; i++) if (dressed_) skaters.dress(i, { ...HOME, keeper: i === 0, stick: i === 0 }, SKIN[(i * 5) % SKIN.length]); else suit(skaters, i); }
    if (shots.on) { shots.draw(skaters, puck); return; }
    if (now.phase === PLAY || now.phase === WARMUP) {
      for (let i = 0; i < SKATERS; i++) {
        const o = i * F, t = M[o], s = M[o + 1], x = MIDDLE[0] + C * t + S * s, z = MIDDLE[1] + S * t - C * s, a = M[o + 4], dt = Math.sin(a), ds = Math.cos(a), wx = C * dt + S * ds, wz = S * dt - C * ds, v = Math.hypot(M[o + 2], M[o + 3]);
        const keeper = i === 5 || i === 11; skaters.put(n++, x, ICE, z, Math.atan2(-wx, -wz), M[o + 5], keeper ? 0.12 : Math.min(1, v / 5), i > 11 ? 0.18 : keeper ? 0.42 : 0.3 + Math.min(0.32, v * 0.045), 0);
      }
      if (now.phase === PLAY) for (let i = 0; i < BENCH * 2; i++) { // on the benches: the home side's in the west, the others' in the east
        const home = i < BENCH, k = home ? i : i - BENCH, t = home ? -14.98 : 14.98, s = home ? 0.3 - k * 1.12 : -4.5 + k * 1.12, up = match.scored && home ? 0 : 1;
        skaters.put(n++, MIDDLE[0] + C * t + S * s, ICE + 0.02, MIDDLE[1] + S * t - C * s, home ? -Math.PI / 2 - TILT : Math.PI / 2 - TILT, i * 1.7, 0, 0.16, up);
      }
    }
    skaters.send(n);
    const t = match.P[0], s = match.P[1]; puck.visible = now.phase === PLAY; const q = puck.matrix.elements; q[12] = MIDDLE[0] + C * t + S * s; q[13] = ICE + 0.03; q[14] = MIDDLE[1] + S * t - C * s; puck.matrixWorld.elements[12] = q[12]; puck.matrixWorld.elements[13] = q[13]; puck.matrixWorld.elements[14] = q[14];
  }

  function update(dt, inside, eye) {
    I = inside?.ref === ARENA && inside.ready ? inside : null;
    if (!I) { shots.end(); shots.update(dt, eye, false); if (shown) { shown = false; if (set) set.group.visible = false; if (crowd) crowd.object.visible = false; } return; }
    if (set && set.I !== I) { shots.end(); dressed_ = false; set.group.removeFromParent(); set = null; } // it was let go and built again
    if (!set) { steps ??= { I, run: setUp(I) }; if (steps.I !== I) { steps = null; return; } const until = performance.now() + (dt > 0 ? 4 : 1e4); do if (steps.run.next().done) { steps = null; N[HOURS] = -1; break; } while (performance.now() < until); if (!set) return; }
    const t0 = performance.now(), leapt = hour(), bowl = I.seen[set.bowl].on; shown = true; set.group.visible = bowl; shots.update(dt, eye, now.phase === NONE && !(gameDay(clock.day) && clock.hours > DOORS - 0.05 && clock.hours < DOORS)); crowd.object.visible = now.phase !== NONE;
    frustum.setFromProjectionMatrix(m4.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse)); view.camera = eye;
    const s = clock.seconds, live = now.phase === PLAY || now.phase === WARMUP;
    if (live) match.step(dt);
    U.uTime.value = s % 1000; U.uFill.value = now.fill; U.uCheer.value = match.scored ? Math.min(1, match.cheer * 2.5) : match.cheer * 0.4;
    const beat = live && !(now.phase === PLAY && !match.stopped && s % 40 > 12) ? 1 : 0; N[BEAT] += (beat - N[BEAT]) * Math.min(1, dt * 2 || 1); U.uBeat.value = N[BEAT];
    const flood = now.phase === NONE && !shots.on ? 0.12 : 0.85; U.uFlood.value += (flood - U.uFlood.value) * (leapt ? 1 : Math.min(1, shots.on ? dt * 5 : dt)); U.uIce.value = 1 + U.uFlood.value; // a goal: the red lamps behind the net turn, the boards change colour, all get up
    const lit = match.scored || shots.goal; U.uGoal.value = lit ? Math.max(0, Math.sin(s * 11)) ** 2 : 0; U.uGlow.value += ((lit ? 1 : 0) - U.uGlow.value) * (leapt ? 1 : 1 - Math.exp(-dt * (lit ? 9 : 2)));
    if (bowl) { ice(); set.boards.net.visible = now.phase !== NONE; const e = eye.matrixWorld.elements; N[SPENT] = 0; for (const l of set.blocks) if (l.mesh) { l.mesh.visible = now.fill > 0; const m = l.mid, x = e[12] - m[0], z = e[14] - m[1]; const ahead = x * m[2] + z * m[3], side = z * m[2] - x * m[3], d = Math.hypot(x, z); const t = l.mesh.userData.simple(ahead < 0 ? 4 : ahead > d * 0.96 && d > l.wide * 2.5 ? 0 : Math.abs(side) > Math.max(l.wide * 1.1, ahead * 0.5) ? (side > 0 ? 2 : 3) : 1); if (frustum.intersectsSphere(l.mesh.geometry.boundingSphere)) N[SPENT] += t; } if ((N[PAINT] -= dt) <= 0 || leapt) { N[PAINT] = match.scored || shots.on ? 0.25 : NIGHT.paint; set.boards.paint(now, score[0], score[1], match.scored, gameDay(clock.day) && clock.hours < 19, Math.floor(s * 2) % 2 === 1, shots.on ? shots.game : null); } }
    if (now.phase !== NONE || leapt) { people(dt, eye, leapt); const c = crowd.info; // few close up, the more the fewer: this is what keeps the full stands within the budget
      N[SHARE] = c.near > 1 ? Math.max(0.2, N[SHARE] - dt) : Math.min(I.seen[set.bowl].on ? 0.35 : 1, N[SHARE] + dt * 0.2); N[OFF_] = I.seen[set.bowl].on ? 7.6 : c.far > 20 ? Math.max(3, N[OFF_] - dt * 12) : c.far < 16 ? Math.min(NIGHT.see, N[OFF_] + dt * 3) : N[OFF_]; crowd.setCloseUp(N[SHARE]); crowd.setMiddle(N[OFF_]); crowd.update(dt, view); } else for (const o of set.still) o.folk.on = false;
    N[MS] += (performance.now() - t0 - N[MS]) * 0.05;
  }
  return {
    update, match, now, shots, get set() { return set; },
    get info() { const c = crowd?.info, f = set?.seats.reduce((n, x) => n + (x.r <= now.fill ? 1 : 0), 0) ?? 0; return { phase: now.phase, period: now.period, score: score.join('-'), seats: set?.seats.length ?? 0, taken: f, near: set?.near.filter(Boolean).length ?? 0, good: set?.bodies.count, reach: +N[REACH].toFixed(1), body: set?.bodies.mesh.userData.triangles, crowd: c ? [c.near, c.far, c.distant, c.trianglesNear, c.trianglesFar, c.trianglesDistant] : null, ms: N[MS], fan: set?.blocks.find((l) => l.mesh)?.mesh.userData.triangles, skater: set?.skaters.mesh.userData.triangles, room: gameOn(clock.day, clock.hours) }; },
    stats: () => (shown && now.phase ? `game night: ${score.join('-')}, ${N[MS].toFixed(2)} ms` : ''),
  };
}
const LIT = new Float32Array(6);
