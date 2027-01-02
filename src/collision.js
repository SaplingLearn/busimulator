// Walk collision for the campus: every building drawn in buildings-charles-river.glb as a 2D
// polygon (world x, z) with a vertical span [base, top], a uniform grid over them, and a
// circle-vs-polygon resolver. No physics engine.
//
// World frame (src/frame.js): metres, +x east, +y up, north is -z.
//
// YAW CONVENTION (shared with src/player.js): yaw is a rotation about +y, the same number you
// would put in Object3D.rotation.y. yaw 0 looks toward -z (north). Positive yaw turns left,
// counter-clockwise seen from above (north -> west -> south -> east). So
//     forward(yaw) = (-sin yaw, 0, -cos yaw)      yaw toward a direction (dx, dz) = atan2(-dx, -dz)
//
// The geometry and index are pure (no fetch, no three.js) so tools/test_collision.mjs can run
// them under node: buildCollision({ models, footprints, river, glb }). loadCollision() is the
// browser entry: it fetches the files and calls buildCollision.
//
// Where the solids come from (see tools/make_building_models.py, which wrote the manifest):
//   * manifest entries with `partOf` are NOT buildings: they are extra OSM ids (building:part
//     ways, relation member ways) of a parent whose geometry already covers them. Skipped.
//   * `volumes` (ring + base + top) where the generator recorded a massing: one solid each.
//     A volume whose base is above the player's head (CDS's cantilevers, Questrom's roof boxes)
//     is kept, with its span, but never blocks walking: only the camera test can meet it.
//   * otherwise the building's outer ring(s) from building-footprints.json, base 0, top `height`.
//   * `context` buildings are scenery, but they are drawn in the same glb: they collide the same.
//   * `deck` (Langsam Garage, a 3.5 m roof deck behind a parapet) is a normal one-storey solid.
//   * `clip` (Fenway Park) is the outline used to hide the base map's own model: not geometry.
//   * The generator draws every wall WALL_OUT (0.3 m) outside these outlines, so each building
//     solid carries pad = WALL_OUT: the circle is stopped at radius + pad from the outline, which
//     is where the drawn wall is.
//   * What the glb draws outside those outlines (rowhouse stoops and bay windows, arcade piers,
//     the Castle's tower and terrace, Agganis Arena's glass pavilion, Fenway's dugouts ...) is
//     in no JSON file. It is read from the glb itself: every near-vertical face at body height
//     that no outline covers becomes a thin wall segment (kind 'glb'). See glbWallSegments().
//     Deriving them needs the whole 7 MB glb, so tools/bake_collision.mjs does it once at build
//     time and writes them to BAKED_SEGMENTS_PATH (see encodeGlbSegments()); the browser loads
//     that file instead of fetching the glb a second time. buildCollision() takes either.
//   * Neither JSON file carries inner rings, so enclosed courtyards are solid here. They have no
//     way in, so nothing is lost on foot (node tools/test_collision.mjs lists them: two).
//   * The river (river.json) is a walk-only barrier when BLOCK_RIVER: it stops the player, not
//     the camera.

import { atOnce, breathe, inSteps } from './baked.js';
import { PROPS, bearingToRotationY } from './props-data.js';
import { toWorld } from './frame.js';
import { aboveLand } from './land.js';

/** Treat the Charles River polygons (public/data/river.json) as not walkable. */
export const BLOCK_RIVER = true;
/** Add wall segments for what the glb draws outside the building outlines. */
export const USE_GLB_DETAIL = true;

const CAMPUS_ID = 'charles-river';
const MODEL_PATH = 'models/buildings-charles-river.glb';
/** The glb wall segments, baked by tools/bake_collision.mjs (npm run collision). */
export const BAKED_SEGMENTS_PATH = 'data/collision-glb-segments.bin';
/** make_building_models.py WALL_OUT: model walls sit this far outside the OSM footprint. */
export const WALL_OUT = 0.3;
const CELL = 24;             // grid cell (m)
const BOUNDS_MARGIN = 40;    // default bounds = bbox of the building solids + this
const MAX_ITERS = 8;         // push-out passes per resolve()
const SKIN = 1e-4;           // the circle is left this far clear of a wall after a push
const DEFAULT_HEAD = 1.8;
const OPENING_TOP = 2.4;     // m: recesses and passages are open to the camera up to here, over the floor one stands on there (a porch has steps)

// glb detail: a face counts as an obstacle when it is steeper than GLB_MIN_SLOPE and reaches
// into [GLB_STEP_UP, GLB_HEAD]: lower things (kerbs, the first step of a stoop, the pitcher's
// mound) are walked over. Faces within WALL_OUT + GLB_COVER of an outline are the building's own
// wall and its thin trim, which the padded outline already stops; 0.15 m keeps door surrounds
// and door leaves (0.20 and 0.24 m proud of the wall) as obstacles and lets the rest go, so the
// most the capsule can sink into anything drawn is GLB_COVER.
const GLB_STEP_UP = 0.4;
const GLB_HEAD = 1.6;
export const GLB_STEP_RISE = 0.28; // m: a higher riser is a wall; some old stoops climb 27 cm at a time (kerbs and platforms: src/player.js STEP_UP)
const GLB_MIN_SLOPE = 0.97;  // |horizontal part of the unit normal|: within ~14 deg of vertical
export const GLB_COVER = 0.15;
const GLB_MIN_LENGTH = 0.08;
// A slope too steep to be a ramp that climbs past the knee (the slanting doors of a cellar hatch) stops the
// player where it comes to GLB_STEP_UP.
const GLB_LEAST_SLOPE = 0.26; // |horizontal part of the unit normal|: 15 deg from level
const GLB_SLOPE_TOP = 0.6;    // m

// Spawn: Marsh Plaza, the open square between Marsh Chapel's south front and the Commonwealth
// Avenue sidewalk. Picked by measuring: the chapel's volume ring (way/1007090937) has its south
// front at world z = -56 and its long axis running 10 deg east of north; going south along that
// axis from the middle of the front, ground.json shows nothing until the sidewalk footway 28 m
// out (then Comm Ave's westbound lanes and the Green Line tracks). This point is 15 m out on the
// axis, the middle of the square: world x 81.5, z -41.5. tools/test_collision.mjs checks it is
// clear of every solid. The yaw faces the chapel's centre.
// Later moved 9 m further south along the same axis (24 m out from the front), so the dove
// sculpture stands between the spawn and the chapel in the opening view.
export const SPAWN_LNGLAT = [-71.106527, 42.350293];
const MARSH_CHAPEL_LNGLAT = [-71.106437, 42.35067]; // manifest centre of Marsh Chapel

// ------------------------------------------------------------------------------------------------
// Geometry
// ------------------------------------------------------------------------------------------------

/** [[lng, lat], ...] -> flat Float64Array [x0, z0, x1, z1, ...], open ring, or null if degenerate. */
function ringToWorld(ringLL) {
  const out = [];
  for (const [lng, lat] of ringLL) {
    const [x, z] = toWorld(lng, lat);
    const n = out.length;
    if (n >= 2 && Math.abs(out[n - 2] - x) < 1e-6 && Math.abs(out[n - 1] - z) < 1e-6) continue;
    out.push(x, z);
  }
  let n = out.length;
  if (n >= 4 && Math.abs(out[0] - out[n - 2]) < 1e-6 && Math.abs(out[1] - out[n - 1]) < 1e-6) {
    out.length = n -= 2;
  }
  if (n < 6) return null;
  let a = 0;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) a += out[j] * out[i + 1] - out[i] * out[j + 1];
  if (Math.abs(a) * 0.5 < 0.01) return null;
  return Float64Array.from(out);
}

function ringContains(r, x, z) {
  let inside = false;
  const n = r.length;
  for (let i = 0, j = n - 2; i < n; j = i, i += 2) {
    const zi = r[i + 1], zj = r[j + 1];
    if ((zi > z) !== (zj > z) && x < ((r[j] - r[i]) * (z - zi)) / (zj - zi) + r[i]) inside = !inside;
  }
  return inside;
}

/** Even-odd over the solid's rings: inside the outer ring and not inside a hole. */
function solidContains(s, x, z, rings = s.rings) {
  if (s.open || x < s.minX || x > s.maxX || z < s.minZ || z > s.maxZ) return false;
  let inside = false;
  for (let k = 0; k < rings.length; k++) if (ringContains(rings[k], x, z)) inside = !inside; // (no iterator: this is asked thousands of times a picture)
  return inside;
}

function ringArea(r) { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return a / 2; }
function turned(r) { const o = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i], r[i + 1]); return Float64Array.from(o); }

/** Take the splinters off a cut ring: corners from which the outline runs straight back, and pieces thinner than SPLINTER. */
const SPLINTER = 0.03; // m
function smooth(ring) {
  for (let i = 0; i < ring.length && ring.length >= 6;) {
    const n = ring.length, p = (i + n - 2) % n, q = (i + 2) % n, ax = ring[p] - ring[i], az = ring[p + 1] - ring[i + 1], bx = ring[q] - ring[i], bz = ring[q + 1] - ring[i + 1], a = Math.hypot(ax, az), b = Math.hypot(bx, bz);
    if (Math.min(a, b) < 1e-3 || (ax * bx + az * bz > 0 && Math.abs(ax * bz - az * bx) / Math.max(a, b) < SPLINTER)) { ring.splice(i, 2); i = 0; } else i += 2;
  }
  if (ring.length < 6 || Math.abs(ringArea(ring)) < 0.05) ring.length = 0;
}

