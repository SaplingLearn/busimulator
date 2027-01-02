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
//                here with frame.js. Coarser than areas.water, which is taken where it is there.
//
// Everything flat is painted: vertex colours, cut into grid cells for culling (see chunkFlat below: one
// geometry per cell in a ChunkedBatch, one draw call), triangles emitted bottom layer first, no depth
// writes. So the layers are painted in order and can never z-fight. There are two levels, the sidewalk
// at y = 0 and the carriageways at ROAD_Y (src/surface.js says which is which), and the step between
// them hides and is hidden like a real one.
//
// Each pixel is shaded ONCE: everything flat is drawn TOP FIRST (chunkFlat turns the bottom-to-top order
// of its triangles round) and marks the stencil, and what lies below is left out where it is marked
// (groundMaterial in src/street-surface.js). In drawing order:
//
//   -11    ground-depth  the plane y = 0 into the depth buffer, then the OPENINGS: over a carriageway
//                        the depth goes back to the far plane; what lies over the road again (a raised
//                        path, a platform) closes it. One mesh, bottom to top, always drawn
//   -10.8                markings on the road (src/markings.js): seen only through the openings
//   -10.7  ground-road   the carriageways at ROAD_Y: the same
//   -10.6                markings at the sidewalk's level, without a depth test: wherever nothing is yet
//   -10.5  ground-flat   the sidewalk level: everything but the lowered carriageways, the same
//   -10.47 road-depth    the plane y = ROAD_Y into the depth buffer, but not over the low ground
//   -10.46               the openings of the river (src/streets/river.js) and, with them, of the railway (src/transit.js): the
//                        depth back to the far plane and the stencil's marks off, because over the water one looks on
//                        to the low bank as well
//   -10.45 low-depth     the ground that lies lower than the avenue (src/land.js): cut out of everything above and
//                        laid on its slopes, sidewalk and carriageway as real surfaces. First its depth alone, a
//                        hair too far away, because a slope can hide what lies behind it
//   -10.4                markings down there
//   -10.4  ground-skirt  bare ground outside the map; src/beyond.js puts the town's ground in its place
//   -10.35 ground-low    ... and all the ground, both levels, painted top first like the rest, with a depth test
//   -8.5                 the railway's own opening where there is no river to share it with
//   -8.45                the sheet of water
//   -8.4                 kerbs, ramps, aprons (src/street-kerbs.js): ordinary geometry from here on
//
// The ground material is MeshLambertMaterial: the scene needs lights (a hemisphere or ambient
// light plus a sun) or it renders black.

import * as THREE from 'three';
import { toWorld } from './frame.js';
import { atOnce, baked, breathe, inSteps } from './baked.js';
import { CELL_SIZE, ChunkedBatch, cellIndex, cellKey, keyCell } from './chunks.js';
import { applyStreetRecords, RECORDS_PATH } from './street-records.js';
import { sportsPlan } from './sports-fields.js';
import { COVER_PATH, EDGE, isStub, paintCover, withCover } from './cover.js';
import { joinWays, WAYS_PATH } from './beyond-ways.js';
import { KIND, groundMaterial } from './street-surface.js';
import { createSurface, isLowered, ribbonPieces, ROAD_Y } from './surface.js';
import { paintBorder, aboveGround, areaIndex, drivePlan, kerbStrips, lawnEdges, lawnFringe, paintCourses, paintDrives, paintWalks, walkFronts, without } from './ground-paving.js';
import { paintBrick } from './questrom-walks.js';
import { createCutting } from './streets/cutting.js';
import { trees_landscape_plan } from './trees-landscape.js';
import { CELLS, KIND as LAND_KIND, LAND_BOXES, RIVER_CELLS, landPieces, landY, sinkFlat } from './land.js';
import { bankFloor, sinkBanks } from './com-banks.js';
import { isDrive } from './drive-shape.js';

/** Flat, soft colours. Tune here. */
export const PALETTE = {
  base: 0xcdc7b8, // everything that is not something else: pale warm pavement / earth
  outside: 0xa09d84, // beyond the map: land, seen from afar only
  grass: 0x87a864,
  wood: 0x7b9c62,
  pitch: 0x74a45a,
  water: 0x7c98a8, // far off only: near the eye src/streets/river.js draws the river
  parking: 0x8e8e8d, // worn asphalt, the same as the aisles through it
  plaza: 0xddd2bd,
  sidewalk: 0xd6d1c6, // the ribbon under streets
  path: 0xd6d1c6, // mapped footways and paths: the same paving as the ribbon, so that they merge
  cycleway: 0xe3d9c2,
  pathAsphalt: 0xa39f97, // the river path (LOOK 2025, docs/streets/river.md 6.1)
  steps: 0xd9cdb8,
  road: 0x838489,
  laneEdge: 0xb3b1ab, // the flush granite along a driveway
  driveWalk: 0xcbc6bb, // the sidewalk where a driveway goes over it: concrete, a shade greyer (src/ground-paving.js)
  wallCourse: 0xa9a49a, // the pavers along the walls
  kerbBrick: 0x95604f, // the avenue's brick strip (docs/streets/central.md 2)
  walkBrick: 0x8f6357, plazaBrick: 0x9c6454, walkGranite: 0xb4aba2, walkBand: 0xbdb4a8, bedSoil: 0x64503f, // src/questrom-walks.js
  roadService: 0x8e8e8d, // driveways, alleys, parking aisles
  crossing: 0xf8f6ee, // zebra bars
  railBed: 0xb9b0a3,
  railTie: 0x8f8579,
  // what the map says nothing about (src/cover.js)
  coverLot: 0x8e8e8d, coverCourt: 0xd6d1c6, coverBrick: 0xa67a68, coverGravel: 0xa19b91, coverWood: 0x84795a, coverLawn: 0x83a45f, coverFringe: 0x83a45f, coverKerb: 0xb9b5ab,
};

