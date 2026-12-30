"""The floors of the large halls of East Campus: see _dorm_sheets.py, which has those of West Campus."""
from ._dorm_floors import fitted, joined

# ---- Warren Towers ------------------------------------------------------------------------------------------------------------
# u runs to the west here: the tower that was renewed first (A) stands at u 16 to 36, C at u 107 to 128. B between them is being
# renewed and shut (READ, university housing 2026): no floors of it.

A_ROWS = [7.4, 11.1, 14.8, 18.5, 22.2, 26.0, 29.6]          # doors along both corridors


def _warren_a():
    rooms = {"corridor ws": ("corridor", (21.1, 5.05, 22.8, 20.3)), "corridor wn": ("corridor", (21.1, 20.3, 22.8, 33.0)),
             "corridor es": ("corridor", (29.4, 5.05, 31.2, 20.4)), "corridor en": ("corridor", (29.4, 20.4, 31.2, 33.0)),
             "lift hall a": ("lift hall", (22.8, 28.0, 29.4, 29.7)), "corridor x": ("corridor", (22.8, 16.75, 29.4, 18.1)),
             "stair s": ("stair hall", [(22.8, 7.8), (24.5, 7.8), (24.5, 5.2), (28.5, 5.2), (28.5, 7.8), (29.4, 7.8), (29.4, 9.2), (22.8, 9.2)]),
             "stair n": ("stair hall", (24.6, 24.2, 29.4, 26.9)), "lounge": ("lounge", (31.2, 16.7, 36.1, 20.3)),
             "basins": ("basins", (25.6, 18.1, 29.4, 20.6)), "wash 1": ("washroom", (22.8, 18.1, 25.6, 20.6)),
             "wash 2": ("washroom", (22.8, 20.6, 26.1, 23.6)), "wash 3": ("washroom", (26.1, 20.6, 29.4, 23.6)),
             "wash 4": ("washroom", (23.1, 13.9, 25.15, 16.75)), "wash 5": ("washroom", (25.15, 13.9, 27.2, 16.75)), "wash 6": ("washroom", (27.2, 13.9, 29.3, 16.75)),
             "wash 7": ("washroom", (22.8, 9.2, 25.5, 12.6)), "wash 8": ("washroom", (25.7, 9.2, 29.4, 11.9))}
    ways = [("corridor ws", "corridor wn", (21.95, 20.3), "fire"), ("corridor es", "corridor en", (30.3, 20.4), "fire"),
            ("corridor wn", "lift hall a", (22.8, 28.9), "fire"), ("corridor en", "lift hall a", (29.4, 28.9), "fire"),
            ("corridor ws", "corridor x", (22.8, 17.4), "wide"), ("corridor es", "corridor x", (29.4, 17.4), "wide"),
            ("corridor ws", "stair s", (22.8, 8.5), "door"), ("corridor es", "stair s", (29.4, 8.5), "door"), ("corridor en", "stair n", (29.4, 25.9), "door"),
            ("lounge", "corridor es", (31.2, 18.5), "wide"), ("basins", "corridor x", (27.6, 18.1), "wide"), ("basins", "wash 1", (25.6, 19.4), "door"),
            ("basins", "wash 3", (27.6, 20.6), "door"), ("wash 2", "corridor wn", (22.8, 21.6), "door"),
            ("wash 4", "corridor x", (24.1, 16.75), "door"), ("wash 5", "corridor x", (26.2, 16.75), "door"), ("wash 6", "corridor x", (28.2, 16.75), "door"),
            ("wash 7", "corridor ws", (22.8, 10.2), "door"), ("wash 8", "corridor es", (29.4, 10.2), "door")]
    doors = {1: [(22.0, 33.0), (30.3, 33.0)], 2: [(21.1, v) for v in A_ROWS + [31.8]] + [(31.2, v) for v in A_ROWS if v != 18.5] + [(31.2, 31.8)],
             3: [(21.1, 5.6), (31.2, 5.6), (22.0, 5.05), (30.3, 5.05)]}
    return dict(rooms=rooms, ways=ways, stairs={"stair s": ((25.4, 5.3, 28.4, 7.7), "right"), "stair n": ((24.7, 24.3, 27.7, 26.8), "left")},
                lifts=[((u, 29.7, u + 1.95, 32.1), "lift hall a") for u in (25.0, 23.0, 27.0)], doors=doors)


