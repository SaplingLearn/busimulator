// What the tram line is made of, worked out in the shader: ballast stones, timber grain, worn rail heads, rust, platform
// asphalt, tactile plates, pavers, worn yellow paint, rubber panels, grass and bark; and, on the see-through mesh, the pickets
// and the chain link of the fences. No textures, no extra triangles: everything fades to its own mean
// colour before it is a pixel wide.
//
// Every vertex carries aTrack = (u, v, kind):
//   u  metres along the line (or along the piece), v  metres across. For the ballast v is counted from the middle of
//      the nearest track, for a rail from the middle of its head, for a fence v is the height above its foot.
//   kind  TRACK below. 0: plain, nothing is done.
// The colour of the vertex stays the mean colour of the piece, so the far view is what it always was.
import { meltBeforeLens } from './lens-way.js';
import * as THREE from 'three';
import { snowy } from './snow.js';

export const TRACK = {
  plain: 0, ballast: 1, timber: 2, railTop: 3, rust: 4, asphalt: 5, paint: 6, domes: 7, pavers: 8, concrete: 9,
  rubber: 10, grass: 11, bark: 12, leaves: 13, flags: 14,
  // on the see-through mesh (trackFenceMaterial): 100 + the place of the fence in FENCE_KINDS
  glass: 99, fence: 100,
};

/** Broken stone, for this shader and for the railway's (src/streets/mesh-kit.js). */
export const STONE_GLSL = /* glsl */`
float th21(vec2 p) { p = mod(p, 719.0); p = fract(p * vec2(0.1231, 0.1317) + 0.37); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 57.31); }
vec2 th22(vec2 p) { float a = th21(p); return vec2(a, th21(p + a * 91.0 + 17.0)); }
float tnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(th21(i), th21(i + vec2(1.0, 0.0)), f.x), mix(th21(i + vec2(0.0, 1.0)), th21(i + vec2(1.0, 1.0)), f.x), f.y);
}
/** 1 where a pattern of size d (m) can be seen, 0 where it is under a pixel; w: metres a pixel covers. tnoise(p * n) has size 1 / n: a larger d here gives stripes. */
float tsee(float d, float w) { return 1.0 - smoothstep(0.35, 0.9, w / d); }
/** Broken stone or chips, d across: x tone 0..1, y joint 0..1, zw lean of the face. */
vec4 tstones(vec2 p, float d) {
  vec2 q = p / d, c = floor(q), f = q - c, id = c; float a = 9.0, b = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), o = g + 0.12 + 0.76 * th22(c + g) - f; float k = dot(o, o);
    if (k < a) { b = a; a = k; id = c + g; } else if (k < b) b = k;
  }
  // each stone is a lump: its face leans one way and falls off to its sides; the joint is a shadow, not a line
  vec2 r = th22(id + 7.0), c2 = id + 0.12 + 0.76 * th22(id) - q; float gap = sqrt(b) - sqrt(a);
  return vec4(r.x, smoothstep(0.0, 0.34 + 0.25 * r.y, gap), (th22(id + 31.0) - 0.5) * 1.5 - c2 * 1.6);
}
/** Broken stone in two sizes, the large ones lying on the small. */
vec4 trubble(vec2 p, float d) {
  vec4 a = tstones(p, d), b = tstones(p.yx * 1.03 + 3.7, d * 0.52);
  float on = step(0.42, fract(a.x * 5.71)) * smoothstep(0.10, 0.2, a.y); b.y *= 0.72; b.x *= 0.85;
  return mix(b, a, on);
}
/** A track bed of mean colour tc at p (m), dx and dy: what a pixel covers of it. Stone by stone near by; further off, where a
 *  pixel is still narrower than a stone but longer, the speckle that is left of them; then the mean. tilt: how the faces lean. */
vec3 tballast(vec3 tc, vec2 p, vec2 dx, vec2 dy, out vec2 tilt) {
  float lx = length(dx), ly = length(dy), wide = min(lx, ly), tall = max(lx, ly), tm = mix(tall, wide, 0.72); tilt = vec2(0.0);
  tc *= 0.86 + 0.28 * (tnoise(p * 0.55) * 0.55 + tnoise(p * 2.3) * 0.45);
  float see = tsee(0.062, tm), some = tsee(0.075, wide) * (1.0 - see);
  tc *= mix(0.84 + 0.24 * (tnoise(p * 5.1) - 0.5) * tsee(0.3, tm), 1.0, see); // as dark from afar as the stones and their shadows are
  if (some > 0.0) {
    vec2 l = lx > ly ? dx : dy; float n = 0.0;
    for (int i = 0; i < 4; i++) n += tnoise((p + l * (float(i) * 0.25 - 0.375)) * 19.0);
    tc *= 1.0 + 1.5 * some * (n * 0.25 - 0.5);
  }
  if (see > 0.0) {
    vec4 s = trubble(p + 0.012 * vec2(tnoise(p * 31.0), tnoise(p * 31.0 + 7.0)), 0.062);
    vec3 sc = tc * (0.66 + 0.74 * s.x); sc = mix(sc, sc * vec3(1.12, 0.96, 0.82), step(0.72, fract(s.x * 7.3)));
    sc *= 0.24 + 0.86 * s.y; sc *= 0.9 + 0.2 * tnoise(p * 210.0);
    tc = mix(tc, sc, see); tilt = s.zw * 0.62 * see;
  }
  return tc * (1.0 + tsee(0.2, tm) * 0.22 * (tnoise(p * 9.0) - 0.5));
}
/** Oil between the rails, rust and brake dust along them; v: metres from the middle of the track. */
vec3 ttrodden(vec3 tc, float u, float v) {
  v = abs(v); float oil = exp(-v * v / 0.085) * (0.45 + 0.55 * tnoise(vec2(u * 0.32, 3.0))), dust = exp(-(v - 0.74) * (v - 0.74) / 0.035);
  tc = mix(tc, tc * vec3(0.42, 0.39, 0.36), 0.75 * oil);
  return mix(tc, vec3(0.20, 0.115, 0.065) * (0.7 + 0.6 * tnoise(vec2(u * 0.9, v * 2.0))), 0.42 * dust);
}
/** The top of a rail, v from the middle of its head: a bright band in the rust. */
vec3 trailtop(vec3 tc, float u, float v, float w) {
  float band = 1.0 - smoothstep(0.018, 0.026, abs(v)), see = tsee(0.03, w);
  vec3 rust = vec3(0.21, 0.13, 0.085) * (0.7 + 0.7 * tnoise(vec2(u * 40.0, v * 160.0))), bright = tc * (0.86 + 0.2 * tnoise(vec2(u * 3.0, v * 300.0)));
  return mix(mix(rust, bright, 0.72), mix(rust, bright, band), see);
}
`;
const NOISE = /* glsl */`
varying vec3 vTrack;
varying vec3 vTrackW;
${STONE_GLSL}`;

