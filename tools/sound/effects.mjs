// Every effect of the game, made from noise, struck bodies and tones: nothing is recorded, nothing is taken from anywhere.
// name -> { x: [variants], loop }. Which one sounds when: src/sound-rules.js, docs/sound.md.
import { SR, TAU, add, babble, band, brown, buf, ease, gate, gen, high, hit, loop, low, mix, pink, ring, rng, rmsOf, room, scale, shape, soft, struck, toPeak, tone, voice, wander, white } from './dsp.mjs';

const E = {};
let seed = 1;
const R = () => rng((seed = (seed * 7919 + 17) >>> 0));
/** Things that happen once; k variants; peak: how high it goes. */
const once = (name, k, make, peak = 0.8) => { E[name] = { x: Array.from({ length: k }, (_, i) => toPeak(make(R(), i), peak)), loop: false }; };
/** Things that go on: levelled by how loud they are, never over 0.85. */
const on = (name, x, level = 0.13) => { const y = toPeak(x, 0.85), g = Math.min(1, level / rmsOf(y)); E[name] = { x: [scale(y, g)], loop: true }; };

// ---- a knock with some hiss and a second one after it: part of doors, wheels on bricks, the treadmill, a chair (no longer of footsteps) ----
function step(r, { thump = 0.5, f = 105, d = 0.022, hiss = 0.5, hf = 2200, hq = 0.8, hd = 0.016, toe = 0.55, gap = 0.075, modes = null, grit = 0, long = 0.24 }) {
  const y = buf(long), v = () => 0.88 + r() * 0.24, ff = f * v();
  for (const [at, g] of [[0.004, 1], [gap * v(), toe * v()]]) {
    add(y, gen(0.12, (t) => Math.sin(TAU * (ff * t + 1.6 * (1 - Math.exp(-t / 0.012)))) * hit(0.002, d)(t)), at, thump * g);
    add(y, shape(band(white(0.12, r), hf * v(), hq), hit(0.0015, hd * v())), at, hiss * g);
    if (modes) add(y, struck(0.16, modes.map(([a, b, c]) => [a * (0.97 + r() * 0.06), b, c * v()])), at, g);
  }
  for (let i = 0; i < grit; i++) add(y, shape(band(white(0.012, r), 2500 + r() * 5000, 2), hit(0.0006, 0.002 + r() * 0.002)), 0.004 + r() * r() * 0.15, 0.12 + r() * 0.3);
  return y;
}
// ---- footsteps: what src/footsteps.js puts a step together from, anew each time. Nothing in them rings: it is all noise, coloured and shaped, as of
// soft soles. One pool each for the heel, the sole that rolls, the toes, the forefoot of who runs, and for what the ground adds. ----
let apart = seed; seed = 90001; // (dice of their own: what comes after them stays as it was)
const between = (r, a, b) => a + (b - a) * r();
/** Noise between lo and hi Hz that swells for a s and dies away. */
const puff = (r, s, lo, hi, a, d, q = 0.6) => shape(low(high(pink(s, r), lo, q), hi, q), (t) => ease(t / a) * Math.exp(-Math.max(0, t - a) / d));
/** Little grains, n of them within s seconds, more of them early (early > 1): sand under a sole, stones that shift. */
function grains(r, s, n, lo, hi, d, early = 2, q = 1.2) { const y = buf(s + 0.03); for (let i = 0; i < n; i++) { const f = lo * (hi / lo) ** r(); add(y, shape(band(white(0.02, r), f, q), hit(0.0008, d * between(r, 0.6, 1.6))), s * r() ** early, r() ** 1.6); } return y; }
/** Uneven, as something that is dragged: between 1 - depth and 1. */
const rough = (x, r, depth, quick) => { const w = wander(x.length / SR, r, 1 - depth, 1, quick); return shape(x, w); };
once('step_heel', 10, (r) => mix(0.12, [puff(r, 0.1, 60, between(r, 130, 210), 0.006, between(r, 0.014, 0.028)), 0, between(r, 0.6, 1.4)], [puff(r, 0.08, 160, between(r, 420, 900), between(r, 0.003, 0.006), between(r, 0.008, 0.018)), 0, 1], [puff(r, 0.04, 900, between(r, 1800, 3600), 0.002, between(r, 0.003, 0.007)), between(r, 0, 0.004), between(r, 0.12, 0.4)]), 0.6);
once('step_sole', 10, (r) => { const s = between(r, 0.07, 0.17), a = s * between(r, 0.2, 0.5), f = between(r, 500, 1400); return rough(puff(r, s + 0.06, f, f * between(r, 2.4, 4.5), a, (s - a) * 0.45), r, between(r, 0.4, 0.85), between(r, 0.006, 0.014)); }, 0.6);
once('step_toe', 10, (r) => { const s = between(r, 0.03, 0.06), f = between(r, 260, 700); return mix(0.12, [puff(r, 0.09, 120, f, 0.005, s * 0.35), 0, 1], [rough(puff(r, 0.1, 900, between(r, 2200, 4800), between(r, 0.004, 0.016), s * 0.5), r, 0.6, 0.006), between(r, 0, 0.012), between(r, 0.25, 0.8)]); }, 0.6);
once('step_fore', 10, (r) => mix(0.2, [puff(r, 0.14, 55, between(r, 140, 240), between(r, 0.007, 0.011), between(r, 0.022, 0.04)), 0, between(r, 0.6, 1.3)], [puff(r, 0.14, 170, between(r, 500, 1100), between(r, 0.005, 0.009), between(r, 0.014, 0.03)), 0, 1], [rough(puff(r, 0.18, 700, between(r, 1700, 3400), between(r, 0.008, 0.02), between(r, 0.02, 0.05)), r, 0.6, 0.008), between(r, 0, 0.008), between(r, 0.2, 0.6)]), 0.6);
once('step_pave', 8, (r) => mix(0.17, [grains(r, between(r, 0.05, 0.13), 3 + Math.floor(r() * 9), 1500, 5200, 0.0022), 0, 1], [rough(puff(r, 0.12, 1100, between(r, 2600, 4200), 0.015, 0.025), r, 0.8, 0.005), between(r, 0, 0.02), between(r, 0.3, 0.8)]), 0.6);
once('step_brick', 8, (r) => mix(0.19, [grains(r, between(r, 0.08, 0.15), 8 + Math.floor(r() * 14), 1000, 4200, 0.003, 1.5), 0, 1], [rough(puff(r, 0.14, 600, between(r, 1500, 2600), 0.02, 0.035), r, 0.85, 0.007), between(r, 0, 0.02), between(r, 0.6, 1.2)]), 0.6);
once('step_grass', 8, (r) => { const s = between(r, 0.13, 0.23), f = between(r, 900, 1700); return mix(s + 0.05, [rough(puff(r, s, f, f * between(r, 2.5, 4), s * between(r, 0.2, 0.4), s * 0.25), r, 0.7, 0.012), 0, 1], [puff(r, 0.1, 60, between(r, 200, 380), 0.012, 0.025), 0, between(r, 0.7, 1.4)], [grains(r, s, 6 + Math.floor(r() * 12), 2200, 6500, 0.0018, 1.1), 0, between(r, 0.2, 0.5)]); }, 0.6);
once('step_gravel', 8, (r) => { const s = between(r, 0.12, 0.22); return mix(s + 0.06, [grains(r, s, 45 + Math.floor(r() * 50), 700, 4800, 0.0045, between(r, 1.1, 1.9), 1.6), 0, 1], [rough(puff(r, s, 260, between(r, 900, 1600), 0.012, s * 0.35), r, 0.8, 0.008), 0, between(r, 0.6, 1.3)]); }, 0.6);
once('step_wet', 8, (r) => mix(0.17, [rough(puff(r, 0.13, 1900, between(r, 4500, 8000), between(r, 0.004, 0.012), between(r, 0.014, 0.034)), r, 0.6, 0.005), 0, 1], [(() => { const y = buf(0.16); for (let k = 2 + Math.floor(r() * 5); k > 0; k--) { const f = between(r, 700, 1900); add(y, shape(tone(0.02, (t) => f * (1 + 14 * t), [1]), hit(0.002, 0.004)), between(r, 0.01, 0.13), 0.1 * r()); } return y; })(), 0, 1]), 0.6);
once('step_tile', 8, (r) => room(mix(0.09, [puff(r, 0.05, 700, between(r, 2200, 3800), 0.002, between(r, 0.004, 0.009)), 0, 1], [grains(r, 0.05, 1 + Math.floor(r() * 4), 1800, 4200, 0.002), 0, 0.4]), 0.16, between(r, 0.15, 0.3), 2600, 0.09), 0.6);
once('step_wood', 8, (r) => { const y = buf(0.2), knock = puff(r, 0.12, 60, 800, 0.006, between(r, 0.014, 0.026)), x = add(buf(0.2), knock); for (const [f, g] of [[between(r, 95, 150), 1.3], [between(r, 170, 260), 1], [between(r, 290, 430), 0.7], [between(r, 480, 760), 0.35]]) add(y, band(x, f, between(r, 1.6, 3)), 0, g * between(r, 0.5, 1.3)); return add(y, rough(puff(r, 0.12, 700, 2200, 0.008, 0.03), r, 0.6, 0.008), 0, 0.3); }, 0.6); // (boards: they give, they do not ring)
once('step_carpet', 8, (r) => mix(0.17, [puff(r, 0.14, 70, between(r, 300, 560), between(r, 0.008, 0.014), between(r, 0.02, 0.04)), 0, 1], [rough(puff(r, 0.15, 500, between(r, 1100, 2000), 0.03, 0.03), r, 0.6, 0.012), between(r, 0, 0.02), between(r, 0.3, 0.7)]), 0.6);
once('step_soft', 8, (r) => mix(0.18, [puff(r, 0.1, 80, between(r, 400, 800), 0.006, between(r, 0.012, 0.022)), 0, 1], [rough(puff(r, 0.07, 1100, between(r, 1900, 3000), 0.02, 0.012), r, 0.7, 0.004), between(r, 0.07, 0.1), between(r, 0.15, 0.45)]), 0.6); // rubber: it gives, and lets go again
[seed, apart] = [apart, seed]; for (let i = 0; i < 33; i++) R();
once('squeak', 3, (r) => { const f = 1500 + r() * 900; return shape(band(tone(0.14, (t) => f * (1 + 0.5 * t / 0.14) + 90 * Math.sin(t * 700), [1, 0.5, 0.3, 0.2]), f * 1.3, 1.2), gate(0.14, 0.01, 0.06)); });
for (let i = 0; i < 4; i++) R(); [seed, apart] = [apart, seed];
// coming down on both feet, one a little after the other
once('land_soft', 4, (r) => { const two = between(r, 0.018, 0.05), foot = () => mix(0.3, [puff(r, 0.25, 45, between(r, 130, 200), 0.01, between(r, 0.035, 0.055)), 0, 1.6], [puff(r, 0.2, 180, between(r, 600, 1000), 0.007, between(r, 0.025, 0.045)), 0, 1], [rough(puff(r, 0.25, 700, between(r, 1800, 3000), 0.02, 0.06), r, 0.6, 0.01), 0, 0.35]); return mix(0.4, [foot(), 0, 1], [foot(), two, between(r, 0.6, 0.95)]); }, 0.7);
once('land_hard', 4, (r) => { const two = between(r, 0.012, 0.035), foot = () => mix(0.5, [puff(r, 0.45, 35, between(r, 90, 140), 0.008, between(r, 0.07, 0.1)), 0, 2.6], [puff(r, 0.3, 140, between(r, 500, 800), 0.005, between(r, 0.04, 0.06)), 0, 1], [rough(puff(r, 0.4, 600, between(r, 1700, 2600), 0.03, 0.09), r, 0.7, 0.012), 0.01, 0.4]); return soft(mix(0.6, [foot(), 0, 1], [foot(), two, between(r, 0.6, 0.95)], [grains(r, 0.35, 26, 900, 4200, 0.004, 1.4), 0.03, 0.18]), 1.3); }, 0.75);
seed = apart;

