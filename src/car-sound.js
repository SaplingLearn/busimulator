// The cars as one hears them: the engine and the tyres of the one the player drives, made while it drives, everybody's horns, and the bike's ahooga.
//
//   const K = createCarSound({ context, to })     to: the node it all goes into (src/sound-engine.js, buses.near)
//   K.take(body, seed)                            the player gets into it: its recordings are fetched. K.leave()
//   K.on                                          it can be heard here (else src/sound.js has its older, simpler motor)
//   K.key(yes)                                    the motor starts, stops
//   K.set(motor, v, rubber, air, thrust)          every picture
//   K.horn(down)                                  the key: once its horn, twice quickly its tune. K.tune: one is playing
//   K.honk(body, level, pan, dull, s)             somebody else's, short
//   K.ahooga()                                    a bike's bell, twice quickly
//   K.update()                                    every picture: what ends, what goes on
//
// What makes the engine (src/car-voice.js) runs in the browser's sound thread, so a slow picture is never heard. Everything is fetched when it is first
// needed: a car is some 300 KB. Whatever fails is silent.
import { HELD, LEAST, SECONDS, VERSION } from './car-clips.js';
import { makeCarVoice } from './car-voice.js';
import { voiceOf } from './car-voices.js';

const RATE = 32000, TWICE = 0.34, PLASMA = ['evmotor', 'evdown', 'coil', 'arcs', 'sparks', 'plasma', 'evstart'];
export const LEVEL = { car: 0.9, horn: 0.8 };
/** Which recordings a car needs. */
export function needs(spec) { const l = new Set(['corner', 'burnout', ...(spec.tyre?.takes ?? [])]); if (spec.of === 'plasma') for (const n of PLASMA) l.add(n); else for (const n of [spec.of, spec.with, spec.rest, spec.start]) if (n) l.add(n); return [...l]; }
const nameOf = (body) => (body === 'articF' ? 'articR' : body);
/** The sound thread's side: gets recordings, a car, the key and what it does; one car fades into the next. A sample that is no number would silence every
 *  sound of the game (the browser's filters keep it for good): such a voice is made anew. */
export const threadText = () => `const make=(${makeCarVoice});registerProcessor('car',class extends AudioWorkletProcessor{constructor(){super();this.V=this.old=null;this.B={};this.f=0;this.b=new Float32Array(128);this.port.onmessage=({data:d})=>{if(d.bank)Object.assign(this.B,d.bank);else if(d.spec){this.old=this.V;this.f=1;this.S=d;this.V=make(sampleRate,d.spec,d.seed,this.B);if(d.on)this.V.start()}else if(d.key!==undefined)this.V?.[d.key?'start':'stop']();else if(d.off)this.V=this.old=null;else this.V?.set(d)}}process(i,[[o]]){if(!o)return true;if(this.V){this.V.fill(o);if(!Number.isFinite(o[o.length-1])){const on=this.V.on;o.fill(0);this.V=make(sampleRate,this.S.spec,this.S.seed+1,this.B);if(on)this.V.start()}}if(this.old){const b=this.b;this.old.fill(b);if(!Number.isFinite(b[127]))b.fill(0);for(let k=0;k<o.length;k++){this.f-=.0004;const a=Math.max(0,this.f);o[k]=o[k]*(1-a)+b[k]*a}if(this.f<=0)this.old=null}return true}})`;

