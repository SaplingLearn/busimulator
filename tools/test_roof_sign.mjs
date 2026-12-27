// The CITGO sign over Kenmore Square (src/roof-sign.js, tools/closeup/roof_sign.py): node tools/test_roof_sign.mjs
// Its sequence, its hours, that nobody reads it mirrored, that steel and faces agree, and what it costs.
import { readFileSync } from 'node:fs';
import * as THREE from 'three';
import { SIGN, signState, signOn, signGeometry } from '../src/roof-sign.js';
import { createClock } from '../src/clock.js';

let bad = 0;
const check = (what, ok, more = '') => { console.log(`${ok ? 'ok  ' : 'FAIL'}  ${what}${more !== '' ? `: ${more}` : ''}`); if (!ok) bad++; };

// ---- the sequence: 28 s, a pure function of the seconds
const at = (t) => { const s = signState(t); return [s.x, s.y, s.z].join(); };
check('all on at the start', at(0) === '0,0,1', at(0));
check('it repeats after 28 s, before zero as well', [0, 5, 11.3, 17.5, 21, 25.8].every((t) => at(t) === at(t + 28) && at(t) === at(t - 56)));
let whole = 0, reds = 0, dark = 0, last = 1, both = 0, up = true;
for (let t = 0, x = 0; t < 28; t += 0.02) {
  const s = signState(t);
  whole ||= s.x === SIGN.rows; reds ||= s.y === SIGN.rings; both ||= s.x > 0 && s.y > 0;
  if (t < 8.5 && s.x < x) up = false;
  x = s.x; if (last && !s.z) dark++; last = s.z;
}
check('the white goes out row by row, wholly', whole && up);
check('the red goes out wholly, and never while white rows are out', reds && !both);
check('dark but for the letters twice', dark === 2, dark);

// ---- the hours: dusk to midnight
const clock = createClock(new URLSearchParams('hour=0'), () => 0), on = (h) => { clock.setHours(h); return signOn(clock); };
check('dark by day', [6, 7, 9, 12, 13, 16, 17.5].every((h) => !on(h)));
check('lit from dusk to midnight', [19.5, 20, 22, 23.99].every(on));
check('dark after midnight', [0, 0.5, 3, 5].every((h) => !on(h)));

// ---- the faces
const g = signGeometry(), p = g.attributes.position, k = g.attributes.aSign, tris = p.count / 3;
check('few triangles', tris < 1500, tris);
const b = THREE.MathUtils.degToRad(SIGN.bearing), a = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3();
for (const [name, side] of [['east', 1], ['west', -1]]) {
  // who stands before this face looks along -out; right of him is out x up turned about, as a camera has it
  const out = new THREE.Vector3(Math.sin(b) * side, 0, -Math.cos(b) * side), right = new THREE.Vector3(0, 1, 0).cross(out);
  let back = 0, blue = 0, span = [9, -9]; const area = [0, 0];
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); c.fromBufferAttribute(p, i + 1); d.fromBufferAttribute(p, i + 2);
    if (a.dot(out) < 0) continue; // the other face
    n.crossVectors(c.clone().sub(a), d.clone().sub(a));
    const kind = k.getX(i), size = n.length() / 2;
    if (kind !== 5 && n.dot(out) <= 0) back++; // (5: the sides of the letters and of the triangle)
    if (kind !== 4) continue;
    blue++;
    for (const v of [a, c, d]) { const r = v.dot(right); span = [Math.min(span[0], r), Math.max(span[1], r)]; }
    const mid = a.clone().add(c).add(d).divideScalar(3).dot(right);
    if (mid > -3.78 && mid < -2.85) area[0] += size; // the I, as it reads
    if (mid > 2.85 && mid < 3.78) area[1] += size;   // where it would stand in a mirror: gap and curves of G and O
  }
  check(`${name} face: everything looks out`, back === 0, back);
  check(`${name} face: the letters stand on it, middle to middle`, blue > 50 && Math.abs(span[0] + span[1]) < 0.1, span.map((v) => v.toFixed(2)));
  const full = 0.93 * SIGN.cap;
  check(`${name} face: it reads from left to right`, Math.abs(area[0] - full) < 0.05 && area[1] < 0.8 * full, area.map((v) => v.toFixed(2)));
}

// ---- the same numbers in the steel
const py = readFileSync(new URL('./closeup/roof_sign.py', import.meta.url), 'utf8');
const nums = (re) => py.match(re)[1].split(',').map(Number), same = (u, v) => u.length === v.length && u.every((x, i) => Math.abs(x - v[i]) < 1e-6);
check('steel and faces stand in one place', same(nums(/^X, Z, BEARING = (.*)$/m), [SIGN.x, SIGN.z, SIGN.bearing]));
check('steel and faces have one size', same(nums(/^BOTTOM, SIZE, OUT, CORNER = (.*)$/m), [SIGN.bottom, SIGN.size, SIGN.out, SIGN.corner]));

console.log(bad ? `${bad} failed` : 'the roof sign is right');
process.exit(bad ? 1 : 0);
