"""The shell of library.py and the rooms round its hall: the Link, the foyer, the pick-up lobby, the small rooms, the north hall with the
reference shelves, the reading room on the river. Sources and what is estimated: refs/survey/library-inside.md."""
import math

from ._builder import seg_dist
from .library import EAST, INNER, HALL, LINK_IN, LOW, MEET, MID, N, NORTH, S, UNION, WEST, WEST_N

LINK_H, FOYER_H = 4.05, 4.7
G = 0.08                                                  # between the walls of two rooms
TEAL, SAGE, RUST, NAVY = "#2f7f86", "#86927f", "#b8622f", "#2d3f5c"
BACKPACKS = ("#28324a", "#6a3038", "#3c4a40", "#303236", "#b0663a")


def side(r, u, v):
    """(edge, its place on the axis the builder asks for) of the wall of r nearest to (u, v)."""
    e = min(range(len(r.ring)), key=lambda e: seg_dist((u, v), *r.edge(e)[:2]))
    d = r.edge(e)[3]
    return e, (u, v)[0 if abs(d[0]) >= abs(d[1]) else 1]


def hang(H, r, part, u, v, y=0.0, **k):
    """On the wall at (u, v), its lower edge y m over the floor (0: as the part is made; many are drawn at the height they hang at)."""
    e, at = side(r, u, v)
    y -= max(0.0, H.I.kit.parts[part].box_[2]) if y else 0.0
    return H.I.wall_put(r, part, e, at, y=y, **k)


def shut(H, r, u, v, sign=None, **k):
    e, at = side(r, u, v)
    return H.I.shut_door(r, e, at, sign=sign, leaf=k.pop("leaf", "mu_oak"), frame="mu_frame", style=k.pop("style", "flush"), **k)


def words(H, r, u, v, y, text, h=0.16, w=3.0, mat="mu_ink", off=0.0):
    H.words(r, *side(r, u, v), y, text, h, w, mat, off)


def board(H, r, u, v, y, w, h, lines, ground="mu_blue", mat="mu_paper"):
    """A sign on a wall: lines of block letters on a coloured board."""
    with H.I.on_wall(r, *side(r, u, v), y) as m:
        m.box(ground, -w / 2, 0, 0, w / 2, h, 0.025, "-z")
        n = len(lines)
        for i, t in enumerate(lines):
            H.I._letters(m, t, 0, h * (n - i - 0.5) / n, 0.025, w * 0.88, h / n * 0.52, 0.009, mat=mat)


def hanging(H, r, u, v, y, text, rot=0.0, w=2.6, ground="mu_paper", mat="mu_ink", top=None):
    """A sign that hangs from the ceiling and is read from both sides."""
    with H.I.frame(r, u, v, rot, y) as m:
        m.box(ground, -w / 2, 0, -0.02, w / 2, 0.36, 0.02)
        for x in (-w / 2 + 0.15, w / 2 - 0.15):
            m.rod("mu_frame", (x, 0.36, 0), (x, (top or r.h) - y, 0), 0.008, 3)
        H.I._letters(m, text, 0, 0.18, 0.02, w * 0.9, 0.17, 0.009, mat=mat)
    with H.I.frame(r, u, v, rot + 180, y) as m:
        H.I._letters(m, text, 0, 0.18, 0.02, w * 0.9, 0.17, 0.009, mat=mat)


def table(H, r, part, u, v, rot, L, D, n, chair, top=0.74, few=0.6, out=0.27, rng=None, sides=(1, -1), skip=(), **k):
    """A table with n chairs on each long side, and what people left on it."""
    I, c, s = H.I, math.cos(math.radians(rot)), math.sin(math.radians(rot))
    P = lambda x, z: (u + x * c + z * s, v + x * s - z * c)
    I.put(r, part, u, v, rot)
    for q in sides:
        for i in range(n):
            if (q, i) in skip:
                continue
            x = L * ((i + 0.5) / n - 0.5) * 0.94
            face = rot + (180 if q > 0 else 0)
            I.put(r, chair, *P(x, q * (D / 2 + out)), face + (rng.uniform(-9, 9) if rng else 0), **k)
            if rng:
                H.stuff(r, rng, *P(x, q * (D / 2 - 0.02)), face, top, few)


