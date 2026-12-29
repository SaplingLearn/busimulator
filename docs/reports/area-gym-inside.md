# area-gym-inside: the recreation center from inside, and its doorway (28 December 2026)

way/102385045, 915 Commonwealth Avenue. Known and estimated: `refs/survey/gym-inside.md`. Pictures: `docs/reports/area-gym-inside/`.

## The doorway
Before (0-door-before.jpg): the front doors were only drawn. Nobody had recorded them as doors, the building had no inside, the glass showed a made-up
hotel lounge, and the canopy's end stuck through the round one beside it as a torn piece.
Now (1, 1a, 4, 4a): two pairs of doors open into a glazed porch, then a lobby with the welcome desk; near by the glass shows the real rooms, from the
avenue a reception. The canopy ends clean. Two more pairs open to the court behind the house (3, 3a). Walking in, out and past each was tested.

## Floors: 96 rooms, all reached on foot and by lift
- L2: squash 1, 2, racquetball 3 to 6, lounge, classroom, dance theater with stand and stage.
- L1: competition pool, recreation pool, lockers, three courts, climbing wall and boulder, studios 1 to 6 and 8, shop, gallery over the theater.
- Street: porch, lobby, juice bar, overlooks, stand over the pool, fitness center, fitness rooms, classroom, clinic with its pool.
- 2: fitness floor in the rotunda, training suite, four courts, studio 7, kitchen, classroom, offices, lockers.
- 3: running track round the rotunda and the four courts.
READ: which room is on which floor, the pools' lanes, the track's four, the climbing wall's size, the studios' sizes, the theater's floor and seats.
ESTIMATE: storey heights, where each wall stands, the grand stair's course, furniture, whatever no source describes.

## People
`src/inside-gym.js`: laps on the track, lanes in the pools, games, climbers and who holds the rope, dancers, the stand. Machines and mats carry people in
every gym (`MACHINES`). They fill and empty with the hour. Lockers and washrooms stay empty. Changed for all buildings: two who talk no longer wear the same clothes.

## Numbers
175 kB (limit 400). kit.bin 1,446 kB (1,424 before the gym, limit 1,500). Most triangles a floor 198,442.
Fullest views measured, high quality, 13:00: three courts looking east 60 draw calls, 442,674 triangles; four courts 55 and 157,000; pool 47 and 234,000.
The first was 65 and 636,000: from below the street the ground was drawn from underneath, where it has no face. `src/interiors.js` leaves it out now
(also in other basements), and what stands by the river where hardly a line of sight falls.

## For the merge
Bakes: `buildings`, `collision`, `interiors`, `fronts` (all current on this branch). kit.bin and index.json: take either side, run `npm run interiors`, then `npm run fronts`.
`tools/test_interiors.mjs` accepts a point in the joint of an opening in a round wall (a room 15 cm away on both sides).
`src/interiors-light.js`: no corner shade where a round wall goes on.

## Round two: people who swim, balls, runners one cannot walk through
Swimmers: front crawl and backstroke (`crawl`, `backstroke`), 0.85 to 1.35 m/s, one to a lane and up its right side; at the wall they come upright, turn
and push off (`poolEdge`), which is also how four of them rest. Their origin lies on the water, so back, head and arms are over it whatever their height.
In round one the lanes were reckoned 2.69 m wide from a wrong corner and people swam through ropes and deck; now 2.285 m between the real walls.
Balls: 11 games (five of basketball, one of volleyball, two of squash, three of racquetball). A ball is a piece of furniture that moves: no draw call.
Players dribble, pass, throw at the basket (some miss), those who stand turn to the ball. It lies on the floor when nobody plays.
Runners: a circle that moves with each of them stops the player; they make a bow of 0.85 m round him, on the side where there is room, and
wait before they would touch him. Corners are turned, not snapped.
Glass: the panes round a front door and over it keep the real room up to 1.8 times longer when there is much to draw (`DOOR`, all buildings), up to 28 m.
Below the street vehicles, street furniture and low ground throw no shadow: the three courts at 17:30 went from 462,000 triangles and 62 calls to 439,000 and 58.
kit.bin + 374 bytes. `tools/test_games.mjs` (2 s, in `npm test`).
Merge: `interiors`, then `fronts`; nothing else.
Still off: no rackets; volleyball players stand on their spots; two runners in one lane still pass through each other; the ball has no shadow; from
over 28 m the entrance window shows the made-up gym; the track by the avenue windows looking east takes 66 calls at 17:30 (415,000 triangles).

## Round three: the middle of the fitness floors
The owner: "the gym is missing the treadmills and glass around the middle part with all the equipment". What the photographs show and what they leave open: `refs/survey/gym-inside.md`.
Hall: twelve treadmills and four crosstrainers in a row at the glass over the pool (READ: just inside the gates); one sees them from the front door.
Fitness center (street): crosstrainers at the glass, treadmills behind them, bicycles and crosstrainers round the stair; glass from floor to ceiling to the hall and beside
the climbing rock; mirrors behind the weights (READ) and along the rock's back; blue band, desk under the stair, towers of cables.
Fitness floor (2): machines close round the opening of the stair, five cable towers, benches; between the round columns the screens of glass and mirror (PHOTO); pale floor outside the blue round.
The guard of the round opening keeps its white bars: every photograph shows bars and a wooden cap. Inside of it, on the edge of the hole, stand panes of glass (`ROUND_PANES`), as the owner says.
Mirrors do not mirror: flat colours with gleams (`reflection` in `_gym_dry.py`).
Two parts more in the kit: `machine_press`, `cable_tower` (`kit/sport.py`). Machines in a hall (`commons`) carry people too, not only in a gym (`src/inside-places.js`).
Numbers: kit.bin 1,481 kB (limit 1,500), gym 179 kB, 198,582 triangles a floor at most; views at 17:30, high: 44 to 57 calls, 289,000 to 382,000 triangles.
Merge: `interiors`, then `fronts`; nothing else.
Still off: no climbers of stairs and no straps on a frame (both are there in reality); the weight area is emptier than the real one; upper white wall of the drum bare, as in the photographs.
