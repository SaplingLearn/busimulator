"""The large halls of residence east of the chapel square, as rooms to walk into: the ground floors, and every floor above that has a
published plan (_dorm_sheets_east.py; the engine: _dorm_floors.py).

What is really where, from which published plan or picture, and what is only an ESTIMATE: refs/survey/dorms-inside.md. The
outside's own outlines, doors and windows (facades.json) come first. Students' own rooms are
shut doors at their true places. One lift in each hall runs; its car stands at another place on the ground floor than above where the two
plans do not meet (`places`). The stairs join the upper floors only. No names: a hall is told by its plan, its floor and its colours.

    way/29557600     the wedge on Beacon Street, renovated in 2018: gates, open lounges along the street, mail, games, study rooms in
                     the round point, a laundry; the students' rooms of the annex
    way/29863053     the old hotel of 1923 at 91 Bay State Road: a panelled lobby behind the court, the former dining room as common
                     room with its fire and piano, red chairs in the front lounge
    way/242272535    two towers and the low glass house between them: a lounge with orange and navy sofas, a wall of letter boxes
    way/316156067    the motor hotel of 1963 at 575: the lobby on its deck, marble and mahogany, three glass gates; games and a lounge
    way/1189270380   the brick apartment house of 1924 round its court at 14 Buswell Street: hall, letters, a lounge, a laundry, flats
    relation/65258   its neighbour of 1914, 22 and 24 Buswell Street, round a light well: the same on a small scale
"""
import math

from . import _dorm_rooms as d, _dorm_sheets_east as DS, _dorms_kit, _hotel_ninth, _ninth_kit, _plans
from ._dorm_floors import raise_floors
from ._dorm_rooms import ends
from ._food_kit import House, WASH, fin, lamps, line, run, table, washroom  # noqa: F401
from ._ninth_kit import MATERIALS  # noqa: F401  (make_interiors.py reads it here)

HERE = {}


def parts(K):
    """These halls' own furniture."""
    _dorms_kit.parts(K), _ninth_kit.parts(K)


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


def stairs_shut(P, *doors):
    """Doors to the stairs: (room, wall, place). A friendly board says who may go up."""
    for r, wall, at in doors:
        P.shut(r, wall, at, w=0.95, leaf="door_wood", style="vision"), P.I.sign(r, wall, at, 2.2, 1.0, 0.18, d.SHUT, mat="#F4F2EC", board=d.INK)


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
    lift = P.room(0, "lift lobby", "hall", (51.92, 8.02, 55.5, 13.0), wedge_lifts, opts=fin("qu_tiles", ink, "ceiling_white", "trim_dark"))
    mail = P.room(0, "mail room", "room", (57.6, 8.02, 65.4, 13.0), wedge_mail, opts=fin("qu_tiles", grey, "ceiling_grid", "trim_dark", walls={"right": "#C98A3A/plaster"}))
    nook = P.room(0, "lounge", "room", (65.52, 8.02, 71.7, None), wedge_nook, opts=fin("fw_pale_boards", grey, "ceiling_white", "trim_dark", walls={"right": "#5E7F78/plaster"}))
    P.gap(west, k, at=34.4, w=1.6), P.gap(k, back, at=31.4, w=1.4), P.door(q, west, at=37.0, w=0.88, **glass), P.door(w1, lobby, at=44.0, leaf="door_wood", style="flush")
    P.gap(lobby, lift, at=53.7, w=2.8, h=2.6), P.gap(lift, back, at=53.7, w=2.8, h=2.6)
    P.gap(mail, way, at=60.6, w=1.8), P.gap(nook, way, at=67.2, w=1.8), P.gap(back, nook, at=14.0, w=1.1)
    # behind the back corridor: bicycles on both sides of the way out to the river side
    bikes, exit_, bikes2 = (P.room(0, *a, opts=BACK) for a in (("bicycle room", "cellar", (44.9, 16.57, 50.7, None), d.bicycles, (("front", 46.6), ("back", 48.4)), 3),
                                                               ("way out", "hall", (50.82, 16.57, 53.8, None), d.passage, "flush_dome", 3.0, (), 0), ("bicycle room", "cellar", (53.92, 16.57, None, None), d.bicycles, (("back", 57.4),), 2)))
    P.gap(back, exit_, at=52.3, w=1.8), P.door(exit_, bikes, at=18.6, w=1.1, leaf="door_steel", style="vision"), P.door(exit_, bikes2, at=18.6, w=1.1, leaf="door_steel", style="vision")
    stairs_shut(P, (back, "front", 25.6), (lobby, "back", 56.6))
    # the west wing: laundry, a room to meet in, the staff's
    wash = P.room(0, "laundry", "cellar", (18.4, 14.32, 24.28, 27.4), wedge_laundry, opts=fin("wd_vinyl", grey, "ceiling_grid", "trim_dark", walls={"right": "#5E7F78/plaster"}))
    plant = P.room(0, "service", "cellar", (18.4, 10.9, 24.28, 14.2), d.service, opts=BACK)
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
    raise_floors(I, b, {k: (3.2 + 2.55 * (k - 1), 2.35, str(k + 1), DS.WEDGE[k + 1]) for k in range(1, 9)}, dict(accent="#C98A3A", accent2="#5E7F78"),
                 {"lift hall": ("A", [(0, lift, "left", None)]), "lift hall w": ("B", [(0, link, "back", None)]), "lift hall x": ("C", [])})
    P.dress()


def wedge_lobby(D):
    """The desk by the wall to the lounge, gates across the way to the lifts, seats at the wide windows."""
    d.desk(D, 40.4, 3.5, 90, 2, "#5E4632", "#E8E4DA")
    d.barrier(D, "u", 4.9, 41.0, 58.4, (48.1, 49.4, 50.7, 52.0, 53.3))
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
    d.lifts(D, "right", (10.1,))
    lamps(D, "qu_panel_lamp", [(53.7, 9.4), (53.7, 11.6)])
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


# ---- the old hotel on Bay State Road ------------------------------------------------------------------------------------

OAK, WINE, CREAM = "#6B4A30", "#8E2F2B", "#EFE9DC"