def pc(H, r, rng, u, v, rot, chair="chair_task", tint="#3c4046"):
    """Six workstations back to back."""
    I, c, s = H.I, math.cos(math.radians(rot)), math.sin(math.radians(rot))
    P = lambda x, z: (u + x * c + z * s, v + x * s - z * c)
    I.put(r, "mu_table_pc", u, v, rot)
    for q in (1, -1):
        for x in (-1.08, 0.0, 1.08):
            I.put(r, "computer_set", *P(x, q * 0.36), rot + (0 if q > 0 else 180), y=0.735)
            I.put(r, chair, *P(x + rng.uniform(-0.05, 0.05), q * 1.13), rot + (180 if q > 0 else 0) + rng.uniform(-14, 14), tint=tint)


def closed_floors(H, r, u, v, y=1.25):
    """The friendly word beside a stair or a lift."""
    board(H, r, u, v, y, 1.05, 0.56, ("UPPER FLOORS", "CLOSED TODAY", "ENJOY THIS ONE"), "mu_yellow", "mu_ink")


# ---- walls, openings, doors --------------------------------------------------------------------------------------------------------

def shell(H):
    I, b = H.I, H.b
    W, T = WEST, WEST_N
    q0, q1 = LINK_IN
    a, d = H.to(65.2, q0), H.to(65.2, q1)
    e0, e1 = H.to(90.0, q0), H.to(90.0, q1)
    east = lambda p, q: (lambda k: (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k))((W(q[1], -0.1) - p[0]) / (q[0] - p[0]))      # where the Link's wall meets the foyer's
    H.cell("link hall", 0, [a, east(a, e0), east(d, e1), d], h=LINK_H, floor="mu_quarry", wall="mu_green_grey", ceil="mu_white_flat", use="lobby")
    H.cell("foyer", 0, [(W(2.75), 2.75), (23.4, 2.75), (23.4, 19.7), (W(19.7), 19.7)], h=FOYER_H, floor="mu_quarry", wall="mu_brick_dark", ceil="mu_soffit", walls={0: "mu_oak"}, use="lounge")
    H.cell("pick-up lobby", 0, [(W(INNER + 0.05), INNER + 0.05), (15.3, INNER + 0.05), (15.3, 24.3), (W(24.3), 24.3)], walls={1: "mu_brick"}, use="vestibule")
    H.cell("services hall", 0, [(W(24.38), 24.38), (MID[0] - G, 24.38), (MID[0] - G, N), (W(N), N)], h=HALL, walls={0: "mu_brick", 3: "mu_stone"}, use="lobby")
    H.cell("study hall", 0, (MID[0], S, MID[1], N), h=HALL, use="study room")
    H.cell("gallery", 0, [(MID[1] + G, S), (53.0, S), (52.9, 37.75), (EAST(37.75), 37.75), (EAST(N), N), (MID[1] + G, N)], h=HALL, walls={0: "mu_brick", 1: "mu_slate", 2: "mu_slate", 3: "mu_slate"}, use="commons")
    H.cell("lift lobby", 0, (MID[0], 22.6, 19.4, S - G), use="corridor")
    H.cell("help desk", 0, (23.75, INNER, 27.4, S - G), use="office")
    H.cell("court lobby", 0, (27.48, INNER, 33.7, S - G), floor="mu_quarry", walls={1: "mu_brick", 3: "mu_brick"}, use="vestibule")
    H.cell("exhibition room", 0, (39.5, INNER, 53.0, S - G), floor="mu_oak", use="gallery")
    H.cell("print room", 0, (19.3, N + G, 34.2, 60.0), use="print room")
    H.cell("long exhibition room", 0, [(45.9, N + G), (EAST(N + G), N + G), (EAST(73.7), 73.7), (45.9, 73.7)], floor="mu_oak", use="gallery")
    H.cell("reference hall", 0, [(T(N + G), N + G), (19.22, N + G), (19.22, 60.08), (36.7, 60.08), (36.7, 73.7), (18.52, 73.7), (18.52, 76.92), (T(76.92), 76.92)], use="library")
    H.cell("river reading room", 0, [(18.6, 73.78), (33.2, 73.78), (33.2, NORTH), (13.5, NORTH), (13.5, 80.2), (16.2, 80.2), (16.2, 77.0), (18.6, 77.0)], wall="mu_ochre", use="reading room")
    H.cell("tower lobby", 0, [(2.7, 50.7), (T(50.7, -0.1), 50.7), (T(55.6, -0.1), 55.6), (2.7, 55.6)], floor="mu_quarry", use="lift lobby")
    r = H.r

    # one space
    full = lambda p, q: H.join(r[p], r[q], 0.0, HALL)
    full("services hall", "study hall"), full("study hall", "gallery")
    for p in ("services hall", "study hall"):
        H.join(r[p], r["reference hall"], 0.0, LOW - 0.03)

    # open ways
    way = lambda p, q, at, w, h=2.75: I.opening(r[p], r[q], at=at, w=w, h=h, frame="mu_frame")
    way("link hall", "foyer", 15.6, 5.4, 3.2), way("pick-up lobby", "services hall", 11.6, 2.4)
    way("lift lobby", "study hall", 17.6, 2.8), way("help desk", "study hall", 25.6, 3.4), way("court lobby", "study hall", 30.6, 3.6)
    way("tower lobby", "reference hall", 54.0, 1.9, 2.5)

    # doors
    gate = lambda p, q, at, w=1.7, into=None: I.door(r[p], r[q], at=at, w=w, h=2.3, leaf="mu_frame", leaves=2 if w > 1.2 else 1, into=r[into or p], glazed=1.0, frame="mu_frame", style="glass")
    gate("gallery", "exhibition room", 42.4, 1.7, "exhibition room")
    gate("gallery", "long exhibition room", 49.6, 1.7, "long exhibition room"), gate("reference hall", "river reading room", 75.4, 1.7, "river reading room")
    H.glass(r["study hall"], r["print room"], 2.6, [(23.0, 1.7, 2, r["print room"])], only=lambda u, v: v > N - 1, h=2.3)

    # the library's entrance: a tall sheet of glass in an oak frame, two pairs of silver doors in it
    p, q = r["foyer"], r["pick-up lobby"]
    e, f, _, _ = max(H.shared(p, q), key=lambda x: x[3] - x[2])
    t = lambda u: p.edge(e)[0][0] - u                       # along that wall, which runs from east to west
    for u in (11.12, 12.88):
        o = H.cut("door", p, q, e, f, t(u + 0.8), t(u - 0.8), 0.0, 2.3)
        I._case(o, "mu_steel", w=0.05), I._sill(o, "mu_dark"), I._leaves(o, "mu_steel", 2, "left", False, 1.0, "auto", "glass")
    H.pane(H.hole(p, q, e, f, t(13.7), t(10.3), 2.44, LOW - 0.05, "mu_oak"), 0.85, solid=False, dots=False)
    with I.on_wall(p, *side(p, 12.0, 19.7)) as m:
        for x0, x1, y0, y1 in ((-2.0, -1.74, 0, LOW + 0.2), (1.74, 2.0, 0, LOW + 0.2), (-1.74, 1.74, LOW - 0.03, LOW + 0.2)):
            m.box("mu_oak", x0, y0, 0, x1, y1, 0.12, "-z")

    # to the street
    glazed = dict(leaves=2, style="glass", glazed=1.0, frame="mu_frame", leaf="mu_frame")
    I.entry(r["court lobby"], 0, **glazed), I.entry(r["court lobby"], 3, **glazed)
    I.entry(r["tower lobby"], 1, **glazed), I.entry(r["tower lobby"], 2, **glazed)
    H.fronts = []
    if H.link_doors:
        for door in H.link_doors:
            I.entry(r["link hall"], door, **glazed)
            if door.v < 12:
                H.fronts.append(door.u)
    else:                                                  # an older facade without them: three pairs between the columns, as they are drawn
        for u in (79.2, 81.4, 83.5):
            p = H.to(u, q0)
            I.entry(r["link hall"], wall=0, at=p[0], w=1.75, h=2.2, **glazed)
            H.fronts.append(p[0])
    I.link(r["link hall"], UNION, H.to(*MEET), y=0.0, w=3.0, h=2.6, leaf=None, frame="mu_frame")