// ---- doors ----------------------------------------------------------------------------------------------------------------
const latch = (r, f = 1900, g = 1) => mix(0.2, [struck(0.08, [[f, 0.006, 0.6], [f * 1.7, 0.004, 0.4], [f * 0.45, 0.01, 0.4]]), 0, g], [struck(0.1, [[f * 0.8, 0.008, 0.6], [310, 0.02, 0.5]]), 0.045 + r() * 0.012, g], [shape(high(white(0.03, r), 2500), hit(0.0006, 0.004)), 0, 0.4 * g]);
const creak = (r, s, f) => { let p = 0; return shape(band(gen(s, (t) => { p += (f * (1 + 0.6 * Math.sin(t * 5)) * (0.8 + 0.4 * r())) / SR; const q = p % 1; return q < 0.06 ? 1 - q / 0.06 : 0; }), 900, 2), gate(s, 0.1, 0.2)); };
once('door_glass_open', 2, (r) => mix(0.9, [latch(r, 1100, 0.6)], [shape(band(pink(0.8, r), 1500, 0.7), gate(0.8, 0.2, 0.5)), 0.04, 0.35], [low(step(r, { f: 90, hiss: 0.1 }), 500), 0, 0.5]));
once('door_glass_close', 2, (r) => mix(1.15, [shape(band(pink(0.75, r), (t) => 2600 - 1700 * t, 1.6), gate(0.75, 0.3, 0.12)), 0, 0.3], [struck(0.35, [[68, 0.06, 1], [131, 0.05, 0.6], [420, 0.05, 0.12], [1370, 0.03, 0.06]]), 0.72, 0.9], [latch(r, 1300, 0.45), 0.75]));
once('door_wood_open', 2, (r) => mix(0.7, [latch(r, 1700, 0.8)], [creak(r, 0.5, 34), 0.1, 0.12], [shape(low(pink(0.5, r), 800), gate(0.5, 0.1, 0.3)), 0.08, 0.2]));
once('door_wood_close', 2, (r) => mix(0.6, [struck(0.3, [[92, 0.05, 1], [164, 0.04, 0.7], [287, 0.025, 0.4], [510, 0.015, 0.2]]), 0.05, 0.9], [latch(r, 1700, 0.5), 0.065]));
once('door_steel_open', 2, (r) => mix(0.8, [struck(0.4, [[210, 0.05, 0.5], [530, 0.04, 0.4], [1180, 0.03, 0.3], [2250, 0.02, 0.2]]), 0, 0.8], [latch(r, 1500, 0.8), 0.02], [shape(band(pink(0.6, r), 900, 0.8), gate(0.6, 0.12, 0.4)), 0.08, 0.2]));
once('door_steel_close', 2, (r) => room(mix(0.7, [struck(0.6, [[71, 0.09, 1], [143, 0.1, 0.7], [390, 0.09, 0.35], [870, 0.06, 0.2], [1730, 0.04, 0.1]]), 0.02], [latch(r, 1400, 0.6), 0.05]), 0.5, 0.35));
once('door_slide', 2, (r) => mix(1.1, [shape(band(pink(1, r), 650, 0.9), (t) => gate(1, 0.15, 0.2)(t) * (0.8 + 0.2 * Math.sin(t * 90))), 0, 0.6], [struck(0.2, [[120, 0.03, 0.8], [700, 0.02, 0.3]]), 0.93, 0.7]));
// a lift: the leaves, the ride, a soft double tone of our own on arriving, the button
once('lift_door', 2, (r) => mix(1.5, [shape(low(pink(1.35, r), 900), gate(1.35, 0.25, 0.3)), 0, 0.5], [shape(tone(1.3, (t) => 95 + 40 * gate(1.3, 0.3, 0.4)(t), [1, 0.5, 0.3, 0.2]), gate(1.3, 0.2, 0.3)), 0, 0.12], [struck(0.2, [[95, 0.04, 1], [420, 0.02, 0.4]]), 1.28, 0.55]));
on('lift_ride', loop(3, (s) => mix(s, [low(brown(s, R()), 260), 0, 1.2], [tone(s, 58, [1, 0.4, 0.5, 0.1, 0.2]), 0, 0.12], [band(pink(s, R()), 1400, 2), 0, 0.05])));
once('lift_arrive', 1, () => mix(1.4, [struck(1.3, [[587.3, 0.35, 0.6], [1174.6, 0.18, 0.16], [2349, 0.06, 0.05]], 0.004)], [struck(1.2, [[440, 0.42, 0.6], [880, 0.2, 0.15]], 0.004), 0.2]), 0.6);

