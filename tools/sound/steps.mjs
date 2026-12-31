// The player's footsteps alone, through the game's own code: how loud, how like each other, is there a beat in how loud they are. Nothing is played.
//   nice node tools/sound/steps.mjs [file.mp3]      the file: 20 s of walking and 20 s of running on paving, then 5 s of each other ground
import { spawnSync } from 'node:child_process';
import { gaitRate } from '../../src/character.js';
import { BLOCK, RATE, dB } from './offline.mjs';
import { plaza } from './plaza.mjs';

/** m/s, and how much quicker than by nature the player steps then (WALK_QUICK, RUN_QUICK in src/player.js): a stroll, W, W with Shift. */
export const GOES = { stroll: [1.4, 1], walk: [3, 1.25], run: [6, 1.1] };
export const FLOORS = ['pave', 'brick', 'grass', 'gravel', 'tile', 'wood', 'carpet', 'soft'], OWN = /^(step_|land_)/;
/** s seconds on one ground: { x: the steps alone (mono), rest: all else, at: when each foot came down, level: how loud over all, dB }. */
export async function walk({ go = 'walk', floor = 'pave', seconds = 20, seed = 5, wet = 0.14, hilly = null }) {
  const [v, quick] = GOES[go], every = gaitRate(v, 1).cadence * quick, n = Math.ceil((seconds * RATE) / BLOCK) * BLOCK, x = new Float32Array(n), rest = new Float32Array(n), at = []; let o = 0, half = -1;
  const { log, failed } = await plaza({ seconds, seed, wet, tables: false, alone: true, floor, fine: 6,
    drive(t, ctx) { const P = ctx.player, ph = (t * every + 0.02) % 1, h = ph < 0.5 ? 0 : 1; P.speed = v; P.position.x = Math.abs(((t * v) % 40) - 20) - 10; P.position.y = hilly ? hilly(t) : 0; P.character.phase = ph; if (h !== half) { half = h; at.push(t); } },
    each(stems) { if (o + BLOCK > n) return; for (const [k, [l, r]] of stems) { const to = OWN.test(k) ? x : rest; for (let j = 0; j < BLOCK; j++) to[o + j] += (l[j] + r[j]) * 0.7071; } o += BLOCK; } });
  const own = log.filter((l) => OWN.test(l[1])).sort((a, b) => a[0] - b[0]), when = at.map((t) => own.find((l) => l[0] >= t - 0.001)?.[0] ?? t); // (as it is heard, not when the picture came)
  return { x, rest, at: when, log: own, failed, level: loud(x) };
}
const W0 = 19;
export const loud = (x) => { let q = 0; for (const v of x) q += v * v; return dB(q / x.length); };
const F = [80, 160, 315, 630, 1250, 2500, 5000, 10000], cut = (x, f) => { const a = 1 - Math.exp((-2 * Math.PI * f) / RATE), y = new Float32Array(x.length); let u = 0, v = 0; for (let i = 0; i < x.length; i++) { u += a * (x[i] - u); v += a * (u - v); y[i] = v; } return y; };
/** A picture of each step: how loud in seven bands (an octave each) in each 12 ms of its first 228 ms (the next one comes after 258 when he runs), dB over -50 of its strongest; the first four are left out (the first pictures of the game). */
export function pictures(x, at) {
  const under = F.map((f) => cut(x, f)), W = Math.round(0.012 * RATE), out = [];
  for (const t of at.slice(4)) { const o = Math.round(t * RATE); if (o + W0 * W > x.length) break; const p = new Float64Array(7 * W0); let top = 1e-12, q = 0; for (let b = 0; b < 7; b++) for (let k = 0; k < W0; k++) { let e = 0; for (let i = o + k * W; i < o + (k + 1) * W; i++) e += (under[b + 1][i] - under[b][i]) ** 2; p[b * W0 + k] = e / W; q += e; top = Math.max(top, e / W); }
    for (let i = 0; i < p.length; i++) p[i] = Math.max(0, 50 + 10 * Math.log10(p[i] / top + 1e-9)); out.push({ p, level: 10 * Math.log10(q / (W0 * W) + 1e-12) }); }
  return out;
}
/** The usual step: its middle frequency (half the power on either side), how much of the power is under 300 and over 2000 Hz, and how far the loudest note stands over its neighbours, dB (a ring or a tock does). */
export function colour(x) {
  const N = 2048, P = new Float64Array(N / 2); for (let o = 0; o + N <= x.length; o += N) { let e = 0; for (let i = o; i < o + N; i++) e += x[i] * x[i]; if (e / N < 1e-7) continue; for (let k = 2; k < N / 2; k += k < 200 ? 1 : 4) { const w = (2 * Math.PI * k) / N, c = 2 * Math.cos(w); let a = 0, b = 0; for (let i = 0; i < N; i++) { const v = x[o + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)) + c * a - b; b = a; a = v; } const q = a * a + b * b - c * a * b; for (let j = k; j < Math.min(N / 2, k + (k < 200 ? 1 : 4)); j++) P[j] += q; } }
  const hz = RATE / N; let all = 0, lo = 0, hi = 0, mid = 0, ring = 0; for (const q of P) all += q; let s = 0; P.forEach((q, k) => { s += q; if (!mid && s > all / 2) mid = k * hz; if (k * hz < 300) lo += q; if (k * hz > 2000) hi += q; });
  for (let k = 8; k < 198; k++) { let n = 0, m = 0; const w = Math.max(4, Math.round(k * 0.3)); for (let j = k - w; j <= k + w; j++) if (j > 1 && Math.abs(j - k) > 1) { m += P[j]; n++; } ring = Math.max(ring, 10 * Math.log10(P[k] / (m / n))); }
  return { mid, lo: lo / all, hi: hi / all, ring };
}
/** How like each other two pictures are: 1 the same .. 0 nothing in common. What all steps have in common (their mean) is taken away first: it is what makes them steps. */
export function likeness(P) {
  const n = P.length, m = new Float64Array(P[0].p.length); for (const { p } of P) for (let i = 0; i < m.length; i++) m[i] += p[i] / n;
  const own = P.map(({ p }) => p.map((v, i) => v - m[i])), size = own.map((d) => Math.sqrt(d.reduce((a, v) => a + v * v, 0) / d.length)), corr = (a, b) => { let s = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { s += a[i] * b[i]; x += a[i] ** 2; y += b[i] ** 2; } return s / Math.sqrt(x * y || 1); };
  let next = 0, twins = 0; const apart = []; for (let i = 1; i < n; i++) next += corr(own[i], own[i - 1]) / (n - 1); for (let i = 0; i < n; i++) { let best = -1; for (let j = Math.max(0, i - 50); j < i; j++) best = Math.max(best, corr(own[i], own[j])); if (i > 5) { apart.push(best); if (best > 0.9) twins++; } }
  return { next, twins: twins / apart.length, best: apart.reduce((a, b) => a + b, 0) / apart.length, spread: size.reduce((a, b) => a + b, 0) / n }; // spread: dB by which a step is unlike the usual one
}
/** The strongest beat in how loud the steps are, over every 2nd, 3rd .. 8th of them, and from left to right: 0 none .. 1 a machine. */
export function pulse(P) {
  const l = P.map((p) => p.level), m = l.reduce((a, b) => a + b, 0) / l.length, d = l.map((v) => v - m), q = d.reduce((a, v) => a + v * v, 0); let most = 0; for (let k = 2; k < 9; k++) { let s = 0; for (let i = k; i < d.length; i++) s += d[i] * d[i - k]; most = Math.max(most, s / q); }
  let e = 0; d.forEach((v, i) => { e += i % 2 ? v : -v; }); return { most, sides: Math.abs((2 * e) / d.length), odd: Math.sqrt(q / d.length) };
}
if (process.argv[1] === import.meta.filename) {
  console.log('go      ground   dB RMS   peak   likeness: next  nearest of 50  twins  spread dB   loudness: spread  beat  left-right');
  const all = [], parts = [['stroll', 'pave', 60], ['walk', 'pave', 60], ['run', 'pave', 60], ...FLOORS.slice(1).map((f) => ['walk', f, 25])];
  for (const [go, floor, seconds] of parts) { const w = await walk({ go, floor, seconds }), P = pictures(w.x, w.at), L = likeness(P), B = pulse(P); let top = 0; for (const v of w.x) top = Math.max(top, Math.abs(v)); all.push(w);
    console.log(go.padEnd(7), floor.padEnd(8), w.level.toFixed(1).padStart(6), (20 * Math.log10(top)).toFixed(1).padStart(7), L.next.toFixed(2).padStart(14), L.best.toFixed(2).padStart(10), `${(L.twins * 100).toFixed(0)} %`.padStart(10), L.spread.toFixed(1).padStart(8), B.odd.toFixed(1).padStart(18), B.most.toFixed(2).padStart(8), B.sides.toFixed(1).padStart(8), ((c) => `   middle ${c.mid.toFixed(0)} Hz, under 300: ${(c.lo * 100).toFixed(0)} %, over 2000: ${(c.hi * 100).toFixed(0)} %, ring ${c.ring.toFixed(1)}`)(colour(w.x)), w.failed ? 'FAILED' : ''); }
  const file = process.argv[2]; if (file) {
    const bits = [all[1].x.subarray(0, 20 * RATE), all[2].x.subarray(0, 20 * RATE), ...all.slice(3).map((w) => w.x.subarray(0, 5 * RATE))], gap = RATE / 2, y = new Float32Array(bits.reduce((n, b) => n + b.length + gap, 0)); let o = 0; for (const b of bits) { y.set(b, o); o += b.length + gap; } const up = Number(process.env.UP ?? 1); for (let i = 0; i < y.length; i++) y[i] *= up;
    const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', '-', '-b:a', '128k', file], { input: Buffer.from(y.buffer) }); console.log(file, r.status, `${r.stderr}`);
  }
}
