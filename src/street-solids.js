// What stands on the street and stops the player: trees, lamps, signal and trolley poles, sign posts,
// bike hoops, benches, docks, shelters, railings, lawn fences and hedges; the edge of every water
// that has no other barrier; the top of the ramp where the tracks go down into the tunnel.
//
// Nothing is drawn here. Each piece takes its place from the system that draws it, so what a player
// sees and what stops them stay together when a system moves something. Everything is added as an
// `extra` of src/collision.js: only the player meets it, walkers and cyclists keep their own rules. Of the round things
// walkers are told, too: they step round them (setPosts() in src/people-sim.js).
// tools/robot.mjs checks the result: it reports drawn things one can walk through, and the reverse.
//
//   await addStreetSolids(ctx, { cityLights, traffic, people, treesLandscape, streetFurniture })
//     -> { walls: number, ms }      once, after those systems exist (src/main.js)
//
// A round thing is a 2 cm segment with its radius as `pad`: the player slides round it. Radii are
// those of the drawn piece at knee to chest height, not of its foot.

import { baked, breathe } from './baked.js';
import { addWallsSlowly } from './collision.js';
import { GARDEN, hang } from './furniture/bollards.js';
import { FINGER } from './furniture/fingerposts.js';
import { landY } from './land.js';
import { signLayout } from './street-signs.js';
import { busStopWalls } from './bus-stops.js';
import { trunkRadius, trunkOver } from './trees/stand.js';
import { LAMP_LOOKS } from './lamp-looks.js';
import { HEAD, MAST, armY } from './signal-shapes.js';
import { cutWalls } from './trolley-cut.js';
import { ARENA_MASTS } from './arena-plaza.js';
import { COURT_SHRUBS, STAIR_111 } from './cummington-court.js';
import { comWalls } from './com-plaza.js';
import { checkedPlaces } from './seats.js';

const POST = 0.01;
const post = (x, z, r, top, name, base = 0) => ({ ax: x - POST, az: z, bx: x + POST, bz: z, base, top: base + top, pad: r, name });

