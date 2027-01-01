// How the vehicles are shaded: lacquer, glass, lamps, tyres, grilles, shut lines. src/vehicles.js has the meshes and the
// data, src/vehicle-bodies.js the shapes; what is small, or lies behind something clear, is worked out here for the pixel
// instead of being modelled: the reflector and the lenses behind a lamp's cover, the slats of a grille and the dark
// behind them, the tread, the brake disc, the two rounded edges of a shut line and the gap between them.
//
// Surface classes (CLS in src/vehicle-bodies.js, aMat.x). Most take their colour from aCol; these read it as numbers:
//   face   8  a wheel seen from the side (middle, far): aCol.rg the place in it
//   seam  10  aCol.r across the line (0 .. 1, the gap in the middle; -1 .. 0 of an edge that rolls inward), g the grey of a part that is
//             not painted, b 1 on lacquer
//   head  11  aCol.rg the place in the lamp (inner to outer end, foot to top), b which kind
//   tail  12  the same
//   grille 14 aCol.r the tone of its slats, b which kind
//   pane   2  of a middle body: aCol.r the belt, g the window's top (height / 4 m), b where the front seat stands
//   dial  17  the instruments before the driver (vehDial below)
//   badge 16  letters, emblems, plates, stickers (src/car-badges.js): aCol.rg the place on it, b which; close and middle bodies only
//   person 15 who sits in it (src/vehicle-people.js): aCol.rg the place on the part, b which part of whom
// aMat.y: the paint code, plus 4 x the number of the panel (PANEL).
import * as THREE from 'three';
import { glassUniforms } from './building-glass.js';
import { CLOUD_GLSL, cloudUniforms } from './clouds.js';
import { PEOPLE_GLSL } from './vehicle-people.js';
import { BADGE_FRAG, BADGE_PARS, BADGE_VERT } from './car-badges.js';
import { DIAL, WHEEL_TILT } from './vehicle-bodies.js';
import { WHEEL_GLSL } from './car-wheels.js';
import { meltBeforeLens } from './lens-way.js';

const VERT_PARS = /* glsl */`#include <common>
#if defined(VEH_FAR)
uniform highp sampler2D uShapes;
attribute vec4 i0; attribute vec4 i1; attribute vec4 i2; attribute vec4 i3; attribute float iShape;
#else
uniform highp sampler2D uVData;
attribute vec4 aCol; attribute vec4 aMat;
uniform vec4 uDoor; // its doors: the hinge (x of the right one, z), how far the left and the right one are open, rad
uniform vec4 uWheel; // the steering wheel of the player's car: its middle, how far it is turned
#endif
centroid varying vec4 vCol; centroid varying vec3 vLoc; centroid varying vec3 vWorld; flat varying vec3 vSeed;
flat varying vec4 vKind; flat varying vec4 vInst; flat varying float vFade; flat varying vec4 vStreet; flat varying vec4 vLack; flat varying vec4 vWho;`;
const VERT_DATA = /* glsl */`
#if defined(VEH_FAR)
  vec4 d0 = i0, d1 = i1, d2 = i2, d3 = i3;
  ivec2 vAt = ivec2(gl_VertexID * 2, int(iShape + 0.5));
  vec4 s0 = texelFetch(uShapes, vAt, 0), s1 = texelFetch(uShapes, vAt + ivec2(1, 0), 0);
  vec3 vehPos = s0.xyz;
  int packN = int(s1.w); vec3 vehNor = normalize(vec3(float(packN & 255), float((packN >> 8) & 255), float((packN >> 16) & 255)) / 127.0 - 1.0);
  int packM = int(s0.w); vec4 aMat = vec4(float(packM & 15), float((packM >> 4) & 3), float((packM >> 6) & 15), float((packM >> 10) & 255));
  vec4 aCol = vec4(s1.rgb, 1.0);
#else
  int vw = textureSize(uVData, 0).x, vj = int(getIndirectIndex(gl_DrawID)) * 4;
  vec4 d0 = texelFetch(uVData, ivec2(vj % vw, vj / vw), 0), d1 = texelFetch(uVData, ivec2((vj + 1) % vw, (vj + 1) / vw), 0), d2 = texelFetch(uVData, ivec2((vj + 2) % vw, (vj + 2) / vw), 0), d3 = texelFetch(uVData, ivec2((vj + 3) % vw, (vj + 3) / vw), 0);
  vec3 vehPos = position, vehNor = normal;
#endif
  vec3 vehLoc = vehPos; // (where it is on the car while nothing is moved)
#ifndef VEH_FAR
  if (aMat.z > 15.5 && d0.a > 127.5) { // a part that moves, of the player's car
    int part = int(aMat.z / 16.0);
    if (part == 1) {
      vec3 k = vec3(0.0, WHEEL_TILT_S, WHEEL_TILT_C), v = vehPos - uWheel.xyz; float c = cos(uWheel.w), s = sin(uWheel.w);
      vehPos = uWheel.xyz + v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); vehNor = vehNor * c + cross(k, vehNor) * s + k * dot(k, vehNor) * (1.0 - c);
    } else {
      float a = vehPos.x < 0.0 ? -uDoor.z : uDoor.w, c = cos(a), s = sin(a); vec2 h = vec2(sign(vehPos.x) * uDoor.x, uDoor.y), v = vehPos.xz - h;
      if (uDoor.x < 0.0) { // (one that opens upward, about the edge of the roof: x is given as less than nothing, and y is its height)
        a = vehPos.x < 0.0 ? -uDoor.z : uDoor.w; c = cos(a); s = sin(a); h = vec2(sign(vehPos.x) * -uDoor.x, uDoor.y); v = vehPos.xy - h;
        vehPos.xy = h + vec2(v.x * c - v.y * s, v.x * s + v.y * c); vehNor.xy = vec2(vehNor.x * c - vehNor.y * s, vehNor.x * s + vehNor.y * c);
      } else { vehPos.xz = h + vec2(v.x * c + v.y * s, v.y * c - v.x * s); vehNor.xz = vec2(vehNor.x * c + vehNor.z * s, vehNor.z * c - vehNor.x * s); }
    }
  }
#endif
  int vehBits = int(d1.a + 0.5); float vehPlate = 0.0; // bits: VAR, and from the ninth on LOOK (src/car-models.js)
#if !defined(VEH_FAR)
  vehPlate = floor(d2.y / 128.0); d2.y -= 128.0 * vehPlate;
#endif
  if (aMat.w > 0.5 && (int(aMat.w + 0.5) & vehBits) == 0) vehPos = vec3(0.0, 0.3, 0.0);`;
const VERT_COLOR = /* glsl */`
  float payCode = mod(aMat.y, 4.0); int kind = int(aMat.x + 0.5); bool asNumbers = kind == 2 || kind == 8 || (kind > 9 && kind != 13);
  vCol = asNumbers ? aCol : vec4(aCol.rgb * aCol.rgb, aCol.a);
  vec3 vehPaint = payCode > 2.5 ? ((vehBits & 4) != 0 ? vec3(0.006) : (vehBits & 256) != 0 ? vec3(0.79) : d0.rgb) : payCode > 1.5 ? d1.rgb : payCode > 0.5 ? d0.rgb : vec3(1.0);
  if (!asNumbers) vCol.rgb *= vehPaint;
  vKind = vec4(aMat.xy, mod(aMat.z, 16.0), d0.a); vInst = vec4(d2.yzw, floor(aMat.y / 4.0)); vFade = d2.x; vStreet = d3; vLoc = vehLoc;
  vSeed = fract(vec3(d2.w * 7.13, d2.w * 31.7, d2.w * 113.3));
  vLack = vec4(vehPaint, 0.0);
  vWho = vec4((vehBits & 8) != 0 ? 1.0 : 0.0, step(vSeed.y, 0.3), vehPlate, float(vehBits >> 8)); // driven; somebody beside the driver; its number; how it looks
${BADGE_VERT}
  if (kind == 15) {
    int part = int(aCol.b * 8.0 + 0.5); float who = part > 3 ? 1.0 : 0.0, hair = fract(vSeed.y * 5.3 + who * 0.61) * 7.0;
    if (who > 0.5 && vWho.y < 0.5) vehPos = vec3(0.0, 0.3, 0.0);
    if (part - int(who) * 4 == 1 && fract(hair) > 0.5) vehPos.y -= 0.17 * aCol.g;
  }`;
const VERT_WORLD = /* glsl */`
  { mat4 vehM = modelMatrix;
  #ifdef USE_BATCHING
    vehM = vehM * batchingMatrix;
  #endif
  #ifdef USE_INSTANCING
    vehM = vehM * instanceMatrix;
  #endif
  vWorld = (vehM * vec4(transformed, 1.0)).xyz; vLack.w = atan(-vehM[0].z, vehM[0].x); } // w: the vehicle's heading
#if defined(VEH_FAR)
  if (vFade > 1.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif`;

