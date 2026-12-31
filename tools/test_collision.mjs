// Collision (and player) tests. Plain node; only section 8 imports three.js from node_modules:
//
//   node tools/test_collision.mjs            everything, including the audit against the glb
//   node tools/test_collision.mjs --no-glb   build from the JSON only and skip the glb audit
//   node tools/test_collision.mjs --baked    sections 1-8 on collision built from the baked
//                                            segments (public/data/collision-glb-segments.bin,
//                                            what the browser loads) instead of the raw glb
//
// The plain run builds from the raw glb, then (section 9) checks the baked file: its fingerprint
// matches the current glb / manifest / footprints / props, it holds the same segments the raw glb
// gives (to its millimetre quantization) and the same stats, and finally runs itself again with
// --baked so every check below also passes on what the browser actually loads.
//
// It first checks the resolver on a made-up world (one square building, one raised slab), then
// builds the collision world the way the game does (src/collision.js buildCollision, with the
// bounds from public/data/ground.json when that file exists, as src/main.js does) and checks:
//   1. the stats: every building drawn in the glb has collision
//   2. the spawn is free, in the square in front of Marsh Chapel, and faces the chapel
//   3. a circle walked straight north from the spawn is stopped by the chapel's front
//   4. thousands of random walks never end inside a solid or outside the bounds
//   5. resolve() on arbitrary points (inside buildings, in the river, off the map) lands free
//   6. the river is blocked but every bridge in ground.json is clear of it
//   7. glb audit: nothing drawn at body height stands where the player can walk, and what
//      collision has that the glb doesn't (enclosed courtyards) is listed
//   8. src/player.js on top of it, driven with fake key and mouse events (needs three.js)
// Exit code 1 if any check fails.
//
// Section 3 lands between two of the chapel's buttresses (they come from the glb), so sliding
// and corners are tested on the made-up world in section 0, where the expected numbers are exact.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { buildCollision, readGlbTriangles, decodeGlbSegments, BLOCK_RIVER, WALL_OUT, GLB_COVER, GLB_STEP_RISE, SPAWN_LNGLAT } from '../src/collision.js';
import { toWorld, fromWorld } from '../src/frame.js';
import { aboveLand } from '../src/land.js';
import { uv as plazaAt } from '../src/marsh-plaza.js';
import { BAKED_PATH, INPUTS, fingerprint, staleInputs, bakeOpenings, bakeTreads, bakeHiding } from './bake_collision.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const USE_GLB = !process.argv.includes('--no-glb');
const BAKED = process.argv.includes('--baked');
const RADIUS = 0.35;   // the player's radius (src/player.js PLAYER_RADIUS)
const HEAD = 1.8;

const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
const exists = (rel) => fs.existsSync(path.join(ROOT, rel));

