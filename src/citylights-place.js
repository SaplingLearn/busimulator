// Street and path lamp positions: the recorded lamps (data.records, src/street-records.js: the city's
// lamp list and OpenStreetMap) where they stand, then lamps by rule where the records know none:
// streets outside Boston, streets of Boston that the list leaves out, and campus paths and plazas,
// which no public list covers.
// Pure maths, no three.js: runs once at load (and under node for checks). Deterministic: the same
// ground data always gives the same lamps.
//
//   placeLamps(groundData, footprints, T) -> { lamps: [ { x, z, kind, cls, dx, dz, ax, az, layer } ] }
//     kind 0  street lamp at the kerb, its arm reaching over the road along (dx, dz); cls = road
//             class; (ax, az) runs along the street
//     kind 1  pedestrian post-top lantern (footpaths, plazas, the river path)
//
// Rules (tunables in citylights.js LAMPS):
//   streets of class primary .. residential: at the kerb line (half the road width + kerbOffset),
//   every spacing m (per street, seeded; main streets closer than side streets), staggered on both sides of wide streets, one side of
//   narrow ones (the side that has a sidewalk). Footpaths and cycle paths that are not a street's
//   sidewalk, plazas (on a grid) and the river path get lanterns, sparser.
//   Never inside a building footprint, on water (except on a bridge), on the rail reservation, in
//   the roadway of another street, on a road crossing, under an awning, or too close to another lamp.
import { atOnce } from './baked.js';
import { toWorld } from './frame.js';
import { STUVI_LAMPS, stuviZone } from './stuvi-grounds.js';
import { cdsZone } from './cds-grounds.js';
import { COM_LAMPS, comZone } from './com-plaza.js';
import { kcbZone } from './kcb-grounds.js';
import { gasZone } from './gas-station.js';

/** Small deterministic hash -> [0, 1). */
export function hash01(a, b = 0, c = 0) {
  let h = Math.imul((a | 0) ^ 0x9e3779b9, 374761393) ^ Math.imul((b | 0) + 0x632be5ab, 668265263) ^ Math.imul((c | 0) + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2654435761);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---- spatial helpers ---------------------------------------------------------------------------

class SegGrid {
  constructor(cell = 24) { this.cell = cell; this.map = new Map(); }
  key(i, j) { return i * 100003 + j; }
  add(ax, az, bx, bz, r, data) {
    const c = this.cell, s = { ax, az, bx, bz, r, data };
    const i0 = Math.floor((Math.min(ax, bx) - r) / c), i1 = Math.floor((Math.max(ax, bx) + r) / c);
    const j0 = Math.floor((Math.min(az, bz) - r) / c), j1 = Math.floor((Math.max(az, bz) + r) / c);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const k = this.key(i, j);
      let l = this.map.get(k);
      if (!l) this.map.set(k, (l = []));
      l.push(s);
    }
  }
  addLine(pts, r, data) {
    for (let i = 0; i + 3 < pts.length; i += 2) this.add(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], r, data);
  }
  /** true when (x, z) is within some segment's r (+ pad), skipping segments whose data === skip */
  hit(x, z, pad = 0, skip = undefined) {
    const l = this.map.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell)));
    if (!l) return false;
    for (const s of l) {
      if (skip !== undefined && s.data === skip) continue;
      const rr = s.r + pad;
      if (segDist2(x, z, s.ax, s.az, s.bx, s.bz) < rr * rr) return true;
    }
    return false;
  }
}

function segDist2(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L = dx * dx + dz * dz;
  let t = L > 0 ? ((px - ax) * dx + (pz - az) * dz) / L : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const ex = ax + dx * t - px, ez = az + dz * t - pz;
  return ex * ex + ez * ez;
}

