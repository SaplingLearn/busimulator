"""The floors of the large halls, read off the plans that the university publishes for its residents (refs/survey/dorm-rooms.md) and
laid over the game's own outline: _dorm_floors.py says what a sheet is. READ: which rooms, doors, stairs and lifts there are and in
what order. MEASURED on the drawing, laid over the windows of the facade: where they are, to about 0.3 m.
Not in here: numbers of rooms, and anything about locks, alarms or who lives where.
"""
from ._dorm_floors import fitted, joined


def mirrored(ring, W):
    return [(round(W - u, 3), v) for u, v in ring]


# ---- West Campus: three slabs of one drawing, two of them turned by half a turn ----------------------------------------------

WEST = (47.0, 22.6)                                         # the south hall, whose sheets lie as they are
BAYS = [2.55, 6.4, 10.2, 14.1, 18.0, 21.7, 25.5, 29.3, 33.2, 37.0, 40.9, 44.5]      # the doors along the slab, one to a window bay


def west(middle="lifts", south="triples", shut=None):
    """middle: what lies north of the lifts, between the fire doors. "lifts": the hall is open to the corridor, two rooms beyond it;
    "quad" and "triples": one room for four or two for three reach to the lift hall, a door at either end. south: "triples" behind the
    lifts or "doubles" along a corridor that runs through. shut: a corner taken up by something that is not lived in, "sw" or "se"."""
    m = lambda ring: mirrored(ring, WEST[0])
    north = [(2.0, 15.0), (4.2, 15.0), (4.2, 14.2), (15.9, 14.2), (15.9, 16.3), (2.0, 16.3)]
    southw = [(2.0, 6.35), (19.65, 6.35), (19.65, 8.35), (4.2, 8.35), (4.2, 7.65), (2.0, 7.65)]
    foot = [(15.9, 14.2), (16.95, 14.2), (16.95, 8.35), (18.2, 8.35), (18.2, 11.7), (27.85, 11.7), (27.85, 8.35), (29.05, 8.35), (29.05, 14.2), (31.1, 14.2), (31.1, 16.3)]
    hall = foot + ([] if middle == "lifts" else [(27.3, 16.3), (27.3, 14.2), (19.6, 14.2), (19.6, 16.3)]) + [(15.9, 16.3)]
    rooms = {"corridor nw": ("corridor", north), "corridor ne": ("corridor", m(north)), "lift hall": ("lift hall", hall),
             "corridor sw": ("corridor", southw if shut != "sw" else (6.8, 6.35, 19.65, 8.35)), "corridor se": ("corridor", m(southw) if shut != "se" else (27.35, 6.35, 40.5, 8.35)),
             "stair w": ("stair hall", (4.2, 8.35, 8.1, 14.2)), "stair e": ("stair hall", (38.9, 8.35, 42.8, 14.2)),
             "washroom w": ("washroom", (9.0, 8.35, 15.6, 14.2)), "washroom e": ("washroom", (31.4, 8.35, 38.0, 14.2))}
    ways = [("corridor nw", "lift hall", (15.9, 15.25), "fire"), ("corridor ne", "lift hall", (31.1, 15.25), "fire"),
            ("lift hall", "corridor sw", (17.55, 8.35), "door"), ("lift hall", "corridor se", (28.45, 8.35), "door")]
    for x, u, t in (("w", 7.4, 11.15), ("e", 39.6, 35.85)):
        for y, v in (("n", 14.2), ("s", 8.35)):
            ways += [("stair " + x, f"corridor {y}{x}", (u, v), "door"), ("washroom " + x, f"corridor {y}{x}", (t, v), "door")]
    doors = {1: [(3.65, 15.0), (3.65, 7.65), (43.35, 15.0), (43.35, 7.65)], 2: [(u, 16.3) for u in BAYS], 3: [], 4: [], "own": [(29.05, 12.4)]}
    if middle != "lifts":
        doors[2] = doors[2][:5] + doors[2][7:]
        ends = [(19.6, 15.3), (27.3, 15.3)]
        doors[3 if middle == "triples" else 4] += ends if middle == "triples" else ends[:1]
        if middle == "quad":
            doors["second"] = ends[1:]
    if south == "triples":
        doors[3] += [(19.65, 7.2), (27.35, 7.2)]
        doors[2] += [(u, 6.35) for u in BAYS[:5] + BAYS[7:]]
    else:
        rooms["corridor s"] = ("corridor", (19.65, 6.35, 27.35, 8.35))
        ways += [("corridor sw", "corridor s", (19.65, 7.35), "fire"), ("corridor s", "corridor se", (27.35, 7.35), "fire")]
        doors[2] += [(u, 6.35) for u in BAYS]
    if shut == "sw":
        doors[2] = [p for p in doors[2] if p[1] > 10 or p[0] > 12]
        doors[1].remove((3.65, 7.65))
    if shut == "se":                                        # three rooms of one suite instead of the last bays
        doors[2] = [p for p in doors[2] if p[1] > 10 or p[0] < 20]
        doors[1] = [p for p in doors[1] if p[0] < 20]
        doors[3].append((30.8, 6.35))
    return dict(rooms=rooms, ways=ways, stairs={"stair w": ((4.3, 8.5, 6.6, 12.1), "front"), "stair e": ((40.4, 8.5, 42.7, 12.1), "front")},
                lifts=[((u, 9.1, u + 1.75, 11.7), "lift hall") for u in (22.75, 20.85, 24.65)], doors=doors)


CLAFLIN = {"a": west(), "b": west("quad", shut="sw"), "2": west(shut="se")}

