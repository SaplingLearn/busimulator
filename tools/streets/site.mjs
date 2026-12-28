// S, the street as the bake knows it (docs/streets/KIT.md lists every call). It asks the game's own
// placing code, so a bolt lands on the very post the game draws. Everything is made when first asked
// for: a part that only wants kerbs does not wait for the people's benches.
import { landSlope, landY } from '../../src/land.js';
import { soilY } from '../../src/raised-beds.js';
import { onBank } from '../../src/streets/bank.js';
import { onHojo } from '../../src/hojo-grounds.js';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { toWorld, fromWorld } from '../../src/frame.js';
import { applyStreetRecords, RECORDS_PATH } from '../../src/street-records.js';
import { COVER_PATH, isStub, withCover } from '../../src/cover.js';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const readJson = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));

/** Classes whose carriageway lies below a kerb (docs/streets/code_heights.md section 5). */
const NO_KERB = new Set(['service', 'motorway', 'motorway_link']);
const MAIN = new Set(['primary', 'secondary', 'tertiary', 'primary_link', 'secondary_link', 'tertiary_link']);
const SIDEWALK = new Set([...MAIN, 'unclassified', 'residential', 'living_street', 'road', 'busway']);
/** Where the ground is DRAWN until src/surface.js exists: pieces in the paving lie on the paint... */
const DRAWN_Y = 0.08;
/** ... and everything the game stands on the ground stands at 0. */
const STAND_Y = 0;

