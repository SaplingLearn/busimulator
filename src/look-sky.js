// The sky of the look test and the light it gives. made: clouds marched once through a layer of noise
// and kept as a picture (drawn again when the sun has moved). photo: two CC0 skies, one for the day
// and one for dusk, turned so that their sun stands where the game's sun does.
// Either way there is one equirectangular picture of the upper half: the dome shows it, the windows and
// cars mirror it, and its average over 32 x 8 patches is the light from the sky (src/daynight.js).
import * as THREE from 'three';
import { FANCY, PHOTO, lookUniforms, toneUniforms } from './look.js';

const DEG = Math.PI / 180, COLS = 32, ROWS = 8;
const W = 4096, H = 1024;

const BAKE = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform vec3 zen, hor, glow, sunC, sunDir;
uniform float twilight, sunUp, dayness;
float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p) {
  vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p, int n) {
  float a = 0.5, s = 0.0, w = 0.0;
  for (int i = 0; i < 6; i++) { if (i >= n) break; s += a * vn(p); w += a; a *= 0.5; p = p.yzx * 2.03 + 17.3; }
  return s / w;
}
const float LOW = 1100.0, TOP = 1900.0;
float dens(vec3 p, int n) {
  float h = (p.y - LOW) / (TOP - LOW);
  if (h < 0.0 || h > 1.0) return 0.0;
  float field = fbm(vec3(p.xz / 1500.0, 3.7), 3);
  float cover = smoothstep(0.5, 0.7, field);
  if (cover <= 0.0) return 0.0;
  float body = cover * smoothstep(0.0, 0.07, h) * (1.0 - smoothstep(0.25 + 0.6 * cover, 0.45 + 0.6 * cover, h));
  float puff = fbm(p / vec3(330.0, 270.0, 330.0), n);
  float curl = 1.0 - abs(2.0 * fbm(p / 125.0 + 31.0, n - 1) - 1.0);       // cauliflower edges
  return clamp((body - (1.0 - puff) * 0.86 - curl * 0.24 + 0.14) * 4.5, 0.0, 1.0);
}
void main() {
  float az = vUv.x * 6.2831853, el = vUv.y * 1.5707963;
  vec3 d = vec3(sin(az) * cos(el), sin(el), -cos(az) * cos(el));
  float h = d.y, cs = dot(d, sunDir);
  // clear air: deep overhead, milky at the horizon, brighter round the sun
  vec3 c = mix(hor, zen, 1.0 - pow(1.0 - h, 3.2));
  c = mix(c, hor * 1.06, exp(-h * 9.0) * 0.6);
  c += sunC * sunUp * (0.10 * pow(max(cs, 0.0), 8.0) + 0.22 * pow(max(cs, 0.0), 90.0)) * dayness;
  vec2 sxz = normalize(sunDir.xz + 1e-5), dxz = normalize(d.xz + 1e-5);
  float side = dot(sxz, dxz) * 0.5 + 0.5;
  c = mix(c, glow, clamp(twilight * (pow(side, 4.0) * exp(-h * 8.0) * 0.95 + pow(side, 3.0) * exp(-h * 2.4) * 0.3), 0.0, 0.92));
  // high thin streaks
  if (h > 0.03) {
    vec2 q = d.xz / (h + 0.12);
    float ci = fbm(vec3(q * vec2(1.1, 3.4) + 5.0, 1.0), 5) * fbm(vec3(q * 0.7, 9.0), 3);
    c = mix(c, mix(hor, sunC, 0.35) * 1.05 + glow * twilight * 0.12, smoothstep(0.27, 0.5, ci) * 0.34 * smoothstep(0.03, 0.3, h));
  }
  if (h > 0.035) {
    float r = 1.0 / (h + 0.02), a = LOW * r, b = TOP * r;
    float stepL = (b - a) / 40.0, T = 1.0, jit = hash(vec3(gl_FragCoord.xy, 1.0));
    vec3 sum = vec3(0.0);
    float g1 = 0.72, phase = 0.32 + 0.35 * (1.0 - g1 * g1) / pow(1.0 + g1 * g1 - 2.0 * g1 * cs, 1.5) * 0.25;
    vec3 low = mix(hor, zen, 0.45), sunLit = mix(sunC, glow, twilight * 0.6) * (sunUp * mix(3.4, 0.9, twilight) + twilight * 0.08);
    sunLit = mix(sunLit, vec3(dot(sunLit, vec3(0.3333))), 0.45 * twilight);
    for (int i = 0; i < 40; i++) {
      vec3 p = d * (a + (float(i) + jit) * stepL); p.y = LOW + (TOP - LOW) * (float(i) + jit) / 40.0;
      float s = dens(p, 5);
      if (s < 0.004) continue;
      float up = 0.0;
      for (int k = 1; k <= 4; k++) up += dens(p + normalize(sunDir + vec3(0.0, 0.12, 0.0)) * float(k * k) * 26.0, 3) * (k > 2 ? 1.6 : 1.0);
      float lit = exp(-up * 1.15) * 0.8 + 0.2 * exp(-up * 0.25);
      float hh = (p.y - LOW) / (TOP - LOW);
      vec3 L = sunLit * lit * phase * (1.0 - 0.5 * exp(-s * 6.0)) + low * (0.55 + 0.75 * hh);
      float k = exp(-s * min(stepL, 90.0) * 0.022);
      sum += T * (1.0 - k) * L; T *= k;
      if (T < 0.02) break;
    }
    float haze = smoothstep(0.02, 0.16, h);
    c = mix(c, c * T + sum, haze * 0.96);
  }
  gl_FragColor = vec4(max(c, 0.0), 1.0);
}`;

export async function createLookSky(renderer) {
  if (!FANCY) return null;
  const light = { up: new THREE.Color(), move: [new THREE.Color(), new THREE.Color()], horizon: new THREE.Color() };
  let skies = null, bake = null, patches = new Float32Array(COLS * ROWS * 3); // rows from the zenith down
  let lastEl = 99, lastAz = 99;
  if (PHOTO) {
    const base = import.meta.env?.BASE_URL ?? '/';
    const meta = await (await fetch(`${base}look/look.json`)).json();
    const load = async (n) => {
      const t = await new THREE.TextureLoader().loadAsync(`${base}look/sky-${n}.avif`);
      t.colorSpace = THREE.NoColorSpace; t.wrapS = THREE.RepeatWrapping; t.anisotropy = 1;
      return { t, m: meta.skies[n], p: meta.skies[n].patches };
    };
    const [day, dusk] = await Promise.all([load('day'), load('dusk')]);
    skies = { day, dusk };
    lookUniforms.lookSkyA.value = day.t; lookUniforms.lookSkyB.value = dusk.t;
  } else {
    const rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping });
    const small = new THREE.WebGLRenderTarget(COLS, ROWS, { type: THREE.FloatType, depthBuffer: false });
    const C = () => ({ value: new THREE.Color() });
    const u = { zen: C(), hor: C(), glow: C(), sunC: C(), sunDir: { value: new THREE.Vector3() }, twilight: { value: 0 }, sunUp: { value: 1 }, dayness: { value: 1 } };
    const vs = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const mk = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mk(BAKE, u)); mesh.frustumCulled = false;
    const down = mk('varying vec2 vUv; uniform sampler2D t; void main() { gl_FragColor = vec4(textureLod(t, vUv, 7.0).rgb, 1.0); }', { t: { value: rt.texture } });
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); scene.add(mesh);
    const sky = mesh.material;
    lookUniforms.lookSkyA.value = rt.texture;
    bake = () => {
      const old = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate;
      renderer.shadowMap.autoUpdate = false;
      mesh.material = sky; renderer.setRenderTarget(rt); renderer.render(scene, cam);
      mesh.material = down; renderer.setRenderTarget(small); renderer.render(scene, cam);
      const px = new Float32Array(COLS * ROWS * 4);
      renderer.readRenderTargetPixels(small, 0, 0, COLS, ROWS, px);
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) for (let k = 0; k < 3; k++) patches[((ROWS - 1 - r) * COLS + c) * 3 + k] = px[(r * COLS + c) * 4 + k];
      renderer.setRenderTarget(old); renderer.shadowMap.autoUpdate = auto;
    };
    bake.u = u;
  }

  const smooth = THREE.MathUtils.smoothstep;
  /** Sum the patches of one picture into up / move / horizon. turn: u = azimuth / 2 pi + turn. */
  function add(get, turn, gain, camAz) {
    const dA = (2 * Math.PI / COLS) * (Math.PI / 2 / ROWS);
    for (let r = 0; r < ROWS; r++) {
      const el = (ROWS - r - 0.5) / ROWS * Math.PI / 2, w = Math.cos(el) * dA * gain;
      for (let c = 0; c < COLS; c++) {
        const az = ((c + 0.5) / COLS - turn) * 2 * Math.PI, x = Math.sin(az) * Math.cos(el), z = -Math.cos(az) * Math.cos(el);
        const L = get(r, c), R = L[0] * w, G = L[1] * w, B = L[2] * w, s = Math.sin(el);
        light.up.r += R * s; light.up.g += G * s; light.up.b += B * s;
        light.move[0].r += R * x; light.move[0].g += G * x; light.move[0].b += B * x;
        light.move[1].r += R * z; light.move[1].g += G * z; light.move[1].b += B * z;
        if (r === ROWS - 1) {
          const k = Math.max(0, Math.cos(az - camAz)) ** 6 * gain / COLS * 6.4;
          light.horizon.r += L[0] * k; light.horizon.g += L[1] * k; light.horizon.b += L[2] * k;
        }
      }
    }
  }
  const tmp = [0, 0, 0];

  return {
    light,
    /** U: uniforms of the dome (src/sky.js), already set for this hour. */
    update(clock, U, camera) {
      const e = clock.sunElevation / DEG, d = clock.sunDir, az = Math.atan2(d.x, -d.z), M = lookUniforms.lookSkyMix.value;
      const camAz = Math.atan2(-camera.matrixWorld.elements[8], camera.matrixWorld.elements[10]);
      light.up.setRGB(0, 0, 0); light.move[0].setRGB(0, 0, 0); light.move[1].setRGB(0, 0, 0); light.horizon.setRGB(0, 0, 0);
      lookUniforms.lookSunDir.value.copy(d);
      if (skies) {
        const day = smooth(e, 6, 16), late = (1 - day) * smooth(e, -11, -3);
        M.set(0.36 * day * (0.7 + 0.3 * smooth(e, 12, 30)), late * (0.045 + 0.2 * smooth(e, -7, 8)), 1 - smooth(e, -11, -3), 4);
        const tA = skies.day.m.sunU - az / (2 * Math.PI), tB = skies.dusk.m.sunU - az / (2 * Math.PI);
        lookUniforms.lookSkyTurn.value.set(tA, tB);
        if (M.x > 0) add((r, c) => skies.day.p[r][c], tA, M.x, camAz);
        if (M.y > 0) add((r, c) => skies.dusk.p[r][c], tB, M.y, camAz);
        if (M.z > 0) add((r) => { const k = (r + 0.5) / ROWS; for (let i = 0; i < 3; i++) { const n = 'rgb'[i]; tmp[i] = U.zenith.value[n] * (1 - k) + U.horizon.value[n] * k; } return tmp; }, 0, M.z, camAz);
      } else {
        if (Math.abs(e - lastEl) > 1.5 || Math.abs(az - lastAz) > 0.05) {
          lastEl = e; lastAz = az;
          const u = bake.u;
          u.zen.value.copy(U.zenith.value); u.zen.value.r *= 0.42; u.zen.value.g *= 0.58; u.zen.value.b *= 0.8;
          u.hor.value.copy(U.horizon.value).multiplyScalar(0.82);
          u.glow.value.copy(U.glowColor.value); u.sunC.value.copy(U.sunColor.value); u.sunDir.value.copy(d);
          for (const c of [u.zen.value, u.hor.value, u.glow.value]) { const k = 0.55 * U.twilight.value * (1 - smooth(e, 8, 16)), l = 0.3 * c.r + 0.55 * c.g + 0.15 * c.b; c.r += (l - c.r) * k; c.g += (l - c.g) * k; c.b += (l - c.b) * k; } // dusk is paler than its paint box
          u.twilight.value = U.twilight.value * (1 - smooth(e, 8, 16)); u.sunUp.value = smooth(e, -4, 8); u.dayness.value = smooth(e, 0, 14);
          bake();
        }
        M.set(1, 0, 0, 1);
        add((r, c) => { const o = (r * COLS + c) * 3; tmp[0] = patches[o]; tmp[1] = patches[o + 1]; tmp[2] = patches[o + 2]; return tmp; }, 0, 1, camAz);
      }
      lookUniforms.lookNight.value = smooth(clock.night, 0.12, 0.6);
      toneUniforms.lookExposure.value = 0.78 + 0.75 * smooth(-e, -8, 10);
    },
  };
}