/** Take the convex quad [a, b, b2, a2] out of the solid with the directed edges E (area positive: see
 *  ringArea). Its mouth, a passage's two mouths, reach a little out over the outline. */
function subtract(E, [a, b, b2, a2], pass) {
  const OUT = 0.05, L = Math.hypot(a2[0] - a[0], a2[1] - a[1]), ux = (a2[0] - a[0]) / L * OUT, uz = (a2[1] - a[1]) / L * OUT, f = pass ? 1 : 0;
  let q = Float64Array.of(a[0] - ux, a[1] - uz, b[0] - ux, b[1] - uz, b2[0] + ux * f, b2[1] + uz * f, a2[0] + ux * f, a2[1] + uz * f);
  if (ringArea(q) > 0) q = turned(q); // round a hole
  const old = E.slice(), holds = (x, z) => { let c = false; for (const e of old) if ((e[1] > z) !== (e[3] > z) && x < ((e[0] - e[2]) * (z - e[3])) / (e[1] - e[3]) + e[2]) c = !c; return c; };
  const at = (e, t) => [e[0] + (e[2] - e[0]) * t, e[1] + (e[3] - e[1]) * t];
  E.length = 0;
  for (const e of old) { // what of the outline lies outside the quad
    let t0 = 0, t1 = 1;
    for (let i = 0, j = 6; i < 8; j = i, i += 2) {
      const nx = q[j + 1] - q[i + 1], nz = q[i] - q[j], d0 = (e[0] - q[j]) * nx + (e[1] - q[j + 1]) * nz, d1 = (e[2] - q[j]) * nx + (e[3] - q[j + 1]) * nz; // > 0: outside
      if (d0 >= 0 && d1 >= 0) { t0 = 1; t1 = 0; break; }
      if (d0 > 0) t0 = Math.max(t0, d0 / (d0 - d1)); else if (d1 > 0) t1 = Math.min(t1, d0 / (d0 - d1));
    }
    if (t0 >= t1) { E.push(e); continue; }
    if (t0 > 0) E.push([e[0], e[1], ...at(e, t0)]);
    if (t1 < 1) E.push([...at(e, t1), e[2], e[3]]);
  }
  for (let i = 0, j = 6; i < 8; j = i, i += 2) { // what of the quad's sides lies in the solid
    const s = [q[j], q[j + 1], q[i], q[i + 1]], dx = s[2] - s[0], dz = s[3] - s[1], ts = [0, 1];
    for (const e of old) {
      const ex = e[2] - e[0], ez = e[3] - e[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-12) continue;
      const t = ((e[0] - s[0]) * ez - (e[1] - s[1]) * ex) / den, w = ((e[0] - s[0]) * dz - (e[1] - s[1]) * dx) / den;
      if (t > 0 && t < 1 && w >= 0 && w <= 1) ts.push(t);
    }
    ts.sort((x, y) => x - y);
    for (let k = 0; k + 1 < ts.length; k++) if (ts[k + 1] - ts[k] > 1e-7 && holds(...at(s, (ts[k] + ts[k + 1]) / 2))) E.push([...at(s, ts[k]), ...at(s, ts[k + 1])]);
  }
}

/**
 * Cut openings (tools/collision_openings.mjs) out of a solid's rings. Each is [a, b, b2, a2]: the
 * outline is taken away between a and b, and leads in to a2, b2 and back; for a passage a2, b2 lie on
 * the outline too and it is taken away there as well (which can leave two rings where one was). One
 * marked `over` overlaps one before it: what is left of its area is taken away.
 */
export function cutOpenings(rings, openings) {
  const E = []; // directed edges [ax, az, bx, bz]
  if (openings.some((o) => o.all)) return []; // a roof on posts: the posts are walls of their own
  if (openings.some((o) => o.over)) rings = rings.map((r, k) => ((ringArea(r) > 0) === (k === 0) ? r : turned(r))); // the solid on one side of every edge
  for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) E.push([r[j], r[j + 1], r[i], r[i + 1]]);
  const on = (e, p) => { const ex = e[2] - e[0], ez = e[3] - e[1], L2 = ex * ex + ez * ez, t = ((p[0] - e[0]) * ex + (p[1] - e[1]) * ez) / L2; return t > -1e-6 && t < 1 + 1e-6 && Math.hypot(e[0] + ex * t - p[0], e[1] + ez * t - p[1]) < 0.01 ? t : -1; };
  /** take the piece between p and q out of the edge that holds both; -> the ends in the edge's direction */
  const open = (p, q) => {
    for (let k = 0; k < E.length; k++) {
      const e = E[k], tp = on(e, p), tq = on(e, q); if (tp < 0 || tq < 0) continue;
      const [first, last] = tp < tq ? [p, q] : [q, p];
      E.splice(k, 1, [e[0], e[1], first[0], first[1]], [last[0], last[1], e[2], e[3]]);
      return [first, last];
    }
    return null;
  };
  for (const { pts: [a, b, b2, a2], pass, over } of openings) {
    if (over) { subtract(E, [a, b, b2, a2], pass); continue; }
    const before = E.slice(), near = open(a, b); if (!near) continue;
    const inA = near[0] === a ? a2 : b2, inB = near[0] === a ? b2 : a2;
    if (!pass) { E.push([...near[0], ...inA], [...inA, ...inB], [...inB, ...near[1]]); continue; }
    const far = open(a2, b2); if (!far || far[1] !== inA) { E.length = 0; E.push(...before); continue; }
    E.push([...near[0], ...inA], [...inB, ...near[1]]);
  }
  // chain the edges up again
  const out = [], left = new Set(E.filter((e) => Math.hypot(e[2] - e[0], e[3] - e[1]) > 1e-9));
  while (left.size) {
    const first = left.values().next().value, ring = []; let e = first;
    while (e) {
      left.delete(e); ring.push(e[0], e[1]);
      let next = null, bd = 1e-3; for (const q of left) { const d = Math.hypot(q[0] - e[2], q[1] - e[3]); if (d < bd) { bd = d; next = q; } }
      e = next;
    }
    if (openings.some((o) => o.over)) smooth(ring);
    if (ring.length >= 6) out.push(Float64Array.from(ring));
  }
  return out;
}

// scratch for closestOnSolid (no allocation in the hot path)
const hitC = { x: 0, z: 0, d2: 0, ex: 0, ez: 0 };

/** Closest point on the solid's edges (outer ring and holes) to (x, z). Fills hitC. */
function closestOnSolid(s, x, z, rings = s.rings) {
  let best = Infinity, bx = 0, bz = 0, bex = 0, bez = 0; // (written once: each number put into an object is a new one to the collector)
  for (let k = 0; k < rings.length; k++) {
    const r = rings[k], n = r.length;
    // a wall segment is an open 2-point "ring": one edge, not two
    for (let i = s.open ? 2 : 0, j = s.open ? 0 : n - 2; i < n; j = i, i += 2) {
      const ax = r[j], az = r[j + 1];
      const ex = r[i] - ax, ez = r[i + 1] - az;
      const len2 = ex * ex + ez * ez;
      let t = len2 > 0 ? ((x - ax) * ex + (z - az) * ez) / len2 : 0;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const cx = ax + ex * t, cz = az + ez * t;
      const dx = x - cx, dz = z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < best) {
        best = d2;
        bx = cx; bz = cz; bex = ex; bez = ez;
      }
    }
  }
  if (best < Infinity) { hitC.x = bx; hitC.z = bz; hitC.ex = bex; hitC.ez = bez; }
  hitC.d2 = best;
}

// ------------------------------------------------------------------------------------------------
// Reading the glb (no three.js): positions and indices of every primitive
// ------------------------------------------------------------------------------------------------

/** Name of the glb node with the buildings' detail tier (frames, sills, door surrounds). Never
 *  collision: readGlbTriangles() leaves it out, so a sill or a door surround never becomes a wall. */
export const GLB_DETAIL_NODE = 'detail';

/**
 * @param {ArrayBuffer|Uint8Array} data  a binary glTF. Returns [{ pos: Float32Array, idx }] for
 *   every node except the detail tier (GLB_DETAIL_NODE), unless opts.detail is true.
 */
export function readGlbTriangles(data, opts = {}) {
  const u8 = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error('not a glb');
  const jsonLen = dv.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder().decode(u8.subarray(20, 20 + jsonLen)));
  const binStart = 20 + jsonLen + 8;
  const read = (index, Type, width) => {
    const a = gltf.accessors[index], v = gltf.bufferViews[a.bufferView];
    const start = binStart + (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const bytes = Type.BYTES_PER_ELEMENT * width;
    const stride = v.byteStride ?? bytes;
    const out = new Type(a.count * width);
    if (stride === bytes) {
      new Uint8Array(out.buffer).set(u8.subarray(start, start + out.byteLength)); // copy: any alignment
    } else {
      const get = Type === Float32Array ? 'getFloat32' : Type === Uint32Array ? 'getUint32' : 'getUint16';
      for (let i = 0; i < a.count; i++) for (let k = 0; k < width; k++) out[i * width + k] = dv[get](start + i * stride + k * Type.BYTES_PER_ELEMENT, true);
    }
    return out;
  };
  const out = [];
  for (const node of gltf.nodes ?? []) {
    if (node.mesh === undefined) continue;
    if (node.name === GLB_DETAIL_NODE && !opts.detail) continue;
    // The generator writes one untransformed node. Anything else would need the node matrix.
    if (node.matrix || node.translation || node.rotation || node.scale) throw new Error('glb node has a transform');
    for (const p of gltf.meshes[node.mesh].primitives) {
      if ((p.mode ?? 4) !== 4 || p.indices === undefined) continue;
      const pa = gltf.accessors[p.attributes.POSITION], ia = gltf.accessors[p.indices];
      if (pa.componentType !== 5126) continue;
      const idx = ia.componentType === 5125 ? read(p.indices, Uint32Array, 1) : ia.componentType === 5123 ? read(p.indices, Uint16Array, 1) : null;
      if (idx) out.push({ pos: read(p.attributes.POSITION, Float32Array, 3), idx });
    }
  }
  return out;
}

