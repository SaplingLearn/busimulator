// Bike-share stations. Items: 'dock' one dock (v 1: another stands back to back with it), +z is the side its bike stands on (a bike's middle is 0.75 in front);
// 'dockplate' the steel plates under one row (it.n places long, it.two: docks back to back on them), 'dockpay' the
// pay post, which takes the place of one dock, 'dockmap' the map panel at the end of the row. `station` is the same
// for all of one station. All faces blank: no operator, sponsor or lettering.
// Sizes: docs/streets/furniture.md 1.3; shape of a dock: city sign photo P38 (Boylston St), looked at only.
import { METCALF_DOCKS } from '../metcalf-plaza.js';
import * as K from '../../tools/streets/kit.mjs';
import { BIKE_SHARE } from './shared.js';
export const id = 'bike_docks';
export const materials = {
  bike_docks_silver: { color: 0x9ba0a4, kind: 'metal', vary: 0.03 }, bike_docks_silver_dark: { color: 0x7d8387, kind: 'metal', vary: 0.03 },
  bike_docks_plate: { color: 0x3a3d41, kind: 'metal', vary: 0.03 }, bike_docks_wear: { color: 0x54585c, kind: 'metal', vary: 0.03 },
  bike_docks_cap: { color: BIKE_SHARE.cap, kind: 'paint', vary: 0.02 }, bike_docks_head: { color: BIKE_SHARE.head, kind: 'paint', vary: 0.02 }, bike_docks_screen: { color: 0x20282e, kind: 'paint', vary: 0 }, bike_docks_lamp: { color: 0x86c79a, kind: 'paint', vary: 0 },
  bike_docks_solar: { color: 0x22262b, kind: 'paint', vary: 0 }, bike_docks_map: { color: 0xd9dcd6, kind: 'paint', vary: 0.01 }, bike_docks_pale: { color: BIKE_SHARE.pale, kind: 'paint', vary: 0.01 }, bike_docks_map_green: { color: 0xbccfb0, kind: 'paint', vary: 0.01 },
};
/** Metres. plate: four places long; T its thickness. pair: how far a dock stands off the middle when two are back to back. */
export const SIZE = { pitch: 0.7625, plate: 3.05, deep: 0.91, T: 0.04, edge: 0.05, top: 0.8, off: 0.3, pair: 0.153, bike: 1.64, kerb: 0.61 };
export const PITCH = SIZE.pitch;
/** The body of a dock: rear upright, front sloping out to a wide foot. [half width, z rear, z front, y] from the bottom. */
export const BODY = [[0.105, -0.15, 0.2, SIZE.T], [0.095, -0.15, 0.155, 0.2], [0.078, -0.15, 0.07, SIZE.top]];

