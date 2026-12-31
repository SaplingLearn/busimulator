// The step between road and sidewalk as real geometry: granite kerb faces and tops, kerb ramps with
// their warning panels, driveway aprons, cycle track ramps, street ends, the raised crossing. Everything comes from the lists of
// src/surface.js, so what is drawn is what surfaceY answers.
//
//   streetKerbs(async () => ({ surface, roadnet })) -> batch      baked (src/baked.js), part of the first picture
//
// One ChunkedBatch (one draw call), Lambert, front faces only, drawn after the openings of
// src/ground.js and the railway's (renderOrder -8.4; see the list at the top of ground.js). The joints
// between the stones, their grain and the domes of the warning panels are worked out in the shader
// (KERB_GLSL in src/street-surface.js) from `aStreet` = (metres along, metres across, kind); they fade out before they are a pixel wide.
//
// Sizes: refs in src/surface.js. Kerb stones 0.15 m wide (Boston item 508.1, 6 in x 24 in), 1.8 to
// 2.4 m long (ESTIMATE); warning panel 0.61 m deep and as wide as the ramp, yellow
// by the city's standard (brick red only in historic districts), domes 60 mm apart.

import * as THREE from 'three';
import { bakedBatch, cellIndex, cellKey, keyCell } from './chunks.js';
import { ROAD_Y, KERB_WIDTH, RAIL_BED_Y } from './surface.js';
import { lookUniforms } from './look.js';
import { sinkPoly } from './land.js';
import { KERB_GLSL, KERB_PARS, RELIEF_GLSL } from './street-surface.js';
import { trackRuns } from './ground-paving.js';
import { onBrick } from './questrom-walks.js';
import { snowy } from './snow.js';

export const STREET_COLORS = {
  granite: 0xbcbdbb,
  graniteFace: 0xb2b3b1,
  concrete: 0xcbc6bb,     // ramps: a shade greyer than the sidewalk's 0xd6d1c6, poured later
  apron: 0xc2bdb3, walkBrick: 0x8f6357,
  tactile: 0xe0a62a,      // the city's yellow (Roadway Design Standards 2026, sheet R.5; docs/streets/markings_covers.md), a little weathered
 
  track: 0x4a4c51,        // MARKING_COLORS.trackAsphalt
  trackBrick: 0x9b5b49,   // ... .trackBrick
  asphalt: 0x838489,      // PALETTE.road: the slopes of the raised crossing
  table: 0xa2573f,        // its top: brick, as the other brick crossings
};
/** Metres to a cell's box: beyond these the faces are a pixel high, and the flat pieces less. */
export const STREETS_LOD = { face: 450, flat: 160 };
const KIND = { plain: 0, granite: 1, domes: 2, concrete: 3, brick: 4 };
const TOP_Y = 0.004;      // the flat top above the plane y = 0 it is tested against
const FOOT = 0.03;        // faces reach this far under the road
const BED_FOOT = 0.06;
const STRAIGHT = 0.012;   // m: points of a kerb line nearer than this to a chord are left out

