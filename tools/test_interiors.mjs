// The insides of the buildings, walked by the game's own code. Plain node, no browser:
//
//   node tools/test_interiors.mjs                      every building in public/interiors
//   node tools/test_interiors.mjs way/29936567 ...     only these     (-v: also what is fine)
//   node tools/test_interiors.mjs --dir <folder>       another folder than public/interiors (make_interiors.py --out)
//
// docs/plan-interiors.md. For the whole set: the size limits, an index that agrees with the files, and a
// check of the exact door sizes against what the facade drew (tools/interiors/facades.json, front-doors.json). For every
// building:
//   files     reads back; every part it asks for is in kit.bin; numbers in range
//   faces     floors look up, ceilings down, walls into their room
//   way in    from free pavement (the outdoors' own collision) up the steps, through each front door
//             and out again, without a jump
//   floors    from the front door on foot and by lift: every room of every floor can be reached, and
//             nobody falls or gets out by another way than a door
//             every storey a stair passes has a way off its landing
//   homes     in a residence of the university no student's room and no flat can be entered (tools/interiors/residences.json)
//   next door from one building into the next through the ways between them, and back
//   light     every room has some by day or from lamps, and lamps when it is dark
//   drawing   triangles and draw calls of the fullest view, near parts everywhere
// Exit code 1 if any check fails.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildCollision, decodeGlbSegments, BAKED_SEGMENTS_PATH } from '../src/collision.js';
import { decodeBuilding, decodeKit, inRing, partOf } from '../src/interiors-data.js';
import { createWorld, RADIUS } from '../src/interiors-world.js';
import { hojoFeet } from '../src/hojo-deck.js';
import { landY } from '../src/land.js';
import { createLight } from '../src/interiors-light.js';
import * as THREE from 'three';
import { createClock } from '../src/clock.js';
import { ambientAt } from '../src/daynight.js';
import { brightness, evening, liftFor, skyBrightness } from '../src/interiors-eyes.js';
import { toneUniforms, updateLook } from '../src/look.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2), dirAt = args.indexOf('--dir');
const DIR = dirAt < 0 ? path.join(ROOT, 'public/interiors') : path.resolve(args.splice(dirAt, 2)[1]);
const only = args.filter((a) => !a.startsWith('-')), verbose = args.includes('-v');
const MAX_ALL = 25e6, MAX_ONE = (ref) => (LARGE.has(ref) ? 700e3 : 400e3), MAX_TRIS = 250_000;
const LARGE = new Set(['way/1007090939', 'way/130209090', 'way/130209089', 'way/102384832', 'way/29650741', 'way/93458629', 'way/256604722']); // LARGE of tools/interiors/_format.py
const GRID = 0.25, BODY = 0.35;

// How light a room looks (0 black .. 100 white, as the eye counts it), at one o'clock and through the evening, the night and the morning.
const LIGHT_AS_DAY = 0.85, LIGHT = 40;
const DARK_PLACES = { 'way/300843497': /^film studio/, 'way/408045401': /^theatre$/, 'way/408045310': /^lobby$/, 'way/277434241': /^front hall$/, 'way/29787983': /^studio (east|west)/ }; // black walls: may be darker than LIGHT, not darker than by day
const HOURS = [13, ...Array.from({ length: 62 }, (_, i) => (16 + i / 4) % 24)].map((h) => {
  const clock = createClock(new URLSearchParams(), () => 0), a = { sky: new THREE.Color(), ground: new THREE.Color(), strength: 0 };
  clock.setHours(h); updateLook(clock); ambientAt(clock.sunElevation, a);
  return { h, sky: skyBrightness(a.sky, a.ground, a.strength), on: evening(clock.night, clock.sunElevation, 1), exposure: toneUniforms.lookExposure.value };
});
const lightness = (m, { sky, on, exposure }) => { // through the film curve of src/look.js
  const c = brightness(m, sky, on, exposure, liftFor(m, sky, on, exposure)), y = Math.min(1, (c * (2.51 * c + 0.03)) / (c * (2.43 * c + 0.59) + 0.14));
  return y > 0.008856 ? 116 * Math.cbrt(y) - 16 : 903.3 * y;
};

