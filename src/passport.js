// The campus passport: what the player has collected, kept in the browser. Every thing counts one mark, and marks take him along
// a line of eight stops (TITLES), each of which gives something (src/wardrobe.js). The kinds:
//   'place'   a stamp for having been somewhere (src/passport-places.js; given here, by findPlace())
//   'gift'    a flyer, sticker, button ... somebody gave him: '<kind>/<id>', from src/happenings/pocket.js
//   'event'   the first time he stood at something that was going on (src/happenings/all.js; given here)
//   'errand'  a job that is done (src/errands/)
//   'encounter'  something that happened to him (src/encounters/)
//   'first'   something he has done once (src/passport-firsts.js)
//   'secret', 'day'   for what is still to come: secret places, and a ticket for each day of the week
// An errand that he was asked for and has not finished is a 'met' one: met('errand', id) shows it in the book as open.
//
//   const passport = createPassport({ clock })
//   passport.add(kind, id) -> true when it is new        .has(kind, id)   .count(kind)   .on(fn) -> off()
//   passport.met(kind, id), .isMet(kind, id)              .when(kind, id) -> { day, hours } of the game's clock, or null
//   passport.update(dt, ctx, interiors)                   every picture; looks round four times a second
//   passport.marks(), .total(kind?)                       how many marks he has, and how many there are
//   passport.stop, .title, .next -> { name, more } or null where on the line he is; he never goes back
//   passport.whole(stretch), .districts()                 is every stamp of a stretch there? which stretches are whole
//   passport.clear()                                      starts over
// fn is told ({ kind, id }) of what is new, then ({ kind: 'district', id }) and ({ kind: 'stop', id }) when that was the mark
// that did it, and (null) when everything is gone. Only what is in the lists (`places`, `events`, `known`) counts a mark.
//
// One entry in localStorage, { v, got: { place: { id: [day, hours] } ... }, met, stop }. A missing or broken one starts empty and a
// full or forbidden store is no reason to stop: the book then lasts as long as the page.
// The first version had an entry of its own (OLD_KEY), and titles for stamps alone. It is read at every start and never written:
// a tab that still runs the old game goes on with it and spoils nothing here. Who had a higher title from it keeps that.
// No page and no three.js here: tools/test_passport.mjs. The book itself is src/passport-book.js.
import { PLACES } from './passport-places.js';

export const KEY = 'busimulator.progress', VERSION = 2, OLD_KEY = 'busimulator.passport', OLD_POCKET = 'busimulator.pocket';
export const KINDS = ['place', 'gift', 'event', 'errand', 'encounter', 'first', 'secret', 'day'];
const LOOK_EVERY = 0.25;  // s between two looks round
const AT_EVENT = 1.5;     // m outside of an event's circle that still counts as being there
const LONGEST = 80;       // letters of an id

/** The line: from how many marks on, and what the book calls its owner there. The last stop leaves about a quarter of all marks over. */
export const TITLES = [
  [0, 'Just got off the train'], [3, 'Has left the platform'], [10, 'Walks with a purpose'], [20, 'Gets asked for directions'],
  [34, 'Gives the right ones'], [50, 'Knows a shortcut'], [72, 'Owns comfortable shoes'], [100, 'Could draw the map'],
];
const OLD_TITLES = [0, 1, 5, 10, 16, 22, 28, 32]; // the same titles in the first version: from how many stamps on
const stopAt = (line, n) => { let i = 0; while (i + 1 < line.length && n >= line[i + 1]) i++; return i; };
const LINE = TITLES.map(([n]) => n);
/** The stop that so many marks take him to: 0 .. 7. */
export const stopOf = (marks) => stopAt(LINE, marks);

/** Is a time of day within [from, to)? Over midnight too: [20, 4]. */
export const within = (hours, h) => !h || (h[0] < h[1] ? hours >= h[0] && hours < h[1] : hours >= h[0] || hours < h[1]);

const good = (s) => typeof s === 'string' && s.length > 0 && s.length <= LONGEST;
const num = (v) => (Number.isFinite(v) ? v : 0);