def closed(H):
    """Stairs, lifts, washrooms, staff rooms: doors that stay shut."""
    r = H.r
    q = r["lift lobby"]
    shut(H, q, 17.0, 22.6, "STAIR"), closed_floors(H, q, 18.35, 22.6)
    lift(H, q, 19.4, 25.1)
    q = r["study hall"]
    shut(H, q, 36.5, N, "STAIR"), closed_floors(H, q, 38.0, N)
    for u in (34.9, 37.6):
        shut(H, q, u, S, "WASHROOM")
    shut(H, r["gallery"], 42.8, N, "STAFF")
    q = r["reference hall"]
    shut(H, q, 36.7, 72.7, "STAFF"), shut(H, q, 12.0, 76.92, "STAFF"), shut(H, r["river reading room"], 33.2, 75.4, "STAFF")
    q = r["tower lobby"]
    shut(H, q, 3.6, 55.6, "STAIR"), shut(H, q, 7.9, 55.6, "WASHROOM"), closed_floors(H, q, 2.7, 53.6)
    lift(H, q, 5.7, 55.6)


def lift(H, r, u, v):
    """A lift's closed doors, its button and its lamp."""
    with H.I.on_wall(r, *side(r, u, v)) as m:
        m.box("mu_frame", -0.66, 0, 0, -0.56, 2.28, 0.05, "-z-y"), m.box("mu_frame", 0.56, 0, 0, 0.66, 2.28, 0.05, "-z-y"), m.box("mu_frame", -0.56, 2.16, 0, 0.56, 2.28, 0.05, "-z")
        for s in (-1, 1):
            a, b = sorted((s * 0.006, s * 0.56))
            m.quad("mu_steel", (a, 0.0, 0.02), (b, 0.0, 0.02), (b, 2.16, 0.02), (a, 2.16, 0.02))
        m.box("mu_steel", 0.80, 1.0, 0, 0.90, 1.24, 0.012, "-z"), m.quad("mu_go", (0.83, 1.13, 0.021), (0.87, 1.13, 0.021), (0.87, 1.17, 0.021), (0.83, 1.17, 0.021))
        H.I._letters(m, "1", 0, 2.22, 0.05, 0.2, 0.07, 0.009, mat="mu_go")
        H.I._letters(m, "RESTING", 0, 1.5, 0.02, 0.6, 0.075, 0.009, mat="mu_ink")


