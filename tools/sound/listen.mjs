#!/usr/bin/env node
// What one hears at a place, worked out and measured layer by layer, in the world as the game builds it: with its people, cars, trams, happenings.
// Nothing is played.   node tools/sound/listen.mjs [--at x,z] [--seconds 240] [--hour 10] [--day 3] [--wet 0] [--seed 1] [--mp3 file] [--from 60]
//        [--go stand,walk,fly,fast]
// Without --at: Marsh Plaza, where a new game starts. For each layer: LUFS, its swing (dB between the quiet and the loud tenth of the seconds), the
// strongest period in its loudness with how sure it is (1: exactly so again and again), and how noise-like it is (1: white noise). Needs ffmpeg.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { playStart } from '../bake_world.mjs';
import { BANK, FILES } from '../../src/sound-bank.js';
import { createSound } from '../../src/sound.js';
import { KIND } from '../../src/obstacles.js';
import { fogAt, wetAt } from '../../src/weather.js';
import { BLOCK, RATE, dB, flatness, offline, period } from './offline.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; }, num = (k, d) => Number(arg(k, d));
const PEOPLE = /^(syl_|talk|laugh|giggle|murmur|cheer|sneeze|bless|hiccup|yawn|hum_tune|oof|huff|gasp|oooh|yelp|scream|sigh|yay|whoa|bored|snort)/; // (also written by themselves, beside the --mp3)
const SECONDS = num('seconds', 240), PUB = new URL('../../public/', import.meta.url).pathname, STEP = (12 * BLOCK) / RATE;
const groups = Object.fromEntries(Object.keys(FILES).map((g) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', `${PUB}sound/${g}.mp3`, '-ac', '1', '-ar', `${RATE}`, '-f', 'f32le', '-'], { maxBuffer: 1 << 28 }); return [g, new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + r.stdout.length))]; }));
let seed = num('seed', 1); const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

const ctx = await playStart(() => {}), S = ctx.systems, { clock } = ctx, spawn = ctx.collision.spawn, [x, z] = arg('at', `${spawn.x},${spawn.z}`).split(',').map(Number);
const GO = { stand: [0, 0], walk: [1.4, 0], run: [4, 0], fly: [9, 18], fast: [42, 45] }, HOUR = num('hour', 10); // m/s, m up
clock.day = num('day', 3); clock.night = HOUR > 6.5 && HOUR < 19 ? 0 : 1; clock.rate = 1 / 60; ctx.weather = { get wet() { return arg('wet') ? num('wet') : wetAt(clock.hours); }, get fog() { return fogAt(clock.hours); } };
const ground = ctx.decks?.groundY(x, z) ?? 0, p = { x, y: ground, z }, real = globalThis.fetch; let v = 0, up = 0, far = 0, was = 0;
globalThis.fetch = async (u) => { const m = /sound\/(\w+)\.mp3/.exec(u); return m ? { ok: true, arrayBuffer: async () => m[1] } : real(u); };
ctx.player = { position: p, cameraYaw: spawn.yaw ?? 0, get speed() { return v; }, rideState: 0, get flying() { return up > 3; }, get flyingFast() { return v > 25; }, car: null, bikePace: null, pushing: false, character: { phase: -1 }, groundAt: () => ground, setInteract() {} };
/** On foot to and fro over the plaza, in the air round it. */
function step1(dt) { far += v * dt; ctx.player.character.phase = v && up < 3 ? (far / 1.5) % 1 : -1; if (up > 3) { const r = v * 3, a = far / r; p.x = x + r * Math.sin(a); p.z = z + r * (1 - Math.cos(a)); p.y = ground + up; } else { p.x = x + Math.abs(((far + 15) % 60) - 30) - 15; p.z = z; p.y = ground; } ctx.focus.set(p.x, 0, p.z); ctx.camera.position.set(p.x, p.y + 2, p.z + 4); ctx.camera.updateMatrixWorld(); }
const world = (dt) => { step1(dt); clock.seconds += dt; clock.hours += dt * clock.rate; ctx.obstacles.swap(); if (up < 3) ctx.obstacles.addCircle(p.x, p.z, 0.35, 0, 0, KIND.player, p.y); S.signals?.update(clock.seconds); ctx.transit?.update(clock.seconds, ctx); S.traffic?.update(dt, ctx); S.happenings?.update(dt, ctx); S.people?.update(dt, ctx); };

// K weighting (ITU-R BS.1770) at 32 kHz
const shelf = (() => { const A = 10 ** (3.99984 / 40), w = (2 * Math.PI * 1681.97) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * 0.7071752), q = 2 * Math.sqrt(A) * al, a0 = A + 1 - (A - 1) * c + q; return [(A * (A + 1 + (A - 1) * c + q)) / a0, (-2 * A * (A - 1 + (A + 1) * c)) / a0, (A * (A + 1 + (A - 1) * c - q)) / a0, (2 * (A - 1 - (A + 1) * c)) / a0, (A + 1 - (A - 1) * c - q) / a0]; })();
const high = (() => { const w = (2 * Math.PI * 38.135) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * 0.5003270), a0 = 1 + al; return [(1 + c) / 2 / a0, -(1 + c) / a0, (1 + c) / 2 / a0, (-2 * c) / a0, (1 - al) / a0]; })();
const kSum = (x, m) => { let s = 0; for (let i = 0; i < x.length; i++) { let v = x[i]; for (let f = 0; f < 2; f++) { const k = f ? high : shelf, o = f * 4, y = k[0] * v + k[1] * m[o] + k[2] * m[o + 1] - k[3] * m[o + 2] - k[4] * m[o + 3]; m[o + 1] = m[o]; m[o] = v; m[o + 3] = m[o + 2]; m[o + 2] = y; v = y; } s += v * v; } return s; };

