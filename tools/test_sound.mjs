// What one hears, without hearing it: the tables against the game's lists, the limits, mute and what is remembered, and a walk, a flight, a ride
// and a street on a made-up AudioContext.  node --expose-gc tools/test_sound.mjs     (docs/sound.md)
import { readFileSync } from 'node:fs';
import { BANK, FILES } from '../src/sound-bank.js';
import * as R from '../src/sound-rules.js';
import { createEngine } from '../src/sound-engine.js';
import { createMusic } from '../src/sound-music.js';
import { createSoundSettings } from '../src/sound-settings.js';
import { JUST_SO, GAP, MOODS, MOST, REACTIONS, SPOKEN, createFunny, gibberish, moodOf, voiceOf } from '../src/sound-funny.js';
import { createSound } from '../src/sound.js';
import { cue } from '../src/sound-cue.js';
import { LAYERS, levels } from '../src/music-score.js';
import { KIND } from '../src/obstacles.js';
import { EVENTS } from '../src/happenings/all.js';
import { ERRANDS } from '../src/errands/all.js';
import { KINDS } from '../src/passport.js';
import { ROWS, SYSTEMS } from './sound/rows.mjs';
import { dB, period } from './sound/offline.mjs';
import { NOISES, STEP, beat, plaza, sum } from './sound/plaza.mjs';
<<<<<<< HEAD
=======
import { EFFECTS } from './sound/effects.mjs';
import { RIDE, ride } from './sound/trips.mjs';
>>>>>>> 7bb2eada

