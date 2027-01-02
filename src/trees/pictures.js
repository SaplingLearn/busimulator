// The two shaders that paint the pictures of the far trees (src/trees/forest.js).
//
// They are made before all others. Asked for only when the trees were there, they stood behind the hundred shaders of the
// game, and the first picture waited for all that the driver had in hand: eleven seconds without an answer on graphics
// inside a processor at high quality (1 January 2027).
import * as THREE from 'three';
import { atOnce } from '../baked.js';
import { least } from '../memory.js';
import { PARS, Q } from './shade.js';

const drawnBy = new WeakMap(); // renderer -> by the processor alone
/** px: of one picture; SS: so many times finer it is drawn first. A renderer without a graphics card (every headless picture) gets coarser ones: four times less to fill; a phone with little memory half as wide ones. */
export function pictureSize(renderer, picture) {
  let software = drawnBy.get(renderer); // (asked once, at the start: later the question waits for every shader that is being made)
  if (software === undefined) try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); software = /swiftshader|llvmpipe|software/i.test(String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER))); } catch { software = false; /* unknown */ }
  drawnBy.set(renderer, software);
  return { px: Math.min(picture, software ? 96 : least() ? 64 : picture), SS: software ? 2 : 4 };
}

export function pictureKit(px, SS) {
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide, uniforms: { uLeaves: { value: null }, uLod: { value: 1 }, uTree: { value: null }, uTime: { value: 0 }, uQ: { value: Q.picture + Q.blend * 0.5 }, uCenter: { value: 0 }, uSecond: { value: 0 } },
    vertexColors: true,
    vertexShader: /* glsl */`${PARS}
      uniform float uQ; uniform float uCenter; varying vec4 vLeaf; varying vec3 vN; varying float vLum;
      void main() {
        vec3 p = position + aOff * (pieceScale(uQ, 1.0) - 1.0);
        vLeaf = vec4(uv, aK.y, aK.w); vN = mat3(viewMatrix) * normal; vLum = aK.y > LEAF ? 1.0 : dot(color.rgb, vec3(0.3, 0.5, 0.2)) * 1.594;
        gl_Position = projectionMatrix * viewMatrix * vec4(p.x, p.y - uCenter, p.z, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D uLeaves; uniform float uSecond; varying vec4 vLeaf; varying vec3 vN; varying float vLum;
      void main() {
        vec3 n = normalize(vN); float r;
        if (vLeaf.z >= 15.0) {
          vec4 t = texture2D(uLeaves, vLeaf.xy);
          // sprays finer than a pixel: leave out as many pixels as are not covered
          vec2 px = vLeaf.xy * float(textureSize(uLeaves, 0).x);
          float mip = max(0.0, 0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))));
          float a = t.a * (1.0 + 0.3 * mip), door = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (a < mix(0.42, 0.12 + 0.6 * door, min(1.0, mip))) discard;
          float two = vLeaf.z > 16.5 ? clamp((t.b - 0.62) * 2.8, 0.0, 1.0) : 0.0; t.b = mix(t.b, 0.5, two);
          n = normalize(n + vec3((t.gb * 2.0 - 1.0) * vec2(1.0, 0.8), 0.0) * 0.7);
          // the second colour: so much lighter than the leaves, or (0) twigs, which go with the bark
          if (two > 0.5 && uSecond == 0.0) r = min(0.44, t.r * vLeaf.w);
          else r = 0.5 + min(0.5, t.r * 1.85 * vLeaf.w * vLum * mix(1.0, uSecond, two) / 3.8);
        } else r = min(0.44, 1.04 * vLeaf.w / 2.5);
        gl_FragColor = vec4(r, n.xy * 0.5 + 0.5, 1.0);
      }`,
  });
  const down4 = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, uniforms: { tBig: { value: null }, uFrom: { value: new THREE.Vector2() } },
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      uniform sampler2D tBig; uniform vec2 uFrom; 
      void main() {
        ivec2 cell = ivec2(gl_FragCoord.xy) % ${px}, o = (ivec2(uFrom) * ${px} + cell) * ${SS};
        ivec2 base = ivec2(uFrom) * ${px * SS};
        vec4 s = vec4(0.0);
        for (int y = 0; y < ${SS}; y++) for (int x = 0; x < ${SS}; x++) { vec4 t = texelFetch(tBig, o + ivec2(x, y), 0); s += vec4(t.rgb * t.a, t.a); }
        vec4 wide = s;
        if (s.a == 0.0) for (int k = 0; k < 8; k++) { // just outside the outline: the colour of the nearest leaves
          ivec2 d = ivec2(k % 3 - 1, k / 3 - 1); if (k == 4) d = ivec2(1, 1);
          vec4 t = texelFetch(tBig, clamp(cell * ${SS} + d * ${SS} + ${SS >> 1}, ivec2(0), ivec2(${px * SS - 1})) + base, 0); wide += vec4(t.rgb * t.a, t.a);
        }
        vec3 rgb = wide.a > 0.0 ? wide.rgb / wide.a : vec3(0.68, 0.5, 0.55);
        gl_FragColor = vec4(rgb, s.a / ${SS * SS}.0);
      }`,
  });
  return { px, SS, mat, down4 };
}

/** Makes them and draws with both once, so that nothing is asked about them later. Before any other shader is handed over. beside: gently() of src/first-draw.js, where the page can go on until the driver has them. */
export function askTreePictures(renderer, picture, beside = atOnce) {
  const { px, SS } = pictureSize(renderer, picture), kit = pictureKit(px, SS);
  const g = new THREE.BufferGeometry(), sizes = { position: 3, aOff: 3, normal: 3, uv: 2, aK: 4, color: 4 }; // (as the trees have them: four numbers a colour are another shader than three)
  for (const [name, n] of Object.entries(sizes)) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(3 * n), n));
  const small = new THREE.WebGLRenderTarget(4, 4), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), mesh = new THREE.Mesh(g, kit.mat);
  mesh.frustumCulled = false; scene.add(mesh);
  const alone = (material, draw) => { // without the shadows of the scene: as src/trees/forest.js draws them
    const was = renderer.getRenderTarget(), shadows = renderer.shadowMap.enabled;
    renderer.shadowMap.enabled = false; renderer.setRenderTarget(small); mesh.material = material;
    if (draw) renderer.render(scene, cam); else renderer.compile(scene, cam);
    renderer.setRenderTarget(was); renderer.shadowMap.enabled = shadows;
  };
  function* steps() {
    for (const m of [kit.mat, kit.down4]) alone(m, false);
    for (const m of [kit.mat, kit.down4]) { yield m; alone(m, true); }
    small.dispose(); g.dispose();
  }
  beside(steps());
  return kit;
}
