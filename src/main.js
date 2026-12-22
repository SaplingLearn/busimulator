// Scene setup, the low-resolution render pass, the frame loop and the on-screen stats.
import * as THREE from 'three';
import { toWorld } from './frame.js';
import { loadBuildings } from './buildings.js';
import { setSurfaceQuality } from './building-surface.js';
import { bindGlassSky } from './building-glass.js';
import { loadGround } from './ground.js';
import { bakedGround } from './world-pack.js';
import { setMaxTextureSize } from './atlas.js';
import { warmUp } from './warm-up.js';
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
import { createTreesLandscape } from './trees-landscape.js';
import { createStreetFurniture } from './street-furniture.js';
import { createAmbientOcclusion, keepAmbientAlpha } from './ambient-occlusion.js';

// ---- Tunables ------------------------------------------------------------------------------
// The 3D scene is drawn into an offscreen target with at most `pixels` pixels (the preset's), then
// stretched to the canvas. ?pixels=2000000 overrides the preset's cap for one page load (used for
// close-up screenshots of facade detail).
const UPSCALE_SMOOTH = true;   // true: bilinear upscale, false: hard pixels
const MAX_CANVAS_DPR = 2;

// Quality presets: ?quality=low|medium|high|ultra, the Q key cycles them (remembered in
// localStorage), shown in the F3 overlay.
//   pixels      cap on the offscreen target (Infinity: the canvas size, at up to MAX_CANVAS_DPR)
//   samples     MSAA samples on the offscreen target (ultra: 2, at native size 4 is a lot of memory)
//   detailFar   metres: the buildings' detail tier (frames, sills, door surrounds) is drawn up to
//               this distance (src/buildings.js, band 'building-detail' in src/culling.js)
//   closeFar    metres: the close tier (recesses, mouldings, hardware) is streamed in and drawn up
//               to this distance (src/buildings-close.js, band 'building-close')
//   shadowMap   sun / moon shadow map size, texels, over the same 260 m box (src/daynight.js)
//   ao          ambient occlusion (src/ambient-occlusion.js); ?ao=0 and ?ao=1 override it
// Low is the game as it was before presets (420,000 px). See the measurements in the facade pass
// report: the detail tier costs triangles, not draw calls (2 more), and the pixel cap costs fill.
export const QUALITY = {
  low: { pixels: 420_000, samples: 4, detailFar: 90, closeFar: 25, shadowMap: 2048, ao: false },
  medium: { pixels: 1_000_000, samples: 4, detailFar: 140, closeFar: 35, shadowMap: 2048, ao: false },
  high: { pixels: 2_100_000, samples: 4, detailFar: 150, closeFar: 50, shadowMap: 4096, ao: true },
  ultra: { pixels: Infinity, samples: 2, detailFar: 240, closeFar: 80, shadowMap: 4096, ao: true },
};
const QUALITY_ORDER = ['low', 'medium', 'high', 'ultra'];
const QUALITY_KEY = 'KeyQ';
const QUALITY_STORAGE_KEY = 'busimulator.quality';
// Automatic step down (only while the player has not chosen a preset, and never in a fixed ?view):
// one preset lower when the average frame time stays above AUTO_MS for AUTO_WINDOWS half-second
// windows in a row. The first AUTO_SETTLE windows after loading or after a change don't count.
const AUTO_MS = 25, AUTO_WINDOWS = 6, AUTO_SETTLE = 4;

// --------------------------------------------------------------------------------------------

/** Stages of the start, read by tools/measure_load.cjs (performance marks 'load:<name>'). */
const mark = (name) => performance.mark(`load:${name}`);
const timed = (name, promise) => promise.then((v) => { mark(name); return v; });
mark('script');
const canvas = document.getElementById('view');
const statsEl = document.getElementById('stats');
const params = new URLSearchParams(location.search);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.info.autoReset = false;
setMaxTextureSize(renderer.capabilities.maxTextureSize);
renderer.debug.checkShaderErrors = import.meta.env.DEV; // reading a program's log waits for the driver