// ---- bicycle --------------------------------------------------------------------------------------------------------------
// The freewheel: three of them by how many ticks a second (12, 26, 56), so that its pitch hardly moves while the ticks follow the wheel.
for (const [name, n, l] of [['bike_free_slow', 12, 0.03], ['bike_free', 26, 0.034], ['bike_free_fast', 56, 0.034]]) on(name, ring(2, (put) => { const r = R(); for (let i = 0; i < n * 2; i++) put(i / n + (r() - 0.5) * 0.0015, mix(0.02, [struck(0.02, [[4700 + r() * 500, 0.0016, 1], [3300, 0.002, 0.5], [7600, 0.001, 0.3]], 0.0002)]), 0.7 + r() * 0.3); }), l);
on('bike_tyre', loop(6, (s) => { const r = R(); return shape(mix(s, [band(pink(s, r), wander(s, r, 900, 1300), 0.5), 0, 1], [high(white(s, r), 4200), 0, 0.05]), wander(s, r, 0.75, 1)); }), 0.1);
on('bike_brick', loop(6, (s) => { const r = R(), y = mix(s, [band(pink(s, r), 800, 0.6), 0, 0.6]); for (let t = 0.02; t < s - 0.06; t += 0.028 + r() * 0.022) add(y, low(step(r, { long: 0.05, hiss: 0.2, thump: 0.5, f: 150, d: 0.008, gap: 0.02 }), 1300), t, 0.25 + r() * 0.35); return y; }), 0.1);
// The chain: a soft whirr with the links in it, no beat of the pedals.
on('bike_chain', loop(6, (s) => { const r = R(), w = wander(s, r, 0.6, 1); let p = 0; return shape(band(pink(s, r), 2700, 0.8), (t) => { p += (46 + 5 * w(t)) / SR; return w(t) * (0.72 + 0.28 * Math.sin(TAU * p)); }); }), 0.06);
on('bike_motor', loop(4, (s) => mix(s, [low(tone(s, 236, [1, 0.35, 0.2, 0.08]), 900), 0, 1], [band(pink(s, R()), 1100, 0.8), 0, 0.12]), 0.2), 0.08);
once('bike_brake', 2, (r) => shape(band(pink(0.5, r), (t) => 2900 - 900 * t, 0.9), gate(0.5, 0.06, 0.3)), 0.5);
// A thumb bell, ding-ding: a small steel cup, its tones far apart and high (3 to 7 kHz), struck twice; it has died away in a second.
once('bike_bell', 4, (r, i) => {
  const f = 3050 * [1, 1.03, 0.985, 1.015][i], y = buf(1.35), hitAt = [0.002, 0.2 + [0, 0.025, -0.02, 0.012][i]];
  hitAt.forEach((at, k) => { const v = () => 0.8 + 0.4 * r(); add(y, struck(1.1, [[f, 0.17, 0.55 * v()], [f * 1.0013, 0.15, 0.25 * v()], [f * 1.47, 0.12, 0.4 * v()], [f * 1.93, 0.075, 0.28 * v()], [f * 2.31, 0.04, 0.16 * v()]], 0.0003), at, k ? 0.82 : 1); add(y, shape(high(white(0.006, r), 5000), hit(0.0002, 0.0012)), at, 0.35); });
  return shape(y, gate(1.35, 0.0005, 0.2));
}, 0.6);
once('bike_stand', 2, (r) => mix(0.5, [struck(0.3, [[760, 0.05, 0.6], [1540, 0.03, 0.5], [2890, 0.02, 0.35], [220, 0.03, 0.5]])], [struck(0.2, [[1120, 0.03, 0.4], [340, 0.03, 0.4]]), 0.12 + r() * 0.03, 0.7], [low(step(r, {}), 1200), 0.1, 0.4]));
once('bike_dock', 1, (r) => mix(0.6, [struck(0.3, [[180, 0.05, 1], [610, 0.04, 0.5], [1500, 0.02, 0.4]])], [latch(r, 1200), 0.14], [tone(0.07, 1320, [1, 0, 0.15]), 0.4, 0.2]));

// ---- cars, buses, trucks ----------------------------------------------------------------------------------------------------
/** An engine: firing pulses with the cylinders not quite equal, through an exhaust. f: firings a second. */
function engine(s, f, { cyl = 4, body = 320, dirt = 0.15, tick = 0 }) {
  const r = R(), n = Math.max(cyl, Math.round(f * s / cyl) * cyl), per = Array.from({ length: cyl }, () => 0.75 + r() * 0.5), f1 = n / s;
  const x = ring(s, (put) => { for (let i = 0; i < n; i++) put(i / f1, gen(Math.min(0.06, 2.2 / f1), (t) => Math.sin(TAU * f1 * 0.9 * t) * Math.exp(-t * f1 * 1.6) + (r() - 0.5) * dirt * Math.exp(-t * f1 * 2)), per[i % cyl] * (0.94 + r() * 0.12)); if (tick) for (let i = 0; i < n; i++) put(i / f1, shape(band(white(0.014, r), 2700, 1.2), hit(0.001, 0.003)), tick * (0.6 + r() * 0.7)); });
  const twice = buf(s * 2); add(twice, x); add(twice, x, s); const y = mix(s * 2, [low(twice, body, 0.9), 0, 1], [band(twice, body * 2.4, 1), 0, 0.35], [high(twice, 1800), 0, tick ? 0.5 : 0.08]); return y.slice(y.length / 2); // (its second round: the filters have settled)
}
/**
 * The motor of a car as one hears it on small speakers too: each firing a short burst, through an exhaust and an air box that stay where they are (f: firings a
 * second). Much of it lies between 300 and 2500 Hz: what is only deep, a laptop does not give back at all. edge: how hard it burns; rough: how uneven.
 */
