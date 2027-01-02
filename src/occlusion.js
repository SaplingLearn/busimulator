// Conservative occlusion for the static world: a small software depth buffer of building walls.
//
// Occluders are the walls of the building solids collision.js already builds from
// public/data/building-models.json (volumes) and building-footprints.json (outlines with the
// manifest height): the outlines the glb's walls are drawn 0.3 m outside of. Each outline is
// pulled OCC.inset inward (mitred, so neighbouring walls keep sharing their corners), and each
// edge becomes a vertical quad from below the ground (OCC.below) up to under the solid's top
// (footprints: OCC.topFootprint under the manifest height, which the generator matches within
// 1.5 m; volumes: the recorded top of the walls). So every occluder lies inside a drawn, opaque
// building or under the ground. Only walls, never roofs: enclosed courtyards are solid in the
// data but open from above. Landmarks with see-through parts (arcades, the chapel, the stadium,
// the garage deck) are left out.
//
// Two more things come from the bake (tools/collision_sheets.mjs, `collision.hiding`): which of these
// walls are not really drawn, or not up to their top, and long upright sheets inside whole rows of
// buildings. A row's walls leave a slit at every joint (each stands half a metre inside its outline)
// and far bay windows are narrower than a pixel here; one sheet closes a block.
// tools/test_occlusion.mjs follows sight lines to prove that nothing in sight is hidden.
//
// Each frame the camera-facing walls within OCC.range are rasterised into a W x H buffer with
// INNER coverage: a buffer pixel takes a wall (or a pair of neighbouring walls, so the seam
// between them is covered too) only if the pixel lies wholly inside it, and stores the FARTHEST
// depth the wall reaches over the pixel (as 1/depth). So a value d means "everything in this
// pixel beyond d is certainly hidden", whatever the real render resolution or sample positions.
// A pyramid keeping the farthest value of each 2x2 answers box tests in a few lookups: a box is
// hidden when its nearest corner is beyond the buffer over every pixel its projection touches.
// A box reaching behind the near plane is never hidden. Conservative throughout: a hidden chunk
// can never have been visible. tools/measure_culling.cjs --occlusion checks that by rendering
// with occlusion on and off and comparing the pictures pixel by pixel.

import * as THREE from 'three';
import { breathe } from './baked.js';
import { lean } from './lean.js';
import { landY } from './land.js';

const EDGE = 0.99; // of the buffer's half width
export const OCC = {
  // 80 pixels and 200 m drew some 80,000 triangles at Kenmore of pieces without a pixel in the picture;
  // 128 and 700 m leave out 36,000 of them
  width: 128,              // buffer width in pixels; height follows the camera's aspect
  rows: 72,                // and its height at 16 : 9
  range: 700,              // buildings farther than this (metres) are not drawn into the buffer
  minEdge: 0.6,            // outline edges shorter than this are skipped (leaves a gap: safe)
  minHeight: 3,            // solids lower than this are skipped
  inset: 0.5,              // outline pulled this far inward (the drawn wall is 0.3 m outward)
  topFootprint: 1.6,       // footprint solids: below the manifest height by this much
  topVolume: 0.2,          // volume solids: below the recorded top of the walls by this much
  baseRaised: 0.5,         // a raised volume (base > 0.5 m) starts this much above its base
  below: 20,               // walls standing on the ground reach this far below it: nothing under
                           // the ground can be seen (the ground writes depth at y = 0; the rail cut,
                           // the one opening, has no building in it), and from eye height a
                           // building 100 m away meets the ground inside the horizon's pixel row,
                           // so without this no far wall would ever cover that row
  hideAfter: 2,            // frames a chunk must test hidden in a row before it is hidden
  // The buffer is kept while the eye has moved less than this (m) since it was made: whatever a wall's outline, pulled in by
  // `inset`, hid from there the drawn wall still hides from here. It is made `wide` times as wide and high as the picture,
  // so that one may turn a little meanwhile. On foot it is made every third to sixth picture.
  still: 0.3, wide: 1.07,
  maxEye: 150,             // camera higher than this (m): walls seen from above hide little, skip
  // landmarks with see-through or open parts, never occluders
  skipLandmarks: ['arcade', 'chapel', 'garage', 'ballpark'],
};

/** The buildings one can see through somewhere: nothing is hidden behind them. models: building-models.json. */
export function seeThrough(models) {
  const skip = new Set();
  for (const c of models.campuses) for (const b of c.buildings) if (OCC.skipLandmarks.includes(b.landmark) || b.deck || b.clip || b.seating) skip.add(b.osm);
  return skip;
}

