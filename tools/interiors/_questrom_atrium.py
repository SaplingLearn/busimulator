"""The atrium of questrom.py: brick parapets with their cream ledges and rails on every floor, the flags, the closed galleries
of the floors over TOP, the glass roof; on its floor the steel globe, two rugs, chairs and tables.
Sources and what is estimated: refs/survey/questrom-inside.md."""
import math

from ._cds_kit import face
from ._mesh import Mesh
from ._questrom_rooms import numbered
from .questrom import A0, A1, ATRIUM, B0, B1, LEVEL, M0, M1, SKY, TOP, UP, WIDE, Z, ring_off

LOW, FOOT, BRICK, RAIL = -0.95, -0.70, 0.80, 1.07           # of a parapet, from its floor: brick from LOW, a course of upright bricks to FOOT, the ledge from BRICK
TAN, TAN2 = "#c2a468", "#b89a5c"


def edges(d):
    """The four long and eight short sides of the opening, moved d inwards: [(a, b, unit normal into the atrium), ...]."""
    r = ring_off(ATRIUM, d)
    out = []
    for i in range(len(r)):
        a, b = r[i], r[(i + 1) % len(r)]
        L = math.dist(a, b)
        out.append((a, b, (-(b[1] - a[1]) / L, (b[0] - a[0]) / L)))
    return out


def band(m, mat, d0, y0, d1, y1, up=None):
    """A strip all round, from d0 in at height y0 to d1 in at y1. up None: it looks into the atrium; 1, -1: up, down; 0: away from it."""
    for (a, b, n), (c, e, _) in zip(edges(d0), edges(d1)):
        out = {None: (n[0], 0.01, -n[1]), 0: (-n[0], 0.01, n[1])}.get(up, (0, up or 0, 0))
        face(m, mat, [Z(a, y0), Z(b, y0), Z(e, y1), Z(c, y1)], out)


def parapet(m, y, inside):
    """inside: one can stand behind it, and its brick is the atrium's own wall; of the others only what is seen from below is drawn."""
    band(m, "qu_brick_up", 0.03, y + LOW, 0.03, y + FOOT), band(m, "qu_brick_up", 0.03, y + FOOT, 0.0, y + FOOT, 1), band(m, "qu_brick_up", 0.03, y + LOW, -0.10, y + LOW, -1)
    if not inside:
        band(m, "qu_brick", 0.0, y + FOOT, 0.0, y + BRICK)
    # the ledge: rounded, in three faces; the wooden rail stands on it, set back
    band(m, "qu_cream", 0.0, y + BRICK, 0.11, y + BRICK + 0.03, -1), band(m, "qu_cream", 0.11, y + BRICK + 0.03, 0.14, y + BRICK + 0.09), band(m, "qu_cream", 0.14, y + BRICK + 0.09, 0.09, y + BRICK + 0.17)
    band(m, "qu_cream", 0.09, y + BRICK + 0.17, -0.10, y + BRICK + 0.18, 1)
    band(m, "qu_wood", -0.10, y + BRICK + 0.17, -0.10, y + RAIL), band(m, "qu_wood", -0.10, y + RAIL, -0.30, y + RAIL, 1)
    if inside:
        band(m, "qu_panel", -0.26, y, -0.26, y + RAIL - 0.07, 0), band(m, "qu_wood", -0.30, y + RAIL - 0.07, -0.30, y + RAIL, 0), band(m, "qu_wood", -0.30, y + RAIL - 0.07, -0.26, y + RAIL - 0.07, -1)
    # below it: three cream bars before the edge of the ceiling, the lowest the biggest
    for k, (h, w) in enumerate(((0.055, 0.03), (0.055, 0.03), (0.13, 0.06))):
        t = y + LOW - (0.09, 0.24, 0.39)[k]
        band(m, "qu_cream", 0.03 + w, t - h, 0.03 + w, t), band(m, "qu_cream", 0.03 - w, t, 0.03 + w, t, 1), band(m, "qu_cream", 0.03 - w, t - h, 0.03 + w, t - h, -1), band(m, "qu_cream", 0.03 - w, t - h, 0.03 - w, t, 0)
    for a, b, n in edges(-0.0):
        L = math.dist(a, b)
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        k = max(1, round(L / 1.4))
        for i in range(k + (L > 3)):
            s = L * i / k
            p, q = (a[0] + d[0] * s, a[1] + d[1] * s), 0.035
            c = [(p[0] - q, p[1] - q), (p[0] + q, p[1] - q), (p[0] + q, p[1] + q), (p[0] - q, p[1] + q)]
            for j in range(4):
                e, f = c[j], c[(j + 1) % 4]
                m.quad("qu_cream", Z(e, y + LOW - 0.52), Z(f, y + LOW - 0.52), Z(f, y + LOW), Z(e, y + LOW))