# ---- what stands in them ----------------------------------------------------------------------------------------------------------

def build(H):
    link(H), foyer(H), pickup(H), small(H), exhibitions(H), print_room(H), reference(H), river(H), tower(H)
    for n in ("link hall", "foyer", "pick-up lobby", "lift lobby", "help desk", "court lobby", "print room", "reference hall", "river reading room", "tower lobby"):
        H.strip(H.r[n], 0, 0.1, "mu_dark", 0.014)


def grid(H, r, us, vs, power=1.0, drop=0.0):
    for u in us:
        for v in vs:
            if r.holds((u, v)) and H.I._wall_gap(r, (u, v)) > 0.62:
                H.I.ceil_put(r, "mu_lamp", u, v, drop=drop)
                H.I.light(r, u, v, r.h - drop - 0.5, power)


def span(a, b, step):
    n = max(1, round((b - a) / step))
    return [a + (b - a) * (i + 0.5) / n for i in range(n)]


def link(H):
    """The hall of the Link: pavers, grey beams on a white ceiling, glass on both sides, the stair along the north glass."""
    I, r = H.I, H.r["link hall"]
    at = lambda x, y: H.to(65.2 + x, 23.0 + y)             # metres from its south-west corner
    tilt = math.degrees(math.atan2(at(10, 0)[1] - at(0, 0)[1], at(10, 0)[0] - at(0, 0)[0]))
    wide = 10.4
    for x in (1.7, 5.35, 9.05, 12.75, 16.4, 20.0, 23.45):  # a beam at every column of the outside and between them
        with I.frame(r, *at(x, 0), tilt) as m:
            m.box("mu_green_grey", -0.16, LINK_H - 0.36, -wide + 0.02, 0.16, LINK_H - 0.002, -0.02, "+y")
    for x in (3.5, 7.2, 10.9, 14.6, 18.2, 21.7):
        for y in (1.8, 4.2, 6.6, 9.0):
            if not (y > 8 and 6 < x < 14):
                I.ceil_put(r, "mu_lamp_round", *at(x, y))
        for y in (2.6, 7.6):
            I.light(r, *at(x, y), 3.2, 1.0)
    # the stair to the floor above goes up into its dark well; a chain before the first step
    foot, w, n, go, rise = at(14.4, 8.6), 1.5, 23, 0.29, 0.172
    with I.frame(r, *foot, tilt + 180) as m:                # x: up the stair, to the west; z: to the north glass
        for k in range(n):
            x, y = go * k, rise * (k + 1)
            m.box("mu_top", x - 0.02, y - 0.05, -w / 2, x + go + 0.01, y, w / 2)
        L, H1 = go * n, rise * n
        for s in (-1, 1):
            a, b = sorted((s * w / 2, s * (w / 2 + 0.06)))
            for z, q in ((a, -1), (b, 1)):                 # its strings of dark steel, seen from both sides
                m.quad("mu_dark", *((0, 0, z), (L, H1 - 0.34, z), (L, H1, z), (0, 0.22, z))[::q])
            m.quad("mu_dark", (0, 0.22, b), (L, H1, b), (L, H1, a), (0, 0.22, a)), m.quad("mu_dark", (0, 0, a), (L, H1 - 0.34, a), (L, H1 - 0.34, b), (0, 0, b))
            z = (a + b) / 2
            top = lambda x, h: 0.22 + (H1 - 0.22) * x / L + h
            for h in (0.25, 0.45, 0.65):
                m.rod("mu_steel", (0.05, top(0.05, h), z), (L * (1 - (0.09 + h) / H1), H1 - 0.09, z), 0.012, 4)
            e = L * (1 - 0.95 / H1)
            m.rod("mu_oak", (-0.1, 1.05, z), (e, top(e, 0.86), z), 0.035, 6)
            for k in range(5):
                x = 0.05 + (e - 0.1) * k / 4
                m.rod("mu_dark", (x, top(x, -0.05), z), (x, top(x, 0.84), z), 0.02, 4)
        y = LINK_H - 0.006
        m.quad("mu_dark", (1.9, y, -w / 2 - 0.1), (L + 0.05, y, -w / 2 - 0.1), (L + 0.05, y, w / 2 + 0.1), (1.9, y, w / 2 + 0.1))
        for s in (-1, 1):
            m.rod("mu_steel", (-0.2, 0, s * 0.7), (-0.2, 0.95, s * 0.7), 0.025, 6, True)
        m.rod("mu_red", (-0.2, 0.86, -0.7), (-0.2, 0.86, 0.7), 0.016, 4)
        m.box("mu_yellow", -0.225, 0.42, -0.5, -0.195, 0.82, 0.5)
    with I.frame(r, *at(14.4 + 0.23, 8.6), tilt + 90) as m:
        for i, text in enumerate(("UPPER FLOORS", "CLOSED TODAY", "ENJOY THIS ONE")):
            I._letters(m, text, 0, 0.735 - 0.115 * i, 0, 0.88, 0.075, 0.009, mat="mu_ink")
    I.solid(r, [at(14.7, 7.75), at(14.7, 9.45), at(9.0, 9.45), at(9.0, 7.75)], 0, 2.0)
    I.solid(r, [at(9.0, 7.75), at(9.0, 9.45), at(7.7, 9.45), at(7.7, 7.75)], 1.2, 4.0)
    # by the library's end: low chairs of oak with blue cushions; a screen; mats at the doors
    x, y = 22.0, 1.95
    I.put(r, "table_coffee", *at(x, y), tilt, tint="#c49458")
    for dx, dy, t in ((-1.25, 0.0, 90), (1.25, 0.0, 270), (0.0, 1.1, 0), (0.0, -1.1, 180)):
        I.put(r, "chair_lounge", *at(x + dx, y + dy), t + tilt, tint=NAVY, tint2="#c49458")
    I.put(r, "bench_pad", *at(4.2, 1.7), 180, tint=NAVY), I.put(r, "bench_pad", *at(6.4, 1.7), 180, tint=NAVY)
    I.put(r, "bench_pad", *at(17.4, 8.7), 0, tint=NAVY)
    I.put(r, "bin_recycling", *at(3.0, 9.0), 0), I.put(r, "plant_floor", *at(1.0, 9.4)), I.put(r, "plant_floor", *at(10.6, 1.2))
    p, v = H.fronts, at(16, 0)[1]
    if p:
        H.rug(r, min(p) - 1.1, v + 0.45, max(p) + 1.1, v + 2.6, "mu_dark", 0.1)
    for k, year in enumerate(("2030", "2029", "2028", "2027")):     # cloths over the doors, a class each
        with I.frame(r, *at(12.0 + 2.1 * k, 0.16), tilt + 180) as m:
            m.box(("mu_red", "mu_paper")[k % 2], -0.85, 2.62, -0.01, 0.85, 3.36, 0.01)
            I._letters(m, year, 0, 3.0, 0.01, 1.2, 0.3, 0.009, mat=("mu_paper", "mu_red")[k % 2])
    hang(H, r, "tv_wall_small", WEST(12.2, -0.1), 12.05, 1.5)
    board(H, r, WEST(20.1, -0.1), 20.1, 1.2, 1.5, 0.9, ("QUIET, PLEASE", "READING", "GOING ON"), "mu_yellow", "mu_ink")
    hanging(H, r, *at(20.4, 5.0), 2.98, "LIBRARY", 270, 1.9, "mu_blue", "mu_paper"), hanging(H, r, *at(2.6, 6.0), 2.98, "FOOD HALL", 90, 2.2, "mu_blue", "mu_paper")
    hang(H, r, "noticeboard_large", *at(0, 1.6), 1.0), hang(H, r, "clock_wall", *at(0, 3.4), 2.6)


