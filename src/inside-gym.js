// Who does what in the recreation center (way/102385045), as src/inside-places.js takes it: what the furniture cannot say. Runners on the
// track, swimmers in the lanes, games on the courts, climbers and who holds their rope, the guests on the stand, the staff at the desks.
//
// [room, role, u, v, the way one looks (plan degrees: 0 = +v, 90 = -u), what one does, more]; more.y: height above the room's floor.
// more.lap: [[u, v, room?] ...] a closed way he follows for ever at more.pace m/s. busy: not on the floor, or never at one place, so he
// is no obstacle and the player gets by. sport: 1 dressed to exercise, 2 in the water. All of it is ESTIMATE but for what each room is for.
const L = [], C = [26.02, 17.56];                      // C: the rotunda's middle (tools/interiors/_gym_kit.py)
const moves = (room, lap, does, pace, start, more) => L.push([room, 'guest', lap[0][0], lap[0][1], 0, does, { lap, pace, start, busy: true, sport: 1, r: 0, like: 1.9, ...more }]);
const plays = (room, u, v, look, does, more) => L.push([room, 'guest', u, v, look, does, { sport: 1, like: 1.5, ...more }]);
const works = (room, u, v, look, more) => L.push([room, 'staff', u, v, look, 'work', { rank: 0, ...more }]);