export const GROUND_OPTIONS = {
  skirt: 6000, // metres of base plane beyond the map on every side
  sidewalkWidth: 2.4, // how far the sidewalk ribbon sticks out on each side of a street
  tiesFar: 150, // m: the ties of the commuter railway are drawn this near; stripes 0.35 m wide
  // m: so near are drawn: the flush kerbs of the lawns, 0.16 m, and the thin grass along the beds; the footpaths, for whoever
  // stands on the street (all the ground farther off is two or three pixels high; from a height src/culling.js draws them farther)
  far: { 'ground-thin': 160, 'ground-paths': 700 },
  pavedReach: 6.5, // bare ground this near a street's carriageway is paved like its sidewalk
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
//
// For the shader each vertex also says what it is made of and where on it one stands (EXT numbers, the
// attribute `ground` of src/street-surface.js): kind of surface + where a lane begins (a share of its width);
// half width of the ribbon + 64 x width of a lane in decimetres (0: no lanes); metres along; metres
// across, to the left. The kind comes with the colour (`c.kind`); a colour without one stays plain.

//
// A builder that is `wide` gives each vertex four numbers more, the attribute `mark` (PAINT_GLSL in src/street-paint.js):
// where it lies on its own piece of paint. stripe() and glyph pieces of src/markings.js set them.

const EXT = 4, CAMPUS_AXIS = [0.98795, 0.15689]; // along Commonwealth Avenue at Marsh Plaza

export class FlatBuilder {
  constructor(wide = false) {
    this.wide = wide;
    this.mark = null;    // the next vertices' four numbers, or (along, across, half, whole length) => them, for a ribbon and dashes
    this.street = null;  // the street they lie on, whose lanes and metres they take: one that roadUnder() gave
    this.streets = null; // roadUnder(), for dashes: each has a street of its own
    this.pos = [];
    this.col = [];
    this.idx = [];
    this._c = new THREE.Color();
    this.ext = [];
    this.frame = null;   // [ux, uz]: the way the pieces that follow lie; null: the campus's own
    this.at = null;      // [along, across, half width] of the next vertex
    this.lane = null;    // { w, at }: lanes of the ribbon that follows, `at` the middle of one, metres to the left
    this.fine = [];      // [from, to, ...] in idx: pieces too narrow to be seen from afar
    this.fineKinds = []; // and what each of these runs is, a name in GROUND_OPTIONS.far
  }

  /** hex (sRGB) -> [r,g,b] in the linear working space vertex colours are read in */
  color(hex) {
    this._c.setHex(hex);
    return [this._c.r, this._c.g, this._c.b];
  }

  vert(x, y, z, c) {
    this.pos.push(x, y, z);
    this.col.push(c[0], c[1], c[2]);
    const S = this.street, a = S ? S.at(x, z) : this.at, l = S ? S.lane : this.lane, kind = c.kind ?? 0, m = this.mark;
    if (a) this.ext.push(kind + (l ? 0.95 * mod(l.at / l.w + 0.5, 1) : 0), Math.min(63, a[2]) + (l ? 64 * Math.round(l.w * 10) : 0), a[0], a[1]);
    else { const [ux, uz] = this.frame ?? CAMPUS_AXIS; this.ext.push(kind, 0, x * ux + z * uz, x * uz - z * ux); }
    if (this.wide) { const q = typeof m === 'function' ? this._m : m; if (q) this.ext.push(q[0], q[1], q[2], q[3]); else this.ext.push(0, 0, 0, 0); }
    return this.pos.length / 3 - 1;
  }

  /** For whoever puts the triangles into a new list: at(t, n) before triangle t of the old one, n the new one's length so far, then done(list).
   *  So the thin runs stay the runs they were. */
  relist() {
    const old = this.fine, now = [];
    return { at(t, n) { while (now.length < old.length && t >= old[now.length]) now.push(n); }, done: (idx) => { while (now.length < old.length) now.push(idx.length); this.idx = idx; this.fine = now; } };
  }
  /** What `paint` adds is drawn near the eye only (GROUND_OPTIONS.far), between what lies below it and what comes over it. */
  thin(paint, kind = 'ground-thin') {
    const from = this.idx.length; paint();
    if (this.idx.length > from) { this.fine.push(from, this.idx.length); this.fineKinds.push(kind); }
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
    if (!frame) { // paved along its longest side
      let best = 0;
      contour.forEach((v, i) => { const q = contour[(i + 1) % contour.length], L = v.distanceTo(q); if (L > best) { best = L; this.frame = [(q.x - v.x) / L, (q.y - v.y) / L]; } });
    }
    for (const v of contour) this.vert(v.x, y, v.y, c);
    for (const h of holes) for (const v of h) this.vert(v.x, y, v.y, c);
    for (const f of faces) this.tri(base + f[0], base + f[1], base + f[2]);
    this.frame = frame;
  }

  /** end: { u: [ux, uz], along, half } of the ribbon it rounds off, whose metres go on across it. edge: [ax, az, nx, nz], nothing of it on the side n points to. */
  disc(x, z, r, y, c, sides = 10, end = null, edge = null) {
    const vert = (px, pz) => {
      if (end) { const ax = px - x, az = pz - z; this.at = [end.along + ax * end.u[0] + az * end.u[1], ax * end.u[1] - az * end.u[0], end.half]; }
      const v = this.vert(px, y, pz, c); this.at = null; return v;
    };
    const centre = vert(x, z);
    const first = this.pos.length / 3;
    for (let i = 0; i < sides; i++) {
      const a = (i / sides) * Math.PI * 2;
      let px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (edge) { const d = Math.max(0, (px - edge[0]) * edge[2] + (pz - edge[1]) * edge[3]); px -= edge[2] * d; pz -= edge[3] * d; }
      vert(px, pz);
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
    const run = new Float64Array(n), half = Math.max(hl, hr);
    for (let i = 1; i < n; i++) run[i] = run[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    const put = (x, z, along, across) => { this.at = [along, across, half]; if (this.wide && typeof this.mark === 'function') this._m = this.mark(along - run[n - 1] / 2, across - (hl - hr) / 2, (hl + hr) / 2, run[n - 1]); const v = this.vert(x, y, z, c); this.at = null; return v; };
    const edge = (i, nx, nz, s) => [
      put(pts[i * 2] + nx * hl * s, pts[i * 2 + 1] + nz * hl * s, run[i], hl),
      put(pts[i * 2] - nx * hr * s, pts[i * 2 + 1] - nz * hr * s, run[i], -hr),
    ];
    const end = (i) => { const k = Math.min(i, n - 2); return { u: [dx[k], dz[k]], along: run[i], half }; };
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
        this.disc(pts[i * 2], pts[i * 2 + 1], Math.min(hl, hr), y, c, sides, end(i));
        prev = edge(i, n1x, n1z, 1);
      }
    }
    if (caps) {
      const r = Math.min(hl, hr);
      for (const i of [0, n - 1]) {
        const key = pts[i * 2] + ',' + pts[i * 2 + 1];
        const have = caps.get(key);
        if (!have || have.r < r) caps.set(key, { x: pts[i * 2], z: pts[i * 2 + 1], r, end: end(i) });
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
      this.disc(cap.x, cap.z, cap.r, y, c, sides, cap.end, cap.edge);
    }
    caps.clear();
  }

  /** Bars across a polyline: `on` metres long every `on + off`, skipping `trim` at both ends. */
  dashes(pts, hw, y, c, on, off, trim = 0, skip = null) {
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
        this.frame = [ux, uz];
        const ax = x0 + ux * ds, az = z0 + uz * ds, bx = x0 + ux * de, bz = z0 + uz * de;
        if (skip?.((ax + bx) / 2, (az + bz) / 2)) continue;
        this.street = this.streets?.((ax + bx) / 2, (az + bz) / 2) ?? null;
        const v = (px, pz, s, side) => { if (this.wide && typeof this.mark === 'function') this._m = this.mark(s - start - on / 2, side * hw, hw, on); return this.vert(px, y, pz, c); };
        this.quad(v(ax + nx, az + nz, a + ds, 1), v(bx + nx, bz + nz, a + de, 1), v(bx - nx, bz - nz, a + de, -1), v(ax - nx, az - nz, a + ds, -1));
      }
      a = b;
    }
    this.frame = this.street = null;
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    const count = this.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    g.setAttribute('ground', new THREE.Float32BufferAttribute(this.ext, EXT));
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
// Cells keep the order of the triangles they are given TURNED ROUND, for drawing top first (see the header
// comment); `chunkFlat(b, bounds, true)` keeps it as it is (the openings).
//
// The flat mesh is painted in triangle order without depth writes, so it cannot just be split by
// triangle centroid: a road triangle in one cell would overlap a grass triangle filed under the
// next cell, and the order the two cells are drawn in would decide which one shows. Instead every
// triangle is CLIPPED to the cells it covers, and each cell keeps the original order inside it.
// The pieces of different cells never overlap on the map, but the layers sit at slightly
// different heights in two batches only, so the order of the cells does not matter. Cut points are
// computed from the edge's endpoints in a fixed order, so the pieces on both sides of a cut line
// share bit-identical vertices (no cracks). Everything outside the map rectangle (the skirt, the
// river beyond the north edge) goes to one 'outside' chunk.
//
// What is too narrow to be seen from afar (FlatBuilder.thin) becomes a piece of its own, and with it what lies below and what
// comes over it: the list has the topmost pieces of all cells first, then those below, and is drawn in that order. (Cell after
// cell would do as well, but then the near-only pieces lie between the others and the draw falls into hundreds of runs.)

const OUTSIDE = -1;

/** Clip the polygon (flat array, STRIDE floats per vertex) to axis value >= v (sign 1) or <= v (sign -1).
 *  STRIDE: x y z r g b, and `ground` (and `mark`). */
function clipPoly(poly, axis, v, sign, STRIDE) {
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

const OUTER = 160; // m: so far past the edge there may still be streets of this kind (src/beyond-ways.js)
const grown = (b, m) => ({ minX: b.minX - m, maxX: b.maxX + m, minZ: b.minZ - m, maxZ: b.maxZ + m });

/** m: the ground's own cells. With yards, lots and lawns in it (src/cover.js) a cell of 200 m brought 24,000 triangles behind the houses along. */
const GROUND_CELL = CELL_SIZE / 2;

export function chunkFlat(b, bounds, bottomFirst = false) {
  const { minX, maxX, minZ, maxZ } = bounds;
  // slab edges: the map edges plus the grid lines inside the map; slab i spans edges[i-1]..edges[i]
  const edges = (lo, hi) => {
    const e = [lo];
    for (let k = cellIndex(lo, GROUND_CELL) + 1; k * GROUND_CELL < hi; k++) if (k * GROUND_CELL > lo) e.push(k * GROUND_CELL);
    e.push(hi);
    return e;
  };
  const xe = edges(minX, maxX), ze = edges(minZ, maxZ);
  // slab index: 0 = before the map, 1..len-1 inside, len = after
  const slab = (e, v) => { let i = 0; while (i < e.length && v >= e[i]) i++; return i; };
  const keyOf = (ix, iz) => (ix === 0 || iz === 0 || ix === xe.length || iz === ze.length
    ? OUTSIDE : cellKey(cellIndex(xe[ix - 1], GROUND_CELL), cellIndex(ze[iz - 1], GROUND_CELL)));

  const chunks = new Map();
  const fine = b.fine ?? [], LAYERS = fine.length + 1; let layer = 0; // odd: a thin one
  const get = (key) => {
    let c = chunks.get(key * LAYERS + layer);
    if (!c) chunks.set(key * LAYERS + layer, (c = { key, layer, pos: [], col: [], ext: [], idx: [], shared: new Map(), cut: new Map() }));
    return c;
  };
  const P = b.pos, C = b.col, X = b.ext, EXT = X.length / (P.length / 3) || 4, STRIDE = 6 + EXT;
  const addShared = (c, v) => {
    let i = c.shared.get(v);
    if (i === undefined) {
      i = c.pos.length / 3;
      c.pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
      c.col.push(C[v * 3], C[v * 3 + 1], C[v * 3 + 2]);
      for (let k = 0; k < EXT; k++) c.ext.push(X[v * EXT + k]);
      c.shared.set(v, i);
    }
    return i;
  };
  const addCut = (c, poly, o) => {
    const k = poly[o] + ',' + poly[o + 1] + ',' + poly[o + 2] + ',' + poly[o + 3] + ',' + poly[o + 4] + ',' + poly[o + 5] + ',' + poly[o + 6] + ',' + poly[o + 8] + ',' + poly[o + 9] + (EXT > 4 ? ',' + poly[o + 10] + ',' + poly[o + 11] + ',' + poly[o + 12] + ',' + poly[o + 13] : '');
    let i = c.cut.get(k);
    if (i === undefined) {
      i = c.pos.length / 3;
      c.pos.push(poly[o], poly[o + 1], poly[o + 2]);
      c.col.push(poly[o + 3], poly[o + 4], poly[o + 5]);
      for (let k = 6; k < STRIDE; k++) c.ext.push(poly[o + k]);
      c.cut.set(k, i);
    }
    return i;
  };

  const I = b.idx;
  for (let t = 0; t < I.length; t += 3) {
    while (t >= fine[layer]) layer++;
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
    for (const v of [a, bb, cc]) tri.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2], C[v * 3], C[v * 3 + 1], C[v * 3 + 2], ...X.slice(v * EXT, v * EXT + EXT));
    for (let ix = ix0; ix <= ix1; ix++) {
      let px = tri;
      if (ix > 0) px = clipPoly(px, 0, xe[ix - 1], 1, STRIDE);
      if (ix < xe.length) px = clipPoly(px, 0, xe[ix], -1, STRIDE);
      if (px.length < STRIDE * 3) continue;
      for (let iz = iz0; iz <= iz1; iz++) {
        let pz = px;
        if (iz > 0) pz = clipPoly(pz, 2, ze[iz - 1], 1, STRIDE);
        if (iz < ze.length) pz = clipPoly(pz, 2, ze[iz], -1, STRIDE);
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
    if (!bottomFirst) for (let i = 0, j = c.idx.length - 3, t = c.idx; i < j; i += 3, j -= 3) for (let k = 0; k < 3; k++) { const v = t[i + k]; t[i + k] = t[j + k]; t[j + k] = v; }
    const g = new THREE.BufferGeometry();
    const count = c.pos.length / 3;
    g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(c.col, 3));
    if (!bottomFirst) {
      const four = (from) => { const o = new Float32Array(count * 4); for (let i = 0; i < count; i++) for (let k = 0; k < 4; k++) o[i * 4 + k] = c.ext[i * EXT + from + k]; return new THREE.BufferAttribute(o, 4); };
      g.setAttribute('ground', four(0)); if (EXT > 4) g.setAttribute('mark', four(4));
    }
    const normals = new Float32Array(count * 3);
    for (let i = 1; i < normals.length; i += 3) normals[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    g.setIndex(count > 65535 ? new THREE.Uint32BufferAttribute(c.idx, 1) : new THREE.Uint16BufferAttribute(c.idx, 1));
    g.computeBoundingBox();
    g.computeBoundingSphere();
    out.push({ key: c.key, layer: c.layer, kind: c.layer % 2 ? b.fineKinds[(c.layer - 1) / 2] : 'ground', geometry: g, cell: c.key === OUTSIDE ? null : keyCell(c.key) });
  }
  // layer by layer; in each the outside first (it holds the skirt, the very bottom layer), then the cells in grid order
  const up = bottomFirst ? 1 : -1;
  out.sort((p, q) => up * (p.layer - q.layer) || (p.key === q.key ? 0 : p.key === OUTSIDE ? -1 : q.key === OUTSIDE ? 1 : p.key - q.key));
  return out;
}

// ---------------------------------------------------------------------------------------------

/**
 * The painted ground in three builders: `pave` (the sidewalk level, y = 0), `road` (the lowered
 * carriageways, y = ROAD_Y) and `mask` (the plane y = 0 and the openings in it; red = open).
 */
export function buildFlat(data, river, surface, omitRails = null, net = null, { layout = null, collision = null } = {}) {
  const b = new FlatBuilder(), road = new FlatBuilder(), ties = new FlatBuilder();
  const P = PALETTE, O = GROUND_OPTIONS, Y = 0;
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const col = Object.fromEntries(Object.entries(P).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, Object.assign(b.color(v), { kind: KIND[k] })]));
  const lanes = lanesOf(net, surface), cut = createCutting(data), fronts = collision ? walkFronts({ surface, collision }) : [];

  // 1. base plane; round it lies a skirt (assembleSteps), until the town outside is there (src/beyond.js)
  b.rect(minX, minZ, maxX, maxZ, Y, col.base);

  // 1a. the low strip beside the river is green where the map says nothing: lawn, and the dark belt of trees behind the
  //     union and the law tower. No walk runs beside the parkway and its ramps
  const mid = (t, k) => (t[k] + t[k + 2] + t[k + 4]) / 3, parkway = (r) => r.k.startsWith('motorway') && r.pts.some((v, i) => i % 2 === 0 && landY(v, r.pts[i + 1]) < -0.2);
  const green = (t) => (mid(t, 0) > -151 && mid(t, 0) < 70 ? col.wood : col.grass);
  for (const c of RIVER_CELLS) if (c.kind === LAND_KIND.ground) b.polygon([c.t], Y, green(c.t));

  // 1b. beside a street the ground is paved up to the walls: a wide band under everything the map
  //     knows better (grass, plazas, car parks), so that ribbon, footway and what lies between merge
  for (const [i, r] of (data.roads ?? []).entries()) {
    if (isLowered(r) && !parkway(r)) b.ribbon(surface.ways[i].pts, r.w / 2 + O.pavedReach, r.w / 2 + O.pavedReach, Y, col.sidewalk);
  }
  paintWalks(b, col, Y, fronts); // and on to the houses, where they stand farther back
  // the decks over the turnpike's cutting: what runs down there is not painted on them
  for (const sec of cut.sections) for (const c of sec.covers ?? []) if (c.ring?.length > 2) b.polygon([c.ring.flat()], Y, col.sidewalk);

  // 1c. what the map does not know, from the land cover survey: yards, courts, lots, the rail yard. The mapped things go over it
  if (data.cover) paintCover(b, data.cover, col, Y);
  // 1d. the slopes down to the river's low strip are green, whatever is paved along the lane on their crest; what the map names lies over them
  for (const c of RIVER_CELLS) if (c.kind === LAND_KIND.ground && Math.hypot(c.a, c.b) > 0.12) b.polygon([c.t], Y, green(c.t));

  // 2. soft ground: grass, wood, pitches
  const areas = data.areas ?? {};
  // (yard, walk: the lawns round the houses behind the avenue and the way to their doors, tools/patch_ground.mjs)
  for (const [kind, colour] of [['yard', col.grass], ['walk', col.path], ['grass', col.grass], ['wood', col.wood], ['pitch', col.pitch]]) {
    for (const rings of areas[kind] ?? []) b.polygon(rings, Y, colour);
  }
  b.thin(() => {
    lawnFringe(b, data, Y, col.coverFringe);
    for (const run of lawnEdges(data, EDGE)) b.ribbon(run, EDGE / 2, EDGE / 2, Y, col.coverKerb, null, 6);
  });

  // 3. water, as OSM has it; river.json's coarser river only where there is none (it would wash over the shore)
  for (const poly of areas.water?.length ? [] : river?.polygons ?? []) {
    const ring = [];
    for (const [lng, lat] of poly.polygon) ring.push(...toWorld(lng, lat));
    b.polygon([ring], Y, col.water);
  }
  for (const rings of areas.water ?? []) b.polygon(rings, Y, col.water);
  // a bridge at street level is paved from railing to railing, also between its walks, lanes and cycleways (beside it
  // src/streets/river.js opens the ground, so what is too wide here is never seen)
  {
    const wet = (x, z) => (areas.water ?? []).some((R) => R.every((q, k) => inRing(q, x, z) === (k === 0)));
    for (const r of data.roads ?? []) if ((r.l ?? 0) > 0 && !r.deck) for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const [ax, az, bx, bz] = r.pts.slice(i, i + 4), L = Math.hypot(bx - ax, bz - az), n = Math.ceil(L / 4), h = r.w / 2 + 8, nx = (-(bz - az) / L) * (h - 1), nz = ((bx - ax) / L) * (h - 1);
      for (const e of [-1, 1]) for (let k = 0, from = -1; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n, z = az + ((bz - az) * k) / n, on = wet(x, z) && wet(x + nx * e, z + nz * e);
        if (on && from < 0) from = k;
        if (from >= 0 && (!on || k === n)) { const to = on ? k : k - 1; if (to > from) b.ribbon([from, to].flatMap((q) => [ax + ((bx - ax) * q) / n, az + ((bz - az) * q) / n]), e < 0 ? h : 0, e < 0 ? 0 : h, Y, col.sidewalk); from = -1; }
      }
    }
  }

  // 4. hard ground: parking, plazas
  for (const rings of areas.parking ?? []) b.polygon(rings, Y, col.parking);
  for (const rings of areas.plaza ?? []) { b.polygon(rings, Y, col.plaza); paintBorder(b, rings[0], 0.45, col.wallCourse, Y); }
  // the lawns and planted beds inside a plaza lie in it, not under it
  for (const rings of areas.grass ?? []) if (inPlaza(rings[0], areas.plaza ?? [])) b.polygon(rings, Y, col.grass);

  // 5. paths at ground level. Crossings are drawn here too as plain footway so the walking
  //    network stays connected under the streets; their bars come later, on top of the road.
  //    (Mapped steps and cycleways without a track of their own are pieces of sidewalk; in a plaza a path is the plaza's own paving.)
  const pathColor = (p) => (p.asphalt ? col.pathAsphalt : col.path), plazaAt = areaIndex([areas.plaza ?? []]), greenAt = areaIndex([areas.grass ?? []]);
  /** The side of a plaza that a round end reaches over: [a point of it, the way into the plaza], or null. */
  const plazaSide = ({ x, z, r }) => {
    let best = r, side = null;
    for (const [q] of areas.plaza ?? []) for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) {
      const ex = q[i] - q[j], ez = q[i + 1] - q[j + 1], L = Math.hypot(ex, ez); if (L < 0.5) continue;
      const t = Math.max(0, Math.min(1, ((x - q[j]) * ex + (z - q[j + 1]) * ez) / (L * L))), px = q[j] + ex * t, pz = q[j + 1] + ez * t, d = Math.hypot(px - x, pz - z);
      if (d >= best) continue;
      const nx = -ez / L, nz = ex / L, a = inRing(q, px + nx * 0.05, pz + nz * 0.05), b = inRing(q, px - nx * 0.05, pz - nz * 0.05); if (a === b) continue;
      best = d; side = a ? [px, pz, nx, nz] : [px, pz, -nx, -nz];
    }
    return side;
  };
  const pathRank = { c: 0, s: 1 };
  const groundPaths = [], raisedPaths = [];
  // `deck`: drawn as a real structure by src/streets/bridges.js
  const stub = isStub(data.cover);
  for (const p of data.paths ?? []) if (!p.deck && !stub(p)) ((p.l ?? 0) > 0 ? raisedPaths : groundPaths).push(p);
  groundPaths.push(...(data.pathsOut ?? [])); // past the edge of the map
  // (the asphalt river path last: it runs through, and the slabs of a footway that joins it end at its edge)
  const rankOf = (p) => (p.asphalt ? 3 : pathRank[p.k] ?? 2);
  groundPaths.sort((p, q) => rankOf(p) - rankOf(q));
  // a mapped cycleway that src/markings.js draws as a track is not painted beside it once more
  const trackAt = net ? (x, z) => net.nearestBikeway(x, z, near)?.dist < 3.4 && net.bikeways[near.bikeway].kind === 'track' : null, near = {};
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
  b.thin(() => {
    for (const rings of data.cover?.seams ?? []) b.polygon(rings, Y, col.path);
    const caps = new Map(), done = new Map();
    let cur = null;
    const flush = () => {
      if (!cur) return;
      // a round end that lies wholly inside other paving of the same colour is never seen
      if (cur === col.path) for (const [key, c] of caps) if (pavedOver(c.x, c.z, c.r)) caps.delete(key);
      if (cur === col.path) for (const c of caps.values()) c.edge = plazaSide(c); // no round tongue of slabs over the border of a plaza
      b.flushCaps(caps, Y, cur, 8, done);
    };
    for (const p of groundPaths) {
      const c = pathColor(p);
      if (c !== cur) { flush(); cur = c; }
      const n = p.pts.length, whole = (x, z) => (x === p.pts[0] && z === p.pts[1]) || (x === p.pts[n - 2] && z === p.pts[n - 1]);
      for (const part of p.k === 'c' && trackAt ? without(p.pts, trackAt) : [p.pts]) for (const pts of c === col.path ? without(part, (x, z) => plazaAt(x, z) && !greenAt(x, z), 0.4) : [part]) {
        b.ribbon(pts, p.w / 2, p.w / 2, Y, c, caps, 8);
        for (const i of [0, pts.length - 2]) if (!whole(pts[i], pts[i + 1])) caps.delete(pts[i] + ',' + pts[i + 1]); // cut off square
      }
    }
    flush();
  }, 'ground-paths');

  // 6. streets, one OSM layer at a time (cuttings, ground, bridges): sidewalk ribbons, then
  //    carriageways minor to major, then tracks, crossing bars and footbridges of that layer
  const layerOf = (f) => f.l ?? 0, wayOf = new Map((data.roads ?? []).map((r, i) => [r, surface.ways[i].pts])), way = (r) => wayOf.get(r);
  const layers = new Set([0]);
  for (const list of [data.roads, data.rails, raisedPaths]) for (const f of list ?? []) layers.add(layerOf(f));
  for (const L of [...layers].sort((p, q) => p - q)) {
    const roads = (data.roads ?? []).filter((r) => layerOf(r) === L && !r.deck);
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

    if (L === 0) paintDrives(b, col, Y, drivePlan({ data, surface })); // in the place of their ribbons
    // carriageways, minor to major: driveways and motorways at the sidewalk's level, streets below it
    for (const lowered of [false, true]) {
      const B = lowered ? road : b, y = lowered ? ROAD_Y : Y, done = new Map();
      let rank = -1, cur = col.road;
      for (const r of roads) {
        if (isLowered(r) !== lowered || (isDrive(r) && !lowered)) continue;
        const k = ROAD_RANK[r.k] ?? 2;
        if (k !== rank) { B.flushCaps(caps, y, cur, 10, done); rank = k; }
        cur = r.k === 'service' ? col.roadService : col.road;
        B.lane = lowered ? lanes(way(r), r.w / 2) : null;
        for (const pts of lowered ? [way(r)] : aboveGround(way(r), cut)) B.ribbon(pts, r.w / 2, r.w / 2, y, cur, lowered ? null : caps);
        B.lane = null; // (the round ends of streets: step 7)
      }
      B.flushCaps(caps, y, cur, 10, done);
    }

    for (const [i, r] of (data.rails ?? []).entries()) {
      if (layerOf(r) !== L || r.deck || omitRails?.has(i)) continue; // omitRails: drawn elsewhere (transit.js)
      for (const pts of aboveGround(r.pts, cut)) {
        b.ribbon(pts, r.w / 2, r.w / 2, Y, col.railBed, caps, 6);
        if (O.railTies && !r.track) ties.dashes(pts, r.w / 2 - 0.3, Y, col.railTie, 0.35, 1.05);
      }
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

  paintCourses(b, col, Y, { fronts, surface, layout, green: areaIndex([areas.yard ?? [], areas.grass ?? [], areas.wood ?? [], data.cover?.areas.lawn ?? [], data.cover?.areas.wood ?? []]) });
  paintBrick(b, col, Y, { surface, areas, kerbStrip: kerbStrips(b, surface.segs, Y) }); // where the whole sidewalk is brick

  // 7. what the streets have besides their ribbons (rounded corners, cut islands, the way over the
  //    railway), first: the ribbons paint over it
  const extra = new FlatBuilder();
  const poly = (B, q, y, c) => { const v = []; for (let i = 0; i < q.length; i += 2) v.push(B.vert(q[i], y, q[i + 1], c)); for (let k = 1; k + 1 < v.length; k++) B.tri(v[0], v[k], v[k + 1]); };
  const pieces = maskPieces(surface);
  for (const p of pieces) if (p.open && !STREET_RIBBON.has(p.kind)) poly(extra, p.q, ROAD_Y, col.road);
  for (const B of [road]) { const base = extra.pos.length / 3; for (const v of B.pos) extra.pos.push(v); for (const v of B.col) extra.col.push(v); for (const v of B.ext) extra.ext.push(v); for (const i of B.idx) extra.idx.push(i + base); }

  // what lies wholly under an opening is never seen: ribbons' round ends, footways across a street
  {
    const p = b.pos, I = b.idx, keep = [], runs = b.relist();
    for (let t = 0; t < I.length; t += 3) {
      runs.at(t, keep.length);
      const [i, j, k] = [I[t] * 3, I[t + 1] * 3, I[t + 2] * 3];
      const hidden = [[1, 0, 0], [0, 1, 0], [0, 0, 1], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5], [0.34, 0.33, 0.33]].every(([u, v, w]) => { const x = p[i] * u + p[j] * v + p[k] * w, z = p[i + 2] * u + p[j + 2] * v + p[k + 2] * w; return surface.isRoad(x, z) && surface.pieceAt(x, z).kind !== 'bed'; });
      if (!hidden || Math.hypot(p[i] - p[j], p[i + 2] - p[j + 2]) > 12) keep.push(I[t], I[t + 1], I[t + 2]);
    }
    runs.done(keep);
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
  // (each opening a little wider than its piece: where the corner of one lies on the side of another, the paving would show through in dots)
  for (const p of pieces) { const open = p.open && p.kind !== 'bed'; poly(mask, open ? wider(p.q, 0.006) : p.q, 0, open ? OPEN : SHUT); } // the bed: src/transit.js opens it
  for (const f of surface.facets) if (!f.over) poly(mask, wider(f.poly, 0.006), 0, OPEN);

  // 9. the ground that lies lower: out of all of these, down on to its slopes
  const low = new FlatBuilder(), lowDepth = new FlatBuilder(), open = lowOpenings(surface), gone = new FlatBuilder();
  sinkFlat(b, low, open); sinkFlat(extra, low); sinkFlat(mask, gone);
  const floor = new FlatBuilder();
  for (const c of CELLS) if (c.kind === LAND_KIND.ground) floor.tri(floor.vert(c.t[0], 0, c.t[1], SHUT), floor.vert(c.t[2], 0, c.t[3], SHUT), floor.vert(c.t[4], 0, c.t[5], SHUT));
  sinkFlat(floor, lowDepth, open);
  for (const q of open) for (const p of landPieces(q, ROAD_Y)) { const v = p.map(([x, y, z]) => lowDepth.vert(x, y, z, SHUT)); for (let k = 1; k + 1 < v.length; k++) lowDepth.tri(v[0], v[k], v[k + 1]); }
  { const bank = new FlatBuilder(); bankFloor(bank, SHUT); sinkBanks(bank, lowDepth); sinkBanks(b, low); sinkBanks(mask, gone); } // before the College of Communication (src/com-banks.js)
  overlap(lowDepth, 0.008, 0.004);
  return { pave: b, road: extra, mask, ties, low, lowDepth };
}
/** Where the sidewalk's level is open over the low ground: the carriageways and the mouths of ramps and drives, convex outlines. */
export function lowOpenings(surface) {
  const near = (q) => LAND_BOXES.some(([x0, z0, x1, z1]) => { for (let i = 0; i < q.length; i += 2) if (q[i] > x0 - 60 && q[i] < x1 + 60 && q[i + 1] > z0 - 60 && q[i + 1] < z1 + 60) return true; return false; });
  return [...maskPieces(surface).filter((p) => p.open && p.kind !== 'bed' && near(p.q)).map((p) => p.q), ...surface.facets.filter((f) => !f.over && near(f.poly)).map((f) => f.poly)];
}
const areaOf = (r) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return Math.abs(a) / 2; };
/**
 * Under each triangle of the low ground's depth the same once more, `by` metres wider all round and `down` lower. Pieces meet
 * along the folds of the slopes with corners of one on the side of the other, and through those cracks the sky (drawn last,
 * where no depth is) showed as rows of bright dots.
 */
