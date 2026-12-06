// The player: a third-person character, WASD + mouse-orbit camera, moved through
// src/collision.js. Flat ground at y = 0, no jumping, no physics engine.
//
// What is drawn is a procedural person from src/character.js (C cycles through the preset looks in
// LOOKS; the choice is remembered). It is built in code, so it is there from the first frame; the
// capsule below only stands in if building it ever fails.
//
// World frame (src/frame.js): metres, +x east, +y up, north is -z.
//
// YAW CONVENTION (shared with src/collision.js): yaw is a rotation about +y, the same number you
// would put in Object3D.rotation.y. yaw 0 looks toward -z (north). Positive yaw turns left,
// counter-clockwise seen from above (north -> west -> south -> east). So
//     forward(yaw) = (-sin yaw, 0, -cos yaw)      yaw toward a direction (dx, dz) = atan2(-dx, -dz)
// Whatever is drawn must therefore face -z in its own space (the capsule's visor does, and
// src/character.js turns its models to).
//
// CAMERA: it orbits a focus point at the player's chest. camYaw is the direction the camera
// LOOKS, same convention as above, so the camera sits behind the focus at -forward(camYaw).
// camPitch is how far the camera is raised above the horizon through the focus, in radians:
// 0 = level behind the player, positive = higher and looking down, negative = lower, looking up.
// Mouse right turns the view right (camYaw decreases); mouse up looks up (camPitch decreases).
//
// Controls: WASD / arrow keys move relative to the camera, Shift runs, C changes character, click
// the canvas to capture the mouse (pointer lock; Esc releases it), or hold a mouse button and drag
// when the lock is not available, wheel zooms.

import * as THREE from 'three';
import { CHARACTER_NAMES, DEFAULT_CHARACTER, createBlobShadow, createCharacter } from './character.js';

// ---- Tunables ------------------------------------------------------------------------------
// The gait (src/character.js gaitRate) walks up to about 2 m/s and runs from about 2.7 m/s, with
// the stride and cadence of a real person at each speed, so any speed animates correctly. At
// 3 m/s (W) that is a light jog; a visible walk needs WALK_SPEED <= 2 (tools/test_collision.mjs
// expects W to reach the chapel within 8 s, which 2 m/s does not).
export const WALK_SPEED = 3;       // m/s
export const RUN_SPEED = 6;        // m/s, with Shift
export const PLAYER_HEIGHT = 1.75; // m
export const PLAYER_RADIUS = 0.35; // m: the capsule, and the collision circle
const ACCEL = 30;                  // m/s^2 toward the wanted velocity while a key is held
const DECEL = 40;                  // m/s^2 back to rest once the keys are released
const TURN_RATE = 14;              // 1/s: how fast the body swings round to face its motion
const BODY_COLOR = 0xcc0000;
const TRIM_COLOR = 0x2b2f36;

const CAM_FOCUS_HEIGHT = 1.45;     // the orbit centre, above the feet
const CAM_DISTANCE = 5;            // boom length at start (a person of real proportions reads well from here)
const CAM_MIN_DISTANCE = 2;
const CAM_MAX_DISTANCE = 40;
const CAM_PITCH = 0.3;             // radians at start
const CAM_MIN_PITCH = -0.45;       // looking up from below chest height
const CAM_MAX_PITCH = 1.4;         // almost straight down
const CAM_MIN_Y = 0.35;            // the camera never goes lower than this above the ground
const CAM_MOUSE_SENS = 0.0024;     // radians per pixel of mouse travel
const CAM_WHEEL_SENS = 0.0012;     // zoom factor exponent per wheel pixel
const CAM_LOOK_RATE = 45;          // 1/s smoothing of the orbit angles (high: nearly direct)
const CAM_FOLLOW_RATE = 14;        // 1/s smoothing of the focus following the player
const CAM_ZOOM_RATE = 10;          // 1/s smoothing of wheel zoom
const CAM_BOOM_OUT_RATE = 5;       // 1/s: how fast the boom grows back after a wall let go
const CAM_BOOM_STEP = 0.25;        // m: sampling step of the boom-vs-buildings test
const CAM_WALL_GAP = 0.45;         // m kept between the camera and the wall that shortened it
const HIDE_BODY_WITHIN = 0.8;      // hide the character when the camera is this close to the focus (it would be inside the head and shoulders)
const CHARACTER_STORAGE_KEY = 'busimulator.character';
// --------------------------------------------------------------------------------------------

