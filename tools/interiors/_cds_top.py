"""Floor 17 of cds.py, the highest one can get to: a ring of rooms round the core with the lifts, glass to the river, the east and the avenue.

The west is walls, though the real floor has glass there: from 75 m one looks down the whole campus that way, 532,000 triangles at
the high quality (measured 1 January 2027, the budget is 450,000).

READ from the architect's plan of that floor: the hall and the lounge towards the river, the court in the north-east corner, the
two meeting rooms, the lounges and corridors in the south and west, washrooms, pantry, lifts. What stands in them is partly read, partly
ours; the rooms behind the shut doors are not built. Item by item: refs/survey/cds-inside.md, "Floor 17".

Plan u, v as in cds.py. The outer block of this floor: u 6.93 to 43.33, v 7.64 to 43.0; its glass goes from 74.7 to 79.03 m.
"""
import math

from ._cds_rooms import cove, round_group, screen, table_of_four
from ._mesh import Mesh
from .cds import CHAIR, FR, TEAL, WHITE, face

K, TOP, HIGH = 16, 74.8, 4.0                              # the floor's number (its label is 17), its height above the street, its rooms'
COURT = 13.1                                             # the court goes up through three storeys
W0, S0, E1, N1 = 7.35, 8.05, 42.91, 42.58                 # the inner faces of the outer walls
INK, SAND = "#2f4a78", "#c98a3c"                          # what one sits on up here
OFFICES = (9.1, 12.65, 16.2, 19.75, 23.3, 26.85)          # the doors of the six rooms on the avenue


def build(H):
    H.I.floor(K, TOP, HIGH, "17")
    shell(H), glazing(H), furnish(H)


