// Places where the player used to be thrown, or to stick, on a small made-up world: the
// general causes behind the robot's findings (docs/streets/reports/snags.md). Plain node, two seconds:
//
//   node tools/test_snags.mjs
//
// A post is a short wall with its thickness as `pad`; a car is a body of src/obstacles.js that moves
// the player with displace(), in the order src/main.js does it.
import * as THREE from 'three';
import { buildCollision } from '../src/collision.js';
import { createObstacles } from '../src/obstacles.js';
import { createPlayer, WALK_SPEED, BIKE_SPEED, PLAYER_RADIUS as R } from '../src/player.js';

let failures = 0;
const check = (ok, label, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? '  (' + detail + ')' : ''}`); if (!ok) failures++; };
const on = {}, target = () => ({ addEventListener: (type, fn) => { on[type] = fn; }, removeEventListener() {} });
const doc = { ...target(), defaultView: target(), pointerLockElement: null, hidden: false }, canvas = { ...target(), ownerDocument: doc, requestPointerLock() {} };
const key = (type, code) => on[type]({ code, repeat: false, target: {}, preventDefault() {} }), tap = (code) => { key('keydown', code); key('keyup', code); };
const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI; let DT = 1 / 30; // (3 and 4 run at the game's own 60 a second as well: small steps are another case)

const col = buildCollision({ models: { campuses: [{ id: 'charles-river', buildings: [] }] }, footprints: [] });
col.setBounds({ minX: -100, maxX: 100, minZ: -100, maxZ: 100 });
const post = (x, z, pad) => ({ ax: x, az: z, bx: x + 0.01, bz: z, top: 3, pad });
col.addWalls([
  post(0.5, 0, 0.1),                                                    // beside the car of 1
  post(20, 0, 0.2),                                                     // 3: a tree
  { ax: 40, az: -10, bx: 40, bz: 10, top: 3 },                          // 3: a wall
  post(-29.4, -0.9, 0.2),                                               // 2: a trunk between the player and one side of the bike
  post(60, 0, 0.2), post(60.95, 0, 0.2),                                // 3: a tree close by a house: less room than the body needs
], 'post');

const ob = createObstacles(), out = { x: 0, z: 0, hit: -1 }; let cars = [], pushes = 0;
const bodies = () => { for (const [x, z, h] of cars) ob.addBox(x, z, h, 2.3, 0.9, 0, 0, ob.KIND.car); ob.swap(); };
const p = createPlayer({ scene: new THREE.Scene(), camera: new THREE.PerspectiveCamera(60, 1.6, 0.3, 6000), domElement: canvas, collision: col.forPlayer });
p.setBodies((x, z, r) => ob.blocked(x, z, r, ob.KIND.player, p.position.y) >= 0);
/** One frame as src/main.js runs it: how far the player got. */
function frame() {
  const x = p.position.x, z = p.position.z, state = p.rideState;
  p.update(DT);
  ob.pushOut(p.position.x, p.position.z, R, out, ob.KIND.player, p.position.y);
  if (out.hit >= 0) { pushes++; p.displace(out.x - p.position.x, out.z - p.position.z); }
  bodies();
  return state === p.rideState ? Math.hypot(p.position.x - x, p.position.z - z) : 0; // (the origin changes over when the leg goes over the bike)
}

console.log('1. between a parked car and a post, with less room than the body needs');
{
  cars = [[-1, 0, 0]]; bodies(); let most = 0, pressed = 0;
  for (const [x, yaw] of [[0.15, 0], [0.3, 0], [0.15, 0.2], [0.3, -0.2], [0.6, 0.35], [0, -0.35]]) {
    p.teleport(x, 3, yaw); key('keydown', 'KeyW');
    for (let i = 0; i < 180; i++) { most = Math.max(most, frame()); if (Math.abs(p.position.z) < 0.15 && p.position.x > -0.1 && p.position.x < 0.4) pressed++; }
    on.blur({});
  }
  check(most < WALK_SPEED * DT + 0.1, 'nobody is thrown', `at most ${most.toFixed(2)} m a frame`);
  check(pressed === 0, 'nor pressed through', `${pressed} frames in the gap`);
}

console.log('2. getting on a parked bike');
if (!await p.characterReady) check(false, 'the character is built without a browser');
else {
  const inst = { wheel: 0, crank: 0, steer: 0, lean: 0 }, bike = { x: 0, z: 0, h: 0 };
  p.setBikes({ list: [bike], crowd: { setTransform() {}, setScale() {}, setWheel(i, v) { inst.wheel = v; }, setCrank(i, v) { inst.crank = v; }, setSteer(i, v) { inst.steer = v; }, setLean(i, v) { inst.lean = v; }, getWheel: () => inst.wheel, getCrank: () => inst.crank, getSteer: () => inst.steer, getLean: () => inst.lean } });
  const mount = (x, z, px, pz, h = 0) => { on.blur({}); if (p.riding) { tap('KeyE'); for (let i = 0; i < 3 / DT; i++) frame(); } Object.assign(bike, { x, z, h }); p.teleport(px, pz, 0); bodies(); tap('KeyE'); };
  // the bike points at a parked car half a metre before it, the rider stands on that side: it used to be rolled into the car
  cars = [[-20, -1.9, Math.PI / 2]]; bodies(); mount(-20, 0, -20.7, -0.4);
  let most = 0; pushes = 0; for (let i = 0; i < 120; i++) most = Math.max(most, frame());
  check(p.riding && pushes === 0 && most < 0.2, 'a bike is not rolled out into a parked car', `riding ${p.riding}, ${pushes} frames in the car, at most ${most.toFixed(2)} m a frame`);
  // hemmed in by cars on all sides: it stays where it is
  cars = [[-20, -1.9, Math.PI / 2], [-20, 1.9, Math.PI / 2], [-21.3, 0, 0], [-18.7, 0, 0]];
  mount(-20, 0, -20, 0.05); check(p.rideState === 0, 'hemmed in by cars it stays in its rack');
  // a trunk stands between the player and the place to mount at
  cars = []; mount(-30, 0, -29, 0); let near = 9; for (let i = 0; i < 120; i++) { frame(); near = Math.min(near, Math.hypot(p.position.x + 29.395, p.position.z + 0.9)); }
  check(p.riding && near > 0.2, 'nobody glides through a trunk on the way to the saddle', `riding ${p.riding}, ${near.toFixed(2)} m from its middle at the nearest`);

  console.log('3. riding against things');
  const ride = (x, z, yaw, seconds) => { mount(80, 0, 81, 0); for (let i = 0; i < 4 / DT; i++) frame(); p.teleport(x, z, yaw); key('keydown', 'KeyW'); let slow = 0, run = 0, spin = 0; for (let i = 0; i < seconds / DT; i++) { const y = p.yaw; frame(); run = i > 1 / DT && p.speed < 0.3 ? run + 1 : 0; slow = Math.max(slow, run); spin = Math.max(spin, Math.abs(wrap(p.yaw - y))); } on.blur({}); return { slow: slow * DT, spin }; };
  let r;
  for (const hz of [30, 60, 144]) {
    DT = 1 / hz;
    r = ride(20.25, 6, 0, 5);
    check(p.riding && p.position.z < -3 && r.slow < 0.5 && r.spin < 0.5, `${hz} a second: a tree brushed off its middle is gone round, not stuck to`, `z 6 -> ${p.position.z.toFixed(1)}, slow for ${r.slow.toFixed(1)} s`);
    r = ride(37, 8, -0.7, 5); // (from standing: it takes a second longer to get there since a bike gathers speed as a real one does)
    check(p.position.x < 40 && p.position.z < -3 && p.speed > BIKE_SPEED * 0.5, `${hz} a second: along a wall met at a slant it rides on`, `z 8 -> ${p.position.z.toFixed(1)}, ${p.speed.toFixed(1)} m/s`);
    r = ride(37, 0, -Math.PI / 2, 3);
    check(p.position.x < 40 && Math.abs(p.position.z) < 0.5 && p.speed < 0.3, `${hz} a second: straight into a wall it stops`, `${p.speed.toFixed(2)} m/s`);
    for (const x of [60.475, 60.4, 60.55]) { // jammed between two things it comes out again the way it came (its first step is under a millimetre)
      ride(x, 3, 0, 3); const z = p.position.z; key('keydown', 'KeyS'); for (let i = 0; i < 3 * hz; i++) frame(); on.blur({});
      check(z > 0 && p.position.z > z + 1, `${hz} a second: out of a gap too narrow for it, backwards`, `x ${x}: z ${z.toFixed(2)} -> ${p.position.z.toFixed(2)}`);
    }
  }
  DT = 1 / 30;
  mount(80, 0, 81, 0); for (let i = 0; i < 90; i++) frame(); tap('KeyE'); for (let i = 0; i < 90; i++) frame();
}

console.log('4. along a wall on foot, whichever way the slide goes');
cars = []; bodies();
for (const hz of [30, 60, 144]) {
  DT = 1 / hz; const go = (s) => { const x = p.position.x, z = p.position.z; for (let i = 0; i < s * hz; i++) frame(); return Math.hypot(p.position.x - x, p.position.z - z); };
  const turn = (code, s) => { key('keydown', code); go(s); key('keyup', code); go(0.5); };
  // the wall x = 40, met a little to one side, then the view turns slowly past square to the other side
  p.teleport(39, 0, -Math.PI / 2 + 0.25); key('keydown', 'KeyW'); go(1.5); turn('ArrowRight', 0.4); const a = go(1); on.blur({});
  // running along it one way, then straight at it with the view a little to the other
  p.teleport(39.6, 0, -Math.PI / 2 - 0.25); key('keydown', 'KeyA'); go(0.7); key('keydown', 'KeyW'); key('keyup', 'KeyA'); go(0.5); const b = go(1); on.blur({});
  check(a > 0.3 && b > 0.3, `${hz} pictures a second: a slide that changes its side goes on`, `${a.toFixed(2)} and ${b.toFixed(2)} m in a second`);
}

console.log('5. pressed into the gap between a parked car and a hydrant');
for (const hz of [30, 60]) {
  DT = 1 / hz; let worst = 0, at = '';
  for (let k = 0; k < 24; k++) for (const gap of [0.4, 0.55, 0.66]) { // m between the car's side and the post
    cars = [[0.5 - 0.1 - gap - 0.9, 0, 0]]; bodies(); p.teleport(0.5 - 0.1 - gap / 2, 1.2, (k - 12) * 0.05); key('keydown', 'KeyW'); key('keydown', 'ShiftLeft');
    let way = 0; for (let i = 0; i < 3 * hz; i++) { const d = frame(); if (i >= 2 * hz) way += d; } on.blur({});
    if (p.position.z > -0.2 && way > worst && way < 1) { worst = way; at = `gap ${gap}, turned ${((k - 12) * 0.05).toFixed(2)}`; }
  }
  check(worst < 0.1, `${hz} pictures a second: the player does not tremble there`, `${worst.toFixed(2)} m to and fro in a second${at ? ', ' + at : ''}`);
  // but a car that moves still pushes whoever stands there
  cars = [[-0.9 - 0.35, 0, 0]]; p.teleport(0, 5, 0); bodies(); const x = p.position.x; for (let i = 0; i < hz; i++) { cars = [[-1.25 + i / hz, 5, 0]]; frame(); }
  check(p.position.x - x > 0.7, `${hz} pictures a second: a moving car pushes the player on`, `${(p.position.x - x).toFixed(2)} m`);
}

console.log(failures ? `\n\n${failures} CHECK(S) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