@draws("way/29863053")
def old_hotel(I, b):
    P = House(I, b, "T7", "U4", "S")
    P.floors((0.02, 3.95))
    true_panes(b)
    old = fin("row_tile_check", "#E9DFC8/plaster", "ceiling_white", "oak_dark", dado=("oak_dark", 1.5), crown="#EFE9DC")
    white = fin("fw_pale_boards", "#EFEDE6/plaster", "ceiling_white", "trim_white", dado=("#F4F2EC/wood", 1.0), crown="#EFE9DC", walls={"left": "#22385C/plaster"})
    plain = fin("wd_vinyl", "#E9E4D8/plaster", "ceiling_grid", "oak_dark", h=3.2)
    cork = fin("cork", "#E4DCC8/plaster", "ceiling_white", "oak_dark", crown="#EFE9DC")
    lobby = P.room(0, "lobby", "hall", (12.72, 7.0, 30.2, 13.5), hotel_lobby, opts=old)
    dining = P.room(0, "common room", "room", (12.72, 13.62, 30.2, 19.46), hotel_common, opts=dict(cork, walls={"front": "#8A6440/wood"}))
    I.entry(lobby, b.doors[1], glazed=1.0, style="glass")
    glass = dict(leaf="door_wood", style="lite")
    for at in (17.0, 25.8):
        P.door(lobby, dining, at=at, w=1.6, h=2.4, leaves=2, leaf="door_glass", style="glass", glazed=1.0)
    # the west wing
    front = P.room(0, "lounge", "room", (None, None, 12.6, 6.9), hotel_lounge, opts=white)
    lift = P.room(0, "lift lobby", "hall", (5.5, 7.02, 12.6, 12.9), hotel_lifts, "left", (11.0,), opts=old)
    office = P.room(0, "office", "room", (None, 9.9, 5.38, 12.9), d.work_room, OAK, 1, WINE, opts=cork)
    mail = P.room(0, "mail room", "room", (None, 13.02, 12.6, 19.6), hotel_mail, opts=plain)
    wash = P.room(0, "laundry", "cellar", (None, 19.72, 12.6, 26.4), hotel_laundry, opts=dict(plain, walls={"left": "#C9D6DD/plaster"}))
    bikes = P.room(0, "bicycle room", "cellar", (None, 26.52, 12.6, None), d.bicycles, (("front", 3.0), ("right", 30.0)), 4, opts=BACK)
    P.gap(lobby, lift, at=10.0, w=2.4, h=2.8), P.door(front, lift, at=9.0, w=1.6, h=2.3, leaves=2, leaf="door_glass", style="glass", glazed=1.0)
    P.door(office, lift, at=12.2, w=0.9, **STAY), P.gap(mail, lift, at=11.2, w=1.5, h=2.4)
    P.door(mail, wash, at=6.2, w=0.95, leaf="door_wood", style="vision"), P.door(wash, bikes, at=6.2, w=1.0, leaf="door_wood", style="vision")
    # the east wing, with the second door to the street
    hall = P.room(0, "east entrance", "hall", (33.2, None, 40.0, 6.4), hotel_entrance, opts=old)
    dean = P.room(0, "office", "room", (30.2, None, 33.08, 6.4), d.work_room, OAK, 1, WINE, opts=cork)
    dean2 = P.room(0, "office", "room", (40.12, None, None, 6.4), d.work_room, OAK, 1, WINE, opts=cork)
    I.entry(hall, b.doors[0], glazed=1.0, style="glass")
    P.door(dean, hall, at=5.6, w=0.88, **STAY), P.door(dean2, hall, at=5.6, w=0.88, **STAY)
    mid = P.room(0, "east lobby", "hall", (30.32, 6.52, 36.4, 13.5), hotel_lifts, "left", (), opts=old)
    P.gap(lobby, mid, at=10.0, w=2.4, h=2.8), P.gap(hall, mid, at=34.8, w=1.8, h=2.8)
    life = P.room(0, "office", "room", (36.52, 6.52, None, 10.4), d.work_room, OAK, 2, WINE, opts=cork)
    P.door(life, mid, at=8.4, w=0.9, leaf="door_wood", style="vision")
    way = P.room(0, "passage", "hall", (34.5, 13.62, 36.4, 19.6), d.passage, "pendant_globe", 3.0, (), 0, opts=dict(plain, h=3.4))
    kitchen = P.room(0, "shared kitchen", "kitchen", (36.52, 13.12, None, 19.6), hotel_kitchen, opts=fin("east_tile_green", "#EFE9DC/plaster", "ceiling_white", "oak_dark", h=3.4, walls={"back": "east_tile_teal"}))
    meet = P.room(0, "meeting room", "room", (30.32, 13.62, 34.38, 19.6), hotel_meeting, opts=white)
    tv = P.room(0, "lounge", "room", (30.0, 19.72, None, 26.3), hotel_television, opts=dict(cork, walls={"left": "#5B2E35/plaster"}))
    study = P.room(0, "study room", "room", (30.0, 26.42, None, None), hotel_study, opts=dict(cork, walls={"front": "#33473C/plaster"}))
    P.gap(mid, way, at=35.45, w=1.4, h=2.5), P.door(way, kitchen, at=16.2, w=1.0, leaf="door_glass", style="glass", glazed=1.0), P.door(way, meet, at=19.0, w=0.95, leaf="door_glass", style="glass", glazed=1.0)
    P.gap(way, tv, at=35.45, w=1.5, h=2.5), P.door(tv, study, at=36.4, w=1.6, leaves=2, leaf="door_glass", style="glass", glazed=1.0)
    stairs_shut(P, (lift, "back", 7.0), (mid, "back", 32.4))
    raise_floors(I, b, {k: (4.35 if k == 1 else 7.9 + 3.56 * (k - 2), 3.05, str(k + 1), DS.HOTEL[k + 1]) for k in range(1, 8)}, dict(accent=WINE, accent2="#33473C", wood=OAK, leaf="door_wood", frame="oak_dark"),
                 {"lift hall w": ("west", [(0, lift, "left", (5.5, 8.6))]), "lift hall e": ("east", [(0, mid, "right", (36.4, 11.7))])},
                 top=lambda stairs, cars, look: _hotel_ninth.ninth(I, b, 8, stairs, cars, look))
    P.dress()


def hotel_lobby(D):
    """Oak half way up the walls, brass lamps; the desk where the hotel's stood, gates to both wings."""
    d.desk(D, 18.75, 11.4, 0, 3, OAK, "#D9D0BC")
    for u, a in ((14.6, 90), (28.1, 270)):
        d.barrier(D, "v", u, 7.2, 13.5, (9.4, 10.6))
        D.spot("rug_large", u + (2.9 if a == 90 else -2.9), 9.6, 90, tint=WINE, tint2="#C9A55C")
    for u, a in ((17.0, 0), (25.8, 0)):
        D.spot("armchair_wing", u - 0.7, 8.6, 180, tint=WINE), D.spot("armchair_wing", u + 0.9, 8.6, 180, tint=WINE), D.spot("table_side", u + 0.1, 8.5, 0, tint=OAK)
    d.fix(D, "clock_tall", "back", 14.4, front=0.4, tint=OAK), d.fix(D, "noticeboard_large", "back", 19.6 - 0.2, front=0, tint=OAK), d.fix(D, "rack_keys", "back", 21.4, front=0, tint=OAK), d.fix(D, "picture_landscape", "back", 23.4, front=0, tint="#C9A55C")
    lamps(D, "chandelier", [(17.2, 10.2), (21.4, 9.4), (25.6, 10.2)], "#C9A55C")
    for u in (13.6, 19.6, 23.2, 29.4):
        d.fix(D, "sconce_up", "back", u, front=0, y=0.1)
    ends(D, hooks=())


