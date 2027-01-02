// How the insides of buildings are drawn: a Lambert material whose ambient light is the building's own
// (src/interiors-light.js) and whose surfaces are drawn at real size from the material table: floor
// boards, tiles, carpet, brick, ceiling grids... The kinds are KINDS of tools/interiors/_materials.py,
// in the same order. No textures but the light map and three small tables.

import * as THREE from 'three';
import { WALL_LIGHT_GLSL } from './wall-lights.js';

const VERT_PARS = /* glsl */`
attribute vec4 aM;                 // material (low, high byte), shade, flags: 1 light map, 2 grain along s, 4 lamps always on
attribute vec4 aL;                 // light by the vertex, or the place in the light map (two 16 bit numbers)
uniform sampler2D tMats;           // per material: colour + kind; scale, tone, gloss, glow (+ 2 per way it glows)
uniform sampler2D tInst;           // per instance: light + own? (0.75: a door's leaf); tint 1, or the light on the leaf's far side; tint 2; the side the day comes from, or where the leaf's near side looks (a 0: a front door's, whose outer side is lit by the street)
#define INST(k) texelFetch(tInst, ivec2((id & 255) * 4 + (k), id >> 8), 0) // (256 to a row, INST_ROW: a hall has 9,000, and many phones take no picture taller than 4,096)
varying vec4 vLight;               // rgb light, or uv; w: 1 light map
varying vec3 vP;
flat varying vec3 vPN;
flat varying vec4 vMatA;
flat varying vec4 vMatB;
flat varying vec3 vWay;            // glow on; grain along s?; are the lamps here always on?
varying float vShade;
varying float vOut;                // 1: what of a front door looks to the street
varying float vLeaf;               // 1: the outer side of a front door, wherever it looks
`;
const VERT = /* glsl */`
{
  int id = int(getIndirectIndex(gl_DrawID)), m = int(aM.x + aM.y * 256.0 + 0.5);
  vec4 a = texelFetch(tMats, ivec2(0, m), 0), b = texelFetch(tMats, ivec2(1, m), 0), c = texelFetch(tMats, ivec2(2, m), 0);
  vec4 own = INST(0);
  if (c.y > 1.5) { vec4 t = INST(2); if (t.a > 0.5) a.rgb = t.rgb * t.rgb; }
  else if (c.y > 0.5) { vec4 t = INST(1); if (t.a > 0.5) a.rgb = t.rgb * t.rgb; }
  vMatA = a; vMatB = b;
  float flags = floor(aM.w + 0.5), lit = mod(flags, 2.0);
  vWay = vec3(c.x, mod(floor(flags / 2.0), 2.0), floor(flags / 4.0));
  vShade = aM.z / 255.0;
  vP = position; vPN = normal; vOut = vLeaf = 0.0;
  if (own.a > 0.5 && own.a < 0.9) { // a door's leaf: each side has the light of the room it looks to, an open one that of the room it stands in
    mat3 turn = mat3(batchingMatrix); vec4 far = INST(1), way = INST(3);
    vec2 to = normalize(way.xy * 2.0 - 1.0);
    float out_ = clamp(dot((turn * position).xz, to) / 0.3, -1.0, 1.0), k = clamp(0.5 + 0.5 * mix(dot(normalize(turn * normal).xz, to), sign(out_), abs(out_)), 0.0, 1.0);
    vWay.z = way.z;
    vLight = vec4(sqrt(mix(far.rgb * far.rgb, own.rgb * own.rgb, k)), 0.0);
    if (way.w < 0.5) { vOut = 1.0 - k; vLeaf = smoothstep(-0.1, 0.5, normal.z); }
  } else if (own.a > 0.5) {        // furniture: one light for the piece, turned to its faces
    vec3 n = normalize(mat3(batchingMatrix) * normal);
    vec4 way = INST(3);
    vWay.z = way.z;
    way = way * 2.0 - 1.0;
    vec3 e = own.rgb * own.rgb * 4.0;
    e.r *= 0.72 + 0.22 * n.y + 0.62 * dot(n.xz, way.xy);
    e.gb *= 0.78 + 0.3 * n.y + 0.12 * abs(n.x);
    vLight = vec4(sqrt(max(e, 0.0) * 0.25), 0.0);
  } else if (lit > 0.5) vLight = vec4((aL.x + aL.y * 256.0) / 65535.0, (aL.z + aL.w * 256.0) / 65535.0, 0.0, 1.0);
  else vLight = vec4(aL.rgb / 255.0, 0.0);
}
`;

