// An AudioContext for plain node that works out what would be heard, sample by sample, each sound's share by itself: no browser, nothing is played.
// Only what src/sound-engine.js and src/sound-music.js use. The compressor at the end is left out (it only works over -9 dB).
//
//   const C = offline({ groups, bank })     groups { street: Float32Array, ... } at 32 kHz; bank: BANK of src/sound-bank.js
//   C.run(seconds, take)                    goes on; take(stems: Map name -> [left, right], n) for each block of BLOCK samples (the arrays are used again)
export const RATE = 32000, BLOCK = 256;

class Param {
  constructor(C, v) { this.C = C; this.v = v; this.was = v; this.q = []; this.goal = v; this.k = 0; this.t = 0; }
  get value() { return this.v; }
  set value(v) { this.v = this.was = v; this.k = 0; }
  add(e) { let i = this.q.length; while (i && this.q[i - 1].t > e.t) i--; this.q.splice(i, 0, e); return this; }
  setValueAtTime(v, t) { return this.add({ t, v, s: 1 }); }
  setTargetAtTime(v, t, k) { return this.add({ t, v, k: Math.max(1e-5, k) }); }
  linearRampToValueAtTime(v, t) { return this.add({ t, v, l: 1 }); }
  cancelScheduledValues(t) { this.q = this.q.filter((e) => e.t < t); return this; }
  /** To the end of the block. */
  to(t) {
    this.was = this.v; const { q } = this; let a = this.t;
    const glide = (b) => { if (this.k && b > a) this.v = this.goal + (this.v - this.goal) * Math.exp(-(b - a) / this.k); a = Math.max(a, b); };
    while (q.length && q[0].t <= t) { const e = q.shift(); glide(e.t); if (e.k) { this.goal = e.v; this.k = e.k; } else { this.v = e.v; this.k = 0; } }
    if (q.length && q[0].l && !this.k) { const e = q[0]; if (e.t > a) this.v += (e.v - this.v) * Math.min(1, (t - a) / (e.t - a)); } else glide(t);
    this.t = t;
  }
}
export function offline({ groups, bank }) {
  let now = 0; const log = [], live = new Set(), nodes = new Set(), at = {};
  for (const [name, b] of Object.entries(bank)) for (const [from, long] of b.at) (at[b.g] ??= []).push([from, from + long, b.g === 'music' ? 'music' : name]);
  const nameOf = (g, t) => { if (!at[g]) return g; for (const [a, b, n] of at[g]) if (t >= a - 1e-4 && t < b) return n; return g; };
  const node = (kind, params) => { const n = { kind, out: null, in: new Map(), mem: new Map(), used: new Set(), connect(o) { n.out = o; return o; }, disconnect() { n.out = null; }, ...params }; nodes.add(n); return n; };
  const P = (v) => new Param(C, v), depth = (n) => { let d = 0; for (let m = n.out; m; m = m.out) d++; return d; };
  const into = (n, stem) => { let b = n.in.get(stem); if (!b) n.in.set(stem, (b = [new Float32Array(BLOCK), new Float32Array(BLOCK)])); if (!n.used.has(stem)) { b[0].fill(0); b[1].fill(0); n.used.add(stem); } return b; };
  const C = {
    log, // everything that was begun: [when, what, from where in its file]
    get currentTime() { return now; }, sampleRate: RATE, state: 'running', destination: node('end', {}), resume: async () => {}, suspend: async () => {},
    createGain: () => node('gain', { gain: P(1) }), createStereoPanner: () => node('pan', { pan: P(0) }), createBiquadFilter: () => node('low', { frequency: P(350), Q: P(1), type: 'lowpass' }),
    createDynamicsCompressor: () => node('same', { threshold: P(0), knee: P(0), ratio: P(0), attack: P(0), release: P(0), reduction: 0 }),
    decodeAudioData: async (g) => ({ g, x: groups[g] ?? new Float32Array(RATE) }),
    createBufferSource() {
      const s = { buffer: null, playbackRate: P(1), loop: false, loopStart: 0, loopEnd: 0, out: null, connect(o) { s.out = o; return o; }, disconnect() { s.out = null; }, from: 0, end: Infinity, p: 0, stem: '',
        start(t = now, off = 0, long = Infinity) { s.from = Math.max(now, t); s.p = off * RATE; s.last = s.loop ? Infinity : (off + long) * RATE; s.stem = nameOf(s.buffer.g, off); live.add(s); log.push([s.from, s.stem, off]); }, stop(t = now) { s.end = Math.min(s.end, Math.max(now, t)); } };
      return s;
    },
    run(seconds, take) {
      for (let k = Math.round((seconds * RATE) / BLOCK); k > 0; k--) {
        const next = now + BLOCK / RATE; for (const n of nodes) { n.used.clear(); n.gain?.to(next); n.pan?.to?.(next); n.frequency?.to(next); }
        for (const s of live) {
          if (s.end <= now || s.p >= s.last) { live.delete(s); continue; } s.playbackRate.to(next); if (s.from >= next || !s.out) continue; const b = into(s.out, s.stem)[0], x = s.buffer.x, r = s.playbackRate.v, L0 = s.loopStart * RATE, L1 = s.loopEnd * RATE, e = Math.min(BLOCK, Math.ceil((s.end - now) * RATE));
          for (let i = Math.max(0, Math.round((s.from - now) * RATE)); i < e && s.p < s.last; i++) { const j = s.p | 0, u = s.p - j, a = x[j] ?? 0; b[i] += a + ((x[j + 1] ?? 0) - a) * u; s.p += r; if (s.loop && s.p >= L1) s.p -= L1 - L0; }
        }
        const order = [...nodes].filter((n) => n.used.size && n.out).map((n) => [depth(n), n]).sort((a, b) => b[0] - a[0]);
        for (let i = 0; i < order.length; i++) {
          const n = order[i][1], o = n.out; for (const stem of n.used) {
            const [l, r] = n.in.get(stem), first = !o.used.has(stem), [L, R] = into(o, stem);
            if (n.kind === 'gain') { const a = n.gain.was, d = (n.gain.v - a) / BLOCK; if (a || d) for (let q = 0; q < BLOCK; q++) { const g = a + d * q; L[q] += l[q] * g; R[q] += r[q] * g; } }
            else if (n.kind === 'pan') { const a = (n.pan.v + 1) * Math.PI / 4, g = Math.cos(a), h = Math.sin(a); for (let q = 0; q < BLOCK; q++) { L[q] += l[q] * g; R[q] += l[q] * h; } } // (what comes to one is mono)
            else if (n.kind === 'low') { let m = n.mem.get(stem); if (!m) n.mem.set(stem, (m = new Float64Array(8))); const w = 2 * Math.PI * Math.min(0.49, n.frequency.v / RATE), c = Math.cos(w), al = Math.sin(w) / (2 * 10 ** (n.Q.v / 20)), a0 = 1 + al, b1 = (1 - c) / a0, b0 = b1 / 2, a1 = (-2 * c) / a0, a2 = (1 - al) / a0;
              [[l, L, 0], [r, R, 4]].forEach(([x, y, z]) => { for (let q = 0; q < BLOCK; q++) { const v = b0 * x[q] + b1 * m[z] + b0 * m[z + 1] - a1 * m[z + 2] - a2 * m[z + 3]; m[z + 1] = m[z]; m[z] = x[q]; m[z + 3] = m[z + 2]; m[z + 2] = v; y[q] += v; } }); }
            else for (let q = 0; q < BLOCK; q++) { L[q] += l[q]; R[q] += r[q]; }
            if (first && o.out && !order.some((x) => x[1] === o)) { const d = depth(o); let j = i + 1; while (j < order.length && order[j][0] >= d) j++; order.splice(j, 0, [d, o]); }
          }
        }
        now = next; const D = C.destination, out = new Map(); for (const stem of D.used) out.set(stem, D.in.get(stem)); take(out, BLOCK);
      }
    },
  };
  return C;
}

