"""635 Commonwealth Avenue, the college of health and rehabilitation sciences: the lobby and class rooms of the first floor, two floors over it.

READ: a lobby and class rooms done anew in 2023; class rooms 101, 102, 104 (and 103) on the first floor; on the second a class room for 32, a
computer room for 24, a study center with ten computers, four quiet rooms for groups, full of daylight, a lounge, a conference room for 14
to 18; on the third a class room with 33 tablet chairs, a carpet and a chalkboard 4.9 m wide, and the undergraduates' lounge. Where they lie, the seats
of the first floor's rooms, furniture and colours are ESTIMATE: refs/survey/sargent-inside.md. What is not shown, and every floor above, is a shut door.

Plan: u along the avenue, v into the block. The door is at u 27, the corridor behind the lobby runs along v 11, the stair is at the high end of u.
"""
from . import _sets
from ._materials import M
from ._plans import Plan, doors_first, ways_in
from .communication import class_room, lounge, way
from .kenmore_class import class_room as tablet_room

REF = "way/29579939"
BUILDINGS = {REF}

MATERIALS = {
    "sar_floor": M("#C9C4B8", "terrazzo", 1.2, 0.03, 0.35), "sar_wall": M("#F0EDE5", "plaster"), "sar_carpet": M("#56646B", "carpet"), "sar_wood": M("#C49A6A", "wood", gloss=0.2),
    "sar_slat": M("#A87C4F", "wood", gloss=0.2), "sar_teal": M("#3C7F80"), "sar_edge": M("#34393C"), "sar_dado": M("#A5BDB8", gloss=0.15), "sar_mat": M("#40657A", "fabric"), "sar_steel": M("#8C9296", "metal", gloss=0.4),
    "sar_glow": M((255, 244, 224), glow=0.9, glow_on="always"),
}
OAK, TEAL, GOLD = "#C49A6A", "#3C7F80", "#C9973F"
Y = 0.0, 4.1, 7.5
H = 3.6, 3.05, 3.05
C0, C1 = 10.15, 12.6
F, B_ = C0 - 0.15, C1 + 0.15


def lobby(I, D):
    """Wood slats behind a long bench, a round desk, groups of soft chairs, boards about the body at work."""
    r = D.r
    u0, v0, u1, v1 = r.rect
    m, y = I.mesh(r), r.y
    for k in range(int((v1 - v0 - 0.6) / 0.2)):             # the slatted wall, lit from behind its head
        v = v0 + 0.3 + 0.2 * k
        m.box("sar_slat", u0, y, v, u0 + 0.05, y + 2.75, v + 0.12, "-x-y")
    m.box("sar_glow", u0, y + 2.76, v0 + 0.3, u0 + 0.04, y + 2.8, v1 - 0.3, "-x")
    m.box("sar_wood", u0 + 0.05, y + 0.38, v0 + 1.2, u0 + 0.55, y + 0.45, v1 - 1.0), m.box("sar_edge", u0 + 0.05, y, v0 + 1.3, u0 + 0.45, y + 0.38, v1 - 1.1, "-y-x")
    I.solid(r, (u0, v0 + 1.2, u0 + 0.55, v1 - 1.0), 0, 0.45)
    D._block([(u0, v0 + 1.2), (u0 + 0.55, v0 + 1.2), (u0 + 0.55, v1 - 1.0), (u0, v1 - 1.0)], y, y + 0.45)
    for k in range(4):
        D.spot("backpack", u0 + 0.3, v0 + 2.0 + 1.6 * k, 90, y=0.45, tint=(TEAL, GOLD, "#7A3B34", "#33475B")[k]) if k % 2 else None
    for j, (u, v) in enumerate(((u0 + 3.0, v0 + 5.6), (u1 - 2.8, v0 + 5.6))):
        t = D.spot("table_coffee", u, v, 0, tint=OAK)
        for s in (-1, 1):
            D.at(t, "sofa_2", 0, s * 1.0, 0 if s < 0 else 180, tint=(TEAL, GOLD)[(j + (s > 0)) % 2])
        D.on(t, "books_pile", 0.25, 0) if t else None
    for d in D.doors:
        if d[3].kind == "entry":
            D.wall("exit_wall", (d[1] + d[2]) / 2, d[0], front=0, y=0.3)
    for p in ("desk_concierge", "tv_wall", "noticeboard_large", "map_wall", "stand_brochures", "bin_recycling", "extinguisher"):
        D.wall(p, "any", D.walls(blank=True), front=0.8 if p == "desk_concierge" else 0.1 if p in ("stand_brochures", "bin_recycling") else 0, tint=OAK)
    _sets.plant(D, 4)
    D.lamp("pendant_drum", spacing=3.0)
    _sets.fittings(D, curtains="none", pictures=1, radiators=False)
    D.finish()


