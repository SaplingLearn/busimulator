// The club fair on the stadium's field: all the clubs of src/happenings/clubs.js at once, on twelve tables round an open middle, 11:30 to 16:00 on
// every day that src/year.js calls 'fair': Tuesdays, and with the season by the calendar the first weeks of September. Ten clubs and twelve tables: two
// clubs have one more at the other end, and nothing on it. Never in the snow. The tables on Marsh Plaza (club-tables.js) stay away that day.
//
// They stand on a ring whose two ends are open: one towards the gate of the stadium, where people come in, one towards the field. A place is told as
// [angle, m from the middle], the angle from the gate's side, in degrees; everybody goes round in the same sense, so nobody meets anybody.
import { CLUBS } from './clubs.js';
import { clubTable, flight, pictures, slowly, visitors } from './club-tables.js';
import { FEASTS, feast } from '../year.js';
import { fit, letter } from './sheet.js';
import { route } from './walk.js';

const MID = { x: -932, z: -385 }, GATE = [[-893.2, -356.4], [-888.8, -351.5], [-888.6, -343.5]]; // the way out of the field, to behind the corner of the house beside it
const RING = 12.5, LANE = 10.1, BACK = 15.7;     // m from the middle: the tables; where one goes past those who stand before them; behind the tables
const AT = [47.5, 64.5, 81.5, 98.5, 115.5, 132.5];
const D = Math.PI / 180, [gx, gz] = [GATE[0][0] - MID.x, GATE[0][1] - MID.z], G = Math.hypot(gx, gz), ux = gx / G, uz = gz / G;
const pol = (deg, r) => { const c = Math.cos(deg * D) * r, s = Math.sin(deg * D) * r; return [MID.x + ux * c - uz * s, MID.z + uz * c + ux * s]; };
/** The frame of a table: it looks at the middle; as frame() in club-tables.js. */
function frame(deg, r, turn = 0) {
  const [x, z] = pol(deg, r), T = { x, z, h: Math.atan2(x - MID.x, z - MID.z) + turn };
  const go = (right, ahead, h, y) => ({ x: x + Math.cos(T.h) * right - Math.sin(T.h) * ahead, z: z - Math.sin(T.h) * right - Math.cos(T.h) * ahead, h: T.h + h, y });
  return { T, on: (r1, a, h = 0) => go(r1, a, h, 0.746), by: (r1, a, h = 0) => go(r1, a, h, 0) };
}
/** Once round, from the gate's left hand to its right: [club, m off the ring, turn, more]. `bare`: the club's other table. */
const TABLES = [
  ['pigeons', 0.2, 0.05, { board: 1 }], ['baking', -0.1, -0.04, {}], ['slow', 0.25, 0.08, { roof: 0xe8e2cf }], ['plants', 0, -0.05, {}], ['novels', 0.3, 0.06, { board: -1 }], ['planes', -0.15, -0.08, { roof: 0xdfeaf2, board: 1 }],
  ['novels', 0.1, 0.07, { bare: true }], ['umbrellas', -0.1, -0.05, { roof: 0xf0dfe0 }], ['boats', 0.25, 0.04, {}], ['naps', 0, -0.06, { cot: 1 }], ['slow', 0.3, 0.09, { bare: true, board: -1 }], ['socks', 0.1, -0.05, {}],
].map(([id, off, turn, more], k) => ({ id, more: { ...more, light: true }, deg: k < 6 ? AT[k] : 360 - AT[11 - k], T: frame(k < 6 ? AT[k] : 360 - AT[11 - k], RING + off, turn) }));
const OTHER = { // what the second tables say
  novels: ['This is our second table. It is also at chapter one.', 'The other table has the plot. We have the pens.', 'We meant to bring the book. We brought the paper for it.'],
  slow: ['Our things are on their way. They left on Monday.', 'That is us as well, over there. We are walking over to say hello.', 'We came for last year\'s fair. It was very nice of you to wait.'],
};

