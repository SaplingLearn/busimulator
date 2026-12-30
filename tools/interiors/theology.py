"""The school beside the chapel: a long house of seven floors with a library, class rooms, a hall to lecture in and a
chapel room of its own.

ESTIMATE throughout: the plan is invented, a typical one for a school of that size. The outside gives the doors,
windows, storeys and the outline. Closed doors are closed doors.

The two arcades beside it have no inside: the outside draws them as what they are, open walks under arches with
their floor and ceiling, and one walks through them as it is.
"""
from . import _sets
from ._plans import G, Plan, behind, bins, box, corridor, doors_first, filled, tame, ways_in, works


# ---- rooms that only this house has ---------------------------------------------------------------------------------

def hall_of_school(D):
    """The entrance: a desk, a long bench, cases with old books, a tall clock."""
    S = _sets
    walls = D.walls(blank=True)
    D.wall("fireplace_marble", "mid", walls, front=0.9)
    for p in ("display_case", "display_case", "clock_tall", "bench_wood", "bench_wood", "noticeboard_large", "stand_brochures", "umbrella_stand"):
        D.wall(p, "any", walls, front=0.6 if p in ("display_case", "bench_wood") else 0.1, tint="wood")
    m = D.middle(1.9, 1.0, (90, 0), 0.7)
    q = D.spot("desk_reception", *m, tint="wood", tint2="top") if m else None
    D.on(q, "monitor", 0.3, 0.05, 180), D.on(q, "books_pile", -0.5, 0)
    D.at(q, "chair_task", 0, 0.7, 180, tint="cloth")
    m = D.middle(1.6, 2.4, (0, 90), 0.2)
    D.spot("rug_border", *m, tint="rug") if m else None
    S.plant(D, 3)
    D.lamp("pendant_lantern", spacing=3.2)
    S.fittings(D, curtains="none", pictures=5)
    D.wall("exit_wall", "any", front=0, y=0.1)
    D.finish()


def cases(D):
    """A corridor on which something is shown."""
    for p in ("display_case", "display_case", "bench_wood", "bench_wood", "noticeboard_large", "noticeboard", "noticeboard", "extinguisher", "fountain", "extinguisher", "clock_wall"):
        D.wall(p, "any", D.walls(blank=True), front=1.1 if p in ("display_case", "bench_wood") else 0, tint="wood")
    _sets.plant(D, 4)
    D.pictures(8)
    D.lamp(D.look["ceiling"], spacing=3.6)
    D.switches()
    D.finish()


def lecture(D):
    """Rows of seats with writing boards before a wide board and a screen, an aisle on both sides and in the middle."""
    r = D.r
    e = max((e for e in range(len(r.ring)) if r.edge(e)[4][0] > 0.9), key=lambda e: r.edge(e)[2])      # the wall at the left
    D.wall("blackboard_sliding", "mid", e, front=0)
    D.wall("screen_projection_large", "any", e, front=0, y=0.4)
    mid = (r.rect[1] + r.rect[3]) / 2
    D.spot("lectern_media", r.rect[0] + 1.7, mid - 2.6, 90, tint="wood")
    t = D.spot("table_library_plain", r.rect[0] + 1.9, mid + 0.6, 90, tint="wood")
    D.on(t, "bottle_water", 0.4, 0), D.on(t, "papers", -0.3, 0.05, 10), D.at(t, "chair_library", 0, 0.75, 180, tint="wood")
    u, half = r.rect[0] + 4.6, (r.rect[3] - r.rect[1]) / 2
    q = D.box("chair_tablet")
    w = max(0.62, q[1] - q[0] + 0.04)
    n = int((half - 0.75 - 1.15) / w)
    while u < r.rect[2] - 1.3:
        for s in (-1, 1):
            for i in range(n):
                D.spot("chair_tablet", u, mid + s * (0.75 + w * (i + 0.5)), 270, tint="cloth")
        u += 1.12
    for p in ("piano_upright", "coat_stand", "whiteboard_mobile", "bin_waste", "extinguisher", "clock_wall", "exit_wall"):
        D.wall(p, "any", D.side("front") + D.side("right") + D.side("back"), front=0.4 if p == "piano_upright" else 0, y=0.1 if p == "exit_wall" else 0, tint="wood")
    D.I.ceil_put(r, "projector", r.rect[0] + 5.2, mid)
    D.lamp("troffer", spacing=2.9)
    D.switches()
    D.pictures(4)
    D.finish()


