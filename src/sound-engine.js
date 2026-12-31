// The voices: at most LIMIT of them at once, kept and used again; what sounds in them comes out of the packed files (src/sound-bank.js).
//
//   const E = createEngine({ context, base })      context: an AudioContext, or an OfflineAudioContext for a test
//   E.need(group)                                  that file, if it is not there yet; until then its sounds are simply not heard
//   E.hit(name, gain, rate, pan, dull, bus)        something happens
//   E.step(plan, gain, pan, dull, bus)             a footstep (src/footsteps.js): several pieces in one voice
//   E.begin(); E.want(key, name, gain, rate, pan, dull, bus); E.end()    ten times a second: all that goes on now; the loudest get a voice
//   E.notes ...                                    src/sound-music.js
//
// Whatever fails (no file, no sound in this browser) is swallowed: then it is quiet. Nothing is allocated but the source that every sound needs.
import { BANK, FILES } from './sound-bank.js';
import { LIMIT, MELTS } from './sound-rules.js';
import { LAYERS } from './footsteps.js';

const WANTS = 64, QUIET = 0.004;
export function createEngine({ context: C, base = '/', load = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r.arrayBuffer(); }), random = Math.random }) {
  const gain = (to, v = 1) => { const g = C.createGain(); g.gain.value = v; g.connect(to); return g; };
  const guard = C.createDynamicsCompressor(); guard.threshold.value = -9; guard.knee.value = 6; guard.ratio.value = 12; guard.attack.value = 0.003; guard.release.value = 0.2; { const last = C.createGain(); last.gain.value = 0.9; guard.connect(last); last.connect(C.destination); } // nothing gets louder than this
  const out = gain(guard, 0), game = gain(out), effects = gain(game), bed = gain(effects), ui = gain(out), music = gain(game);
  const buses = { bed, near: effects, ui }, files = new Map(), last = new Map();
  const voice = () => { const pan = C.createStereoPanner(), g = gain(pan, 0), dull = C.createBiquadFilter(); dull.type = 'lowpass'; dull.Q.value = 0.4; dull.connect(g); return { pan, g, dull, bus: null, src: null, more: [], key: '', name: '', level: 0, until: 0 }; };
  const twofold = () => { const v = voice(); v.in = [gain(v.dull, 1), gain(v.dull, 0)]; v.side = 0; v.old = null; v.turn = Infinity; return v; }; // what goes on can melt from one part of its sound into another
  const holds = Array.from({ length: LIMIT.holds }, twofold), hits = Array.from({ length: LIMIT.hits }, voice);
  const wants = Array.from({ length: WANTS }, () => ({ key: '', name: '', gain: 0, rate: 1, pan: 0, dull: 0, bus: 'bed', taken: false })); let n = 0;

  function need(g) {
    if (files.has(g)) return; const f = { buffer: null }; files.set(g, f);
    f.ready = Promise.resolve().then(() => load(`${base}sound/${g}.mp3?v=${FILES[g].v}`)).then((b) => C.decodeAudioData(b)).then((b) => { f.buffer = b; }).catch(() => { setTimeout(() => files.delete(g), 30000); }); // asked for again after a while
  }
  const bufferOf = (name) => { const s = BANK[name]; if (!s) return null; const f = files.get(s.g); if (!f) { need(s.g); return null; } return f.buffer; };
  function onto(v, bus) { if (v.bus !== bus) { v.pan.disconnect(); v.pan.connect(buses[bus]); v.bus = bus; } }
  function start(v, buffer, name, rate, at = C.currentTime, take = -1, to = null) {
    const s = BANK[name]; let k = Math.max(0, take); if (take < 0 && s.at.length > 1) { const was = last.get(name) ?? -1; k = Math.floor(random() * (s.at.length - 1)); if (k >= was) k++; if (was < 0) k = Math.min(k, s.at.length - 1); last.set(name, k); }
    const [from, long] = s.at[k], src = C.createBufferSource(); src.buffer = buffer; src.playbackRate.value = rate; src.connect(to ?? (v.in ? v.in[v.side] : v.dull));
    if (s.loop) { src.loop = true; src.loopStart = from; src.loopEnd = from + long; src.start(at, from + random() * long); v.until = Infinity; } else { src.start(at, from, long + 0.05); v.until = at + (long + 0.05) / rate; }
    v.src = src; v.name = name; return src;
  }
  /** Into another part of the same noise, over a second or two, as loud all the way: nobody hears the same stretch twice running. */
  function melt(v, t) {
    const w = MELTS.has(v.name), long = BANK[v.name].at[0][1]; if (v.src && v.turn < Infinity) {
      const x = Math.min(0.2 * long, 0.8 + 1.2 * random()), was = v.in[v.side].gain, old = v.src; v.side = 1 - v.side; const is = v.in[v.side].gain;
      is.cancelScheduledValues(t); is.setValueAtTime(0, t); is.linearRampToValueAtTime(0.707, t + x / 2); is.linearRampToValueAtTime(1, t + x); was.cancelScheduledValues(t); was.setValueAtTime(1, t); was.linearRampToValueAtTime(0.707, t + x / 2); was.linearRampToValueAtTime(0, t + x);
      old.stop(t + x + 0.02); v.old = old; start(v, bufferOf(v.name), v.name, old.playbackRate.value);
    }
    v.turn = w ? t + long * (0.3 + 0.45 * random()) : Infinity;
  }
  const stop = (v, fade) => { v.turn = Infinity; try { v.old?.stop(C.currentTime + fade); } catch { /* over */ } v.old = null; const t = C.currentTime; v.g.gain.cancelScheduledValues(t); v.g.gain.setTargetAtTime(0, t, fade / 4); try { v.src?.stop(t + fade); } catch { /* it has not begun */ } v.src = null; v.key = v.name = ''; v.level = 0; v.until = t + fade; };

  /** A slot for something that happens; louder than what it takes the place of, or none. */
  function slot(level, t, meek = false) { // meek: only a free one, or that of another step
    let v = null, least = Infinity; for (const h of hits) { if (h.until <= t) { v = h; break; } if (h.level < least) { least = h.level; v = h; } }
    if (v.until > t) { if (v.level > level || (meek && !v.foot)) return null; try { v.src?.stop(); } catch { /* over */ } for (const s of v.more) try { s.stop(); } catch { /* over */ } }
    v.more.length = 0; v.foot = meek; return v;
  }
  /** The small voices inside one voice, a gain and a dullness each: made when it first carries a step, then used again. */
  const partsOf = (v) => (v.parts ??= Array.from({ length: LAYERS }, () => { const g = gain(v.dull, 0), dull = C.createBiquadFilter(); dull.type = 'lowpass'; dull.Q.value = 0.4; dull.connect(g); return { g, dull }; }));
  function ready(v, level, pan, dull, bus, t) { onto(v, bus); v.level = level; v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(level, t); v.pan.pan.value = pan; v.dull.frequency.value = Math.min(dull, C.sampleRate * 0.45); }

  const api = {
    context: C, buses, music, need, holds, hits, bank: BANK,
    ready: (g) => { need(g); return files.get(g).ready; },
    buffer: bufferOf,
    /** Loudness of everything, music, effects; over fade s. */
    level(which, v, fade = 0.4) { const p = { all: out, game, effects, bed, music, ui }[which].gain; p.setTargetAtTime(v, C.currentTime, fade / 3); },
    hit(name, level, rate = 1, pan = 0, dull = 15000, bus = 'near') {
      if (level < QUIET) return false; const b = bufferOf(name); if (!b) return false; const t = C.currentTime, v = slot(level, t); if (!v) return false; ready(v, level, pan, dull, bus, t); start(v, b, name, rate); return true;
    },
    /** Something that is held: back comes what `let` needs to end it, or null. Nothing that merely happens takes its voice away. long: it ends by itself after so many s. */
    hold(name, level, rate = 1, pan = 0, dull = 15000, bus = 'near', long = Infinity) {
      if (level < QUIET) return null; const b = bufferOf(name); if (!b) return null; const t = C.currentTime, v = slot(level + 1, t); if (!v) return null; ready(v, level, pan, dull, bus, t); const src = start(v, b, name, rate); v.level = level + 1; if (long < Infinity) api.let(v, src, 0.09, long); return v;
    },
    /** It ends, `after` s from now, within `fade` s; src: what sounded in it then (its voice may have gone to another since). */
    let(v, src, fade = 0.09, after = 0) { const t = C.currentTime; if (v.src !== src || v.until <= t) return; v.g.gain.setTargetAtTime(0, t + after, fade / 4); try { src.stop(t + after + fade); } catch { /* over */ } v.until = Math.min(v.until, t + after + fade); },
    /** Many short ones after each other in one voice: fill(put), put(name, seconds from now, rate). Somebody speaks. */
    phrase(fill, level, pan = 0, dull = 15000, bus = 'near') {
      if (level < QUIET || !bufferOf('syl_plain')) return false; const t = C.currentTime, v = slot(level, t); if (!v) return false; ready(v, level, pan, dull, bus, t);
      fill((name, after, rate) => { const b = bufferOf(name); if (b) v.more.push(start(v, b, name, rate, t + after)); }); return true;
    },
    /** A footstep: all pieces of a plan of src/footsteps.js in one voice. It takes nothing else's voice away. */
    step(p, level, pan = 0, dull = 15000, bus = 'near') {
      if (level < QUIET) return false; const t = C.currentTime, v = slot(level, t, true); if (!v) return false; ready(v, level, pan, dull, bus, t); const parts = partsOf(v); let until = 0;
      for (let i = 0; i < p.n; i++) { const b = bufferOf(p.name[i]); if (!b) continue; const q = parts[i]; q.g.gain.cancelScheduledValues(t); q.g.gain.setValueAtTime(p.gain[i], t); q.dull.frequency.value = Math.min(p.dull[i], C.sampleRate * 0.45); v.more.push(start(v, b, p.name[i], p.rate[i], t + p.after[i], p.take[i], q.dull)); until = Math.max(until, v.until); }
      v.until = until; return until > 0;
    },
    begin() { n = 0; },
    want(key, name, level, rate = 1, pan = 0, dull = 15000, bus = 'bed') { if (level < QUIET || n >= WANTS) return; const w = wants[n++]; w.key = key; w.name = name; w.gain = level; w.rate = rate; w.pan = pan; w.dull = dull; w.bus = bus; w.taken = false; },
    end() {
      const t = C.currentTime;
      while (n > LIMIT.holds) { let k = 0, least = Infinity; for (let i = 0; i < n; i++) { let g = wants[i].gain; for (const v of holds) if (v.key === wants[i].key) g *= 1.3; if (g < least) { least = g; k = i; } } const w = wants[k]; wants[k] = wants[n - 1]; wants[n - 1] = w; n--; } // who has a voice keeps it a little longer
      for (const v of holds) if (v.src) { let w = null; for (let i = 0; i < n; i++) if (!wants[i].taken && wants[i].key === v.key && wants[i].name === v.name) { w = wants[i]; break; } if (!w) stop(v, 0.5); else { w.taken = true; set(v, w, t, 0.12); if (t > v.turn) melt(v, t); } }
      for (let i = 0; i < n; i++) { const w = wants[i]; if (w.taken) continue; let v = null; for (const h of holds) if (!h.src && h.until <= t) { v = h; break; } if (!v) break; const b = bufferOf(w.name); if (!b) continue; onto(v, w.bus); v.key = w.key; v.pan.pan.value = w.pan; v.dull.frequency.value = Math.min(w.dull, C.sampleRate * 0.45); for (let k = 0; k < 2; k++) { const g = v.in[k].gain; g.cancelScheduledValues(t); g.setValueAtTime(k === v.side ? 1 : 0, t); } start(v, b, w.name, w.rate); v.turn = Infinity; melt(v, t); v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(0, t); set(v, w, t, 0.18); }
    },
    get count() { const t = C.currentTime; let k = 0; for (const v of holds) if (v.src || v.until > t) k++; for (const v of hits) if (v.until > t) k++; return k; },
    get peak() { return guard.reduction; },
  };
  function set(v, w, t, k) {
    const c = Math.abs(w.gain - v.level); if (c > 0.002 || c > 0.05 * v.level) { v.g.gain.setTargetAtTime(w.gain, t, k); v.level = w.gain; } const p = v.src.playbackRate;
    if (Math.abs(p.value - w.rate) > 0.003) p.setTargetAtTime(w.rate, t, 0.08); if (Math.abs(v.pan.pan.value - w.pan) > 0.01) v.pan.pan.setTargetAtTime(w.pan, t, 0.06);
    const d = Math.min(w.dull, C.sampleRate * 0.45); if (Math.abs(v.dull.frequency.value - d) > 40) v.dull.frequency.setTargetAtTime(d, t, 0.1);
  }
  return api;
}
