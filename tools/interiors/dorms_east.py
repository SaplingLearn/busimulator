"""The ground floors of the large halls of residence east of the chapel square, as rooms to walk into.

What is really where, from which published plan or picture, and what is only an ESTIMATE: refs/survey/dorms-inside.md. The
outside's own outlines, doors and windows (facades.json) come first. Students' own rooms are seen through their windows and stay
shut; so do the lifts and the stairs up. No names: a hall is told by its plan, its floor and its colours.

    way/29557600     the wedge on Beacon Street, renovated in 2018: gates, open lounges along the street, mail, games, study rooms in
                     the round point, a laundry; the students' rooms of the annex
"""
import math

from . import _dorm_rooms as d, _plans
from ._dorms_kit import parts  # noqa: F401  (these halls' own furniture)
from ._dorm_rooms import ends
from ._food_kit import House, WASH, fin, lamps, line, run, table, washroom  # noqa: F401

HERE = {}


def four(u0, v0, u1, v1):
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def draws(ref):
    def f(fn):
        HERE[ref] = fn
        return fn
    return f


def true_panes(b, top=3.6):
    """The outside records the plain windows of a wall also where a shop window or a door was put before them: those go."""
    def hidden(w):
        f = math.radians(w.facing)
        for o in (*b.windows, *b.doors):
            if o is w or o.w <= w.w or abs((o.facing - w.facing + 180) % 360 - 180) > 8:
                continue
            du, dv = w.u - o.u, w.v - o.v
            if abs(du * math.cos(f) + dv * math.sin(f)) < (o.w + w.w) / 2 - 0.1 and abs(-du * math.sin(f) + dv * math.cos(f)) < 0.6 and (hasattr(o, "h") or o.y0 < w.y1 - 0.5 and o.y1 > w.y0 + 0.5):
                return True
        return False
    b.windows[:] = [w for w in b.windows if w.y0 > top or not hidden(w)]


STAY = dict(state="shut", leaf="door_wood", style="flush")        # a door that nobody opens: somebody lives behind it, or works there
ROOM = fin("row_boards_pale", "#EEEAE0/plaster", "ceiling_white", "trim_white", h=2.6)
BACK = fin("vinyl_grey", "#E4E4E0/plaster", "ceiling_grid", "trim_grey", h=2.7)


# ---- the wedge on Beacon Street -----------------------------------------------------------------------------------------

