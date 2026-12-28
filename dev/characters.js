// Dev page for src/character.js, src/crowd.js and src/bicycle.js. Not part of the game or the
// production build: vite serves it at /dev/characters.html.
//
// Query: view=lineup|close|back|side|poses|crowd|far|bikes|parked|top (camera preset),
//        cam=orbit (orbit the preset's target), t=<seconds to pre-run>, freeze=1 (stop there),
//        hour=<0..24>, shadows=1 (turn on a sun shadow map), n=<crowd size, default 200>,
//        cx,cy,cz,tx,ty,tz (camera and target override), pixels=<most drawn, 420000>, view=seats: turn, look, at (s).
import * as THREE from 'three';
import { createCharacter, LOOKS, randomLook, makeRng, SIT_SEAT_HEIGHT } from '../src/character.js';
import { createCrowd, POSE } from '../src/crowd.js';
import { createCyclists, createBicycleCrowd, createBikeRacks, BIKE_COLORS } from '../src/bicycle.js';
import { createClock } from '../src/clock.js';
import { createDayNight } from '../src/daynight.js';

const PIXEL_CAP = Number(new URLSearchParams(location.search).get('pixels')) || 420_000;
const params = new URLSearchParams(location.search);
const canvas = document.getElementById('view');
const statsEl = document.getElementById('stats');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false });
renderer.info.autoReset = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 6000);
let target = null;
const blitScene = new THREE.Scene(), blitCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const blitMaterial = new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, depthWrite: false });
blitScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMaterial));
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.setSize(w, h, false);
  const bw = renderer.domElement.width, bh = renderer.domElement.height;
  const s = Math.min(1, Math.sqrt(PIXEL_CAP / (bw * bh)));
  target?.dispose();
  target = new THREE.WebGLRenderTarget(Math.floor(bw * s), Math.floor(bh * s), { type: THREE.HalfFloatType, samples: 4, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  blitMaterial.map = target.texture; blitMaterial.needsUpdate = true;
  camera.aspect = w / h; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// ---- same lighting as the game ----
const t0 = performance.now();
const ctx = { THREE, renderer, scene, camera, canvas, params, frame: {}, focus: new THREE.Vector3(), frustum: new THREE.Frustum(), player: null };
ctx.clock = createClock(params, () => (performance.now() - t0) / 1000);
let dayNight = null;
try { dayNight = createDayNight(ctx); } catch (err) { console.warn('daynight failed, using fallback lights', err); }
if (!dayNight) {
  scene.add(new THREE.HemisphereLight(0xdfefff, 0xb9b3a4, 1.5));
  const sun = new THREE.DirectionalLight(0xfff3dc, 1.6); sun.position.set(-0.45, 0.8, 0.4); scene.add(sun);
}
if (params.get('shadows') === '1') {
  renderer.shadowMap.enabled = true;
  scene.traverse((o) => {
    if (o.isDirectionalLight) {
      o.castShadow = true; o.position.multiplyScalar(30); o.shadow.mapSize.set(2048, 2048);
      Object.assign(o.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 120 });
      o.target.position.set(0, 0, -2); scene.add(o.target);
    }
  });
}

// ---- ground: pale paving with a 1 m grid so foot sliding shows ----
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xb9b6ad }));
ground.receiveShadow = true;
scene.add(ground);
const grid = new THREE.GridHelper(120, 120, 0x8f8c84, 0xa3a097);
grid.position.y = 0.004;
scene.add(grid);
const lawn = new THREE.Mesh(new THREE.CircleGeometry(3.5, 32).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6f8f4e }));
lawn.position.set(0, 0.006, -62); scene.add(lawn);

