// Bike-share stations. Items: 'dock' one dock (v 0: the older one, two cheeks with the wheel between them; v 1: the newer round
// pillar), +z is the side its bike stands on (a bike's middle is 0.75 in front, so its front wheel stands IN the dock and looks out behind it);
// 'dockplate' the steel plates under one row (it.n places long, it.two: docks back to back on them), 'dockpay' the
// pay post, which takes the place of one dock, 'dockmap' the map panel at the end of the row. `station` is the same
// for all of one station. Colours and shapes of the real ones; no name, sponsor's mark or lettering of the operator: where they
// have one there is a plain field. What was looked at: refs/survey/bike-share.md; sizes: docs/streets/furniture.md 1.3.
import { METCALF_DOCKS } from '../metcalf-plaza.js';
import * as K from '../../tools/streets/kit.mjs';
import { BIKE_SHARE as C } from './shared.js';
export const id = 'bike_docks';
const paint = (color, vary = 0.01) => ({ color, kind: 'paint', vary });
export const materials = {
  bike_docks_grey: { color: 0x85878a, kind: 'metal', vary: 0.03 }, bike_docks_dark: { color: 0x5d6063, kind: 'metal', vary: 0.03 }, bike_docks_silver: { color: 0xb4b7ba, kind: 'metal', vary: 0.03 },
  bike_docks_plate: { color: 0x6c7073, kind: 'metal', vary: 0.03 }, bike_docks_black: paint(0x202225), bike_docks_solar: paint(0x1d2430, 0), bike_docks_lamp: paint(0x58c878, 0),
  bike_docks_shell: paint(C.shell), bike_docks_white: paint(C.white), bike_docks_blue: paint(C.frame), bike_docks_deep: paint(C.deep), bike_docks_light: paint(C.light), bike_docks_orange: paint(C.orange), bike_docks_teal: paint(C.teal),
  bike_docks_land: paint(0xe3e5de), bike_docks_river: paint(0x9ccbe2), bike_docks_park: paint(0xb5d3a4),
  bike_docks_screen: { color: 0xcfe6f2, kind: 'sheeting', vary: 0, glow: -0.42 },          // the pay post's screen shines at night
};
/** Metres. plate: four places long; T its thickness. pair: how far a dock stands off the middle when two are back to back (their wheels must not meet). */
export const SIZE = { pitch: 0.7625, plate: 3.05, deep: 0.91, T: 0.04, edge: 0.05, top: 0.8, off: 0.3, pair: 0.26, bike: 1.64, kerb: 0.61 };
export const PITCH = SIZE.pitch;
const T = SIZE.T;
/** The older dock from the side, one cheek: [z, y], from the back foot over the top to the front foot. The wheel stands between the cheeks. */
export const CHEEK = [[-0.13, T], [-0.085, SIZE.top], [0.085, SIZE.top], [0.07, 0.26], [0.12, 0.2], [0.145, T]];
/** Half its width at height y, and half the gap for the wheel. */
export const cheekX = (y) => 0.105 - 0.02 * (y - T) / (SIZE.top - T), GAP = 0.034;
/** The newer dock: half width, front, where its round back begins, back, top; the gap goes `in` deep. */
export const PILLAR = { w: 0.12, front: 0.05, round: -0.14, back: -0.265, top: 0.9, gap: 0.045, in: -0.232 };
/** Its outline seen from above, [x, z] from the front right round the back to the front left. */
export const pillarRing = (n) => [[PILLAR.w, PILLAR.front], ...Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [PILLAR.w * Math.cos(a), PILLAR.round - (PILLAR.round - PILLAR.back) * Math.sin(a)]; }), [-PILLAR.w, PILLAR.front]];

/** A flat face looking to +z, its points [x, y] in any order round. */
export function flat(o, m, pts, z) {
  let a = 0; for (let i = 0; i < pts.length; i++) { const [p, q] = [pts[i], pts[(i + 1) % pts.length]]; a += p[0] * q[1] - q[0] * p[1]; }
  o.poly(m, (a < 0 ? pts.slice().reverse() : pts).map(([x, y]) => [x, y, z]));
}
export const rect = (o, m, x0, x1, y0, y1, z) => o.quad(m, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);

