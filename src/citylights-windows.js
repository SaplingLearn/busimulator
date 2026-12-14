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
function applyLook(L, d, i, top, r1, r2, rk, out, c, col3, shop, T) {
  const x = d.minX + d.x0[i] / 20 + d.ux[i] / 200, z = d.minZ + d.z0[i] / 20 + d.uz[i] / 200;
  const y = d.y0[i] / 500 + d.vy[i] / 200;
  if (shop && L.shops !== false) { // ground-floor shopfronts keep the common shopfront look
    out.keep = true; c.copy(col3(T.shopColor)); out.k = T.shopBoost; return;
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
  let key = i;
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
  const salt = d.bld[i] * 7919;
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
  out.keep = rg < share && (L.groups ? hash01(i, 95) < (L.within ?? 0.92) : true);
  if (leds && r1 < leds) {
    c.copy(col3(L.ledColors[Math.floor(r2 * L.ledColors.length)]));
  } else if (colors) {
    let acc = 0, pick = colors[0][0];
    const total = colors.reduce((t, e) => t + e[1], 0);
    for (const [h, wgt] of colors) { acc += wgt / total; if (r1 < acc) { pick = h; break; } }
    c.copy(col3(pick));
  } else c.copy(col3(color ?? 0xf2efe6));
  out.k = gain * (1 - jit + jit * (L.groups ? rb : r2) * 2);
  if (L.dim && hash01(i, 97) < L.dim) out.k *= 0.35;
  if (L.offMin) out.off = Math.max(out.off, L.offMin + hash01(i, 96) * 1.2);
  if (L.off) out.off = L.off[0] + (L.off[1] - L.off[0]) * hash01(key, salt, 3);
  if (L.lateShare && hash01(key, salt, 4) < L.lateShare) out.off = Math.max(out.off, L.lateOff ?? 27);
  if (L.on) out.on = L.on[0] + (L.on[1] - L.on[0]) * hash01(key, salt, 5);
  out.grow = L.grow ?? 1;
}

/**
 * @param buf ArrayBuffer of lit-windows.bin
 * @param T   WINDOWS tunables (citylights.js)
 */
export function buildWindows(buf, T) {
  const d = decodeLitWindows(buf);
  const c = new THREE.Color();
  const palette = LIT_COLORS.map((h) => new THREE.Color(h));
  const leds = T.ledColors.map((h) => new THREE.Color(h));
  const white = new THREE.Color(T.whiteColor), coolWhite = new THREE.Color(LIT_COLORS[3]), shopCol = new THREE.Color(T.shopColor);
  const hex = new Map();
  const col3 = (h) => { let v = hex.get(h); if (!v) hex.set(h, (v = new THREE.Color(h))); return v; };

  // per-building looks (T.looks, keyed by OSM id): resolve the building table once
  const lookOf = d.refs.map((r) => T.looks[r] ?? null);
  const topOf = new Float32Array(d.refs.length);
  for (let i = 0; i < d.n; i++) topOf[d.bld[i]] = Math.max(topOf[d.bld[i]], d.y0[i] / 500 + d.vy[i] / 100);

  // pass 1: decide every quad (kept or not, colour, brightness, times, scale)
  const out = { keep: false, k: 1, on: 0, off: 0, grow: 1 };
  const keepIdx = [], kArr = [], onArr = [], offArr = [], growArr = [], colArr = [];
  for (let i = 0; i < d.n; i++) {
    const m = d.mat[i];
    const w = Math.hypot(d.ux[i], d.uz[i]) / 100, y0 = d.y0[i] / 500, h = Math.abs(d.vy[i]) / 100;
    const r1 = hash01(i, 92), r2 = hash01(i, 93), rk = hash01(i, 91);
    out.keep = false; out.grow = 1;
    out.on = 12 + d.on[i] / 10; out.off = 12 + d.off[i] / 10;
    if (out.on < T.lateOn) out.on = Math.min(T.lateOn, out.on + T.onSpread * hash01(i, 77));
    const L = lookOf[d.bld[i]];
    // a ground-floor shopfront: a wide pane (or merged run) starting low
    const shop = (m === 0 || m === 1) && y0 < 1.2 && y0 + h < 5 && w >= T.shopMinWidth;
    if (L) {
      applyLook(L, d, i, topOf[d.bld[i]], r1, r2, rk, out, c, col3, shop, T);
    } else {
      out.keep = shop || rk < T.keep[m];
      out.k = 0.62 + 0.38 * r2;
      if (shop) { c.copy(shopCol); out.k = T.shopBoost; }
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

  const n = keepIdx.length;
  const pos = new Float32Array(n * 12);
  const sched = new Uint8Array(n * 8);
  const col = new Uint8Array(n * 12);
  const index = new Uint32Array(n * 6);
  const qx = new Float32Array(n); // each quad's smallest x, for the draw range
  const onT = new Float32Array(n), offT = new Float32Array(n);
  for (let qi = 0; qi < n; qi++) {
    const i = keepIdx[qi];
    let x = d.minX + d.x0[i] / 20, z = d.minZ + d.z0[i] / 20, y = d.y0[i] / 500;
    let ux = d.ux[i] / 100, uy = d.uy[i] / 100, uz = d.uz[i] / 100;
    let vx = d.vx[i] / 100, vy = d.vy[i] / 100, vz = d.vz[i] / 100;
    const g = growArr[qi];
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
    const k = kArr[qi], s = qi * 12;
    for (let v = 0; v < 4; v++) {
      col[s + v * 3] = Math.min(255, Math.round((colArr[qi * 3] * k / 2) * 255));
      col[s + v * 3 + 1] = Math.min(255, Math.round((colArr[qi * 3 + 1] * k / 2) * 255));
      col[s + v * 3 + 2] = Math.min(255, Math.round((colArr[qi * 3 + 2] * k / 2) * 255));
    }
    onT[qi] = onArr[qi]; offT[qi] = offArr[qi];
    for (let v = 0; v < 4; v++) {
      const o = qi * 8 + v * 2;
      sched[o] = Math.max(0, Math.min(255, Math.round((onArr[qi] - 12) * 10)));
      sched[o + 1] = Math.max(0, Math.min(255, Math.round((offArr[qi] - 12) * 10)));
    }
    const vv = qi * 4, t = qi * 6;
    index[t] = vv; index[t + 1] = vv + 1; index[t + 2] = vv + 2;
    index[t + 3] = vv; index[t + 4] = vv + 2; index[t + 5] = vv + 3;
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
