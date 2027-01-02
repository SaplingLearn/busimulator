// The boat race: eight boats with four at the oars, one after the other every 12 seconds, down the basin and through the arch of the bridge.
//
//   boatAt(i, t, out)       pure: boat i, t seconds after the first one has started -> out { s, x, z, a, v, on }; on 0: waits at the start,
//                           1: races, 2: is through
//   RACE.now                { on, t }: is one going on, and since when (createRegatta() keeps it); FLEET, nearest(x, z): where they are now
//                           (src/happenings/boatrace.js claps by it)
//   const G = createRegatta(scene, boat)      G.update(dt, c) every picture -> is anything of it on the water; made when the first race begins
//
// Which days: src/year.js. A race begins when the hour comes (RACE.from) and is rowed to its end; as long as it is the hour, the next one follows.
// They hold a course of their own, whoever passes goes out to the north, and all of them keep clear of the player's boat: steer() leads them
// round it, and it is pushed off by meet() (src/row-boat.js) should it lie in the way all the same.
import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { FIN, Kit, structureMaterial } from './streets/mesh-kit.js';
import { WATER_LOW } from './streets/water-light.js';
import { ROW as OWN, depthAt, featherAt, sweepAt } from './rowing.js';
import { feast } from './year.js';

/** The way of the boats that go down the basin, the one that is there on any day too (src/streets/river-bridges.js). */
export const ROW = [[640, -262], [300, -226], [40, -262], [-150, -290], [-262, -291], [-380, -318], [-520, -400]];
export const RACE = {
  from: 14, to: 17, every: 12,                              // o'clock; s from start to start
  pace: [4.95, 4.55, 4.3, 4.9, 4.25, 4.3, 5.15, 4.3],       // m/s: found so that six pass somebody, never three abreast and nobody near the arch
  aside: 6.8, near: 16, far: 36,                            // m aside of whoever is passed; wholly so when nearer than, not at all when farther than that
  wait: 15, last: 60,                                       // m from boat to boat at the start; s from the last one's end to the next race
  half: 4.8, keep: 7.6, seen: 430,                                     // m from the middle to the bow; from the player's boat; how far one sees them
  now: { on: false, t: 0 },
};
const ROW_SWEEP = OWN.sweep, smooth = (v) => { const t = v < 0 ? 0 : v > 1 ? 1 : v; return t * t * (3 - 2 * t); }, STEP = 2;
// the way, every 2 m, its corners rounded
const WAY = (() => {
  const at = [0]; for (let i = 1; i < ROW.length; i++) at.push(at[i - 1] + Math.hypot(ROW[i][0] - ROW[i - 1][0], ROW[i][1] - ROW[i - 1][1]));
  const long = at[at.length - 1], p = (s) => { let i = 0; while (i + 2 < ROW.length && s > at[i + 1]) i++; const k = (s - at[i]) / (at[i + 1] - at[i]); return [0, 1].map((n) => ROW[i][n] + (ROW[i + 1][n] - ROW[i][n]) * k); }; // (straight on before its beginning and past its end)
  const back = RACE.wait * 8, n = Math.ceil((long + back + 40) / STEP) + 1, xz = new Float32Array(n * 2); for (let i = 0; i < n; i++) { let x = 0, z = 0; for (let k = -4; k <= 4; k++) { const q = p(i * STEP - back + k * 10), w = (5 - Math.abs(k)) / 25; x += q[0] * w; z += q[1] * w; } xz[i * 2] = x; xz[i * 2 + 1] = z; }
  return { long, back, n, xz };
})();
export const LONG = WAY.long;
/** s after the first start when all of them are through. */
export const RACE_TIME = Math.max(...RACE.pace.map((v, i) => i * RACE.every + 2 + LONG / v));
/** m along the way: before the start they lie one behind the other, and each time one has started the rest move up. */
function along(i, t) {
  const u = t - i * RACE.every, n = t < 0 ? -1 : Math.floor(t / RACE.every); if (u < 0) return -(i - Math.max(0, n) - (n < 0 ? 0 : smooth((t - n * RACE.every) / 7))) * RACE.wait;
  return u < 4 ? (RACE.pace[i] * u * u) / 8 : RACE.pace[i] * (u - 2);
}
/** m to the north of the way: 0, unless it passes somebody. */
function aside(i, t) { let q = 1; if (t < i * RACE.every) return 0; const s = along(i, t); for (let j = 0; j < i; j++) if (RACE.pace[i] > RACE.pace[j]) { const d = Math.abs(along(j, t) - s); if (d < RACE.far) q *= 1 - smooth((RACE.far - d) / (RACE.far - RACE.near)); } return (1 - q) * RACE.aside; }
/** The point s along the way and q to the north of it. */
function point(s, q, out) {
  const u = Math.max(1, Math.min(WAY.n - 3.001, (s + WAY.back) / STEP)), i = Math.floor(u), f = u - i, g = 1 - f, A = WAY.xz, x = A[i * 2], z = A[i * 2 + 1];
  // (aside of the way as it bends, not of its 2 m: 7 m out one would see every corner)
  const dx = (A[i * 2 + 2] - A[i * 2 - 2]) * g + (A[i * 2 + 4] - x) * f, dz = (A[i * 2 + 3] - A[i * 2 - 1]) * g + (A[i * 2 + 5] - z) * f, l = Math.hypot(dx, dz);
  out.x = x + (A[i * 2 + 2] - x) * f - (dz / l) * q; out.z = z + (A[i * 2 + 3] - z) * f + (dx / l) * q; return out;
}
const P = { x: 0, z: 0 };
export function boatAt(i, t, out) {
  const u = t - i * RACE.every, s = along(i, t); point(s + 1.5, aside(i, t + 1.5 / RACE.pace[i]), P); const bx = P.x, bz = P.z; point(s, aside(i, t), out);
  out.s = s; out.a = Math.atan2(bz - out.z, bx - out.x); out.v = u < 0 ? 0 : Math.min(1, u / 4) * RACE.pace[i]; out.on = u < 0 ? 0 : s < LONG ? 1 : 2; return out;
}
/** The boats where they are now, the way round the player with it; on 0 waits, 1 races, 2 is through. */
export const FLEET = RACE.pace.map(() => ({ x: 0, z: 0, a: 0, v: 0, s: 0, on: 0, phase: 0 }));
/** m from (x, z) to the nearest boat that races just now, or Infinity. */
export function nearest(x, z) { let d = Infinity; if (RACE.now.on) for (const b of FLEET) if (b.on === 1) d = Math.min(d, Math.hypot(b.x - x, b.z - z)); return d; }