@draws("way/29557600")
def wedge(I, b):
    P = House(I, b, "T7", "U4", "S")
    P.floors((0.02, 2.95))
    true_panes(b)
    grey, pale, ink = "#EDEBE5/plaster", "#D8DDDC/plaster", "#2B3A4E/plaster"
    open_ = fin("qu_tiles", grey, "ceiling_white", "trim_dark", walls={"back": pale})
    soft = fin("flats_carpet_tile", grey, "ceiling_grid", "trim_dark", walls={"left": ink})
    # the way in, its gates and the open lounges along the street
    lobby = P.room(0, "lobby", "hall", (37.8, None, 58.4, 7.9), wedge_lobby, opts=open_)
    west = P.room(0, "lounge", "room", (23.92, None, 37.68, 7.9), wedge_lounge, opts=fin("fw_pale_boards", grey, "ceiling_white", "trim_dark", walls={"back": "#5E7F78/plaster"}))
    games = P.room(0, "games room", "room", (13.56, None, 23.8, 5.3), d.game_room, ((16.4, 2.7, 90), (19.4, 2.7, 90)), None, (22.0, 3.4, 90), opts=fin("flats_carpet_tile", "#3B4A57/plaster", "ceiling_grid", "trim_dark", walls={"left": "#C98A3A/plaster"}))
    link = P.room(0, "passage", "hall", (10.4, 5.42, 23.8, 7.9), d.passage, "troffer", 3.0, (("bench_pad", 17.0, 7.6, 0),), opts=open_)
    way = P.room(0, "passage", "hall", (58.52, 5.42, 68.8, 7.9), d.passage, opts=open_)
    east = P.room(0, "lounge", "room", (68.92, None, 79.1, 7.9), wedge_lounge_east, opts=fin("fw_pale_boards", grey, "ceiling_white", "trim_dark"))
    end = P.room(0, "passage", "hall", None, wedge_end, opts=open_, poly=[(79.22, 5.42), (96.38, 5.42), (96.38, 7.9), (94.78, 7.9), (79.22, 7.9)])
    P.gap(lobby, west, at=6.7, w=2.0, h=2.5), P.gap(west, link, at=6.7, w=2.0, h=2.5), P.gap(lobby, way, at=6.7, w=2.0, h=2.5)
    P.gap(way, east, at=6.7, w=2.0, h=2.5), P.gap(east, end, at=6.7, w=2.0, h=2.5)
    glass = dict(leaf="door_glass", style="glass", glazed=1.0)
    P.door(games, link, at=21.4, w=0.95, **glass)
    I.entry(lobby, b.doors[0], glazed=1.0, style="glass")
    # study rooms along the street, the great one in the round point
    long = P.room(0, "study room", "room", (58.52, None, 68.8, 5.3), wedge_study, opts=soft)
    s1 = P.room(0, "study room", "room", (79.22, None, 82.6, 5.3), d.quiet, opts=soft)
    s2 = P.room(0, "study room", "room", (82.72, None, 86.0, 5.3), d.quiet, opts=soft)
    st = P.room(0, "east stairs", "hall", (86.12, None, 89.5, 5.3), d.stair_hall, opts=BACK)
    s3 = P.room(0, "study room", "room", (89.62, None, 96.38, 5.3), d.quiet, True, opts=soft)
    point = P.room(0, "study room", "room", None, wedge_point, poly=[(96.5, 0), (110, 0), (110, 14), (94.9, 14), (94.9, 8.02), (96.5, 8.02)], opts=fin("fw_pale_boards", grey, "ceiling_white", "trim_dark"))
    P.door(long, way, at=67.4, w=0.95, **glass), P.door(s1, end, at=81.9, w=0.9, **glass), P.door(s2, end, at=83.4, w=0.9, **glass)
    P.door(st, end, at=88.7, w=0.9, state="shut", leaf="door_steel", style="vision"), P.door(s3, end, at=91.0, w=0.9, **glass)
    P.door(point, end, at=6.7, w=1.7, leaves=2, **glass)
    # between the two corridors: kitchen, a small study room, washrooms, the lifts that face each other, the mail
    back = P.room(0, "passage", "hall", (24.4, 13.12, 65.4, 16.45), wedge_back, opts=open_)
    k = P.room(0, "shared kitchen", "kitchen", (29.7, 8.02, 36.2, 13.0), d_kitchen, opts=fin("east_tile_slate", grey, "ceiling_white", "trim_dark", walls={"left": "#C98A3A/plaster"}))
    q = P.room(0, "study room", "room", (36.32, 8.02, 41.0, 13.0), d.quiet, opts=soft)
    w1 = P.room(0, "washroom", "bath", (41.12, 8.02, 45.0, 13.0), d.washroom, opts=dict(WASH, h=2.7))
    lift = P.room(0, "lift lobby", "hall", (49.4, 8.02, 54.8, 13.0), wedge_lifts, opts=fin("qu_tiles", ink, "ceiling_white", "trim_dark"))
    mail = P.room(0, "mail room", "room", (57.6, 8.02, 65.4, 13.0), wedge_mail, opts=fin("qu_tiles", grey, "ceiling_grid", "trim_dark", walls={"right": "#C98A3A/plaster"}))
    nook = P.room(0, "lounge", "room", (65.52, 8.02, 71.7, None), wedge_nook, opts=fin("fw_pale_boards", grey, "ceiling_white", "trim_dark", walls={"right": "#5E7F78/plaster"}))
    P.gap(west, k, at=34.4, w=1.6), P.gap(k, back, at=31.4, w=1.4), P.door(q, west, at=37.0, w=0.88, **glass), P.door(w1, lobby, at=44.0, leaf="door_wood", style="flush")
    P.gap(lobby, lift, at=52.1, w=3.2, h=2.6), P.gap(lift, back, at=52.1, w=3.2, h=2.6)
    P.gap(mail, way, at=60.6, w=1.8), P.gap(nook, way, at=67.2, w=1.8), P.gap(back, nook, at=14.0, w=1.1)
    # behind the back corridor: bicycles on both sides of the way out to the river side
    bikes, exit_, bikes2 = (P.room(0, *a, opts=BACK) for a in (("bicycle room", "cellar", (44.9, 16.57, 50.7, None), d.bicycles, (("front", 46.6), ("back", 48.4)), 3),
                                                               ("way out", "hall", (50.82, 16.57, 53.8, None), d.passage, "flush_dome", 3.0, (), 0), ("bicycle room", "cellar", (53.92, 16.57, None, None), d.bicycles, (("back", 57.4),), 2)))
    P.gap(back, exit_, at=52.3, w=1.8), P.door(exit_, bikes, at=18.6, w=1.1, leaf="door_steel", style="vision"), P.door(exit_, bikes2, at=18.6, w=1.1, leaf="door_steel", style="vision")
    # the west wing: laundry, a room to meet in, the staff's
    wash = P.room(0, "laundry", "cellar", (18.4, 14.32, 24.28, 27.4), wedge_laundry, opts=fin("wd_vinyl", grey, "ceiling_grid", "trim_dark", walls={"right": "#5E7F78/plaster"}))
    plant = P.room(0, "service", "cellar", (18.4, 8.02, 24.28, 14.2), d.service, opts=BACK)
    shop = P.room(0, "workshop", "cellar", (18.4, 27.52, 27.08, None), d.service, opts=BACK)
    meet = P.room(0, "meeting room", "room", (27.2, 16.57, 33.0, 28.1), wedge_meeting, opts=soft)
    men = P.room(0, "office", "room", (27.32, 28.22, 33.0, None), d.work_room, opts=soft)
    P.gap(back, meet, at=30.0, w=1.8), P.door(meet, men, at=31.4, **STAY), P.door(wash, back, at=15.4, w=0.95, leaf="door_wood", style="vision")
    P.door(plant, wash, at=20.4, **STAY), P.door(wash, shop, at=22.6, **STAY)
    # the offices along the river side, and the second door between them
    side = P.room(0, "north entrance", "hall", (85.5, 8.02, 90.5, None), d.passage, "downlight", 2.0, (), 1, opts=open_)
    I.entry(side, b.doors[1], glazed=1.0, style="glass"), P.gap(side, end, at=88.0, w=2.2, h=2.5)
    last = None
    for u0, u1, n in ((71.82, 77.9, 2), (78.02, 81.3, 1), (81.42, 85.38, 1), (90.62, 94.78, 1)):
        last = P.room(0, "office", "room", (u0, 8.02, u1, None), d.work_room, "#B98C5C", n, opts=fin("flats_carpet_tile", grey, "ceiling_grid", "trim_dark"))
        P.door(last, east if u1 < 78 else end, at=(u0 + u1) / 2 + (0.0 if n == 2 else 0.6), w=0.88, leaf="door_wood", style="vision")
    # the annex: a hall, a corridor with the students' own rooms on it
    hall = P.room(0, "annex", "hall", (10.4, 8.02, 18.28, 10.3), d.passage, "flush_dome", 2.6, (), 1, opts=BACK)
    cor = P.room(0, "annex corridor", "hall", (8.72, 5.42, 10.28, 27.2), annex_corridor, opts=BACK)
    P.gap(link, cor, at=6.7, w=1.4), P.gap(link, hall, at=12.2, w=1.8)
    P.door(cor, hall, at=9.2, w=1.1, leaf="door_wood", style="vision")
    a = P.room(0, "office", "room", (6.72, None, 9.98, 5.3), d.work_room, opts=ROOM)
    c = P.room(0, "west stairs", "hall", (10.1, None, 13.44, 5.3), d.stair_hall, opts=BACK)
    P.door(a, cor, at=9.4, w=0.8, **STAY), P.door(c, link, at=12.8, **STAY)
    rooms = [(None, None, 3.1, 5.3), (3.22, None, 6.6, 5.3)] + [(None, v0 + 0.12, 8.6, v1) for v0, v1 in ((5.3, 9.5), (9.5, 12.8), (12.8, 16.0), (16.0, 19.3), (19.3, 22.6), (22.6, 25.8), (25.8, 29.1))]
    r = [P.room(0, "student's room", "room", q_, d.students_room, 2 if i % 3 else 1, opts=ROOM) for i, q_ in enumerate(rooms)]
    P.door(r[1], a, at=4.75, **STAY), P.door(r[0], r[1], at=4.75, **STAY)
    for q_ in r[2:]:
        v0, v1 = q_.rect[1], q_.rect[3]
        P.door(q_, cor, at=min(26.6, (v0 + v1) / 2), w=0.84, **STAY)
    n = [P.room(0, "student's room", "room", q_, d.students_room, 1, opts=ROOM) for q_ in ((None, 29.22, 6.9, 32.3), (None, 32.42, 6.9, 35.4), (None, 35.52, 3.4, None), (3.52, 35.52, 6.9, None), (7.02, 35.52, 10.6, None))]
    tail = P.room(0, "annex stairs", "hall", (8.72, 27.32, 13.5, 35.4), d.stair_hall, opts=BACK)
    foot = P.room(0, "annex way out", "hall", (10.72, 35.52, 13.5, None), d.stair_hall, opts=BACK)
    P.door(tail, cor, at=9.5, w=0.9, **STAY), P.door(tail, foot, at=12.2, **STAY)
    P.door(n[0], r[-1], at=4.4, **STAY), P.door(n[1], n[0], at=4.4, **STAY), P.door(n[2], n[1], at=1.8, **STAY), P.door(n[3], n[1], at=5.2, **STAY), P.door(n[4], tail, at=9.6, **STAY)
    P.dress()


