// Are the cars' tunes in tune? node tools/test_horn_tunes.mjs [body ...]   Renders each and measures every chord note in it: how many cents it is off,
// and whether the melody is the loudest. Offline, some seconds.
import { SR } from './sound/dsp.mjs';
import { TUNES } from './sound/horn-tunes.mjs';
import { HORNS2, tuneNotes, tuneOf } from './sound/horn-voices.mjs';
const ask = process.argv.slice(2), hz = (m) => 440 * 2 ** ((m - 69) / 12); let bad = 0;
function level(x, a, n, f) { let c = 0, s = 0; for (let i = 0; i < n; i++) { const w = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / n), v = x[a + i] * w, p = (2 * Math.PI * f * i) / SR; c += v * Math.cos(p); s += v * Math.sin(p); } return Math.hypot(c, s) / n; }
for (const body of Object.keys(HORNS2)) {
  if (!HORNS2[body].tune || (ask.length && !ask.includes(body))) continue; const { x, text } = tuneOf(body), N = tuneNotes(body); let worst = 0, sum = 0, n = 0, weak = 0;
  for (const [t, d, m, low] of N) {
    if (HORNS2[body].canon && t > (8 * 60) / TUNES[HORNS2[body].tune].bpm - 0.1) break; const len = Math.min(d * 0.8, 0.45), a = Math.round((t + d * 0.1) * SR), k = Math.round(len * SR); if (len < 0.1) continue; const top = level(x, a, k, hz(m));
    for (const v of [m, ...low]) { const res = (1200 * SR) / k / hz(v) / 5; let best = 0, at = 0; for (let c = -60; c <= 60; c += 3) { const e = level(x, a, k, hz(v) * 2 ** (c / 1200)); if (e > best) { best = e; at = c; } } const near = [m, ...low].some((o) => o !== v && Math.abs(o - v) < 4); if (len >= 0.16 && !near) { worst = Math.max(worst, Math.abs(at)); sum += Math.abs(at); n++; } if (v !== m && best > top * 1.25) weak++; }
  }
  const long = x.length / SR, ok = worst <= 15 && long > 17 && long < 25; if (!ok) bad++; console.log(`${ok ? 'ok ' : 'BAD'} ${body.padEnd(9)} ${text.padEnd(44)} off by ${(sum / Math.max(1, n)).toFixed(1)} cents on average, ${worst} at most (${n} notes), ${long.toFixed(1)} s${weak ? `, melody under a chord note ${weak} times` : ''}`);
}
console.log(bad ? `${bad} out of tune` : 'all in tune'); process.exit(bad ? 1 : 0);
