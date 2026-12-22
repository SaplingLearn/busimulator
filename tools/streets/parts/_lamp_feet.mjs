// DRAFT made while trying out docs/streets/KIT.md: a start for whoever gets the lamp feet. Not baked.
// What is at the foot of the tall street lamps: a collar ring, four anchor bolts round it, and the small
// service door in the base, on the side away from the road. The game draws the post itself.
import { lathe, around, bolt, door, box } from '../kit.mjs';

export const id = '_lamp_feet';
export const order = 60;
export const budget = 1200;
export const materials = {};

export function claim() {} // it only adds to posts that already stand there

const RING = 0.03, OUT = 0.075;      // the collar: height of its rim, how far it reaches out from the post
const W = 0.13, H = 0.3, UP = 0.16;  // the door, and the height of its lower edge

export function build(S, out) {
  for (const lamp of S.lamps) {
    if (lamp.kind !== 'main') continue;
    const r = S.lampRadius(lamp, 0), rd = Math.max(S.lampRadius(lamp, UP), S.lampRadius(lamp, UP + H));
    out.stand(lamp.x, lamp.z, lamp.h, (o) => {
      lathe(o, 'lamp_black', [[r + OUT, 0], [r + OUT, RING], [r + 0.018, RING + 0.01], [r + 0.012, RING + 0.045], [r - 0.01, RING + 0.05]], { n: 12, cap: false });
      around(o, 4, r + 0.047, () => bolt(o, 0.012), { y: RING + 0.003, from: Math.PI / 4 });
      // a flat frame let into the round base, and the door on it (a door is placed by its middle)
      box(o, 'lamp_black', W + 0.03, H + 0.03, 0.05, { at: [0, UP - 0.015, rd - 0.02], bevel: 0.004, open: '-z' });
      door(o, 'cast_iron_worn', W, H, { at: [0, UP + H / 2, rd + 0.005] });
    });
  }
}
