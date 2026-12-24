// Scene setup, the low-resolution render pass, the frame loop and the on-screen stats.
import * as THREE from 'three';
import { toWorld } from './frame.js';
import { loadBuildings } from './buildings.js';
import { setSurfaceQuality } from './building-surface.js';
import { bindLookSky, lookUniforms, setLookQuality, softSun, toneBlit } from './look.js';
import { createPicture } from './picture.js';
import { createWeather } from './weather.js';
import { growLook } from './look-grain.js';
import { bindGlassSky } from './building-glass.js';
import { setMaxTextureSize } from './atlas.js';
import { warmUp } from './warm-up.js';
import { loadProps } from './props.js';
import { loadCollision } from './collision.js';
import { createPlayer } from './player.js';
import { transitClock } from './transit.js';
import { startFirst, startRest } from './world-start.js';
import { setBreath } from './baked.js';
import { readBaked } from './world-pack.js';
import { createClock } from './clock.js';
import { createDayNight } from './daynight.js';
import { createAutoQuality, weakGraphics } from './auto-quality.js';
import { createCulling } from './culling.js';
import { createObstacles, KIND } from './obstacles.js';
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
//   traffic, people   share of the usual moving vehicles, and of people on foot and cyclists, that are simulated
//               and drawn (setShare in src/traffic-sim.js and src/people-sim.js). Buses, trains and double-parked
//               vans stay, and the stops keep their people. Parked cars and birds are not cut: 10,000 of 370,000
//               triangles and 0.1 ms, and 0.05 ms
//   shadowMap   sun / moon shadow map size, texels, over the same 260 m box (src/daynight.js)
//   shadowEvery   the shadow map is drawn again every so many frames (src/daynight.js), and at once when the camera
//               turns or jumps, the hour changes or the map is new. Not 3: at 30 frames a second the player's own
//               shadow then slips 20 cm off the feet (40 cm running) and back ten times a second; with 2 it is half that
//   ao          ambient occlusion (src/ambient-occlusion.js); ?ao=0 and ?ao=1 override it
//   bloom, air, finish   light spread round bright things; haze, sunbeams, mist and mirror images; grade and grain
//               (src/picture.js, src/look.js)
// Low draws the 420,000 px of the game before there were presets. See the measurements in the facade pass
// report: the detail tier costs triangles, not draw calls (2 more), and the pixel cap costs fill.
export const QUALITY = {
  low: { pixels: 420_000, samples: 4, detailFar: 90, closeFar: 25, streetFar: 25, traffic: 0.5, people: 0.5, shadowMap: 2048, shadowEvery: 2, ao: false, bloom: false, air: false, finish: false },
  medium: { pixels: 1_000_000, samples: 4, detailFar: 140, closeFar: 35, streetFar: 35, traffic: 0.7, people: 0.7, shadowMap: 2048, shadowEvery: 2, ao: false, bloom: true, air: false, finish: true },
  high: { pixels: 2_100_000, samples: 4, detailFar: 150, closeFar: 50, streetFar: 40, traffic: 1, people: 1, shadowMap: 4096, shadowEvery: 1, ao: true, bloom: true, air: true, finish: true, softSun: true },
  ultra: { pixels: Infinity, samples: 2, detailFar: 240, closeFar: 80, streetFar: 60, traffic: 1, people: 1, shadowMap: 4096, shadowEvery: 1, ao: true, bloom: true, air: true, finish: true, softSun: true },
};
const QUALITY_ORDER = ['low', 'medium', 'high', 'ultra'];
const QUALITY_KEY = 'KeyQ';
const QUALITY_STORAGE_KEY = 'busimulator.quality';
// While the player has not chosen a preset, and never in a fixed ?view, src/auto-quality.js finds the pixels and the
// preset that this computer holds at 60 pictures a second.

// --------------------------------------------------------------------------------------------

