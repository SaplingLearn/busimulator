// Makes every sound of the game: node tools/make_sounds.mjs   (npm run sounds; offline, 10 s, needs ffmpeg only to pack them)
//
// tools/sound/effects.mjs and instruments.mjs work them out from noise and sines with fixed seeds, so the same comes out every time. They are
// packed into a few MP3 files (every browser plays those), public/sound/<group>.mp3, one after another, and src/sound-bank.js says where
// each stands. MP3 shifts everything by some milliseconds, more or less by browser: before and after a loop stands more of the same
// loop, before and after everything else silence, so that a shift is never heard.
// --wav <dir> writes each sound as a file of its own, --look prints their numbers.
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, statSync, writeFileSync } from 'node:fs';
import { SR, peakOf, rmsOf } from './sound/dsp.mjs';
import { EFFECTS } from './sound/effects.mjs';
import { FUNNY } from './sound/funny.mjs';
import { INSTRUMENTS } from './sound/instruments.mjs';
import { GROUPS } from './sound/groups.mjs';

const ROOT = new URL('..', import.meta.url).pathname, OUT = `${ROOT}public/sound/`, args = process.argv.slice(2), KBPS = { music: 48 }, GAP = 0.09;
const wavAt = args.includes('--wav') ? args[args.indexOf('--wav') + 1] : null;
function wav(x) { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); for (let i = 0; i < x.length; i++) b.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(x[i] * 32767))), 44 + i * 2); return b; }
/** Without what nobody hears at its end. */
function trimmed(x) { const p = peakOf(x) * 0.004; let n = x.length; while (n > 100 && Math.abs(x[n - 1]) < p) n--; const y = x.slice(0, Math.min(x.length, n + 160)), k = Math.min(400, y.length); for (let i = 0; i < k; i++) y[y.length - 1 - i] *= i / k; return y; }
/** Louder or softer than made, so that all of them stand at like loudness beside each other (measured on dev/sounds.html). */
const BALANCE = { walk_tick: 2.5, walk_wait: 2.5, ui_click: 2.5, clapper: 3, puck: 2.5, ball: 2.5, bike_stand: 1.8, step_brick: 1.4, stamp: 2.2, car_bump: 2.6, egg: 1.6, clank: 1.8, errand_step: 1.7, bike_dock: 1.3, film: 0.45, coffee: 0.6, copier: 0.6, bus_kneel: 0.7, whistle: 0.8, car_start: 0.75, tram_brake: 0.8, organ: 0.9 };
for (const [k, f] of Object.entries(BALANCE)) for (const x of EFFECTS[k].x) { const g = Math.min(f, 0.92 / peakOf(x)); for (let i = 0; i < x.length; i++) x[i] *= g; }
const all = { ...EFFECTS, ...FUNNY, ...INSTRUMENTS }, left = new Set(Object.keys(all)), files = {}, sounds = {};
mkdirSync(OUT, { recursive: true }); if (wavAt) mkdirSync(wavAt, { recursive: true });
for (const [group, names] of Object.entries({ ...GROUPS, funny: Object.keys(FUNNY), music: Object.keys(INSTRUMENTS) })) {
  const parts = [], gap = Math.round(GAP * SR); let at = gap; parts.push(new Float32Array(gap));
  for (const name of names) {
    const e = all[name]; if (!e) throw new Error(`${group}: there is no sound ${name}`); left.delete(name);
    sounds[name] = { g: group, ...(e.loop ? { loop: 1 } : {}), ...(e.note ? { note: e.note } : {}), at: [] };
    e.x.forEach((x0, i) => {
      const x = e.loop ? x0 : trimmed(x0); if (wavAt) writeFileSync(`${wavAt}/${name}${e.x.length > 1 ? `-${i + 1}` : ''}.wav`, wav(x));
      if (args.includes('--look')) console.log(`${name.padEnd(18)} ${(x.length / SR).toFixed(2)} s  peak ${peakOf(x).toFixed(2)}  rms ${(20 * Math.log10(rmsOf(x))).toFixed(1)} dB`);
      if (e.loop) { const a = x.slice(-gap), z = x.slice(0, gap); parts.push(a); at += gap; sounds[name].at.push([+(at / SR).toFixed(4), +(x.length / SR).toFixed(5)]); parts.push(x, z); at += x.length + gap; } else { sounds[name].at.push([+(at / SR).toFixed(4), +(x.length / SR).toFixed(4)]); parts.push(x); at += x.length; }
      parts.push(new Float32Array(gap)); at += gap;
    });
  }
  const pcm = new Float32Array(at); let o = 0; for (const p of parts) { pcm.set(p, o); o += p.length; }
  const file = `${OUT}${group}.mp3`, r = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', '-', '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', `${KBPS[group] ?? 48}k`, '-fflags', '+bitexact', '-flags:a', '+bitexact', file], { input: wav(pcm) });
  if (r.status) throw new Error(String(r.stderr || r.error));
  files[group] = { seconds: +(at / SR).toFixed(2), bytes: statSync(file).size, v: createHash('sha1').update(wav(pcm)).digest('hex').slice(0, 8) };
}
if (left.size) throw new Error(`in no group: ${[...left].join(', ')}`);
writeFileSync(`${ROOT}src/sound-bank.js`, `// Written by tools/make_sounds.mjs (npm run sounds): where each sound stands in public/sound/<g>.mp3.
// at: [from, how long] in seconds for each of its variants; loop: it joins its own beginning; note: the key it was made at (MIDI).
export const FILES = ${JSON.stringify(files)};
export const BANK = {\n${Object.entries(sounds).map(([k, v]) => `  ${k}: ${JSON.stringify(v)},`).join('\n')}\n};\n`);
for (const [k, f] of Object.entries(files)) console.log(`${k.padEnd(8)} ${f.seconds.toFixed(1).padStart(6)} s ${(f.bytes / 1e6).toFixed(2)} MB, ${(f.seconds * SR * 4 / 1e6).toFixed(1)} MB unpacked`);