const FRAG_PARS = /* glsl */`
uniform sampler2D tLight;
uniform vec3 uDay, uEve, uAlw;     // what the clock makes of the three lights
uniform vec4 uGlow;                // how strongly things glow: with the lamps, always, screens, with the day outside
uniform vec3 uOutSky, uOutGround;  // the light outdoors, for the outer side of the front doors: the very one of the walls beside them (src/building-surface.js)
uniform vec4 uOutAir;              // the sky at the horizon; how high the ground lies before the door
uniform vec3 uOutTop;              // and overhead
varying vec4 vLight;
varying vec3 vP;
flat varying vec3 vPN;
flat varying vec4 vMatA;
flat varying vec4 vMatB;
flat varying vec3 vWay;
varying float vShade;
varying float vOut, vLeaf;
${WALL_LIGHT_GLSL}
float h21(vec2 p) { p = fract(p * vec2(0.1031, 0.1130)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x * 7.13 + p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y);
}
// how much of a pattern of this size (m) can still be told apart: 1 near, 0 where it is finer than the pixels
float finer(float size, float px) { return clamp(1.6 - 2.4 * px / size, 0.0, 1.0); }
// a joint line w wide at the edges of cells of size s, x in metres; returns 1 on the joint
float joint(float x, float s, float w, float px) {
  float d = abs(fract(x / s + 0.5) - 0.5) * s, a = max(px, 0.0008);
  return clamp((w * 0.5 + a * 0.5 - d) / a, 0.0, 1.0) * min(1.0, w / a);
}
vec3 surface(int kind, vec3 c, float scale, float tone, vec2 st, float px, bool grainS) {
  if (kind == 1) {                                               // plaster
    return c * (1.0 + 0.035 * (vnoise(st * 3.0) - 0.5) + 0.03 * finer(0.012, px) * (vnoise(st * 160.0) - 0.5));
  }
  if (kind == 2 || kind == 3) {                                  // boards along t (3: along s)
    if (kind == 3) st = st.yx;
    float i = floor(st.x / scale), len = 1.1 + 1.1 * h21(vec2(i, 3.0)), t = st.y + 7.0 * h21(vec2(i, 9.0));
    float j = floor(t / len), r = h21(vec2(i, j)), k = finer(scale, px);
    float g = vnoise(vec2(st.x * 90.0 + r * 40.0, t * 3.0)) * 0.6 + vnoise(vec2(st.x * 300.0, t * 9.0 + r * 9.0)) * 0.4;
    float gap = max(joint(st.x, scale, 0.0025, px), joint(t, len, 0.002, px));
    return c * (1.0 + (r - 0.5) * 2.0 * tone * k + (g - 0.5) * 0.16 * finer(0.012, px)) * (1.0 - 0.5 * gap);
  }
  if (kind == 4) {                                               // herringbone, blocks 1 : 5
    vec2 q = vec2(st.x + st.y, st.x - st.y) * 0.70710678 / scale;
    vec2 i = floor(q), f = q - i;
    float d = mod(i.x - i.y, 10.0);
    vec2 id; float along, across;
    if (d < 5.0) { along = d + f.x; across = f.y; id = vec2(i.x - d, i.y); }
    else { along = 9.0 - d + f.y; across = f.x; id = vec2(i.x, i.y - 9.0 + d) + 0.5; }
    float r = h21(id + 0.5), k = finer(scale, px);
    float edge = min(min(across, 1.0 - across), min(along, 5.0 - along)) * scale;
    float gap = clamp((0.0012 + px * 0.5 - edge) / max(px, 0.0008), 0.0, 1.0) * min(1.0, 0.0025 / max(px, 0.0008));
    float g = vnoise(vec2(across * scale * 260.0 + r * 50.0, along * scale * 9.0));
    return c * (1.0 + (r - 0.5) * 2.0 * tone * k + (g - 0.5) * 0.14 * finer(0.012, px)) * (1.0 - 0.45 * gap);
  }
  if (kind == 5 || kind == 6) {                                  // tiles; 6: half bond, twice as wide as high
    vec2 s = kind == 6 ? vec2(2.0 * scale, scale) : vec2(scale);
    float row = floor(st.y / s.y);
    if (kind == 6) st.x += mod(row, 2.0) * scale;
    float r = h21(vec2(floor(st.x / s.x), row));
    float gap = max(joint(st.x, s.x, 0.004, px), joint(st.y, s.y, 0.004, px));
    return mix(c * (1.0 + (r - 0.5) * 2.0 * tone * finer(scale, px)), c * 0.72 + 0.05, gap);
  }
  if (kind == 7) {                                               // two tones, as a chessboard
    vec2 i = floor(st / scale);
    float k = finer(scale, px), s = mod(i.x + i.y, 2.0) * 2.0 - 1.0;
    float gap = max(joint(st.x, scale, 0.002, px), joint(st.y, scale, 0.002, px));
    float vein = vnoise(st * 9.0 + i * 3.7);
    return c * (1.0 + s * tone * k + 0.06 * (vein - 0.5)) * (1.0 - 0.2 * gap);
  }
  if (kind == 8) return c * (1.0 + 0.07 * (vnoise(st * 2.0) - 0.5) + 0.34 * finer(0.01, px) * (vnoise(st * 260.0) - 0.5));
  if (kind == 9) {
    vec2 w = st * 420.0;
    return c * (1.0 + 0.16 * finer(0.015, px) * (sin(w.x) * sin(w.y)) + 0.06 * (vnoise(st * 22.0) - 0.5));
  }
  if (kind == 10) {                                              // terrazzo
    float k = finer(0.02, px), a = vnoise(st * 95.0), b2 = vnoise(st * 70.0 + 17.0);
    float gap = max(joint(st.x, 1.2, 0.004, px), joint(st.y, 1.2, 0.004, px));
    return c * (1.0 + k * tone * (smoothstep(0.62, 0.72, a) * 0.5 - smoothstep(0.62, 0.72, b2)) + 0.04 * (vnoise(st * 1.3) - 0.5)) * mix(1.0, 0.75, gap);
  }
  if (kind == 11) {                                              // stone slabs
    vec2 i = floor(st / scale);
    float r = h21(i), v = vnoise(st * 2.6 + r * 31.0 + 1.6 * vnoise(st * 5.0));
    float vein = smoothstep(0.08, 0.0, abs(v - 0.5)) * tone, gap = max(joint(st.x, scale, 0.003, px), joint(st.y, scale, 0.003, px));
    float dark = dot(c, vec3(0.33));
    return mix(c * (1.0 + 0.07 * (r - 0.5) + 0.08 * (vnoise(st * 7.0) - 0.5)), dark > 0.35 ? c * 0.72 : c * 1.9 + 0.06, vein * 0.55) * (1.0 - 0.3 * gap);
  }
  if (kind == 12 || kind == 13) {                                // brick; painted block
    vec2 s = kind == 12 ? vec2(0.2032, 0.0677) : vec2(0.4, 0.2);
    float row = floor(st.y / s.y), x = st.x + mod(row, 2.0) * s.x * 0.5, r = h21(vec2(floor(x / s.x), row));
    float gap = max(joint(x, s.x, 0.01, px), joint(st.y, s.y, 0.01, px)), k = finer(s.y, px);
    if (kind == 13) return c * (1.0 + 0.03 * (r - 0.5) + 0.05 * finer(0.02, px) * (vnoise(st * 120.0) - 0.5)) * (1.0 - 0.13 * gap);
    return mix(c * (1.0 + 0.3 * (r - 0.5) * k + 0.12 * (vnoise(st * 70.0) - 0.5) * finer(0.03, px)), mix(c, vec3(0.45, 0.42, 0.38), 0.65), gap);
  }
  if (kind == 14) return c * (1.0 + 0.16 * (vnoise(st * 1.7) - 0.5) + 0.1 * (vnoise(st * 9.0) - 0.5) + 0.06 * finer(0.02, px) * (vnoise(st * 110.0) - 0.5));
  if (kind == 15) {                                              // suspended ceiling
    float g = max(joint(st.x, scale, 0.024, px), joint(st.y, scale, 0.024, px));
    float spot = smoothstep(0.7, 0.8, vnoise(st * 150.0)) * finer(0.012, px);
    return mix(c * (0.965 - 0.1 * spot), min(c * 1.05, vec3(1.0)), g);
  }
  if (kind == 16) {                                              // wood grain
    vec2 q = grainS ? st.yx : st;
    float g = vnoise(vec2(q.x * 70.0, q.y * 2.4)) * 0.6 + vnoise(vec2(q.x * 210.0, q.y * 7.0)) * 0.4;
    return c * (1.0 + 0.07 * (vnoise(vec2(q.x * 9.0, q.y * 0.9)) - 0.5) + 0.2 * finer(0.012, px) * (g - 0.5));
  }
  if (kind == 17) { vec2 q = grainS ? st.yx : st; return c * (1.0 + 0.09 * finer(0.006, px) * (vnoise(vec2(q.x * 420.0, q.y * 6.0)) - 0.5)); }
  if (kind == 18) {                                              // rows of books
    float s = st.x / 0.034, i = floor(s), r = h21(vec2(i, 5.0)), q = fract(s), k = finer(0.034, px);
    vec3 dye = 0.5 + 0.5 * cos(6.2831 * (vec3(r) + vec3(0.0, 0.12, 0.27)) + vec3(0.0, 0.6, 1.1));
    vec3 one = mix(dye * 0.5 + 0.06, vec3(dot(dye, vec3(0.33))) * 0.7 + 0.08, 0.45);
    float edge = smoothstep(0.0, 0.14, q) * smoothstep(1.0, 0.86, q);
    return mix(c, one * (0.55 + 0.45 * edge), k);
  }
  return c;
}
`;