class PolyIndex {
  constructor(cell = 60) { this.cell = cell; this.map = new Map(); }
  /** rings: array of flat [x,z,...] rings (outer + holes), even-odd */
  add(rings, edgePad = 0) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const r of rings) for (let i = 0; i < r.length; i += 2) {
      minX = Math.min(minX, r[i]); maxX = Math.max(maxX, r[i]); minZ = Math.min(minZ, r[i + 1]); maxZ = Math.max(maxZ, r[i + 1]);
    }
    const p = { rings, minX: minX - edgePad, maxX: maxX + edgePad, minZ: minZ - edgePad, maxZ: maxZ + edgePad, pad: edgePad };
    const c = this.cell;
    for (let i = Math.floor(p.minX / c); i <= Math.floor(p.maxX / c); i++) for (let j = Math.floor(p.minZ / c); j <= Math.floor(p.maxZ / c); j++) {
      const k = i * 100003 + j;
      let l = this.map.get(k);
      if (!l) this.map.set(k, (l = []));
      l.push(p);
    }
  }
  /** inside any polygon, or within its edgePad of an edge */
  hit(x, z) {
    const l = this.map.get(Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell));
    if (!l) return false;
    for (const p of l) {
      if (x < p.minX || x > p.maxX || z < p.minZ || z > p.maxZ) continue;
      let inside = false;
      for (const r of p.rings) {
        const n = r.length >> 1;
        for (let i = 0, j = n - 1; i < n; j = i++) {
          const xi = r[2 * i], zi = r[2 * i + 1], xj = r[2 * j], zj = r[2 * j + 1];
          if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
          if (p.pad > 0 && segDist2(x, z, xi, zi, xj, zj) < p.pad * p.pad) return true;
        }
      }
      if (inside) return true;
    }
    return false;
  }
}

class PointGrid {
  constructor(cell = 16) { this.cell = cell; this.map = new Map(); }
  add(x, z) {
    const k = Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell);
    let l = this.map.get(k);
    if (!l) this.map.set(k, (l = []));
    l.push(x, z);
  }
  near(x, z, r) {
    const c = this.cell, n = Math.ceil(r / c);
    const i0 = Math.floor(x / c), j0 = Math.floor(z / c);
    for (let i = i0 - n; i <= i0 + n; i++) for (let j = j0 - n; j <= j0 + n; j++) {
      const l = this.map.get(i * 100003 + j);
      if (!l) continue;
      for (let k = 0; k < l.length; k += 2) if ((l[k] - x) ** 2 + (l[k + 1] - z) ** 2 < r * r) return true;
    }
    return false;
  }
}

function polyLength(p) {
  let L = 0;
  for (let i = 0; i + 3 < p.length; i += 2) L += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]);
  return L;
}

/** point and unit direction at arc length s along a flat polyline */
function sampleAt(p, s, out) {
  for (let i = 0; i + 3 < p.length; i += 2) {
    const dx = p[i + 2] - p[i], dz = p[i + 3] - p[i + 1];
    const L = Math.hypot(dx, dz);
    if (s <= L || i + 4 >= p.length) {
      const t = L > 0 ? Math.min(1, s / L) : 0;
      out.x = p[i] + dx * t; out.z = p[i + 1] + dz * t;
      out.dx = L > 0 ? dx / L : 1; out.dz = L > 0 ? dz / L : 0;
      return out;
    }
    s -= L;
  }
  return null;
}

/** No lamp where this says yes: on the road, in a ramp, an apron or a rounded corner, or right at the kerb. */
export const lampSunk = (surface) => (x, z) => surface.surfaceY(x, z) < -0.005 || surface.kerbDist(x, z) < 0.25;

// ---- placement ---------------------------------------------------------------------------------

/**
 * @param data      public/data/ground.json (parsed)
 * @param footprints public/data/building-footprints.json (parsed): [ { osm, rings: [[[lng,lat],..],..] } ]
 * @param T         the LAMPS tunables (citylights.js)
 * @param net       src/roadnet.js: its cycle tracks and crossings are kept clear (optional)
 */
