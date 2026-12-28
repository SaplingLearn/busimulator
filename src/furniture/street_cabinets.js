// Boxes of the street's wires. v: 0 the black louvred steel box a lamp post of the avenue stands in (lamp supply),
// 1 a grey-green phone cabinet with two doors on a low plinth, at the back of a walk, 2 the narrow phone pillar.
// (The signal cabinets at junctions are another thing: type 'cabinet' of src/street-furniture.js.)
// Lamp box 0.6 x 0.9 m: LOOK (docs/streets/central.md, nine of them on the avenue; which lamps exactly: by rule). The
// phone boxes: common sizes, number and places ESTIMATE. All blank.
import * as K from '../../tools/streets/kit.mjs';
import { rand } from './shared.js';
export const id = 'street_cabinets';
export const materials = {
  street_cabinets_black: { color: 0x1d1f21, kind: 'paint', vary: 0.05 }, street_cabinets_rub: { color: 0x3a3d40, kind: 'paint', vary: 0.08 },
  street_cabinets_green: { color: 0x6f7a6c, kind: 'paint', vary: 0.05 }, street_cabinets_door: { color: 0x788375, kind: 'paint', vary: 0.05 },
  street_cabinets_roof: { color: 0x647063, kind: 'paint', vary: 0.05 }, street_cabinets_pillar: { color: 0x8a8f85, kind: 'paint', vary: 0.05 },
  street_cabinets_over: { color: 0x858c80, kind: 'paint', vary: 0.06 },    // painted over, where something was scrawled
  street_cabinets_dirt: { color: 0x6b675f, kind: 'soil', vary: 0.1 }, street_cabinets_rust: { color: 0x7a5038, kind: 'iron', vary: 0.12 },
};
/** Width along the kerb, depth, height. */
export const SIZE = [[0.6, 0.6, 0.92], [1.22, 0.46, 1.32], [0.26, 0.22, 1.02]];
export const PLINTH = 0.09;
const q = (o, m, x0, x1, y0, y1, z) => o.quad(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
export const types = { streetbox: { size: 0.4, solid: (it) => [SIZE[it.v][0] / 2, SIZE[it.v][1] / 2, SIZE[it.v][2]],
  mid(o, v) {
    const [w, d, h] = SIZE[v];
    if (v === 0) {
      K.box(o, 'street_cabinets_black', w, h - 0.03, d, { bevel: 0, open: '-y +y' }); K.box(o, 'street_cabinets_black', w + 0.03, 0.03, d + 0.03, { bevel: 0, at: [0, h - 0.03, 0] });
      for (let k = 0; k < 4; k++) o.put([0, 0, 0], [0, (k * Math.PI) / 2, 0], () => { for (const y of [0.22, 0.6]) q(o, 'gap_dark', -0.2, 0.2, y, y + 0.16, w / 2 + 0.004); });
    } else if (v === 1) {
      K.box(o, 'concrete', w + 0.08, PLINTH, d + 0.08, { bevel: 0 }); K.box(o, 'street_cabinets_green', w, h - PLINTH - 0.05, d, { bevel: 0, open: '-y +y', at: [0, PLINTH, 0] });
      K.box(o, 'street_cabinets_roof', w + 0.05, 0.05, d + 0.05, { bevel: 0, open: '', at: [0, h - 0.05, 0] });
      for (const s of [-1, 1]) q(o, 'street_cabinets_door', s * 0.3 - 0.285, s * 0.3 + 0.285, PLINTH + 0.05, h - 0.09, d / 2 + 0.014);
      q(o, 'gap_dark', -0.012, 0.012, PLINTH + 0.05, h - 0.09, d / 2 + 0.004);
    } else {
      K.box(o, 'street_cabinets_pillar', w, h - 0.03, d, { bevel: 0, open: '-y +y' }); K.box(o, 'street_cabinets_roof', w + 0.02, 0.03, d + 0.02, { bevel: 0, open: '', at: [0, h - 0.03, 0] });
    }
  },
  far(o, v) { const [w, d, h] = SIZE[v]; K.box(o, ['street_cabinets_black', 'street_cabinets_green', 'street_cabinets_pillar'][v], w, h, d, { bevel: 0 }); },
} };

/** A railed front garden, a house's porch, the pier of a stoop: they are in the houses' detail file, of which nothing here knows. */
const TAKEN = [[435.8, -65.4], [-1321.3, -52.3], [941.4, 437.1]];
export function place(P) {
  // 1. round every so many lamps of the avenue, never two in one view
  const looks = (P.R?.lamps ?? []).filter((l) => l.look === 'avenue' && !l.layer), done = [];
  for (const [x, z, kind] of P.lamps ?? []) {
    if (kind === 1 || rand(id, x, z, 'box') > 0.3 || !P.commAve(x, z) || done.some((d) => Math.hypot(d[0] - x, d[1] - z) < 105)) continue;
    const s = P.street(x, z); if (!s || s.d < 0.36 || s.d > 2.4 || !looks.some((l) => Math.hypot(l.x - x, l.z - z) < 1)) continue; // its own half depth and a hand's breadth behind the kerb
    const h = P.headingOf(x - s.x, z - s.z), corners = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => P.local(x, z, h, a * 0.32, b * 0.32));
    if (!corners.every(([a, b]) => P.level(a, b)) || (P.walk(x, z)?.d ?? 9) < 0.75) continue; // its box must leave the walk open
    P.addBox('streetbox', x, z, h, 0, 0.6, 0.6); done.push([x, z]);
  }
  // 2. at the back of the walks of the side streets, near a corner of the building, its back to the wall
  const boxes = [];
  for (const p of P.fronts(6, 0.18)) {
    if (TAKEN.some(([x, z]) => Math.hypot(p.x - x, p.z - z) < 8) || p.main || p.corner > 3.5 || p.corner < 0.9 || p.deep < 2.7 || boxes.some((b) => Math.hypot(b.x - p.x, b.z - p.z) < 95)) continue;
    const v = rand(id, p.x, p.z, 'kind') < 0.55 ? 1 : 2, [w, d] = SIZE[v], back = p.deep - d / 2 - 0.09, x = p.x + p.nx * back, z = p.z + p.nz * back, h = P.headingOf(-p.nx, -p.nz); // it looks at the street
    if (!P.room(x, z, h, w + 0.02, d, { apart: 0.2 }) || P.opening(p.x + p.nx * p.deep, p.z + p.nz * p.deep, w / 2) || P.collision.solidAt(p.x + p.nx * (p.deep + 0.4), p.z + p.nz * (p.deep + 0.4))?.plain) continue; // (of the plain houses nobody knows the doors)
    P.addBox('streetbox', x, z, h, v, w, d); boxes.push({ x, z });
  }
}