/** What a text of the store holds, of the version it should be of; anything else is empty. */
function read(text, version = VERSION) {
  const got = new Map(KINDS.map((k) => [k, new Map()])), met = new Set(); let stop = 0;
  try {
    const v = JSON.parse(text ?? 'null');
    if (v && v.v === version && v.got && typeof v.got === 'object') {
      for (const k of KINDS) if (v.got[k] && typeof v.got[k] === 'object' && !Array.isArray(v.got[k])) for (const [id, w] of Object.entries(v.got[k])) if (good(id)) got.get(k).set(id, { day: num(w?.[0]), hours: num(w?.[1]) });
      if (Array.isArray(v.met)) for (const m of v.met) if (good(m)) met.add(m);
      if (version === VERSION) stop = Math.max(0, Math.min(TITLES.length - 1, num(v.stop) | 0));
    }
  } catch { /* starts empty */ }
  return { got, met, stop };
}
/** What was given before there was a book: '<kind>/<id>', ... */
function pocket(store) {
  const l = [];
  try { const v = JSON.parse(store?.getItem(OLD_POCKET) ?? 'null'); if (v && typeof v === 'object') for (const [kind, ids] of Object.entries(v)) if (Array.isArray(ids)) for (const id of ids) if (good(id)) l.push(`${kind}/${id}`); } catch { /* nothing then */ }
  return l;
}

/**
 * storage: something like localStorage; null: none; left out: the browser's.
 * events: the list of src/happenings/all.js (given by the caller: this file is read where nothing is drawn).
 * known: { gift: [id, ...], errand, encounter, first ... }: what there is of the other kinds. Without a list of it all of a kind counts.
 */
export function createPassport({ storage, clock = null, places = PLACES, events = [], known = {} } = {}) {
  let store = null;
  try { store = storage === undefined ? globalThis.localStorage ?? null : storage; } catch { /* forbidden */ }
  const take = (key) => { try { return store?.getItem(key) ?? null; } catch { return null; } };
  const lists = new Map(Object.entries({ ...known, place: places.map((p) => p.id), event: events.map((e) => e.id) }).map(([k, ids]) => [k, new Set(ids)]));
  const { got, met, stop } = read(take(KEY)), told = new Set();
  const countOf = (kind, l = got.get(kind)) => { const ids = lists.get(kind); if (!l) return 0; if (!ids) return l.size; let n = 0; for (const id of l.keys()) if (ids.has(id)) n++; return n; };
  const marks = () => { let n = 0; for (const k of KINDS) n += countOf(k); return n; };
  let far = stop; // the farthest stop he has been at
  /** What another tab, or the game before this one, has written: all of it is kept, and known here from now on. */
  const join = (there) => {
    for (const k of KINDS) for (const [id, w] of there.got.get(k)) if (!got.get(k).has(id)) { got.get(k).set(id, w); met.delete(`${k}/${id}`); }
    for (const m of there.met) { const i = m.indexOf('/'); if (!got.get(m.slice(0, i))?.has(m.slice(i + 1))) met.add(m); }
    far = Math.max(far, there.stop);
  };
  const save = (over = false) => {
    if (!over) join(read(take(KEY)));
    try { store?.setItem(KEY, JSON.stringify({ v: VERSION, got: Object.fromEntries(KINDS.map((k) => [k, Object.fromEntries([...got.get(k)].map(([id, w]) => [id, [w.day, Math.round(w.hours * 100) / 100]]))])), met: [...met], stop: far })); return true; } catch { return false; }
  };
  { // the first version, and the pocket before it
    const old = read(take(OLD_KEY), 1), given = pocket(store); old.stop = stopAt(OLD_TITLES, countOf('place', old.got.get('place')));
    for (const id of given) if (!old.got.get('gift').has(id)) old.got.get('gift').set(id, { day: 0, hours: 0 });
    const was = marks(), before = far; join(old); far = Math.max(far, stopOf(marks()));
    if ((marks() > was || far > before) && save() && given.length) try { store.removeItem(OLD_POCKET); } catch { /* then again next time */ }
  }
  const whole = (stretch) => { let n = 0; for (const p of places) if (p.stretch === stretch) { if (!got.get('place').has(p.id)) return false; n++; } return n > 0; };
  const tell = (what) => { for (const fn of [...told]) try { fn(what); } catch (e) { console.error('passport:', e); } };

  const api = {
    add(kind, id) {
      const l = got.get(kind);
      if (!l || !good(id) || l.has(id)) return false;
      l.set(id, { day: num(clock?.day), hours: num(clock?.hours) });
      met.delete(`${kind}/${id}`);
      const n = stopOf(marks()), on = n > far; if (on) far = n;
      save(); tell({ kind, id });
      if (kind === 'place') { const s = places.find((p) => p.id === id)?.stretch; if (s && whole(s)) tell({ kind: 'district', id: s }); }
      if (on) tell({ kind: 'stop', id: String(n) });
      return true;
    },
    has: (kind, id) => !!got.get(kind)?.has(id),
    count: (kind) => got.get(kind)?.size ?? 0,
    when: (kind, id) => got.get(kind)?.get(id) ?? null,
    list: (kind) => [...(got.get(kind)?.keys() ?? [])],
    /** He knows of it now, and it is not done: an errand he was asked for. */
    met(kind, id) { const k = `${kind}/${id}`; if (!got.has(kind) || !good(k) || met.has(k) || got.get(kind).has(id)) return false; met.add(k); save(); return true; },
    isMet: (kind, id) => met.has(`${kind}/${id}`),
    on(fn) { told.add(fn); return () => told.delete(fn); },
    marks, total: (kind) => (kind ? lists.get(kind)?.size ?? 0 : KINDS.reduce((n, k) => n + (lists.get(k)?.size ?? 0), 0)), counted: (kind) => countOf(kind),
    get stop() { return far; }, get title() { return TITLES[far][1]; },
    get next() { const n = TITLES[far + 1]; return n ? { name: n[1], more: Math.max(1, n[0] - marks()) } : null; },
    whole, districts: () => [...new Set(places.map((p) => p.stretch))].filter(whole),
    clear() { for (const l of got.values()) l.clear(); met.clear(); far = 0; save(true); try { store?.removeItem(OLD_KEY); store?.removeItem(OLD_POCKET); } catch { /* forbidden */ } tell(null); },
    places, events,
    update(dt, ctx, interiors = null) {
      if ((wait[0] -= dt) > 0) return;
      wait[0] = LOOK_EVERY;
      const p = ctx.player; if (!p || p.flying || p.car?.aloft) return; // (from the air is not having been there)
      const x = p.position.x, y = p.position.y, z = p.position.z, hours = ctx.clock.hours, inside = interiors?.inside ?? null;
      const ref = inside ? inside.ref : '', room = inside ? interiors.room.name : '';
      for (let i = 0; i < places.length; i++) {
        const q = places[i], dx = spots[i * 3] - x, dz = spots[i * 3 + 1] - z;
        if ((q.inside ? inside : dx * dx + dz * dz <= spots[i * 3 + 2]) && !api.has('place', q.id) && isAt(q, x, y, z, p.cameraYaw, p.cameraPitch, hours, ref, room)) api.add('place', q.id);
      }
      for (let i = 0; i < events.length; i++) {
        const e = events[i]; if (e.inside ? e.inside !== ref : inside) continue; // (one that is in a building: anywhere in it)
        if (e.inside) { if (!api.has('event', e.id) && e.open(hours, ctx.clock.day ?? 0)) api.add('event', e.id); continue; }
        const dx = stands[i * 3] - x, dz = stands[i * 3 + 1] - z;
        if (dx * dx + dz * dz < stands[i * 3 + 2] && !api.has('event', e.id) && e.open(hours, ctx.clock.day ?? 0)) api.add('event', e.id);
      }
    },
  };
  // x, z and the square of the radius of each: read out of objects of many shapes, every number would be a new object
  const spots = Float64Array.from(places.flatMap((p) => [p.x, p.z, p.r * p.r])), stands = Float64Array.from(events.flatMap(({ at }) => [at.x, at.z, (at.r + AT_EVENT) ** 2]));
  const wait = new Float64Array(1); // (a number kept in a closure is a new object at every change)
  return api;
}

