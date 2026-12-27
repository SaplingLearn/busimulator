# area-fronts-kenmore: report

Finished 27 December 2026. Package P4 of the bare fronts: Kenmore and Bay State east, without the former hotel, Questrom and the ground round
the classroom building. Code: `tools/closeup/fronts_kenmore.py`; sources and what was seen: `refs/survey/bare-fronts-kenmore.md`.

## What was done

On the other computer: Kilachand Hall, The Towers, 580 Commonwealth Avenue, the bank on the wedge, the classroom building, the corner and doors
of the student services building, 655 Beacon Street, the back of the Buckminster, the corner door at Raleigh Street.

In this session:

- `campus-round-six` merged. Of the sources only CLAUDE.md conflicted; both rows are kept. Files under public/ are that branch's.
- **Walls dressed twice.** `bare_walls.py` also dressed the east side of 655 Beacon Street and the Brookline Avenue side of 552
  Commonwealth Avenue: two gas meters, two sets of electric meters, extra doors. Our things there are gone, `bare_walls.py` has those walls.
- **A hedge across the main doors of the student services building.** The street bake did not take the glazed doors of
  `F.entrance()` for doors. Their glass is now called `glass_door` (same colour, same room behind it), so hedges and gardens leave a way.
  This is in `fronts_kit.py` and helps every other fronts job.
- Stray pale marks on the walls of The Towers, the student services building and 580: ends of sills the generator had left in the close tier.
- 580: pale piers divide the long black shop glass, as the photograph shows a pale foot of two storeys.
- Kilachand Hall's main doors, and the other new pairs, are lit every evening. Before, the game drew lots and Kilachand stayed dark.
- The bank's small door on the lane stood behind a skip; it moved to the other end of the wall.

Nothing of the hotel was changed (`hojo`, `hojo_grid`, `lobby`, `front_block`). `area-hojo` took those functions out of this file: at the merge
take its deletion and keep our changes in the other functions.

## Certain and estimated

The order of things on the photographed fronts is seen. Every size, and the number of 580's piers, is an estimate by eye. The
backs, the lane, and the place of the bank's public door are estimates. NOT RESOLVED items are listed building by building in the survey note.

## Looked at

At eye height near and far, by day (13:00) and at night (21:00), and from 60 and 70 m up. The comparison with photographs was against the
written survey note; the photographs were not opened again in this session.

## Tests

Every test of `npm test`, run on its own (three at a time) on the final code and fresh bakes.

| Test | Exit code |
|---|---|
| world, cover, sports, loading, steady, facing, surface, land, rooms, river, levels, water, collision, edge, interiors, occlusion, transit, roadnet, people, traffic, life, meet, street records, clear_lanes --check, flow | 0 |
| `test_doors` | **1**: 21 front doors have no free spot before them |
| `robot --check` | **1**: thrown at -755, -292 |
| `npm run streets:check` (not in `npm test`) | **1**: railings and the bus stops over their limits |

The three that fail also fail on `campus-round-six` as committed: the same 21 doors, the same throw, the same two parts. So `npm test` stops at
`test_doors` on both branches.

The robot near the fronts (`--near 755,85,165`): exit 0, nobody trapped, thrown or through a wall. The two new places it names on our
fronts, a post of the classroom building's porch (753, 83) and the pier at 655 Beacon Street (742, 186), do stop the player; it brushes their edges.

`check_closeup.py --area fronts_kenmore`: exit 1, five faults, none in code this job may change or added: four `deck_black` pieces of the hotel
(area-hojo) and the detail tier of `way/485214630`, 544 triangles with and without this branch (its signs).
`--area fronts_first`: exit 0.

## Budgets

High preset, headless, one whole frame soon after arriving. "Fresh" is `campus-round-six` with its buildings, collision and
streets baked again; its committed files are older than its sources.

| View | Committed | Fresh | This branch |
|---|---|---|---|
| Avenue at the bank, west, 18:00 | 437,601 / 70 calls | 469,873 / 70 | 468,838 / 70 |
| Kenmore busway, west, 18:00 | 418,736 / 68 | 441,905 / 68 | 444,590 / 68 |
| Kenmore busway, east, 18:00 | 310,811 / 58 | 315,131 / 58 | 316,685 / 58 |
| Blandford, east, 18:00 | 348,402 / 65 | 355,486 / 65 | 358,058 / 65 |
| Bay State Road at Granby, 15:00 | 257,033 / 49 | 286,187 / 49 | 288,043 / 49 |
| Bay State Road at Deerfield, west, 13:00 | 226,861 / 51 | 230,660 / 51 | 233,896 / 51 |
| Bay State Road at The Towers, east, 13:00 | 190,466 / 43 | 192,749 / 43 | 194,008 / 43 |

This branch adds at most 3,300 triangles to a view and no draw call. **The view at the bank is over 450,000 on a fresh bake with or without it.**
Whether `keepBudget` brings it under while playing was not measured. All buildings: 399,867 main triangles (397,138 before), 839,950 detail (843,684).

## Bakes the merge needs

`npm run buildings`, then `npm run interiors`, `npm run collision`, `npm run streets`. No outline changed, so not `ground:patch`, `roadnet`,
`records`, `cover` or `beyond`; these were not run here. No generated file is committed, `tools/interiors/facades.json` included.

`npm run interiors` refuses to write anything: two buildings have errors, `way/29591283` (no entry) and `way/1189678818` (a wash
room outside the building). Both have them on a fresh bake of `campus-round-six` too. `python3 tools/make_interiors.py --jobs 4 --fine` leaves those
two out and writes the other 329; the tests above ran on that.

## Not done

- Of what was seen: the upper floors of the student services building, 580's top storey and round shop front, Kilachand's glazed top storey and
  cartouche, the painting on the classroom building. See the tables of the survey note.
- The two insides above and the three failing tests: they belong to other areas.
- Not seen on a real graphics card.
