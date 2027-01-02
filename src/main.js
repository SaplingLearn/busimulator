// Scene setup, the low-resolution render pass, the frame loop and the on-screen stats.
import './file-names.js'; // first: what a file is called in the built game
import { gone as missing, playingNow } from './updated.js';
import * as THREE from 'three';
import { changeShaderLevel, levelOf, setShaderLevel } from './shader-level.js'; // before everything that makes a material
import { toWorld } from './frame.js';
import { loadBuildings } from './buildings.js';
import { surfaceUniforms } from './building-surface.js';
import { bindLookSky, lookUniforms, setLookQuality, softSun, toneBlit } from './look.js';
import { createPicture } from './picture.js';
import { createWeather } from './weather.js';
import { growLook, growLookSteps, growRelief, growReliefSteps } from './look-grain.js';
import { bindGlassSky, loadRooms } from './building-glass.js';
import { setMaxTextureSize } from './atlas.js';
import { warmSteps } from './warm-up.js';
import { loadProps } from './props.js';
import { personSteps } from './character.js';
import { loadCollision } from './collision.js';
import { createPlayer } from './player.js';
import { createCheat } from './cheat.js';
import { patientPrograms } from './patient-programs.js';
import { transitClock } from './transit.js';
import './turn.js';
import { startFirst, startRest } from './world-start.js';
import { breathe, inSteps, setBreath } from './baked.js';
import { TREE_DETAIL } from './trees/forest.js';
import { askTreePictures } from './trees/pictures.js';
import { createLoading, STAGES } from './loading.js';
import { createCloseLater } from './close-later.js';
import { createStow } from './stow.js';
import { bare, chosen, lastTime, least, livingPages, memory, pageId, reached, replaced, roomOf, ROOMS, startLow, watch } from './memory.js';
import { sweep } from './sweep.js';
import { createMenu } from './menu.js';
import { createHere } from './here.js';
import { createSoundSettings } from './sound-settings.js';
import { createCrashWatch } from './crash-watch.js';
import { countMe } from './count-me.js';
import { createBugForm } from './bug-form.js';
import { cameBack, comeBack, keptIndices, letGo, letGoPixels, letGoSteps, watchUploads } from './let-go.js';
import { createPassport } from './passport.js';
import { createPassportBook } from './passport-book.js';
import { createOverview } from './overview.js';
import { createPhotoMode } from './photo-mode.js';
import { createWalks } from './walks/index.js';
import { createTouch } from './touch.js';
import { createGamepad } from './gamepad.js';
import { createFirstSteps } from './first-steps.js';
import { createGestures, GESTURES } from './gestures.js';
import { createGestureRow } from './gesture-row.js';
import { eventsOf } from './happenings/all.js';
import { seasonNow } from './season-choice.js';
import { ERRANDS } from './errands/all.js';
import { ENCOUNTERS } from './encounters/all.js';
import { FIRSTS, createFirsts } from './passport-firsts.js';
import { DAYS, createToday } from './passport-today.js';
import { SECRETS, createSecrets } from './passport-secrets.js';
import { createRecords } from './passport-records.js';
import { createTrailRibbon } from './trail.js';
import { giftsOf } from './passport-gifts.js';
import { createWardrobe } from './wardrobe.js';
import { entry } from './together/where.js';
import { createPace } from './pace.js';
import { createSteady } from './steady.js';
import { standInForMultiDraw } from './multi-draw.js';
import { onBytes, readBaked } from './world-pack.js';
import { createClock } from './clock.js';
import { createFirstDraw, gently } from './first-draw.js';
import { sendPieces } from './send-pieces.js';
import { chipOf, graphicsNote, oneLower, startQuality } from './default-quality.js';
import { askShadows, createDayNight } from './daynight.js';
import { createSunCells } from './sun-cells.js';
import { setLean } from './lean.js';
import { createCulling } from './culling.js';
import { createObstacles, KIND } from './obstacles.js';
import { createInteriors } from './interiors.js';
import { createAmbientOcclusion, keepAmbientAlpha } from './ambient-occlusion.js';

// ---- Tunables ------------------------------------------------------------------------------
// The 3D scene is drawn into an offscreen target with at most `pixels` pixels (the preset's), then
// stretched to the canvas. ?pixels=2000000 overrides the preset's cap for one page load (used for
// close-up screenshots of facade detail).
const UPSCALE_SMOOTH = true;   // true: bilinear upscale, false: hard pixels
const MAX_CANVAS_DPR = 2;
// The lens, from the top of the picture to its foot, in degrees. Held upright a phone would show 30 of them from side to side: then it opens further.
const FOV = 60, UPRIGHT = { below: 0.8, fov: 72 }; // below: width to height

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
//   budget      triangles of a whole frame that the trees and the finest detail are fitted into (SHARE in src/trees/forest.js; none: its own)
//   reach       the finest detail keeps at least this share of its distances (none: REACH.least)
//   lean        how far small things, finer bodies and shadows go where the picture is smaller (src/lean.js; none: as far as ever)
//   shadowHalf  half the side of the square round the player that has shadows, m (none: 130)
//   shadowStill the shadows of what stands still are kept from frame to frame (STILL in src/daynight.js; ?still=0 without)
//   shadowMap   sun / moon shadow map size, texels, over that square (src/daynight.js)
//   shadowEvery   the shadow map is drawn again every so many frames (src/daynight.js), and at once when the camera
//               turns or jumps, the hour changes or the map is new. Not 3: at 30 frames a second the player's own
//               shadow then slips 20 cm off the feet (40 cm running) and back ten times a second; with 2 it is half that
//   ao          ambient occlusion (src/ambient-occlusion.js), 1 the cheap form, 2 all of it; ?ao=0 and ?ao=1 override it
//   softSun     edges of the sun's shadows (src/look.js): 0 plain, 1 soft the cheap way, 2 soft
//   bloom, air, finish, lens   light spread round bright things; 1 haze and mist, 2 also sunbeams, light round lamps and
//               mirror images; grade and grain; the very near and the very far a little soft (src/picture.js, src/look.js)
// Low draws the 420,000 px of the game before there were presets. See the measurements in the facade pass
// report: the detail tier costs triangles, not draw calls (2 more), and the pixel cap costs fill.
export const QUALITY = {
  low: { pixels: 420_000, samples: 4, budget: 180_000, reach: 0.7, detailFar: 65, closeFar: 20, streetFar: 18, lean: { small: 0.45, near: 0.45, cast: 45, shadowView: 160, castFar: 220, smallCast: false, hideRange: 1500, loose: 0.5 }, shadowHalf: 90, shadowStill: true, traffic: 0.5, people: 0.5, shadowMap: 1280, shadowEvery: 2, ao: 0, bloom: false, air: 0, finish: false, softSun: 0 },
  medium: { pixels: 1_000_000, samples: 4, budget: 300_000, detailFar: 105, closeFar: 35, streetFar: 30, lean: { small: 0.7, near: 0.7, cast: 80, shadowView: 260, castFar: 350, smallCast: false, hideRange: 1500, loose: 0.35 }, shadowHalf: 130, shadowStill: true, traffic: 0.7, people: 0.7, shadowMap: 2048, shadowEvery: 2, ao: 1, bloom: true, air: 1, finish: true, softSun: 1 },
  high: { pixels: 2_100_000, samples: 4, detailFar: 150, closeFar: 50, streetFar: 40, traffic: 1, people: 1, shadowMap: 4096, shadowEvery: 1, ao: 2, bloom: true, air: 2, finish: true, softSun: 2 },
  ultra: { pixels: Infinity, samples: 2, detailFar: 240, closeFar: 80, streetFar: 60, traffic: 1, people: 1, shadowMap: 4096, shadowEvery: 1, ao: 2, bloom: true, air: 2, finish: true, softSun: 2, lens: true },
};
const QUALITY_ORDER = ['low', 'medium', 'high', 'ultra'];
const QUALITY_KEY = 'KeyQ';
const QUALITY_STORAGE_KEY = 'busimulator.quality', QUALITY_LOWERED_KEY = 'busimulator.quality.lowered', QUALITY_CHIP_KEY = 'busimulator.quality.chip'; // the second: after a lost context; the third: what drew when the player chose
// Automatic step down (only while the player has not chosen a preset, and never in a fixed ?view):
// one preset lower when the average frame time stays above AUTO_MS for AUTO_WINDOWS half-second
// windows in a row. Nothing counts before the player is in, nor the first AUTO_SETTLE windows after that or a change.
const LEAST_PIXELS = 230_000; // src/steady.js takes away no more than leaves so many
const AUTO_MS = 25, VERY_SLOW = 45, AUTO_WINDOWS = 6, AUTO_SETTLE = 4;

