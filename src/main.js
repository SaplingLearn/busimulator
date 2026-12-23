// Scene setup, the low-resolution render pass, the frame loop and the on-screen stats.
import * as THREE from 'three';
import { toWorld } from './frame.js';
import { loadBuildings } from './buildings.js';
import { setSurfaceQuality } from './building-surface.js';
import { lookUniforms, setLookQuality, toneBlit } from './look.js';
import { growLook } from './look-grain.js';
import { bakeDecks, bakeFields, bakeLamps } from './look-fields.js';
import { bindGlassSky } from './building-glass.js';
import { fetchGround, buildGround } from './ground.js';
import { createSurface } from './surface.js';
import { createStreetKerbs } from './street-kerbs.js';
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
import { createForest } from './trees/forest.js';
import { seasonNow } from './trees/season.js';
import { createStreetFurniture } from './street-furniture.js';
import { createBirds } from './birds.js';
import { createParkedBikes } from './parked-bikes.js';
import { createRiverBridges, markDecks } from './streets/river-bridges.js';
import { createStreets } from './streets.js';
import { createPlanting } from './planting.js';
import { addStreetSolids } from './street-solids.js';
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
//   streetFar   metres: the street's close tier (covers, bolts, kerb stones; src/streets.js, band
//               'street-close')
//   shadowMap   sun / moon shadow map size, texels, over the same 260 m box (src/daynight.js)
//   ao          ambient occlusion (src/ambient-occlusion.js); ?ao=0 and ?ao=1 override it
// Low is the game as it was before presets (420,000 px). See the measurements in the facade pass
// report: the detail tier costs triangles, not draw calls (2 more), and the pixel cap costs fill.
export const QUALITY = {
  low: { pixels: 420_000, samples: 4, detailFar: 90, closeFar: 25, streetFar: 25, shadowMap: 2048, ao: false },
  medium: { pixels: 1_000_000, samples: 4, detailFar: 140, closeFar: 35, streetFar: 35, shadowMap: 2048, ao: false },
  high: { pixels: 2_100_000, samples: 4, detailFar: 150, closeFar: 50, streetFar: 40, shadowMap: 4096, ao: true },
  ultra: { pixels: Infinity, samples: 2, detailFar: 240, closeFar: 80, streetFar: 60, shadowMap: 4096, ao: true },
};
const QUALITY_ORDER = ['low', 'medium', 'high', 'ultra'];
const QUALITY_KEY = 'KeyQ';
const QUALITY_STORAGE_KEY = 'busimulator.quality';
// Automatic step down (only while the player has not chosen a preset, and never in a fixed ?view):
// one preset lower when the average frame time stays above AUTO_MS for AUTO_WINDOWS half-second
// windows in a row. The first AUTO_SETTLE windows after loading or after a change don't count.
const AUTO_MS = 25, AUTO_WINDOWS = 6, AUTO_SETTLE = 4;

// --------------------------------------------------------------------------------------------

const canvas = document.getElementById('view');
const statsEl = document.getElementById('stats');
const params = new URLSearchParams(location.search);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.info.autoReset = false;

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
toneBlit(blitMaterial);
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
    stencilBuffer: true,       // each ground pixel is shaded once (src/street-surface.js)
    resolveStencilBuffer: false,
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
const [buildings, base, collision, props, roadnet] = await Promise.all([loadBuildings(), fetchGround(), loadCollision(), loadProps(), loadRoadnet({ THREE, scene, params })]);
markDecks(base.data); // the ways that stand above the ground are drawn by src/streets/bridges.js
const transit = buildTransit(base.data); // the Green Line B branch; its rails are omitted from the ground
collision.setBounds(base.data.bounds);
collision.addWalls(transit.walls, 'transit');
// what is road, what is sidewalk, and the kerbs between them: everybody's ground height
const surface = createSurface({ ground: base.data, layout: transit.layout, net: roadnet, collision });
transit.finish({ surface, net: roadnet, collision }); // the verges to the road's kerb, the bus stops
const ground = buildGround(base.data, base.river, { omitRails: transitRailIds, surface, net: roadnet });
scene.add(ground.group, buildings.group, props.group, transit.group);
const riverBridges = createRiverBridges({ scene, data: base.data, river: base.river, collision, surface, net: roadnet, cutMask: transit.group.getObjectByName('transit-cut-mask') }); // raised ways, water, parkway (src/streets/)
const transitTime = transitClock(params); // ?t=<seconds> freezes it

