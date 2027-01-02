"""The two places of union.py one meets on coming into the food court from the Link: on the left the coffee bar, on the right the
convenience store. The owner knows the building and says so (1 January 2027); the architect's pictures show the coffee bar on that
side, with the blue tiles and the counters beyond it. What each looks like and what is a guess: refs/survey/student-union-inside.md.

The coffee bar's counter bends round its corner: one orders on the long side, fetches it on the short one towards the way in. Its
tables go on to the glass at the avenue. No real name, mark or slogan on either.
"""
import math

from .union import COFFEE, HIGH, SHOP, TO_LOBBY

TEALC, GREYC = "#6cb0ac", "#4a4d52"                       # the two colours of the shell chairs
SAND, PALE = "#a98a68", "#d8d2c4"                         # table tops
SEA, STONE = "#2f7076", "#6b6a68"                         # cloth
WEST, FACE, NORTH = 45.0, 48.25, 24.7                     # the bar: its green wall (u), its long front (u), its short front (v)
POST = (47.8, 22.6)                                       # the column of the building in its corner
WAY, PANE = (48.4, 53.2), (43.45, 47.2)                   # the shop's front: what stands open, what is glass (u)
LOW, TOP = 2.72, 3.10                                     # the oak hood: lower and upper edge


def shell(H):
    H.cell("coffee place", 0, COFFEE, use="cafe")
    H.cell("shop", 0, SHOP, use="shop", floor="un_stone")


def ways(H):
    hall, bar, shop, lobby = (H.r[n] for n in ("food booths", "coffee place", "shop", "entry lobby"))
    H.way(hall, bar, WEST + 0.06, 53.65, HIGH)              # the bar has no front of its own
    H.way(bar, lobby, TO_LOBBY[0], 25.5, TO_LOBBY[2], 1)
    H.way(hall, shop, *WAY, 2.85, mat="un_frame")
    H.pane(H.way(hall, shop, *PANE, 2.85, mat="un_frame", y0=0.02), 1.25)


def furnish(H):
    bar(H), tables(H), front(H), shop(H)


# ---- the coffee bar --------------------------------------------------------------------------------------------------

def cup(H, r, u, v, y, rot, k=0.44):
    """The sign that hangs out over the way: a green disc, on both sides a white cup with its steam."""
    for side in (0, 180):
        with H.I.frame(r, u, v, rot + side) as m:
            n = 26
            ring = [(k * math.cos(2 * math.pi * i / n), y + k * math.sin(2 * math.pi * i / n)) for i in range(n)]
            m.slab("un_go", ring, 0.0, 0.035)
            m._fan("un_letter", [(a * 0.93, y + (b - y) * 0.93, 0.037) for a, b in ring]), m._fan("un_go", [(a * 0.87, y + (b - y) * 0.87, 0.039) for a, b in ring])
            q = lambda *p: m._fan("un_letter", [(x * k, y + h * k, 0.042) for x, h in p])
            q((-0.27, -0.50), (0.21, -0.50), (0.33, 0.06), (-0.39, 0.06)), q((-0.43, 0.09), (0.37, 0.09), (0.37, 0.16), (-0.43, 0.16))
            q((0.33, -0.08), (0.52, -0.08), (0.52, 0.0), (0.33, 0.0)), q((0.45, -0.30), (0.52, -0.30), (0.52, -0.08), (0.45, -0.08)), q((0.27, -0.36), (0.52, -0.36), (0.52, -0.29), (0.27, -0.29))
            for x in (-0.20, 0.0, 0.20):
                q((x - 0.06, 0.26), (x - 0.01, 0.26), (x + 0.05, 0.42), (x, 0.42)), q((x, 0.42), (x + 0.05, 0.42), (x, 0.58), (x - 0.05, 0.58))
    H.box(r, "un_black", u - 0.014, v - 0.014, y + k, u + 0.014, v + 0.014, r.h - 0.002, False, "+y-y")