const SURFACE = /* glsl */`
#include <normal_fragment_maps>
{
  int tk = int(vTrack.z + 0.5);
  if (tk > 0) {
    vec2 tp = vTrackW.xz, tq = vTrack.xy; vec3 tc = diffuseColor.rgb; vec2 tilt = vec2(0.0);
    vec3 tdx = dFdx(vTrackW), tdy = dFdy(vTrackW);
    float tw = max(length(tdx), length(tdy)), tws = min(length(tdx), length(tdy)); // metres a pixel covers, long and short way
    float tm = mix(tw, tws, 0.6);
    if (tk == ${TRACK.ballast}) {
      tc = ttrodden(tballast(tc, tp, tdx.xz, tdy.xz, tilt), tq.x, tq.y);
    } else if (tk == ${TRACK.timber}) {
      float see = tsee(0.012, tm), g = tnoise(vec2(tq.x * 2.2, tq.y * 95.0)), k = tnoise(vec2(tq.x * 1.7 + floor(tq.y / 0.75) * 5.3, tq.y * 88.0));
      tc = mix(tc, vec3(dot(tc, vec3(0.34))) * 1.15, 0.35 + 0.35 * tnoise(vec2(tq.x * 3.0, floor(tq.y / 0.75) * 7.7)));
      tc *= 1.0 + see * (0.55 * (g - 0.5));
      tc *= 1.0 - 0.6 * see * smoothstep(0.80, 0.9, k);
      tc *= 1.0 - 0.45 * exp(-pow((abs(vTrack.x) - 0.75) / 0.2, 2.0) * 1.0) * 0.6;
      tilt.y = (g - 0.5) * 0.5 * see;
    } else if (tk == ${TRACK.railTop}) {
      tc = trailtop(tc, tq.x, tq.y, tm);
      float fr = pow(1.0 - clamp(abs(dot(normalize(vViewPosition), normal)), 0.0, 1.0), 5.0);
      tc = mix(tc, vec3(0.80, 0.88, 0.95), 0.5 * fr * max(1.0 - smoothstep(0.018, 0.026, abs(tq.y)), 1.0 - tsee(0.03, tm)));
    } else if (tk == ${TRACK.rust}) {
      vec2 p = vec2(tq.x, vTrackW.y * 2.0); float a = tnoise(p * 5.0), b = tnoise(p * vec2(38.0, 60.0));
      tc = mix(tc, vec3(0.20, 0.115, 0.065), 0.12 + 0.3 * a) * (0.72 + 0.5 * mix(0.5, b, tsee(0.02, tm)));
    } else if (tk == ${TRACK.asphalt}) {
      float n = tnoise(tp * 0.8), g = tnoise(tp * 260.0);
      tc *= 0.88 + 0.26 * n;
      tc *= 1.0 + 0.6 * tsee(0.006, tm) * (g - 0.5) + 0.22 * tsee(0.03, tm) * (tnoise(tp * 60.0) - 0.5);
      vec4 s = tstones(tp + 0.35 * vec2(tnoise(tp * 1.7), tnoise(tp * 1.7 + 9.0)), 2.6);
      float ck = 1.0 - smoothstep(0.0, 0.10, s.y); tc *= 1.0 - 0.45 * ck * step(0.45, s.x) * tsee(0.03, tm);
      float gum = smoothstep(0.86, 0.9, tnoise(tp * 11.0)); tc *= 1.0 - 0.3 * gum * tsee(0.05, tm);
    } else if (tk == ${TRACK.paint} || tk == ${TRACK.domes}) {
      float n = tnoise(tp * 6.0) * 0.5 + tnoise(tp * 27.0) * 0.32 + tnoise(tp * 110.0) * 0.18, big = tnoise(tp * 0.45);
      float dirt = tnoise(tp * 1.3); tc *= 0.84 + 0.22 * dirt;
      if (tk == ${TRACK.paint}) {
        float wear = smoothstep(0.60, 0.72, n + 0.16 * (big - 0.5)); wear = mix(0.12, wear, tsee(0.12, tm));
        tc = mix(tc, vec3(0.075, 0.078, 0.082), 0.8 * wear);
        tc *= 1.0 - 0.28 * smoothstep(0.55, 0.95, tnoise(vec2(tq.x * 1.1, tq.y * 9.0)));
      } else {
        float see = tsee(0.05, tm);
        vec2 c = fract(tq / 0.06) - 0.5; float r = length(c) * 0.06, top = 1.0 - smoothstep(0.0095, 0.0125, r), side = (1.0 - smoothstep(0.0150, 0.0175, r)) - top;
        tc *= mix(1.0, 0.80 + 0.30 * top + 0.05 * side - 0.12 * (1.0 - top - side) * n, see);
        vec2 j = abs(fract(tq / 0.61) - 0.5) * 0.61; float joint = 1.0 - smoothstep(0.0, 0.006, 0.305 - j.x);
        tc *= 1.0 - 0.55 * joint * tsee(0.02, tm);
        tc = mix(tc, tc * vec3(0.62, 0.6, 0.58), 0.5 * smoothstep(0.55, 0.8, n));
      }
    } else if (tk == ${TRACK.pavers}) {
      vec2 p = tq / vec2(0.2, 0.1); p.x += 0.5 * mod(floor(p.y), 2.0); vec2 id = floor(p), f = abs(fract(p) - 0.5);
      float see = tsee(0.1, tm), t = th21(id);
      tc *= 1.0 + see * 0.26 * (t - 0.5); tc *= 0.92 + 0.16 * tnoise(tp * 0.9);
      float joint = max(smoothstep(0.478, 0.492, f.x), smoothstep(0.452, 0.482, f.y)); tc *= 1.0 - 0.5 * joint * tsee(0.03, tm);
      tc *= 1.0 + 0.2 * tsee(0.01, tm) * (tnoise(tp * 180.0) - 0.5);
    } else if (tk == ${TRACK.concrete}) {
      vec2 p = vec2(tq.x, vTrackW.y + tq.y);
      tc *= 0.9 + 0.2 * tnoise(p * 1.4) ; tc *= 1.0 + 0.16 * tsee(0.008, tw) * (tnoise(p * 120.0) - 0.5) + 0.1 * tsee(0.077, tw) * (tnoise(p * 13.0) - 0.5);
      tc = mix(tc, tc * vec3(0.72, 0.68, 0.62), 0.55 * smoothstep(0.62, 0.9, tnoise(vec2(tq.x * 3.3, vTrackW.y * 0.7 + 5.0))));
    } else if (tk == ${TRACK.flags}) { // a concrete walk: a joint every 1.5 m, trowelled edges beside it, stains
      float d = abs(fract(tq.x / 1.5 + 0.5) - 0.5) * 1.5, id = th21(vec2(floor(tq.x / 1.5 + 0.5), 11.0));
      tc *= 0.93 + 0.1 * id; tc *= 0.9 + 0.2 * tnoise(tp * 1.4); tc *= 1.0 + 0.2 * tsee(0.008, tw) * (tnoise(tp * 120.0) - 0.5) + 0.1 * tsee(0.077, tw) * (tnoise(tp * 13.0) - 0.5);
      tc *= 1.0 - 0.55 * (1.0 - smoothstep(0.004, 0.009, d)) * tsee(0.02, tm); tc *= 1.0 + 0.07 * (1.0 - smoothstep(0.05, 0.06, d)) * tsee(0.06, tm);
      tc = mix(tc, tc * vec3(0.72, 0.69, 0.64), 0.4 * smoothstep(0.62, 0.9, tnoise(tp * 0.83 + 5.0)));
    } else if (tk == ${TRACK.rubber}) {
      vec2 c = abs(fract(tq / 0.045) - 0.5); float see = tsee(0.045, tm);
      tc *= 0.86 + 0.3 * tnoise(tp * 2.1); tc *= mix(1.0, 0.72 + 0.42 * (1.0 - smoothstep(0.30, 0.38, max(c.x, c.y))), see);
      float u = abs(fract(tq.x / 0.914) - 0.5) * 0.914; tc *= 1.0 - 0.7 * smoothstep(0.449, 0.454, u) * tsee(0.03, tm);
      tc = mix(tc, vec3(0.33, 0.30, 0.26), 0.14 * smoothstep(0.45, 0.8, tnoise(tp * 5.0)));
    } else if (tk == ${TRACK.grass}) {
      float a = tnoise(tp * 0.9), b = tnoise(tp * 4.3), worn = smoothstep(0.58, 0.82, a * 0.6 + b * 0.4 + 0.10 * (0.5 - tq.y));
      tc *= 0.82 + 0.36 * b;
      tc = mix(tc, tc * vec3(1.35, 1.12, 0.75), 0.5 * tnoise(tp * 1.9 + 50.0));
      float s1 = tsee(0.03, tm); if (s1 > 0.0) { float k = tnoise(vec2(tp.x * 90.0 + tp.y * 34.0, tp.y * 27.0)) * 0.6 + tnoise(vec2(tp.x * 31.0, tp.y * 80.0 - tp.x * 22.0)) * 0.4; tc *= 1.0 + s1 * 1.1 * (k - 0.5); tilt = vec2(k - 0.5, 0.5 - k) * s1; }
      tc = mix(tc, vec3(0.19, 0.145, 0.095) * (0.8 + 0.5 * tnoise(tp * 60.0)), worn * 0.85);
    } else if (tk == ${TRACK.bark}) {
      float see = tsee(0.03, tm); tc *= 0.8 + 0.4 * tnoise(tp * 2.7);
      if (see > 0.0) { vec4 s = tstones(tp * mat2(0.8, 0.6, -0.6, 0.8) * vec2(1.0, 2.1), 0.045); tc = mix(tc, tc * (0.45 + 1.0 * s.x) * (0.4 + 0.6 * s.y), see); tilt = s.zw * 0.5 * see; }
    } else if (tk == ${TRACK.leaves}) {
      vec2 p = tq; vec4 s = trubble(p + 0.03 * vec2(tnoise(p * 23.0), tnoise(p * 23.0 + 5.0)), 0.042); float see = tsee(0.04, tm);
      tc *= 0.7 + 0.6 * tnoise(p * 6.0); tc *= 0.55 + 0.75 * tnoise(p * 2.3);
      tc = mix(tc, tc * (0.45 + 1.1 * s.x) * (0.25 + 0.95 * s.y), see); tilt = s.zw * 0.9 * see;
    }
    diffuseColor.rgb = max(tc, 0.0);
    if (dot(tilt, tilt) > 0.0) normal = normalize(normal + (viewMatrix * vec4(tilt.x, 0.0, tilt.y, 0.0)).xyz);
  }
}
`;