/** Stages of the start, read by tools/measure_load.cjs (performance marks 'load:<name>'). */
const mark = (name) => performance.mark(`load:${name}`);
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
/** high on a desktop-class device, medium on others and on graphics built into the processor, low on a software renderer. */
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
  return fine && !mobile && cores >= 4 && memory >= 4 && !weakGraphics(gpu) ? 'high' : 'medium';
}
const urlQuality = QUALITY[params.get('quality')] ? params.get('quality') : null;
const savedQuality = QUALITY[store.get()] ? store.get() : null;
const quality = {
  name: urlQuality ?? savedQuality ?? defaultQuality(),
  source: urlQuality ? 'url' : savedQuality ? 'saved' : 'auto',
  pixelOverride: Number(params.get('pixels')) > 0 ? Math.max(50_000, Number(params.get('pixels'))) : 0,
  note: '',             // last automatic change, for F3
  scale: 1,             // share of the pixels that the preset and the window allow (src/auto-quality.js)
  get preset() { return QUALITY[this.name]; },
  get pixels() { return this.pixelOverride || this.preset.pixels; },
};
// the automatic step down only runs when nobody chose: not with ?quality, a saved choice, ?pixels or ?view
const autoQuality = quality.source === 'auto' && !quality.pixelOverride && !params.get('view') ? createAutoQuality({ presets: QUALITY_ORDER, start: quality.name }) : null;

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
const picture = createPicture(renderer, params);

function resize() {
  const w = Math.max(1, window.innerWidth), h = Math.max(1, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, MAX_CANVAS_DPR));
  renderer.setSize(w, h, false);
  const bw = renderer.domElement.width, bh = renderer.domElement.height;
  const scale = Math.sqrt(Math.min(1, quality.pixels / (bw * bh)) * (quality.pixelOverride ? 1 : quality.scale)); // of a small window too
  const tw = Math.max(1, Math.floor(bw * scale)), th = Math.max(1, Math.floor(bh * scale));
  const shaded = ao.wanted(quality.preset), deep = shaded || picture.wantsDepth(quality.preset);
  target?.dispose();
  target = new THREE.WebGLRenderTarget(tw, th, {
    type: THREE.HalfFloatType, // linear colour without banding; converted to sRGB in the upscale pass
    samples: quality.preset.samples,
    depthBuffer: true,
    stencilBuffer: true,       // each ground pixel is shaded once (src/street-surface.js)
    resolveStencilBuffer: false,
    depthTexture: deep ? ao.depthTexture(tw, th) : null, // the multisampled depth is resolved into it
    resolveDepthBuffer: deep,
    minFilter: THREE.LinearFilter,
    magFilter: UPSCALE_SMOOTH ? THREE.LinearFilter : THREE.NearestFilter,
  });
  blitMaterial.map = target.texture;
  blitMaterial.needsUpdate = true;
  ao.attach(shaded ? target : null);
  picture.attach(target, quality.preset);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---- World -----------------------------------------------------------------------------------
// The start has two parts, both in src/world-start.js. The first loads what a player needs to stand and
// walk; then the picture starts. The second adds everything else a piece at a time between frames. A
// picture with a fixed camera or a frozen clock (?view, ?t) waits for all of it: always the finished one.
const whole = params.has('view') || params.has('t');
let loading = true;
const nextFrame = () => new Promise((ok) => requestAnimationFrame(() => setTimeout(ok)));
const pause = whole ? () => Promise.resolve() : nextFrame;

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
  surface: null, roadnet: null, signals: null, decks: null,
  get preset() { return quality.name; }, // low, medium, high or ultra, now
  obstacles: createObstacles(), // moving bodies, see src/obstacles.js
};
const viewProj = new THREE.Matrix4();
const pushTmp = { x: 0, z: 0, hit: -1 };
const dayNight = ctx.dayNight = createDayNight(ctx);
bindGlassSky(dayNight.sky.material.uniforms); // what the windows mirror
bindLookSky(dayNight.sky.material.uniforms); // what wet ground mirrors
const weather = ctx.weather = createWeather(ctx);
const props = loadProps();
props.catch(() => {}); // reported where it is awaited
const first = startFirst(ctx, { buildings: loadBuildings, collision: loadCollision, props: () => props, baked: () => readBaked('first') }, mark);
{ // the surfaces of the street, made by the graphics card: no files
  const grown = growLook(renderer);
  for (const k of ['lookGrain', 'lookMarks']) lookUniforms[k].value = grown[k];
}
const cooledDown = warmUp(renderer, camera, scene, target);
mark('shaders-asked');

