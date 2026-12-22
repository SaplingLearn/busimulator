// EXAMPLE of a part that STANDS on the ground, stops the player and has a colour of its own.
// Files that start with _ are not baked; look at it with: node tools/look_street.mjs _standing
import { lathe, dome, foot, around, bolt } from '../kit.mjs';

export const id = '_standing';
export const order = 60;
export const budget = 1500;
export const materials = { _standing_blue: { color: 0x2d4f86, kind: 'paint', vary: 0.06 } }; // only what the table lacks

export function claim(S) {
  // a row of three beside every fourth walk crossing on a main street, 0.6 m behind the kerb
  S.crossings.forEach((c, k) => {
    if (k % 4 || S.zone(c.x, c.z) !== 'main') return;
    const right = [Math.cos(c.h), -Math.sin(c.h)], out = [Math.sin(c.h), Math.cos(c.h)]; // +x and +z of the place
    for (const side of [0.9, 2.3, 3.7]) {
      const a = c.width / 2 + side, x = c.x + right[0] * a + out[0] * 0.6, z = c.z + right[1] * a + out[1] * 0.6;
      S.claim(id, x, z, 0.25, { h: c.h }, { on: ['sidewalk', 'plaza'] });
    }
  });
}

export function build(S, out) {
  for (const c of S.claimed(id)) out.stand(c.x, c.z, c.h, (o) => {
    foot(o, { r: 0.14, bolts: 0, mat: 'cast_iron' });
    around(o, 4, 0.115, () => bolt(o, 0.011, { washer: false }), { y: 0.036, from: 0.4 });
    lathe(o, '_standing_blue', [[0.08, 0.036], [0.075, 0.7, 'white_paint'], [0.075, 0.76], ...dome(0.075, 0.82, 0.06)]);
  });
}

/** What the player bumps into: { x, z, r, top } a post, or { x, z, h, w, d, top } a box. Same places, same file. */
export const solid = (S) => S.claimed(id).map((c) => ({ x: c.x, z: c.z, r: 0.1, top: 0.9 }));