const FENCE = (fences) => /* glsl */`
#include <normal_fragment_maps>
{
  float tk = vTrack.z;
  if (tk > 99.5) {
    int k = int(tk - 99.5);
    vec4 F = vec4(0.12, 0.018, 0.0, 0.9);
    ${fences.map((f, i) => `${i ? 'else ' : ''}if (k == ${i}) F = vec4(${f.pitch.toFixed(4)}, ${(f.pitch ? f.bar : f.bar || 0.0049).toFixed(4)}, ${(f.mesh ?? 0.075).toFixed(4)}, ${(f.deep ?? 0.9).toFixed(4)});`).join('\n    ')}
    vec3 tdx = dFdx(vTrack), tdy = dFdy(vTrack);
    float a;
    if (F.x > 0.0) {
      // square pickets (deep: a flat one's thickness, as a share of its width): seen aslant a picket shows its side too
      float ca = clamp(abs(dot(normalize(vViewPosition), normal)), 0.08, 1.0), w = F.y * (1.0 + F.w * sqrt(1.0 - ca * ca) / ca) / F.x;
      float x = vTrack.x / F.x, fw = max(length(vec2(tdx.x, tdy.x)) / F.x, 1e-4); fw = mix(fw, max(1.0, floor(fw + 0.5)), smoothstep(0.55, 1.0, fw)); float x0 = x - fw * 0.5, x1 = x + fw * 0.5; w = min(w, F.w < 0.8 ? 0.88 : 1.0);
      a = clamp((floor(x1) * w + min(fract(x1), w) - floor(x0) * w - min(fract(x0), w)) / fw, 0.0, 1.0);
      float s = fract(x) / max(w, 0.01); diffuseColor.rgb *= mix(1.0, 0.75 + 0.9 * step(0.62, s), 1.0 - smoothstep(0.02, 0.12, fw));
    } else {
      // chain link (wires 50 mm apart) or crossed bars: two families on the slant. Each pixel gets the share the wires have
      // of it, so from afar the fence is an even veil: no dots, no moire
      vec2 p = vec2(vTrack.x + vTrack.y, vTrack.x - vTrack.y) / F.z; if (F.z < 0.1) p += 0.05 * sin(6.2831 * p.yx);
      vec2 dx = vec2(tdx.x + tdx.y, tdx.x - tdx.y) / F.z, dy = vec2(tdy.x + tdy.y, tdy.x - tdy.y) / F.z;
      vec2 fw = max(sqrt(dx * dx + dy * dy), 1e-4); fw = mix(fw, max(vec2(1.0), floor(fw + 0.5)), smoothstep(0.55, 1.0, fw)); // (a whole number of meshes once they are about a pixel, or they beat with the pixels)
      vec2 x0 = p - fw * 0.5, x1 = p + fw * 0.5; float w = F.y / F.z;
      vec2 c = clamp((floor(x1) * w + min(fract(x1), w) - floor(x0) * w - min(fract(x0), w)) / fw, 0.0, 1.0);
      a = 1.0 - (1.0 - c.x) * (1.0 - c.y);
    }
    if (a < 0.02) discard;
    diffuseColor.a = a;
  }
}
`;

