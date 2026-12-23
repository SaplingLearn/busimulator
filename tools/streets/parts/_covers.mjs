// Round covers in the carriageway: a blank iron lid in its ring. EXAMPLE of a part that
// lies in the paving: copy it to start one. (Not baked: parts/manholes.mjs is the real thing.)
import { lid } from '../kit.mjs';

export const id = '_covers';
export const order = 30;          // who takes ground first: lower goes first
export const budget = 500;        // triangles in any one cell, at most

/** First pass, all parts: take the ground. Nothing is drawn here. */
export function claim(S) {
  // along every street, 1 to 2.5 m in from the kerb, every 45 m or so (ESTIMATE: no public record of covers)
  for (const kerb of S.kerbs) {
    if (kerb.layer !== 0 || kerb.length < 20 || kerb.kind === 'reservation') continue; // not in the railway's bed
    S.along(kerb, 45, ({ x, z, nx, nz, h, i }) => {
      if (S.rand(id, x, z) < 0.35) return;                    // not everywhere
      const into = 1 + 1.5 * S.rand(id, x, z, 'into');
      const turn = h + S.rand(id, x, z, 'turn') * Math.PI;    // put back at any angle
      S.claim(id, x - nx * into, z - nz * into, 0.42, { h: turn, r0: i % 3 ? 0.33 : 0.29 }, { on: 'carriageway' });
    }, 12);
  }
}

/** Second pass: draw what was taken. */
export function build(S, out) {
  for (const c of S.claimed(id)) out.at(c.x, c.z, c.h, (o) => lid(o, c.r0));
}
