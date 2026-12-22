// Solar compactors. kindOf(v): 0 the pair (rubbish and recycling), 1 one alone, 2 the dark pair of the west end
// with posters on the street side too. v = kind + 3 * colour of the poster.
// Size READ from the maker's sheet, look from dated street photos (docs/streets/furniture.md, P8 to P13). No lettering.
export const id = 'compactors';
export const materials = {
  compactors_body: { color: 0x48454a, kind: 'paint', vary: 0.05 },   // the front panels
  compactors_dark: { color: 0x2a2c30, kind: 'paint', vary: 0.05 },   // the same in the west end
  compactors_frame: { color: 0x1f2023, kind: 'plastic', vary: 0.04 }, // moulded sides, edges
  compactors_lid: { color: 0x3b3c40, kind: 'plastic', vary: 0.05 },  // the top, sun-greyed
  compactors_solar: { color: 0x18222f, kind: 'glass', vary: 0.03 },
  compactors_blue: { color: 0x1f4694, kind: 'paint', vary: 0.04 },
  compactors_pale: { color: 0xc9ccce, kind: 'metal', vary: 0.03 },
  compactors_sky: { color: 0x3f9fce, kind: 'plain', vary: 0.03 },    // poster faces
  compactors_cream: { color: 0xdcdcd4, kind: 'plain', vary: 0.03 },
  compactors_green: { color: 0x5b9467, kind: 'plain', vary: 0.03 },
  compactors_navy: { color: 0x2a3c78, kind: 'plain', vary: 0.03 },
  compactors_ink: { color: 0x1c1e26, kind: 'plain', vary: 0.03 },
};
/** One unit (m); two stand 4 mm apart. lid: where the top begins; body: half depth under it. */
export const SIZE = { w: 0.635, d: 0.68, h: 1.264, gap: 0.004, lid: 1.135, body: 0.332 };
export const POSTER = { w: 0.46, h: 0.78, y: 0.7 };
/** The rounded top from the front edge over to the back: [z, y]. */
export const TOP = [[0.34, SIZE.lid], [0.336, 1.178], [0.308, 1.22], [0.225, 1.25], [-0.225, 1.25], [-0.308, 1.22], [-0.336, 1.178], [-0.34, SIZE.lid]];
const PITCH = (SIZE.w + SIZE.gap) / 2;
export const kindOf = (v) => v % 3;
/** Middle (x) of each unit: the first takes recycling. Seen from the front it stands on the left. */
export const unitsOf = (v) => (kindOf(v) === 1 ? [0] : [-PITCH, PITCH]);
/** The two flat colours of a poster: ground, band. */
export const posterOf = (v) => (kindOf(v) === 2 ? ['compactors_ink', 'compactors_navy', 'compactors_sky'] : [['compactors_sky', 'compactors_cream', 'compactors_green'], ['compactors_cream', 'compactors_sky', 'compactors_navy'], ['compactors_green', 'compactors_cream', 'compactors_sky']][Math.floor(v / 3) % 3]);
export const halfWidth = (v) => (kindOf(v) === 1 ? SIZE.w / 2 : PITCH + SIZE.w / 2);
/** Faces along a profile [[z, y], ...] (front, over, back) from x0 to x1. */
export function strip(o, mat, prof, x0, x1) { for (let i = 0; i + 1 < prof.length; i++) { const [z0, y0] = prof[i], [z1, y1] = prof[i + 1]; o.quad(mat, [x0, y0, z0], [x1, y0, z0], [x1, y1, z1], [x0, y1, z1]); } }
const rectAt = (o, mat, x0, x1, y0, y1, z) => o.quad(mat, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);

