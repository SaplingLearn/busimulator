# Bare fronts, package P2 centre (branch `area-fronts-centre`)

Status: FINISHED, with one gap: **nothing was compared with photographs** (the network policy blocks bu.edu, Wikimedia Commons and the
architects' sites). Someone should hold the pictures against `refs/survey/fronts-centre.md`. Start: `campus-round-six` plus `area-fronts-kit`.

## Done (`tools/closeup/fronts_centre.py`)

- Redstone building: a main entrance beside the Law Tower (two pairs, sidelights, deep frame, lamps); the two generic doors, whose bars ran
  across the leaves, replaced by real ones; their hoods and rods gone.
- Mugar library: four pairs of doors with leaves, pulls, kick plates and light behind them; lamps on the piers.
- Law Tower: three real pairs in the concrete portal, lamps in its lid. Law library: lamps at the service doors and under the north overhang.
- BU Academy: fluted piers and sea frieze carried on round the lot and west sides, lamps, a service door.
- 850: posts, lamps on arms, rain pipes. 860 to 872, Amory Street wing: a lid and lamp over the door, rain pipes.
- `src/furniture/yard_things.js`: a list of these doors, kept free. The rule had put a cooling unit right before a door of Mugar.

Certain: only what the survey note marks READ or NOTES. All sizes and places are ESTIMATE.

## Looked at and left

Booth (done in `fronts_first.py`), 110-112 Cummington, Social Work (its fault was the glass), the river wall of the Law Tower
(`bare_walls.py` has dressed it), and what the audit calls good.

## Tests

Exit 0: world, cover, sports, loading, steady, facing, surface, land, rooms, river, levels, water, collision, edge, occlusion, transit,
roadnet, people, traffic, life, meet, street_records, clear_lanes --check, flow. Robot `--near` at five places by these doors: exit 0, no
finding within 9 m of one.

Exit 1, and also on the start of this branch:

| Test | Result | On the start |
|---|---|---|
| test_doors | 21 of 510 front doors cannot be reached, none in this package | the same 21 |
| robot --check | thrown at (-755, -292); 7 invisible walls, 50 walk-through, 9 closed recesses | the same worst place; 33, 33 and 54 with the committed bakes |
| streets:check | whole file 3,278,782 quads (limit 2,800,000); bus_stops 696 of 500 in a cell | 3,275,541 quads; the same cell |
| test_interiors | 3 of 6688: two at `way/1189678818`, one at `way/1189253161` | passes with the committed bakes; the one at 1189253161 fails as soon as `npm run buildings` is run there too |
| check_closeup (all) | 71 buildings over `detail-baseline.json`; of this package 850 (+30) and 860-872 (+608) | those two had the same numbers before; the full run was not made there |

**`npm run interiors` stops and writes nothing**: `way/29591283` (no entry) and `way/1189678818` (a wash room outside the building). The
start of this branch does the same once its buildings are baked. Not touched here; the merge has to settle it, and the interiors are NOT re-baked.

## Budgets, high preset, 13:00

| View | before | after |
|---|---|---|
| Student union, looking east | 414,545 / 63 calls | 413,376 / 63 |
| Law forecourt | 131,761 / 47 | 111,585 / 42 |
| University Road | 117,741 / 48 | 118,481 / 48 |
| 850, looking west | 288,052 / 66 | 292,522 / 66 |

Differences of this size also come from trees and from what had streamed in. The seven buildings: main 10,432 to 10,524, detail 31,891 to
31,535, close 16,677 to 25,997 triangles.

## Bakes the merge needs

`npm run buildings`, `npm run interiors` (see above), `npm run collision`, `npm run streets`. No regenerated file is committed.

## Not done

- Photographs; the two-storey glass of Redstone's atrium; an entrance to the Academy from University Road (NOT RESOLVED).
- The lights over Redstone's new doors stay dark at night while the doors are lit; cause not found.
- `detail-baseline.json` is out of date for the whole campus; left for whoever merges.
