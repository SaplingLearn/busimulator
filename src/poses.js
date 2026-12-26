// What a person can be doing, and how sitting down goes. Shared by the simulation (src/people-sim.js, also in the worker),
// the crowd (src/crowd.js) and the places people sit at (src/people-places.js). Nothing else in here: no three.js.

/** walk and run pick their gait from the speed; 'walk' at 0 m/s stands. The numbers go through the worker's frames. */
export const POSE = { stand: 0, walk: 1, run: 2, wait: 3, phone: 4, sit: 5, ride: 6, sitStep: 7 };

/** s, from standing to sitting, and back. The feet stay where they are: the body goes back on to the seat. */
export const SIT_TIME = 1.1;
/** Seated poses: how far in front of the place its feet are, so where one stands before sitting down, m. */
export const FEET = []; // by pose number; none: not a seated pose
FEET[POSE.sit] = 0.34; FEET[POSE.sitStep] = 0.34;
export const seated = (p) => FEET[p] !== undefined;
/** 0..1 of the way for 0..1 of the time. */
export const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