/**
 * Is whoever stands at x, y, z and looks along `yaw`, `pitch` radians down (cameraYaw, cameraPitch of src/player.js) at this place, as it wants to be visited? Nothing is allocated.
 * ref, room: the building and the room he is in, '' outdoors.
 */
export function isAt(p, x, y, z, yaw, pitch, hours, ref = '', room = '') {
  if (p.inside) return ref === p.inside && (!p.rooms || p.rooms.includes(room)) && within(hours, p.hours);
  if (ref) return false;
  const dx = p.x - x, dz = p.z - z;
  if (dx * dx + dz * dz > p.r * p.r) return false;
  if (p.y && (y < p.y[0] || y > p.y[1])) return false;
  if (!within(hours, p.hours)) return false;
  if (p.look) { // turned towards something: the way of the view against the way there
    const lx = p.look[0] - x, ly = p.look[1] - y - EYE, lz = p.look[2] - z, d = Math.sqrt(lx * lx + ly * ly + lz * lz), c = Math.cos(pitch);
    if (d > 0.01 && (-Math.sin(yaw) * c * lx - Math.sin(pitch) * ly - Math.cos(yaw) * c * lz) / d < TOWARDS) return false;
  }
  return true;
}
const TOWARDS = Math.cos((27 * Math.PI) / 180), EYE = 1.7; // the picture is 60 degrees high