await first;
const { buildings, ground, collision } = ctx;
mark('world-files');

if (params.get('view')) document.getElementById('hint')?.remove(); // fixed cameras: no key prompts in the picture
const player = ctx.player = createPlayer({ scene, camera, domElement: canvas, collision });
player.teleport(collision.spawn.x, collision.spawn.z, collision.spawn.yaw);
mark('player');
dayNight.adopt(ground.group, buildings.group, player.object);
const culling = await createCulling(ctx);
mark('culling');
/** What runs every frame. The second part of the start fills it in; until then a system is missing. */
const systems = { dayNight, culling };

/**
 * What a late system puts into the scene waits outside it until the system is whole and its shaders are
 * compiled (off the main thread where the browser can); then it joins, and is updated from the next frame on.
 */
const waiting = [];
async function join(name, system = null) {
  for (const o of waiting.splice(0)) {
    keepAmbientAlpha(o); // blended materials leave the target's alpha to the ambient occlusion
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(target); // the program depends on where it draws
    const ready = renderer.compileAsync(o, camera, scene);
    renderer.setRenderTarget(was);
    await ready;
    THREE.Scene.prototype.add.call(scene, o);
  }
  if (system) { systems[name] = system; applyQuality(); } // before its first update: it starts with the preset's numbers
  mark(name);
  await pause();
}

/** The second part of the start: see above. */
async function theRest() {
  for (let i = 0; i < 4; i++) await pause(); // a few frames first: the player walks before the work goes on
  if (!whole) { setBreath(nextFrame); scene.add = (...objects) => { waiting.push(...objects); return scene; }; }
  await readBaked('later');
  mark('later-files');
  for await (const [name, system] of startRest(ctx)) { await join(name, system); }
  await join('street-solids');
  setBreath(null);
  delete scene.add; // three.js's own again
  keepAmbientAlpha(scene);
  cooledDown();
  loading = false;
  mark('complete');
  if (params.has('bench')) startBench();
}

// The parts of a preset that live in other systems: the two building bands and the shadow map.
const keyLight = scene.getObjectByName('daynight-key');
const bandFromUrl = (kind) => new RegExp(`(^|,)${kind}:`).test(params.get('cullBands') ?? '');
const detailBandFromUrl = bandFromUrl('building-detail'), closeBandFromUrl = bandFromUrl('building-close'), streetBandFromUrl = bandFromUrl('street-close');
/**
 * The triangle budget (src/trees/forest.js). The trees take what the rest leaves of it; where even their least is too much
 * (Kenmore at rush hour) the finest detail of walls and streets is drawn a little less far, in steps of a twentieth.
 */
