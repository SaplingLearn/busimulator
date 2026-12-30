"""What every upper floor of questrom.py has at the same place: the corridors, the galleries round the atrium, lift halls, stairs, and
what hangs and shines there. shell() makes the cells, dress() furnishes them. Which floor has what: refs/survey/questrom-inside.md."""
from ._questrom_rooms import N, OUT
from .questrom import H2, LEVEL, ROOM

G2 = H2 - 0.01


def shell(H, n, v0=12.1, west=17.97, alcove=False, south=17.97, straight=False, ends=(97.9, 97.9), east=True):
    """v0: the south corridor's wall towards the avenue; west: where the north corridor begins, south: the south one; alcove: the main stair arrives here;
    straight: the north side is one line at v 31.02; ends: how far east the two galleries go; east: a corridor between them on the east side."""
    cell, k, y = H.cell, n - 1, LEVEL[n - 1]
    t = y + G2
    hall = lambda name, ring, use="concourse", **o: cell(f"{name} {n}", k, ring, use=use, **o)
    ncorr = hall("north corridor", [(west, 28.68), (52.02, 28.68), *([(52.02, 31.02)] if straight else [(52.02, 32.08), (27.12, 32.08), (27.12, 31.02)]), (west, 31.02)])
    scorr = hall("south corridor", (south, v0, 52.02, 15.55))
    stair = [(70.45, 32.08), (70.45, N), (60.85, N), (60.85, 32.08)] if alcove else []
    ngal = hall("north gallery", [(52.1, 22.08), (OUT[0][0], 22.08), *OUT[:5:-1], (OUT[5][0], 24.58), (79.7, 24.58), (79.7, 28.68), (ends[0], 28.68), (ends[0], 31.02), *([] if straight else [(79.68, 31.02), (79.68, 32.08), *stair]), (52.1, 31.02 if straight else 32.08)])
    sgal = hall("south gallery", [(52.1, v0), (ends[1], v0), (ends[1], 15.55), (79.7, 15.55), (79.7, 24.5), (OUT[5][0], 24.5), *OUT[5::-1], (OUT[0][0], 22.0), (52.1, 22.0)])
    ecorr = east and hall("east corridor", (96.98, 15.63, 97.9, 28.6), "corridor")
    passage = hall("passage", (32.55, 15.63, 35.2, 28.6), "corridor")
    lift, wst = hall("west lift hall", (17.97, 15.63, 20.9, 28.6), "lift hall"), hall("west stair", (14.1, 15.7, 17.85, 28.5), "stair", floor="vinyl_grey", ceil="ceiling_white", h=3.45)
    elift, est = hall("east lift hall", (79.82, 17.6, 82.4, 25.9), "lift hall"), hall("east stair", (86.05, 15.63, 88.95, 26.0), "stair", floor="vinyl_grey", ceil="ceiling_white", h=3.45)
    for a, c in ((ncorr, ngal), (scorr, sgal), (passage, ncorr), (passage, scorr), (lift, ncorr), (lift, scorr), *(((ecorr, ngal), (ecorr, sgal)) if east else ())):
        H.join(a, c, y, t)
    e, f, *_ = H.shared(sgal, elift)[0]                      # the broad opening before the east lifts
    v = sgal.edge(e)[0][1]
    H.hole(sgal, elift, e, f, *sorted((abs(20.3 - v), abs(23.1 - v))), y, y + 2.45)
    door = dict(w=1.0, h=2.15, leaf="qu_wood_door", frame="qu_frame", style="vision")
    H.I.door(lift, wst, at=17.2, into=wst, **door), H.I.door(sgal, est, at=87.5, into=est, **door)


def rooms(H, n, plan, kind="classroom", **o):
    for number, rect in plan.items():
        H.cell(f"{kind} {number}", n - 1, rect, **{**dict(use="classroom", floor="qu_carpet", ceil="qu_white", h=ROOM), **o})


def shut(H, n, doors):
    """Doors nobody opens: [(hall, wall, at), ...]."""
    for name, wall, at in doors:
        r = H.r[f"{name} {n}"]
        H.I.shut_door(r, H.side(r, wall[1], wall[0]) if isinstance(wall, tuple) else wall, at=at, w=0.95, h=2.15, leaf="qu_wood_door", frame="qu_frame", style="flush")


