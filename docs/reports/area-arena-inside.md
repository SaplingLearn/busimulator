# The arena from inside, and its game nights (way/102384832)

Branch `area-arena-inside`, 28 December 2026. Facts and what is guessed: `refs/survey/arena-inside.md`.

## The doorway

Before: the doors were frames drawn on one sheet of glass. There was no leaf and no opening, nothing opened, and a made-up library and hotel
lobby stood behind the panes. In addition the people of "A line for the game" and their banner stood right before the main doors.

Now: every entrance is a bank of real doors (`K.door_bank`: two glazed leaves with pull handles, frame, closers, threshold), 2.5 m high, level with
the pavement: one pair in the middle of the curved front, two pairs and one pair at the south-east corner, two and one at the south-west. They
open for whoever walks up, the real lobby shows through the glass, one walks in and out again. The line now ends at the doors and leaves them
free. Two side doors (Harry Agganis Way) have no public room behind them and stay shut.

## Levels

- 0, street: lobby with eight ticket windows and a panelled wall, east and west hall with a stair each, two escalators (one walks on them), a lift, four washrooms.
- 1, 5.1 m up: the concourse all the way round; popcorn (three stands), pizza, ice cream, grill, shop, help desk, five washrooms, 24 numbered ways
  into the bowl, open places for wheelchairs, suites (one open), press box; shut doors for first aid, offices, stores.
- Bowl, down to the ice 4.5 m below the street: 17 rows, 24 aisles, 5,610 seats, ice with lines, boards and glass, goals, benches, penalty boxes, scorer, eight trusses.
- -1: a hall at the height of the ice in the south-east with two washrooms; the ways to changing rooms and plant are shut.

## A game night

Friday and Saturday (`src/arena/schedule.js`): doors 17:30, warm-up 18:12 to 18:48, first puck 19:00, three periods, end 21:57, empty at 22:42. The
stands fill up from the opening on. A period is 51 real seconds at the usual speed of the day (`\` changes it). Two sides of five with
goalkeepers and four officials play; goals come at hours fixed for the day, so the board is right whenever one comes in. Lines at the tills, people
round the concourse, students standing and the band's block at the north end, nets down, brighter ice.

The player learns of it from a board on the pavement by the doors (all week, E reads it), a passer-by's word along the front on the evening,
the line outside, and inside from the hung board, which on other days says when the next game is.

## Cost

Measured in the running game, high preset, stands full (5,315 of 5,610 seats taken): the widest view, over the south end, 44 draw calls, 311,821
triangles, 237,520 of them from the inside. Measured just before the last cut and not again since (it only made the number of near people
smaller): from the east side 45 / 289,841 / 215,006; north end 46 / 290,158 / 221,973.

A walk with the game's keys from the street to the first row and back at 19:18 on a Friday: at most 270,823 triangles (on the concourse, 189,577 from the
inside). **Over the 60 draw calls** in the lobby (66 to 67) and in the east hall at the foot of the stair (70), where the street, its cars and people
are drawn behind the glass; by day 61 at the main doors looking out. In the bowl and on the concourse it is 33 to 55.

A far spectator is 28 triangles, 16 across the ice; the nearest 86 in view are people of `src/crowd.js` in the same colours. The work of
`src/arena/` itself: 0.2 to 0.5 ms a picture. With `&t=` the clock stands and the levels of detail do not settle, so such a picture shows more triangles than the game.

## Tests

On this branch, not on a merged version; no full `npm test`.

- `test_interiors` way/102384832: all 423 checks. It notes 253,014 triangles for one floor if all its furniture were near.
- `test_inside_light`, `test_inside_people` way/102384832, `test_front_glass`, `test_collision`, `test_happenings`, `test_passport`, `test_errands`: passed.
- `test_doors` (all 578 front doors): passed before the last changes, which touched no door.
- Robot, `--near -850,-178,60`: nothing of the worst kind; none of its open places is within 200 m of the arena.
- Walked in the browser with the game's keys: middle doors, lobby, east stair, concourse, a way in, down the aisle to the front rows, and all the way
  back up and down to the east hall (Friday 19:18); in and out through the middle doors (Wednesday 13:00). Not walked there: the south-east and
  south-west doors, the escalators, the lift, the west half of the concourse; for those there are only the tests.

## What the merge needs

`buildings` (the gym's branch changes `arena_fitrec.py` too), then `collision`, `interiors`, `fronts`, `streets`.

## Not right yet

- 540 seats fewer than the real house; row and aisle places are read off a chart.
- One lift of four, five of nine washrooms on the concourse, no wheelchair places at the ice, no small boards over the ways in at the ends, no club room, no statues.
- The moving pictures in the lobby are plain coloured panels.
- The number over a way in counts the ways round the ring (1 to 24), not the real sections 101 to 120.
- Suites and press are empty but for a few; nobody drives the ice machine in the breaks; there is no sound.
- Whoever walks along a row passes through the people's knees: they stand up, but are not solid. Those who walk the concourse step round the player, not round each other.
- 33 windows of the west and north sides have no room behind them and keep the made-up ones.
