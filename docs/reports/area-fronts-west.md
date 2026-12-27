# Bare fronts, package P1 west (x below -690): report

Branch `area-fronts-west`, merged with `campus-round-six` at 7955774. "Base" below is that commit, baked afresh on the same machine.
Sources and what each wall rests on: `refs/survey/fronts-west.md`.

## What was done

- **Built anew** (`tools/closeup/fronts_west.py`): the garages 950, 966 and 972 Commonwealth Avenue, 949, the Case building (285 Babcock Street).
- **Dressed**: the arena's wall on Harry Agganis Way, the podium of 277 Babcock Street, FitRec's walls on Buick Street and to the north,
  the Langsam Garage, 1030, 1032, 1039.
- **After the merge**
  - The insides of 950, 966, 972 and 949 had two to four storeys; the houses now have one, one, one and two. A builder may now give its
    floors (`floors_at`, read in `tools/interiors/_facade.py`); the plans in `_auto/b_cars.py`, `b_shops.py`, `b_arts.py` are laid out anew.
  - No wall is dressed twice: `fronts_kit.bare_wall()` notes its walls (`DRESSED`), and `bare_walls.py` hangs no pipes, doors, meters or
    vents there. This works for the other `fronts_*` modules too, so their walls also lose the doubled pieces after their merge.
  - Roller doors of the three garages show service bays instead of a lobby; their shop glass and the Case entrance show desks (`src/glass-sheets.js`).
  - The signs of 949 moved to where its front has them now: PLAYHOUSE, TONIGHT 8 PM, CHICKEN TENDERS (invented words).
  - The garages' dark band was drawn as roof slates because of its material's name: now metal, slate blue. The arena's wall lamps
    stayed dark at night: they shine now.
- `detail-baseline.json` is written again from the merged buildings, so it also takes in growth from campus-round-six (71 buildings there
  were over the old baseline).

## The robot's "stuck 1" near 285 Babcock Street

Not caused by the new walls. `--replay edge:3556:b:ride` ends stuck at the street tree (-1093.3, -397.7) at the same step, 287, on the base
and on this branch. The "thrown" at the same tree (`ram:tree:67:1:run`) is on the base too. Left as it is: the tree belongs to the street records.

## Certain and estimated

Certain: the heights (public LiDAR), and materials and the order of things where the survey note says SEEN. Estimated: widths, counts,
places along a wall, every back wall, all rooms. NOT RESOLVED: the list at the end of the survey note.

## Tests (exit codes)

All 27 parts of `npm test` were run one by one, several at a time, not through `npm test` itself. After them only `src/glass-sheets.js` changed
(which room is behind the garages' shop glass); `test_world`, `test_rooms` and the robot's check were run again after that.

| Part | This branch | Base |
|---|---|---|
| 24 parts | 0 | not run |
| `test_doors.mjs` | 1: 21 doors out of reach, none of a building of this package | 1: the same 21 |
| `test_interiors.mjs` | 1: `way/1189678818`, `way/1189253161` (3 checks) | 1: the same 3 |
| `robot.mjs --check` | 1: thrown at -755.1, -291.6, open ground | 1: the same |
| robot, full run | 1: 4 thrown, 14 stuck | 1: the same 4 thrown, 14 stuck |
| `check_closeup.py` | 0 (new baseline) | 1: 71 buildings over the old baseline |
| `npm run streets:check` | 1: 2 kinds of fault | 1: 2 kinds of fault |

So `npm test` fails on this branch as it does on the base; no new failure was found.

New in the robot's full run and not of the worst kind: seven "walk-through" and one "cut off" (-1168.6, -428.4, hedges by the garage; not looked into).
Two of the seven are at new fronts, the entries of 949 and 285. There it is the shadow-only sheet at 1.3 m that `seams.py` puts inside
every house, crossing the recess of a door; nobody sees it. The other five carry the same height, 1.30, and were not looked at one by one.

`npm run interiors` for all buildings stops with an error on `way/1189678818` (a wash room outside the building) once the buildings are baked again.
The base does the same, and there `way/29591283` (no entry) as well. Only the four insides above were baked here (`make_interiors.py way/...`).

## Budgets (high, 17:30, one frame each, headless)

| View | Base | This branch |
|---|---|---|
| Avenue east from 972 | 69 calls, 430,702 | 69 calls, 439,386 |
| Avenue at 949, west | 58, 239,867 | 58, 243,402 |
| Babcock Street north | 47, 149,359 | 47, 153,238 |
| Babcock Street east | 44, 99,925 | 43, 94,648 |
| Harry Agganis Way north | 54, 143,165 | 54, 144,555 |
| 1030 west | 54, 215,949 | 54, 216,646 |

The first view is over the 62 draw calls on both.

## Bakes the merge needs

`npm run buildings`, `npm run interiors` (see the error above), `npm run collision`, `npm run streets`, `npm run build`. No outline changed, so
nothing of ground, roadnet, records, cover or beyond. Generated files are not committed, `tools/interiors/facades.json` included.

## Not done

- 285: the raised landing with steps, rails and planter; the red post. 950 and 966: hedge and low railing along the pavement.
- The rooms painted behind the windows and the insides one walks into are separate things and do not match piece by piece.
- 1035 and the side walls of 996: no usable photograph, left as they are.
- Not looked at on a real graphics card.
