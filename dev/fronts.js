// Takes the pictures of src/front-pictures.js. Driven by tools/bake_front_pictures.mjs: __fronts.take(ref, pictures) for a house.
// What is drawn is the game's own: Inside (src/interiors-building.js) with its materials, in the form in which the game draws it behind a pane.
import * as THREE from 'three';
import { DIM, Inside, PANES } from '../src/interiors-building.js';
import { decodeBuilding, decodeKit } from '../src/interiors-data.js';
import { FULL, LEAST } from '../src/front-pictures.js';
import { UNCUT } from '../src/glass-inside.js';

const FINE = 3, FAR = 90, LOOK = { ...PANES, far: 7, tiny: 0.006, rooms: 3 }; // pixels drawn for one that is kept, each way
const SKY = [0.3, 0.37, 0.44];  // a window on the far side of a room, by day, against the light of the day in the room: a bright sheet (glass-inside.js, sky)
const renderer = new THREE.WebGLRenderer({ antialias: false }), gl = renderer.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info');
renderer.autoClear = false; renderer.toneMapping = THREE.NoToneMapping; renderer.clippingPlanes = UNCUT;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(), black = new THREE.Color(0, 0, 0);
camera.matrixAutoUpdate = false;
const uniforms = { uDay: { value: new THREE.Color() }, uEve: { value: new THREE.Color() }, uAlw: { value: new THREE.Color() }, uGlow: { value: new THREE.Vector4() } };
let kit = null, into = null;
const depth = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { t: { value: null } }, depthTest: false, depthWrite: false,
  vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform highp sampler2D t; varying vec2 v; void main() { gl_FragColor = vec4(texture2D(t, v).r); }' }));
depth.frustumCulled = false;
const post = new THREE.Scene(); post.add(depth);