/** The files of public/sound/ as they were before they were packed: out of the recipes, without ffmpeg. */
export async function recipes(bank) {
  const { EFFECTS } = await import('./effects.mjs'), { FUNNY } = await import('./funny.mjs'), { INSTRUMENTS } = await import('./instruments.mjs'), { BALANCE } = await import('./groups.mjs'), all = { ...EFFECTS, ...FUNNY, ...INSTRUMENTS }, groups = {};
  for (const [name, b] of Object.entries(bank)) b.at.forEach(([from, long], i) => { const n = Math.ceil((from + long + 0.3) * RATE); if (!groups[b.g] || groups[b.g].length < n) { const y = new Float32Array(n + RATE * 20); if (groups[b.g]) y.set(groups[b.g]); groups[b.g] = y; } const x = all[name].x[i]; let g = BALANCE[name] ?? 1, top = 0; for (const v of x) top = Math.max(top, Math.abs(v)); if (g !== 1) g = Math.min(g, 0.92 / top); const o = Math.round(from * RATE); for (let k = 0; k < x.length; k++) groups[b.g][o + k] = x[k] * g; });
  return groups;
}

// ---- numbers about a curve of loudness ------------------------------------------------------------------------------------------------
export const dB = (p) => 10 * Math.log10(p + 1e-12);
/** The strongest period in a curve (its trend over 60 s taken away): [seconds, correlation 0..1] among least..most seconds; only true tops count. */
export function period(curve, step, least = 1.5, most = 60) {
  { let m = 0; for (const q of curve) m = Math.max(m, q); if (m > 0) curve = Float64Array.from(curve, (q) => q / m); } // (quiet ones count like loud ones)
  const n = curve.length, w = Math.round(60 / step), x = new Float64Array(n); let s = 0, a = 0, b = 0;
  for (let i = 0; i < n; i++) { while (b < Math.min(n, i + (w >> 1))) s += curve[b++]; while (a < i - (w >> 1)) s -= curve[a++]; x[i] = curve[i] - s / (b - a); }
  let v = 0; for (const q of x) v += q * q; if (v < 1e-9) return [0, 0]; const c = (k) => { let t = 0, p = 0, q = 0; for (let i = 0; i + k < n; i++) { t += x[i] * x[i + k]; p += x[i] ** 2; q += x[i + k] ** 2; } return t / Math.sqrt(p * q || 1); };
  let best = [0, 0], low = 1, p = c(0), q = c(1); for (let k = 1; k * step < most && k < n / 3; k++) { const r = c(k + 1); low = Math.min(low, q); if (k * step >= least && q > p && q >= r && q - Math.max(0, low) > best[1]) best = [k * step, q - Math.max(0, low)]; p = q; q = r; }
  return best;
}
/** How much like noise: 1 white, 0 a pure tone (geometric over arithmetic mean of the power in 100 .. 8000 Hz). */
export function flatness(x) {
  const N = 2048, P = new Float64Array(N / 2); for (let o = 0; o + N <= x.length; o += N * 4) { const re = new Float64Array(N), im = new Float64Array(N); for (let i = 0; i < N; i++) re[i] = x[o + i] * (0.5 - 0.5 * Math.cos((2 * Math.PI * i) / N)); fft(re, im); for (let i = 0; i < N / 2; i++) P[i] += re[i] ** 2 + im[i] ** 2; }
  let g = 0, a = 0, n = 0; for (let i = Math.round((100 / RATE) * N); i < (8000 / RATE) * N; i++) { g += Math.log(P[i] + 1e-20); a += P[i]; n++; } return Math.exp(g / n) / (a / n + 1e-20);
}
function fft(re, im) { const n = re.length; for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j], re[i]]; [im[i], im[j]] = [im[j], im[i]]; } } for (let l = 2; l <= n; l <<= 1) { const w = (-2 * Math.PI) / l; for (let i = 0; i < n; i += l) for (let k = 0; k < l / 2; k++) { const c = Math.cos(w * k), s = Math.sin(w * k), a = i + k, b = a + l / 2, x = re[b] * c - im[b] * s, y = re[b] * s + im[b] * c; re[b] = re[a] - x; im[b] = im[a] - y; re[a] += x; im[a] += y; } } }