/** The walls of the building solids, pulled inward. Pure: the bake (tools/collision_sheets.mjs) looks which of them are drawn. */
export function outlinesOf(solids, skip) {
  // ---- occluder solids: inset outline (mitred, so neighbouring walls share corners) ------------
  const occ = []; // { solid: its number, x: Float64Array, z, nx, nz, ok: Uint8Array, n, y0, y1, minX, minZ, maxX, maxZ }
  for (let q = 0; q < solids.length; q++) {
    const s = solids[q];
    if (s.kind !== 'volume' && s.kind !== 'footprint') continue;
    if (s.open || s.walkOnly || skip.has(s.osm)) continue;
    const y0 = s.base > 0.5 ? s.base + OCC.baseRaised : -OCC.below;
    const y1 = s.top - (s.kind === 'footprint' ? OCC.topFootprint : OCC.topVolume);
    if (y1 - Math.max(0, y0) < OCC.minHeight) continue;
    const r = s.rings[0];
    // drop repeated points
    const px = [], pz = [];
    for (let i = 0; i < r.length; i += 2) {
      const k = px.length - 1;
      if (k >= 0 && Math.hypot(r[i] - px[k], r[i + 1] - pz[k]) < 0.05) continue;
      px.push(r[i]); pz.push(r[i + 1]);
    }
    if (px.length > 2 && Math.hypot(px[0] - px[px.length - 1], pz[0] - pz[px.length - 1]) < 0.05) { px.pop(); pz.pop(); }
    const n = px.length;
    if (n < 3) continue;
    let area = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += px[i] * pz[j] - px[j] * pz[i]; }
    const sign = area > 0 ? 1 : -1;
    const enx = new Float64Array(n), enz = new Float64Array(n), len = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, L = Math.hypot(px[j] - px[i], pz[j] - pz[i]);
      len[i] = L;
      enx[i] = ((pz[j] - pz[i]) / L) * sign; // outward normal of edge i
      enz[i] = (-(px[j] - px[i]) / L) * sign;
    }
    const x = new Float64Array(n), z = new Float64Array(n);
    let bad = false;
    for (let i = 0; i < n; i++) {
      const h = (i + n - 1) % n;
      const dot = enx[h] * enx[i] + enz[h] * enz[i];
      if (1 + dot < 0.1) { bad = true; break; } // hairpin: the mitre would leave the outline
      const k = OCC.inset / (1 + dot);
      x[i] = px[i] - (enx[h] + enx[i]) * k;
      z[i] = pz[i] - (enz[h] + enz[i]) * k;
    }
    if (bad) continue;
    const ok = new Uint8Array(n);
    for (let i = 0; i < n; i++) ok[i] = len[i] >= OCC.minEdge ? 1 : 0;
    occ.push({ solid: q, x, z, nx: enx, nz: enz, ok, n, y0, y1, minX: s.minX, minZ: s.minZ, maxX: s.maxX, maxZ: s.maxZ, box: Float64Array.of(s.minX, y0, s.minZ, s.maxX, y1, s.maxZ) });
  }
  return occ;
}

