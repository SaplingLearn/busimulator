// Who does what in the recreation center (way/102385045), as src/inside-places.js takes it: what the furniture cannot say. Runners on the
// track, swimmers in the lanes, games on the courts, climbers and who holds their rope, the guests on the stand, the staff at the desks.
//
// [room, role, u, v, the way one looks (plan degrees: 0 = +v, 90 = -u), what one does, more]; more.y: height above the room's floor.
// more.lap: [[u, v, room?] ...] a closed way he follows for ever at more.pace m/s. busy: not on the floor, or never at one place, so he
// is no obstacle and the player gets by. sport: 1 dressed to exercise, 2 in the water. All of it is ESTIMATE but for what each room is for.
const L = [], C = [26.02, 17.56];                      // C: the rotunda's middle (tools/interiors/_gym_kit.py)
const moves = (room, lap, does, pace, start, more) => L.push([room, 'guest', lap[0][0], lap[0][1], 0, does, { lap, pace, start, busy: true, sport: 1, r: more?.sport === 2 ? 0 : 0.2, like: 1.9, ...more }]);
const plays = (room, u, v, look, does, more) => L.push([room, 'guest', u, v, look, does, { sport: 1, like: 1.5, ...more }]);
const works = (room, u, v, look, more) => L.push([room, 'staff', u, v, look, 'work', { rank: 0, ...more }]);

