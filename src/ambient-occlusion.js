// Screen-space ambient occlusion: the soft shade in corners, under ledges and sills, round stoops
// and where buildings, cars and people meet the ground.
//
// It works on what the frame already has. The scene target keeps its depth (three.js resolves the
// multisampled depth into the depth texture together with the colour). Then, at half the target's
// size:
//   1. occlusion   position and normal from the depth, SAMPLES taps on a spiral that is turned and
//                  stretched per pixel in a 4x4 pattern; writes (occlusion, 1 / distance)
//   2. blur across  } five taps each, weights 1 2 2 2 1, which cancel a 4x4 pattern exactly; taps
//   3. blur down    } on another surface are left out
// and the upscale to the canvas (main.js's last pass) is replaced by one that also lays the shade
// over the picture. So three passes more than without, and none of them counts in frame.calls.
//
// Ambient light is shaded, and a little (DIRECT) of what the sun and the lamps give. Every opaque
// lit material writes the luminance of the hemisphere light in its colour into the target's alpha
// (see the shader chunk below), so the last pass knows which share of a pixel is ambient and darkens
// that. The sky, lamp glasses, lit windows and other unlit things are never darkened. A shader that
// adds light of its own (a room behind glass, a reflection) should add it to totalEmissiveRadiance;
// what it adds to reflectedLight.indirectDiffuse counts as ambient.
//
// Texture fetches: 1 + 4 + SAMPLES in the first pass and 5 in each blur, so 24 per half-size pixel
// (21 with the preset's `ao: 1`); the last pass makes 2 more than the plain upscale per canvas pixel,
// and 4 on top at the edges of things.
import * as THREE from 'three';
import { TONE_GLSL, toneUniforms } from './look.js';

// ---- Tunables --------------------------------------------------------------------------------
const SAMPLES = { 1: 6, 2: 9 };             // by the preset's `ao`
const WIDE = 3, WIDER = 2.4, WEIGH = 1.7;   // every third tap reaches so much farther: the shade under a car, in a porch, at the foot of a house
const RADIUS_NEAR = 0.3, RADIUS_FAR = 0.8;  // m: how far a surface shades another...
const RADIUS_GROW = 0.04;                   // ...growing by this much per metre from the camera
const RADIUS_MAX = 0.15;                    // of the picture's height: keeps taps close together
const FADE_NEAR = 55, FADE_FAR = 125;       // m from the camera: fades out between these
const FOG_CLEAR = 0.3;                      // gone where the fog is this dense, if that is nearer
const BIAS = 0.1;                           // sine of the angle below which a bend is flat
const GAIN = 6.5;                           // about 2.4 is half shade at the foot of a wall; the blur takes some back
const STRENGTH = 0.95, MOST = 0.8;          // share of the shade that is shown; its limit
const DIRECT = 0.2;                         // and of that, how much falls on the light of sun and lamps: a crease in the sun is one too
const SAME_SURFACE = 0.015;                 // relative distance: more than this is another surface
const HIGHEST = 100;                        // m: no roof is higher (for skipping the passes)
const UNLIT = [0.6, 0.9];                   // alpha above any ambient light: not a lit material

// ---- The ambient light in the alpha channel --------------------------------------------------
// Alpha of the scene target is free: nothing blends with it and the canvas gets 1. Lit opaque
// materials (all MeshLambertMaterial here) put their ambient light in it; it stays below 0.5 with
// the lights of src/daynight.js. Everything else opaque writes 1, which means "leave alone".
THREE.ShaderChunk.opaque_fragment += /* glsl */`
#if defined( LAMBERT ) && defined( OPAQUE )
  gl_FragColor.a = min(dot(reflectedLight.indirectDiffuse, vec3(0.2126, 0.7152, 0.0722)), ${UNLIT[0]});
#endif
`;

/**
 * Blended materials must not write their opacity there: light added on top (glows, pools of light,
 * lit windows) leaves the ambient light as it is, a pane or a painted shadow covers its share.
 * The colours blend exactly as before. Call it once all materials exist.
 */
export function keepAmbientAlpha(scene) {
  scene.traverse((o) => {
    if (!o.material) return;
    for (const m of [o.material].flat()) {
      if (!m.transparent || m.premultipliedAlpha) continue;
      const adds = m.blending === THREE.AdditiveBlending;
      if (!adds && m.blending !== THREE.NormalBlending) continue;
      m.blending = THREE.CustomBlending;
      m.blendEquation = THREE.AddEquation;
      m.blendSrc = THREE.SrcAlphaFactor;
      m.blendDst = adds ? THREE.OneFactor : THREE.OneMinusSrcAlphaFactor;
      m.blendSrcAlpha = THREE.ZeroFactor;
      m.blendDstAlpha = m.blendDst;
    }
  });
}