// --------------------------------------------------------------------------------------------

/** Stages of the start, read by tools/measure_load.cjs (performance marks 'load:<name>'). */
const mark = (name) => performance.mark(`load:${name}`);
mark('script');
const canvas = document.getElementById('view');
const statsEl = document.getElementById('stats');
const params = new URLSearchParams(location.search);
if (params.has('film')) for (const [k, v] of [['seed', '1'], ['steady', '0'], ['fps', '0'], ['quality', matchMedia('(pointer: coarse)').matches ? 'medium' : 'ultra']]) if (!params.has(k)) params.set(k, v); // clips are drawn picture by picture (src/film.js): always the same, and nothing left out to save time
const EVENTS = eventsOf(seasonNow(params)); // what is closed in this season never opens
// The screen that is up until everything is there (src/loading.js). First of all: it counts what is fetched, and its
// listener for keys comes before everybody else's. A picture, a measurement or a debug view needs no click.
const unasked = ['view', 't', 'bench', 'debug', 'film'].some((k) => params.has(k));
const crash = createCrashWatch({ on: !unasked }); // what goes wrong, and when it stands: says so to our own server by itself (docs/crash-reports.md)
const menu = unasked ? null : createMenu(params);
const soundSettings = unasked ? null : createSoundSettings();
const menuMusic = soundSettings && import('./menu-music.js').then(({ createMenuMusic }) => createMenuMusic({ settings: soundSettings })).catch(() => null); // from the menu on
const screen = createLoading({
  canvas, auto: unasked,
  ahead: ['models/planting-far.bin', 'data/lit-windows.bin'], // the biggest of what is needed and asked for late
});
const stage = (name) => { mark(name); screen.done(name); crash.stage(name); if (small) { const i = STAGES.findIndex(([n]) => n === name); if (i >= 0) reached(store, STAGES[i + 1]?.[2] ?? 'The menu'); } };
onBytes(screen.bytes);

watchUploads();
await screen.breath(); // the page's own first picture
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.info.autoReset = false;
standInForMultiDraw(renderer);
const patient = patientPrograms(renderer.getContext()); // before the first shader: Firefox cannot say whether one is ready
setMaxTextureSize(renderer.capabilities.maxTextureSize);
renderer.debug.checkShaderErrors = import.meta.env.DEV; // reading a program's log waits for the driver

// ---- Quality ---------------------------------------------------------------------------------
const store = {
  get(key = QUALITY_STORAGE_KEY) { try { return globalThis.localStorage?.getItem(key) ?? null; } catch { return null; } },
  set(v, key = QUALITY_STORAGE_KEY) { try { globalThis.localStorage?.setItem(key, v); } catch { /* private window, blocked storage */ } },
};
function gpuName() {
  try {
    const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
  } catch { return ''; }
}
const urlQuality = QUALITY[params.get('quality')] ? params.get('quality') : null;
// how much memory this may take (src/memory.js): less on a phone, and less again where the browser has ended the page before. ?memory=full, short, least: try one anywhere
const device = { system: navigator.userAgent ?? '', touches: navigator.maxTouchPoints ?? 0, memory: navigator.deviceMemory, died: 0 }, small = (!unasked || params.has('film')) && roomOf(device) !== 'full', own = pageId(), before = small ? lastTime(store, { living: await livingPages(undefined, replaced(own)) }) : null;
if (small) device.died = before.died;
memory.room = ROOMS.includes(params.get('memory')) ? params.get('memory') : small ? roomOf(device) : 'full';
const frugal = small && startLow(device);
if (small) { watch(store, own); if (before.again) window.__trouble?.show('Your browser closed the game last time, most likely because memory ran out' + (before.step ? ` (it had come as far as "${before.step}")` : '') + '. It starts lighter now' + (bare() ? ', without some details and without the insides of buildings' : '') + '. Closing other tabs and apps helps too.', true); }
const gpu = gpuName(), begin = startQuality({
  saved: QUALITY[store.get()] && !frugal ? store.get() : null, savedChip: store.get(QUALITY_CHIP_KEY),
  gpu, fine: globalThis.matchMedia?.('(pointer: fine)').matches ?? true, mobile: /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent ?? ''),
  cores: navigator.hardwareConcurrency ?? 4, memory: navigator.deviceMemory ?? 8, lowered: frugal ? 'low' : store.get(QUALITY_LOWERED_KEY),
});
const quality = {
  name: urlQuality ?? begin.name,
  source: urlQuality ? 'url' : begin.source,
  graphics: graphicsNote({ gpu, system: navigator.userAgent ?? '', left: urlQuality ? null : begin.left }), // for the settings page
  pixelOverride: Number(params.get('pixels')) > 0 ? Math.max(50_000, Number(params.get('pixels'))) : 0,
  note: '',             // last automatic change, for F3
  slow: 0, settle: AUTO_SETTLE,
  get preset() { return QUALITY[this.name]; },
  get pixels() { return this.pixelOverride || this.preset.pixels; },
};
crash.know({ gpu, chip: chipOf(gpu) });
setShaderLevel(levelOf(quality.name)); // before the first shader is asked for
// Less is drawn while pictures come unevenly (src/steady.js), whatever the preset: ?steady=0 leaves that out.
const STEADY_KEY = `busimulator.steady.${chipOf(gpu)}.`; // + preset: where src/steady.js ended last time
const steady = Number(params.get('fps') ?? 60) > 0 && !params.has('bench') && params.get('steady') !== '0'
  ? createSteady({ most: Number(params.get('fps') ?? 60), halve: () => quality.source !== 'auto' || quality.name === 'low', from: (() => { try { return JSON.parse(store.get(STEADY_KEY + quality.name)); } catch { return null; } })() }) : null;
// the automatic step down only runs when nobody chose: not with ?quality, a saved choice, ?pixels or ?view
const autoQuality = quality.source === 'auto' && !quality.pixelOverride && !params.get('view') && !params.get('inside');
// the graphics driver gave up (play.html says so to the player): the next start is easier on it, unless the player chose a preset
canvas.addEventListener('webglcontextlost', () => { crash.graphics(); if (quality.source === 'auto') store.set(oneLower(quality.name), QUALITY_LOWERED_KEY); });

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.3, 6000);


// ---- Offscreen low-res target + upscale pass -------------------------------------------------
let target = null;
const blitScene = new THREE.Scene();
const blitCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const blitMaterial = new THREE.MeshBasicMaterial({ toneMapped: false, depthTest: false, depthWrite: false, fog: false });
toneBlit(blitMaterial);
blitScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), blitMaterial));
const ao = createAmbientOcclusion(renderer, params); // draws the upscale itself while it is on
const picture = createPicture(renderer, params);

