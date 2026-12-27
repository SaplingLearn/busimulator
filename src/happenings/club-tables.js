// Club tables on Marsh Plaza, before the chapel: Monday to Friday, 10:30 to 15:30, five to seven of the clubs of
// src/happenings/clubs.js in a row along the avenue, other ones each day. The row leaves the way from the avenue to the chapel's
// doors open and stands clear of the monument, the seal and the bollards; people behind it have the chapel at their backs.
//
// The row's own measure: s along it (east), t across (towards the avenue), 0, 0 where the chapel's axis crosses it.
// Visitors go from table to table: a round is ROUND seconds, in each everybody moves on by one place, one after the other. There
// are two places before each table and one visitor for each table; who moves on finds the next place empty, as everybody stands on
// even places in one round and on odd ones in the next.
import { CLUBS, plane } from './clubs.js';
import { route, turning } from './walk.js';
import { POSE } from '../poses.js';
import { fit, letter } from './sheet.js';

const O = [80.38, -32.3], U = [0.98768, 0.15648], FRONT = Math.PI - 0.15713; // the avenue's direction; what a table faces
const at = (s, t) => [O[0] + U[0] * s - U[1] * t, O[1] + U[1] * s + U[0] * t];
const SLOTS = [-14.4, -10.9, -7.4, -3.9, 3.9, 7.4, 10.9]; // m along the row, the middle of each table
/** Who comes on which day, from west to east: [place, club]. The planes fly behind the tables west of the way. */
const DAYS = {
  1: [[1, 'planes'], [2, 'pigeons'], [3, 'slow'], [4, 'baking'], [5, 'socks'], [6, 'boats']],
  2: [[1, 'novels'], [2, 'plants'], [3, 'umbrellas'], [4, 'pigeons'], [5, 'naps']],
  3: [[0, 'planes'], [1, 'slow'], [2, 'pigeons'], [3, 'baking'], [4, 'socks'], [5, 'plants'], [6, 'naps']],
  4: [[1, 'planes'], [2, 'boats'], [3, 'novels'], [4, 'baking'], [5, 'umbrellas'], [6, 'naps']],
  5: [[1, 'socks'], [2, 'plants'], [3, 'boats'], [4, 'umbrellas'], [5, 'slow']],
};
const OPEN = 10.5, CLOSE = 15.5;
const ROUND = 38, GOES = 1.15; // s; m/s of a visitor
/** When in a round each visitor moves on (s) and by which lane, for each day: found by search so that nobody brushes anybody. */
const STARTS = {
  1: [[0.5, 21, 7, 29.5, 18, 9.5], [2, 2, 1, 2, 1, 2]], // nearest 0.74 m
  2: [[26, 27.5, 10.5, 8.5, 16.5], [2, 0, 0, 2, 2]], // 0.67 m
  3: [[13.5, 27.5, 4.5, 9, 23.5, 3.5, 28], [0, 2, 0, 1, 1, 2, 1]], // 0.45 m
  4: [[0.5, 21, 7, 29.5, 18, 9.5], [2, 2, 1, 2, 1, 2]], // 0.74 m
  5: [[26, 27.5, 10.5, 8.5, 16.5], [2, 0, 0, 2, 2]], // 0.67 m
};
const BESIDE = 0.4, BEFORE = 0.98, LANES = [1.75, 2.2, 2.65]; // m: a place before a table; where visitors go along the row
const BOARDS = new Set([1, 3, 5]); // places with a board standing beside the table

/** The table's frame for club things: on(right, ahead, turn) on its top, by(...) on the ground beside it. */
const frame = (kit, s) => {
  const [x, z] = at(s, 0), T = { x, z, h: FRONT };
  const go = (r, a, h, y) => { const [px, pz] = kit.from(T, r, a); return { x: px, z: pz, h: FRONT + h, y }; };
  return { T, on: (r, a, h = 0) => go(r, a, h, 0.746), by: (r, a, h = 0) => go(r, a, h, 0) };
};

