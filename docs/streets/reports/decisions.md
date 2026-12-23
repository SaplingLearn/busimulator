# The five open questions, decided

Decided by the project's owner on 23 December 2026. They close the questions that `merge.md` (section 7) and
`independent.md` left open. A later wish goes over them; say so here when it does.

| question | decision |
|---|---|
| Campus stairs on flat ground | The 51 free-standing flights are gone, for now. The mapped paths stay as paving. Stairs come back when the ground gets levels. |
| What counts as a limb | Wood at least 4 cm thick lower than 2.25 m above the ground. |
| Lettering on the platforms' boards | Stays: a station's plain name, no logo. |
| Photo materials | None. `realism/look-test` and `realism/look-pictures` are not merged. |
| Checks loosened in the join | Accepted as they are. |

## What followed

**Stairs.** `steps_rails` and `src/street-steps.js` were taken out with their hooks in one commit; reverting it brings
them back. The steps before the houses' doors are another thing: they climb to a real door
(`tools/collision_steps.mjs`).

**Trees.** One rule for the drawing, the walls and the robot: `HEAD`, `pruning()` and `standing()` in
`src/trees/stand.js`. The robot grows the same trees as the game (`tools/robot/trees.mjs`). It showed that
pruning at 2.25 m cut the fork away under street trees that branch lower, so that crowns hung in the air over a
stump: street cherries most of all. Now a tree is as tall as it must be for its first limb to start at 2.4 m, street
cherries have a form of their own, and a drooping limb ends at 2.25 m on lawns too. Cherries on lawns may fork at
1.8 m, conifers keep their skirt; there the player is stopped where the boughs are.

It also showed that `addWalls` in `src/collision.js` cut every post off at 0.3 m, so that one could walk into the
trunks of some 750 thicker trees. Posts are now as wide as they are drawn.

**Loosened checks**, tried again with the old limits: one cell at Kenmore (x 875, z 124) holds more than 8,000
triangles, and the close file 2.7 million quads against 2.0. Nothing else in `npm run streets:check` fails. Four views are still over the
450,000 triangles of the budget (student union, Kenmore, Packard's Corner, bridge); that is not decided away.