def foyer(H):
    """The brick hall before the library's doors: dark beams with lit panels between them, notice cases, an oak wall."""
    I, r, rng = H.I, H.r["foyer"], H.b.rng("foyer")
    y = FOYER_H - 0.012
    with I.frame(r, 0, 0) as m:
        for v in span(3.2, 19.4, 2.0):
            for u in span(8.5, 23.0, 1.32):
                m.quad("mu_glow", (u - 0.56, y, -v - 0.6), (u + 0.56, y, -v - 0.6), (u + 0.56, y, -v + 0.6), (u - 0.56, y, -v + 0.6))
            m.box("mu_soffit", 8.1, FOYER_H - 0.3, -v - 1.12, 23.38, FOYER_H - 0.002, -v - 0.88, "+y")
    for v in span(3.2, 19.4, 3.3):
        for u in (10.4, 15.4, 20.4):
            I.light(r, u, v, FOYER_H - 0.6, 1.15)
    for u, v in ((19.4, 5.8), (19.4, 11.4)):               # round low tables with four seats
        I.put(r, "mu_table_round", u, v)
        for k in range(4):
            t = math.radians(45 + 90 * k)
            I.put(r, "mu_seat_round", u + 1.15 * math.sin(t), v - 1.15 * math.cos(t), 45 + 90 * k + 180, tint=(RUST, SAGE)[k % 2], tint2=(SAGE, NAVY)[k % 2])
        if rng.random() < 0.8:
            I.put(r, rng.choice(("books_open", "papers", "cup_paper")), u + 0.2, v + 0.1, rng.uniform(0, 360), y=0.735, loose=True)
    for u in (10.2, 14.4, 18.6):                           # paintings on the oak wall to the avenue
        hang(H, r, "picture_abstract", u, 2.75, 1.35)
    for u, k in ((16.2, 0), (17.9, 1), (19.6, 2), (21.3, 3)):
        hang(H, r, f"mu_vitrine_{k}", u, 19.7, off=0.31)
    H.words(r, *side(r, 18.75, 19.7), 2.62, "NOW ON SHOW", 0.2, 3.2, "mu_paper", 0.006)
    for v in (8.6, 14.4):
        I.put(r, "plant_floor", 22.6, v)
    I.put(r, "bench_pad", 12.4, 3.9, 180, tint=NAVY), I.put(r, "bench_pad", 14.6, 3.9, 180, tint=NAVY)
    H.words(r, *side(r, 12.0, 19.7), LOW + 0.08, "LIBRARY", 0.17, 2.2, "mu_ink", 0.12)
    hang(H, r, "noticeboard", 9.2, 19.7, 1.05), hang(H, r, "clock_wall", 14.7, 19.7, 2.6)