/** The banner over the way in, and little flags from it to the first canopy on each side. */
const WAY_IN = { x: pol(0, 14.6)[0], z: pol(0, 14.6)[1], h: Math.atan2(-ux, -uz) };
function banner(kit) {
  kit.put({ ...WAY_IN, solid: [{ x: -2.6, z: 0, r: 0.1 }, { x: 2.6, z: 0, r: 0.1 }] }, (p) => {
    for (const s of [-1, 1]) { p.pole([s * 2.6, 0, 0], [s * 2.6, 3.6, 0], 0.035, 0xc9cbcc); p.box(0.5, 0.07, 0.5, s * 2.6, 0, 0, 0x3c3f45); }
    p.sheet([[2.5, 2.55, 0], [-2.5, 2.55, 0], [-2.5, 3.5, 0], [2.5, 3.5, 0]], 0xffffff, { pic: 'fair', both: true });
    for (const s of [-1, 1]) { // (the frame of the thing: +x right of who looks out of the gate, -z towards it)
      const a = [s * 2.6, 3.55, 0], b = [s * 7.9, 2.42, 7.3], n = 9, C = [0xd94c5c, 0xf0b81c, 0x3f9a6a, 0x24509a, 0xe2762f];
      const at = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * 0.45, a[2] + (b[2] - a[2]) * t];
      for (let i = 0; i < n; i++) { const q = at(i / n), r = at((i + 1) / n), l = [(q[0] * 3 + r[0]) / 4, (q[1] * 3 + r[1]) / 4, (q[2] * 3 + r[2]) / 4], m = [(q[0] + r[0] * 3) / 4, (q[1] + r[1] * 3) / 4, (q[2] + r[2] * 3) / 4], c = C[i % 5]; p.pole(q, r, 0.006, 0xf4f1ea); const tip = [(l[0] + m[0]) / 2, (l[1] + m[1]) / 2 - 0.34, (l[2] + m[2]) / 2]; p.tri(l, m, tip, c, 0); p.tri(m, l, tip, c, 0); }
    }
  });
}

/** When in a round each visitor goes, s: found by trial, so that nobody comes nearer than 0.7 m to anybody. */
const STARTS = [8, 19.75, 11.5, 2.75, 15, 6.25, 18.5, 9.75, 1, 13.25, 4.5, 16.75];
/** Who is there: the hosts of the six tables farthest from the gate, for they have the longest way; the visitors; the other hosts; who throws, who walks slowly, who stands at the way in. */
const PLAN = (() => {
  const people = [], put = (p, pose, role, way, more) => { people.push({ x: p.x, z: p.z, h: p.h, pose, role, way: [...way, ...GATE], ...more }); return people.length - 1; };
  /** Round the ring at r to the gate's side, the shorter way. */
  const round = (deg, r, end) => { const d = deg > 180 ? deg - 360 : deg, out = []; for (let a = Math.abs(d); a > end; a -= Math.min(20, Math.max(6, a - end))) out.push(pol(Math.sign(d) * a, r)); out.push(pol(Math.sign(d) * end, r)); return out; };
  const P = { n: TABLES.length, people, spots: [], routes: [], starts: [], flight: null, slow: null, visitors: 0 };
  const far = TABLES.map((t, k) => ({ t, k })).sort((a, b) => Math.abs(180 - a.t.deg) - Math.abs(180 - b.t.deg));
  const hosts = ({ t: { id, deg, T, more }, k }) => {
    const c = CLUBS[id], shirt = { top: { kind: k % 3 === 2 ? 'hoodie' : 'tshirt', color: c.cloth, accent: c.cloth } }, way = round(deg, BACK, 30);
    put(T.by(0.48, -0.82), 'stand', 'host', way, { look: shirt });
    put(T.by(-0.5, -0.9), k % 2 ? 'wait' : 'talk', 'host', way, k % 3 === 0 ? {} : { look: shirt });
    if (more.cot) put(T.by(more.cot * 1.95, -0.35), 'lie', 'sleeper', way, { y: 0.36, look: { ...shirt, bag: null, headwear: null, height: 0.96 } });
  };
  // the places before the tables: once round at everyone's right, once at the left, where it begins one further on, so that nobody goes in step with somebody
  // else and there is one visitor at each table (club-tables.js: who moves on finds the next place empty). Their way in is across the middle, for they may be anywhere.
  for (let j = 0; j < 2 * P.n; j++) { const right = j < P.n, s = TABLES[right ? j : (j + 1) % P.n]; P.spots.push({ ...s.T.by((right ? 1 : -1) * 0.4, 0.98, Math.PI), deg: s.deg }); }
  for (let j = 0; j < 2 * P.n; j++) { const a = P.spots[j], b = P.spots[(j + 1) % (2 * P.n)]; P.routes.push(route([[a.x, a.z], pol(a.deg + 3, LANE), pol(b.deg - 3, LANE), [b.x, b.z]])); }
  far.slice(0, 6).forEach(hosts);
  P.visitors = people.length;
  for (let b = 0; b < P.n; b++) { put(P.spots[2 * b], 'stand', 'visitor', [pol(0, 9)], { moves: true }); P.starts.push(STARTS[b]); }
  far.slice(6).forEach(hosts);
  { // two throw a plane across the middle; one walks through it, slowly
    const shirt = { top: { kind: 'tshirt', color: CLUBS.planes.cloth, accent: CLUBS.planes.cloth } }, two = [90, 270].map((deg) => { const T = frame(deg, 5.5); return put(T.T, 'stand', 'pilot', [pol(deg > 180 ? -30 : 30, 8)], { moves: true, look: shirt }); });
    P.flight = { a: two[0], b: two[1], A: people[two[0]], B: people[two[1]], k: -1 };
    const A = pol(0, 5.1), B = pol(180, 5.1); P.slow = { i: put({ x: A[0], z: A[1], h: 0 }, 'walk', 'slow', [], { moves: true, look: { top: { kind: 'tshirt', color: CLUBS.slow.cloth, accent: CLUBS.slow.cloth } } }), there: route([A, B]), back: route([B, A]) };
  }
  { const [x, z] = pol(-11, 16.6); put({ x, z, h: WAY_IN.h }, 'give', 'host', [], { look: { top: { kind: 'hoodie', color: 0xb3202c } } }); }
  return P;
})();