let failures = 0, checks = 0;
const fail = (what, detail) => { failures++; console.log(`  FAIL ${what}${detail ? `  (${detail})` : ''}`); };
const check = (ok, what, detail = '') => { checks++; if (!ok) fail(what, detail); else if (verbose) console.log(`  ok   ${what}${detail ? `  (${detail})` : ''}`); return ok; };
const read = (f) => { const b = fs.readFileSync(f); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const json = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

if (!fs.existsSync(path.join(DIR, 'index.json'))) { console.log('no public/interiors/index.json: npm run interiors'); process.exit(1); }
const index = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8'));
const kit = await decodeKit(read(path.join(DIR, 'kit.bin')));
const names = new Set(index.buildings.map(([r]) => `${r.replace('/', '-')}.bin`));

console.log(`${index.buildings.length} buildings, ${kit.parts.size} parts`);
let all = 0;
for (const f of fs.readdirSync(DIR)) all += fs.statSync(path.join(DIR, f)).size;
check(all <= MAX_ALL, 'all files together', `${(all / 1e6).toFixed(2)} MB of ${MAX_ALL / 1e6}`);
for (const f of fs.readdirSync(DIR)) if (f.endsWith('.bin') && f !== 'kit.bin') check(names.has(f), `${f} is in the index`);
{
  let bad = 0;
  for (const p of kit.parts.values()) for (const l of [p.near, p.far]) if (l.first + l.opaque + l.glass > kit.quads.n) bad++;
  check(!bad, 'the parts lie within kit.bin', `${kit.quads.n} quads`);
  for (let i = 0; i < kit.quads.n; i++) if (kit.quads.mat[i] >= kit.mats.length) bad++;
  check(!bad, 'materials of the parts');
}

const collision = buildCollision({
  models: json('public/data/building-models.json'), footprints: json('public/data/building-footprints.json'), river: json('public/data/river.json'),
  glbSegments: decodeGlbSegments(read(path.join(ROOT, 'public', BAKED_SEGMENTS_PATH))).segments,
});

const world = (b, x, z) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw); return [b.x + x * c + z * s, b.z - x * s + z * c]; };
const local = (b, x, z) => { const c = Math.cos(b.yaw), s = Math.sin(b.yaw), dx = x - b.x, dz = z - b.z; return [dx * c - dz * s, dx * s + dz * c]; };
const entered = (b) => b.ports.some((o) => o.kind === 'entry');
// what may stand open in a residence: as tools/interiors/_residences.py has it
const HOMES = json('tools/interiors/residences.json'), PRIVATE = new RegExp(HOMES.private), SHARED = new Set(HOMES.open), BELOW = new Set(HOMES.ground), UPPER = HOMES.upper;
const labelOf = (name) => name.replace(/ \(\d+\)$/, '').replace(/ -?\d+[a-z]?$/, '').replace(/^(\d+|house ?\w+) /, '');
/** The rooms of a residence one gets into from the street, through every opening, door, stair and lift that is not shut, and should not. */
function homesOpen(b, kind) {
  const ways = b.rooms.map(() => []), both = (p, q) => { ways[p].push(q); ways[q].push(p); };
  for (const o of b.ports) if (o.b >= 0 && o.kind !== 'shut' && o.kind !== 'window' && o.door?.state !== 'shut') both(o.a, o.b);
  for (const v of b.voids) both(v.lo, v.hi);
  for (const l of b.lifts) for (const s of l.stops) both(l.stops[0].room, s.room);
  const seen = new Set(), todo = b.ports.filter((o) => o.kind === 'entry' || o.link).map((o) => o.a);
  while (todo.length) { const r = todo.pop(); if (!seen.has(r)) { seen.add(r); todo.push(...ways[r]); } }
  return [...seen].map((i) => b.rooms[i]).filter((r) => {
    const what = labelOf(r.name);
    if (kind === 'hall' && (what === 'kitchen' || what === 'pantry')) return false; // (of its dining hall)
    return PRIVATE.test(what) || (kind === 'house' && r.use !== 'lift' && !SHARED.has(what) && !(BELOW.has(what) && b.floors[r.floor].k <= 0) && !UPPER[b.ref]?.includes(what));
  });
}
const downs = new Map(); // how far a house stands under the avenue's level (tools/closeup/land.py DOWN); over it on the hotel's deck, where the outside's own heights have it in them already
const nextDoor = new Map(); // decoded a second time: what is next to somebody's way out

