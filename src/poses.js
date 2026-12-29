// What a person can be doing, and how sitting down goes. Shared by the simulation (src/people-sim.js, also in the worker),
// the crowd (src/crowd.js) and the places people sit at (src/people-places.js). Nothing else in here: no three.js.

/** walk and run pick their gait from the speed; 'walk' at 0 m/s stands. The numbers go through the worker's frames. */
export const POSE = { stand: 0, walk: 1, run: 2, wait: 3, phone: 4, sit: 5, ride: 6, sitStep: 7,
  sitPhone: 8, sitLegs: 9, sitForward: 10, sitTable: 11, cross: 12, stretched: 13, knees: 14, lie: 15, talk: 16, arms: 17, call: 18,
  // for those who take part in something (src/happenings/)
  wave: 19, give: 20, cheer: 21, clap: 22, strum: 23, hold: 24, point: 25, horn: 26,
  // at tables, in lounges and behind counters (src/interiors-people.js); Look: at a table, Rest: leaning back; L, R: the head to that side
  sitType: 27, sitDrink: 28, sitTalk: 29, sitLap: 30, sitLookL: 31, sitLook: 32, sitLookR: 33, sitRestL: 34, sitRest: 35, sitRestR: 36, work: 37,
  // in the water: the origin lies on its surface (src/inside-gym.js)
  crawl: 38, backstroke: 39, poolEdge: 40 };

/** s, from standing to sitting, and back. The feet stay where they are: the body goes back on to the seat. */
/** Numbers a place in the list of src/seats.js: x, z, y, heading, kind, hotspot, walk node. */
export const SPOT_FIELDS = 7;
export const SIT_TIME = 1.1;
/** Seated poses: how far in front of the place its feet are, so where one stands before sitting down, m. */
export const FEET = []; // by pose number; none: not a seated pose
for (const p of ['sit', 'sitPhone', 'sitLegs', 'sitForward', 'sitTable']) FEET[POSE[p]] = 0.26;
/** Those of the insides: nobody is seen sitting down into them, so they have no clip of their own for that. */
export const FOUND = new Set(['sitType', 'sitDrink', 'sitTalk', 'sitLap', 'sitLookL', 'sitLook', 'sitLookR', 'sitRestL', 'sitRest', 'sitRestR']);
for (const p of FOUND) FEET[POSE[p]] = 0.26;
FEET[POSE.sitStep] = 0.5; for (const p of ['cross', 'stretched', 'knees', 'lie']) FEET[POSE[p]] = 0.24;
/** In the water: the body lies about its origin instead of standing on it. */
export const swims = (p) => p >= POSE.crawl && p <= POSE.poolEdge;
export const seated = (p) => FEET[p] !== undefined;
/** 0..1 of the way for 0..1 of the time. */
export const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
