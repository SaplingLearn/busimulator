"""The other rooms of union.py: coffee place, shop, passage to the Link with stair and lift, back court and its two lounges.

Known from pictures or from the university's pages: that they are there and what they look like. Their walls are estimates, see
refs/survey/student-union-inside.md.
"""
import math

from ._cds_kit import face
from .union import COFFEE, COLS_U, HIGH, LINK, PASSAGE, SHOP, TO_COFFEE, TO_COURT, TO_COURT_EAST, TO_PASSAGE

TEALC, GREYC = "#6cb0ac", "#4a4d52"                       # the two colours of the shell chairs
RUSTIC, SAND, PALE = "#8a6248", "#a98a68", "#d8d2c4"      # table tops
COURT = [(31.55, 50.28), (66.35, 50.28), (66.35, 58.15), (64.45, 58.15), (64.45, 63.72), (31.55, 63.72)]
RIVER = [(3.5, 50.3), (31.27, 50.3), (31.27, 63.72), (4.8, 63.72), (4.7, 58.3), (2.54, 58.3)]
ACADEMY = [(2.8, 64.02), (28.3, 64.02), (28.17, 74.88), (3.14, 80.19)]
STAIR = (55.2, 33.0, 64.4, 35.45)


def shell(H):
    I, b = H.I, H.b
    cell = H.cell
    lobby = H.r["entry lobby"]
    coffee = cell("coffee place", 0, COFFEE, use="cafe")
    shop = cell("shop", 0, SHOP, use="shop", floor="un_stone")
    u0, v0, u1, v1 = PASSAGE
    link = cell("link passage", 0, (u0, v0, u1, STAIR[1] - 0.3), use="lobby")
    stair = cell("main stair", 0, STAIR, use="stair", h=7.6, floor="un_floor_dark", windows=False)
    wash = dict(use="washroom", floor="un_floor_dark", wall="un_tile", ceil="ceiling_white", h=2.7, windows=False)
    w1, w2 = cell("washroom 1", 0, (54.0, 17.42, 59.15, 23.0), **wash), cell("washroom 2", 0, (59.45, 17.42, 64.55, 23.0), **wash)
    for w in b.windows:
        if not w.storey and w.u > 64.5 and 17.4 < w.v < 23 and abs(w.facing - 90) < 5:
            I.skip_window(w.i, "washroom")
    court = cell("back court", 0, COURT, use="dining hall")
    river = cell("river lounge", 0, RIVER, use="lounge")
    academy = cell("long room", 0, ACADEMY, use="dining hall")

    H.way(lobby, shop, 9.5, 12.9, 2.75, 1), H.way(lobby, coffee, 7.8, 11.8, 3.1, 1)
    H.way(link, stair, 55.3, 57.3, 2.95)
    for r, at in ((w1, 58.2), (w2, 60.4)):
        I.door(link, r, at=at, w=0.95, h=2.1, leaf="un_oak", frame="un_frame", style="flush", into=r)
    H.way(court, river, 52.0, 61.6, 3.3, 1)
    for at in (9.0, 22.0):                                 # dark french doors, pushed back all day
        I.door(river, academy, at=at, w=1.9, h=2.4, leaf="un_walnut", leaves=2, frame="un_walnut", style="glass", glazed=1.0, state="open", into=academy)
    I.link(link, "way/130209089", LINK[:2], y=0.0, w=LINK[2], h=LINK[3], leaf=None, frame="un_frame")


def food_ways(H):
    """From the food court into these rooms; its own rooms are called "food ..."."""
    def to(room, lo, hi, h, axis):
        done = 0
        for n in sorted(k for k in H.r if k.startswith("food ")):
            try:
                H.way(H.r[n], H.r[room], lo, hi, h, axis)
                done += 1
            except ValueError:
                pass
        if not done:
            raise ValueError(f"no room of the food court lies at {room}")
    to("coffee place", *TO_COFFEE, 0), to("link passage", *TO_PASSAGE, 1), to("back court", *TO_COURT, 0), to("back court", *TO_COURT_EAST, 0)


