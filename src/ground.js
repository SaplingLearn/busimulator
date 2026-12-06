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
// Everything flat goes into ONE mesh with vertex colours. Its triangles are emitted bottom layer
// first and the material does not write depth, so the layers are painted in order and can never
// z-fight, whatever the camera's near/far planes are. The small y offsets in LAYER_Y follow the
// same order, so setting GROUND_OPTIONS.painterOrder = false (ordinary depth-tested layers)
// also works. A second, colourless mesh then writes the ground plane into the depth buffer so
// later objects (sky domes, things below y = 0) are still hidden by the ground.
//
// The ground material is MeshLambertMaterial: the scene needs lights (a hemisphere or ambient
// light plus a sun) or it renders black.

import * as THREE from 'three';
import { toWorld } from './frame.js';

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
// deterministic per-position randomness (no Math.random: every load looks the same)

function hash01(x, z, salt = 0) {
  let h = Math.imul(Math.round(x * 10) | 0, 374761393) ^ Math.imul(Math.round(z * 10) | 0, 668265263) ^ Math.imul(salt + 1, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h = Math.imul(h ^ (h >>> 15), 2654435761);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ---------------------------------------------------------------------------------------------
// flat geometry builder: indexed triangles with a colour per vertex, all facing up

class FlatBuilder {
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

function buildFlat(data, river, omitRails = null) {
  const b = new FlatBuilder();
  const P = PALETTE, Y = LAYER_Y, O = GROUND_OPTIONS;
  const { minX, maxX, minZ, maxZ } = data.bounds;
  const col = Object.fromEntries(Object.entries(P).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, b.color(v)]));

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
      if (p.k !== 'x' || (L !== 0 && layerOf(p) !== L)) continue;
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

  return b.geometry();
}

function buildTrees(trees) {
  const count = trees.length >> 1;
  // unit trunk: base on y = 0, 1 m tall, tapering; unit canopy: a 20-face ball of radius 1
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.5, 1, 6, 1, true).translate(0, 0.5, 0);
  const canopyGeo = new THREE.IcosahedronGeometry(1, 0);
  const trunkMat = new THREE.MeshLambertMaterial({ color: PALETTE.trunk, flatShading: true });
  const canopyMat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, count);
  const canopies = new THREE.InstancedMesh(canopyGeo, canopyMat, count);
  trunks.name = 'tree-trunks';
  canopies.name = 'tree-canopies';

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), t = new THREE.Vector3();
  const up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 };
  for (let i = 0; i < count; i++) {
    const x = trees[i * 2], z = trees[i * 2 + 1];
    const height = 5.5 + hash01(x, z, 1) * 5; // total, metres
    const trunkH = height * (0.34 + hash01(x, z, 2) * 0.1);
    const radius = height * (0.28 + hash01(x, z, 3) * 0.1);
    const girth = 0.45 + height * 0.035;
    const yaw = hash01(x, z, 4) * Math.PI * 2;

    q.setFromAxisAngle(up, yaw);
    m.compose(t.set(x, 0, z), q, s.set(girth, trunkH + radius * 0.4, girth));
    trunks.setMatrixAt(i, m);

    const squash = 0.95 + hash01(x, z, 5) * 0.35;
    m.compose(t.set(x, trunkH + radius * squash * 0.8, z), q, s.set(radius, radius * squash, radius));
    canopies.setMatrixAt(i, m);

    c.setHex(PALETTE.canopy[Math.floor(hash01(x, z, 6) * PALETTE.canopy.length) % PALETTE.canopy.length]);
    c.getHSL(hsl);
    c.setHSL(hsl.h + (hash01(x, z, 7) - 0.5) * 0.03, hsl.s, THREE.MathUtils.clamp(hsl.l + (hash01(x, z, 8) - 0.5) * 0.08, 0, 1));
    canopies.setColorAt(i, c);
  }
  trunks.instanceMatrix.needsUpdate = true;
  canopies.instanceMatrix.needsUpdate = true;
  if (canopies.instanceColor) canopies.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  canopies.computeBoundingSphere();
  trunks.castShadow = canopies.castShadow = true;

  const tris = (g) => (g.index ? g.index.count : g.attributes.position.count) / 3;
  return { trunks, canopies, count, triangles: count * (tris(trunkGeo) + tris(canopyGeo)) };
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

  const geometry = buildFlat(data, river, options.omitRails?.(data) ?? null);
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, depthWrite: !O.painterOrder });
  const flat = new THREE.Mesh(geometry, material);
  flat.name = 'ground-flat';
  flat.receiveShadow = true;
  flat.matrixAutoUpdate = false;
  group.add(flat);
  let drawCalls = 1;
  let triangles = geometry.index.count / 3;

  if (O.painterOrder) {
    // the flat mesh must be drawn before anything that should appear on top of it
    flat.renderOrder = -10;
    const { minX, maxX, minZ, maxZ } = data.bounds;
    const w = maxX - minX + O.skirt * 2, d = maxZ - minZ + O.skirt * 2;
    const plate = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate((minX + maxX) / 2, LAYER_Y.base, (minZ + maxZ) / 2),
      new THREE.MeshBasicMaterial({ colorWrite: false }),
    );
    plate.name = 'ground-depth';
    plate.renderOrder = -9;
    plate.matrixAutoUpdate = false;
    group.add(plate);
    drawCalls += 1;
    triangles += 2;
  }

  const trees = buildTrees(data.trees ?? []);
  if (trees.count > 0) {
    group.add(trees.trunks, trees.canopies);
    drawCalls += 2;
    triangles += trees.triangles;
  }

  return {
    group,
    bounds: { ...data.bounds },
    stats: { drawCalls, triangles, trees: trees.count },
    attribution: data.attribution,
    data,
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