def bar(H):
    """LOOK: a green wall, a counter of oak slats under a hood of oak, white boards in black frames, a case of pastries, cups in all
    colours, the place where orders wait at the corner next to the way in."""
    I, r = H.I, H.r["coffee place"]
    on = lambda n, u, v, rot=90, h=1.0, **k: I.put(r, n, u, v, rot, y=h, loose=True, **k)
    # the building's column, in oak up to the hood
    pu, pv = POST
    H.box(r, "un_base", pu - 0.46, pv - 0.46, 0, pu + 0.46, pv + 0.46, 0.12, False), H.box(r, "un_oak", pu - 0.45, pv - 0.45, 0.12, pu + 0.45, pv + 0.45, LOW, False, "+y-y")
    for k in range(7):
        H.box(r, "un_rustic", pu + 0.45, pv - 0.42 + 0.14 * k - 0.012, 0.14, pu + 0.456, pv - 0.42 + 0.14 * k + 0.012, LOW, False, "-u+y-y")
    I.solid(r, (pu - 0.45, pv - 0.45, pu + 0.45, pv + 0.45), 0, 2.4)
    # the counters: till, till, two cases, things for sale; round the corner what is ready
    slat = dict(tint2="#4a474a")
    u = FACE - 0.375
    for k, n in enumerate(("slat", "slat", "slat", "pastry", "pastry", "slat")):
        I.put(r, "fw_counter_slat" if n == "slat" else "counter_pastry", u, 15.55 + 1.2 * k, 90, **(slat if n == "slat" else {"tint": "#c9a06c"}))
    I.put(r, "fw_counter_slat", u, 23.66, 90, **slat)
    for k in range(2):
        I.put(r, "fw_counter_slat", WEST + 0.63 + 1.2 * k, NORTH - 0.375, 180, **slat)
    H.box(r, "un_oak", WEST + 2.43, NORTH - 0.44, 0.1, FACE - 0.03, NORTH - 0.03, 0.96), H.box(r, "un_counter", WEST + 2.43, NORTH - 0.44, 0.96, FACE, NORTH, 1.0, False)
    H.box(r, "un_oak", FACE - 0.72, 14.31, 0, FACE - 0.66, 14.94, 1.0)       # a low gate for whoever works here
    for v in (16.75, 17.95):
        on("till", u, v)
    on("condiments", FACE - 0.3, 15.35)
    with I.frame(r, u, 21.55, 90) as m:                    # tumblers in rows of one colour
        m.box("un_black", -0.5, 1.0, -0.22, 0.5, 1.06, 0.26, "-y"), m.box("un_black", -0.5, 1.06, -0.22, 0.5, 1.13, 0.04, "-y")
        for i in range(8):
            for z, y in ((0.15, 1.06), (-0.09, 1.13)):
                c = ("#c8342f", "#e0662f", "#2f8a6a", "#54b0a0", "#6a4a9a", "#b8447a", "#2c6fa8", "#1f4a44")[(i + (z < 0) * 3) % 8]
                m.cyl(c, -0.42 + 0.12 * i, z, y, y + 0.20, 0.032, 0.044, n=6), m.rod("un_go", (-0.42 + 0.12 * i, y + 0.20, z), (-0.41 + 0.12 * i, y + 0.27, z), 0.005, 3)
    with I.frame(r, WEST + 1.25, NORTH - 0.40, 180) as m:  # where orders wait: a shelf on the counter, cups and bags on it
        for x in (-1.05, 0.0, 1.05):
            m.box("un_black", x - 0.012, 1.0, -0.16, x + 0.012, 1.40, -0.13, "-y"), m.box("un_black", x - 0.012, 1.0, 0.11, x + 0.012, 1.40, 0.14, "-y")
        m.box("un_oak", -1.1, 1.40, -0.17, 1.1, 1.43, 0.15)
        for i in range(9):
            x = -0.96 + 0.24 * i
            if i % 4 == 2:
                for y in (1.0, 1.43):
                    m.box("#be925f", x - 0.085, y, -0.06, x + 0.085, y + 0.25, 0.08, "-y")
            else:
                for y in (1.0, 1.43) if i % 2 else (1.43,):
                    m.cyl("un_white", x, 0.02, y, y + 0.125, 0.032, 0.043, n=7), m.cyl("un_go", x, 0.02, y + 0.04, y + 0.085, 0.039, 0.042, n=7, caps=False), m.cyl("un_white", x, 0.02, y + 0.125, y + 0.142, 0.047, 0.043, n=7)
    on("fw_cups", FACE - 0.35, 23.4), on("fw_syrups", FACE - 0.45, 24.0)
    # the hood, lit along its edge, and over it the white field with the word
    for a, b, c, d in ((FACE - 1.35, 14.3, FACE + 0.22, NORTH + 0.22), (WEST + 0.01, NORTH - 1.15, FACE - 1.35, NORTH + 0.22)):
        H.box(r, "un_oak", a, b, LOW, c, d, TOP, False)
    H.box(r, "un_wall", FACE - 1.2, 14.3, TOP, FACE - 0.02, NORTH - 0.02, HIGH - 0.002, False, "+y-y"), H.box(r, "un_wall", WEST + 0.01, NORTH - 1.0, TOP, FACE - 1.2, NORTH - 0.02, HIGH - 0.002, False, "+y-y")
    H.box(r, "un_glow_warm", FACE + 0.10, 14.4, LOW - 0.02, FACE + 0.15, NORTH + 0.12, LOW + 0.002, False, "+y"), H.box(r, "un_glow_warm", WEST + 0.1, NORTH + 0.10, LOW - 0.02, FACE + 0.10, NORTH + 0.15, LOW + 0.002, False, "+y")
    for v in (15.8, 17.4, 19.0, 20.6, 23.9):
        I.ceil_put(r, "un_spot", FACE - 0.7, v, drop=HIGH - LOW + 0.01, loose=True)
    for w in (WEST + 0.8, WEST + 2.0):
        I.ceil_put(r, "un_spot", w, NORTH - 0.6, drop=HIGH - LOW + 0.01, loose=True)
    H.words(r, "COFFEE BAR", FACE - 0.005, 19.0, 3.52, 90, 0.44, 5.4, "un_go"), H.words(r, "COFFEE BAR", (WEST + FACE) / 2, NORTH - 0.005, 3.52, 180, 0.40, 2.9, "un_go")
    H.words(r, "PICK UP", (WEST + FACE) / 2, NORTH + 0.225, 2.91, 180, 0.16, 1.6, "un_ink"), H.words(r, "ORDER HERE", FACE + 0.225, 17.35, 2.91, 90, 0.16, 2.2, "un_ink")
    cup(H, r, FACE + 0.85, NORTH - 0.1, 3.05, 90)
    # along the green wall: work top, machines, boards
    H.box(r, "un_oak", WEST + 0.01, 14.7, 0, WEST + 0.62, 23.3, 0.88), H.box(r, "un_counter", WEST + 0.01, 14.66, 0.88, WEST + 0.66, 23.34, 0.92, False)
    for n, v in (("fw_tea_urns", 15.3), ("microwave", 16.4), ("coffee_urn", 17.5), ("coffee_urn", 18.1), ("coffee_grinder", 19.3), ("espresso_machine", 20.2), ("espresso_machine", 21.5), ("coffee_grinder", 22.4)):
        on(n, WEST + 0.34, v, 90, 0.92)
    for v in (16.1, 18.5, 20.9):
        with I.frame(r, WEST + 0.012, v, 90) as m:
            m.box("un_black", -1.05, 1.72, 0, 1.05, 2.56, 0.03, "-z"), m.box("un_black", -1.0, 2.62, 0.02, 1.0, 2.66, 0.12), m.box("un_glow_warm", -0.98, 2.612, 0.03, 0.98, 2.62, 0.11, "+y")
            for x in (-0.50, 0.50):
                m.box("un_white", x - 0.47, 1.77, 0.03, x + 0.47, 2.51, 0.036, "-z"), m.box("un_go", x - 0.30, 2.42, 0.036, x + 0.30, 2.455, 0.039, "-z")
                for i in range(7):
                    w = 0.52 - 0.08 * (i * 2 % 3)
                    m.quad("un_ink", (x - 0.40, 2.33 - 0.075 * i, 0.038), (x - 0.40 + w, 2.33 - 0.075 * i, 0.038), (x - 0.40 + w, 2.352 - 0.075 * i, 0.038), (x - 0.40, 2.352 - 0.075 * i, 0.038))
                    m.quad("un_ink", (x + 0.28, 2.33 - 0.075 * i, 0.038), (x + 0.40, 2.33 - 0.075 * i, 0.038), (x + 0.40, 2.352 - 0.075 * i, 0.038), (x + 0.28, 2.352 - 0.075 * i, 0.038))


