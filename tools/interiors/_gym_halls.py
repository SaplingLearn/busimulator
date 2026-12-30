"""Entrance, lobby, juice bar, corridors, the sports shop, offices, classrooms, the clinic, the gallery."""
import math

from ._builder import rect_ring
from ._gym_kit import C, P, arc
from ._gym_plan import E, L1, L2, N0, S0, S1, T2, V0, V1, W

OAK, RED, BLUE, PALE = "#c9985a", "#a8322c", "#3f5f7f", "#e8e6de"


def build(H):
    lobby(H)
    concourse(H)
    corridors(H)
    shop(H)
    offices(H)
    classrooms(H)
    clinic(H)
    gallery(H)
    rest(H)


def screen(H, r, wall, at, y, w=2.4, h=1.35):
    with H.I.on_wall(r, wall, at) as f:
        f.box("gy_board", -w / 2 - 0.04, y, 0.002, w / 2 + 0.04, y + h, 0.05, "-z")
        f.quad("screen", (-w / 2, y + 0.04, 0.052), (w / 2, y + 0.04, 0.052), (w / 2, y + h - 0.04, 0.052), (-w / 2, y + h - 0.04, 0.052))


def lobby(H):
    I, e, r = H.I, H["entrance"], H["lobby"]
    H.lamps(e, (2.9, 6.0), (15.9,), 0.9)
    I.put(e, "trash_station", 1.1, 16.0, 90) if False else None
    I.wall_put(e, "noticeboard", "right", 15.9)
    y, m = r.y, H.draw(r)
    # the welcome desk: a long counter of wood and stone across the way, with a gate of glass beside it
    u0, u1, v = 3.2, 8.0, 30.2
    H.block(m, "maple", u0, v, y, u1, v + 0.62, y + 1.02), H.block(m, "gy_counter", u0 - 0.08, v - 0.1, y + 1.02, u1 + 0.08, v + 0.68, y + 1.08)
    H.block(m, "maple", u1 - 0.62, v + 0.62, y, u1, v + 3.0, y + 1.02), H.block(m, "gy_counter", u1 - 0.7, v + 0.68, y + 1.02, u1 + 0.08, v + 3.05, y + 1.08)
    for k in range(1, 6):
        u = u0 + (u1 - u0) * k / 6
        H.block(m, "gy_ink", u - 0.006, v - 0.004, y + 0.08, u + 0.006, v, y + 1.0)
    H.block(m, "gy_ink", u0, v - 0.006, y, u1, v, y + 0.08)
    I.solid(r, (u0, v - 0.1, u1, v + 0.66), 0, 1.08), I.solid(r, (u1 - 0.7, v + 0.6, u1, v + 3.0), 0, 1.08)
    for u in (4.2, 6.0):
        I.put(r, "monitor", u, v + 0.34, 180, y=1.081), I.put(r, "chair_task", u + 0.1, v + 1.35, 0, tint="#33363a")
    H.block(m, "gy_white", u0 - 0.1, v - 0.2, y + 2.9, u1 + 0.1, v + 0.7, y + 3.4)
    with I.frame(r, (u0 + u1) / 2, v - 0.205, 0) as f:
        I._letters(f, "WELCOME", 0, 3.15, 0, 3.6, 0.3, 0.012, mat="gy_line_red")
    for q in ((0.7, 26.0, 2.3, 26.0), (6.1, 26.0, 9.2, 26.0)):                    # low glass that leads people by the desk
        a, b = (q[0], q[1]), (q[2], q[3])
        H.bars(m, a, b, y, y, 1.0, True)
        I._fence(a, b, y, y + 1.0)
    H.column(r, 8.6, 27.9, 0.38), H.column(r, 8.6, 20.6, 0.38)
    for at in (20.2, 22.6):
        I.put(r, "bench_wood", 1.0, at, 90, tint=OAK)
    I.put(r, "plant_floor", 1.1, 18.2, 90), I.put(r, "plant_floor", 1.1, 24.6, 90)
    I.wall_put(r, "noticeboard", "left", 29.0, tint=OAK), I.wall_put(r, "clock_wall", "left", 32.0)
    H.lamps(r, (2.5, 5.0, 7.5), (19.0, 22.0, 25.0, 28.6, 32.2, 35.8), 0.9)


