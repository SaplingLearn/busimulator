// Lit windows: every window quad the building generator knows (public/data/lit-windows.bin, written
// by `python3 tools/make_building_models.py --lights`, see write_lit_bin there), drawn as ONE
// additive mesh. Each quad carries its own switch-on / switch-off times on a 12..36 h axis
// (26 = 2 AM); the shader compares them with the clock, so windows come on through the evening and
// go off through the night one by one, and the whole layer fades with clock.night.
//
// Close up a lit window is not a glowing sheet but the light of its lamps in the room behind the
// pane: the same room, found by the same numbers, that the wall's own shader draws there unlit
// (GLASS_GLSL in src/building-glass.js). The quad lies right on the wall, so sashes and mullions
// modelled in front of it stand in front of the light; those only painted on the wall are left dark
// by the surface shader's mask. From about 60 to 90 m it turns into the plain sheet of its colour
// that a distant window looks like.
//
// What has no window behind it is a lamp, a tube or a lit panel: its light sits in the middle, a tube's along its
// length, and grows dimmer and warmer toward the edge, as it does inside frosted glass (LAMP_SHAPE).
//
// Neon: some shopfronts have a coloured tube round the pane or a blank sign of bent tube in it, an outline, never a
// letter (NEON in neonOf()). It is drawn in the pane's own quad, brighter than the frame, so that the bloom, the wet
// ground and the mist take its colour; neons() gives its light for the lamp map. A tube burns all night.
// Television: a few homes flicker.
//
// They stand in groups by place and by the way they look (src/light-cells.js). Just before the picture is drawn each group that
// is out of it, farther than T.drawDistance, turned away or hidden behind houses is left out; the rest is one multi-draw. No
// allocation from picture to picture.
import { breathe, inSteps } from './baked.js';
import * as THREE from 'three';
import { ATLAS_BANDS, atlasLookupGlsl } from './atlas.js';
import { SHEET, SHEET_BAND, SHEET_WAY, isHall, isShopfront, litRoom, paneNumber } from './glass-sheets.js';
import { GLASS_GLSL, GLASS_KEY, glassRow, glassUniforms, isGlassUnit } from './building-glass.js';
import { isHallPane, surfaceRects, surfaceUniforms, wallNumbers } from './building-surface.js';
import { hash01 } from './citylights-place.js';
import { groupSteps, listCells, orderSteps } from './light-cells.js';
import { sameForAll } from './multi-draw.js';

/** Colours of the generator's lamp materials (LIT_MATERIALS there): warm, soft, neutral, cool. As bright
 *  as its own, but paler: a room lit by them close up should be believable, not orange or blue. */
const LIT_COLORS = [0xdab07e, 0xeacda7, 0xe8e4d2, 0xcfd6db];

/** Ground-floor shopfronts close between these hours (12..36 h axis: 22:00 to 00:30) unless they are
 * one of the late ones (SHOP_LATE_SHARE): a shop storey in a housing block carries its flats' room
 * schedule in the file, which would keep it lit to 2 or 4 AM. */
const SHOP_CLOSE = [22, 24.5], SHOP_LATE_SHARE = 0.12;
function shopHours(out, s) {
  if (out.off > SHOP_CLOSE[1] && hash01(s, 98) >= SHOP_LATE_SHARE) out.off = SHOP_CLOSE[0] + (SHOP_CLOSE[1] - SHOP_CLOSE[0]) * hash01(s, 99);
}

/** Parse lit-windows.bin (see write_lit_bin in tools/make_building_models.py). Metres. */
export async function decodeLitWindows(buf) {
  let b = new Uint8Array(buf);
  if (b[0] === 0x1f && b[1] === 0x8b) { // gzip-wrapped by the generator (a host may have inflated it already)
    b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  }
  if (String.fromCharCode(b[0], b[1], b[2], b[3]) !== 'LIT3') throw new Error('lit-windows.bin: bad magic (rebuild with make_building_models.py --lights)');
  const dv = new DataView(b.buffer, b.byteOffset), n = dv.getUint32(4, true), jl = dv.getUint32(8, true);
  const head = JSON.parse(new TextDecoder().decode(b.subarray(12, 12 + jl)));
  const d = { n, refs: head.refs };
  let o = 12 + jl;
  for (const [name, size, signed] of head.columns) { // stored a byte plane at a time
    const v = new Int32Array(n);
    await breathe();
    for (let k = 0; k < size; k++) for (let i = 0; i < n; i++) v[i] |= b[o + k * n + i] << (8 * k);
    if (signed && size < 4) for (let i = 0, sh = 32 - 8 * size; i < n; i++) v[i] = (v[i] << sh) >> sh;
    d[name] = v;
    o += size * n;
  }
  const scaled = async (unit, ...names) => { for (const k of names) { const a = d[k], b = new Float64Array(n); for (let i = 0; i < n; i++) b[i] = a[i] / unit; d[k] = b; await breathe(); } };
  await scaled(1000, 'x', 'y', 'z', 'ux', 'uy', 'uz', 'vx', 'vy', 'vz', 'bay', 'above', 'storey');
  await scaled(4096, 'u');
  return d;
}
const SHOP_ON = 17;                       // hours: before any dusk
const BAND_PLAIN = 254, BAND_LOOSE = 255; // LIT_PLAIN, LIT_LOOSE there: a window without paint, no window at all
const LAMP_SIZE = 0.57;                   // LIT_LAMP there, metres: what is smaller each way is a lamp