let failures = 0;
function check(ok, label, detail = '') {
  console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${label}${detail ? `  (${detail})` : ''}`);
  if (!ok) failures++;
}
const f1 = (v) => v.toFixed(1), f2 = (v) => v.toFixed(2);

// deterministic random numbers (mulberry32)
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- 0. the resolver on a made-up world ---------------------------------------------------------
console.log('\n0. resolver on a synthetic world');
{
  const ll = (pts) => pts.map(([x, z]) => fromWorld(x, z));
  const world = {
    campuses: [{ id: 'charles-river', buildings: [
      { osm: 'way/1', name: 'box', center: [0, 0], height: 10, volumes: [{ ring: ll([[100, 100], [110, 100], [110, 110], [100, 110]]), base: 0, top: 10 }] },
      { osm: 'way/2', name: 'slab', center: [0, 0], height: 8, volumes: [{ ring: ll([[120, 100], [130, 100], [130, 110], [120, 110]]), base: 4, top: 8 }] },
      { osm: 'way/3', name: 'part', center: [0, 0], height: 10, partOf: 'way/1' },
      { osm: 'way/4', name: 'plain', center: [0, 0], height: 6 },
      { osm: 'way/5', name: 'lost', center: [0, 0], height: 6 },
    ] }],
  };
  const fps = [{ osm: 'way/4', rings: [ll([[140, 100], [150, 100], [150, 110], [140, 110]])] }];
  const c = buildCollision({ models: world, footprints: fps });
  const R = 0.35, OUT = R + WALL_OUT; // where a circle rests: its radius from the drawn wall
  const near = (a, b, eps = 2e-3) => Math.abs(a - b) < eps;
  check(c.stats.volumes === 2 && c.stats.footprints === 1 && c.stats.none === 1 && c.stats.total === 4 && c.stats.aliases === 1 && c.stats.polygons === 3 && c.stats.raised === 1,
    'counts: volumes / footprints / none / partOf alias / raised', JSON.stringify(c.stats));
  check(near(c.bounds.minX, 60, 0.01) && near(c.bounds.maxX, 190, 0.01) && near(c.bounds.minZ, 60, 0.01) && near(c.bounds.maxZ, 150, 0.01), 'default bounds = bbox of the solids + 40 m');
  let r = c.resolve(105, 112, R);
  check(!r.hit && r.x === 105 && r.z === 112, 'a circle clear of the wall is left alone');
  r = c.resolve(105, 110.4, R);
  check(r.hit && near(r.x, 105) && near(r.z, 110 + OUT), 'a circle overlapping the wall is pushed straight out', `z ${r.z.toFixed(4)}`);
  r = c.resolve(105, 109, R);
  check(r.hit && near(r.x, 105) && near(r.z, 110 + OUT), 'a centre inside the polygon leaves through the nearest edge');
  r = c.resolve(110.3, 110.3, R);
  check(r.hit && near(Math.hypot(r.x - 110, r.z - 110), OUT) && near(r.x, r.z), 'at a corner it is pushed radially from the vertex');
  // slide: 20 frames of pushing diagonally into the south face
  let x = 102, z = 110 + OUT;
  for (let i = 0; i < 20; i++) { r = c.resolve(x + 0.1, z - 0.1, R); x = r.x; z = r.z; }
  check(near(x, 104) && near(z, 110 + OUT), 'pushing diagonally into a wall slides along it at full tangential speed', `x 102 -> ${x.toFixed(3)}`);
  // slide off the end of the wall and round the corner
  for (let i = 0; i < 100; i++) { r = c.resolve(x + 0.1, z - 0.1, R); x = r.x; z = r.z; }
  check(x > 110 + OUT - 0.01 && z < 109 && !c.solidAt(x, z) && c.clearance(x, z) > R - 1e-3, 'and goes round the corner at the end of the wall', `ends at ${x.toFixed(2)}, ${z.toFixed(2)}`);
  // tunnelling: one 20 m step across a 10 m building
  r = c.move(105, 115, 105, 95, R);
  check(r.hit && near(r.z, 110 + OUT), 'move() across the building stops at the near wall', `z ${r.z.toFixed(3)}`);
  r = c.resolve(105, 100.2, R);
  check(near(r.z, 100 - OUT), '(bare resolve() of a far point pops out of the nearest side: use move())');
  // vertical span
  r = c.resolve(125, 105, R);
  check(!r.hit && !c.solidAt(125, 105), 'a volume whose base is above the head does not block walking');
  check(c.resolve(125, 105, R, 3, 4.8).hit, 'but it blocks a body whose span reaches it');
  check(c.pointInSolid(125, 5, 105) && !c.pointInSolid(125, 2, 105) && !c.pointInSolid(125, 9, 105), 'pointInSolid respects base and top');
  check(c.pointInSolid(105, 5, 110.2) && !c.pointInSolid(105, 5, 110.4) && !c.pointInSolid(105, 11, 105), 'pointInSolid includes the wall offset, not the air above the roof');
  check(c.resolve(145, 109.9, R).hit && c.solidAt(145, 105)?.kind === 'footprint' && c.solidAt(145, 105).top === 6, 'a building without volumes collides by its footprint, top = height');
  // a post is a short segment with its thickness as pad; and a gap narrower than the body says so
  c.addWalls([{ ax: 115, az: 120, bx: 115.01, bz: 120, top: 3, pad: 0.2 }, { ax: 115.9, az: 120, bx: 115.91, bz: 120, top: 3, pad: 0.2 }], 'post');
  check(c.between(114, 120.15, 114.95, 120.15) && c.between(115.15, 119, 115.15, 121) && !c.between(115.25, 119, 115.25, 121), 'between() counts how thick a post is');
  check(c.resolve(115.455, 120, R).wedged && !c.resolve(114, 120, R).wedged && !c.resolve(105, 110.4, R).wedged, 'resolve() says when there is no room for the body (wedged), and only then');
  // the map edge
  r = c.move(105, 130, 105, 400, R);
  check(near(r.z, c.bounds.maxZ - R, 1e-6) && r.hit, 'the map edge stops the circle', `z ${r.z.toFixed(3)} of ${c.bounds.maxZ.toFixed(1)}`);
  c.setBounds({ minX: 90, maxX: 135, minZ: 90, maxZ: 125 });
  r = c.resolve(500, 500, R);
  check(near(r.x, 135 - R, 1e-6) && near(r.z, 125 - R, 1e-6), 'setBounds() replaces the rectangle');
}

// ---- build -------------------------------------------------------------------------------------
const models = readJson('public/data/building-models.json');
const footprints = readJson('public/data/building-footprints.json');
const river = exists('public/data/river.json') ? readJson('public/data/river.json') : null;
const ground = exists('public/data/ground.json') ? readJson('public/data/ground.json') : null;
const glbPath = 'public/models/buildings-charles-river.glb';
const glb = USE_GLB && exists(glbPath) ? fs.readFileSync(path.join(ROOT, glbPath)) : null;

// --baked: the glb detail comes from the baked file (as in the browser); the glb is still read
// for the audit in section 7, which then checks the baked segments against what is drawn.
const readBaked = () => decodeGlbSegments(fs.readFileSync(path.join(ROOT, BAKED_PATH)));
if (BAKED && !exists(BAKED_PATH)) { console.log(`\nFAIL ${BAKED_PATH} is missing: run npm run collision`); process.exit(1); }
const glbSegments = BAKED && USE_GLB ? readBaked().segments : null;
if (BAKED) console.log(`\n(collision built from the baked segments in ${BAKED_PATH})`);

/** What tools/bake_collision.mjs finds in the raw glb beside the walls: openings in the outlines, steps one can climb. */
function rawExtras() { const openings = bakeOpenings({ models, footprints, glb }); return { openings, ...bakeTreads({ models, footprints, glb, openings }) }; }
const extras = !BAKED && glb ? rawExtras() : {};

let t0 = performance.now();
const col = buildCollision(BAKED ? { models, footprints, river, glbSegments } : { models, footprints, river, glb, ...extras });
const buildMs = performance.now() - t0;
if (ground?.bounds) col.setBounds(ground.bounds);
const B = col.bounds;

console.log('\n1. stats');
console.log(' ', JSON.stringify(col.stats));
console.log(`  built in ${buildMs.toFixed(0)} ms; bounds x ${f1(B.minX)}..${f1(B.maxX)} z ${f1(B.minZ)}..${f1(B.maxZ)} (${ground ? 'ground.json' : 'default: buildings + margin'})`);
{
  const s = col.stats;
  const campus = models.campuses[0];
  const drawn = campus.buildings.filter((b) => !b.partOf).length;
  check(s.total === drawn && s.aliases === campus.buildings.length - drawn, 'manifest split into buildings and partOf aliases', `${s.total} buildings + ${s.aliases} aliases = ${campus.buildings.length} entries`);
  check(s.volumes + s.footprints + s.none === s.total, 'volumes + footprints + none = total');
  check(s.none === 0, 'every drawn building has collision', s.none ? col.none.map((n) => n.osm).join(' ') : `${s.volumes} from volumes, ${s.footprints} from footprints`);
  // partOf entries must all point at a building that has collision
  const withSolid = new Set(col.solids.map((q) => q.osm));
  const orphans = campus.buildings.filter((b) => b.partOf && !withSolid.has(b.partOf));
  check(orphans.length === 0, 'every partOf alias points at a building with collision', `${orphans.length} orphans`);
  if (USE_GLB) check(s.glbSegments > 0, 'glb detail segments read', `${s.glbSegments}`);
  if (BLOCK_RIVER && river) check(s.river === river.polygons.length, 'river polygons added', `${s.river}`);
}

// ---- 2. spawn ----------------------------------------------------------------------------------
console.log('\n2. spawn');
const chapel = col.solids.find((s) => s.name === 'Marsh Chapel');
{
  const sp = col.spawn;
  const [wx, wz] = toWorld(SPAWN_LNGLAT[0], SPAWN_LNGLAT[1]);
  console.log(`  lng/lat ${SPAWN_LNGLAT.join(', ')}  ->  x ${f2(sp.x)} z ${f2(sp.z)} yaw ${sp.yaw.toFixed(4)} rad (${f1((sp.yaw * 180) / Math.PI)} deg)`);
  check(Math.hypot(sp.x - wx, sp.z - wz) < 1e-9, 'spawn is SPAWN_LNGLAT, not moved by the free-spot search');
  const r = col.resolve(sp.x, sp.z, 0.4);
  check(r.hit === false && r.x === sp.x && r.z === sp.z, 'resolve(spawn, 0.4) does not hit');
  // (the row of bollards at the plaza's edge is 0.85 m high, and one walks between them: walls and the sculpture are what is higher)
  const c = col.clearance(sp.x, sp.z, 1, HEAD, 60), low = col.clearance(sp.x, sp.z, 0, HEAD, 60);
  check(c > 5 && low > 4, 'open ground around the spawn', `${f1(c)} m to the nearest wall, ${f1(low)} m to the nearest thing of any height`);
  // south of the chapel's front and close to it
  const ring = chapel.rings[0];
  let southmost = -Infinity;
  for (let i = 1; i < ring.length; i += 2) southmost = Math.max(southmost, ring[i]);
  const cx = (chapel.minX + chapel.maxX) / 2;
  check(sp.z > southmost && sp.z - southmost < 30 && Math.abs(sp.x - cx) < 12, 'spawn is in front (south) of Marsh Chapel', `${f1(sp.z - southmost)} m south of its front, ${f1(Math.abs(sp.x - cx))} m from its bbox centre in x (the chapel's axis leans 10 deg)`);
  // yaw: forward(yaw) = (-sin, -cos) must point at the chapel
  const fx = -Math.sin(sp.yaw), fz = -Math.cos(sp.yaw);
  const [mx, mz] = toWorld(-71.106437, 42.35067);
  const dot = (fx * (mx - sp.x) + fz * (mz - sp.z)) / Math.hypot(mx - sp.x, mz - sp.z);
  check(dot > 0.999 && fz < -0.9, 'spawn yaw faces the chapel (north)', `forward (${f2(fx)}, ${f2(fz)})`);
  if (ground) {
    // not on a carriageway, a track or a tree; the square ends at the sidewalk
    const segDist = (p, x, z) => {
      let b = Infinity;
      for (let i = 0; i + 3 < p.length; i += 2) {
        const ex = p[i + 2] - p[i], ez = p[i + 3] - p[i + 1];
        const t = Math.max(0, Math.min(1, ((x - p[i]) * ex + (z - p[i + 1]) * ez) / (ex * ex + ez * ez || 1)));
        b = Math.min(b, Math.hypot(x - p[i] - ex * t, z - p[i + 1] - ez * t));
      }
      return b;
    };
    let road = Infinity, rail = Infinity, tree = Infinity, foot = Infinity;
    for (const r2 of ground.roads) road = Math.min(road, segDist(r2.pts, sp.x, sp.z) - r2.w / 2);
    for (const r2 of ground.rails ?? []) rail = Math.min(rail, segDist(r2.pts, sp.x, sp.z));
    for (const p of ground.paths ?? []) foot = Math.min(foot, segDist(p.pts, sp.x, sp.z));
    const tr = ground.trees ?? [];
    if (typeof tr[0] === 'number') for (let i = 0; i + 1 < tr.length; i += 2) tree = Math.min(tree, Math.hypot(tr[i] - sp.x, tr[i + 1] - sp.z));
    check(road > 5 && rail > 10, 'spawn is off the street', `${f1(road)} m to the nearest carriageway edge, ${f1(rail)} m to the tracks, ${f1(foot)} m to the nearest path`);
  }
}

// ---- 3. walk north into the chapel ---------------------------------------------------------------
console.log('\n3. walk north from the spawn into Marsh Chapel');
{
  // Straight ahead, the way the player looks at the start: between the lamps, up the steps, to the doors on the chapel's axis.
  {
    let { x, z } = col.spawn, inside = false; const sx = -Math.sin(col.spawn.yaw) * 0.12, sz = -Math.cos(col.spawn.yaw) * 0.12;
    for (let i = 0; i < 300; i++) { const r = col.resolve(x + sx, z + sz, RADIUS); x = r.x; z = r.z; if (col.solidAt(x, z)) inside = true; }
    const [u, v] = plazaAt(x, z);
    check(!inside && Math.abs(u) < 1.5 && v > 31, 'straight ahead from the spawn nothing stands before the chapel\'s doors', `ends ${f2(u)} m beside the axis, ${f1(v - 26.5)} m past the foot of the steps`);
  }
  // Due north from the spawn, into the chapel's own wall. A clipped shrub, 0.95 m high, stands before that piece of it in the bed
  // beside the steps (src/marsh-plaza.js) and would stop the walk 2 m short: so the feet are put 1 m up, over the shrub.
  const FEET = 1;
  // The front edge of the chapel that lies north of the spawn.
  const ring = chapel.rings[0];
  let front = null;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const ax = ring[j], az = ring[j + 1], bx = ring[i], bz = ring[i + 1];
    if ((ax - col.spawn.x) * (bx - col.spawn.x) > 0) continue;
    const z = az + ((bz - az) * (col.spawn.x - ax)) / (bx - ax);
    if (z < col.spawn.z && (!front || z > front.z)) front = { z, ax, az, bx, bz };
  }
  const gap = col.spawn.z - front.z;
  const wallAt = (x) => front.az + ((front.bz - front.az) * (x - front.ax)) / (front.bx - front.ax);
  // (a) frame by frame: 7 m/s at 60 fps = 0.12 m per step, through resolve()
  let x = col.spawn.x, z = col.spawn.z, entered = false, hits = 0;
  const steps = Math.ceil((gap + 4) / 0.12);
  for (let i = 0; i < steps; i++) {
    const r = col.resolve(x, z - 0.12, RADIUS, FEET, HEAD + FEET);
    x = r.x; z = r.z;
    if (r.hit) hits++;
    const in_ = col.solidAt(x, z, FEET, HEAD + FEET); if (in_) entered = true;
  }
  const stand = z - wallAt(x);
  console.log(`  front wall ${f2(gap)} m north of the spawn; after ${steps} steps of 0.12 m: x ${f2(x)} z ${f2(z)}, ${f2(stand)} m south of the outline (radius ${RADIUS} + wall offset ${WALL_OUT})`);
  check(!entered && !col.solidAt(x, z, FEET, HEAD + FEET), 'never inside the chapel');
  check(hits > 0 && stand > RADIUS + WALL_OUT - 0.02 && stand < RADIUS + WALL_OUT + 0.15, 'stopped at the wall, touching it');
  check(Math.abs(col.clearance(x, z, FEET, HEAD + FEET) - RADIUS) < 1e-3, 'resting exactly one radius from the drawn wall', `clearance ${col.clearance(x, z, FEET, HEAD + FEET).toFixed(4)}`);
  check(Math.abs(x - col.spawn.x) < 2, 'slid only a little along the (slanted) front', `${f2(Math.abs(x - col.spawn.x))} m sideways`);
  // (b) one giant step (a dt spike): move() sub-steps, a bare resolve() of the far point must not be relied on
  const far = col.move(col.spawn.x, col.spawn.z, col.spawn.x, col.spawn.z - gap - 12, RADIUS, FEET, HEAD + FEET);
  check(far.hit && !col.solidAt(far.x, far.z) && far.z - wallAt(far.x) > RADIUS + WALL_OUT - 0.02 && far.z > chapel.minZ + 20,
    'a single 26 m move() is stopped by the same wall', `ends ${f2(far.z - wallAt(far.x))} m south of the outline`);
}