def pickup(H):
    I, r = H.I, H.r["pick-up lobby"]
    grid(H, r, (9.9, 13.6), (22.1,), 1.1)
    for v in (21.2, 22.45):
        hang(H, r, "mu_pickup", 15.3, v)
    words(H, r, 15.3, 21.8, 2.45, "ORDERED BOOKS", 0.14, 2.2, "mu_paper", 0.006)
    board(H, r, 9.0, INNER + 0.05, 1.3, 0.9, 0.7, ("OPEN", "8 TO 24"), "mu_dark")
    I.put(r, "umbrella_stand", 14.9, 23.8)


def small(H):
    I, r = H.I, H.r
    q = r["lift lobby"]
    grid(H, q, (17.6,), (24.6,), 1.2)
    I.put(q, "plant_floor", 16.3, 23.2)
    hang(H, q, "extinguisher_cabinet", MID[0], 24.6, 0.9)

    q = r["help desk"]
    grid(H, q, (25.6,), (21.8, 25.0), 1.1)
    I.put(q, "desk_reception", 25.15, 24.6, 180, tint="#c49458")
    I.put(q, "chair_task", 25.2, 23.55, 180, tint="#3c4046")
    hang(H, q, "whiteboard", 23.75, 23.4, 0.95)
    hang(H, q, "shelf_wall", 27.4, 22.4, 1.2)
    hanging(H, r["study hall"], 25.6, 27.6, 2.9, "COMPUTER HELP", 0, 2.6, top=4.5)

    q = r["court lobby"]
    grid(H, q, (29.0, 32.2), (21.6, 24.8), 1.0)
    H.rug(q, 28.0, 20.3, 33.2, 22.2, "mu_dark", 0.1)
    I.put(q, "plant_floor", 28.0, 23.2), I.put(q, "plant_floor", 33.2, 23.2)
    hang(H, q, "noticeboard_large", 27.48, 24.6, 1.0), hang(H, q, "poster", 33.7, 24.2, 1.2), hang(H, q, "poster", 33.7, 25.2, 1.2)
    for u in (29.05, 30.1, 31.15, 32.2):                   # gates between pillars in the wide way
        I.put(q, "mu_gate", u, 26.05, 0)


