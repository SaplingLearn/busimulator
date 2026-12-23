// The flat campus ground: base plane, grass, water, plazas, roads, sidewalks, paths and trees.
//
//   const { data, river } = await fetchGround();
//   const { group, bounds, stats } = buildGround(data, river, { surface });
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
// Everything flat is painted: vertex colours, cut into grid cells for culling (see chunkFlat below: one
// geometry per cell in a ChunkedBatch, one draw call), triangles emitted bottom layer first, no depth
// writes. So the layers are painted in order and can never z-fight. There are two levels, the sidewalk
// at y = 0 and the carriageways at ROAD_Y (src/surface.js says which is which), and the step between
// them hides and is hidden like a real one. In drawing order:
//
//   -10    ground-flat   the sidewalk level: everything but the lowered carriageways
//   -9.5                 markings at that level (src/markings.js)
//   -9     ground-depth  the plane y = 0 into the depth buffer, then the OPENINGS: over a carriageway
//                        the depth goes back to the far plane; what lies over the road again (a raised
//                        path, a platform) closes it. One mesh, in triangle order, always drawn
//   -8.9   ground-road   the carriageways at ROAD_Y: seen only through the openings
//   -8.85                markings on the road
//   -8.8   road-depth    the plane y = ROAD_Y into the depth buffer
//   -8.5                 the railway's own opening (src/transit.js), into its bed and its open cut
//   -8.4                 kerbs, ramps, aprons (src/street-kerbs.js): ordinary geometry from here on
//
// The ground material is MeshLambertMaterial: the scene needs lights (a hemisphere or ambient
// light plus a sun) or it renders black.

import * as THREE from 'three';
import { baked } from './baked.js';
import { toWorld } from './frame.js';
import { CELL_SIZE, ChunkedBatch, cellIndex, cellKey, keyCell } from './chunks.js';
import { applyStreetRecords, RECORDS_PATH } from './street-records.js';
import { createSurface, isLowered, ribbonPieces, ROAD_Y } from './surface.js';
import { trees_landscape_plan, trees_landscape_canopyVertex } from './trees-landscape.js';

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
  path: 0xebe6db, // mapped footways and paths: the same paving as the ribbon, so that they merge
  cycleway: 0xe3d9c2,
  steps: 0xd9cdb8,
  road: 0x9aa0ad,
  laneEdge: 0xc4c1b8,
  roadService: 0xb1b5bd, // driveways, alleys, parking aisles
  crossing: 0xf8f6ee, // zebra bars
  railBed: 0xb9b0a3,
  railTie: 0x8f8579,
  trunk: 0x9a7b62,
  // canopies pick one of these per tree, then vary lightness a little
  canopy: [0x86c98a, 0x9bd48a, 0x74bd8f, 0xaed98f, 0x8fcf9f],
};

export const GROUND_OPTIONS = {
  skirt: 6000, // metres of base plane beyond the map on every side
  sidewalkWidth: 2.4, // how far the sidewalk ribbon sticks out on each side of a street
  tiesFar: 220, // m: the ties of the commuter railway are drawn this near; each is a stripe 0.35 m wide
  pavedReach: 6.5, // bare ground this near a street's carriageway is paved like its sidewalk
  laneEdge: 0.15, // the flush stone edge of driveways and lanes (Back Street), m
  curbWidth: 0.4, // ... and on a side OSM says has no sidewalk
  zebra: true, // draw road crossings as striped bars (false: a plain light ribbon)
  // Road crossing bars come from src/markings.js now, driven by the road network's crossings
  // (mapped ones and the ones the network added), so they are not drawn here twice. true: draw
  // the base map's mapped crossings here again (for a build without markings.js).
  crossingBars: false,
  railTies: true,
};

// Streets that get a sidewalk ribbon beside them are the ones that are lowered (isLowered in
// src/surface.js): every class but service roads and motorways. That includes `trunk`, which in Boston
// is an ordinary street (the river bridge, Mountfort St, a stretch of Commonwealth Avenue itself).
// draw order inside one road layer: minor first, so the end caps of a driveway never paint over
// the street it joins
const ROAD_RANK = {
  service: 0, living_street: 1, residential: 2, unclassified: 2, road: 2, busway: 2,
  tertiary_link: 3, tertiary: 3, secondary_link: 4, secondary: 4, primary_link: 5, primary: 5,
  trunk_link: 6, trunk: 6, motorway_link: 7, motorway: 7,
};