let shot = null; // { width, height } while the photo mode takes a picture (src/photo-mode.js): the world is drawn in exactly that size then, whatever the window's is
function resize() {
  const w = shot?.width ?? Math.max(1, window.innerWidth), h = shot?.height ?? Math.max(1, window.innerHeight);
  renderer.setPixelRatio(shot ? 1 : Math.min(window.devicePixelRatio || 1, MAX_CANVAS_DPR));
  renderer.setSize(w, h, false);
  const bw = renderer.domElement.width, bh = renderer.domElement.height;
  const all = Math.min(quality.pixels, bw * bh), scale = shot ? 1 : Math.sqrt(Math.min(all, Math.max(all * (steady?.share ?? 1), LEAST_PIXELS)) / (bw * bh));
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
  ao.attach(shaded ? target : null, quality.preset);
  picture.attach(target, quality.preset);
  camera.aspect = w / h; camera.userData.lens = usualFov(); if (!shot) camera.fov = camera.userData.lens; // (userData.lens: what src/player.js goes back to)
  camera.updateProjectionMatrix();
}
function usualFov() { return window.innerWidth / Math.max(1, window.innerHeight) < UPRIGHT.below ? UPRIGHT.fov : FOV; }
window.addEventListener('resize', resize);
resize();

// ---- World -----------------------------------------------------------------------------------
// The start has two parts, both in src/world-start.js: what a player needs to stand and walk, and everything
// else, a system at a time. Nothing is drawn before both are through. Then a few pictures are drawn behind the
// loading screen (settle() below), and the player comes in. A picture with a fixed camera or a frozen clock (?view, ?t)
// does without those: whoever takes it waits for what he needs.
const whole = params.has('view') || params.has('t');
let loading = true, playing = false;
const SWEEP = 1200, SWEEP_ON = [2500, 10_000]; // ms between two: while the world is put up; afterwards, behind the menu and in the game (insides of houses are made and thrown away)
if (memory.room !== 'full') setInterval(() => { if (!loading && !document.hidden) sweep(playing ? SWEEP_ON[1] : SWEEP_ON[0]); }, SWEEP_ON[0]);
setBreath(memory.room === 'full' ? screen.breath : () => { if (loading) sweep(SWEEP); return screen.breath(); }, screen.asked); // long work lets the loading screen be drawn; a phone is swept meanwhile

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
  pictures: Infinity, // how many have been drawn behind the loading screen, while there are any: what a system does only once need not all be in the first (settle())
  get preset() { return quality.name; }, // low, medium, high or ultra, now
  obstacles: createObstacles(), // moving bodies, see src/obstacles.js
};
const viewProj = new THREE.Matrix4();
const pushTmp = { x: 0, z: 0, hit: -1 };
const dayNight = ctx.dayNight = createDayNight(ctx), sunCells = createSunCells(renderer);
bindGlassSky(dayNight.sky.material.uniforms); // what the windows mirror
bindLookSky(dayNight.sky.material.uniforms); // what wet ground mirrors
const weather = ctx.weather = createWeather(ctx);
// what comes over the line is asked for first; from here on the page is drawn between two pieces of work
const props = loadProps();
props.catch(() => {}); // reported where it is awaited
let later = memory.room === 'full' ? readBaked('later') : null; // (a phone: when the first is through) asked for at once: nobody walks before all of it is there, and it takes a worker a second to unpack
ctx.closeNow = unasked && !least(); // the finest parts of walls and street, 14 MB: who plays does not wait for them (src/close-later.js)
const first = startFirst(ctx, { buildings: () => loadBuildings(undefined, { closeLate: !unasked || least() }), collision: loadCollision, props: () => props, baked: () => readBaked('first') }, mark);
first.catch(() => {}); // (so is this)
await breathe();
let relief = null, growing = false; // (the skin of the street close up, 22 MB: only for who sees it)
const seesRelief = () => quality.name !== 'low' && quality.name !== 'medium';
function needRelief() { if (!relief && !growing && seesRelief()) lookUniforms.lookRelief.value = relief = growRelief(renderer); }
function growGrain() { const grown = growLook(renderer); for (const k of ['lookGrain', 'lookMarks']) lookUniforms[k].value = grown[k]; }
function growSurfaces() { growGrain(); needRelief(); } // the surfaces of the street, made by the graphics card: no files
// Where the browser can say when a shader is ready (not Firefox) the page does not stop for these either: half a second on a first visit
const beside = patient || whole ? undefined : gently(renderer);
async function growBeside() {
  growing = true;
  const grown = await beside(growLookSteps(renderer));
  for (const k of ['lookGrain', 'lookMarks']) lookUniforms[k].value = grown[k];
  if (seesRelief()) lookUniforms.lookRelief.value = relief = await beside(growReliefSteps(renderer));
  growing = false; needRelief(); // (chosen meanwhile)
  await beside(dayNight.clouds.ahead(renderer));
}
const grown = beside ? growBeside() : null; if (!beside) { growGrain(); await breathe(); needRelief(); }
await breathe();
let gone = false; // the arrays of the fixed world (src/let-go.js, src/stow.js)
canvas.addEventListener('webglcontextrestored', () => { if (gone) { if (!comeBack(ctx.player)) document.getElementById('lost').dataset.stay = ''; return; } relief = null; growSurfaces(); dayNight.clouds.again(); systems.forest?.again(); }); // what is drawn only once was on the card alone, and is gone with it
ctx.treePictures = askTreePictures(renderer, TREE_DETAIL[quality.name].picture, beside); // before the many: src/trees/pictures.js
await breathe();
const cooledDown = await inSteps(warmSteps(renderer, camera, scene, target));
const firstDraw = whole ? null : createFirstDraw(renderer, target, { patient }); // src/first-draw.js: every shader once, before the player is in. From here on it hears what is asked for
await breathe();
picture.ask(); await breathe();
ao.ask(); renderer.setRenderTarget(null); renderer.compile(blitScene, blitCamera); // (the copy onto the screen: a scene of its own)
renderer.setRenderTarget(null);
mark('shaders-asked');

await first;
later ??= readBaked('later');
const { buildings, ground, collision } = ctx;
stage('world-files');

if (params.get('view')) document.getElementById('hint')?.remove(); // fixed cameras: no key prompts in the picture
for (const lod of [0, 1]) { await inSteps(personSteps(lod)); await screen.breath(); } // (kept: the player's body is made of them)
const player = ctx.player = createPlayer({ scene, camera, domElement: canvas, collision });
createCheat({ player });
player.cameraWay.bodies = ctx.obstacles;
player.setBodies((x, z, r) => ctx.obstacles.blocked(x, z, r, KIND.player, player.position.y) >= 0); // (no parked bike is rolled out into a car)
player.teleport(collision.spawn.x, collision.spawn.z, collision.spawn.yaw);
/** What the menu's "Progress" opens; returns what is open: { isOpen }. */
function openProgress() { book.open(); return book; }
// what the player collects on the campus, and the book that shows it (B). A picture with a fixed camera has neither and keeps nothing.
const passport = ctx.passport = createPassport({ clock: { get day() { return ctx.clock.day; }, get hours() { return ctx.photo?.hours ?? ctx.clock.hours; } }, events: EVENTS, storage: unasked ? null : undefined,
  known: { gift: giftsOf(EVENTS).map((g) => g.key), errand: ERRANDS.map((e) => e.id), encounter: ENCOUNTERS.map((e) => e.id), first: FIRSTS.map((f) => f.id), secret: SECRETS.map((s) => s.id), day: DAYS.map((d) => d.id) } });
