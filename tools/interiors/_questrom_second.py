"""The second floor of questrom.py: galleries, classrooms with their curved rows, team rooms, coffee shop, lounge, library.
Sources and what is estimated: refs/survey/questrom-inside.md."""
import math

from ._cds_kit import face
from ._mesh import Mesh
from ._questrom_rooms import NORTH, SOUTH, TEAM, W as WEST
from .questrom import H2, ROOM, UP, Z

NET, BLACK, SEA = "#5c6064", "#26282b", "#3f6b72"
CLOTH = ("#6b7f8c", "#8c5a4a", "#5d6f58")


class Frame:
    """A room seen from its board: a to the right of who looks into the rows (metres from the middle), d away from the board."""

    def __init__(self, o, f):
        self.o, self.f, self.s = o, f, (f[1], -f[0])

    def __call__(self, a, d):
        return (self.o[0] + self.s[0] * a + self.f[0] * d, self.o[1] + self.s[1] * a + self.f[1] * d)

    def rot(self, a, d):
        """put()'s turn for something whose front looks along (a, d)."""
        g = (self.s[0] * a + self.f[0] * d, self.s[1] * a + self.f[1] * d)
        return math.degrees(math.atan2(g[0], -g[1]))


def ceiling(H, r, parts, along_u):
    """The deep ceiling: two or three bays of white tiles in a lower rim, light round their edges."""
    I, m = H.I, Mesh()
    u0, v0, u1, v1 = r.rect
    top, low, rim, beam = r.y + r.h - 0.003, r.y + r.h - 0.24, 0.75, 0.7
    a0, a1, b0, b1 = (u0, u1, v0, v1) if along_u else (v0, v1, u0, u1)
    R = lambda p, q, s, t: (p, s, q, t) if along_u else (s, p, t, q)                 # (from, to) along and across -> u0, v0, u1, v1
    down = lambda x, mat, y: face(m, mat, [Z((x[0], x[1]), y), Z((x[2], x[1]), y), Z((x[2], x[3]), y), Z((x[0], x[3]), y)], (0, -1, 0))
    w = (a1 - a0 - 2 * rim - beam * (parts - 1)) / parts
    down(R(a0, a1, b0, b0 + rim), "qu_white", low), down(R(a0, a1, b1 - rim, b1), "qu_white", low)
    at = a0
    for k in range(parts + 1):
        z = rim if k in (0, parts) else beam
        down(R(at, at + z, b0 + rim, b1 - rim), "qu_white", low)
        at += z
        if k == parts:
            break
        bay = R(at, at + w, b0 + rim, b1 - rim)
        down(bay, "qu_tiles", top)
        c = [(bay[0], bay[1]), (bay[2], bay[1]), (bay[2], bay[3]), (bay[0], bay[3])]
        for i in range(4):
            p, q = c[i], c[(i + 1) % 4]
            n = (-(q[1] - p[1]), 0, -(q[0] - p[0]))
            face(m, "qu_white", [Z(p, low), Z(q, low), Z(q, low + 0.10), Z(p, low + 0.10)], n), face(m, "qu_glow", [Z(p, low + 0.10), Z(q, low + 0.10), Z(q, top), Z(p, top)], n)
        n = max(1, round(w / 3.2))
        for i in range(n):
            for s in ((0.28, 0.72) if b1 - b0 > 6 else (0.5,)):
                x = R(at + w * (i + 0.5) / n, 0, b0 + (b1 - b0) * s, 0)
                u, v = (at + w * (i + 0.5) / n, b0 + (b1 - b0) * s)
                u, v = (u, v) if along_u else (v, u)
                I.light(r, u, v, r.h - 0.5, 1.25)
        at += w
    I.stair_runs.append((m, (r,)))


def board_wall(H, r, wall, at, w, lectern, seed, screen=0.0):
    """Sliding boards of dark blue-green slate over a row of cupboards, a screen before them, the desk of the one who teaches."""
    I, rng = H.I, H.b.rng(seed)
    with I.on_wall(r, wall, at) as f:
        x0, x1 = -w / 2, w / 2
        f.box("qu_wood", x0, 0.0, 0, x1, 0.80, 0.16, "-z"), f.box("qu_wood", x0 - 0.02, 0.80, 0, x1 + 0.02, 0.84, 0.20, "-z")
        n = round(w / 0.72)
        for k in range(n):
            f.quad("qu_front", (x0 + w * k / n + 0.03, 0.08, 0.169), (x0 + w * (k + 1) / n - 0.03, 0.08, 0.169), (x0 + w * (k + 1) / n - 0.03, 0.76, 0.169), (x0 + w * k / n + 0.03, 0.76, 0.169))
        c = 3 if w > 5 else 2
        f.box("qu_slate", x0, 0.88, 0, x1, 2.62, 0.05, "-z")
        for k in range(c):
            a, b = x0 + w * k / c + 0.05, x0 + w * (k + 1) / c - 0.05
            for j, (y0, y1, z) in enumerate(((0.94, 1.76, 0.085), (1.72, 2.56, 0.065))):
                f.box("qu_slate", a, y0, 0.05, b, y1, z, "-z-y")
                f.quad("qu_slate_dust" if (k + j) % 2 else "qu_slate", (a + 0.06, y0 + 0.06, z + 0.008), (b - 0.06, y0 + 0.06, z + 0.008), (b - 0.06, y1 - 0.05, z + 0.008), (a + 0.06, y1 - 0.05, z + 0.008))
                f.box("qu_frame", a, y0 - 0.02, z, b, y0, z + 0.03, "-z")
        for k in range(rng.randrange(3, 6)):                # something is still written there
            y, a = 1.62 - 0.12 * k, x0 + 0.2
            f.quad("qu_ink_white", (a, y, 0.102), (a + rng.uniform(0.5, w / c - 0.5), y, 0.102), (a + 0.3, y + 0.018, 0.102), (a, y + 0.018, 0.102))
        f.box("qu_white", screen - 1.18, 2.70, 0.06, screen + 1.18, 2.80, 0.20, "-z")       # the screen, let down half
        f.sheet("qu_black", (screen - 1.1, 1.12, 0.150), (screen + 1.1, 1.12, 0.150), (screen + 1.1, 2.70, 0.150), (screen - 1.1, 2.70, 0.150))
        f.quad("qu_screen", (screen - 1.06, 1.16, 0.159), (screen + 1.06, 1.16, 0.159), (screen + 1.06, 2.40, 0.159), (screen - 1.06, 2.40, 0.159))
        words = ("SUPPLY & DEMAND", "CASH FLOW", "WEEK 9", "TEAM PROJECT", "MARKET ENTRY", "PRICING")[rng.randrange(6)]
        I._letters(f, words, screen, 2.18, 0.159, 1.7, 0.12, 0.009, mat="qu_ink")
        if rng.random() < 0.6:
            pts = [(screen - 0.8 + 0.32 * i, 1.35 + 0.1 * i + rng.uniform(-0.05, 0.16)) for i in range(6)]
            for a, b in zip(pts, pts[1:]):
                f.quad("qu_red", (a[0], a[1], 0.168), (b[0], b[1], 0.168), (b[0], b[1] + 0.025, 0.168), (a[0], a[1] + 0.025, 0.168))
        else:
            for i in range(4):
                h = rng.uniform(0.25, 0.75)
                f.quad(("#3a6a9a", "#c8782c", "#3f8a5a", "#8a3a4a")[i], (screen - 0.75 + 0.4 * i, 1.28, 0.168), (screen - 0.47 + 0.4 * i, 1.28, 0.168), (screen - 0.47 + 0.4 * i, 1.28 + h, 0.168), (screen - 0.75 + 0.4 * i, 1.28 + h, 0.168))
        for s in (-1, 1):                                    # loudspeakers beside it
            f.box("qu_black", s * (w / 2 + 0.24) - 0.09, 2.15, 0, s * (w / 2 + 0.24) + 0.09, 2.52, 0.16, "-z")
    u, v, rot = lectern
    I.put(r, "qu_lectern", u, v, rot)


