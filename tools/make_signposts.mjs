// The signposts of the campus (src/furniture/fingerposts.js): where each of the eight stands, where its arms point and how many minutes
// the way takes. Put together in the world of the robot player, with the way finder and the places of the view from above.
//
//   node tools/make_signposts.mjs            40 s, offline; writes src/furniture/fingerposts-data.js (committed)
//   node tools/make_signposts.mjs --check    writes nothing, says what would change
//
// To run after a change of the walking map, of the buildings or of what stands on the sidewalks near a post; tools/test_walk_times.mjs
// says when it is needed.
//
// A post stands on the free spot nearest to where it is wished: room(). An arm points at the farthest of the next AHEAD metres of its
// way that one could walk to in a straight line, so along the walk or over the crossing, never across the traffic: wayOut().
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findWay } from '../src/overview-way.js';
import { metres, minutes } from '../src/walk-times.js';
import { POSTS } from '../src/furniture/fingerposts-data.js';

/** [id, wished x, z, how far away it may stand instead (m), the arms: ids of NAMES, 'stop/...' or 'place/...' (src/passport-places.js)]. */
export const SITES = [
  // 13 m west of the chapel's axis, at the crossing from the stop: the view from the street to the chapel stays free (8 to 14 m: tested)
  ['chapel', 66.05, -24.93, 1, ['way/130209089', 'way/485223499', 'way/277434241', 'stop/kenmore']],                        // library, law tower, stack of books
  ['bu-central', 66.5, 17.5, 9, ['way/1007090937', 'way/130209090', 'way/29513001', 'relation/20512578']],              // chapel, student union, robot workshop, three towers
  ['bu-east', 311, 13.5, 9, ['way/277434241', 'relation/20512578', 'way/29887049', 'way/1007090937']],                  // stack of books, three towers, big house, chapel
  ['blandford', 585, 63, 8, ['way/337210330', 'way/316156067', 'stop/kenmore', 'way/277434241']],                       // hall with the dome, old motor hotel, stack of books
  ['amory', -592, -92.5, 9, ['way/29680728', 'way/29927783', 'way/102384832', 'way/1007090937']],                       // arts building, first dormitories, big hall, chapel
  ['babcock', -1041, -160.5, 9, ['way/102384832', 'way/155291470', 'stop/packards', 'place/track']],                    // big hall, two tall dormitories, running track
  ['packards', -1440, -250, 9, ['place/track', 'way/102384832', 'way/29680728']],                                       // running track, big hall, arts building
  ['kenmore', 1017, 118, 9, ['way/316156067', 'way/337210330', 'way/1007090937']],                                      // old motor hotel, hall with the dome, chapel
];
export const AHEAD = 25;     // m of the way that say where an arm points
const hyp = Math.hypot;
const segment = (x, z, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz, t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L)) : 0; return hyp(ax + dx * t - x, az + dz * t - z); };