// ---- the boats: one mesh, one draw call; whoever is seen is worked out anew in every picture, body by body -------------------------------------------------
const SEATS = [2.1, 0.75, -0.6, -1.95], PIN = { u: -0.62, y: 0.46, v: 0.74 }, IN = 0.76, OUT = 2.35, HIP = 0.3;
const SHIRT = [0xb5483c, 0x2f6f8f, 0xe0b23a, 0x3f7d4f, 0xd8d3c4, 0x6a4a86, 0xd9782f, 0x35424f], SKIN = [0xc49a7c, 0x8a5a3c, 0xe0b596, 0x5f3d2a], HAIR = [0x3b2c22, 0x1f1a18, 0x8a6236, 0x2a2320];
/** Its parts for boat i, each a list of Kits: the hull with whatever does not move, then for each seat back and head, arms, oar. */
function parts(i, boat) {
  const hull = new Kit(), list = [hull]; boat(hull, 0, 0, 0, 'shell', 'main'); hull.lift = null; hull.fin = FIN.plain; const Y = WATER_LOW;
  SEATS.forEach((u, k) => {
    const s = k % 2 ? 1 : -1; hull.col = 0x9aa0a2; hull.beam([u + PIN.u, Y + 0.17, 0.24 * s], [u + PIN.u, Y + PIN.y, PIN.v * s], 0.03, 0.03); hull.col = 0x2c333c; hull.beam([u - 0.95, Y + 0.2, 0], [u - 0.5, Y + 0.44, 0], 0.24, 0.12); hull.beam([u - 0.5, Y + 0.44, 0], [u, Y + 0.28, 0], 0.27, 0.14);
    const back = new Kit(), arms = new Kit(), oar = new Kit(); for (const q of [back, arms, oar]) q.fin = FIN.plain;
    back.col = SHIRT[i]; back.beam([0, -0.05, 0], [0, 0.52, 0], 0.2, 0.38, true); back.col = SKIN[(i + k * 3) % 4]; back.box([-0.01, 0.68, 0], [0.09, 0.115, 0.075]); back.col = k === 3 && i % 2 ? SHIRT[i] : HAIR[(i * 3 + k) % 4]; back.box([0.015, 0.775, 0], [0.105, 0.05, 0.088], [1, 0], 'b');
    arms.col = SKIN[(i + k * 3) % 4]; for (const e of [-1, 1]) arms.beam([0, 0, 0.15 * e], [1, 0, 0.09 * e], 0.075, 0.075); // (from the shoulders to the handle, as long as that is)
    oar.col = 0xe8e6dc; oar.beam([-IN, 0, 0], [OUT - 0.5, 0, 0], 0.04, 0.04); oar.col = SHIRT[i]; oar.box([OUT - 0.25, 0, 0], [0.26, 0.1, 0.012]); list.push(back, arms, oar);
  });
  return list.map((k) => k.geometry());
}
/** boat: what draws a hull (src/streets/river.js), handed in so that src/happenings/ does not load the whole river for the sake of the clock. */
export function createRegatta(scene, boat) {
  const N = RACE.pace.length; let mesh = null, base = null, seen = 0, was = NaN, follow = -1; const aside_ = new Float64Array(N), B = FLEET, shown = new Uint8Array(N), M = new Float64Array(12), W = new Float64Array(12);
  const G = { get mesh() { return mesh; }, boats: B, /** the boat whose wake is drawn, as the player's own (src/streets/water-life.js) */ wake: { on: false, x: 0, z: 0, a: 0, v: 0, bow: RACE.half, stern: -RACE.half }, update };
  function make() {
    const all = B.map((_, i) => parts(i, boat)), first = all[0], count = first.reduce((n, g) => n + g.attributes.position.count, 0), geometry = new BufferGeometry(), put = (k, size) => { const a = new Float32Array(count * N * size); let o = 0; for (const list of all) for (const g of list) { a.set(g.attributes[k].array, o); o += g.attributes[k].array.length; } geometry.setAttribute(k, new BufferAttribute(a, size)); return a; };
    let o = 0; base = { count, parts: first.map((g) => { const n = g.attributes.position.count, r = { from: o, n, p: g.attributes.position.array, q: g.attributes.normal.array }; o += n; return r; }) };
    for (const [k, size] of [['position', 3], ['normal', 3], ['color', 3], ['aFin', 1]]) put(k, size); geometry.attributes.position.array.fill(0); for (const k of ['position', 'normal']) geometry.attributes[k].setUsage(35048);
    mesh = new Mesh(geometry, structureMaterial()); mesh.name = 'river-race'; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false; scene.add(mesh);
  }
  /** Part k of boat i: M (three columns and a place, in the boat's frame) and then the boat W. */
  function lay(i, k) {
    const { from, n, p, q } = base.parts[k], A = mesh.geometry.attributes.position.array, C = mesh.geometry.attributes.normal.array; let o = (i * base.count + from) * 3;
    const m = MM; for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) m[c * 3 + r] = W[r] * M[c * 3] + W[3 + r] * M[c * 3 + 1] + W[6 + r] * M[c * 3 + 2] + (c === 3 ? W[9 + r] : 0);
    for (let j = 0; j < n * 3; j += 3, o += 3) {
      const x = p[j], y = p[j + 1], z = p[j + 2], a = q[j], b = q[j + 1], d = q[j + 2]; A[o] = m[0] * x + m[3] * y + m[6] * z + m[9]; A[o + 1] = m[1] * x + m[4] * y + m[7] * z + m[10]; A[o + 2] = m[2] * x + m[5] * y + m[8] * z + m[11];
      C[o] = m[0] * a + m[3] * b + m[6] * d; C[o + 1] = m[1] * a + m[4] * b + m[7] * d; C[o + 2] = m[2] * a + m[5] * b + m[8] * d;
    }
  }
  const MM = new Float64Array(12), set = (a, b, c, d, e, f, g, h, i, x, y, z) => { M[0] = a; M[1] = b; M[2] = c; M[3] = d; M[4] = e; M[5] = f; M[6] = g; M[7] = h; M[8] = i; M[9] = x; M[10] = y; M[11] = z; };
  function draw(i) {
    const b = B[i], p = b.phase, s = sweepAt(p), th = ROW_SWEEP[0] + (ROW_SWEEP[1] - ROW_SWEEP[0]) * s, dy = -0.24 + 0.14 * (1 - depthAt(p)), c = Math.cos(b.a), q = Math.sin(b.a), roll = 0.014 * Math.sin(b.s * 0.31 + i); // (the boat: x along, y up, z to starboard, rolling a little)
    W[0] = c; W[1] = 0; W[2] = q; W[3] = q * roll; W[4] = 1; W[5] = -c * roll; W[6] = -q; W[7] = roll; W[8] = c; W[9] = b.x; W[10] = 0; W[11] = b.z; set(1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0); lay(i, 0);
    const y0 = WATER_LOW, lean = 0.3 - 0.62 * s, sl = -0.22 + 0.42 * s, cl = Math.cos(lean), nl = Math.sin(lean), f = featherAt(p) * 1.4, cf = Math.cos(f), nf = Math.sin(f), h = Math.sqrt(1 - dy * dy);
    for (let k = 0; k < SEATS.length; k++) {
      const u = SEATS[k], e = k % 2 ? 1 : -1; set(cl, nl, 0, -nl, cl, 0, 0, 0, 1, u + sl, y0 + HIP, 0); lay(i, 1 + k * 3); // he leans towards the stern, over his feet
      const dx = Math.sin(th) * h, dz = Math.cos(th) * h * e, hx = u + PIN.u - dx * (IN - 0.1), hy = y0 + PIN.y - dy * (IN - 0.1), hz = PIN.v * e - dz * (IN - 0.1), sx = u + sl - nl * 0.44, sy = y0 + HIP + cl * 0.44; // the handle; the shoulders
      const ax = hx - sx, ay = hy - sy, az = hz, al = Math.hypot(ax, ay) || 1; set(ax, ay, az, -ay / al, ax / al, 0, 0, 0, 1, sx, sy, 0); lay(i, 2 + k * 3);
      const ux = -dx * dy / h, uy = h, uz = -dz * dy / h, wx = dy * uz - dz * uy, wy = dz * ux - dx * uz, wz = dx * uy - dy * ux; set(dx, dy, dz, ux * cf + wx * nf, uy * cf + wy * nf, uz * cf + wz * nf, wx * cf - ux * nf, wy * cf - uy * nf, wz * cf - uz * nf, u + PIN.u, y0 + PIN.y, PIN.v * e); lay(i, 3 + k * 3);
    }
  }
  /** Round the player's boat: how far aside of its own way boat i goes. */
  function steer(i, dt, o) {
    const b = B[i], c = Math.cos(b.a), s = Math.sin(b.a); let to = 0;
    if (o?.on) { const dx = o.x - b.x, dz = o.z - b.z, ds = dx * c + dz * s, dq = dz * c - dx * s; // (dq: how far to the north of its way the player is)
      if (ds > -16 && ds < 48 && Math.abs(dq) < RACE.keep) { const north = Math.abs(dq - aside_[i]) < 0.4 ? dq <= 0 : aside_[i] > dq; to = dq + (north ? RACE.keep : -RACE.keep); } }
    const d = to - aside_[i]; aside_[i] += Math.max(-1.7 * dt, Math.min(1.7 * dt, d * Math.min(1, dt * 1.4))); b.x -= s * aside_[i]; b.z += c * aside_[i];
  }
  function update(dt, c) {
    const now = RACE.now, { hours, day } = c.clock, t = c.clock.seconds, hot = hours >= RACE.from && hours < RACE.to && feast('race', day), step = t > was ? Math.min(0.1, t - was) : 0; was = t;
    if (!now.on) { if (!hot) return false; now.on = true; now.t = (hours - RACE.from) * 60; shown.fill(0); aside_.fill(0); if (now.t > RACE_TIME * 0.6) now.t = 60; } // (as far as it is by the usual pace of the day)
    else if (!hot && (hours < RACE.from || hours > RACE.to + 4 || !feast('race', day))) { stop(c); return false; }
    now.t += step; if (now.t > RACE_TIME + RACE.last) { if (hot) { now.t = 0; shown.fill(0); } else { stop(c); return false; } }
    if (!mesh) make(); const cam = c.camera.position; let any = 0, near = -1, nd = 170 * 170;
    for (let i = 0; i < N; i++) {
      const b = B[i]; boatAt(i, now.t, b); const live = b.on < 2; if (live) steer(i, step, c.boat); b.phase = b.on === 1 ? (now.t / (1.75 + 0.05 * (i % 4)) + i * 0.37) % 1 : 0.62;
      const dx = b.x - cam.x, dz = b.z - cam.z, d = dx * dx + dz * dz, see = live && d < RACE.seen ** 2 && (c.culling ? c.culling.sphereVisible(b.x, WATER_LOW, b.z, 6, RACE.seen) : true);
      if (live && !shown[i] && (!see || d > 300 * 300)) shown[i] = 1; // (nobody sees them come out of nothing)
      if (see && shown[i]) { draw(i); any |= 1 << i; } else if (seen & (1 << i)) mesh.geometry.attributes.position.array.fill(0, i * base.count * 3, (i + 1) * base.count * 3);
      c.boat?.meet(1 + i, live && c.boat.on && Math.abs(b.x - c.boat.x) < 40, b.x, b.z, b.a, RACE.half, 4.4);
      if (b.on === 1 && shown[i] && d < nd * (i === follow ? 1.6 : 1)) { nd = d; near = i; }
    }
    if (any || seen) { mesh.geometry.attributes.position.needsUpdate = true; mesh.geometry.attributes.normal.needsUpdate = true; } seen = any; mesh.visible = any > 0; follow = near;
    const w = G.wake; w.on = near >= 0; if (w.on) { const b = B[near]; w.x = b.x; w.z = b.z; w.a = b.a; w.v = b.v; } return true;
  }
  /** (Their corners go too: whoever is out of sight when the next race begins would be drawn where this one left him.) */
  function stop(c) { RACE.now.on = false; RACE.now.t = 0; if (mesh) { mesh.visible = false; mesh.geometry.attributes.position.array.fill(0); } seen = 0; G.wake.on = false; for (let i = 0; i < N; i++) { FLEET[i].on = 0; c.boat?.meet(1 + i, false, 0, 0, 0, 0, 0); } }
  return G;
}