const VERT = /* glsl */ `
attribute vec4 sched;          // on, off (tenths of an hour after 12:00, on the 12..36 h axis), neon (0 none), television (0 none, or a seed)
attribute vec4 wcol;           // linear colour * brightness / 2, share of it seen from far away
attribute vec4 cell;           // metres: along the wall from its start, above the storey's floor, width of a bay, height of the storey
attribute vec4 pane;           // the pane in the same metres, where the wall has none painted
attribute vec4 who;            // row of glassTable (255: no window), building number, direction of the wall (high, low byte)
uniform float uT;              // time of day on the 12..36 h axis
uniform float uFade;           // 0 by day .. 1 at night
uniform float uIntensity;
uniform float uSec;            // seconds, for what flickers
varying vec3 vColor;
flat varying float vFar;
flat varying float vNeon;
flat varying float vLit;       // is it on? 0 .. 1
varying vec2 vAt;
varying vec3 vEye;             // from the eye to here
flat varying vec4 vPane;
flat varying vec4 vWho;        // row, building number, where bay 0 starts along the wall, height of the storey's floor
flat varying vec4 vDim;        // width of a bay, height of the storey, direction of the wall (x, z)
#include <fog_pars_vertex>
void main() {
  float on = 12.0 + sched.x / 10.0;
  float off = 12.0 + sched.y / 10.0;
  float lit = smoothstep(on, on + 0.06, uT) * (1.0 - smoothstep(off - 0.06, off, uT));
  // someone gets up and puts the light on when it has grown too dark in the room, each at another moment (and out at
  // dawn); what is no window comes on slowly with the dusk
  float wait = fract(sin(dot(vec3(sched.xy, who.y), vec3(12.9898, 78.233, 37.719))) * 43758.5453) * 0.9;
  if (abs(sched.x - ${((SHOP_ON - 12) * 10).toFixed(1)}) < 0.5) wait = 0.03; // shops and halls have had their lights on all day: they only take over from the wall's shader
  float come = who.x > 254.5 ? uFade : smoothstep(wait, wait + 0.03, uFade) * (0.4 + 0.6 * uFade);
  float k = lit * come * uIntensity * 2.0;
  vLit = min(1.0, lit * come / (0.4 + 0.6 * uFade));
  vColor = wcol.rgb * k;
  if (sched.w > 0.5) { // the picture cuts from shot to shot, now and then it goes nearly dark
    float t = uSec * 0.55 + sched.w * 7.31, cut = floor(t);
    vec2 h = fract(sin(vec2(cut, cut + 1.0) * 12.9898 + sched.w * 78.233) * 43758.55);
    float show = mix(h.x, h.y, smoothstep(0.93, 1.0, t - cut)) * (0.92 + 0.08 * sin(uSec * 5.0 + sched.w));
    vColor = k * mix(vec3(0.10, 0.17, 0.34), vec3(0.30, 0.36, 0.42), fract(show * 7.3)) * (0.18 + 0.75 * show);
  }
  vNeon = uFade > 0.05 ? sched.z : 0.0;
  vFar = wcol.a;
  float a = ((who.z * 256.0 + who.w) / 65536.0 - 0.5) * 6.283185307179586;
  vDim = vec4(cell.zw, cos(a), -sin(a));
  vAt = cell.xy;
  vEye = position - cameraPosition;
  vPane = pane;
  vWho = vec4(who.x, who.y, dot(vDim.zw, position.xz) - cell.x, position.y - cell.y);
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  // a touch nearer the eye along its own ray, more of it far away where depth gets coarse: never
  // fights with the wall it lies on, and does not move on the screen
  float far = length(mvPosition.xyz);
  mvPosition.xyz *= 1.0 - min(0.3, (0.003 + 1.5e-6 * far * far) / max(far, 0.1));
  gl_Position = max(k, vNeon) < 0.002 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

const FRAG = /* glsl */ `
precision highp int;
uniform float uFade;
uniform sampler2D surfMask;
varying vec3 vColor;
flat varying float vFar;
flat varying float vNeon;
flat varying float vLit;
varying vec2 vAt;
varying vec3 vEye;
flat varying vec4 vPane;
flat varying vec4 vWho;
flat varying vec4 vDim;
#include <fog_pars_fragment>
${GLASS_GLSL}
${GLASS_KEY}${SHEET_WAY}
#define map surfMask
/** A lamp, a tube or a lit panel. at: metres from its middle; size: half its width and height. */
vec3 lampShape(vec2 at, vec2 size) {
  float large = max(size.x, size.y), small = min(size.x, size.y), hot, edge;
  vec2 q = at / max(size, 1e-3);
  if (small < 0.2 && large > 2.4 * small) { // a tube behind its cover
    float a = size.x < size.y ? q.x : q.y, l = (large - abs(size.x < size.y ? at.y : at.x)) / small;
    hot = exp(-a * a * 5.0) * smoothstep(0.0, 1.6, l); edge = 0.34;
  } else if (large < ${(LAMP_SIZE / 2).toFixed(3)}) { hot = exp(-dot(q, q) * 2.6); edge = 0.3; } // a lantern: the bulb in it
  else { // a panel lit from behind: even, a little weaker along its rim
    vec2 e = 1.0 - exp(-(size - abs(at)) / 0.11);
    hot = 0.3 * e.x * e.y; edge = 0.34;
  }
  return mix(vec3(0.95, 0.62, 0.34) * edge, vec3(1.7, 1.62, 1.5), hot);
}
const vec3 NEON[7] = vec3[7](vec3(1.0, 0.11, 0.05), vec3(1.0, 0.10, 0.34), vec3(0.10, 0.72, 1.0), vec3(0.14, 0.24, 1.0), vec3(1.0, 0.42, 0.06), vec3(0.10, 1.0, 0.42), vec3(1.0, 0.72, 0.46));
float neonBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return abs(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r); }
/** Light of the tubes in a pane. at: metres from its middle; size: half its width and height; px: a pixel there. */
vec3 neonLight(vec2 at, vec2 size, float px) {
  int code = int(vNeon + 0.5) - 1, form = code / 8; vec3 tone = NEON[min(code - form * 8, 6)];
  float d = 1e3, tube = 0.011;
  if (form != 1) d = neonBox(at, size - 0.09, 0.07);                                        // round the pane
  vec3 c = vec3(0.0);
  for (int i = 0; i < 2; i++) {
    if (i == 1) { // a sign in the pane: a long ring with a lozenge in it, in another colour than the frame. Never anything that could be read
      if (form < 1) break;
      vec2 b = vec2(min(0.42, size.x * 0.62), 0.2), p = at - vec2(0.0, min(0.35, size.y - b.y - 0.2)); tone = NEON[(code * 3 + 2) % 7];
      float lozenge = abs(abs(p.x) * 0.1 + abs(p.y) * b.x * 0.62 - 0.062 * b.x) / length(vec2(0.1, b.x * 0.62));
      d = min(neonBox(p, b, 0.19), lozenge);
    }
    float line = clamp((tube - d) / px + 0.5, 0.0, 1.0) * min(1.0, 2.0 * tube / px);       // the tube, no matter how thin on the screen
    c += mix(tone, vec3(1.0), 0.09) * (6.5 * line) + tone * (1.5 * exp(-d / 0.04) + 0.3 * exp(-d / 0.2)); // and its light on the glass
  }
  return c * uFade;
}
void main() {
  float f = 0.0;
  #ifdef USE_FOG
    #ifdef FOG_EXP2
      f = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
    #else
      f = smoothstep(fogNear, fogFar, vFogDepth);
    #endif
  #endif
  vec3 col = vColor * vFar;
  vec2 atX = dFdx(vAt), atY = dFdy(vAt);
  const int glassLevel = GLASS_LEVEL;
  float dist = length(vEye);
  if (vWho.x > 254.5) col *= lampShape(vAt, vDim.xy);
  if (vNeon > 0.5) { // from afar as much light as all of it together
    vec2 size = max(vPane.zw - vPane.xy, 0.1);
    int code = int(vNeon + 0.5) - 1;
    col += NEON[min(code - code / 8 * 8, 6)] * (uFade * min(0.62 * (size.x + size.y) / (size.x * size.y), 1.2));
  }
  float near = glassLevel < 1 || vWho.x > 254.5 ? 0.0 : glassLevel > 1 ? 1.0 - smoothstep(60.0, 90.0, dist) : 1.0 - smoothstep(35.0, 50.0, dist);
  if (near > 0.0) {
    GlassAt a;
    a.band = int(vWho.x + 0.5);
    a.bay = vDim.x; a.storey = vDim.y; a.home = 1.0 - mod(vWho.y, 2.0);
    float up = floor(vAt.y / a.storey); // a plate of light may cover several storeys
    a.p = vec2(vAt.x, vAt.y - up * a.storey);
    a.key = glassKey(vWho.z, vWho.w + up * a.storey, vWho.y);
    vec3 T = vec3(vDim.z, 0.0, vDim.w), V = vEye / dist;
    a.V = vec3(dot(V, T), V.y, -abs(dot(V, vec3(-T.z, 0.0, T.x))));
    a.V.z = min(a.V.z, -0.004); a.eye = dist; a.built = vLit * glassInsideInfo.w; a.at = cameraPosition + vEye; a.T = T.xz;
    a.px = max(length(vec2(atX.x, atY.x)), length(vec2(atX.y, atY.y))) * 1.15;
    float glass = 1.0;
    if (a.band < ${ATLAS_BANDS}) { // painted sash bars and frames stay dark
      vec2 vMapUv = vec2(a.p.x / a.bay, (float(a.band) + 1.0 - clamp(a.p.y / a.storey, 0.004, 0.996)) / ${ATLAS_BANDS.toFixed(1)});
      vec2 uvX = vec2(atX.x / a.bay, -atX.y / a.storey / ${ATLAS_BANDS.toFixed(1)}), uvY = vec2(atY.x / a.bay, -atY.y / a.storey / ${ATLAS_BANDS.toFixed(1)});
      ${atlasLookupGlsl(ATLAS_BANDS).replace('dFdx(atlasUv)', 'uvX').replace('dFdy(atlasUv)', 'uvY')}
      glass = textureGrad(surfMask, atlasUv, atlasDx, atlasDy).r;
    }
    if (glass > 0.004) {
      int sheet = a.band - ${SHEET_BAND};                             // glass without paint: the quad is the pane, vAt along the wall and above the ground
      GlassPane w;
      if (sheet >= 0) w = glassSheet(a, vPane.zw - vPane.xy, vAt - vPane.xy, vAt, sheet, vWho.y, glassWay(T.xz) * 97.0);
      else w = glassFind(a, vPane);
      if (sheet != 0 && sheet != 7) glassReal(a, w);
      vec3 room = sheet == 0 ? vColor * vFar : sheet == 7 ? vColor * 0.5 * (1.0 - 0.3 * smoothstep(0.55, 1.0, fract(vAt.y / 0.05)) * (1.0 - smoothstep(0.012, 0.04, a.px)))
        #if GLASS_LEVEL > 1
        : glassBehind(a, w, vec3(0.0), vec3(0.0), vec3(0.0), vColor, vec3(0.0));
        #else // the light of the room alone: more of it above, less toward the sides
        : mix(vColor * vec3(0.62, 0.45, 0.28) * (0.42 + 0.5 * smoothstep(0.0, 1.0, (w.at.y - w.rect.y) / max(w.rect.w - w.rect.y, 0.1))) * (1.0 - 0.3 * abs(2.0 * (w.at.x - w.rect.x) / max(w.rect.z - w.rect.x, 0.1) - 1.0)), a.real.rgb, a.real.a);
        #endif
      // the reveal catches a little of it
      room = mix(room, vColor * vec3(0.21, 0.165, 0.12) * (1.0 - 0.45 * w.deep), w.side);
      if (vNeon > 0.5) room += neonLight(vAt - 0.5 * (vPane.xy + vPane.zw), 0.5 * (vPane.zw - vPane.xy), max(a.px, 1e-4)) * (1.0 - 0.75 * w.side);
      col = mix(col, room * glass, near);
    } else col *= 1.0 - near;
  }
  gl_FragColor = vec4(col * (1.0 - f), 1.0);
}`;

/**
 * A landmark's own night look (see WINDOWS.looks in citylights.js). Fields, all optional:
 *   share          lit share of its windows (default 0.5)
 *   color          hex, or colors: [[hex, weight], ...]
 *   gain           brightness (default 1); jitter: random brightness spread (default 0.15)
 *   groups: 'floor' | 'bay' | 'block'   windows decide together: per floor and face, per bay
 *                  column and face, or per block (face and blockHeight m of storeys)
 *   bayWidth, blockHeight   metres; blockBreaks: heights where one block ends and the next begins
 *   low: [y, gain, share, hex, off]   below y metres: brighter, and this share; its own colour and hour
 *   thinUp         share falls by this fraction from the ground to the top
 *   brightShare, brightGain a share of groups is brighter
 *   off: [from, to] or offMin   switch-off time (12..36 h axis) override or minimum
 *   lateShare, lateOff      this share stays on until lateOff
 *   zones: [ { x0, x1, z0, z1, y1?, share, color, gain } ]   world boxes with their own look (first match)
 *   crown: [depth m, hex, gain, off]   windows within depth of the building's top: all lit
 *   grow           brighter by the area of a quad this much larger each way (softer, larger patches from afar)
 *   leds, ledColors  share of coloured windows and their colours
 *   dim            share of windows that are only a soft glow
 *   shops: false   ground-floor shopfront panes follow this look too (default: the common shop look)
 *   zones may also give y0 and jitter
 */
function applyLook(L, d, i, s, salt, top, r1, r2, rk, out, c, col3, shop, T) {
  const x = d.x[i] + d.ux[i] / 2, z = d.z[i] + d.uz[i] / 2, y = d.y[i] + d.vy[i] / 2;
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
  let key = s, off = L.off;
  if (L.groups) {
    const face = Math.round(Math.atan2(d.uz[i], d.ux[i]) / (Math.PI / 6));
    if (L.groups === 'floor') key = face * 1000 + Math.floor(y / 3.6);
    else if (L.groups === 'block') key = face * 1000 + (L.blockBreaks ? L.blockBreaks.filter((b) => y >= b).length : Math.floor(y / (L.blockHeight ?? 14)));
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
    if (L.low[4] != null) off = [L.low[4], L.low[4]];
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
  if (off) out.off = off[0] + (off[1] - off[0]) * hash01(key, salt, 3);
  if (L.lateShare && hash01(key, salt, 4) < L.lateShare) out.off = Math.max(out.off, L.lateOff ?? 27);
  if (L.on) out.on = L.on[0] + (L.on[1] - L.on[0]) * hash01(key, salt, 5);
  out.grow = L.grow ?? 1;
}

/**
 * How bright quad i is from far away, 0..1, against its colour: a quad that covers the whole sheet of
 * glass (lit_rects() in the generator) shines like the smaller window rectangle registered in it.
 */
function litShare(d, i) {
  const win = surfaceRects.windows[d.band[i]], glass = surfaceRects.glazing[d.band[i]];
  if (!win?.length || !glass?.length) return 1;
  const h = surfaceRects.cell[1], area = (rs) => rs.reduce((a, r) => a + (r[2] - r[0]) * (r[3] - r[1]), 0);
  const box = (rs) => [Math.min(...rs.map((r) => r[0])), Math.min(...rs.map((r) => r[1])), Math.max(...rs.map((r) => r[2])), Math.max(...rs.map((r) => r[3]))];
  const w = box(win), g = box(glass), top = (1 - (d.above[i] + d.vy[i]) / d.storey[i]) * h, foot = (1 - d.above[i] / d.storey[i]) * h;
  const off = (r) => Math.abs(r[1] - top) + Math.abs(r[3] - foot);
  if (off(g) > 0.4 * off(w)) return 1;
  // a run of bays lit as one plate was one before, a single window was not
  const run = Math.hypot(d.ux[i], d.uz[i]) > d.bay[i] * 1.02;
  return Math.min(1, run ? (w[3] - w[1]) / (g[3] - g[1]) : area(win) / Math.max(1, area(glass.length > win.length ? [g] : glass)));
}

/** wallNumbers() of the wall quad i lies on. */
function numbersOf(d, i) {
  const w = Math.hypot(d.ux[i], d.uz[i]) * Math.sign(d.vy[i]) || 1;
  return wallNumbers(d.x[i] + d.ux[i] / 2, d.z[i] + d.uz[i] / 2, -d.uz[i] / w, d.ux[i] / w, d.band[i] === BAND_PLAIN);
}
const isHome = (d, i) => numbersOf(d, i)[0] % 2 === 0;

/**
 * What the shader needs to find the room behind quad i: where it is on its storey (GLASS_GLSL's wall
 * axes), or, on glass without paint, a storey made up round it.
 */
function placeOnWall(d, i, shop, cell, pane, who, qi) {
  const band = d.band[i], o = qi * 16;
  const w = Math.hypot(d.ux[i], d.uz[i]), h = d.vy[i];
  if (band === BAND_LOOSE) { // a lamp: where on it, from its middle, and half its size
    const a = Math.hypot(d.ux[i], d.uy[i], d.uz[i]) / 2, b = Math.hypot(d.vx[i], h, d.vz[i]) / 2;
    for (let v = 0; v < 4; v++) cell.set([v === 1 || v === 2 ? a : -a, v > 1 ? b : -b, a, b], o + v * 4);
    return;
  }
  const row = band, bay = d.bay[i], storey = d.storey[i], x0 = d.u[i] * bay, y0 = d.above[i];
  if (band === BAND_PLAIN) {
    placeOnSheet(d, i, shop, cell, pane, who, o);
    return;
  }
  const [number, turn] = numbersOf(d, i);
  const along = Math.sign(h) * w; // (a quad wound the other way up runs right to left)
  for (let v = 0; v < 4; v++) {
    const c = o + v * 4;
    cell[c] = x0 + (v === 1 || v === 2 ? along : 0);
    cell[c + 1] = y0 + (v > 1 ? h : 0);
    cell[c + 2] = bay;
    cell[c + 3] = storey;
    pane[c] = Math.min(x0, x0 + along);
    pane[c + 1] = Math.min(y0, y0 + h);
    pane[c + 2] = Math.max(x0, x0 + along);
    pane[c + 3] = Math.max(y0, y0 + h);
    who[c] = row; who[c + 1] = number; who[c + 2] = turn >> 8; who[c + 3] = turn & 255;
  }
}

/** Does quad i lie on plain glass with a hall behind it, which the walls' shader lights? (Prisms, painted blinds and the like do not count.) */
function onHallPane(d, i) {
  if (isHall(d.refs[d.bld[i]])) return true;
  let n = 0;
  for (const s of [0.12, 0.5, 0.88]) for (const t of [0.3, 0.7]) if (isHallPane(d.x[i] + d.ux[i] * s, d.y[i] + d.vy[i] * t, d.z[i] + d.uz[i] * s)) n++;
  return n > 2;
}
/**
 * A whole front lit as one run counts as plain glass when its middle happens to meet the door (settle_lit in
 * tools/make_building_models.py). If the front is painted it gets the storey of the painted runs round the corner.
 */
function joinPaintedRuns(d) {
  const of = Array.from({ length: d.refs.length }, () => []); // the quads of each building
  for (let i = 0; i < d.n; i++) of[d.bld[i]].push(i);
  for (let i = 0; i < d.n; i++) {
    const w = Math.hypot(d.ux[i], d.uz[i]);
    if (d.band[i] !== BAND_PLAIN || w < 5 || onHallPane(d, i)) continue;
    for (const j of of[d.bld[i]]) {
      if (!glassRow(d.band[j]) || Math.abs(d.y[j] - d.y[i]) > 0.3 || Math.abs(d.vy[j] - d.vy[i]) > 0.3) continue;
      const bays = Math.max(1, Math.round(w / d.bay[j]));
      d.band[i] = d.band[j]; d.bay[i] = w / bays; d.u[i] = d.vy[i] > 0 ? 0 : bays; d.above[i] = d.above[j]; d.storey[i] = d.storey[j];
      break;
    }
  }
}

/** A pane without paint, as src/glass-sheets.js numbers it by day: the same room behind it. */
const sheetOf = (d, i, home) => litRoom(d.refs[d.bld[i]], Math.hypot(d.ux[i], d.uz[i]), Math.abs(d.vy[i]), Math.min(d.y[i], d.y[i] + d.vy[i]), home);
function placeOnSheet(d, i, shop, cell, pane, who, o) {
  const [number, turn] = numbersOf(d, i), a = (turn / 65536 - 0.5) * 2 * Math.PI, tx = Math.cos(a), tz = -Math.sin(a);
  const x0 = d.x[i] * tx + d.z[i] * tz, x1 = x0 + d.ux[i] * tx + d.uz[i] * tz, y0 = d.y[i], y1 = y0 + d.vy[i];
  const L = Math.min(x0, x1), R = Math.max(x0, x1), lo = Math.min(y0, y1), hi = Math.max(y0, y1);
  let room = shop && isShopfront(d.refs[d.bld[i]]) ? SHEET.shop : sheetOf(d, i, number % 2 === 0);
  if (room === SHEET.lobby && hi - lo < 0.9) room = SHEET.plain; // (only what is no pane gets here:) prisms over a shop window glow as a whole
  const own = paneNumber((L + R) / 2, (lo + hi) / 2, -tz, tx);
  for (let v = 0; v < 4; v++) {
    const c = o + v * 4;
    cell.set([v === 1 || v === 2 ? x1 : x0, v > 1 ? y1 : y0, R - L, hi - lo], c);
    pane.set([L, lo, R, hi], c);
    who.set([SHEET_BAND + room, own, turn >> 8, turn & 255], c);
  }
}

/**
 * The neon of a shop's pane, as NEON and neonLight() read it: 0 none, else 1 + colour + 8 * form (0 a tube round the
 * pane, 1 a sign in it, 2 both). A front decides as a whole: what lies within 7 m on one face of a building.
 * Which fronts have any is ours, by a hash: nothing here was surveyed.
 */
const NEON_SHARE = 0.34, NEON_FRONT = 7;
export const NEON_COLOR = [0xff5c40, 0xff5a9e, 0x59dcff, 0x6787ff, 0xffad46, 0x59ffad, 0xffdcb5]; // the same tones, for the light they throw (sRGB)
function neonOf(d, i, salt, out) {
  const w = Math.hypot(d.ux[i], d.uz[i]), h = Math.abs(d.vy[i]);
  out.code = 0;
  if (w < 0.8 || w > 6 || h < 1.1 || d.y[i] < -0.5) return out;
  const ux = d.ux[i] / w, uz = d.uz[i] / w, along = (d.x[i] + d.ux[i] / 2) * ux + (d.z[i] + d.uz[i] / 2) * uz;
  const front = Math.floor(along / NEON_FRONT) * 8 + Math.round(Math.atan2(uz, ux) / (Math.PI / 4)) + 4;
  if (hash01(front, salt, 11) >= NEON_SHARE) return out;
  const form = Math.floor(hash01(front, salt, 13) * 3), colour = Math.floor(hash01(front, salt, 12) * NEON_COLOR.length);
  // a sign hangs in one pane of a front, not in all of them
  const sign = form > 0 && w > 1.0 && hash01(Math.round(along * 2), salt, 14) < 0.5;
  if (form === 1 && !sign) return out;
  out.code = 1 + colour + 8 * (form === 1 ? 1 : sign ? 2 : 0); out.colour = colour; out.front = front;
  return out;
}

/** The four corners of quad i. */
export function corners(d, i, out, o) {
  const x = d.x[i], y = d.y[i], z = d.z[i], ux = d.ux[i], uy = d.uy[i], uz = d.uz[i], vx = d.vx[i], vy = d.vy[i], vz = d.vz[i];
  out[o] = x; out[o + 1] = y; out[o + 2] = z;
  out[o + 3] = x + ux; out[o + 4] = y + uy; out[o + 5] = z + uz;
  out[o + 6] = x + ux + vx; out[o + 7] = y + uy + vy; out[o + 8] = z + uz + vz;
  out[o + 9] = x + vx; out[o + 10] = y + vy; out[o + 11] = z + vz;
}

/** Drawn as a list of runs: three.js takes it for a BatchedMesh, whose textures its shader does not ask for (as src/trees/forest.js does). */
class WindowMesh extends THREE.Mesh {
  constructor(geometry, material, groups, reach) {
    super(geometry, material);
    this.isBatchedMesh = true;
    this._colorsTexture = this._matricesTexture = this._indirectTexture = null;
    this._multiDrawStarts = new Int32Array(groups.count); this._multiDrawCounts = new Int32Array(groups.count); this._multiDrawCount = 0;
    sameForAll.set(this._multiDrawCounts, geometry);
    this.groups = groups; this.reach = reach; this.hidden = null; // hidden(x, y, z, r): behind houses (src/culling.js)
    this.quads = 0;
    this._planes = new Float64Array(24); this._m = new THREE.Matrix4();
    this.frustumCulled = false; this.matrixAutoUpdate = false;
  }
  onBeforeRender(renderer, scene, camera) {
    const e = this._m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).elements, P = this._planes, S = this._multiDrawStarts, C = this._multiDrawCounts;
    for (let p = 0; p < 6; p++) { // left, right, bottom, top, near, far
      const c = p >> 1, s = p & 1 ? -1 : 1, o = p * 4, a = e[3] + s * e[c], b = e[7] + s * e[4 + c], q = e[11] + s * e[8 + c], l = Math.hypot(a, b, q) || 1;
      P[o] = a / l; P[o + 1] = b / l; P[o + 2] = q / l; P[o + 3] = (e[15] + s * e[12 + c]) / l;
    }
    const w = camera.matrixWorld.elements, n = listCells(this.groups, w[12], w[14], P, this.reach, this.hidden, 0, S, C);
    this.quads = 0;
    for (let k = 0; k < n; k++) { this.quads += C[k]; S[k] *= 24; C[k] *= 6; }
    this._multiDrawCount = n;
  }
}

/**
 * @param buf    ArrayBuffer of lit-windows.bin; the buildings must be loaded (wallNumbers)
 * @param T      WINDOWS tunables (citylights.js)
 */
export async function buildWindows(buf, T) {
  const d = await decodeLitWindows(buf);
  for (let i = 0; i < d.n; i++) if (d.band[i] === BAND_LOOSE && Math.abs(d.vy[i]) > 1.2 && Math.hypot(d.ux[i], d.uz[i]) > 1 && isHall(d.refs[d.bld[i]])) d.band[i] = BAND_PLAIN;
  joinPaintedRuns(d);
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
  // building) then leaves every other window's on/off, colour and brightness as they were. Rounded to
  // half a metre, so that moving a pane in or out of its reveal does not change them either
  const saltOf = d.refs.map((r) => { let h = 7919; for (let k = 0; k < r.length; k++) h = Math.imul(h ^ r.charCodeAt(k), 16777619); return h; });
  const seedOf = (i) => Math.imul(Math.round((d.x[i] + d.ux[i] / 2) * 2), 73856093) ^ Math.imul(Math.round((d.z[i] + d.uz[i] / 2) * 2), 19349663)
    ^ Math.imul(Math.round((d.y[i] + d.vy[i] / 2) * 2), 83492791) ^ Math.imul(Math.round(Math.hypot(d.ux[i], d.uz[i]) * 4), 2246822519);
  const topOf = new Float32Array(d.refs.length);
  for (let i = 0; i < d.n; i++) topOf[d.bld[i]] = Math.max(topOf[d.bld[i]], d.y[i] + d.vy[i]);

  // pass 1: decide every quad (kept or not, colour, brightness, times, scale)
  const out = { keep: false, k: 1, on: 0, off: 0, grow: 1 };
  const keepIdx = [], kArr = [], onArr = [], offArr = [], growArr = [], colArr = [], shopArr = [], neonArr = [], tvArr = [];
  const tube = { code: 0, colour: 0, front: 0 }, fronts = new Map();
  for (let i = 0; i < d.n; i++) {
    if (!(i & 255)) await breathe();
    const m = d.mat[i];
    const w = Math.hypot(d.ux[i], d.uz[i]), y0 = d.y[i], h = Math.abs(d.vy[i]);
    const s = seedOf(i);
    const r1 = hash01(s, 92), r2 = hash01(s, 93), rk = hash01(s, 91);
    out.keep = false; out.grow = 1; tube.code = 0;
    out.on = 12 + d.on[i] / 10; out.off = 12 + d.off[i] / 10;
    // lamps, strips of light and score boards (no window behind them): all on together, as they are
    const lamp = d.band[i] === BAND_LOOSE && (m === 2 || Math.max(w, h) < LAMP_SIZE);
    if (!lamp && out.on < T.lateOn) out.on = Math.min(T.lateOn, out.on + T.onSpread * hash01(s, 77));
    const L = lookOf[d.bld[i]];
    // a ground-floor shopfront: painted as one, a wide pane (or merged run) starting low, or the glass
    // at the side of a shop's set-back door
    const own = isGlassUnit(d.band[i], d.u[i]); // a shop told apart: all its panes, up a flight or below the pavement, with its own hours
    const shop = own || (m === 0 || m === 1) && y0 < 1.2 && y0 + h < 5
      && (w >= T.shopMinWidth || glassRow(d.band[i]) === 'shop' || (m === 1 && d.band[i] === BAND_PLAIN && y0 < 0.8 && h > 1.9));
    if (lamp) {
      out.keep = true; out.k = 1; c.copy(palette[m]);
    } else if (L) {
      applyLook(L, d, i, s, saltOf[d.bld[i]], topOf[d.bld[i]], r1, r2, rk, out, c, col3, shop, T);
    } else {
      out.keep = shop || rk < T.keep[m];
      out.k = 0.62 + 0.38 * r2;
      if (shop) { c.copy(shopCol); out.k = T.shopBoost; if (!own) shopHours(out, s); }
      else if ((m === 0 || m === 1) && !isHome(d, i)) c.copy(palette[r1 < 0.6 ? 2 : m]); // the lamps of an institution
      else if (m === 0 || m === 1) { // homes: mostly white, some warm, a few LED colours, some dim
        if (r1 < T.colourShare) { c.copy(leds[Math.floor(r2 * leds.length)]); out.k = 0.6; }
        else if (r1 < T.colourShare + T.dimShare) { c.copy(palette[1]); out.k = 0.28 + 0.12 * r2; }
        else if (r1 < 0.62) c.copy(r2 < 0.5 ? white : coolWhite);
        else c.copy(palette[m]);
      } else c.copy(palette[m]);
      if (m === 3 && !shop) out.k *= T.officeGain;
    }
    // a house door and the light over it: one warm lamp in the hall
    if (m === 0 && d.band[i] === BAND_PLAIN && !shop && (h > 1.9 || h < 0.9)) { c.copy(palette[1]); out.k = 0.45 + 0.15 * r2; }
    // a hall behind plain glass is one room: the wall's own shader lights it as a whole, by day and by night
    if (d.band[i] === BAND_PLAIN && !(shop && isShopfront(d.refs[d.bld[i]])) && sheetOf(d, i, isHome(d, i)) === SHEET.lobby && onHallPane(d, i)) continue;
    if (!out.keep) continue;
    if (shop || glassRow(d.band[i]) === 'hall') out.on = SHOP_ON;
    // no two rooms have quite the same bulb
    const home = !lamp && !shop && d.band[i] !== BAND_LOOSE && (m === 0 || m === 1) && (!L || L.dim > 0) && isHome(d, i);
    if (home) { const t = hash01(s, 90) * 2 - 1; c.r *= 1 + 0.05 * t; c.g *= 1 - 0.02 * t; c.b *= 1 - 0.2 * t; }
    if (shop && (!L || L.neon)) {
      neonOf(d, i, saltOf[d.bld[i]], tube);
      if (tube.code) {
        c.multiplyScalar(0.6); // where tubes glow the lamps are turned down, or their colour would drown
        const k = `${d.bld[i]}|${tube.front}`, w1 = 1 / w, f = fronts.get(k) ?? { x: 0, z: 0, n: 0, colour: tube.colour, y: 0 };
        f.x += d.x[i] + d.ux[i] / 2 - d.uz[i] * w1 * Math.sign(d.vy[i]); f.z += d.z[i] + d.uz[i] / 2 + d.ux[i] * w1 * Math.sign(d.vy[i]); f.y += y0 + h / 2; f.n++; fronts.set(k, f);
      }
    }
    neonArr.push(tube.code); tvArr.push(home && out.k > 0.4 && hash01(s, 89) < T.tvShare ? 1 + Math.floor(hash01(s, 88) * 254) : 0);
    keepIdx.push(i); kArr.push(out.k); onArr.push(out.on); offArr.push(out.off); growArr.push(out.grow);
    colArr.push(c.r, c.g, c.b);
    shopArr.push(shop);
  }

  const n = keepIdx.length;
  const pos = new Float32Array(n * 12);
  const sched = new Uint8Array(n * 16);
  const col = new Uint8Array(n * 16).fill(255);
  const cell = new Float32Array(n * 16), pane = new Float32Array(n * 16), who = new Uint8Array(n * 16).fill(255);
  const index = new Uint32Array(n * 6);
  const raw = new Float32Array(n * 12);
  for (let k = 0; k < n; k++) corners(d, keepIdx[k], raw, k * 12);
  const order = await inSteps(orderSteps(raw, n));
  const onT = new Float32Array(n), offT = new Float32Array(n);
  await breathe();
  for (let qi = 0; qi < n; qi++) {
    if (!(qi & 255)) await breathe();
    const vv = qi * 4, t = qi * 6;
    index[t] = vv; index[t + 1] = vv + 1; index[t + 2] = vv + 2;
    index[t + 3] = vv; index[t + 4] = vv + 2; index[t + 5] = vv + 3;
    const fi = order[qi], i = keepIdx[fi];
    placeOnWall(d, i, shopArr[fi], cell, pane, who, qi);
    corners(d, i, pos, qi * 12);
    const k = kArr[fi] * growArr[fi] ** 2, s = qi * 16, share = Math.round(litShare(d, i) * 255);
    for (let v = 0; v < 4; v++) {
      col[s + v * 4] = Math.min(255, Math.round((colArr[fi * 3] * k / 2) * 255));
      col[s + v * 4 + 1] = Math.min(255, Math.round((colArr[fi * 3 + 1] * k / 2) * 255));
      col[s + v * 4 + 2] = Math.min(255, Math.round((colArr[fi * 3 + 2] * k / 2) * 255));
      col[s + v * 4 + 3] = share;
    }
    onT[qi] = onArr[fi]; offT[qi] = offArr[fi];
    for (let v = 0; v < 4; v++) {
      const o = qi * 16 + v * 4;
      sched[o] = Math.max(0, Math.min(255, Math.round((onArr[fi] - 12) * 10)));
      sched[o + 1] = Math.max(0, Math.min(255, Math.round((offArr[fi] - 12) * 10)));
      sched[o + 2] = neonArr[fi]; sched[o + 3] = tvArr[fi];
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geometry.setAttribute('sched', new THREE.BufferAttribute(sched, 4));
  geometry.setAttribute('wcol', new THREE.BufferAttribute(col, 4, true));
  geometry.setAttribute('cell', new THREE.BufferAttribute(cell, 4));
  geometry.setAttribute('pane', new THREE.BufferAttribute(pane, 4));
  geometry.setAttribute('who', new THREE.BufferAttribute(who, 4));
  geometry.setIndex(new THREE.BufferAttribute(index, 1));

  const material = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, fog: true,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.FrontSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
      uT: { value: 12 }, uFade: { value: 0 }, uSec: { value: 0 }, uIntensity: { value: T.intensity },
    }]),
  });
  for (const k of ['glassTable', 'roomSheet', 'glassInside', 'glassInsideInfo', 'glassFronts', 'glassFrontsAt', 'frontSheet', 'frontDay', 'frontEve', 'frontAlw']) material.uniforms[k] = glassUniforms[k]; // shared, not copies
  for (const k of ['surfMask']) material.uniforms[k] = surfaceUniforms[k];
  const mesh = new WindowMesh(geometry, material, await inSteps(groupSteps(pos, n)), T.drawDistance);
  mesh.name = 'citylights-windows';
  mesh.renderOrder = 5;

  return {
    mesh, count: n,
    /** the shop fronts with neon: { x, y, z } a metre before the glass, its colour */
    neons: [...fronts.values()].map((f) => ({ x: f.x / f.n, y: f.y / f.n, z: f.z / f.n, color: NEON_COLOR[f.colour] })),
    /** how many quads are lit at axis time t (CPU mirror of the shader, for stats) */
    countLit(t) {
      let c = 0;
      for (let i = 0; i < n; i++) if (t >= onT[i] && t < offT[i]) c++;
      return c;
    },
  };
}