function dockMid(o, v) {
  if (v === 1) return pillarMid(o);
  const G = 'bike_docks_grey', [b, , , , , f] = CHEEK, H = SIZE.top, x0 = cheekX(T), x1 = cheekX(H), zb = CHEEK[1][0], zf = CHEEK[2][0];
  for (const s of [1, -1]) o.put([0, 0, 0], null, () => {
    o.quad(G, [x0, T, f[0]], [x0, T, b[0]], [x1, H, zb], [x1, H, zf]);
    o.quad(G, [GAP, T, f[0]], [x0, T, f[0]], [x1, H, zf], [GAP, H, zf]); o.quad(G, [x0, T, b[0]], [GAP, T, b[0]], [GAP, H, zb], [x1, H, zb]);
    o.quad('bike_docks_dark', [GAP, T, b[0]], [GAP, T, f[0]], [GAP, H, zf], [GAP, H, zb]);
  }, [s, 1, 1]);
  o.quad(G, [-x1, H, zf], [x1, H, zf], [x1, H, zb], [-x1, H, zb]); o.quad('bike_docks_white', [-0.06, H + 0.003, 0.05], [0.06, H + 0.003, 0.05], [0.06, H + 0.003, zb + 0.02], [-0.06, H + 0.003, zb + 0.02]);
  K.box(o, 'bike_docks_black', 0.15, 0.13, 0.05, { bevel: 0, open: '-y -z', at: [0, H - 0.14, zf + 0.025] });
}
function pillarMid(o) {
  const P = PILLAR, G = 'bike_docks_grey', R = pillarRing(3);
  for (let i = 0; i + 1 < R.length; i++) { const [a, b] = [R[i], R[i + 1]]; o.quad(G, [a[0], T, a[1]], [b[0], T, b[1]], [b[0], P.top, b[1]], [a[0], P.top, a[1]]); }
  o.poly(G, R.map(([x, z]) => [x, P.top, z]));
  for (const s of [1, -1]) o.put([0, 0, 0], null, () => {
    o.quad(G, [P.gap, T, P.front], [P.w, T, P.front], [P.w, P.top, P.front], [P.gap, P.top, P.front]);
    o.quad('bike_docks_solar', [P.w + 0.003, 0.15, -0.06], [P.w + 0.003, 0.15, -0.14], [P.w + 0.003, 0.7, -0.14], [P.w + 0.003, 0.7, -0.06]);
  }, [s, 1, 1]);
  rect(o, 'bike_docks_dark', -P.gap, P.gap, T, P.top, P.in);
  K.box(o, 'bike_docks_silver', 0.246, 0.17, 0.1, { bevel: 0, open: '-z', at: [0, 0.7, 0.045] });
}
/** the plates seen from afar: one slab with sloped edges */
function plateMid(o, v, it) {
  const L = it.n * PITCH / 2, D = SIZE.deep / 2, e = SIZE.edge, a = [[-L, 0, D], [L, 0, D], [L, 0, -D], [-L, 0, -D]], b = [[-L + e, T, D - e], [L - e, T, D - e], [L - e, T, -D + e], [-L + e, T, -D + e]];
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; o.quad('bike_docks_plate', a[k], a[j], b[j], b[k]); }
  o.quad('bike_docks_plate', ...b);
}
const rowBox = (o, n, z) => K.box(o, 'bike_docks_grey', n * PITCH - 0.55, SIZE.top - 0.06, 0.2, { bevel: 0, at: [0, 0, z] });