// ---- 4. random walks -----------------------------------------------------------------------------
console.log('\n4. random walks');
{
  const rand = rng(20261205);
  const WALKS = 4000, STEPS = 150;
  const polys = col.solids.filter((s) => !s.open && s.base < HEAD);
  let inside = 0, outside = 0, steps = 0, hits = 0, minClear = Infinity, shallow = 0, worst = null;
  const inBounds = (x, z) => x >= B.minX + RADIUS - 1e-9 && x <= B.maxX - RADIUS + 1e-9 && z >= B.minZ + RADIUS - 1e-9 && z <= B.maxZ - RADIUS + 1e-9;
  t0 = performance.now();
  for (let w = 0; w < WALKS; w++) {
    // start: a third anywhere on the map, a third right next to a random building, the rest
    // around the spawn; then the nearest free spot
    let x, z;
    const pick = rand();
    if (pick < 0.33) { x = B.minX + rand() * (B.maxX - B.minX); z = B.minZ + rand() * (B.maxZ - B.minZ); }
    else if (pick < 0.66) { const s = polys[Math.floor(rand() * polys.length)]; const k = Math.floor(rand() * (s.rings[0].length / 2)) * 2; x = s.rings[0][k] + (rand() - 0.5) * 6; z = s.rings[0][k + 1] + (rand() - 0.5) * 6; }
    else { x = col.spawn.x + (rand() - 0.5) * 400; z = col.spawn.z + (rand() - 0.5) * 300; }
    ({ x, z } = col.findFree(x, z, RADIUS));
    let heading = rand() * Math.PI * 2;
    const raw = w % 4 === 0; // every fourth walker uses bare resolve() at 60 fps instead of move()
    for (let i = 0; i < STEPS; i++) {
      if (rand() < 0.1) heading += (rand() - 0.5) * 3;
      const speed = rand() < 0.5 ? 3 : 8;
      const dt = raw ? 1 / 60 : rand() < 0.05 ? 0.1 : 1 / (30 + rand() * 114);
      const nx = x + Math.cos(heading) * speed * dt, nz = z + Math.sin(heading) * speed * dt;
      const r = raw ? col.resolve(nx, nz, RADIUS) : col.move(x, z, nx, nz, RADIUS);
      x = r.x; z = r.z; steps++;
      if (r.hit) { hits++; if (rand() < 0.3) heading += (rand() - 0.5) * 2; }
      if (!inBounds(x, z)) outside++;
      if (col.solidAt(x, z)) inside++;
      if (r.hit) {
        const c = col.clearance(x, z);
        if (c < minClear) { minClear = c; worst = [x, z]; }
        if (c < RADIUS - 0.01) shallow++;
      }
    }
  }
  const ms = performance.now() - t0;
  console.log(`  ${WALKS} walks x ${STEPS} steps = ${steps} moves, ${hits} touched something (${f1((100 * hits) / steps)} %), ${(ms / steps * 1000).toFixed(1)} us per move`);
  check(inside === 0, 'no walk ever ended a step inside a blocking polygon', `${inside} violations`);
  check(outside === 0, 'no walk ever left the bounds', `${outside} violations`);
  check(minClear > 0, 'no walk ever ended a step inside a drawn wall', `smallest clearance after a hit ${minClear.toFixed(3)} m at ${worst?.map(f1)} (radius ${RADIUS}); ${shallow} of ${hits} hits left more than 1 cm of overlap (wedged in gaps narrower than the player)`);
  // the map edge
  const corners = [[B.minX - 50, B.minZ - 50], [B.maxX + 50, B.maxZ + 50], [B.minX - 5, 0], [0, B.maxZ + 500]];
  check(corners.every(([cx, cz]) => { const r = col.resolve(cx, cz, RADIUS); return r.hit && inBounds(r.x, r.z); }), 'points beyond the map edge are clamped inside');
  let ex = B.maxX - 3, ez = (B.minZ + B.maxZ) / 2;
  ({ x: ex, z: ez } = col.findFree(ex, ez, RADIUS));
  const edge = col.move(ex, ez, ex + 500, ez, RADIUS);
  check(inBounds(edge.x, edge.z) && edge.x > B.maxX - RADIUS - 30, 'running east off the map stops at the edge', `x ${f2(edge.x)} of ${f1(B.maxX)}`);
}

// ---- 5. resolve() from anywhere ------------------------------------------------------------------
console.log('\n5. resolve() on arbitrary points');
{
  const rand = rng(7);
  const N = 20000;
  let bad = 0, startedInside = 0, far = 0;
  for (let i = 0; i < N; i++) {
    const x = B.minX - 20 + rand() * (B.maxX - B.minX + 40), z = B.minZ - 20 + rand() * (B.maxZ - B.minZ + 40);
    if (col.solidAt(x, z)) startedInside++;
    const r = col.resolve(x, z, RADIUS);
    if (col.solidAt(r.x, r.z) || !(col.clearance(r.x, r.z) > 0) || r.x < B.minX || r.x > B.maxX || r.z < B.minZ || r.z > B.maxZ) bad++;
    if (Math.hypot(r.x - x, r.z - z) > 150) far++;
  }
  check(bad === 0, `${N} random points (${startedInside} of them inside a building or the river) all resolve to free ground`, `${bad} bad`);
}

