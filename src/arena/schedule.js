// Game nights in the arena: on which evenings, and what goes on at which hour. Pure; read by the arena itself (src/arena/index.js) and
// by what tells the player of it outdoors (src/happenings/gamenight.js, arenaline.js). Days as in src/clock.js: day % 7, 0 a Sunday.
export const ARENA = 'way/102384832';
export const GAME_DAYS = [5, 6];                       // Friday and Saturday
export const DOORS = 17.5, WARM = [18.2, 18.8], FACE_OFF = 19, CLOSE = 22.7;
export const PERIODS = [[19, 19.85], [20.05, 20.9], [21.1, 21.95]]; // twenty minutes on the board each
export const NONE = 0, OPEN = 1, WARMUP = 2, PLAY = 3, BREAK = 4, AFTER = 5;

export const gameDay = (day) => GAME_DAYS.includes(day % 7);
export const gameOn = (day, hours) => gameDay(day) && hours >= DOORS && hours < CLOSE;
export const mix = (a, b, c = 0) => { let x = Math.imul(a ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(b + 1, 0xc2b2ae35) ^ Math.imul(c + 7, 0x165667b1); x ^= x >>> 15; x = Math.imul(x, 0x27d4eb2d); return ((x ^ (x >>> 13)) >>> 0) / 4294967296; };

/** What goes on: out.phase, .period (1..3), .left (s on the board), .fill (0..1: how many have taken their seats). */
export function look(day, hours, out) {
  out.phase = NONE; out.period = 0; out.left = 0; out.fill = 0;
  if (!gameOn(day, hours)) return out;
  out.fill = hours < FACE_OFF ? 0.06 + 0.94 * Math.min(1, (hours - DOORS) / 1.4) ** 1.6 : hours < 22 ? 1 : Math.max(0, 1 - (hours - 22) / 0.6);
  out.phase = OPEN; out.period = 1; out.left = 1200;
  if (hours >= WARM[0] && hours < WARM[1]) out.phase = WARMUP;
  for (let k = 0; k < 3; k++) {
    const [a, b] = PERIODS[k];
    if (hours >= a) { out.period = k + 1; out.phase = hours < b ? PLAY : k < 2 ? BREAK : AFTER; out.left = hours < b ? 1200 * (1 - (hours - a) / (b - a)) : 0; }
  }
  return out;
}
/** The goals of an evening: [{ hours, team }], team 0 the home side. Always the same for a day; never a draw. */
export function goals(day) {
  const list = [];
  for (let p = 0; p < 3; p++) for (let k = 0; k < 2; k++) if (mix(day, p, k) < 0.78) {
    const [a, b] = PERIODS[p];
    list.push({ hours: a + (b - a) * (0.12 + 0.44 * k + 0.32 * mix(day, p, k + 20)), team: mix(day, p, k + 40) < 0.62 ? 0 : 1 });
  }
  if (list.filter((g) => g.team === 0).length * 2 === list.length) list.push({ hours: PERIODS[2][1] - 0.05, team: 0 });
  return list;
}
