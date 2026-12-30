// A bike close by each place where one can start (PLACES in src/menu.js), so that who is new finds one in the first half minute:
// about 5 m off, in sight past the player's own back, off the road and the cycle track, beside the line people walk on, on its stand.
//
//   startBikes(starts, room) -> [{ x, z, h, side: 0, start: true }]      pure; starts: [{ id, x, z, yaw }]
//   startsOf(spawn) -> those starts                                      spawn: collision.spawn, the square before the chapel
//
// src/parked-bikes.js puts them among the others and picks ones that are fit to ride. tools/test_first_steps.mjs looks at each in the whole world.
import { toWorld } from './frame.js';
import { PLACES } from './menu.js';

/** Where it stands, seen by who starts there: m ahead, m to the right, and how far it is turned to the left of that (rad): away from the road, so that nobody sets off into it. */
export const SPOT = {
  packards: [5, -1.6, 0.9],
  babcock: [3.1, 4.6, -0.8],
  amory: [6.2, 0.9, -0.9],        // past the first tree: left of it is the cycle track
  'bu-central': [4.6, 2.5, 0.9],
  'bu-east': [3.8, 2.65, 0],      // on the platform, along its railing
  blandford: [4.7, 1.4, -0.4],
  kenmore: [4.7, -2.3, -0.9],
};
const TRY = { ahead: [5, 4, 6, 7, 8], right: [2.5, 3.5, -2.5, -3.5, 1.6, -1.6], turn: 0.7 }; // a start without a line above, or one whose spot is taken

export const startsOf = (spawn) => Object.entries(PLACES).map(([id, p]) => {
  if (!p) return { id, x: spawn.x, z: spawn.z, yaw: spawn.yaw };
  const [x, z] = toWorld(p[0], p[1]); return { id, x, z, yaw: p[2] * Math.PI / 180 };
});

/** room(x, z, h): is there room for a bike with its middle there? */
export function startBikes(starts, room = () => true) {
  const out = [];
  for (const { id, x, z, yaw } of starts) {
    const s = Math.sin(yaw), c = Math.cos(yaw), at = (a, r, turn) => ({ x: x - s * a + c * r, z: z - c * a - s * r, h: yaw + turn, side: 0, start: true });
    const l = SPOT[id] ? [at(...SPOT[id])] : []; for (const r of TRY.right) for (const a of TRY.ahead) l.push(at(a, r, r > 0 ? TRY.turn : -TRY.turn));
    const b = l.find((q) => room(q.x, q.z, q.h)); if (b) out.push(b);
  }
  return out;
}