def shell(H):
    I, cell = H.I, H.cell
    con, dry = dict(floor="cds_concrete"), dict(floor="cds_carpet", ceil="ceiling_white")
    hall = cell("great hall", K, (W0, 32.1, 28.7, N1), floor="cds_oak_floor", walls={0: "cds_board", 3: "cds_board"})
    lounge = cell("lounge", K, (28.78, 32.1, 36.2, N1), floor="cds_oak_floor")
    court = cell("sky court", K, (36.35, 32.1, E1, N1), h=COURT, floor="oak_boards_dark", wall="cds_white", ceil="cds_white")
    landing = cell("landing", K, [(30.35, 15.02, FR), (38.32, 15.02, FR), (38.32, 28.75, "cds_board"), (E1, 28.75), (E1, 31.98), (30.35, 31.98, "cds_slats"),
                                  (30.35, 28.72, "cds_slats"), (35.62, 28.72, "cds_slats"), (35.62, 19.82, "cds_slats"), (30.35, 19.82, "cds_slats")], **con)
    passage = cell("passage", K, (30.35, 19.9, 31.82, 28.64), wall="cds_slats", **con)
    river = cell("river corridor", K, (W0, 29.65, 30.27, 31.92), walls={0: "cds_slats"}, **con)
    west = cell("west corridor", K, (W0, 18.3, 9.85, 29.57), walls={1: "cds_slats", 3: "cds_board"}, **con)
    pantry = cell("pantry", K, (10.0, 19.7, 13.5, 29.5), h=2.9, floor="cds_concrete", ceil="ceiling_white")
    corner = cell("west lounge", K, (W0, 12.12, 12.42, 18.2), use="lounge", walls={3: "cds_board"}, **dry)
    south = cell("south corridor", K, (12.5, 12.12, 28.87, 13.62), h=3.2, walls={2: "cds_slats"}, **dry)
    avenue = cell("south lounge", K, [(28.95, S0), (38.32, S0), (38.32, 14.86), (30.35, 14.86), (30.35, 13.62), (28.95, 13.62)], use="lounge", **dry)
    meet = [cell(f"meeting room 17{n}", K, (38.42, v0, E1, v1), h=3.4, walls={0: "cds_board", 2: "cds_board"}, use="meeting room", **dry) for n, v0, v1 in (("a", 21.75, 28.65), ("b", 14.72, 21.65))]
    lifts = cell("lift hall 17", K, (20.1, 17.05, 30.13, 19.4), h=3.3, wall="cds_bronze", ceil="cds_bronze", **con)
    wash = dict(h=2.8, floor="tile_grey", wall="tile_white", ceil="ceiling_white")
    wc = [cell("washroom 17 west", K, (14.2, 23.2, 18.3, 29.5), **wash), cell("washroom 17 east", K, (18.45, 23.2, 23.0, 29.5), **wash)]

    # ---- what is one space, and what is glass
    y1 = TOP + HIGH - 0.02
    H.join(hall, lounge, TOP, y1, mat=FR), H.join(lounge, landing, TOP, y1, mat=FR)
    H.join(landing, passage, TOP, y1, mat="cds_slats"), H.join(landing, river, TOP, y1, mat="cds_slats"), H.join(river, west, TOP, y1, mat="cds_slats")
    H.join(lifts, landing, TOP, TOP + 3.28, mat="cds_bronze"), H.join(pantry, river, TOP, TOP + 2.88, mat="cds_slats")
    H.join(corner, south, TOP, TOP + 3.18, mat=FR), H.join(south, avenue, TOP, TOP + 3.18, mat=FR)
    H.glass(court, lounge, y1), H.glass(court, landing, y1, [(41.9, 0.95, 1, court)])
    H.glass(corner, west, y1, [(8.6, 0.95, 1, corner)])
    H.glass(avenue, landing, y1, [(31.3, 0.95, 1, avenue)])
    for r, v in zip(meet, (22.6, 20.8)):
        H.glass(r, landing, TOP + 3.38, [(v, 0.95, 1, r)], lambda u, v: u < 38.5)
    I.door(river, hall, at=9.45, w=1.9, h=2.4, leaves=2, leaf="door_oak", frame=FR, style="vision", into=hall)
    I.door(river, hall, at=27.75, w=0.95, h=2.4, leaf="door_oak", frame=FR, style="vision", into=hall)
    for r, u in zip(wc, (17.5, 19.3)):
        I.door(river, r, at=u, w=0.95, h=2.1, leaf="door_oak", frame=FR, style="flush", into=r)

    # ---- the doors that stay shut (the lifts: _cds_rooms.lifts)
    for r, wall, at, mat in ((landing, 8, 33.0, "door_oak"), (passage, "left", 27.0, "door_oak"), (passage, "left", 22.6, "door_oak"), (corner, "front", 9.6, "door_oak"), *((south, "front", u, "door_oak") for u in OFFICES if u > 13), (avenue, 1, 9.9, "door_oak"), (avenue, 1, 13.0, "door_oak")):
        I.shut_door(r, wall, at=at, w=0.9, h=2.2, leaf=mat, frame=FR, style="flush")


def glazing(H):
    """The outer walls but the west one are glass from the floor to the ceiling, cut to the rooms."""
    y0, y1, w = TOP + 0.08, TOP + HIGH - 0.1, H.window
    for a, z in ((7.45, 12.1), (12.2, 17.3), (17.4, 22.5), (22.6, 28.6), (28.9, 36.1), (36.45, 42.8)):
        w("n", 43.0, a, z, y0, y1)
    w("s", 7.64, 29.05, 33.6, y0, y1), w("s", 7.64, 33.7, 38.22, y0, y1)
    w("e", 43.33, 28.85, 31.88, y0, y1), w("e", 43.33, 21.85, 28.55, y0, TOP + 3.3), w("e", 43.33, 14.82, 21.55, y0, TOP + 3.3), w("e", 43.33, 32.2, 42.48, y0, y1)
    for y in (79.25, 83.72):                                             # the two storeys of plant above: only the court goes up through them
        w("n", 43.0, 36.45, 42.8, y, y + 4.1), w("e", 43.33, 32.2, 42.48, y, y + 4.1)


def lamps(H, r, us, vs, power):
    """As House.lamps, one lamp at each place, not a pair: one looks far across this floor and out over the town."""
    for u in us:
        for v in vs:
            if r.holds((u, v)) and H.I._wall_gap(r, (u, v)) > 0.3:
                H.I.ceil_put(r, "downlight", u, v), H.I.light(r, u, v, r.h - 0.3, power)


