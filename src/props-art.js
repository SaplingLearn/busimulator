// The props built in code rather than loaded: the public art pieces on the corridor and the steel
// fence on granite piers round Kenmore Square's centre island (src/props-data.js says where and
// why). Stylized low poly in flat colours, one MeshLambert ChunkedBatch (one draw call), culled
// cell by cell with the rest of the static world: the sculptures and the fence's piers and rails
// to ART_LOD.main, the fence pickets to ART_LOD.detail. Collision is in props-data.js (squares
// and rectangles that collision.js reads), not here.
import * as THREE from 'three';
import { toWorld } from './frame.js';
import { atOnce } from './baked.js';
import { ChunkedBatch, splitSteps, cellIndex, cellKey, keyCell } from './chunks.js';
import { bearingToRotationY, FENCES, FENCE_DIMS } from './props-data.js';
import { snowy } from './snow.js';

/** Distance bands (m): the pieces and the fence frame, then the pickets (they are 2 cm wide). */
export const ART_LOD = { main: 900, detail: 220 };

/** Flat colours (sRGB). None of them is given by the survey: all ESTIMATE, kept plain. */
export const ART_COLORS = {
  granite: 0xa9a59d,      // pedestals, fence piers
  graniteCap: 0x97938b,
  pad: 0xb7b2a8,          // the concrete pad under Untitled 775
  ferro: 0xcbc2ae,        // Untitled 775: epoxy-coated ferrocement, a warm pale stone colour
  ferroShade: 0xb8ae99,
  stainless: 0xb4b8ba,    // Explosions: bare stainless steel (LOOK)
  stainlessShade: 0x969b9e,
  bronze: 0x6f5738,       // Armillary Sphere
  bronzeDark: 0x5a4530,
  steel: 0x1e2123,        // fence: black painted steel
};

