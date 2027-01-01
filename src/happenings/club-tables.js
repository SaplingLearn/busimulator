// Club tables on Marsh Plaza, before the chapel: Monday to Friday, 10:30 to 15:30, five to seven of the clubs of
// src/happenings/clubs.js, other ones each day, but not while all of them are at the club fair (clubfair.js). They stand as students set them up: two loose groups left and right of the
// chapel's axis, some side by side, some at a corner, turned towards the middle and whoever walks in; each day in another way.
// Between the groups the view and the way over the seal to the chapel's doors stay open (7 m and more).
//
// A place is u, v of src/marsh-plaza.js (u east of the axis, v from the avenue's sidewalk towards the chapel) and a turn: 0 faces
// the avenue, more turns to the east. After a change here: node tools/club_tables.mjs --write (is anything too near to anything?
// It finds the ways of everybody and when who goes, and writes src/happenings/club-walks.js; --look draws the days).
//
// Visitors go from table to table: a round is ROUND seconds, in each everybody moves on by one place, one after the other. There
// are two places before each table and one visitor for each table; who moves on finds the next place empty, as everybody stands on
// even places in one round and on odd ones in the next.
import { HEAD, at } from '../marsh-plaza.js';
import { CLUBS, plane } from './clubs.js';
import { WALKS } from './club-walks.js';
import { route, turning } from './walk.js';
import { POSE } from '../poses.js';
import { fit, letter } from './sheet.js';
import { feast } from '../year.js';

const FRONT = HEAD + Math.PI; // who faces the avenue
/**
 * Who comes on which day and where: [club, u, v, turn, more]. West group first, then the east one: the visitors go in this order.
 * more: board 1 or -1: a board on the ground at its right or left; give: likewise one of the club who hands out flyers there; cot:
 * the side of the camp bed. fly: the two who throw a plane; slow: from where to where one shows how to walk slowly.
 */
const DAYS = {
  1: { tables: [['planes', -8.2, 6.4, 0.42, { board: -1 }], ['pigeons', -10.35, 5.3, 0.5, { give: 1 }], ['slow', -14.4, 11.6, 1.12, { board: 1 }],
    ['baking', 7.4, 8.8, -0.52, { board: 1 }], ['socks', 12.3, 5.2, -0.2, { give: -1 }], ['boats', 13.6, 12.6, -1.05, { board: -1 }]],
  fly: [[-9.4, 17.6], [-16.6, 18.6]], slow: [[-18.9, 5.4], [-15.6, 6.3]] },
  2: { tables: [['novels', -7.6, 7.2, 0.62, { board: 1 }], ['plants', -12.6, 4.9, 0.15, {}], ['umbrellas', -12.2, 16.8, 0.8, { give: -1 }],
    ['pigeons', 8.6, 5.4, -0.3, { board: -1 }], ['naps', 11.8, 11.4, -0.85, { cot: -1 }]] },
  3: { tables: [['planes', -7.4, 5.2, 0.22, { board: 1 }], ['slow', -13.2, 6.6, 0.72, {}], ['pigeons', -14.95, 5.15, 0.62, { give: 1 }], ['baking', -11.2, 14.9, 0.62, { board: -1 }],
    ['socks', 6.8, 6.2, -0.44, { board: -1 }], ['plants', 12.6, 8.4, -0.78, {}], ['naps', 10.4, 15.2, -0.6, { cot: -1 }]],
  fly: [[-10.6, 20.4], [-18.4, 19.2]], slow: [[-20.4, 11.0], [-17.6, 8.6]] },
  4: { tables: [['planes', -9.6, 4.8, 0.3, {}], ['boats', -8.2, 9.4, 1.0, { board: 1 }], ['novels', -14.4, 13.2, 0.9, { give: 1 }],
    ['baking', 6.6, 5.6, -0.25, { board: 1 }], ['umbrellas', 12.0, 7.2, -0.7, {}], ['naps', 10.6, 16.9, -0.74, { cot: -1 }]],
  fly: [[-9.6, 18.4], [-17.2, 17.4]] },
  5: { tables: [['socks', -7.2, 6.0, 0.5, { board: -1 }], ['plants', -13.8, 9.6, 1.1, { board: -1 }],
    ['boats', 7.2, 7.8, -0.72, { give: -1 }], ['umbrellas', 9.3, 5.2, -0.62, {}], ['slow', 10.6, 16.6, -0.68, { board: 1 }]],
  slow: [[17.6, 6.2], [14.4, 5.4]] },
};
const OPEN = 10.5, CLOSE = 15.5;
const ROUND = 38, GOES = 1.15; // s; m/s of a visitor
const BESIDE = 0.4, BEFORE = 0.98; // m: a place before a table