function props(kit, day) {
  for (const [slot, id] of DAYS[day % 7] ?? []) {
    const c = CLUBS[id], T = frame(kit, SLOTS[slot]);
    kit.table(T.T, { cloth: c.cloth, pic: `${id}-cloth` });
    kit.poster(T.on(-0.02, -0.2, 0), { pic: `${id}-poster`, w: 0.5, h: 0.44 });
    kit.flyers(T.on(0.36, 0.22, 0.1), { pic: `${id}-flyer` });
    if (slot % 2 === 0) kit.sweets(T.on(-0.28, 0.2)); else kit.card(T.on(-0.24, 0.27, -0.1), { pic: 'join', w: 0.26, h: 0.15 });
    if (c.roof !== undefined) kit.canopy({ ...T.by(0, -0.45), h: FRONT }, { color: c.roof, trim: c.cloth });
    if (BOARDS.has(slot)) kit.aboard(T.by(-1.34, 0.42, 0.22), { pic: `${id}-board` });
    kit.carton(T.by(slot % 2 ? 0.5 : -0.55, -0.02, 0.2)); // under the table
    c.things?.(kit, T);
    if (id === 'naps') cot(kit, T.by(slot === 0 ? 1.95 : -1.95, -0.5, 0));
    if (id === 'planes') kit.put({ x: T.T.x, z: T.T.z, moves: true, small: false, key: 'flying' }, (p) => plane(p, 0xf4f1ea));
  }
}
/** A camp bed, its head towards the chapel; whoever sleeps on it lies at COT m. */
const COT = 0.36;
const cot = (kit, where) => kit.put({ ...where, solid: { w: 0.78, d: 2 } }, (p) => {
  p.box(0.74, 0.05, 1.96, 0, 0.29, 0, 0x5b6240); for (const x of [-0.33, 0.33]) for (const z of [-0.85, 0, 0.85]) p.pole([x, 0, z], [x * 0.75, 0.3, z], 0.014, 0x9ea3a6);
  p.ball(0.26, 0, 0.36, 0.76, 0xf4f1ea, { sy: 0.24, sz: 0.62, n: 8 }); p.box(0.7, 0.02, 0.5, 0, 0.34, -0.7, 0x7a6fae);
});

/**
 * How number i comes to s, t (backwards): from behind the chapel, on the side that is nearer, a little beside the one before;
 * who stands before the tables comes through the middle, where the row is open.
 */
function wayOf(s, t, i) {
  const west = s < 0, off = ((i * 0.618) % 1) * 2 - 1, back = (t > 0 ? -3.3 : -4.1) + off * 0.35, side = west ? -9.5 : 9.5;
  const way = t > 0 ? [at(s, 1.9 + off * 0.3), at((west ? -0.9 : 0.9) + off * 0.5, 1.7), at((west ? -0.9 : 0.9) + off * 0.5, back)] : [at(s + off * 0.3, back)];
  if (t > 0 || Math.abs(s) < 9.5) way.push(at(side + off, back - 0.6));
  return west ? [...way, [64.2 + off * 0.8, -49], [64.3 + off * 0.5, -62.5]] : [...way, [100.8 + off * 0.9, -46.5], [103.4 + off * 0.5, -59]];
}

// ---- who is there ---------------------------------------------------------------------------------------------------------
/** What step() needs of a day; made when it is first asked for. The order of the people: hosts, sleeper, flyers, slow one, visitors. */
const plans = new Map();
function planOf(day) {
  const wd = day % 7; let P = plans.get(wd); if (P) return P;
  const row = DAYS[wd] ?? [], people = [], put = (s, t, h, pose, role, more) => { const [x, z] = at(s, t); people.push({ x, z, h, pose, role, way: wayOf(s, t, people.length), ...more }); return people.length - 1; };
  P = { people, visitors: -1, routes: [], ends: [], flight: null, slow: null, n: row.length, starts: STARTS[wd]?.[0], lanes: STARTS[wd]?.[1] };
  row.forEach(([slot, id], k) => {
    const s = SLOTS[slot], c = CLUBS[id], shirt = { top: { kind: k % 3 === 2 ? 'hoodie' : 'tshirt', color: c.cloth, accent: c.cloth } };
    put(s - 0.48, -0.82, FRONT, 'stand', 'host', { look: shirt });
    put(s + 0.5, -0.9, FRONT, k % 2 ? 'wait' : 'talk', 'host', slot % 3 === 0 ? {} : { look: shirt });
    if (slot % 3 === 1) put(s - 1.32, -0.35, FRONT - 0.25, 'give', 'host', { look: shirt }); // hands out flyers at the corner
    if (id === 'naps') put(slot === 0 ? s - 1.95 : s + 1.95, -0.35, FRONT, 'lie', 'sleeper', { y: COT, look: { ...shirt, bag: null, headwear: null, height: 0.96 } });
    if (id === 'planes') { // two behind the tables throw a plane to and fro
      const t = -2.75, a = put(s - 0.1 - (slot ? 4.1 : 0.4), t, FRONT - Math.PI / 2, 'stand', 'pilot', { moves: true, look: shirt }), b = put(s + (slot ? 3.4 : 7), t, FRONT + Math.PI / 2, 'stand', 'pilot', { moves: true, look: shirt });
      P.flight = { a, b, k: -1, A: people[a], B: people[b] };
    }
    if (id === 'slow') { const i = put(s - 1.6, -2.3, FRONT, 'walk', 'slow', { moves: true, look: shirt }); P.slow = { i, there: route([at(s - 1.6, -2.3), at(s + 2.2, -2.3)]), back: route([at(s + 2.2, -2.3), at(s - 1.6, -2.3)]) }; }
  });
  // the places before the tables, in an order in which the next one is at another table; round and round
  const M = row.length, step = M === 6 ? 5 : 2, spot = (j) => { const s = SLOTS[row[(j * step) % M][0]], side = j < M ? 1 : -1; return [s + side * BESIDE, BEFORE]; };
  P.visitors = people.length;
  for (let b = 0; b < M; b++) { const [s, t] = spot(2 * b); put(s, t, FRONT + Math.PI, 'stand', 'visitor', { moves: true }); }
  for (let j = 0; j < 2 * M; j++) for (let l = 0; l < LANES.length; l++) {
    const [s0, t0] = spot(j), [s1, t1] = spot((j + 1) % (2 * M)), lane = LANES[l], k = Math.sign(s1 - s0) * 0.5;
    P.routes.push(route(Math.abs(s1 - s0) < 1.5 ? [at(s0, t0), at((s0 + s1) / 2, t0 + 0.35), at(s1, t1)] : [at(s0, t0), at(s0 + k, lane), at(s1 - k, lane), at(s1, t1)]));
  }
  // the thing that flies is told by its key
  P.key = 'flying'; plans.set(wd, P);
  return P;
}

