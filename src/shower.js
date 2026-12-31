// What falls out of the sky: the rain of the evening shower, and in winter snowflakes.
//
//   const fall = createShower(ctx)      once, in src/world-start.js; ctx.weather.fall = fall
//   fall.update(dt, c, much, snow)    every picture, from src/weather.js: much 0 (dry) .. 1, snow: flakes in place of rain
//   isCovered(x, y, z)                is there a roof or a bridge over that point? (the same question the shader asks; src/sound.js)
//
// PIECES in one draw call, two triangles each. A piece is four numbers that never change: its place in a box and a number of
// its own. The box stands round what the eye looks at and the vertex shader wraps every piece into it, so each hangs in the
// world where it is while the eye moves, and nothing is sent to the graphics card but a few uniforms. Every fourth piece of
// the rain is a splash on the ground.
// Dry places: lookDeck knows how high the roof or the bridge over every spot is (src/look-fields.js, src/open-sky.js); a piece
// under that height is folded up to nothing. So it is dry under canopies, bridges and in every room, and nobody has to
// ask where the player is. Only the trolley he rides in moves: its sections are handed over (uFallCar).
// While it is dry nothing is drawn at all; the shader is made while the game loads, as every other.
import * as THREE from 'three';
import { DECK_CELL, DECK_LOW, DECK_MAX, LAMP_FADE, LAMP_MAX, lookUniforms, skyUniforms } from './look.js';
import { STEP } from './open-sky.js';
import { WATER_HIGH, WATER_LOW, WATER_PART } from './streets/water-level.js';
import { gustAt } from './wind.js';

export const PIECES = [300, 600, 1200];  // by the level: low, medium, high and ultra
export const BOX = [26, 14, 26];         // m
const AHEAD = 8, UP = 1.5;               // m: the box's middle before and over the eye (at its rim everything has faded)
// Time goes round in CYCLE s: a float cannot hold hours and hundredths at once. All that moves comes out even over it: every
// speed is a whole number of boxes, every sway a whole number of swings, every splash a whole part.
export const CYCLE = 600;
const SPEED = { rain: [320, 64], snow: [38, 22] }; // boxes fallen through in a cycle, and so many more by its number: 7.5 to 9 m/s, 0.9 to 1.4
const SPLASHES = 2000;                   // a cycle: each lasts 0.3 s
const BLOWN = { rain: [1.05, 0.35], snow: [0.5, 0.17] }; // m/s, east and south: the way of the wind of src/drift.js
const TOP = 255 * STEP;                  // m: the white of the roof heights in lookDeck's blue (src/open-sky.js)
const HIGH = [25, 60];                   // m over the player: from the view from above nothing is seen of it
const SOFT = 40;                         // so many pieces come and go softly, not at a stroke