# flags of no more than stripes, a cross, a disc or a wedge: (kind, colours)
FLAGS = [("v", "#1d5a38 #ecebe4 #c23a3a"), ("h", "#c23a3a #ecebe4 #c23a3a"), ("x", "#c0303a #ecebe4"), ("v", "#23408c #ecebe4 #c23a3a"), ("o", "#ecebe4 #c0303a"), ("h", "#e0b83c #3a6cb4 #c0303a"), ("x", "#2c5aa0 #e8c23c"), ("v", "#1c1c20 #e0b83c #b8323a"),
         ("w", "#ecebe4 #c0303a #23408c"), ("h", "#2f8a50 #ecebe4 #2f8a50"), ("v", "#2c8050 #e8c23c #c0303a"), ("o", "#2a8f8a #e8c23c"), ("h", "#1c1c20 #ecebe4 #2c8050"), ("x", "#f0eee6 #2c4a94"), ("w", "#3a9a54 #58b4d8 #ecebe4"), ("v", "#5a9ad0 #ecebe4 #5a9ad0"),
         ("h", "#b8323a #b8323a #ecebe4"), ("v", "#d8742c #ecebe4 #2c8050")]


def flag(m, kind, colours, p, d, n, y, w=0.92, h=1.42):
    """Hung by its top edge at height y, its middle at p, running along d, looking to n."""
    c = colours.split()
    P = lambda x, t, z=0.0: Z((p[0] + d[0] * x + n[0] * (0.03 + z), p[1] + d[1] * x + n[1] * (0.03 + z)), y - t)
    o = (n[0], 0, -n[1])
    Q = lambda mat, x0, t0, x1, t1, z=0.0: face(m, mat, [P(x0, t0, z), P(x1, t0, z), P(x1, t1, z), P(x0, t1, z)], o)
    if kind in "hv":                                       # a flag with stripes along or across, as it hangs: turned by a quarter
        for i in range(3):
            Q(c[i], *((-w / 2 + w * i / 3, 0, -w / 2 + w * (i + 1) / 3, h) if kind == "h" else (-w / 2, h * i / 3, w / 2, h * (i + 1) / 3)))
        return
    Q(c[0], -w / 2, 0, w / 2, h)
    if kind == "x":
        Q(c[1], -w * 0.10, 0, w * 0.10, h, 0.012), Q(c[1], -w / 2, h * 0.32, w / 2, h * 0.45, 0.012)
    elif kind == "o":
        k = [(0.27 * math.cos(math.pi * i / 4), h / 2 + 0.27 * math.sin(math.pi * i / 4)) for i in range(8)]
        for i in range(1, 7, 2):
            face(m, c[1], [P(*k[0], 0.012), P(*k[i], 0.012), P(*k[i + 1], 0.012)] + ([P(*k[i + 2], 0.012)] if i + 2 < 8 else []), o)
    else:
        Q(c[1], 0, 0, w / 2, h, 0.012), face(m, c[2], [P(-w / 2, 0, 0.024), P(w / 2, 0, 0.024), P(0, h * 0.42, 0.024)], o)


def flags(m, y, start, skip=()):
    k = start
    for i, (a, b, n) in enumerate(edges(0.0)):
        L = math.dist(a, b)
        if L < 3 or i in skip:
            continue
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        c = max(2, round(L / 1.75))
        for j in range(c):
            s = L * (j + 0.5) / c
            p = (a[0] + d[0] * s, a[1] + d[1] * s)
            flag(m, *FLAGS[k % len(FLAGS)], p, d, n, y + BRICK - 0.06)
            k += 5
            if j % 3 == 1:                                  # a spotlight between two of them
                q = (p[0] + d[0] * L / c / 2, p[1] + d[1] * L / c / 2)
                e = (q[0] + n[0] * 0.16, q[1] + n[1] * 0.16)
                m.rod("qu_cream", Z(q, y + 0.12), Z(e, y + 0.12), 0.02, 4), m.rod("qu_cream", Z(e, y + 0.18), Z((e[0] + n[0] * 0.02, e[1] + n[1] * 0.02), y + 0.0), 0.055, 6, True)