def concourse(H):
    I, r = H.I, H["concourse"]
    y, m = r.y, H.draw(r)
    # the juice bar: a bent counter under a lit board, a wall of machines behind it
    c, R = (50.5, 19.9), 4.6
    pts = arc(R, 155, 68, 14, c)
    for a, b in zip(pts, pts[1:]):
        n = ((a[0] + b[0]) / 2 - c[0], (a[1] + b[1]) / 2 - c[1])
        L = math.hypot(*n)
        n = (n[0] / L, n[1] / L)
        i0, i1 = (a[0] - n[0] * 0.6, a[1] - n[1] * 0.6), (b[0] - n[0] * 0.6, b[1] - n[1] * 0.6)
        ring = [a, b, i1, i0]
        m.prism("gy_hold_orange", [(p[0], -p[1]) for p in ring], y + 0.1, y + 1.0, False)
        o = [(p[0] + n[0] * s, p[1] + n[1] * s) for p, s in ((a, 0.14), (b, 0.14), (i1, -0.05), (i0, -0.05))]
        m.prism("gy_counter", [(p[0], -p[1]) for p in o], y + 1.0, y + 1.06)
        t = [(p[0] + n[0] * s, p[1] + n[1] * s) for p, s in ((a, 0.1), (b, 0.1), (i1, 0.1), (i0, 0.1))]
        m.prism("gy_white", [(p[0], -p[1]) for p in t], y + 2.65, y + 3.15)
        I.solid(r, ring, 0, 1.06)
    H.along(r, "front", "fridge_drinks", 0.75, 46.6, 48.4, most=2)
    I.wall_put(r, "kitchen_run_small", "front", 50.6, tint="#8a8a86", tint2="#f0efe9")
    with I.on_wall(r, "front", 50.6, 0) as f:
        f.box("gy_smoothie", -3.6, 2.7, 0.01, 3.6, 3.5, 0.06, "-z")
        I._letters(f, "JUICE   SMOOTHIES", 0, 3.25, 0.06, 5.4, 0.26, 0.012, mat="gy_line_red")
        I._letters(f, "BERRY 5.50   MANGO 5.50   GREEN 6.00   PROTEIN 6.50", 0, 2.88, 0.06, 6.6, 0.11, 0.012, mat="gy_ink")
    for a in (143, 125, 107, 89, 75):
        q = P(R + 0.55, a, c)
        I.put(r, "stool_bar", *q, (a - 90 + 0) % 360, tint=RED, tint2="#b8bcc0")
    for u, v in ((44.4, 28.4), (48.0, 28.8), (51.6, 28.4), (55.2, 28.0), (57.6, 24.8), (57.8, 21.6), (54.0, 31.6), (49.8, 32.0)):
        I.put(r, "table_cafe", u, v, 0, tint="#d9c39a")
        for s, w in ((-0.66, 180), (0.66, 0)):
            I.put(r, "chair_stack", u, v + s, 180 if s < 0 else 0, tint=RED if int(u) % 2 else BLUE)
    # just inside the gates: treadmills and crosstrainers in a row at the glass over the pool
    for a, b in ((10.9, 20.6), (31.4, 40.9)):
        H.block(m, "gy_blue", a, 35.2, y, b, V1 - 0.02, y + 0.012, "-y")
    for k in range(8):
        I.put(r, "treadmill", 11.7 + 1.16 * k, 36.45, 0), I.put(r, "elliptical" if k > 3 else "treadmill", 32.2 + 1.16 * k, 36.45, 0)
    I.put(r, "bench_wood", 26.0, 37.2, 180, tint=OAK)
    I.put(r, "bin_recycling", 42.2, 21.0, 90)
    for u, v in ((41.6, 24.0), (41.6, 31.6), (58.9, 33.6), (10.4, 20.0)):
        H.column(r, u, v, 0.4)
    for k in range(9):
        u = 12 + 5.6 * k
        H.lamps(r, (u,), (35.8,), 1.4)
    H.lamps(r, (43.5, 48, 52.5, 57), (22.5, 26.5, 31), 1.2)
    H.lamps(r, (11.2,), (19.5, 23.5, 27.5, 31.5), 1.6), H.lamps(r, (15.4, 37.6), (30.4,), 1.4)
    H.words(r, "back", 47.0, 3.1, "LOCKERS   ELEVATOR", 0.2, 3.4)
    s = H["grand stair"]
    for a in (68, 80, 92, 104, 114):
        I.ceil_put(s, "downlight", *P(14.6, a)), I.light(s, *P(14.6, a), s.h - 0.6, 1.2)
    for a in (62, 118):                                      # tall columns between the stair and the rock
        H.column("rotunda", *P(12.2, a), 0.44)
    r = H["landing 2"]
    H.lamps(r, [3 + 5.6 * k for k in range(11)], (36.0,), 0.8)
    H.lamps(r, (41.8,), (5, 10, 15, 20, 25, 30), 0.8), H.lamps(r, (11.0,), (29.0, 32.5), 0.8)
    for u in (12.0, 16.0, 33.0, 37.0):
        I.put(r, "bench_wood", u, 36.95, 180, tint=OAK)
    H.along(r, "right", "lockers", 0.93, 2.0, 7.4, tint="#6d8fa8")
    I.wall_put(r, "fountain", "right", 30.0), I.put(r, "sofa_modern", 57.6, 34.95, 180, tint=BLUE)