def wedge_lobby(D):
    """The desk by the wall to the lounge, gates across the way to the lifts, seats at the wide windows."""
    d.desk(D, 40.4, 3.5, 90, 2, "#5E4632", "#E8E4DA")
    d.gates(D, [(48.1, 4.9), (49.4, 4.9), (50.7, 4.9), (52.0, 4.9), (53.3, 4.9)], 0, [(47.35, 4.9), (46.1, 4.9), (44.9, 4.9), (43.7, 4.9), (42.5, 4.9), (54.1, 4.9), (55.35, 4.9), (56.6, 4.9), (57.7, 4.9)])
    for u in (43.6, 46.6):
        D.spot("qu_armchair", u, 1.5, 180, tint="#C98A3A")
    D.spot("qu_table_low", 45.1, 1.5, 0)
    D.spot("qu_sofa", 57.4, 2.4, 270, tint=d.NAVY), D.spot("qu_table_low", 55.9, 2.4, 0), D.spot("doormat", 51.5, 1.3, 0)
    for u in (42.4, 57.9):
        D.spot("plant_palm" if u < 50 else "plant_snake", u, 1.1 if u < 50 else 0.8, 0, tint="#E8E4DA")
    d.fix(D, "tv_wall", "right", 3.6, front=0), d.fix(D, "noticeboard_large", "back", 47.4, front=0, tint="#B98C5C"), d.fix(D, "noticeboard_large", "back", 56.4, front=0, tint="#B98C5C")
    lamps(D, "pendant_globe_large", [(40.6, 2.3), (40.6, 4.1)])
    lamps(D, "downlight", [(u, v) for u in (43.5, 46.0, 48.5, 51.0, 53.5, 56.0) for v in (1.4, 3.6, 6.6)])
    ends(D, hooks=())