function overlap(B, by, down) {
  const p = B.pos, n = B.idx.length, SHUT = [0, 0, 0];
  for (let t = 0; t < n; t += 3) {
    const v = [0, 1, 2].map((k) => { const i = B.idx[t + k] * 3; return [p[i], p[i + 1], p[i + 2]]; }), [a, b, c] = v;
    const det = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]); if (Math.abs(det) < 1e-4) continue;
    const gx = ((b[1] - a[1]) * (c[2] - a[2]) - (c[1] - a[1]) * (b[2] - a[2])) / det, gz = ((b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])) / det;
    const out = v.map((q, k) => { // away from the two neighbours; a sharp corner no further than 4 times as far
      const [r, s] = [v[(k + 1) % 3], v[(k + 2) % 3]], e = Math.hypot(q[0] - r[0], q[2] - r[2]), f = Math.hypot(q[0] - s[0], q[2] - s[2]);
      const ux = (q[0] - r[0]) / e, uz = (q[2] - r[2]) / e, wx = (q[0] - s[0]) / f, wz = (q[2] - s[2]) / f, m = by / Math.max(0.25, Math.abs(ux * wz - uz * wx));
      const dx = (ux + wx) * m, dz = (uz + wz) * m; return B.vert(q[0] + dx, q[1] + gx * dx + gz * dz - down, q[2] + dz, SHUT);
    });
    B.tri(...out);
  }
}
/** Is most of the outline of a lawn inside one larger plaza? */
function inPlaza(ring, plazas) {
  return plazas.some((p) => {
    if (areaOf(p[0]) < areaOf(ring)) return false;
    let n = 0; for (let i = 0; i < ring.length; i += 2) if (p.every((q, k) => inRing(q, ring[i], ring[i + 1]) === (k === 0))) n++;
    return n > ring.length / 4;
  });
}
function inRing(r, x, z) {
  let inside = false;
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
  return inside;
}
/** (pts, half) => { w, at } the driving lane at the middle of a carriageway: its width and how far left of the
 *  ribbon's own middle it runs (the wheel tracks and the paver's seams go by it); null where none is known. */
