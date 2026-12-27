// A few signs of street works, tidied up: three or four cones, a drum and a folded barrier put aside on a car park's
// edge or by a wall, never on a walk line, a lane or a ramp. No open pits, fences, scaffolds or cranes: the scene
// shows the campus finished but for Warren Towers (tools/closeup/warren_works.py). Places by rule, at most ten, 150 m apart. Steel plates in the road are a part of the furniture.
import { box, lathe, slab, bar } from '../kit.mjs';
import { inTheWay } from '../alleys.mjs';

export const id = 'street_works';
export const order = 75;
export const budget = 1300;
export const materials = {
  street_works_orange: { color: 0xe4601c, kind: 'plastic', vary: 0.06 },
  street_works_band: { color: 0xe9e8e2, kind: 'sheeting', vary: 0.03 },
  street_works_foot: { color: 0x2a2b2d, kind: 'rubber', vary: 0.06 },
};
const MOST = 10, APART = 150;
const places = [];

export function claim(S) {
  places.length = 0;
  const ends = []; // the mouths of the lanes that leave a street, in a shuffled order that never changes
  for (const r of S.ground.roads) if (r.k === 'service' && (r.l ?? 0) === 0) S.along(r.pts, 9, (p) => ends.push({ ...p, w: r.w, q: S.rand(id, p.x, p.z) }));
  ends.sort((a, b) => a.q - b.q);
  for (const e of ends) {
    if (places.length >= MOST) break;
    if (places.some((p) => Math.hypot(p.x - e.x, p.z - e.z) < APART)) continue;
    if (S.zone(e.x, e.z) === 'far') continue;
    for (const k of [1, -1]) {
      const d = e.w / 2 + 1.1, x = e.x + e.nx * d * k, z = e.z + e.nz * d * k, h = S.facing(e.nx * k, e.nz * k), ux = Math.cos(h), uz = -Math.sin(h);
      const ok = [-1.6, -0.8, 0, 0.8, 1.6].every((u) => [-0.5, 0, 0.5].every((v) => { const a = x + ux * u + e.nx * k * v, b = z + uz * u + e.nz * k * v; return !inTheWay(S, a, b, 0.25) && S.free(a, b, 0.2, { on: ['parking', 'base', 'plaza'] }) && S.collision.isFree(a, b, 0.7); }));
      if (!ok || !S.claim(id, x, z, 1.7)) continue;
      const r = (w) => S.rand(id, x, z, w), things = [];
      const n = 3 + (r('n') > 0.5 ? 1 : 0); for (let i = 0; i < n; i++) things.push({ t: 'cone', u: -1.4 + i * 0.55, v: (r(`v${i}`) - 0.5) * 0.24, turn: r(`t${i}`) * 1.5, high: i === 0 ? 3 : 1 });
      things.push({ t: r('kind') > 0.4 ? 'drum' : 'cone', u: 0.88, v: 0.1, turn: 0.3, high: 1 }, { t: 'barrier', u: 1.45, v: 0.05, turn: Math.PI / 2 + (r('b') - 0.5) * 0.2 });
      places.push({ x, z, h, ux, uz, nx: e.nx * k, nz: e.nz * k, things });
      break;
    }
  }
}
const DRAW = {
  cone(o, high) {
    for (let i = 0; i < high; i++) o.put([0, i * 0.075, 0], null, () => {
      if (!i) slab(o, 'street_works_foot', 0.36, 0.36, { r: 0.03 });
      lathe(o, 'street_works_orange', [[0.135, 0.02], [0.092, 0.27, 'street_works_band'], [0.066, 0.42], [0.055, 0.485, 'street_works_band'], [0.038, 0.585], [0.026, 0.69]], { n: 10 });
    });
  },
  drum(o) { lathe(o, 'street_works_foot', [[0.31, 0], [0.31, 0.07], [0.27, 0.09]], { n: 14, cap: false }); lathe(o, 'street_works_orange', [[0.265, 0.08], [0.262, 0.26, 'street_works_band'], [0.255, 0.41], [0.25, 0.53, 'street_works_band'], [0.243, 0.68], [0.235, 0.86], [0.2, 0.9]], { n: 14 }); box(o, 'street_works_orange', 0.16, 0.1, 0.03, { bevel: 0, at: [0, 0.9, 0] }); },
  barrier(o) { // a folding one, shut and standing on its feet
    for (const z of [-0.035, 0.035]) { for (const x of [-0.4, 0.4]) bar(o, 'galvanised', [x, 0, z], [x, 1.02, z], 0.03, 0.03); for (const y of [0.42, 0.78]) box(o, 'street_works_band', 0.84, 0.2, 0.016, { bevel: 0, at: [0, y, z * 1.6] }); }
    for (const s of [1, -1]) for (const y of [0.42, 0.78]) o.put([0, y, 0.0655 * s], s < 0 ? [0, Math.PI, 0] : null, () => { for (let i = 0; i < 4; i++) { const x = -0.42 + i * 0.21; o.quad('street_works_orange', [x, 0, 0], [x + 0.105, 0, 0], [x + 0.21, 0.2, 0], [x + 0.105, 0.2, 0]); } });
  },
};
export function build(S, out) {
  for (const p of places) for (const t of p.things) out.stand(p.x + p.ux * t.u + p.nx * t.v, p.z + p.uz * t.u + p.nz * t.v, p.h + t.turn, (o) => DRAW[t.t](o, t.high));
}
export const solid = () => places.flatMap((p) => p.things.map((t) => { const x = p.x + p.ux * t.u + p.nx * t.v, z = p.z + p.uz * t.u + p.nz * t.v; return t.t === 'barrier' ? { x, z, h: p.h + t.turn, w: 0.88, d: 0.16, top: 1.02 } : { x, z, r: t.t === 'drum' ? 0.27 : 0.13, top: t.t === 'drum' ? 0.95 : 0.7 }; }));
