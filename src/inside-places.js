// Where people can be inside a building, and who is there at which hour. No DOM and no three.js: tools/test_inside_people.mjs
// runs it under node. src/interiors-people.js draws them.
//
//   steps = places(b, world, kit)     a generator (a building is made in slices): its value is the list of places
//   filled(place, day, hour)          is somebody there then? A pure function: the same for the same day and hour
//
// PLACES ARE READ OFF THE FURNITURE the building's file carries, so nothing is baked for them: the seat of a chair (how high, how
// deep, how many side by side) from the chair's own faces, the table before it and what lies there from the parts round it, the
// staff's place behind a counter from the counter. What the furniture cannot say (a line at a counter that is part of the walls)
// stands in BY_HAND.
//
// NOBODY IS IN THE WAY. Whoever stands or sits is as solid to the player as a chair (createWorld().folk): somebody one can walk
// through is no person, and one who leans aside would have to leave the seat. So a place is taken only where a person closes
// nothing: the free floor round it has to be in one piece with everybody else at his place too, or the place is dropped (standing)
// or lets the player by (`soft`: a few seats in narrow rows, and staff who stand before a door behind their counter).

import { RADIUS } from './interiors-world.js';
import { CLASSES } from './class-times.js';
import { GYM } from './inside-gym.js';
import { ARENA, DOORS, gameDay, gameOn } from './arena/schedule.js';
import { feast } from './year.js';

/** What sort of room it is, by the use the generator wrote. A room that is not here is known by its furniture (`sells`), or stays
 *  empty: bedrooms, flats, washrooms, stores. */