// ---- 6. river and bridges ------------------------------------------------------------------------
console.log('\n6. river');
if (BLOCK_RIVER && river) {
  const [rx, rz] = toWorld(-71.105, 42.3525); // mid-river, north of the chapel
  const s = col.solidAt(rx, rz);
  check(s?.kind === 'river', 'a point in mid-river is in the river polygon');
  const r = col.resolve(rx, rz, RADIUS);
  check(r.hit && !col.solidAt(r.x, r.z), 'and is pushed out of it');
  check(col.pointInSolid(rx, 5, rz) === false, 'the river does not block the camera');
  // walking north from the chapel must stop at the bank
  const start = col.findFree(col.spawn.x + 40, chapel.minZ - 40, RADIUS);
  const end = col.move(start.x, start.z, start.x, start.z - 400, RADIUS);
  check(!col.solidAt(end.x, end.z) && end.z > rz, 'walking north from behind the chapel stops at the river bank', `z ${f1(end.z)}`);
  if (ground) {
    // every bridge (OSM layer >= 1) in ground.json, across its full width, must be clear of the river polygons
    let samples = 0, wet = 0, bridges = 0;
    const span = [];
    for (const list of [ground.roads, ground.paths ?? []]) {
      for (const f of list) {
        if (!((f.l ?? 0) > 0)) continue;
        bridges++;
        const p = f.pts;
        for (let i = 0; i + 3 < p.length; i += 2) {
          const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]) || 1;
          const ux = (p[i + 2] - p[i]) / L, uz = (p[i + 3] - p[i + 1]) / L;
          const n = Math.max(1, Math.ceil(L));
          for (let q = 0; q <= n; q++) {
            for (const off of [-f.w / 2, 0, f.w / 2]) {
              const x = p[i] + (ux * L * q) / n - uz * off, z = p[i + 1] + (uz * L * q) / n + ux * off;
              samples++;
              if (col.solidAt(x, z)?.kind === 'river') wet++;
            }
          }
        }
        if (f.w > 10 && Math.abs(p[1] - p[p.length - 1]) > 150) span.push(f);
      }
    }
    check(wet === 0, `the river polygons block none of the ${bridges} bridge pieces in ground.json`, `${wet} of ${samples} samples in the river`);
    // and a circle can actually walk a long bridge end to end (the BU Bridge)
    for (const f of span) {
      const p = f.pts;
      let { x, z } = col.findFree(p[0], p[1], RADIUS);
      let ok = true;
      for (let i = 2; i < p.length; i += 2) {
        const r = col.move(x, z, p[i], p[i + 1], RADIUS);
        if (Math.hypot(r.x - p[i], r.z - p[i + 1]) > 3) ok = false;
        x = r.x; z = r.z;
      }
      check(ok, `walked the ${f.k} bridge from (${f1(p[0])}, ${f1(p[1])}) to (${f1(p[p.length - 2])}, ${f1(p[p.length - 1])}) along its centre line`);
    }
  } else {
    console.log('  (no ground.json: bridges not checked)');
  }
} else {
  console.log('  river blocking is off');
}

// ---- 7. audit against the glb --------------------------------------------------------------------
if (USE_GLB && glb) {
  console.log('\n7. audit against buildings-charles-river.glb');
  const RES = 0.5;
  const W = Math.ceil((B.maxX - B.minX) / RES), H = Math.ceil((B.maxZ - B.minZ) / RES);
  const cell = (x, z) => {
    const ix = Math.floor((x - B.minX) / RES), iz = Math.floor((z - B.minZ) / RES);
    return ix < 0 || iz < 0 || ix >= W || iz >= H ? -1 : iz * W + ix;
  };
  // (a) where can the player's centre go? flood fill from the spawn over free cells
  t0 = performance.now();
  const free = new Uint8Array(W * H);
  for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) if (col.isFree(B.minX + (ix + 0.5) * RES, B.minZ + (iz + 0.5) * RES, RADIUS)) free[iz * W + ix] = 1;
  const reach = new Uint8Array(W * H);
  const stack = [cell(col.spawn.x, col.spawn.z)];
  reach[stack[0]] = 1;
  let reachable = 0, freeCells = 0;
  while (stack.length) {
    const k = stack.pop(); reachable++;
    const ix = k % W, iz = (k - ix) / W;
    if (ix > 0 && free[k - 1] && !reach[k - 1]) { reach[k - 1] = 1; stack.push(k - 1); }
    if (ix < W - 1 && free[k + 1] && !reach[k + 1]) { reach[k + 1] = 1; stack.push(k + 1); }
    if (iz > 0 && free[k - W] && !reach[k - W]) { reach[k - W] = 1; stack.push(k - W); }
    if (iz < H - 1 && free[k + W] && !reach[k + W]) { reach[k + W] = 1; stack.push(k + W); }
  }
  for (let k = 0; k < W * H; k++) freeCells += free[k];
  console.log(`  walkable from the spawn: ${((reachable * RES * RES) / 1e6).toFixed(3)} km2 of ${(((B.maxX - B.minX) * (B.maxZ - B.minZ)) / 1e6).toFixed(3)} km2; free but walled in: ${((freeCells - reachable) * RES * RES).toFixed(0)} m2  (${((performance.now() - t0) / 1000).toFixed(1)} s)`);

  // (b) sample everything the glb draws. drawn[]: any geometry above the ground in the cell.
  //     Faces at body height that are steeper than 30 degrees (walls, sides of steps and boxes,
  //     anything you would bump into; collision.js itself only takes faces within 14 degrees of
  //     vertical) are checked against collision: a sample more than TOL beyond every collision
  //     surface, in a cell the player's centre can reach, is something you can walk through.
  //     Flatter faces at that height (floors, treads, lifted ground markings) are only counted.
  const TOL = GLB_COVER + 0.03, Y_LO = 0.5, Y_HI = 1.5, STEP = 0.12;
  let flatSamples = 0, flatReach = 0;
  const flatBy = new Map();
  const drawn = new Uint8Array(W * H);
  const bins = [0, 0, 0, 0, 0]; // clearance of body-height samples: <=0.05, <=TOL, <=0.6, <=1.5, more
  let bodySamples = 0, through = 0, tris = 0, risers = 0;
  const throughBy = new Map();
  t0 = performance.now();
  for (const { pos, idx } of aboveLand(readGlbTriangles(glb))) {
    for (let t = 0; t < idx.length; t += 3) {
      tris++;
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3;
      const ax = pos[a], ay = pos[a + 1], az = pos[a + 2], bx = pos[b], by = pos[b + 1], bz = pos[b + 2], cx = pos[c], cy = pos[c + 1], cz = pos[c + 2];
      const yMax = Math.max(ay, by, cy), yMin = Math.min(ay, by, cy);
      if (yMax < 0.4) continue;
      const body = yMax > Y_LO && yMin < Y_HI;
      const nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay), ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az), nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const steep = Math.hypot(nx, nz) > 0.5 * Math.hypot(nx, ny, nz);
      const L = Math.max(Math.hypot(bx - ax, by - ay, bz - az), Math.hypot(cx - ax, cy - ay, cz - az), Math.hypot(cx - bx, cy - by, cz - bz));
      const n = Math.max(1, Math.ceil(L / (body ? STEP : 0.3)));
      for (let i = 0; i <= n; i++) {
        for (let j = 0; j <= n - i; j++) {
          const u = i / n, v = j / n, w = 1 - u - v;
          const x = ax * w + bx * u + cx * v, y = ay * w + by * u + cy * v, z = az * w + bz * u + cz * v;
          const k = cell(x, z);
          if (k < 0) continue;
          if (y > 0.4) drawn[k] = 1;
          if (!body || y < Y_LO || y > Y_HI) continue;
          if (!steep) {
            flatSamples++;
            if (reach[k]) { flatReach++; const key = `${Math.round(x / 40)},${Math.round(z / 40)}`; const e = flatBy.get(key) ?? { n: 0, x: 0, z: 0, lo: Infinity, hi: 0 }; e.n++; e.x += x; e.z += z; e.lo = Math.min(e.lo, y); e.hi = Math.max(e.hi, y); flatBy.set(key, e); }
            continue;
          }
          // (a riser: its top is the tread one stands on next, so it is below the feet, never walked through)
          if (Math.max(col.stepAt(x + 0.08, z), col.stepAt(x - 0.08, z), col.stepAt(x, z + 0.08), col.stepAt(x, z - 0.08)) >= y - 0.01) { risers++; continue; }
          bodySamples++;
          const cl = col.clearance(x, z, 0, HEAD, 1.5);
          bins[cl <= 0.05 ? 0 : cl <= TOL ? 1 : cl <= 0.6 ? 2 : cl <= 1.5 ? 3 : 4]++;
          if (cl > TOL && reach[k]) {
            through++;
            const key = `${Math.round(x / 6)},${Math.round(z / 6)}`;
            const e = throughBy.get(key) ?? { n: 0, x: 0, z: 0, top: 0 };
            e.n++; e.x += x; e.z += z; e.top = Math.max(e.top, yMax);
            throughBy.set(key, e);
          }
        }
      }
    }
  }
  console.log(`  ${tris} triangles, ${bodySamples} samples of steep faces at body height (y ${Y_LO}..${Y_HI} m)  (${((performance.now() - t0) / 1000).toFixed(1)} s)`);
  console.log(`  their distance beyond the nearest collision surface: <=0.05 m ${bins[0]}, <=${TOL} ${bins[1]}, <=0.6 ${bins[2]}, <=1.5 ${bins[3]}, more ${bins[4]}`);
  const spots = [...throughBy.values()].sort((p, q) => q.n - p.n);
  for (const e of spots.slice(0, 12)) {
    const x = e.x / e.n, z = e.z / e.n;
    let near = null, nd = Infinity;
    for (const s of col.solids) {
      if (s.open || s.walkOnly) continue;
      const d = Math.hypot(Math.max(s.minX, Math.min(s.maxX, x)) - x, Math.max(s.minZ, Math.min(s.maxZ, z)) - z);
      if (d < nd) { nd = d; near = s; }
    }
    console.log(`    walk-through: ${e.n} samples near x ${f1(x)} z ${f1(z)} (lng/lat ${fromWorld(x, z).map((v) => v.toFixed(6)).join(', ')}), up to y ${f1(e.top)}, by ${near?.name ?? near?.osm}`);
  }
  check(through <= bodySamples * 1e-4, 'nothing drawn at body height stands where the player can walk', `${through} of ${bodySamples} samples in ${spots.length} spots`);

  console.log(`  flat faces at that height: ${flatSamples} samples, ${flatReach} of them where the player can walk (not obstacles; drawn above the ground, so the player wades through them):`);
  for (const e of [...flatBy.values()].sort((p, q) => q.n - p.n).slice(0, 4)) console.log(`    ${e.n} samples around x ${f1(e.x / e.n)} z ${f1(e.z / e.n)} (lng/lat ${fromWorld(e.x / e.n, e.z / e.n).map((v) => v.toFixed(5)).join(', ')}), y ${f2(e.lo)}..${f2(e.hi)}`);

  // (c) the other way round: collision where the glb draws nothing (enclosed courtyards)
  const near = new Uint8Array(W * H); // drawn, grown by 3 cells (1.5 m)
  for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
    if (!drawn[iz * W + ix]) continue;
    for (let dz = -3; dz <= 3; dz++) for (let dx = -3; dx <= 3; dx++) {
      const xx = ix + dx, zz = iz + dz;
      if (xx >= 0 && zz >= 0 && xx < W && zz < H) near[zz * W + xx] = 1;
    }
  }
  const empty = new Map();
  let emptyCells = 0;
  for (let iz = 0; iz < H; iz++) for (let ix = 0; ix < W; ix++) {
    const k = iz * W + ix;
    if (near[k]) continue;
    const s = col.solidAt(B.minX + (ix + 0.5) * RES, B.minZ + (iz + 0.5) * RES);
    if (!s || s.walkOnly) continue;
    emptyCells++;
    empty.set(s, (empty.get(s) ?? 0) + 1);
  }
  console.log(`  collision more than 1.5 m from anything drawn: ${(emptyCells * RES * RES).toFixed(0)} m2 in ${empty.size} buildings (courtyards the outlines don't carry; enclosed, so unreachable either way)`);
  for (const [s, n] of [...empty].sort((p, q) => q[1] - p[1]).slice(0, 6)) console.log(`    ${(n * RES * RES).toFixed(0)} m2 inside ${s.osm} ${s.name ?? ''}`);
  check(emptyCells * RES * RES < 400, 'collision without drawn geometry stays small');
} else {
  console.log('\n7. glb audit skipped');
}

