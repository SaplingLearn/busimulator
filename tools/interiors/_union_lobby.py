"""The entry lobby of union.py: where one comes in from the Link. Stair, lift, washrooms, bank machines, the way to the food hall."""
from ._cds_kit import face
from .union import LINK, LOBBY

STAIR = (55.2, 33.0, 64.4, 35.45)


def shell(H):
    I, b, cell = H.I, H.b, H.cell
    link = cell("entry lobby", 0, LOBBY, use="lobby")
    stair = cell("main stair", 0, STAIR, use="stair", h=7.6, floor="un_floor_dark", windows=False)
    wash = dict(use="washroom", floor="un_floor_dark", wall="un_tile", ceil="ceiling_white", h=2.7, windows=False)
    w1, w2 = cell("washroom 1", 0, (54.0, 17.42, 59.15, 23.0), **wash), cell("washroom 2", 0, (59.45, 17.42, 64.55, 23.0), **wash)
    for w in b.windows:
        if not w.storey and w.u > 64.5 and 17.4 < w.v < 23 and abs(w.facing - 90) < 5:
            I.skip_window(w.i, "washroom")
    H.way(link, stair, 62.3, 64.3, 2.95)
    for r, at in ((w1, 58.2), (w2, 60.4)):
        I.door(link, r, at=at, w=0.95, h=2.1, leaf="un_oak", frame="un_frame", style="flush", into=r)
    I.link(link, "way/130209089", LINK[:2], y=0.0, w=LINK[2], h=LINK[3], leaf=None, frame="un_frame")


