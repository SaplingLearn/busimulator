"""The rooms of west_dining.py. Places that no source gives are estimates, see refs/survey/west-dining.md."""
import math

from ._builder import rot_of, seg_dist
from ._mesh import convex
from .west_dining import BOWL, DROP, HIGH, IN, OLIVE, STEEL, TOPS, WEATHER, Plan, cross_at, panes

FIELD = 3.55                                             # the line of the stone columns and of the low partition
ORANGE, BROWN = "#9e5830", "#5c3e2e"
BAY_S, BAY_N = 3.94, 3.863                               # one bay of the window strips
EDGES_S = [3.80 + BAY_S * k for k in range(11)]          # between the bays of the south hall, from its east end
EDGES_N = [4.07 + BAY_N * k for k in range(7)]           # and of the middle hall, from the link


# ---- the walls -------------------------------------------------------------------------------------------------------

def shell(H):
    I, b, N, S, L = H.I, H.b, H.N, H.S, H.L
    halls = dict(floor="wd_carpet", wall="wd_taupe", ceil="wd_cream", use="dining hall", window_trim=None)
    H.cell("window hall", 0, (0.35, IN, 30.9, 11.5), **halls)
    H.cell("south dining hall", 0, S.ring([(0.4, IN), (46.8, IN), (46.8, 12.2), (0.4, 12.2), (0.4, 4.8), (3.8, 4.8), (3.8, 1.7), (0.4, 1.7)]), **halls)
    H.cell("round hall", 0, [*H.curve, (H.nx, 3.95), S.p(H.sx, 4.15)], h=BOWL, **halls)
    wall = lambda y: (cross_at(L.p(0, y), L.ex, S.p(H.sx, 0), S.ey), cross_at(L.p(0, y), L.ex, (H.nx, 0), (0, 1)))
    a, z = wall(0.25), wall(9.2)
    H.cell("servery", 0, [a[0], a[1], z[1], z[0]], floor="wd_floor", wall="wd_taupe", ceil="wd_cream", use="dining hall")
    H.cell("pantry", 0, S.ring((0.4, 1.95, 3.55, 4.55)), floor="wd_floor_dark", wall="wd_tile_white", ceil="wd_cream", h=2.7, use="store")
    H.cell("west lobby", 0, (31.15, IN, 34.85, 8.4), floor="wd_floor_dark", wall="wd_cream", ceil="wd_cream", use="lobby")
    H.cell("south lobby", 0, S.ring((0.4, 12.45, 17.4, 22.25)), floor="wd_floor_dark", wall="wd_cream", ceil="wd_cream", use="lobby")
    H.cell("porch", 0, S.ring((-3.75, 16.9, 0.15, 20.55)), floor="wd_mat", wall="wd_cherry", ceil="wd_cream", h=2.75, use="porch")
    for n, y0, y1 in ((1, 12.45, 17.2), (2, 17.45, 22.25)):
        H.cell(f"washroom {n}", 0, S.ring((17.65, y0, 24.4, y1)), floor="wd_floor_dark", wall="wd_tile_white", ceil="wd_cream", h=2.7, use="washroom")
    r = H.r

    # glass: the drawn windows of these rooms; every other one belongs to a home or to the closed shop
    ours = {20384 + k for k in range(12)} | {w.i for w in H.glass_link if w.i != 10000} | {384 + k for k in range(8)}
    for w in b.windows:
        if w.i not in ours:
            I.skip_window(w.i, "homes, the shop, a door that is drawn as glass, or the first pane of the link, which stands behind the south hall's corner")
        elif w.i >= 20000 or w.i < 10000:
            I.window(w.i, draw=panes(5, 5, "wd_cream", 0.34))
        else:
            I.window(w.i, draw=panes(2, 6, "wd_white"))

    # the ways in
    e, at = side(r["west lobby"], N, 32.1, IN)
    for u in (32.08, 34.0):
        I.entry(r["west lobby"], wall=e, at=u, w=1.66, h=2.3, leaves=2, style="glass", glazed=1.0, frame="wd_white", leaf="wd_white")
    e, at = side(r["porch"], S, -3.75, 18.72)
    I.entry(r["porch"], wall=e, at=at, w=1.9, h=2.35, leaves=2, style="glass", glazed=1.0, frame="aluminium", leaf="aluminium")
    H.gates(r["south lobby"], r["porch"], S.p(0.3, 17.75), S.p(0.3, 19.65), "aluminium", "aluminium", into=r["south lobby"], h=2.3)
    H.way(r["south dining hall"], r["south lobby"], S.p(10.0, 12.3), S.p(16.2, 12.3), 2.62)
    H.gates(r["window hall"], r["west lobby"], (31.0, 5.3), (31.0, 7.1), "wd_maple", "wd_maple", into=r["window hall"])
    H.gates(r["south dining hall"], r["pantry"], S.p(3.7, 2.7), S.p(3.7, 3.65), "aluminium", "aluminium", leaves=1, into=r["pantry"])
    H.gates(r["south lobby"], r["washroom 1"], S.p(17.5, 13.1), S.p(17.5, 14.0), "wd_maple", "wd_maple", leaves=1, into=r["washroom 1"], style="flush", glazed=0)
    H.gates(r["south lobby"], r["washroom 2"], S.p(17.5, 20.7), S.p(17.5, 21.6), "wd_maple", "wd_maple", leaves=1, into=r["washroom 2"], style="flush", glazed=0)

    # where the three buildings run into one another
    H.way(r["south dining hall"], r["round hall"], S.p(46.9, 0.2), S.p(46.9, 3.5), 2.85)
    H.way(r["south dining hall"], r["servery"], S.p(46.9, 4.8), S.p(46.9, 8.3), DROP - 0.03)
    H.way(r["window hall"], r["round hall"], (0.2, 0.4), (0.2, 3.2), 2.85)
    H.way(r["window hall"], r["servery"], (0.2, 4.6), (0.2, 7.4), DROP - 0.03)
    for x0, x1, low in EDGE:
        H.way(r["round hall"], r["servery"], L.p(x0, 0.12), L.p(x1, 0.12), DROP - 0.03, "wd_white" if not low else "wd_maple", 1.08 if low else 0.0)


# the inner edge of the bowl, along L: wide holes between white piers, every other one over a low partition
EDGE = [(1.0, 4.4, False), (5.1, 9.3, True), (10.0, 12.6, False), (13.3, 17.5, True), (18.2, 20.2, False), (20.9, 24.4, True)]