def furnish(H):
    coffee(H), shop(H), passage(H), court(H), river(H), academy(H)


# ---- the coffee place ------------------------------------------------------------------------------------------------

def coffee(H):
    """LOOK: a green wall, a counter of oak slats under a hood of oak, high tables at the tall windows, a low shelf with cups."""
    I, r = H.I, H.r["coffee place"]
    y = 14.6                                               # the counter's front
    H.box(r, "un_green", 54.02, 17.09, 0.15, 66.0, 17.118, 3.0, False, "+v")
    # the oak hood over the counter, its edge lit
    H.box(r, "un_oak", 55.0, y - 0.15, 2.72, 64.5, y + 1.0, 3.12, False)
    H.box(r, "un_glow_warm", 55.1, y - 0.05, 2.70, 64.4, y, 2.722, False, "+y")
    for u in (56.4, 58.6, 60.8, 63.0):
        I.ceil_put(r, "un_spot", u, y + 0.5, drop=HIGH - 2.71, loose=True)
    kinds = ("fw_counter_slat", "counter_pastry", "counter_pastry", "fw_counter_slat", "fw_counter_slat", "fw_counter_slat", "fw_counter_slat")
    for k, n in enumerate(kinds):
        I.put(r, n, 55.7 + 1.21 * k, y + 0.375, 0, **({"tint2": "#4a474a"} if "slat" in n else {}))
    on = lambda n, u, v, rot=0, h=1.0: I.put(r, n, u, v, rot, y=h, loose=True)
    on("till", 59.5, y + 0.36), on("till", 60.7, y + 0.36), on("fw_cups", 62.1, y + 0.45), on("fw_syrups", 62.9, y + 0.5), on("trays", 55.7, y + 0.4)
    # the work top along the wall
    H.box(r, "un_oak", 55.6, 16.50, 0, 63.6, 17.09, 0.88), H.box(r, "un_counter", 55.55, 16.46, 0.88, 63.65, 17.09, 0.92, False)
    for n, u in (("espresso_machine", 57.0), ("espresso_machine", 58.3), ("coffee_grinder", 59.1), ("coffee_urn", 60.0), ("fw_tea_urns", 61.4), ("microwave", 62.8)):
        on(n, u, 16.76, 0, 0.92)
    for u in (57.2, 59.6, 62.0):                           # the boards on the wall
        H.box(r, "un_base", u - 1.0, 17.04, 1.95, u + 1.0, 17.09, 2.62, False, "+v")
        for k in range(5):
            w = 0.75 - 0.12 * (k * 2 % 3)
            H.box(r, "un_letter", u - 0.88, 17.034, 2.42 - 0.1 * k, u - 0.88 + w, 17.04, 2.45 - 0.1 * k, False, "+v")
            H.box(r, "un_glow_warm", u + 0.55, 17.034, 2.42 - 0.1 * k, u + 0.8, 17.04, 2.45 - 0.1 * k, False, "+v")
    H.words(r, "COFFEE BAR", 59.8, y - 0.155, 2.92, 0, 0.24, 4.2, "un_ink")
    # where one picks it up, things for the cup, bins
    H.box(r, "un_oak", 51.6, 12.95, 0, 53.6, 13.45, 0.92), H.box(r, "un_counter", 51.56, 12.91, 0.92, 53.64, 13.49, 0.96, False)
    on("fw_cups", 52.0, 13.2, 0, 0.96), on("condiments", 52.6, 13.2, 0, 0.96), on("fw_syrups", 53.2, 13.2, 0, 0.96)
    I.put(r, "un_bins", 65.7, 12.6, 270)
    # the shelf with cups and beans in the middle
    with I.frame(r, 56.6, 10.6, 90) as m:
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
    I.solid(r, (56.6 - 0.26, 9.6, 56.6 + 0.26, 11.6), 0, 1.05)
    # at the windows to the avenue: high tables; along the east side small ones; between them round ones
    for u in (50.4, 53.8, 57.2, 60.6):
        H.seats(r, u, 2.0, 0, "un_table_high", 6, "un_stool_back", out=0.47)
        I.ceil_put(r, "pendant_drum", u, 2.0, loose=True)
    for v in (4.4, 6.2, 8.0):
        H.seats(r, 63.2, v, 90, "un_table_two", 2, tint=GREYC, top=SAND)
    for u, v in ((50.3, 5.4), (53.6, 5.8), (57.0, 5.6), (60.2, 6.0), (60.0, 9.4)):
        H.round(r, u, v, 45 if u != 53.6 else 20, 4, TEALC if u > 52 else GREYC)
    for u, v in ((64.0, 1.0), (48.6, 6.9), (65.6, 10.95)):
        I.put(r, "un_plant", u, v)
    H.beam(r, 48.1, 7.1, 64.36, 7.75)
    H.lines(r, (50.6, 54.2, 57.8, 61.4), (4.6, 9.2, 12.4))
    I.wall_put(r, "un_screen_news", "left", 13.0), I.wall_put(r, "picture_abstract", "left", 6.6)


