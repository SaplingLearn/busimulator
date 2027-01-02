"""The food court of the student union, way/130209090: eight kinds of counters west of the aisle, the seats east of it.

union.py owns the plan: it calls shell(H, ring) with the outline of the hall, cuts its own openings into these cells, then calls
furnish(H). Seen in the architect's and the university's pictures (looking only): white tiled piers with black edges and a counter
behind each, the dark aisle, the blue tile field under bare bulbs, carpet with booths, teal shells and low partitions. The measures
are ESTIMATE. What is known and what is not: refs/survey/student-union-food-court.md.

Plan: u to the right along the avenue, v into the building. A station has a Plan of its own: x along its counter, y from the guests
(below 0) over the counter (0 to 0.8) to the back of its kitchen.
"""
import math

from .west_dining import Plan

G = 0.08                                                  # m between two cells of one hall
FRONT = 31.35                                             # u: the line of the white piers
SPLIT = 33.24                                             # u: between the counters' cells and the aisle's
PIERS = (28.05, 34.75, 41.45, 48.15)                      # v: middles of the piers between the three bays
BACK = 24.58                                              # u: the back wall of the bays' kitchens
TEAL, COAL, RUSTIC, OAK = "#6cb0ac", "#55585c", "#8a6248", "#cda66f"
LOW = (38.3, 42.6, 1.15)                                  # the low walls round the booths: from u, to u, height
TILES, DEEP = 44.72, 42.72                                # u: where the blue tiles end at the coffee bar, booths and hall at the shop
SHOPS, NORTH, EAST, SIDE = 30.84, 42.78, 53.98, 53.7      # the shop's front and back wall (v), its east wall, the lobby's wall (u)
TILE, HIGH = "un_tile", 3.95


# ---- shell -----------------------------------------------------------------------------------------------------------

def shell(H, ring):
    """The six cells of the hall and the wide ways between them."""
    H.fu0, H.fv0, H.fu1, H.fv1 = u0, v0, u1, v1 = ring
    n = 35.8                                               # v: where the hall with the carpet begins
    a, g = SPLIT - G / 2, G / 2
    o = dict(use="dining hall", h=HIGH)
    low = dict(o, floor="un_carpet", dado=("un_taupe", 1.15))
    W = H.cell("food west court", 0, [(u0, v0), (a, v0), (a, 27.86), (BACK - G, 27.86), (BACK - G, 30.6), (u0, 30.6)], **o)
    B = H.cell("food counters", 0, [(BACK, 27.94), (a, 27.94), (a, v1), (BACK, v1)], **o)
    C = H.cell("food high tables", 0, [(a + G, v0), (TILES, v0), (TILES, 25.5), (a + G, 25.5)], **o)
    D = H.cell("food booths", 0, [(a + G, 25.58), (SIDE, 25.58), (SIDE, SHOPS), (DEEP, SHOPS), (DEEP, n - G), (a + G, n - G)], **low)
    E = H.cell("food hall", 0, [(a + G, n), (DEEP, n), (DEEP, NORTH), (50.0 - g, NORTH), (50.0 - g, v1), (a + G, v1)], **low)
    F = H.cell("food window side", 0, [(50.0 + g, NORTH), (EAST, NORTH), (EAST, n), (u1, n), (u1, v1), (50.0 + g, v1)], **low)
    for p, q in ((W, C), (W, D), (B, D), (B, E), (E, F)):
        H.join(p, q, 0.0, HIGH, mat="un_beam")
    for p, q, lo, hi, low in ((C, D, a, LOW[0], 0), (C, D, LOW[0], LOW[1], LOW[2]), (C, D, LOW[1], TILES, 0), (D, E, a, LOW[0], 0), (D, E, LOW[0], DEEP, LOW[2])):
        H.way(p, q, lo, hi, HIGH, mat="uf_cap" if low else "un_beam", y0=low)      # low walls on both sides of the booths
    H.way(W, B, FRONT + 0.02, a, HIGH)                     # only before the piers


def flat(P, r, mat, u0, v0, u1, v1, h=0.006):
    P.flat(r, mat, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], h)