let failures = 0; const check = (ok, label) => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}`); if (!ok) failures++; };
const src = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8'), has = (s) => !!BANK[s];

console.log('the tables');
const lost = ROWS.filter((r) => !src(r[4]).includes(r[5])).map((r) => r[1]); check(!lost.length, `every row's hook is in the code ${lost}`);
const none = ROWS.flatMap((r) => r[3].split(' ').filter((s) => s && !has(s))); check(!none.length, `every sound of the table exists ${none}`);
const told = new Set(ROWS.flatMap((r) => r[3].split(' '))), idle = Object.keys(BANK).filter((s) => BANK[s].g !== 'music' && !told.has(s)); check(!idle.length, `every sound has its row ${idle}`);
const sys = new Set([...`${src('src/main.js')}${src('src/world-start.js')}`.matchAll(/systems\.([a-zA-Z]+)|yield \['([a-zA-Z]+)'/g)].map((m) => m[1] ?? m[2])); sys.delete('dayNight'); sys.delete('culling');
const areas = new Set(ROWS.map((r) => r[0])), odd = [...sys].filter((s) => !SYSTEMS[s] || (SYSTEMS[s][0] !== '-' && !areas.has(SYSTEMS[s]))); check(!odd.length, `every system of the game's loop has a row or a reason ${odd}`);
const ev = EVENTS.filter((e) => { const h = R.HAPPENING[e.id]; return !h || !(h.silent || h.timed || h.hold?.length || h.hits?.length || h.voices); }).map((e) => e.id); check(!ev.length, `every happening sounds or says why not ${ev}`);
const er = ERRANDS.filter((e) => !has(R.ERRAND[e.id])).map((e) => e.id); check(!er.length, `every errand has its sound ${er}`);
check(KINDS.every((k) => has(R.STAMP[k.id ?? k])), 'every kind of stamp has its sound');
const bad = [...Object.values(R.HAPPENING).flatMap((h) => [...(h.hold ?? []), ...(h.hits ?? [])].map((x) => x[0])), ...R.ROOMS.flatMap((r) => [r[1], ...r[3].map((x) => x[0])]), ...R.MACHINES.map((m) => m[1]), ...Object.values(R.DOORS).flat(), ...Object.values(JUST_SO).map((f) => f.sound), ...Object.values(REACTIONS).map((f) => f.sound), ...Object.values(SPOKEN), ...Object.values(R.WORDS).map((p) => p[0]), ...R.GROUNDS.map((g) => `step_${g}`)].filter((s) => !has(s)); check(!bad.length, `nothing asks for a sound that is not there ${bad}`);
const leaves = new Set([...src('tools/interiors/_doors.py').matchAll(/style == "([a-z]+)"/g)].map((m) => m[1])); check(leaves.size > 3 && [...leaves].every((k) => R.LEAVES.includes(k)), `every kind of door leaf is known (${[...leaves]})`);

console.log('the rules');
check(R.floorOf('row_carpet_red') === 'carpet' && R.floorOf('maple_strip') === 'wood' && R.floorOf('row_slab') === 'pave' && R.floorOf('tile_grey') === 'tile' && R.floorOf('rubber_black') === 'soft', 'floors by their material');
check(R.near(1, 3, 30) === 1 && R.near(30, 3, 30) === 0 && R.near(6, 3, 30) > R.near(12, 3, 30), 'near is louder than far, and far enough is nothing');
check(R.doppler(20) > 1.03 && R.doppler(-20) < 0.97, 'what comes sounds higher than what goes');
{ let s = 3; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, W = R.createWind(rnd), c = [], tops = []; let was = 0, rising = false; for (let i = 0; i < 36000; i++) { const v = W.update(0.1, 0, 0); c.push(v); if (v > was) rising = true; else if (v < was && rising) { rising = false; if (v > 0.2) tops.push(i / 10); } was = v; }
  const gaps = tops.slice(1).map((t, i) => t - tops[i]), mean = gaps.reduce((a, b) => a + b, 0) / gaps.length, odd = Math.sqrt(gaps.reduce((a, b) => a + (b - mean) ** 2, 0) / gaps.length) / mean; c.sort((a, b) => a - b);
  check(gaps.length > 15 && Math.min(...gaps) > 40 && odd > 0.25, `a calm hour: ${tops.length} gusts, ${Math.min(...gaps).toFixed(0)} to ${Math.max(...gaps).toFixed(0)} s apart, no two gaps alike (${odd.toFixed(2)})`); check(R.breeze(c[18000], 0, 0, 0) < 0.21 / 8 && R.breeze(c[35900], 0, 0, 0) < 0.21 / 2.8, 'and it is far under what it was (0.21): 18 dB most of the time, 9 in the strongest gust');
  const w = R.createWind(rnd), air = R.createWind(rnd); let a = 0, b = 0; for (let i = 0; i < 6000; i++) { a += w.update(0.1, R.windy(1), 0); b += air.update(0.1, 0, 1); } check(a / 6000 > c[18000] * 2 && b > a, 'more in the wet, more still in the air'); }
const V = {}; check(R.vehicle(KIND.car, 2.3, 10, 0, 1, V).name === 'tyre_dry' && R.vehicle(KIND.car, 2.3, 10, 1, 1, V).name === 'tyre_wet' && R.vehicle(KIND.bus, 6, 0, 0, 1, V).name === 'diesel_idle', 'cars and buses by speed and ground');
let up = true; for (let v = 1; v < 50; v++) up &&= R.rush(v, 30) >= R.rush(v - 1, 30); check(up && R.rush(45, 100) <= 1.1 && R.rush(45, 100) > 2.5 * R.breeze(1, 0, 0, 0), `flying fast is far windier than standing (${R.rush(45, 100).toFixed(2)} to ${R.breeze(1, 0, 0, 0).toFixed(2)})`);
check(R.breeze(1, 0, 1, 1) > 1.5 * R.breeze(1, 0, 0, 0) && R.breeze(1, 25, 0, 0) > 1.5 * R.breeze(1, 0, 0, 0) && R.breeze(1.8, 0, 0, 0) > R.breeze(0.2, 0, 0, 0), 'windier on the bridge, on a roof, in a gust');
check(R.birdsEvery(12, 1, 1) === Infinity && R.birdsEvery(6, 0, 1) < R.birdsEvery(13, 0, 1), 'birds: most at dawn, none at night');

console.log('what is remembered');
const mem = new Map(), store = { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, v) }, keys = []; const set = createSoundSettings({ store, doc: null, target: { addEventListener: (_, f) => keys.push(f) } });
check(set.music === R.DEFAULT.music && set.effects === R.DEFAULT.effects && !set.mute, 'the first time: music low, effects moderate'); set.set('music', 0.8); keys[0]({ code: 'KeyX', target: {} });
const twice = createSoundSettings({ store, doc: null, target: {} }); check(twice.music === 0.8 && twice.mute, 'the slider and X are kept'); keys[0]({ code: 'KeyX', target: { tagName: 'INPUT', type: 'text' } }); check(set.mute, 'not while writing in a field'); keys[0]({ code: 'KeyX', target: {} }); check(!set.mute, 'X again: sound');
check(R.read({ getItem: () => '{"music":7,"effects":"x"}' }).music === R.DEFAULT.music && R.read({ getItem() { throw new Error(); } }).effects === R.DEFAULT.effects, 'nonsense or no storage: the default');