def corridors(H):
    I = H.I
    for n, lo in (("corridor L2", 43), ("corridor L1", 63), ("corridor 0", 63), ("corridor 2", 63)):
        r = H[n]
        H.lamps(r, [lo + 4.4 * k for k in range(18)], (36.0,), 0.8, "troffer", 90)
        I.wall_put(r, "exit_wall", "right", 36.0), I.wall_put(r, "extinguisher", "right", 34.9)
    r = H["concourse L1"]
    H.lamps(r, [3 + 4.8 * k for k in range(12)], (35.9,), 0.8), H.lamps(r, (37.6,), (24.5, 29.5), 0.8), H.lamps(r, (54, 58), (32.4,), 0.7), H.lamps(r, (17.4,), (29.2,), 0.7)
    H.lamps(H["corridor L2"], (53.5, 57.5), (32.6,), 0.7)
    r = H["ring L1"]
    for a in range(168, 376, 17):
        I.ceil_put(r, "downlight", *P(14.0, a)), I.light(r, *P(14.0, a), 3.7, 0.7)
    for n in ("lift hall L2", "lift hall L1", "lift hall 0", "lift hall 2"):
        r = H[n]
        H.lamps(r, (47.2,), (40, 44, 48, 52, 56), 0.8)
        I.put(r, "bench_wood", 47.0, 58.0, 0, tint=OAK)
    I.wall_put(H["lift hall L1"], "fountain", "right", 52.0), I.wall_put(H["lift hall 0"], "vending_snacks", "back", 44.95), I.wall_put(H["lift hall 0"], "vending_drinks", "back", 45.95)
    for n in ("court corridor", "courts gallery"):
        H.lamps(n, (52, 56, 60, 64, 68, 72), (45.5,), 0.8)
    I.wall_put(H["court corridor"], "clock_wall", "right", 45.5), I.put(H["courts gallery"], "bench_wood", 73.6, 45.5, 270, tint=OAK)
    for n, k, t in (("concourse L1", 2.0, "STUDIO 1"), ("concourse L1", 8.9, "STUDIO 2")):
        pass
    H.words("concourse L1", "front", 4.6, 2.5, "STUDIO 1", 0.16, 1.8), H.words("concourse L1", "front", 9.0, 2.5, "STUDIO 2", 0.16, 1.8), H.words("concourse L1", "front", 13.4, 3.3, "SPORTS SHOP", 0.26, 3.4)
    H.words("corridor L2", "back", 83.2, 2.6, "GREEN ROOM", 0.14, 1.6), H.words("lift hall L2", "right", 47.8, 2.6, "SQUASH", 0.18, 1.6)
    for n, u in (("corridor L1", 86.0), ("corridor 2", 64.2)):
        H.words(n, "back", u, 3.2 if n == "corridor L1" else 3.0, "GALLERY" if n == "corridor L1" else "STUDIO 7", 0.2, 2.4)