def floors(H, P, W, B, C, D, E, F):
    from .union import AISLE
    a, z = AISLE
    for r, v0, v1 in ((C, H.fv0, 25.5), (D, 25.58, 35.72), (E, 35.8, H.fv1)):
        flat(P, r, "un_plank", a, v0, z, v1)
        flat(P, r, "un_floor_dark", z, v0, z + 0.25, v1)
    flat(P, C, "un_blue", 38.0, 16.6, TILES - 0.02, 25.0)
    flat(P, D, "un_stone", z + 0.25, 27.75, DEEP, 30.2)      # from the aisle to where one comes in, between the two shops
    flat(P, D, "un_stone", DEEP, 25.6, SIDE, SHOPS - 0.3), flat(P, D, "un_floor_dark", DEEP, SHOPS - 0.3, SIDE, SHOPS)
    flat(P, F, "un_plank", 63.4, 35.8, H.fu1, H.fv1)
    flat(P, B, "uf_mosaic", FRONT - 3.95, PIERS[0] + 0.85, FRONT, PIERS[1] - 0.85)


def ceiling(H, P, W, B, C, D, E, F):
    """Beams on the lines of the columns, lines of light across the aisle, bars of light over the seats, bulbs over the tiles."""
    for r, v0, v1 in ((W, H.fv0, 27.86), (B, 27.94, H.fv1)):
        H.beam(r, 32.55, v0 + 0.01, 33.15, v1 - 0.01, 3.6)
    for r, v0, v1 in ((C, H.fv0, 25.5), (D, 25.58, 35.72), (E, 35.8, H.fv1)):
        H.beam(r, 37.3, v0 + 0.01, 37.9, v1 - 0.01, 3.6)
        k = round((v1 - v0) / 2.6)
        H.lines(r, (35.2,), [v0 + (v1 - v0) * (i + 0.5) / k for i in range(k)])
    for r, u0, u1, vs in ((C, 37.9, TILES, (22.6,)), (D, 37.9, DEEP, (31.0,)), (E, 37.9, DEEP, (39.5,)), (E, 37.9, 49.96, (47.9,)), (F, EAST, H.fu1, (39.5,)), (F, 50.04, H.fu1, (47.9,))):
        for v in vs:
            H.beam(r, u0 + 0.01, v - 0.3, u1 - 0.01, v + 0.3, 3.6)
    H.lines(D, (45.2, 48.4, 51.6), (26.9, 29.2))
    for r, us, vs in ((D, (40.6,), (26.9, 33.4)), (E, (41.0,), (37.4, 42.0)), (E, (41.0, 46.0), (45.4,)), (F, (57.0, 61.6), (37.4, 42.0)), (F, (52.4, 57.0, 61.6), (45.4,))):
        for u in us:
            for v in vs:
                P.ceil(r, "uf_line_hung", u, v, 0)
    k = 0
    for r, us, vs in ((C, (39.6, 41.6, 43.6), (17.4, 19.7, 24.0)), (W, (18.6, 21.0, 23.4), (16.0, 18.2, 20.3))):
        for u in us:
            for v in vs:
                k += 1
                P.ceil(r, "un_globe", u + 0.35 * math.sin(k * 2.4), v + 0.35 * math.cos(k * 1.7), 0, drop=0.18 * (k % 3), loose=True)
    H.lines(W, (27.0, 30.4), (16.6, 19.4))
    H.lines(W, (20.4,), (24.0,), 90)
    H.lines(B, (29.6,), (31.4, 38.1, 44.8), 90)


def columns(H, W, C, D, E, F):
    from .union import COLS_U, COLS_V
    for u in COLS_U:
        for v in COLS_V:
            for r in (W, C, D, E, F):
                if r.holds((u, v)) and not (r is W and u > 25):
                    H.column(r, u, v, lamps=(270,) if u < 45 else (90,), low="un_tile" if r in (W, C) else "un_taupe")


# ---- stations --------------------------------------------------------------------------------------------------------

def line(r, S, style, x, n, y=0.0, on=(), guard=(), till=None):
    """n counters from x on, y the guests' edge. on: [(place along the line, part)]; guard: which counters have glass; till: where
    one pays."""
    for k in range(n):
        S.put(r, ("uf_dresser_" if style == "self" else "uf_counter_") + style, x + 0.6 + 1.2 * k, y + 0.4)
        if k in guard:
            S.on(r, "uf_guard", x + 0.6 + 1.2 * k, y + 0.4, 0.95)
    for q, part in on:
        S.on(r, part, x + q, y + 0.42, 0.95)
    if till is not None:
        S.on(r, "till", x + till, y + 0.42, 0.95, 180)


def head(r, S, x0, x1, y, mat, low=2.40, d=0.25):
    """The wall over a counter, with a black edge along its foot."""
    S.box(r, mat, x0, y, low, x1, y + d, r.h - 0.002, solid=False, skip="+y")
    S.box(r, "un_base", x0, y - 0.012, low - 0.05, x1, y + d + 0.012, low + 0.01, solid=False)