def skyline(m, y):
    """The big red cloth on the brick of the east side: white houses in a row, no words. The houses are nobody's."""
    a, b, n = edges(0.0)[5]
    v = (a[1] + b[1]) / 2
    Q = lambda mat, s0, h0, s1, h1, z: face(m, mat, [Z((a[0] - z, v - s), y + h) for s, h in ((s0, h0), (s1, h0), (s1, h1), (s0, h1))], (-1, 0, 0))
    Q("qu_white", -2.35, -0.66, 2.35, 0.72, 0.03), Q("#8c1f2c", -2.29, -0.60, 2.29, 0.66, 0.042)
    s = -1.05
    for w, h, k in ((0.34, 0.62, 2), (0.26, 0.86, 1), (0.42, 0.50, 3), (0.30, 1.02, 2), (0.36, 0.70, 2), (0.24, 0.42, 1)):
        Q("qu_ink_white", s, -0.52, s + w, -0.52 + h, 0.054)
        for i in range(k):                                  # rows of windows as dark bands
            for j in range(int(h / 0.2)):
                x = s + 0.05 + (w - 0.05) * i / k
                Q("#26282b", x, -0.46 + 0.2 * j, x + (w - 0.05) / k - 0.05, -0.36 + 0.2 * j, 0.066)
        s += w + 0.03


def gallery(m, y, seed):
    """A closed floor behind its parapet: wall, doors, pictures, a row of lamps. Nobody gets there."""
    c, D = y + 2.72, -3.0
    band(m, "qu_panel", D, y, D, c), band(m, "qu_white", D, c, -0.10, c, -1), band(m, "qu_cream", -0.10, y + 2.53, -0.10, c, 0)
    band(m, "qu_wood", D + 0.03, y + 0.86, D + 0.03, y + 0.98)
    k = seed
    for a, b, n in edges(D):
        L = math.dist(a, b)
        d = ((b[0] - a[0]) / L, (b[1] - a[1]) / L)
        o = (n[0], 0, -n[1])
        P = lambda s, h, z: Z((a[0] + d[0] * s + n[0] * z, a[1] + d[1] * s + n[1] * z), y + h)
        Q = lambda mat, s0, h0, s1, h1, z: face(m, mat, [P(s0, h0, z), P(s1, h0, z), P(s1, h1, z), P(s0, h1, z)], o)
        for j in range(int(L / 3.1)):
            s = (L - int(L / 3.1) * 3.1) / 2 + 3.1 * j + 1.55
            k = (k * 5 + 3) % 17
            if k % 3 == 0:                                  # a door in its light frame, a narrow window beside it
                Q("qu_frame", s - 0.58, 0, s + 0.95, 2.22, 0.030), Q("qu_wood_door", s - 0.5, 0, s + 0.45, 2.15, 0.042), Q("qu_day", s + 0.55, 0.1, s + 0.87, 2.15, 0.042)
            elif k % 3 == 1:                                # a picture of colours
                w = (0.6, 0.9, 1.2)[k % 2]
                Q("qu_black", s - w - 0.03, 1.12, s + w + 0.03, 2.13, 0.03), Q(("#d8a838", "#c8d2d0", "#3a7a8a")[k % 3 if k < 9 else 2], s - w, 1.15, s + w, 2.10, 0.042)
                Q(("#a8482c", "#3f5f9a", "#e0c890")[k % 5 % 3], s - w * 0.4, 1.15, s + w * 0.2, 2.10, 0.054), Q(("#efe6c8", "#d06a3a")[k % 2], s - w * 0.8, 1.45, s + w * 0.7, 1.62, 0.066)
            else:                                           # the glass front of a room where the light is on
                Q("qu_frame", s - 1.25, 0.95, s + 1.25, 2.35, 0.03)
                for q in range(3):
                    Q("qu_screen", s - 1.2 + 0.82 * q, 1.0, s - 0.45 + 0.82 * q, 2.3, 0.042)
        for j in range(max(1, int(L / 4.2))):
            s = L * (j + 0.5) / max(1, int(L / 4.2))
            for h in (1.55,):
                q = [P(s - 0.5, 2.71, h - 0.25), P(s + 0.5, 2.71, h - 0.25), P(s + 0.5, 2.71, h + 0.25), P(s - 0.5, 2.71, h + 0.25)]
                face(m, "qu_glow", q, (0, -1, 0))