/** The table's frame for club things: on(right, ahead, turn) on its top, by(...) on the ground beside it. */
const frame = (kit, [, u, v, turn]) => {
  const [x, z] = at(u, v), T = { x, z, h: FRONT + turn };
  const go = (r, a, h, y) => { const [px, pz] = kit.from(T, r, a); return { x: px, z: pz, h: T.h + h, y }; };
  return { T, on: (r, a, h = 0) => go(r, a, h, 0.746), by: (r, a, h = 0) => go(r, a, h, 0) };
};
const FRAME = { from: (T, r, a) => [T.x + Math.cos(T.h) * r - Math.sin(T.h) * a, T.z - Math.sin(T.h) * r - Math.cos(T.h) * a] }; // as the kit's

/** One club's table with all that belongs to it: T is its frame ({ T, on, by }, as frame() makes it); k: the how manieth of its row, by which neighbours differ.
 *  more: board, give, cot: as in DAYS; roof: a canopy of this colour; bare: nothing of the club's own lies on it; light: for many of them side by side, without
 *  what one misses least: sweets, the card, the box under the table, weights at the canopy's feet. Also for src/happenings/clubfair.js. */
export function clubTable(kit, id, T, more = {}, k = 0) {
  const c = CLUBS[id], roof = more.roof ?? c.roof, light = !!more.light;
  kit.table(T.T, { cloth: c.cloth, pic: `${id}-cloth` });
  kit.poster(T.on(-0.02, -0.2, 0), { pic: `${id}-poster`, w: 0.5, h: 0.44 });
  kit.flyers(T.on(0.36, 0.22, 0.1), { pic: `${id}-flyer` });
  if (!light) { if (k % 2 === 0) kit.sweets(T.on(-0.28, 0.2)); else kit.card(T.on(-0.24, 0.27, -0.1), { pic: 'join', w: 0.26, h: 0.15 }); }
  if (roof !== undefined) kit.canopy(T.by(0, -0.45), { color: roof, trim: c.cloth, light });
  if (more.board) kit.aboard(T.by(more.board * 1.36, 0.42, more.board * -0.22), { pic: `${id}-board` });
  if (!light) kit.carton(T.by(k % 2 ? 0.5 : -0.55, -0.02, 0.2)); // under the table
  if (!more.bare) c.things?.(kit, T);
  if (more.cot) cot(kit, T.by(more.cot * 1.95, -0.5, 0));
  if (id === 'planes') kit.put({ x: T.T.x, z: T.T.z, moves: true, small: false, key: 'flying' }, (p) => plane(p, 0xf4f1ea));
}
function props(kit, day) {
  (DAYS[day % 7]?.tables ?? []).forEach((place, k) => clubTable(kit, place[0], frame(kit, place), place[4], k));
}
/** A camp bed, its head towards the chapel; whoever sleeps on it lies at COT m. */
const COT = 0.36;
const cot = (kit, where) => kit.put({ ...where, solid: { w: 0.78, d: 2 } }, (p) => {
  p.box(0.74, 0.05, 1.96, 0, 0.29, 0, 0x5b6240); for (const x of [-0.33, 0.33]) for (const z of [-0.85, 0, 0.85]) p.pole([x, 0, z], [x * 0.75, 0.3, z], 0.014, 0x9ea3a6);
  p.ball(0.26, 0, 0.36, 0.76, 0xf4f1ea, { sy: 0.24, sz: 0.62, n: 8 }); p.box(0.7, 0.02, 0.5, 0, 0.34, -0.7, 0x7a6fae);
});