// ---- the track: four lanes, anticlockwise; who walks keeps to the left one
for (let k = 0; k < 9; k++) {
  const q = 0.5 + 0.88 * [0, 1, 2, 3, 1, 2, 0, 3, 1][k], lap = [];
  for (let a = 90; a <= 290; a += 10) { const t = a * Math.PI / 180; lap.push([C[0] + (13.63 + q) * Math.cos(t), C[1] + (13.63 + q) * Math.sin(t), 'track ring']); }
  lap.push([34.7, 5.1 - q, 'track south'], [111, 5.1 - q, 'track south'], [111.6 + q, 5.8, 'track east'], [111.6 + q, 30.6, 'track east'], [111, 31.25 + q, 'track north']);
  moves('track ring', lap, q < 1 ? 'walk' : 'run', q < 1 ? 1.45 : 2.3 + 0.35 * [0, 1, 2, 3, 0, 1, 0, 2, 2][k], (k * 0.37) % 1);
}
// ---- the pools: up the lane on its right and back on the other side, head and shoulders out of the water
for (let k = 0; k < 10; k++) {
  if (k === 3) continue;
  const c = 14.45 + 2.69 * (k + 0.5), up = [[c + 0.6, 38.5], [c + 0.6, 59.4], [c - 0.6, 59.4], [c - 0.6, 38.5]];
  moves('competition pool', up, 'walk', 0.75 + 0.07 * (k % 4), (k * 0.61) % 1, { y: -1.2, sport: 2 });
}
moves('recreation pool', [[13.4, 80.4], [28.6, 80.4], [28.6, 81.4], [13.4, 81.4]], 'walk', 0.7, 0.3, { y: -1.2, sport: 2 });
moves('recreation pool', [[28.4, 84.2], [13.4, 84.2], [13.4, 85.2], [28.4, 85.2]], 'walk', 0.6, 0.7, { y: -1.2, sport: 2 });
moves('recreation pool', Array.from({ length: 14 }, (_, i) => [35 + 3 * Math.cos(i * Math.PI / 7), 79.6 + 3 * Math.sin(i * Math.PI / 7)]), 'walk', 0.45, 0, { y: -1.15, sport: 2 });
for (const a of [20, 95, 235]) { const t = a * Math.PI / 180; plays('recreation pool', 37.6 + 0.95 * Math.cos(t), 84.7 + 0.95 * Math.sin(t), a + 90, 'sit', { y: -0.24, busy: true, r: 0, sport: 2 }); }
// ---- games: a few run about, the others wait for the ball
const court = (room, c, v0, v1, s) => {
  const m = (v0 + v1) / 2, h = (v1 - v0) / 2 - 3.4;
  for (let k = 0; k < 4; k++) moves(room, Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * 2 * Math.PI; return [c + (2.2 + k) * Math.cos(t) + 0.7 * Math.sin(3 * t + k), m + (k % 2 ? -1 : 1) * h * (0.6 + 0.12 * k) * Math.sin(t)]; }), 'run', 2.1 + 0.2 * k, (s + k * 0.27) % 1);
  plays(room, c + 3.4, v0 + 4.2, 90, 'hold'); plays(room, c - 4.6, v1 - 4.5, 230, 'clap'); plays(room, c - 1.2, v0 + 3.0, 0, 'arms');
};
for (const k of [1, 2, 3]) court('4-court gym', 44.1 + 16.85 * (k + 0.5), 5.2, 31.2, k * 0.31);
for (const k of [0, 2]) court('3-court gym', 61 + 18.07 * (k + 0.5), 4.1, 31.5, k * 0.23);
for (const [u, v, does] of [[48.6, 13.4, 'stand'], [52.4, 12.2, 'arms'], [56.2, 13.6, 'clap'], [50.4, 8.6, 'stand'], [55, 8.4, 'arms']]) { plays('4-court gym', u, v, 0, does); plays('4-court gym', u + 0.4, 36.4 - v, 180, does === 'clap' ? 'give' : 'stand'); }
for (const [n, u] of [[1, 54.6], [2, 64.4]]) { const s = n === 1 ? 90 : 270; plays(`squash court ${n}`, u, 39.6, s, 'hold'); plays(`squash court ${n}`, u + (n === 1 ? 1.6 : -1.6), 42.6, s, 'stand'); }
for (const [n, u] of [[6, 52.7], [4, 65.1], [3, 71.3]]) { plays(`racquetball court ${n}`, u - 1.2, 51.6, 0, 'hold'); plays(`racquetball court ${n}`, u + 1.4, 50.2, 0, 'stand'); }
// ---- the rock: three climb, three hold their ropes, one looks on
for (const [u, h] of [[20.4, 3.1], [24.2, 1.5], [31.6, 4.6]]) { plays('rotunda', u, 24.25, 180, 'cheer', { y: h, busy: true, r: 0, like: 2.4 }); plays('rotunda', u + 0.5, 26.15, 180, 'hold', { like: 2.4 }); }
plays('rotunda', 34.4, 26.6, 150, 'arms');
// ---- dancers before the mirrors and on the stage
for (const [u, v, does] of [[107.6, 45.2, 'arms'], [109.4, 48.2, 'cheer'], [107.4, 50.6, 'arms'], [111.6, 46.4, 'cheer'], [111.8, 50.2, 'arms']]) plays('dance theatre', u, v, 90, does);
for (const [u, v] of [[2.1, 26.4], [3.7, 29.4], [6.9, 25.6], [8.4, 28.8]]) plays(u < 5 ? 'studio 1' : 'studio 2', u, v, u % 1 > 0.5 ? 0 : 180, 'hold');
// ---- the stand over the pool: rows 0.92 m deep, each 0.4 m higher
for (const [k, v] of [[1, 46.3], [1, 46.83], [2, 55.0], [3, 48.4], [4, 58.2], [4, 58.73], [5, 45.8], [3, 65.6], [2, 66.1], [6, 54.5]]) L.push(['pool stand', 'guest', 8.25 - 0.92 * k - 0.49, v, 270, v % 1 > 0.7 ? 'sitForward' : 'sit', { y: 0.4 * (k + 1) - 0.03, busy: true, r: 0 }]);
// ---- who works here
works('lobby', 5.2, 31.25, 180, { talk: 'desk' });
works('concourse', 48.9, 22.4, 20, { talk: 'barista' });
L.push(['concourse', 'line', 48.6, 25.6, 190, 'stand', { rank: 0 }], ['concourse', 'line', 48.3, 26.5, 190, 'phone', { rank: 1 }]);

export const GYM = L;
