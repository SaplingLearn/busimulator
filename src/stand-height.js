// At which height a tree stands. One rule for the game (src/world-start.js), the robot's world (tools/robot/world.mjs) and
// tools/test_tree_heights.mjs. Pure: no three.js, no DOM.
//
//   standTrees(trees, decks)   sets t.y: the ground there (src/streets/decks.js standY: low ground, the noise bank, a bridge people
//                              walk on, else the street under a deck) and on it the soil of the raised bed it is planted in, t.up
export function standTrees(trees, decks) {
  for (const t of trees) t.y = (decks ? decks.standY(t.x, t.z, 0) : 0) + (t.up ?? 0);
  return trees;
}
