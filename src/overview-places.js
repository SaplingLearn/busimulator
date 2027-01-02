// What can be clicked in the view from above (src/overview.js), what a click tells, and where one stands who goes there.
// Everything is read off what the game already has: the walls of the collision, the stops, the passport's places, the events and
// errands, the bike docks, the doors of the insides. No page and no picture here: tools/test_overview.mjs runs it under node.
//
//   const P = createOverviewPlaces({ ctx, systems, passport, events, errands })     when the view is opened for the first time
//   P.marks(hours, day) -> [{ id, kind, name, x, y, z, rank, upTo, dot, ... }]      what carries a sign now, the most important first
//   P.pick(ox, oy, oz, dx, dy, dz) -> a building, or null                           the first one that a ray meets
//   P.card(item) -> { kind, name, lines }       P.goal(item) -> { x, y, z, yaw } or null      P.go(goal) -> what to say about it
//
// Names are only those the game uses anyway (the stops, the passport, what people say in the errands): NAMES below. A building
// without one is called what it is. No real names of houses, shops or clubs, although the map data has them.
import { toWorld } from './frame.js';
import { STOPS, KENMORE_LNGLAT } from './transit-data.js';
import { PLACES as STARTS } from './menu.js';
import { edge } from './world-edge.js';
import { footing } from './land.js';
import { KIND } from './obstacles.js';
import { keepOf } from './happenings/index.js';
import { raisedRoad } from './overview-way.js';

/** Buildings with a name in the game: [name, importance: 0 from everywhere, 1 from the middle on, 2 only from near]. */
export const NAMES = {
  'way/1007090937': ['The chapel', 0], 'way/130209089': ['The library', 0], 'way/485223499': ['The law tower', 0], 'way/130209090': ['The student union', 0],
  'relation/20512578': ['The three towers', 0], 'way/277434241': ['The stack of books', 0], 'way/102384832': ['The big hall', 0], 'way/155291470': ['The two tall dormitories', 0],
  'way/825285416': ['The theatre', 1], 'way/29680728': ['The arts building', 1], 'way/29939094': ['The general studies building', 1], 'way/697017104': ['The life science building', 1],
  'way/337210330': ['The hall with the dome', 1], 'way/29887049': ['The big house', 1], 'way/316156067': ['The old motor hotel', 1], 'way/212129920': ['The old ticket house', 1],
  'way/29513001': ['The robot workshop', 1], 'way/29786804': ['The boathouse', 1], 'way/1007090939': ['Arts and sciences', 1], 'way/1007090933': ['Theology', 2], 'way/29927783': ['The first dormitories', 2],
};
const REACH = [Infinity, 480, 300];      // m from the camera's aim up to which each of the three carries its name
const NEAR_STAMP = 450, NEAR_BIKES = 380; // m: rings of the passport, bike stations
const BODY = 0.42, TALL = 1.75;           // m of room that whoever is put somewhere has round him
const STEP = 0.25;                        // m: the highest step on foot (STEP_UP in src/player.js)
const LOW = 2.5;                          // m: what is lower is no building one points at
const STATION = 14;                       // m between two docks of one bike station
const hyp = (x, z) => Math.sqrt(x * x + z * z);
const clockOf = (h) => { const m = Math.round(h * 60) % 1440; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };
/** Until when something that is open now goes on: '14:30', or '' if it never ends. */
export function until(ev, hours, day) { for (let q = Math.floor(hours * 4) + 1, end = q + 96; q < end; q++) if (!ev.open((q / 4) % 24, (day + Math.floor(q / 96)) % 7)) return clockOf(q / 4); return ''; }
const inRing = (r, x, z) => { let odd = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) odd = !odd; return odd; };
const areaOf = (r) => { let a = 0; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) a += r[j] * r[i + 1] - r[i] * r[j + 1]; return Math.abs(a / 2); };

