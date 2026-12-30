"""Gymnasiums, the running track, the courts, the fitness floors, climbing, the studios and the dance theatre."""
import math

from ._builder import rect_ring
from ._gym_kit import C, P, Z, arc, area
from ._gym_plan import A, A0, A17, HX, L1, L2, R0, T2, T3, UNDER
from ._cds_kit import face
from .kit import _draw as kit

STEEL, RED, BLUE = "#8f979c", "#a8322c", "#2f5f9c"
SEED = lambda *k: (math.sin(sum(x * w for x, w in zip(k, (12.9898, 78.233, 37.719)))) * 43758.5453) % 1      # the same noise every time


def build(H):
    three_courts(H)
    four_courts(H)
    track(H)
    fitness_ground(H)
    fitness_floor(H)
    small_fitness(H)
    climbing(H)
    small_courts(H)
    studios(H)
    theatre(H)


def outwards(a):
    """The turn of a machine whose user looks away from the rotunda's middle at angle a."""
    return (a - 90) % 360


def ball(H, room, u, v, tint="#c4672b"):
    """The ball of a game, where it lies when nobody plays: the same place as `rest` in src/inside-gym.js, which finds it by that."""
    H.I.put(H[room], "ball_play", u, v, 0, tint=tint)


# ---- halls ----------------------------------------------------------------------------------------------

def hoops(H, r, cu, v0, v1):
    for v, rot in ((v0 + 1.22, 180), (v1 - 1.22, 0)):        # the board looks into the court
        kit.fit(r.mesh, "hoop_ceiling", cu, v, y=r.y + r.h, rot=rot, lod=1, height=r.h - 0.05)


def wall_pads(H, r, wall, cu, mat, w=5.0):
    e, _ = H.I._on_wall(r, wall, cu)
    with H.I.on_wall(r, wall, cu) as f:
        f.box(mat, -w / 2, 0.12, 0.002, w / 2, 2.0, 0.06, "-z")


def three_courts(H):
    """The hard grey hall below: three courts side by side, low white boards with glass on top along its walls, goals."""
    I, r = H.I, H["3-court gym"]
    u0, v0, u1, v1 = r.rect
    m, y = H.draw(r), r.y
    w = (u1 - u0) / 3
    for k in range(3):
        c = u0 + w * (k + 0.5)
        H.court(r, c - 7.4, v0 + 2.6, c + 7.4, v1 - 2.6, "gy_line_white", "gy_key")
        hoops(H, r, c, v0 + 2.6, v1 - 2.6)
        if k != 1:
            ball(H, "3-court gym", c, 18.8)
        H.oblong(r.mesh, "gy_line_yellow", c - 4.5, v0 + 7.3, c + 4.5, v1 - 7.3, 0.05, y + 0.02)
        H.band(r.mesh, "gy_line_yellow", (c - 4.5, (v0 + v1) / 2), (c + 4.5, (v0 + v1) / 2), 0.05, y + 0.022)
    mid = (v0 + v1) / 2
    H.oblong(r.mesh, "gy_line_black", u0 + 1.4, v0 + 1.4, u1 - 1.4, v1 - 1.4, 0.05, y + 0.016)      # the hall as one field for indoor football
    H.curve(r.mesh, "gy_line_black", ((u0 + u1) / 2, mid), 3, 0, 360, 0.05, y + 0.024, 24)
    for u, s in ((u0 + 1.4, 1), (u1 - 1.4, -1)):
        H.curve(r.mesh, "gy_line_black", (u, mid), 6, -90 if s > 0 else 90, 90 if s > 0 else 270, 0.05, y + 0.024, 14)
        for v in (mid - 1.5, mid + 1.5):                     # a goal, 3 m wide, with a few cords for its net
            m.rod("gy_line_red", (u, y, -v), (u, y + 2.0, -v), 0.04, 5), m.rod("gy_white", (u, y + 1.98, -v), (u - s * 0.9, y, -v), 0.02, 4)
        m.rod("gy_line_red", (u, y + 2.0, -(mid - 1.5)), (u, y + 2.0, -(mid + 1.5)), 0.04, 5)
        for k in range(1, 12):
            v = mid - 1.5 + 0.25 * k
            m.rod("gy_white", (u - s * 0.02, y + 1.98, -v), (u - s * 0.9, y, -v), 0.007, 3)
        for t in (0.0, 0.2, 0.4, 0.6, 0.8):
            m.rod("gy_white", (u - s * 0.9 * (1 - t), y + 1.98 * t + 0.01, -(mid - 1.5)), (u - s * 0.9 * (1 - t), y + 1.98 * t + 0.01, -(mid + 1.5)), 0.007, 3)
        I.solid(r, (min(u, u - s * 0.9), mid - 1.5, max(u, u - s * 0.9), mid + 1.5), 0, 2.0)
    # the boards
    def board(a, b):
        L, along = math.dist(a, b), abs(b[0] - a[0]) > abs(b[1] - a[1])
        q = 0.05
        box = lambda y0, y1, mat, e: H.block(m, mat, min(a[0], b[0]) - (0 if along else e), min(a[1], b[1]) - (e if along else 0), y + y0, max(a[0], b[0]) + (0 if along else e), max(a[1], b[1]) + (e if along else 0), y + y1)
        box(0, 0.2, "gy_line_yellow", q + 0.01), box(0.2, 1.07, "gy_white", q), box(1.07, 1.12, "gy_line_navy", q + 0.01)
        n = max(1, round(L / 1.8))
        m.sheet("glass", (a[0], y + 1.12, -a[1]), (b[0], y + 1.12, -b[1]), (b[0], y + 1.95, -b[1]), (a[0], y + 1.95, -a[1]))
        for k in range(n + 1):
            t = k / n
            H.post(m, "gy_steelwork", a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, y + 1.12, y + 1.97, 0.02, 4)
        I._fence(a, b, y, y + 1.95, 0.06)
    n = v1 - 1.0
    for a, b in ((u0 + 0.7, 64.6), (67.4, 82.6), (85.4, 100.6), (103.4, u1 - 0.7)):
        board((a, n), (b, n))
    board((u0 + 0.7, v0 + 0.7), (u0 + 0.7, n)), board((u1 - 0.7, v0 + 0.7), (u1 - 0.7, n)), board((u0 + 0.7, v0 + 0.7), (u1 - 0.7, v0 + 0.7))
    top = y + r.h
    for k in range(1, 7):
        u = u0 + (u1 - u0) * k / 7
        if min(abs(u - (u0 + w * (i + 0.5))) for i in range(3)) < 1.2:
            u += 1.3
        H.truss(m, "gy_steelwork", (u, v0 + 0.05), (u, v1 - 0.05), top - 0.1, 1.35, 9, 0.09)
    for k in range(6):
        for v in (6.0, 12.6, 23.0, 29.6):
            I.ceil_put(r, "highbay", u0 + (u1 - u0) * (k + 0.55) / 6, v, drop=0.5)
            I.light(r, u0 + (u1 - u0) * (k + 0.55) / 6, v, r.h - 1.6, 1.3)
    I.put(r, "balls_cart", 70.6, v1 - 2.0, 0)
    for u in (77.4, 80.2, 95.0, 97.8):
        I.put(r, "bench_players", u, v1 - 1.75, 0)
    H.words("corridor L1", "front", 74.0, 3.35, "GYM 1 - 3", 0.26, 4.0)