function motor(s, f, { edge = 1, rough = 0.12, cyl = 4 } = {}) {
  const r = R(), n = Math.round(f * s / cyl) * cyl, f1 = n / s, per = Array.from({ length: cyl }, () => 0.8 + r() * 0.4), w = wander(s, r, 1 - rough, 1);
  const x = ring(s, (put) => { for (let i = 0; i < n; i++) { const g = per[i % cyl] * w(i / f1); put(i / f1, gen(Math.min(0.03, 1.5 / f1), (t) => (Math.exp(-t * 900) - 0.55 * Math.exp(-t * 330)) + (r() - 0.5) * 0.35 * edge * Math.exp(-t * 420)), g); } });
  const two = buf(s * 2); add(two, x); add(two, x, s); const y = mix(s * 2, [low(two, 190, 0.8), 0, 0.7], [band(two, 420, 1.1), 0, 1], [band(two, 830, 1.4), 0, 0.85 * edge], [band(two, 1650, 1.2), 0, 0.5 * edge], [high(two, 2600), 0, 0.12 * edge]); return y.slice(y.length / 2);
}
on('car_idle', motor(3, 26, { edge: 0.55, rough: 0.2 }), 0.11);
on('car_low', motor(3, 48, { edge: 0.9 }), 0.12);
on('car_mid', motor(2, 86, { edge: 1.1 }), 0.12);
on('car_high', motor(2, 140, { edge: 1.3, rough: 0.07 }), 0.12);
/** Rubber that slides: a few tones close together that waver and rasp, and the air between them. */
on('car_skid', loop(5, (s) => { const r = R(), a = wander(s, r, 0.93, 1.06, 9), b = wander(s, r, 0.94, 1.05, 7), g = wander(s, r, 0.55, 1, 12); return shape(mix(s, [tone(s, (t) => 905 * a(t), [1, 0.5, 0.22, 0.1]), 0, 0.5], [tone(s, (t) => 1130 * b(t), [1, 0.4, 0.15]), 0, 0.42], [tone(s, (t) => 1540 * a(t) * b(t), [1, 0.3]), 0, 0.22], [band(white(s, r), 1500, 0.8), 0, 0.4]), g); }), 0.13);
on('tyre_brick', loop(4, (s) => { const r = R(), y = mix(s, [band(pink(s, r), 620, 0.6), 0, 0.7], [low(brown(s, r), 200), 0, 0.3]); for (let t = 0.02; t < s - 0.08; t += 0.05 + r() * 0.02) add(y, low(step(r, { long: 0.07, hiss: 0.25, thump: 0.6, f: 210, d: 0.012, gap: 0.03 }), 1200), t, 0.4 + r() * 0.4); return y; }), 0.13);
on('tyre_grass', loop(4, (s) => { const r = R(); return shape(mix(s, [band(pink(s, r), 480, 0.5), 0, 0.8], [high(white(s, r), 2600), 0, 0.1]), wander(s, r, 0.5, 1, 6)); }), 0.12);
on('car_electric', loop(2, (s) => mix(s, [tone(s, 310, [1, 0.3, 0.2]), 0, 0.3], [tone(s, 466, [1]), 0, 0.12], [band(pink(s, R()), 900, 0.7), 0, 0.3]), 0.1), 0.09);
on('diesel_idle', engine(2.4, 15, { cyl: 6, body: 130, dirt: 0.5, tick: 0.22 }), 0.13);
on('diesel_run', engine(2.4, 40, { cyl: 6, body: 240, dirt: 0.7, tick: 0.16 }), 0.14);
on('tyre_dry', loop(6.5, (s) => mix(s, [band(pink(s, R()), 850, 0.5), 0, 1], [low(brown(s, R()), 180), 0, 0.5])), 0.13);
on('tyre_wet', loop(5.5, (s) => mix(s, [high(white(s, R()), 2200, 0.6), 0, 0.5], [band(pink(s, R()), 1500, 0.5), 0, 0.8])), 0.13);
once('car_open', 2, (r) => mix(0.6, [latch(r, 950)], [latch(r, 1500, 0.4), 0.03], [struck(0.2, [[140, 0.03, 0.5], [390, 0.025, 0.6], [820, 0.012, 0.3]]), 0.03, 0.7], [shape(band(pink(0.4, r), 620, 0.7), gate(0.4, 0.08, 0.25)), 0.05, 0.3]));
once('car_close', 2, (r) => mix(0.6, [struck(0.45, [[82, 0.06, 0.8], [165, 0.05, 0.8], [330, 0.035, 0.7], [610, 0.02, 0.35]]), 0.03], [shape(band(pink(0.2, r), 700, 0.6), hit(0.001, 0.025)), 0.03, 0.9], [latch(r, 1050, 0.4), 0.05]));
// The starter turns it over a few times, it catches, races up and settles where the idle goes on.
once('car_start', 2, (r, i) => {
  const turns = 5 + i * 2, each = 0.105, on = turns * each, whirr = shape(mix(on, [tone(on, (t) => 420 + 60 * Math.sin((t / each) * TAU), [1, 0.7, 0.5, 0.35, 0.2]), 0, 0.22], [band(white(on, r), 1500, 1), 0, 0.12]), gate(on, 0.02, 0.04)), y = buf(on + 1.5); add(y, whirr);
  for (let k = 0; k < turns; k++) add(y, shape(band(white(0.09, r), 420 + 40 * r(), 1.1), hit(0.012, 0.028)), k * each, 0.9);
  const long = 1.5; let p = 0; const f = (t) => 26 + 62 * ease(t / 0.16) * Math.exp(-Math.max(0, t - 0.16) / 0.33), dry = gen(long, (t) => { p += f(t) / SR; const q = (p % 1) / f(t); return (Math.exp(-q * 900) - 0.55 * Math.exp(-q * 330)) * (0.85 + 0.3 * ((Math.floor(p) * 0.37) % 1)) + (r() - 0.5) * 0.3 * Math.exp(-q * 420); });
  add(y, shape(mix(long, [low(dry, 190, 0.8), 0, 0.7], [band(dry, 420, 1.1), 0, 1], [band(dry, 830, 1.4), 0, 0.8], [band(dry, 1650, 1.2), 0, 0.45]), gate(long, 0.03, 0.45)), on - 0.03, 1.5); return y;
});
once('car_stop', 1, (r) => { let p = 0; const s = 0.8, f = (t) => 26 * (1 - 0.75 * ease(t / 0.7)), dry = gen(s, (t) => { p += f(t) / SR; const q = (p % 1) / f(t); return (Math.exp(-q * 700) - 0.5 * Math.exp(-q * 300)); }); return shape(mix(s, [low(dry, 240, 0.8), 0, 0.8], [band(dry, 480, 1), 0, 1], [struck(0.15, [[310, 0.03, 0.4], [690, 0.02, 0.3]]), 0.62, 0.4]), gate(s, 0.01, 0.3)); });
once('car_bump', 2, (r) => mix(0.6, [struck(0.4, [[88, 0.07, 0.8], [190, 0.05, 0.8], [410, 0.04, 0.6], [860, 0.03, 0.3]])], [shape(band(pink(0.3, r), 900, 0.5), hit(0.001, 0.04)), 0, 0.9]));
once('car_kerb', 2, (r) => mix(0.55, ...[0, 0.13].map((at, k) => [struck(0.3, [[92, 0.05, 0.8], [215, 0.035, 0.8], [440, 0.02, 0.5]]), at, k ? 0.8 : 1]), [shape(band(pink(0.4, r), 700, 0.6), hit(0.003, 0.05)), 0, 0.6], [struck(0.12, [[1250, 0.012, 0.3], [1900, 0.008, 0.2]]), 0.16 + r() * 0.03, 0.5]));
once('car_brake', 2, (r) => shape(mix(0.7, [band(white(0.7, r), 1500, 1), 0, 0.5], [tone(0.7, (t) => 2350 - 260 * t + 30 * r(), [1, 0.2]), 0, 0.07]), gate(0.7, 0.12, 0.35)), 0.6);
// Brakes that sing a little in the last metre before it stands; and somebody else's tyres, short.
once('car_squeal', 3, (r, i) => { const f = [1950, 2280, 1740][i], w = wander(0.8, r, 0.985, 1.01, 5); return shape(mix(0.8, [tone(0.8, (t) => f * w(t) * (1 - 0.03 * t), [1, 0.12]), 0, 0.5], [band(white(0.8, r), f, 6), 0, 0.5]), (t) => gate(0.8, 0.2, 0.3)(t)); }, 0.45);
once('car_chirp', 3, (r, i) => { const s = 0.42 + i * 0.12, a = wander(s, r, 0.94, 1.06, 9), f = [980, 1090, 890][i]; return shape(mix(s, [tone(s, (t) => f * a(t) * (1 - 0.1 * t), [1, 0.5, 0.2]), 0, 0.5], [tone(s, (t) => f * 1.27 * a(t), [1, 0.3]), 0, 0.35], [band(white(s, r), 1500, 0.8), 0, 0.4]), gate(s, 0.03, 0.2)); }, 0.6);
// The horns (src/horns.js): each another joke. Most of each lies between 400 and 3000 Hz, where small speakers are good.
once('horn_bulb', 3, (r, i) => { const s = 0.25, f0 = [330, 318, 342][i], f = (t) => f0 * (0.86 + 0.2 * Math.sin(Math.min(1, t / 0.2) * 2.5)); return mix(0.36, [shape(soft(mix(s, [band(tone(s, f, [0.6, 1, 0.9, 0.9, 0.6, 0.5, 0.4, 0.3]), 980, 0.9)], [band(tone(s, f, [0, 0, 0.5, 0.8, 1, 0.8, 0.6]), 2100, 1.6), 0, 0.5]), 2.2), gate(s, 0.012, 0.06))], [shape(band(white(0.12, r), (t) => 900 + 6000 * t, 2), gate(0.12, 0.03, 0.06)), 0.22, 0.16]); });
once('horn_duck', 3, (r, i) => { const s = [0.21, 0.17, 0.27][i], f = (t) => [250, 268, 240][i] * (1.12 - 0.35 * ease(t / s)) * (1 + 0.05 * Math.sin(t * 210)), x = tone(s, f, [0.5, 0.7, 1, 1, 0.9, 0.8, 0.7, 0.6, 0.5, 0.5, 0.4, 0.4]); return shape(soft(mix(s, [band(x, (t) => 1050 + 500 * Math.sin((t / s) * 3.1), 3.2)], [band(x, 2350, 4), 0, 0.6], [band(white(s, r), 1500, 1.5), 0, 0.08]), 2.5), gate(s, 0.008, 0.07)); });
once('horn_squeak', 3, (r, i) => { const k = [1, 1.09, 0.93][i], s1 = 0.15, s2 = 0.13; return mix(0.36, [shape(tone(s1, (t) => k * (1500 + 1150 * ease(t / 0.09)) * (1 + 0.02 * Math.sin(t * 380)), [1, 0.3, 0.16]), gate(s1, 0.01, 0.03))], [shape(band(white(s1, r), 3000, 2), gate(s1, 0.01, 0.05)), 0, 0.1], [shape(tone(s2, (t) => k * (2250 - 900 * ease(t / s2)), [1, 0.25, 0.1]), gate(s2, 0.02, 0.06)), 0.19, 0.5]); });
once('horn_wah', 1, () => { const y = buf(2.35); for (const [at, f, s] of [[0, 311, 0.34], [0.4, 294, 0.34], [0.8, 277, 0.34], [1.2, 262, 1.1]]) { const last = s > 1, x = tone(s, (t) => f * (1 - 0.03 * Math.exp(-t / 0.03)) * (last ? 1 - 0.13 * ease((t - 0.3) / 0.8) + 0.022 * Math.sin(t * 34) : 1), [1, 0.9, 0.85, 0.7, 0.6, 0.5, 0.42, 0.34, 0.28, 0.2]); add(y, shape(low(x, (t) => 420 + 1500 * (last ? 0.45 + 0.55 * Math.sin(t * 17) ** 2 : Math.sin((t / s) * Math.PI)), 1.6), gate(s, 0.03, last ? 0.4 : 0.07)), at); } return y; });
once('horn_wheeze', 1, (r) => { const s = 1.9, sag = (t) => 1 - 0.42 * ease((t - 0.5) / 1.1), sick = (t) => (t < 0.5 ? 1 : Math.max(0, 1 - 0.55 * ease((t - 0.5) / 0.9)) * (0.55 + 0.45 * Math.sign(Math.sin(52 * t - 14 * t * t)))), P = [0.9, 1, 0.8, 0.7, 0.6, 0.4, 0.3]; return mix(2.1, [shape(soft(band(mix(s, [tone(s, (t) => 392 * sag(t), P)], [tone(s, (t) => 494 * sag(t) * (1 + 0.01 * Math.sin(t * 40)), P), 0, 0.8]), (t) => 1300 - 500 * ease((t - 0.5) / 1), 0.6), 1.4), (t) => sick(t) * gate(s, 0.015, 0.35)(t))], [shape(band(pink(0.5, r), 900, 0.8), gate(0.5, 0.15, 0.3)), 1.5, 0.5], [shape(tone(0.09, 240, [1, 0.8, 0.6, 0.4]), gate(0.09, 0.01, 0.03)), 1.98, 0.35]); });
on('horn_ship', loop(2.2, (s) => { const r = R(), P = [0.4, 0.5, 0.7, 0.9, 1, 1, 0.95, 0.85, 0.75, 0.65, 0.55, 0.45, 0.36, 0.3]; return soft(mix(s, [low(tone(s, 82.4, P), 1700, 0.6), 0, 1], [low(tone(s, 110.3, P), 1700, 0.6), 0, 0.8], [band(pink(s, r), 500, 0.6), 0, 0.12]), 0.9); }), 0.17);
on('horn_train', loop(2.6, (s) => { const r = rng(1887), P = [0.4, 0.7, 1, 1, 1, 0.95, 0.85, 0.75, 0.6, 0.5, 0.4, 0.3]; return soft(mix(s, ...[[116.8, 0.35], [233.4, 1], [293.1, 0.9], [349.9, 0.85], [414.2, 0.75], [524.4, 0.6]].map(([f, g], i) => [low(tone(s, (t) => f * (1 + 0.0022 * Math.sin(TAU * (t / s) * (3 + i) + i * 2)), P), 4200, 0.6), 0, g]), [band(pink(s, r), 1300, 0.5), 0, 0.3]), 0.55); }), 0.17); // five air chimes and the lowest an octave below: a freight train's, of our own tuning
once('horn_goose', 3, (r, i) => { const s = [0.3, 0.24, 0.36][i], at = s * 0.42, f = (t) => [405, 430, 385][i] * (t < at ? 1 + 0.12 * (t / at) : 1.62 - 0.35 * ((t - at) / (s - at))) * (1 + 0.03 * Math.sin(t * 160)); return shape(soft(band(tone(s, f, [0.6, 1, 0.95, 0.8, 0.6, 0.45, 0.3]), 1250, 1.2), 2), gate(s, 0.015, 0.09)); });
on('horn_kazoo', loop(3.2, (s) => { const N = [0, 4, 2, 7, 3, 5, -1, 2, 6, 0], r = R(), step = s / N.length, f = (t) => { const u = (t % s) / step, i = Math.floor(u) % N.length, a = N[i], b = N[(i + 1) % N.length]; return 294 * 2 ** ((a + (b - a) * ease((u - Math.floor(u) - 0.6) / 0.4)) / 12) * (1 + 0.018 * Math.sin(t * 41)); }, x = tone(s, f, [0.6, 0.8, 1, 0.7, 0.9, 0.6, 0.7, 0.5, 0.5, 0.4, 0.4, 0.3]); return mix(s, [band(soft(x, 3), 900, 0.7), 0, 0.7], [band(soft(x, 3), 2700, 1.5), 0, 0.6], [shape(band(white(s, r), 3300, 1), (t) => Math.max(0, Math.sin(TAU * 294 * t))), 0, 0.12]); }, 0.12), 0.15);
on('horn_wobble', loop(1.2, (s) => tone(s, (t) => 560 * (1 + 0.36 * Math.sin((t / 1.2) * TAU * 6)), [1, 0.55, 0.35, 0.16, 0.08]), 0.02), 0.17);
once('horn_fanfare', 1, (r) => { const y = buf(1.75); for (const [at, f, s, g] of [[0, 494, 0.1, 0.8], [0.13, 494, 0.1, 0.8], [0.26, 415, 0.13, 0.9], [0.42, 622, 0.34, 1], [0.86, 587, 0.1, 0.8]]) add(y, shape(low(tone(s, (t) => f * (1 - 0.05 * Math.exp(-t / 0.02)), [0.8, 1, 0.9, 0.75, 0.6, 0.45, 0.35, 0.25]), 3200, 0.8), gate(s, 0.012, 0.04)), at, g); add(y, shape(soft(band(tone(0.6, (t) => 185 * (1 - 0.2 * ease(t / 0.6)) * (1 + 0.09 * Math.sin(t * 150) * (0.5 + r())), [0.6, 0.8, 1, 1, 0.9, 0.7, 0.6, 0.5, 0.4]), 700, 0.6), 2.5), gate(0.6, 0.02, 0.25)), 1.02, 1.1); return y; });
once('air_brake', 2, (r) => mix(1, [shape(high(white(0.9, r), 1500), (t) => ease(t / 0.01) * (0.25 + Math.exp(-t / 0.09)) * gate(0.9, 0.01, 0.4)(t))], [struck(0.1, [[190, 0.02, 1]]), 0, 0.6]));
once('bus_door', 2, (r) => mix(1.2, [shape(high(white(0.5, r), 2100), gate(0.5, 0.02, 0.3)), 0, 0.35], [shape(low(pink(0.9, r), 1000), gate(0.9, 0.15, 0.2)), 0.1, 0.5], [struck(0.25, [[84, 0.05, 1], [240, 0.03, 0.6], [900, 0.02, 0.3]]), 0.93, 0.9]));
once('bus_kneel', 1, (r) => mix(1.6, [shape(high(white(1.5, r), 2600), gate(1.5, 0.3, 0.7)), 0, 0.3], ...[0.1, 0.5, 0.9].map((at) => [shape(tone(0.16, 940, [1, 0, 0.15]), gate(0.16, 0.01, 0.03)), at, 0.18])));