// ---- 1. presets (CPU characters, the player's path) and 12 random looks (crowd path) ----
const presets = LOOKS.map((look, i) => {
  const c = createCharacter(look);
  const holder = new THREE.Group(); holder.add(c.object); scene.add(holder);
  holder.position.set((i - (LOOKS.length - 1) / 2) * 1.05, 0, 0);
  holder.rotation.y = Math.PI; // face the camera (+z)
  return c;
});
const SHADOWS = params.get('shadows') === '1';
const lineup = createCrowd({ capacity: 32, lodDistance: 5.5, farDistance: 27, castShadow: SHADOWS });
scene.add(lineup.object);
lineup.setCount(12 + 7);
for (let i = 0; i < 12; i++) {
  lineup.set(i, { x: (i - 5.5) * 1.05, y: 0, z: -2.2, heading: Math.PI, speed: 0, pose: 'stand', look: randomLook(1000 + i) });
}
// ---- 2. every pose side by side (one look) ----
const POSE_Z = -14;
const POSES = [['stand', 0], ['walk', 1.4], ['walk', 2.0], ['run', 4.5], ['wait', 0], ['phone', 0], ['sit', 0]];
const poseLook = LOOKS[0];
POSES.forEach(([p, v], k) => {
  const i = 12 + k;
  lineup.set(i, { x: (k - 3) * 1.4, y: 0, z: POSE_Z, heading: -Math.PI / 2, speed: v, pose: p, look: poseLook });
});
const bench = new THREE.Mesh(new THREE.BoxGeometry(0.5, SIT_SEAT_HEIGHT, 1.2), new THREE.MeshLambertMaterial({ color: 0x7a6a55 }));
bench.position.set(3 * 1.4 - 0.25, SIT_SEAT_HEIGHT / 2, POSE_Z);
scene.add(bench);

// ---- 2b. every way to sit, lie and stand (view=seats: ?u=0..1 a moment of sitting down) ----
const SEATS = ['sit', 'sitPhone', 'sitLegs', 'sitForward', 'sitTable', 'sitStep', 'cross', 'stretched', 'knees', 'lie', 'talk', 'arms', 'call'], SEAT_X = 60;
const seats = createCrowd({ capacity: 32, lodDistance: 5.5, farDistance: 27, castShadow: SHADOWS });
scene.add(seats.object); seats.setCount(SEATS.length);
const wood = new THREE.MeshLambertMaterial({ color: 0x7a6a55 }), put = (w, h, d, x, y, z, tilt = 0) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), wood); m.position.set(x, y, z); m.rotation.x = tilt; m.castShadow = m.receiveShadow = SHADOWS; scene.add(m); };
const turnSeats = Number(params.get('turn')) || 0, seatLook = params.has('look') ? Number(params.get('look')) : 40;
SEATS.forEach((p, k) => {
  const x = SEAT_X + (k % 7) * 1.7, z = k < 7 ? 0 : 3.2; // facing +z: the origin below the seat's front edge
  seats.set(k, { x, y: 0, z, heading: Math.PI + turnSeats, speed: 0, pose: p, look: randomLook(seatLook + k) }); seats.setIdleTime(k, (Number(params.get('at')) || 0));
  if (turnSeats) return;
  if (/^sit(?!Step)/.test(p)) put(1.2, 0.05, 0.37, x, 0.42, z - 0.185); // the seat's top at 0.445
  if (p === 'sit' || p === 'sitPhone' || p === 'sitLegs') put(1.2, 0.4, 0.03, x, 0.635, z - 0.37 - 0.064, -0.24);
  if (p === 'sitTable') put(0.68, 0.03, 0.68, x, 0.725, z + 0.075 + 0.34);
  if (p === 'sitStep') { put(1.2, 0.26, 0.5, x, 0.13, z - 0.25); put(1.2, 0.13, 0.6, x, 0.065, z + 0.3); }
});