def four_courts(H):
    """The high maple hall: four courts between the arms of the running track, curtains between them."""
    I, r = H.I, H["4-court gym"]
    u0, v0, u1, v1 = r.rect
    m, y = H.draw(r), r.y
    w = (u1 - u0) / 4
    for k in range(4):
        c = u0 + w * (k + 0.5)
        H.court(r, c - 7.3, v0 + 0.35, c + 7.3, v1 - 0.35, "gy_line_black", "gy_key")
        hoops(H, r, c, v0 + 0.35, v1 - 0.35)
        ball(H, "4-court gym", c, 19.2 if k else 11.0, "#c4672b" if k else "#e8e4d6")
        H.oblong(r.mesh, "gy_line_white", c - 4.5, v0 + 4.0, c + 4.5, v1 - 4.0, 0.05, y + 0.02)
        if k:
            x = u0 + w * k
            a, b = (v0 + 0.3, v1 - 0.3) if k == 2 else (v1 - 2.2, v1 - 0.3)          # one drawn, the others gathered at the wall
            n = round((b - a) / 0.55)
            for i in range(n):                               # its folds
                p, q = a + (b - a) * i / n, a + (b - a) * (i + 1) / n
                s = 0.05 if i % 2 else -0.05
                m.sheet("gy_curtain", (x + s, y + 0.04, -p), (x - s, y + 0.04, -q), (x - s, y + 3.4, -q), (x + s, y + 3.4, -p))
            m.sheet("glass_frosted", (x, y + 3.4, -a), (x, y + 3.4, -b), (x, y + 8.4, -b), (x, y + 8.4, -a))
            m.rod("gy_steelwork", (x, y + 8.4, -(v0 + 0.1)), (x, y + 8.4, -(v1 - 0.1)), 0.05, 6)
            I._fence((x, a), (x, b), y, y + 2.4, 0.08)
    c = u0 + w / 2                                           # a net across the first court
    I.put(r, "net_volley", c, (v0 + v1) / 2, 0)
    I.put(r, "balls_cart", c + 6.3, 15.2, 90)
    top = y + r.h
    for k in range(1, 8):
        u = u0 + (u1 - u0) * k / 8
        H.truss(m, "gy_steelwork", (u + (0.4 if k % 2 else 0), v0 + 0.05), (u + (0.4 if k % 2 else 0), v1 - 0.05), top - 0.1, 1.35, 8, 0.09)
    for k in range(8):
        for v in (8.4, 14.8, 21.4, 27.8):
            I.ceil_put(r, "highbay", u0 + (u1 - u0) * (k + 0.5) / 8 + 0.9, v, drop=0.5)
        for v in (11.6, 24.6):
            I.light(r, u0 + (u1 - u0) * (k + 0.5) / 8, v, r.h - 1.6, 1.5)
    for n, wall in (("4-court gym south", "front"), ("4-court gym north", "back")):
        s = H[n]
        for k in range(4):
            c = u0 + w * (k + 0.5)
            H.lamps(s, (c - 4.5, c + 4.5), ((s.rect[1] + s.rect[3]) / 2,), 0.7)
    for u in (52.5, 70.8, 87.5, 104.4):                      # red pads behind the baskets, benches between
        wall_pads(H, H["4-court gym south"], "front", u, "gy_pad_red", 3.2)
    for u in (56.6, 65.0, 79.6, 90.4):
        I.put(H["4-court gym north"], "bench_players", u, 33.7, 0)
    s = H["4-court gym east"]
    H.lamps(s, (113.4,), (9, 18, 27), 0.7)
    I.wall_put(s, "scoreboard", "right", 22.5, y=1.9)
    for v in (9.0, 12.1):
        I.put(s, "bleachers", 113.55, v, 270, tint=RED)
    H.words("corridor 2", "front", 78.0, 2.5, "GYM 4 - 7", 0.26, 4.0)


def track(H):
    """Four red lanes at the height of the third floor, along the glass of the rotunda and round the big hall."""
    I = H.I
    ring, s, n, e = H["track ring"], H["track south"], H["track north"], H["track east"]
    w, y, m = 0.9, T3 + 0.012, H.draw("track ring", "track south", "track north", "track east")
    for k in range(0, 5):
        q = 0.06 if k == 0 else w * k if k < 4 else 3.56
        H.curve(m, "gy_line_white", C, 13.63 + q, 90, A17, 0.05, y, 34)
        a = P(13.63 + q, A17)
        H.band(m, "gy_line_white", a, (a[0] + 4.0, 5.1 - q), 0.05, y), H.band(m, "gy_line_white", (a[0] + 4.0, 5.1 - q), (111.0, 5.1 - q), 0.05, y)
        H.band(m, "gy_line_white", (C[0], 31.25 + q * 0.97), (111.0, 31.25 + q * 0.97), 0.05, y)
        H.band(m, "gy_line_white", (111.6 + q, 5.7), (111.6 + q, 30.65), 0.05, y)
        H.curve(m, "gy_line_white", (111.0, 30.65), 0.6 + q, 0, 90, 0.05, y, 6), H.curve(m, "gy_line_white", (111.0, 5.7), 0.6 + q, 270, 360, 0.05, y, 6)
    H.band(m, "gy_line_white", (60.0, 31.4), (60.0, 34.7), 0.1, y + 0.003)
    for k in range(4):
        with I.frame(n, 61.0, 31.7 + 0.9 * k, 90, 0.016) as f:              # the lanes' numbers, lying
            with f.at(rx=-90):
                I._letters(f, str(k + 1), 0, 0, 0, 0.4, 0.5, 0.0, mat="gy_line_white")
    for r, us, v in ((s, range(36, 114, 6), 3.3), (n, range(30, 114, 6), 33.0)):
        H.lamps(r, us, (v,), 0.8)
    H.lamps(e, (113.4,), (8, 13, 18, 23, 28), 0.8)
    for a in range(98, 288, 12):
        q = P(15.5, a)
        I.ceil_put(ring, "downlight", *q), I.light(ring, *q, 4.1, 0.7)
    for a in range(134, 290, 26):                            # round columns that carry the roof stand at the track's edge
        H.column("track ring", *P(16.75, a), 0.36)
    for u in (50, 62, 74, 86, 98):
        I.wall_put(n, "clock_wall", "back", u, y=0.2) if u in (62, 98) else None
    H.words(n, "back", 74, 1.9, "KEEP LEFT TO WALK   PASS ON THE RIGHT", 0.24, 9.0)


