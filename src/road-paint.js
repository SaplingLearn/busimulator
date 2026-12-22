// The painted lines of the streets: lane lines, centre lines, edge and parking lines, bike lanes
// and stop lines. Worked out once by tools/bake_roadnet.mjs (roadnet.json `paint`), drawn by
// src/markings.js, checked by tools/test_roadnet.mjs. Pure.
//
//   roadPaint(net, shape, chainageOf) -> { lines: [[kind, pts]], stops: [[x, z, ux, uz, left, right]] }
//     kind    index into PAINT_LINES (width, colour, dashes)
//     stops   a bar across the lane at (x, z), direction of travel (ux, uz), from `left` m left of
//             it to `right` m right of it
//
// A line is painted only where the carriageway of its own lane is what shows (not under a deck, not
// past the kerb) and stops at an open junction, where other traffic crosses it.
export const PAINT_LINES = [
  { name: 'lane', w: 0.1, color: 'white', dash: [3.05, 6.1] },
  { name: 'centre', w: 0.1, color: 'yellow', double: 0.1 },   // two lines, this far apart
  { name: 'parking', w: 0.1, color: 'white' },
  { name: 'edge', w: 0.12, color: 'yellow' },      // along the reservation (photos of 2024 and 2025: solid)
  { name: 'bike', w: 0.15, color: 'white' },
  { name: 'solid', w: 0.1, color: 'white' },       // a lane line before a signal: no gaps
  { name: 'bikeDots', w: 0.15, color: 'white', dash: [0.61, 1.22] },   // a bike lane past an alley or a bus stop
  { name: 'contra', w: 0.1, color: 'yellow', dash: [0.6, 0.9], double: 0.15 },   // between cars and riders the other way
];
export const STOP_DEPTH = 0.32, SOLID_BEFORE = 20; // m; city sheets A302 to A311
const BIG = new Set(['primary', 'secondary', 'tertiary', 'trunk', 'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link']);
const BIKE_W = 1.52, STEP = 0.4;

