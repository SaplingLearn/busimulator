# Plan: the floors of the dormitories, after the university's published plans

Status: built for the thirteen large halls, 29 December 2026. Sources, counts and doubts: `refs/survey/dorm-rooms.md`. Floor by floor: `refs/survey/dorm-rooms.csv`.

## What the owner decided (29 December 2026)

- Every floor of a hall is there, with the layout it really has, and one can walk over it.
- Every student's door is where the plan has it, and locked. Nothing is built behind it. This is the rule of 28 December ("none of the dorms they shoud be able to walk into"), unchanged.
- What the residents share is real rooms one enters: washrooms, lounges, study rooms, laundries, kitchens.
- Every floor can be reached by lift; in the lift ↑ and ↓ choose the floor.

An earlier version of this plan asked for a decision about the rooms themselves. That is answered, so its part about furnishing them is shelved (at the end).

## What is built

| Hall | Floors after a published plan | Lift |
|---|---|---|
| Claflin | 2 to 13 | lobby |
| Sleeper | 2 to 13 | lobby |
| Rich | 2 to 13 | lobby |
| Warren Towers, two of three towers | 5 to 18 each | two, one a tower |
| The Towers, both | 2 to 9 | two, one a tower |
| 575 Commonwealth | 2 to 7 | lobby |
| 610 Beacon with its annex | 2 to 9 | two, and a short one between the annex's levels |
| Kilachand | 2 to 8, and 9 by hand (study floor) | two |
| 580 Commonwealth | 2 to 11 | residents' passage |
| 1019 Commonwealth | 2 to 6 | lobby |
| 14 Buswell | 2 to 6 | hall |
| 33 Harry Agganis Way | 3 to 25 | one, from the level below |
| 10 Buick Street | 1 to 17 (corrected; the 18th was there before, its plan is not published) | two, one a slab |

## How a floor is made

    published drawing  ->  a sheet, typed by hand in metres of the game's building  ->  raise_floors  ->  rooms, doors, stairs, lifts, furniture  ->  checks

1. **Sheet** (`tools/interiors/_dorm_sheets.py`, `_dorm_sheets_east.py`). The drawing is laid over the outline of the game's building and stretched to it. Then a
   person writes down where the corridors, lift halls, stairs and shared rooms lie, how they join, and where every student's door stands and for how many people it is.
   No room numbers. Floors that are alike share one sheet, so they are stored once.
2. **Engine** (`_dorm_floors.py`, `raise_floors`). Makes the rooms, puts each way on the wall two rooms share, hangs a shut door at every student's place, runs the stairs
   from sheet to sheet, and one lift through all of them. The other lifts of a bank are doors that stay shut.
3. **Furniture** (`_dorm_floor_rooms.py`): one rule for each kind of shared room. Washers and dryers along the walls, cubicles and basins, sofas, study tables, a kitchen.
   Which kind of room it is comes from the drawing; what stands in it is ESTIMATE.
4. **Ground floor.** No plan of a lobby is published. Where the lobby drawn earlier and the plan above do not meet, the lift's car stands at another place on that floor
   (`places`), and whoever rides is moved and turned with it. So the stairs join the upper floors only.

## The lift

`src/lift-panel.js`, `src/lift-floors.js`. Entering a lift shows the list of its floors, the highest on top, the one you are on marked. ↑ and ↓ move the choice, Home and End jump,
E or Enter goes. A long list scrolls and fades at its ends. While the panel is there the arrows do not turn the view; W A S D and the mouse work as ever.

## Checks

- `tools/test_dorm_floors.py`: singles, doubles, triples, quads, washrooms, lounges and laundries of every sheet against the published numbers; for suites and flats the number of doors;
  every room of a sheet can be walked to from the lift; every door lies on a corridor.
- `tools/test_interiors.mjs`: the game's own walking code goes to every room of every floor on foot and by lift, and finds no way into a student's room.
- `tools/test_lift_panel.mjs`: the list, the keys, and that every lift in the game gives a usable list.

## What is not exact, and what is missing