def hotel_common(D):
    """The dining room of the hotel: a wall of oak with a long fire, sofas round it, a grand piano, white tables with red chairs."""
    d.fix(D, "dorm_fire_line", "front", 21.4, front=0.9, tint="#8A6440")
    D.spot("rug_large", 21.4, 15.9, 0, tint="#D8CDB4", tint2=d.NAVY)
    D.spot("table_coffee", 21.4, 15.9, 0, tint=OAK)
    D.spot("sofa_3", 21.4, 17.2, 0, tint="#D8CDB4"), D.spot("sofa_2", 19.3, 15.9, 90, tint=d.NAVY), D.spot("sofa_2", 23.5, 15.9, 270, tint=d.NAVY)
    q = D.spot("piano_grand", 28.2, 17.4, 90, tint="#1C1B1B")
    D.at(q, "stool_piano", 0, 1.35, 180, tint=INKY) if q else None
    d.tables(D, [(13.9, 15.0), (13.9, 18.1), (16.2, 16.9)], "table_round", "chair_stack", 4, tint=WINE, wood="#F1F0EC")
    d.tables(D, [(25.9, 18.2)], "table_round", "chair_stack", 3, tint=WINE, wood="#F1F0EC")
    lamps(D, "pendant_drum", [(13.9, 15.2), (13.9, 18.0), (17.0, 16.6), (19.8, 16.2), (23.0, 16.2), (26.0, 17.4), (28.4, 15.4)], "#E9DFC9")
    D.look["curtain"] = "#4E6B4E"
    D.curtains("long", "#4E6B4E")
    D.wall("plant_palm", "corner", front=0, tint="#E8E4DA")
    ends(D)


INKY = "#2E2D2D"


def hotel_lounge(D):
    """White panels, a dark blue wall, wooden armchairs with red seats round low white tables; one rocks."""
    for u, v in ((3.4, 3.6), (8.9, 3.6)):
        D.spot("rug_round", u, v, 0, tint="#22385C", tint2="#D8D3C4")
        D.spot("qu_table_low", u, v, 0)
        for k in range(4):
            a = 45 + 90 * k
            D.spot("chair_lounge", u + 1.35 * math.sin(math.radians(a)), v - 1.35 * math.cos(math.radians(a)), a + 180, tint=WINE, tint2="#C9A878")
    D.spot("generic_chair_rocking", 6.2, 1.5, 200), D.spot("plant_palm", 11.5, 1.3, 0, tint="#E8E4DA")
    d.fix(D, "bookcase_built", "back", 2.0, tint="#F1F0EC"), d.fix(D, "bookcase_built", "back", 3.2, tint="#F1F0EC"), d.fix(D, "tv_wall", "back", 5.6, front=0)
    lamps(D, "pendant_drum", [(3.4, 3.6), (8.9, 3.6)], "#F1F0EC"), lamps(D, "downlight", [(u, v) for u in (1.5, 6.2, 11.2) for v in (1.6, 5.6)])
    ends(D)


def hotel_lifts(D, side, ats):
    """Two lifts in brass, the stairs beside them; both only for who lives here."""
    if ats:
        d.lifts(D, side, ats, old=True, tint="#B9975A", tint2="#4A3A2E")
    [D.wall("bench_wood", "any", D.walls(blank=True), front=0.6, tint=OAK) for _ in range(2)], D.wall("table_console", "any", front=0.6, tint=OAK), D.wall("plant_palm", "corner", front=0, tint="#E8E4DA")
    m = D.middle(2.6, 3.7, (0, 90), 0.2)
    D.spot("rug_large", m[0], m[1], m[2] + 90, tint=WINE, tint2="#C9A55C") if m else None
    D.wall("picture_landscape", "any", front=0, tint="#C9A55C")
    D.wall("mirror_wall", "any", front=0, tint="#C9A55C") if "mirror_wall" in D.I.kit.parts else None
    D.lamp("pendant_globe_large", spacing=3.2)
    ends(D)


def hotel_mail(D):
    d.mail_room(D, (("front", (1.4, 2.7, 4.0, 5.3)), ("right", (15.0, 16.3, 17.6))), (("back", (2.0, 9.4)),), (3.6, 16.6, 90, 2), tint="#B9975A", tint2="#8E2F2B", wood=OAK)


def hotel_laundry(D):
    d.laundry(D, (("back", 1.6, 5), ("front", 7.8, 4)), (("back", 8.4, 5), ("front", 1.6, 5)), ((3.6, 23.0, 0), (8.2, 23.0, 0)), chair=WINE)


def hotel_entrance(D):
    D.spot("doormat", 36.6, 1.4, 0), d.barrier(D, "u", 4.6, 33.2, 40.0, (36.0, 37.2))
    D.spot("desk_concierge", 38.9, 2.6, 270, tint=OAK), D.at(D.placed[-1], "chair_task", 0, -0.7, 0, tint=WINE) if D.placed else None
    D.spot("bench_wood", 33.9, 2.6, 90, tint=OAK)
    lamps(D, "chandelier_small", [(36.6, 2.8)], "#C9A55C"), lamps(D, "pendant_globe", [(34.6, 5.6), (38.4, 5.6)], "#C9A55C")
    ends(D)


def hotel_kitchen(D):
    """Oak cupboards before green tiles, an island under blue lamps."""
    d.fix(D, "kitchen_run", "back", 39.6, front=0.8, tint="#A97B4C", tint2="#3A3634"), d.fix(D, "kitchen_run", "front", 39.6, front=0.8, tint="#A97B4C", tint2="#3A3634")
    t = D.spot("kitchen_island", 39.8, 16.3, 0, tint="#A97B4C", tint2="#EDEBE5")
    for x in (-0.5, 0.5):
        D.at(t, "stool_counter", x, 0.72, 180, tint=WINE)
    lamps(D, "pendant_cone", [(39.3, 16.3), (39.8, 16.3), (40.3, 16.3)], "#2F6E9E"), D.lamp("downlight", spacing=2.4)
    D.wall("bin_recycling", "any", front=0.4), D.wall("clock_wall", "any", front=0), D.wall("noticeboard", "any", front=0, tint=OAK)
    ends(D)