def pier(r, S, x0, x1, y0, y1):
    """White tile on a black foot, black along both corners."""
    S.box(r, "un_base", x0 - 0.01, y0 - 0.01, 0, x1 + 0.01, y1 + 0.01, 0.12, solid=False)
    S.box(r, TILE, x0, y0, 0, x1, y1, r.h - 0.002)
    for x in (x0, x1):
        S.box(r, "un_base", x - 0.018, y0 - 0.014, 0.12, x + 0.018, y0 + 0.01, 2.40, solid=False)


def lit(r, S, x, y, h, power):
    S.I.light(r, *S.p(x, y), h, power)


def washed(r, S, x0, x1, y, h=3.72):
    """A tube under the ceiling that washes the wall below it."""
    S.box(r, "un_glow", x0, y - 0.20, h, x1, y - 0.15, h + 0.05, solid=False)
    n = max(1, round((x1 - x0) / 3))
    for k in range(n):
        lit(r, S, x0 + (x1 - x0) * (k + 0.5) / n, y - 0.45, h - 0.1, 0.7)


def cook(r, S, y, *parts):
    """What stands along the back of a kitchen, its back at y: (place, part)."""
    for x, part in parts:
        S.put(r, part, x, y - 0.015)


def hood(r, S, x0, x1, y, d=1.05, low=2.10, top=2.95):
    S.box(r, "stainless", x0, y - d, low, x1, y - 0.01, top, solid=False)
    S.box(r, "un_black", x0 + 0.06, y - d + 0.06, low - 0.004, x1 - 0.06, y - 0.06, low + 0.001, solid=False)
    lit(r, S, (x0 + x1) / 2, y - d / 2, low - 0.12, 0.9)


def facing(r, S, x0, x1, y, mat, h=2.6):
    """Another material on the wall at y."""
    S.box(r, mat, x0, y - 0.01, 0.12, x1, y, h, solid=False, skip="+z")


def menus(r, S, part, xs, y, h):
    for x in xs:
        S.on(r, part, x, y - 0.002, h)


def oval(r, S, x, y, h, w, t, mat, rim):
    with S.draw(r) as m:
        n = 24
        ring = lambda k: [(x + w * k * math.cos(2 * math.pi * i / n), h + t * k * math.sin(2 * math.pi * i / n)) for i in range(n)]
        m.slab(rim, ring(1.0), -y, -y + 0.05)
        m._fan(mat, [(a, b, -y + 0.053) for a, b in ring(0.94)])


def curry(H, W):
    """Bowls, wraps and salads of one's own choosing: blue brick front, green tiles behind, pink menus on a white wall."""
    S = Plan(H.I, (16.6, H.fv0 + 0.35), 90)
    L, B = 6.0, 16.6 - H.fu0 - 0.01
    line(W, S, "blue", 0, 5, on=((0.6, "uf_pans_curry"), (1.8, "uf_pans_curry"), (3.0, "uf_pans_grain"), (4.2, "uf_cutlery"), (5.5, "uf_pickup")), guard=(0, 1, 2), till=4.85)
    pier(W, S, -0.34, 0, 0, B)
    pier(W, S, L, L + 0.5, 0, B)
    head(W, S, 0, L, 0.05, "un_wall")
    menus(W, S, "uf_menu_pink", (1.7, 2.96, 4.22), 0.05, 2.86)
    S.words(W, "CURRY BOWLS", 2.96, 0.04, 2.62, 3.0, 0.20, mat="uf_screen_pink")
    washed(W, S, 0.2, L - 0.2, 0.05)
    facing(W, S, 0, L, B, "uf_green", 2.9)
    cook(W, S, B, (0.75, "fridge_reach"), (2.0, "fryer"), (3.1, "range_restaurant"), (4.9, "sink_commercial"))
    hood(W, S, 1.5, 3.8, B)
    for x in (0.9, 2.1):
        S.ceil(W, "uf_heat_lamp", x, 0.45, drop=W.h - 2.38)
    S.put(W, "table_prep", 2.6, 2.35)
    lit(W, S, 3.0, 1.6, 2.9, 1.6)


