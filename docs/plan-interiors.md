# Interiors: the contract

The owner asked for the buildings to be filled inside, in as much detail as possible. Every one of the 452 buildings
gets an inside you can walk into. The outside work (docs/plan-realism-pass.md) goes on at the same time and its rules
hold here too: flat-shaded, stylized, real sizes in metres, no photo textures, no BU logos, seal, mascot or wordmarks,
no real business, brand, agency or maker names or lettering. Photos, plans and maps are for looking only.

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
- Residence halls: the lobby, lounges and dining rooms from what the university publishes, and one typical room type.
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
- Doors: the real front door of the facade opens with E or on walking up to it. The wall face is cut away in the door's
  rectangle while it is open, so the inside is seen from the street. Leaving puts the player back on the pavement.
- Windows: openings in the inside wall match the facade's windows, storey by storey, so the street is seen through them.
  From inside, the building's own outer shell, its glass panes and its night panes must not show or hang in the air.
- Collision: inside, the building's solid is replaced by the walls, furniture and rails of the player's own floor.
  Stairs are ramps between floors, lifts move between floors with E. Outside behaviour stays exactly as it is.
- Camera: indoors a short boom that never leaves the room, or the character's own eyes in tight places.
- Light: day light from the windows and lamps, baked per vertex, following the clock. At night the lamps carry it.

## Definition of done, for every building
Scored 0 to 2 each; done means no 0 and at most two 1s:
1 the door opens and you can walk in and out; 2 floors, walls, ceilings closed, with no gap to the sky; 3 windows match
the outside; 4 every floor reachable; 5 rooms make sense for the use; 6 furnished and fitted (skirting, door cases,
switches, radiators, lamps, signs without brands); 7 its own character, not its neighbour's copy; 8 day and night light.

## Decision by the owner (2026-12-22)
Push once, when the outsides and the insides of all 452 buildings are both finished. No earlier push.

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
    python3 tools/make_interiors.py --plan way/29936567 out.svg [--floor 0]   a plan drawing: LOOK at it before a screenshot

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
    b.doors                      [Door(i, u, v, w, h, y, facing, kind, leaf, glazed, main, run)] facade doors, main one first.
                                 y: threshold; w, h: clear opening; leaf: "#rrggbb"; run: depth of the steps outside
    b.windows                    [Window(u, v, w, y0, y1, facing, storey, kind)] every painted or modelled pane; u, v: its
                                 centre on the outline; facing: rot of its outward direction; kind "window" or "glass"
    b.area(floor)                the largest rectangle that fits in the outline, as (u0, v0, u1, v1), 0.35 m inside it
    b.inset(d=0.35)              the outline moved d inwards (a ring): the inner face of the outer walls
    b.rng(tag="")                a random.Random seeded by the building and the tag. Never use random directly
    b.world(u, v), b.local(x, z) to and from the game's metres

## Rooms are cells

