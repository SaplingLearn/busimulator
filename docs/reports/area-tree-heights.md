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

## Certain and estimated
- Certain (drawn triangles, lidar places): the level of the ten trees; everything the check measures.
- Estimate: how far a trunk steps aside for a rail (0.45 m) or a crown over a parapet (0.35 m); the bank's soil as one height, 0.3 m (0.19 to 0.36).
- NOT RESOLVED: whether the three signs at the footbridges hang on the bridge; whether the canopy at Warren Towers is too deep or the
  city's tree places are out (moved by 0.2 to 0.7 m, one by 2.5 m).

## Tests (after the bakes below, in parts that ran side by side)
Every part of `npm test` was run. Exit 0: world, cover, sports, loading, steady, facing, surface, land, **tree_heights**, rooms, river, levels,
water, collision, edge, occlusion, transit, roadnet, people, life, meet, street_records, robot --check, clear_lanes --check.
Exit 1, four, and none of them comes from this branch's code:

| Test | What | On untouched `campus-round-six` |
|---|---|---|
| `test_doors` | doors without a free spot before them | the same doors fail once the buildings are baked from its own sources |
| `test_interiors` | way/1189678818 (2 checks), way/1189253161 (1) | the same three, likewise |
| `test_flow` | turns 2392, 2741, 3433, 3434 not off the sidewalks | the same four, once `roadnet` is baked again there |
| `test_traffic 5` | BU Bridge, one car stuck on lane 666 | passes with the default seed 7, fails on the same lane with seeds 9 and 10 (of 7 to 12). The test reads only ground and road network; mine differs by centimetres in 14 lanes because it was baked after the new records |

`npm run interiors` exits 1 and writes nothing: way/29591283 (lift out of reach, no entry), way/1189678818 (a wash room outside the building).
This branch changes nothing it reads, but it was not run on the untouched branch. So the insides tested are the committed ones.

Robot, `--near` x,z,60: -690,-275, 300,50 and 80,-150: exit 0 each, "nothing of the worst kind".

## Budgets (high, 18:00, software drawing, one frozen picture each; buildings baked alike)
| View | Before: calls, triangles | After |
|---|---|---|
| Kenmore, looking west | 67, 281,308 | 67, 270,527 |
| Warren Towers, looking east | 68, 419,776 | 68, 404,700 |
| Marsh Plaza | 71, 435,945 | 71, 431,610 |
| BU Bridge junction | 64, 433,298 | 63, 410,922 |
No new draw call and no work per frame. (Up to 71 calls is over the 62 aimed at, before as after.)

## Bakes the merge needs
In this order: `buildings`, `ground:patch`, `collision`, `roadnet`, `records`, `cover`, `beyond`, `streets`; `interiors` once it runs again.
`collision` must come before `roadnet`: the other way round the lanes are cleared against old walls. Until `buildings`, `records` and
`beyond` are baked `test_tree_heights` fails. No generated file is committed.

## Not done
- Four parking signs of Lansdowne Street and one lamp near (973,128) found no free place within 4.5 m and are left out.
- Crowns still reach into awnings and walls, as before; only trunks were looked at there.
- Shrubs and litter of the close tier are checked only roughly (see "The check").
- A self-sown tree at (-668,-245) stands on Buick Street's brick sidewalk, at the right height; it may be one of the listed ones twice.
- Looked at in the browser: the north court by day, at night and from the air, Warren Towers, the hotel at Kenmore, the parkway's
  wall, the chapel footbridge, the arena's beds, the traffic circle. Not compared with new photographs.
