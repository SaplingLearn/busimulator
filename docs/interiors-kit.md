# Building an inside: a working guide

`docs/plan-interiors.md` is the contract: every call, the file formats, the checks. This page is how to get from there to a
finished building, for whoever writes `tools/interiors/<area>.py`. Read the privacy section of the contract first; the
rulings given with your task win over any dossier.

## The way through

1. `python3 tools/make_interiors.py --facade way/123`: size, outline, storeys, every door and window in plan metres. These
   are the facts your plan has to fit. Do not type door or window places into your module: use `b.doors`, `b.windows`,
   `b.storeys`, `b.area()`, because the outside may still move.
2. Rooms, ways, stairs. Then `--plan way/123 out.svg --floor 0` and look at the drawing before any picture.
3. Furniture, lamps, fittings.
4. `python3 tools/make_interiors.py way/123` until it says nothing but warnings you can explain, then
   `node tools/test_interiors.mjs way/123`: it walks in by every front door, through every room and out again.
5. Pictures by day and at 21:00 (below). Look at each one and fix what is wrong. Repeat.
6. Score it against "Definition of done" in the contract. Commit the module and `public/interiors`.

While you work, write to a folder of your own (`--out /somewhere`, `test_interiors.mjs --dir /somewhere`): nothing else is
touched, and only your buildings are in it.

## A worked example

A small house of offices with its door in the middle: a hall behind the door with the stair, a room on either side, three
floors from one loop. It builds without an error as it stands.

```python
"""12 Example Street: a small house of offices, three floors. ESTIMATE throughout: invented, typical rooms."""
from ._materials import M

BUILDINGS = {"way/29584368"}
MATERIALS = {"example_floor": M("#A9794A", "boards", 0.10, 0.08, 0.2)}          # names start with your area
OAK, BLUE = "#9A6036", "#3A5470"


def build(I, b):
    # 1 floors: heights from the facade
    floors = range(len(b.storeys) - 1)
    for k in floors:
        I.floor(k)
    # 2 rooms: closed cells with 0.12 m of wall between them, the outer walls 0.35 m inside the outline
    u0, v0, u1, v1 = b.area()                       # the largest rectangle that fits
    d = b.doors[0]
    h0, h1 = d.u - 1.1, d.u + 1.1                   # the hall stands behind the drawn front door
    halls, look = [], dict(floor_mat="example_floor", wall_mat="paint_cream", crown="trim_white")
    for k in floors:
        hall = I.room(f"hall {k}", k, rect=(h0, v0, h1, v1), lamps="always", **look)
        office = I.room(f"office {k}", k, rect=(u0, v0, h0 - 0.12, 5.6), **look)
        store = I.room(f"store {k}", k, rect=(u0, 5.72, h0 - 0.12, v1), **look)
        other = I.room(("kitchen", "meeting room", "library")[k], k, rect=(h1 + 0.12, v0, u1, v1), **{**look, "wall_mat": "paint_sage"})
        # 3 ways: the front door, doors between rooms, the stair from the floor below
        if k == 0:
            I.entry(hall, d)
        I.door(hall, office, at=2.6, into=office)
        I.door(hall, other, at=2.6, into=other)
        I.door(office, store, at=2.05, w=0.8, into=store)
        if halls:
            I.stair(halls[-1], hall, (h0 + 0.05, 4.4, h1 - 0.05, v1 - 0.05), up="back", kind="dogleg", rail="wood")
        halls.append(hall)
        # 4 furniture: the big pieces first, then what goes with them, then small things on top
        desk = I.put(office, "desk_office", u0 + 0.42, 4.2, 90, tint=OAK)
        I.put(office, "chair_task", 1.55, 4.2, 270, tint=BLUE)
        I.put(office, "lamp_desk", desk["u"], desk["v"] + 0.5, y=0.74, loose=True)
        I.wall_put(office, "bookcase_low", "right", 1.1, tint=OAK)
        I.wall_put(store, "cabinet_file", "right", 8.0)
        # 5 what every room has: lamps, a switch by the door, something on the wall
        for r in (hall, office, store, other):
            u, v = (r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2
            I.ceil_put(r, "flush_dome" if r in (hall, store) else "pendant_school", u, min(v, 2.6))
        I.wall_put(office, "switch", "right", 3.4)
        I.wall_put(hall, "picture_landscape", "left", 1.2, tint=OAK)
    kitchen = next(r for r in I.rooms if r.name == "kitchen")
    I.wall_put(kitchen, "kitchen_run_small", "right", 5.0)
    I.put(kitchen, "table_round", 6.5, 1.3, tint=OAK)
```