// ---- a small flat-shaded triangle builder (double sided, per-face normals, vertex colours) ----
class ArtBuilder {
  constructor() { this.pos = []; this.nor = []; this.col = []; this._c = new THREE.Color(); }
  rgb(hex) { this._c.setHex(hex); return [this._c.r, this._c.g, this._c.b]; }
  tri(a, b, c, col) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    if (l < 1e-12) return;
    nx /= l; ny /= l; nz /= l;
    // drawn double sided; faces that are not near vertical get the upward normal (shadow bias)
    if (ny < -0.3) { nx = -nx; ny = -ny; nz = -nz; [b, c] = [c, b]; }
    for (const p of [a, b, c]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(nx, ny, nz); this.col.push(col[0], col[1], col[2]); }
  }
  quad(a, b, c, d, col) { this.tri(a, b, c, col); this.tri(a, c, d, col); }
  /** A box between two points with a w x h section (w horizontal, h at right angles). */
  beam(A, B, w, h, col, caps = true) {
    const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = Math.hypot(dx, dy, dz);
    if (L < 1e-6) return;
    const d = [dx / L, dy / L, dz / L];
    let s = [d[2], 0, -d[0]], sl = Math.hypot(s[0], s[2]);
    if (sl < 1e-6) { s = [1, 0, 0]; sl = 1; }
    s = [s[0] / sl, 0, s[2] / sl];
    const u = [d[1] * s[2] - d[2] * s[1], d[2] * s[0] - d[0] * s[2], d[0] * s[1] - d[1] * s[0]];
    const corner = (P, i, j) => [P[0] + (s[0] * w * i + u[0] * h * j) / 2, P[1] + (s[1] * w * i + u[1] * h * j) / 2, P[2] + (s[2] * w * i + u[2] * h * j) / 2];
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const a = ring.map(([i, j]) => corner(A, i, j)), b = ring.map(([i, j]) => corner(B, i, j));
    for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; this.quad(a[k], a[m], b[m], b[k], col); }
    if (caps) { this.quad(a[0], a[1], a[2], a[3], col); this.quad(b[0], b[1], b[2], b[3], col); }
  }
  /** An upright prism between y0 and y1 on a regular `sides`-gon of radius r (sides + top). */
  prism(x, z, y0, y1, r, sides, col, rot = 0, top = true) {
    const ring = [];
    for (let i = 0; i < sides; i++) { const a = rot + (i / sides) * Math.PI * 2; ring.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); }
    for (let i = 0; i < sides; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % sides];
      this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], col);
    }
    if (top) for (let i = 1; i + 1 < sides; i++) this.tri([ring[0][0], y1, ring[0][1]], [ring[i][0], y1, ring[i][1]], [ring[i + 1][0], y1, ring[i + 1][1]], col);
  }
  /** An axis-aligned box (half sizes hx, hz) from y0 to y1, turned by `rot` about its centre. */
  box(x, z, hx, hz, y0, y1, col, rot = 0) {
    const c = Math.cos(rot), s = Math.sin(rot);
    const p = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => [x + u * c - v * s, z + u * s + v * c]);
    for (let i = 0; i < 4; i++) { const [ax, az] = p[i], [bx, bz] = p[(i + 1) % 4]; this.quad([ax, y0, az], [bx, y0, bz], [bx, y1, bz], [ax, y1, az], col); }
    this.quad([p[0][0], y1, p[0][1]], [p[1][0], y1, p[1][1]], [p[2][0], y1, p[2][1]], [p[3][0], y1, p[3][1]], col);
  }
  /** Loft between rings of points ([[x, y, z], ...] each, same count), optional closed top. */
  loft(rings, cols, capTop = true) {
    for (let r = 0; r + 1 < rings.length; r++) {
      const A = rings[r], B = rings[r + 1], n = A.length;
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; this.quad(A[i], A[j], B[j], B[i], cols[(r + i) % cols.length]); }
    }
    if (capTop) { const T = rings[rings.length - 1]; for (let i = 1; i + 1 < T.length; i++) this.tri(T[0], T[i], T[i + 1], cols[0]); }
  }
  /** A ring (torus) of radius R round centre C in the plane spanned by unit vectors e1, e2. */
  hoop(C, e1, e2, R, w, h, col, segs = 20) {
    let prev = null;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2, ca = Math.cos(a) * R, sa = Math.sin(a) * R;
      const p = [C[0] + e1[0] * ca + e2[0] * sa, C[1] + e1[1] * ca + e2[1] * sa, C[2] + e1[2] * ca + e2[2] * sa];
      if (prev) this.beam(prev, p, w, h, col, false);
      prev = p;
    }
  }
  get triangles() { return this.pos.length / 9; }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3));
    return g;
  }
}

// ---- the pieces, in a local frame: x right, y up, z the front (the prop's bearing) -----------

/** "Untitled 775": a twisting, leaning column of faceted lobes on a low pad (form ESTIMATE). */
function art_untitled775(B, C) {
  B.prism(0, 0, 0, 0.12, 1.0, 8, C.pad, Math.PI / 8);
  // stations up the form: height, radius, lean (x, z), twist
  const st = [[0.12, 0.5, 0, 0, 0], [0.55, 0.68, 0.06, 0.02, 0.35], [1.1, 0.46, 0.14, -0.04, 0.8], [1.55, 0.6, 0.08, -0.1, 1.25],
    [2.05, 0.42, -0.06, -0.06, 1.7], [2.4, 0.22, -0.12, 0.0, 2.1], [2.55, 0.05, -0.14, 0.02, 2.3]];
  const sides = 7;
  const rings = st.map(([y, r, lx, lz, tw]) => {
    const ring = [];
    for (let i = 0; i < sides; i++) {
      const a = tw + (i / sides) * Math.PI * 2;
      const k = 1 + 0.18 * Math.cos(2 * a); // a little oval, so the faces catch light unevenly
      ring.push([lx + Math.cos(a) * r * k, y, lz + Math.sin(a) * r * 0.82 * k]);
    }
    return ring;
  });
  B.loft(rings, [C.ferro, C.ferroShade]);
}

/** "Explosions": a sheaf of bare stainless square bars that leans to the avenue (local +z), pinched at a narrow waist, flaring
 *  up and down from it, on a granite block as high as a man (form LOOK: the university's photos; block, lean, height and
 *  spread: lidar of 2021 and air photos; number and lengths of the bars ESTIMATE). */