C_ROWS = [2.6, 6.2, 9.9, 13.6, 17.2, 20.9, 24.6, 28.2, 30.7]


def _warren_c(first=False):
    """first: the fifth floor, whose street end the hall for everybody below reaches up into; a laundry instead of the lounge."""
    low = 6.2 if first else 1.0
    rooms = {"corridor w": ("corridor", (112.7, low, 114.3, 31.7)), "corridor e": ("corridor", (121.0, low, 122.6, 31.7)), "lift hall c": ("lift hall", (114.3, 6.2, 121.0, 8.0)),
             "stair s": ("stair hall", (114.3, 9.1, 119.4, 11.7)),
             "stair n": ("stair hall", [(114.3, 26.7), (121.0, 26.7), (121.0, 27.9), (119.2, 27.9), (119.2, 30.5), (115.2, 30.5), (115.2, 27.9), (114.3, 27.9)])}
    t = 16.9 if first else 18.6
    rooms.update({"wash w": ("washroom", (114.3, 12.6, 117.6, 19.0 if first else 22.0)), "wash e": ("washroom", (117.6, 12.6, 121.0, 19.0 if first else 22.0)),
                  "shared": ("laundry", (114.3, 22.9, 121.0, 26.6)) if first else ("lounge", (114.3, 23.8, 121.0, 26.6))})
    ways = [("corridor w", "lift hall c", (114.3, 7.1), "wide"), ("corridor e", "lift hall c", (121.0, 7.1), "wide"), ("corridor w", "stair s", (114.3, 9.7), "door"),
            ("corridor w", "stair n", (114.3, 27.3), "door"), ("corridor e", "stair n", (121.0, 27.3), "door"), ("corridor w", "wash w", (114.3, t), "door"), ("corridor e", "wash e", (121.0, t), "door"),
            ("corridor w", "shared", (114.3, 25.0), "door"), ("corridor e", "shared", (121.0, 24.9), "door")]
    tops = [(113.4, 31.7), (121.9, 31.7)]
    doors = {1: tops + ([(114.3, 31.1), (121.0, 31.1)] if first else [(114.3, 1.7), (121.0, 1.7)]),
             2: [(112.7, v) for v in (C_ROWS[2:] if first else C_ROWS)] + [(122.6, v) for v in (C_ROWS[3:] if first else C_ROWS)]}
    if not first:
        doors[4], doors["second"] = [(114.3, 31.1)], []
    return dict(rooms=rooms, ways=ways, stairs={"stair s": ((115.9, 9.2, 119.3, 11.6), "right"), "stair n": ((116.1, 28.0, 119.1, 30.4), "right")},
                lifts=[((u, 3.75, u + 1.85, 6.2), "lift hall c") for u in (116.65, 114.65, 118.6)], doors=doors)


def apart(sheet, tag):
    """The sheet with its own keys, to stand beside another one."""
    n = lambda key: key if key.startswith("lift hall") else f"{tag} {key}"
    return dict(rooms={n(k): r for k, r in sheet["rooms"].items()}, ways=[(n(a), n(b), p, kind) for a, b, p, kind in sheet["ways"]], stairs={n(k): s for k, s in sheet["stairs"].items()},
                lifts=[(r, n(k)) for r, k in sheet["lifts"]], doors=sheet["doors"])


_a = apart(_warren_a(), "a")
WARREN = {"5": joined(_a, apart(_warren_c(True), "c")), "a": joined(_a, apart(_warren_c(), "c"))}


# ---- The Towers ---------------------------------------------------------------------------------------------------------------
# One tower on its drawing, 26 m wide there: the lettering is stretched as much, and the towers are 16.8 m wide. Drawn narrower by
# that, a room is 4.6 x 3.6 m. The east tower stands on the left, seen from the street.

T_ROWS = [3.9, 7.5, 11.2, 14.9, 18.5, 22.1, 25.8, 29.5]