def side(r, P, x, y):
    """(edge, its place on the axis the builder asks for) of the wall of r nearest to a place of plan P."""
    q = P.p(x, y)
    e = min(range(len(r.ring)), key=lambda e: seg_dist(q, *r.edge(e)[:2]))
    d = r.edge(e)[3]
    return e, q[0 if abs(d[0]) >= abs(d[1]) else 1]


def on_wall(H, r, P, part, x, y, h=0.0, **k):
    e, at = side(r, P, x, y)
    return H.I.wall_put(r, part, e, at, y=h, **k)


def shut(H, r, P, x, y, **k):
    e, at = side(r, P, x, y)
    return H.I.shut_door(r, e, at, **k)


# ---- floors, ceilings, walls in pieces -------------------------------------------------------------------------------

def dark_ceiling(H, r, P, ring, rect, step=1.2):
    """A field of dark tiles between dark bars, hung a little lower, in a cream edge. ring: its outline; rect: the tiles."""
    x0, y0, x1, y1 = rect
    with P.draw(r) as m:
        m.prism("wd_cream", [(x, -y) for x, y in ring], DROP, r.h - 0.002)
        lines = [((x0 + step * k, y0), (x0 + step * k + 0.03, y1)) for k in range(int((x1 - x0) / step) + 1)]
        lines += [((x0, y0 + 0.6 * k), (x1, y0 + 0.6 * k + 0.03)) for k in range(int((y1 - y0) / 0.6) + 1)]
        for (a, c), (d, e) in lines:
            m.quad("wd_tbar", (a, DROP - 0.012, -e), (d, DROP - 0.012, -e), (d, DROP - 0.012, -c), (a, DROP - 0.012, -c))
    P.flat(r, "wd_dark", [(x0, y0), (x1, y0), (x1, y1), (x0, y1)], DROP - 0.006, up=False)


def spots(H, r, P, xs, ys, low=False):
    for x in xs:
        for y in ys:
            if r.holds(P.p(x, y)) and H.I._wall_gap(r, P.p(x, y)) > 0.3:
                P.ceil(r, "wd_spot", x, y, drop=r.h - DROP + 0.013 if low else 0.0)


def tiled(H, r, P, x0, x1, y, h1=1.75):
    """White tile along a wall that runs along x at y, seen from -y: black lines, a terracotta course."""
    with P.draw(r) as m:
        for mat, a, c in (("wd_tile_white", 0.0, h1 - 0.25), ("wd_liner", h1 - 0.25, h1 - 0.21), ("wd_terra_line", h1 - 0.21, h1 - 0.06), ("wd_liner", h1 - 0.06, h1)):
            m.box(mat, x0, a, -y, x1, c, -y + 0.012, "-z-y" + ("+y" if c < h1 else ""))


def stripes(H, r, P, xs, y0, y1, w=0.45, mat="wd_floor_dark", h=0.012):
    for x in xs:
        P.flat(r, mat, [(x - w / 2, y0), (x + w / 2, y0), (x + w / 2, y1), (x - w / 2, y1)], h)


def partition(H, r, P, x0, x1, y, wave=0.0, mat="wd_maple", lamps=True, h=1.0):
    """The low wall between the window strip and the aisle; wave: how far it swings out."""
    n = 6 if wave else 1
    at = lambda t: (x0 + (x1 - x0) * t, y + wave * math.sin(math.pi * t))
    for k in range(n):
        a, c = at(k / n), at((k + 1) / n)
        ring = [(a[0], a[1] - 0.06), (c[0], c[1] - 0.06), (c[0], c[1] + 0.06), (a[0], a[1] + 0.06)]
        with P.draw(r) as m:
            q = [(x, -v) for x, v in ring]
            m.prism(mat, q, 0.10, h, caps=False)
            m.prism("wd_black", [(x, -v) for x, v in ring], 0.0, 0.10, caps=False)
            if mat == "wd_maple":
                m.prism("wd_black", [(x, -v) for x, v in ((a[0], a[1] - 0.064), (c[0], c[1] - 0.064), (c[0], c[1] + 0.064), (a[0], a[1] + 0.064))], h - 0.24, h - 0.20, caps=False)
            m.prism("wd_cherry", [(x, -v) for x, v in ((a[0], a[1] - 0.10), (c[0], c[1] - 0.10), (c[0], c[1] + 0.10), (a[0], a[1] + 0.10))], h, h + 0.04)
        H.I.solid(r, P.ring(ring), 0.0, h + 0.04)
    if lamps:
        for t in (0.28, 0.72):
            P.on(r, "wd_lamp_low", *at(t), h + 0.04)


# ---- seats -----------------------------------------------------------------------------------------------------------

def table(H, r, P, x, y, rot=0.0, part="wd_table", seats=4, tint=None):
    """A table with its chairs. rot 0: one sits before and behind it, 90: left and right."""
    g = H.rng
    P.put(r, part, x, y, rot, tint=tint or g.choice(TOPS))
    f = math.radians(rot)
    c, s = math.cos(f), math.sin(f)
    for side_ in (-1, 1):
        for t in ((-0.28, 0.28) if seats == 4 else (0.0,)):
            d = side_ * (0.61 if part == "wd_table" else 0.57)
            a = g.uniform(-5, 5) if g.random() < 0.3 else 0.0
            P.put(r, "wd_chair", x + c * t - s * d, y + s * t + c * d, rot + (0 if side_ > 0 else 180) + a)


def round_table(H, r, P, x, y, turn=45.0, tint=None):
    P.put(r, "wd_table_round", x, y, turn, tint=tint or H.rng.choice(TOPS))
    for k in range(4):
        a = math.radians(turn + 90 * k)
        P.put(r, "wd_chair", x + 0.74 * math.sin(a), y - 0.74 * math.cos(a), turn + 90 * k + 180)


def booth(H, r, P, x, y, rot=0.0, tint=ORANGE):
    """Two benches with a table between: rot 0, they face each other along x."""
    f = math.radians(rot)
    c, s = math.cos(f), math.sin(f)
    P.put(r, "wd_table", x, y, rot + 90, tint="#8a6a50")
    for k in (-1, 1):
        P.put(r, "wd_bench", x + c * 0.70 * k, y + s * 0.70 * k, rot + (270 if k > 0 else 90), tint=tint)