What to take from it:
- Every place is worked out from `b`: the hall from the door's `u`, the rooms from `b.area()`.
- Walls are the gaps. 0.12 m between rooms, never less than 0.055 m; `at=` is a place along the shared wall: a `v` for a
  wall that runs away from the street, a `u` for one that runs along it.
- `I.stair` goes from the room below to the room above, on the same rectangle on every floor, declared from the bottom up.
- `rot` is where the front of the part looks: 0 the street, 90 right, 180 into the building, 270 left. The front of a desk is
  the side one sits at.
- `y` in put, wall_put and ceil_put counts from the room's floor. In `I.mesh`, `kit.fit`, `I.steps`, `I.platform`, `y=` of a
  door and `I.link` it counts from the pavement: write `r.y + 0.6`.
- The one warning left (a window with no room behind it) is the light over the front door, which is right.

## Pictures

    npm run build && npx vite preview --port <yours> --strictPort &        note its process id, stop only that one
    export NODE_PATH=$(npm root -g)                                             where playwright is
    node tools/shoot_inside.cjs <port> <folder> --sheet way/123                 every room, one contact sheet
    node tools/shoot_inside.cjs <port> <folder> --hour 13,21 --rooms street,"hall 0" way/123
    node tools/shoot_inside.cjs <port> <folder> --floor 1 --at 4.2,3.0 --yaw 90 --pitch -5 --open way/123

- `vite preview` serves `dist`, where the insides' files carry a hash in their names (`src/file-names.js`): after building
  insides and after a change in `src`: `npm run build`.
- yaw 0 looks away from the street, + turns left. A picture takes 10 to 60 s on the busy machine: run batches in the
  background, small (`--size 640x400`), and only the rooms you changed.
- It prints calls and triangles. Indoors at most 60 calls and 450,000 triangles, 250,000 of them the inside's.

Look for: a ceiling light that is not over the middle of anything; a wall longer than 3 m with nothing on it; chairs that do
not face their table; a room that is dim by day (`lamps="always"`; the rule for `lamps=None` looks at the size of the windows only); a door that opens on to the
side of a cupboard; the same three pictures in every room; a stair that starts right behind the front door.

## Finding a part

    python3 -c "import sys; sys.path.insert(0,'tools'); from interiors.kit import _draw as k; import make_interiors; make_interiors.load(); print(*k.names('tables'))"

Groups: bath, beds, chairs, church, clutter, curtains, doors, food, hotel, kitchen, lab, lifts, lights, mouldings, rugs,
services, shop, sofas, sport, stage, stairs, stools, storage, structure, tables, teaching; the file `tools/interiors/kit/<family>.py` has each with a line on what it is. `kit/_gallery.py OUT --shoot --only
sofa_3,chair_task` draws a sheet of them. `kit.info(name)`: mount, tints, parameters, a note.
- `mount="wall"` parts go with `I.wall_put`, back to the wall. Floor parts have their origin in the middle: stand one
  against a wall with `I.put` at half its depth from it, or `wall_put(..., off=half its depth)`.
- Most wall parts hang at their usual height with y=0; shelves, blinds, boards of hymn numbers, crosses and tool boards need
  their `y`.