def wok(H, W):
    """Rice, noodles and three dishes from the wok: a dark front under a slate wall, red letters."""
    S = Plan(H.I, (16.6, 21.15), 90)
    L, B = 4.8, 16.6 - H.fu0 - 0.01
    line(W, S, "dark", 0, 4, on=((0.6, "uf_pans_wok"), (1.8, "uf_pans_wok"), (3.0, "uf_pans_wok"), (3.8, "uf_cutlery")), guard=(0, 1, 2), till=4.35)
    pier(W, S, L, 5.80, 0, B)
    head(W, S, 0, L, 0.05, "uf_slate")
    oval(W, S, 0.85, 0.05, 3.05, 0.36, 0.36, "uf_sign_white", "uf_sign_red")
    with S.draw(W) as m:                                   # a bowl with steam in the disc
        m._fan("uf_sign_red", [(0.85 + 0.20 * math.cos(math.pi + math.pi * k / 8), 3.02 + 0.16 * math.sin(math.pi + math.pi * k / 8), 0.008) for k in range(9)])
        for x in (0.76, 0.85, 0.94):
            m.quad("uf_sign_red", (x - 0.012, 3.07, 0.008), (x + 0.012, 3.07, 0.008), (x + 0.03, 3.20, 0.008), (x + 0.006, 3.20, 0.008))
    S.words(W, "HOT WOK", 2.15, 0.04, 3.05, 1.7, 0.30, mat="uf_sign_red")
    menus(W, S, "uf_menu_dark", (3.9,), 0.05, 2.72)
    washed(W, S, 0.2, L - 0.2, 0.05)
    facing(W, S, 0, L, B, "stainless")
    cook(W, S, B, (0.6, "range_restaurant"), (1.7, "range_restaurant"), (2.7, "fryer"), (3.9, "fridge_reach"))
    hood(W, S, 0.1, 3.1, B)
    S.put(W, "table_prep", 2.2, 2.35)
    lit(W, S, 2.4, 1.6, 2.9, 1.6)


def grain(H, W):
    """Warm bowls and sandwiches: bars of black and white tile, a grey wall with a white board; beside it the place for orders."""
    S = Plan(H.I, (17.4, 26.95), 0)
    L, B, z = 4.8, 3.64, BACK - G - 0.01 - 17.4
    line(W, S, "stripe", 0, 4, on=((0.6, "uf_pans_grain"), (1.8, "uf_wraps"), (2.8, "uf_cutlery"), (4.3, "uf_pickup")), guard=(0,), till=3.55)
    pier(W, S, -0.72, 0, 0.0, B)
    pier(W, S, L, L + 0.25, 0.0, B)
    head(W, S, 0, L, 0.05, "un_slate")
    with S.draw(W) as m:
        m.box("uf_sign_white", 1.55, 2.62, -0.05, 3.55, 3.42, -0.02, "-z")
    S.words(W, "GRAIN", 2.55, 0.017, 3.20, 1.6, 0.27, mat="uf_sign_lime")
    S.words(W, "& BREAD", 2.55, 0.017, 2.84, 1.6, 0.22, mat="uf_sign_lime")
    menus(W, S, "uf_menu_green", (0.78, 4.12), 0.05, 2.66)
    washed(W, S, 0.2, L - 0.2, 0.05)
    facing(W, S, 0, L, B, "uf_brick_blue", 2.8)
    cook(W, S, B, (0.75, "fridge_reach"), (1.9, "range_restaurant"), (3.75, "sink_commercial"))
    hood(W, S, 1.4, 2.6, B)
    lit(W, S, 2.4, 1.6, 2.9, 1.4)
    # what was ordered by telephone waits here, in cold cases let into a white wall
    x0, x1 = L + 0.25, z
    S.box(W, TILE, x0, 0.75, 0, x1, 0.85, W.h - 0.002)
    S.box(W, TILE, x1 - 0.42, 0.0, 0, x1, 0.75, 2.30)
    S.put(W, "fridge_drinks_double", (x0 + x1 - 0.42) / 2, 0.735, tint="#3a3c40")
    head(W, S, x0, x1, 0.05, "un_wall", 2.30)
    S.words(W, "ORDER PICK-UP", (x0 + x1) / 2, 0.04, 2.75, x1 - x0 - 0.3, 0.17, mat="un_ink")


