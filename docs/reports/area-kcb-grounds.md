# area-kcb-grounds: the ground round the Kenmore Classroom Building

Status: FINISHED, 27 December 2026. One part of the job stayed open for want of sources: booths, gates and fences of the
OTHER car parks near Kenmore (last section).

## What was done
- `origin/area-fronts-kenmore` is merged in (campus-round-six was in already). The hotel's ground (everything west of
  x 757) is taken out again; area-hojo builds it.
- Garden of 2026: brick walk and diagonal, beds with stonecrops, coneflowers, tufts and tall grasses, two lawns, gravel, one
  great tree, low black rails. The four old benches are gone. No rule-made grate lies in it any more.
- Car park: outline, kerbs, bays, hatching, blue squares, planted strips, wall along Deerfield Street, guard rail towards the
  garden, black railing along the avenue, booth, gate with two arms, cabinet; parked cars stand in the drawn bays.
- Walk beside the building with its rail, forecourt on the alley with trees and hoops, Deerfield Street's sidewalk with its
  brick strip, the bike docks along the wall.
- This session: the booth is white timber with small panes and has no furnished room behind them; the stonecrops have separate
  heads; the strips are planted closer; walkers keep to the middle of the diagonal; what grows in the garden stops the player.
- Files: `src/kcb-grounds.js`, `tools/closeup/kcb_grounds.py`, `tools/streets/parts/kcb_grounds.mjs`, single lines elsewhere.

## Certain and estimated
See `refs/survey/kcb-grounds.md`. In short: places, sizes and heights come from air photos, records and lidar. Estimated or
inferred: the booth's walls and windows (after the same owner's other hipped booth), colours of the arms and posts, the
facing of the wall on Deerfield Street, the gravel's outline, single plants, the railing beyond its west end.
The walk beside the building is drawn level; in truth it is a double ramp of up to 0.4 m.

## Tests, on the final bake unless said
Exit 0: world, cover, collision, transit; robot `--near 780,75,60` and `--near 815,70,60`; `check_closeup --building way/316156068`.
Exit 0 on the bake before the last (the same but for the shape and solidity of the plants): sports, loading, steady,
facing, surface, land, rooms, river, levels, water, edge, occlusion, roadnet, people, life, meet, street_records,
robot `--check`, clear_lanes `--check`. The parts were run one by one, not as one `npm test`.

Exit 1:
| Test | Failure | Is it this branch? |
|---|---|---|
| test_traffic | BU Bridge: 1 vehicle stuck over 120 s | no: the base fails the same once its own data are baked again |
| test_traffic | Share, Kenmore: 50 ticks without a bus in range (seed 7) | fails here and not on the base with the test's own seed. Over seeds 1 to 9: 2 of 9 here, 1 of 9 on the base (baked again). No bus lane differs, only alley 911 by some centimetres; most likely chance, not proven |
| test_flow | 4 turns over sidewalks: lanes 2392, 2741, 3433, 3434, all outside the border | no: the same on the base, baked again |
| test_doors | 21 doors out of reach | no: the same 21 on the base |
| test_interiors | way/1189678818 and way/29591283 missing from the index | no: `npm run interiors` refuses both on the base as well, once `npm run buildings` has run there |
| streets:check | railings, bus_stops, 3.28 million quads of 2.8 allowed | no: the base has the same faults |

**For the lead:** `npm run interiors` stops with "way/29591283 no entry" and "way/1189678818 wash room outside the building"
and then writes nothing. It is the new fronts of the western avenue against older insides. `--fine --jobs 3` writes the
other 329 and leaves these two out. `tools/closeup/detail-baseline.json` is out of date for about 69 other buildings; only the line of
way/316156068 was changed here.

## Budgets
One picture each, 18:00, high, headless, just after arriving (before `keepBudget` settles). Base: campus-round-six.
The crowd differs between the runs, and area-fronts-kenmore is in the second column too.
| View | before | after |
|---|---|---|
| (850, 100) to the west | 66 calls, 479,003 | 69 calls, 477,292 |
| (1010, 112) to the west | 65, 383,167 | 65, 431,416 |
| (845, 97) to the north-west | 64, 442,817 | 65, 444,002 |
| (770, 97) to the east | 60, 256,871 | 60, 256,000 |
| (820, 103) into the car park | 51, 166,803 | 46, 171,638 |

The first is over 450,000 before and after. The second grew by 48,000 but stays under; how much of that is the crowd,
the fronts or this ground was not taken apart. The building with this ground: 1,367 main and 1,052 detail triangles; plants 9,600 from afar,
2,900 more close up.

## Bakes the merge needs
ground:patch, buildings, interiors (see above), collision, roadnet, records, cover, streets. No file regenerated here is committed; under public/ the branch differs only by what the merge of area-fronts-kenmore brought (its building-models.json beside the older glb), so `buildings` has to run before anything is tested.

## Not done
- **The other car parks near Kenmore.** The session's network let no map or photo service through. Notes, snapshots and
  a web search show no booth, arm, pay machine, board or course of a fence at any of them, so none was made up. The list
  with what is known of each is in the survey note.
- For the same reason there was no new comparison with photographs; the pictures were held against the build sheet.
- Price board and pay machine at this car park: none seen, none drawn. Levels of the walk and of Deerfield Street.
