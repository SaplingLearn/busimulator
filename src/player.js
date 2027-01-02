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
// Controls: WASD moves relative to the camera, the arrow keys look around, Shift runs, C changes character, click
// the canvas to capture the mouse (pointer lock; Esc releases it), or hold a mouse button and drag
// when the lock is not available, wheel zooms. E next to a parked bike gets on it, E again gets off.
//
// JUMPING: Space hops, or takes him over something low that is ahead, a bench, a railing, a hedge (src/leap.js). On foot only.
//
// FLYING (canFly: from the start in the development server, else once src/cheat.js has heard its word): F, or Space twice, takes off and lets go
// again. W flies where one looks, up and down too (level in the usual view), S the other way; Space rises, Shift sinks, W twice flies fast.
// Buildings stay solid; coming down with Shift onto ground one can stand on ends it.
//
// THE CAR: any parked car can be driven. All of it is in src/driving.js, which gets the inside of this file that it
// needs through setCar(); while it is `on` it moves the player, and what is on foot or on the bike rests.
//
// THE BICYCLE: the player rides one of the parked bikes that src/parked-bikes.js draws (setBikes()), so
// it costs no draw call: the same instance is rolled out of its rack, ridden, and left on its
// stand wherever the player gets off (and can be taken again). Getting on is animated
// (src/character.js poseMount): walk to the bike's left side while it is rolled out, swing the
// right leg over, and wait astride with a foot down until the first pedal stroke. On the bike W
// pedals, A and D turn the handlebars as far as its speed allows, S brakes and then rolls it back; looking round steers nothing
// (owner, 30 December 2026), and a second later the view swings back behind the bike, as in the car. It rolls to a stop when no key is held. How fast that
// goes on which kind of bike, uphill, downhill, with a motor: src/bike-pace.js.

import * as THREE from 'three';
import { CHARACTER_NAMES, DEFAULT_CHARACTER, LOOKS, MOUNT_BACK, MOUNT_SIDE, EYE_HEIGHT, REFERENCE_HEIGHT, RIDE, createBlobShadow, createCharacter, lensRoom } from './character.js';
import { lensWay } from './lens-way.js';
import { GLB_STEP_RISE } from './collision.js';
import { footing as footingAt, landY } from './land.js';
import { createCameraWay } from './camera-way.js';
import { BIKE_KINDS } from './bicycle-models.js';
import { BIKE_OPT } from './bicycle.js';
import { cue } from './sound-cue.js';
import { createLeap } from './leap.js';
import { BIKE_PACES, PACE, createRide, feelGrade, paceOf, turnLimit } from './bike-pace.js';

// ---- Tunables ------------------------------------------------------------------------------
// The gait (src/character.js gaitRate) walks up to about 2 m/s and runs from about 2.7 m/s, with
// the stride and cadence of a real person at each speed, so any speed animates correctly. At
// 3 m/s (W) that is a light jog; a visible walk needs WALK_SPEED <= 2 (tools/test_collision.mjs
// expects W to reach the chapel within 8 s, which 2 m/s does not).
export const WALK_SPEED = 3;       // m/s
export const RUN_SPEED = 6;        // m/s, with Shift
// At its natural step rate the jog of W is a long float that looks like slow motion from behind:
// the player takes quicker, shorter steps than the crowd does at the same speed.
const WALK_QUICK = 1.25, RUN_QUICK = 1.1; // times the natural step rate, at WALK_SPEED and RUN_SPEED
export const PLAYER_HEIGHT = 1.75; // m
export const PLAYER_RADIUS = 0.35; // m: the capsule, and the collision circle
const PUSH_EASE = 3;               // m/s: how much faster than its own pace a body in the way may push the player out
export const STEP_UP = 0.25;       // m: the highest step taken in one go (a kerb, a low platform); higher edges stop the
                                   // player from below and are hopped down from above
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
const CAM_MOUSE_SENS = 0.0024;     // radians per pixel of mouse travel
const CAM_WHEEL_SENS = 0.0012;     // zoom factor exponent per wheel pixel
const CAM_KEY_YAW = 2.2;           // rad/s the view turns while the left or right arrow is held
const CAM_KEY_PITCH = 1.2;         // rad/s up and down
const CAM_KEY_RATE = 12;           // 1/s: how fast that turning starts and stops
const CAM_LOOK_RATE = 45;          // 1/s smoothing of the orbit angles (high: nearly direct)
const CAM_FOLLOW_RATE = 14;        // 1/s smoothing of the focus following the player
const CAM_GLIDE = 1.4, CAM_GLIDE_RATE = 2.5; // s and 1/s: the first moments after the start menu
const CAM_ZOOM_RATE = 10;          // 1/s smoothing of wheel zoom
const CAM_ROOM_TIME = 1.1;         // s: from the boom outdoors to the one in a room, and back
const CAM_DUCK_STEP = 0.09, CAM_DUCK_AHEAD = 0.1, CAM_DUCK_RATE = 12; // rad, rad, 1/s: under the head of a doorway
const CAM_ROOM_OUT_RATE = 4;       // 1/s: how fast the boom grows back in a room after a wall let go
const CAM_AHEAD = 0.3, CAM_AHEAD_OUT = 0.45, CAM_AHEAD_TURN = 0.9, CAM_AHEAD_RATE = 14; // s in a room and outdoors, rad at most, 1/s: a wall is seen coming so long before
const CAM_CLOSE = 6;               // m/s: outdoors it comes in that fast without haste, so a wall that is seen coming counts only when it has to begin
const CAM_AHEAD_IN = 14, CAM_AHEAD_LEAST = 1.15; // 1/s towards it, m: never closer than that before it has to be
const CAM_FOLK = 0.9, CAM_FOLK_KEEP = 1.6; // m round the lens in which people melt away; m before the player where nobody does, himself the least
const CAM_MELT = 3.2, CAM_MELT_KEEP = 1; // m before the lens in which a sign or a shelter melts away (src/lens-way.js); m before the player where nothing does
const MELT_BODY_WITHIN = 1.05;     // from here on the character melts away
const HIDE_BODY_WITHIN = 0.65;     // hide the character when the camera is this close to the focus (it would be inside the head and shoulders)
const CHARACTER_STORAGE_KEY = 'busimulator.character';

// Through his own eyes (V)
const EYES_STORAGE_KEY = 'busimulator.eyes';
const EYES_PITCH = 1.4;            // rad up and down: 80 degrees
const EYES_NEAR = 0.12, EYES_NEAR_IN = 0.05; // m, the near plane: outdoors, in rooms and at the wheel (the usual view's: src/camera-way.js)
const EYES_WALL = 0.16;            // m kept between the eyes and a wall
const EYES_BOB = 0.22;             // so much of the head's own up and down is left while he walks
const EYES_WAIT = 1, EYES_BACK = 3.2; // s after he last looked round on the bike or at the wheel; 1/s the view goes back to the front
const EYES_TURN = 2.3, EYES_SEAT = 1.6; // rad: so far round he looks at the wheel; on a bench (farther round is his own pack)
const EYES_BOW = 0.13;             // m: who looks down at himself bends his neck, the eyes go forward (else one looks into his collar)
const EYES_LEAN = 0.35;            // of a bike's lean, the picture's
const EYES_FALL = { rate: 16, up: 9, low: 0.24, aside: 0.55, tilt: 0.42, nod: 0.34 }; // he falls over: 1/s the eyes follow the head down, and come up again; m over the ground at least; so much of its way to the side; rad the picture tilts and nods when he lies

export const BIKE_SPEED = BIKE_PACES.city.cruise; // m/s, about 6: an ordinary bike with a direction key held (the others, and with Shift: src/bike-pace.js)
export const BIKE_SPRINT = PACE.top; // m/s: no bike is ever faster, downhill neither
const BIKE_REACH = 2.4;            // m: a parked bike this close can be taken
const BIKE_LEVEL = 1.5;            // m: and no higher or lower than this (on a bridge, or on the path under it)
const BIKE_SWAY = 0.05;            // rad: how a bike swings from side to side under a rider who starts as hard as he can
const CAR_VIEW = 0.3, CAR_WIDER = 9, EYES_WIDER = 6; // a car at its fastest: the camera falls back by this share, and its lens is wider, degrees (from behind, from inside)
const BIKE_VIEW = 0.16, BIKE_VIEW_FROM = 5, BIKE_VIEW_TO = 10; // the camera falls back by this share between these speeds, m/s
const BIKE_LATERAL = 6.5;           // m/s^2: the most a turn may pull sideways (the steering lock at speed)
const BIKE_STEER_MAX = 0.6;        // rad of steering at a crawl
const BIKE_EDGE_TURN = 5;           // 1/s: how fast a bike swings round to follow the border of the world
const BIKE_STEER_RATE = 7;         // 1/s
const BIKE_TURN_IN = 4.5, BIKE_SCOOT = 1.7, BIKE_BACK = 1.1; // 1/s: how fast A and D turn the handlebars; rad/s it is turned round on the spot; m/s backward
const BIKE_TIGHT = 1.3, BIKE_TIGHTEST = 1.5; // rad/s, rad: the longer a turn is held, the slower and tighter it gets (turnLimit)
const BIKE_DEAD = 0.18, BIKE_THUMB_BACK = 0.45; // of a thumb's way: nearly straight on is straight on; so far back is the brake
const BIKE_LOOK_WAIT = 0.9, BIKE_LOOK_RATE = 1.6; // s after the player last looked round; 1/s the view swings back behind the bike
const STILL = 0.03;                // m: whoever turns back STILL_TURNS times within this, with the same key held, trembles in a corner
const STILL_TURNS = 3;             // (one turn alone is a slide that changes its side)
const BIKE_SLIDE_RATE = 14;        // 1/s: how fast the bike turns along a wall or a post it brushes
const BIKE_SCRAPE = 5;            // 1/s: how fast it loses the speed that the slide costs
const BIKE_LEAN_RATE = 6;          // 1/s
const BIKE_PULL_OUT = 1.25;        // m the bike is rolled out of its rack, toward the rider, before mounting
const PULL_OUT = [[1, 0], [-1, 0], [0, 0.5], [0.5, 0.5], [-0.5, 0.5], [0, 0.9], [0.5, 0.9], [-0.5, 0.9], [0, -0.9], [1, 0.9], [-1, 0.9]]; // [share of that, m aside from the rack] tried in this order
const BIKE_STANDS = new Set(['bike hoop', 'rack', 'ring', 'dock']); // what a bike leans on: one reaches past it
const BIKE_APPROACH_SPEED = 2.2;   // m/s walking round to its left side
const BIKE_MOUNT_TIME = 1.1;       // s to swing the leg over
const BIKE_DISMOUNT_TIME = 0.95;   // s to swing it back
const BIKE_STAND_LEAN = 0.12;      // rad: how a bike left on its stand leans (to its left)
const BIKE_LIES = 1.38;           // rad: and one that has fallen over
const BIKE_STAND_STEER = 0.3;      // rad: and how far its front wheel is turned
const HINT_ON = 'E · get on the bike', HINT_ON_ELECTRIC = 'E · get on the e-bike', HINT_OFF = 'E · get off', HINT_OFF_BELL = 'E · get off · R · ring';
const HINT_EDGE = 'The campus ends here', EDGE_STAY = 1.2; // s that it stays after the last push
const IN_CAR = 5;                  // rideState at the wheel (src/driving.js)
const RIDE_NONE = 0, RIDE_APPROACH = 1, RIDE_MOUNT = 2, RIDE_ON = 3, RIDE_OFF = 4;
// --------------------------------------------------------------------------------------------