export { PLAN };
const OPEN = 11.5, CLOSE = 16;
export default {
  id: 'clubfair', title: 'The club fair on the field', at: { ...MID, r: 19 }, seasons: FEASTS.fair.seasons,
  open: (hours, day) => hours >= OPEN && hours < CLOSE && feast('fair', day),
  pictures: { ...pictures, fair: { w: 560, h: 106, paint(g, w, h) {
    g.fillStyle = '#24509a'; g.fillRect(-9, -9, w + 18, h + 18); letter(g, 'CLUB FAIR', w / 2, 66, 56, '#f4f1ea', { align: 0.5, shaky: 0.7, weight: 0.2 });
    letter(g, 'TEN CLUBS, TWELVE TABLES', w / 2, 94, fit('TEN CLUBS, TWELVE TABLES', w - 60, 20), '#f6d532', { align: 0.5, shaky: 0.5 });
  } } },
  props(kit) { TABLES.forEach(({ id, T, more }, k) => clubTable(kit, id, T, more, k)); banner(kit); PLAN.flight.k = kit.things.findIndex((t) => t.key === 'flying'); },
  people: PLAN.people,
  talk: [
    ...TABLES.map(({ id, T, more }) => { const { x, z } = T.by(0, 1.15), c = CLUBS[id]; return { x, z, r: 1.55, hint: c.ask, who: c.who, lines: more.bare ? OTHER[id] : c.lines, gift: c.gift }; }),
    { x: pol(-7, 17.2)[0], z: pol(-7, 17.2)[1], r: 1.7, hint: 'ask where to begin', who: 'The way in', lines: ['It is a circle. You cannot get lost. People have.', 'Ten clubs, twelve tables. Two of them could not agree on a side.', 'Joining takes a minute. Leaving takes an email. Nobody has written it yet.', 'You are here for the cookies. That is all right. So am I.'] },
  ],
  step(seconds, out) { visitors(PLAN, seconds, out); slowly(PLAN.slow, seconds, out); flight(PLAN.flight, seconds, out); },
};
