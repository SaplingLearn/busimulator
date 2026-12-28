"""The entry lobby of union.py: behind the glass front under the colonnade, wall to wall between the west wing and the east block."""
from .union import AISLE, COLS_U, LOBBY

U0, V0, U1, V1 = LOBBY
TEAL, SAND, GREY = "#2f7076", "#b08a4a", "#6b6a68"


def shell(H):
    r = H.cell("entry lobby", 0, LOBBY, use="lobby")
    for d in H.doors:
        H.I.entry(r, d, frame="un_frame", leaf="un_frame", leaves=2, style="glass", glazed=1.0)


def furnish(H):
    I, r = H.I, H.r["entry lobby"]
    mid = sum(d.u for d in H.doors) / len(H.doors)
    lo, hi = min(d.u - d.w / 2 for d in H.doors), max(d.u + d.w / 2 for d in H.doors)
    # the floor: a mat inside the doors, the dark planks that lead on to the back of the house, a dark edge along the glass
    H.flat(r, "un_mat", (lo - 0.3, V0 + 0.05, hi + 0.3, V0 + 2.3), 0.012)
    H.flat(r, "un_plank", (AISLE[0], V0 + 2.3, AISLE[1], V1))
    H.flat(r, "un_floor_dark", (AISLE[0] - 0.3, V0 + 2.3, AISLE[0], V1)), H.flat(r, "un_floor_dark", (AISLE[1], V0 + 2.3, AISLE[1] + 0.3, V1))
    for a, c in ((U0 + 0.02, lo - 0.3), (hi + 0.3, U1 - 0.02)):
        H.flat(r, "un_floor_dark", (a, V0 + 0.02, c, V0 + 0.62))
    # the ceiling: beams on two columns, lines of light along the way
    for u in COLS_U[1:3]:
        H.column(r, u, 9.6, (0, 180))
        H.beam(r, u - 0.35, V0, u + 0.35, V1)
    H.beam(r, U0, 9.25, COLS_U[1] - 0.35, 9.95), H.beam(r, COLS_U[2] + 0.35, 9.25, U1, 9.95)
    H.lines(r, (33.9, 36.5), (6.3, 8.9, 11.5), 90)
    H.lines(r, (25.0, 28.2, 42.0, 45.2), (7.0, 12.0))
    for k in range(4):
        I.ceil_put(r, "un_spot", lo + 0.6 + (hi - lo - 1.2) * k / 3, V0 + 0.7)
    # where to go: boards hung from the ceiling, read by whoever comes in
    for text, u, h, w, s in (("FOOD HALL", mid, 0.26, 3.4, 1.3), ("COFFEE >", 43.4, 0.2, 2.2, 0.6), ("< SHOP", 27.2, 0.2, 2.2, 0.45)):
        H.words(r, text, u, 13.3, 3.14, 0, h, w, "un_letter", "un_base")
        for k in (-s, s):
            H.box(r, "un_base", u + k - 0.012, 13.29, 3.28, u + k + 0.012, 13.31, r.h - 0.002, False, "+y-y")
    I.ceil_put(r, "exit_ceiling", mid, V0 + 2.6, 180)

    # west of the doors: the lounge. Two groups of sofas round low tables on a carpet, plants
    H.flat(r, "un_carpet", (23.6, 5.7, 29.6, 9.0), 0.012)
    I.put(r, "un_sofa", 25.2, 6.25, 180, tint=TEAL), I.put(r, "un_sofa", 25.2, 8.5, 0, tint=TEAL)
    I.put(r, "un_armchair", 23.95, 7.4, 90, tint=SAND), I.put(r, "un_low_table", 25.3, 7.38)
    I.put(r, "un_sofa", 28.3, 6.25, 180, tint=GREY), I.put(r, "un_armchair", 27.8, 8.45, 0, tint=SAND), I.put(r, "un_armchair", 28.85, 8.45, 0, tint=TEAL)
    I.put(r, "un_low_table", 28.3, 7.35)
    I.put(r, "cup_paper", 25.45, 7.3, y=0.40, loose=True), I.put(r, "papers", 28.2, 7.4, 20, y=0.40, loose=True)
    for u in (23.0, 26.75, 29.7):
        I.put(r, "un_plant", u, 5.2)
    # along the back wall on that side: the bank's machines before a field of slate, notices, bins
    H.box(r, "un_slate", 23.0, V1 - 0.03, 0.15, 26.4, V1, 2.75, False, "+v")
    H.words(r, "BANK MACHINES", 24.7, V1 - 0.035, 2.48, 0, 0.16, 2.4, "un_letter")
    for u in (23.6, 24.7, 25.8):
        I.wall_put(r, "un_bank", "back", u, off=0.03, loose=True)
    I.put(r, "un_rack", 26.85, 13.72), I.wall_put(r, "un_notices", "back", 28.5)
    I.put(r, "un_bins", 29.9, 11.4, 270)

    # east of the doors: high tables by the glass, stools, the way to the coffee place
    for u in (42.0, 45.4):
        H.seats(r, u, 6.35, 0, "un_table_high", 6, "un_stool_back", out=0.47)
    I.put(r, "un_plant", 40.0, 5.2), I.put(r, "un_plant", 47.2, 5.2)
    H.seats(r, 42.0, 11.7, 0, "un_table_bar", 2, "un_stool", out=0.42), H.seats(r, 44.4, 11.7, 90, "un_table_bar", 2, "un_stool", out=0.42)
    I.wall_put(r, "un_notices", "back", 42.8), I.wall_put(r, "un_screen_week", "back", 44.9), I.wall_put(r, "un_screen_news", "back", 46.6)
    I.put(r, "un_bins", 47.4, 12.9, 270)

    # what lies on which floor: a board on the column to the left of the way in
    u = COLS_U[1]
    H.box(r, "un_base", u - 0.42, 9.10, 0.95, u + 0.42, 9.15, 1.98, False)
    for k, t in enumerate(("2 BALLROOM", "2 INFORMATION", "2 LOUNGE", "1 FOOD HALL", "B GAMES")):
        H.words(r, t, u, 9.10, 1.84 - 0.18 * k, 0, 0.075, 0.74, "un_glow_warm" if t[0] == "1" else "un_letter")
    I.wall_put(r, "switch_double", "left", 12.6), I.wall_put(r, "extinguisher", "left", 13.4), I.wall_put(r, "clock_wall", "left", 11.2)