// ---- small index structures ------------------------------------------------------------------------
class Grid {
  constructor(cell) { this.cell = cell; this.map = new Map(); }
  add(x0, z0, x1, z1, item) {
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
      const k = i * 100003 + j, l = this.map.get(k);
      if (l) l.push(item); else this.map.set(k, [item]);
    }
  }
  get(x, z) { return this.map.get(Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell)) ?? NONE; }
}
const NONE = [];
class Segs extends Grid {
  constructor(cell = 16) { super(cell); }
  line(pts, r, tag) {
    for (let i = 0; i + 3 < pts.length; i += 2) {
      const a = pts[i], b = pts[i + 1], c = pts[i + 2], d = pts[i + 3];
      this.add(Math.min(a, c) - r, Math.min(b, d) - r, Math.max(a, c) + r, Math.max(b, d) + r, { a, b, c, d, r, tag, i: i / 2 });
    }
    return this;
  }
  /** the first segment that covers (x, z), for which test(tag, i) holds */
  hit(x, z, test = null, pad = 0) {
    for (const s of this.get(x, z)) { const r = s.r + pad; if (segD2(x, z, s) < r * r && (!test || test(s.tag, s.i))) return s; }
    return null;
  }
}
function segD2(x, z, s) {
  const dx = s.c - s.a, dz = s.d - s.b, L = dx * dx + dz * dz;
  let t = L > 0 ? ((x - s.a) * dx + (z - s.b) * dz) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  return (s.a + dx * t - x) ** 2 + (s.b + dz * t - z) ** 2;
}
class Polys extends Grid {
  constructor(cell = 40) { super(cell); }
  poly(rings, tag) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const r of rings) for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
    this.add(x0, z0, x1, z1, { rings, tag });
    return this;
  }
  hit(x, z) { for (const p of this.get(x, z)) if (inside(p.rings, x, z)) return p; return null; }
}
function inside(rings, x, z) {
  let c = false;
  for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
  return c;
}
/** A number in [0, 1) from any keys: words and numbers (rounded to a millimetre). */
export function rand(...keys) {
  let h = 0x811c9dc5;
  const eat = (v) => { h = Math.imul(h ^ v, 0x01000193); h ^= h >>> 15; };
  for (const k of keys) if (typeof k === 'number') { const v = Math.round(k * 1000); eat(v & 0xffff); eat((v >>> 16) & 0xffff); } else { const t = String(k); for (let i = 0; i < t.length; i++) eat(t.charCodeAt(i)); eat(255); }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** The turn h that points an item's +z along (nx, nz). */
export const facing = (nx, nz) => Math.atan2(nx, nz);

const lazy = (o, name, make) => Object.defineProperty(o, name, { configurable: true, enumerable: true, get() { const v = make(); Object.defineProperty(o, name, { value: v, enumerable: true }); return v; } });

// ---- S --------------------------------------------------------------------------------------------------
/** cover: false for the bake that makes it (tools/bake_cover.mjs). */
export async function createSite({ cover = true } = {}) {
  const S = { rand, facing, toWorld, fromWorld };
  // the map with the recorded trees, lamps, hydrants and signs, exactly as loadGround() hands it to the game
  const plain = applyStreetRecords(readJson('public/data/ground.json'), readJson(`public/${RECORDS_PATH}`)), ground = cover ? withCover(plain, readJson(`public/${COVER_PATH}`)) : plain;
  S.ground = ground; S.bounds = ground.bounds;
  // the ways that stand above the ground, as src/main.js marks them: nothing is laid on the street in their place
  const [{ createDecks, markDecks }, { deckLamps }] = await Promise.all([import('../../src/streets/decks.js'), import('../../src/streets/deck-lamps.js')]);
  const decks = markDecks(ground) ? S.decks = onBank(createDecks(ground)) : null;
  const [{ buildRoadnet }, { buildTransitLayout }] = await Promise.all([import('../../src/roadnet.js'), import('../../src/transit-data.js')]);
  const net = S.net = buildRoadnet(readJson('public/data/roadnet.json'));
  const layout = S.transit = buildTransitLayout(ground);
  const footprints = readJson('public/data/building-footprints.json').map((f) => ({ osm: f.osm, rings: f.rings.map((r) => r.flatMap(([a, b]) => toWorld(a, b))) }));

  /** OSM ids of the plain background houses (tools/closeup/backdrop.py): a hedge at most, and nothing at
   *  the foot of their walls (S.walls leaves them out), so that the close tier stays within its limit. */
  S.backdrop = new Set(readJson('public/data/building-models.json').campuses[0].buildings.filter((b) => b.backdrop).map((b) => b.osm));

  // ---- the height: crew core's src/surface.js as soon as it exists
  // (built when first asked for: it wants the collision world). Its kerbs, ramps and aprons are used at once;
  // its heights only when the game draws them too, that is when src/ground.js reads src/surface.js
  const surfaceFile = path.join(ROOT, 'src/surface.js'), has = fs.existsSync(surfaceFile), surface = has ? await import(pathToFileURL(surfaceFile)) : null;
  S.lowered = has && /from '\.\/surface(-levels)?\.js'/.test(fs.readFileSync(path.join(ROOT, 'src/ground.js'), 'utf8'));
  lazy(S, 'core', () => (surface ? surface.createSurface({ ground, net, layout, collision: S.collision }) : null));
  const over = (f) => (decks ? (x, z) => decks.standY(x, z, f(x, z)) + soilY(x, z) : f); // on a bridge: its deck; in a raised bed: its soil
  S.y = over(S.lowered ? (x, z) => S.core.surfaceY(x, z) : () => DRAWN_Y);
  S.foot = over(S.lowered ? (x, z) => S.core.surfaceY(x, z) : () => STAND_Y);
  /** The same over the ground's level there: 0 on the sidewalk's level, also where the ground lies lower than the avenue (src/land.js). */
  S.lie = (x, z) => { const y = S.y(x, z) - landY(x, z); return Math.abs(y) < 1e-6 ? 0 : y; };
  /** The uphill gradient of the paving, [per m of x, per m of z], or null where it is level. */
  const slope = {}, fall = {}; S.slope = (x, z) => { if (!S.lowered) return null; S.core.slopeAt(x, z, slope); landSlope(x, z, fall); slope.nx += fall.a; slope.nz += fall.b; return slope.nx || slope.nz ? [slope.nx, slope.nz] : null; };
  /** Kerb ramps and driveway aprons of src/surface.js: { x, z (middle of the kerb), h, nx, nz, half, flare, depth ... }. */
  for (const k of ['ramps', 'aprons']) lazy(S, k, () => (S.core?.[k] ?? []).map((r) => ({ ...r, h: facing(r.nx, r.nz) })));

  // ---- what lies where -------------------------------------------------------------------------------
  const roads = ground.roads ?? [], paths = ground.paths ?? [], areas = ground.areas ?? {};
  const layerOf = (f) => f.l ?? 0;
  const roadSegs = new Segs(), walkSegs = new Segs(), pathSegs = new Segs(), railSegs = new Segs(), crossSegs = new Segs(), trackSegs = new Segs();
  roads.forEach((r) => {
    if (layerOf(r) < 0) return;
    roadSegs.line(r.pts, r.w / 2, r);
    if (SIDEWALK.has(r.k)) walkSegs.line(r.pts, r.w / 2 + 2.4, r);
  });
  const stub = isStub(ground.cover);
  for (const p of paths) if (layerOf(p) >= 0 && !stub(p)) pathSegs.line(p.pts, p.w / 2, p);
  for (const r of ground.rails ?? []) if (layerOf(r) === 0) railSegs.line(r.pts, (r.w ?? 2.8) / 2, r);
  for (const c of net.crossings) crossSegs.line([...c.a, ...c.b], (c.width ?? 3) / 2, c);
  for (const b of net.bikeways) if (b.kind === 'track') trackSegs.line(b.pts, 0.75, b);
  const buildings = new Polys(); for (const f of footprints) buildings.poly(f.rings, f);
  const flat = {}; for (const k of ['plaza', 'parking', 'pitch', 'grass', 'wood', 'water', 'yard']) { flat[k] = new Polys(80); for (const p of areas[k] ?? []) flat[k].poly(p, k); }
  const seams = new Polys(80); for (const p of ground.cover?.seams ?? []) seams.poly(p, 1); // slivers of lawn between two walks, paved

  /** What is on top at (x, z): 'building' 'crossing' 'carriageway' 'driveway' 'track' (rails) 'cycletrack'
   *  'sidewalk' 'path' 'plaza' 'parking' 'pitch' 'grass' 'wood' 'water' or 'base' (bare paving). */
  S.surface = (x, z) => {
    if (buildings.hit(x, z)) return 'building';
    const road = roadSegs.hit(x, z, (r) => r.k !== 'service') ?? roadSegs.hit(x, z);
    const cross = crossSegs.hit(x, z);
    if (railSegs.hit(x, z)) return cross ? 'crossing' : 'track';
    if (road) return cross ? 'crossing' : road.tag.k === 'service' ? 'driveway' : 'carriageway';
    if (trackSegs.hit(x, z)) return 'cycletrack';
    if (walkSegs.hit(x, z)) return 'sidewalk';
    if (pathSegs.hit(x, z) || seams.hit(x, z)) return 'path';
    for (const k of ['plaza', 'parking', 'pitch', 'water', 'wood', 'grass']) if (flat[k].hit(x, z)) return k;
    return 'base';
  };
  // what lies on the ground no map names, where S.surface says 'base': 'lot', 'court', 'brick', 'gravel', 'wood', 'lawn' (src/cover.js), or null
  const under = Object.entries(ground.cover?.areas ?? {}).reverse().map(([k, list]) => { const p = new Polys(80); for (const q of list) p.poly(q, k); return p; });
  S.cover = (x, z) => { if (flat.yard.hit(x, z)) return 'lawn'; /* round the houses: over what the survey saw */ for (const p of under) { const hit = p.hit(x, z); if (hit) return hit.tag; } return null; };
  /** The road over (x, z): its record in ground.json ({ k, w, pts, l }), or null. */
  S.roadAt = (x, z) => roadSegs.hit(x, z)?.tag ?? null;
  /** The building over (x, z), as an OSM id, or null. */
  S.buildingPoly = (x, z) => buildings.hit(x, z)?.tag ?? null;
  S.buildingAt = (x, z) => buildings.hit(x, z)?.tag.osm ?? null;

  /** 'main' (within 20 m of a main street), 'side', 'path' or 'far': how much to spend. */
  const zoneMain = new Segs(32), zoneSide = new Segs(32), zonePath = new Segs(32);
  for (const r of roads) if (layerOf(r) === 0 && !NO_KERB.has(r.k)) (MAIN.has(r.k) ? zoneMain : zoneSide).line(r.pts, r.w / 2 + (MAIN.has(r.k) ? 12 : 8), r);
  for (const p of paths) zonePath.line(p.pts, p.w / 2 + 4, p);
  S.zone = (x, z) => (zoneMain.hit(x, z) ? 'main' : zoneSide.hit(x, z) ? 'side' : zonePath.hit(x, z) ? 'path' : 'far');
  const [kx, kz] = toWorld(-71.0953, 42.3488);
  /** The most triangles a 25 m cell may hold here. */
  S.cellMax = (x, z) => (Math.hypot(x - kx, z - kz) < 130 ? 8500 : 12000);

  // ---- kerbs ----------------------------------------------------------------------------------------------
  lazy(S, 'kerbs', () => (S.core?.kerbs?.length ? S.core.kerbs.map(adoptKerb) : kerbLines(roads)));
  /** Points every `spacing` m along a kerb line (or any [x, z, ...] line whose right side is the sidewalk):
   *  fn({ x, z, h, nx, nz, s, i, gap, kerb }). gap: in the mouth of a ramp or driveway. The first at `from`; n points towards the sidewalk; h turns an
   *  item's +z that way and its +x along the kerb. */
  S.along = (kerb, spacing, fn, from = spacing / 2) => {
    const p = kerb.pts ?? kerb; let done = 0, next = from, i = 0;
    for (let k = 0; k + 3 < p.length; k += 2) {
      const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], L = Math.hypot(dx, dz);
      if (L < 1e-6) continue;
      const nx = -dz / L, nz = dx / L;
      for (; next <= done + L; next += spacing) { const t = (next - done) / L; fn({ x: p[k] + dx * t, z: p[k + 1] + dz * t, h: facing(nx, nz), nx, nz, s: next, i: i++, gap: !!kerb.gaps?.some(([a, b]) => next > a && next < b), kerb }); }
      done += L;
    }
  };

  /** Points every `every` m along the middle of every traffic lane at street level: fn({ x, z, h, tx, tz, nx, nz,
   *  s, i, lane }). t: the way cars go (an item's +x); n: to the right of it, towards the kerb (its +z). */
  S.inLanes = (every, fn, from = every / 2) => {
    const o = {};
    for (const l of net.lanes) {
      if (l.kind !== 'lane' || l.layer !== 0 || NO_KERB.has(l.cls)) continue;
      for (let s = from, i = 0; s < l.length; s += every, i++) { net.sampleLane(l, s, o); const tx = -Math.sin(o.heading), tz = -Math.cos(o.heading); fn({ x: o.x, z: o.z, tx, tz, nx: -tz, nz: tx, h: facing(-tz, tx), s, i, lane: l }); }
    }
  };
  const parkSegs = new Segs(16), po = {};
  for (const p of net.parking ?? []) { const l = net.lanes[p.lane], pts = []; if (!l) continue; for (let s = p.s0; ; s = Math.min(p.s1, s + 4)) { net.sampleLane(l, s, po); pts.push(po.x + Math.cos(po.heading) * p.offset, po.z - Math.sin(po.heading) * p.offset); if (s >= p.s1) break; } parkSegs.line(pts, p.width / 2, p); }
  /** Is (x, z) in a strip where the game parks cars? What lies there is mostly hidden. */
  S.parked = (x, z, pad = 0) => !!parkSegs.hit(x, z, null, pad);

  /** The things of a list ({ x, z } each, e.g. S.trees, S.crossings) within r of (x, z), in the list's order.
   *  Use it inside loops: going through a whole list for every metre of kerb takes minutes. */
  const nearGrids = new WeakMap();
  S.near = (list, x, z, r) => {
    let g = nearGrids.get(list);
    if (!g) { nearGrids.set(list, (g = new Grid(8))); list.forEach((o, i) => g.add(o.x, o.z, o.x, o.z, [i, o])); }
    const out = [];
    for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) for (const e of g.map.get(i * 100003 + j) ?? NONE) if (Math.hypot(e[1].x - x, e[1].z - z) <= r) out.push(e);
    return out.sort((a, b) => a[0] - b[0]).map((e) => e[1]);
  };

  /** The nearest point of a kerb line at street level within `max` m: { x, z, h, nx, nz (to the sidewalk), d, s,
   *  kerb }, or null. d is negative where (x, z) is on the road side. */
  let kerbSegs = null;
  S.nearestKerb = (x, z, max = 8) => {
    if (!kerbSegs) { kerbSegs = new Segs(8); for (const k of S.kerbs) if (k.layer === 0) { let s = 0; const p = k.pts; for (let i = 0; i + 3 < p.length; i += 2) { const L = Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); if (L > 1e-6) kerbSegs.line([p[i], p[i + 1], p[i + 2], p[i + 3]], 0, { k, s, L }); s += L; } } }
    let best = null, bd = max;
    for (let i = Math.floor((x - max) / 8); i <= Math.floor((x + max) / 8); i++) for (let j = Math.floor((z - max) / 8); j <= Math.floor((z + max) / 8); j++) for (const q of kerbSegs.map.get(i * 100003 + j) ?? NONE) { const d = Math.sqrt(segD2(x, z, q)); if (d < bd) { bd = d; best = q; } }
    if (!best) return null;
    const { k, s, L } = best.tag, tx = (best.c - best.a) / L, tz = (best.d - best.b) / L, t = Math.max(0, Math.min(L, (x - best.a) * tx + (z - best.b) * tz)), kx = best.a + tx * t, kz = best.b + tz * t;
    return { x: kx, z: kz, nx: -tz, nz: tx, h: facing(-tz, tx), d: ((x - kx) * -tz + (z - kz) * tx < 0 ? -1 : 1) * bd, s: s + t, kerb: k };
  };

  // ---- what the game places --------------------------------------------------------------------------------
  /** Lamp posts: { x, z, h, look, spec, kind: 'main' | 'side' | 'path', height, layer }; look and spec: src/lamp-looks.js. h turns +z away
   *  from the road (the arm reaches over the road, along -z). */
  let LAMP_LOOKS, lampPostRadius;
  await (async () => {
    const { placeCityLamps, LAMPS } = await import('../../src/citylights.js');
    ({ LAMP_LOOKS, lampPostRadius } = await import('../../src/lamp-looks.js'));
    const raw = readJson('public/data/building-footprints.json');
    lazy(S, 'lamps', () => (() => {
      const { placed } = placeCityLamps(ground, raw, net, S.lowered ? S.core : null);
      return (decks ? deckLamps(decks, placed, { data: ground }) : placed).filter((L) => L.y === undefined || (L.look !== 'arch' && Math.abs(L.y - S.foot(L.x, L.z)) < 0.1)); // (not those on the arches and the flyovers: no close-up of them)
    })().map((L) => {
      const kind = L.kind === 1 ? 'path' : L.look === 'highway' || L.look === 'river' || LAMPS.street.mainClasses.includes(L.cls) ? 'main' : 'side';
      const spec = LAMP_LOOKS[L.look];
      return { x: L.x, z: L.z, h: facing(-L.dx, -L.dz), kind, look: L.look, spec, scale: 1, layer: L.layer, height: spec.lens.y };
    }));
  })();
  /** The radius of a lamp post at height y (the post the game draws, src/lamp-looks.js). */
  S.lampRadius = (l, y) => lampPostRadius(l.look, y);
  /** Trees: { x, z, h, pit: 'none' | 'kerb' | 'plain', half (of the pit across), trunk (radius at the
   *  ground), trunkH, radius (crown), kind, dbh, kerb (m from the trunk to the kerb line),
   *  where ('avenue' 'side' 'plaza' 'lot' 'lawn' ... 'track') }. h: +z away from the street. S.emptyPits: planting places without a tree { x, z, h, kerb }. */
  const tl = await import('../../src/trees-landscape.js'), plan = () => tl.trees_landscape_plan(ground);
  lazy(S, 'treePlan', plan);
  lazy(S, 'emptyPits', () => S.treePlan.emptyPits.map((p) => ({ x: p.x, z: p.z, h: p.away, kerb: p.kerb })));
  lazy(S, 'trees', () => {
    const p = S.treePlan, pit = Object.keys(tl.TL_PIT);
    return p.trees.map((t, i) => ({ x: t.x, z: t.z, h: t.away, where: t.where, row: !!t.row, pit: pit[t.pit], half: p.pitHalf[i], trunk: t.dbh * 0.8, trunkH: p.trunkH[i], radius: t.w / 2, kind: t.kind, dbh: t.dbh, kerb: t.kerb }));
  });
  const { createSignals } = await import('../../src/signals.js'), { signalLayout, MAST, POST } = await import('../../src/signal-shapes.js');
  /** Signals: poles [{ x, z, h, height, size, heads }] with mast arms, posts [{ x, z, h, height, size }] of the
   *  walk and vehicle signals that stand alone, bikePosts, and the lists heads, pedHeads, bikeHeads of src/signals.js. */
  lazy(S, 'signals', () => {
    const g = createSignals({ roadnet: net, clock: { seconds: 0 } }), L = signalLayout(g), size = POST.r * 2;
    const poles = L.masts.map((m) => ({ x: m.x, z: m.z, h: m.arms[0].h + Math.PI, height: MAST.height, size: MAST.r0 * 2, heads: m.arms.flatMap((a) => a.heads) }));
    const post = (p) => ({ x: p.x, z: p.z, h: p.h, height: p.height, size });
    return { poles, posts: L.posts.filter((p) => p.kind !== 'bike').map(post), bikePosts: L.posts.filter((p) => p.kind === 'bike').map(post), heads: g.heads, pedHeads: g.pedHeads, bikeHeads: g.bikeHeads };
  });
  /** Where people cross: { x, z, h, width, crossing } at every kerb end of every walk crossing; h turns +z
   *  away from the road. S.net.crossings has the crossings themselves. */
  lazy(S, 'crossings', () => net.crossings.filter((c) => c.walk).flatMap((c) => {
    const dx = c.b[0] - c.a[0], dz = c.b[1] - c.a[1], L = Math.hypot(dx, dz) || 1;
    return [{ x: c.a[0], z: c.a[1], h: facing(-dx / L, -dz / L), width: c.width, crossing: c }, { x: c.b[0], z: c.b[1], h: facing(dx / L, dz / L), width: c.width, crossing: c }];
  }));
  /** Bus stops: { x, z, r, heading, far, line }. */
  lazy(S, 'stops', () => net.places.filter((p) => p.kind === 'bus-stop'));
  const { buildCollision, decodeGlbSegments, BAKED_SEGMENTS_PATH } = await import('../../src/collision.js');
  lazy(S, 'collision', () => {
    const c = buildCollision({ models: readJson('public/data/building-models.json'), footprints: readJson('public/data/building-footprints.json'), river: readJson('public/data/river.json'), glbSegments: decodeGlbSegments(fs.readFileSync(path.join(ROOT, 'public', BAKED_SEGMENTS_PATH))).segments });
    c.setBounds(ground.bounds); c.addWalls(layout.walls, 'transit');
    return c;
  });
  const { buildPlaces } = await import('../../src/people-places.js');
  /** Benches, racks, docks, planters of src/people-places.js: S.places.benches, .racks, .docks ... */
  lazy(S, 'places', () => buildPlaces({ net, collision: S.collision, layout, ground, surface: S.lowered ? S.core : null }));
  const sf = await import('../../src/street-furniture-place.js');
  /** Street furniture: { t, x, z, h, v } with t a type of src/furniture (hydrant, compactor, bench ...) or one of pay
   *  cabinet blade bladeLamp sign signpost; +z is the front. */
  lazy(S, 'furniture', () => {
    const l = S.lamps, lamps = new Float32Array(l.length * 4), g = S.signals;
    l.forEach((e, i) => lamps.set([e.x, e.z, e.height, e.kind === 'path' ? 1 : e.kind === 'side' ? 2 : 0], i * 4));
    const poles = [...g.heads.map((h) => ({ x: h.poleX, z: h.poleZ })), ...g.pedHeads, ...g.bikeHeads];
    return sf.placeStreetFurniture({ ground, net, collision: S.collision, surface: S.lowered ? S.core : null, lamps, poles, avoid: sf.streetFurnitureAvoidList(S.places), places: S.places, decks });
  });
  /** Recorded sign posts: { x, z, h, strapped, r, top, plates: [{ kind, w, h, y, z }] } in the item's own frame:
   *  +z is the way the plates look, y the plate's middle, z its face (src/street-signs.js signLayout). strapped:
   *  they hang on a lamp or signal pole of radius r at that height; else on their own 51 mm square tube. */
  const { signLayout, SIGN_POST } = await import('../../src/street-signs.js');
  lazy(S, 'signs', () => S.furniture.filter((f) => f.t === 'signpost').map((f) => {
    const strapped = f.v === 1, lamp = strapped && S.lamps.find((l) => Math.hypot(l.x - f.x, l.z - f.z) < 0.05);
    return { x: f.x, z: f.z, h: f.h, strapped, r: strapped ? (lamp ? S.lampRadius(lamp, 2.6) : 0.1) : SIGN_POST.half, on: strapped ? (lamp ? 'lamp' : 'signal') : 'post', ...signLayout(f.plates, strapped) };
  }));
  /** The size of a piece of furniture the player bumps into: [half width, half depth, height]. */
  S.furnitureSize = (t, it = null) => { const own = sf.FURNITURE_TYPES[t]?.solid; return typeof own === 'function' ? (it ? own(it) : null) : sf.SF_SOLID[t] ?? null; };
  /** Building walls: { ax, az, bx, bz, h, nx, nz, length, osm }, n and +z away from the building; every wall
   *  over 2 m with a sidewalk, path or plaza in front of it. Going along +x keeps the building behind. */
  lazy(S, 'walls', () => {
    const out = [];
    for (const f of footprints) if (!S.backdrop.has(f.osm)) for (const r of f.rings) for (let i = 0; i < r.length; i += 2) {
      const k = (i + 2) % r.length; let ax = r[i], az = r[i + 1], bx = r[k], bz = r[k + 1]; const L = Math.hypot(bx - ax, bz - az);
      if (L < 2) continue;
      let nx = -(bz - az) / L, nz = (bx - ax) / L; const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      if (inside(f.rings, mx + nx * 0.2, mz + nz * 0.2)) { nx = -nx; nz = -nz; [ax, az, bx, bz] = [bx, bz, ax, az]; }
      if (!['sidewalk', 'path', 'plaza', 'base', 'cycletrack'].includes(S.surface(mx + nx * 1, mz + nz * 1))) continue;
      out.push({ ax, az, bx, bz, nx, nz, h: facing(nx, nz), length: L, osm: f.osm, pts: [ax, az, bx, bz] });
    }
    return out;
  });

  // ---- who has which spot ------------------------------------------------------------------------------------
  const claims = [], claimGrid = new Grid(4), byId = new Map();
  const fixed = () => S._fixed ?? (S._fixed = (() => {
    const g = new Grid(4), add = (x, z, r, what) => g.add(x - r, z - r, x + r, z + r, { x, z, r, what });
    for (const l of S.lamps) add(l.x, l.z, l.kind === 'path' ? 0.15 : 0.26, 'lamp');
    for (const t of S.trees) add(t.x, t.z, t.pit === 'none' ? 0.5 : 0.95, 'tree');
    for (const p of [...S.signals.poles, ...S.signals.posts, ...S.signals.bikePosts]) add(p.x, p.z, p.size + 0.1, 'signal');
    for (const f of S.furniture) if (f.t !== 'bladeLamp' && !(f.t === 'signpost' && f.v === 1)) { const s = S.furnitureSize(f.t, f); if (!s || Math.max(s[0], s[1]) < 0.4) add(f.x, f.z, s ? Math.hypot(s[0], s[1]) : 0.1, f.t); else { // a long thing: discs along it
      const r = Math.min(s[0], s[1]), L = Math.max(s[0], s[1]) - r, n = Math.max(1, Math.ceil(L / r)), c = Math.cos(f.h), q = Math.sin(f.h); for (let k = -n; k <= n; k++) { const u = (k / n) * L; if (s[0] > s[1]) add(f.x + c * u, f.z - q * u, r, f.t); else add(f.x + q * u, f.z + c * u, r, f.t); } } }
    for (const p of S.places.planters ?? []) add(p.x, p.z, Math.hypot(p.w ?? 1.4, p.l ?? 3) / 2, 'planter');
    return g;
  })());
  const clash = (grid, x, z, r) => { const c = grid.cell; for (let i = Math.floor((x - r) / c); i <= Math.floor((x + r) / c); i++) for (let j = Math.floor((z - r) / c); j <= Math.floor((z + r) / c); j++) for (const q of grid.map.get(i * 100003 + j) ?? NONE) if (Math.hypot(q.x - x, q.z - z) < q.r + r - 1e-6) return q; return null; };
  /** Is a disc of radius r clear of claims and of what the game stands there? on: the surfaces it must lie on
   *  wholly, e.g. 'sidewalk' or ['carriageway']. over: true to ignore the game's own things; ground: true to ignore claims. */
  S.free = (x, z, r, { on = null, over = false, ground = false } = {}) => {
    if (onHojo(x, z, r)) return false; // (the hotel's raised deck and its ramps are built)
    if (on) { const ok = Array.isArray(on) ? on : [on]; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [0.7 * r, 0.7 * r], [-0.7 * r, 0.7 * r], [0.7 * r, -0.7 * r], [-0.7 * r, -0.7 * r]]) if (!ok.includes(S.surface(x + a, z + b))) return false; }
    return (ground || !clash(claimGrid, x, z, r)) && (over || !clash(fixed(), x, z, r));
  };
  /** Take a disc of ground for part `id`. false when it is not free. `item` is kept for S.claimed(id). */
  S.claim = (id, x, z, r, item = {}, opts = {}) => {
    if (!S.free(x, z, r, opts)) return false;
    const c = { ...item, id, x, z, r };
    claims.push(c); claimGrid.add(x - r, z - r, x + r, z + r, c);
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push(c);
    return true;
  };
  /** The same for a rectangle w (along the item's +x) by d, turned by h: one entry in S.claimed(id), { ...item, x, z, h,
   *  w, d }. opts.on is tested every 15 cm or so, up to `margin` m beyond the edges. */
  S.claimRect = (id, x, z, h, w, d, item = {}, { on = null, over = false, margin = 0 } = {}) => {
    const c = Math.cos(h), s = Math.sin(h), at = (a, b) => [x + a * c + b * s, z - a * s + b * c], W = w + 2 * margin, D = d + 2 * margin;
    if (on) { const ok = Array.isArray(on) ? on : [on], n = Math.max(2, Math.ceil(W / 0.15)), m = Math.max(2, Math.ceil(D / 0.15)); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) if (!ok.includes(S.surface(...at((i / n - 0.5) * W, (j / m - 0.5) * D)))) return false; }
    const short = Math.min(w, d), long = Math.max(w, d), n = Math.max(1, Math.ceil(long / short)), r = Math.hypot(short, long / n) / 2, P = [];
    for (let i = 0; i < n; i++) { const t = ((i + 0.5) / n - 0.5) * long; P.push(w >= d ? at(t, 0) : at(0, t)); }
    if (!P.every(([a, b]) => S.free(a, b, r, { over }))) return false;
    for (const [a, b] of P) { const q = { id, x: a, z: b, r }; claims.push(q); claimGrid.add(a - r, b - r, a + r, b + r, q); }
    if (!byId.has(id)) byId.set(id, []);
    byId.get(id).push({ ...item, id, x, z, h, w, d });
    return true;
  };
  S.claimed = (id) => byId.get(id) ?? [];
  S.claims = claims;
  /** The claim of any part but `notId` that touches this disc, or null. */
  S.claimAt = (x, z, r, notId = null) => { for (let i = Math.floor((x - r) / 4); i <= Math.floor((x + r) / 4); i++) for (let j = Math.floor((z - r) / 4); j <= Math.floor((z + r) / 4); j++) for (const q of claimGrid.map.get(i * 100003 + j) ?? NONE) if (q.id !== notId && Math.hypot(q.x - x, q.z - z) < q.r + r - 1e-3) return q; return null; };
  return S;

  /** A kerb line of src/surface.js in this file's terms: the sidewalk on the right, the same fields. */
  function adoptKerb(k) {
    const r = roads[k.road], L = k.length;
    return { pts: flip(k.pts), cls: k.cls, w: r?.w ?? 0, road: r ?? null, layer: k.layer ?? 0, main: MAIN.has(k.cls), avenue: !!k.main, kind: k.kind, side: k.side, closed: !!k.closed, length: L,
      gaps: (k.gaps ?? []).map(([a, b]) => [L - b, L - a]).reverse(), walk: !r || k.kind === 'reservation' || k.kind === 'path' || !SIDEWALK.has(k.cls) ? 0 : r.ns === 1 || (r.ns === 2 && k.side > 0) || (r.ns === 3 && k.side < 0) ? 0.4 : 2.4 };
  }
}