def movement(D):
    """Where one learns to help somebody move: treatment tables in two rows, mats, bars to walk between, a skeleton, wall bars."""
    r, I = D.r, D.I
    u0, v0, u1, v1 = r.rect
    m, y = I.mesh(r), r.y
    n = int((u1 - u0 - 5.2) / 2.3)
    for i in range(n):
        for v in (v0 + 2.4, v0 + 5.4):
            t = D.spot("table_exam", u0 + 1.5 + 2.3 * i, v, 90)
            D.at(t, "stool_low", 0.2, 0.75, tint=TEAL) if t else None
    a, c, w = u1 - 3.0, v0 + 1.6, 0.56                       # two parallel bars on posts, a strip of mat between them
    for s in (-1, 1):
        x = a + s * w / 2
        m.rod("sar_wood", (x, y + 0.88, c), (x, y + 0.88, c + 3.6), 0.025, 7, True)
        for k in range(3):
            m.rod("sar_steel", (x, y, c + 0.3 + 1.5 * k), (x, y + 0.87, c + 0.3 + 1.5 * k), 0.02, 5)
        I.solid(r, (x - 0.04, c, x + 0.04, c + 3.6), 0, 0.9)
        D._block([(x - 0.04, c), (x + 0.04, c), (x + 0.04, c + 3.6), (x - 0.04, c + 3.6)], y, y + 0.9)
    m.box("sar_mat", a - 0.24, y + 0.004, c, a + 0.24, y + 0.014, c + 3.6, "-y")
    for p in ("skeleton_model", "mats_stack", "rack_dumbbells", "whiteboard_large", "poster", "poster_2", "poster_3", "barre", "mirror_full", "mirror_full", "clock_wall", "shelf_stock", "extinguisher"):
        D.wall(p, "any", D.walls(blank=True), front=0.5 if p in ("mats_stack", "rack_dumbbells", "skeleton_model", "shelf_stock") else 0, tint=TEAL if p == "mats_stack" else "wood")
    D.lamp("troffer", spacing=2.9)
    _sets.fittings(D, curtains="roller", pictures=0)
    D.finish()


def study_center(D):
    """Ten computers in two rows, tables between shelves, soft chairs by the quiet rooms' glass doors."""
    u0, v0, u1, v1 = D.r.rect
    for j in range(2):
        for i in range(5):
            d = D.spot("desk_office", u0 + 1.5 + 1.6 * i, v0 + 3.2 + 2.1 * j, 0, tint=OAK)
            D.on(d, "computer_set"), D.at(d, "chair_task", 0, 0.8, 180, tint="cloth")
    for i in range(3):
        for j in range(2):
            t = D.spot("table_library_plain", u0 + 3.0 + 5.6 * i, v0 + 9.0 + 2.9 * j, 0, tint=OAK)
            if t and not (i == 1 and j == 1):
                _sets.seats(D, t, "chair_stack", 4, tint=(TEAL, GOLD)[(i + j) % 2], ends=False)
                D.on(t, ("books_open", "laptop", "papers")[(i + j) % 3], -0.6, 0.2), D.on(t, ("laptop", "books_pile")[j], 0.6, -0.2, 180)
    for i in range(2):
        D.spot("bookcase_low", u1 - 4.2 + 1.5 * i, v0 + 3.0, 0, tint=OAK)
        D.spot("chair_lounge", u1 - 4.2 + 1.6 * i, v0 + 5.6, 180, tint=TEAL, tint2=OAK)
    for p in ("copier", "skeleton_model", "bookcase_wide", "bookcase_wide", "bookcase_wide", "bookcase_tall", "bookcase_tall", "noticeboard_large", "desk_teacher", "clock_wall", "poster", "poster_3", "extinguisher"):
        D.wall(p, "any", D.walls(blank=True), front=0.6 if p not in ("noticeboard_large", "clock_wall", "poster", "poster_3", "extinguisher") else 0, tint="wood")
    _sets.plant(D, 4)
    D.lamp("troffer_square", spacing=2.9)
    _sets.fittings(D, curtains="none", pictures=1)
    D.finish()