def tacos(H, W):
    """The stall on the corner, open on three sides: tacos, burritos, bowls under a teal oval; steel and a wide hood behind."""
    u0, v0, v1 = 25.0, 22.2, 27.8
    S, A = Plan(H.I, (u0, v0), 0), Plan(H.I, (FRONT, v0), 90)   # seen from the south; from the aisle
    w, d, c = FRONT - u0, v1 - v0, 0.775
    pier(W, S, 0, c, 0, c)
    pier(W, S, w - c, w, 0, c)
    line(W, S, "white", c, 4, on=((0.6, "uf_pans_taco"), (1.8, "uf_pans_taco"), (2.75, "uf_cutlery"), (4.2, "uf_pickup")), guard=(0, 1), till=3.35)
    head(W, S, c, w - c, 0.05, "un_wall")
    menus(W, S, "uf_menu_blue", (3.25, 4.55), 0.05, 2.72)
    # towards the aisle: a shorter counter under the grey-blue wall
    line(W, A, "white", c, 3, on=((0.6, "uf_pans_taco"), (1.8, "uf_baskets"), (3.0, "uf_wraps")), guard=(0,))
    pier(W, A, c + 3.6, d, 0, 0.8)
    head(W, A, c, c + 3.6, 0.05, "un_slate")
    for P in (S, A):                                       # the sign hangs on both
        x = 1.75
        oval(W, P, x, 0.05, 3.03, 0.86, 0.46, "uf_sign_teal", "un_ink")
        P.words(W, "TACOS", x, -0.012, 2.98, 1.05, 0.26, mat="uf_sign_white")
        with P.draw(W) as m:                               # a red pepper over the word
            y = lambda t: 3.29 + 0.03 * math.sin(9 * t)
            for k in range(5):
                a, b, s, t = -0.20 + 0.08 * k, -0.12 + 0.08 * k, 0.036 - 0.007 * k, 0.029 - 0.007 * k
                m.quad("uf_sign_red", (x + a, y(a) - s, 0.014), (x + b, y(b) - t, 0.014), (x + b, y(b) + t, 0.014), (x + a, y(a) + s, 0.014))
        washed(W, P, 0.4, (w if P is S else d) - 0.4, 0.0)
    # its west side: half a pass, half a wall; the back
    S.box(W, TILE, 0, c, 0, 0.12, d, 1.05)
    S.box(W, TILE, 0, 3.4, 1.05, 0.12, d, W.h - 0.002, solid=False)
    S.box(W, "un_wall", 0, c, 2.40, 0.12, 3.4, W.h - 0.002, solid=False)
    S.box(W, TILE, 0.12, d - 0.10, 0, w - 0.8, d, W.h - 0.002)
    facing(W, S, 0.12, w - 0.8, d - 0.10, "stainless")
    cook(W, S, d - 0.11, (0.95, "fridge_reach"), (2.3, "wd_griddle"), (3.5, "range_restaurant"), (4.6, "fryer"))
    hood(W, S, 1.6, 5.1, d - 0.11, 1.15)
    S.put(W, "table_prep", 2.9, 2.75)
    lit(W, S, 2.8, 2.2, 3.0, 2.0)