def _tower(key, office=False):
    """office: the second floor of the east tower, where one corner belongs to the floor below."""
    lift = "lift hall " + key
    rooms = {"corridor w": ("corridor", (7.6, 10.15, 9.9, 30.2)), "corridor e": ("corridor", (16.3, 10.15, 18.5, 30.2)),
             lift: ("lift hall", [(7.6, 4.7), (9.9, 4.7), (9.9, 8.0), (18.5, 8.0), (18.5, 10.15), (7.6, 10.15)]),
             "stair s": ("stair hall", (9.9, 4.7, 16.3, 8.0)), "stair n": ("stair hall", (9.9, 23.6, 16.3, 27.0)), "washroom": ("washroom", (9.9, 15.6, 16.3, 23.6))}
    ways = [("corridor w", lift, (8.75, 10.15), "pane"), ("corridor e", lift, (17.4, 10.15), "pane"), ("stair s", lift, (11.0, 8.0), "door"),
            ("stair n", "corridor w", (9.9, 26.2), "door"), ("stair n", "corridor e", (16.3, 26.2), "door"), ("washroom", "corridor w", (9.9, 17.5), "door"), ("washroom", "corridor e", (16.3, 17.5), "door")]
    doors = {1: [(9.9, 28.3)], 2: [(7.6, v) for v in T_ROWS] + [(18.5, v) for v in (T_ROWS[3:] if office else T_ROWS)], "own": [(9.9, 13.5)]}
    if office:
        rooms["corridor s"] = ("corridor", (7.6, 1.0, 13.0, 4.7))
        ways += [("corridor s", lift, (8.75, 4.7), "wide"), ("corridor s", "stair s", (11.2, 4.7), "door")]
    else:
        rooms.update({"corridor sw": ("corridor", (7.6, 1.0, 9.9, 4.7)), "corridor se": ("corridor", (16.3, 1.0, 18.5, 8.0)), "lounge": ("lounge", (9.9, 1.0, 16.3, 4.7))})
        ways += [("corridor sw", lift, (8.75, 4.7), "wide"), ("corridor se", lift, (17.4, 8.0), "pane"), ("corridor sw", "lounge", (9.9, 2.8), "wide"),
                 ("corridor se", "lounge", (16.3, 2.8), "wide"), ("lounge", "stair s", (11.2, 4.7), "door")]
    return dict(rooms=rooms, ways=ways, stairs={"stair s": ((12.0, 4.8, 16.15, 7.0), "right"), "stair n": ((11.7, 23.75, 16.15, 25.95), "right")},
                lifts=[((u, 10.15, u + 2.5, 12.4), lift) for u in (10.3, 13.2)], doors=doors)


_east = lambda office=False: fitted(apart(_tower("e", office), "e"), 26.0, 31.0, onto=(16.75, 30.6))
_west = fitted(apart(_tower("w"), "w"), 26.0, 31.0, onto=(16.9, 31.2), at=(47.0, -0.2))
TOWERS = {"2": joined(_east(True), _west), "a": joined(_east(), _west)}


# ---- 575 Commonwealth Avenue --------------------------------------------------------------------------------------------------