if (params.get('view')) document.getElementById('hint')?.remove(); // fixed cameras: no key prompts in the picture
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
  decks: riverBridges.decks,
  clock: createClock(params, transitTime),
  focus: new THREE.Vector3(), frustum: new THREE.Frustum(),
  surface, roadnet, signals: null,
  obstacles: createObstacles(), // moving bodies, see src/obstacles.js
};
const viewProj = new THREE.Matrix4();
const pushTmp = { x: 0, z: 0, hit: -1 };
const dayNight = createDayNight(ctx);
bindGlassSky(dayNight.sky.material.uniforms); // what the windows mirror
riverBridges.bindSky(dayNight.sky.material.uniforms); // and the water
const culling = await createCulling(ctx);
ctx.signals = createSignals(ctx);
const streetKerbs = createStreetKerbs(ctx); // kerbs, ramps, aprons
const markings = await createMarkings(ctx);
const cityLights = await createCityLights(ctx);
ctx.cityLights = cityLights;
const traffic = await createTraffic(ctx);
const people = await createPeople(ctx);
for (const t of ground.treePlan.trees) t.y = ctx.decks.standY(t.x, t.z, 0); // on the bank: on its slope
const forest = createForest({ renderer, camera, plan: ground.treePlan, season: seasonNow(params), quality: quality.name, culling: culling.api });
scene.add(forest.mesh); // every tree
forest.setLamps(cityLights.lamps, cityLights.lampHeads); // light on the crowns, and room in them for the lanterns
const treesLandscape = createTreesLandscape(ctx); // mall kerbs and fence, beds, shrubs, hedges
const streetFurniture = await createStreetFurniture(ctx, { cityLights, places: people.places });
riverBridges.attach(ctx);
const planting = await createPlanting(ctx); // hedges and front gardens from afar; null until `npm run streets`
if (params.get('snow') === '1') await createPlanting(ctx, 'planting-snow.bin'); // banks at the kerbs, white lawns: `npm run streets -- --winter`
const streets = await createStreets(ctx); // the street's close tier; null until `npm run streets`
if (streets?.stairs) people.places.setStairs(streets.stairs);
streetFurniture.connect(streets);         // where a close-up is drawn, the shape seen from afar steps aside
await addStreetSolids(ctx, { cityLights, traffic, people, treesLandscape, streetFurniture }); // what of all this stops the player
const parkedBikes = createParkedBikes(ctx, { items: streetFurniture.items, places: people.places }); // at every rack and dock
const birds = createBirds(ctx, { places: people.places });
const systems = { riverBridges, dayNight, culling, signals: ctx.signals, streetKerbs, markings, cityLights, traffic, people, forest, treesLandscape, streetFurniture, parkedBikes, birds, ...(planting ? { planting } : {}) };

const lookT0 = performance.now();
{
  const grown = growLook(renderer); // the surfaces of the street, made here: no files
  for (const k of ['lookGrain', 'lookMarks']) lookUniforms[k].value = grown[k];
  bakeFields({ bounds: base.data.bounds, surface, footprints: cityLights.footprints });
  bakeLamps(base.data.bounds, cityLights.lights);
  bakeDecks(base.data.bounds, ctx.decks);
}
const lookMs = performance.now() - lookT0; // what all this adds to the start

keepAmbientAlpha(scene); // blended materials leave the target's alpha to the ambient occlusion

// The parts of a preset that live in other systems: the two building bands and the shadow map.
const keyLight = scene.getObjectByName('daynight-key');
const bandFromUrl = (kind) => new RegExp(`(^|,)${kind}:`).test(params.get('cullBands') ?? '');
const detailBandFromUrl = bandFromUrl('building-detail'), closeBandFromUrl = bandFromUrl('building-close'), streetBandFromUrl = bandFromUrl('street-close');
function applyQuality() {
  const q = quality.preset;
  const bands = culling.api.tunables.bands;
  setSurfaceQuality(quality.name);
  forest.setQuality(quality.name);
  setLookQuality(quality.name);
  if (!detailBandFromUrl) bands['building-detail'].far = q.detailFar;
  if (!closeBandFromUrl) bands['building-close'].far = q.closeFar;
  if (streets && !streetBandFromUrl) bands['street-close'].far = q.streetFar;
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
const detailBatches = buildings.detail ?? [];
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
// optional &eye= metres above the ground there and &pitch= degrees, negative looks down).
const groundHeight = (x, z) => people.places.groundY(x, z); // eye heights are above the ground there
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
    camera.position.set(x, groundHeight(x, z) + (Number(params.get('eye')) || 1.7), z);
    const pitch = (Number(params.get('pitch')) || 0) * Math.PI / 180; // degrees, negative looks down
    camera.lookAt(x - Math.sin(yaw) * Math.cos(pitch) * 10, camera.position.y + Math.sin(pitch) * 10, z - Math.cos(yaw) * Math.cos(pitch) * 10);
  }
}

// ---- Frame loop ------------------------------------------------------------------------------
let last = performance.now(), acc = 0, n = 0;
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
  ctx.signals.update(ctx.clock.seconds);
  transit.update(ctx.clock.seconds, ctx);
  traffic.update(dt, ctx);
  people.update(dt, ctx);
  dayNight.update(dt, ctx);
  markings.update(dt, ctx);
  cityLights.update(dt, ctx);
  transit.stationsNight?.(ctx.clock.night); // the station shelter lamps (src/transit.js)
  riverBridges.update(dt, ctx);
  culling.update(dt, ctx);
  buildings.close?.update(dt, camera, culling.api.tunables.bands['building-close'].far); // needs this frame's culling
  streets?.update(dt, camera); // and so does the street's
  forest.update(ctx.clock.seconds, ctx.clock.night, frame.triangles);
  treesLandscape.update(dt, ctx);
  streetFurniture.update(dt, ctx);
  parkedBikes.update(dt, ctx);
  birds.update(dt, ctx);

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
      (buildings.close ? `\n${buildings.close.stats()}` : '') + (streets ? `\n${streets.stats()}` : '') +
      (quality.note ? `\n${quality.note}` : '') + '\n' +
      `x ${p.x.toFixed(1)}  z ${p.z.toFixed(1)}  ${String(Math.floor(ctx.clock.hours)).padStart(2, '0')}:${String(Math.floor(ctx.clock.hours % 1 * 60)).padStart(2, '0')}` +
      Object.values(systems).map((s) => (s.stats ? `\n${s.stats()}` : '')).join('');
  }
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

document.getElementById('loading').hidden = true;
requestAnimationFrame(tick);

// For debugging and automated screenshots.
window.__sim = { lookMs, THREE, renderer, scene, camera, player, collision, buildings, close: buildings.close, streets, ground, surface, props, transit, frame, ctx, systems, quality, setQuality, ao, get clock() { return ctx.clock; }, get target() { return target; } };
