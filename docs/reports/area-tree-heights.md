# Trees and street things at the right height

Branch `area-tree-heights`, from `campus-round-six`. Survey note: `refs/survey/tree-heights.md`.

## The ten trees at Student Village I
None of them belongs on the court above. Six stand on the planted bank round the north court, four on Buick Street's
sidewalk, 4.3 to 4.9 m under the south court. `standY` had already let all ten down with the ground; what was wrong was the bank: its
soil is built with the building and lies up to 0.36 m over the ground, so five of the six trees and five lamps were sunk in it. The bank
is missing from the `buildings-*.glb` that is committed: it is older than its sources (`tools/closeup/stuvi_grounds.py`).
Look at the place only after `npm run buildings`.

## Causes found and what was done
| Cause | Where | Now |
|---|---|---|
| Nobody knew the soil of beds built with a building | StuVi's bank and the bed by the steps, four beds at the arena: 10 trees, 5 lamps, 1 pallet | `src/raised-beds.js`, asked by trees, lamps and the close tier; furniture keeps out |
| Lists know no height, `standY` took the deck | three sign posts stood on footbridge stairs and decks | `beside()` in `src/streets/decks.js`: on the ground beside them |
| The bake of the close tier did not know the noise bank, nor the decks when it placed furniture | whole map | `tools/streets/site.mjs` uses the same decks as the game |
| Only the turnpike's bank kept things out, no other ramp | two yard things in the side of the Charlesgate flyover's ramp | `banked()` covers every flyover's solid part |
| Awnings, eaves, stoops and the ballpark's field are no solids | trees and lamps up through awnings, signs and yard things in the ballpark | `npm run records` looks at the models (`roofs()` in `tools/heights.mjs`): 11 trees, 14 lamps, 21 signs changed |
| Rails and stone wall of the parkway are laid out without the trees | 13 trees, 2 lamps in them | `src/streets/parkway-sides.js`: a step behind |
| Crowns ignored decks | 10 crowns through the flyover at the circle, Charlesgate, the river bridge, the freight bridge | the crown ends at the deck's side (`src/stand-height.js`) |
| The town outside did not know the map's own houses at its edge | 23 trees in those houses or their porches | `tools/bake_beyond.mjs`; 7,228 trees instead of 7,459, 3,178 lamps instead of 3,219 |
| Single ones | a bus shelter round a lamp, a lamp in the cutting's parapet, a parking line out over Buick Street, three cabinets on stoops | each at its rule |

No tree or shrub of the walkable map stands on a roof, a parking deck, the viaduct, or in the cutting; none did before either.

## The check
`tools/test_tree_heights.mjs`, 23 s alone, in `npm test`: about 35,000 trees, shrubs, hedges, lamps, posts and pieces of furniture and the
close tier's things against the drawn triangles over and under them, not against the rule that placed them. Limits: 0.2 m of tolerance;
in the close tier only sunk things and those over 1.6 m off are found, and nothing within 1.5 m of a cell's edge is looked at.
One known entry: the bollards before the School of Theology are drawn twice (model and furniture), at the same height.