/** The pay post's coloured side plates, longer and higher at the back: a white field, an orange top, blue sweeps. [8 a side] */
export function payFins(o) {
  for (const s of [1, -1]) o.put([s * 0.207, 0, 0], [0, s * Math.PI / 2, 0], () => {
    const f = (m, pts, z) => flat(o, m, pts.map(([u, y]) => [-s * u, y]), z);                 // u: to the front
    f('bike_docks_white', [[0.12, 1.98], [0.12, 1.32], [-0.15, 1], [-0.15, 2.08]], 0);
    f('bike_docks_orange', [[0.105, 1.955], [-0.15, 2.06], [-0.15, 1.92], [0.105, 1.87]], 0.003);
    f('bike_docks_deep', [[0.105, 1.8], [-0.15, 1.87], [-0.15, 1.04], [0.105, 1.35]], 0.003);
    f('bike_docks_light', [[0.105, 1.74], [-0.15, 1.52], [-0.15, 1.27], [0.105, 1.6]], 0.006);
  });
}
/** What is on its black front: a blank header, the blue card with its two corners, the screen. */
export function payFace(o, z) {
  rect(o, 'bike_docks_dark', -0.15, 0.15, 1.72, 1.86, z); rect(o, 'bike_docks_deep', -0.16, 0.16, 1.44, 1.68, z);
  flat(o, 'bike_docks_light', [[-0.16, 1.68], [-0.16, 1.44], [-0.02, 1.68]], z + 0.002); flat(o, 'bike_docks_orange', [[-0.08, 1.44], [0.02, 1.44], [-0.03, 1.5]], z + 0.002);
  rect(o, 'bike_docks_screen', -0.1, 0.1, 1.24, 1.4, z);
}
function payMid(o) {
  K.box(o, 'bike_docks_shell', 0.4, 1.94, 0.24, { bevel: 0, open: '-y', at: [0, T, 0] });
  rect(o, 'bike_docks_black', -0.175, 0.175, 0.12, 1.92, 0.122); payFace(o, 0.127); rect(o, 'bike_docks_silver', -0.05, 0.05, 1.02, 1.16, 0.127);
  payFins(o);
  K.box(o, 'bike_docks_black', 0.08, 1.28, 0.08, { bevel: 0, open: '-y +y', at: [0, 1.98, -0.03] });
  solar(o);
}
/** the solar panel on the mast's top, leaning to its front, top edge at 3.4 [12] */
export function solar(o, frame = 0) { o.put([0, 3.27, -0.03], [0.5, 0, 0], () => { K.box(o, 'bike_docks_black', 0.66, 0.035, 0.52, { bevel: 0, open: '' }); const w = 0.33 - 0.02 - frame, d = 0.26 - 0.02 - frame; o.quad('bike_docks_solar', [-w, 0.037, d], [w, 0.037, d], [w, 0.037, -d], [-w, 0.037, -d]); }); }

/** The two-sided panel: black frame down to the ground. W half its width. */
export const PANEL = { W: 0.48, H: 2.1, D: 0.08, w: 0.43, lo: 0.42, hi: 2.02 };
/** Its map side: a blue column for what is to be read, a white head, a map of flat shapes (river, green, avenue). */
export function mapFace(o, z) {
  const { w, lo, hi } = PANEL, x = -0.13;
  rect(o, 'bike_docks_blue', -w, x, lo, 1.72, z); rect(o, 'bike_docks_white', -w, w, 1.72, hi, z); rect(o, 'bike_docks_deep', x, w, 1.58, 1.72, z); rect(o, 'bike_docks_land', x, w, lo, 1.58, z);
  flat(o, 'bike_docks_orange', [[w, hi], [w - 0.24, hi], [w, hi - 0.09]], z + 0.002); flat(o, 'bike_docks_teal', [[-w, hi], [-w, hi - 0.1], [-w + 0.2, hi]], z + 0.002);
  flat(o, 'bike_docks_river', [[x, 1.5], [0.16, 1.4], [0.16, 1.24], [x, 1.3]], z + 0.002); flat(o, 'bike_docks_river', [[0.16, 1.4], [w, 1.46], [w, 1.33], [0.16, 1.24]], z + 0.002);
  flat(o, 'bike_docks_park', [[0.02, 0.86], [0.24, 0.92], [0.3, 0.62], [0.08, 0.5]], z + 0.002);
  flat(o, 'bike_docks_white', [[x, 1.12], [w, 0.98], [w, 1.02], [x, 1.16]], z + 0.004);
}
/** Its other side: an invented poster. */
export function posterFace(o, z) {
  const { w, lo, hi } = PANEL;
  rect(o, 'bike_docks_deep', -w, w, lo, hi, z);
  flat(o, 'bike_docks_light', [[-w, lo], [w, lo], [w, 1.25], [-w, 0.8]], z + 0.002); flat(o, 'bike_docks_orange', [[w, hi], [w, 1.55], [0.02, hi]], z + 0.002);
  flat(o, 'bike_docks_white', [[-w, lo], [w, lo], [w, 0.56], [-w, 0.56]], z + 0.004);
}
function mapMid(o) {
  K.box(o, 'bike_docks_black', 2 * PANEL.W, PANEL.H, PANEL.D, { bevel: 0, open: '-y' });
  mapFace(o, PANEL.D / 2 + 0.004); o.put([0, 0, 0], [0, Math.PI, 0], () => posterFace(o, PANEL.D / 2 + 0.004));
}
export const types = {
  dock: { size: 0.2, solid: (it) => (it.v === 1 ? [0.12, 0.16, 0.9, -0.1] : [0.11, 0.14, 0.8]), mid: dockMid },
  dockplate: { size: 0, solid: null, each: true, mid: plateMid, far(o, v, it) { K.box(o, 'bike_docks_plate', it.n * PITCH, T, SIZE.deep, { bevel: 0 }); if (it.docks) o.put([it.shift, 0, 0], null, () => { for (const z of it.two ? [SIZE.pair, -SIZE.pair] : [-SIZE.off]) rowBox(o, it.docks, z); }); } },
  dockpay: { size: 0.25, solid: [0.22, 0.14, 2], mid: payMid, far(o) { K.box(o, 'bike_docks_shell', 0.4, 1, 0.24, { bevel: 0, open: '+y' }); K.box(o, 'bike_docks_deep', 0.41, 1, 0.26, { bevel: 0, at: [0, 1, 0] }); K.box(o, 'bike_docks_solar', 0.6, 0.2, 0.46, { bevel: 0, at: [0, 3.16, -0.03] }); K.bar(o, 'bike_docks_black', [0, 2, 0], [0, 3.2, 0], 0.07, 0.07, { ends: false }); } },
  dockmap: { size: 0.2, solid: [PANEL.W, 0.04, PANEL.H], mid: mapMid, far(o) { K.box(o, 'bike_docks_blue', 2 * PANEL.W, PANEL.H, 0.08, { bevel: 0 }); } },
};