/** Can the player walk round a post at (x, z)? */
export function round(w, x, z) { const free = w.collision.forPlayer ?? w.collision; for (let k = 0; k < 16; k++) { const a = (k / 16) * 2 * Math.PI; if (!free.isFree(x + Math.cos(a) * 0.75, z + Math.sin(a) * 0.75, 0.35, 0.3, 1.7)) return false; } return true; }
/** What stands in the way of a post at (x, z)? '' if nothing does. more: metres of what else is there, from tools that know: [[x, z, r, what], ...]. */
export function room(w, x, z, more = []) {
  const { places, surface: S, net, base } = w, near = (list, r, of = (p) => p) => list.some((p) => { const q = of(p); return hyp(q.x - x, q.z - z) < r + (q.r ?? 0); });
  if (w.edge.distance(x, z) < 3) return 'the border';
  if (!base.isFree(x, z, 0.8) || !base.isFree(x, z, 1.75, 2, 3.4)) return 'a wall'; // (its arms are 1.6 m long, overhead)
  if (S.surfaceY(x, z) < -0.005 || S.kerbDist(x, z) < 0.6 || places.roadClear(x, z) < 0.6) return 'the kerb';
  if (places.railSlack(x, z) < 1.2) return 'the track';
  for (const b of net.bikeways ?? []) if (b.kind !== 'connector') for (let i = 0; i + 3 < b.pts.length; i += 2) if (segment(x, z, b.pts[i], b.pts[i + 1], b.pts[i + 2], b.pts[i + 3]) < 1.4) return 'the cycle track';
  for (const c of net.crossings) { // with 2 m of room at both its ends
    const L = hyp(c.b[0] - c.a[0], c.b[1] - c.a[1]) || 1, ux = (c.b[0] - c.a[0]) / L, uz = (c.b[1] - c.a[1]) / L;
    if (segment(x, z, c.a[0] - ux * 2, c.a[1] - uz * 2, c.b[0] + ux * 2, c.b[1] + uz * 2) < (c.width ?? 3) / 2 + 0.5) return 'a crossing';
  }
  for (const r of [...S.ramps, ...S.aprons]) if (hyp(r.x - x, r.z - z) < 9) { // in its own frame: along the kerb, and into the walk
    const a = Math.abs((x - r.x) * r.nz - (z - r.z) * r.nx), b = (x - r.x) * r.nx + (z - r.z) * r.nz; if (a < r.half + (r.flare ?? 0) + 0.5 && Math.abs(b) < (r.depth ?? 2) + 1.2) return 'a ramp';
  }
  for (const e of net.walk.edges) { const a = net.walk.nodes[e.a], b = net.walk.nodes[e.b]; if (segment(x, z, a.x, a.z, b.x, b.z) < 1) return 'a walking line'; }
  if (near(w.trees.trees, 1.3, (t) => ({ x: t.x, z: t.z, r: Math.max(0.6, t.w / 2) }))) return 'a tree, its pit and its leaves';
  for (let i = 0; i < w.lamps.length; i += 4) if (hyp(w.lamps[i] - x, w.lamps[i + 1] - z) < 1.5) return 'a lamp';
  if (near([...w.hardware.poles, ...w.hardware.posts], 1.5)) return 'a signal';
  const own = w.items.filter((it) => it.t !== 'fingerpost');
  if (near(own, 1.5) || near(own.filter((it) => it.t === 'campusmap'), 3.2)) return 'something of the street';
  if (near(w.bikes, 4.4)) return 'a bike'; // (E there is for the bike)
  if (near(base.flights ?? [], 3, (f) => ({ x: f.x + f.nx * f.foot, z: f.z + f.nz * f.foot, r: f.w / 2 }))) return 'the steps of a door';
  if (near(w.ground.cover?.openings ?? [], 1.2)) return 'a door or a window';
  if (near(net.places.filter((p) => p.kind === 'bus-stop'), 4)) return 'a bus stop';
  for (let i = 0; i + 6 < w.spots.length; i += 7) if (hyp(w.spots[i] - x, w.spots[i + 1] - z) < 0.9) return 'a place of somebody';
  if (hyp(w.base.spawn.x - x, w.base.spawn.z - z) < 5) return 'the start';
  for (const [a, b, r, what] of more) if (hyp(a - x, b - z) < r) return what;
  if (!places.clearNodes(x, z, 40).length) return 'no way to it';
  if (!round(w, x, z)) return 'no way round it';
  return '';
}

/** Which way does one set out from (x, z) along `way`? { h: turn about y that brings +x there, far: m to the point aimed at }. */
export function wayOut(w, x, z, way) {
  const { places, net } = w, over = net.crossings.filter((c) => hyp((c.a[0] + c.b[0]) / 2 - x, (c.a[1] + c.b[1]) / 2 - z) < AHEAD + 40);
  const onCrossing = (a, b) => over.some((c) => segment(a, b, ...c.a, ...c.b) < (c.width ?? 3) / 2 + 0.6);
  const open = (a, b) => { const n = Math.ceil(hyp(a - x, b - z) / 0.4); for (let i = 1; i <= n; i++) { const px = x + ((a - x) * i) / n, pz = z + ((b - z) * i) / n; if (!w.base.isFree(px, pz, 0.15) || ((places.roadClear(px, pz) < 0 || places.railSlack(px, pz) < 0) && !onCrossing(px, pz))) return false; } return true; };
  let best = null, gone = 0;
  for (let i = 1; i < way.length && gone < AHEAD; i++) {
    const [ax, az] = way[i - 1], [bx, bz] = way[i], L = hyp(bx - ax, bz - az);
    for (let s = Math.min(1, L); L > 0 && s <= L + 1e-6 && gone + s <= AHEAD + 1; s += Math.min(1, Math.max(0.05, L - s) || 1)) { const px = ax + ((bx - ax) * s) / L, pz = az + ((bz - az) * s) / L; if (open(px, pz)) best = [px, pz]; if (s >= L) break; }
    gone += L;
  }
  return best && { h: Math.atan2(-(best[1] - z), best[0] - x), far: hyp(best[0] - x, best[1] - z), x: best[0], z: best[1] };
}

