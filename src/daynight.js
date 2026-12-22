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
import * as THREE from 'three';
import { createSky } from './sky.js';
import { FANCY } from './look.js';

// ---- Tunables ------------------------------------------------------------------------------
const DEG = Math.PI / 180;

// Keyframes by sun elevation (degrees). Mirrored for sunrise and sunset.
//   zen/hor/below: sky dome; fog follows `hor`.  hs/hg/hi: hemisphere sky, ground, intensity.
//   sun/si: sun colour and intensity (key light while the sun is up).
const KEYS = [
  { e: -90, zen: 0x03081a, hor: 0x111a33, below: 0x0b1222, hs: 0x4a5f96, hg: 0x1a1d2a, hi: 0.72, sun: 0xff6a2a, si: 0 },
  { e: -14, zen: 0x03081a, hor: 0x111a33, below: 0x0b1222, hs: 0x4a5f96, hg: 0x1a1d2a, hi: 0.72, sun: 0xff6a2a, si: 0 },
  { e: -7,  zen: 0x0b1634, hor: 0x2b3256, below: 0x151a2c, hs: 0x56679c, hg: 0x22232e, hi: 0.85, sun: 0xff6a2a, si: 0 },
  { e: -3,  zen: 0x1d2e5c, hor: 0x6c5f78, below: 0x2c2a38, hs: 0x7480b0, hg: 0x3a3438, hi: 1.05, sun: 0xff6a2a, si: 0 },
  { e: 0,   zen: 0x34528c, hor: 0xc8988a, below: 0x5a5058, hs: 0x9aa0c4, hg: 0x5a4c44, hi: 1.1, sun: 0xff7a38, si: 0.15 },
  { e: 4,   zen: 0x3e6aac, hor: 0xecb48c, below: 0x8a7c74, hs: 0xb4b8d4, hg: 0x86705a, hi: 0.95, sun: 0xff9448, si: 1.15 },
  { e: 10,  zen: 0x4f86c8, hor: 0xead0b4, below: 0xb0aaa0, hs: 0xc8d4ec, hg: 0xa49278, hi: 1.15, sun: 0xffb46c, si: 1.55 },
  { e: 22,  zen: 0x6aa2d8, hor: 0xdde4e8, below: 0xc6c8c4, hs: 0xd8e6fa, hg: 0xb3aa98, hi: 1.4, sun: 0xffe0b8, si: 1.6 },
  { e: 40,  zen: 0x6fa8dc, hor: 0xdcebf5, below: 0xccd4d6, hs: 0xdfefff, hg: 0xb9b3a4, hi: 1.5, sun: 0xfff3dc, si: 1.6 },
  { e: 90,  zen: 0x6fa8dc, hor: 0xdcebf5, below: 0xccd4d6, hs: 0xdfefff, hg: 0xb9b3a4, hi: 1.5, sun: 0xfff3dc, si: 1.6 },
];
const GLOW_COLOR = 0xff8a3c;     // sunset glow on the sun's side of the horizon
const GLOW_COLOR_LOW = 0xd2504a; // ...as the sun sinks below
const ANTI_COLOR = 0xb08aa8;     // pinkish band opposite the sun
const FOG_GLOW = 0.3;            // how much of the sunset glow the (uniform) fog picks up
const TWILIGHT_HALF = 17 * DEG;  // sky glow fades out this far from the horizon
const FOG_DAY = [500, 2600];     // near, far (m)
const FOG_NIGHT = [400, 2300];

const MOON_COLOR = 0x9fb6ff;
const MOON_INTENSITY = 0.55;
const KEY_SWITCH = -2 * DEG;     // the key light swaps from sun to moon at this sun elevation
const MOON_SHADOW = 0.55;        // moon shadows are paler

const SHADOW_MAP = 2048;         // texels
const SHADOW_HALF = 130;         // m: the shadow box is 260 m across (0.13 m a texel)
const SHADOW_AHEAD = 40;         // m: box centre is pushed this far ahead of the camera
const SHADOW_DIST = 1200;        // m: light camera distance from the box centre
const SHADOW_BIAS = -0.00003;
const SHADOW_NORMAL_BIAS = 0.09;
const SHADOW_RADIUS = FANCY ? 2.6 : 1.6;
const LOOK_SUN = 3.0;             // ?look=: the sun over the game's own; the sky's light then comes from the picture of the sky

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
  const g = mesh.geometry;
  if (!g.boundingBox) g.computeBoundingBox();
  box.copy(g.boundingBox);
  return box.max.y - box.min.y < 0.35; // pavement, markings: casting them only costs and causes acne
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