def meal(H, r, P, x, y):
    if H.rng.random() < 0.16:
        P.on(r, "tray_meal", x + 0.2, y + 0.16, 0.742, H.rng.choice((0, 90, 180)), tint="#8a6a50")


# ---- counters --------------------------------------------------------------------------------------------------------

def sign(H, r, P, text, x, y, w=None, h=2.62):
    """A board under the edge of the dark ceiling, words of the trade."""
    w = w or 0.14 * len(text) + 0.5
    P.box(r, "wd_cherry", x - w / 2, y, h - 0.21, x + w / 2, y + 0.06, DROP - 0.012, solid=False)
    P.words(r, text, x, y - 0.004, h, w - 0.2, 0.17, mat="wd_sign")


def counter(H, r, P, x0, x1, y, d=0.8, h=0.92, front="wd_olive", panels=True, glass=False):
    """A built counter: beadboard, panels of weathered wood in mustard frames, a dark stone top. Guests stand at y."""
    P.box(r, "wd_black", x0 + 0.04, y + 0.06, 0, x1 - 0.04, y + d - 0.02, 0.10, solid=False, skip="+y")
    P.box(r, front, x0, y, 0.10, x1, y + d, h - 0.04, skip="+y")
    P.box(r, "wd_granite", x0 - 0.03, y - 0.05, h - 0.04, x1 + 0.03, y + d + 0.02, h, solid=False)
    n = max(1, round((x1 - x0) / 1.5))
    with P.draw(r) as m:
        if panels:
            for k in range(n):
                a = x0 + (x1 - x0) * (k + 0.5) / n
                m.box("wd_mustard" if k % 2 else "wd_liner", a - 0.40, 0.22, -y, a + 0.40, 0.76, -y + 0.012, "-z")
                m.box("wd_mosaic" if k % 2 else "wd_weather", a - 0.35, 0.27, -y + 0.012, a + 0.35, 0.71, -y + 0.018, "-z")
        if glass:
            for k in range(n + 1):
                a = x0 + 0.05 + (x1 - x0 - 0.1) * k / n
                m.box(STEEL, a - 0.015, h, -y - 0.12, a + 0.015, h + 0.46, -y - 0.09, "-y")
            m.sheet("glass", (x0 + 0.03, h + 0.14, -y - 0.04), (x1 - 0.03, h + 0.14, -y - 0.04), (x1 - 0.03, h + 0.46, -y - 0.14), (x0 + 0.03, h + 0.46, -y - 0.14))
            m.box("glass", x0 + 0.03, h + 0.46, -y - 0.42, x1 - 0.03, h + 0.47, -y - 0.10)
    return h


def pier(H, r, P, x, y0, y1, w=0.5, mat=STEEL):
    P.box(r, mat, x - w / 2, y0, 0, x + w / 2, y1, r.h - 0.002)


def hood(H, r, P, x, y, w, d, mat="wd_copper", low=2.05, oval=True):
    """The big hood of an open kitchen: copper with black bands, its top under the ceiling."""
    n = 20 if oval else 4
    ring = lambda k: [((x + w / 2 * k * math.cos(2 * math.pi * i / n)), -(y + d / 2 * k * math.sin(2 * math.pi * i / n))) for i in range(n)] if oval else \
        [(x - w / 2 * k, -(y - d / 2 * k)), (x + w / 2 * k, -(y - d / 2 * k)), (x + w / 2 * k, -(y + d / 2 * k)), (x - w / 2 * k, -(y + d / 2 * k))]
    with P.draw(r) as m:
        m.prism(mat, ring(1.0), low, DROP - 0.01)
        for a, c in ((low - 0.005, low + 0.07), (DROP - 0.16, DROP - 0.10)):
            m.prism("wd_black", ring(1.012), a, c, caps=False)
        m.box("wd_glow", x - w * 0.28, low - 0.012, -y - 0.10, x + w * 0.28, low - 0.004, -y + 0.10, "+y")
    H.I.light(r, *P.p(x, y), low - 0.15, 0.9)


def drops(H, r, P, xs, y):
    for x in xs:
        P.ceil(r, "wd_drop", x, y, drop=r.h - DROP + 0.012)


# ---- the middle hall ---------------------------------------------------------------------------------------------------

def strip(H, r, P, edges, full, less=()):
    """The strip along the windows: carpet, two rows of tables, drum lamps, stone columns at the line of the partition. less: one
    table of a row is left out, for the way into the next hall."""
    I = H.I
    for e in edges:
        P.put(r, "wd_stone_column", e, FIELD, 0)
        P.flat(r, "wd_carpet_line", [(e - 0.12, IN + 0.02), (e + 0.12, IN + 0.02), (e + 0.12, FIELD - 0.5), (e - 0.12, FIELD - 0.5)], 0.008)
    for c in full:
        for k in (-1, 1):
            for y in (-0.62, 1.72):
                x = c + k * 0.965
                if any(abs(x - q) < 0.5 for q in less):
                    continue
                table(H, r, P, x, y, 90)
                meal(H, r, P, x, y)
    for k, c in enumerate(full):
        P.ceil(r, "wd_drum", c, 0.6)
    spots(H, r, P, full, (2.75,))


