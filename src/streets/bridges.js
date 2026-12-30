// What the raised ways of src/streets/decks.js look like: the river bridge with its trussed steel
// arch and stone towers, the freight bridge under it, the Charlesgate flyover, the footbridges over the
// parkway and all their stairs. buildBridges(D, K): D from createDecks, K a Kit (mesh-kit.js).
//
// Sources (for looking only): READ steel truss through arch, suspended deck, green, 1928, two bike
// lanes of 5 ft, sidewalks both sides, iron stairs to the parkway (en.wikipedia.org Boston University
// Bridge; theclio.com 69218); steel plate girders, 1927 (Grand Junction Railroad Bridge); steel beam
// viaduct, 1965 (Bowker Overpass). LOOK the three photographs on those pages: ribs with two chords,
// posts and one diagonal a panel, standing between roadway and sidewalk; stepped stone towers at both
// ends of the arch; a stone-faced side arch on the Cambridge side with a solid parapet; girders with
// stiffeners on wide piers low over the water; a timber boardwalk with timber rails. ESTIMATE all
// sizes not marked otherwise.

import { FIN } from './mesh-kit.js';
import { drawViaduct } from './viaduct-draw.js';
import { BRIDGE, KERB, archChords } from './decks.js';
import { PAINT_LINES, STOP_DEPTH } from '../road-paint.js';
import { GLYPHS, MARK_COLORS } from '../road-marks.js';
import { glyph } from '../road-glyphs.js';
import { PALETTE } from '../ground.js';
import { landY } from '../land.js';
import { WATER_LOW } from './water-light.js';
import { ASPHALT } from './cutting-draw.js';

export const C = {
  road: PALETTE.road, walk: PALETTE.sidewalk, kerb: 0xbcbdbb, white: 0xe4e3dc, yellow: 0xd9b048,
  archGreen: 0x93a097, tan: 0xc4b99f, tanCap: 0xcec4ad, bikeGreen: 0x5a8a4e, bikeNew: 0x5c9a48, teal: 0x2f5a50, steelDark: 0x3f4a47, stone: 0xa59d8c, stoneCap: 0xb8b1a1, concrete: 0xa7a49b, concreteDark: 0x8d8b84,
  rail: 0x5a6a70, rust: 0x646b64, girder: 0x5d5f5e, tie: 0x5a4b3c, railHead: 0xa3a4a4, ballast: 0x8b857b, grey: 0x8c9296, dark: 0x2c2e2e, timber: 0x8c7a62, iron: 0x3b4543,
};

const pt = (p, u, y) => [p.x + p.nx * u, y, p.z + p.nz * u];
/** Down to the ground at the side of a leg (u: metres to its right), and a hand's breadth into it. */
const footOf = (p, u) => { const o = u + Math.sign(u) * 0.3; return Math.min(landY(p.x + p.nx * u, p.z + p.nz * u), landY(p.x + p.nx * o, p.z + p.nz * o)) - 0.3; };