export const types = { compactor: { size: 0.42, solid: (it) => [halfWidth(it.v), SIZE.d / 2, SIZE.h],
  mid(o, v) {
    const H = halfWidth(v), west = kindOf(v) === 2, B = SIZE.body, C = posterOf(v), outline = [[B, 0], [B, SIZE.lid], ...TOP, [-B, SIZE.lid], [-B, 0]];
    strip(o, 'compactors_frame', [[B, 0], [B, SIZE.lid]], -H, H); strip(o, 'compactors_frame', [[-B, SIZE.lid], [-B, 0]], -H, H);
    strip(o, 'compactors_lid', TOP, -H, H);
    for (const s of [-1, 1]) o.put([s * H, 0, 0], [0, (s * Math.PI) / 2, 0], () => {
      o.poly('compactors_frame', [[-B, 0, 0], [B, 0, 0], [0.34, SIZE.lid, 0], [0.308, 1.22, 0], [0.225, 1.25, 0], [-0.225, 1.25, 0], [-0.308, 1.22, 0], [-0.34, SIZE.lid, 0]]);
      rectAt(o, C[0], -POSTER.w / 2, POSTER.w / 2, POSTER.y - POSTER.h / 2, POSTER.y + POSTER.h * 0.18, 0.012);
      rectAt(o, C[1], -POSTER.w / 2, POSTER.w / 2, POSTER.y + POSTER.h * 0.18, POSTER.y + POSTER.h / 2, 0.012);
    });
    unitsOf(v).forEach((x, i) => {
      rectAt(o, west ? 'compactors_dark' : 'compactors_body', x - 0.285, x + 0.285, 0.07, 1.115, B + 0.01);
      rectAt(o, i || west || kindOf(v) === 1 ? 'compactors_frame' : 'compactors_blue', x - 0.215, x + 0.215, 0.86, 1.065, B + 0.02);
      rectAt(o, 'compactors_pale', x - 0.18, x + 0.18, 1.0, 1.03, B + 0.045);
      rectAt(o, 'compactors_pale', x - 0.225, x + 0.225, 0.11, 0.2, B + 0.03);
      o.quad('compactors_solar', [x - 0.25, 1.264, 0.19], [x + 0.25, 1.264, 0.19], [x + 0.25, 1.264, -0.19], [x - 0.25, 1.264, -0.19]);
    });
    if (west) o.put([0, 0, -B], [0, Math.PI, 0], () => { rectAt(o, C[0], -H + 0.03, H - 0.03, 0.08, 0.82, 0.012); rectAt(o, C[1], -H + 0.03, H - 0.03, 0.82, 1.1, 0.012); rectAt(o, C[2], -0.02, 0.27, 0.16, 0.76, 0.022); });
  },
  far(o, v) {
    const H = halfWidth(v), west = kindOf(v) === 2, C = posterOf(v);
    strip(o, west ? 'compactors_dark' : 'compactors_body', [[0.335, 0], [0.335, 1.17]], -H, H);
    strip(o, 'compactors_lid', [[0.335, 1.17], [0.225, 1.25], [-0.225, 1.25], [-0.335, 1.17]], -H, H);
    strip(o, west ? 'compactors_ink' : 'compactors_frame', [[-0.335, 1.17], [-0.335, 0]], -H, H);
    for (const s of [-1, 1]) o.put([s * H, 0, 0], [0, (s * Math.PI) / 2, 0], () => { o.poly('compactors_frame', [[-0.335, 0, 0], [0.335, 0, 0], [0.335, 1.17, 0], [0, 1.25, 0], [-0.335, 1.17, 0]]); rectAt(o, west ? C[1] : C[0], -0.23, 0.23, 0.31, 1.09, 0.02); });
    if (kindOf(v) === 0) rectAt(o, 'compactors_blue', -PITCH - 0.215, -PITCH + 0.215, 0.85, 1.07, 0.36);
    if (west) o.put([0, 0, -0.335], [0, Math.PI, 0], () => rectAt(o, C[1], -H + 0.03, H - 0.03, 0.82, 1.1, 0.02));
  },
} };
/** The avenue's bins of the map are these pairs; elsewhere the city's own list of them. */
export function place(P) {
  for (const p of compactorPoints(P)) {
    const pair = p.pair, w = pair ? 1.274 : SIZE.w; let q = null;
    for (let d = 0; d <= 2.4 && !q; d += 0.2) for (let k = 0; k < (d ? 16 : 1) && !q; k++) {
      const x = p.x + Math.cos(k * Math.PI / 8) * d, z = p.z + Math.sin(k * Math.PI / 8) * d, h = P.facing(x, z);
      if (P.room(x, z, h, w, SIZE.d) && clearOfWalk(P, x, z, h, w / 2, SIZE.d / 2)) q = { x, z, d };
    }
    P.tally('compactor', q);
    if (q) P.addBox('compactor', q.x, q.z, P.facing(q.x, q.z), (pair ? (q.x < -900 ? 2 : 0) : 1) + 3 * Math.floor(P.hash01(Math.round(p.x), Math.round(p.z), 11) * 3), w, SIZE.d);
  }
}
/** P.room keeps discs clear of a walking line; a box has corners too: none nearer than 0.3 m to one. */
function clearOfWalk(P, x, z, h, a, b) {
  for (const u of [-1, 0, 1]) for (const w of [-1, 0, 1]) { const [px, pz] = P.local(x, z, h, u * a, w * b), l = P.walk(px, pz); if (l && l.d < 0.3) return false; }
  return true;
}
/** True for a bin of the map that is one of these. Also asked by litter_baskets.js. */
export const isCompactor = (P, p) => p.type === 0 || (p.z > -260 && P.commAve(p.x, p.z));
export function compactorPoints(P) {
  const out = [];
  for (const p of P.R?.bins ?? []) if (isCompactor(P, p)) { const near = out.find((q) => Math.hypot(q.x - p.x, q.z - p.z) < 5); if (near) { near.pair = true; continue; } out.push({ x: p.x, z: p.z, pair: p.type !== 0 || P.hash01(Math.round(p.x), Math.round(p.z), 5) < 0.6 }); }
  return out;
}