// ---- the trolley ------------------------------------------------------------------------------------------------------------
on('tram_roll', loop(3.2, (s) => { const y = mix(s, [low(brown(s, R()), 420), 0, 1.6], [band(pink(s, R()), 1250, 0.9), 0, 0.35]); for (let t = 0.3; t < s - 0.35; t += 0.8) for (const q of [0, 0.13]) add(y, struck(0.15, [[88, 0.03, 0.6], [410, 0.02, 0.35], [1300, 0.008, 0.2]]), t + q, 0.5); return y; }, 0.3), 0.15);
on('tram_motor', loop(2, (s) => mix(s, [tone(s, 175, [1, 0.6, 0.35, 0.4, 0.15, 0.2]), 0, 0.5], [tone(s, 262, [1, 0.3]), 0, 0.16], [band(pink(s, R()), 700, 1), 0, 0.2]), 0.1), 0.11);
once('tram_brake', 2, (r, i) => shape(mix(1.7, [tone(1.7, (t) => (i ? 1910 : 2240) - 190 * t + 14 * Math.sin(t * 41), [1, 0.35, 0.18]), 0, 0.4], [band(white(1.7, r), 2600, 2.5), 0, 0.4]), gate(1.7, 0.45, 0.7)), 0.6);
once('tram_bell', 1, () => mix(1.7, ...[0, 0.27].map((at) => [struck(1.4, [[1046, 0.28, 0.6], [1058, 0.26, 0.4], [2790, 0.12, 0.35], [4900, 0.05, 0.2]], 0.0005), at, 0.9])), 0.7);
once('tram_door', 2, (r) => mix(1.5, [shape(low(pink(1.2, r), 1300), gate(1.2, 0.12, 0.2)), 0.05, 0.45], [shape(tone(1.1, 128, [1, 0.5, 0.4, 0.2]), gate(1.1, 0.1, 0.2)), 0.05, 0.1], [struck(0.25, [[100, 0.04, 1], [330, 0.03, 0.5], [1100, 0.015, 0.3]]), 1.18, 0.7]));
once('tram_chime', 1, () => mix(1.5, ...[[523.3, 0], [784, 0.17], [659.3, 0.34]].map(([f, at]) => [struck(1.1, [[f, 0.3, 0.6], [f * 2, 0.15, 0.15], [f * 3, 0.07, 0.05]], 0.004), at]))); // three notes of our own

// ---- signals for who walks --------------------------------------------------------------------------------------------------
once('walk_tick', 1, () => struck(0.06, [[1230, 0.009, 0.8], [2460, 0.005, 0.35], [610, 0.008, 0.3]]), 0.6);
once('walk_wait', 1, () => struck(0.09, [[820, 0.014, 0.8], [1640, 0.007, 0.2]]), 0.6);

