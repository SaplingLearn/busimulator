# Interiors: the contract

The owner asked for the buildings to be filled inside, in as much detail as possible. Every one of the 452 buildings
gets an inside you can walk into. The outside work (docs/plan-realism-pass.md) goes on at the same time and its rules
hold here too: flat-shaded, stylized, real sizes in metres, no photo textures, no BU logos, seal, mascot or wordmarks,
no real business, brand, agency or maker names or lettering. Photos, plans and maps are for looking only.

How to build one step by step, with an example and the usual mistakes: docs/interiors-kit.md.

## What "inside" means, by class
- **A, public and named buildings** (chapel, union, library, classrooms, theatre, arena, gyms, shops, hotels' lobbies):
  every public ground-floor room, the main stairs and lifts, and the public upper floors that people know, laid out by
  hand from published descriptions.
- **B, everything else** (row houses, apartments, small shops, offices): made by rules from the building's own outline,
  floor heights, windows and front door, by type and width: hall, stairs, rooms and furniture on every floor. Seeded by
  the building's id, so that neighbours differ.

## Privacy and safety
- Homes get invented, typical rooms. Never look for or copy the real inside of a private home, a listing's photos, a
  resident's name, a unit number or who lives where.
- Residences of the university, large halls and small houses alike: the lobby, halls, stairs, corridors, laundries, study rooms, lounges and
  dining halls from what the university publishes. NO student's room and NO flat can be entered (the owner, 28 December 2026: "none of the dorms
  they shoud be able to walk into"): their doors are shut, with nothing built behind them. See "Residences" below.
  No real room numbers, no door-access, camera, alarm or guard details.
- Police station, laboratories, plant, server and cash rooms: public lobby only; the rest are closed doors.
- Mark each fact READ (with its source) or ESTIMATE. Unknown rooms get the typical room of their type, as ESTIMATE.

## How it is built
- Offline, standard-library Python, deterministic: `tools/make_interiors.py` runs the modules in `tools/interiors/`.
  One module per area, `build(I, b)`, writes rooms, walls, openings, stairs, lifts, lights and furniture placements.
- Output: one small file per building, `public/interiors/<osm id with / as ->.bin`, plus one shared
  `public/interiors/kit.bin` with every furniture and fitting part once. All interiors together at most 25 MB; one
  building at most 400 kB; nothing is fetched until the player is within 40 m of one of its doors.
- Runtime: `src/interiors.js`. Only the building the player is in is drawn (and the one whose door is open in front of
  the player). Furniture is instanced from the kit. At most 60 draw calls and 450,000 triangles in the whole view
  indoors; at most 250,000 of them from the interior, by drawing only the player's floor and what its openings show.
- Doors: the real front door of the facade opens with E or on walking up to it, and the inside is seen through it from
  the street. The outer shell itself is never changed: the inside is drawn over the door's rectangle in a pass of its own
  (see "Runtime"). Leaving puts the player back on the pavement.
- From the street the ground floor is seen through its panes too, from 15 to 38 m on (less on weaker presets): `src/glass-inside.js`; from farther off a picture of it, `npm run fronts`. It asks the
  building for what shows through its front openings (`isPane`), without the front doors' leaves and with the simple furniture (`PANES`).
- Windows: openings in the inside wall match the facade's windows, storey by storey, so the street is seen through them.
  From inside, the building's own outer shell, its glass panes and its night panes must not show or hang in the air.
- Collision: inside, the building's solid is replaced by the walls, furniture and rails of the player's own floor.
  Stairs are ramps between floors, lifts move between floors with E. Outside behaviour stays exactly as it is.
- Camera: indoors a short boom that never leaves the room, or the character's own eyes in tight places. It ends at walls, furniture, flights
  and landings (`ray` in `src/interiors-world.js`) and at the leaves of open doors (`leafOn`), and the corners of its picture stay clear too.
- Light: day light from the windows and lamps, worked out when the building is loaded, following the clock. At night the
  lamps carry it.

## Definition of done, for every building
Scored 0 to 2 each; done means no 0 and at most two 1s:
1 the door opens and you can walk in and out; 2 floors, walls, ceilings closed, with no gap to the sky; 3 windows match
the outside; 4 every floor reachable; 5 rooms make sense for the use; 6 furnished and fitted (skirting, door cases,
switches, radiators, lamps, signs without brands); 7 its own character, not its neighbour's copy; 8 day and night light.

## Decision by the owner (2026-12-22)
The insides are handed over. This branch is on GitHub; nothing goes into `main` without asking the owner. Where things stand:
`docs/interiors-state.md`.

---

# The engine: files, Python interface, formats

Owner of everything below: the engine (`tools/interiors/_*.py`, `tools/make_interiors.py`, `src/interiors*.js`). Area and
kit modules only use it. If something is missing, write it in your own module with the primitives and say so in your
report.

## Who writes what

| Path | What | Written by |
|---|---|---|
| `tools/interiors/<area>.py` | the insides of one area's buildings | area agents |
| `tools/interiors/kit/<family>.py` | shared furniture and fittings: `parts(K)` | kit agent |
| `tools/interiors/_*.py`, `tools/make_interiors.py` | the engine | engine |
| `tools/interiors/facades.json` | doors, windows, storeys, outline of every building, exported by `tools/make_building_models.py` from the geometry it really drew. Never edit | generated |
| `public/interiors/*.bin`, `kit.bin`, `index.json` | the output | generated |

    npm run interiors                         everything (python3 tools/make_interiors.py)
    python3 tools/make_interiors.py way/29936567 way/...   only these (kit and index are always rewritten)
    python3 tools/make_interiors.py --check   build and check all, write nothing
    python3 tools/make_interiors.py --out <folder> way/...   write elsewhere, to try something; test_interiors.mjs --dir <folder>
    python3 tools/make_interiors.py --facade way/29936567   what the facade gives: size, storeys, every door and window
    python3 tools/make_interiors.py --plan way/29936567 out.svg [--floor 0]   a plan drawing: LOOK at it before a screenshot
    python3 tools/make_interiors.py --jobs 6   processes at a time (4, or fewer on a small machine, when not given)
    python3 tools/make_interiors.py --anew     draw every building, whatever the cache holds

Only what changed is drawn: each building's result is kept in `tools/cache/interiors/` (not committed) under a hash of its row in
`facades.json` (and of the neighbours it asked for), its module with all that it imports, the engine and the kit
(`tools/interiors/_cache.py`). The files are the same bytes with one process, with several and from the cache.

A building with errors does not hold up the others. It keeps the file it has as long as that still fits its outside (every front
door where the facade draws it) and else STAYS CLOSED: it is left out of `index.json`. The last lines of the run name it and say
which of the two it was, and the exit code is 1.
    node tools/test_interiors.mjs way/29936567   walks it with the game's own code: in, everywhere, out (part of npm test)
    npm run build && npx vite preview --port <yours>, then
    NODE_PATH=$(npm root -g) node tools/shoot_inside.cjs <port> <folder> [--rooms hall,lounge|street] [--floor 0] [--hour 13,21]
        [--at u,v --yaw 0 --pitch 0 --eye 1.6] [--sheet] way/29936567   pictures, with draw calls and triangles of each

`npm run buildings` writes `facades.json` along with the outsides. Run it, then `npm run interiors`, after any change to an
outside: a door that moved outside is a door that moved inside, and nobody types it in twice. A building that both a TEST
module and a real one list belongs to the real one; one that a `RULE = True` module (rows.py) and another list, to the other.

## Coordinates

Everything in a module is in the BUILDING'S OWN PLAN, in metres. Draw the plan with the street at the bottom:

- `u` runs to the right along the front as you stand in the street looking at the front door; `v` runs away from the
  street, into the building; `y` is up, 0 = the pavement. The origin is the bottom left corner of the outline's bounding
  box, so all plan coordinates are positive. The outline is the map footprint; the wall is drawn about 0.3 m outside it.
- Walls of a rectangular room are called by where they are on that drawing: `front` (street side, lowest v), `back`,
  `left` (lowest u), `right`.
- `rot` in degrees, counter-clockwise on the drawing: 0 faces the street (down), 90 faces right, 180 faces into the
  building (up), 270 faces left.

## The building: `b`

    b.ref, b.name, b.kind        "way/123", name or None; "row", "apt", "shop", "auto", "generic" or the landmark's name
    b.W, b.D                     size of the bounding box: 0 <= u <= W, 0 <= v <= D
    b.outline                    [(u, v), ...] the footprint, counter-clockwise on the drawing
    b.volumes                    [Volume(ring, base, top, use)] the massing, when it is more than one box
    b.storeys                    [y0, y1, ... eaves] storey lines of the main volume (window rows belong to storeys)
    b.doors                      [Door(i, u, v, w, h, y, facing, kind, leaf, glazed, main, run, recess, look, leaves, hand)]
                                 facade doors, main one first. y: threshold; w, h: clear opening; leaf: "#rrggbb"; run: depth
                                 of the steps outside; recess: how far it stands back; look: panel, half, glass, vision,
                                 flush or "" (unknown); leaves: 1, 2 or 0 (unknown); hand: hinge side, "l" or "r", or ""
    b.windows                    [Window(u, v, w, y0, y1, facing, storey, kind)] every painted or modelled pane; u, v: its
                                 centre on the outline; facing: rot of its outward direction; kind "window" or "glass"
    b.area(floor)                the largest rectangle that fits in the outline, as (u0, v0, u1, v1), 0.35 m inside it
    b.inset(d=0.35)              the outline moved d inwards (a ring): the inner face of the outer walls
    b.rng(tag="")                a random.Random seeded by the building and the tag. Never use random directly
    b.world(u, v), b.local(x, z) to and from the game's metres

The front is the main door's wall, or the longest edge when no door is drawn. A module can choose another one:
`FRONT = {"way/123": 180}` (compass bearing the front looks to, any number) or `{"way/123": ("door", 1)}` (that door of
`facades.json`).

25 buildings have no drawn door: `--facade` lists none, and their modules give the place to `I.entry(r, wall=...,
at=...)` where the outside shows an entrance. relation/ 9712520, 18354422; way/ 29580235, 29586325, 29680728, 29889456,
29927783, 155291470, 212129920, 308329579, 408045321, 485216309, 485216313, 813732836, 813732837, 813954295, 825276170,
825276177, 832992981, 835548605, 835548607, 1007090934, 1007090938, 1026274040, 1284919694.

## Rooms are cells

A room is a closed polygon at a height: its floor, its ceiling and one wall face per edge, drawn facing inwards. The gap
between two rooms IS the wall between them (leave 0.10 to 0.15 m for partitions, 0.2 to 0.35 for bearing walls; the outer
walls' inner faces sit 0.25 to 0.45 m inside the outline). Rooms never overlap. Everything is therefore closed by itself,
and light, sight and walking go from room to room only through the openings you declare.

    I.floor(k, y=None, h=None, label=None)   floor k (0 = the floor of the front door, -1 below it): height of its
                                 surface and clear height. Defaults from b.storeys. Call it before the floor's rooms
    r = I.room("hall", 0, rect=(u0, v0, u1, v1), floor_mat="oak_boards", wall_mat="paint_cream", ceil_mat="ceiling_white",
               h=None, y=None, skirting="trim_white", crown=None, dado=None, lamps=None, use="hall", windows=True,
               walls=None, window_trim="trim_white")
    r = I.room("lobby", 0, poly=[(u, v), ...], ...)       any simple polygon, either direction
        lamps    "evening": lit by its lamps when it is dark; "always": lit day and night (corridors, shops, halls);
                 None: "always" when its windows are less than 7% of its floor, or it has none, otherwise "evening"
        skirting / crown: material or None; dado: (material, height) panelling below that height
        walls    {"back": "brick_red", ...}: another material for one wall, by its name or its number
        windows  True: every facade window that this room's outer walls cover is cut by itself. False: none
        ceil_mat None: no ceiling (only under another room's void)
    Corners may lie in front of the outline inside a bow or bay: up to 1.6 m behind one of its panes (0.33 m is right).
    Floors below the street: I.floor(-1, y=-2.7, h=2.4). An opening from an upper floor into a tall hall is a view into it,
    guard it with I.solid and a rail; it becomes a way when a platform of that height stands behind it.
    Room names are unique in a building; `use` may repeat. A room's height may be more than its floor's (a hall through
    two storeys: h=7.5, and simply no room above it).
    I.void(r_low, r_high, rect, rail="iron", rail_h=1.05, open_sides=())   a hole in r_low's ceiling and r_high's floor
                                 (galleries, atria), with a guard rail round it on r_high's side: "glass", "iron", "wood",
                                 "steel" or None; none on open_sides ("front", "left", ...) or where a wall stands
    I.round_void(r_low, r_high, (u, v), radius, rail="iron", rail_h=1.05, n=None)   the same with a round hole; radius
                                 (across, deep): an oval. No stair goes through one
    I.even_windows(most=0.35)    after all I.floor calls, in towers: gives the windows above one another the same place in
                                 every floor. The drawn rows drift by some centimetres a floor; without it like floors are
                                 not alike and nothing is saved (see "Like rooms")

### Openings

    I.door(r1, r2, at=None, w=0.86, h=2.05, leaf="door_panel", leaves=1, hinge="left", into=None, glazed=0.0,
           frame="trim_white", state="auto", y=None)
    I.opening(r1, r2, at=None, w=1.2, h=2.2, frame="trim_white", y=None)      no leaf. h=None: up to the lower ceiling;
                                 w=None: the whole length the two rooms share (one space with a beam line)
        at       along the shared wall: the u of the middle when the wall runs left-right, the v when it runs front-back.
                 None: the middle of what they share
        leaf     material of the leaf (door_panel white, door_wood, door_steel, door_dark ...); glazed: share of glass 0..1
        hinge    side of the hinge seen from r1; into: the room it swings into (default r2)
                 In the game a door swings away from whoever opens it (`swing()` in src/interiors-world.js), so out of the building for
                 somebody who leaves; the side given here is the one kept free, and the only one where the other has no room.
        state    "auto": opens when somebody walks up and closes behind them; "open": always stands open; "shut": locked
        style    "panel", "half" (glass above), "glass", "vision" (a small pane) or "flush"; None: by leaf and glazed
        y        height of the sill above the pavement (not above the floor), when that is not the higher of the two floors:
                 a door on to a stage, a tier or a balcony inside one of the rooms. Put an I.platform of that height there
    I.link(r, "way/456", at, y=None, w=1.0, h=2.1, leaf="door_panel", leaves=1, hinge="left", glazed=0.0, state="auto")
                                 a way through the wall into the building next door. at = (u, v): the middle of the hole on
                                 the line between the two buildings, at most 1.6 m from a wall of r. The other building's
                                 module makes the same call with its own room: each has its own half of the hole and its own
                                 leaf. leaf=None: a wide open hole (one hall across two buildings). Both halves must agree to
                                 4 cm in place, height and size. Build both in ONE call of make_interiors.py. While the
                                 other has no inside, the door stays shut
    I.there(b2, u, v)            a place of another building's plan in this one's: b2 = _facade.of("way/456"[, front])
    I.shut_door(r, wall, at, w=0.86, h=2.05, leaf=..., sign=None, style=None)   a closed door with nothing behind it (private rooms)
    I.entry(r, door=0, ...)      joins room r to facade door b.doors[door] (or a Door): the real front door. Size, colour,
                                 look, number of leaves and hinge side are the facade's; leaf=, leaves=, style=, glazed=
                                 override them. Every building needs at least one. The floor behind it has to be within
                                 0.25 m of the threshold: where it is not, a vestibule at the height of the threshold with
                                 I.steps up to the hall (_house.Way counts them), or a platform behind the door, whose height
                                 is y=. Take the front doors from _house.front_doors(b): b.doors also holds the doors to the
                                 yard, and a door that no room is joined to stays shut. Without a drawn door:
                                 I.entry(r, wall="front", at=u, w=1.8, h=2.2, leaves=2, style="glass") and say so in your report
    I.skip_window(i, why)        a window of the facade that stays blind on purpose (behind a stair, a shaft, a stage)

### Front doors

A front door is one door. What is shut is part of the outside; what turns was once another door, made up by the inside, and the two never
looked alike. Now `npm run front-doors` reads the leaves of every front door off the outside as it is drawn (all three tiers, whichever
lies in front) and writes them, face by face in millimetres, to `tools/interiors/front-doors.json`; `tools/interiors/_doors.py` makes the
leaf `~front|<style>|<number>|<L or R>` of them, with an inner side, edges and seals, kept in the house's own file (not in the kit).
`w`, `h`: the clear hole between the posts and under the head, which may be narrower than `facades.json` says; `face`: how far the leaves
stand out before the wall; `cover`: something of the wall that runs across the door before them (a base course: a fault of the outside);
`pad`, `lift`: how far beside and over the hole something of the leaves is drawn. Rows of doors with posts between become pairs, each
an opening of its own. In the game the hole is marked at the leaves' own plane with the depth of a plane 25 cm behind, so that what is
indoors lies right among what is outdoors (frame, steps, shade), and the shut leaves are folded away by the walls' shader from the
first moment to the last. A leaf's outer side has the light of the street until it has turned into the room, and never glares there.

A leaf under an arch goes up to the crown (`archOf()` in `tools/bake_front_doors.mjs`; `h` and `arch` of the door), the hole stays closed
beside it. A pane laid on a solid leaf gets a hole behind it, since one looks through it while the door is shut. Edges that were one before
they were rounded to the millimetre are made one again in `front()`, else the room shines through between two rails.

### Stairs, lifts

    I.stair(low, high, rect, up="back", kind="straight" | "dogleg" | "quarter", turn="left", mat="stair_wood",
            rail="wood" | "iron" | "glass" | "steel" | None, under="closed" | "open", w=None, riser=None)
        rect: what the stair takes up in both rooms. up: the direction of the first flight. dogleg: goes up along `up` on
        one half, turns left or right and comes back on the other; it arrives at the edge it starts from. Risers are worked
        out (0.15 to 0.19); a straight flight needs about 0.28 m * (height / 0.175) of length, a dogleg half of it plus a
        landing as deep as a flight is wide. The void, the guard rail round it and the soffit come with it
        Stairs above one another: declare them from the bottom up, on the same rect. The rail round the void stays open where
        the next flight starts, and a stair over another one is open underneath by itself
    I.steps(room, rect, y0, y1, up="back")    a few steps or a platform's edge inside one room (stages, tiered floors)
    I.platform(room, rect or poly, y, mat, edge="oak_dark", base=None)   a raised floor you can walk on. Tiers of a
                                 lecture hall are platforms, joined by I.steps. base: its underside (None: the room's floor);
                                 with a base 2 m up it is a balcony one can walk under
    I.lift(rect, stops=[(floor, room), ...], name="A", places=None)    a lift car at rect: the same car stands at every stop, its
                                 door in the wall it shares with that room. The shaft must be a gap between rooms. places: {floor: rect}
                                 where the car stands elsewhere on that floor (a hall whose upper floors have a published plan and
                                 whose lobby has none): the same size, and whoever rides is moved and turned with the car.
                                 ↑ ↓ choose a floor, E or Enter goes there

### Furniture and lamps

    I.put(r, "chair_side", u, v, rot=0, y=0.0, tint=None, tint2=None)       stands on the floor (y above it)
    I.wall_put(r, "bookcase_tall", "left", at=None, y=0.0)      back against that wall, facing the room; at = v on
                                 left/right walls, u on front/back walls, None = the middle; wall may be an edge number;
                                 off: that far from the wall
    I.ceil_put(r, "pendant_globe", u, v, rot=0, drop=None)      hangs from the ceiling
    I.row(r, "seat_theatre", (u0, v0), (u1, v1), n, rot)        n of them, evenly spaced
    I.light(r, u, v, y, power=1.0)   a lamp without a part (cove, daylight tube), y above the room's floor. Parts that are
                                 lamps bring their light
    I.item(r, box=(u0, v0, y0, u1, v1, y1), mat)   a plain box fixed to the building (counter, column, plinth, beam)
    m = I.mesh(r)                a Mesh in plan coordinates (x = u, y = up from the pavement, z = v) for anything built in:
                                 stages, vaults, altars, curved counters. Same methods as a kit part (below). It is drawn
                                 with the room, so a hero piece used once belongs here rather than in the kit.
                                 The kit's fit(m, "name", u, v, y, rot, **params) draws a part made to measure into it
    I.solid(r, rect or poly, y0, y1)   something you bump into that no part or item stands for
    I.sign(r, wall, at, y, w, h, text)   plain lettering for generic words and numbers only: EXIT, CAFE, 2, WC. No names

`put` and friends return the placement and fail the check when the part sticks into a wall, blocks a door's swing, a stair
or a lift, or stands in another part. Pass `loose=True` where touching is meant (cushion on a sofa, book on a table).

### The module

    BUILDINGS = {"way/29936567", ...}            the buildings this module draws
    def wants(b): ...                            or, for rule-made insides: asked for buildings no module lists
    MATERIALS = {"<area>_name": M((r, g, b), "boards", 0.12), ...}   materials of your own, prefixed with your area
    def parts(K): ...                            furniture of your own, prefixed too; goes to the shared kit
    def build(I, b): ...

Deterministic: only `b.rng(...)`, no clock, no sets iterated, no floats formatted by hand.

### Residences

`tools/interiors/residences.json` lists the residences of the university (why each: `refs/survey/university-housing.md`) and the names of the
rooms that may stand open in one: `open` on every floor, `ground` on the ground floor and below. Every module draws its house as ever.
Then `_residences.shut(I)`, called by `make_interiors.py` after any `build()`, takes away each room of a `house` in that list that one could reach
and that has no such name, or that a flat was drawn with (`room.flat`), and makes its door a shut one (`I.close(rooms)`). So a room with a new name
is shut until its name is written into the list. A `hall` is a large one drawn by hand: its module shuts the rooms itself, with
`state="shut"` or `I.shut_door`. The floors above the lobby of a large hall
are drawn from a sheet each: `_dorm_floors.py` (`raise_floors`), the sheets in `_dorm_sheets.py` and `_dorm_sheets_east.py`, checked against
the published counts by `tools/test_dorm_floors.py`. A student's door there is a shut one with no room behind it. For both the test walks every opening, door, stair and lift that is not shut and fails if it comes into a student's room or a flat.
Windows of what was taken away keep the made-up rooms behind their glass (`npm run fronts`). Private houses are not touched; the constant
`PRIVATE_HOUSES_TOO` in `_residences.py` would shut their flats too (off: the owner wants the private houses left open, 28 December 2026).

### Like rooms

A room that is another one over again somewhere else (a floor up, or next door on the same floor) is stored, lit and kept
on the graphics card once. Nobody declares it: write the ordinary loop over floors, and the file writer finds rooms with the
same walls, openings, finishes, lamps and furniture at the same places. Colours of furniture (`tint`, `tint2`) may differ.
`-v` prints "120 rooms again". What spoils it: a random choice of a part or a place in every room (choose per room type,
not per floor, or among two or three sets), windows off by centimetres (I.even_windows), floors whose clear
height differs by a centimetre, as b.storeys has them: give typical floors h=... yourself, and where a stair is in the room
also evenly spaced y=.... A mirrored room is stored as a second one: there is no mirror flag.

Furniture in even rows (I.row, or put calls one after the other with the same part, turn, tint and step) is stored as one
entry, whatever its length.

## The kit: `parts(K)`

    def parts(K):
        p = K.part("chair_side", mount="floor", tags="seat dining")
        p.box("oak", -0.21, 0.43, -0.21, 0.21, 0.46, 0.21)              # x0, y0, z0, x1, y1, z1
        with p.at(0, 0.46, -0.2, rx=-8):                                # move, then turn (degrees)
            p.box("oak", -0.2, 0, -0.015, 0.2, 0.42, 0.015)
        p.solid(-0.22, -0.22, 0.22, 0.22, 0.9)                          # what a player bumps into: x0, z0, x1, z1, top

- Part space: x to the part's left... as seen from the FRONT of the part x runs to the RIGHT, y up, +z out of its front.
  The origin is on the floor, in the middle of the part (`mount="floor"`), on the wall face at the bottom of the part with
  everything at z >= 0 (`mount="wall"`; also right for anything that always stands against a wall), or on the ceiling with
  everything at y <= 0 (`mount="ceiling"`).
- Drawing, all flat-shaded, outside faces only: `box(mat, x0, y0, z0, x1, y1, z1, skip="")` (skip: faces left out, any of
  `-x +x -y +y -z +z`; the underside at y = 0 is left out by itself), `quad(mat, a, b, c, d)` and `tri(mat, a, b, c)`
  counter-clockwise seen from outside, `cyl(mat, x, z, y0, y1, r, r1=None, n=8, caps=True)`, `rod(mat, p, q, r, n=5)`,
  `prism(mat, [(x, z), ...], y0, y1)`, `slab(mat, [(x, y), ...], z0, z1)` (a profile pushed along z),
  `lathe(mat, x, z, [(r, y), ...], n=10)`, `chamfer_box(mat, x0, ..., z1, c=0.01)`, `sheet(mat, a, b, c, d)` (both sides).
- `p.light(x, y, z, power=1.0)`: this part is a lamp. power 1.0 = one ordinary room lamp (about 800 lumen). Give its shade
  or tube an emissive material (`lamp_*`): it glows when the lamp is on.
- `p.solid(x0, z0, x1, z1, top, base=0)`: a footprint, as many as needed. None: walked through (rugs, small things).
- `p.far` is a second, much simpler drawing of the same part (same methods). Beyond 12 m the far one is drawn. Needed for
  anything over 250 triangles, and for anything used by the hundred (theatre seats, desks).
- `p.tint("fabric_tint")`: materials whose name ends in `_tint` take the colour given in `put(..., tint="#884433")`, those
  ending in `_tint2` the one in `tint2`.
- `p.quad(mat, a, b, c, d, shade=(s0, s1, s2, s3))`, `p.tri(..., shade=(s0, s1, s2))`: baked shade, 0..1 a corner, multiplied
  into the colour (as an sRGB value). For the inside of a shelf, under a seat. Keep it gentle: the engine adds the shade of
  the room's corners and of furniture on floor and walls, and the ambient occlusion works on top.
- Budgets: ordinary part up to 400 triangles, a hero piece (organ, grand piano, espresso machine) up to 2,000; far
  versions 12 to 60. The whole kit at most 1.5 MB in `kit.bin`.
  (1 January 2027: 1.53 MB, 2,020 parts; the college of arts and sciences brought 76 of them, 39 kB. It is over by 2 %: no new parts without taking some out.
  The same content is 0.5 % larger from a Python whose zlib is zlib-ng; so files of buildings nobody touched may change in size from one machine to another.)

## Materials

`tools/interiors/_materials.py` holds the shared table; a module's MATERIALS add to it. `M(rgb, kind="plain", scale=1.0,
tone=0.0, gloss=0.0, glow=0.0, glow_on="lamp")`; rgb is sRGB 0..255. The kinds are drawn in the shader at real size, on
the surface's own metres, and average to the flat colour:

| kind | scale | what |
|---|---|---|
| plain | | paint, plastic, anything small |
| plaster | | faint roller texture on walls and ceilings |
| boards | board width (0.06 to 0.2) | wooden floor, boards along v (`boards_u`: along u) |
| herringbone | block width (0.07) | parquet |
| tile | tile size | square tiles with joints; `tile_brick`: half-bond, twice as wide as high |
| checker | tile size | two tones, spread by `tone` |
| carpet, fabric | | pile, weave |
| terrazzo | | chips |
| stone | slab size | slabs with veins and thin joints; tone = strength of the veins |
| brick | | real-size brick with mortar |
| block | | painted concrete block, 0.4 x 0.2 |
| concrete | | cast, blotchy |
| grid | tile size (0.6) | suspended ceiling: tiles in a white metal grid |
| wood | | grain along the longest side: furniture, panels, doors |
| metal | | brushed |
| books | | rows of spines (a box of it is a shelf of books) |
| glass | | drawn see-through, after everything else |

A material can also be written in place, anywhere a name is asked for: `"#8a5a3c"` or `"#8a5a3c/wood"`.

`glow` 0..1 with `glow_on` "lamp" (with the room's lamps), "always" (exit signs), "screen" (always, a little less at night).

Shared names to start with (more in the file): paint_white, paint_cream, paint_grey, paint_sage, paint_blue, plaster_white,
ceiling_white, ceiling_grid, trim_white, trim_dark, oak, oak_dark, walnut, mahogany, pine, birch_ply, laminate_white,
oak_boards, pine_boards, parquet, carpet_grey, carpet_blue, carpet_red, tile_white, tile_grey, checker_bw, terrazzo,
marble, slate_floor, concrete, brick_red, block_white, steel, steel_dark, chrome, brass, iron_black, plastic_black,
plastic_white, plastic_grey, fabric_tint, leather_brown, leather_black, linen, paper, books, porcelain, mirror, glass,
door_panel, door_wood, door_dark, door_steel, screen, lamp_warm, lamp_white, exit_green, exit_red, plant_green, soil.

## Checks

`make_interiors.py` refuses a building (the others are written all the same) for: rooms that cross themselves, reach outside the outline,
overlap or have less than 0.055 m of wall between them; openings over the end of a wall or over each other; furniture in a
wall, over a door or window, in a stair, a lift, a door's swing or another part; a window or front door that another room lies in
front of; two flat things (pictures, posters, switches) over each other on a wall; a room that a person 0.6 m wide cannot walk
to from an entry; anything across the foot or head of a stair or in its headroom (behind a `state="shut"` door it is only a warning); no entry; a file over 400 kB, over 250,000 triangles
of furniture in rooms of one floor that have ways to one another, everything over 25 MB. It mentions: windows of the facade with no room behind them, rooms without a lamp, rooms
with nothing in them.

`tools/test_interiors.mjs` then walks every building with the game's own code (see its head). Both must be clean.

## File formats

gzip (no name, no time, so the same input gives the same bytes), little-endian: a 4-letter magic, u32 length of the JSON, the
JSON padded with spaces to 4 bytes, then the columns named in `cols` [[name, bytes], ...] one after the other. Written by
`tools/interiors/_format.py`, read by `src/interiors-data.js`; change both and this text together, and raise `v`.

Quads, in both files: `qp` corner positions, 12 per quad (a, b, c, d; x, y, z) as steps of `unit`, each the difference to a
guess (a: the quad before it; b: a; c: b; d: a + c - b), zigzag, u16, all low bytes first, then all high bytes; `qm` material
(u8), with its high byte in `qh` when a file has more than 256 materials (no limit up to 65,535); `qf` 1 = a triangle (d = c); `qs` shade of the four corners (u8); `qu` the surface it lies on for the light map (u16,
65535 = none, building only).

**`<way-123>.bin`**: `BIN1`. Model space: X = u, Y = y, Z = -v; then turned about +y by `yaw` and moved to (x, 0, z).
| key | |
|---|---|
| v, ref, unit, x, z, yaw | |
| quads, opaque, placed | how many; the see-through ones come after `opaque`; placed: entries of the columns below |
| mats, names | [["#rrggbb", kind number, scale, tone, gloss, glow, glow on (0 lamp, 1 always, 2 screen), tint slot]], their names |
| parts, tints | names of kit parts used (`~leaf...`, `~slide...` are doors made to measure); colours |
| floors | [[k, y, h, label]] |
| rooms | [[floor index, name, use, y, h, always lit, ring, floor voids, ceiling voids, how light floor, wall, ceiling are]] |
| ports | [[kind (0 opening, 1 door, 2 entry, 3 window, 4 lift, 5 shut), room, other room, -1 the street or -2 the building next door, its foot on the first room's side ×4, on the other side ×4, y0, y1]] |
| doors | [[port, state (0 auto, 1 open, 2 shut), [[part, X, Y, Z, turn, sign(, dx, dz when it slides)]]]] |
| links | [[port, ref of the building next door, x, z of the middle of its far side in the game's metres]] |
| moves, like | [[X, Y, Z]]; [[room, the room it is like, number of its move from there, from 1]]: such a room has no surfaces of its own in the light map |
| runs, glass | [[first quad, quads, room, other room(, number of a move, from 1: the same quads again, that far on)]] |
| walks | [[kind (0 flight, 1 landing, 2 platform), y0, y1, ring, direction up or 0]] |
| solids, lamps, voids, lifts | [[y0, y1, ring]], [[room, u, y, v, power]], [[lower room, upper room, u0, v0, u1, v1]], [[name, [[floor index, room]]]] |
| extra | further surfaces with a light map (tops of platforms): a corner, two edges, the normal |

Placements, one column each, and only where there are rows `in` how many (u16) and `jx jy jz` the place of the last one, for
those with more than one: the others stand evenly between. `ii` part (u16), `ix iy iz` (int16 × unit), `it` turn (u16, 1/65536), `ir` room (u16), `ic id`
tints (u16). Surfaces are counted per room: floor, ceiling, then one per edge of its ring; then `extra`.

**`kit.bin`**: `BKT1`: v, unit, quads, mats, names, `parts` [[name, mount, first quad near, opaque, see-through, first far,
opaque, see-through, box, solids [[x0, x1, y0, y1, z0, z1]], lights [[x, y, z, power]]]].

**`index.json`**: {v, kit: bytes, buildings: [[ref, bytes, [[x, y, z, facing, w, h, run, port], ...]], ...]}: each front door's
threshold on the drawn wall in the game's metres, the yaw of the way out, clear width and height, depth of the steps outside.

## Runtime

| file | |
|---|---|
| `src/interiors.js` | the whole: loading, the ways between buildings, entering and leaving, doors, camera, the pass, `?inside=` |
| `src/interiors-data.js` | reads the files |
| `src/interiors-make.js`, `src/interiors-worker.js` | what takes long about a building (batches, light, places of the people), made in a worker |
| `src/interiors-world.js` | where one can stand and walk, what a line of sight meets (no three.js: the test uses it) |
| `src/interiors-light.js` | light of rooms, light map |
| `src/interiors-material.js` | the one material and its surfaces |
| `src/interiors-building.js` | the drawn inside of one building: batches, visible rooms, doors |

- **Loading.** `index.json` after the start; a building within 40 m of one of its doors; made in a worker and put on the card in slices of 3 ms a frame;
  dropped beyond 70 m; at most 3 kept, and those joined by a way to the one the player is in. When he passes the line
  between two buildings, the other becomes the one he is in; seen through an open way both are drawn. `?interiors=0` switches all of it off.
  The worker answers twice: `made` is the whole building with true light only in the rooms behind the panes near the camera (`frontRooms`), enough for the
  view through the glass; `rest` brings all other light and the people's places, and only then can the building be entered (`h.whole`). Without a worker
  the same steps run on the main thread. A new step that takes long belongs into `makeInside`, not into `src/interiors-building.js`.
- **Drawing.** The inside is a scene of its own, drawn into the same target after the outdoors. From within: the depth is
  cleared first and the outdoors only drawn where a window or an open door shows it, so the building's own shell, its glass
  and its night panes never appear in a room. In an open doorway the drawn front door, which stays shut, and all that stands
  out of it are cut off by the near plane of the outdoors (`cutLeaf`). A window that lets less than 0.45 of the light by
  (`light=` of `I.window`: coloured glass) shows nothing of the outdoors, so nothing is drawn for it. From the street: only within the rectangle of an open front door. Nothing of
  the outdoors is changed, and with every door shut nothing is added.
- **What is drawn.** From the camera's room through openings, open doors, windows and voids, as far as each shows; near
  parts within 12 m, far ones beyond. Everything of a building goes into two draw calls (solid, see-through), plus shadows.
- **Light.** Three shares in a light map and at every vertex of furniture: day (from the windows, with what floors and walls
  throw back), evening (lamps that go on while the day fades), always. The clock only changes their strength
  (`src/interiors-eyes.js`: at no hour is a room darker than by day); in a room with
  little daylight the eyes get used to it (up to 2.2 times). A room without a window is lit
  by its lamps all day, unless its module says `lamps="evening"`: then it is dark, which the test refuses. The sun itself
  comes through the windows by the outdoors' shadow map, in which the rooms' walls stand while somebody is inside.
- **Walking.** Doors open when somebody comes near and close behind him; E opens or closes one by hand. In a lift a
  panel lists the floors (`src/lift-panel.js`, `src/lift-floors.js`): ↑ ↓ choose, E or Enter goes; Home and End jump to the ends. W A S D walk as ever. Steps up to 0.56 m; nobody walks off an edge higher than 1.2 m. Outdoors everything is as it was: `src/player.js` asks
  the inside only while the player is in a building or on the steps of an open door.
- `depthCamera()` gives the ambient occlusion the camera whose depth is in the target.

`window.__sim.interiors`: `visit({ref, floor, room, at, yaw, pitch, eye, walk, out, open})`, `mode` (none, door, inside),
`room`, `numbers` (rooms, calls, tris). In the address:

    ?inside=way/29936567                    from its hall, looking at most of it
    &floor=1&room=<name>                    that room, from its best corner
    &at=u,v&yaw=<deg>&eye=1.6&pitch=0       that spot; yaw 0 looks into the building, away from the street; + turns left
    &out=3&door=0&open=1                    from the street, so many metres in front of a front door that stands open
    &walk=1                                 stands the player there instead of a fixed camera

## People

`src/inside-places.js` reads the places off the furniture when a building is made: a seat's height, depth and front from the chair's own faces, the
table before it and what lies there from the parts round it, the staff's place behind a counter from the counter. Nothing is baked, so new
furniture gets its people by itself. What a room is comes from its `use` (`KINDS`). A use that is not there is judged by the furniture (`sells`): a part called `till` or `<..>_till`,
or a counter with seats before it, makes a restaurant, or a shop where goods stand and no seats; a reception desk makes a hall. Everything else stays
empty: bedrooms, flats, washrooms, stores. So a new restaurant needs no entry, if its chairs have a seat's word in their name (`isSeat`: chair, stool, booth,
banquette, sofa, bench ...) and its counters `counter` or `_<..>_case` (`isCounter`), with their front at +z. The test fails for a till nobody stands behind,
for chairs before a till that nobody uses, and for a part with such a word in its name that neither rule knows.

- **When.** `filled(place, day, hour)` is a pure function of `DAY` (share of the places by the hour), `CLASSES` and `OPEN`; `MOST` is what a large room is filled to.
- **In nobody's way.** They are solid, as a chair is: somebody one walks through is no person, and one who leans aside would have to leave the
  seat. So a place is taken only where the free floor round it stays in one piece with everybody else there too.
- **No coming and going in sight.** A place changes only out of the picture and not beside the player; when the clock is set by hand all change at once.
- **Drawn** by `createCrowd` with `room`: each lit by the light of his place, up to three calls (one through an open door from the street). Indoors
  the street's crowd shows its distant body only and up to 75 m (`GLASS` in `src/people.js`), and some small things outdoors throw no shadow.
- **From the street, behind the panes**: the nearest 17 at most, in the two plainer bodies (284 and 636 triangles), about 5,000 triangles together;
  nobody talks through the glass. Two at most take their place in a frame, as each asks for the light of it.
- The figures have no shadow of their own on the floor, and the body beyond 4.5 m has no face.