// ---- the true kerb lines, from the carriageways of ground.json --------------------------------------------
/** Both edges of every kerbed carriageway, cut where they run inside another one and joined at corners.
 *  [{ pts: [x, z, ...], cls, w, road, layer, length, closed, main, walk (m of sidewalk drawn beyond) }], the
 *  sidewalk on the RIGHT of the direction of the points. */
function kerbLines(roads) {
  const list = roads.filter((r) => !NO_KERB.has(r.k) && (r.l ?? 0) >= 0), pieces = [];
  for (const layer of new Set(list.map((r) => r.l ?? 0))) {
    const here = list.filter((r) => (r.l ?? 0) === layer), segs = new Segs(16);
    for (const r of here) segs.line(r.pts, r.w / 2 - 0.03, r);
    for (const r of here) for (const side of [1, -1]) {
      const e = offset(r.pts, (r.w / 2) * side), n = e.length / 2; // +1: right of the way
      const covered = (x, z, i) => !!segs.hit(x, z, (o, j) => o !== r || Math.abs(j - i) > 1);
      let run = null;
      const meta = { cls: r.k, w: r.w, road: r, layer, main: MAIN.has(r.k), walk: !SIDEWALK.has(r.k) ? 0 : r.ns === 1 || (r.ns === 2 && side < 0) || (r.ns === 3 && side > 0) ? 0.4 : 2.4 };
      const end = () => { if (run && run.length > 2) pieces.push({ pts: side > 0 ? run : flip(run), ...meta }); run = null; };
      for (let i = 0; i < n - 1; i++) {
        const ax = e[2 * i], az = e[2 * i + 1], bx = e[2 * i + 2], bz = e[2 * i + 3], L = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.ceil(L / 0.5));
        const at = (t) => [ax + (bx - ax) * t, az + (bz - az) * t];
        let was = covered(ax, az, i), t0 = 0;
        if (was) end(); else if (!run) run = [ax, az];
        for (let k = 1; k <= m; k++) {
          const t = k / m, now = covered(...at(t), i);
          if (now !== was) {
            let lo = t0, hi = t; for (let q = 0; q < 8; q++) { const c = (lo + hi) / 2; if (covered(...at(c), i) === was) lo = c; else hi = c; }
            const p = at((lo + hi) / 2);
            if (now) { run.push(...p); end(); } else run = [...p];
            was = now;
          }
          t0 = t;
        }
        if (run) run.push(bx, bz);
      }
      end();
    }
  }
  // join ends that meet (ways are cut at every junction, and edges meet at corners)
  const JOIN = 0.35, starts = new Grid(2), used = new Set(), out = [];
  pieces.forEach((p, i) => starts.add(p.pts[0] - JOIN, p.pts[1] - JOIN, p.pts[0] + JOIN, p.pts[1] + JOIN, i));
  const len = (p) => { let L = 0; for (let i = 0; i + 3 < p.length; i += 2) L += Math.hypot(p[i + 2] - p[i], p[i + 3] - p[i + 1]); return L; };
  const follow = (i) => {
    const line = { ...pieces[i], pts: [...pieces[i].pts], closed: false }; used.add(i);
    for (;;) {
      const p = line.pts, x = p[p.length - 2], z = p[p.length - 1];
      if (p.length > 6 && Math.hypot(p[0] - x, p[1] - z) < JOIN) { line.closed = true; p.splice(-2, 2, p[0], p[1]); break; }
      let best = -1, bd = JOIN;
      for (const k of starts.get(x, z)) { const q = pieces[k]; if (used.has(k) || q.layer !== line.layer) continue; const d = Math.hypot(q.pts[0] - x, q.pts[1] - z); if (d < bd) { bd = d; best = k; } }
      if (best < 0 || pieces[best].cls !== line.cls || pieces[best].walk !== line.walk) break; // another street: its own line, starting here
      used.add(best); p.push(...pieces[best].pts.slice(2));
    }
    line.length = len(line.pts); line.gaps = []; line.kind = 'street';
    if (line.length > 0.3) out.push(line);
  };
  const hasBefore = pieces.map(() => false);
  // begin with the pieces nothing leads into, so that lines are as long as they can be
  const ends = new Grid(2);
  pieces.forEach((p, i) => { const n = p.pts.length; ends.add(p.pts[n - 2] - JOIN, p.pts[n - 1] - JOIN, p.pts[n - 2] + JOIN, p.pts[n - 1] + JOIN, i); });
  pieces.forEach((p, i) => { hasBefore[i] = ends.get(p.pts[0], p.pts[1]).some((k) => k !== i && pieces[k].cls === p.cls && pieces[k].walk === p.walk && pieces[k].layer === p.layer && Math.hypot(pieces[k].pts.at(-2) - p.pts[0], pieces[k].pts.at(-1) - p.pts[1]) < JOIN); });
  pieces.forEach((_, i) => { if (!hasBefore[i] && !used.has(i)) follow(i); });
  pieces.forEach((_, i) => { if (!used.has(i)) follow(i); });
  return out;
}
const flip = (p) => { const o = []; for (let i = p.length - 2; i >= 0; i -= 2) o.push(p[i], p[i + 1]); return o; };
/** A line moved d metres to its right, with mitres. */
export function offset(p, d) {
  const q = []; // without repeated points
  for (let i = 0; i < p.length; i += 2) if (!q.length || Math.hypot(p[i] - q[q.length - 2], p[i + 1] - q[q.length - 1]) > 1e-4) q.push(p[i], p[i + 1]);
  const n = q.length / 2, o = [];
  if (n < 2) return o;
  const dir = (i) => { const x = q[2 * i + 2] - q[2 * i], z = q[2 * i + 3] - q[2 * i + 1], L = Math.hypot(x, z); return [x / L, z / L]; };
  for (let i = 0; i < n; i++) {
    const a = dir(Math.max(0, i - 1)), b = dir(Math.min(n - 2, i)), n0 = [-a[1], a[0]], n1 = [-b[1], b[0]];
    const dot = a[0] * b[0] + a[1] * b[1];
    if (dot > 0.5) { const mx = n0[0] + n1[0], mz = n0[1] + n1[1], k = d / ((mx * n1[0] + mz * n1[1])); o.push(q[2 * i] + mx * k, q[2 * i + 1] + mz * k); }
    else { o.push(q[2 * i] + n0[0] * d, q[2 * i + 1] + n0[1] * d); if (i > 0 && i < n - 1) o.push(q[2 * i] + n1[0] * d, q[2 * i + 1] + n1[1] * d); }
  }
  return o;
}