def _motor(floor):
    w = (31.0, 33.2)[floor == 2]
    up, low = 22.05, 20.4
    ends = {"corridor w": ("corridor", [(2.9, 19.05), (4.15, 19.05), (4.15, low), (w, low), (w, up), (2.9, up)])}
    rooms = {**ends, "stair w": ("stair hall", (0.15, 18.95, 2.9, 23.5)), "stair e": ("stair hall", (66.95, 18.95, 69.2, 23.5))}
    ways = [("stair w", "corridor w", (2.9, 19.75), "door")]
    lifts = [((u, 23.0, u + 2.35, 25.1), "lift hall") for u in (34.95, 37.75)]
    stairs = {"stair w": ((0.3, 20.35, 2.75, 23.4), "back"), "stair e": ((67.05, 20.35, 69.1, 23.4), "back")}
    if floor < 7:
        rooms["corridor e"] = ("corridor", [(42.5, low), (65.7, low), (65.7, 19.05), (66.95, 19.05), (66.95, up), (42.5, up)])
        ways += [("corridor w", "lift hall", (w, 21.2), "fire"), ("corridor e", "lift hall", (42.5, 21.2), "fire"), ("stair e", "corridor e", (66.95, 19.75), "door")]
    if floor == 2:
        rooms["lift hall"] = ("lift hall", [(33.2, low), (34.5, low), (34.5, 17.1), (35.7, 17.1), (35.7, 14.4), (38.0, 14.4), (38.0, low), (42.5, low), (42.5, up), (41.9, up), (41.9, 23.0), (33.3, 23.0), (33.3, up), (33.2, up)])
        rooms.update({"mail": ("mail room", (26.6, 14.4, 30.3, low)), "wc 1": ("powder room", (30.4, 18.8, 34.5, low)), "wc 2": ("powder room", (30.4, 17.1, 34.5, 18.8))})
        ways += [("mail", "corridor w", (27.6, low), "door"), ("wc 1", "lift hall", (34.5, 19.7), "door"), ("wc 2", "lift hall", (34.5, 17.9), "door")]
        doors = {1: [(9.3, up), (17.5, up), (34.0, 23.0), (41.2, 23.0), (52.0, low), (58.5, up)],
                 2: [(3.5, up), (11.1, up), (19.3, up), (25.5, up), (27.4, up), (43.7, up), (50.0, up), (52.0, up), (60.3, up), (66.3, up),
                     (3.55, 19.05), (9.2, low), (11.0, low), (17.5, low), (19.2, low), (25.3, low), (43.7, low), (50.2, low), (58.4, low), (60.3, low), (66.3, 19.05)], "own": [(36.9, 14.4)]}
    elif floor < 7:
        rooms["lift hall"] = ("lift hall", [(31.0, low), (42.5, low), (42.5, up), (41.9, up), (41.9, 23.0), (33.3, 23.0), (33.3, up), (31.0, up)])
        pairs = [8.8, 11.2, 17.0, 19.3, 25.2, 27.5, 44.3, 49.9, 52.4, 58.1, 60.6]
        doors = {1: [(34.0, 23.0), (41.2, 23.0)], 3: [(3.5, up), (66.3, up), (3.55, 19.05), (66.3, 19.05), (33.4, low), (35.9, low), (41.5, low)] + [(u, v) for v in (low, up) for u in pairs], "own": [(32.5, up)]}
    else:                                                   # the top: half of it round the machines, with small rooms along the outside
        rooms["lift hall"] = ("lift hall", [(31.0, low), (45.6, low), (45.6, 17.5), (47.0, 17.5), (47.0, 24.9), (43.1, 24.9), (43.1, 23.0), (33.3, 23.0), (33.3, up), (31.0, up)])
        rooms["corridor e"] = ("corridor", [(47.0, 17.5), (66.95, 17.5), (66.95, 24.9), (47.0, 24.9), (47.0, 23.7), (63.6, 23.7), (63.6, 18.7), (47.0, 18.7)])
        ways += [("corridor w", "lift hall", (w, 21.2), "fire"), ("lift hall", "corridor e", (47.0, 24.3), "pane"), ("lift hall", "corridor e", (47.0, 18.1), "pane"), ("stair e", "corridor e", (66.95, 19.75), "door")]
        doors = {1: [(34.0, 23.0), (41.2, 23.0), (44.0, 24.9), (50.0, 24.9), (52.2, 24.9), (58.2, 24.9), (60.3, 24.9), (66.2, 24.9), (49.4, 17.5), (52.5, 17.5), (58.1, 17.5), (60.3, 17.5), (66.0, 17.5)],
                 3: [(3.5, up), (25.1, up), (27.8, up), (3.55, 19.05)] + [(u, low) for u in (8.8, 11.9, 17.1, 19.9, 25.2, 28.3, 33.4, 35.4, 42.2)], "own": [(32.4, up)]}
    return dict(rooms=rooms, ways=ways, stairs=stairs, lifts=lifts, doors=doors)


MOTOR = {"2": _motor(2), "a": _motor(3), "7": _motor(7)}


