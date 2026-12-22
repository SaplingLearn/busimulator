// The flat campus ground: base plane, grass, water, plazas, roads, sidewalks, paths and trees.
//
//   const { group, bounds, stats } = await loadGround();
//   scene.add(group);
//
// Data comes from two files in public/data:
//
//   ground.json  baked from OpenStreetMap by tools/fetch_ground.mjs (`npm run ground`).
//                Coordinates are already world metres (+x east, +z south, north is -z), flat
//                [x,z,x,z,...] arrays rounded to 0.1 m:
//     {
//       bounds: { minX, maxX, minZ, maxZ },    // the map rectangle, everything is clipped to it
//       roads: [ { k, w, pts, l?, ns? } ],     // k highway class, w carriageway width (m),
//                                              // l OSM layer when not 0 (bridges 1.., cuts -1..),
//                                              // ns sides without a sidewalk: 1 both, 2 left, 3 right
//       paths: [ { k, w, pts, l? } ],          // k: f footway, c cycleway, s steps, x crossing, b bridge
//       rails: [ { w, pts, l? } ],             // surface tram / rail track centre lines
//       areas: { plaza, grass, wood, pitch, parking, water },
//                                              // each a list of polygons; a polygon is a list of
//                                              // rings, ring 0 the outer, the rest holes (open
//                                              // rings, winding not normalised). water includes
//                                              // the Charles inside the map, under the bridges too
//       trees: [x,z, ...],
//       attribution
//     }
//   river.json   the Charles: { polygons: [ { name, polygon: [[lng,lat], ...] } ] }, projected
//                here with frame.js. It overlaps areas.water (same colour, same layer) and
//                carries the river on past the north edge of the map.
//
// Everything flat goes into ONE material with vertex colours, cut into grid cells for culling
// (see chunkFlat below: one geometry per cell in a ChunkedBatch, one draw call). Its triangles are
// emitted bottom layer first and the material does not write depth, so the layers are painted in
// order and can never z-fight, whatever the camera's near/far planes are. The small y offsets in LAYER_Y follow the
// same order, so setting GROUND_OPTIONS.painterOrder = false (ordinary depth-tested layers)
// also works. A second, colourless mesh then writes the ground plane into the depth buffer so
// later objects (sky domes, things below y = 0) are still hidden by the ground.
//
// The ground material is MeshLambertMaterial: the scene needs lights (a hemisphere or ambient
// light plus a sun) or it renders black.

import * as THREE from 'three';
import { toWorld } from './frame.js';
import { CELL_SIZE, ChunkedBatch, cellIndex, cellKey, keyCell } from './chunks.js';
import { FANCY } from './look.js';
import { KIND, groundMaterial } from './street-surface.js';
import { trees_landscape_plan, trees_landscape_canopyVertex, trees_landscape_canopyY } from './trees-landscape.js';

/** Flat, soft colours. Tune here. */
export const PALETTE = {
  base: 0xd8d2c4, // everything that is not something else: pale warm pavement / earth
  grass: 0xb4d99a,
  wood: 0x9fcf94,
  pitch: 0xa3d6a8,
  water: 0x9fcfe8,
  parking: 0xc6c5c8,
  plaza: 0xf0e4cd,
  sidewalk: 0xebe6db, // the ribbon under streets
  path: 0xefe8d8, // mapped footways, sidewalks and paths: same family, a touch warmer
  cycleway: 0xe3d9c2,
  steps: 0xd9cdb8,
  road: 0x9aa0ad,
  roadService: 0xb1b5bd, // driveways, alleys, parking aisles
  crossing: 0xf8f6ee, // zebra bars
  railBed: 0xb9b0a3,
  railTie: 0x8f8579,
  trunk: 0x9a7b62,
  // canopies pick one of these per tree, then vary lightness a little
  canopy: [0x86c98a, 0x9bd48a, 0x74bd8f, 0xaed98f, 0x8fcf9f],
};

/** Layer heights in metres, bottom to top. Road layers (bridges) stack by ROAD_LAYER_STEP. */
export const LAYER_Y = {
  base: 0,
  grass: 0.01,
  wood: 0.012,
  pitch: 0.014,
  water: 0.02,
  parking: 0.025,
  plaza: 0.03,
  path: 0.035,
  // for OSM layer 0; each further layer adds ROAD_LAYER_STEP
  sidewalk: 0.04,
  road: 0.045,
  rail: 0.05,
  crossing: 0.055,
  bridgePath: 0.06,
};
export const ROAD_LAYER_STEP = 0.03;