// ---------------------------------------------------------------------------------------------
// flat geometry builder: indexed triangles with a colour per vertex, all facing up

export class FlatBuilder {
  constructor() {
    this.pos = [];
    this.col = [];
    this.idx = [];
    this._c = new THREE.Color();
  }

  /** hex (sRGB) -> [r,g,b] in the linear working space vertex colours are read in */
  color(hex) {
    this._c.setHex(hex);
    return [this._c.r, this._c.g, this._c.b];
  }

  vert(x, y, z, c) {
    this.pos.push(x, y, z);
    this.col.push(c[0], c[1], c[2]);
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
    const base = this.pos.length / 3;
    for (const v of contour) this.vert(v.x, y, v.y, c);
    for (const h of holes) for (const v of h) this.vert(v.x, y, v.y, c);
    for (const f of faces) this.tri(base + f[0], base + f[1], base + f[2]);
  }

  disc(x, z, r, y, c, sides = 10) {
    const centre = this.vert(x, y, z, c);
    const first = this.pos.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      this.vert(x + Math.cos(a) * r, y, z + Math.sin(a) * r, c);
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
    const edge = (i, nx, nz, s) => [
      this.vert(pts[i * 2] + nx * hl * s, y, pts[i * 2 + 1] + nz * hl * s, c),
      this.vert(pts[i * 2] - nx * hr * s, y, pts[i * 2 + 1] - nz * hr * s, c),
    ];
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
        this.disc(pts[i * 2], pts[i * 2 + 1], Math.min(hl, hr), y, c, sides);
        prev = edge(i, n1x, n1z, 1);
      }
    }
    if (caps) {
      const r = Math.min(hl, hr);
      for (const i of [0, n - 1]) {
        const key = pts[i * 2] + ',' + pts[i * 2 + 1];
        const have = caps.get(key);
        if (!have || have.r < r) caps.set(key, { x: pts[i * 2], z: pts[i * 2 + 1], r });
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
      this.disc(cap.x, cap.z, cap.r, y, c, sides);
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
const STRIDE = 6; // x y z r g b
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
    if (!c) chunks.set(key, (c = { key, pos: [], col: [], idx: [], shared: new Map(), cut: new Map() }));
    return c;
  };
  const P = b.pos, C = b.col;
  const addShared = (c, v) => {
    let i = c.shared.get(v);
    if (i === undefined) {
      i = c.pos.length / 3;
      c.pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      c.col.push(C[v * 3], C[v * 3 + 1], C[v * 3 + 2]);
      c.shared.set(v, i);
    }
    return i;
  };
  const addCut = (c, poly, o) => {
    const k = poly[o] + ',' + poly[o + 1] + ',' + poly[o + 2] + ',' + poly[o + 3] + ',' + poly[o + 4] + ',' + poly[o + 5];
    let i = c.cut.get(k);
    if (i === undefined) {
      i = c.pos.length / 3;
      c.pos.push(poly[o], poly[o + 1], poly[o + 2]);
      c.col.push(poly[o + 3], poly[o + 4], poly[o + 5]);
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
    for (const v of [a, bb, cc]) tri.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], C[v * 3], C[v * 3 + 1], C[v * 3 + 2]);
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
    const g = new THREE.BufferGeometry();
    const count = c.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c.col, 3));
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

/**
 * The painted ground in three builders: `pave` (the sidewalk level, y = 0), `road` (the lowered
 * carriageways, y = ROAD_Y) and `mask` (the plane y = 0 and the openings in it; red = open).
 */