def book_hall(D):
    """The library: stacks in rows at the back, long tables with green lamps at the windows, a desk by the door."""
    S, r = _sets, D.r
    a = r.rect[0] + 1.6
    q = D.box("stack_double")
    L = q[1] - q[0]
    while a < r.rect[2] - 14.9:                              # rows across, two stacks long, an aisle at both ends
        for i in range(3):
            D.spot("stack_double", a, r.rect[1] + 2.0 + L * (i + 0.5), 90, tint="metal")
        a += 1.95
    for i in range(6):
        m = D.middle(2.4, 2.4, (0, 90), 0.35, near=(D.rng.uniform(r.rect[0] + 2, r.rect[2] - 2), r.rect[3] - 2.6))
        t = D.spot("table_library", *m, tint="wood") if m else None
        S.seats(D, t, "chair_library", 6, tint="wood")
        D.on(t, "lamp_banker", 0, 0), D.on(t, ("books_open", "laptop", "books_pile")[i % 3], 0.6, 0.2, 10)
    m = D.middle(2.0, 1.2, (0, 90), 0.8, near=(r.rect[2] - 3, r.rect[1] + 2.2))
    c = D.spot("desk_reception", *m, tint="wood", tint2="top") if m else None
    D.on(c, "computer_set", 0.2, 0.05, 180), D.on(c, "books_pile", -0.5, 0)
    for _ in range(4):
        D.wall("bookcase_tall", "any", D.walls(blank=True), front=0.8, tint="wood")
    for _ in range(3):
        D.wall("armchair_club", "corner", front=0.5, tint="leather")
    for p in ("globe", "magazine_rack", "copier", "stool_low", "clock_wall", "bookcase_low", "bookcase_low"):
        D.wall(p, "any", front=0.4, tint="wood")
    S.plant(D, 4)
    D.lamp("pendant_school", spacing=3.3)
    S.fittings(D, curtains="none", pictures=3)
    D.finish()


def gathering(D):
    """A long evening's room: a set table, round tables to talk at, sofas by a piano."""
    filled(D, (("table_dining_large", 3.4, 2.8, "chair_ladder", 8, ("flowers", "place_setting")), ("table_coffee", 3.4, 3.0, "sofa_3", 2, ("books_pile", "mug")), ("table_round", 2.5, 2.5, "chair_windsor", 4, ("fruit_bowl",)),
               ("table_round", 2.5, 2.5, "chair_windsor", 4, ("books_open", "mug")), ("table_coffee", 3.4, 3.0, "sofa_2", 2, ("flowers", "books_open")), ("table_round", 2.5, 2.5, "chair_windsor", 4, ("flowers",))),
           ("piano_upright", "bookcase_wide", "bookcase_wide", "cabinet_glass", "credenza", "lamp_floor", "lamp_floor", "lamp_arc", "armchair_wing", "armchair_wing", "noticeboard", "clock_tall", "plant_palm", "plant_floor"), 6)
    D.lamp("pendant_school", spacing=3.6)
    _sets.fittings(D, curtains="tied", pictures=2)
    D.finish()


def chapel_room(D):
    """A plain chapel: pews on both sides of an aisle, a table and a reading desk at the left end, a small organ."""
    r = D.r
    e = max((e for e in range(len(r.ring)) if r.edge(e)[4][1] > 0.9), key=lambda e: r.edge(e)[2])      # the wall to the corridor
    c = (r.rect[0] + r.rect[2]) / 2
    back = r.rect[3]
    D.spot("rug_plain", c, back - 2.0, 0, tint="rug")
    D.spot("altar", c, back - 1.6, 0)
    for s in (-1, 1):
        D.spot("candlestick_floor", c + s * 1.7, back - 1.5, 0), D.spot("flowers_large", c + s * 2.4, back - 0.9, 0)
        D.spot("choir_stall", c + s * 4.4, back - 1.6, 90 * -s, tint="wood")
    D.spot("desk_reading", c - 2.6, back - 3.3, 0, tint="wood"), D.spot("pulpit", c + 3.0, back - 3.4, 0, tint="wood")
    q = D.box("pew")
    w = q[1] - q[0]
    n = max(1, int((c - r.rect[0] - 0.75 - 0.8) / w))
    v = back - 5.2
    while v > r.rect[1] + 1.6:
        for s in (-1, 1):
            for i in range(n):
                D.spot("pew", c + s * (0.75 + w * (i + 0.5)), v, 180, tint="wood")
        v -= 1.0
    D.wall("organ_case", "corner", e, front=0.4, tint="wood")
    D.wall("organ_console", "any", front=1.0, tint="wood")
    for p in ("board_hymns", "candles_votive", "bookcase_low", "extinguisher"):
        D.wall(p, "any", front=0.4 if p == "candles_votive" else 0, tint="wood")
    D.lamp("pendant_lantern", spacing=3.4)
    D.pictures(2)
    _sets.fittings(D, curtains="none", pictures=0)
    D.finish()


