// Everything painted on the street that is not a line: turn arrows and plain words, bicycles, shared lane
// marks, green paint, parking stalls, bus stop boxes, accessible bays, yield teeth, ghosts of old paint.
// Placed once by tools/bake_roadnet.mjs (roadnet.json `marks`), drawn by src/markings.js. Pure.
//
//   roadMarks(net, shape, at, data) -> { glyphs: [[k, x, z, ux, uz, c]], fields: [[c, x, z, x, z, ...]] }
//     k  index into GLYPHS (src/road-glyphs.js), at (x, z) heading (ux, uz); c  index into MARK_COLORS
//     fields: convex polygons, painted in this order, before the glyphs
//     at: { chainage(x, z) -> { s, side: 'N'|'S', d } }; data: tools/street-marks.mjs
import { glyph } from './road-glyphs.js';

export const GLYPHS = ['arrow_s', 'arrow_l', 'arrow_r', 'arrow_sl', 'arrow_sr', 'arrow_lr', 'bike', 'bike_arrow', 'chevrons', 'wheelchair', 'tooth', 'word:ONLY', 'word:BUS', 'word:STOP'];
export const MARK_COLORS = ['white', 'green', 'seaGreen', 'blue', 'ghost', 'blackout', 'charcoal'];
const [WHITE, GREEN, SEA, BLUE, GHOST, BLACKOUT, CHARCOAL] = [0, 1, 2, 3, 4, 5, 6];
const BIKE_W = 1.52, STALL = 6.4, LINE = 0.1; // (a stall as long as the places of src/traffic.js)