def bays(H, B):
    """Three bays between white piers: burgers, shakes and chicken; the grill; sushi. Their counters stand back, the line has room."""
    S = Plan(H.I, (FRONT, PIERS[0]), 90)                   # x north along the aisle, y west from the piers' face
    X = [v - PIERS[0] for v in PIERS]
    end, z, y = H.fv1 - PIERS[0], FRONT - BACK, 3.95       # the kitchens' back wall; the counters' front
    for k, x in enumerate(X):
        pier(B, S, x + (0.0 if k == 0 else -0.42), x + 0.42, 0, 0.55)
    for a, b in zip(X, X[1:]):
        head(B, S, a + 0.42, b - 0.42, 0.05, TILE, 2.75, 0.4)
        washed(B, S, a + 0.6, b - 0.6, 0.05)

    # the diner: a horseshoe of white tile with a band of red diamonds, red stools along one arm
    a, b = X[0], X[1]
    S.words(B, "DINER", (a + b) / 2, 0.04, 3.22, 2.4, 0.36, mat="uf_steel")
    line(B, S, "diner", a + 0.85, 4, y, on=((0.6, "uf_baskets"), (1.7, "uf_shakes"), (4.2, "uf_pickup")), guard=(0,), till=2.9)
    for x, face, on in ((a + 0.45, 90, {2: "uf_shakes"}), (b - 0.45, 270, {0: "uf_baskets", 1: "uf_cutlery", 2: "uf_wraps"})):
        for k in range(3):
            S.put(B, "uf_counter_diner", x, 1.45 + 1.2 * k, face)
            if k in on:
                S.on(B, on[k], x, 1.45 + 1.2 * k, 0.95, face)
    for k in range(4):
        S.put(B, "uf_stool_diner", a + 1.22, 1.25 + 0.68 * k, 270)
    for q in ((a + 0.05, y + 0.51, a + 0.85, y + 0.8), (b - 1.05, y, b - 0.85, y + 0.8), (b - 0.85, y + 0.51, b - 0.05, y + 0.8), (b - 0.05, y, b + 0.35, y + 0.8)):
        S.box(B, TILE, q[0], q[1], 0, q[2], q[3], 0.95)    # what closes the corners
    S.box(B, "un_wall", a + 0.02, y + 0.10, 2.40, b, y + 0.30, B.h - 0.002, solid=False, skip="+y")
    S.box(B, "uf_coral", a + 0.02, y + 0.07, 2.40, b, y + 0.10, 2.64, solid=False)
    menus(B, S, "uf_menu_blue", (a + 1.6, a + 2.95), y + 0.10, 2.70)
    menus(B, S, "uf_menu_dark", (a + 5.0,), y + 0.10, 2.70)
    S.words(B, "BURGERS & SHAKES", a + 2.3, y + 0.06, 2.52, 2.4, 0.13, mat="uf_sign_white")
    S.words(B, "CHICKEN", a + 5.0, y + 0.06, 2.52, 1.4, 0.13, mat="uf_sign_white")
    cook(B, S, z, (a + 0.9, "fridge_reach"), (a + 2.2, "wd_griddle"), (a + 3.4, "fryer"), (a + 4.3, "fryer"), (a + 5.5, "range_restaurant"))
    hood(B, S, a + 1.5, a + 6.1, z)

    # the grill: rice, meat from the plate, sauces
    a, b = X[1], X[2]
    S.words(B, "HALAL GRILL", (a + b) / 2, 0.04, 3.22, 3.6, 0.30, mat="un_ink")
    line(B, S, "blue", a + 0.35, 5, y, on=((0.6, "uf_pans_curry"), (1.8, "uf_pans_grain"), (3.0, "uf_pans_wok"), (4.1, "uf_cutlery"), (5.45, "uf_pickup")), guard=(0, 1, 2), till=4.75)
    menus(B, S, "uf_menu_green", (a + 1.9, a + 3.2), y + 0.10, 2.60)
    cook(B, S, z, (a + 0.8, "fridge_reach"), (a + 2.1, "wd_griddle"), (a + 3.3, "range_restaurant"), (a + 4.4, "fryer"), (a + 5.6, "sink_commercial"))
    hood(B, S, a + 1.5, a + 4.9, z)
    for x in (a + 1.2, a + 2.95):
        S.put(B, "uf_belt", x, 2.6)

    # sushi: flowered tiles, a cold case, rice bowls; two screens to order at
    a, b = X[2], X[3]
    S.words(B, "SUSHI", (a + b) / 2, 0.04, 3.22, 2.6, 0.40, mat="un_ink")
    S.box(B, TILE, a - 0.35, y, 0, a + 0.05, y + 0.8, 0.95)
    line(B, S, "star", a + 0.05, 5, y, on=((0.6, "uf_sushi"), (1.8, "uf_sushi"), (3.0, "uf_sushi"), (4.1, "uf_cutlery"), (5.45, "uf_pickup")), till=4.75)
    menus(B, S, "uf_menu_dark", (a + 1.2, a + 2.5), y + 0.10, 2.60)
    menus(B, S, "uf_menu_pink", (a + 3.8,), y + 0.10, 2.60)
    cook(B, S, z, (a + 0.8, "fridge_reach"), (a + 2.6, "sink_commercial"), (a + 4.5, "fridge_reach"))
    H.I.shut_door(B, "left", PIERS[2] + 5.55, w=0.8, leaf="door_steel", frame="stainless", style="vision")
    for x in (a + 0.95, a + 1.75):
        S.put(B, "uf_kiosk", x, 1.3, 180)
    S.box(B, "un_wall", X[1], y + 0.10, 2.40, X[3] - 0.45, y + 0.30, B.h - 0.002, solid=False, skip="+y")
    S.box(B, TILE, X[3] - 0.60, 0.55, 0, X[3] - 0.45, z - 0.01, B.h - 0.002)       # the north end is closed
    S.box(B, TILE, X[3] + 0.42, 0.0, 0, end - 0.01, 0.15, B.h - 0.002)
    facing(B, S, 0.02, X[3] - 0.6, z, TILE, 2.8)
    for x in (2.0, 5.0, 8.0, 11.0, 14.0, 17.5):
        lit(B, S, x, y + 1.5, 2.8, 1.1)
    for x in (X[1] + 1.3, X[1] + 3.35, X[1] + 5.4, X[2] + 1.3, X[2] + 3.35, X[2] + 5.4):
        S.ceil(B, "un_globe", x, 3.2, drop=0.15)