def lounge(D):
    """Sofas, small tables, a coffee counter, shelves with games: where students sit between hours."""
    S = _sets
    w = D.wall("kitchen_run_small", "corner", D.walls(blank=True), front=0.9, tint="unit", tint2="top")
    D.on(w, "coffee_maker", 0.3, 0)
    for i in range(3):
        m = D.middle(3.0, 2.8, (0, 90, 180, 270), 0.35, near=(D.rng.uniform(*D.r.rect[0::2]), D.rng.uniform(*D.r.rect[1::2])))
        if m:
            g = D.spot("rug_large", *m, tint="rug")
            D.at(g, "sofa_3" if i % 2 else "sofa_2", 0, -0.95, 180, tint="cloth"), D.at(g, "table_coffee", 0, 0, 0, tint="wood")
            for x in (-0.6, 0.6):
                D.at(g, "armchair_club", x, 1.05, 0, tint="leather")
    S._tables(D, 4, "table_cafe", "chair_bentwood", 3)
    for p in ("bookcase_low", "vending_drinks", "noticeboard_large", "bin_recycling", "piano_upright", "coat_hooks"):
        D.wall(p, "any", front=0.6 if p in ("vending_drinks", "piano_upright") else 0, tint="wood")
    S.plant(D, 5)
    D.pictures(5)
    D.lamp("pendant_drum", spacing=3.2)
    S.fittings(D, curtains="tied", pictures=0)
    D.finish()


# ---- the plan ------------------------------------------------------------------------------------------------------------

