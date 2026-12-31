// E at one of the signposts (src/furniture/fingerposts.js) or of the map tables on the sidewalks (src/furniture/campus_maps.js) opens
// the view from above. One offer for all of them (player.setInteract): on foot, within REACH, and only where E has nothing else to do.
//
//   player.setInteract(createMapPosts({ player, systems, ready, open }))      src/overview.js
export const REACH = 1.8;      // m
const LEVEL = 1.5, LAST = 50;  // m: no higher or lower than this; and its distance counts that much more, so doors, people, trolleys and cars come first
export const MAP_HINT = 'E · look at the map';
export const isMapPost = (it) => it.t === 'fingerpost' || it.t === 'campusmap';

export function createMapPosts({ player, systems, ready = () => true, open }) {
  let posts = null, d = 0;
  /** m to the nearest that is close enough, or -1. */
  function near() {
    if (player.indoors || player.flying || player.car || player.rideState || !ready()) return -1;
    posts ??= (systems.streetFurniture?.items ?? []).filter(isMapPost);
    const p = player.position; let best = REACH, any = false;
    for (const it of posts) { const m = Math.hypot(it.x - p.x, it.z - p.z); if (m < best && Math.abs((it.y ?? p.y) - p.y) < LEVEL) { best = m; any = true; } }
    if (!any) return -1;
    for (const b of systems.parkedBikes?.list ?? []) if (Math.hypot(b.x - p.x, b.z - p.z) < best) return -1; // a bike stands nearer: that is what E is for
    return best;
  }
  return {
    get hint() { d = near(); return d < 0 ? '' : MAP_HINT; },
    get distance() { return LAST + Math.max(0, d); },
    act() { if (near() < 0) return false; return open() !== false; },
  };
}