def furnish(H):
    I, R = H.I, H.r
    rng = H.b.rng("floor 17")
    great_hall(H, rng), sky_lounge(H, rng), sky_court(H, rng), landing_things(H, rng), south_side(H, rng), west_side(H, rng), meetings(H, rng)
    for r, wall, wash in ((R["washroom 17 west"], "left", "right"), (R["washroom 17 east"], "right", "left")):
        for i, v in enumerate((23.75, 24.7, 25.65, 26.6)):
            I.wall_put(r, "wc_stall_end" if i == 0 else "wc_stall", wall, v, tint="#6a6d72")
        I.wall_put(r, "basins_row", wash, 25.2, tint="#d8d6d0"), I.wall_put(r, "dispenser_towel", wash, 27.0)
        u0, _, u1, _ = r.rect
        for v in (24.6, 26.6, 28.6):
            u = (u0 + u1) / 2 + (0.6 if r is R["washroom 17 west"] else -0.6)
            I.ceil_put(r, "downlight", u, v), I.light(r, u, v, 2.5, 0.8)


def great_hall(H, rng):
    """Chairs in rows before a screen on the inner wall, their backs to the river; work tables in fours east of them."""
    I, r = H.I, H.r["great hall"]
    for u in (14.7, 23.65):
        H.column(r, u, 42.1)
    for k in range(4):
        v = 36.1 + 1.1 * k
        for u in (9.3, 9.95, 10.6, 11.25, 11.9, 13.9, 14.55, 15.2, 15.85, 16.5):
            I.put(r, "chair_sled", u + rng.uniform(-0.03, 0.03), v + rng.uniform(-0.04, 0.04), rng.uniform(-4, 4), tint=WHITE if k % 2 else INK)
    I.wall_put(r, "screen_projection_large", "front", 12.9, y=1.0)
    with I.on_wall(r, "front", 12.9, 1.0) as f:                              # what is on it: a skyline of bars
        f.quad("cds_screen", (-1.9, 0.45, 0.125), (1.9, 0.45, 0.125), (1.9, 2.45, 0.125), (-1.9, 2.45, 0.125))
        I._letters(f, "HOW HIGH IS THIS", 0, 2.18, 0.125, 2.9, 0.16, 0.004, mat="cds_ink")
        for k, h in enumerate((0.25, 0.4, 0.32, 0.55, 0.45, 1.25, 0.5, 0.36, 0.42, 0.28)):
            f.box("cds_ink_red" if k == 5 else "cds_ink", -1.6 + 0.32 * k, 0.6, 0.126, -1.34 + 0.32 * k, 0.6 + h, 0.13)
    I.put(r, "lectern_media", 16.4, 33.3, 160, tint="#e4e2dc")
    I.wall_put(r, "cds_plan", "front", 20.6), I.wall_put(r, "cds_plan", "left", 34.9), I.wall_put(r, "cds_plan", "left", 39.6)
    for i, (u, v) in enumerate(((21.6, 35.0), (25.7, 35.0), (21.6, 37.9), (25.7, 37.9), (21.6, 40.7), (25.7, 40.7))):
        table_of_four(H, r, rng, u, v, i % 3 == 1)
    m = Mesh()                                                               # the curtain that can close the hall, gathered at the wall, and its rail
    y = TOP + HIGH - 0.12
    m.rod("steel", (28.5, y, -32.3), (28.5, y, -42.3), 0.02, 5)
    for k in range(9):
        a, b = 32.25 + 0.09 * k, 32.25 + 0.09 * (k + 1)
        p, q = (28.42, 28.58) if k % 2 else (28.58, 28.42)
        for s in (-1, 1):
            face(m, "cds_teal", [(p, TOP + 0.03, -a), (q, TOP + 0.03, -b), (q, y, -b), (p, y, -a)], (s, 0, 0))
    I.stair_runs.append((m, (r,)))
    I.solid(r, (28.4, 32.2, 28.6, 33.1), 0, 2.0)
    lamps(H, r, [9.2, 12.0, 14.8, 17.6, 20.4, 23.2, 26.0], [33.6, 36.6, 39.6, 41.6], 1.0)
    I.ceil_put(r, "projector", 12.9, 36.6, 0)
    for u, rot in ((9.45, 180), (27.75, 180)):
        I.ceil_put(r, "exit_ceiling", u, 32.7, rot)
    H.words(r, "front", 23.9, 3.2, "GREAT HALL", 0.2, 2.6, mat="cds_ink")