function lanesOf(net, surface) {
  const o = { x: 0, z: 0, heading: 0 };
  return (pts, half) => {
    if (!net) return null;
    const i = 2 * Math.floor(((pts.length >> 1) - 1) / 2), dx = pts[i + 2] - pts[i], dz = pts[i + 3] - pts[i + 1], L = Math.hypot(dx, dz);
    if (L < 1e-3) return null;
    const x = (pts[i] + pts[i + 2]) / 2, z = (pts[i + 1] + pts[i + 3]) / 2, hit = net.nearestLane(x, z, {}, (l) => l.kind === 'lane');
    if (!hit || hit.dist > half) return null;
    net.sampleLane(hit.lane, hit.s, o);
    if (Math.abs(-Math.sin(o.heading) * dx - Math.cos(o.heading) * dz) < 0.94 * L) return null;
    const w = net.lanes[typeof hit.lane === 'number' ? hit.lane : hit.lane.id].width;
    return { w, at: ((o.x - x) * dz - (o.z - z) * dx) / L };
  };
}
/** The streets as buildFlat() lays them: (x, z) => null, or the one that lies on top there { lane, at(x, z) -> [along, across, half width] },
 *  so that paint takes the seams, repairs and wheel tracks of the street it lies on. */
export function roadUnder(data, surface, net) {
  const lanes = lanesOf(net, surface), CELL = 24, cells = new Map();
  const list = (data.roads ?? []).map((r, i) => ({ r, pts: surface.ways[i].pts, half: r.w / 2, l: r.l ?? 0, rank: ROAD_RANK[r.k] ?? 2 })).filter(({ r }) => isLowered(r) && !r.deck).sort((p, q) => p.l - q.l || p.rank - q.rank);
  list.forEach((w, order) => {
    const { pts, half } = w; w.order = order; w.run = [0];
    for (let i = 0; i + 3 < pts.length; i += 2) {
      w.run.push(w.run[i / 2] + Math.hypot(pts[i + 2] - pts[i], pts[i + 3] - pts[i + 1]));
      for (let a = Math.floor((Math.min(pts[i], pts[i + 2]) - half) / CELL); a <= Math.floor((Math.max(pts[i], pts[i + 2]) + half) / CELL); a++) for (let b = Math.floor((Math.min(pts[i + 1], pts[i + 3]) - half) / CELL); b <= Math.floor((Math.max(pts[i + 1], pts[i + 3]) + half) / CELL); b++) { const k = a + ':' + b; (cells.get(k) ?? cells.set(k, new Set()).get(k)).add(w); }
    }
  });
  const near = ({ pts, run, half }, x, z) => { // the nearest piece of its middle line, that line drawn on past its ends
    let best = Infinity, out = null;
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const ex = pts[i + 2] - pts[i], ez = pts[i + 3] - pts[i + 1], L = Math.hypot(ex, ez); if (L < 1e-6) continue;
      const s = ((x - pts[i]) * ex + (z - pts[i + 1]) * ez) / L, across = ((x - pts[i]) * ez - (z - pts[i + 1]) * ex) / L, d = Math.hypot(across, Math.max(0, -s, s - L));
      if (d < best) { best = d; out = [run[i / 2] + s, across, half]; }
    }
    return { d: best, out };
  };
  return (x, z) => {
    let top = null; for (const w of cells.get(Math.floor(x / CELL) + ':' + Math.floor(z / CELL)) ?? []) if ((!top || w.order > top.order) && near(w, x, z).d <= w.half) top = w;
    if (!top) return null;
    if (top.lane === undefined) top.lane = lanes(top.pts, top.half);
    return { lane: top.lane, at: (px, pz) => near(top, px, pz).out };
  };
}
const mod = (a, b) => a - b * Math.floor(a / b);
/** A convex outline [x, z, ...] moved outwards by `by` m. */
function wider(q, by) {
  const n = q.length / 2, P = []; let a = 0;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; a += q[i * 2] * q[j * 2 + 1] - q[j * 2] * q[i * 2 + 1]; if (Math.hypot(q[j * 2] - q[i * 2], q[j * 2 + 1] - q[i * 2 + 1]) > 1e-3) P.push([q[i * 2], q[i * 2 + 1]]); }
  if (P.length < 3) return q;
  const s = a > 0 ? by : -by, m = P.length, N = P.map(([x, z], i) => { const [u, v] = P[(i + 1) % m], L = Math.hypot(u - x, v - z); return [((v - z) / L) * s, (-(u - x) / L) * s]; });
  return P.flatMap(([x, z], i) => { const [ax, az] = N[(i + m - 1) % m], [bx, bz] = N[i], k = Math.min(3, 2 / Math.max(1e-6, 1 + (ax * bx + az * bz) / (by * by))) / 2; return [x + (ax + bx) * k, z + (az + bz) * k]; });
}
const STREET_RIBBON = new Set(['road', 'bed']);

