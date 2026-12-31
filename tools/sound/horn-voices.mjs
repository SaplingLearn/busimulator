// The cars' two horns, all from real recordings (tools/sound/takes.mjs), only bent in pitch, held longer and laid over each other.
//
// Pressed once, every car sounds a chord, but for the vans and trucks at work, the big train horn and the buses (owner, the same day).
//
//   hornOf(body) -> { x, held, text }    pressed once. held: it goes on for as long as the key is down (made HOLD seconds long), else it is heard whole
//   tuneOf(body) -> { x, text }          pressed twice: a few bars of an old tune (horn-tunes.mjs) on the same horn
//
// Small cars have locomotives' horns, large ones what small cars had a lifetime ago (owner, 31 December 2026). The Clomper's and the Dollop's is the game's own.
import { SR, add, buf, low, peakOf, rng, rmsOf, room, shape } from './dsp.mjs';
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
  suvD: { of: 's5t', st: 6, tune: 'hornpipe', on: 'whistle', text: 'a real locomotive horn, lifted up' },
  wagon: { of: 'm5', st: 3, tune: 'doodah', text: 'an old locomotive’s five brass chimes' },
  sedanA: { of: 's3l', st: 2, tune: 'funeral', text: 'three real locomotive chimes' },
  sedanA2: { of: 'pm920', st: 5, tune: 'races', text: 'a sharp, bright locomotive horn' },
  sedanE: { of: 'k5la', st: 8, tune: 'tarantella', text: 'a locomotive horn for a very small locomotive' },
  sedanB: { of: 'p5', st: 2, tune: 'joy', text: 'a locomotive’s five chimes, nearly full size' },
  suvA: { of: 's3l', st: 5, tune: 'bridge', text: 'three locomotive chimes, a bit higher' },
  suvA2: { of: 'm5', st: 6, tune: 'tell', text: 'an old locomotive’s brass chimes, excited' },
  suvB: { of: 's5t', st: 3, tune: 'saints', text: 'a locomotive’s five chimes, soft and wide' },
  suvB2: { of: 'p5', st: 4, tune: 'king', text: 'a locomotive’s five chimes, calling' },
  suvE: { of: 'pm920', st: 8, tune: null, on: 'saucer', text: 'a small, bright locomotive horn' },
  suvC: { of: 'k5la', st: 2, tune: 'entertainer', text: 'a big locomotive horn, just above its true pitch' },
  sedanO: { of: 'alfa', st: -5, chord: [1, 3 / 2], tune: 'ballgame', text: 'two old two-note car horns, four notes in a warm chord' },
  pickupB: { of: 'm5', st: 0, tune: 'yankee', text: 'an old locomotive’s five brass chimes at their true pitch' },
  minivan: { of: 'ball', once: 1, st: -5, chord: MAJOR, tune: 'weasel', text: 'three old rubber ball horns at once' },
  vanS: { of: 'oldpair', st: 0, tune: 'cancan', text: 'an old pair of car horns' },
  vanH: { of: 'air', st: -2, chord: MAJOR, tune: 'circus', text: 'three truck air horns in a chord' },
  stepvan: { of: 'ahooga2', raw: 1, tune: 'villain', on: 'ball', text: 'a real old aah-oo-gah' },
  boxtruck: { of: 'fiesta', st: -7, chord: SEVEN, tune: 'farm', text: 'four honking car horns in a chord' },
  minibus: { of: 'maxima', st: -1, tune: 'bride', text: 'a normal car horn' },
  bus: { of: 'k5la', st: 0, tune: 'fate', text: 'a real locomotive horn, as recorded' },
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
export function hornOf(body) {
  const H = HORNS2[body], r = rng(seedOf(body)); if (H.own) return { x: even(own()), held: true, text: H.text }; if (H.once) return { x: even(tail(note(body, r), 0.002, 0.05)), held: false, text: H.text }; if (H.raw) return { x: even(tail(take(H.of), 0.002, 0.03)), held: false, text: H.text };
  return { x: even(tail(held(note(body, r), HOLD, r), 0.003, 0.2)), held: true, text: H.text };
}
/** One horn that has a single note plays in three voices; one that is a chord already is moved as a whole. */
const SINGLE = { alfa: -5, ball: -5, whistle: 0, air: -2, fiesta: -7 };
export function tuneOf(body) {
  const H = HORNS2[body], r = rng(seedOf(body) + 1); if (H.on === 'saucer') return { x: even(tail(take('saucer'), 0.05, 0.6)), text: 'a flying saucer' };
  const from = H.on ?? H.of, single = H.on || H.chord, x = single ? bend(take(from), T(SINGLE[from] ?? 0)) : note(body, r), N = play(H.tune), end = N.at(-1)[0] + N.at(-1)[1], y = buf(end * (H.canon ? 1.6 : 1) + 0.6), made = new Map();
  const at = (st) => made.get(st) ?? made.set(st, held(bend(x, T(st)), 2.6, r, true)).get(st);
  const sing = (when, lift, g) => { for (const [t, d, st, under] of N) { const len = Math.max(0.07, d * 0.93), v = single ? [0, ...under.map((u) => -u)] : [0]; v.forEach((u, i) => { const p = at(st + u + lift).slice(0, Math.round(len * SR)); add(y, tail(p, 0.004, Math.min(0.045, len * 0.3)), when + t + (i ? r() * 0.006 : 0), g * (i ? 0.62 : 1)); }); } };
  sing(0, 0, 1); if (H.canon) sing(end * 0.55, 4, 0.8); return { x: even(room(y, 0.35, 0.12)), text: `${TUNES[H.tune].text}${H.on === 'whistle' ? ', whistled' : ''}` };
}
