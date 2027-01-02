"""The other rooms of union.py: the lounges at the avenue, the back court and the two rooms beside it (coffee bar and shop: _union_shops.py).

Known from pictures or from the university's pages: that they are there and what they look like. Their walls are estimates, see
refs/survey/student-union-inside.md.
"""
from .union import AISLE, COLS_U, LOUNGE, STUDY, TO_COURT, TO_COURT_EAST, TO_LOBBY, TO_LOUNGE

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
    study = cell("study lounge", 0, STUDY, use="quiet room")
    court = cell("back court", 0, COURT, use="dining hall")
    river = cell("river lounge", 0, RIVER, use="lounge")
    academy = cell("long room", 0, ACADEMY, use="dining hall")

    H.way(lounge, study, 9.5, 12.9, 2.75, 1), H.way(lounge, H.r["coffee place"], 7.8, 11.8, 3.1, 1)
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
    to("front lounge", *TO_LOUNGE, 0), to("entry lobby", *TO_LOBBY, 1), to("back court", *TO_COURT, 0), to("back court", *TO_COURT_EAST, 0)


def furnish(H):
    lounge(H), study(H), court(H), river(H), academy(H)


# ---- the lounge at the avenue --------------------------------------------------------------------------------------------

def lounge(H):
    """ESTIMATE: what lies behind the fins of the avenue front between study lounge and coffee bar. A bar along the glass, sofas."""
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
    for text, u, h, w, s in (("FOOD HALL", 35.2, 0.26, 3.4, 1.3), ("COFFEE >", 43.4, 0.2, 2.2, 0.6), ("< STUDY LOUNGE", 27.2, 0.2, 3.0, 0.9)):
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


def study(H):
    """ESTIMATE: west of the lounge, one comes here to read. Long tables, sofas on a carpet, single places along the glass."""
    I, r = H.I, H.r["study lounge"]
    u0, v0, u1, v1 = STUDY
    H.words(H.r["front lounge"], "STUDY LOUNGE", 22.35 + 0.012, 11.2, 3.02, 90, 0.26, 3.2, "un_teal")
    H.flat(r, "un_carpet", (u0 + 0.02, v0 + 0.02, u1 - 0.02, 9.3)), H.flat(r, "un_floor_dark", (u0 + 0.02, 9.3, u1 - 0.02, 9.6))
    for u in (8.2, 11.6, 15.0, 18.4):                      # along the glass
        H.seats(r, u, 1.7, 0, "un_table_high", 6, "un_stool_back", out=0.47), I.ceil_put(r, "un_petal", u, 1.7)
    for u in (9.6, 14.0, 18.4):                            # two rows of long tables
        for v in (4.7, 7.5):
            H.seats(r, u, v, 0, "un_table_long", 6, tint=GREYC if v < 5 else TEALC, top=SAND)
    for u, c in ((8.4, SEA), (13.2, STONE)):               # and sofas with their backs to the wall
        I.put(r, "un_sofa", u - 1.0, v1 - 0.5, 0, tint=c), I.put(r, "un_sofa", u + 1.0, v1 - 0.5, 0, tint=c)
        I.put(r, "un_low_table", u - 1.0, v1 - 1.75), I.put(r, "un_low_table", u + 1.0, v1 - 1.75)
        I.put(r, "un_armchair", u - 1.0, v1 - 2.95, 180, tint=OCHRE), I.put(r, "un_armchair", u + 1.0, v1 - 2.95, 180, tint=OCHRE)
    for k, n in enumerate(("bookcase_low", "bookcase_low")):
        I.wall_put(r, n, "back", 16.6 + 1.3 * k)
    I.wall_put(r, "un_notices", "back", 19.9), I.put(r, "un_plant", 21.65, 8.6), I.put(r, "un_plant", 6.4, 9.0), I.put(r, "un_plant", 10.8, 13.5)
    H.lines(r, (8.4, 12.2, 16.0, 19.8), (4.7, 7.5, 11.4))
    H.beam(r, u0, 9.15, u1, 9.75, 3.6)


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
