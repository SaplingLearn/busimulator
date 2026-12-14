// Lit windows: every window quad the building generator knows (public/data/lit-windows.bin, written
// by `python3 tools/make_building_models.py --lights`, see write_lit_bin there), drawn as ONE
// additive mesh. Each quad carries its own switch-on / switch-off times on a 12..36 h axis
// (26 = 2 AM); the shader compares them with the clock, so windows come on through the evening and
// go off through the night one by one, and the whole layer fades with clock.night.
//
// The quads are sorted by x in the file; each frame only the x-range the camera can see (within
// T.drawDistance) is drawn, through the index draw range: no per-frame allocation.
import * as THREE from 'three';
import { hash01 } from './citylights-place.js';

/** Emissive colours of the generator's LIT_MATERIALS (sRGB), in its order: warm, soft, neutral, cool. */
const LIT_COLORS = [0xecaa68, 0xf0cc96, 0xe8e4d2, 0xc8d6ec];

/** Ground-floor shopfronts close between these hours (12..36 h axis: 22:00 to 00:30) unless they are
 * one of the late ones (SHOP_LATE_SHARE): a shop storey in a housing block carries its flats' room
 * schedule in the file, which would keep it lit to 2 or 4 AM. */
const SHOP_CLOSE = [22, 24.5], SHOP_LATE_SHARE = 0.12;
function shopHours(out, s) {
  if (out.off > SHOP_CLOSE[1] && hash01(s, 98) >= SHOP_LATE_SHARE) out.off = SHOP_CLOSE[0] + (SHOP_CLOSE[1] - SHOP_CLOSE[0]) * hash01(s, 99);
}

/** Parse lit-windows.bin (see write_lit_bin in tools/make_building_models.py). */
export function decodeLitWindows(buf) {
  const dv = new DataView(buf);
  const magic = String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3));
  if (magic !== 'LIT2') throw new Error('lit-windows.bin: bad magic (rebuild with make_building_models.py --lights)');
  const n = dv.getUint32(4, true), minX = dv.getFloat32(8, true), minZ = dv.getFloat32(12, true);
  const tl = dv.getUint32(16, true);
  const refs = new TextDecoder().decode(new Uint8Array(buf, 20, tl)).trimEnd().split('\n');
  let o = 20 + tl;
  const u16 = () => { const a = new Uint16Array(buf, o, n); o += 2 * n; return a; };
  const i16 = () => { const a = new Int16Array(buf, o, n); o += 2 * n; return a; };
  const u8 = () => { const a = new Uint8Array(buf, o, n); o += n; return a; };
  const x0 = u16(), z0 = u16(), y0 = u16();
  const ux = i16(), uy = i16(), uz = i16(), vx = i16(), vy = i16(), vz = i16();
  const bld = u16();
  const on = u8(), off = u8(), mat = u8();
  return { n, minX, minZ, refs, bld, x0, z0, y0, ux, uy, uz, vx, vy, vz, on, off, mat };
}

const VERT = /* glsl */ `
attribute vec2 sched;          // on, off (tenths of an hour after 12:00, on the 12..36 h axis)
attribute vec3 wcol;           // linear colour * brightness / 2
uniform float uT;              // time of day on the 12..36 h axis
uniform float uFade;           // 0 by day .. 1 at night
uniform float uIntensity;
varying vec3 vColor;
#include <fog_pars_vertex>
void main() {
  float on = 12.0 + sched.x / 10.0;
  float off = 12.0 + sched.y / 10.0;
  float lit = smoothstep(on, on + 0.06, uT) * (1.0 - smoothstep(off - 0.06, off, uT));
  float k = lit * uFade * uIntensity * 2.0;
  vColor = wcol * k;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = k < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
varying vec3 vColor;
#include <fog_pars_fragment>
void main() {
  float f = 0.0;
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      f = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      f = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #endif
  gl_FragColor = vec4(vColor * (1.0 - f), 1.0);
}`;