/** Which stations have the newer docks, by their count and x: only what a dated photo shows (refs/survey/bike-share.md); all others: the older ones. */
const PILLARS = (n, x) => n === 52 && x === 602.5;
/** The operator's live station list, read 2026-12-22 (docs/streets/furniture.md section 4): [docks, x, z]. It is newer than the
 * city's list of P.R.docks, which has older sizes for two of these (19 for 43, 27 for 52) and lacks three. */
const LIVE = [[27, -1342, -251.4], [19, -1339.3, -212.5], [19, -1298.6, -356.7], [15, -1161.9, 457.1], [15, -1131, -172.1], [15, -947.9, -188.1], [19, -181.4, -635.3], [11, -64, -45.1],
  [15, 17.5, 422.9], [15, 180.7, 306.8], [53, 292.2, -622.9], [16, 302, 16], [15, 559.3, 474.5], [19, 569, 56], METCALF_DOCKS, [52, 602.5, 295.2], [15, 836.2, 594.8],
  // (Deerfield Street: 19 along the car park's wall, backs to it, in every air photo from 2021 to 2025. The list has 43 by now: where the others stand is NOT RESOLVED, none is made up)
  [19, 832.1, 80.3, 1.907],
  [27, 862.1, 143.9], [15, 965.5, 86.7], [15, 987.3, 466], [19, 1453.6, -91.9]];
export const stations = () => LIVE.map(([n, x, z, h]) => ({ x, z, n, h, v: PILLARS(n, x) ? 1 : 0 }));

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
      for (let k = 0; k < r.n; k++) { const back = k >= side, [x, z] = to(col(back ? k - side : k), r.two ? (back ? -SIZE.pair : SIZE.pair) : 0); P.add('dock', x, z, at.h + (back ? Math.PI : 0), s.v, { station: key }); for (const b of [0.55, 1.1]) P.keep(...P.local(x, z, at.h + (back ? Math.PI : 0), 0, b), 0.3); /* its bike's ground */ sx += x; sz += z; }
      if (r.pay) { P.add('dockpay', ...to(col(payAt), r.two ? SIZE.pair - 0.05 : 0), at.h, 0, { station: key }); P.add('dockmap', ...to((r.places * PITCH) / 2 + 0.2, r.two ? 0 : SIZE.off), at.h + Math.PI / 2, 0, { station: key }); }
    }
    P.tally('station', { d: Math.hypot(sx / s.n - s.x, sz / s.n - s.z), rows: l.rows });
  }
}