# ---- fitness --------------------------------------------------------------------------------------------

def red_disc(H, r, c, q, y=0.008, mat="gy_rubber"):
    H.paint(r.mesh, mat, arc(q, 0, 359.99, 15, c)[:-1], r.y + y)


def television(H, r, u, v, rot, drop=2.55):
    """A screen hung from the ceiling."""
    y = r.h - drop
    with H.I.frame(r, u, v, rot, 0) as f:
        f.box("gy_board", -0.62, y, -0.05, 0.62, y + 0.74, 0.03)
        f.quad("screen", (-0.57, y + 0.05, 0.033), (0.57, y + 0.05, 0.033), (0.57, y + 0.69, 0.033), (-0.57, y + 0.69, 0.033))
        f.box("gy_ink", -0.03, y + 0.74, -0.03, 0.03, r.h, 0.01, "-y+y")


def round_row(H, r, parts, q, a0, a1, step, skip=(), wide=4.6, turn=0, **o):
    """Machines on a circle round the rotunda's middle, all looking out; none within `wide` degrees of the columns at `skip`."""
    n = max(1, round((a1 - a0) / step))
    for k in range(n + 1):
        a = a0 + (a1 - a0) * k / n
        if all(abs(a - s) > wide for s in skip):
            H.I.put(r, parts[k % len(parts)], *P(q, a), outwards(a) + turn, **o)


def reflection(put, w, y0, y1, floor, n=1):
    """A mirror in flat colours: the floor in its lower part, and over each of its n panes two slanting gleams.
    put(colour, points, d): a piece of it, points (x, y) with x from 0 to w, d metres before the pane."""
    eye = min(1.18, y1)
    put(floor, [(0, y0), (w, y0), (w, eye), (0, eye)], 0), put("gy_mirror_wall", [(0, eye), (w, eye), (w, y1), (0, y1)], 0)
    p, h = w / n, y1 - y0 - 0.1
    for k in range(n):
        for a, b in ((0.10, 0.30), (0.36, 0.43)):            # each leans over by 0.45 of the pane
            x = [p * (k + t) for t in (a, b, b + 0.45, a + 0.45)]
            put("gy_mirror_light", [(x[0], y0 + 0.05), (x[1], y0 + 0.05), (x[2], y0 + 0.05 + h), (x[3], y0 + 0.05 + h)], 0.012)


def mirrors(H, r, wall, a, b, y1=2.3, floor="gy_mirror_blue"):
    """A wall of mirrors from the floor up, a dark blue band over it."""
    w = b - a
    with H.I.on_wall(r, wall, (a + b) / 2) as f:
        f.box("gy_frame", -w / 2 - 0.03, 0.09, 0.002, w / 2 + 0.03, y1 + 0.03, 0.012, "-z")
        n = max(1, round(w / 1.6))
        reflection(lambda c, q, d: f.quad(c, *[(x - w / 2, y, 0.03 + d) for x, y in q]), w, 0.12, y1, floor, n)
        for k in range(1, n):
            f.box("gy_frame", w * k / n - w / 2 - 0.008, 0.12, 0.03, w * k / n - w / 2 + 0.008, y1, 0.05, "-z")
        f.box("gy_navy", -w / 2 - 0.03, y1 + 0.05, 0.002, w / 2 + 0.03, y1 + 0.45, 0.03, "-z")