const KEY_FORWARD = ['KeyW', 'ArrowUp'];
const KEY_BACK = ['KeyS', 'ArrowDown'];
const KEY_LEFT = ['KeyA', 'ArrowLeft'];
const KEY_RIGHT = ['KeyD', 'ArrowRight'];
const KEY_RUN = ['ShiftLeft', 'ShiftRight'];
const KEY_NEXT_CHARACTER = 'KeyC';
const GAME_KEYS = new Set([...KEY_FORWARD, ...KEY_BACK, ...KEY_LEFT, ...KEY_RIGHT, ...KEY_RUN]);

const wrapAngle = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

/** The stand-in character: a capsule facing -z, with a visor and a backpack to show its front. */
function buildCapsule() {
  const g = new THREE.Group();
  g.name = 'player-capsule';
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(PLAYER_RADIUS, PLAYER_HEIGHT - 2 * PLAYER_RADIUS, 6, 16),
    new THREE.MeshLambertMaterial({ color: BODY_COLOR, flatShading: true }),
  );
  body.position.y = PLAYER_HEIGHT / 2;
  const trim = new THREE.MeshLambertMaterial({ color: TRIM_COLOR, flatShading: true });
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.16), trim);
  visor.position.set(0, PLAYER_HEIGHT - 0.36, -PLAYER_RADIUS + 0.02);
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.5, 0.18), trim);
  pack.position.set(0, PLAYER_HEIGHT * 0.58, PLAYER_RADIUS + 0.03);
  g.add(body, visor, pack);
  return g;
}

/**
 * @param {{ scene: THREE.Scene, camera: THREE.PerspectiveCamera, domElement: HTMLElement,
 *           collision: { resolve: Function, pointInSolid?: Function, bounds: object } }} options
 * @returns {{ object: THREE.Group, visual: THREE.Object3D, position: THREE.Vector3, yaw: number,
 *             update(dt: number): void, teleport(x: number, z: number, yaw?: number): void,
 *             setCharacter(name: string): Promise<boolean>, nextCharacter(): Promise<boolean>,
 *             characterReady: Promise<boolean> }}
 */