const KEY_FORWARD = ['KeyW'];
const KEY_BACK = ['KeyS'];
const KEY_LEFT = ['KeyA'];
const KEY_RIGHT = ['KeyD'];
const KEY_LOOK_UP = ['ArrowUp'], KEY_LOOK_DOWN = ['ArrowDown'], KEY_LOOK_LEFT = ['ArrowLeft'], KEY_LOOK_RIGHT = ['ArrowRight'];
const KEY_RUN = ['ShiftLeft', 'ShiftRight'];
const KEY_NEXT_CHARACTER = 'KeyC';
const KEY_BIKE = 'KeyE', KEY_BELL = 'KeyR';
const KEY_EYES = 'KeyV';
const KEY_FLY = 'KeyF', KEY_RISE = 'Space';
const FLY_SPEED = 14, FLY_FAST = 45; // m/s level, and after W twice
const FLY_CLIMB = 11, FLY_CLIMB_FAST = 26; // m/s up and down
const FLY_RATE = 7;                // 1/s: how fast the flight follows the keys
const FLY_TOP = 400;               // m: no higher than this
const FLY_REACH = 0.4;             // m kept between the body's axis and a wall or a roof
const FLY_STEP = 0.3;              // m: sampling step against the buildings
const FLY_LOOK_UP = 1.5, FLY_LOOK_DOWN = 1.2, FLY_LEVEL = 0.05; // rad of climb for a rad looked up or down from the usual view (CAM_PITCH); rad beside it that still fly level
const FLY_SKIM = 0.9;              // m: who only looks down glides along the ground; Shift or F lands
const LEAN_SPEED = 9;              // m/s: from here on the body lies stretched out in the air
const FALL = 20, FALL_MAX = 45;    // m/s^2 and m/s after letting go in the air
const DOUBLE_TAP = 320;            // ms between two taps
const HINT_CAN_FLY = 'You can fly now · Outdoors, on foot: F, or Space twice';
const HINT_FLY = 'Flying · W: where you look · Space up · Shift down · W twice: fast · F: land', HINT_NO_LANDING = 'No ground to stand on here: fly over a street or a lawn to land';
const FLY_NONE = 0, FLY_ON = 1, FLY_FALL = 2;
const GAME_KEYS = new Set([...KEY_FORWARD, ...KEY_BACK, ...KEY_LEFT, ...KEY_RIGHT, ...KEY_RUN, ...KEY_LOOK_UP, ...KEY_LOOK_DOWN, ...KEY_LOOK_LEFT, ...KEY_LOOK_RIGHT]);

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
export function createPlayer({ scene, camera, domElement, collision: world }) {
  const collision = world.forPlayer ?? world; // with the trees, lamps, posts and railings (src/street-solids.js)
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
  // With the sun's shadow map on, the character casts a real shadow: the blob is only a faint dark spot under the
  // feet (setLift() puts the opacity back every frame, so turning shadows off restores it).
  shadow.mesh.onBeforeRender = (renderer) => { if (renderer.shadowMap.enabled && !renderer.shadowMap.unseen && !indoors) shadow.mesh.material.opacity = Math.min(shadow.mesh.material.opacity, 0.45); };

  const pos = object.position;
  const vel = new THREE.Vector2(); // x, z in m/s
  let yaw = 0;
  let groundAt = null;             // (x, z, from) -> height of the ground (platforms, steps, decks), from setGround()
  let atEdge = 0;                  // s: pushing against the border of the world (src/world-edge.js) until just now
  const way = { x: 0, z: 0 };
  /** Take from a velocity what would run into the border, softly. */
  const softly = (v, b, r) => { if (collision.border?.soften(pos.x, pos.z, v, 'x', b, r)) atEdge = EDGE_STAY; };
  let turnRate = 0;                // rad/s, how fast the body is swinging round right now

  let camYaw = 0, camPitch = CAM_PITCH;          // smoothed
  let lookYaw = 0, lookPitch = CAM_PITCH;        // where the mouse and the arrow keys have put them
  let lookIdle = 9;                              // s since anybody turned it
  let car = null;                                // src/driving.js, from setCar()
  let keyYaw = 0, keyPitch = 0;                  // rad/s the arrow keys turn the view right now
  let camDistance = CAM_DISTANCE, zoom = CAM_DISTANCE;
  let boom = CAM_DISTANCE;
  const focus = new THREE.Vector3();
  const dir = new THREE.Vector3();

  // ---- input ---------------------------------------------------------------------------------
  const keys = new Set();
  let dragging = false;
  const held = (codes) => codes.some((c) => keys.has(c));
  const stick = { on: false, x: 0, y: 0, run: false, two: false }; // a thumb instead of the keys (src/touch.js): x right, y ahead, together at most 1; two: gas and brake have triggers of their own (src/gamepad.js)
  const sideways = () => (stick.on ? stick.x : (held(KEY_RIGHT) ? 1 : 0) - (held(KEY_LEFT) ? 1 : 0)), forth = () => (stick.on ? stick.y : (held(KEY_FORWARD) ? 1 : 0) - (held(KEY_BACK) ? 1 : 0));
  const quick = () => (stick.on ? stick.run : held(KEY_RUN)), asks = { x: 0, y: 0, quick: false };
  const isLocked = () => doc.pointerLockElement === domElement;
  const typingIn = (el) => !!el && (el.isContentEditable || (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName ?? '') && el.type !== 'radio')); // (the start menu's choices are radio buttons)

  function onKeyDown(e) {
    if (fall?.on && !typingIn(e.target) && !e.ctrlKey && !e.metaKey && !e.altKey) { if (e.code.startsWith('Arrow')) e.preventDefault(); if (!e.repeat) { fall.key(); if (GAME_KEYS.has(e.code)) keys.add(e.code); } return; } // he lies there: any key gets him up
    const wheel = !!car?.on;         // at the wheel of a car: some keys mean something else
    if (!GAME_KEYS.has(e.code) && !(wheel && car.keys.has(e.code)) && e.code !== KEY_RISE && e.code !== KEY_FLY && e.code !== KEY_NEXT_CHARACTER && e.code !== KEY_BIKE && e.code !== KEY_BELL && e.code !== KEY_EYES) return;
    // Leave the keyboard alone when it is being used for something else: typing in a field, or a
    // browser shortcut (Ctrl+W, Cmd+S, Alt+Left ...).
    if (typingIn(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.code === KEY_EYES) { if (!e.repeat) setEyes(!eyes); return; }
    if (e.code === KEY_NEXT_CHARACTER) { if (!e.repeat) nextCharacter(); return; }
    // E: a door or a lift first (src/interiors.js), then the bikes; nothing of it in the air
    if (e.code === KEY_BIKE && wheel) { if (!e.repeat) { keys.add(e.code); car.honk(); } return; } // at the wheel: the horn
    if (e.code === KEY_FLY && wheel) { if (!e.repeat) { keys.add(e.code); car.press(); } return; } // ... and out
    if (e.code === KEY_BIKE) { if (!e.repeat && !fly && !(ride === RIDE_NONE && taken(KEY_BIKE))) toggleBike(); return; }
    if (e.code === KEY_BELL) { if (!e.repeat && ride === RIDE_ON && hasBell()) { rings++; cue('bell', pos.x, pos.z); } return; }
    if (e.code === KEY_FLY) { if (!e.repeat && !wheel && (fly || ride !== RIDE_NONE || !taken(KEY_FLY))) toggleFly(); return; } // into the car beside him; else up
    if (e.code === KEY_RISE) { e.preventDefault(); if (wheel && !e.repeat) car.rise?.(); } // would press the button that has the focus
    if (!e.repeat && canFly && !wheel && (e.code === KEY_RISE || e.code === 'KeyW')) {
      const now = performance.now(), twice = tapCode === e.code && now - tapAt < DOUBLE_TAP;
      tapCode = twice ? '' : e.code; tapAt = now;
      if (twice && e.code === KEY_RISE) toggleFly();
      if (twice && e.code === 'KeyW' && fly === FLY_ON) flyFast = true;
    }
    if (e.code === KEY_RISE && !e.repeat && afoot()) leap.press();
    if (e.code.startsWith('Arrow')) e.preventDefault(); // would scroll the page
    if (!e.repeat) keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
    // macOS swallows the keyup of keys released while Cmd is down
    if (e.code === 'MetaLeft' || e.code === 'MetaRight') keys.clear();
  }
  let lookSpeed = 1; // of the mouse: the settings (src/menu.js)
  function releaseAll() { keys.clear(); dragging = false; stick.on = false; }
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
    if (dx || dy) lookIdle = 0;
    lookYaw -= dx * CAM_MOUSE_SENS * lookSpeed;
    lookPitch = pitched(lookPitch + dy * CAM_MOUSE_SENS * lookSpeed);
  }
  function onWheel(e) {
    e.preventDefault(); if (own()) return;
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

  // ---- flying ----------------------------------------------------------------------------------
  let canFly = false, fly = FLY_NONE, flyFast = false, tapCode = '', tapAt = 0, noLanding = 0, note = '', noteT = 0;
  const flyVel = new THREE.Vector3();
  let riverAt = null;
  const under = (x, z, y) => { const g = groundAt ? groundAt(x, z, y) : 0; if (Math.abs(g) < 0.2 && riverAt) { const w = riverAt(x, z); if (w < g) return w; } return g; }; // (over the river: its water)
  /** Is the body, feet at y, out of every building and of the ground (from the low car park towards the lawn)? */
  /** Would he fly into something drawn that is no solid, a bay, a canopy, a pier? (Only from its outside: out of it he always may.) */
  const into = (x, y, z) => { if (indoors) return false; for (let h = 0.3; h < PLAYER_HEIGHT; h += 0.65) if (camWay.enters(pos.x, pos.y + h, pos.z, x, y + h, z)) return true; return false; };
  const airFree = (x, y, z) => under(x, z, y) <= y + 1 && (!collision.pointInSolid || !(collision.pointInSolid(x, y + 0.05, z) || collision.pointInSolid(x, y + PLAYER_HEIGHT / 2, z) || collision.pointInSolid(x, y + PLAYER_HEIGHT, z)));
  /** Can one stand on the ground at height g there? (not in the river, not in a wall) */
  const canStand = (g) => !collision.isFree || collision.isFree(pos.x, pos.z, PLAYER_RADIUS, footing(g), footing(g) + PLAYER_HEIGHT);

  /** F: take off; in the air, let go and drop to the ground, where there is ground below. */
  function toggleFly() {
    if (!canFly || ride !== RIDE_NONE || indoors || car?.on) return; // (no take-off indoors: there are ceilings; nor out of a car)
    if (!fly) { pos.y += leap.stop(); fly = FLY_ON; flyFast = false; flyVel.set(vel.x, 5, vel.y); return; } // off the ground at once
    if (fly === FLY_FALL) { fly = FLY_ON; return; }
    const g = under(pos.x, pos.z, pos.y);
    let clear = canStand(g);
    for (let y = pos.y; clear && y > g; y -= 0.5) clear = airFree(pos.x, y, pos.z);
    if (clear) { fly = FLY_FALL; flyVel.set(0, Math.min(0, flyVel.y), 0); } else noLanding = 3;
  }
  /** The word was typed (src/cheat.js): up at once, or say how. */
  function takeOff() {
    if (!fly) toggleFly();
    if (!fly) { note = HINT_CAN_FLY; noteT = 6; }
  }
  function land(g) { const v = fly === FLY_FALL ? -flyVel.y : 0, x = flyVel.x, z = flyVel.z; pos.y = g; fly = FLY_NONE; flyFast = false; flyVel.set(0, 0, 0); vel.set(0, 0); if (v) fall?.land(v, x, z); }

  /** Walls and roofs are airFree()'s; railings, posts, trunks and thin walls stop him too, where he is no higher than they: along them, from (x0, z0). */
  function brushes(x0, z0) {
    if (!collision.glide) return; const f = footing(), r = collision.glide(pos.x, pos.z, PLAYER_RADIUS, f, f + PLAYER_HEIGHT); if (!r.hit) return;
    const nx = r.x - pos.x, nz = r.z - pos.z, d = Math.hypot(nx, nz);
    if (r.wedged || d > FLY_STEP + PLAYER_RADIUS || !airFree(r.x, pos.y, r.z) || into(r.x, pos.y, r.z)) { if (!collision.glide(x0, z0, PLAYER_RADIUS - 0.02, f, f + PLAYER_HEIGHT).hit) { pos.x = x0; pos.z = z0; flyVel.x = flyVel.z = 0; } return; } // (he was in it already: let him out)
    pos.x = r.x; pos.z = r.z; if (d > 1e-6) { const on = (flyVel.x * nx + flyVel.z * nz) / (d * d); if (on < 0) { flyVel.x -= nx * on; flyVel.z -= nz * on; } }
  }

  function updateFly(dt) {
    noLanding = Math.max(0, noLanding - dt); let skim = false;
    if (fly === FLY_FALL) flyVel.y = Math.max(-FALL_MAX, flyVel.y - FALL * dt);
    else {
      const ix = sideways(), iz = forth();
      const iy = (keys.has(KEY_RISE) ? 1 : 0) - (held(KEY_RUN) ? 1 : 0);
      if (stick.on) flyFast = stick.run; else if (!held(KEY_FORWARD)) flyFast = false;
      const n = (flyFast ? FLY_FAST : FLY_SPEED) / Math.max(1, Math.hypot(ix, iz)), s = Math.sin(lookYaw), c = Math.cos(lookYaw), k = damp(FLY_RATE, dt);
      const up = own() ? -lookPitch : CAM_PITCH - lookPitch, off = Math.max(0, Math.abs(up) - FLY_LEVEL), climb = own() ? up : up > 0 ? off * FLY_LOOK_UP : -off * FLY_LOOK_DOWN, on = iz * Math.cos(climb);
      flyVel.x += ((-s * on + c * ix) * n - flyVel.x) * k;
      flyVel.z += ((-c * on - s * ix) * n - flyVel.z) * k;
      flyVel.y += (iz * Math.sin(climb) * n + iy * (flyFast ? FLY_CLIMB_FAST : FLY_CLIMB) - flyVel.y) * k;
      skim = iy >= 0;
    }
    softly(flyVel, 'z', 1);
    const B = collision.bounds, steps = Math.max(1, Math.ceil(flyVel.length() * dt / FLY_STEP)), h = dt / steps;
    for (let i = 0; i < steps && fly; i++) {
      const stuck = !airFree(pos.x, pos.y, pos.z); // (an arcade, a doorway: let it out)
      way.x = clamp(pos.x + flyVel.x * h, B.minX + 1, B.maxX - 1); way.z = clamp(pos.z + flyVel.z * h, B.minZ + 1, B.maxZ - 1);
      collision.border?.keep(way, 1);
      const { x, z } = way, x0 = pos.x, z0 = pos.z;
      const ax = x + Math.sign(flyVel.x) * FLY_REACH; if (stuck || (airFree(ax, pos.y, pos.z) && !into(ax, pos.y, pos.z))) pos.x = x; else flyVel.x = 0;
      const az = z + Math.sign(flyVel.z) * FLY_REACH; if (stuck || (airFree(pos.x, pos.y, az) && !into(pos.x, pos.y, az))) pos.z = z; else flyVel.z = 0;
      if (!stuck) brushes(x0, z0);
      const g = under(pos.x, pos.z, pos.y); let y = Math.min(FLY_TOP, pos.y + flyVel.y * h);
      if (skim && y < g + FLY_SKIM && y < pos.y) y = Math.min(pos.y, g + FLY_SKIM);
      if (y <= g) {
        if (flyVel.y < 0 && canStand(g)) land(g); else { pos.y = g; flyVel.y = Math.max(0, flyVel.y); if (fly === FLY_FALL) fly = FLY_ON; }
      } else if (stuck || airFree(pos.x, y, pos.z)) pos.y = y; // (up through an eave: it would hold whoever takes off beside a house)
      else { flyVel.y = 0; if (fly === FLY_FALL) fly = FLY_ON; } // onto a roof: hovers there
    }
    const yaw0 = yaw;
    if (flyVel.x * flyVel.x + flyVel.z * flyVel.z > 0.25) yaw = wrapAngle(yaw + wrapAngle(Math.atan2(-flyVel.x, -flyVel.z) - yaw) * damp(TURN_RATE * 0.5, dt));
    object.rotation.y = yaw;
    turnRate = wrapAngle(yaw - yaw0) / dt;
    vel.set(0, 0); // (the body stands in the air: no steps)
  }

  // ---- movement --------------------------------------------------------------------------------
  // on a bridge deck its own parapets count and what stands below does not; platforms and steps keep
  // counting as the street. Heights are over the ground there (src/land.js); the deck of the former hotel has its own
  const footing = (y = pos.y) => footingAt(pos.x, y, pos.z);
  /** Is the ground at (x, z) at most STEP_UP above the ground the player stands on? */
  const stepOk = (x, z) => groundAt(x, z, pos.y) - groundAt(pos.x, pos.z, pos.y) <= (upSteps(x, z) ? (ride === RIDE_ON ? 0 : GLB_STEP_RISE + 0.005) : STEP_UP);
  /** Up the steps before a door? On foot only, not on the bike; they may be steeper than a kerb. */
  const upSteps = (x, z) => !!collision.stepAt && collision.stepAt(x, z) > collision.stepAt(pos.x, pos.z) + 0.01;
  /** Move the collision circle by (dx, dz) in steps of at most half a radius, so a long frame cannot tunnel. */
  function moveBy(dx, dz) {
    const dist = Math.hypot(dx, dz);
    if (dist < 1e-7) return false;
    const steps = Math.min(200, Math.max(1, Math.ceil(dist / (PLAYER_RADIUS * 0.5))));
    let hit = false;
    for (let i = 0; i < steps; i++) {
      if (indoors) {
        const r = indoors.resolve(pos.x + dx / steps, pos.z + dz / steps, pos.x, pos.z);
        pos.x = r.x; pos.z = r.z;
        if (r.hit) hit = true;
        continue;
      }
      const r = collision.resolve(pos.x + dx / steps, pos.z + dz / steps, PLAYER_RADIUS, footing(), footing() + PLAYER_HEIGHT); // 2D: as from the street
      // wedged: two things leave less room than the body needs. It stays where it had room, or it would creep in
      // and be put somewhere else (resolve's last resort)
      if (r.wedged && collision.isFree(pos.x, pos.z, PLAYER_RADIUS - 0.01, footing(), footing() + PLAYER_HEIGHT)) { hit = true; break; }
      if (groundAt && !stepOk(r.x, r.z)) {
        // the face of a platform: along it if there is a way, never up it
        hit = true;
        let bx = pos.x, bz = pos.z, bd = 1e-6;
        for (let k = 0; k < 2; k++) {
          const q = collision.resolve(k ? pos.x : r.x, k ? r.z : pos.z, PLAYER_RADIUS, footing(), footing() + PLAYER_HEIGHT);
          const d = Math.abs(q.x - pos.x) + Math.abs(q.z - pos.z);
          if (d > bd && d < PLAYER_RADIUS && stepOk(q.x, q.z)) { bd = d; bx = q.x; bz = q.z; }
        }
        pos.x = bx; pos.z = bz;
        continue;
      }
      pos.x = r.x; pos.z = r.z;
      if (r.hit) hit = true;
    }
    return hit;
  }

  /** The arrow keys turn the view like the mouse does: right looks right, up looks up. */
  function updateLook(dt) {
    const k = damp(CAM_KEY_RATE, dt);
    lookIdle = held(KEY_LOOK_LEFT) || held(KEY_LOOK_RIGHT) || held(KEY_LOOK_UP) || held(KEY_LOOK_DOWN) ? 0 : lookIdle + dt;
    keyYaw += (((held(KEY_LOOK_LEFT) ? 1 : 0) - (held(KEY_LOOK_RIGHT) ? 1 : 0)) * CAM_KEY_YAW - keyYaw) * k;
    keyPitch += (((held(KEY_LOOK_DOWN) ? 1 : 0) - (held(KEY_LOOK_UP) ? 1 : 0)) * CAM_KEY_PITCH - keyPitch) * k;
    if (Math.abs(keyYaw) > 1e-3) lookYaw += keyYaw * dt; else keyYaw = 0;
    if (Math.abs(keyPitch) > 1e-3) lookPitch = pitched(lookPitch + keyPitch * dt); else keyPitch = 0;
  }

  // Two things that answer each other (walls, or a wall and a parked car that pushes with displace()) move the
  // player to and fro for as long as the key is held. Looked at from frame to frame, whoever pushed:
  let fromX = 0, fromZ = 0, stepX = 0, stepZ = 0, wishX = 0, wishZ = 0, turns = 0, turnX = 0, turnZ = 0, stillX = NaN, stillZ = NaN;
  /** Does the player tremble on the spot? Then it stands still until the wish changes or something moves it. */
  function trembles(wantX, wantZ) {
    const mx = pos.x - fromX, mz = pos.z - fromZ;
    fromX = pos.x; fromZ = pos.z;
    if (Math.abs(wantX - wishX) + Math.abs(wantZ - wishZ) > 0.02) { wishX = wantX; wishZ = wantZ; turns = 0; stepX = stepZ = 0; stillX = NaN; return false; }
    if (pos.x === stillX && pos.z === stillZ) return true;
    stillX = NaN;
    if (Math.hypot(pos.x - turnX, pos.z - turnZ) > STILL) turns = 0;
    if (mx * stepX + mz * stepZ < -1e-8 && turns++ === 0) { turnX = pos.x; turnZ = pos.z; } // (less is the last digit of a number, not a turn)
    if (mx * mx + mz * mz > 1e-8) { stepX = mx; stepZ = mz; } // (there may be a frame without a step between two turns)
    if (turns < STILL_TURNS) return false;
    stillX = pos.x; stillZ = pos.z; turns = 0;
    return true;
  }
  const leap = createLeap({ pos, vel, radius: PLAYER_RADIUS, height: PLAYER_HEIGHT, collision, footing, ground: (x, z, y) => (groundAt ? groundAt(x, z, y) : 0), body: (x, z, r) => !!bodyAt?.(x, z, r), get indoors() { return !!indoors; }, get scale() { return bodyScale(); },
    get yaw() { return yaw; }, set yaw(v) { yaw = wrapAngle(v); object.rotation.y = yaw; },
    /** The way he wants to go; standing, the way he looks. */ way() { const x = sideways(), z = forth(); return x || z ? lookYaw + Math.atan2(-x, z) : yaw; } });
  /** Can he jump just now? Not out of a seat, at a door that leads him, or where Space means something else (on the ice). */
  const afoot = () => ride === RIDE_NONE && !fly && !car?.on && !fall?.on && !settled && !walked && !indoors?.wish && !indoors?.state && character?.poseName === 'auto' && character.afoot >= 1 && !/\bSpace\b/.test(hintShown);
  let walked = null, settled = false; // { x, z } m/s: somebody else walks him; he sits (src/gestures.js): nobody pushes him, and he does not turn with the view
  function updateMovement(dt) {
    // wish direction from the keys, relative to where the camera looks; a stick pushed a little way walks slower
    const ix = sideways(), iz = forth();
    let wantX = 0, wantZ = 0;
    const moving = ix !== 0 || iz !== 0;
    if (moving) {
      const push = Math.hypot(ix, iz), n = Math.min(1, push) / push;
      const s = Math.sin(lookYaw), c = Math.cos(lookYaw);
      // forward = (-s, -c), right = (c, -s)
      const speed = (quick() ? indoors?.run ?? RUN_SPEED : indoors?.walk ?? WALK_SPEED) * (character?.afoot ?? 1); // (from the ground he gets up first)
      wantX = (-s * iz + c * ix) * n * speed;
      wantZ = (-c * iz - s * ix) * n * speed;
    }
    if (indoors?.wish) { wantX = indoors.wish.x; wantZ = indoors.wish.z; } // a tram's door lets him in or out
    if (walked) { wantX = walked.x; wantZ = walked.z; } // the last steps to a seat (src/sit.js)
    // accelerate toward it
    const dvx = wantX - vel.x, dvz = wantZ - vel.y;
    const dv = Math.hypot(dvx, dvz);
    const maxDv = (moving ? ACCEL : DECEL) * dt;
    if (dv <= maxDv) vel.set(wantX, wantZ);
    else { vel.x += (dvx / dv) * maxDv; vel.y += (dvz / dv) * maxDv; }

    if (!indoors) softly(vel, 'y', PLAYER_RADIUS); // (a building may reach past the border: its own walls hold)
    if (trembles(wantX, wantZ) && moving) vel.set(0, 0);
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
    const yaw0 = yaw; motion.back = false;
    if (own() && !settled) { // the body stands as he looks, and goes sideways and backwards
      yaw = wrapAngle(yaw + wrapAngle(lookYaw - yaw) * damp(TURN_RATE, dt)); motion.back = -vel.x * Math.sin(yaw) - vel.y * Math.cos(yaw) < -0.1;
    } else if (vel.lengthSq() > 0.09) {
      const target = Math.atan2(-vel.x, -vel.y);
      yaw = wrapAngle(yaw + wrapAngle(target - yaw) * damp(TURN_RATE, dt));
    }
    if (indoors?.face !== undefined) yaw = wrapAngle(indoors.face); // (with the stick on the ice he looks where he aims: src/arena/shoot-view.js)
    object.rotation.y = yaw;
    turnRate = wrapAngle(yaw - yaw0) / dt;
  }

  // ---- character -------------------------------------------------------------------------------
  // One body at a time; switching looks rebuilds nothing but the look (colours, build, overlays).
  // If the character cannot be built, whatever is shown (the capsule at first) stays.
  let character = null;            // the one shown: { object, update, lift, dispose } or null
  let characterName = null;        // its name
  let dress = (l) => l, shownLook = null; // what else he wears over it (src/wardrobe.js)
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
      const look = dress(LOOKS.find((l) => l.name === name));
      if (character) character.setLook(look);
      else {
        character = createCharacter(look);
        character.update(1e-3, { speed: vel.length(), turnRate: 0 }); // in pose before it is first drawn
        setVisual(character.object);
      }
    } catch (err) {
      console.warn(`character ${name} could not be built:`, err);
      wantedName = characterName;
      return false;
    }
    characterName = name; shownLook = character.look ?? null;
    return true;
  }
  /** C: the next preset, counted from the one asked for last. */
  function nextCharacter(by = 1) {
    const i = CHARACTER_NAMES.indexOf(wantedName ?? characterName ?? DEFAULT_CHARACTER);
    return setCharacter(CHARACTER_NAMES[(i + (by < 0 ? CHARACTER_NAMES.length - 1 : 1)) % CHARACTER_NAMES.length]);
  }
  const motion = { speed: 0, turnRate: 0, quick: 1, back: false, mount: 1, pedal: 1, crank: null, lean: null, steer: 0, cabin: null, wheel: 0, enter: null, air: false, airLean: 0, airUp: 0, airBank: 0, airFast: false };
  function updateCharacter(dt) {
    motion.speed = vel.length(); motion.turnRate = turnRate;
    motion.quick = WALK_QUICK + (RUN_QUICK - WALK_QUICK) * clamp((motion.speed - WALK_SPEED) / (RUN_SPEED - WALK_SPEED), 0, 1);
    const on = ride >= RIDE_MOUNT;
    motion.mount = on ? mountU : 1; motion.pedal = on ? pedalW : 1;
    motion.crank = on ? bCrank : null; motion.lean = on ? bLean : null; motion.steer = on ? bSteer : 0;
    motion.air = fly !== FLY_NONE;
    if (motion.air) { // stretched out along the way he flies; sinking straight down he stays upright
      const flat = Math.hypot(flyVel.x, flyVel.z);
      motion.airLean = fly === FLY_ON ? clamp((flat + Math.max(0, flyVel.y)) / LEAN_SPEED, 0, 1) : 0;
      motion.airUp = Math.atan2(flyVel.y, Math.max(flat, 0.5)); motion.airBank = turnRate; motion.airFast = flyFast;
    }
    if (indoors?.hold) character?.setHold(indoors.hold); // (what is in his hands there, before what he carries along)
    if (car?.on) car.drives(motion, character); else motion.cabin = motion.enter = null;
    leap.after(dt); motion.leap = leap;
    character?.update(dt, motion); if (character) visual.position.y += leap.y; // (drawn so much higher; where he stands stays the ground)
    shadow.setLift((character?.lift ?? 0) + leap.y);
    shadow.mesh.visible = !fly && (!car?.on || car.afoot);
    if (car?.on) car.sit(visual);
  }

  // ---- bicycle ---------------------------------------------------------------------------------
  // bikes: { crowd, list } from setBikes(): the parked bikes' instances (src/bicycle.js
  // createBicycleCrowd) and where each stands ({ x, z, h }, kept up to date here).
  let bikes = null;
  let ride = RIDE_NONE, bikeK = -1, wantOff = false;
  let rideT = 0, rideDur = 1, mountU = 1, pedalW = 0;
  let bBack = 0, bHeld = 0, bikeAim = null; // rolls backward, m/s; how long a turn has been held, rad; robots only: where to ride, whatever the keys say
  let bSpeed = 0, bSteer = 0, bLean = 0, bWheel = 0, bCrank = 0;   // bCrank in turns
  let bX = 0, bZ = 0, bH = 0;                                       // where the bike is while the rider walks up to it
  let aPX0 = 0, aPZ0 = 0, aPX1 = 0, aPZ1 = 0, aBX0 = 0, aBZ0 = 0, aBX1 = 0, aBZ1 = 0, aRoll = 0, aLean0 = 0, aSteer0 = 0, aWheel0 = 0, aCrank0 = 0;
  const pace = createRide(); let bGrade = 0, bY = NaN, bView = 1;              // the forces on it; the slope under it, and the height it was at
  let onBike = null, rings = 0; const hasBell = () => bikeK >= 0 && !!(bikes.crowd.getOptions?.(bikeK) & BIKE_OPT.bell);
  /** The numbers of parked bike k. */
  const paceAt = (k) => paceOf(BIKE_KINDS[bikes.crowd.getKind?.(k)]);
  let settleK = -1, settleT = 0, settleSteer0 = 0, settleLean = BIKE_STAND_LEAN; // (it may lie on its side: dropped())
  const hintEl = doc.getElementById?.('hint') ?? null, hintText = hintEl?.firstElementChild ?? hintEl;
  let hintShown = '', inWords = null; // inWords: the same line in other words (src/gamepad.js)
  const bodyScale = () => (character ? character.height / REFERENCE_HEIGHT : 1);
  const ease = (u) => u * u * (3 - 2 * u);
  function setHint(text) {
    if (text === hintShown) return;
    hintShown = text; if (!hintEl) return;
    hintEl.hidden = !text;
    if (text) hintText.textContent = inWords ? inWords(text) : text;
  }

  /** The parked bike within reach, or -1. */
  function nearestBike() {
    if (!bikes || !character || indoors || settled) return -1; // (who sits gets up first)
    const L = bikes.list;
    let best = -1, bd = BIKE_REACH * BIKE_REACH;
    for (let k = 0; k < L.length; k++) {
      const dx = L[k].x - pos.x, dz = L[k].z - pos.z, d = dx * dx + dz * dz;
      if (d < bd && !(Math.abs(L[k].y - pos.y) > BIKE_LEVEL) && !collision.between?.(pos.x, pos.z, L[k].x, L[k].z, footing(), footing() + 1.7, BIKE_STANDS)) { bd = d; best = k; } // not through a railing
    }
    return best;
  }

  const came = { x: 0, z: 0 }; let bodyAt = null, lastX = 0, lastZ = 0; // setBodies(); where the frame began
  /** Is a bike rolled out to (x, z) in a car or in somebody, or the rider (rx, rz) beside it? */
  const inBody = (x, z, rx, rz) => !!bodyAt && (bodyAt(x, z, 0.5) || bodyAt(rx, rz, 0.35));

  /** E: get on the bike within reach, or get off the one being ridden (it brakes to a stop first). */
  function toggleBike() {
    if (ride === RIDE_ON) { wantOff = !wantOff; return; }
    if (ride !== RIDE_NONE) return;
    const k = nearestBike();
    if (k < 0) return;
    const b = bikes.list[k], c = bikes.crowd, h = bodyScale();
    const fx = -Math.sin(b.h), fz = -Math.cos(b.h);      // the way the bike points
    const lx = -Math.cos(b.h), lz = Math.sin(b.h);       // its left
    // roll it out of the rack toward the rider (forwards or backwards), or the other way, or, in a row of racks
    // with the next one in the way, a step aside from the stand it leans on: the first place with room for the
    // rider, and never off the kerb among the cars
    const out = (pos.x - b.x) * fx + (pos.z - b.z) * fz >= 0 ? BIKE_PULL_OUT : -BIKE_PULL_OUT, away = b.side > 0 ? 1 : -1;
    let roll = null, aside = 0;
    for (const [u, v] of PULL_OUT) {
      const a = u * out, q = v * away, x = b.x + fx * a + lx * q, z = b.z + fz * a + lz * q;
      const rx = x + (lx * MOUNT_SIDE - fx * MOUNT_BACK) * h, rz = z + (lz * MOUNT_SIDE - fz * MOUNT_BACK) * h; // where the rider stands
      if ((!collision.isFree || collision.isFree(x, z, 0.3)) && !(groundAt && groundAt(x, z) < groundAt(b.x, b.z) - 0.05)
        && !collision.between?.(pos.x, pos.z, rx, rz, footing(), footing() + 1.7, BIKE_STANDS) && !inBody(x, z, rx, rz)) { roll = a; aside = q; break; }
    }
    if (roll === null) return; // hemmed in: it stays where it is
    aRoll = roll;
    aBX0 = b.x; aBZ0 = b.z; aBX1 = b.x + fx * roll + lx * aside; aBZ1 = b.z + fz * roll + lz * aside;
    bX = aBX0; bZ = aBZ0; bH = b.h;
    aLean0 = c.getLean(k); aSteer0 = c.getSteer(k); aWheel0 = c.getWheel(k);
    aCrank0 = c.getCrank(k) / (2 * Math.PI); aCrank0 -= Math.round(aCrank0);   // turns from level, -0.5 .. 0.5
    // the rider stands at its left, a little behind the cranks
    aPX0 = pos.x; aPZ0 = pos.z;
    aPX1 = aBX1 + (lx * MOUNT_SIDE - fx * MOUNT_BACK) * h; aPZ1 = aBZ1 + (lz * MOUNT_SIDE - fz * MOUNT_BACK) * h;
    rideDur = Math.max(0.55, Math.hypot(aPX1 - aPX0, aPZ1 - aPZ0) / BIKE_APPROACH_SPEED);
    c.setScale(k, h);
    ride = RIDE_APPROACH; bikeK = k; rideT = 0; wantOff = false; onBike?.(c, k);
    if (settleK === k) settleK = -1;
  }

  function updateBike(dt) {
    const h = bodyScale();
    const yaw0 = yaw;
    if (ride === RIDE_APPROACH) {
      rideT += dt;
      const u = Math.min(1, rideT / rideDur), e = ease(u);
      const x0 = pos.x, z0 = pos.z;
      pos.x = aPX0 + (aPX1 - aPX0) * e; pos.z = aPZ0 + (aPZ1 - aPZ0) * e;
      vel.set((pos.x - x0) / dt, (pos.z - z0) / dt);
      // look where the walk goes, then the way the bike points
      const face = u > 0.55 || vel.lengthSq() < 0.09 ? bH : Math.atan2(-vel.x, -vel.y);
      yaw = wrapAngle(yaw + wrapAngle(face - yaw) * damp(TURN_RATE * 0.7, dt));
      // the bike rolls out, stands up straight, cranks level
      bX = aBX0 + (aBX1 - aBX0) * e; bZ = aBZ0 + (aBZ1 - aBZ0) * e;
      bWheel = aWheel0 + aRoll * e / (RIDE.wheelRadius * h); bSteer = aSteer0 * (1 - e); bLean = aLean0 * (1 - e); bCrank = aCrank0 * (1 - e);
      if (u >= 1) {
        // from here on the body is placed from the bike: the origin steps across to it
        pos.x = aBX1; pos.z = aBZ1; yaw = bH;
        vel.set(0, 0);
        character.setPose('ride', MOUNT_SIDE, -MOUNT_BACK);
        ride = RIDE_MOUNT; rideT = 0; mountU = 0; pedalW = 0; bSpeed = bBack = bHeld = 0; bSteer = 0; bLean = 0; bCrank = 0; bGrade = 0; bY = NaN;
        pace.on(paceAt(bikeK));
      }
    } else if (ride === RIDE_MOUNT) {
      rideT += dt;
      const u = Math.min(1, rideT / BIKE_MOUNT_TIME);
      mountU = 0.5 * (u + ease(u));
      if (u >= 1) { ride = RIDE_ON; mountU = 1; }
    } else if (ride === RIDE_OFF) {
      rideT += dt;
      const u = Math.min(1, rideT / BIKE_DISMOUNT_TIME);
      mountU = 1 - 0.5 * (u + ease(u));
      if (u >= 1) leaveBike(h);
    } else rideBike(dt, h);
    object.rotation.y = yaw;
    turnRate = wrapAngle(yaw - yaw0) / dt;
  }

  /** The bike has met something that stands, at v m/s: back a little, or off it (src/falls.js). */
  function bounces(v) { fall?.wall(v); if (v > 1) bBack = Math.max(bBack, Math.min(1.1, v * 0.28)); }
  function rideBike(dt, h) {
    const ix = Math.abs(sideways()) < BIKE_DEAD ? 0 : sideways(), iz = forth();
    const aimed = bikeAim !== null, side = wantOff || aimed ? 0 : -ix, stop = !aimed && iz < (stick.on ? -BIKE_THUMB_BACK : 0) && !wantOff; // side: 1 left, -1 right; a thumb steers in between too
    const has = (aimed ? ix !== 0 || iz !== 0 : stick.on ? !stop && (ix !== 0 || iz > 0) : iz > 0) && !wantOff, yaw0 = yaw; // (a thumb pushed sideways goes on pedalling)
    const wb = (RIDE.rearAxleZ - RIDE.frontAxleZ) * h;
    let diff = 0;                    // from the bike's heading to where a robot steers
    if (aimed && has) diff = wrapAngle(bikeAim - yaw);
    bHeld = side ? Math.min(BIKE_TIGHTEST * Math.abs(side), bHeld + BIKE_TIGHT * dt) : 0;
    // speed: what the legs, the motor, the air and the slope make of it; slower into a sharp turn, brakes to get off or to go back
    const rose = pos.y - bY; if (Math.abs(rose) < 0.6) bGrade = feelGrade(bGrade, rose, bSpeed * dt);
    bY = pos.y;
    const limit = aimed ? (has ? turnLimit(pace.pace, diff) : Infinity) : side ? turnLimit(pace.pace, bHeld) : Infinity;
    pace.v = bSpeed;
    bSpeed = pace.step(dt, has, quick(), wantOff || stop || (Math.abs(diff) > 2 && bSpeed > limit) ? PACE.brake : 0, limit, bGrade);
    const pedalling = pace.pedals || (pace.pace.fixed && bSpeed > 1);
    // steering toward it, with less lock the faster the bike goes
    const lock = Math.min(BIKE_STEER_MAX, Math.atan(BIKE_LATERAL * wb / Math.max(0.01, bSpeed * bSpeed)));
    bSteer += ((aimed ? (has ? clamp(diff * 1.4, -lock, lock) : 0) : side * lock) - bSteer) * damp(side ? BIKE_TURN_IN : BIKE_STEER_RATE, dt);
    bBack += ((stop && bSpeed === 0 ? BIKE_BACK : 0) - bBack) * damp(bSpeed > 0 ? 30 : 5, dt); if (bBack < 0.02 && !stop) bBack = 0;
    let omega = (bSpeed - bBack) / wb * Math.tan(bSteer);
    if (has && bSpeed < 2) omega += clamp(diff, -1, 1) * 2.2 * (1 - bSpeed / 2); // at a crawl: scoot it round
    if (side && !stop && bSpeed < 2) omega += side * BIKE_SCOOT * (1 - bSpeed / 2);
    let turn = omega * dt;
    if (aimed && has && turn * diff > 0 && Math.abs(turn) > Math.abs(diff)) turn = diff;
    yaw = wrapAngle(yaw + turn);
    way.x = -Math.sin(yaw) * bSpeed; way.z = -Math.cos(yaw) * bSpeed;
    softly(way, 'z', PLAYER_RADIUS);
    const free = Math.hypot(way.x, way.z);
    if (free < bSpeed - 1e-6) { // along the border: the bike turns with it
      if (free > 0.3) yaw = wrapAngle(yaw + wrapAngle(Math.atan2(-way.x, -way.z) - yaw) * damp(BIKE_EDGE_TURN, dt));
      bSpeed = free;
    }
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    if (bSpeed > 1e-4) {
      const x0 = pos.x, z0 = pos.z;
      if (moveBy(fx * bSpeed * dt, fz * bSpeed * dt)) {
        // slid along something: the bike turns that way and keeps the speed it slid with; head-on it stops
        const mx = pos.x - x0, mz = pos.z - z0, a = Math.hypot(mx, mz) / dt;
        if (a > 0.02 && mx * fx + mz * fz > 0) yaw = wrapAngle(yaw + wrapAngle(Math.atan2(-mx, -mz) - yaw) * damp(BIKE_SLIDE_RATE, dt));
        // (what the slide costs is taken per second, not per picture: else it crawls at 60 a second and flies at 30)
        if (!(mx * fx + mz * fz > 0)) { bounces(bSpeed); bSpeed = 0; }
        else if (a < 0.3 * bSpeed) { bounces(bSpeed); bSpeed = a; }
        else bSpeed += (Math.min(a, bSpeed) - bSpeed) * damp(BIKE_SCRAPE, dt);
      }
    }
    if (bBack > 0) { way.x = -fx * bBack; way.z = -fz * bBack; softly(way, 'z', PLAYER_RADIUS); moveBy(way.x * dt, way.z * dt); }
    if (own()) eyesFront(dt, wrapAngle(yaw - yaw0), 0.06);
    else if (!aimed && lookIdle > BIKE_LOOK_WAIT) lookYaw += bSpeed > 1.5 ? wrapAngle(yaw - lookYaw) * damp(BIKE_LOOK_RATE, dt) : wrapAngle(yaw - yaw0);
    vel.set(fx * (bSpeed - bBack), fz * (bSpeed - bBack));
    const sway = pace.push > 0.3 ? BIKE_SWAY * (pace.push - 0.3) * Math.sin(bCrank * 2 * Math.PI) : 0;
    bLean += (clamp(Math.atan(omega * bSpeed / 9.81), -0.45, 0.45) + sway - bLean) * damp(BIKE_LEAN_RATE, dt);
    bWheel = (bWheel + (bSpeed - bBack) / (RIDE.wheelRadius * h) * dt) % (2 * Math.PI);
    // cranks: turning while pedalling, else brought level (right pedal forward when about to stop)
    if (pedalling) bCrank = (bCrank + bSpeed * pace.turn * dt) % 1;
    else {
      const rest = bSpeed < 2.5 ? Math.round(bCrank) : Math.round(bCrank * 2) / 2;
      const d = rest - bCrank, step = 1.1 * dt;
      bCrank = Math.abs(d) <= step ? rest % 1 : bCrank + Math.sign(d) * step;
    }
    // a foot goes down as the bike stops and comes up with the first stroke
    const up = bSpeed > 0.8 || (has && bSpeed > 0.1);
    pedalW = up ? Math.min(1, pedalW + dt / 0.35) : Math.max(0, pedalW - dt / 0.45);
    if (wantOff && bSpeed === 0 && pedalW === 0) { wantOff = false; ride = RIDE_OFF; rideT = 0; bSteer = 0; }
  }

  /** The leg is back over: the bike stays here on its stand, the rider stands at its left. */
  function leaveBike(h) {
    const b = bikes.list[bikeK];
    b.x = pos.x; b.y = pos.y; b.z = pos.z; b.h = yaw;
    settleK = bikeK; settleT = 0; settleSteer0 = bSteer; settleLean = BIKE_STAND_LEAN;
    const x0 = pos.x, z0 = pos.z, s = Math.sin(yaw), c = Math.cos(yaw);
    // (moved there, not put there: with a fence on that side the rider stays on this side of it)
    const r = collision.move(x0, z0, x0 + (-c * MOUNT_SIDE + s * MOUNT_BACK) * h, z0 + (s * MOUNT_SIDE + c * MOUNT_BACK) * h, PLAYER_RADIUS, footing(), footing() + PLAYER_HEIGHT);
    if (!groundAt || stepOk(r.x, r.z)) { pos.x = r.x; pos.z = r.z; } // never up onto a platform beside the bike
    const dx = pos.x - x0, dz = pos.z - z0;
    character.setPose('auto', (dx * c - dz * s) / h, (dx * s + dz * c) / h);
    ride = RIDE_NONE; bikeK = -1; mountU = 1; bSpeed = 0; bLean = 0; pace.stop();
    vel.set(0, 0);
  }

  /** Off the bike at once, whatever is going on with it: it stays where it is (whoever is put somewhere else on foot: src/overview-places.js). */
  function dropBike() {
    if (ride === RIDE_NONE) return;
    if (ride !== RIDE_APPROACH) leaveBike(bodyScale());
    else { const b = bikes.list[bikeK]; b.x = bX; b.z = bZ; b.h = bH; settleK = bikeK; settleT = 0; settleSteer0 = bSteer; settleLean = BIKE_STAND_LEAN; ride = RIDE_NONE; bikeK = -1; }
    wantOff = false;
  }

  // ---- falling over (src/falls.js) ---------------------------------------------------------------
  let fall = null; // { on, step(dt), fade(dt), key(), stop(), wall(v), land(v, x, z) }
  /** Off the bike, which falls over to one side (1 left, -1 right) and lies there. */
  function dropped(side) { dropBike(); settleLean = side * BIKE_LIES; }

  /** Put the bike's instance where the bike is now (after the ground height is known). */
  function placeBike(dt) {
    if (!bikes) return;
    const c = bikes.crowd;
    if (ride !== RIDE_NONE) {
      const k = bikeK, held_ = ride !== RIDE_APPROACH;
      const x = held_ ? pos.x : bX, z = held_ ? pos.z : bZ;
      c.setScale(k, bodyScale());
      c.setTransform(k, x, held_ ? pos.y : groundAt ? groundAt(x, z, pos.y) : 0, z, held_ ? yaw : bH);
      c.setWheel(k, bWheel); c.setCrank(k, bCrank * 2 * Math.PI); c.setSteer(k, bSteer); c.setLean(k, bLean, 0);
    }
    if (settleK >= 0) { // a bike just left: it tips onto its stand
      settleT += dt;
      const e = ease(Math.min(1, settleT / 0.5));
      c.setLean(settleK, settleLean * e, 0); c.setSteer(settleK, settleSteer0 + (BIKE_STAND_STEER - settleSteer0) * e);
      if (settleT >= 0.5) settleK = -1;
    }
    if (atEdge > 0) { atEdge -= dt; setHint(HINT_EDGE); return; }
    if (noteT > 0 && !fly) { noteT -= dt; setHint(note); return; }
    if (car?.on) { setHint(car.hint); return; }
    if (fly) { setHint(noLanding > 0 ? HINT_NO_LANDING : HINT_FLY); return; }
    const said = ride === RIDE_NONE ? hintOffered() : '';
    if (said || ride !== RIDE_NONE) { setHint(said ? said : ride === RIDE_ON && !wantOff ? (hasBell() ? HINT_OFF_BELL : HINT_OFF) : ''); return; }
    const near = nearestBike();
    setHint(near < 0 ? '' : paceAt(near).electric ? HINT_ON_ELECTRIC : HINT_ON);
  }

  // ---- indoors ---------------------------------------------------------------------------------
  // While the player is inside a building src/interiors.js answers for walls, floors and the camera's
  // boom: { resolve(x, z, fromX, fromZ), feet, reach(focus, dir, wanted), walk, run, boom }. null: outdoors.
  // Also, if it likes: aim, what the camera looks at instead of the place over his feet (on a seat: src/tram-ride.js); eyes(where), to move his own eyes a little (and how much of his body to leave out); face, the way he looks whichever way he goes; hold, what is in his hands (HOLDS of src/character.js).
  let indoors = null;
  // Who else wants the E key, before the bikes, or with key: 'KeyF' that one, before flying: { act(): was it meant for him?, hint: '' or what the key
  // would do, distance: m, else 0 }.
  // The nearest one that has something to offer is asked, and says so on the screen.
  const offers = []; let bothE = '', bothF = '', both = '';
  function hintOffered() {
    let e = '', f = '', de = Infinity, df = Infinity;
    let last = null;
    for (let i = 0; i < offers.length; i++) { const o = offers[i]; if (o.last) { last = o; continue; } const far = o.distance ?? 0, own = o.key === KEY_FLY; if (far >= (own ? df : de)) continue; const h = o.hint; if (h) { if (own) { f = h; df = far; } else { e = h; de = far; } } }
    if (!e && f) { const near = nearestBike(); if (near >= 0) { e = paceAt(near).electric ? HINT_ON_ELECTRIC : HINT_ON; de = 0; } }
    if (!e && !f && last && nearestBike() < 0) return last.hint;
    if (!e || !f) return e || f;
    if (e !== bothE || f !== bothF) { bothE = e; bothF = f; both = /^E · [^·]+$/.test(e) ? `${e} · ${f}` : de <= df ? e : f; } // each has a key of its own: both can be said
    return both;
  }
  /** Does anybody take the key just pressed? The nearest first; those without a hint may still know what it is for (a lift). */
  function taken(key) {
    offers.sort((a, b) => (a.last ? 1 : 0) - (b.last ? 1 : 0) || (a.hint ? 0 : 1) - (b.hint ? 0 : 1) || (a.distance ?? 0) - (b.distance ?? 0));
    return offers.some((o) => (o.key ?? KEY_BIKE) === key && o.act());
  }

  // ---- camera ----------------------------------------------------------------------------------
  /** No place for the camera: in a building or, from down on the low ground (src/land.js), in the earth behind its walls. Indoors src/interiors.js answers. */
  const shut = (x, y, z) => !indoors && ((landY(x, z) > y && landY(pos.x, pos.z) < 0) || !!collision.pointInSolid?.(x, y, z));
  const camWay = createCameraWay({ collision }); // how far the boom may reach outdoors (src/camera-way.js); in rooms src/interiors.js says
  /** The height the camera stays over: NaN: the ground's own, wherever it is. In the air nobody asks for that. */
  const floorOf = () => (car?.on && car.aloft ? car.below : fly ? (pos.y > 1.5 ? pos.y : Math.min(0, pos.y + 0.15)) : NaN);

  let room_ = 0, roomBoom = CAM_DISTANCE; // 0 outdoors .. 1 indoors, for the length of the boom; the last building's boom
  const ahead = new THREE.Vector3(), dirAhead = new THREE.Vector3(), going = new THREE.Vector3(), was = new THREE.Vector3(), led = new THREE.Vector3(NaN, 0, 0);
  let turning = 0, wasYaw = 0; // rad/s, and where the view was a frame ago
  let posed = false; // the start menu or the page of clothes turns the view: pose()
  let duck = 0; // rad: so much lower than asked for, under a doorway
  const aimAt = (pitch) => { const c = Math.cos(pitch); dir.set(Math.sin(camYaw) * c, Math.sin(pitch), Math.cos(camYaw) * c); };
  // ---- through his own eyes ---------------------------------------------------------------------
  // `eyes` is what V has chosen; the start menu and the page of clothes show him from outside all the same (`posed`). lookPitch is the
  // camera's height in the usual view, where CAM_PITCH is how one stands; here it is how far one looks down, and 0 is level.
  let eyes = false, eyesOn = false, steady = 1, tilt = 0; const eye = new THREE.Vector3(), eyeRoot = new THREE.Quaternion(), eyeLook = new THREE.Quaternion(), eyeTurn = new THREE.Euler(0, 0, 0, 'YXZ');
  const own = () => eyes && !posed, pitched = (v) => (own() ? clamp(v, -EYES_PITCH, EYES_PITCH) : clamp(v, CAM_MIN_PITCH, CAM_MAX_PITCH));
  function setEyes(on) {
    if (!!on === eyes) return; const was = own(); eyes = !!on; if (eyes && settled) lookYaw = yaw; if (own() !== was) lookPitch = pitched(lookPitch + (was ? CAM_PITCH : -CAM_PITCH));
    try { storage?.setItem(EYES_STORAGE_KEY, eyes ? '1' : '0'); } catch { /* private window */ }
  }
  /** What the lens is like: only sent when it changes. */
  const LENS = camera.fov; let wide = 0; // degrees; how much wider it is at speed. The page changes the lens when it changes its shape (a phone is turned)
  function lens(near) { const fov = (camera.userData.lens ?? LENS) + wide; if (camera.near !== near || Math.abs(camera.fov - fov) > 0.02 || (!wide && camera.fov !== fov)) { camera.near = near; camera.fov = fov; camera.updateProjectionMatrix(); } }
  /** At the wheel the lens widens a little with speed, slowly. */
  function widen(dt, most, snap) { const w = car?.on ? most * ease(clamp((car.share - 0.15) / 0.85, 0, 1)) : 0; wide = snap ? w : Math.abs(w - wide) < 0.01 ? w : wide + (w - wide) * damp(1.6, dt); }
  const drop = new THREE.Vector3(); // the eyes of somebody who falls over, from where they usually are
  function eyeCamera(dt, snap) {
    const wheel = car?.on && !car.afoot, seat = wheel || fly || ride >= RIDE_MOUNT || (character && character.poseName !== 'auto'), k = snap ? 1 : damp(CAM_LOOK_RATE, dt), h = bodyScale();
    if (wheel || settled) { const most = settled ? EYES_SEAT : EYES_TURN; lookYaw = yaw + clamp(wrapAngle(lookYaw - yaw), -most, most); }
    camYaw += wrapAngle(lookYaw - camYaw) * k; camPitch += (lookPitch - camPitch) * k; gliding = 0; duck = 0; turning = 0;
    // where they are: in the pose he has; on foot over his feet, at an even height, whichever way the body leans
    if (character) character.eyeAt(eye).applyQuaternion(eyeRoot.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw)); else eye.set(0, EYE_HEIGHT * h, 0);
    if (wheel && !car.stage) { eye.y = Math.min(eye.y, car.top); car.tip(eye, yaw); } // (it is lower than people sit in it: one sees out)
    // falling over (src/falls.js) they go down with the head, softly: how far below and beside where they would be
    { const E = EYES_FALL, on = !!fall?.on && !wheel && !fly, top = EYE_HEIGHT * h, k = snap ? 1 : damp(on ? E.rate : E.up, dt); drop.x += ((on ? eye.x * E.aside : 0) - drop.x) * k; drop.z += ((on ? eye.z * E.aside : 0) - drop.z) * k; drop.y += ((on ? clamp(eye.y - top, E.low - top, 0) : 0) - drop.y) * k; }
    steady = seat ? 0 : snap ? 1 : Math.min(1, steady + dt / 0.5); const w = ease(steady), s = Math.sin(camYaw), c = Math.cos(camYaw);
    if (w > 0) { const bow = ease(clamp((camPitch - 0.5) / 0.9, 0, 1)), on = (0.07 + EYES_BOW * bow) * h; eye.x += (-s * on - eye.x) * w; eye.z += (-c * on - eye.z) * w; const y = (EYE_HEIGHT - 0.04 * bow) * h; eye.y += (y + clamp((eye.y - y) * EYES_BOB, -0.03, 0.03) - eye.y) * w; }
    if (w > 0) { eye.addScaledVector(drop, w); eye.y += leap.y * 0.85 * w; } eye.add(pos); if (posed || (!wheel && shut(eye.x - s * EYES_WALL, eye.y, eye.z - c * EYES_WALL))) for (let i = 0; i < 5; i++) { eye.x += (pos.x - eye.x) * 0.4; eye.z += (pos.z - eye.z) * 0.4; if (!shut(eye.x - s * EYES_WALL, eye.y, eye.z - c * EYES_WALL)) break; }
    const less = indoors?.eyes?.(eye) ?? 0; camera.position.copy(eye);
    // which way: in a car with the car, up and down hill
    const side = clamp((drop.x * c - drop.z * s) / 0.6, -1, 1), fore = clamp((-drop.x * s - drop.z * c) / 0.6, -1, 1);
    const lean = ride === RIDE_ON ? bLean * EYES_LEAN : -side * EYES_FALL.tilt; tilt += (lean - tilt) * (snap ? 1 : damp(8, dt));
    if (wheel) { eyeRoot.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, yaw).multiply(eyeLook.setFromEuler(eyeTurn.set(car.nose, 0, car.list))); camera.quaternion.copy(eyeRoot).multiply(eyeLook.setFromEuler(eyeTurn.set(-camPitch, wrapAngle(camYaw - yaw), 0))); }
    else camera.rotation.set(-clamp(camPitch + fore * EYES_FALL.nod, -EYES_PITCH, EYES_PITCH), camYaw, tilt, 'YXZ');
    widen(dt, EYES_WIDER, snap); lens(indoors || wheel ? EYES_NEAR_IN : EYES_NEAR);
    visual.visible = !!character && less < 1; if (character) character.gone = less; lensRoom.value = 0; lensWay.value.x = 0; lensWay.value.y = pos.y;
    focus.set(pos.x, pos.y + (car?.on ? car.eye : CAM_FOCUS_HEIGHT), pos.z); was.copy(focus); led.copy(focus); wasYaw = camYaw; room_ = indoors ? 1 : 0; if (indoors) roomBoom = indoors.boom; camDistance = boom = Math.min(zoom, indoors ? roomBoom : zoom); // (ready for the usual one)
  }
  /** On the bike or at the wheel: the view turns with it, and a while after he looked round it goes back to the front. */
  function eyesFront(dt, turned, rest = 0) {
    lookYaw += turned; camYaw += turned; if (lookIdle < EYES_WAIT) return;
    lookYaw += wrapAngle(yaw - lookYaw) * damp(EYES_BACK, dt); lookPitch += (rest - lookPitch) * damp(EYES_BACK, dt);
  }
  /** What a bump does to the view: on for a moment as the car went before, and softly back (m, m/s; nothing while it rests). */
  const jolt = { x: 0, z: 0, vx: 0, vz: 0, on: false, calm: !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches };
  function jolted(dt, most) {
    if (!jolt.on) return; const J = jolt, T = Math.min(dt, 0.05), k = Math.min(1, most / Math.max(most, Math.hypot(J.x, J.z)));
    J.vx -= (J.x * 90 + J.vx * 11) * T; J.vz -= (J.z * 90 + J.vz * 11) * T; J.x = (J.x + J.vx * T) * k; J.z = (J.z + J.vz * T) * k;
    if (Math.abs(J.x) + Math.abs(J.z) < 0.002 && Math.abs(J.vx) + Math.abs(J.vz) < 0.02) { J.on = false; J.x = J.z = J.vx = J.vz = 0; return; }
    const c = camera.position, q = eyesOn || indoors ? 1 : Math.min(1, Math.max(0, camWay.room(c.x, c.y, c.z, 0.6) - 0.25) / 0.3); if (!shut(c.x + J.x * q, c.y, c.z + J.z * q)) { c.x += J.x * q; c.z += J.z * q; } // (as far as there is room round the lens)
  }
  let gliding = 0; // s: so long the view still goes over gently from where the start menu had it
  function updateCamera(dt, snap = false) {
    if (own() !== eyesOn) { eyesOn = own(); if (character) character.own = eyesOn; snap = true; steady = 1; }
    if (eyesOn) { if (character && !character.own) character.own = true; eyeCamera(dt, snap); jolted(dt, 0.1); return; }
    const slow = gliding > 0 ? CAM_GLIDE_RATE + (CAM_LOOK_RATE - CAM_GLIDE_RATE) * (1 - gliding / CAM_GLIDE) ** 3 : 0; gliding = snap ? 0 : Math.max(0, gliding - dt);
    const kLook = snap ? 1 : damp(slow || CAM_LOOK_RATE, dt);
    camYaw += wrapAngle(lookYaw - camYaw) * kLook;
    camPitch += (lookPitch - camPitch) * kLook;
    widen(dt, CAR_WIDER, snap);
    const back = car?.on ? 1 + CAR_VIEW * ease(clamp((car.share - 0.15) / 0.85, 0, 1)) : ride === RIDE_ON ? 1 + BIKE_VIEW * ease(clamp((bSpeed - BIKE_VIEW_FROM) / (BIKE_VIEW_TO - BIKE_VIEW_FROM), 0, 1)) : 1;
    if (back !== bView) bView = snap ? back : Math.abs(back - bView) < 1e-4 ? back : bView + (back - bView) * damp(1.5, dt);
    // through a door the view comes closer over a second, at a walk's pace, not in one leap
    room_ = snap ? (indoors ? 1 : 0) : clamp(room_ + (indoors ? dt : -dt) / CAM_ROOM_TIME, 0, 1);
    if (indoors) roomBoom = indoors.boom;
    const open = zoom * bView, near = Math.min(zoom, roomBoom);
    camDistance += (open + (near - open) * ease(room_) - camDistance) * (snap ? 1 : damp(slow ? Math.min(slow, CAM_ZOOM_RATE) : CAM_ZOOM_RATE, dt));

    const aim = indoors?.aim, high = car?.on ? car.eye : CAM_FOCUS_HEIGHT, fx = aim ? aim.x : pos.x, fy = aim ? aim.y : pos.y + (indoors ? high : camWay.head(pos.x, pos.y, pos.z, high)), fz = aim ? aim.z : pos.z; // (held up against a roof, a flying car would have the camera look at a point in it)
    if (snap) focus.set(fx, fy, fz);
    else {
      // As far behind him as if it followed without a break: k times what is missing would be another distance after a long picture than
      // after a short one, 30 cm in a fast car, and the car would jump to and fro before the lens.
      const k = damp(CAM_FOLLOW_RATE, dt), q = dt > 0 ? 1 - k / (CAM_FOLLOW_RATE * dt) - k : 0, known = led.x === led.x; // (led: where he was a picture ago)
      focus.x += (fx - focus.x) * k + (known ? (fx - led.x) * q : 0); focus.y += (fy - focus.y) * k + (known ? (fy - led.y) * q : 0); focus.z += (fz - focus.z) * k + (known ? (fz - led.z) * q : 0);
      // the lagging focus must not cut a corner through a building: the player's own chest never does
      if (shut(focus.x, focus.y, focus.z) || (!indoors && camWay.between(ahead.set(fx, fy, fz), focus.x, focus.y, focus.z))) focus.set(fx, fy, fz);
    }
    led.set(fx, fy, fz);

    // Under the head of a doorway the view goes lower, so that it follows him through instead of leaping in front of the wall above it: the
    // least of a few steps down that leaves the boom free. Looked for a little higher than it is (CAM_DUCK_AHEAD), to be low in time.
    let low = 0;
    if (indoors && !snap && camPitch > 0.05) {
      for (let k = 0; k <= 4; k++) {
        aimAt(camPitch - k * CAM_DUCK_STEP + CAM_DUCK_AHEAD);
        if (indoors.reach(focus, dir, camDistance) > camDistance - 0.12) { low = k * CAM_DUCK_STEP; break; }
      }
    }
    duck = snap ? 0 : duck + (low - duck) * damp(low > duck ? CAM_DUCK_RATE : CAM_DUCK_RATE / 3, dt);
    if (duck < 1e-4) duck = 0;
    // from the focus back to the camera: -forward(camYaw), raised by the pitch
    aimAt(camPitch - duck);

    // Pull in at once out of a wall (never show its inside), let out gently. The one that will be behind him in a moment is seen coming from
    // how the view turns and he goes, and the camera is on its way before it has to leap.
    let soon = camDistance; const floor = indoors ? NaN : floorOf();
    if (!posed && !snap && dt > 0) {
      const k = damp(CAM_AHEAD_RATE, dt), c = Math.cos(camPitch - duck), times = indoors ? 3 : 2;
      turning += (wrapAngle(camYaw - wasYaw) / dt - turning) * k;
      going.x += ((focus.x - was.x) / dt - going.x) * k; going.z += ((focus.z - was.z) / dt - going.z) * k;
      if (indoors || Math.abs(turning) > 0.05 || going.x * going.x + going.z * going.z > 0.04) for (let i = 1; i <= times; i++) {
        const t = (indoors ? CAM_AHEAD : CAM_AHEAD_OUT) * i / times, y = camYaw + clamp(turning * t, -CAM_AHEAD_TURN, CAM_AHEAD_TURN);
        ahead.set(focus.x + going.x * t, focus.y, focus.z + going.z * t);
        if (!indoors && !camWay.goes(focus, ahead)) break;
        dirAhead.set(Math.sin(y) * c, dir.y, Math.cos(y) * c);
        soon = Math.min(soon, Math.max(CAM_AHEAD_LEAST, indoors ? indoors.reach(ahead, dirAhead, camDistance) : camWay.soon(ahead, dirAhead, camDistance, pos.y, floor, boom) + CAM_CLOSE * t));
      }
    } else { turning = 0; going.set(0, 0, 0); }
    wasYaw = camYaw; was.copy(focus);
    if (indoors) {
      const reach = indoors.reach(focus, dir, camDistance);
      soon = Math.min(soon, reach);
      boom = snap || reach < boom ? reach : boom + (soon - boom) * damp(soon < boom ? CAM_AHEAD_IN : CAM_ROOM_OUT_RATE, dt);
    } else {
      soon = Math.min(soon, camWay.clearOfBodies(focus, dir, camDistance, pos.y));
      boom = camWay.follow(dt, boom, camWay.reach(focus, dir, camDistance, pos.y, floor), soon, camDistance, snap);
    }

    camera.position.set(focus.x + dir.x * boom, focus.y + dir.y * boom, focus.z + dir.z * boom); jolted(dt, 0.3);
    // how close to the lens the picture begins: no farther than there is room round it
    lens(indoors ? EYES_NEAR_IN : camWay.near(camWay.room(camera.position.x, camera.position.y, camera.position.z, 0.8), camera.fov, camera.aspect, dt, snap));
    // Same as lookAt(focus), but well defined when the boom is 0.
    camera.rotation.set(-(camPitch - duck), camYaw, 0, 'YXZ');
    visual.visible = boom > HIDE_BODY_WITHIN;
    if (character) character.gone = posed ? 0 : clamp((MELT_BODY_WITHIN - boom) / (MELT_BODY_WITHIN - HIDE_BODY_WITHIN), 0, 1); // no blinking in and out
    if (!posed) lensRoom.value = clamp(boom - CAM_FOLK_KEEP, 0, CAM_FOLK); // who walks right before the lens melts away (posed: src/menu.js and src/photo-mode.js say)
    const melt = indoors || posed ? 0 : clamp(boom - CAM_MELT_KEEP - (car?.on ? 2 : 0), 0, CAM_MELT);
    const L = lensWay.value;
    L.x = snap || Math.abs(melt - L.x) < 0.01 ? melt : L.x + (melt - L.x) * damp(4, dt); L.y = pos.y;
  }

  // ---- api -------------------------------------------------------------------------------------
  // The height of the ground under the player (groundAt, from setGround()) is eased, so a kerb or a
  // ramp never pops.
  const GROUND_RATE = 14;          // 1/s
  function followGround(dt) {
    if (fly || car?.on || (!groundAt && !indoors)) return;
    const g = indoors ? indoors.feet : groundAt(pos.x, pos.z, pos.y), d = g - pos.y;
    pos.y = Math.abs(d) < 0.002 ? g : pos.y + d * (1 - Math.exp(-GROUND_RATE * dt));
  }

  function update(dt) {
    if (!(dt > 0)) return;
    dt = Math.min(dt, 0.1);
    lastX = pos.x; lastZ = pos.z;
    updateLook(dt);
    fall?.fade(dt);
    if (leap.on && (fall?.on || car?.on || fly || ride !== RIDE_NONE || settled)) leap.stop();
    if (fall?.on) fall.step(dt); else if (car?.on) car.step(dt); else if (fly) updateFly(dt); else if (ride === RIDE_NONE) { if (!leap.step(dt)) updateMovement(dt); } else updateBike(dt);
    followGround(dt);
    placeBike(dt);
    updateCharacter(dt);
    updateCamera(dt);
  }

  /** Put the player at (x, z) (pushed out of any wall), facing `yaw`, camera straight behind. */
  function teleport(x, z, newYaw = yaw) {
    car?.leave(); // (it stays where it is)
    fall?.stop(); leap.stop();
    fly = FLY_NONE; flyFast = false; flyVel.set(0, 0, 0);
    const g = groundAt ? groundAt(x, z) : 0, f = footingAt(x, g, z); // put on a deck: what stands below it does not push
    const r = collision.resolve(x, z, PLAYER_RADIUS, f, f + PLAYER_HEIGHT);
    pos.set(r.x, groundAt ? groundAt(r.x, r.z) : pos.y, r.z);
    vel.set(0, 0);
    yaw = wrapAngle(newYaw);
    turnRate = 0;
    object.rotation.y = yaw;
    if (ride !== RIDE_NONE) { // the bike comes along, rider astride
      if (ride === RIDE_APPROACH) character.setPose('ride');
      ride = RIDE_ON; mountU = 1; pedalW = 0; bSpeed = bBack = bHeld = 0; bSteer = 0; bLean = 0; wantOff = false; bGrade = 0; bY = NaN;
    }
    lookYaw = camYaw = yaw; keyYaw = keyPitch = 0;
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
    get speed() { return vel.length(); }, get pushing() { return stick.on ? !!(stick.x || stick.y) : held(KEY_FORWARD) || held(KEY_BACK) || held(KEY_LEFT) || held(KEY_RIGHT); },
    /** The same as a vector: x and z (as y), m/s. */
    get velocity() { return vel; }, get rings() { return rings; },
    /** Where the camera looks (same convention as yaw) and how high it sits, radians. */
    get cameraYaw() { return camYaw; },
    get cameraPitch() { return eyesOn ? camPitch + CAM_PITCH : camPitch; },
    /** V: through his own eyes, or from behind him (kept in the browser). `seesOut`: and that is what is on the screen now. */
    get firstPerson() { return eyes; }, set firstPerson(v) { setEyes(v); }, get seesOut() { return eyesOn; },
    /** Where the hand has put the view: what pose(null, view.yaw, view) goes back to. */
    get view() { return { yaw: lookYaw, pitch: lookPitch, distance: zoom }; },
    /** The start menu's view (src/menu.js): round him at yaw, pitch and distance; null: over to the usual one behind `yaw`, gently, or to `was`, one that view gave. */
    pose(at, behind = yaw, was = null) {
      posed = !!at;
      if (at) { lookYaw = at.yaw; lookPitch = at.pitch; zoom = at.distance; } else { lookYaw = wrapAngle(behind); lookPitch = was?.pitch ?? (eyes ? 0 : CAM_PITCH); zoom = was?.distance ?? CAM_DISTANCE; gliding = CAM_GLIDE; }
    },
    /** The animated character on screen (src/character.js), or null while the capsule stands in. */
    get character() { return character; },
    get characterName() { return characterName; },
    setCharacter,
    nextCharacter,
    /** fn(look) -> look: what he wears over the character (src/wardrobe.js); called without: that has changed. look: what is shown. */
    setDress(fn = dress) { dress = fn; if (!character || !characterName) return; shownLook = dress(LOOKS.find((l) => l.name === characterName)); character.setLook(shownLook); },
    get look() { return shownLook; },
    /** fn(crowd, k): he takes that bike, or rides it and something has changed. */
    setBikeTaken(fn) { onBike = fn; if (ride !== RIDE_NONE) fn(bikes.crowd, bikeK); },
    /** The parked bikes the player may take: { crowd: createBicycleCrowd(), list: [{ x, z, h }] } (src/parked-bikes.js). */
    setBikes(b) { bikes = b; },
    get bikes() { return bikes; },
    /** Is a bike within reach that E would take? */
    get byBike() { return ride === RIDE_NONE && nearestBike() >= 0; },
    /** make(inner) -> the car's side of it (src/driving.js); `car` is that while the player is at the wheel, else null. */
    setCar(make) {
      car = make({
        pos, vel, held: (code) => keys.has(code), stick, damp,
        get yaw() { return yaw; }, set yaw(v) { turnRate = 0; yaw = wrapAngle(v); object.rotation.y = yaw; },
        get lookYaw() { return lookYaw; }, set lookYaw(v) { lookYaw = v; }, get lookPitch() { return lookPitch; }, set lookPitch(v) { lookPitch = v; }, get lookIdle() { return lookIdle; }, get eyes() { return own(); }, eyesFront,
        /** The view from behind turns with the car at once: not through the easing that is there for the mouse, which lags by more or less as pictures come. */ swing(by) { lookYaw += by; camYaw += by; },
        get zoom() { return zoom; }, set zoom(v) { zoom = v; }, get up() { return own() ? -lookPitch : CAM_PITCH - lookPitch; }, under, // (how far he looks up, rad: src/flying-car.js)
        /** A blow has changed its speed by v ahead and s to the right, m/s. */ jolt(v, s) { if (jolt.calm) return; const k = -0.4 * Math.min(1, 10 / Math.max(10, Math.hypot(v, s))), a = Math.sin(yaw), b = Math.cos(yaw); jolt.vx += (-a * v + b * s) * k; jolt.vz += (-b * v - a * s) * k; jolt.on = true; },
        edge() { atEdge = EDGE_STAY; }, get still() { return ride === RIDE_NONE && !fly && !indoors; },
      });
      return car;
    },
    get car() { return car?.on ? car : null; },
    /** make(inner) -> what src/player.js asks of src/falls.js. */
    setFall(make) {
      motion.felled = null; motion.felledBy = 0;
      fall = make({ pos, vel, flyVel, motion, dropBike: dropped, slow(k) { bSpeed *= k; }, get character() { return character; }, get riding() { return ride === RIDE_ON; }, get indoors() { return indoors; }, get yaw() { return yaw; }, set yaw(v) { turnRate = 0; yaw = wrapAngle(v); object.rotation.y = yaw; } });
    },
    /** A hop or a vault (src/leap.js). */ get leap() { return leap; },
    /** Does he lie on the ground just now, or stagger? */
    get fallen() { return !!fall?.on; },
    /** What E does: get on the bike within reach, or off the one being ridden. */
    toggleBike,
    /** Robots (tools/robot): the way to ride with W, as a yaw; null: the keys steer, as for a player. */
    set bikeAim(v) { bikeAim = v; },
    /** Off it at once, and it stays here. */
    leaveBike: dropBike,
    /** 0 on foot, 1 walking to a bike, 2 getting on, 3 riding, 4 getting off, 5 in a car, 6 in a rowing boat. */
    get rideState() { return car?.on ? IN_CAR : indoors?.state ?? ride; },
    get riding() { return ride === RIDE_ON; },
    /** The bike being ridden: its kind's numbers, cadence, how tired the rider is (src/bike-pace.js); null on foot. */
    get bikePace() { return ride >= RIDE_MOUNT ? pace : null; },
    /** Resolves true when the first character is on screen, false if the capsule stays. */
    characterReady: null,
    /** Let go of every key that is held, as when the window loses the focus (a page over the game: src/passport-book.js); take the mouse again. */
    release: releaseAll, lock: requestLock,
    // Fingers (src/touch.js). steer({ x, y, run }): where the thumb pushes, null: it is gone; put down it gets up who has fallen, as a key does. turn(): the view, in radians, times the look
    // speed of the settings; by itself: it follows him, nobody has looked. hold(): a key of the air that is a button there.
    steer(to) { if (to && !stick.on && fall?.on) fall.key(); stick.on = !!to; if (to) { stick.x = to.x; stick.y = to.y; stick.run = !!to.run; stick.two = !!to.two; } },
    /** What the keys, the thumb or the stick ask for now: x to the right, y ahead, quick (src/row-boat.js). */
    get wants() { asks.x = sideways(); asks.y = forth(); asks.quick = quick(); return asks; },
    turn(by, up, itself = false) { if (itself && indoors?.face !== undefined) return; const k = itself ? 1 : lookSpeed; lookYaw += by * k; lookPitch = pitched(lookPitch + up * k); if (!itself) lookIdle = 0; },
    zoomBy(f) { zoom = clamp(zoom * f, CAM_MIN_DISTANCE, CAM_MAX_DISTANCE); },
    /** Whoever plays with other keys: what the line at the foot of the screen says for them; null: as it is. `hint` stays as it is. */
    hintWords(fn) { inWords = fn; const t = hintShown; hintShown = ''; setHint(t); },
    hold(code, down) { if (down) keys.add(code); else keys.delete(code); },
    /** The line at the foot of the screen, '' for none. */
    get hint() { return hintShown; },
    /** s since the player turned the view. */
    get lookIdle() { return lookIdle; },
    get lookSpeed() { return lookSpeed; }, set lookSpeed(v) { lookSpeed = clamp(v || 1, 0.1, 5); },
    /** Put the character in an idle pose ('auto' = stand / walk / run from speed; 'wait', 'phone', 'sit', 'ride'). */
    setPose(name) { character?.setPose(name); },
    /** Walk on raised ground: fn(x, z) -> height (src/people-places.js groundY). null: flat. */
    setGround(fn) { groundAt = camWay.ground = fn; if (fn) pos.y = fn(pos.x, pos.z); },
    /** What the camera keeps clear of outdoors (src/camera-way.js): src/world-start.js gives it the faces, src/main.js the trains and buses. */
    cameraWay: camWay,
    /** fn(x, z) -> the river's level there, NaN on land: how low one can fly. */
    setRiver(fn) { riverAt = camWay.river = fn; },
    /** The ground height the player follows (what setGround() was given), or null. */
    get groundAt() { return groundAt; },
    /** Move by (dx, dz) through collision, as normal movement does. Camera and facing are left alone; nothing pushes who flies.
     *  With `dt`: pushed out of another body, which moves at `speed`. No faster than both go together and a little more,
     *  so that who squeezes out between two parked cars does not jump. */
    displace(dx, dz, dt = 0, speed = 0, solid = false) {
      if (fly && solid) { // a car, a bus, a tram: he flies no farther than that
        const d = Math.hypot(dx, dz), x0 = pos.x, z0 = pos.z; if (d < 1e-6) return; if (!airFree(x0 + dx, pos.y, z0 + dz) || into(x0 + dx, pos.y, z0 + dz)) { pos.x = lastX; pos.z = lastZ; flyVel.x = flyVel.z = 0; return; } pos.x += dx; pos.z += dz; brushes(x0, z0);
        const on = (flyVel.x * dx + flyVel.z * dz) / (d * d); if (on < 0) { flyVel.x -= dx * on; flyVel.z -= dz * on; } return;
      }
      if (fly || car?.on || fall?.on || settled || leap.vaults || (ride !== RIDE_NONE && ride !== RIDE_ON)) return; // (getting on or off a bike is one movement, never pushed about)
      const d = Math.hypot(dx, dz), most = dt > 0 ? (vel.length() + speed + PUSH_EASE) * dt : d, k = d > most ? most / d : 1;
      if (pos.x === stillX && pos.z === stillZ && d < STILL) return; // (stands still in a gap with no room to spare: trembles())
      moveBy(dx * k, dz * k);
      if (solid && ride === RIDE_ON && bSpeed > 0.5 && d > 1e-6) { const on = (Math.sin(yaw) * dx + Math.cos(yaw) * dz) / d; if (on > 0.5) { const v = bSpeed * on; bounces(speed < 0.3 ? v : 0); bSpeed -= v; } } // (the bike against a car)
      // between a car and a post with less room than the body: back to where it had room, not on through
      if (bodyAt?.(pos.x, pos.z, PLAYER_RADIUS - 0.03) && !bodyAt(lastX, lastZ, PLAYER_RADIUS - 0.03)) { pos.x = lastX; pos.z = lastZ; vel.set(0, 0); bSpeed = 0; }
    },
    /** fn(x, z, r) -> does a car or anybody stand there? (a bike is not rolled out into it) */
    setBodies(fn) { bodyAt = fn; },
    /** Where he was when this picture began. */ get cameFrom() { came.x = lastX; came.z = lastZ; return came; },
    takeOff,
    /** { x, z } m/s: he is walked that way, whatever the keys say; null: they steer again. */
    lead(v) { walked = v; },
    /** He sits, on the ground or on a seat: nobody pushes him about, in his own eyes the body stays as it is when he looks round, and no bike is offered. */
    get settled() { return settled; }, set settled(v) { settled = !!v; },
    /** A line at the foot of the screen for some seconds, outdoors. */
    note(text, s = 6) { note = text; noteT = s; },
    /** May F take off? (src/main.js: the development server; src/cheat.js) */
    get canFly() { return canFly; },
    set canFly(v) { canFly = !!v; },
    get flying() { return fly !== FLY_NONE; }, get flyingFast() { return fly === FLY_ON && flyFast; },
    /** Inside a building (src/interiors.js): what answers instead of the outdoors' collision; null: outdoors. */
    setIndoors(way) { indoors = way; },
    get indoors() { return !!indoors; },
    /** { act(), hint, distance? }: is offered the E key before the bikes are. More than one may be: the nearest gets it. `last`: only when nobody else has a word to say, a bike or a car neither. */
    setInteract(i) { if (i && !offers.includes(i)) offers.push(i); },
    /** What he stands in has moved (src/tram-ride.js): he is at (x, z) now, dy higher and turned by `turn`, camera and all. */
    carry(x, z, turn, dy) {
      const c = Math.cos(turn), s = Math.sin(turn), dx = x - pos.x, dz = z - pos.z, ax = focus.x - pos.x, az = focus.z - pos.z, vx = vel.x;
      pos.set(x, pos.y + dy, z); focus.set(x + ax * c + az * s, focus.y + dy, z - ax * s + az * c); led.x = NaN; vel.set(vx * c + vel.y * s, vel.y * c - vx * s);
      yaw = wrapAngle(yaw + turn); lookYaw += turn; camYaw += turn; object.rotation.y = yaw; fromX += dx; fromZ += dz; turnX += dx; turnZ += dz; stillX = NaN;
    },
    /** Up or down by dy at once, camera and all (a lift). */
    lift(dy) { pos.y += dy; focus.y += dy; updateCamera(0.001); },
    /** Put the player exactly here, without asking the outdoors' collision. */
    place(x, y, z, newYaw = yaw) {
      car?.leave(); fall?.stop(); leap.stop();
      pos.set(x, y, z); vel.set(0, 0); turnRate = bBack = 0; fly = FLY_NONE; flyVel.set(0, 0, 0);
      yaw = lookYaw = camYaw = wrapAngle(newYaw);
      object.rotation.y = yaw;
      updateCamera(0, true);
    },
  };
  try { setEyes(storage?.getItem(EYES_STORAGE_KEY) === '1'); } catch { /* private window */ }
  updateCamera(0, true);
  api.characterReady = setCharacter(CHARACTER_NAMES.includes(stored) ? stored : DEFAULT_CHARACTER);
  return api;
}