/**
 * A landmark's own night look (see WINDOWS.looks in citylights.js). Fields, all optional:
 *   share          lit share of its windows (default 0.5)
 *   color          hex, or colors: [[hex, weight], ...]
 *   gain           brightness (default 1); jitter: random brightness spread (default 0.15)
 *   groups: 'floor' | 'bay' | 'block'   windows decide together: per floor and face, per bay
 *                  column and face, or per block (face and blockHeight m of storeys)
 *   bayWidth, blockHeight   metres
 *   low: [y, gain, share]   below y metres: brighter, and this share
 *   thinUp         share falls by this fraction from the ground to the top
 *   brightShare, brightGain a share of groups is brighter
 *   off: [from, to] or offMin   switch-off time (12..36 h axis) override or minimum
 *   lateShare, lateOff      this share stays on until lateOff
 *   zones: [ { x0, x1, z0, z1, y1?, share, color, gain } ]   world boxes with their own look (first match)
 *   crown: [depth m, hex, gain, off]   windows within depth of the building's top: all lit
 *   grow           enlarge each lit quad (softer, larger patches)
 *   leds, ledColors  share of coloured windows and their colours
 *   dim            share of windows that are only a soft glow
 *   shops: false   ground-floor shopfront panes follow this look too (default: the common shop look)
 *   zones may also give y0 and jitter; low may give a fourth value, its own colour
 */
function applyLook(L, d, i, s, salt, top, r1, r2, rk, out, c, col3, shop, T) {
  const x = d.minX + d.x0[i] / 20 + d.ux[i] / 200, z = d.minZ + d.z0[i] / 20 + d.uz[i] / 200;
  const y = d.y0[i] / 500 + d.vy[i] / 200;
  if (shop && L.shops !== false) { // ground-floor shopfronts keep the common shopfront look
    out.keep = true; c.copy(col3(T.shopColor)); out.k = T.shopBoost; shopHours(out, s); return;
  }
  let share = L.share ?? 0.5, gain = L.gain ?? 1, jit = L.jitter ?? 0.15;
  let colors = L.colors ?? null, color = L.color ?? null, leds = L.leds ?? 0;
  // zones first: a box with its own look
  if (L.zones) {
    for (const Z of L.zones) {
      if (x < Z.x0 || x > Z.x1 || z < Z.z0 || z > Z.z1 || (Z.y1 != null && y > Z.y1) || (Z.y0 != null && y < Z.y0)) continue;
      share = Z.share; gain = Z.gain ?? gain; color = Z.color ?? color; colors = Z.color ? null : (Z.colors ?? colors);
      if (Z.jitter != null) jit = Z.jitter;
      if (Z.off) out.off = Z.off;
      leds = 0; // a zone is one even look: no coloured LED windows in it
      break;
    }
  }
  // which group decides: the face's direction plus a floor, bay or block index
  let key = s;
  if (L.groups) {
    const face = Math.round(Math.atan2(d.uz[i], d.ux[i]) / (Math.PI / 6));
    if (L.groups === 'floor') key = face * 1000 + Math.floor(y / 3.6);
    else if (L.groups === 'block') key = face * 1000 + Math.floor(y / (L.blockHeight ?? 14));
    else if (L.groups === 'bay') {
      const len = Math.hypot(d.ux[i], d.uz[i]) || 1;
      const along = (x * d.ux[i] + z * d.uz[i]) / len;
      key = face * 100000 + Math.floor(along / (L.bayWidth ?? 6) + 5000);
    }
  }
  const rg = L.groups ? hash01(key, salt, 1) : rk;
  const rb = L.groups ? hash01(key, salt, 2) : r2;
  if (L.low && y < L.low[0]) {
    gain *= L.low[1]; share = L.low[2] ?? share;
    if (L.low[3] != null) { color = L.low[3]; colors = null; jit = 0.05; }
  }
  if (L.thinUp) share *= 1 - L.thinUp * Math.min(1, y / Math.max(1, top));
  if (L.brightShare && rb < L.brightShare) gain *= L.brightGain ?? 1.6;
  if (L.crown && y > top - L.crown[0]) { share = 1; color = L.crown[1]; gain = L.crown[2]; colors = null; out.off = L.crown[3]; }
  // a group lit as a whole, then a little per-window scatter inside it
  out.keep = rg < share && (L.groups ? hash01(s, 95) < (L.within ?? 0.92) : true);
  if (leds && r1 < leds) {
    c.copy(col3(L.ledColors[Math.floor(r2 * L.ledColors.length)]));
  } else if (colors) {
    let acc = 0, pick = colors[0][0];
    const total = colors.reduce((t, e) => t + e[1], 0);
    for (const [h, wgt] of colors) { acc += wgt / total; if (r1 < acc) { pick = h; break; } }
    c.copy(col3(pick));
  } else c.copy(col3(color ?? 0xf2efe6));
  out.k = gain * (1 - jit + jit * (L.groups ? rb : r2) * 2);
  if (L.dim && hash01(s, 97) < L.dim) out.k *= 0.35;
  if (L.offMin) out.off = Math.max(out.off, L.offMin + hash01(s, 96) * 1.2);
  if (L.off) out.off = L.off[0] + (L.off[1] - L.off[0]) * hash01(key, salt, 3);
  if (L.lateShare && hash01(key, salt, 4) < L.lateShare) out.off = Math.max(out.off, L.lateOff ?? 27);
  if (L.on) out.on = L.on[0] + (L.on[1] - L.on[0]) * hash01(key, salt, 5);
  out.grow = L.grow ?? 1;
}

