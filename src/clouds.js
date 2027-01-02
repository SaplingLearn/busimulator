// The clouds of a fair day: heaps with flat feet and lit crowns, marched through as a volume. Doing that for every
// pixel of the sky would be far too much, so it is done for a map of the sky, one small tile a picture, and the sky
// (src/sky.js), the river, wet ground and window panes only read that map: twice a pixel, whatever the clouds cost.
//
//   const C = createClouds()
//   C.update(renderer, sunDir, hours, seconds, level)   once a picture; draws a tile when there is something to do
//   cloudUniforms, CLOUD_GLSL                    vec4 cloudAt(d, lod): what stands in direction d (normalised, d.y > 0):
//                                                r the sun's light in it, g the sky's, b haze before it, a cover; r, g, b times a
//                                                vec3 cloudsLit(sky, cloudAt(d, lod), d, ...): the sky with them, in the light of the hour
//
// The map holds two skies side by side. One is shown while the next is worked out, then they change over softly. In
// between the wind moves what is shown (cloudDrift), so nothing jumps. Light is kept as amounts, not colours: a sunset
// colours the clouds at once.
import * as THREE from 'three';

const SIZE = [384, 768, 1024];  // pixels a side of one sky, by level (lookState.y)
const TILE = 64;
const FIRST = 16;               // tiles a picture while there is no sky at all yet, or the hour was set
const EVERY = 7, SOFT = 2.5;    // s between two skies; s that they take to change over
const WIND = [0.0068, -0.0019]; // km a second: they come from the west
const OTHER = [1.35, -0.38];    // km: another piece of sky for every hour of the clock
const BASE = 1.25, TOP = 2.5;   // km: foot and highest crown
const NOISE = 64;

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const f = (x) => (Number.isInteger(x) ? `${x}.0` : String(x));

export const cloudUniforms = {
  cloudMap: { value: null }, // two skies, left and right
  cloudDrift: { value: new THREE.Vector4() }, // how far each has moved since it was drawn, in heights of the clouds' foot
  cloudMix: { value: new THREE.Vector2() },   // x: 0 the left one .. 1 the right one; y: 0 no clouds yet .. 1
};
{ const t = new THREE.DataTexture(new Uint8Array(4), 1, 1); t.needsUpdate = true; cloudUniforms.cloudMap.value = t; }

export const CLOUD_GLSL = /* glsl */ `
uniform sampler2D cloudMap;
uniform vec4 cloudDrift;
uniform vec2 cloudMix;
vec4 cloudSide(vec3 d, vec2 drift, float side, float lod) {
  vec3 a = normalize(vec3(d.xz - drift * d.y, d.y).xzy);
  vec2 uv = normalize(a.xz + 1e-6) * (0.5 - 0.5 * pow(asin(clamp(a.y, 0.0, 1.0)) * 0.63662, 0.7)) + 0.5;
  return textureLod(cloudMap, vec2((clamp(uv.x, 0.008, 0.992) + side) * 0.5, uv.y), lod);
}
/** lod: 0 sharp .. 4 as a ruffled mirror shows them */
vec4 cloudAt(vec3 d, float lod) {
  if (cloudMix.y <= 0.0 || d.y < 0.01) return vec4(0.0);
  vec4 c = cloudMix.x < 1.0 ? cloudSide(d, cloudDrift.xy, 0.0, lod) : vec4(0.0);
  if (cloudMix.x > 0.0) c = mix(c, cloudSide(d, cloudDrift.zw, 1.0, lod), cloudMix.x);
  return c * cloudMix.y;
}
/** C = cloudAt(d) before the sky c, in the light of the hour. The rest are the uniforms of src/sky.js. */
vec3 cloudsLit(vec3 c, vec4 C, vec3 d, vec3 horizon, vec3 zenith, vec3 sunC, vec3 glow, vec3 sun, float twilight, float sunVis) {
  if (C.a < 0.003) return c;
  float toward = max(dot(d, sun), 0.0), az = dot(normalize(sun.xz + 1e-5), normalize(d.xz + 1e-5)) * 0.5 + 0.5;
  float silver = 0.5 * pow(toward, 5.0) + 0.8 * pow(toward, 40.0); // thin edges before the sun shine
  vec3 lit = mix(vec3(dot(horizon, vec3(0.3333))), sunC, 0.6) * (1.55 * sunVis * (1.0 + silver * (1.0 - C.a)));
  lit += glow * (0.9 * twilight * az * az * az * (1.0 - smoothstep(0.0, 0.174, -sun.y)));
  vec3 own = (lit * C.r + mix(horizon, zenith, 0.35) * 0.82 * C.g) / C.a;
  return mix(c, mix(own, c, 0.85 * C.b / C.a), C.a);
}
`;