def north(H):
    I, N, r = H.I, H.N, H.r["window hall"]
    mids = [(a + c) / 2 for a, c in zip(EDGES_N, EDGES_N[1:])]
    strip(H, r, N, EDGES_N, [2.2, *mids], (1.23,))
    # its far end: orange and cherry panels, brown booths before them
    with N.draw(r) as m:
        for k in range(4):
            y0, y1 = IN + 0.02 + 1.3 * k, IN + 1.30 + 1.3 * k
            m.box("wd_cherry" if k % 2 else "wd_maple", 30.86, 0.12, -y1, 30.9, 2.9, -y0, "+x")
    booth(H, r, N, 29.75, -0.75, 90, BROWN)
    booth(H, r, N, 29.75, 1.30, 90, BROWN)
    N.ceil(r, "wd_drum", 29.2, 0.6)
    for k, (a, c) in enumerate(zip(EDGES_N, EDGES_N[1:])):
        if k % 3 != 2:                                   # every third bay is a way through
            partition(H, r, N, a + 0.5, c - 0.5, FIELD, 0.34 if k % 2 else 0.22)
    # aisle and servery: tile, dark stripes from the columns, a sweep of terracotta
    N.flat(r, "wd_floor", [(0.36, 4.1), (30.89, 4.1), (30.89, 11.49), (0.36, 11.49)], 0.006)
    stripes(H, r, N, EDGES_N, 4.1, 7.8)
    with N.draw(r) as m:
        for k in range(24):
            a, c = [(0.4 + 30.4 * t / 24, 7.05 + 0.32 * math.sin(t * 0.8)) for t in (k, k + 1)]
            m.quad("wd_floor_terra", (a[0], 0.010, -a[1] - 0.3), (a[0], 0.010, -a[1] + 0.3), (c[0], 0.010, -c[1] + 0.3), (c[0], 0.010, -c[1] - 0.3))
    dark_ceiling(H, r, N, [(0.4, 4.15), *[(0.4 + 30.4 * k / 16, 4.15 + 0.35 * math.sin(math.pi * k / 4) ** 2) for k in range(1, 16)], (30.8, 4.15), (30.8, 11.45), (0.4, 11.45)], (0.9, 4.85, 30.5, 11.2))
    spots(H, r, N, [1.9 + 2.4 * k for k in range(12)], (5.6, 9.6), low=True)

    y, back = 7.9, 11.5
    tiled(H, r, N, 0.4, 30.85, back, 1.75)
    # deli
    counter(H, r, N, 1.2, 5.6, y, glass=True)
    sign(H, r, N, "DELI", 3.4, y)
    N.on(r, "wd_bread_board", 1.95, y + 0.48, 0.92, 0)
    for k in range(3):
        N.on(r, ("wd_cold_pans", "wd_cold_pans", "wd_bread_board")[k], 3.15 + 0.95 * k, y + 0.42, 0.92, 0)
    on_wall(H, r, N, "fridge_reach", 1.6, back)
    N.put(r, "table_prep", 4.2, 11.05, 0)
    # pizza: the oven, pies on the counter
    counter(H, r, N, 7.0, 12.4, y, glass=True)
    sign(H, r, N, "PIZZA", 9.7, y)
    for x in (8.0, 9.7, 11.4):
        N.on(r, "wd_pizzas", x, y + 0.42, 0.92, 0)
    for x in (8.3, 9.9):
        on_wall(H, r, N, "oven_pizza", x, back)
    N.put(r, "table_prep", 11.8, 11.05, 0)
    I.light(r, *N.p(9.1, 10.2), 1.9, 0.5)
    # pasta
    N.put(r, "counter_hot", 15.0, y + 0.4, 0, tint=OLIVE)
    counter(H, r, N, 16.4, 18.4, y, glass=True)
    N.on(r, "wd_soup", 17.4, y + 0.42, 0.92, 0)
    sign(H, r, N, "PASTA", 15.6, y)
    on_wall(H, r, N, "wd_range", 15.4, back)
    on_wall(H, r, N, "wd_range", 16.4, back)
    hood(H, r, N, 15.9, 10.9, 2.4, 1.1, STEEL, 2.05, False)
    # halal
    N.put(r, "counter_hot", 21.0, y + 0.4, 0, tint=OLIVE)
    counter(H, r, N, 22.4, 23.7, y, glass=True)
    N.on(r, "wd_cold_pans", 23.05, y + 0.42, 0.92, 0)
    sign(H, r, N, "HALAL", 21.6, y)
    on_wall(H, r, N, "wd_range", 21.0, back)
    on_wall(H, r, N, "fridge_reach", 22.7, back)
    hood(H, r, N, 21.0, 10.9, 1.5, 1.1, STEEL, 2.05, False)
    # the grill at the far end, under copper
    counter(H, r, N, 25.0, 27.4, y, glass=True, front="wd_weather")
    N.put(r, "counter_hot", 28.75, y + 0.4, 0, tint=WEATHER)
    sign(H, r, N, "GRILL", 27.5, y)
    N.on(r, "wd_buns", 25.8, y + 0.42, 0.92, 0)
    N.on(r, "wd_buns", 26.8, y + 0.42, 0.92, 0)
    for k in range(2):
        on_wall(H, r, N, "wd_griddle", 26.2 + 1.3 * k, back)
    for k in range(2):
        on_wall(H, r, N, "fryer", 28.4 + 0.45 * k, back)
    hood(H, r, N, 27.3, 10.6, 5.0, 1.7)
    for x in (6.3, 13.0, 19.4, 24.35):
        pier(H, r, N, x, 10.5, back - 0.02, 0.46)
    shut(H, r, N, 5.6, back, leaf="door_steel", frame=STEEL, w=0.8)
    shut(H, r, N, 18.3, back, leaf="door_steel", frame=STEEL, w=0.8)
    drops(H, r, N, [1.8 + 1.1 * k for k in range(4)] + [7.6 + 1.05 * k for k in range(5)], y + 0.1)
    # high tables near the end, bins, exit
    for x in (25.4, 28.0):
        N.put(r, "wd_table_bar", x, 4.95, 0, tint="#8a6a50")
        for a in (0, 120, 240):
            t = math.radians(a)
            N.put(r, "wd_stool", x + 0.52 * math.cos(t), 4.95 + 0.52 * math.sin(t))
    N.ceil(r, "exit_ceiling", 30.2, 6.2, 270, drop=r.h - DROP + 0.012)
    on_wall(H, r, N, "extinguisher_cabinet", 30.9, 4.6)
    N.put(r, "high_chair", 0.75, 3.95, 90)


# ---- the bowl ----------------------------------------------------------------------------------------------------------

