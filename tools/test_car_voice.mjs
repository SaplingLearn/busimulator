#!/usr/bin/env node
// The sound of the car one drives (src/car-voice.js, src/car-sound.js), without a browser: in long fast slides, burnouts and with every key at random it
// goes on and every sample is a number. One that is not silences all the sounds of the game, not just the car's (1 January 2027: a squeal read past its end).
// The recordings are stood in for by noise of their real lengths: what is checked is the playing, not the sound.   node tools/test_car_voice.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { needs, threadText } from '../src/car-sound.js';
import { makeCarVoice } from '../src/car-voice.js';
import { VOICES, voiceOf } from '../src/car-voices.js';

const tracks = JSON.parse(fs.readFileSync(new URL('../public/sound/cars/tracks.json', import.meta.url))), SR = 8000, SRC = 4000; // (slow rates: the same ways through the code, a tenth of the time)
let r = 1; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647;
const bank = {};
for (const body of Object.keys(VOICES)) for (const n of needs(voiceOf(body).engine)) bank[n] ??= noise(n);
function noise(n) { const T = tracks[n] ?? {}, s = T.f ? T.f.length * T.hop : 1.1 + rnd() * 2, x = new Float32Array(Math.round(s * SRC)); for (let i = 0; i < x.length; i++) x[i] = (rnd() - 0.5) * 0.3; return { x, sr: SRC, ...T }; }
const b = new Float32Array(Math.round(SR / 60));
function play(body, seed, seconds, how) {
  const V = makeCarVoice(SR, voiceOf(body).engine, seed, bank); V.start(); let quiet = 0, most = 0;
  for (let t = 0; t < seconds; t += 1 / 60) {
    V.set(how(t)); V.fill(b); let q = 0; for (const v of b) q += v * v;
    assert.ok(Number.isFinite(q), `${body}, seed ${seed}: not a number after ${t.toFixed(1)} s`); if (t > 2) { quiet = q / b.length < 1e-6 ? quiet + 1 / 60 : 0; most = Math.max(most, quiet); }
  }
  assert.ok(most < 0.25, `${body}, seed ${seed}: silent for ${most.toFixed(2)} s`);
}
for (const body of Object.keys(VOICES)) {
  play(body, 3, 30, () => ({ revs: 110, load: 1, v: 24, slip: 0, side: 1, spin: 0.3 }));                // a slide without an end, fast
  play(body, 4, 15, () => ({ revs: 148, load: 1, v: 0.35, slip: 0, side: 0, spin: 1 }));                // a burnout
  let at = 0, now = {}; play(body, 5, 30, (t) => { if (t > at) { at = t + rnd(); now = { revs: 26 + rnd() * 130, load: rnd(), v: rnd() * 30 - 2, slip: rnd() < 0.3 ? rnd() : 0, side: rnd() < 0.5 ? rnd() : 0, spin: rnd() < 0.5 ? rnd() : 0 }; } return now; });
}
// the sound thread: a voice that broke all the same is made anew, and nothing but numbers gets out
{
  let Car; const was = { A: globalThis.AudioWorkletProcessor, r: globalThis.registerProcessor, s: globalThis.sampleRate };
  globalThis.AudioWorkletProcessor = class { port = {}; }; globalThis.registerProcessor = (_, c) => { Car = c; }; globalThis.sampleRate = SR; (0, eval)(threadText());
  const P = new Car(), say = (data) => P.port.onmessage({ data }), o = new Float32Array(128); say({ bank }); say({ spec: voiceOf('sedanA').engine, seed: 2, on: true }); let loud = 0;
  for (let i = 0; i < 600; i++) { say({ revs: i === 200 ? NaN : 90, load: 1, v: 10, slip: 0, side: 0, spin: 0 }); P.process([], [[o]]); let q = 0; for (const v of o) q += v * v; assert.ok(Number.isFinite(q), `the sound thread lets a broken sample out (${i})`); if (i > 500) loud = Math.max(loud, q); }
  assert.ok(loud > 1e-3, 'after a broken sample the car is heard again'); globalThis.AudioWorkletProcessor = was.A; globalThis.registerProcessor = was.r; globalThis.sampleRate = was.s;
}
console.log(`car voice: ${Object.keys(VOICES).length} cars, 75 s each, sliding, spinning, at random: no gap, every sample a number`);
