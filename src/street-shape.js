// What a thing on the ground stands on: the carriageway of a street, a driveway, the railway or
// ground that people walk on. For everything that is placed by the road network or has to keep out
// of it (tools/bake_roadnet.mjs, src/markings.js, src/trees-landscape.js, the tests). Pure.
//
//   const G = createStreetShape(ground, S)     ground: parsed ground.json; S: createSurface(...)
//                                              (src/surface.js), made with or without a network
//   G.at(x, z)          'street' | 'drive' | 'rail' | 'walk'
//   G.street(x, z)      on a street's carriageway (true kerbs, rounded corners; not the railway)
//   G.layer(x, z)       OSM layer of the carriageway that shows at (x, z), null if there is none
//   G.clear(x, z)       metres to the nearest carriageway of any kind (street, driveway, motorway),
//                       at most 4; negative on one
//   G.span(x, z, ux, uz, from, to, at)   the stretch of street along a line around the distance `at`:
//                       [s0, s1] to the centimetre, or null
import { createSurface, isLowered } from './surface.js';
import { buildCollision, decodeGlbSegments } from './collision.js';

const CELL = 12, FAR = 4;

/**
 * The surface as src/main.js makes it, for bakes and tests: walls decide where a corner can be rounded
 * and a ramp cut, so all of them have to hand it the same world. `read(path)` parses public/data/<path>,
 * `segments` are the bytes of collision-glb-segments.bin. With net null there are no ramps yet.
 */
export function drawnSurface({ ground, layout, net = null, read, segments }) {
  const world = buildCollision({ models: read('building-models.json'), footprints: read('building-footprints.json'), river: read('river.json'), glbSegments: decodeGlbSegments(segments).segments });
  world.setBounds(ground.bounds); world.addWalls(layout.walls, 'transit');
  return createSurface({ ground, layout, net, collision: world });
}

export function createStreetShape(ground, S) {
  // ways at sidewalk level: driveways, alleys, the motorway. Drawn as ribbons with round ends.
  const segs = [], grid = new Map();
  (ground.roads ?? []).forEach((r, id) => {
    if (isLowered(r)) return;
    for (let i = 0; i + 3 < r.pts.length; i += 2) {
      const [ax, az, bx, bz] = [r.pts[i], r.pts[i + 1], r.pts[i + 2], r.pts[i + 3]], k = segs.length, h = r.w / 2 + FAR;
      segs.push({ ax, az, ex: bx - ax, ez: bz - az, h: r.w / 2, l: r.l ?? 0, id });
      for (let a = Math.floor((Math.min(ax, bx) - h) / CELL); a <= Math.floor((Math.max(ax, bx) + h) / CELL); a++) for (let b = Math.floor((Math.min(az, bz) - h) / CELL); b <= Math.floor((Math.max(az, bz) + h) / CELL); b++) {
        const key = a * 100003 + b; let list = grid.get(key); if (!list) grid.set(key, (list = [])); list.push(k);
      }
    }
  });
  let driveLayer = 0;
  /** signed distance to the nearest way at sidewalk level (negative on it), at most FAR */
  function drive(x, z) {
    let best = FAR;
    for (const k of grid.get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL)) ?? []) {
      const s = segs[k], L2 = s.ex * s.ex + s.ez * s.ez;
      let t = L2 ? ((x - s.ax) * s.ex + (z - s.az) * s.ez) / L2 : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const d = Math.hypot(s.ax + s.ex * t - x, s.az + s.ez * t - z) - s.h;
      if (d < best) { best = d; driveLayer = s.l; }
    }
    return best;
  }
  const RAIL = 880; // surface.js: ranks from here on belong to the railway (870: an island cut through)
  function street(x, z) { if (!S.isRoad(x, z)) return false; const p = S.pieceAt(x, z); return p.rank < RAIL || p.kind === 'skirt' || p.kind === 'crumb'; }
  function at(x, z) {
    const p = S.pieceAt(x, z);
    if (p && p.rank >= RAIL && p.kind !== 'skirt' && p.kind !== 'crumb' && p.kind !== 'wall') return 'rail';
    if (p?.open) return 'street';
    if (p?.kind === 'path' || p?.kind === 'wall') return 'walk';
    if (drive(x, z) <= 0 && !(p?.kind === 'deck' && driveLayer < Math.floor(p.rank / 10))) return 'drive';
    return 'walk';
  }
  function layer(x, z) {
    const k = at(x, z);
    if (k === 'drive') { drive(x, z); return driveLayer; }
    if (k !== 'street') return null;
    const p = S.pieceAt(x, z);
    return p.road >= 0 ? S.roads[p.road].l ?? 0 : 0;
  }
  function clear(x, z) {
    let d = S.kerbDist(x, z);
    if (d < 0 && !street(x, z)) d = 0.01; // on the track bed: not a carriageway
    return Math.min(d, drive(x, z));
  }
  function span(x, z, ux, uz, from, to, mid, on = street) {
    const f = (s) => on(x + ux * s, z + uz * s);
    if (!f(mid)) return null;
    const edge = (dir, lim) => {
      let s = mid;
      for (;;) {
        const t = s + dir * 0.1;
        if ((lim - t) * dir < 0) return lim;
        if (!f(t)) { let a = s, b = t; for (let k = 0; k < 5; k++) { const m = (a + b) / 2; if (f(m)) a = m; else b = m; } return a; }
        s = t;
      }
    };
    return [edge(-1, from), edge(1, to)];
  }
  return { S, at, street, layer, clear, drive, span };
}