const body = (o, rings) => {
  const c = rings.map(([w, a, b, y]) => [[-w, y, b], [w, y, b], [w, y, a], [-w, y, a]]), n = c.length - 1;
  for (let i = 0; i < n; i++) for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; o.quad('bike_docks_silver', c[i][k], c[i][j], c[i + 1][j], c[i + 1][k]); }
  o.quad('bike_docks_silver', ...c[n]);
};
function dockMid(o) {                                                                     // 20
  body(o, [BODY[0], BODY[2]]);
  o.quad('gap_dark', [0.03, 0.1, -0.152], [-0.03, 0.1, -0.152], [-0.03, 0.74, -0.152], [0.03, 0.74, -0.152]);
  o.quad('gap_dark', [-0.03, 0.05, 0.201], [0.03, 0.05, 0.201], [0.03, 0.72, 0.0885], [-0.03, 0.72, 0.0885]);
  o.quad('bike_docks_cap', [-0.055, 0.802, 0.03], [0.055, 0.802, 0.03], [0.055, 0.802, -0.12], [-0.055, 0.802, -0.12]);
  o.quad('rubber', [-0.08, 0.72, 0.13], [0.08, 0.72, 0.13], [0.078, 0.803, 0.06], [-0.078, 0.803, 0.06]);
  o.quad('rubber', [0.08, 0.72, 0.085], [-0.08, 0.72, 0.085], [-0.08, 0.72, 0.13], [0.08, 0.72, 0.13]);
}
/** the plates seen from afar: one slab with sloped edges */
function plateMid(o, v, it) {
  const L = it.n * PITCH / 2, D = SIZE.deep / 2, e = SIZE.edge, T = SIZE.T, a = [[-L, 0, D], [L, 0, D], [L, 0, -D], [-L, 0, -D]], b = [[-L + e, T, D - e], [L - e, T, D - e], [L - e, T, -D + e], [-L + e, T, -D + e]];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; o.quad('bike_docks_plate', a[k], a[j], b[j], b[k]); }
  o.quad('bike_docks_plate', ...b);
}
const rowBox = (o, n, z) => K.box(o, 'bike_docks_silver_dark', n * PITCH - 0.55, SIZE.top - 0.06, 0.2, { bevel: 0, at: [0, 0, z] });
function payMid(o) {                                                                      // about 70
  K.box(o, 'bike_docks_silver', 0.4, 1.66, 0.24, { bevel: 0, open: '-y +y', at: [0, SIZE.T, 0] });
  o.quad('bike_docks_silver_dark', [-0.17, 0.12, 0.122], [0.17, 0.12, 0.122], [0.17, 0.78, 0.122], [-0.17, 0.78, 0.122]);
  o.quad('plastic_black', [-0.17, 0.94, 0.122], [0.17, 0.94, 0.122], [0.17, 1.54, 0.122], [-0.17, 1.54, 0.122]);
  o.quad('bike_docks_pale', [-0.12, 1.3, 0.127], [0.12, 1.3, 0.127], [0.12, 1.48, 0.127], [-0.12, 1.48, 0.127]);
  o.quad('bike_docks_wear', [-0.125, 1.01, 0.127], [0.14, 1.01, 0.127], [0.14, 1.19, 0.127], [-0.125, 1.19, 0.127]);
  K.box(o, 'bike_docks_head', 0.42, 0.3, 0.26, { bevel: 0, open: '-y', at: [0, 1.7, 0] });
  o.quad('bike_docks_silver_dark', [0.15, 0.2, -0.122], [-0.15, 0.2, -0.122], [-0.15, 0.9, -0.122], [0.15, 0.9, -0.122]);
  K.box(o, 'bike_docks_silver', 0.07, 1.26, 0.07, { bevel: 0, at: [0, 2, -0.03] });
  solar(o);
}
/** the solar panel on the mast's top, leaning to its front, top edge at 3.4 [12] */
export function solar(o, frame = 0) { o.put([0, 3.27, -0.03], [0.5, 0, 0], () => { K.box(o, 'bike_docks_silver', 0.66, 0.035, 0.52, { bevel: 0, open: '' }); const w = 0.33 - 0.02 - frame, d = 0.26 - 0.02 - frame; o.quad('bike_docks_solar', [-w, 0.037, d], [w, 0.037, d], [w, 0.037, -d], [-w, 0.037, -d]); }); }
function mapMid(o) {
  for (const s of [-1, 1]) K.box(o, 'bike_docks_silver', 0.06, 1.9, 0.06, { bevel: 0, at: [s * 0.42, 0, 0] });
  K.box(o, 'bike_docks_silver', 0.78, 1.3, 0.05, { bevel: 0, open: '-x +x', at: [0, 0.56, 0] });
  for (const s of [1, -1]) o.put([0, 0, 0], s < 0 ? [0, Math.PI, 0] : null, () => {
    o.quad('bike_docks_map', [-0.35, 0.62, 0.027], [0.35, 0.62, 0.027], [0.35, 1.8, 0.027], [-0.35, 1.8, 0.027]);
    o.quad('bike_docks_head', [-0.35, s > 0 ? 1.5 : 1.62, 0.03], [0.35, s > 0 ? 1.5 : 1.62, 0.03], [0.35, 1.8, 0.03], [-0.35, 1.8, 0.03]);
    if (s > 0) for (const [x0, x1, y0, y1] of [[-0.28, -0.08, 0.98, 1.16], [0.1, 0.3, 1.26, 1.4]]) o.quad('bike_docks_map_green', [x0, y0, 0.03], [x1, y0, 0.03], [x1, y1, 0.03], [x0, y1, 0.03]);
  });
}
export const types = {
  dock: { size: 0.2, solid: [0.11, 0.17, 0.8], mid: dockMid },
  dockplate: { size: 0, solid: null, each: true, mid: plateMid, far(o, v, it) { K.box(o, 'bike_docks_plate', it.n * PITCH, SIZE.T, SIZE.deep, { bevel: 0 }); if (it.docks) o.put([it.shift, 0, 0], null, () => rowBox(o, it.docks, it.two ? 0 : -SIZE.off)); } },
  dockpay: { size: 0.25, solid: [0.22, 0.14, 2], mid: payMid, far(o) { K.box(o, 'bike_docks_silver', 0.4, 2, 0.24, { bevel: 0 }); K.box(o, 'bike_docks_solar', 0.6, 0.2, 0.46, { bevel: 0, at: [0, 3.16, -0.03] }); K.bar(o, 'bike_docks_silver', [0, 2, 0], [0, 3.2, 0], 0.07, 0.07, { ends: false }); } },
  dockmap: { size: 0.2, solid: [0.45, 0.04, 1.9], mid: mapMid, far(o) { K.box(o, 'bike_docks_map', 0.86, 1.35, 0.06, { bevel: 0, at: [0, 0.55, 0] }); } },
};

