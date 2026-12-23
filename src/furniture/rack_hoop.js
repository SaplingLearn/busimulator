// Bike hoops of the university's frontages and the planted kerb beds. The hoop stands in the plane of its x.
// Also where every recorded bike rack stands and how its group is laid out (rack_ring.js uses it too).
import * as K from '../../tools/streets/kit.mjs';
export const id = 'rack_hoop';
export const materials = {
  rack_hoop_black: { color: 0x17181a, kind: 'paint', vary: 0.03 },
  rack_hoop_scuff: { color: 0x85898b, kind: 'paint', vary: 0.08 },  // paint worn thin at the bend
  rack_hoop_dirt: { color: 0x55473c, kind: 'plain', vary: 0.05 },   // the ring of dirt where a leg meets the brick
};
/** 0.42 wide and 0.90 tall outside, tube 0.06; R: the bend's middle line, y: where the legs end and it begins. */
export const SIZE = { w: 0.42, h: 0.9, r: 0.03, R: 0.18, y: 0.69 };
/** The middle line of the tube with its bend in n pieces: leg, bend, leg, without a break. */
export const line = (n, foot = 0) => [[-SIZE.R, foot, 0], ...Array.from({ length: n + 1 }, (_, k) => { const a = (k / n) * Math.PI; return [-SIZE.R * Math.cos(a), SIZE.y + SIZE.R * Math.sin(a), 0]; }), [SIZE.R, foot, 0]];
export const types = { rack: { size: 0.3, solid: [0.22, 0.03, 0.9],
  mid(o) { K.tube(o, 'rack_hoop_black', line(5), 0.031, { n: 4, caps: '' }); },
  far(o) { // two thin legs and what joins them: an arch from the front, a post from the side
    const m = 'rack_hoop_black', a = 0.15, b = 0.215, z = 0.03;
    for (const s of [-1, 1]) o.put([s * SIZE.R, 0, 0], null, () => K.lathe(o, m, [[0.036, 0], [0.036, 0.76]], { n: 3, cap: false, spin: s > 0 ? 0 : Math.PI }));
    for (const s of [-1, 1]) K.face(o, m, [-b, 0.74, s * z * 0.3], [b, 0.74, s * z * 0.3], [a - 0.03, 0.9, 0], [-a + 0.03, 0.9, 0], [0, 0, s]);
  },
} };

/** A parked bike: length, width it needs, and how far its middle line stands from the rack. */
export const BIKE = { l: 1.75, w: 0.5, off: 0.27 };
/** 'hoop' or 'ring' at a recorded place: the city's ring posts stand at its own kerbs; hoops stand on the avenue, on
 *  plazas and well away from any kerb (the university's own ground), and in the other two towns. */
export const rackKind = (P, p) => (P.commAve(p.x, p.z, 30) || P.onPlaza(p.x, p.z) || P.town(p.x, p.z) !== 'boston' || !((P.street(p.x, p.z)?.d ?? 9) < 5) ? 'hoop' : 'ring');
/** Which sides (-z, +z of the item) have room for a bike beside a rack at (x, z). */
const sidesOf = (P, x, z, h) => [-1, 1].map((s) => { const [a, b] = P.local(x, z, h, 0, s * BIKE.off); const [c, d] = P.local(x, z, h, 0, s * 0.95); return P.room(a, b, h, BIKE.l, BIKE.w, { apart: 0.1 }) && P.collision.isFree(c, d, 0.35); }); // (and one can get on it)

/** Recorded racks of one kind: n bikes want n / 2 stands. `ways`: how a group may stand, the usual way first:
 *  { across: hoops square to the kerb, side by side; pitch; cost }. Of the places within reach the one that
 *  holds most bikes clear of the road, the cycle track and the walking line wins, the nearest among equals. */
