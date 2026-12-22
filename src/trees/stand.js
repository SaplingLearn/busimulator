// How a tree of the plan stands: which grown form it takes, and how that form is turned, mirrored and
// scaled. Pure: the drawing (forest.js) and the solids (src/street-solids.js) both ask here, so what is
// seen and what stops the player stay one thing.
import { hash01 } from './hash.js';
import { KINDS } from './kinds/index.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** The variant (kind, grown form, seed) that suits a tree best: by height, then by crown and trunk. */
export function formOf(t) {
  const kind = KINDS[t.kind] ? t.kind : 'maple', K = KINDS[kind];
  let si = 0, bd = 1e9;
  K.sizes.forEach((s, i) => {
    const d = Math.abs(Math.log(t.h / s.h)) * 1.5 + Math.abs(Math.log(t.w / s.w)) * 0.8 + Math.abs(Math.log(t.dbh / s.dbh)) * 0.35;
    if (d < bd) { bd = d; si = i; }
  });
  const size = K.sizes[si], seed = Math.floor(hash01(t.x, t.z, 21) * size.seeds) % size.seeds;
  return { kind, K, si, size, seed, key: `${kind}/${si}/${seed}`, rngSeed: seed * 97 + si * 13 + kind.length * 5 + 3 };
}

/** Scale, turn and lean of the form for this tree; girth: the trunk's own factor. */
export function standing(t, size) {
  const h = (salt) => hash01(t.x, t.z, salt), lean = 0.035;
  const wide = clamp(t.w / size.w, 0.72, 1.4), high = clamp(t.h / size.h, 0.72, 1.4);
  return {
    wide, high, sx: wide * (h(32) < 0.5 ? -1 : 1), sy: high, sz: wide * (0.94 + h(35) * 0.12),
    yaw: h(31) * Math.PI * 2, rx: (h(33) - 0.5) * lean, rz: (h(34) - 0.5) * lean,
    girth: clamp(t.dbh / (size.dbh * wide), 0.55, 1.7),
  };
}

/** What stops the player: the trunk's half width at knee height as drawn; new trees with their three
 *  stakes. 0: nothing (shrubs are pushed through). */
export function trunkRadius(t) {
  if (t.kind === 'shrub') return 0;
  const { size } = formOf(t), s = standing(t, size), r = (size.dbh / 2) * s.girth * s.wide;
  return Math.max(r * 1.08, size.stakes ? 0.36 * s.wide : 0);
}
