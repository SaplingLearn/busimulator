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
  { name: 'hatch', w: 0.2, color: 'white' },       // slanting bars of a bicycle buffer (city sheet A703)
  { name: 'hatchY', w: 0.15, color: 'yellow' },    // ... of the middle of a street, of a kerb nobody may stop at
  { name: 'kerbY', w: 0.12, color: 'yellow' },     // the line along that kerb
  { name: 'box', w: 0.2, color: 'white' },         // round the clear place at a hydrant
  { name: 'contra', w: 0.1, color: 'yellow', double: 0.15 },   // between cars and riders the other way (docs/streets/kenmore.md: a double line)
];
export const STOP_DEPTH = 0.32, SOLID_BEFORE = 20; // m; city sheets A302 to A311
const BIG = new Set(['primary', 'secondary', 'tertiary', 'trunk', 'primary_link', 'secondary_link', 'tertiary_link', 'trunk_link']);
const BIKE_W = 1.52, STEP = 0.4;

export function roadPaint(net, shape, chainageOf, data = {}) {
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
  // beyond a stop line, up to the crossing: no lane or centre line there
  const halts = net.lanes.filter((l) => l.kind === 'lane' && l.cls !== 'service' && (l.stop?.control === 'signal' || l.stop?.control === 'stop')).map((l) => { net.sampleLane(l, Math.min(l.length, l.stop.s + STOP_DEPTH / 2 + 0.1), o); return { x: o.x, z: o.z, ux: -Math.sin(o.heading), uz: -Math.cos(o.heading), w: l.width / 2 + 0.3, layer: l.layer ?? 0 }; });
  const past = (x, z, ux, uz, layer) => halts.some((g) => { const dx = x - g.x, dz = z - g.z, f = dx * g.ux + dz * g.uz; return f > 0.1 && f < 6 && g.layer === layer && Math.abs(dz * g.ux - dx * g.uz) < g.w && Math.abs(ux * g.ux + uz * g.uz) > 0.9; });
  // where a painted bicycle lane is dotted: past the mouth of a driveway or an alley, and along a bus stop
  const stopsAt = []; for (const r of net.busRoutes) for (const st of r.stops) { net.sampleLane(st.lane, st.s, o); stopsAt.push({ x: o.x, z: o.z, ux: -Math.sin(o.heading), uz: -Math.cos(o.heading) }); }
  const dotted = (x, z, ux, uz, layer) => {
    if (stopsAt.some((q) => { const dx = x - q.x, dz = z - q.z, f = dx * q.ux + dz * q.uz, r = dz * q.ux - dx * q.uz; return f > -24 && f < 8 && r > -1 && r < 8 && q.ux * ux + q.uz * uz > 0.9; })) return true;
    for (const s of cells.get(key(x, z)) ?? []) {
      if (s.l.layer !== layer || !minor.has(s.l) || Math.abs(s.ux * uz - s.uz * ux) < 0.35) continue;
      const t = Math.max(0, Math.min(s.L, (x - s.ax) * s.ux + (z - s.az) * s.uz));
      if (Math.hypot(s.ax + s.ux * t - x, s.az + s.uz * t - z) < 1.6) return true;
    }
    return false;
  };
  const kindOf = (name) => PAINT_LINES.findIndex((k) => k.name === name);
  /** `off` m left of a lane or bikeway (a number, or f(0..1 along it)), cut to where it may be painted */
  function paint(name, l, off, least, layer = l.layer ?? 0, road = l.road ?? -1, also = null) {
    const n = Math.max(1, Math.round(l.length / STEP)); let cur = null, dir = 0;
    const flush = () => { if (cur && cur.len >= least) { cur.pts.push(cur.x, cur.z); lines.push([kindOf(name), cur.pts, layer]); } cur = null; };
    for (let k = 0; k <= n; k++) {
      net.sampleLane(l, (l.length * k) / n, o);
      const ux = -Math.sin(o.heading), uz = -Math.cos(o.heading), w = typeof off === 'number' ? off : off(k / n), x = o.x + uz * w, z = o.z - ux * w;
      const ok = shape.layer(x, z) === layer && shape.clear(x, z) < -0.15 && !crossed(x, z, ux, uz, road, layer) && (name === 'bikeDots' || !onWalk(x, z)) && !((name === 'lane' || name === 'centre') && past(x, z, ux, uz, layer)) && (!also || also(x, z, ux, uz, (l.length * k) / n));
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
            for (let s = 0.2; s < gap && ok; s += 0.5) { const q = [x + (dx * s) / gap, z + (dz * s) / gap]; ok = shape.layer(q[0], q[1]) === A.layer && !crossed(q[0], q[1], ux, uz, -1, A.layer) && !onWalk(q[0], q[1]) && !(A.k < 2 && past(q[0], q[1], ux, uz, A.layer)) && !(A.k === kindOf('bike') && dotted(q[0], q[1], ux, uz, A.layer)); }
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
  /** a two-way street as wide as three lanes and a row of cars has a centre line, whatever its class */
  const wide = (l) => { net.sampleLane(l, l.length / 2, o); const q = shape.span(o.x, o.z, Math.cos(o.heading), -Math.sin(o.heading), -20, 20, 0, (x, z) => shape.layer(x, z) === (l.layer ?? 0)); return !!q && q[1] - q[0] > 11; };
  for (const r of byRoad.values()) {
    for (const side of [r.fwd, r.bwd]) for (let i = 0; i + 1 < side.length; i++) if (side[i] && side[i + 1]) paint('lane', side[i], side[i].width / 2, 12);
    const top = r.fwd[r.fwd.length - 1];
    if (top && r.bwd.length && (BIG.has(top.cls) || top.centre || (top.cls !== 'service' && wide(top))) && !top.main && !r.fwd[0]?.strips?.some((q) => q[2] === 1)) paint('centre', top, top.width / 2, 8);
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
    for (const sg of b.contra ? [-1] : [1, -1]) {
      paint('bike', b, (sg * BIKE_W) / 2, 5, ly, -1, (x, z, ux, uz) => shape.clear(x, z) < -0.45 && !dotted(x, z, ux, uz, ly)); // (a hand from the kerb the kerb is its edge)
      paint('bikeDots', b, (sg * BIKE_W) / 2, 1.8, ly, -1, (x, z, ux, uz) => dotted(x, z, ux, uz, ly));
    }
  }
  // between the pieces of a street: the lane lines run on where lanes only part or meet, and as far as the crosswalk before a
  // signal that stands back from it; a bicycle lane is dotted from one side of a junction to the other
  const open = new Set(net.lanes.filter((l) => l.kind === 'connector' && l.turn !== 's' && l.turn !== 'u' && !minor.has(l)).map((l) => l.from)), ahead = net.lanes.filter((l) => l.kind === 'connector' && l.turn === 's' && l.length > 2 && !minor.has(l));
  const beforeWalk = (l) => { for (let s = 0; s < Math.min(l.length, 28); s += 0.5) { net.sampleLane(l, s, o); if (onWalk(o.x, o.z)) return s; } return 0; };
  for (const a of ahead) {
    const l = net.lanes[a.source], n = net.lanes[a.next[0]]; if (!l || !n || (l.layer ?? 0) !== (a.layer ?? 0) || (n.layer ?? 0) !== (a.layer ?? 0)) continue;
    if (!ahead.some((b) => { const p = net.lanes[b.source], q = net.lanes[b.next[0]]; return b.from === a.from && p?.road === l.road && p.dir === l.dir && p.index === l.index + 1 && q?.road === n.road && q.dir === n.dir && q.index === n.index + 1; })) continue;
    const signal = net.intersections[a.from]?.signal >= 0; if (!signal && open.has(a.from)) continue;
    const end = signal ? beforeWalk(a) : a.length; if (end < 3) continue;
    paint('lane', a, (t) => (l.width + (n.width - l.width) * t) / 2, 2, a.layer ?? 0, l.road, (x, z, ux, uz, s) => s <= end);
  }
  const painted = (b) => b?.kind === 'lane', into = new Map(); for (const b of net.bikeways) for (const i of b.next) (into.get(i) ?? into.set(i, []).get(i)).push(b);
  const across = [];
  for (const b of net.bikeways) if (b.kind === 'connector' && b.length > 4 && b.next.some((i) => painted(net.bikeways[i])) && into.get(b.id)?.some(painted)) {
    if (b.next.every((i) => net.bikeways[i].contra) && into.get(b.id).every((q) => q.contra)) continue; // (between two pieces of a lane against the traffic its yellow line runs on)
    net.sampleLane(b, 0.1, o); const h = o.heading, x = o.x, z = o.z; net.sampleLane(b, b.length - 0.1, o); if (Math.cos(o.heading - h) < 0.8) continue;
    across.push({ b, from: into.get(b.id), aside: Math.abs((o.x - x) * Math.cos(h) - (o.z - z) * Math.sin(h)) });
  }
  for (const a of across) { // (where the way forks or two come together only the straighter one is dotted: both at once are a field of dashes)
    if (across.some((c) => c !== a && c.aside < a.aside && (c.from.some((q) => a.from.includes(q)) || c.b.next.some((i) => a.b.next.includes(i))))) continue;
    for (const sg of [1, -1]) paint('bikeDots', a.b, (sg * BIKE_W) / 2, 1.8, 0, -1, (x, z) => !onWalk(x, z)); // (on the ground: a road on a deck has its own)
  }
  // hatched strips: their edges, and bars that slant away from the traffic
  const marksAt = [];
  const bars = (name, l, r0, r1, every, lean) => {
    const w = Math.abs(r1 - r0), layer = l.layer ?? 0, p = {}, q = {}, fine = (g, r) => { const ux = -Math.sin(g.heading), uz = -Math.cos(g.heading), x = g.x - uz * r, z = g.z + ux * r; return shape.layer(x, z) === layer && shape.clear(x, z) < -0.1 && !crossed(x, z, ux, uz, l.road, layer) && !onWalk(x, z) ? [x, z] : null; };
    for (let s = every / 2; s + w * lean < l.length; s += every) { net.sampleLane(l, s, p); net.sampleLane(l, s + w * lean, q); const a = fine(q, r0), b = fine(p, r1); if (a && b) marksAt.push([kindOf(name), [...a, ...b]]); }
  };
  for (const l of net.lanes) for (const [r0, r1, k] of l.strips ?? []) {
    const near = Math.abs(r0) < Math.abs(r1) ? r0 : r1, far = near === r0 ? r1 : r0, sg = Math.sign(far - near);
    if (k === 4) { if (BIG.has(l.cls)) paint('parking', l, -r0, 6); continue; }
    if (k === 1) { paint('centre', l, -r0, 6); paint('centre', l, -r1, 6); bars('hatchY', l, near + sg * 0.25, far - sg * 0.25, 4, 1); continue; }
    if (k === 0) { paint('parking', l, -near, 6); bars('hatch', l, near + sg * 0.05, far - sg * 0.05, 3.05, 1); continue; }
    if (k === 2) { paint('kerbY', l, -near, 6); bars('hatchY', l, near, far - sg * 0.25, 2, 0.6); continue; }
    // (up to a kerb; or, where the other direction is on the same asphalt, half the way to its lanes)
    let end = far - sg * 0.25, twin = false;
    { net.sampleLane(l, l.length / 2, o); const h = o.heading, x = o.x, z = o.z, q = { x: 0, z: 0, heading: 0 }; for (let d = Math.abs(near) + 0.5; d < Math.abs(near) + 9 && !twin; d += 0.5) { const px = x + Math.cos(h) * sg * d, pz = z - Math.sin(h) * sg * d; if (shape.layer(px, pz) !== (l.layer ?? 0)) break; const m = net.nearestLane(px, pz, {}, (y) => y.kind === 'lane' && y.road !== l.road && (y.layer ?? 0) === (l.layer ?? 0)); if (m && m.dist < 0.6) { net.sampleLane(m.lane, m.s, q); if (Math.cos(q.heading - h) < -0.9) { twin = true; end = sg * ((Math.abs(near) + d - net.lanes[m.lane].width / 2) / 2 - 0.05); } } } }
    if (Math.abs(end) - Math.abs(near) < 0.3) { paint('edge', l, -near - sg * 0.1, 6); continue; }
    paint(twin ? 'centre' : 'edge', l, -near - sg * 0.1, 6); bars('hatchY', l, near + sg * 0.25, end, 4, 1);
  }
  // yellow bars between the left edge line and the reservation's kerb, where there is room
  for (const l of net.lanes) if (l.main && l.kind === 'lane' && !l.layer && data.reservation) {
    if (net.lanes.some((m) => m.kind === 'lane' && m.road === l.road && m.dir === l.dir && m.index > l.index)) continue;
    for (let s = 2; s < l.length - 2; s += 3.05) {
      net.sampleLane(l, s, o); const c = chainageOf(o.x, o.z); if (!data.reservation.some(([side, a, b]) => c > a && c < b && side === data.sideOf(o.x, o.z))) continue;
      const ux = -Math.sin(o.heading), uz = -Math.cos(o.heading), x0 = o.x, z0 = o.z, k = shape.span(x0, z0, uz, -ux, 0, l.width / 2 + 4, 0, (x, z) => shape.layer(x, z) === 0), r0 = l.width / 2 + 0.1, r1 = (k?.[1] ?? 0) - 0.2;
      if (r1 - r0 > 0.5) marksAt.push([kindOf('hatchY'), [x0 + uz * r0, z0 - ux * r0, x0 + uz * r1 - ux * (r1 - r0), z0 - ux * r1 - uz * (r1 - r0)]]);
    }
  }
  // the hatched corner at Raleigh Street: from the bicycle lane to the kerb
  for (const [x, z] of data.corners ?? []) {
    const n = net.nearestBikeway(x, z, {}); if (!n || n.dist > 5) continue; const b = net.bikeways[n.bikeway], p = {};
    for (let s = Math.max(1, n.s - 6); s < Math.min(b.length - 1, n.s + 6); s += 2.5) { net.sampleLane(b, s, p); const ux = -Math.sin(p.heading), uz = -Math.cos(p.heading), k = shape.span(p.x, p.z, -uz, ux, 0, 7, 0, (a, c) => shape.layer(a, c) === 0); if (!k || k[1] > 6.9 || k[1] < 1.6) continue; const r1 = k[1] - 0.3, a = [p.x - uz * 0.86, p.z + ux * 0.86], c = [p.x - uz * r1 - ux * 1.2, p.z + ux * r1 - uz * 1.2]; if (!onWalk(...a) && !onWalk(...c) && shape.clear(...c) < -0.1) marksAt.push([kindOf('box'), [...a, ...c]]); }
  }
  // the clear place at a hydrant, boxed, with one diagonal (baystate.md 1), where cars park beside it
  for (const [li, s, kerb, deep] of data.hydrants ?? []) {
    const l = net.lanes[li], sg = Math.sign(kerb), at = (ds, r) => { net.sampleLane(l, Math.max(0, Math.min(l.length, s + ds)), o); const ux = -Math.sin(o.heading), uz = -Math.cos(o.heading); return [o.x - uz * r, o.z + ux * r]; };
    if (s < 3.5 || s > l.length - 3.5 || !net.parking.some((p) => p.lane === li && Math.sign(p.offset) === sg && p.s1 > s - 12 && p.s0 < s + 12)) continue;
    const k = kerb - sg * 0.25, r = kerb - sg * deep, c = [at(-2.9, k), at(-2.9, r), at(2.9, r), at(2.9, k)];
    if (![...c, at(0, r), at(0, k)].every(([x, z]) => shape.layer(x, z) === 0 && shape.clear(x, z) < -0.1 && !onWalk(x, z) && !crossed(x, z, -Math.sin(o.heading), -Math.cos(o.heading), l.road, 0))) continue;
    marksAt.push([kindOf('box'), c.flat()], [kindOf('box'), [...c[0], ...c[2]]]);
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
  out.push(...marksAt);
  return { lines: out.map(([k, p]) => [k, p.map(r2)]), stops };
}
