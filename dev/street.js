// A piece of street that never was, with every surface and all paint of src/street-surface.js on it, drawn with the game's own
// materials: to look at them without loading the campus. Four pictures in one page.
//   ?views=road,sign,walk,brick   of VIEWS below, two to a row; ?hour=low|noon|night; ?wet=0..1; ?level=0..2; ?at=x,z moves the eye
//   ?sheet=0..3   one layer of the relief instead (r, g slope; b tone); its averages stand in the title
import * as THREE from 'three';
import { FlatBuilder, PALETTE } from '../src/ground.js';
import { GLYPHS } from '../src/road-marks.js';
import { glyphSheet } from '../src/road-glyphs.js';
import { growLook, growRelief } from '../src/look-grain.js';
import { lookUniforms, skyUniforms } from '../src/look.js';
import { boxMark, signMark, signSheet } from '../src/street-paint.js';
import { KIND, groundMaterial } from '../src/street-surface.js';

const q = new URLSearchParams(location.search), renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true, stencil: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight, false);
renderer.autoClear = false;
const level = Number(q.get('level') ?? 2), U = lookUniforms, look = growLook(renderer);
U.lookGrain.value = look.lookGrain; U.lookMarks.value = look.lookMarks;
const relief = level > 1 || q.has('sheet') ? growRelief(renderer) : null; if (relief) U.lookRelief.value = relief;
const sheet = glyphSheet(GLYPHS); signSheet(sheet);

// kerb lines at z = -7 and 7, walls at z = 12 and -12
{ const n = 512, half = 32, d = new Float32Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const z = ((j + 0.5) / n) * 2 * half - half, o = (j * n + i) * 4; d[o] = Math.max(-8, Math.min(8, Math.abs(z) - 7)); d[o + 1] = Math.min(7, Math.abs(12 - Math.abs(z))); d[o + 3] = 1; }
  const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; renderer.getContext().getExtension("OES_texture_float_linear"); U.lookField.value = t; U.lookBox.value.set(-half, -half, 1 / (2 * half), 1 / (2 * half)); }

const scene = new THREE.Scene(), night = q.get('hour') === 'night', low = q.get('hour') === 'low';
const sun = new THREE.DirectionalLight(night ? 0x9ab0e0 : low ? 0xffa868 : 0xfff0dc, night ? 0.25 : low ? 1.9 : 2.3); sun.position.set(...(low ? [-60, 10, 14] : [-30, 40, 22])); scene.add(sun);
scene.add(new THREE.HemisphereLight(night ? 0x4c638c : 0xe6edf6, night ? 0x1c1f28 : 0xb9b3a4, night ? 0.6 : low ? 1.0 : 1.3));
U.lookState.value.set(night ? 1 : 0, level, 0.6, 0); U.lookWet.value = Number(q.get('wet') ?? 0);
skyUniforms.skySun.value.copy(sun.position).normalize(); skyUniforms.skySunVis.value = night ? 0 : 1;

const R = new FlatBuilder(), S = new FlatBuilder(), M = new FlatBuilder(true); M.y = 0;
S.frame = [1, 0];
const col = (name, hex = PALETTE[name]) => Object.assign(R.color(hex), { kind: KIND[name] });
const lane = { w: 3.3, at: 1.65 }, along = (b, x0, x1, z0, z1, c, half = 7) => { const v = (x, z) => { b.at = [x + 40, -z, half]; const i = b.vert(x, 0, z, c); b.at = null; return i; }; b.quad(v(x0, z0), v(x1, z0), v(x1, z1), v(x0, z1)); };
R.lane = lane; along(R, -32, 32, -7, 7, col('road'));
S.rect(-32, 7.15, -8, 12, 0, col('sidewalk')); S.rect(-8, 7.15, 32, 12, 0, col('walkBrick')); S.rect(-32, 7, 32, 7.15, 0, col('granite', 0xbcbdbb)); S.rect(-32, -12, 32, -7, 0, col('sidewalk'));
const street = { lane, at: (x, z) => [x + 40, -z, 7] }, white = col('white', 0xe8e8e4), yellow = col('yellow', 0xe8b434);
const box = (x0, x1, z0, z1, age, c = white) => { M.street = street; const v = (x, z) => { M.mark = boxMark(z - (z0 + z1) / 2, (z1 - z0) / 2, x - (x0 + x1) / 2, (x1 - x0) / 2, age); return M.vert(x, 0, z, c); }; M.quad(v(x0, z0), v(x1, z0), v(x1, z1), v(x0, z1)); M.mark = M.street = null; };
const sign = (name, x, z, age, c = white, u = 0) => { const g = sheet.cells[name], w = -g.x0, f1 = g.y0 + g.h * sheet.m * sheet.texel; M.street = street; const v = (a, f, b) => { M.mark = signMark(g.u + (g.flip ? 1 - a : 1 + a) / 2 * g.w, g.v + b * g.h, age, u); return M.vert(x + f, 0, z + w * a, c); }; M.quad(v(-1, g.y0, 0), v(1, g.y0, 0), v(1, f1, 1), v(-1, f1, 1)); M.mark = M.street = null; };
for (let k = -5; k <= 5; k++) box(-1.5, 1.5, k * 1.22 - 0.15, k * 1.22 + 0.15, 0.1 + 0.08 * (k + 5));
box(-4, -3.68, 0.1, 6.8, 0.4); for (let x = -31; x < -5; x += 6) box(x, x + 3, 3.25, 3.35, 0.5); box(-32, -5, -0.06, 0.06, 0.3, yellow); box(5, 32, -0.06, 0.06, 0.8, yellow);
sign('word:ONLY', -16, 1.7, 0.2); sign('arrow_r', -11, 1.7, 0.3); sign('arrow_sl', -13, 5, 0.6); sign('word:STOP', 8, 1.7, 0.75);
M.street = street; { const v = (x, z) => { M.mark = [0, 40, 0, 0]; return M.vert(x, 0, z, col('green', 0x5c9a48)); }; const G = new FlatBuilder(true); G.y = 0; M.quad(v(4, 4.3), v(32, 4.3), v(32, 5.9), v(4, 5.9)); void G; } M.mark = M.street = null;
sign('bike', 7, 5.1, 0.3, white, 1); sign('bike_arrow', 10, 5.1, 0.3, white, 1); sign('bike', 16, 5.1, 0.85, white, 1);
// (a later piece lies on top: the game's cells turn the order round, here the triangles themselves)
const mesh = (b, m, order) => { const I = b.idx, o = []; for (let i = I.length - 3; i >= 0; i -= 3) o.push(I[i], I[i + 1], I[i + 2]); b.idx = o; const g = b.geometry(), n = b.ext.length / (b.pos.length / 3), part = (from) => { const a = new Float32Array((b.pos.length / 3) * 4); for (let i = 0; i < a.length / 4; i++) for (let k = 0; k < 4; k++) a[i * 4 + k] = b.ext[i * n + from + k]; return new THREE.BufferAttribute(a, 4); };
  g.setAttribute('ground', part(0)); if (n > 4) g.setAttribute('mark', part(4)); const x = new THREE.Mesh(g, m); x.renderOrder = order; scene.add(x); };
