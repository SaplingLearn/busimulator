// The player at the wheel: on the driver's seat, left of the middle, under the roof, both hands on the rim however far it is turned. In every
// body that can be driven, for a small, a usual and a tall figure. No world.   node tools/test_car_seat.mjs
import * as THREE from 'three';
import { BODIES, WHEEL_TILT, createVehicles, wheelTurn } from '../src/vehicles.js';
import { BONE, DRIVE_UP, LOOKS, Pose, REFERENCE_HEIGHT, bonePoint, cabinOf, createCharacter, jointPosition, poseDrive, rimAt } from '../src/character.js';
let bad = 0; const check = (ok, what, note = '') => { if (!ok) bad++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${note ? `: ${note}` : ''}`); };
createVehicles(); const pose = new Pose(), rest = new Pose(), v = new THREE.Vector3(), hand = new THREE.Vector3(), rim = new THREE.Vector3(), C = {};
const palm = [BONE.handL, BONE.handR].map((b) => jointPosition(rest, b).add(new THREE.Vector3(0, -0.075, 0))); // the middle of the closed hand
let off = 0, offAt = '', high = -9, highAt = '', low = 9, seats = 0, right = 0, far = 0, knee = -9, kneeAt = '';
for (const B of BODIES) {
  if (B.type < 0 || B.type > 3) continue; const c = B.cab; seats++;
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
  let worst = 0; const box = new THREE.Vector3(); for (const l of LOOKS) { const who = createCharacter(l); who.setPose('drive'); cabinOf(BODIES[0].cab, who.height / REFERENCE_HEIGHT, WHEEL_TILT, C); who.update(0.02, { speed: 9, turnRate: 1, cabin: C, wheel: 0.6 }); if (who.object.rotation.x || who.object.rotation.z) worst++; bonePoint(who.pose, BONE.handL, palm[0], box); if (box.distanceTo(rimAt(-1, 0.6, C, rim)) > 0.03) worst++; who.dispose?.(); } check(!worst, `each of the ${LOOKS.length} figures holds it`); }
console.log(bad ? `${bad} FAILED` : 'car seat: all good'); process.exit(bad ? 1 : 0);