export async function addStreetSolids(ctx, { cityLights, traffic, people, treesLandscape, streetFurniture }) {
  const t0 = performance.now();
  const col = ctx.collision;
  if (!col?.addDrawn) return { walls: 0, ms: 0 };
  const walls = [];

  // (heights count from the ground there: src/land.js)
  // ---- trees: the trunk at knee height as src/trees/ draws it; shrubs stop nobody ---------------------------
  let k = 0;
  for (const t of ctx.ground?.treePlan?.trees ?? []) { if (!(++k & 255)) await breathe(); const r = trunkRadius(t); if (r) { walls.push(post(t.x, t.z, r, 3, 'tree')); const o = trunkOver(t); if (o) walls.push({ ...post(t.x, t.z, o.r, 0, 'tree'), base: 2.9, top: o.top, high: true }); } } // (over people's heads, for who flies: the trunk alone, up into the crown)
  for (const s of treesLandscape?.solid ?? []) walls.push(s);
  await breathe();

  // ---- lamps; signal poles; walk-signal and cyclist-signal posts ---------
  // (as high as they are, and with their arms: cars and people fly)
  const L = cityLights?.lamps ?? [], foot = cityLights?.lampY0, turned = cityLights?.lampDirs, looks = cityLights?.lampLooks; // (foot: a lamp on a bridge stands on its deck)
  for (let i = 0; i + 3 < L.length; i += 4) {
    const x = L[i], z = L[i + 1], y = (foot?.[i / 4] ?? landY(x, z)) - landY(x, z), K = LAMP_LOOKS[looks?.[i / 4]]; walls.push(post(x, z, L[i + 3] === 1 ? 0.07 : 0.13, Math.max(3, K?.top ?? 0), 'lamp', y));
    if (K?.arm && turned) { const l = K.arm.reach, dx = turned[i / 2], dz = turned[i / 2 + 1]; walls.push({ ax: x, az: z, bx: x + dx * l, bz: z + dz * l, base: y + Math.min(K.arm.y, K.lantern.y0) - 0.05, top: y + Math.max(K.arm.y + K.arm.rise, K.lantern.y1) + 0.05, pad: 0.15, name: 'lamp', high: true }); }
  }
  const hw = traffic?.hardware;
  for (const p of hw?.poles ?? []) {
    walls.push(post(p.x, p.z, 0.15, MAST.height, 'signal pole'));
    for (const a of p.arms ?? []) { walls.push({ ax: p.x, az: p.z, bx: p.x + a.dx * a.len, bz: p.z + a.dz * a.len, base: armY(a, 0) - 0.15, top: armY(a, a.len) + 0.1, pad: 0.09, name: 'signal pole', high: true }); for (const h of a.heads) walls.push({ ...post(h.x, h.z, 0.3, 0, 'signal pole'), base: h.y - HEAD.h / 2 - HEAD.plate, top: h.y + HEAD.h / 2 + HEAD.plate, high: true }); }
  }
  for (const p of hw?.posts ?? []) walls.push(post(p.x, p.z, 0.08, p.kind === 'signal' ? 4.3 : 3.1, 'signal post'));

  for (const [x, z] of ARENA_MASTS) walls.push(post(x, z, 0.12, 3, 'mast'));
  STAIR_111.forEach(([ax, az], i) => { const [bx, bz] = STAIR_111[(i + 1) % 4]; walls.push({ ax, az, bx, bz, top: 4.3, name: 'steel stair' }); });
  for (const [ax, az, bx, bz, pad] of COURT_SHRUBS) walls.push({ ax, az, bx, bz, top: 0.85, pad, name: 'shrubs' });

  walls.push(...comWalls());

  // ---- posts of src/street-furniture.js (everything of src/furniture has walls already, by its `solid`) --------
  const along = (x, z, h, half, r, top, name) => ({ ax: x - Math.cos(h) * half, az: z + Math.sin(h) * half, bx: x + Math.cos(h) * half, bz: z - Math.sin(h) * half, top, pad: r, name });
  for (const it of streetFurniture?.items ?? []) {
    if (it.t === 'bollard' && it.v === 3) { const c = Math.cos(it.h), s = Math.sin(it.h), a = hang(0), b = hang(1); walls.push({ ax: it.x + a[0] * c, az: it.z - a[0] * s, bx: it.x + b[0] * c, bz: it.z - b[0] * s, base: (it.y ?? 0) + GARDEN.y - GARDEN.sag, top: (it.y ?? 0) + GARDEN.y, name: 'chain between bollards' }); }
    if (it.t === 'sign' || it.t === 'blade' || (it.t === 'signpost' && it.v !== 1)) walls.push(post(it.x, it.z, 0.04, it.t === 'signpost' ? Math.max(3, signLayout(it.plates, false).top) : 3, it.t === 'blade' ? 'street-name post' : 'sign post', (it.y ?? 0) - landY(it.x, it.z)));
    if (it.t === 'fingerpost') walls.push(post(it.x, it.z, FINGER.r, 3, 'signpost with arms', (it.y ?? 0) - landY(it.x, it.z)));
  }

  // ---- the trolley poles beside the tracks ------------------------------------------------------------------
  const layout = ctx.transit?.layout, q = {};
  for (const p of layout?.poles ?? []) {
    layout.at(p.s, q); const nx = (q.ox / q.h) * p.side, nz = (q.oz / q.h) * p.side, a = q.h + p.off, b = q.h - 0.7; walls.push(post(q.x + nx * a, q.z + nz * a, 0.12, 6.6, 'trolley pole'));
    walls.push({ ax: q.x + nx * a, az: q.z + nz * a, bx: q.x + nx * b, bz: q.z + nz * b, base: 5.9, top: 6.6, pad: 0.05, name: 'trolley pole', high: true }); // (its arm, for who flies)
  }
  // ---- the bus stops: posts, shelters (src/bus-stops.js)
  walls.push(...busStopWalls(ctx.transit?.busStops));
  // where the ramp down to the tunnel begins (the cut is 5.3 m deep at its mouth and the player's
  // ground stays at street level): across the tracks from parapet to parapet
  if (layout) {
    const D = layout.D, s = D.cutLength - 1;
    layout.at(s, q);
    const w = q.h + D.cutWall + 0.35, nx = q.ox / q.h, nz = q.oz / q.h;
    walls.push({ ax: q.x - nx * w, az: q.z - nz * w, bx: q.x + nx * w, bz: q.z + nz * w, top: 3, name: 'top of the tunnel ramp' });
    walls.push(...cutWalls(layout)); // the stone edge of the lawn behind the tunnel's front, the box between the tracks
  }

  // ---- the iron rail up the middle of Marsh Chapel's steps (step_rail in tools/closeup/chapel_theology.py) ----
  // Its upper half lies above the slab the bake looks at, and a solid of the building there would hide the risers.
  walls.push({ ax: 83.7, az: -53.15, bx: 84.1, bz: -55.75, top: 2.4, pad: 0.1, name: 'chapel stair rail' });

  // ---- water nobody fenced ------------------------------------------------------------------------------------
  if (ctx.ground?.data) for (const w of await baked('water-edges', () => waterEdges(ctx.ground.data))) walls.push(w);

  await breathe();
  let n = await addWallsSlowly(col, walls, 'street-solid', { extra: true });
  await breathe();
  // (`high`: over people's heads)
  people?.setPosts?.(Float32Array.from(walls.filter((w) => !w.high && w.az === w.bz && w.bx - w.ax < 3 * POST).flatMap((w) => [(w.ax + w.bx) / 2, w.az, w.pad ?? 0, (w.base ?? 0) + landY((w.ax + w.bx) / 2, w.az)])));

  await breathe();
  // ---- planters and the repair station of src/people.js -------------------------------------------------
  // (what is worked out from drawn triangles is found at build time: src/baked.js)
  const drawn = async (name, list, what, minTop, least) => { n += await addWallsSlowly(col, await baked(`solid-${name}`, async () => { const l = await list(); return l?.length ? col.drawnWalls(l, what, minTop, least) : []; }), 'street-solid', { extra: true }); await breathe(); };
  await drawn('furniture', () => {
  const list = [];
  people?.object?.traverse((o) => { if (o.name === 'people-furniture') list.push({ pos: o.geometry.attributes.position.array, idx: null }); });
  return list;
  }, 'planter');

  // ---- the stations: shelters, benches, cabinets, lifts, the tunnel's parapets -----------------------------------
  // (everything still that ends above 0.6 m: the platforms' own faces are steps, not walls)
  await drawn('stations', () => {
  const station = [];
  ctx.transit?.group?.traverse((o) => {
    if (!o.isBatchedMesh || !o.chunks || /train|wire|lamp/i.test(o.name)) return;
    const g = o.geometry, pos = g.attributes.position.array, idx = g.index?.array ?? null; if (!pos) return; // (only where the baked walls did not come, and the corners are on the graphics card alone: src/stow.js)
    for (let i = 0; i < o.chunks.count; i++) {
      if (o.chunks.near[i] > 0 || /wire|pole|lamp/.test(o.chunks.kind[i])) continue;
      const r = o.getGeometryRangeAt(i);
      station.push(idx ? { pos, idx: idx.subarray(r.start, r.start + r.count) } : { pos: pos.subarray(r.start * 3, (r.start + r.count) * 3), idx: null });
    }
  });
  return station;
  }, 'station', 0.6);

  // ---- iron railings and free-standing columns of the buildings ---------------------------------------------------------------------------
  // They are in the detail file, which the collision bake leaves out on purpose (its sills and frames
  // must not become walls), so they are read from it here.
  await drawn('railings', () => ironwork().catch((err) => { console.warn('[street-solids] railings unavailable:', err); return null; }), 'railing', 0.6, 0.04);

  // ---- and where, with all that standing there, people sit, stand and lie -------------------------------------------------
  await breathe();
  if (people?.places) people.setSpots?.(await baked('people-spots', () => checkedPlaces({ places: people.places, collision: col, items: streetFurniture?.items ?? [], trees: ctx.ground?.treePlan?.trees, ground: ctx.ground?.data, standY: (x, z) => ctx.decks?.standY(x, z, 0) ?? 0 }).spots));

  const ms = performance.now() - t0;
  console.info(`[street-solids] ${n} walls for the player in ${ms.toFixed(0)} ms`);
  return { walls: n, ms };
}