export function createCarSound({ context: C, to, base = '/', load = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${r.status}`); return r; }).then((r) => (/json/.test(url) ? r.json() : r.arrayBuffer())), random = Math.random }) {
  const at = (file) => `${base}sound/cars/${file}?v=${VERSION}`, can = !!(C.audioWorklet || C.createScriptProcessor);
  let node = null, send = null, opening = null, broken = !can, body = '', spec = null, seed = 0, runs = false, sent = false, joined = false, leftAt = Infinity;
  const have = new Set(), asked = new Map(), D = { revs: 26, load: 0, v: 0, slip: 0, side: 0, spin: 0, air: 0, thrust: 0 };
  const near = C.createGain(); near.gain.value = LEVEL.car; near.connect(to);

  // ---- engine and tyres ----------------------------------------------------------------------------------------------------------------
  async function thread1() { // in the sound thread; where there is none (an old browser, a page that is not https) in this one
    if (C.audioWorklet) try { const url = URL.createObjectURL(new Blob([threadText()], { type: 'text/javascript' })); await C.audioWorklet.addModule(url); URL.revokeObjectURL(url); node = new AudioWorkletNode(C, 'car', { numberOfInputs: 0, outputChannelCount: [1] }); send = (d, over) => node.port.postMessage(d, over ?? []); return; } catch { /* the other way */ }
    if (!C.createScriptProcessor) throw new Error('no way to make sound'); let V = null, last = null; const B = {}, anew = (on) => { const v = makeCarVoice(C.sampleRate, last.spec, last.seed + 1, B); if (on) v.start(); return v; }; node = C.createScriptProcessor(1024, 0, 1); node.onaudioprocess = (e) => { const o = e.outputBuffer.getChannelData(0); if (V) { V.fill(o); if (!Number.isFinite(o[o.length - 1])) { o.fill(0); V = anew(V.on); } } else o.fill(0); };
    send = (d) => { if (d.bank) Object.assign(B, d.bank); else if (d.spec) { last = d; V = makeCarVoice(C.sampleRate, d.spec, d.seed, B); if (d.on) V.start(); } else if (d.key !== undefined) V?.[d.key ? 'start' : 'stop'](); else if (d.off) V = null; else V?.set(d); };
  }
  let tracks = null; const decode = async (b) => { const O = C.sampleRate === RATE || !globalThis.OfflineAudioContext ? C : new OfflineAudioContext(1, 8, RATE); return O.decodeAudioData(b); };
  const record = (n) => { if (!asked.has(n)) asked.set(n, Promise.all([load(at(`${n}.mp3`)).then(decode), (tracks ??= load(at('tracks.json')))]).then(([b, T]) => { const x = b.getChannelData(0).slice(); send({ bank: { [n]: { x, sr: b.sampleRate, ...(T[n] ?? {}) } } }, [x.buffer]); have.add(n); }).catch((e) => { asked.delete(n); tracks = null; throw e; })); return asked.get(n); };
  async function take(name, id = 0) {
    name = nameOf(name); spec = voiceOf(name)?.engine ?? null; body = name; seed = id; runs = false; sent = false; leftAt = Infinity; if (!spec || broken) return; const mine = spec; clip(`${name}-e`).then(() => clip(`${name}-t`)).catch(() => {});
    try { await (opening ??= thread1()); } catch { broken = true; return; }
    if (!joined) { node.connect(near); joined = true; }
    for (let k = 0; k < 3 && spec === mine; k++) try { await Promise.all(needs(mine).map(record)); break; } catch { await new Promise((r) => setTimeout(r, 1500)); }
    if (spec !== mine || !needs(mine).every((n) => have.has(n))) return; D.v = D.load = D.slip = D.side = D.spin = D.air = D.thrust = 0; send({ spec: mine, seed: (id % 997) + 1, on: runs }); sent = true;
  }
  function key(yes) { if (runs === yes) return; runs = yes; if (sent) send({ key: yes }); }
  function leave() { key(false); spec = null; leftAt = C.currentTime + 4; if (H.s) hush(0.5); H.down = false; }
  function set(motor, v, R, air = 0, thrust = 0) { if (!sent || !Number.isFinite(motor.revs + motor.load + v + R.slip + R.side + R.spin + air + thrust)) return; D.revs = motor.revs; D.load = motor.load; D.v = v; D.slip = R.slip; D.side = Math.max(R.side, R.tail ?? 0); D.spin = R.spin; D.air = air; D.thrust = thrust; send(D); }

  // ---- horns and tunes -----------------------------------------------------------------------------------------------------------------
  const clips = new Map(), H = { n: '', s: null, g: null, down: false, tune: false, held: false, least: 0, ring: 0.1, from: 0, end: 0, again: 0, me: 0 }; let echo = null, lastE = -9, lastBell = -9;
  function clip(n) { let c = clips.get(n); if (!c) { c = { b: null, p: null }; c.p = load(at(`${n}.mp3`)).then((b) => C.decodeAudioData(b)).then((b) => (c.b = b)).catch((e) => { clips.delete(n); throw e; }); clips.set(n, c); } return c.p; }
  /** A street answers: three walls, each duller. */
  function street() { echo = C.createGain(); echo.gain.value = 0.2; for (const [s, g] of [[0.11, 0.5], [0.19, 0.32], [0.31, 0.2]]) { const d = C.createDelay(1), l = C.createBiquadFilter(), q = C.createGain(); d.delayTime.value = s; l.frequency.value = 2200; q.gain.value = g; echo.connect(d); d.connect(l); l.connect(q); q.connect(to); } }
  function hush(t = 0.07) { const { s, g } = H; H.s = H.g = null; H.tune = false; if (!s) return; g.gain.cancelScheduledValues?.(C.currentTime); g.gain.setTargetAtTime(0, C.currentTime, t / 2); try { s.stop(C.currentTime + t * 4); } catch { /* over */ } }
  function blow(n, tune) {
    const me = ++H.me, asked1 = C.currentTime; H.again = 0; const go = (b) => {
      if (H.me !== me || C.currentTime - asked1 > 2.5) return; const t = C.currentTime, flows = n === 'boxtruck-t' && H.n === 'boxtruck-e' && !!H.s; hush(flows ? 0.3 : 0.02); if (!echo && C.createDelay) street(); // (that tune grows out of the chord that sounds)
      const s = C.createBufferSource(), g = C.createGain(), r = tune || LEAST[n] ? 1 : 1 + (random() - 0.5) * 0.012; s.buffer = b; s.playbackRate.value = r; if (flows) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(LEVEL.horn, t + 0.25); } else g.gain.setValueAtTime(LEVEL.horn, t);
      s.connect(g); g.connect(to); if (echo) g.connect(echo); s.start(t); H.n = n; H.s = s; H.g = g; H.tune = tune; H.held = HELD.has(n); H.least = LEAST[n] ?? 0.24; H.ring = LEAST[n] ? 0.5 : 0.1; H.from = t; H.end = t + (SECONDS[n] ?? 20) / r;
    }, c = clips.get(n); if (c?.b) go(c.b); else clip(n).then(go).catch(() => {});
  }
  function horn(down) {
    H.down = down; if (!down || !body) return ''; const t = C.currentTime, two = t - lastE < TWICE; lastE = two ? -9 : t; blow(`${body}-${two ? 't' : 'e'}`, two); return two ? 'tune' : 'horn';
  }
  function update() {
    const t = C.currentTime; if (H.s) { if (t >= H.end) { const more = H.down && !H.held && !H.tune; H.s = H.g = null; H.tune = false; if (more) H.again = t + 0.18; } else if (H.held && !H.down && t - H.from >= H.least) hush(H.ring); }
    if (H.again && t >= H.again) { H.again = 0; if (H.down) blow(H.n, false); }
    if (t > leftAt) { leftAt = Infinity; if (joined) { send({ off: 1 }); node.disconnect(); joined = false; sent = false; } } // (it costs nothing any more)
  }
  function single(n, level, pan, dull, long, late) {
    const from = C.currentTime, go = (b) => { const t = C.currentTime; if (t - from > late) return; const s = C.createBufferSource(), g = C.createGain(), p = C.createStereoPanner(), l = C.createBiquadFilter(), end = Math.min(long, SECONDS[n] ?? long); s.buffer = b; l.type = 'lowpass'; l.frequency.value = Math.min(dull, C.sampleRate * 0.45); p.pan.value = pan; g.gain.setValueAtTime(level, t); if (end === long) g.gain.setTargetAtTime(0, t + long, 0.05); s.connect(l); l.connect(g); g.connect(p); p.connect(to); s.start(t); s.stop(t + end + 0.3); s.onended = () => p.disconnect(); };
    const c = clips.get(n); if (c?.b) go(c.b); else clip(n).then(go).catch(() => {});
  }
  return {
    take, key, leave, set, horn, update, clip, get on() { return !broken && !!spec; }, get ready() { return sent; }, get tune() { return H.tune; }, get playing() { return H.s ? H.n : ''; }, get body() { return body; },
    honk(name, level, pan = 0, dull = 15000, s = 0.6) { const n = `${nameOf(name)}-e`; if (SECONDS[n]) single(n, level * LEVEL.horn, pan, dull, Math.max(s, LEAST[n] ? 1.5 : 0), 1.2); },
    /** The bell was rung; the second time quickly it is an old car's horn. */
    bell() { const t = C.currentTime, two = t - lastBell < TWICE; lastBell = two ? -9 : t; if (two) single('bike-ahooga', LEVEL.horn, 0, 15000, 9, 2.5); else clip('bike-ahooga').catch(() => {}); return two; },
  };
}