export const GROUND_OPTIONS = {
  skirt: 6000, // metres of base plane beyond the map on every side
  sidewalkWidth: 2.4, // how far the sidewalk ribbon sticks out on each side of a street
  curbWidth: 0.4, // ... and on a side OSM says has no sidewalk
  zebra: true, // draw road crossings as striped bars (false: a plain light ribbon)
  // Road crossing bars come from src/markings.js now, driven by the road network's crossings
  // (mapped ones and the ones the network added), so they are not drawn here twice. true: draw
  // the base map's mapped crossings here again (for a build without markings.js).
  crossingBars: false,
  railTies: true,
  painterOrder: true, // see the header comment
};

// streets that get a sidewalk ribbon underneath (motorways, ramps and service roads do not)
const SIDEWALK_CLASSES = new Set([
  'primary', 'secondary', 'tertiary', 'unclassified', 'residential', 'living_street', 'road',
  'primary_link', 'secondary_link', 'tertiary_link', 'busway',
]);
// draw order inside one road layer: minor first, so the end caps of a driveway never paint over
// the street it joins
const ROAD_RANK = {
  service: 0, living_street: 1, residential: 2, unclassified: 2, road: 2, busway: 2,
  tertiary_link: 3, tertiary: 3, secondary_link: 4, secondary: 4, primary_link: 5, primary: 5,
  trunk_link: 6, trunk: 6, motorway_link: 7, motorway: 7,
};

// ---------------------------------------------------------------------------------------------
// flat geometry builder: indexed triangles with a colour per vertex, all facing up

const CAMPUS_AXIS = [0.98795, 0.15689]; // along Commonwealth Avenue at Marsh Plaza
const EXT = 4;

export class FlatBuilder {
  constructor() {
    this.pos = [];
    this.col = [];
    this.idx = [];
    this._c = new THREE.Color();
    // the look test (src/look.js): per vertex what it is made of and where on it one stands:
    // kind, half width of the ribbon, direction of its axis is implied by along / across (metres)
    this.ext = FANCY ? [] : null;
    this.frame = null;      // [ux, uz]: axis of the pieces that follow; null: the campus's own
    this.at = null;         // along, across, half width of the next vertex (ribbons)
  }

  /** hex (sRGB) -> [r,g,b] in the linear working space vertex colours are read in */
  color(hex) {
    this._c.setHex(hex);
    return [this._c.r, this._c.g, this._c.b];
  }

  vert(x, y, z, c) {
    this.pos.push(x, y, z);
    this.col.push(c[0], c[1], c[2]);
    if (this.ext) {
      const a = this.at, [ux, uz] = this.frame ?? CAMPUS_AXIS;
      if (a) this.ext.push(c.kind ?? 0, a[2], a[0], a[1]); else this.ext.push(c.kind ?? 0, 0, x * ux + z * uz, x * uz - z * ux);
    }
    return this.pos.length / 3 - 1;
  }

  /** Add a triangle, wound so its normal is +y. Degenerate triangles are skipped. */
  tri(a, b, c) {
    const p = this.pos;
    const ax = p[a * 3], az = p[a * 3 + 2];
    const ny = (p[b * 3 + 2] - az) * (p[c * 3] - ax) - (p[b * 3] - ax) * (p[c * 3 + 2] - az);
    if (ny > 1e-9) this.idx.push(a, b, c);
    else if (ny < -1e-9) this.idx.push(a, c, b);
  }

  quad(a, b, c, d) {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  rect(minX, minZ, maxX, maxZ, y, c) {
    this.quad(this.vert(minX, y, minZ, c), this.vert(maxX, y, minZ, c), this.vert(maxX, y, maxZ, c), this.vert(minX, y, maxZ, c));
  }

  /** rings: [outer, ...holes], each a flat [x,z,...] array. */
  polygon(rings, y, c) {
    const toV2 = (ring) => {
      const out = [];
      for (let i = 0; i + 1 < ring.length; i += 2) out.push(new THREE.Vector2(ring[i], ring[i + 1]));
      return out;
    };
    const contour = toV2(rings[0]);
    const holes = rings.slice(1).map(toV2);
    // triangulateShape drops a repeated closing point from the arrays it is given, so the
    // indices it returns are into contour followed by the holes, as they are afterwards
    const faces = THREE.ShapeUtils.triangulateShape(contour, holes);
    const base = this.pos.length / 3, frame = this.frame;
    if (this.ext && !frame) {
      let best = 0;
      contour.forEach((v, i) => { const q = contour[(i + 1) % contour.length], L = v.distanceTo(q); if (L > best) { best = L; this.frame = [(q.x - v.x) / L, (q.y - v.y) / L]; } });
    }
    for (const v of contour) this.vert(v.x, y, v.y, c);
    for (const h of holes) for (const v of h) this.vert(v.x, y, v.y, c);
    for (const f of faces) this.tri(base + f[0], base + f[1], base + f[2]);
    this.frame = frame;
  }

  disc(x, z, r, y, c, sides = 10) {
    const { shift, frame } = this;
    const vert = (px, py, pz) => { // round ends go on with the ribbon's own metres
      if (this.ext && shift) { const ax = px - x, az = pz - z; this.at = [shift[0] + ax * frame[0] + az * frame[1], ax * frame[1] - az * frame[0], shift[1]]; }
      const v = this.vert(px, py, pz, c); this.at = null; return v;
    };
    const centre = vert(x, y, z);
    const first = this.pos.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      vert(x + Math.cos(a) * r, y, z + Math.sin(a) * r);
    }
    for (let i = 0; i < sides; i++) this.tri(centre, first + i, first + ((i + 1) % sides));
  }