// what comes of it: things to wear, a bell and a colour for the bike, and flying for who has been everywhere
const wardrobe = ctx.wardrobe = createWardrobe({ passport, storage: unasked ? null : undefined });
player.setDress(wardrobe.dress); player.setBikeTaken(wardrobe.bike);
wardrobe.on(() => { player.setDress(); player.setBikeTaken(wardrobe.bike); });
if (wardrobe.flying) player.canFly = true;
passport.on((w) => { if (w?.kind === 'district' && wardrobe.flying) player.canFly = true; });
const trail = createTrailRibbon(ctx, wardrobe); scene.add(trail.object);
mark('player');
await breathe();
dayNight.adopt(ground.group, buildings.group, player.object);
const culling = await createCulling(ctx);
const stow = memory.room !== 'full' && !whole ? createStow({ renderer, culling: culling.api, late: () => dayNight.stillAgain() }) : null; // phones: what is only seen close by is on the graphics card only close by
stage('culling');
await breathe();
/** What runs every frame. The second part of the start fills it in; until then a system is missing. */
const systems = { dayNight, culling };
const firsts = createFirsts({ passport, systems }), secrets = createSecrets({ passport, systems }), records = createRecords({ clock: ctx.clock, systems, storage: unasked ? null : undefined });
ctx.records = records; // (the arena counts its shots itself: src/arena/shoot-view.js)
const today = createToday({ passport, clock: ctx.clock, systems, storage: unasked ? null : undefined });
passport.on((w) => { if (w === null) records.clear(); });
const book = unasked ? null : createPassportBook({ passport, wardrobe, records, today, secrets: SECRETS, player, clock: ctx.clock, errands: ERRANDS, encounters: ENCOUNTERS, firsts: FIRSTS, ready: () => playing && !overview?.isOpen && !photo?.isOpen });
// the view from above, where places can be clicked (M). Nothing of it is there before it is opened, but its button
const overview = unasked ? null : createOverview({ ctx, systems, passport, events: EVENTS, errands: ERRANDS, ready: () => playing && !book?.isOpen && !photo?.isOpen });
// pictures (T): shut it is one check for null in tick(). It asks for the size of a shot by itself
const photo = ctx.photo = unasked ? null : createPhotoMode({ ctx, systems, passport, ready: () => playing && !changing && !book.isOpen && !overview.isOpen, usual: usualFov, size: (s) => { shot = s; resize(); }, settled: () => { quality.slow = 0; quality.settle = AUTO_SETTLE; } });
const menuScreen = document.getElementById('loading');
let doing = ''; // (before he opened the menu)
crash.ask(() => { // once a second: where he is and what he does, for a report (docs/crash-reports.md)
  const p = player.position, c = player.car, I = systems.interiors?.inside, h = ctx.clock.hours, n = ctx.clock.night, q = (v) => Math.round(v * 10) / 10;
  const mode = photo?.isOpen ? 'taking pictures' : overview?.isOpen ? 'view from above' : book?.isOpen ? 'in the passport' : !menuScreen.hidden ? 'in the menu' : c ? (c.aloft ? 'flying a car' : 'in a car') : systems.ride?.on ? 'on the trolley' : systems.boat?.on ? 'in a boat' : player.flying ? 'flying' : player.riding ? 'on a bike' : 'on foot';
  if (mode !== 'in the menu') doing = mode;
  return { playing, mode, place: I ? `inside ${I.ref}` : 'outdoors', car: c?.model?.name, quality: quality.name, fps: q(frame.fps), x: Math.round(p.x), z: Math.round(p.z), hour: q(h), night: n <= 0 ? 'day' : n >= 1 ? 'night' : 'dusk or dawn', drawn: target ? `${target.width}x${target.height}` : undefined };
});
if (!unasked) { createBugForm({ crash, mode: () => doing }); countMe({ crash, what: () => ({ playing, chip: chipOf(gpu), quality: quality.name }) }); }
// played with fingers: a stick, a view to drag, buttons for what the hints offer
const touch = unasked ? null : createTouch({ player, canvas, shut: () => !playing || !menuScreen.hidden || overview.isOpen || book.isOpen || photo.isOpen });
if (!unasked) overview.addWalks(systems.walks = createWalks({ ctx, systems, overview, shut: () => !playing || !menuScreen.hidden || overview.isOpen || overview.flight > 0 || book.isOpen || photo.isOpen })); // walks with a name, chosen in the view from above
const steps = unasked ? null : createFirstSteps({ ctx, systems, today, touch, shut: () => !menuScreen.hidden || overview.isOpen || book.isOpen || photo.isOpen }); // one line at a time for who is new
if (!unasked) systems.gestures = createGestures(ctx, { systems, ready: () => playing && menuScreen.hidden && !overview.isOpen && !book.isOpen && !photo.isOpen, up: () => book.isOpen, row: createGestureRow({ list: GESTURES, side: touch.side, fingers: () => touch.on }) }); // keys 1 to 6 and G: wave, clap, cheer, point, phone, sit
const pad = unasked ? null : createGamepad({ player, touch, above: overview, gestures: () => systems.gestures, where: () => (!playing || !menuScreen.hidden || book.isOpen ? 'page' : overview.isOpen ? 'map' : photo.isOpen ? 'photo' : '') }); // nothing is asked before one is there

/**
 * What a late system puts into the scene waits outside it until the system is whole; its shaders are asked for (the
 * driver makes them beside the work that goes on here), then it joins.
 */
const waiting = [];
function askShaders(o) {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(target); // the program depends on where it draws
  for (const p of [renderer.compileAsync(o, camera, scene), askShadows(renderer, o, camera, scene)]) p.catch(() => {}); // (when they are ready: src/first-draw.js)
  renderer.setRenderTarget(was);
  firstDraw?.(); // beside the work here
}
for (const o of [player.object, ground.group, buildings.group]) { await breathe(); askShaders(o); }
async function join(name, system = null) {
  for (const o of waiting.splice(0)) {
    await breathe();
    keepAmbientAlpha(o); // blended materials leave the target's alpha to the ambient occlusion
    askShaders(o);
    THREE.Scene.prototype.add.call(scene, o);
  }
  if (system) { systems[name] = system; applyQuality(); } // before its first update: it starts with the preset's numbers
  stage(name);
  if (stow && name === 'beyond') surveyed = await systems.riverBridges?.survey?.(ctx, () => screen.breath()); // (at once: the houses need not be kept for it then)
  if (stow) { await stow.ready; if (stow.take(scene, surveyed ? undefined : readLater)) gone = true; await stow.calm(); sweep(); } // (a graphics context that is lost from now on: the page starts anew)
  await screen.breath();
}
let surveyed = false;
/** What the far bank's survey reads once more (src/streets/skyline.js). */
const readLater = (b) => b === ctx.beyond?.town || b.name === 'citylights-windows' || (buildings.group.children.includes(b) && !buildings.detail.includes(b));

let inside = null; // the promise of the nearest one
/** The insides of the buildings (docs/plan-interiors.md). Once. */
function startInteriors() {
  if (systems.interiors) return;
  systems.interiors = createInteriors(ctx, () => target, () => systems.happenings?.say, () => !playing || !!overview?.isOpen || !!book?.isOpen || !!photo?.isOpen);
  systems.encounters?.meet(systems.interiors);
  if (!whole) inside = systems.interiors.prepare(60);
}
/** A phone holds the most just before the world is let go: there its rooms and their worker come after that. */
const roomsLater = memory.room !== 'full' && !whole && !params.has('inside');
/** The second part of the start: see above. */
async function theRest() {
  const rooms = loadRooms(); // the furniture behind the windows
  scene.add = (...objects) => { waiting.push(...objects); return scene; };
  await later;
  stage('later-files');
  for await (const [name, system] of startRest(ctx)) {
    await join(name, system);
    if (name === 'encounters' && !params.has('inside') && !roomsLater) startInteriors(); // the nearest inside is made in its worker beside the rest
    if (name === 'streets') fine?.ask(); // all that is needed has come, or is on its way
  }
  await join('street-solids');
  delete scene.add; // three.js's own again
  keepAmbientAlpha(scene);
  askShaders(scene); // whatever has changed since it joined
  await rooms; await grown;
  await firstDraw?.(screen.part);
  stage('shaders');
}

