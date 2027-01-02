// The parked bikes: which bike stands at which rack and dock, and their instances (src/bicycle.js draws them).
// The player can take any that is fit to ride (E): it is this instance that is ridden, and left where the player
// gets off (src/player.js), so they are not part of the baked close tier.
//
//   createParkedBikes(ctx, { items, places }) -> { update(dt, ctx), stats(), info, list, crowd }
//   placeParkedBikes(items, places, room, more) -> [{ x, z, h, side, dock }]   pure
//     items   src/street-furniture-place.js: 'rack' (a hoop in the plane of its x), 'ring' (a post with a ring in
//             that plane), 'dock' (+z is the side its bike stands on); most stand where the records have a rack
//     places  src/people-places.js: what it places itself (places.parked), if anything
//     room(x, z, h)  is there room for a bike with its middle at (x, z)?
//     more    what else stands somewhere, last in the list: one by each place to start from (src/start-bikes.js)
import { atOnce, eachOf } from './baked.js';
import { createBicycleCrowd, bikeSpec, BIKE_KIND, BIKE_OPT, RACK_OFFSET, RACK_LEAN } from './bicycle.js';
import { startBikes, startsOf } from './start-bikes.js';

export const PARKED_BIKES = {
  max: 110,                                // m: seen this far, as far as their racks
  rackShare: 0.5, dockShare: 0.62,         // of the places taken (ESTIMATE; furniture.md 1.4)
  busy: 0.55,                              // m of ... a busy rack and an empty one: the share varies by this much from group to group
  leg: { rack: 0.18, ring: 0 },            // m from the middle of a stand to its leg (src/furniture/)
  lock: 0.15,                              // m behind the bike's middle: where the lock goes round that leg
  dock: 0.75,                              // m from a dock to its bike's middle
  long: 1.72, wide: 0.42,                  // m: the ground a parked bike needs to itself
};

const hash = (a, b, c = 0) => { const v = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453; return v - Math.floor(v); };

export function placeParkedBikes(items, places = null, room = () => true, more = []) {
  const T = PARKED_BIKES, out = [], cells = new Map(), key = (i, j) => i * 100003 + j;
  const put = (b) => { const k = key(Math.floor(b.x / 3), Math.floor(b.z / 3)); if (!cells.has(k)) cells.set(k, []); cells.get(k).push(b); out.push(b); };
  /** another bike already on this ground? (they stand in line with each other or side by side) */
  const taken = (x, z, h) => {
    const i = Math.floor(x / 3), j = Math.floor(z / 3), s = Math.sin(h), c = Math.cos(h);
    for (let a = -1; a <= 1; a++) for (let q = -1; q <= 1; q++) for (const b of cells.get(key(i + a, j + q)) ?? []) {
      const dx = b.x - x, dz = b.z - z, along = Math.abs(dx * s + dz * c), across = Math.abs(dx * c - dz * s), t = Math.abs(Math.sin(b.h - h));
      if (along < T.long / 2 + (T.long * (1 - t) + T.wide * t) / 2 && across < (T.wide + T.wide * (1 - t) + T.long * t) / 2 - 0.05) return true;
    }
    return false;
  };
  for (const b of places?.parked ?? []) put(b);
  // something else so near that the walk round to the saddle would go through it
  const others = items.filter((o) => ['scooter', 'bench', 'benchOther', 'streetbox', 'bin', 'compactor'].includes(o.t));
  const tight = (it, g) => { const x = it.x + Math.sin(it.h) * 0.9 * g, z = it.z + Math.cos(it.h) * 0.9 * g; return others.some((o) => Math.abs(o.x - it.x) < 2.5 && Math.abs(o.z - it.z) < 2.5 && (Math.hypot(o.x - x, o.z - z) < 0.95 || Math.hypot(o.x - it.x, o.z - it.z) < (/bench/.test(o.t) ? 2.4 : 1.8))); }; // (2.5: no farther than any of them asks)
  for (const it of items) {
    if (it.t === 'dock') {
      const x = it.x + Math.sin(it.h) * T.dock, z = it.z + Math.cos(it.h) * T.dock;
      if (hash(it.x, it.z) < T.dockShare && !taken(x, z, it.h)) put({ x, z, h: it.h, side: 0, dock: true });
      continue;
    }
    const leg = T.leg[it.t]; if (leg === undefined) continue;
    // racks near each other are about equally full
    const share = T.rackShare + (hash(Math.round(it.x / 14), Math.round(it.z / 14), 5) - 0.5) * T.busy;
    const way = hash(it.x, it.z, 3) < 0.5 ? 0 : Math.PI;
    for (const g of [-1, 1]) {
      if (it.side?.[g > 0 ? 1 : 0] === false || hash(it.x, it.z, g + 7) > share || tight(it, g)) continue;
      // along the stand, head to tail (their bars would meet), a leg of the stand where the lock is
      const h = it.h + Math.PI / 2 + (g > 0 ? way : Math.PI - way), back = leg - T.lock, s = Math.sin(it.h), c = Math.cos(it.h);
      const x = it.x + s * RACK_OFFSET * g + Math.sin(h) * back, z = it.z + c * RACK_OFFSET * g + Math.cos(h) * back;
      if (taken(x, z, h) || !room(x, z, h)) continue;
      // on which side of the bike the stand is: its right is (cos h, -sin h)
      put({ x, z, h, side: (it.x - x) * Math.cos(h) - (it.z - z) * Math.sin(h) > 0 ? 1 : -1 });
    }
  }
  for (const b of more) if (!taken(b.x, b.z, b.h)) put(b);
  return out;
}