# ---- the shop --------------------------------------------------------------------------------------------------------

def shop(H):
    """READ: a convenience store is in the building. Where, and how it looks: ESTIMATE."""
    I, r = H.I, H.r["shop"]
    u0, v0, u1, v1 = SHOP
    H.words(H.r["entry lobby"], "CORNER SHOP", 22.35 + 0.012, 11.2, 3.02, 90, 0.26, 3.2, "un_teal")
    for k in range(6):
        I.wall_put(r, "fridge_drinks_double", "back", 7.2 + 1.42 * k)
    for k in range(4):
        I.wall_put(r, "shelf_shop" if k % 2 else "shelf_shop_drinks", "back", 16.0 + 1.22 * k)
    for u in (8.6, 11.4, 14.2):                            # three runs of shelves, the ways between them 1.8 m wide
        for k in range(5):
            I.put(r, "gondola" if k % 2 else "gondola_b", u, 3.6 + 1.21 * k, 90)
        I.put(r, "gondola_end", u, 2.96, 0), I.put(r, "gondola_end", u, 9.09, 180)
    I.put(r, "freezer_chest", 11.4, 10.9, 0)
    # by the way out: two tills, sandwiches, papers
    for v in (4.4, 6.9):
        I.put(r, "counter_shop", 19.6, v, 270)
    H.box(r, "un_teal", 21.2, 3.2, 0, 21.75, 8.1, 0.95), H.box(r, "un_counter", 21.16, 3.16, 0.95, 21.79, 8.14, 0.99, False)
    for v, n in ((4.0, "coffee_urn"), (5.6, "fw_boxes"), (7.2, "microwave")):
        I.put(r, n, 21.45, v, 270, y=0.99, loose=True)
    I.put(r, "un_rack", 17.2, 1.0, 180), I.put(r, "display_case", 17.4, 9.4, 0), I.put(r, "un_plant", 21.6, 1.0)
    I.put(r, "rack_clothes", 17.3, 11.4, 0)
    for text, u in (("COLD DRINKS", 10.7), ("SNACKS", 17.8)):
        H.words(r, text, u, v1 - 0.012, 2.62, 0, 0.22, 3.6, "un_teal")
    H.lines(r, (8.4, 12.2, 16.0, 19.8), (2.4, 5.6, 8.8, 12.0))
    H.beam(r, u0, 6.9, u1, 7.45, 3.6)


# ---- the passage to the Link: stair, lift, washrooms --------------------------------------------------------------------

