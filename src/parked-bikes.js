// The parked bikes: which bike stands at which rack and dock, and their instances (src/bicycle.js draws them).
// The player can take any of them (E): it is this instance that is ridden, and left where the player gets off
// (src/player.js), so they are not part of the baked close tier.
//
//   createParkedBikes(ctx, { items, places }) -> { update(dt, ctx), stats(), list, crowd }
//   placeParkedBikes(items) -> [{ x, z, h, color, dock }]   pure; items: src/street-furniture-place.js
import { createBicycleCrowd, people_bikeOptions } from './bicycle.js';
import { BIKE_SHARE, rand } from './furniture/shared.js';

export const PARKED_BIKES = { near: 22, max: 70, dockShare: 0.62, rackShare: 0.45 };
const COLORS = [0x1f2226, 0x2a3b5c, 0x8c2a2a, 0x2e5a44, 0xd8d6cf, 0x6b6f75, 0x3f7fa8, 0xc9a23a, 0x5e3a6e, 0x9cc4b2, 0xb85c2c, 0x14161a];

export function placeParkedBikes(items) {
  const out = [], T = PARKED_BIKES, others = items.filter((o) => ['scooter', 'bench', 'benchOther', 'streetbox', 'bin', 'compactor'].includes(o.t));
  /** something else so near that the walk round to the saddle would go through it */
  const tight = (it, g) => { const x = it.x + Math.sin(it.h) * 0.9 * g, z = it.z + Math.cos(it.h) * 0.9 * g; return others.some((o) => Math.hypot(o.x - x, o.z - z) < 0.95 || Math.hypot(o.x - it.x, o.z - it.z) < (/bench/.test(o.t) ? 2.4 : 1.8)); };
  for (const it of items) {
    const c = Math.cos(it.h), s = Math.sin(it.h);
    if (it.t === 'dock' && rand('bike', it.x, it.z) < T.dockShare) out.push({ x: it.x + s * 0.75, z: it.z + c * 0.75, h: it.h, color: BIKE_SHARE.frame, dock: true });
    if (it.t === 'rack' || it.t === 'ring') for (const g of [-1, 1]) if (it.side?.[g > 0 ? 1 : 0] !== false && !tight(it, g) && rand('bike', it.x, it.z, g) < T.rackShare) out.push({ x: it.x + s * 0.24 * g, z: it.z + c * 0.24 * g, h: it.h + Math.PI / 2 + (rand('way', it.x, it.z, g) < 0.5 ? Math.PI : 0), color: COLORS[Math.floor(rand('colour', it.x, it.z, g) * COLORS.length)] });
  }
  return out;
}

export function createParkedBikes(ctx, { items, places }) {
  const list = placeParkedBikes(items), T = PARKED_BIKES;
  const crowd = createBicycleCrowd({ capacity: Math.max(1, list.length), lodDistance: T.near, maxDistance: T.max, castShadow: true });
  list.forEach((b, i) => {
    crowd.setScale(i, 0.95 + ((i * 37) % 11) / 100);
    crowd.park(i, b.x, places.groundY(b.x, b.z), b.z, b.h, b.color, b.dock ? 0 : 0.18 + ((i * 13) % 7) / 30);
    crowd.setOptions(i, people_bikeOptions(i + 7001, !!b.dock));
  });
  crowd.setCount(list.length);
  crowd.object.traverse((o) => { if (/-far$/.test(o.name)) o.castShadow = false; }); // a bike beyond `near` costs as much again in the shadow map
  ctx.scene.add(crowd.object);
  ctx.player?.setBikes?.({ crowd, list });
  return { crowd, list, update(dt, c) { crowd.update(0, c); }, stats: () => `parked ${crowd.stats()}` };
}