const FRAG_PARS = /* glsl */`#include <lights_lambert_pars_fragment>
centroid varying vec4 vCol; centroid varying vec3 vLoc; centroid varying vec3 vWorld; flat varying vec3 vSeed;
flat varying vec4 vKind; flat varying vec4 vInst; flat varying float vFade; flat varying vec4 vStreet; flat varying vec4 vLack; flat varying vec4 vWho;
uniform float uNight; uniform float uBlink; uniform vec4 uDash; uniform vec4 uWheel; uniform float uDial; uniform vec2 uJet;
${WHEEL_GLSL}
uniform vec3 skyZenith; uniform vec3 skyHorizon; uniform vec3 skyGlow; uniform vec3 skySun; uniform vec3 skySunDir; uniform float skySunVis; uniform float skyTwilight;
${CLOUD_GLSL}
float vh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(vh(i), vh(i + vec2(1, 0)), f.x), mix(vh(i + vec2(0, 1)), vh(i + vec2(1, 1)), f.x), f.y); }
// the light of the hour on something level (x) and on something upright that faces the way r comes from (y): set in FRAG_NORMAL
vec3 vehLevel = vec3(0.3), vehUpright = vec3(0.2), vehSunC = vec3(0.0);
float vehH = 0.5; // height of this place over the road (m)
/** The sky without clouds, and a plain road: what a small curved thing shows of the world. */
vec3 vehSoft(vec3 r) {
  vec3 sky = mix(skyHorizon, skyZenith, sqrt(max(r.y, 0.0))) * (0.82 + 0.3 * smoothstep(0.2, 0.9, r.y));
  vec3 c = mix(vehLevel * 0.085, sky, smoothstep(-0.12, 0.2, r.y));
  return mix(c, vehUpright * 0.16, smoothstep(0.34, 0.1, abs(r.y - 0.06)) * 0.7);
}
/** What the bodywork mirrors: the sky with its clouds, the houses along the street, the road beside it and the vehicle's own shadow there. soft: 0 a mirror .. 1 blurred */
vec3 vehSky(vec3 r, float soft) {
  float h = r.y, a = atan(r.z, r.x);
  // the houses: a line of roofs, uneven, soft with distance
  float c = a * 5.0 + dot(vWorld.xz, vec2(0.021, 0.017)), k = floor(c), f = fract(c), j = smoothstep(0.47 - 0.4 * soft, 0.53 + 0.4 * soft, f);
  vec2 A = vec2(vh(vec2(k, 3.0)), vh(vec2(k + 1.0, 3.0)));
  float roof = mix(0.1 + 0.26 * A.x * A.x, 0.1 + 0.26 * A.y * A.y, j), tone = mix(vh(vec2(k, 9.0)), vh(vec2(k + 1.0, 9.0)), j), e = 0.012 + 0.3 * soft;
  vec3 col;
  float over = smoothstep(roof - e, roof + e, h);
  if (over > 0.0 || h > 0.0) {
    vec3 d = normalize(vec3(r.x, max(h, 0.02), r.z));
    col = mix(skyHorizon, skyZenith, sqrt(d.y));
    if (skyTwilight > 0.01) { float t = dot(normalize(skySunDir.xz + 1e-5), normalize(r.xz + 1e-5)) * 0.5 + 0.5; col = mix(col, skyGlow, clamp(skyTwilight * t * t * t * exp(-max(h, 0.0) * 6.0) * 0.9, 0.0, 0.9)); }
    if (LOOK_F > 0.5) col = cloudsLit(col, cloudAt(d, 0.7 + 3.8 * soft), d, skyHorizon, skyZenith, skySun, skyGlow, skySunDir, skyTwilight, skySunVis);
  }
  if (over < 1.0) {
    vec3 brick = mix(vec3(0.24, 0.13, 0.095), vec3(0.4, 0.36, 0.3), tone);
    // rows of windows, where the mirror is sharp enough to show them
    float win = 0.0;
    #if !defined(VEH_FAR) && LOOK_LEVEL > 0
    if (soft < 0.2) { vec2 q = vec2(f * 4.0, h * 26.0), g = abs(fract(q) - 0.5), w = fwidth(q) + 0.04; win = (1.0 - smoothstep(0.24 - w.x, 0.24 + w.x, g.x)) * (1.0 - smoothstep(0.3 - w.y, 0.3 + w.y, g.y)) * step(h, roof - 0.02) * smoothstep(0.7, 0.2, max(w.x, w.y)); }
    #endif
    float sunny = max(dot(normalize(skySunDir.xz + 1e-5), -normalize(r.xz + 1e-5)), 0.0);
    vec3 wall = brick * (vehUpright + vehSunC * sunny * 0.75) * (1.0 - 0.55 * win);
    wall += uNight * vec3(1.0, 0.74, 0.46) * (win * step(0.62, vh(vec2(floor(f * 4.0) + 4.0 * k, floor(h * 26.0)))) * 0.5 + mix(0.24, 0.1, soft) * smoothstep(0.075 + 0.2 * soft, 0.0, abs(h - 0.035)) * (0.35 + 0.65 * A.x));
    wall = mix(wall, skyHorizon, 0.14);
    col = mix(wall, col, over);
  }
  if (uNight > 0.02) { // street lamps: some near and bright, some far and faint, many hidden behind something
    float lk = floor(c * 1.3), some = vh(vec2(lk, 21.0)), p = fract(c * 1.3) - 0.5 - 0.5 * (vh(vec2(lk, 5.0)) - 0.5), up = h - mix(0.13, 0.36, some * some);
    col += uNight * vec3(1.0, 0.86, 0.66) * smoothstep(0.35, 1.0, some) * mix(2.2, 0.22, soft) * exp(-(p * p * 12.0 + up * up * 260.0) * mix(6.0, 0.35, soft));
  }
  // the road beside it: the sun on it, but for the vehicle's own shadow, and dark close to its foot
  float low = smoothstep(0.02 + 0.3 * soft, -0.02 - 0.3 * soft, h);
  if (low > 0.0) {
    vec2 out2 = normalize(r.xz + 1e-5); float far = max(vehH, 0.05) / max(-h, 0.03);
    float reach = 1.45 * length(skySunDir.xz) / max(skySunDir.y, 0.15) * max(0.0, -dot(normalize(skySunDir.xz + 1e-5), out2));
    float sunOn = smoothstep(reach - 0.15 - soft, reach + 0.15 + soft, far) * smoothstep(0.0, 0.1, far);
    vec3 road = (vehUpright * 1.3 * smoothstep(-0.05, 0.9 + soft, far) + vehSunC * skySunDir.y * sunOn) * vec3(0.105, 0.103, 0.1);
    vec2 right = vec2(cos(vLack.w), -sin(vLack.w));
    if (vKind.w < 0.5) { float walk = smoothstep(0.55, 0.65, far * dot(right, out2) + 0.1 * soft); road *= 1.0 + 2.1 * walk; } // parked: the sidewalk is near on its right
    else road *= 1.0 + 0.25 * smoothstep(3.0, 6.0, far);
    road += uNight * vec3(1.0, 0.86, 0.64) * 0.035 * smoothstep(0.2, 2.5, far);
    col = mix(col, mix(road, skyHorizon * 0.4, smoothstep(6.0, 60.0, far) * 0.45), low);
  }
  return col;
}
// the slope of a number over the surface, in view space (1 / m)
vec3 vG1, vG2;
void vehFrame(vec3 n) { vec3 a = -dFdx(vViewPosition), b = -dFdy(vViewPosition); vG1 = cross(b, n); vG2 = cross(n, a); float d = dot(a, vG1); d = abs(d) < 1e-13 ? 1e-13 : d; vG1 /= d; vG2 /= d; }
vec3 vehGrad(float v) { return dFdx(v) * vG1 + dFdy(v) * vG2; }
vec3 vehToWorld(vec3 v) { return (vec4(v, 0.0) * viewMatrix).xyz; }
float vAa(float edge, float x, float px) { return clamp((x - edge) / max(px, 1e-5) + 0.5, 0.0, 1.0); } // 1 beyond the edge, soft over a pixel
vec3 vehGlow = vec3(0.0); // light a lamp's inside sends out by itself: added to totalEmissiveRadiance

#ifndef VEH_FAR
/** One of seven strokes of a figure n at p (-1 .. 1 across, -2 .. 2 up). */
float vehDigit(vec2 p, int n, float px) {
  int on = n == 0 ? 119 : n == 1 ? 36 : n == 2 ? 93 : n == 3 ? 109 : n == 4 ? 46 : n == 5 ? 107 : n == 6 ? 123 : n == 7 ? 37 : n == 8 ? 127 : 111; float d = 9.0; // bits: top, upper left, upper right, middle, lower left, lower right, foot
  p.x -= 0.12 * p.y; // (a slant)
  for (int k = 0; k < 7; k++) {
    if ((on & (1 << k)) == 0) continue; bool flat_ = k == 0 || k == 3 || k == 6;
    vec2 c = flat_ ? vec2(0.0, k == 0 ? 1.6 : k == 3 ? 0.0 : -1.6) : vec2(k == 1 || k == 4 ? -0.8 : 0.8, k < 3 ? 0.8 : -0.8), q = abs(p - c); if (!flat_) q = q.yx;
    d = min(d, max(q.y - 0.17, q.x + q.y - 0.78));
  }
  return 1.0 - smoothstep(-px, px, d);
}
/** The instruments: how fast it goes in figures, how fast the motor turns as a bar, the gear. p: -1 .. 1 across and up. */
vec3 vehDial(vec2 p) {
  if (uDash.z < -0.5) return vec3(0.0);
  float px = length(fwidth(p)) * 0.7, night = 0.55 + 0.45 * (1.0 - uNight); vec3 c = vec3(0.012, 0.016, 0.02), ink = vec3(0.80, 0.90, 0.96) * night;
  int v = int(uDash.x + 0.5), gear = int(uDash.z + 0.5); vec2 q = p * vec2(2.07, 1.0) / 0.23; float s = px * 7.0; // (q: a figure is 2 wide and 4 high)
  q.y -= 0.85;
  if (v < 10) c += ink * vehDigit(q, v, s); else if (v < 100) c += ink * (vehDigit(q + vec2(1.4, 0.0), v / 10, s) + vehDigit(q - vec2(1.4, 0.0), v % 10, s)); else c += ink * (vehDigit(q + vec2(2.8, 0.0), v / 100, s) + vehDigit(q, (v / 10) % 10, s) + vehDigit(q - vec2(2.8, 0.0), v % 10, s));
  vec2 g = (p - vec2(0.76, 0.0)) * vec2(2.07, 1.0) / 0.105; // the gear, small, to the right; reverse: a bar
  c += vec3(0.95, 0.62, 0.25) * night * 0.8 * (gear == 0 ? 1.0 - smoothstep(0.0, 0.3, max(abs(g.x) - 0.9, abs(g.y) - 0.25)) : vehDigit(g, gear, px * 16.0));
  float x = (p.x + 0.86) / 1.72, cell = abs(fract(x * 22.0) - 0.5), bar = step(0.0, x) * step(x, 1.0) * (1.0 - smoothstep(0.34, 0.42, cell)) * (1.0 - smoothstep(0.07, 0.07 + px * 2.0, abs(p.y + 0.74))); // the bar over it, red at its end
  c += (x > 0.84 ? vec3(0.95, 0.16, 0.08) : vec3(0.32, 0.72, 0.85)) * night * bar * (x < uDash.y ? 0.95 : 0.09);
  return c;
}
#endif
/** A headlamp behind its clear cover. uv: along it (0 the inner end) and up. gu, gv: their slopes; I: the way one looks. */
void vehHead(vec2 uv, vec3 gu, vec3 gv, vec3 n, vec3 I, float kind, int lights, inout vec3 col, inout vec3 glow) {
  vec2 m = 1.0 / max(vec2(length(gu), length(gv)), 0.5); vec3 tu = gu * m.x, tv = gv * m.y;
  vec2 slip = vec2(dot(I, tu), dot(I, tv)) * 0.72 / max(-dot(I, n), 0.3), px2 = fwidth(uv * m); float px = max(px2.x, px2.y);
  bool on = (lights & 1) != 0, twin = kind > 0.9, old = kind > 0.6 && !twin; int style = int(kind * 10.0 + 0.5);
  vec2 deep = uv * m + slip * 0.055, at = uv * m + slip * 0.022, flatAt = uv * m + slip * 0.006;
  // the bowl: smoked, or bright facets in an old one; its walls close in at the edges
  vec2 wall = smoothstep(vec2(-0.012), vec2(0.03), min(deep, m - deep)); float shade = (0.35 + 0.65 * wall.x) * (0.3 + 0.7 * wall.y);
  vec3 bow = normalize(n + tu * (0.5 * sin(deep.x * 150.0) + (deep.x / m.x - 0.5)) * (old ? 0.9 : 0.35) + tv * (deep.y / m.y - 0.5) * 1.6);
  col = vec3(0.0); glow = vehSoft(vehToWorld(reflect(I, bow))) * shade * (old ? 0.55 : twin ? 0.03 : 0.075);
  // two projectors, or one bulb in its bowl
  float R = min(m.y * 0.37, twin ? 0.075 : 0.036); int count = twin ? 2 : old || m.y > m.x * 0.45 ? 1 : 2;
  for (int i = 0; i < count; i++) {
    vec2 c = vec2(twin ? (float(i) * 2.0 + 1.0) * 0.21 : count == 1 ? 0.36 : 0.27 + 0.25 * float(i), 0.5) * m, o = (at - c) / R; if (style == 2) c.x = 0.6 * m.x, o = (at - c) / R;
    float d = length(o), p = px / R; if (d > 1.6) continue;
    vec3 rim = normalize(n + (tu * o.x + tv * o.y) * (d < 1.12 ? -1.4 : 1.2) / max(d, 0.01));
    float ring = (1.0 - vAa(1.3, d, p)) * vAa(1.0, d, p);
    glow = mix(glow, vehSoft(vehToWorld(reflect(I, rim))) * 0.75, ring);
    float z = sqrt(max(0.0, 1.0 - min(d * d, 1.0))); vec3 ball = normalize(n * (z + 0.25) + (tu * o.x + tv * o.y));
    vec3 lens = vehSoft(vehToWorld(reflect(I, ball))) * (0.06 + 0.7 * pow(1.0 - z, 4.0)) + vehSoft(vehToWorld(vec3(I - 1.5 * (tu * o.x + tv * o.y)))) * 0.16 * z;
    if (on) lens += vec3(1.0, 0.965, 0.9) * (0.35 + 0.4 * z * z + uNight * (1.2 + 6.0 * z * z * z));
    glow = mix(glow, lens, 1.0 - vAa(1.0, d, p));
  }
  if (on && old) glow += vec3(1.0, 0.9, 0.7) * uNight * 0.6 * shade;
  // the strip that is lit by day, a light guide close behind the cover
  vec2 s = flatAt / m; float P = px / m.y, strip = 0.0;
  if (style == 0) strip = vAa(0.78, s.y, P) * (1.0 - vAa(0.9, s.y, P)) * smoothstep(0.03, 0.05, s.x) * (1.0 - smoothstep(0.93, 0.95, s.x));
  else if (style == 1) strip = max(vAa(0.09, s.y, P) * (1.0 - vAa(0.21, s.y, P)) * smoothstep(0.03, 0.05, s.x) * (1.0 - smoothstep(0.93, 0.95, s.x)), vAa(0.03, s.x, px / m.x) * (1.0 - vAa(0.075, s.x, px / m.x)) * step(0.09, s.y) * step(s.y, 0.8));
  else if (style == 2) strip = vAa(0.05, s.x, px / m.x) * (1.0 - vAa(0.15, s.x, px / m.x)) * step(0.06, s.y) * step(s.y, 0.94);
  else if (style == 3) { float t = (s.x - 0.08) / 0.24; strip = step(0.0, t) * step(t, 2.6) * (1.0 - vAa(0.26, abs(fract(t) - 0.32), px / m.x / 0.24)) * step(0.14, s.y) * step(s.y, 0.86); } // three upright bars
  else if (style == 4) { vec2 c = vec2((m.y > m.x * 0.45 ? 0.36 : 0.27) * m.x, 0.5 * m.y); float d = length(flatAt - c); strip = vAa(m.y * 0.38, d, px) * (1.0 - vAa(m.y * 0.485, d, px)); } // a ring
  bool drl = (lights & 64) != 0;
  glow = mix(glow, drl ? vec3(1.0, 0.985, 0.95) * (1.25 + 0.9 * uNight) : vehUpright * 0.5 + 0.03, strip);
  // the turn signal at the outer end
  float amber = twin ? 0.0 : vAa(0.82, s.x, px / m.x) * (1.0 - vAa(0.965, s.x, px / m.x)) * step(0.1, s.y) * (1.0 - vAa(style == 0 ? 0.7 : 0.9, s.y, P));
  if (twin) amber = vAa(0.86, s.x, px / m.x);
  bool turn = (lights & (vLoc.x > 0.0 ? 8 : 4)) != 0;
  float cell = 0.75 + 0.25 * sin(at.x * 700.0) * smoothstep(0.004, 0.001, px);
  glow = mix(glow, vec3(0.5, 0.17, 0.02) * (vehUpright * 0.55 + 0.02) * cell + (turn ? vec3(1.0, 0.45, 0.05) * uBlink * (1.4 + 1.6 * uNight) : vec3(0.0)), amber);
  glow *= 0.25 + 0.75 * smoothstep(0.0, 0.035, min(min(uv.x * m.x, (1.0 - uv.x) * m.x), min(uv.y, 1.0 - uv.y) * m.y * 2.0) + 0.012);
}
/** A tail lamp: red over prisms, a light guide, the brake lamp's many points, the turn signal and the clear one for reversing. */
void vehTail(vec2 uv, vec3 gu, vec3 gv, vec3 n, vec3 I, float kind, int lights, inout vec3 col, inout vec3 glow) {
  vec2 m = 1.0 / max(vec2(length(gu), length(gv)), 0.5); vec3 tu = gu * m.x, tv = gv * m.y;
  vec2 slip = vec2(dot(I, tu), dot(I, tv)) * 0.72 / max(-dot(I, n), 0.3), px2 = fwidth(uv * m); float px = max(px2.x, px2.y);
  vec2 deep = uv * m + slip * 0.03, at = uv * m + slip * 0.01, s = at / m; bool tall = kind > 0.45;
  if (tall) s = s.yx, m = m.yx; // 0 at the foot of a tall lamp, or at the inner end of a wide one
  float P = px / m.x, Q = px / m.y, fine = smoothstep(0.006, 0.0015, px);
  // which part: the tail light's strip, the brake and turn block, the clear one
  float strip, block, clear;
  if (tall) { clear = vAa(0.05, s.x, P) * (1.0 - vAa(0.24, s.x, P)); block = vAa(0.28, s.x, P) * (1.0 - vAa(0.56, s.x, P)); strip = max(vAa(0.6, s.x, P) * (1.0 - vAa(0.96, s.x, P)) * step(abs(s.y - 0.5), 0.13), vAa(0.6, s.x, P) * step(s.x, 0.96) * step(0.8, s.y) * step(s.y, 0.9)); }
  else { strip = vAa(0.62, s.y, Q) * (1.0 - vAa(0.86, s.y, Q)) * smoothstep(0.01, 0.03, s.x) * step(s.x, 0.97); float lo = vAa(0.12, s.y, Q) * (1.0 - vAa(0.5, s.y, Q)); clear = lo * vAa(0.05, s.x, P) * (1.0 - vAa(0.32, s.x, P)); block = lo * vAa(0.38, s.x, P) * (1.0 - vAa(0.95, s.x, P)); }
  // small prisms behind the lens: each square of 9 mm sends the light its own way
  vec2 q = deep / 0.009, id = floor(q); vec2 tilt = (vec2(vh(id), vh(id + 7.0)) - 0.5) * 1.3 * fine + (fract(q) - 0.5) * 0.9 * fine;
  vec3 back = vehSoft(vehToWorld(reflect(I, normalize(n + tu * tilt.x + tv * tilt.y))));
  vec3 red = vec3(0.62, 0.012, 0.016), glass = red * (0.07 * vehUpright + 0.24 * back);
  col = vec3(0.0); glow = glass * (0.45 + 0.55 * block);
  glow = mix(glow, back * 0.55 + 0.02 * vehUpright, clear);
  glow = mix(glow, glass * 1.35, strip);
  vec2 dot2 = fract(deep / 0.013) - 0.5; float led = mix(0.4, smoothstep(0.42, 0.12, length(dot2)), fine);
  if ((lights & 1) != 0) glow += vec3(1.0, 0.03, 0.022) * strip * (0.3 + 1.5 * uNight);
  if ((lights & 2) != 0) glow += vec3(1.0, 0.035, 0.022) * (block * (0.7 + 2.4 * led) + strip * 0.8 + 0.12) * (1.0 + 0.8 * uNight);
  if ((lights & (vLoc.x > 0.0 ? 8 : 4)) != 0) glow += vec3(1.0, 0.06, 0.02) * block * (0.6 + 2.0 * led) * uBlink * (0.9 + 1.4 * uNight);
  if ((lights & 32) != 0) glow += vec3(1.5) * clear;
  glow *= 0.3 + 0.7 * smoothstep(0.0, 0.03, min(min(uv.x, 1.0 - uv.x) / max(length(gu), 0.01), min(uv.y, 1.0 - uv.y) / max(length(gv), 0.01)) + 0.008);
  // from where its parts are no longer a pixel high (and their slopes no longer steady) it is one even red
  float away = smoothstep(8.0, 13.0, length(vViewPosition));
  if (away > 0.0) {
    vec3 even = 0.7 * red * (0.07 * vehUpright + 0.24 * vehSoft(vehToWorld(reflect(I, n))));
    if ((lights & 1) != 0) even += vec3(1.0, 0.03, 0.022) * (0.06 + 0.35 * uNight);
    if ((lights & 2) != 0) even += vec3(1.0, 0.035, 0.022) * (0.75 + 0.8 * uNight);
    if ((lights & (vLoc.x > 0.0 ? 8 : 4)) != 0) even += vec3(1.0, 0.06, 0.02) * uBlink * (0.5 + 0.6 * uNight);
    if ((lights & 32) != 0) even += vec3(0.3);
    glow = mix(glow, even, away);
  }
}
${PEOPLE_GLSL}
#ifdef VEH_DENTS
${BADGE_PARS}
#endif`;

