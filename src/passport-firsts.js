// What the player has done for the first time: one mark each in the campus passport (src/passport.js, kind 'first').
//
//   const firsts = createFirsts({ passport, systems })      systems of src/main.js: ride, interiors
//   firsts.update(dt, ctx)                                  every picture; looks round four times a second
//
// Nothing here is asked of the systems but what they show anyway. What takes a while (a lap, a crossing) is kept in `S` until it is
// done or broken off. Nothing is allocated from look to look. Plain data and arithmetic: tools/test_passport.mjs plays each.
import { ARENA, gameDay, goals } from './arena/schedule.js';
import { TRACK } from './sports-data.js';

/** id: kept in the browser, never change one. hint: while it is missing; note: once it is there. */
export const FIRSTS = [
  { id: 'bike', name: 'Rode a bike', hint: 'One stands at nearly every rack. E.', note: 'It is as they say. One does not forget it.' },
  { id: 'electric', name: 'Rode an electric one', hint: 'Some of the shared bikes hum.', note: 'You will never pedal uphill again.' },
  { id: 'car', name: 'Drove a car', hint: 'Whoever parked it will not mind. F.', note: 'Nobody asked for a licence.' },
  { id: 'parked', name: 'Brought it back', hint: 'Drive a car away, and park it where you found it.', note: 'Nobody will ever know.' },
  { id: 'seat', name: 'Got a seat', hint: 'Sit down in the trolley.', note: 'By the window, too.' },
  { id: 'lift', name: 'Took the lift', hint: 'Some houses are tall. Arrow keys, then E.', note: 'You looked at the numbers, like everybody.' },
  { id: 'top', name: 'Went all the way up', hint: 'To the last floor of a house with ten or more.', note: 'It is quiet up here.' },
  { id: 'bridge', name: 'Walked over the bridge', hint: 'From one bank to the other, on foot.', note: 'The wind was against you. It always is.' },
  { id: 'lap', name: 'Ran a lap', hint: 'Once round the outdoor track. Walking is allowed.', note: 'Nobody took your time.' },
  { id: 'goal', name: 'Saw a goal', hint: 'Be in the arena on a game night when one falls.', note: 'You stood up with everybody else.' },
  { id: 'sunrise', name: 'Was up for the sunrise', hint: 'Be outside when it comes up.', note: 'Up early, or up late. It does not ask.' },
  { id: 'air', name: 'Left the ground', hint: 'There is a way. It helps to know every district.', note: 'So that is what the roofs look like.' },
  { id: 'tumble', name: 'Fell over', hint: 'It happens to everybody. Mostly in front of others.', note: 'You were up again before anybody asked.' },
  { id: 'skittle', name: 'Bowled somebody over', hint: 'Watch where you run. Or do not.', note: 'They are fine. They said so themselves.' },
];

const LOOK_EVERY = 0.25, FAR = 100, DRIVEN = 200, AWAY = 30, BACK = 4; // s; m on a bike, m in a car, m from where it stood (to and fro in its bay is no drive), m from there again
const TALL = 10;                                              // a house with so many floors over the ground
const DECK = { x: [-315, -205], south: -165, north: -316, y: 3 }; // the bridge: its two ends, and the height above which it is the deck, not the path below
const SUN = [-0.035, 0.07];                                   // rad over the horizon
const GOAL = 0.12;                                            // h after a goal in which one has still seen it

const inRing = (r, x, z) => { let odd = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < r[i] + ((z - r[i + 1]) / (r[j + 1] - r[i + 1])) * (r[j] - r[i])) odd = !odd; return odd; };
const middle = (() => { let x = 0, z = 0; for (let i = 0; i < TRACK.inner.length; i += 2) { x += TRACK.inner[i]; z += TRACK.inner[i + 1]; } return [(2 * x) / TRACK.inner.length, (2 * z) / TRACK.inner.length]; })();
export const onTrack = (x, z) => inRing(TRACK.outer, x, z) && !inRing(TRACK.inner, x, z);

// one number each: until the next look; where he was then; m ridden, m driven; how far the car has been from where it stood, and where that is; where on the bridge he came from;
// round the track: where he was seen, how far round
const [WAIT, X, Z, RODE, DROVE, WENT, CX, CZ, FROM, ANGLE, ROUND, OFF, SIZE] = Array.from({ length: 13 }, (_, i) => i);

