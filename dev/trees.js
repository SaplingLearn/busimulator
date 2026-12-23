// Dev page for src/trees/: single trees under the game's own light. vite serves it at /dev/trees.html;
// tools/shoot_trees.cjs takes the pictures. Not part of the game or the build.
//
// Query: kind=elm (or several, comma separated), season=, hour=13, quality=high.
// __trees.show({ kind, size, seed, d, side, eye, pitch, hour })  puts the camera d metres from a tree.
import * as THREE from 'three';
import { createClock } from '../src/clock.js';
import { createDayNight } from '../src/daynight.js';
import { createForest } from '../src/trees/forest.js';
import { KINDS } from '../src/trees/kinds/index.js';
import { seasonNow } from '../src/trees/season.js';

const params = new URLSearchParams(location.search), canvas = document.getElementById('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(1);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.1, 6000);
let target = null; const blit = new THREE.Scene(), flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), paper = new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false });
blit.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), paper));
const resize = () => { target?.dispose(); target = new THREE.WebGLRenderTarget(innerWidth, innerHeight, { type: THREE.HalfFloatType, samples: 4 }); paper.map = target.texture; paper.needsUpdate = true;
  renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
addEventListener('resize', resize); resize();
const ctx = { THREE, renderer, scene, camera, canvas, params, focus: new THREE.Vector3(), frustum: new THREE.Frustum() };
ctx.clock = createClock(params, () => Number(params.get('t') ?? 40));
const dayNight = createDayNight(ctx);
dayNight.key.shadow.mapSize.set(4096, 4096);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xb8b2a4 }));
ground.receiveShadow = true; ground.userData.shadowSeen = true; scene.add(ground);
const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1.3, 4, 8).translate(0, 0.87, 0), new THREE.MeshLambertMaterial({ color: 0x445577 }));
scene.add(man);

// each form stands alone, 120 m apart; a row of five neighbours 200 m north for the first of each kind
const names = (params.get('kind') ?? Object.keys(KINDS).join(',')).split(','), trees = [], where = {};
names.forEach((k, i) => KINDS[k].sizes.forEach((s, j) => {
  for (let n = 0; n < 3; n++) { const x = i * 400 + j * 100, z = n * 100; trees.push({ x, z, kind: k, h: s.h * [1, 0.93, 1.08][n], w: s.w * [1, 1.06, 0.95][n], dbh: s.dbh }); where[`${k}/${j}/${n}`] = [x, z, s]; }
  for (let n = 0; n < 12; n++) trees.push({ x: i * 400 + j * 100 - 5 - (n % 2) * 12, z: -60 - n * 4.5, kind: k, h: s.h * (0.88 + ((n * 7) % 5) * 0.06), w: s.w * (0.9 + ((n * 3) % 5) * 0.05), dbh: s.dbh });
}));
const forest = await createForest({ renderer, camera, plan: { n: trees.length, trees }, season: seasonNow(params), quality: params.get('quality') ?? 'high' });
scene.add(forest.mesh);
forest.setLamps(new Float32Array(trees.flatMap((t) => [t.x + 3, t.z + 2, 8, 0])));

function show({ kind = names[0], size = 0, seed = 0, d = 20, side = 0, eye = 1.65, look = null, hour = 13, row = false }) {
  const [x, z, s] = where[`${kind}/${size}/${seed}`], a = side * Math.PI / 180;
  ctx.clock.setHours(hour);
  if (row) { camera.position.set(x - 11, eye, z - 48); camera.lookAt(x - 11, eye + 1.5, z - 100); } else {
    camera.position.set(x + Math.sin(a) * d, eye, z + Math.cos(a) * d);
    camera.lookAt(x, look ?? Math.min(s.h * 0.5, eye + d * 0.52), z);
  }
  man.position.set(x + 1.6, 0, z + 0.4); man.visible = !row;
  camera.updateMatrixWorld(); ctx.focus.set(x, 0, row ? z - 70 : z);
  dayNight.update(0, ctx); forest.update(ctx.clock.seconds, ctx.clock.night);
  renderer.setRenderTarget(target); renderer.render(scene, camera); renderer.setRenderTarget(null); renderer.render(blit, flat);
  return forest.numbers();
}
window.__trees = { show, forest, KINDS, renderer, scene, camera, THREE, ctx, dayNight };
show({}); console.info(forest.stats());
