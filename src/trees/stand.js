// How a tree of the plan stands: which grown form it takes, and how that form is turned, mirrored and
// scaled. Pure: the drawing (forest.js) and the solids (src/street-solids.js) both ask here, so what is
// seen and what stops the player stay one thing.
import { hash01 } from './hash.js';
import { KINDS } from './kinds/index.js';

/** m above the ground: no limb hangs lower where people walk. Decided by the owner; src/trees/shade.js prunes there. */
export const HEAD = 2.25;
/** m from the trunk: this near, a cherry on a lawn forks lower; the player is stopped there (trunkRadius). */
export const FORK = 0.7;
const CLEAR = 2.4, LOW = 1.8; // m: the lowest first limb of a tree; of a cherry on a lawn, which forks low

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Conifers keep their skirt and shrubs are bushes: neither is pruned. */
const wild = (kind) => kind === 'conifer' || kind === 'shrub';
/** What is pruned below HEAD: 0 nothing; 2 a street tree, leaves and wood; elsewhere the wood only: 4 a cherry, farther out
 *  than FORK, 6 any other tree. (Those fork over HEAD, but the limbs of a pin oak or a linden come down again right beside
 *  the trunk, where nothing stops the player.) */
export const pruning = (t) => { const kind = KINDS[t.kind] ? t.kind : 'maple'; return wild(kind) ? 0 : t.pit ? 2 : kind === 'cherry' ? 4 : 6; };

/** The variant (kind, grown form, seed) that suits a tree best: by height, then by crown and trunk. */
export function formOf(t) {
  const kind = KINDS[t.kind] ? t.kind : 'maple', K = KINDS[kind];
  let si = 0, bd = 1e9;
  const street = t.pit && K.sizes.some((s) => s.street);
  K.sizes.forEach((s, i) => {
    if (!!s.street !== !!street) return; // a form grown for the street, with its fork above people's heads
    if (s.stakes && t.dbh > 0.1 && K.sizes.some((o) => !o.stakes && !!o.street === !!street)) return; // only a new tree has stakes
    const d = Math.abs(Math.log(t.h / s.h)) * 1.5 + Math.abs(Math.log(t.w / s.w)) * 0.8 + Math.abs(Math.log(t.dbh / s.dbh)) * 0.35;
    if (d < bd) { bd = d; si = i; }
  });
  const size = K.sizes[si], seed = Math.floor(hash01(t.x, t.z, 21) * size.seeds) % size.seeds;
  return { kind, K, si, size, seed, key: `${kind}/${si}/${seed}`, rngSeed: seed * 97 + si * 13 + kind.length * 5 + 3 };
}

/** Scale, turn and lean of the form for this tree; girth: the trunk's own factor. */
export function standing(t, size) {
  const h = (salt) => hash01(t.x, t.z, salt), lean = 0.035;
  const cut = pruning(t), fork = !cut ? 0 : cut === 4 ? LOW : CLEAR;
  const wide = clamp(t.w / size.w, t.tight ? 0.4 : 0.72, 1.4), // (tight: beside a bridge, src/stand-height.js: no twig through its parapet)
    high = Math.max(clamp(t.h / size.h, 0.72, 1.4), fork / (size.clear ?? size.h * 0.3));
  return {
    wide, high, sx: wide * (h(32) < 0.5 ? -1 : 1), sy: high, sz: wide * (0.94 + h(35) * 0.12),
    yaw: h(31) * Math.PI * 2, rx: (h(33) - 0.5) * lean, rz: (h(34) - 0.5) * lean,
    girth: clamp(t.dbh / (size.dbh * wide), 0.55, 1.7),
  };
}

const KNEE = 0.5; // m
/** What stops the player: the trunk's half width at knee height as drawn, or as far as its low limbs reach; new
 *  trees with their three stakes. 0: nothing (shrubs are pushed through). */
export function trunkRadius(t) {
  if (t.kind === 'shrub') return 0;
  const { size, K } = formOf(t), s = standing(t, size), r0 = size.dbh / 2;
  // the flare of its foot (src/trees/grow.js), which reaches a hand's breadth or two out at a great elm
  const r = r0 * s.girth * s.wide * (1 + Math.exp(-KNEE / s.high / (0.14 + r0 * 0.7)) * ({ ...K.form, ...size.form }.flare ?? 0.55) * 0.8);
  // (limbs that start low: as far out as they are below HEAD; a conifer: its lowest boughs)
  const low = HEAD - (size.clear ?? size.h * 0.3) * s.high, out = size.skirt ? size.skirt * s.wide : low > 0 ? Math.min(FORK, low * 2) : 0;
  return Math.max(r, out, size.stakes ? 0.36 * s.wide : 0);
}

/** ... and over people's heads (src/street-solids.js, for who flies): { r, top }, the trunk up to where it is lost among the limbs; null: it ends lower. */
export function trunkOver(t) {
  if (t.kind === 'shrub' || !(t.h > 5)) return null; const { size } = formOf(t), s = standing(t, size); return { r: Math.max(0.08, (size.dbh / 2) * s.girth * s.wide * 0.8), top: t.h * 0.7 };
}
