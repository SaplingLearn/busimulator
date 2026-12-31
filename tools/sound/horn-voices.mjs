// The cars' two horns, all from real recordings (tools/sound/takes.mjs), only bent in pitch, held longer and laid over each other.
//
// Pressed once, every car sounds a chord, but for the vans and trucks at work, the big train horn and the buses (owner, the same day).
//
//   hornOf(body) -> { x, held, least, text }    pressed once. held: it goes on for as long as the key is down (made HOLD seconds long), but at least
//                                        `least` seconds; else it is heard whole
//   tuneOf(body) -> { x, text }          pressed twice: some 20 seconds of an old tune (horn-tunes.mjs) on the same horn, or of an organ
//
// Small cars have locomotives' horns, large ones what small cars had a lifetime ago (owner, 31 December 2026). The Clomper's and the Dollop's is the game's own.
import { SR, TAU, add, buf, low, peakOf, rng, rmsOf, room, shape } from './dsp.mjs';
import { EFFECTS } from './effects.mjs';
import { take } from './takes.mjs';
import { TUNES, play } from './horn-tunes.mjs';
export const HOLD = 6.5;
const T = (st) => 2 ** (st / 12), tail = (x, a, r) => { const n = x.length, A = a * SR, R = r * SR; return shape(x, (t) => Math.min(1, (t * SR) / A, (n - t * SR) / R)); };
/** Faster or slower, and so higher or lower: nothing else is as clean. */
export function bend(x, q) {
  if (Math.abs(q - 1) < 1e-4) return x; const s = q > 1.02 ? low(low(x, (SR * 0.46) / q, 0.6), (SR * 0.46) / q, 0.9) : x, n = Math.floor((x.length - 3) / q), y = new Float32Array(n);
  for (let i = 0; i < n; i++) { const p = i * q, k = p | 0, u = p - k, a = s[k - 1] ?? s[k], b = s[k], c = s[k + 1], d = s[k + 2]; y[i] = b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); } return y;
}
/** The same note, s seconds long: pieces out of its steady middle, each joined on where the waves fit, never twice in the same order. */
export function hold(x, s, r, from = 0.22, to = 0.86) {
  const want = Math.round(s * SR), J = Math.round(Math.min(0.07, ((to - from) * x.length) / SR / 4) * SR), y = new Float32Array(want + 2 * SR), a = Math.round(from * x.length), b = Math.round(to * x.length); if (b >= want) return x.slice(0, want); let n = b; y.set(x.subarray(0, b));
  while (n < want) {
    const last = Math.max(a + 1, b - J - Math.round(Math.min(0.22 * SR, (b - a) * 0.4))), mid = a + Math.round(r() * Math.max(1, last - a)); let best = -9, at = mid;
    for (let d = -500; d <= 500; d += 2) { const k = Math.min(last, Math.max(a, mid + d)); let c = 0, e = 1e-9; for (let i = 0; i < J; i += 5) { c += y[n - J + i] * x[k + i]; e += x[k + i] * x[k + i]; } c /= Math.sqrt(e); if (c > best) { best = c; at = k; } }
    const len = Math.min(Math.max(J * 2, b - at), Math.round((0.5 + 1.2 * r()) * SR)); for (let i = 0; i < J; i++) { const u = i / J, w = u * u * (3 - 2 * u); y[n - J + i] = y[n - J + i] * (1 - w) + x[at + i] * w; } y.set(x.subarray(at + J, Math.min(at + len, x.length)), n); n += len - J;
  }
  return y.slice(0, want);
}
const even = (x, to = 0.2) => { const g = Math.min(to / rmsOf(x.subarray(0, Math.min(x.length, 2 * SR))), 0.92 / peakOf(x)); return shape(x, () => g); };
/** Several of one horn at once, each bent to its own note, no two starting together. */
const stack = (x, notes, r) => { const p = notes.map((q) => bend(x, q)), n = Math.min(...p.map((q) => q.length)), y = new Float32Array(n + 400); p.forEach((q, i) => add(y, q.subarray(0, n), i ? r() * 0.011 : 0, 1 - i * 0.09)); return y; };
const MAJOR = [1, 5 / 4, 3 / 2], WIDE = [1, 3 / 2, 5 / 2], SEVEN = [1, 5 / 4, 3 / 2, 7 / 4], SIXTH = [1, 5 / 4, 5 / 3];
const own = () => { const x = EFFECTS.horn_train.x[0], y = buf(HOLD); for (let i = 0; i < y.length; i++) y[i] = x[i % x.length]; return y; };

