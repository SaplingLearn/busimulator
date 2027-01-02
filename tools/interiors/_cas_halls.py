"""The lecture halls of cas.py on all floors: their tiers, and what stands in them. Rooms, seats, teaching walls: _cas_plan.py; what they are drawn
with: _cas_halls_kit.py; what is READ about them: refs/survey/cas-inside.md.

READ: the number of seats, how long the boards are and what colour, which way the rows look; red seats with grey shells, green carpet, cream cloth on
the walls and an oak front with a door on each side in 211, the same with brown seats in 313; brown, red and cream seats, two side gangways, lit cloth
panels, a ribbed ceiling and a dark red brown front in B12; curved rows of red seats with beige shells on steps, oak wainscot, white boards and hand
rails in B18; white counters, grey chairs and two screens in B20; grey seats with cream shells, one gangway, plum pilasters with upright lamps, a coved
ceiling with a curved light well and a screen between two columns of boards in 522.
ESTIMATE: every rise and the depth of every row, how many seats stand in which row, the carpets of B12, B20 and 522, which boards have a third
layer, the blinds in 211, where lecterns, loudspeakers, clocks and hand rails are, and all that is written anywhere (invented).
"""
import math

from . import _cas_halls_kit as kit
from ._cas_halls_kit import SLIM, WIDE, Z, bank, blinds, boards, nosings, rail, screen, speaker, spot, stepped, white
from ._cds_kit import face
from ._mesh import Mesh

MATERIALS = kit.MATERIALS
B12, B18, B20, H211, H313, H522 = "lecture hall B12", "lecture hall B18", "case room B20", "lecture hall 211", "lecture hall 313", "lecture hall 522"
LOOK = {H211: dict(floor="cas_halls_green", walls={"left": "arts_oak"}), H313: dict(floor="cas_halls_green", walls={"left": "arts_oak"}),
        B12: dict(floor="cas_halls_brownfloor", ceil="ceiling_white", walls={"right": "cas_halls_front"}),
        B18: dict(floor="cas_halls_dark", wall="arts_white"), B20: dict(floor="cas_halls_dark", wall="arts_white"),
        H522: dict(floor="cas_halls_plumfloor", ceil="ceiling_white")}
OWN_LIGHT = {B12, H522}

ROWS = {}               # hall: [(from, to, y)] of its rows at the middle of the hall, from the front to the back, filled by tiers()
RED, BROWN, GREY, BEIGE = "#a8322e", "#77503a", "#8d9094", "#c8b898"
AISLE = 1.10            # the middle gangway of 211, 313, B20 and 522
SOFFIT, WELL = 6.10, 60.10      # 522: how high its lowered ceiling hangs over the front, and where that ends before the way behind the last row

# the two halls on steps in the basement: (the middle of the circles, v of the first step at the middle, depth of a row, rows, rise)
BOW = (68.44, 1.6)      # B18: rows on circles round this point
B18_ROWS, B18_SEATS = (15.55, 0.98, 6, 0.18), (12, 13, 14, 15, 16, 17)
B20_ROWS, B20_SEATS, TURN = (15.35, 1.15, 5, 0.18), (6, 7, 7, 7, 7), 6.0      # B20: straight halves, each turned this much towards the boards


def parts(K):
    kit.parts(K)


def arc(R, r, n=10):
    """The circle with radius R round BOW from the left wall to the right one."""
    u0, _, u1, _ = r.rect
    a, b = math.asin((u0 - BOW[0]) / R), math.asin((u1 - BOW[0]) / R)
    return [(min(u1, max(u0, BOW[0] + R * math.sin(a + (b - a) * k / n))), BOW[1] + R * math.cos(a + (b - a) * k / n)) for k in range(n + 1)]


def chevron(r, v):
    """A line across B20 through v at the middle, both halves coming forward towards the walls."""
    u0, _, u1, _ = r.rect
    mid, k = (u0 + u1) / 2, math.tan(math.radians(TURN))
    return [(u0, v - (mid - u0) * k), (mid, v), (u1, v - (u1 - mid) * k)]