# ---- 610 Beacon Street --------------------------------------------------------------------------------------------------------
# Suites behind one door each. One corridor along the street, a leg up the west wing, and in the middle an open bay on the street
# side with the two lifts and the way into the second wing behind it. The two floors of the annex lie a few steps off; here they are level.

def _wedge(floor):
    low, up = 6.35, 8.0
    rooms = {"lift hall w": ("lift hall", (16.0, low, 32.0, up)), "corridor m": ("corridor", (32.0, low, 51.8, up)), "corridor e": ("corridor", (55.6, low, 90.3, up)),
             "lift hall": ("lift hall", [(51.8, low), (55.6, low), (55.6, 12.0), (54.65, 12.0), (54.65, 15.9), (52.95, 15.9), (52.95, 12.0), (51.8, 12.0)]), "bay": ("bay", (52.0, 0.3, 55.9, low)),
             "corridor n": ("corridor", (24.5, up, 26.1, 26.2)), "stair n": ("stair hall", (26.1, 19.75, 29.1, 24.6)), "stair e": ("stair hall", (85.85, 0.4, 88.45, low))}
    ways = [("lift hall w", "corridor m", (32.0, 7.2), "fire"), ("corridor m", "lift hall", (51.8, 7.2), "wide"), ("lift hall", "corridor e", (55.6, 7.2), "wide"), ("bay", "lift hall", (53.8, low), "wide"),
            ("lift hall w", "corridor n", (25.3, up), "wide"), ("stair n", "corridor n", (26.1, 20.35), "door"), ("stair e", "corridor e", (87.4, low), "door")]
    flats = {1: (89.3, low), 2: (86.5, up), 3: (80.9, low), 4: (78.0, up), 5: (70.8, low), 6: (67.6, up), 7: (59.3, low), 8: (62.5, up), 10: (54.65, 15.0), 11: (52.95, 15.0), 12: (46.3, up), 13: (47.6, low),
             14: (37.5, up), 15: (37.0, low), 16: (28.4, low), 17: (18.7, low), 18: (26.1, 14.9), 19: (26.1, 25.4), 20: (25.3, 26.2), 21: (24.5, 17.5), 22: (17.6, up)}
    shut = []
    if floor == 5:                                          # the street end belongs to the staff
        shut += [flats.pop(16), flats.pop(17)]
    if floor == 9:                                          # and here to the machines
        shut.append(flats.pop(11))
    lifts = [((49.3, 8.8, 51.8, 11.4), "lift hall"), ((55.6, 8.8, 58.1, 11.4), "lift hall"), ((21.5, up, 23.9, 10.7), "lift hall w")]
    stairs = {"stair n": ((26.3, 20.95, 28.95, 24.4), "back"), "stair e": ((85.95, 1.0, 88.35, 4.6), "front")}
    if floor in (3, 4):
        rooms["lift hall x"] = ("lift hall", [(8.95, 4.1), (10.95, 4.1), (10.95, 8.5), (11.4, 8.5), (11.4, 10.6), (10.25, 10.6), (10.25, 30.3), (8.95, 30.3)])
        rooms["link"] = ("corridor", (10.95, low, 16.0, up))
        rooms["stair x"] = ("stair hall", (8.95, 30.3, 13.7, 33.2))
        ways += [("lift hall x", "link", (10.95, 7.2), "wide"), ("link", "lift hall w", (16.0, 7.2), "fire"), ("stair x", "lift hall x", (9.7, 30.3), "door")]
        lifts.append(((11.4, 8.7, 14.0, 10.6), "lift hall x"))
        stairs["stair x"] = (10.2, 30.45, 13.55, 33.05), "right"
        flats.update({30: (10.95, 4.9), 33: (8.95, 25.0), 34: (8.95, 26.8)})
        if floor == 4:
            flats[31] = (8.95, 5.4)
    return dict(rooms=rooms, ways=ways, stairs=stairs, lifts=lifts, doors={"flat": list(flats.values()), "own": shut + [(27.8, up), (34.8, up), (39.0, up), (69.5, up), (71.9, up)]})


WEDGE = {f: _wedge(f) for f in (2, 3, 4, 5, 9)}
WEDGE.update({6: WEDGE[2], 7: WEDGE[2], 8: WEDGE[2]})