// ---- lumps: r big ones, g small ones, b slow waves; it repeats ------------------------------------------------------
const LUMPS = /* glsl */ `
varying vec2 vUv; uniform float slice;
vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float lump(vec3 p, float n) { // 1 in the middle of a lump, 0 between them
  p *= n; vec3 c = floor(p), q = p - c; float best = 9.0;
  for (int i = 0; i < 27; i++) { vec3 o = vec3(float(i % 3), float((i / 3) % 3), float(i / 9)) - 1.0, r = o + h33(mod(c + o, n) + n * 7.0) - q; best = min(best, dot(r, r)); }
  return 1.0 - min(1.0, sqrt(best));
}
float wave(vec3 p, float n) {
  p *= n; vec3 c = floor(p), q = p - c; q = q * q * (3.0 - 2.0 * q); float s = 0.0;
  for (int i = 0; i < 8; i++) { vec3 o = vec3(float(i & 1), float((i >> 1) & 1), float(i >> 2)), w = mix(1.0 - q, q, o); s += h33(mod(c + o, n) + n * 13.0).x * w.x * w.y * w.z; }
  return s;
}
void main() {
  vec3 p = vec3(vUv, slice);
  gl_FragColor = vec4(0.62 * lump(p, 4.0) + 0.26 * lump(p, 8.0) + 0.12 * lump(p, 16.0), 0.6 * lump(p, 8.0) + 0.28 * lump(p, 16.0) + 0.12 * lump(p, 24.0), 0.6 * wave(p, 4.0) + 0.27 * wave(p, 9.0) + 0.13 * wave(p, 19.0), 1.0);
}`;

const MARCH = /* glsl */ `
precision highp sampler3D;
varying vec2 vUv;
uniform sampler3D lumps;
uniform vec3 sun; uniform vec2 at; uniform float hour, cover; uniform int steps;
const float R = 6371.0, B = ${f(BASE)}, T = ${f(TOP)};
float height(vec3 p) { return p.y + dot(p.xz, p.xz) / (2.0 * R); }
/** How dense it is at p (km from the eye). */
float dense(vec3 p, bool fine) {
  float z = (height(p) - B) / (T - B); if (z <= 0.0 || z >= 1.0) return 0.0;
  vec3 q = vec3(p.x - at.x, p.y, p.z - at.y);
  vec4 w = textureLod(lumps, q / 5.3 + 0.2, 0.0); q.xz += (vec2(w.b, w.r) - 0.5) * 0.9; // nothing stands quite straight
  float field = textureLod(lumps, vec3(q.xz / 27.0, 0.13 + hour * 0.004), 0.0).b, heaps = textureLod(lumps, vec3(q.xz / 6.6 + 0.31, 0.61 + hour * 0.006), 0.0).r;
  float m = heaps * 0.95 + (clamp(field, 0.3, 0.62) - 0.5) * 0.7 - (0.632 - cover); if (m <= 0.0) return 0.0; // how much stands over this place
  m = min(1.0, m * 3.6);
  float crown = (0.12 + 0.88 * sqrt(m * (2.0 - m))) * (0.5 + 0.5 * smoothstep(0.3, 0.75, textureLod(lumps, vec3(q.xz / 11.0, 0.83), 0.0).b + 0.35 * m)), side = 1.0 - z / crown; if (side <= 0.0) return 0.0;
  float d = sqrt(m) * min(1.0, 1.6 * sqrt(side)) * smoothstep(0.0, 0.06, z);
  d -= (1.0 - textureLod(lumps, q / 2.1, 0.0).r) * 0.85 * (0.75 + 0.35 * z);
  if (d <= 0.0) return 0.0;
  if (fine) d -= (1.0 - textureLod(lumps, q / 0.95 + 0.4, 0.0).g) * 0.24 * (1.0 - 0.6 * d);
  return clamp(d * 3.6, 0.0, 1.0);
}
void main() {
  gl_FragColor = vec4(0.0);
  vec2 v = vUv * 2.0 - 1.0; float r = length(v); if (r >= 0.998) return;
  float e = pow(1.0 - r, 1.0 / 0.7) * 1.5707963, h = sin(e); if (h < 0.012) return;
  vec3 d = vec3(v / max(r, 1e-5) * cos(e), h).xzy;
  float t0 = -R * h + sqrt(R * R * h * h + 2.0 * R * B + B * B), t1 = -R * h + sqrt(R * R * h * h + 2.0 * R * T + T * T);
  t1 = min(t1, t0 + 14.0);
  // wide steps through clear air, narrow ones inside: on the way in, back to where it was still clear
  float wide = (t1 - t0) / float(steps), dt = wide, through = 1.0, bySun = 0.0, bySky = 0.0, far = 0.0; int clear = 0;
  float t = t0 + dt * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  for (int i = 0; i < steps * 3 && t < t1; i++, t += dt) {
    vec3 p = d * t; float n = dense(p, true);
    if (n <= 0.004) { if (dt < wide && ++clear > 5) dt = wide; continue; }
    clear = 0; if (dt >= wide && i > 0) { dt = wide * 0.2; t -= wide; continue; }
    float deep = 0.0, s = 0.07; vec3 q = p;
    for (int k = 0; k < 5; k++) { q += sun * s; deep += dense(q, k < 2) * s; s *= 1.7; }
    float z = clamp((height(p) - B) / (T - B), 0.0, 1.0);
    // light that comes straight, and what has been thrown about and still arrives
    float lit = (0.72 * exp(-deep * 9.0) + 0.28 * exp(-deep * 1.8)) * (1.0 - 0.45 * exp(-n * 5.0)), gone = 1.0 - exp(-n * dt * 13.0);
    bySun += through * gone * lit; bySky += through * gone * (0.55 + 0.45 * sqrt(z)); far += through * gone * t;
    through *= 1.0 - gone; if (through < 0.015) break;
  }
  float a = 1.0 - through; if (a < 0.004) return;
  float haze = 1.0 - exp(-max(0.0, far / a - 3.0) / 17.0);
  gl_FragColor = vec4(bySun, bySky, haze * a, a) * smoothstep(0.012, 0.05, h);
}`;

