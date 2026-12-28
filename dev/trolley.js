// Dev page for the Green Line: the line, its stops and its trains with nothing round them, in the game's light; there in
// seconds. Not in the build. window.show({ t, hour, s, lat, eye, to, toLat, toY, fov }) draws one picture and tells its cost:
// the eye stands s metres along the line (west of the tunnel) and lat metres north of its middle, and looks at (to, toLat, toY).
// Pictures: node tools/shoot_trolley.cjs. t picks the trains: show.trains(t) lists them with what they carry.
import * as THREE from 'three';
import { createClock } from '../src/clock.js';
import { createDayNight } from '../src/daynight.js';
import { bindGlassSky } from '../src/building-glass.js';
import { buildTransit } from '../src/transit.js';
import { trainsAt } from '../src/transit-schedule.js';
import { trainLook } from '../src/trolley-look.js';

const params = new URLSearchParams(location.search), canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true }); renderer.info.autoReset = false;
renderer.setPixelRatio(1); renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, innerWidth / innerHeight, 0.1, 6000);
const ctx = { THREE, renderer, scene, camera, canvas, params, frame: {}, focus: new THREE.Vector3(), frustum: new THREE.Frustum(), player: null };
ctx.clock = createClock(params, () => 40);
const dn = createDayNight(ctx); bindGlassSky(dn.sky.material.uniforms); dn.key.shadow.mapSize.set(4096, 4096);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2).translate(0, -0.3, 0), new THREE.MeshLambertMaterial({ color: 0x77787a })); ground.receiveShadow = true; scene.add(ground);
const transit = buildTransit(await (await fetch('/data/ground.json')).json()); transit.finish({}); scene.add(transit.group);
transit.group.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = !o.userData.noShadow; } });
const at = (s, lat, y) => { const q = transit.layout.at(s, {}); return [q.x + (q.ox / q.h) * lat, y, q.z + (q.oz / q.h) * lat]; };
let inside = false;
window.show = (o) => {
  ctx.clock.setHours(o.hour ?? 13); camera.fov = o.fov ?? 60; camera.updateProjectionMatrix();
  camera.position.set(...at(o.s, o.lat, o.eye ?? 1.7)); const aim = at(o.to ?? o.s, o.toLat ?? 0, o.toY ?? 1.7); camera.lookAt(...aim); camera.updateMatrixWorld(); ctx.focus.set(...aim);
  transit.hooks.fill = o.room === undefined ? null : () => 2; // room: 0, 1: the inside of that car of train `train`, close up
  dn.update(0, ctx); transit.update(o.t, ctx); if (o.room !== undefined || inside) { inside = true; transit.inside.begin(); transit.inside.show(o.room === undefined ? -1 : o.train ?? 0, o.room ?? 0); transit.inside.end(); } transit.stationsNight(ctx.clock.night);
  const off = o.alone ? transit.group.children.filter((m) => m.visible && !/^(transit-(trains|train-glass|wires)|tram-inside)$/.test(m.name)) : []; // alone: no fences and shelters before the trains
  for (const m of off) m.visible = false;
  renderer.info.reset(); renderer.render(scene, camera);
  for (const m of off) m.visible = true;
  return { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
};
window.show.trains = (t) => trainsAt(t).map((v) => ({ ...v, look: Array.from(trainLook(Number(v.id.slice(v.id.indexOf('-') + 1)), v.dir, [0, 0, 0, 1, 1].map((car) => ({ car }))).carries) }));
window.stats = transit.stats; window.ready = true;