def tiers(H):
    """The floors of the halls. The doors lead on to them: 522 on the fifth floor and B12 come in behind the last row, at the height of the corridor;
    522 on the fourth floor and all others before the first one. Whatever is changed here, that has to stay."""
    I = H.I
    r = H.r[H522]                                          # from the fourth floor up to the fifth: 14 rows and the way behind them
    y0, y1 = H.LEVEL[3], H.LEVEL[4]
    u0, v0, u1, v1 = r.rect
    mid = (v0 + v1) / 2
    ROWS[r.name] = H.tiers(r, "u", 49.2, 0.80, [y0 + (y1 - y0) * i / 15 for i in range(1, 16)], (v0, v1), [(mid - AISLE / 2, mid + AISLE / 2)], end=u1, edge=r.o["floor"])
    for w in H.b.windows:                                  # the lower windows that the rows have risen over
        if abs(w.facing - 180) < 5 and w.y0 < 15 and w.y1 > 15 and w.u > 56 and w.u < 62.5:
            I.skip_window(w.i, "the last rows of the hall stand before it")
    for name in (H211, H313):
        r = H.r[name]
        u0, v0, u1, v1 = r.rect
        ROWS[name] = H.tiers(r, "u", 38.5, 0.92, [r.y + 0.07 * i for i in range(10)], (v0, v1), end=u1, edge=r.o["floor"])
    r = H.r[B12]                                           # the other way round: the front lies in the east, 0.8 m under the corridor
    u0, v0, u1, v1 = r.rect
    ROWS[r.name] = H.tiers(r, "u", 59.2, -0.95, [r.y + 0.80 * i / 11 for i in range(12)], (v0, v1), end=u0, edge=r.o["floor"])
    for name, (start, pitch, n, rise), across in ((B18, B18_ROWS, lambda r, v: arc(v - BOW[1], r)), (B20, B20_ROWS, chevron)):
        r = H.r[name]
        ROWS[name] = [(start, start + pitch, r.y)]         # the first row stands on the floor
        for i in range(1, n):
            a, y = start + pitch * i, r.y + rise * i
            back = [p for p in reversed(r.ring) if p[1] > 20]
            outer = back if i == n - 1 else across(r, a + pitch)
            inner = across(r, a)
            outer = sorted(outer, reverse=True) if i < n - 1 else [(r.rect[2], back[0][1])] + back[1:-1] + [(r.rect[0], back[-1][1])] if back[0][0] > back[-1][0] else back[::-1]
            I.platform(r, inner + outer, y, r.o["floor"], r.o["floor"])
            ROWS[name].append((a, a + pitch, y))


# ---- the two halls on the avenue ------------------------------------------------------------------------------------------