- Made to measure: `kit.fit(I.mesh(r), "bookcase_built", u, v, r.y, 0, w=1.6)`. It only draws: add `I.solid`, `I.light`.
- Your own part belongs into your module as `parts(K)` only if it is used more than once; a single piece is drawn into
  `I.mesh(r)` or `I.frame(r, u, v, rot)`. The number of materials is no longer limited to 256, but every one costs a little.

## Big buildings

- **Typical floors.** Write the loop. The file writer finds rooms that are the same on several floors and stores, lights and
  draws them once ("Like rooms" in the contract). For that: call `I.even_windows()` after all `I.floor` calls, give typical
  floors the same `h=` and evenly spaced `y=`, and choose furniture by room type, not with a new random number in every
  room. Tints may differ. `-v` prints how many rooms came again: a try-out of 12 floors with 180 rooms had 120 of them and
  a file of 24 kB.
- **Two buildings with one inside, or a passage between them.** Both modules call `I.link(room, "way/other", (u, v), ...)` for
  the same hole, each from its own side; `I.there(_facade.of("way/other"), u, v)` turns a place of the other plan into yours.
  `y=` must be the same height above the pavement in both. Build both in one call:
  `make_interiors.py way/one way/other`. The check says by how much the halves miss each other.
- **Seats, stacks.** `I.row(...)` stores a row as one entry. Drawing still costs what the parts cost: count them. A row of
  ten seats as one part of your own with a plain far version is better than ten parts once there are more than about 1,000.
- **Tiers and stages.** `I.platform` for each level, `I.steps` between them; a door on to one has `y=`.
- **Halls through several floors.** One room with `h=`; the rooms beside it on the upper floors look in by `I.opening`, with
  `I.solid` and a rail. `I.void`, `I.round_void` for holes in a floor.
- **Closed rooms.** `I.shut_door` and nothing else. What is behind it is never named: not in code, not in a room's name, not
  in a commit message.

## By rule: the row houses

`rows.py` draws 264 houses from a table. `_house.py` makes the plan of one (R1 to R9, by width and depth), `_block.py` the
wide ones round a common stair (R8), `uses()` in `rows.py` decides what every room is for, `_sets.py` furnishes a use,
`FINISH` and `LOOKS` in `rows.py` hold colours and furniture.

The way in follows the drawn door by itself, so an outside may move its doors, thresholds and steps:
- Street houses and shops: the ground floor is as high as the threshold of the front door.
- Raised houses: where the threshold is lower than the floor, the vestibule is as low as the threshold and steps go up in it
  (`_house.Way`; the cellar room under it gets a lower ceiling or loses that corner). Blocks do the same with their lobbies.
- The hall lies behind the door: along the party wall, or away from it with a small room between.
- A row: every house takes the front door in its own part, and the walls between the houses move so that each door is on its
  own side (`rows._share`). A house whose door is gone becomes one with its neighbour, with a warning.
- Doors at the back and at the side are for the yard. One that is level with a hall, a kitchen or a shop leads into it
  (`rows._yard`); all others stay shut.

### Row houses: where the choices live

One file for each group of streets, so that several people can work at the same time without meeting:

| file | houses |
|---|---|
| `tools/interiors/_houses/rows_1.py` | Bay State Road, west part |
| `rows_2.py` | Bay State Road, middle |
| `rows_3.py` | Bay State Road, east part |
| `rows_4.py` | Bay State Road and Beacon Street, east end |
| `rows_5.py` | Beacon Street and Buswell Street |
| `rows_6.py` | Commonwealth Avenue, Buswell Street, Park Drive and around |

In each: `TABLE` (a line a house: plan, use, finish, look, what is there, shop, joined house), `FRONTS`, `FLOORS`, `LINES`,
`BLOCKS`, and two that are empty until somebody needs them:

```python
USES = {"relation/9686000": {("front", 1): ("study room", "best", "seminar", {})}}     # this room is that; the rest by rule

def _globe(I, b, room):                                                               # room("study room 0") is a room
    r = room("study room 0")
    I.put(r, "globe", r.rect[0] + 0.5, r.rect[1] + 0.5, loose=True)

AFTER = {"relation/9686000": _globe}                                                  # called when the house is furnished
```

What the letters mean stands at the head of `_rows_data.py`. Rules:
- Edit only your own group's file. `rows.py`, `_house.py`, `_block.py`, `_sets.py` and `_dress.py` change every house: tell the
  orchestrator what you need, or put it into `AFTER`.
- Two neighbours never share a look, nor two of plan, finish and look. `make_interiors.py` refuses it (`rows.alike`).
- A house that deserves a plan of its own gets it in a module of its own: list it in that module's `BUILDINGS`, and the rule
  gives way. The line in the table may stay.
- Homes are invented. Nobody looks up a listing, a resident or a unit.
- After a change build the house with its joined house, if it has one, in the same call.
- In `BLOCKS` a rectangle need not meet an outer wall that stands askew: draw it well inside, and the rooms of offices and
  flats grow to the wall (`_block.follow`). Rooms need a corridor, a stair hall or a lobby at one side, at least 1 m of it.
  What cannot be reached becomes a closed door. `make_interiors.py` says how many windows have no room behind them: in a
  block those of closed flats and of the cellar, in a house few or none.

### Furnish by rule

`_dress.Dress` places furniture where it fits, and leaves out what does not: useful for ordinary rooms anywhere.

```python
from ._dress import Dress
from . import _sets
D = Dress(I, room, b.rng(room.name), {**_sets.LOOK})
_sets.office(D, 2)                          # a whole use: living, bedroom, bath, kitchen, dorm, office, seminar, library, ...
```

or piece by piece: `D.wall("bookcase_tall", "corner")`, `D.beside(bed, "nightstand", 1)`, `D.at(sofa, "table_coffee", 0, 0.95)`,
`D.on(table, "flowers")`, `D.lamp("pendant_globe")`, `D.switches()`, `D.radiators()`, `D.curtains("long")`, `D.finish()`. Every call
returns the placement or None. Make all openings of a room before its Dress: it keeps the ways to them free.

## The usual mistakes

| what one sees | why |
|---|---|
| "is in the swing of the door" | a leaf needs its own width in front of it: move the piece, or `into=` the other room |
| "stands over a window" | tall pieces go on blank walls; low ones (up to the sill) may stand there |
| "cannot be reached" | the way is under 0.6 m wide between furniture, or a door opens on to a stair |
| "is blocked at its head" | something, often a wall or a door leaf, right behind the last step: leave a metre |
| "no headroom on the stair" | declare the lower stair first |
| "its flights are under 0.7 m wide" | the stair's rectangle is too narrow: a dogleg needs 1.6 m across, 2 m is good |
| "corner ... is outside the building" | the outline is not a rectangle: `b.outline`, `b.inset()`, or `poly=` |
| "no wall of ... is behind Door" | the room does not reach the door, or its wall is askew to it: give the room a `poly=` whose front wall runs along the door |
| windows with no room behind them | more than a few: the room's wall is over 0.6 m from the drawn wall. Fill the strip with the room, not with nothing. What stays without a room shows the facade's own pane outside and nothing inside |
| a room is dark by day or at night | `lamps="evening"` in a room without a window, or no lamp in it at all |
| the same picture on every run is slow | build and photograph only your own references |
| a building keeps its old file or "STAYS CLOSED" | it had an error: the last lines of the run name it; the others are written |
| two people's `kit.bin` or `index.json` conflict in a merge | take either side and run `npm run interiors` again: both are made from the modules |
| `rng` gives other results after an edit | every call takes the next number: use `b.rng("a name")` for each room, not one stream for the house |
