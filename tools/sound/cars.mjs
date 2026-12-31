// Everything the cars sound with, as files: the horns and tunes (<body>-e, <body>-t), the bike's, and the recordings of engines, tyres and plasma.
//   await writeCars({ horns: dir, recs: dir, kbps }) -> { held, least, seconds, version }     for the game (tools/make_car_sounds.mjs) and the listening page (page.mjs)
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import { VOICES } from '../../src/car-voices.js';
import { SR } from './dsp.mjs';
import { ENGINES, PLASMA, STARTS, TYRES, tracks } from './bank.mjs';
import { hornOf, tuneOf } from './horn-voices.mjs';
import { take } from './takes.mjs';

export const RECS = [...ENGINES, ...TYRES, ...STARTS, ...PLASMA];
/** As loud as an ear hears its loudest 0.3 s. */
function loud(x) {
  let a = 0, best = 0; const W = Math.round(0.3 * SR), q = new Float64Array(x.length + 1), k = Math.exp((-2 * Math.PI * 350) / SR);
  for (let i = 0; i < x.length; i++) { a = k * a + (1 - k) * x[i]; const h = x[i] - 0.75 * a; q[i + 1] = q[i] + h * h; } for (let i = 0; i + W <= x.length; i += 800) best = Math.max(best, (q[i + W] - q[i]) / W); return Math.sqrt(best || q[x.length] / x.length);
}
/** All equally loud, and never over the edge. raw: as it was recorded. */
function level(x, raw) {
  if (raw) return Float32Array.from(x); let g = 0.2 / loud(x), p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); g = Math.min(g, 1.35 / p);
  return Float32Array.from(x, (v) => { v *= g; const a = Math.abs(v); return a < 0.7 ? v : Math.sign(v) * (0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); });
}
const pack = (file, y, kbps) => new Promise((ok, no) => {
  const p = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'f32le', '-ar', `${SR}`, '-ac', '1', '-i', '-', '-map_metadata', '-1', '-b:a', `${kbps}k`, '-fflags', '+bitexact', '-flags:a', '+bitexact', file]); let said = ''; p.stderr.on('data', (d) => (said += d));
  p.on('close', (c) => (c ? no(new Error(said)) : ok())); p.stdin.end(Buffer.from(y.buffer, y.byteOffset, y.byteLength));
});
export async function writeCars({ horns, recs, tune = 56, clean = 80 }) {
  for (const d of new Set([horns, recs])) { fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); }
  const held = [], least = {}, seconds = {}, H = createHash('sha1'), jobs = [];
  const put = (dir, name, x, raw, kbps) => { const y = level(x, raw); H.update(name).update(Buffer.from(y.buffer)); seconds[name] = +(y.length / SR).toFixed(2); jobs.push(pack(`${dir}/${name}.mp3`, y, kbps)); };
  for (const id of Object.keys(VOICES)) { const h = hornOf(id), t = tuneOf(id); if (h.held) held.push(`${id}-e`); if (h.least) least[`${id}-e`] = h.least; put(horns, `${id}-e`, h.x, h.least > 5, 72); put(horns, `${id}-t`, t.x, t.clean, t.clean ? clean : tune); if (jobs.length > 7) await Promise.all(jobs.splice(0)); }
  put(horns, 'bike-ahooga', take('ahooga'), true, 72); for (const n of RECS) put(recs, n, take(n), true, 64); await Promise.all(jobs);
  const T = JSON.stringify(tracks()); H.update(T); fs.writeFileSync(`${recs}/tracks.json`, T); return { held, least, seconds, version: H.digest('hex').slice(0, 8) };
}