def passage(H):
    I, r, s = H.I, H.r["link passage"], H.r["main stair"]
    u0, v0, u1, v1 = *PASSAGE[:3], STAIR[1] - 0.3
    H.flat(r, "un_plank", (u0, 27.6, u1, 30.4))
    H.flat(r, "un_floor_dark", (u0, 27.3, u1, 27.6)), H.flat(r, "un_floor_dark", (u0, 30.4, u1, 30.7))
    H.lines(r, (56.0, 59.3, 62.6), (26.2, 29.0, 31.6))
    H.words(r, "LIBRARY >", 62.4, 27.0, 3.25, 270, 0.2, 2.4, "un_letter", "un_base"), H.words(r, "FOOD HALL >", 56.0, 31.0, 3.25, 90, 0.2, 2.6, "un_letter", "un_base")
    for u, v in ((62.4, 27.0), (56.0, 31.0)):
        for k in (-0.6, 0.6):
            H.box(r, "un_base", u - 0.012, v + k - 0.012, 3.38, u + 0.012, v + k + 0.012, r.h - 0.002, False, "+y-y")
    # washrooms, water, the lift
    I.sign(r, "front", 57.35, 1.5, 0.34, 0.22, "WC", "un_letter", "un_teal"), I.sign(r, "front", 61.25, 1.5, 0.34, 0.22, "WC", "un_letter", "un_teal")
    I.wall_put(r, "fountain", "front", 59.3)
    I.wall_put(r, "lift_front", "front", 63.3)
    H.words(r, "LIFT RESTS TODAY", 63.3, v0 + 0.012, 2.72, 180, 0.12, 1.7, "un_crimson")
    I.wall_put(r, "un_notices", "front", 55.4), I.wall_put(r, "un_screen_week", "back", 62.4)
    I.put(r, "bench_wood", 62.4, 32.35, 0), I.put(r, "un_plant", 64.2, 32.3), I.put(r, "un_plant", 54.45, 23.75), I.put(r, "un_bins", 54.4, 25.35, 90)
    # the stair to the second floor: one long flight, a cord across its foot
    n, y1 = 26, 4.5
    a, L, k = 57.6, 26 * 0.26, y1 / 26
    q0, q1 = STAIR[1] + 0.25, STAIR[3] - 0.25
    Z = lambda u, v, y: (u, y, -v)
    m = s.trim
    for i in range(n):
        u, w, y = a + 0.26 * i, a + 0.26 * (i + 1), k * i
        face(m, "un_white", [Z(u, q0, y), Z(u, q1, y), Z(u, q1, y + k), Z(u, q0, y + k)], (-1, 0, 0))
        face(m, "un_floor_dark", [Z(u, q0, y + k), Z(u, q1, y + k), Z(w, q1, y + k), Z(w, q0, y + k)], (0, 1, 0))
    for v, sgn in ((q0, 1), (q1, -1)):
        face(m, "un_wall", [Z(a, v, 0), Z(a + L, v, 0), Z(a + L, v, y1), Z(a, v, k)], (0, 0, sgn))
        for h in (0.5, 0.95):
            m.rod("un_oak" if h > 0.9 else "un_wire", Z(a, v, h), Z(a + L - 0.05, v, y1 + h), 0.03 if h > 0.9 else 0.014, 5)
        for i in range(0, n + 1, 4):
            u = min(a + 0.26 * i, a + L - 0.05)
            m.rod("un_wire", Z(u, v, k * i), Z(u, v, k * i + 0.95), 0.018, 4)
    I.solid(s, (a - 0.05, STAIR[1], a + L, STAIR[3]), 0, 2.4)
    for i in (7, 18):
        I.light(s, a + 0.26 * i, (q0 + q1) / 2, 3.2 + k * i * 0.8, 0.9)
    H.box(s, "un_glow", 60.0, q0 + 0.6, s.h - 0.03, 63.6, q0 + 0.72, s.h - 0.01, False), H.box(s, "un_crimson", 64.36, 33.3, 5.0, 64.398, 35.2, 7.2, False, "+u")
    for v in (q0 + 0.05, q1 - 0.05):
        m.rod("un_wire", Z(a - 0.35, v, 0), Z(a - 0.35, v, 1.0), 0.025, 6, True)
    for h in (0.55, 0.95):
        m.rod("un_crimson", Z(a - 0.35, q0 + 0.05, h), Z(a - 0.35, q1 - 0.05, h), 0.018, 5)
    I.solid(s, (a - 0.42, STAIR[1], a - 0.28, STAIR[3]), 0, 1.1)
    with I.frame(s, a - 0.36, (q0 + q1) / 2, 270) as f:
        f.box("un_white", -0.48, 0.56, 0.02, 0.48, 0.90, 0.035)
        for k, t in enumerate(("UPSTAIRS IS CLOSED", "SEE YOU TOMORROW")):
            I._letters(f, t, 0, 0.79 - 0.13 * k, 0.0, 0.84, 0.07, 0.045, mat="un_ink" if k else "un_crimson")
    H.words(r, "BALLROOM - LOUNGES - INFORMATION", 56.6, v1 - 0.012, 3.22, 0, 0.13, 4.4, "un_teal")
    # the washrooms
    for w, near_u in (("washroom 1", 1), ("washroom 2", 0)):
        q = H.r[w]
        a0, b0, a1, b1 = q.rect
        for i in range(4):
            I.wall_put(q, "wc_stall_end" if i == 3 else "wc_stall", "front", (a0 + 0.55 + 0.93 * i), tint="#6d7f86")
        I.wall_put(q, "basins_row", "left" if near_u else "right", (b0 + b1) / 2 + 0.6)
        for v in (19.2, 21.6):
            I.ceil_put(q, "troffer", (a0 + a1) / 2, v)
        I.wall_put(q, "hand_dryer", "right" if near_u else "left", 21.0)