def sky_lounge(H, rng):
    I, r = H.I, H.r["lounge"]
    H.rug(r, 29.6, 39.0, 35.6, 42.3, "cds_rug_blue")
    round_group(H, r, rng, 31.0, 40.6, 4, "cds_shell", INK, start=45), round_group(H, r, rng, 34.1, 40.6, 4, "cds_shell", INK, start=45)
    for u in (31.6, 32.5, 33.4):                                             # the island: seats back to back
        I.put(r, "cds_sofa", u, 36.75, 180, tint=INK), I.put(r, "cds_sofa", u, 35.85, 0, tint=SAND)
    I.put(r, "cds_sofa_flat", 30.7, 36.3, 90, tint=SAND)
    I.put(r, "cds_pillow", 31.6, 36.68, 188, y=0.43, loose=True, tint="#e0b06a", tint2="#f2e6c8"), I.put(r, "cds_pillow", 33.4, 35.94, 8, y=0.43, loose=True, tint="#2c3a5a", tint2="#e0b06a")
    I.put(r, "cds_drum", 32.1, 34.2), I.put(r, "books_pile", 32.1, 34.2, 25, y=0.37, loose=True), I.put(r, "cds_pouf_big", 34.7, 37.4, tint="#c6cad4"), I.put(r, "cds_pouffe", 33.3, 34.0, tint=INK)
    for v in (33.6, 35.6):                                                   # along the glass of the court
        I.put(r, "cds_cube_long", 35.7, v, 90, tint=SAND)
    I.put(r, "plant_palm", 29.9, 33.4, tint="#3a3c40", loose=True)
    lamps(H, r, [30.4, 32.6, 34.8], [33.4, 36.2, 39.0, 41.6], 1.0)


def sky_court(H, rng):
    """The tall glass room in the corner: boards, small tables, plants. (On the plan a deck in the open air: here its glass is closed.)"""
    I, r = H.I, H.r["sky court"]
    for i, (u, v) in enumerate(((38.0, 40.9), (41.2, 40.9), (38.0, 37.7), (41.2, 37.7))):
        I.put(r, "table_cafe", u, v, tint="#e9e6de")
        for s in (-1, 1):
            I.put(r, "chair_sled", u, v + s * 0.70, (180 if s < 0 else 0) + rng.uniform(-12, 12), tint=SAND if i in (1, 2) else WHITE)
    for u, v in ((37.1, 32.85), (42.2, 35.2), (37.0, 35.6)):
        I.put(r, "plant_palm", u, v, rng.uniform(0, 360), tint="#4a4c50", loose=True)
    m = Mesh()                                                               # white struts behind the glass of the upper storeys, as one sees them from the street
    for a, b in (((42.7, 79.3), (42.7, 87.6)),):
        for v0, v1 in ((32.6, 37.4), (42.2, 37.4)):
            m.rod("cds_white", (a[0], a[1], -v0), (b[0], b[1], -v1), 0.13, 4)
    for y in (79.1, 83.55):                                                  # the edges of the closed storeys
        for p, q in (((36.36, y), (36.5, y + 0.3)),):
            m.box("cds_steel", p[0], p[1], -42.5, q[0], q[1], -32.2)
    I.stair_runs.append((m, (r,)))
    for u in (38.2, 41.0):
        for v in (34.4, 37.4, 40.4):
            I.ceil_put(r, "downlight", u, v)
            for y in (3.4, 8.0):
                I.light(r, u, v, y, 1.0)


