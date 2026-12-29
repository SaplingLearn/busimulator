# Plan: dorm rooms, made by rule from what the university publishes

Status: proposal, 29 December 2026. Only this plan, its sources and one drawing are new; no game code, no baked data, no rule is changed.
Sources, counts and doubts: `refs/survey/dorm-rooms.md`. The counts floor by floor: `refs/survey/dorm-rooms.csv`.

## The owner has to decide one thing first

The owner's rule of 28 December 2026 stands: "none of the dorms they shoud be able to walk into" (`docs/plan-interiors.md`, "Residences").
The contract says of those doors: "with nothing built behind them". This plan makes rooms behind them, so it cannot go into the game before the
owner has chosen:

| | What the player gets | What has to change |
|---|---|---|
| **Nothing in the game** | Rooms exist in the generator and a page under `dev/` only | nothing |
| **Mode A: look, do not enter** (recommended) | Doors stay shut. From the street and the courts the rooms behind the glass are the right ones: right width, right number of beds, desk at the window | the words "nothing built behind them". The rule and its test stay. `students_room` in `tools/interiors/_dorm_rooms.py` does this already for a few rooms |
| **Mode B: walk in** | Doors open | the rule itself, `residences.json`, `_residences.py`, `tools/test_interiors.mjs`, `CLAUDE.md` |

Steps 1 to 3 below are the same for all three. No step after them starts without the answer.

## Goal

For every residence of the university in the game, every floor gets the rooms it really has: how many, in which order along the corridor, for one,
two, three or four people, with which bath, kitchen and closet; and each room is furnished the way such a room is used.

Good enough means:
1. Each floor has the published number of singles, doubles, triples, quads or flats. No exception without a written reason.
2. The order of the rooms along each front is the published one, and every room has its own windows: no wall ends on glass.
3. Every student has a bed, a desk with a chair, and a place for clothes. One can walk from the door to each of them.
4. Same input, same bytes. Two rooms of one kind differ in their things, not in their walls.
5. The budgets of `docs/plan-interiors.md` hold.

Not a goal: real room or flat numbers, who lives where, locks, cameras, guards; a copy of a drawing; the marks of the university; private houses.

## What is known

- The housing pages show a drawing for each floor or each typical floor: 188 pages, 799 drawings. They cover **161 of the 188** residences in
  `residences.json`. The other 27 are 23 that only the university's list of 2022 names and 4 that are not resolved.
- In the game's buildings that is 700 drawings for about 800 floors: about 5,550 student rooms, 1,100 flats and 220 studios, some 10,900 beds.
  The middle tower of Warren is not in these numbers: it is being rebuilt.
- Coloured marks say for how many people a room is. In halls and houses a mark is one **room**. In apartment houses it is one **flat**: a "triple"
  there can be two bedrooms and a living room. So flats need one more reading, of which rooms are bedrooms.
- The drawings say "not drawn to scale". They give order, kind, neighbours and rough proportion. **Metres come from the game's own building.**
- One drawing shows furniture: Warren's first tower as rebuilt in 2026. It is the best source there is for how a room is used.

Today's rule for houses, `_dormitory` in `tools/interiors/rows.py`, guesses the number of beds from the floor area (over 25 m2 three, over 11.5 m2 two).
Tried on 600 published rooms in houses it is right for 67 %. Most of its faults are singles in large rooms: area does not tell, so the
number has to be data.

## The idea

Neither a copy of plans nor free invention: a short **recipe** a person can read says what is on a floor and in which order; the **building** says
where walls can stand; **rules** place doors and furniture; **chance** only chooses colours and things.

    recipe (order, kind)  +  shell (outline, windows)  ->  rooms  ->  doors, closets, baths  ->  furniture  ->  things  ->  checks

### 1. Recipe

One file, `tools/interiors/dorm_recipes.json`, typed by hand from the drawings, checked against `dorm-rooms.csv`. No coordinates, no numbers of rooms.

    "way/29889456": {
      "type": "racetrack",
      "source": "housing page, read 29 December 2026",
      "floors": {"4 5 7 8 10 11 13": "a", "3 6 9 12": "b", "2": "c"},
      "a": {
        "lane":  ["12*double"],
        "field": ["5*double", "2*triple:w3", "5*double"],
        "ends":  ["2*single", "2*single"],
        "core":  ["stair", "bath", "lifts", "bath", "stair"]
      }
    }

A room may carry a relative width (`double:1.36`), the number of windows it wants (`w3`), and what belongs to it (`+bath`, `+closet`). A front is named
by what it looks at, never "left" or "right": nearly even fronts cannot be told from their mirror image by fitting (seen in the trial below).