A room is a closed polygon at a height: its floor, its ceiling and one wall face per edge, drawn facing inwards. The gap
between two rooms IS the wall between them (leave 0.10 to 0.15 m for partitions, 0.2 to 0.35 for bearing walls; the outer
walls' inner faces sit 0.25 to 0.45 m inside the outline). Rooms never overlap. Everything is therefore closed by itself,
and light, sight and walking go from room to room only through the openings you declare.

    I.floor(k, y=None, h=None, label=None)   floor k (0 = the floor of the front door, -1 below it): height of its
                                 surface and clear height. Defaults from b.storeys. Call it before the floor's rooms
    r = I.room("hall", 0, rect=(u0, v0, u1, v1), floor_mat="oak_boards", wall_mat="paint_cream", ceil_mat="ceiling_white",
               h=None, y=None, skirting="trim_white", crown=None, dado=None, lamps="evening", use="hall", windows=True)
    r = I.room("lobby", 0, poly=[(u, v), ...], ...)       any simple polygon, either direction
        lamps    "evening": lit by its lamps when it is dark; "always": lit day and night (corridors, shops, halls)
        skirting / crown: material or None; dado: (material, height) panelling below that height
        windows  True: every facade window that this room's outer walls cover is cut by itself. False: none.
                 "sash", "casement", "fixed", "shop": the kind of unit fitted inside (True picks by building kind)
    I.void(r_low, r_high, rect)  a hole in r_low's ceiling and r_high's floor (galleries, atria), with a guard rail
                                 round it on r_high's side (rail="glass" | "iron" | "wood" | None)

### Openings

    I.door(r1, r2, at=None, w=0.86, h=2.05, leaf="door_panel", leaves=1, hinge="left", into=None, glazed=0.0,
           frame="trim_white", state="auto")
    I.opening(r1, r2, at=None, w=1.2, h=2.2, frame="trim_white")      no leaf. h=None: up to the lower ceiling;
                                 w=None: the whole length the two rooms share (one space with a beam line)
        at       along the shared wall: the u of the middle when the wall runs left-right, the v when it runs front-back.
                 None: the middle of what they share
        leaf     material of the leaf (door_panel white, door_wood, door_steel, door_dark ...); glazed: share of glass 0..1
        hinge    side of the hinge seen from r1; into: the room it swings into (default r2)
        state    "auto": opens when somebody walks up and closes behind them; "open": always stands open; "shut": locked
    I.shut_door(r, wall, at, w=0.86, h=2.05, leaf=..., sign=None)     a closed door with nothing behind it (private rooms)
    I.entry(r, door=0, ...)      joins room r to facade door b.doors[door] (or a Door): the real front door. The leaf outside
                                 keeps the facade's look; the engine cuts the wall away while it is open.
                                 Every enterable building needs at least one. For a landmark whose door is only painted:
                                 I.entry(r, wall="front", at=u, w=1.8, h=2.2) and say so in your report

### Stairs, lifts

    I.stair(low, high, rect, up="back", kind="straight" | "dogleg" | "quarter", turn="left", mat="stair_wood",
            rail="wood" | "iron" | "glass" | "steel" | None, under="closed" | "open")
        rect: what the stair takes up in both rooms. up: the direction of the first flight. dogleg: goes up along `up` on
        one half, turns left or right and comes back on the other; it arrives at the edge it starts from. Risers are worked
        out (0.15 to 0.19); a straight flight needs about 0.28 m * (height / 0.175) of length, a dogleg half of it plus a
        landing as deep as a flight is wide. The void, the guard rail round it and the soffit come with it
    I.steps(room, rect, y0, y1, up="back")    a few steps or a platform's edge inside one room (stages, tiered floors)
    I.platform(room, rect or poly, y, mat, edge="oak_nosing")   a raised floor you can walk on. Tiers of a lecture hall
                                 are platforms, each at most 0.2 m above the last one, or joined by I.steps
    I.lift(rect, stops=[(floor, room, wall), ...], name="A")    a lift car at rect: the same car stands at every stop, its
                                 doors open on `wall` of that room. The shaft must be a gap between rooms. E moves it

### Furniture and lamps

    I.put(r, "chair_side", u, v, rot=0, y=0.0, tint=None)       stands on the floor (y above it)
    I.wall_put(r, "bookcase_tall", "left", at=None, y=0.0)      back against that wall, facing the room; at = v on
                                 left/right walls, u on front/back walls, None = the middle; wall may be an edge number
    I.ceil_put(r, "pendant_globe", u, v, rot=0, drop=None)      hangs from the ceiling
    I.row(r, "seat_theatre", (u0, v0), (u1, v1), n, rot)        n of them, evenly spaced
    I.light(r, u, v, y, power=1.0)   a lamp without a part (cove, daylight tube). Parts that are lamps bring their light
    I.item(r, box=(u0, v0, y0, u1, v1, y1), mat)   a plain box fixed to the building (counter, column, plinth, beam)
    m = I.mesh(r)                a Mesh in plan coordinates (x = u, y = up from the pavement, z = v) for anything built in:
                                 stages, vaults, altars, curved counters. Same methods as a kit part (below)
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
- `p.tint("fabric_tint")`: materials whose name ends in `_tint` take the colour given in `put(..., tint="#884433")`.
- Budgets: ordinary part up to 400 triangles, a hero piece (organ, grand piano, espresso machine) up to 2,000; far
  versions 12 to 60. The whole kit at most 1.5 MB in `kit.bin`.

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

`glow` 0..1 with `glow_on` "lamp" (with the room's lamps), "always" (exit signs), "screen" (always, a little less at night).

Shared names to start with (more in the file): paint_white, paint_cream, paint_grey, paint_sage, paint_blue, plaster_white,
ceiling_white, ceiling_grid, trim_white, trim_dark, oak, oak_dark, walnut, mahogany, pine, birch_ply, laminate_white,
oak_boards, pine_boards, parquet, carpet_grey, carpet_blue, carpet_red, tile_white, tile_grey, checker_bw, terrazzo,
marble, slate_floor, concrete, brick_red, block_white, steel, steel_dark, chrome, brass, iron_black, plastic_black,
plastic_white, plastic_grey, fabric_tint, leather_brown, leather_black, linen, paper, books, porcelain, mirror, glass,
door_panel, door_wood, door_dark, door_steel, screen, lamp_warm, lamp_white, exit_green, exit_red, plant_green, soil.

## Checks (`make_interiors.py` fails on any of them)

Rooms: simple, inside the outline, not overlapping, walls at least 0.06 m thick. Openings: on both rooms, not over a
corner, a window or each other. Every room and floor can be walked to from an entry by a person 0.6 m wide (or is behind a
`state="shut"` door). Nothing in a wall, a door's swing, a stair, a lift. Windows: every facade window of an enterable
floor is either cut into a room or listed with `I.skip_window(i, why)`. Sizes: file at most 400 kB, a floor at most
250,000 triangles. Warnings: a room without a lamp, without furniture, a wall over 0.6 m thick, a cut window under 0.3 m.

## File formats

All little-endian, gzip-wrapped (deterministic: no name, no time).

`index.json`: `{"v":1,"kit":<bytes>,"buildings":[[ref, file bytes, [[x, y, z, facing, w, h, run], ...doors]], ...]}`; x, y, z
the threshold's centre on the drawn wall face, world metres; facing: world yaw of the way out, radians.

`<way-123>.bin`: `BIN1`, u32 length of the JSON, the JSON padded with spaces to 4 bytes, then the columns.
JSON: `ref, unit` (metres per step of the positions), `x, z, yaw` (plan to world: turn about +y, then move), `mats` (names and
values, see below), `parts` (names of the kit parts used), `tints`, `floors` [[y, h, label]], `rooms` [[floor, name, y, h,
lamps, [plan ring], [holes...]]], `portals`, `doors`, `walks` (stairs, platforms), `solids`, `lifts`, `lights`, `cols`
[[name, type, count]...] in the order they follow. Positions are model space: X = u, Y = y, Z = -v.
Quads: one run per room; per quad a material (u8), flags (u8: 1 shell surface that gets a light map, 2 small trim) and four corners
as three int16 columns, each value the difference from the corner before it, zigzag, low bytes first, then the high bytes.
Placements: part (u16), x, y, z (int16), turn (u8, 1/256), tint (u8), room (u16).

`kit.bin`: `BKT1`, the same frame. JSON: `mats`, `parts` [[name, mount, first quad, quads, far first, far quads, box, solids,
lights]], `cols`. Positions in millimetres.

A material value is `[name, "#rrggbb", kind, scale, tone, gloss, glow, glow_on]`.

## Runtime

`src/interiors.js`: `createInteriors(ctx) -> { update(dt, ctx), stats() }`. Loads `index.json` after the first frame,
a building's file when the player is within 40 m of one of its doors, builds its GPU data in slices, drops it beyond 120 m.
Light: one light map per floor, worked out when the building is built (day from its windows, lamps, the shade in corners
and under furniture), scaled every frame by the clock; the sun itself comes in through the windows by the shadow map.
Sight: from the camera's room through the open portals, so only what an opening shows is drawn.

    ?inside=way/29936567                    the view from just inside its front door
    &floor=1&room=<name>                    that room, from its best corner
    &at=u,v&yaw=<deg>&eye=1.6&pitch=0       that spot; yaw as for ?view=street but on the plan: 0 looks into the building
    &door=0                                 seen from the street with the front door open
    &roof=0                                 a look down into the floor from above, ceilings off
    &walk=1                                 stands the player there instead of a fixed camera