def bowl(H):
    I, L, r = H.I, H.L, H.r["round hall"]
    # columns just inside the glass
    cols = []
    for k in range(2, len(H.curve) - 2, 2):
        p, q, s = H.curve[k - 1], H.curve[k], H.curve[k + 1]
        d = (s[0] - p[0], s[1] - p[1])
        n = math.hypot(*d)
        c = (q[0] - d[1] / n * 0.75, q[1] + d[0] / n * 0.75)
        if not r.holds(c):
            c = (q[0] + d[1] / n * 0.75, q[1] - d[0] / n * 0.75)
        cols.append(L.back(c))
        L.put(r, "wd_round_column", *cols[-1])
    # booths along the low partition, tables in curved rows
    for x0, x1, low in EDGE:
        if low:
            m = (x0 + x1) / 2
            for x in ((m - 1.03, m + 1.03) if x1 - x0 > 4 else (m,)):
                booth(H, r, L, x, -0.80)
    taken = list(cols)
    glass = lambda x, y: min(seg_dist(L.p(x, y), *r.edge(e)[:2]) for e in range(len(r.ring)))
    n = 0
    for y, xs, step in ((-2.95, 4.3, 2.35), (-5.05, 6.2, 2.30), (-7.10, 8.6, 2.30)):
        x = xs
        while x < 24:
            if r.holds(L.p(x, y)) and glass(x, y) > 1.15 and all(math.dist((x, y), c) > 1.35 for c in taken):
                n += 1
                if n % 3 == 1:
                    table(H, r, L, x, y, 90)
                else:
                    round_table(H, r, L, x, y, 45)
                meal(H, r, L, x, y)
            x += step
    for x, y in ((6.8, -3.6), (12.6, -5.6), (18.4, -3.9)):
        L.ceil(r, "wd_drum", x, y, drop=0.55)
    # the ceiling steps down toward the servery, in a curve
    for depth, h in ((1.5, 3.75), (2.7, 4.25)):
        edge = [(1.2 + (24.2 - 1.2) * k / 12, -depth * (0.55 + 0.45 * math.sin(math.pi * k / 12))) for k in range(13)]
        with L.draw(r) as m:
            m.prism("wd_cream", [(x, -y) for x, y in ([(1.2, -0.03)] + edge + [(24.2, -0.03)])], h, r.h - 0.002 if h > 4 else 4.249)
    spots(H, r, L, [3.4 + 2.6 * k for k in range(8)], (-4.4, -7.4))
    L.flat(r, "wd_carpet_line", [(1.2, -1.75), (24.0, -1.75), (24.0, -1.55), (1.2, -1.55)], 0.008)


# ---- the servery in the link -------------------------------------------------------------------------------------------

def servery(H):
    I, L, r = H.I, H.L, H.r["servery"]
    # floor: stripes across, terracotta before the counters
    L.flat(r, "wd_floor_terra", [(-2.6, 4.9), (27.0, 4.9), (27.2, 5.5), (-3.0, 5.5)], 0.008)
    stripes(H, r, L, [2.5 + 4.0 * k for k in range(6)], 0.3, 4.9)
    dark_ceiling(H, r, L, [(0.4, 0.75), *[(0.4 + 24.8 * k / 16, 0.75 + 0.45 * math.sin(math.pi * k / 4) ** 2) for k in range(1, 16)], (25.2, 0.75), (28.2, 8.9), (-5.0, 8.9)], (0.7, 1.45, 25.0, 8.6))
    spots(H, r, L, [1.6 + 2.6 * k for k in range(10)], (1.9, 5.0, 7.8), low=True)
    y, back = 6.0, 9.2
    tiled(H, r, L, -5.7, 28.8, back)
    # cakes, cookies, soft ice
    counter(H, r, L, -2.9, 2.4, y, glass=True, front="wd_weather")
    sign(H, r, L, "DESSERTS", -0.2, y)
    for x in (-2.2, -0.9):
        L.on(r, "wd_cakes", x, y + 0.42, 0.92, 0)
    L.on(r, "wd_soft_serve", 0.5, y + 0.40, 0.92, 0)
    L.on(r, "wd_soft_serve", 1.1, y + 0.40, 0.92, 0)
    L.on(r, "wd_blenders", 1.85, y + 0.40, 0.92, 0)
    L.put(r, "table_prep", 0.0, 8.75, 0)
    on_wall(H, r, L, "fridge_reach", -2.6, back)
    # vegan
    L.put(r, "counter_hot", 5.0, y + 0.4, 0, tint=OLIVE)
    counter(H, r, L, 6.4, 7.9, y, glass=True)
    L.on(r, "wd_cold_pans", 7.15, y + 0.42, 0.92, 0)
    sign(H, r, L, "VEGAN", 5.7, y)
    on_wall(H, r, L, "wd_range", 5.2, back)
    hood(H, r, L, 5.2, 8.6, 1.5, 1.1, STEEL, 2.05, False)
    # the hot meal of the day, and what was called comfort food
    for x in (10.6, 13.05):
        L.put(r, "counter_hot", x, y + 0.4, 0, tint=OLIVE)
    sign(H, r, L, "HOT MEALS", 11.8, y)
    on_wall(H, r, L, "wd_range", 11.2, back)
    on_wall(H, r, L, "wd_range", 12.2, back)
    L.put(r, "table_prep", 13.5, 8.75, 0)
    hood(H, r, L, 11.7, 8.6, 2.4, 1.1, STEEL, 2.05, False)
    # soups
    counter(H, r, L, 15.6, 18.6, y, glass=True)
    sign(H, r, L, "SOUPS", 17.1, y)
    for x in (16.4, 17.8):
        L.on(r, "wd_soup", x, y + 0.42, 0.92, 0)
    # cereal between two stone piers, milk beside it, before a wall of its own
    L.box(r, "wd_taupe", 19.9, 7.05, 0, 26.6, 7.2, r.h - 0.002)
    for x in (20.3, 23.3):
        L.put(r, "wd_stone_column", x, 6.55, 0)
    counter(H, r, L, 20.8, 22.8, 6.3, d=0.72, h=0.9)
    L.on(r, "wd_cereal", 21.8, 6.72, 0.9, 0)
    sign(H, r, L, "CEREAL", 21.8, 6.25)
    counter(H, r, L, 23.85, 26.4, 6.3, d=0.72, h=0.9)
    for x in (24.3, 25.05):
        L.on(r, "wd_milk_box", x, 6.7, 0.9, 0)
    L.on(r, "wd_lemonade", 25.9, 6.66, 0.9, 0)
    sign(H, r, L, "MILK", 25.1, 6.25)
    with L.draw(r) as m:                                 # a bowl of cereal in a maple frame
        m.box("wd_maple", 21.2, 1.80, -7.05, 22.4, 2.38, -7.02, "-z")
        m.box("wd_mustard", 21.25, 1.85, -7.02, 22.35, 2.33, -7.015, "-z")
        m.lathe("wd_milk", 21.8, -7.0, [(0.12, 1.93), (0.24, 2.10)], 10, caps=False)
    for x in (3.1, 8.6, 14.9):
        pier(H, r, L, x, 8.2, back - 0.02, 0.4)
    shut(H, r, L, 16.6, back, leaf="door_steel", frame=STEEL, w=0.8)
    shut(H, r, L, 8.0, back, leaf="door_steel", frame=STEEL, w=0.8)
    # in the middle: fruit on a counter with a round end in green mosaic, the salad bar, drinks
    counter(H, r, L, 1.6, 4.6, 2.6, d=0.9)
    with L.draw(r) as m:
        half = [(1.6 - 0.45 * math.sin(math.pi * k / 8), -(3.05 - 0.45 * math.cos(math.pi * k / 8))) for k in range(9)]
        m.prism("wd_mosaic_green", half, 0.0, 0.88, caps=False)
        m.prism("wd_granite", [(x if x > 1.59 else x - 0.03, z) for x, z in half], 0.88, 0.92)
    I.solid(r, L.ring((1.2, 2.7, 1.6, 3.4)), 0, 0.92)
    L.on(r, "wd_fruit", 2.3, 2.9, 0.92, 0)
    L.on(r, "wd_fruit", 3.8, 3.2, 0.92, 180)
    L.on(r, "wd_microwave", 3.4, 2.88, 0.92, 0)
    L.on(r, "wd_microwave", 4.1, 2.84, 0.92, 0)
    sign(H, r, L, "FRUIT", 3.0, 3.0)
    for k in range(3):
        L.put(r, "counter_salad", 8.4 + 2.42 * k, 3.05, 0, tint=WEATHER)
    sign(H, r, L, "SALAD BAR", 10.8, 3.02)
    P2 = Plan(I, L.p(10.8, 3.08), L.a + 180)             # the same words for whoever comes from the counters
    P2.words(r, "SALAD BAR", 0, -0.004, 2.62, 1.5, 0.17, mat="wd_sign")
    counter(H, r, L, 16.0, 20.4, 2.6, d=0.9)
    for k in range(3):
        L.on(r, "drinks_machine", 16.55 + 0.9 * k, 3.0, 0.92, 0)
    L.on(r, "coffee_urn", 19.2, 2.95, 0.92, 0)
    L.on(r, "glasses_row", 19.9, 2.85, 0.92, 0)
    L.on(r, "wd_utensils", 19.95, 3.25, 0.92, 180)
    sign(H, r, L, "DRINKS", 18.2, 3.0)
    drops(H, r, L, [2.0, 2.9, 3.8, 16.4, 17.6, 18.8, 20.0], 3.25)
    # trays at the ways in
    for x in (22.6,):
        counter(H, r, L, x - 0.6, x + 0.6, 2.7, d=0.6, h=0.86)
        L.on(r, "trays", x - 0.28, 3.0, 0.86, 0, tint="#8a6a50")
        L.on(r, "trays", x + 0.28, 3.0, 0.86, 0, tint="#8a6a50")
    # lamps on the low partitions of the bowl
    for x0, x1, low in EDGE:
        if low:
            for t in (0.25, 0.75):
                L.on(r, "wd_lamp_low", x0 + (x1 - x0) * t, 0.12, 1.085)


