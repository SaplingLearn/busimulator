// At which height a tree stands, and how wide it may grow beside a road that runs through the air. One rule for the game
// (src/world-start.js), the robot's world (tools/robot/world.mjs) and tools/test_tree_heights.mjs. Pure: no three.js, no DOM.
//
//   standTrees(trees, decks)   sets t.y: the ground there (src/streets/decks.js standY: low ground, the noise bank, a bridge people
//                              walk on, else the street under a deck) and the soil of a raised bed on it. A crown at the height
//                              of a deck ends at the deck's side (t.w), as it does at a wall; t.tight: and is drawn as narrow as that
//   intoDeck(t, decks)         { over: metres the crown reaches into a deck, gap: metres from the trunk to it, leg } or null
import { atOnce } from './baked.js';
import { soilY } from './raised-beds.js';

const LEAF = 0.35, LEAST = 2.2; // m: how far twigs may reach over a parapet; the narrowest crown (a little less than treeAt() of src/trees/place.js gives)
const WALKED = 2.2, OVER = { bridge: WALKED, footbridge: WALKED, landing: WALKED, footramp: WALKED, stair: WALKED }; // m over a deck that no crown reaches into: where people walk their height, else the parapet's
const q = {};
export function intoDeck(t, decks) {
  let worst = null; const R = t.w / 2, y0 = t.y + Math.min(t.h * 0.34, 4), y1 = t.y + t.h, mid = (y0 + y1) / 2, half = (y1 - y0) / 2;
  for (const l of decks.legs) {
    decks.on(l, t.x, t.z, R, q); if (!q.hit) continue;
    const p = l.st[q.i], gap = Math.max(0, q.u < 0 ? -q.u - p.l : q.u - p.r), open = decks.isOpen(l, q.s);
    let r = 0; for (let y = open ? q.top - l.thick : t.y; y <= q.top + (OVER[l.kind] ?? 0.8); y += 0.2) { const v = (y - mid) / half; if (v > -1 && v < 1) r = Math.max(r, R * Math.sqrt(1 - v * v)); }
    if (r > gap && !(worst && worst.over >= r - gap)) worst = { over: r - gap, gap, leg: l };
  }
  return worst;
}
export const standTrees = (trees, decks) => atOnce(standSteps(trees, decks));
/** The same, for inSteps() (src/baked.js). */
export function* standSteps(trees, decks) {
  for (const t of trees) {
    yield;
    t.y = (decks ? decks.standY(t.x, t.z, 0) : 0) + soilY(t.x, t.z);
    if (!decks || t.kind === 'shrub') continue;
    const d = intoDeck(t, decks); if (d && d.over > LEAF) { t.w = Math.max(LEAST, 2 * (d.gap + LEAF)); t.tight = true; }
  }
  return trees;
}