def shop(H):
    """Racquets, shirts, swimming things, to buy or to hire."""
    I, r = H.I, H["sports shop"]
    I.put(r, "counter_shop", 11.2, 32.6, 90, tint=OAK, tint2=PALE), I.put(r, "till", 11.2, 32.6, 90, y=1.06) if False else None
    H.along(r, "left", "shelf_shop", 1.25, 23.0, 31.0, tint=PALE)
    for u, v in ((12.6, 28.4), (12.4, 26.0), (14.0, 29.4)):
        I.put(r, "rack_clothes", u, v, 90 if v < 28 else 0)
    I.put(r, "display_case", 14.9, 31.6, 0, tint="#6a4a30"), I.put(r, "mannequin", 11.9, 29.4, 0, tint=RED)
    H.lamps(r, (11.6, 14.0), (24.4, 27.4, 30.4, 33.0), 0.9)


def desk(H, r, u, v, rot, seat=True):
    I = H.I
    s, c = math.sin(math.radians(rot)), math.cos(math.radians(rot))
    I.put(r, "desk_office", u, v, rot, tint=OAK), I.put(r, "monitor", u + 0.15 * s, v - 0.15 * c, rot + 180, y=0.742)
    if seat:
        I.put(r, "chair_task", u - 0.75 * s, v + 0.75 * c, rot, tint="#3b4a5c")


def offices(H):
    I = H.I
    for n, u in (("training office 1", 44.0), ("training office 2", 49.2)):
        r = H[n]
        desk(H, r, u - 0.6, 18.0, 90), I.wall_put(r, "bookcase_low", "back", u + 1.6)
        H.lamps(r, (u + 0.6,), (18.0,), 1.0, "troffer")
    r = H["first response office"]
    for u in (57.2, 63.2):
        for v in (40.6, 43.6):
            desk(H, r, u, v, 90 if u < 60 else 270)
    I.wall_put(r, "bookcase_low", "front", 62.6), I.put(r, "table_exam", 60.2, 42.4, 90)
    H.lamps(r, (57.6, 62.6), (39.8, 43.6), 1.0, "troffer")
    for n, u, v in (("first aid L1", 93.6, 39.6), ("first aid 2", 3.0, 30.4)):
        r = H[n]
        I.put(r, "table_exam", u + 1.0, v, 0), I.wall_put(r, "bookcase_low", "front" if n[-1] == "2" else "back", u - 1.0, tint="#e8e6de"), I.put(r, "chair_stack", u - 1.4, v - 0.2, 0, tint=BLUE)
        H.lamps(r, (u,), (v,), 1.0, "troffer")
    r = H["aquatics office"]
    desk(H, r, 42.9, 63.6, 0), desk(H, r, 42.9, 70.0, 180), I.wall_put(r, "bookcase_low", "right", 67.0)
    H.lamps(r, (43.0,), (63.4, 66.8, 70.2), 0.9, "troffer")
    r = H["department offices"]
    for u in (60, 64, 68, 72, 76, 80, 84, 88, 92, 96):
        for v, q in ((52.6, 0), (57.4, 180)):
            desk(H, r, u, v, q)
    for u in (85.4, 89.4, 93.4, 97.4, 101.4):
        desk(H, r, u, 45.6, 0)
    I.put(r, "desk_reception", 87.6, 41.2, 0, tint=OAK, tint2=PALE), I.put(r, "chair_task", 87.6, 42.2, 0, tint="#3b4a5c")
    for u in (91.4, 93.0):
        I.put(r, "chair_lounge", u, 40.0, 0, tint=BLUE)
    I.put(r, "copier", 98.6, 40.4, 0), I.put(r, "plant_floor", 84.0, 39.6, 0), I.put(r, "plant_floor", 106.4, 40.0, 0), I.put(r, "sofa_modern", 105.0, 45.6, 0, tint=BLUE)
    H.lamps(r, range(59, 99, 5), (51.6, 57.0), 0.9, "troffer"), H.lamps(r, range(85, 108, 5), (40.4, 45.4), 0.9, "troffer")
    r = H["conference room"]
    I.put(r, "table_conference", 104.7, 53.6, 90, tint="#8a5a38"), I.put(r, "table_conference", 104.7, 56.8, 90, tint="#8a5a38")
    for v in (52.6, 53.9, 55.4, 56.7, 58.0):
        I.put(r, "chair_task", 103.6, v, 90, tint="#3b4a5c"), I.put(r, "chair_task", 105.8, v, 270, tint="#3b4a5c")
    I.wall_put(r, "tv_wall", "front", 104.7)
    H.lamps(r, (102.6, 106.8), (52.6, 57.0), 1.0, "troffer")


