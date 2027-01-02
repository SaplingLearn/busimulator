# Insides: where they stand (2026-12-26)

Read `docs/interiors-kit.md` first (a worked example that builds as it
stands), then `docs/plan-interiors.md` (the rules, every call, the file format).

## Done
- The engine: walk in through the real front door, stairs, lifts, doors, light by day and night, `?inside=<osm id>`.
- The shared kit of furniture and fittings.
- 264 row houses and Marsh Chapel: 11,451 rooms, 7.0 MB in all.
- The former car showrooms, garages and other automatic types (`auto`, 37 buildings, 2026-12-26): 1,529 rooms, 1.40 MB.
  `tools/interiors/auto.py` lists them; `tools/interiors/_auto/base.py` lays a floor out from cells, `uses.py`, `learn.py`, `work.py` and
  `trade.py` furnish the kinds of room, the `b_*.py` files hold one plan per building.
- Restaurants of Commonwealth Avenue east of the bridge and of Kenmore Square: `food_east.py` (whole ground floors: the hotel's sushi bar and
  oyster house, pizza, the Yemeni kitchen, hot pot at 580, 636 Beacon, the four shops of Warren Towers), `_food_shops.py` (shops inside houses that another module draws:
  the parking house way/468538536, 708 to 714, burgers, doughnuts, the tap room and the tandoor), `_food_kit.py` (laying out by hand), `_food_east_kit.py` (furniture).
- Large halls of residence in the east: `dorms_east.py` (Beacon Street's wedge, 91 and 140 Bay State Road, the former hotel at 575, 14 and 22 Buswell
  Street), rooms in `_dorm_rooms.py`, the whole ground floor of 91 Bay State Road in `_hotel_ground.py`; Warren's shared rooms are `warren_shared()` in `food_east.py`. Sources: `refs/survey/dorms-inside.md`.
  Warren's dining hall on the fourth floor and the stair up to it: `_warren_dining.py` (`refs/survey/warren-dining.md`); it is the one named exception of
  `residences.json` (`upper`). Floor 1 of that inside is the fourth of the building, the towers begin at 2.
  The lobby at 575 stands on a deck: `LEVEL` in `_format.py` lifts the whole inside, and in its plan heights count from the deck.
- Apartment buildings and shops (`flats_shops.py`, 12), other generic buildings (`generic.py`, 15) and the School of Theology (`theology.py`),
  2026-12-26. The two open arcades beside it (way/1007090934, way/1007090938) have nothing inside.
- The arena (way/102384832, 2026-12-28): `arena.py`, `_arena_plan.py` (where everything in the bowl lies), `_arena_bowl.py`, `_arena_halls.py`,
  `_arena_kit.py`: lobby, concourse, bowl with 5,610 seats, ice, the hall at the height of the ice; 101 rooms, 103 kB. A row of up to eight
  seats is one part (`arena_seats_N`), and rows of equal parts are one entry of the file. Game nights: `src/arena/`. Sources: `refs/survey/arena-inside.md`.
- The ice is free whenever `look()` of `src/arena/schedule.js` says NONE: E in the lobby, or at the boards, gives five shots at a goalkeeper.
  - The rules are in `src/arena/shootout.js`, without page or three.js. Tune only `RULE`, then `node --expose-gc tools/test_shootout.mjs`: it plays some thousand
    series and says how many go in, shot by shot. Anywhere at the goal about a quarter, aimed at a corner two thirds, the fifth keeper a third.
  - Going on the ice is another way of walking (`setIndoors()`), going off it is `end()` in `src/arena/shoot-view.js`, from every phase. `leave()` in `src/interiors.js`
    calls it first, so whatever takes the player out of the building takes them off the ice. Who was put somewhere else already stays there.
  - The room does not change while one shoots (the bowl reaches from the ice to the roof), and `feet` of `src/interiors.js` stays where one stood.
