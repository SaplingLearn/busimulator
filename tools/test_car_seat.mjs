// The player at the wheel: on the driver's seat, left of the middle, under the roof, both hands on the rim however far it is turned. In every
// body that can be driven, for a small, a usual and a tall figure. No world.   node tools/test_car_seat.mjs
import * as THREE from 'three';
import { BODIES, WHEEL_TILT, createVehicles, wheelTurn } from '../src/vehicles.js';
import { BONE, DRIVE_UP, LOOKS, Pose, REFERENCE_HEIGHT, bonePoint, cabinOf, climbTime, createCharacter, doorAt, entryOf, jointPosition, poseDrive, poseEnter, rimAt } from '../src/character.js';
let bad = 0; const check = (ok, what, note = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${note ? `: ${note}` : ''}`); };
createVehicles(); const pose = new Pose(), rest = new Pose(), v = new THREE.Vector3(), hand = new THREE.Vector3(), rim = new THREE.Vector3(), C = {};
const palm = [BONE.handL, BONE.handR].map((b) => jointPosition(rest, b).add(new THREE.Vector3(0, -0.075, 0))); // the middle of the closed hand
let off = 0, offAt = '', high = -9, highAt = '', low = 9, seats = 0, right = 0, far = 0, knee = -9, kneeAt = '';
for (const B of BODIES) {
  if (B.type < 0 || B.type > 6) continue; const c = B.cab; seats++;
  if (!c) { check(false, `${B.name} says where its driver sits`); continue; }
  if (!(c.x < -0.25 && c.x > -B.wid / 2 + 0.3)) right++;
  if (Math.abs(c.wheel[1] - c.back + 0.52) > 0.1 || c.wheel[0] < c.seat + 0.15) far++;
  for (const h of [0.93, 1, 1.08]) {
    cabinOf(c, h, WHEEL_TILT, C);
    for (let s = -0.75; s <= 0.751; s += 0.125) {
      const turn = wheelTurn(s); poseDrive(pose, turn, C);
      for (const side of [-1, 1]) { bonePoint(pose, side < 0 ? BONE.handL : BONE.handR, palm[side < 0 ? 0 : 1], hand); const d = hand.distanceTo(rimAt(side, turn, C, rim)) * h; if (d > off) { off = d; offAt = `${B.name}, ${h}, ${s}`; } }
    }
    const top = (pose.root.y + DRIVE_UP) * h - c.ceil; if (top > high) { high = top; highAt = `${B.name}, ${h}`; } low = Math.min(low, (pose.root.y * h - c.floor));
    for (const b of [BONE.shinL, BONE.shinR]) { jointPosition(pose, b, v); const k = v.y * h - c.wheel[0]; if (k > knee) { knee = k; kneeAt = `${B.name}, ${h}`; } }
  }
}
check(seats >= 15 && !right, 'the driver sits on the left in every body', `${seats} bodies`);
check(!far, 'the steering wheel stands before that seat, within reach');
check(off < 0.03, 'both hands are on the rim, wherever it is turned', `at most ${(off * 1000).toFixed(0)} mm off (${offAt})`);
check(high < 0.005, 'the head stays under the roof', `${(high * 100).toFixed(1)} cm (${highAt})`);
check(low > 0.12, 'and he sits over the floor', `${low.toFixed(2)} m`);
check(knee < 0.02, 'the knees are no higher than the middle of the wheel', `${(knee * 100).toFixed(1)} cm (${kneeAt})`);
{ // the wheel turns the way the car does, to the left over 0
  let up = true; for (let s = -0.7; s < 0.7; s += 0.05) up &&= wheelTurn(s + 0.05) > wheelTurn(s); check(up && wheelTurn(0) === 0 && wheelTurn(0.75) < 1.8, 'the wheel turns with the front wheels, and never so far that the arms cross', `${wheelTurn(0.75).toFixed(2)} rad at most`); }
{ // the figure itself, in its own clothes
  let worst = 0; const box = new THREE.Vector3(); for (const l of LOOKS) { const who = createCharacter(l); who.setPose('drive', 0, 0, null); cabinOf(BODIES[0].cab, who.height / REFERENCE_HEIGHT, WHEEL_TILT, C); who.update(0.02, { speed: 9, turnRate: 1, cabin: C, wheel: 0.6 }); if (who.object.rotation.x || who.object.rotation.z) worst++; bonePoint(who.pose, BONE.handL, palm[0], box); if (box.distanceTo(rimAt(-1, 0.6, C, rim)) > 0.03) worst++; who.dispose?.(); } check(!worst, `each of the ${LOOKS.length} figures holds it`); }
{ // through either door, for every body and size: no leap, the head under the roof, the feet over the ground, the hands of the last picture on the wheel
  let leap = 0, leapAt = '', roof = -9, roofAt = '', foot = 9, end = 0, shut = 0, away = 9; const was = Array.from({ length: 15 }, () => new THREE.Vector3()), end0 = new Pose(), crown = jointPosition(rest, BONE.head).add(new THREE.Vector3(0, 0.23, 0));
  for (const B of BODIES) if (B.type >= 0 && B.cab?.hinge) for (const h of [0.93, 1.08]) for (const side of [-1, 1]) for (const rise of [0, 0.15]) {
    const c = B.cab, W = entryOf(c, h, side, side * (B.wid / 2 + 0.5), -c.door[0] - 0.18, rise), N = Math.round((side < 0 ? 100 : 135) * climbTime(c)); cabinOf(c, h, WHEEL_TILT, C); if (doorAt(0, side) || doorAt(1, side)) shut++;
    for (let i = 0; i <= N; i++) {
      W.u = i / N; W.open = 1.15 * doorAt(W.u, side); poseEnter(pose, W.u, W, 0, C);
      for (let b = 0; b < 15; b++) { jointPosition(pose, b, v); if (i && v.distanceTo(was[b]) > leap) { leap = v.distanceTo(was[b]); leapAt = `${B.name} ${h} ${side} u ${W.u.toFixed(2)} joint ${b}`; } was[b].copy(v); }
      bonePoint(pose, BONE.head, crown, v); const out = Math.abs(v.x * h + c.x); if (out < B.wid / 2 - 0.22) { const t = v.y * h - c.ceil; if (t > roof) { roof = t; roofAt = `${B.name} ${h} ${side} u ${W.u.toFixed(2)}`; } }
      foot = Math.min(foot, was[BONE.footL].y, was[BONE.footR].y);
      if (i === 0) { const r = side * (B.wid / 2 + 0.5); away = Math.min(away, 0.2 - Math.hypot(pose.root.x * h + c.x - r, pose.root.z * h - (c.door[0] + 0.18))); }
    }
    poseDrive(end0, 0, C); for (let b = 0; b < 15; b++) end = Math.max(end, jointPosition(end0, b).distanceTo(jointPosition(pose, b)));
  }
  check(leap < 0.1, 'getting in is one movement', `at most ${(leap * 100).toFixed(1)} cm in 13 ms (${leapAt})`); check(roof < 0.045, 'he ducks under the roof (5 cm thick)', `${(roof * 100).toFixed(1)} cm (${roofAt})`);
  check(foot > 0.05, 'the feet stay on the ground or over it', `${foot.toFixed(3)} m`); check(end < 1e-6 && !shut, 'it ends at the wheel, with the door shut'); check(away > 0.19, 'and begins where he stands');
}
console.log(bad ? `${bad} FAILED` : 'car seat: all good'); process.exit(bad ? 1 : 0);