const W = { x: 0, z: 0, h: 0 };
const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
function step(seconds, out, now) {
  const P = planOf(now.day), M = P.n; if (!M) return;
  // ---- visitors
  for (let b = 0; b < M; b++) {
    const T = seconds - P.starts[b], r = Math.floor(T / ROUND), u = T - r * ROUND, from = (((2 * b + r) % (2 * M)) + 2 * M) % (2 * M);
    const way = P.routes[from * LANES.length + P.lanes[b]], d = (u - 0.4) * GOES, look = FRONT + Math.PI, i = P.visitors + b;
    if (d < way.long) { // on to the next table: turns away from this one, goes, turns to that one
      way.at(Math.max(0, d), W);
      const h = d < 0.5 ? turning(look, W.h, (u / (0.4 + 0.5 / GOES))) : way.long - d < 0.5 ? turning(W.h, look, 1 - (way.long - d) / 0.5) : W.h;
      out.person(i, W.x, W.z, h, POSE.walk, d > 0 ? GOES : 0);
    } else {
      way.at(way.long, W);
      const s = u - way.long / GOES - 0.4, left = ROUND - way.long / GOES - 0.4 - s;
      out.person(i, W.x, W.z, look, left < 2.6 && left > 0.4 ? POSE.give : (b + r) % 3 === 0 && s > 4 ? POSE.arms : s > 3 && (b + r) % 2 ? POSE.talk : POSE.stand, 0);
    }
  }
  // ---- the one who shows how to walk slowly
  if (P.slow) {
    const { there, back, i } = P.slow, V = 0.2, one = there.long / V + 5, T = ((seconds % (2 * one)) + 2 * one) % (2 * one), way = T < one ? there : back, u = T % one, d = (u - 2.5) * V;
    way.at(d, W);
    const other = W.h + Math.PI, h = u < 2.5 ? turning(other, W.h, u / 2.5) : W.h;
    out.person(i, W.x, W.z, h, POSE.walk, d > 0 && d < way.long ? V : 0);
  }
  // ---- the plane: held, thrown, caught, thrown back
  if (P.flight) {
    const F = P.flight, half = 7, T = ((seconds % (2 * half)) + 2 * half) % (2 * half), first = T < half, u = first ? T : T - half, A = first ? F.A : F.B, B = first ? F.B : F.A;
    const dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, h = Math.atan2(-dx, -dz), fly = 2.6, k = Math.min(1, Math.max(0, (u - 1.8) / fly));
    const g = 0.42 + (L - 0.84) * k, bow = Math.sin(k * Math.PI), y = 1.17 + bow * 1.15 + Math.sin(k * 9) * 0.06 * bow, side = Math.sin(k * Math.PI * 2) * 0.25;
    if (F.k >= 0) out.prop(F.k, A.x + ux * g - uz * side, y, A.z + uz * g + ux * side, h, Math.cos(k * Math.PI) * 0.35 * smooth(0, 0.08, k) * smooth(1, 0.9, k), Math.cos(k * Math.PI * 2) * -0.35 * bow);
    out.person(first ? F.a : F.b, A.x, A.z, h, u < 2.4 ? POSE.give : u < 5 ? POSE.stand : POSE.clap, 0);
    out.person(first ? F.b : F.a, B.x, B.z, h + Math.PI, k > 0.75 ? POSE.give : POSE.stand, 0);
  }
}