const FRAG_START = /* glsl */`
  if (vFade < 0.999 && vFade > -0.999) { float d = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))); if (vFade >= 0.0 ? d >= vFade : d < -vFade) discard; }
  int cls = int(vKind.x + 0.5), lamp = int(vKind.z + 0.5), lights = int(vKind.w + 0.5), panel = int(vInst.w + 0.5);
  float vGloss = 0.0, vF0 = 0.04, vBlur = 0.0, vDist = length(vViewPosition); vec3 vBend = vec3(0.0), vMirror = vec3(1.0); // vBend: tilt of the normal, view space
  float vAo = vCol.a; bool wheel = vInst.x > 63.5, left = wheel && vInst.x > 95.5; // (of the close bodies; the frame of vLoc turns with it)
  vehH = wheel ? 0.335 + vLoc.y * cos(vInst.y) + vLoc.z * sin(vInst.y) : vLoc.y;
  if (cls == 2) diffuseColor.rgb = vec3(0.006, 0.008, 0.009); else if (cls < 8 || cls == 9 || cls > 12) diffuseColor.rgb *= vCol.rgb;
  float ringLight = 0.0;
  if (cls == 8) { // a wheel seen from the side: tyre, rim, spokes or holes, as src/car-wheels.js says
    int look = int(vCol.b * 255.0 + 0.5); vec4 A = WHEEL_A[look], B = WHEEL_B[look], C = WHEEL_C[look], D = WHEEL_D[look];
    vec2 q = (vCol.rg * 2.0 - 1.0) * 1.1; float T = length(q), R = T / A.w, px = max(fwidth(R), 0.01), n = max(A.y, 1.0);
    float a = atan(q.y, q.x) + vInst.y, s = abs(fract((a - D.y * R * R) / 6.28318 * n) - 0.5) / n * 6.28318 * R, open = 0.0, w = A.z;
    if (A.x < 0.5) { if (D.x > 0.5) s = abs(s - 0.09 - 0.12 * R); w *= mix(0.95, 1.35 * D.z, smoothstep(0.45, 1.0, R)); open = smoothstep(w - px * 0.7, w + px * 0.7, s) * smoothstep(0.9, 0.9 - px, R); }
    else if (A.x < 1.5) open = smoothstep(w + px, w, length(vec2(R - 0.7, s / D.z)));
    else if (A.y > 0.5) open = smoothstep(w + px * 0.7, w - px * 0.7, s) * smoothstep(0.48 - px, 0.48, R) * smoothstep(0.9 + px, 0.9, R);
    open *= smoothstep(B.w, B.w + px, R);
    vec3 own = vLack.rgb, rim = B.r < 0.0 ? own : B.rgb * 0.8; if (D.w < 0.0) rim = mix(rim, own, smoothstep(-D.w - px, -D.w + px, R)); rim = mix(C.rgb * 0.8, rim, smoothstep(B.w - px * 0.5, B.w + px * 0.5, R));
    float disc = A.x < 0.5 ? smoothstep(0.7 + px, 0.7, R) * smoothstep(0.34, 0.34 + px, R) : 0.0;
    vec3 c = mix(rim, mix(vec3(0.012), vec3(0.1, 0.095, 0.09), disc), mix(open, open * 0.6 + 0.1, smoothstep(0.25, 0.7, px)));
    float tyre = smoothstep(1.0 - px * 0.5, 1.0 + px * 0.5, R), k = A.w / (1.0 - A.w);
    if (D.w > 0.0) ringLight = smoothstep(0.045 + px, 0.045, abs(R - D.w)) * min(1.0, 0.09 / px);
    diffuseColor.rgb = mix(c, vehWall(int(C.w + 0.5), (R - 1.0) * k, a, px * k, vec3(0.022, 0.0215, 0.021)), tyre); vAo = mix(1.0 - 0.45 * open, 1.0, tyre); vGloss = 0.55 * (1.0 - tyre) * (1.0 - open); vF0 = 0.3; vBlur = 0.5;
  }
  if (cls == 1 || cls == 7) vGloss = 1.0;
  if (cls == 2) { vGloss = 1.0; vF0 = 0.07; }
  if (cls == 3) { float bright = dot(diffuseColor.rgb, vec3(0.333)); vGloss = 0.8; vF0 = mix(0.3, 0.72, smoothstep(0.08, 0.5, bright)); vBlur = mix(0.75, 0.0, smoothstep(0.1, 0.4, bright)); diffuseColor.rgb *= 0.42; vMirror = vec3(0.95, 0.97, 1.0); }
  if (cls == 4) { vGloss = 1.0; vF0 = 0.05; diffuseColor.rgb *= 0.75 + 0.5 * smoothstep(0.35, 0.65, abs(fract(vLoc.y * 110.0) - 0.5) * 2.0) * smoothstep(0.004, 0.0015, fwidth(vLoc.y)); }
  if (cls == 5) vAo *= 0.62;
  bool mineIn = uDash.w > 0.5 && (lights & 128) != 0; // the player's car, seen by the player in it
  if (cls == 15) { // somebody inside: the face is painted on the front of the head
    int part = int(vCol.b * 8.0 + 0.5); float who = part > 3 ? 1.0 : 0.0; if (who > 0.5) part -= 4;
    vec3 c = sitterColor(part == 3 ? 0 : part, who, vSeed);
    if (part == 3) {
      vec2 q = (vCol.rg - 0.5) * vec2(0.2, 0.3), e = vec2(abs(q.x) - 0.031, q.y - 0.012); vec3 dark = sitterColor(1, who, vSeed);
      float front = smoothstep(0.075, 0.06, abs(q.x));
      c = mix(c, dark, front * 0.75 * smoothstep(0.0055, 0.002, abs(e.y - 0.021 + 4.0 * e.x * e.x)) * smoothstep(0.021, 0.013, abs(e.x)));
      c = mix(c, vec3(0.6, 0.57, 0.53), front * smoothstep(1.2, 0.8, length(e / vec2(0.014, 0.0065))) * 0.8); c = mix(c, vec3(0.02, 0.014, 0.01), front * smoothstep(0.0075, 0.005, length(e)));
      c = mix(c, c * vec3(0.72, 0.42, 0.42), front * smoothstep(1.2, 0.7, length(vec2(q.x, q.y + 0.074) / vec2(0.024, 0.0075))));
      c *= 1.0 - 0.3 * smoothstep(0.02, 0.0, abs(q.y + 0.05)) * smoothstep(0.02, 0.008, abs(q.x));
    } else if (part == 2 && vCol.g > 0.86) c *= 0.7; // the collar
    diffuseColor.rgb = c;
  }
  if (cls == 6) { // louvres: dark slots under the lit edge of each blade
    float px = fwidth(vLoc.y) * 38.0, t = fract(vLoc.y * 38.0); diffuseColor.rgb *= mix(mix(0.12, 1.9, smoothstep(0.42, 0.58, t) * (1.0 - smoothstep(0.92, 1.0, t))), 0.85, clamp(px * 1.4, 0.0, 1.0)); vGloss = 0.15;
  }
${BADGE_FRAG}
  float seamGap = 0.0;
  if (cls == 10) { // a shut line, or the rolled edge of a wheel arch
    float t = vCol.r * 2.0 - 1.0, half_ = 0.0085, px = max(fwidth(t) * half_, 1e-5); bool edge = vCol.b < 0.75 && vCol.b > 0.25;
    diffuseColor.rgb = vCol.g > 0.0 ? vec3(vCol.g * vCol.g) : vLack.rgb;
    vGloss = vCol.b > 0.2 ? 1.0 : 0.0;
    if (edge) { float r = smoothstep(-0.25, -1.0, t); vBend = vec3(-r * 1.1); }
    else {
      float d = abs(t) * half_, open = 0.0021;
      // the share of the gap in this pixel, but never of more than the strip the line is drawn on: that one covers only a part
      // of a far pixel already. The root: the shade in the two rounded edges, which is wider than the gap.
      float w = clamp(px, 1e-5, 2.0 * half_); seamGap = pow(max(min(open, d + 0.5 * w) - max(-open, d - 0.5 * w), 0.0) / w, 0.7);
      float r = smoothstep(half_, open, d) * (1.0 - smoothstep(0.0015, 0.005, px)); vBend = vec3(-sign(t) * r * r * 1.25);
      diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.35 * smoothstep(0.7, 1.0, r)), diffuseColor.rgb * 0.02 + 0.0015, seamGap); vGloss *= 1.0 - seamGap;
    }
  }
  float tyreT = 0.0; // how far from the rim to the tread
  if (cls == 9) { // a tyre, in the wheel's own frame: wall with its bead and shoulder ribs, tread in blocks, dust; how high its wall is, what is on it and what tread: the colour
    float r0 = length(vLoc.yz), a = atan(vLoc.y, vLoc.z), side = smoothstep(0.075, 0.1, abs(vLoc.x)) * smoothstep(0.3335, 0.327, r0), fine = smoothstep(0.004, 0.001, max(fwidth(r0), fwidth(vLoc.x)));
    int wall = int(vCol.g * 16.0 + 0.5), tread = int(vCol.b * 16.0 + 0.5); tyreT = (r0 / 0.335 - vCol.r) / (1.0 - vCol.r); float r = 0.231 + 0.104 * tyreT;
    float rib = smoothstep(0.4, 0.6, abs(fract(a * 9.55 * (1.0 + step(0.31, r))) - 0.5) * 2.0) * smoothstep(0.302, 0.305, r) * step(r, 0.325);
    float ring = smoothstep(0.0016, 0.0, abs(r - 0.248)) + smoothstep(0.0016, 0.0, abs(r - 0.3)) + 0.6 * smoothstep(0.0012, 0.0, abs(r - 0.281));
    float across = vLoc.x / (tread == 1 ? 0.075 : tread == 2 ? 0.028 : 0.04), block = fract(a * (tread == 1 ? 6.5 : 13.0) + 0.35 * abs(across) + 0.5 * step(0.0, vLoc.x)), sipe = tread == 2 ? 0.0 : smoothstep(tread == 1 ? 0.24 : 0.1, tread == 1 ? 0.18 : 0.06, block) + 0.6 * smoothstep(0.035, 0.02, abs(block - 0.55)), rain = smoothstep(0.14, 0.09, abs(fract(across + 0.5) - 0.5));
    diffuseColor.rgb = mix(vec3(0.03, 0.029, 0.028) * (1.0 - 0.75 * fine * max(sipe, rain)), vec3(0.021, 0.0208, 0.0205) * (1.0 + fine * (0.7 * ring - 0.35 * rib)), side);
    float worn = vn(vec2(a * 6.0, r * 40.0) + vSeed.xy * 30.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.108, 0.094), (0.1 + 0.4 * vSeed.x) * (0.25 + 0.75 * worn) * mix(0.8, 0.45, side));
    if (vLoc.x > 0.08) diffuseColor.rgb = vehWall(wall, tyreT, a, fwidth(tyreT), diffuseColor.rgb);
    vGloss = 0.22 * side; vF0 = 0.05; vBlur = 0.8;
  }
  if (cls == 13) { // behind the spokes: hub, brake disc, the caliper (it stands still while the wheel turns), the dark well
    float r = length(vLoc.yz), a = atan(vLoc.y, vLoc.z), still = a + vInst.y, px = max(fwidth(r), 1e-5), swept = vAa(0.098, r, px) * (1.0 - vAa(0.172, r, px));
    vec3 c = mix(vec3(0.006), vec3(0.06, 0.052, 0.046), 1.0 - vAa(0.095, r, px));
    float groove = 0.86 + 0.14 * sin(r * 2600.0) * smoothstep(0.0012, 0.0004, px);
    float hole = smoothstep(0.005, 0.0035, length(vec2((fract(a * 3.8197 + 0.5 * step(0.135, r)) - 0.5) * 0.2618 * r, abs(r - 0.135) - 0.017))) * step(0.7, vSeed.z);
    c = mix(c, vec3(0.17, 0.165, 0.16) * groove * (1.0 - 0.85 * hole), swept);
    float at = left ? 2.89 : 0.25, reach = abs(atan(sin(still - at), cos(still - at))), cal = (1.0 - vAa(0.5, reach, px / 0.15)) * vAa(0.088, r, px) * (1.0 - vAa(0.186, r, px));
    c = mix(c, (vSeed.y > 0.93 ? vec3(0.35, 0.02, 0.02) : vec3(0.07, 0.068, 0.066)) * (0.55 + 0.6 * smoothstep(0.03, 0.0, abs(r - 0.14))), cal);
    diffuseColor.rgb = c; vGloss = 0.75 * swept * (1.0 - cal); vF0 = 0.35; vBlur = 0.65; vAo = 0.62;
  }
  // road film: low on the doors, behind the wheels, on tyres; dust on what lies level. Washed cars have little
  float film = 0.0;
  if (cls != 15 && cls != 5 && cls != 4 && cls != 2 && cls != 11 && cls != 12 && cls != 9 && cls != 13) {
    float amt = 0.15 + 0.85 * vSeed.x * vSeed.x, n = vn(vec2(vLoc.z * 5.0, vLoc.y * 9.0) + vSeed.yz * 40.0) * 0.6 + vn(vec2(vLoc.z * 23.0, vLoc.y * 17.0)) * 0.4;
    film = amt * smoothstep(0.95, 0.12, (wheel ? 0.5 : vLoc.y) + (n - 0.5) * 0.35) * (0.35 + 0.65 * n);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.18, 0.155), film * (cls == 1 || cls == 10 ? 0.55 * (1.0 - seamGap) : 0.32)); vGloss *= 1.0 - film * 0.75;
  }
  if (cls == 1 && panel > 0) { // bumpers are of plastic and never quite the same; one car in nine has a door or a wing from elsewhere
    float each = vh(vec2(float(panel) + 0.5 * step(0.0, vLoc.x), floor(vSeed.x * 991.0)));
    diffuseColor.rgb *= 1.0 + (each - 0.5) * (panel == 7 || panel == 8 ? 0.09 : 0.025);
    if (vSeed.z > 0.89 && panel == 1 + int(vSeed.y * 2.99) && (vSeed.x > 0.5) == (vLoc.x > 0.0)) { diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))) * 0.9 + 0.012, 0.3); vGloss *= 0.72; }
  }
  int look = int(vWho.w + 0.5), mark = (look >> 3) & 15;
  if (cls == 1 && mark == 1 && panel == 2 + int(vSeed.y * 1.99) && (vSeed.x > 0.5) == (vLoc.x > 0.0)) { // a door from quite another car
    vec3 other = vSeed.z < 0.25 ? vec3(0.6, 0.58, 0.55) : vSeed.z < 0.5 ? vec3(0.02, 0.09, 0.24) : vSeed.z < 0.75 ? vec3(0.4, 0.03, 0.03) : vec3(0.05, 0.16, 0.09);
    diffuseColor.rgb = distance(other, vLack.rgb) < 0.25 ? vec3(0.55, 0.42, 0.08) : other; vGloss *= 0.7;
  }
  if (cls == 1 && mark == 2 && panel == 5) { // a bonnet the sun has eaten
    float worn = smoothstep(0.25, 0.7, vn(vLoc.xz * 3.1 + vSeed.xy * 30.0) * 0.7 + vn(vLoc.xz * 17.0) * 0.3 + 0.12);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(0.333))) * 0.6 + vec3(0.2, 0.19, 0.18), 0.25 + 0.55 * worn); vGloss *= 0.55 - 0.45 * worn;
  }
  vAo *= wheel ? 1.0 - 0.6 * smoothstep(0.3, 0.68, vehH) : mix(0.55, 1.0, smoothstep(0.02, 0.6, vLoc.y));`;
