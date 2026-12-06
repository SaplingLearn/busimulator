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
  if (magic !== 'LIT1') throw new Error('lit-windows.bin: bad magic');
  const n = dv.getUint32(4, true), minX = dv.getFloat32(8, true), minZ = dv.getFloat32(12, true);
  let o = 16;
  const u16 = () => { const a = new Uint16Array(buf, o, n); o += 2 * n; return a; };
  const i16 = () => { const a = new Int16Array(buf, o, n); o += 2 * n; return a; };
  const u8 = () => { const a = new Uint8Array(buf, o, n); o += n; return a; };
  const x0 = u16(), z0 = u16(), y0 = u16();
  const ux = i16(), uy = i16(), uz = i16(), vx = i16(), vy = i16(), vz = i16();
  const on = u8(), off = u8(), mat = u8();
  return { n, minX, minZ, x0, z0, y0, ux, uy, uz, vx, vy, vz, on, off, mat };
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
 * @param buf ArrayBuffer of lit-windows.bin
 * @param T   WINDOWS tunables (citylights.js)
 */
export function buildWindows(buf, T) {
  const d = decodeLitWindows(buf);
  // keep a seeded share of the generator's windows (it lights most of them), per material
  const keepIdx = [];
  const shopOf = new Uint8Array(d.n);
  for (let i = 0; i < d.n; i++) {
    const m = d.mat[i];
    const w = Math.hypot(d.ux[i], d.uz[i]) / 100, y0 = d.y0[i] / 500, h = Math.abs(d.vy[i]) / 100;
    // a ground-floor shopfront: a wide pane (or merged run) starting low
    const shop = (m === 0 || m === 1) && y0 < 1.2 && y0 + h < 5 && w >= T.shopMinWidth;
    shopOf[i] = shop ? 1 : 0;
    if (shop || hash01(i, 91) < T.keep[m]) keepIdx.push(i);
  }
  const n = keepIdx.length;
  const pos = new Float32Array(n * 12);
  const sched = new Uint8Array(n * 8);
  const col = new Uint8Array(n * 12);
  const index = new Uint32Array(n * 6);
  const qx = new Float32Array(n); // each quad's smallest x, for the draw range
  const onT = new Float32Array(n), offT = new Float32Array(n);
  const c = new THREE.Color();
  const palette = LIT_COLORS.map((h) => new THREE.Color(h));
  const leds = T.ledColors.map((h) => new THREE.Color(h));
  const white = new THREE.Color(T.whiteColor), coolWhite = new THREE.Color(LIT_COLORS[3]), shopCol = new THREE.Color(T.shopColor);
  for (let qi = 0; qi < n; qi++) {
    const i = keepIdx[qi];
    const x = d.minX + d.x0[i] / 20, z = d.minZ + d.z0[i] / 20, y = d.y0[i] / 500;
    const ux = d.ux[i] / 100, uy = d.uy[i] / 100, uz = d.uz[i] / 100;
    const vx = d.vx[i] / 100, vy = d.vy[i] / 100, vz = d.vz[i] / 100;
    const p = qi * 12;
    pos[p] = x; pos[p + 1] = y; pos[p + 2] = z;
    pos[p + 3] = x + ux; pos[p + 4] = y + uy; pos[p + 5] = z + uz;
    pos[p + 6] = x + ux + vx; pos[p + 7] = y + uy + vy; pos[p + 8] = z + uz + vz;
    pos[p + 9] = x + vx; pos[p + 10] = y + vy; pos[p + 11] = z + vz;
    qx[qi] = Math.min(x, x + ux, x + vx, x + ux + vx);
    // colour and brightness, chosen once per window
    const m = d.mat[i], r1 = hash01(i, 92), r2 = hash01(i, 93);
    let k = 0.62 + 0.38 * r2;
    if (shopOf[i]) { c.copy(shopCol); k = T.shopBoost; }
    else if (m === 0 || m === 1) { // homes: mostly white, some warm, a few LED colours, some dim
      if (r1 < T.colourShare) { c.copy(leds[Math.floor(r2 * leds.length)]); k = 0.9; }
      else if (r1 < T.colourShare + T.dimShare) { c.copy(palette[1]); k = 0.28 + 0.12 * r2; }
      else if (r1 < 0.62) c.copy(r2 < 0.5 ? white : coolWhite);
      else c.copy(palette[m]);
    } else c.copy(palette[m]);
    if (m === 3 && !shopOf[i]) k *= T.officeGain;
    const s = qi * 12;
    for (let v = 0; v < 4; v++) {
      col[s + v * 3] = Math.min(255, Math.round((c.r * k / 2) * 255));
      col[s + v * 3 + 1] = Math.min(255, Math.round((c.g * k / 2) * 255));
      col[s + v * 3 + 2] = Math.min(255, Math.round((c.b * k / 2) * 255));
    }
    const r = Math.floor(hash01(i, 77) * 256);
    for (let v = 0; v < 4; v++) { const o = qi * 8 + v * 2; sched[o] = d.on[i]; sched[o + 1] = d.off[i]; }
    let on = 12 + d.on[i] / 10;
    if (on < T.lateOn) on = Math.min(T.lateOn, on + T.onSpread * r / 255);
    onT[qi] = on; offT[qi] = 12 + d.off[i] / 10;
    // the shader only needs the final on time: store it in place of the raw one (tenths of an hour)
    for (let v = 0; v < 4; v++) sched[qi * 8 + v * 2] = Math.min(255, Math.round((on - 12) * 10));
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