export function createFirsts({ passport, systems }) {
  const S = new Float64Array(SIZE); S[X] = S[Z] = S[ANGLE] = NaN;
  let top = 0, house = '', at = null, scored = [], evening = -1, driving = false;
  const give = (id) => passport.add('first', id), open = (id) => !passport.has('first', id);
  const over = (r) => at.data.floors?.[r.floor]?.k ?? r.floor; // (the building's own numbers: the ground floor is 0, whatever lies under it)
  const from2 = (x, z) => (x - S[CX]) * (x - S[CX]) + (z - S[CZ]) * (z - S[CZ]);
  const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;

  return {
    update(dt, ctx) {
      if ((S[WAIT] -= dt) > 0) return; const p = ctx.player; if (!p) return;
      S[WAIT] = LOOK_EVERY;
      const { x, y, z } = p.position, I = systems.interiors, inside = I?.inside ?? null, ride = systems.ride, clock = ctx.clock;
      const dx = x - S[X], dz = z - S[Z], d = Math.sqrt(dx * dx + dz * dz), leapt = !(d < 12); S[X] = x; S[Z] = z; // (put somewhere else: nothing goes on over that)
      const foot = !p.rideState && !p.flying && !ride?.on && !inside;

      if (p.flying) { if (open('air')) give('air'); }
      const F = ctx.falls; if (F) { if (F.fell && open('tumble')) give('tumble'); if (F.bowled && open('skittle')) give('skittle'); } // (src/falls.js counts)
      if (ride?.on && ride.seated && open('seat')) give('seat');

      // on a bike
      if (p.riding) { if (!leapt) S[RODE] += d; if (S[RODE] > FAR) { if (open('bike')) give('bike'); if (p.bikePace?.pace?.electric && open('electric')) give('electric'); } } else S[RODE] = 0;

      // at the wheel. Where it stood is where it is at the first look; it is parked when he gets out
      const car = !!p.car;
      if (car && !driving) { S[CX] = x; S[CZ] = z; S[DROVE] = S[WENT] = 0; } else if (car) { if (!leapt) S[DROVE] += d; S[WENT] = Math.max(S[WENT], from2(x, z)); if (S[DROVE] > DRIVEN && S[WENT] > AWAY * AWAY && open('car')) give('car'); }
      else if (driving && S[DROVE] > DRIVEN && S[WENT] > AWAY * AWAY && open('parked') && from2(x, z) < BACK * BACK) give('parked');
      driving = car;

      // in a house
      if (inside) {
        if (I.riding && open('lift')) give('lift');
        if (house !== inside.ref) { house = inside.ref; at = inside; top = 0; for (const r of inside.data.rooms) if (over(r) > top) top = over(r); }
        if (top >= TALL && over(I.room) === top && open('top')) give('top');
        if (house === ARENA && open('goal')) {
          if (evening !== clock.day) { evening = clock.day; scored = goals(evening); }
          if (gameDay(clock.day)) for (let i = 0; i < scored.length; i++) { const late = clock.hours - scored[i].hours; if (late >= 0 && late < GOAL) give('goal'); }
        }
      } else house = '';

      // over the bridge: from one end of the deck to the other without leaving it
      if (foot && !leapt && x > DECK.x[0] && x < DECK.x[1] && y > DECK.y) { const end = z > DECK.south ? 1 : z < DECK.north ? -1 : 0; if (end) { if (S[FROM] === -end && open('bridge')) give('bridge'); S[FROM] = end; } } else S[FROM] = 0;

      // round the track. Two seconds beside it are forgiven
      if (foot && !leapt && open('lap')) {
        if (onTrack(x, z)) { S[OFF] = 0; const a = Math.atan2(x - middle[0], z - middle[1]); if (S[ANGLE] === S[ANGLE]) S[ROUND] += wrap(a - S[ANGLE]); S[ANGLE] = a; if (Math.abs(S[ROUND]) > 6.2) give('lap'); }
        else if ((S[OFF] += LOOK_EVERY) > 2) { S[ROUND] = 0; S[ANGLE] = NaN; }
      } else { S[ROUND] = 0; S[ANGLE] = NaN; }

      if (!inside && clock.hours < 12 && clock.sunElevation > SUN[0] && clock.sunElevation < SUN[1] && open('sunrise')) give('sunrise');
    },
  };
}
