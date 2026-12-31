// The horn and the tune of the car from the future (owner, 31 December 2026: "purely synth"): recorded analog synthesizers, note by note, each bent to
// exactly the pitch it has here, through a filter that opens. The tune: the sunrise that opens Richard Strauss's Also sprach Zarathustra (1896).
//
//   synthHorn(K, r) -> samples     pressed once: one wide C major chord whose lid opens
//   synthTune(K, r) -> samples     pressed twice: C, G, C; the great chord, dark, then bright; the climb; and the same chord as the horn
//   K: { take, hold, steady, bend, tail, chime } of horn-voices.mjs
import { SR, buf, add, shape, low, room, rmsOf, peakOf, ease } from './dsp.mjs';

const hz = (m) => 440 * 2 ** ((m - 69) / 12);
/** The recorded notes of one synthesizer (Hz as they are), low to high. */
const KEYS = [['brassC4', 262.2], ['brassE4', 322.3], ['brassGs4', 425], ['brassC5', 531], ['brassE5', 662.8], ['brassG5', 827.8]];
const CHORD = { major: [36, 48, 55, 60, 64, 67, 72, 76], minor: [36, 48, 55, 60, 63, 67, 72, 75], f: [41, 53, 57, 60, 65, 69, 72, 77, 81], g: [43, 55, 59, 62, 67, 71, 74, 79, 83], last: [36, 43, 48, 55, 60, 64, 67, 72, 76, 79, 84] };
export const HORN = [36, 43, 48, 55, 60, 64, 67, 72, 74, 76];

function desk(K, r) {
  const kept = new Map(), level = (x) => { const e = rmsOf(x); return shape(x, () => 0.12 / e); };
  const raw = (name, f, m, s) => { const id = `${name} ${m} ${s}`; if (!kept.has(id)) { const c = name === 'deepC2' ? { x: K.take(name), f } : K.chime(name, f), x = K.bend(level(c.x), hz(m) / c.f), [a, b] = K.steady(x); kept.set(id, K.hold(x, s, r, a, b)); } return kept.get(id); };
  /** Two of it, a hair apart: what makes a synthesizer wide, and still in tune. */
  const pair = (name, f, m, s) => { const y = buf(s); add(y, raw(name, f, m - 0.035, s), 0, 0.7); add(y, raw(name, f, m + 0.035, s), 0, 0.7); return y; };
  const key = (m) => KEYS.reduce((a, b) => (Math.abs(Math.log(hz(m) / b[1])) < Math.abs(Math.log(hz(m) / a[1])) ? b : a));
  return {
    /** One key held s seconds: up in a, its filter from f0 to f1 Hz in `slow` seconds. */
    note(m, s, { a = 0.02, f0 = 500, f1 = 4200, slow = 0.5, end = 0.12 } = {}) {
      const [n, f] = key(m), x = shape(pair(n, f, m, s), (t) => Math.min(1, t / a)); return K.tail(low(x, (t) => f0 + (f1 - f0) * (1 - Math.exp(-t / slow)), 0.9), 0.003, Math.min(end, s * 0.4));
    },
    bass(m, s, o = {}) { const x = shape(raw('deepC2', 65.86, m, s), (t) => Math.min(1, t / (o.a ?? 0.02))); return K.tail(low(x, (t) => (o.f0 ?? 200) + ((o.f1 ?? 900) - (o.f0 ?? 200)) * Math.min(1, t / (o.slow ?? 1)), 0.8), 0.003, o.end ?? 0.2); },
    deep(m, s) { return K.tail(raw('deepC2', 65.86, m, s), 0.5, 0.6); },
    /** A drum out of the same bass: a key struck and let go, its filter falling shut. */
    drum(m) { return K.tail(low(shape(raw('deepC2', 65.86, m, 1.2), (t) => Math.min(1, t / 0.004) * Math.exp(-t / 0.2)), (t) => 160 + 2600 * Math.exp(-t / 0.05), 1), 0.002, 0.3); },
  };
}
const weigh = (m) => (m < 40 ? 0.9 : m < 50 ? 0.7 : m < 62 ? 0.5 : m < 74 ? 0.46 : 0.36);
function chord(D, notes, s, o) { // (its third says whether it is dark or bright, its top note is the tune: both louder)
  const y = buf(s), root = notes[0] % 12, top = Math.max(...notes); for (const m of notes) { const k = (m - root + 120) % 12; add(y, D.note(m, s, o), 0, weigh(m) * (k === 3 || k === 4 ? 1.75 : k ? 1 : 0.8) * (m === top ? 1.35 : 1)); } add(y, D.bass(notes[0], s, { f1: 1200, slow: 0.4, end: 0.3 }), 0, 0.9); return y; }