// ---- 8. the player on top of it (needs three.js from node_modules; no browser) --------------------
{
  console.log('\n8. player (src/player.js driven with fake input events)');
  let THREE = null, mod = null;
  try { THREE = await import('three'); mod = await import('../src/player.js'); } catch (err) { console.log(`  skipped: ${err.message}`); }
  if (mod) {
    const { createPlayer, WALK_SPEED, RUN_SPEED, PLAYER_RADIUS } = mod;
    // just enough DOM: one handler per event type
    const on = {};
    const target = () => ({ addEventListener: (type, fn) => { on[type] = fn; }, removeEventListener() {} });
    const win = target();
    const doc = { ...target(), defaultView: win, pointerLockElement: null, hidden: false };
    const canvas = { ...target(), ownerDocument: doc, requestPointerLock() { doc.pointerLockElement = canvas; } };
    const key = (type, code, extra = {}) => on[type]({ code, repeat: false, target: {}, preventDefault() {}, ...extra });
    const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.3, 6000);
    const scene = new THREE.Scene();
    const player = createPlayer({ scene, camera, domElement: canvas, collision: col });
    const run = (seconds, dt = 1 / 60, each = null) => { for (let t = 0; t < seconds - 1e-9; t += dt) { player.update(dt); each?.(); } };
    const sp = col.spawn;
    const fwd = new THREE.Vector3();

    player.teleport(sp.x, sp.z, sp.yaw);
    check(player.position.x === sp.x && player.position.z === sp.z && Math.abs(player.yaw - sp.yaw) < 1e-12 && player.object.parent === scene, 'teleport(spawn) puts the player there, in the scene');
    camera.getWorldDirection(fwd);
    const toChapel = new THREE.Vector3(chapel.minX / 2 + chapel.maxX / 2 - camera.position.x, 0, chapel.minZ / 2 + chapel.maxZ / 2 - camera.position.z).normalize();
    check(camera.position.z > sp.z + 3 && camera.position.y > 2 && fwd.x * toChapel.x + fwd.z * toChapel.z > 0.9 && fwd.y < 0,
      'camera starts behind and above the player, looking north at the chapel', `camera ${camera.position.toArray().map(f1)} looking (${f2(fwd.x)}, ${f2(fwd.y)}, ${f2(fwd.z)})`);
    check(Math.abs(player.object.rotation.y - sp.yaw) < 1e-12 && player.visual.parent === player.object, 'the visual is a child of the player object, turned by yaw');

    // W: forward = away from the camera = toward the chapel, at walking speed, then the wall
    key('keydown', 'KeyW');
    run(0.05);
    check(player.speed > 0.5 && player.speed < WALK_SPEED, 'W accelerates smoothly', `${f2(player.speed)} m/s after 50 ms`);
    run(1.95);
    const d1 = new THREE.Vector2(player.position.x - sp.x, player.position.z - sp.z);
    check(Math.abs(player.speed - WALK_SPEED) < 1e-6 && Math.abs(d1.length() - (2 * WALK_SPEED - WALK_SPEED * WALK_SPEED / 60)) < 0.2 && d1.x / d1.length() + Math.sin(sp.yaw) < 1e-3 && d1.y < 0,
      'W walks along forward(yaw) at WALK_SPEED', `${f2(d1.length())} m in 2 s, heading (${f2(d1.x / d1.length())}, ${f2(d1.y / d1.length())})`);
    let inWall = 0;
    run(6, 1 / 60, () => { if (col.solidAt(player.position.x, player.position.z) || col.clearance(player.position.x, player.position.z) < 0.3) inWall++; });
    check(inWall === 0 && player.position.z < sp.z - 12 && Math.abs(col.clearance(player.position.x, player.position.z) - PLAYER_RADIUS) < 1e-3, 'holding W ends up touching the chapel front, outside it', `x ${f2(player.position.x)} z ${f2(player.position.z)}, speed ${f2(player.speed)}`);
    key('keyup', 'KeyW');
    run(0.02);
    const coasting = player.speed;
    run(0.5);
    check(player.speed === 0, 'releasing the key decelerates to a stop', `${f2(coasting)} m/s -> 0`);

    // D with Shift: right of the camera = east, at running speed; the body turns to face it
    player.teleport(sp.x, sp.z, sp.yaw);
    key('keydown', 'KeyD'); key('keydown', 'ShiftLeft');
    run(1);
    const d2 = new THREE.Vector2(player.position.x - sp.x, player.position.z - sp.z);
    check(Math.abs(player.speed - RUN_SPEED) < 1e-6 && d2.x > RUN_SPEED * 0.85 && Math.abs(d2.x / d2.length() - Math.cos(sp.yaw)) < 1e-3, 'Shift+D runs to the camera\'s right (east) at RUN_SPEED', `${f2(d2.length())} m in 1 s`);
    check(Math.abs(Math.atan2(-d2.x, -d2.y) - player.yaw) < 0.01 && player.yaw < -1.3, 'the body has turned to face its motion (yaw ~ -90 deg + camera yaw)', `yaw ${f1(player.yaw * 180 / Math.PI)} deg`);
    on.blur({});
    run(0.6);
    check(player.speed === 0, 'window blur drops the held keys');

    // keys that are not ours to take
    key('keydown', 'KeyW', { ctrlKey: true }); run(0.2);
    const ctrl = player.speed;
    key('keydown', 'KeyW', { target: { tagName: 'INPUT' } }); run(0.2);
    check(ctrl === 0 && player.speed === 0, 'Ctrl+W and typing in an input do not move the player');
    let prevented = 0;
    key('keydown', 'KeyW', { preventDefault() { prevented++; } }); key('keyup', 'KeyW');
    key('keydown', 'ArrowUp', { preventDefault() { prevented++; } }); key('keyup', 'ArrowUp');
    check(prevented === 1, 'only the arrow keys have their default (page scroll) prevented');
    run(0.5);

    // the arrow keys look around and never walk
    player.teleport(sp.x, sp.z, 0);
    const lookAt0 = player.position.clone(), pitchA = player.cameraPitch;
    const look = (code, s) => { key('keydown', code); run(s); key('keyup', code); run(0.6); };
    look('ArrowRight', 0.5); const yawR = player.cameraYaw;
    look('ArrowLeft', 0.5); const yawL = player.cameraYaw;
    look('ArrowUp', 0.2); const pitchU = player.cameraPitch;
    look('ArrowDown', 0.2); const pitchD = player.cameraPitch;
    check(yawR < -0.8 && Math.abs(yawL) < 0.05 && pitchU < pitchA - 0.15 && Math.abs(pitchD - pitchA) < 0.05 && player.position.distanceTo(lookAt0) < 1e-6,
      'the arrow keys look right, left, up and down without moving the player', `yaw ${f2(yawR)} -> ${f2(yawL)}, pitch ${f2(pitchA)} -> ${f2(pitchU)} -> ${f2(pitchD)}`);

    // flying: only where it is allowed; up, level, not through a building, and down again
    key('keydown', 'KeyF'); run(0.5); key('keyup', 'KeyF');
    const grounded = !player.flying && player.position.y === 0;
    player.canFly = true;
    player.teleport(sp.x, sp.z, sp.yaw); key('keydown', 'KeyF'); key('keyup', 'KeyF');
    key('keydown', 'Space'); run(0.6); key('keyup', 'Space'); run(1);
    const hover = player.position.y; run(1);
    check(grounded && player.flying && hover > 4 && Math.abs(player.position.y - hover) < 0.01, 'F flies only where it is allowed; Space rises and the player hovers', `${f1(hover)} m`);
    let through = 0; key('keydown', 'KeyW'); run(6, 1 / 30, () => { if (col.pointInSolid(player.position.x, player.position.y + 0.9, player.position.z)) through++; });
    const wallZ = player.position.z; key('keyup', 'KeyW');
    check(through === 0 && wallZ < sp.z - 12, 'a building stops the flight', `${f1(sp.z - wallZ)} m flown toward the chapel`);
    key('keydown', 'Space'); run(6); key('keyup', 'Space'); run(1);
    key('keydown', 'KeyW'); run(2); key('keyup', 'KeyW'); run(1);
    check(player.position.z < wallZ - 15 && through === 0, 'higher up it flies over the roof', `${f1(player.position.y)} m up`);
    player.teleport(sp.x, sp.z, sp.yaw); key('keydown', 'KeyF'); key('keyup', 'KeyF'); key('keydown', 'Space'); run(3); key('keyup', 'Space'); run(1);
    key('keydown', 'KeyF'); key('keyup', 'KeyF'); run(5);
    check(!player.flying && player.position.y === 0, 'F in the air drops the player back onto the ground');
    key('keydown', 'KeyF'); key('keyup', 'KeyF'); key('keydown', 'Space'); run(1); key('keyup', 'Space'); key('keydown', 'ShiftLeft'); run(3); key('keyup', 'ShiftLeft');
    check(!player.flying && player.position.y === 0, 'Shift comes down and lands');
    player.canFly = false; run(0.5);

    // mouse: nothing without lock or drag; click locks; right = look right (yaw decreases); up = look up
    player.teleport(sp.x, sp.z, 0);
    on.mousemove({ movementX: 100, movementY: 0 }); run(0.3);
    const idle = player.cameraYaw;
    on.mousedown({ button: 0 });
    on.mouseup({});
    on.mousemove({ movementX: 100, movementY: 0 }); run(0.3);
    camera.getWorldDirection(fwd);
    check(idle === 0 && doc.pointerLockElement === canvas && player.cameraYaw < -0.2 && fwd.x > 0.2, 'click captures the mouse; moving it right turns the view right (east)', `cameraYaw ${f2(player.cameraYaw)}`);
    const pitch0 = player.cameraPitch;
    on.mousemove({ movementX: 0, movementY: -80 }); run(0.3);
    check(player.cameraPitch < pitch0 - 0.15, 'moving the mouse up looks up (the camera drops)');
    on.mousemove({ movementX: 0, movementY: -5000 }); for (let i = 0; i < 30; i++) on.mousemove({ movementX: 0, movementY: -150 });
    run(0.5);
    check(camera.position.y >= 0.35 - 1e-9, 'pitch is limited: the camera stays above the ground', `y ${f2(camera.position.y)}`);
    doc.pointerLockElement = null; // Esc
    const y0 = player.cameraYaw;
    on.mousemove({ movementX: 100, movementY: 0 }); run(0.2);
    on.mousedown({ button: 0 }); doc.pointerLockElement = null; // lock refused
    on.mousemove({ movementX: 100, movementY: 0 }); run(0.2);
    const dragged = player.cameraYaw;
    on.mouseup({}); on.mousemove({ movementX: 100, movementY: 0 }); run(0.2);
    check(dragged < y0 - 0.2 && Math.abs(player.cameraYaw - dragged) < 0.01, 'without the lock, the view turns only while a button is held (drag)');
    on.mousedown({ button: 0 }); for (let i = 0; i < 4; i++) on.mousemove({ movementX: 0, movementY: 150 }); on.mouseup({}); run(0.5); // look down again
    const dist0 = camera.position.distanceTo(player.position);
    for (let i = 0; i < 40; i++) on.wheel({ deltaY: 100, deltaMode: 0, preventDefault() {} });
    on.mousemove({ movementX: 0, movementY: 0 }); run(2);
    const far = camera.position.distanceTo(player.position);
    for (let i = 0; i < 80; i++) on.wheel({ deltaY: -100, deltaMode: 0, preventDefault() {} });
    run(2);
    const nearD = camera.position.distanceTo(player.position);
    check(far > dist0 && far < 42 && nearD < 3.6 && nearD > 0.4, 'the wheel zooms the boom within its limits', `${f1(dist0)} -> ${f1(far)} -> ${f1(nearD)} m`);

    // a long random session: keys, mouse, wheel, frame spikes
    const rand = rng(99);
    const B2 = col.bounds;
    const wrap = (a) => a - Math.round(a / (2 * Math.PI)) * 2 * Math.PI;
    const codes = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyW', 'KeyA', 'ArrowUp', 'ArrowLeft', 'ShiftLeft'];
    let frames = 0, bodyIn = 0, camIn = 0, camLow = 0, out = 0, maxStep = 0;
    doc.pointerLockElement = canvas;
    for (let session = 0; session < 40; session++) {
      const s0 = col.findFree(B2.minX + rand() * (B2.maxX - B2.minX), B2.minZ + rand() * (B2.maxZ - B2.minZ), PLAYER_RADIUS);
      const st = session % 2 ? s0 : col.findFree(sp.x + (rand() - 0.5) * 600, sp.z + (rand() - 0.5) * 300, PLAYER_RADIUS);
      player.teleport(st.x, st.z, rand() * 6.28);
      for (let i = 0; i < 1500; i++) {
        if (rand() < 0.03) key(rand() < 0.6 ? 'keydown' : 'keyup', codes[Math.floor(rand() * codes.length)]);
        if (rand() < 0.3) on.mousemove({ movementX: (rand() - 0.5) * 60, movementY: (rand() - 0.5) * 30 });
        if (rand() < 0.02) on.wheel({ deltaY: (rand() - 0.5) * 600, deltaMode: 0, preventDefault() {} });
        const dt = rand() < 0.03 ? 0.1 : 1 / 60;
        const px = player.position.x, pz = player.position.z;
        player.update(dt);
        frames++;
        maxStep = Math.max(maxStep, Math.hypot(player.position.x - px, player.position.z - pz) / dt);
        if (col.solidAt(player.position.x, player.position.z) || !(col.clearance(player.position.x, player.position.z) > 0)) bodyIn++;
        if (col.pointInSolid(camera.position.x, camera.position.y, camera.position.z)) camIn++;
        if (camera.position.y < 0.35 - 1e-9) camLow++;
        if (player.position.x < B2.minX || player.position.x > B2.maxX || player.position.z < B2.minZ || player.position.z > B2.maxZ) out++;
      }
      on.blur({});
    }
    console.log(`  random play: 40 sessions, ${frames} frames, top speed seen ${f2(maxStep)} m/s`);
    check(bodyIn === 0 && out === 0, 'the player never ends a frame inside a building, the river or outside the map', `${bodyIn} / ${out}`);
    check(camIn === 0 && camLow === 0, 'the camera never ends a frame inside a building or under the ground', `${camIn} / ${camLow}`);
    check(maxStep <= RUN_SPEED + 1e-6, 'never faster than RUN_SPEED, even when pushed along walls');

    // a corner of way/1189253166 whose walls answered each other: the player trembled there as long as the key was held
    let sway = 0;
    for (const hz of [30, 60]) {
      player.teleport(191.21, 51.12, 56 * Math.PI / 180 + 0.14); key('keydown', 'KeyW');
      for (let i = 0; i < hz * 8; i++) { const x = player.position.x, z = player.position.z; player.update(1 / hz); if (i > hz * 5) sway += Math.hypot(player.position.x - x, player.position.z - z); }
      key('keyup', 'KeyW'); player.update(1 / 30);
    }
    check(sway < 0.02, 'pressed into a corner the player stands still', `${sway.toFixed(3)} m to and fro in 6 s`);

    // the steps before the doors: walk up each flight, stand at its top, walk down again (once: on what the browser loads)
    if (BAKED) {
      player.setGround((x, z) => col.stepAt(x, z));
      let top = 0; // the highest it stood on
      const walk = (code, seconds) => { key('keydown', code); for (let i = 0; i < seconds * 30; i++) { player.update(1 / 30); top = Math.max(top, col.stepAt(player.position.x, player.position.z)); } key('keyup', code); player.update(1 / 60); };
      let up = 0, down = 0; const stuck = [];
      for (const f of col.flights) {
        const x0 = f.x + f.nx * (f.foot + 0.6), z0 = f.z + f.nz * (f.foot + 0.6);
        if (!col.isFree(x0, z0, PLAYER_RADIUS)) { stuck.push(`${f.x},${f.z} no room at the foot`); continue; }
        player.teleport(x0, z0, Math.atan2(f.nx, f.nz)); player.update(1 / 60);
        top = 0; walk('KeyW', (f.foot + 1.2) / WALK_SPEED + 0.6);
        if (top < f.y - GLB_STEP_RISE - 0.01) { stuck.push(`${f.x},${f.z} at ${top.toFixed(2)} of ${f.y}`); continue; } // (a shallow top step under a door leaves no room for the body)
        up++;
        walk('KeyS', (f.foot + 1.2) / WALK_SPEED + 0.6);
        if (col.stepAt(player.position.x, player.position.z) < 0.01) down++;
      }
      player.setGround(null);
      check(up === col.flights.length && down === up, 'the steps before the doors can be walked up and down', `${up} of ${col.flights.length} flights up, ${down} down${stuck.length ? '; not: ' + stuck.slice(0, 14).join(' | ') : ''}`);
    }

    // the bicycle: E next to a parked bike gets on (walk to its side, swing a leg over), E again gets off
    const { BIKE_SPEED, BIKE_SPRINT } = mod;
    const built = await player.characterReady;
    check(built === true, 'the character is built without a browser (the bike needs its poses)');
    if (built) {
      // a stand-in for the parked bikes' instances (src/bicycle.js createBicycleCrowd): it remembers what it is told
      const made = () => ({ x: 0, y: 0, z: 0, h: 0, wheel: 0, crank: 1.3, steer: 0.2, lean: 0, scale: 1 });
      const inst = [made(), made()];
      const crowd = {
        setTransform(i, x, y, z, h) { Object.assign(inst[i], { x, y, z, h }); }, setScale(i, v) { inst[i].scale = v; },
        setWheel(i, v) { inst[i].wheel = v; }, setCrank(i, v) { inst[i].crank = v; }, setSteer(i, v) { inst[i].steer = v; }, setLean(i, v) { inst[i].lean = v; },
        getWheel: (i) => inst[i].wheel, getCrank: (i) => inst[i].crank, getSteer: (i) => inst[i].steer, getLean: (i) => inst[i].lean,
      };
      const fx = -Math.sin(sp.yaw), fz = -Math.cos(sp.yaw);
      const bikesList = [{ x: sp.x + 1.3, z: sp.z, h: sp.yaw }, { x: sp.x + 300, z: sp.z, h: 0 }];
      inst.forEach((o, i) => Object.assign(o, { x: bikesList[i].x, z: bikesList[i].z, h: bikesList[i].h }));
      player.setBikes({ crowd, list: bikesList });
      const tap = (code) => { key('keydown', code); key('keyup', code); };
      const clear = () => !col.solidAt(player.position.x, player.position.z) && col.clearance(player.position.x, player.position.z) > 0.3;
      on.blur({});
      player.teleport(sp.x, sp.z, sp.yaw);
      check(player.rideState === 0 && !player.riding, 'on foot to begin with');
      tap('KeyE');
      check(player.rideState === 1, 'E within reach of a parked bike: the player walks to its side');
      let states = '1', top = 0;
      run(4, 1 / 60, () => { if (!states.endsWith(String(player.rideState))) states += player.rideState; top = Math.max(top, player.speed); });
      check(states === '123' && player.riding && player.character.poseName === 'ride', 'then swings a leg over and is on it', `states ${states}`);
      check(player.speed === 0 && top < 4 && Math.hypot(inst[0].x - player.position.x, inst[0].z - player.position.z) < 1e-9 && Math.abs(wrap(inst[0].h - player.yaw)) < 1e-9 && inst[0].lean === 0 && Math.abs(inst[0].steer) < 1e-9,
        'astride and still, the bike upright under the rider, bars straight', `walked up at up to ${f2(top)} m/s`);
      check(Math.hypot(inst[0].x - (sp.x + 1.3), inst[0].z - sp.z) < 1.3 && Math.abs((inst[0].x - sp.x - 1.3) * fz - (inst[0].z - sp.z) * fx) < 1e-6, 'the bike was only rolled along its own line, at most 1.25 m');
      key('keydown', 'KeyW');
      run(0.5);
      check(player.speed > 0.7 && player.speed < 1.6, 'W pedals away gently', `${f2(player.speed)} m/s after 0.5 s`);
      const p0 = player.position.clone();
      run(2.3);
      const d2 = new THREE.Vector2(player.position.x - p0.x, player.position.z - p0.z);
      // (src/bike-pace.js: brisk at first, ever less after that; the whole curve is in tools/test_bike_pace.mjs)
      check(player.speed > BIKE_SPEED * 0.55 && player.speed < BIKE_SPEED && d2.x / d2.length() * fx + d2.y / d2.length() * fz > 0.999, 'on toward BIKE_SPEED, straight ahead', `${f2(player.speed)} m/s`);
      const cr0 = inst[0].crank; run(0.1);
      check(inst[0].crank !== cr0 && Math.abs(inst[0].lean) < 0.01, 'cranks turning, no lean on the straight');
      key('keyup', 'KeyW'); key('keydown', 'KeyA');
      const yawA = player.yaw; let leanMax = 0, steerMax = 0, wallHit = 0;
      run(1.2, 1 / 60, () => { leanMax = Math.max(leanMax, inst[0].lean); steerMax = Math.max(steerMax, inst[0].steer); if (!clear()) wallHit++; });
      check(wrap(player.yaw - yawA) > 0.8 && leanMax > 0.15 && steerMax > 0.05 && wallHit === 0, 'A swings it round to the left, leaning into the turn', `turned ${f2(wrap(player.yaw - yawA))} rad, lean ${f2(leanMax)}, steering ${f2(steerMax)}`);
      key('keyup', 'KeyA'); key('keydown', 'KeyW'); key('keydown', 'ShiftLeft');
      let fastest = 0;
      run(3, 1 / 60, () => { fastest = Math.max(fastest, player.speed); if (!clear()) wallHit++; });
      check(fastest <= BIKE_SPRINT + 1e-6 && fastest > 4.5 && wallHit === 0, 'Shift sprints, never past BIKE_SPRINT, never into a wall', `${f2(fastest)} m/s`);
      on.blur({});
      run(8);
      check(player.speed === 0 && player.riding, 'with no key held it rolls to a stop, a foot down');
      const at = player.position.clone();
      tap('KeyE');
      states = '3';
      run(3, 1 / 60, () => { if (!states.endsWith(String(player.rideState))) states += player.rideState; });
      const off = Math.hypot(player.position.x - bikesList[0].x, player.position.z - bikesList[0].z);
      check(states === '340' && player.character.poseName === 'auto' && Math.hypot(bikesList[0].x - at.x, bikesList[0].z - at.z) < 1e-9 && off > 0.2 && off < 0.6 && clear(),
        'E gets off: the bike stays where it stopped, the rider stands beside it', `states ${states}, ${f2(off)} m from the bike`);
      check(Math.abs(inst[0].lean - 0.12) < 1e-6, 'the bike is left leaning on its stand');
      tap('KeyE'); run(4);
      check(player.riding, 'and it can be taken again from there');
      // E while moving: it brakes first
      key('keydown', 'KeyW'); run(3); tap('KeyE');
      states = '3'; let braking = 0;
      run(5, 1 / 60, () => { if (!states.endsWith(String(player.rideState))) states += player.rideState; if (player.rideState === 4 && player.speed > 0) braking++; });
      check(states === '340' && braking === 0, 'E at speed brakes to a stop before the leg comes over');
      key('keyup', 'KeyW');

      // random play with the bike
      let bikeIn = 0, bikeOut = 0, bikeFast = 0, rides = 0, nBike = 0;
      for (let session = 0; session < 24; session++) {
        const s0 = col.findFree(sp.x + (rand() - 0.5) * 500, sp.z + (rand() - 0.5) * 240, 1.2);
        on.blur({});
        player.teleport(s0.x, s0.z, rand() * 6.28);
        if (!player.riding) { bikesList[1].x = s0.x + 0.8; bikesList[1].z = s0.z + 0.6; bikesList[1].h = rand() * 6.28; tap('KeyE'); }
        for (let i = 0; i < 1500; i++) {
          if (rand() < 0.03) key(rand() < 0.6 ? 'keydown' : 'keyup', codes[Math.floor(rand() * codes.length)]);
          if (rand() < 0.004) tap('KeyE');
          if (rand() < 0.3) on.mousemove({ movementX: (rand() - 0.5) * 60, movementY: (rand() - 0.5) * 30 });
          const dt = rand() < 0.03 ? 0.1 : 1 / 60;
          const px = player.position.x, pz = player.position.z, was = player.rideState;
          player.update(dt);
          nBike++;
          if (player.riding) rides++;
          // (the origin steps between the rider's feet and the bike when the leg goes over or comes back)
          if (was === player.rideState && Math.hypot(player.position.x - px, player.position.z - pz) / dt > BIKE_SPRINT + 1e-6) bikeFast++;
          if (player.rideState !== 1 && (col.solidAt(player.position.x, player.position.z) || !(col.clearance(player.position.x, player.position.z) > 0))) bikeIn++;
          if (player.position.x < B2.minX || player.position.x > B2.maxX || player.position.z < B2.minZ || player.position.z > B2.maxZ) bikeOut++;
        }
      }
      console.log(`  random play with the bike: 24 sessions, ${nBike} frames, ${rides} of them riding`);
      check(rides > nBike * 0.2, 'the sessions do get onto the bike');
      check(bikeIn === 0 && bikeOut === 0, 'on or off the bike the player never ends a frame inside a building or outside the map', `${bikeIn} / ${bikeOut}`);
      check(bikeFast === 0, 'never faster than BIKE_SPRINT');
    }
  }
}

