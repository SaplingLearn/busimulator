// Day and night: sun, moon, ambient (hemisphere) light, sky dome, fog and the sun's shadow map,
// all driven by ctx.clock. Owns scene.fog, the scene lights and the sky dome. Changes the time of
// day only through the keys below (clock.addHours / clock.rate).
//
// Contract (see docs/plan-life-and-light.md): createDayNight(ctx) -> { update(dt, ctx), stats() }.
//
//   [  /  ]   one hour back / forward
//   \         day speed: normal -> fast preview (a day a minute) -> paused
//   O         shadows on/off              ?shadows=0 turns them off completely
//
// One directional "key" light does both jobs: it follows the sun by day and the moon by night,
// fading through zero in between (sun at about -2 degrees), so there is one shadow map and one
// light in every lit shader. Colours below are sRGB hex; they are blended in linear space.
import { lean } from './lean.js';
import * as THREE from 'three';
import { createSky } from './sky.js';
import { lookUniforms, updateLook } from './look.js';

// ---- Tunables ------------------------------------------------------------------------------
const DEG = Math.PI / 180;

// Keyframes by sun elevation (degrees). Mirrored for sunrise and sunset.
//   zen/hor/below: sky dome; fog follows `hor`.  hs/hg/hi: hemisphere sky, ground, intensity.
//   sun/si: sun colour and intensity (key light while the sun is up).
const KEYS = [
  { e: -90, zen: 0x03081a, hor: 0x111a33, below: 0x0b1222, hs: 0x4c638c, hg: 0x1c1f28, hi: 0.6, sun: 0xff6a2a, si: 0 },
  { e: -14, zen: 0x03081a, hor: 0x111a33, below: 0x0b1222, hs: 0x4c638c, hg: 0x1c1f28, hi: 0.6, sun: 0xff6a2a, si: 0 },
  { e: -7,  zen: 0x0b1634, hor: 0x2a3654, below: 0x151b2b, hs: 0x586c94, hg: 0x22242c, hi: 0.78, sun: 0xff6a2a, si: 0 },
  { e: -3,  zen: 0x1c335c, hor: 0x6e6870, below: 0x2c2c36, hs: 0x7685a8, hg: 0x3a3636, hi: 1.0, sun: 0xff6a2a, si: 0 },
  { e: 0,   zen: 0x34528c, hor: 0xbf9b90, below: 0x5a5058, hs: 0x9aa0c4, hg: 0x5a4c44, hi: 1.1, sun: 0xff7a38, si: 0.15 },
  { e: 4,   zen: 0x3e6aac, hor: 0xe6bb9a, below: 0x8a7c74, hs: 0xb4b8d4, hg: 0x86705a, hi: 0.95, sun: 0xffa060, si: 1.5 },
  { e: 10,  zen: 0x4078bc, hor: 0xead0b4, below: 0xb0aaa0, hs: 0xc8d4ec, hg: 0xa49278, hi: 1.1, sun: 0xffbe80, si: 2.1 },
  { e: 22,  zen: 0x4a86c6, hor: 0xcfdde8, below: 0xc6c8c4, hs: 0xe0e6f2, hg: 0xb3aa98, hi: 1.25, sun: 0xffe2c0, si: 2.3 },
  { e: 40,  zen: 0x4585cc, hor: 0xcce0f0, below: 0xccd4d6, hs: 0xe6edf6, hg: 0xb9b3a4, hi: 1.3, sun: 0xfff0dc, si: 2.3 },
  { e: 90,  zen: 0x4585cc, hor: 0xcce0f0, below: 0xccd4d6, hs: 0xe6edf6, hg: 0xb9b3a4, hi: 1.3, sun: 0xfff0dc, si: 2.3 },
];
const GLOW_COLOR = 0xff8a3c;     // sunset glow on the sun's side of the horizon
const GLOW_COLOR_LOW = 0xcc6640; // ...as the sun sinks below
const ANTI_COLOR = 0xa892a4;     // pinkish band opposite the sun
const FOG_GLOW = 0.3;            // how much of the sunset glow the (uniform) fog picks up
const TWILIGHT_HALF = 17 * DEG;  // sky glow fades out this far from the horizon
const FOG_DAY = [500, 2600];     // near, far (m)
const FOG_NIGHT = [400, 2300];