### 2. Floors

`b.storeys` is not safe for upper floors: Warren has 5 there and 18 floors in fact, The Towers 2 and 9. Take the heights from the rows of windows,
grouped by their sills, and give like floors one height (`h=`), so that like rooms are stored once.

### 3. Walls along a front

Each front is one line with windows on it. Choose the places of the cross walls, in steps of 0.1 m, that make the sum least:

    cost(room) = ((width - wanted) / wanted)^2 + 0.5 * |windows it has - windows it wants|
    never: a wall within 8 cm of a pane

Wanted widths are the recipe's, scaled to the length of the front. Dynamic programming finds the best answer, not just a good one; a front takes well
under half a second. Three cases:
- **Windows one by one** (West Campus, Warren, houses): as above.
- **One sheet of glass over many rooms** (The Towers, 575 Commonwealth): panes over 12 m do not count; walls fall on the even pitch, and the glass hides them.
- **No answer, or a cost over 0.25**: the build stops and says so. It never squeezes rooms in.

### 4. Inside the front: by type of building

| Type | Buildings | Plan |
|---|---|---|
| A, racetrack | Claflin, Sleeper, Rich, Warren, The Towers | rooms on both long fronts, corridor round a core with stairs, lifts and shared baths; singles at the ends |
| B, corridor | 575 Commonwealth | rooms both sides, each with its own bath beside the door |
| C, suites | 610 Beacon, Kilachand, 1019 Commonwealth | one to three rooms on a small hall with one bath; the hall opens to the corridor |
| D, flats in a tower | 10 Buick, 33 Harry Agganis, 580 Commonwealth, 14 Buswell | living room and kitchen, bedrooms two and two with a bath between; or a studio with kitchen and bath along the entry |
| E, house | 64 entries: Bay State Road, Beacon, Buswell, Park Drive | front room and back room, stair and bath between, small room beside the bow; closets back to back; chimney breast stays |
| F, house with flats | 71 entries | the same shell; one or two flats a floor, kitchen and bath in the dark middle |

E and F use the shell `_house.py` already makes. The recipe replaces only the guess in `rows.py` of what each room is for.
Order of cutting in all types: core, corridor (1.5 m; 0.9 m within a suite), wet rooms back to back, rooms, closets, doors. A door stands at the
corridor end of a room, at least 0.1 m from the cross wall, hinged on the side without the bed.

### 5. Furniture

Sizes are those of the kit: bed 1.02 x 2.15 m, desk 1.07 x 0.61, wardrobe 0.95 x 0.65. The kit file is almost full (1.48 of 1.5 MB), so **no new parts**.

First the known arrangements, in this order; the first that passes all rules is taken, with its mirror image:

| Room | Arrangements |
|---|---|
| single | desk at the window, bed behind it on one wall; bed one side and desk the other; bed across under the window |
| double | the two sides alike: desk at the window, bed, wardrobe beside the door (as drawn for Warren 2026); beds in line and desks opposite; one bed over the other |
| triple | two beds in line, one opposite, desks in what is left; L; one loft bed and a bunk |
| quad | two and two in line; two bunks |
| flat | each bedroom as above; sofa, table and chairs in the living room; kitchen along the wet wall |

Rules that may not be broken: nothing overlaps; nothing stands in a door's swing, in a bow's glass or in front of a chimney breast; 0.60 m free from the door to every
bed, desk and wardrobe; 0.75 m behind a desk. Wishes, by weight: desk at daylight; the head of the bed not at the door; tall things away from windows; the two halves alike.

If none passes: try the pieces wall by wall, largest first, at most 2,000 tries with `b.rng("dorm", floor, room)`; then beds one over the other. If
that fails as well the build stops and names the room. Leaving out somebody's bed is not a way out.

### 6. Things

A person is made up for each bed from a seed: tidy or not, one of a few interests, two colours. It chooses bedspread, rug, posters, lamp, plant, books,
laundry, guitar. Only parts of the kit, no brands, no lettering, no names. To keep files small choose among three or four sets per kind of room, not
anew in every room; tints may always differ.

### 7. No drawing

27 residences have none. They get the recipe of the nearest house of the same type and width, marked `ESTIMATE` in the file. None of it is presented as known.

## The trial

A trial in Python, outside the repository, ran step 3 on fronts of the game's real buildings and step 5 on one floor.

