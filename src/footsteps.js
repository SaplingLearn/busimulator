// A footstep, put together anew each time out of small soft pieces (tools/sound/effects.mjs): the heel, the sole that rolls over the ground, the toes
// a tenth of a second later, and what the ground adds; who runs comes down on the forefoot, once. Each piece is one of ten or so, with a
// loudness, pitch, dullness and moment of its own, so no step is like another; which of them come together does not come again within SPAN steps.
// Left and right are not quite the same foot, now and then one drags, is light or finds some grit, and all of it drifts as one walks on. Pure.
//
//   const F = createFeet(takes, random, shoes)     takes(name): how many there are of a piece; shoes: shoesOf(seed), else the player's own
//   F.step(out, { floor, v, every, climb, wet })   out: plan(), filled for E.step() of src/sound-engine.js; out.level: how loud
//   F.land(out, { floor, hard, wet })              down from the air
export const SPAN = 64, LAYERS = 6;
/** What each ground does to the pieces: heel, sole, toes, forefoot, its own piece; how dull (Hz); how loud over all; twice: it gives under the heel and again under the toes. */
export const FLOOR = {
  pave: { heel: 1, sole: 0.6, toe: 0.55, fore: 1, own: 0.5, dull: 6500, level: 1 }, brick: { heel: 0.95, sole: 0.6, toe: 0.55, fore: 0.95, own: 0.65, dull: 5600, level: 1 },
  grass: { heel: 0.4, sole: 0.2, toe: 0.2, fore: 0.45, own: 0.8, twice: true, dull: 5200, level: 0.86 }, gravel: { heel: 0.5, sole: 0.2, toe: 0.3, fore: 0.55, own: 0.8, twice: true, dull: 7000, level: 0.95 },
  tile: { heel: 0.9, sole: 0.45, toe: 0.55, fore: 0.9, own: 0.6, dull: 7000, level: 1 }, wood: { heel: 0.65, sole: 0.42, toe: 0.45, fore: 0.6, own: 0.8, dull: 4800, level: 1 },
  carpet: { heel: 0.5, sole: 0.2, toe: 0.25, fore: 0.5, own: 1, dull: 1900, level: 0.85 }, soft: { heel: 0.7, sole: 0.36, toe: 0.45, fore: 0.75, own: 0.8, dull: 3400, level: 1 },
};
const OWN = Object.fromEntries(Object.keys(FLOOR).map((f) => [f, `step_${f}`])), PLAYER = { heel: 1, sole: 1, toe: 1, own: 1, rate: 1, dull: 1 };
export const plan = () => ({ n: 0, level: 0, name: Array(LAYERS).fill(''), take: new Int16Array(LAYERS), after: new Float64Array(LAYERS), rate: new Float64Array(LAYERS), gain: new Float64Array(LAYERS), dull: new Float64Array(LAYERS) });
/** Whose shoes: canvas, leather, boots, something that drags. */
export function shoesOf(seed) {
  const h = (k) => { const s = Math.sin(seed * 12.9898 + k * 78.233) * 43758.5453; return s - Math.floor(s); };
  return { heel: 0.7 + 0.6 * h(1), sole: 0.5 + 1.1 * h(2) ** 1.5, toe: 0.6 + 0.8 * h(3), own: 0.7 + 0.6 * h(4), rate: 0.86 + 0.3 * h(5), dull: 0.65 + 0.7 * h(6) };
}
const db = (v) => 10 ** (v / 20), clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export function createFeet(takes, random = Math.random, shoes = PLAYER) {
  const g = () => (random() + random() + random() - 1.5) * 1.15; // about as a bell curve, never over 1.7
  const were = new Map(), done = new Int32Array(SPAN).fill(-1), took = new Int16Array(4); let at = 0, foot = 1, weight = 0, tone = 0, drag = 0, odd = 0, shoe = shoes;
  /** One of a piece's takes, none of the last three. */
  function take(name) {
    let w = were.get(name); if (!w) were.set(name, (w = new Int16Array(4).fill(-1))); const n = takes(name); let k = 0; do k = Math.floor(random() * n); while (n > 4 && (k === w[0] || k === w[1] || k === w[2])); return k;
  }
  const used = (name, k) => { const w = were.get(name); w[2] = w[1]; w[1] = w[0]; w[0] = k; };
  function put(o, name, k, after, rate, gain, dull) { const i = o.n++; o.name[i] = name; o.take[i] = k; o.after[i] = Math.max(0, after); o.rate[i] = clamp(rate * shoe.rate, 0.6, 1.6); o.gain[i] = gain; o.dull[i] = clamp(dull * shoe.dull, 400, 15000); }
  return {
    /** The next one has other shoes on. */
    wear(s) { shoe = s; },
    step(o, { floor = 'pave', v = 1.4, every = 0.5, climb = 0, wet = 0 }) {
      const S = FLOOR[floor] ?? FLOOR.pave, own = OWN[floor] ?? OWN.pave, run = v > 2.35 || climb > 0.06, first = run ? 'step_fore' : 'step_heel'; foot = -foot; o.n = 0;
      weight += -0.05 * weight + 0.28 * g(); tone += -0.04 * tone + 0.22 * g(); drag += -0.05 * drag + 0.25 * g(); // slow: over some twenty steps
      let n = 0, key = 0; const leaves = !run || random() < 0.7; do { took[0] = take(first); took[1] = take('step_sole'); took[2] = leaves ? take('step_toe') : 31; took[3] = take(own); key = (((took[0] * 32 + took[1]) * 32 + took[2]) * 32 + took[3]) * 2 + (run ? 1 : 0); } while (done.includes(key) && ++n < 20);
      done[at] = key; at = (at + 1) % SPAN; used(first, took[0]); used('step_sole', took[1]); if (leaves) used('step_toe', took[2]); used(own, took[3]);
      odd = odd ? 0 : random() < 0.24 ? 1 + Math.floor(random() * 3) : 0; // 1 it drags, 2 it is light, 3 there is grit; never twice running
      const w = clamp(weight + 1.5 * g() + 0.25 * foot, -4, 3) - (odd === 2 ? 3 : 0) + (climb < -0.06 ? 1.5 : 0), pitch = 1 + 0.03 * tone + 0.018 * foot, D = S.dull * 2 ** (0.3 * tone + 0.35 * g() - (odd === 2 ? 0.5 : 0)), late = 0.009 * random();
      const roll = clamp(every, 0.25, 0.7) * 0.19 * (1 + 0.16 * g()), sole = S.sole * shoe.sole * db(1.5 * drag + 2.5 * g()) * (odd === 1 ? 2.1 : 1), grit = S.own * shoe.own * db(2 * g()) * (odd === 3 ? 1.6 : 1);
      if (run) { // one contact; the sole slips a little, the toes leave when the foot does
        put(o, first, took[0], late, pitch * (1 + 0.06 * g()), S.fore * shoe.heel, D); put(o, 'step_sole', took[1], late + 0.008 + 0.012 * random(), pitch * (1.12 + 0.12 * g()), 0.7 * sole, D * 1.1);
        put(o, own, took[3], late + 0.006 * random(), pitch * (1.04 + 0.08 * g()), grit, D * 1.3); if (leaves) put(o, 'step_toe', took[2], late + every * 0.42 * (1 + 0.12 * g()), pitch * (1.1 + 0.1 * g()), 0.2 * S.toe * shoe.toe * db(3 * g()), D);
      } else {
        const down = climb < -0.06; // down the stairs the toes come first
        put(o, first, took[0], late + (down ? roll * 0.7 : 0), pitch * (1 + 0.06 * g()), S.heel * shoe.heel, D); put(o, 'step_sole', took[1], late + roll * (0.15 + 0.4 * random()), pitch * (1 + 0.14 * g()) * (odd === 1 ? 0.85 : 1), sole, D * 0.9);
        put(o, 'step_toe', took[2], late + (down ? 0 : roll), pitch * (1 + 0.1 * g()), S.toe * shoe.toe * db(2.5 * g()) * (down ? 1.5 : 1), D * 0.95); put(o, own, took[3], late + roll * (0.05 + 0.5 * random()), pitch * (1 + 0.1 * g()), grit, D * 1.3);
      }
      if (S.twice) { const k = take(own); used(own, k); put(o, own, k, late + (run ? 0.03 + 0.03 * random() : roll * (1 + 0.15 * g())), pitch * (1.05 + 0.1 * g()), S.own * shoe.own * 0.7 * db(2.5 * g()), D * 1.2); }
      if (wet > 0.3 && !(floor === 'carpet' || floor === 'soft' || floor === 'wood' || floor === 'tile')) { const k = take('step_wet'); used('step_wet', k); put(o, 'step_wet', k, late + 0.02 * random(), 1 + 0.12 * g(), 0.35 * wet * db(3 * g()), 9000); }
      o.level = S.level * db(w + 1.1 * (clamp(v, 0.8, 6.5) - 1.4)); return o;
    },
    land(o, { floor = 'pave', hard = 0, wet = 0 }) {
      const S = FLOOR[floor] ?? FLOOR.pave, own = OWN[floor] ?? OWN.pave, name = hard > 0.45 ? 'land_hard' : 'land_soft', a = take(name), b = take(own), c = take('step_sole'); used(name, a); used(own, b); used('step_sole', c); o.n = 0;
      put(o, name, a, 0, 1 + 0.07 * g(), 1, S.dull * (0.6 + 0.6 * hard)); put(o, own, b, 0.006, 0.9 + 0.08 * g(), S.own * (0.7 + 0.8 * hard), S.dull * 1.3); put(o, 'step_sole', c, 0.05 + 0.03 * random(), 0.85 + 0.1 * g(), S.sole * 0.8, S.dull);
      if (wet > 0.3 && S.dull > 5000) { const k = take('step_wet'); used('step_wet', k); put(o, 'step_wet', k, 0.004, 0.85, 0.7 * wet, 9000); } o.level = db(1.5 * g()); return o;
    },
  };
}