// ---- 3. a crowd of N walking loops ----
const N = Number(params.get('n')) || 200;
const crowd = createCrowd({ capacity: N + 8, lodDistance: 5.5, farDistance: 27 });
scene.add(crowd.object);
crowd.setCount(N);
const rng = makeRng(42);
const walkers = [];
for (let i = 0; i < N; i++) {
  const r = 4 + rng() * 26, a = rng() * Math.PI * 2, dir = rng() < 0.5 ? 1 : -1;
  const roll = rng();
  const pose = roll < 0.08 ? 'run' : roll < 0.13 ? 'wait' : roll < 0.17 ? 'phone' : roll < 0.19 ? 'stand' : 'walk';
  const speed = pose === 'run' ? 2.8 + rng() * 1.8 : pose === 'walk' ? 0.8 + rng() * 1.1 : 0;
  walkers.push({ r, a, dir, speed });
  crowd.setLook(i, randomLook(7 + i * 31));
  crowd.setPose(i, pose, true);
  crowd.setSpeed(i, speed);
}
const CROWD_C = new THREE.Vector3(0, 0, -62);
function moveCrowd(dt) {
  for (let i = 0; i < N; i++) {
    const w = walkers[i];
    w.a += w.dir * w.speed / w.r * dt;
    const x = CROWD_C.x + Math.cos(w.a) * w.r, z = CROWD_C.z + Math.sin(w.a) * w.r;
    // heading: direction of travel, tangent to the circle
    const tx = -Math.sin(w.a) * w.dir, tz = Math.cos(w.a) * w.dir;
    const heading = w.speed > 0 ? Math.atan2(-tx, -tz) : Math.atan2(CROWD_C.x - x, CROWD_C.z - z) + Math.PI;
    crowd.setTransform(i, x, 0, z, heading);
  }
}

// ---- 4. ten cyclists riding a circle ----
const cyclists = createCyclists({ capacity: 16, castShadow: SHADOWS });
scene.add(cyclists.object);
cyclists.setCount(10);
const BIKE_C = new THREE.Vector3(40, 0, -40), BIKE_R = 11;
const bikeState = [];
for (let i = 0; i < 10; i++) {
  bikeState.push({ a: (i / 10) * Math.PI * 2, speed: 3.5 + (i % 4) * 0.8 });
  cyclists.setLook(i, randomLook(500 + i * 13));
  cyclists.setFrameColor(i, BIKE_COLORS[i % BIKE_COLORS.length]);
  cyclists.setSpeed(i, bikeState[i].speed);
}
function moveBikes(dt) {
  for (let i = 0; i < 10; i++) {
    const s = bikeState[i];
    s.a += s.speed / BIKE_R * dt; // counter-clockwise seen from above... in x/z with z south
    const x = BIKE_C.x + Math.cos(s.a) * BIKE_R, z = BIKE_C.z + Math.sin(s.a) * BIKE_R;
    const tx = -Math.sin(s.a), tz = Math.cos(s.a);
    cyclists.setTransform(i, x, 0, z, Math.atan2(-tx, -tz));
  }
}

// ---- 5. a row of parked bikes at hoop racks ----
const racks = createBikeRacks({ capacity: 8 });
scene.add(racks.object);
racks.setCount(6);
const parked = createBicycleCrowd({ capacity: 16, castShadow: SHADOWS });
scene.add(parked.object);
parked.setCount(12);
const slot = [];
for (let k = 0; k < 6; k++) {
  const x = -4 + k * 1.6, z = 10;
  racks.set(k, x, 0, z, 0);
  racks.slots(x, z, 0, slot);
  for (let j = 0; j < 2; j++) parked.park(k * 2 + j, slot[j * 3], 0, slot[j * 3 + 1], (j ? Math.PI : 0) + (k % 2 ? 0.05 : -0.04), BIKE_COLORS[(k * 2 + j * 5) % BIKE_COLORS.length], j ? -0.3 : 0.25);
}
// one ridden bike shown in the pose line-up
const poseBikes = createCyclists({ capacity: 1 });
scene.add(poseBikes.object);
poseBikes.setCount(1);
poseBikes.setLook(0, poseLook);
poseBikes.setTransform(0, 4 * 1.4 + 0.6, 0, POSE_Z, -Math.PI / 2);
poseBikes.setSpeed(0, 4);
poseBikes.bikes.setAuto(0, 0);

// ---- a gait film strip: 8 copies of one look, an eighth of a cycle apart (?gait=<m/s>) ----
const gaitSpeed = Number(params.get('gait')) || 1.4;
const strip = createCrowd({ capacity: 8, lodDistance: 5.5, farDistance: 23, castShadow: SHADOWS });
scene.add(strip.object);
strip.setCount(8);
for (let k = 0; k < 8; k++) {
  strip.set(k, { x: (k - 3.5) * 1.1, y: 0, z: -26, heading: -Math.PI / 2, speed: gaitSpeed, pose: 'walk', look: LOOKS[Number(params.get('look')) || 0] });
  strip.setPhase(k, k / 8);
}