const FRAG_NORMAL = /* glsl */`
#include <normal_fragment_maps>
  vec3 vehN = normal, vehI = normalize(-vViewPosition), vehUp = (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz;
  #if NUM_HEMI_LIGHTS > 0
    vehLevel = hemisphereLights[0].skyColor * RECIPROCAL_PI; vehUpright = (hemisphereLights[0].skyColor + hemisphereLights[0].groundColor) * 0.5 * RECIPROCAL_PI;
  #endif
  #if NUM_DIR_LIGHTS > 0
    vehSunC = directionalLights[0].color * RECIPROCAL_PI; vehLevel += vehSunC * max(skySunDir.y, 0.0) * 0.7;
  #endif
  if ((look & 6) != 0 && cls == 1 && mod(vKind.y, 4.0) > 0.5) { // stripes: 1 two along the middle, 2 one along the flank, 3 one beside the middle
    int kind = (look >> 1) & 3; float up = dot(normal, vehUp), x = kind == 3 ? vLoc.x - 0.34 : abs(vLoc.x) - 0.2, wide = kind == 1 ? 0.085 : 0.11, on;
    if (kind == 2) on = smoothstep(0.35, 0.2, abs(up)) * (1.0 - vAa(0.028, abs(vLoc.y - 0.62), fwidth(vLoc.y))) * step(0.55, abs(vLoc.x)) * step(abs(vLoc.z), 1.9);
    else on = smoothstep(0.45, 0.6, up) * step(vLoc.z > 0.0 ? 0.95 : 0.6, vLoc.y) * (1.0 - vAa(wide, abs(x), fwidth(vLoc.x)));
    #ifdef VEH_DENTS
    if (chromed) on = 0.0;
    #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, dot(vLack.rgb, vec3(0.3, 0.6, 0.1)) > 0.2 ? vec3(0.025) : vec3(0.76), on * 0.96);
  }
  if (cls == 10 || cls == 11 || cls == 12 || cls == 14) vehFrame(normal);
  if (cls == 10) { vec3 g = vehGrad(vCol.r); float L = length(g); if (L > 1e-4) normal = normalize(normal + g / L * vBend.x); }
  if (cls == 11 || cls == 12) {
    vec3 col = vec3(0.0); vec2 uv = vCol.rg; vec3 gu = vehGrad(uv.x), gv = vehGrad(uv.y);
    if (cls == 11) vehHead(uv, gu, gv, normal, vehI, vCol.b, lights, col, vehGlow); else vehTail(uv, gu, gv, normal, vehI, vCol.b, lights, col, vehGlow);
    diffuseColor.rgb = col; vGloss = 1.0; vF0 = 0.045;
  }
  if (cls == 14) { // a grille: slats with rounded fronts, the dark and the radiator's fins 4 cm behind them
    vec3 gx = vehGrad(vLoc.x), gy = vehGrad(vLoc.y); float lx = max(length(gx), 0.2), ly = max(length(gy), 0.2), in_ = 0.72 / max(-dot(vehI, normal), 0.3);
    vec2 slip = vec2(dot(vehI, gx), dot(vehI, gy)) * in_, p = vLoc.xy, px = fwidth(p); int kind = int(vCol.b * 8.0 + 0.5);
    float open = 0.0, tilt = 0.0, tiltX = 0.0, wide = max(px.x, px.y);
    if (kind == 1) { // honeycomb
      vec2 q = p / 0.03; q.x *= 1.1547; q.y += 0.5 * mod(floor(q.x), 2.0); q = abs(fract(q) - 0.5); float d = abs(max(q.x * 1.5 + q.y, q.y * 2.0) - 1.0) * 0.5;
      open = vAa(0.11, d, wide / 0.03);
    } else if (kind == 2) { float t = fract(p.x / 0.026) - 0.5; open = vAa(0.2, abs(t), px.x / 0.026); tiltX = t * 4.0; }
    else { float t = fract(p.y / 0.034) - 0.5; open = vAa(0.19, abs(t), px.y / 0.034); tilt = t * 4.5; }
    vec2 b = p + slip * 0.045; float fin = 0.6 + 0.4 * sin(b.y * 900.0) * smoothstep(0.0035, 0.0012, wide);
    open = mix(open, 0.62, smoothstep(0.35, 0.9, wide / 0.03));
    diffuseColor.rgb = mix(vec3(vCol.r * vCol.r), vec3(0.0055) * fin, open); vGloss = 0.85 * (1.0 - open); vF0 = 0.05 + 0.5 * vCol.r; vBlur = 0.35;
    normal = normalize(normal + (gy / ly * tilt + gx / lx * tiltX) * (1.0 - open) * smoothstep(0.02, 0.006, wide)); vAo *= 1.0 - 0.5 * open;
  }
  if (cls == 9 && vDist < 7.0) { // the wall bulges, the shoulder ribs stand out
    vehFrame(normal); float r = 0.231 + 0.104 * tyreT, px = fwidth(r); if (abs(vLoc.x) > 0.08 && r < 0.327) normal = normalize(normal + normalize(vehGrad(r) + 1e-6) * (0.9 * (smoothstep(0.245, 0.25, r) - smoothstep(0.25, 0.262, r)) * -1.0 + 0.7 * (smoothstep(0.296, 0.3, r) - smoothstep(0.3, 0.304, r))) * smoothstep(0.004, 0.001, px));
  }
#ifdef VEH_DENTS
  if (cls == 1) {
    // no two panels hang quite alike, and lacquer is not quite flat: a mirror shows it where the light goes over a gap
    float own = vh(vec2(float(panel) * 3.1 + step(0.0, vLoc.x), vSeed.x * 77.0)) - 0.5, own2 = vh(vec2(float(panel) * 5.7 + step(0.0, vLoc.x), vSeed.y * 77.0)) - 0.5;
    vec3 off = vehUp * own * 0.011 + vec3(own2 * 0.008, 0.0, 0.0);
    if (vDist < 4.0) { vec2 q = (vLoc.zy + vLoc.xx * 0.7) * 70.0; off += (vec3(vn(q), vn(q + 17.0), vn(q + 41.0)) - 0.5) * 0.0035 * smoothstep(4.0, 1.5, vDist); }
    normal = normalize(normal + off);
    if (panel == 5) { // the bonnet: two pressed lines running out to the lamps
      float x = abs(vLoc.x), at = 0.3 + 0.1 * smoothstep(-0.4, -2.0, vLoc.z) + 0.12 * vSeed.y, d = (x - at) / 0.022; vec3 side = (viewMatrix * vec4(cos(vLack.w), 0.0, -sin(vLack.w), 0.0)).xyz * sign(vLoc.x);
      normal = normalize(normal + side * 0.13 * exp(-d * d) - side * 0.05 * exp(-(d - 3.4) * (d - 3.4) * 0.12));
    }
    if (vSeed.y > 0.6) { // a dent or two in a door or a wing
      vec3 c = vec3(vSeed.z > 0.5 ? 0.9 : -0.9, 0.55 + 0.25 * vSeed.x, mix(-1.7, 1.7, fract(vSeed.z * 5.0))), d = vLoc - c; d.x *= 0.3;
      float r = length(d) / (0.09 + 0.1 * vSeed.x); if (r < 1.0) normal = normalize(normal + (viewMatrix * vec4(0.0, d.y, 0.0, 0.0)).xyz * 5.0 * r * (1.0 - r) * (1.0 - r));
    }
  }
#endif`;
const FRAG_LIGHT = /* glsl */`
  bool lampOn = (lights & 1) != 0; float amber = uBlink * (0.9 + 1.4 * uNight);
  #ifdef VEH_DENTS
    if (badgeLit > 0.0 && lampOn && (badgeLit > 0.9 || vLoc.z > 0.0)) totalEmissiveRadiance += diffuseColor.rgb * uNight * (badgeLit > 0.9 ? 1.5 : 0.3); // a sign on the roof; the little lamp over the rear plate
  #endif
  if (cls == 11 || cls == 12) totalEmissiveRadiance += vehGlow;
  else if (cls == 2 && lamp != 4) {}
  else if (lamp == 1) totalEmissiveRadiance += vec3(1.0, 0.96, 0.88) * (lampOn ? 0.25 + 2.6 * uNight : 0.0);
  else if (lamp == 3) totalEmissiveRadiance += vec3(1.0, 0.98, 0.94) * (lampOn ? 1.1 + 0.8 * uNight : 0.0);
  else if (lamp == 2) totalEmissiveRadiance += vec3(1.0, 0.045, 0.03) * ((lampOn ? 0.03 + 0.85 * uNight : 0.0) + ((lights & 2) != 0 ? 0.9 + 1.4 * uNight : 0.0));
  else if (lamp == 10) totalEmissiveRadiance += vec3(1.0, 0.045, 0.03) * ((lights & 2) != 0 ? 0.9 + 1.4 * uNight : 0.0);
  else if (lamp == 5 || lamp == 8) totalEmissiveRadiance += ((lights & (lamp == 5 ? 8 : 4)) != 0 ? amber : 0.0) * (vCol.g > 0.05 ? vec3(1.0, 0.5, 0.06) : vec3(1.0, 0.06, 0.03));
  else if (lamp == 12) { vec2 jet = (lights & 128) != 0 ? uJet : vec2(0.0); bool mouth = vLoc.z > 1.6 && vLoc.y > 0.6; vec3 blue = mix(vec3(0.05, 0.62, 1.0), vec3(0.55, 0.92, 1.0), mouth ? 0.75 * jet.y : 0.0); totalEmissiveRadiance += blue * (lampOn ? (0.45 + 1.5 * uNight) * (1.0 + jet.x * (mouth ? 1.2 + 3.0 * jet.y : 1.0)) : 0.0); } // (light of its own colour: src/vehicle-wedge.js)
  else if (lamp == 9) totalEmissiveRadiance += (lights & 32) != 0 ? vec3(1.2) : vec3(0.0);
  else if (lamp == 4) { if (cls == 2) totalEmissiveRadiance += lampOn ? vec3(0.95, 0.88, 0.7) * 0.3 * uNight : vec3(0.0); else totalEmissiveRadiance += lampOn ? diffuseColor.rgb * vec3(1.0, 0.94, 0.8) * 1.5 * uNight : vec3(0.0); }
  else if (lamp == 6) { vec2 q = fract((abs(vLoc.x) > 1.29 ? vLoc.zy : vLoc.xy) / 0.014) - 0.5; float px = fwidth(vLoc.y) / 0.014; totalEmissiveRadiance += lampOn ? vec3(1.0, 0.58, 0.14) * (0.13 + 0.12 * uNight) * mix(0.35, smoothstep(0.42, 0.2, length(q)), smoothstep(0.7, 0.3, px)) : vec3(0.0); } // rows of points, lit, blank
  else if (lamp == 11) totalEmissiveRadiance += lampOn ? vec3(1.0, 0.9, 0.7) * (0.25 + 0.9 * uNight) : vec3(0.0);
  else if (lamp == 7) totalEmissiveRadiance += lampOn ? vec3(1.0, 0.45, 0.06) * 0.9 * uNight : vec3(0.0);
  if (ringLight > 0.0) totalEmissiveRadiance += vec3(0.05, 0.62, 1.0) * ringLight * (lampOn ? 0.45 + 1.5 * uNight : 0.0); // (the wheels of the car from the future)
  if (cls == 5 && (lights & 16) != 0) totalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.86, 0.62) * (0.3 + 1.6 * uNight);
#include <emissivemap_fragment>`;
const FRAG_OUT = /* glsl */`
  outgoingLight = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) * vAo;
  if (cls == 5) outgoingLight = mix(vec3(dot(outgoingLight, vec3(0.2126, 0.7152, 0.0722))), outgoingLight, 0.4); // light inside has come through tinted panes and off the trim
  if (cls == 15) { vec3 nW = inverseTransformDirection(normal, viewMatrix); float C = cos(vLack.w), S = sin(vLack.w);
    outgoingLight = outgoingLight * 0.45 + diffuseColor.rgb * sitterLight(vec3(nW.x * C - nW.z * S, nW.y, nW.x * S + nW.z * C)) * vCol.a; }
  #ifndef VEH_FAR
  if (mineIn && (cls == 5 || cls == 0 || cls == 7) && vDist < 3.0) { // the eye is used to the light in there: what is dark from outside has its own greys, lighter towards the windows
    vec3 nI = inverseTransformDirection(normal, viewMatrix); float C = cos(vLack.w), S = sin(vLack.w), back = nI.x * S + nI.z * C, up = nI.y;
    float open = 0.42 + 0.34 * max(up, 0.0) + 0.16 * back + 0.10 * abs(nI.x * C - nI.z * S) - 0.10 * max(-up, 0.0);
    outgoingLight += (diffuseColor.rgb * 1.3 + (cls == 5 ? vec3(0.088, 0.090, 0.096) : vec3(0.052, 0.053, 0.057))) * vehUpright * open * (cls == 7 ? 0.5 : 1.0) * mix(0.55, 1.0, smoothstep(0.35, 1.05, vLoc.y)) + uNight * vec3(0.0036, 0.0044, 0.0056) * (0.5 + open);
  }
  if (cls == 17) { outgoingLight = vec3(0.004); if ((lights & 128) != 0) outgoingLight += vehDial(vec2((vLoc.x - uWheel.x) / ${DIAL.w}, (vLoc.y - uDial) / ${DIAL.h.toFixed(3)})); }
  #endif
  outgoingLight += totalEmissiveRadiance;
  #ifdef VEH_GLASS
    float vAlpha = vCol.a; vAo = 1.0;
    outgoingLight = vec3(0.0);
  #endif
  // the street lamps about it: one light standing where they pull, as strong as they are together
  vec3 toLamp = normalize(vStreet.xyz - vWorld), Nw = inverseTransformDirection(normal, viewMatrix);
  vec3 lampLight = vec3(1.0, 0.94, 0.84) * vStreet.w * uNight;
  // how far the skin turns within one pixel (4 x the variance of its normal): a mirror picture and a highlight are spread
  // that much wider and dimmer, or a rolled edge narrower than a pixel breaks up into a row of bright dashes
  vec3 bendX = dFdx(Nw), bendY = dFdy(Nw); float bend = min(dot(bendX, bendX) + dot(bendY, bendY), 0.5);
  #ifndef VEH_GLASS
    outgoingLight += diffuseColor.rgb * lampLight * (0.13 + 0.8 * max(dot(Nw, toLamp), 0.0)) * vAo * (cls == 5 ? 0.35 : cls == 15 ? 0.6 : 1.0);
  #endif
  if (vGloss > 0.01) {
    vec3 N = Nw, V = normalize(cameraPosition - vWorld), R = reflect(-V, N);
    float nv = clamp(dot(N, V), 0.0, 1.0), F = (vF0 + (1.0 - vF0) * pow(1.0 - nv, 5.0)) * vGloss;
    float lit = clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) / (dot(diffuseColor.rgb, vec3(1.0)) * 0.25 + 1e-4), 0.0, 1.0);
    float under = smoothstep(-0.3, 0.35, N.y + 0.35) * (0.45 + 0.55 * vAo);
    vec3 env = vehSky(R, min(vBlur + 4.0 * sqrt(bend), 1.0)) * under;
    env = mix(vec3(dot(env, vec3(0.2126, 0.7152, 0.0722))), env, 0.62); // lacquer and glass have a film of dust and grey of their own: never the pure blue overhead
    #ifdef VEH_GLASS
      lit = 1.0; // (a pane casts and takes no shadow)
      if (N.z != 0.0 && lamp != 12) { // dust, but where the wipers go
        vec2 w = vec2(min(abs(vLoc.x + 0.5), abs(vLoc.x - 0.08)), 0.0); float dust = (0.015 + 0.075 * vSeed.x * vSeed.x) * (0.4 + 0.6 * vn(vLoc.xy * 30.0 + vLoc.zz * 9.0));
        outgoingLight += vehUpright * 0.5 * dust; vAlpha = mix(vAlpha, 1.0, dust);
      }
      vAlpha = mix(vAlpha, 1.0, F); outgoingLight += env * F;
    #else
      #ifndef VEH_FAR
      if (cls == 2 && vCol.g > 0.05 && lamp != 4) { // a pane of a middle body: through it, past the seats and out of the far side
        float C = cos(vLack.w), S = sin(vLack.w); vec3 D = -V, L = vec3(D.x * C - D.z * S, D.y, D.x * S + D.z * C);
        float belt = vCol.r * 4.0, top = vCol.g * 4.0, seat = vCol.b * 8.0 - 4.0; vec3 thru = vec3(0.0);
        bool big = vCol.b > 0.99; if (!big && abs(vLoc.x) > 0.3 && abs(L.x) > 0.08) {
          float t = 2.0 * abs(vLoc.x) / abs(L.x); vec3 e = vLoc + L * t; float px = 0.02 + fwidth(vLoc.y);
          float see = smoothstep(belt - px, belt + px, e.y) * smoothstep(top + px, top - px, e.y) * smoothstep(1.25, 1.1, abs(e.z - seat - 0.35)) * smoothstep(0.03, 0.07, abs(e.z - seat - 0.07));
          for (int i = 0; i < 4 && see > 0.0; i++) { float sx = i < 2 ? -0.37 : 0.37, u = (sx - vLoc.x) / L.x; vec3 q = vLoc + L * u; q.z -= seat + 0.36 + (i % 2 == 0 ? 0.0 : 0.88); q.y -= belt; // the head rests and the seats' backs
            float d = min(length(max(abs(q.zy - vec2(0.0, 0.17)) - vec2(0.03, 0.05), 0.0)) - 0.035, length(max(abs(q.zy - vec2(-0.04, -0.1)) - vec2(0.05, 0.16), 0.0)) - 0.05); if (u > 0.0) see *= smoothstep(0.0, 0.03, d); }
          thru = vehSky(D, 0.3) * see * 0.42;
        }
        outgoingLight += thru + vehUpright * 0.012;
        if (vWho.x > 0.5) { // the driver, and who sits beside
          vec3 head = big ? vec3(-0.62, belt, vLoc.z + 1.4) : vec3(-0.37, belt + 0.22, seat + 0.21); float wide = 0.6 * vDist * max(fwidth(V.x) + fwidth(V.y) + fwidth(V.z), 1e-4) + 0.002;
          vec4 p = sitterSeen(vLoc, L, head, 0.0, vSeed, wide); if (big) p.a *= smoothstep(-0.60, -0.57, vLoc.y - belt); // (below: behind the dashboard)
          if (!big && vWho.y > 0.5) { vec4 q = sitterSeen(vLoc, L, vec3(-head.x, head.yz), 1.0, vSeed, wide); p = L.x > 0.0 ? mix(q, p, p.a) : mix(p, q, q.a); }
          outgoingLight = mix(outgoingLight, p.rgb, p.a);
        }
      }
      #endif
      outgoingLight = outgoingLight * (1.0 - F * 0.9) + env * F * vMirror;
      if (cls == 1 || cls == 10) {
        if (vInst.x > 15.5) { // flakes in the paint: they mirror a wide piece of the sky, and glint one by one close by
          vec3 H = normalize(V + skySunDir); float flop = max(dot(N, H), 0.0), glint = 0.0;
          if (vDist < 3.0) { vec2 q = (abs(N.y) > 0.6 ? vLoc.xz : abs(N.x) > abs(N.z) ? vLoc.zy : vLoc.xy) * 800.0; float px = max(fwidth(q.x), fwidth(q.y)); glint = smoothstep(0.965, 1.0, vh(floor(q) + floor(V.xy * 24.0))) * smoothstep(1.6, 0.5, px) * smoothstep(3.0, 1.0, vDist); }
          outgoingLight += (vehSoft(normalize(R + N * 0.6)) * 0.26 * under * (0.35 + 0.65 * nv) + skySun * skySunVis * lit * (0.3 * pow(flop, 18.0) + 0.5 * glint * pow(flop, 6.0))) * vLack.rgb * vGloss * (1.0 - seamGap);
        }
        // the lacquer: toward the edge of a panel the light of sky and lamps lies on it like a skin
        float skin = 1.0 - nv; skin *= skin; skin *= skin * vGloss * under;
        outgoingLight += skin * (0.1 * mix(skyHorizon, skyZenith, clamp(N.y, 0.0, 1.0)) + 0.045 * lampLight * (0.25 + max(dot(N, toLamp), 0.0)));
      }
    #endif
    outgoingLight += lampLight * vGloss * (1.0 - 0.8 * vBlur) * (F * 14.0 * pow(max(dot(R, toLamp), 0.0), 500.0 / (1.0 + 500.0 * bend)) / (1.0 + 500.0 * bend) + (cls == 1 ? 0.12 : 0.03) * pow(max(dot(R, toLamp), 0.0), 40.0));
    float sun = max(dot(R, skySunDir), 0.0);
    float fine = mix(1400.0, 60.0, vBlur), wide = 1.0 + fine * bend;
    outgoingLight += skySun * skySunVis * lit * vGloss * (F * 22.0 * pow(sun, fine / wide) / wide * (1.0 - 0.85 * vBlur) + (cls == 1 ? 0.09 : 0.02) * pow(sun, 60.0));
  }
  #ifdef VEH_GLASS
    diffuseColor.a = vAlpha;
  #endif
#include <opaque_fragment>`;