const PARS = /* glsl */ `
attribute vec4 iPiece;      // its place in the box, 0..1; a number of its own
uniform vec4 uFall;         // seconds (they go round), how many fall, 1 snow, width of a pixel 1 m away
uniform vec3 uFallAt;       // the middle of the box
uniform vec4 uFallWind;     // how far the wind has blown; how the streaks lean, m to the side for each m up
uniform vec4 uFallCar[5];   // the trolley he rides in: both ends of each section
uniform float uFallCarTop;  // m
uniform sampler2D lookDeck, lookLamps, lookLow, lookField;
uniform vec4 lookBox, lookState;
uniform vec3 skyZenith, skyHorizon, skySunC, skySun;
uniform float skySunVis;
varying vec4 vFall;         // across and along the piece; half its width in pixels (rain), its kind (0 streak, 1 splash, 2 flake)
varying vec4 vFallC;        // colour, how solid
vec3 fallWrap(vec3 p) { const vec3 B = vec3(${BOX.map((v) => v.toFixed(1)).join(', ')}); return uFallAt + mod(p - uFallAt + 0.5 * B, B) - 0.5 * B; }
/** How high the roof or the bridge over a place is; 0: open sky. */
float fallRoof(vec4 deck) { return max(deck.r * ${DECK_MAX.toFixed(1)}, deck.b * ${TOP.toFixed(1)}); }
`;
const BODY = /* glsl */ `
vec3 transformed = vec3(0.0, -900.0, 0.0); // (all four corners there: nothing)
vFall = vec4(0.0); vFallC = vec4(0.0);
{
  const vec3 B = vec3(${BOX.map((v) => v.toFixed(1)).join(', ')});
  float own = iPiece.w, turn = own * 6.2831853, t = uFall.x, much = clamp((uFall.y - float(gl_InstanceID)) / ${SOFT.toFixed(1)}, 0.0, 1.0);
  bool snow = uFall.z > 0.5, splash = !snow && gl_InstanceID % 4 == 3;
  vec3 p = iPiece.xyz * B; float age = 0.0, soft = 0.0;
  if (splash) { // each time another place
    float n = t * ${(SPLASHES / CYCLE).toFixed(6)} + own; age = fract(n);
    p.xz = fract(iPiece.xz + floor(n) * vec2(0.7548777, 0.5698403)) * B.xz;
  } else {
    float whole = snow ? ${SPEED.snow[0].toFixed(1)} + floor(own * ${SPEED.snow[1].toFixed(1)}) : ${SPEED.rain[0].toFixed(1)} + floor(own * ${SPEED.rain[1].toFixed(1)});
    p.y -= t * whole * ${(BOX[1] / CYCLE).toFixed(8)}; p.xz += uFallWind.xy;
    if (snow) { float w = t * ${(2 * Math.PI / CYCLE).toFixed(8)}; p.xz += 0.22 * vec2(sin(w * floor(80.0 + 70.0 * own) + turn), cos(w * floor(60.0 + 80.0 * own) + turn * 3.0)); }
  }
  p = fallWrap(p);
  vec2 uv = (p.xz - lookBox.xy) * lookBox.zw; ivec2 size = textureSize(lookDeck, 0);
  vec4 deck = texelFetch(lookDeck, clamp(ivec2(floor((p.xz - lookBox.xy) / ${DECK_CELL.toFixed(1)})), ivec2(0), size - 1), 0);
  float roof = fallRoof(deck); bool dry = roof > 0.3 && p.y < roof;
  if (splash) { // on the ground, on a bridge, on the river; not where the turnpike's cut or the edge of the water makes the height uncertain
    float low = textureLod(lookLow, uv, 0.0).r, road = textureLod(lookField, uv, 0.0).r;
    dry = deck.b * ${TOP.toFixed(1)} > deck.r * ${DECK_MAX.toFixed(1)} + (deck.r > 0.01 ? 1.5 : 0.3); // (what stands on a bridge is as high as its rail)
    if (deck.r < 0.01 && low > 0.5) { p.y = p.z < ${WATER_PART.toFixed(1)} ? ${WATER_LOW.toFixed(2)} : ${WATER_HIGH.toFixed(2)}; if (low < 0.96) dry = true; }
    else { p.y = deck.r * ${DECK_MAX.toFixed(1)} - deck.g * ${DECK_LOW.toFixed(1)} - (road < 0.0 ? 0.15 : 0.0); soft = road < 0.0 || deck.r > 0.01 ? 0.0 : smoothstep(0.25, 0.36, low); }
    p.y += 0.02;
  } else if (p.y < uFallCarTop) for (int i = 0; i < 5; i++) {
    vec4 c = uFallCar[i]; vec2 a = p.xz - c.xy, d = c.zw - c.xy; if (length(a - d * clamp(dot(a, d) / max(dot(d, d), 1e-4), 0.0, 1.0)) < 1.45) dry = true;
  }
  vec3 eye = p - cameraPosition, off = abs(p - uFallAt) / (0.5 * B); float far = length(eye), px = uFall.w * far; vec3 view = eye / far;
  much *= smoothstep(1.2, 2.4, far) * (1.0 - smoothstep(0.7, 1.0, max(off.x, off.z))) * (splash ? 1.0 : 1.0 - smoothstep(0.8, 1.0, off.y));
  if (!dry && much > 0.0) {
    vec3 up = vec3(0.0, 1.0, 0.0), side = normalize(cross(up, view) + vec3(1e-5, 0.0, 0.0)), tone;
    // the light: the sky's, the sun's when one looks towards it (each drop sends it on), the lamps' after dark
    vec4 L = textureLod(lookLamps, uv, 0.0); float ground = deck.r * ${DECK_MAX.toFixed(1)} - deck.g * ${DECK_LOW.toFixed(1)}, over = p.y - ground;
    vec3 lamp = L.rgb * L.rgb * (${LAMP_MAX.toFixed(1)} * smoothstep(L.a, L.a + ${LAMP_FADE.toFixed(3)}, lookState.x) * (1.0 - 0.9 * smoothstep(4.5, 9.0, over)));
    vec3 sun = skySunC * (skySunVis * smoothstep(0.0, 0.08, skySun.y)); float into = max(dot(view, skySun), 0.0);
    vec3 sky = mix(skyHorizon, skyZenith, 0.3);
    if (snow) {
      float real = mix(0.013, 0.025, own), wide = max(real, 0.75 * px), quad = 1.16 * wide + px, s = t * ${(2 * Math.PI / CYCLE).toFixed(8)} * floor(60.0 * (own - 0.5)) + turn;
      vec2 q = mat2(cos(s), sin(s), -sin(s), cos(s)) * position.xy; vec3 top = cross(side, view);
      transformed = p + (side * position.x + top * position.y) * quad;
      vFall = vec4(q * quad / wide, wide / px, 2.0);
      tone = sky * 1.05 + 0.012 + sun * (0.34 + 0.5 * pow(into, 6.0)) + lamp * 0.42;
      much *= 0.92 * (real * real) / (wide * wide);
    } else if (splash) {
      float real = (0.012 + 0.04 * sqrt(age)) * (0.6 + 0.9 * own), wide = max(real, 1.2 * px); vec3 away = normalize(vec3(view.x, 0.0, view.z) + vec3(1e-5, 0.0, 0.0));
      transformed = p + side * position.x * wide + normalize(away + up * 0.25) * (position.y + 0.4) * wide; // (a little raised to the eye)
      vFall = vec4(position.xy, wide / px, 1.0);
      tone = sky * 1.1 + sun * (0.06 + 0.6 * pow(into, 4.0)) + lamp * 0.55;
      much *= 0.55 * (1.0 - age) * (real / wide) * (1.0 - 0.75 * soft); // (grass swallows them)
    } else {
      vec3 along = normalize(vec3(uFallWind.z, 1.0, uFallWind.w)); side = normalize(cross(along, view) + vec3(1e-5, 0.0, 0.0));
      float real = 0.0055, wide = max(real, px); // never thinner than a pixel: what it is too wide it is the fainter
      transformed = p + along * ((position.y * 0.5 + 0.5) * (0.35 + 0.17 * own)) + side * (position.x * 0.5 * (wide + 2.0 * px));
      vFall = vec4(position.x * 0.5 * (wide + 2.0 * px) / px, position.y * 0.5 + 0.5, 0.5 * wide / px, 0.0);
      tone = sky * 1.1 + sun * (0.08 + 0.9 * pow(into, 6.0)) + lamp * 0.6;
      much *= 0.42 * (real / wide);
    }
    // by night a drop out of the light is not a dark line before a lit window
    much *= clamp(dot(tone, vec3(0.2126, 0.7152, 0.0722)) * 5.0, 0.12, 1.0);
    vFallC = vec4(tone, much);
  }
}`;
const FRAGMENT = /* glsl */ `
{
  float a = vFallC.a;
  if (vFall.w < 0.5) a *= clamp(vFall.z + 0.5 - abs(vFall.x), 0.0, 1.0) * smoothstep(0.0, 0.12, vFall.y) * (1.0 - smoothstep(0.35, 1.0, vFall.y)); // a streak: brightest near its foot, soft at its sides
  else if (vFall.w < 1.5) { float w = clamp(1.1 / vFall.z, 0.13, 0.5); a *= 1.0 - smoothstep(0.0, w, abs(length(vFall.xy) - 1.0 + w)); } // a splash: a thin ring that opens
  else { // a flake: six sides, soft where it is only some pixels wide
    vec2 q = abs(vFall.xy); float r = max(q.x * 0.8660254 + q.y * 0.5, q.y), e = 1.0 / vFall.z;
    a *= 1.0 - smoothstep(1.0 - max(0.55, 0.5 * e), 1.0 + 0.5 * e, mix(length(vFall.xy), r, 0.6)); a *= 1.0 - 0.35 * smoothstep(0.35, 0.75, r) * step(4.0, vFall.z) * step(r, 0.8);
  }
  if (a < 0.004) discard;
  diffuseColor = vec4(vFallC.rgb, a);
}`;