def wedge_lounge(D):
    d.sofas(D, 26.6, 3.0, 90, c2="#5E7F78", rug="#C98A3A")
    d.tables(D, [(30.0, 1.6), (32.6, 1.6)], n=4, tint="#C98A3A")
    d.long_tables(D, [(31.3, 4.3)], tint=d.NAVY)
    d.sofas(D, 35.6, 3.0, 270, c1="#5E7F78", c2=d.NAVY, rug="#2B3A4E")
    for u, v in ((24.5, 0.9), (37.0, 0.9)):
        D.spot("plant_snake", u, v, 0, tint="#E8E4DA")
    d.fix(D, "tv_wall", "back", 28.0, front=0)
    lamps(D, "pendant_drum", [(26.6, 3.0), (30.4, 4.3), (32.2, 4.3), (35.6, 3.0)], "#E9DFC9"), lamps(D, "downlight", [(u, 6.7) for u in (25, 28, 31, 34, 37)] + [(u, 1.5) for u in (28.4, 31.3, 34)])
    D.pictures(2, ("picture_abstract",))
    ends(D, hooks=())


def wedge_lounge_east(D):
    d.sofas(D, 71.2, 3.0, 90, c2=d.NAVY, c1="#C98A3A", rug="#5E7F78")
    d.sofas(D, 76.6, 3.0, 270, c2="#5E7F78", rug="#C98A3A")
    d.tables(D, [(73.9, 1.5), (73.9, 4.4)], n=2, tint="#C98A3A")
    d.fix(D, "vending_drinks", "right", 1.3), d.fix(D, "vending_snacks", "right", 2.5), d.fix(D, "tv_wall", "left", 3.0, front=0)
    lamps(D, "pendant_drum", [(71.2, 3.0), (76.6, 3.0), (73.9, 3.0)], "#E9DFC9"), lamps(D, "downlight", [(u, 6.7) for u in (70, 73, 76, 78.6)])
    ends(D, hooks=())