function target(w, h) {
  if (into?.width === w && into.height === h) return;
  into?.dispose(); into?.far.dispose();
  into = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
  into.depthTexture = new THREE.DepthTexture(w, h, THREE.FloatType);
  into.far = new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
}
const srgb = (v) => 255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055), lum = (p, i) => p[i] * 0.2126 + p[i + 1] * 0.7152 + p[i + 2] * 0.0722;
const sheets = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, clippingPlanes: UNCUT });
function windows(I) {
  const at = [];
  for (const o of I.data.ports) if (o.b < 0 && !o.link && (o.kind === 'window' && o.light >= DIM || o.kind === 'entry' && o.door?.clear)) {
    const [p, q] = o.pb.map(([x, z]) => I.toWorld(x, z));
    at.push(p[0], o.y0, p[1], q[0], o.y0, q[1], q[0], o.y1, q[1], p[0], o.y0, p[1], q[0], o.y1, q[1], p[0], o.y1, p[1]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
  const m = new THREE.Mesh(g, sheets); m.frustumCulled = false;
  return m;
}
const LIGHTS = [
  () => { uniforms.uDay.value.setScalar(FULL.day); uniforms.uGlow.value.set(0, 0, 0, 1); sheets.color.setRGB(...SKY); },
  () => { uniforms.uEve.value.setScalar(FULL.eve); uniforms.uGlow.value.set(1, 0, 0, 0); },
  () => { uniforms.uAlw.value.setScalar(FULL.alw); uniforms.uGlow.value.set(0, 1, 1, 0); }];

/** The pixels of each picture one after the other, rgba8, as base64. */
async function take(ref, pictures) {
  const get = async (n) => (await fetch(`/interiors/${n}.bin`)).arrayBuffer();
  kit ??= await decodeKit(await get('kit'));
  const b = await decodeBuilding(await get(ref.replace('/', '-'))), I = new Inside(b, kit, uniforms, true);
  for (const _ of I.build());
  const out = windows(I), made = []; let clipped = 0, all = 0;
  scene.add(I.group, out); I.group.updateMatrixWorld(true);
  for (const p of pictures) {
    const [W, H] = p.size, w = W * FINE, h = H * FINE, nx = p.tz, nz = -p.tx;
    target(w, h);
    const m = camera.matrix.makeBasis(new THREE.Vector3(p.tx, 0, p.tz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-nx, 0, -nz)).setPosition(p.x - nx * p.d, p.y + p.ey, p.z - nz * p.d);
    m.decompose(camera.position, camera.quaternion, camera.scale);
    camera.matrixWorld.copy(m); camera.matrixWorldInverse.copy(m).invert(); camera.matrixWorldAutoUpdate = false;
    camera.projectionMatrix.makePerspective(p.x0, p.x0 + p.w, p.h - p.ey, -p.ey, p.d, p.d + FAR); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    I.look(camera, p.room, null, LOOK);
    const [d, e, a] = LIGHTS.map((light, k) => {
      for (const u of ['uDay', 'uEve', 'uAlw']) uniforms[u].value.setScalar(0); sheets.color.setRGB(0, 0, 0); light();
      const dim = I.light.rooms[p.room].bounce[k] * FULL[['day', 'eve', 'alw'][k]] * 0.3 / Math.PI; // where nothing is drawn: as in glass-inside.js
      renderer.setRenderTarget(into); renderer.setClearColor(black.setScalar(dim), 1); renderer.clear(); renderer.render(scene, camera);
      const px = new Float32Array(w * h * 4); renderer.readRenderTargetPixels(into, 0, 0, w, h, px); return px;
    });
    depth.material.uniforms.t.value = into.depthTexture; renderer.setRenderTarget(into.far); renderer.render(post, camera); depth.material.uniforms.t.value = null;
    const z = new Float32Array(w * h * 4); renderer.readRenderTargetPixels(into.far, 0, 0, w, h, z);
    const px = new Uint8Array(W * H * 4), w_ = new Float32Array(W * H), sd = new Float32Array(W * H), sa = new Float32Array(W * H), near = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const c = [0, 0, 0], l = [0, 0, 0]; near.length = 0;
      for (let j = 0; j < FINE; j++) for (let i = 0; i < FINE; i++) {
        const o = ((y * FINE + j) * w + x * FINE + i) * 4, n = p.d, f = p.d + FAR;
        for (let k = 0; k < 3; k++) c[k] += Math.min(d[o + k] + e[o + k] + a[o + k], FULL.top * 1.5); // (a lamp in a corner of the pixel does not fill it)
        l[0] += lum(d, o); l[1] += lum(e, o); l[2] += lum(a, o);
        near.push(n * f / (f - z[o] * FAR)); // metres before the eye
      }
      near.sort((m_, n) => m_ - n);
      const i = y * W + x, sum = Math.max(1e-5, l[0] + l[1] + l[2]);
      for (let k = 0; k < 3; k++) { const v = c[k] / (FINE * FINE * FULL.top); if (v > 1) clipped++; all++; px[i * 4 + k] = Math.round(Math.min(255, srgb(v))); }
      w_[i] = p.d / near[FINE * FINE >> 1]; sd[i] = l[0] / sum; sa[i] = l[2] / sum;
    }
    // alpha: w in the lower half, the two shares in a quarter each (src/front-pictures.js)
    const mean = (s, x, r0, r1) => { let v = 0, n = 0; for (let r = Math.floor(r0); r < Math.max(Math.floor(r0) + 1, r1); r++) { v += s[Math.min(H - 1, r) * W + x]; n++; } return v / n; };
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const t = y / H, v = t < 0.5 ? mean(w_, x, y * 2, y * 2 + 2) : t < 0.75 ? mean(sd, x, (t - 0.5) * 4 * H, (t - 0.5) * 4 * H + 4) : mean(sa, x, (t - 0.75) * 4 * H, (t - 0.75) * 4 * H + 4);
      px[(y * W + x) * 4 + 3] = Math.round((LEAST + (1 - LEAST) * Math.min(1, Math.max(0, v))) * 255);
    }
    made.push(px);
  }
  scene.remove(I.group, out); out.geometry.dispose(); I.dispose(); renderer.setRenderTarget(null);
  const whole = new Uint8Array(made.reduce((s, x) => s + x.length, 0)); let o = 0; for (const x of made) { whole.set(x, o); o += x.length; }
  let s = ''; for (let i = 0; i < whole.length; i += 32768) s += String.fromCharCode.apply(null, whole.subarray(i, i + 32768));
  return { data: btoa(s), clipped: clipped / Math.max(1, all) };
}
globalThis.__fronts = { take, card: info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : 'unknown' };