// ---- in the air ---------------------------------------------------------------------------------------------------------------
on('wind_fly', loop(11, (s) => { const r = R(), x = pink(s, r); return mix(s, [filt2(x, wander(s, r, 380, 740, 1.6), 0.8)], [high(white(s, R()), 3800), 0, 0.035]); }, 0.8), 0.14);
on('wind_fast', loop(8, (s) => mix(s, [filt2(pink(s, R()), wander(s, R(), 1000, 1500), 0.7)], [low(brown(s, R()), 150), 0, 1.4], [high(white(s, R()), 3000), 0, 0.09]), 0.6), 0.15);
function filt2(x, f, q) { return band(x, f, q); }
once('fly_up', 1, (r) => shape(mix(1.3, [band(pink(1.3, r), (t) => 260 + 1500 * ease(t / 0.8), 1.1)], [shape(low(brown(1.3, r), 160), hit(0.01, 0.18)), 0, 2]), gate(1.3, 0.05, 0.75)));
once('fly_burst', 1, (r) => mix(1.7, [shape(low(brown(1.6, r), 130), hit(0.012, 0.35)), 0, 2.4], [shape(band(pink(1.6, r), (t) => 2100 - 1200 * ease(t / 1.2), 0.8), (t) => ease(t / 0.05) * Math.exp(-t / 0.42)), 0, 0.9], [tone(1.2, (t) => 95 - 40 * t).map((v, i) => v * Math.exp(-i / SR / 0.25)), 0, 0.5]));
once('fly_turn', 2, (r) => shape(band(pink(0.8, r), (t) => 700 + 900 * Math.sin((t / 0.8) * Math.PI), 1.3), (t) => Math.sin((t / 0.8) * Math.PI) ** 2));
once('cheat', 1, (r) => mix(2.1, ...[[349.2, 0], [440, 0.1], [523.3, 0.2], [698.5, 0.3], [880, 0.44]].map(([f, at]) => [gen(1.5, (t) => (Math.sin(TAU * f * t) + 0.2 * Math.sin(TAU * 2 * f * t) * Math.exp(-t / 0.15)) * ease(t / 0.014) * Math.exp(-t / 0.34)), at, 0.8]), [shape(high(white(1.3, r), 5200), (t) => ease(t / 0.35) * Math.exp(-t / 0.4)), 0.15, 0.05]));

// ---- outdoors ---------------------------------------------------------------------------------------------------------------
on('air', loop(12, (s) => mix(s, [low(brown(s, R()), 240), 0, 1], [band(pink(s, R()), wander(s, R(), 420, 760, 2), 0.6), 0, 0.5]), 1), 0.12); // soft air round one
on('leaves', loop(10, (s) => { const r = R(); return shape(band(pink(s, r), wander(s, r, 2700, 4100, 1.5), 0.5), wander(s, r, 0.45, 1, 1.1)); }, 0.8), 0.09);
on('river', loop(10, (s) => { const r = R(), y = mix(s, [band(pink(s, r), 520, 0.6), 0, 0.7]); for (let i = 0; i < 200; i++) { const f = 420 + r() * 900, l = 0.05 + r() * 0.09; add(y, shape(tone(l, (t) => f * (1 + 2.2 * t)), gate(l, 0.01, 0.04)), r() * (s - 0.2), 0.05 + r() * 0.09); } return y; }, 0.7), 0.1);
on('fountain', loop(7, (s) => { const r = R(), y = mix(s, [high(pink(s, r), 900), 0, 0.9]); for (let i = 0; i < 370; i++) { const f = 900 + r() * 1900; add(y, shape(tone(0.03, f), hit(0.002, 0.008)), r() * (s - 0.1), 0.2 * r()); } return y; }), 0.11);
const chirp = (f0, f1, l, wob = 0, rate = 0) => shape(tone(l, (t) => f0 + (f1 - f0) * (t / l) + wob * Math.sin(TAU * rate * t), [1, 0.08]), gate(l, 0.008, 0.03));
once('bird', 7, (r, i) => { // seven small birds, none of them a particular one
  const y = buf(1.7), n = [5, 3, 8, 2, 6, 4, 10][i]; let t = 0.02;
  for (let k = 0; k < n; k++) { const b = [3300, 4200, 2900, 3800, 4700, 2500, 5200][i], u = k % 2, c = [chirp(b, b * 1.25, 0.09), chirp(b * 1.2, b * 0.85, 0.24), chirp(b + u * 500, b + 260, 0.07, 160, 45), chirp(b, b * 0.72, 0.34, 60, 18), chirp(b * (1 - 0.05 * k), b * 0.8, 0.08), chirp(b * (u ? 0.8 : 1.1), b, 0.2, 90, 28), chirp(b, b * 0.9, 0.045)][i]; add(y, c, t, 0.6 + r() * 0.4); t += [0.2, 0.42, 0.13, 0.6, 0.17, 0.3, 0.1][i] * (0.9 + r() * 0.2); }
  return room(y, 0.7, 0.2, 6000, 0.3);
}, 0.6);
once('wings', 2, (r) => { const y = buf(1.1); for (let i = 0, t = 0; i < 9; i++) { add(y, shape(band(pink(0.09, r), 1100, 0.8), hit(0.014, 0.022)), t, 1 - i * 0.09); t += 0.075 + i * 0.006; } return y; });
once('goose', 2, (r, i) => mix(0.5, [shape(band(tone(0.24, (t) => 430 + 190 * Math.sin((t / 0.24) * 2.6), [0.5, 1, 0.9, 0.7, 0.5, 0.3]), 1150, 1.5), gate(0.24, 0.02, 0.08))], i ? [shape(band(tone(0.16, 520, [0.5, 1, 0.8, 0.6, 0.4]), 1250, 1.5), gate(0.16, 0.015, 0.06)), 0.28, 0.8] : [buf(0.1)]), 0.65);
once('squirrel', 1, (r) => { const y = buf(1); for (let i = 0; i < 6; i++) add(y, shape(band(tone(0.06, (t) => 2600 - 9000 * t, [1, 0.7, 0.5]), 2500, 1.4), hit(0.003, 0.018)), i * 0.14 + r() * 0.02, 1 - i * 0.08); return y; }, 0.6);
on('crickets', ring(9, (put) => { const r = R(); for (const [f, n, l] of [[4450, 13, 0.7], [4120, 10, 0.5], [4780, 17, 0.45]]) for (let i = 0; i < n; i++) if (r() < 0.8) for (let k = 0, o = (r() - 0.5) * 0.5; k < 3; k++) put(((i * 9) / n + o + k * 0.034 + f / 9000 + 9) % 9, shape(tone(0.024, f, [1, 0.1]), gate(0.024, 0.006, 0.01)), l * (0.85 + r() * 0.15)); }), 0.07);
once('splash', 2, (r) => { const y = mix(0.8, [shape(band(pink(0.7, r), 1400, 0.6), hit(0.012, 0.11))]); for (let i = 0; i < 14; i++) { const f = 500 + r() * 1300; add(y, shape(tone(0.05, (t) => f * (1 + 4 * t)), gate(0.05, 0.005, 0.02)), 0.05 + r() * 0.5, 0.2 * r()); } return y; });

// ---- people --------------------------------------------------------------------------------------------------------------------
once('talk', 5, (r, i) => babble([1.2, 0.9, 1.5, 1.05, 0.7][i], [285, 330, 265, 305, 350][i], r, i === 1 || i === 4)); // light and high, each another (owner, 30 December 2026: the low ones were creepy)
once('laugh', 2, (r, i) => { const y = buf(1.2); for (let k = 0, t = 0.02; k < 5 + i; k++) { const f = (i ? 430 : 370) - k * 9 + (k % 2) * 25; add(y, shape(voice(0.1, (q) => f * (1.06 - 1.2 * q), i ? 'ie' : 'ae', r, 0.1), gate(0.1, 0.01, 0.045)), t, 1 - k * 0.12); t += 0.125 + r() * 0.03; } return y; });
once('breath', 2, (r, i) => shape(band(pink(0.55, r), i ? 900 : 1500, 0.9), (t) => Math.sin((t / 0.55) * Math.PI) ** 1.5), 0.6);
on('crowd', (() => { const r = R(); return low(ring(9, (put) => { for (let i = 0; i < 80; i++) put(r() * 9, babble(0.7 + r() * 1.2, 230 + r() * 190, r, r() < 0.3), 0.25 + r() * r() * 0.9); }), 5200); })(), 0.12); // (many clear voices, no hiss under them)
once('cheer', 2, (r, i) => { const s = i ? 1.6 : 3, y = buf(s); for (let k = 0; k < (i ? 14 : 34); k++) { const f = 280 + r() * 260, l = s * (0.5 + r() * 0.3), v = 'aeo'[Math.floor(r() * 3)]; add(y, shape(voice(l, (t) => f * (1 + 0.25 * Math.sin((t / l) * 2.4)), v + v, r, 0.15), gate(l, 0.08, l * 0.5)), r() * s * 0.2, 0.4 + r() * 0.6); } add(y, shape(band(pink(s, r), 1900, 0.6), gate(s, 0.25, s * 0.6)), 0, 0.35); return y; });
on('claps', ring(3, (put) => { const r = R(); for (let i = 0; i < 130; i++) put(r() * 3, shape(band(white(0.05, r), 900 + r() * 1500, 1.2), hit(0.0008, 0.007 + r() * 0.006)), 0.3 + r() * 0.7); }), 0.1);
once('bark', 3, (r, i) => mix(0.35, [shape(band(tone(0.17, (t) => (i ? 360 : 300) + 330 * Math.sin((t / 0.17) * 2.8), [0.6, 1, 0.8, 0.7, 0.5, 0.4]), 900, 1), gate(0.17, 0.012, 0.09))], [shape(band(white(0.12, r), 1300, 1), hit(0.004, 0.03)), 0, 0.5]));

