// Plays what src/music-score.js has written: bar after bar without an end, a bar ahead, so that a slow picture is not heard. The state of the
// world moves the loudness of the layers and nothing else, so one mood grows out of the other.
import { BANK } from './sound-bank.js';
import { BAR, BEAT, LAYERS, barOf, levels } from './music-score.js';
import { LIMIT } from './sound-rules.js';

const WITH = { pad: 'pad', keys: 'piano', bass: 'bass', brush: 'brush', tune: 'piano', bars: 'bars', drops: 'drop', high: 'glint', wide: 'wide' };
const OWN = { pad: 0.2, keys: 0.3, bass: 0.42, brush: 0.1, tune: 0.42, bars: 0.32, drops: 0.17, high: 0.13, wide: 0.15 }; // how loud each instrument is against the others
const AHEAD = 1.4, FADE = 2.2, NOTES = 96, MELT = 1.3; // s; s to 1/e in which a layer comes and goes
const keysOf = Object.fromEntries(Object.values(WITH).map((w) => [w, Object.keys(BANK).filter((k) => k.startsWith(`${w}_`) && BANK[k].g === 'music').map((k) => [k, BANK[k].note ?? 60])]));

export function createMusic(E, { start = Math.floor((Date.now() / 1000 / BAR) % 4096) } = {}) {
  const C = E.context, dull = C.createBiquadFilter(), sum = C.createGain(); dull.type = 'lowpass'; dull.Q.value = 0.3; dull.frequency.value = 9000; sum.connect(dull); dull.connect(E.music);
  const layers = LAYERS.map((k) => { const g = C.createGain(); g.gain.value = 0; g.connect(sum); return g; }), want = {}, now = new Float64Array(LAYERS.length);
  const pool = Array.from({ length: LIMIT.music }, () => ({ g: C.createGain(), to: -1, src: null, end: 0, hold: false }));
  const list = Array.from({ length: NOTES }, () => ({ l: 0, m: 0, at: 0, long: 0, v: 0 })); let n = 0, bar = start, next = 0, first = true, played = 0;
  const put = (l, m, at, long, v) => { if (n >= NOTES || want[LAYERS[l]] < 0.03 && now[l] < 0.03) return; let i = n++; const x = list[i]; while (i > 0 && list[i - 1].at > at) { list[i] = list[i - 1]; i--; } list[i] = x; x.l = l; x.m = m; x.at = at; x.long = long; x.v = v; };
  function note(x, t0) {
    const L = LAYERS[x.l], keys = keysOf[WITH[L]]; let name = keys[0]?.[0], off = Infinity; for (const [k, m] of keys) if (Math.abs(m - x.m) < Math.abs(off)) { off = m - x.m; name = k; }
    const b = name && E.buffer(name); if (!b) return; const t = t0 + x.at * BEAT, s = BANK[name], [from, long] = s.at[L === 'brush' ? (x.v > 0.55 ? 0 : 1) : 0], rate = L === 'brush' ? 1 : 2 ** (-off / 12);
    let p = null; for (const q of pool) if (q.end <= t) { p = q; break; }
    if (!p) { for (const q of pool) if (!q.hold && (!p || q.end < p.end)) p = q; if (!p) return; p.g.gain.cancelScheduledValues(t - 0.03); p.g.gain.setTargetAtTime(0, t - 0.03, 0.007); try { p.src.stop(t); } catch { /* over */ } } // the one that has faded most makes room
    if (p.to !== x.l) { p.g.disconnect(); p.g.connect(layers[x.l]); p.to = x.l; }
    const src = C.createBufferSource(), g = p.g.gain, v = x.v * OWN[L]; src.buffer = b; src.playbackRate.value = rate; src.connect(p.g); p.src = src; p.hold = !!s.loop;
    if (s.loop) { const l = x.long * BEAT; src.loop = true; src.loopStart = from; src.loopEnd = from + long; src.start(t, from + (x.m * 0.37) % long); g.setValueAtTime(0, t); g.linearRampToValueAtTime(v * 0.707, t + MELT / 2); g.linearRampToValueAtTime(v, t + MELT); g.setValueAtTime(v, t + l - MELT); g.linearRampToValueAtTime(v * 0.707, t + l - MELT / 2); g.linearRampToValueAtTime(0, t + l); // (as loud where two bars meet: else it swells with every bar)
      src.stop(t + l + 0.02); p.end = t + l; } else { const l = Math.min((long + 0.03) / rate, x.long * BEAT + 0.6); g.setValueAtTime(v, t); g.setValueAtTime(v, t + Math.max(0.02, l - 0.4)); g.linearRampToValueAtTime(0, t + l); src.start(t, from, long + 0.03); src.stop(t + l + 0.01); p.end = t + l; }
    played++;
  }
  return {
    /** Ten times a second. world: levels() in src/music-score.js. */
    update(world) {
      const t = C.currentTime; levels(world, want);
      for (let i = 0; i < LAYERS.length; i++) { const w = want[LAYERS[i]]; if (Math.abs(w - now[i]) > 0.01) { layers[i].gain.setTargetAtTime(w, t, first ? 0.6 : i === 8 ? 1.1 : FADE); now[i] = w; } }
      dull.frequency.setTargetAtTime(Math.min(want.dull, C.sampleRate * 0.45), t, 0.5); sum.gain.setTargetAtTime(want.gain, t, 0.7); first = false;
      if (!E.buffer('pad_57')) return;
      if (next < t - 0.05) { const late = next ? Math.ceil((t - next) / BAR) : 0; bar += late; next = next ? next + late * BAR : t + 0.15; } // (after a long picture: on with the bar that is due)
      while (next < t + AHEAD) { n = 0; barOf(bar, world, put); for (let i = 0; i < n; i++) note(list[i], next); bar++; next += BAR; }
    },
    get bar() { return bar; }, get played() { return played; }, get voices() { const t = C.currentTime; let k = 0; for (const p of pool) if (p.end > t) k++; return k; }, now,
  };
}
