// Where people sit, stand and lie, held against everything that is drawn: the places src/people-places.js proposes knows
// the buildings, the streets and the tracks, but not the furniture, the hedges and the trees, which are put round it later.
// Here each of its places is moved out of the way or dropped, and every bench, cafe chair and picnic table gets its seats.
//
//   checkedPlaces({ places, collision, items, trees, ground }) -> { spots: Float32Array, dropped, moved }
//     collision  the world of src/collision.js once src/street-solids.js has been through it
//     items      the street furniture (src/street-furniture.js)
//     standY     (x, z) -> the height of the ground there (the river bank slopes)
//   spots: SPOT_FIELDS numbers a place, for people.setSpots() (src/people-sim.js): x, z, y, heading, kind (SPOT),
//   hotspot (-1: none), the walk node one comes from. The origin of who sits is on the floor below the seat's front edge.
//
// Pure: no three.js, no DOM. The result depends on the files alone and is baked ('people-spots').

import { SPOT } from './people-places.js';
import { SPOT_FIELDS } from './poses.js';
import { chairs, SIZE } from './furniture/cafe_tables.js';
import { LENGTH as IRON } from './furniture/bench_iron.js';
import { LENGTH as OTHERS } from './furniture/bench_others.js';
import { seats as lawnSeats, types as LAWN } from './furniture/lawn_chairs.js';
import { seats as marshSeats } from './furniture/marsh_benches.js';
import { RIVER_BENCHES, RIVER_TABLES } from './streets/river-things.js';

export { SPOT_FIELDS };
const BODY = 0.24, WAY = 0.2, REACH = 28; // m: room to stand; half the width of a way there; how far off the way may begin
const SHORE = 2.3;                        // m from the water's edge, on a lawn: behind the reeds, not in them
const RIM_TREE = 1;                       // m: nobody on a rim with a trunk before the knees or in the arms
const STANDS = 0.26;                      // m, before the seat's front edge: where one stands before sitting down (FEET in src/poses.js)

/** The seats of a piece of furniture in its own frame, [x, z, turn, kind]: +z is where the sitter looks, turn from there. */
function seatsOf(it) {
  const row = (l, z, kind) => { const e = Math.min(0.45, l / 2 - 0.4); return (l > 2.2 ? [-0.75, 0, 0.75] : [-e, e]).map((x) => [x, z, 0, kind]); }; // (0.4: nobody over the end or its arm)
  if (it.t === 'bench') return row(IRON[it.v & 1], 0.232, SPOT.bench);
  if (it.t === 'benchOther') return row(OTHERS[it.v], it.v < 2 ? 0.215 : 0.245, it.v < 2 ? SPOT.bench : SPOT.sit);
  if (it.t === 'river') return row(1.8, 0.15, SPOT.bench);
  if (LAWN[it.t]) return lawnSeats(it.t).map(([x, z, turn, table]) => [x, z, turn, table ? SPOT.table : it.t === 'lawnchair' ? SPOT.bench : SPOT.sit]);
  if (it.t === 'marshbench') return marshSeats(it.v).map(([x, z]) => [x, z, 0, SPOT.sit]);
  if (it.t !== 'cafe') return [];
  if (it.v === 3) return [-1, 1].flatMap((s) => [-0.48, 0.42].map((x) => [x * s, s * (SIZE.picnic.reach - 0.24), s > 0 ? Math.PI : 0, SPOT.table]));
  return chairs(it.v).map(([x, z, t]) => [x + (Math.sin(t) * SIZE.chair) / 2, z + (Math.cos(t) * SIZE.chair) / 2, t, SPOT.table]);
}

