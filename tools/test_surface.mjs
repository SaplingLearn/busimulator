// Checks of src/surface.js: what is road and what is sidewalk, the kerbs, ramps and aprons.
//   node tools/test_surface.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildTransitLayout } from '../src/transit-data.js';
import { buildRoadnet } from '../src/roadnet.js';
import { buildCollision, decodeGlbSegments, BAKED_SEGMENTS_PATH } from '../src/collision.js';
import { createSurface, isLowered, ROAD_Y, RAMP, KERB_CAP } from '../src/surface.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const json = (f) => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'));
let failures = 0;
const check = (ok, label, detail = '') => { console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail !== '' ? `  (${detail})` : ''}`); if (!ok) failures++; };

const ground = json('public/data/ground.json'), net = buildRoadnet(json('public/data/roadnet.json')), layout = buildTransitLayout(ground);
const collision = buildCollision({
  models: json('public/data/building-models.json'), footprints: json('public/data/building-footprints.json'), river: json('public/data/river.json'),
  glbSegments: decodeGlbSegments(fs.readFileSync(path.join(ROOT, 'public', BAKED_SEGMENTS_PATH))).segments,
});
collision.setBounds(ground.bounds); collision.addWalls(layout.walls, 'transit');
const t0 = performance.now(), S = createSurface({ ground, layout, net, collision }), ms = performance.now() - t0;
const sum = (list) => list.reduce((a, k) => a + k.length, 0);
console.log(`surface built in ${ms.toFixed(0)} ms: ${S.pieces.length} pieces, ${S.kerbs.length} kerb lines, ${(sum(S.kerbs) / 1000).toFixed(1)} km, ${S.ramps.length} ramps, ${S.aprons.length} aprons, ${S.stats.corners} rounded corners, ${S.stats.smoothed} steps made good`);

const hyp = Math.hypot, o = { x: 0, z: 0, heading: 0 };
const rail = (x, z, pad = 3.4) => { const p = layout.project(x, z); return p.d < layout.at(p.s, {}).h + pad; };

// 1. the carriageways are down
{
  let n = 0, bad = 0, none = 0; const ex = [];
  for (const l of net.lanes) {
    if (l.kind !== 'lane' || !isLowered({ k: l.cls, l: l.layer })) continue;
    for (let s = 1; s < l.length - 1; s += 3) {
      net.sampleLane(l, s, o);
      if (S.tables.some((t) => hyp(t.x - o.x, t.z - o.z) < 5) || rail(o.x, o.z)) continue;
      const top = S.pieceAt(o.x, o.z); if (top?.kind === 'deck') continue; // under another road's deck
      n++; if (!top) { none++; continue; } if (Math.abs(S.surfaceY(o.x, o.z) - ROAD_Y) > 0.001) { bad++; if (ex.length < 5) ex.push(`${o.x.toFixed(0)},${o.z.toFixed(0)}`); }
    }
  }
  // the network has a few links where the base map draws no road (its own gaps, not a height)
  check(bad <= 6, `street lane centres at ${ROAD_Y} m`, `${bad} of ${n} not ${ex.join(' ')}`);
  check(none / n < 0.006, 'lanes run where the map draws a road', `${none} of ${n} samples do not: links the base map lacks`);
}
// 2. what stands on the sidewalk stands on 0
{
  let n = 0, bad = 0; const ex = [];
  for (const b of collision.solids) {
    if (b.base > 0.5 || b.kind !== 'footprint' || b.walkOnly) continue;
    for (const r of b.rings) for (let i = 0; i < r.length; i += 2) { n++; const y = S.surfaceY(r[i], r[i + 1]); if (y < -0.02 && !rail(r[i], r[i + 1])) { bad++; if (ex.length < 5) ex.push(`${r[i].toFixed(1)},${r[i + 1].toFixed(1)}`); } }
  }
  check(bad === 0, 'every building outline point at 0', `${bad} of ${n} ${ex.join(' ')}`);
  let trees = 0, deep = 0; const p = {};
  for (let i = 0; i < ground.trees.length; i += 2) { const [x, z] = [ground.trees[i], ground.trees[i + 1]]; if (!S.isRoad(x, z)) continue; trees++; S.offRoad(x, z, 0.6, p); if (S.isRoad(p.x, p.z)) deep++; }
  check(deep === 0, 'offRoad puts every tree of the map on the sidewalk', `${trees} stood on the road`);
}
// 3. kerbs: road on the right, sidewalk on the left, 0.15 m between them, one signed distance
{
  let n = 0, side = 0, dist = 0, step = 0;
  const inMouth = (s) => { const m = s.c0 + s.L / 2; return S.kerbs[s.kerb].gaps.some(([a, b]) => m > a - 0.3 && m < b + 0.3); };
  for (const s of S.segs) {
    if (s.L < 0.3 || inMouth(s)) continue; // in front of a ramp the road runs a little further
    const mx = (s.ax + s.bx) / 2, mz = (s.az + s.bz) / 2; n++;
    if (S.isRoad(mx + s.nx * 0.03, mz + s.nz * 0.03) || !S.isRoad(mx - s.nx * 0.03, mz - s.nz * 0.03)) side++;
    if (S.kerbDist(mx + s.nx * 0.05, mz + s.nz * 0.05) < 0 || S.kerbDist(mx - s.nx * 0.05, mz - s.nz * 0.05) > 0) dist++;
    const left = (s.bz - s.az) * s.nx - (s.bx - s.ax) * s.nz; if (left <= 0) step++;
  }
  check(side < n * 0.004, 'kerbs have the road on one side and the sidewalk on the other', `${side} of ${n} differ `);
  check(dist < n * 0.004, 'kerbDist is negative on the road', `${dist} of ${n}`);
  check(step === 0, 'the sidewalk is on the left of every kerb line');
  check(S.kerbs.every((k) => k.cum.length === k.pts.length / 2 && k.s.length === k.cum.length), 'every kerb line has its lengths');
  const far = S.kerbDist(77, -45); check(far === KERB_CAP, 'far from a kerb the distance is capped', far);
}
// 4. ramps and aprons: no step inside, flush at the road, level at the back
{
  let step = 0, foot = 0, back = 0, steep = 0;
  for (const r of [...S.ramps, ...S.aprons]) {
    let last = null;
    for (let v = -0.3; v <= r.depth + 0.3; v += 0.05) {
      const y = S.surfaceY(r.x + r.nx * v, r.z + r.nz * v);
      if (last !== null && Math.abs(y - last) > 0.045) { step++; if (process.argv.includes('-v')) console.log(r.kind, r.x.toFixed(1), r.z.toFixed(1), 'v', v.toFixed(2), last.toFixed(3), y.toFixed(3), 'depth', r.depth.toFixed(2)); }
      last = y;
    }
    if (Math.abs(S.surfaceY(r.x - r.nx * 0.2, r.z - r.nz * 0.2) - ROAD_Y) > 0.001) foot++;
    if (Math.abs(S.surfaceY(r.x + r.nx * (r.depth + 0.1), r.z + r.nz * (r.depth + 0.1))) > 0.02) back++;
    if (r.kind === 'ramp' && r.depth > RAMP.depth - 0.01 && -ROAD_Y / r.depth > 0.0751) steep++;
  }
  const m = S.ramps.length + S.aprons.length;
  check(step === 0, 'no step on the middle line of a ramp or an apron', step);
  check(foot <= m * 0.01, 'they start on the road', `${foot} of ${m} do not`);
  check(back <= m * 0.03, 'and end on the sidewalk', `${back} of ${m} do not (two ramps at one corner)`);
  check(steep === 0, 'full ramps are no steeper than 7.5 %', steep);
}
// 5. crossings: how many end at a ramp, a cut island or level ground; no jump on the way over but a kerb
{
  let n = 0, kerb = 0, unexplained = 0; const list = [];
  for (const c of net.crossings) {
    if (!c.walk || c.rail || c.minor) continue;
    const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], L = hyp(dx, dz); if (L < 2) continue;
    n++;
    for (let t = -1, last = null; t <= L + 1; t += 0.05) {
      const x = c.a[0] + (dx / L) * t, z = c.a[1] + (dz / L) * t, y = S.surfaceY(x, z);
      if (last !== null && Math.abs(y - last) > 0.1) {
        kerb++;
        const near = (a) => a.map((r) => ({ d: hyp(r.x - x, r.z - z), r })).sort((p, q) => p.d - q.d)[0], f = near(S.refused), r = near(S.ramps);
        const why = r?.d < 3.6 ? `its ramp lies ${r.d.toFixed(1)} m aside` : f?.d < 2.5 ? f.r.why : null;
        if (!why) unexplained++;
        list.push(`${c.id} at ${x.toFixed(0)}, ${z.toFixed(0)}: ${why ?? 'NO REASON KNOWN'}`);
        break;
      }
      last = y;
    }
  }
  check(kerb / n < 0.07, 'crossings without a kerb in the way', `${n - kerb} of ${n}`);
  check(unexplained <= 2, 'and a known reason for the others (-v lists them)', `${unexplained} without`);
  if (process.argv.includes('-v')) for (const l of list) console.log('      ' + l);
}
// 6. no jump above a kerb anywhere on Commonwealth Avenue, and the speed of a question
{
  let worst = 0; const q = {};
  for (let s = layout.D.cutLength + 5; s < layout.length; s += 1) {
    layout.at(s, q);
    for (let d = -26, last = null; d <= 26; d += 0.1) { const y = S.surfaceY(q.x + (q.ox / q.h) * d, q.z + (q.oz / q.h) * d); if (last !== null) worst = Math.max(worst, Math.abs(y - last)); last = y; }
  }
  check(worst <= 0.2401, 'no step higher than the kerb of the track bed across the avenue', `${worst.toFixed(3)} m`);
  const t = performance.now(); let a = 0;
  for (let i = 0; i < 200000; i++) a += S.surfaceY(-1400 + ((i * 7.13) % 2800), -300 + ((i * 3.77) % 500));
  const us = (performance.now() - t) / 200; check(us < 3 && a < 0, 'surfaceY is quick', `${us.toFixed(2)} microseconds`);
}
console.log(failures ? `\n${failures} surface checks FAILED` : '\nall surface checks passed');
process.exit(failures ? 1 : 0);