// ---- camera ----
const VIEWS = {
  lineup: [[0, 1.45, 6.5], [0, 0.95, -1]],
  close: [[-2.6, 1.55, 2.4], [-2.6, 1.15, 0]],
  back: [[-2.6, 1.9, -5.2], [-2.6, 1.15, -2.2]],
  side: [[-7.5, 1.4, -1.1], [0, 1.0, -1.1]],
  poses: [[0.6, 1.5, -7.6], [0.6, 0.85, -14]],
  posesback: [[0.6, 1.5, -20.5], [0.6, 0.85, -14]],
  crowd: [[0, 1.7, -27], [0, 1.0, -62]],
  seats: [[65.1, 2.3, 7.6], [65.1, 0.75, 1.2]],
  far: [[0, 12, -5], [0, 0, -62]],
  top: [[0, 60, -30], [0, 0, -62]],
  bikes: [[40, 2.4, -24], [40, 0.8, -40]],
  bikeclose: [[34, 1.5, -31], [40, 0.7, -36]],
  gait: [[0, 1.1, -20], [0, 0.9, -26]],
  idle: [[3.6, 1.3, -10.6], [3.6, 0.8, -14]],
  ride: [[6.6, 1.2, -11.6], [5.4, 0.8, -14]],
  parked: [[1, 1.8, 15], [0, 0.5, 10]],
};
const [cp, tp] = VIEWS[params.get('view') ?? 'lineup'] ?? VIEWS.lineup;
const camPos = new THREE.Vector3(...['cx', 'cy', 'cz'].map((k, i) => (params.has(k) ? Number(params.get(k)) : cp[i])));
const camTarget = new THREE.Vector3(...['tx', 'ty', 'tz'].map((k, i) => (params.has(k) ? Number(params.get(k)) : tp[i])));
const orbit = params.get('cam') === 'orbit';
let simT = 0;
function placeCamera() {
  if (orbit) {
    const r = Math.hypot(camPos.x - camTarget.x, camPos.z - camTarget.z), a = Math.atan2(camPos.z - camTarget.z, camPos.x - camTarget.x) + simT * 0.15;
    camera.position.set(camTarget.x + Math.cos(a) * r, camPos.y, camTarget.z + Math.sin(a) * r);
  } else camera.position.copy(camPos);
  camera.lookAt(camTarget);
  camera.updateMatrixWorld();
  ctx.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  ctx.focus.copy(camera.position).setY(0);
}

// ---- loop ----
const crowdMs = [];
function step(dt) {
  simT += dt;
  ctx.clock.update(dt);
  placeCamera();
  for (const c of presets) c.update(dt, { speed: 0 });
  moveCrowd(dt);
  moveBikes(dt);
  const a = performance.now();
  crowd.update(dt, ctx);
  crowdMs.push(performance.now() - a);
  if (crowdMs.length > 600) crowdMs.shift();
  lineup.update(dt, ctx); seats.update(dt, ctx);
  cyclists.update(dt, ctx);
  poseBikes.update(dt, ctx);
  parked.update(dt, ctx);
  strip.update(dt, ctx);
  dayNight?.update(dt, ctx);
}
const presim = Number(params.get('t')) || 0;
for (let t = 0; t < presim; t += 1 / 30) step(1 / 30);
const freeze = params.get('freeze') === '1';
if (!presim) step(1 / 60);
let last = performance.now();
const frame = { calls: 0, triangles: 0 };
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (!freeze) step(dt); else placeCamera();
  renderer.info.reset();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  frame.calls = renderer.info.render.calls; frame.triangles = renderer.info.render.triangles;
  renderer.setRenderTarget(null);
  renderer.render(blitScene, blitCamera);
  const avg = crowdMs.reduce((s, v) => s + v, 0) / Math.max(1, crowdMs.length);
  statsEl.textContent = `${frame.calls} calls  ${frame.triangles.toLocaleString()} tris  target ${target.width}x${target.height}\n${crowd.stats()}  avg ${avg.toFixed(3)} ms\n${cyclists.stats()}\n${parked.stats()}`;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
window.__dev = { THREE, scene, camera, renderer, crowd, lineup, seats, cyclists, parked, presets, frame, step, crowdMs, ctx, camPos, camTarget };
