// What a car sounds like from its driver's seat: real engines and real tyres (tools/sound/takes.mjs), cut into short pieces that are laid over each
// other while it drives, each taken from where the recorded engine turned as fast as this one does now. No piece follows another twice, so nothing
// comes round again. Pure; one self-contained function, so that an AudioWorklet can have its text.
//
//   const V = makeCarVoice(sampleRate, spec, seed, bank)      spec: src/car-voices.js; bank: { name: { x: Float32Array, sr, hop?, f?, pull?, level? } }
//   V.set({ revs, load, v, slip, side, spin })          revs: firings a second; load 0..1; v: m/s; slip: wheels that stand, side: that slide
//                                                       sideways, spin: that turn too fast, each 0..1. As often as one likes
//   (and for the car that flies: air 0..1 off the ground, thrust 0..1)
//   V.start(); V.stop()                                 the key
//   V.fill(out)                                         the next samples (Float32Array)
export function makeCarVoice(SR, spec, seed = 1, bank = {}) {
  const STEP = 32, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let s0 = (seed * 2654435761) >>> 0; const rnd = () => { s0 = (s0 + 0x6d2b79f5) >>> 0; let t = Math.imul(s0 ^ (s0 >>> 15), 1 | s0); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let w = (seed * 48271 + 11) | 1; const hiss = () => { w ^= w << 13; w ^= w >>> 17; w ^= w << 5; return w / 2147483648; }; // quick white noise
  function filter() { let a = 0, b = 0, g = 0.1, k = 1, h = 1; const run = (x) => { const v3 = x - b, v1 = h * (a + g * v3), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; run.b = v1; return v2; }; return { set(f, q = 0.7) { g = Math.tan((Math.PI * clamp(f, 10, SR * 0.45)) / SR); k = 1 / q; h = 1 / (1 + g * (g + k)); }, low: run, high(x) { const l = run(x); return x - k * run.b - l; }, band(x) { run(x); return run.b * k; } }; }
  /** A value that wanders between -1 and 1, never in a rhythm. */
  function drift(quick) { let a = 0, b = rnd() * 2 - 1, t = 0, n = 1; return () => { if ((t += STEP / SR) > n) { t = 0; n = quick * (0.4 + 1.4 * rnd()); a = b; b = rnd() * 2 - 1; } const u = t / n; return a + (b - a) * u * u * (3 - 2 * u); }; }
  const want = { revs: 26, load: 0, v: 0, slip: 0, side: 0, spin: 0, air: 0, thrust: 0 }, now = { ...want }; let on = false, power = 0, since = 99, ended = 99;
  const read = (x, p) => { const i = p | 0, u = p - i, a = x[i - 1] ?? 0, b = x[i] ?? 0, c = x[i + 1] ?? 0, d = x[i + 2] ?? 0; return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a))); };

  // ---- the engine -------------------------------------------------------------------------------------------------------------------
  /** One recording. small: over 1 it is played quicker (a smaller engine: every tone of its pipes higher), under 1 slower. next(): the next sample at f firings a second. */
  function player(R, small) {
    const N = R.f.length, G = [0, 1].map(() => ({ p: 0, i: 0, n: 1, on: false, g: 0, r: 1, f0: 30 })), was = new Float32Array(N).fill(-99); let left = 0, k = 0, f = 26, load = 0, time = 0;
    const revsAt = (p) => { const u = p / R.sr / R.hop, i = clamp(u | 0, 0, N - 2), a = R.f[i], b = R.f[i + 1]; return a && b ? a + (b - a) * (u - i) : a || b; };
    function choose() { // where it turned about as fast, pulled about as hard, and what was not heard just now
      const to = f / small; let best = 1e9, at = 1; for (let i = 2; i < N - 9; i++) { const a = R.f[i]; if (!a || !R.f[i + 5]) continue; const d = Math.abs(Math.log(a / to)), c = Math.max(0, d - 0.05) * 9 + d + Math.abs(R.pull[i] - load) * 0.35 + 0.5 * Math.exp((was[i] - time) / 1.2) + rnd() * 0.16; if (c < best) { best = c; at = i; } }
      for (let i = Math.max(0, at - 4); i < Math.min(N, at + 5); i++) was[i] = time; return at;
    }
    function begin() {
      const g = G[k ^= 1], o = G[k ^ 1], i = choose(), f0 = R.f[i]; let p = (i * R.hop) * R.sr; g.f0 = f0; g.r = f / f0;
      if (o.on) { // slid along by up to one firing, to where its beat falls in with that of the piece before
        const one = R.sr / f0, M = 48, hop = (one * 1.6) / M; let best = -1e9, to = p; for (let q = 0; q < 56; q++) { const p1 = p + (q / 56) * one * 1.02; let c = 0, e = 1e-9; for (let j = 0; j < M; j++) { const a = R.x[(p1 + j * hop) | 0] ?? 0, b = R.x[(o.p + j * hop * (o.f0 / f0)) | 0] ?? 0; c += a * b; e += a * a; } c /= Math.sqrt(e); if (c > best) { best = c; to = p1; } } p = to;
      }
      const s = clamp(6.5 / f, 0.11, 0.24) * (0.9 + 0.25 * rnd()), room = ((R.x.length - 8 - p) / R.sr) / Math.max(0.3, g.r); g.p = p; g.i = 0; g.n = Math.max(200, Math.round(Math.min(s, room) * SR)) & ~1; g.on = true; g.g = 0.1 / Math.pow(Math.max(0.004, R.level[i]), 0.92) * Math.pow(0.1, -0.08) ; left = g.n >> 1;
    }
    return { set(to, l) { f = to; load = l; time += STEP / SR; for (const g of G) if (g.on) { const a = revsAt(g.p) || g.f0; g.r += (clamp(f / a, 0.4, 2.6) - g.r) * 0.25; } },
      next() { if (left-- <= 0) begin(); let y = 0; for (const g of G) if (g.on) { const u = g.i / g.n, e = Math.sin(Math.PI * u); y += read(R.x, g.p) * e * e * g.g; g.p += (g.r * R.sr) / SR; if (++g.i >= g.n) g.on = false; } return y; } };
  }
  /** A recording heard once, from its beginning. */
  function once(R, rate) { let p = 0, on = false, q = 1e-6; for (const v of R.x) q += v * v; const g = 0.055 / Math.sqrt(q / R.x.length) / (spec.level ?? 1); return { go() { p = 0; on = true; }, off() { on = false; }, next() { if (!on) return 0; const y = read(R.x, p), s = p / R.sr; p += (rate * R.sr) / SR; if (p >= R.x.length - 3) on = false; return y * g * Math.min(1, s / 0.02); } }; }
  function burner(S) {
    const A = bank[S.of]?.f && player(bank[S.of], S.small ?? 1), B = S.with && bank[S.with]?.f ? player(bank[S.with], (S.small ?? 1) * (S.apart ?? 1)) : null, C = S.rest && bank[S.rest]?.f ? player(bank[S.rest], S.small ?? 1) : null, start = bank[S.start] && once(bank[S.start], S.small ?? 1), idle = S.idle ?? 26, hunt = drift(1.1), flow = drift(0.35);
    const warm = filter(), bite = filter(), roof = filter(), end = filter(); let f = idle, load = 0, g = 0, gw = 0, gb = 0, mix = 0, sg = 0, share = S.share ?? 0.5, low3 = 0; warm.set(130 * (S.small ?? 1), 0.7); bite.set(1500 * (S.small ?? 1), 0.6);
    if (!A) return null; return {
      start() { start?.go(); }, stop() { start?.off(); },
      step() {
        load += (now.load - load) * 0.06; const low = 1 - smooth(idle * 1.1, idle * 2, now.revs), up = smooth(idle, idle * 4.4, f); let to = Math.max(idle * (1 + 0.018 * hunt() * low), now.revs) * (1 + 0.004 * flow()); if (!on) to = idle * Math.max(0.35, 1 - ended / 0.7); f += (to - f) * (on ? 0.08 : 0.03);
        const cranks = start ? S.cranks ?? 0.75 : 0; mix = on ? smooth(cranks, cranks + 0.7, since + 0.02) : Math.max(0, 1 - ended / 0.55); sg = on ? 1 - smooth(cranks + 0.3, cranks + 1.3, since) : 0; if (now.revs > idle * 1.4) { mix = Math.max(mix, 0.8); sg *= 0.5; }
        A.set(f, load); B?.set(f, load); if (C) { C.set(f, load); low3 = 1 - smooth(34, 52, f / (S.small ?? 1)); } g = (0.46 + 0.34 * up) * (0.8 + 0.37 * load); gw = (S.deep ?? 0) * (0.6 + 0.4 * up); gb = (S.edge ?? 0) * (0.3 + 0.7 * load) * (0.5 + 0.5 * up); roof.set((2600 + 2200 * up + 6500 * load) * (S.open ?? 1), 0.6); end.set(30, 0.7);
      },
      next() { let x = low3 < 1 ? A.next() : 0; if (B) x = x * (1 - share) + B.next() * share; if (low3 > 0) x = x * Math.sqrt(1 - low3) + C.next() * Math.sqrt(low3); const y = end.high(roof.low(x + warm.low(x) * gw + bite.band(x) * gb)); return Math.tanh(y * g * mix * 5.2) * 0.62 + (sg > 0.001 && start ? start.next() * sg * (S.startLevel ?? 1) : 0); },
    };
  }

  // ---- plasma: an electric car's (spec.of 'plasma') ----------------------------------------------------------------------------------------------------------
  /** A steady recording that never comes round: pieces from anywhere in it, each sinking into the next, evened out. next(rate) */
  function steadyOf(R, least, most) {
    const two = [0, 1].map(() => ({ p: 0, i: 0, n: 0, f: 1 })), S = swells(R); let k = 0;
    return (rate) => {
      const t = two[k]; if (t.i >= t.n - t.f) { k ^= 1; const v = two[k], s = Math.min(least + (most - least) * rnd(), ((R.x.length - 9) / R.sr) * 0.9 / Math.max(0.3, rate) * 0.7); v.i = 0; v.n = Math.round(s * SR); v.f = Math.round(s * 0.35 * SR); v.p = 4 + rnd() * Math.max(0, R.x.length - 9 - s * 1.35 * rate * R.sr); }
      let y = 0; for (const v of two) if (v.i < v.n) { const i = v.i++, u = Math.min(1, i / v.f, (v.n - i) / v.f), a = Math.min(S.e.length - 2, v.p / S.h), j = a | 0; y += read(R.x, v.p) * Math.sin(u * 1.5708) * (S.e[j] + (S.e[j + 1] - S.e[j]) * (a - j)); v.p += (rate * R.sr) / SR; } return y;
    };
  }
  function plasma() {
    if (!bank.evmotor || !bank.coil) return null; const motor = steadyOf(bank.evmotor, 0.9, 1.9), coil = steadyOf(bank.coil, 1.2, 2.6), roar = bank.plasma && steadyOf(bank.plasma, 1.6, 3), arcs = bank.arcs && steadyOf(bank.arcs, 0.5, 1.4), sparks = bank.sparks && steadyOf(bank.sparks, 0.6, 1.8);
    const up = bank.evstart && once(bank.evstart, 0.92), down = bank.evdown && once(bank.evdown, 0.8), soft = filter(), glow = filter(), roof = filter(), sway = drift(1.1), flick = drift(0.16); let rm = 0.4, rc = 0.8, gm = 0, gc = 0, gr = 0, ga = 0, gs = 0, load = 0, mix = 0, sg = 0;
    return {
      start() { up?.go(); down?.off(); }, stop() { up?.off(); down?.go(); },
      step() {
        const v = Math.abs(now.v), fast = 1 - Math.exp(-v / 15), pull = Math.max(now.load, now.thrust), air = now.air; load += (pull - load) * (pull > load ? 0.03 : 0.012);
        rm += (0.36 + 1.25 * fast + 0.12 * load + 0.1 * air - rm) * 0.04; rc += (0.74 + 0.34 * fast + 0.2 * load + 0.03 * sway() - rc) * 0.03;
        gm = smooth(0.1, 3, v) * (0.34 + 0.4 * load) * (1 - 0.45 * air) + 0.1 * air; gc = 0.2 + 0.3 * load + 0.14 * fast + 0.12 * air; gr = 0.12 + 0.35 * load + 0.75 * air * (0.6 + 0.4 * now.thrust); ga = smooth(0.45, 0.95, load) * smooth(-0.2, 0.7, flick()) * 0.55; gs = 0.05 + 0.13 * load;
        mix = on ? smooth(0.7, 2, since) : Math.max(0, 1 - ended / 0.6); sg = on ? 1 - smooth(1.7, 2.6, since) : 1 - smooth(1.2, 1.9, ended); soft.set(1500 + 3200 * fast + 1500 * load, 0.6); glow.set(900 + 2600 * load + 900 * fast, 0.7); roof.set(5200 + 5500 * load, 0.6);
      },
      next() {
        const y = soft.low(motor(rm)) * gm + glow.low(coil(rc)) * gc + (roar ? roar(0.8 + 0.5 * now.thrust) * gr : 0) + (arcs && ga > 0.004 ? arcs(1) * ga : 0) + (sparks ? sparks(1.1) * gs : 0);
        return Math.tanh(roof.low(y) * mix * 3.1) * 0.62 + (sg > 0.001 ? ((on ? up?.next() : down?.next()) ?? 0) * sg : 0);
      },
    };
  }

  // ---- rubber -------------------------------------------------------------------------------------------------------------------------------------------
  // Real squeals, played on and on as they were recorded, each for a second or more, and one sinks into the next: short snippets sounded chopped. Their own
  // swells are evened out, so that only the car says how loud they are. A heavy car's are slower and so deeper, by the square root of what presses on its tyres.
  const heavy = spec.weight ?? 1, own4 = spec.tyre ?? {}, deep = (own4.pitch ?? 1) / Math.sqrt(heavy), KIND = own4.takes ? { side: own4.takes, slip: [...own4.takes].reverse(), spin: ['burnout', ...own4.takes] } : { side: ['corner'], slip: ['slide', 'corner', 'slide2'], spin: ['burnout', 'corner'] }, LAYERS = heavy > 1.6 ? [[1, 1], [0.6, 0.93], [0.5, 0.8]] : [[1, 1], [0.55, 0.94]], FADE = 0.32, QUICKEST = 1.02;
  const V = LAYERS.map(([g, r], at) => ({ g, r, at, n: 0, two: [0, 1].map(() => ({ R: null, p: 0, i: 0, n: 0, r: 1, f: 1 })), k: 0 })), flat = new Map();
  /** How loud a recording is, every hundredth of a second, over an eighth. */
  function swells(R) {
    if (flat.has(R)) return flat.get(R); const h = Math.round(R.sr / 100), n = Math.ceil(R.x.length / h), q = new Float32Array(n), e = new Float32Array(n + 2); for (let i = 0; i < n; i++) { let a = 0; for (let k = i * h; k < Math.min(R.x.length, (i + 1) * h); k++) a += R.x[k] * R.x[k]; q[i] = a / h; }
    let top = 0; for (let i = 0; i < n; i++) { let a = 0, w = 0; for (let d = -6; d <= 6; d++) if (q[i + d] !== undefined) { a += q[i + d]; w++; } e[i] = Math.sqrt(a / w); top = Math.max(top, e[i]); } for (let i = 0; i < n; i++) e[i] = 0.1 / Math.max(top * 0.12, e[i]); e[n] = e[n + 1] = e[n - 1]; const o = { e, h }; flat.set(R, o); return o;
  }
  const roll = filter(), roll2 = filter(), dull = filter(), tread = filter(), quake = drift(0.55); let cry = 0, kind = 'corner', rolls = 0, hums = 0, wob = 1, slow = 1;
  function piece(l) {
    const list = KIND[kind] ?? KIND.side, R = bank[list[(l.at + l.n++) % list.length]] ?? bank.corner; l.k ^= 1; const v = l.two[l.k]; v.R = R ?? null; v.i = 0; if (!R) { v.n = SR; return; }
    v.r = deep * l.r * (0.97 + 0.06 * rnd()); const all = (R.x.length - 8) / R.sr / (v.r * QUICKEST), s = Math.min(all * 0.98, 1.5 + 1.6 * rnd()); v.n = Math.round(s * SR); v.f = Math.round(Math.min(FADE, s * 0.3) * SR); v.p = 4 + rnd() * (all - s) * v.r * QUICKEST * R.sr; v.S = swells(R);
  }
  function tyreStep() {
    const v = now.v, m = (1 - now.air) * Math.max(now.slip, now.side * 0.9, now.spin), hot = m * smooth(0.6, 3.5, now.spin > 0.05 ? 6 : v), is = want.spin > Math.max(want.slip, want.side) ? 'spin' : want.slip >= want.side ? 'slip' : 'side';
    if (Math.max(want.slip, want.side, want.spin) > 0.05 && is !== kind) { kind = is; for (const l of V) { const q = l.two[l.k]; if (q.R && q.n - q.i > q.f) q.n = q.i + q.f; } } cry += (hot - cry) * (hot > cry ? 0.045 : 0.0075); wob = 1 + 0.09 * quake(); slow += (QUICKEST - 0.16 * (1 - smooth(2, 18, v)) - slow) * 0.01; dull.set((2600 + 3800 * smooth(0, 16, v)) / Math.sqrt(heavy), 0.6);
    rolls = (0.1 * smooth(0.4, 12, v) + 0.06 * smooth(12, 32, v)) * (own4.roll ?? 1) * (1 - now.air); hums = (own4.hum ?? 0) * smooth(2, 12, v) * (1 - now.air); if (hums) tread.set(clamp(v * (own4.blocks ?? 9), 40, 420), 5); roll.set(420 + 14 * v, 0.6); roll2.set(150 + 5 * v, 0.7);
  }
  function tyreNext() {
    const n = hiss(), r = roll.band(n) * rolls * 1.1 + roll2.low(n) * rolls * 1.1 + (hums ? tread.band(n) * hums * 0.3 : 0); if (cry < 0.002) { for (const l of V) for (const v of l.two) v.i = v.n; return r; } let y = 0;
    for (const l of V) {
      const t = l.two[l.k]; if (t.i >= t.n - t.f) piece(l);
      for (const v of l.two) if (v.R && v.i < v.n) { const i = v.i++, u = Math.min(1, i / v.f, (v.n - i) / v.f), a = Math.min(v.S.e.length - 2, v.p / v.S.h), j = a | 0, e = v.S.e[j] + (v.S.e[j + 1] - v.S.e[j]) * (a - j); y += read(v.R.x, v.p) * Math.sin(u * 1.5708) * e * l.g; v.p += (v.r * slow * v.R.sr) / SR; }
    }
    return r + dull.low(y) * cry * wob * 1.25 * (own4.loud ?? 1);
  }

  const motor = spec.of === 'plasma' ? plasma() : burner(spec), mute = { engine: 1, tyres: 1 }; let count = 0; const own = spec.level ?? 1;
  return {
    set(p) { for (const k in p) if (k in want) want[k] = p[k]; }, mute,
    start() { if (on) return; on = true; since = 0; motor?.start(); }, stop() { if (!on) return; on = false; ended = 0; motor?.stop(); }, get on() { return on; },
    fill(out) {
      for (let i = 0; i < out.length; i++) {
        if (!count--) { count = STEP - 1; since += STEP / SR; ended += STEP / SR; const k = 1 - Math.exp((-STEP / SR) * 28); for (const q in now) now[q] += (want[q] - now[q]) * k; power += ((on || ended < (spec.of === 'plasma' ? 2 : 0.9) ? 1 : 0) - power) * 0.03; motor?.step(); tyreStep(); }
        out[i] = Math.tanh((power > 0.001 && motor ? motor.next() * own * power * mute.engine * (1 - 0.32 * Math.min(1, cry)) : 0) + tyreNext() * mute.tyres);
      }
      return out;
    },
  };
}