export async function createOccluders(ctx) {
  const solids = ctx.collision?.solids, hiding = ctx.collision?.hiding;
  if (!solids || !ctx.camera) return disabled();
  if (!hiding) { console.warn('[occlusion] no baked sheets (npm run collision), occlusion off'); return disabled(); }
  let skip;
  try {
    const base = import.meta.env?.BASE_URL ?? '/';
    skip = seeThrough(ctx.models ?? await (await fetch(base + 'data/building-models.json')).json());
  } catch (err) {
    console.warn('[occlusion] no building manifest, occlusion off:', err);
    return disabled();
  }
  await breathe();
  const occ = outlinesOf(solids, skip), bySolid = new Map(occ.map((o) => [o.solid, o]));
  for (const [solid, edge] of hiding.bare) { const o = bySolid.get(solid); if (o) o.ok[edge] = 0; }
  for (const [solid, top] of hiding.lower) { const o = bySolid.get(solid); if (o) o.box[4] = o.y1 = top; }
  await breathe();
  // sheets: { x: [a, b], z: [a, b], y0, y1, box }, see tools/collision_sheets.mjs
  const sheets = hiding.sheets.map(([ax, az, bx, bz, h]) => {
    const x = Float64Array.of(ax / 20, bx / 20), z = Float64Array.of(az / 20, bz / 20), y1 = h / 20;
    return { x, z, n: 2, y0: -OCC.below, y1, box: Float64Array.of(Math.min(x[0], x[1]), -OCC.below, Math.min(z[0], z[1]), Math.max(x[0], x[1]), y1, Math.max(z[0], z[1])) };
  });
  const wallCount = occ.reduce((a, o) => a + o.n, 0);

  // ---- buffer -----------------------------------------------------------------------------------
  const MAXW = 512, MAXH = 256;
  const levels = [];
  for (let w = MAXW, h = MAXH; ; w = Math.ceil(w / 2), h = Math.ceil(h / 2)) { levels.push({ d: new Float32Array(w * h) }); if (w === 1 && h === 1) break; }
  let W = 0, H = 0, nLevels = 0;
  const lw = new Int32Array(levels.length), lh = new Int32Array(levels.length);

  const V = new Float64Array(16), P = new Float64Array(16);
  // per-frame numbers live in typed arrays: no boxed doubles, no allocation in the frame loop
  const F = new Float64Array(4); // camera x y z, near plane
  const D = new Float64Array(16); // world -> depth, buffer column, buffer row (these two times w), w: a row of four each
  const I = new Int32Array(4);   // rowRange result lo, hi; excluded-vertex count
  const msBox = new Float64Array(1);
  const stats = { walls: 0, get ms() { return msBox[0]; } };
  const M0 = new Float64Array(16), P0 = new Float64Array(16), whole = new THREE.Frustum(), wideView = new THREE.Matrix4(), viewOf = new THREE.Matrix4(); // what the buffer was made with
  let epoch = 0, madeFor = -1; // (another preset draws other walls into it)
  let empty = true; // nothing drawn into the buffer this frame

  // two projected-quad slots (the current wall and the next one), fixed size
  const slot = [0, 1].map(() => ({
    n: 0, sx: new Float64Array(8), sy: new Float64Array(8),
    m: new Float64Array(8), // 1/depth = m0 x + m1 y + m2; orientation m3; bounds minX maxX minY maxY
    ea: new Float64Array(8), eb: new Float64Array(8), ec: new Float64Array(8), // e = ea x + eb y + ec > 0 inside
  }));
  const vx = new Float64Array(4), vy = new Float64Array(4), vz = new Float64Array(4);
  const cx = new Float64Array(8), cy = new Float64Array(8), cz = new Float64Array(8), sw = new Float64Array(8);
  const R1l = new Int32Array(MAXH + 1), R1h = new Int32Array(MAXH + 1), R2l = new Int32Array(MAXH + 1), R2h = new Int32Array(MAXH + 1);

  // corner `i` of the view-space quad from point k of solid o's outline at height y0 or y1 (passed
  // as arrays and indices, not as numbers: a double argument to a call that is not inlined would
  // be boxed on the heap every time)
  function toViewAt(o, k, top, i) {
    const x = o.x[k], y = top ? o.y1 : o.y0, z = o.z[k];
    vx[i] = V[0] * x + V[4] * y + V[8] * z + V[12];
    vy[i] = V[1] * x + V[5] * y + V[9] * z + V[13];
    vz[i] = -(V[2] * x + V[6] * y + V[10] * z + V[14]); // depth, positive in front
  }

  /** Project the view-space quad (vx, vy, vz) into slot s: near-clipped polygon in buffer pixels
   *  and the affine 1/depth over the screen. Returns false when nothing is left. */
  function project(s) {
    let n = 0;
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) & 3;
      const di = vz[i] - F[3], dj = vz[j] - F[3];
      if (di >= 0) { cx[n] = vx[i]; cy[n] = vy[i]; cz[n] = vz[i]; n++; }
      if ((di >= 0) !== (dj >= 0)) {
        const t = di / (di - dj);
        cx[n] = vx[i] + (vx[j] - vx[i]) * t; cy[n] = vy[i] + (vy[j] - vy[i]) * t; cz[n] = F[3]; n++;
      }
    }
    s.n = 0;
    if (n < 3) return false;
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    const sx = s.sx, sy = s.sy;
    for (let i = 0; i < n; i++) {
      const X = P[0] * cx[i] + P[4] * cy[i] - P[8] * cz[i] + P[12];
      const Y = P[1] * cx[i] + P[5] * cy[i] - P[9] * cz[i] + P[13];
      const w = P[3] * cx[i] + P[7] * cy[i] - P[11] * cz[i] + P[15];
      sx[i] = (X / w * 0.5 + 0.5) * W;
      sy[i] = (0.5 - Y / w * 0.5) * H;
      sw[i] = 1 / cz[i];
      if (sx[i] < minX) minX = sx[i];
      if (sx[i] > maxX) maxX = sx[i];
      if (sy[i] < minY) minY = sy[i];
      if (sy[i] > maxY) maxY = sy[i];
    }
    let best = 0, ib = 1;
    for (let k = 1; k + 1 < n; k++) {
      const a2 = Math.abs((sx[k] - sx[0]) * (sy[k + 1] - sy[0]) - (sx[k + 1] - sx[0]) * (sy[k] - sy[0]));
      if (a2 > best) { best = a2; ib = k; }
    }
    if (best < 1e-6) return false;
    const ic = ib + 1;
    const det = (sx[ib] - sx[0]) * (sy[ic] - sy[0]) - (sx[ic] - sx[0]) * (sy[ib] - sy[0]);
    s.m[0] = ((sw[ib] - sw[0]) * (sy[ic] - sy[0]) - (sw[ic] - sw[0]) * (sy[ib] - sy[0])) / det;
    s.m[1] = ((sx[ib] - sx[0]) * (sw[ic] - sw[0]) - (sx[ic] - sx[0]) * (sw[ib] - sw[0])) / det;
    s.m[2] = sw[0] - s.m[0] * sx[0] - s.m[1] * sy[0];
    let area = 0;
    for (let i = 0; i < n; i++) { const j = (i + 1) % n; area += sx[i] * sy[j] - sx[j] * sy[i]; }
    s.m[3] = area > 0 ? 1 : -1;
    for (let i = 0; i < n; i++) {
      const j = i + 1 === n ? 0 : i + 1;
      const ex = sx[j] - sx[i], ey = sy[j] - sy[i];
      // (ex * (y - sy[i]) - ey * (x - sx[i])) * o, minus a margin so rounding never claims a corner
      s.ea[i] = -ey * s.m[3];
      s.eb[i] = ex * s.m[3];
      s.ec[i] = (ey * sx[i] - ex * sy[i]) * s.m[3] - 1e-4 * (Math.abs(ex) + Math.abs(ey) + 1);
    }
    s.n = n; s.m[4] = minX; s.m[5] = maxX; s.m[6] = minY; s.m[7] = maxY;
    return true;
  }

  // the pixels of row y whose closed square holds a vertex of slot s, appended to exX
  const exX = new Int32Array(64); // count in I[2]
  function rowVertices(s, y) {
    for (let i = 0; i < s.n; i++) {
      const vy = s.sy[i];
      if (vy < y - 1e-3 || vy > y + 1 + 1e-3) continue;
      const vx = s.sx[i];
      const x0 = Math.floor(vx - 1e-3), x1 = Math.floor(vx + 1e-3);
      for (let x = x0; x <= x1 && I[2] < 64; x++) exX[I[2]++] = x;
    }
  }
  function excluded(x) {
    for (let i = 0, n = I[2]; i < n; i++) if (exX[i] === x) return true;
    return false;
  }

  /**
   * Draw a wall (slot a), or two neighbouring walls that share a vertical edge (a and b), into the
   * buffer. A pixel takes them only if it lies wholly inside their union: each corner inside one
   * of the two, and no vertex of either inside the pixel (two convex quads sharing a full edge
   * make a simple polygon whose only bends are those vertices, so a straight boundary can't cross
   * the pixel then). Its value is the farthest depth either plane reaches over the pixel.
   */
  function draw(a, b) {
    const two = b !== null && b.n > 0;
    const minY = two ? Math.min(a.m[6], b.m[6]) : a.m[6], maxY = two ? Math.max(a.m[7], b.m[7]) : a.m[7];
    const py0 = Math.max(0, Math.ceil(minY)), py1 = Math.min(H, Math.floor(maxY));
    if (py1 - py0 < 1) return;
    // per corner row: the corners inside the union, as up to two integer ranges
    for (let y = py0; y <= py1; y++) {
      rowRange(a, y);
      let l1 = I[0], h1 = I[1], l2 = 1, h2 = 0;
      if (two) {
        rowRange(b, y);
        const rlo = I[0], rhi = I[1];
        if (rlo <= rhi) {
          if (l1 > h1) { l1 = rlo; h1 = rhi; }
          else if (rlo <= h1 + 1 && l1 <= rhi + 1) { l1 = Math.min(l1, rlo); h1 = Math.max(h1, rhi); }
          else { l2 = rlo; h2 = rhi; }
        }
      }
      const k = y - py0;
      R1l[k] = l1; R1h[k] = h1; R2l[k] = l2; R2h[k] = h2;
    }
    const d = levels[0].d;
    // the corner of a pixel where each plane's 1/depth is smallest (it is affine)
    const aox = a.m[0] < 0 ? 1 : 0, aoy = a.m[1] < 0 ? 1 : 0;
    const box = two && b.m[0] < 0 ? 1 : 0, boy = two && b.m[1] < 0 ? 1 : 0;
    const a0 = a.m[0], a1 = a.m[1], a2 = a.m[2], b0 = two ? b.m[0] : 0, b1 = two ? b.m[1] : 0, b2 = two ? b.m[2] : 0, parts = two ? 4 : 1;
    for (let y = py0; y < py1; y++) {
      const k = y - py0;
      // pixels of this row that hold a vertex of either polygon: never taken
      I[2] = 0;
      rowVertices(a, y);
      if (two) rowVertices(b, y);
      const ay = a1 * (y + aoy), by = b1 * (y + boy), row = y * W, holds = I[2] > 0;
      for (let c = 0; c < parts; c++) {
        // pixel columns x with [x, x+1] inside a range of corner row y and one of row y + 1
        const lo = Math.max(c & 1 ? R2l[k] : R1l[k], c & 2 ? R2l[k + 1] : R1l[k + 1]);
        const hi = Math.min(c & 1 ? R2h[k] : R1h[k], c & 2 ? R2h[k + 1] : R1h[k + 1]) - 1;
        for (let x = Math.max(0, lo); x <= hi && x < W; x++) {
          let m = a2 + a0 * (x + aox) + ay;
          if (two) { const mb = b2 + b0 * (x + box) + by; if (mb < m) m = mb; }
          // stored as 1 / (farthest depth), a hair smaller so float rounding stays on the safe side
          const v = m * 0.999, p = row + x;
          if (v > d[p] && !(holds && excluded(x))) d[p] = v; // (never below 0, what an empty pixel holds)
        }
      }
    }
  }

  // the integer x of the corners of row y inside slot s: [I[0], I[1]] (empty when I[0] > I[1])
  function rowRange(s, y) {
    let lo = -Infinity, hi = Infinity;
    const ea = s.ea, eb = s.eb, ec = s.ec;
    for (let i = 0, n = s.n; i < n; i++) {
      const r = eb[i] * y + ec[i]; // need ea * x + r >= 0
      if (ea[i] > 1e-12) { const t = -r / ea[i]; if (t > lo) lo = t; }
      else if (ea[i] < -1e-12) { const t = -r / ea[i]; if (t < hi) hi = t; }
      else if (r < 0) { I[0] = 1; I[1] = 0; return; }
    }
    I[0] = Math.max(0, Math.ceil(lo));
    I[1] = Math.min(W, Math.floor(hi));
  }

  // does edge i of solid o face the camera (both ends strictly in front of its plane)?
  function facing(o, i) {
    if (!o.ok[i]) return false;
    const j = i + 1 === o.n ? 0 : i + 1;
    return (F[0] - o.x[i]) * o.nx[i] + (F[2] - o.z[i]) * o.nz[i] > 0.05 &&
           (F[0] - o.x[j]) * o.nx[i] + (F[2] - o.z[j]) * o.nz[i] > 0.05;
  }

  // project the wall on edge i of solid o into slot s
  function proj(o, i, s) {
    const j = i + 1 === o.n ? 0 : i + 1;
    toViewAt(o, i, false, 0); toViewAt(o, j, false, 1);
    toViewAt(o, j, true, 2); toViewAt(o, i, true, 3);
    return project(s);
  }

  // the camera frustum's planes (n . p + d >= 0 inside), copied each update
  const FP = new Float64Array(24);
  function outsideFrustum(b, q) {
    for (let i = 0; i < 24; i += 4) {
      const nx = FP[i], ny = FP[i + 1], nz = FP[i + 2];
      // the box corner farthest along the plane normal
      const x = nx > 0 ? b[q + 3] : b[q], y = ny > 0 ? b[q + 4] : b[q + 1], z = nz > 0 ? b[q + 5] : b[q + 2];
      if (nx * x + ny * y + nz * z + FP[i + 3] < 0) return true;
    }
    return false;
  }

  /** Too far off to rise a pixel row above the horizon: it would hide nothing. */
  const low = (top, d2) => { const h = (top - F[1]) * P[5] * H * 0.5; return h > 0 && h * h < d2; };

  /** Does the buffer of an earlier picture say it for this one as well? */
  function serves(camera) {
    if (epoch === 0 || madeFor !== lean.set) return false;
    const m = camera.matrixWorld.elements, p = camera.projectionMatrix.elements;
    for (let i = 0; i < 16; i++) if (p[i] !== P0[i]) return false;
    const dx = m[12] - M0[12], dy = m[13] - M0[13], dz = m[14] - M0[14];
    if (dx * dx + dy * dy + dz * dz > OCC.still * OCC.still || p[15] !== 0) return false;
    for (let k = 0; k < 4; k++) { // the corners of the picture, as directions: inside what the buffer covers?
      const x = ((k & 1 ? 1 : -1) + p[8]) / p[0], y = ((k & 2 ? 1 : -1) + p[9]) / p[5];
      const wx = m[0] * x + m[4] * y - m[8], wy = m[1] * x + m[5] * y - m[9], wz = m[2] * x + m[6] * y - m[10];
      const vx = V[0] * wx + V[4] * wy + V[8] * wz, vy = V[1] * wx + V[5] * wy + V[9] * wz, w = -(V[2] * wx + V[6] * wy + V[10] * wz);
      if (!(w > 0) || Math.abs(P[0] * vx - P[8] * w) > w * EDGE || Math.abs(P[5] * vy - P[9] * w) > w * EDGE) return false;
    }
    return true;
  }

  function update(camera) {
    const t0 = performance.now();
    if (serves(camera)) { msBox[0] = performance.now() - t0; return; }
    epoch++; madeFor = lean.set;
    for (let i = 0; i < 16; i++) { M0[i] = camera.matrixWorld.elements[i]; P0[i] = camera.projectionMatrix.elements[i]; }
    wideView.fromArray(P0); for (let i = 0; i < 16; i += 4) { wideView.elements[i] /= OCC.wide; wideView.elements[i + 1] /= OCC.wide; }
    for (let i = 0; i < 16; i++) P[i] = wideView.elements[i];
    whole.setFromProjectionMatrix(wideView.multiply(viewOf.fromArray(camera.matrixWorldInverse.elements)));
    for (let i = 0; i < 6; i++) {
      const pl = whole.planes[i];
      FP[i * 4] = pl.normal.x; FP[i * 4 + 1] = pl.normal.y; FP[i * 4 + 2] = pl.normal.z; FP[i * 4 + 3] = pl.constant;
    }
    const ve = camera.matrixWorldInverse.elements;
    for (let i = 0; i < 16; i++) V[i] = ve[i];
    F[3] = Math.max(camera.near, 0.05);
    const me = camera.matrixWorld.elements;
    F[0] = me[12]; F[1] = me[13]; F[2] = me[14];
    W = Math.min(MAXW, lean.hideWidth || OCC.width);
    H = Math.max(8, Math.min(MAXH, Math.round(OCC.rows * W / OCC.width * 16 / 9 / (camera.aspect || 1))));
    nLevels = 0;
    for (let w = W, h = H; ; w = Math.ceil(w / 2), h = Math.ceil(h / 2)) {
      lw[nLevels] = w; lh[nLevels] = h; nLevels++;
      if ((w === 1 && h === 1) || nLevels === levels.length) break;
    }
    for (let k = 0; k < 4; k++) {
      const x = V[k * 4], y = V[k * 4 + 1], z = V[k * 4 + 2], e = k === 3 ? 1 : 0, w = P[3] * x + P[7] * y + P[11] * z + P[15] * e;
      D[k] = -z;
      D[4 + k] = ((P[0] * x + P[4] * y + P[8] * z + P[12] * e) * 0.5 + 0.5 * w) * W;
      D[8 + k] = (0.5 * w - (P[1] * x + P[5] * y + P[9] * z + P[13] * e) * 0.5) * H;
      D[12 + k] = w;
    }
    levels[0].d.fill(0, 0, W * H); // 1 / farthest depth; 0 = nothing hides anything
    stats.walls = 0;
    const R2 = (lean.hideRange || OCC.range) ** 2;

    // a camera at or under the ground could see the walls' underground part: no occluders then;
    // nor from high above, where walls hide little and the buffer would cost for nothing
    const foot = landY(F[0], F[2]) + 0.3;
    for (let si = F[1] < foot || F[1] > OCC.maxEye ? occ.length : 0; si < occ.length; si++) {
      const o = occ[si];
      // range (to the outline's box) and not a building the camera is in or right next to
      const dx = Math.max(o.minX - F[0], 0, F[0] - o.maxX), dz = Math.max(o.minZ - F[2], 0, F[2] - o.maxZ);
      if (dx * dx + dz * dz > R2 || low(o.y1, dx * dx + dz * dz) || outsideFrustum(o.box, 0)) continue;
      if (dx < 1 && dz < 1 && F[1] > o.y0 - 2 && F[1] < o.y1 + 2) continue;
      const n = o.n;
      // walk the ring once; slot `cur` holds edge i, `nxt` edge i+1, reused for the next step
      let cur = slot[0], nxt = slot[1];
      let curOk = false, first = -1;
      // start the walk on an edge that does not face the camera if there is one, so pairs
      // never wrap past the start
      for (let i = 0; i < n; i++) if (!facing(o, i)) { first = i; break; }
      if (first < 0) first = 0;
      curOk = facing(o, first) && proj(o, first, cur);
      for (let step = 1; step <= n; step++) {
        const i = (first + step) % n;
        const nOk = step < n && facing(o, i) && proj(o, i, nxt);
        if (curOk) {
          draw(cur, nOk ? nxt : null);
          stats.walls++;
        }
        const t = cur; cur = nxt; nxt = t;
        curOk = nOk;
      }
    }

    // the sheets inside the rows: from below their top one can only look at them through a wall
    for (let si = F[1] < foot ? sheets.length : 0; si < sheets.length; si++) {
      const o = sheets[si], b = o.box;
      if (F[1] > o.y1) continue;
      const dx = Math.max(b[0] - F[0], 0, F[0] - b[3]), dz = Math.max(b[2] - F[2], 0, F[2] - b[5]);
      if (dx * dx + dz * dz > R2 || dx + dz < 1 || low(o.y1, dx * dx + dz * dz) || outsideFrustum(b, 0)) continue;
      if (proj(o, 0, slot[0])) { draw(slot[0], null); stats.walls++; }
    }

    // pyramid: each cell keeps the smallest 1/depth (the farthest bound) of its four
    for (let l = 1; l < nLevels; l++) {
      const src = levels[l - 1].d, dst = levels[l].d, sw2 = lw[l - 1], sh2 = lh[l - 1], w = lw[l], h = lh[l];
      for (let y = 0; y < h; y++) {
        const y0 = y * 2, y1 = Math.min(sh2 - 1, y0 + 1);
        for (let x = 0; x < w; x++) {
          const x0 = x * 2, x1 = Math.min(sw2 - 1, x0 + 1);
          let m = src[y0 * sw2 + x0];
          const a = src[y0 * sw2 + x1], b = src[y1 * sw2 + x0], c = src[y1 * sw2 + x1];
          if (a < m) m = a;
          if (b < m) m = b;
          if (c < m) m = c;
          dst[y * w + x] = m;
        }
      }
    }
    empty = stats.walls === 0;
    msBox[0] = performance.now() - t0;
  }

  /** Box in world space (6 floats at bx[o]): certainly hidden behind the occluders? */
  function boxHidden(bx, o) {
    return rectHidden(bx, o);
  }

  /** count boxes (6 floats each from sub[o]; empty ones have min > max): each one either
   *  outside the camera frustum or hidden? witness[s]: the one that was in sight the last time, asked about first. */
  function boxesHidden(sub, o, count, witness, s) {
    for (let k = 0; k < count; k++) {
      const q = o + k * 6;
      if (sub[q] > sub[q + 3]) continue;
      if (outsideFrustum(sub, q)) continue;
      if (!rectHidden(sub, q)) { witness[s] = k; return false; }
    }
    return true;
  }

  /** Is that one still in sight? Then neither the whole nor all the others need be looked at. */
  function inSight(sub, q) {
    return sub[q] <= sub[q + 3] && !outsideFrustum(sub, q) && !rectHidden(sub, q);
  }

  // box: 6 numbers at b[o] (min x y z, max x y z)
  function rectHidden(b, o) {
    if (W === 0 || empty) return false;
    const x0 = b[o], y0 = b[o + 1], z0 = b[o + 2], x1 = b[o + 3], y1 = b[o + 4], z1 = b[o + 5];
    // the nearest corner: the least depth along each axis (it is a sum of the three)
    const zx0 = D[0] * x0, zx1 = D[0] * x1, zy0 = D[1] * y0, zy1 = D[1] * y1, zz0 = D[2] * z0, zz1 = D[2] * z1;
    const zmin = (zx0 < zx1 ? zx0 : zx1) + (zy0 < zy1 ? zy0 : zy1) + (zz0 < zz1 ? zz0 : zz1) + D[3];
    if (zmin < F[3]) return false; // reaches the camera: never hidden
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (let i = 0; i < 8; i++) {
      const x = i & 1 ? x1 : x0, y = i & 2 ? y1 : y0, z = i & 4 ? z1 : z0;
      const w = 1 / (D[12] * x + D[13] * y + D[14] * z + D[15]);
      const px = (D[4] * x + D[5] * y + D[6] * z + D[7]) * w, py = (D[8] * x + D[9] * y + D[10] * z + D[11]) * w;
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    if (lean.loose > 0 && zmin > lean.looseFrom) { // a sliver of it at most would show
      const e = lean.loose, mx = (minX + maxX) / 2, my = (minY + maxY) / 2;
      minX = Math.min(minX + e, mx); maxX = Math.max(maxX - e, mx); minY = Math.min(minY + e, my); maxY = Math.max(maxY - e, my);
    }
    // pixels the projected box can touch, clamped to the buffer
    let ax = Math.floor(minX), bxp = Math.floor(maxX), ay = Math.floor(minY), byp = Math.floor(maxY);
    if (bxp < 0 || byp < 0 || ax >= W || ay >= H) return false; // off screen: frustum's business
    if (ax < 0) ax = 0;
    if (ay < 0) ay = 0;
    if (bxp > W - 1) bxp = W - 1;
    if (byp > H - 1) byp = H - 1;
    // pick a pyramid level where the rect is at most ~4 cells across
    let l = 0;
    while (l + 1 < nLevels && ((bxp >> l) - (ax >> l) > 3 || (byp >> l) - (ay >> l) > 3)) l++;
    const d = levels[l].d, w = lw[l], iz = 1 / zmin;
    for (let y = ay >> l; y <= byp >> l; y++) {
      for (let x = ax >> l; x <= bxp >> l; x++) {
        if (!(d[y * w + x] > iz)) return false;
      }
    }
    return true;
  }

  const sphereBox = new Float64Array(6);
  function sphereHidden(x, y, z, r) {
    sphereBox[0] = x - r; sphereBox[1] = y - r; sphereBox[2] = z - r;
    sphereBox[3] = x + r; sphereBox[4] = y + r; sphereBox[5] = z + r;
    return rectHidden(sphereBox, 0);
  }

  return {
    enabled: wallCount > 0,
    sheetCount: sheets.length,
    params: OCC,
    wallCount,
    solidCount: occ.length,
    update,
    /** Another number: another buffer. What was said of a box holds until then. */
    get epoch() { return epoch; },
    boxHidden,
    boxesHidden,
    inSight,
    sphereHidden,
    stats,
    /** for debugging: why a box is not hidden: [rect x0 y0 x1 y1, zmin, worst buffer value] */
    explain(x0, y0, z0, x1, y1, z1) {
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, zmin = Infinity;
      for (let i = 0; i < 8; i++) {
        const x = i & 1 ? x1 : x0, y = i & 2 ? y1 : y0, z = i & 4 ? z1 : z0;
        const ex = V[0] * x + V[4] * y + V[8] * z + V[12], ey = V[1] * x + V[5] * y + V[9] * z + V[13];
        const dz = -(V[2] * x + V[6] * y + V[10] * z + V[14]);
        if (dz < F[3]) return ['near'];
        const X = P[0] * ex + P[4] * ey - P[8] * dz + P[12], Y = P[1] * ex + P[5] * ey - P[9] * dz + P[13], w = P[3] * ex + P[7] * ey - P[11] * dz + P[15];
        const px = (X / w * 0.5 + 0.5) * W, py = (0.5 - Y / w * 0.5) * H;
        minX = Math.min(minX, px); maxX = Math.max(maxX, px); minY = Math.min(minY, py); maxY = Math.max(maxY, py); zmin = Math.min(zmin, dz);
      }
      let worst = 0;
      const d = levels[0].d;
      for (let y = Math.max(0, Math.floor(minY)); y <= Math.min(H - 1, Math.floor(maxY)); y++)
        for (let x = Math.max(0, Math.floor(minX)); x <= Math.min(W - 1, Math.floor(maxX)); x++) worst = Math.max(worst, 1 / d[y * W + x]);
      return [minX, minY, maxX, maxY, zmin, worst];
    },
    /** for debugging: the level-0 buffer (1 / farthest depth, 0 = empty) and its size */
    buffer: () => ({ w: W, h: H, d: levels[0].d, wide: OCC.wide }),
  };
}

function disabled() {
  return { enabled: false, wallCount: 0, update() {}, boxHidden() { return false; }, boxesHidden() { return false; }, inSight() { return true; }, sphereHidden() { return false; }, stats: { walls: 0, ms: 0 }, buffer: () => null };
}