/**
 * Wall segments for what the glb draws at body height: each near-vertical triangle, cut to the
 * slab GLB_STEP_UP..GLB_HEAD and flattened onto the ground, is a segment. Duplicates (the two
 * triangles of a quad, stacked quads) merge. `covered(x, z)` says a point is already handled by a
 * building outline; a segment is dropped when every sample along it is covered.
 * Returns [{ ax, az, bx, bz, base, top }].
 */
function glbWallSegments(data, covered, minTop = GLB_STEP_UP, slopes = false, least = GLB_MIN_LENGTH) { // data: a glb, or a list of { pos, idx } already read (idx null: not indexed)
  const segs = new Map();
  const P = new Float64Array(9), poly = [], tmp = [];
  const clip = (src, dst, y, keepAbove) => {
    dst.length = 0;
    for (let i = 0; i < src.length; i += 3) {
      const j = (i + 3) % src.length;
      const ya = src[i + 1], yb = src[j + 1];
      const ina = keepAbove ? ya >= y : ya <= y, inb = keepAbove ? yb >= y : yb <= y;
      if (ina) dst.push(src[i], ya, src[i + 2]);
      if (ina !== inb) {
        const t = (y - ya) / (yb - ya);
        dst.push(src[i] + (src[j] - src[i]) * t, y, src[i + 2] + (src[j + 2] - src[i + 2]) * t);
      }
    }
  };
  for (const { pos, idx } of Array.isArray(data) ? data : readGlbTriangles(data)) {
    for (let t = 0, n = idx ? idx.length : pos.length / 3; t < n; t += 3) {
      for (let k = 0; k < 3; k++) { const o = (idx ? idx[t + k] : t + k) * 3; P[k * 3] = pos[o]; P[k * 3 + 1] = pos[o + 1]; P[k * 3 + 2] = pos[o + 2]; }
      const yMin = Math.min(P[1], P[4], P[7]), yMax = Math.max(P[1], P[4], P[7]);
      if (yMax <= minTop || yMin >= GLB_HEAD) continue;
      const ux = P[3] - P[0], uy = P[4] - P[1], uz = P[5] - P[2];
      const vx = P[6] - P[0], vy = P[7] - P[1], vz = P[8] - P[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      const nh = Math.hypot(nx, nz), nl = Math.hypot(nh, ny);
      if (nl < 1e-9) continue;
      const slant = nh / nl < GLB_MIN_SLOPE; // slopes: the line on which it comes to knee height stops the feet
      if (slant && !(slopes && nh / nl > GLB_LEAST_SLOPE && yMin < GLB_STEP_UP && yMax >= GLB_SLOPE_TOP)) continue;
      clip(P, tmp, GLB_STEP_UP, true);
      clip(tmp, poly, slant ? GLB_STEP_UP + 1e-6 : GLB_HEAD, false);
      if (poly.length < 6) continue;
      // extent of the cut face along the wall's horizontal direction
      const dx = -nz / nh, dz = nx / nh;
      let lo = Infinity, hi = -Infinity, ax = 0, az = 0, bx = 0, bz = 0;
      for (let i = 0; i < poly.length; i += 3) {
        const s = poly[i] * dx + poly[i + 2] * dz;
        if (s < lo) { lo = s; ax = poly[i]; az = poly[i + 2]; }
        if (s > hi) { hi = s; bx = poly[i]; bz = poly[i + 2]; }
      }
      if (hi - lo < least) continue;
      const q = (v) => Math.round(v * 50); // 2 cm
      let ka = `${q(ax)},${q(az)}`, kb = `${q(bx)},${q(bz)}`;
      if (ka > kb) [ka, kb] = [kb, ka];
      const key = `${ka};${kb}`;
      const seen = segs.get(key);
      if (seen) { seen.base = Math.min(seen.base, yMin); seen.top = Math.max(seen.top, yMax); }
      else segs.set(key, { ax, az, bx, bz, base: yMin, top: yMax });
    }
  }
  const out = [];
  for (const s of segs.values()) {
    const len = Math.hypot(s.bx - s.ax, s.bz - s.az);
    const n = Math.max(2, Math.ceil(len / 0.5));
    let all = true;
    for (let i = 0; i <= n && all; i++) all = covered(s.ax + ((s.bx - s.ax) * i) / n, s.az + ((s.bz - s.az) * i) / n);
    if (!all) out.push(s);
  }
  return out;
}

/**
 * How high a step stands at a place (tools/collision_steps.mjs finds the treads): (x, z) -> metres, 0 beside
 * the steps. treads: [[y, x0, z0, x1, z1, x2, z2 (, x3, z3)], ...]
 * Their corners are rounded to centimetres, so between two pieces of one floor there may be a slit of a few
 * millimetres; whoever stood in it sank through the porch. A tread carries up to SEAM beyond its sides.
 */
const SEAM = 0.02; // m
export function stepHeights(treads, seam = SEAM) {
  if (!treads?.length) return () => 0;
  const C = 4, cells = new Map(), rings = treads.map((t) => Float64Array.from(t.slice(1)));
  rings.forEach((r, n) => {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    for (let i = Math.floor((x0 - seam) / C); i <= Math.floor((x1 + seam) / C); i++) for (let j = Math.floor((z0 - seam) / C); j <= Math.floor((z1 + seam) / C); j++) { const k = i * 100003 + j, l = cells.get(k); if (l) l.push(n); else cells.set(k, [n]); }
  });
  return (x, z) => {
    const l = cells.get(Math.floor(x / C) * 100003 + Math.floor(z / C)); let y = 0;
    if (l) for (let i = 0; i < l.length; i++) if (treads[l[i]][0] > y && ringContains(rings[l[i]], x, z)) y = treads[l[i]][0];
    if (l && seam > 0) { // (over the ground, or over something lower than the step before it)
      const over = y > 0 ? y + GLB_STEP_RISE + 0.01 : 0;
      for (let i = 0; i < l.length; i++) if (treads[l[i]][0] > over && treads[l[i]][0] > y && ringNear(rings[l[i]], x, z, seam)) y = treads[l[i]][0];
    }
    return y;
  };
}
/** Does a side of the ring pass within d of (x, z)? */
function ringNear(r, x, z, d) {
  for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const ex = r[i] - r[j], ez = r[i + 1] - r[j + 1], L = ex * ex + ez * ez, t = L > 0 ? Math.min(1, Math.max(0, ((x - r[j]) * ex + (z - r[j + 1]) * ez) / L)) : 0;
    const u = r[j] + ex * t - x, v = r[j + 1] + ez * t - z;
    if (u * u + v * v <= d * d) return true;
  }
  return false;
}
/** Of the glb's wall segments those that are no riser: a riser has a tread at its top and one a step lower (or the ground) before it. */
function withoutRisers(segs, treads, solidAt) {
  const at = stepHeights(treads, 0), OUT = 0.07;
  return segs.filter((g) => {
    if (g.top > 1.6) return true;
    const dx = g.bx - g.ax, dz = g.bz - g.az, L = Math.hypot(dx, dz) || 1, nx = -dz / L * OUT, nz = dx / L * OUT;
    for (const t of [0.2, 0.5, 0.8]) {
      const x = g.ax + dx * t, z = g.az + dz * t, a = at(x + nx, z + nz), b = at(x - nx, z - nz), hi = Math.max(a, b), lo = Math.min(a, b);
      if (hi < g.top - 0.03 || hi - lo > GLB_STEP_RISE + 0.005 || hi - lo < 0.02 || solidAt(x + nx, z + nz) || solidAt(x - nx, z - nz)) return true;
    }
    return false;
  });
}

// ------------------------------------------------------------------------------------------------
// Baked glb segments (written by tools/bake_collision.mjs, read by loadCollision())
// ------------------------------------------------------------------------------------------------
//
// Little-endian binary:
//   0  'BUCS' magic          4  u32 version (1)       8  u32 header length H
//   12 header: H bytes of UTF-8 JSON ({ version, count, units, inputs: fingerprint, ... }),
//      space-padded so the records start on a 4-byte boundary
//   then `count` records of 20 bytes: i32 ax, az, bx, bz (world x / z, millimetres),
//      u16 base, top (metres above ground, millimetres)
//
// Millimetres: each coordinate moves at most 0.5 mm. That is 300 times smaller than GLB_COVER
// (0.15 m, how far the derivation already lets a wall sit inside the drawn face) and 40 times
// smaller than the 2 cm grid glbWallSegments() merges duplicate faces on. The resolver itself
// (SKIN, push-out) works on whatever segments it is given, so it is unaffected. Heights only feed
// blocks() (top > feet, base < head); every segment has top > GLB_STEP_UP and base < GLB_HEAD, far
// from the 0 / 1.8 m the player queries with, so a 0.5 mm rounding cannot flip one.
const BAKED_MAGIC = 0x53435542; // 'BUCS' read as a little-endian u32
const BAKED_VERSION = 1;
const BAKED_RECORD = 20;
const MM = 1000;

