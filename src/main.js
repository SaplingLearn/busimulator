// Scene setup, the low-resolution render pass, the frame loop and the on-screen stats.
import * as THREE from 'three';
import { toWorld } from './frame.js';
import { loadBuildings } from './buildings.js';
import { loadGround } from './ground.js';
import { loadProps } from './props.js';
import { loadCollision } from './collision.js';
import { createPlayer } from './player.js';
import { buildTransit, transitRailIds, transitClock } from './transit.js';
import { createClock } from './clock.js';
import { createDayNight } from './daynight.js';
import { createCulling } from './culling.js';
import { loadRoadnet } from './roadnet.js';
import { createSignals } from './signals.js';
import { createCityLights } from './citylights.js';
import { createTraffic } from './traffic.js';
import { createPeople } from './people.js';
import { createObstacles, KIND } from './obstacles.js';
import { createMarkings } from './markings.js';

// ---- Tunables ------------------------------------------------------------------------------
// The 3D scene is drawn into an offscreen target with at most this many pixels, then stretched
// to the canvas. Raise it for a sharper picture, lower it for speed and a chunkier look.
// ?pixels=2000000 overrides it for one page load (used for close-up screenshots of facade detail).
export const PIXEL_CAP = Math.max(50_000, Number(new URLSearchParams(location.search).get('pixels')) || 420_000);
const UPSCALE_SMOOTH = true;   // true: bilinear upscale, false: hard pixels
const TARGET_SAMPLES = 4;      // MSAA on the offscreen target (0 = off)
const MAX_CANVAS_DPR = 2;

// --------------------------------------------------------------------------------------------

const canvas = document.getElementById('view');
const statsEl = document.getElementById('stats');
const params = new URLSearchParams(location.search);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.info.autoReset = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 6000);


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

// ---- Systems ---------------------------------------------------------------------------------
// Everything that lives in the world gets the same context. See docs/plan-life-and-light.md.
//   ctx.focus    where the simulation is centred this frame: the player, or the camera of a fixed
//                ?view=. Spawn traffic and people around THIS, not around the player.
//   ctx.frustum  the camera frustum this frame, for culling instances by hand.
const view = params.get('view');
const frame = { calls: 0, triangles: 0, fps: 0, ms: 0 };
const ctx = {
  THREE, renderer, scene, camera, canvas, params, frame,
  ground, buildings, props, collision, transit, player,
  clock: createClock(params, transitTime),
  focus: new THREE.Vector3(), frustum: new THREE.Frustum(),
  roadnet: null, signals: null,
  obstacles: createObstacles(), // moving bodies, see src/obstacles.js
};
const viewProj = new THREE.Matrix4();
const pushTmp = { x: 0, z: 0, hit: -1 };
const dayNight = createDayNight(ctx);
const culling = await createCulling(ctx);
ctx.roadnet = await loadRoadnet(ctx);
ctx.signals = createSignals(ctx);
const markings = await createMarkings(ctx);
const cityLights = await createCityLights(ctx);
const traffic = await createTraffic(ctx);
const people = await createPeople(ctx);
const systems = { dayNight, culling, signals: ctx.signals, markings, cityLights, traffic, people };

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
let last = performance.now(), acc = 0, n = 0;
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  acc += now - last; n++; last = now;
  if (acc >= 500) { frame.ms = acc / n; frame.fps = 1000 / frame.ms; acc = 0; n = 0; }

  ctx.clock.update(dt);
  player.update(dt);
  // keep the player out of cars, buses, trains, people and bikes (last frame's bodies)
  ctx.obstacles.pushOut(player.position.x, player.position.z, player.radius ?? 0.35, pushTmp, KIND.player);
  if (pushTmp.hit >= 0) player.displace(pushTmp.x - player.position.x, pushTmp.z - player.position.z);
  if (view) applyFixedView();
  camera.updateMatrixWorld();
  ctx.frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (view) ctx.focus.copy(camera.position).setY(0); else ctx.focus.copy(player.position);

  ctx.obstacles.swap();
  ctx.obstacles.addCircle(player.position.x, player.position.z, 0.35, 0, 0, KIND.player);
  ctx.signals.update(ctx.clock.seconds);
  transit.update(ctx.clock.seconds);
  traffic.update(dt, ctx);
  people.update(dt, ctx);
  dayNight.update(dt, ctx);
  markings.update(dt, ctx);
  cityLights.update(dt, ctx);
  culling.update(dt, ctx);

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
      `x ${p.x.toFixed(1)}  z ${p.z.toFixed(1)}  ${String(Math.floor(ctx.clock.hours)).padStart(2, '0')}:${String(Math.floor(ctx.clock.hours % 1 * 60)).padStart(2, '0')}` +
      Object.values(systems).map((s) => (s.stats ? `\n${s.stats()}` : '')).join('');
  }
  requestAnimationFrame(tick);
}
document.getElementById('loading').hidden = true;
requestAnimationFrame(tick);

// For debugging and automated screenshots.
window.__sim = { THREE, renderer, scene, camera, player, collision, buildings, ground, props, transit, frame, ctx, systems, get clock() { return ctx.clock; }, get target() { return target; } };