# ---- seats -----------------------------------------------------------------------------------------------------------

def around(H, r, P, table, chair, u, v, rot, spots, tints=(TEAL,), top=None):
    """A table with seats round it: spots [(along, across, turn)] in the table's own frame, turn 0 looks to -across."""
    g = H.rng
    P.put(r, table, u, v, rot, **({"tint": top} if top else {}))
    f = math.radians(rot)
    c, s = math.cos(f), math.sin(f)
    for x, y, t in spots:
        k = dict(tint=g.choice(tints)) if chair == "un_chair" else {}
        P.put(r, chair, u + c * x - s * y, v + s * x + c * y, rot + t + (g.uniform(-6, 6) if k and g.random() < 0.35 else 0), **k)


def meal(H, r, P, u, v, few):
    if H.rng.random() < few:
        P.on(r, "tray_meal", u, v, 0.745, H.rng.choice((0, 90, 180, 270)), tint="#4a4c50")


FOUR = [(x, y, t) for x in (-0.29, 0.29) for y, t in ((0.62, 0), (-0.62, 180))]
TWO = [(0.0, 0.59, 0), (0.0, -0.59, 180)]
SIX = [(x, y, t) for x in (-0.76, 0.0, 0.76) for y, t in ((0.60, 0), (-0.60, 180))]
circle = lambda r, turn=45: [(r * math.sin(math.radians(a + turn)), -r * math.cos(math.radians(a + turn)), 180 + a + turn) for a in (0, 90, 180, 270)]


def partition(H, r, P, u0, v0, u1, v1, h=1.15):
    """Low walls between the aisle and the seats: grey-brown tile below, taupe above, a red line, a pale stone on top."""
    w = 0.09
    a, b, c, d = (u0 - w, v0, u0 + w, v1) if u0 == u1 else (u0, v0 - w, u1, v0 + w)
    for mat, y0, y1, e in (("un_brown", 0.0, 0.55, 0), ("un_taupe", 0.55, h - 0.09, 0), ("uf_coral", h - 0.09, h - 0.07, 0.003), ("un_base", h - 0.07, h - 0.04, 0.003)):
        P.box(r, mat, a - e, b - e, y0, c + e, d + e, y1, solid=False, skip="+y")
    P.box(r, "uf_cap", a - 0.03, b - 0.03, h - 0.04, c + 0.03, d + 0.03, h, solid=False)
    H.I.solid(r, (a, b, c, d), 0.0, h)


def booth(H, r, P, u, v):
    """Two benches and a table between, along u: 1.98 long, 1.32 deep."""
    P.put(r, "un_table", u, v, 90, tint=RUSTIC)
    for k in (-1, 1):
        P.put(r, "uf_bench", u + 0.69 * k, v, 270 if k > 0 else 90)
    meal(H, r, P, u, v + H.rng.choice((-0.3, 0.3)), 0.3)