SLEEPER_SIZE = (46.43, 22.07)
_turned = lambda s, size: fitted(s, *WEST, onto=size, turn=True)
SLEEPER = {"a": _turned(west(), SLEEPER_SIZE), "b": _turned(west("triples"), SLEEPER_SIZE), "13": _turned(west(south="doubles"), SLEEPER_SIZE)}


def _sleeper_2():
    """The second floor: four rooms for everybody along the street side, homes at the back and in one corner."""
    a = SLEEPER["a"]
    rooms = {"corridor": ("corridor", [(0.35, 14.7), (4.1, 14.7), (4.1, 14.05), (17.5, 14.05), (17.5, 10.64), (18.65, 10.64), (18.65, 14.05), (28.05, 14.05), (28.05, 10.64), (29.3, 10.64), (29.3, 14.05), (30.75, 14.05), (30.75, 15.95), (0.35, 15.95)]),
             "lift hall": ("lift hall", [(8.0, 8.2), (30.4, 8.2), (30.4, 6.2), (34.6, 6.2), (34.6, 10.64), (8.0, 10.64)]), "corridor e": ("corridor", (34.6, 6.2, 46.0, 8.2)),
             "stair e": a["rooms"]["stair e"], "stair w": a["rooms"]["stair w"], "washroom w": ("washroom", (0.35, 8.2, 3.95, 14.7)), "washroom e": ("washroom", (42.4, 8.2, 46.0, 13.9)),
             "lounge w": ("lounge", (0.35, 0.35, 8.0, 8.05)), "lounge": ("lounge", (8.0, 0.35, 27.0, 8.2)), "study": ("study room", (27.0, 0.35, 30.4, 8.2))}
    ways = [("corridor", "lift hall", (18.05, 10.64), "door"), ("corridor", "lift hall", (28.7, 10.64), "door"), ("lift hall", "corridor e", (34.6, 7.2), "fire"),
            ("stair e", "corridor", (7.3, 14.0), "door"), ("stair e", "lift hall", (8.0, 9.2), "door"), ("stair w", "corridor e", (39.1, 8.2), "door"),
            ("washroom w", "corridor", (1.0, 14.7), "door"), ("washroom e", "corridor e", (45.3, 8.2), "door"), ("lounge", "lift hall", (13.9, 8.2), "door"), ("lounge", "lift hall", (16.7, 8.2), "door"),
            ("lounge w", "lounge", (8.0, 4.5), "door"), ("study", "lift hall", (28.4, 8.2), "door")]
    return dict(rooms=rooms, ways=ways, stairs=a["stairs"], lifts=a["lifts"],
                doors={1: [(25.1, 15.95)], 2: [(u, 15.95) for u in (2.4, 6.1, 9.9, 13.7, 17.5, 21.3, 28.8)] + [(u, 6.2) for u in (36.5, 38.9, 44.2)], "own": [(31.7, 10.64)]})


SLEEPER["2"] = _sleeper_2()

RICH_SIZE = (48.0, 24.27)
RICH = {"a": _turned(west(), RICH_SIZE)}


def _rich_2():
    """The second floor, rebuilt: the doors stand in pairs, a step back from the corridor, and all twelve bays of both sides are homes."""
    a = RICH["a"]
    niches = [(2.4, 4.35, (3.4,)), (6.6, 10.0, (7.4, 9.1)), (14.3, 17.8, (15.2, 17.0)), (22.4, 25.7, (23.2, 24.8)), (30.0, 33.6, (31.0, 32.8)), (38.0, 41.5, (38.9, 40.7)), (43.7, 45.7, (44.7,))]
    low, high = [(2.3, 9.0), (2.3, 5.9)], [(0.4, 15.35), (0.4, 17.4)]
    for i, (p, q, _) in enumerate(niches):
        low += ([(p, 6.95), (p, 5.9)] if i else []) + [(q, 5.9)] + ([(q, 6.95)] if i < 6 else [(q, 9.0)])
        high += [(p, 17.4), (p, 18.3), (q, 18.3)] + ([(q, 17.4)] if i < 6 else [(q, 15.35)])
    rooms = {"corridor n": ("corridor", high), "corridor s": ("corridor", low), "stair w": a["rooms"]["stair w"], "stair e": a["rooms"]["stair e"],
             "lift hall": ("lift hall", [(18.6, 9.0), (31.5, 9.0), (31.5, 15.35), (28.9, 15.35), (28.9, 11.7), (19.9, 11.7), (19.9, 15.35), (18.6, 15.35)]),
             "washroom w": ("washroom", (8.9, 9.0, 14.9, 15.35)), "washroom": ("washroom", (15.4, 9.0, 18.4, 12.6)), "washroom e": ("washroom", (32.6, 9.0, 39.0, 15.35))}
    ways = [("corridor s", "lift hall", (u, 9.0), "wide") for u in (20.6, 25.0, 29.4)] + [("corridor n", "lift hall", (30.2, 15.35), "wide"), ("corridor n", "lift hall", (19.25, 15.35), "slim")]
    for key, u in (("stair e", 7.45), ("stair w", 40.45), ("washroom w", 11.1), ("washroom e", 36.9)):
        ways += [(key, "corridor n", (u, 15.35), "door"), (key, "corridor s", (u, 9.0), "door")]
    ways.append(("washroom", "corridor s", (16.9, 9.0), "door"))
    return dict(rooms=rooms, ways=ways, stairs=a["stairs"], lifts=a["lifts"], doors={1: [(3.4, 15.35), (44.9, 9.0)], 2: [(u, v) for v in (5.9, 18.3) for _, _, us in niches for u in us], "own": [(34.8, 9.0)]})


RICH["2"] = _rich_2()