/** For what is drawn from both sides. The shadow is looked up a little way along the normal (normalBias, src/daynight.js); seen
 *  from its back a face would look inside or behind itself, and a sunlit wall gets stripes, a roof's underside the sun from above. */
export const FACING = /* glsl */`if (dot(transformedNormal, mvPosition.xyz) > 0.0) transformedNormal = -transformedNormal;
#include <shadowmap_vertex>`;

function patched(material, key, chunk, code) {
  material.onBeforeCompile = (sh) => {
    meltBeforeLens(sh);
    const swap = (src, what, text) => { if (!src.includes(what)) throw new Error(`transit: three.js no longer has ${what}`); return src.replace(what, text); };
    sh.vertexShader = swap(swap(swap(sh.vertexShader, '#include <shadowmap_vertex>', FACING), '#include <common>', '#include <common>\nattribute vec3 aTrack;\nvarying vec3 vTrack;\nvarying vec3 vTrackW;'),
      '#include <project_vertex>', `#include <project_vertex>
vec4 trackW = vec4(transformed, 1.0);
#ifdef USE_BATCHING
trackW = batchingMatrix * trackW;
#endif
vTrackW = (modelMatrix * trackW).xyz; vTrack = aTrack;`);
    sh.fragmentShader = swap(swap(sh.fragmentShader, '#include <common>', `#include <common>\n${NOISE}`), chunk, code);
  };
  material.customProgramCacheKey = () => key;
  return material;
}

/** The material of everything fixed and solid on the line. */
export function trackMaterial() {
  return snowy(patched(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), 'transit-track', '#include <normal_fragment_maps>', SURFACE), 'line');
}
/** Glass, and what one sees through of the fences: [{ pitch, bar, deep? }] pickets, [{ pitch: 0, bar, mesh }] wires or bars crossed on the slant (none given: chain link). */
export function trackFenceMaterial(fences) {
  const m = patched(new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }), `transit-fence ${fences.map((f) => [f.pitch, f.bar, f.mesh, f.deep]).join('|')}`, '#include <normal_fragment_maps>', FENCE(fences));
  m.forceSinglePass = true; // one draw call, not a back pass plus a front pass
  return m;
}