def seats(H, P, W, C, D, E, F):
    g = H.rng
    mix = (TEAL, TEAL, COAL)
    for u in (20.3, 23.0):                                 # under the bulbs before the curry and the wok
        for v in (16.4, 19.3):
            around(H, W, P, "un_table_bar", "un_stool", u, v, 0, circle(0.68))
    around(H, W, P, "un_table_high", "un_stool", 27.0, 17.2, 0, SIX)
    # the blue tiles: long oak tables, round ones towards the aisle and the booths
    for v in (18.2, 21.6):
        around(H, C, P, "un_table_high", "un_stool_back", 42.7, v, 90, SIX)
    for u, v in ((39.6, 18.0), (39.6, 20.4), (41.1, 24.1), (43.6, 24.2)):
        around(H, C, P, "un_table_bar", "un_stool", u, v, 0, circle(0.68))
    # booths in three rows, the way in from the Link between the first and the second
    partition(H, D, P, LOW[0], 25.68, LOW[1], 25.68)
    for mat, y0, y1 in (("un_brown", 0.12, 0.55), ("un_taupe", 0.55, 1.06), ("uf_coral", 1.06, 1.08)):
        P.box(C, mat, LOW[0] + 0.02, 25.485, y0, LOW[1] - 0.02, 25.498, y1, solid=False)
    for v in (26.5, 34.75):
        for k in range(2):
            booth(H, D, P, 39.4 + 1.98 * k, v)
    booth(H, D, P, 41.3, 31.35)
    partition(H, D, P, LOW[0], 35.62, DEEP - 0.01, 35.62)
    # the hall: high tables along the aisle, tables for four on the carpet
    partition(H, E, P, 37.6, 36.1, 37.6, 38.7)
    for v in (42.4, 45.5):
        around(H, E, P, "un_table_high", "un_stool", 38.75, v, 90, SIX)
    rows = (37.1, 39.2, 41.3, 43.4, 45.5)
    for v in rows:
        for u in (41.8,) if v == 39.2 else (41.3,):
            if v == 37.1 and u == 41.3:
                around(H, E, P, "un_table_round", "un_chair", 40.4, v + 0.2, 0, circle(0.84, 0), mix, OAK)
            else:
                around(H, E, P, "un_table", "un_chair", u, v, 0, FOUR, mix, g.choice((RUSTIC, RUSTIC, OAK)))
                meal(H, E, P, u, v, 0.25)
    for v in (44.3, 46.3):                                 # behind the shop
        for u in (43.9, 46.4):
            around(H, E, P, "un_table", "un_chair", u, v, 0, FOUR, mix, g.choice((RUSTIC, RUSTIC, OAK)))
            meal(H, E, P, u, v, 0.25)
        around(H, E, P, "un_table_two", "un_chair", 48.75, v, 0, TWO, mix, RUSTIC)
        around(H, F, P, "un_table", "un_chair", 51.6, v, 0, FOUR, mix, RUSTIC)
    # towards the windows
    for v in rows:
        for u in (54.9, 58.5, 60.9) if v == 39.2 else (54.9, 57.2, 59.4, 61.6):
            if v == 43.4 and u in (54.9, 59.4):
                around(H, F, P, "un_table_round", "un_chair", u, v, 0, circle(0.84, 0), mix, OAK)
            else:
                around(H, F, P, "un_table", "un_chair", u, v, 0, FOUR, mix, g.choice((RUSTIC, RUSTIC, OAK)))
                meal(H, F, P, u, v, 0.25)
    for k in range(5):
        around(H, F, P, "un_table_two", "un_chair", 64.25, 37.6 + 2.05 * k, 0, TWO, (TEAL,), RUSTIC)


def things(H, P, W, C, D, E, F):
    """Where one orders alone, takes a drink, leaves the tray."""
    for u, rot in ((21.75, 270), (23.25, 90)):             # on both sides of the column before the wok
        P.put(W, "uf_kiosk", u, 22.6, rot)
    S = Plan(H.I, (TILES - 0.02, H.fv0 + 0.86), 180)       # drinks, beside the way to the lounge
    line(C, S, "self", 0, 3, on=((0.7, "uf_soda"), (1.9, "uf_soda"), (2.7, "glasses_row"), (3.2, "uf_cutlery")))
    H.I.sign(C, "front", 42.9, 2.55, 1.6, 0.30, "DRINKS", mat="uf_sign_white", board="un_slate")
    for r, u, v in ((W, 28.6, 19.4), (E, 41.5, 47.7), (F, 52.8, 47.7), (F, 61.6, 47.7)):
        P.put(r, "un_bins", u, v)
    P.put(C, "un_bins", TILES - 0.3, 16.6, 270)
    H.I.wall_put(C, "clock_wall", "right", 18.6, y=0.2)
    H.I.wall_put(C, "fw_mural_leaf", "right", 22.4)
    for r, u, v in ((W, 25.0, 15.4), (C, 44.35, 19.9), (F, 58.1, 47.9), (E, 46.3, 47.7)):
        P.put(r, "un_plant", u, v, 30)


def furnish(H):
    H.rng = H.b.rng("food court")
    W, B, C, D, E, F = (H.r["food " + n] for n in ("west court", "counters", "high tables", "booths", "hall", "window side"))
    P = Plan(H.I, (0.0, 0.0), 0)
    floors(H, P, W, B, C, D, E, F)
    ceiling(H, P, W, B, C, D, E, F)
    columns(H, W, C, D, E, F)
    for station in (curry, wok, grain, tacos):
        station(H, W)
    bays(H, B)
    seats(H, P, W, C, D, E, F)
    things(H, P, W, C, D, E, F)