def fitness_ground(H):
    """Machines three deep between the round stair and the glass, all looking out; weights on red rubber to the east before a wall of mirrors."""
    I, r = H.I, H["fitness center"]
    H.paint(r.mesh, "gy_rubber", [(33.6, 1.55), (52.35, 1.55), (52.35, 16.2), (41.9, 16.2), (39.2, 12.6), (36.6, 8.6)], r.y + 0.006)
    red_disc(H, r, HX, 5.2)
    for a in (205, 235, 265):
        H.column(r, *P(11.2, a), 0.42)
    H.column(r, 40.2, 8.0, 0.42), H.column(r, 40.6, 17.4, 0.42)
    round_row(H, r, ("elliptical",), 13.75, A0 + 6, A17 - 6, 5.6)          # at the glass
    round_row(H, r, ("treadmill",), 11.15, 197, 286, 5.5, (205, 235, 265), 4.7)
    round_row(H, r, ("bike_recumbent", "bike_recumbent", "bike_spin"), 8.0, 198, 282, 7.6)
    round_row(H, r, ("elliptical",), 8.2, 292, 328, 8.5)
    for a in range(200, 288, 12):
        television(H, r, *P(12.7, a), outwards(a), 2.2)
    for k in range(17):                                      # the blue band over the glass
        a, b = P(15.0, A[k]), P(15.0, A[k + 1])
        q = [(p[0], y, -p[1]) for p, y in ((a, 4.25), (b, 4.25), (b, 4.88), (a, 4.88))]
        face(H.draw(r), "gy_navy", q, (C[0] - a[0], 0, a[1] - C[1]))
    # free weights
    red = "gy_mirror_red"
    mirrors(H, r, "back", 42.05, 43.85, floor=red), mirrors(H, r, "back", 45.3, 49.05, floor=red), mirrors(H, r, "back", 50.55, 52.3, floor=red)
    H.along(r, "right", "rack_dumbbells", 2.4, 8.5, 11.8, most=1), H.along(r, "back", "rack_dumbbells", 2.4, 42.2, 52.2, most=2)
    H.along(r, "back", "rack_kettlebells", 1.5, 42.2, 52.2, most=1)
    for u in (36.6, 40.2, 43.8):
        I.put(r, "rack_squat", u, 3.0, 180)
    for u in (47.4, 50.6):
        I.put(r, "bench_press", u, 2.9, 180)
    for u in (43.4, 45.6, 47.8, 50.0):
        I.put(r, "bench_incline" if u > 46 else "bench_flat", u, 13.4 - 0.2, 0, tint="#26282c")
    for u in (44.6, 48.0, 51.0):
        I.put(r, "bench_incline", u, 11.1, 180, tint="#26282c")
    for u in (43.0, 46.6):
        I.put(r, "cable_tower", u, 8.8, 0)
    for u, v in ((38.4, 5.4), (42.0, 5.6), (46.0, 5.6)):
        I.put(r, "plate_tree", u, v, 0)
    # the machines between the weights and the way in from the juice bar
    for v in (10.6, 12.5, 14.4):
        I.put(r, "machine_press", 38.3, v, 90), I.put(r, "leg_press", 36.1, v, 90, tint=RED)
    # along the wall of the climbing rock: mirrors, mats before them, machines at its ends; the desk of wood in the round of the stair
    mirrors(H, r, "back", 19.3, 32.7, 2.7)
    H.words(r, "back", 26.0, 3.55, "STRETCHING", 0.3, 4.0), I.wall_put(r, "clock_wall", "back", 21.0, y=1.5)
    I.put(r, "counter_shop", 26.0, 17.4, 180, tint="#c9985a", tint2="#e8e6de")
    for u in (20.0, 21.6, 30.6, 32.2):
        I.put(r, "mat_exercise", u, 21.7, 0, tint=BLUE)
    I.put(r, "mats_stack", 34.4, 21.9, 0, tint=BLUE)
    for a in range(196, 288, 11):
        for q in (9.2, 13.4):
            u, v = P(q, a)
            I.ceil_put(r, "downlight", u, v)
        I.light(r, *P(11.5, a), r.h - 0.4, 0.8)
    H.lamps(r, (36.5, 40.5, 44.5, 48.5), (3.5, 8, 12.5), 0.9)
    H.lamps(r, (18.5, 33.6), (20.5,), 0.9)
    H.words(r, "back", 47.2, 3.55, "WEIGHTS", 0.3, 3.0)


def screens(H, r, a, sides=(-1, 1)):
    """The glass round the middle: beside a column a mirror and a pane in white frames, clear glass over them up to the drum."""
    m, top, y = H.draw(r), UNDER - T2 - 0.02, r.y
    for s in sides:
        t = [a + s * d for d in (2.6, 7.6, 12.6)]
        for k in (0, 1):
            p, q = P(12.4, t[k]), P(12.4, t[k + 1])
            Q = lambda f, h: (p[0] + (q[0] - p[0]) * f, y + h, -(p[1] + (q[1] - p[1]) * f))
            for f in (0, 1) if k == 0 else (1,):
                m.rod("gy_frame", Q(f, 0), Q(f, top), 0.035, 4)
            for h in (0.06, 2.25, top - 0.03):
                m.rod("gy_frame", Q(0, h), Q(1, h), 0.035, 4)
            m.sheet("glass", Q(0.02, 2.29), Q(0.98, 2.29), Q(0.98, top - 0.06), Q(0.02, top - 0.06))
            if k:
                m.sheet("glass", Q(0.02, 0.1), Q(0.98, 0.1), Q(0.98, 2.21), Q(0.02, 2.21))
            else:
                n, L = (C[0] - p[0], 0, p[1] - C[1]), math.dist(p, q)
                reflection(lambda c, q, d: face(m, c, [tuple(e + d * t / 12.4 for e, t in zip(Q(x / L, h), n)) for x, h in q], n), L, 0.1, 2.21, "gy_mirror_blue")
                face(m, "gy_white", [Q(0.02, 0.1), Q(0.98, 0.1), Q(0.98, 2.21), Q(0.02, 2.21)], (-n[0], 0, -n[2]))
            H.I._fence(p, q, y, y + 2.25, 0.04)


