"""The other rooms of union.py: lounge at the avenue, coffee place, shop, back court and the two rooms beside it.

Known from pictures or from the university's pages: that they are there and what they look like. Their walls are estimates, see
refs/survey/student-union-inside.md.
"""
from .union import AISLE, COFFEE, COLS_U, HIGH, LOUNGE, SHOP, TO_COFFEE, TO_COURT, TO_COURT_EAST, TO_LOBBY, TO_LOUNGE

TEALC, GREYC = "#6cb0ac", "#4a4d52"                       # the two colours of the shell chairs
RUSTIC, SAND, PALE = "#8a6248", "#a98a68", "#d8d2c4"      # table tops
COURT = [(31.55, 50.28), (64.85, 50.28), (64.85, 63.72), (31.55, 63.72)]
RIVER = [(3.5, 50.3), (31.27, 50.3), (31.27, 63.72), (4.8, 63.72), (4.7, 58.3), (2.54, 58.3)]
ACADEMY = [(2.8, 64.02), (28.3, 64.02), (28.17, 74.88), (3.14, 80.19)]
SEA, OCHRE, STONE = "#2f7076", "#b08a4a", "#6b6a68"        # cloth


def shell(H):
    I, b = H.I, H.b
    cell = H.cell
    lounge = cell("front lounge", 0, LOUNGE, use="lounge")
    coffee = cell("coffee place", 0, COFFEE, use="cafe")
    shop = cell("shop", 0, SHOP, use="shop", floor="un_stone")
    court = cell("back court", 0, COURT, use="dining hall")
    river = cell("river lounge", 0, RIVER, use="lounge")
    academy = cell("long room", 0, ACADEMY, use="dining hall")

    H.way(lounge, shop, 9.5, 12.9, 2.75, 1), H.way(lounge, coffee, 7.8, 11.8, 3.1, 1)
    for d in H.doors:
        I.entry(court, d, frame="un_frame", glazed=1.0)
    H.way(court, river, 52.0, 61.6, 3.3, 1)
    for at in (9.0, 22.0):                                 # dark french doors, pushed back all day
        I.door(river, academy, at=at, w=1.9, h=2.4, leaf="un_walnut", leaves=2, frame="un_walnut", style="glass", glazed=1.0, state="open", into=academy)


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
    to("coffee place", *TO_COFFEE, 0), to("front lounge", *TO_LOUNGE, 0), to("entry lobby", *TO_LOBBY, 1), to("back court", *TO_COURT, 0), to("back court", *TO_COURT_EAST, 0)


def furnish(H):
    lounge(H), coffee(H), shop(H), court(H), river(H), academy(H)


# ---- the coffee place ------------------------------------------------------------------------------------------------

def coffee(H):
    """LOOK: a green wall, a counter of oak slats under a hood of oak, high tables at the tall windows, a low shelf with cups."""
    I, r = H.I, H.r["coffee place"]
    y = 14.6                                               # the counter's front
    H.box(r, "un_green", 54.02, 17.09, 0.15, 64.53, 17.118, 3.0, False, "+v")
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
    I.put(r, "un_bins", 64.2, 12.6, 270)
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
    for u, v in ((64.0, 1.0), (48.6, 6.9), (63.95, 10.9)):
        I.put(r, "un_plant", u, v)
    H.beam(r, 48.1, 7.1, 64.55, 7.75)
    H.lines(r, (50.6, 54.2, 57.8, 61.4), (4.6, 9.2, 12.4))
    I.wall_put(r, "un_screen_news", "left", 13.0), I.wall_put(r, "picture_abstract", "left", 6.6)


# ---- the shop --------------------------------------------------------------------------------------------------------

def shop(H):
    """READ: a convenience store is in the building. Where, and how it looks: ESTIMATE."""
    I, r = H.I, H.r["shop"]
    u0, v0, u1, v1 = SHOP
    H.words(H.r["front lounge"], "CORNER SHOP", 22.35 + 0.012, 11.2, 3.02, 90, 0.26, 3.2, "un_teal")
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


# ---- the lounge at the avenue --------------------------------------------------------------------------------------------