// ---- an AudioContext that only counts --------------------------------------------------------------------------------------------------
let made = 0, started = [], T = 0; const param = (v = 0) => ({ value: v, setTargetAtTime(x) { if (!Number.isFinite(x)) throw new Error('not a number'); this.value = x; }, setValueAtTime(x) { if (!Number.isFinite(x)) throw new Error('not a number'); this.value = x; }, linearRampToValueAtTime(x) { this.value = x; }, cancelScheduledValues() {} });
const node = () => { made++; return { connect() {}, disconnect() {}, gain: param(1), pan: param(), frequency: param(), Q: param(), threshold: param(), knee: param(), ratio: param(), attack: param(), release: param(), reduction: 0 }; };
const fake = () => ({ get currentTime() { return T; }, sampleRate: 32000, state: 'running', destination: {}, createGain: node, createStereoPanner: node, createBiquadFilter: node, createDynamicsCompressor: node, decodeAudioData: async (b) => b, suspend: async () => {}, resume: async () => {},
  createBufferSource() { const s = { ...node(), playbackRate: param(1), start(t, o) { s.at = o; started.push(s); }, stop() {} }; return s; } });
const nameOf = (s) => { for (const [k, b] of Object.entries(BANK)) if (b.g === s.buffer?.g) for (const [from, long] of b.at) if (s.at >= from - 1e-6 && s.at < from + long) return k; return '?'; };
const wait = () => new Promise((r) => setTimeout(r, 0));

console.log('voices');
{ const E = createEngine({ context: fake(), load: async (u) => ({ g: /sound\/(\w+)\.mp3/.exec(u)[1] }) }); for (const g of Object.keys(FILES)) await E.ready(g); await wait(); const nodes = made;
  for (let k = 0; k < 400; k++) { T += 0.1; E.begin(); for (let i = 0; i < 40; i++) E.want(`c${i}`, i % 2 ? 'tyre_dry' : 'car_idle', 0.1 + ((i * 7 + k) % 40) / 50, 1, 0, 9000); E.end(); for (let i = 0; i < 5; i++) E.hit('step_pave', 0.3); if (E.count > R.LIMIT.holds + R.LIMIT.hits) { failures++; break; } }
  check(E.count <= R.LIMIT.holds + R.LIMIT.hits, `never more than ${R.LIMIT.holds} + ${R.LIMIT.hits} (${E.count} at the end)`); check(R.LIMIT.holds + R.LIMIT.hits + R.LIMIT.music <= 26, 'with the music 26 at most'); check(made - nodes === started.length, 'only sources are made while it runs');
  const F = createEngine({ context: fake(), load: async () => { throw new Error('no file'); } }); F.need('street'); await wait(); await wait(); check(F.hit('car_open', 1) === false, 'a file that is missing is only not heard');
}
console.log('music');
{ const E = createEngine({ context: fake(), load: async (u) => ({ g: /sound\/(\w+)\.mp3/.exec(u)[1] }) }); await E.ready('music'); const M = createMusic(E, { start: 0 }), w = { hours: 8, wet: 0, mist: 0, gust: 1, air: 0, inside: false }; let quiet = 0, worst = 0, most = 0; for (let t = 0; t < 1200; t++) { T += 0.5; w.hours = 6 + t / 60; const n = M.played; M.update(w); quiet = M.voices ? 0 : quiet + 0.5; worst = Math.max(worst, quiet); most = Math.max(most, M.voices); if (n > M.played) failures++; }
  check(worst < 1.5, `ten minutes without a gap (longest ${worst} s)`); check(most <= R.LIMIT.music, `at most ${R.LIMIT.music} notes at once (${most})`);
  const L = (x) => { const o = {}; levels({ ...w, hours: 13, ...x }, o); return o; }, day = L({}), fly = L({ air: 1 }), wet = L({ wet: 1 }), inn = L({ inside: true }), mist = L({ mist: 1 }), night = L({ hours: 1 }); check(fly.wide > day.wide && fly.high >= day.high, 'flying opens it up'); check(wet.drops > day.drops, 'drops when it is wet'); check(inn.dull < day.dull && inn.gain < day.gain && mist.dull < day.dull, 'duller inside and in mist'); check(LAYERS.some((k) => Math.abs(night[k] - day[k]) > 0.1), 'the night is another than the day'); }