def computers(D, n):
    """Rows of tables with a computer at every place, looking to the board at the front wall."""
    u0, v0, u1, v1 = D.r.rect
    D.wall("whiteboard_large", "mid", D.side("front"), front=0), D.spot("lectern_media", u0 + 1.2, v0 + 1.0, 0, tint=OAK)
    left, per = n, int((u1 - u0 - 2.6) / 1.5)
    j = 0
    while left > 0 and v0 + 2.9 + 1.55 * j < v1 - 1.2:
        for i in range(min(per, left)):
            d = D.spot("table_class", u0 + 1.4 + (u1 - u0 - 2.6) * (i + 0.5) / per, v0 + 2.9 + 1.55 * j, 180, tint=OAK)
            if d:
                D.on(d, "computer_set", 0, 0, 180, top=0.74), D.at(d, "chair_task", 0, -0.72, 0, tint="cloth")
                left -= 1
        j += 1
    for p in ("printer", "noticeboard", "clock_wall", "bin_waste", "coat_hooks"):
        D.wall(p, "any", front=0, tint="wood") if p != "printer" else None
    D.lamp("troffer", spacing=2.9)
    _sets.fittings(D, curtains="roller", pictures=1)
    D.finish()


def quiet(D):
    """A table for four, a screen, a board."""
    u0, v0, u1, v1 = D.r.rect
    t = D.spot("table_class", (u0 + u1) / 2, (v0 + v1) / 2 + 0.2, 90, tint=OAK) or D.spot("table_round", (u0 + u1) / 2, (v0 + v1) / 2, tint=OAK)
    _sets.seats(D, t, "chair_sled", 4, tint=TEAL) if t else None
    D.on(t, "laptop", 0.3, 0.0, top=0.74) if t else None
    D.wall("whiteboard", "mid", D.side("left"), front=0), D.wall("tv_wall_small", "mid", D.side("right"), front=0)
    D.lamp("troffer_square", n=1)
    _sets.fittings(D, curtains="slats", pictures=0)
    D.finish()


def stairs(D):
    for p in ("noticeboard_large", "bench_wood", "poster", "fountain", "extinguisher", "poster_2"):
        D.wall(p, "any", D.walls(blank=True), front=0.6 if p in ("bench_wood", "fountain") else 0, tint=OAK)
    _sets.plant(D, 1)
    D.lamp("troffer_square", spacing=2.9)
    _sets.fittings(D, curtains="none", pictures=1)
    D.finish()