const DISC_GRID = 0.2; // m
function inConvex(q, x, z) {
  let side = 0;
  for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) {
    const c = (q[i] - q[j]) * (z - q[j + 1]) - (q[i + 1] - q[j + 1]) * (x - q[j]);
    if (c * side < 0) return false;
    if (c) side = Math.sign(c);
  }
  return true;
}

/** The surface's pieces, lowest rank first, without the round ends that lie wholly inside other road. */
export function maskPieces(surface) {
  const inside = (p, x, z) => surface.piecesAt(x, z).some((o) => o !== p && o.open && o.rank === p.rank && o.kind !== 'disc');
  return surface.pieces.filter((p) => {
    if (p.kind !== 'disc') return true;
    const q = p.q, n = q.length / 2; let cx = 0, cz = 0;
    for (let i = 0; i < q.length; i += 2) { cx += q[i] / n; cz += q[i + 1] / n; }
    if (!inside(p, cx + 0.01, cz + 0.013)) return true;
    let r = 0;
    for (let i = 0; i < q.length; i += 2) {
      r = Math.max(r, Math.hypot(q[i] - cx, q[i + 1] - cz));
      for (const t of [0.35, 0.7, 0.995]) if (!inside(p, cx + (q[i] - cx) * t, cz + (q[i + 1] - cz) * t)) return true;
    }
    // and nowhere a gap between them: the sidewalk would show in it, a pale chip on the road
    for (let x = cx - r + 0.01; x < cx + r; x += DISC_GRID) for (let z = cz - r + 0.013; z < cz + r; z += DISC_GRID) if (inConvex(q, x, z) && !inside(p, x, z)) return true;
    return false;
  }).sort((a, b) => a.rank - b.rank || a.id - b.id);
}

