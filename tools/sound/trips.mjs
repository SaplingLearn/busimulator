// A ride on a bicycle for plaza(): what the player's own things say while he does this and that, second by second.
//   await plaza({ seconds: RIDE.seconds, tables: false, drive: ride({ motor: null }) })
import { cue } from '../../src/sound-cue.js';

const between = (t, a, b) => t >= a && t < b;
/** On at 1 s, pedals to 6 m/s, bell at 12, rolls from 16 (bell at 18), over the lawn from about 20, brakes at 24, stands from 26. */
export const RIDE = { seconds: 30, on: 1, pedal: [2, 16], roll: [16, 24], brake: [24, 26], stand: [26.3, 30], bells: [12, 18] };
export function ride({ motor = null, name = 'city' } = {}) {
  let v = 0, last = 0, rung = 0; const pace = { v: 0, turn: 1 / 5, pedals: false, pace: { name, motor } };
  return (t, ctx) => {
    const P = ctx.player, dt = t - last; last = t; if (!t) P.position.x = -75; P.position.z = -45;
    if (t < RIDE.on) return; P.rideState = t < RIDE.pedal[0] ? 2 : 3; P.bikePace = pace; pace.pedals = between(t, ...RIDE.pedal); pace.turn = 1 / (v < 2.5 ? 2.3 : v < 4 ? 3.9 : 5);
    if (pace.pedals) v += (6 - v) * dt * 0.45; else if (between(t, ...RIDE.roll)) v = Math.max(0, v - 0.18 * dt); else if (t >= RIDE.brake[0]) v = Math.max(0, v - 3.4 * dt);
    P.speed = pace.v = v; P.position.x += v * dt; if (rung < RIDE.bells.length && t >= RIDE.bells[rung]) { rung++; cue('bell', P.position.x, P.position.z); }
  };
}

/** Into a car at 1 s; full throttle from 5, S from 13 till it stands; off again at 18, hand brake and wheel from 23; a kerb at 28, the lawn till 34, where it rolls to a stop; out at 38. */
export const DRIVE = { seconds: 42, on: 1, pull: [5, 13], brake: [13, 14.6], idle: [15.5, 18], again: [18, 23], hand: [23, 24.4], kerb: 28, grass: [28.6, 33], out: 38 };
export function drive() {
  const D = DRIVE, car = { v: 0, turn: 0, gas: 0, brake: 0, hand: false, hard: false }; let last = 0, kerb = false, x = 0;
  const step = (t, dt) => { // (what src/driving.js does with the keys, on an empty square)
    const gas = between(t, ...D.pull) || between(t, ...D.again) || between(t, 25, 33), hard = between(t, ...D.pull), s = between(t, 13, 15), hand = between(t, ...D.hand), top = hard ? 13.9 : t > 24 ? 7 : 11.2;
    let v = car.v; if (hand) v -= 7 * dt; else if (s) v -= 8.5 * dt; else if (gas) v += v < top ? 4.4 * (1.06 - (v / top) ** 2) * dt : -2 * dt; else v -= (t > 33 ? 1.1 + v * 0.09 : 0) * dt; car.v = Math.max(0, v);
    car.gas = gas ? 1 : 0; car.hard = hard; car.brake = s && car.v > 0 ? 1 : 0; car.hand = hand && car.v > 0; car.turn = hand ? 6.2 / Math.max(3, car.v) : 0; return car.v * dt;
  };
  let start = 0; for (let t = 0; t < D.kerb; t += 0.01) start -= step(t, 0.01); car.v = 0;
  return (t, ctx) => {
    const P = ctx.player, dt = t - last; last = t; P.position.z = -45; if (!t) x = 30 + start; const on = t >= D.on && t < D.out; P.car = on ? car : null; P.rideState = on ? 5 : 0; if (on) x += step(t, dt); P.position.x = x; P.speed = on ? car.v : 0;
    if (!kerb && t >= D.kerb) { kerb = true; cue('kerb'); }
  };
}