def school(I, b):
    """One corridor runs through all three blocks; stairs at both ends, lifts by the east stair. Rooms are two or three
    windows wide. Most of the three lower floors stand open, above them a few rooms on every floor."""
    P = Plan(I, b, "T8b", "O1", "O", ceiling="pendant_school", curtains="slats")
    main = b.doors[0]
    ys = [y for y in b.storeys if y < b.storeys[-1] - 1]
    P.floors((main.y, 3.95), *((y, 2.95) for y in ys[1:]))
    doors_first(I, b)
    I.even_windows()
    S, n = _sets, len(ys)
    f, z = 7.0, 9.2                                         # the corridor
    F, B = f - G, z + G
    w0, w1, e0, e1 = 26.3, 28.7, 73.75, 76.15               # the bays of the two stairs
    H = [P.room(k, "corridor", "hall", (None if k else 5.12, f, 82.5 if k else 77.3, 13.6), cases if k in (0, 1, 2) else corridor, always=True, like=None if k in (0, 1) else "corridor",
                cut=[(None, z, w0, None), (w1, z, e0, None), (e1, z, None, None)], **({} if k in (0, 1, 2) else dict(plants=4, board=True))) for k in range(n)]
    P.stairs(H, (w0 + 0.1, z + 0.25, w1 - 0.1, 13.58)), P.stairs(H, (e0 + 0.1, z + 0.25, e1 - 0.1, 13.58), turn="right")
    for name, u in (("A", 70.15), ("B", 71.92)):
        I.lift((u, B, u + 1.65, B + 1.7), [(k, h, "back") for k, h in enumerate(H)], name=name)

    def side(k, front, *rooms):
        """Rooms in a row: (to, label, finish, what, *args) with `to` the far end; what None: only a shut door."""
        u, stop = rooms[0]
        for to, label, *rest in rooms[1:]:
            q = (0.4, 0.4, 86.0, F) if front else (0.4, B, 86.0, 22.6)
            end = P.clear(k, q, 0, to) if to else None
            if label is None:
                P.shut(H[k], "front" if front else "back", ((u or 1.0) + (end or stop)) / 2)
            else:
                fin, what, *a = rest
                kw = a.pop() if a and isinstance(a[-1], dict) else {}
                at, wide_ = kw.pop("at", None), kw.pop("wide", False)
                r = P.room(k, label, fin, (u, None, end, F) if front else (u, B, end, kw.pop("deep", None)), what, *a, **kw)
                P.door(H[k], r, at=at, glazed=0.6 if fin != "bath" else 0.0, **(dict(w=1.5, leaves=2) if wide_ else {}))
                made[k, label] = r
            u = end + G if end else None

    made = {}
    # the ground floor
    P.mood("hall", "S7", 1)
    mh = P.room(0, "main hall", "hall", (77.3 + G, main.v + 0.16, 82.55, 9.2), hall_of_school, always=True)
    wh = P.room(0, "west hall", "hall", (None, None, 5.0, 14.4), S.reception, always=True)
    P.mood()
    P.gap(mh, H[0], w=1.9), P.gap(wh, H[0], w=1.9)
    P.mood("g", "S6", 2)
    side(0, True, (5.12, 77.3), (16.0, "office", "room", S.office, 4), (26.0, "seminar room", "best", S.seminar), (31.0, None), (37.0, None), (48.5, "reading room", "best", S.library), (61.0, "students' lounge", "best", lounge, dict(wide=True)), (66.0, "cloak room", "hall", S.hall, dict(letters=True, seat=True)), (77.3, "coffee room", "kitchen", S.shared_kitchen, dict(seats_=12, runs=1)))
    P.mood()
    side(0, False, (5.12, 26.0), (w0 - G, "lecture hall", "best", lecture, dict(wide=True)))
    side(0, False, (w1 + G, 69.4), (34.0, "store", "cellar", S.store, dict(deep=15.0)), (40.0, None), (50.0, "archive", "cellar", S.store), (55.0, "boiler room", "cellar", works), (62.0, "washroom", "bath", S.toilets, 4), (70.0, "washroom", "bath", S.toilets, 4))
    com = P.room(0, "gathering room", "best", (e1 + G, B, None, None), gathering)
    P.door(mh, com, w=1.5, leaves=2, glazed=0.6)
    st = P.room(0, "store", "cellar", (None, 14.4 + G, 5.0, None), S.store)
    P.door(wh, st)
    # the library over the lecture hall
    P.mood("books", "O2", 3)
    side(1, True, (None, 77), (9.6, "reading room", "best", S.library), (16.0, "study room", "room", S.seminar), (23.0, "office", "room", S.office, 3))
    side(1, False, (None, 26), (w0 - G, "library", "best", book_hall, dict(wide=True)))
    P.mood("teach", "O1", 1)
    side(1, True, (P.clear(1, (0.4, 0.4, 86, F), 0, 23.0) + G, 77), (29.4, None), (38.3, "class room", "best", S.classroom, dict(wide=True)), (47.1, "seminar room", "room", S.seminar), (53.5, None), (59.5, "office", "room", S.office, 2), (65.4, "office", "room", S.office, 2), (71.2, None), (77.1, "copy room", "room", S.copy_corner), (82.5, "meeting room", "best", S.seminar))
    side(1, False, (w1 + G, 69), (40.0, "class room", "best", S.classroom, dict(wide=True)), (49.2, "class room", "best", S.classroom), (58.4, "music room", "best", S.music), (64.7, "washroom", "bath", S.toilets, 4), (70.0, "washroom", "bath", S.toilets, 3))
    # the chapel room
    P.mood("quiet", "S7", 4)
    side(2, False, (None, 26), (17.8, "chapel room", "best", chapel_room, dict(wide=True)), (w0 - G, "side room", "room", S.store))
    side(2, True, (None, 77), (6.3, "quiet room", "best", S.study), (12.8, "office", "room", S.office, 2), (19.8, None), (26.4, None), (35.3, "class room", "best", S.classroom), (44.1, "class room", "best", S.classroom), (53.5, "common room", "best", S.common), (59.5, None), (65.4, None), (71.2, "office", "room", S.office, 2), (77.1, None), (82.5, "study room", "room", S.study))
    side(2, False, (w1 + G, 69), (36.7, "seminar room", "room", S.seminar), (46.0, "class room", "best", S.classroom), (52.3, None), (58.4, None), (64.7, "washroom", "bath", S.toilets, 4), (70.0, "washroom", "bath", S.toilets, 3))
    # above: a few rooms on every floor
    for k in range(3, n):
        P.mood(f"up{k}", ("O4", "S3", "O5", "S11")[k % 4], k)
        a = k % 2
        side(k, True, (None, 77), (9.6, "common room" if a else "seminar room", "best", S.common if a else S.seminar), (16.0, None), (23.0, None), (29.4, "office", "room", S.office, 2), (35.3, None), (44.1, "class room" if a else "reading room", "best", S.classroom if a else S.library),
             (50.3, None), (56.5, None), (62.5, "office", "room", S.office, 3), (68.4, None), (77.1, "study" if a else "seminar room", "room", S.study if a else S.seminar), (82.5, None))
        side(k, False, (None, 26), (11.8, "class room", "best", S.classroom) if a else (11.8, None), (w0 - G, None) if a else (w0 - G, "class room", "best", S.classroom))
        side(k, False, (w1 + G, 69), (36.7, None), (46.0, "seminar room" if a else "class room", "best", S.seminar if a else S.classroom), (52.3, None), (58.4, None), (64.7, "washroom", "bath", S.toilets, 4, dict()), (70.0, "washroom", "bath", S.toilets, 3))
    P.mood()
    for k in range(1, n):
        P.mood(f"east{k}", ("S5", "O3", "S9")[k % 3], k)
        r = P.room(k, ("director's room", "faculty room", "study room")[k % 3] if k < 4 else "study room", "best", (e1 + G, B, None, None), (S.study, S.common, S.library)[k % 3])
        P.door(H[k], r, at=79.0, glazed=0.6)
        P.mood()
    ways_in(I, b)
    P.dress()


DRAW = {"way/1007090933": school}
BUILDINGS = set(DRAW)


def build(I, b):
    DRAW[b.ref](I, b)