/** The view from above's own places in that world: what a click there leads to. Bare of errands and events. */
export async function placesOf(w) {
  const { createOverviewPlaces } = await import('../src/overview-places.js'), { createPassport } = await import('../src/passport.js');
  const index = JSON.parse(fs.readFileSync(new URL('../public/interiors/index.json', import.meta.url), 'utf8')), doors = [];
  for (const [ref, , list] of index.buildings) for (const [x, y, z, yaw, wd, h, run, port] of list) doors.push({ ref, x, y, z, yaw, w: wd, h, run, port });
  w.ctx.passport ??= createPassport({ clock: w.ctx.clock, events: [], storage: null });
  const P = createOverviewPlaces({ ctx: w.ctx, systems: { people: w.people, interiors: { doors } }, passport: w.ctx.passport }), marks = new Map(P.marks().map((m) => [m.id, m]));
  /** The name on the board: what the place is called there, without "The". */
  const nameOf = (id) => { const m = marks.get(id); return m && (m.kind === 'place' ? m.place.name : m.name).replace(/^The /, '').toUpperCase(); };
  return { P, marks, doors, nameOf, goal: (id) => marks.has(id) && P.goal(marks.get(id)) };
}
/** Doors of the insides, and what goes on on the campus. */
export async function taken(w, doors) {
  const { EVENTS } = await import('../src/happenings/all.js'), { ERRANDS } = await import('../src/errands/all.js'), { keepOf } = await import('../src/happenings/index.js'), { PLACES } = await import('../src/passport-places.js'), out = [];
  for (const d of doors) out.push([d.x, d.z, 3.5 + d.run, 'a door']);
  for (const e of EVENTS) for (const [x, z, r] of keepOf(e)) out.push([x, z, r + 0.6, 'what goes on there']);
  for (const e of ERRANDS) for (const p of e.places ?? []) out.push([p.x, p.z, 1.6, 'an errand']);
  for (const p of PLACES) if (!p.inside) out.push([p.x, p.z, 1.6, 'a place of the passport']);
  return out;
}
/** One arm as it is now: [name, minutes, turn, id], and the way it was worked out from. */
export function armOf(w, O, x, z, id) {
  const g = O.goal(id), way = g && findWay(w.net, w.places, x, z, g.x, g.z), out = way && wayOut(w, x, z, way); if (!out) return null;
  const m = metres(way); return { name: O.nameOf(id), m, min: minutes(m), h: Math.round(out.h * 100) / 100, far: out.far, way };
}

async function main() {
  const old = POSTS.splice(0); // the world without them: each is put up anew
  const { loadWorld } = await import('./robot/world.mjs'), w = await loadWorld(), O = await placesOf(w), more = await taken(w, O.doors), posts = [];
  for (const [id, wx, wz, reach, to] of SITES) {
    let at = null; const no = {};
    for (let r = 0; r <= reach && !at; r += 0.25) { const n = r ? Math.ceil(r * 12) : 1; for (let k = 0; k < n && !at; k++) { const a = (k / n) * 2 * Math.PI, x = Math.round((wx + Math.cos(a) * r) * 100) / 100, z = Math.round((wz + Math.sin(a) * r) * 100) / 100, why = room(w, x, z, more); if (why) no[why] = (no[why] ?? 0) + 1; else at = { x, z, r }; } }
    if (!at) { console.log(`${id}: no room within ${reach} m of ${wx}, ${wz}: ${JSON.stringify(no)}`); process.exitCode = 1; continue; }
    const arms = to.map((t) => { const a = armOf(w, O, at.x, at.z, t); if (!a) { console.log(`${id}: no way to ${t}`); process.exitCode = 1; } return a && { ...a, t }; }).filter(Boolean).sort((a, b) => b.m - a.m); // the nearest on top
    posts.push({ id, x: at.x, z: at.z, arms });
    console.log(`${id}  ${at.x}, ${at.z}  (${at.r.toFixed(1)} m from the wish)\n${arms.map((a) => `    ${a.name.padEnd(24)} ${String(a.min).padStart(2)} min  ${a.m.toFixed(0).padStart(5)} m  bearing ${((450 - (a.h * 180) / Math.PI) % 360).toFixed(0).padStart(3)}, aims ${a.far.toFixed(0)} m ahead`).join('\n')}`);
  }
  const text = `// Written by tools/make_signposts.mjs: where the signposts stand (src/furniture/fingerposts.js). An arm, from the lowest up: the name on it,
// minutes on foot (80 m a minute), its turn about y (+x brought to where one sets out), and what it leads to.
export const POSTS = [
${posts.map((p) => `  { id: '${p.id}', x: ${p.x}, z: ${p.z}, arms: [${p.arms.map((a) => `[${JSON.stringify(a.name)}, ${a.min}, ${a.h}, '${a.t}']`).join(', ')}] },`).join('\n')}
];
`;
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../src/furniture/fingerposts-data.js'), same = fs.readFileSync(file, 'utf8') === text;
  if (process.argv.includes('--check')) { console.log(same ? 'as it is' : `would change (${old.length} posts now)`); if (!same) process.exitCode = 1; } else if (!process.exitCode) fs.writeFileSync(file, text);
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { await main(); process.exit(process.exitCode ?? 0); }