export function buildFlat(data, river, surface, omitRails = null) {
  const b = new FlatBuilder(), road = new FlatBuilder(), ties = new FlatBuilder();
  const P = PALETTE, O = GROUND_OPTIONS, Y = 0;
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const col = Object.fromEntries(Object.entries(P).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, b.color(v)]));

  // 1. base plane with its skirt
  b.rect(minX - O.skirt, minZ - O.skirt, maxX + O.skirt, maxZ + O.skirt, Y, col.base);

  // 1b. beside a street the ground is paved up to the walls: a wide band under everything the map
  //     knows better (grass, plazas, car parks), so that ribbon, footway and what lies between merge
  for (const [i, r] of (data.roads ?? []).entries()) {
    if (isLowered(r)) b.ribbon(surface.ways[i].pts, r.w / 2 + O.pavedReach, r.w / 2 + O.pavedReach, Y, col.sidewalk);
  }

  // 2. soft ground: grass, wood, pitches
  const areas = data.areas ?? {};
  for (const kind of ['grass', 'wood', 'pitch']) {
    for (const rings of areas[kind] ?? []) b.polygon(rings, Y, col[kind]);
  }

  // 3. water: the river from river.json, then OSM water (ponds, and the river again so there is
  //    water under the bridges, where river.json stops short)
  for (const poly of river?.polygons ?? []) {
    const ring = [];
    for (const [lng, lat] of poly.polygon) ring.push(...toWorld(lng, lat));
    b.polygon([ring], Y, col.water);
  }
  for (const rings of areas.water ?? []) b.polygon(rings, Y, col.water);

  // 4. hard ground: parking, plazas
  for (const rings of areas.parking ?? []) b.polygon(rings, Y, col.parking);
  for (const rings of areas.plaza ?? []) b.polygon(rings, Y, col.plaza);

  // 5. paths at ground level. Crossings are drawn here too as plain footway so the walking
  //    network stays connected under the streets; their bars come later, on top of the road.
  const pathColor = (p) => (p.k === 'c' ? col.cycleway : p.k === 's' ? col.steps : col.path);
  const pathRank = { c: 0, s: 1 };
  const groundPaths = [], raisedPaths = [];
  for (const p of data.paths ?? []) ((p.l ?? 0) > 0 ? raisedPaths : groundPaths).push(p);
  groundPaths.sort((p, q) => (pathRank[p.k] ?? 2) - (pathRank[q.k] ?? 2));
  const pavedOver = (() => {
    const G = 6, grid = new Map(), add = (q) => {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let i = 0; i < q.length; i += 2) { x0 = Math.min(x0, q[i]); x1 = Math.max(x1, q[i]); z0 = Math.min(z0, q[i + 1]); z1 = Math.max(z1, q[i + 1]); }
      for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let j = Math.floor(z0 / G); j <= Math.floor(z1 / G); j++) { const k = i * 100003 + j; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(q); }
    };
    for (const p of groundPaths) if (p.k !== 'c' && p.k !== 's') ribbonPieces(p.pts, p.w / 2, p.w / 2, add, [false, false]);
    for (const [i, r] of (data.roads ?? []).entries()) if (isLowered(r) && (r.l ?? 0) === 0) ribbonPieces(surface.ways[i].pts, r.w / 2 + O.sidewalkWidth * (r.ns === 1 || r.ns === 2 ? 0 : 1), r.w / 2 + O.sidewalkWidth * (r.ns === 1 || r.ns === 3 ? 0 : 1), add, [false, false]);
    const hit = (x, z) => (grid.get(Math.floor(x / G) * 100003 + Math.floor(z / G)) ?? []).some((q) => inRing(q, x, z));
    return (x, z, r) => { for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2 + 0.01; if (!hit(x + Math.cos(a) * r * 0.97, z + Math.sin(a) * r * 0.97) || !hit(x + Math.cos(a) * r * 0.5, z + Math.sin(a) * r * 0.5)) return false; } return true; };
  })();
  {
    const caps = new Map(), done = new Map();
    let cur = null;
    const flush = () => {
      if (!cur) return;
      // a round end that lies wholly inside other paving of the same colour is never seen
      if (cur === col.path) for (const [key, c] of caps) if (pavedOver(c.x, c.z, c.r)) caps.delete(key);
      b.flushCaps(caps, Y, cur, 8, done);
    };
    for (const p of groundPaths) {
      const c = pathColor(p);
      if (c !== cur) { flush(); cur = c; }
      b.ribbon(p.pts, p.w / 2, p.w / 2, Y, c, caps, 8);
    }
    flush();
  }

  // 6. streets, one OSM layer at a time (cuttings, ground, bridges): sidewalk ribbons, then
  //    carriageways minor to major, then tracks, crossing bars and footbridges of that layer
  const layerOf = (f) => f.l ?? 0, wayOf = new Map((data.roads ?? []).map((r, i) => [r, surface.ways[i].pts])), way = (r) => wayOf.get(r);
  const layers = new Set([0]);
  for (const list of [data.roads, data.rails, raisedPaths]) for (const f of list ?? []) layers.add(layerOf(f));
  for (const L of [...layers].sort((p, q) => p - q)) {
    const roads = (data.roads ?? []).filter((r) => layerOf(r) === L);
    roads.sort((p, q) => (ROAD_RANK[p.k] ?? 2) - (ROAD_RANK[q.k] ?? 2));

    const caps = new Map();
    for (const r of roads) {
      if (!isLowered(r)) continue;
      const left = r.w / 2 + (r.ns === 1 || r.ns === 2 ? O.curbWidth : O.sidewalkWidth);
      const right = r.w / 2 + (r.ns === 1 || r.ns === 3 ? O.curbWidth : O.sidewalkWidth);
      b.ribbon(way(r), left, right, Y, col.sidewalk, caps);
    }
    // crossings on a bridge deck: the footway part goes under the carriageway like the others
    for (const p of raisedPaths) {
      if (p.k === 'x' && layerOf(p) === L) b.ribbon(p.pts, p.w / 2, p.w / 2, Y, col.sidewalk, caps, 8);
    }
    b.flushCaps(caps, Y, col.sidewalk);

    if (O.laneEdge) for (const r of roads) if (r.k === 'service') b.ribbon(way(r), r.w / 2 + O.laneEdge, r.w / 2 + O.laneEdge, Y, col.laneEdge);
    // carriageways, minor to major: driveways and motorways at the sidewalk's level, streets below it
    for (const lowered of [false, true]) {
      const B = lowered ? road : b, y = lowered ? ROAD_Y : Y, done = new Map();
      let rank = -1, cur = col.road;
      for (const r of roads) {
        if (isLowered(r) !== lowered) continue;
        const k = ROAD_RANK[r.k] ?? 2;
        if (k !== rank) { B.flushCaps(caps, y, cur, 10, done); rank = k; }
        cur = r.k === 'service' ? col.roadService : col.road;
        B.ribbon(way(r), r.w / 2, r.w / 2, y, cur, lowered ? null : caps); // the round ends of streets: step 7
      }
      B.flushCaps(caps, y, cur, 10, done);
    }

    for (const [i, r] of (data.rails ?? []).entries()) {
      if (layerOf(r) !== L || omitRails?.has(i)) continue; // omitRails: drawn elsewhere (transit.js)
      b.ribbon(r.pts, r.w / 2, r.w / 2, Y, col.railBed, caps, 6);
      if (O.railTies) ties.dashes(r.pts, r.w / 2 - 0.3, Y, col.railTie, 0.35, 1.05);
    }
    b.flushCaps(caps, Y, col.railBed, 6);

    for (const p of L === 0 ? groundPaths : raisedPaths) {
      if (!O.crossingBars || p.k !== 'x' || (L !== 0 && layerOf(p) !== L)) continue;
      if (O.zebra) b.dashes(p.pts, p.w / 2, Y, col.crossing, 0.55, 0.55, 1.2);
      else b.ribbon(p.pts, p.w / 2, p.w / 2, Y, col.crossing);
    }

    // footbridges and bridge sidewalks of this layer go over its carriageways
    for (const p of raisedPaths) {
      if (p.k === 'x' || layerOf(p) !== L) continue;
      b.ribbon(p.pts, p.w / 2, p.w / 2, Y, col.path, caps, 8);
    }
    b.flushCaps(caps, Y, col.path, 8);
  }

  // traffic islands are paved whole, whatever runs under them; not those with grass on them
  for (const ring of surface.islands) {
    let green = false;
    for (const g of areas.grass ?? []) { const r = g[0]; for (let i = 0; i < r.length && !green; i += 2) green = inRing(ring, r[i], r[i + 1]); for (let i = 0; i < ring.length && !green; i += 2) green = inRing(r, ring[i], ring[i + 1]); }
    if (!green) b.polygon([ring], Y, col.sidewalk);
  }

  // 7. what the streets have besides their ribbons (rounded corners, cut islands, the way over the
  //    railway), first: the ribbons paint over it
  const extra = new FlatBuilder();
  const poly = (B, q, y, c) => { const v = []; for (let i = 0; i < q.length; i += 2) v.push(B.vert(q[i], y, q[i + 1], c)); for (let k = 1; k + 1 < v.length; k++) B.tri(v[0], v[k], v[k + 1]); };
  const pieces = maskPieces(surface);
  for (const p of pieces) if (p.open && !STREET_RIBBON.has(p.kind)) poly(extra, p.q, ROAD_Y, col.road);
  for (const B of [road]) { const base = extra.pos.length / 3; for (const v of B.pos) extra.pos.push(v); for (const v of B.col) extra.col.push(v); for (const i of B.idx) extra.idx.push(i + base); }

  // what lies wholly under an opening is never seen: ribbons' round ends, footways across a street
  {
    const p = b.pos, I = b.idx, keep = [];
    for (let t = 0; t < I.length; t += 3) {
      const [i, j, k] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
      const hidden = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.34, 0.33, 0.33]].every(([u, v, w]) => { const x = p[i] * u + p[j] * v + p[k] * w, z = p[i + 2] * u + p[j + 2] * v + p[k + 2] * w; return surface.isRoad(x, z) && surface.pieceAt(x, z).kind !== 'bed'; });
      if (!hidden || Math.hypot(p[i] - p[j], p[i + 2] - p[j + 2]) > 12) keep.push(I[t], I[t + 1], I[t + 2]);
    }
    b.idx = keep;
  }

  // The ties of the other railways are drawn near the camera only (GROUND_OPTIONS.tiesFar), after everything
  // else in their cell: so none where a bridge's street or sidewalk goes over them
  {
    const p = ties.pos, keep = [], decks = (data.roads ?? []).filter((r) => (r.l ?? 0) > 0);
    const over = (x, z) => decks.some((r) => { for (let i = 0; i + 3 < r.pts.length; i += 2) { const ex = r.pts[i + 2] - r.pts[i], ez = r.pts[i + 3] - r.pts[i + 1], L2 = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - r.pts[i]) * ex + (z - r.pts[i + 1]) * ez) / L2)); if (Math.hypot(r.pts[i] + ex * t - x, r.pts[i + 1] + ez * t - z) < r.w / 2 + O.pavedReach + 0.5) return true; } return false; });
    for (let t = 0; t < ties.idx.length; t += 6) { const i = ties.idx[t] * 3, j = ties.idx[t + 5] * 3, k = ties.idx[t + 2] * 3; if (!over((p[i] + p[k]) / 2, (p[i + 2] + p[k + 2]) / 2) && !over((p[i] + p[j]) / 2, (p[i + 2] + p[j + 2]) / 2)) for (let q = 0; q < 6; q++) keep.push(ties.idx[t + q]); }
    ties.idx = keep;
  }

  // 8. the plane y = 0, then its openings and what closes them again, lowest rank first
  const mask = new FlatBuilder(), OPEN = [1, 0, 0], SHUT = [0, 0, 0];
  mask.rect(minX - O.skirt, minZ - O.skirt, maxX + O.skirt, maxZ + O.skirt, 0, SHUT);
  for (const p of pieces) poly(mask, p.q, 0, p.open && p.kind !== 'bed' ? OPEN : SHUT); // the bed: src/transit.js opens it
  for (const f of surface.facets) if (!f.over) poly(mask, f.poly, 0, OPEN);
  return { pave: b, road: extra, mask, ties };
}
function inRing(r, x, z) {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
  return inside;
}
const STREET_RIBBON = new Set(['road', 'bed']);