1. **Not to scale.** The drawings say so themselves. Order, number and neighbours are the published ones; metres are ESTIMATE. The drawing of The Towers is about 1.5 times too wide for the building.
2. **575 Commonwealth**: six floors of rooms are published, the outside of the game has five storeys. **14 Buswell**: five above the ground floor are published, the game has four. The insides follow the plans.
3. **610 Beacon**: the annex's levels lie between those of the main house; here they are at the same height but for one step of the short lift.
4. **Warren**: the middle tower is being rebuilt and stays shut. The first takes the drawing of 2026, the third the old one. That both hold for floors 5 or 6 to 18 is ESTIMATE.
5. **Not published** by the housing office: Kilachand's 9th floor, the 2nd (study rooms) and the 26th of 33 Harry Agganis Way. The first is
   drawn by hand from its architect's drawing and photographs (`refs/survey/kilachand-ninth.md`), the other two are not built.
6. **580 Commonwealth**: the ground floor is the restaurant and shared rooms as before, not the ten studios of the published 1st floor.
7. **Houses**: the about 175 small residences (Bay State Road, Beacon Street, Buswell Street, Park Drive and others), with 22 and 24 Buswell, keep the floors the game already had, made by the rule in
   `rows.py`. They have no lift. Their plans are counted in `dorm-rooms.csv` but not drawn. That would be the next step: the same engine, a sheet for each house or type of house.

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

## Shelved: inside the students' rooms

The owner does not want these rooms built. Kept because the reading and the trial are done.

A short recipe says which rooms are on a floor and in which order; the building says where walls can stand; rules place the furniture; chance only chooses colours and things.

### Walls along a front

Each front is one line with windows on it. Choose the places of the cross walls, in steps of 0.1 m, that make the sum least:

    cost(room) = ((width - wanted) / wanted)^2 + 0.5 * |windows it has - windows it wants|
    never: a wall within 8 cm of a pane

Wanted widths are the recipe's, scaled to the length of the front. Dynamic programming finds the best answer, not just a good one; a front takes well
under half a second. Three cases:
- **Windows one by one** (West Campus, Warren, houses): as above.
- **One sheet of glass over many rooms** (The Towers, 575 Commonwealth): panes over 12 m do not count; walls fall on the even pitch, and the glass hides them.
- **No answer, or a cost over 0.25**: the build stops and says so. It never squeezes rooms in.

### Inside the front: by type of building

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

### Furniture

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

### Things

A person is made up for each bed from a seed: tidy or not, one of a few interests, two colours. It chooses bedspread, rug, posters, lamp, plant, books,
laundry, guitar. Only parts of the kit, no brands, no lettering, no names. To keep files small choose among three or four sets per kind of room, not
anew in every room; tints may always differ.

### No drawing

27 residences have none. They get the recipe of the nearest house of the same type and width, marked `ESTIMATE` in the file. None of it is presented as known.

### The trial

A trial in Python, outside the repository, tried the walls on fronts of the game's real buildings and the furniture on one floor.

| Front | Rooms | Windows as wanted | Widths off, mean | Remark |
|---|---|---|---|---|
| Claflin, both sides | 12 and 12 | 24 of 24 | 1.4 % | the two triples fall on the two wide bays by themselves |
| Warren, third tower | 9 | 9 of 9 | 1.5 % | the mirror image is clearly worse, so the direction is certain |
| Warren, first tower | 9 | 9 of 9 | 3.2 % | the corner triple is off by 16 % |
| 10 Buick, one side | 8 | 8 of 8 | 2.0 % | the mirror image fits as well: the recipe must say which way |
| The Towers | 8 | not tested | 1.0 % | one sheet of glass: only the pitch is known |
| 575 Commonwealth | 16 | not tested | 1.1 % | the same |
| 1019 Commonwealth | 14 | 10 of 14 | 8.0 % | the windows disagree: the game's front has 18 even ones, the drawing fewer rooms |

The two towers of Warren were taken for each other in this trial (seen later): the first, new one is the eastern. The floors that are built have it right.

Would the arrangements fit elsewhere? Tried on 1,833 published rooms and flats, scaled to the game's buildings: every room of the large halls, 100 % of the triples, 99 % of the
doubles and 97 % of the singles in houses take one. This test looks at length and width only, not at bows, doors and chimneys, so the true share is lower.
Flats were measured whole, not by bedroom, and say nothing yet.

### The drawings' rights

They are the university's. This repository takes facts from them (how many, which kind, which order, where) and holds no image of them.