// ---- paper -------------------------------------------------------------------------------------------------------------------
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`, PAPER = '#f4f1ea', INK = '#26252b';
const wash = (g, w, h, c) => { g.fillStyle = c; g.fillRect(-9, -9, w + 18, h + 18); };
const icon = (g, c, x, y, size) => { g.save(); g.translate(x, y); g.scale(size / 100, size / 100); c.icon(g); g.restore(); };
const pictures = { join: { w: 130, h: 76, paint(g, w, h) { wash(g, w, h, PAPER); letter(g, 'SIGN UP', w / 2, 36, 22, '#b3202c', { align: 0.5, shaky: 1 }); letter(g, 'WE DO NOT BITE', w / 2, 59, fit('WE DO NOT BITE', w - 16, 13), INK, { align: 0.5, shaky: 1 }); } } };
for (const [id, c] of Object.entries(CLUBS)) {
  // the front of the cloth: a hand-painted paper sign is pinned on
  pictures[`${id}-cloth`] = { w: 404, h: 150, paint(g, w, h) {
    wash(g, w, h, css(c.cloth)); icon(g, c, 10, 26, 96);
    letter(g, c.big, 250, 76, fit(c.big, w - 136, 56), c.ink, { align: 0.5, shaky: 0.8, weight: 0.19 }); letter(g, c.small, 250, 112, fit(c.small, w - 150, 24), c.ink, { align: 0.5, shaky: 0.8 });
  } };
  pictures[`${id}-poster`] = { w: 160, h: 140, paint(g, w, h) {
    wash(g, w, h, PAPER); g.fillStyle = css(c.cloth); g.fillRect(-9, -9, w + 18, 42); letter(g, c.big, w / 2, 26, fit(c.big, w - 16, 20), c.ink, { align: 0.5 });
    icon(g, c, 8, 44, 84); g.fillStyle = '#8f8c86'; for (let i = 0; i < 6; i++) g.fillRect(102, 52 + i * 12, i % 3 === 2 ? 30 : 48, 3); g.fillStyle = css(c.cloth); g.fillRect(102, 122, 48, 8);
  } };
  pictures[`${id}-flyer`] = { w: 48, h: 68, paint(g, w, h) { wash(g, w, h, PAPER); g.fillStyle = css(c.cloth); g.fillRect(-9, -9, w + 18, 25); letter(g, c.big, w / 2, 12, fit(c.big, w - 6, 9), c.ink, { align: 0.5, shaky: 0 }); icon(g, c, 6, 20, 36); g.fillStyle = '#8f8c86'; g.fillRect(6, 58, 36, 2); g.fillRect(6, 62, 26, 2); } };
  pictures[`${id}-board`] = { w: 132, h: 200, paint(g, w, h) {
    wash(g, w, h, '#2b302f'); const n = c.board.length, most = Math.min(...c.board.map((q) => fit(q, w - 22, n > 2 ? 28 : 40)));
    c.board.forEach((q, i) => letter(g, q, w / 2, 14 + (i + 1) * (most + 11), most, i % 2 ? '#f6d532' : PAPER, { align: 0.5, shaky: 1.2, weight: 0.15 }));
    icon(g, c, 34, 128, 62);
  } };
}

export default {
  id: 'club-tables', title: 'Club tables on the plaza', at: { x: at(-1.7, 0)[0], z: at(-1.7, 0)[1], r: 18 },
  open: (hours, day) => hours >= OPEN && hours < CLOSE && !!DAYS[day % 7],
  pictures, step,
  props(kit, day) { props(kit, day); const P = planOf(day); if (P.flight) P.flight.k = kit.things.findIndex((t) => t.key === P.key); },
  people: (day) => planOf(day).people,
  talk: (day) => (DAYS[day % 7] ?? []).map(([slot, id]) => { const [x, z] = at(SLOTS[slot], 1.15), c = CLUBS[id]; return { x, z, r: 1.55, hint: c.ask, who: c.who, lines: c.lines, gift: c.gift }; }),
};
/** For the test: the row's frame. */
export const ROW = { at, SLOTS, DAYS, planOf, step, ROUND };