- Food places of Commonwealth Avenue west of the bridge (2026-12-27): nine buildings in `food_west.py`; in the auto buildings and the
  wide block way/1119478979 the rooms behind the food signs. One function for every kind of place in `_food_west_sets.py` (`SHOPS`, `LOOKS`),
  its parts in `kit/west_food.py`. An auto building calls one with `F.z("chicken", "eat chicken", ...)` (`_auto/eat.py`), a wide block with
  `shop=pizzeria 3.2-8.3 0.4-9.1`. Layouts are ESTIMATE.
  Rooms with many seats use the light pieces of that kit (`fw_chair_*`, `fw_stool*`, `fw_table_*`, `fw_booth`, `fw_dome`, `fw_duct`, `fw_rack`:
  a fifth to a half of the triangles of the older ones). Every floor of the nine was under 80,000 with the food places alone (now, with the rooms of `_west_rooms.py`, way/29680682 has 125,000, way/29927783 120,000). Over 90,000 because a dozen other rooms share
  the ground floor: way/1189678819, 1189678820, 1189678818, 212272917, 29823830 (105,000 to 156,000; the food place with its kitchen 29,000 to 41,000).
- The student union's first floor (`union.py`, way/130209090, 2026-12-27): one comes in through the Link, which belongs to the library's inside
  (`library.py`), or from the court. `_union_lobby.py`, `_union_food.py` (food court), `_union_rooms.py` (lounge, coffee, shop, back court), furniture in
  `_union_kit.py`, `_union_food_kit.py`. Known and estimated: `refs/survey/student-union-inside.md`, `student-union-food-court.md`.
- The main library (`library.py`, `_library_hall.py`, `_library_rooms.py`, `_library_kit.py`, 2026-12-27): its first floor, and the Link, which lies in the
  union's outline (`merge()` lends its walls, windows and doors; the union's own inside meets it with `I.link`). The other floors stay
  closed. Sources: `refs/survey/library-inside.md`.
- Shop glass with nothing behind it, west of the bridge (2026-12-27): `_west_rooms.py` has the rooms that are no restaurants (supermarket round the coffee shop of way/29680682,
  five small shops in the bent row way/29788111, the shared ground floor of the student village way/29927783; all ESTIMATE), `kit/west_shop.py` their light parts. `_plans.beside_doors(b)` cuts
  a wide pane with a door in it into the panes beside and over that door: call it before the plan where a front of that kind comes out as a wall.
- The recreation center (`gym.py` and `_gym_*.py`, way/102385045, 2026-12-28): all five floors, 96 rooms, 175 kB. Round walls: `House.curved`, `join`, `rail`
  in `_gym_kit.py`. People who move (laps, lanes, machines): `src/inside-gym.js`. Known and estimated: `refs/survey/gym-inside.md`.
- The college of arts and sciences (`cas.py`, `_cas_plan.py`, `_cas_low.py`, `_cas_halls.py`, `_cas_upper.py`, way/1007090939, 1 January 2027): basement and six floors.
  No plan of the house is published: which rooms there are, their seats and boards are known, their places along the corridor are not. Doors nobody knows anything of stay shut
  (`SHUT`), and so do the double doors at the east end of every corridor, towards way/1007090940 (`hayden.py`; the two are not joined yet). Sources, and what is invented: `refs/survey/cas-inside.md`.
- The computing tower (`cds.py`, `_cds_rooms.py`, `_cds_top.py`, way/277434241): floors 1, 2 and, since 31 December 2026, 17, with glass to the river, the east and the avenue. The west is walls: the look that way was 532,000 triangles.
  `I.floor(16, ...)` after `I.floor(1, ...)` is allowed: the floors between are not there, the lifts have no stop on them, the stair is barred at 2.

That is every one of the first 332 buildings. The scores of the houses and the chapel (265) were given by the builder, mostly from the
automatic test; 27 of the 264 houses were looked at in pictures then, and 34 on 2026-12-26 inside today's game.

