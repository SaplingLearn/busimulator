// What one sees of the turnpike's viaduct (viaduct.js): the roadway with its lines and the barrier in the middle, the
// girders under it, the bank it stands on where it comes up, the faces where the bank ends. The barriers at its sides
// and the columns are drawn with the other flyovers' (bridges.js); the tracks' pit under it by cutting-draw.js.
//
//   drawViaduct(l, D, { K, set, strip, line, C })    l: the leg 'pike' of decks.js. u is to the right of the way
//                                                          out of town: north.

import { FIN } from './mesh-kit.js';
import { ASPHALT, BARRIER, WALL } from './cutting-draw.js';

const GIRDERS = [-13.6, -9.2, -4.6, 0, 4.6, 9.2, 13.6];

export function drawViaduct(l, D, { K, set, strip, line, C }) {
  const pt = (p, u, y) => [p.x + p.nx * u, y, p.z + p.nz * u], mid = (p) => l.gap(p.s) / 2;
  const pit = (p) => { const q = D.cut.find(p.x, p.z, 0.5); return q.in && q.sec.pit ? -q.l : null; }; // its north wall, in the viaduct's own u
  // the cutting's last station lies a little askew to this one: a metre of roadway over the wedge between them
  { const p = l.st[0], back = { ...p, x: p.x - p.tx, z: p.z - p.tz, y: p.y - 0.01, s: -1 }; set('main', FIN.asphalt, ASPHALT); strip(back, p, (o) => [[-o.l + 0.3, o.y + 0.005], [o.r - 0.3, o.y + 0.005]]); }
  for (let i = 0; i + 1 < l.st.length; i++) {
    const a = l.st[i], b = l.st[i + 1], open = D.isOpen(l, (a.s + b.s) / 2), early = a.s < l.open[0];
    set('main', FIN.asphalt, ASPHALT); strip(a, b, (p) => [[-p.l, p.y + 0.005], [p.r, p.y + 0.005]]);
    if (open || early) { // the slab from below (over the pit it is seen from the first metre on)
      set('main', FIN.concrete, C.concreteDark); strip(a, b, (p) => [[p.r, p.y - 0.3], [-p.l, p.y - 0.3]]);
      const beam = (u) => strip(a, b, (p) => [[u + 0.22, p.y - 0.3], [u + 0.22, p.y - l.thick], [u - 0.22, p.y - l.thick], [u - 0.22, p.y - 0.3]]);
      set('mid', FIN.concrete, C.concreteDark); for (const u of GIRDERS) beam(u);
      set('main', FIN.concrete, C.concrete); for (const e of early ? [-1] : [-1, 1]) strip(a, b, (p) => { const u = e * (p.r - 1.1); return e < 0 ? [[u, p.y - l.thick], [u, p.y - 0.3]] : [[u, p.y - 0.3], [u, p.y - l.thick]]; });
    }
    if (!open) { // the bank: a wall towards the river, at the far end on both sides
      set('main', FIN.concrete, WALL); strip(a, b, (p) => [[p.r - 0.02, p.y - 0.2], [p.r - 0.02, -0.3]]);
      if (!early) strip(a, b, (p) => [[-p.l + 0.02, -0.3], [-p.l + 0.02, p.y - 0.2]]);
      if (b.y > 1.2) { set('mid', FIN.concrete, C.concrete); for (const e of early ? [1] : [-1, 1]) K.box(pt(a, e * (a.r + 0.03), (a.y - 0.4) / 2), [0.12, Math.max(0.1, (a.y - 0.4) / 2), 0.07], [a.tx, a.tz], 'b'); }
    }
  }
  // where the bank ends: a face across, from the tracks' pit to the river side; at the far end all across
  const shut = D.station(l, l.open[0]), far = D.station(l, l.open[1]), w = pit(shut) ?? -shut.l;
  set('main', FIN.concrete, WALL);
  K.quad(pt(shut, shut.r, -0.3), pt(shut, w, -0.3), pt(shut, w, shut.y - 0.25), pt(shut, shut.r, shut.y - 0.25));
  K.quad(pt(far, -far.l, -0.3), pt(far, far.r, -0.3), pt(far, far.r, far.y - 0.25), pt(far, -far.l, far.y - 0.25));
  { const [[ax, az], [bx, bz]] = D.pikeSeam(), L = Math.hypot(bx - ax, bz - az); set('main', FIN.concrete, C.concrete); K.box([(ax + bx) / 2, 0.33, (az + bz) / 2], [L / 2 + 0.15, 0.53, 0.14], [(bx - ax) / L, (bz - az) / L]); }
  // the barrier in the middle, the lines
  for (let i = 0; i + 1 < l.st.length; i++) { set('main', FIN.concrete, C.concrete); strip(l.st[i], l.st[i + 1], (p) => BARRIER.map(([u, y]) => [-u, p.y + y])); }
  const end = l.length - 0.5;
  for (const e of [-1, 1]) {
    line(l, 0, end, (p) => e * (mid(p) - l.lane + 0.32), 0.13, C.yellow, 0.025, 8); line(l, 0, end, (p) => e * (mid(p) + l.lane - 0.32), 0.13, C.white, 0.025, 8);
    for (const d of [-3.4, 0, 3.4]) for (let s = 3; s + 3.2 < end; s += 16) line(l, s, s + 3.2, (p) => e * mid(p) + d, 0.12, C.white, 0.025, 8);
  }
  // joints of the deck over the columns
  set('close', FIN.steel, C.dark); for (const s of new Set(D.piers().filter((p) => p.leg === l).map((p) => p.s))) { const p = D.station(l, s), q = D.station(l, s + 0.14); strip(p, q, (o) => [[-o.l + 0.45, o.y + 0.014], [-0.32, o.y + 0.014]]); strip(p, q, (o) => [[0.32, o.y + 0.014], [o.r - 0.45, o.y + 0.014]]); }
}
