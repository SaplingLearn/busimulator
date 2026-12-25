// The winter switch: banks of cleared snow behind the kerb stones, white lawns and beds, the walks left clear. Off by
// default; `npm run streets -- --winter` bakes it, ?snow=1 shows it (one more draw call, only then). A bank is 0.25 to
// 0.45 m high and dirty towards the road (docs/streets/planting.md 1.6; heights ESTIMATE); open at every ramp, driveway,
// crossing and stop. Nothing of it is solid: snow is waded through. Bare trees are the season of the trees.
import { rand } from './site.mjs';
import { gardens } from './parts/front_gardens.mjs';

const MATS = { snow_clean: { color: 0xe9edf0, kind: 'plain', vary: 0.02 }, snow_dirty: { color: 0xa9a7a1, kind: 'plain', vary: 0.08 }, snow_shade: { color: 0xd3dae0, kind: 'plain', vary: 0.03 } };
export function drawSnow(S, out) {
  out.partMaterials = MATS;
  const open = (x, z) => S.crossings.some((c) => Math.abs(c.x - x) < 3 && Math.abs(c.z - z) < 3) || S.stops.some((c) => Math.hypot(c.x - x, c.z - z) < 7);
  for (const kerb of S.kerbs) {
    if (kerb.layer !== 0 || kerb.kind !== 'street' || kerb.length < 6 || !(kerb.walk > 1) || /^trunk|^motorway/.test(kerb.cls)) continue;
    let last = null;
    S.along(kerb, 1.5, (p) => {
      const x = p.x + p.nx * 0.6, z = p.z + p.nz * 0.6, ok = !p.gap && S.y(x, z) === 0 && S.surface(p.x + p.nx * 1.1, p.z + p.nz * 1.1) === 'sidewalk' && S.zone(p.x, p.z) !== 'far' && !open(p.x, p.z);
      const q = (w) => rand('snow', p.x, p.z, w), here = ok ? { x: p.x, z: p.z, nx: p.nx, nz: p.nz, h: 0.25 + 0.2 * q('h'), w: 0.65 + 0.3 * q('w'), t: 0.3 + 0.15 * q('t') } : null;
      if (last || here) {
        const a = last ?? { ...here, x: here.x - here.nz * 0.7, z: here.z + here.nx * 0.7, h: 0.02 }, b = here ?? { ...last, x: last.x + last.nz * 0.7, z: last.z - last.nx * 0.7, h: 0.02 };
        const ref = here ?? last, ox = ref.x + ref.nx * 0.5, oz = ref.z + ref.nz * 0.5, P = (e, d, y) => [e.x + e.nx * d - ox, y, e.z + e.nz * d - oz];
        // S.along goes with the walk on its right: from a to b, front face to the road
        if (S.y(ox, oz) === 0) out.stand(ox, oz, 0, (o) => {
          const strip = (m, d0, y0, d1, y1) => o.quad(m, P(a, d0(a), y0(a)), P(a, d1(a), y1(a)), P(b, d1(b), y1(b)), P(b, d0(b), y0(b)));
          strip('snow_dirty', () => 0.03, () => 0, (e) => e.t * 0.55, (e) => e.h * 0.8); strip('snow_clean', (e) => e.t * 0.55, (e) => e.h * 0.8, (e) => e.t + 0.12, (e) => e.h); strip('snow_shade', (e) => e.t + 0.12, (e) => e.h, (e) => e.w, () => 0);
        });
      }
      last = here;
    }, 0.5);
  }
  // lawns, in rows of 1.5 m squares that lie wholly on grass
  const G = 1.5, B = S.bounds;
  for (let j = Math.floor(B.minZ / G); j < B.maxZ / G; j++) {
    let from = null; const z = (j + 0.5) * G;
    for (let i = Math.floor(B.minX / G); i <= B.maxX / G + 1; i++) {
      const x = (i + 0.5) * G, on = x < B.maxX && ['grass', 'wood'].includes(S.surface(x, z)) && [[-0.7, -0.7], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7]].every(([a, b]) => ['grass', 'wood'].includes(S.surface(x + a, z + b))) && S.y(x, z) === 0;
      if (on && from === null) from = i;
      if (from !== null && (!on || i - from >= 5)) { const x0 = from * G, x1 = i * G; out.stand((x0 + x1) / 2, z, 0, (o) => { const w = (x1 - x0) / 2, d = G / 2; o.quad('snow_clean', [-w, 0.05, d], [w, 0.05, d], [w, 0.05, -d], [-w, 0.05, -d]); }); from = on ? i : null; }
    }
  }
  for (const b of gardens(S)) if (b.kind !== 'plain') { // the front beds
    const c = b.cols; let i = 0;
    while (i < c.length - 1) {
      const j = Math.min(c.length - 1, i + 3), o0 = { x: c[i].x + c[i].nx * (b.d0 + 0.3), z: c[i].z + c[i].nz * (b.d0 + 0.3) }, d1 = Math.min(...c.slice(i, j + 1).map((q) => q.d1)) - 0.02, P = (k, d) => [c[k].x + c[k].nx * d - o0.x, 0.115, c[k].z + c[k].nz * d - o0.z];
      out.stand(o0.x, o0.z, 0, (o) => o.quad('snow_clean', P(i, b.d0 + 0.16), P(i, d1), P(j, d1), P(j, b.d0 + 0.16))); i = j;
    }
  }
}