def exhibitions(H):
    I = H.I
    q = H.r["exhibition room"]
    grid(H, q, span(40.0, 52.6, 3.1), (21.6, 24.9), 1.2)
    for u in (43.0, 46.4, 49.8):
        I.put(q, "mu_display_case", u, 22.6)
    for v, k in ((21.4, 1), (23.2, 2), (25.0, 3)):
        hang(H, q, f"mu_vitrine_{k}", 39.5, v, off=0.31)
    for u in (45.2, 47.0, 48.8, 50.6):
        hang(H, q, "picture_portrait", u, S - 0.08, 1.45)
    I.put(q, "bench_pad", 47.9, 24.6, 0, tint=RUST)
    H.strip(q, 0, 0.12, "mu_dark", 0.014)

    q = H.r["long exhibition room"]
    grid(H, q, (48.6,), span(53.0, 73.4, 3.0), 1.2)
    for k, v in enumerate((55.2, 58.6, 62.0, 65.4, 68.8)):
        hang(H, q, f"mu_vitrine_{k % 4}", 45.9, v, off=0.31), hang(H, q, f"mu_vitrine_{(k + 2) % 4}", EAST(v), v, off=0.31)
    for v in (56.9, 63.7, 70.5):
        hang(H, q, "picture_abstract", 45.9, v, 1.35), hang(H, q, "picture_abstract", EAST(v), v, 1.35)
    for v in (57.0, 61.2, 69.0):
        I.put(q, "mu_display_case", 48.6, v, 90)
    I.put(q, "bench_pad", 48.6, 65.2, 90, tint=SAGE)
    words(H, q, 48.6, 73.7, 2.85, "WORDS AND CLOTH", 0.26, 3.4, "mu_ink", 0.0), hang(H, q, "picture_set", 48.6, 73.7, 1.2)
    H.strip(q, 0, 0.12, "mu_dark", 0.014)


def print_room(H):
    I, r, rng = H.I, H.r["print room"], H.b.rng("print")
    grid(H, r, span(19.8, 33.8, 3.0), (54.4, 57.8), 1.05)
    for u in (22.0, 23.1, 24.2, 25.3, 26.4):               # the row of copiers
        I.put(r, "mu_copier", u, 59.6, 0)
    I.put(r, "mu_counter", 30.6, 57.6, 0), I.put(r, "mu_counter", 32.7, 57.6, 0)
    I.put(r, "computer_set", 31.2, 57.6, 180, y=1.06), I.put(r, "papers", 30.2, 57.7, 12, y=1.06, loose=True)
    for u in (29.6, 32.4):
        hang(H, r, "shelf_wall", u, 60.0, 1.3)
    I.put(r, "copier", 33.6, 59.3, 0)
    table(H, r, "mu_table_oak", 27.2, 55.3, 0, 2.1, 1.05, 2, "mu_chair", rng=rng)
    hanging(H, r, 31.6, 56.9, 2.7, "PRINT DESK", 0, 2.0)
    hang(H, r, "noticeboard", 19.3, 56.4, 1.0), hang(H, r, "clock_wall", 34.2, 55.4, 2.4), I.put(r, "bin_recycling", 20.0, 59.4, 0)


