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