/**
 * Pack glb wall segments ([{ ax, az, bx, bz, base, top }], metres) and a header object into the
 * baked binary. Throws if a value does not fit its field.
 * @returns {Uint8Array}
 */
export function encodeGlbSegments(segs, header = {}) {
  let json = JSON.stringify({ ...header, version: BAKED_VERSION, count: segs.length, units: 'mm' });
  while ((12 + new TextEncoder().encode(json).length) % 4) json += ' ';
  const head = new TextEncoder().encode(json);
  const out = new Uint8Array(12 + head.length + segs.length * BAKED_RECORD);
  const dv = new DataView(out.buffer);
  dv.setUint32(0, BAKED_MAGIC, true);
  dv.setUint32(4, BAKED_VERSION, true);
  dv.setUint32(8, head.length, true);
  out.set(head, 12);
  const i32 = (v) => { const q = Math.round(v * MM); if (!(q >= -0x80000000 && q <= 0x7fffffff)) throw new Error(`baked segment coordinate out of range: ${v}`); return q; };
  const u16 = (v) => { const q = Math.round(v * MM); if (!(q >= 0 && q <= 0xffff)) throw new Error(`baked segment height out of range: ${v}`); return q; };
  let o = 12 + head.length;
  for (const s of segs) {
    dv.setInt32(o, i32(s.ax), true); dv.setInt32(o + 4, i32(s.az), true);
    dv.setInt32(o + 8, i32(s.bx), true); dv.setInt32(o + 12, i32(s.bz), true);
    dv.setUint16(o + 16, u16(s.base), true); dv.setUint16(o + 18, u16(s.top), true);
    o += BAKED_RECORD;
  }
  return out;
}

/**
 * Read the baked binary back. @param {ArrayBuffer|Uint8Array} data
 * @returns {{ header: object, segments: { ax: number, az: number, bx: number, bz: number, base: number, top: number }[] }}
 */
export function decodeGlbSegments(data) {
  const u8 = data instanceof ArrayBuffer ? new Uint8Array(data) : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.byteLength < 12 || dv.getUint32(0, true) !== BAKED_MAGIC) throw new Error('not a baked collision file');
  const version = dv.getUint32(4, true);
  if (version !== BAKED_VERSION) throw new Error(`baked collision file version ${version}, expected ${BAKED_VERSION}: run npm run collision`);
  const headLen = dv.getUint32(8, true);
  const header = JSON.parse(new TextDecoder().decode(u8.subarray(12, 12 + headLen)));
  const start = 12 + headLen;
  if (u8.byteLength !== start + header.count * BAKED_RECORD) throw new Error('baked collision file is truncated');
  const segments = new Array(header.count);
  for (let i = 0, o = start; i < header.count; i++, o += BAKED_RECORD) {
    segments[i] = {
      ax: dv.getInt32(o, true) / MM, az: dv.getInt32(o + 4, true) / MM,
      bx: dv.getInt32(o + 8, true) / MM, bz: dv.getInt32(o + 12, true) / MM,
      base: dv.getUint16(o + 16, true) / MM, top: dv.getUint16(o + 18, true) / MM,
    };
  }
  if (header.openings) segments.openings = header.openings; // travels with the segments, see buildCollision()
  if (header.treads) segments.treads = header.treads;
  if (header.flights) segments.flights = header.flights;
  if (header.hiding) segments.hiding = header.hiding;
  return { header, segments };
}

// ------------------------------------------------------------------------------------------------
// Builder (pure: runs under node)
// ------------------------------------------------------------------------------------------------

/**
 * @param {{ models: object, footprints: object[], river?: object|null, glb?: ArrayBuffer|Uint8Array|null, glbSegments?: object[]|null }} data
 *   the parsed JSON files, and for the glb detail either the bytes of buildings-charles-river.glb
 *   (the segments are derived from it here) or `glbSegments`, segments already derived from it
 *   (decodeGlbSegments(...).segments of the baked file). `glb` wins when both are given.
 *   openings: recesses and passages to cut out of the outlines (tools/collision_openings.mjs); the
 *   baked file brings its own.
 *   treads, flights: steps one can climb (tools/collision_steps.mjs); the baked file brings its own.
 *   hiding: what src/occlusion.js may hide things behind (tools/collision_sheets.mjs); likewise.
 * @param {{ THREE?: object }} [opts]  three.js, only needed for debugGroup()
 */