def hotel_meeting(D):
    t = D.spot("table_conference", 32.3, 16.9, 90, tint="#F1F0EC")
    if t:
        d.chairs(D, t, "qu_chair_shell", [(s, x) for s in "fb" for x in (-1.05, 0, 1.05)], tint="#5B2E35"), D.on(t, "laptop", -0.6, 0.2, 180), D.on(t, "papers", 0.6, -0.2)
    D.wall("whiteboard", "any", D.walls(blank=True), front=0), D.wall("credenza", "any", front=0.4, tint=OAK)
    lamps(D, "pendant_drum", [(32.3, 15.9), (32.3, 17.9)], "#F1F0EC")
    ends(D)


def hotel_television(D):
    d.sofas(D, 33.2, 23.0, 90, "sofa_3", "armchair_club", d.NAVY, WINE, "table_coffee", "#D8CDB4")
    d.sofas(D, 39.8, 23.0, 270, "sofa_3", "armchair_club", "#D8CDB4", d.NAVY, "table_coffee", "#5B2E35")
    d.fix(D, "tv_wall", "back", 32.4, front=0), d.fix(D, "vending_drinks", "front", 38.4), d.fix(D, "vending_snacks", "front", 39.6)
    lamps(D, "pendant_drum", [(33.2, 23.0), (39.8, 23.0)], "#E9DFC9"), D.lamp("downlight", spacing=2.8)
    D.pictures(2, ("picture_landscape",)), D.wall("plant_palm", "corner", front=0, tint="#E8E4DA")
    ends(D)


def hotel_study(D):
    """Long oak tables under green lamps, books."""
    d.long_tables(D, [(33.0, 28.4), (33.0, 31.0), (38.6, 28.4), (38.6, 31.0)], 0, "chair_stack", WINE, OAK, "table_library_plain")
    for t in [p for p in D.placed if p["part"] == "table_library_plain"]:
        D.on(t, "lamp_banker", 0.0, -0.1)
    D.wall("bookcase_wide", "any", D.side("front"), front=0.5, tint=OAK), D.wall("bookcase_wide", "any", D.side("front"), front=0.5, tint=OAK)
    lamps(D, "pendant_globe_large", [(33.0, 29.7), (38.6, 29.7)], "#C9A55C"), D.lamp("downlight", spacing=3.0)
    ends(D)


# ---- two towers and the glass house between them ------------------------------------------------------------------------

ORANGE, YELLOW, BLOCK = "#D0692C", "#E0B02E", "#EDE8D8/plaster"


@draws("way/242272535")
def two_towers(I, b):
    P = House(I, b, "T7", "U4", "S")
    P.floors((0.02, 3.4))
    # what the low front really has: two wide windows and a row of high ones; the outside records one sheet from end to end
    b.windows[:] = [w for w in b.windows if not (w.w > 20 or abs(w.u - 37.9) < 1 and w.y0 < 3)]
    panes(b, 5.0, 0, [(25.85, 29.55), (31.85, 35.55)], 0.55, 3.3), panes(b, 5.0, 0, [(17.2, 25.7), (29.7, 30.55), (30.78, 31.7), (39.8, 46.6)], 2.5, 3.2)
    panes(b, 23.8, 180, [(23.95, 27.65), (36.1, 39.8)], 0.55, 3.3), panes(b, 23.8, 180, [(17.2, 23.8), (27.8, 35.9), (40.0, 46.6)], 2.5, 3.2)
    P.inner = [(0.33, 1.15), (16.42, 1.15), (16.42, 5.55), (36.62, 5.55), (36.62, 3.3), (39.18, 3.3), (39.18, 5.55), (47.32, 5.55), (47.32, 0.33), (63.67, 0.33), (63.67, 30.78), (47.32, 30.78),
               (47.32, 23.25), (16.42, 23.25), (16.42, 29.85), (0.33, 29.85)]
    carpet = fin("auto_carpet_slate", "#E6E4DE/plaster", "ceiling_white", "trim_grey", walls={"left": "#2B3A4E/plaster"})
    sheet = fin("wd_vinyl", "#DADBD8/plaster", "ceiling_grid", "trim_grey")
    block = fin("wd_vinyl", BLOCK, "ceiling_grid", "trim_grey", h=2.75)
    porch = P.room(0, "porch", "hall", (36.62, 3.3, 39.18, 5.43), tower_porch, opts=dict(sheet, h=2.6))
    lobby = P.room(0, "lobby", "hall", (30.72, 5.55, 47.2, 13.0), tower_lobby, opts=sheet)
    lounge = P.room(0, "lounge", "room", (16.54, 5.55, 30.6, 13.0), tower_lounge, opts=carpet)
    way = P.room(0, "passage", "hall", (16.54, 13.12, 47.2, 15.7), tower_letters, opts=sheet)
    tv = P.room(0, "television room", "room", (16.54, 15.82, 28.4, 23.25), tower_television, opts=dict(carpet, walls={"left": "#D0692C/plaster"}))
    study = P.room(0, "study room", "room", (28.52, 15.82, 41.0, 23.25), tower_study, opts=dict(carpet, walls={"right": "#E0B02E/plaster"}))
    small = P.room(0, "office", "room", (41.12, 15.82, 47.2, 23.25), d.work_room, "#B98C5C", 2, ORANGE, opts=carpet)
    I.entry(porch, b.doors[3], glazed=1.0, style="glass"), P.gap(porch, lobby, at=37.9, w=1.8, h=2.3)
    glass = dict(leaf="door_glass", style="glass", glazed=1.0)
    P.gap(lobby, lounge, at=8.4, w=2.0, h=2.6), P.gap(lobby, way, at=44.4, w=3.0, h=2.6), P.gap(lounge, way, at=19.4, w=2.0, h=2.6)
    P.door(tv, way, at=22.4, w=1.6, leaves=2, **glass), P.door(study, way, at=34.6, w=1.6, leaves=2, **glass), P.door(small, way, at=42.6, w=0.9, leaf="door_wood", style="vision")
    foot = []
    # the feet of the two towers, the east one on the left: lifts, the room at the street end and the one at the river end
    for k, (u0, u1, vf, vb, s) in enumerate(((0.33, 16.42, 1.15, 29.85, -1), (47.32, 63.67, 0.33, 30.78, 1))):
        a, z = (5.4, 16.42) if k == 0 else (47.32, 58.4)
        hall = P.room(0, "east tower" if k == 0 else "west tower", "hall", (a, 12.4, z, 16.4), tower_lifts, opts=block)
        P.gap(hall, way, at=14.4, w=2.0, h=2.4), stairs_shut(P, (hall, "left" if k == 0 else "right", 14.4))
        f0, f1 = (10.4, u1) if k == 0 else (57.6, u1)
        p0, p1 = (10.4, 13.4) if k == 0 else (55.4, 58.4)
        pas = P.room(0, "tower passage", "hall", (p0, 7.6, p1, 12.28), d.passage, "strip_light", 3.0, (), 1, opts=block)
        room = P.room(0, "music room" if k == 0 else "study room", "room", (f0, None, f1, 7.48), (tower_music, d.quiet)[k], *((True, ORANGE) if k else ()), opts=dict(carpet, h=2.75))
        foot.append(hall)
        P.gap(hall, pas, at=(p0 + p1) / 2, w=1.5, h=2.3), P.door(room, pas, at=58.0 if k else 12.0, w=0.8 if k else 0.95, **glass)
        g0, g1 = (u0, 6.6) if k == 0 else (u0, 53.6)
        q0, q1 = (5.4, 8.2) if k == 0 else (50.8, 53.6)
        pas2 = P.room(0, "tower passage", "hall", (q0, 16.52, q1, 22.4), d.passage, "strip_light", 3.0, (), 1, opts=block)
        room2 = P.room(0, "lounge" if k == 0 else "vending room", "room", (g0, 22.52, max(g1, q1), None), (tower_corner, tower_machines)[k], opts=dict(carpet, h=2.75))
        P.gap(hall, pas2, at=(q0 + q1) / 2, w=1.5, h=2.3), P.gap(pas2, room2, at=(q0 + q1) / 2, w=1.4, h=2.3)
    raise_floors(I, b, {k: (3.25 + 2.52 * (k - 1), 2.32, str(k + 1), DS.TOWERS["2" if k == 1 else "a"]) for k in range(1, 9)}, dict(accent=ORANGE, accent2="#2B3A4E"),
                 {"lift hall e": ("east", [(0, foot[0], "back", (9.6, 16.4))]), "lift hall w": ("west", [(0, foot[1], "back", (56.4, 16.4))])})
    P.dress()