console.log('the funny part');
{ let s = 5; const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, all = [], tell = (line, v, m) => { const p = []; const long = gibberish(line, v, m, (n, t, r) => p.push([n, t, r]), rnd); return { p, long }; };
  const v = Array.from({ length: 200 }, (_, i) => voiceOf(i * 31 + 7)), set = new Set(v.map((x) => `${x.pitch.toFixed(2)} ${x.quick.toFixed(2)} ${x.mouth}`)); check(set.size > 190 && voiceOf(5).pitch === voiceOf(5).pitch, `everybody has a voice of his own, and keeps it (${set.size} of 200)`); check(v.every((x) => x.pitch >= 0.85 && x.pitch < 1.32), 'none deep, none shrill: 240 to 370 Hz');
  check(moodOf('Is this it?') === 'ask' && moodOf('LOOK OUT THERE') === 'shout' && moodOf('Great!') === 'excited' && moodOf('Still here...') === 'bored' && moodOf('Hello there.') === 'plain' && moodOf('Hello!', true) === 'whisper', 'the mood of a line');
  const a = tell('Short.', v[1], 'plain'), b = tell('A line that is a good deal longer than the other one was.', v[1], 'plain'), q = tell('Is that the way to the library over there?', v[1], 'ask'), mean = (x) => x.reduce((m, y) => m + y[2], 0) / x.length; check(b.long > 2 * a.long && tell('x'.repeat(900), v[1], 'plain').p.length === MOST, 'a longer line takes longer, up to a point'); check(mean(q.p.slice(-2)) > 1.1 * mean(q.p.slice(0, 5)), 'a question goes up'); check(tell('Hush.', v[1], 'whisper').p.every((x) => x[0] === 'syl_whisper') && Object.keys(MOODS).length === 6, 'whispering');
  let t = 0; const F = createFunny((n, who) => { all.push([t, n, who]); }, rnd), w = { x: 0, z: 0, near: 3, hours: 12, inside: false, library: false, food: false, desk: false, air: false, busker: true, stuck: true, busy: false }, first = []; let was = 0; for (; t < 3600; t += 0.1) { F.update(0.1, w); if (F.count > was) { was = F.count; first.push([t, F.last]); } }
  const gaps = first.slice(1).map((x, i) => x[0] - first[i][0]); check(Math.min(...gaps) >= GAP[0] - 0.2 && first.length > 60, `an hour's walk: ${first.length} of them, never two within ${Math.min(...gaps).toFixed(0)} s`); check(first.slice(1).every((x, i) => x[1] !== first[i][1]), 'never the same twice in a row'); check(new Set(first.map((x) => x[1])).size >= 7, 'many kinds'); check(all.filter((x) => x[1] === 'bless').length > 0, 'a sneeze gets its wish');
  const G = createFunny((n) => { all.push([t, n]); }, rnd); G.update(3, { ...w, near: 0, busker: false, stuck: false, hours: 15 }); check(G.react('oof') && !G.react('oof') && !G.react('gasp'), 'a second bump at once is not funny any more');
  const H = createFunny((n) => { all.push([t, n]); }, rnd); all.length = 0; for (let i = 0; i < 900; i++) H.update(0.1, { ...w, library: true, inside: true, busker: false, stuck: false }); check(all.some((x) => x[1] === 'snore'), 'somebody snores in the library'); }