def fitness_floor(H):
    """Blue rubber under the high roof of the rotunda: cable towers round the opening of the stair, machines at the glass."""
    I, r, w = H.I, H["fitness floor"], H["window ring"]
    m = H.draw(r)
    for a in (140, 178, 216, 254, 292, 330, 8, 46):
        H.column(r, *P(12.5, a), 0.48)
    for a, b in ((-228, 56), (124, 132)):                    # pale floor outside the blue round
        H.curve(m, "gy_tan", C, 12.42, a, b, 2.48, r.y + 0.006, max(1, round((b - a) / 8)))
    for a in (178, 216, 254, 292):
        screens(H, r, a, (1,) if a == 178 else (-1, 1))
    # round the opening of the stair, outside its rail: treadmills (the owner), to the east machines with weights; towers and benches farther out
    for a in range(128, 340, 11):
        I.put(r, "treadmill", *P(7.2, a, HX), outwards(a))
    ring = ("machine_press", "machine_press", "leg_press")
    for k in range(17):
        a = 28 + 19.0 * k
        if 118 < a:                                          # the treadmills, and the head of the stair
            continue
        part = ring[k % 3]
        I.put(r, part, *P(7.15, a, HX), outwards(a), **({"tint": "#26282c"} if part == "leg_press" else {}))
    for a in (160, 197, 235, 273, 311):
        I.put(r, "cable_tower", *P(10.35, a), outwards(a))
    for a in (209, 223, 247, 261, 285, 299):                 # benches before the mirrors
        I.put(r, "bench_incline" if a % 2 else "bench_flat", *P(11.5, a), outwards(a), tint="#26282c")
    for a in (216, 254, 292):
        I.put(r, "plate_tree", *P(11.3, a), outwards(a))
    for a in (30, 44):
        I.put(r, "rower", *P(9.9, a), outwards(a))
    # at the glass: bicycles over the avenue, treadmills in the middle, crosstrainers toward the square
    a, k = A0 - 58, 0
    while a < A17 - 4:
        part = "treadmill" if 212 < a < 236 else "elliptical" if a < 212 else ("bike_spin", "bike_spin", "bike_recumbent")[k % 3]
        if abs(a - 184.9) > 9:                               # the way to the training rooms
            I.put(w, part, *P(15.75, a), outwards(a))
        a, k = a + (3.75 if k % 6 != 5 else 6.5), k + 1
    for a in range(200, 290, 14):
        television(H, w, *P(14.15, a), outwards(a), 1.25)
    # the drum's underside: a white slab over the machines, lamps in it
    for a in range(128, 290, 12):
        q = P(15.5, a)
        I.ceil_put(w, "downlight", *q), I.light(w, *q, 3.3, 0.8)
    for q, n in ((4.0, 6), (9.5, 14)):
        for k in range(n):
            a = 360 * k / n + 8
            if r.holds(P(q, a)):
                I.ceil_put(r, "highbay", *P(q, a), drop=0.2)
                I.light(r, *P(q, a), r.h - 1.4, 1.2)
    top = r.y + r.h                                          # beams that meet over the middle
    for a in range(0, 360, 30):
        p, q = P(2.2, a), P(12.6, a)
        m.rod("gy_steelwork", (p[0], top - 0.16, -p[1]), (q[0], top - 0.16, -q[1]), 0.13, 4)
    for a, b in zip(range(0, 360, 30), range(30, 390, 30)):
        p, q = P(2.2, a), P(2.2, b)
        m.rod("gy_steelwork", (p[0], top - 0.16, -p[1]), (q[0], top - 0.16, -q[1]), 0.13, 4)
    s = H["training suite"]
    H.paint(s.mesh, "gy_rubber", rect_ring((1.0, 15.0, 8.2, 20.5)), s.y + 0.006)
    I.put(s, "rack_squat", 3.0, 17.6, 0), I.put(s, "bench_flat", 5.8, 16.6, 0, tint="#26282c")
    I.wall_put(s, "rack_kettlebells", "back", 3.0), I.wall_put(s, "mats_rolled", "back", 5.4)
    for v in (22.4, 23.4, 24.4):
        I.put(s, "mat_exercise", 3.6, v, 90, tint=BLUE)
    I.put(s, "cable_machine", 7.4, 24.2, 270, tint=STEEL)
    H.lamps(s, (2.8, 6.4), (16.6, 20.6, 24.6), 1.0)


def small_fitness(H):
    I = H.I
    r = H["fitness room A"]
    for u in (55.0, 56.4, 57.8, 59.2):
        for v in (12.2, 14.6):
            I.put(r, "mat_exercise", u, v, 0, tint=BLUE)
    I.wall_put(r, "mats_rolled", "back", 59.8), I.wall_put(r, "rack_kettlebells", "back", 57.4), I.wall_put(r, "rack_dumbbells", "back", 54.6)
    I.put(r, "mats_stack", 59.9, 17.0, 0, tint=BLUE)
    s = H["fitness room B"]
    for u in (55.0, 56.6, 58.2, 59.8):
        I.put(s, "rower", u, 3.3, 180)
    for u in (54.4, 55.8, 57.2, 58.6, 60.0):
        I.put(s, "bike_spin", u, 8.8, 0, tint="#d8b23a")
    for t in (r, s):
        H.lamps(t, (54.8, 58.6), (t.rect[1] + 2, t.rect[3] - 2), 1.0)
        H.I.wall_put(t, "tv_wall", "right", (t.rect[1] + t.rect[3]) / 2, y=0.7)


# ---- climbing -------------------------------------------------------------------------------------------

def climbing(H):
    """A wall of cast rock in the half round of the rotunda, nearly two storeys high, a boulder with an arch before it, mats."""
    I, r = H.I, H["rotunda"]
    m, y = H.draw(r), r.y
    v0 = r.rect[1]
    nx, ny, U0, U1, top = 16, 10, C[0] - 6.9, C[0] + 6.9, 9.3

    def deep(i, j):
        t = j / ny
        d = 0.45 + 0.5 * SEED(i, j, 1)
        if 5 <= i <= 8 and t > 0.55:                         # a roof to climb over
            d += 1.05
        if i in (11, 12):
            d += 0.7 * t
        return 0.05 if i in (0, nx) and False else d
    pt = lambda i, j: (U0 + (U1 - U0) * i / nx + (0.22 * (SEED(i, j, 2) - 0.5) if 0 < i < nx else 0), y + top * j / ny, -(v0 + deep(i, j)))
    for i in range(nx):
        for j in range(ny):
            a, b, c, d = pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)
            s = [0.86 + 0.14 * SEED(i, j, k) for k in range(3)]
            dark = "gy_rock_dark" if SEED(i, j, 5) > 0.72 else "gy_rock"
            m._put("gy_rock", (d, c, b)[::1] if False else _to(((a, b, c)), (0, 0, -1)), None)
            m._put(dark, _to((a, c, d), (0, 0, -1)), None)
    for i, s in ((0, -1), (nx, 1)):                          # its two ends
        for j in range(ny):
            a, b = pt(i, j), pt(i, j + 1)
            face(m, "gy_rock_dark", [a, b, (b[0], b[1], -v0), (a[0], a[1], -v0)], (s, 0, 0))
    for i in range(nx):
        a, b = pt(i, ny), pt(i + 1, ny)
        face(m, "gy_rock_dark", [a, b, (b[0], b[1], -v0), (a[0], a[1], -v0)], (0, 1, 0))
    paints = ("gy_hold_red", "gy_hold_green", "gy_hold_blue", "gy_hold_yellow", "gy_hold_pink", "gy_hold_orange", "gy_board")
    for k in range(150):
        i, j = SEED(k, 1) * (nx - 0.3), SEED(k, 2) * (ny - 0.4) + 0.15
        a, b, c, d = pt(int(i), int(j)), pt(int(i) + 1, int(j)), pt(int(i) + 1, int(j) + 1), pt(int(i), int(j) + 1)
        s, t = i % 1, j % 1
        p = [a[n] + (b[n] - a[n]) * s + (c[n] - b[n]) * t if s > t else a[n] + (d[n] - a[n]) * t + (c[n] - d[n]) * s for n in range(3)]
        q = 0.05 + 0.055 * SEED(k, 3)
        hold(m, paints[k % 7], p, q, -1)
    for k in range(8):                                       # ropes from the top
        u = U0 + (U1 - U0) * (k + 0.5) / 8
        for s in (0, 0.12):
            m.rod("gy_line_red" if s else "gy_line_white", (u + s, y + 0.05, -(v0 + 1.45 + 0.9 * (3 <= k * 2 <= 8))), (u + s, y + top - 0.05, -(v0 + 1.2)), 0.014, 4)
    boulder(H, r, m, paints)
    I.solid(r, (U0, v0, U1, v0 + 0.75), 0, 3)
    for k in range(7):                                       # mats before it
        u = U0 + 0.05 + 1.96 * k
        H.block(m, "gy_pad", u, v0 + 0.9, y, u + 1.9, v0 + 2.9, y + 0.12, "-y")
    for u, v, w in ((19.0, 27.8, 1), (32.6, 27.6, 0)):
        H.block(m, "gy_pad_red", u - 1.0, v - 0.7, y, u + 1.0, v + 0.7, y + 0.3, "-y")
        I.solid(r, (u - 1.0, v - 0.7, u + 1.0, v + 0.7), 0, 0.3)
    for u in (16.7, 35.4):
        I.put(r, "bench_wood", u, 25.0, 90 if u < 20 else 270, tint="#b98f5e")
    for a in range(35, 150, 16):
        for q in (9.0, 11.6):
            if r.holds(P(q, a)):
                I.ceil_put(r, "downlight", *P(q, a))
        I.light(r, *P(9.5, a), r.h - 0.6, 1.4)
        I.light(r, *P(10.5, a), 3.4, 0.7)
    for k, u in enumerate((21.0, 26.0, 31.0)):
        I.ceil_put(r, "track_spots", u, 26.2, 0)