/** The surface's pieces, lowest rank first, without the round ends that lie wholly inside other road. */
function maskPieces(surface) {
  const inside = (p, x, z) => surface.piecesAt(x, z).some((o) => o !== p && o.open && o.rank === p.rank && o.kind !== 'disc');
  return surface.pieces.filter((p) => {
    if (p.kind !== 'disc') return true;
    const q = p.q, n = q.length / 2; let cx = 0, cz = 0;
    for (let i = 0; i < q.length; i += 2) { cx += q[i] / n; cz += q[i + 1] / n; }
    for (let i = 0; i < q.length; i += 2) for (const t of [0.35, 0.7, 0.995]) if (!inside(p, cx + (q[i] - cx) * t, cz + (q[i + 1] - cz) * t)) return true;
    return !inside(p, cx + 0.01, cz + 0.013);
  }).sort((a, b) => a.rank - b.rank || a.id - b.id);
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

/** Where each tree stands decides its form, size and colour (src/trees-landscape.js). As plain data: thawTrees() draws it. */
function planTrees(data) {
  const { index, ...plan } = trees_landscape_plan(data, PALETTE); // the index: only for who asks for a plan itself
  const cells = new Map();
  for (let i = 0; i < plan.n; i++) {
    const key = cellKey(cellIndex(plan.x[i]), cellIndex(plan.z[i]));
    if (!cells.has(key)) cells.set(key, []);
    cells.get(key).push(i);
  }
  const lists = [...cells.keys()].sort((a, b) => a - b).map((k) => cells.get(k));
  const order = Uint16Array.from(lists.flat()), counts = Uint16Array.from(lists, (l) => l.length);
  if (!plan.n) return { plan, batch: null, triangles: 0 };
  // trunks, canopies and far canopies of each cell: one part each, all in one batch, one draw call for every tree
  const { position, normal, color } = mergeTrees(plan, order, counts), { units } = treeUnits(), parts = [];
  let v = 0;
  for (const n of counts) for (const [unit, how] of [[units.trunk, { kind: 'tree-trunk', far: TREE_LOD.trunkFar }], [units.canopy, { kind: 'tree-canopy', far: TREE_LOD.canopyLod }], [units.far, { kind: 'tree-canopy-far', near: TREE_LOD.canopyLod }]]) {
    const geometry = new THREE.BufferGeometry(), to = v + (n * unit.length) / 3;
    geometry.setAttribute('position', new THREE.BufferAttribute(position.slice(v * 3, to * 3), 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal.slice(v * 4, to * 4), 4, true));
    geometry.setAttribute('color', new THREE.BufferAttribute(color.slice(v * 3, to * 3), 3));
    geometry.computeBoundingBox(); geometry.computeBoundingSphere();
    parts.push({ geometry, ...how });
    v = to;
  }
  const { attributes, ...batch } = new ChunkedBatch(parts, null, 'trees').freeze();
  return { plan, batch: { ...batch, order, counts }, triangles: (plan.n * (units.trunk.length + units.canopy.length)) / 9 };
}
function thawTrees(plan, { order, counts, ...frozen }, material) {
  const { position, normal, color } = mergeTrees(plan, order, counts);
  return ChunkedBatch.thaw({ ...frozen, attributes: {
    position: { array: position, itemSize: 3, normalized: false }, normal: { array: normal, itemSize: 4, normalized: true }, color: { array: color, itemSize: 3, normalized: false },
  } }, material);
}
/** Unit trunk: base on y = 0, 1 m tall, tapering. Unit canopy: a 20-face ball of radius 1, bent into the tree's form. */
function treeUnits() {
  const units = {}, put = (k, g) => { units[k] = g.attributes.position.array; units[`${k}Normal`] = g.attributes.normal.array; g.dispose(); };
  put('trunk', new THREE.CylinderGeometry(0.35, 0.5, 1, 6, 1, true).translate(0, 0.5, 0).toNonIndexed());
  put('canopy', new THREE.IcosahedronGeometry(1, 0));
  put('far', new THREE.OctahedronGeometry(FAR_CANOPY_SCALE, 0));
  return { units, trunkColor: new THREE.Color(PALETTE.trunk).toArray() };
}
/**
 * The vertices of every tree. Made at every start and not baked: 2.5 MB as vertices, 0.1 MB as a plan.
 * @param plan   the tree plan's arrays
 * @param order  tree numbers, cell by cell; cells: how many trees each cell has
 * @returns {{ position: Float32Array, normal: Int16Array, color: Float32Array }}  per cell trunks, canopies,
 *          far canopies; normal has four numbers a vertex
 */
function mergeTrees(plan, order, cells) {
  const { units, trunkColor } = treeUnits();
  const parts = [[units.trunk, units.trunkNormal, true], [units.canopy, units.canopyNormal, false], [units.far, units.farNormal, false]];
  const total = order.length * parts.reduce((s, p) => s + p[0].length / 3, 0);
  const position = new Float32Array(total * 3), normal = new Int16Array(total * 4), color = new Float32Array(total * 3);
  const bent = { x: 0, y: 0, z: 0 };
  let v = 0;
  for (let c = 0, first = 0; c < cells.length; first += cells[c], c++) {
    for (const [unit, unitNormal, trunk] of parts) {
      for (let k = first; k < first + cells[c]; k++) {
        const i = order[k], half = plan.yaw[i] / 2, qy = Math.sin(half), qw = Math.cos(half);
        const cos = 1 - qy * (qy + qy), sin = qw * (qy + qy);
        const radius = plan.radius[i], sy = plan.sy[i];
        const sx = trunk ? plan.girth[i] : radius, h = trunk ? plan.trunkH[i] + radius * Math.min(sy, 1.2) * 0.4 : radius;
        const y0 = trunk ? 0 : plan.trunkH[i] + radius * sy * 0.8; // trees_landscape_canopyY
        const e0 = cos * sx, e2 = -sin * sx, e8 = sin * sx, e10 = cos * sx, x0 = plan.x[i], z0 = plan.z[i];
        const r = trunk ? trunkColor[0] : plan.color[i * 3], g = trunk ? trunkColor[1] : plan.color[i * 3 + 1], b = trunk ? trunkColor[2] : plan.color[i * 3 + 2];
        for (let u = 0; u < unit.length; u += 3, v++) {
          let x = unit[u], y = unit[u + 1], z = unit[u + 2];
          if (!trunk) { trees_landscape_canopyVertex(plan.form[i], x, y, z, sy, bent); x = bent.x; y = bent.y; z = bent.z; }
          position[v * 3] = e0 * x + e8 * z + x0; position[v * 3 + 1] = h * y + y0; position[v * 3 + 2] = e2 * x + e10 * z + z0;
          const nx = unitNormal[u] / sx, ny = unitNormal[u + 1] / h, nz = unitNormal[u + 2] / sx;
          const L = 32767 / (Math.sqrt(nx * nx + ny * ny + nz * nz) || 1);
          normal[v * 4] = Math.round((cos * nx + sin * nz) * L); normal[v * 4 + 1] = Math.round(ny * L); normal[v * 4 + 2] = Math.round((cos * nz - sin * nx) * L);
          color[v * 3] = r; color[v * 3 + 1] = g; color[v * 3 + 2] = b;
        }
      }
    }
  }
  return { position, normal, color };
}

/**
 * Build the ground from already loaded data (no fetch, no DOM: also runs under node).
 * @param data  parsed ground.json
 * @param river parsed river.json, or null
 * @param options.omitRails (data) => Set of indices into data.rails not to draw here
 * @param options.surface   src/surface.js createSurface(...); without it one is made from the map alone
 */
export function buildGround(data, river = null, options = {}) {
  const surface = options.surface ?? createSurface({ ground: data });
  const ground = assembleGround(groundValue(data, river, { ...options, surface }));
  return Object.assign(ground, { data, surface });
}

/**
 * The same as a value of the build's bake (src/baked.js): the game's first picture. `args()` gives
 * [data, river, options] and is only asked when there is no bake. The map itself and the surface are
 * not here yet: main.js adds them (`data`, `surface`) when the rest of the world is made.
 */
export async function bakedGround(args) {
  return assembleGround(await baked('ground', async () => groundValue(...await args())));
}

/** Everything about the ground that takes work, as plain data. */
function groundValue(data, river, { surface, omitRails }) {
  // the map has a few trees up to 0.6 m inside a carriageway: on to the sidewalk with them. In the data
  // itself, so that whoever reads the trees (pits, lamps, furniture) finds them there
  for (let i = 0, p = {}; i + 1 < (data.trees?.length ?? 0); i += 2) {
    if (surface.isRoad(data.trees[i], data.trees[i + 1])) { surface.offRoad(data.trees[i], data.trees[i + 1], 0.75, p); data.trees[i] = p.x; data.trees[i + 1] = p.z; }
  }
  const { pave, road, mask, ties } = buildFlat(data, river, surface, omitRails?.(data) ?? null);
  let triangles = 0; // before clipping: what is drawn when nothing is culled
  // one geometry per grid cell, clipped to it (see chunkFlat), plus one for outside the map
  const paint = (builder, name, more = []) => {
    triangles += builder.idx.length / 3;
    return new ChunkedBatch([...chunkFlat(builder, data.bounds).map((p) => ({ geometry: p.geometry, kind: 'ground', cell: p.cell })), ...more], null, name).freeze();
  };
  const tieParts = ties.idx.length ? chunkFlat(ties, data.bounds).map((p) => ({ geometry: p.geometry, kind: 'ground-ties', cell: p.cell, far: GROUND_OPTIONS.tiesFar })) : [];
  triangles += ties.idx.length / 3;
  const batches = [paint(pave, 'ground-flat', tieParts), paint(mask, 'ground-depth'), paint(road, 'ground-road')];
  const trees = planTrees(data);
  triangles += trees.triangles;
  return { bounds: { ...data.bounds }, attribution: data.attribution, trees: data.trees, treePlan: trees.plan, treeBatch: trees.batch, batches, triangles };
}

/** The ground's materials. src/warm-up.js asks for a set of its own, to have their shaders compiled during the download. */
export function groundMaterials() {
  const flat = new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: false });
  const opening = new THREE.ShaderMaterial({ // see the header comment
    // the far plane is written through z = w, not gl_FragDepth: every multisample keeps its own depth.
    // 0.9999 is still 6 km away; closer to 1 the clipping of long quads under the camera goes wrong
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); if (color.r > 0.5) gl_Position.z = gl_Position.w * 0.9999; }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.0); }',
    vertexColors: true, colorWrite: false, depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth, fog: false,
  });
  return { flat, opening, trees: new THREE.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true }), plate: new THREE.MeshBasicMaterial({ colorWrite: false }) };
}