def avenue(H, name, colour, lessons, slide):
    """211 and 313: ten rows that rise gently, one gangway in the middle, 12 seats in a row and 4 in the first one."""
    I, r, rng = H.I, H.r[name], H.b.rng(name)
    u0, v0, u1, v1 = r.rect
    mid, second = (v0 + v1) / 2, name == H313
    for i, (a, b, y) in enumerate(ROWS[name]):
        for s in (-1, 1):
            n = 2 if i == 0 else 6                         # beside the four in front there is room for wheelchairs
            bank(I, r, rng, "cas_halls_chair", n, a + 0.92 - 0.29, mid + s * (AISLE / 2 + n * WIDE / 2 + 0.02), 270, y, colour, "#a3a6a8" if not second else "#b0aca4")
    for s in (-1, 1):
        H.light_over(I.shut_door(r, "left", at=mid + s * 3.44, w=0.90, h=2.1, leaf="cas_door", frame="cas_teal", style="flush"))
    with I.on_wall(r, "left", mid) as f:
        for x in (-2.84, 2.84):                            # the joints of the oak front
            f.box("cas_base", x - 0.008, 0.02, 0, x + 0.008, r.h - 0.02, 0.004, "-z")
        for s in (-1, 1):
            f.box("cas_base", s * 3.5 - 0.62, 2.70, 0, s * 3.5 + 0.62, 2.712, 0.004, "-z"), speaker(f, s * 2.84, 2.55)
        boards(H, f, rng, 2, 2.54, ((0.86, 0.085), (1.97, 0.04)) if not second else ((0.86, 0.115), (1.52, 0.075), (2.10, 0.035)), lessons)
        if second:                                         # rolled up today
            f.box("plastic_white", -1.6, 3.34, 0.14, 1.6, 3.47, 0.30)
        else:
            screen(H, f, rng, 0, 1.72, 3.34, 2.75, 0.24, *slide)
    for k in range(7):                                     # cream cloth on the corridor's wall, rising with the rows
        u = 39.38 + 1.35 * k
        y = next(y for a, b, y in ROWS[name] if a <= u < b + 1e-6) - r.y
        I.wall_put(r, "cas_halls_panel", "back", u, y=y + 1.15 if not second else y + 1.3, tint="#d9cba6" if not second else ("#d9cba6", "#c9b48c")[k % 2])
    top = ROWS[name][-1][2] - r.y
    for v in (2.1, 3.4, 6.98, 8.28) if not second else (1.9, 3.1, 4.3, 6.08, 7.28, 8.48):
        I.wall_put(r, "cas_halls_panel", "right", v, y=top + 1.15, tint="#d9cba6")
    I.wall_put(r, "clock_wall", "right", mid, y=top + 0.15)
    stepped(H, r, "back", [(a, b, y) for a, b, y in ROWS[name]], 0.0, 0.14, "cas_base", 0.014), stepped(H, r, "right", [(v0, v1, top + r.y)], 0.0, 0.14, "cas_base", 0.014)
    I.wall_put(r, "convector_long" if not second else "radiator_column", "front", 36.59, tint="#d8d2c2"), I.ceil_put(r, "projector", 41.5 if not second else 41.9, mid, 270)
    if not second:
        blinds(H, r, "front", (1.25, 0.9, 0.55, 0.0)), I.put(r, "lectern", 36.55, 3.0, 90, tint="#a87c4e")
        I.put(r, "table_class", 36.5, 5.35, 90)
        I.put(r, "papers", 36.5, 5.05, 80, y=0.745, loose=True), I.put(r, "laptop", 36.47, 5.65, 270, y=0.745, loose=True)
    else:
        I.put(r, "lectern_media", 36.6, 3.1, 90), I.put(r, "table_class", 36.5, 5.9, 90)
        I.put(r, "books_pile", 36.5, 6.2, 20, y=0.745, loose=True)
    I.wall_put(r, "switch_double", "back", 37.75), I.wall_put(r, "extinguisher", "back", 38.2), I.ceil_put(r, "exit_ceiling", 36.5, v1 - 0.55, 0)
    I.put(r, "bin_waste", 35.35, 2.35 if second else 2.5, 0)


# ---- the large hall at the back, fourth and fifth floor ----------------------------------------------------------------------