/**
 * Build the ground from already loaded data (no fetch, no DOM: also runs under node).
 * @param data  parsed ground.json
 * @param river parsed river.json, or null
 * @param options.omitRails (data) => Set of indices into data.rails not to draw here
 * @param options.net       src/roadnet.js: where the lanes run (wheel tracks); without it the roads have none
 * @param options.layout, options.collision  the railway's line and the walls: with them the sidewalks are paved up to the
 *                          houses, and the avenue has its brick strip (src/ground-paving.js)
 * @param options.surface   src/surface.js createSurface(...); without it one is made from the map alone
 */
export function buildGround(data, river = null, options = {}) {
  const surface = options.surface ?? createSurface({ ground: data });
  const ground = atOnce(assembleSteps(groundValue(data, river, { ...options, surface })));
  return Object.assign(ground, { data, surface });
}

/**
 * The same as a value of the build's bake (src/baked.js): the game's first picture. `args()` gives
 * [data, river, options] and is only asked when there is no bake. The map itself and the surface are
 * not here yet: src/world-start.js adds them (`data`, `surface`) when the rest of the world is made.
 */
export async function bakedGround(args) {
  return inSteps(assembleSteps(await baked('ground', async () => groundValue(...await args()))));
}

/** Everything about the ground that takes work, as plain data. */
function groundValue(data, river, { surface, omitRails, net, layout, collision }) {
  // the map has a few trees up to 0.6 m inside a carriageway: on to the sidewalk with them. In the data
  // itself, so that whoever reads the trees (pits, lamps, furniture) finds them there
  for (let i = 0, p = {}; i + 1 < (data.trees?.length ?? 0); i += 2) {
    if (surface.isRoad(data.trees[i], data.trees[i + 1])) { surface.offRoad(data.trees[i], data.trees[i + 1], 0.75, p); data.trees[i] = p.x; data.trees[i + 1] = p.z; }
  }
  const { pave, road, mask, ties, low, lowDepth } = buildFlat(data, river, surface, omitRails?.(data) ?? null, net ?? null, { layout, collision });
  let triangles = 0; // before clipping: what is drawn when nothing is culled
  const wide = grown(data.bounds, OUTER); // the streets outside are culled like the rest
  // one geometry per grid cell, clipped to it (see chunkFlat), plus one for outside the map
  const paint = (builder, name, first = []) => {
    triangles += builder.idx.length / 3;
    return new ChunkedBatch([...first, ...chunkFlat(builder, wide, builder === mask || builder === lowDepth).map((p) => ({ geometry: p.geometry, kind: p.kind, cell: p.cell, far: GROUND_OPTIONS.far[p.kind] }))], null, name, { cell: GROUND_CELL }).freeze();
  };
  const tieParts = ties.idx.length ? chunkFlat(ties, wide).map((p) => ({ geometry: p.geometry, kind: 'ground-ties', cell: p.cell, far: GROUND_OPTIONS.tiesFar })) : [];
  triangles += ties.idx.length / 3;
  const batches = [paint(pave, 'ground-flat', tieParts), paint(mask, 'ground-depth'), paint(road, 'ground-road'), paint(low, 'ground-low'), paint(lowDepth, 'low-depth')];
  const { index, ...treePlan } = trees_landscape_plan(data); // drawn by src/trees/forest.js; the index: only for who asks for a plan itself
  return { bounds: { ...data.bounds }, attribution: data.attribution, trees: data.trees, treePlan, batches, triangles, under: groundUnder(data.bounds) };
}