async function hear(go, SECONDS) {
[v, up] = GO[go]; far = 0; seed = num('seed', 1); clock.hours = HOUR; clock.seconds = 400; for (let i = 0; i < 400; i++) world(0.05); // the streets fill
const C = offline({ groups, bank: BANK }), settings = { mute: false, music: num('music', 0.35), effects: num('effects', 0.6), on() {} }, sound = createSound(ctx, { systems: S, settings, context: C, doc: null, base: '/', random });
for (const g of Object.keys(FILES)) await sound.engine.ready(g);
const STEPS = Math.round(SECONDS / STEP), L = new Map(), mix = new Float32Array(STEPS * 12 * BLOCK * 2), folk = new Float32Array(mix.length), PART = RATE * 16; let at = 0, step = 0;
const layer = (k) => { let l = L.get(k); if (!l) L.set(k, (l = { p: new Float64Array(STEPS), mem: [new Float64Array(8), new Float64Array(8)], x: new Float32Array(PART), n: 0 })); return l; }, all = layer('ALL'), both = [new Float32Array(BLOCK), new Float32Array(BLOCK)];
const t0 = performance.now();
for (; step < STEPS; step++) {
  world(STEP / 2); world(STEP / 2); sound.update(STEP);
  C.run(STEP, (stems) => {
    both[0].fill(0); both[1].fill(0);
    for (const [k, [l, r]] of stems) { const o = layer(k); if (PEOPLE.test(k)) for (let i = 0; i < BLOCK; i++) { folk[at + i * 2] += l[i]; folk[at + i * 2 + 1] += r[i]; } o.p[step] += (kSum(l, o.mem[0]) + kSum(r, o.mem[1])) / (12 * BLOCK); for (let i = 0; i < BLOCK; i++) { both[0][i] += l[i]; both[1][i] += r[i]; if (o.n < PART && (l[i] || r[i])) o.x[o.n++] = l[i] + r[i]; } }
    all.p[step] += (kSum(both[0], all.mem[0]) + kSum(both[1], all.mem[1])) / (12 * BLOCK); for (let i = 0; i < BLOCK; i++) { mix[at++] = both[0][i]; mix[at++] = both[1][i]; if (all.n < PART) all.x[all.n++] = both[0][i] + both[1][i]; }
  });
  if (step % 20 === 0) await new Promise((r) => setImmediate(r));
}
if (sound.failed) throw new Error('the sound failed');
const mean = (p) => { let s = 0; for (const v of p) s += v; return s / p.length; }, whole = mean(all.p), rows = [];
for (const [k, o] of L) { const m = mean(o.p), sec = []; for (let i = 0; i + 10 <= STEPS; i += 10) sec.push(mean(o.p.subarray(i, i + 10))); sec.sort((a, b) => a - b); const [T, sure] = period(o.p.map((v) => Math.sqrt(v)), STEP), on = o.p.filter((v) => v > 1e-8).length / STEPS;
  rows.push([k, dB(m) - 0.69, (100 * m) / whole, on * 100, dB(sec[Math.floor(sec.length * 0.9)]) - dB(sec[Math.floor(sec.length * 0.1)]), T, sure, flatness(o.x.subarray(0, o.n))]); }
rows.sort((a, b) => b[1] - a[1]);
console.log(`\n${go} at ${x.toFixed(0)}, ${z.toFixed(0)}, ${SECONDS} s from ${HOUR}:00, wet ${ctx.weather.wet} (${((performance.now() - t0) / 1000).toFixed(0)} s to work out)\nlayer           LUFS  of the whole  heard  swing dB  period s (sure)  noise`);
for (const r of rows) if (r[2] > 0.02) console.log(`${r[0].padEnd(14)} ${r[1].toFixed(1).padStart(6)} ${r[2].toFixed(1).padStart(8)} % ${r[3].toFixed(0).padStart(7)} % ${Math.min(99, r[4]).toFixed(1).padStart(7)} ${r[5].toFixed(1).padStart(9)} (${r[6].toFixed(2)}) ${r[7].toFixed(3).padStart(8)}`);
console.log('happenings:', S.happenings?.active?.filter((e) => e.on).map((e) => `${e.ev.id} ${Math.hypot(e.ev.at.x - x, e.ev.at.z - z).toFixed(0)} m`).join(', '));
if (arg('mp3') && go === GOES[0]) for (const [x, file, long] of [[mix, arg('mp3'), num('long', 60)], [folk, arg('mp3').replace(/\.mp3$/, '-people.mp3'), 30]]) { const from = Math.round(num('from', 60) * RATE) * 2, part = x.subarray(from, from + long * RATE * 2); let top = 0; for (const v of part) top = Math.max(top, Math.abs(v)); const r = spawnSync('ffmpeg', ['-y', '-v', 'error', '-f', 'f32le', '-ar', `${RATE}`, '-ac', '2', '-i', '-', '-b:a', '160k', file], { input: Buffer.from(part.buffer, part.byteOffset, part.byteLength) }); if (r.status) throw new Error(`${r.stderr}`); console.log(`${file}: peak ${dB(top * top).toFixed(1)} dB`); }
}
const GOES = arg('go', 'stand').split(','); for (const g of GOES) await hear(g, g === GOES[0] ? SECONDS : Math.min(SECONDS, 48));
fs.writeSync(1, ''); process.exit(0);
