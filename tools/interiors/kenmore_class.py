"""The classroom building at 565 Commonwealth Avenue: one floor, a hall with a sloped floor and five class rooms round a corridor.

READ: 203 fixed seats on a sloped floor in the hall; a tiered room for 68; flat rooms for 47, 42, 40 and 34 with tablet arms. Where
they lie is an ESTIMATE, fitted to the doors and windows of the outside. Item by item: refs/survey/kenmore-classrooms-inside.md.

Plan: u east along the avenue, v into the block. The front lobby and the avenue's door lie in the narrow arm; a second lobby behind
the garden's two doors leads to the hall and the tiered room.
"""
from . import _sets
from ._materials import M
from ._plans import G, Plan, doors_first, ways_in

REF = "way/316156068"
BUILDINGS = {REF}

MATERIALS = {
    "kcl_carpet": M("#4C555E", "carpet"), "kcl_floor": M("#B9B3A6", "terrazzo", 0.9, 0.05, 0.3), "kcl_edge": M("#33373B"), "kcl_slat": M("#A9774A", "wood", gloss=0.2),
    "kcl_top": M("#C79E6B", "wood", gloss=0.25), "kcl_grey": M("#5B6166", "metal", gloss=0.3),
}
SEAT, PITCH, RISE = 0.52, 1.25, 0.08                        # the hall: a seat's width, from row to row, the floor's rise a row
H = 3.4


def lobby(D, groups, desk=False):
    """Where students wait between two classes."""
    S = _sets
    if desk:
        D.wall("noticeboard_large", "any", D.walls(blank=True), front=0.2, tint="wood")
    for k in range(groups):
        D.wall(("sofa_modern", "sofa_2")[k % 2], "any", front=0.9, tint="cloth")
    for k in range(groups * 2):
        m = D.middle(1.9, 1.9, (0, 90), 0.5)
        t = D.spot("table_cafe", *m, tint="wood") if m else None
        S.seats(D, t, "chair_stack", 3, tint="cloth") if t else None
    for p in ("vending_drinks", "vending_snacks", "trash_station", "noticeboard_large", "stand_brochures", "bench_wood", "water_cooler", "clock_wall", "extinguisher"):
        D.wall(p, "any", D.walls(blank=True), front=0.8 if p.startswith("vending") else 0.1, tint="wood")
    S.plant(D, 3)
    D.lamp("troffer_square", spacing=2.9)
    S.fittings(D, curtains="none", pictures=2)
    D.wall("exit_wall", "any", front=0, y=0.1)
    D.finish()


def way(D):
    """The long corridor: boards, benches, a fountain."""
    for p in ("fountain", "noticeboard_large", "noticeboard", "bench_wood", "extinguisher", "bench_wood", "noticeboard", "map_wall", "clock_wall", "light_emergency"):
        D.wall(p, "any", D.walls(blank=True), front=0.9 if p in ("fountain", "bench_wood") else 0, tint="wood")
    _sets.plant(D, 1)
    D.pictures(6)
    D.lamp("troffer", spacing=3.2)
    D.switches()
    D.finish()