const swings = { front: [0, 0], inner: [0, 0] }; // doors that swing, and those with room for it on one side only
for (const [ref, bytes, doors] of index.buildings) {
  if (only.length && !only.includes(ref)) continue;
  const t0 = performance.now(), before = failures;
  const file = path.join(DIR, `${ref.replace('/', '-')}.bin`);
  if (!check(fs.existsSync(file), `${ref}: its file`)) continue;
  if (verbose) console.log(ref);
  const size = fs.statSync(file).size;
  check(size === bytes && size <= MAX_ONE(ref), `${ref}: size`, `${(size / 1000).toFixed(0)} kB`);
  const b = await decodeBuilding(read(file));
  const missing = b.parts.filter((p) => !partOf(b, kit, p));
  if (!check(!missing.length, `${ref}: its parts are in the kit`, missing.slice(0, 5).join(', '))) continue;
  const Q = b.quads;
  check(Q.mat.every((m) => m < b.mats.length) && b.rooms.length > 0 && Q.pos.every(Number.isFinite), `${ref}: numbers in range`);

  // ---- faces
  const surfaces = [];
  for (const r of b.rooms) if (r.like === r.i) { surfaces.push([0, 1, 0], [0, -1, 0]); r.ring.forEach(([ax, az], i) => { const [bx, bz] = r.ring[(i + 1) % r.ring.length], L = Math.hypot(bx - ax, bz - az); surfaces.push([(bz - az) / L, 0, -(bx - ax) / L]); }); }
  for (const e of b.extra) surfaces.push(e.n);
  let wrong = 0;
  for (let i = 0; i < Q.n; i++) {
    const s = Q.surf[i];
    if (s === 65535) continue;
    const p = Q.pos, a = i * 12, e = (j) => [p[a + j + 3] - p[a + j], p[a + j + 4] - p[a + j + 1], p[a + j + 5] - p[a + j + 2]], u = e(0), v = e(3), n = surfaces[s];
    const c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (!n || c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0) wrong++;
  }
  check(!wrong, `${ref}: floors, walls and ceilings face into their rooms`, `${wrong} do not`);
  for (const r of b.rooms) for (let i = 0; i < r.ring.length; i++) {
    const [ax, az] = r.ring[i], [bx, bz] = r.ring[(i + 1) % r.ring.length], L = Math.hypot(bx - ax, bz - az);
    if (L > 0.05 && !inRing(r.ring, (ax + bx) / 2 + (bz - az) / L * 0.01, (az + bz) / 2 - (bx - ax) / L * 0.01)) { fail(`${ref}: the outline of ${r.name} runs the wrong way round`); break; }
  }

  // ---- nobody walks into a student's room or a flat of a residence
  if (HOMES.residences[ref]) {
    const open = homesOpen(b, HOMES.residences[ref][1]);
    check(!open.length, `${ref}: a residence, and no student's room or flat can be entered`, open.slice(0, 6).map((r) => r.name).join(', '));
  }

  // ---- the way in
  downs.set(ref, b.down);
  const W = createWorld(b, kit), cos = Math.cos(b.yaw), sin = Math.sin(b.yaw);
  const toWorld = (x, z) => [b.x + x * cos + z * sin, b.z - x * sin + z * cos], toLocal = (x, z) => [(x - b.x) * cos - (z - b.z) * sin, (x - b.x) * sin + (z - b.z) * cos];
  const up = (x, z) => Math.max(0, hojoFeet(x, b.down, z)), free = (p) => { const [x, z] = toWorld(...p); return collision.isFree(x, z, BODY, up(x, z), up(x, z) + 1.75); }; // (on the hotel's deck)
  for (const d of b.doors) d.open = 1;
  check(W.entries.length + b.links.length > 0 && doors.length === W.entries.length, `${ref}: a front door, or a way in from next door`);
  // ---- a door swings away from whoever opens it: out of the building for somebody who leaves, unless a wall or furniture is in the way
  for (const d of b.doors) {
    const o = d.port;
    if (d.state !== 'auto' || d.slides) continue;
    const mx = (o.pa[0][0] + o.pb[1][0]) / 2, mz = (o.pa[0][1] + o.pb[1][1]) / 2, wall = (x, y, z) => collision.pointInSolid(...[toWorld(x, z)].map(([p, q]) => [p, y, q])[0]);
    const tip = (l, away) => { const a = l.turn + away * l.sign * 1.5; return l.sign * (Math.cos(a) * o.n[0] - Math.sin(a) * o.n[1]); };
    const ways = [1, -1].map((k) => [k, W.swing(d, mx + o.n[0] * k, mz + o.n[1] * k, wall)]);
    const toward = ways.filter(([k, away]) => d.leaves.some((l) => tip(l, away) * k > 0)); // the leaf comes to the side he stands on
    const n = swings[o.b < 0 ? 'front' : 'inner'];
    n[0]++; if (toward.length) n[1]++;
    check(toward.length < 2 && (!toward.length || !d.both), `${ref}: the door at ${mx.toFixed(1)}, ${(-mz).toFixed(1)} swings away from whoever opens it`);
  }
  const starts = [];
  for (const e of W.entries) {
    const d = doors.find((q) => q[7] === e.port.i), at = `${ref}: front door ${W.entries.indexOf(e)}`;
    if (!d) { fail(`${at} is in the index`); continue; }
    W.prepare(e, d[6], (x, z) => free([x, z]), (x, z) => landY(...toWorld(x, z)));
    if (!check(e.reach < 9, `${at}: pavement in front of it`)) continue;
    const o = e.port, mx = (o.pb[0][0] + o.pb[1][0]) / 2, mz = (o.pb[0][1] + o.pb[1][1]) / 2;
    const [ix, iz] = [mx + o.n[0] * (o.gap + 0.6), mz + o.n[1] * (o.gap + 0.6)];
    // as in the game: the steps answer outside, the building inside
    const walk = (from, to, y0) => {
      let [x, z] = from, y = y0, jump = 0, steps = 0;
      for (; steps < 900 && Math.hypot(to[0] - x, to[1] - z) > 0.06; steps++) {
        const g = Math.hypot(to[0] - x, to[1] - z), wx = x + (to[0] - x) / g * 0.05, wz = z + (to[1] - z) / g * 0.05;
        const outside = W.atEntry(o, wx, wz).d > 0 && W.roomAt(wx, y + 0.9, wz) < 0;
        let q = outside ? W.onSteps(e, wx, wz, x, z) : W.step(wx, wz, x, z, y);
        if (!q) { const [ax, az] = toWorld(wx, wz), r = collision.resolve(ax, az, BODY, up(ax, az), up(ax, az) + 1.75), [nx, nz] = toLocal(r.x, r.z); q = { x: nx, z: nz, y: W.inFront(e, nx, nz, 0.4) ? W.approach(e, W.atEntry(o, nx, nz).d) : e.foot }; }
        jump = Math.max(jump, Math.abs(q.y - y), Math.hypot(q.x - x, q.z - z));
        x = q.x; z = q.z; y = q.y;
      }
      return { x, z, y, jump, there: steps < 900 };
    };
    const far = e.run + 0.8, out = [mx - o.n[0] * far, mz - o.n[1] * far];
    const i = walk(out, [ix, iz], e.foot), room = W.roomAt(i.x, i.y + 0.9, i.z);
    check(i.there && room === o.a, `${at}: walk in`, i.there ? `ends in ${b.rooms[room]?.name ?? 'nothing'}` : `stuck ${W.atEntry(o, i.x, i.z).d.toFixed(2)} m before it`);
    check(i.jump < 0.45, `${at}: no jump on the way in`, `${i.jump.toFixed(2)} m`);
    const back = walk([ix, iz], out, i.y);
    check(back.there && Math.abs(back.y - e.foot) < 0.05, `${at}: walk out again`, `at height ${back.y.toFixed(2)}`);
    // along the front at arm's length, past the open door, both ways; one does not get stuck in the doorway, nor pulled about
    if (o.y0 - e.foot < 0.3) for (const way of [1, -1]) {
      const p = (s) => [mx - o.n[0] * (e.reach + 0.02) - o.n[1] * s, mz - o.n[1] * (e.reach + 0.02) + o.n[0] * s], from = p(-1.1 * way), to = p(1.1 * way);
      if (![-1.1, -0.7, 0.7, 1.1].every((s) => free(p(s)))) continue;
      if ([-1.1, 1.1].some((s) => W.roomAt(p(s)[0], e.foot + 0.9, p(s)[1]) >= 0)) continue; // a door in a niche: beside it are rooms, no front to walk along
      const by = walk(from, to, e.foot);
      check(by.there && by.jump < 0.2, `${at}: walk past it`, by.there ? `jump ${by.jump.toFixed(2)} m` : 'stuck');
    }
    if (i.there) starts.push([i.x, i.z, i.y]);
  }

  // ---- into the building next door and back, over the line between them as the game does it
  for (const l of b.links) {
    const at = `${ref}: way into ${l.ref} at height ${l.port.y0}`, f = path.join(DIR, `${l.ref.replace('/', '-')}.bin`);
    if (!names.has(path.basename(f)) || !fs.existsSync(f)) { if (verbose) console.log(`  --   ${at}: nothing there yet, it stays shut`); continue; }
    const B = (nextDoor.get(l.ref) ?? nextDoor.set(l.ref, await decodeBuilding(read(f))).get(l.ref)), m = B.links.find((q) => q.ref === ref && Math.hypot(q.x - l.x, q.z - l.z) < 0.05 && Math.abs(q.port.y0 - l.port.y0) < 0.04 && Math.abs(q.port.w - l.port.w) < 0.04 && Math.abs(q.port.y1 - l.port.y1) < 0.05);
    if (!check(!!m, `${at}: the other half is there, at the same place`)) continue;
    const o = l.port, q = m.port;
    // no door of its own: one comes in from next door, on every floor that has a way in from a house that is entered from the street
    if (!entered(b) && (!starts.length || entered(B))) { const s = 0.6; starts.push([(o.pa[0][0] + o.pa[1][0]) / 2 + o.n[0] * s, (o.pa[0][1] + o.pa[1][1]) / 2 + o.n[1] * s, o.y0]); }
    const w = { b, W, twin: l }, v = { b: B, W: createWorld(B, kit), twin: m };
    for (const [p, g] of [[l, m], [m, l]]) { p.twin = g; if (p.port.door) p.port.door.open = 1; }
    const go = (from, to, y) => { // positions in the world
      let on = from.on, [x, z] = from.at, jump = 0, steps = 0;
      for (; steps < 400 && Math.hypot(to.at[0] - x, to.at[1] - z) > 0.06; steps++) {
        const g = Math.hypot(to.at[0] - x, to.at[1] - z), tx = x + (to.at[0] - x) / g * 0.05, tz = z + (to.at[1] - z) / g * 0.05;
        if (on.W.beyond(...local(on.b, tx, tz), y)) on = on === w ? v : w;
        const s = on.W.step(...local(on.b, tx, tz), ...local(on.b, x, z), y), [nx, nz] = world(on.b, s.x, s.z);
        jump = Math.max(jump, Math.abs(s.y - y), Math.hypot(nx - x, nz - z)); x = nx; z = nz; y = s.y;
      }
      return { ok: steps < 400 && on === to.on && on.W.roomAt(...((p) => [p[0], y + 0.9, p[1]])(local(on.b, x, z))) === to.room, jump, y };
    };
    const side = (h, p) => ({ on: h, room: p.a, at: world(h.b, (p.pa[0][0] + p.pa[1][0]) / 2 + p.n[0] * 0.5, (p.pa[0][1] + p.pa[1][1]) / 2 + p.n[1] * 0.5) });
    const there = go(side(w, o), side(v, q), o.y0), back = go(side(v, q), side(w, o), q.y0);
    check(there.ok && back.ok && Math.max(there.jump, back.jump) < 0.2, `${at}: walk through and back`, `${there.ok ? 'there' : 'not there'}, ${back.ok ? 'back' : 'not back'}, jump ${Math.max(there.jump, back.jump).toFixed(2)} m`);
    l.twin = m.twin = null;
  }

  // ---- everywhere on foot and by lift
  const seen = new Map(), stack = [], reached = new Set(), key = (i, k, y) => `${i},${k},${Math.round(y * 2)}`;
  let outsideAt = null;
  // in the wedge between two straight pieces of an opening in a round wall: a room on both sides, 15 cm away
  const joint = (x, y, z) => [[1, 0], [0, 1], [0.7, 0.7], [0.7, -0.7]].some(([a, c]) => W.roomAt(x + a * 0.15, y, z + c * 0.15) >= 0 && W.roomAt(x - a * 0.15, y, z - c * 0.15) >= 0);
  const visit = (x, z, y) => {
    const i = Math.round(x / GRID), k = Math.round(z / GRID), id = key(i, k, y);
    if (seen.has(id)) return;
    seen.set(id, 1);
    const r = W.roomAt(x, y + 0.9, z);
    if (r >= 0) reached.add(r); else if (!W.portAt(x, y + 0.9, z) && !joint(x, y + 0.9, z)) { outsideAt ??= [x, -z, y]; return; }
    stack.push([x, z, y]);
    if (r >= 0) for (const l of b.lifts) { const here = l.stops.findIndex((s) => s.room === r); if (here >= 0) for (const s of l.stops) if (s.room !== r) { const p = b.rooms[r], q = b.rooms[s.room]; visit(x + (q.box.x0 + q.box.x1 - p.box.x0 - p.box.x1) / 2, z + (q.box.z0 + q.box.z1 - p.box.z0 - p.box.z1) / 2, y + q.y - p.y); } }
  };
  for (const s of starts) visit(...s);
  const doorsOut = b.ports.filter((o) => o.b === -1);
  const through = (q) => doorsOut.some((o) => { const at = W.atEntry(o, q.x, q.z); return at.d > -0.1 && at.d < 0.5 && Math.abs(at.s) < o.w / 2 && Math.abs(q.y - o.y0) < 0.6; });
  while (stack.length) {
    const [x, z, y] = stack.pop();
    for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const tx = (Math.round(x / GRID) + a) * GRID, tz = (Math.round(z / GRID) + c) * GRID, id = key(Math.round(tx / GRID), Math.round(tz / GRID), y);
      if (seen.has(id)) continue;
      let q = { x, z, y };
      for (let s = 0; s < 8 && Math.hypot(tx - q.x, tz - q.z) > 0.02; s++) { const g = Math.hypot(tx - q.x, tz - q.z), m = Math.min(g, 0.09); q = W.step(q.x + (tx - q.x) / g * m, q.z + (tz - q.z) / g * m, q.x, q.z, q.y); }
      if (Math.hypot(q.x - x, q.z - z) > 0.12 && !through(q)) visit(q.x, q.z, q.y);
    }
  }
  // a room whose every way in is a locked door is only looked into through its windows
  const locked = (r) => { const ways = b.ports.filter((o) => (o.a === r.i || o.b === r.i) && o.kind !== 'window'); return ways.length > 0 && ways.every((o) => o.kind === 'door' && o.door?.state === 'shut'); };
  const lost = b.rooms.filter((r) => !reached.has(r.i) && !locked(r));
  check(!lost.length, `${ref}: every room can be walked to`, lost.length ? `not ${lost.slice(0, 6).map((r) => `${r.name} on floor ${b.floors[r.floor].k}`).join(', ')}${lost.length > 6 ? ` and ${lost.length - 6} more` : ''}` : `${b.rooms.length} rooms on ${b.floors.length} floors, ${seen.size} places`);
  const bare = b.rooms.filter((r) => r.use === 'stair' && !b.ports.some((o) => o.kind !== 'window' && (o.a === r.i || o.b === r.i)));
  check(!bare.length, `${ref}: every landing of a stair has a door to its storey`, bare.map((r) => r.name).join(', '));
  check(!outsideAt, `${ref}: no way out but the doors`, outsideAt ? `out at u, v, y = ${outsideAt.map((v) => v.toFixed(2)).join(', ')}` : '');

  // ---- light
  const light = createLight(b, kit), e = [0, 0, 0], dark = [];
  for (const r of b.rooms) {
    let x = (r.box.x0 + r.box.x1) / 2, z = (r.box.z0 + r.box.z1) / 2;
    if (!inRing(r.ring, x, z)) { const [p, q, s] = r.ring; x = (p[0] + q[0] + s[0]) / 3; z = (p[1] + q[1] + s[1]) / 3; }
    light.at(r.i, x, r.y + 1, z, 0, 1, 0, e);
    if (e[0] + e[2] < 0.05) dark.push(`${r.name} by day ${(e[0] + e[2]).toFixed(3)}`);
    if (e[1] + e[2] < 0.05) dark.push(`${r.name} at night ${(e[1] + e[2]).toFixed(3)}`);
  }
  check(!dark.length, `${ref}: no room is dark`, dark.slice(0, 4).join(', '));
  const dim = [];
  for (const m of light.rooms) {
    const day = lightness(m, HOURS[0]);
    let least = Infinity, at = 0;
    for (const o of HOURS) { const l = lightness(m, o); if (l < least) { least = l; at = o.h; } }
    if (least < day * LIGHT_AS_DAY || least < LIGHT && !DARK_PLACES[ref]?.test(m.r.name)) dim.push(`${m.r.name} at ${at}: ${least.toFixed(0)}, at one o'clock ${day.toFixed(0)}`);
  }
  check(!dim.length, `${ref}: every room is as light in the evening and at night as by day`, `${dim.length}: ${dim.slice(0, 4).join('; ')}`);

  // ---- how much there is to draw, if every room of the fullest floor and all its furniture were in view
  const perFloor = b.floors.map(() => 0);
  for (const [, n, a] of b.runs) perFloor[b.rooms[a].floor] += n * 2;
  for (let i = 0; i < b.placed.n; i++) { const p = kit.parts.get(b.parts[b.placed.part[i]]); perFloor[b.rooms[b.placed.room[i]].floor] += (p.near.opaque + p.near.glass) * 2; }
  const most = Math.max(...perFloor);
  if (most > MAX_TRIS) console.log(`  note ${ref}: ${most.toLocaleString()} triangles on one floor, all furniture near; look at the numbers of tools/shoot_inside.cjs`);
  console.log(`${failures === before ? 'ok  ' : 'FAIL'} ${ref}  ${b.rooms.length} rooms, ${b.floors.length} floors, ${b.placed.n} pieces, ${(size / 1000).toFixed(0)} kB, ${most.toLocaleString()} triangles a floor at most, ${(performance.now() - t0).toFixed(0)} ms`);
}

