# The ground floors of Kilachand Hall and Warren Towers after their photographs

Branch `area-dorms-ground`, on top of 7b72bc99, 30 December 2026. Sources, and what is READ, PHOTO, PLAN or ESTIMATE: `refs/survey/dorms-inside.md`.
Code: `tools/interiors/_hotel_ground.py` (new: the whole ground floor of 91 Bay State Road), `dorms_east.py`, `_dorms_kit.py`, `food_east.py`
(`warren_shared()` and the rooms under it). Nothing above the ground floor was touched. No student's room and no flat can be entered.

## Kilachand Hall, way/29863053

- Before: dark panels, chequered floor, brass lamps, gates, green walls. The photographs of 2013, 2023 and 2025 show none of that. Everything new:
- Lobby: pale planks, grey-beige walls with white rails, desk of oak with a cobalt band before cobalt glass, a round arch, four columns (one in oak), white French doors under a
  half-wheel of glass, two islands of grey sofas and orange chairs under lamps of orange ribbons, red chairs and a round table at the front windows.
- Common room, 263 m2, an L behind the lobby and in the east wing: oak wall with a long fire, beige sofas with navy cushions, blue one-piece chairs, the
  piano, round tables with red chairs, a long table, tables at the windows with thin lamps, olive curtains, drum lamps.
- West wing: television room, lift lobby, letters (no parcel lockers: parcels go to another hall), vending machines, laundry as a narrow aisle, bicycles.
- East wing: multipurpose room, seminar room, kitchen with oak cupboards, green mosaic and blue drop lamps. Offices stay shut.
- **One door instead of two.** The inside had a door at the end of the east wing; outside there is brick and windows (the photographs too). Its record in
  `facades.json` is left over from the generator; the inside leaves it out now, and the room shows its real windows.
- The stairs' shut door in the east lobby opened on the common room's wall: it stands beside the lift now.

## Warren Towers, relation/20512578

- The orange-red floor was plainly wrong: glossy pale squares with teal ones, as in the photographs. The wall of red wood in the hall is gone (it was the old way
  into the dining hall, taken out in 2026).
- Common room: square columns, long oak tables with blue armchairs, sofas in a corner. Games room: red and cream walls with a white band, blank
  posters, table tennis, table football, two pool tables, high oak stools. Laundry: white tiles, terracotta over them, black door frame. Bicycles: hoops on
  bare concrete before a wire fence. Hall: benches, notices, the shut doors to the stairs beside the lifts and no longer before other rooms.
- Lobby: floor of large dark slabs, white walls. Its walls, doors, desk and gates stand where they stood: there is room for the way up to the dining hall.
- Television, study and practice room, letters: no photograph was found. Left as they were, but for the floor of the letters and some chairs and stands.

## People

At the desk of Kilachand's lobby, at both pianos, a walker between Warren's towers, readers and players on the new seats (`src/inside-places.js`).
"Multipurpose room" and "residents' hall" are known there and in `src/front-looks.js`.

## How it was looked at

Two rounds of pictures of every room of both ground floors, by day (13 h) and in the second round also in the evening (21 h), beside the photographs; eleven views, most
of them from the street through the windows. After the first round walls and floors were made darker: in the game's light they had come out nearly white, the
photographs show grey-beige, brown-grey and cream. The street shows the real inside behind every pane that was looked at, from about eleven metres on; farther off
the usual made-up rooms stand there.

Walked with the keys, out and in again: Kilachand's door, two of the three doors of Warren's lobby, the six doors of the shops. All work. The third door of
the lobby was not walked; `test_doors.mjs` finds it reachable.

## Numbers

| | Kilachand before | after | Warren before | after |
|---|---|---|---|---|
| file | 71.8 kB | 82.1 kB | 81.4 kB | 81.9 kB |
| rooms, all floors | 104 | 102 | 414 | 414 |
| pieces, all floors | 1163 | 1179 | 3592 | 3609 |
| front doors | 2 | 1 | 9 | 9 |

Dearest picture inside: Kilachand 48 draw calls, 216,000 triangles, of these at most 8 calls and 80,000 triangles from the inside. Warren 58 calls (sandwich
shop, evening) and 298,000 triangles (coffee house, day), both not touched; its shared rooms and lobby at most 50 calls. The street picture of Warren's coffee house has 62 calls,
as before. `kit.bin` 1,487,625 bytes (before: 1,486,253).

## Tests

- `test_interiors.mjs` for both: 833 checks pass. `test_dorm_floors.py`: 1811 pass. `test_doors.mjs`: all 581 front doors can be reached.
- `test_inside_people.mjs`: both fine. `test_rooms.mjs`: 9301 pass. `test_lift_panel.mjs`: 227 pass. `test_front_glass.mjs`: 193,291 pass.
- The whole suite was not run.

## Still not right

- Kilachand's common room lies in truth in the court, which is built over; the outside here has an open court. So the lobby is 8.6 m deep and not 12.4, and
  the common room is an L.
- Outside, on the end of Kilachand's east wing, the old false door has left traces, as before this work: slits of glass in the brick between the windows, a thin line of light in the evening,
  a path with two pots that leads to the wall. That is in the building's model and in `facades.json`, not in the inside.
- Warren's shared rooms are in truth on the fourth floor. Its lobby has three lift doors on the back wall; the builders' plan shows two escalators there and one
  lift in the front corner (places in the survey note).
- Rooms without a photograph: Kilachand's television, multipurpose and seminar room, letters, bicycles; Warren's television, study and practice room, letters.

## For the merge

- `kit.bin`, `index.json` and `public/data/fronts.json` belong to all buildings: bake again after the merge (`python3 tools/make_interiors.py way/29863053
  relation/20512578`, then `npm run fronts`).
- `food_east.py`: one line of `warren()` changed, the finishes of the lobby. The way up to the dining hall may touch the same line.