class Mesh3 {
  constructor() { this.cells = new Map(); this.c = new THREE.Color(); this.colors = new Map(); this.triangles = 0; }
  rgb(hex) { let c = this.colors.get(hex); if (!c) { this.c.setHex(hex); this.colors.set(hex, (c = [this.c.r, this.c.g, this.c.b])); } return c; }
  /** A flat convex polygon p: [[x, y, z], ...], uv: [[along, across], ...], seen from the side n points to. */
  poly(p, n, hex, kind, uv) {
    const whole = p.map((v, i) => [v[0], v[1], v[2], uv ? uv[i][0] : 0, uv ? uv[i][1] : 0]);
    for (const q of sinkPoly(whole)) this.piece(q, n, hex, kind, q.map((v) => [v[3], v[4]])); // on the low ground in its place (src/land.js)
  }
  piece(p, n, hex, kind, uv) {
    let cx = 0, cz = 0; for (const v of p) { cx += v[0] / p.length; cz += v[2] / p.length; }
    const key = cellKey(cellIndex(cx), cellIndex(cz));
    let g = this.cells.get(key); if (!g) this.cells.set(key, (g = { pos: [], nor: [], col: [], st: [], idx: [] }));
    const base = g.pos.length / 3, c = this.rgb(hex);
    p.forEach((v, i) => { g.pos.push(v[0], v[1], v[2]); g.nor.push(n[0], n[1], n[2]); g.col.push(c[0], c[1], c[2]); g.st.push(uv ? uv[i][0] : 0, uv ? uv[i][1] : 0, kind); });
    // counter-clockwise seen from n
    const a = p[0], b = p[1], d = p[p.length - 1], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    const flip = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0;
    for (let k = 1; k + 1 < p.length; k++) { if (flip) g.idx.push(base, base + k + 1, base + k); else g.idx.push(base, base + k, base + k + 1); this.triangles++; }
  }
  parts(kind, far) {
    return [...this.cells.keys()].sort((a, b) => a - b).map((key) => {
      const c = this.cells.get(key), g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(c.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(c.nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(c.col, 3));
      g.setAttribute('aStreet', new THREE.Float32BufferAttribute(c.st, 3));
      g.setIndex(c.pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(c.idx, 1) : new THREE.Uint16BufferAttribute(c.idx, 1));
      return { geometry: g, kind, far, cell: keyCell(key) };
    });
  }
}

/** The cycle tracks as convex pieces [x, z, ...], as wide as their asphalt and mitred like it (src/markings.js): a ramp or an
 *  apron that lies across one is asphalt there, its sides in one line with the track's. */
function trackStrips(surface, net) {
  const out = [], half = 0.76;
  for (const { pts: p, brick } of trackRuns(surface, net).runs) {
    const n = p.length / 2, dir = []; // the way to the left of each stretch
    for (let i = 0; i + 1 < n; i++) { const ex = p[2 * i + 2] - p[2 * i], ez = p[2 * i + 3] - p[2 * i + 1], l = Math.hypot(ex, ez); dir.push(l < 0.05 ? null : [-ez / l, ex / l]); }
    const side = (i, k) => { const a = dir[k], b = dir[i - 1] && dir[i] ? dir[k === i ? i - 1 : i] : a, x = a[0] + b[0], z = a[1] + b[1], m = (2 * half) / Math.max(1, x * x + z * z); return [x * m, z * m]; };
    for (let i = 0; i + 1 < n; i++) if (dir[i]) {
      const s = side(i, i), t = side(i + 1, i), [ax, az, bx, bz] = p.slice(2 * i, 2 * i + 4);
      out.push(Object.assign([ax - s[0], az - s[1], bx - t[0], bz - t[1], bx + t[0], bz + t[1], ax + s[0], az + s[1]], { brick }));
    }
  }
  return out;
}
/** Cut a convex polygon of points [x, y, z] along a convex piece q: [what lies inside or null, the rest]. */
function cutBy(poly, q) {
  const rest = []; let p = poly;
  for (let i = 0; i < q.length && p; i += 2) {
    const j = (i + 2) % q.length, ex = q[j] - q[i], ez = q[j + 1] - q[i + 1], side = (v) => ex * (v[2] - q[i + 1]) - ez * (v[0] - q[i]), inn = [], out = [];
    p.forEach((a, k) => { const b = p[(k + 1) % p.length], s = side(a), t = side(b); (s >= 0 ? inn : out).push(a); if ((s >= 0) !== (t >= 0)) { const f = s / (s - t), m = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; inn.push(m); out.push(m); } });
    if (out.length > 2) rest.push(out); p = inn.length > 2 ? inn : null;
  }
  return p ? [p, rest] : [null, [poly]];
}

/** Is (x, z) in the convex piece q, whichever way round it goes? */
function inConvex(q, x, z) { let l = 0, r = 0; for (let i = 0; i < q.length; i += 2) { const j = (i + 2) % q.length, c = (q[j] - q[i]) * (z - q[i + 1]) - (q[j + 1] - q[i + 1]) * (x - q[i]); if (c > 0) l++; else if (c < 0) r++; } return !l || !r; }

/** The geometry alone (no scene: also runs under node). Returns { parts, triangles }. net: src/roadnet.js, for the cycle tracks. */
export function buildStreetKerbs(surface, net = null) {
  const M = new Mesh3(), F = new Mesh3(), C = STREET_COLORS, S = surface, W = KERB_WIDTH;
  // ---- kerbs ---------------------------------------------------------------------------------------
  // The segments along each line, straight neighbours joined, faces and tops cut out at the mouths.
  const segs = S.segs, done = new Uint8Array(segs.length);
  const dir = (s) => [(s.bx - s.ax) / s.L, (s.bz - s.az) / s.L];
  const footOf = (s) => (S.pieces[s.piece].kind === 'bed' ? RAIL_BED_Y - BED_FOOT : ROAD_Y - FOOT);
  const isRail = (s) => { const k = S.pieces[s.piece].kind; return k === 'bed' || k === 'railkerb' || k === 'platform'; };
  // where the bed runs on into the cut to the tunnel the surface stops (nobody goes there), but no kerb lies across the rails
  const cut = S.pieces.filter((p) => p.kind === 'rail'), intoCut = (r) => cut.some((p) => inConvex(p.q, (r.ax + r.bx) / 2 + r.nx * 0.1, (r.az + r.bz) / 2 + r.nz * 0.1));
  const runs = []; // { ax, az, bx, bz, nx, nz, foot, rail, u0, cuts: [[m0, m1]], prev, next } in metres
  const runOf = new Int32Array(segs.length).fill(-1);
  for (let i = 0; i < segs.length; i++) {
    if (done[i]) continue;
    // back to where the line begins or turns, then on as long as the points stay within STRAIGHT of the chord
    const same = (a, b) => { const s = segs[a], t = segs[b], p = dir(s), q = dir(t); return p[0] * q[0] + p[1] * q[1] > 0.998 && footOf(s) === footOf(t) && isRail(s) === isRail(t) && Math.hypot(s.bx - t.ax, s.bz - t.az) < 0.02; };
    let h = i; for (let g = 0; g < 4000 && segs[h].prev >= 0 && segs[h].prev !== i && !done[segs[h].prev] && same(segs[h].prev, h); g++) h = segs[h].prev;
    const r = { ax: segs[h].ax, az: segs[h].az, bx: 0, bz: 0, nx: 0, nz: 0, foot: footOf(segs[h]), rail: isRail(segs[h]), u0: segs[h].c0, cuts: [], first: h, last: h, L: 0 };
    const mids = [];
    for (let k = h; ;) {
      const s = segs[k]; done[k] = 1; runOf[k] = runs.length; r.last = k;
      for (const [a, b] of s.cut ?? []) r.cuts.push([r.L + a * s.L, r.L + b * s.L]);
      r.L += s.L; r.bx = s.bx; r.bz = s.bz; mids.push(s.bx, s.bz);
      const n = s.next;
      if (n < 0 || done[n] || r.L > 60 || !same(k, n)) break;
      const ex = segs[n].bx - r.ax, ez = segs[n].bz - r.az, l = Math.hypot(ex, ez) || 1;
      let off = 0; for (let m = 0; m < mids.length; m += 2) off = Math.max(off, Math.abs((mids[m] - r.ax) * ez - (mids[m + 1] - r.az) * ex) / l);
      if (off > STRAIGHT) break;
      k = n;
    }
    { const l = Math.hypot(r.bx - r.ax, r.bz - r.az) || 1; r.nx = (r.bz - r.az) / l; r.nz = -(r.bx - r.ax) / l; } // the sidewalk is on the left
    runs.push(r);
  }
  /** The direction in which the top's back edge leaves the joint of two runs (the mitre). */
  const mitre = (r, other) => {
    if (!other) return [r.nx * W, r.nz * W];
    let mx = r.nx + other.nx, mz = r.nz + other.nz; const l = Math.hypot(mx, mz); if (l < 0.5) return [r.nx * W, r.nz * W];
    mx /= l; mz /= l; const k = Math.min(1.6, 1 / Math.max(0.4, mx * r.nx + mz * r.nz));
    return [mx * W * k, mz * W * k];
  };
  for (const r of runs) {
    if (intoCut(r)) continue;
    const pv = segs[r.first].prev, nx = segs[r.last].next, L = Math.hypot(r.bx - r.ax, r.bz - r.az), ux = (r.bx - r.ax) / L, uz = (r.bz - r.az) / L;
    const m0 = mitre(r, pv >= 0 ? runs[runOf[pv]] : null), m1 = mitre(r, nx >= 0 ? runs[runOf[nx]] : null);
    r.cuts.sort((a, b) => a[0] - b[0]);
    let from = 0; const keep = [];
    for (const [a, b] of r.cuts) { if (a > from + 0.01) keep.push([from, a]); from = Math.max(from, b); }
    if (L > from + 0.01) keep.push([from, L]);
    for (const [a, b] of keep) {
      const ax = r.ax + ux * a, az = r.az + uz * a, bx = r.ax + ux * b, bz = r.az + uz * b, ua = r.u0 + a, ub = r.u0 + b;
      M.poly([[ax, r.foot, az], [bx, r.foot, bz], [bx, TOP_Y, bz], [ax, TOP_Y, az]], [-r.nx, 0, -r.nz], C.graniteFace, KIND.granite, [[ua, r.foot], [ub, r.foot], [ub, 0], [ua, 0]]);
      if (r.rail) continue; // the reservation's coping is one stone wide: below
      const s0 = a > 0 ? [r.nx * W, r.nz * W] : m0, s1 = b < L ? [r.nx * W, r.nz * W] : m1;
      F.poly([[ax, TOP_Y, az], [bx, TOP_Y, bz], [bx + s1[0], TOP_Y, bz + s1[1]], [ax + s0[0], TOP_Y, az + s0[1]]], [0, 1, 0], C.granite, KIND.granite, [[ua, 0.01], [ub, 0.01], [ub, W], [ua, W]]);
    }
  }
  // the reservation's kerbs: one coping between the track bed and the road
  for (const p of S.pieces) {
    if (p.kind !== 'railkerb') continue;
    const q = p.q, v = [], uv = [];
    // the long way is the track's: along = chainage on the two ends
    const mid = (i, j) => [(q[i] + q[j]) / 2, (q[i + 1] + q[j + 1]) / 2];
    const e0 = Math.hypot(q[2] - q[0], q[3] - q[1]), e1 = Math.hypot(q[4] - q[2], q[5] - q[3]);
    const [a, b] = e0 > e1 ? [mid(0, 6), mid(2, 4)] : [mid(0, 2), mid(4, 6)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    for (let i = 0; i < 8; i += 2) { v.push([q[i], TOP_Y, q[i + 1]]); uv.push([p.s0 + ((q[i] - a[0]) * (b[0] - a[0]) + (q[i + 1] - a[1]) * (b[1] - a[1])) / l, 0.05]); }
    F.poly(v, [0, 1, 0], C.granite, KIND.granite, uv);
  }

  // ---- ramps and aprons -----------------------------------------------------------------------------
  const up = (f) => { const l = Math.hypot(f.a, 1, f.b); return [-f.a / l, 1 / l, -f.b / l]; };
  const tracks = trackStrips(S, net);
  for (const m of [...S.ramps, ...S.aprons]) {
    const ramp = m.kind === 'ramp', brick = !ramp && onBrick(m.x + m.nx * 2, m.z + m.nz * 2), slip = !ramp && S.roads[m.road]?.k !== 'service', color = slip ? C.asphalt : ramp ? C.concrete : brick ? C.walkBrick : C.apron, k = slip ? KIND.plain : brick ? KIND.brick : KIND.concrete; // (a slip road climbs in asphalt, no stone across it)
    const y0 = ROAD_Y + m.lip, slope = -y0 / m.depth, l = Math.hypot(slope, 1), n = [-m.nx * slope / l, 1 / l, -m.nz * slope / l];
    const P = (u, v) => [m.x - m.nz * u + m.nx * v, y0 + slope * v + (v >= m.depth ? TOP_Y : 0), m.z + m.nx * u + m.nz * v];
    const strip = (v0, v1, hex, kind) => M.poly([P(-m.half, v0), P(m.half, v0), P(m.half, v1), P(-m.half, v1)], n, hex, kind, [[-m.half, v0], [m.half, v0], [m.half, v1], [-m.half, v1]]);
    // the kerb stone goes on through the mouth, laid flush
    if (!slip) strip(0, W, C.granite, KIND.granite);
    const near = tracks.filter((q) => { for (let i = 0; i < q.length; i += 2) if (Math.hypot(q[i] - m.x, q[i + 1] - m.z) < 5) return true; const ex = q[2] - q[0], ez = q[3] - q[1], t = Math.max(0, Math.min(1, ((m.x - q[0]) * ex + (m.z - q[1]) * ez) / (ex * ex + ez * ez))); return Math.hypot(q[0] + ex * t - m.x, q[1] + ez * t - m.z) < 5; });
    const along = (r) => r.map((v) => [(v[0] - m.x) * -m.nz + (v[2] - m.z) * m.nx, (v[0] - m.x) * m.nx + (v[2] - m.z) * m.nz]);
    /** A sloping piece in concrete, and in the asphalt or brick of a cycle track where one runs over it. */
    const paved = (p, nn) => {
      let rest = [p];
      for (const q of near) { const next = []; for (const r of rest) { const [inn, out] = cutBy(r, q); if (inn) M.poly(inn, nn, q.brick ? C.trackBrick : C.track, q.brick ? KIND.brick : KIND.plain, q.brick ? along(inn) : undefined); next.push(...out); } rest = next; }
      for (const r of rest) M.poly(r, nn, color, k, along(r));
    };
    const middle = (v0) => paved([P(-m.half, v0), P(m.half, v0), P(m.half, m.depth), P(-m.half, m.depth)], n);
    if (ramp) { if (m.pad > 0) strip(W, W + m.pad, C.tactile, KIND.domes); middle(W + m.pad); } else middle(slip ? 0 : W);
    if (m.lip > 0.005) { const a = P(-m.half, 0), b = P(m.half, 0); M.poly([[a[0], ROAD_Y - FOOT, a[2]], [b[0], ROAD_Y - FOOT, b[2]], b, a], [-m.nx, 0, -m.nz], C.graniteFace, KIND.granite, [[-m.half, 0], [m.half, 0], [m.half, 0.1], [-m.half, 0.1]]); }
    for (const [front, tip, back] of [[m.a, m.tl, m.d], [m.b, m.tr, m.c]]) {
      const f = S.facets.find((x) => x.of === m && x.part === 'flare' && x.poly.includes(tip[0]));
      const v3 = (q) => [q[0], q[2] + (q[2] > -0.001 ? TOP_Y : 0), q[1]];
      if (f) paved([v3(front), v3(tip), v3(back)], up(f));
      // the stone that slopes from the kerb's height down to the mouth
      M.poly([[front[0], ROAD_Y - FOOT, front[1]], [tip[0], ROAD_Y - FOOT, tip[1]], v3(tip), v3(front)], [-m.nx, 0, -m.nz], C.graniteFace, KIND.granite, [[0.05, 0], [0.9, 0], [0.9, 0.15], [0.05, 0.03]]);
    }
  }
  // ---- streets that rise to a lane at their end: the slope, and the kerb that dies out either side
  for (const e of [...S.ends, ...S.bikeRamps.filter((b) => b.ramp).map((b) => ({ ...b.ramp, brick: net?.bikeways[b.bikeway]?.surface === 'brick' }))]) {
    const v = (q) => [q[0], q[2] + (q[2] > -0.001 ? TOP_Y : 0), q[1]], l = Math.hypot(0.15 / e.depth, 1), n = [e.nx * ROAD_Y / e.depth / l, 1 / l, e.nz * ROAD_Y / e.depth / l];
    F.poly([v(e.a), v(e.b), v(e.c), v(e.d)], n, e.kind !== 'bike' ? C.asphalt : e.brick ? C.trackBrick : C.track, KIND.plain);
    for (const [p, q, s] of [[e.a, e.d, 1], [e.b, e.c, -1]]) M.poly([[p[0], ROAD_Y - FOOT, p[1]], [q[0], TOP_Y, q[1]], [p[0], TOP_Y, p[1]]], [-e.nz * s, 0, e.nx * s], C.graniteFace, KIND.granite, [[0, 0], [e.depth, 0.15], [0, 0.15]]);
  }
  // ---- the raised crossing ----------------------------------------------------------------------------
  for (const f of S.facets) {
    if (f.kind !== 'table') continue;
    const v = [], uv = [], T = S.tables[0], y = (x, z) => f.a * x + f.b * z + f.c;
    for (let i = 0; i < f.poly.length; i += 2) { const x = f.poly[i], z = f.poly[i + 1]; v.push([x, y(x, z) + 0.004, z]); uv.push([(x - T.x) * -T.uz + (z - T.z) * T.ux, (x - T.x) * T.ux + (z - T.z) * T.uz]); }
    M.poly(v, up(f), f.part === 'top' ? C.table : C.asphalt, f.part === 'top' ? KIND.brick : KIND.plain, uv);
  }
  return { parts: [...M.parts('street', STREETS_LOD.face), ...F.parts('street-flat', STREETS_LOD.flat)], triangles: M.triangles + F.triangles };
}

export function streetMaterial() {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.name = 'streets';
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, lookUniforms);
    const swap = (src, chunk, text) => { if (!src.includes(chunk)) throw new Error(`streets: three.js no longer has ${chunk}`); return src.replace(chunk, () => text); };
    sh.vertexShader = swap(swap(sh.vertexShader, '#include <common>', '#include <common>\nattribute vec3 aStreet;\nvarying vec3 vStreet;'), '#include <begin_vertex>', '#include <begin_vertex>\nvStreet = aStreet;');
    sh.fragmentShader = swap(swap(sh.fragmentShader, '#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>\nvarying vec3 vStreet;\n${KERB_PARS}`), '#include <color_fragment>', `#include <color_fragment>\n${KERB_GLSL}`);
    sh.fragmentShader = swap(sh.fragmentShader, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${RELIEF_GLSL}`);
  };
  m.customProgramCacheKey = () => 'streets';
  return snowy(m, 'kerbs');
}

/** The batch alone, for the first picture. made() -> { surface, roadnet }: only asked for when nothing is baked. */
export async function streetKerbs(made) {
  const batch = await bakedBatch('streets', async () => { const { surface, roadnet } = await made(); return buildStreetKerbs(surface, roadnet).parts; }, streetMaterial(), { facing: true });
  batch.renderOrder = -8.4;
  batch.receiveShadow = true;
  return batch;
}