// ---- rooms and machines --------------------------------------------------------------------------------------------------------
on('room_quiet', loop(9, (s) => mix(s, [low(brown(s, R()), 170), 0, 1.2], [band(pink(s, R()), 420, 0.7), 0, 0.22]), 0.8), 0.09);
on('room_air', loop(9, (s) => mix(s, [band(pink(s, R()), 330, 0.5), 0, 1], [high(pink(s, R()), 2500), 0, 0.1]), 0.8), 0.1); // vents of a large house
on('hum', loop(2, (s) => mix(s, [tone(s, 60, [0.5, 1, 0.3, 0.5, 0.1, 0.25]), 0, 1], [band(pink(s, R()), 500, 0.8), 0, 0.5]), 0.1), 0.09);
on('washer', ring(3, (put) => { put(0, loop(3, (s) => mix(s, [tone(s, 100, [1, 0.5, 0.4, 0.2]), 0, 0.16], [low(brown(s, R()), 400), 0, 1]))); const r = R(); for (const t of [0.1, 0.75, 1.6, 2.25]) put(t, shape(low(pink(0.6, r), 700), (q) => Math.sin((q / 0.6) * Math.PI) ** 2), 1.3); }), 0.11);
on('treadmill', ring(1.4, (put) => { put(0, loop(1.4, (s) => mix(s, [tone(s, 150, [1, 0.6, 0.4, 0.3]), 0, 0.14], [band(pink(s, R()), 900, 0.6), 0, 0.5]), 0.2)); const r = R(); for (let i = 0; i < 4; i++) put(i * 0.35, low(step(r, { thump: 1.4, f: 70, hf: 900, d: 0.04 }), 900), 0.9); }), 0.11);
once('coffee', 2, (r, i) => (i ? shape(mix(2.2, [high(white(2.2, r), 1900), 0, 0.5], [band(pink(2.2, r), (t) => 700 + 260 * t, 2), 0, 0.8]), gate(2.2, 0.12, 0.25)) : shape(mix(1.5, [tone(1.5, 196, [1, 0.8, 0.6, 0.5, 0.4, 0.3]), 0, 0.12], [band(white(1.5, r), 1700, 0.8), 0, 0.6]), gate(1.5, 0.06, 0.15)))); // the mill, the steam
once('dishes', 3, (r) => mix(0.6, ...Array.from({ length: 3 }, (_, k) => [struck(0.4, [[1900 + r() * 1500, 0.06, 0.6], [3900 + r() * 1500, 0.04, 0.4], [6100, 0.02, 0.2]], 0.0004), k * 0.09 * r() * 1.6, 0.5 + r() * 0.5])), 0.6);
once('typing', 2, (r) => { const y = buf(1.5); let t = 0; while (t < 1.35) { add(y, mix(0.06, [struck(0.05, [[1400 + r() * 900, 0.006, 0.6], [300, 0.01, 0.4]])], [shape(high(white(0.02, r), 2500), hit(0.0005, 0.003)), 0, 0.5]), t, 0.5 + r() * 0.5); t += 0.07 + r() * 0.14 + (r() < 0.12 ? 0.25 : 0); } return y; }, 0.6);
once('page', 3, (r) => shape(band(mix(0.45, [pink(0.45, r)], [white(0.45, r), 0, 0.3]), (t) => 1700 + 2600 * (t / 0.45), 0.7), (t) => (Math.sin((t / 0.45) * Math.PI) ** 1.4) * (0.7 + 0.3 * Math.sin(t * 130 + 3 * Math.sin(t * 57)))), 0.6);
once('copier', 1, (r) => mix(2, [shape(tone(1.9, (t) => 140 + 60 * Math.sin(t * 6.6), [1, 0.5, 0.4, 0.3]), gate(1.9, 0.15, 0.3)), 0, 0.14], ...[0.3, 0.95, 1.6].map((at) => [shape(band(pink(0.3, r), 1900, 0.7), gate(0.3, 0.03, 0.12)), at, 0.6])));
once('ball', 3, (r, i) => struck(0.3, [[88 + i * 9, 0.045, 1], [176, 0.03, 0.5], [620, 0.02, 0.18], [1240, 0.012, 0.1]]));
once('clank', 3, (r) => mix(0.7, [struck(0.6, [[430 + r() * 90, 0.09, 0.5], [1130 + r() * 200, 0.08, 0.45], [2270, 0.05, 0.3], [3900, 0.03, 0.15], [90, 0.04, 0.7]], 0.0005)], [struck(0.3, [[520, 0.05, 0.5], [1460, 0.04, 0.35]]), 0.09 + r() * 0.03, 0.5]));
on('pool', loop(8, (s) => { const r = R(), y = mix(s, [band(pink(s, r), 700, 0.5), 0, 0.5]); for (let i = 0; i < 60; i++) add(y, shape(band(pink(0.3, r), 900 + r() * 700, 0.8), hit(0.03, 0.06)), r() * (s - 0.4), 0.5 * r()); return room(y, 1.5, 0.5, 3000, 0).slice(0, y.length); }, 0.7), 0.1);
on('fire', ring(3, (put) => { const r = R(); put(0, loop(3, (s) => low(brown(s, r), 300)), 1); for (let i = 0; i < 45; i++) put(r() * 3, shape(band(white(0.02, r), 1200 + r() * 3500, 1.5), hit(0.0005, 0.002 + r() * 0.004)), 0.5 * r()); }), 0.08);
once('clock', 1, () => mix(0.1, [struck(0.08, [[2300, 0.006, 0.6], [880, 0.01, 0.4]])]), 0.5);
once('whistle', 2, (r, i) => { const s = i ? 0.7 : 0.35; return room(shape(mix(s, [tone(s, (t) => 2850 + 130 * Math.sign(Math.sin(t * 230)), [1, 0.15])], [band(white(s, r), 2900, 3), 0, 0.3]), gate(s, 0.02, 0.05)), 0.8, 0.3); }, 0.6);
once('goal_horn', 1, () => room(shape(mix(1.9, ...[185, 233, 277].map((f) => [tone(1.9, f, [1, 0.8, 0.7, 0.5, 0.35, 0.25]), 0, 0.5])), gate(1.9, 0.05, 0.3)), 1.4, 0.35), 0.75);
on('skates', ring(2.5, (put) => { const r = R(); for (let i = 0; i < 7; i++) put((i * 2.5) / 7 + r() * 0.12, shape(high(pink(0.3, r), 2100), (t) => Math.sin((t / 0.3) * Math.PI) * (0.7 + 0.3 * Math.sin(t * 210))), 0.5 + r() * 0.5); }), 0.09);
once('puck', 3, (r) => room(struck(0.2, [[410 + r() * 120, 0.018, 1], [980, 0.012, 0.6], [2100, 0.006, 0.4]], 0.0004), 0.9, 0.3));

// ---- music that is made in the campus itself: guitar, brass, a practice room, all of our own ---------------------------------
const midi = (n) => 440 * 2 ** ((n - 69) / 12);
function pluck(f, s, r, bright = 0.5) { const n = Math.round(SR / f), l = new Float32Array(n); for (let i = 0; i < n; i++) l[i] = r() * 2 - 1; const y = buf(s); let p = 0, was = 0; for (let i = 0; i < y.length; i++) { const v = l[p], q = v * (0.5 + bright * 0.45) + was * (0.5 - bright * 0.45); was = v; l[p] = q * 0.9965; y[i] = v; p = (p + 1) % n; } return shape(y, gate(s, 0.001, 0.1)); }
const phrase = (s, notes, make) => ring(s, (put) => { for (const [at, n, l, g = 1] of notes) put(at, make(midi(n), l), g); });
{ const r = R(), B = 0.62, chords = [[45, 52, 57, 60, 64], [41, 48, 57, 60, 65], [48, 52, 55, 60, 64], [43, 50, 55, 59, 65]], n = []; // four chords, one of them late
  chords.forEach((c, k) => { const at = k * 4 * B; [0, 1, 1.5, 2.5, 3].forEach((b, j) => c.forEach((m, i) => { if (j || i < 5) n.push([at + b * B + (j % 2 ? 4 - i : i) * 0.012, m, 1.5, (j ? 0.34 : 0.6) * (i ? 1 : 1.2)]); })); });
  on('guitar', band(phrase(16 * B, n, (f, l) => pluck(f, l, r)), 700, 0.35), 0.13); }
{ const B = 0.5, r = R(), horn = (f, l) => { let p = 0; const off = 1 + (r() - 0.5) * 0.012; return low(gen(l, (t) => { p += (f * off * (1 + 0.004 * Math.sin(t * 33) - 0.05 * Math.exp(-t / 0.03))) / SR; return (2 * (p % 1) - 1) * gate(l, 0.04, 0.06)(t); }), f * 5 + 300, 0.8); };
  on('brass', phrase(16 * B, [[0, 41, 0.4], [1, 48, 0.3], [2, 41, 0.4], [3, 46, 0.3], [4, 43, 0.4], [5, 50, 0.3], [6, 48, 0.4], [7, 48, 0.3], [0, 65, 0.7, 0.5], [1.5, 67, 0.3, 0.5], [2, 69, 0.9, 0.5], [4, 70, 0.4, 0.5], [5, 69, 0.4, 0.5], [6, 67, 1, 0.5], [0, 57, 0.7, 0.4], [2, 60, 0.9, 0.4], [4, 62, 0.9, 0.4], [6, 58, 1, 0.4],
    [8, 41, 0.4], [9, 48, 0.3], [10, 38, 0.4], [11, 45, 0.3], [12, 43, 0.4], [13, 48, 0.3], [14, 41, 0.8], [8, 72, 0.7, 0.5], [9.5, 70, 0.3, 0.5], [10, 69, 0.9, 0.5], [12, 67, 0.4, 0.5], [13, 64, 0.4, 0.5], [14, 65, 0.9, 0.5], [8, 60, 0.7, 0.4], [10, 62, 0.9, 0.4], [12, 58, 0.9, 0.4], [14, 57, 0.9, 0.4]].map(([b, n, l, g]) => [b * B, n, l, g]), horn), 0.13); }