def large(H):
    I, r, rng = H.I, H.r[H522], H.b.rng(H522)
    u0, v0, u1, v1 = r.rect
    mid, rows = (v0 + v1) / 2, ROWS[H522]
    for a, b, y in rows[:-1]:
        for s in (-1, 1):
            bank(I, r, rng, "cas_halls_chair_grey", 7, b - 0.28, mid + s * (AISLE / 2 + 7 * SLIM / 2 + 0.03), 270, y)
    bank(I, r, rng, "cas_halls_chair_grey", 12, u1 - 0.34, 18.40, 270, rows[-1][2])          # the last twelve, with their backs to the wall
    steps = []
    for a, b, y in rows:                                   # two steps to every row
        for u, h in ((a - 0.80 * 0.42, y - (rows[1][2] - rows[0][2]) / 2), (a, y)):
            steps.append(((u, mid + AISLE / 2 - 0.01), (u, mid - AISLE / 2 + 0.01), h))
    nosings(H, r, steps)
    with I.on_wall(r, "left", mid) as f:
        for s in (-1, 1):                                  # two columns of boards, the screen between them
            boards(H, f, rng, 1, 2.42, ((1.02, 0.085), (2.32, 0.04)), ((("ENERGY", "curve"), (None, "triangle")) if s < 0 else (("ORBITS", "orbit"), (None, None))), x=s * 2.98, h=1.30, sill=1.02)
            f.box("cas_halls_plum", s * 1.70 - 0.05, 0.0, 0, s * 1.70 + 0.05, 5.60, 0.09, "-z"), f.box("cas_halls_plum", s * 4.285 - 0.05, 0.0, 0, s * 4.285 + 0.05, 5.60, 0.09, "-z")
            speaker(f, s * 2.98, 4.15)
        f.box("cas_halls_plum", -4.335, 5.0, 0.0, 4.335, 5.22, 0.11, "-z"), f.box("cas_halls_plum_light", -1.65, 0.16, 0, 1.65, 1.32, 0.03, "-z")
        screen(H, f, rng, 0, 1.72, 4.16, 3.1, 0.14, "LIFE OF A STAR", "curve")
    # plum pilasters with a lamp each, between the windows and, facing them, on the corridor's wall; cloth between those
    for u in (49.16, 52.46, 55.76, 59.06):
        y = next(y for a, b, y in [(u0, 49.2, r.y)] + rows if a <= u < b)
        for wall in ("front", "back"):
            with I.on_wall(r, wall, u, y=y - r.y) as f:
                top = SOFFIT - 0.40 if wall == "front" else r.h
                f.box("cas_halls_plum", -0.30, 0, 0, 0.30, top - (y - r.y), 0.10, "-z"), f.box("cas_halls_plum_light", -0.34, 0.0, 0, 0.34, 0.16, 0.115, "-z")
            I.wall_put(r, "sconce_up", wall, u, y=y - r.y + 0.35, off=0.10, loose=True)
    for u in (50.81, 54.11, 57.41):
        y = next(y for a, b, y in rows if a <= u < b) - r.y
        for d in (-0.62, 0.62):
            I.wall_put(r, "cas_halls_panel", "front", u + d, y=y + 1.25, tint="#cfc6c4")
    stepped(H, r, "front", [(a, min(b, 61.2), y) for a, b, y in rows], 0.0, 0.14, "cas_base", 0.014), stepped(H, r, "back", rows, 0.0, 0.14, "cas_base", 0.014)
    stepped(H, r, "right", [(v0, v1, rows[-1][2])], 0.0, 0.14, "cas_base", 0.014)
    top = rows[-1][2] - r.y
    for v in (14.4, 16.9, 19.4):                           # the wall behind everybody
        I.wall_put(r, "cas_halls_panel", "right", v, y=top + 1.05, tint="#8a7a8c")
    I.wall_put(r, "clock_wall", "right", 18.15, y=top + 0.25)
    vault(H, r)
    I.put(r, "lectern", 47.55, 19.9, 90), I.put(r, "table_class", 47.5, 17.3, 90), I.put(r, "table_class", 47.5, 15.75, 90)
    I.put(r, "globe", 46.55, 21.2, 30), I.put(r, "papers", 47.5, 17.0, 100, y=0.745, loose=True), I.put(r, "laptop", 47.47, 17.55, 270, y=0.745, loose=True)
    I.put(r, "chair_stack", 46.75, 16.55, 90, tint="#5a5560")
    I.wall_put(r, "convector_long", "back", 47.51, tint="#d8d2c2")
    I.wall_put(r, "switch_double", "front", 48.5)
    I.ceil_put(r, "exit_ceiling", 47.4, v0 + 0.62, 0, drop=r.h - 2.75), I.ceil_put(r, "exit_ceiling", 62.02, v0 + 0.6, 0)
    I.ceil_put(r, "projector", 54.0, mid, 270, drop=r.h - SOFFIT)


def vault(H, r):
    """The ceiling of 522: lowered over the rows, curved down to the corridor's wall and up into a well of light before the windows."""
    I, m = H.I, Mesh()
    u0, v0, u1, v1 = r.rect
    lie = [(v0, SOFFIT - 0.42), (v0 + 0.16, SOFFIT - 0.24), (v0 + 0.44, SOFFIT - 0.09), (v0 + 0.90, SOFFIT), (18.90, SOFFIT), (19.42, SOFFIT + 0.06), (19.85, SOFFIT + 0.20), (20.15, SOFFIT + 0.40), (20.30, r.h)]
    for (a, ya), (b, yb) in zip(lie, lie[1:]):
        face(m, "ceiling_white" if b > 19 else "cas_cream", [Z((u0, a), r.y + ya), Z((WELL, a), r.y + ya), Z((WELL, b), r.y + yb), Z((u0, b), r.y + yb)], (0, -1, -0.5 if b > 19 else 0.01))
    for (a, ya), (b, yb) in zip(lie, lie[1:]):             # its end over the last row
        face(m, "ceiling_white", [Z((WELL, a), r.y + ya), Z((WELL, b), r.y + yb), Z((WELL, b), r.y + r.h), Z((WELL, a), r.y + r.h)][:4 if yb < r.h - 0.001 else 3], (1, 0, 0))
    a, b, y = 20.40, 20.68, r.y + r.h - 0.012              # the light in the well
    face(m, "cas_halls_cove", [Z((u0 + 0.3, a), y), Z((WELL - 0.2, a), y), Z((WELL - 0.2, b), y), Z((u0 + 0.3, b), y)], (0, -1, 0))
    for v in (v0 + 0.90, 18.90):                           # a plum line along both edges of the flat part
        m.box("cas_halls_plum", u0, r.y + SOFFIT - 0.012, -(v + 0.025), WELL, r.y + SOFFIT + 0.001, -(v - 0.025))
    I.stair_runs.append((m, (r,)))
    for k in range(6):
        I.light(r, 47.2 + 2.4 * k, 20.9, r.h - 0.35, 1.5)
    for k in range(6):
        for v in (14.9, 16.55, 18.2):
            I.ceil_put(r, "downlight", 46.9 + 2.5 * k, v, 0, drop=r.h - SOFFIT)
            I.light(r, 46.9 + 2.5 * k, v, SOFFIT - 0.5, 0.8)
    for v in (14.6, 17.4, 20.2):
        I.ceil_put(r, "troffer_square", 61.5, v)


