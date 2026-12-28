# area-overview: a view from above with clickable places

Start: `campus-round-fourteen`. No bakes are needed for the merge (`npm run streets` as always; nothing it reads was changed).

## How it works

A button at the bottom right ("From above", with the key on it) lifts the camera out of the player's back to a slanted view of the
campus, the avenue level, the river behind it. The mouse is free there. A click on a building or a sign opens a card: name, a line
or two, **Go there** and **Show the way**. The same button ("Back down"), M or Escape bring the camera back to the player.

The game **goes on** meanwhile: standing still would have needed a hook in every system, going on needed none. The player stands
where they are; none of their keys gets through. Traffic and people stay round the player until the view is 110 m away, then they
go along with it. On the way down, or after "Go there", the streets round the player are filled anew, as after the start menu.

| | |
|---|---|
| M, the button | up, and down again |
| Escape | down |
| drag; arrows or W A S D | move the view, inside the player's world |
| wheel, two fingers, + and -, the two buttons | zoom, 175 to 620 m from what it looks at |
| Tab, Enter | from sign to sign, open its card; the focus is visible |
| B | the passport opens over it |

- From a room there is a short fade instead of a flight through the ceiling; with "reduced motion" a plain cut.
- What can be clicked at 13:00 on a weekday: 490 buildings (20 with a name of their own), 7 stops (also the starting places of the menu),
  32 places of the passport (a ring: no stamp yet, the card shows its hint; green: the stamp is there), 8 things going on, 8 errands
  (only the current one while one is under way), 14 bike stations.
- Signs never cover each other: the more important one stays, the other becomes a ring or goes. Hovering a ring says its name.
- Go there: before the building's door (of wide doors the one nearest the avenue), else the side towards a street, always with room
  to stand and a way on. A bike stays where it was, and the card says so; the dog and the lost student come along, and so does what is carried.
- Show the way: a yellow dashed line along the walks and crossings, one draw call; it goes when one is there.
- Names: only what the game says already (stops, passport, errands), in the table `NAMES`. The map data's real names are not used
  (the test compares). Others are "A building", "A town house" or "A tall building", with the nearest thing that has a name.

Files: `src/overview.js`, `src/overview.css`, `src/overview-places.js` (pure), `src/overview-way.js`. Hooks: five lines in `src/main.js`, the key in
`index.html`, `leaveBike()` in `src/player.js`, `leave()` in `src/interiors.js`, `setShadowBox()` in `src/daynight.js`. Nothing but the button exists before the
first opening. While the view stands still nothing is written; new signs are looked for every two seconds.

## Counts

High quality, 18:00, 1280 x 720, software drawing, most of four pictures; triangles in thousands / draw calls, by distance to the aim:

| | 175 m | 330 m (where it opens) | 360 m | 490 m | 620 m |
|---|---|---|---|---|---|
| chapel | 334 / 62 | 405 / 55 | 409 / 54 | 351 / 46 | 345 / 41 |
| east of the chapel | 385 / 58 | 435 / 54 | 442 / 52 | 391 / 45 | 375 / 42 |
| Kenmore | 374 / 53 | 400 / 49 | 414 / 50 | 305 / 39 | 297 / 37 |
| the bridge | 236 / 55 | 346 / 51 | not measured | 318 / 45 | 307 / 39 |
| Packard's Corner | 242 / 50 | 242 / 48 | not measured | 208 / 35 | 168 / 30 |
| western dormitories | 226 / 51 | 294 / 50 | not measured | 247 / 37 | 211 / 33 |

A lit building and a shown way add one draw call each and are not in the table (64 calls at most by the chapel, by reckoning).
What keeps it there: shadows fade out between 320 and 370 m (they cost up to a third of the picture), cars are not drawn when the aim is
over 500 m away, people and the walls' details are beyond their distances anyway.

## Tests

| | exit code |
|---|---|
| `node tools/test_overview.mjs` (45 s; new, in `npm test`; `tools/build/run.mjs` reads its list from there) | 0 |
| `test_loading`, `test_doors`, `test_passport`, `test_errands` | 0 |
| `test_collision` | **1**, and the same three failures on `campus-round-fourteen` without this work: "never inside the chapel" twice, "baked sheets to hide behind" once |
| `vite build` | 0 |

The new test goes to 36 places and walks on from each, and asks for a place to stand at all 490 buildings. In the browser (Chromium,
software drawing) by hand: key, button, Tab and Enter, drag, wheel, pinch (made-up touch events), the border, bike, errand, from a room, onto the bridge, reduced
motion, the passport on top, by day and at night, wide and 390 px narrow.

## Pictures

- `docs/reports/area-overview/day.jpg`
- `docs/reports/area-overview/night.jpg` (Kenmore, 20:30)
- `docs/reports/area-overview/narrow.jpg` (390 px, with a card and the way)

## Not done, and known

- The whole `npm test` was not run (the brief leaves that to the combined version). Nothing was tried on a real graphics card, a real phone, or Firefox.
- That nothing is allocated from picture to picture is by reading, not measured. While the view moves, the signs' positions are written as text.
- The view cannot be turned; it always looks north. The whole campus does not fit into one picture (620 m is what the budget allows).
- Cars appear and vanish all at once at 500 m while zooming, parked ones by the 260 m on the map that they always had.
- The game has no walking by touch, so on a phone the view works but the player can only be put somewhere.
- "Go there" also works for places without a stamp yet, and can give the stamp at once. If hunting for them should stay a walk, take `goal` away for
  `kind: 'place'` without `have`.
- The way is worked out once; whoever leaves it asks again.
