// Six secrets of the campus: one line of hint each, no place on the map, one mark each (kind 'secret' of src/passport.js).
//
//   const secrets = createSecrets({ passport, systems })      systems of src/main.js: ride, interiors
//   secrets.update(dt, ctx)                                    every picture; looks round four times a second
//
// 'last' comes from src/tram-ride.js, which knows when it puts somebody out. Nothing is allocated from look to look.
// Tests: tools/test_records.mjs (the edges), tools/test_firsts.mjs (each found with the game's own keys).
import { ARENA, gameDay } from './arena/schedule.js';
import { SEAL } from './marsh-plaza.js';

/** id: kept in the browser, never change one. hint: all that is said of it while it is missing; note: once it is found. */
export const SECRETS = [
  { id: 'bench', name: 'A bench with a view of nothing', hint: 'One bench near the student union looks at a wall. Look with it for a while.', note: 'Somebody planned this.' },
  { id: 'echo', name: 'The echo', hint: 'There is room under the bridge for a sound. Bring a bell.', note: 'It rang back.' },
  { id: 'seats', name: 'Six thousand empty seats', hint: 'The big hall at night, when nobody plays.', note: 'You clapped once. It took a while to stop.' },
  { id: 'loop', name: 'The long way round', hint: 'End where you began, on foot, without turning back.', note: 'You were not lost.' },
  { id: 'last', name: 'The last stop', hint: 'Stay on when everybody gets off.', note: 'The driver has seen it before.' },
  { id: 'seal', name: 'Not on the seal', hint: 'Cross the plaza before the chapel five times, and miss it five times.', note: 'You will graduate.' },
];

export const BENCH = { x: -129.1, z: -65.2, r: 1.9, look: [0.683, -0.73], still: 4 }; // where it stands, how near, where it looks, s
const UNDER = { x: [-315, -205], z: [-325, -165], y: 2 };                          // the BU Bridge, from below
const NIGHT = [22, 5], BOWL = /bowl/;
const PLAZA = 11, CROSSED = 5;                                                       // m round the seal; so many times over
export const LOOP = { every: 8, most: 500, least: 75, near: 9, area: 12000 };        // m between two marks of his way, so many are kept; so many lie between its ends at least (600 m); m; m² inside
const LOOK_EVERY = 0.25, TOWARDS = Math.cos(0.45);

const [WAIT, X, Z, STOOD, RINGS, CROSS, INX, INZ, IN, N, GONE, SIZE] = Array.from({ length: 12 }, (_, i) => i);

export function createSecrets({ passport, systems }) {
  const S = new Float64Array(SIZE), way = new Float64Array(LOOP.most * 2); S[X] = S[Z] = S[RINGS] = NaN; // way: a ring of the last marks of his way; N: how many there were
  const open = (id) => !passport.has('secret', id), give = (id) => passport.add('secret', id);
  /** Has he come round to where he was, with something inside the round? The way back on the same path has nothing in it. */
  function round(x, z) {
    const n = S[N], from = Math.max(0, n - LOOP.most);
    for (let k = n - 5; k >= from; k--) { // (the last ones are always near)
      const i = (k % LOOP.most) * 2, dx = way[i] - x, dz = way[i + 1] - z; if (dx * dx + dz * dz > LOOP.near * LOOP.near) continue;
      if (k > n - LOOP.least) return false; // round a small block, or once more round the track
      let a = 0, px = x, pz = z; for (let q = k; q < n; q++) { const j = (q % LOOP.most) * 2; a += px * way[j + 1] - way[j] * pz; px = way[j]; pz = way[j + 1]; } a += px * z - x * pz;
      return Math.abs(a) / 2 > LOOP.area;
    }
    return false;
  }

  return {
    update(dt, ctx) {
      if ((S[WAIT] -= dt) > 0) return; const p = ctx.player; if (!p) return; S[WAIT] = LOOK_EVERY;
      const { x, y, z } = p.position, inside = systems.interiors?.inside ?? null, clock = ctx.clock, dx = x - S[X], dz = z - S[Z], d2 = dx * dx + dz * dz, leapt = !(d2 < 144); S[X] = x; S[Z] = z;
      const foot = !p.rideState && !p.flying && !systems.ride?.on, out = foot && !inside;

      if (open('bench')) { const bx = x - BENCH.x, bz = z - BENCH.z, sees = -Math.sin(p.cameraYaw) * BENCH.look[0] - Math.cos(p.cameraYaw) * BENCH.look[1]; if (out && bx * bx + bz * bz < BENCH.r * BENCH.r && d2 < 0.0004 && sees > TOWARDS) { if ((S[STOOD] += LOOK_EVERY) >= BENCH.still) give('bench'); } else S[STOOD] = 0; }

      if (p.rings !== S[RINGS]) { // he has rung since the last look
        if (S[RINGS] === S[RINGS] && x > UNDER.x[0] && x < UNDER.x[1] && z > UNDER.z[0] && z < UNDER.z[1] && y < UNDER.y) { ctx.sound?.echo?.('bike_bell'); if (open('echo')) give('echo'); }
        S[RINGS] = p.rings ?? 0;
      }

      if (inside && inside.ref === ARENA && open('seats') && !gameDay(clock.day) && (clock.hours >= NIGHT[0] || clock.hours < NIGHT[1]) && BOWL.test(systems.interiors.room.name)) give('seats');

      // his way, a mark every few metres
      if (!foot || leapt) S[N] = 0;
      else if (open('loop')) { const n = S[N], j = (((n - 1) % LOOP.most) + LOOP.most) % LOOP.most * 2, ex = x - way[j], ez = z - way[j + 1]; if (!n || ex * ex + ez * ez > LOOP.every * LOOP.every) { if (n >= LOOP.least && !inside && round(x, z)) give('loop'); const i = (n % LOOP.most) * 2; way[i] = x; way[i + 1] = z; S[N] = n + 1; } }

      // over the plaza: in on one side, out on another, and the seal not touched between
      if (open('seal')) {
        const sx = x - SEAL.x, sz = z - SEAL.z, r2 = sx * sx + sz * sz;
        if (!out || leapt) S[IN] = 0;
        else if (r2 < SEAL.r * SEAL.r) { S[CROSS] = 0; S[IN] = 0; S[GONE] = 1; } // (once more from the beginning, and this time does not count)
        else if (r2 < PLAZA * PLAZA) { if (!S[IN] && !S[GONE]) { S[IN] = 1; S[INX] = sx; S[INZ] = sz; } }
        else { S[GONE] = 0; if (S[IN]) { S[IN] = 0; if (sx * S[INX] + sz * S[INZ] < 0 && ++S[CROSS] >= CROSSED) give('seal'); } }
      }
    },
    /** For the page: how far he is with the plaza. */
    get crossed() { return S[CROSS]; },
  };
}