# ---- the sloping hall in the basement ------------------------------------------------------------------------------------------

def sloping(H):
    """B12: eleven rows of eleven between two side gangways, looking east."""
    I, r, rng = H.I, H.r[B12], H.b.rng(B12)
    u0, v0, u1, v1 = r.rect
    mid, rows = (v0 + v1) / 2, ROWS[B12]
    for a, b, y in rows[:-1]:
        bank(I, r, rng, "cas_halls_chair_woven", 11, b + 0.30, mid, 90, y)
    with I.on_wall(r, "right", mid) as f:
        boards(H, f, rng, 3, 2.42, ((0.90, 0.085), (2.02, 0.04)), (("LIMITS", "limit"), (None, None), ("WEEK 3", "triangle"), (None, "curve"), (None, None), (None, None)))
        screen(H, f, rng, 0, 2.28, 3.92, 2.9, 0.24, "RATES OF CHANGE", "limit")
        for s in (-1, 1):
            speaker(f, s * 2.35, 3.45)
            f.box("cas_base", s * 3.95 - 0.01, 0.02, 0, s * 3.95 + 0.01, r.h - 0.02, 0.005, "-z")
    for k in range(14):                                    # the ribs
        u = 46.47 + 1.215 * k
        I.item(r, (u - 0.07, v0, r.h - 0.16, u + 0.07, v1, r.h), "cas_halls_rib", solid=False, skip="+y")
    for k in (1, 4, 7, 10, 12):
        for v in (v0 + 2.2, v1 - 2.2):
            I.ceil_put(r, "strip_light_long", 46.47 + 1.215 * (k + 0.5) - 1.215, v)
    level = lambda u: next(y for a, b, y in [(u1, 59.2, r.y)] + rows if b <= u <= a) - r.y
    for k in range(8):                                     # lit cloth on both walls
        for wall in ("front", "back"):
            u = 49.55 + 1.65 * k
            if u < 61.6:
                I.wall_put(r, "cas_halls_panel_lit", wall, u, y=level(u) + 0.95, tint=("#a5473a", "#d3bf96", "#7c5540")[(k + (wall == "back")) % 3])
    way = [(u1, 59.2, r.y)] + rows
    stepped(H, r, "back", [(b, a, y) for a, b, y in way], 0.0, 0.14, "cas_base", 0.014), stepped(H, r, "front", [(max(b, 48.1), a, y) for a, b, y in way], 0.0, 0.14, "cas_base", 0.014)
    stepped(H, r, "left", [(v0, v1, rows[-1][2])], 0.0, 0.14, "cas_base", 0.014)
    for v in (14.6, 16.0, 18.8, 20.2):
        I.wall_put(r, "cas_halls_panel", "left", v, y=0.8 + 1.0, tint=("#7c5540", "#d3bf96")[int(v) % 2])
    I.wall_put(r, "clock_wall", "left", mid, y=0.8 - 0.1)
    for wall, v, out in (("front", v0, 1), ("back", v1, -1)):
        rail(H, r, [(59.0, v, r.y), (49.0, v, r.y + 0.77)], 0.84, (0, out))
    I.put(r, "lectern_media", 61.1, 15.1, 270, tint="#7a4a34"), I.put(r, "table_class", 61.2, 18.0, 90), I.put(r, "chair_stack", 61.95, 18.9, 270, tint="#7c5540")
    I.put(r, "papers", 61.2, 18.3, 95, y=0.745, loose=True), I.put(r, "cup_paper", 61.15, 17.6, 0, y=0.745, loose=True)
    I.put(r, "bin_waste", 62.3, 21.4), I.ceil_put(r, "projector", 55.85, mid, 90)
    I.wall_put(r, "switch_double", "front", 48.35, y=0.8), I.ceil_put(r, "exit_ceiling", 47.1, v0 + 0.6, 0, drop=0.5)
    I.put(r, "bin_recycling", 46.35, 19.6, 90, y=0.8)