// ---- who is there ---------------------------------------------------------------------------------------------------------
/** What step() needs of a day; made when it is first asked for. The order of the people: hosts, sleeper, flyers, slow one, visitors. */
const plans = new Map();
function planOf(day) {
  const wd = day % 7; let P = plans.get(wd); if (P) return P;
  const D = DAYS[wd] ?? { tables: [] }, M = D.tables.length, walks = WALKS[wd] ?? {}, people = [];
  const put = (x, z, h, pose, role, more) => { people.push({ x, z, h, pose, role, way: (walks.ways?.[people.length] ?? []).map((p) => at(...p)), ...more }); return people.length - 1; };
  P = { people, visitors: -1, spots: [], routes: [], flight: null, slow: null, n: M, starts: walks.starts };
  D.tables.forEach((place, k) => {
    const [id, , , , more] = place, T = frame(FRAME, place), c = CLUBS[id], shirt = { top: { kind: k % 3 === 2 ? 'hoodie' : 'tshirt', color: c.cloth, accent: c.cloth } };
    const by = (r, a, turn, pose, role, extra) => { const p = T.by(r, a, turn); return put(p.x, p.z, p.h, pose, role, extra); };
    by(0.48, -0.82, 0, 'stand', 'host', { look: shirt });
    by(-0.5, -0.9, 0, k % 2 ? 'wait' : 'talk', 'host', k % 3 === 0 ? {} : { look: shirt });
    if (more.give) by(more.give * 1.34, -0.2, more.give * -0.25, 'give', 'host', { look: shirt }); // hands out flyers at the corner
    if (more.cot) by(more.cot * 1.95, -0.35, 0, 'lie', 'sleeper', { y: COT, look: { ...shirt, bag: null, headwear: null, height: 0.96 } });
    if (id === 'planes') { // two behind the tables throw a plane to and fro
      const [A, B] = D.fly.map((p) => at(...p)), h = Math.atan2(A[0] - B[0], A[1] - B[1]);
      const a = put(...A, h, 'stand', 'pilot', { moves: true, look: shirt }), b = put(...B, h + Math.PI, 'stand', 'pilot', { moves: true, look: shirt });
      P.flight = { a, b, k: -1, A: people[a], B: people[b] };
    }
    if (id === 'slow') { const [A, B] = D.slow.map((p) => at(...p)), i = put(...A, T.T.h, 'walk', 'slow', { moves: true, look: shirt }); P.slow = { i, there: route([A, B]), back: route([B, A]) }; }
  });
  // the places before the tables, once round at everyone's right, once at the left; the next one is always at another table (but one)
  for (let j = 0; j < 2 * M; j++) {
    const right = j < M, place = D.tables[right ? j : (j + (M % 2 ? 0 : 1)) % M], p = frame(FRAME, place).by((right ? 1 : -1) * BESIDE, BEFORE, Math.PI);
    P.spots.push(p); // (with as many even as odd tables the second round begins one further on: else all stood at every other table)
  }
  P.visitors = people.length;
  for (let b = 0; b < M; b++) { const p = P.spots[2 * b]; put(p.x, p.z, p.h, 'stand', 'visitor', { moves: true }); }
  for (let j = 0; j < 2 * M; j++) { const a = P.spots[j], b = P.spots[(j + 1) % (2 * M)]; P.routes.push(route([[a.x, a.z], ...(walks.routes?.[j] ?? []).map((p) => at(...p)), [b.x, b.z]])); }
  P.key = 'flying'; plans.set(wd, P); // the thing that flies is told by its key
  return P;
}

