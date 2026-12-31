// How bright the rooms of an inside look, at which hour: what src/interiors.js makes of a room's three lights (src/interiors-light.js:
// day, evening, always). Pure, so that tools/test_interiors.mjs can ask it for every room at every hour.
//
// The rule: a room looks at every hour of the evening and the night at least about as bright as the same room at one o'clock. Three things see to that:
//   the lamps of a room with windows go on while the day outside fades, not only when it is night (evening());
//   the eyes get used to a room with little light (eyesFor by day, duskFor by night), as they always did;
//   and what is still missing against the same room at one o'clock is made up for by opening them wider (liftFor()).
import * as THREE from 'three';
import { ambientAt } from './daynight.js';
import { soft } from './interiors-light.js';
import { EXPOSURE } from './look.js';

const DAY_GAIN = 2.1;             // what the eye makes of a room by day, against the light outdoors
const LAMP_GAIN = 2.4;            // and of a room lit by lamps
const NOON = 57 * Math.PI / 180;  // the sun at one o'clock
const LAMPS_ON = [4, 16];         // degrees the sun is high: the lamps of rooms with windows are all on below the first, all off above the second
const SHARE = 0.88;               // of its light at one o'clock a room has at least at any other hour (the eye hardly sees that; with all of it the halls behind a glass porch were too bright)
const LEAST = 0.13, HELP = 1.6;   // light that comes back from the walls (times the picture's exposure): a room with less is hard to read at any hour and gets up to
                                  // HELP times its own (black walls, a theatre: more would burn out what is white in there)
const WIDEST = 4;                 // the eyes open that much wider at most

export const lampColor = new THREE.Color(0xffe2bc), alwaysColor = lampColor.clone().lerp(new THREE.Color(1, 1, 1), 0.35);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const bright = (c) => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
const LAMP_Y = bright(lampColor), ALWAYS_Y = bright(alwaysColor);
/** The light of the sky as it falls into a room: its colour, without its strength. */
export const skyIn = (out, sky, ground) => out.copy(sky).lerp(ground, 0.4);

/** How far the lamps of the evening are on, seen from the street: 0 .. 1. night: clock.night. */
export const lampsFrom = (night) => smooth(0.12, 0.5, night);
/** ... and for somebody in the house: earlier, while the day fades. sun: its height (radians); within: 0 out in the street .. 1 in the house or at its door. */
export const evening = (night, sun, within) => Math.max(lampsFrom(night), within * (1 - smooth(LAMPS_ON[0], LAMPS_ON[1], sun * 180 / Math.PI)));

// ---- what the eyes make of a room. m: one of createLight().rooms
/** By day: little daylight (small windows, a deep hall) or dark walls look brighter, a hall all of glass a little less bright. */
export const eyesFor = (m) => clamp((0.27 / Math.max(0.01, (m.bounce[0] + m.bounce[2] / 2) * m.rho)) ** 0.85, 0.75, 3.4);
/** By lamps: few of them or dark walls, up to half as bright again. */
export const duskFor = (m) => clamp((0.1 / Math.max(0.01, (m.bounce[1] + m.bounce[2]) * Math.max(0.3, m.rho))) ** 0.5, 1, 1.5);
/** 1 for a room that has nothing but its lamps, 0 for one with daylight. */
export const windowless = (m) => (m.bounce[2] > 0 ? 1 - smooth(0.08, 0.35, m.bounce[0] / (m.bounce[0] + m.bounce[2])) : 0);

/**
 * How strong the three lights are: out.day (times the sky's strength and colour), out.eve, out.alw (times the lamps' colours).
 * on: evening(); exposure: the picture's own (look.js); eyes, dusk, inner, lift: what the four functions here say, as far as the eyes have got used to it.
 */
export function strengths(out, on, exposure, eyes, dusk, inner, lift) {
  // A room without a window looks the same at any hour: its eyes have nothing to get used to, and lamps that burn all day make up for the
  // picture's own exposure (look.js), which is set for the sun outdoors and 0.64 as wide by day.
  const lamp = LAMP_GAIN * lift * (on * dusk + (1 - on) * (inner * dusk + (1 - inner) * Math.min(1, eyes)));
  out.day = DAY_GAIN * eyes * lift; out.eve = lamp * on; out.alw = lamp * EXPOSURE.night / exposure;
  return out;
}
const s = { day: 0, eve: 0, alw: 0 };
/** What comes back from the walls of a room, as it is in the picture. sky: brightness of skyIn() times its strength. */
export function brightness(m, sky, on, exposure, lift = 1) {
  strengths(s, on, exposure, eyesFor(m), duskFor(m), windowless(m), lift);
  const b = m.bounce;
  return exposure * m.rho / Math.PI * (sky * s.day * soft(b[0] * 1.3) + LAMP_Y * s.eve * soft(b[1] * 1.3) + ALWAYS_Y * s.alw * soft(b[2] * 1.3));
}
export const skyBrightness = (() => { const t = new THREE.Color(); return (sky, ground, strength) => bright(skyIn(t, sky, ground)) * strength; })();
const noon = (() => { const a = ambientAt(NOON, { sky: new THREE.Color(), ground: new THREE.Color(), strength: 0 }); return skyBrightness(a.sky, a.ground, a.strength); })();
/** How much wider the eyes open so that this room is as bright as at one o'clock, and never too dark to read. */
export function liftFor(m, sky, on, exposure) {
  const now = brightness(m, sky, on, exposure), day = brightness(m, noon, 0, EXPOSURE.day);
  return clamp(Math.max(day * SHARE, Math.min(LEAST, day * HELP)) / Math.max(1e-4, now), 1, WIDEST);
}