/**
 * Facade washes (WINDOWS.washes in citylights.js): light that falls on a wall from outside, as
 * vertical gradient quads a little in front of the building's footprint edges. They go into the
 * windows mesh (same additive shader, no extra draw call), on all night and faded with it.
 * Each wash:
 *   osm            the building (its footprint's outer ring)
 *   facing: [x, z] walls whose outward normal points this way (within `within`, a cosine, 0.8)
 *   source         or: a light (key into `sources`, an [x, z]); walls facing it, brightness falls
 *                  to 0 at `reach` metres from it
 *   y              top of the wash (m); profile: rows at 0, 0.45 y and y with these weights
 *   color, gain    sRGB hex, brightness;  out: metres in front of the footprint (0.45)
 * @param footprints building-footprints.json entries (osm, rings in lng/lat)
 * @param toWorld    (lng, lat) -> [x, z]
 * @returns [{ pos: number[12], col: number[12] (linear rgb * k), x0 }]
 */
export function washQuads(footprints, washes, toWorld, sources = {}) {
  const quads = [];
  const ROWS = [[0, 0.75], [0.45, 1], [1, 0]];
  const SEG = 3; // metres per segment along the wall, so a light source's falloff stays smooth
  for (const W of washes ?? []) {
    const fp = footprints.find((f) => f.osm === W.osm);
    const src = typeof W.source === 'string' ? sources[W.source] : W.source;
    if (!fp || (W.source && !src)) continue;
    const pts = fp.rings[0].map(([lng, lat]) => toWorld(lng, lat));
    const nP = pts.length;
    let area = 0;
    for (let i = 0; i < nP; i++) { const q = pts[(i + 1) % nP]; area += pts[i][0] * q[1] - q[0] * pts[i][1]; }
    const sgn = area > 0 ? 1 : -1;
    const col = new THREE.Color(W.color);
    const out = W.out ?? 0.45, within = W.within ?? 0.8, y = W.y;
    const k = (x, z) => {
      if (!src) return W.gain;
      const t = Math.max(0, 1 - Math.hypot(x - src[0], z - src[1]) / W.reach);
      return W.gain * t * t;
    };
    for (let i = 0; i < nP; i++) {  // the ring may or may not repeat its first point
      const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % nP];
      const L = Math.hypot(bx - ax, bz - az);
      if (L < 1.5) continue;
      const nx = sgn * (bz - az) / L, nz = -sgn * (bx - ax) / L;  // outward
      if (W.facing && nx * W.facing[0] + nz * W.facing[1] < within) continue;
      if (src) {
        const mx = (ax + bx) / 2 - src[0], mz = (az + bz) / 2 - src[1], d = Math.hypot(mx, mz);
        if (d > W.reach + L / 2 || -(mx * nx + mz * nz) < 0.5 * d) continue;
      }
      // u runs so that (u, up) winds front-facing outward: u = up x n
      let ux = nz, uz = -nx;
      let sx = ax + nx * out, sz = az + nz * out, ex = bx + nx * out, ez = bz + nz * out;
      if ((bx - ax) * ux + (bz - az) * uz < 0) { [sx, sz, ex, ez] = [ex, ez, sx, sz]; }
      const nSeg = Math.max(1, Math.ceil(L / SEG));
      for (let sI = 0; sI < nSeg; sI++) {
        const x0 = sx + (ex - sx) * sI / nSeg, z0 = sz + (ez - sz) * sI / nSeg;
        const x1 = sx + (ex - sx) * (sI + 1) / nSeg, z1 = sz + (ez - sz) * (sI + 1) / nSeg;
        const k0 = k(x0, z0), k1 = k(x1, z1);
        if (k0 < 0.002 && k1 < 0.002) continue;
        for (let r = 0; r < ROWS.length - 1; r++) {
          const ya = ROWS[r][0] * y, yb = ROWS[r + 1][0] * y, wa = ROWS[r][1], wb = ROWS[r + 1][1];
          const pos = [x0, ya, z0, x1, ya, z1, x1, yb, z1, x0, yb, z0];
          const kk = [k0 * wa, k1 * wa, k1 * wb, k0 * wb], c = [];
          for (const v of kk) c.push(col.r * v, col.g * v, col.b * v);
          quads.push({ pos, col: c, x0: Math.min(x0, x1) });
        }
      }
    }
  }
  return quads;
}