console.log(`doors that swing: ${swings.front[0]} front doors, ${swings.front[1]} of them only inwards; ${swings.inner[0]} inside, ${swings.inner[1]} only one way`);

// ---- the doors are the ones the facade drew
const drawn = new Map(fs.readFileSync(path.join(ROOT, 'tools/interiors/facades.json'), 'utf8').split('\n').filter((l) => l.includes('"ref"')).map((l) => { const o = JSON.parse(l.trim().replace(/,$/, '')); return [o.ref, o]; }));
// how wide they are really drawn, and a bank of them in its separate doors (tools/bake_front_doors.mjs): [middle x, middle z, width, foot]
const fronts = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/interiors/front-doors.json'), 'utf8')).doors;
const parts = (ref) => (drawn.get(ref)?.doors ?? []).flatMap((d, n) => {
  const f = fronts[`${ref}#${n}`], half = (f?.w ?? d[4] * 1000) / 2;
  return (f?.groups ?? [[-half, half]]).map(([a, b]) => { const s = ((a + b) / 2 + (f?.shift ?? 0)) / 1000; return [d[0] - d[3] * s, -(d[1] + d[2] * s), (b - a) / 1000, d[5]]; });
});
const NEXT = { 'way/130209089': 'way/130209090' }; // its main doors stand in the outline of the building next door: the library's in the Link
for (const [ref, , doors] of index.buildings) {
  if (only.length && !only.includes(ref)) continue;
  const f = drawn.get(ref), all = [...parts(ref), ...parts(NEXT[ref])];
  if (!check(!!f, `${ref} is in facades.json`) || !f.doors.length) continue;
  // or a pane of glass down to the ground, which the inside turns into a door (the third hall of West Campus)
  const pane = (x, z, w) => f.windows.some((g) => g[4] < 0.05 && Math.hypot((g[0] + g[2]) / 2 - x, (g[1] + g[3]) / 2 + z) < 0.75 && Math.hypot(g[0] - g[2], g[1] - g[3]) > w - 0.05);
  for (const [x, y, z, , w] of doors) check(pane(x, z, w) || all.some((d) => Math.hypot(d[0] - x, d[1] - z) < 0.75 && Math.abs(d[2] - w) < 0.1 && Math.abs(d[3] + Math.min(0, downs.get(ref) ?? 0) - y) < 0.3), `${ref}: its front door is one that is drawn`, `at ${x}, ${z}, ${w} m wide`);
}

console.log(failures ? `${failures} of ${checks} checks FAILED` : `all ${checks} checks passed`);
process.exit(failures ? 1 : 0);
