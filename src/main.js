// Scene setup, the low-resolution render pass, the frame loop and the on-screen stats.
import * as THREE from 'three';
import { toWorld } from './frame.js';
import { loadBuildings } from './buildings.js';
import { loadGround } from './ground.js';
import { loadProps } from './props.js';
import { loadCollision } from './collision.js';
import { createPlayer } from './player.js';
import { buildTransit, transitRailIds, transitClock } from './transit.js';

// ---- Tunables ------------------------------------------------------------------------------
// The 3D scene is drawn into an offscreen target with at most this many pixels, then stretched
// to the canvas. Raise it for a sharper picture, lower it for speed and a chunkier look.
export const PIXEL_CAP = 420_000;
const UPSCALE_SMOOTH = true;   // true: bilinear upscale, false: hard pixels
const TARGET_SAMPLES = 4;      // MSAA on the offscreen target (0 = off)
const MAX_CANVAS_DPR = 2;

const SKY_TOP = 0x6fa8dc;
const SKY_HORIZON = 0xdcebf5;
const FOG_NEAR = 500;
const FOG_FAR = 2600;
const SUN_COLOR = 0xfff3dc;
const SUN_INTENSITY = 1.6;
const SKY_LIGHT = 0xdfefff;
const GROUND_LIGHT = 0xb9b3a4;
const HEMI_INTENSITY = 1.5;
// --------------------------------------------------------------------------------------------

const canvas = document.getElementById('view');
const statsEl = document.getElementById('stats');
const params = new URLSearchParams(location.search);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.info.autoReset = false;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(SKY_HORIZON, FOG_NEAR, FOG_FAR);
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 6000);

// Soft light: a bright sky/ground fill and one gentle sun, no shadows.
scene.add(new THREE.HemisphereLight(SKY_LIGHT, GROUND_LIGHT, HEMI_INTENSITY));
const sun = new THREE.DirectionalLight(SUN_COLOR, SUN_INTENSITY);
sun.position.set(-0.45, 0.8, 0.4); // from the south-west, fairly high
scene.add(sun);

// Simple sky: a vertical gradient on a dome that follows the camera.
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1, 24, 12),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
    uniforms: { top: { value: new THREE.Color(SKY_TOP) }, horizon: { value: new THREE.Color(SKY_HORIZON) } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying vec3 d; void main(){ float h = clamp(normalize(d).y, 0.0, 1.0); gl_FragColor = vec4(mix(horizon, top, pow(h, 0.55)), 1.0); }',
  }),
);
sky.scale.setScalar(5000);
sky.renderOrder = -1000;
sky.frustumCulled = false;
scene.add(sky);

// ---- Offscreen low-res target + upscale pass -------------------------------------------------
let target = null;
const blitScene = new THREE.Scene();
const blitCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const blitMaterial = new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, depthWrite: false, fog: false });
blitScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMaterial));

function resize() {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_CANVAS_DPR));
  renderer.setSize(w, h, false);
  const bw = renderer.domElement.width, bh = renderer.domElement.height;
  const scale = Math.min(1, Math.sqrt(PIXEL_CAP / (bw * bh)));
  const tw = Math.max(1, Math.floor(bw * scale)), th = Math.max(1, Math.floor(bh * scale));
  target?.dispose();
  target = new THREE.WebGLRenderTarget(tw, th, {
    type: THREE.HalfFloatType, // linear colour without banding; converted to sRGB in the upscale pass
    samples: TARGET_SAMPLES,
    depthBuffer: true,
    minFilter: THREE.LinearFilter,
    magFilter: UPSCALE_SMOOTH ? THREE.LinearFilter : THREE.NearestFilter,
  });
  blitMaterial.map = target.texture;
  blitMaterial.needsUpdate = true;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---- World -----------------------------------------------------------------------------------
const [buildings, ground, collision, props] = await Promise.all([loadBuildings(), loadGround({ omitRails: transitRailIds }), loadCollision(), loadProps()]);
const transit = buildTransit(ground.data); // the Green Line B branch; its rails are omitted from the ground
scene.add(ground.group, buildings.group, props.group, transit.group);
collision.setBounds(ground.bounds);
collision.addWalls(transit.walls, 'transit');
const transitTime = transitClock(params); // ?t=<seconds> freezes it

const player = createPlayer({ scene, camera, domElement: canvas, collision });
player.teleport(collision.spawn.x, collision.spawn.z, collision.spawn.yaw);

let debugLines = null;
window.addEventListener('keydown', (e) => {
  if (e.code === 'F3') { e.preventDefault(); statsEl.hidden = !statsEl.hidden; }
  if (e.code === 'F4' && collision.debugGroup) {
    e.preventDefault();
    if (!debugLines) { debugLines = collision.debugGroup(); debugLines.visible = false; scene.add(debugLines); }
    debugLines.visible = !debugLines.visible;
  }
});
if (params.has('stats')) statsEl.hidden = false;

// Fixed cameras for screenshots: ?view=top (whole campus from above) or
// ?view=street&lng=..&lat=..&yaw=.. (eye height at a point; yaw 0 = north, positive = left;
// optional &eye= metres and &pitch= degrees, negative looks down).
const view = params.get('view');
function applyFixedView() {
  if (view === 'top') {
    scene.fog = null; // the whole campus from 1 km up would be all haze
    const b = ground.bounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const alt = Number(params.get('alt')) || 1500;
    camera.position.set(cx, alt, cz + alt * 0.45);
    camera.lookAt(cx, 0, cz);
  } else if (view === 'street') {
    const [x, z] = toWorld(Number(params.get('lng')), Number(params.get('lat')));
    const yaw = (Number(params.get('yaw')) || 0) * Math.PI / 180;
    camera.position.set(x, Number(params.get('eye')) || 1.7, z);
    const pitch = (Number(params.get('pitch')) || 0) * Math.PI / 180; // degrees, negative looks down
    camera.lookAt(x - Math.sin(yaw) * Math.cos(pitch) * 10, camera.position.y + Math.sin(pitch) * 10, z - Math.cos(yaw) * Math.cos(pitch) * 10);
  }
}

// ---- Frame loop ------------------------------------------------------------------------------
const frame = { calls: 0, triangles: 0, fps: 0, ms: 0 };
let last = performance.now(), acc = 0, n = 0;
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  acc += now - last; n++; last = now;
  if (acc >= 500) { frame.ms = acc / n; frame.fps = 1000 / frame.ms; acc = 0; n = 0; }

  player.update(dt);
  transit.update(transitTime());
  if (view) applyFixedView();
  sky.position.copy(camera.position);

  renderer.info.reset();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  frame.calls = renderer.info.render.calls;       // the 3D scene only, before the upscale pass
  frame.triangles = renderer.info.render.triangles;
  renderer.setRenderTarget(null);
  renderer.render(blitScene, blitCamera);

  if (!statsEl.hidden) {
    const p = player.position;
    statsEl.textContent =
      `${frame.fps.toFixed(0)} fps  ${frame.ms.toFixed(1)} ms\n` +
      `${frame.calls} draw calls  ${frame.triangles.toLocaleString()} tris\n` +
      `target ${target.width}x${target.height} (${(target.width * target.height).toLocaleString()} px)\n` +
      `x ${p.x.toFixed(1)}  z ${p.z.toFixed(1)}`;
  }
  requestAnimationFrame(tick);
}
document.getElementById('loading').hidden = true;
requestAnimationFrame(tick);

// For debugging and automated screenshots.
window.__sim = { THREE, renderer, scene, camera, player, collision, buildings, ground, props, transit, frame, get target() { return target; } };