def landing_things(H, rng):
    I, R = H.I, H.r
    r, p, n, lifts = R["landing"], R["passage"], R["river corridor"], R["lift hall 17"]
    H.column(r, 37.9, 30.4), H.column(r, 37.9, 19.0)
    H.words(r, 8, 34.6, 3.0, "17", 0.7, 1.4, mat="cds_black")
    H.words(r, 8, 31.6, 3.05, "THE RIVER", 0.15, 1.7, mat="cds_black"), H.words(r, 7, 24.3, 3.0, "THE HIGHEST FLOOR", 0.17, 3.4, mat="cds_black")
    I.put(r, "cds_cube_long", 36.05, 23.0, 90, tint=INK), I.put(r, "cds_cube_long", 36.05, 25.6, 90, tint=INK)
    for u in (39.4, 41.2):
        I.put(r, "cds_cube_long", u, 29.2, 0, tint=SAND)
    I.put(r, "plant_floor", 42.45, 31.5, tint="#4a4c50")
    lamps(H, r, [31.4, 33.6, 36.9, 39.4, 41.8], [16.4, 18.6, 21.4, 24.4, 27.4, 30.4], 0.9)
    lamps(H, p, [31.08], [21.4, 24.2, 27.0], 0.7)
    cove(H, n, HIGH, [(30.2, 29.65, 13.6, 29.65)], 0.6)
    lamps(H, n, [8.6, 11.6, 14.6, 17.6, 20.6, 23.6, 26.6, 29.4], [30.9], 0.8)
    for u, t, w in ((15.9, "WC", 0.6), (24.8, "ELEVATORS >", 1.9)):
        H.words(n, "front", u, 2.9, t, 0.17, w)
    H.words(n, "back", 11.9, 2.9, "GREAT HALL", 0.17, 1.9)
    I.wall_put(n, "fountain", "front", 24.4), I.wall_put(n, "extinguisher_cabinet", "front", 28.6)
    for q, u, v, rot in ((r, 32.3, 17.4, 90), (n, 12.6, 30.8, 90)):
        I.ceil_put(q, "exit_ceiling", u, v, rot)
    y = lifts.y + lifts.h - 0.22                                               # the rings of light, as in the lift halls below
    for u0, u1 in ((21.5, 24.9), (25.6, 29.0)):
        q = [(u0, 17.75), (u1, 17.95), (u1, 18.5), (u0, 18.7)]
        m = Mesh()
        for a, b in zip(q, q[1:] + q[:1]):
            m.rod("lamp_always", (a[0], y, -a[1]), (b[0], y, -b[1]), 0.03, 5, True)
        for a in q:
            m.rod("cds_black", (a[0], y, -a[1]), (a[0], lifts.y + lifts.h, -a[1]), 0.006, 3)
        I.stair_runs.append((m, (lifts,)))
        I.light(lifts, (u0 + u1) / 2, 18.2, 2.7, 2.4)
    I.light(lifts, 29.5, 18.2, 2.9, 1.0)


def south_side(H, rng):
    """Over the avenue: a rug, chairs round a table, low seats along the glass."""
    I, r, c = H.I, H.r["south lounge"], H.r["south corridor"]
    H.column(r, 38.0, 14.5)
    H.rug(r, 29.7, 8.5, 36.0, 12.2, "cds_rug_blue")
    round_group(H, r, rng, 31.3, 10.4, 4, "cds_shell", INK, start=45), round_group(H, r, rng, 34.4, 10.4, 3, "cds_shell", SAND, start=90)
    I.put(r, "cds_pouffe", 36.9, 9.0, tint=SAND), I.put(r, "cds_pouf_big", 37.3, 11.4, tint="#c6cad4"), I.put(r, "plant_floor", 29.5, 13.1, tint="#4a4c50")
    lamps(H, r, [30.6, 33.4, 36.4], [9.4, 12.0, 14.2], 0.9), lamps(H, c, [14.4, 17.4, 20.4, 23.4, 26.4], [12.9], 0.7)
    for u in (15.2, 20.8, 26.4):                                             # writable walls all along the core
        I.wall_put(c, "cds_plan", "back", u)
    I.ceil_put(r, "exit_ceiling", 31.3, 14.3, 0)