function assembleGround({ bounds, attribution, trees, treePlan, treeBatch, batches, triangles }) {
  const group = new THREE.Group();
  group.name = 'ground';
  const { flat, opening, trees: treeMaterial, plate: plateMaterial } = groundMaterials();
  const HOW = { 'ground-flat': [flat, -10, true], 'ground-depth': [opening, -9, false], 'ground-road': [flat, -8.9, true] }; // material, renderOrder, shadows on it
  for (const frozen of batches) {
    const [material, order, receives] = HOW[frozen.name], batch = ChunkedBatch.thaw(frozen, material);
    batch.renderOrder = order; batch.receiveShadow = receives;
    group.add(batch);
  }
  if (treeBatch) {
    const batch = thawTrees(treePlan, treeBatch, treeMaterial);
    batch.castShadow = true;
    group.add(batch);
  }
  {
    // in pieces of at most 200 m: SwiftShader (every headless picture) puts a plane kilometres long up
    // to 0.2 m too high near the camera, more than the kerb
    const { minX, maxX, minZ, maxZ } = bounds, w = maxX - minX + 100, d = maxZ - minZ + 100;
    const nx = Math.ceil(w / 200), nz = Math.ceil(d / 200);
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d, nx, nz).rotateX(-Math.PI / 2).translate((minX + maxX) / 2, ROAD_Y, (minZ + maxZ) / 2),
      plateMaterial,
    );
    plate.name = 'road-depth';
    plate.renderOrder = -8.8;
    plate.matrixAutoUpdate = false;
    group.add(plate);
    triangles += nx * nz * 2;
  }
  return {
    group, bounds, attribution,
    stats: { drawCalls: batches.length + 1 + (treeBatch ? 1 : 0), triangles, trees: treePlan.n },
    trees,    // [x, z, ...] as drawn: off the carriageways
    treePlan, // per-tree form, size, colour and pit (src/trees-landscape.js reads it)
  };
}

/** Fetch the baked data: { data: ground.json, river: river.json or null }, for buildGround(). */
export async function fetchGround() {
  const base = import.meta.env?.BASE_URL ?? '/';
  const getJson = async (path, optional = false) => {
    const res = await fetch(base + path);
    if (!res.ok) {
      if (optional) return null;
      throw new Error(`ground: ${path} -> HTTP ${res.status}`);
    }
    return res.json();
  };
  const [data, river, records] = await Promise.all([getJson('data/ground.json'), getJson('data/river.json', true), getJson(RECORDS_PATH, true)]);
  // recorded trees replace the map's list; lamps and furniture read data.records
  return { data: applyStreetRecords(data, records), river };
}