# ---- Kilachand Hall -----------------------------------------------------------------------------------------------------------
# The old hotel: two wings and a link, a small hall with two lifts in the west, two more on the corridor in the east. Every door leads
# to one or two rooms with a bathroom of their own. The ninth floor, where nobody lives, is drawn by hand: _hotel_ninth.py.

def _hotel(floor):
    deep = floor in (3, 7, 8)                               # there the west corridor reaches down between two doors
    top = 22.9 if floor == 8 else 28.4                      # the end of the east wing belongs to somebody of the staff
    rooms = {"corridor w": ("corridor", (5.35, 3.15 if deep else 7.1, 7.35, 28.4)), "corridor x": ("corridor", (7.35, 13.35, 30.9, 15.3)), "lift hall e": ("lift hall", (30.9, 13.35, 36.0, 15.3)),
             "corridor e": ("corridor", (36.0, 5.5, 37.9, top)), "lift hall w": ("lift hall", (0.4, 10.0, 5.35, 12.85)), "stair w": ("stair hall", (0.4, 12.85, 5.35, 15.35)), "stair e": ("stair hall", (30.9, 10.95, 35.4, 13.35))}
    ways = [("corridor w", "corridor x", (7.35, 14.3), "wide"), ("corridor x", "lift hall e", (30.9, 14.3), "wide"), ("lift hall e", "corridor e", (36.0, 14.3), "wide"), ("lift hall w", "corridor w", (5.35, 11.3), "door"),
            ("stair w", "lift hall w", (1.05, 12.85), "door"), ("stair e", "lift hall e", (34.8, 13.35), "door")]
    flats = {1: (5.35, 27.8), 19: (7.35, 27.8), 2: (5.35, 20.9), 4: (5.35, 4.6) if deep else (6.4, 7.1), 5: (7.35, 4.7) if deep else (7.35, 8.0), 18: (7.35, 19.4), 17: (16.8, 15.3), 16: (26.4, 15.3), 6: (16.8, 13.35), 7: (26.4, 13.35),
             15: (36.0, 19.8), 14: (36.0, 27.8), 12: (37.9, 27.8), 11: (37.9, 18.7 if floor == 8 else 21.0), 10: (37.9, 11.6), 9: (37.9, 6.1), 8: (36.9, 5.5)}
    own = [(7.35, 17.9), (7.35, 12.1), (31.4, 15.3), (36.0, 12.2)]
    if floor == 2:
        own.append(flats.pop(14))
    if floor == 4:
        own.append(flats.pop(12))
    if floor == 8:
        del flats[14], flats[12]
        own.append((36.9, 22.9))
    return dict(rooms=rooms, ways=ways, stairs={"stair w": ((1.75, 12.95, 5.2, 15.25), "right"), "stair e": ((31.0, 11.05, 34.25, 13.0), "left")},
                lifts=[((2.95, 7.8, 5.2, 10.0), "lift hall w"), ((0.55, 7.8, 2.8, 10.0), "lift hall w"), ((33.95, 15.3, 35.8, 17.2), "lift hall e"), ((32.0, 15.3, 33.85, 17.2), "lift hall e")], doors={"flat": list(flats.values()), "own": own})


HOTEL = {f: _hotel(f) for f in (2, 3, 4, 5, 8)}
HOTEL.update({6: HOTEL[5], 7: HOTEL[3]})


# ---- 580 Commonwealth Avenue --------------------------------------------------------------------------------------------------