def lecture(H, n, frame, W, D, rows, rise=0.30, chair="qu_chair_net", tint=NET, tint2=None, gang=0.95, r0=3.6, pitch=1.30, spacing=0.60, look=("qu_wood", "qu_top", "qu_front")):
    """Curved rows of fixed desks on steps: rows = seats in each. The first row stands on the floor. A gangway in the middle."""
    I, P, (edge, top, front) = H.I, frame, look
    r, rng = H.r[f"classroom {n}"], H.b.rng(f"classroom {n}")
    c = r0 - 2.75                                            # the middle of the circles lies this far behind the board's wall
    carpet = r.o["floor"]
    at = lambda R, t: P(R * math.sin(t), -c + R * math.cos(t))
    m, last = Mesh(), 0.0
    for k, seats in enumerate(rows):
        R, half = r0 + pitch * k, (seats + 1) // 2
        t0, t1 = gang / 2 / R, (gang / 2 + half * spacing + 0.06) / R
        y = rise * k
        if k:                                                # the step this row stands on, with the lower half steps at its sides and in the gangway
            q = R - 0.44
            side = max(last + 0.36, min(-c + q * math.cos(t1) - 0.12, D - 1.4))
            last = side
            if (side + c) / q < 1:
                a = min(math.acos((side + c) / q), math.asin(min(1, W / q)))
            N = max(4, round(2 * a * q / 1.1))
            arc = [(q * math.sin(-a + 2 * a * i / N), -c + q * math.cos(-a + 2 * a * i / N)) for i in range(N + 1)]
            ring = [(-W, side)] + ([(arc[0][0], side)] if arc[0][0] > -W + 0.05 else []) + arc[1:-1] + ([(arc[-1][0], side)] if arc[-1][0] < W - 0.05 else []) + [(W, side), (W, D), (-W, D)]
            I.platform(r, [P(*p) for p in ring], r.y + y, carpet, "qu_grey")
            for a0, a1 in ((-W, arc[0][0] + 0.02), (arc[-1][0] - 0.02, W)):
                if a1 - a0 > 0.45:
                    I.platform(r, [P(*p) for p in ((a0, side - 0.32), (a1, side - 0.32), (a1, side), (a0, side))], r.y + y - rise / 2, carpet, "qu_grey", base=r.y + y - rise)
            I.platform(r, [P(*p) for p in ((-0.42, -c + q - 0.32), (0.42, -c + q - 0.32), (0.42, -c + q + 0.02), (-0.42, -c + q + 0.02))], r.y + y - rise / 2, carpet, "qu_grey", base=r.y + y - rise)
        Y = r.y + y
        for s in (-1, 1):
            N = max(2, round((t1 - t0) * R / 1.15))
            f, b, w = R - 0.27, R + 0.23, 0.055
            for i in range(N):
                a, e = [s * (t0 + (t1 - t0) * j / N) for j in (i, i + 1)]
                mid = (a + e) / 2
                up, fr = (0, 1, 0), P.f
                g = (P(math.sin(mid), math.cos(mid))[0] - P(0, 0)[0], P(math.sin(mid), math.cos(mid))[1] - P(0, 0)[1])      # outwards from the middle
                into, out = (-g[0], 0, g[1]), (g[0], 0, -g[1])
                X = lambda rad, t, h: Z(at(rad, t), Y + h)
                face(m, edge, [X(f, a, 0.735), X(f, e, 0.735), X(f + w, e, 0.735), X(f + w, a, 0.735)], up), face(m, top, [X(f + w, a, 0.735), X(f + w, e, 0.735), X(b - w, e, 0.735), X(b - w, a, 0.735)], up)
                face(m, edge, [X(b - w, a, 0.735), X(b - w, e, 0.735), X(b, e, 0.735), X(b, a, 0.735)], up)
                face(m, edge, [X(f, a, 0), X(f, e, 0), X(f, e, 0.735), X(f, a, 0.735)], into), face(m, edge, [X(b, a, 0.67), X(b, e, 0.67), X(b, e, 0.735), X(b, a, 0.735)], out)
                k0, k1 = a + (e - a) * 0.03, a + (e - a) * 0.97
                face(m, front, [X(f - 0.006, k0, 0.07), X(f - 0.006, k1, 0.07), X(f - 0.006, k1, 0.64), X(f - 0.006, k0, 0.64)], into)
                face(m, edge, [X(f + 0.03, a, 0), X(f + 0.03, e, 0), X(f + 0.03, e, 0.70), X(f + 0.03, a, 0.70)], out)
                I.solid(r, [at(f, a), at(f, e), at(b, e), at(b, a)], y, y + 0.735)
            for t in (s * t0, s * t1):                       # the boards at the ends
                d = (P(math.cos(t), -math.sin(t))[0] - P(0, 0)[0], P(math.cos(t), -math.sin(t))[1] - P(0, 0)[1])
                for o in (1, -1):
                    p = [at(f, t), at(b, t)]
                    p = [(x[0] + d[0] * 0.02 * o, x[1] + d[1] * 0.02 * o) for x in p]
                    face(m, edge, [Z(p[0], Y), Z(p[1], Y), Z(p[1], Y + 0.735), Z(p[0], Y + 0.735)], (d[0] * o, 0, -d[1] * o))
            for i in range(half):
                if seats % 2 and s > 0 and i == half - 1:            # an odd row: the last place stays without a chair
                    continue
                t = s * (t0 + (0.03 + spacing * (i + 0.5)) / R)
                p = at(R + 0.47, t)
                rot = P.rot(-math.sin(t), -math.cos(t))
                I.put(r, chair, *p, rot + rng.uniform(-6, 6), y=y, tint=tint, **({"tint2": tint2} if tint2 else {}))
                if rng.random() < 0.12:
                    q = at(R + 0.02, t)
                    I.put(r, rng.choice(("laptop", "papers", "laptop")), *q, rot + 180, y=y + 0.736, loose=True)
        if k == 1:                                           # cream rails with a wooden hand rail, from the first step's desks to the front
            for s in (-1, 1):
                a, b = at(R - 0.40, s * (t1 + 0.06)), at(R + 0.30, s * (t1 + 0.06))
                H.pipe_rail(m, a, b, Y, Y, 0.92, 4, True)
    I.stair_runs.append((m, (r,)))


