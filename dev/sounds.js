// Every sound and every state of the music, to click and hear: /dev/sounds.html. Also renders them for the checks by numbers (window.render).
import { BANK, FILES } from '../src/sound-bank.js';
import { createEngine } from '../src/sound-engine.js';
import { createMusic } from '../src/sound-music.js';
import { DEFAULT, FULL, breeze, loudness, rush, rushRate, smooth } from '../src/sound-rules.js';
import { MOODS, gibberish, voiceOf } from '../src/sound-funny.js';
import { gustAt } from '../src/wind.js';

const $ = (id) => document.getElementById(id), state = { hours: 13, wet: 0, mist: 0, inside: false, height: 0, speed: 0, music: DEFAULT.music, effects: DEFAULT.effects }, world = { hours: 13, wet: 0, mist: 0, gust: 1, air: 0, inside: false }, on = new Set();
const SET = [['hours', 'Hour', 0, 24, 0.5], ['wet', 'Wet ground', 0, 1, 0.05], ['mist', 'Mist', 0, 1, 0.05], ['speed', 'Flying: speed, m/s', 0, 50, 1], ['height', 'Flying: height, m', 0, 120, 2], ['music', 'Music', 0, 1, 0.05], ['effects', 'Effects', 0, 1, 0.05], ['inside', 'Inside a building']];
/** The same sums as in src/sound.js, for the switches here. */
function look(E, M, t, s = state, wind = on.has('wind'), music = on.has('music')) {
  world.hours = s.hours; world.wet = s.wet; world.mist = s.mist; world.inside = s.inside; world.gust = gustAt(t, 0); const flies = s.speed > 0 || s.height > 0; world.air = flies ? Math.min(1, 0.25 + 0.4 * smooth(4, 60, s.height) + 0.45 * smooth(8, 42, s.speed)) : 0;
  E.level('music', music ? loudness(s.music) * FULL.music : 0); E.level('effects', loudness(s.effects) * FULL.effects); M.update(world); E.begin();
  if (wind) { const k = smooth(17, 40, s.speed), w = breeze(world.gust, 0, 0, 0) * (s.inside ? 0.05 : 1); E.want('wind', 'air', w, 0.8 + 0.18 * world.gust, 0, s.inside ? 500 : 2500 + 2600 * world.gust); if (flies) { E.want('rush', 'wind_fly', rush(s.speed, s.height) * (1 - 0.45 * k), rushRate(s.speed)); E.want('rush2', 'wind_fast', FULL.fast * k, 0.8 + s.speed * 0.007); } }
  for (const n of on) if (BANK[n]) E.want(n, n, 0.6); E.end();
}
let E = null, M = null;
const wake = async () => { if (!E) { let C; try { C = new AudioContext({ sampleRate: 32000 }); } catch { C = new AudioContext(); } E = createEngine({ context: C }); M = createMusic(E); E.level('all', 1, 0.01); setInterval(() => { look(E, M, C.currentTime); $('now').textContent = `${E.count} effects, ${M.voices} notes, wind ${world.gust.toFixed(2)}`; }, 100); } if (E.context.state !== 'running') await E.context.resume(); await Promise.all(Object.keys(FILES).map((g) => E.ready(g))); };
for (const [k, name, a, b, step] of SET) { const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output'); l.append(name); if (a === undefined) { i.type = 'checkbox'; i.onchange = () => { state[k] = i.checked; }; l.append(i); } else { i.type = 'range'; i.min = a; i.max = b; i.step = step; i.value = state[k]; o.textContent = state[k]; i.oninput = () => { state[k] = +i.value; o.textContent = i.value; }; l.append(o, i); } $('set').append(l); }
const flip = (b, k) => { if (on.has(k)) on.delete(k); else on.add(k); b.setAttribute('aria-pressed', on.has(k)); };
for (const k of ['music', 'wind']) $(k).onclick = async () => { flip($(k), k); await wake(); };
const LINES = { plain: 'The library is quiet until about noon.', ask: 'Do you know where the lecture hall is?', shout: 'WATCH OUT FOR THE GOOSE!!', whisper: 'Not so loud, people are working.', bored: 'I have been standing here since nine...', excited: 'We got the big room for tonight!' };
{ const h = document.createElement('h2'), d = document.createElement('div'); h.textContent = 'Funny: seven people, six moods, no words'; d.className = 'list'; for (let who = 1; who < 8; who++) for (const mood of Object.keys(MOODS)) { const b = document.createElement('button'); b.textContent = `Person ${who}, ${mood}`; b.title = LINES[mood]; b.onclick = async () => { await wake(); E.phrase((put) => gibberish(LINES[mood], voiceOf(who * 7919), mood, put), 0.6, 0, voiceOf(who * 7919).dull); }; d.append(b); } $('effects').append(h, d); }
const TITLE = { funny: 'Funny: noises', street: 'Outdoors, people, the game itself', air: 'Flying', inside: 'In the buildings', events: 'Arena and happenings', music: 'The instruments of the music' };
for (const g of Object.keys(FILES)) { const h = document.createElement('h2'), d = document.createElement('div'); h.textContent = TITLE[g] ?? g; d.className = 'list'; for (const n of Object.keys(BANK).filter((x) => BANK[x].g === g)) { const b = document.createElement('button'); b.textContent = n.replace(/_/g, ' '); if (BANK[n].loop) { b.className = 'loop'; b.setAttribute('aria-pressed', 'false'); } b.onclick = async () => { if (BANK[n].loop) flip(b, n); await wake(); if (!BANK[n].loop) E.hit(n, 0.6); }; d.append(b); } $('effects').append(h, d); }

/** For tools: s seconds of a state (or what script(E, M, t) does ten times a second), rendered without being heard: { peak, rms per second, data }. */
window.render = async ({ seconds = 10, set = {}, wind = true, music = true, name = null, script = null, keep = false, rate = 32000 }) => {
  const C = new OfflineAudioContext(2, seconds * rate, rate), X = createEngine({ context: C }); await Promise.all(Object.keys(FILES).map((g) => X.ready(g))); const N = createMusic(X, { start: 40 }), s = { ...state, ...set }; X.level('all', 1, 0.001); X.level('music', loudness(s.music) * FULL.music, 0.001); X.level('effects', loudness(s.effects) * FULL.effects, 0.001);
  const f = typeof script === 'string' ? (0, eval)(script) : script, step = (t) => { if (name) { X.begin(); if (BANK[name].loop) X.want(name, name, 0.6); else if (t < 0.05) X.hit(name, 0.6); X.end(); } else { look(X, N, t, s, wind, music); f?.(X, N, t); } };
  for (let i = 1; i < seconds * 10; i++) C.suspend(i / 10).then(() => { step(i / 10); return C.resume(); }); step(0);
  const b = await C.startRendering(), a = b.getChannelData(0), c = b.getChannelData(1), rms = []; let peak = 0, sum = 0, n = 0, jump = 0; for (let i = 0; i < a.length; i++) { const v = Math.max(Math.abs(a[i]), Math.abs(c[i])); if (v > peak) peak = v; if (i) jump = Math.max(jump, Math.abs(a[i] - a[i - 1])); sum += (a[i] * a[i] + c[i] * c[i]) / 2; if (++n === rate) { rms.push(+(10 * Math.log10(sum / n + 1e-12)).toFixed(1)); sum = 0; n = 0; } }
  const out = { peak: +peak.toFixed(3), jump: +jump.toFixed(3), rms }; if (keep) { const w = new Int16Array(a.length * 2); for (let i = 0; i < a.length; i++) { w[i * 2] = Math.max(-1, Math.min(1, a[i])) * 32767; w[i * 2 + 1] = Math.max(-1, Math.min(1, c[i])) * 32767; } const u = new Uint8Array(w.buffer); let q = ''; for (let i = 0; i < u.length; i += 32768) q += String.fromCharCode(...u.subarray(i, i + 32768)); out.pcm = btoa(q); } return out;
};
/** Around the place where a loop begins again, after decoding: the step there against the usual step between two samples. */
window.seams = async () => { const C = new OfflineAudioContext(1, 32000, 32000), out = {}; for (const g of Object.keys(FILES)) { const b = await C.decodeAudioData(await (await fetch(`/sound/${g}.mp3`)).arrayBuffer()), d = b.getChannelData(0), r = b.sampleRate; for (const [n, s] of Object.entries(BANK)) if (s.g === g && s.loop) { const [f, l] = s.at[0], i = Math.round(f * r), j = Math.round((f + l) * r); let u = 0; for (let k = i; k < i + 8000; k++) u = Math.max(u, Math.abs(d[k + 1] - d[k])); out[n] = +(Math.abs(d[j] - d[i]) / (u + 1e-6)).toFixed(2); } } return out; };
window.__sim = { loading: false };
