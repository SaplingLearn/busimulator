# area-river-slope: the slope down to the parkway and the river

FINISHED on 27 December 2026. `campus-round-six` (7955774) is merged in. Sources, notes and docs only: nothing baked here is committed.
Why the levels are what they are, with sources: `refs/survey/river-slope.md`.

## What was done
- **The merge.** The teammate's river bridges, water, viaduct, nets, cover, insides and the town round the map are kept; the low ground is carried into them:
  see-through fences follow it (`K.sheet` in `mesh-kit.js`), piers and columns stand on it, the banks and bridge piers outside the map reach the lower
  water (`src/streets/water-level.js`, pure, for the worker of `beyond.js`).
- **The boathouse's inside** stands 1.95 m lower like its outside. The file counts from the house's own ground and carries `down`; `src/interiors-data.js` lets
  it down. `facades.json` is recorded before a house is let down.
- **Heights over the ground there** now count for walkers (`people-sim.js`: down by the river they took no notice of any wall), for `clear_lanes.mjs` and `test_flow.mjs`.
- **Faults found in the pictures and mended:** the lane's paving ran down the grass slopes; `river.json`'s coarser river washed over the shore by up to 4 m
  and opened the ground there (a pale strip along the soft banks, a white gap at x 1103); a black bar over the water for whoever stands low at the shore;
  a hole at the freight track's abutment and a guard rail that climbed it; a second set of rails round the foot of the Silber Way stair; leaves lying
  across the edge of the wall; ivy in rows.
- **Fewer triangles:** no painted layer under one that covers all of a cell, pieces of the level joined again (`src/land.js`).

## Certain and estimated
Certain (federal lidar of 2021): the heights of parkway, path, slopes and shore. Estimated: the height of both footbridges' decks, the wall's height above the
lane (about 1 m too high seen from the road, because the campus is drawn level), what is green where the map names nothing, where ivy grows. NOT RESOLVED:
the list at the end of the survey note.

## Tests
All 27 commands of `npm test` were run at the end, three at a time, after baking buildings, collision, roadnet, records, cover, beyond, streets and the
boathouse's inside. 23 exit 0; 4 exit 1:

| Test | What fails | On `campus-round-six` without this branch |
|---|---|---|
| `test_doors` | 21 of 510 doors | the same 21, with its files as committed |
| `test_flow` | 4 turns over a sidewalk (lanes 2392, 2741, 3433, 3434) | the same 4 once its road network is baked again |
| `test_traffic 5` | one car stuck at the BU Bridge | the same once its road network is baked again |
| `test_interiors` | way/1189678818, two doors | the same once its buildings are baked again |

With `roadnet.json` and `street-records.json` as committed on `campus-round-six`, no check of `test_flow`, `test_traffic 5` or `clear_lanes --check` failed on this branch.
- Robot: `--check` exit 0. `--near`, exit 0, nothing of the worst kind: 80,-165 (chapel), 572,-106 and 560,-95 (Silber Way), -230,-226 (boathouse),
  -268,-195 (bridge stairs), -330,-205 (freight bridge), 1000,-112 (east end). `test_river` walks both footbridges both ways.
- `streets:check` exits 1 with the base's own two faults (size of the railings' file, bus stops).
- `check_closeup.py` exits 1: 71 times "detail tier grew" and nothing else. I take it for the baseline that was to be written again after the last merge; the base was not run.
- Looked at: about 50 pictures by day, 6 at 21:00, at the bridges, stairs, boathouse, wall, slopes, both ends and from the air. Headless, software drawing.

## Budgets (high, first picture; triangles and draw calls)
| View | Before | After |
|---|---|---|
| Kenmore, 18:00, looking west | 448,911 | 449,134 |
| Parkway by the chapel | 237,149 / 51 | 278,026 / 53 |
| River path, east end | 351,809 / 50 | 428,104 / 52 |
| River west of the bridge | 363,045 / 52 | 421,916 / 56 |

Draw calls at Kenmore were 68 on both, over the 62 of the budget before this branch too. Far tier of the river's structures: 59,640 before, 59,006 after (limit 60,000).

## What the merge needs
`npm run buildings`, `collision`, `streets`, then `python3 tools/make_interiors.py way/29786804`. `cover` and `beyond` were run too.
- `roadnet` and `records`: the committed ones do; baking them again brings the two traffic failures above, with or without this branch.
- `make_interiors.py` for all buildings stops with errors at way/29591283 and way/1189678818 when `facades.json` is baked again. The changed rows are those of buildings
  other branches worked on, not the boathouse's. Here `facades.json` was put back as committed, and it is not part of this branch.

## Not done
- The campus's own fall to the river (0.7 to 1.4 m at Bay State Road, Back Street and the lawn), Cambridge's bank and the parkway east of x 1103: they need a general height field.
- Some boughs hang 2.2 to 2.5 m over the slopes, where the ground rises under a tree.
- Nothing was tried on a real graphics card.