def lounge(H):
    """ESTIMATE: what lies behind the fins of the avenue front between shop and coffee place. A bar along the glass, sofas."""
    I, r = H.I, H.r["front lounge"]
    U0, V0, U1, V1 = LOUNGE
    a, c = AISLE
    H.flat(r, "un_plank", (a, 3.6, c, V1)), H.flat(r, "un_floor_dark", (a - 0.3, 3.6, a, V1)), H.flat(r, "un_floor_dark", (c, 3.6, c + 0.3, V1))
    H.flat(r, "un_floor_dark", (U0 + 0.02, 3.3, U1 - 0.02, 3.6))
    for u in COLS_U[1:3]:
        H.column(r, u, 9.6, (0, 180))
        H.beam(r, u - 0.35, V0, u + 0.35, V1)
    for x0, x1 in ((U0, COLS_U[1] - 0.35), (COLS_U[1] + 0.35, COLS_U[2] - 0.35), (COLS_U[2] + 0.35, U1)):
        H.beam(r, x0, 3.3, x1, 3.9)
    H.lines(r, (33.9, 36.5), (6.3, 8.9, 11.5), 90), H.lines(r, (25.0, 28.2, 42.0, 45.2), (6.8, 12.0))
    for u in (24.9, 28.3, 33.4, 36.8, 41.8, 45.2):         # high tables along the glass
        H.seats(r, u, 1.7, 0, "un_table_high", 6, "un_stool_back", out=0.47)
        I.ceil_put(r, "un_globe", u - 0.6, 1.7), I.ceil_put(r, "un_globe", u + 0.6, 1.7)
    for text, u, h, w, s in (("FOOD HALL", 35.2, 0.26, 3.4, 1.3), ("COFFEE >", 43.4, 0.2, 2.2, 0.6), ("< SHOP", 27.2, 0.2, 2.2, 0.45)):
        H.words(r, text, u, 13.3, 3.14, 0, h, w, "un_letter", "un_base")
        for k in (-s, s):
            H.box(r, "un_base", u + k - 0.012, 13.29, 3.28, u + k + 0.012, 13.31, r.h - 0.002, False, "+y-y")
    for x, c1, c2, c3 in ((26.0, SEA, OCHRE, STONE), (44.0, STONE, SEA, OCHRE)):   # two groups of sofas on carpets
        H.flat(r, "un_carpet", (x - 2.6, 5.1, x + 2.6, 9.0), 0.012)
        I.put(r, "un_sofa", x - 1.1, 5.8, 180, tint=c1), I.put(r, "un_sofa", x + 1.1, 5.8, 180, tint=c1)
        I.put(r, "un_low_table", x - 1.0, 7.1), I.put(r, "un_low_table", x + 1.0, 7.1)
        I.put(r, "un_armchair", x - 1.6, 8.4, 0, tint=c2), I.put(r, "un_armchair", x - 0.5, 8.4, 0, tint=c3), I.put(r, "un_sofa", x + 1.3, 8.4, 0, tint=c2)
        I.put(r, "cup_paper", x - 0.85, 7.05, y=0.40, loose=True), I.put(r, "papers", x + 0.9, 7.15, 20, y=0.40, loose=True)
    for u, v in ((22.95, 4.6), (47.2, 4.6), (29.4, 5.0), (40.8, 5.0)):
        I.put(r, "un_plant", u, v)
    I.put(r, "un_rack", 26.85, 13.72), I.wall_put(r, "un_notices", "back", 28.5), I.put(r, "un_bins", 24.6, 13.65)
    H.seats(r, 42.0, 11.7, 0, "un_table_bar", 2, "un_stool", out=0.42), H.seats(r, 44.4, 11.7, 90, "un_table_bar", 2, "un_stool", out=0.42)
    I.wall_put(r, "un_notices", "back", 42.8), I.wall_put(r, "un_screen_week", "back", 44.9), I.wall_put(r, "un_screen_news", "back", 46.6)
    I.put(r, "un_bins", 47.4, 12.95, 270)
    I.wall_put(r, "switch_double", "left", 9.1), I.wall_put(r, "extinguisher", "left", 13.4), I.wall_put(r, "clock_wall", "left", 7.0)


# ---- the back court and its lounges ------------------------------------------------------------------------------------

def court(H):
    """LOOK: a tall window front to the green, a bench along it, small tables, teal chairs, wide black lamps, carpet beside the planks."""
    I, r = H.I, H.r["back court"]
    H.flat(r, "un_plank", (31.57, 50.32, 64.83, 53.2)), H.flat(r, "un_floor_dark", (31.57, 53.2, 64.83, 53.5))
    H.flat(r, "un_carpet", [(31.57, 53.5), (64.83, 53.5), (64.83, 63.7), (31.57, 63.7)])
    for u in COLS_U[2:]:
        H.column(r, u, 56.4, (0,), "un_brown")
    for u in COLS_U[1:] + (64.2,):
        if u > 33:
            H.beam(r, u - 0.35, 53.5, u + 0.35, 63.72)
    H.beam(r, 31.55, 53.2, 64.85, 53.85, 3.4)
    # at the windows: tables for two along the bench
    for k in range(1, 25):                                 # (a plant stands in the corner before the first)
        u = 32.5 + 1.25 * k
        if any(abs(u - c) < 0.5 for c in COLS_U[2:]) or u > 63.8:
            continue
        I.wall_put(r, "un_bench", "back", u, tint="#5c4238", loose=True)
        H.seats(r, u, 62.55, 180, "un_table_two", 1, tint=TEALC if k % 3 else GREYC, top=PALE)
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
    I.put(r, "un_bins", 40.9, 50.68, 180), I.put(r, "un_bins", 44.0, 50.68, 180), I.put(r, "un_plant", 32.0, 63.2), I.put(r, "un_plant", 64.0, 63.2)
    I.wall_put(r, "un_notices", "front", 42.45, loose=True)
    for d in H.doors:
        H.flat(r, "un_mat", (62.6, d.v - 1.2, 64.8, d.v + 1.2), 0.012), I.ceil_put(r, "exit_ceiling", 63.4, d.v, 90)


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