export function checkedPlaces({ places, collision, items, trees = [], ground = null, standY = () => 0 }) {
  const all = collision.forPlayer ?? collision, raw = places.spots, out = [], TAU = Math.PI * 2;
  let dropped = 0, moved = 0;
  const free = (x, z, r, y = 0) => all.isFree(x, z, r, y + 0.05, y + 1.75);
  // ---- where the grass is really grass ----
  const boxed = (polys) => (polys ?? []).map((p) => { const b = [Infinity, -Infinity, Infinity, -Infinity]; for (let k = 0; k < p[0].length; k += 2) { b[0] = Math.min(b[0], p[0][k]); b[1] = Math.max(b[1], p[0][k]); b[2] = Math.min(b[2], p[0][k + 1]); b[3] = Math.max(b[3], p[0][k + 1]); } return { p, b }; });
  const A = ground?.areas ?? {}, green = boxed(A.grass), paved = ['walk', 'plaza', 'parking', 'pitch', 'water'].flatMap((k) => boxed(A[k]));
  const inside = (list, x, z) => list.some(({ p, b }) => {
    if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) return false;
    let c = false;
    for (const r of p) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) if ((r[i + 1] > z) !== (r[j + 1] > z) && x < ((r[j] - r[i]) * (z - r[i + 1])) / (r[j + 1] - r[i + 1]) + r[i]) c = !c;
    return c;
  });
  const paths = (ground?.paths ?? []).filter((p) => p.pts?.length >= 4);
  const onPath = (x, z, m) => paths.some((p) => { for (let k = 0; k + 3 < p.pts.length; k += 2) { const ax = p.pts[k], az = p.pts[k + 1], ex = p.pts[k + 2] - ax, ez = p.pts[k + 3] - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))), dx = x - ax - ex * t, dz = z - az - ez * t, w = (p.w ?? 2) / 2 + m; if (dx * dx + dz * dz < w * w) return true; } return false; });
  const lawn = (x, z) => !green.length || [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]].every(([a, b]) => inside(green, x + a, z + b) && !inside(paved, x + a, z + b)) && !onPath(x, z, 0.6);
  const shores = (A.water ?? []).flat(); // reeds and long grass grow along them (tools/streets/parts/river_plants.mjs)
  const offShore = (x, z, r) => shores.every((p) => { for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length, ax = p[i], az = p[i + 1], ex = p[j] - ax, ez = p[j + 1] - az; if (Math.min(ax, ax + ex) > x + r || Math.max(ax, ax + ex) < x - r || Math.min(az, az + ez) > z + r || Math.max(az, az + ez) < z - r) continue; const t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez || 1))); if (Math.hypot(x - ax - ex * t, z - az - ez * t) < r) return false; } return true; });
  const clearOfTrunks = (x, z, r) => trees.every((t) => Math.abs(t.x - x) > r || Math.abs(t.z - z) > r || Math.hypot(t.x - x, t.z - z) > r);

  // ---- the way there: from a walk node straight to where one stands, past everything ----
  const { nX, nZ } = places;
  function nodeFor(x, z, y) {
    const near = places.clearNodes(x, z, REACH);
    for (const n of near) {
      const L = Math.hypot(nX[n] - x, nZ[n] - z), k = Math.ceil(L / 0.35); let ok = true;
      for (let i = 0; i < k && ok; i++) { const t = i / k; ok = free(x + (nX[n] - x) * t, z + (nZ[n] - z) * t, i < 2 ? 0.14 : WAY, i < 5 ? y : 0); }
      if (ok) return n;
    }
    return -1;
  }
  const put = (x, z, y, h, kind, hot, node) => { out.push(x, z, y, h, kind, hot, node); };

  // ---- the places there were ----
  for (let s = 0; s < raw.n; s++) {
    const kind = raw.kind[s], hot = raw.hot[s]; let x = raw.x[s], z = raw.z[s], y = raw.y[s], node = raw.node[s];
    if (kind === SPOT.sit && places.benches.some((b) => Math.hypot(b.x - x, b.z - z) < 1.2)) continue; // (below, with all the benches)
    if (kind === SPOT.sit && !clearOfTrunks(x, z, RIM_TREE)) { dropped++; continue; }
    if (kind === SPOT.step || kind === SPOT.sit) { put(x, z, y, raw.h[s], kind, hot, node); continue; } // (made for the very step or rim)
    const grass = kind === SPOT.grass, r = grass ? 0.7 : BODY + 0.06, fits = (a, b) => free(a, b, r, y) && (!grass || (lawn(a, b) && clearOfTrunks(a, b, 1.1) && offShore(a, b, SHORE)))
      && (grass || (Math.abs(places.groundY(a, b) - y) < 0.03 && (kind === SPOT.platform || places.roadClear(a, b) > 0.4)));
    if (!fits(x, z)) {
      let to = null;
      for (let d = 0.25; d <= (grass ? 3 : 1.25) && !to; d += 0.25) for (let k = 0; k < 12 && !to; k++) { const a = x + Math.cos((k / 12) * TAU) * d, b = z + Math.sin((k / 12) * TAU) * d; if (fits(a, b)) to = [a, b]; }
      if (!to) { dropped++; continue; }
      [x, z] = to; moved++;
    }
    if (kind !== SPOT.platform) { const n = nodeFor(x, z, y); if (n >= 0) node = n; else if (!grass) { dropped++; continue; } }
    // nobody on anybody else's place
    let clash = false; for (let o = 0; o < out.length && !clash; o += SPOT_FIELDS) clash = Math.hypot(out[o] - x, out[o + 1] - z) < (grass ? 0.8 : 0.6);
    if (clash) { dropped++; continue; }
    put(x, z, grass ? places.groundY(x, z) : y, raw.h[s], kind, hot, node); // (a lawn may be a hill)
  }
  // ---- the seats of the benches, chairs and picnic tables ----
  const river = [...RIVER_BENCHES.map(([x, z]) => ({ t: 'river', x, z, h: Math.PI, y: standY(x, z) + 0.02 })), ...RIVER_TABLES.map(([x, z]) => ({ t: 'cafe', v: 3, x, z, h: 0, y: standY(x, z) }))];
  for (const it of [...items, ...river]) for (const [sx, sz, turn, kind] of seatsOf(it)) {
    // the piece is turned by h: its +z, where a sitter looks, is (sin h, cos h); people look along (-sin h, -cos h)
    const c = Math.cos(it.h), s = Math.sin(it.h), x = it.x + s * sz + c * sx, z = it.z + c * sz - s * sx, h = it.h + turn + Math.PI, y = it.y ?? 0;
    const fx = x - Math.sin(h) * STANDS, fz = z - Math.cos(h) * STANDS;
    let node = -1;
    if (kind === SPOT.table) { const n = places.clearNodes(x, z, REACH); node = n.length ? n[0] : -1; } // (at a table one is found sitting: nobody climbs in while one looks)
    else if (free(fx, fz, 0.14, y)) node = nodeFor(fx, fz, y);
    if (node < 0) { dropped++; continue; }
    let hot = -1, best = 12; places.hotspots.forEach((p, i) => { if (!/plaza|lawn|dorm/.test(p.kind)) return; const d = Math.hypot(p.x - x, p.z - z) - p.r; if (d < best) { best = d; hot = i; } });
    put(x, z, y, h, kind, hot, node);
  }
  return { spots: Float32Array.from(out), dropped, moved };
}
