// Today: what is on and when, and three small things that fit this day. All three make a day ticket (kind 'day' of src/passport.js),
// one for each weekday. A missed day comes round again a week later, and nothing counts days in a row.
//
//   board(events, hours, day) -> [{ id, title, x, z, state, from, to }]      pure: 'now' (what ends first is first), 'later', 'over'
//   goalsFor({ day, hours, wet, x, z, events, places, has, last }) -> [id, id, id]  pure: the same for the same day and place; none of `last`, those of the day before
//   const today = createToday({ passport, clock, systems })
//   today.update(dt, ctx)       every picture; looks round four times a second
//   today.goals -> [{ id, kind, text, hint, x, z, done, part }]      part: 0..1, how far, for those that take a while
//   today.ticket -> the weekday's id, today.whole -> are all three done
//   today.on(fn)                fn({ goal, left }) when one of the three is done
//
// One of the three is something that goes on, one is a place, one is a way of getting about. They are chosen when the day is first
// seen, among what can still be done before it ends, near where he is then. One entry in localStorage: the day, the three, which are
// done. No page and no three.js here: tools/test_today.mjs.
import { isAt, within } from './passport.js';

export const KEY = 'busimulator.today', VERSION = 1;
/** The day tickets: id (kept in the browser), and what the book says of each. */
export const DAYS = [
  { id: 'sunday', name: 'Sunday', note: 'Nobody was awake. You had the avenue to yourself.' },
  { id: 'monday', name: 'Monday', note: 'It was only a Monday, and look.' },
  { id: 'tuesday', name: 'Tuesday', note: 'The day that nobody writes songs about.' },
  { id: 'wednesday', name: 'Wednesday', note: 'From here on it is downhill.' },
  { id: 'thursday', name: 'Thursday', note: 'Nearly there. Everybody says so.' },
  { id: 'friday', name: 'Friday', note: 'You did all of it before going out.' },
  { id: 'saturday', name: 'Saturday', note: 'Two more alarms than you wanted.' },
];

const LOOK_EVERY = 0.25;                   // s between two looks round
const PACE = 1.6 * 60;                     // m that somebody gets in an hour of the game, which is a minute: with detours, and a look at things
const AT_EVENT = 1.5;                      // m, as in src/passport.js
const DECK = { x: [-315, -205], south: -165, north: -316, y: 3 }; // the BU Bridge, as in src/passport-firsts.js
const WET = 0.45, FLOOR = 4;               // so wet that it shines; this many floors over the ground

