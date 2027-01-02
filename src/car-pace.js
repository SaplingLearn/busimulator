// How fast the player's car goes: the motor, its gears, the air and the brakes, by kind. Pure: no picture, no three.js, and nothing
// is allocated while driving. src/driving.js steers and asks this for the speed; src/sound.js plays the very same motor (`revs`,
// `load`, `shifts`), so what is heard is what is driven.
//
//   const m = createMotor()                      m.on(carPace('suvA')): that car, standing, in first gear
//   m.step(dt, v, pedal, floor, grade) -> v      forwards only. pedal: W is held; floor: with Shift, the foot to the floor; grade: rise of
//                                                the road per metre. Brakes and reverse are the caller's (brakeAt, BACK).
//   m.revs firings a second, m.load 0..1 how hard it pulls, m.gear 0.., m.shifts how often it has changed
//
//   dv/dt = pull(gear, revs, v) - roll - air v^2 - g grade        all of it per kilogram: m/s^2
//
// The tyres limit the start (`start`), after that the motor's power does: pull = power / v, so every further mile an hour takes
// longer than the last. An ordinary foot (W alone) gives plenty from standing and only what holds `cruise` once it is reached.

const G = 9.81;
/**
 * start: m/s^2 from standing, foot to the floor; power: W for each kg; air: 1/m, about five times a real car's, or it would not run out of breath
 * on streets as short as these; cruise: m/s that W alone goes up to; brake: m/s^2; grip: m/s^2 to the side at most.
 */
export const CAR_PACE = {
  small: { start: 5.0, power: 58, air: 0.00165, cruise: 20, brake: 8.6, grip: 6.5 },
  sedan: { start: 4.7, power: 58, air: 0.00160, cruise: 20, brake: 8.5, grip: 6.2 },
  wagon: { start: 4.4, power: 54, air: 0.00165, cruise: 20, brake: 8.3, grip: 6.0 },
  suv: { start: 4.0, power: 50, air: 0.00170, cruise: 19.5, brake: 8.0, grip: 5.6 },
  pickup: { start: 3.8, power: 49, air: 0.00180, cruise: 19, brake: 7.7, grip: 5.3 },
  van: { start: 3.4, power: 43, air: 0.00180, cruise: 18.5, brake: 7.7, grip: 5.2 },
  truck: { start: 2.6, power: 30, air: 0.00190, cruise: 16.5, brake: 6.6, grip: 4.3 },
  bus: { start: 2.0, power: 22, air: 0.00170, cruise: 15, brake: 5.8, grip: 3.8 },
};
const KIND_OF = [[/^sedan/, 'sedan'], [/^hatch/, 'small'], [/^wagon/, 'wagon'], [/^suv/, 'suv'], [/^pickup/, 'pickup'], [/^(boxtruck|stepvan|minibus)/, 'truck'], [/^(bus|artic)/, 'bus'], [/van/i, 'van']];
export const PEDAL = {
  easy: 0.86, more: 1.2,       // W alone: share of `start`; times the power that holds `cruise`, on top from standing, none left there
  roll: 0.3, motor: 0.75,      // m/s^2: the tyres; the motor when no key is held, at 60 firings a second
  breath: 0.12, change: 0.26,  // share of the pull left while it changes gear; s that takes
  bite: 0.12,                  // s until the brakes hold fully
};
export const BACK = { top: 4, push: 3 }; // m/s, m/s^2: backwards
export const MPH = 1 / 0.44704;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
for (const [name, K] of Object.entries(CAR_PACE)) {
  let lo = 5, hi = 60; for (let i = 0; i < 50; i++) { const v = (lo + hi) / 2; if (K.power / v > PEDAL.roll + K.air * v * v) lo = v; else hi = v; }
  K.name = name; K.top = lo; K.hold = (PEDAL.roll + K.air * K.cruise ** 2) * K.cruise; // m/s: with Shift, on a very long straight; W/kg that cruise needs
  Object.freeze(K);
}
/** The numbers of a body of src/vehicle-bodies.js, by its name. */
export const carPace = (body) => CAR_PACE[KIND_OF.find(([re]) => re.test(body ?? ''))?.[1] ?? 'sedan'];

const RATIO = [19, 11, 7.2, 5.2, 4], IDLE = 26; // firings of the motor for each metre, by gear; a second when it stands
/**
 * The gearbox. step(dt, v, gas 0..1) -> revs: firings a second. Under load it shifts late, else early, and down again when the foot goes to the floor;
 * while it shifts the motor hangs free. load: how hard it pulls, 0..1.
 */