| Front | Rooms | Windows as wanted | Widths off, mean | Remark |
|---|---|---|---|---|
| Claflin, both sides | 12 and 12 | 24 of 24 | 1.4 % | the two triples fall on the two wide bays by themselves |
| Warren, third tower | 9 | 9 of 9 | 1.5 % | the mirror image is clearly worse, so the direction is certain |
| Warren, first tower | 9 | 9 of 9 | 3.2 % | the corner triple is off by 16 % |
| 10 Buick, one side | 8 | 8 of 8 | 2.0 % | the mirror image fits as well: the recipe must say which way |
| The Towers | 8 | not tested | 1.0 % | one sheet of glass: only the pitch is known |
| 575 Commonwealth | 16 | not tested | 1.1 % | the same |
| **1019 Commonwealth** | 14 | **10 of 14** | 8.0 % | **does not fit.** The game's front has 18 even windows, the drawing fewer rooms. Look at the outside again first |

![A floor of Claflin made by the trial](plan-dorm-rooms-claflin.svg)

A made floor of Claflin: 22 doubles, 2 triples and 4 singles, as published; no piece of furniture overlaps another or leaves its room. In this picture the
walls of the 24 rooms along the fronts were found by the rule. The core, the depth of the rooms and the four singles at the ends were set by hand.

Would the arrangements fit elsewhere? Tried on 1,833 published rooms and flats, scaled to the game's buildings: every room of the large halls, 100 % of the triples, 99 % of the
doubles and 97 % of the singles in houses take one. This test looks at length and width only, not at bows, doors and chimneys, so the true share is lower.
Flats were measured whole, not by bedroom, and say nothing yet.

## Size and speed

- Files: all insides are 9.7 of 25 MB. Before the rooms of students were taken out on 28 December the residences were 4.5 MB, now 2.9 MB, so the houses' rooms cost
  about 1.6 MB. The large halls come on top; a typical floor is stored once. Stop if all insides pass 14 MB or a building 400 kB.
- Triangles: a bed, desk, chair and wardrobe are about 1,280 near by and 320 far off. A floor of Warren with 132 people would be about 170,000 near by, of 250,000 allowed.
  In mode A only rooms at the windows are drawn, with the simple furniture.
- Both are estimates from the kit's tables, not measured in the game.

## Steps

Each step is a pull request of its own and leaves the tests green.

1. **Recipes and their check.** `dorm_recipes.json` for Claflin, Sleeper, Rich and Warren; `tools/test_dorm_recipes.py`: numbers against `dorm-rooms.csv`, no digits that look
   like a room number, every floor covered once.
2. **Walls.** `tools/interiors/_dorm_align.py` with floors, fronts and types A and B. Done when the four halls and The Towers pass with no cost over 0.25.
3. **Furniture and a page to look at it.** `_dorm_furnish.py`, and `dev/dorms.html` with a floor from above and one room at eye level, not linked from the game. **The owner looks here and decides.**
4. **West Campus and Warren in the game**, in the mode chosen. Measure file size and frame time before going on.
5. **The other large halls**: The Towers, 610 Beacon, Kilachand, the two Student Villages, 580 Commonwealth, 14 Buswell. 575 and 1019 Commonwealth only after their questions below.
6. **Houses, type E**, street by street: Bay State Road first, it has the most.
7. **Houses with flats, type F**, after reading which rooms are bedrooms. Then the 27 without a drawing.

## Checks

`tools/test_dorm_rooms.py`, over every room made:
- singles, doubles, triples, quads and flats per floor equal the table;
- beds, desks, chairs and wardrobes equal the people;
- nothing overlaps, nothing outside its room, no wall on a pane;
- on a grid of 0.1 m a person 0.5 m wide gets from the door to every bed and desk;
- every bedroom has a window; a room without one is written down with its source;
- a second build gives the same bytes;
- in mode A `tools/test_interiors.mjs` stays as it is and passes: nobody gets into a room.

By eye, as for every inside: for each type one floor beside its drawing, by somebody who did not build it.

## Open questions

1. **Owner:** nothing, mode A or mode B?
2. **575 Commonwealth:** the drawings are for floors 2 to 7, six floors of rooms. The game has five, read from a photo and a filing (`refs/survey/hojo-decks-and-garage.md`). One is wrong, or the numbers count a deck.
3. **1019 Commonwealth:** windows and drawing disagree, see the trial.
4. **Warren:** the first tower takes the drawing of 2026, the third the old one until it is rebuilt. Which floors the new drawing covers is not said; taken as 5 to 18. The middle one is shut and gets no rooms until it is done.
5. **The drawings' rights:** they are the university's. This plan takes facts from them (how many, which kind, which order) and puts no image into the repository. If the owner wants it stricter, the recipes can be kept to numbers and type only.
6. **Counts by program:** right on the sheets looked at by eye, but on crowded ones off by up to four between two readings. Whoever types a recipe counts again.