// ---- the board ---------------------------------------------------------------------------------------------------------------------
const DAY = 24 * 20;
/** The spans of a day in which an event is on: [[from, to], ...], in hours, to three minutes. */
export function spans(ev, day) {
  const out = []; let from = -1;
  for (let q = 0; q <= DAY; q++) { const h = q / 20, is = q < DAY && !!ev.open(h, day); if (is && from < 0) from = h; else if (!is && from >= 0) { out.push([from, h]); from = -1; } }
  return out;
}
/** What is on today, in the order one wants to know it: now, by when it ends; later, by when it begins; what is over. All day long: last of 'now'. */
export function board(events, hours, day) {
  const rows = [], rank = { now: 0, later: 1, over: 2 };
  for (const e of events) {
    const l = spans(e, day); if (!l.length) continue;
    const s = l.find((q) => hours >= q[0] && hours < q[1]) ?? l.find((q) => q[0] > hours) ?? l.at(-1), state = hours >= s[1] ? 'over' : hours >= s[0] ? 'now' : 'later';
    rows.push({ id: e.id, title: e.title, x: e.at.x, z: e.at.z, state, from: s[0], to: s[1], always: s[0] === 0 && s[1] === 24 });
  }
  return rows.sort((a, b) => rank[a.state] - rank[b.state] || a.always - b.always || (a.state === 'now' ? a.to - b.to : a.from - b.from) || (a.id < b.id ? -1 : 1));
}
export const clockOf = (h) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`;

// ---- the three -----------------------------------------------------------------------------------------------------------------------
// The ways of getting about. fits: at this hour, on wet ground or not; need: how much of it, in what `S` counts for it
const WAYS = {
  walk: { text: 'Walk 500 metres without getting on anything', hint: 'Running counts. Flying does not.', need: 500, fits: () => true },
  bike: { text: 'Ride a bike for 800 metres', hint: 'There is one at nearly every rack. E.', need: 800, fits: () => true, weight: ({ wet, hours }) => (wet > WET && hours > 12 ? 0.3 : 1) },
  tram: { text: 'Go two stops by trolley', hint: 'Both ways count.', need: 2, fits: ({ hours }) => hours < 23 },
  bridge: { text: 'Cross the bridge', hint: 'From bank to bank, on foot or on wheels.', need: 1, fits: ({ far }) => far(-262, -240) },
  high: { text: 'Look out from a fourth floor or higher', hint: 'Not every house has one. Some have a lift.', need: 1, fits: ({ hours }) => hours < 22.5 },
  lamps: { text: 'Walk 300 metres while the ground is wet', hint: 'The lamps stand in it upside down.', need: 300, fits: () => true, weight: ({ wet }) => (wet > WET ? 2 : 0.5) }, // (every evening it is)
};

/** The same number for the same day and question, 0..1. */
const luck = (day, k) => { let h = Math.imul(day + 1, 0x9e3779b1) + Math.imul(k + 1, 0x85ebca6b) | 0; h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
/** One of a list, by its weights. */
function pick(list, weight, r) { let sum = 0; for (const q of list) sum += weight(q); r *= sum; for (const q of list) if ((r -= weight(q)) < 0) return q; return list.at(-1); }

export function goalsFor({ day, hours, wet = 0, x = 0, z = 0, events, places, has = () => false, last = [] }) {
  const out = [], away = (q) => Math.hypot(q.x - x, q.z - z), far = (px, pz, to = 24) => away({ x: px, z: pz }) < (to - hours) * PACE * 0.8; // (is there time to get there?)
  // something that goes on: it is open long enough after he could be there. One he has not seen is likelier
  const on = events.filter((e) => !last.includes(`event/${e.id}`) && spans(e, day).some(([a, b]) => { const come = hours + away(e.at) / PACE, from = Math.max(a, come); return b - from >= 1 && !(a === 0 && b === 24); }));
  if (on.length) out.push(`event/${pick(on, (e) => (has('event', e.id) ? 1 : 4), luck(day, 1)).id}`);
  // a place, not where he stands now
  const open = places.filter((p) => { const d = away(p); if (last.includes(`place/${p.id}`) || d < 60 || !far(p.x, p.z)) return false; const come = hours + d / PACE; if (!p.hours) return true; for (let h = come; h < 24 - 0.5; h += 0.25) if (within(h, p.hours) && within(h + 0.5, p.hours)) return true; return false; });
  const place = (k) => { const l = open.filter((p) => !out.includes(`place/${p.id}`)); if (l.length) out.push(`place/${pick(l, (p) => (has('place', p.id) ? 1 : 3) * (away(p) < 700 ? 3 : 1), luck(day, k)).id}`); };
  place(2);
  // and a way to get about
  const ways = Object.keys(WAYS).filter((k) => !last.includes(k) && WAYS[k].fits({ hours, wet, far })), way = (k) => { const l = ways.filter((q) => !out.includes(q)); if (l.length) out.push(pick(l, (q) => WAYS[q].weight?.({ wet, hours }) ?? 1, luck(day, k))); };
  way(3); if (out.length < 3) place(4); for (let k = 5; out.length < 3 && k < 9; k++) way(k);
  return out.slice(0, 3);
}

/** What a goal says, by its id; null: there is no such thing any more. */
export function goalOf(id, { events, places, day = 0 }) {
  const i = id.indexOf('/'), kind = id.slice(0, i), name = id.slice(i + 1);
  if (i < 0) return WAYS[id] ? { id, kind: 'way', text: WAYS[id].text, hint: WAYS[id].hint } : null;
  if (kind === 'event') { const e = events.find((q) => q.id === name), l = e && spans(e, day); return e && !e.usual ? { id, kind, text: `Be there: ${e.title}`, hint: l.length ? l.map(([a, b]) => `${clockOf(a)} to ${clockOf(b)}`).join(' and ') : '', x: e.at.x, z: e.at.z } : null; }
  const p = places.find((q) => q.id === name); return p && kind === 'place' ? { id, kind, text: `Go and see: ${p.name.replace(/^The /, 'the ')}`, hint: p.hours ? `${p.hint} From ${clockOf(p.hours[0])}.` : p.hint, x: p.x, z: p.z } : null;
}

const [WAIT, X, Z, STOP, FROM, AMOUNT] = Array.from({ length: 6 }, (_, i) => i), SIZE = AMOUNT + 3; // (from AMOUNT on: one for each of the three, late in the day two of them are ways)

export function createToday({ passport, clock, systems = {}, storage } = {}) {
  let store = null; try { store = storage === undefined ? globalThis.localStorage ?? null : storage; } catch { /* forbidden */ }
  const { events, places } = passport, S = new Float64Array(SIZE), told = new Set(); S[X] = S[Z] = NaN; S[STOP] = -1;
  let day = NaN, ids = [], done = [], list = [], open = 0;
  const save = () => { try { store?.setItem(KEY, JSON.stringify({ v: VERSION, day, ids, done })); } catch { /* full or forbidden */ } };
  const show = () => { list = ids.map((id, i) => ({ ...goalOf(id, { events, places, day }), what: (id.startsWith('event/') ? events : places).find((q) => id.endsWith(`/${q.id}`)) ?? null, done: done[i], part: done[i] ? 1 : 0 })); open = done.filter((d) => !d).length; };
  { // the same day again after the page was loaded anew: the same three
    try { const v = JSON.parse(store?.getItem(KEY) ?? 'null'); if (v?.v === VERSION && Number.isFinite(v.day) && Array.isArray(v.ids) && v.ids.length === 3 && v.ids.every((i) => typeof i === 'string' && goalOf(i, { events, places, day: v.day }))) { day = v.day; ids = v.ids; done = ids.map((_, i) => v.done?.[i] === true); show(); } } catch { /* a new day then */ }
  }
  const weekday = () => DAYS[(((Number.isFinite(day) ? day : clock.day ?? 0) % 7) + 7) % 7];
  function begin(ctx) {
    const p = ctx.player.position; day = clock.day; S.fill(0, AMOUNT); S[STOP] = -1;
    ids = goalsFor({ day, hours: clock.hours, wet: ctx.weather?.wet ?? 0, x: p.x, z: p.z, events, places, has: passport.has, last: ids }); done = ids.map(() => false); show(); save();
  }
  function finish(i) {
    done[i] = true; list[i].done = true; list[i].part = 1; open--; save();
    for (const fn of [...told]) try { fn({ goal: list[i], left: open }); } catch (e) { console.error('today:', e); }
    if (!open) passport.add('day', weekday().id);
  }
  passport.on((w) => { if (w === null) { day = NaN; ids = []; done = []; list = []; open = 0; try { store?.removeItem(KEY); } catch { /* forbidden */ } } });

  return {
    get goals() { return list; }, get ticket() { return weekday().id; }, get whole() { return ids.length > 0 && !open; }, get day() { return day; },
    on(fn) { told.add(fn); return () => told.delete(fn); },
    board: () => board(events, clock.hours, clock.day ?? 0),
    update(dt, ctx) {
      if ((S[WAIT] -= dt) > 0) return; const p = ctx.player; if (!p) return; S[WAIT] = LOOK_EVERY;
      if (day !== clock.day) begin(ctx); if (!open) return;
      const { x, y, z } = p.position, I = systems.interiors, inside = I?.inside ?? null, ride = systems.ride, hours = clock.hours, dx = x - S[X], dz = z - S[Z], d = Math.sqrt(dx * dx + dz * dz), leapt = !(d < 12); S[X] = x; S[Z] = z;
      const foot = !p.rideState && !p.flying && !ride?.on, ref = inside ? inside.ref : '', room = inside ? I.room.name : '';
      for (let i = 0; i < ids.length; i++) {
        if (done[i]) continue; const g = list[i], id = g.id;
        if (g.kind === 'way') {
          const need = WAYS[id].need;
          if (id === 'walk' || id === 'lamps') { if (!foot) { if (id === 'walk') S[AMOUNT + i] = 0; } else if (!leapt && !inside && (id === 'walk' || (ctx.weather?.wet ?? 0) >= WET)) S[AMOUNT + i] += d; }
          else if (id === 'bike') { if (p.riding && !leapt) S[AMOUNT + i] += d; }
          else if (id === 'tram') { const s = ride?.on ? ride.place.stop : -2; if (s === -2) { S[STOP] = -1; } else if (s >= 0) { if (S[STOP] >= 0 && s !== S[STOP]) S[AMOUNT + i]++; S[STOP] = s; } }
          else if (id === 'high') { if (inside && I.room.y > 0 && floorOver(inside, I.room) >= FLOOR) S[AMOUNT + i] = 1; }
          else if (id === 'bridge') { if (!p.flying && !inside && !leapt && x > DECK.x[0] && x < DECK.x[1] && y > DECK.y) { const end = z > DECK.south ? 1 : z < DECK.north ? -1 : 0; if (end) { if (S[FROM] === -end) S[AMOUNT + i] = 1; S[FROM] = end; } } else S[FROM] = 0; }
          g.part = Math.min(1, S[AMOUNT + i] / need); if (S[AMOUNT + i] >= need) finish(i);
        } else if (p.flying) continue; // (from the air is not having been there)
        else if (g.kind === 'event') { const e = g.what; if (e.open(hours, clock.day) && (e.inside ? e.inside === ref : !inside && (x - e.at.x) ** 2 + (z - e.at.z) ** 2 < (e.at.r + AT_EVENT) ** 2)) finish(i); }
        else { if (isAt(g.what, x, y, z, p.cameraYaw, p.cameraPitch, hours, ref, room)) finish(i); }
      }
    },
  };
}
/** Floors over the street: the building's own numbers, where the ground floor is 0. */
const floorOver = (inside, room) => inside.data.floors?.[room.floor]?.k ?? room.floor;