const MOON_COLOR = 0x9fb6ff;
const MOON_INTENSITY = 0.55;
const DARK = 0.001;              // a key light weaker than that throws no shadow
const KEY_SWITCH = -2 * DEG;     // the key light swaps from sun to moon at this sun elevation
const MOON_SHADOW = 0.55;        // moon shadows are paler

const SHADOW_MAP = 2048;         // texels
const STILL_LAYER = 5;           // of three.js: the casters that stand still, besides their own
const SHADOW_HALF = 130;         // m: the shadow box is 260 m across (0.13 m a texel)
const SHADOW_AHEAD = 40;         // m: box centre is pushed this far ahead of the camera
const SHADOW_DIST = 1200;        // m: light camera distance from the box centre
const SHADOW_BIAS = -0.00003;
const SHADOW_NORMAL_BIAS = 0.09;
const SHADOW_RADIUS = 1.6;
// A preset may draw the map only every so many frames (setShadowEvery). In between the map stays, with the matrix it
// was drawn with (three.js sets the matrix while it draws), so what stands still keeps its shadow in place; the shadow
// of what moves comes a frame late. (Nothing falls into its own older shadow: the backs of things are drawn into the map.)
// It is drawn at once when, since the last time, the light or the camera has turned by more, or the camera moved by
// more, than this. (The camera: only what throws a shadow into the picture is in the map, src/chunks.js.)
// What stands still is kept in a shadow map of its own (the presets with `shadowStill`: low, medium), copied under what moves
// each time that is drawn. It is drawn again when the square's middle has gone STILL.move of its half side, when the tip of the
// shadow of something STILL.tall metres high has gone a texel, and after STILL.most seconds in any case (parts of the world that joined).
const STILL = { move: 0.1, tall: 20, least: 0.1, most: 3 }; // least: seconds between two drawings for the sun's sake
const REDRAW_LIGHT = 0.08 * DEG; // the sun at the normal day speed turns 0.01 degrees a frame, at the fast one 0.2
const REDRAW_TURN = 1 * DEG;
const REDRAW_MOVE = 1.5;         // m

const SPEED_FAST = 24 / 60;      // game hours per real second: a day a minute
const KEY_EARLIER = 'BracketLeft', KEY_LATER = 'BracketRight', KEY_SPEED = 'Backslash', KEY_SHADOWS = 'KeyO';

// ---- Shadows helper ------------------------------------------------------------------------

function shadowSafe(material) {
  for (const m of Array.isArray(material) ? material : [material]) {
    if (!m || m.transparent || m.blending === THREE.AdditiveBlending || m.colorWrite === false) return false;
    if (m.isShaderMaterial || m.isRawShaderMaterial || m.isMeshBasicMaterial && m.depthWrite === false) return false;
  }
  return true;
}
const box = new THREE.Box3();
function isFlat(mesh) {
  if (mesh.isInstancedMesh) return false;
  const g = mesh.geometry, parts = mesh.chunks?.box;
  if (parts) { // of a big batch the boxes of its parts are known: no walk over a million corners
    let low = Infinity, high = -Infinity;
    for (let i = 0; i < mesh.chunks.count * 6; i += 6) { low = Math.min(low, parts[i + 1]); high = Math.max(high, parts[i + 4]); }
    if (high >= low) return high - low < 0.35;
  }
  if (!g.boundingBox) g.computeBoundingBox();
  box.copy(g.boundingBox);
  return box.max.y - box.min.y < 0.35; // pavement, markings: casting them only costs and causes acne
}

/**
 * three.js draws the shadow map with one material for all, and looks its program up anew (0.05 ms) at every change
 * from a batch to a plain mesh or an instanced one. So each sort of mesh gets its own copy of that material.
 */
const depthMaterials = new Map();
function depthMaterialFor(o) {
  const sort = `${o.isBatchedMesh ? 'batched' : o.isInstancedMesh ? 'instanced' : ''}${o._colorsTexture || o.instanceColor ? ' coloured' : ''}`;
  if (!depthMaterials.has(sort)) depthMaterials.set(sort, new THREE.MeshDepthMaterial());
  return depthMaterials.get(sort);
}

const SHADOW_SIDE = { [THREE.FrontSide]: THREE.BackSide, [THREE.BackSide]: THREE.FrontSide, [THREE.DoubleSide]: THREE.DoubleSide };
/**
 * Have the shadow map's shaders for everything under `object` made ahead of the first picture: renderer.compile() leaves
 * them out. What three.js will set on the depth material (getDepthMaterial in its WebGLShadowMap) is set here too, or the
 * program would be another one, and a target like the map: what a driver makes of them is for that one alone (src/first-draw.js).
 * Returns a promise: they are ready.
 */