export function createGearbox() {
  const B = { gear: 0, revs: IDLE, load: 0, shift: 0, shifts: 0, spin: 0, // spin: the driven wheels turn faster than the road goes by, 0..1
    step(dt, v, gas) {
      const f = v * RATIO[B.gear], up = 66 + 50 * gas, down = 34 + 50 * gas; B.shift = Math.max(0, B.shift - dt);
      if (!B.shift && f > up && B.gear < RATIO.length - 1) { B.gear++; B.shift = PEDAL.change; B.shifts++; } else if (!B.shift && f < down && B.gear && v * RATIO[B.gear - 1] < up - 8) { B.gear--; B.shift = 0.2; }
      const slip = B.gear ? 0 : 30 * gas * (1 - smooth(1.5, 4, v)), want = Math.max(IDLE + slip + 92 * B.spin * (1 - smooth(3, 9, v)), v * RATIO[B.gear] * (1 + 0.3 * B.spin)); // (from standing the clutch slips: it turns faster than the wheels)
      B.revs += (want - B.revs) * (1 - Math.exp(-dt * (want > B.revs ? 9 : 11))); B.load += ((B.shift > 0.08 ? 0 : gas) - B.load) * (1 - Math.exp(-dt * 12)); return B.revs;
    },
    reset() { B.gear = 0; B.revs = IDLE; B.load = 0; B.shift = 0; B.spin = 0; } };
  return B;
}

export function createMotor() {
  let K = CAR_PACE.sedan; const box = createGearbox();
  return {
    get kind() { return K; }, get gear() { return box.gear; }, get revs() { return box.revs; }, get load() { return box.load; }, get shifts() { return box.shifts; }, get shifting() { return box.shift > 0; }, set spin(s) { box.spin = s; }, get spin() { return box.spin; },
    on(pace) { K = pace; box.reset(); },
    step(dt, v, pedal, floor, grade = 0) {
      let a = -G * grade, gas = 0; const drag = PEDAL.roll + K.air * v * v;
      if (pedal) {
        const u = Math.min(1, v / K.cruise), full = Math.min(K.start, K.power / Math.max(v, 1));
        // (an ordinary foot is off the gas again a little over its speed)
        const want = floor ? full : Math.min(K.start * PEDAL.easy, K.hold * (1 + PEDAL.more * (1 - u * u * u)) / Math.max(v, 1)) * clamp(1 - (v - K.cruise) / 1.5, 0, 1);
        gas = clamp(want / full, 0, 1);
        const lively = 0.84 + 0.16 * smooth(34, 80, box.revs), breath = box.shift > 0.04 && box.gear ? PEDAL.breath : 1; // low revs pull a little less
        a += Math.min(want, full) * lively ** (floor ? 1 : 0) * breath - drag;
      } else a -= drag + PEDAL.motor * clamp(box.revs / 60, 0.5, 1.6) * Math.min(1, v / 0.6 + 0.4);
      box.step(dt, v, gas);
      return Math.max(0, v + a * dt);
    },
    /** While something else says how fast it goes (the brakes, backwards): only the gears and the sound follow. */
    idle(dt, v, gas = 0) { box.step(dt, Math.abs(v), gas); },
  };
}
/**
 * The back wheels lose their grip: a little under power in a bend, much with the foot to the floor or the hand brake, and then the tail comes round.
 * All of it is one angle, between where the car points and where it goes (`angle`, rad, over 0: the nose further to the left). What pushes the tail out is
 * the turning of the nose, what brings it back is the grip that is left. The front wheels are turned against it by themselves, as a driver does it
 * who knows how: with four keys nobody could.
 *   T.ask(side, most, lock) -> rad      where the front wheels want to be
 *   T.grip(dt, v, how)                  how: { gas, hard, hand, wet, both }; both: W and S, the wheels spin and the car stands
 *   T.bend(steer, base) -> 1/m          how much the nose turns on a metre of the way, which goes along heading - angle
 *   T.went(dh, dt, v)                   it has turned so far
 *   T.scrub(dt, v) -> v                 sliding sideways costs speed
 *   T.whirl(dt, steer, base, on) -> rad/s   the burnout: how fast the tail swings round the front wheels, which the brakes hold. Nothing pushes the tail aside.
 *       The front wheels point to a side and take the nose along; the back ones spin, and a tyre that slides has one friction only, against the way it
 *       slides: nearly all of it goes into the spinning, so sideways it holds like a tyre on oil (swing / spinning speed of it). So the swing grows slowly, goes
 *       on when the wheels are straight again, has to be steered against, and ends soon once the wheels stop spinning and grip.
 *       With the weight where cars have it, the grip turns it by mu * g / base.
 */