def classrooms(H):
    I = H.I
    for n, us, vs, board in (("classroom L2", (75.9, 77.6, 79.3), (42.6, 44.4, 46.2, 48.0), "front"), ("classroom 0", (57.6, 60.2, 62.8), (50.6, 52.6, 54.6, 56.6), "front"), ("classroom 2", (76.6, 78.8, 81.0), (42.0, 43.8, 45.6, 47.4), "front")):
        r = H[n]
        for v in vs:
            for u in us:
                I.put(r, "table_class", u, v, 0, tint=OAK)
                for s in (-0.36, 0.36):
                    I.put(r, "chair_stack", u + s, v + 0.52, 0, tint=BLUE)
        at = {"classroom L2": 79.3, "classroom 0": 63.0, "classroom 2": 77.0}[n]
        I.wall_put(r, "whiteboard", board, at)
        u0, v0, u1, v1 = r.rect
        H.lamps(r, (u0 + (u1 - u0) * 0.27, u0 + (u1 - u0) * 0.73), [v0 + (v1 - v0) * k / 4 for k in (1, 2, 3)], 1.0, "troffer")
    r = H["pool classroom"]
    for v in (76.0, 80.6, 83.0):
        I.put(r, "table_class", 43.2, v, 90, tint=OAK), I.put(r, "chair_stack", 43.86, v, 270, tint=BLUE)
    I.wall_put(r, "whiteboard", "back", 43.0) if False else None
    H.lamps(r, (43.0,), (75.6, 79.8, 84.0), 0.9, "troffer")
    r = H["teaching kitchen"]
    for u in (69.0, 71.6):
        I.wall_put(r, "kitchen_run_small", "back", u + 0.0, tint="#6d6f70", tint2="#f0efe9")
    m, y = H.draw(r), r.y
    H.block(m, "gy_white", 68.9, 43.4, y, 73.5, 44.5, y + 0.9), H.block(m, "gy_counter", 68.8, 43.3, y + 0.9, 73.6, 44.6, y + 0.95)
    I.solid(r, (68.9, 43.4, 73.5, 44.5), 0, 0.95)
    for u in (69.4, 70.6, 71.8, 73.0):
        I.put(r, "stool_bar", u, 42.9, 0, tint=RED)
    H.lamps(r, (69.4, 73.0), (40, 43.8, 47), 1.0, "troffer")
    r = H["green room"]
    for v in (41.0, 43.4, 45.8):
        with I.on_wall(r, "left", v) as f:
            f.box("mirror", -0.9, 1.0, 0.004, 0.9, 1.9, 0.02, "-z"), f.box("gy_white", -1.1, 0.72, 0, 1.1, 0.78, 0.5)
            for x in (-0.75, -0.25, 0.25, 0.75):
                f.box("lamp_always", x - 0.05, 1.95, 0.0, x + 0.05, 2.05, 0.08)
        I.solid(r, (80.76, v - 1.1, 81.25, v + 1.1), 0, 0.8), I.put(r, "chair_stack", 81.7, v, 270, tint=RED)
    I.put(r, "sofa_modern", 84.8, 45.6, 270, tint=BLUE), I.put(r, "rack_clothes", 83.4, 48.8, 0)
    H.lamps(r, (82.4, 84.6), (40.4, 44, 47.6), 0.9)