// The pane of a front door seen from the street: the hue and the mirror of the panes beside it (glassHue() and glassMirror() in src/building-glass.js,
// with the plain row of houses across the street).
const PANE = /* glsl */`
        if (vOut > 0.0 && gl_FrontFacing) {
          vec3 to = normalize(outAt - cameraPosition), R = reflect(to, outN);
          float F = 0.09 + 0.91 * pow(1.0 - clamp(-dot(to, outN), 0.0, 1.0), 5.0), away = 25.0 / max(dot(R, outN), 0.1);
          vec3 amb = (uOutSky + uOutGround) * 0.5 * RECIPROCAL_PI, houses = vec3(0.34, 0.26, 0.205) * amb;
          houses = mix(vec3(0.24) * amb, houses, smoothstep(-0.4, 0.4, outAt.y + R.y * away));
          vec3 mirror = mix(houses, mix(uOutAir.rgb, uOutTop, sqrt(max(R.y, 0.0))), smoothstep(-0.3, 0.3, outAt.y + R.y * away - 13.0));
          float through = 0.83 * (1.0 - F), a = 1.0 - through;
          diffuseColor.a = mix(diffuseColor.a, a, vOut);
          reflectedLight.directDiffuse *= 1.0 - vOut; reflectedLight.indirectDiffuse *= 1.0 - vOut;
          totalEmissiveRadiance = mix(totalEmissiveRadiance, mirror * F / a, vOut);
        }`;