export function roadMarks(net, shape, at, data) {
  const nb = {}, glyphs = [], fields = [], o = { x: 0, z: 0, heading: 0 }, r2 = (v) => Math.round(v * 100) / 100;
  const rnd = (x, z, k = 0) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
  const pose = (l, s) => { net.sampleLane(l, s, o); return { x: o.x, z: o.z, ux: -Math.sin(o.heading), uz: -Math.cos(o.heading) }; };
  /** r m to the right, f m ahead of p */
  const off = (p, r, f = 0) => [p.x - p.uz * r + p.ux * f, p.z + p.ux * r + p.uz * f];
  const walks = net.crosswalks.map((c) => { const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]); return { c, L, ux: (c.b[0] - c.a[0]) / L, uz: (c.b[1] - c.a[1]) / L }; });
  const onWalk = (x, z, pad = 0.4) => walks.some(({ c, L, ux, uz }) => { const px = x - c.a[0], pz = z - c.a[1], s = px * ux + pz * uz; return s > -pad && s < L + pad && Math.abs(pz * ux - px * uz) < c.width / 2 + pad; });
  const fits = (p, name, layer, road = true) => { const g = glyph(name); return [[-g.w / 2, 0], [g.w / 2, 0], [-g.w / 2, g.h], [g.w / 2, g.h]].every(([r, f]) => { const q = off(p, r, f); return (!road || shape.layer(q[0], q[1]) === layer) && !onWalk(q[0], q[1]); }); };
  /** a glyph whose middle line lies r m right of the lane, its foot at s; false when it does not fit */
  const put = (name, l, s, r = 0, c = WHITE, road = true, layer = l.layer ?? 0) => {
    if (s < 0.3 || s + glyph(name).h > l.length) return false;
    const p = pose(l, s), [x, z] = off(p, r), q = { ...p, x, z };
    if (!fits(q, name, layer, road)) return false;
    glyphs.push([GLYPHS.indexOf(name), r2(x), r2(z), r2(p.ux * 10) / 10, r2(p.uz * 10) / 10, c]); return true;
  };
  const field = (c, ...pts) => fields.push([c, ...pts.flat().map(r2)]);
  /** a strip r0..r1 right of a lane from s0 to s1 */
  const strip = (c, l, s0, s1, r0, r1) => { const n = Math.max(1, Math.ceil((s1 - s0) / 3)); let a = pose(l, s0); for (let k = 1; k <= n; k++) { const b = pose(l, s0 + ((s1 - s0) * k) / n); field(c, off(a, r0), off(b, r0), off(b, r1), off(a, r1)); a = b; } };

  /** is that strip wholly on a carriageway, a hand from its kerbs, and on no crosswalk? */
  const onRoad = (l, s0, s1, r0, r1) => [s0, s1].every((s) => { const p = pose(l, s), out = Math.sign(r1 - r0) * 0.15; return [r0, r1 + out].every((r) => { const [x, z] = off(p, r); return shape.layer(x, z) !== null && !onWalk(x, z, 0.1); }); });

  // ---- arrows and ONLY: the lanes the map gives turns for ------------------------------------------
  for (const l of net.lanes) {
    if (!l.turns || !l.stop || (l.stop.control !== 'signal' && l.stop.control !== 'stop')) continue;
    const t = l.turns, k = t === 's' ? 'arrow_s' : t === 'l' ? 'arrow_l' : t === 'r' ? 'arrow_r' : t === 'ls' ? 'arrow_sl' : t === 'rs' ? 'arrow_sr' : t === 'lr' ? 'arrow_lr' : null;
    if (!k) continue;
    const s1 = l.stop.s - 7.6 - glyph(k).h;                     // the head of the first arrow 7.6 m behind the line
    const only = t.length === 1 && t !== 's';              // then a word where the lane may do nothing else
    // (a stop line on a short piece inside the junction, as at the foot of the river bridge: on the lanes that lead to it)
    const on = l.length > 12 ? [[l, s1]] : net.lanes.filter((p) => p.kind === 'lane' && !p.turns && p.road !== l.road && p.next.some((c) => net.lanes[c].turn === 's' && net.lanes[c].next.includes(l.id))).map((p) => [p, Math.min(p.length - 2.6 - 2.44, s1 + p.length + 4)]);
    for (let [p, s] of on) {
      if (p !== l) for (let n = 0; n < 12 && !fits(pose(p, s), k, p.layer ?? 0); n++) s -= 1; // clear of the crossing and of the bridge's edge
      if (!put(k, p, s)) continue;
      if (only) put('word:ONLY', p, s - 4.2 - 2.44);
      put(k, p, s - (only ? 12.2 : 12.16 + glyph(k).h));
    }
  }
  // ---- where a walk crosses the cycle track: three bars, and yield teeth before them ------------------------
  const walked = []; // [bikeway, s]: no bicycle is painted there
  for (const r of net.ramps) for (const b of net.bikeways) {
    if (b.kind !== 'track' || r.style === 'none') continue;
    const c = net.crosswalks[r.crosswalk]; if (c.signal < 0 && c.style === 'none') continue;
    const h = net.nearestBikeway(r.x + r.ux * 1.6, r.z + r.uz * 1.6, nb); if (!h || h.bikeway !== b.id || h.dist > 1.4 || h.s < 1.2 || h.s > b.length - 0.8) continue;
    const p = pose(b, h.s); if (Math.abs(p.ux * r.ux + p.uz * r.uz) > 0.5) continue;
    walked.push([b.id, h.s]);
    for (const v of [-0.5, 0, 0.5]) strip(WHITE, b, h.s - 0.6, h.s + 0.6, v - 0.15, v + 0.15);
    const s = h.s - 1.9; if (s > 0.3) for (let v = -0.45; v <= 0.46; v += 0.45) put('tooth', b, s, v, b.surface === 'brick' ? CHARCOAL : WHITE, false);
  }
  // ---- bicycles on painted lanes (white) and tracks ------------------------------------------------
  const EVERY = 45.7;
  for (const b of net.bikeways) {
    if (b.kind !== 'lane' && b.kind !== 'track') continue;
    const road = b.kind === 'lane', c = b.surface === 'brick' ? CHARCOAL : WHITE;
    for (let s0 = 3; s0 < b.length - 6; s0 += EVERY) {
      let s = s0; for (const [k, c0] of walked) if (k === b.id && s < c0 + 1 && s + 5.5 > c0 - 2.2) s = c0 + 1.5; // on past the walk
      const p = pose(b, s), ly = shape.layer(p.x, p.z) ?? 0;
      if (put('bike', b, s, 0, c, road, ly)) put('bike_arrow', b, s + 3.66, 0, c, road, ly);
    }
  }
  // ---- shared lane marks ---------------------------------------------------------------------------
  for (const l of net.lanes) {
    if (!l.shared || l.index !== 0 || l.length < 14) continue;
    for (let s = 6; s < (l.stop?.s ?? l.length) - 8; s += 76) {
      const p = pose(l, s), bk = net.nearestBikeway(p.x, p.z, nb); if (bk && bk.dist < 8.5 && net.bikeways[bk.bikeway].kind !== 'path') continue;
      if (put('bike', l, s)) put('chevrons', l, s + 1.95);
    }
  }
  // ---- green paint with white squares along both edges, and the bicycle box --------------------------
  const avenue = []; // the avenue's bikeways, their chainage every half metre
  for (const b of net.bikeways) {
    if (b.kind === 'path' || b.length < 0.8) continue;
    const m = pose(b, b.length / 2); if (at.chainage(m.x, m.z).d > 35) continue;
    const n = Math.max(1, Math.round(b.length / 0.5)), q = [];
    for (let k = 0; k <= n; k++) { const p = pose(b, (b.length * k) / n), c = at.chainage(p.x, p.z); q.push({ s: c.s, side: c.side, along: c.d < 30 && (b.kind === 'track' || shape.layer(p.x, p.z) !== null) && Math.abs(p.ux * c.tx + p.uz * c.tz) > 0.8 && ![-0.7, 0, 0.7].some((r) => onWalk(...off(p, r), 0.25)) }); }
    avenue.push({ b, n, q });
  }
  // green all along (the river bridge), and the mouth of its joints
  for (const b of net.bikeways) if (b.surface === 'green' && b.length > 0.8) strip(GREEN, b, 0, b.length, -BIKE_W / 2, BIKE_W / 2);
  for (const [side, s0, s1] of data.GREEN) {
    const dark = s0 === 197, c = dark ? SEA : GREEN;
    for (const { b, n, q: list } of avenue) {
      let from = null;
      for (let k = 0; k <= n + 1; k++) {
        const s = Math.min(b.length, (b.length * k) / n), q = list[k], on = k <= n && q.along && q.side === side && q.s >= s0 && q.s <= s1;
        if (on && from === null) from = s;
        if (!on && from !== null) {
          const to = Math.min(b.length, (b.length * (k - 1)) / n);
          if (to - from > 0.8) {
            strip(c, b, from, to, -BIKE_W / 2, BIKE_W / 2);
            if (!dark) for (let a = from + 0.2; a + 0.4 < to; a += 0.9) for (const sg of [-1, 1]) if (onRoad(b, a, a + 0.4, sg * (BIKE_W / 2), sg * (BIKE_W / 2 + 0.4))) strip(WHITE, b, a, a + 0.4, sg * (BIKE_W / 2 + 0.2) - 0.2, sg * (BIKE_W / 2 + 0.2) + 0.2);
          }
          from = null;
        }
      }
    }
  }
  // on other streets: at both sides of a junction, or all along
  for (const b of net.bikeways) {
    if (!b.green || b.surface === 'green') continue;
    const ly = (() => { const p = pose(b, b.length / 2); return shape.layer(p.x, p.z); })(), run = (s0, s1) => { let from = null; for (let s = s0; s < s1 + 0.5; s += 0.5) { const p = pose(b, Math.min(s, b.length)), ok = s < s1 && [-0.7, 0.7].every((r) => shape.layer(...off(p, r)) === ly && !onWalk(...off(p, r), 0.1)); if (ok && from === null) from = s; if (!ok && from !== null) { if (s - from > 1) strip(GREEN, b, from, Math.min(s, s1, b.length), -BIKE_W / 2 + 0.07, BIKE_W / 2 - 0.07); from = null; } } };
    if (b.green === 4) run(0, b.length); else { const both = b.length < 26 && b.green === 3; if (both) run(0, b.length); else { if (b.green & 1) run(0, 12.2); if (b.green & 2) run(b.length - 12.2, b.length); } }
  }
  // ---- through a big junction: green blocks between dotted edges, and the box to turn left in two steps -----
  const turnBox = (p) => { // its middle, facing the way the rider goes on
    const W = 1.5, H = 1.1, q = (r, f) => off(p, r, f), c = [q(-W, -H), q(W, -H), q(W, H), q(-W, H)];
    if (!c.every(([x, z]) => shape.street(x, z) && shape.clear(x, z) < -0.1 && !onWalk(x, z, 0.1))) return false;
    field(GREEN, ...c); for (const [a, b, d, e] of [[-W, W, -H, -H + 0.1], [-W, W, H - 0.1, H], [-W, -W + 0.1, -H, H], [W - 0.1, W, -H, H]]) field(WHITE, q(a, d), q(b, d), q(b, e), q(a, e));
    for (const [name, r] of [['bike', -0.7], ['bike_arrow', 0.75]]) { const [x, z] = q(r, -0.92); glyphs.push([GLYPHS.indexOf(name), r2(x), r2(z), r2(p.ux * 10) / 10, r2(p.uz * 10) / 10, WHITE]); }
    return true;
  };
  let boxes = 0;
  const clearOfRiders = (p) => { const b = net.nearestBikeway(p.x, p.z, nb); return !b || b.dist > 2; };
  for (const [side, s, d] of data.TURN_BOXES) boxes += [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, -1.6].some((e) => [0, 1, -1, 2, -2, 3, -3, 4, -4].some((g) => { const p = at.place(side, s + g, d + e); return clearOfRiders(p) && turnBox(p); })) ? 1 : 0;
  for (const [lng, lat] of data.GREEN_CROSSINGS) {
    const [cx, cz] = at.world(lng, lat);
    for (const b of net.bikeways) {
      if (b.kind !== 'connector' || b.length < 8 || !b.next.some((i) => net.bikeways[i].green) || !net.bikeways.some((x) => x.green && x.next.includes(b.id))) continue;
      const m = pose(b, b.length / 2), a = pose(b, 0.2), e = pose(b, b.length - 0.2); if (Math.hypot(m.x - cx, m.z - cz) > 45 || a.ux * e.ux + a.uz * e.uz < 0.8) continue;
      const fine = (s) => { const p = pose(b, s); return [-0.95, 0.95].every((r) => { const [x, z] = off(p, r); return shape.layer(x, z) === 0 && !onWalk(x, z, 0.1); }); };
      for (let s = 0.6; s + 0.61 < b.length; s += 1.83) if (fine(s) && fine(s + 0.61)) { strip(GREEN, b, s, s + 0.61, -0.61, 0.61); for (const sg of [-1, 1]) strip(WHITE, b, s, s + 0.61, sg * 0.84 - 0.08, sg * 0.84 + 0.08); }
      // the box: right of the riders' way, past the first crosswalk, facing left
      if (b.length > 25) { let set = false; for (let s = 8; s < b.length * 0.6 && !set; s += 1) for (let r = 2.4; r < 5 && !set; r += 0.4) { const p = pose(b, s), [x, z] = off(p, r); set = turnBox({ x, z, ux: p.uz, uz: -p.ux }); } boxes += set ? 1 : 0; }
    }
  }
  for (const l of net.lanes) {
    if (!l.box) continue;
    // (straight on from the stop line: the lane itself ends there)
    const p = pose(l, l.stop.s), w = l.width / 2 - 0.05, q = (r, f) => off(p, r, f);
    let d = 3.9; while (d > 1.9 && [-w, 0, w].some((r) => onWalk(...q(r, d + 0.3), 0.15))) d -= 0.1; // (up to the crossing, which lies askew)
    if (d < 2.6) continue;
    field(SEA, q(-w, 0.45), q(-w, d - 0.3), q(w, d - 0.3), q(w, 0.45)); field(WHITE, q(-w, d - 0.3), q(-w, d), q(w, d), q(w, d - 0.3));
    const [x, z] = q(0, (d - 0.3 + 0.45 - 1.83) / 2); glyphs.push([GLYPHS.indexOf('bike'), r2(x), r2(z), r2(p.ux * 10) / 10, r2(p.uz * 10) / 10, WHITE]);
  }
  // ---- parking: stalls on the avenue, the accessible bays ---------------------------------------------
  const bays = [], slots = []; // every place on the avenue
  net.parking.forEach((st, i) => { const l = net.lanes[st.lane]; if (!l.main) return; const n = Math.floor((st.s1 - st.s0) / STALL), pad = (st.s1 - st.s0 - n * STALL) / 2;
    for (let k = 0; k < n; k++) { const a = st.s0 + pad + k * STALL, p = pose(l, a + STALL / 2), q = at.chainage(p.x, p.z); slots.push({ i, k, l, a, st, s: q.s, side: q.side }); } });
  for (const [side, s] of data.ACCESSIBLE_BAYS) {
    let best = null;
    for (const q of slots) { const d = Math.abs(q.s - s); if (q.side === side && d < 14 && (!best || d < best.d)) best = { ...q, d }; }
    if (best) bays.push(best);
  }
  net.parking.forEach((st, i) => {
    const l = net.lanes[st.lane];
    if (l.stalls) { // a T between two places, on the side of the traffic; some have worn off
      const n = Math.floor((st.s1 - st.s0) / STALL), pad = (st.s1 - st.s0 - n * STALL) / 2, sg = Math.sign(st.offset), e = st.offset - (sg * st.width) / 2, span = (a, b) => [Math.min(a, b), Math.max(a, b)];
      if (n > 0) for (let k = 0; k <= n; k++) { const s = st.s0 + pad + k * STALL, p = pose(l, s), w = rnd(p.x, p.z, 3), c = w < 0.3 ? GHOST : WHITE; if (w < 0.12 || s < 0.4 || s > l.length - 0.4) continue; strip(c, l, s - LINE / 2, s + LINE / 2, ...span(e, e + sg * 0.75)); strip(c, l, Math.max(0, s - 0.3), s + 0.3, ...span(e, e + sg * LINE)); }
    }
    if (!l.main) return;
    const n = Math.floor((st.s1 - st.s0) / STALL), pad = (st.s1 - st.s0 - n * STALL) / 2, r0 = st.offset - st.width / 2, r1 = st.offset + st.width / 2 - 0.1;
    for (let k = 0; k <= n; k++) { const s = st.s0 + pad + k * STALL; strip(WHITE, l, s - LINE / 2, s + LINE / 2, r0, r1); }
    for (const b of bays) if (b.i === i) { const m = b.a + STALL / 2; strip(BLUE, l, m - 0.75, m + 0.75, st.offset - 0.75, st.offset + 0.75); put('wheelchair', l, m - 0.55, st.offset); }
  });
  // ---- bus stops at the kerb: a box and the words ------------------------------------------------------
  const seen = new Set();
  for (const r of net.busRoutes) for (const st of r.stops) {
    const key = `${net.lanes[st.lane].road}:${net.lanes[st.lane].dir}:${Math.round(st.s)}`; if (seen.has(key)) continue; seen.add(key);
    // (the kerb lane beside the stop: the westbound route is on the second lane)
    const own = net.lanes[st.lane], l = net.lanes.find((x) => x.kind === 'lane' && x.road === own.road && x.dir === own.dir && x.index === 0) ?? own; if (!l.main || l.layer) continue;
    const p = pose(l, st.s), on = (x, z) => shape.layer(x, z) === 0, q = shape.span(p.x, p.z, -p.uz, p.ux, -1, 9, 0, on); if (!q) continue;
    const bk = net.nearestBikeway(...off(p, l.width / 2 + 0.8), nb), painted = bk && bk.dist < 1.2 && net.bikeways[bk.bikeway].kind !== 'path';
    const r0 = l.width / 2 + (painted ? BIKE_W + 0.15 : 0.15), r1 = q[1] - 0.15; if (r1 - r0 < 1.9) continue;
    let a = st.s, b = st.s; const free = (s) => { const g = pose(l, s), e = off(g, r1), f = off(g, r0); return s > 1 && s < l.length - 1 && on(...e) && on(...f) && !onWalk(...e, 1) && !onWalk(...f, 1) && !net.parking.some((x) => x.lane === l.id && s > x.s0 - 0.5 && s < x.s1 + 0.5); };
    while (b - st.s < 5 && free(b + 0.5)) b += 0.5; while (b - a < 27 && free(a - 0.5)) a -= 0.5;
    if (b - a < 10) continue;
    // (beside a bicycle lane that lane's own line, dotted here, is the long side: not two lines a hand apart)
    if (!painted) strip(WHITE, l, a, b, r0, r0 + 0.2); for (const s of [a, b]) strip(WHITE, l, s - 0.15, s + 0.15, r0, r1);
    const m = (r0 + r1) / 2; put('word:BUS', l, a + 2.44, m); put('word:STOP', l, a + 2.44 + 3.9, m); if (b - a > 20) { put('word:BUS', l, b - 9, m); put('word:STOP', l, b - 5.1, m); }
  }
  // ---- old paint: ghosts of moved stop lines and lane lines, some of them painted out ------------------------
  for (const l of net.lanes) {
    if (l.kind !== 'lane' || l.cls === 'service' || l.length < 30 || !l.stop || l.stop.control !== 'signal') continue;
    const p = pose(l, l.stop.s), k = rnd(p.x, p.z); if (k > 0.45) continue;
    const s = l.stop.s - 1.6 - rnd(p.x, p.z, 1) * 1.5, c = k < 0.15 ? BLACKOUT : GHOST, w = l.width / 2, q = pose(l, s - 0.4);
    if (shape.layer(q.x, q.z) !== (l.layer ?? 0) || onWalk(q.x, q.z, 1)) continue;
    strip(c, l, s - 0.4, s, -w + 0.1, w - 0.15);
    if (l.index > 0 && k < 0.3) for (let a = l.stop.s - 14; a > Math.max(4, l.stop.s - 44); a -= 9.15) strip(c, l, a - 2.6, a, w - 0.42, w - 0.32);
  }
  return { boxes, glyphs, fields, bays: bays.map((b) => [b.st.lane, r2(b.a + STALL / 2)]) };
}
