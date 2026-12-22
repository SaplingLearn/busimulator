// Bike hoops of the university's frontages and the planted kerb beds. The hoop stands in the plane of its x.
import * as K from '../../tools/streets/kit.mjs';
export const id = 'rack_hoop';
export const materials = { rack_hoop_black: { color: 0x17181a, kind: 'paint', vary: 0.03 } };
const LINE = [[-0.195, 0, 0], [-0.195, 0.7, 0], ...[1, 2, 3, 4, 5].map((k) => [-0.195 * Math.cos((k * Math.PI) / 6), 0.7 + 0.17 * Math.sin((k * Math.PI) / 6), 0]), [0.195, 0.7, 0], [0.195, 0, 0]];
export const types = { rack: { size: 0.3, solid: [0.22, 0.03, 0.9],
  mid(o) { K.tube(o, 'rack_hoop_black', LINE, 0.03, { n: 4, caps: '' }); },
  far(o) { K.box(o, 'rack_hoop_black', 0.4, 0.88, 0.02, { bevel: 0 }); },
} };
/** 'hoop' or 'ring' (rack_ring.js) at a recorded place. */
export const rackKind = (P, p) => (P.commAve(p.x, p.z, 30) || P.onPlaza(p.x, p.z) || P.town(p.x, p.z) !== 'boston' ? 'hoop' : 'ring');
/** Recorded racks of one kind: n bikes want n / 2 stands, `pitch` apart along the street, standing along it or across it. */
export function placeRacks(P, kind, { t, pitch, across }) {
  for (const p of P.R?.racks ?? []) {
    if (rackKind(P, p) !== kind || (P.places?.racks ?? []).some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 1.5)) continue;
    const q = P.tally('rack', P.settle(p.x, p.z, 0.42)); if (!q) continue;
    const s = P.street(q.x, q.z) ?? P.walk(q.x, q.z), ux = s?.ux ?? 1, uz = s?.uz ?? 0, h = P.headingOf(-uz, ux) + (across ? Math.PI / 2 : 0);
    const want = Math.max(1, Math.min(10, Math.round((p.n || 4) / 2)));
    P.add(t, q.x, q.z, h);
    for (let k = 1, left = want - 1; k < want && left > 0; k++) for (const g of [1, -1]) { const x = q.x + ux * k * pitch * g, z = q.z + uz * k * pitch * g; if (left > 0 && P.stands(x, z, 0.32, false, 0)) { P.add(t, x, z, h); left--; } }
  }
}
export function place(P) {
  for (const r of P.places?.racks ?? []) P.add('rack', r.x, r.z, r.h + Math.PI / 2, 0, { plaza: true });
  placeRacks(P, 'hoop', { t: 'rack', pitch: 1.1, across: true });
}