def wedge_end(D):
    for u in (80.6, 85.0):
        D.spot("qu_armchair", u, 7.4, 0, tint="#C98A3A" if u < 82 else "#5E7F78")
    D.lamp("downlight", spacing=2.4), D.pictures(1, ("picture_abstract",))
    ends(D, hooks=())


def wedge_study(D):
    d.tables(D, [(u, v) for u in (60.4, 62.9, 65.4) for v in (1.5, 3.9)], n=4, tint=d.NAVY)
    D.wall("whiteboard", "mid", D.side("right"), front=0), D.wall("bookcase_low", "any", D.side("back"), front=0.5, tint="#B98C5C")
    lamps(D, "qu_panel_lamp", [(u, v) for u in (60.4, 62.9, 65.4, 67.8) for v in (1.5, 3.9)])
    ends(D, hooks=())


def wedge_point(D):
    d.tables(D, [(98.2, 1.9), (98.2, 5.3), (100.9, 3.6), (103.2, 4.3), (102.6, 1.7)], n=4, tint="#C98A3A")
    d.fix(D, "whiteboard", "left", 2.6, front=0), D.spot("column_square", 100.3, 1.6, 0) if D.r.h > 3.25 else None
    D.spot("qu_armchair", 97.7, 6.95, 340, tint=d.NAVY)
    lamps(D, "pendant_globe_large", [(98.2, 1.9), (98.2, 5.3), (100.9, 3.6), (103.2, 4.3)]), lamps(D, "downlight", [(96.4, 8.4), (100.6, 1.6), (102.8, 2.8), (99.6, 6.9)])
    ends(D, hooks=())


