# The arena, round three: the plan held against the sources again

29 December 2026. The owner, who has been there: the layout is off. Our plan was drawn level by level and laid beside the arena's own plans
(guides for promoters 2021 and 2026), its seating chart, its sheet of facts, its accessibility page and its own walk-round in photographs of
October 2025 (14 places). Everything was looked at only. Sources and what is READ or ESTIMATE: `refs/survey/arena-inside.md`.

## What was off, the largest first

| # | Was | Is really | Source | Now |
|---|---|---|---|---|
| 1 | Two escalators and an upper landing in the lobby; stairs of ordinary width in the corners | No escalator. At each end of the lobby a glazed hall two storeys high with a straight, wide stair, a landing half way, and a gallery with high tables at its head | walk-round, plan 2026 | built so, both ends; escalators gone |
| 2 | Lobby a plain room with ticket windows in its back wall | One long bow with a curved wall of pale wood; tickets in a hall of their own in the south-east corner | walk-round, lobby photograph, plan | built so |
| 3 | No club room | 5,600 sq ft over the lobby, entered from the middle of the south concourse | facts, plan, walk-round | built, about 530 m2 |
| 4 | Suites and open places in an even order round the ring | Their own order; wide open places for wheelchairs beside the ways in; press in the middle of the west; a large dark-wood suite over 118 | plan, walk-round | rebuilt from a table of what lies in each gap |
| 5 | Aisle in the corner counted as the edge of a section, seats 540 short | 20 sections of 17 rows, 18 at the ends; corner aisles divide nothing | chart, counted again | 5,788 seats (5,610 before; 6,150 real), signs carry the right numbers |
| 6 | Stands, washrooms and shop spread evenly round the concourse; 5 washrooms | long counters where each kind really is; 9 washrooms without doors | plan, walk-round | rebuilt |
| 7 | Concourse in plain colours | grey blocks, red wall, black curtains, red strips at the ways in, round signs, metal ceiling | walk-round | built so |
| 8 | Lowest rows all the way round in the north-west; penalty boxes and bench in the wrong order | a flat strip with high tables at the ice; from the north: box, scorer, box, home bench | chart, walk-round | built so; wheelchair places at the ice are there |
| 9 | One lift | two south-east, one south-west, one north-west | accessibility page, plan | three run, the fourth is a shut door |
| 10 | No statues, cases or picture walls | a figure on each landing, cases beside the club's door, walls of shirts and of pictures | walk-round | built, of nobody and without names |

Right before and unchanged: north and the lie of the rink, the way in at the top of the bowl, 24 ways in, the concourse all the way round, the three ways in at the ice.

## Measured (high, stands full, clock running, NVIDIA card)

- File 159 kB (109 before), `kit.bin` 1,473 kB. From the inside at most 227,214 triangles (limit 250,000).
- Walk with the game's keys: main door, lobby, east stair, landing, concourse, down into two sections to a seat: at most 306,699 triangles and
  58 draw calls, never stuck. The boards keep the player off the ice. The way back was walked from the lowest row to the concourse; down the stair and
  out of the door it was not (the run's time was up).
- **Over the budget:** from the places at the ice looking west (yaw 270): 630,000 to 810,000 triangles, up to 66 calls; to the south-west 471,000 to 598,000. The arena is 2,000 to 200,000 of
  that. The rest is the town: when no window is in view, `see()` in `src/interiors.js` still draws the outdoors through one pixel, and that thin line of
  sight runs along the whole campus (measured in the hall at the ice, facing a wall: ground 107,000, buildings 103,000, low ground 64,000).
  Not mended: that file belonged to somebody else at the time. The outdoors could be left out, or its far plane drawn in, when `outRect` is null.

## Not right yet

- 362 seats too few, the most in the corner sections 107, 109, 117 and 119 (23 to 34 each).
- The fourth lift is a shut door; no lounge for friends, no quiet room, no smaller boards over the ends.
- The lobby's west and east white walls are bare; the club has few people on a game night.
- The last small changes (numbers on the round signs, red chairs at the ice, the tone of the statues) were built and tested but not looked at again.