function art_explosions(B, C) {
  B.box(0, 0, 1.1, 1.8, 0, 1.68, C.granite); B.box(0, 0, 1.12, 1.82, 1.68, 1.76, C.graniteCap);
  const W = [0, 3.55, -0.35], N = 22; // the waist
  for (let k = 0; k < N; k++) {
    // golden-angle spread: the bars in the middle steep, the outer ones flung wide
    const a = k * 2.39996, r = Math.sqrt((k + 0.5) / N), c = Math.cos(a), t = Math.sin(a), off = 0.07 + 0.05 * (k % 3), q = 0.5 + 0.5 * Math.sin(k * 5.1);
    const top = [1.35 * r * c, 7.55 - 2.6 * r * r * (0.35 + 0.65 * q) + 0.4 * r * t, 1.3 + 1.3 * r * t], foot = [-0.85 * r * c, 1.74, -0.95 - 0.75 * r * t];
    const mid = [W[0] - t * off, W[1], W[2] + c * off], w = 0.075 + 0.03 * (k % 2), col = k % 3 ? C.stainless : C.stainlessShade;
    B.beam(foot, mid, w, w, col); B.beam(mid, top, w, w, col);
  }
}

/** "Armillary Sphere": bronze rings (horizon, meridian, equator, ecliptic) on a granite pedestal;
 *  the polar axis points north (local +z when the bearing is 0), tilted up by the latitude. */
function art_armillary(B, C) {
  B.prism(0, 0, 0, 0.2, 0.44, 8, C.granite, Math.PI / 8);
  B.prism(0, 0, 0.2, 1.02, 0.27, 8, C.granite, Math.PI / 8);
  B.prism(0, 0, 1.02, 1.1, 0.34, 8, C.graniteCap, Math.PI / 8);
  const R = 0.72, cy = 1.1 + R + 0.06, O = [0, cy, 0];
  B.beam([0, 1.1, 0], [0, cy - R + 0.02, 0], 0.07, 0.07, C.bronze);           // stem to the bottom of the meridian
  const lat = (42.35 * Math.PI) / 180, obl = (23.44 * Math.PI) / 180;
  const X = [1, 0, 0], axis = [0, Math.sin(lat), Math.cos(lat)];
  const eqB = [0, Math.cos(lat), -Math.sin(lat)];                             // in the equator plane, with X
  B.hoop(O, [0, 1, 0], [0, 0, 1], R, 0.07, 0.05, C.bronzeDark);                // meridian (north-south, upright)
  B.hoop(O, X, [0, 0, 1], R * 1.04, 0.09, 0.04, C.bronze);                     // horizon
  B.hoop(O, X, eqB, R * 0.93, 0.06, 0.04, C.bronze);                           // equator
  const ecl = [0, eqB[1] * Math.cos(obl) + axis[1] * Math.sin(obl), eqB[2] * Math.cos(obl) + axis[2] * Math.sin(obl)];
  B.hoop(O, X, ecl, R * 0.88, 0.11, 0.03, C.bronzeDark);                       // ecliptic, a broad band
  const ends = [-1, 1].map((sg) => [O[0] + axis[0] * R * 1.08 * sg, O[1] + axis[1] * R * 1.08 * sg, O[2] + axis[2] * R * 1.08 * sg]);
  B.beam(ends[0], ends[1], 0.03, 0.03, C.bronzeDark);                         // polar axis
  B.prism(0, 0, cy - 0.07, cy + 0.07, 0.08, 6, C.bronze);                     // the small globe at the centre
}

const SHAPES = { untitled775: art_untitled775, explosions: art_explosions, armillary: art_armillary };

/** Copy a local-frame builder into `dst`, placed at (x, z) and turned to the bearing. */
function art_place(src, dst, x, z, bearing) {
  const a = bearingToRotationY(bearing), c = Math.cos(a), s = Math.sin(a);
  const P = src.pos, N = src.nor;
  for (let i = 0; i < P.length; i += 3) {
    // rotation about +y by a: x' = x cos a + z sin a, z' = -x sin a + z cos a
    dst.pos.push(x + P[i] * c + P[i + 2] * s, P[i + 1], z - P[i] * s + P[i + 2] * c);
    dst.nor.push(N[i] * c + N[i + 2] * s, N[i + 1], -N[i] * s + N[i + 2] * c);
  }
  dst.col.push(...src.col);
}