// ---- Shaders ---------------------------------------------------------------------------------
const VERT = /* glsl */`
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

// 1 / distance is a straight line across the picture on any flat surface, however slanted, so it is
// what the passes compare; it also comes out of the depth buffer without a division.
const DEPTH = /* glsl */`
uniform highp sampler2D tDepth;
uniform vec2 uDepth;              // 1 / distance = uDepth.x - uDepth.y * depth
float nearness(ivec2 p) { return uDepth.x - uDepth.y * texelFetch(tDepth, p, 0).r; }
`;

const OCCLUSION = /* glsl */`
${DEPTH}
uniform vec2 uSize;               // of the scene target, pixels
uniform vec2 uRay;                // view ray slope at the right and top edges of the picture
uniform float uScale;             // pixels per metre at 1 m
uniform vec2 uFade;

vec3 viewPos(ivec2 p) {
  vec2 ndc = (vec2(p) + 0.5) / uSize * 2.0 - 1.0;
  return vec3(ndc * uRay, -1.0) / nearness(p);
}
// the step to the neighbour on the same surface: of two opposite ones, the one less far off
vec3 along(ivec2 p, ivec2 d, vec3 at, ivec2 last) {
  vec3 a = viewPos(min(p + d, last)) - at, b = at - viewPos(max(p - d, ivec2(0)));
  if (p.x + d.x > last.x || p.y + d.y > last.y) return b;
  if (p.x < d.x || p.y < d.y) return a;
  return abs(a.z) < abs(b.z) ? a : b;
}
void main() {
  ivec2 h = ivec2(gl_FragCoord.xy), last = ivec2(uSize) - 1, p = min(h * 2, last);
  float near = nearness(p);
  gl_FragColor = vec4(0.0, near, 0.0, 1.0);
  if (near * uFade.y <= 1.0) return;            // sky, and too far away
  float dist = 1.0 / near;
  vec3 at = vec3(((vec2(p) + 0.5) / uSize * 2.0 - 1.0) * uRay, -1.0) * dist;
  vec3 n = normalize(cross(along(p, ivec2(1, 0), at, last), along(p, ivec2(0, 1), at, last)));

  float radius = clamp(${f(RADIUS_NEAR)} + ${f(RADIUS_GROW)} * dist, ${f(RADIUS_NEAR)}, ${f(RADIUS_FAR)});
  float reach = min(radius * uScale * near, ${f(RADIUS_MAX)} * uSize.y); // in pixels
  radius = reach / (uScale * near);

  // 4x4 ordered pattern: sixteen turns of the spiral, and as many offsets along it
  int xy = h.x ^ h.y;
  float k = float(((xy & 1) << 3) | ((h.y & 1) << 2) | (xy & 2) | ((h.y & 2) >> 1));
  float turn = k * ${f(Math.PI / 8)};
  float start = fract(k * 0.4375 + 0.03125);
  vec2 dir = vec2(cos(turn), sin(turn));
  float sum = 0.0;
  for (int i = 0; i < SAMPLES; i++) {
    float r = (float(i) + start) / float(SAMPLES), much = i % ${WIDE} == ${WIDE - 1} ? ${f(WIDER)} : 1.0, R = radius * much;
    ivec2 q = clamp(p + ivec2(round(dir * (1.5 + r * reach * much))), ivec2(0), last);
    dir = mat2(${f(Math.cos(2.399963))}, ${f(Math.sin(2.399963))}, ${f(-Math.sin(2.399963))}, ${f(Math.cos(2.399963))}) * dir;
    vec3 v = viewPos(q) - at;
    float d2 = dot(v, v) + 1e-7;
    // how far the tap stands above this surface; nothing from beyond the radius, so a post or a
    // person in front of a distant wall leaves no rim on it
    sum += max(dot(v, n) * inversesqrt(d2) - ${f(BIAS)}, 0.0) * max(1.0 - d2 / (R * R), 0.0) * (much > 1.0 ? ${f(WEIGH)} : 1.0);
  }
  float occ = min(sum * ${f(GAIN / (1 - BIAS))} / float(SAMPLES), ${f(MOST)});
  occ *= 1.0 - smoothstep(uFade.x, uFade.y, dist);
  occ *= smoothstep(1.0, 4.0, reach);
  gl_FragColor.r = occ;
}`;

const BLUR = /* glsl */`
uniform sampler2D tAO;
uniform ivec2 uStep;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), last = textureSize(tAO, 0) - 1;
  vec2 c = texelFetch(tAO, p, 0).rg;
  float sum = c.r * 2.0, weight = 2.0;
  for (int i = 1; i <= 2; i++) {
    vec2 a = texelFetch(tAO, max(p - uStep * i, ivec2(0)), 0).rg;
    vec2 b = texelFetch(tAO, min(p + uStep * i, last), 0).rg;
    // the same distance, or both on one slanted plane with this pixel
    float plane = abs(a.g + b.g - 2.0 * c.g);
    vec2 off = min(abs(vec2(a.g, b.g) - c.g), vec2(plane)) / (c.g * ${f(SAME_SURFACE)});
    vec2 w = max(1.0 - off, 0.0) * (i == 1 ? 2.0 : 1.0);
    sum += dot(w, vec2(a.r, b.r));
    weight += w.x + w.y;
  }
  gl_FragColor = vec4(sum / weight, c.g, 0.0, 1.0);
}`;

const APPLY = /* glsl */`
${TONE_GLSL}
${DEPTH}
uniform sampler2D tScene;
uniform sampler2D tAO;
uniform vec2 uSize;
uniform vec2 uHalf;
uniform float uFar;
varying vec2 vUv;
float shade() {
  ivec2 p = min(ivec2(vUv * uSize), ivec2(uSize) - 1);
  float near = nearness(p);
  if (near * uFar <= 1.0) return 0.0;
  // half-size pixel i was taken at pixel 2i: between two of them the sampler gives the mean
  vec2 s = texture2D(tAO, (vec2(p) * 0.5 + 0.5) / uHalf).rg;
  if (abs(s.g - near) < near * ${f(SAME_SURFACE)}) return s.r;
  // an edge: go by the neighbours at this pixel's own distance; if there is none, hardly any shade
  ivec2 a = p / 2, b = min(a + (p & 1), ivec2(uHalf) - 1);
  vec4 occ, at;
  s = texelFetch(tAO, a, 0).rg; occ.x = s.r; at.x = s.g;
  s = texelFetch(tAO, ivec2(b.x, a.y), 0).rg; occ.y = s.r; at.y = s.g;
  s = texelFetch(tAO, ivec2(a.x, b.y), 0).rg; occ.z = s.r; at.z = s.g;
  s = texelFetch(tAO, b, 0).rg; occ.w = s.r; at.w = s.g;
  vec4 w = 1.0 / (abs(at - near) / near + 0.002);
  return dot(w, occ) / (dot(w, vec4(1.0)) + 60.0);
}
void main() {
  vec4 c = texture2D(tScene, vUv); c.rgb = lookSoften(tScene, c.rgb, vUv);
  float light = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722)), ambient = min(c.a / max(light, 1e-4), 1.0);
  ambient = mix(ambient, 1.0, ${f(DIRECT)} * (1.0 - smoothstep(0.8, 1.6, light))) * (1.0 - smoothstep(${f(UNLIT[0])}, ${f(UNLIT[1])}, c.a)); // (brighter than that no sun makes a wall: it shines itself)
  float dark = 0.0;
  #ifdef SHOW_ONLY
    dark = shade() * ${f(STRENGTH)} * (SHOW_ONLY > 1 ? ambient : 1.0);
    c.rgb = vec3(1.0);
  #else
    if (ambient > 0.004) dark = shade() * ${f(STRENGTH)} * ambient;
  #endif
  #ifdef SHOW_ONLY
    gl_FragColor = vec4(c.rgb * (1.0 - dark), 1.0);
  #else
    gl_FragColor = vec4(lookFilm(lookTone(lookOver(c.rgb * (1.0 - dark), vUv)), vUv), 1.0);
  #endif
  #include <colorspace_fragment>
  // half a step of 8-bit noise, so that the soft edge of the shade does not band on flat colours
  if (dark > 0.0) gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
}`;

function f(x) { return Number.isInteger(x) ? `${x}.0` : String(+x.toFixed(7)); }

// ---- The passes ------------------------------------------------------------------------------

/**
 * The shade for one renderer. `params` is the page's query: ?ao=0 and ?ao=1 win over the quality
 * preset; ?ao=only shows the shade alone, ?ao=ambient the shade as it is laid over the ambient light.
 *
 *   wanted(preset)              should it run with this preset ({ ao: 1 or 2 }, 1 the cheap form)?
 *   depthTexture(w, h)          for the scene target's `depthTexture` option
 *   attach(target, preset)      the scene target to work on (with a depth texture), or null for off;
 *                               call it whenever the target is made anew
 *   render(camera, fog)         draws the finished picture on the canvas and returns true, or
 *                               returns false when there is nothing to do and the plain upscale will
 *                               do. Call it after the scene has been drawn into the target.
 */
export function createAmbientOcclusion(renderer, params) {
  const asked = params.get('ao');
  const only = asked === 'only' ? 1 : asked === 'ambient' ? 2 : 0;
  const forced = asked === '0' ? false : asked === null || asked === '' ? null : true;

  const scene = new THREE.Scene();
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  scene.add(quad);

  const shared = {
    tDepth: { value: null }, uDepth: { value: new THREE.Vector2() },
    uSize: { value: new THREE.Vector2(1, 1) }, uFade: { value: new THREE.Vector2(FADE_NEAR, FADE_FAR) },
  };
  const pass = (fragmentShader, uniforms, defines = {}) => new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader, uniforms, defines,
    depthTest: false, depthWrite: false, blending: THREE.NoBlending, fog: false, toneMapped: false,
  });
  const { tDepth, uDepth, uSize, uFade } = shared;
  const rays = { uRay: { value: new THREE.Vector2() }, uScale: { value: 1 } };
  const levels = { 1: pass(OCCLUSION, { tDepth, uDepth, uSize, uFade, ...rays }, { SAMPLES: SAMPLES[1] }), 2: pass(OCCLUSION, { tDepth, uDepth, uSize, uFade, ...rays }, { SAMPLES: SAMPLES[2] }) };
  let occlusion = levels[2];
  const across = pass(BLUR, { tAO: { value: null }, uStep: { value: new THREE.Vector2(1, 0) } });
  const down = pass(BLUR, { tAO: { value: null }, uStep: { value: new THREE.Vector2(0, 1) } });
  const apply = pass(APPLY, { tDepth, uDepth, uSize, tScene: { value: null }, tAO: { value: null }, uHalf: { value: new THREE.Vector2() }, uFar: { value: FADE_FAR }, ...toneUniforms }, only ? { SHOW_ONLY: only } : {});

  let source = null, a = null, b = null, ran = false;
  const half = (w, h) => new THREE.WebGLRenderTarget(w, h, {
    format: THREE.RGFormat, type: THREE.HalfFloatType, depthBuffer: false,
    minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter,
  });
  function draw(material, to) {
    quad.material = material;
    renderer.setRenderTarget(to);
    renderer.render(scene, flat);
  }

  return {
    enabled: true, // for comparing pictures: false leaves the passes out without a new target
    wanted: (preset) => forced ?? preset.ao > 0,
    depthTexture: (w, h) => new THREE.DepthTexture(w, h, THREE.UnsignedInt248Type, undefined, undefined, undefined, undefined, undefined, undefined, THREE.DepthStencilFormat), // 24 bits, as without, and the ground's stencil
    attach(target, preset) {
      a?.dispose(); b?.dispose();
      a = b = null; source = target; ran = false;
      if (!target) return;
      occlusion = levels[preset?.ao] ?? levels[2];
      const w = Math.ceil(target.width / 2), h = Math.ceil(target.height / 2);
      a = half(w, h); b = half(w, h);
      tDepth.value = target.depthTexture;
      uSize.value.set(target.width, target.height);
      across.uniforms.tAO.value = a.texture;
      down.uniforms.tAO.value = b.texture;
      apply.uniforms.tScene.value = target.texture;
      apply.uniforms.tAO.value = a.texture;
      apply.uniforms.uHalf.value.set(w, h);
    },
    /** Have the passes' shaders made, ahead of the first picture (call attach first). */
    ask() {
      if (!source) return;
      for (const [material, to] of [[occlusion, a], [across, b], [apply, null]]) { quad.material = material; renderer.setRenderTarget(to); renderer.compile(scene, flat); }
    },
    render(camera, fog) {
      ran = false;
      if (!source || !this.enabled) return false;
      const far = fog ? Math.min(FADE_FAR, fog.near + FOG_CLEAR * (fog.far - fog.near)) : FADE_FAR;
      if (camera.position.y > HIGHEST + far) return false; // ?view=top: everything is too far away
      const { near: n, far: z } = camera, e = camera.projectionMatrix.elements;
      uDepth.value.set(1 / n, (z - n) / (z * n));
      rays.uRay.value.set(1 / e[0], 1 / e[5]);
      rays.uScale.value = source.height * e[5] / 2;
      uFade.value.set(Math.min(FADE_NEAR, far * 0.5), far);
      apply.uniforms.uFar.value = far;
      draw(occlusion, a);
      draw(across, b);
      draw(down, a);
      draw(apply, null);
      return ran = true;
    },
    stats() {
      if (!source) return `ambient occlusion off${forced === false ? ' (?ao=0)' : ''}`;
      return `ambient occlusion ${ran ? 'on' : 'idle'}${forced ? ' (?ao)' : ''}  ${a.width}x${a.height}  ${occlusion.defines.SAMPLES} samples, 3 passes`;
    },
  };
}