export function createOverviewPlaces({ ctx, systems, passport = null, events = [], errands = [] }) {
  const { collision, player } = ctx, free = collision.forPlayer ?? collision, places = systems.people.places, raised = raisedRoad(ctx.roadnet, places);

  // ---- the buildings: the walls that the collision has, by house -----------------------------------------------------------
  const houses = [], byRef = new Map();
  for (const s of collision.solids) {
    if (!s.osm || (s.kind !== 'volume' && s.kind !== 'footprint') || s.open || !s.rings.length) continue;
    let b = byRef.get(s.osm);
    if (!b) { b = { id: s.osm, kind: 'building', parts: [], x: 0, z: 0, top: 0, area: 0, plain: !!s.plain, minX: Infinity, minZ: Infinity, maxX: -Infinity, maxZ: -Infinity }; byRef.set(s.osm, b); }
    const rings = s.whole ?? s.rings, r = rings[0], a = areaOf(r); let x = 0, z = 0;
    for (let i = 0; i < r.length; i += 2) { x += r[i]; z += r[i + 1]; b.minX = Math.min(b.minX, r[i]); b.maxX = Math.max(b.maxX, r[i]); b.minZ = Math.min(b.minZ, r[i + 1]); b.maxZ = Math.max(b.maxZ, r[i + 1]); }
    b.parts.push({ ring: r, base: s.base, top: s.top }); b.x += (x / (r.length / 2)) * a; b.z += (z / (r.length / 2)) * a; b.area += a; b.top = Math.max(b.top, s.top);
  }
  for (const b of byRef.values()) {
    b.x /= b.area || 1; b.z /= b.area || 1; b.ground = 0;
    for (const p of b.parts) if (p.base < 0.6) b.ground += areaOf(p.ring);
    if (b.top < LOW || !(edge.inside(b.x, b.z) || b.parts.some((p) => edge.inside(p.ring[0], p.ring[1])))) continue; // (the border runs along the backs of some)
    const n = NAMES[b.id];
    b.name = n ? n[0] : b.top > 35 ? 'A tall building' : b.plain && b.ground < 420 ? 'A town house' : 'A building';
    b.known = !!n; b.rank = n ? 40 + n[1] * 20 : 99; b.upTo = n ? REACH[n[1]] : 0; b.y = b.top + 2;
    houses.push(b);
  }
  const doors = new Map(); for (const d of systems.interiors?.doors ?? []) { if (!doors.has(d.ref)) doors.set(d.ref, []); doors.get(d.ref).push(d); }

  const S = { t: Infinity };
  /** Where a ray meets one upright piece: its roof, or the first of its walls. */
  function meets(p, ox, oy, oz, dx, dy, dz) {
    if (dy > -1e-6) return Infinity;
    const t0 = Math.max(0, (p.top - oy) / dy), t1 = (p.base - oy) / dy, r = p.ring; if (t1 <= t0) return Infinity;
    if (inRing(r, ox + dx * t0, oz + dz * t0)) return t0;
    let best = Infinity;
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const ex = r[i] - r[j], ez = r[i + 1] - r[j + 1], d = dx * ez - dz * ex; if (Math.abs(d) < 1e-9) continue;
      const qx = r[j] - ox, qz = r[j + 1] - oz, t = (qx * ez - qz * ex) / d, u = (qx * dz - qz * dx) / d;
      if (u >= 0 && u <= 1 && t >= t0 && t <= t1 && t < best) best = t;
    }
    return best;
  }
  function pick(ox, oy, oz, dx, dy, dz) {
    S.t = Infinity; let found = null; if (dy > -1e-6) return null;
    for (let i = 0; i < houses.length; i++) {
      const b = houses[i], ta = Math.max(0, (b.top - oy) / dy), tb = -oy / dy; // where the ray runs lower than its roof: does that stretch come near it at all?
      if (Math.max(ox + dx * ta, ox + dx * tb) < b.minX || Math.min(ox + dx * ta, ox + dx * tb) > b.maxX || Math.max(oz + dz * ta, oz + dz * tb) < b.minZ || Math.min(oz + dz * ta, oz + dz * tb) > b.maxZ) continue;
      for (let k = 0; k < b.parts.length; k++) { const t = meets(b.parts[k], ox, oy, oz, dx, dy, dz); if (t < S.t) { S.t = t; found = b; } }
    }
    return found;
  }

  // ---- what carries a sign ---------------------------------------------------------------------------------------------------
  const fixed = [], ground = (x, z) => places.groundY(x, z);
  const STOP = [{ id: 'kenmore', name: 'Kenmore', lnglat: KENMORE_LNGLAT }, ...STOPS.map((s) => ({ id: s.id, name: s.sign, lnglat: s.lnglat }))]; // from the east
  for (const s of STOP) { const [x, z] = toWorld(...s.lnglat); fixed.push({ id: `stop/${s.id}`, kind: 'stop', stop: s.id, name: s.name, x, y: 3, z, rank: 10, upTo: Infinity }); }
  for (const b of houses) if (b.known) fixed.push(b);
  const stamps = (passport?.places ?? []).map((p) => ({ id: `place/${p.id}`, kind: 'place', place: p, name: '', x: p.x, y: ground(p.x, p.z) + 2, z: p.z, rank: 70, upTo: NEAR_STAMP, dot: true, have: false }));
  const stations = [];
  for (const it of systems.streetFurniture?.items ?? []) {
    if (it.t !== 'dock' || !edge.inside(it.x, it.z)) continue;
    const s = stations.find((q) => q.docks.some((d) => hyp(d.x - it.x, d.z - it.z) < STATION));
    if (s) s.docks.push(it); else stations.push({ kind: 'bikes', docks: [it], name: 'Bike station', rank: 80, upTo: NEAR_BIKES, dot: true });
  }
  stations.forEach((s, i) => { s.id = `bikes/${i}`; s.x = s.docks.reduce((a, d) => a + d.x, 0) / s.docks.length; s.z = s.docks.reduce((a, d) => a + d.z, 0) / s.docks.length; s.y = ground(s.x, s.z) + 1.5; });
  const goings = events.filter((e) => e.title).map((e) => ({ id: `event/${e.id}`, kind: 'event', event: e, name: e.title, x: e.at.x, y: ground(e.at.x, e.at.z) + 2.5, z: e.at.z, rank: 20, upTo: Infinity }));
  const giver = (e) => e.places.find((p) => p.id === 'giver');
  const jobs = errands.map((e) => { const g = giver(e); return { id: `errand/${e.id}`, kind: 'errand', errand: e, name: 'An errand', x: g.x, y: ground(g.x, g.z) + 2.5, z: g.z, rank: 45, upTo: Infinity }; });
  const next = { id: 'next', kind: 'next', name: 'Your errand', x: 0, y: 2.5, z: 0, rank: 5, upTo: Infinity };
  const under = () => (systems.errands?.state ? errands.find((e) => e.id === systems.errands.state.id) ?? null : null);

  function marks(hours = ctx.clock.hours, day = ctx.clock.day ?? 0) {
    const l = [...fixed], now = under(), aim = now && systems.errands.target;
    if (aim) { next.x = aim.x; next.z = aim.z; next.y = ground(aim.x, aim.z) + 2.5; next.errand = now; l.push(next); }
    for (const g of goings) if (g.event.open(hours, day)) l.push(g);
    if (!now) for (const j of jobs) { const h = j.errand.hours; if (!systems.errands?.isDone(j.errand.id) && (!h || (hours >= h[0] && hours < h[1]))) l.push(j); }
    for (const s of stamps) { const have = !!passport.has('place', s.place.id); if (have !== s.have || !s.name) { s.have = have; s.name = have ? s.place.name : 'A stamp you do not have yet'; } l.push(s); }
    l.push(...stations);
    return l.sort((a, b) => a.rank - b.rank);
  }

  // ---- what a click tells ------------------------------------------------------------------------------------------------------
  const near = (b, x, z, r) => x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r;
  /** The nearest thing with a name, for what has none. */
  function beside(b) { let best = null, d = 260; for (const q of fixed) { if (q === b) continue; const e = hyp(q.x - b.x, q.z - b.z); if (e < d) { d = e; best = q; } } return best ? `Near ${best.kind === 'stop' ? `the stop ${best.name}` : best.name.replace(/^The /, 'the ')}.` : ''; }
  function card(it) {
    const hours = ctx.clock.hours, day = ctx.clock.day ?? 0, lines = [];
    if (it.kind === 'building') {
      lines.push(doors.has(it.id) ? 'You can go in by the front door.' : 'You can only look at it from outside.');
      const on = goings.find((g) => g.event.open(hours, day) && near(it, g.x, g.z, 14)); if (on) lines.push(`Going on beside it: ${on.name}.`);
      if (!it.known) { const w = beside(it); if (w) lines.push(w); }
    } else if (it.kind === 'stop') lines.push(it.stop === 'kenmore' ? 'The end of the walk east. The trams go underground before it.' : 'A stop of the trams on the avenue.');
    else if (it.kind === 'place') { lines.push(it.have ? it.place.note : it.place.hint); if (it.have) lines.push('Its stamp is in your passport.'); } else if (it.kind === 'event') { const t = until(it.event, hours, day); lines.push(t ? `Going on now, until ${t}.` : 'Going on now.'); } else if (it.kind === 'errand') lines.push(it.errand.blurb);
    else if (it.kind === 'next') lines.push('This is where you are wanted next.');
    else if (it.kind === 'bikes') lines.push(`${it.docks.length} docks. Take a bike with E.`);
    return { kind: it.kind, name: it.kind === 'errand' || it.kind === 'next' ? it.errand.title : it.name, lines };
  }

  // ---- where one stands who goes there --------------------------------------------------------------------------------------------
  let keep = [];
  /** Room for the player, on his feet, out of everybody's way, and a way on from there? `from`: near which height; range: only between these. */
  function stand(x, z, from, range) {
    if (edge.distance(x, z) < 1) return null;
    const y = places.groundY(x, z, from); if (range && (y < range[0] || y > range[1])) return null;
    const f = footing(x, y, z);
    if (!free.isFree(x, z, BODY, f, f + TALL)) return null;
    if (raised(x, z, y)) return null; // (the bridge's lanes)
    if (range && range[0] > 0) return [0, 1.57, 3.14, 4.71].some((a) => walks(x, y, z, x + Math.sin(a) * 3, z + Math.cos(a) * 3)) ? y : null; // (on the bridge, on a deck: what lies below does not count)
    if (places.roadClear(x, z) < 0.5 || places.railSlack(x, z) < 0.4) return null;
    if (keep.some((k) => hyp(k[0] - x, k[1] - z) < k[2] + BODY)) return null;
    if (ctx.obstacles?.blocked?.(x, z, BODY + 0.2, KIND.player, y) >= 0) return null;
    return places.clearNodes(x, z, 40).some((n) => walks(x, y, z, places.nX[n], places.nZ[n])) ? y : null;
  }
  /** Does he get from there straight to a point of the walking map, on his own feet? */
  function walks(x, y, z, a, b) {
    const n = Math.ceil(hyp(a - x, b - z) / 0.25);
    for (let i = 1; i <= n; i++) { const px = x + ((a - x) * i) / n, pz = z + ((b - z) * i) / n, g = places.groundY(px, pz, y), f = footing(px, g, pz); if (g - y > STEP || !free.isFree(px, pz, player.radius, f, f + TALL)) return false; y = g; }
    return true;
  }
  const facing = (x, z, tx, tz) => (hyp(tx - x, tz - z) > 0.01 ? Math.atan2(-(tx - x), -(tz - z)) : 0);
  /** The free spot nearest to x, z, at least r0 and at most r1 away, looking at tx, tz. */
  function round(x, z, r0, r1, tx, tz, from, range) {
    for (let r = r0; r <= r1; r += r < 6 ? 0.6 : 1.2) {
      const n = r < 0.1 ? 1 : Math.max(8, Math.ceil(r * 3)), a0 = Math.atan2(player.position.x - x, player.position.z - z);
      for (let k = 0; k < n; k++) { const a = a0 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * ((2 * Math.PI) / n), px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r, y = stand(px, pz, from, range); if (y !== null) return { x: px, y, z: pz, yaw: facing(px, pz, tx, tz) }; }
    }
    return null;
  }
  /** Before a door: straight out of it, past its steps. */
  function before(d) {
    for (const s of [1, -1]) {
      const nx = -Math.sin(d.yaw) * s, nz = -Math.cos(d.yaw) * s;
      if (collision.pointInSolid(d.x + nx * 0.9, d.y + 1, d.z + nz * 0.9)) continue; // (the wrong side)
      for (let out = Math.max(2, d.run + 1.6); out < d.run + 9; out += 0.7) for (const a of [0, 0.8, -0.8, 1.6, -1.6]) { const x = d.x + nx * out - nz * a, z = d.z + nz * out + nx * a, y = stand(x, z, d.y); if (y !== null) return { x, y, z, yaw: facing(x, z, d.x, d.z) }; }
    }
    return null;
  }
  const line = STOP.map((s) => toWorld(...s.lnglat));
  /** Metres to the avenue: to the line through its stops. */
  function toAvenue(x, z) {
    let least = Infinity;
    for (let i = 1; i < line.length; i++) { const [ax, az] = line[i - 1], dx = line[i][0] - ax, dz = line[i][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); least = Math.min(least, hyp(ax + dx * t - x, az + dz * t - z)); }
    return least;
  }
  /** Before a building: its door, else the side that faces a street. */
  function atHouse(b) {
    let best = null, least = Infinity;
    const mine = doors.get(b.id) ?? [], wide = Math.max(...mine.map((d) => d.w)) * 0.7; // of its wide doors the one towards the avenue
    for (const d of [...mine].sort((p, q) => (q.w > wide) - (p.w > wide) || toAvenue(p.x, p.z) - toAvenue(q.x, q.z))) { const g = before(d); if (g) return g; }
    for (const p of b.parts) {
      if (p.base > 2) continue;
      for (let i = 0, j = p.ring.length - 2, r = p.ring; i < r.length; j = i, i += 2) {
        const ex = r[i] - r[j], ez = r[i + 1] - r[j + 1], l = hyp(ex, ez); if (l < 2) continue;
        for (let n = Math.ceil(l / 5), k = 0; k < n; k++) for (const s of [1, -1]) for (const out of [2.2, 4]) {
          const mx = r[j] + (ex * (k + 0.5)) / n, mz = r[j + 1] + (ez * (k + 0.5)) / n, x = mx + ((ez / l) * s) * out, z = mz - ((ex / l) * s) * out; if (inRing(r, x, z)) continue;
          const street = places.roadClear(x, z); if (street + out * 0.2 >= least) continue;
          const y = stand(x, z); if (y !== null) { least = street + out * 0.2; best = { x, y, z, yaw: facing(x, z, mx, mz) }; }
        }
      }
    }
    return best ?? round(b.x, b.z, Math.min(b.maxX - b.minX, b.maxZ - b.minZ) / 2, Math.hypot(b.maxX - b.minX, b.maxZ - b.minZ) / 2 + 30, b.x, b.z);
  }
  function goal(it) {
    keep = goings.filter((g) => g.event.open(ctx.clock.hours, ctx.clock.day ?? 0)).flatMap((g) => (g.keep ??= keepOf(g.event)));
    if (it.kind === 'building') return atHouse(it);
    if (it.kind === 'stop') { // as the start menu does it
      const p = STARTS[it.stop]; if (!p) return { x: collision.spawn.x, y: ground(collision.spawn.x, collision.spawn.z), z: collision.spawn.z, yaw: collision.spawn.yaw };
      const [x, z] = toWorld(p[0], p[1]), yaw = (p[2] * Math.PI) / 180, g = round(x, z, 0, 12, x, z); return g && { ...g, yaw };
    }
    if (it.kind === 'place') {
      const p = it.place, mid = p.y ? (p.y[0] + p.y[1]) / 2 : undefined, look = p.look ?? null;
      const g = round(p.x, p.z, p.inside ? 1.8 : 0, p.inside ? 14 : Math.max(p.r, 8) + 6, look ? look[0] : p.x, look ? look[2] : p.z, mid, p.y); // (a thing that stands there is looked at)
      return g;
    }
    if (it.kind === 'event') return round(it.x, it.z, Math.max(1, it.event.at.r), it.event.at.r + 16, it.x, it.z);
    if (it.kind === 'errand') { const g = giver(it.errand), t = g.talk ?? g; return round(t.x, t.z, 0.6, 14, g.x, g.z); }
    if (it.kind === 'bikes') return round(it.x, it.z, 1.4, 14, it.x, it.z);
    return round(it.x, it.z, 1, 16, it.x, it.z);
  }

  /** Who and what goes along, in words; '' if there is nothing to say. */
  function company() {
    const e = under(), l = []; if (player.car) l.push('The car stays here.'); else if (player.rideState === 6) l.push('The boat goes back by itself.'); else if (player.rideState) l.push('The bike stays here.');
    if (e && systems.errands.with) l.push(`${e.along.name} comes along.`); else if (e && systems.errands.carrying) l.push('What you carry comes along.');
    return l.join(' ');
  }
  /** Puts the player there: on foot, out of the building he was in, and whoever goes with him beside him. */
  function go(g) {
    const said = company().replace('stays here', 'stays where it was');
    player.release?.(); player.leaveBike?.(); systems.interiors?.leave?.();
    player.place(g.x, g.y, g.z, g.yaw); ctx.focus.copy(player.position);
    const who = systems.errands?.with; if (who) systems.errands.followers[who].join(player.position, g.yaw);
    return said;
  }

  return { houses, stamps, stations, goings, jobs, marks, pick, card, goal, go, company, stand };
}