export function createClouds() {
  let scene = null, cam = null, quad = null, lumpy = null, march = null, map = null, lumps = null, size = 0;
  let side = 1, tile = -1, first = true, rush = false, last = 0, wait = 0, soft = 1;
  const drawn = [{ at: 0 }, { at: 0 }], next = { at: 0 }, // the second each was drawn for
     was = { sun: new THREE.Vector3(9, 9, 9), hours: NaN, level: -1 };

  /**
   * Its two shaders and the noise, ahead of the first picture, which would else come upon them while they are being made and wait.
   * In steps: gently() in src/first-draw.js.
   */
  function* ahead(renderer) {
    if (scene) return;
    make(); const into = lumps, mine = [lumpy, march];
    const to = (i, draw) => { const before = renderer.getRenderTarget(); renderer.setRenderTarget(into, i); draw(); renderer.setRenderTarget(before); };
    for (const m of mine) { quad.material = m; to(0, () => renderer.compile(scene, cam)); }
    for (const m of mine) { yield m; if (lumps !== into) return; } // (the graphics were lost meanwhile)
    for (let i = 0; i < NOISE && lumpy && lumps === into; i++) { to(i, () => slice(renderer, i)); if (i % 8 === 7) yield; }
    if (lumpy && lumps === into) { lumpy.dispose(); lumpy = null; }
  }
  function slice(renderer, i) { quad.material = lumpy; lumpy.uniforms.slice.value = (i + 0.5) / NOISE; renderer.render(scene, cam); }
  function make() {
    if (scene) return;
    scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; scene.add(quad);
    const how = { vertexShader: VERT, depthTest: false, depthWrite: false, blending: THREE.NoBlending };
    lumps = new THREE.WebGL3DRenderTarget(NOISE, NOISE, NOISE, { depthBuffer: false });
    Object.assign(lumps.texture, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, wrapR: THREE.RepeatWrapping });
    lumpy = new THREE.ShaderMaterial({ ...how, fragmentShader: LUMPS, uniforms: { slice: { value: 0 } } });
    march = new THREE.ShaderMaterial({ ...how, fragmentShader: MARCH, uniforms: { lumps: { value: lumps.texture }, sun: { value: new THREE.Vector3(0, 1, 0) }, at: { value: new THREE.Vector2() }, hour: { value: 0 }, cover: { value: 0 }, steps: { value: 40 } } });
  }
  function setUp(renderer) {
    make();
    for (let i = 0; i < NOISE; i++) { renderer.setRenderTarget(lumps, i); slice(renderer, i); }
    lumpy.dispose(); lumpy = null;
  }
  /** More of them in the afternoon than in the morning, few at night. */
  const coverAt = (h) => 0.262 + 0.045 * Math.exp(-(((h - 15) / 4) ** 2)) - 0.03 * Math.exp(-(((h - 8) / 2.5) ** 2));

  function begin(sun, hours, seconds, level) {
    const u = march.uniforms, l = Math.max(sun.y, 0.06), k = Math.sqrt((1 - l * l) / Math.max(1e-6, sun.x * sun.x + sun.z * sun.z));
    u.sun.value.set(sun.x * k, l, sun.z * k); u.hour.value = hours; u.cover.value = coverAt(hours); u.steps.value = level ? 48 : 32;
    next.at = seconds;
    const blown = seconds % 36000; // (they count from 1970: too many for a shader's numbers)
    u.at.value.set(hours * OTHER[0] + blown * WIND[0], hours * OTHER[1] + blown * WIND[1]);
    was.sun.copy(sun); was.hours = hours; tile = 0; side = 1 - side;
  }
  function draw(renderer) {
    const n = size / TILE, x = tile % n, y = Math.floor(tile / n);
    map.viewport.set(side * size, 0, size, size); map.scissor.set(side * size + x * TILE, y * TILE, TILE, TILE); map.scissorTest = true;
    quad.material = march;
    map.texture.generateMipmaps = tile === n * n - 1; // the smaller ones, for mirrors, once a sky is whole
    renderer.setRenderTarget(map); renderer.render(scene, cam);
    if (++tile < n * n) return;
    tile = -1; drawn[side].at = next.at; soft = first ? 1 : 0; first = false; wait = EVERY;
  }

  /** still: the clock stands (a picture that must come out the same): everything at once. */
  function update(renderer, sun, hours, seconds, level, still = false) {
    const now = performance.now() / 1000, dt = Math.min(0.1, Math.max(0, now - last)); last = now;
    const before = renderer.getRenderTarget(), auto = renderer.autoClear; let touched = false;
    if (level !== was.level) {
      was.level = level; map?.dispose(); size = SIZE[level] ?? SIZE[1]; first = true; tile = -1;
      map = new THREE.WebGLRenderTarget(size * 2, size, { depthBuffer: false, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
      cloudUniforms.cloudMap.value = map.texture; cloudUniforms.cloudMix.value.y = 0;
      if (!scene || lumpy) setUp(renderer);
      touched = true;
    }
    wait -= dt;
    const leap = Math.abs(hours - was.hours) > 0.3; // the hour was set: the next sky at once
    if (tile < 0 && (first || ((wait <= 0 || leap || still) && soft >= 1 && (was.sun.distanceToSquared(sun) > 1e-6 || hours !== was.hours)))) { rush = first || leap; begin(sun, hours, seconds, level); }
    if (tile >= 0) {
      renderer.autoClear = false; touched = true;
      for (let k = still ? Infinity : rush ? FIRST : 1; k > 0 && tile >= 0; k--) draw(renderer);
      if (still) soft = 1;
    }
    if (touched) { renderer.setRenderTarget(before); renderer.autoClear = auto; }
    if (soft < 1) soft = Math.min(1, soft + dt / SOFT);
    const U = cloudUniforms, up = first ? 0 : still ? 1 : Math.min(1, U.cloudMix.value.y + dt / SOFT), shown = tile >= 0 ? 1 - side : side, k = soft * soft * (3 - 2 * soft);
    U.cloudMix.value.set(shown === 1 ? k : 1 - k, up);
    for (let i = 0; i < 2; i++) { const t = (seconds - drawn[i].at) / BASE; U.cloudDrift.value.setComponent(i * 2, t * WIND[0]).setComponent(i * 2 + 1, t * WIND[1]); }
  }
  /** The graphics card has forgotten everything (its context was lost and is back): the noise and the map are drawn anew. */
  function again() { lumps?.dispose(); lumpy?.dispose(); march?.dispose(); quad?.geometry.dispose(); scene = lumpy = null; was.level = -1; }
  return { update, again, ahead, get busy() { return tile >= 0; }, get size() { return size; } };
}
