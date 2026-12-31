// Every horn pressed shortly and then held, one after the other, through the game's own code. Nothing is played.
//   nice node tools/sound/horns.mjs [file.mp3]
import { spawnSync } from 'node:child_process';
import { cue } from '../../src/sound-cue.js';
import { HORNS, hornOf } from '../../src/horns.js';
import { BLOCK, RATE, dB } from './offline.mjs';
import { plaza } from './plaza.mjs';

export const EACH = 6, HELD = [1.6, 5.2]; // s for each; from when to when it is held after the short press at 0.2
/** One drive with a car of each kind: what sounded, by kind: { tap, hold: [seconds, loudness dB, strongest moment], x: Float32Array of both }. */
export async function horns() {
  const names = Object.keys(HORNS), id = names.map((n) => { let k = 0; while (hornOf(k, 2.35) !== n) k++; return k; }), N = names.length * EACH, x = new Float32Array(Math.ceil((N * RATE) / BLOCK) * BLOCK), rest = new Float32Array(x.length); let at = 0, now = 0, was = -1, on = false;
  const car = { v: 0, turn: 0, gas: 0, brake: 0, hand: false, hard: false, k: id[0], hl: 2.35 };
  await plaza({ seconds: N, tables: false, drive(t, ctx) { const i = Math.min(names.length - 1, Math.floor(t / EACH)), u = t - i * EACH, want = (u >= 0.2 && u < 0.3) || (u >= HELD[0] && u < HELD[1]); ctx.player.car = car; ctx.player.rideState = 5; car.k = id[i]; if (want !== on || i !== was) { if (want || on) cue('horn', 0, 0, want ? 1 : 0); on = want; was = i; } },
    each(stems) { if (at + BLOCK > x.length) return; for (const [n, [l, r]] of stems) { const to = /^horn/.test(n) ? x : rest; for (let j = 0; j < BLOCK; j++) to[at + j] += (l[j] + r[j]) * 0.7071; } at += BLOCK; now = at; } });
  const part = (i, a, b) => { const y = x.subarray(Math.round((i * EACH + a) * RATE), Math.round((i * EACH + b) * RATE)); let first = -1, last = 0, q = 0, n = 0, top = 0; for (let k = 0; k + 320 <= y.length; k += 320) { let e = 0; for (let j = 0; j < 320; j++) { e += y[k + j] ** 2; top = Math.max(top, Math.abs(y[k + j])); } if (dB(e / 320) > -55) { if (first < 0) first = k; last = k + 320; q += e; n += 320; } } return { s: (last - Math.max(0, first)) / RATE, level: n ? dB(q / n) : -120, peak: top, y: y.subarray(Math.max(0, first), last) }; };
  return { x, rest, kinds: Object.fromEntries(names.map((n, i) => [n, { id: id[i], tap: part(i, 0, HELD[0]), hold: part(i, HELD[0], EACH) }])) };
}
/** What a sound is like: how much lies in each of ten bands, as loud as each other all together. */
export function colours(y) {
  const f = [100, 160, 250, 400, 630, 1000, 1600, 2500, 4000, 6300, 10000], out = new Float64Array(10), N = 2048; let n = 0;
  for (let at = 0; at + N <= y.length; at += N) for (let b = 0; b < 10; b++) for (let k = 0; k < 8; k++) { const w = 2 * Math.PI * f[b] * (f[b + 1] / f[b]) ** ((k + 0.5) / 8) / RATE; let c = 0, s = 0; for (let j = 0; j < N; j++) { const v = y[at + j] * (0.5 - 0.5 * Math.cos((2 * Math.PI * j) / N)); c += v * Math.cos(w * j); s += v * Math.sin(w * j); } out[b] += c * c + s * s; n++; }
  const all = out.reduce((a, b) => a + b, 0) || 1; return out.map((v) => Math.sqrt(v / all));
}
if (process.argv[1] === import.meta.filename) {
  const H = await horns(), mid = [125, 200, 315, 500, 800, 1260, 2000, 3150, 5000, 8000]; console.log('kind      press s  dB    held s  dB    peak  over 300 Hz  middle Hz');
  for (const [n, k] of Object.entries(H.kinds)) { const c = colours(k.hold.y); console.log(n.padEnd(9), k.tap.s.toFixed(2).padStart(6), k.tap.level.toFixed(0).padStart(5), k.hold.s.toFixed(2).padStart(8), k.hold.level.toFixed(0).padStart(5), Math.max(k.tap.peak, k.hold.peak).toFixed(2).padStart(7), `${(100 * c.reduce((a, v, i) => a + (i > 2 ? v * v : 0), 0)).toFixed(0)} %`.padStart(9), c.reduce((a, v, i) => a + v * v * mid[i], 0).toFixed(0).padStart(9)); }
  let q = 0; for (const v of H.rest) q += v * v; console.log(`the rest (idling, music, the square): ${dB(q / H.rest.length).toFixed(0)} dB`);
  const file = process.argv[2]; if (file) { const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', `${RATE}`, '-ac', '1', '-i', '-', '-b:a', '128k', file], { input: Buffer.from(H.x.buffer) }); console.log(file, r.status, `${r.stderr}`); }
}