export const buildCollision = (data, opts) => atOnce(collisionSteps(data, opts));
/** The same, for inSteps() (src/baked.js). */
export function* collisionSteps({ models, footprints, river = null, glb = null, glbSegments = null, openings = glbSegments?.openings ?? null, treads = glbSegments?.treads ?? null, flights = glbSegments?.flights ?? null, hiding = glbSegments?.hiding ?? null }, opts = {}) {
  const campus = models.campuses.find((c) => c.id === CAMPUS_ID) ?? models.campuses[0];
  const fpById = new Map(footprints.map((f) => [f.osm, f.rings]));
  let outlines = null; // [{ rings, x0, x1, z0, z1 }], made when first asked for
  const outlined = (x, z) => {
    outlines ??= footprints.map((f) => { const rings = f.rings.map(ringToWorld).filter(Boolean), X = [], Z = []; for (let i = 0; i < (rings[0]?.length ?? 0); i += 2) { X.push(rings[0][i]); Z.push(rings[0][i + 1]); } return { rings, x0: Math.min(...X), x1: Math.max(...X), z0: Math.min(...Z), z1: Math.max(...Z) }; });
    return outlines.some((b) => {
      if (!(x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1)) return false;
      let inside = false;
      for (const r of b.rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if (r[i + 1] > z !== r[j + 1] > z && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) inside = !inside;
      return inside;
    });
  };

  /**
   * rings: flat [x, z, ...] arrays, ring 0 the outline, further rings holes (even-odd).
   * base/top: vertical span. pad: extra clearance (the drawn wall's offset from the outline).
   * open: a 2-point wall segment, no inside. walkOnly: stops the player but not the camera.
   * @type {{rings: Float64Array[], base: number, top: number, pad: number, open: boolean, walkOnly: boolean, minX: number, maxX: number, minZ: number, maxZ: number, osm: string|null, name: string|null, kind: 'volume'|'footprint'|'glb'|'river'}[]}
   */
  const solids = [];
  const stats = {
    volumes: 0,      // buildings whose collision comes from manifest volumes
    footprints: 0,   // buildings whose collision comes from building-footprints.json
    none: 0,         // drawn buildings with no collision at all
    total: 0,        // buildings drawn in the glb (manifest entries without partOf)
    polygons: 0,     // building solids (one per volume / footprint outer ring)
    aliases: 0,      // manifest entries with partOf: extra OSM ids of a parent, no geometry of their own
    raised: 0,       // of the polygons: base above head height, never block walking
    glbSegments: 0,  // wall segments read from the glb (stoops, bays, piers, landmark extras)
    river: 0,        // river polygons (walk-only barriers), when BLOCK_RIVER
  };
  const noneList = [];

  function addSolid(ring, base, top, osm, name, kind, extra) {
    if (!ring) return null;
    const s = { rings: [ring], base, top, pad: 0, open: false, walkOnly: false, minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity, osm, name, kind, ...extra };
    for (let i = 0; i < ring.length; i += 2) {
      if (ring[i] < s.minX) s.minX = ring[i];
      if (ring[i] > s.maxX) s.maxX = ring[i];
      if (ring[i + 1] < s.minZ) s.minZ = ring[i + 1];
      if (ring[i + 1] > s.maxZ) s.maxZ = ring[i + 1];
    }
    solids.push(s);
    return s;
  }

  for (const b of campus.buildings) {
    yield;
    if (b.partOf) { stats.aliases++; continue; }
    stats.total++;
    let made = 0;
    if (b.volumes?.length) {
      for (const v of b.volumes) if (addSolid(ringToWorld(v.ring), v.base, v.top, b.osm, b.name, 'volume', { pad: WALL_OUT })) made++;
      if (made) stats.volumes++;
    } else if (fpById.has(b.osm)) {
      for (const ring of fpById.get(b.osm)) if (addSolid(ringToWorld(ring), 0, b.height, b.osm, b.name, 'footprint', { pad: WALL_OUT, plain: !!b.backdrop })) made++;
      if (made) stats.footprints++;
    }
    if (!made) {
      stats.none++;
      noneList.push({ osm: b.osm, name: b.name, center: b.center });
    }
  }
  stats.polygons = solids.length;
  // set-back doors, arcades and passages: open to walk into. The camera keeps the whole outline above
  // OPENING_TOP (there is a storey over every one of them).
  if (openings) {
    const by = new Map();
    for (const o of openings) if (solids[o.solid]?.osm === o.osm) { if (!by.has(o.solid)) by.set(o.solid, []); by.get(o.solid).push(o); }
    for (const [k, list] of by) { yield; solids[k].whole = solids[k].rings; solids[k].rings = cutOpenings(solids[k].rings, list); }
    for (let k = solids.length - 1; k >= 0; k--) if (!solids[k].open && !solids[k].rings.length) solids.splice(k, 1); // (a roof on posts has no outline)
    stats.openings = openings.length;
  }
  stats.raised = solids.filter((s) => s.base >= DEFAULT_HEAD).length;

  // Default bounds: the buildings' bbox plus a margin. main.js replaces it with the ground's.
  const bounds = { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity };
  for (const s of solids) {
    bounds.minX = Math.min(bounds.minX, s.minX); bounds.maxX = Math.max(bounds.maxX, s.maxX);
    bounds.minZ = Math.min(bounds.minZ, s.minZ); bounds.maxZ = Math.max(bounds.maxZ, s.maxZ);
  }
  bounds.minX -= BOUNDS_MARGIN; bounds.maxX += BOUNDS_MARGIN;
  bounds.minZ -= BOUNDS_MARGIN; bounds.maxZ += BOUNDS_MARGIN;

  // Props (props-data.js): a square around each one, turned to its bearing.
  stats.props = 0;
  for (const prop of PROPS) {
    if (!prop.solid) continue;
    const [px, pz] = toWorld(prop.lnglat[0], prop.lnglat[1]);
    const a = bearingToRotationY(prop.bearing), c = Math.cos(a), sn = Math.sin(a), h = prop.solid.half;
    const w = prop.solid.along ?? h; // a rectangle: `along` is the half-length across the prop's front (fence runs)
    const ring = new Float64Array(8);
    [[-w, -h], [w, -h], [w, h], [-w, h]].forEach(([lx, lz], i) => {
      ring[i * 2] = px + lx * c + lz * sn;
      ring[i * 2 + 1] = pz - lx * sn + lz * c;
    });
    if (addSolid(ring, 0, prop.solid.top, null, prop.id, 'prop')) stats.props++;
  }

  yield;
  // ---- uniform grid ----------------------------------------------------------------------------
  // Sized over the building solids (+ margin) before the glb segments and the river are added;
  // anything beyond it is clamped into the edge cells.
  const gx0 = bounds.minX, gz0 = bounds.minZ;
  const nx = Math.max(1, Math.ceil((bounds.maxX - gx0) / CELL));
  const nz = Math.max(1, Math.ceil((bounds.maxZ - gz0) / CELL));
  /** @type {(number[]|null)[]} */
  const cells = new Array(nx * nz).fill(null);
  const cellX = (x) => Math.min(nx - 1, Math.max(0, Math.floor((x - gx0) / CELL)));
  const cellZ = (z) => Math.min(nz - 1, Math.max(0, Math.floor((z - gz0) / CELL)));
  let indexed = 0;
  function indexNew() {
    if (box.length < solids.length * 4) { const b = new Float64Array(solids.length * 5); b.set(box); box = b; }
    for (; indexed < solids.length; indexed++) {
      const s = solids[indexed]; box[indexed * 4] = s.minX - s.pad; box[indexed * 4 + 1] = s.maxX + s.pad; box[indexed * 4 + 2] = s.minZ - s.pad; box[indexed * 4 + 3] = s.maxZ + s.pad;
      const x0 = cellX(s.minX - s.pad), x1 = cellX(s.maxX + s.pad);
      const z0 = cellZ(s.minZ - s.pad), z1 = cellZ(s.maxZ + s.pad);
      for (let cz = z0; cz <= z1; cz++) for (let cx = x0; cx <= x1; cx++) (cells[cz * nx + cx] ??= []).push(indexed);
    }
    if (stamp.length < solids.length) stamp = new Int32Array(solids.length);
  }

  let stamp = new Int32Array(0);
  let box = new Float64Array(0); // four numbers a solid: what it reaches over (read here nothing is allocated; read off the solids each number was)
  let stampNow = 0;
  const cand = [];      // the answer of query(): the first candN of it (never shortened: that would throw its memory away)
  let candN = 0;

  /** Ids of the solids whose grid cells touch the box, into `cand` (deduplicated). */
  function query(minX, minZ, maxX, maxZ) {
    candN = 0;
    const x0 = cellX(minX), x1 = cellX(maxX), z0 = cellZ(minZ), z1 = cellZ(maxZ);
    if (x0 === x1 && z0 === z1) {
      const c = cells[z0 * nx + x0];
      if (c) for (let k = 0; k < c.length; k++) cand[candN++] = c[k];
      return cand;
    }
    stampNow++;
    for (let cz = z0; cz <= z1; cz++) {
      for (let cx = x0; cx <= x1; cx++) {
        const c = cells[cz * nx + cx];
        if (!c) continue;
        for (let k = 0; k < c.length; k++) {
          const id = c[k];
          if (stamp[id] !== stampNow) { stamp[id] = stampNow; cand[candN++] = id; }
        }
      }
    }
    return cand;
  }
  indexNew();

  // Solids marked `extra` (trees, lamps, posts, railings: src/street-solids.js) stop the player and
  // nobody else: walkers are routed on the walk network and are not steered round them. The calls
  // of `forPlayer` (below) switch them on for their own duration.
  let extras = false;
  let aloft = false; // (who flies: over water too)
  const blocks = (s, feetY, headY) => s.top > feetY && s.base < headY && (extras || !s.extra) && !(aloft && (s.walkOnly || s.name === 'water'));

  /**
   * Signed distance from (x, z) to the nearest blocking surface within `reach`: the padded
   * outline of a solid (negative inside it) or a wall segment. Infinity when nothing is that near.
   */
  function clearance(x, z, feetY = 0, headY = DEFAULT_HEAD, reach = 3) {
    let best = Infinity;
    const ids = query(x - reach, z - reach, x + reach, z + reach);
    for (let k = 0; k < candN; k++) {
      const s = solids[ids[k]];
      if (!blocks(s, feetY, headY)) continue;
      const m = reach + s.pad;
      if (x + m <= s.minX || x - m >= s.maxX || z + m <= s.minZ || z - m >= s.maxZ) continue;
      closestOnSolid(s, x, z);
      const d = Math.sqrt(hitC.d2);
      const signed = (solidContains(s, x, z) ? -d : d) - s.pad;
      if (signed < best) best = signed;
    }
    return best <= reach ? best : Infinity;
  }

  /** (x, z) -> is what is drawn there already stopped by a solid (within WALL_OUT + GLB_COVER of an outline)? */
  function coveredBy(margin = null) { // margin: count from each solid's own face instead
    const reach = WALL_OUT + GLB_COVER;
    return (x, z) => {
      const cover = reach;
      const ids = query(x - cover, z - cover, x + cover, z + cover);
      for (let k = 0; k < candN; k++) {
        const s = solids[ids[k]];
        if (!blocks(s, 0, DEFAULT_HEAD)) continue;
        if (x + cover <= s.minX || x - cover >= s.maxX || z + cover <= s.minZ || z - cover >= s.maxZ) continue;
        if (solidContains(s, x, z)) return true;
        closestOnSolid(s, x, z);
        const near = margin === null ? cover : s.pad + margin;
        if (hitC.d2 <= near * near) return true;
      }
      return false;
    };
  }

  // ---- what the glb draws outside the outlines ---------------------------------------------------
  // (Baked segments went through this same code at bake time, against the same solids, so they
  // are added as they are.)
  if (USE_GLB_DETAIL && (glb || glbSegments)) {
    const covered = coveredBy();
    const drawn = glb ? glbWallSegments(aboveLand(readGlbTriangles(glb)), covered, GLB_STEP_UP, true) : glbSegments;
    for (const g of glb && treads ? withoutRisers(drawn, treads, (x, z) => solidAt(x, z)) : drawn) {
      addSolid(Float64Array.of(g.ax, g.az, g.bx, g.bz), Math.max(0, g.base), g.top, null, null, 'glb', { open: true });
      if (!(++stats.glbSegments & 511)) yield;
    }
    yield;
    indexNew();
    yield;
  }

  if (BLOCK_RIVER && river?.polygons) {
    for (const p of river.polygons) {
      // Water: blocks walking at any height, never the camera.
      const s = addSolid(ringToWorld(p.polygon), -Infinity, Infinity, 'river', p.name, 'river', { walkOnly: true });
      if (!s) continue;
      for (const h of p.holes ?? []) { const r = ringToWorld(h); if (r) s.rings.push(r); }
      stats.river++;
    }
    indexNew();
  }

  /** The solid whose polygon holds (x, z) and whose span overlaps [feetY, headY], or null. */
  function solidAt(x, z, feetY = 0, headY = DEFAULT_HEAD) {
    const ids = query(x, z, x, z);
    for (let k = 0; k < candN; k++) {
      const s = solids[ids[k]];
      if (blocks(s, feetY, headY) && solidContains(s, x, z)) return s;
    }
    return null;
  }

  /**
   * Is the point (x, y, z) inside a building as drawn (its outline grown by the wall offset)?
   * For the camera boom: water and thin glb segments don't count.
   */
  function pointInSolid(x, y, z) {
    const ids = query(x - WALL_OUT, z - WALL_OUT, x + WALL_OUT, z + WALL_OUT);
    for (let k = 0; k < candN; k++) {
      const s = solids[ids[k]];
      if (s.walkOnly || s.open || (y < s.base && s.base > 0.5) || y > s.top) continue; // (one that stands on the ground goes down to it where that lies lower, src/land.js)
      if (x + s.pad <= s.minX || x - s.pad >= s.maxX || z + s.pad <= s.minZ || z - s.pad >= s.maxZ) continue;
      const rings = s.whole && y > OPENING_TOP && y > OPENING_TOP + stepAt(x, z) ? s.whole : s.rings;
      if (solidContains(s, x, z, rings)) return true;
      closestOnSolid(s, x, z, rings);
      if (hitC.d2 < s.pad * s.pad) return true;
    }
    return false;
  }

  /**
   * How much room there is round (x, y, z) before the nearest of the solids of pointInSolid(): metres, at most `cap`; less than 0:
   * so deep inside. For the camera (src/camera-way.js), whose lens has a size.
   */
  function roomAt(x, y, z, cap) {
    let best = cap;
    query(x - cap, z - cap, x + cap, z + cap);
    for (let k = 0; k < candN; k++) {
      const id = cand[k], b = id * 4;
      if (x <= box[b] - best || x >= box[b + 1] + best || z <= box[b + 2] - best || z >= box[b + 3] + best) continue;
      const s = solids[id];
      if (s.walkOnly || s.open) continue;
      const over = y > s.top ? y - s.top : y < s.base && s.base > 0.5 ? s.base - y : 0;
      if (over >= best) continue;
      let rings = s.rings, lid = Infinity;
      if (s.whole && y > OPENING_TOP - cap) { // the storey over a passage
        lid = OPENING_TOP + stepAt(x, z) - y;
        if (lid < 0) rings = s.whole;
        else if (lid < best) { const within = solidContains(s, x, z, s.whole); closestOnSolid(s, x, z, s.whole); const beside = within ? 0 : Math.max(0, Math.sqrt(hitC.d2) - s.pad), d = Math.sqrt(beside * beside + lid * lid); if (d < best) best = d; }
      }
      const inside = solidContains(s, x, z, rings);
      closestOnSolid(s, x, z, rings);
      const far = (inside ? -1 : 1) * Math.sqrt(hitC.d2) - s.pad, d = far > 0 ? (over > 0 ? Math.sqrt(far * far + over * over) : far) : over > 0 ? over : far;
      if (d < best) best = d;
    }
    return best;
  }

  /** One pass: clamp to bounds, then push the circle out of every nearby blocking solid. */
  function pass(p, radius, feetY, headY) {
    let pushed = false;
    const loX = bounds.minX + radius, hiX = bounds.maxX - radius;
    const loZ = bounds.minZ + radius, hiZ = bounds.maxZ - radius;
    if (p.x < loX) { p.x = loX; pushed = true; } else if (p.x > hiX) { p.x = hiX; pushed = true; }
    if (p.z < loZ) { p.z = loZ; pushed = true; } else if (p.z > hiZ) { p.z = hiZ; pushed = true; }
    if (extras && border?.keep(p, radius)) pushed = true;

    const q = radius + WALL_OUT;
    const ids = query(p.x - q, p.z - q, p.x + q, p.z + q);
    for (let k = 0; k < candN; k++) {
      const s = solids[ids[k]];
      if (!blocks(s, feetY, headY)) continue;
      const r = radius + s.pad;
      if (p.x + r <= s.minX || p.x - r >= s.maxX || p.z + r <= s.minZ || p.z - r >= s.maxZ) continue;
      const inside = solidContains(s, p.x, p.z);
      closestOnSolid(s, p.x, p.z);
      if (!inside && hitC.d2 >= r * r) continue;
      const d = Math.sqrt(hitC.d2);
      const out = r + SKIN;
      if (d > 1e-9) {
        // Outside: back along the normal. Inside: out through the nearest edge and on by r.
        const k2 = (inside ? -out : out) / d;
        p.x = hitC.x + (p.x - hitC.x) * k2;
        p.z = hitC.z + (p.z - hitC.z) * k2;
      } else {
        // Exactly on an edge: take the side of the edge that is outside the solid.
        const len = Math.hypot(hitC.ex, hitC.ez) || 1;
        const nxn = -hitC.ez / len, nzn = hitC.ex / len;
        const cx = hitC.x, cz = hitC.z;
        const sign = solidContains(s, cx + nxn * 0.01, cz + nzn * 0.01) ? -1 : 1;
        p.x = cx + nxn * out * sign;
        p.z = cz + nzn * out * sign;
      }
      pushed = true;
    }
    return pushed;
  }

  /** Does a wall, a railing or anything else solid stand between two places? skip: a Set of names that do not count. */
  function between(x0, z0, x1, z1, feetY = 0, headY = DEFAULT_HEAD, skip = null) {
    const ids = query(Math.min(x0, x1) - WALL_OUT, Math.min(z0, z1) - WALL_OUT, Math.max(x0, x1) + WALL_OUT, Math.max(z0, z1) + WALL_OUT), dx = x1 - x0, dz = z1 - z0;
    for (let k = 0; k < candN; k++) {
      const s = solids[ids[k]];
      if (!blocks(s, feetY, headY) || skip?.has(s.name)) continue;
      if (s.open && s.pad > 0) { // a post or a trunk: as thick as it is
        const ring = s.rings[0], mx = (ring[0] + ring[2]) / 2, mz = (ring[1] + ring[3]) / 2, L2 = dx * dx + dz * dz;
        const t = L2 > 0 ? Math.min(1, Math.max(0, ((mx - x0) * dx + (mz - z0) * dz) / L2)) : 0;
        closestOnSolid(s, x0 + dx * t, z0 + dz * t);
        if (hitC.d2 < s.pad * s.pad) return true;
      }
      for (let r = 0; r < s.rings.length; r++) {
        const ring = s.rings[r], n = ring.length;
        for (let i = 0; i + (s.open ? 3 : 0) < n; i += 2) {
          const j = (i + 2) % n, ex = ring[j] - ring[i], ez = ring[j + 1] - ring[i + 1], d = dx * ez - dz * ex;
          if (d === 0) continue;
          const px = ring[i] - x0, pz = ring[i + 1] - z0, t = (px * ez - pz * ex) / d, u = (px * dz - pz * dx) / d;
          if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return true;
        }
      }
    }
    return false;
  }

  /** Is a circle at (x, z) inside the bounds and clear of every blocking solid? */
  function isFree(x, z, radius, feetY = 0, headY = DEFAULT_HEAD) {
    if (x < bounds.minX + radius || x > bounds.maxX - radius || z < bounds.minZ + radius || z > bounds.maxZ - radius) return false;
    if (extras && border && border.distance(x, z) < radius) return false;
    return isClear(x, z, radius, feetY, headY);
  }

  /** How high the highest of what blocks a circle at (x, z) reaches; -Infinity: nothing does; Infinity: one of `never(solid)` (src/leap.js). */
  function topOver(x, z, radius, feetY = 0, headY = DEFAULT_HEAD, never = null) {
    const q = radius + WALL_OUT, ids = query(x - q, z - q, x + q, z + q); let top = -Infinity;
    for (let k = 0; k < candN; k++) {
      const s = solids[ids[k]]; if (!blocks(s, feetY, headY)) continue;
      const r = radius + s.pad; if (x + r <= s.minX || x - r >= s.maxX || z + r <= s.minZ || z - r >= s.maxZ) continue;
      if (!solidContains(s, x, z)) { closestOnSolid(s, x, z); if (hitC.d2 >= r * r - 1e-9) continue; }
      if (never?.(s)) return Infinity;
      if (s.top > top) top = s.top;
    }
    return top;
  }

  /** Is a circle at (x, z) clear of every blocking solid (the bounds aside)? */
  function isClear(x, z, radius, feetY = 0, headY = DEFAULT_HEAD) {
    const q = radius + WALL_OUT;
    const ids = query(x - q, z - q, x + q, z + q);
    for (let k = 0; k < candN; k++) {
      const q = ids[k] * 4; if (x + radius <= box[q] || x - radius >= box[q + 1] || z + radius <= box[q + 2] || z - radius >= box[q + 3]) continue; // (first what costs nothing)
      const s = solids[ids[k]]; if (!blocks(s, feetY, headY)) continue;
      const r = radius + s.pad;
      if (solidContains(s, x, z)) return false;
      closestOnSolid(s, x, z);
      if (hitC.d2 < r * r - 1e-9) return false;
    }
    return true;
  }

  /**
   * How deep a box (the car the player drives: src/driving.js) stands in what blocks its way, m; 0 where it is clear.
   * h: its heading, hl and hw: half its length and width. The way out of the deepest is in `boxOut` afterwards, and where they touch:
   * the middle of that piece of wall inside the box (src/impact.js: a blow beside the middle turns the car).
   */
  const boxOut = { nx: 0, nz: 0, name: null, px: 0, pz: 0 };
  const flat = []; // the bounds and rings of the solids it has met, all of one kind: else V8 puts every number read on the heap
  function boxDepth(x, z, h, hl, hw, feetY = 0, headY = DEFAULT_HEAD, air = false) { // air: it flies (src/flying-car.js), over water too
    const q = Math.sqrt(hl * hl + hw * hw) + WALL_OUT, ids = query(x - q, z - q, x + q, z + q), sn = Math.sin(h), cs = Math.cos(h);
    let worst = 0, U0 = 0, V0 = 0, U1 = 0, V1 = 0, W = 0; // (the deepest: its ends in the frame of the box, and its padding)
    for (let k = 0; k < candN; k++) {
      const s = solids[ids[k]]; if (air && s.walkOnly) continue; const rings = air && s.whole && feetY > OPENING_TOP ? s.whole : s.rings;
      let F = flat[ids[k]]; if (!F || F.of !== rings) F = flat[ids[k]] = { of: rings, box: Float64Array.of(s.minX, s.minZ, s.maxX, s.maxZ, s.pad), rings: rings.map((ring) => Float64Array.from(ring)) };
      const B = F.box, pad = B[4], m = q + pad;
      if (x + m <= B[0] || x - m >= B[2] || z + m <= B[1] || z - m >= B[3] || !blocks(s, feetY, headY)) continue;
      for (let r = 0; r < F.rings.length; r++) {
        const ring = F.rings[r], n = ring.length;
        for (let i = s.open ? 2 : 0, j = s.open ? 0 : n - 2; i < n; j = i, i += 2) {
          // its two ends in the frame of the box: u along it, v to its right
          const ax = ring[j] - x, az = ring[j + 1] - z, bx = ring[i] - x, bz = ring[i + 1] - z;
          const u0 = -ax * sn - az * cs, v0 = ax * cs - az * sn, u1 = -bx * sn - bz * cs, v1 = bx * cs - bz * sn;
          const front = Math.min(u0, u1) - hl, back = -hl - Math.max(u0, u1), right = Math.min(v0, v1) - hw, left = -hw - Math.max(v0, v1);
          const su = Math.max(front, back), sv = Math.max(right, left);
          if (su >= pad || sv >= pad || (su > 0 && sv > 0 && su * su + sv * sv >= pad * pad)) continue;
          let best = su, nu = front > back ? -1 : 1, nv = 0;
          if (sv > best) { best = sv; nu = 0; nv = right > left ? -1 : 1; }
          const du = u1 - u0, dv = v1 - v0, L = Math.sqrt(du * du + dv * dv);
          if (L > 0.05) { // (a post has no direction)
            const pu = -dv / L, pv = du / L, d = u0 * pu + v0 * pv, sl = Math.abs(d) - Math.abs(pu) * hl - Math.abs(pv) * hw;
            if (sl >= pad) continue;
            if (sl > best) { best = sl; const t = d > 0 ? -1 : 1; nu = pu * t; nv = pv * t; }
          }
          if (pad - best > worst) { worst = pad - best; boxOut.nx = -nu * sn + nv * cs; boxOut.nz = -nu * cs - nv * sn; boxOut.name = s.name; U0 = u0; V0 = v0; U1 = u1; V1 = v1; W = pad; }
        }
      }
    }
    if (worst > 0) {
      let t0 = 0, t1 = 1; const du = U1 - U0, dv = V1 - V0, a = hl + W, b = hw + W;
      for (let e = 0; e < 4; e++) { const p = e < 2 ? (e ? du : -du) : e > 2 ? dv : -dv, r = e < 2 ? (e ? a - U0 : U0 + a) : e > 2 ? b - V0 : V0 + b; if (Math.abs(p) < 1e-9) continue; const t = r / p; if (p < 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t); }
      const t = Math.min(1, Math.max(0, (t0 + t1) / 2)), u = Math.min(hl, Math.max(-hl, U0 + du * t)), v = Math.min(hw, Math.max(-hw, V0 + dv * t)); boxOut.px = x - sn * u + cs * v; boxOut.pz = z - cs * u - sn * v;
    }
    return worst;
  }

  /**
   * What is built over and under a point in the air, for src/flying-car.js: out[0], the highest roof below y (a little above it still
   * counts), out[1], the lowest underside over y, and out[2], the height of the building the point is inside of (else -Infinity).
   */
  function spanAt(x, z, y, out, high = 1.4) {
    out[0] = out[2] = -Infinity; out[1] = Infinity;
    const ids = query(x - WALL_OUT, z - WALL_OUT, x + WALL_OUT, z + WALL_OUT);
    for (let k = 0; k < candN; k++) {
      const s = solids[ids[k]]; if (s.walkOnly || s.open || s.extra) continue;
      if (x + s.pad <= s.minX || x - s.pad >= s.maxX || z + s.pad <= s.minZ || z - s.pad >= s.maxZ) continue;
      const rings = s.whole && y > OPENING_TOP ? s.whole : s.rings;
      if (s.whole && rings !== s.whole && solidContains(s, x, z, s.whole) && !solidContains(s, x, z, rings)) { if (y + high < OPENING_TOP + 0.35) out[1] = Math.min(out[1], OPENING_TOP); } // (the storey over a passage)
      if (!solidContains(s, x, z, rings)) { closestOnSolid(s, x, z, rings); if (hitC.d2 >= s.pad * s.pad) continue; }
      if (y > s.top - 0.35) out[0] = Math.max(out[0], s.top); else if (s.base > 0.5 && y + high < s.base + 0.35) out[1] = Math.min(out[1], s.base); else out[2] = Math.max(out[2], s.top);
    }
    return out;
  }

  /** Nearest free spot to (x, z), searching outward in rings. Last resort (teleports, bad spawns). */
  function findFree(x, z, radius, feetY = 0, headY = DEFAULT_HEAD) {
    let cx = Math.min(bounds.maxX - radius, Math.max(bounds.minX + radius, x));
    let cz = Math.min(bounds.maxZ - radius, Math.max(bounds.minZ + radius, z));
    if (extras && border) { const p = { x: cx, z: cz }; border.keep(p, radius); cx = p.x; cz = p.z; }
    if (isFree(cx, cz, radius, feetY, headY)) return { x: cx, z: cz };
    for (let d = 0.5; d < 400; d += 0.5) {
      const n = Math.max(8, Math.ceil((2 * Math.PI * d) / 0.75));
      for (let i = 0; i < n; i++) {
        const a = (i / n) * 2 * Math.PI;
        const px = cx + Math.cos(a) * d, pz = cz + Math.sin(a) * d;
        if (isFree(px, pz, radius, feetY, headY)) return { x: px, z: pz };
      }
    }
    return { x: cx, z: cz };
  }

  const P = { x: 0, z: 0 };
  let border = null; // where the player's world ends (src/world-edge.js); only `forPlayer` heeds it

  /**
   * Push a circle out of all solids whose vertical span overlaps [feetY, headY], and keep it
   * inside the bounds. Sliding comes for free: only the part of a move that goes into a wall is
   * removed. `hit` says whether anything (a wall or the map edge) moved it.
   * Stateless, so it cannot know where the circle came from: callers that move more than ~radius
   * in one go should use move(), which sub-steps.
   */
  function resolve(x, z, radius, feetY = 0, headY = DEFAULT_HEAD) {
    P.x = x; P.z = z;
    let hit = false;
    let settled = false;
    for (let i = 0; i < MAX_ITERS; i++) {
      if (!pass(P, radius, feetY, headY)) { settled = true; break; }
      hit = true;
    }
    if (!settled) {
      // Wedged where two solids (or a solid and the map edge) leave less than a diameter: that
      // converges, slowly. Or dropped deep inside touching buildings, where pushes can ping-pong
      // between them. The map edge wins, and the result is never inside a solid or a drawn wall.
      P.x = Math.min(bounds.maxX - radius, Math.max(bounds.minX + radius, P.x));
      P.z = Math.min(bounds.maxZ - radius, Math.max(bounds.minZ + radius, P.z));
      if (extras) border?.keep(P, radius);
      if (!isFree(P.x, P.z, Math.min(radius, 0.05), feetY, headY)) {
        const f = findFree(P.x, P.z, radius, feetY, headY);
        P.x = f.x; P.z = f.z;
      }
    }
    return { x: P.x, z: P.z, hit, wedged: !settled };
  }

  /**
   * Move a circle from (x0, z0) toward (x1, z1) in steps of at most half a radius, resolving after
   * each, so a long frame (dt spike) cannot tunnel through a wall. Slides along what it meets.
   */
  function move(x0, z0, x1, z1, radius, feetY = 0, headY = DEFAULT_HEAD) {
    const dx = x1 - x0, dz = z1 - z0;
    const dist = Math.hypot(dx, dz);
    const maxStep = Math.max(0.02, radius * 0.5);
    const steps = Math.min(400, Math.max(1, Math.ceil(dist / maxStep)));
    let x = x0, z = z0, hit = false;
    for (let i = 0; i < steps; i++) {
      const r = resolve(x + dx / steps, z + dz / steps, radius, feetY, headY);
      x = r.x; z = r.z;
      if (r.hit) hit = true;
    }
    return { x, z, hit };
  }

  // ---- spawn (see SPAWN_LNGLAT) ------------------------------------------------------------------
  const spawn = { x: 0, z: 0, yaw: 0 };
  {
    const [sx, sz] = toWorld(SPAWN_LNGLAT[0], SPAWN_LNGLAT[1]);
    const [cx, cz] = toWorld(MARSH_CHAPEL_LNGLAT[0], MARSH_CHAPEL_LNGLAT[1]);
    let x = sx, z = sz;
    if (!isClear(x, z, 0.5)) { // the data changed under the constant: take the nearest open spot
      const f = findFree(x, z, 0.5);
      console.warn(`[collision] spawn ${SPAWN_LNGLAT} is not free, moved ${Math.hypot(f.x - x, f.z - z).toFixed(1)} m`);
      x = f.x; z = f.z;
    }
    spawn.x = x; spawn.z = z;
    spawn.yaw = Math.atan2(-(cx - x), -(cz - z));
  }

  /**
   * THREE.LineSegments of the collision outlines, for a debug toggle. Red / orange: blocks walking
   * (volume / footprint outline; the wall is WALL_OUT outside it). Magenta: wall segment read from
   * the glb. Blue: raised volume, walk under it. Cyan: river. Yellow: walls
   * added with addWalls(). Green: the bounds at the time of the
   * call. Needs three.js: loadCollision() passes it; under node pass opts.THREE.
   */
  function debugGroup() {
    const THREE = opts.THREE;
    if (!THREE) throw new Error('debugGroup() needs three.js: buildCollision(data, { THREE })');
    const pos = [], col = [];
    const seg = (ax, ay, az, bx, by, bz, c) => { pos.push(ax, ay, az, bx, by, bz); col.push(c[0], c[1], c[2], c[0], c[1], c[2]); };
    const COLORS = { volume: [1, 0.2, 0.2], footprint: [1, 0.6, 0.1], glb: [1, 0.2, 1], raised: [0.3, 0.5, 1], river: [0.1, 0.9, 0.9], wall: [1, 0.9, 0.1] };
    for (const s of solids) {
      const c = COLORS[s.base >= DEFAULT_HEAD ? 'raised' : s.kind] ?? COLORS.wall;
      const y0 = (Number.isFinite(s.base) ? Math.max(s.base, 0) : 0) + 0.15;
      const y1 = s.walkOnly ? y0 : Math.max(y0, Math.min(s.top, y0 + 2));
      for (const r of s.rings) {
        for (let i = s.open ? 2 : 0, j = s.open ? 0 : r.length - 2; i < r.length; j = i, i += 2) {
          seg(r[j], y0, r[j + 1], r[i], y0, r[i + 1], c);
          if (y1 > y0) {
            seg(r[j], y1, r[j + 1], r[i], y1, r[i + 1], c);
            seg(r[i], y0, r[i + 1], r[i], y1, r[i + 1], c);
          }
        }
      }
    }
    const g = [0.2, 1, 0.3];
    const { minX, maxX, minZ, maxZ } = bounds;
    seg(minX, 0.2, minZ, maxX, 0.2, minZ, g); seg(maxX, 0.2, minZ, maxX, 0.2, maxZ, g);
    seg(maxX, 0.2, maxZ, minX, 0.2, maxZ, g); seg(minX, 0.2, maxZ, minX, 0.2, minZ, g);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ vertexColors: true, depthTest: false, transparent: true, fog: false }));
    lines.name = 'collision-debug';
    lines.renderOrder = 999;
    lines.frustumCulled = false;
    return lines;
  }

  /**
   * Thin walls added after the build, e.g. src/transit.js's shelter windscreens and platform back
   * fences: [{ ax, az, bx, bz, base?, top, name? }] in world metres. They stop the player and are
   * not baked (they come from ground.json, not from the bake inputs). Returns how many were added.
   * w.pad: extra clearance round the segment (a post is a short segment with its radius as pad).
   * opts.extra: only the player is stopped (see `extras`).
   */
  function addWalls(walls, kind = 'wall', { extra = false } = {}) {
    let n = 0;
    for (const w of walls) {
      if (addSolid(Float64Array.of(w.ax, w.az, w.bx, w.bz), w.base ?? 0, w.top, null, w.name ?? null, kind, { open: true, pad: w.pad ?? 0, extra })) n++;
    }
    indexNew();
    stats.walls = (stats.walls ?? 0) + n;
    return n;
  }

  /**
   * Walls for something that is drawn and has no walls yet: every near-vertical face at body height
   * in `list` ([{ pos, idx|null }], world metres) that no solid covers, as for the buildings' glb.
   * minTop: leave out faces that end below this height. For the player only.
   */
  const addDrawn = (list, kind, name = kind, minTop = GLB_STEP_UP) => addWalls(drawnWalls(list, name, minTop), kind, { extra: true });
  /** The walls alone, as plain data for addWalls(..., { extra: true }): slow, so src/street-solids.js has them baked. */
  function drawnWalls(list, name, minTop = GLB_STEP_UP, least = GLB_MIN_LENGTH) { // least: m, narrower faces are left out
    extras = true;
    let segs;
    try { segs = glbWallSegments(aboveLand(list), coveredBy(0.12), minTop, false, least); } finally { extras = false; }
    return segs.map((g) => ({ ...g, base: Math.max(0, g.base), name }));
  }

  /** What src/player.js is given: the same world with the extras. (Written out: no allocation per call.) */
  const on = (v) => { extras = false; return v; };
  yield;
  const stepAt = stepHeights(treads);
  yield;
  // Where the player stands on a roof (src/flying-car.js set him down there) the building under his feet does not count:
  // fn(x, z, feetY) -> the height his feet are taken to be at.
  let perch = null; const feet = (x, z, y) => (perch !== null && y !== undefined ? perch(x, z, y) : y);
  const forPlayer = {
    stepAt,
    bounds, spawn, pointInSolid, roomAt,
    get border() { return border; },
    resolve(x, z, radius, feetY, headY) { extras = true; return on(resolve(x, z, radius, feet(x, z, feetY), headY)); },
    move(x0, z0, x1, z1, radius, feetY, headY) { extras = true; return on(move(x0, z0, x1, z1, radius, feet(x0, z0, feetY), headY)); },
    /** resolve() for who flies there. */ glide(x, z, radius, feetY, headY) { extras = aloft = true; const r = resolve(x, z, radius, feet(x, z, feetY), headY); extras = aloft = false; return r; },
    isFree(x, z, radius, feetY, headY) { extras = true; return on(isFree(x, z, radius, feet(x, z, feetY), headY)); },
    topOver(x, z, radius, feetY, headY, never) { extras = true; return on(topOver(x, z, radius, feet(x, z, feetY), headY, never)); },
    findFree(x, z, radius, feetY, headY) { extras = true; return on(findFree(x, z, radius, feet(x, z, feetY), headY)); },
    between(x0, z0, x1, z1, feetY, headY, skip) { extras = true; return on(between(x0, z0, x1, z1, feet(x0, z0, feetY), headY, skip)); },
    clearance(x, z, feetY, headY, reach) { extras = true; return on(clearance(x, z, feet(x, z, feetY), headY, reach)); },
    solidAt(x, z, feetY, headY) { extras = true; return on(solidAt(x, z, feet(x, z, feetY), headY)); },
    boxDepth(x, z, h, hl, hw, feetY, headY, air) { extras = true; const d = boxDepth(x, z, h, hl, hw, feet(x, z, feetY), headY, air); extras = false; return d; }, boxOut,
    spanAt, setPerch(fn) { perch = fn; },
  };

  return {
    resolve,
    bounds,
    addWalls,
    addDrawn,
    drawnWalls,
    forPlayer,
    /** main.js passes the ground's rectangle here; the player is clamped inside it. */
    setBounds(b) {
      bounds.minX = b.minX; bounds.maxX = b.maxX; bounds.minZ = b.minZ; bounds.maxZ = b.maxZ;
    },
    /** src/world-edge.js: the outline that keeps the player, and nobody else, in. */
    setBorder(edge) { border = edge; },
    spawn,
    stats,
    debugGroup,
    // helpers beyond the basic contract
    move,           // sub-stepped resolve along a segment: what the player uses
    between,        // is anything solid between two places
    flights: (flights ?? []).map(([x, z, nx, nz, w, y, foot]) => ({ x, z, nx, nz, w, y, foot })), // the steps before doors (tools/collision_steps.mjs): furniture and gardens leave them free
    stepAt, // (x, z) -> how high a building's step stands there, 0 beside them
    pointInSolid,   // (x, y, z) inside a drawn building
    roomAt,         // the same as a distance: the camera boom test
    solidAt,        // the solid whose outline holds (x, z), or null
    outlined,       // (x, z) inside a building's mapped outline: in its open bays too, which are no solid
    clearance,      // signed distance to the nearest blocking surface
    isFree,         // circle clear of everything and inside the bounds
    findFree,       // nearest free spot
    none: noneList, // the buildings counted in stats.none
    solids,
    hiding,
  };
}