export const key = (f, l, v = 0.6) => gen(l, (t) => { let s = 0; for (let k = 1; k < 9; k++) { const q = f * k * Math.sqrt(1 + 0.0004 * k * k); if (q > 14000) break; s += Math.sin(TAU * q * t) * Math.exp(-t * (0.9 + 0.55 * k + f / 900)) * Math.exp(-(k - 1) * (1.15 - 0.6 * v)); } return s * v * Math.min(1, t / 0.004) * Math.min(1, (l - t) / 0.08); });
on('practice', low(phrase(7.2, [[0, 60], [0.3, 64], [0.6, 67], [0.9, 71], [1.2, 72], [1.5, 71], [1.8, 67], [2.1, 64], [2.4, 62], [2.7, 65], [3, 69], [3.3, 72], [3.6, 74], [3.9, 72], [4.2, 69], [4.8, 65], [5.4, 64], [5.4, 60], [5.4, 48], [0, 48], [2.4, 50]].map(([t, n]) => [t, n, 1.3, 0.6]), (f, l) => key(f, l)), 1500), 0.11); // somebody practises, behind a wall
once('organ', 1, () => room(low(mix(4.2, ...[[43, 0], [55, 0], [62, 0], [67, 0], [71, 0]].map(([n, at]) => [shape(tone(4, midi(n), [1, 0.6, 0.15, 0.35, 0, 0.1, 0, 0.12]), gate(4, 0.08, 0.5)), at, 0.4])), 2600), 1.8, 0.4, 2500, 1.2), 0.6);
on('alarm', ring(1, (put) => { for (const t of [0, 0.5]) put(t, shape(band(tone(0.32, 780, [1, 0.6, 0.8, 0.4, 0.5]), 1700, 0.6), gate(0.32, 0.006, 0.02))); }), 0.09);
once('clapper', 1, (r) => room(mix(0.2, [shape(band(white(0.1, r), 1800, 0.8), hit(0.0005, 0.008))], [struck(0.1, [[620, 0.012, 0.8], [1240, 0.008, 0.5]])]), 0.4, 0.25));
once('egg', 2, (r, i) => mix(0.6, [low(shape(pink(0.4, r), hit(0.002, i ? 0.05 : 0.03)), i ? 900 : 1800)], ...(i ? [[struck(0.1, [[1900, 0.006, 1], [3100, 0.004, 0.6]]), 0.005, 0.5], [shape(tone(0.12, (t) => 340 - 1300 * t), hit(0.006, 0.03)), 0.05, 0.4]] : [[struck(0.2, [[120, 0.04, 1]]), 0, 0.7]])));
once('film', 1, () => low(phrase(6, [[0, 45, 2], [0, 57, 2], [0.8, 60, 1.6], [1.6, 64, 1.6], [2.4, 65, 2.4], [2.4, 41, 2.6], [3.6, 64, 1.5], [4.4, 60, 1.4]].map(([t, n, l]) => [t, n, l, 0.5]), (f, l) => shape(tone(l, (t) => f * (1 + 0.006 * Math.sin(t * 34)), [1, 0.5, 0.35, 0.2, 0.1]), gate(l, 0.25, 0.5))), 1700)); // a slow tune out of a loudspeaker
once('megaphone', 2, (r) => { const x = babble(1.3, 165, r); return soft(band(x, 1500, 1.4), 6); }, 0.6);

// ---- the game's own small sounds ----------------------------------------------------------------------------------------------
// The pages, the errands and the book: felt and warm wood, a soft beginning, and only notes of F major pentatonic (F G A C D), which go with every bar of the music.
const N = { F3: 174.6, C4: 261.6, F4: 349.2, G4: 392, A4: 440, C5: 523.3, D5: 587.3, F5: 698.5, A5: 880 };
const felt = (f, d = 0.16, a = 0.014) => gen(d * 5, (t) => (Math.sin(TAU * f * t) + 0.16 * Math.sin(TAU * 2 * f * t) * Math.exp(-t / (d * 0.5)) + 0.05 * Math.sin(TAU * 3 * f * t) * Math.exp(-t / (d * 0.3))) * ease(t / a) * Math.exp(-t / d));
once('ui_click', 3, (r, i) => mix(0.3, [felt([N.F4, N.A4, N.C5][i], 0.055, 0.008)], [felt(N.F3, 0.035, 0.008), 0, 0.35]), 0.5);
once('ui_open', 1, (r) => mix(0.7, [felt(N.F4, 0.12)], [felt(N.C5, 0.14), 0.07, 0.8], [shape(low(pink(0.3, r), 1400), (t) => Math.sin((t / 0.3) * Math.PI) ** 2), 0, 0.12]), 0.5);
once('ui_close', 1, (r) => mix(0.7, [felt(N.C5, 0.1)], [felt(N.F4, 0.13), 0.07, 0.8], [shape(low(pink(0.26, r), 1100), (t) => Math.sin((t / 0.26) * Math.PI) ** 2), 0, 0.12]), 0.5);
once('stamp', 2, (r) => mix(0.8, [struck(0.3, [[87.3, 0.06, 1], [174.6, 0.04, 0.5]], 0.004)], [shape(low(white(0.15, r), 1500), hit(0.004, 0.016)), 0, 0.4], [felt(N.A4, 0.12), 0.06, 0.3], [felt(N.C5, 0.14), 0.13, 0.3]));
once('gift', 1, (r) => mix(1.2, [shape(low(pink(0.3, r), 2400), gate(0.3, 0.08, 0.2)), 0, 0.25], [felt(N.C5, 0.17), 0.1], [felt(N.F5, 0.2), 0.22, 0.8]), 0.55);
once('errand_take', 1, () => mix(1.3, [felt(N.A4, 0.2)], [felt(N.D5, 0.24), 0.15, 0.9]), 0.55);
once('errand_step', 1, () => mix(0.9, [felt(N.D5, 0.16)], [felt(N.A4, 0.16), 0, 0.3]), 0.5);
once('errand_done', 1, () => mix(2, ...[[N.F4, 0], [N.A4, 0.14], [N.C5, 0.28], [N.F5, 0.44]].map(([f, at], i) => [felt(f, 0.3), at, 1 - i * 0.08]), [felt(N.F3, 0.4), 0.44, 0.5]), 0.6);
once('sit', 2, (r) => mix(0.4, [low(step(r, { thump: 0.7, f: 80, hiss: 0.5, hf: 600, hd: 0.05 }), 900)], [shape(band(pink(0.3, r), 1500, 0.7), gate(0.3, 0.06, 0.2)), 0, 0.25]));

// (Last in the file: the seeds go by the order, and the others keep theirs.) A light shower: a soft bed without hiss, and over it single drops, near and far, on stone, leaves and puddles; each at a moment and a note of its own.
on('rain', ring(13, (put) => {
  const r = R(), bed = loop(13, (s) => mix(s, [low(high(pink(s, r), 380, 0.6), wander(s, r, 2300, 3300, 1.7), 0.5), 0, 0.62], [band(brown(s, r), 210, 0.6), 0, 0.12]), 1.2); put(0, bed);
  for (let i = 0; i < 620; i++) { const l = 0.03 + 0.03 * r(), f = 900 + 2300 * r() ** 1.5, g = 0.02 + 0.13 * r() ** 4; put(r() * 13, shape(tone(l, (t) => f * (1 + 5 * t)), gate(l, 0.002, l * 0.8)), g); } // into water: it rises a little
  for (let i = 0; i < 520; i++) put(r() * 13, shape(band(pink(0.02, r), 1500 + 1900 * r(), 0.9), hit(0.001, 0.0035)), 0.06 + 0.3 * r() ** 3); // on stone and leaves
}), 0.085);

export const EFFECTS = E;