console.log('a walk, a flight, a ride');
{ globalThis.fetch = async (u) => ({ ok: true, arrayBuffer: async () => ({ g: /sound\/(\w+)\.mp3/.exec(u)[1] }) }); const C = fake(), says = [];
  const O = { count: 0, x: new Float64Array(50), z: new Float64Array(50), y: new Float64Array(50), vx: new Float64Array(50), vz: new Float64Array(50), hl: new Float64Array(50).fill(2.3), hw: new Float64Array(50), kind: new Uint8Array(50), open: new Uint8Array(50) };
  const P = { position: { x: 0, y: 0, z: 0 }, cameraYaw: 0, speed: 0, flying: false, flyingFast: false, rideState: 0, bikePace: null, car: null, character: { phase: -1 }, groundAt: () => 0 }, clock = { hours: 12, seconds: 0, night: 0 };
  const ctx = { player: P, clock, obstacles: O, weather: { wet: 0, fog: 0 }, params: new URLSearchParams(''), ground: { data: { areas: { water: [[[-900, 900, 900, 900, 900, 990, -900, 990]]], grass: [[[20, -50, 60, -50, 60, 50, 20, 50]]] }, paths: [] }, treePlan: { trees: [{ x: 5, z: 5 }] } } };
  const S = createSound(ctx, { systems: {}, settings: set, context: C, base: '/', doc: null }); await wait(); await wait(); await wait();
  const run = (s, f) => { started = []; for (let t = 0; t < s * 60; t++) { T += 1 / 60; clock.seconds += 1 / 60; f?.(t / 60); S.update(1 / 60); } return started.map(nameOf); }, count = (l, k) => l.filter((n) => n.startsWith(k)).length;
  run(1); let h = run(30, (t) => { P.speed = 1.4; P.position.x = t * 1.4; P.character.phase = (t * 0.9) % 1; }); says.push(...new Set(h)); check(Math.abs(count(h, 'step_') - 54) <= 2, `30 s of walking at 0.9 strides a second: ${count(h, 'step_')} steps`); check(count(h, 'step_grass') > 5 && count(h, 'step_pave') > 5, 'over the pavement, then over the lawn'); check(!S.failed, 'nothing went wrong');
  P.speed = 0; P.character.phase = -1; h = run(5); check(count(h, 'step_') === 0, 'who stands makes no steps');
  P.flying = true; h = run(3, (t) => { P.position.y = 10 + t * 10; P.position.z -= 14 / 60; }); check(count(h, 'fly_up') === 1, 'taking off'); await wait(); await wait(); P.flyingFast = true; h = run(3, () => { P.position.z -= 45 / 60; }); check(count(h, 'fly_burst') === 1 && count(h, 'wind_fast') >= 1, 'fast: the burst and the roar'); P.flying = P.flyingFast = false; P.position.y = 0; h = run(1); check(count(h, 'land_') === 1, 'coming down');
<<<<<<< HEAD
  P.rideState = 3; P.bikePace = { pedals: true, pace: { motor: { limit: 8 } } }; h = run(2, () => { P.speed = 5; }); check(['bike_tyre', 'bike_chain', 'bike_motor'].every((k) => h.includes(k)), 'an electric bicycle'); P.bikePace.pedals = false; h = run(1); check(h.includes('bike_free'), 'the freewheel when he stops pedalling'); P.rideState = 0; P.speed = 0; run(1);
=======
  P.rideState = 3; P.bikePace = { pedals: true, pace: { motor: { limit: 8 } } }; h = run(2, () => { P.speed = 5; }); check(['bike_tyre', 'bike_chain', 'bike_motor'].every((k) => h.includes(k)), 'an electric bicycle'); P.bikePace.pedals = false; h = run(1); check(count(h, 'bike_free') >= 1, 'the freewheel when he stops pedalling'); P.rideState = 0; P.speed = 0; run(1);
>>>>>>> 7bb2eada
  O.count = 1; O.kind[0] = KIND.car; O.z[0] = P.position.z; let most = 0; h = run(12, (t) => { O.x[0] = P.position.x - 60 + t * 10; O.vx[0] = 10; most = Math.max(most, S.engine.holds.filter((v) => v.key.startsWith('car')).length); }); check(count(h, 'tyre_dry') >= 1 && most === 1, 'a car goes by: one voice from the beginning to the end'); O.vx[0] = 0; O.count = 0;
  P.position.y = 0; O.count = 1; O.kind[0] = KIND.person; O.vx[0] = O.vz[0] = 0; P.speed = 1.4; h = run(6, () => { O.x[0] = P.position.x + 0.5; O.z[0] = P.position.z; }); check(count(h, 'oof') === 1, 'who is bumped into says so, once'); P.speed = 0; run(16);
  P.flying = P.flyingFast = true; h = run(5, (t) => { P.position.y = 8; P.position.x += 40 / 60; O.x[0] = P.position.x + 3; }); check(h.some((n) => ['gasp', 'oooh', 'scream'].includes(n)), 'somebody is amazed at who flies past low'); P.flying = P.flyingFast = false; P.position.y = 0; run(1); O.count = 0;
  started = []; check(ctx.sound.play('dog', P.position.x + 2, 0, P.position.z) && !ctx.sound.play('nonsense', 0, 0, 0) && !ctx.sound.play('constructor') && started.length === 1, 'ctx.sound.play: a dog; an unknown name is silent');
  h = run(0.2, () => {}); started = []; cue('say', P.position.x + 1, P.position.z, 'Have you seen a small dog go by here?', 'A student'); cue('bump', 0, 0, 6); check(started.map(nameOf).filter((n) => /^syl_/.test(n)).length > 6 && started.some((x) => nameOf(x) === 'car_bump'), 'somebody speaks in syllables; the car hits a wall');
  globalThis.gc?.(); const b = process.memoryUsage().heapUsed; run(60); globalThis.gc?.(); if (globalThis.gc) { started = []; globalThis.gc(); const more = (process.memoryUsage().heapUsed - b) / 1024; check(more < 400, `a minute leaves nothing behind (${more.toFixed(0)} KB)`); }
  check(!S.failed, 'still nothing went wrong');
}

