// The campus tour: a guide who walks backwards, ten visitors and one who only came for the walk. Up and down before the long
// front of Arts and Sciences, between its wall and the walking line, with a stop at each end and one in the middle.
import { dressed, plain, sign, smooth } from './props-more.js';

const U = [0.9879, 0.155], N = [0.155, -0.9879];  // along the front to the east; off the street
const START = [122, -20.1], LONG = 40, HALF = LONG / 2;
const STOP = 32, PACE = 0.85, GO = HALF / PACE, TURN = 9, LEAD = 3.5;
const ALL = 4 * STOP + 4 * GO + 2 * TURN;
const E = Math.atan2(-U[0], -U[1]), W = E + Math.PI;           // headings to the east and to the west
const wall = Math.atan2(-N[0], -N[1]);

/** Where the party is: { d along the front (0..LONG), v speed, dir 1 east or -1 west, turn 0..1 of a change of sides, stop: s in a stop or -1, n: which } */
const _w = { d: 0, v: 0, dir: 1, turn: -1, stop: -1, n: 0 };
export function party(s, o = _w) {
  let t = ((s % ALL) + ALL) % ALL; o.v = 0; o.turn = -1; o.stop = -1;
  const legs = 4;
  for (let k = 0; k < legs; k++) { // stop, walk, stop, walk + turn; twice
    const dir = k < 2 ? 1 : -1, from = dir > 0 ? k * HALF : LONG - (k - 2) * HALF;
    o.dir = dir; o.n = k; o.d = from;
    if (t < STOP) { o.stop = t; return o; } t -= STOP;
    if (t < GO) { o.d = from + dir * t * PACE; o.v = PACE; return o; } t -= GO;
    if (k % 2) { if (t < TURN) { o.d = from + dir * HALF; o.turn = t / TURN; return o; } t -= TURN; }
  }
  return o;
}
const atX = (d, off) => START[0] + U[0] * d + N[0] * off, atZ = (d, off) => START[1] + U[1] * d + N[1] * off, at = (d, off) => [atX(d, off), atZ(d, off)];
const FAMILY = [[1.7, 0.45], [1.75, -0.5], [0.8, 0.5], [0.7, -0.45], [-0.15, 0.55], [-0.25, -0.4], [-1.05, 0.4], [-1.1, -0.55], [-1.95, 0.5], [-2.0, -0.35]];

export default {
  id: 'tour', title: 'And to your left, a building', at: { x: 141.5, z: -17, r: 26 },
  open: (hours, day) => day % 7 !== 3 && (hours >= 9.5 && hours < 12.5 || hours >= 13.5 && hours < 16.75),
  way: [[118.5, -17.6], [100, -30]],
  pictures: { flag: sign(200, 120, '#e2762f', [['TOUR 6', 0.52, 0.36, '#fff8ea'], ['OF 5', 0.84, 0.2, '#fff8ea']]) },
  props(kit) {
    this.flag = kit.put({ x: START[0], z: START[1], moves: true }, (p) => { p.pole([0.12, 1.0, 0.16], [0.12, 2.35, 0.2], 0.009, 0xd8dbdc); p.sheet([[0.12, 2.02, 0.2], [0.12, 2.02, 0.68], [0.12, 2.32, 0.68], [0.12, 2.32, 0.2]], 0xe2762f, { pic: 'flag', both: true }); });
  },
  people: [
    { x: START[0] + 3, z: START[1], h: W, pose: 'talk', role: 'guide', moves: true, look: dressed(801, { height: 1, bag: { kind: 'backpack', color: 0x26272b, strap: 0x26272b }, hand: null, headwear: { kind: 'cap', color: 0xe2762f }, top: { kind: 'polo', color: 0xe2762f, accent: 0xc05f20 }, bottom: { kind: 'chinos', color: 0xa99567 } }) },
    ...FAMILY.map(([a, b], i) => { const [x, z] = at(a, b); return { x, z, h: E, pose: 'stand', role: 'visitor', moves: true, look: dressed(810 + i, i === 3 ? { headwear: { kind: 'bucket', color: 0xdcd2bd }, bottom: { kind: 'shorts', color: 0xa99567 }, socks: 0xe7e5e0, height: 1.06 } : i === 6 ? { height: 0.82, girth: 0.88 } : {}) }; }),
    { x: at(-3.1, 0)[0], z: at(-3.1, 0)[1], h: E, pose: 'phone', role: 'not on the tour', moves: true, look: plain(830, { top: { kind: 'hoodie', color: 0x7f8389 }, bottom: { kind: 'joggers', color: 0x3c3f45 }, hand: 'cup' }) },
  ],
  step(s, out) {
    const w = party(s), face = w.dir > 0 ? E : W, t = w.turn < 0 ? 0 : smooth(0.1, 0.9, w.turn);
    // the guide: ahead of them, his face to them; at the far end round them to the other side
    const a = w.dir * LEAD * Math.cos(Math.PI * t), side = -1.45 * Math.sin(Math.PI * t), gx = atX(w.d + a, side), gz = atZ(w.d + a, side), turning = w.turn > 0.1 && w.turn < 0.9;
    const back = w.dir * Math.sin(Math.PI * t) > 0 ? W : E, gh = turning ? back : (t > 0.5 ? face : face + Math.PI);
    out.person(0, gx, gz, w.stop >= 0 && w.stop % 11 > 6 ? gh + 0.5 * w.dir : gh, turning ? 'walk' : w.v ? 'walk' : w.stop % 11 > 6 ? 'point' : 'talk', turning ? 1.1 : w.v ? -w.v : 0);
    out.prop(this.flag, gx, 0, gz, gh);
    for (let i = 0; i < FAMILY.length; i++) {
      const p = FAMILY[i][0], q = FAMILY[i][1], off = q - (q > 0 ? 0.32 * Math.sin(Math.PI * t) : 0), x = atX(w.d + p, off), z = atZ(w.d + p, off), looks = w.stop > 6 && (w.stop + i * 1.3) % 11 > 7.5, h = w.turn >= 0 ? face + Math.PI * smooth(0.3 + i * 0.03, 0.6 + i * 0.03, w.turn) : looks ? wall + (i % 3 - 1) * 0.25 : face;
      out.person(1 + i, x, z, h, w.v ? 'walk' : looks && i % 4 === 1 ? 'phone' : i === 8 ? 'call' : i % 5 === 2 ? 'arms' : 'stand', w.v);
    }
    const d = w.d - w.dir * 3.3 * Math.cos(Math.PI * t), off = 1.05 * Math.sin(Math.PI * t), x = atX(d, off), z = atZ(d, off);
    out.person(1 + FAMILY.length, x, z, turning ? back + Math.PI : t > 0.5 ? face + Math.PI : face, w.v || turning ? 'walk' : 'phone', turning ? 1.1 : w.v);
  },
  talk: [0, HALF, LONG].map((d, i) => { const [x, z] = at(d, 0); return { x, z, r: 4, hint: 'listen to the guide', who: 'The guide', lines: [
    ['And to your left, a building. It is the same building as before. It goes on for a while.', 'I have walked backwards for three years. I have never seen where I am going. Neither has anybody here.', 'You will hear that every seat has a view of the river. The river has heard it too.'],
    ['Any questions? No? Parking? It is always parking.', 'I am not on this tour. I live here. They had granola bars.', 'The average student sleeps six hours. Some of them in this very building, during the lecture.'],
    ['This is the end of the tour. Now we walk back, and I tell you the same things from the other side.', 'My record is eleven lamp posts in one semester. This one and I are friends now.', 'Tour six of five. We do not talk about how that happened.']][i] }; }),
};
