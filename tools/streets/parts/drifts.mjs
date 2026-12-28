// Where leaves and grit end up: small drifts in the gutter against the kerb stone, at the foot of the garden edging,
// in the corners beside stoops (docs/streets/planting.md 1.6, surfaces.md: gutter). More near trees; swept thin on
// the main streets. The brown wedge itself is the ground shader's; here are only things with a body.
import { fallen } from '../plants.mjs';
import { frontage } from '../frontage.mjs';
import { gardens } from './front_gardens.mjs';
import { leafOf, materials as leafy } from './leaves.mjs';
import { rand } from '../site.mjs';

export const id = 'drifts';
export const order = 91;
export const loose = 4; // gives way where something else lies or a cell is full (tidy in bake.mjs)
export const budget = 1500;
export const materials = { ...Object.fromEntries(Object.entries(leafy).map(([k, v]) => [k.replace('leaves_', 'drifts_'), v])), drifts_grit: { color: 0x8c8272, kind: 'stone', vary: 0.2 } };
const own = (m) => m.replace('leaves_', 'drifts_');

/** One drift along x, `long` metres, against something at z = 0 on its +z side. */
function drift(o, mats, size, wide, v, long, n) {
  for (let i = 0; i < n; i++) {
    const q = (w) => rand('drift', v, i, w), x = ((i + q('x')) / n - 0.5) * long, e = 1 - Math.abs(2 * x / long), z = -0.03 - 0.34 * q('z') * q('z2') - 0.05 * e, up = z > -0.07 ? 0.012 * (1 + e) : 0;
    if (i % 5 === 4) { const s = 0.012 + 0.014 * q('s'), y = 0.55 * s; o.quad('drifts_grit', [x - s, 0, z + s], [x + s * 0.8, 0, z + s], [x + s * 0.6, y, z - s * 0.4], [x - s * 0.7, y, z - s * 0.3]); o.quad('drifts_grit', [x - s * 0.7, y, z - s * 0.3], [x + s * 0.6, y, z - s * 0.4], [x + s, 0, z - s], [x - s, 0, z - s]); continue; }
    fallen(o, own(mats[Math.floor(q('m') * mats.length)]), Math.round(x * 100) / 100, Math.round(z * 100) / 100, Math.floor(q('k') * 16), Math.max(0.035, size) * (0.8 + 0.4 * q('l')), 0.005 + (i % 7) * 0.0017 + up, wide);
  }
}
export function build(S, out) {
  const C = 8, grid = new Map(), key = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);
  S.trees.forEach((t, i) => { const k = key(t.x, t.z), e = [t, i]; if (grid.has(k)) grid.get(k).push(e); else grid.set(k, [e]); });
  const nearest = (x, z) => { let b = null, bd = 9; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const e of grid.get(key(x + i * C, z + j * C)) ?? []) { const d = Math.hypot(e[0].x - x, e[0].z - z); if (d < bd) { bd = d; b = e; } } return b && [leafOf(S, ...b), bd]; };
  const put = (x, z, h, many) => {
    const t = nearest(x, z), L = t?.[0] ?? [0.07, 0.65, ['leaves_brown', 'leaves_dark', 'leaves_tan']], q = S.rand(id, x, z), long = 0.7 + 0.5 * Math.floor(q * 3);
    // no leaf of it inside a house: over its whole length and depth
    for (const e of [-0.5, -0.25, 0, 0.25, 0.5]) for (const d of [0.12, 0.42]) if (S.buildingAt(x + Math.cos(h) * e * long - Math.sin(h) * d, z - Math.sin(h) * e * long - Math.cos(h) * d)) return;
    out.stand(x, z, h, (o) => drift(o, L[2], L[0], L[1], Math.floor(q * 6), long, many));
  };
  // against the kerb, on the road's side
  for (const kerb of S.kerbs) {
    if (kerb.layer !== 0 || kerb.length < 8 || kerb.kind !== 'street' || kerb.cls.startsWith('trunk') || kerb.cls.startsWith('motorway')) continue;
    S.along(kerb, kerb.main ? 2.8 : 2, ({ x, z, nx, nz, h, gap }) => {
      if (gap) return; const t = nearest(x, z), q = S.rand(id, x, z, 'k');
      if (q > (t ? (t[1] < 5 ? 0.85 : 0.45) : 0.08) * (kerb.avenue ? 0.7 : 1)) return;
      const a = x - nx * 0.02, b = z - nz * 0.02; if (S.surface(a - nx * 0.2, b - nz * 0.2) !== 'carriageway' || S.slope(a - nx * 0.1, b - nz * 0.1) || S.zone(x, z) === 'far') return;
      if (S.y(a - nx * 0.1, b - nz * 0.1) > -0.1) return;
      out.stand(a - nx * 0.1, b - nz * 0.1, h, (o) => o.put([0, 0, 0.1], null, () => { const L = t?.[0] ?? [0.07, 0.65, ['leaves_brown', 'leaves_dark', 'leaves_tan']]; drift(o, L[2], L[0], L[1], Math.floor(q * 41) % 6, [0.8, 1.3, 1.9][Math.floor(q * 23) % 3], t ? 14 : 6); }));
    }, 1);
  }
  // at the foot of the garden edging, and where it meets the walk to a door
  for (const b of gardens(S)) if (b.kind !== 'plain') for (const i of [0, b.cols.length >> 1, b.cols.length - 1]) {
    const c = b.cols[i], q = S.rand(id, c.x, c.z, 'g'), d = b.d0 - 0.01; if (q > 0.55) continue;
    put(c.x + c.nx * d, c.z + c.nz * d, S.facing(c.nx, c.nz), 9);
  }
  // beside the stoops and doors
  for (const D of frontage(S).doors) for (const s of [-1, 1]) {
    if (D.plain || D.sill > 0.35 || D.w > 4) continue; // (the corner of a stoop lies elsewhere; truck docks are swept by the trucks)
    const e = D.w / 2 + 0.7, x = D.x - D.nz * s * e + D.nx * 0.05, z = D.z + D.nx * s * e + D.nz * 0.05;
    if (S.rand(id, x, z, 'd') > 0.6 || S.buildingAt(x + D.nx * 0.1, z + D.nz * 0.1) || S.y(x, z) !== 0 || S.y(x + D.nx * 0.3, z + D.nz * 0.3) !== 0) continue; // (a wall may be the edge of the low ground)
    put(x, z, S.facing(-D.nx, -D.nz), 8);
  }
}
