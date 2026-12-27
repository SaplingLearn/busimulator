# Trolley line down to the tunnel, and its third track

Status: FINISHED. Branch `area-trolley-levels`, from `campus-round-six` (7955774). Sources and open questions: `refs/survey/trolley-levels.md`.

## What was done
New module `src/trolley-cut.js` (cut, front, lawn, pad, hours of the waiting train), called from `src/transit.js`; numbers in `src/transit-data.js`.

1. **Grade**: an even 4.9 % from the platforms' east end to the front, bed at y -5.45, instead of an S curve to -6.
2. **The cut**: solid panelled concrete parapet 1.6 m above the sidewalk with coping and end piers; the grey railing is gone. String course, ribs, two cables, two green doors, painted-over patches. One flat arch over both tracks, two rows of small lamps inside. Three-lamp signal and two boxes at the top (blank, always the same lamps). Brown ballast.
3. **Wire**: comes down from 5.4 to 4.2 m over the rail in the last 35 m to pass under the arch; the pantographs fold with it (in the shader, no extra geometry). The poles stand behind the parapet, not in the pit. The chain-link fence between the tracks runs on down to s 90.
4. **Third track**: a dark, empty two-car train stands on it from 10 to 15 and from 20 to 5 o'clock. It comes and goes only out of sight or when the hour jumps, stops the player, and is not in `trainsAt()`, so timetable, signals and cars do not know it. Asphalt pad with an equipment box at the east switch. The switches, machines and cross-span were there and right.
5. **Behind the front**: lawn island with the half-round stone edge, mulch and shrubs. The U-turn lane was already in the map data at the right place; not changed. Mulch on both verges of the cut.
6. **Blandford**: two shelters on each platform; a rusty pipe rail instead of the jersey barrier at the east end.
7. **Found on the way**: a granite kerb lay across all four rails at the top of the grade; removed (`src/street-kerbs.js`).

**Trees were not cleared.** The research has a tree row on both verges of the cut and along the storage track in the aerials, so the planting stays and nothing was opened up. From either sidewalk the descent therefore stays hidden behind the 1.7 m wall, as in reality. It shows from the Blandford platforms' east ends, the crossings at Silber Way (small) and the air. The third track shows from the sidewalk by the train on it.

## Certain and estimated
Certain: grade, depth, width, height of the wall, no railing, one arch, the third track's place. Estimated: the arch's two heights, how far the wire comes down, the hours of the waiting train, places of lamps, doors, patches, signal and boxes, the equipment box's height, the stone edge's radius and height.

## Tests
Every script of `npm test` was run by itself, several at a time, not as one `npm test`.

| Result | Scripts |
|---|---|
| exit 0 | world, cover, sports, loading, steady, facing, surface, land, rooms, river, levels, water, edge, interiors, transit, roadnet, people (2 min), traffic (5), life (10), meet, street_records, clear_lanes --check, flow |
| exit 1, exit 0 after `npm run collision` | collision, occlusion: the committed bake is stale on `campus-round-six` too |
| exit 1, also on `campus-round-six` | doors: 21 of 510 front doors have no free spot, the same number there, also after the bake |
| exit 1, also on `campus-round-six` | robot --check: thrown at -755, -292, the same place there |

Robot near the places: `--near 700,100,80` exit 0. `--near 500,68,60` exit 1: thrown at a bike rack at 513.6, 87.5, the same on `campus-round-six`. No new open finding at the cut, the lawn or the pad. In `tools/test_transit.mjs` the expected number of Blandford shelters went from one to two per platform.
In the running game: the waiting train is there at 13, 22 and 3 o'clock and pushes the player out, and is gone at 8 and 16.

## Budgets (high, t=40, draw calls / triangles)
| View | before | after |
|---|---|---|
| Kenmore busway, west, 18:00 | 68 / 410,051 | 68 / 408,135 |
| Blandford St, east, 18:00 | 66 / 354,194 | 64 / 341,531 |
| Blandford St, west, 18:00 | 69 / 414,245 | 69 / 415,896 |
| Student union, east, 13:00 | 60 / 406,069 | 60 / 408,147 |
| Sidewalk beside the storage track, 13:00 | 61 / 330,273 | 62 / 347,604 |

The most seen in any picture: 433,033, beside the waiting train. Software drawing only; not measured on a graphics card.

## Bakes the merge needs
`npm run collision` (stale before this branch) and `npm run streets` (fence posts, shelters, poles; not committed). `npm run build` works the static world out again by itself. Not needed: ground, roadnet, records, buildings.

## Not done
- The avenue's own climb of about 9 m west of the bridge: the whole street is level in the game, a separate decision.
- The signal does not change with the trains.
- The state's aerial photos could not be opened from here (network policy) and no photos were looked at again: the final review was against the research's descriptions, not against the pictures themselves.
