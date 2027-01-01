// Made-up walks at the game's own speeds, lines good and bad, and how far what a friend sees of them is from the truth. For tools/test_together.mjs and tools/together_load.mjs.
import { createKnots, createSmooth } from '../src/together/smooth.js';
import { read, WRAP, write } from '../src/together/wire.js';

export function rng(s) { return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

/** Somebody on foot: accelerates, turns and stops as src/player.js does (30 and 40 m/s², the body 14/s after the way). -> fn(t, dt) -> where he is */
export function onFoot(seed, top, { x = 0, z = 0, within = Infinity } = {}) {
  const r = rng(seed), x0 = x, z0 = z; let vx = 0, vz = 0, h = 0, want = r() * 6.28, go = true, next = 0;
  return (t, dt) => {
    if (t >= next) {
      next = t + 0.3 + r() * 1.7; const u = r(); if (u < 0.15) go = !go; else if (u < 0.6) want += (r() - 0.5) * 2.4; else if (u < 0.7) want += Math.PI * (r() - 0.5) * 2; if (!go && r() < 0.5) go = true;
      if (Math.hypot(x - x0, z - z0) > within) want = Math.atan2(x - x0, z - z0);
    }
    const ax = (go ? -Math.sin(want) * top : 0) - vx, az = (go ? -Math.cos(want) * top : 0) - vz, d = Math.hypot(ax, az), most = (go ? 30 : 40) * dt, k = d > most ? most / d : 1;
    vx += ax * k; vz += az * k; x += vx * dt; z += vz * dt; if (Math.hypot(vx, vz) > 0.1) h += wrap(Math.atan2(-vx, -vz) - h) * Math.min(1, dt * 14);
    return { x, y: 0.15, z, h, mode: 0, pose: 0, cut: false, away: false };
  };
}
/** Somebody on a bike. */
export function onBike(seed, top, { x = 0, z = 0, within = Infinity } = {}) {
  const r = rng(seed), x0 = x, z0 = z; let v = 0, h = r() * 6.28, w = 0, tw = 0, tv = top, next = 0;
  return (t, dt) => {
    if (t >= next) { next = t + 1 + r() * 4; tw = r() < 0.5 ? 0 : (r() - 0.5) * 1.6; tv = r() < 0.12 ? 0 : top * (0.5 + 0.5 * r()); if (Math.hypot(x - x0, z - z0) > within) tw = Math.sign(wrap(Math.atan2(x - x0, z - z0) - h)) * 0.8; }
    w += (tw * Math.min(1, v / 3) - w) * Math.min(1, dt * 3); v += Math.max(-3 * dt, Math.min(1.5 * dt, tv - v)); h += w * dt; x -= Math.sin(h) * v * dt; z -= Math.cos(h) * v * dt;
    return { x, y: 0.15, z, h, mode: 1, pose: 0, cut: false, away: false };
  };
}

/** Lines: fn(t, random) -> when it is there, or null for lost. In order as a socket has it (what is lost comes later and holds up the rest), or not even that. */
export const LINES = {
  good: () => (t, r) => t + 0.03 + r() * 0.05,
  loses: () => (t, r) => (r() < 0.05 ? null : t + 0.03 + r() * 0.17),
  socket: () => { let last = 0; return (t, r) => (last = Math.max(last, t + 0.05 + r() * 0.06 + (r() < 0.02 ? 0.25 + r() * 0.25 : 0))); },
  bursts: () => { let last = 0; return (t, r) => { const u = t % 8; return (last = Math.max(last, (u < 0.5 ? t - u + 0.5 : t) + 0.05 + r() * 0.03)); }; },
};

/** One walks (`fps` pictures a second, some of them late), the other looks (`seen` a second). Lengths in cm. */
export function watch({ walk, top, secs, fps = 60, seen = 60, line, seed = 5, hidden = null }) {
  const r = rng(seed), knots = createKnots(), smooth = createSmooth(1), truth = [], inbox = [], errs = [], leaps = [], jerks = [], out = {}, ahead = 1000; // ahead: the clocks do not agree
  let sent = 0, t = 0, nextA = 0, nextB = 0.004, lx = NaN, lz = NaN, lvx = NaN, lvz = NaN, guesses = 0, late = 0;
  while (Math.min(nextA, nextB) < secs) {
    if (nextA <= nextB) {
      const s = walk(nextA, Math.min(0.1, nextA - t || 1 / fps)); t = nextA; truth.push(t + ahead, s.x, s.z);
      const m = knots.step(t + ahead, s); if (m) { sent++; const at = line(t, r); if (at !== null) inbox.push([at, write.state(m)]); }
      nextA += (1 / fps) * (0.8 + r() * 0.4) + (r() < 0.002 ? 0.15 : 0);
    } else {
      const T = nextB, dt = 1 / seen; nextB += dt; inbox.sort((a, b) => a[0] - b[0]); while (inbox.length && inbox[0][0] <= T) { const [at, b] = inbox.shift(); smooth.push(0, read(b), at); }
      if (hidden && T > hidden[0] && T < hidden[1]) { lx = lvx = NaN; continue; }
      if (!smooth.sample(0, T, out) || T < 3) continue;
      const shown = out.t + Math.round((truth.at(-3) - out.t) / WRAP) * WRAP; let lo = 0, hi = truth.length / 3 - 1; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (truth[m * 3] <= shown) lo = m; else hi = m - 1; }
      const a = lo * 3, b = Math.min(a + 3, truth.length - 3), u = b > a ? Math.min(1, Math.max(0, (shown - truth[a]) / (truth[b] - truth[a]))) : 0;
      errs.push(100 * Math.hypot(out.x - truth[a + 1] - (truth[b + 1] - truth[a + 1]) * u, out.z - truth[a + 2] - (truth[b + 2] - truth[a + 2]) * u)); if (!out.sure) guesses++; late += T + ahead - shown;
      if (lx === lx) { const vx = (out.x - lx) / dt, vz = (out.z - lz) / dt; leaps.push(100 * (Math.hypot(out.x - lx, out.z - lz) - top * dt)); if (lvx === lvx) jerks.push(Math.hypot(vx - lvx, vz - lvz)); lvx = vx; lvz = vz; }
      lx = out.x; lz = out.z;
    }
  }
  const q = (l, f) => { const s = Float64Array.from(l).sort(); return s[Math.min(s.length - 1, Math.floor(s.length * f))]; };
  return { rate: sent / secs, middle: q(errs, 0.5), most99: q(errs, 0.99), most: q(errs, 1), leap: q(leaps, 1), jerk: q(jerks, 0.99), guesses: guesses / errs.length, late: late / errs.length };
}