def panes(b, v, facing, spans, y0, y1):
    """Panes of glass that the outside draws one by one but records as a single sheet."""
    n = 300000 + len(b.windows)
    for i, (a, z) in enumerate(spans):
        b.windows.append(_plans.Window(n + i, (a + z) / 2, v, z - a, y0, y1, facing, b.windows[0].kind, 0))
        b.windows[-1].beside = True


def tower_porch(D):
    D.spot("doormat", 37.9, 4.2, 0), D.lamp("downlight", n=2), D.finish()


def tower_lobby(D):
    """The desk opposite the porch, gates on both sides of it, benches at the glass, a shelf where one serves oneself."""
    d.desk(D, 36.57, 10.2, 0, 2, "#5A5E60", "#D9D5CB")
    d.barrier(D, "u", 9.6, 40.6, 47.2, (42.0, 43.2, 44.4)), d.barrier(D, "u", 9.6, 30.72, 35.2, (34.6, 33.4))
    for u in (32.6, 34.4):
        D.spot("bench_pad", u, 6.3, 180, tint=ORANGE)
    for v in (6.6, 7.8):
        d.fix(D, "shelf_shop", "right", v, tint="#EDEBE5")
    d.fix(D, "fridge_drinks_double", "front", 44.4, front=0.6)
    D.I.sign(D.r, "right", 7.2, 2.2, 1.2, 0.24, "MARKET", mat="#F4F2EC", board="#2B3A4E")
    d.fix(D, "noticeboard_large", "back", 36.6, front=0, tint="#B98C5C"), d.fix(D, "tv_wall", "back", 39.4, front=0)
    d.fix(D, "plant_snake", "front", 41.0, front=0, tint=YELLOW), d.fix(D, "plant_snake", "front", 35.9, front=0, tint=YELLOW)
    lamps(D, "troffer", [(u, v) for u in (32.6, 35.2, 37.9, 40.6, 43.3, 45.9) for v in (7.0, 9.4, 11.8)])
    ends(D)


def tower_lounge(D):
    """Grey patterned carpet, beams, navy and orange sofas, yellow drums, a fan."""
    for v in (7.6, 9.9, 12.2):
        D.I.item(D.r, (16.6, v - 0.12, 3.12, 30.54, v + 0.12, 3.4), "#CFC9BC/plaster", solid=False)
    d.sofas(D, 19.4, 8.6, 90, "sofa_modern", "chair_lounge", d.NAVY, ORANGE, "table_coffee", None, 1.35)
    d.sofas(D, 24.4, 8.6, 270, "sofa_modern", "chair_lounge", ORANGE, d.NAVY, "table_coffee", None, 1.35)
    for u, v in ((21.6, 7.2), (22.2, 10.2), (21.4, 11.0), (28.6, 11.4)):
        D.spot("cds_pouffe", u, v, 0, tint=YELLOW)
    d.tables(D, [(27.7, 7.0)], "table_round", "chair_stack", 4, tint=ORANGE, wood="#F1F0EC")
    d.fix(D, "tv_wall", "back", 24.6, front=0), d.fix(D, "bookcase_low", "back", 27.0, tint="#B98C5C")
    lamps(D, "ceiling_fan", [(21.9, 8.75)], "#CFC9BC"), lamps(D, "downlight", [(u, v) for u in (17.8, 20.4, 23.4, 26.2, 29.2) for v in (6.6, 11.0)])
    ends(D)


def tower_letters(D):
    """The long wall of aluminium letter boxes."""
    for i in range(11):
        for y in (-0.22, 0.6):
            d.fix(D, "mailboxes", "front", 23.0 + 1.27 * i, front=0.5, tint="#B9BDC0", y=y)
    d.fix(D, "parcel_lockers", "back", 30.4, tint=ORANGE), d.fix(D, "parcel_lockers", "back", 32.3, tint=ORANGE), d.fix(D, "copier", "back", 38.0) if D.I.kit.get("copier").mount == "wall" else D.wall("copier", "any", D.side("back"), front=0.6)
    d.fix(D, "noticeboard_large", "back", 18.6, front=0, tint="#B98C5C"), d.fix(D, "bin_recycling", "back", 25.6)
    lamps(D, "troffer", [(18.2 + 2.9 * i, 14.4) for i in range(10)])
    ends(D)