def furnish(H):
    I, r, s = H.I, H.r["entry lobby"], H.r["main stair"]
    u0, v0, u1, v1 = LOBBY
    H.flat(r, "un_plank", (u0, 27.6, u1, 30.4))
    H.flat(r, "un_floor_dark", (u0, 27.3, u1, 27.6)), H.flat(r, "un_floor_dark", (u0, 30.4, u1, 30.7))
    H.lines(r, (56.0, 59.3, 62.6), (26.2, 29.0, 31.6))
    H.words(r, "LIBRARY", 62.4, 27.0, 3.25, 270, 0.2, 2.4, "un_letter", "un_base"), H.words(r, "FOOD HALL", 56.0, 31.0, 3.25, 90, 0.2, 2.6, "un_letter", "un_base")
    for u, v in ((62.4, 27.0), (56.0, 31.0)):
        for k in (-0.6, 0.6):
            H.box(r, "un_base", u - 0.012, v + k - 0.012, 3.38, u + 0.012, v + k + 0.012, r.h - 0.002, False, "+y-y")
    H.flat(r, "un_mat", (u1 - 2.3, 27.62, u1 - 0.05, 30.38), 0.012), I.ceil_put(r, "exit_ceiling", u1 - 1.6, 29.0, 270)
    # the bank's machines before a field of slate, and what lies on which floor
    H.box(r, "un_slate", 58.3, v1 - 0.03, 0.15, 61.8, v1, 2.75, False, "+v"), H.words(r, "BANK MACHINES", 60.1, v1 - 0.035, 2.48, 0, 0.16, 2.4, "un_letter")
    for u in (59.0, 60.1, 61.2):
        I.wall_put(r, "un_bank", "back", u, off=0.03, loose=True)
    H.box(r, "un_base", 57.43, v1 - 0.05, 0.95, 58.27, v1, 1.98, False)
    for k, t in enumerate(("2 BALLROOM", "2 INFORMATION", "2 LOUNGE", "1 FOOD HALL", "B GAMES")):
        H.words(r, t, 57.85, v1 - 0.05, 1.84 - 0.18 * k, 0, 0.075, 0.74, "un_glow_warm" if t[0] == "1" else "un_letter")
    # washrooms, water, the lift
    I.sign(r, "front", 57.35, 1.5, 0.34, 0.22, "WC", "un_letter", "un_teal"), I.sign(r, "front", 61.25, 1.5, 0.34, 0.22, "WC", "un_letter", "un_teal")
    I.wall_put(r, "fountain", "front", 59.3)
    I.wall_put(r, "lift_front", "front", 63.3)
    H.words(r, "LIFT RESTS TODAY", 63.3, v0 + 0.012, 2.72, 180, 0.12, 1.7, "un_crimson")
    I.wall_put(r, "un_notices", "front", 55.4), I.wall_put(r, "un_screen_week", "back", 56.4)
    I.put(r, "un_plant", 54.5, 32.2), I.put(r, "un_plant", 54.45, 23.75), I.put(r, "un_bins", 54.4, 25.35, 90)
    # the stair to the second floor: one long flight up to the west, its foot towards the Link, a cord across it
    n, y1 = 26, 4.5
    a, L, k = 62.0, 26 * 0.26, y1 / 26
    q0, q1 = STAIR[1] + 0.25, STAIR[3] - 0.25
    Z = lambda u, v, y: (u, y, -v)
    m = s.trim
    for i in range(n):
        u, w, y = a - 0.26 * i, a - 0.26 * (i + 1), k * i
        face(m, "un_white", [Z(u, q0, y), Z(u, q1, y), Z(u, q1, y + k), Z(u, q0, y + k)], (1, 0, 0))
        face(m, "un_floor_dark", [Z(u, q0, y + k), Z(u, q1, y + k), Z(w, q1, y + k), Z(w, q0, y + k)], (0, 1, 0))
    for v, sgn in ((q0, 1), (q1, -1)):
        face(m, "un_wall", [Z(a, v, 0), Z(a - L, v, 0), Z(a - L, v, y1), Z(a, v, k)], (0, 0, sgn))
        for h in (0.5, 0.95):
            m.rod("un_oak" if h > 0.9 else "un_wire", Z(a, v, h), Z(a - L + 0.05, v, y1 + h), 0.03 if h > 0.9 else 0.014, 5)
        for i in range(0, n + 1, 4):
            u = max(a - 0.26 * i, a - L + 0.05)
            m.rod("un_wire", Z(u, v, k * i), Z(u, v, k * i + 0.95), 0.018, 4)
    I.solid(s, (a - L, STAIR[1], a + 0.05, STAIR[3]), 0, 2.4)
    for i in (7, 18):
        I.light(s, a - 0.26 * i, (q0 + q1) / 2, 3.2 + k * i * 0.8, 0.9)
    H.box(s, "un_glow", 56.0, q0 + 0.6, s.h - 0.03, 59.6, q0 + 0.72, s.h - 0.01, False), H.box(s, "un_crimson", 55.202, 33.3, 5.0, 55.24, 35.2, 7.2, False, "-u")
    for v in (q0 + 0.05, q1 - 0.05):
        m.rod("un_wire", Z(a + 0.35, v, 0), Z(a + 0.35, v, 1.0), 0.025, 6, True)
    for h in (0.55, 0.95):
        m.rod("un_crimson", Z(a + 0.35, q0 + 0.05, h), Z(a + 0.35, q1 - 0.05, h), 0.018, 5)
    I.solid(s, (a + 0.28, STAIR[1], a + 0.42, STAIR[3]), 0, 1.1)
    with I.frame(s, a + 0.36, (q0 + q1) / 2, 90) as f:
        f.box("un_white", -0.48, 0.56, 0.02, 0.48, 0.90, 0.035)
        for k, t in enumerate(("UPSTAIRS IS CLOSED", "SEE YOU TOMORROW")):
            I._letters(f, t, 0, 0.79 - 0.13 * k, 0.0, 0.84, 0.07, 0.045, mat="un_ink" if k else "un_crimson")
    H.words(r, "BALLROOM - LOUNGES - INFORMATION", 62.35, v1 - 0.012, 3.22, 0, 0.13, 4.4, "un_teal")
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