# ---- the two halls on steps in the basement -------------------------------------------------------------------------------------

def bowed(H):
    """B18: six curved rows of 12 to 17, a gangway at each end of them."""
    I, r, rng = H.I, H.r[B18], H.b.rng(B18)
    u0, v0, u1, v1 = r.rect
    rows, (start, pitch, n, rise) = ROWS[B18], B18_ROWS
    for (a, b, y), seats in zip(rows, B18_SEATS):
        bank(I, r, rng, "cas_halls_chair_steps", seats, BOW[0], a + 0.68, 0, y, RED, BEIGE, bend=BOW)
    steps = []
    for (a, b, y), seats, before in zip(rows[1:], B18_SEATS[1:], B18_SEATS):
        line, R = arc(a - BOW[1], r), a - BOW[1]
        half = (seats * SLIM / 2 + 0.06) / (R + 0.68)
        for lo, hi in ((u0 + 0.10, BOW[0] - R * math.sin(half)), (BOW[0] + R * math.sin(half), u1 - 0.10)):
            for p, q in zip(line, line[1:]):               # along the edge as it is drawn, in straight pieces
                s, e = max(lo, p[0]), min(hi, q[0])
                if e - s > 0.03:
                    steps.append((*[(u, p[1] + (q[1] - p[1]) * (u - p[0]) / (q[0] - p[0])) for u in (s, e)], y))
    nosings(H, r, steps)
    with I.on_wall(r, "front", 69.50) as f:
        f.box("arts_oak", -4.05, 0.0, 0, 3.90, 0.86, 0.022, "-z"), f.box("arts_oak", -4.05, 0.86, 0, 3.90, 0.895, 0.045, "-z")
        white(H, f, rng, -3.65, 3.65, 0.97, 2.30, 6, (("UNIT 4", None), ("", None), ("TO READ", None), ("", None), ("", "tree"), ("PAGES 60-85", None)))
        screen(H, f, rng, -0.6, 1.62, 3.26, 2.85, 0.20, "HOW CITIES GROW", "bars")
        speaker(f, 2.4, 2.75), speaker(f, -3.4, 2.75)
    for wall in ("left", "right"):
        u = u0 if wall == "left" else u1
        lo = lambda a: BOW[1] + math.sqrt((a - BOW[1]) ** 2 - (u - BOW[0]) ** 2)
        side = [(v0 + 0.02, lo(rows[1][0]), r.y)] + [(lo(a), lo(b) if b < rows[-1][1] else v1, y) for a, b, y in rows[1:]]
        stepped(H, r, wall, side[:1], 0.0, 0.86, "arts_oak", 0.02, "arts_oak"), stepped(H, r, wall, side[1:], 0.0, 0.72, "arts_oak", 0.02, "arts_oak")      # low enough for the rail over its steps
        out = (1 if wall == "left" else -1, 0)
        rail(H, r, [(u + out[0] * 0.02, side[1][0] - 0.25, r.y), (u + out[0] * 0.02, side[-1][0] - 0.1, side[-1][2] - rise)], 1.05, out)
    stepped(H, r, "back", [(u0, u1, rows[-1][2])], 0.0, 0.72, "arts_oak", 0.02, "arts_oak")
    I.put(r, "lectern_media", 71.9, 14.45, 180), I.put(r, "table_class", 69.9, 14.55, 0), I.put(r, "papers", 69.7, 14.55, 10, y=0.745, loose=True)
    I.put(r, "bin_waste", 73.2, 13.45), I.ceil_put(r, "projector", 70.1, 18.1, 0), I.ceil_put(r, "exit_ceiling", 64.6, v0 + 0.6, 0)
    I.wall_put(r, "clock_wall", "left", 15.9, y=0.4), I.wall_put(r, "thermostat", "left", 14.3)
    for v, y in ((17.2, 0.36), (18.9, 0.54), (20.6, 0.72)):
        for wall in ("left", "right"):
            I.wall_put(r, "cas_halls_panel", wall, v, y=y + 1.25, tint=("#b9b2a2", "#9e4038")[v == 18.9])


