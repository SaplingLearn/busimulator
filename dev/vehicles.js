// Dev page for the vehicles: every body on an empty road, in the game's light. Not in the build.
//   /dev/vehicles.html?hour=13   then window.show({ bodies: ['suvA'], level: 0, cam: [x, y, z], at: [x, y, z],
//   gap, h, lights, steer, paint, moving, bits, hour, only, ids, own, driver: 1 }) draws one picture; own: each in its model's colours, by its id (driver: the player's figure at the wheel of the first; door: [left, right] rad; enter: [u, side] getting in; eyes: [yaw, down] through his eyes).
//   Used by tools/shoot_vehicles.cjs.
import * as THREE from 'three';
import { createClock } from '../src/clock.js';
import { createDayNight } from '../src/daynight.js';
import { bindGlassSky } from '../src/building-glass.js';
import { createVehicles, createPoolMesh, BODIES, BODY, vehicleBits, plateOf, paintOf, LIGHT, VAR, WHEEL_TILT, wheelTurn } from '../src/vehicles.js';
import { cabinOf, createCharacter, doorAt, entryOf, LOOKS, REFERENCE_HEIGHT } from '../src/character.js';
import { PALETTE } from '../src/traffic-sim.js';
import { MODELS, MARK, LOOK } from '../src/car-models.js';

