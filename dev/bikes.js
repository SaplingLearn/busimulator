// Dev page for src/bicycle.js: every kind of bike side by side, plain and with everything it can
// carry; every kind ridden; a rack with worn and damaged ones. Not part of the game or the
// production build: vite serves it at /dev/bikes.html.
//
// Query: hour=<0..24>, cx,cy,cz,tx,ty,tz (camera and target), lod=<0..3> (hold one level of detail),
//        fov=<degrees>. window.__bikes.look(cx, cy, cz, tx, ty, tz) moves the camera.
// Rows, a bike every 2.2 m from x = 0, facing -x: z 0 plain, z -4 loaded (facing +x: the chain in the sun), z -8 ridden, z -12 racks, z 4 worn and damaged.
import * as THREE from 'three';
import { createBicycleCrowd, createCyclists, createBikeRacks, bikeSpec, BIKE_KINDS, BIKE_KIND, BIKE_OPT, SHARE_COLOR, SHARE_ELECTRIC_COLOR, RACK_OFFSET, RACK_LEAN } from '../src/bicycle.js';
import { randomLook } from '../src/character.js';
import { createClock } from '../src/clock.js';
import { createDayNight } from '../src/daynight.js';

const params = new URLSearchParams(location.search), num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
const canvas = document.getElementById('view'), statsEl = document.getElementById('stats');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(num('fov', 60), 1, 0.05, 6000);
const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
const ctx = { THREE, renderer, scene, camera, canvas, params, frame: {}, focus: new THREE.Vector3(), frustum: new THREE.Frustum(), player: null };
ctx.clock = createClock(params, () => 40);
const dayNight = createDayNight(ctx);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xa9a59b }));
ground.receiveShadow = true; scene.add(ground);

const K = BIKE_KINDS.length, O = BIKE_OPT, STEP = 2.2, FACE = Math.PI / 2, lod = num('lod', -1);
const crowd = createBicycleCrowd({ capacity: 96, castShadow: true, maxDistance: 200 });
scene.add(crowd.object);
let n = 0;
const put = (spec, x, z, h, turned = 0, lean = 0) => { crowd.setSpec(n, spec); crowd.park(n, x, 0, z, h, spec.color, turned, lean); return n++; };
const COL = [0x1f2d4a, 0x9fc0b4, 0x7a2322, 0x17181a, 0x4a4e53, 0x83888c, 0x24483a, 0xd8d6cc, 0x17181a, SHARE_COLOR, 0xcfccc0, 0x2f6a94, 0x17181a, SHARE_ELECTRIC_COLOR];
for (let k = 0; k < K; k++) put({ kind: k, color: COL[k], options: O.stand | (k === BIKE_KIND.share || k === BIKE_KIND.shareElectric ? O.lamps : 0), wear: 0.08, seed: 0.13 * k % 1 }, k * STEP, 0, FACE, 0, 0.05);
const ALL = O.lamps | O.rack | O.fenders | O.reflectors | O.bell | O.guard | O.bottle | O.basket | O.stand | O.lit;
for (let k = 0; k < K; k++) put({ kind: k, color: COL[(k + 3) % K], options: ALL | [O.panniers | (k % 8) << 8, O.crate, O.panniers | (k % 8) << 8, O.lockFrame][k % 4] | (k === BIKE_KIND.delivery ? O.box : 0), wear: 0.35, seed: 0.31 * k % 1 }, k * STEP, -4, -FACE, 0.2, 0.05);
const racks = createBikeRacks({ capacity: 16 }), posts = createBikeRacks({ capacity: 16, style: 'post' });
scene.add(racks.object, posts.object); racks.setCount(14); posts.setCount(3);
for (let k = 0; k < 14; k++) {
  racks.set(k, k * 1.2, 0, -12, 0);
  for (const side of [-1, 1]) {
    const h = side > 0 ? Math.PI : 0, spec = bikeSpec(k * 2 + (side > 0) + 300, 'rack', { rackSide: -1 });
    put(spec, k * 1.2 + side * RACK_OFFSET, -12 + Math.cos(h) * 0.055, side > 0 ? 0 : Math.PI, 0.1, RACK_LEAN);
    crowd.setCrank(n - 1, 2.1);
  }
}
for (let k = 0; k < 3; k++) posts.set(k, 20 + k * 2.4, 0, -12, FACE);
// left behind: no wheel, no saddle, rust, a bag over the saddle, a rusty cruiser
[[0, O.noFront | O.fenders, 0.95], [5, O.noSeat | O.lockLeft, 0.9], [1, O.cover | O.rack | O.crate, 0.85], [4, O.cover | O.rack, 0.5], [10, O.fenders | O.guard | O.basket, 1]]
  .forEach(([kind, options, wear], k) => put({ kind, color: COL[(k * 2 + 1) % K], options, wear, seed: 0.37 * k % 1 }, k * STEP, 4, -FACE, 0, 0));
crowd.setCount(n);
const riders = createCyclists({ capacity: K, castShadow: true });
scene.add(riders.object); riders.setCount(K);
for (let k = 0; k < K; k++) {
  const spec = bikeSpec(k * 7 + 5, 'ride', { kind: k });
  riders.setLook(k, randomLook(500 + k * 13, { rider: true })); riders.bikes.setSpec(k, spec); riders.setTransform(k, k * STEP, 0, -8, FACE); riders.setSpeed(k, 4);
  if (!spec.ride) riders.setVisible(k, false);
}
riders.setLights(ctx.clock.night > 0.5);

const look = (cx, cy, cz, tx, ty, tz) => { camera.position.set(cx, cy, cz); camera.lookAt(tx, ty, tz); camera.updateMatrixWorld(); ctx.frustum.setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); ctx.focus.copy(camera.position).setY(0); };
look(num('cx', 12), num('cy', 2), num('cz', 9), num('tx', 12), num('ty', 0.5), num('tz', -4));
for (let i = 0; i < 40; i++) riders.update(1 / 60, null);
let hold = lod, frames = 0;
function tick() {
  dayNight.update(0, ctx);
  crowd.holdLod?.(hold); riders.bikes.holdLod?.(hold);
  crowd.update(0, ctx); riders.update(0, ctx);
  renderer.render(scene, camera); frames++;
  statsEl.textContent = `${renderer.info.render.calls} calls  ${renderer.info.render.triangles.toLocaleString()} tris\n${crowd.stats()}\n${riders.stats()}`;
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
window.__bikes = { look, crowd, riders, camera, ctx, hold: (k) => { hold = k; }, setFov: (f) => { camera.fov = f; camera.updateProjectionMatrix(); }, frames: () => frames, hour: (h) => { ctx.clock.setHours(h); riders.setLights(h > 19 || h < 6); } };