def wedge_back(D):
    for u in (34.9, 38.4, 42.2):
        D.spot("qu_bench_booth", u, 16.0, 0, tint=d.NAVY) if D.I.kit.get("qu_bench_booth").tints else D.spot("bench_pad", u, 16.05, 0, tint="#C98A3A")
    D.spot("qu_armchair", 62.6, 15.6, 340, tint="#5E7F78"), D.spot("qu_armchair", 64.4, 15.0, 340, tint="#5E7F78")
    d.fix(D, "noticeboard_large", "front", 46.8, front=0, tint="#B98C5C"), d.fix(D, "fountain", "front", 39.4), d.fix(D, "vending_drinks", "front", 27.4), d.fix(D, "vending_snacks", "front", 28.6)
    lamps(D, "downlight", [(26 + 2.7 * i, 14.6) for i in range(15)])
    D.pictures(3, ("picture_abstract", "picture_landscape"), D.side("front"))
    ends(D, hooks=())


def wedge_lifts(D):
    d.lifts(D, "left", (10.5,)), d.lifts(D, "right", (10.5,))
    lamps(D, "qu_panel_lamp", [(52.1, 9.4), (52.1, 11.6)])
    ends(D, hooks=())


def wedge_mail(D):
    d.mail_room(D, (("right", (8.9, 10.2, 11.5)), ("back", (63.9, 62.6))), (("back", (60.6,)), ("left", (9.2,))), (59.6, 11.3, 0, 1))


def wedge_nook(D):
    d.sofas(D, 68.8, 11.4, 90, c1="#C98A3A", c2=d.NAVY, rug="#2B3A4E")
    D.spot("plant_palm", 70.7, 8.95, 0, tint="#E8E4DA"), lamps(D, "pendant_drum", [(68.8, 11.4)], "#E9DFC9"), D.lamp("downlight", spacing=2.6)
    ends(D, hooks=())


def wedge_laundry(D):
    d.laundry(D, (("left", 16.75, 1), ("right", 18.2, 11)), (("left", 20.1, 2), ("left", 23.4, 2)), ((21.3, 19.6, 90), (21.3, 22.6, 90)))


def wedge_meeting(D):
    """Three long tables; in the building there are four, and they stand in the low room of the court, which the outside does not have."""
    d.long_tables(D, [(30.1, v) for v in (19.0, 22.3, 25.6)], tint="#C98A3A", n=3)
    D.wall("whiteboard", "mid", D.side("left"), front=0), lamps(D, "qu_panel_lamp", [(u, v) for u in (28.9, 31.3) for v in (18.4, 21.6, 24.8, 27.2)])
    ends(D, hooks=())


def d_kitchen(D):
    """Two rows of cupboards, an island, a table: for all who live here."""
    for s, a in (("left", 10.5), ("back", 34.2)):
        d.fix(D, "kitchen_run", s, a, front=0.8, tint="#EDEBE5", tint2="#3A3634")
    t = D.spot("kitchen_island", 33.0, 10.3, 90, tint=d.NAVY, tint2="#EDEBE5")
    for z in (-0.5, 0.5):
        D.at(t, "stool_counter", z, 0.72, 180, tint="#C98A3A") if t else None
    D.wall("bin_recycling", "any", front=0.4), D.wall("clock_wall", "any", front=0), D.wall("noticeboard", "any", front=0, tint="#B98C5C")
    lamps(D, "pendant_cone", [(33.0, 9.8), (33.0, 10.8)], d.INK), D.lamp("downlight", spacing=2.2)
    ends(D, hooks=())


def annex_corridor(D):
    D.lamp("flush_dome", spacing=3.2), D.pictures(2, ("picture_abstract",)), D.wall("noticeboard", "any", front=0, tint="#B98C5C")
    ends(D, hooks=())


BUILDINGS = set(HERE)


def build(I, b):
    HERE[b.ref](I, b)