export function placeRacks(P, kind, { t, ways, most, kerb = 0 }) {
  for (const p of P.R?.racks ?? []) {
    if (rackKind(P, p) !== kind || (P.places?.racks ?? []).some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 1.5)) continue;
    const s = P.street(p.x, p.z) ?? P.walk(p.x, p.z), ux = s?.ux ?? 1, uz = s?.uz ?? 0;
    // away from the street: the side of its line the record is on
    let nx = -uz, nz = ux; if (s && (p.x - s.x) * nx + (p.z - s.z) * nz < 0) { nx = -nx; nz = -nz; }
    const paved = P.onPlaza(p.x, p.z); // off the plaza's paving may be under an open arcade
    const base = P.headingOf(nx, nz), want = Math.max(1, Math.min(most, Math.round((p.n || 4) / 2)));
    // where its middle may go: b away from the street, a along it; a post belongs `kerb` from the kerb
    const spots = [], snap = kerb && s && Math.abs(kerb - s.d) <= 2.2 ? kerb - s.d : 0;
    for (let b = -2.1; b <= 2.11; b += 0.3) for (const a of [0, 0.7, -0.7, 1.4, -1.4, 2.1, -2.1]) { const bb = b + (snap - Math.round(snap / 0.3) * 0.3), d = Math.hypot(a, bb); if (d < 2.21) spots.push({ a, b: bb, cost: Math.abs(bb - snap) * (snap ? 1.2 : 0.5) + Math.abs(a) * 0.3 }); }
    if (!snap) spots.push({ a: 0, b: 0, cost: 0 });
    spots.sort((q, w) => q.cost - w.cost);
    let best = null;
    for (const w of ways) for (const c of spots) {
      if (best && 2 * want - c.cost - w.cost <= best.score) break; // no later one can be better
      const x = p.x + ux * c.a + nx * c.b, z = p.z + uz * c.a + nz * c.b, h = base + (w.across ? Math.PI / 2 : 0), group = []; let bikes = 0;
      if (!P.stands(x, z, 0.12, false, 0.3)) continue;
      const reach = Math.ceil(want / 2) + 1;
      for (let k = 0; k <= reach && group.length < want; k++) for (const g of k ? [1, -1] : [0]) {
        if (group.length >= want) break;
        const gx = x + ux * k * w.pitch * g, gz = z + uz * k * w.pitch * g; if (!P.stands(gx, gz, 0.12, false, 0.3) || (paved && !P.onPlaza(gx, gz))) continue;
        const side = sidesOf(P, gx, gz, h), n = side[0] + side[1]; if (!n && group.length) continue;
        group.push({ x: gx, z: gz, side }); bikes += n;
      }
      const score = bikes - c.cost - w.cost; if (!best || score > best.score) best = { score, group, h, d: Math.hypot(c.a, c.b) };
    }
    if (!best) { const q = P.settle(p.x, p.z, 0.15); if (q) best = { group: [{ x: q.x, z: q.z, side: [false, false] }], h: base, d: q.d }; }
    P.tally('rack', best && { d: best.d < 0.05 ? 0 : best.d });
    // its bikes' ground is taken as well, so that nothing is put there later
    for (const g of best?.group ?? []) if (g.side[0] || g.side[1]) P.addBox(t, g.x, g.z, best.h, 0, BIKE.l, 0.5, { side: g.side }); else P.add(t, g.x, g.z, best.h, 0, { side: g.side });
  }
}
export function place(P) {
  // the hoops other code relies on (people-places.js): they stay where they are
  const open = (r, h) => [-1, 1].map((s) => [-0.7, 0, 0.7].every((a) => { const [x, z] = P.local(r.x, r.z, h, a, s * BIKE.off); return P.collision.isFree(x, z, 0.2); }) && (() => { const [x, z] = P.local(r.x, r.z, h, 0, s * 0.95); return P.collision.isFree(x, z, 0.35); })());
  for (const r of P.places?.racks ?? []) P.add('rack', r.x, r.z, r.h + Math.PI / 2, 0, { plaza: true, side: open(r, r.h + Math.PI / 2) });
  placeRacks(P, 'hoop', { t: 'rack', most: 10, ways: [{ across: true, pitch: 1.1, cost: 0 }, { across: false, pitch: 2.1, cost: 0.8 }] });
}