export const placeLamps = (...o) => atOnce(lampSteps(...o));
/** The same, for inSteps() (src/baked.js). */
export function* lampSteps(data, footprints, T, net = null) {
  const B = data.bounds;
  const roads = data.roads ?? [], paths = data.paths ?? [];

  const buildings = new PolyIndex(60);
  for (const f of footprints ?? []) {
    yield;
    for (const ring of f.rings) {
      const flat = [];
      for (const [lng, lat] of ring) { const [x, z] = toWorld(lng, lat); flat.push(x, z); }
      buildings.add([flat], T.buildingClear);
    }
  }
  const water = new PolyIndex(80);
  for (const poly of data.areas?.water ?? []) water.add(poly, 0.5);

  const roadGrid = new SegGrid(24);
  roads.forEach((r, i) => roadGrid.addLine(r.pts, r.w / 2, i));
  const railGrid = new SegGrid(24);
  for (const r of data.rails ?? []) railGrid.addLine(r.pts, T.railClear, -1);
  const crossGrid = new SegGrid(24);
  for (const p of paths) if (p.k === 'x') crossGrid.addLine(p.pts, p.w / 2 + 0.4, -1);
  for (const c of net?.crossings ?? []) crossGrid.add(c.a[0], c.a[1], c.b[0], c.b[1], (c.width ?? 3) / 2 + 0.2, -1);
  for (const b of net?.bikeways ?? []) if (b.kind !== 'connector') crossGrid.addLine(b.pts, 0.95, -1);
  const trunks = new PointGrid(16);
  for (let i = 0; i + 1 < (data.trees?.length ?? 0); i += 2) trunks.add(data.trees[i], data.trees[i + 1]);
  // street kerbs for the "is this footpath a street's sidewalk?" test
  const streetGrid = new SegGrid(24);
  roads.forEach((r, i) => { if (T.streetClasses.includes(r.k)) streetGrid.addLine(r.pts, r.w / 2, i); });

  const placed = new PointGrid(16);
  const lamps = [];
  const inMap = (x, z) => x > B.minX + 2 && x < B.maxX - 2 && z > B.minZ + 2 && z < B.maxZ - 2;

  // under an awning, an eave or on a stoop, as the bake of the records found by looking at the buildings themselves
  const roofed = new PointGrid(16);
  for (const p of data.records?.roofed ?? []) roofed.add(p.x, p.z);

  const ok = (x, z, gap, ownRoad, onBridge) =>
    inMap(x, z) &&
    !roofed.near(x, z, 0.6) &&
    !T.sunk?.(x, z) &&            // not in a ramp, a driveway's apron or a rounded corner
    !placed.near(x, z, gap) &&
    !buildings.hit(x, z) &&
    (onBridge || !water.hit(x, z)) &&
    !railGrid.hit(x, z) &&
    !roadGrid.hit(x, z, T.roadClear, ownRoad) &&
    !crossGrid.hit(x, z) &&
    !trunks.near(x, z, T.trunkClear ?? 0.9);

  const q = { x: 0, z: 0, dx: 1, dz: 0 };
  const S = T.street;

  // asphalt that cars cross: a lantern there stands in the way
  const wheels = new PolyIndex(60);
  for (const poly of [...(data.areas?.parking ?? []), ...(data.cover?.areas?.lot ?? [])]) wheels.add(poly);
  /** the nearest place beside the asphalt for a lantern of the list: the edge of a lot is less sure than the lantern is there */
  const aside = (x, z) => {
    for (let d = 0.4; d <= S.asideReach; d += 0.4) for (let k = 0, n = Math.ceil(d * 8) + 4; k < n; k++) {
      const a = (k / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), px = x + c * d, pz = z + s * d;
      if (!wheels.hit(px, pz) && !wheels.hit(px - c * 0.3, pz - s * 0.3) && ok(px, pz, 1.5, -1, false)) return { x: px, z: pz };
    }
    return null;
  };

  // recorded lamps (already cleaned against this map by the bake)
  const R = data.records;
  const recorded = new PointGrid(16);
  for (const l0 of R?.lamps ?? []) {
    yield;
    const post = l0.look === 'acorn' || l0.look === 'path', l = post && !l0.layer && wheels.hit(l0.x, l0.z) ? { ...l0, ...aside(l0.x, l0.z) } : l0;
    lamps.push({ x: l.x, z: l.z, kind: l.look === 'acorn' || l.look === 'path' || l.look === 'cluster' ? 1 : 0, cls: l.look === 'acorn' || l.look === 'path' || l.look === 'cluster' ? 'path' : l.cls, dx: l.dx, dz: l.dz, ax: -l.dz, az: l.dx, layer: l.layer, look: l.look });
    placed.add(l.x, l.z); recorded.add(l.x, l.z);
  }

  // streets, the busiest first so they claim the kerbs where two ways meet
  const order = roads.map((r, i) => i).filter((i) => S.classes.includes(roads[i].k));
  order.sort((a, b) => S.classes.indexOf(roads[a].k) - S.classes.indexOf(roads[b].k) || a - b);
  for (const ri of order) {
    yield;
    const r = roads[ri];
    const L = polyLength(r.pts);
    if (L < 6) continue;
    const major = S.mainClasses.includes(r.k);
    const spacing = major ? S.spacingMin + (S.spacingMax - S.spacingMin) * hash01(ri, 1)
      : S.sideSpacingMin + (S.sideSpacingMax - S.sideSpacingMin) * hash01(ri, 1);
    const wide = r.w >= (major ? S.wideWidthMajor : S.wideWidth);
    // side +1 = left of the way's direction, -1 = right. ns: 1 no sidewalk, 2 none left, 3 none right
    let sides;
    if (wide) sides = [1, -1];
    else if (r.ns === 2) sides = [-1];
    else if (r.ns === 3) sides = [1];
    else sides = [hash01(ri, 2) < 0.5 ? 1 : -1];
    const onBridge = (r.l ?? 0) > 0;
    const off = r.w / 2 + S.kerbOffset;
    const phase = spacing * hash01(ri, 3);
    sides.forEach((side, si) => {
      for (let s = phase + (si ? spacing / 2 : 0); s < L - 2; s += spacing) {
        // try the spot, then a little either way (driveways, crossings)
        for (const nudge of [0, 4, -4, 8, -8]) {
          const ss = s + nudge;
          if (ss < 1 || ss > L - 1) continue;
          sampleAt(r.pts, ss, q);
          const nx = q.dz * side, nz = -q.dx * side; // left normal times side
          const x = q.x + nx * off, z = q.z + nz * off;
          if (R && (R.covered('lamps', x, z) || recorded.near(x, z, S.recordGap))) break;
          if (!ok(x, z, S.minGap, ri, onBridge)) continue;
          placed.add(x, z);
          // the arm reaches back over the road: toward the centre line
          lamps.push({ x, z, kind: 0, cls: r.k, dx: -nx, dz: -nz, ax: q.dx, az: q.dz, layer: r.l ?? 0 });
          break;
        }
      }
    });
  }

  // The city's list leaves whole streets out (state roads, lamps on timber poles), and no public street here is dark:
  // where one runs on for long without a lamp, one stands at its kerb.
  const walks = new SegGrid(24), tall = new PointGrid(16);
  for (const l of lamps) if (l.kind === 0) tall.add(l.x, l.z); // (a plaza's lanterns do not light the side street next to it; along the avenue's mall they do)
  if (R) for (const p of paths) if (p.k === 'f') walks.addLine(p.pts, 5, -1);
  const poles = new PointGrid(16); // of the traffic lights
  for (const h of net?.headData ?? []) poles.add(h[5], h[6]);
  for (const h of [...(net?.pedHeadData ?? []), ...(net?.bikeHeadData ?? [])]) poles.add(h[1], h[2]);
  const main = (r) => S.mainClasses.includes(r.k) || /^trunk/.test(r.k), wide = roads.map((r, i) => i).filter((i) => /^trunk/.test(roads[i].k)); // (these only where somebody walks along them)
  if (R) for (const ri of [...order, ...wide]) {
    const r = roads[ri], L = polyLength(r.pts), onBridge = (r.l ?? 0) > 0, off = r.w / 2 + S.kerbOffset;
    const hole = main(r) ? S.holeMain : S.hole, first = r.ns === 2 || (r.ns !== 3 && hash01(ri, 2) < 0.5) ? -1 : 1;
    for (let s = 1; s < L - 1; s += 3) {
      sampleAt(r.pts, s, q);
      if (!(main(r) || R.covered('lamps', q.x, q.z)) || (main(r) && !/^trunk/.test(r.k) ? placed : tall).near(q.x, q.z, hole)) continue;
      for (const [side, more] of (r.ns === 2 || r.ns === 3) && !/^trunk/.test(r.k) ? [[first, 0], [first, 1.5]] : [[first, 0], [-first, 0], [first, 1.5], [-first, 1.5]]) {
        const nx = q.dz * side, nz = -q.dx * side, x = q.x + nx * (off + more), z = q.z + nz * (off + more);
        if (/^trunk/.test(r.k) && !walks.hit(x, z) || poles.near(x, z, 1.2) || !ok(x, z, S.minGap, ri, onBridge)) continue;
        placed.add(x, z); tall.add(x, z);
        lamps.push({ x, z, kind: 0, cls: r.k, dx: -nx, dz: -nz, ax: q.dx, az: q.dz, layer: r.l ?? 0 });
        break;
      }
    }
  }

  // footpaths, cycle paths and footbridges that are not a street's sidewalk
  const P = T.path;
  // lawns kept dark on purpose: only a share of the path lamps there (P.thin boxes)
  const thinned = (x, z, seed) => {
    for (const b of P.thin ?? []) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return hash01(seed, 51) > b.keep;
    return false;
  };
  // a lantern by rule goes to the other side of the path or further out where cars cross, and to the edge of paving wider than the path
  const paving = new PolyIndex(60); for (const poly of data.cover?.areas?.court ?? []) paving.add(poly);
  paths.forEach((p, pi) => {
    if (!P.kinds.includes(p.k) || (p.l ?? 0) < 0) return;
    const L = polyLength(p.pts);
    if (L < P.minLength) return;
    const spacing = P.spacingMin + (P.spacingMax - P.spacingMin) * hash01(pi, 11);
    const side = hash01(pi, 12) < 0.5 ? 1 : -1;
    const off = p.w / 2 + P.edgeOffset;
    const onBridge = p.k === 'b' || (p.l ?? 0) > 0;
    for (let s = spacing * (0.3 + 0.4 * hash01(pi, 13)); s < L - 2; s += spacing) {
      for (const nudge of [0, 5, -5]) {
        const ss = s + nudge;
        if (ss < 1 || ss > L - 1) continue;
        sampleAt(p.pts, ss, q);
        // a street's sidewalk: its street lamps light it already
        if (streetGrid.hit(q.x, q.z, P.sidewalkClear)) break;
        const nx = q.dz * side, nz = -q.dx * side;
        let x = q.x + nx * off, z = q.z + nz * off, back = -1; // back: the way from the lamp to the path
        if (!onBridge && (wheels.hit(x, z) || paving.hit(x, z))) {
          const spots = [[1, 0], [-1, 0], [1, 1], [-1, 1], [1, 2], [-1, 2], [1, 3], [-1, 3]], dry = ([g, far]) => !wheels.hit(q.x + nx * g * (off + far), q.z + nz * g * (off + far));
          const side = spots.find((c) => dry(c) && !paving.hit(q.x + nx * c[0] * (off + c[1]), q.z + nz * c[0] * (off + c[1]))) ?? spots.find(dry);
          if (!side) continue;
          back = -side[0]; x = q.x - nx * back * (off + side[1]); z = q.z - nz * back * (off + side[1]);
        }
        if (stuviZone(x, z) || comZone(x, z) || kcbZone(x, z) || cdsZone(x, z) || gasZone(x, z) || !ok(x, z, P.minGap, -1, onBridge)) continue;
        if (onBridge && water.hit(x, z)) continue; // beside a footbridge's rail, and beside the boardwalk, there is only the river
        if (thinned(x, z, pi * 31 + Math.round(s))) break;
        placed.add(x, z);
        lamps.push({ x, z, kind: 1, cls: 'path', dx: nx * back, dz: nz * back, ax: q.dx, az: q.dz, layer: 0 });
        break;
      }
    }
  });

  // the alley beside the arena: too narrow for the rule above
  for (const [x, z] of STUVI_LAMPS) { placed.add(x, z); lamps.push({ x, z, kind: 1, cls: 'path', dx: -0.987, dz: -0.162, ax: -0.162, az: 0.987, layer: 0 }); }
  for (const [x, z] of COM_LAMPS) { placed.add(x, z); lamps.push({ x, z, kind: 1, cls: 'path', dx: 0.166, dz: -0.986, ax: 0.986, az: 0.166, layer: 0 }); }

  // plazas: lanterns on a loose grid
  (data.areas?.plaza ?? []).forEach((poly, ai) => {
    const plaza = new PolyIndex(1000);
    plaza.add(poly, 0);
    const edges = new SegGrid(24);
    for (const r of poly) edges.addLine([...r, r[0], r[1]], P.plazaEdge, -1);
    const o = poly[0];
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < o.length; i += 2) { minX = Math.min(minX, o[i]); maxX = Math.max(maxX, o[i]); minZ = Math.min(minZ, o[i + 1]); maxZ = Math.max(maxZ, o[i + 1]); }
    const g = P.plazaGrid, jx = g * hash01(ai, 21), jz = g * hash01(ai, 22);
    for (let x = minX + jx; x <= maxX; x += g) for (let z = minZ + jz; z <= maxZ; z += g) {
      if (!plaza.hit(x, z) || edges.hit(x, z)) continue;
      if (!ok(x, z, P.minGap, -1, false)) continue;
      if (thinned(x, z, Math.round(x * 7 + z * 13))) continue;
      placed.add(x, z);
      lamps.push({ x, z, kind: 1, cls: 'plaza', dx: 1, dz: 0, ax: 0, az: 1, layer: 0 });
    }
  });

  // the lots (src/cover.js): lamps between the bays where their fronts meet, the arm over the cars
  const bays = data.cover?.stalls ?? [], bayAt = new Map(), key = (x, z) => Math.floor(x / 6) * 100003 + Math.floor(z / 6);
  for (const b of bays) { const k = key(b.x, b.z); if (!bayAt.has(k)) bayAt.set(k, []); bayAt.get(k).push(b); }
  const near = (x, z, f) => { let n = 0; for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const b of bayAt.get(key(x + i * 6, z + j * 6)) ?? []) if (f(b)) n++; return n; };
  for (const t of data.cover?.trees ?? []) trunks.add(t.x, t.z);
  for (const b of bays) {
    yield;
    if (near(b.x, b.z, (o) => Math.hypot(o.x - b.x, o.z - b.z) < 9) < 5) continue; // a few cars in an alley: the houses' own lamps
    const fx = Math.sin(b.h), fz = Math.cos(b.h), x = b.x + fx * 2.75 + fz * 1.25, z = b.z + fz * 2.75 - fx * 1.25;
    if (near(x, z, (o) => { const ex = x - o.x, ez = z - o.z, along = ex * Math.sin(o.h) + ez * Math.cos(o.h), across = ex * Math.cos(o.h) - ez * Math.sin(o.h); return Math.abs(across) < 1.1 && Math.abs(along) < 2.6; })) continue;
    if (!ok(x, z, T.lotGap ?? 25, -1, false)) continue;
    placed.add(x, z);
    lamps.push({ x, z, kind: 0, cls: 'service', dx: -fx, dz: -fz, ax: fz, az: -fx, layer: 0 });
  }

  return { lamps };
}