# ---- the south hall ----------------------------------------------------------------------------------------------------

def south(H):
    I, S, r = H.I, H.S, H.r["south dining hall"]
    mids = [(a + c) / 2 for a, c in zip(EDGES_S, EDGES_S[1:])]
    strip(H, r, S, EDGES_S[1:], [m for m in mids if m > 6] + [45.0], (45.97,))
    table(H, r, S, 5.2, -0.62, 90), table(H, r, S, 5.2, 1.72, 90)
    for k, (a, c) in enumerate(zip(EDGES_S[1:], EDGES_S[2:])):
        if k % 3 != 1:
            partition(H, r, S, a + 0.5, c - 0.5, FIELD, mat="wd_olive", lamps=False)
    S.flat(r, "wd_floor", [(3.9, 4.1), (46.79, 4.1), (46.79, 7.7), (3.9, 7.7)], 0.006)
    S.flat(r, "wd_floor", [(3.9, 7.7), (17.2, 7.7), (17.2, 12.19), (3.9, 12.19)], 0.006)
    S.flat(r, "wd_floor", [(27.6, 7.7), (46.79, 7.7), (46.79, 12.19), (27.6, 12.19)], 0.006)
    stripes(H, r, S, EDGES_S[1:], 4.1, 7.7)
    dark_ceiling(H, r, S, [(5.0, 4.15), *[(5.0 + 41.4 * k / 20, 4.15 + 0.35 * math.sin(math.pi * k / 4) ** 2) for k in range(1, 20)], (46.4, 4.15), (46.4, 8.2), (5.0, 8.2)], (5.5, 4.85, 46.0, 7.9))
    spots(H, r, S, [6.5 + 2.8 * k for k in range(15)], (6.2,), low=True)
    spots(H, r, S, [6.5 + 2.8 * k for k in range(15)], (10.0,))
    shut(H, r, S, 0.4, 0.2, leaf="door_steel", frame=STEEL, w=0.95)
    S.ceil(r, "exit_ceiling", 0.9, 0.2, 90)

    # the kitchen for allergies, at the east end: a curved counter, a copper oval over it, white, orange and black tile
    c, R0, R1, half = (0.4, 7.75), 3.35, 4.1, math.radians(46)
    arc = lambda R, t: (c[0] + R * math.cos(t), c[1] + R * math.sin(t))
    n = 10
    with S.draw(r) as m:
        z = lambda q: (q[0], -q[1])
        for k in range(n):
            t0, t1 = -half + 2 * half * k / n, -half + 2 * half * (k + 1) / n
            ring = [arc(R0, t0), arc(R1, t0), arc(R1, t1), arc(R0, t1)]
            m.prism("wd_mustard", [z(q) for q in ring], 0.08, 0.88, caps=False)
            g = 0.012
            m.prism("wd_mosaic", [z(arc(R1 - 0.02, t0 + g)), z(arc(R1 + g, t0 + g)), z(arc(R1 + g, t1 - g)), z(arc(R1 - 0.02, t1 - g))], 0.16, 0.80)
            m.prism(STEEL, [z(arc(R0 - 0.03, t0)), z(arc(R1 + 0.05, t0)), z(arc(R1 + 0.05, t1)), z(arc(R0 - 0.03, t1))], 0.88, 0.92)
            a, b_ = arc(R1 - 0.10, t0), arc(R1 - 0.10, t1)
            m.sheet("glass", (a[0], 1.06, -a[1]), (b_[0], 1.06, -b_[1]), (b_[0], 1.42, -b_[1]), (a[0], 1.42, -a[1]))
            if k % 2 == 0:
                m.box(STEEL, a[0] - 0.015, 0.92, -a[1] - 0.015, a[0] + 0.015, 1.43, -a[1] + 0.015, "-y")
            I.solid(r, S.ring(ring), 0, 0.92)
        for h0, h1, mat in ((0, 1.2, "wd_tile_white"), (1.2, 1.35, "wd_liner"), (1.35, 1.65, "wd_terra_line"), (1.65, 1.8, "wd_liner"), (1.8, 2.6, "wd_tile_white")):
            m.box(mat, 0.4, h0, -11.2, 0.412, h1, -4.85, "-x")
        m.prism("wd_cream", [(c[0] + 0.02 + max(0.0, 4.5 * math.cos(2 * math.pi * i / 20)), -(7.75 + 3.05 * math.sin(2 * math.pi * i / 20))) for i in range(-5, 6)], DROP - 0.1, r.h - 0.002)
    ring = [(2.3 + 1.15 * math.cos(2 * math.pi * i / 20), 7.75 + 2.1 * math.sin(2 * math.pi * i / 20)) for i in range(20)]
    with S.draw(r) as m:
        m.prism("wd_copper", [(x, -y) for x, y in ring], 2.1, DROP - 0.11)
        for a, e in ((2.095, 2.17), (2.5, 2.56)):
            m.prism("wd_black", [(2.3 + (x - 2.3) * 1.015, -(7.75 + (y - 7.75) * 1.015)) for x, y in ring], a, e, caps=False)
        m.box("wd_glow", 2.2, 2.085, -8.9, 2.4, 2.092, -6.6, "+y")
    I.light(r, *S.p(2.4, 7.75), 1.95, 1.2)
    for y, part in ((6.2, "wd_griddle"), (7.3, "wd_range"), (8.35, "wd_range"), (9.6, "fridge_reach")):
        on_wall(H, r, S, part, 0.4, y)
    for t, part in ((-0.45, "wd_cold_pans"), (-0.12, "wd_cold_pans"), (0.3, "wd_soup")):
        S.on(r, part, *arc((R0 + R1) / 2 - 0.05, t), 0.92, 90 + math.degrees(t))
    P2 = Plan(I, S.p(4.62, 7.75), S.a + 90)              # seen from the aisle, looking east
    P2.box(r, "wd_cherry", -1.3, 0, 2.42, 1.3, 0.06, 2.74, solid=False)
    P2.words(r, "ALLERGY KITCHEN", 0, -0.004, 2.58, 2.3, 0.17, mat="wd_sign")
    P2 = Plan(I, S.p(3.83, 3.2), S.a + 90)
    P2.words(r, "PANTRY", 0, 0, 2.45, 0.9, 0.12)
    counter(H, r, S, 5.7, 6.5, 8.6, d=0.5, h=0.86, panels=False)
    S.on(r, "wd_utensils", 6.1, 8.87, 0.86, 0)

    # the gates where cards are read, one wide lane beside them
    for k in range(6):
        S.put(r, "wd_gate", 10.25 + 0.92 * k, 11.35, 0)
    S.put(r, "wd_reader", 16.75, 10.6, 0)
    with S.draw(r) as m:                                 # a wall in relief beyond, seen between them
        for k in range(9):
            m.box("wd_cream", 7.0 + 0.3 * k, 0.12, -12.2, 7.16 + 0.3 * k, 2.6, -12.15, "-z")
    S.ceil(r, "exit_ceiling", 13.1, 11.7, 0)

    # booths before a cherry wall, tables beside the aisle
    with S.draw(r) as m:
        for k in range(8):
            m.box("wd_cherry", 17.35 + 1.28 * k, 0.12, -12.2, 18.59 + 1.28 * k, 2.4, -12.17, "-z")
    for k in range(5):
        booth(H, r, S, 18.5 + 2.02 * k, 11.42, 0, BROWN)
    for k in range(4):
        table(H, r, S, 19.0 + 2.4 * k, 9.2, 0)
        meal(H, r, S, 19.0 + 2.4 * k, 9.2)
    for k in range(5):
        round_table(H, r, S, 30.4 + 3.1 * k, 9.1, 45)
    # drinks, sauces and forks
    tiled(H, r, S, 28.2, 46.7, 12.2)
    counter(H, r, S, 28.8, 34.0, 11.35, d=0.83)
    for k in range(2):
        S.on(r, "drinks_machine", 29.4 + 0.95 * k, 11.85, 0.92, 0)
    S.on(r, "wd_lemonade", 31.2, 11.8, 0.92, 0)
    S.on(r, "coffee_urn", 32.0, 11.8, 0.92, 0)
    S.on(r, "wd_utensils", 32.75, 11.75, 0.92, 0)
    S.on(r, "wd_microwave", 33.5, 11.85, 0.92, 0)
    sign(H, r, S, "DRINKS", 31.4, 11.7, h=2.62)
    # trays and dishes go back through a hatch in the wall
    with S.draw(r) as m:
        x0, x1, w = 36.2, 41.8, -12.2
        m.box(STEEL, x0 - 0.12, 0.78, w, x1 + 0.12, 0.9, w + 0.10, "-z")
        m.box(STEEL, x0 - 0.12, 1.55, w, x1 + 0.12, 1.72, w + 0.10, "-z")
        for x in (x0 - 0.12, (x0 + x1) / 2 - 0.06, x1):
            m.box(STEEL, x, 0.9, w, x + 0.12, 1.55, w + 0.10, "-z-y+y")
        m.box("wd_dim", x0, 0.9, w + 0.012, x1, 1.55, w + 0.02, "-z")
        for k in range(26):                              # the strips of the curtain
            x = x0 + 0.02 + (x1 - x0) * k / 26
            m.box("wd_black", x, 1.22, w + 0.03, x + 0.17, 1.55, w + 0.035, "-z")
    counter(H, r, S, 36.2, 41.8, 11.65, d=0.5, h=0.86, front=STEEL, panels=False)
    with S.draw(r) as m:                                 # the belt
        m.box("wd_black", 36.2, 0.862, -12.1, 41.8, 0.885, -11.72, "-y")
    for x, a in ((36.8, 0), (37.9, 90), (39.9, 0), (41.1, 0)):
        S.on(r, "tray_meal", x, 11.9, 0.886, a, tint="#8a6a50")
    sign(H, r, S, "TRAYS AND DISHES", 39.0, 11.95)
    on_wall(H, r, S, "trash_station", 43.4, 12.2, tint="#8a5a34")
    on_wall(H, r, S, "trash_station", 45.0, 12.2, tint="#8a5a34")
    on_wall(H, r, S, "clock_wall", 35.1, 12.2)
    S.ceil(r, "exit_ceiling", 45.9, 6.3, 270, drop=r.h - DROP + 0.012)
    S.put(r, "high_chair", 27.9, 9.0, 0)

    p = H.r["pantry"]
    on_wall(H, p, S, "fridge_reach", 0.4, 3.25)
    for x in (1.6, 2.5):
        S.put(p, "wd_shelf", x, 4.33, 0)
    S.ceil(p, "wd_spot", 1.4, 3.1), S.ceil(p, "wd_spot", 2.8, 3.1)


