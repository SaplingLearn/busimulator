# Levels: the turnpike, the railway beside it and the streets over them

Written 26 December 2026. World metres: x east, z SOUTH. Heights in the first table: metres above sea level (NAVD88).

## Sources
- READ: the federal laser survey of 2021 (USGS 3DEP point cloud MA_CentralEastern_1_2021, points classed as ground and
  as bridge deck) and the federal 1 m bare-earth grid; both public domain. They agree within about 0.1 m on open road.
- READ: `tools/city-snapshot/boston-contours.json.gz`, the city's contours of 2011 (public domain). Its `h` is DECIMETRES,
  not feet. Median difference from the grid -0.05 m on open ground; no use at walls, bridges and the viaduct (a 20 m
  grid), and empty at x -450..0, z > 70.
- MAP: OpenStreetMap, which way passes over which.
- Published bridge clearances were not looked up. The differences below are measured from road surface to road surface.
- Nothing is taken from Google's 3D view.

## Measured, and what the game has
| place | turnpike | railway | street or land | true difference | game: road against the street at 0 |
|---|---|---|---|---|---|
| Brookline Avenue x 770..823 | 2.5 | 2.0 | 8.6..9.1 | -6.6 | -6 |
| Beacon Street x 529..577 | 2.4..2.9 | 3.0 | 8.6..9.3 | -6.2..-6.5 | -6 |
| between the bridges x 100..510 | 2.6..3.2 | 2.3..3.0 | 4.6..4.9 | -2.0..-2.5 | -6 (see below) |
| St Mary's Street x 60 | 2.5 | 2.2 | 8.2..8.8 | -6.3 | -6 |
| Carlton Street x -150 | 0.65..1.0 | 1.5 | 6.2 north, 8.0 south | -5.5..-7.0 | -6 |
| Commonwealth Avenue x -211..-365 | 0.15..3.1 | 1.1..1.6 | 7.3..8.5 | -7.0..-7.5 | -6 |
| x -440 | 6.9 | 1.7 | avenue 5.8 | +1; tracks -4 | 0; tracks -6 |
| x -528 | 10.9 | 2.4 | avenue 5.2 | +5.7; tracks -2.8 | +5; tracks -2.9 |
| x -642 | 13.1 | 3..5 | avenue 7.5, ground below 3.8 | +5.6, 9 over the ground | +7.5 |
| x -800..-842 | 15.1..15.3 | 5.5 | avenue 11..12.5, ground below 5 | +3..+4, 10 over the ground | +7.5 |
| edge of the map x -943 | 8.6 | - | ground below 3.4 | 5 over the ground | +5 |
| x 930..1270 | 2.6..3.0 | 2.0 | land about 3.0 | level | -6 (see below) |
| overpass x 1246 | 2.65 | 2.1 | 8.6 | -6.0 | -6 |

The land rises and falls, the game's does not. So the game keeps the DIFFERENCE between the road and the street that
crosses it, and gives the road the slopes.

## What was built (26 December)
- West of the avenue the road leaves its cutting at x -441 (before: x -480), climbs at 5 % (true: about 4 %) and stands on a
  viaduct at 7.5 m from x -570, 5 m at the edge of the map; 100 m beyond it comes down to the ground. Up to 114 m from
  where it comes up it stands on a bank with a wall towards the river, from there on columns.
- The tracks stay at -6 m where the road climbs beside them, pass under it (clear height 5.2 m or more everywhere) in a pit
  of their own and reach the level of the yard 200 m on, at 3 %.
- The two slip roads at the edge of the map (OSM layer 1) leave the viaduct at its height.
- Files: `src/streets/viaduct.js`, `viaduct-draw.js`, `cutting.js` (`railPit`, `bedY`), `cutting-draw.js`, `decks.js`.

- Reviewed the same day: the wedge of ground that showed between cutting and viaduct is covered, the barrier begins at its full
  height and is joined to the cutting's parapet, and skips and carts no longer take the turnpike's parapets for the backs of
  houses (`banked` and `pikeSeam` in `decks.js`, `onPike` in `street-furniture-place.js`).

## Looked at and left as it was
- x 100..510 and x 930..1270: the road lies 3.5 m and 6 m deeper than it should against the land beside it. Rising in
  between would make it wave by 3 to 6 m, which reality has not: there the streets hump over the bridges. ESTIMATE, a choice.
- The overpass at x 1246 comes down to street level at z 224 and crosses the turnpike as a street on a deck, 6 m over
  the road, which is the true difference. Its slip roads meet it at street level. In reality all of them are still 7.7 to
  8.3 m up south of the turnpike.
- Five of the city's recorded sign posts at the west end stand on the ground under the viaduct; they may belong to the road above.
- Under the avenue the road is almost black even at noon (the shading of `cutting-draw.js`).
- Trains do not run on the freight and commuter tracks, so nothing moves in the pit.

## NOT RESOLVED
- Where the viaduct's columns stand, how many there are in a row, whether girders are steel or concrete, the finish of walls and
  faces. The game has rows every 26 m, four plain concrete columns, moved aside where a track or a road is in the way.
- Where exactly the bank ends and the open viaduct begins (somewhere about x -425 to -432, from the ground points).
- How the service road along the north side (OSM service way from (-366, -175) to (-833, -467)) gets past the bank. In the game
  the bank covers it from about x -450 to -540.
- The heights of the two slip roads at the edge of the map (taken to be the viaduct's).
- What covers the turnpike between Beacon Street and Brookline Avenue (x 547..770): the map says a tunnel, the survey of
  2021 still saw open road at x 589..770. Closed in the game.
- Barriers, fences and lamps on the viaduct: by the pattern of the other bridges.
