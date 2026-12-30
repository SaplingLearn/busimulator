// The campus passport: what the player has collected, kept in the browser. Four kinds of things:
//   'place'   a stamp for having been somewhere (src/passport-places.js; given here, by findPlace())
//   'gift'    a flyer, sticker, button ... somebody gave him: '<kind>/<id>', from src/happenings/pocket.js
//   'event'   the first time he stood at something that was going on (src/happenings/all.js; given here)
//   'errand'  a job that is done (src/errands/)
//   'encounter'  something that happened to him (src/encounters/); kept, and so far shown nowhere
// An errand that he was asked for and has not finished is a 'met' one: met('errand', id) shows it in the book as open.
//
//   const passport = createPassport({ clock })
//   passport.add(kind, id) -> true when it is new        .has(kind, id)   .count(kind)   .on(fn) -> off()
//   passport.met(kind, id), .isMet(kind, id)              .when(kind, id) -> { day, hours } of the game's clock, or null
//   passport.update(dt, ctx, interiors)                   every picture; looks round four times a second
//   passport.clear()                                      starts over
// fn is told ({ kind, id }) of what is new, and (null) when everything is gone.
//
// One entry in localStorage, { v, got: { place: { id: [day, hours] } ... }, met }. A missing or broken one starts empty and a
// full or forbidden store is no reason to stop: the book then lasts as long as the page.
// No page and no three.js here: tools/test_passport.mjs. The book itself is src/passport-book.js.
import { PLACES } from './passport-places.js';

export const KEY = 'busimulator.passport', VERSION = 1, OLD_POCKET = 'busimulator.pocket';
export const KINDS = ['place', 'gift', 'event', 'errand', 'encounter'];
const LOOK_EVERY = 0.25;  // s between two looks round
const AT_EVENT = 1.5;     // m outside of an event's circle that still counts as being there
const LONGEST = 80;       // letters of an id

/** What the book calls its owner, by the number of stamps. */
export const TITLES = [
  [0, 'Just got off the train'], [1, 'Has left the platform'], [5, 'Walks with a purpose'], [10, 'Gets asked for directions'],
  [16, 'Gives the right ones'], [22, 'Knows a shortcut'], [28, 'Owns comfortable shoes'], [32, 'Could draw the map'],
];
export const titleOf = (stamps) => { let t = TITLES[0][1]; for (const [n, name] of TITLES) if (stamps >= n) t = name; return t; };
/** The next title and how many stamps it still takes, or null. */
export const nextTitle = (stamps) => { const n = TITLES.find(([k]) => k > stamps); return n ? { name: n[1], more: n[0] - stamps } : null; };

/** Is a time of day within [from, to)? Over midnight too: [20, 4]. */
export const within = (hours, h) => !h || (h[0] < h[1] ? hours >= h[0] && hours < h[1] : hours >= h[0] || hours < h[1]);

const good = (s) => typeof s === 'string' && s.length > 0 && s.length <= LONGEST;
const num = (v) => (Number.isFinite(v) ? v : 0);

function read(store, text) {
  const got = new Map(KINDS.map((k) => [k, new Map()])), met = new Set();
  let old = false;
  try {
    const v = JSON.parse(text ?? 'null');
    if (v && v.v === VERSION && v.got && typeof v.got === 'object') {
      for (const k of KINDS) if (v.got[k] && typeof v.got[k] === 'object' && !Array.isArray(v.got[k])) for (const [id, w] of Object.entries(v.got[k])) if (good(id)) got.get(k).set(id, { day: num(w?.[0]), hours: num(w?.[1]) });
      if (Array.isArray(v.met)) for (const m of v.met) if (good(m)) met.add(m);
    }
  } catch { /* starts empty */ }
  try { // what was given before there was a book
    const v = JSON.parse(store?.getItem(OLD_POCKET) ?? 'null');
    if (v && typeof v === 'object') for (const [kind, l] of Object.entries(v)) if (Array.isArray(l)) for (const id of l) if (good(id) && !got.get('gift').has(`${kind}/${id}`)) { got.get('gift').set(`${kind}/${id}`, { day: 0, hours: 0 }); old = true; }
  } catch { /* nothing then */ }
  return { got, met, old };
}

/**
 * storage: something like localStorage; null: none; left out: the browser's.
 * events: the list of src/happenings/all.js (given by the caller: this file is read where nothing is drawn).
 */
export function createPassport({ storage, clock = null, places = PLACES, events = [] } = {}) {
  let store = null;
  try { store = storage === undefined ? globalThis.localStorage ?? null : storage; } catch { /* forbidden */ }
  let text = null;
  try { text = store?.getItem(KEY) ?? null; } catch { /* forbidden */ }
  const { got, met, old } = read(store, text), told = new Set();
  /** Another tab of the game may have written since: what it has got is kept, and known here from now on. */
  const join = () => {
    try {
      const there = read(null, store?.getItem(KEY) ?? null);
      for (const k of KINDS) for (const [id, w] of there.got.get(k)) if (!got.get(k).has(id)) { got.get(k).set(id, w); met.delete(`${k}/${id}`); }
      for (const m of there.met) { const i = m.indexOf('/'); if (!got.get(m.slice(0, i))?.has(m.slice(i + 1))) met.add(m); }
    } catch { /* forbidden */ }
  };
  const save = (over = false) => {
    if (!over) join();
    try { store?.setItem(KEY, JSON.stringify({ v: VERSION, got: Object.fromEntries(KINDS.map((k) => [k, Object.fromEntries([...got.get(k)].map(([id, w]) => [id, [w.day, Math.round(w.hours * 100) / 100]]))])), met: [...met] })); return true; } catch { return false; }
  };
  if (old && save()) try { store.removeItem(OLD_POCKET); } catch { /* then again next time */ }
  const tell = (what) => { for (const fn of [...told]) try { fn(what); } catch (e) { console.error('passport:', e); } };

  const api = {
    add(kind, id) {
      const l = got.get(kind);
      if (!l || !good(id) || l.has(id)) return false;
      l.set(id, { day: num(clock?.day), hours: num(clock?.hours) });
      met.delete(`${kind}/${id}`);
      save(); tell({ kind, id });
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
    clear() { for (const l of got.values()) l.clear(); met.clear(); save(true); tell(null); },
    places, events,
    update(dt, ctx, interiors = null) {
      if ((wait[0] -= dt) > 0) return;
      wait[0] = LOOK_EVERY;
      const p = ctx.player; if (!p || p.flying) return; // (from the air is not having been there)
      const x = p.position.x, y = p.position.y, z = p.position.z, hours = ctx.clock.hours, inside = interiors?.inside ?? null;
      const ref = inside ? inside.ref : '', room = inside ? interiors.room.name : '';
      for (let i = 0; i < places.length; i++) {
        const q = places[i], dx = spots[i * 3] - x, dz = spots[i * 3 + 1] - z;
        if ((q.inside ? inside : dx * dx + dz * dz <= spots[i * 3 + 2]) && !api.has('place', q.id) && isAt(q, x, y, z, p.cameraYaw, p.cameraPitch, hours, ref, room)) api.add('place', q.id);
      }
      if (inside) return;
      for (let i = 0; i < events.length; i++) {
        const e = events[i], dx = stands[i * 3] - x, dz = stands[i * 3 + 1] - z;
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