export function synthHorn(K, r, s = 7) {
  const D = desk(K, r), y = chord(D, HORN, s, { a: 0.012, f0: 420, f1: 5200, slow: 0.55, end: 0.4 }), z = room(y, 1.6, 0.2, 5200, 0), p = peakOf(z);
  return K.tail(shape(z.subarray(0, y.length), (t) => (0.85 / p) * (0.8 + 0.2 * ease(t / 0.7))), 0.006, 0.6);
}
export function synthTune(K, r) {
  const D = desk(K, r), y = buf(22.5), call = (t, d, lift) => d.forEach((len, i) => { const m = [60, 67, 72][i], at = t + d.slice(0, i).reduce((a, b) => a + b, 0), o = { a: 0.05, f0: 600 + 300 * i, f1: 3600 + 900 * i, slow: 0.5 }; add(y, D.note(m, len + 0.05, o), at, 0.95 + 0.1 * i + lift); add(y, D.note(m - 12, len + 0.05, o), at, 0.5 + lift); });
  const drums = (t, n, gap) => { for (let i = 0; i < n; i++) add(y, D.drum(i % 2 ? 31 : 36), t + i * gap, 1.5); };
  // the hum before dawn
  add(y, shape(D.bass(36, 15.8, { a: 0.8, f0: 160, f1: 700, slow: 15 }), (t) => 0.5 + 0.03 * t), 0, 0.8); add(y, D.deep(36, 15.8), 0, 0.42);
  call(0.8, [1.1, 1.1, 1.35], 0); add(y, chord(D, CHORD.major, 0.24, { f0: 2400, f1: 4600, slow: 0.05 }), 4.35, 1); add(y, chord(D, CHORD.minor, 1.9, { f0: 4600, f1: 1500, slow: 0.6 }), 4.6, 1.05); drums(5.15, 7, 0.22);
  call(6.85, [1.0, 1.0, 1.2], 0.1); add(y, chord(D, CHORD.minor, 0.24, { f0: 2400, f1: 4600, slow: 0.05 }), 10.05, 1.05); add(y, chord(D, CHORD.major, 1.9, { f0: 2200, f1: 5200, slow: 0.5 }), 10.3, 1.1); drums(10.85, 7, 0.22);
  call(12.5, [0.95, 0.95, 1.15], 0.2); add(y, chord(D, CHORD.major, 0.3, { f0: 2600, f1: 5000, slow: 0.05 }), 15.55, 1.1); add(y, chord(D, CHORD.f, 1.25, { f0: 2600, f1: 5400, slow: 0.4 }), 15.85, 1.1); add(y, chord(D, CHORD.g, 1.05, { f0: 3000, f1: 6000, slow: 0.4 }), 17.1, 1.15);
  add(y, chord(D, CHORD.last, 3.5, { a: 0.012, f0: 900, f1: 7200, slow: 0.7, end: 1.4 }), 18.15, 1.25); drums(18.15, 2, 0.24);
  // over the last chord the sequencer runs up and dies away
  [72, 76, 79, 84, 88, 84, 79, 76].forEach((_, i, a) => { for (let k = 0; k < 2; k++) { const j = i + k * a.length; add(y, D.note(a[i], 0.16, { a: 0.004, f0: 6000, f1: 1500, slow: 0.05, end: 0.06 }), 18.5 + j * 0.13, 0.42 * Math.exp(-j / 11)); } });
  const z = room(y, 1.7, 0.2, 5200, 0), p = peakOf(z); return K.tail(shape(z.subarray(0, y.length), () => 0.9 / p), 0.02, 1.2);
}