  /**
   * A ribbon along a polyline, hl metres to the left and hr to the right of the direction of
   * travel. Gentle bends get a mitre (shared vertices, so no gaps); sharp ones get butt ends
   * plus a disc, i.e. a round join. `caps` (a Map) collects the two end points so the caller can
   * round them off once per location with flushCaps.
   */
  ribbon(pts, hl, hr, y, c, caps = null, sides = 10) {
    const n = pts.length >> 1;
    if (n < 2) return;
    // unit direction of each segment; zero-length segments inherit their neighbour's
    const dx = new Float64Array(n - 1), dz = new Float64Array(n - 1);
    for (let i = 0; i < n - 1; i++) {
      const x = pts[i * 2 + 2] - pts[i * 2], z = pts[i * 2 + 3] - pts[i * 2 + 1];
      const len = Math.hypot(x, z);
      if (len > 1e-6) { dx[i] = x / len; dz[i] = z / len; }
      else if (i > 0) { dx[i] = dx[i - 1]; dz[i] = dz[i - 1]; }
      else { dx[i] = 1; dz[i] = 0; }
    }
    // left of travel on the map (north up, +z south): direction east -> left is north (-z)
    const run = new Float64Array(n);
    for (let i = 1; i < n; i++) run[i] = run[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    const put = (x, z, a, b) => { if (this.ext) this.at = [a, b, Math.max(hl, hr)]; const v = this.vert(x, y, z, c); this.at = null; return v; };
    const edge = (i, nx, nz, s) => [
      put(pts[i * 2] + nx * hl * s, pts[i * 2 + 1] + nz * hl * s, run[i], hl),
      put(pts[i * 2] - nx * hr * s, pts[i * 2 + 1] - nz * hr * s, run[i], -hr),
    ];
    const round = (x, z, r, k, i) => { if (this.ext) this.frame = [dx[k], dz[k]], this.shift = [run[i], Math.max(hl, hr)]; this.disc(x, z, r, y, c, sides); this.frame = this.shift = null; };
    let prev = edge(0, dz[0], -dx[0], 1);
    for (let i = 1; i < n; i++) {
      const n0x = dz[i - 1], n0z = -dx[i - 1];
      if (i === n - 1) {
        const e = edge(i, n0x, n0z, 1);
        this.quad(prev[0], e[0], e[1], prev[1]);
        break;
      }
      const n1x = dz[i], n1z = -dx[i];
      const dot = dx[i - 1] * dx[i] + dz[i - 1] * dz[i];
      if (dot >= 0.5) {
        // mitre: at most 1 / cos(30 deg) longer than the half width
        let mx = n0x + n1x, mz = n0z + n1z;
        const ml = Math.hypot(mx, mz);
        mx /= ml; mz /= ml;
        const e = edge(i, mx, mz, 1 / (mx * n1x + mz * n1z));
        this.quad(prev[0], e[0], e[1], prev[1]);
        prev = e;
      } else {
        const e = edge(i, n0x, n0z, 1);
        this.quad(prev[0], e[0], e[1], prev[1]);
        round(pts[i * 2], pts[i * 2 + 1], Math.min(hl, hr), i, i);
        prev = edge(i, n1x, n1z, 1);
      }
    }
    if (caps) {
      const r = Math.min(hl, hr);
      for (const i of [0, n - 1]) {
        const key = pts[i * 2] + ',' + pts[i * 2 + 1];
        const have = caps.get(key);
        if (!have || have.r < r) caps.set(key, { x: pts[i * 2], z: pts[i * 2 + 1], r, f: [dx[Math.min(i, n - 2)], dz[Math.min(i, n - 2)]], s: [run[i], Math.max(hl, hr)] });
      }
    }
  }

  /** Round off the ribbon ends collected in `caps`; a cap already drawn at least as big is skipped. */
  flushCaps(caps, y, c, sides = 10, done = null) {
    for (const [key, cap] of caps) {
      if (done) {
        if (done.get(key) >= cap.r) continue;
        done.set(key, cap.r);
      }
      this.frame = cap.f; this.shift = cap.s;
      this.disc(cap.x, cap.z, cap.r, y, c, sides);
      this.frame = this.shift = null;
    }
    caps.clear();
  }

  /** Bars across a polyline: `on` metres long every `on + off`, skipping `trim` at both ends. */
  dashes(pts, hw, y, c, on, off, trim = 0) {
    const n = pts.length >> 1;
    let total = 0;
    for (let i = 0; i < n - 1; i++) total += Math.hypot(pts[i * 2 + 2] - pts[i * 2], pts[i * 2 + 3] - pts[i * 2 + 1]);
    const end = total - trim;
    if (end - trim < on) return;
    const period = on + off;
    let a = 0;
    for (let i = 0; i < n - 1; i++) {
      const x0 = pts[i * 2], z0 = pts[i * 2 + 1];
      const sx = pts[i * 2 + 2] - x0, sz = pts[i * 2 + 3] - z0;
      const len = Math.hypot(sx, sz);
      if (len < 1e-6) continue;
      const ux = sx / len, uz = sz / len, nx = uz * hw, nz = -ux * hw;
      const b = a + len;
      for (let k = Math.max(0, Math.floor((a - trim) / period)); ; k++) {
        const start = trim + k * period;
        if (start >= Math.min(b, end)) break;
        const ds = Math.max(start, a) - a, de = Math.min(start + on, b, end) - a;
        if (de - ds < 0.05) continue;
        const ax = x0 + ux * ds, az = z0 + uz * ds, bx = x0 + ux * de, bz = z0 + uz * de;
        this.quad(
          this.vert(ax + nx, y, az + nz, c), this.vert(bx + nx, y, bz + nz, c),
          this.vert(bx - nx, y, bz - nz, c), this.vert(ax - nx, y, az - nz, c),
        );
      }
      a = b;
    }
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    const count = this.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    const normals = new Float32Array(count * 3);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    g.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(this.idx, 1) : new THREE.Uint16BufferAttribute(this.idx, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  }
}

// ---------------------------------------------------------------------------------------------
// chunking the flat mesh
//
// The flat mesh is painted in triangle order without depth writes, so it cannot just be split by
// triangle centroid: a road triangle in one cell would overlap a grass triangle filed under the
// next cell, and the order the two cells are drawn in would decide which one shows. Instead every
// triangle is CLIPPED to the cells it covers, and each cell keeps the original order inside it.
// The pieces of different cells never overlap on the map, but the layers sit at slightly
// different heights, so on screen a raised layer of one cell can overlap a lower layer of the
// next by a pixel or two along their border: the cells are drawn far to near
// (ChunkedBatch.orderBackToFront, called by culling.js), so the nearer cell wins. Cut points are
// computed from the edge's endpoints in a fixed order, so the pieces on both sides of a cut line
// share bit-identical vertices (no cracks). Everything outside the map rectangle (the skirt, the
// river beyond the north edge) goes to one 'outside' chunk.

const OUTSIDE = -1;

/** Clip the polygon (flat array, STRIDE floats per vertex) to axis value >= v (sign 1) or <= v (sign -1). */
const STRIDE = FANCY ? 6 + EXT : 6; // x y z r g b, and the look test's four
function clipPoly(poly, axis, v, sign) {
  const out = [];
  const n = poly.length / STRIDE;
  for (let i = 0; i < n; i++) {
    const a = i * STRIDE, b = ((i + 1) % n) * STRIDE;
    const da = (poly[a + axis] - v) * sign, db = (poly[b + axis] - v) * sign;
    if (da >= 0) for (let k = 0; k < STRIDE; k++) out.push(poly[a + k]);
    if ((da >= 0) !== (db >= 0) && da !== 0 && db !== 0) {
      // canonical direction: from the endpoint with the smaller (x, z), so both neighbours agree
      let p = a, q = b;
      if (poly[b] < poly[a] || (poly[b] === poly[a] && poly[b + 2] < poly[a + 2])) { p = b; q = a; }
      const t = (v - poly[p + axis]) / (poly[q + axis] - poly[p + axis]);
      for (let k = 0; k < STRIDE; k++) out.push(k === axis ? v : poly[p + k] + (poly[q + k] - poly[p + k]) * t);
    }
  }
  return out;
}

export function chunkFlat(b, bounds) {
  const { minX, maxX, minZ, maxZ } = bounds;
  // slab edges: the map edges plus the grid lines inside the map; slab i spans edges[i-1]..edges[i]
  const edges = (lo, hi) => {
    const e = [lo];
    for (let k = cellIndex(lo) + 1; k * CELL_SIZE < hi; k++) if (k * CELL_SIZE > lo) e.push(k * CELL_SIZE);
    e.push(hi);
    return e;
  };
  const xe = edges(minX, maxX), ze = edges(minZ, maxZ);
  // slab index: 0 = before the map, 1..len-1 inside, len = after
  const slab = (e, v) => { let i = 0; while (i < e.length && v >= e[i]) i++; return i; };
  const keyOf = (ix, iz) => (ix === 0 || iz === 0 || ix === xe.length || iz === ze.length
    ? OUTSIDE : cellKey(cellIndex(xe[ix - 1]), cellIndex(ze[iz - 1])));

  const chunks = new Map();
  const get = (key) => {
    let c = chunks.get(key);
    if (!c) chunks.set(key, (c = { key, pos: [], col: [], ext: b.ext ? [] : null, idx: [], shared: new Map(), cut: new Map() }));
    return c;
  };
  const P = b.pos, C = b.col, X = b.ext;
  const addShared = (c, v) => {
    let i = c.shared.get(v);
    if (i === undefined) {
      i = c.pos.length / 3;
      c.pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      c.col.push(C[v * 3], C[v * 3 + 1], C[v * 3 + 2]);
      if (X) for (let k = 0; k < EXT; k++) c.ext.push(X[v * EXT + k]);
      c.shared.set(v, i);
    }
    return i;
  };
  const addCut = (c, poly, o) => {
    const k = poly[o] + ',' + poly[o + 1] + ',' + poly[o + 2] + ',' + poly[o + 3] + ',' + poly[o + 4] + ',' + poly[o + 5] + (X ? ',' + poly[o + 6] + ',' + poly[o + 8] + ',' + poly[o + 9] : '');
    let i = c.cut.get(k);
    if (i === undefined) {
      i = c.pos.length / 3;
      c.pos.push(poly[o], poly[o + 1], poly[o + 2]);
      c.col.push(poly[o + 3], poly[o + 4], poly[o + 5]);
      if (X) for (let k = 0; k < EXT; k++) c.ext.push(poly[o + 6 + k]);
      c.cut.set(k, i);
    }
    return i;
  };

  const I = b.idx;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], bb = I[t + 1], cc = I[t + 2];
    const xs = [P[a * 3], P[bb * 3], P[cc * 3]], zs = [P[a * 3 + 2], P[bb * 3 + 2], P[cc * 3 + 2]];
    const ix0 = slab(xe, Math.min(...xs)), ix1 = slab(xe, Math.max(...xs));
    const iz0 = slab(ze, Math.min(...zs)), iz1 = slab(ze, Math.max(...zs));
    if (ix0 === ix1 && iz0 === iz1) {
      const c = get(keyOf(ix0, iz0));
      c.idx.push(addShared(c, a), addShared(c, bb), addShared(c, cc));
      continue;
    }
    const tri = [];
    for (const v of [a, bb, cc]) { tri.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], C[v * 3], C[v * 3 + 1], C[v * 3 + 2]); if (X) for (let k = 0; k < EXT; k++) tri.push(X[v * EXT + k]); }
    for (let ix = ix0; ix <= ix1; ix++) {
      let px = tri;
      if (ix > 0) px = clipPoly(px, 0, xe[ix - 1], 1);
      if (ix < xe.length) px = clipPoly(px, 0, xe[ix], -1);
      if (px.length < STRIDE * 3) continue;
      for (let iz = iz0; iz <= iz1; iz++) {
        let pz = px;
        if (iz > 0) pz = clipPoly(pz, 2, ze[iz - 1], 1);
        if (iz < ze.length) pz = clipPoly(pz, 2, ze[iz], -1);
        const n = pz.length / STRIDE;
        if (n < 3) continue;
        const c = get(keyOf(ix, iz));
        const v0 = addCut(c, pz, 0);
        for (let k = 1; k + 1 < n; k++) {
          const p1 = k * STRIDE, p2 = (k + 1) * STRIDE;
          // skip slivers with no area
          const ar = (pz[p1] - pz[0]) * (pz[p2 + 2] - pz[2]) - (pz[p2] - pz[0]) * (pz[p1 + 2] - pz[2]);
          if (Math.abs(ar) < 1e-10) continue;
          c.idx.push(v0, addCut(c, pz, p1), addCut(c, pz, p2));
        }
      }
    }
  }

  const out = [];
  for (const c of chunks.values()) {
    if (c.idx.length === 0) continue;
    if (FANCY) { // the top layer first; the stencil then keeps the lower ones from being shaded (code_drawing.md, 2)
      const r = new Array(c.idx.length);
      for (let t = 0, e = c.idx.length - 3; e >= 0; t += 3, e -= 3) { r[t] = c.idx[e]; r[t + 1] = c.idx[e + 1]; r[t + 2] = c.idx[e + 2]; }
      c.idx = r;
    }
    const g = new THREE.BufferGeometry();
    const count = c.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c.col, 3));
    if (c.ext) g.setAttribute('ground', new THREE.Float32BufferAttribute(c.ext, EXT));
    const normals = new Float32Array(count * 3);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    g.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(c.idx, 1) : new THREE.Uint16BufferAttribute(c.idx, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    out.push({ key: c.key, geometry: g, cell: c.key === OUTSIDE ? null : keyCell(c.key) });
  }
  // the outside first (it holds the skirt, the very bottom layer), then the cells in grid order
  out.sort((p, q) => (p.key === OUTSIDE ? -1 : q.key === OUTSIDE ? 1 : p.key - q.key));
  return out;
}