export function createPlayer({ scene, camera, domElement, collision }) {
  const doc = domElement.ownerDocument;
  const win = doc.defaultView;

  // object: position and facing only. What is drawn is its child `visual` (the capsule, then a
  // character's model: setVisual() swaps them) plus the blob shadow, which stays flat on the
  // ground while the visual leans and hops.
  const object = new THREE.Group();
  object.name = 'player';
  const capsule = buildCapsule();
  let visual = capsule;
  const shadow = createBlobShadow();
  object.add(visual, shadow.mesh);
  scene.add(object);
  // With the sun's shadow map on, the character casts a real shadow: fade the blob out just before
  // it is drawn (setLift() puts the opacity back every frame, so turning shadows off restores it).
  shadow.mesh.onBeforeRender = (renderer) => { if (renderer.shadowMap.enabled) shadow.mesh.material.opacity = 0; };

  const pos = object.position;
  const vel = new THREE.Vector2(); // x, z in m/s
  let yaw = 0;
  let turnRate = 0;                // rad/s, how fast the body is swinging round right now

  let camYaw = 0, camPitch = CAM_PITCH;          // smoothed
  let lookYaw = 0, lookPitch = CAM_PITCH;        // where the mouse has put them
  let camDistance = CAM_DISTANCE, zoom = CAM_DISTANCE;
  let boom = CAM_DISTANCE;
  const focus = new THREE.Vector3();
  const dir = new THREE.Vector3();

  // ---- input ---------------------------------------------------------------------------------
  const keys = new Set();
  let dragging = false;
  const held = (codes) => codes.some((c) => keys.has(c));
  const isLocked = () => doc.pointerLockElement === domElement;
  const typingIn = (el) => !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? ''));

  function onKeyDown(e) {
    if (!GAME_KEYS.has(e.code) && e.code !== KEY_NEXT_CHARACTER) return;
    // Leave the keyboard alone when it is being used for something else: typing in a field, or a
    // browser shortcut (Ctrl+W, Cmd+S, Alt+Left ...).
    if (typingIn(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === KEY_NEXT_CHARACTER) { if (!e.repeat) nextCharacter(); return; }
    if (e.code.startsWith('Arrow')) e.preventDefault(); // would scroll the page
    if (!e.repeat) keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
    // macOS swallows the keyup of keys released while Cmd is down
    if (e.code === 'MetaLeft' || e.code === 'MetaRight') keys.clear();
  }
  function releaseAll() { keys.clear(); dragging = false; }
  function onVisibility() { if (doc.hidden) releaseAll(); }

  function requestLock() {
    if (isLocked() || !domElement.requestPointerLock) return;
    try {
      const p = domElement.requestPointerLock();
      if (p && typeof p.catch === 'function') p.catch(() => {}); // refused: dragging still works
    } catch { /* refused */ }
  }
  function onMouseDown(e) {
    if (e.button !== 0 && e.button !== 2) return;
    dragging = true;
    requestLock();
  }
  function onMouseUp() { dragging = false; }
  function onMouseMove(e) {
    if (!isLocked() && !dragging) return;
    // some browsers report one huge delta when the lock engages or the pointer warps
    const dx = clamp(e.movementX || 0, -150, 150), dy = clamp(e.movementY || 0, -150, 150);
    lookYaw -= dx * CAM_MOUSE_SENS;
    lookPitch = clamp(lookPitch + dy * CAM_MOUSE_SENS, CAM_MIN_PITCH, CAM_MAX_PITCH);
  }
  function onWheel(e) {
    e.preventDefault();
    const px = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaMode === 2 ? e.deltaY * 400 : e.deltaY;
    zoom = clamp(zoom * Math.exp(clamp(px, -300, 300) * CAM_WHEEL_SENS), CAM_MIN_DISTANCE, CAM_MAX_DISTANCE);
  }
  function onContextMenu(e) { e.preventDefault(); } // right-drag orbits

  win.addEventListener('keydown', onKeyDown);
  win.addEventListener('keyup', onKeyUp);
  win.addEventListener('blur', releaseAll);
  doc.addEventListener('visibilitychange', onVisibility);
  domElement.addEventListener('mousedown', onMouseDown);
  win.addEventListener('mouseup', onMouseUp);
  doc.addEventListener('mousemove', onMouseMove);
  domElement.addEventListener('wheel', onWheel, { passive: false });
  domElement.addEventListener('contextmenu', onContextMenu);

  // ---- movement --------------------------------------------------------------------------------
  /** Move the collision circle by (dx, dz) in steps of at most half a radius, so a long frame cannot tunnel. */
  function moveBy(dx, dz) {
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-7) return false;
    const steps = Math.min(200, Math.max(1, Math.ceil(dist / (PLAYER_RADIUS * 0.5))));
    let hit = false;
    for (let i = 0; i < steps; i++) {
      const r = collision.resolve(pos.x + dx / steps, pos.z + dz / steps, PLAYER_RADIUS, 0, PLAYER_HEIGHT); // 2D: as from the street
      pos.x = r.x; pos.z = r.z;
      if (r.hit) hit = true;
    }
    return hit;
  }

  function updateMovement(dt) {
    // wish direction from the keys, relative to where the camera looks
    const ix = (held(KEY_RIGHT) ? 1 : 0) - (held(KEY_LEFT) ? 1 : 0);
    const iz = (held(KEY_FORWARD) ? 1 : 0) - (held(KEY_BACK) ? 1 : 0);
    let wantX = 0, wantZ = 0;
    const moving = ix !== 0 || iz !== 0;
    if (moving) {
      const n = 1 / Math.hypot(ix, iz);
      const s = Math.sin(lookYaw), c = Math.cos(lookYaw);
      // forward = (-s, -c), right = (c, -s)
      const speed = held(KEY_RUN) ? RUN_SPEED : WALK_SPEED;
      wantX = (-s * iz + c * ix) * n * speed;
      wantZ = (-c * iz - s * ix) * n * speed;
    }
    // accelerate toward it
    const dvx = wantX - vel.x, dvz = wantZ - vel.y;
    const dv = Math.hypot(dvx, dvz);
    const maxDv = (moving ? ACCEL : DECEL) * dt;
    if (dv <= maxDv) vel.set(wantX, wantZ);
    else { vel.x += (dvx / dv) * maxDv; vel.y += (dvz / dv) * maxDv; }

    const speed = vel.length();
    if (speed > 1e-4) {
      const x0 = pos.x, z0 = pos.z;
      if (moveBy(vel.x * dt, vel.y * dt)) {
        // keep only the velocity that actually happened: no pushing into walls, no speed stored up
        const ax = (pos.x - x0) / dt, az = (pos.z - z0) / dt;
        const a = Math.hypot(ax, az);
        const k = a > speed ? speed / a : 1;
        vel.set(ax * k, az * k);
      }
    }
    // face the direction of travel
    const yaw0 = yaw;
    if (vel.lengthSq() > 0.09) {
      const target = Math.atan2(-vel.x, -vel.y);
      yaw = wrapAngle(yaw + wrapAngle(target - yaw) * damp(TURN_RATE, dt));
    }
    object.rotation.y = yaw;
    turnRate = wrapAngle(yaw - yaw0) / dt;
  }

  // ---- character -------------------------------------------------------------------------------
  // One body at a time; switching looks rebuilds nothing but the look (colours, build, overlays).
  // If the character cannot be built, whatever is shown (the capsule at first) stays.
  let character = null;            // the one shown: { object, update, lift, dispose } or null
  let characterName = null;        // its name
  let wantedName = null;           // the one asked for last (shown, or still loading)
  let loadId = 0;                  // only the latest request may take the stage
  let disposed = false;
  const storage = (() => { try { return win.localStorage ?? null; } catch { return null; } })();
  const stored = (() => { try { return storage?.getItem(CHARACTER_STORAGE_KEY) ?? null; } catch { return null; } })();

  /** Show the preset look called `name` (see CHARACTER_NAMES). Resolves true once it is on screen. */
  async function setCharacter(name) {
    if (!CHARACTER_NAMES.includes(name) || disposed) return false;
    wantedName = name;
    try { storage?.setItem(CHARACTER_STORAGE_KEY, name); } catch { /* private mode, full, ... */ }
    if (name === characterName) return true;
    loadId++;
    try {
      if (character) character.setLook(name);
      else {
        character = createCharacter(name);
        character.update(1e-3, { speed: vel.length(), turnRate: 0 }); // in pose before it is first drawn
        setVisual(character.object);
      }
    } catch (err) {
      console.warn(`character ${name} could not be built:`, err);
      wantedName = characterName;
      return false;
    }
    characterName = name;
    return true;
  }
  /** C: the next preset, counted from the one asked for last. */
  function nextCharacter() {
    const i = CHARACTER_NAMES.indexOf(wantedName ?? characterName ?? DEFAULT_CHARACTER);
    return setCharacter(CHARACTER_NAMES[(i + 1) % CHARACTER_NAMES.length]);
  }
  function updateCharacter(dt) {
    character?.update(dt, { speed: vel.length(), turnRate });
    shadow.setLift(character?.lift ?? 0);
  }

  // ---- camera ----------------------------------------------------------------------------------
  /**
   * How far the boom can reach from the focus along `dir` before the camera would be inside a
   * building (or under the ground): walk out in steps, stop at the first blocked sample, bisect,
   * and keep CAM_WALL_GAP in front of the wall. With a wall right behind the player the answer
   * can be 0: the camera then sits at the focus, inside the (hidden) character.
   */
  function freeBoom(wanted) {
    let limit = wanted;
    if (dir.y < -1e-4) limit = Math.min(limit, Math.max(0, (focus.y - CAM_MIN_Y) / -dir.y));
    if (!collision.pointInSolid) return limit;
    const blocked = (s) => collision.pointInSolid(focus.x + dir.x * s, focus.y + dir.y * s, focus.z + dir.z * s);
    if (blocked(0)) return 0;
    let reach = limit, free = 0;
    for (let s = CAM_BOOM_STEP; ; s += CAM_BOOM_STEP) {
      const t = Math.min(s, limit + CAM_WALL_GAP);
      if (blocked(t)) {
        let lo = free, hi = t;
        for (let i = 0; i < 6; i++) { const mid = (lo + hi) / 2; if (blocked(mid)) hi = mid; else lo = mid; }
        reach = Math.max(0, Math.min(limit, lo - CAM_WALL_GAP));
        break;
      }
      free = t;
      if (t >= limit + CAM_WALL_GAP) break;
    }
    // a corner thinner than the sampling step can still hold the end point
    while (reach > 0 && blocked(reach)) reach = Math.max(0, reach - CAM_BOOM_STEP);
    return reach;
  }

  function updateCamera(dt, snap = false) {
    const kLook = snap ? 1 : damp(CAM_LOOK_RATE, dt);
    camYaw += wrapAngle(lookYaw - camYaw) * kLook;
    camPitch += (lookPitch - camPitch) * kLook;
    camDistance += (zoom - camDistance) * (snap ? 1 : damp(CAM_ZOOM_RATE, dt));

    const fx = pos.x, fy = pos.y + CAM_FOCUS_HEIGHT, fz = pos.z;
    if (snap) focus.set(fx, fy, fz);
    else {
      const k = damp(CAM_FOLLOW_RATE, dt);
      focus.x += (fx - focus.x) * k; focus.y += (fy - focus.y) * k; focus.z += (fz - focus.z) * k;
      // the lagging focus must not cut a corner through a building: the player's own chest never does
      if (collision.pointInSolid?.(focus.x, focus.y, focus.z)) focus.set(fx, fy, fz);
    }

    // from the focus back to the camera: -forward(camYaw), raised by the pitch
    const cp = Math.cos(camPitch);
    dir.set(Math.sin(camYaw) * cp, Math.sin(camPitch), Math.cos(camYaw) * cp);

    const reach = freeBoom(camDistance);
    // pull in at once (never show the inside of a wall), let out gently
    boom = snap || reach < boom ? reach : boom + (reach - boom) * damp(CAM_BOOM_OUT_RATE, dt);
    if (boom !== reach && collision.pointInSolid?.(focus.x + dir.x * boom, focus.y + dir.y * boom, focus.z + dir.z * boom)) boom = reach;

    camera.position.set(focus.x + dir.x * boom, focus.y + dir.y * boom, focus.z + dir.z * boom);
    // Same as lookAt(focus), but well defined when the boom is 0.
    camera.rotation.set(-camPitch, camYaw, 0, 'YXZ');
    visual.visible = boom > HIDE_BODY_WITHIN;
  }

  // ---- api -------------------------------------------------------------------------------------
  // The height of the ground under the player (platforms, steps), from setGround(); eased so a
  // kerb or a ramp never pops.
  let groundAt = null;
  const GROUND_RATE = 14;          // 1/s
  function followGround(dt) {
    if (!groundAt) return;
    const g = groundAt(pos.x, pos.z), d = g - pos.y;
    pos.y = Math.abs(d) < 0.002 ? g : pos.y + d * (1 - Math.exp(-GROUND_RATE * dt));
  }

  function update(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1);
    updateMovement(dt);
    followGround(dt);
    updateCharacter(dt);
    updateCamera(dt);
  }

  /** Put the player at (x, z) (pushed out of any wall), facing `yaw`, camera straight behind. */
  function teleport(x, z, newYaw = yaw) {
    const r = collision.resolve(x, z, PLAYER_RADIUS, 0, PLAYER_HEIGHT);
    pos.set(r.x, groundAt ? groundAt(r.x, r.z) : pos.y, r.z);
    vel.set(0, 0);
    yaw = wrapAngle(newYaw);
    turnRate = 0;
    object.rotation.y = yaw;
    lookYaw = camYaw = yaw;
    updateCamera(0, true);
  }

  /** Swap what is drawn for another model (it must face -z, feet at y = 0). */
  function setVisual(model) {
    if (model === visual) return;
    model.visible = visual.visible; // hidden while the camera is inside it, whichever it is
    object.remove(visual);
    visual = model;
    object.add(visual);
    api.visual = visual;
  }

  function dispose() {
    win.removeEventListener('keydown', onKeyDown);
    win.removeEventListener('keyup', onKeyUp);
    win.removeEventListener('blur', releaseAll);
    doc.removeEventListener('visibilitychange', onVisibility);
    domElement.removeEventListener('mousedown', onMouseDown);
    win.removeEventListener('mouseup', onMouseUp);
    doc.removeEventListener('mousemove', onMouseMove);
    domElement.removeEventListener('wheel', onWheel);
    domElement.removeEventListener('contextmenu', onContextMenu);
    scene.remove(object);
    disposed = true;
    loadId++;
    character?.dispose();
    character = null;
    shadow.dispose();
    capsule.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  }

  const api = {
    object,
    visual,
    position: pos,
    update,
    teleport,
    setVisual,
    dispose,
    radius: PLAYER_RADIUS,
    height: PLAYER_HEIGHT,
    get yaw() { return yaw; },
    set yaw(v) { yaw = wrapAngle(v); object.rotation.y = yaw; },
    /** Current speed over the ground, m/s. */
    get speed() { return vel.length(); },
    /** Where the camera looks (same convention as yaw) and how high it sits, radians. */
    get cameraYaw() { return camYaw; },
    get cameraPitch() { return camPitch; },
    /** The animated character on screen (src/character.js), or null while the capsule stands in. */
    get character() { return character; },
    get characterName() { return characterName; },
    setCharacter,
    nextCharacter,
    /** Resolves true when the first character is on screen, false if the capsule stays. */
    characterReady: null,
    /** Put the character in an idle pose ('auto' = stand / walk / run from speed; 'wait', 'phone', 'sit', 'ride'). */
    setPose(name) { character?.setPose(name); },
    /** Walk on raised ground: fn(x, z) -> height (src/people-places.js groundY). null: flat. */
    setGround(fn) { groundAt = fn; if (fn) pos.y = fn(pos.x, pos.z); },
    /** Move by (dx, dz) through collision, as normal movement does (e.g. pushed out of other bodies). Camera and facing are left alone. */
    displace(dx, dz) { moveBy(dx, dz); },
  };
  updateCamera(0, true);
  api.characterReady = setCharacter(CHARACTER_NAMES.includes(stored) ? stored : DEFAULT_CHARACTER);
  return api;
}