mesh(M, groundMaterial('marks', PALETTE.road, false, true), 0); mesh(R, groundMaterial('road', PALETTE.road, false), 1); mesh(S, groundMaterial('walk', PALETTE.road, false), 1);

const VIEWS = { // eye x, z, height; what it looks at x, z
  road: [-26, 5, 1.7, -14, 3], sign: [-18, 1.7, 1.7, -14.6, 1.7], walk: [-24, 9.4, 1.7, -14, 9.8], brick: [2, 9.4, 1.7, 10, 9.8], cross: [-5.2, 3, 1.7, -0.5, 1.5], bike: [5.2, 5.2, 1.7, 8.2, 5.2],
  gutter: [-20, 5.6, 1.7, -17.5, 7.1], old: [6, 1.8, 1.7, 9.4, 1.7], down: [-20, -2, 1.7, -19, -2], close: [-14.2, 2.4, 0.7, -13.8, 1.9], slab: [-20, -9.5, 1.7, -19, -9.5], bricks: [4, 9.5, 1.2, 4.8, 9.5], against: [20, -3, 1.7, 0, -6],
};
const move = (q.get('at') ?? '0,0').split(',').map(Number);
function draw() {
  renderer.setRenderTarget(null); renderer.setScissorTest(true);
  const names = (q.get('views') ?? 'road,sign,walk,brick').split(','), cols = names.length > 1 ? 2 : 1, rows = Math.ceil(names.length / cols), w = innerWidth / cols, h = innerHeight / rows;
  names.forEach((name, i) => {
    const [x, z, y, a, b] = VIEWS[name], camera = new THREE.PerspectiveCamera(60, w / h, 0.1, 300); camera.position.set(x + move[0], y, z + move[1]); camera.lookAt(a + move[0], y > 1 && Math.hypot(a - x, b - z) > 6 ? 0.7 : 0, b + move[1]);
    const X = (i % cols) * w, Y = innerHeight - (Math.floor(i / cols) + 1) * h; renderer.setViewport(X, Y, w, h); renderer.setScissor(X, Y, w, h); renderer.setClearColor(night ? 0x0b1222 : 0xa9c0d4); renderer.clear(); renderer.render(scene, camera);
  });
}
if (q.has('sheet')) {
  const k = Number(q.get('sheet')), m = new THREE.ShaderMaterial({ uniforms: { t: { value: relief } }, vertexShader: 'varying vec2 u; void main() { u = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `varying vec2 u; uniform sampler2DArray t; void main() { vec2 p = u * vec2(${(innerWidth / 1024).toFixed(4)}, ${(innerHeight / 1024).toFixed(4)}); gl_FragColor = vec4(texture(t, vec3(p, ${k}.0)).${k < 3 ? 'rgb' : 'rbg'}, 1.0); }` });
  renderer.clear(); renderer.render(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), new THREE.OrthographicCamera());
  const mean = [0, 1, 2, 3].map((l) => { const s = new THREE.WebGLRenderTarget(1, 1), f = new THREE.ShaderMaterial({ uniforms: { t: { value: relief } }, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `uniform sampler2DArray t; void main() { gl_FragColor = textureLod(t, vec3(0.5, 0.5, ${l}.0), 10.0); }` }), o = new Uint8Array(4); renderer.setScissorTest(false); renderer.setRenderTarget(s); renderer.render(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), f), new THREE.OrthographicCamera()); renderer.readRenderTargetPixels(s, 0, 0, 1, 1, o); return [...o].map((v) => (v / 255).toFixed(3)).join(' '); });
  document.title = `ready: ${mean.join(' | ')}`;
} else { draw(); document.title = 'ready'; }