def tiered(H, n, rows, side=1, bw=5.0, chair="qu_chair_net", tint=NET, tint2=None, off=0.0, clock=0.38, board=board_wall, **o):
    """A classroom with curved rows on steps between two walls along u; side 1: its board on the avenue's side, -1: on the river's."""
    I, r = H.I, H.r[f"classroom {n}"]
    u0, v0, u1, v1 = r.rect
    um, W = (u0 + u1) / 2, (u1 - u0) / 2
    P = Frame((um, v0 if side > 0 else v1), (0, side))
    lecture(H, n, P, W, v1 - v0, rows, chair=chair, tint=tint, tint2=tint2, **o)
    board(H, r, "front" if side > 0 else "back", um + off, bw, (*P(-1.5, 1.35), P.rot(0.25, 1)), n)
    I.put(r, "qu_folding", *P(0.55, 1.45), 0)
    ceiling(H, r, 3 if W > 5 or side < 0 else 2, side > 0)
    I.wall_put(r, "qu_clock", "back" if side > 0 else "left", u0 + (u1 - u0) * clock if side > 0 else v0 + 2.9, y=0.25), I.ceil_put(r, "qu_projector", *P(0, 4.6), P.rot(0, -1), drop=0.0)
    I.ceil_put(r, "exit_ceiling", *P(-W + 0.9 if not off else -3.5, 0.5), 0, drop=0.24)


def inner(H, n):
    """The room in the middle of the house lies along the passage, its board on the passage's side."""
    I, r, P = H.I, H.r[f"classroom {n}"], Frame((32.42, 22.1), (-1, 0))
    lecture(H, n, P, 6.45, 8.12, (10, 14, 16, 15))
    board_wall(H, r, "right", 22.1, 7.2, (*P(-1.5, 1.35), P.rot(0.25, 1)), n), I.put(r, "qu_folding", *P(0.55, 1.45), 90)
    ceiling(H, r, 3, False), I.wall_put(r, "qu_clock", "left", 24.6, y=0.25), I.ceil_put(r, "qu_projector", *P(0, 4.6), P.rot(0, -1))


def teaching(H):
    I, R = H.I, H.r
    for n, rows, bw in (("220", (10, 10, 10, 10), 5.0), ("222", (10, 16, 18, 16), 7.2), ("224", (10, 16, 18, 16), 7.2), ("228", (10, 10, 10, 10), 5.0)):
        tiered(H, n, rows, bw=bw)
    tiered(H, "240", (10, 10, 10, 9), chair="qu_chair_four", tint=SEA, tint2="#d8d2c0", off=0.35)
    inner(H, "211")
    # 208, the big one over the avenue: six rows, 96 seats
    r = R["classroom 208"]
    u0, v0, u1, v1 = SOUTH["208"]
    P = Frame(((u0 + u1) / 2, v1), (0, -1))
    lecture(H, "208", P, (u1 - u0) / 2, v1 - v0, (10, 14, 18, 18, 18, 18), rise=0.20, r0=4.0, pitch=1.42)
    board_wall(H, r, "back", (u0 + u1) / 2, 7.8, (*P(-1.6, 1.35), P.rot(0.25, 1)), "208"), I.put(r, "qu_folding", *P(0.6, 1.45), 0)
    ceiling(H, r, 3, False), I.wall_put(r, "qu_clock", "left", 3.2, y=0.3), I.ceil_put(r, "qu_projector", *P(0, 5.0), P.rot(0, -1))
    # the two flat rooms: white tables, black chairs in threes
    for n in ("212", "210"):
        r, rng = R[f"classroom {n}"], H.b.rng(f"classroom {n}")
        u0, v0, u1, v1 = SOUTH[n]
        P, W = Frame(((u0 + u1) / 2, v1), (0, -1)), (u1 - u0) / 2
        for j in range(4):
            for i in range(3):
                a, d = (i - 1) * 2.35, 3.0 + 1.62 * j
                I.put(r, "qu_folding", *P(a, d), 0)
                for k in range(3):
                    t = a - 0.60 + 0.60 * k
                    I.put(r, "qu_chair_four", *P(t, d + 0.60), P.rot(0, -1) + rng.uniform(-10, 10), tint=BLACK, tint2=BLACK)
                    if rng.random() < 0.10:
                        I.put(r, "laptop", *P(t, d + 0.05), P.rot(0, 1), y=0.74, loose=True)
        board_wall(H, r, "back", (u0 + u1) / 2, 4.7, (*P(-1.6, 1.3), P.rot(0.25, 1)), n)
        ceiling(H, r, 2, False), I.wall_put(r, "qu_clock", "left", 6.0, y=0.25), I.ceil_put(r, "qu_projector", *P(0, 4.2), P.rot(0, -1))