// ---- Quality ---------------------------------------------------------------------------------
const store = {
  get() { try { return globalThis.localStorage?.getItem(QUALITY_STORAGE_KEY) ?? null; } catch { return null; } },
  set(v) { try { globalThis.localStorage?.setItem(QUALITY_STORAGE_KEY, v); } catch { /* private window, blocked storage */ } },
};
/** high on a desktop-class device, medium on others, low on a software renderer. */
function defaultQuality() {
  let gpu = '';
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    gpu = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch { /* unknown */ }
  if (/swiftshader|llvmpipe|softpipe|software/i.test(gpu)) return 'low';
  const fine = globalThis.matchMedia?.('(pointer: fine)').matches ?? true;
  const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent ?? '');
  const cores = navigator.hardwareConcurrency ?? 4, memory = navigator.deviceMemory ?? 8;
  return fine && !mobile && cores >= 4 && memory >= 4 ? 'high' : 'medium';
}
const urlQuality = QUALITY[params.get('quality')] ? params.get('quality') : null;
const savedQuality = QUALITY[store.get()] ? store.get() : null;
const quality = {
  name: urlQuality ?? savedQuality ?? defaultQuality(),
  source: urlQuality ? 'url' : savedQuality ? 'saved' : 'auto',
  pixelOverride: Number(params.get('pixels')) > 0 ? Math.max(50_000, Number(params.get('pixels'))) : 0,
  note: '',             // last automatic change, for F3
  slow: 0, settle: AUTO_SETTLE,
  get preset() { return QUALITY[this.name]; },
  get pixels() { return this.pixelOverride || this.preset.pixels; },
};
// the automatic step down only runs when nobody chose: not with ?quality, a saved choice, ?pixels or ?view
const autoQuality = quality.source === 'auto' && !quality.pixelOverride && !params.get('view');

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 6000);


// ---- Offscreen low-res target + upscale pass -------------------------------------------------
let target = null;
const blitScene = new THREE.Scene();
const blitCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const blitMaterial = new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, depthWrite: false, fog: false });
blitScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMaterial));
const ao = createAmbientOcclusion(renderer, params); // draws the upscale itself while it is on

function resize() {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_CANVAS_DPR));
  renderer.setSize(w, h, false);
  const bw = renderer.domElement.width, bh = renderer.domElement.height;
  const scale = Math.min(1, Math.sqrt(quality.pixels / (bw * bh)));
  const tw = Math.max(1, Math.floor(bw * scale)), th = Math.max(1, Math.floor(bh * scale));
  const shaded = ao.wanted(quality.preset);
  target?.dispose();
  target = new THREE.WebGLRenderTarget(tw, th, {
    type: THREE.HalfFloatType, // linear colour without banding; converted to sRGB in the upscale pass
    samples: quality.preset.samples,
    depthBuffer: true,
    depthTexture: shaded ? ao.depthTexture(tw, th) : null, // the multisampled depth is resolved into it
    resolveDepthBuffer: shaded,
    minFilter: THREE.LinearFilter,
    magFilter: UPSCALE_SMOOTH ? THREE.LinearFilter : THREE.NearestFilter,
  });
  blitMaterial.map = target.texture;
  blitMaterial.needsUpdate = true;
  ao.attach(shaded ? target : null);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---- World -----------------------------------------------------------------------------------
// The start has two parts. The first loads what a player needs to stand and walk: the ground, the
// buildings' silhouettes, the walls and the sky; then the picture starts. The second, startRest(),
// adds everything else a piece at a time between frames: the buildings' finer tiers, the lamps, the
// traffic, the people. A picture with a fixed camera or a frozen clock (?view, ?t) waits for all of
// it, so it is always the finished one.
const whole = params.has('view') || params.has('t');
let loading = true;
const nextFrame = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
const pause = whole ? () => Promise.resolve() : nextFrame;

const later = { props: loadProps() };
later.props.catch(() => {}); // reported where it is awaited
const files = Promise.all([
  timed('buildings', loadBuildings()), timed('ground', loadGround({ omitRails: transitRailIds, baked: bakedGround() })), timed('collision', loadCollision()),
]);

// ---- Systems ---------------------------------------------------------------------------------
// Everything that lives in the world gets the same context. See docs/plan-life-and-light.md.
//   ctx.focus    where the simulation is centred this frame: the player, or the camera of a fixed
//                ?view=. Spawn traffic and people around THIS, not around the player.
//   ctx.frustum  the camera frustum this frame, for culling instances by hand.
const view = params.get('view');
const frame = { calls: 0, triangles: 0, fps: 0, ms: 0 };
const ctx = {
  THREE, renderer, scene, camera, canvas, params, frame,
  ground: null, buildings: null, props: null, collision: null, transit: null, player: null, // filled in as they come
  clock: createClock(params, transitClock(params)), // ?t=<seconds> freezes it
  focus: new THREE.Vector3(), frustum: new THREE.Frustum(),
  roadnet: null, signals: null,
  obstacles: createObstacles(), // moving bodies, see src/obstacles.js
};
const viewProj = new THREE.Matrix4();
const pushTmp = { x: 0, z: 0, hit: -1 };
const dayNight = createDayNight(ctx);
bindGlassSky(dayNight.sky.material.uniforms); // what the windows mirror
const cooledDown = warmUp(renderer, camera, scene, target);
mark('shaders-asked');

const [buildings, ground, collision] = await files;
mark('world-files');
Object.assign(ctx, { buildings, ground, collision });
scene.add(ground.group, buildings.group);
collision.setBounds(ground.bounds);