const TAIL = { small: 1, sedan: 1, wagon: 0.9, suv: 0.8, pickup: 1, van: 0.6, truck: 0.35, bus: 0.12 };
export const DRIFT = { most: 0.7, lock: 1.1, side: 0.11, ease: 0.1, floor: 0.68, far: 0.52, catch: 3.4, free: 1.1, hand: 0.92, quick: 7, back: 4.5, push: 3.2, burn: 3.2, creep: 0.35, from: 2.5, pull: 2.15, rub: 7.4, skim: 7 }; // (pull: rad/s^2 the front wheels give at most, rub: m/s^2 of a sliding tyre, skim: m/s the back wheels spin faster than the road)
export function createTail() {
  let K = CAR_PACE.sedan, much = 1, hold = 0, push = 0, keys = 0;
  const T = { angle: 0, loose: 0, burn: 0, swing: 0,
    on(pace) { K = pace; much = TAIL[pace.name] ?? 1; T.calm(); }, calm() { T.angle = T.loose = T.burn = T.swing = push = 0; keys = 0; hold = K.grip * 1.2; }, get much() { return much; },
    ask(side, most, lock) {
      keys = side;
      const a = Math.abs(T.angle), out = side * T.angle > 0 ? 1 - 0.92 * smooth(0.3, DRIFT.most, a) : 1; // (far out already: no more of it)
      return clamp(side * Math.min(lock, most * (1 + DRIFT.lock * T.loose)) * out - 0.88 * T.angle, -lock, lock);
    },
    grip(dt, v, { gas = 0, hard = false, hand = false, wet = 0, both = false, turning = 0 }) {
      const go = gas * (hard ? DRIFT.floor : DRIFT.ease) * smooth(2, 6, v) * (1 - 0.55 * smooth(20, 32, v)) * Math.max(Math.abs(turning), hard ? Math.min(1, Math.abs(T.angle) * 4) : 0), want = v < 1 || much < 0.3 ? 0 : much * Math.min(1, Math.max(go, hand ? DRIFT.hand * smooth(2.5, 7, v) : 0) * (1 + 0.45 * wet));
      T.loose += (want - T.loose) * (1 - Math.exp(-dt * (want > T.loose ? DRIFT.quick : DRIFT.back))); T.burn += ((both ? 1 : 0) - T.burn) * (1 - Math.exp(-dt * (both ? 5 : DRIFT.burn)));
      hold = K.grip * (1.28 - 0.8 * T.loose) * (1 - 0.25 * wet); push = gas && !hand ? DRIFT.push * T.loose : 0; if (v < 0.5 || (Math.abs(T.angle) < 0.012 && T.loose < 0.04)) T.angle = 0;
    },
    get slides() { return T.angle !== 0 || T.loose > 0.04; },
    bend(steer, base) { return (Math.cos(T.angle) * Math.tan(steer) + Math.sin(T.angle)) / base * (1 - T.burn); }, // (the back wheels lead nothing while they spin on the spot)
    whirl(dt, steer, base, on, wet = 0) {
      if (!on && !T.swing) return 0; const n = Math.max(1, Math.ceil(dt * 120)), q = dt / n, rub = DRIFT.rub * (1 - 0.3 * wet) / base, pull = on ? DRIFT.pull * much * T.burn * Math.sin(steer) * (1 - 0.3 * wet) * 2.7 / base : 0;
      for (let i = 0; i < n; i++) { const w = T.swing + pull * q, s = Math.abs(w) * base, r = rub * s / Math.max(1e-6, Math.hypot(s, DRIFT.skim * T.burn)) * q; T.swing = Math.abs(w) <= r ? 0 : w - Math.sign(w) * r; }
      return T.swing;
    },
    went(dh, dt, v) { if (!T.slides || v < 0.5) return; const a = T.angle + dh, out = Math.abs(a), more = (DRIFT.catch * Math.max(0, out - DRIFT.far) + (keys * a > 0 ? 0 : DRIFT.free) * out) * Math.sign(a); // (beyond `far`, and when he steers no more into it, it is caught: nobody spins round by accident)
      T.angle = clamp(a - ((hold * Math.tanh(a / DRIFT.side) + push * Math.sin(a)) / Math.max(v, 2) + more) * dt, -1.15, 1.15); if (a * T.angle < 0 && Math.abs(dh) < 0.02) T.angle = 0; },
    scrub(dt, v) { return T.angle && v > 0 ? Math.max(0, v - hold * 0.75 * Math.abs(Math.sin(T.angle)) * dt) : v; },
  };
  return T;
}
/** m/s^2 of the brakes after they were pressed for t s. */
export const brakeAt = (K, t) => K.brake * clamp(0.35 + 0.65 * t / PEDAL.bite, 0, 1);
/** m to stand still from v m/s. */
export function stopsIn(K, v) { let way = 0, t = 0; const dt = 1 / 240; while (v > 0) { v -= brakeAt(K, t) * dt; way += Math.max(0, v) * dt; t += dt; } return way; }
/** rad the front wheels may turn at v m/s, for a car with `base` m between its axles; and how fast they follow the keys: slower at speed, so that a touch stays a touch. */
export const steerMost = (K, v, base, lock) => Math.min(lock, Math.atan((base * K.grip) / Math.max(1, v * v)));
export const steerSpeed = (most, rate, held) => Math.min(rate, most / (held ? 0.3 : 0.18));