/**
 * Pictures behind the loading screen, until nothing new comes: once round, so that everything has been drawn (and
 * sent to the graphics card) before the player looks there; then until the streets are full and the close tiers near him
 * are in. most: s that this may take; the worker of traffic and people has its own limit (src/life.js).
 */
const SETTLE = { turns: 6, still: 3, most: 20 }; // (the player waits already: no more turns than the lens needs, and one still picture)
/**
 * The first picture of everything would send 300 MB to the graphics card at once, a second in which nothing answers. So
 * the big meshes stay out of the pictures behind the loading screen until it is their turn, some MB at each picture. Such a
 * picture is only there to send them: it has nothing in it but them, also those the lens does not see (or they would all come
 * at once when it turns), is small (`sending`) and gets no film, haze or bloom. Whole ones come after the last.
 */
const SEND = { first: 12e6, least: 6e6, most: 80e6, quick: 30, slow: 80, asked: patient ? 220 : 60, mesh: 2e5, idle: 30 }, NOWHERE = 1 << 30; // bytes at a time (more after a picture that took less than `quick` ms, less after one over `slow`); asked: ms for a picture once Play is pressed (Firefox waits for the graphics after each, so there few and large ones); what a mesh counts for besides its own; a layer that no camera sees; idle: pictures that wait for the graphics at most
let sending = false;
function holdBack() {
  const queue = [], all = [];
  scene.traverse((o) => {
    if (!o.isMesh || o.layers.mask !== 1) return;
    let bytes = o.geometry.index?.array?.byteLength ?? 0;
    for (const a of Object.values(o.geometry.attributes)) bytes += (a.array ?? a.data?.array)?.byteLength ?? 0;
    queue.push([o, bytes + SEND.mesh]); o.layers.mask = NOWHERE; // (the first picture of a small one takes time too: its shader's places are looked up)
  });
  const pictures = new Set(), look = (v) => { if (v?.isTexture && v.image && !v.isRenderTargetTexture) pictures.add(v); };
  scene.traverse((o) => { for (const m of [o.material ?? []].flat()) { for (const v of Object.values(m)) look(v); for (const u of Object.values(m.uniforms ?? {})) look(u?.value); } });
  let piece = SEND.first, before = 0, shown = []; // shown: what the last picture has sent
  const pieces = patient ? null : sendPieces(renderer.getContext()); // (not in Firefox: as it was measured there)
  // Chrome hands what is sent to its graphics process through memory that the two share. Is that process still at the last lot, or at new shaders, the
  // next one stands still until there is room (a third of a second here): so nothing more goes out before a fence is through. (Firefox: through())
  const gl = renderer.getContext(); let fence = null, idle = 0;
  const busy = () => {
    if (!fence || gl.isContextLost()) return false;
    if (gl.getSyncParameter(fence, gl.SYNC_STATUS) !== gl.SIGNALED && ++idle < SEND.idle) return true;
    gl.deleteSync(fence); fence = null; idle = 0; return false;
  };
  /** The picture with the last lot has been drawn. */
  const sent = () => { if (!patient && !fence && !gl.isContextLost()) { fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); } };
  const next = () => {
    for (const [o, culled] of shown) { o.layers.mask = NOWHERE; o.frustumCulled = culled; }
    shown = [];
    if (busy()) return true;
    const now = performance.now(), took = now - before; before = now;
    if (screen.asked()) piece = Math.min(SEND.most * 2, Math.max(SEND.first * 2, piece * Math.min(3, Math.max(0.5, SEND.asked / took))));
    else piece = took < SEND.quick ? Math.min(SEND.most, piece * 1.6) : took > SEND.slow ? Math.max(SEND.least, piece / 2) : piece; // as much as this computer takes at once
    let sum = pieces?.send(piece) ?? 0;
    for (const t of pictures) { if (sum >= piece) break; pictures.delete(t); renderer.initTexture(t); const { width = 1, height = 1, depth = 1 } = t.image; sum += width * height * (depth || 1) * 4; }
    while (queue.length && sum < piece) { const [o, bytes] = queue.shift(); shown.push([o, o.frustumCulled]); all.push(o); o.layers.mask = 1; o.frustumCulled = false; sum += bytes; }
    sending = queue.length + pictures.size + shown.length + (pieces?.waiting ?? 0) > 0;
    if (!sending) pieces?.stop();
    if (!sending) for (const o of all) o.layers.mask = 1;
    return sending;
  };
  return { next, sent };
}
const patience = (s) => new Promise((ok) => { setTimeout(ok, s * 1000); });
let turn = 0, drawn = null;
const nextPicture = () => new Promise((ok) => { drawn = ok; });
// Firefox draws in a process of its own: the page is through with a picture long before that, sends ever more, and then stands still until all of it is
// done. So the pictures behind the loading screen wait for it, and holdBack() sees how long one really took.
let held = false;
async function through() { if (!patient) return; held = true; await patient.through(); held = false; }
async function settle() {
  ctx.pictures = 0; ctx.settling = true; // what comes near him is set up one after the other (src/happenings/index.js), the close tiers too: not all of it in the first picture
  const tiers = [buildings.close, systems.streets?.tier].filter(Boolean), usual = tiers.map((t) => [t.tune.budgetMs, t.tune.budgetQuads]);
  const unpack = (ms) => { for (const t of tiers) t.tune.budgetMs = t.tune.rushMs = ms; };
  for (const t of tiers) { t.last.setFromMatrixPosition(camera.matrixWorld); t.tune.budgetQuads = 40_000; }
  unpack(10); // (rushMs: he has come from nowhere, a jump, and all that is near would be unpacked in the very first picture)
  const picture = async () => { firstDraw(); await nextPicture(); await through(); }; // (shaders that only now came up are drawn with beside the pictures)
  do { await picture(); lots.sent(); } while (lots.next()); // (the first lot is in the scene since before the first picture)
  askShaders(scene); await firstDraw(true); // no shader is new in the first whole picture: it would wait for all of that picture in the middle of it
  dayNight.stillAgain(); mark('sent');
  const wide = 2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * camera.aspect), turns = screen.asked() ? Math.min(SETTLE.turns, Math.max(3, Math.ceil((2 * Math.PI) / (wide * 0.95)))) : SETTLE.turns;
  for (let i = 1; i < turns; i++) { turn = (i * 2 * Math.PI) / turns; await picture(); }
  turn = 0; mark('looked-round'); unpack(20); // (only they are missing now)
  const end = performance.now() + SETTLE.most * 1000, coming = () => (buildings.close?.numbers.waiting ?? 0) + (systems.streets?.tier?.numbers.waiting ?? 0) + (stow?.waiting ?? 0) > 0;
  for (let still = 0; still < (screen.asked() ? 1 : SETTLE.still);) { await picture(); still = ctx.life?.empty || (coming() && performance.now() < end) ? 0 : still + 1; }
  tiers.forEach((t, i) => { [t.tune.budgetMs, t.tune.budgetQuads] = usual[i]; });
  ctx.settling = false; ctx.pictures = Infinity;
}

// The parts of a preset that live in other systems: the two building bands and the shadow map.
const keyLight = scene.getObjectByName('daynight-key');
const bandFromUrl = (kind) => new RegExp(`(^|,)${kind}:`).test(params.get('cullBands') ?? '');
const detailBandFromUrl = bandFromUrl('building-detail'), closeBandFromUrl = bandFromUrl('building-close'), streetBandFromUrl = bandFromUrl('street-close');
/**
 * The triangle budget (src/trees/forest.js). The trees take what the rest leaves of it; where even their least is too much
 * (Kenmore at rush hour) the finest detail of walls, streets and people is drawn a little less far, in steps of a twentieth,
 * several at once when much is over: a crowd at the crossing gathers faster than one step a third of a second.
 */