- The first three of the large ones (2027-01-01): the domed auditorium (`auditorium.py`), the classroom building at Kenmore (`kenmore_class.py`), the
  Tudor house on Bay State Road (`castle.py`). Known and estimated: `refs/survey/auditorium-inside.md`, `kenmore-classrooms-inside.md`, `castle-inside.md`.
- The second four (2027-01-01), arts and performance: the studio theatre at 820 (`booth.py`), the concert hall at 685 (`hayden.py`), the college of the arts at
  855 and the wing behind it (`fine_arts.py`). Known and estimated: `refs/survey/booth-inside.md`, `hayden-inside.md`, `fine-arts-inside.md`.
- The third batch (2027-01-02), two schools on the avenue, three floors each: communication at 640 (`communication.py`) and health sciences at 635 (`sargent.py`).
  The two black studios of the first are darker than other rooms on purpose (`DARK_PLACES` in `tools/test_interiors.mjs`). Known and estimated: `refs/survey/communication-inside.md`, `sargent-inside.md`.

## Left: the other large buildings
Which ones, in groups, and the order proposed: `docs/plan-interiors-large.md` (119 without an inside, 27 of them outside the player's border). Build an
inside only after its outside is finished: doors, windows and storeys come from the outside by themselves. Then look whether the door can be reached.

## The way in (2026-12-26)
The outsides were redrawn after the 265 insides had been built: 72 of them no longer fitted. Now the way in follows the drawn door by
itself (`docs/interiors-kit.md`, "The way in"):
- The vestibule lies at the height of the drawn threshold, and as many steps as are needed lead up inside it to the hall. A shop's floor
  is as high as its threshold.
- Only doors to the street count as front doors. A yard door is a way in where a hall, a kitchen or a shop lies behind it at the same
  height; otherwise it stays closed.
- In a row, each house gets the door that is drawn before it. A house without a door is one with its neighbour (way/697017063).
- way/29631663 and way/822626746 are blocks with floors of their own (`FLOORS` in `_rows_data.py`): their windows do not stand at the
  usual heights.
  On their ground floor every room is drawn and none stands before the panes (`ALL_OPEN`, `behind_glass` in `_block.py`).
- Glass on the ground floor has a room behind it. Where nobody may go in (shut for good, tenant not known, no door modelled outside) the
  room hangs on a door with `state="shut"`: the generator warns "behind a shut door", which is meant so (the hotel on Kenmore Square,
  the corner at way/485214630). A pane with a door in it needs `beside_doors` (`_plans.py`), or it gets no
  opening; `glass_over` (`_food_kit.py`) only where the pane is recorded down to the ground and stone fills its foot (the hotel).
  `tools/interiors/_food_rooms.py` holds the rooms beside the restaurants.
- The chapel takes its floor from the threshold and its windows from the outside.

## Looked at in pictures (2026-12-27)
About 40 buildings of all kinds on a real graphics card, a ground floor, a stair and an upper floor each. What was a rule and is mended:
- The glass of the skylights that stand on roofs (`_skylight` in `_facade.py`) counts neither as attic windows nor as a court: 216 row
  houses had got a floor on top of their roof.
- Sun came through the slit between a ceiling and its wall, as a band of dots along the top of walls: `LID` and `OVER` in `src/interiors-building.js`.
- What is flat on a wall was thinner than the slack of the overlap test: 2,439 pictures, posters, mirrors and switches hung over one
  another in 274 buildings and flickered. Now they keep apart, off the hand rails, and do not hang half behind a bookcase (`_flat`, `_dress.py`).
- A hand rail ends where its wall ends. The mirror over a row of basins stands in front of the cap of a tiled dado.
- The Law library's wing (way/29936567) has a plan of its own; `testhouse.py` now only shows how the calls are used.

## Rules added with the tidying of 2026-12-29
- A house has at most one games room and one laundry, wherever they are (`large` in `rows.py`). Several houses in one building have one each.
- No large bare patch in the middle of a room: `Dress.fill` (`_dress.py`) puts further groups there while a bare circle is left, and takes one
  away again that closes a way. The sets of `_sets.py` ask for it through `more()`, the generic uses through the table in `_auto/fill.py`.
- What hangs from the ceiling is tidied in `Dress.ceiling()` (called by `finish()`): no hood in a hood, no lamp in an air duct. Who changes a
  part afterwards calls it again. In a corridor lower than 3.2 m the lamps lie flush, no pendant hangs before a lift.
- `picture_landscape`, `picture_abstract` and `poster` have a second and a third kind that take turns by themselves (`IN_TURN` in `_builder.py`).
  A shared common room has four arrangements, by the house's own dice.
- A stair's rail stands on posts where its side is open to the lower room; along a wall it has brackets.
- A room without windows has the same light at noon and at night (`windowless()` and the lamp's share, `strengths()`, in `src/interiors-eyes.js`: lamps are measured against
  the picture's exposure of the hour, `EXPOSURE` in `src/look.js`). Each side of a door leaf has the light of the room it looks into (`itemLight`).
- No room is darker in the evening or at night than by day (owner, 31 December 2026): `src/interiors-eyes.js`. For who is in the house the lamps go on
  while the day fades (from 17:00), and a room with weak lamps is made brighter until it has nearly the light of one o'clock (`liftFor()`); both
  come while one walks up to the door. The test asks it of every room at every quarter of an hour. Rooms with black walls (`DARK_PLACES` there: a
  theatre, two film studios, a lobby, a front hall) are darker than the others at any hour.
- Corners are rounded to three places before they are put on the file's grid (`_format.py`): two ways to the same corner gave a gap of 3 mm.

## People in the rooms
See "People" in `docs/plan-interiors.md`; `node --expose-gc tools/test_inside_people.mjs`. It checks every seat and every way in every building.
- The large student halls of the west: `dorms_west.py` (Student Village II, the third West Campus hall with its podium, 1019 Commonwealth Avenue), `_west_dining_halls.py` (the two halls over the dining hall), `food_west.py` (Student Village I); rooms in `_dorm_rooms_west.py`, pieces in `kit/dorm_hall.py`; what is known: `refs/survey/dorms-inside-west.md`.
- One inside may go through several buildings: `west_dining.py` adds walls and windows of its neighbours to its own (`merge()`), has a front
  door in two of them, and draws each in a plan turned to it (`Plan`). `b.W` then has to cover the farthest corner: the file's unit comes from it.

## Known faults
- 477 of 15,395 windows have something tall (a wardrobe, a bookcase, a refrigerator) before at least a quarter of them.
- 3,573 of the 15,205 windows of the row houses have no room behind them: 3,050 in the 27 wide blocks, where most flats are closed
  doors, the rest at corner towers and canted corners outside of the plan's right angles (most: relation/9685985 half of them,
  relation/9685966 44 percent, way/871988068 38). From outside nothing shows.
- relation/9712512 and 9712513 have no door between them: only closets, washrooms and bedrooms touch there.
- way/29802915 has 268,499 triangles of furniture on one floor, but in five separate houses: at most 59,560 can be seen together.
- No stairs inside a round void. A front door set back more than about 3 m is not supported by `I.entry`.
- Rows of seats save bytes, not triangles. The arena and the large halls need rows of seats as parts of their own.
- 26 buildings have no drawn front door (list in `docs/plan-interiors.md`); their modules have to place it.
- The frame rate on a real graphics card was never measured.

## After an outside changes
    npm run buildings
    npm run interiors                    draws only the buildings that changed; exit code 1 and a list if one is faulty
    node tools/test_interiors.mjs
    node tools/test_doors.mjs            every front door, reached from the street past everything that stands there
`npm run buildings` also renews `tools/interiors/facades.json`. If a merge touches
`public/interiors/kit.bin` or `index.json`, take either side and run the generator again.