def roof(m):
    """The glass over it: three ridges on white beams. From below only the outside's shape is known: an estimate."""
    y = LEVEL[-1] + 2.76
    band(m, "qu_panel", 0.01, y, 0.01, SKY), band(m, "qu_cream", 0.0, y - 0.02, 0.35, y, -1), band(m, "qu_cream", 0.35, y, 0.35, y + 0.3), band(m, "qu_cream", 0.35, y + 0.3, 0.0, y + 0.3, 1)
    n = 6
    w = (A1 - A0) / n
    for i in range(n):
        u0, u1 = A0 + w * i, A0 + w * (i + 1)
        um, h = (u0 + u1) / 2, 1.5
        for a, b, ya, yb in ((u0, um, SKY, SKY + h), (um, u1, SKY + h, SKY)):
            face(m, "qu_day", [Z((a, B0 - WIDE), ya), Z((b, B0 - WIDE), yb), Z((b, B1 + WIDE), yb), Z((a, B1 + WIDE), ya)], (0, -1, 0))
        for v, s in ((B0 - WIDE, -1), (B1 + WIDE, 1)):
            face(m, "qu_day", [Z((u0, v), SKY), Z((u1, v), SKY), Z((um, v), SKY + h)], (0, 0, s))
        for k in range(8):                                  # the bars between the panes
            v = B0 - WIDE + (B1 - B0 + 2 * WIDE) * k / 7
            for a, b, ya, yb in ((u0, um, SKY, SKY + h), (um, u1, SKY + h, SKY)):
                m.rod("qu_white", Z((a, v), ya - 0.03), Z((b, v), yb - 0.03), 0.045, 3)
        if i:
            m.box("qu_white", u0 - 0.16, SKY - 0.45, -(B1 + WIDE), u0 + 0.16, SKY + 0.02, -(B0 - WIDE), "-z+z")


GLOBE = (65.9, 20.0)


