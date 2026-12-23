// A little litter, all of it blank: paper cups with and without lid, a crumpled napkin, a can, caps and cigarette ends.
// One thing in 15 to 25 m of kerb, more at bus stops and bins (docs/streets/planting.md 1.6, ESTIMATE).
import { lathe } from '../kit.mjs';
import { rand } from '../site.mjs';

export const id = 'litter';
export const order = 95;
export const loose = 1; // gives way where something else lies or a cell is full (tidy in bake.mjs)
export const budget = 500;
export const materials = { litter_sleeve: { color: 0xa88560, kind: 'plain', vary: 0.1 }, litter_can: { color: 0x9ba2a8, kind: 'metal', vary: 0.1 }, litter_end: { color: 0xc79a62, kind: 'plain', vary: 0.1 } };
const lying = [0, 0, Math.PI / 2];
const THINGS = [
  (o) => o.put([0, 0.036, 0], [0, 0, Math.PI / 2 - 0.12], () => lathe(o, 'paper', [[0.026, 0], [0.03, 0.03, 'litter_sleeve'], [0.036, 0.075], [0.04, 0.1, 'plastic_white'], [0.043, 0.1, 'plastic_white'], [0.041, 0.112, 'plastic_white']], { n: 7 })),
  (o) => o.put([0, 0.036, 0], [0, 0, Math.PI / 2 - 0.12], () => { lathe(o, 'paper', [[0.026, 0], [0.039, 0.1]], { n: 8, cap: false }); lathe(o, 'gap_dark', [[0.036, 0.09], [0, 0.0901]], { n: 7 }); }),
  (o) => { for (let i = 0; i < 7; i++) { const a = i * 0.9, r = 0.03 + 0.03 * rand('napkin', i), b = a + 0.9, q = 0.03 + 0.03 * rand('napkin', (i + 1) % 7), y = 0.02 + 0.035 * rand('napkin', i, 'y'); o.tri('paper', [Math.cos(a) * r, 0.002, -Math.sin(a) * r], [Math.cos(b) * q, 0.004, -Math.sin(b) * q], [0.01 * Math.cos(a), y, 0.01]); } },
  (o) => o.put([0, 0.032, 0], lying, () => lathe(o, 'litter_can', [[0.026, 0], [0.033, 0.008], [0.033, 0.108], [0.026, 0.12]], { n: 7 })),
];
const stub = (o, m, x0, x1) => { const r = 0.0045; o.quad(m, [x0, 0, r], [x1, 0, r], [x1, 2 * r, r * 0.5], [x0, 2 * r, r * 0.5]); o.quad(m, [x1, 0, -r], [x0, 0, -r], [x0, 2 * r, -r * 0.5], [x1, 2 * r, -r * 0.5]); o.quad(m, [x0, 2 * r, r * 0.5], [x1, 2 * r, r * 0.5], [x1, 2 * r, -r * 0.5], [x0, 2 * r, -r * 0.5]); };
const small = (o, v) => { for (let i = 0; i < 3; i++) o.put([0.35 * (rand('butt', v, i) - 0.5), 0.001 * i, 0.22 * (rand('butt', v, i, 'z') - 0.5)], [0, rand('butt', v, i, 't') * 6, 0], () => { stub(o, 'paper', 0, 0.024); stub(o, 'litter_end', 0.024, 0.036); }); };

export function build(S, out) {
  const taken = new Set();
  const put = (x, z, w) => { const k = `${Math.round(x / 2)},${Math.round(z / 2)}`; if (taken.has(k) || S.slope(x, z) || !S.free(x, z, 0.06)) return; taken.add(k); const q = S.rand(id, x, z, w); out.stand(x, z, q * 40, (o) => (q < 0.45 ? small(o, Math.floor(q * 9)) : THINGS[Math.floor((q - 0.45) / 0.55 * 4)](o))); };
  for (const kerb of S.kerbs) { // blown against the kerb
    if (kerb.layer !== 0 || kerb.length < 8 || kerb.kind !== 'street' || !kerb.w || /^trunk|^motorway/.test(kerb.cls)) continue;
    S.along(kerb, 14, ({ x, z, nx, nz, gap }) => { if (gap || S.zone(x, z) === 'far' || S.rand(id, x, z) > (kerb.main ? 0.55 : 0.3)) return; const d = 0.08 + 0.16 * S.rand(id, x, z, 'd'); if (S.surface(x - nx * d, z - nz * d) === 'carriageway') put(x - nx * d, z - nz * d, 'kerb'); }, 4);
  }
  for (const f of S.furniture) if ((f.t === 'bin' || f.t === 'recycle') && S.rand(id, f.x, f.z) < 0.55) { const a = 6.28 * S.rand(id, f.x, f.z, 'a'), x = f.x + Math.cos(a) * 0.62, z = f.z + Math.sin(a) * 0.62; if (S.y(x, z) === S.y(f.x, f.z)) put(x, z, 'bin'); }
  for (const s of S.stops) for (let k = 0; k < 4; k++) { const a = 6.28 * S.rand(id, s.x, s.z, k), d = 1 + 2.5 * S.rand(id, s.z, s.x, k), x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (S.surface(x, z) === 'sidewalk') put(x, z, 'stop'); }
}
