// The border of the player's world (src/world-edge.js): node tools/test_edge.mjs [--map]
//   the line    closed, does not cross itself, no needle corners; everything with a model of its own on the campus, every start
//               place, tram stop and station lies inside, and nobody loses a way to any of them
//   the player  walks, rides and flies against every stretch of it: never outside, never thrown, no blow in the air, on along it;
//               put outside, he stands inside again
import { BORDER, createEdge, edge } from '../src/world-edge.js';
import { loadWorld, readJson } from './robot/world.mjs';
import { STOPS } from '../src/transit-data.js';
import { toWorld } from '../src/frame.js';
import fs from 'node:fs';

let bad = 0;
const ok = (good, text) => { if (!good) bad++; if (!good || !text.startsWith(' ')) console.log(`${good ? 'ok  ' : 'FAIL'} ${text.trim()}`); };
const n = BORDER.length, P = (i) => BORDER[(i + n) % n];

// ---- the line -------------------------------------------------------------------------------------
{
  const cross = (a, b, c, d) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a, b, c) !== o(a, b, d) && o(c, d, a) !== o(c, d, b); };
  let crossings = 0, sharp = 180;
  for (let i = 0; i < n; i++) {
    for (let j = i + 2; j < n; j++) if ((j + 1) % n !== i && cross(P(i), P(i + 1), P(j), P(j + 1))) crossings++;
    const u = [P(i - 1)[0] - P(i)[0], P(i - 1)[1] - P(i)[1]], v = [P(i + 1)[0] - P(i)[0], P(i + 1)[1] - P(i)[1]];
    sharp = Math.min(sharp, Math.acos((u[0] * v[0] + u[1] * v[1]) / Math.hypot(...u) / Math.hypot(...v)) * 180 / Math.PI);
  }
  ok(crossings === 0, `closed line of ${n} corners, crosses itself ${crossings} times`);
  ok(sharp > 60, `sharpest corner ${sharp.toFixed(0)} degrees`);
  const B = readJson('public/data/ground.json').bounds, b = edge.box;
  ok(b.minX > B.minX && b.maxX < B.maxX && b.minZ > B.minZ && b.maxZ < B.maxZ, 'inside the map');
}
const w = await loadWorld(), { collision: col, player: p } = w, pos = p.position;
{
  const own = readJson('public/data/building-models.json').campuses[0].buildings.filter((b) => b.landmark && !b.context && !b.backdrop);
  const out = own.filter((b) => !edge.inside(...toWorld(...b.center)));
  ok(out.length === 0, `${own.length} landmarks inside${out.length ? `, but not: ${out.map((b) => `${b.name} ${toWorld(...b.center).map(Math.round)}`).join('; ')}` : ''}`);
  const start = /PLACES = \{([^}]*)\}/.exec(fs.readFileSync(new URL('../src/menu.js', import.meta.url), 'utf8'))[1];
  const places = [...start.matchAll(/([\w-]+)'?: \[(-[\d.]+), ([\d.]+)/g)].map((m) => [m[1], toWorld(Number(m[2]), Number(m[3]))]);
  ok(places.length >= 6, ` ${places.length} start places read`);
  const all = [...places, ...STOPS.map((s) => [s.name, toWorld(...s.lnglat)]), ['spawn', [col.spawn.x, col.spawn.z]]];
  const least = all.map(([name, [x, z]]) => [edge.distance(x, z), name]).sort((a, b) => a[0] - b[0]);
  ok(least[0][0] > 8, `${all.length} start places and stops inside; the nearest to the border is ${least[0][1]}, ${least[0][0].toFixed(0)} m`);
}

// ---- nobody loses a way: what is reached from the start without the border and lies inside it is still reached with it --------
{
  const B = edge.box, S = 1, W = Math.ceil((B.maxX - B.minX) / S), H = Math.ceil((B.maxZ - B.minZ) / S), R = w.RADIUS;
  const X = (c) => B.minX + (c + 0.5) * S, Z = (r) => B.minZ + (r + 0.5) * S, wide = w.bounds;
  // (the way round outside: over a margin of 60 m)
  const M = 60, WW = W + 2 * M, HH = H + 2 * M, free = new Int8Array(WW * HH).fill(-1);
  const isFree = (o) => { if (free[o] < 0) { const x = X((o % WW) - M), z = Z(((o / WW) | 0) - M); free[o] = x > wide.minX && x < wide.maxX && z > wide.minZ && z < wide.maxZ && freeAt(x, z) ? 1 : 0; } return free[o]; };
  const freeAt = (x, z) => { const f = w.groundY(x, z, 0), g = f > 1.5 ? f : 0; return col.clearance ? col.clearance(x, z, g, g + w.HEIGHT, 1) > R : true; };
  const flood = (within) => {
    const seen = new Uint8Array(WW * HH), q = [(Math.floor((col.spawn.z - B.minZ) / S) + M) * WW + Math.floor((col.spawn.x - B.minX) / S) + M]; seen[q[0]] = 1;
    while (q.length) { const o = q.pop(), c = o % WW; for (const t of [o - 1, o + 1, o - WW, o + WW]) { if (t < 0 || t >= seen.length || seen[t] || Math.abs((t % WW) - c) > 1) continue; if (within && !(edge.distance(X((t % WW) - M), Z(((t / WW) | 0) - M)) > R)) continue; if (!isFree(t)) continue; seen[t] = 1; q.push(t); } }
    return seen;
  };
  const before = flood(false), after = flood(true), lost = new Map(); let a = 0, b = 0;
  for (let o = 0; o < before.length; o++) { const x = X((o % WW) - M), z = Z(((o / WW) | 0) - M); if (!before[o] || edge.distance(x, z) < 1.5) continue; b++; if (after[o]) a++; else { const k = `${Math.round(x / 40) * 40},${Math.round(z / 40) * 40}`; lost.set(k, (lost.get(k) ?? 0) + 1); } }
  const spots = [...lost].filter(([, m]) => m > 60).sort((x, y) => y[1] - x[1]);
  ok((b - a) / b < 0.01, `${(b / 1e4).toFixed(1)} ha reached on foot inside the border, ${b - a} m2 of it only by a way outside${spots.length ? `: ${spots.slice(0, 8).map(([k, m]) => `${m} m2 near ${k}`).join('; ')}` : ''}`);
}

// ---- against every stretch, on foot, on the bike, in the air ------------------------------------------
const DT = 1 / 60, wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
const crowd = { setTransform() {}, setScale() {}, setWheel() {}, setCrank() {}, setSteer() {}, setLean() {}, getWheel: () => 0, getCrank: () => 0, getSteer: () => 0, getLean: () => 0 };
p.setBikes({ crowd, list: [{ x: 0, z: 0, h: 0 }] });
const bike = w.bikes, own = [{ x: 0, z: 0, h: 0 }]; void bike; p.setBikes({ crowd, list: own });
const tap = (c) => { w.press(c); w.release(c); };
p.canFly = true;
function run(kind) {
  const R = kind === 'fly' ? 1 : w.RADIUS, most = kind === 'fly' ? 45 : kind === 'ride' ? 9.5 : 6;
  let outside = 0, thrown = 0, blow = 0, worst = '', along = 0, blocked = 0, tried = 0;
  for (let i = 0; i < n; i++) for (const lean of [-0.8, 0, 0.8]) {
    const [ax, az] = P(i), [bx, bz] = P(i + 1), L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
    let nx = -uz, nz = ux; if (edge.inside((ax + bx) / 2 + nx * 0.1, (az + bz) / 2 + nz * 0.1)) { nx = -nx; nz = -nz; } // outward
    const back = kind === 'fly' ? 40 : 6, x0 = (ax + bx) / 2 - nx * back, z0 = (az + bz) / 2 - nz * back;
    if (edge.distance(x0, z0) < 3 || (kind !== 'fly' && !col.isFree(x0, z0, 0.5))) continue;
    if (kind !== 'fly' && w.surface && w.groundY(x0, z0, 0) > 1.5) continue;
    tried++;
    const dx = nx + ux * lean, dz = nz + uz * lean, yaw = Math.atan2(-dx, -dz);
    w.releaseAll();
    if (kind === 'ride') {
      if (!p.riding) { const s = col.spawn; p.teleport(s.x, s.z, 0); own[0] = { x: s.x + 1.2, z: s.z, h: 0 }; p.setBikes({ crowd, list: own }); tap('KeyE'); for (let k = 0; k < 400 && p.rideState !== 3; k++) p.update(1 / 30); }
      if (!p.riding) { ok(false, 'the bike did not obey'); return; }
    }
    p.teleport(x0, z0, yaw);
    if (kind === 'fly') { tap('KeyF'); w.press('Space'); for (let k = 0; k < 900 && pos.y < 125; k++) p.update(1 / 30); w.release('Space'); w.press('KeyW'); w.release('KeyW'); }
    w.press('KeyW'); if (kind !== 'fly') w.press('ShiftLeft');
    let px = pos.x, pz = pos.z, vx = 0, vz = 0; const sx = px, sz = pz;
    for (let k = 0; k < 360; k++) {
      p.update(DT);
      const x = pos.x, z = pos.z, d = edge.distance(x, z), v = Math.hypot(x - px, z - pz) / DT;
      if (d < R - 1e-3) { outside++; worst = `${x.toFixed(1)},${z.toFixed(1)}`; }
      if (v > most * 1.3 + 0.5 && kind === 'fly') { thrown++; worst = `${x.toFixed(1)},${z.toFixed(1)} ${v.toFixed(0)} m/s`; }
      if (v > most * 1.6 + 7 && kind !== 'fly') { thrown++; worst = `${x.toFixed(1)},${z.toFixed(1)} ${v.toFixed(0)} m/s`; }
      if (kind === 'fly') blow = Math.max(blow, Math.hypot((x - px) / DT - vx, (z - pz) / DT - vz));
      vx = (x - px) / DT; vz = (z - pz) / DT; px = x; pz = z;
    }
    if (lean) { const s = ((pos.x - sx) * ux + (pos.z - sz) * uz) * Math.sign(lean); if (s > 3) along++; else blocked++; }
    if (kind === 'fly') { w.releaseAll(); }
  }
  w.releaseAll();
  ok(outside === 0 && thrown === 0, `${kind}: ${tried} runs at the border, outside ${outside} times, thrown ${thrown} times ${worst}`);
  if (kind === 'fly') ok(blocked === 0 && blow < 3, `fly: on along it every time but ${blocked}; the hardest change of speed in one frame ${blow.toFixed(1)} m/s`);
  else ok(along > blocked, `${kind}: on along it ${along} times, met a wall or a fence there ${blocked} times`);
}
run('walk'); run('fly'); run('ride');
{ // from outside
  let still = 0; const far = [[-1460, 600], [1500, -600], [1500, 500], [0, -640], [0, 600], [900, 380], [-600, 300], [-265, -400], [-1000, -600], [1300, 0]];
  if (p.riding) { tap('KeyE'); for (let k = 0; k < 300; k++) p.update(1 / 30); }
  for (const [x, z] of far) { p.teleport(x, z, 0); p.update(DT); if (edge.distance(pos.x, pos.z) < w.RADIUS - 1e-3 || !col.isFree(pos.x, pos.z, w.RADIUS - 0.02)) { still++; console.log(`  put at ${x},${z}: stands at ${pos.x.toFixed(1)},${pos.z.toFixed(1)}`); } }
  ok(still === 0, `put outside at ${far.length} places: inside and free again ${far.length - still} times`);
}
{ // others are not held: the walkers' and cars' world has no border
  const { loadCollision } = await import('../src/collision.js'); void loadCollision;
  const c = createEdge([[0, 0], [10, 0], [10, 10], [0, 10]]), q = { x: 12, z: 5 };
  ok(c.keep(q, 1) && Math.abs(q.x - 9) < 0.01 && q.z === 5 && !c.inside(11, 5) && c.inside(9, 5) && Math.abs(c.distance(5, 4) - 4) < 1e-9, 'arithmetic of a square');
}
process.exit(bad ? 1 : 0);