/** Is there a roof or a bridge over the point? By the same map and the same rule as in the shader above (fallRoof). */
export function isCovered(x, y, z) {
  const im = lookUniforms.lookDeck.value.image, b = lookUniforms.lookBox.value, w = im.width, h = im.height; if (w < 2) return false;
  const n = im.data.length / (w * h), c = Math.min(w - 1, Math.max(0, Math.floor((x - b.x) / DECK_CELL))), r = Math.min(h - 1, Math.max(0, Math.floor((z - b.y) / DECK_CELL))), i = (r * w + c) * n;
  const roof = Math.max(im.data[i] / 255 * DECK_MAX, n > 2 ? im.data[i + 2] / 255 * TOP : 0);
  return roof > 0.3 && y < roof;
}
/** m/s of a piece with this number of its own. */
export const speedOf = (own, snow) => { const s = snow ? SPEED.snow : SPEED.rain; return (s[0] + Math.floor(own * s[1])) * BOX[1] / CYCLE; };

/** The pieces, the same in every game: spread evenly, so that also the first hundred of them fill the box. */
export function pieces(n = PIECES[PIECES.length - 1]) {
  const a = new Float32Array(n * 4), phi = 1.2207440846057596; // (steps by the root of x^4 = x + 1: they never clump)
  for (let i = 0; i < n; i++) { a[i * 4] = (0.5 + i / phi) % 1; a[i * 4 + 1] = (0.5 + i / phi ** 2) % 1; a[i * 4 + 2] = (0.5 + i / phi ** 3) % 1; const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; a[i * 4 + 3] = s - Math.floor(s); }
  return a;
}