STUDIOS = dict(
    rooms={"corridor w": ("corridor", (5.0, 9.4, 24.0, 11.25)), "lift hall": ("lift hall", (24.0, 9.4, 34.6, 11.25)), "corridor n": ("corridor", (30.15, 11.25, 32.1, 28.2)), "stair w": ("stair hall", (9.0, 11.25, 14.2, 13.9)),
           "stair e": ("stair hall", [(24.0, 16.2), (26.5, 16.2), (26.5, 20.1), (30.15, 20.1), (30.15, 21.7), (24.0, 21.7)])},
    ways=[("corridor w", "lift hall", (24.0, 10.3), "wide"), ("lift hall", "corridor n", (31.1, 11.25), "wide"), ("stair w", "corridor w", (9.65, 11.25), "door"), ("stair e", "corridor n", (30.15, 20.9), "door")],
    stairs={"stair w": ((10.4, 11.35, 14.05, 13.75), "right"), "stair e": ((24.1, 16.4, 26.4, 20.4), "front")},
    lifts=[((24.7, 11.25, 27.1, 13.6), "lift hall"), ((27.4, 11.25, 29.8, 13.6), "lift hall")],
    doors={"studio": [(u, 9.4) for u in (6.0, 8.6, 14.4, 16.8, 22.7, 25.0, 30.8, 33.0)] + [(34.6, 10.0), (5.0, 10.5)] + [(u, 11.25) for u in (6.1, 8.2, 15.5, 18.2, 21.2)] + [(30.15, 26.3), (31.1, 28.2)] + [(32.1, v) for v in (12.5, 18.9, 20.9, 26.8)],
           "own": [(16.7, 11.25), (22.9, 11.25), (30.15, 15.1), (30.15, 17.1), (30.15, 22.9)]})


# ---- 1019 Commonwealth Avenue -------------------------------------------------------------------------------------------------

def _avenue(upper):
    """Nine flats and a room of its own to a floor. upper: the fifth and sixth, a step back on the west side."""
    top = 43.4 if upper else 42.3
    rooms = {"corridor": ("corridor", (9.95, 9.75, 11.4, top)), "lift hall": ("lift hall", (4.7, 26.0, 9.95, 28.3)), "corridor s": ("corridor", (6.6, 9.85, 9.95, 11.7)), "corridor n": ("corridor", (6.6, 40.25, 9.95, 43.1)),
             "stair s": ("stair hall", (1.9, 8.95, 6.6, 11.7)), "stair n": ("stair hall", (1.9, 40.3, 6.6, 43.1))}
    ways = [("corridor", "lift hall", (9.95, 27.1), "wide"), ("corridor", "corridor s", (9.95, 10.8), "wide"), ("corridor", "corridor n", (9.95, 41.2), "wide"), ("stair s", "corridor s", (6.6, 10.5), "door"), ("stair n", "corridor n", (6.6, 41.0), "door")]
    flats = [(7.3, 9.85), (10.65, 9.75), (11.4, 17.0), (11.4, 19.6), (11.4, 35.2), (10.65, top), (7.3, 43.1)] + ([(9.95, 18.6), (9.95, 34.8)] if upper else [(7.3, 11.7), (7.3, 40.25)])
    return dict(rooms=rooms, ways=ways, stairs={"stair s": ((2.0, 9.05, 5.55, 11.6), "left"), "stair n": ((2.0, 40.4, 5.55, 42.95), "left")},
                lifts=[((7.3, 23.8, 9.7, 26.0), "lift hall"), ((4.85, 23.8, 7.25, 26.0), "lift hall")], doors={"flat": flats, 1: [(11.4, 32.3)]})


AVENUE = {"a": _avenue(False), "5": _avenue(True)}


# ---- 14 Buswell Street --------------------------------------------------------------------------------------------------------
# Flats along three corridors round the court; most have two doors. One lift at the back, two stairs in the corners of the court and
# one behind the lift. The small stairs of the wings and the ways out to the iron stairs outside stay shut.