# ---- the back court and its lounges ------------------------------------------------------------------------------------

def court(H):
    """LOOK: a tall window front to the green, a bench along it, small tables, teal chairs, wide black lamps, carpet beside the planks."""
    I, r = H.I, H.r["back court"]
    H.flat(r, "un_plank", (31.57, 50.32, 66.33, 53.2)), H.flat(r, "un_floor_dark", (31.57, 53.2, 66.33, 53.5))
    H.flat(r, "un_carpet", [(31.57, 53.5), (64.43, 53.5), (64.43, 63.7), (31.57, 63.7)])
    for u in COLS_U[2:]:
        H.column(r, u, 56.4, (0,), "un_brown")
    for u in COLS_U[1:] + (64.2,):
        if u > 33:
            H.beam(r, u - 0.35, 53.5, u + 0.35, 63.72)
    H.beam(r, 31.55, 53.2, 64.45, 53.85, 3.4)
    # at the windows: tables for two along the bench
    for k in range(25):
        u = 32.5 + 1.25 * k
        if any(abs(u - c) < 0.5 for c in COLS_U[2:]) or u > 63.8:
            continue
        I.wall_put(r, "un_bench", "back", u, tint="#5c4238", loose=True)
        H.seats(r, u, 62.55, 0, "un_table_two", 1, tint=TEALC if k % 3 else GREYC, top=PALE)
    for k in range(13):                                    # and in the middle for four, two and round ones
        u = 33.2 + 2.45 * k
        if u < 63.5:
            H.seats(r, u, 60.0, 90, "un_table", 4, tint=TEALC if k % 4 else GREYC, top=(RUSTIC, SAND, PALE)[k % 3], turn=0) if k % 2 else \
                H.seats(r, u, 60.0, 90, "un_table_two", 2, tint=TEALC, top=RUSTIC)
    for u, t in ((33.6, 45), (36.8, 20), (42.0, 45), (45.2, 70), (50.4, 45), (53.6, 30), (58.8, 45), (62.0, 10)):
        H.round(r, u, 56.7, t, 4, TEALC)
    for k in range(6):
        I.ceil_put(r, "un_petal", 35.2 + 5.3 * k, 61.2), I.ceil_put(r, "un_petal", 35.2 + 5.3 * k, 57.6)
    H.lines(r, [33.5 + 4.0 * k for k in range(8)], (51.8,))
    # the east end: high tables before a picture
    H.seats(r, 64.9, 56.0, 90, "un_table_high", 6, "un_stool", out=0.42)
    I.put(r, "un_bins", 40.9, 50.68, 180), I.put(r, "un_bins", 44.0, 50.68, 180), I.put(r, "un_plant", 32.0, 63.2), I.put(r, "un_plant", 64.0, 63.2), I.put(r, "un_plant", 66.0, 50.7)
    I.wall_put(r, "un_notices", "front", 42.45, loose=True)