def case_room(H):
    """B20: long white counters in five rows, each half of them turned a little towards the boards."""
    I, r, rng = H.I, H.r[B20], H.b.rng(B20)
    u0, v0, u1, v1 = r.rect
    mid, rows = (u0 + u1) / 2, ROWS[B20]
    steps, k = [], math.tan(math.radians(TURN))
    for (a, b, y), seats in zip(rows, B20_SEATS):
        for s in (-1, 1):
            half = seats * 0.57 / 2 + 0.03
            at = lambda x, d: (mid + s * (AISLE / 2 + 0.03 + x) * math.cos(math.radians(TURN)), a + d - (AISLE / 2 + 0.03 + x) * k)       # x from the gangway, d behind the edge of the step
            I.put(r, f"cas_halls_table_{seats}", *at(half, 0.27), -s * TURN, y=y - r.y)
            for i in range(seats):
                I.put(r, "cas_halls_chair_case", *at(0.03 + 0.57 * (i + 0.5), 0.80), -s * TURN, y=y - r.y, tint="#7e8288", tint2="#a7aaae")
        if y > r.y + 0.01:
            for p, q in (((mid - AISLE / 2, a - AISLE / 2 * k), (mid, a)), ((mid, a), (mid + AISLE / 2, a - AISLE / 2 * k))):
                steps.append((p, q, y))
    nosings(H, r, steps)
    with I.on_wall(r, "front", 79.44) as f:
        f.box("arts_oak", -3.48, 0.0, 0, 3.45, 0.82, 0.022, "-z"), f.box("arts_oak", -3.48, 0.82, 0, 3.45, 0.855, 0.045, "-z")
        white(H, f, rng, -3.30, 3.30, 0.93, 2.02, 4, (("CASE 7", None), ("FOR", None), ("AGAINST", None), ("", "market")))
        for s, t in ((-1, ("TWO TOWNS", "bars")), (1, ("ONE RIVER", "curve"))):
            screen(H, f, rng, s * 1.72, 2.12, 3.34, 2.10, 0.14, *t, case=0.10)
        speaker(f, 0, 2.62)
    with I.on_wall(r, "right", 14.35) as f:
        white(H, f, rng, -0.95, 0.95, 0.95, 2.05, 1, (("QUESTIONS", "tree"),))
    for wall, u in (("left", u0), ("right", u1)):
        edge = lambda v: v - (mid - u0) * k
        end = v1 if wall == "left" else 21.38
        side = [(v0 + 0.02, edge(rows[1][0]), r.y)] + [(edge(a), edge(b) if b < rows[-1][1] - 0.01 else end, y) for a, b, y in rows[1:]]
        stepped(H, r, wall, side[:1], 0.0, 0.82, "arts_oak", 0.02, "arts_oak"), stepped(H, r, wall, side[1:], 0.0, 0.72, "arts_oak", 0.02, "arts_oak")
    stepped(H, r, "back", [(77.55, u1, rows[-1][2])], 0.0, 0.72, "arts_oak", 0.02, "arts_oak")
    for v, y in ((17.0, 0.36), (18.8, 0.54), (20.3, 0.72)):
        for wall in ("left", "right"):
            I.wall_put(r, "cas_halls_panel", wall, v, y=y + 1.2, tint=("#b9b2a2", "#7f8894")[v == 18.8])
    I.put(r, "lectern_media", 81.35, 14.30, 180), I.put(r, "bin_waste", 82.6, 13.4)
    for s in (-1, 1):
        I.ceil_put(r, "projector", mid + s * 1.72 + 1.1, 16.9, 0)
    I.ceil_put(r, "exit_ceiling", 75.0, v0 + 0.6, 0), I.wall_put(r, "clock_wall", "left", 15.5, y=0.4), I.wall_put(r, "thermostat", "left", 14.2)


def build(H):
    """H: House in cas.py."""
    avenue(H, H211, RED, (("TRADE", "bars"), ("1848", None), (None, None), ("ROUTES", "tree")), ("OLD ROADS", "bars"))
    avenue(H, H313, BROWN, ((None, "cell"), ("PHASE 2", None), ("CELLS", None), (None, None), ("WEEK 9", "cell"), (None, "curve")), ())
    large(H)
    sloping(H)
    bowed(H)
    case_room(H)