COURT = dict(
    rooms={"lift hall": ("lift hall", (5.0, 25.9, 48.0, 27.65)), "corridor w": ("corridor", (10.0, 6.0, 11.6, 25.9)), "corridor e": ("corridor", (41.3, 6.0, 43.0, 25.9)), "stair w": ("stair hall", (11.6, 21.5, 14.8, 25.9)),
           "stair e": ("stair hall", (38.0, 21.5, 41.3, 25.9)), "stair n": ("stair hall", [(24.6, 27.65), (26.15, 27.65), (26.15, 29.45), (28.35, 29.45), (28.35, 32.0), (24.6, 32.0)])},
    ways=[("corridor w", "lift hall", (10.8, 25.9), "wide"), ("corridor e", "lift hall", (42.15, 25.9), "wide"), ("stair w", "corridor w", (11.6, 22.05), "door"), ("stair e", "corridor e", (41.3, 22.05), "door"),
          ("stair n", "lift hall", (25.4, 27.65), "door")],
    stairs={"stair w": ((12.45, 22.55, 14.7, 25.75), "back"), "stair e": ((38.1, 22.55, 40.35, 25.75), "back"), "stair n": ((25.15, 29.55, 28.25, 31.45), "right")},
    lifts=[((26.25, 27.65, 28.35, 29.4), "lift hall")],
    doors={"flat": [(17.6, 25.9), (11.6, 17.5), (11.6, 6.8), (10.0, 6.7), (10.0, 9.6), (10.0, 18.4), (13.4, 27.65), (16.8, 27.65), (29.6, 27.65), (39.9, 27.65), (43.0, 18.5), (43.0, 9.7), (43.0, 6.7), (41.3, 6.8), (41.3, 17.6), (35.0, 25.9)],
           "second": [(25.6, 25.9), (11.6, 12.0), (10.0, 24.6), (6.2, 27.65), (23.2, 27.65), (36.2, 27.65), (46.7, 27.65), (43.0, 24.4), (43.0, 16.3), (41.3, 12.0), (27.5, 25.9)],
           "own": [(10.0, 8.2), (43.0, 8.2), (5.0, 26.9), (48.0, 26.9)]})


# ---- 33 Harry Agganis Way -----------------------------------------------------------------------------------------------------
# On the drawing the river, the north, is on the left: here it is on the right, so the sheet lies turned by half a turn. The hall of
# the lifts joins the corridors of two towers; above the nineteenth floor only the northern one goes on. The second floor is the upper
# half of the lobby; the twenty-sixth is not published.

def _agganis(high=False, office=False):
    """high: above the lower tower. office: the river corner is not a flat."""
    rooms = {"lift hall": ("lift hall", (41.2, 9.7 if high else 9.9, 44.3, 22.3)), "corridor n": ("corridor", (36.3, 22.3, 66.9, 23.7)), "stair n": ("stair hall", (66.9, 21.75, 73.0, 24.15)),
             "stair w": ("stair hall", [(38.1, 23.7), (38.1, 28.4), (32.4, 28.4), (32.4, 25.8), (36.3, 25.8), (36.3, 23.7)])}
    ways = [("lift hall", "corridor n", (42.75, 22.3), "fire" if high else "wide"), ("stair n", "corridor n", (66.9, 23.0), "door"), ("stair w", "corridor n", (37.2, 23.7), "door")]
    stairs = {"stair n": ((68.0, 21.85, 72.5, 24.05), "right"), "stair w": ((32.5, 25.95, 36.6, 28.3), "left")}
    flats = [(66.1, 23.7), (54.3, 23.7), (54.3, 22.3), (40.2, 23.7)] + ([] if office else [(66.1, 22.3)])
    own = [(57.0, 22.3), (44.3, 21.0)] + ([(66.1, 22.3)] if office else [])
    if not high:
        rooms.update({"corridor s": ("corridor", (11.1, 8.5, 46.8, 9.9)), "stair s": ("stair hall", (4.5, 8.05, 11.1, 10.35))})
        ways += [("lift hall", "corridor s", (42.75, 9.9), "wide"), ("stair s", "corridor s", (11.1, 9.2), "door")]
        stairs["stair s"] = (5.4, 8.15, 9.9, 10.25), "left"
        flats += [(39.4, 8.5), (27.9, 8.5), (27.9, 9.9), (12.2, 8.5), (12.2, 9.9)]
        own.append((45.0, 8.5))
    return dict(rooms=rooms, ways=ways, stairs=stairs, doors={"flat": flats, "own": own},
                lifts=[((44.3, 11.9, 46.4, 14.0), "lift hall"), ((44.3, 14.4, 46.4, 16.5), "lift hall")] + [((39.1, v, 41.2, v + 2.1), "lift hall") for v in (11.9, 14.4, 17.1)])


AGGANIS = {"a": _agganis(), "20": _agganis(True), "21": _agganis(True, True)}