/** The operator's live station list, read 2026-12-22 (docs/streets/furniture.md section 4): [docks, x, z]. It is newer than the
 * city's list of P.R.docks, which has older sizes for two of these (19 for 43, 27 for 52) and lacks three. */
const LIVE = [[27, -1342, -251.4], [19, -1339.3, -212.5], [19, -1298.6, -356.7], [15, -1161.9, 457.1], [15, -1131, -172.1], [15, -947.9, -188.1], [19, -181.4, -635.3], [11, -64, -45.1],
  [15, 17.5, 422.9], [15, 180.7, 306.8], [53, 292.2, -622.9], [16, 302, 16], [15, 559.3, 474.5], [19, 569, 56], METCALF_DOCKS, [52, 602.5, 295.2], [15, 836.2, 594.8],
  // (Deerfield Street: 19 along the car park's wall, backs to it, in every air photo from 2021 to 2025. The list has 43 by now: where the others stand is NOT RESOLVED, none is made up)
  [19, 832.1, 80.3, 1.907],
  [27, 862.1, 143.9], [15, 965.5, 86.7], [15, 987.3, 466], [19, 1453.6, -91.9]];
export const stations = () => LIVE.map(([n, x, z, h]) => ({ x, z, n, h }));

/** One row of plates: n docks, two: back to back, pay: with the pay post and the map panel. Its box, bikes included. */
function rowOf(n, two, pay) {
  const cols = Math.ceil((n + (pay ? 1 : 0)) / (two ? 2 : 1)), places = Math.ceil(cols / 2) * 2, extra = pay ? 0.35 : 0;   // plates come in fours and twos
  return { n, two, pay, places, w: places * PITCH + extra, d: two ? 2 * (SIZE.pair + SIZE.bike) : SIZE.bike + 0.16, cx: extra / 2, cz: two ? 0 : (SIZE.bike - 0.16) / 2 };
}
const box = (P, r, s) => { const [x, z] = P.local(s.x, s.z, s.h, r.cx, r.cz); return { x, z, h: s.h, w: r.w / 2, d: r.d / 2 }; };
/** do two boxes come nearer than g metres to each other? */
function meet(a, b, g) {
  for (const h of [a.h, a.h + Math.PI / 2, b.h, b.h + Math.PI / 2]) {
    const ux = Math.cos(h), uz = -Math.sin(h), half = (q) => Math.abs(ux * Math.cos(q.h) - uz * Math.sin(q.h)) * q.w + Math.abs(ux * Math.sin(q.h) + uz * Math.cos(q.h)) * q.d;
    if (Math.abs((a.x - b.x) * ux + (a.z - b.z) * uz) > half(a) + half(b) + g) return false;
  }
  return true;
}
/** Free all over? P.room lays round discs in a box and leaves its corners out: the two long edges are looked at again. */
function fits(P, b) {
  // no trunk in the row, nor the kerbed bed round one
  const c = Math.cos(b.h), s = Math.sin(b.h), T = P.ground.trees ?? [];
  for (let i = 0; i + 1 < T.length; i += 2) { const x = T[i] - b.x, z = T[i + 1] - b.z; if (Math.abs(x) < 25 && Math.abs(z) < 25 && Math.abs(x * c - z * s) < b.w + 1.15 && Math.abs(x * s + z * c) < b.d + 1.15) return false; }
  const o = { walkOk: false, apart: 0.2 }; if (!P.room(b.x, b.z, b.h, 2 * b.w, 2 * b.d, o)) return false;
  return [-1, 1].every((s) => P.room(...P.local(b.x, b.z, b.h, 0, s * (b.d - 0.2)), b.h, 2 * b.w, 0.4, o));
}
/** How green is it there, 0 to 1: the share of a row's plates and bikes on mapped grass (in plazas that is a planted bed). */
function green(P, b) {
  const near = (P.ground.areas?.grass ?? []).filter((g) => { const o = g[0]; let a = Infinity, c = -Infinity, e = Infinity, f = -Infinity; for (let i = 0; i < o.length; i += 2) { a = Math.min(a, o[i]); c = Math.max(c, o[i]); e = Math.min(e, o[i + 1]); f = Math.max(f, o[i + 1]); } const r = Math.hypot(b.w, b.d); return b.x > a - r && b.x < c + r && b.z > e - r && b.z < f + r; });
  let n = 0; if (near.length) for (let i = -4; i <= 4; i++) for (const j of [-0.9, 0, 0.9]) { const [x, z] = P.local(b.x, b.z, b.h, (i / 4) * b.w, j * b.d); if (near.some((g) => P.inRings(g, x, z))) n++; }
  return n / 27;
}
const REACH = 26;
/** The free place for a row nearest to (x0, z0): along the street or across it, against the kerb where one is near. */
function find(P, r, x0, z0, limit, others) {
  let best = null;
  for (let d = 0; d <= Math.min(limit, REACH); d += d < 6 ? 0.5 : 1) {
    if (best && d - 3 > best.cost) break;
    const n = d ? Math.max(8, Math.ceil(d * 4)) : 1;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, px = x0 + Math.cos(a) * d, pz = z0 + Math.sin(a) * d, st = P.street(px, pz); if (!st) continue;
      const h0 = P.headingOf(px - st.x, pz - st.z);
      for (const [turn, dear] of [[0, 0], [Math.PI, 3], [Math.PI / 2, 2], [-Math.PI / 2, 2]]) {
        if (r.two && (turn === Math.PI || turn < 0)) continue;
        const h = h0 + turn, back = turn ? 0 : r.two ? r.d / 2 : 0.16;                    // from the row's line to its kerb side
        for (const snap of turn ? [false] : [true, false]) {
          let x = px, z = pz;                                                              // the middle of the docks
          if (snap) { const by = SIZE.kerb + back - st.d; if (Math.abs(by) > 1.5) continue; x += Math.sin(h0) * by; z += Math.cos(h0) * by; }
          let cost = Math.hypot(x - x0, z - z0) + dear + (snap ? 0 : 1); if (best && cost >= best.cost) continue;
          const s = { x, z, h }, b = box(P, r, s);
          if (!P.level(x, z) || others.some((q) => meet(b, q, 0.6)) || !fits(P, b)) continue;
          cost += 8 * green(P, b); if (best && cost >= best.cost) continue;
          best = { ...s, cost, b };
        }
      }
    }
  }
  return best;
}
/** The best way to stand n docks near a record: one row, back to back, or both in two or three pieces. */
function layout(P, s) {
  let best = null;
  for (const [parts, two, dear] of [[1, false, 0], [1, true, 1], [2, true, 3], [2, false, 3], [3, true, 6], [3, false, 6]]) {
    if (s.n / parts < 5) continue;
    const rows = []; let left = s.n, cost = dear, ok = true;
    for (let k = 0; k < parts && ok; k++) {
      let n = Math.round(left / (parts - k)); if (k === 0 && parts > 1) n = Math.min(left, Math.ceil((n + 1) / 4) * 4 - 1); left -= n;
      const r = rowOf(n, two, k === 0), q = find(P, r, s.x, s.z, best ? best.cost + 4 : REACH, rows.map((e) => e.at.b));
      if (q) { rows.push({ r, at: q }); cost += (q.cost * n) / s.n; } else ok = false;
    }
    if (ok && (!best || cost < best.cost)) best = { rows, cost };
  }
  return best;
}
/** A row whose place and heading (its bikes' side) are known. */
const known = (P, s) => { const r = rowOf(s.n, false, true); return { rows: [{ r, at: { x: s.x, z: s.z, h: s.h, b: box(P, r, s) } }], cost: 0 }; };
export function place(P) {
  for (const s of stations(P)) {
    const l = s.h === undefined ? layout(P, s) : known(P, s), key = P.items.length; let sx = 0, sz = 0;
    if (!l) { P.tally('station', null); continue; }
    for (const { r, at } of l.rows) {
      const to = (a, b) => P.local(at.x, at.z, at.h, a, b), col = (k) => (k - (r.places - 1) / 2) * PITCH, side = r.two ? Math.ceil((r.n + (r.pay ? 1 : 0)) / 2) - (r.pay ? 1 : 0) : r.n, payAt = r.places - 1;
      P.addBox('dockplate', ...to(0, r.two ? 0 : SIZE.off), at.h, 0, r.places * PITCH, SIZE.deep, { n: r.places, two: r.two, docks: r.two ? Math.max(side, r.n - side) : side, shift: (col(0) + col(Math.max(side, r.n - side) - 1)) / 2, station: key });
      for (let k = 0; k < r.n; k++) { const back = k >= side, [x, z] = to(col(back ? k - side : k), r.two ? (back ? -SIZE.pair : SIZE.pair) : 0); P.add('dock', x, z, at.h + (back ? Math.PI : 0), r.two ? 1 : 0, { station: key }); for (const b of [0.55, 1.1]) P.keep(...P.local(x, z, at.h + (back ? Math.PI : 0), 0, b), 0.3); /* its bike's ground */ sx += x; sz += z; }
      if (r.pay) { P.add('dockpay', ...to(col(payAt), r.two ? SIZE.pair - 0.05 : 0), at.h, 0, { station: key }); P.add('dockmap', ...to((r.places * PITCH) / 2 + 0.2, r.two ? 0 : SIZE.off), at.h + Math.PI / 2, 0, { station: key }); }
    }
    P.tally('station', { d: Math.hypot(sx / s.n - s.x, sz / s.n - s.z), rows: l.rows });
  }
}