// ---- what the owner heard on Marsh Plaza on 30 December 2026: "murmuring in waves, like noise", "in patterns", "wind is too loud" ----------------------------
console.log('ten minutes on the plaza');
{ const { curves, log, failed } = await plaza({ seconds: 600 }), mean = (c) => c.reduce((a, b) => a + b, 0) / c.length, music = dB(mean(curves.get('music'))), noise = sum(curves, NOISES), by = [...curves].map(([k, c]) => [k, dB(mean(c))]).sort((a, b) => b[1] - a[1]);
  check(!failed && by[0][0] === 'music', `the music is the loudest of all (${by.slice(0, 3).map(([k, l]) => `${k} ${l.toFixed(0)}`).join(', ')} dB)`);
  const sec = []; for (let i = 0; i + 10 <= noise.length; i += 10) sec.push(mean(noise.subarray(i, i + 10))); sec.sort((a, b) => a - b); const at = (q) => dB(sec[Math.floor(q * (sec.length - 1))]);
  check(at(0.5) < music - 20 && at(1) < music - 6, `noise that goes on stays under it on a calm day: ${(music - at(0.5)).toFixed(0)} dB most of the time, ${(music - at(1)).toFixed(0)} in the strongest gust`);
  const [T, sure] = period(noise.map(Math.sqrt), STEP), rest = sum(curves, [...curves.keys()].filter((k) => k !== 'music')), [T2, sure2] = period(rest.map(Math.sqrt), STEP); check(sure < 0.5 && sure2 < 0.35, `no period in how loud it is (noise ${T.toFixed(0)} s ${sure.toFixed(2)}, all but the music ${T2.toFixed(0)} s ${sure2.toFixed(2)}; 1 is a clock)`);
  check(!curves.get('river'), 'the river, 150 m off, is not heard'); const talk = log.filter((l) => /^syl_|^talk/.test(l[1])).map((l) => l[0]).sort((a, b) => a - b), begin = talk.filter((t, i) => !i || t - talk[i - 1] > 0.6), birds = log.filter((l) => l[1] === 'bird');
  for (const [what, times] of [['voices', begin], ['birds', birds.map((l) => l[0])]]) { const b = beat(times); check(b.n > 20 && b.odd > 0.5 && b.same < 0.3, `${what}: ${b.n + 1} times, no beat in it (${b.odd.toFixed(2)}; ${(100 * b.same).toFixed(0)} % of the pauses alike)`); }
  check(birds.every((l, i) => !i || l[2] !== birds[i - 1][2]), 'never the same bird twice running'); const loops = log.filter((l) => l[1] === 'air').map((l) => l[2]); check(new Set(loops.map((v) => v.toFixed(2))).size > loops.length * 0.9, `the wind goes on in another part of itself each time (${loops.length} times)`); }
