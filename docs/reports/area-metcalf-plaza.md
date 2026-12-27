# area-metcalf-plaza: the plaza in front of the Metcalf Center

Finished. Build sheet with sources and confidence: `refs/survey/metcalf-plaza.md`.

## Done
- Raised beds, solid, all from one PLAN in `src/metcalf-plaza.js`: four stepped lawns in pale walls 0.71 m high with seats 0.45 m high let into both
  long sides, two long beds by the avenue with four big trees standing in them, two small beds at 580, the long dark seat on the east bed.
- Brick with single dark bricks, pale slabs and twelve trees in open squares at the east side, the flush line where there is a low step in truth.
- "Explosions" on its measured place and at its size: block 1.75 m, top 7.6 m (it stood 3.2 m high).
- The two bunches of globes at the west side (new lamp look `cluster`), lamps on the lawns at the soil's height, three pairs of bins, the bike
  station along the west bed instead of across the plaza. People sit on the seats and stand about.
- Rules no longer invent benches, yard units or pallets here. No sign was made: the map pillar is that of area-campus-maps.

## Certain and estimated
Measured (lidar 2021, air photos 2019 to 2025): outlines, heights, seats, tree places and heights, the sculpture's block and height, lamps, bins, slabs.
Estimated: colours, wood of the long seat, number of globes and bars, joints, the line of the docks (no photo shows them).
NOT RESOLVED: all tree kinds, what grows in the small beds, the form of the lamps on the lawns. **No picture at eye level was seen**: Wikimedia, the
university's pages and the state's tile service are blocked from the cloud session, so the check against photos was made from the air only.
The west bed's long seat was there until 2023 and is gone in the photo of 2025: left out.

## For the merge
- **`origin/area-tree-heights` is merged into this branch**: trees and lamps in the beds need its `soilY()`.
- Bakes, in this order: `ground:patch`, `buildings`, `collision`, `records`, `cover`, `beyond` (records and beyond for area-tree-heights), `streets`.
  This branch needs no `roadnet` and no `interiors`.
- Conflicts to expect, all "keep both": questrom-walks and kcb-grounds in `src/street-records.js` (benches: `realBenches(...).filter(metcalfBench)`);
  kcb-grounds in `src/furniture/bike_docks.js` (the same `known()` twice: keep one) and `tools/bake_cover.mjs`; fronts-centre in `yard_things.js`.
- Tried with area-questrom-walks merged: its sidewalk and this plaza are one brick, no seam. Without it the sidewalk stays pale concrete.

## Tests (every command of `npm test`, one by one)
Exit 0: world, cover, sports, loading, steady, facing, surface, land, tree_heights, rooms, river, levels, water, collision, edge, occlusion, transit,
roadnet, people, life, street_records, robot --check, clear_lanes --check; meet, traffic 5 and flow with the committed `roadnet.json`.
Robot near (592, 125), 45 m: exit 0, nothing of the worst kind; its two open places here are the building's own glazed entrance at (611, 148).

Exit 1, and not from this branch:
- `test_doors`: 21 of 510 doors, the same number on untouched campus-round-six.
- `test_interiors`: 3 of 6688 (`way/1189678818`, `way/1189253161`) after `npm run buildings`; it passes with the committed models. `npm run interiors`
  then stops with errors in `way/1189678818` and `way/29591283` and writes nothing. Untouched campus-round-six gives the identical `facades.json`
  after `buildings`, so its models and insides disagree already. The two bakes were not run to the end there.
- After a new `npm run roadnet`, `test_flow` (4 turns over a kerb) and `test_traffic` (one car stuck at the BU Bridge) fail, on untouched
  campus-round-six too. With that new network `test_meet` failed once here (0.6 s inside a car) and passed there.
`npm run build` was not finished: it was stopped after 60 s while baking.

## Budgets (high, software drawing, after settling; most triangles / calls)
| View | before | after |
|---|---|---|
| west side, 13:00 | 256,003 / 55 | 295,449 / 54 |
| across the plaza to the west, 19:00 | 366,434 / 67 | 428,577 / 71 |
| avenue at Blandford, east, 18:00 | 364,401 / 65 | 385,235 / 65 |

The first pictures after arriving in the second view reach 471,000. Metcalf's main mesh grew by 894 triangles, its detail tier not at all.

## Not done
The plaza's real slope (0.5 m) and the low step; the step down to the yard east of the building; the walls of 580 and its terrace.