const W = { x: 0, z: 0, h: 0 };
const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
/** Where visitor b is `seconds` into the day, into W: { x, z, h }; returns [s since they stand there, or -1 while they walk; m gone]. */
const TOLD = [0, 0];
function visitorAt(P, b, seconds) {
  const M = P.n, T = seconds - P.starts[b], r = Math.floor(T / ROUND), u = T - r * ROUND, from = (((2 * b + r) % (2 * M)) + 2 * M) % (2 * M);
  const way = P.routes[from], d = (u - 0.4) * GOES, away = P.spots[from].h, to = P.spots[(from + 1) % (2 * M)].h;
  way.at(Math.min(way.long, Math.max(0, d)), W); TOLD[1] = d;
  if (d >= way.long) { W.h = to; TOLD[0] = u - way.long / GOES - 0.4; return TOLD; }
  // on to the next table: turns away from this one, goes, turns to that one
  if (d < 0.5) W.h = turning(away, W.h, u / (0.4 + 0.5 / GOES)); else if (way.long - d < 0.5) W.h = turning(W.h, to, 1 - (way.long - d) / 0.5);
  TOLD[0] = -1; return TOLD;
}
function step(seconds, out, now) {
  const P = planOf(now.day); if (!P.n) return;
  visitors(P, seconds, out); if (P.slow) slowly(P.slow, seconds, out); if (P.flight) flight(P.flight, seconds, out);
}
/** Everybody who goes from table to table. P: { n, visitors, spots, routes, starts }. */
export function visitors(P, seconds, out) {
  for (let b = 0, M = P.n; b < M; b++) {
    const [s, d] = visitorAt(P, b, seconds), i = P.visitors + b, r = Math.floor((seconds - P.starts[b]) / ROUND), left = ROUND - (((seconds - P.starts[b]) % ROUND) + ROUND) % ROUND;
    if (s < 0) out.person(i, W.x, W.z, W.h, POSE.walk, d > 0 ? GOES : 0);
    else out.person(i, W.x, W.z, W.h, left < 2.6 && left > 0.4 ? POSE.give : (b + r) % 3 === 0 && s > 4 ? POSE.arms : s > 3 && (b + r) % 2 ? POSE.talk : POSE.stand, 0);
  }
}
/** The one who shows how to walk slowly: { i, there, back }. */
export function slowly({ there, back, i }, seconds, out) {
  const V = 0.2, one = there.long / V + 5, T = ((seconds % (2 * one)) + 2 * one) % (2 * one), way = T < one ? there : back, u = T % one, d = (u - 2.5) * V;
  way.at(d, W);
  const other = W.h + Math.PI, h = u < 2.5 ? turning(other, W.h, u / 2.5) : W.h;
  out.person(i, W.x, W.z, h, POSE.walk, d > 0 && d < way.long ? V : 0);
}
/** The plane: held, thrown, caught, thrown back. F: { a, b, A, B, k }: the two, where they stand, the thing that flies. */
export function flight(F, seconds, out) {
  const half = 7, T = ((seconds % (2 * half)) + 2 * half) % (2 * half), first = T < half, u = first ? T : T - half, A = first ? F.A : F.B, B = first ? F.B : F.A;
  const dx = B.x - A.x, dz = B.z - A.z, L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, h = Math.atan2(-dx, -dz), fly = 2.6, k = Math.min(1, Math.max(0, (u - 1.8) / fly));
  const g = 0.42 + (L - 0.84) * k, bow = Math.sin(k * Math.PI), y = 1.17 + bow * 1.15 + Math.sin(k * 9) * 0.06 * bow, side = Math.sin(k * Math.PI * 2) * 0.25;
  if (F.k >= 0) out.prop(F.k, A.x + ux * g - uz * side, y, A.z + uz * g + ux * side, h, Math.cos(k * Math.PI) * 0.35 * smooth(0, 0.08, k) * smooth(1, 0.9, k), Math.cos(k * Math.PI * 2) * -0.35 * bow);
  out.person(first ? F.a : F.b, A.x, A.z, h, u < 2.4 ? POSE.give : u < 5 ? POSE.stand : POSE.clap, 0);
  out.person(first ? F.b : F.a, B.x, B.z, h + Math.PI, k > 0.75 ? POSE.give : POSE.stand, 0);
}

// ---- paper -------------------------------------------------------------------------------------------------------------------
const css = (hex) => `#${hex.toString(16).padStart(6, '0')}`, PAPER = '#f4f1ea', INK = '#26252b';
const wash = (g, w, h, c) => { g.fillStyle = c; g.fillRect(-9, -9, w + 18, h + 18); };
const icon = (g, c, x, y, size) => { g.save(); g.translate(x, y); g.scale(size / 100, size / 100); c.icon(g); g.restore(); };
export const pictures = { join: { w: 130, h: 76, paint(g, w, h) { wash(g, w, h, PAPER); letter(g, 'SIGN UP', w / 2, 36, 22, '#b3202c', { align: 0.5, shaky: 1 }); letter(g, 'WE DO NOT BITE', w / 2, 59, fit('WE DO NOT BITE', w - 16, 13), INK, { align: 0.5, shaky: 1 }); } } };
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

const MIDDLE = at(0, 11);
export default {
  id: 'club-tables', title: 'Club tables on the plaza', at: { x: MIDDLE[0], z: MIDDLE[1], r: 21 },
  open: (hours, day) => hours >= OPEN && hours < CLOSE && !!DAYS[day % 7] && !feast('fair', day), // (then they are all on the field: ./clubfair.js)
  pictures, step,
  props(kit, day) { props(kit, day); const P = planOf(day); if (P.flight) P.flight.k = kit.things.findIndex((t) => t.key === P.key); },
  people: (day) => planOf(day).people,
  talk: (day) => (DAYS[day % 7]?.tables ?? []).map((place) => { const { x, z } = frame(FRAME, place).by(0, 1.15), c = CLUBS[place[0]]; return { x, z, r: 1.55, hint: c.ask, who: c.who, lines: c.lines, gift: c.gift }; }),
};
/** For tools/club_tables.mjs. */
export const FAIR = { DAYS, planOf, props, visitorAt, W, ROUND, GOES };