let mapLike = null;
export function askShadows(renderer, object, camera, scene) {
  const casters = [], was = renderer.getRenderTarget();
  object.traverse((o) => {
    if (!o.material) return;
    // (what throws none stays out: without the fog it would get a second program that no picture ever uses)
    if (!o.isMesh || !o.castShadow || Array.isArray(o.material)) { casters.push(o, o.material); o.material = null; return; }
    const m = o.material, d = o.customDepthMaterial ?? new THREE.MeshDepthMaterial();
    d.side = m.shadowSide ?? SHADOW_SIDE[m.side];
    d.map = m.map; d.alphaMap = m.alphaMap; d.alphaTest = m.alphaToCoverage ? 0.5 : m.alphaTest;
    casters.push(o, m); o.material = d;
  });
  const fog = scene.fog; scene.fog = null; // (the shadow map is drawn without)
  renderer.setRenderTarget(mapLike ??= new THREE.WebGLRenderTarget(1, 1, { format: THREE.RedFormat }));
  try { return renderer.compileAsync(object, camera, scene); } finally { scene.fog = fog; renderer.setRenderTarget(was); for (let i = 0; i < casters.length; i += 2) casters[i].material = casters[i + 1]; }
}

/**
 * Turn shadow casting / receiving on for every suitable mesh under `object`. Skips transparent,
 * additive, colourless and shader meshes, and anything with userData.noShadow. Flat meshes never
 * cast. Call it for meshes made after daynight (cars, people, lamps...). Returns the mesh count.
 */
export function enableShadows(object, { cast = true, receive = true } = {}) {
  let n = 0;
  object.traverse((o) => {
    if (!o.isMesh || o.userData.noShadow) return;
    o.userData.shadowSeen = true;
    if (!shadowSafe(o.material)) return;
    o.castShadow = cast && !isFlat(o);
    o.receiveShadow = receive;
    if (o.castShadow && !o.material.alphaToCoverage && !(o.material.alphaTest > 0)) o.customDepthMaterial ??= depthMaterialFor(o); // (three.js makes a copy of its own for those)
    n++;
  });
  return n;
}
function enableNew(object) { // only meshes not seen before, so later choices by owners stand
  let n = 0;
  object.traverse((o) => { if (o.isMesh && !o.userData.shadowSeen) n += enableShadows(o); });
  return n;
}

// ---- The system ----------------------------------------------------------------------------

const lin = (hex) => new THREE.Color(hex); // ColorManagement converts sRGB hex to linear
const keys = KEYS.map((k) => ({
  e: k.e * DEG, zen: lin(k.zen), hor: lin(k.hor), below: lin(k.below),
  hs: lin(k.hs), hg: lin(k.hg), hi: k.hi, sun: lin(k.sun), si: k.si,
}));
/** The ambient light with the sun this high (radians): out.sky and out.ground (colours), out.strength. */
export function ambientAt(e, out) {
  let i = 1;
  while (i < keys.length - 1 && keys[i].e < e) i++;
  const a = keys[i - 1], b = keys[i], t = THREE.MathUtils.clamp((e - a.e) / (b.e - a.e), 0, 1);
  out.sky.lerpColors(a.hs, b.hs, t); out.ground.lerpColors(a.hg, b.hg, t); out.strength = a.hi + (b.hi - a.hi) * t;
  return out;
}