// ---- 9. the baked segments (what the browser loads instead of the glb) ----------------------------
if (USE_GLB && glb && !BAKED) {
  console.log(`\n9. baked glb segments (${BAKED_PATH})`);
  if (!exists(BAKED_PATH)) {
    check(false, `${BAKED_PATH} exists`, 'missing: run npm run collision');
  } else {
    const { header, segments } = readBaked();
    const stale = staleInputs(header.inputs, fingerprint());
    check(!Object.values(INPUTS).some((p) => /-(detail|close)\.bin$/.test(p)), 'the bake does not depend on the detail and close tiers');
    check(stale.length === 0, 'baked file fingerprint matches the current inputs',
      stale.length ? `STALE (${stale.map((k) => header.inputs?.[k]?.path ?? k).join(', ')} changed since the bake): run npm run collision` : `${fs.statSync(path.join(ROOT, BAKED_PATH)).size} bytes, ${header.count} segments`);
    check(JSON.stringify(header.openings) === JSON.stringify(bakeOpenings({ models, footprints, glb })), 'baked openings (recesses, passages) = those the raw glb gives', `${header.openings?.length} openings`);
    check(JSON.stringify(header.hiding) === JSON.stringify(bakeHiding({ models, footprints, glb, openings: header.openings })), 'baked sheets to hide behind (src/occlusion.js) = those the raw glb gives', `${header.hiding?.sheets.length} sheets`);
    // between two pieces of one floor there is no slit to sink into (the corners are rounded to centimetres)
    const slits = [];
    for (const t of header.treads ?? []) for (let k = 1; k < t.length; k += 2) {
      const m = k + 2 < t.length ? k + 2 : 1, dx = t[m] - t[k], dz = t[m + 1] - t[k + 1], L = Math.hypot(dx, dz), nx = -dz / L, nz = dx / L;
      for (let q = 0.01; q < L; q += 0.02) {
        const x = t[k] + dx * q / L, z = t[k + 1] + dz * q / L, low = Math.min(col.stepAt(x + nx * 0.04, z + nz * 0.04), col.stepAt(x - nx * 0.04, z - nz * 0.04)) - GLB_STEP_RISE - 0.01;
        for (let e = -0.03; low > 0 && e <= 0.03; e += 0.002) if (col.stepAt(x + nx * e, z + nz * e) < low && col.isFree(x + nx * e, z + nz * e, 0.34)) { slits.push(`${f2(x)},${f2(z)}`); break; }
      }
    }
    check(!slits.length, 'no slit in the floor of a porch or a stoop', `${slits.length}: ${slits.slice(0, 8).join('; ')}`);
    check(JSON.stringify([header.treads, header.flights]) === JSON.stringify([extras.treads, extras.flights]), 'baked treads and flights (steps to climb) = those the raw glb gives', `${header.treads?.length} treads, ${header.flights?.length} flights`);
    // the same segments, in the same order, as the raw glb gives today
    const raw = col.solids.filter((s) => s.kind === 'glb');
    let worst = 0;
    if (raw.length === segments.length) {
      for (let i = 0; i < raw.length; i++) {
        const r = raw[i].rings[0], b = segments[i];
        worst = Math.max(worst, Math.abs(r[0] - b.ax), Math.abs(r[1] - b.az), Math.abs(r[2] - b.bx), Math.abs(r[3] - b.bz), Math.abs(raw[i].base - b.base), Math.abs(raw[i].top - b.top));
      }
    }
    check(raw.length === segments.length, 'baked segment count = segments derived from the raw glb', `${segments.length} baked, ${raw.length} from the glb`);
    check(raw.length === segments.length && worst <= 0.0005 + 1e-9, 'every baked segment is the raw one to within its 1 mm quantization', `largest difference ${(worst * 1000).toFixed(3)} mm`);
    const baked = buildCollision({ models, footprints, river, glbSegments: segments });
    check(JSON.stringify(baked.stats) === JSON.stringify(col.stats), 'collision built from the baked file has the same stats', JSON.stringify(baked.stats));
    check(baked.spawn.x === col.spawn.x && baked.spawn.z === col.spawn.z && baked.spawn.yaw === col.spawn.yaw, 'and the same spawn');
    // sections 1-8 again, on the baked build (a child process: they are written against one world)
    console.log('\n  running sections 0-8 again with --baked:');
    const child = spawnSync(process.execPath, [fileURLToPath(import.meta.url), '--baked'], { stdio: 'inherit' });
    check(child.status === 0, 'every check passes on collision built from the baked file', `exit code ${child.status}`);
  }
}

console.log(failures ? `\n${failures} CHECK(S) FAILED` : '\nall checks passed');
process.exit(failures ? 1 : 0);
