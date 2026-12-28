// Every furnished room of src/room-kits.js side by side, as the glass shader draws it: nothing but panes.
// ?night=1 lamps only; ?kits=cafe,books only these; ?cols=4; ?wide=7 (metres from wall to wall); ?near=3 (metres before the
// glass); ?turn=0 (degrees to the side); ?seed=1
import * as THREE from 'three';
import { GLASS_GLSL, glassUniforms, loadRooms } from '../src/building-glass.js';
import { KIT_NAMES } from '../src/room-kits.js';

const q = new URLSearchParams(location.search), num = (k, d) => Number(q.get(k) ?? d);
const kits = q.get('kits')?.split(',') ?? KIT_NAMES, cols = num('cols', 6), rows = Math.ceil(kits.length / cols), wide = num('wide', 7), high = 3.3;
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('view'), antialias: true, preserveDrawingBuffer: true });
renderer.setSize(innerWidth, innerHeight, false);
await loadRooms();
const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), W = innerWidth / cols, H = innerHeight / rows;
kits.forEach((name, i) => {
  const material = new THREE.ShaderMaterial({
    uniforms: { ...glassUniforms, kit: { value: KIT_NAMES.indexOf(name) }, aspect: { value: W / H }, view: { value: new THREE.Vector4(wide, num('near', 3), num('turn', 0) * Math.PI / 180, num('seed', 1) + i) }, night: { value: num('night', 0) } },
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: /* glsl */ `
      precision highp int; varying vec2 at; uniform int kit; uniform float aspect, night; uniform vec4 view;
      ${GLASS_GLSL}
      void main() {
        vec3 eye = vec3(0.5 * view.x - tan(view.z) * view.y, 1.65, -view.y);
        vec2 s = (at - 0.5) * vec2(aspect, 1.0) * 1.05;
        vec3 d = normalize(vec3(s.x, s.y - 0.02, 1.0)); d.xz = mat2(cos(view.z), -sin(view.z), sin(view.z), cos(view.z)) * d.xz; d = normalize(d);
        vec3 o = eye + d * (view.y / d.z);
        vec3 c = vec3(0.35, 0.33, 0.3);
        if (o.x > 0.0 && o.x < view.x && o.y > 0.35 && o.y < 3.0) {
          float px = 1.05 / ${(H).toFixed(1)} * length(o - eye);
          vec3 day = vec3(0.55) * (1.0 - night), sun = vec3(0.0), lamp = mix(vec3(1.0, 0.86, 0.68) * 0.3, vec3(0.9, 0.85, 0.75), night);
          c = glassKit(vec3(o.xy, 0.0), d, view.x, 3.1, kit, 0, glassHash(vec3(view.w, 3.7, 11.0)), vec4(0.0, 0.35, view.x, 3.0), day, sun, vec3(0.0), lamp, px, view.y / d.z);
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.985 / cols, 0.985 / rows), material);
  m.position.set((i % cols + 0.5) / cols, 1 - (Math.floor(i / cols) + 0.5) / rows, 0);
  scene.add(m);
});
const gl = renderer.getContext(), pixel = new Uint8Array(4), draw = () => { const t = performance.now(); renderer.render(scene, camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel); return performance.now() - t; };
const first = draw(), more = Array.from({ length: 9 }, draw).sort((a, b) => a - b); // (reading a pixel waits for the picture)
document.title = `rooms ready: ${Math.round(first)} ms with the shaders, then ${Math.round(more[4])} ms`;
