// The world clock: one source of time for everything that moves or changes with the day.
//
//   clock.seconds   simulation seconds. Drives the train schedule, traffic signals and anything
//                   else that must be a pure function of time. Starts at the wall clock and then
//                   goes on by the dt of each picture, as the player does: read off the wall clock
//                   every time, everybody leapt on after a picture that took long and he did not.
//                   (Frozen by ?t=<seconds>.)
//   clock.hours     time of day, 0..24 (10.5 = 10:30). Advances at clock.rate game hours per real
//                   second. ?hour=<h> starts there AND freezes it (add &dayrate=<game hours per
//                   real second> to keep it moving). ?when=17:45 starts there and goes on (src/here.js).
//   clock.day       which day it is, a whole number that grows by one at midnight; day % 7 is the day of the week,
//                   0 a Sunday (WEEK). A session starts on a weekday, another one tomorrow than today; ?day=<n> says
//                   which. Pictures (?t=) are taken on a Wednesday. What goes on that day: src/happenings/.
//   clock.sunDir    unit vector from the ground toward the sun (world frame: +x east, +y up,
//                   north is -z). Below the horizon at night (y < 0).
//   clock.moonDir   the same for the moon (roughly opposite the sun).
//   clock.sunElevation  radians above the horizon (negative at night).
//   clock.night     0 in full daylight .. 1 in full night, smooth through dusk and dawn. Use it
//                   to fade in lamps, lit windows, headlights and stars.
//   clock.twilight  0..1, peaks when the sun is at the horizon (sunrise/sunset colour).
//
// Pure maths, no rendering. Every system reads the clock; only main.js calls update().
import * as THREE from 'three';

export const WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const DEFAULT_HOUR = 10;          // a new session starts mid-morning
export const DEFAULT_RATE = 1 / 60;      // game hours per real second: a full day in 24 minutes
const LATITUDE = 42.35 * Math.PI / 180;  // Boston
const SUN_DECLINATION = 12 * Math.PI / 180;   // a fixed late-spring sun: ~60 deg up at noon, sets ~18:50
const MOON_DECLINATION = -6 * Math.PI / 180;
const NIGHT_FROM = 4 * Math.PI / 180;    // sun this high: night = 0 ...
const NIGHT_TO = -8 * Math.PI / 180;     // ... this far below the horizon: night = 1
const TWILIGHT_HALF = 12 * Math.PI / 180;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Direction toward a body at local solar time `hours` with declination `decl`. */
export function skyDir(hours, decl, out = new THREE.Vector3()) {
  const H = (hours - 12) * 15 * Math.PI / 180; // hour angle, positive in the afternoon
  const east = -Math.cos(decl) * Math.sin(H);
  const north = Math.cos(LATITUDE) * Math.sin(decl) - Math.sin(LATITUDE) * Math.cos(decl) * Math.cos(H);
  const up = Math.sin(LATITUDE) * Math.sin(decl) + Math.cos(LATITUDE) * Math.cos(decl) * Math.cos(H);
  return out.set(east, up, -north).normalize();
}

/** An hour out of the address, 13.5 or 13:30; null for anything else, which would make the whole world black. */
export function readHour(text) {
  const m = /^\s*(-?\d+(?:\.\d+)?)(?::([0-5]?\d))?\s*$/.exec(text ?? ''); if (!m) return null;
  return Number(m[1]) + (m[2] ? Number(m[2]) / 60 : 0);
}

/** The hour of ?when=, 0 up to 24, or null. */
export function readWhen(params) { const h = readHour(params.get('when')); return h !== null && h >= 0 && h < 24 ? h : null; }

/**
 * @param {URLSearchParams} params
 * @param {() => number} secondsFn  where the simulation seconds start (src/transit.js transitClock)
 */
export function createClock(params, secondsFn) {
  const fixedHour = readHour(params.get('hour'));
  const frozen = !!params.get('t') && Number.isFinite(Number(params.get('t')));
  const saidDay = params.has('day') ? Math.floor(Number(params.get('day'))) : NaN;
  const clock = {
    day: saidDay >= 0 && saidDay < 1e6 ? saidDay : frozen ? 3 : 1 + (Math.floor(Date.now() / 864e5) % 5),
    seconds: secondsFn(),
    hours: ((fixedHour ?? readWhen(params) ?? DEFAULT_HOUR) % 24 + 24) % 24,
    rate: params.get('dayrate') && Number.isFinite(Number(params.get('dayrate'))) ? Number(params.get('dayrate')) : (fixedHour != null ? 0 : DEFAULT_RATE),
    sunDir: new THREE.Vector3(), moonDir: new THREE.Vector3(),
    sunElevation: 0, night: 0, twilight: 0,
    setHours(h) { clock.hours = ((h % 24) + 24) % 24; refresh(); },
    addHours(d) { const h = clock.hours + d; clock.day = Math.max(0, clock.day + Math.floor(h / 24)); clock.setHours(h); },
    update(dt) {
      if (!frozen) clock.seconds += dt;
      if (clock.rate) { const h = clock.hours + clock.rate * dt; clock.day = Math.max(0, clock.day + Math.floor(h / 24)); clock.hours = ((h % 24) + 24) % 24; }
      refresh();
    },
  };
  function refresh() {
    skyDir(clock.hours, SUN_DECLINATION, clock.sunDir);
    skyDir(clock.hours + 12, MOON_DECLINATION, clock.moonDir);
    clock.sunElevation = Math.asin(clock.sunDir.y);
    clock.night = smooth(NIGHT_FROM, NIGHT_TO, clock.sunElevation);
    clock.twilight = 1 - Math.min(1, Math.abs(clock.sunElevation) / TWILIGHT_HALF);
  }
  refresh();
  return clock;
}