// ---------------------------------------------------------------------------------------------

export function buildFlat(data, river, omitRails = null) {
  const b = new FlatBuilder();
  const P = PALETTE, Y = LAYER_Y, O = GROUND_OPTIONS;
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const col = Object.fromEntries(Object.entries(P).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, Object.assign(b.color(v), { kind: KIND[k] ?? 0 })]));

  // 1. base plane with its skirt
  b.rect(minX - O.skirt, minZ - O.skirt, maxX + O.skirt, maxZ + O.skirt, Y.base, col.base);

  // 2. soft ground: grass, wood, pitches
  const areas = data.areas ?? {};
  for (const kind of ['grass', 'wood', 'pitch']) {
    for (const rings of areas[kind] ?? []) b.polygon(rings, Y[kind], col[kind]);
  }

  // 3. water: the river from river.json, then OSM water (ponds, and the river again so there is
  //    water under the bridges, where river.json stops short)
  for (const poly of river?.polygons ?? []) {
    const ring = [];
    for (const [lng, lat] of poly.polygon) ring.push(...toWorld(lng, lat));
    b.polygon([ring], Y.water, col.water);
  }
  for (const rings of areas.water ?? []) b.polygon(rings, Y.water, col.water);

  // 4. hard ground: parking, plazas
  for (const rings of areas.parking ?? []) b.polygon(rings, Y.parking, col.parking);
  for (const rings of areas.plaza ?? []) b.polygon(rings, Y.plaza, col.plaza);

  // 5. paths at ground level. Crossings are drawn here too as plain footway so the walking
  //    network stays connected under the streets; their bars come later, on top of the road.
  const pathColor = (p) => (p.k === 'c' ? col.cycleway : p.k === 's' ? col.steps : col.path);
  const pathRank = { c: 0, s: 1 };
  const groundPaths = [], raisedPaths = [];
  for (const p of data.paths ?? []) ((p.l ?? 0) > 0 ? raisedPaths : groundPaths).push(p);
  groundPaths.sort((p, q) => (pathRank[p.k] ?? 2) - (pathRank[q.k] ?? 2));
  {
    const caps = new Map(), done = new Map();
    let cur = null;
    const flush = () => { if (cur) b.flushCaps(caps, Y.path, cur, 8, done); };
    for (const p of groundPaths) {
      const c = pathColor(p);
      if (c !== cur) { flush(); cur = c; }
      b.ribbon(p.pts, p.w / 2, p.w / 2, Y.path, c, caps, 8);
    }
    flush();
  }

  // 6. streets, one OSM layer at a time (cuttings, ground, bridges): sidewalk ribbons, then
  //    carriageways minor to major, then tracks, crossing bars and footbridges of that layer
  const layerOf = (f) => f.l ?? 0;
  const layers = new Set([0]);
  for (const list of [data.roads, data.rails, raisedPaths]) for (const f of list ?? []) layers.add(layerOf(f));
  const minLayer = Math.min(...layers);
  for (const L of [...layers].sort((p, q) => p - q)) {
    const lift = (L - minLayer) * ROAD_LAYER_STEP;
    const roads = (data.roads ?? []).filter((r) => layerOf(r) === L);
    roads.sort((p, q) => (ROAD_RANK[p.k] ?? 2) - (ROAD_RANK[q.k] ?? 2));

    const caps = new Map();
    for (const r of roads) {
      if (!SIDEWALK_CLASSES.has(r.k)) continue;
      const left = r.w / 2 + (r.ns === 1 || r.ns === 2 ? O.curbWidth : O.sidewalkWidth);
      const right = r.w / 2 + (r.ns === 1 || r.ns === 3 ? O.curbWidth : O.sidewalkWidth);
      b.ribbon(r.pts, left, right, Y.sidewalk + lift, col.sidewalk, caps);
    }
    // crossings on a bridge deck: the footway part goes under the carriageway like the others
    for (const p of raisedPaths) {
      if (p.k === 'x' && layerOf(p) === L) b.ribbon(p.pts, p.w / 2, p.w / 2, Y.sidewalk + lift, col.sidewalk, caps, 8);
    }
    b.flushCaps(caps, Y.sidewalk + lift, col.sidewalk);

    const done = new Map();
    let rank = -1;
    let cur = col.road;
    for (const r of roads) {
      const k = ROAD_RANK[r.k] ?? 2;
      if (k !== rank) { b.flushCaps(caps, Y.road + lift, cur, 10, done); rank = k; }
      cur = r.k === 'service' ? col.roadService : col.road;
      b.ribbon(r.pts, r.w / 2, r.w / 2, Y.road + lift, cur, caps);
    }
    b.flushCaps(caps, Y.road + lift, cur, 10, done);

    for (const [i, r] of (data.rails ?? []).entries()) {
      if (layerOf(r) !== L || omitRails?.has(i)) continue; // omitRails: drawn elsewhere (transit.js)
      b.ribbon(r.pts, r.w / 2, r.w / 2, Y.rail + lift, col.railBed, caps, 6);
      if (O.railTies) b.dashes(r.pts, r.w / 2 - 0.3, Y.rail + lift + 0.002, col.railTie, 0.35, 1.05);
    }
    b.flushCaps(caps, Y.rail + lift, col.railBed, 6);

    for (const p of L === 0 ? groundPaths : raisedPaths) {
      if (!O.crossingBars || p.k !== 'x' || (L !== 0 && layerOf(p) !== L)) continue;
      if (O.zebra) b.dashes(p.pts, p.w / 2, Y.crossing + lift, col.crossing, 0.55, 0.55, 1.2);
      else b.ribbon(p.pts, p.w / 2, p.w / 2, Y.crossing + lift, col.crossing);
    }

    // footbridges and bridge sidewalks of this layer go over its carriageways
    for (const p of raisedPaths) {
      if (p.k === 'x' || layerOf(p) !== L) continue;
      b.ribbon(p.pts, p.w / 2, p.w / 2, Y.bridgePath + lift, col.path, caps, 8);
    }
    b.flushCaps(caps, Y.bridgePath + lift, col.path, 8);
  }

  return b;
}