/** The fence runs: granite piers with caps and steel rails (main), pickets (detail). */
function art_fences(M, D, C) {
  const F = FENCE_DIMS;
  for (const f of FENCES) {
    const pts = f.path.map(([lng, lat]) => toWorld(lng, lat));
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    const L = cum[cum.length - 1];
    const at = (s) => {
      let i = 1;
      while (i < pts.length - 1 && cum[i] < s) i++;
      const t = (s - cum[i - 1]) / Math.max(1e-6, cum[i] - cum[i - 1]);
      const ax = pts[i - 1][0], az = pts[i - 1][1], bx = pts[i][0], bz = pts[i][1];
      return [ax + (bx - ax) * t, az + (bz - az) * t, Math.atan2(bz - az, bx - ax)];
    };
    const n = Math.max(1, Math.round(L / F.pierEvery));
    const piers = [];
    for (let k = 0; k <= n; k++) piers.push(at((L * k) / n));
    for (const [x, z, h] of piers) {
      M.box(x, z, F.pierHalf, F.pierHalf, 0, F.pierTop, C.granite, h);
      M.box(x, z, F.capHalf, F.capHalf, F.pierTop, F.pierTop + F.capH, C.graniteCap, h);
    }
    for (let k = 0; k < n; k++) {
      const s0 = (L * k) / n + F.pierHalf, s1 = (L * (k + 1)) / n - F.pierHalf;
      const [ax, az] = at(s0), [bx, bz] = at(s1);
      M.beam([ax, F.railTop, az], [bx, F.railTop, bz], 0.05, 0.05, C.steel);
      M.beam([ax, F.railLow, az], [bx, F.railLow, bz], 0.05, 0.04, C.steel);
      // pickets: thin flat bars in the fence plane, a little proud of the top rail
      const m = Math.max(1, Math.round((s1 - s0) / F.picketEvery));
      for (let j = 1; j < m; j++) {
        const [x, z, h] = at(s0 + ((s1 - s0) * j) / m);
        const tx = Math.cos(h) * 0.011, tz = Math.sin(h) * 0.011;
        D.quad([x - tx, F.railLow, z - tz], [x + tx, F.railLow, z + tz], [x + tx, F.railTop + 0.06, z + tz], [x - tx, F.railTop + 0.06, z - tz], C.steel);
      }
    }
  }
}

/**
 * Build every code-drawn prop of `props` (entries with a `shape`) and the fence runs.
 * @returns {{ batch: ChunkedBatch|null, count: number, triangles: number }}
 */
export const buildArtProps = (props) => atOnce(artSteps(props));
/** The same, for inSteps() (src/baked.js). */
export function* artSteps(props) {
  const C = {};
  const M = new ArtBuilder(), D = new ArtBuilder();
  for (const [k, v] of Object.entries(ART_COLORS)) C[k] = M.rgb(v);
  let count = 0;
  for (const p of props) {
    const make = p.shape && SHAPES[p.shape];
    if (!make) continue;
    const L = new ArtBuilder();
    make(L, C);
    const [x, z] = toWorld(p.lnglat[0], p.lnglat[1]);
    art_place(L, M, x, z, p.bearing ?? 0);
    count++;
    yield;
  }
  art_fences(M, D, C);
  yield;
  const parts = [];
  for (const [B, kind, far] of [[M, 'prop-art', ART_LOD.main], [D, 'prop-art-detail', ART_LOD.detail]]) {
    if (!B.triangles) continue;
    const g = B.geometry();
    yield;
    for (const [key, piece] of yield* splitSteps(g, (x, z) => cellKey(cellIndex(x), cellIndex(z)))) parts.push({ geometry: piece, kind, far, cell: keyCell(key) });
    g.dispose();
  }
  if (!parts.length) return { batch: null, count, triangles: 0 };
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  material.name = 'props-art'; snowy(material, 'roofs');
  const batch = yield* ChunkedBatch.makeSteps(parts, material, 'props-art');
  return { batch, count, triangles: M.triangles + D.triangles };
}