/** see-through: the pane's own share of what is seen. */
export function createInteriorMaterial(uniforms, glass) {
  const m = new THREE.MeshLambertMaterial(glass ? { transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true } : {});
  m.fog = false;
  if (glass) { // leaves the target's alpha to the ambient occlusion, see keepAmbientAlpha() in src/ambient-occlusion.js
    m.blending = THREE.CustomBlending; m.blendSrc = THREE.SrcAlphaFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor;
    m.blendSrcAlpha = THREE.ZeroFactor; m.blendDstAlpha = THREE.OneMinusSrcAlphaFactor;
  }
  m.name = glass ? 'interior-glass' : 'interior';
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${FRAG_PARS}`)
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        vec3 way = abs(vPN);
        vec2 st = way.y > 0.7 ? vP.xz : vec2(dot(vP.xz, normalize(vec2(-vPN.z, vPN.x) + 1e-5)), vP.y);
        vec2 fw = fwidth(st);
        float px = max(fw.x, fw.y);
        int kind = int(vMatA.a + 0.5);
        diffuseColor.rgb = max(surface(kind, vMatA.rgb, max(vMatB.x, 0.01), vMatB.y, st, px, vWay.y > 0.5), 0.0);
        diffuseColor.rgb *= vShade * vShade;
        ${glass ? 'diffuseColor.a = vMatB.x < 0.95 ? 0.82 : 0.1;' : ''}
      `)
      // corners and the floor by the furniture are shaded already: only half of the occlusion on top
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>${glass ? '' : '\ngl_FragColor.a *= mix(0.5, 1.0, vOut);'}`)
      .replace('#include <lights_fragment_end>', /* glsl */`#include <lights_fragment_end>
        vec3 lm = vLight.w > 0.5 ? texture2D(tLight, vLight.xy).rgb : vLight.rgb;
        lm = lm * lm * 4.0;
        vec3 room = uDay * lm.r + uEve * lm.g + uAlw * lm.b;
        vec3 outAt = vec3(0.0), outN = vec3(0.0);
        reflectedLight.indirectDiffuse = room * BRDF_Lambert(diffuseColor.rgb);
        if (vOut + vLeaf > 0.0) { // as on the walls: sky and ground, less near the ground, and the lamps over the doors
          outAt = cameraPosition + (vec4(-vViewPosition, 0.0) * viewMatrix).xyz; outN = inverseTransformDirection(normal, viewMatrix);
          float up = max(outAt.y - uOutAir.w, 0.0);
          vec3 soil = 1.0 - 0.07 * (1.0 - smoothstep(0.05, 0.75, up)) * vec3(0.86, 0.94, 1.0);
          vec3 open_ = mix(uOutGround, uOutSky, 0.5 * outN.y + 0.5) * (1.0 - 0.42 * exp(-4.0 * up));
          if (wallLightOn > 0.0) open_ += wallLights(outAt, outN) * PI;
          // a room is lit far brighter than a front in the shade: swung in, a grey door would turn white
          const vec3 eyeLight = vec3(0.21, 0.72, 0.07);
          float bright = dot(room, eyeLight), most = max(1.25 * dot(open_, eyeLight), 0.4 * bright);
          reflectedLight.indirectDiffuse *= mix(1.0, min(1.0, most / max(bright, 1e-4)), vLeaf);
          reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, soil * open_ * BRDF_Lambert(diffuseColor.rgb), vOut);
        }
        if (vMatB.w > 0.0) {                                     // lamps, signs, screens
          float g = vWay.x < 0.5 ? (vWay.z > 0.5 ? uGlow.y : uGlow.x) : vWay.x < 1.5 ? uGlow.y : vWay.x < 2.5 ? uGlow.z : uGlow.w;
          totalEmissiveRadiance += vMatA.rgb * vMatB.w * g;
          reflectedLight.indirectDiffuse *= 1.0 - 0.6 * min(1.0, vMatB.w * g);
          if (vWay.x > 2.5) reflectedLight.indirectDiffuse *= 0.2;   // coloured glass is dark once the day behind it is gone
        }
        if (vMatB.z > 0.0) {                                     // polish: the room's light at a flat angle
          float f = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 4.0);
          totalEmissiveRadiance += room * RECIPROCAL_PI * vMatB.z * (0.05 + 0.6 * f) * (1.0 - vOut);
          ${glass ? 'diffuseColor.a = min(1.0, diffuseColor.a + 0.35 * f);' : ''}
        }
        ${glass ? PANE : ''}
      `);
  };
  m.customProgramCacheKey = () => (glass ? 'interior-glass-6' : 'interior-6');
  return m;
}

/** The table of materials as a texture, colours linear. list: values as in the files. */
export function materialTexture(list) {
  const data = new Float32Array(3 * Math.max(1, list.length) * 4), c = new THREE.Color();
  list.forEach(([hex, kind, scale, tone, gloss, glow, on, slot], i) => {
    c.set(hex);
    data.set([c.r, c.g, c.b, kind, scale, tone, gloss, glow, on, slot, 0, 0], i * 12);
  });
  const t = new THREE.DataTexture(data, 3, Math.max(1, list.length), THREE.RGBAFormat, THREE.FloatType);
  t.needsUpdate = true;
  return t;
}
