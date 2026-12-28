// Loose stones on the track bed: broken stone lying proud between the ties, on the ties and down the shoulders. The bed's
// own stones are drawn by the shader (src/transit-surface.js); these give it an edge against the light.
import { tramLine, Y, RAIL, D } from '../line.mjs';
import { rand } from '../site.mjs';

export const id = 'ballast';
export const order = 90;
export const budget = 1700;
export const materials = {
  ballast_grey: { color: 0x85837d, kind: 'stone', vary: 0.1 }, ballast_pale: { color: 0xa19e96, kind: 'stone', vary: 0.1 },
  ballast_dark: { color: 0x5b5955, kind: 'stone', vary: 0.1 }, ballast_brown: { color: 0x7a6755, kind: 'stone', vary: 0.1 },
};
const MATS = ['ballast_grey', 'ballast_grey', 'ballast_pale', 'ballast_dark', 'ballast_brown'], VARIANTS = 14, STONES = 4;

/** One broken stone: three faces meeting in a crooked top. [6] */
function stone(o, mat, x, y, z, r, a, b) {
  const p = [0, 1, 2].map((k) => { const t = a + k * 2.094 + (b - 0.5) * 0.5 * (k === 1 ? 1 : -1), q = r * (k === 2 ? 0.8 : 1.12); return [x + Math.cos(t) * q, y - 0.004, z - Math.sin(t) * q]; });
  const top = [x + (b - 0.5) * r * 0.9, y + r * (0.75 + 0.4 * b), z + (0.5 - a / 6.3) * r * 0.9];
  for (let k = 0; k < 3; k++) o.tri(mat, p[k], p[(k + 1) % 3], top);
}

export function claim() {}
export function build(S, out) {
  const T = tramLine(S);
  let k = 0;
  // the ties stand every D.tieSpacing from -40 + 0.3 (src/transit.js); an item is the bay after one of them
  for (let s = -40 + 0.3 + D.tieSpacing / 2; s < T.L.length - 1; s += D.tieSpacing, k++) {
    if (!T.on(s, D.tieSpacing / 2)) continue;
    for (const side of [1, -1]) {
      const v = Math.floor(rand('ballast', s, side) * VARIANTS), st = T.stop(s), low = st ? 1 : ['grass', 'ballast'].includes(T.edge(s, side)?.verge) ? 2 : 0;
      T.put(out, s, side, 0, Y.bed + T.L.bedLift(s), (o) => {
        for (let i = 0; i < STONES - (low === 1 ? 1 : 0); i++) {
          const r = (n) => rand('stone', v, i, n), wide = low === 1 ? 1.35 : low === 2 ? 2.25 : 2.0;
          let z = -1.45 + r(1) * (wide + 1.45), x = (r(2) - 0.5) * D.tieSpacing * 0.98;
          if (Math.abs(Math.abs(z) - RAIL) < 0.09) z += 0.19 * Math.sign(z || 1);
          const onTie = Math.abs(x) > D.tieSpacing / 2 - D.tieWidth / 2 - 0.02 && Math.abs(z) < D.tieLength / 2;
          if (onTie && r(3) > 0.35) x *= 0.55;
          const tie = Math.abs(x) > D.tieSpacing / 2 - D.tieWidth / 2 - 0.02 && Math.abs(z) < D.tieLength / 2;
          const slope = z > D.ballastHalf ? (low === 2 ? ((z - D.ballastHalf) / 0.72) * 0.26 : -((z - D.ballastHalf) / 0.68) * 0.07) : 0;
          stone(o, MATS[Math.floor(r(4) * MATS.length)], x, slope + (tie ? D.tieTop - D.ballastTop : 0), z, 0.023 + 0.019 * r(5), r(6) * 6.283, r(7));
        }
      }, { tone: 0 });
    }
  }
}