def tables(H):
    """LOOK: high oak tables at the tall windows, a low shelf with cups, small tables beside. Benches before the washrooms' wall."""
    I, r = H.I, H.r["coffee place"]
    for k, v in enumerate((18.2, 19.45, 20.7, 21.95)):     # across from the counter
        I.put(r, "un_bench", 53.69, v, 270, tint="#3f6a50", loose=True)
        H.seats(r, 52.72, v, 270, "un_table_two", 1, tint=TEALC if k % 2 else GREYC, top=SAND)
    for v, n in ((18.8, "picture_abstract"), (21.3, "picture_abstract")):
        I.put(r, n, 53.69, v, 270, loose=True)
    I.put(r, "uf_belt", 49.25, 18.85, 0)                    # the line stands south of it
    with I.frame(r, 52.2, 14.9, 90) as m:                  # cups and beans on a low shelf
        for h in (0.42, 0.86):
            m.box("un_oak", -1.0, h - 0.03, -0.24, 1.0, h, 0.24)
        for x in (-0.98, 0.98):
            for z in (-0.22, 0.22):
                m.box("un_black", x - 0.015, 0, z - 0.015, x + 0.015, 0.86, z + 0.015, "-y")
        m.box("un_oak", -0.96, 0.02, -0.2, 0.96, 0.28, 0.2)
        for k in range(15):
            for h, z in ((0.86, -0.1), (0.86, 0.1), (0.42, 0.08)):
                c = ("#2f7d5a", "#1f4a44", "#e9e6dc", "#c8553a", "#54b0a0")[(k // 3 + (z > 0) + (h < 0.5)) % 5]
                m.cyl(c, -0.88 + 0.126 * k, z, h, h + (0.2 if k % 2 else 0.15), 0.036, 0.044, n=6)
    I.solid(r, (52.2 - 0.26, 13.9, 52.2 + 0.26, 15.9), 0, 1.05)
    # things for the cup, bins
    H.box(r, "un_oak", 48.12, 12.2, 0, 48.62, 13.9, 0.92), H.box(r, "un_counter", 48.12, 12.16, 0.92, 48.66, 13.94, 0.96, False)
    for n, v in (("fw_cups", 12.5), ("condiments", 13.05), ("fw_syrups", 13.55)):
        I.put(r, n, 48.38, v, 90, y=0.96, loose=True)
    I.put(r, "un_bins", 64.2, 11.6, 270)
    # at the windows to the avenue: high tables; along the east side small ones; between them round ones
    for u in (50.4, 53.8, 57.2, 60.6):
        H.seats(r, u, 2.0, 0, "un_table_high", 6, "un_stool_back", out=0.47)
        I.ceil_put(r, "pendant_drum", u, 2.0, loose=True)
    for v in (4.4, 6.2, 8.0):
        H.seats(r, 63.2, v, 90, "un_table_two", 2, tint=GREYC, top=SAND)
    for u, v in ((50.3, 5.4), (53.6, 5.8), (57.0, 5.6), (60.2, 6.0), (60.0, 9.6), (56.4, 9.6)):
        H.round(r, u, v, 45 if u != 53.6 else 20, 4, TEALC if u > 52 else GREYC)
    # soft seats before the green wall, where it is quiet
    H.box(r, "un_green", 54.02, 17.09, 0.15, 64.53, 17.118, 3.0, False, "+v")
    for u, c in ((57.0, STONE), (61.6, SEA)):
        H.flat(r, "un_carpet", (u - 1.9, 13.2, u + 1.9, 17.05), 0.012)
        I.put(r, "un_sofa", u - 0.9, 16.5, 0, tint=c), I.put(r, "un_sofa", u + 0.9, 16.5, 0, tint=c)
        I.put(r, "un_low_table", u - 0.9, 15.3), I.put(r, "un_low_table", u + 0.9, 15.3)
        I.put(r, "un_armchair", u - 0.9, 14.1, 180, tint="#b08a4a"), I.put(r, "un_armchair", u + 0.9, 14.1, 180, tint=c)
        I.ceil_put(r, "pendant_drum", u, 15.3, loose=True)
        I.put(r, "picture_abstract", u, 17.085, 0, loose=True)
    for u, v in ((64.0, 1.0), (48.6, 6.9), (64.1, 13.0), (54.5, 16.6)):
        I.put(r, "un_plant", u, v)
    H.beam(r, 48.1, 7.1, 64.55, 7.75), H.beam(r, FACE + 0.3, 13.85, 64.55, 14.45)
    H.lines(r, (50.6, 54.2, 57.8, 61.4), (4.6, 9.2, 12.4)), H.lines(r, (50.9,), (16.2, 19.0, 21.8))
    I.wall_put(r, "un_screen_news", "left", 13.0), I.wall_put(r, "picture_abstract", "left", 6.6)


# ---- the convenience store -------------------------------------------------------------------------------------------

def front(H):
    """ESTIMATE: a wide open way in, glass beside it, the word on a red band over both, a board that hangs out over the way."""
    I, r = H.I, H.r["food booths"]
    u0, u1, v = SHOP[0] - 0.24, SHOP[2] - 0.03, SHOP[1] - 0.28
    H.box(r, "un_frame", u0, v - 0.05, 2.85, u1, v, 2.95, False, "+v"), H.box(r, "un_shopred", u0, v - 0.14, 2.95, u1, v, 3.68, False, "+v")
    H.box(r, "un_glow_warm", u0 + 0.1, v - 0.12, 2.935, u1 - 0.1, v - 0.08, 2.95, False, "+y")
    H.words(r, "CORNER SHOP", (WAY[0] + WAY[1]) / 2, v - 0.145, 3.315, 0, 0.42, 4.4, "un_letter"), H.words(r, "SNACKS  DRINKS  PAPERS", (PANE[0] + PANE[1]) / 2, v - 0.145, 3.315, 0, 0.2, 3.5, "un_letter")
    for a, b in ((u0, PANE[0]), (PANE[1], WAY[0]), (WAY[1], u1)):                  # the wall between, dark up to the band
        H.box(r, "un_frame", a + 0.004, v - 0.03, 0, b - 0.004, v, 2.85, False, "+v")
    for text, side in (("SHOP", 90), ("SHOP", 270)):
        H.words(r, text, 47.8 + (0.04 if side == 90 else -0.04), v - 0.62, 2.66, side, 0.2, 0.7, "un_letter")
    H.box(r, "un_shopred", 47.76, v - 1.02, 2.46, 47.84, v - 0.22, 2.86, False), H.box(r, "un_black", 47.785, v - 0.22, 2.60, 47.815, v, 2.72, False)


def shop(H):
    """READ: a convenience store is in the building; coffee and filled rolls are sold there too. OWNER: on the right as one comes in.
    How it is fitted: ESTIMATE."""
    I, r = H.I, H.r["shop"]
    u0, v0, u1, v1 = SHOP
    H.column(r, 47.8, 39.5)
    for k in range(7):                                     # cold drinks all along the back
        I.wall_put(r, "fridge_drinks_double", "back", u0 + 0.95 + 1.42 * k)
    H.box(r, "un_shopred", u0 + 0.01, v1 - 0.10, 2.25, u1 - 0.01, v1, 2.95, False, "+v")
    for text, u in (("COLD DRINKS", 45.2), ("MILK & JUICE", 51.0)):
        H.words(r, text, u, v1 - 0.105, 2.60, 0, 0.26, 3.6, "un_letter")
    for k in range(2):                                     # filled rolls and salads in the open cooler, then shelves
        I.wall_put(r, "fw_cooler", "left", 37.2 + 2.42 * k)
    I.wall_put(r, "shelf_shop", "left", 35.3)
    for v in (36.6, 37.82, 39.04, 40.26):
        I.wall_put(r, "shelf_shop_drinks" if v == 39.04 else "shelf_shop", "right", v)
    for text, wall, at in (("SANDWICHES", 90, 38.4), ("SNACKS", 270, 38.4)):
        H.words(r, text, u0 + 0.012 if wall == 90 else u1 - 0.012, at, 2.60, wall, 0.24, 2.8, "un_shopred")
    for u, v, n in ((45.95, 35.4, 2), (48.52, 35.4, 2), (51.1, 37.3, 2)):           # runs of shelves, the ways between them 1.6 m
        for k in range(n):
            I.put(r, "gondola" if k % 2 else "gondola_b", u, v + 1.21 * k, 90)
        I.put(r, "gondola_end", u, v - 0.63, 0), I.put(r, "gondola_end", u, v + 1.21 * n - 0.58, 180)
    # by the way in: two tills, what hangs behind them, papers, ice cream; hot drinks to pour oneself
    for v in (33.0, 34.9):
        I.put(r, "counter_shop", 51.9, v, 270, tint="#8a3038")
    for v in (32.7, 33.92, 35.14):
        I.wall_put(r, "shelf_shop", "right", v)
    with I.frame(r, 47.72, 32.45, 90) as m:                # the papers lie on steps, they look at who comes in
        m.box("un_black", -0.62, 0, -0.30, 0.62, 0.30, 0.34, "-y"), m.box("un_black", -0.62, 0.30, -0.30, 0.62, 1.15, -0.26)
        for j in range(3):
            y, z = 0.34 + 0.26 * j, 0.32 - 0.20 * j
            m.box("un_black", -0.62, y - 0.05, z - 0.22, 0.62, y, z, "-z")
            for i in range(4):
                x = -0.45 + 0.30 * i
                m.box("un_white", x - 0.13, y, z - 0.20, x + 0.13, y + 0.10, z - 0.015, "-y"), m.box("un_ink", x - 0.11, y + 0.055, z - 0.015, x + 0.11, y + 0.08, z - 0.012, "-z")
                m.box(("un_shopred", "un_slate", "un_teal")[(i + j) % 3], x - 0.11, y + 0.1, z - 0.18, x + 0.02, y + 0.103, z - 0.07, "-y"), m.box("un_ink", x - 0.11, y + 0.1, z - 0.055, x + 0.11, y + 0.103, z - 0.035, "-y")
    I.solid(r, (47.42, 31.83, 48.06, 33.07), 0, 1.15)
    I.put(r, "freezer_chest", 44.9, 31.75, 180)
    H.box(r, "un_shopred", u0 + 0.01, 32.3, 0, u0 + 0.6, 34.5, 0.91), H.box(r, "un_counter", u0 + 0.01, 32.26, 0.91, u0 + 0.64, 34.54, 0.95, False)
    for v, n in ((32.7, "coffee_urn"), (33.1, "coffee_urn"), (33.7, "fw_cups"), (34.15, "fw_donuts")):
        I.put(r, n, u0 + 0.33, v, 90, y=0.95, loose=True)
    H.words(r, "HOT COFFEE", u0 + 0.012, 33.4, 1.75, 90, 0.17, 1.9, "un_shopred")
    H.lines(r, (44.9, 48.0, 51.2), (32.6, 35.2, 37.8, 40.6))