const REACH = { least: 0.45, step: 0.05, frames: 20, each: 6_000, most: 3, again: 25_000 }; // each: over by so much, one step; again: so much must be spare before it reaches out again
let reach = 1, reachIn = 0, rode = false;
/** What lies on the flat roofs (tools/closeup/fronts_roofs.py) hides behind the parapets: drawn only for an eye `eye` metres up, `far` times as far as the walls' details. */
const ALOFT = { eye: 7, far: 1.5 };
function seeRoofs() { const { bands } = culling.api.tunables; bands['building-aloft'].far = camera.position.y > ALOFT.eye ? bands['building-detail'].far * ALOFT.far : 0; }
function setReach(r) {
  const q = quality.preset, bands = culling.api.tunables.bands;
  reach = r; reachIn = REACH.frames; r *= (steady?.ease ?? 1) * (rode ? 0.75 : 1); // (from a trolley everything goes by)
  if (!detailBandFromUrl) bands['building-detail'].far = q.detailFar * r;
  if (!closeBandFromUrl) bands['building-close'].far = q.closeFar * r;
  if (systems.streets && !streetBandFromUrl) bands['street-close'].far = q.streetFar * r;
  systems.people?.setCloseUp?.(r); // (thirty people within eleven metres are a sixth of all triangles)
}
function keepBudget() {
  if (rode !== !!systems.ride?.on) { rode = !rode; setReach(reach); }
  if (--reachIn > 0 || !systems.forest) return;
  const spare = systems.forest.spare;
  const least = quality.preset.reach ?? REACH.least;
  if (spare < 0 && reach > least) setReach(Math.max(least, reach - REACH.step * Math.min(REACH.most, Math.ceil(-spare / REACH.each))));
  else if (spare > REACH.again && reach < 1) setReach(Math.min(1, reach + REACH.step));
}
function applyQuality() {
  const q = quality.preset;
  setLookQuality(quality.name);
  needRelief();
  systems.forest?.setQuality(quality.name, q.budget);
  systems.drift?.setQuality(quality.name);
  systems.traffic?.setShare?.(q.traffic); // (nobody vanishes or appears in view: the simulations see to it)
  systems.people?.setShare?.(q.people);
  if (keyLight) softSun(keyLight, q.softSun);
  setLean(q.lean);
  setReach(1);
  if (keyLight && keyLight.shadow.mapSize.x !== q.shadowMap) {
    keyLight.shadow.mapSize.set(q.shadowMap, q.shadowMap);
    keyLight.shadow.map?.dispose(); // three.js makes a new one at the new size
    keyLight.shadow.map = null;
  }
  dayNight.setShadowReach(q.shadowHalf); dayNight.setShadowEvery(q.shadowEvery); dayNight.setShadowStill(q.shadowStill && params.get('still') !== '0');
  if (target && target.samples !== q.samples) resize();
}
/** Switch preset. explicit: the player chose it (remembered, and no more automatic changes). */
function setQuality(name, explicit) {
  if (!QUALITY[name]) return;
  quality.name = name;
  if (explicit) { quality.source = 'chosen'; if (small) chosen(store, own); store.set(name); store.set(chipOf(gpu), QUALITY_CHIP_KEY); }
  quality.slow = 0; quality.settle = AUTO_SETTLE;
  steady?.reset(); if (steady) steady.changed = false;
  if (playing && !unasked && firstDraw) { remake(name, explicit); return; }
  resize();
  applyQuality();
  const compile = (o) => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.compile(o, camera, scene); renderer.setRenderTarget(was); };
  changeShaderLevel(levelOf(name), renderer, [[scene, compile], ...(systems.interiors?.shaderSteps() ?? [])]); // the pictures go on with the old ones until the driver has the new ones ready
}
/**
 * The same in the running game, behind a page that says so (#changing in play.html): other shaders take a small graphics chip
 * half a minute, and no picture can be drawn meanwhile. The page itself goes on, for nothing here waits for the driver.
 */
let changing = 0;
async function remake(name, explicit) {
  const mine = ++changing, page = document.getElementById('changing'), bar = document.getElementById('changing-fill'), began = performance.now(), current = () => mine === changing;
  const part = (n, all) => { if (current()) bar.style.transform = `translateX(${Math.round(100 * Math.min(1, n / Math.max(1, all))) - 100}%)`; };
  crash.step(`the graphics are made ready: ${name}`);
  page.firstElementChild.textContent = explicit ? `Changing the graphics to ${name}` : 'Making the game run smoother';
  bar.style.transform = 'translateX(-100%)'; page.hidden = false;
  const turned = () => new Promise((ok) => { const late = setTimeout(ok, 250); requestAnimationFrame(() => setTimeout(() => { clearTimeout(late); ok(); })); }); // (a hidden page gets no pictures)
  try {
    await turned(); await turned(); // it is on the screen before anything heavy begins
    if (!current()) return;
    resize(); applyQuality();
    const compile = (o) => { const was = renderer.getRenderTarget(); renderer.setRenderTarget(target); renderer.compile(o, camera, scene); renderer.setRenderTarget(was); };
    await changeShaderLevel(levelOf(name), renderer, [[scene, compile], ...(systems.interiors?.shaderSteps() ?? [])], { pause: 0, quiet: () => !patient?.open, tell: (n, all) => part(n * 0.85, all) });
    if (!current()) return;
    let from = -1; await firstDraw((n, all) => { if (from < 0) from = n - 1; part(0.85 + 0.15 * (n - from) / Math.max(1, all - from), 1); });
    if (!current()) return;
    dayNight.stillAgain();
    await new Promise((ok) => { setTimeout(ok, Math.max(0, 350 - (performance.now() - began))); }); // no flash
  } catch (err) { console.warn('[quality]', err); }
  if (!current()) return;
  changing = 0; last = performance.now(); // (the time behind it did not pass in the game)
  await nextPicture(); crash.step('the graphics are ready');
  if (!changing) page.hidden = true;
}
/** Fewer or more pixels, details nearer or further: what src/steady.js decided. Before a picture, never after: resize() empties the canvas. */
function keepSteady() { steady.changed = false; resize(); setReach(reach); }
/** For the next start, when the page goes. */
addEventListener('pagehide', () => { const f = playing && steady?.found; if (f) store.set(JSON.stringify(f), STEADY_KEY + quality.name); });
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
  if (import.meta.env?.DEV && e.code === 'F4' && collision.debugGroup) {
    e.preventDefault();
    if (!debugLines) { debugLines = collision.debugGroup(); debugLines.visible = false; scene.add(debugLines); }
    debugLines.visible = !debugLines.visible;
  }
});
if (params.has('stats')) statsEl.hidden = false;
player.canFly ||= import.meta.env.DEV; // (for everybody else there is a word to type, src/cheat.js, or every stamp there is, src/wardrobe.js)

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
    const [lng, lat] = ['lng', 'lat'].map((k) => parseFloat(params.get(k))), there = Number.isFinite(lng + lat); // (a link without a place looks at the chapel square)
    placeCamera(there ? lng : -71.10655, there ? lat : 42.35035, Number(params.get('yaw')) || 0, Number(params.get('eye')) || 1.7, Number(params.get('pitch')) || 0);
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
  if (quality.source === 'auto') quality.source = 'bench'; // no automatic step down meanwhile
  document.getElementById('hint')?.remove();
  bench = createBench({
    renderer, frame, clock: ctx.clock, presets: QUALITY_ORDER, quality: () => quality.name, setQuality: (name) => setQuality(name, false), place: placeCamera, target: () => target,
  }, params.get('bench'));
}