const IRON = /_iron$|^lmb_frame_dark$|^comm_board_/; // (and the small boards on posts)
async function ironwork() {
  const { decodeDetail } = await import('./buildings.js');
  const res = await fetch(`${import.meta.env?.BASE_URL ?? '/'}models/buildings-charles-river-detail.bin`);
  if (!res.ok) return null;
  let buf = new Uint8Array(await res.arrayBuffer());
  if (buf[0] === 0x1f && buf[1] === 0x8b) buf = new Uint8Array(await new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  return decodeDetail(buf, null).children.map((m) => {
    const pos = m.geometry.attributes.position.array, idx = m.geometry.index.array;
    return { pos, idx: IRON.test(m.name.replace(/^detail-/, '')) ? idx : standing(pos, idx) };
  }).filter((l) => l.idx.length);
}

/** Of the other materials only what stands like a post: faces from knee height or lower to above the head. */
const FOOT = 1, OVERHEAD = 2; // m
function standing(pos, idx) {
  const out = [];
  for (let t = 0; t < idx.length; t += 3) {
    const a = pos[idx[t] * 3 + 1], b = pos[idx[t + 1] * 3 + 1], c = pos[idx[t + 2] * 3 + 1];
    if (Math.min(a, b, c) <= FOOT && Math.max(a, b, c) >= OVERHEAD) out.push(idx[t], idx[t + 1], idx[t + 2]);
  }
  return out;
}

/**
 * The shore of the mapped water (ground.json areas.water) as walls, open where a road or a path runs
 * over it, and closed along both sides of that road or path. Pure, in 0.5 m pieces joined up again.
 */
export function waterEdges(data) {
  const out = [], STEP = 0.5, EPS = 0.06;
  const ways = [...(data.roads ?? []), ...(data.paths ?? [])];
  const inside = (r, x, z) => { let c = false; for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c; return c; };
  for (const poly of data.areas?.water ?? []) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < poly[0].length; i += 2) { x0 = Math.min(x0, poly[0][i]); x1 = Math.max(x1, poly[0][i]); z0 = Math.min(z0, poly[0][i + 1]); z1 = Math.max(z1, poly[0][i + 1]); }
    const B = data.bounds;
    const wet = (x, z) => { let c = false; for (const r of poly) if (inside(r, x, z)) c = !c; return c; };
    // the pieces of road and path near this water, with their half width
    const segs = [];
    for (const w of ways) {
      const h = (w.w ?? 2.4) / 2 + 0.4;
      for (let i = 0; i + 3 < w.pts.length; i += 2) {
        const [ax, az, bx, bz] = [w.pts[i], w.pts[i + 1], w.pts[i + 2], w.pts[i + 3]];
        if (Math.max(ax, bx) < x0 - h || Math.min(ax, bx) > x1 + h || Math.max(az, bz) < z0 - h || Math.min(az, bz) > z1 + h) continue;
        segs.push([ax, az, bx, bz, h]);
      }
    }
    // in 16 m squares: every segment in the squares its box (with its half width) touches
    const cells = new Map(), C = 16;
    for (const s of segs) for (let i = Math.floor((Math.min(s[0], s[2]) - s[4]) / C); i <= Math.floor((Math.max(s[0], s[2]) + s[4]) / C); i++) for (let j = Math.floor((Math.min(s[1], s[3]) - s[4]) / C); j <= Math.floor((Math.max(s[1], s[3]) + s[4]) / C); j++) { const k = i * 100003 + j, l = cells.get(k); if (l) l.push(s); else cells.set(k, [s]); }
    const onWay = (x, z) => {
      for (const [ax, az, bx, bz, h] of cells.get(Math.floor(x / C) * 100003 + Math.floor(z / C)) ?? []) {
        const ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez; let t = L2 > 0 ? ((x - ax) * ex + (z - az) * ez) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = ax + ex * t - x, dz = az + ez * t - z; if (dx * dx + dz * dz < (h - EPS) * (h - EPS)) return true;
      }
      return false;
    };
    const near = (x, z) => x > B.minX - 2 && x < B.maxX + 2 && z > B.minZ - 2 && z < B.maxZ + 2;
    /** the kept runs of a straight line */
    const line = (ax, az, bx, bz, keep) => {
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / STEP)); let from = -1;
      for (let k = 0; k <= n; k++) {
        const t = (k + 0.5) / n, ok = k < n && near(ax + (bx - ax) * t, az + (bz - az) * t) && keep(ax + (bx - ax) * t, az + (bz - az) * t);
        if (ok && from < 0) from = k;
        if (!ok && from >= 0) { out.push({ ax: ax + (bx - ax) * from / n, az: az + (bz - az) * from / n, bx: ax + (bx - ax) * k / n, bz: az + (bz - az) * k / n, top: 3, name: 'water' }); from = -1; }
      }
    };
    for (const r of poly) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) line(r[j], r[j + 1], r[i], r[i + 1], (x, z) => !onWay(x, z));
    const shore = (x, z) => wet(x, z) && !onWay(x, z);
    for (const [ax, az, bx, bz, h] of segs) {
      const L = Math.hypot(bx - ax, bz - az); if (L < 1e-6) continue;
      const nx = (-(bz - az) / L) * h, nz = ((bx - ax) / L) * h;
      for (const s of [1, -1]) line(ax + nx * s, az + nz * s, bx + nx * s, bz + nz * s, shore);
      for (const [cx, cz] of [[ax, az], [bx, bz]]) for (let k = 0; k < 16; k++) { // round the ends and the bends
        const a = (k * Math.PI) / 8, b = ((k + 1) * Math.PI) / 8, o = h / Math.cos(Math.PI / 16); // outside the circle all along
        line(cx + Math.cos(a) * o, cz + Math.sin(a) * o, cx + Math.cos(b) * o, cz + Math.sin(b) * o, shore);
      }
    }
  }
  return out;
}
