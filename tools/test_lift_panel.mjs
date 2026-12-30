// The panel in the lifts: node tools/test_lift_panel.mjs
//   keys     up and down go through every floor, round the ends once, and a held key stops there
//   floors   of every lift of every building: from the lowest to the highest, each once, each with a name of its own
//   ride     no trip is a leap or a wait
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { decodeBuilding } from '../src/interiors-data.js';
import { choose, floorsOf, keyed, rideTime } from '../src/lift-floors.js';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public/interiors');
let failures = 0, checks = 0, lifts = 0, most = 0;
const check = (ok, what) => { checks++; if (!ok) { failures++; console.log(`  FAIL ${what}`); } };

for (const n of [2, 5, 26]) {
  let k = 0; const seen = new Set([0]);
  for (let i = 1; i < n; i++) seen.add(k = choose(k, 1, n));
  check(seen.size === n && k === n - 1, `up goes through all ${n} floors`);
  check(choose(k, 1, n, true) === n - 1 && choose(k, 1, n) === 0, `at the top of ${n}: a held key stops, a new press goes round`);
  check(choose(0, -1, n, true) === 0 && choose(0, -1, n) === n - 1, `at the foot of ${n}: the same`);
}
check(keyed('ArrowUp', 3, 9) === 4 && keyed('ArrowDown', 3, 9) === 2 && keyed('ArrowUp', 8, 9, true) === 8, 'the arrows go one floor up and down');
check([0, 4, 8].every((k) => keyed('Home', k, 9) === 0 && keyed('End', k, 9) === 8), 'Home and End jump to the lowest and the highest floor');
check(keyed('KeyW', 3, 9) === null, 'the walking keys are not taken');
check(choose(0, 1, 1) === 0, 'a lift with one floor stays there');
check(rideTime(3) > 1.2 && rideTime(3) < 2 && rideTime(80) < 4 && rideTime(-3) === rideTime(3), 'a floor takes 1.5 s, the whole tower under 4');

for (const [ref] of JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')).buildings) {
  const f = fs.readFileSync(path.join(DIR, `${ref.replace('/', '-')}.bin`)), b = await decodeBuilding(f.buffer.slice(f.byteOffset, f.byteOffset + f.length));
  for (const l of b.lifts) {
    lifts++;
    const F = floorsOf(b, l); most = Math.max(most, F.length);
    check(F.every((q, i) => !i || q.y > F[i - 1].y + 1), `${ref}: the lift's floors rise`);
    check(new Set(F.map((q) => q.stop)).size === l.stops.length, `${ref}: every stop once`);
    check(new Set(F.map((q) => q.label)).size === F.length && F.every((q) => q.label && q.label.length <= 3), `${ref}: every floor has a short name of its own (${F.map((q) => q.label).join(' ')})`);
  }
}
console.log(`${failures ? `${failures} of ${checks} checks FAILED` : `all ${checks} checks pass`}: ${lifts} lifts, ${most} floors at most`);
process.exit(failures ? 1 : 0);