def _to(p, out):
    from ._cds_kit import cross, dot, sub
    n = cross(sub(p[1], p[0]), sub(p[2], p[0]))
    return p if dot(n, out) >= 0 else p[::-1]


def hold(m, mat, p, q, s):
    """A grip screwed on: a low pyramid that stands out along model -z (s = -1)."""
    tip = (p[0], p[1] + q * 0.3, p[2] + s * q * 1.1)
    ring = [(p[0] - q, p[1] - q * 0.5, p[2]), (p[0] + q * 0.8, p[1] - q * 0.7, p[2]), (p[0] + q, p[1] + q * 0.6, p[2]), (p[0] - q * 0.5, p[1] + q * 0.9, p[2])]
    for a, b in zip(ring, ring[1:] + ring[:1]):
        e = ((a[0] + b[0]) / 2 - p[0], (a[1] + b[1]) / 2 - p[1], s * q * 0.6)
        m._put(mat, _to((a, b, tip), e))


def boulder(H, r, m, paints):
    """A free block of rock, 3.6 m high, that one can walk through under an arch."""
    c, y, n = (26.6, 27.7), r.y, 16
    prof = [(-2.7, 0), (-3.0, 1.2), (-2.9, 2.5), (-2.1, 3.4), (-0.4, 3.65), (1.4, 3.4), (2.6, 2.7), (2.9, 1.3), (2.5, 0), (1.3, 0), (1.25, 1.35), (0.55, 2.15), (-0.45, 2.2), (-1.15, 1.45), (-1.2, 0)]
    q = lambda k, s: (c[0] + prof[k][0] * (1 + 0.05 * SEED(k, s, 7)), y + prof[k][1], -(c[1] + s * (0.75 + 0.35 * SEED(k, s, 9)) * (0.75 if prof[k][1] > 3 else 1)))
    N = len(prof)
    for k in range(N):
        a, b, d, e = q(k, -1), q((k + 1) % N, -1), q((k + 1) % N, 1), q(k, 1)
        if prof[k][1] == 0 and prof[(k + 1) % N][1] == 0:
            continue
        x, z = prof[(k + 1) % N][0] - prof[k][0], prof[(k + 1) % N][1] - prof[k][1]
        out = (-z, x, 0)                                     # the outline runs clockwise
        m._put("gy_rock", _to((a, b, d), out)), m._put("gy_rock_dark" if k % 3 == 0 else "gy_rock", _to((a, d, e), out))
    fill = ((0, 1, 13, 14), (1, 2, 12, 13), (2, 3, 4, 12), (4, 5, 11, 12), (5, 6, 10, 11), (6, 7, 9, 10), (7, 8, 9))
    for s in (-1, 1):
        for f in fill:
            p = [q(k, s) for k in f]
            for i in range(1, len(p) - 1):
                m._put("gy_rock" if (f[0] + i) % 3 else "gy_rock_dark", _to((p[0], p[i], p[i + 1]), (0, 0, -s)))
    for k in range(46):
        s = 1 if k % 2 else -1
        f = fill[int(SEED(k, 4) * 7) % 7]
        p = [q(i, s) for i in f][:3]
        a, b = sorted((SEED(k, 5), SEED(k, 6)))
        t = [p[0][i] * a + p[1][i] * (b - a) + p[2][i] * (1 - b) for i in range(3)]
        hold(m, paints[k % 7], t, 0.07 + 0.04 * SEED(k, 8), -s)
    for a, b in ((-2.9, -1.1), (1.2, 2.8)):
        H.I.solid(r, (c[0] + a, c[1] - 0.9, c[0] + b, c[1] + 0.9), 0, 3.4)
    H.I.solid(r, (c[0] - 1.1, c[1] - 0.8, c[0] + 1.2, c[1] + 0.8), 2.2, 3.6)


# ---- small courts, studios ------------------------------------------------------------------------------