// ---- Frame loop ------------------------------------------------------------------------------
// At most 60 pictures a second: a fast screen would only make the computer hot. ?fps=<n> for another limit, 0 for none; ?bench has none.
const most = params.has('bench') ? 0 : Number(params.get('fps') ?? 60), due = steady ? steady.turn : createPace(most);
let last = performance.now(), acc = 0, n = 0, firstFrame = true, atMenu = !!menu; // (its view: src/menu.js)
function tick(now) {
  requestAnimationFrame(tick); // first: whatever goes wrong in one picture, the next one comes
  if (changing || held) { last = now; return; } // another quality is being made ready; the graphics are behind
  if (atMenu && !loading && !playing && now - last < 400 && menuScreen.classList.contains('filming')) return; // the film covers everything (play.html): a few pictures a second keep the rest going
  if (!due(now)) return;
  const began = performance.now();
  bench?.begin(began);
  if (steady?.changed) keepSteady();
  const dt = Math.min(0.1, (now - last) / 1000);
  acc += now - last; n++; last = now;
  if (acc >= 500) {
    frame.ms = acc / n; frame.fps = 1000 / frame.ms; acc = 0; n = 0;
    if (playing && autoQuality && quality.source === 'auto') autoStep();
  }

  ctx.pictures++;
  ctx.clock.update(dt);
  systems.ride?.carry(dt); // the trolley he is in is where it is now, and he with it
  systems.boat?.update(dt); // and so is the boat he rows
  touch?.update(dt);
  pad?.update(dt);
  systems.gestures?.update(dt); // (before the player: a step ends them)
  player.update(dt);
  if (playing && ctx.falls) { ctx.falls.rooms ??= systems.interiors; ctx.falls.update(dt); } // whom he has run into
  // keep the player out of cars, buses, trains, people and bikes (last frame's bodies)
  const inside = systems.interiors?.inside;
  if (inside || player.car || systems.ride?.on || systems.boat?.on) pushTmp.hit = -1; else ctx.obstacles.sweep(player.cameFrom.x, player.cameFrom.z, player.position.x, player.position.z, player.radius ?? 0.35, pushTmp, KIND.player, player.position.y, player.flying);
  if (playing && pushTmp.hit >= 0) player.displace(pushTmp.x - player.position.x, pushTmp.z - player.position.z, dt, Math.hypot(ctx.obstacles.vx[pushTmp.hit], ctx.obstacles.vz[pushTmp.hit]), ctx.obstacles.kind[pushTmp.hit] >= KIND.car);
  flying = bench?.camera(now) ?? false;
  if (turn) camera.rotateOnWorldAxis(THREE.Object3D.DEFAULT_UP, turn); // settle()
  if (view) applyFixedView();
  if (playing && book && !photo.isOpen) { passport.update(dt, ctx, systems.interiors); firsts.update(dt, ctx); secrets.update(dt, ctx); today.update(dt, ctx); records.update(dt, ctx); }
  if (playing) trail.update(dt);
  ctx.driving?.frame(dt);
  if (playing) steps?.update(dt);
  overview?.update(dt); // lifts the camera out of the player's back
  systems.walks?.update(dt); // the walk that is under way: four looks a second, else nothing
  photo?.update(dt); // the same for pictures: lens, zoom, and the size of a shot (before the insides: they copy the lens)
  systems.interiors?.update(dt); // doors, and the camera's part of the picture when it is indoors
  book?.update(dt, camera); // (its view: he stands beside the words, and turns round where clothes are tried on; after the insides, which make the lens whole again)
  if (atMenu) atMenu = menu.update(dt);
  camera.updateMatrixWorld();
  ctx.frustum.setFromProjectionMatrix(viewProj.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  if (view || flying || systems.interiors?.fixed) ctx.focus.copy(camera.position).setY(0);
  else { ctx.focus.copy(player.position); if (player.flying || player.car?.aloft) ctx.focus.y = 0; }
  overview?.aim(ctx.focus);

  ctx.obstacles.swap();
  if (player.car) player.car.body(ctx.obstacles); else if (!inside) ctx.obstacles.addCircle(player.position.x, player.position.z, 0.35, 0, 0, KIND.player, player.position.y);
  systems.signals?.update(ctx.clock.seconds);
  ctx.transit?.update(ctx.clock.seconds, ctx);
  systems.ride?.update(dt); // needs the trains where they are; its riders are drawn with the people
  systems.traffic?.update(dt, ctx);
  systems.tireMarks?.update(dt); systems.tireSmoke?.update(dt);
  systems.errands?.update(dt, ctx); // who goes along with the player, what he carries; drawn by the next line
  systems.encounters?.update(dt, ctx);
  systems.happenings?.update(dt, ctx); // before the people: its own are drawn with them
  systems.together?.update(dt, now); // and so are friends who walk along
  systems.people?.setGlass?.(systems.interiors?.mode === 'inside' || !!systems.ride?.on); // from a room the street's people are seen through panes
  systems.people?.update(dt, ctx);
  overview?.light(); dayNight.update(dt, ctx); overview?.air(scene.fog);
  if (systems.interiors) sunCells.update(systems.interiors.houses, dayNight.key);
  weather.update(dt, ctx);
  systems.markings?.update(dt, ctx);
  systems.cityLights?.update(dt, ctx);
  systems.roofSign?.update(dt, ctx);
  ctx.transit?.stationsNight?.(ctx.clock.night); // the station shelter lamps (src/transit.js)
  if (!(ctx.pictures < 5)) systems.riverBridges?.update(dt, ctx);
  seeRoofs(); culling.api.indoors = systems.interiors?.mode === 'inside'; culling.update(dt, ctx); stow?.update(camera, loading ? Infinity : undefined);
  buildings.close?.update(dt, camera, culling.api.tunables.bands['building-close'].far * culling.api.nearer); // needs this frame's culling
  systems.streets?.update(dt, camera); // and so does the street's
  systems.forest?.update(ctx.clock.seconds, ctx.clock.night, frame.triangles); keepBudget();
  systems.drift?.update(dt, ctx);
  systems.treesLandscape?.update(dt, ctx);
  systems.streetFurniture?.update(dt, ctx);
  systems.parkedBikes?.update(dt, ctx);
  systems.birds?.update(dt, ctx);
  systems.sound?.update(dt); // last: it listens to all the others

  bench?.beforeDraw();
  renderer.info.reset();
  systems.interiors?.before();
  picture.before(systems.interiors?.depthCamera() ?? camera);
  if (sending !== target.scissorTest) { // (holdBack())
    const part = sending ? 8 : 1;
    target.viewport.set(0, 0, Math.ceil(target.width / part), Math.ceil(target.height / part)); target.scissor.copy(target.viewport); target.scissorTest = sending;
  }
  renderer.setRenderTarget(target);
  renderer.render(scene, camera);
  systems.interiors?.render();
  // the 3D scene only, before the upscale pass, and always a whole frame: with the shadow map also when this one kept it
  const kept = dayNight.shadowKept;
  frame.calls = renderer.info.render.calls + (kept.now ? kept.calls : 0);
  frame.triangles = renderer.info.render.triangles + (kept.now ? kept.triangles : 0);
  // Hidden until there is a picture to see: behind the menu Firefox would put the empty canvas on the page, and wait for the driver to do so, which
  // is at the shaders then (an Intel chip at high quality, 1 January 2027: nine seconds without an answer, one load in four)
  if (!sending && canvas.style.visibility) canvas.style.visibility = '';
  if (!sending) picture.render(systems.interiors?.depthCamera() ?? camera, scene.fog, ctx);
  if (!sending && !ao.render(systems.interiors?.depthCamera() ?? camera, scene.fog)) {
    renderer.setRenderTarget(null);
    renderer.render(blitScene, blitCamera);
  }
  bench?.afterDraw();
  if (shot && photo) photo.drawn(canvas); // in this very task: afterwards the drawing buffer may be empty

  if (!statsEl.hidden) {
    const p = player.position;
    statsEl.textContent =
      `${frame.fps.toFixed(0)} fps  ${frame.ms.toFixed(1)} ms\n` +
      `${frame.calls} draw calls  ${frame.triangles.toLocaleString()} tris\n` +
      `quality ${quality.name} (${quality.source}${quality.pixelOverride ? ', ?pixels' : ''})  target ${target.width}x${target.height} (${(target.width * target.height).toLocaleString()} px) msaa ${target.samples}\n` +
      `detail tier ${(quality.preset.detailFar * reach).toFixed(0)} m: ${countDetail().toLocaleString()} tris  shadow map ${quality.preset.shadowMap}\n${ao.stats()}\n${picture.stats()}` +
      (buildings.close ? `\n${buildings.close.stats()}` : '') +
      (steady ? `\nsteady: ${(steady.share * 100).toFixed(0)}% of the pixels, details to ${(steady.ease * 100).toFixed(0)}%, late ${(steady.late * 100).toFixed(0)}%${steady.every > 1 ? `, every ${steady.every}. turn` : ''}` : '') +
      (quality.note ? `\n${quality.note}` : '') + '\n' +
      `x ${p.x.toFixed(1)}  z ${p.z.toFixed(1)}  ${String(Math.floor(ctx.clock.hours)).padStart(2, '0')}:${String(Math.floor(ctx.clock.hours % 1 * 60)).padStart(2, '0')}` +
      Object.values(systems).map((s) => (s.stats ? `\n${s.stats()}` : '')).join('');
  }
  if (steady && playing && !view && !quality.pixelOverride && !document.hidden && !shot) steady.drawn(performance.now() - began);
  if (firstFrame) { firstFrame = false; mark('first-frame'); cooledDown(); }
  if (drawn) { const ok = drawn; drawn = null; if (turn || !ctx.life?.empty) screen.sign(); ok(); } // (pictures of empty streets are no sign of life)
}
// One preset down when frames stay slow (only while nobody chose a preset).
function autoStep() {
  if (document.hidden) { quality.slow = 0; return; }
  if (quality.settle > 0) { quality.settle--; return; }
  // (first src/steady.js draws fewer pixels: the preset goes down when that is not enough, or pictures take very long)
  quality.slow = frame.ms > Math.max(steady && !steady.spent ? VERY_SLOW : AUTO_MS, most > 0 ? 1500 / most : 0) ? quality.slow + 1 : 0;
  if (quality.slow < AUTO_WINDOWS) return;
  const i = QUALITY_ORDER.indexOf(quality.name);
  if (i <= 0) { quality.slow = 0; return; }
  quality.note = `auto: ${quality.name} -> ${QUALITY_ORDER[i - 1]} (frames ${frame.ms.toFixed(0)} ms, over ${AUTO_MS} ms for ${AUTO_WINDOWS / 2} s)`;
  setQuality(QUALITY_ORDER[i - 1], false);
}

// For debugging and automated screenshots. `loading` is true until everything is
// there and the streets are full, `playing` once the player is in (src/loading.js).
window.__sim = { get interiors() { return systems.interiors; }, steady, stow, THREE, renderer, scene, camera, player, collision, buildings, get close() { return buildings.close; }, get streets() { return systems.streets; }, ground, get surface() { return ctx.surface; }, get props() { return ctx.props; }, get transit() { return ctx.transit; }, frame, ctx, systems, quality, setQuality, ao, picture, weather, get loading() { return loading || !!ctx.life?.empty; }, get playing() { return playing; }, passport, book, overview, photo, get clock() { return ctx.clock; }, get target() { return target; }, get bench() { return bench; } };

menu?.open({ player, collision, bodies: ctx.obstacles, clock: ctx.clock, quality, setQuality, camera, moved: () => ctx.focus.copy(player.position) }); // what was chosen meanwhile is done before the streets fill
{ // where the player stood when the graphics were taken away
  const back = cameBack();
  if (back) { const free = collision.forPlayer.findFree(back.x, back.z, player.radius); player.teleport(free.x, free.z, back.yaw); }
  if (Number.isFinite(back?.hours)) { ctx.clock.setHours(back.hours); ctx.focus.copy(player.position); menu?.again(); } // (another season was chosen: src/season-choice.js)
}
const fine = unasked || least() ? null : createCloseLater({ buildings, systems, culling: culling.api, camera, setReach: () => setReach(reach) });
await theRest();
if (!roomsLater) startInteriors();
const here = menu && createHere({ ctx, systems });
menu?.land(here); // a link to a spot: the one he came with, and the button that makes one
await systems.interiors?.ready; // ?inside=
gone = true;
{ // the far side of the river reads the houses once more when it is first seen (survey() in src/streets/skyline.js): they stay until then
  const houses = new Set(surveyed ? [] : [...buildings.group.children.filter((b) => !buildings.detail.includes(b)), ctx.beyond?.town, ctx.cityLights?.group.getObjectByName('citylights-windows')]);
  const spared = await inSteps(letGoSteps(scene, (o) => houses.has(o)));
  setBreath(null);
  ctx.surveyed = () => { for (const o of houses) if (o) letGo(o); };
  console.info(`[let-go] ${(spared / 1e6).toFixed(0)} MB of the world stay on the graphics card alone${keptIndices ? `, ${(keptIndices / 1e6).toFixed(0)} MB of indices here too` : ''}`);
}
startInteriors();
await fine?.inTime();
const lots = whole ? null : holdBack();
if (!whole) { lots.next(); await new Promise((ok) => { requestAnimationFrame(() => setTimeout(ok)); }); last = performance.now(); requestAnimationFrame(tick); await settle(); /* (the page is painted in between: all before this is one piece of work, and the first picture is another) */ mark('streets-full'); await inside; mark('inside'); await firstDraw(true); }
menu?.settled();
letGoPixels(renderer, [buildings.materials?.atlas?.map, surfaceUniforms.surfMask.value, lookUniforms.lookLamps.value]); // (lookField is read by the leaves in the wind: src/drift.js)
loading = false; ctx.settling = false; // (also where there was no settle())
stage('settled');
mark('complete');
fine?.goOn();
await screen.ready(); // until the player comes in
if (small) reached(store, 'Playing');
mark('ready');
playing = true;
playingNow(() => { if (!comeBack(ctx.player, true)) location.reload(); });
if (!view && !params.has('t')) for (const t of [buildings.close, systems.streets?.tier]) if (t) t.tune.rushMs = 5; // a jump from now on is caught up with bit by bit
menu?.leave(); menu?.play({ openProgress, openMap: () => { overview.open(); return overview; }, openPhoto: () => { photo.open(); return photo; } }); // his view goes over to the usual one; from now on the menu opens over the running game
const soundFile = () => import('./sound.js');
if (soundSettings) soundFile().catch(() => patience(5).then(soundFile)).catch((e) => { missing('sound.js'); throw e; }).then(async ({ createSound }) => { const early = await menuMusic; systems.sound = createSound(ctx, { systems, settings: soundSettings, book, overview, early: early?.over() }); }).catch(() => {}); // comes by itself, or not at all
const friendFile = () => import('./together/start.js'); // walking with a friend (docs/together.md): only where there is a server for it, and fetched when somebody asks or comes by an invitation
if (!unasked) entry(params, () => friendFile().catch(() => patience(5).then(friendFile)).catch((e) => { missing('together.js'); throw e; }).then(({ createDoor }) => createDoor({ ctx, systems, here, params, photo, overview })));
acc = n = 0; quality.slow = 0; quality.settle = AUTO_SETTLE; // slow pictures of the start say nothing about the game
if (whole) { last = performance.now(); requestAnimationFrame(tick); }
if (params.has('bench')) startBench();
if (params.has('film')) import('./film.js').then(({ createFilm }) => { if (quality.source === 'auto') quality.source = 'film'; bench = createFilm({ ctx, systems, buildings, size: (s) => { shot = s; resize(); } }); }); // ?film=<shot>: stands where the bench does and takes the loop picture by picture; the loop itself knows nothing of it
