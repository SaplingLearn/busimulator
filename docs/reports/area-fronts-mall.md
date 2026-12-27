# area-fronts-mall: bare fronts, package P3 (mall and mid-avenue)

Status: FINISHED, 27 December 2026. Branch `area-fronts-mall`, from `campus-round-six` with `area-fronts-kit` merged in (one conflict in CLAUDE.md, two
table lines side by side: both kept).

**Read first: no photograph was opened.** The network of this session refused every picture site (Commons, bu.edu, flickr), so the check against
photographs that the brief asks for was done against the survey's notes of photographs only. What no note carries is marked ESTIMATE.

## What was done

Everything is in `tools/closeup/fronts_mall.py`. Sources and open questions, building by building: `refs/survey/bare-fronts-mall.md`.

| Building | Before | Now | Certain | ESTIMATE |
|---|---|---|---|---|
| Physics and Biology, way/29630569 | 73 m of lobby glass on three sides, dark doors, half of it black at night | brick with laboratory windows, two glazed ways in under metal hoods, a steel pair, services; the observatory dome | the dome, its look and corner; two buildings, 3 and 5 | the whole ground floor |
| Morse, way/337210330 | vine as flat pointed patches; two black slabs for a door, no lamp | vine of leaves; panelled doors under a glazed arch, lanterns, copper pipes, lamps | marble under heavy vine | where it grows, door, lamps |
| Kilachand Center, way/337489367 | lobby glass all round, no door to the plaza, west side black at night | two pairs of doors to the plaza, lit lobby; concrete panels down to the ground on the court sides, yard doors and grilles | entered from the west; panels and glass on the court sides | number and place of all doors, where the lobby ends |
| 2 Cummington Mall, way/29680831 | wooden house doors cutting into windows | bronze pair with side lights and a slab over it; a steel door to Blandford Mall | - | both |
| Wheelock, rear, way/277435862 | windows only | granite foot, two steel doors, meters, pipes, lamps | - | all |
| CDS, lane, way/277434241 | dark sheet with a house's sash window | slab joints, lamps over the known doors, a grille | loading door, service door, grille | the rest |
| 44 and 110-112 Cummington Mall | entrances dark | lamps | - | both |

One entry of the table `WINDOWS.looks` in `src/citylights.js` (Physics and Biology, Kilachand Center): without it the game takes their lobbies for shops and
hangs neon tubes in them.

Left alone because the notes carry a photograph of them as they are: Sargent, Leventhal, Wheelock's avenue front, 24, 30-38, 48, 64, 96-100, 111 Cummington Mall, 640 Commonwealth
Avenue. 226 Bay State Road, the avenue and Granby sides of CDS and Social Work need nothing from this package. Reasons in the survey note.

## Tests

On this branch after `buildings`, `collision` and `streets`. "Base" is the merge of the two branches before my first change.

| | exit code | |
|---|---|---|
| world, cover, sports, loading, steady, facing, surface, land, rooms, river, levels, water, collision, edge, occlusion, transit, roadnet, people, traffic, life, meet, street_records, clear_lanes, flow | 0 | |
| doors | **1** | 21 of 510 doors, the same 21 on the base, none in this package |
| interiors | **1** | 3 checks, the same 3 on the freshly baked base: way/1189678818 (twice), way/1189253161 |
| robot --check | **1** | the whole map: 344 places. Compared with the base (its older bakes) no new place within reach of these buildings. The worst, "thrown" at -755, -292, is far away |
| robot --near 505,130 and 490,120 | **1** | one "thrown", a bicycle at the rack at 513.6, 87.5: the same on the base |
| robot --near 500,175 | 0 | |
| check_closeup.py, all buildings | **1** | 71 buildings over the detail baseline, the same 71 on the base; none of its other faults. 110-112 is among them (3,312 for 1,172), unchanged by me |
| streets:check | **1** | railings, bus_stops: the same on the base |
| npm run interiors | **1** | way/29591283 and way/1189678818 have errors, "nothing written"; the base fails too |

The whole suite ran before two last changes (a joint taken out, the Kilachand panels 4 cm further out). After them I ran again: world, cover, collision, edge, occlusion,
facing, surface, streets:check and the robot near 490,120. The three red tests of `npm test` need someone on the west shops and 1189253161, not on this branch.

## Budgets

Triangles of the eight buildings: detail tier 25,128 (seven of them level with their baseline or under it, together 1,676 less; 110-112 as it was), close tier 34,506, fullest cell 3,913.

| High preset | base, baked | now |
|---|---|---|
| Blandford, east, 18:00 | 65 calls, 361,000 | 65 calls, 355,000 to 361,000 |
| Blandford, west, 18:00 | 67 calls, 442,000 | 67 calls, 431,000 to 443,000 |
| Kenmore busway, west, 18:00 | 68 calls, 433,000 | 68 calls, 434,000 |

People and cars move between runs, so differences of some 10,000 say nothing. Single views before these walls: 1,000 to 7,000 more, 15,000 at Wheelock's rear.

## Bakes the merge needs

`buildings`, then `collision`, then `streets`. No outline changed, so not `ground:patch`, `roadnet`, `records` or `cover`. Nothing under `public/` is committed, nor
`tools/interiors/facades.json`, which `buildings` writes again.

## Not done

1. The check against photographs (above). First to look at: the ground floor of 3 and 5 Cummington Mall, Morse's door, the west doors of the Kilachand Center.
2. Morse's door stands 1.6 m beside the middle of its wall and has no steps, though the map has steps ending at the middle. It needs seven bays in `make_building_models.py`, which was not mine
   to edit; the note says which two places change.
3. The Kilachand Center's shape (rounded corner, six storeys for ten, ground set back all along) is still wrong in `landmark_cilse()`.
4. The Towers and Yawkey are in the audit's sheets but east of x 560: left to package P4.
5. The dome stands on a roof package P5 may also dress: keep its plant clear of (480.9, z 152.5), 3 m round.