/** paint: what the network paints on the river bridge (deck-paint.js), or null. */
export function buildBridges(D, K, paint = null) {
  const set = (tier, fin, col) => { K.tier = tier; K.fin = fin; K.col = col; };
  /** A strip between two stations: sec(p) -> [[u, y], ...], left to right faces up, upward faces left. */
  const strip = (a, b, sec) => { const A = sec(a), B = sec(b); for (let k = 0; k + 1 < A.length; k++) K.quad(pt(a, ...A[k]), pt(a, ...A[k + 1]), pt(b, ...B[k + 1]), pt(b, ...B[k])); };
  const run = (l, s0, s1, sec, step = 3) => { const n = Math.max(1, Math.round((s1 - s0) / step)); let a = D.station(l, s0); for (let k = 1; k <= n; k++) { const b = D.station(l, s0 + ((s1 - s0) * k) / n); strip(a, b, sec); a = b; } };
  const line = (l, s0, s1, u, w, col, y = 0.018, step = 3) => { set('mid', FIN.plain, col); run(l, s0, s1, (p) => [[(typeof u === 'number' ? u : u(p)) - w / 2, p.y - (l.kind === 'bridge' ? KERB : 0) + y], [(typeof u === 'number' ? u : u(p)) + w / 2, p.y - (l.kind === 'bridge' ? KERB : 0) + y]], step); };
  const dashes = (l, s0, s1, u, col = C.white) => { for (let s = s0; s + 3 <= s1; s += 12) line(l, s, s + 3, u, 0.12, col); };
  const isOpen = (l, a, b) => D.isOpen(l, (a.s + b.s) / 2);
  const postsAlong = (l, side, every, fn) => { // evenly along every run of the edge that has a parapet
    let acc = 0;
    D.edges(l, (i, sd, a, b, w) => { if (sd !== side) return; const len = b.s - a.s; while (acc < len) { const p = D.station(l, a.s + acc); fn(p, w(p)); acc += every; } acc -= len; });
  };

  const colourOf = (l) => (l.id.startsWith('bu-') ? 0x3f5a4e : 0x5d6f68);
  for (const l of D.legs) ({ bridge, flyover, rail, footbridge: foot, landing: foot, footramp: foot, stair })[l.kind](l);
  piers();

  // ---- the river bridge ---------------------------------------------------------------------------
  function bridge(l) {
    const PH = 1.4; // the parapet, 1.5 m with its coping (MAP)
    const [sT0, sT1] = D.arch(l), inArch = (s) => s > sT0 && s < sT1;
    for (let i = 0; i + 1 < l.st.length; i++) {
      const a = l.st[i], b = l.st[i + 1];
      const ry = (p) => p.y - KERB;
      set('main', FIN.asphalt, C.road); strip(a, b, (p) => [[-p.rl, ry(p)], [p.rr, ry(p)]]);
      set('main', FIN.concrete, C.kerb); strip(a, b, (p) => [[-p.rl - 0.15, p.y], [-p.rl, p.y], [-p.rl, ry(p)]]); strip(a, b, (p) => [[p.rr, ry(p)], [p.rr, p.y], [p.rr + 0.15, p.y]]);
      set('main', FIN.concrete, C.walk); // (from the kerb to the parapet, also where the approach is wider: a strip of grass at the kerb looked like a part of the road)
      strip(a, b, (p) => [[-p.l, p.y], [-p.rl - 0.15, p.y]]); strip(a, b, (p) => [[p.rr + 0.15, p.y], [p.r, p.y]]);
      const sm = (a.s + b.s) / 2;
      if (isOpen(l, a, b)) { // the slab's underside and fascia
        set('main', FIN.concrete, C.concreteDark); strip(a, b, (p) => [[p.r, p.y - 0.42], [-p.l, p.y - 0.42]]);
        set('main', inArch(sm) ? FIN.steel : FIN.concrete, inArch(sm) ? C.steelDark : C.concrete);
        const d = inArch(sm) ? 0.62 : sm > sT1 ? 0.5 : 1.25;
        for (const [u, side] of [[-1, -1], [1, 1]]) { const e = (p) => (side < 0 ? -p.l : p.r); if (side < 0) strip(a, b, (p) => [[e(p), p.y - d], [e(p), p.y]]); else strip(a, b, (p) => [[e(p), p.y], [e(p), p.y - d]]); }
      } else if (a.y > 0.02 || b.y > 0.02) { // the banked approach: stone-faced retaining walls
        set('main', FIN.stone, C.stone);
        strip(a, b, (p) => [[-p.l, footOf(p, -p.l)], [-p.l, p.y]]); strip(a, b, (p) => [[p.r, p.y], [p.r, footOf(p, p.r)]]);
      }
    }
    // abutment faces under the deck
    set('main', FIN.stone, C.stone);
    for (const [k, s] of l.open.entries()) { const p = D.station(l, s), A = pt(p, -p.l, k ? WATER_LOW - 0.5 : footOf(p, -p.l)), B = pt(p, p.r, k ? WATER_LOW - 0.5 : footOf(p, p.r)), U = pt(p, p.r, p.y - 0.4), V = pt(p, -p.l, p.y - 0.4); if (k === 0) K.quad(B, A, V, U); else K.quad(A, B, U, V); }

    // parapets: solid with a coping and pilasters; steel bars between the towers
    D.edges(l, (i, side, a, b, w) => {
      const sm = (a.s + b.s) / 2; if (b.y < 0.03) return;
      if (!inArch(sm)) {
        set('main', FIN.concrete, C.tan); const o = (p) => w(p), n = (p) => w(p) - side * 0.28, lo = side < 0 ? o : n, hi = side < 0 ? n : o;
        strip(a, b, (p) => [[lo(p), p.y - 0.02], [lo(p), p.y + PH]]); strip(a, b, (p) => [[hi(p), p.y + PH], [hi(p), p.y - 0.02]]);
        K.col = C.tanCap; strip(a, b, (p) => [[lo(p) - 0.08, p.y + PH], [lo(p) - 0.08, p.y + PH + 0.14], [hi(p) + 0.08, p.y + PH + 0.14], [hi(p) + 0.08, p.y + PH]]);
        strip(a, b, (p) => [[hi(p) + 0.08, p.y + PH], [lo(p) - 0.08, p.y + PH]]);
      } else {
        const u = (p) => w(p) - side * 0.12; set('mid', FIN.steel, C.rail);
        for (const h of [0.1, 0.22, 1.12, 1.28]) strip(a, b, (p) => [[u(p) - 0.035, p.y + h - 0.03], [u(p) - 0.035, p.y + h + 0.03], [u(p) + 0.035, p.y + h + 0.03], [u(p) + 0.035, p.y + h - 0.03], [u(p) - 0.035, p.y + h - 0.03]]);
        set('mid', FIN.lattice, C.rail); K.sheet(pt(a, u(a), a.y + 0.22), pt(b, u(b), b.y + 0.22), pt(b, u(b), b.y + 1.12), pt(a, u(a), a.y + 1.12));
      }
    });
    const last = l.st.findLast((p) => p.y >= 0.03).s - 0.5; // (the parapet ends in a pilaster; one past its end stood alone on the sidewalk)
    for (const side of [-1, 1]) {
      postsAlong(l, side, 2, (p, w) => {
        if (p.y < 0.05) return;
        const s = p.s; if (s > last) p = D.station(l, last);
        if (inArch(p.s)) { set('mid', FIN.steel, C.rail); K.box(pt(p, w - side * 0.12, p.y + 0.66), [0.04, 0.66, 0.04], [p.tx, p.tz], 'b'); set('close', FIN.steel, C.rail); K.lathe(...pt(p, w - side * 0.12, p.y + 1.32), [[0.03, 0], [0.055, 0.045], [0.03, 0.09], [0, 0.1]], 6); }
        else if (Math.round(s) % 18 < 2) { set('mid', FIN.concrete, C.tan); K.box(pt(p, w - side * 0.14, p.y + 0.86), [0.5, 0.86, 0.23], [p.tx, p.tz], 'b'); }
      });
    }

    if (paint) deckPaint(l, paint);
    // between road and walk: a low concrete wall with a flattened tube on splayed posts (LOOK 2018 to 2023)
    for (const e of [-1, 1]) {
      const s0 = e < 0 ? l.project(-273, -132) : l.project(-271, -154), s1 = l.length - 8, at = (p) => (e < 0 ? -p.rl - 0.17 : p.rr + 0.17);
      set('main', FIN.concrete, C.tan); run(l, s0, s1, (p) => [[at(p) - 0.16, p.y - (e > 0 ? KERB : 0)], [at(p) - 0.11, p.y + 0.42], [at(p) + 0.11, p.y + 0.42], [at(p) + 0.16, p.y - (e < 0 ? KERB : 0)]]);
      // the tube goes from the first post to the last and there bends down into the wall
      const t0 = s0 + 0.9, t1 = s1 - 0.9, bays = Math.max(1, Math.round((t1 - t0) / 2.5));
      set('mid', FIN.steel, 0x9aa09f); for (const [s, d] of [[t0, -1], [t1, 1]]) { const p = D.station(l, s), q = D.station(l, s + d * 0.55), u = (o) => at(o) - e * 0.02; K.beam(pt(p, u(p), p.y + 0.75), pt(q, u(q), q.y + 0.38), 0.1, 0.12, true); }
      run(l, t0, t1, (p) => { const u = at(p) - e * 0.02, h = p.y + 0.76; return [[u - 0.05, h - 0.06], [u - 0.05, h + 0.06], [u + 0.05, h + 0.06], [u + 0.05, h - 0.06], [u - 0.05, h - 0.06]]; });
      for (let k = 0; k <= bays; k++) { const p = D.station(l, t0 + ((t1 - t0) * k) / bays); K.col = 0x3d4543; K.box(pt(p, at(p), p.y + 0.57), [0.05, 0.16, 0.05], [p.tx, p.tz], 'tb'); }
      for (const s of [s0, s1]) { const p = D.station(l, s), d = s === s0 ? -1 : 1; set('main', FIN.concrete, C.tan); K.box([p.x + p.nx * at(p) + p.tx * d * 0.3, p.y + 0.12, p.z + p.nz * at(p) + p.tz * d * 0.3], [0.32, 0.16, 0.16], [p.tx, p.tz], 'b'); }
    }
    // expansion joints: a steel comb across the deck at towers and abutments, lids of the drains
    for (const s of [l.open[0], sT0, sT1, l.open[1]]) { set('close', FIN.steel, C.dark); run(l, s - 0.09, s + 0.09, (p) => [[-p.rl, p.y - KERB + 0.012], [p.rr, p.y - KERB + 0.012]]); run(l, s - 0.05, s + 0.05, (p) => [[-p.l + 0.3, p.y + 0.008], [-p.rl - 0.15, p.y + 0.008]]); run(l, s - 0.05, s + 0.05, (p) => [[p.rr + 0.15, p.y + 0.008], [p.r - 0.3, p.y + 0.008]]); }
    set('close', FIN.steel, C.dark);
    for (let s = 12; s < l.length - 10; s += 19) for (const side of [-1, 1]) run(l, s, s + 0.55, (p) => { const u = side < 0 ? -p.rl + 0.03 : p.rr - 0.4; return [[u, p.y - KERB + 0.014], [u + 0.37, p.y - KERB + 0.014]]; });

    // steel under the deck: floor beams and stringers
    const N = 15, dS = (sT1 - sT0) / N;
    for (let k = 1; k < N; k++) { const p = D.station(l, sT0 + dS * k); set('main', FIN.steel, C.steelDark); K.box(pt(p, 0, p.y - 0.42 - 0.3), [0.16, 0.32, 8.95], [p.tx, p.tz], 't'); for (const e of [-1, 1]) K.box(pt(p, BRIDGE.ribs[e < 0 ? 0 : 1], p.y - 0.95), [0.2, 0.32, 0.4], [p.tx, p.tz], 't'); }
    for (const u of [-8, -4.2, -1.4, 1.4, 4.2, 8]) { set('mid', FIN.steel, C.steelDark); run(l, sT0, sT1, (p) => [[u + 0.12, p.y - 0.42], [u + 0.12, p.y - 0.85], [u - 0.12, p.y - 0.85], [u - 0.12, p.y - 0.42]], 9); }
    for (const u of [-8.4, -5.6, -2.8, 0, 2.8, 5.6, 8.4]) { set('mid', FIN.steel, C.girder); run(l, l.open[0], sT0 - 1.7, (p) => [[u + 0.05, p.y - 0.42], [u + 0.05, p.y - 1.4], [u + 0.2, p.y - 1.4], [u + 0.2, p.y - 1.46], [u - 0.2, p.y - 1.46], [u - 0.2, p.y - 1.4], [u - 0.05, p.y - 1.4], [u - 0.05, p.y - 0.42]], 6); }
    arch(l, sT0, sT1, N, dS);
    towers(l, [sT0, sT1]);
    sideArch(l, sT1 + 1.7, l.open[1]);
  }

  /** Lane lines, bicycle lanes, arrows and words: where the network has them, at the height of the deck. */
  function deckPaint(l, { lines, stops, fields, glyphs }) {
    const q = {}, Y = (x, z) => { D.on(l, x, z, 0.4, q); return q.hit ? q.y : 0; };
    const at = (x, z, h) => [x, Y(x, z) + h, z];
    const up = (h, ...p) => { const v = p.map(([x, z]) => at(x, z, h)), c = (v[1][2] - v[0][2]) * (v[2][0] - v[0][0]) - (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]); if (c < 0) v.reverse(); for (let i = 1; i + 1 < v.length; i++) K.tri(v[0], v[i], v[i + 1]); };
    // no two pieces are the same age (as src/markings.js), and the deck is dirtier than the street
    const worn = (hex, x, z) => { const h = Math.sin(x * 0.731 + z * 1.377) * 9631.7, a = 0.06 + 0.24 * (h - Math.floor(h)), m = (k) => Math.round(((hex >> k) & 255) * (1 - a) + ((C.road >> k) & 255) * a) << k; return m(16) | m(8) | m(0); };
    const white = C.white, sB = l.project(-271, -156);
    // the green coat: bright and new towards the avenue, olive and dirty over the river (LOOK 2018 to 2025)
    for (const [c, ...p] of fields) {
      const name = MARK_COLORS[c], green = name === 'green' || name === 'seaGreen';
      set('mid', green ? FIN.asphalt : FIN.plain, green ? worn(l.project(p[0], p[1]) < sB ? C.bikeNew : C.bikeGreen, Math.round(p[0] / 14), Math.round(p[1] / 14)) : worn(white, p[0], p[1]));
      const v = []; for (let i = 0; i < p.length; i += 2) v.push([p[i], p[i + 1]]); up(green ? 0.011 : 0.02, ...v);
    }
    for (const [k, p] of lines) {
      const P = PAINT_LINES[k], n = p.length / 2, cum = [0]; for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(p[2 * i] - p[2 * i - 2], p[2 * i + 1] - p[2 * i - 1]));
      const L = cum[n - 1]; if (L < 0.3) continue;
      const point = (s) => { let i = 1; while (i < n - 1 && cum[i] < s) i++; const e = cum[i] - cum[i - 1] || 1, t = (s - cum[i - 1]) / e; return [p[2 * i - 2] + (p[2 * i] - p[2 * i - 2]) * t, p[2 * i - 1] + (p[2 * i + 1] - p[2 * i - 1]) * t, (p[2 * i] - p[2 * i - 2]) / e, (p[2 * i + 1] - p[2 * i - 1]) / e]; };
      const piece = (s0, s1, o) => { const m = Math.max(1, Math.ceil((s1 - s0) / 3)), side = ([x, z, ux, uz], r) => [x - uz * r, z + ux * r]; let a = point(s0); for (let i = 1; i <= m; i++) { const b = point(s0 + ((s1 - s0) * i) / m); up(0.018, side(a, o - P.w / 2), side(b, o - P.w / 2), side(b, o + P.w / 2), side(a, o + P.w / 2)); a = b; } };
      for (const o of P.double ? [-(P.double + P.w) / 2, (P.double + P.w) / 2] : [0]) {
        if (!P.dash) { set('mid', FIN.plain, worn(P.color === 'yellow' ? C.yellow : white, p[0], p[1])); piece(0, L, o); continue; }
        for (let s = P.dash[1] / 2; s + 0.5 < L; s += P.dash[0] + P.dash[1]) { const e = Math.min(L, s + P.dash[0]), [x, z] = point(s); set('mid', FIN.plain, worn(P.color === 'yellow' ? C.yellow : white, x, z)); piece(s, e, o); }
      }
    }
    for (const [x, z, ux, uz, left, right] of stops) { set('mid', FIN.plain, worn(white, x, z)); const c = (f, r) => [x + ux * f - uz * r, z + uz * f + ux * r], h = STOP_DEPTH / 2; up(0.018, c(-h, -left), c(h, -left), c(h, right), c(-h, right)); }
    for (const [k, x, z, ux, uz, c] of glyphs) {
      set('mid', FIN.plain, worn(MARK_COLORS[c] === 'charcoal' ? C.dark : white, x, z)); // near: a sign on the ground is flat from 60 m
      for (const g of glyph(GLYPHS[k]).polys) { const v = []; for (let i = 0; i < g.length; i += 2) v.push([x - uz * g[i] + ux * g[i + 1], z + ux * g[i] + uz * g[i + 1]]); up(0.022, ...v); }
    }
  }

  // two ribs, each two curved chords with a post and a diagonal in every panel
  function arch(l, s0, s1, N, dS) {
    for (const U of BRIDGE.ribs) {
      const at = (k) => { const p = D.station(l, s0 + dS * k); return { p, ...archChords(p.y, k / N) }; };
      let a = at(0);
      for (let k = 1; k <= N; k++) {
        const b = at(k), P = (q, y) => pt(q.p, U, y);
        set('main', FIN.steel, C.archGreen);
        K.beam(P(a, a.top), P(b, b.top), 0.56, 0.5); K.beam(P(a, a.bot), P(b, b.bot), 0.56, 0.5);
        // posts: two laced channels, drawn as a pair of flats with a gap
        if (k < N) for (const g of [-0.17, 0.17]) { const m = [b.p.tx * g, 0, b.p.tz * g], v = (q) => [q[0] + m[0], q[1], q[2] + m[2]]; K.beam(v(P(b, b.bot)), v(P(b, b.top)), 0.42, 0.09); }
        const mid = (N + 1) / 2, up = k < mid;
        K.beam(P(a, up ? a.bot : a.top), P(b, up ? b.top : b.bot), 0.3, 0.26);
        if (k < N && b.bot > b.p.y + 0.3) { K.beam(P(b, b.p.y - 0.9), P(b, b.bot), 0.3, 0.24); }
        if (k < N) { set('close', FIN.steel, C.archGreen); for (const y of [b.top, b.bot]) K.box(P(b, y), [0.55, 0.42, 0.3], [b.p.tx, b.p.tz]); }
        // a lattice between the flats of a post, near the eye
        if (k < N && b.bot < b.p.y + 6) { set('close', FIN.steel, C.archGreen); const y0 = Math.max(b.bot, b.p.y), n = Math.max(1, Math.round((b.top - y0) / 0.5)); for (let j = 0; j < Math.min(n, 12); j++) { const y = y0 + ((b.top - y0) * j) / n, y2 = y + (b.top - y0) / n, g = j % 2 ? 0.17 : -0.17, q = P(b, y), r = P(b, y2); K.beam([q[0] + b.p.tx * g, y, q[2] + b.p.tz * g], [r[0] - b.p.tx * g, y2, r[2] - b.p.tz * g], 0.05, 0.05); } }
        a = b;
      }
    }
    // bracing over the road where it stands more than 5 m clear
    set('main', FIN.steel, C.archGreen);
    let last = null;
    for (let k = 1; k < N; k++) {
      const p = D.station(l, s0 + dS * k), y = archChords(p.y, k / N).top;
      if (y < p.y + 6.4) { last = null; continue; }
      const A = pt(p, -6.5, y), B = pt(p, 5.7, y); K.beam(A, B, 0.3, 0.42);
      if (last) { K.beam(last[0], [(last[0][0] + B[0]) / 2, (last[0][1] + B[1]) / 2, (last[0][2] + B[2]) / 2], 0.16, 0.16); K.beam(last[1], A, 0.16, 0.16); K.beam([(last[0][0] + B[0]) / 2, (last[0][1] + B[1]) / 2, (last[0][2] + B[2]) / 2], B, 0.16, 0.16); }
      else { K.beam([A[0], A[1] - 1.5, A[2]], [A[0] + p.nx * 1.5, A[1], A[2] + p.nz * 1.5], 0.16, 0.16); K.beam([B[0], B[1] - 1.5, B[2]], [B[0] - p.nx * 1.5, B[1], B[2] - p.nz * 1.5], 0.16, 0.16); }
      last = [A, B];
    }
  }

  // stepped stone towers outside the sidewalks
  function towers(l, at) {
    for (const s of at) for (const e of [-1, 1]) {
      const p = D.station(l, s), w = e < 0 ? p.l : p.r, ax = [p.tx, p.tz];
      const c = (y) => pt(p, e * (w + 1.0), y), Y = p.y;
      set('main', FIN.stone, C.stone);
      K.box(c((Y + 1.3 - 2.2) / 2), [1.65, (Y + 1.3 + 2.2) / 2, 1.3], ax, 'b');
      K.col = C.stoneCap; K.box(c(Y + 1.4), [1.8, 0.14, 1.42], ax);
      K.col = C.stone; K.box(c(Y + 2.45), [1.3, 0.95, 1.05], ax, 'b');
      K.col = C.stoneCap; K.box(c(Y + 3.48), [1.42, 0.12, 1.16], ax);
      K.col = C.stone; K.box(c(Y + 3.95), [0.95, 0.4, 0.78], ax, 'b'); K.box(c(Y + 4.55), [0.55, 0.22, 0.45], ax, 'b');
      // towards the walk an arched niche with a blank dark shield in it (LOOK 2018); flutes on the other face
      const f = (k, y, d) => { const o = e * (w + 1.0 - 1.05 - d), q = pt(p, o, y); return [q[0] + p.tx * k, y, q[2] + p.tz * k]; }; // d: metres proud of the inner face
      const face = (pts) => { for (let i = 1; i + 1 < pts.length; i++) if (e < 0) K.tri(pts[0], pts[i], pts[i + 1]); else K.tri(pts[0], pts[i + 1], pts[i]); };
      const ring = (r, d, y0 = Y + 1.62, ys = Y + 2.45) => { const o = [f(-r, y0, d)]; for (let i = 0; i <= 8; i++) { const a = Math.PI * (1 - i / 8); o.push(f(Math.cos(a) * r, ys + Math.sin(a) * r, d)); } o.push(f(r, y0, d)); return o; };
      set('mid', FIN.stone, C.stoneCap); face(ring(0.72, 0.03));
      set('mid', FIN.concrete, 0x6f695d); face(ring(0.55, 0.05));
      set('mid', FIN.steel, C.dark); face([[-0.27, 2.62], [0.27, 2.62], [0.27, 2.2], [0, 1.86], [-0.27, 2.2]].map(([k, y]) => f(k, Y + y, 0.09)));
      set('close', FIN.stone, C.concreteDark);
      for (const k of [-0.6, 0, 0.6]) { const q = c(Y + 2.45); K.box([q[0] + p.tx * k + p.nx * e * 0.53, q[1], q[2] + p.tz * k + p.nz * e * 0.53], [0.14, 0.7, 0.545], ax, 'tb'); }
    }
  }

  // the stone-faced arch by the Cambridge bank: spandrel walls over a segmental barrel
  function sideArch(l, s0, s1) {
    const n = 14, soffit = (t, p) => { const y0 = WATER_LOW - 0.2, yc = Math.min(p.y - 0.85, 4.3), a = 2 * t - 1; return y0 + (yc - y0) * Math.sqrt(Math.max(0, 1 - a * a * 0.985)); };
    const sts = []; for (let k = 0; k <= n; k++) { const t = 0.5 - 0.5 * Math.cos((k / n) * Math.PI), p = D.station(l, s0 + (s1 - s0) * t); sts.push([p, Math.min(soffit(t, p), p.y - 0.6)]); }
    for (let k = 0; k < n; k++) {
      const [a, ya] = sts[k], [b, yb] = sts[k + 1];
      set('main', FIN.stone, C.stone);
      K.quad(pt(a, -a.l, ya), pt(a, -a.l, a.y), pt(b, -b.l, b.y), pt(b, -b.l, yb));
      K.quad(pt(a, a.r, a.y), pt(a, a.r, ya), pt(b, b.r, yb), pt(b, b.r, b.y));
      K.fin = FIN.concrete; K.col = C.concreteDark; K.quad(pt(a, a.r, ya), pt(a, -a.l, ya), pt(b, -b.l, yb), pt(b, b.r, yb));
      set('mid', FIN.stone, C.stoneCap); // the ring of voussoirs
      for (const e of [-1, 1]) { const u = (p) => (e < 0 ? -p.l - 0.06 : p.r + 0.06), A = pt(a, u(a), ya), B = pt(b, u(b), yb), A2 = pt(a, u(a), ya + 0.55), B2 = pt(b, u(b), yb + 0.55); if (e < 0) K.quad(A, A2, B2, B); else K.quad(A2, A, B, B2); }
    }
  }

  // ---- flyovers -----------------------------------------------------------------------------------
  function flyover(l) {
    if (l.pike) drawViaduct(l, D, { K, set, strip, line, C });
    const g = l.half > 6 ? [-6.6, -3.3, 0, 3.3, 6.6] : [-3.3, 0, 3.3];
    for (let i = 0; i + 1 < l.st.length && !l.pike; i++) {
      const a = l.st[i], b = l.st[i + 1];
      set('main', FIN.asphalt, l.slip ? ASPHALT : C.road); strip(a, b, (p) => [[-p.l, p.y + 0.005], [p.r, p.y + 0.005]]);
      if (isOpen(l, a, b)) {
        set('main', FIN.concrete, C.concreteDark); strip(a, b, (p) => [[p.r, p.y - 0.25], [-p.l, p.y - 0.25]]);
        set('mid', FIN.steel, 0x5f716b);
        for (const u of g) { const f = (p) => u * (p.l / (l.half ?? 4.5)); strip(a, b, (p) => [[f(p) + 0.04, p.y - 0.25], [f(p) + 0.04, p.y - l.thick + 0.05], [f(p) + 0.19, p.y - l.thick + 0.05], [f(p) + 0.19, p.y - l.thick], [f(p) - 0.19, p.y - l.thick], [f(p) - 0.19, p.y - l.thick + 0.05], [f(p) - 0.04, p.y - l.thick + 0.05], [f(p) - 0.04, p.y - 0.25]]); }
      }
    }
    for (const s of l.pike ? [] : [...l.open, ...(l.open2 ?? [])]) if (s > 1 && s < l.length - 1) { const p = D.station(l, s), A = pt(p, -p.l, -0.2), B = pt(p, p.r, -0.2), U = pt(p, p.r, p.y - 0.2), V = pt(p, -p.l, p.y - 0.2); set('main', FIN.concrete, C.concrete); if (s < l.length / 2) K.quad(B, A, V, U); else K.quad(A, B, U, V); }
    D.edges(l, (i, side, a, b, w) => {
      const o = (p) => w(p), n = (p) => w(p) - side * 0.4, m = (p) => w(p) - side * 0.18, open = isOpen(l, a, b) || (l.pike && side < 0 && a.s < l.open[0]), dn = (p) => (open ? p.y - 0.45 : l.pike ? Math.min(p.y - 0.2, 0) : Math.min(0, landY(p.x, p.z)) - 0.3);
      const k = (p) => (l.pike && p.s < l.open[0] ? 1 : Math.min(1, (p.y - Math.min(0, landY(p.x, p.z))) / 0.5)); // the barrier grows out of the ground (the turnpike's goes on from the cutting's parapet)
      set('main', FIN.concrete, C.concrete);
      const face = side < 0 ? (p) => [[o(p), dn(p)], [o(p), p.y + 0.86 * k(p)], [m(p), p.y + 0.86 * k(p)], [m(p) + 0.05, p.y + 0.33 * k(p)], [n(p), p.y + 0.2 * k(p)], [n(p), p.y]]
        : (p) => [[n(p), p.y], [n(p), p.y + 0.2 * k(p)], [m(p) - 0.05, p.y + 0.33 * k(p)], [m(p), p.y + 0.86 * k(p)], [o(p), p.y + 0.86 * k(p)], [o(p), dn(p)]];
      strip(a, b, face);
      if (a.y > 1 && b.y > 1) { set('mid', FIN.steel, C.grey); strip(a, b, (p) => { const u = w(p) - side * 0.09, y = p.y + 1.16; return [[u - 0.05, y - 0.04], [u - 0.05, y + 0.04], [u + 0.05, y + 0.04], [u + 0.05, y - 0.04], [u - 0.05, y - 0.04]]; }); }
    });
    for (const { p, end, u0, u1 } of D.shoulders(l)) { // the barrier goes round the corner to the narrower deck's
      const at = (d, y) => { const c = pt(p, (u0 + u1) / 2, p.y + y); return [c[0] - p.tx * end * d, c[1], c[2] - p.tz * end * d]; }, half = (u1 - u0) / 2;
      set('main', FIN.concrete, C.concrete); K.box(at(0.1, 0.205), [half, 0.655, 0.1], [p.nx, p.nz]);
      set('mid', FIN.steel, C.grey); K.box(at(0.09, 1.16), [half, 0.04, 0.05], [p.nx, p.nz]);
    }
    for (const side of [-1, 1]) postsAlong(l, side, 2.6, (p, w) => { if (p.y > 1.1) { set('mid', FIN.steel, C.grey); K.box(pt(p, w - side * 0.09, p.y + 1.0), [0.05, 0.15, 0.05], [p.tx, p.tz], 'tb'); } });
    if (l.pike) return; // (its lines: viaduct-draw.js)
    const e = (d, side) => (p) => side * ((side < 0 ? p.rl : p.rr) - d);
    line(l, 1, l.length - 1, e(0.35, -1), 0.12, l.lanes === 'two' ? C.white : C.yellow, 0.025); line(l, 1, l.length - 1, e(0.35, 1), 0.12, C.white, 0.025);
    const plain = l.id.startsWith('cg-') && l.id !== 'cg-main' ? 45 : l.bare ?? 0; // no lines where the four ramps still share one deck
    if (l.lanes === 'two') { line(l, 1, l.length - 2, -0.13, 0.1, C.yellow, 0.025); line(l, 1, l.length - 2, 0.13, 0.1, C.yellow, 0.025); dashes(l, 2, l.length - 2, -3.5); dashes(l, 2, l.length - 2, 3.5); }
    else if (!l.taper) dashes(l, plain + 2, l.narrow ? l.project(...l.narrow.from) : l.length - 2, 0);
  }

  // ---- the freight bridge --------------------------------------------------------------------------
  function rail(l) {
    const [o0, o1] = l.open;
    for (let i = 0; i + 1 < l.st.length; i++) {
      const a = l.st[i], b = l.st[i + 1];
      if (isOpen(l, a, b)) {
        for (const e of [-1, 1]) {
          const u = e * 2.45; set('main', FIN.steel, C.rust);
          for (const [y0, y1, w] of [[-0.8, -0.74, 0.24], [-0.8, 1.1, 0.03], [1.04, 1.1, 0.24]]) strip(a, b, (p) => [[u - w, p.y + y0], [u - w, p.y + y1], [u + w, p.y + y1], [u + w, p.y + y0], [u - w, p.y + y0]]);
        }
        set('main', FIN.steel, C.dark); strip(a, b, (p) => [[2.4, p.y - 0.55], [-2.4, p.y - 0.55]]);
        set('main', FIN.wood, 0x4a4036); strip(a, b, (p) => [[-2.4, p.y - 0.1], [2.4, p.y - 0.1]]);
      } else {
        set('main', FIN.crushed, C.ballast); strip(a, b, (p) => [[-p.l, p.y - 0.05], [-1.6, p.y + 0.01], [1.6, p.y + 0.01], [p.r, p.y - 0.05]]);
        if (b.y > 0.1 || a.y > 0.1) { set('main', FIN.stone, C.stone); strip(a, b, (p) => [[-p.l, footOf(p, -p.l)], [-p.l, p.y + 0.12], [-p.l + 0.35, p.y + 0.12], [-p.l + 0.35, p.y - 0.1]]); strip(a, b, (p) => [[p.r - 0.35, p.y - 0.1], [p.r - 0.35, p.y + 0.12], [p.r, p.y + 0.12], [p.r, footOf(p, p.r)]]); }
      }
      for (const e of [-1, 1]) { set('mid', FIN.steel, C.railHead); const u = e * 0.75; strip(a, b, (p) => [[u - 0.035, p.y - 0.03], [u - 0.035, p.y + 0.15], [u + 0.035, p.y + 0.15], [u + 0.035, p.y - 0.03]]); }
    }
    for (let s = 0.3; s < l.length; s += 0.62) { const p = D.station(l, s); set('close', FIN.wood, C.tie); K.box(pt(p, 0, p.y - 0.04), [0.115, 0.07, 1.3], [p.tx, p.tz], 'b'); }
    // stiffeners on both faces of the girders, field splices
    for (let s = o0 + 0.6; s < o1; s += 1.55) for (const e of [-1, 1]) { const p = D.station(l, s); set('mid', FIN.steel, C.rust); K.box(pt(p, e * 2.45, p.y + 0.15), [0.03, 0.88, 0.17], [p.tx, p.tz], 'tb'); }
    // painted scrawl over the girders' flanks (LOOK 2018, 2025): blots, no words, no letters
    const rnd = (a) => { const v = Math.sin(a * 91.7) * 43758.5; return v - Math.floor(v); };
    for (let s = o0 + 8, k = 0; s < o1 - 3; s += 1.25, k++) for (const e of [-1, 1]) {
      for (let j = 0; j < 2; j++) {
        const r = (n) => rnd(k * 7.3 + e * 3.1 + j * 11.7 + n); if (r(0) < 0.35) continue;
        const p = D.station(l, s + r(1) * 1.1), w = 0.18 + r(2) * 0.42, y0 = p.y - 0.65 + r(3) * 0.8, h = 0.18 + r(4) * 0.6, u = e * (2.486 + j * 0.004), q = (d, y) => { const c = pt(p, u, Math.min(y, p.y + 1.0)); return [c[0] + p.tx * d, c[1], c[2] + p.tz * d]; };
        set('mid', FIN.plain, [0xb8b6ac, 0xa9524a, 0xb8b6ac, 0x8f3f3a, 0x9da3a2, 0x5c6f80][Math.floor(r(5) * 6)]);
        const n = 6, pts = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, R = 0.65 + r(6 + i) * 0.5; pts.push(q(Math.cos(a) * w * R, y0 + h / 2 + Math.sin(a) * h * 0.5 * R)); }
        for (let i = 1; i + 1 < n; i++) if (e > 0) K.tri(pts[0], pts[i], pts[i + 1]); else K.tri(pts[0], pts[i + 1], pts[i]);
      }
    }
    // low-bridge boards over the parkway, yellow and blank
    for (const e of [-1, 1]) { const p = D.station(l, l.project(-306, -222.5)); set('main', FIN.plain, 0xdcb43a); K.box(pt(p, e * 2.55, p.y + 0.1), [1.75, 0.3, 0.03], [p.tx, p.tz]); }
    // chain-link on the banked part, a gate across each end
    D.edges(l, (i, side, a, b, w) => { if (!isOpen(l, a, b) && a.s > 1.5 && b.s < l.length - 1.5) linkFence(pt(a, w(a) - side * 0.17, a.y + 0.12), pt(b, w(b) - side * 0.17, b.y + 0.12), 1.8); });
    for (const s of [2, l.length - 2]) { const p = D.station(l, s); linkFence(pt(p, -p.l, p.y), pt(p, p.r, p.y), 2, true); }
    for (const [k, s] of l.open.entries()) { const p = D.station(l, s); set('main', FIN.stone, C.stone); const lo = k ? WATER_LOW - 0.5 : footOf(p, 0.1), hi = p.y - 0.4; K.box(pt(p, 0, (lo + hi) / 2), [0.8, (hi - lo) / 2, 3.0], [p.tx, p.tz], 'b'); }
  }
  /** Chain-link between two points: fabric, top rail, a post at the first point. */
  function linkFence(a, b, h, both = false) {
    set('mid', FIN.mesh, 0x9aa09e); K.sheet(a, b, [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]]);
    K.fin = FIN.steel; K.beam([a[0], a[1] + h, a[2]], [b[0], b[1] + h, b[2]], 0.045, 0.045);
    K.beam(a, [a[0], a[1] + h + 0.05, a[2]], 0.06, 0.06); if (both) K.beam(b, [b[0], b[1] + h + 0.05, b[2]], 0.06, 0.06);
  }

  // ---- footbridges, ramps, landings, stairs -----------------------------------------------------------
  function railing(l, col, tall = 1.1) {
    const cream = l.id.startsWith('silber'), solid = l.kind === 'stair' && l.id.startsWith('bu-'); if (cream) col = 0xdcd6c4; // LOOK 2011: four level tubes
    D.edges(l, (i, side, a, b, w) => {
      const u = (p) => w(p) - side * 0.06; set('mid', FIN.steel, col);
      for (const h of cream ? [0.18, 0.46, 0.74, 1.02] : [0.1, 0.92, tall]) strip(a, b, (p) => [[u(p) - 0.025, p.y + h - 0.025], [u(p) - 0.025, p.y + h + 0.025], [u(p) + 0.025, p.y + h + 0.025], [u(p) + 0.025, p.y + h - 0.025], [u(p) - 0.025, p.y + h - 0.025]]);
      if (!cream) { K.fin = solid ? FIN.steel : FIN.bars; K.sheet(pt(a, u(a), a.y + 0.1), pt(b, u(b), b.y + 0.1), pt(b, u(b), b.y + 0.92), pt(a, u(a), a.y + 0.92)); }
      K.fin = FIN.steel; for (const p of i === l.st.length - 2 ? [a, b] : [a]) K.box(pt(p, u(p), p.y + tall / 2), [0.035, tall / 2, 0.035], [p.tx, p.tz], 'tb');
    });
    const ends = D.shoulders(l).map(({ p, u0, u1 }) => [p, u0, u1]); if (l.endRail) { const p = l.st[l.st.length - 1]; ends.push([p, -p.l, p.r]); }
    for (const [p, u0, u1] of ends) { const A = pt(p, u0, 0), B = pt(p, u1, 0), y = (q, h) => [q[0], p.y + h, q[2]]; set('mid', FIN.steel, col); for (const h of cream ? [0.18, 0.46, 0.74, 1.02] : [0.1, 0.92, tall]) K.beam(y(A, h), y(B, h), 0.05, 0.05); K.fin = FIN.bars; if (!cream) K.sheet(y(A, 0.1), y(B, 0.1), y(B, 0.92), y(A, 0.92)); }
  }
  function foot(l) {
    const iron = l.id.startsWith('bu-');
    for (let i = 0; i + 1 < l.st.length; i++) {
      const a = l.st[i], b = l.st[i + 1], open = isOpen(l, a, b) || iron;
      set('main', iron ? FIN.steel : FIN.concrete, iron ? C.iron : C.walk); strip(a, b, (p) => [[-p.l, p.y + 0.004], [p.r, p.y + 0.004]]);
      if (open) { set('main', FIN.steel, colourOf(l)); const t = l.thick; strip(a, b, (p) => [[-p.l, p.y - t], [-p.l, p.y]]); strip(a, b, (p) => [[p.r, p.y], [p.r, p.y - t]]); set('main', FIN.concrete, C.concreteDark); strip(a, b, (p) => [[p.r, p.y - 0.2], [-p.l, p.y - 0.2]]); }
      else { set('main', FIN.concrete, C.concrete); strip(a, b, (p) => [[-p.l, footOf(p, -p.l)], [-p.l, p.y]]); strip(a, b, (p) => [[p.r, p.y], [p.r, footOf(p, p.r)]]); }
    }
    for (const [k, p] of [l.st[0], l.st[l.st.length - 1]].entries()) { const lo = D.isOpen(l, p.s) || iron ? p.y - l.thick : Math.min(footOf(p, -p.l), footOf(p, p.r)); set('main', FIN.concrete, C.concrete); const A = pt(p, -p.l, lo), B = pt(p, p.r, lo), U = pt(p, p.r, p.y), V = pt(p, -p.l, p.y); if (k) K.quad(B, A, V, U); else K.quad(A, B, U, V); }
    if (iron) for (const e of [-1, 1]) for (const p of [l.st[0], l.st[l.st.length - 1]]) { set('mid', FIN.steel, C.iron); K.beam(pt(p, e * (p.l - 0.1), footOf(p, e * p.l)), pt(p, e * (p.l - 0.1), p.y), 0.14, 0.14); }
    railing(l, colourOf(l));
    if (l.id === 'silber-foot') for (const [z, e] of [[-104.6, -1], [-111.3, 1]]) { const p = D.station(l, l.project(561.5, z)); set('main', FIN.plain, 0xdcb43a); K.box(pt(p, e * (p.l + 0.05), p.y - 0.25), [1.75, 0.3, 0.03], [p.tx, p.tz]); }
  }
  function stair(l) {
    const iron = l.id.startsWith('bu-'), a = l.st[0], b = l.st[l.st.length - 1], H = b.y - a.y, n = Math.max(2, Math.round(H / 0.172)), open = D.isOpen(l, l.length / 2) || iron, w = a.l;
    for (let k = 0; k < n; k++) { // risers and treads
      const s = (l.length * k) / n, p = D.station(l, s), q = D.station(l, (l.length * (k + 1)) / n), y0 = a.y + (H * k) / n, y1 = a.y + (H * (k + 1)) / n;
      set('mid', iron ? FIN.steel : FIN.concrete, iron ? 0x4a5451 : C.walk);
      K.quad(pt(p, -w, y0), pt(p, w, y0), pt(p, w, y1), pt(p, -w, y1)); // riser, facing down the flight
      K.quad(pt(p, -w, y1), pt(p, w, y1), pt(q, w, y1), pt(q, -w, y1));
      if (!iron) { set('close', FIN.plain, 0xcfcab9); const e = D.station(l, s + 0.05); K.quad(pt(p, -w + 0.05, y1 + 0.004), pt(p, w - 0.05, y1 + 0.004), pt(e, w - 0.05, y1 + 0.004), pt(e, -w + 0.05, y1 + 0.004)); }
    }
    for (let i = 0; i + 1 < l.st.length; i++) {
      const p = l.st[i], q = l.st[i + 1], lo = (r, e) => (open ? r.y - 0.32 : footOf(r, e * w));
      set('main', open ? FIN.steel : FIN.concrete, open ? colourOf(l) : C.concrete);
      for (const e of [-1, 1]) { const u0 = e * w - (e > 0 ? 0 : 0.06), u1 = u0 + 0.06; strip(p, q, (r) => [[u0, lo(r, e)], [u0, r.y + 0.2], [u1, r.y + 0.2], [u1, lo(r, e)]]); }
      if (open) { set('main', FIN.steel, C.dark); strip(p, q, (r) => [[w, r.y - 0.25], [-w, r.y - 0.25]]); }
    }
    if (!open) { set('main', FIN.concrete, C.concrete); const y = Math.min(footOf(b, w), footOf(b, -w)); K.quad(pt(b, w, y), pt(b, -w, y), pt(b, -w, b.y), pt(b, w, b.y)); }
    railing(l, colourOf(l));
    // a handrail that runs on past the lowest step
    if (a.y - landY(a.x, a.z) < 0.01) for (const e of [-1, 1]) { set('close', FIN.steel, colourOf(l)); const p = pt(a, e * (w - 0.06), a.y + 0.92), o = [p[0] - a.tx * 0.3, a.y + 0.9, p[2] - a.tz * 0.3]; K.beam(p, o, 0.045, 0.045); K.beam(o, [o[0], a.y, o[2]], 0.045, 0.045); }
  }

  function piers() {
    const done = new Set(), block = (p, top, foot) => K.box([p.x, (top + foot) / 2, p.z], [p.hl, (top - foot) / 2, p.hw], [p.tx, p.tz], 'b');
    for (const p of D.piers()) {
      const ax = [p.tx, p.tz];
      if (p.kind === 'column') {
        set('main', FIN.concrete, C.concrete); K.tube([p.x, p.foot ?? landY(p.x, p.z) - 0.2, p.z], [p.x, p.top - 0.75, p.z], p.hw, 10);
        const key = `${p.leg.id}${p.s}`; if (done.has(key)) continue; done.add(key);
        const c = D.station(p.leg, p.s); K.box(pt(c, 0, p.top - 0.4), [0.55, 0.4, p.leg.pike ? c.r - 1.2 : p.leg.slip ? c.r - 0.6 : p.leg.half > 6 ? 6.9 : 3.8], ax);
      } else if (p.kind === 'foot') { set('main', FIN.concrete, C.concrete); block(p, p.top, landY(p.x, p.z) - 0.3); }
      else if (p.kind === 'wall') { set('main', FIN.stone, C.stone); block(p, p.top - 0.4, landY(p.x, p.z) - 0.3); }
      else if (p.kind === 'mass') { set('main', FIN.stone, C.stone); block(p, p.top + 0.5, WATER_LOW - 0.9); }
      else { // low piers of the freight bridge, with a coping
        const top = p.top; set('main', FIN.stone, C.stone); block(p, top, WATER_LOW - 0.9); K.col = C.stoneCap; K.box([p.x, top - 0.14, p.z], [p.hl + 0.12, 0.14, p.hw + 0.12], ax);
      }
    }
  }
}