export function createDayNight(ctx) {
  const { scene, renderer, params, clock } = ctx;
  const glowHi = lin(GLOW_COLOR), glowLo = lin(GLOW_COLOR_LOW), moonColor = lin(MOON_COLOR);

  // fog: our own object; main.js nulls scene.fog in ?view=top, we put it back otherwise
  const fog = new THREE.Fog(0xdcebf5, FOG_DAY[0], FOG_DAY[1]);
  scene.fog = fog;
  const topView = params.get('view') === 'top';

  const hemi = new THREE.HemisphereLight(0xdfefff, 0xb9b3a4, 1.5);
  hemi.name = 'daynight-hemi';
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 1.6);
  key.name = 'daynight-key';
  scene.add(key, key.target);

  // ---- shadows ----
  let shadowsOn = params.get('shadows') !== '0';
  renderer.shadowMap.enabled = shadowsOn;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  key.castShadow = shadowsOn;
  const sh = key.shadow;
  sh.mapSize.set(SHADOW_MAP, SHADOW_MAP);
  Object.assign(sh.camera, { left: -SHADOW_HALF, right: SHADOW_HALF, top: SHADOW_HALF, bottom: -SHADOW_HALF, near: 1, far: SHADOW_DIST + 1400 });
  sh.camera.updateProjectionMatrix();
  sh.bias = SHADOW_BIAS;
  sh.normalBias = SHADOW_NORMAL_BIAS;
  sh.radius = SHADOW_RADIUS;

  let every = 1, age = Infinity;   // drawn every so many frames; frames since the last drawing
  const frozen = params.has('t');  // a still for a picture: which frame it is taken from must not matter
  const drawnDir = new THREE.Vector3(), drawnEye = new THREE.Vector3(), drawnView = new THREE.Vector3(), eye = new THREE.Vector3(), viewDir = new THREE.Vector3();
  /** Before the frame is drawn: does it draw the map again? */
  function planShadow(dir, camera) {
    const map = renderer.shadowMap, e = camera.matrixWorld.elements;
    kept.now = false; mapDrawn = false;
    if (!shadowsOn) { map.autoUpdate = map.needsUpdate = false; key.shadow.intensity = 0; return; }
    if (key.intensity <= DARK) { map.autoUpdate = map.needsUpdate = false; age = Infinity; return; } // neither sun nor moon: no map, and a new one as soon as one of them shines
    map.autoUpdate = every <= 1 || frozen;
    if (map.autoUpdate) { age = Infinity; return; }
    eye.set(e[12], e[13], e[14]); viewDir.set(-e[8], -e[9], -e[10]).normalize();
    if (++age < every && sh.map && dir.distanceToSquared(drawnDir) < REDRAW_LIGHT ** 2 && viewDir.distanceToSquared(drawnView) < REDRAW_TURN ** 2 && eye.distanceToSquared(drawnEye) < REDRAW_MOVE ** 2) return;
    map.needsUpdate = true; // stays set until a frame does draw it
    age = 0; drawnDir.copy(dir); drawnEye.copy(eye); drawnView.copy(viewDir);
  }
  // What the last drawing of the map took. now: this frame kept the map; whoever counts whole frames adds the rest
  // (the F3 numbers, the trees' budget, the measuring tools).
  // ---- what stands still, kept ----
  let still = false, stillMap = null, stillDue = true, stillSign = -1, stillAt = -1e9, stillTurn = 0;
  const stillThings = [], stillCenter = new THREE.Vector3(1e9, 0, 0), stillDir = new THREE.Vector3(), stood = [];
  const isStill = (o) => o.isMesh && (o.chunks || o.name === 'trees' || o.name === 'happenings' || o.parent?.name === 'parked-bikes');
  function findStill() { stillThings.length = 0; scene.traverse((o) => { if (isStill(o) && (o.layers.mask & 1)) { // (not what waits to be sent: holdBack() in src/main.js)
      o.layers.enable(STILL_LAYER); stillThings.push(o); } }); }
  function signOf() { let n = 0; for (let i = 0; i < stillThings.length; i++) { const o = stillThings[i]; n = (n * 3 + (o.castShadow ? 1 : 0) + (o.visible ? 1 : 0)) % 1000003; } return n; }
  /** As three.js makes it, but for its colours, which nobody reads: one byte a texel in place of four (two maps of 2048: 25 MB less on the graphics card). */
  function emptyMap() {
    const n = sh.mapSize.x, m = new THREE.WebGLRenderTarget(n, n, { format: THREE.RedFormat }), d = m.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
    d.name = `${key.name}.shadowMap`; d.format = THREE.DepthFormat; d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter;
    return m;
  }
  function drawInTwo(map, lights, s, camera) {
    const gl = renderer.getContext(), info = renderer.info.render, sign = signOf(), size = sh.mapSize.x;
    if (stillDue || sign !== stillSign || !stillMap || stillMap.width !== size) {
      const main = sh.map, calls = info.calls, triangles = info.triangles;
      findStill(); stillSign = signOf(); stillDue = false;
      sh.map = stillMap ?? emptyMap(); sh.camera.layers.set(STILL_LAYER); lean.wholeShadow = true;
      drawMap.call(map, lights, s, camera);
      lean.wholeShadow = false; sh.camera.layers.set(0); stillMap = sh.map; sh.map = main;
      kept.stillCalls = info.calls - calls; kept.stillTriangles = info.triangles - triangles; kept.stillTimes++;
      map.needsUpdate = true;
    }
    for (let i = 0; i < stillThings.length; i++) { stood[i] = stillThings[i].castShadow; stillThings[i].castShadow = false; }
    const clear = renderer.clear, from = renderer.properties.get(stillMap).__webglFramebuffer;
    renderer.clear = () => { // in place of an empty map
      renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, from);
      gl.blitFramebuffer(0, 0, size, size, 0, 0, size, size, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
      renderer.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
    };
    try { drawMap.call(map, lights, s, camera); } finally {
      renderer.clear = clear;
      for (let i = 0; i < stillThings.length; i++) stillThings[i].castShadow = stood[i];
    }
  }
  renderer.domElement?.addEventListener?.('webglcontextrestored', () => { stillDue = true; });
  /** The kept map serves on: then the light stays where it was for it. Else dir and center are what it will be drawn with. */
  function holdStill(dir, seconds) {
    const texel = 2 * half / sh.mapSize.x, turn = texel / STILL.tall * Math.max(1e-4, dir.y * dir.y); // (a tip goes tall / sin² for each radian)
    const since = seconds - stillAt, turned = dir.distanceTo(stillDir);
    if (!stillDue && stillMap && half === stillTurn && since >= 0 && since < STILL.most && (turned < turn || (since < STILL.least && turned < 0.02)) && center.distanceTo(stillCenter) < STILL.move * half) {
      center.copy(stillCenter); dir.copy(stillDir); return true;
    }
    stillDue = true; stillAt = seconds; stillTurn = half; stillCenter.copy(center); stillDir.copy(dir); return false;
  }
  const kept = { now: false, stillCalls: 0, stillTriangles: 0, stillTimes: 0, calls: 0, triangles: 0 };
  let mapDrawn = false; // in this frame: the inside of a building asks for the map once more and takes it as it is (src/interiors.js)
  const drawMap = renderer.shadowMap.render;
  if (drawMap) renderer.shadowMap.render = function (lights, s, camera) {
    const info = renderer.info.render, calls = info.calls, triangles = info.triangles, drawn = this.autoUpdate || this.needsUpdate;
    if (drawn && lights.length && this.enabled) sh.map ??= emptyMap();
    if (still && drawn && lights.length && this.enabled) drawInTwo(this, lights, s, camera); else drawMap.call(this, lights, s, camera);
    if (!lights.length || !this.enabled || !shadowsOn) return;
    if (drawn) mapDrawn = true;
    kept.now = !mapDrawn;
    if (drawn) { kept.calls = info.calls - calls; kept.triangles = info.triangles - triangles; }
  };

  const worldGroups = () => [ctx.buildings?.group, ctx.ground?.group, ctx.transit?.group, ctx.props?.group, ctx.player?.object].filter(Boolean);
  for (const g of worldGroups()) enableNew(g);

  // ---- sky ----
  const sky = createSky();
  scene.add(sky.mesh);
  const U = sky.uniforms;

  // ---- keys and hint ----
  const speeds = [clock.rate && clock.rate !== SPEED_FAST ? clock.rate : 1 / 60, SPEED_FAST, 0];
  let speedIx = clock.rate === 0 ? 2 : clock.rate === SPEED_FAST ? 1 : 0;
  function setShadows(on) {
    shadowsOn = on; age = Infinity;
    renderer.shadowMap.unseen = !on; // whoever has a shadow of his own for want of the sun's looks at this
    if (renderer.shadowMap.enabled) return; // every shader stays as it is: without that light throwing one, all hundred would be made anew, half a minute on a small graphics chip
    if (!on) return;
    renderer.shadowMap.enabled = key.castShadow = true; // begun with ?shadows=0
    scene.traverse((o) => { if (o.material && o.receiveShadow) for (const m of [o.material].flat()) m.needsUpdate = true; });
  }
  const typing = (t) => t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  window.addEventListener('keydown', (e) => {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === KEY_EARLIER) clock.addHours(-1);
    else if (e.code === KEY_LATER) clock.addHours(1);
    else if (e.code === KEY_SPEED && !e.repeat) { speedIx = (speedIx + 1) % 3; clock.rate = speeds[speedIx]; }
    else if (e.code === KEY_SHADOWS && !e.repeat) setShadows(!shadowsOn);
    else return;
    e.preventDefault();
  });

  // ---- per-frame state ----
  const zen = new THREE.Color(), hor = new THREE.Color(), below = new THREE.Color();
  const hs = new THREE.Color(), hg = new THREE.Color(), sunC = new THREE.Color(), tmp = new THREE.Color(), ambient = { sky: hs, ground: hg, strength: 0 };
  const center = new THREE.Vector3(), fwd = new THREE.Vector3(), lx = new THREE.Vector3(), ly = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let si = 0, ms = 0, msN = 0, msAcc = 0, frameNo = 0, keyIsMoon = false;

  function sample(e) {
    let i = 1;
    while (i < keys.length - 1 && keys[i].e < e) i++;
    const a = keys[i - 1], b = keys[i];
    const t = THREE.MathUtils.clamp((e - a.e) / (b.e - a.e), 0, 1);
    zen.lerpColors(a.zen, b.zen, t); hor.lerpColors(a.hor, b.hor, t); below.lerpColors(a.below, b.below, t);
    hemi.intensity = ambientAt(e, ambient).strength; sunC.lerpColors(a.sun, b.sun, t);
    si = a.si + (b.si - a.si) * t;
  }

  let usual = SHADOW_HALF, half = SHADOW_HALF, aimX = NaN, aimZ = NaN; // of the shadow box now; where its middle is asked to be
  /** From high above (src/overview.js): a box of other size round x, z. No arguments: as ever, round the focus. */
  function setShadowBox(size = usual, x = NaN, z = NaN) {
    aimX = x; aimZ = z;
    if (size === half) return;
    half = size; age = Infinity;
    sh.camera.left = sh.camera.bottom = -half; sh.camera.right = sh.camera.top = half; sh.camera.updateProjectionMatrix();
    sh.bias = SHADOW_BIAS * (half / SHADOW_HALF); sh.normalBias = SHADOW_NORMAL_BIAS * (half / SHADOW_HALF);
    const soft = lookUniforms.lookSunSoft.value; if (soft.y > 0) soft.y = 1 / (2 * half); // (softSun() in src/look.js: a metre's share of the box)
  }
  const heldDir = new THREE.Vector3(), stillSnapped = new THREE.Vector3();
  function placeShadow(dir, camera) {
    // box centre: the focus, nudged ahead of the camera; snapped to whole texels in light space
    camera.getWorldDirection(fwd).setY(0);
    if (fwd.lengthSq() > 1e-6) fwd.normalize().multiplyScalar(SHADOW_AHEAD * usual / SHADOW_HALF);
    if (aimX === aimX) center.set(aimX, 0, aimZ); else center.copy(ctx.focus).add(fwd).setY(0);
    if (still) { dir = heldDir.copy(dir); if (holdStill(dir, performance.now() / 1000)) { setKey(dir); return; } }
    lx.crossVectors(up, dir).normalize();
    ly.crossVectors(dir, lx);
    const texel = (2 * half) / Math.min(SHADOW_MAP, sh.mapSize.x);
    const u = center.dot(lx), v = center.dot(ly);
    center.addScaledVector(lx, Math.round(u / texel) * texel - u).addScaledVector(ly, Math.round(v / texel) * texel - v);
    if (still) stillSnapped.copy(center);
    setKey(dir);
  }
  function setKey(dir) {
    if (still) center.copy(stillSnapped);
    key.target.position.copy(center);
    key.position.copy(center).addScaledVector(dir, SHADOW_DIST);
    key.target.updateMatrixWorld();
  }

  function update(dt, c = ctx) {
    const t0 = performance.now();
    const camera = c.camera;
    const e = clock.sunElevation, night = clock.night;
    const tw = Math.max(0, 1 - Math.abs(e + 1 * DEG) / TWILIGHT_HALF); // a little wider than clock.twilight
    sample(e);

    // ---- key light: sun by day, moon by night ----
    keyIsMoon = e < KEY_SWITCH;
    let dir;
    if (!keyIsMoon) {
      dir = clock.sunDir;
      key.color.copy(sunC);
      key.intensity = si * THREE.MathUtils.smoothstep(e, KEY_SWITCH, 0.5 * DEG);
      key.shadow.intensity = 1;
    } else {
      dir = clock.moonDir;
      key.color.copy(moonColor);
      key.intensity = MOON_INTENSITY * THREE.MathUtils.smoothstep(-e, -KEY_SWITCH, 7 * DEG) * THREE.MathUtils.smoothstep(clock.moonDir.y, 0.0, 0.2);
      key.shadow.intensity = MOON_SHADOW;
    }
    // (the light is never switched off, it only shines with nothing: one light less is another shader for everything, and for the few seconds
    // between sun and moon, each dusk and dawn, the game made thirty of them: 4 s without a picture on a good card, many more on a small chip)
    dir = dir.y > 0.02 ? dir : tmpDir(dir);
    placeShadow(dir, camera);
    planShadow(dir, camera);

    // ---- ambient ----
    hemi.color.copy(hs);
    hemi.groundColor.copy(hg);

    // ---- sky + fog ----
    const glowK = THREE.MathUtils.smoothstep(e, -6 * DEG, 3 * DEG);
    U.glowColor.value.lerpColors(glowLo, glowHi, glowK);
    U.antiColor.value.setHex(ANTI_COLOR);
    U.zenith.value.copy(zen);
    U.horizon.value.copy(hor);
    U.below.value.copy(below);
    U.sunColor.value.copy(sunC);
    U.sunDir.value.copy(clock.sunDir);
    U.moonDir.value.copy(clock.moonDir);
    U.twilight.value = tw;
    U.glowLow.value = THREE.MathUtils.smoothstep(-e, 0, 10 * DEG);
    U.sunVis.value = THREE.MathUtils.smoothstep(e, -3 * DEG, 0);
    U.moonVis.value = THREE.MathUtils.smoothstep(clock.moonDir.y, -0.03, 0.02) * (0.3 + 0.7 * night);
    U.night.value = night; // the light of the city: src/town-glow.js
    U.starI.value = night * THREE.MathUtils.smoothstep(-e, 6 * DEG, 14 * DEG);
    sky.update(camera, clock.hours, renderer, clock.seconds, frozen);
    updateLook(clock);

    fog.color.copy(hor).lerp(tmp.copy(U.glowColor.value), FOG_GLOW * tw * 0.6);
    fog.near = FOG_DAY[0] + (FOG_NIGHT[0] - FOG_DAY[0]) * night;
    fog.far = FOG_DAY[1] + (FOG_NIGHT[1] - FOG_DAY[1]) * night;
    if (!topView && scene.fog !== fog) scene.fog = fog;

    // meshes added later by other systems (chunks, LOD, the player's character model)
    if (++frameNo % 60 === 0) for (const g of worldGroups()) enableNew(g);

    msAcc += performance.now() - t0;
    if (++msN >= 30) { ms = msAcc / msN; msAcc = 0; msN = 0; }
  }

  // never let the light come from below the horizon (it would light through the ground)
  const lowDir = new THREE.Vector3();
  function tmpDir(dir) { return lowDir.set(dir.x, 0.02, dir.z).normalize(); }

  return {
    update,
    stats() {
      return `sky: ${keyIsMoon ? 'moon' : 'sun'} ${key.intensity.toFixed(2)}  shadows ${shadowsOn ? `on ${sh.mapSize.x}px ${usual * 2}m${every > 1 ? ` every ${every} frames` : ''}` : 'off'}  ${ms.toFixed(3)} ms`;
    },
    get shadows() { return shadowsOn; },
    setShadows, setShadowBox,
    /** Half the side of the square round the player that has shadows (m), from now on. */
    setShadowReach(m = SHADOW_HALF) { const plain = half === usual; usual = m; if (plain) setShadowBox(); },
    /** The shadow map is drawn every n frames (1: every one), and at once when something jumps. */
    setShadowEvery(n) { every = n; age = Infinity; },
    /** More stands there now: the kept shadows are drawn anew with the next picture. */
    stillAgain() { stillDue = true; },
    /** Keep the shadows of what stands still (STILL), or draw them all each time. */
    setShadowStill(on) { still = !!on; stillDue = true; if (!still && stillMap) { stillMap.depthTexture?.dispose(); stillMap.dispose(); stillMap = null; } },
    /** now: this frame kept the shadow map; calls, triangles: what the last drawing of it took. */
    shadowKept: kept,
    /** Shadows for what joins the world after the sky. */
    adopt: (...groups) => { for (const g of groups) if (g) enableNew(g); },
    key, hemi, sky: sky.mesh, clouds: sky.clouds, fog,
  };
}