def build(I, b):
    P = Plan(I, b, "T4", "U1", "O", ceiling="troffer", curtains="roller", cloth=TEAL, wood=OAK)
    P.fin.accent = "#6E9A96"
    P.floors(*zip(Y, H))
    doors_first(I, b)
    hard = dict(floor_mat="sar_floor", wall_mat="sar_wall", dado=None)
    soft = dict(floor_mat="sar_carpet", wall_mat="sar_wall", dado=None)
    oak = dict(leaf="door_oak", frame="sar_edge", style="vision")
    tile = dict(opts=dict(floor_mat="tile_grey"), style=dict(style="flush"))
    cor = [P.room(k, "corridor", "hall", (None, C0, None, C1), way, (("skeleton_model",) if k == 1 else ()), always=True, opts={**hard, "dado": ("sar_dado", 1.1)}) for k in range(3)]
    hot = [P.room(k, "stair hall", "hall", (35.3, None, None, F), stairs, always=True, opts=dict(use="lobby", **hard)) for k in range(3)]
    P.stairs(hot, (40.75, 2.6, 43.85, 7.95), up="front", kind="dogleg", turn="left", mat="sar_floor", rail="steel", under="open")
    for k in range(3):
        P.gap(hot[k], cor[k], at=37.6, w=3.6, h=2.6)
    I.lift((29.75, B_, 31.65, B_ + 1.9), [(k, c, "back") for k, c in enumerate(cor)], name="A")

    def row(k, rooms):
        for q, label, fin, what, args, at, *more in rooms:
            o = dict(more[0]) if more else {}
            style = {**oak, **o.pop("style", {})}
            r = P.room(k, label, fin, q, what, *args, always=True, opts={**soft, **o.pop("opts", {})}, **o)
            P.door(cor[k], r, at=at, **{"w": 0.95, **style})
            yield r

    double = dict(w=1.7, leaves=2, style="glass")
    # ---- first floor
    lob = P.room(0, "lobby", "hall", (18.5, 1.02, 35.15, F), None, always=True, opts=dict(walls={"right": "sar_teal"}, **hard))
    P.gap(lob, cor[0], at=27.5, w=6.0, h=2.8)
    list(row(0, [
        ((None, None, 8.9, F), "class room", "best", class_room, ("left", 40), 7.9), ((9.05, None, 13.6, F), "washroom", "bath", _sets.toilets, (4,), 12.5, tile), ((13.75, None, 18.35, F), "washroom", "bath", _sets.toilets, (4,), 14.8, tile),
        ((None, B_, 14.9, 21.5), "class room", "best", class_room, ("left", 80), 13.9), ((15.05, B_, 29.6, 21.5), "exercise room", "best", movement, (), 22.3, dict(style=double, opts=dict(floor_mat="vinyl_grey"))),
        ((31.8, B_, None, 21.5), "class room", "best", class_room, ("right", 60), 32.9)]))
    # ---- second floor
    got = list(row(1, [
        ((None, None, 8.95, F), "class room", "best", class_room, ("left", 32), 7.9), ((9.1, None, 17.7, F), "meeting room", "room", _sets.seminar, (), 13.4),
        ((17.85, None, 35.15, F), "students' lounge", "best", lounge, (9,), 26.5, dict(style=double)),
        ((10.35, B_, 29.45, 27.05), "study room", "best", study_center, (), 20.0, dict(style=double)),
        ((31.8, B_, None, 21.6), "computer room", "best", computers, (24,), 33.0), ((None, B_, 10.2, 21.6), "office", "room", _sets.office, (4,), 5.3)]))
    for a, c in ((10.35, 14.97), (15.12, 19.7), (19.85, 24.45), (24.6, 29.45)):
        q = P.room(1, "quiet room", "room", (a, 27.2, c, None), quiet, always=True, opts=soft)
        P.door(got[3], q, at=a + 0.9, leaf="door_oak", frame="sar_edge", style="glass")
    # ---- third floor
    list(row(2, [
        ((None, None, 8.95, F), "class room", "best", tablet_room, ("left", 33, 0, "chair_tablet", "blackboard"), 7.9), ((9.1, None, 17.7, F), "class room", "best", class_room, ("left", 30), 16.7),
        ((17.85, None, 35.15, F), "students' lounge", "best", lounge, (9,), 26.5, dict(style=double)),
        ((15.05, B_, 29.45, 21.6), "class room", "best", class_room, ("left", 48), 28.4), ((31.8, B_, None, 21.6), "meeting room", "room", _sets.seminar, (), 35.0),
        ((None, B_, 7.4, 21.6), "washroom", "bath", _sets.toilets, (4,), 6.3, tile), ((7.55, B_, 14.9, 21.6), "washroom", "bath", _sets.toilets, (4,), 8.6, tile)]))
    ways_in(I, b)
    from ._dress import Dress
    lobby(I, Dress(I, lob, b.rng("lobby"), P.fin.look))
    P.dress()