const params = new URLSearchParams(location.search), canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); renderer.info.autoReset = false;
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 6000);
const ctx = { THREE, renderer, scene, camera, canvas, params, frame: {}, focus: new THREE.Vector3(), frustum: new THREE.Frustum(), player: null };
ctx.clock = createClock(params, () => 40);
const dn = createDayNight(ctx); bindGlassSky(dn.sky.material.uniforms);
dn.key.shadow.mapSize.set(4096, 4096);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x4a4b4d })); ground.receiveShadow = true; scene.add(ground);
const walk = new THREE.Mesh(new THREE.BoxGeometry(400, 0.15, 6).translate(0, 0.075, -4.4), new THREE.MeshLambertMaterial({ color: 0xb9b4a8 })); walk.receiveShadow = true; scene.add(walk);
const fleet = createVehicles(), pools = createPoolMesh(64); scene.add(fleet.group, pools.mesh);
const col = (h) => new THREE.Color(h);
const who = createCharacter(LOOKS[0]), seat = new THREE.Group(), motion = { speed: 0, cabin: {}, wheel: 0 }; seat.add(who.object); seat.visible = false; scene.add(seat); who.setPose('drive', 0, 0, null);
window.BODIES = BODIES.map((b) => ({ name: b.name, len: b.len, hei: b.hei }));
window.show = (o) => {
  if (o.hour !== undefined) ctx.clock.setHours(o.hour);
  ctx.focus.set(0, 0, 0); camera.fov = o.fov ?? 60; camera.updateProjectionMatrix(); camera.position.set(...o.cam); camera.lookAt(...o.at); camera.updateMatrixWorld();
  dn.update(0, ctx);
  const V = fleet.v; fleet.begin(); let x = o.x0 ?? 0, np = 0; fleet.uniforms.uNight.value = ctx.clock.night; fleet.uniforms.uBlink.value = 1; pools.material.uniforms.uNight.value = ctx.clock.night;
  seat.visible = !!o.driver;
  o.bodies.forEach((n, k) => {
    const b = BODY[n], B = BODIES[b]; if (k) x += (BODIES[BODY[o.bodies[k - 1]]].len + B.len) / 2 + (o.gap ?? 1.2);
    const id = o.ids ? o.ids[k % o.ids.length] : k + 3, p = o.own ? PALETTE[paintOf(b, id, k % 6)] : o.paint ? o.paint[k % o.paint.length] : [0xeeeeec, 0x17181a, 0x6d7073, 0x274a86, 0xb4b8bc, 0x9b1b1e][k % 6];
    V.cast = 1; V.body = b; V.x = x;  V.y = 0; V.z = 0; V.h = o.h ?? Math.PI / 2; V.slope = 0; V.dip = o.dip ?? 0; V.lean = o.lean ?? 0; V.steer = o.steer ?? 0; V.roll = 0.4 + k;
    V.paint = B.paints ? B.paints[0] : col(p); V.band = col(0xe2a72e); V.metal = p === 0xeeeeec || B.type > 3 ? 0 : 1; V.seed = o.seed ?? (k * 0.37 + 0.21) % 1; V.rim = o.rim ?? B.rims[k % B.rims.length];
    V.lights = o.lights ?? (o.moving === false ? 0 : LIGHT.on | LIGHT.drl); V.bits = o.bits?.[k] ?? o.bits ?? vehicleBits(b, id, o.moving === false); V.plate = plateOf(id);
    if (o.driver && !k) {
      if (o.look !== undefined) who.setLook(LOOKS[o.look % LOOKS.length]); const w = wheelTurn(V.steer); motion.wheel = w; cabinOf(B.cab, who.height / REFERENCE_HEIGHT, WHEEL_TILT, motion.cabin); motion.enter = null; let open = [o.door?.[0] ?? 0, o.door?.[1] ?? 0];
      if (o.enter) { const [u, side] = o.enter, h = who.height / REFERENCE_HEIGHT, W = motion.enter = entryOf(B.cab, h, side, side * (B.wid / 2 + 0.5), -B.cab.door[0] - 0.18); W.u = u; W.open = doorAt(u, side) * 1.15; open = side < 0 ? [W.open, 0] : [0, W.open]; }
      who.update(0.02, motion);
      seat.position.set(x, 0, 0); seat.rotation.y = V.h; who.object.position.x = B.cab.x; V.lights |= LIGHT.mine; V.bits &= ~VAR.driver; fleet.mine(b, w, ...open); who.object.visible = !o.empty; who.own = !!o.eyes; fleet.dash(o.mph ?? 0, o.revs ?? 0.3, o.gear ?? 1, !!o.eyes);
      if (o.eyes) { seat.updateMatrixWorld(); who.object.updateMatrix(); who.eyeAt(camera.position); camera.position.y = Math.min(camera.position.y, B.cab.ceil - 0.16); camera.position.applyMatrix4(seat.matrixWorld); camera.near = 0.05; camera.updateProjectionMatrix(); camera.rotation.set(-o.eyes[1], V.h + o.eyes[0], 0, 'YXZ'); camera.updateMatrixWorld(); }
    }
    const L = o.level ?? 0; fleet.put(L === 0 ? 1 : 0, L === 1 ? 1 : 0);
    const q = np * 4; pools.iA.array.set([V.x, V.z, V.h, 0], q); pools.iB.array.set([B.len / 2, B.wid / 2, o.ahead ?? 10.2, V.lights & 1], q); pools.iHead.array.set(B.lamps[0], np * 3); pools.iTail.array.set(B.lamps[1], np * 3); pools.iY.array[np] = 0; pools.iC.array[np * 2] = 0.75; pools.iC.array[np * 2 + 1] = V.lights & 1; V.lampX = o.lamp?.[0] ?? 0; V.lampY = 7; V.lampZ = o.lamp?.[1] ?? 0; V.lamp = o.lamp?.[2] ?? 0; np++;
  });
  fleet.end(); pools.geometry.instanceCount = np; for (const k of ['iA', 'iB', 'iY', 'iC', 'iHead', 'iTail']) pools[k].needsUpdate = true;
  renderer.info.reset(); renderer.render(scene, camera);
  return { tris: renderer.info.render.triangles, calls: renderer.info.render.calls, x };
};
window.VAR = VAR; window.MODELS = MODELS; window.MARK = MARK; window.LOOK = LOOK; window.PALETTE = PALETTE; window.ready = true;
