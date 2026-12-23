// Garden, retaining and boundary walls the map has on the campus side of the parkway, at their mapped height
// (0.8 m where it gives none, ESTIMATE): brick with a stone cap, rough stone, concrete. Drawn as far as one
// sees by src/street-lines.js; here the cap, the foot and the broken edges are added.
import { box } from '../kit.mjs';
import { DATA, freeRuns, claimRun, lay } from '../alleys.mjs';

export const id = 'low_walls';
export const order = 26;
export const budget = 1500;
export const materials = {
  low_walls_brick: { color: 0x94503d, kind: 'brick', vary: 0.09 },
  low_walls_stone: { color: 0x8a877f, kind: 'stone', vary: 0.12 },
  low_walls_stone_b: { color: 0x7c7a73, kind: 'stone', vary: 0.12 },
  low_walls_concrete: { color: 0xb5b0a5, kind: 'concrete', vary: 0.07 },
  low_walls_joint: { color: 0x6d6a64, kind: 'concrete', vary: 0.05 },
};
const THICK = 0.3, LOOK = { wall_brick: ['low_walls_brick', 0x94503d], wall_stone: ['low_walls_stone', 0x8a877f], wall_masonry: ['low_walls_stone', 0x8a877f], wall_concrete: ['low_walls_concrete', 0xb5b0a5] };
const runs = [];

export function claim(S) {
  runs.length = 0;
  for (const b of DATA.barriers) if (b.kind.startsWith('wall')) for (const s of freeRuns(S, b.pts, { r: 0.2, wall: 0.7 })) { runs.push({ kind: LOOK[b.kind] ? b.kind : 'wall_concrete', top: b.h, s, ...lay(s) }); claimRun(S, id, s, 0.25); }
}
export function build(S, out) {
  for (const r of runs) {
    const m = LOOK[r.kind][0], n = Math.max(1, Math.round(r.L / 3)), w = r.L / n, T = THICK + 0.012; // just in front of the far shape's faces
    for (let i = 0; i < n; i++) out.stand(r.s[0] + r.ux * w * (i + 0.5), r.s[1] + r.uz * w * (i + 0.5), r.h, (o) => {
      box(o, m, w, r.top - 0.07, T, { bevel: 0, open: `-y +y${i ? ' -x' : ''}${i < n - 1 ? ' +x' : ''}` });
      box(o, r.kind === 'wall_brick' ? 'granite' : m, w - 0.008, 0.085, T + 0.09, { bevel: 0.012, edges: 'top', at: [0, r.top - 0.07, 0] });
      box(o, 'low_walls_joint', w, 0.05, T + 0.05, { bevel: 0.01, edges: 'top', open: '-y' });
      if (r.kind === 'wall_concrete') for (const z of [1, -1]) o.put([0, 0, 0], z > 0 ? null : [0, Math.PI, 0], () => o.quad('low_walls_joint', [w / 2 - 0.02, 0.05, T / 2 + 0.002], [w / 2, 0.05, T / 2 + 0.002], [w / 2, r.top - 0.07, T / 2 + 0.002], [w / 2 - 0.02, r.top - 0.07, T / 2 + 0.002]));
      if (r.kind === 'wall_stone' || r.kind === 'wall_masonry') for (let k = 0; k < 7; k++) { // some blocks stand proud
        const a = S.rand(id, r.x, i, k, 'x'), b = S.rand(id, r.z, i, k, 'y'), bw = 0.25 + a * 0.3, bh = 0.14 + b * 0.12, y = 0.08 + b * (r.top - 0.1 - bh - 0.1); if (y + bh > r.top - 0.08) continue;
        for (const z of [1, -1]) box(o, k % 2 ? 'low_walls_stone_b' : m, bw, bh, 0.03, { bevel: 0, open: z > 0 ? '-z' : '+z', at: [(a - 0.5) * (w - bw), y, z * (T / 2 + 0.01)] });
      }
    });
  }
}
export const solid = () => runs.map((r) => ({ x: r.x, z: r.z, h: r.h, w: r.L, d: THICK + 0.05, top: r.top }));
export const lines = (S) => runs.map((r) => ({ kind: 'wall', a: [r.s[0], r.s[1]], b: [r.s[2], r.s[3]], y: S.foot(r.x, r.z), h: r.top - 0.004, solid: THICK, color: LOOK[r.kind][1] }));