<<<<<<< HEAD
{ const fly = async (go) => { const { curves } = await plaza({ seconds: 14, go, tables: false }), c = sum(curves, ['air', 'wind_fly', 'wind_fast']).subarray(60); return dB(c.reduce((a, b) => a + b, 0) / c.length); }, still = await fly([0, 0]), slow = await fly([9, 18]), fast = await fly([42, 45]); check(slow > still + 12 && fast > slow + 1.5 && fast < -30, `the wind grows with flying: ${still.toFixed(0)}, ${slow.toFixed(0)}, ${fast.toFixed(0)} dB`); }
=======
{ const fly = async (go) => { const { curves } = await plaza({ seconds: 14, go, tables: false }), c = sum(curves, ['air', 'wind_fly', 'wind_fast', 'fly_turn']).subarray(60); return dB(c.reduce((a, b) => a + b, 0) / c.length); }, still = await fly([0, 0]), slow = await fly([9, 18]), fast = await fly([42, 45]); check(slow > still + 12 && fast > slow + 1.5 && fast < -30, `the wind grows with flying: ${still.toFixed(0)}, ${slow.toFixed(0)}, ${fast.toFixed(0)} dB`); }

console.log('a ride: on, pedals, rolls, brakes, stands, and rings twice'); // ("the bell sounds weird on the bike and the pedal sound is weird")
{ const { curves, log } = await plaza({ seconds: RIDE.seconds, tables: false, drive: ride() }), at = (name, a, b) => { const c = curves.get(name); if (!c) return -120; const x = c.subarray(Math.round(a / STEP), Math.round(b / STEP)); return dB(x.reduce((p, q) => p + q, 0) / x.length); }, music = at('music', 2, 24), free = (a, b) => Math.max(...['bike_free_slow', 'bike_free', 'bike_free_fast'].map((k) => at(k, a, b)));
  const [p0, p1] = RIDE.pedal, [r0, r1] = RIDE.roll, [s0, s1] = RIDE.stand; check(at('bike_chain', p0 + 4, p1) > -62 && free(p0 + 1, p1) < -100, `pedalling: the chain (${at('bike_chain', p0 + 4, p1).toFixed(0)} dB), no freewheel`); check(free(r0 + 0.6, r1) > -62 && at('bike_chain', r0 + 0.8, r1) < -85, `rolling: the freewheel (${free(r0 + 0.6, r1).toFixed(0)} dB), no chain`);
  check([at('bike_chain', p0 + 4, p1), free(r0 + 0.6, r1), at('bike_tyre', p0 + 4, p1)].every((l) => l < music - 4), `all of it under the music (${music.toFixed(0)} dB)`); check(at('bike_tyre', 10, 15) > at('bike_tyre', 2.5, 4) + 4, 'the tyres grow with the speed'); check(['bike_chain', 'bike_tyre', 'bike_brick', 'bike_motor'].every((k) => at(k, s0 + 0.5, s1) < -85) && free(s0 + 0.5, s1) < -85, 'who stands is silent');
  const chain = curves.get('bike_chain').subarray(Math.round((p0 + 5) / STEP), Math.round(p1 / STEP)), [T, sure] = period(chain.map(Math.sqrt), STEP, 0.3); check(sure < 0.5, `no thump with each turn of the pedals (${T.toFixed(1)} s, ${sure.toFixed(2)})`); check(!curves.get('bike_motor'), 'no motor without one');
  const bells = log.filter((l) => l[1] === 'bike_bell'); check(bells.length === 2 && bells.every((b, i) => Math.abs(b[0] - RIDE.bells[i]) < 0.15), 'the bell twice, once each time'); check(bells[0]?.[2] !== bells[1]?.[2], 'not the same ring twice'); check(log.some((l) => l[1] === 'bike_brake' && l[0] > r1 && l[0] < s0), 'the brake rubs');
  const e = (await plaza({ seconds: 28, tables: false, drive: ride({ motor: { limit: 8.9 } }) })).curves.get('bike_motor'), on = (a, b) => dB(e.subarray(Math.round(a / STEP), Math.round(b / STEP)).reduce((p, q) => p + q, 0) / ((b - a) / STEP)); check(on(6, 15) > -60 && on(17.5, 24) < -85, 'the motor hums only while it helps'); }
{ const x = EFFECTS.bike_bell.x[0], n = 320, env = []; for (let k = 0; k + n <= x.length; k += n) { let q = 0; for (let j = 0; j < n; j++) q += x[k + j] ** 2; env.push(dB(q / n)); } const top = Math.max(...env), hits = []; env.forEach((v, k) => { if (k && v > top - 12 && v - env[k - 1] > 3) hits.push(k); }); check(hits.length === 1 && hits[0] > 12 && env.at(-10) < top - 40, `ding, ${hits[0] * 10} ms later ding, no warble in it, gone after a second`); }
>>>>>>> 7bb2eada