def reference(H):
    I, r, rng, T = H.I, H.r["reference hall"], H.b.rng("reference"), WEST_N
    grid(H, r, span(9.6, 19.0, 3.1), span(52.8, 76.4, 3.0), 1.0), grid(H, r, span(19.4, 36.4, 3.0), span(60.5, 73.4, 3.1), 1.0)
    for i in range(8):                                     # eight rows of shelves
        for k in range(3):
            I.put(r, "mu_range", 24.1 + 1.74 * i, 64.75 + 2.74 * k, 90)
    for k in range(4):
        I.put(r, "mu_shelf_long", 25.4 + 2.74 * k, 60.45, 180)
        for j in range(3):
            I.put(r, "mu_book_stand", 24.6 + 2.74 * k + 0.7 * j, 60.45, 180 + rng.uniform(-12, 12), y=1.16, tint=rng.choice(("#2f5fa0", "#c2452f", "#e0a83a", "#3c7d5a", "#7a4a86")), loose=True)
    hanging(H, r, 30.2, 62.6, 2.75, "REFERENCE", 0, 2.2)
    for v in (64.6, 67.6, 70.6):                           # tables beside them, green lamps on
        table(H, r, "mu_table_oak", 20.9, v, 0, 2.1, 1.05, 2, "chair_library", rng=rng, few=0.65)
        I.put(r, "lamp_banker", 20.9, v, 0, y=0.742)
    for v in (56.4, 59.2):
        table(H, r, "mu_table_long", 16.0, v, 0, 2.7, 1.1, 3, "mu_chair", rng=rng, few=0.6)
    for v in (62.6, 65.4, 68.2, 71.0):
        table(H, r, "mu_table_oak", 14.6, v, 0, 2.1, 1.05, 2, "chair_library", rng=rng, few=0.6)
        I.put(r, "lamp_banker", 14.6, v, 0, y=0.742)
    for k in range(6):                                     # low chairs along the west glass
        v = 61.4 + 2.05 * k
        I.put(r, "mu_seat_round", T(v) + 1.25, v, 90, tint=(TEAL, RUST)[k % 2], tint2=NAVY)
    for v in (62.42, 66.52, 70.62):
        I.put(r, "mu_table_round", T(v) + 1.3, v)
    hang(H, r, "noticeboard_large", 19.22, 55.0, 1.0), hang(H, r, "picture_abstract", 19.22, 57.6, 1.35), hang(H, r, "clock_wall", 14.4, 76.92, 2.7)
    hanging(H, r, 17.3, 73.0, 2.75, "RIVER READING ROOM", 0, 2.6)
    I.put(r, "bin_recycling", 18.1, 60.8, 90), I.put(r, "plant_palm", 10.4, 76.1), I.put(r, "plant_floor", 36.1, 62.0)
    for k in range(9):                                     # carrels at the quiet end of the shelves
        u = 25.0 + 1.02 * k
        hang(H, r, "carrel", u, 73.7), I.put(r, "chair_library", u, 72.72, 180)
    hang(H, r, "magazine_rack", 22.0, 73.7), hang(H, r, "magazine_rack", 23.1, 73.7)


def river(H):
    I, r, rng = H.I, H.r["river reading room"], H.b.rng("river")
    grid(H, r, span(16.4, 33.0, 3.2), span(74.2, 84.8, 3.4), 1.1)
    for i, u in enumerate((21.6, 24.9, 28.2, 31.2)):
        for v in (77.4, 80.4, 83.0):
            table(H, r, "mu_table_folding", u, v, 0, 1.6, 0.75, 2, "chair_task", rng=rng, few=0.6, out=0.28, tint=TEAL)
    table(H, r, "mu_table_folding", 17.6, 83.0, 0, 1.6, 0.75, 2, "chair_task", rng=rng, few=0.6, out=0.28, tint=TEAL)
    hang(H, r, "whiteboard", 24.0, 73.78, 0.95), hang(H, r, "whiteboard", 27.4, 73.78, 0.95), hang(H, r, "clock_wall", 30.2, 73.78, 2.6)
    board(H, r, 13.5, 82.6, 1.5, 1.3, 0.5, ("SILENT ROOM",), "mu_blue")
    I.put(r, "plant_floor", 14.1, 80.9), I.put(r, "plant_floor", 32.6, 77.2), I.put(r, "whiteboard_mobile", 19.6, 78.6, 90)


def tower(H):
    I, r = H.I, H.r["tower lobby"]
    grid(H, r, (4.6, 7.4), (53.2,), 1.2)
    H.rug(r, 3.2, 51.1, 8.0, 52.6, "mu_dark", 0.1)
    hang(H, r, "fountain", 2.7, 54.9)
    hanging(H, r, 7.9, 54.0, 2.75, "LIBRARY", 270, 1.5, "mu_blue", "mu_paper")