def washrooms(H, n):
    """The two washrooms of the core, as on the second floor."""
    from ._questrom_second import washroom
    look = dict(use="washroom", floor="tile_grey", wall="tile_white", ceil="ceiling_white", h=2.6)
    for name, rect, at in ((f"washroom men {n}", (35.35, 22.4, 42.1, 28.5), 27.2), (f"washroom women {n}", (35.35, 15.65, 42.1, 22.28), 17.0)):
        r = H.cell(name, n - 1, rect, **look)
        H.I.door(H.r[f"passage {n}"], r, at=at, w=0.95, h=2.1, leaf="qu_wood_door", frame="qu_frame", style="flush", into=r)
    return lambda: washroom(H, H.r[f"washroom men {n}"], H.r[f"washroom women {n}"])


def dress(H, n, words=(), sheets=(), pictures=(), benches=(), bins=()):
    """Lamps, exit signs, a word at the lifts and stairs; words: (hall, wall, at, text), sheets: (hall, wall, at), pictures: (hall, wall, at,
    part), benches: (hall, u0, u1) along the back wall at v 32.08, bins: (hall, u, v, rot)."""
    from ._mesh import Mesh
    I, y = H.I, LEVEL[n - 1]
    r = lambda name: H.r[f"{name} {n}"]
    where = lambda q, wall: H.side(q, wall[1], wall[0]) if isinstance(wall, tuple) else wall
    west = tuple(19.4 + 3.0 * k for k in range(11))
    for name, us, vs in (("north corridor", (15.8, *west), (29.85,)), ("south corridor", west, (13.8,)), ("passage", (33.9,), (17.0, 19.8, 22.6, 25.4)), ("north gallery", (53.4, 56.4, 59.4, 62.2, 65.8, 69.4, 72.4, 75.4, 78.3, 81.4, 84.4, 87.4, 90.4, 93.4, 96.4), (30.2,)),
                         ("north gallery", (53.4, 78.3), (23.6, 26.8)), ("north gallery", (62.0, 69.6), (33.6, 36.6, 39.3)), ("south gallery", (53.4, 56.4, 59.4, 62.4, 65.8, 69.2, 72.4, 75.4, 78.3, 81.4, 84.4, 87.4, 90.4, 93.4, 96.4), (13.8,)),
                         ("south gallery", (53.4, 78.3), (17.2, 20.2)), ("west lift hall", (19.4,), (17.0, 20.2, 23.4, 26.6)), ("east lift hall", (81.1,), (18.8, 21.7, 24.6)), ("east corridor", (97.44,), (17.4, 20.6, 23.8, 27.0))):
        if f"{name} {n}" in H.r:
            H.lamps(r(name), us, vs, 0.75)
    for name, u, v, rot in (("south gallery", 86.6, 13.9, 90), ("west lift hall", 19.4, 18.6, 0)):
        I.ceil_put(r(name), "exit_ceiling", u, v, rot)
    for name, wall, at, text in (("south gallery", "right", 21.7, "EAST ELEVATORS"), ("west lift hall", "right", 22.0, "WEST ELEVATORS"), ("passage", "right", 26.2, "MEN"), ("passage", "right", 18.2, "WOMEN"), *words):
        q = r(name)
        H.words(q, H.side(q, 79.7) if text == "EAST ELEVATORS" else where(q, wall), at, 2.58 if text == "EAST ELEVATORS" else 2.42, text, 0.12, 3.0, "qu_ink")
    H.words(r("west lift hall"), "left", 22.0, 1.5, str(n), 0.7, 1.2, "qu_wood")
    for name, wall, at in sheets:
        I.wall_put(r(name), "qu_sheets", where(r(name), wall), at)
    for name, wall, at, part in pictures:
        I.wall_put(r(name), part, where(r(name), wall), at, y=0.12, **({"tint": "#7a2c34"} if part == "poster" else {}))
    for name, u, v, rot in bins:
        I.put(r(name), "bin_recycling", u, v, rot)
    m = Mesh()
    for name, u0, u1 in benches:
        H.block(m, "qu_wood", u0, 31.60, y + 0.38, u1, 32.07, y + 0.45, "-z"), H.block(m, "qu_wood", u0, 31.70, y, u1, 32.07, y + 0.38, "-z"), H.block(m, "qu_wood", u0, 32.0, y + 0.45, u1, 32.07, y + 0.86, "-z")
        I.solid(r(name), (u0, 31.62, u1, 32.07), 0, 0.86)
    if benches:
        I.stair_runs.append((m, (r("north gallery"), r("north corridor"))))