export function createDayNight(ctx) {
  const { scene, renderer, params, clock } = ctx;
  const lin = (hex) => new THREE.Color(hex); // ColorManagement converts sRGB hex to linear
  const keys = KEYS.map((k) => ({
    e: k.e * DEG, zen: lin(k.zen), hor: lin(k.hor), below: lin(k.below),
    hs: lin(k.hs), hg: lin(k.hg), hi: k.hi, sun: lin(k.sun), si: k.si,
  }));
  const glowHi = lin(GLOW_COLOR), glowLo = lin(GLOW_COLOR_LOW), moonColor = lin(MOON_COLOR);

  // fog: our own object; main.js nulls scene.fog in ?view=top, we put it back otherwise
  const fog = new THREE.Fog(0xdcebf5, FOG_DAY[0], FOG_DAY[1]);
  scene.fog = fog;
  const topView = params.get('view') === 'top';

  const hemi = new THREE.HemisphereLight(0xdfefff, 0xb9b3a4, 1.5);
  hemi.name = 'daynight-hemi';
  scene.add(hemi);

  const probe = FANCY ? new THREE.LightProbe() : null; // which side the sky is brighter on
  if (probe) scene.add(probe);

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
    shadowsOn = on;
    renderer.shadowMap.enabled = on;
    key.castShadow = on;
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
  const help = typeof document !== 'undefined' && document.getElementById('help');
  if (help && !help.dataset.daynight) {
    help.dataset.daynight = '1';
    help.textContent += ' · [ ] time · \\ day speed · O shadows';
  }

  // ---- per-frame state ----
  const zen = new THREE.Color(), hor = new THREE.Color(), below = new THREE.Color();
  const hs = new THREE.Color(), hg = new THREE.Color(), sunC = new THREE.Color(), tmp = new THREE.Color();
  const center = new THREE.Vector3(), fwd = new THREE.Vector3(), lx = new THREE.Vector3(), ly = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  let si = 0, ms = 0, msN = 0, msAcc = 0, frameNo = 0, keyIsMoon = false;

  function sample(e) {
    let i = 1;
    while (i < keys.length - 1 && keys[i].e < e) i++;
    const a = keys[i - 1], b = keys[i];
    const t = THREE.MathUtils.clamp((e - a.e) / (b.e - a.e), 0, 1);
    zen.lerpColors(a.zen, b.zen, t); hor.lerpColors(a.hor, b.hor, t); below.lerpColors(a.below, b.below, t);
    hs.lerpColors(a.hs, b.hs, t); hg.lerpColors(a.hg, b.hg, t); sunC.lerpColors(a.sun, b.sun, t);
    hemi.intensity = a.hi + (b.hi - a.hi) * t;
    si = a.si + (b.si - a.si) * t;
  }

  function placeShadow(dir, camera) {
    // box centre: the focus, nudged ahead of the camera; snapped to whole texels in light space
    camera.getWorldDirection(fwd).setY(0);
    if (fwd.lengthSq() > 1e-6) fwd.normalize().multiplyScalar(SHADOW_AHEAD);
    center.copy(ctx.focus).add(fwd).setY(0);
    lx.crossVectors(up, dir).normalize();
    ly.crossVectors(dir, lx);
    const texel = (2 * SHADOW_HALF) / SHADOW_MAP;
    const u = center.dot(lx), v = center.dot(ly);
    center.addScaledVector(lx, Math.round(u / texel) * texel - u).addScaledVector(ly, Math.round(v / texel) * texel - v);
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
    key.visible = key.intensity > 0.001;
    placeShadow(dir.y > 0.02 ? dir : tmpDir(dir), camera);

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
    U.starI.value = night * THREE.MathUtils.smoothstep(-e, 6 * DEG, 14 * DEG);
    sky.update(camera, clock.hours);

    if (FANCY) lookLight(c);
    fog.color.copy(hor).lerp(tmp.copy(U.glowColor.value), FOG_GLOW * tw * 0.6);
    fog.near = FOG_DAY[0] + (FOG_NIGHT[0] - FOG_DAY[0]) * night;
    fog.far = FOG_DAY[1] + (FOG_NIGHT[1] - FOG_DAY[1]) * night;
    if (FANCY) { fog.color.copy(ctx.lookSky.light.horizon); fog.near = 60; fog.far = 2100; }
    if (!topView && scene.fog !== fog) scene.fog = fog;

    // meshes added later by other systems (chunks, LOD, the player's character model)
    if (++frameNo % 60 === 0) for (const g of worldGroups()) enableNew(g);

    msAcc += performance.now() - t0;
    if (++msN >= 30) { ms = msAcc / msN; msAcc = 0; msN = 0; }
  }

  // ?look=: the light of the sky as its picture has it, and what the ground throws back up
  const e0 = () => clock.sunElevation;
  function lookLight(c) {
    if (!keyIsMoon) key.intensity *= LOOK_SUN;
    ctx.lookSky.update(clock, U, c.camera);
    const { up, move } = ctx.lookSky.light, sin = Math.max(0, clock.sunDir.y), k = keyIsMoon ? 0 : key.intensity * sin * 0.6;
    hemi.intensity = 1;
    // the eye takes most of the blue out of a shadow, so the sky's light is half way to white
    for (const c of [up, move[0], move[1]]) { const l = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; c.r += (l - c.r) * 0.65; c.g += (l - c.g) * 0.65; c.b += (l - c.b) * 0.65; c.multiplyScalar(1 + 0.4 * THREE.MathUtils.smoothstep(e0(), 0, 0.2)); }
    hemi.color.copy(up);
    hemi.groundColor.setRGB((up.r + k * sunC.r) * 0.23, (up.g + k * sunC.g) * 0.215, (up.b + k * sunC.b) * 0.19);
    const m = 0.5 / 1.023328, co = probe.sh.coefficients;
    co[3].set(move[0].r * m, move[0].g * m, move[0].b * m);
    co[2].set(move[1].r * m, move[1].g * m, move[1].b * m);
  }

  // never let the light come from below the horizon (it would light through the ground)
  const lowDir = new THREE.Vector3();
  function tmpDir(dir) { return lowDir.set(dir.x, 0.02, dir.z).normalize(); }

  return {
    update,
    stats() {
      return `sky: ${keyIsMoon ? 'moon' : 'sun'} ${key.intensity.toFixed(2)}  shadows ${shadowsOn ? `on ${SHADOW_MAP}px ${SHADOW_HALF * 2}m` : 'off'}  ${ms.toFixed(3)} ms`;
    },
    get shadows() { return shadowsOn; },
    setShadows,
    key, hemi, sky: sky.mesh, fog,
  };
}