// ---- the track: four lanes, anticlockwise; who walks keeps to the left one
for (let k = 0; k < 9; k++) {
  const q = 0.5 + 0.88 * [0, 1, 2, 3, 1, 2, 0, 3, 1][k], lap = [];
  for (let a = 90; a <= 290; a += 10) { const t = a * Math.PI / 180; lap.push([C[0] + (13.63 + q) * Math.cos(t), C[1] + (13.63 + q) * Math.sin(t), 'track ring']); }
  lap.push([34.7, 5.1 - q, 'track south'], [111, 5.1 - q, 'track south'], [111.6 + q, 5.8, 'track east'], [111.6 + q, 30.6, 'track east'], [111, 31.25 + q, 'track north']);
  moves('track ring', lap, q < 1 ? 'walk' : 'run', q < 1 ? 1.45 : 2.3 + 0.35 * [0, 1, 2, 3, 0, 1, 0, 2, 2][k], (k * 0.37) % 1);
}
// ---- the pools: up the lane on its right and back on the other side, at the speed of people who swim for exercise; at the wall he comes
// upright, turns and pushes off. y: the water's surface, on which the origin of those poses lies
const laps = (room, a, b, c, s, along, does, pace, start) => { // from a to b (the two walls) in a lane with its middle at c
  const at = (q, r, act) => (along ? [q, r, undefined, act] : [r, q, undefined, act]), e = 0.5, f = 1.7, up = 'poolEdge';
  moves(room, [at(a + f, c + s, does), at(b - f, c + s, up), at(b - e, c + s, up), at(b - e, c - s, up), at(b - f, c - s, does), at(a + f, c - s, up), at(a + e, c - s, up), at(a + e, c + s, up)], does, pace, start, { y: 0.012, sport: 2 });
};
const rests = (room, u, v, look) => plays(room, u, v, look, 'poolEdge', { y: 0.012, busy: true, r: 0, sport: 2 });
for (let k = 0; k < 10; k++) {
  const c = 14.45 + 2.285 * (k + 0.5);
  if (k === 3 || k === 8) { rests('competition pool', c - 0.5, 41.85, 180); if (k === 3) rests('competition pool', c + 0.5, 41.85, 180); continue; }
  laps('competition pool', 41.35, 64.21, c, 0.55, false, k % 4 === 2 ? 'backstroke' : 'crawl', [1.25, 1.05, 0.95, 0, 1.35, 1.15, 0.9, 1.1, 0, 1.2][k], (k * 0.61) % 1);
}
laps('recreation pool', 11.7, 30, 80.87, 0.45, true, 'crawl', 1.0, 0.3);
laps('recreation pool', 11.7, 30, 84.73, 0.45, true, 'backstroke', 0.85, 0.7);
rests('recreation pool', 29.5, 82.8, 270);
moves('recreation pool', Array.from({ length: 14 }, (_, i) => [35 + 3 * Math.cos(i * Math.PI / 7), 79.6 + 3 * Math.sin(i * Math.PI / 7)]), 'walk', 0.45, 0, { y: -1.15, sport: 2 }); // on foot round the lagoon
for (const a of [20, 95, 235]) { const t = a * Math.PI / 180; plays('recreation pool', 37.6 + 0.95 * Math.cos(t), 84.7 + 0.95 * Math.sin(t), a + 90, 'sit', { y: -0.24, busy: true, r: 0, sport: 2 }); }
// ---- games: a few run about, the others wait for the ball. A game: { id, kind, room, rest: where its ball lies when nobody plays
// (tools/interiors/_gym_dry.py puts it there), size: against the piece of the kit, hoops, net, wall: [0, u] or [1, v], where they play it to }
const G = [];
const court = (room, c, v0, v1, s, ring) => {
  const game = `${room} ${Math.round(c)}`; G.push({ id: game, kind: 'basket', room, rest: [c, (v0 + v1) / 2 + 1], size: 1, hoops: [[c, v0 + ring], [c, v1 - ring]] });
  const m = (v0 + v1) / 2, h = (v1 - v0) / 2 - 3.4;
  for (let k = 0; k < 4; k++) moves(room, Array.from({ length: 12 }, (_, i) => { const t = (i / 12) * 2 * Math.PI; return [c + (2.2 + k) * Math.cos(t) + 0.7 * Math.sin(3 * t + k), m + (k % 2 ? -1 : 1) * h * (0.6 + 0.12 * k) * Math.sin(t)]; }), 'run', 2.1 + 0.2 * k, (s + k * 0.27) % 1, { game });
  plays(room, c + 3.4, v0 + 4.2, 90, 'stand', { game }); plays(room, c - 4.6, v1 - 4.5, 230, 'stand', { game }); plays(room, c - 1.2, v0 + 3.0, 0, 'wait', { game });
};
for (const k of [1, 2, 3]) court('4-court gym', 44.1 + 16.85 * (k + 0.5), 5.2, 31.2, k * 0.31, 1.95);
for (const k of [0, 2]) court('3-court gym', 61 + 18.07 * (k + 0.5), 4.1, 31.5, k * 0.23, 1.6);
G.push({ id: 'volley', kind: 'volley', room: '4-court gym', rest: [52.5, 11], size: 0.88, net: 18.2 });
for (const [u, v] of [[49, 14.2], [52.6, 15.2], [56, 14], [50.4, 9.6], [55, 9.4]]) { plays('4-court gym', u, v, 0, 'stand', { game: 'volley' }); plays('4-court gym', u + 0.3, 36.4 - v, 180, 'stand', { game: 'volley' }); }
// two on each small court, always on their feet
const two = (room, u, v, wall) => { G.push({ id: room, kind: 'wall', room, rest: [u, v + 2], size: 0.3, wall });
  for (const s of [-1, 1]) moves(room, Array.from({ length: 8 }, (_, i) => { const t = i * Math.PI / 4; return [u + s * 1.5 + 0.75 * Math.cos(t), v + s * 0.5 + 1.0 * Math.sin(t)]; }), 'run', 1.7 + 0.2 * s, s < 0 ? 0.1 : 0.6, { game: room, like: 1.6 }); };
two('squash court 1', 56, 41.05, [0, 49.65]); two('squash court 2', 63, 41.05, [0, 69.3]);
for (const [n, u] of [[6, 52.7], [4, 65.1], [3, 71.3]]) two(`racquetball court ${n}`, u, 50.4, [1, 58.95]);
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

export const GYM = L, GYM_GAMES = G;
