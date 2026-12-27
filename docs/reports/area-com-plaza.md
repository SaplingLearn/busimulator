# The plaza and lawn in front of the College of Communication

Finished 27 December 2026. Survey, sources and open questions: `refs/survey/com-plaza.md`.

## What was done
- **The fountain** (granite, Edward Monti, 1976), the largest thing on the lawn and missing in the game until now: 19 blocks and 2 hollow squares
  on a paved square, basin with a broad rim, water, three granite benches round it.
- **The banks**: between the south walk and the building the grass falls 2.3 m to the basement. They are cut into the ground, with the basement's wall,
  windows, a rail and hedges. The painted strip and rail that stood in for them came out of `tools/closeup/cummington.py` (the one change to the building's own module).
- 15 trees at their measured places, heights and widths, instead of the ten by rule; mulch beds, hedges, shrubs, low plants.
- 21 lawn chairs in six colours, four red round tables, six granite benches. People sit on all three kinds.
- The armillary sphere moved into its round bed (it stood where the fountain is). Two low walls, two boulders, two more lamps, three made-up lamps gone.
- A plain red sign pillar at the avenue's walk, without words. `area-campus-maps` has no pillar here; its kind may replace `pillar()` in
  `tools/closeup/com_plaza.py`.

New: `src/com-plaza.js`, `src/com-banks.js`, `src/furniture/lawn_chairs.js`, `tools/closeup/com_plaza.py`, `tools/streets/parts/com_plaza.mjs`,
`tools/streets/parts/lawn_chairs.mjs`, `tools/test_com_plaza.mjs`. Everything else changed by single lines.

The brief has the ends the wrong way round: Hinsdale Mall is on the west, the way past the laboratory building on the east.

## Certain and estimated
Certain (air photos of four years and lidar): outlines, walks, beds, fountain plan and heights, banks, benches, walls, tree places and sizes, lamps.
Medium: the sphere's bed, the evergreen, number and grouping of the chairs. Estimated: all colours, tree forms, where the fountain's water falls, how many red
tables are left today, most of the rail, the basement windows.

**No photograph at eye level was seen.** This session's network lets no photo site, university page or Commons through; the air photos and the lidar came from
open S3 stores, the texts as search extracts. So the last check of the brief, against photos from the ground, is NOT done: someone who can open
them should look at the fountain first (finish, water) and at the chairs' colours.

## Tests (after a full bake of what is downstream)
All 27 commands of `npm test` were run one by one, in three groups side by side.
- Exit 0: 25 of them, the robot's `--check` among them. `node tools/test_com_plaza.mjs`: exit 0.
- Exit 1: `test_doors` (21 doors) and `test_interiors` (3 checks). On `campus-round-six` with its buildings and collision baked afresh both fail with
  exactly the same lines, none of them at this building. `npm run interiors` was tried
  afterwards: after 10 minutes it stopped with "2 building(s) with errors, nothing written", so the insides are still the committed ones, and both tests
  gave the same lines again. Whether that bake also stops on `campus-round-six` was NOT checked; the lead should run it there.
- `test_cover` fails on that freshly baked start branch too (one tree at 181.5, 121.9) until `npm run cover` is run again; here it passes.
- Robot, `--near 420,97,45`: exit 0, nothing of the worst kind, nothing open on the plaza (two explained places at the old porch).

## Budgets (high preset, headless, one frame)
| view | before | after |
|---|---|---|
| from the avenue, looking at the lawn, 13:00 | 43 calls, 115,763 | 54 calls, 180,586 |
| from the crossing of the walks, 13:00 | 53, 140,736 | 60, 160,532 |
| over the fountain, 13:00 | 56, 173,303 | 59, 198,845 |
| from the air, 13:00 | 52, 206,045 | 59, 227,273 |
| from the corner of Hinsdale Mall, 18:00 | 53, 217,268 | 60, 251,050 |
| east of the fountain, 18:00 | 62, 253,575 | **69, 299,556** |

The last view is over the 62 draw calls. Counted by batch in that view, the plaza's own things add none; the difference was people drawn near and far with
their shadows, who now sit there, against bicycles in the other picture. Triangles stay far below 450,000. Not measured while the game runs, nor on a graphics card.

## Bakes the merge needs
`npm run buildings`, `interiors`, `collision`, `cover`, `streets`, in this order. `ground:patch` was run and changes nothing. Nothing under `public/` and not
`tools/interiors/facades.json` is committed.

For the merge: `src/ground.js` and `src/markings.js` call `sinkBanks` beside `sinkFlat`, where `area-river-slope` works too; both calls are needed. The banks are not in
`src/land.js` on purpose, as that branch rewrites it. `wallAt` in `src/ground-paving.js` leaves out this zone, or the sidewalk runs up to the fountain.

## Not done
- The party lights the college writes about: where they hang is not known. The lawn is dark at night but for its lamps.
- The banner on the lawn, bike racks, bins: not found in any source reached.
- The walks across the lawn keep the map's width, 2.2 m; the photos show 2.6 to 2.9 m.