/** The ground's materials. src/warm-up.js asks for a set of its own, to have their shaders compiled during the download. */
export function groundMaterials() {
  const opening = new THREE.ShaderMaterial({ // see the header comment
    // the far plane is written through z = w, not gl_FragDepth: every multisample keeps its own depth.
    // 0.9999 is still 6 km away; closer to 1 the clipping of long quads under the camera goes wrong
    vertexShader: 'void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); if (color.r > 0.5) gl_Position.z = gl_Position.w * 0.9999; }',
    // dark as tar: where two pieces of road meet in a crack thinner than a pixel, the bright sky would show in a row of dots
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.012, 0.012, 0.013, 1.0); }',
    vertexColors: true, depthWrite: true, depthTest: true, depthFunc: THREE.AlwaysDepth, fog: false,
  });
  return { pave: groundMaterial('ground', PALETTE.road, false), road: groundMaterial('ground-road', PALETTE.road, true), paint: groundMaterial('markings', PALETTE.road, false, true), opening, plate: new THREE.MeshBasicMaterial({ colorWrite: false }), low: groundMaterial('ground-low', PALETTE.road, true), lowDepth: new THREE.MeshBasicMaterial({ colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 6 }) };
}

/** What lies under all of it: the plate the street level opens over, and the bare ground all round. Cut along the low ground, so plain data too. */
function groundUnder(bounds) {
  // in pieces of at most 200 m: SwiftShader (every headless picture) puts a plane kilometres long up
  // to 0.2 m too high near the camera, more than the kerb
  const { minX, maxX, minZ, maxZ } = grown(bounds, OUTER), w = maxX - minX, d = maxZ - minZ;
  const nx = Math.ceil(w / 200), nz = Math.ceil(d / 200);
  const b = new FlatBuilder(), c = [0, 0, 0], sx = w / nx, sz = d / nz;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) b.rect(minX + i * sx, minZ + j * sz, minX + (i + 1) * sx, minZ + (j + 1) * sz, ROAD_Y, c);
  sinkFlat(b, new FlatBuilder());
  sinkBanks(b, new FlatBuilder());
  const S = GROUND_OPTIONS.skirt, s = new FlatBuilder();
  s.rect(bounds.minX - S, bounds.minZ - S, bounds.maxX + S, bounds.maxZ + S, 0, Object.assign(s.color(PALETTE.base), { kind: KIND.base }));
  sinkFlat(s, new FlatBuilder()); // (not over the low ground, which is painted after it)
  sinkBanks(s, new FlatBuilder());
  const g = s.geometry(), skirt = { index: g.index.array, attributes: Object.entries(g.attributes).map(([name, a]) => [name, a.array, a.itemSize, a.normalized]) };
  return { plate: { index: new Uint32Array(b.idx), attributes: [['position', new Float32Array(b.pos), 3, false]] }, skirt, triangles: nx * nz * 2 + 2 };
}
function geometryOf({ index, attributes }) {
  const g = new THREE.BufferGeometry();
  for (const [name, array, size, normalized] of attributes) g.setAttribute(name, new THREE.BufferAttribute(array, size, normalized));
  g.setIndex(new THREE.BufferAttribute(index, 1));
  return g;
}