const REACH = { least: 0.6, step: 0.05, frames: 20, again: 25_000 }; // again: so much must be spare before it reaches out again
let reach = 1, reachIn = 0;
function setReach(r) {
  const q = quality.preset, bands = culling.api.tunables.bands;
  reach = r; reachIn = REACH.frames;
  if (!detailBandFromUrl) bands['building-detail'].far = q.detailFar * r;
  if (!closeBandFromUrl) bands['building-close'].far = q.closeFar * r;
  if (systems.streets && !streetBandFromUrl) bands['street-close'].far = q.streetFar * r;
}
function keepBudget() {
  if (--reachIn > 0 || !systems.forest) return;
  const spare = systems.forest.spare;
  if (spare < 0 && reach > REACH.least) setReach(Math.max(REACH.least, reach - REACH.step));
  else if (spare > REACH.again && reach < 1) setReach(Math.min(1, reach + REACH.step));
}
function applyQuality() {
  const q = quality.preset;
  setSurfaceQuality(quality.name);
  setLookQuality(quality.name);
  systems.forest?.setQuality(quality.name);
  systems.drift?.setQuality(quality.name);
  systems.traffic?.setShare?.(q.traffic); // (nobody vanishes or appears in view: the simulations see to it)
  systems.people?.setShare?.(q.people);
  if (keyLight) softSun(keyLight, q.softSun);
  setReach(1);
  if (keyLight && keyLight.shadow.mapSize.x !== q.shadowMap) {
    keyLight.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    keyLight.shadow.map?.dispose(); // three.js makes a new one at the new size
    keyLight.shadow.map = null;
  }
  dayNight.setShadowEvery(q.shadowEvery);
  if (target && target.samples !== q.samples) resize();
}
/** Switch preset. explicit: the player chose it (remembered, and no more automatic changes). */
function setQuality(name, explicit) {
  if (!QUALITY[name]) return;
  quality.name = name;
  if (explicit) { quality.source = 'chosen'; quality.scale = 1; store.set(name); }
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
// optional &eye= metres above the ground there and &pitch= degrees, negative looks down).
const groundHeight = (x, z) => player.groundAt?.(x, z) ?? 0; // eye heights are above the ground there
function applyFixedView() {
  if (view === 'top') {
    scene.fog = null; // the whole campus from 1 km up would be all haze
    const b = ground.bounds, cx = (b.minX + b.maxX) / 2, cz = (b.minZ + b.maxZ) / 2;
    const alt = Number(params.get('alt')) || 1500;
    camera.position.set(cx, alt, cz + alt * 0.45);
    camera.lookAt(cx, 0, cz);
  } else if (view === 'street') {
    placeCamera(Number(params.get('lng')), Number(params.get('lat')), Number(params.get('yaw')) || 0, Number(params.get('eye')) || 1.7, Number(params.get('pitch')) || 0);
  }
}
function placeCamera(lng, lat, yawDeg, eye, pitchDeg) {
  const [x, z] = toWorld(lng, lat), yaw = yawDeg * Math.PI / 180, pitch = pitchDeg * Math.PI / 180;
  camera.position.set(x, groundHeight(x, z) + eye, z);
  camera.lookAt(x - Math.sin(yaw) * Math.cos(pitch) * 10, camera.position.y + Math.sin(pitch) * 10, z - Math.cos(yaw) * Math.cos(pitch) * 10);
}

// ?bench=1: src/bench.js flies the camera and measures, once everything is there
let bench = null, flying = false;
async function startBench() {
  const { createBench } = await import('./bench.js');
  const chosen = `${quality.name}, ${Math.round(quality.scale * 100)} % of its pixels (${quality.source})`; // while it loaded
  if (quality.source === 'auto') quality.source = 'bench'; // nothing automatic meanwhile
  quality.scale = 1;
  document.getElementById('hint')?.remove();
  bench = createBench({
    renderer, frame, clock: ctx.clock, presets: QUALITY_ORDER, quality: () => quality.name, setQuality: (name) => setQuality(name, false), place: placeCamera, target: () => target, chosen,
  }, params.get('bench'));
}

// ---- Frame loop ------------------------------------------------------------------------------
let last = performance.now(), acc = 0, n = 0, best = Infinity, firstFrame = true;
function tick(now) {
  bench?.begin(performance.now());
  const dt = Math.min(0.1, (now - last) / 1000);
  acc += now - last; n++; best = Math.min(best, now - last); last = now;
  if (acc >= 500) {
    frame.ms = acc / n; frame.fps = 1000 / frame.ms;
    if (autoQuality && quality.source === 'auto' && !document.hidden && !flying && acc < 2000) autoStep(best); // longer: the page was in the background
    acc = 0; n = 0; best = Infinity;
  }

  ctx.clock.update(dt);
  player.update(dt);
  // keep the player out of cars, buses, trains, people and bikes (last frame's bodies)
  ctx.obstacles.pushOut(player.position.x, player.position.z, player.radius ?? 0.35, pushTmp, KIND.player, player.position.y);
  if (pushTmp.hit >= 0) player.displace(pushTmp.x - player.position.x, pushTmp.z - player.position.z);
  flying = bench?.camera(now) ?? false;
  if (view) applyFixedView();
  camera.updateMatrixWorld();
  ctx.frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (view || flying) ctx.focus.copy(camera.position).setY(0); else ctx.focus.copy(player.position);

  ctx.obstacles.swap();
  ctx.obstacles.addCircle(player.position.x, player.position.z, 0.35, 0, 0, KIND.player, player.position.y);
  systems.signals?.update(ctx.clock.seconds);
  ctx.transit?.update(ctx.clock.seconds, ctx);
  systems.traffic?.update(dt, ctx);
  systems.people?.update(dt, ctx);
  dayNight.update(dt, ctx);
  weather.update(dt, ctx);
  systems.markings?.update(dt, ctx);
  systems.cityLights?.update(dt, ctx);
  ctx.transit?.stationsNight?.(ctx.clock.night); // the station shelter lamps (src/transit.js)
  systems.riverBridges?.update(dt, ctx);
  culling.update(dt, ctx);
  buildings.close?.update(dt, camera, culling.api.tunables.bands['building-close'].far); // needs this frame's culling
  systems.streets?.update(dt, camera); // and so does the street's
  systems.forest?.update(ctx.clock.seconds, ctx.clock.night, frame.triangles); keepBudget();
  systems.drift?.update(dt, ctx);
  systems.treesLandscape?.update(dt, ctx);
  systems.streetFurniture?.update(dt, ctx);
  systems.parkedBikes?.update(dt, ctx);
  systems.birds?.update(dt, ctx);

  bench?.beforeDraw();
  renderer.info.reset();
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  // the 3D scene only, before the upscale pass, and always a whole frame: with the shadow map also when this one kept it
  const kept = dayNight.shadowKept;
  frame.calls = renderer.info.render.calls + (kept.now ? kept.calls : 0);
  frame.triangles = renderer.info.render.triangles + (kept.now ? kept.triangles : 0);
  picture.render(camera, scene.fog, ctx);
  if (!ao.render(camera, scene.fog)) {
    renderer.setRenderTarget(null);
    renderer.render(blitScene, blitCamera);
  }
  bench?.afterDraw();

  if (!statsEl.hidden) {
    const p = player.position;
    statsEl.textContent =
      `${frame.fps.toFixed(0)} fps  ${frame.ms.toFixed(1)} ms\n` +
      `${frame.calls} draw calls  ${frame.triangles.toLocaleString()} tris\n` +
      `quality ${quality.name} (${quality.source}${quality.pixelOverride ? ', ?pixels' : ''})  target ${target.width}x${target.height} (${(target.width * target.height).toLocaleString()} px) msaa ${target.samples}\n` +
      `detail tier ${(quality.preset.detailFar * reach).toFixed(0)} m: ${countDetail().toLocaleString()} tris  shadow map ${quality.preset.shadowMap}\n${ao.stats()}\n${picture.stats()}` +
      (buildings.close ? `\n${buildings.close.stats()}` : '') +
      (quality.note ? `\n${quality.note}` : '') + '\n' +
      `x ${p.x.toFixed(1)}  z ${p.z.toFixed(1)}  ${String(Math.floor(ctx.clock.hours)).padStart(2, '0')}:${String(Math.floor(ctx.clock.hours % 1 * 60)).padStart(2, '0')}` +
      Object.values(systems).map((s) => (s.stats ? `\n${s.stats()}` : '')).join('');
  }
  if (firstFrame) { firstFrame = false; mark('first-frame'); }
  requestAnimationFrame(tick);
}
/** Every half second, while nobody chose a preset. */
function autoStep(best) {
  const to = autoQuality.window({ ms: frame.ms, best, busy: loading || !!ctx.life?.empty });
  if (!to) return;
  quality.note = `auto: ${to.preset}, ${Math.round(to.scale * 100)} % of its pixels (${to.why})`;
  quality.scale = to.scale;
  if (to.preset !== quality.name) setQuality(to.preset, false); else resize();
}

// For debugging and automated screenshots. `loading` is true until startRest() is through and the streets are full.
window.__sim = { THREE, renderer, scene, camera, player, collision, buildings, get close() { return buildings.close; }, get streets() { return systems.streets; }, ground, get surface() { return ctx.surface; }, get props() { return ctx.props; }, get transit() { return ctx.transit; }, frame, ctx, systems, quality, setQuality, ao, picture, weather, get loading() { return loading || !!ctx.life?.empty; }, get clock() { return ctx.clock; }, get target() { return target; }, get bench() { return bench; } };

const rest = theRest();
if (whole) await rest;
document.getElementById('loading').hidden = true;
mark('ready');
last = performance.now();
requestAnimationFrame(tick);