def small_courts(H):
    I = H.I
    for n in (1, 2):                                         # squash: the front wall is the east or the west one
        r = H[f"squash court {n}"]
        m, y, (u0, v0, u1, v1) = r.mesh, r.y, r.rect
        front = "left" if n == 1 else "right"
        for h in (0.48, 1.83, 4.57):
            with I.on_wall(r, front, (v0 + v1) / 2) as f:
                f.box("gy_line_red", -(v1 - v0) / 2, h - 0.025, 0.002, (v1 - v0) / 2, h + 0.025, 0.006, "-z")
        x = u0 + 5.45 if n == 1 else u1 - 5.45
        end = u1 if n == 1 else u0
        H.band(m, "gy_line_red", (x, v0), (x, v1), 0.05, y + 0.012)
        H.band(m, "gy_line_red", (x, (v0 + v1) / 2), (end, (v0 + v1) / 2), 0.05, y + 0.014)
        for v in (v0 + 1.6, v1 - 1.6):
            H.band(m, "gy_line_red", (x, v), (x + (1.6 if n == 1 else -1.6), v), 0.05, y + 0.012)
        lights(H, r)
    for n in range(3, 7):                                    # racquetball: the front wall is the far one
        r = H[f"racquetball court {n}"]
        m, y, (u0, v0, u1, v1) = r.mesh, r.y, r.rect
        for v in (v0 + 4.57, v0 + 6.1, v0 + 7.6):
            H.band(m, "gy_line_red", (u0, v), (u1, v), 0.05, y + 0.012)
        lights(H, r)
    ball(H, "squash court 1", 56, 43.05, "#26282d"), ball(H, "squash court 2", 63, 43.05, "#26282d")
    for n, u in ((6, 52.7), (4, 65.1), (3, 71.3)):
        ball(H, f"racquetball court {n}", u, 52.4, "#2f6fb0")
    r = H["break lounge"]
    for u, v, q in ((70.4, 39.2, 180), (73.2, 39.2, 180), (71.8, 42.4, 0)):
        I.put(r, "sofa_modern" if v > 41 else "chair_lounge", u, v, q, tint="#3f5f7f" if v > 41 else "#a8322c")
    I.wall_put(r, "vending_drinks", "right", 41.4), I.wall_put(r, "clock_wall", "front", 72.0)
    H.lamps(r, (71.0, 73.0), (39.8, 42.6), 0.8)


def lights(H, r):
    u0, v0, u1, v1 = r.rect
    for u in (u0 + (u1 - u0) * 0.3, u0 + (u1 - u0) * 0.7):
        for v in (v0 + (v1 - v0) * 0.3, v0 + (v1 - v0) * 0.7):
            H.I.ceil_put(r, "troffer", u, v)
            H.I.light(r, u, v, r.h - 0.5, 1.3)


def mirror(H, name, wall, a, b, y0=0.1, y1=2.2):
    r = H[name]
    with H.I.on_wall(r, wall, (a + b) / 2) as f:
        w = abs(b - a)
        f.box("mirror", -w / 2, y0, 0.002, w / 2, y1, 0.02, "-z")
        n = max(1, round(w / 1.8))
        for k in range(1, n):
            f.box("gy_ink", -w / 2 + w * k / n - 0.004, y0, 0.02, -w / 2 + w * k / n + 0.004, y1, 0.022, "-z")


def studios(H):
    I = H.I
    for n, wall, a, b in (("studio 1", "left", 23.2, 33.4), ("studio 2", "right", 23.2, 33.4), ("studio 5", "right", 10.0, 25.4), ("studio 7", "right", 38.6, 48.2), ("cycling studio", "right", 27.2, 33.4), ("apparatus studio", "right", 38.2, 41.0), ("studio 8", "front", 1.4, 9.8)):
        mirror(H, n, wall, a, b)
    for n, u in (("studio 3", 25.94), ("studio 4", 26.1)):
        mirror(H, n, "right" if n == "studio 3" else "left", 6.0, 21.5)
        r = H[n]
        s = -1 if n == "studio 3" else 1
        for a, b in ((3.0, 8.5), (3.0, 11.0), (3.0, 13.5), (5.4, 9.7), (5.4, 12.2), (5.4, 14.7)):
            I.put(r, "mat_exercise", u + s * a, b, 90, tint="#6a4f8c" if n == "studio 3" else BLUE)
        H.along(r, "back", "barre", 2.4, *((17.0, 25.5) if s < 0 else (26.6, 35.0)), most=3)
        H.column(r, u + s * 8.2, 16.0, 0.4)
        q = (u + s * 2.2, 21.6)
        I.put(r, "mats_stack", *q, 0, tint=RED)
        for v in (8.0, 12.0, 16.0, 20.0):
            for t in (2.6, 6.2, 9.6):
                if r.holds((u + s * t, v)) and I._wall_gap(r, (u + s * t, v)) > 0.5:
                    I.ceil_put(r, "downlight", u + s * t, v), I.light(r, u + s * t, v, r.h - 0.4, 0.9)
    for n, tint in (("studio 1", RED), ("studio 2", BLUE)):  # rooms with matted floors
        r = H[n]
        u0, v0, u1, v1 = r.rect
        H.paint(r.mesh, "gy_pad_red" if n == "studio 1" else "gy_navy", rect_ring((u0 + 0.5, v0 + 0.6, u1 - 0.5, v1 - 2.6)), r.y + 0.012)
        for k in range(1, 5):
            v = v0 + 0.6 + (v1 - v0 - 3.2) * k / 5
            H.band(r.mesh, "gy_ink", (u0 + 0.5, v), (u1 - 0.5, v), 0.02, r.y + 0.016)
        I.put(r, "mats_stack", u0 + 0.9, v1 - 0.9, 0, tint=tint)
        H.lamps(r, (u0 + 1.3, u1 - 1.3), (24.5, 28, 31.5), 0.9, "troffer")
    r = H["studio 1"]
    low = r.h - 2.6                                          # the bags are 2 m long and end 0.6 m over the floor: under a high ceiling on a longer chain
    for u in (1.7, 4.1):
        I.ceil_put(r, "bag_punch", u, 24.6, drop=low)
        I.item(r, (u - 0.012, 24.588, 2.6, u + 0.012, 24.612, r.h), "steel_dark", solid=False)
    r = H["studio 5"]
    for u in (44.0, 46.2, 48.4):
        for v in (11.0, 14.0, 21.5, 24.4):
            I.put(r, "mat_exercise", u, v, 90, tint="#4f8c7a")
    H.along(r, "front", "barre", 2.4, 42, 51.5), I.wall_put(r, "mats_rolled", "back", 43.0), I.wall_put(r, "balls_cart", "back", 47.0) if False else None
    H.lamps(r, (43.5, 46.8, 50.2), (11, 14.8, 18.6, 22.4), 0.9, "troffer")
    r = H["cycling studio"]
    for i in range(4):
        for k in range(5):
            I.put(r, "bike_spin", 43.7 + 1.35 * i, 27.5 + 1.05 * k + 0.2 * (i % 2), 270, tint="#d8b23a")
    I.put(r, "bike_spin", 49.8, 30.3, 90, tint="#a8322c")
    H.lamps(r, (43.4, 46.2, 49.0), (28.4, 32.0), 0.8)
    r = H["studio 7"]
    for u in (59.4, 61.4, 63.4):
        for v in (41.4, 43.8, 46.2):
            I.put(r, "mat_exercise", u, v, 0, tint="#6a4f8c")
    H.along(r, "left", "barre", 2.4, 39.5, 48.5, most=3), I.wall_put(r, "mats_rolled", "back", 58.4)
    H.lamps(r, (59.4, 62.2, 65.0), (40, 43.2, 46.6), 0.9, "troffer")
    r = H["studio 8"]
    for u in (2.6, 5.0, 7.4):
        for v in (17.4, 19.8):
            I.put(r, "mat_exercise", u, v, 0, tint=BLUE)
    I.wall_put(r, "mats_rolled", "back", 3.0), I.wall_put(r, "cubbies", "back", 6.0)
    H.lamps(r, (2.4, 5.2, 8.0), (16.4, 20.0), 0.9)
    r = H["apparatus studio"]                                # spring benches for slow exercise
    for u in (93.4, 95.6, 97.8):
        with I.frame(r, u, 39.7, 90) as f:
            for x in (-1.15, 1.05):
                for z in (-0.33, 0.27):
                    f.box("maple", x, 0, z, x + 0.1, 0.3, z + 0.06)
            f.box("maple", -1.2, 0.3, -0.35, 1.2, 0.38, -0.29), f.box("maple", -1.2, 0.3, 0.29, 1.2, 0.38, 0.35)
            f.box("gy_board", -0.45, 0.38, -0.28, 0.5, 0.48, 0.28), f.box("chrome", 1.1, 0.3, -0.35, 1.16, 0.8, 0.35)
        I.solid(r, (u - 0.36, 38.5, u + 0.36, 40.9), 0, 0.5)
    H.lamps(r, (92.6, 95.6, 98.6), (39.6,), 0.9)