# ---- the ways in ---------------------------------------------------------------------------------------------------------

def lobbies(H):
    I, N, S = H.I, H.N, H.S
    r = H.r["west lobby"]
    N.flat(r, "wd_mat", [(31.4, IN + 0.05), (34.6, IN + 0.05), (34.6, 0.6), (31.4, 0.6)], 0.008)
    # who comes in shows a card at the stand before the maple doors
    N.put(r, "wd_reader", 33.15, 4.55, 0)
    with N.draw(r) as m:
        for x0, x1 in ((33.55, 34.84),):
            m.box(STEEL, x0, 0.92, -4.58, x1, 0.96, -4.54)
            m.box(STEEL, x0, 0.45, -4.575, x1, 0.48, -4.545)
            m.box(STEEL, x0, 0, -4.59, x0 + 0.04, 0.96, -4.53, "-y")
    I._fence(N.p(33.55, 4.56), N.p(34.84, 4.56), 0, 0.96)
    N.put(r, "bench_wood", 34.5, 2.1, 270, tint="#8a5a34")
    on_wall(H, r, N, "noticeboard", 31.15, 2.0)
    shut(H, r, N, 33.0, 8.4, leaf="wd_maple", frame="wd_maple", w=0.95, style="flush")
    shut(H, r, N, 34.85, 6.6, leaf="wd_maple", frame="wd_maple", w=0.95, style="flush")
    P2 = Plan(I, N.p(31.16, 6.2), N.a + 270)             # over the maple doors
    P2.words(r, "DINING HALL", 0, 0, 2.5, 1.7, 0.15)
    for v in (-0.4, 2.6, 5.4, 7.4):
        N.ceil(r, "wd_spot", 33.0, v)
    N.ceil(r, "exit_ceiling", 33.0, -1.2, 180)

    r = H.r["porch"]
    for x in (-2.8, -0.9):
        S.ceil(r, "wd_spot", x, 18.7)

    r = H.r["south lobby"]
    S.flat(r, "wd_mat", [(0.5, 17.0), (3.2, 17.0), (3.2, 20.4), (0.5, 20.4)], 0.008)
    # the desk of the house, its shutter down
    counter(H, r, S, 6.6, 11.0, 20.35, d=0.75, h=1.08, front="wd_maple", panels=False)
    P_ = S
    with S.draw(r) as m:
        m.box("wd_cherry", 6.2, 1.08, -22.25, 11.4, 2.7, -22.2, "-z-y")
        for k in range(12):
            m.box("aluminium", 6.5, 1.12 + 0.12 * k, -22.2, 11.1, 1.225 + 0.12 * k, -22.185, "-z")
    P_.box(r, "wd_maple", 6.3, 20.35, 0, 6.6, 22.24, 1.08)
    P_.box(r, "wd_maple", 11.0, 20.35, 0, 11.3, 22.24, 1.08)
    # lifts that do not come, doors that do not open, a bar before them
    for x in (13.2, 15.2):
        on_wall(H, r, S, "lift_front", x, 22.25)
    shut(H, r, S, 3.4, 22.25, leaf="wd_maple", frame="wd_maple", w=0.95, style="flush")
    shut(H, r, S, 2.0, 12.45, leaf="wd_maple", frame="wd_maple", w=0.95, style="flush")
    with S.draw(r) as m:
        for y in (0.5, 0.95):
            m.box(STEEL, 12.2, y, -20.62, 16.2, y + 0.04, -20.58)
        for x in (12.2, 14.18, 16.16):
            m.box(STEEL, x, 0, -20.62, x + 0.04, 0.99, -20.58, "-y")
    I._fence(S.p(12.2, 20.6), S.p(16.2, 20.6), 0, 0.99)
    for x in (5.4, 7.4):
        S.put(r, "bench_wood", x, 12.85, 180, tint="#8a5a34")
    for x in (3.6, 5.6):                                 # seats to wait on, between the way in and the gates
        S.put(r, "wd_bench", x, 15.6, 0, tint=BROWN)
        S.put(r, "wd_bench", x, 15.02, 180, tint=BROWN)
    on_wall(H, r, S, "noticeboard", 6.4, 12.45)
    on_wall(H, r, S, "fountain", 17.4, 17.2)
    P2 = Plan(I, S.p(13.1, 12.46), S.a + 180)
    P2.words(r, "DINING HALL", 0, -0.004, 2.82, 2.4, 0.2)
    P2 = Plan(I, S.p(17.38, 13.55), S.a + 90)
    P2.words(r, "WASHROOM", 0, 0, 2.4, 0.9, 0.10)
    P2 = Plan(I, S.p(17.38, 21.15), S.a + 90)
    P2.words(r, "WASHROOM", 0, 0, 2.4, 0.9, 0.10)
    for x in (2.0, 5.2, 8.4, 11.6, 14.8):
        for y in (13.6, 15.9, 18.2, 20.0):
            S.ceil(r, "wd_spot", x, y)
    S.ceil(r, "exit_ceiling", 1.0, 18.7, 90)

    for n, y0, y1 in ((1, 12.45, 17.2), (2, 17.45, 22.25)):
        r = H.r[f"washroom {n}"]
        far, near = (y1, y0) if n == 1 else (y0, y1)      # the door is at `near`
        for k in range(4):
            on_wall(H, r, S, "wc_stall_end" if k == (3 if n == 1 else 0) else "wc_stall", 19.2 + 0.93 * k + (0.6 if n == 2 else 0), far, tint="#7c6a58")
        on_wall(H, r, S, "basins_row", 21.0, near)
        on_wall(H, r, S, "hand_dryer", 22.7, near)
        on_wall(H, r, S, "dispenser_towel", 19.4, near)
        on_wall(H, r, S, "changing_table", 24.4, (y0 + y1) / 2)
        for x in (19.2, 22.4):
            S.ceil(r, "wd_spot", x, (y0 + y1) / 2)