/** A room in this very process, with lines as long as one likes: hall.open(key) is what createTogether() wants. hall.run(T) lets everything arrive that is due. */
export function createHall(createRooms, { delay = () => 0.05, random = rng(11) } = {}) {
  const lines = new Map(), due = []; let T = 0, heard = 0, said = 0, order = 0;
  const hall = {
    rooms: null, down: false,
    start() { hall.down = false; hall.rooms = createRooms({ now: () => T * 1000, random, send: (key, b) => { const l = lines.get(key); said++; if (l) due.push([l.to = Math.max(l.to, T + delay()), order++, () => l.up && l.got(b)]); }, close: (key) => { const l = lines.get(key); if (l) due.push([T + delay(), order++, () => l.cut(true)]); } }); },
    /** The server is gone for a while. */
    stop() { hall.down = true; hall.rooms = null; for (const l of lines.values()) l.cut(false); },
    open: (key) => ({ hello, got, up, down }) => {
      const l = { to: 0, from: 0, got, up: false, shut: false, cut(final) { if (!l.up) return; l.up = false; hall.rooms?.leave(key); down(final); }, join() { if (l.shut || l.up || hall.down) return; l.up = true; up(); l.send(hello()); }, send(b) { if (!l.up) return; heard++; due.push([l.from = Math.max(l.from, T + delay()), order++, () => { if (l.up && hall.rooms) hall.rooms.message(key, b); }]); } };
      lines.set(key, l); queueMicrotask(l.join);
      return { send: l.send, get busy() { return false; }, close() { l.shut = true; if (l.up) { l.up = false; hall.rooms?.leave(key); } }, rest() { if (l.up) { l.up = false; hall.rooms?.leave(key); } }, wake() { l.join(); } };
    },
    again() { for (const l of lines.values()) l.join(); },
    run(to) { T = to; due.sort((a, b) => a[0] - b[0] || a[1] - b[1]); while (due.length && due[0][0] <= T) due.shift()[2](); },
    get heard() { return heard; }, get said() { return said; },
  };
  hall.start(); return hall;
}