def tower_television(D):
    d.fix(D, "tv_wall", "left", 19.6, front=0)
    for u, c in ((20.2, d.NAVY), (23.0, ORANGE)):
        for v in (18.3, 20.8):
            D.spot("sofa_modern", u, v, 270, tint=c)
    for u, v in ((18.6, 17.8), (18.7, 21.6), (26.4, 18.0)):
        D.spot("cds_pouffe", u, v, 0, tint=YELLOW)
    d.tables(D, [(26.3, 21.3)], "table_round", "chair_stack", 3, tint=d.NAVY, wood="#F1F0EC")
    D.lamp("downlight", spacing=2.6), D.pictures(2, ("picture_abstract",))
    ends(D)


def tower_study(D):
    d.long_tables(D, [(31.0, 18.2), (31.0, 21.2)], 0, tint=ORANGE)
    for u in (34.8, 37.2):
        d.tables(D, [(u, 18.4), (u, 21.2)], n=4, tint=d.NAVY)
    D.spot("armchair_club", 40.0, 19.0, 270, tint="#A8322C"), D.spot("armchair_club", 40.0, 20.8, 270, tint="#A8322C"), D.spot("cds_pouffe", 38.9, 19.9, 0, tint=YELLOW)
    D.wall("whiteboard", "mid", D.side("left"), front=0), D.wall("bookcase_wide", "any", D.side("front"), front=0.5, tint="#B98C5C")
    D.lamp("troffer", spacing=2.8)
    ends(D)


def tower_lifts(D):
    k = D.r.rect[0] > 40
    d.lifts(D, "back", (58.0,) if k else (11.6,)), d.fix(D, "vending_drinks", "front", 53.6 if k else 7.2), d.fix(D, "bench_pad", "front", 51.0 if k else 8.9, tint=ORANGE)
    D.wall("noticeboard", "any", D.side("front"), front=0, tint="#B98C5C"), D.lamp("strip_light_long", spacing=3.0)
    ends(D)


def tower_music(D):
    q = d.fix(D, "piano_upright", "left", 4.2, front=0.9, tint="#5A3E2C")
    D.at(q, "piano_bench", 0, 0.85, tint=d.INK) if q else None
    for _ in range(3):
        D.wall("music_stand", "any", front=0.4, step=0.3), D.wall("chair_stack", "any", front=0.4, tint=ORANGE, step=0.3)
    D.wall("guitar", "corner", front=0), D.wall("speaker_floor", "corner", front=0), D.lamp("downlight", spacing=2.2), D.pictures(1, ("picture_abstract",))
    ends(D)


def tower_corner(D):
    d.sofas(D, 3.6, 26.0, 90, "sofa_modern", "chair_lounge", ORANGE, d.NAVY, "table_coffee", None, 1.35), D.spot("cds_pouffe", 5.4, 28.4, 0, tint=YELLOW), D.wall("plant_snake", "corner", front=0, tint=YELLOW)
    D.lamp("downlight", spacing=2.6), D.wall("poster", "any", front=0, tint=YELLOW), D.wall("bookcase_low", "any", front=0.5, tint="#B98C5C")
    ends(D)


def tower_machines(D):
    for v in (24.0, 25.1):
        d.fix(D, ("vending_drinks", "vending_snacks")[v > 25], "right", v)
    d.tables(D, [(49.6, 25.4), (49.6, 28.4)], n=4, tint=ORANGE), D.lamp("downlight", spacing=2.4), D.wall("bin_recycling", "any", front=0.4), D.wall("poster", "any", front=0, tint=ORANGE)
    ends(D)


# ---- the motor hotel over its deck --------------------------------------------------------------------------------------

DECK, MARBLE, MAHOGANY = 0.92, "#8A7566", "#5E2B1E"


@draws("way/316156067")
def motor_hotel(I, b):
    """The lobby stands on the deck, under the slab; every height here counts from the deck (LEVEL in _format.py). Letters and the
    offices are on the floor over the drive, which stays shut like the students' floors."""
    P = House(I, b, "T7", "U4", "S")
    P.floors((0.02, 3.28))
    b.windows[:] = [w for w in b.windows if w.y0 > 5]
    panes(b, 12.56, 0, [(20.35, 28.5), (35.85, 37.5), (37.82, 43.95)], 0.32, 3.2)          # frosted between dark uprights
    for w in b.windows[-3:]:
        I.window(w.i, draw=frosted)
    panes(b, 12.5, 0, [(29.2, 30.18), (34.02, 35.1)], 0.05, 2.9)
    door = b.doors[0]
    door.y = 0.0
    P.inner = [(20.3, 12.95), (44.0, 12.95), (44.0, 21.6), (37.7, 21.6), (37.7, 19.2), (26.0, 19.2), (26.0, 21.6), (20.3, 21.6)]
    walls = fin("flats_carpet_tile", "#EFEDE8/plaster", "east_black", "trim_dark")
    lobby = P.room(0, "lobby", "hall", (None, None, 37.58, None), motor_lobby, opts=walls)
    games = P.room(0, "games room", "room", (37.7, None, None, None), motor_games, opts=dict(walls, ceil_mat="ceiling_grid", walls={"right": "#E0B02E/plaster"}))
    I.entry(lobby, door, glazed=1.0, style="glass")
    P.door(games, lobby, at=14.4, w=1.7, leaves=2, leaf="door_glass", style="glass", glazed=1.0)
    stairs_shut(P, (lobby, "back", 27.4))
    # six floors by the published plans; the outside is drawn two storeys lower than that, which nobody sees from a corridor without windows
    raise_floors(I, b, {k: (4.35 + 2.72 * (k - 1), 2.45, str(k + 1), DS.MOTOR["2" if k == 1 else "7" if k == 6 else "a"]) for k in range(1, 7)}, dict(accent="#E0B02E", accent2="#8C9196", wood=MAHOGANY),
                 {"lift hall": ("A", [(0, lobby, "back", (31.0, 19.2))])})
    P.dress()


def frosted(m, o):
    """Glass one does not see through, dark uprights every 1.15 m, a bar over the doors' height."""
    W, g, y0, y1 = o.w, o.gap, o.y0, o.y1
    z = -g + 0.06
    n = max(1, round(W / 1.15))
    for k in range(n + 1):
        x = min(max(W * k / n, 0.03), W - 0.03)
        m.box("trim_dark", x - 0.03, y0, z - 0.04, x + 0.03, y1, z + 0.04, "-y+y")
    for y in (y0, 2.35, y1 - 0.06):
        m.box("trim_dark", 0, y, z - 0.03, W, y + 0.06, z + 0.03, "-x+x")
    m.quad("glass_frosted", (0, y0, z), (W, y0, z), (W, y1, z), (0, y1, z))
    m.quad("trim_dark", (0, y0, 0), (W, y0, 0), (W, y0, -g), (0, y0, -g))