def river(H):
    """ESTIMATE: sofas and long tables between the back court and the long room."""
    I, r = H.I, H.r["river lounge"]
    H.flat(r, "un_carpet", (5.0, 53.4, 31.23, 63.7)), H.flat(r, "un_plank", (3.6, 50.32, 31.23, 53.1)), H.flat(r, "un_floor_dark", (3.4, 53.1, 31.23, 53.4))
    for u in (14.0, 22.5):
        H.column(r, u, 56.4, (0, 180), "un_brown"), H.beam(r, u - 0.35, 50.3, u + 0.35, 63.72)
    H.beam(r, 5.0, 53.1, 31.25, 53.75, 3.4)
    groups = ((8.2, "#2f7076"), (18.2, "#6b6a68"), (27.4, "#2f7076"))
    for u, c in groups:
        I.put(r, "un_sofa", u - 1.0, 55.0, 180, tint=c), I.put(r, "un_sofa", u + 1.0, 55.0, 180, tint=c)
        I.put(r, "un_armchair", u - 1.4, 57.7, 0, tint="#b08a4a"), I.put(r, "un_armchair", u - 0.3, 57.7, 0, tint="#b08a4a"), I.put(r, "un_armchair", u + 1.4, 57.7, 0, tint=c)
        I.put(r, "un_low_table", u - 0.9, 56.35), I.put(r, "un_low_table", u + 0.9, 56.35)
        I.ceil_put(r, "un_petal", u, 56.4)
    for u in (6.6, 12.4, 15.8, 19.2, 25.2, 28.6):          # long tables to work at
        H.seats(r, u, 60.6, 0, "un_table_long", 6, tint=GREYC if int(u) % 2 else TEALC, top=SAND)
        I.ceil_put(r, "un_petal", u, 60.6)
    for u in (11.5, 25.0):
        I.put(r, "un_planter", u, 58.9, 0)
    for k, n in enumerate(("vending_drinks", "vending_snacks", "vending_drinks")):
        I.wall_put(r, n, "front", 15.2 + 1.15 * k)
    I.wall_put(r, "fountain", "front", 20.4), I.wall_put(r, "un_notices", "front", 24.0), I.wall_put(r, "fw_mural_field", "front", 9.6)
    I.put(r, "un_bins", 28.0, 50.68, 180), I.put(r, "un_plant", 30.8, 63.2), I.put(r, "un_plant", 5.3, 63.2)
    H.lines(r, [5.8 + 4.2 * k for k in range(6)], (51.8,))


def academy(H):
    """READ: the smaller of the two rooms for dining beside the food hall. LOOK: dark wood, french doors. The rest is an estimate."""
    I, r = H.I, H.r["long room"]
    H.flat(r, "un_carpet", [(3.2, 65.4), (28.0, 65.4), (27.9, 74.6), (3.5, 79.7)])
    for x0, x1 in ((2.9, 7.9), (10.1, 20.9), (23.1, 28.2)):  # panels of dark wood on the wall with the doors
        H.box(r, "un_walnut", x0, 64.022, 0.15, x1, 64.05, 1.15, False, "-v"), H.box(r, "un_oak", x0, 64.022, 1.15, x1, 64.08, 1.2, False, "-v")
    for u in (6.4, 10.6, 14.8, 19.0, 23.2):
        H.round(r, u, 67.6, 45, 4, GREYC, RUSTIC)
        I.ceil_put(r, "un_petal", u, 67.6)
    for k, u in enumerate((6.0, 10.4, 14.8, 19.2, 23.6)):
        H.seats(r, u, 71.6, 0, "un_table_long", 6, tint=TEALC, top=SAND), I.ceil_put(r, "un_petal", u, 71.6)
    for u in (6.0, 10.4, 14.8):
        H.seats(r, u, 75.2, 0, "un_table", 4, tint=GREYC, top=RUSTIC), I.ceil_put(r, "un_petal", u, 75.2)
    I.put(r, "un_plant", 3.5, 64.6 + 1.0), I.put(r, "un_plant", 27.6, 65.6), I.put(r, "un_bins", 15.5, 64.4, 180)
    for u in (12.6, 18.4):
        I.wall_put(r, "picture_abstract", "front", u, y=0.3)