if (params.get('view')) document.getElementById('hint')?.remove(); // fixed cameras: no key prompts in the picture
const player = ctx.player = createPlayer({ scene, camera, domElement: canvas, collision });
player.teleport(collision.spawn.x, collision.spawn.z, collision.spawn.yaw);
mark('player');
dayNight.adopt(ground.group, buildings.group, player.object);
const culling = await createCulling(ctx);
mark('culling');
/** What runs every frame. The second part of the start fills it in; until then a system is missing. */
const systems = { dayNight, culling };

const inScene = new Set();
const joined = () => { for (const o of scene.children) inScene.add(o); };
joined();
/**
 * What a late system has put into the scene is taken out again until its shaders are compiled (off
 * the main thread where the browser can), then it joins, and from the next frame on it is updated.
 */
async function join(name, system = null) {
  const fresh = scene.children.filter((o) => !inScene.has(o));
  for (const o of fresh) {
    keepAmbientAlpha(o); // blended materials leave the target's alpha to the ambient occlusion
    if (whole) continue;
    scene.remove(o);
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(target); // the program depends on where it draws
    const ready = renderer.compileAsync(o, camera, scene);
    renderer.setRenderTarget(was);
    await ready;
    scene.add(o);
  }
  joined();
  if (system) systems[name] = system;
  mark(name);
  await pause();
}

/** The second part of the start: see above. */
async function startRest() {
  for (let i = 0; i < 4; i++) await pause(); // a few frames first: the player walks before the work goes on
  if (await buildings.loadFar()) culling.api.refresh();
  mark('far-buildings');
  await pause();
  const transit = buildTransit(ground.data); // the Green Line B branch; its rails are omitted from the ground
  ctx.transit = transit;
  collision.addWalls(transit.walls, 'transit');
  scene.add(transit.group);
  dayNight.adopt(transit.group);
  culling.api.manage(transit.group);
  await join('transit');
  ctx.props = await later.props;
  scene.add(ctx.props.group);
  dayNight.adopt(ctx.props.group);
  culling.api.manage(ctx.props.group);
  await join('props');
  await buildings.loadTiers(pause);
  culling.api.manage(buildings.group);
  await join('building-tiers');
  ctx.roadnet = await loadRoadnet(ctx);
  await pause();
  ctx.signals = createSignals(ctx);
  await join('signals', ctx.signals);
  await join('markings', await createMarkings(ctx));
  const cityLights = await createCityLights(ctx);
  await join('cityLights', cityLights);
  await join('traffic', await createTraffic(ctx));
  const people = await createPeople(ctx);
  await join('people', people);
  await join('treesLandscape', createTreesLandscape(ctx)); // trees' close-up layer, pits, kerbs, shrubs
  await join('streetFurniture', await createStreetFurniture(ctx, { cityLights, places: people.places }));
  keepAmbientAlpha(scene);
  cooledDown();
  loading = false;
  mark('complete');
}

// The parts of a preset that live in other systems: the two building bands and the shadow map.
const keyLight = scene.getObjectByName('daynight-key');
const bandFromUrl = (kind) => new RegExp(`(^|,)${kind}:`).test(params.get('cullBands') ?? '');
const detailBandFromUrl = bandFromUrl('building-detail'), closeBandFromUrl = bandFromUrl('building-close');
function applyQuality() {
  const q = quality.preset;
  const bands = culling.api.tunables.bands;
  setSurfaceQuality(quality.name);
  if (!detailBandFromUrl) bands['building-detail'].far = q.detailFar;
  if (!closeBandFromUrl) bands['building-close'].far = q.closeFar;
  if (keyLight && keyLight.shadow.mapSize.x !== q.shadowMap) {
    keyLight.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    keyLight.shadow.map?.dispose(); // three.js makes a new one at the new size
    keyLight.shadow.map = null;
  }
  if (target && target.samples !== q.samples) resize();
}
/** Switch preset. explicit: the player chose it (remembered, and no more automatic changes). */
function setQuality(name, explicit) {
  if (!QUALITY[name]) return;
  quality.name = name;
  if (explicit) { quality.source = 'chosen'; store.set(name); }
  quality.slow = 0; quality.settle = AUTO_SETTLE;
  resize();
  applyQuality();
}
applyQuality();
const detailBatches = buildings.detail; // filled by startRest()
/** Detail-tier triangles drawn in the camera pass this frame (for F3). */
function countDetail() {
  let t = 0;
  for (const b of detailBatches) {
    const c = b.chunks;
    if (!c) { t += b.visible ? b.geometry.index.count / 3 : 0; continue; }
    for (let i = 0; i < c.count; i++) if (c.main[i]) t += c.tris[i];
  }
  return t;
}

