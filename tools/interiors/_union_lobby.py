"""The entry lobby of union.py: where one comes in from the Link (whose own stair leads up). Lift, washrooms, bank machines, the way to the food hall."""
from .union import LINK, LOBBY, TO_LOBBY


def shell(H):
    I, b, cell = H.I, H.b, H.cell
    link = cell("entry lobby", 0, LOBBY, use="lobby")
    wash = dict(use="washroom", floor="un_floor_dark", wall="un_tile", ceil="ceiling_white", h=2.7, windows=False)
    w1, w2 = cell("washroom 1", 0, (54.0, 17.42, 59.15, 23.0), **wash), cell("washroom 2", 0, (59.45, 17.42, 64.55, 23.0), **wash)
    for w in b.windows:
        if not w.storey and w.u > 64.5 and 17.4 < w.v < 23 and abs(w.facing - 90) < 5:
            I.skip_window(w.i, "washroom")
    for r, at in ((w1, 58.2), (w2, 60.4)):
        I.door(link, r, at=at, w=0.95, h=2.1, leaf="un_oak", frame="un_frame", style="flush", into=r)
    I.link(link, "way/130209089", LINK[:2], y=0.0, w=LINK[2], h=LINK[3], leaf=None, frame="un_frame")


def furnish(H):
    I, r = H.I, H.r["entry lobby"]
    u0, v0, u1, v1 = LOBBY
    H.flat(r, "un_plank", (u0, 27.6, u1, 30.4))
    H.flat(r, "un_floor_dark", (u0, 27.3, u1, 27.6)), H.flat(r, "un_floor_dark", (u0, 30.4, u1, 30.7))
    H.lines(r, (56.0, 59.3, 62.6), (26.2, 29.0, 31.6))
    H.words(r, "LIBRARY", 62.4, 27.0, 3.25, 270, 0.2, 2.4, "un_letter", "un_base")
    for k in (-0.6, 0.6):
        H.box(r, "un_base", 62.4 - 0.012, 27.0 + k - 0.012, 3.38, 62.4 + 0.012, 27.0 + k + 0.012, r.h - 0.002, False, "+y-y")
    lo, hi = TO_LOBBY[:2]                                  # over the way into the food hall: what lies left, ahead, right
    H.box(r, "un_base", u0, lo + 0.1, 3.14, u0 + 0.03, hi - 0.1, 3.62, False, "-u")
    for text, v, w in (("< COFFEE", lo + 1.2, 1.9), ("FOOD HALL", (lo + hi) / 2, 2.4), ("SHOP >", hi - 1.0, 1.5)):
        H.words(r, text, u0 + 0.032, v, 3.38, 90, 0.24, w, "un_letter")
    H.flat(r, "un_mat", (u1 - 2.3, 27.62, u1 - 0.05, 30.38), 0.012), I.ceil_put(r, "exit_ceiling", u1 - 1.6, 29.0, 270)
    # the bank's machines before a field of slate, and what lies on which floor
    H.box(r, "un_slate", 58.3, v1 - 0.03, 0.15, 61.8, v1, 2.75, False, "+v"), H.words(r, "BANK MACHINES", 60.1, v1 - 0.035, 2.48, 0, 0.16, 2.4, "un_letter")
    for u in (59.0, 60.1, 61.2):
        I.wall_put(r, "un_bank", "back", u, off=0.03, loose=True)
    H.box(r, "un_base", 57.43, v1 - 0.05, 0.95, 58.27, v1, 1.98, False)
    for k, t in enumerate(("2 BALLROOM", "2 INFORMATION", "2 LOUNGE", "1 FOOD HALL", "B GAMES")):
        H.words(r, t, 57.85, v1 - 0.05, 1.84 - 0.18 * k, 0, 0.075, 0.74, "un_glow_warm" if t[0] == "1" else "un_letter")
    I.put(r, "bench_wood", 63.2, v1 - 0.35, 0)
    # washrooms, water, the lift
    I.sign(r, "front", 57.35, 1.5, 0.34, 0.22, "WC", "un_letter", "un_teal"), I.sign(r, "front", 61.25, 1.5, 0.34, 0.22, "WC", "un_letter", "un_teal")
    I.wall_put(r, "fountain", "front", 59.3)
    I.wall_put(r, "lift_front", "front", 63.3)
    H.words(r, "NO ELEVATOR TODAY", 63.3, v0 + 0.012, 2.72, 180, 0.12, 1.7, "un_crimson")
    I.wall_put(r, "un_notices", "front", 55.9), I.wall_put(r, "un_screen_week", "back", 56.4)
    I.put(r, "un_bins", 55.2, 32.35, 0)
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