/** body: which recording; st: semitones; chord: stacked out of a horn with a single note; raw: the file as it is; tune; on: the horn the tune is played on, where its own cannot; text. */
export const HORNS2 = {
  hatchB: { own: 1, tune: 'hotcross', text: 'the big train horn, exactly as the Clomper has it' },
  pickupA: { own: 1, tune: 'cucaracha', text: 'the big train horn' },
  hatchB2: { of: 'p5', st: 7, tune: 'haircut', text: 'a real locomotive’s five chimes, shrunk to its size' },
  hatchA: { of: 'k5la', st: 5, tune: 'toreador', text: 'a real locomotive horn, five chimes, a little higher' },
  suvD: { of: 's5t', st: 6, tune: 'susanna', on: 'whistle', text: 'a real locomotive horn, lifted up' },
  wagon: { of: 'm5', st: 3, tune: 'doodah', text: 'an old locomotive’s five brass chimes' },
  sedanA: { of: 's3l', st: 2, tune: 'funeral', text: 'three real locomotive chimes' },
  sedanA2: { of: 'pm920', st: 5, tune: 'races', text: 'a sharp, bright locomotive horn' },
  sedanE: { of: 'k5la', st: 8, tune: 'peddler', text: 'a locomotive horn for a very small locomotive' },
  sedanB: { of: 'p5', st: 2, tune: 'joy', text: 'a locomotive’s five chimes, nearly full size' },
  suvA: { of: 's3l', st: 5, tune: 'bridge', text: 'three locomotive chimes, a bit higher' },
  suvA2: { of: 'm5', st: 6, tune: 'tell', text: 'an old locomotive’s brass chimes, excited' },
  suvB: { of: 's5t', st: 3, tune: 'saints', text: 'a locomotive’s five chimes, soft and wide' },
  suvB2: { of: 'p5', st: 4, tune: 'king', text: 'a locomotive’s five chimes, calling' },
  suvE: { of: 'pm920', st: 8, on: 'saucer', text: 'a small, bright locomotive horn' },
  suvC: { of: 'k5la', st: 2, tune: 'entertainer', text: 'a big locomotive horn, just above its true pitch' },
  sedanO: { of: 'alfa', st: -5, chord: [1, 3 / 2], tune: 'ballgame', text: 'two old two-note car horns, four notes in a warm chord' },
  pickupB: { of: 'm5', st: 0, tune: 'yankee', text: 'an old locomotive’s five brass chimes at their true pitch' },
  minivan: { of: 'ball', once: 1, st: -5, chord: MAJOR, tune: 'weasel', text: 'three old rubber ball horns at once' },
  vanS: { of: 'oldpair', st: 0, tune: 'cancan', text: 'an old pair of car horns' },
  vanH: { of: 'air', city: 1, tune: 'circus', text: 'a deep synthesizer chord that opens slowly, like a city at night in the rain' },
  stepvan: { of: 'ahooga2', raw: 1, tune: 'villain', on: 'ball', text: 'a real old aah-oo-gah' },
  boxtruck: { full: 'widorchord', on: 'widor', text: 'one full chord on the church organ of its tune' },
  minibus: { of: 'maxima', st: -1, tune: 'bride', text: 'a normal car horn' },
  bus: { of: 'k5la', st: 0, tune: 'fate', text: 'a real locomotive horn, as recorded' },
  wagonO: { organ: 1, on: 'bach', text: 'a church organ. Its pipes join in one after another, for four seconds, until the whole chord stands' },
  articR: { of: 'p5', st: 0, tune: 'frere', canon: 1, text: 'another real locomotive horn, as recorded' },
};
/** Where a blast stands still: [from, to] as shares of its length, the longest stretch that is nearly as loud as its loud half. */
function steady(x) {
  const n = Math.round(0.025 * SR), e = []; for (let i = 0; i + n <= x.length; i += n) e.push(rmsOf(x.subarray(i, i + n))); const m = [...e].sort((a, b) => b - a)[Math.floor(e.length * 0.3)]; let best = [0, 1], a = -1;
  for (let i = 0; i <= e.length; i++) { const on = i < e.length && (e[i] > m * 0.62 || (e[i + 1] ?? 0) > m * 0.62); if (on && a < 0) a = i; if (!on && a >= 0) { if (i - a > best[1] - best[0]) best = [a, i]; a = -1; } }
  return [Math.min(best[0] + 1, best[1] - 1) / e.length, (best[1] - (best[1] - best[0] > 6 ? 2 : 0)) / e.length];
}
/** short: without the time the horn takes to come up, for quick notes. */
function held(x, s, r, short) { if (short) x = x.slice(Math.round(steady(x)[0] * x.length * 0.8)); const [a, b] = steady(x); return hold(x, s, r, a, b); }
const seedOf = (b) => [...b].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
function note(body, r) { const H = HORNS2[body]; if (H.own) return own(); const x = take(H.of); return H.chord ? stack(bend(x, T(H.st)), H.chord, r) : bend(x, T(H.st)); }
/** D minor out of single organ pipes, from the pedal upwards: [take, its pitch as recorded (Hz), the note it plays (MIDI), when it joins (s), how loud]. */
const PIPES = [['pipePDs1', 77.6, 38, 0, 1], ['pipePA1', 110, 45, 0.5, 0.8], ['pipeDs2', 155.5, 50, 1.0, 3.2], ['pipeDs2', 155.5, 53, 1.45, 2.8], ['pipeA2', 219.8, 57, 1.9, 3.2], ['pipeDs3', 310.9, 62, 2.35, 3], ['pipeFs3', 370.2, 65, 2.75, 3], ['pipeA3', 439.3, 69, 3.15, 3], ['pipeDs4', 621.2, 74, 3.5, 4], ['pipeFs4', 740, 77, 3.8, 4], ['pipeA4', 880.8, 81, 4.05, 4.4]];
function pipes(r) {
  const y = buf(15); for (const [name, f, m, t, g] of PIPES) add(y, tail(held(bend(take(name), hz(m) / f), 15 - t, r), 0.03, 0.8), t, g);
  const z = room(y, 2.4, 0.22, 4200, 0), p = peakOf(z); return tail(shape(z.subarray(0, y.length), () => 0.85 / p), 0.004, 0.8);
}
/** D minor with its seventh and ninth on detuned analog brass over a Moog: powerful, and held back, for its lid opens slowly and never all the way. */
const CITY = [['moog', 41.6, 38, 1], ['brassD2', 72.5, 38, 0.8], ['brassA2', 112.8, 45, 0.75], ['brassD3', 148.7, 50, 0.7], ['brassF3', 166, 53, 0.62], ['brassC4', 260.7, 60, 0.6], ['brassE4', 323.5, 64, 0.5]];
function city(r) {
  const y = buf(9), even1 = (x) => { const e = rmsOf(x); return shape(x, () => 0.12 / e); }; for (const [name, f, m, g] of CITY) add(y, tail(held(bend(even1(take(name)), hz(m) / f), 9, r), 0.05, 0.6), 0, g);
  const z = new Float32Array(y.length); let a = 0, b = 0; for (let i = 0; i < y.length; i++) { const t = i / SR, open = 260 + 2100 * (1 - Math.exp(-t / 0.75)) * (0.92 + 0.08 * Math.sin(TAU * 0.13 * t)), k = 1 - Math.exp((-TAU * open) / SR); a += k * (y[i] - a); b += k * (a - b); z[i] = b * 0.9 + y[i] * 0.05; }
  const w = room(z, 1.9, 0.24, 3000, 0), p = peakOf(w); return tail(shape(w.subarray(0, y.length), (t) => (0.85 / p) * (0.72 + 0.28 * Math.min(1, t / 0.9))), 0.03, 0.8);
}
/** One full chord of the organ that plays Widor's Toccata, set to the chord its piece begins with (B major down to F sharp major, and a brighter one above): horn and tune are one. */
function full(r, s = HOLD + 0.5) {
  const x = take('widorchord'), y = buf(s); for (const [st, g] of [[-5, 1], [7, 0.4]]) add(y, held(bend(x, 2 ** (st / 12)), s, r), 0, g);
  const z = room(tail(y, 0.02, 0.4), 2.2, 0.2, 4200, 0), p = peakOf(z); return tail(shape(z.subarray(0, y.length), () => 0.85 / p), 0.004, 0.5);
}
/** Its tune: the horn's chord, out of which the first bar of the piece rises; then, on the bar line, the bars where the pedal comes in under the same music. */
function widor(r) {
  const chord = full(r, 3), a = take('widoropen'), b = take('widor'), y = buf(1.05 + 3.3 + 17.25), t0 = 1.05, cut = 3.29, from = 0.12, X = 0.03, loud = 0.8 / peakOf(b), ease = (u) => Math.sin((Math.min(1, Math.max(0, u)) * Math.PI) / 2);
  add(y, shape(chord, (t) => 0.95 * (1 - ease((t - 0.75) / 1.9))), 0, 1);
  add(y, shape(a, (t) => 1.12 * loud * ease((t + 0.15) / 1.5) * Math.sqrt(1 - Math.min(1, Math.max(0, (t - cut) / X)))), t0, 1);
  add(y, shape(b, (t) => loud * Math.sqrt(Math.min(1, Math.max(0, (t - from) / X)))), t0 + cut - from, 1);
  const p = peakOf(y); return tail(shape(y, () => 0.9 / Math.max(0.9, p)), 0.004, 1.3);
}
export function hornOf(body) {
  const H = HORNS2[body], r = rng(seedOf(body)); if (H.own) return { x: even(own()), held: true, text: H.text }; if (H.city) return { x: city(r), held: true, least: 1.1, text: H.text }; if (H.full) return { x: full(r), held: true, least: 0.7, text: H.text }; if (H.organ) return { x: pipes(r), held: true, least: 6.8, text: H.text }; if (H.once) return { x: even(tail(note(body, r), 0.002, 0.05)), held: false, text: H.text }; if (H.raw) return { x: even(tail(take(H.of), 0.002, 0.03)), held: false, text: H.text };
  return { x: even(tail(held(note(body, r), HOLD, r), 0.003, 0.2)), held: true, text: H.text };
}
// ---- tunes: every note is one single chime of a real horn, bent to exactly the pitch the song has there ------------------------------------------------
/** The notes that sound in each recording (Hz). Two or more: they are taken apart. */
const CHIMES = { k5la: [321, 424, 522, 644], p5: [267, 314, 427, 519], m5: [285, 333, 388, 463], s3l: [262, 320, 525], s5t: [265, 324, 380, 455], pm920: [302, 422, 514], maxima: [354, 450], alfa: [401, 500], oldpair: [316, 379, 442], air: [314], fiesta: [492], ball: [790], whistle: [1568] };
function fft(re, im, back) {
  const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
  for (let len = 2; len <= n; len <<= 1) { const a = ((back ? 1 : -1) * TAU) / len, H = len >> 1, c = new Float64Array(H), s = new Float64Array(H); for (let k = 0; k < H; k++) { c[k] = Math.cos(a * k); s[k] = Math.sin(a * k); } for (let i = 0; i < n; i += len) for (let k = 0; k < H; k++) { const p = i + k, q = p + H, x = re[q] * c[k] - im[q] * s[k], y = re[q] * s[k] + im[q] * c[k]; re[q] = re[p] - x; im[q] = im[p] - y; re[p] += x; im[p] += y; } }
  if (back) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
}
const spectrum = (x) => { let n = 1024; while (n < x.length + 4000) n <<= 1; const re = new Float64Array(n), im = new Float64Array(n); re.set(x); fft(re, im); return [re, im, n]; }, kept = new Map();
/** One chime of a recording by itself, held perfectly level: { x, f }. */
function chime(name, f0) {
  const id = `${name} ${f0}`; if (kept.has(id)) return kept.get(id); const all = CHIMES[name], wide = name === 'ball' ? 0.09 : name === 'whistle' ? 0.06 : 0.02; let x = take(name); const a0 = steady(x); x = x.slice(Math.round(a0[0] * x.length * 0.8), Math.round(a0[1] * x.length)); const [re, im, n] = spectrum(x), r2 = new Float64Array(n), i2 = new Float64Array(n);
  let top = f0, best = 0; for (let k = Math.round((f0 * (1 - wide) * n) / SR); k < (f0 * (1 + wide) * n) / SR; k++) { const e = re[k] ** 2 + im[k] ** 2; if (e > best) { best = e; top = (k * SR) / n; } } f0 = top;
  if (all.length > 1) for (let k = 1; k < n / 2; k++) { const q = (k * SR) / n, h = Math.max(1, Math.round(q / f0)), d = Math.abs(q - h * f0); let g = 0.012 + Math.exp(-((d / Math.max(9, h * f0 * 0.011)) ** 4)); for (const o of all) if (Math.abs(o / f0 - 1) > 0.05) { const j = Math.max(1, Math.round(q / o)); if (Math.abs(q - j * o) < d) g *= 0.12; } if (q < f0 * 0.8) g = 0; re[k] *= g; im[k] *= g; re[n - k] *= g; im[n - k] *= g; }
  // how its pitch wavers: the turning of its first tone
  for (let k = 1; k < n / 2; k++) { const d = Math.abs((k * SR) / n / f0 - 1) / wide; if (d < 1.6) { const g = 2 * Math.exp(-(d ** 4)); r2[k] = re[k] * g; i2[k] = im[k] * g; } } fft(r2, i2, true); if (all.length > 1) { fft(re, im, true); x = Float32Array.from(re.subarray(0, x.length)); }
  const H = 64, m = Math.floor(x.length / H) - 1, F = new Float64Array(m); for (let i = 0; i < m; i++) { let c = 0, s = 0; for (let j = i * H; j < (i + 1) * H; j++) { c += r2[j + 1] * r2[j] + i2[j + 1] * i2[j]; s += i2[j + 1] * r2[j] - r2[j + 1] * i2[j]; } F[i] = Math.min(f0 * (1 + wide * 1.5), Math.max(f0 * (1 - wide * 1.5), (Math.atan2(s, c) * SR) / TAU)); }
  const W = 8, L = F.map((_, i) => { let a = 0, k = 0; for (let j = Math.max(0, i - W); j <= Math.min(m - 1, i + W); j++) { a += F[j]; k++; } return a / k; }), out = []; for (let p = 1; p < x.length - 3;) { const i = p | 0, u = p - i; out.push(x[i] + (x[i + 1] - x[i]) * u); p += f0 / L[Math.min(m - 1, (p / H) | 0)]; }
  const y = Float32Array.from(out), v = { x: y, f: f0 }, e = rmsOf(y); let c = 0, s = 0; const k = Math.min(y.length, SR); for (let i = 0; i < k; i++) { c += y[i] * Math.cos((TAU * f0 * i) / SR); s += y[i] * Math.sin((TAU * f0 * i) / SR); }
  const own = (Math.hypot(c, s) / k) * 1.414 / e, g = (0.2 / e) * Math.min(1.9, Math.max(0.65, Math.sqrt(0.5 / Math.max(0.05, own)))); for (let i = 0; i < y.length; i++) y[i] *= g; // (one whose ground note is faint gets more, or the tune would hide behind its chords)
  kept.set(id, v); return v;
}
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** What the notes are played on where the car's own horn is no recording of single chimes, and how high each car sings: the MIDI note its melody lies round. */
const PLAYS = { hatchB: 'k5la', pickupA: 'k5la', stepvan: 'oldpair' }, HIGH = { hatchB: 77, hatchB2: 77, hatchA: 76, sedanE: 77, suvD: 91, suvB2: 79, minivan: 76, bus: 64, articR: 69, stepvan: 65 };
export function tuneNotes(body) { const H = HORNS2[body], N0 = play(H.tune), mid = (Math.min(...N0.map((n) => n[2])) + Math.max(...N0.map((n) => n[2]))) / 2; return play(H.tune, Math.round(((HIGH[body] ?? 71) - mid) / 12)); }
export function tuneText(body) { const H = HORNS2[body]; return { bach: 'Bach’s Toccata in D minor', widor: 'Widor’s Toccata', saucer: 'a flying saucer' }[H.on] ?? `${TUNES[H.tune].text}${H.on === 'whistle' ? ', whistled' : ''}`; }
export function tuneOf(body) {
  const H = HORNS2[body], r = rng(seedOf(body) + 1); if (H.on === 'widor') return { x: widor(rng(seedOf(body))), clean: true, text: 'Widor’s Toccata, on a church organ' };
  if (H.on === 'bach') { const x = take(H.on), p = peakOf(x); return { x: tail(shape(x, () => 0.9 / p), 0.012, H.on === 'bach' ? 0.5 : 1.1), clean: true, text: H.on === 'bach' ? 'Bach’s Toccata in D minor, on a church organ' : 'Widor’s Toccata, on a church organ' }; }
  if (H.on === 'saucer') { const a = take('saucer'), b = bend(a, 0.93), y = buf(20.5), F = 2.2 * SR, at = a.length - F; for (let i = 0; i < y.length; i++) { const u = Math.min(1, Math.max(0, (i - at) / F)); y[i] = (a[i] ?? 0) * Math.cos((u * Math.PI) / 2) + (i > at ? (b[i - at] ?? 0) : 0) * Math.sin((u * Math.PI) / 2); } return { x: even(tail(y, 0.05, 1.6)), text: 'a flying saucer' }; }
  const from = H.on ?? PLAYS[body] ?? H.of, all = CHIMES[from], N = tuneNotes(body), end = N.at(-1)[0] + N.at(-1)[1], y = buf(end + (H.canon ? (8 * 60) / TUNES[H.tune].bpm : 0) + 0.6), made = new Map();
  const at = (m) => { if (!made.has(m)) { const f = hz(m), near = all.reduce((a, b) => (Math.abs(Math.log(b / f)) < Math.abs(Math.log(a / f)) ? b : a)), c = chime(from, near), x = bend(c.x, f / c.f), [a, b] = steady(x); made.set(m, hold(x, 4.4, r, a, b)); } return made.get(m); };
  const one = (when, len, m, g) => add(y, tail(at(m).slice(0, Math.round(len * SR)), 0.006, Math.min(0.05, len * 0.3)), when, g);
  const sing = (when, chords) => { for (const [t, d, m, low] of N) { const len = Math.max(0.075, d * 0.94); one(when + t, len, m, 1); if (chords) low.forEach((v, i) => one(when + t + 0.002 + r() * 0.005, len, v, i ? 0.34 : 0.4)); } };
  sing(0, true); if (H.canon) sing(8 * 60 / TUNES[H.tune].bpm, false); return { x: even(room(y, 0.3, 0.1)), text: `${TUNES[H.tune].text}${H.on === 'whistle' ? ', whistled' : ''}` };
}