export function roadPaint(net, shape, chainageOf) {
  const lines = [], stops = [], o = { x: 0, z: 0, heading: 0 }, r2 = (v) => Math.round(v * 100) / 100;
  // everything that drives, by cell, to find an open junction
  const cells = new Map(), key = (x, z) => Math.floor(x / 10) * 100003 + Math.floor(z / 10);
  for (const l of net.lanes) for (let i = 0; i + 3 < l.pts.length; i += 2) {
    const s = { l, ax: l.pts[i], az: l.pts[i + 1], bx: l.pts[i + 2], bz: l.pts[i + 3] };
    const L = Math.hypot(s.bx - s.ax, s.bz - s.az); if (L < 0.01) continue; s.ux = (s.bx - s.ax) / L; s.uz = (s.bz - s.az) / L; s.L = L;
    const seen = new Set();
    for (let a = 0; a <= L + 4; a += 4) for (const dx of [-3, 0, 3]) for (const dz of [-3, 0, 3]) { const t = Math.min(a, L), k = key(s.ax + s.ux * t + dx, s.az + s.uz * t + dz); if (!seen.has(k)) { seen.add(k); let list = cells.get(k); if (!list) cells.set(k, (list = [])); list.push(s); } }
  }
  // turning in and out of a driveway or an alley: the lines of the street run on past its mouth
  const minor = new Set(net.lanes.filter((l) => l.cls === 'service' || (l.kind === 'connector' && (net.lanes[l.source]?.cls === 'service' || l.next.some((i) => net.lanes[i].cls === 'service')))));
  const crossed = (x, z, ux, uz, own, layer) => {
    for (const s of cells.get(key(x, z)) ?? []) {
      if (s.l.layer !== layer || s.l.road === own || Math.abs(s.ux * uz - s.uz * ux) < 0.35 || minor.has(s.l)) continue;
      const t = Math.max(0, Math.min(s.L, (x - s.ax) * s.ux + (z - s.az) * s.uz));
      if (Math.hypot(s.ax + s.ux * t - x, s.az + s.uz * t - z) < (s.l.kind === 'lane' ? s.l.width / 2 : 1.2)) return true;
    }
    return false;
  };
  // on a painted crosswalk
  const walks = net.crosswalks.filter((c) => c.style !== 'none').map((c) => { const L = Math.hypot(c.b[0] - c.a[0], c.b[1] - c.a[1]); return { c, L, ux: (c.b[0] - c.a[0]) / L, uz: (c.b[1] - c.a[1]) / L }; });
  const onWalk = (x, z) => walks.some(({ c, L, ux, uz }) => { const px = x - c.a[0], pz = z - c.a[1], s = px * ux + pz * uz; return s > -0.5 && s < L + 0.5 && Math.abs(pz * ux - px * uz) < c.width / 2 + 0.4; });
  const kindOf = (name) => PAINT_LINES.findIndex((k) => k.name === name);
  /** `off` m left of a lane or bikeway, cut to where it may be painted */
  function paint(name, l, off, least, layer = l.layer ?? 0, road = l.road ?? -1, also = null) {
    const n = Math.max(1, Math.round(l.length / STEP)); let cur = null, dir = 0;
    const flush = () => { if (cur && cur.len >= least) { cur.pts.push(cur.x, cur.z); lines.push([kindOf(name), cur.pts, layer]); } cur = null; };
    for (let k = 0; k <= n; k++) {
      net.sampleLane(l, (l.length * k) / n, o);
      const ux = -Math.sin(o.heading), uz = -Math.cos(o.heading), x = o.x + uz * off, z = o.z - ux * off;
      const ok = shape.layer(x, z) === layer && shape.clear(x, z) < -0.15 && !crossed(x, z, ux, uz, road, layer) && (name === 'bike' || !onWalk(x, z)) && (!also || also(x, z, ux, uz));
      if (!ok) { flush(); continue; }
      if (!cur) { cur = { pts: [x, z], x, z, len: 0 }; dir = o.heading; continue; }
      cur.len += Math.hypot(x - cur.x, z - cur.z);
      if (Math.abs(Math.sin(o.heading - dir)) > 0.004) { cur.pts.push(cur.x, cur.z); dir = o.heading; }
      cur.x = x; cur.z = z;
    }
    flush();
  }
  /** Lines that go on after a gap where nothing crosses (an alley's mouth, a change of street class) become one. */
  function joined(list) {
    const end = (p) => { const n = p.length, L = Math.hypot(p[n - 2] - p[n - 4], p[n - 1] - p[n - 3]) || 1; return [p[n - 2], p[n - 1], (p[n - 2] - p[n - 4]) / L, (p[n - 1] - p[n - 3]) / L]; };
    const back = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
    // junctions with another street (or a signal): no line runs on through these
    const open = net.intersections.filter((n) => n.signal >= 0 || net.lanes.some((l) => l.kind === 'connector' && l.from === n.id && l.turn !== 's' && l.turn !== 'u' && !minor.has(l)));
    const through = (x, z) => open.some((n) => Math.hypot(n.x - x, n.z - z) < 14);
    const live = list.map((l) => ({ k: l[0], p: l[1], layer: l[2] }));
    for (let i = 0; i < live.length; i++) {
      const A = live[i]; if (!A) continue;
      for (let again = true; again;) {
        again = false;
        for (let j = 0; j < live.length && !again; j++) {
          const C = live[j]; if (!C || C === A || C.k !== A.k || C.layer !== A.layer) continue;
          for (const [pa, pc] of [[A.p, C.p], [A.p, back(C.p)], [back(A.p), C.p], [back(A.p), back(C.p)]]) {
            const [x, z, ux, uz] = end(pa), [, , vx, vz] = end(back(pc)), dx = pc[0] - x, dz = pc[1] - z, gap = Math.hypot(dx, dz);
            if (gap > 18 || (gap > 0.01 && ((dx * ux + dz * uz) / gap < 0.985 || (gap > 1 && -(dx * vx + dz * vz) / gap < 0.985)))) continue;
            let ok = gap < 1 || !through(x + dx / 2, z + dz / 2);
            for (let s = 0.2; s < gap && ok; s += 0.5) { const q = [x + (dx * s) / gap, z + (dz * s) / gap]; ok = shape.layer(q[0], q[1]) === A.layer && !crossed(q[0], q[1], ux, uz, -1, A.layer) && !onWalk(q[0], q[1]); }
            if (!ok) continue;
            A.p = [...pa, ...pc]; live[j] = null; again = true; break;
          }
        }
      }
    }
    return live.filter(Boolean).map((l) => [l.k, l.p]);
  }
  // (a short link inside one junction, between its stop lines, stays bare)
  const inner = (l) => { const a = net.intersections[l.from], b = net.intersections[l.to]; return l.length < 32 && a && b && a.signal >= 0 && a.signal === b.signal; };
  const byRoad = new Map();
  for (const l of net.lanes) if (l.kind === 'lane' && !inner(l)) { let r = byRoad.get(l.road); if (!r) byRoad.set(l.road, (r = { fwd: [], bwd: [] })); (l.dir > 0 ? r.fwd : r.bwd)[l.index] = l; }
  const nb = {};
  /** the reservation lies just left of here */
  const beside = (x, z, ux, uz) => { for (let d = 0.5; d < 3; d += 0.5) if (shape.at(x + uz * d, z - ux * d) === 'rail') return true; return false; };
  for (const r of byRoad.values()) {
    for (const side of [r.fwd, r.bwd]) for (let i = 0; i + 1 < side.length; i++) if (side[i] && side[i + 1]) paint('lane', side[i], side[i].width / 2, 12);
    const top = r.fwd[r.fwd.length - 1];
    if (top && r.bwd.length && (BIG.has(top.cls) || top.centre) && !top.main) paint('centre', top, top.width / 2, 8);
    if (top?.contra) paint('contra', top, top.width / 2 + 0.17, 6);
    for (const side of [r.fwd, r.bwd]) {
      const kerb = side[0], left = side[side.length - 1];
      if (!kerb || !kerb.main || kerb.cls !== 'primary') continue;
      net.sampleLane(kerb, kerb.length / 2, o);
      const rx = Math.cos(o.heading), rz = -Math.sin(o.heading);
      const bk = net.nearestBikeway(o.x + rx * (kerb.width / 2 + 0.8), o.z + rz * (kerb.width / 2 + 0.8), nb);
      if (!(bk && bk.dist < 1.2 && net.bikeways[bk.bikeway]?.kind === 'lane')) paint('parking', kerb, -kerb.width / 2, 4);
      if (left && chainageOf(o.x, o.z) > 0) paint('edge', left, left.width / 2 - 0.05, 4, left.layer, left.road, beside);
    }
  }
  for (const b of net.bikeways) if (b.kind === 'lane' && b.length >= 2) {
    net.sampleLane(b, b.length / 2, o); const h = o.heading, q = { x: 0, z: 0, heading: 0 }; // on the level of the lane beside it
    const at = net.nearestLane(o.x, o.z, {}, (l) => l.kind === 'lane' && (net.sampleLane(l, l.length / 2, q), Math.abs(Math.sin(q.heading - h)) < 0.4)), ly = at ? net.lanes[at.lane].layer ?? 0 : 0;
    for (const sg of b.contra ? [-1] : [1, -1]) paint('bike', b, (sg * BIKE_W) / 2, 5, ly);
  }
  // stop lines: each across its own lane; the kerb lane's on to the kerb of a street without a bike
  // lane or parked cars there
  for (const l of net.lanes) {
    if (l.kind !== 'lane' || !l.stop || l.cls === 'service' || (l.stop.control !== 'signal' && l.stop.control !== 'stop')) continue;
    net.sampleLane(l, Math.min(l.length, l.stop.s + STOP_DEPTH / 2 + 0.1), o);
    const ux = -Math.sin(o.heading), uz = -Math.cos(o.heading), layer = l.layer ?? 0;
    if (shape.layer(o.x, o.z) !== layer) continue;
    const on = (x, z) => shape.layer(x, z) === layer, bk = net.nearestBikeway(o.x - uz * (l.width / 2 + 0.8), o.z + ux * (l.width / 2 + 0.8), nb);
    const bike = bk && bk.dist < 1.5 && net.bikeways[bk.bikeway].kind === 'lane';
    const reach = l.index === 0 && !l.main && !bike ? l.width / 2 + 2.6 : l.width / 2;
    const ends = [-1, 1].map((sg) => { const s = shape.span(o.x + ux * 0.25 * sg, o.z + uz * 0.25 * sg, -uz, ux, -l.width / 2, reach + 0.2, 0, on); return s ?? [0, 0]; });
    const left = Math.min(-ends[0][0], -ends[1][0], l.width / 2 - 0.05), right = Math.min(ends[0][1] - 0.2, ends[1][1] - 0.2, reach - 0.05);
    if (left + right > 1.5) stops.push([o.x, o.z, ux, uz, left, right].map((v) => Math.round(v * 1000) / 1000));
  }
  // the last metres of a lane line before a signal are solid
  const out = [], sig = net.lanes.filter((l) => l.kind === 'lane' && l.stop?.control === 'signal').map((l) => { net.sampleLane(l, l.stop.s, o); return { x: o.x, z: o.z, ux: -Math.sin(o.heading), uz: -Math.cos(o.heading), w: l.width / 2 + 0.3 }; });
  for (const [k, p] of joined(lines)) {
    if (k !== 0) { out.push([k, p]); continue; }
    const c = [0]; for (let i = 2; i < p.length; i += 2) c.push(c[c.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
    const L = c[c.length - 1], n = Math.max(1, Math.round(L)), at = (s) => { let i = 1; while (i < c.length - 1 && c[i] < s) i++; const t = (s - c[i - 1]) / (c[i] - c[i - 1] || 1); return [p[2 * i - 2] + (p[2 * i] - p[2 * i - 2]) * t, p[2 * i - 1] + (p[2 * i + 1] - p[2 * i - 1]) * t]; };
    const solid = (s) => { const [x, z] = at(s); return sig.some((g) => { const f = (g.x - x) * g.ux + (g.z - z) * g.uz, r = (x - g.x) * -g.uz + (z - g.z) * g.ux; return f > -2 && f < SOLID_BEFORE && Math.abs(r) < g.w; }); };
    let from = 0, was = solid(0);
    for (let i = 1; i <= n; i++) { const s = (L * i) / n, now = i < n && solid(s); if (now === was && i < n) continue; const a = from, b = s; if (b - a > 0.5) out.push([was ? 5 : 0, [...at(a), ...p.filter((_, q) => c[q >> 1] > a + 0.01 && c[q >> 1] < b - 0.01), ...at(b)]]); from = s; was = now; }
  }
  return { lines: out.map(([k, p]) => [k, p.map(r2)]), stops };
}
