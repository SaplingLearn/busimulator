# Warren Towers as it stands today: finished

Branch `area-warren-today`, on top of `campus-round-six`. Tower A (east) is new, B (middle) is in its wrap with scaffold and hoist,
C (west) is old, and the podium stands in scaffold and net behind a covered walkway. One word a tower: `STATE` in
`tools/closeup/warren_works.py`. What to do at each change of state: the table in `refs/survey/warren-today.md`.

## Done in this last stretch

The model was complete in the source; it had not been baked, looked at or tested. That turned up these faults, all corrected:

- Tower B glowed all over at night. Its sheets had "canvas" in their name, which the glass shader lights like an awning. Now dark, with dim
  patches at the stair bays. The patches first showed furnished rooms behind them; they are plain glows now.
- The posts of the walkway and of the works did not stop the player: too slim for the collision bake. They are 9.6 cm now.
- People on Cummington Mall West walked in the road, because the scaffold took most of a pavement 1.7 to 2.1 m wide. The scaffold there is
  0.62 m deep and the walk line runs between it and the kerb.
- A cyclist was wedged between the red skip and a street tree. The skip is shorter.
- Fence, skips, office and hoist legs on Cummington Mall floated 15 cm over the road.
- Over the doors in the alley one saw the sky through a slit in the wall (older than this work).
- Net and wrap are a little lighter, so their folds and tubes can be seen.

## Certain and estimated

- Certain (sources in the survey note): which tower is in which state, wrap, net, hoist, walkway along the whole front, order of the shops.
- ESTIMATE: nearly all sizes, the places of the yard's pieces, number and colour of lamps, width of the hoist's landings, depth of the west scaffold.
- Not as in truth: Cummington Mall is shut to through traffic; the model keeps its lane open.

## Tests

Every part of `npm test` was run by itself on fully baked data, three at a time, with its own exit code. "Before" is
`campus-round-six`, baked afresh from its own source on the same machine.

| Test | Exit code | Before |
|---|---|---|
| world, facing, collision, occlusion, people (3 seeds), roadnet | 0 | people and collision 0, the others not run |
| cover, sports, loading, steady, surface, land, rooms, river, levels, water, edge, transit, life, meet, street_records, robot `--check`, clear_lanes `--check` | 0 | not run |
| flow | 1: four turns touch a sidewalk or island | 1, the same |
| doors | 1: 21 of 510 front doors have no free spot before them | 1, the same |
| traffic | 1: one car stuck over 120 s at the BU Bridge | 1, the same |
| interiors | 1: way/1189678818 (two doors), way/1189253161 (one door) | 1, the same |
| check_closeup, all buildings | 1: 70 buildings over the old detail baseline | 1: 71, Warren among them |
| check_closeup, Warren only | 0 | |
| robot `--near 285,60,45` (front) and `--near 285,96,45` (alley) | 0 | alley 0 |

So **`npm test` as a whole does not pass**, before or after: the four failures are older than this work and none is at Warren.
Near Warren the robot lists the same seven places as before (three tree limbs, four spots on neighbouring buildings).
The full check_closeup run was made before the last small changes; the Warren-only run after them.

## Budgets (high)

| View | Before | Now |
|---|---|---|
| Blandford, east, 18:00 | 65 calls, 355,097 triangles | 61, 338,809 |
| Blandford, west, 18:00 | 67, 428,874 | 68, 442,180 |
| avenue from the north-east, 18:00 | 68, 424,785 | 71, 437,190 |
| avenue from the north-west, 18:00 | 64, 401,899 | 64, 401,128 |
| across the avenue at B, 18:00 | 56, 207,472 | 60, 225,512 |
| in the walkway, east end, 18:00 | 72, 421,432 | 72, 430,721 |
| in the walkway, west end, 18:00 | 66, 361,910 | 64, 354,459 |
| from the air, north, 18:00 | 57, 326,906 | 57, 328,094 |

All under 450,000 triangles. Several views are over the 62 draw calls, as they were before; the most added is 4. Part of each difference is
other people in the picture. The views that are not Blandford were measured before the last small changes (skip, patches).
Warren itself: main 10,722 triangles (was 10,040), detail 14,926 (was 28,442), close 1,364 (was 1,190).

## For the merge

- Bake, in this order: `buildings`, `ground:patch`, `collision`, `roadnet`, `records`, `cover`, `streets`. No regenerated file is committed,
  `tools/interiors/facades.json` (written by `buildings`) included.
- `npm run interiors` writes nothing at present: way/29591283 has no entry, also on `campus-round-six` baked afresh, and
  way/1189678818 has a wash room outside its walls. Warren has no inside, so nothing here depends on it.
  `python tools/make_interiors.py --fine --jobs 4 <refs>` writes the sound ones; `--jobs` makes the bake several times faster.

## Not done

- No second look at the photographs: this machine's network does not reach bu.edu. The review was made against the survey note, which
  was written from them. Colours of wrap and net are the first thing to hold against a photo.
- Kenmore was not measured (nothing of this is drawn there).
- Nothing was seen on a real graphics card, only with software drawing.