/**
 * @param buf    ArrayBuffer of lit-windows.bin
 * @param T      WINDOWS tunables (citylights.js)
 * @param extras facade wash quads (washQuads), merged in x order
 */
export function buildWindows(buf, T, extras = []) {
  const d = decodeLitWindows(buf);
  const c = new THREE.Color();
  const palette = LIT_COLORS.map((h) => new THREE.Color(h));
  const leds = T.ledColors.map((h) => new THREE.Color(h));
  const white = new THREE.Color(T.whiteColor), coolWhite = new THREE.Color(LIT_COLORS[3]), shopCol = new THREE.Color(T.shopColor);
  const hex = new Map();
  const col3 = (h) => { let v = hex.get(h); if (!v) hex.set(h, (v = new THREE.Color(h))); return v; };

  // per-building looks (T.looks, keyed by OSM id): resolve the building table once
  const lookOf = d.refs.map((r) => T.looks[r] ?? null);
  // every random choice is seeded from the quad itself (where it is) and its building's id, never
  // from its index in the file or the building table: adding windows anywhere (a new band, a new
  // building) then leaves every other window's on/off, colour and brightness as they were
  const saltOf = d.refs.map((r) => { let h = 7919; for (let k = 0; k < r.length; k++) h = Math.imul(h ^ r.charCodeAt(k), 16777619); return h; });
  const seedOf = (i) => Math.imul(d.x0[i], 73856093) ^ Math.imul(d.z0[i], 19349663) ^ Math.imul(d.y0[i], 83492791)
    ^ Math.imul(d.ux[i] & 0xffff, 2246822519) ^ Math.imul(d.uz[i] & 0xffff, 3266489917);
  const topOf = new Float32Array(d.refs.length);
  for (let i = 0; i < d.n; i++) topOf[d.bld[i]] = Math.max(topOf[d.bld[i]], d.y0[i] / 500 + d.vy[i] / 100);

  // pass 1: decide every quad (kept or not, colour, brightness, times, scale)
  const out = { keep: false, k: 1, on: 0, off: 0, grow: 1 };
  const keepIdx = [], kArr = [], onArr = [], offArr = [], growArr = [], colArr = [];
  for (let i = 0; i < d.n; i++) {
    const m = d.mat[i];
    const w = Math.hypot(d.ux[i], d.uz[i]) / 100, y0 = d.y0[i] / 500, h = Math.abs(d.vy[i]) / 100;
    const s = seedOf(i);
    const r1 = hash01(s, 92), r2 = hash01(s, 93), rk = hash01(s, 91);
    out.keep = false; out.grow = 1;
    out.on = 12 + d.on[i] / 10; out.off = 12 + d.off[i] / 10;
    if (out.on < T.lateOn) out.on = Math.min(T.lateOn, out.on + T.onSpread * hash01(s, 77));
    const L = lookOf[d.bld[i]];
    // a ground-floor shopfront: a wide pane (or merged run) starting low
    const shop = (m === 0 || m === 1) && y0 < 1.2 && y0 + h < 5 && w >= T.shopMinWidth;
    if (L) {
      applyLook(L, d, i, s, saltOf[d.bld[i]], topOf[d.bld[i]], r1, r2, rk, out, c, col3, shop, T);
    } else {
      out.keep = shop || rk < T.keep[m];
      out.k = 0.62 + 0.38 * r2;
      if (shop) { c.copy(shopCol); out.k = T.shopBoost; shopHours(out, s); }
      else if (m === 0 || m === 1) { // homes: mostly white, some warm, a few LED colours, some dim
        if (r1 < T.colourShare) { c.copy(leds[Math.floor(r2 * leds.length)]); out.k = 0.9; }
        else if (r1 < T.colourShare + T.dimShare) { c.copy(palette[1]); out.k = 0.28 + 0.12 * r2; }
        else if (r1 < 0.62) c.copy(r2 < 0.5 ? white : coolWhite);
        else c.copy(palette[m]);
      } else c.copy(palette[m]);
      if (m === 3 && !shop) out.k *= T.officeGain;
    }
    if (!out.keep) continue;
    keepIdx.push(i); kArr.push(out.k); onArr.push(out.on); offArr.push(out.off); growArr.push(out.grow);
    colArr.push(c.r, c.g, c.b);
  }

  // the kept file quads are in x order; merge the wash quads in (an index >= nFile is a wash)
  const nFile = keepIdx.length;
  const order = new Int32Array(nFile + extras.length);
  {
    const ex = extras.map((e, j) => j).sort((a, b) => extras[a].x0 - extras[b].x0);
    let a = 0, b = 0, o = 0;
    while (a < nFile || b < ex.length) {
      const xa = a < nFile ? d.minX + d.x0[keepIdx[a]] / 20 : Infinity;
      const xb = b < ex.length ? extras[ex[b]].x0 : Infinity;
      order[o++] = xa <= xb ? a++ : nFile + ex[b++];
    }
  }
  const n = order.length;
  const pos = new Float32Array(n * 12);
  const sched = new Uint8Array(n * 8);
  const col = new Uint8Array(n * 12);
  const index = new Uint32Array(n * 6);
  const qx = new Float32Array(n); // each quad's smallest x, for the draw range
  const onT = new Float32Array(n), offT = new Float32Array(n);
  for (let qi = 0; qi < n; qi++) {
    const vv = qi * 4, t = qi * 6;
    index[t] = vv; index[t + 1] = vv + 1; index[t + 2] = vv + 2;
    index[t + 3] = vv; index[t + 4] = vv + 2; index[t + 5] = vv + 3;
    if (order[qi] >= nFile) { // a facade wash: on all night (the layer's fade does the rest)
      const e = extras[order[qi] - nFile], p = qi * 12;
      for (let v = 0; v < 12; v++) {
        pos[p + v] = e.pos[v];
        col[p + v] = Math.min(255, Math.round((e.col[v] / 2) * 255));
      }
      qx[qi] = e.x0;
      onT[qi] = 12; offT[qi] = 37.5;
      for (let v = 0; v < 4; v++) { sched[qi * 8 + v * 2] = 0; sched[qi * 8 + v * 2 + 1] = 255; }
      continue;
    }
    const fi = order[qi], i = keepIdx[fi];
    let x = d.minX + d.x0[i] / 20, z = d.minZ + d.z0[i] / 20, y = d.y0[i] / 500;
    let ux = d.ux[i] / 100, uy = d.uy[i] / 100, uz = d.uz[i] / 100;
    let vx = d.vx[i] / 100, vy = d.vy[i] / 100, vz = d.vz[i] / 100;
    const g = growArr[fi];
    if (g !== 1) { // a larger, softer patch about the same centre
      x -= (ux + vx) * (g - 1) / 2; y -= (uy + vy) * (g - 1) / 2; z -= (uz + vz) * (g - 1) / 2;
      ux *= g; uy *= g; uz *= g; vx *= g; vy *= g; vz *= g;
    }
    const p = qi * 12;
    pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
    pos[p + 3] = x + ux; pos[p + 4] = y + uy; pos[p + 5] = z + uz;
    pos[p + 6] = x + ux + vx; pos[p + 7] = y + uy + vy; pos[p + 8] = z + uz + vz;
    pos[p + 9] = x + vx; pos[p + 10] = y + vy; pos[p + 11] = z + vz;
    qx[qi] = Math.min(x, x + ux, x + vx, x + ux + vx);
    const k = kArr[fi], s = qi * 12;
    for (let v = 0; v < 4; v++) {
      col[s + v * 3] = Math.min(255, Math.round((colArr[fi * 3] * k / 2) * 255));
      col[s + v * 3 + 1] = Math.min(255, Math.round((colArr[fi * 3 + 1] * k / 2) * 255));
      col[s + v * 3 + 2] = Math.min(255, Math.round((colArr[fi * 3 + 2] * k / 2) * 255));
    }
    onT[qi] = onArr[fi]; offT[qi] = offArr[fi];
    for (let v = 0; v < 4; v++) {
      const o = qi * 8 + v * 2;
      sched[o] = Math.max(0, Math.min(255, Math.round((onArr[fi] - 12) * 10)));
      sched[o + 1] = Math.max(0, Math.min(255, Math.round((offArr[fi] - 12) * 10)));
    }
  }
  // quads are sorted by P0.x; the running minimum keeps qx monotonic for the binary search
  for (let i = n - 2; i >= 0; i--) if (qx[i] > qx[i + 1]) qx[i] = qx[i + 1];

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('sched', new THREE.BufferAttribute(sched, 2));
  geometry.setAttribute('wcol', new THREE.BufferAttribute(col, 3, true));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, fog: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uT: { value: 12 }, uFade: { value: 0 }, uIntensity: { value: T.intensity },
    }]),
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'citylights-windows';
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 5;

  const lowerBound = (x) => {
    let lo = 0, hi = n;
    while (lo < hi) { const m = (lo + hi) >> 1; if (qx[m] < x) lo = m + 1; else hi = m; }
    return lo;
  };
  const range = { first: 0, count: n };
  return {
    mesh, count: n, range,
    /** draw only quads whose x lies in [xMin, xMax] */
    setXRange(xMin, xMax) {
      const a = lowerBound(xMin - T.maxQuadWidth), b = lowerBound(xMax);
      range.first = a; range.count = Math.max(0, b - a);
      geometry.setDrawRange(a * 6, range.count * 6);
    },
    /** how many quads are lit at axis time t (CPU mirror of the shader, for stats) */
    countLit(t) {
      let c = 0;
      for (let i = 0; i < n; i++) if (t >= onT[i] && t < offT[i]) c++;
      return c;
    },
  };
}