// ------------------------------------------------------------------------------------------------
// Browser entry
// ------------------------------------------------------------------------------------------------

/**
 * Fetch the data files and build the collision world. The glb detail comes from the baked
 * segments (BAKED_SEGMENTS_PATH, ~220 kB), not from the 7 MB building glb.
 * @param {{ glb?: ArrayBuffer|Promise<ArrayBuffer> }} [given]  the bytes of the building glb, if the
 *   caller already has them: the segments are then derived from it here instead. Also the
 *   fallback when the baked file is missing or unreadable (the glb is then fetched: the same URL
 *   buildings.js loads).
 */
export async function loadCollision(given = {}) {
  const base = import.meta.env?.BASE_URL ?? '/';
  const get = async (path, kind = 'json') => {
    const res = await fetch(base + path);
    if (!res.ok) throw new Error(`collision: ${path} -> HTTP ${res.status}`);
    return res[kind]();
  };
  const optional = (promise, what) => Promise.resolve(promise).catch((err) => { console.warn(`[collision] ${what} unavailable:`, err); return null; });
  const detail = async () => {
    if (given.glb) return { glb: await given.glb };
    try {
      return { glbSegments: decodeGlbSegments(await get(BAKED_SEGMENTS_PATH, 'arrayBuffer')).segments };
    } catch (err) {
      console.warn('[collision] baked glb segments unavailable, reading the building glb instead (run npm run collision):', err);
      return { glb: await get(MODEL_PATH, 'arrayBuffer') };
    }
  };
  const [models, footprints, river, glbDetail, THREE] = await Promise.all([
    get('data/building-models.json'),
    get('data/building-footprints.json'),
    BLOCK_RIVER ? optional(get('data/river.json'), 'river') : null,
    USE_GLB_DETAIL ? optional(detail(), 'glb detail (stoops, bays, landmark extras)') : null,
    import('three'),
  ]);
  return inSteps(collisionSteps({ models, footprints, river, ...glbDetail }, { THREE }));
}

/** collision.addWalls() for a long list while the world loads: the same walls in the same order, some hundred at a time (src/baked.js). */
export async function addWallsSlowly(collision, walls, kind, o, n = 400) {
  let added = 0;
  for (let i = 0; i < walls.length; i += n) { added += collision.addWalls(walls.slice(i, i + n), kind, o); await breathe(); }
  return added;
}