console.log('all sound off');
{ // the page's three switches, X, and an AudioContext of the browser's kind: off is silent at once, asleep soon after, and off after a reload
  const attrs = () => { const state = { textContent: 'on' }, a = {}; return { a, state, setAttribute: (k, v) => { a[k] = v; }, querySelector: () => state }; }, switches = [attrs(), attrs(), attrs()], heard = {}, hear = (k, f) => (heard[k] ??= []).push(f);
  const line = { textContent: '' }, on = new Set(), page = { notice: { firstElementChild: line, classList: { add: (c) => on.add(c), remove: (c) => on.delete(c) } }, loading: { hidden: true, addEventListener: (k, f) => { if (k === 'click') page.click = f; } } };
  const doc = { hidden: false, getElementById: (id) => page[id] ?? null, querySelectorAll: () => switches, addEventListener() {} }, kept = new Map(), store = { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, v) };
  let C = null; globalThis.AudioContext = function () { C = { ...fake(), state: 'running', slept: 0, gains: [], suspend: async () => { C.state = 'suspended'; }, resume: async () => { C.state = 'running'; } }; const plain = C.createGain; Object.defineProperty(C, 'currentTime', { get: () => T }); C.createGain = () => { const g = plain(); g.gain.setTargetAtTime = (v, t, c) => { g.gain.value = v; g.gain.fade = c; }; C.gains.push(g); return g; }; return C; };
  globalThis.addEventListener ??= () => {}; const P = { position: { x: 0, y: 0, z: 0 }, cameraYaw: 0, speed: 0, flying: false, flyingFast: false, rideState: 0, bikePace: null, car: null, character: { phase: -1 }, groundAt: () => 0 };
  const ctx = { player: P, clock: { hours: 12, seconds: 0 }, obstacles: { count: 0 }, weather: { wet: 0, fog: 0 }, params: new URLSearchParams(''), ground: { data: { areas: { water: [], grass: [] } } } };
  const settings = createSoundSettings({ store, doc, target: { addEventListener: hear } }), S = createSound(ctx, { systems: {}, settings, base: '/', doc }), same = (off) => switches.every((s) => s.a['aria-checked'] === String(!off) && s.state.textContent === (off ? 'off' : 'on')) && JSON.parse(kept.get(R.KEY) ?? '{"mute":false}').mute === off;
  await wait(); await wait(); const all = C.gains.find((g) => g.gain.value === 1 && g.gain.fade > 0.5); check(!!all && same(false), 'on: loud, and all three switches say so');
  heard.keydown[0]({ code: 'KeyX', target: {} }); check(all.gain.value === 0 && all.gain.fade <= 0.011, `X: silent within ${(all.gain.fade * 3000).toFixed(0)} ms, music and effects alike`); check(same(true) && line.textContent === 'Sound off' && on.has('on'), 'the switches, the browser and the notice say off');
  started = []; page.loading.hidden = false; page.click({ target: { closest: () => ({}) } }); check(started.length === 0 && all.gain.value === 0, "the menu's own clicks are silent too"); page.loading.hidden = true;
  await new Promise((r) => setTimeout(r, 520)); for (let i = 0; i < 40; i++) S.update(1 / 60); check(C.state === 'suspended', 'then the sound sleeps');
  settings.set('music', 0.8, 'slider'); check(settings.mute && all.gain.value === 0 && settings.music === 0.8, 'a slider keeps its new value and wakes nothing');
  const again = createSoundSettings({ store, doc, target: {} }); check(again.mute && again.music === 0.8 && same(true), 'off after a reload');
  switches[1].onclick(); check(!again.mute && same(false), 'a switch turns it on again'); heard.keydown[0]({ code: 'KeyX', target: {} }); check(settings.mute === false && all.gain.value === 1 && line.textContent === 'Sound on', 'X again: back');
}
console.log(failures ? `${failures} failed` : 'all good'); process.exit(failures ? 1 : 0);
