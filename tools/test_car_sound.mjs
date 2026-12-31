// The cars as one hears them, without hearing them: node tools/test_car_sound.mjs [body ...]
// Are all files there and as long as they say; does every car's voice run by itself, as it must in the sound thread; is it equally loud, never too loud,
// its tyres its own; and does the key do what it should: once the horn, twice the tune.
import { spawnSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { HELD, LEAST, SECONDS, VERSION } from '../src/car-clips.js';
import { carPace, createMotor } from '../src/car-pace.js';
import { LEVEL, createCarSound, needs, threadText } from '../src/car-sound.js';
import { TYRES, VOICES, voiceOf } from '../src/car-voices.js';
import { MODELS } from '../src/car-models.js';
import { rubber } from '../src/sound-rules.js';

let bad = 0; const check = (ok, what, more = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${more ? `: ${more}` : ''}`); if (!ok) bad++; }, DIR = new URL('../public/sound/cars/', import.meta.url).pathname, SR = 32000, dB = (v) => 20 * Math.log10(v + 1e-9);
const decode = (n) => { const r = spawnSync('ffmpeg', ['-v', 'error', '-i', `${DIR}${n}.mp3`, '-f', 'f32le', '-ac', '1', '-ar', `${SR}`, '-'], { maxBuffer: 1 << 28 }); if (r.status) throw new Error(`${n}: ${r.stderr}`); return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length & ~3))); };
const only = process.argv.slice(2), bodies = Object.keys(VOICES).filter((b) => !only.length || only.includes(b));

console.log('the files');
{ const there = readdirSync(DIR), L = Object.keys(VOICES), lack = [...L.flatMap((b) => [`${b}-e`, `${b}-t`]), 'bike-ahooga', ...new Set(L.flatMap((b) => needs(VOICES[b].engine)))].filter((n) => !there.includes(`${n}.mp3`) || !(SECONDS[n] > 0.2)); check(!lack.length, 'every horn, tune and recording is there', lack.join(', ') || `${there.length}, version ${VERSION}`);
  check(Object.keys(MODELS).every((b) => voiceOf(b)), 'every model has a voice'); const long = L.filter((b) => !(SECONDS[`${b}-t`] > 14 && SECONDS[`${b}-t`] < 26)); check(!long.length, 'the tunes last about 20 s', long.map((b) => `${b} ${SECONDS[`${b}-t`]}`).join(', '));
  const size = (n) => statSync(`${DIR}${n}.mp3`).size / 1e3, all = L.map((b) => needs(VOICES[b].engine).reduce((a, n) => a + size(n), size(`${b}-e`))); check(Math.max(...all) < 750, 'and none makes one wait long (its tune comes after the rest)', `${Math.min(...all).toFixed(0)} to ${Math.max(...all).toFixed(0)} KB a car`);
  const same = new Map(); let twins = ''; for (const b of L) { const k = JSON.stringify([TYRES[b].takes, TYRES[b].pitch / Math.sqrt(VOICES[b].engine.weight)]); if (same.has(k)) twins += `${b} = ${same.get(k)} `; same.set(k, b); } check(!twins && L.every((b) => TYRES[b]), 'every model has tyres of its own to hear', twins); }

console.log('the voices, in a thread of their own');
{ let Thread = null; new Function('AudioWorkletProcessor', 'registerProcessor', 'sampleRate', threadText())(class { constructor() { this.port = {}; } }, (_, c) => { Thread = c; }, SR); const T = JSON.parse(readFileSync(`${DIR}tracks.json`, 'utf8')), had = {}, rec = (n) => (had[n] ??= { x: decode(n), sr: SR, ...(T[n] ?? {}) }), out = [], R = { slip: 0, side: 0, spin: 0 };
  const loud = (y, a, b) => { let q = 0, e = 0; const k = Math.exp((-2 * Math.PI * 350) / SR), i0 = Math.round(a * SR), i1 = Math.round(b * SR); for (let i = i0; i < i1; i++) { e = k * e + (1 - k) * y[i]; q += (y[i] - 0.75 * e) ** 2; } return dB(Math.sqrt(q / (i1 - i0))); };
  for (const b of bodies) {
    const P = new Thread(), say = (d) => P.port.onmessage({ data: d }), spec = voiceOf(b).engine, M = createMotor(), y = new Float32Array(SR * 11); M.on(carPace(b)); say({ bank: Object.fromEntries(needs(spec).map((n) => [n, rec(n)])) }); say({ spec, seed: 5, on: false }); say({ key: true }); let v = 0, peak = 0, wrong = 0, slow = 8.2, brakes = false; // (a bus is not fast yet by then: all brake from 12 m/s at least)
    const t0 = performance.now();
    for (let i = 0; i + 128 <= y.length; i += 128) { const t = i / SR, d = 128 / SR; let gas = 0, brake = 0; if (t > 3 && t < 7.5) { gas = 1; v = M.step(d, v, true, true, 0); } else if (t >= 7.5 && v > 0) { if (!brakes) { brakes = true; v = Math.max(v, 12); } brake = 1; v = Math.max(0, v - 9 * d); if (v < 3.5) slow = Math.min(slow, t); M.idle(d, v); } else M.idle(d, v); say({ revs: M.revs, load: M.load, v, ...rubber(v, 0, { gas, brake, hard: true }, 1, R), air: 0, thrust: 0 }); if (!P.process([], [[y.subarray(i, i + 128)]])) wrong++; }
    for (const s of y) { if (s !== s) wrong++; peak = Math.max(peak, Math.abs(s)); } out.push({ b, idle: loud(y, 2.1, 2.9), pull: loud(y, 4.5, 7.4), cry: loud(y, 7.6, Math.max(7.8, slow)), peak, wrong, cpu: (performance.now() - t0) / 110 });
  }
  const span = (k) => `${Math.min(...out.map((o) => o[k])).toFixed(0)} to ${Math.max(...out.map((o) => o[k])).toFixed(0)}`, list = (f) => out.filter(f).map((o) => `${o.b} ${o.idle.toFixed(0)}/${o.pull.toFixed(0)}/${o.cry.toFixed(0)} ${o.peak.toFixed(2)}`).join(', ');
  check(out.every((o) => !o.wrong), 'every one runs with nothing from outside', list((o) => o.wrong)); check(out.every((o) => o.peak < 0.95), 'none over the edge', list((o) => o.peak >= 0.95) || `at most ${Math.max(...out.map((o) => o.peak)).toFixed(2)}`); check(out.every((o) => o.idle > -46 && o.pull > o.idle + 4), `standing ${span('idle')} dB, pulling ${span('pull')} dB`, list((o) => !(o.idle > -46 && o.pull > o.idle + 4)));
  check(Math.max(...out.map((o) => o.pull)) - Math.min(...out.map((o) => o.pull)) < 9, 'about equally loud when they pull'); check(out.every((o) => o.cry > -30), `standing wheels cry (${span('cry')} dB)`, list((o) => o.cry <= -30)); check(Math.max(...out.map((o) => o.cpu)) < 8, `at most ${Math.max(...out.map((o) => o.cpu)).toFixed(1)} % of a processor`); }

console.log('the key');
{ let T = 100; const log = [], tick = () => new Promise((r) => setTimeout(r)); const param = () => ({ value: 1, setValueAtTime() {}, setTargetAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }), node = (o = {}) => ({ gain: param(), frequency: param(), delayTime: param(), pan: param(), playbackRate: param(), connect: (x) => x, disconnect() {}, ...o });
  const C = { get currentTime() { return T; }, sampleRate: SR, createGain: () => node(), createDelay: () => node(), createBiquadFilter: () => node(), createStereoPanner: () => node(), createBufferSource: () => { const s = node({ start() { log.push(`+${s.buffer.n}`); }, stop() { log.push(`-${s.buffer.n}`); } }); return s; }, decodeAudioData: async (n) => ({ n, sampleRate: SR, getChannelData: () => new Float32Array(9) }) };
  const K = createCarSound({ context: C, to: node(), load: async (u) => (/json/.test(u) ? {} : /cars\/([\w-]+)/.exec(u)[1]) }), go = async (s) => { for (let k = 0; k < s * 20; k++) { T += 0.05; K.update(); } await tick(); }, got = () => log.splice(0).join(' ');
  K.horn(true); await tick(); check(!got(), 'nobody has a horn without a car'); K.take('suvA', 7); await tick(); await tick();
  K.horn(true); await tick(); await go(1); check(got() === '+suvA-e' && K.playing, 'pressed: the horn, and it goes on'); K.horn(false); await go(0.3); check(got() === '-suvA-e' && !K.playing, 'let go: it ends');
  await go(1); K.horn(true); K.horn(false); T += 0.15; const what = K.horn(true); K.horn(false); await tick(); await go(1); check(what === 'tune' && K.tune && got().endsWith('+suvA-t'), 'twice quickly: its tune, which plays by itself'); await go(25); check(!K.tune && !K.playing, 'and comes to its end'); got();
  K.horn(true); K.horn(false); T += 0.6; check(K.horn(true) === 'horn', 'twice slowly is two times the horn'); K.horn(false); await go(1); got(); K.horn(true); K.horn(false); T += 0.1; K.horn(true); K.horn(false); await tick(); await go(2); got(); K.leave(); check(/-suvA-t/.test(got()) && !K.tune, 'who gets out takes the tune along'); await go(6);
  K.take('wagonO', 3); await tick(); await tick(); K.horn(true); K.horn(false); await tick(); await go(LEAST['wagonO-e'] - 1); check(K.playing === 'wagonO-e', 'the organ builds up its chord even for a short press'); await go(2); check(!K.playing, 'and then ends'); got(); check(HELD.size > 20, `${HELD.size} horns can be held`);
  K.bell(); T += 0.2; const two = K.bell(); await tick(); await tick(); check(two && got().includes('+bike-ahooga'), 'the bike: twice quickly, the ahooga'); K.honk('articF', 0.5); await tick(); check(got().startsWith('+articR-e'), 'others honk with their own'); check(!K.on || !K.ready, 'a browser that can do none of it keeps the older motor'); void LEVEL; }
console.log(bad ? `car sound: ${bad} FAILED` : 'car sound: all good'); process.exit(bad ? 1 : 0);