def theatre(H):
    """A black floor between eleven rows of seats that fold away into the west wall and a stage picture with red velvet to the east."""
    I, r = H.I, H["dance theatre"]
    u0, v0, u1, v1 = r.rect
    m, y = H.draw(r), r.y
    n, deep, rise, a0, b0, b1 = 11, 0.82, 0.27, u0 + 9.35, 43.5, v1 - 0.12
    for k in range(n):
        a, b, h = a0 - deep * (k + 1), a0 - deep * k, rise * (k + 1)
        I.platform(r, (a if k < n - 1 else u0 + 0.02, b0, b, b1), y + h, "gy_board", "gy_board")
    lanes = (b0 + 0.6, b1 - 0.6)
    for k in range(n):
        h = y + rise * (k + 1)
        x = a0 - deep * k - 0.5
        v = lanes[0] + 0.65
        while v + 0.5 < lanes[1] - 0.55:
            H.block(m, "gy_cloth", x - 0.2, v, h + 0.38, x + 0.22, v + 0.47, h + 0.46)
            H.block(m, "gy_board", x - 0.28, v, h + 0.42, x - 0.2, v + 0.47, h + 0.86)
            v += 0.54
        I.solids.append((rect_ring((x - 0.28, lanes[0] + 0.6, x + 0.2, lanes[1] - 0.55)), h, h + 0.5, "solid"))
        for v in lanes:
            H.block(m, "gy_line_white", a0 - deep * k - 0.05, v - 0.45, h, a0 - deep * k, v + 0.45, h + 0.004, "-y")
    # the stage picture: an opening 9.7 m wide, cloths at its sides, a pale cloth behind, two windows high above it
    fr, back, mid = u1 - 9.6, u1 - 0.55, (v0 + v1) / 2
    top = y + r.h
    for a, b in ((v0 + 0.02, v0 + 1.35), (v1 - 1.35, v1 - 0.02)):
        folds(m, "gy_velvet", fr, a, b, y + 0.02, y + 6.4)
    folds(m, "gy_velvet", fr, v0 + 0.02, v1 - 0.02, y + 5.3, y + 6.9)
    H.block(m, "gy_cloth", fr + 0.05, v0 + 0.02, y + 6.8, fr + 0.12, v1 - 0.02, top - 0.01)
    for k in range(1, 4):                                    # legs of black cloth, one behind the other
        for a, b in ((v0 + 0.02, v0 + 1.5), (v1 - 1.5, v1 - 0.02)):
            folds(m, "gy_cloth", fr + 2.1 * k, a, b, y + 0.02, y + 6.4)
        folds(m, "gy_cloth", fr + 2.1 * k, v0 + 0.02, v1 - 0.02, y + 5.8, y + 6.8)
    H.block(m, "gy_white", back - 0.02, v0 + 1.2, y + 0.02, back, v1 - 1.2, y + 6.0)
    I._fence((back, v0 + 0.1), (back, v1 - 0.1), y, y + 2.2)
    for u in (fr - 2.4, fr - 5.6, fr + 1.0, fr + 3.2):       # pipes with lamps
        m.rod("gy_ink", (u, top - 1.0, -(v0 + 0.3)), (u, top - 1.0, -(v1 - 0.3)), 0.03, 6)
        for v in (44.0, 47.8, 51.6):
            I.ceil_put(r, "track_spots", u, v, 90, drop=0.95)
    for u in (93.6, 98.0, 102.6):
        for v in (44.6, 47.8, 51.0):
            I.ceil_put(r, "downlight", u, v)
            I.light(r, u, v, r.h - 0.6, 3.0)
    for u in (fr + 1.4, fr + 4.6, fr + 7.4):
        for v in (45.0, 50.6):
            I.light(r, u, v, 5.6, 3.4)
    p = H["theatre passage"]
    H.words(p, "front", 100.0, 2.6, "DANCE THEATER", 0.28, 5.0)
    for u in (93.0, 95.0, 97.0):
        I.put(p, "bench_wood", u, 59.3, 0, tint="#b98f5e")
    I.wall_put(p, "noticeboard", "front", 102.8), I.wall_put(p, "fountain", "front", 112.5)
    H.lamps(p, range(93, 115, 4), (56.0,), 0.9), H.lamps(p, (88.2,), (40, 44, 48, 52, 57), 0.9)


def folds(m, mat, u, a, b, y0, y1):
    n = max(2, round((b - a) / 0.22))
    for i in range(n):
        p, q, s = a + (b - a) * i / n, a + (b - a) * (i + 1) / n, 0.05 if i % 2 else -0.05
        m.sheet(mat, (u + s, y0, -p), (u - s, y0, -q), (u - s, y1, -q), (u + s, y1, -p))
