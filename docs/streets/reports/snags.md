# Area snags: stuck, thrown, stopped by nothing (26 December 2026)

What the robot player found on the map of `campus-round-three` (seeds 1 and 2), the cause of each kind
and what was done. Source: the robot's own walks, replayed, and measurements in the collision world of
this repository; no photo or map was needed. Coordinates are world metres, x east, z south.

## Result

Full robot runs, places left open:

| | seed 1 before | seed 1 after | seed 2 after |
|---|---|---|---|
| thrown | 4 | 0 | 0 |
| trapped | 0 | 0 | 0 |
| shaking | 1 | 0 | 0 |
| stuck | 36 | 11 | 11 |
| walk-through | 8 | 3 | 3 |
| closed recess | 8 | 5 | 5 |
| invisible wall | 24 | 21 | 21 |
| edge | 5 | 2 | 2 |
| door out of reach | 2 | 2 | 2 |
| path pinched | 1 | 1 | 1 |
| cut off | 195 | 195 | 195 |

Seed 2 had 6 thrown, 1 trapped and 3 shaking before.

## Causes and fixes

| What the player saw | Cause | Fix |
|---|---|---|
| Thrown out of a bike rack: (481.88, 82.35), (898.67, 105.47), (675.06, 184.27), (582.9, 298.56) | the bike was rolled out into a parked car, which then pushed the rider through the rack | `toggleBike` in `src/player.js` asks for cars and people too (`setBodies`), and getting on or off is never pushed about |
| Thrown between a parked car and a post or tree: (-1128.4, -330.7), (1405.7, -60.1) | the gap is narrower than the body; car and post pushed in turn | `displace` goes back to where the frame began |
| Trapped at (497.69, 244.27) | `resolve()` handed back a place that overlaps when it did not settle | it says so (`wedged`), and `moveBy` stays where there was room |
| The bike glued to every tree, post and wall it brushed (32 places) | only the forward part of a slide was kept, every frame | the bike turns along what it slides on and keeps that speed; head-on it stops |
| (found in review) At 60 pictures a second the player froze at a wall when the view turned slowly past square | the first cure of the trembling took one turn back for a tremble | three of them, see above |
| (found in review) Sank 1.48 m into the chapel's porch at (86.06, -57.01) and was caught there; the same slits in some 50 porches and stoops | the pieces of a floor are baked in centimetres, which leaves slits of millimetres between them | a tread carries 2 cm beyond its sides (`stepHeights` in `src/collision.js`) |
| (found in review) The bike crawled along walls at 60 pictures a second, 2.3 m/s against 5.7 at 30 | what a slide costs was taken once per picture | taken per second |
| The rider glided through a trunk to the saddle | `between()` took a post for a line | it counts the thickness (`pad`) |
| Fell 5.2 m or 1.9 m through a raised road: (1243.6, -2.2), (1233.7, -9.9), (1133.1, -90.3) | slits up to 0.22 m where two decks part | `groundY` in `src/streets/decks.js` looks 0.15 m beyond the edge before it lets go |
| Trembling in a corner, or between a post and a parked car | two things answered each other, a centimetre to and fro for as long as the key was held | `trembles()` in `src/player.js` looks at the way from frame to frame, whoever pushed: after three turns back within 3 cm the player stands still until the wish changes or a push of over 3 cm comes |
| Walked through the small boards on posts at 736 and 738 | posts of 7 cm were under the least width of a wall, the board's material was not listed | `least` in `drawnWalls`, `IRON` in `src/street-solids.js` |
| Five mapped paths ended in a parked car | a path along the street counted only within 0.6 m of a car's middle | 0.95 m in `src/traffic.js`; four of 1833 parked cars are gone |
| Air before a glass wall at (909, 90), way/1188211556 | the recess was found and thrown away because of an acute corner | `tools/collision_openings.mjs` makes it that much shorter; the last metre at the corner stays shut |

Three faults of the robot's measuring were put right as well (`tools/robot/drawn.mjs`, `walk.mjs`): the side of
a door step was measured from its tread, names ran over at 256, and the robot did not hand its cars to
`setBodies`. No check was loosened and nothing was added to `tools/robot/explained.json`.

The robot steps mostly at 30 a second, the game draws 60: what depends on the length of a step has to be tried at both
(`tools/test_snags.mjs` does, at 30, 60 and 144).

Tests: `tools/test_snags.mjs` (new, part of `npm test`: cars, posts, bikes on a made-up world), two checks in section 0
of `tools/test_collision.mjs`, and the slits in `tools/test_river.mjs`. The trembling could not be brought about on a
made-up world; the corner at (191.41, 51.12) is tried in `tools/test_collision.mjs`,
the gap beside a car in `tools/test_snags.mjs`.

## Correct or harmless, left as it is

- Tree limbs at 2.13 to 2.19 m over a player of 1.75 m; edges one hops down at (-99.26, 148.63) and (796.61, 419.13).
- Bikes between two posts 0.6 m apart, (1329.9, -48.9) and (1471.0, 578.6), and tight gaps beside walls and parked cars.
- The last 0.9 m of a platform ramp's kerb (41.99, -2.34); air of 0.18 m at (611.68, 147.97) and (913.57, 396.14);
  one or two half-metres beside piers at (833.46, 157.09) and (964.67, 81.68).
- "Cut off": enclosed courts and gardens between the background houses, the rims of the map, the rail cut. Only the
  larger ones were looked at.

## Needs a building model

- 18 corners of background houses ("footprint" under Invisible wall when `npm run robot` is run): where the neighbour's front lies
  farther back, the free 0.4 to 1.6 m of the shared wall is not drawn. `_beside` and `_walls` in `tools/closeup/backdrop.py`
  would have to split the wall where the neighbour ends. Seven were checked, the others are inferred.
- Two background doors that face a neighbour: (870.62, -606.74) and (-877.39, 391.06), `_door` in the same file.
- The porch block of way/316156067 (x 686.9 to 689.7, z 47.6 to 53): its back wall towards the passage is missing.

## NOT RESOLVED

- Whether the gap at (313.27, -82.72), path edge 2929 between two walls, is meant to be walked.
- Path edges 6943 to 6945 run 0.04 to 0.33 m from the wall of way/815133926: the path or the outline is off.
- One parked car stands inside a solid at (1492, 608), at the map's rim.
