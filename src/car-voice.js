// What a car sounds like from its driver's seat, made while it drives: the engine firing by firing, or the electric ones' chords, and the rubber
// on the road. No recording and no loop: nothing in it comes round again. Pure; one self-contained function, so that an AudioWorklet can have its text.
//
//   const V = makeCarVoice(sampleRate, spec, seed)      spec: src/car-voices.js
//   V.set({ revs, load, v, slip, side, spin })          revs: firings a second; load 0..1; v: m/s; slip: wheels that stand, side: that slide
//                                                       sideways, spin: that turn too fast, each 0..1. As often as one likes
//   V.start(); V.stop()                                 the key
//   V.fill(out)                                         the next samples (Float32Array)
export function makeCarVoice(SR, spec, seed = 1) {
  const TAU = Math.PI * 2, STEP = 32, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  let s0 = (seed * 2654435761) >>> 0; const rnd = () => { s0 = (s0 + 0x6d2b79f5) >>> 0; let t = Math.imul(s0 ^ (s0 >>> 15), 1 | s0); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  let w = (seed * 48271 + 11) | 1; const hiss = () => { w ^= w << 13; w ^= w >>> 17; w ^= w << 5; return w / 2147483648; }; // quick white noise
  function filter(f = 1000, q = 0.7) { let a = 0, b = 0, g = 0, k = 1, h = 1; const F = { set(f, q) { g = Math.tan(Math.PI * clamp(f, 10, SR * 0.45) / SR); k = 1 / q; h = 1 / (1 + g * (g + k)); }, low(x) { const v3 = x - b, v1 = h * (a + g * v3), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; return v2; }, band(x) { const v3 = x - b, v1 = h * (a + g * v3), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; return v1 * k; }, high(x) { const v3 = x - b, v1 = h * (a + g * v3), v2 = b + g * v1; a = 2 * v1 - a; b = 2 * v2 - b; return x - k * v1 - v2; } }; F.set(f, q); return F; }
  function delay(s) { const n = Math.max(2, Math.round(s * SR)), d = new Float32Array(n); let p = 0; return { get: () => d[p], put(x) { d[p] = x; if (++p === n) p = 0; } }; }
  /** A value that wanders between -1 and 1, never in a rhythm. */
  function drift(quick) { let a = 0, b = rnd() * 2 - 1, t = 0, n = 1; return () => { if ((t += STEP / SR) > n) { t = 0; n = quick * (0.4 + 1.4 * rnd()); a = b; b = rnd() * 2 - 1; } const u = t / n; return a + (b - a) * u * u * (3 - 2 * u); }; }
  const want = { revs: 26, load: 0, v: 0, slip: 0, side: 0, spin: 0 }, now = { ...want }; let on = false, power = 0, since = 99, ended = 99;

  // ---- an engine that burns something -------------------------------------------------------------------------------------------------------------------
  function burner(S) {
    const N = S.cyl, idle = S.idle, cyl = Array.from({ length: N }, (_, i) => ({ at: (i + (S.uneven ?? 0) * (i % 2 ? 0.16 : -0.04) + (rnd() - 0.5) * 0.05) / N, own: 1 + (rnd() - 0.5) * (S.rough ?? 0.25), e1: 0, e2: 0, d1: 0.9, d2: 0.5, late: 0, done: false }));
    const pipe = delay((2 * (S.pipe ?? 2.4)) / 470), box1 = delay(0.0031 * (S.box ?? 1)), box2 = delay(0.0047 * (S.box ?? 1)), air = filter(S.air ?? 230, 2.2), air2 = filter((S.air ?? 230) * 3.1, 1.6);
    const B = [[95, 0.8], [210, 1.0], [430, 1.0], [880, 0.9], [1900, 0.8]].map(([f, q]) => filter(f * (S.size ?? 1), q)), g = [0, 0, 0, 0, 0], tick = [[S.diesel ? 1500 : 2300, 2.4], [S.diesel ? 2700 : 3900, 3], [S.diesel ? 4300 : 6100, 2]].map(([f, q]) => filter(f, q)), end = filter(3000, 0.6), floorF = filter(52, 0.7), whirr = filter(1500, 1.2), gush = filter(1500, 0.5), gush2 = filter(4200, 0.6), belts = filter(2600, 0.5);
    const hunt = drift(1.1), flow = drift(0.35), breath = drift(0.22); let cyc = rnd(), lp = 0, last = 0, f = idle, spool = 0, tp = 0, tk = 0, sp = 0, pops = 0, load = 0, ta = 0, dirt = 0, air0 = 0, tickAt = 0, mix = 0, hissAt = 0, beltAt = 0, gasp = 0, tt = 0, cr = 0, crank = 0;
    return {
      step() { // 32 samples at a time: where it stands
        load += (now.load - load) * 0.05; let to = Math.max(idle * (1 + 0.022 * hunt() * (1 - smooth(idle * 1.1, idle * 2, now.revs))), now.revs) * (1 + 0.004 * flow());
        crank = 0;
        if (since < S.crank) { crank = 1; to = 7.5 * N / 4 + 2 * Math.sin(since * 57); mix = 0.16; } else if (since < S.crank + 1.3) { const t = since - S.crank; to = Math.max(to, idle + (S.flare ?? 46) * smooth(0, 0.14, t) * Math.exp(-Math.max(0, t - 0.16) / 0.3)); mix += (1 - mix) * 0.02; } else mix += ((on ? 1 : 0) - mix) * (on ? 0.02 : 0.004);
        if (!on) to = idle * Math.max(0.12, 1 - ended / 0.75); f += (to - f) * (crank ? 0.2 : 0.06);
        const up = smooth(idle, idle * 5, f), L = load * mix; ta = 0.00009 + 0.00022 * (1 - L); dirt = (S.dirt ?? 0.3) * (0.5 + 0.9 * L);
        spool += (((0.25 + 0.75 * L) * up) - spool) * (L > spool ? 0.0018 : 0.004); pops = S.pops && L < 0.12 && up > 0.35 ? S.pops * up : 0;
        g[0] = (0.1 + 0.4 * smooth(0, 0.35, up) + 0.12 * L) * (S.deep ?? 1); g[1] = 0.8; g[2] = 0.75 + 0.35 * L + 0.15 * up; g[3] = (0.8 + 0.7 * L + 0.2 * up) * (S.edge ?? 1); g[4] = (0.7 + 0.8 * L + 0.2 * up) * (S.edge ?? 1);
        hissAt = (S.dirt ?? 0.3) * (1.7 - 0.9 * smooth(0, 0.3, up) + 1.3 * L + 0.6 * up) * mix; beltAt = (0.014 + 0.02 * up) * (S.tick ?? 0.3) * 2 * mix * (crank ? 0 : 1); gush.set((900 + 1500 * up + 900 * L) * (S.size ?? 1), 0.5); gush2.set(3300 + 2600 * L, 0.6);
        end.set((3600 + 2600 * up + 5200 * L) * (S.open ?? 1), 0.6); air0 = (0.1 + 1.0 * L) * (S.intake ?? 0.5); tickAt = 1.5 * (S.tick ?? 0.3) * (1 - 0.6 * up) * (crank ? 0 : 1); breath();
      },
      next() {
        cyc += f / N / SR; if (cyc >= 1) { cyc -= 1; for (const c of cyl) { c.done = false; c.late = (rnd() - 0.5) * 0.02 / N; } } let x = 0, clack = 0;
        for (let i = 0; i < N; i++) {
          const c = cyl[i];
          if (!c.done && cyc >= c.at + c.late) { // it fires: the valve opens on what is left of the pressure, then the piston pushes out the rest
            c.done = true; const calm = f < idle * 1.4 ? 0.3 : 0.14, A = c.own * (1 + (rnd() - 0.5) * 2 * calm) * (0.42 + 0.58 * load) * mix * (rnd() < (S.miss ?? 0) * (1 - load) ? 0.15 : 1), td = clamp(0.085 / (f / N) * 0.5, 0.0011, 0.0036);
            c.e1 += A; c.e2 += A; c.d1 = Math.exp(-1 / (td * SR)); c.d2 = Math.exp(-1 / (ta * SR)); clack = tickAt * (0.5 + rnd()) * (S.diesel ? 2.2 : 1); tt = (0.3 + 0.35 * rnd()) / f; // (and the valves of another one between two firings)
          }
          c.e1 *= c.d1; c.e2 *= c.d2; x += c.e1 - c.e2;
        }
        if (pops && rnd() < (pops * 9) / SR) { const c = cyl[(rnd() * N) | 0], A = 0.9 + 1.3 * rnd(); c.e1 += A; c.e2 += A; c.d1 = Math.exp(-1 / (0.0016 * SR)); c.d2 = Math.exp(-1 / (0.0002 * SR)); }
        const n = hiss(), blow = x * (1 + n * dirt * 1.6), back = pipe.get(); lp += (back - lp) * 0.42; pipe.put(blow - lp * 0.58); // the open end sends it back upside down
        const a = box1.get(), b = box2.get(); box1.put(back + a * 0.34); box2.put(back - b * 0.3); const raw = back * 0.55 + a * 0.4 + b * 0.4, hot = raw - last * 0.72; last = raw; // what the end of a pipe gives to the air is its change
        const y = B[0].band(raw) * g[0] + B[1].band(raw) * g[1] + B[2].band(raw + hot) * g[2] + B[3].band(hot + blow * 0.12) * g[3] * 1.5 + B[4].band(hot + blow * 0.2) * g[4] * 2;
        gasp += (x - gasp) * 0.02; const flow2 = Math.max(0, gasp), rush = n * flow2 * hissAt; if (tt > 0 && (tt -= 1 / SR) <= 0) clack += tickAt * (0.25 + 0.6 * rnd());
        const inlet = (x * 0.6 + x * n * 0.8) * air0, q = air.band(inlet) + 0.7 * air2.band(inlet);
        sp += clack; sp *= S.diesel ? 0.991 : 0.984; const nt = n * sp, t = tick[0].band(nt) + 0.8 * tick[1].band(nt) + 0.6 * tick[2].band(nt); let v = floorF.high(end.low(y + q * 0.9 + (gush.band(rush) * 1.5 + gush2.band(rush) * 1.3))) + t * 0.9 + belts.band(hiss()) * beltAt;
        if (S.turbo) { tp += (1900 + 5200 * spool) / SR; v += Math.sin(TAU * tp) * S.turbo * spool * spool * 0.05 + whirr.band(n) * S.turbo * spool * 0.06; }
        if (crank) { cr += (330 + 70 * Math.sin(since * TAU * 9.2)) / SR; const c = cr % 1; v += (c - 0.5) * 0.12 + whirr.band(n) * 0.18 * (0.6 + 0.4 * Math.sin(since * TAU * 9.2)); }
        return Math.tanh(v * 1.15) * 0.8;
      },
    };
  }

  // ---- an electric one: a chord that climbs with the speed, in tune, a note after the other --------------------------------------------------------------
  function singer(S) {
    const M = 5, notes = Array.from({ length: M }, () => ({ f: 200, to: 200, at: 99, p: rnd(), p2: rnd(), p3: rnd(), lift: 0, g: 0 })), tone = filter(1200, 0.7), o1 = filter(700, 3), o2 = filter(1150, 4), airF = filter(900, 0.6), slow = [drift(2.3), drift(3.1), drift(1.7)];
    const hall = [0.0297, 0.0371, 0.0411, 0.0437].map(delay), damp = [0, 0, 0, 0], N = S.chords.length; let step = 0, cut = 0, loud = 0, br = 0, load = 0, hp = 0, hx = 0, w0 = 0, lfo = 0, beat = 0;
    /** Five neighbouring tones of the chord, the lowest just above where this speed begins. */
    function voicing(k) { const [root, ...parts] = S.chords[k], base = S.base * 2 ** (root / 12), low = S.base * 2 ** ((k * S.climb) / 12) * 0.97, all = []; for (let o = -3; o < 5; o++) for (const p of parts) { const f = base * p * 2 ** o; if (f >= low) all.push(f); } return all.sort((a, b) => a - b).slice(0, M); }
    function go(k, spread) { step = k; const V = voicing(k), order = rnd() < 0.5 ? [0, 1, 2, 3, 4] : rnd() < 0.5 ? [2, 0, 3, 1, 4] : [0, 2, 1, 4, 3]; notes.forEach((n, i) => { n.to = V[i]; n.at = order[i] * spread * (0.85 + 0.3 * rnd()); }); }
    go(0, 0); for (const n of notes) n.f = n.to;
    return {
      key(yes) { go(0, yes ? 0.11 : 0.09); if (yes) for (const n of notes) { n.f = n.to; n.g = 0; n.at += 0.02; n.lift = 0; } },
      step() {
        const dt = STEP / SR; load += (now.load - load) * 0.03; br += ((on ? 1 : 0) - br) * (on ? 0.02 : 0.0025);
        const at = clamp((now.v / S.top) ** 0.8 * N, 0, N - 0.01); if (on && (at > step + 1.06 || at < step - 0.06)) go(Math.floor(at), 0.075); // (a little slack: it never flutters between two chords)
        const fast = smooth(0, S.top, now.v), d = [slow[0](), slow[1](), slow[2]()]; loud = br * (0.2 + 0.05 * d[0] + 0.42 * smooth(0, 5, now.v) + 0.3 * load); cut = (S.bright ?? 1) * (480 + 260 * d[1] * 0.5 + 1500 * fast + 2400 * load);
        tone.set(cut, S.edge ?? 0.8); const mouth = 0.5 + 0.5 * d[2]; o1.set(420 + 380 * mouth + 160 * load, 3.2); o2.set(900 + 500 * mouth + 500 * load, 4); airF.set(500 + 1500 * fast, 0.7); w0 = (0.012 + 0.05 * fast) * br; lfo = 5.1 + d[0]; beat = S.pulse ? 1 : 0;
        for (const n of notes) { if (n.at < 90) { n.at -= dt; if (n.at <= 0) { n.at = 99; n.lift = 1; n.go = true; } } if (n.go) { n.f += (n.to - n.f) * (S.glide ?? 0.12); if (Math.abs(n.f - n.to) < 0.02) { n.f = n.to; n.go = false; } } n.lift *= S.ring ?? 0.985; if (on && n.at === 99) n.g += (1 - n.g) * 0.03; else if (!on) n.g *= 0.997; }
      },
      next() {
        let y = 0; hx += lfo / SR; if (hx > 1) hx -= 1; const vib = 1 + 0.0016 * Math.sin(TAU * hx), throb = beat ? (hp += (1.2 + now.v * 0.32) / SR, 0.62 + 0.38 * Math.cos(TAU * hp)) : 1;
        for (let i = 0; i < M; i++) {
          const n = notes[i], f = n.f * vib, g = n.g * (0.55 + 1.1 * n.lift) * (i ? 1 : 0.8); n.p += f / SR; if (n.p >= 1) n.p -= 1; let s;
          if (S.voice === 'glass') { n.p2 += (2 * f) / SR; if (n.p2 >= 1) n.p2 -= 1; const a = TAU * n.p; s = Math.sin(a + (0.35 + 1.5 * n.lift + 0.5 * load) * Math.sin(TAU * n.p2)) + 0.22 * Math.sin(3 * a) * n.lift; }
          else if (S.voice === 'organ') { const a = TAU * n.p; s = Math.sin(a) + 0.5 * Math.sin(2 * a) + (0.2 + 0.25 * load) * Math.sin(3 * a) + 0.2 * load * Math.sin(4 * a) + (0.06 + 0.12 * n.lift) * Math.sin(6 * a); s *= 0.7; }
          else { // reeds, strings, a choir: saws a hair apart, without the mirror tones of a plain saw
            n.p2 += (f * 1.0031) / SR; if (n.p2 >= 1) n.p2 -= 1; const e = f / SR, sw = (p) => { let v = 2 * p - 1; if (p < e) { const t = p / e; v -= t + t - t * t - 1; } else if (p > 1 - e) { const t = (p - 1) / e; v -= t * t + t + t + 1; } return v; }; s = 0.62 * sw(n.p) + 0.5 * sw(n.p2);
          }
          y += s * g;
        }
        y *= 0.24; const n = hiss(); y = S.voice === 'choir' ? tone.low(y * 0.35 + o1.band(y) * 1.5 + o2.band(y) * 0.9) : tone.low(y); y = y * loud * throb + airF.band(n) * w0;
        let wet = 0; for (let i = 0; i < 4; i++) { const d = hall[i].get(); damp[i] += (d - damp[i]) * 0.45; hall[i].put(y + damp[i] * 0.8); wet += i & 1 ? -d : d; }
        return Math.tanh(y * 1.1 + wet * 0.17);
      },
    };
  }

  // ---- rubber -------------------------------------------------------------------------------------------------------------------------------------------
  // Tread that sticks, bends, lets go and sticks again some hundred times a second, four wheels never at the same pitch: a cry with a rasp in it. A wheel that
  // stands growls lower and rougher, one that goes sideways sings higher. The pitch falls as the car slows down.
  const heavy = spec.weight ?? 1, wheels = Array.from({ length: 4 }, (_, i) => ({ p: rnd(), f: 0, k: [1, 1.13, 0.91, 1.31][i] * (0.97 + 0.06 * rnd()), g: 0, a: drift(0.07), b: drift(0.24), c: drift(0.045), j: 0, last: 0 })), R1 = filter(900, 1.6), R2 = filter(1700, 1.8), R3 = filter(3100, 1.4), scrub = filter(1300, 0.7), roll = filter(700, 0.5), roll2 = filter(170, 0.7), gravel = drift(0.12); let cry = 0, rub = 0, rolls = 0, stand = 0, grow = 0;
  function tyreStep() {
    const v = now.v, slip = Math.max(want.slip, want.side * 0.9, want.spin * 0.8), hot = slip * smooth(0.6, 3.5, want.spin > 0.05 ? 6 : v); cry += (hot - cry) * (hot > cry ? 0.09 : 0.035); stand = want.slip >= want.side ? 1 : 0; grow += (cry - grow) * 0.01;
    const pitch = (stand ? 690 : 905) * (0.8 + 0.3 * smooth(1, 20, v) + 0.1 * grow) / Math.sqrt(heavy);
    wheels.forEach((q, i) => { const n = q.a(), m = q.b(), z = q.c(); q.f = pitch * q.k * (1 + 0.045 * n + 0.05 * m); q.j = 0.05 + 0.05 * Math.abs(z); const to = cry * clamp(0.62 + 0.75 * m + 0.35 * z, 0, 1.2) * (i < 2 ? 1 : 0.7); q.g += (to - q.g) * 0.12; });
    R1.set(pitch * 1.25, 1.5); R2.set(pitch * 2.5, 1.7); R3.set(pitch * 4.1, 1.3); rub = cry * (0.55 + 0.25 * gravel()); scrub.set(900 + 900 * smooth(2, 20, v), 0.7); rolls = 0.05 * smooth(0.4, 14, v) + 0.045 * smooth(12, 32, v); roll.set(480 + 28 * v, 0.5);
  }
  function tyreNext() {
    const n = hiss(); let r = roll.band(n) * rolls * 1.5 + roll2.low(n) * rolls * 1.1; if (cry < 0.002) return r; let y = 0;
    for (let i = 0; i < 4; i++) { const q = wheels[i]; q.last += (hiss() - q.last) * 0.22; q.p += (q.f * (1 + q.last * q.j * 5)) / SR; if (q.p >= 1) q.p -= 1; const s = q.p < 0.72 ? q.p / 0.36 - 1 : 1 - (q.p - 0.72) / 0.14; y += s * q.g * (1 + 0.5 * q.last); }
    y = Math.tanh(y * 0.8); r += R1.band(y) * 0.27 + R2.band(y) * 0.42 + R3.band(y) * 0.34 + scrub.band(n) * rub * (0.3 + 0.6 * Math.abs(y)) * 0.6; return r;
  }

  const motor = spec.chords ? singer(spec) : burner({ idle: 26, crank: 0.62, ...spec }), mute = { engine: 1, tyres: 1 }; let count = 0; const own = spec.level ?? 1;
  return {
    set(p) { for (const k in p) if (k in want) want[k] = p[k]; }, mute,
    start() { if (on) return; on = true; since = 0; motor.key?.(true); }, stop() { if (!on) return; on = false; ended = 0; motor.key?.(false); }, get on() { return on; },
    fill(out) {
      for (let i = 0; i < out.length; i++) {
        if (!count--) { count = STEP - 1; since += STEP / SR; ended += STEP / SR; const k = 1 - Math.exp((-STEP / SR) * 28); for (const q in now) now[q] += (want[q] - now[q]) * k; power += (((on || ended < 3) ? 1 : 0) - power) * 0.03; motor.step(); tyreStep(); }
        out[i] = Math.tanh((power > 0.001 ? motor.next() * own * power * mute.engine : 0) * 0.9 + tyreNext() * mute.tyres);
      }
      return out;
    },
  };
}