function* assembleSteps({ bounds, attribution, trees, treePlan, batches, triangles, under }) {
  const group = new THREE.Group();
  group.name = 'ground';
  const { pave, road, opening, plate: plateMaterial, low, lowDepth } = groundMaterials();
  const HOW = { 'ground-flat': [pave, -10.5, true], 'ground-depth': [opening, -11, false], 'ground-road': [road, -10.7, true], 'low-depth': [lowDepth, -10.45, false], 'ground-low': [low, -10.35, true] }; // material, renderOrder, shadows on it
  for (const frozen of batches) {
    const [material, order, receives] = HOW[frozen.name], batch = yield* ChunkedBatch.thawSteps(frozen, material);
    batch.renderOrder = order; batch.receiveShadow = receives;
    group.add(batch);
  }
  const plate = new THREE.Mesh(geometryOf(under.plate), plateMaterial);
  plate.name = 'road-depth'; plate.renderOrder = -10.47; plate.matrixAutoUpdate = false;
  const skirt = new THREE.Mesh(geometryOf(under.skirt), pave); // bare ground all round, wherever nothing is yet
  skirt.name = 'ground-skirt'; skirt.renderOrder = -10.4; skirt.receiveShadow = true; skirt.matrixAutoUpdate = false;
  group.add(plate, skirt);
  triangles += under.triangles;
  return {
    group, bounds, attribution,
    stats: { drawCalls: batches.length + 2, triangles, trees: treePlan.n },
    trees,    // [x, z, ...] as drawn: off the carriageways
    treePlan, // every tree's kind, size and pit (src/trees-landscape.js)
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
  const [data, river, records, cover, beyond] = await Promise.all([getJson('data/ground.json'), getJson('data/river.json', true), getJson(RECORDS_PATH, true), getJson(COVER_PATH, true), getJson(WAYS_PATH, true)]);
  await breathe();
  joinWays(data, river, beyond); // the streets and the river go on past the edge
  sportsPlan(); // (asked for by the two that follow: made ahead, in a step of its own)
  await breathe();
  // recorded trees replace the map's list; lamps and furniture read data.records
  const recorded = applyStreetRecords(data, records);
  await breathe();
  return { data: withCover(recorded, cover), river };
}