def clinic(H):
    I = H.I
    r = H["clinic reception"]
    I.put(r, "desk_reception", 69.0, 43.6, 0, tint=OAK, tint2=PALE), I.put(r, "chair_task", 69.0, 44.7, 0, tint="#3b4a5c")
    for v in (39.4, 40.4, 41.4, 42.4):
        I.put(r, "chair_stack", 65.6, v, 90, tint=BLUE)
    I.put(r, "plant_floor", 65.7, 45.2, 90)
    H.lamps(r, (67, 71), (39.8, 43.6), 1.0, "troffer")
    r = H["rehabilitation gym"]
    for k, u in enumerate((68.0, 71.0, 74.0, 77.0, 80.0)):
        I.put(r, "table_exam", u, 57.4, 90, tint="#3f6f9c")
    for u in (75.6, 77.0, 78.4):
        I.put(r, "treadmill" if u < 78 else "elliptical", u, 40.0, 180)
    for u in (80.6, 82.0, 83.4):
        I.put(r, "bike_recumbent", u, 40.0, 180)
    I.put(r, "leg_press", 87.0, 40.6, 0, tint=BLUE)
    H.along(r, "front", "rack_dumbbells", 2.4, 88.6, 94.6, most=1)
    for u in (84.0, 86.4, 88.8):
        I.put(r, "mat_exercise", u, 56.6, 0, tint="#3f6f9c")
    I.put(r, "mats_stack", 91.8, 58.4, 0, tint="#3f6f9c"), I.put(r, "cable_machine", 90.6, 50.4, 90, tint="#8f979c")
    m, y = H.draw(r), r.y                                    # bars to walk between
    H.paint(r.mesh, "gy_rubber", rect_ring((74.6, 44.6, 93.4, 46.8)), y + 0.008)     # a lane to walk and run on trial, with its metres
    for k in range(10):
        H.band(r.mesh, "gy_line_white", (75.0 + 2 * k, 44.7), (75.0 + 2 * k, 46.7), 0.05, y + 0.012)
    for u in (84.6, 87.4):
        I.put(r, "table_exam", u, 52.4, 90, tint="#3f6f9c")
    I.put(r, "balls_cart", 82.6, 48.2, 0), I.put(r, "rower", 94.0, 54.0, 0)
    for v in (49.6, 50.3):
        m.rod("maple", (76.0, y + 0.9, -v), (81.0, y + 0.9, -v), 0.025, 6, True)
        for u in (76.2, 78.5, 80.8):
            H.post(m, "chrome", u, v, y, y + 0.9, 0.022)
        I.solid(r, (76.0, v - 0.04, 81.0, v + 0.04), 0, 0.92)
    H.lamps(r, range(75, 95, 4), (41, 45.5, 50, 54.5, 58), 0.8, "troffer"), H.lamps(r, (67.0, 71.0), (49.5, 54.5), 0.8, "troffer")
    r = H["treatment room"]
    for u in (98.2, 101.6, 105.0):
        I.put(r, "table_exam", u, 44.6, 90, tint="#3f6f9c")
        with I.frame(r, u + 1.6, 45.4, 90) as f:             # a curtain on its rail
            for k in range(9):
                s = 0.04 if k % 2 else -0.04
                f.sheet("fabric_blue" if False else "gy_curtain", (-1.6 + 0.36 * k, 0.3, s), (-1.24 + 0.36 * k, 0.3, -s), (-1.24 + 0.36 * k, 2.1, -s), (-1.6 + 0.36 * k, 2.1, s))
    I.wall_put(r, "bookcase_low", "front", 98.0, tint=PALE), I.wall_put(r, "bookcase_low", "front", 99.2, tint=PALE), desk(H, r, 107.0, 40.6, 270)
    H.lamps(r, (97.6, 101.2, 104.8), (40, 44.4), 1.0, "troffer")