export function createShower(ctx) {
  const max = PIECES[PIECES.length - 1], geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute('iPiece', new THREE.InstancedBufferAttribute(pieces(max), 4)); geometry.instanceCount = 0;
  const U = {
    uFall: { value: new THREE.Vector4(0, 0, 0, 0.002) }, uFallAt: { value: new THREE.Vector3() }, uFallWind: { value: new THREE.Vector4() },
    uFallCar: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) }, uFallCarTop: { value: -1e4 },
  };
  const { lookDeck, lookLamps, lookLow, lookField, lookBox, lookState } = lookUniforms;
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true });
  material.name = 'fall';
  material.onBeforeCompile = (sh) => {
    const { skyZenith, skyHorizon, skySunC, skySun, skySunVis } = skyUniforms;
    Object.assign(sh.uniforms, U, { lookDeck, lookLamps, lookLow, lookField, lookBox, lookState, skyZenith, skyHorizon, skySunC, skySun, skySunVis });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${PARS}`).replace('#include <begin_vertex>', BODY);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vFall, vFallC;').replace('#include <color_fragment>', FRAGMENT);
  };
  material.customProgramCacheKey = () => 'fall';
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'fall'; mesh.frustumCulled = false; mesh.renderOrder = 1500; mesh.userData.noShadow = true; // (after all else that is blended)
  mesh.matrixAutoUpdate = false;

  let met = false;
  const S = new Float64Array(4), TIME = 0, SINCE = 1, X = 2, Z = 3; // s, going round and not; how far the wind has blown
  const view = new THREE.Vector4(), F = U.uFall.value, at = U.uFallAt.value, W = U.uFallWind.value, frozen = !!ctx.params?.has?.('t');
  mesh.onBeforeRender = (renderer, scene, camera) => { met = true; renderer.getCurrentViewport(view); F.w = 2 / (camera.projectionMatrix.elements[5] * Math.max(1, view.w)); };
  return {
    mesh, uniforms: U,
    /** much: 0 dry .. 1; snow: flakes, not rain. */
    update(dt, c, much, snow) {
      const e = c.camera.matrixWorld.elements, high = c.player ? e[13] - c.player.position.y : 0;
      if (much > 0 && high > HIGH[0]) much *= 1 - THREE.MathUtils.smoothstep(high, HIGH[0], HIGH[1]);
      const most = PIECES[Math.min(PIECES.length - 1, Math.max(0, Math.round(lookState.value.y)))], n = much > 0 ? Math.min(most, Math.ceil(most * much)) : 0;
      geometry.instanceCount = n; mesh.visible = n > 0 || !met; // (dry: drawn with once, while the game loads, then left out)
      if (!n) return;
      if (frozen) dt = 0;
      S[TIME] = (S[TIME] + dt) % CYCLE; S[SINCE] += dt;
      F.x = S[TIME]; F.y = (most + SOFT) * much; F.z = snow ? 1 : 0;
      const wind = snow ? BLOWN.snow : BLOWN.rain, k = gustAt(S[SINCE], e[12]), fall = speedOf(0.5, snow);
      S[X] = (S[X] + wind[0] * k * dt) % BOX[0]; S[Z] = (S[Z] + wind[1] * k * dt) % BOX[2]; // (the wind never turns: always over 0)
      W.x = S[X]; W.y = S[Z]; W.z = -wind[0] * k / fall; W.w = -wind[1] * k / fall;
      const flat = Math.sqrt(e[8] * e[8] + e[10] * e[10]) || 1, reach = AHEAD * Math.min(1, flat * 1.5);
      at.x = e[12] - e[8] / flat * reach; at.y = e[13] + UP - e[9] * 3; at.z = e[14] - e[10] / flat * reach;
      const ride = c.ride, P = ride?.on ? ride.frame.p : null; U.uFallCarTop.value = P ? P[1] + 3.6 : -1e4;
      if (P) for (let i = 0; i < 5; i++) U.uFallCar.value[i].set(P[i * 6], P[i * 6 + 2], P[i * 6 + 3], P[i * 6 + 5]);
    },
    get count() { return geometry.instanceCount; },
  };
}