def motor_lobby(D):
    """A dark ceiling with brass lamps, the long marble desk, glass gates before the two lifts in their wall of brown marble."""
    I, r = D.I, D.r
    for u0, y0, u1 in ((29.4, 0.0, 30.38), (30.38, 2.24, 31.62), (31.62, 0.0, 34.9)):
        I.item(r, (u0, 19.1, y0, u1, 19.19, 3.28), "marble_dark", solid=False)
    d.desk(D, 28.4, 14.7, 90, 1, MARBLE, "#B9A898"), D.spot("dorm_screen", 28.4, 16.72, 90)
    d.barrier(D, "u", 17.4, 29.0, 37.5, (31.0, 32.1, 33.2))
    d.fix(D, "lift_front", "back", 33.4, front=1.0, tint="#A9ADB0") or D.spot("lift_front", 33.4, 19.08, 0)
    I.sign(r, "back", 32.2, 2.55, 1.3, 0.2, d.CARDS, mat="#F4F2EC", board=d.INK)
    # the lounge in the west: grey and navy sofas, round white tables with yellow chairs
    d.sofas(D, 23.0, 19.6, 0, "sofa_modern", "chair_lounge", "#8C9196", d.NAVY, "table_coffee", "#2B3A4E", 1.35)
    d.sofas(D, 22.4, 15.2, 90, "sofa_modern", "chair_lounge", d.NAVY, "#8C9196", "table_coffee", None, 1.35)
    d.tables(D, [(25.4, 14.2), (25.0, 17.2)], "table_round", "chair_stack", 3, tint="#E0B02E", wood="#F1F0EC")
    D.spot("bench_pad", 37.2, 16.2, 270, tint="#8C9196")
    d.fix(D, "tv_wall", "left", 17.4, front=0), d.fix(D, "noticeboard_large", "right", 16.3, front=0, tint=MAHOGANY)
    for side, ats in (("left", (13.7, 20.4)), ("right", (18.4,))):
        for a in ats:
            d.fix(D, "picture_landscape", side, a, front=0, tint=MAHOGANY)
    lamps(D, "chandelier_small", [(u, v) for u in (23.0, 28.2, 32.1, 36.0) for v in (15.2,)], "#C9A55C"), lamps(D, "downlight", [(u, v) for u in (21.4, 24.6, 27.8, 31.0, 33.4, 36.4) for v in (13.7, 18.4)])
    ends(D)


def motor_games(D):
    d.game_room(D, ((41.0, 15.2, 90),), None, (42.6, 18.6, 90), "#2E6E5E", "#8C9196", "sofa_modern")


# ---- two brick apartment houses on Buswell Street -----------------------------------------------------------------------

def flats(P, way, rows, opts):
    """Rooms of flats along a passage: (rectangle, wall place of the door or None for one behind another room, its room)."""
    out = []
    for i, (q, at, *to) in enumerate(rows):
        r = P.room(0, "flat", "room", q, d.flat_room if i % 3 == 0 else d.students_room, *(() if i % 3 == 0 else (1 + i % 2,)), opts=opts)
        P.door(r, out[to[0]] if to else way, at=at, w=0.86, **STAY)
        out.append(r)
    return out


@draws("way/1189270380")
def court_house(I, b):
    P = House(I, b, "T7", "U4", "S")
    P.floors((0.02, 3.0))
    old = fin("row_tile_check", "#E6DCC6/plaster", "ceiling_white", "oak_dark", dado=("oak_dark", 1.1))
    way = fin("row_boards_warm", "#E9E1CE/plaster", "ceiling_white", "oak_dark")
    hall = P.room(0, "entrance hall", "hall", (23.92, None, 29.7, 26.3), court_hall, opts=old)
    back = P.room(0, "passage", "hall", (8.1, 26.42, 45.15, 27.9), d.passage, "pendant_globe", 3.6, (), 1, opts=way)
    west = P.room(0, "west passage", "hall", (8.1, None, 9.8, 26.3), d.passage, "pendant_globe", 3.6, (), 1, opts=way)
    east = P.room(0, "east passage", "hall", (43.55, None, 45.15, 26.3), d.passage, "pendant_globe", 3.6, (), 1, opts=way)
    I.entry(hall, b.doors[2]), I.entry(west, b.doors[0]), I.entry(east, b.doors[1])
    P.gap(hall, back, at=26.8, w=2.4), P.gap(west, back, at=8.95, w=1.3), P.gap(east, back, at=44.35, w=1.2)
    lounge = P.room(0, "lounge", "room", (9.92, 22.12, 23.8, 26.3), court_lounge, opts=fin("row_boards_warm", "#5E7F78/plaster", "ceiling_white", "trim_white"))
    study = P.room(0, "study room", "room", (29.82, 22.12, 43.43, 26.3), court_study, opts=fin("row_boards_warm", "#D9C9A6/plaster", "ceiling_white", "trim_white"))
    for r in (lounge, study):
        P.door(r, hall, at=25.2, w=1.5, leaves=2, leaf="door_glass", style="glass", glazed=1.0)
    wash = P.room(0, "laundry", "cellar", (28.6, 28.02, 34.3, None), d.laundry, (("front", 33.1, 1), ("left", 29.6, 3)), (("right", 29.6, 3),), (), opts=fin("wd_vinyl", "#E4E4E0/plaster", "ceiling_white", "trim_white"))
    P.door(wash, back, at=30.1, w=0.95, leaf="door_wood", style="vision")
    flats(P, west, [((None, None, 7.98, 6.75), 4.0), ((None, 7.4, 7.98, 13.0), 10.2), ((None, 13.12, 7.98, 18.6), 16.0), ((None, 18.72, 7.98, 24.15), 21.4),
                    ((9.92, None, 17.6, 5.3), 3.0), ((9.92, 5.42, 17.6, 10.8), 8.0), ((9.92, 10.92, 17.6, 16.4), 13.6), ((9.92, 16.52, 17.6, 22.0), 19.2)], ROOM)
    flats(P, east, [((45.27, None, None, 7.3), 4.0), ((45.27, 7.5, None, 14.05), 11.0), ((45.27, 14.17, None, 20.2), 17.0), ((45.27, 20.32, None, 26.25), 23.0),
                    ((35.9, None, 43.43, 6.7), 4.0), ((35.9, 6.82, 43.43, 12.75), 9.8), ((35.9, 12.87, 43.43, 18.8), 15.8), ((35.9, 18.92, 43.43, 22.0), 20.4)], ROOM)
    flats(P, back, [((8.1, 28.02, 13.3, None), 11.0), ((13.42, 28.02, 19.1, None), 16.2), ((19.22, 28.02, 25.0, None), 22.0), ((36.77, 28.02, 42.5, None), 39.6), ((42.62, 28.02, 45.15, None), 44.0),
                    ((None, 24.27, 7.98, 29.6), 27.2), ((45.27, 26.37, None, 29.4), 27.2), ((None, 29.72, 7.98, None), 7.0, 5), ((45.27, 29.52, None, None), 46.4, 6)], ROOM)
    stairs_shut(P, (hall, "back", 28.9))
    # six floors by the published plans, one more than the outside has storeys: see motor_hotel
    raise_floors(I, b, {k: (4.4 + 3.5 * (k - 1), 3.0, str(k + 1), DS.COURT) for k in range(1, 6)}, dict(accent="#C98A3A", accent2="#5E7F78", wood=OAK, leaf="door_wood", frame="oak_dark"),
                 {"lift hall": ("A", [(0, back, "back", (27.3, 27.9))])})
    P.dress()