def gallery(H):
    """Pictures in the hall over the dance theatre, seats to look at them from, and the glass on to the stage."""
    I, r = H.I, H["art gallery"]
    paints = ("gy_hold_red", "gy_navy", "gy_hold_yellow", "gy_teal", "gy_hold_orange", "gy_hold_green", "gy_velvet", "gy_hold_blue")
    places = [("left", v, 0) for v in (41.0, 44.6, 48.2, 51.8, 55.4)] + [("back", u, 1) for u in (83.4, 87.4, 91.4, 95.2)] + [("front", u, 2) for u in (100.0, 104.0, 108.0, 112.0)]
    for k, (w, at, _) in enumerate(places):
        a, b = 1.5 - 0.25 * (k % 3), 1.1 + 0.2 * (k % 2)
        with I.on_wall(r, w, at) as f:
            y = 1.62
            f.box("gy_ink", -a / 2 - 0.04, y - b / 2 - 0.04, 0.0, a / 2 + 0.04, y + b / 2 + 0.04, 0.03, "-z")
            f.box("gy_white", -a / 2, y - b / 2, 0.03, a / 2, y + b / 2, 0.034, "-z")
            for i in range(4):                               # flat shapes, made up
                x = -a / 2 + 0.12 + (a - 0.5) * ((k * 37 + i * 53) % 100) / 100
                z = y - b / 2 + 0.1 + (b - 0.5) * ((k * 71 + i * 29) % 100) / 100
                f.box(paints[(k + i * 3) % 8], x, z, 0.034 + 0.002 * i, x + 0.2 + 0.05 * i, z + 0.34 - 0.05 * i, 0.036 + 0.002 * i, "-z")
        H.I.light(r, *{"left": (82.0, at), "back": (at, 58.4), "front": (at, 55.6)}[w], 3.4, 0.5)
    for u, v, q in ((85.6, 43.0, 0), (85.6, 49.0, 0), (85.6, 55.6, 0)):
        I.put(r, "bench_pad", u, v, 90, tint="#3b3d42")
    H.lamps(r, (83.2, 87.6), (40, 44, 48, 52, 57), 0.7), H.lamps(r, range(92, 115, 4), (56.0,), 0.7)


def rest(H):
    I = H.I
    r = H["family room"]
    for u, v, t in ((36.8, 4.4, RED), (39.4, 4.4, BLUE), (39.4, 7.4, "#d8b23a")):
        I.put(r, "mats_stack", u, v, 0, tint=t)
    for u, v in ((36.6, 2.8), (38.4, 2.8)):
        I.put(r, "mat_exercise", u, v, 90, tint=BLUE)
    I.wall_put(r, "cubbies", "right", 5.8), I.wall_put(r, "noticeboard", "right", 3.0)
    H.lamps(r, (36.0, 39.4), (3.4, 7.0), 1.0)
    r = H["track lobby"]
    H.lamps(r, (45.0,), (36.2,), 0.9), H.lamps(r, (47.2,), (40.5, 45.5), 0.9)
    I.put(r, "bench_wood", 48.9, 43.0, 270, tint=OAK), I.wall_put(r, "fountain", "right", 46.6)