def globe(H, r):
    """The steel ball in its bundles of curved bars, on a plain block of stone taller than a man."""
    I = H.I
    u, v = GLOBE
    with I.frame(r, u, v, 12.0) as m:
        m.box("qu_plinth", -1.0, 0, -1.0, 1.0, 2.0, 1.0)
        for x in (-1.0, 1.0):                              # joints of the slabs
            m.quad("qu_joint", *((x * 1.003, 0, 0.006), (x * 1.003, 0, -0.006), (x * 1.003, 2.0, -0.006), (x * 1.003, 2.0, 0.006))[::1 if x > 0 else -1])
        y, R = 3.45, 1.22
        k = 9
        m.cyl("qu_steel_dark", 0, 0, 2.0, 2.35, 0.34, 0.26, n=10)
        m.lathe("qu_steel", 0, 0, [(R * math.sin(math.pi * i / k), y - R * math.cos(math.pi * i / k)) for i in range(k + 1)], 18)
        # two bundles of flat bars round the ball, each on a slanting circle and not closed
        for (rx, rz, a0, a1), bars in (((58, 18, -20, 215), 5), ((-52, -28, 150, 385), 5), ((8, 64, 40, 250), 4)):
            with m.at(0, y, 0, rx=rx, rz=rz):
                for b in range(bars):
                    q, h = R + 0.13 + 0.07 * (b % 3), 0.16 * (b - (bars - 1) / 2)
                    s0, s1 = a0 + 7 * b, a1 - 9 * ((b * 2) % 5)
                    N = 14
                    for i in range(N):
                        t0, t1 = [math.radians(s0 + (s1 - s0) * j / N) for j in (i, i + 1)]
                        f0, f1 = [1 + 0.10 * math.cos(t * 1.5 + b) for t in (t0, t1)]
                        p = lambda t, g, d, z: (math.cos(t) * (q * g + d), h + z, math.sin(t) * (q * g + d))
                        for d, o in ((0.028, 1), (-0.028, -1)):
                            w = [p(t0, f0, d, -0.045), p(t1, f1, d, -0.045), p(t1, f1, d, 0.045), p(t0, f0, d, 0.045)]
                            face(m, "qu_steel", w, (o * math.cos(t0), 0, o * math.sin(t0)))
                        for z, o in ((0.045, 1), (-0.045, -1)):
                            face(m, "qu_steel_dark", [p(t0, f0, -0.028, z), p(t1, f1, -0.028, z), p(t1, f1, 0.028, z), p(t0, f0, 0.028, z)], (0, o, 0))
    s, c = math.sin(math.radians(12)), math.cos(math.radians(12))
    I.solid(r, [(u + x * c - z * s, v + x * s + z * c) for x, z in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 0, 5.0)


def rug(H, rooms, u0, v0, u1, v1, seed):
    """A dark rug full of arcs and rings in red, blue and cream."""
    rng = H.b.rng(f"rug {seed}")
    m, y = Mesh(), 0.006
    face(m, "qu_rug", [Z((u0, v0), y), Z((u1, v0), y), Z((u1, v1), y), Z((u0, v1), y)], (0, 1, 0))
    n, inside = 0, lambda p: u0 + 0.02 < p[0] < u1 - 0.02 and v0 + 0.02 < p[1] < v1 - 0.02
    cols = ("qu_rug_red", "qu_rug_blue", "qu_rug_cream", "qu_rug_red", "qu_rug_cream", "qu_rug_blue")
    for i in range(math.ceil((u1 - u0) / 1.5)):
        for j in range(math.ceil((v1 - v0) / 1.5)):
            c = (u0 + 1.5 * i + 0.75 + rng.uniform(-0.3, 0.3), v0 + 1.5 * j + 0.75 + rng.uniform(-0.3, 0.3))
            a0 = rng.uniform(0, 360)
            for k in range(3):
                q, w, span = 0.95 - 0.31 * k, (0.20, 0.10, 0.16)[k], (230, 300, 360)[k]
                mat = cols[(i + 2 * j + k * 2 + (i * j) % 3) % 6]
                n += 1
                z = y + 0.003 * (1 + n % 7)
                N = (7, 6, 6)[k]
                for g in range(N):
                    t0, t1 = [math.radians(a0 + 70 * k + span * h / N) for h in (g, g + 1)]
                    p = [(c[0] + s * math.cos(t), c[1] + s * math.sin(t)) for s, t in ((q, t0), (q, t1), (q - w, t1), (q - w, t0))]
                    if all(inside(x) for x in p):
                        face(m, mat, [Z(x, z) for x in p], (0, 1, 0))
    H.I.stair_runs.append((m, rooms))


def seats(H, r, rng, u, v, n, kind="low", start=0.0, part="qu_chair_shell", q=0.80, y=0.024):
    """A round table with chairs round it."""
    I = H.I
    where = lambda a, b: next(x for x in (r if isinstance(r, tuple) else (r,)) if x.holds((a, b)) and I._wall_gap(x, (a, b)) > 0.05)
    I.put(where(u, v), f"qu_table_{kind}", u, v, 0, y=y)
    top = {"low": 0.73, "high": 1.06}[kind]
    for k in range(n):
        a = math.radians(start + 360 * k / n)
        d = (math.sin(a), -math.cos(a))
        c = (u + d[0] * q, v + d[1] * q)
        p = part if isinstance(part, str) else part[k % len(part)]
        rot = start + 360 * k / n + 180 + rng.uniform(-14, 14)
        I.put(where(*c), p, *c, rot, y=y, **({"tint": rng.choice((TAN, TAN2, TAN))} if p == "qu_chair_shell" else {}))
        H.stuff(where(u, v), rng, u + d[0] * (0.40 if kind == "low" else 0.36), v + d[1] * (0.40 if kind == "low" else 0.36), rot, top + y, 0.35)


def floor(H):
    """What stands on the atrium's floor."""
    I, R = H.I, H.r
    hall, south, north = R["atrium"], R["atrium hall south"], R["atrium hall north"]
    rng = H.b.rng("atrium")
    globe(H, hall)
    here = (hall, south, north)
    rug(H, (hall, south), 69.2, 14.0, 76.0, 19.9, 1), rug(H, (hall, north), 69.2, 22.4, 76.0, 28.3, 2)
    both = ("qu_chair_shell", "qu_chair_ring", "qu_chair_shell", "qu_chair_shell")
    for u, v, n, kind, s, part, q in ((70.9, 18.4, 4, "low", 20, both, 0.92), (74.4, 18.5, 4, "low", 60, "qu_chair_shell", 0.84), (72.6, 17.6, 3, "high", 10, "qu_stool", 0.66),
                                      (71.4, 23.9, 4, "low", 45, both, 0.92), (74.5, 24.0, 4, "low", 10, ("qu_chair_shell",) * 3 + ("qu_chair_ring",), 0.92), (73.0, 25.7, 3, "high", 40, "qu_stool", 0.66), (70.8, 26.4, 4, "low", 30, "qu_chair_shell", 0.84), (75.1, 26.4, 3, "low", 105, "qu_chair_shell", 0.84)):
        if n:
            seats(H, here, rng, u, v, n, kind, s, part, q)
    for u, v, rot in ((69.35, 17.0, 40), (71.9, 17.0, 200), (76.1, 17.1, 300)):
        I.put(hall, "qu_chair_ring", u, v, rot, y=0.024)
    # the west half stays open: a table with a cloth where somebody tells about something, two high tables, plants
    with I.frame(hall, 62.6, 20.2, 285) as f:
        f.box("#23406e", -1.3, 0.02, -0.40, 1.3, 0.76, 0.40), I._letters(f, "WELCOME WEEK", 0, 0.42, 0.40, 1.9, 0.17, 0.009, mat="qu_ink_white")
    s, c = math.sin(math.radians(285)), math.cos(math.radians(285))
    I.solid(hall, [(62.6 + x * c - z * s, 20.2 + x * s + z * c) for x, z in ((-1.3, -0.4), (1.3, -0.4), (1.3, 0.4), (-1.3, 0.4))], 0, 0.76)
    for k, part in enumerate(("papers", "coffee_urn", "papers")):
        x = -0.85 + 0.8 * k
        I.put(hall, part, 62.6 + x * c, 20.2 + x * s, 285, y=0.76, loose=True)
    for u, v, st in ((58.6, 18.4, 0), (58.2, 25.2, 30)):
        seats(H, hall, rng, u, v, 3, "high", st, "qu_stool", 0.66, 0)


def lights(H):
    I, R = H.I, H.r
    hall = R["atrium"]
    for y in (3.2, 6.6):
        for u, v in ((57.6, 22.0), (62.0, 18.6), (62.0, 25.4), (69.6, 18.6), (69.6, 25.4), (74.0, 22.0)):
            I.light(hall, u, v, y, 1.0)
    for y in (10.2, 13.9, 17.6, 21.2):
        for u in (58.5, 65.8, 73.0):
            for v in (18.7, 25.3):
                I.light(hall, u, v, y, 1.7)
        if y < LEVEL[TOP - 1] + 3:
            continue
        for u, v in ((60, 13.9), (71.5, 13.9), (60, 30.1), (71.5, 30.1), (53.0, 22.0), (78.6, 22.0)):      # over the closed galleries
            I.light(hall, u, v, y, 1.0)


def build(H):
    I, R = H.I, H.r
    hall = R["atrium"]
    every = Mesh()
    for n, y in enumerate(LEVEL[1:], 2):
        flags(every, y, 0 if n == 2 else round(y * 3), skip=(5,) if n == 2 else ())
        if n > TOP:
            parapet(every, y, False), gallery(every, y, round(y))
            continue
        m = Mesh()
        parapet(m, y, True)
        for a, b, _ in edges(-0.13):
            I._fence(a, b, y - 0.3, y + RAIL, 0.13)
        I.stair_runs.append((m, (hall, numbered(H, "south gallery", n), numbered(H, "north gallery", n))))
    skyline(every, UP), roof(every)
    I.stair_runs.append((every, (hall,)))
    floor(H), lights(H)