const KINDS = [
  ['cafe', /^(cafe|bakery and cafe|pizza by the slice|noodle bar|restaurant|dining hall|coffee room)$/],
  ['shop', /^(shop|clothes|books|records|phones|optician|bikes|grocer|plants|artshop|furniture|instruments|barber|copy shop|corner shop|record shop|eyewear shop|furniture shop|furniture and lamps|bicycle shop|second-hand clothes|second-hand books|records and guitars|tyres|plant shop|showroom|check-in)$/],
  ['lobby', /^(lobby|reception|main hall|west hall|front hall|lower lobby|narthex|waiting room|atrium|open slot|lift lobby|gallery)$/],
  ['library', /^(library|reading room|study room)$/],
  ['commons', /^(commons|common room|lounge|students' lounge|games room|great hall|concourse|seat steps|gathering room|multipurpose room|break room)$/],
  ['class', /^(class|classroom|class room|seminar|seminar room|lecture|lecture hall|pc|computer room)$/],
  ['meeting', /^(meeting|meeting room|small meeting room)$/],
  ['office', /^(office|open office|letting office|bank offices|hotel office|director's office|drawing office|faculty room)$/],
  ['project', /^(project floor)$/],
  ['workshop', /^(design|model|wood|sew|paint|draw|sculpt|print|metal|workshop|crit|electric|robot|printers|model workshop|photo|weld)$/],
  ['church', /^(church|chapel room|lower chapel)$/],
  ['gym', /^(gym|rehearsal|practice|swimming pool|climbing|track|cycling room|exercise room|squash|racquetball|rehabilitation|spectators)$/],
  ['theatre', /^(theatre|club|assembly)$/],
  ['rest', /^(television room|residents' lounge|breakfast room|party room|vending room|pantry|fruit and bread|dining|hall|residents' hall|staff room|crew room|quiet room|practice room)$/], // seats, nobody serves
  ['wash', /^laundry$/],
  ['suite', /^(suite|press)$/], // of the arena: while a game is on
];
/** Machines that somebody can be on: how high and how far back he is, what he does and how fast. */
const MACHINES = {
  treadmill: { does: 'run', y: 0.2, z: 0.1, pace: 2.6 }, elliptical: { does: 'walk', y: 0.24, z: 0.05, pace: 1.5 },
  bike_spin: { does: 'ride', y: 0.06, z: 0.17, pace: 6 }, bike_recumbent: { does: 'sit', y: 0.05, z: 0.2 },
  machine_press: { does: 'sit', y: 0.05, z: 0.16 },
};
const NURSERY = new Set(['way/29793571']); // the chairs are for children
/** The use without the house's number before it and the floor behind it. */
export const plainUse = (use) => use.replace(/^(house ?)?(\d+|[A-Z]) /, '').replace(/( -?\d+[a-z]?)?( \(\d+\))?$/, '');
export function kindOf(b, room) {
  if (NURSERY.has(b.ref)) return null;
  if (/^(shut|closed) /.test(plainUse(room.use))) return null; // nobody serves there, so nobody sits there
  const u = plainUse(room.use), k = KINDS.find(([, re]) => re.test(u))?.[0] ?? sells(b, room);
  if (k === 'workshop' && u === 'workshop' && (room.y < -0.5 || b.floors[room.floor].k < 0 || /-1/.test(room.name))) return null; // a row house's cellar
  if ((k === 'library' || k === 'office' || k === 'commons' || k === 'rest' || k === 'wash') && /^\d+ /.test(room.name)) return null;                     // rooms of a row house: somebody's home
  return k;
}

/**
 * Whatever a room is called, where there is a till, or a counter and seats before it, something is sold: food where there are seats or
 * nothing on shelves, else goods; and where there is a desk to ask at, that is a hall. So a restaurant needs no word in KINDS (they have names of their own: "pasta bar", "eat pho").
 */
const TILL = /(^|_)till$/;
const has = new WeakMap(); // building -> [{ till, seats, counter, desk, goods } of each room]
function sells(b, room) {
  if (!has.has(b)) {
    const l = b.rooms.map(() => ({ till: 0, seats: 0, counter: 0, desk: 0, goods: 0 })), P = b.placed;
    for (let i = 0; i < P.n; i++) {
      const h = l[P.room[i]], n = b.parts[P.part[i]]; if (!h) continue;
      if (TILL.test(n)) h.till++; else if (isSeat(n)) h.seats++; else if (/reception|concierge/.test(n)) h.desk++; else if (isCounter(n)) h.counter++; else if (GOODS.test(n)) h.goods++;
    }
    has.set(b, l);
  }
  const h = has.get(b)[room.i];
  if (!h.till && h.desk) return 'lobby';
  if (!h.till && !(h.counter && h.seats > 3)) return null;
  return h.seats || !h.goods ? 'cafe' : 'shop';
}

// ---- how full -------------------------------------------------------------------------------------------------------
// the share of the places that is taken, [hour, share] ..., straight lines between; weekend: Saturday and Sunday
const DAY = {
  cafe: [[6.9, 0], [7.2, 0.3], [8.5, 0.6], [10, 0.4], [11.5, 0.5], [12.4, 0.85], [13.5, 0.75], [14.5, 0.4], [16, 0.45], [18, 0.6], [19.5, 0.65], [21, 0.35], [22.4, 0.15], [22.6, 0]],
  shop: [[9.4, 0], [9.7, 0.15], [12, 0.45], [14, 0.35], [17.5, 0.55], [19.4, 0.3], [20.1, 0]],
  lobby: [[6.4, 0], [7.5, 0.2], [9, 0.45], [12.5, 0.55], [15, 0.4], [18, 0.4], [21, 0.25], [23.5, 0.08], [24, 0]],
  library: [[7.5, 0], [8.5, 0.15], [11, 0.4], [15, 0.55], [18, 0.45], [20.5, 0.6], [23, 0.35], [24, 0.15]],
  commons: [[7, 0], [9, 0.25], [12.5, 0.6], [15, 0.45], [18, 0.5], [20, 0.5], [22.5, 0.25], [24, 0.08]],
  meeting: [[8.5, 0], [9.5, 0.35], [12, 0.15], [14, 0.5], [17, 0.3], [18.5, 0.15], [21.5, 0]],
  office: [[7.8, 0], [9.2, 0.3], [12, 0.3], [12.7, 0.15], [13.7, 0.3], [16.8, 0.28], [18.3, 0.05], [20, 0]],
  project: [[8, 0], [10, 0.35], [14, 0.6], [17, 0.6], [20, 0.55], [23, 0.25], [24, 0.1]],
  workshop: [[8.8, 0], [10, 0.25], [14, 0.4], [17, 0.35], [20.5, 0.3], [22.5, 0]],
  church: [[7.5, 0], [8.5, 0.06], [12, 0.09], [17.5, 0.07], [20, 0]],
  gym: [[6, 0], [7.5, 0.5], [10, 0.3], [17.5, 0.7], [21, 0.4], [22.8, 0]],
  theatre: [[13, 0], [14, 0.04], [18.6, 0.05], [19.4, 0.5], [21.8, 0.5], [22.2, 0]],
  rest: [[7, 0], [8.5, 0.35], [10.5, 0.2], [12.5, 0.5], [14, 0.25], [18, 0.45], [20.5, 0.5], [22.5, 0.2], [23.5, 0]],
  wash: [[7, 0], [9, 0.2], [15, 0.3], [20, 0.5], [22.5, 0.2], [23.5, 0]],
  suite: [[17.4, 0], [18.9, 0.55], [22, 0.6], [22.7, 0]],
  study: [[8, 0], [9, 0.04], [17, 0.06], [21, 0.08], [23, 0.02], [23.5, 0]], // a classroom between classes
  exams: [[7.5, 0], [8.5, 0.15], [11, 0.4], [15, 0.55], [18, 0.5], [20.5, 0.75], [24, 0.7], [27, 0.5], [29.5, 0.15], [31.5, 0]], // a library before the exams: on till 7:30 of the next morning
};
const WEEKEND = { cafe: 0.85, shop: 1.1, lobby: 0.5, library: 0.6, commons: 0.8, meeting: 0.1, office: 0.04, project: 0.5, workshop: 0.4, church: 1, gym: 0.8, theatre: 1, rest: 1, wash: 1.2, suite: 1, study: 0.6 };
/** The most people in one room, about: what a place without end (a hall of 200 seats) is filled to. */
const MOST = { cafe: 22, shop: 9, lobby: 14, library: 18, commons: 18, class: 26, meeting: 7, office: 4, project: 20, workshop: 9, church: 12, gym: 8, theatre: 40, rest: 18, wash: 4, suite: 14 };
export const ROOM_MOST = 40;
/** A staff's hours. */
const OPEN = { cafe: [6.8, 22.6], shop: [9.3, 20.1], lobby: [7, 23], library: [8, 23.5], office: [8.5, 17.5] };
/** The nights before the exams (feast() of src/year.js) every library and reading room fills up and stays so; in this building the halls round it too, and the desk is manned till morning. */
const LIBRARY = 'way/130209089', MORNING = 7.5;
export const STAY = 1.4; // h: how long somebody stays at a place

const stir = (h, n) => { h = Math.imul(h ^ (n | 0), 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return h ^ h >>> 15; };
/** 0..1 from up to five whole numbers, always the same. */
export function hash(a, b = 0, c = 0, d = 0, e = 0) { return (stir(stir(stir(stir(stir(2166136261, a), b), c), d), e) >>> 0) / 4294967296; }
const seedOf = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h; };
function share(kind, hour) {
  const c = DAY[kind];
  if (hour <= c[0][0]) return 0;
  for (let i = 1; i < c.length; i++) if (hour <= c[i][0]) return c[i - 1][1] + (c[i][1] - c[i - 1][1]) * (hour - c[i - 1][0]) / (c[i][0] - c[i - 1][0]);
  return hour < 24 && c[c.length - 1][0] === 24 ? c[c.length - 1][1] : 0;
}
/** The class that is held in a room then: its number in CLASSES, or -1. A class comes in a little before it begins. */
export function classAt(seed, room, day, hour) {
  const d = day % 7;
  if (d === 0 || d === 6) return -1;
  for (let k = 0; k < CLASSES.length; k++) if (hour >= CLASSES[k][0] - 0.05 && hour < CLASSES[k][1]) return hash(seed, room, d, k, 5) < (k === 7 ? 0.35 : k === 0 ? 0.45 : 0.7) ? k : -1;
  return -1;
}

/** Is somebody at this place at that day and hour? */
export function filled(p, day, hour) {
  const R = p.of, late = R.nights && hour < MORNING && feast('exams', day - 1); // the small hours belong to the evening before: nobody gets up at midnight
  if (late) { day += 6; hour += 24; }
  const d = day % 7, end = d === 0 || d === 6, exams = late || R.nights && feast('exams', day);
  if (R.game && !(p.role === 'staff' ? gameDay(day) && hour >= DOORS - 0.5 && gameOn(day, Math.max(hour, DOORS)) : gameOn(day, hour))) return false; // the arena's stands sell on game nights only
  if (p.role === 'staff') {
    if (R.game) return true;
    const [a, z] = OPEN[R.kind] ?? OPEN.office;
    if (exams && hour >= a) return p.rank === 0 || share(R.kind === 'lobby' ? 'lobby' : 'exams', hour) > 0.4;
    return hour >= a && hour < z && !(end && (R.kind === 'office' || R.kind === 'library' && hour < 11)) && (p.rank === 0 || share(R.kind, hour) > 0.4);
  }
  if (p.role === 'teacher') return classAt(R.seed, R.room, day, hour) >= 0;
  let s, slot;
  if (R.kind === 'class') {
    const k = classAt(R.seed, R.room, day, hour);
    if (k >= 0) { slot = 100 + k; s = 0.45 + 0.4 * hash(R.seed, R.room, d, k, 6); } else { slot = Math.floor((hour + p.off) / STAY); s = share('study', hour) * (end ? WEEKEND.study : 1); }
  } else {
    slot = Math.floor((hour + p.off) / STAY); s = exams && R.kind !== 'lobby' ? share('exams', hour) : share(R.kind, hour) * (end ? WEEKEND[R.kind] : 1);
    if (R.kind === 'church' && d === 0 && hour > 10 && hour < 12) s = 0.5;
    if (R.kind === 'theatre' && hour > 18.6 && d !== 4 && d !== 5 && d !== 6) s = 0; // plays: Thursday to Saturday
  }
  if (p.role === 'line') s = p.rank / 5 < s * (0.6 + 0.8 * hash(R.seed, R.room, d, slot = Math.floor(hour * 3), 8 + 16 * (p.desk ?? 0))) ? 1 : 0; // the line closes up: nobody stands behind a gap
  else s = Math.min(s, R.most / R.guests) * p.like;
  return s > 0 && hash(R.seed, p.key, d, slot, 1) < s;
}

// ---- the parts -------------------------------------------------------------------------------------------------------
const SEAT = /chair|sofa|bench|stool|seat|pew|swivel|_task|cube|pouf|cds_shell|cds_pod|auto_shell|(^|_)booth$|banquette|settee|couch|ottoman|stall$/;
// (a chair_tablet is a chair with a board to write on, no table)
const NO_SEAT = /child|rocking|high_chair|stacked|bench_joiner|bench_press|bench_incline|bench_flat|bench_electric|bench_sculpt|bench_plants|table(?!t)|workbench|tv_bench|auto_stall|auto_booth|wc_|auto_shelf|arena|seat_theatre|chairs_|piano/;
export const isSeat = (name) => SEAT.test(name) && !NO_SEAT.test(name);
/** Seats that a part's faces do not say by themselves: [x, z of the front edge, turn], y from the faces there. */
const SEATS = {
  cds_pod: [[0, 0.30, 0]], auto_seats: 'row', auto_seats_4: 'row', auto_seats_desk: 'row', auto_seats_tip: [[-0.78, 0.22, 0], [-0.26, 0.22, 0], [0.26, 0.22, 0], [0.78, 0.22, 0]],
  cds_bench: [[-0.66, 0.29, 0], [0.06, 0.29, 0]], // (its cushion; the laptop lies on the bare oak)
};
/** Counters somebody works behind, at -z (the front, where guests stand, is +z): every part called one, the desks of a hall, and glass
 *  cases as high as a counter. Not the salad bar guests help themselves from. */
const COUNTER = /(^|_)counter(_|$)|^desk_reception$|^desk_concierge$|^auto_reception$|^checkout$|_(sushi|ice|donut|pizza|cake|pastry)_case$/, NO_COUNTER = /stool|counter_salad|table/;
export const isCounter = (name) => COUNTER.test(name) && !NO_COUNTER.test(name);
/** Would two laptops, 0.34 by 0.24 m, lie in one another? */
const lapsMeet = (a, b) => across(a, b) && across(b, a);
function across(a, { x, z, turn }) {
  const c = Math.cos(a.turn), s = Math.sin(a.turn), dx = x - a.x, dz = z - a.z, C = Math.abs(Math.cos(turn - a.turn)), S = Math.abs(Math.sin(turn - a.turn));
  return Math.abs(dx * c - dz * s) < 0.17 + 0.17 * C + 0.12 * S && Math.abs(dx * s + dz * c) < 0.12 + 0.12 * C + 0.17 * S;
}
const CLEAR = [-0.16, -0.08, 0, 0.08, 0.16].flatMap((a) => [-0.1, -0.03, 0.04, 0.1].map((d) => [a, d])); // a laptop's place: along the edge, away from it
/** Where one can stand behind a counter: [along it, from its middle to him, the free circle he needs], the best first. The aisle to the
 *  machines behind is often hardly wider than a person is deep. Last: at one of its ends. */
function behind(box) {
  const out = [], e = Math.max(0, box[1] - 0.15);
  for (const slim of [0.2, 0.15]) for (const gap of [0.37, 0.3, 0.24, 0.2, 0.17]) if (gap >= slim) for (const dx of [-0.35, 0.35, 0, -e, e]) out.push([dx, box[4] - gap, slim]);
  for (const dx of [box[0] - 0.3, box[1] + 0.3]) out.push([dx, 0, 0.2]);
  return out;
}
const beside = (d) => [-1, 1].flatMap((side) => [0.1, 0.9, -0.9, 0].map((dx) => [dx, d * side, 0])); // a teacher, on either side of the desk
const DESKS = { auto_desk_teacher: 0.75, desk_teacher: 0.75, lectern: 0.45, lectern_media: 0.6 };
const GOODS = /^(auto_shelf_goods|auto_gondola|gondola|shelf_shop|auto_rack$|rack_clothes|rack_round|auto_table_goods|table_display|auto_stand_fruit|display_case|auto_shelf_frames|auto_shelf_pots|bookcase|auto_shelf$|auto_print|noticeboard|auto_board)/;
export const LAPTOP = 'laptop';

/** The faces of a part that look up: { y, ring }. */
function tops(kit, part) {
  const Q = kit.quads, out = [];
  for (let i = part.near.first; i < part.near.first + part.near.opaque; i++) {
    const o = i * 12, p = Q.pos, t = Q.tri[i], a = t ? 3 : 9, s = t ? 0 : 3;
    const ux = p[o + 6] - p[o], uy = p[o + 7] - p[o + 1], uz = p[o + 8] - p[o + 2], vx = p[o + a] - p[o + s], vy = p[o + a + 1] - p[o + s + 1], vz = p[o + a + 2] - p[o + s + 2];
    const nx = uy * vz - uz * vy, ny = (uz * vx - ux * vz) * (t ? -1 : 1), nz = ux * vy - uy * vx;
    if (ny < 0.7 * Math.hypot(nx, ny, nz)) continue;
    const ring = [];
    for (let k = 0; k < (t ? 3 : 4); k++) ring.push([p[o + k * 3], p[o + k * 3 + 2]]);
    out.push({ y: Math.max(p[o + 1], p[o + 4], p[o + 7]), ring });
  }
  return out;
}
const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [ax, az] = r[i], [bx, bz] = r[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c = !c; } return c; };
const topAt = (T, x, z, lo, hi) => { let y = null; for (const f of T) if (f.y > lo && f.y < hi && (y === null || f.y > y) && inside(f.ring, x, z)) y = f.y; return y; };
const known = new WeakMap(); // kit -> Map(name -> { tops, seats })
function shape(kit, name) {
  if (!known.has(kit)) known.set(kit, new Map());
  const m = known.get(kit);
  if (m.has(name)) return m.get(name);
  const part = kit.parts.get(name), s = { part, tops: part ? tops(kit, part) : [], seats: null };
  m.set(name, s);
  if (part && isSeat(name) && part.mount !== 'ceiling') s.seats = seats(s, name);
  return s;
}
/** Where one sits on a part: [{ x, z (the front edge), y, turn, deep }]. */
function seats({ part, tops: T }, name) {
  const [x0, x1, , , z0, z1] = part.box, w = x1 - x0, said = SEATS[name], out = [];
  let at = said && said !== 'row' ? said : null, zm = Math.min(0.05, z1 - 0.1);
  if (!at && /(^|_)booth$/.test(name) && w > 1.5) { // two benches across a table, two on each
    const e = w / 2 - 0.49, d = z1 - z0;
    at = [90, -90].flatMap((turn) => [0.3, 0.7].map((q) => [turn > 0 ? -e : e, z0 + d * q, turn]));
  }
  if (!at) {
    if (z0 > -0.05) zm = (z0 + z1) / 2; // stands with its back to a wall: the middle of the seat is not over its origin
    // the cushion's width at its middle, then so many beside each other
    const y = [0.0031, 0.12, -0.12, w / 4].map((x) => topAt(T, x, zm, 0.36, 0.82)).find((q) => q !== null) ?? null;
    if (y === null) return null;
    let a = x0, b = x1;
    while (a < 0 && topAt(T, a + 0.0031, zm, y - 0.07, y + 0.07) === null) a += 0.02;
    while (b > 0 && topAt(T, b - 0.0031, zm, y - 0.07, y + 0.07) === null) b -= 0.02;
    const n = said === 'row' ? (name === 'auto_seats_4' ? 4 : 5) : b - a < 1.0 ? 1 : Math.max(2, Math.floor((b - a) / 0.62));
    at = Array.from({ length: n }, (_, k) => [n === 1 ? (a + b) / 2 : a + (b - a) * (k + 0.5) / n, null, 0]);
  }
  for (const [x, z, turn] of at) {
    const c = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), back = 0.12, X = x + 0.0031;
    let f = z, y = null;
    if (f === null) {
      f = zm; y = topAt(T, X, f, 0.36, 0.82);
      if (y === null) continue;
      while (f < z1 + 0.01 && topAt(T, X, f + 0.01, y - 0.07, y + 0.07) !== null) f += 0.01;
    } else y = topAt(T, X - s * back, f - c * back, 0.36, 0.82) ?? 0.46;
    let deep = 0.1;
    while (deep < 0.7 && topAt(T, X - s * deep, f - c * deep, y - 0.09, y + 0.09) !== null) deep += 0.02;
    out.push({ x, z: f, y, turn: turn * Math.PI / 180, deep, said: z !== null });
  }
  return out.length ? out : null;
}

// ---- places by hand --------------------------------------------------------------------------------------------------
// [room name, role, u, v, the way one looks (plan degrees: 0 = +v, 90 = -u), what one does, more]
const BY_HAND = {
  'way/102385045': GYM, // src/inside-gym.js
  'way/277434241': [
    ['lobby', 'staff', 12.86, 23.55, 90, 'work', { rank: 0, talk: 'barista' }], ['lobby', 'staff', 13.35, 25.7, 90, 'work', { rank: 1 }],
    ['lobby', 'line', 11.12, 23.4, 270, 'stand', { rank: 0 }], ['lobby', 'line', 11.1, 22.55, 180, 'phone', { rank: 1 }], ['lobby', 'line', 11.35, 21.7, 180, 'stand', { rank: 2 }], ['lobby', 'line', 11.75, 20.95, 150, 'phone', { rank: 3 }],
    // floor 17: who looks out over the river, over the avenue, two who talk with their backs to it
    ['lounge', 'guest', 32.55, 42.15, 0, 'phone', { like: 1.9, talk: 'view' }], ['south lounge', 'guest', 37.2, 8.55, 180, 'stand', { like: 1.9, talk: 'view' }], ['great hall', 'guest', 19.0, 41.7, 270, 'talk', { like: 1.8 }], ['great hall', 'guest', 19.8, 41.7, 90, 'stand', { like: 1.8 }],
  ],
  'relation/20512578': [ // the dining hall: behind the counters that are built in, and who stands in line before them
    ['servery 1', 'staff', 52.3, 19.55, 180, 'work', { rank: 0 }], ['servery 1', 'staff', 54.4, 20.3, 0, 'work', { rank: 1 }], ['servery 1', 'staff', 48.5, 19.55, 180, 'work', { rank: 0 }], ['servery 1', 'staff', 34.0, 19.57, 0, 'work', { rank: 0 }], ['servery 1', 'staff', 32.5, 19.55, 180, 'work', { rank: 1 }],
    ['servery 1', 'staff', 29.95, 19.55, 180, 'work', { rank: 1 }], ['servery 1', 'staff', 22.1, 19.55, 180, 'work', { rank: 0 }], ['servery 1', 'staff', 24.9, 19.55, 180, 'stand', { rank: 1 }], ['servery 1', 'staff', 18.5, 19.55, 180, 'work', { rank: 0 }],
    ['servery 1', 'line', 48.5, 17.8, 0, 'stand', { rank: 0, desk: 1 }], ['servery 1', 'line', 48.6, 17.05, 10, 'phone', { rank: 1, desk: 1 }], ['servery 1', 'line', 48.2, 16.35, 350, 'stand', { rank: 2, desk: 1 }], ['servery 1', 'line', 48.45, 15.6, 0, 'phone', { rank: 3, desk: 1 }],
    ['servery 1', 'line', 32.0, 17.8, 0, 'stand', { rank: 0, desk: 2 }], ['servery 1', 'line', 32.4, 17.05, 30, 'stand', { rank: 1, desk: 2 }], ['servery 1', 'line', 31.75, 15.8, 270, 'phone', { rank: 2, desk: 2 }], ['servery 1', 'line', 30.95, 15.8, 270, 'stand', { rank: 3, desk: 2 }],
    ['servery 1', 'line', 52.3, 17.8, 0, 'stand', { rank: 0, desk: 3 }], ['servery 1', 'line', 53.1, 17.45, 20, 'phone', { rank: 1, desk: 3 }], ['servery 1', 'line', 22.1, 17.8, 0, 'stand', { rank: 0, desk: 4 }], ['servery 1', 'line', 22.9, 17.4, 30, 'phone', { rank: 2, desk: 4 }],
    ['servery 1', 'guest', 42.2, 15.2, 0, 'stand', { like: 1.8 }], ['servery 1', 'guest', 45.6, 16.8, 180, 'stand', { like: 1.8 }], ['servery 1', 'guest', 59.0, 16.05, 0, 'stand', { like: 1.4 }], ['servery 1', 'guest', 18.15, 16.0, 90, 'stand', { like: 1.5 }],
  ],
  'way/130209089': [ // the services desk is 12 m long: two more behind it
    ['services hall', 'staff', 10.72, 38.2, 90, 'work', { rank: 1 }], ['services hall', 'staff', 10.72, 43.3, 90, 'work', { rank: 2 }],
  ],
  'way/130209090': [ // the coffee bar: who makes the coffee and who hands it out, and two who wait for theirs
    ['coffee place', 'staff', 46.12, 20.85, 90, 'work', { rank: 1, talk: 'barista' }], ['coffee place', 'staff', 46.5, 23.5, 0, 'work', { rank: 1, talk: 'barista' }],
    ['coffee place', 'guest', 49.15, 24.3, 90, 'stand', { like: 1.8 }], ['coffee place', 'guest', 49.7, 23.35, 80, 'phone', { like: 1.8 }],
  ],
  'way/29863053': [ // the ninth floor: who explains something at the screen, who plays the piano, who walks along the river side
    ['meeting room 8', 'guest', 18.6, 8.0, 80, 'give', { like: 1.6 }], ['meeting room (3) 8', 'guest', 29.45, 10.1, 100, 'give', { like: 1.4 }],
    ['music room 8', 'guest', 8.6, 6.42, 180, 'sitType', { y: 0.05, seat: true, like: 1.8, r: 0.1 }],
    ['lounge 8', 'guest', 11.6, 26.4, 270, 'stand', { like: 1.4 }], ['lounge (3) 8', 'guest', 30.7, 28.6, 90, 'phone', { like: 1.4 }],
    ['study bar 8', 'guest', 13.0, 17.7, 0, 'walk', { lap: [[13, 17.7, 'study bar 8'], [29.3, 17.7, 'study bar 8'], [30.6, 18.3, 'lounge (3) 8'], [32.4, 18.4, 'lounge (3) 8'], [32.4, 18.7, 'lounge (3) 8'], [30.6, 18.6, 'lounge (3) 8'], [29.3, 17.95, 'study bar 8'], [13, 17.95, 'study bar 8'], [11.6, 18.7, 'lounge 8'], [9.4, 18.9, 'lounge 8'], [9.4, 18.4, 'lounge 8'], [11.6, 18.3, 'lounge 8']], pace: 1.2, start: 0.1, busy: true, like: 1.9 }],
    // the ground floor: who sits at the desk of the lobby, who plays the piano beside the fire
    ['lobby 0', 'staff', 14.95, 9.1, 270, 'work', { rank: 0 }], ['common room 0', 'guest', 32.67, 21.45, 90, 'sitType', { y: 0.05, seat: true, like: 1.8, r: 0.1 }],
  ],
  'relation/20512578': [ // who walks from tower to tower, who plays the piano
    ["residents' hall 0", 'guest', 84.4, 12.7, 270, 'walk', { lap: [[84.4, 12.7, "residents' hall 0"], [105.2, 12.7, "residents' hall 0"], [105.2, 14.6, "residents' hall 0"], [84.4, 14.6, "residents' hall 0"]], pace: 1.25, start: 0.3, busy: true, like: 1.9 }],
    ["residents' hall 0", 'guest', 90.9, 15.5, 0, 'stand', { like: 1.5 }], ['practice room 0', 'guest', 106.62, 31.6, 90, 'sitType', { y: 0.05, seat: true, like: 1.8, r: 0.1 }],
  ],
};

// ---- all the places of a building -------------------------------------------------------------------------------------
/** How many can sit on a part of the kit. */
export const seatsOf = (kit, name) => shape(kit, name).seats?.length ?? 0;

/**
 * place: { room, role: guest | staff | teacher | line, kind of its room in `of`, x, y, z, turn (the way he looks: along sin, cos),
 *   does: what he can be doing (poses), table: is there one, prop: { x, y, z, turn } where a laptop of his own would lie or null,
 *   sport, pace, path, busy: see src/inside-gym.js; seat: he sits, soft: the player walks by him, mate: the place beside or across, folk: his circle in the world }
 */
export function* places(b, world, kit) {
  const out = [], P = b.placed, seed = seedOf(b.ref);
  const byRoom = b.rooms.map(() => []);
  for (let i = 0; i < P.n; i++) byRoom[P.room[i]]?.push(i);
  let work = 0;
  for (const r of b.rooms) {
    const kind = kindOf(b, r);
    if (!kind) continue;
    const of = { kind, room: r.i, seed, guests: 0, box: r.box, game: b.ref === ARENA && (kind === 'cafe' || kind === 'shop' || kind === 'suite'), nights: kind === 'library' || b.ref === LIBRARY && (kind === 'commons' || kind === 'lobby') }, mine = [], list = byRoom[r.i];
    const name = (i) => b.parts[P.part[i]];
    const local = (i, x, z) => { const c = Math.cos(P.turn[i]), s = Math.sin(P.turn[i]), dx = x - P.x[i], dz = z - P.z[i]; return [dx * c - dz * s, dx * s + dz * c]; };
    const put = (i, x, z) => { const c = Math.cos(P.turn[i]), s = Math.sin(P.turn[i]); return [P.x[i] + x * c + z * s, P.z[i] - x * s + z * c]; };
    const add = (p) => {
      p.of = of; p.room = r.i; p.key = Math.round(p.x * 50) * 4099 + Math.round(p.z * 50) * 31 + r.floor; p.off = hash(seed, p.key, 3) * STAY; p.like ??= 1; p.rank ??= 0;
      p.folk = world.addFolk(p.bx ?? p.x, p.y0, p.bz ?? p.z, p.r, !!p.lap); // (on until all are placed)
      mine.push(p);
      return p;
    };
    /** Would a person here leave the floor round him in one piece? */
    const open = (x, z, y, r0, n = 20) => { // n: a way may be hardly wider than a body, then it shows in few of the directions
      let turns = 0, was = null, first = null, some = false;
      for (let k = 0; k < n; k++) {
        const a = k * 2 * Math.PI / n, d = r0 + RADIUS + 0.03, X = x + Math.cos(a) * d, Z = z + Math.sin(a) * d;
        const q = world.resolve(X, Z, y, X, Z), free = Math.abs(q.x - X) + Math.abs(q.z - Z) < (n > 20 ? 0.05 : 1e-6) && Math.abs((world.ground(X, Z, y) ?? 99) - y) < 0.3;
        if (was !== null && free !== was) turns++;
        first ??= free; was = free; some ||= free;
      }
      if (was !== first) turns++;
      return { free: some, whole: turns <= 2 };
    };
    const clearOfDoors = (x, z, y, far) => {
      for (const o of r.ports) {
        if (!world.passable(o) || y > o.y1 || y < o.y0 - 1) continue;
        const q = o.a === r.i ? o.pa : o.pb, ex = q[1][0] - q[0][0], ez = q[1][1] - q[0][1], t = Math.min(1, Math.max(0, ((x - q[0][0]) * ex + (z - q[0][1]) * ez) / (ex * ex + ez * ez)));
        if (Math.hypot(x - q[0][0] - ex * t, z - q[0][1] - ez * t) < far) return false;
      }
      for (const w of b.walks) if (w.kind === 'flight' && Math.max(w.y0, w.y1) > y - 0.1 && Math.min(w.y0, w.y1) < y + 1) for (const [wx, wz] of w.ring) if (Math.hypot(wx - x, wz - z) < far) return false;
      return true;
    };
    /** On the straight way from one door of the room to another? */
    const onWay = (x, z, wide) => {
      const D = r.ports.filter((o) => world.passable(o));
      for (let i = 0; i < D.length; i++) for (let j = i + 1; j < D.length; j++) {
        const m = [D[i], D[j]].map((o) => { const q = o.a === r.i ? o.pa : o.pb; return [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2]; });
        const ex = m[1][0] - m[0][0], ez = m[1][1] - m[0][1], L = ex * ex + ez * ez || 1, t = Math.min(1, Math.max(0, ((x - m[0][0]) * ex + (z - m[0][1]) * ez) / L));
        if (Math.hypot(x - m[0][0] - ex * t, z - m[0][1] - ez * t) < wide) return true;
      }
      return false;
    };
    /** Room for somebody who stands: floor under him, nothing in him, no door shut by him. */
    const stands = (x, z, y, far = 0.8, slim = 0) => { // slim: behind a counter, where nobody else has a way: so wide a circle is free
      const g = world.ground(x, z, y);
      if (g === null || Math.abs(g - y) > 0.02 || world.roomAt(x, y + 0.9, z) !== r.i) return false;
      if (world.resolve(x, z, y, x, z, slim || 0.24).hit || low(x, z, y, Math.min(0.17, slim || 1)) || !clearOfDoors(x, z, y, far)) return false;
      if (!slim) for (const wide of [0.22, 0.38]) { const o = open(x, z, y, wide, 72); if (!o.free || !o.whole) return false; }
      return true;
    };
    /** Something lower than a step, that the player would climb and a person cannot stand in. */
    const low = (x, z, y, rad) => world.solids.some((s) => s.y0 < y + 0.5 && s.y1 > y + 0.03 && x > s.x0 - rad && x < s.x1 + rad && z > s.z0 - rad && z < s.z1 + rad && near(s.ring, x, z) < rad);

    // ---- by hand
    for (const [room, role, u, v, look, does, more] of BY_HAND[b.ref] ?? []) {
      if (room !== r.name) continue;
      const a = look * Math.PI / 180, x = u, z = -v;
const p = add({ role, x, y0: r.y, z, turn: Math.atan2(-Math.sin(a), -Math.cos(a)), does: [does], r: 0.2, ...more, y: r.y + (more?.y ?? 0) });
      if (more?.lap) p.path = more.lap.map(([u2, v2, n, act]) => [u2, -v2, n && b.rooms.find((q) => q.name === n).i, act]);
    }
    // ---- on the machines of a gym, and of a hall where some stand
    if (kind === 'gym' || kind === 'commons') for (const i of list) {
      const m = MACHINES[name(i)]; if (!m) continue;
      const [x, z] = put(i, 0, m.z);
      add({ role: 'guest', x, y: P.y[i] + m.y, z, y0: P.y[i], turn: P.turn[i] + Math.PI, does: [m.does], pace: m.pace, sport: 1, busy: true, r: 0.2, like: 0.8 });
    }
    // ---- on the mats
    if (kind === 'gym') for (const i of list) if (name(i) === 'mat_exercise') {
      const [x, z] = put(i, 0, 0);
      add({ role: 'guest', x, y: P.y[i] + 0.01, z, y0: P.y[i], turn: P.turn[i], does: ['cross', 'stretched', 'cross', 'knees'], sport: 1, r: 0.2 });
    }
    // ---- behind the counters, and before the desk of a class (there after the seats: he stands where a way is left)
    let staff = 0;
    const works = () => {
      const teacher = kind === 'class', tills = list.filter((k) => TILL.test(name(k)));
      const toTill = (i) => tills.reduce((d, k) => Math.min(d, Math.hypot(P.x[k] - P.x[i], P.z[k] - P.z[i])), Infinity);
      const at = list.filter((i) => (teacher ? DESKS[name(i)] : isCounter(name(i)))).map((i) => ({ i, d: toTill(i) }));
      if (!teacher && tills.length) at.sort((p, q) => p.d - q.d); // who takes the money first
      const hands = teacher ? 1 : kind === 'cafe' ? Math.max(2, Math.min(4, tills.length)) : 1; // a hall with four tills has four who serve
      for (const { i, d: money } of at) {
        const n = name(i);
        if (staff >= hands) continue;
        for (const [dx, dz, slim] of teacher ? beside(DESKS[n]) : behind(kit.parts.get(n).box)) {
          const [x, z] = put(i, dx, dz), high = kit.parts.get(n).box[3];
          if (staff && mine.some((p) => Math.hypot(p.x - x, p.z - z) < 1.1) || !stands(x, z, P.y[i], teacher ? 0.7 : 0.4, slim)) continue;
          let turn = P.turn[i] + (dz <= 0 ? 0 : Math.PI);
          if (teacher) { const c = middle(list.filter((k) => shape(kit, name(k)).seats).map((k) => [P.x[k], P.z[k]])); if (c) turn = Math.atan2(c[0] - x, c[1] - z); }
          // a door behind the counter: whoever goes there may pass him
          const past = !teacher && r.ports.some((o) => { if (!world.passable(o)) return false; const f = o.a === r.i ? o.pa : o.pb, [, lz] = local(i, (f[0][0] + f[1][0]) / 2, (f[0][1] + f[1][1]) / 2); return lz < -0.3 && Math.hypot(f[0][0] - x, f[0][1] - z) < 5; }) && !open(x, z, P.y[i], 0.2, 72).whole;
          add({ role: teacher ? 'teacher' : 'staff', soft: past, x, y: P.y[i], z, y0: P.y[i], turn, does: teacher ? ['give'] : [high < 1.12 && Math.abs(turn - P.turn[i]) < 0.01 ? 'work' : 'stand'], r: past ? 0 : slim || 0.2, rank: staff });
          staff++;
          if (!teacher && (kind === 'cafe' || kind === 'shop' || kind === 'lobby') && (!tills.length || money < 1.2)) { // whoever is served, and the next ones behind
            const b0 = kit.parts.get(n).box;
            for (let k = 0; k < (kind === 'cafe' ? (tills.length > 2 ? 2 : 3) : 1); k++) {
              const [lx, lz] = put(i, dx, b0[5] + 0.42 + 0.75 * k);
              if (!stands(lx, lz, P.y[i], 0.9)) break;
              add({ role: 'line', x: lx, y: P.y[i], z: lz, y0: P.y[i], turn: P.turn[i] + Math.PI, does: [k ? 'phone' : 'stand'], r: 0.2, rank: k + (kind === 'cafe' ? 0 : 1), desk: staff });
            }
          }
          break;
        }
      }
      if (kind === 'class' && !staff) for (const i of list) { // no desk: before the board
        if (staff || !/board|tv_wall|screen/.test(name(i)) || kit.parts.get(name(i)).mount !== 'wall' || kit.parts.get(name(i)).box[1] < 0.6) continue;
        for (const dx of [0.5, -0.5, 1.1, -1.1, 0]) for (const out of [0.65, 0.95]) {
          const [x, z] = put(i, dx, out);
          if (staff || !stands(x, z, r.y, 0.7)) continue;
          add({ role: 'teacher', x, y: r.y, z, y0: r.y, turn: P.turn[i], does: ['give'], r: 0.2 }); staff++;
        }
      }
    };
    if (kind !== 'class') works();
    yield;
    // ---- on the seats
    for (const i of list) {
      const s = shape(kit, name(i));
      if (!s.seats) continue;
      for (const q of s.seats) {
        const turn = P.turn[i] + q.turn, fx = Math.sin(turn), fz = Math.cos(turn), top = P.y[i] + q.y;
        let [x, z] = put(i, q.x, q.z);
        if (world.roomAt(x, top + 0.3, z) !== r.i) continue;
        // the table: the first face at the height of one, from the seat's own middle forwards
        let edge = null, table = 0, on = null, board = -1;
        const round = list.filter((k) => k !== i && Math.hypot(P.x[k] - x, P.z[k] - z) < 2.4);
        for (let d = -0.24; d < 0.36 && edge === null; d += 0.02) for (const k of round) {
          const t = shape(kit, name(k)), [lx, lz] = local(k, x + fx * d, z + fz * d), B = t.part?.box;
          if (!B || t.seats || lx < B[0] || lx > B[1] || lz < B[4] || lz > B[5]) continue;
          const y = topAt(t.tops, lx, lz, top - P.y[k] + 0.17, top - P.y[k] + 0.42);
          if (y !== null) { edge = d; table = P.y[k] + y; board = k; break; }
        }
        // sits back on a deep seat, and as far back as it takes to have the table before him
        let backed = q.deep > 0.5 && edge === null && !q.said ? 0.1 : 0;
        if (edge !== null && edge < 0.06) backed = 0.06 - edge;
        if (backed > Math.max(0.02, q.deep - 0.3)) continue; // pushed in under the table: nobody fits there
        x -= fx * backed; z -= fz * backed;
        const bx = x - fx * 0.16, bz = z - fz * 0.16;
        if (mine.some((p) => p.seat && (Math.hypot(p.bx - bx, p.bz - bz) < 0.45 || Math.hypot(p.x - x + (Math.sin(p.turn) - fx) * 0.15, p.z - z + (Math.cos(p.turn) - fz) * 0.15) < 0.42))) continue; // side by side, and no knees in knees
        if (blocked(world, bx, bz, top + 0.12, top + 0.75, 0.13, i) || walled(world, x + fx * 0.22, z + fz * 0.22, top - 0.1, 0.1)) continue;
        // somebody has left his things on this seat: nobody sits on them
        if (round.some((k) => /laptop|tablet|book|paper|bag|backpack|cup|mug|tray|headphones|coat/.test(name(k)) && !/case|shelf|rack/.test(name(k)) && Math.abs(P.y[k] - top) < 0.08 && Math.hypot(P.x[k] - x + fx * 0.05, P.z[k] - z + fz * 0.05) < 0.36)) continue;
        if (table) for (const k of round) { // what lies there
          const n = name(k);
          if (P.y[k] < table - 0.05 || P.y[k] > table + 0.1 || Math.hypot(P.x[k] - x - fx * 0.35, P.z[k] - z - fz * 0.35) > 0.42) continue;
          on ??= /laptop|monitor|computer|auto_pc|tablet/.test(n) ? 'type' : /book|paper|laid_work/.test(n) ? 'read' : /cup|mug|laid_cafe|tray|place_setting|plate/.test(n) ? 'drink' : null;
        }
        // a laptop of his own needs a clear table: nothing may stand there, nor be a piece of the table itself (bowls, a grill)
        const spread = CLEAR.map(([a, d]) => [x + fx * (0.33 + d) + fz * a, z + fz * (0.33 + d) - fx * a]);
        if (table && on === null && spread.some(([X, Z]) => round.some((k) => {
          const t = shape(kit, name(k)), B = t.part?.box, [lx, lz] = local(k, X, Z);
          if (!B || lx < B[0] - 0.02 || lx > B[1] + 0.02 || lz < B[4] - 0.02 || lz > B[5] + 0.02) return false;
          return k === board ? topAt(t.tops, lx, lz, table - P.y[k] + 0.012, table - P.y[k] + 0.4) !== null : P.y[k] > table - 0.05 && P.y[k] < table + 0.1;
        }))) on = 'eat';
        // nor may two laptops lie in one another: whoever sits down second there has none
        if (table && on === null && mine.some((p) => p.prop && p.table && Math.abs(p.prop.y - table) < 0.1 && lapsMeet(p.prop, { x: x + fx * 0.33, z: z + fz * 0.33, turn }))) on = 'eat';
        const own = table ? { x: x + fx * 0.33, y: table + 0.005, z: z + fz * 0.33, turn } : { x: x + fx * 0.14, y: top + 0.185, z: z + fz * 0.14, turn };
        const p = { role: 'guest', x, y: top - 0.45, z, y0: r.y, bx, bz, turn, seat: true, table: table > 0, on, pod: name(i) === 'cds_pod', prop: on === null && name(i) !== 'cds_pod' ? own : null, r: kit.parts.get(name(i)).solids.some((q) => q[3] > 0.6) ? 0.1 : 0.2, part: i, does: null };
        p.y0 = world.ground(bx, bz, top - 0.2) ?? r.y;
        p.does = doings(kind, p);
        p.like = kind === 'lobby' && !table ? 0.8 : r.use === 'swimming pool' ? 0.2 : 1; // (beside a pool: hardly anybody in street clothes)
        let o = open(bx, bz, p.y0, p.r);
        if (o.free && !o.whole) o = open(bx, bz, p.y0, p.r = 0.1); // slim, in a narrow row
        p.soft = o.free && !o.whole;
        if (p.soft) p.r = 0;
        add(p);
      }
      if (++work % 6 === 0) yield;
    }
    if (kind === 'class') works();
    // ---- on their feet: before the goods of a shop, in twos in a hall
    if (kind === 'shop' || kind === 'workshop' || kind === 'library') {
      let n = 0;
      for (const i of list) {
        if (!GOODS.test(name(i)) || n >= 8 || hash(seed, i, 11) > 0.6) continue;
        const B = kit.parts.get(name(i)).box, wall = kit.parts.get(name(i)).mount === 'wall';
        const [x, z] = put(i, (hash(seed, i, 12) - 0.5) * (B[1] - B[0]) * 0.6, B[5] + (wall ? 0.75 : 0.42));
        if (mine.some((p) => Math.hypot(p.x - x, p.z - z) < 1.3) || onWay(x, z, 0.5) || !stands(x, z, r.y, 1)) continue;
        add({ role: 'guest', x, y: r.y, z, y0: r.y, turn: P.turn[i] + Math.PI, does: hash(seed, i, 13) < 0.3 ? ['phone'] : ['stand'], r: 0.2 }); n++;
        if (++work % 4 === 0) yield;
      }
    }
    const wide = (r.box.x1 - r.box.x0) * (r.box.z1 - r.box.z0);
    if ((kind === 'lobby' || kind === 'commons' || kind === 'project' || kind === 'theatre') && wide > 30) {
      for (let k = 0, n = 0; k < 60 && n < Math.min(4, wide / 40); k++) {
        const x = r.box.x0 + 0.8 + hash(seed, r.i, k, 21) * (r.box.x1 - r.box.x0 - 1.6), z = r.box.z0 + 0.8 + hash(seed, r.i, k, 22) * (r.box.z1 - r.box.z0 - 1.6), a = hash(seed, r.i, k, 23) * 2 * Math.PI;
        const x2 = x + Math.sin(a) * 0.95, z2 = z + Math.cos(a) * 0.95;
        if (++work % 4 === 0) yield;
        if (onWay(x, z, 1) || onWay(x2, z2, 1) || mine.some((p) => Math.hypot(p.x - x, p.z - z) < 1.6 || Math.hypot(p.x - x2, p.z - z2) < 1.6)) continue;
        if (!stands(x, z, r.y, 1.7) || !stands(x2, z2, r.y, 1.7)) continue;
        const like = 0.9, one = add({ role: 'guest', x, y: r.y, z, y0: r.y, turn: a, does: ['talk'], r: 0.2, like, pair: true });
        if (!stands(x2, z2, r.y, 1.7)) { world.dropFolk(one.folk); mine.pop(); continue; }
        const two = add({ role: 'guest', x: x2, y: r.y, z: z2, y0: r.y, turn: a + Math.PI, does: ['stand'], r: 0.2, like, pair: true });
        two.key = one.key; two.off = one.off; two.other = 1; // the two come and go together
        n++;
      }
    }
    // ---- who is beside or across from whom
    for (const p of mine) {
      let best = 1.75;
      for (const q of mine) { const d = Math.hypot(p.x - q.x, p.z - q.z); if (q !== p && d < best && Math.abs(q.y0 - p.y0) < 0.3 && q.role === 'guest') { best = d; p.mate = q; } }
    }
    // ---- who can be talked to: who works here, and a few of the others
    const voice = { cafe: 'cafe', shop: 'shop', lobby: 'desk', library: 'desk' }[kind];
    for (const p of mine) {
      if (p.role === 'staff' || p.role === 'teacher') p.talk ??= p.role === 'teacher' ? 'teacher' : voice;
      else if (/^(project|workshop|library|commons)$/.test(kind) && p.role === 'guest' && !p.soft && hash(seed, p.key, 14) < (kind === 'project' ? 0.25 : 0.12)) p.talk = kind;
    }
    of.most = kind === 'lobby' || kind === 'commons' || kind === 'library' ? Math.min(28, Math.max(MOST[kind], wide / 13)) : MOST[kind];
    of.guests = Math.max(1, mine.filter((p) => p.role === 'guest').length);
    if (kind === 'gym') of.most = Math.min(26, Math.max(MOST.gym, of.guests * 0.7));
    if (kind === 'cafe') of.most = Math.min(28, Math.max(MOST.cafe, of.guests * 0.45)); // a large restaurant may be fuller
    out.push(...mine);
    yield;
  }
  for (const p of out) p.folk.on = false;
  return out;
}

/** What one does on a seat, by the room and what is before him. */
function doings(kind, p) {
  if (p.pod) return ['sitPhone', 'sitLegs', 'sit']; // (the small table on its arm holds what he brought)
  if (p.table && !(kind === 'suite' && p.on !== 'type')) {
    if (p.on === 'type') return ['sitType'];
    if (p.on === 'read') return kind === 'class' ? ['sitTable'] : ['sitTable', 'sitTalk'];
    if (p.on === 'eat') return kind === 'cafe' ? ['sitTable', 'sitTalk', 'sitDrink', 'sitTable', 'sitPhone'] : ['sitTable', 'sitTalk', 'sitPhone'];
    if (kind === 'cafe') return ['sitDrink', 'sitTalk', 'sitDrink', 'sitLaptop', 'sitTable', 'sitPhone'];
    if (kind === 'class') return ['sitTable', 'sitLaptop', 'sitTable', 'sitLaptop'];
    if (p.on === 'drink') return ['sitDrink', 'sitTalk'];
    if (kind === 'library' || kind === 'project' || kind === 'office' || kind === 'workshop') return ['sitLaptop', 'sitTable', 'sitLaptop'];
    return ['sitLaptop', 'sitTalk', 'sitTable', 'sitDrink'];
  }
  if (kind === 'suite') return ['sit', 'sitLegs', 'sit', 'sitTalk']; // he watches the game
  if (kind === 'church' || kind === 'theatre') return ['sit'];
  if (kind === 'class') return ['sit', 'sitLap', 'sitLegs'];
  if (kind === 'commons' || kind === 'project' || kind === 'library') return ['sitLap', 'sitPhone', 'sitLap', 'sitTalk', 'sit'];
  return ['sit', 'sitPhone', 'sitTalk', 'sitLegs', 'sitPhone'];
}
const middle = (l) => (l.length ? [l.reduce((a, p) => a + p[0], 0) / l.length, l.reduce((a, p) => a + p[1], 0) / l.length] : null);
/** How far a point is from a convex ring; 0 inside. */
function near(ring, x, z) {
  let d = Infinity, out = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], ex = ring[i][0] - ax, ez = ring[i][1] - az, L = ex * ex + ez * ez || 1, t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / L));
    if ((x - ax) * ez - (z - az) * ex > 0) out = true;
    d = Math.min(d, Math.hypot(x - ax - ex * t, z - az - ez * t));
  }
  return out ? d : 0;
}
/** Is anything but furniture i in an upright cylinder? */
export function blocked(world, x, z, y0, y1, r, i = -1) {
  for (const s of world.near(x, z).solids) if (s.of !== i && s.y1 > y0 && s.y0 < y1 && near(s.ring, x, z) < r) return true;
  return walled(world, x, z, (y0 + y1) / 2, r);
}
export function walled(world, x, z, y, r) {
  for (const w of world.near(x, z).walls) {
    if (w.door || w.y0 > y || w.y1 < y) continue;
    const ex = w.bx - w.ax, ez = w.bz - w.az, L = ex * ex + ez * ez || 1, t = Math.min(1, Math.max(0, ((x - w.ax) * ex + (z - w.az) * ez) / L));
    if (Math.hypot(x - w.ax - ex * t, z - w.az - ez * t) < r) return true;
  }
  return false;
}