/** kind: 'batch' | 'glass' | 'far'. `data`: the per-vehicle texture, or the far shapes. */
export function vehicleMaterial(kind, uniforms, data, badges = null) {
  const m = new THREE.MeshLambertMaterial({ color: 0xffffff });
  m.defines = { VEH: 1, NO_LAMP_MAP: 1 };
  if (kind === 'far') m.defines.VEH_FAR = 1; else if (kind === 'glass') m.defines.VEH_GLASS = 1; else m.defines.VEH_DENTS = 1;
  if (kind === 'glass') { m.transparent = true; m.premultipliedAlpha = true; m.depthWrite = false; }
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, cloudUniforms, { uNight: uniforms.uNight, uBlink: uniforms.uBlink, uWheel: uniforms.uWheel, uDoor: uniforms.uDoor, uDash: uniforms.uDash, uDial: uniforms.uDial, uJet: uniforms.uJet, [kind === 'far' ? 'uShapes' : 'uVData']: { value: data } }); if (kind === 'batch') sh.uniforms.uBadge = { value: badges };
    for (const k of ['skyZenith', 'skyHorizon', 'skyGlow', 'skySun', 'skySunDir', 'skySunVis', 'skyTwilight']) sh.uniforms[k] = glassUniforms[k];
    meltBeforeLens(sh, { wide: 0.6, only: '(int(vKind.w + 0.5) & 128) == 0' }); // (never the car he drives; 0.6: the roof under his view stays)
    // the normal too is taken inside the covered part of a pixel: beyond the edge of a thin rolled face it runs wild, and
    // the edge shows as a row of bright dashes
    sh.vertexShader = sh.vertexShader.replace('#include <normal_pars_vertex>', 'centroid varying vec3 vNormal;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_pars_fragment>', 'centroid varying vec3 vNormal;');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', VERT_PARS).replace('#include <uv_vertex>', VERT_DATA.replace('WHEEL_TILT_S', Math.sin(WHEEL_TILT).toFixed(5)).replace('WHEEL_TILT_C', Math.cos(WHEEL_TILT).toFixed(5)))
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vehNor;').replace('#include <begin_vertex>', 'vec3 transformed = vehPos;')
      .replace('#include <color_vertex>', VERT_COLOR).replace('#include <fog_vertex>', `#include <fog_vertex>\n${VERT_WORLD}`);
    // (after the lights' own part: the helpers read vViewPosition and lookState)
    sh.fragmentShader = sh.fragmentShader.replace('#include <lights_lambert_pars_fragment>', FRAG_PARS).replace('#include <color_fragment>', FRAG_START)
      .replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <emissivemap_fragment>', FRAG_LIGHT).replace('#include <opaque_fragment>', FRAG_OUT)
      .replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => `vehicle-${kind}`;
  return m;
}
