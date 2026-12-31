// The player's car: how it gathers speed, changes gear, rolls out, brakes and turns (src/car-pace.js). Seconds, no world.
//   node --expose-gc tools/test_car_pace.mjs [--table]
import { CAR_PACE, MPH, PEDAL, carPace, createMotor, steerMost, stopsIn } from '../src/car-pace.js';
let bad = 0; const check = (ok, what, note = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}${note ? `: ${note}` : ''}`); if (!ok) bad++; };
const HZ = 60, m = createMotor();
/** From standing for `s` seconds: when each of `marks` m/s was reached, how far that was, the speed at the end, what each second gained. */
function run(K, floor, s, hz = HZ, marks = [10, 20, 26]) {
  m.on(K); let v = 0, x = 0; const at = {}, gain = [], shifts0 = m.shifts; let last = 0, least = 9, slips = 0;
  for (let i = 0; i < s * hz; i++) { const w = m.step(1 / hz, v, true, floor); if (w < v - 1e-3) slips++; v = w; x += v / hz; for (const q of marks) if (v >= q && !(q in at)) at[q] = [(i + 1) / hz, x]; if ((i + 1) % hz === 0) { gain.push(v - last); last = v; } }
  return { v, x, at, gain, shifts: m.shifts - shifts0, slips, least };
}
const f1 = (n) => n.toFixed(1), rows = {};
for (const [name, K] of Object.entries(CAR_PACE)) {
  const W = run(K, false, 60), F = run(K, true, 90); rows[name] = { W, F, K };
  console.log(`${name}: with W ${f1(W.v * MPH)} mph, 0-10 m/s ${f1(W.at[10][0])} s; with Shift ${f1(F.v * MPH)} mph, 0-10 ${f1(F.at[10][0])} s, 0-20 ${f1(F.at[20][0])} s in ${F.at[20][1].toFixed(0)} m, 0-26 ${F.at[26] ? `${f1(F.at[26][0])} s in ${F.at[26][1].toFixed(0)} m` : '-'}; stands from 20 m/s in ${f1(stopsIn(K, 20))} m, from ${f1(K.top)} in ${f1(stopsIn(K, K.top))} m`);
  check(Math.abs(W.v - K.cruise) < 0.6, 'W alone goes up to its cruise', `${f1(W.v)} of ${K.cruise} m/s`);
  const heavy = name === 'truck' || name === 'bus'; // (nobody races those)
  check((heavy ? F.v > 19 && F.v < 25 : F.v > 26 && F.v < 33) && Math.abs(F.v - K.top) < 1, 'the foot to the floor finds its top where the air holds it', `${f1(F.v)} m/s`);
  check(heavy ? F.gain[0] > 1.4 && F.gain[0] < 2.2 && F.gain[2] > 1.2 * F.gain[7] && F.gain[7] > 1.5 * F.gain[12] && F.gain[12] > F.gain[20] : F.gain[0] > 2.5 && F.gain[0] > 1.6 * F.gain[7] && F.gain[7] > 1.3 * F.gain[12] && F.gain[12] > F.gain[20] && F.gain[20] < 0.5, 'a strong start, then ever less', F.gain.filter((_, i) => [0, 1, 2, 4, 7, 12, 20].includes(i)).map(f1).join(' ') + ' m/s a second');
  check(heavy ? F.shifts > 2 && F.shifts < 5 && W.shifts > 2 && W.shifts < 5 : F.shifts === 4 && W.shifts === 4, heavy ? 'its gears one after the other' : 'five gears, each taken once', `${W.shifts} and ${F.shifts} changes`);
  check(heavy ? stopsIn(K, 20) > 28 && stopsIn(K, 20) < 40 : stopsIn(K, 20) < 28 && stopsIn(K, 20) > 20, heavy ? 'it needs longer to stand than a car' : 'its brakes are those of a car');
}
check(rows.small.F.at[20][0] < rows.suv.F.at[20][0] && rows.suv.F.at[20][0] < rows.van.F.at[20][0] && rows.small.F.v > rows.van.F.v, 'the small one is quick, the van takes its time');
const K = CAR_PACE.sedan;
{ // the same whatever the pictures a second
  const a = run(K, true, 20, 25), b = run(K, true, 20, 144); check(Math.abs(a.v - b.v) < 0.35 && Math.abs(a.x - b.x) < 12, 'the same at 25 and 144 pictures a second', `${f1(a.v)}, ${f1(b.v)} m/s; ${f1(a.x)}, ${f1(b.x)} m`); }
{ // no key: it rolls out
  let v = 20, t = 0, x = 0, first = 0; m.on(K); for (let i = 0; i < 120; i++) m.step(1 / HZ, 20, true, false); while (v > 0 && t < 60) { const w = m.step(1 / HZ, v, false, false); if (!first) first = (v - w) * HZ; v = w; x += v / HZ; t += 1 / HZ; } check(v === 0 && t > 10 && t < 30 && first < 2.5, 'without a key it rolls out and stands', `${f1(t)} s, ${f1(x)} m, ${f1(first)} m/s^2 at first`); }
{ // Shift at 45 mph: a gear down and on
  m.on(K); let v = 0; for (let i = 0; i < 40 * HZ; i++) v = m.step(1 / HZ, v, true, false); const g = m.gear, v0 = v; let low = g; for (let i = 0; i < 6 * HZ; i++) { v = m.step(1 / HZ, v, true, true); low = Math.min(low, m.gear); } check(low < g && v > v0 + 2.5, 'the foot to the floor takes a gear down and goes on', `gear ${g + 1} to ${low + 1}, ${f1(v0)} to ${f1(v)} m/s`);
  for (let i = 0; i < 30 * HZ; i++) v = m.step(1 / HZ, v, true, false); check(Math.abs(v - K.cruise) < 0.8, 'and off it again it falls back to the cruise', `${f1(v)} m/s`); }
{ let v = 6; m.on(K); for (let i = 0; i < 30 * HZ; i++) v = m.step(1 / HZ, v, true, false, 0.08); check(v > 12, 'it climbs 8 %', `${f1(v)} m/s`); }
{ let worst = 0, r = []; for (const v of [3, 8, 14, 20, 31]) { const s = steerMost(K, v, 2.7, 0.75), side = (v * v * Math.tan(s)) / 2.7; worst = Math.max(worst, side); r.push((2.7 / Math.tan(s)).toFixed(0)); } check(worst <= K.grip + 1e-6, 'it never turns tighter than the tyres hold: no spinning', `radius ${r.join(', ')} m at 3, 8, 14, 20, 31 m/s`); }
check(carPace('minivan').name === 'van' && carPace('hatchB').name === 'small' && carPace('suvC').name === 'suv' && carPace(undefined).name === 'sedan', 'every body has its numbers');
if (globalThis.gc) { m.on(K); let v = 0; for (let i = 0; i < 1e4; i++) v = m.step(1 / HZ, v, true, true); gc(); const h = process.memoryUsage().heapUsed; for (let i = 0; i < 2e5; i++) v = m.step(1 / HZ, v, i % 900 > 200, i % 1800 > 900); const d = (process.memoryUsage().heapUsed - h) / 2e5; check(d < 24, 'nothing is allocated on the way', `${d.toFixed(1)} bytes a picture`); }
console.log(bad ? `${bad} FAILED` : 'car pace: all good'); process.exit(bad ? 1 : 0);