def west_side(H, rng):
    I, R = H.I, H.r
    r, c, p = R["west lounge"], R["west corridor"], R["pantry"]
    H.rug(r, 8.3, 13.6, 11.7, 17.4, "cds_rug_blue")
    I.put(r, "cds_drum", 10.0, 15.5, y=0.014)
    for k in range(4):
        a = math.radians(45 + 90 * k)
        I.put(r, "cds_shell", 10.0 + 0.95 * math.cos(a), 15.5 + 0.95 * math.sin(a), (math.degrees(a) + 270) % 360 + rng.uniform(-9, 9), y=0.014, tint=TEAL)
    I.put(r, "plant_palm", 11.5, 17.3, tint="#3a3c40", loose=True), lamps(H, r, [8.8, 11.2], [13.4, 15.4, 17.2], 0.9)
    for v in (21.2, 26.4):                                                   # boards to write on, and seats before them
        I.wall_put(c, "cds_plan", "left", v), I.put(c, "cds_cube_long", 9.45, v, 270, tint=SAND)
    for v in (14.2, 16.2):
        I.wall_put(r, "bookcase_low", "left", v, tint="#c79a62")
    lamps(H, c, [8.6], [19.6, 22.4, 25.2, 28.0], 0.9)
    # the pantry: a counter with the urn and two basins along the core, three small tables
    I.item(p, (12.85, 20.6, 0, 13.48, 26.2, 0.92), "cds_board"), I.item(p, (12.82, 20.57, 0.92, 13.48, 26.23, 0.96), "cds_black_stone"), I.item(p, (13.15, 20.6, 1.5, 13.48, 26.2, 2.2), "cds_oak", solid=False)
    I.put(p, "coffee_urn", 13.17, 21.6, 270, y=0.96, loose=True), I.put(p, "glasses_row", 13.2, 22.6, 270, y=0.96, loose=True), I.put(p, "coffee_maker", 13.15, 25.6, 270, y=0.96, loose=True)
    for v in (23.6, 24.5):
        I.item(p, (12.98, v - 0.24, 0.935, 13.36, v + 0.24, 0.965), "stainless", solid=False)
    I.wall_put(p, "fridge_white", "right", 27.0, tint="#e8e8e4")
    for v in (21.4, 23.9, 26.4):
        I.put(p, "table_cafe", 10.6, v, tint="#e9e6de")
        for s in (-1, 1):
            I.put(p, "chair_sled", 10.6, v + s * 0.70, 180 if s < 0 else 0, tint=SAND)
    I.put(p, "cup_paper", 10.7, 23.95, y=0.74, loose=True), I.put(p, "mug", 10.5, 26.3, y=0.74, loose=True)
    for v in (21.0, 23.6, 26.2, 28.6):
        I.ceil_put(p, "downlight", 11.7, v), I.light(p, 11.7, v, 2.6, 0.9)


def meetings(H, rng):
    I, R = H.I, H.r
    for n, v0, v1, t in (("a", 21.75, 28.65, ("FLOOR PLANS",)), ("b", 14.72, 21.65, ("SKY 9 AM",))):
        r, vm = R[f"meeting room 17{n}"], (v0 + v1) / 2
        for s in (-1, 1):
            I.put(r, "table_conference_small", 40.75, vm + 1.1 * s, 90, tint="#e4e2dc")
        for k in range(5):
            for s in (-1, 1):
                v = vm - 1.7 + 0.85 * k
                I.put(r, "cds_task", 40.75 + s * 0.92, v, (90 if s < 0 else 270) + rng.uniform(-10, 10), tint=CHAIR)
                H.stuff(r, rng, 40.75 + s * 0.60, v, 90 if s < 0 else 270, 0.75, 0.4)
        screen(H, r, "back" if n == "a" else "front", 40.6, 0.1, t, "chart"), I.wall_put(r, "cds_plan", "front" if n == "a" else "back", 40.7)
        for v in (v0 + 1.6, vm, v1 - 1.6):
            for u in (39.7, 41.7):
                I.ceil_put(r, "strip_hung", u, v, 90, drop=0.0)