def meeting(H, n, table, chairs, wall, at):
    """A team room: a table, net chairs, a white board, a screen."""
    I = H.I
    r, rng = H.r[f"team room {n}"], H.b.rng(f"team {n}")
    u0, v0, u1, v1 = r.rect
    u, v, rot = table
    I.put(r, "qu_folding", u, v, rot)
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    for x, z, t in chairs:
        I.put(r, "qu_chair_net", u + x * c + z * s, v + x * s - z * c, rot + t + rng.uniform(-14, 14), tint=NET)
        if rng.random() < 0.3:
            I.put(r, rng.choice(("laptop", "papers")), u + x * 0.9 * c + z * 0.25 * s, v + x * 0.9 * s - z * 0.25 * c, rot + t + 180, y=0.74, loose=True)
    I.wall_put(r, "qu_board", wall, at)
    for k in (0.3, 0.7):
        I.ceil_put(r, "qu_panel_lamp", *((u0 + (u1 - u0) * k, (v0 + v1) / 2) if u1 - u0 > v1 - v0 else ((u0 + u1) / 2, v0 + (v1 - v0) * k)), 0 if u1 - u0 > v1 - v0 else 90)


FOUR = [(-0.45, 0.58, 180), (0.45, 0.58, 180), (-0.45, -0.58, 0), (0.45, -0.58, 0)]


def team_rooms(H):
    I, R = H.I, H.r
    for n in ("223", "225"):
        meeting(H, n, (TEAM[n][0] + 1.5, 26.5, 90), FOUR, "right" if n == "223" else "left", 26.6)
    for n in ("209", "207"):
        meeting(H, n, (TEAM[n][0] + 1.5, 17.6, 90), FOUR, "right" if n == "209" else "left", 17.4)
    meeting(H, "230 A", (80.9, 35.9, 90), FOUR, "back", 81.3), meeting(H, "230 B", (81.6, 38.9, 0), FOUR, "left", 38.6), meeting(H, "230 C", (87.2, 38.9, 0), FOUR, "right", 38.7)
    meeting(H, "230 D", (87.9, 35.7, 90), FOUR, "right", 35.65), meeting(H, "230 E", (87.9, 32.6, 90), FOUR, "right", 32.6)
    meeting(H, "214 A", (16.2, 29.75, 0), FOUR, "front", 16.0), meeting(H, "214 B", (16.5, 39.1, 0), FOUR, "left", 39.0), meeting(H, "214 C", (16.4, 7.75, 0), FOUR, "left", 7.8)
    r = R["team rooms 230"]
    H.lamps(r, (84.6,), (32.2, 34.0, 36.0), 0.7), I.wall_put(r, "poster", "left", 33.0, tint="#7a2c34"), H.words(R["north gallery"], "back", 84.6, 2.63, "TEAM ROOMS A - E", 0.12, 2.4, "qu_ink")
    r = R["room 205"]
    for v, rot in ((20.4, 0), (22.9, 180)):
        I.put(r, "qu_sofa", 47.2, v - (0.9 if rot == 180 else 0) + (0.9 if rot == 180 else 0), 180 - rot, tint=CLOTH[0 if rot else 2])
    I.put(r, "table_coffee", 47.2, 21.65, 0, tint="#7a3222"), I.put(r, "plant_floor", 46.25, 24.4, tint="#e6e4de"), I.wall_put(r, "bookcase_low", "back", 48.4, tint="#74301f"), I.wall_put(r, "picture_abstract", "left", 21.7, y=0.1)
    for u, v, t in ((50.3, 20.2, 300), (50.9, 21.4, 250)):
        I.put(r, "qu_armchair", u, v, t, tint="#c98f34")
    H.lamps(r, (47.3, 50.4), (20.6, 23.4), 0.9)
    for n, (u, v), wall in (("office 206", (58.0, 10.9), "left"), ("office 206 A", (58.0, 2.6), "left")):
        r = R[n]
        I.put(r, "desk_office", u, v, 0, tint="#8a4430"), I.put(r, "qu_chair_net", u, v + 0.75, 0, tint=NET), I.put(r, "monitor", u + 0.2, v + 0.05, 180, y=0.74, loose=True), I.put(r, "papers", u - 0.4, v, 20, y=0.74, loose=True)
        for s in (-0.5, 0.5):
            I.put(r, "qu_chair_four", u + s, v - 0.95, 180, tint=CLOTH[1], tint2="#8a8c8e")
        I.wall_put(r, "bookcase_low", "right", v, tint="#74301f"), I.wall_put(r, "picture_abstract", wall, v, y=0.1), I.ceil_put(r, "qu_panel_lamp", 58.7, v - 1.6), I.ceil_put(r, "qu_panel_lamp", 58.7, v + 0.9), I.light(r, 58.7, v - 0.3, 2.3, 0.8)