def class_room(D, side, seats, more=0, seat="chair_tablet", board="whiteboard_large"):
    """Tablet chairs in rows, all of them counted, before a wide board on `side`, with a screen, a desk and a lectern with a computer."""
    r, I = D.r, D.I
    u0, v0, u1, v1 = r.rect
    along = side in ("left", "right")
    W, L = (v1 - v0, u1 - u0) if along else (u1 - u0, v1 - v0)
    X = {"left": lambda x, z: (u0 + z, v0 + x), "right": lambda x, z: (u1 - z, v0 + x), "front": lambda x, z: (u0 + x, v0 + z), "back": lambda x, z: (u0 + x, v1 - z)}[side]
    turn = {"left": 90, "right": 270, "front": 0, "back": 180}[side]
    wall = D.side(side)
    D.wall(board, "mid", wall, front=0)
    D.spot("lectern_media", *X(W / 2 - 2.1, 1.25), turn, tint="wood")
    t = D.spot("desk_teacher", *X(W / 2 + 1.5, 1.35), turn, tint="wood")
    D.at(t, "chair_task", 0, -0.7, 0, tint="cloth"), D.on(t, "papers", 0.2, 0, 10)
    row, left, z = max(4, int((W - 2.0) / 0.72)), seats, 3.1
    step = min(1.3, (L - z - 0.6) / max(1, -(-seats // row) - 1 + 0.35))
    chair = lambda x, z: bool(D.spot(seat, *X(x, z), turn + 180, tint="cloth"))
    rows = []
    while left > 0 and z < L - 0.45:
        n = min(row, left)
        rows.append((z, n))
        left -= sum(1 for i in range(n) if chair(W / 2 + (i - (n - 1) / 2) * 0.72, z))
        z += step
    for z, n in reversed(rows):                             # a chair that found no room stands at the end of a row, the last one first
        for s in (1, -1):
            if left and chair(W / 2 + s * (n + 1) / 2 * 0.72, z):
                left -= 1
    if left:
        raise ValueError(f"{r.name}: {left} of {seats} chairs found no place")
    mid = X(W / 2, 3.4)
    I.ceil_put(r, "projector", *mid, turn)
    for p in ("clock_wall", "noticeboard", "bin_waste", "coat_hooks", "extinguisher"):
        D.wall(p, "any", front=0, tint="wood")
    D.lamp("troffer", spacing=2.9)
    _sets.fittings(D, curtains="roller", pictures=1)
    D.finish()


def theatre(I, r):
    """The hall: 7, 15 and 7 seats in each of seven rows; the floor rises 8 cm a row away from the board."""
    u0, v0, u1, v1 = r.rect
    mid, first = (v0 + v1) / 2, 21.3                        # the front edge of the first row's strip
    for k in range(1, 7):
        I.platform(r, (first + PITCH * k, v0, first + PITCH * (k + 1) if k < 6 else u1, v1), RISE * k, "kcl_carpet", edge="kcl_edge")
    for k in range(7):
        u, y = first + PITCH * k + 0.72, RISE * k
        for c, parts in ((mid, ((7, -4 * SEAT), (8, 3.5 * SEAT))), (mid - 7.5 * SEAT - 1.35 - 3.5 * SEAT, ((7, 0),)), (mid + 7.5 * SEAT + 1.35 + 3.5 * SEAT, ((7, 0),))):
            for n, x in parts:
                I.put(r, f"aud_seat_theatre_{n}", u, c + x, 270, y=y)
    m = I.mesh(r)
    # ---- a low stage before the board, a slatted wall behind it
    I.platform(r, (u0, mid - 5.2, u0 + 2.7, mid + 5.2), 0.16, "kcl_top", edge="kcl_slat")
    for k in range(int(10.4 / 0.2)):
        v = mid - 5.2 + 0.2 * k
        if abs(v + 0.05 - mid) > 2.7 or k % 2 == 0:
            m.box("kcl_slat", u0, 0.16, v + 0.02, u0 + 0.035, r.h - 0.12, v + 0.14, "-y-x")
    I.wall_put(r, "blackboard_sliding", "left", mid, y=0.1, off=0.04, loose=True)
    I.put(r, "lectern_media", u0 + 1.5, mid - 3.5, 90, y=0.16, tint="#A9774A")
    t = I.put(r, "table_library_plain", u0 + 1.8, mid + 3.3, 90, y=0.16, tint="#C79E6B")
    for d in (-0.5, 0.5):
        I.put(r, "chair_stack", u0 + 0.75, mid + 3.3 + d, 90, y=0.16, tint="#3E5570")
    I.put(r, "bottle_water", t["u"], t["v"] + 0.5, y=0.16 + 0.76, loose=True)
    I.put(r, "papers", t["u"], t["v"] - 0.3, 80, y=0.16 + 0.76, loose=True)
    # ---- the ceiling: white sails between rows of light, a projector
    for u in (18.3, 21.6, 24.9, 28.2):
        m.box("laminate_white", u - 1.15, r.h - 0.26, v0 + 1.6, u + 1.15, r.h - 0.2, v1 - 1.6)
    for u in (16.65, 19.95, 23.25, 26.55, 30.0, 32.2):
        for k in range(6):
            v = v0 + 1.6 + (v1 - v0 - 3.2) * (k + 0.5) / 6
            I.ceil_put(r, "strip_light_long" if u > 30 else "strip_light", u, v, 90, loose=True)
    for v in (mid - 5.5, mid, mid + 5.5):
        for u in (17.2, 21.5, 26, 30.5):
            I.light(r, u, v, r.h - 0.4, 2.6)
    I.ceil_put(r, "projector", 23.25, mid, 90, loose=True)
    # ---- the open floor behind the last row, and the walls
    top = RISE * 6
    for v in (v0 + 2.1, v1 - 2.1):
        I.put(r, "table_folding", u1 - 1.2, v, 90, y=top, tint="#8B9196")
    for v, p in ((v0 + 1.0, "radiator_panel"), (mid + 3.0, "radiator_panel"), (v1 - 4.0, "radiator_panel")):
        I.wall_put(r, p, "right", v, y=top)
    I.wall_put(r, "clock_wall", "right", mid - 3.0, y=top * 0.5)
    for u in (20.6, 31.6):
        I.wall_put(r, "extinguisher", "back", u, y=top if u > 30 else 0)
    I.wall_put(r, "poster", "front", 23.6, y=0.2), I.wall_put(r, "poster", "front", 27.3, y=0.3)
    I.wall_put(r, "sconce_box", "front", 25.5, y=0.3), I.wall_put(r, "sconce_box", "front", 29.5, y=0.3)


def tiered(I, r):
    """Sixty-eight places at long tables on seven tiers, an aisle in the middle."""
    u0, v0, u1, v1 = r.rect
    mid, first, pitch, rise = (v0 + v1) / 2, u0 + 3.5, 1.24, 0.15
    m = I.mesh(r)
    for k in range(1, 7):
        I.platform(r, (first + pitch * k, v0, first + pitch * (k + 1) if k < 6 else u1, v1), rise * k, "kcl_carpet", edge="kcl_edge")
    half = (v1 - v0) / 2 - 0.5
    for k in range(7):
        y, u = rise * k, first + pitch * k + 0.12
        for s in (-1, 1):
            n = 5 if k or s > 0 else 3                      # two places for wheelchairs in the first row
            a, c = sorted((mid + s * 0.5, mid + s * (0.5 + half - 0.06)))
            m.box("kcl_top", u, y + 0.70, a, u + 0.42, y + 0.74, c)
            m.box("kcl_slat", u + 0.02, y + 0.14, a + 0.03, u + 0.045, y + 0.70, c - 0.03, "-y+y")
            for v in (a + 0.06, (a + c) / 2, c - 0.06):
                m.box("kcl_grey", u + 0.05, y, v - 0.02, u + 0.36, y + 0.70, v + 0.02, "-y+y")
            I.solid(r, (u, a, u + 0.42, c), y, y + 0.75)
            for i in range(n):
                I.put(r, "chair_stack", u + 0.68, mid + s * (0.5 + (half - 0.06) * (i + 0.5) / 5), 270, y=y, tint="#3E5570")
    I.wall_put(r, "blackboard_sliding", "left", mid - 0.75, loose=True)
    I.put(r, "lectern_media", u0 + 1.3, v0 + 1.1, 90, tint="#A9774A")
    I.put(r, "table_library_plain", u0 + 1.7, mid - 0.4, 90, tint="#C79E6B")
    I.ceil_put(r, "projector", first + 1.0, mid, 90)
    for k in range(5):
        for v in (v0 + 1.7, v1 - 1.7):
            u = u0 + 1.3 + k * 2.6
            I.ceil_put(r, "troffer", u, v, 90)
            I.light(r, u, v, r.h - 0.3, 1.6)
    I.wall_put(r, "extinguisher", "back", u0 + 2.9), I.wall_put(r, "clock_wall", "right", mid, y=rise * 4)


def build(I, b):
    b.windows[:] = [w for w in b.windows if w.u < 40]       # the car park's booth belongs to the same footprint
    b.doors[:] = [d for d in b.doors if d.i != 1]           # the porch's outer edge, counted as a door of its own
    for w in b.windows:                                     # the panes beside the door lie in the large one round it
        if w.v < 2 and w.w < 0.6 and w.u < 9:
            I.skip_window(w.i, "part of the front")
        elif w.u < 0 and 25 < w.v < 30:
            I.skip_window(w.i, "behind it lies a closed room")
    P = Plan(I, b, "T4", "U1", "O", ceiling="troffer", curtains="roller", cloth="#3E5570", wood="#A9774A")
    P.fin.accent = "#5E7F8E"                               # one wall of every class room: slate blue
    P.floors((0.0, H))
    doors_first(I, b)
    hard = dict(floor_mat="kcl_floor", dado=None)
    soft = dict(floor_mat="kcl_carpet")
    a, c = 9.35, 11.56                                      # the corridor's walls
    front = P.room(0, "lobby", "hall", (None, 1.9, 11.56, 11.9), lobby, 2, always=True, opts=hard)
    hall = P.room(0, "corridor", "hall", (a + G, 11.9 + G, c, 36.5), way, always=True, opts=hard)
    garden = P.room(0, "garden lobby", "hall", (c + G, 17.8, 20.0, 25.05), lobby, 1, always=True, opts=hard)
    P.gap(front, hall, w=1.8, h=2.5), P.gap(hall, garden, w=2.4, h=2.5)
    for k, (v0, v1, n) in enumerate(((11.9 + G, 19.1, 42), (19.1 + G, 24.9, 34), (24.9 + G, 30.7, 34), (30.7 + G, 36.5, 40))):
        if k == 2:                                          # one of these four is the staff's: a shut door
            P.shut(hall, "left", (v0 + v1) / 2)
            continue
        r = P.room(0, "class room", "best", (None, v0, a, v1), class_room, "left", n, always=True, opts=soft)
        P.door(hall, r, at=v1 - 0.95, glazed=0.5)
    r = P.room(0, "class room", "best", (None, 36.5 + G, 13.95, None), class_room, "right", 47, always=True, opts=soft)
    P.door(hall, r, at=10.1, glazed=0.5)
    for v0, v1 in ((25.05 + G, 30.7), (30.7 + G, 36.5)):
        r = P.room(0, "washroom", "bath", (c + G, v0, 13.95, v1), _sets.toilets, 3, always=True)
        P.door(hall, r, at=v0 + 0.8)
    big = P.room(0, "lecture hall", "best", (13.95 + G, 25.05 + G, None, None), always=True, opts=dict(use="theatre", **soft))
    P.door(garden, big, at=17.6, w=1.6, leaves=2, glazed=0.5)
    tier = P.room(0, "tiered class room", "best", (20.0 + G, None, None, 25.05), always=True, opts=dict(use="class room", **soft))
    P.door(garden, tier, at=24.15, glazed=0.5)
    ways_in(I, b)
    theatre(I, big)
    tiered(I, tier)
    P.dress()
