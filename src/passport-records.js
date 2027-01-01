// Nine records against oneself: no marks, nobody else's numbers. Kept in the browser, in an entry of their own.
//
//   const records = createRecords({ clock, systems })      records.update(dt, ctx) every picture; looks round four times a second
//   records.list() -> [{ id, name, value, note, day }]      value: in words, '' while there is none; day: of the game, when it was
//   records.best(id) -> the number, or 0                    records.clear()
//   records.take(id, value)                                 from who counts it alone; the better one is kept (the shots: src/arena/shoot-view.js; the 400 metres: src/row-boat.js)
//
// Nothing is allocated from look to look. No page and no three.js: tools/test_records.mjs.
import { PLACES } from './passport-places.js';
import { DRIVABLE } from './car-models.js';

export const KEY = 'busimulator.records', VERSION = 1;
const km = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`), clockOf = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
/** low: less is better. note: once there is one; hint: until then. */
export const RECORDS = [
  { id: 'walk', name: 'Longest walk without a ride', say: km, note: 'Your shoes know.', hint: 'It counts from now.' },
  { id: 'avenue', name: 'Kenmore to Packard\'s Corner', say: clockOf, low: true, note: 'With all the lights.', hint: 'Start on the square. Do not get off.' },
  { id: 'speed', name: 'Fastest on two wheels', say: (v) => `${Math.round(v * 3.6)} km/h`, note: 'Downhill counts.', hint: 'Shift helps.' },
  { id: 'stops', name: 'Trolley stops in one go', say: (n) => `${n}`, note: 'Nobody asked for a ticket.', hint: 'Get on, and stay on.' },
  { id: 'floor', name: 'Highest floor', say: (n) => `${n}`, note: 'By lift, it still counts.', hint: 'Any stair will do for a start.' },
  { id: 'height', name: 'Highest flight', say: km, note: 'It was cold up there.', hint: 'You would have to leave the ground.' },
  { id: 'models', name: 'Car models driven', say: (set) => `${DRIVABLE.filter((_, i) => set & (1 << i)).length} of ${DRIVABLE.length}`, note: 'Each has a horn of its own.', hint: 'F beside a parked one.' }, // (the number kept: a bit for each of DRIVABLE)
  { id: 'shots', name: 'Best of five', say: (n) => `${n} of 5`, note: 'The goalkeeper wants another go.', hint: 'The ice in the arena is open, but not on a game night.' }, // (new ones at the end: update() counts them)
  { id: 'course', name: '400 metres in a rowing boat', say: clockOf, low: true, told: true, note: 'You never saw the finish coming.', hint: 'Get into a boat at a landing on the river. The flags mark the way.' }, // told: somebody else counts it, although less is better
];
const LOOK_EVERY = 0.25, SAVE_EVERY = 10;                       // s
const KENMORE = { x: 1064, z: 150, r: 75 }, BEND = PLACES.find((p) => p.id === 'bend');
const LEAST = { walk: 100, speed: 2, stops: 1, floor: 1, height: 3, shots: 1, course: 60 }; // less than that is none
const [WAIT, X, Z, WALKED, TIME, STOPS, STOP, DIRTY, SAVED, SIZE] = Array.from({ length: 10 }, (_, i) => i);

export function createRecords({ clock, systems = {}, storage } = {}) {
  let store = null; try { store = storage === undefined ? globalThis.localStorage ?? null : storage; } catch { /* forbidden */ }
  const S = new Float64Array(SIZE), at = Object.fromEntries(RECORDS.map((r, i) => [r.id, i])), best = new Float64Array(RECORDS.length), when = new Float64Array(RECORDS.length); S[X] = S[Z] = NaN; S[TIME] = -1; S[STOP] = -1;
  try { const v = JSON.parse(store?.getItem(KEY) ?? 'null'); if (v?.v === VERSION && v.best && typeof v.best === 'object') for (const r of RECORDS) { const q = v.best[r.id]; if (Array.isArray(q) && Number.isFinite(q[0]) && q[0] > 0) { best[at[r.id]] = q[0]; when[at[r.id]] = Number.isFinite(q[1]) ? q[1] : 0; } } } catch { /* starts empty */ }
  const save = () => { S[DIRTY] = 0; S[SAVED] = 0; try { store?.setItem(KEY, JSON.stringify({ v: VERSION, best: Object.fromEntries(RECORDS.filter((r) => best[at[r.id]] > 0).map((r) => [r.id, [Math.round(best[at[r.id]] * 100) / 100, when[at[r.id]]]])) })); } catch { /* full or forbidden */ } };
  const more = (i, v, least) => { if (v > best[i] && v >= least) { best[i] = v; when[i] = clock.day ?? 0; S[DIRTY] = 1; } };

  return {
    best: (id) => best[at[id]] ?? 0,
    list: () => RECORDS.map((r, i) => ({ id: r.id, name: r.name, value: best[i] > 0 ? r.say(best[i]) : '', note: best[i] > 0 ? r.note : r.hint, day: best[i] > 0 ? when[i] : null })),
    clear() { best.fill(0); when.fill(0); S.fill(0); S[X] = S[Z] = NaN; S[TIME] = S[STOP] = -1; try { store?.removeItem(KEY); } catch { /* forbidden */ } },
    save,
    take(id, value) { const i = at[id], r = RECORDS[i]; if (!r || (r.low && !r.told)) return; if (!r.low) more(i, value, LEAST[id]); else if (value >= LEAST[id] && (!best[i] || value < best[i])) { best[i] = value; when[i] = clock.day ?? 0; S[DIRTY] = 1; } if (S[DIRTY]) save(); },
    update(dt, ctx) {
      if ((S[WAIT] -= dt) > 0) return; const p = ctx.player; if (!p) return; const gone = LOOK_EVERY - S[WAIT]; S[WAIT] = LOOK_EVERY;
      const { x, y, z } = p.position, I = systems.interiors, ride = systems.ride, dx = x - S[X], dz = z - S[Z], d = Math.sqrt(dx * dx + dz * dz), leapt = !(d < 12); S[X] = x; S[Z] = z;
      if (p.rideState || p.flying || ride?.on || leapt) S[WALKED] = 0; else { S[WALKED] += d; more(0, S[WALKED], LEAST.walk); }
      // along the avenue: the clock runs from the square on, as long as he stays on the bike
      if (!p.riding || leapt) S[TIME] = -1;
      else {
        const kx = x - KENMORE.x, kz = z - KENMORE.z, bx = x - BEND.x, bz = z - BEND.z; if (kx * kx + kz * kz < KENMORE.r * KENMORE.r) S[TIME] = 0; else if (S[TIME] >= 0) S[TIME] += gone;
        if (S[TIME] > 0 && bx * bx + bz * bz < BEND.r * BEND.r) { if (!best[1] || S[TIME] < best[1]) { best[1] = S[TIME]; when[1] = clock.day ?? 0; S[DIRTY] = 1; } S[TIME] = -1; }
        more(2, p.speed, LEAST.speed);
      }
      if (ride?.on) { const s = ride.place.stop; if (s >= 0) { if (S[STOP] >= 0 && s !== S[STOP]) S[STOPS]++; S[STOP] = s; } more(3, S[STOPS], LEAST.stops); } else { S[STOPS] = 0; S[STOP] = -1; }
      if (I?.inside) more(4, I.inside.data.floors?.[I.room.floor]?.k ?? 0, LEAST.floor);
      if (p.flying) more(5, y, LEAST.height);
      if (p.car?.model) more(6, best[6] | (1 << DRIVABLE.indexOf(p.car.model.body)), 1);
      if ((S[SAVED] += gone) > SAVE_EVERY && S[DIRTY]) save();
    },
  };
}