def court_hall(D):
    d.fix(D, "mailboxes", "left", 23.2, front=0.4, tint="#B9975A"), d.fix(D, "mailboxes", "right", 23.2, front=0.4, tint="#B9975A")
    D.spot("doormat", 26.8, 23.4, 0), D.wall("bench_wood", "any", D.side("front"), front=0.5, tint=OAK), D.wall("parcels", "any", front=0.2), D.wall("noticeboard", "any", front=0, tint=OAK)
    lamps(D, "chandelier_small", [(26.8, 24.4)], "#C9A55C")
    ends(D)


def court_lounge(D):
    d.sofas(D, 13.6, 24.3, 90, "sofa_3", "armchair_club", "#C98A3A", OAK, "table_coffee", "#D8CDB4")
    d.tables(D, [(17.6, 24.2), (20.4, 24.2)], "table_round", "chair_stack", 4, tint=OAK, wood="#B98C5C")
    d.fix(D, "tv_wall", "right", 23.2, front=0), d.fix(D, "fireplace_wood", "back", 18.9, front=0.4, tint=OAK), d.fix(D, "bookcase_low", "back", 16.0, tint=OAK)
    lamps(D, "pendant_drum", [(13.6, 24.3), (17.6, 24.2), (20.4, 24.2)], "#E9DFC9"), D.wall("plant_palm", "corner", front=0, tint="#E8E4DA"), D.pictures(2, ("picture_landscape",))
    ends(D)


def court_study(D):
    d.long_tables(D, [(32.6, 24.4), (36.4, 24.4), (40.2, 24.4)], 0, "chair_stack", OAK, "#B98C5C")
    d.fix(D, "whiteboard", "right", 24.2, front=0), D.wall("bookcase_wide", "any", D.side("back"), front=0.5, tint=OAK), D.wall("bookcase_wide", "any", D.side("back"), front=0.5, tint=OAK)
    lamps(D, "pendant_drum", [(32.6, 24.4), (36.4, 24.4), (40.2, 24.4)], "#E9DFC9"), D.pictures(1, ("picture_landscape",))
    ends(D)


@draws("relation/65258")
def light_well(I, b):
    """The passage runs round the well in the middle; its windows look into it."""
    P = House(I, b, "T7", "U4", "S")
    P.floors((0.02, 3.0))
    old = fin("row_tile_red", "#E6DCC6/plaster", "ceiling_white", "oak_dark", dado=("#33473C/wood", 1.1))
    way = fin("row_boards_dark", "#E9E1CE/plaster", "ceiling_white", "oak_dark")
    door = P.room(0, "entrance", "hall", (10.45, None, 11.95, 5.68), d.passage, "pendant_globe", 3.0, (), 0, opts=old)
    hall = P.room(0, "entrance hall", "hall", (7.5, 5.8, 15.2, 9.4), well_hall, opts=old)
    side = P.room(0, "passage", "hall", (13.75, 9.52, 15.2, 15.9), d.passage, "pendant_globe", 3.0, (), 0, opts=way)
    wash = P.room(0, "laundry", "cellar", (9.5, 16.02, 15.2, 25.3), well_laundry, opts=fin("east_tile_slate", "#E4E4E0/plaster", "ceiling_white", "trim_white"))
    I.entry(door, b.doors[0]), P.gap(door, hall, at=11.2, w=1.3), P.gap(hall, side, at=14.47, w=1.2), P.door(side, wash, at=14.4, w=0.9, leaf="door_wood", style="vision")
    r = flats(P, hall, [((None, None, 10.33, 5.68), 9.2), ((12.07, None, None, 5.68), 13.6), ((None, 5.8, 7.38, 9.4), 7.6), ((15.32, 5.8, None, 11.75), 7.6), ((None, 9.52, 8.8, 16.3), 8.15)], ROOM)
    flats(P, side, [((15.32, 11.87, None, 17.85), 14.0)], ROOM)
    f = flats(P, wash, [((15.32, 17.97, None, 23.9), 21.0), ((None, 16.42, 9.38, 25.3), 21.0)], ROOM)
    q = P.room(0, "flat", "room", None, d.flat_room, opts=ROOM, poly=[(15.32, 24.02), (23, 24.02), (23, 34), (13, 34), (13, 25.42), (15.32, 25.42)])
    q2 = P.room(0, "flat", "room", (None, 25.42, 9.6, None), d.students_room, 2, opts=ROOM)
    P.door(q, wash, at=14.4, **STAY), P.door(q2, f[1], at=4.0, **STAY)
    P.dress()


def well_hall(D):
    d.fix(D, "mailboxes", "back", 9.6, front=0.4, tint="#B9975A"), d.fix(D, "parcels", "back", 11.6, front=0.2), D.wall("bench_wood", "any", front=0.5, tint=OAK), D.wall("noticeboard", "any", front=0, tint=OAK)
    D.wall("plant_snake", "corner", front=0, tint="#E8E4DA"), lamps(D, "pendant_globe_large", [(9.8, 7.6), (13.0, 7.6)], "#C9A55C")
    ends(D)


def well_laundry(D):
    d.laundry(D, (("right", 17.0, 5),), (("left", 17.0, 4),), ((12.4, 22.6, 90),), chair=OAK)


BUILDINGS = set(HERE)


def build(I, b):
    HERE[b.ref](I, b)