/**
 * Distance bands for the trees, in metres to the nearest point of a cell's box. culling.js reads
 * them from the batch (chunks.near / chunks.far) and may override them with its own tunables.
 *   trunkFar       trunks are not drawn beyond this (under 1 px wide by then at the game's
 *                  render size, and half hidden by the canopy)
 *   canopyLod      beyond this the 20-face canopies switch to an 8-face one of the same size
 */
export const TREE_LOD = { trunkFar: 900, canopyLod: 900 };

/** The far canopy: an octahedron scaled to cover the same area seen from the side as the
 *  unit icosahedron (about 2.53 vs 2 for a unit octahedron). */
const FAR_CANOPY_SCALE = 1.12;

function buildTrees(data) {
  // where each tree stands decides its form, size and colour (src/trees-landscape.js)
  const plan = trees_landscape_plan(data, PALETTE);
  const count = plan.n;
  // unit trunk: base on y = 0, 1 m tall, tapering; unit canopy: a 20-face ball of radius 1, bent
  // into the tree's form (same 20 faces: the forms cost no triangles)
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 1, 6, 1, true).translate(0, 0.5, 0).toNonIndexed();
  const canopyGeo = new THREE.IcosahedronGeometry(1, 0);
  const farGeo = new THREE.OctahedronGeometry(FAR_CANOPY_SCALE, 0);
  // Trunks, canopies and far canopies of each cell are merged into one geometry each, with the
  // tree's colour in the vertices, and all go into one batch: one draw call for every tree.
  const material = new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true });

  const cells = new Map(); // key -> { trunk: [], canopy: [] } of { m, c, form?, sy? }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0);
  const trunkColor = new THREE.Color(PALETTE.trunk);
  for (let i = 0; i < count; i++) {
    const x = plan.x[i], z = plan.z[i];
    const key = cellKey(cellIndex(x), cellIndex(z));
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = { trunk: [], canopy: [] }));
    const trunkH = plan.trunkH[i], radius = plan.radius[i], girth = plan.girth[i], sy = plan.sy[i];
    q.setFromAxisAngle(up, plan.yaw[i]);
    m.compose(t.set(x, 0, z), q, s.set(girth, trunkH + radius * Math.min(sy, 1.2) * 0.4, girth));
    cell.trunk.push({ m: m.clone(), c: trunkColor });
    // the canopy: radius scaled, the form's bend applied per vertex in merge()
    m.compose(t.set(x, trees_landscape_canopyY(plan, i), z), q, s.set(radius, radius, radius));
    const c = new THREE.Color(plan.color[i * 3], plan.color[i * 3 + 1], plan.color[i * 3 + 2]);
    cell.canopy.push({ m: m.clone(), c, form: plan.form[i], sy });
  }

  const merge = (unit, list) => {
    const src = unit.attributes.position, nrm = unit.attributes.normal, n = src.count;
    const pos = new Float32Array(list.length * n * 3), nor = new Float32Array(list.length * n * 3), col = new Float32Array(list.length * n * 3);
    const v = new THREE.Vector3(), nm = new THREE.Matrix3();
    const bent = { x: 0, y: 0, z: 0 };
    list.forEach(({ m: mat, c, form, sy }, k) => {
      nm.getNormalMatrix(mat);
      for (let i = 0; i < n; i++) {
        const o = (k * n + i) * 3;
        v.fromBufferAttribute(src, i);
        if (form !== undefined) { trees_landscape_canopyVertex(form, v.x, v.y, v.z, sy, bent); v.set(bent.x, bent.y, bent.z); }
        v.applyMatrix4(mat);
        pos[o] = v.x; pos[o + 1] = v.y; pos[o + 2] = v.z;
        v.fromBufferAttribute(nrm, i).applyMatrix3(nm).normalize();
        nor[o] = v.x; nor[o + 1] = v.y; nor[o + 2] = v.z;
        col[o] = c.r; col[o + 1] = c.g; col[o + 2] = c.b;
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    return g;
  };

  const parts = [];
  for (const key of [...cells.keys()].sort((a, b) => a - b)) {
    const cell = cells.get(key);
    parts.push({ geometry: merge(trunkGeo, cell.trunk), kind: 'tree-trunk', far: TREE_LOD.trunkFar });
    parts.push({ geometry: merge(canopyGeo, cell.canopy), kind: 'tree-canopy', far: TREE_LOD.canopyLod });
    parts.push({ geometry: merge(farGeo, cell.canopy), kind: 'tree-canopy-far', near: TREE_LOD.canopyLod });
  }
  const batch = new ChunkedBatch(parts, material, 'trees');
  batch.castShadow = true;

  const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  const triangles = count * (tris(trunkGeo) + tris(canopyGeo));
  trunkGeo.dispose(); canopyGeo.dispose(); farGeo.dispose();
  return { batch, count, triangles, plan };
}

/**
 * Build the ground from already loaded data (no fetch, no DOM: also runs under node).
 * @param data  parsed ground.json
 * @param river parsed river.json, or null
 * @param options.omitRails (data) => Set of indices into data.rails not to draw here
 */
export function buildGround(data, river = null, options = {}) {
  const group = new THREE.Group();
  group.name = 'ground';
  const O = GROUND_OPTIONS;

  const builder = buildFlat(data, river, options.omitRails?.(data) ?? null);
  const material = FANCY ? groundMaterial('ground') : new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: !O.painterOrder });
  // one geometry per grid cell, clipped to it (see chunkFlat), plus one for outside the map
  const pieces = chunkFlat(builder, data.bounds);
  const flat = new ChunkedBatch(pieces.map((p) => ({ geometry: p.geometry, kind: 'ground', cell: p.cell })), material, 'ground-flat');
  flat.painter = true; // culling.js calls orderBackToFront every frame
  flat.receiveShadow = true;
  group.add(flat);
  let drawCalls = 1;
  let triangles = builder.idx.length / 3; // before clipping: what is drawn when nothing is culled

  if (O.painterOrder) {
    // the flat mesh must be drawn before anything that should appear on top of it
    flat.renderOrder = -10;
    const { minX, maxX, minZ, maxZ } = data.bounds;
    const w = maxX - minX + O.skirt * 2, d = maxZ - minZ + O.skirt * 2;
    // in 8 x 8 pieces: with two triangles 15 km long SwiftShader (every headless picture) puts the plane
    // up to 0.2 m too high near the camera, which hides the feet of trees, kerbs and steps
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d, 8, 8).rotateX(-Math.PI / 2).translate((minX + maxX) / 2, LAYER_Y.base, (minZ + maxZ) / 2),
      new THREE.MeshBasicMaterial({ colorWrite: false }),
    );
    plate.name = 'ground-depth';
    plate.renderOrder = -9;
    plate.matrixAutoUpdate = false;
    group.add(plate);
    drawCalls += 1;
    triangles += 128;
  }

  const trees = buildTrees(data);
  if (trees.count > 0) {
    group.add(trees.batch);
    drawCalls += 1;
    triangles += trees.triangles;
  }

  return {
    group,
    bounds: { ...data.bounds },
    stats: { drawCalls, triangles, trees: trees.count },
    attribution: data.attribution,
    data,
    treePlan: trees.plan, // per-tree form, size, colour and pit (src/trees-landscape.js reads it)
  };
}

/**
 * Fetch the baked data and build the ground.
 * @returns {Promise<{ group: THREE.Group, bounds: {minX:number,maxX:number,minZ:number,maxZ:number},
 *   stats: {drawCalls:number, triangles:number, trees:number}, attribution: string, data: object }>}
 * @param options see buildGround()
 */
export async function loadGround(options = {}) {
  const base = import.meta.env?.BASE_URL ?? '/';
  const getJson = async (path, optional = false) => {
    const res = await fetch(base + path);
    if (!res.ok) {
      if (optional) return null;
      throw new Error(`ground: ${path} -> HTTP ${res.status}`);
    }
    return res.json();
  };
  const [data, river] = await Promise.all([getJson('data/ground.json'), getJson('data/river.json', true)]);
  return buildGround(data, river, options);
}
