# area-hojo: the former hotel at 575 Commonwealth Avenue, its decks and garage

Branch `area-hojo`, from `campus-round-six` with `area-fronts-kenmore` merged in twice (last at 51db7d8). 27 December 2026.
Sources and every open question: `refs/survey/hojo-decks-and-garage.md`.

**One limit first.** The machine could reach neither Wikimedia Commons nor MassGIS nor the lidar. The work rests on the brief's description of the photo, its measured
notes, the map and the city's records in the repository. The sceptical comparison against the photo itself still has to be made by somebody who can open it.

## What was wrong

- Seven floors of rooms; the photo has five.
- Two flat decks 2.6 m apart at the avenue's level and nothing lower; no ramp, no drive, no step anywhere; the "lower" one was the street itself.
- A beige sheet under the front block, the lobby squeezed between two columns.
- The hotel's deck behind the slab did not exist: cars of the alley's lot stood on its place.
- Roller doors on the slab's face where the garage's doorways are.

## What was done

1. **The join.** The two outlines share 5 m of wall, (686.9, 47.6) to (686.1, 52.6): a link 5 m wide and as high as the slab. It is built as one, its west side inside the
   neighbour's wall; on both sides a slot 2.9 m wide, open above, with deck and garage running through under it up to the neighbour's wall. Neither the brick tower's whole side nor the parking alone touches.
2. **The building** (`tools/closeup/hojo.py`): five floors, eave 18.6 m; a grid 0.42 m deep with ribbed panels (bars near by), white balconies 0.62 m out, top row all glass; end walls with a dark strip; glazed
   room, plant and lift house on the roof; the box on columns with a slanting roof edge and a slot; the lobby on the deck where the covered drive passes: frosted glass with dark uprights, two pairs of doors in a granite frame under a slab with lamps. Board marks, panel joints and weathering by the project's own shader patterns.
3. **The parking.** One raised level 0.92 m up: forecourt on both sides, through under the slab, and the open deck behind it, 24 slanted bays. Under it the garage, 2.0 m clear, at -1.36 to -1.5, with columns, lamps, bays, a pipe, stairs, lifts. Two drives and a flight of steps up, two curved ramps
   down with walls, doorways and height bars. The alley behind is let down to -1.5. The parked cars are the game's own vehicles (`src/traffic.js`).
4. **Walking.** `tools/hojo_levels.mjs` works everything out once and writes `src/hojo-data.js`; ground, feet, collision, camera, cars and drawing read it, so they cannot disagree. `src/land.js` can now hold more than one low part. Steepest: drives 12 %, ramps 8 to 9 % on their middle line, 18 % on the inside of the bends.
5. **How the garage is reached:** by car from the avenue only, down in the west, up in the east (map). On foot also from the alley through two open bays: NOT RESOLVED, ours. The school's garage has its own entrances; no link is known, none is built.

## Certain, estimated, open

Measured or read: the shared wall, forecourt and deck heights, the ramps' outlines and direction, the four vehicle entrances, the covered drive, the alley's height, the box's roof height, the filed 60 ft.
Estimated: garage depth under the slab and its inside, column spacing, place and shape of lobby and entrance, roof pieces, which bays are taken.
Not resolved: the back of the slab, the guard over the alley, whether the garage opens to the alley, a link to the school's garage, the slab's roof height (one look at the lidar settles it).

Known departure: the alley climbs back to 0 by x 754, sooner than in reality, so that nothing east of x 757 changes; the deck is 2.4 m above it in the west and middle but 0.9 at its east end.

## Tests

New: `node tools/test_hojo.mjs` (30 s, in `npm test`): both drives, the steps, both ramps, the alley, the garage from ramp to ramp and the covered drive, there and back, walking and running, with the
game's own player; from about 190 places on both levels straight on in 16 directions at a run: nobody over an edge, thrown or trapped; the two levels do not mix. **Exit 0.** (A bicycle was not tried.)

`npm test`, its parts run side by side. After the second merge and a new bake: hojo, land, surface, collision, world, occlusion, facing, street_records, people, traffic, life, meet, flow **exit 0**. Before it, on the same work: cover, sports,
loading, steady, rooms, river, levels, water, edge, transit, roadnet, clear_lanes **exit 0**. Three end with **exit 1**, so `npm test` as one command stops there; none of the places is near the hotel:

| part | what | also without this work? |
|---|---|---|
| `test_doors` | 21 of 510 front doors have no free spot before them | yes, the same 21 on `campus-round-six` |
| `test_interiors` (run before the second merge) | 3 of 6,688 checks, way/1189678818 and way/1189253161 (x 141) | yes, the same 3 on the merge commit once its buildings are baked; on the committed bakes of `campus-round-six` all pass |
| `robot --check` | one "thrown" at (-755, -292), Student Village | yes, the same step of the same walk on `campus-round-six` |

Robot, `--near` with 20 m round (721,60), (700,40), (745,75), (690,66): **exit 0** each, nothing of the worst kind. What it still lists at the hotel are drawn pieces at the ramps' doorways and over the two open bays of the alley side, which it measures from the other of the
two levels there; one at (753, 83) is the porch of the building next door. The robot was taught the deck's level (`footing()` in `tools/robot/static.mjs`).

`npm run streets:check` reports two faults (railings, bus stops), both far from here; whether they are older was not checked.
Looked at from the avenue, both sides, the alley, the air, on the deck, in the garage and on the ramps, by day and at 21:00, and in the running game with the player on each level.

## Budgets

High preset, clock stopped (`&t=40`), headless, after about 45 pictures. Before: the merge commit 723cf33, baked from its own sources.

| view | before | after |
|---|---|---|
| Kenmore, (860, 100) looking west, 18:00 | 531,024 / 70 calls | 512,025 / 71 |
| crossing east of the station, (900, 105), 18:00 | 531,217 / 71 | 512,430 / 72 |
| forecourt, (700, 80) | 96,036 / 39 | 119,884 / 42 |
| alley, (752, 33) | 211,680 / 50 | 212,966 / 52 |

Both Kenmore views are over 450,000 before and after in this frozen setting; this work takes 19,000 off. Main tier of all buildings 399,791 to about 400,700, detail tier about 100 less. The model committed on `campus-round-six` is 28,000 main triangles lighter
than its own sources give, so a comparison with the committed file looks worse than it is. Not measured on a real graphics card.

## Bakes the merge needs

`node tools/hojo_levels.mjs` only after a change in it (its output is a source and is committed). Then `npm run buildings`, `npm run interiors`, `npm run collision`, `npm run streets`. Not `ground`, `roadnet`, `records` or `cover`: the bays and trees of the cover on the deck's place are left out when it is read.
No file under `public/` and no `tools/interiors/facades.json` is committed here.

For the lead: `tools/closeup/parking.py` is gone; the hotel is out of `fronts_kenmore.py`; `landmark_hojo` only calls `hojo.build`; Questrom (`way/256604722`) stands in `BUILDINGS` of `tools/closeup/land.py`, so that its back wall goes down to the lowered alley. `area-questrom-walks` should know that the ground along its north wall falls from x 655 to 690.

## Not done

- No car drives in: they are parked.
- The stairs and lifts between the two levels are drawn, their doors do not open.
- The comparison with the photo, air photos and lidar (see the top).