/** The k-th bike by a start: an everyday one, fit to ride, on its stand, not locked, with a bell. The numbers of all the others stay what they were. */
const LEFT = { kinds: [BIKE_KIND.city, BIKE_KIND.cruiser, BIKE_KIND.stepthrough, BIKE_KIND.hybrid], has: BIKE_OPT.stand | BIKE_OPT.bell, not: BIKE_OPT.cover | BIKE_OPT.lockFrame, wear: 0.4, lean: 0.12, steer: 0.3 }; // (leans as in src/player.js when it is left)
function startSpec(k) {
  for (let n = 0, kind = LEFT.kinds[k % LEFT.kinds.length]; ; n++) { const s = bikeSpec(90001 + k * 1000 + n, 'rack', { kind }); if (s.ride && s.wear < LEFT.wear && (s.options & LEFT.has) === LEFT.has && !(s.options & LEFT.not)) return s; }
}

export const createParkedBikes = (...o) => atOnce(parkedSteps(...o));
/** The same, for inSteps() (src/baked.js). */
export function* parkedSteps(ctx, { items, places }) {
  const T = PARKED_BIKES, col = ctx.collision ? { ...ctx.collision, ...(ctx.collision.forPlayer ?? {}) } : null, S = ctx.surface ?? null;
  // the bike's two ends: clear of walls, trunks and posts, and on the sidewalk
  const room = (x, z, h) => [-0.62, 0.62].every((u) => { const px = x + Math.sin(h) * u, pz = z + Math.cos(h) * u; return (!col?.isFree || col.isFree(px, pz, 0.12)) && !S?.isRoad?.(px, pz); });
  const starts = ctx.collision?.spawn ? startBikes(startsOf(ctx.collision.spawn), room) : [];
  const stand = placeParkedBikes(items, places, room, starts), all = [];
  yield;
  yield* eachOf(stand, 32, (b, i) => all.push({ b, spec: b.start ? startSpec(starts.indexOf(b)) : bikeSpec(i + 7001, b.dock ? 'dock' : 'rack', { rackSide: b.side }) }));
  // the ones the player can take come first; those with a wheel or the saddle gone, children's bikes and
  // kick scooters after them
  all.sort((p, q) => Number(q.spec.ride) - Number(p.spec.ride));
  const list = all.map((p) => p.b), n = list.length, nRide = all.filter((p) => p.spec.ride).length;
  let shadows = !!ctx.renderer?.shadowMap?.enabled, check = 0;
  const crowd = createBicycleCrowd({ capacity: Math.max(1, n), maxDistance: T.max, castShadow: shadows, occlude: true });
  yield;
  yield* eachOf(all, 32, ({ b, spec }, i) => {
    b.y = places.groundY(b.x, b.z);
    crowd.setScale(i, b.dock || !spec.ride ? 1 : 0.95 + ((i * 37) % 11) / 100);
    crowd.setSpec(i, spec);
    crowd.park(i, b.x, b.y, b.z, b.h, spec.color, b.dock ? 0 : b.start ? LEFT.steer : ((i * 13) % 7 - 3) / 9, b.start ? LEFT.lean : -b.side * RACK_LEAN * (0.8 + ((i * 29) % 5) / 20));
    // the pedal beside the rack stands up and forward, clear of the hoop's legs
    crowd.setCrank(i, b.side < 0 ? 2.1 : b.side > 0 ? -1.05 : (i * 2.4) % 6.28);
  });
  crowd.setCount(n);
  crowd.object.name = 'parked-bikes';
  ctx.scene.add(crowd.object);
  const rideable = list.slice(0, nRide);
  ctx.player?.setBikes?.({ crowd, list: rideable });
  console.info(`[parked-bikes] ${n} at racks and docks, ${nRide} fit to ride`);
  return {
    crowd, list, rideable,
    update(dt, c = ctx) {
      crowd.update(0, c);
      if ((check -= dt) <= 0) {
        check = 0.5;
        const on = !!c.renderer?.shadowMap?.enabled && !c.renderer.shadowMap.unseen;
        if (on !== shadows) { shadows = on; crowd.object.traverse((o) => { if (o.isMesh) o.castShadow = on; }); }
      }
    },
    stats: () => `parked ${crowd.stats()}`,
    get info() { return { bikes: n, rideable: nRide, ...crowd.info }; },
  };
}