def halls(H):
    """Corridors and galleries: boards with coloured sheets, the long bench, words over the doors, lamps."""
    I, R = H.I, H.r
    n, s, ng, sg, p, l2, e2 = (R[k] for k in ("north corridor 2", "south corridor 2", "north gallery", "south gallery", "passage", "west lift hall 2", "east lift hall 2"))
    rng = H.b.rng("halls 2")
    bench = Mesh()                                           # the wooden bench built in along the wall of the north gallery
    for u0, u1 in ((54.3, 58.6), (72.6, 77.6)):
        H.block(bench, "qu_wood", u0, 31.60, UP + 0.38, u1, 32.07, UP + 0.45, "-z"), H.block(bench, "qu_wood", u0, 31.70, UP, u1, 32.07, UP + 0.38, "-z"), H.block(bench, "qu_wood", u0, 32.0, UP + 0.45, u1, 32.07, UP + 0.86, "-z")
        I.solid(ng, (u0, 31.62, u1, 32.07), 0, 0.86)
    I.stair_runs.append((bench, (ng,)))
    for r, wall, at in ((sg, "front", 57.75), (n, "back", 42.4), (n, "back", 31.6), (n, "front", 39.3), (n, "front", 28.2), (s, "back", 28.3), (s, "back", 39.0), (s, "front", 37.7), (s, "front", 29.0), (s, "front", 49.5), (ng, "left", 25.9), (sg, "left", 17.6), (sg, "right", 18.2), (ng, H.side(ng, 79.7), 26.6), (p, "right", 24.8), (p, "right", 19.6), (ng, "front", 84.0)):
        I.wall_put(r, "qu_sheets", wall, at)
    for r, wall, at, t in ((ng, "front", 86.9, "picture_landscape"), (n, "front", 22.6, "picture_abstract"), (s, "front", 20.4, "picture_abstract"), (s, "front", 22.4, "poster"), (l2, "left", 21.0, "picture_landscape"), (l2, "left", 24.5, "poster")):
        I.wall_put(r, t, wall, at, y=0.12)
    I.wall_put(p, "fountain", "right", 22.35), I.wall_put(ng, "extinguisher_cabinet", "back", 71.0 - 0.3 + 9.6), I.wall_put(s, "extinguisher_cabinet", "back", 24.0)
    I.put(sg, "bin_recycling", 60.95, 13.4, 180), I.put(ng, "bin_recycling", 90.9, 29.3, 180)
    word = lambda r, wall, at, y, t, h=0.12, w=2.4: H.words(r, wall, at, y, t, h, w, "qu_ink")
    for r, ats in ((n, (("220", 31.7), ("222", 42.4))), (ng, (("224", 56.4), ("228", 75.1), ("240", 90.9))), (s, (("212", 29.0), ("210", 37.7), ("208", 46.0)))):
        for t, at in ats:
            word(r, "back" if r is not s else "front", at, 2.42, "ROOM " + t)
    word(p, "left", 22.1, 2.42, "ROOM 211"), word(p, "right", 26.2, 2.42, "MEN"), word(p, "right", 18.2, 2.42, "WOMEN"), word(ng, H.side(ng, 79.7), 26.6, 2.42, "TEAM ROOMS >"), word(ng, "left", 25.9, 2.42, "< WEST ELEVATORS")
    word(n, "back", 24.6, 2.42, "LIBRARY"), word(sg, "right", 21.7, 2.58, "EAST ELEVATORS", 0.12), word(l2, "right", 22.0, 2.42, "WEST ELEVATORS"), word(sg, "front", 58.4, 2.42, "STUDENT LOUNGE >")
    for wall, at, r in (("left", 17.3 + 1.6, l2),):
        I.wall_put(r, "poster", wall, at, y=0.1, tint="#7a2c34")
    for r, us, vs in ((n, (19.4, 22.4, 25.4, 28.4, 31.4, 34.4, 37.4, 40.4, 43.4, 46.4, 49.4), (29.85,)), (s, (19.4, 22.4, 25.4, 28.4, 31.4, 34.4, 37.4, 40.4, 43.4, 46.4, 49.4), (14.3,)), (p, (33.9,), (17.0, 19.8, 22.6, 25.4)),
                      (ng, (53.4, 56.4, 59.4, 62.2, 65.8, 69.4, 72.4, 75.4, 78.3, 81.4, 84.4, 87.4, 90.4), (30.2,)), (ng, (53.4, 78.3), (23.6, 26.8)), (ng, (62.0, 69.6), (33.6, 36.6, 39.3)), (ng, (65.8,), (39.4,)),
                      (sg, (53.4, 56.4, 59.4, 62.4, 65.8, 69.2, 72.4, 75.4, 78.3, 81.4, 84.4, 87.0), (14.2,)), (sg, (53.4, 78.3), (17.2, 20.2)), (l2, (19.4,), (17.0, 20.2, 23.4, 26.6)), (e2, (81.1,), (18.8, 21.7, 24.6))):
        H.lamps(r, us, vs, 0.75)
    for r, u, v, rot in ((sg, 86.6, 14.3, 90), (l2, 19.4, 18.6, 0), (ng, 65.8, 29.4, 0)):
        I.ceil_put(r, "exit_ceiling", u, v, rot)


def washroom(H, men, women):
    I = H.I
    for r, vs, wash, v0 in ((men, (23.0, 23.97, 24.94, 25.91), "back", 28.5), (women, (21.75, 20.78, 19.81, 18.84), "front", 15.65)):
        for i, v in enumerate(vs):
            I.wall_put(r, "wc_stall_end" if i == (3 if r is men else 0) else "wc_stall", "right", v, tint="#7a5a48")
        for u in (37.6, 40.0):
            I.wall_put(r, "basins_row", wash, u, tint="#d8d2c4")
        I.wall_put(r, "dispenser_towel", "left", 24.8 if wash == "back" else 19.6)
        H.lamps(r, (37.2, 40.2), (v0 - 1.8, v0 - 4.4) if wash == "back" else (v0 + 1.8, v0 + 4.4), 0.9)
    for v in (23.2, 24.1):
        I.wall_put(men, "urinal", "left", v)


def lounge(H):
    I, r, rng = H.I, H.r["student lounge"], H.b.rng("lounge")
    # high counter at the big window over the entrance, with stools
    I.item(r, (62.0, 0.75, 0.98, 69.4, 1.25, 1.03), "qu_wood", solid=False)
    for u in (62.2, 65.65, 69.1):
        I.item(r, (u, 0.80, 0, u + 0.06, 1.20, 0.98), "qu_frame", solid=False)
    I.solid(r, (62.0, 0.75, 69.4, 1.25), 0, 1.03)
    for k in range(9):
        u = 62.6 + 0.78 * k
        I.put(r, "qu_stool", u, 1.62, rng.uniform(-12, 12)), H.stuff(r, rng, u, 1.22, 0, 1.03, 0.4)
    for u, v in ((63.4, 5.2), (68.0, 5.2)):
        for s, t in ((-1, 0), (1, 2)):
            I.put(r, "qu_sofa", u, v + s * 1.25, 180 if s < 0 else 0, tint=CLOTH[t])
        I.put(r, "table_coffee", u, v, 0, tint="#7a3222"), I.put(r, "qu_armchair", u + 1.55, v, 270, tint="#c98f34")
    for u, v, n in ((62.7, 9.4, 4), (66.0, 9.2, 4), (69.0, 9.5, 3)):
        round_table(H, r, rng, u, v, n, "qu_table_low", "qu_chair_shell", 0.86)
    I.wall_put(r, "tv_wall", "left", 5.2), I.wall_put(r, "qu_sheets", "right", 6.0), I.put(r, "plant_floor", 61.45, 12.2, tint="#e6e4de"), I.put(r, "bin_recycling", 69.4, 12.5, 180)
    ceiling(H, r, 3, False)