let debugLines = null;
window.addEventListener('keydown', (e) => {
  if (e.code === 'F3') { e.preventDefault(); statsEl.hidden = !statsEl.hidden; }
  if (e.code === QUALITY_KEY && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
    e.preventDefault();
    setQuality(QUALITY_ORDER[(QUALITY_ORDER.indexOf(quality.name) + 1) % QUALITY_ORDER.length], true);
    quality.note = '';
  }
  if (e.code === 'F4' && collision.debugGroup) {
    e.preventDefault();
    if (!debugLines) { debugLines = collision.debugGroup(); debugLines.visible = false; scene.add(debugLines); }
    debugLines.visible = !debugLines.visible;
  }
});
if (params.has('stats')) statsEl.hidden = false;
const help = document.getElementById('help');
if (help) help.textContent += ' · Q quality';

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
let last = performance.now(), acc = 0, n = 0, firstFrame = true;
function tick(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  acc += now - last; n++; last = now;
  if (acc >= 500) {
    frame.ms = acc / n; frame.fps = 1000 / frame.ms; acc = 0; n = 0;
    if (autoQuality && quality.source === 'auto') autoStep();
  }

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
  systems.signals?.update(ctx.clock.seconds);
  ctx.transit?.update(ctx.clock.seconds, ctx);
  systems.traffic?.update(dt, ctx);
  systems.people?.update(dt, ctx);
  dayNight.update(dt, ctx);
  systems.markings?.update(dt, ctx);
  systems.cityLights?.update(dt, ctx);
  ctx.transit?.stationsNight?.(ctx.clock.night); // the station shelter lamps (src/transit.js)
  culling.update(dt, ctx);
  buildings.close?.update(dt, camera, culling.api.tunables.bands['building-close'].far); // needs this frame's culling
  systems.treesLandscape?.update(dt, ctx);
  systems.streetFurniture?.update(dt, ctx);

  renderer.info.reset();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  frame.calls = renderer.info.render.calls;       // the 3D scene only, before the upscale pass
  frame.triangles = renderer.info.render.triangles;
  if (!ao.render(camera, scene.fog)) {
    renderer.setRenderTarget(null);
    renderer.render(blitScene, blitCamera);
  }

  if (!statsEl.hidden) {
    const p = player.position;
    statsEl.textContent =
      `${frame.fps.toFixed(0)} fps  ${frame.ms.toFixed(1)} ms\n` +
      `${frame.calls} draw calls  ${frame.triangles.toLocaleString()} tris\n` +
      `quality ${quality.name} (${quality.source}${quality.pixelOverride ? ', ?pixels' : ''})  target ${target.width}x${target.height} (${(target.width * target.height).toLocaleString()} px) msaa ${target.samples}\n` +
      `detail tier ${quality.preset.detailFar} m: ${countDetail().toLocaleString()} tris  shadow map ${quality.preset.shadowMap}\n${ao.stats()}` +
      (buildings.close ? `\n${buildings.close.stats()}` : '') +
      (quality.note ? `\n${quality.note}` : '') + '\n' +
      `x ${p.x.toFixed(1)}  z ${p.z.toFixed(1)}  ${String(Math.floor(ctx.clock.hours)).padStart(2, '0')}:${String(Math.floor(ctx.clock.hours % 1 * 60)).padStart(2, '0')}` +
      Object.values(systems).map((s) => (s.stats ? `\n${s.stats()}` : '')).join('');
  }
  if (firstFrame) { firstFrame = false; mark('first-frame'); }
  requestAnimationFrame(tick);
}
// One preset down when frames stay slow (only while nobody chose a preset).
function autoStep() {
  if (document.hidden) { quality.slow = 0; return; }
  if (quality.settle > 0) { quality.settle--; return; }
  quality.slow = frame.ms > AUTO_MS ? quality.slow + 1 : 0;
  if (quality.slow < AUTO_WINDOWS) return;
  const i = QUALITY_ORDER.indexOf(quality.name);
  if (i <= 0) { quality.slow = 0; return; }
  quality.note = `auto: ${quality.name} -> ${QUALITY_ORDER[i - 1]} (frames ${frame.ms.toFixed(0)} ms, over ${AUTO_MS} ms for ${AUTO_WINDOWS / 2} s)`;
  setQuality(QUALITY_ORDER[i - 1], false);
}

// For debugging and automated screenshots. `loading` is true until startRest() is through.
window.__sim = { THREE, renderer, scene, camera, player, collision, buildings, get close() { return buildings.close; }, ground, get props() { return ctx.props; }, get transit() { return ctx.transit; }, frame, ctx, systems, quality, setQuality, ao, get loading() { return loading; }, get clock() { return ctx.clock; }, get target() { return target; } };

const rest = startRest();
if (whole) await rest;
document.getElementById('loading').hidden = true;
mark('ready');
last = performance.now();
requestAnimationFrame(tick);
