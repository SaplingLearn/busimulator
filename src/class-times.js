// When classes are held, and what the streets make of it when one ends. Pure and without imports: the worker of the streets
// (src/people-sim.js) reads it as well as the rooms (src/inside-places.js).
//
//   CLASSES            [from, to] of each, in hours
//   isClassDay(day)    day: clock.day (src/clock.js). Monday to Friday, in every season
//   letOut(hours)      0..1: 1 as a class ends, then less, 0 after OUT hours
//   lull(hours)        0..1: shortly before the end everybody sits in there, and fewer are out
//   sinceClass(hours)  hours since the last one ended; 99: none yet today

export const CLASSES = [[8, 9.25], [9.5, 10.75], [11, 12.25], [12.5, 13.75], [14, 15.25], [15.5, 16.75], [17, 18.25], [18.5, 20.75]];
/** How much of a wave each of them makes: few get up for the first, and few stay for the last (classAt() in src/inside-places.js). */
const STRONG = [0.8, 1, 1, 1, 1, 1, 1, 0.5];
const FULL = 0.2, OUT = 0.55, BEFORE = 0.3, EASY = 0.15; // hours; one is a minute for the player

export const isClassDay = (day) => { const d = ((day % 7) + 7) % 7; return d >= 1 && d <= 5; };
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const dayHour = (hours) => ((hours % 24) + 24) % 24;

export function letOut(hours) {
  const h = dayHour(hours);
  for (let k = 0; k < CLASSES.length; k++) { const on = h - CLASSES[k][1]; if (on >= 0 && on < OUT) return STRONG[k] * (1 - smooth(FULL, OUT, on)); }
  return 0;
}
export function lull(hours) {
  const h = dayHour(hours);
  for (let k = 0; k < CLASSES.length; k++) { const to = CLASSES[k][1] - h; if (to > 0 && to <= BEFORE) return STRONG[k] * smooth(0, EASY, BEFORE - to); }
  return 0;
}
export function sinceClass(hours) {
  const h = dayHour(hours); let ago = 99;
  for (const [, to] of CLASSES) if (h >= to) ago = h - to;
  return ago;
}