def round_table(H, r, rng, u, v, n, table, chair, q, start=None, tint=None, tint2=None, few=0.4, top=0.73):
    I = H.I
    I.put(r, table, u, v)
    s0 = rng.uniform(0, 90) if start is None else start
    for k in range(n):
        a = s0 + 360 * k / n
        d = (math.sin(math.radians(a)), -math.cos(math.radians(a)))
        o = {"tint": tint or rng.choice(("#c2a468", "#b89a5c"))}
        if tint2:
            o["tint2"] = tint2
        if chair == "qu_chair_ring":
            o = {}
        I.put(r, chair, u + d[0] * q, v + d[1] * q, a + 180 + rng.uniform(-10, 10), **o)
        H.stuff(r, rng, u + d[0] * 0.36, v + d[1] * 0.36, a + 180, top, few)


def cafe(H):
    """Coffee shop and deli: the counter before the kitchen in the east, booths at the avenue, round tables between."""
    I, r, rng = H.I, H.r["coffee shop"], H.b.rng("coffee")
    I.item(r, (89.3, 9.70, 0, 96.6, 10.40, 0.98), "qu_wood"), I.item(r, (89.25, 9.62, 0.98, 96.65, 10.45, 1.03), "qu_plinth")
    m = I.mesh(r)
    y = r.y
    for k in range(9):
        u = 89.4 + 0.80 * k
        m.box("qu_front", u, y + 0.10, 9.685, u + 0.72, y + 0.90, 9.70, "+z-y")
    I.item(r, (89.3, 10.40, 0, 90.0, 11.6, 0.98), "qu_wood"), I.item(r, (89.25, 10.45, 0.98, 90.05, 11.6, 1.03), "qu_plinth")
    I.item(r, (90.3, 12.25, 0, 92.7, 12.85, 0.90), "qu_wood"), I.item(r, (90.3, 12.22, 0.90, 92.7, 12.85, 0.94), "qu_plinth"), I.item(r, (94.6, 12.25, 0, 97.4, 12.85, 0.90), "stainless"), I.item(r, (94.6, 12.45, 1.45, 97.4, 12.85, 1.49), "qu_wood", solid=False)
    on = lambda part, u, v, rot, h=1.03, **o: I.put(r, part, u, v, rot, y=h, loose=True, **o)
    on("till", 91.0, 10.1, 0), on("cds_tablet", 95.7, 10.1, 0), on("espresso_machine", 91.3, 12.5, 180, 0.94, tint="#b8bcc0"), on("coffee_grinder", 92.1, 12.5, 180, 0.94), on("coffee_urn", 95.2, 12.55, 180, 0.90), on("glasses_row", 96.4, 12.55, 0, 0.90)
    for k in range(8):
        on(("mug", "cup_paper")[k % 2], 94.8 + 0.32 * k, 12.65, 0, 1.49, tint=("#e8e2d4", "#7a2c34")[k % 2])
    with I.frame(r, 93.3, 10.02, 0, 1.03) as f:              # the glass case with bread, cakes and sandwiches
        f.box("qu_steel_dark", -1.3, 0, -0.32, 1.3, 0.04, 0.32), f.box("qu_steel_dark", -1.3, 0.50, -0.32, 1.3, 0.53, 0.12), f.box("qu_white", -1.27, 0.25, -0.28, 1.27, 0.26, 0.18)
        f.sheet("glass", (-1.3, 0.04, 0.31), (1.3, 0.04, 0.31), (1.3, 0.50, 0.12), (-1.3, 0.50, 0.12))
        for k in range(14):
            x = -1.18 + 0.18 * k
            f.chamfer_box(("#c98a42", "#e0b06a", "#8c5228", "#d49a4a")[k // 4], x - 0.06, 0.04, -0.02, x + 0.06, 0.11, 0.16, 0.02), f.box(("#d8c09a", "#e8dcc0", "#6a3a22")[k // 5], x - 0.055, 0.26, -0.12, x + 0.055, 0.33, 0.06)
        f.box("qu_glow", -1.25, 0.48, 0.05, 1.25, 0.50, 0.08)
    I.light(r, 93.3, 9.5, 1.5, 0.3)
    menu = (("COFFEE", ("DRIP 3", "LATTE 5", "MOCHA 5", "COLD BREW 4")), ("DELI", ("TURKEY 9", "CAPRESE 9", "TUNA MELT 10", "SOUP 6")), ("BAKES", ("BAGEL 3", "MUFFIN 4", "COOKIE 3", "SCONE 4")))
    for k, (head, rows) in enumerate(menu):
        with I.frame(r, 91.0 + 2.2 * k, 11.3, 0, 2.12) as f:
            f.box("qu_menu", -1.0, 0, 0, 1.0, 0.72, 0.05), I._letters(f, head, 0, 0.60, 0.05, 1.2, 0.10, 0.009, mat="qu_menu_text")
            for x in (-0.8, 0.8):
                f.rod("qu_black", (x, 0.72, 0.025), (x, 0.98, 0.025), 0.01, 3)
            for j, t in enumerate(rows):
                name, price = t.rsplit(" ", 1)
                x, h, w = -0.50 + 1.0 * (j % 2), 0.40 - 0.2 * (j // 2), 0.0095 * (6 * len(name) - 1)
                I._letters(f, name, x - 0.40 + w / 2, h, 0.05, w + 0.01, 0.068, 0.009, mat="qu_menu_text"), I._letters(f, price, x + 0.40, h, 0.05, 0.2, 0.068, 0.009, mat="qu_menu_text")
    I.light(r, 93.0, 11.9, 2.6, 0.7), I.light(r, 96.0, 11.9, 2.6, 0.7)
    with I.on_wall(r, "right", 7.2) as f:
        I._letters(f, "DOUBLE ENTRY", 0, 2.74, 0.0, 3.2, 0.26, 0.015, mat="qu_wood"), I._letters(f, "COFFEE & DELI", 0, 2.45, 0.0, 2.2, 0.14, 0.012, mat="qu_ink")
    for u in (87.3, 88.6):
        I.wall_put(r, "qu_cooler", "back", u)
    I.put(r, "cds_snacks", 96.9, 4.2, 270), I.put(r, "counter_plain", 89.6, 6.4, 90, tint="#8a4430"), I.put(r, "condiments", 89.6, 6.3, 90, y=1.0, loose=True), I.put(r, "bin_recycling", 89.1, 4.4, 90)
    m = Mesh()                                               # a rail for the line before the counter
    posts = [(90.6, 8.35), (92.2, 8.35), (93.8, 8.35)]
    for p in posts:
        I.put(r, "cds_post", *p)
    for a, b in zip(posts, posts[1:]):
        m.sheet("qu_wood", Z(a, y + 0.86), Z(b, y + 0.86), Z(b, y + 0.91), Z(a, y + 0.91)), I._fence(a, b, y, y + 0.95, 0.03)
    I.stair_runs.append((m, (r,)))
    # booths along the avenue
    for k in range(6):
        u = 72.2 + 2.55 * k
        for s in (-1, 1):
            I.put(r, "qu_bench_booth", u + s * 0.86, 1.10, 90 if s < 0 else 270)
        I.put(r, "qu_booth_table", u, 1.10, 90), H.stuff(r, rng, u - 0.3, 1.0, 90, 0.755, 0.5), H.stuff(r, rng, u + 0.3, 1.25, 270, 0.755, 0.5)
    # the long bench with a red back along the lounge's wall, and round wooden tables
    b = Mesh()
    H.block(b, "qu_wood", 70.56, 3.4, y, 71.0, 11.6, y + 0.36, "-x"), H.block(b, "qu_cream", 70.62, 3.45, y + 0.36, 71.05, 11.55, y + 0.46), H.block(b, "qu_wood", 70.56, 3.4, y + 0.36, 70.64, 11.6, y + 1.12, "-x"), H.block(b, "qu_red", 70.64, 3.5, y + 0.50, 70.68, 11.5, y + 1.05, "-x")
    I.stair_runs.append((b, (r,))), I.solid(r, (70.56, 3.4, 71.02, 11.6), 0, 1.1)
    for k in range(6):
        v = 4.1 + 1.36 * k
        I.put(r, "qu_table_wood", 71.55, v), I.put(r, "qu_chair_four", 72.22, v, 270 + rng.uniform(-8, 8), tint="#7c3322", tint2="#2a2a2c"), H.stuff(r, rng, 71.8, v, 270, 0.74, 0.35)
    for u, v in ((74.8, 4.6), (78.0, 4.4), (81.2, 4.7), (84.4, 4.4), (75.9, 7.4), (79.4, 7.3), (82.8, 7.5), (86.2, 7.2), (74.7, 10.2), (78.2, 10.3), (85.0, 10.2)):
        round_table(H, r, rng, u, v, rng.choice((3, 4, 4)), "qu_table_wood", "qu_chair_four", 0.70, tint="#7c3322", tint2="#2a2a2c", few=0.3, top=0.74)
    ceiling_lamps = [(u, v) for u in (72.6, 75.6, 78.6, 81.6, 84.6, 87.4) for v in (2.6, 6.2, 9.8)] + [(u, v) for u in (90.4, 93.4, 96.4) for v in (5.4, 8.6)]
    for u, v in ceiling_lamps:
        H.lamps(r, (u,), (v,), 0.95)
    for k in range(6):
        I.ceil_put(r, "pendant_cone", 72.2 + 2.55 * k, 1.10, drop=0.0)
    I.put(r, "plant_floor", 88.2, 3.9 - 1.0, tint="#4a4c50")


def curved_stair(H, low, high):
    """The library's own stair: twenty steps on half a circle, up through the ceiling. It arrives in the east, looking to the avenue."""
    I, m, n = H.I, Mesh(), 20
    c, step, q0, q1, y0 = (10.4, 18.0), 180.0 / n, 1.05, 2.45, low.y
    rise = (high.y - y0) / n
    at = lambda q, t: (c[0] + q * math.cos(math.radians(t)), c[1] + q * math.sin(math.radians(t)))
    for k in range(n):
        t0, t1, y = 180 - step * k, 180 - step * (k + 1), y0 + rise * k
        g, h = math.radians(t0), math.radians((t0 + t1) / 2)
        p = [at(q0, t0), at(q1, t0), at(q1, t1), at(q0, t1)]
        face(m, "qu_plinth", [Z(p[0], y), Z(p[1], y), Z(p[1], y + rise), Z(p[0], y + rise)], (-math.sin(g), 0, -math.cos(g))), face(m, "qu_carpet_line", [Z(x, y + rise) for x in p], (0, 1, 0))
        face(m, "qu_cream", [Z(p[0], y - 0.24), Z(p[1], y - 0.24), Z(p[2], y - 0.24 + rise), Z(p[3], y - 0.24 + rise)], (0, -1, 0))
        for i, j, o in ((1, 2, 1), (0, 3, -1)):
            top = min(y + 2 * rise, high.y)
            face(m, "qu_cream", [Z(p[i], y - 0.24), Z(p[j], y - 0.24 + rise), Z(p[j], top), Z(p[i], y + rise)], (o * math.cos(h), 0, -o * math.sin(h)))
        if k % 2 == 0:
            for q in (q0 + 0.05, q1 - 0.05):
                H.pipe_rail(m, at(q, t0), at(q, t1 - step), y + rise, min(y + 3 * rise, high.y), 0.94, 5, posts=9)
        ring = p if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(p, p[1:] + p[:1])) > 0 else p[::-1]
        I.walks.append((ring, y + rise, y + rise, None, "landing")), I.solids.append((ring, max(y0, y - 0.24), y + rise, "stair"))
        for q in (q0 + 0.02, q1 - 0.02):
            I._fence(at(q, t0), at(q, t1), y - 0.1, y + rise + 1.0, 0.03)
    foot, head = at((q0 + q1) / 2, 180), at((q0 + q1) / 2, 0)
    I.stairs.append((low, high, (foot[0], foot[1] - 0.45), (head[0], head[1] - 0.45)))
    for r, p in ((low, foot), (high, head)):                 # nothing is put down before it
        I.zones.append(([(p[0] - 0.7, p[1] - 1.0), (p[0] + 0.7, p[1] - 1.0), (p[0] + 0.7, p[1]), (p[0] - 0.7, p[1])], r.y + 0.02, r.y + 1.9, f"the way to the curved stair in {r.name}"))
    hole = (c[0] - 1.6, c[1] - 0.05, c[0] + q1 + 0.1, c[1] + q1 + 0.1)
    I.void(low, high, hole, rail=None)
    u0, v0, u1, v1 = hole
    for a, b in (((c[0] + q0, v0 - 0.06), (u0 - 0.06, v0 - 0.06)), ((u0 - 0.06, v0 - 0.06), (u0 - 0.06, v1 + 0.06)), ((u0 - 0.06, v1 + 0.06), (u1 + 0.06, v1 + 0.06)), ((u1 + 0.06, v1 + 0.06), (u1 + 0.06, v0 - 0.06))):
        H.pipe_rail(m, a, b, high.y, high.y, 1.05, 5, True)
    I.stair_runs.append((m, (low, high)))
    I.light(low, c[0] + 0.6, c[1] + 1.2, 2.8, 0.9)
    return hole


def library(H):
    """The library's lower level: shelves, golden armchairs, white round tables, single desks, the curved stair to its upper level."""
    I, R = H.I, H.r
    s, n = R["library south"], R["library north"]
    rng = H.b.rng("library")
    for v in (24.6, 26.1, 27.6, 29.1):
        for u in (8.6, 11.5):
            I.put(n, "qu_range", u, v)
    for u in (20.6, 22.1, 23.6, 25.1):
        I.put(n, "qu_range", u, 35.4, 90)
    for v in (10.9, 12.4):
        I.put(s, "qu_range", 9.3, v), I.put(s, "qu_range", 21.2, 10.2, 90) if v < 11 else None
    for u in (7.7, 9.6, 11.5):
        I.put(n, "qu_periodicals", u, 22.9, 0)
    for u, v, t in ((10.8, 35.6, 4), (7.8, 35.8, 4), (2.9, 35.5, 4), (16.6, 33.2, 4), (16.6, 35.8, 4)):
        round_table(H, n, rng, u, v, t, "qu_table_library", "qu_chair_four", 1.02, tint="#8f9396", tint2="#8f9396", few=0.5)
    for u, v, t in ((21.4, 7.7, 4), (12.2, 7.9, 4)):
        round_table(H, s, rng, u, v, t, "qu_table_library", "qu_chair_four", 1.02, start=41, tint="#8f9396", tint2="#8f9396", few=0.5)
    for k in range(4):                                       # armchairs in rows, a little table between every two
        u = 1.3 + 1.18 * k
        I.put(s, "qu_armchair", u, 10.0, 180 + rng.uniform(-4, 4), tint="#ce9234")
        if k < 3:
            I.put(s, "qu_table_arm", u + 0.59, 9.85)
        I.put(s, "qu_armchair", u, 12.5, rng.uniform(-4, 4), tint="#ce9234")
    for u in (10.9, 12.0):
        I.put(n, "qu_armchair", u, 33.2, 0, tint="#ce9234"), I.put(n, "qu_armchair", u, 30.7, 180, tint="#ce9234")
    I.put(n, "table_coffee", 11.45, 31.95, 0, tint="#7a3222")
    def desk(r, v):
        """A desk of red-brown wood at the window with a screen on it."""
        I.item(r, (WEST + 0.04, v - 0.62, 0.70, WEST + 0.66, v + 0.62, 0.74), "qu_wood", solid=False), I.item(r, (WEST + 0.06, v - 0.60, 0, WEST + 0.62, v - 0.57, 0.70), "qu_wood", solid=False), I.item(r, (WEST + 0.06, v + 0.57, 0, WEST + 0.62, v + 0.60, 0.70), "qu_wood", solid=False)
        I.solid(r, (WEST + 0.04, v - 0.62, WEST + 0.66, v + 0.62), 0, 0.74), I.put(r, "qu_pc", WEST + 0.36, v, 90, y=0.74, loose=True)

    for v in (24.2, 25.6, 27.0, 28.4, 29.8, 31.2):     # desks with screens at the windows on Silber Way
        desk(n, v), I.put(n, "qu_chair_four", WEST + 1.04, v, 270, tint="#4a4e52", tint2="#8f9396")
    for v in (14.4, 15.8, 17.2, 18.6, 20.0):
        desk(s, v), I.put(s, "qu_chair_four", WEST + 1.04, v, 270, tint="#4a4e52", tint2="#8f9396")
    I.wall_put(n, "picture_abstract", "right", 25.5, y=0.15), H.words(n, "front", 20.4, 2.5, "QUIET FLOOR", 0.14, 2.4, "qu_ink"), H.words(s, "back", 18.6, 2.5, "REFERENCE", 0.14, 2.4, "qu_ink")
    I.put(s, "qu_periodicals", 15.9, 12.55, 0), I.put(n, "copier", 25.9, 39.7, 180), I.put(n, "bin_recycling", 13.3, 23.4, 270)
    with I.frame(n, 8.65, 22.9, 0, 2.35) as f:               # a board with a word hung from the ceiling
        f.box("qu_wood", -0.75, 0, -0.02, 0.75, 0.2, 0.02), I._letters(f, "PERIODICALS", 0, 0.10, 0.02, 1.3, 0.1, 0.009, mat="qu_gold")
        for x in (-0.6, 0.6):
            f.rod("qu_black", (x, 0.2, 0), (x, 0.75, 0), 0.008, 3)
    hole = curved_stair(H, s, R["library south 3"])
    for r, us, vs in ((s, (2.4, 6.6, 9.3, 12.0), (11.2, 14.2, 16.8, 19.8)), (s, (8.6, 12.0, 16.8, 20.4, 22.8), (8.2, 11.2)), (n, (2.4, 6.6, 9.3, 12.0), (23.6, 26.6, 29.6, 32.6, 35.6)), (n, (15.6, 18.8, 22.0, 25.2), (32.8, 36.0)), (n, (8.8, 12.0, 21.0, 24.4), (38.9,))):
        for u in us:
            for v in vs:
                if r.holds((u, v)) and I._wall_gap(r, (u, v)) > 0.5 and not (hole[0] < u < hole[2] and hole[1] < v < hole[3]):
                    I.ceil_put(r, "qu_lamp", u, v), I.light(r, u, v, ROOM - 0.4, 0.85)


def build(H):
    halls(H), teaching(H), team_rooms(H), washroom(H, H.r["washroom men"], H.r["washroom women"]), lounge(H), cafe(H), library(H)
