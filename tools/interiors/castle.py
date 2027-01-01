"""225 Bay State Road, the Tudor house of 1915: the main floor round its two-storey hall, and the gallery with one sitting room.

READ: a great hall two storeys high with dark mahogany panels, a beamed ceiling, a hooded fireplace, a gallery and a lantern; a
library on the river side with bookcases; a dining room across the hall with a fireplace of green marble; a white classical music
room at the front with a mirror over its mantel. The places of walls, stairs and doors are an ESTIMATE, fitted to the windows and
bays of the outside. Item by item: refs/survey/castle-inside.md.

Plan: u east along the road, v to the river. The front door lies in the tower, 1.70 m over the pavement; five steps in the porch
lead up to the main floor. The floor below and the rooms under the roof are not built: their doors are closed.
"""
import math

from . import _sets
from ._builder import rot_of
from ._dress import Dress
from ._materials import M
from ._plans import Plan, doors_first
from .chapel import face

REF = "way/29887049"
BUILDINGS = {REF}

MATERIALS = {
    "cas_wood": M("#5A3222", "wood", gloss=0.3), "cas_deep": M("#452417", "wood", gloss=0.25), "cas_plaster": M("#E9DFC8", "plaster"), "cas_oak": M("#B88652", "boards", 0.09, 0.12, 0.3),
    "cas_white": M("#EFEADD"), "cas_ivory": M("#F6F2E7"), "cas_gold": M("#B8954E", "metal", gloss=0.4), "cas_stone": M("#CFC5B0", "stone", 0.7, 0.12, 0.3), "cas_flag": M("#A59C8C", "stone", 0.6, 0.2, 0.5),
    "cas_runner": M("#7B2F2C", "carpet"), "cas_blue": M("#A9B8BA", "plaster"), "cas_soot": M("#2A2624"), "cas_green": M("#2C3F38", "stone", 0.8, 0.2, 0.3), "cas_glow": M((255, 226, 170), glow=0.9, glow_on="always"),
    "cas_ember": M((255, 140, 60), glow=0.8, glow_on="always"),
}
Y0, Y1 = 2.45, 6.5                                          # the main floor, the gallery
LOW, TALL = 3.75, 7.5                                       # clear heights: rooms, hall
W, E, S, N = 9.95, 17.9, 8.2, 17.95                         # the hall
GW, GS = 1.45, 1.35                                         # how far the gallery stands out at the left and at the front
Z = lambda u, v, y: (u, y, v)


# ---- walls and ceilings ---------------------------------------------------------------------------------------------------

def panels(I, r, h, mat="cas_wood", deep="cas_deep", step=0.85, rows=(0.14, 0.95), y0=0.0):
    """Panelling h high on all walls: stiles and rails over the flat dado, left out where a door or window is."""
    for e in range(len(r.ring)):
        a, b, L, d, n = r.edge(e)
        if L < 0.35:
            continue
        gaps = [(q[0] - 0.1, q[1] + 0.1, q[2] - r.y - 0.1, q[3] - r.y + 0.1) for q in r.openings[e]]
        for w in I.b.windows:                               # (they are cut when all rooms are done)
            x, off = (w.u - a[0]) * d[0] + (w.v - a[1]) * d[1], -((w.u - a[0]) * n[0] + (w.v - a[1]) * n[1])
            if abs((w.facing - rot_of((-n[0], -n[1])) + 180) % 360 - 180) < 9 and 0.05 < off < 1.35 and 0 < x < L:
                gaps.append((x - w.w / 2 - 0.1, x + w.w / 2 + 0.1, w.y0 - r.y - 0.12, w.y1 - r.y + 0.1))
        t_ = rot_of(n)
        with I.frame(r, *a, rot=t_) as m:
            sx = 1 if math.cos(math.radians(t_)) * d[0] + math.sin(math.radians(t_)) * d[1] > 0 else -1

            def bar(x0, x1, lo, hi, z, c):
                """A flat piece, cut where openings are."""
                free = [(x0, x1)]
                for g0, g1, h0, h1 in gaps:
                    if lo < h1 and hi > h0:
                        free = [q for s, t in free for q in ((s, min(t, g0)), (max(s, g1), t)) if q[1] - q[0] > 0.03]
                for s, t in free:
                    p, q = sorted((sx * s, sx * t))
                    m.box(c, p, lo, 0.0, q, hi, z, "-z")
            n_ = max(1, round(L / step))
            lines = [y0 + 0.0, *(y for y in rows), h]
            for k in range(n_ + 1):
                x = min(max(L * k / n_, 0.05), L - 0.05)
                for lo, hi in zip(lines, lines[1:]):
                    if hi - lo > 0.2 and not any(x - 0.05 < g1 and x + 0.05 > g0 and lo < h1 and hi > h0 for g0, g1, h0, h1 in gaps):
                        m.box(mat, sx * x - 0.05, lo, 0.0, sx * x + 0.05, hi, 0.028, "-z-y+y")
            for y in rows:
                bar(0.0, L, y - 0.04, y + 0.06, 0.03, mat)
            bar(0.0, L, h - 0.14, h - 0.02, 0.034, mat), bar(0.0, L, h - 0.02, h + 0.05, 0.085, deep)


def beams(I, r, rect, across, along, y, deep=0.26, wide=0.2, mat="cas_deep"):
    """A beamed ceiling: heavy beams from side to side, lighter ones between them."""
    u0, v0, u1, v1 = rect
    m = I.mesh(r)
    for k in range(1, across):
        v = v0 + (v1 - v0) * k / across
        m.box(mat, u0, y - deep, v - wide / 2, u1, y, v + wide / 2, "+y")
    for k in range(1, along):
        u = u0 + (u1 - u0) * k / along
        m.box(mat, u - 0.06, y - deep * 0.5, v0, u + 0.06, y, v1, "+y")
    for a, b, c, d in ((u0, v0, u0 + 0.12, v1), (u1 - 0.12, v0, u1, v1), (u0, v0, u1, v0 + 0.12), (u0, v1 - 0.12, u1, v1)):
        m.box(mat, a, y - deep, b, c, y, d, "+y")


def strapwork(I, r, rect, y, nu, nv, mat="cas_ivory"):
    """Flat plaster ribs in squares and lozenges."""
    u0, v0, u1, v1 = rect
    m, du, dv = I.mesh(r), (u1 - u0) / nu, (v1 - v0) / nv

    def rib(p, q, w=0.045):
        L = math.dist(p, q)
        c, s = (q[0] - p[0]) / L * w, (q[1] - p[1]) / L * w
        face(m, mat, [Z(p[0] - s, p[1] + c, y - 0.03), Z(q[0] - s, q[1] + c, y - 0.03), Z(q[0] + s, q[1] - c, y - 0.03), Z(p[0] + s, p[1] - c, y - 0.03)], ((u0 + u1) / 2, y - 2, (v0 + v1) / 2))
    for i in range(nu + 1):
        m.box(mat, u0 + du * i - 0.05, y - 0.05, v0, u0 + du * i + 0.05, y, v1, "+y")
    for j in range(nv + 1):
        m.box(mat, u0, y - 0.05, v0 + dv * j - 0.05, u1, y, v0 + dv * j + 0.05, "+y")
    for i in range(nu):
        for j in range(nv):
            a, b = u0 + du * i, v0 + dv * j
            q = [(a + du / 2, b), (a + du, b + dv / 2), (a + du / 2, b + dv), (a, b + dv / 2)]
            for k in range(4):
                rib(q[k], q[(k + 1) % 4])


def cornice(I, r, rect, y, mat="cas_ivory", gold=True):
    u0, v0, u1, v1 = rect
    m = I.mesh(r)
    for d, lo, hi, c in ((0.07, 0.34, 0.0, mat), (0.16, 0.16, 0.0, mat), (0.10, 0.22, 0.17, "cas_gold" if gold else mat)):
        for a in ((u0, v0, u0 + d, v1), (u1 - d, v0, u1, v1), (u0 + d, v0, u1 - d, v0 + d), (u0 + d, v1 - d, u1 - d, v1)):
            m.box(c, a[0], y - lo, a[1], a[2], y - hi, a[3], "+y" if hi == 0 else "")


def rail(I, r, p, q, y):
    """The gallery's front: a dark rail over pointed arches cut in boards, a post every metre and a half."""
    m = I.mesh(r)
    L = math.dist(p, q)
    along = abs(q[0] - p[0]) > abs(q[1] - p[1])
    at = lambda t, w=0.0: (p[0] + (q[0] - p[0]) * t / L + (0 if along else w), p[1] + (q[1] - p[1]) * t / L + (w if along else 0))

    def box(t0, t1, lo, hi, w, c="cas_wood"):
        (a, b), (e, f) = at(t0, -w), at(t1, w)
        m.box(c, min(a, e), y + lo, min(b, f), max(a, e), y + hi, max(b, f))
    box(0, L, 0.0, 0.13, 0.05), box(0, L, 0.93, 1.02, 0.065, "cas_deep"), box(0, L, 0.74, 0.79, 0.035)
    n = max(1, round(L / 1.5))
    for k in range(n + 1):
        t = min(max(L * k / n, 0.06), L - 0.06)
        box(t - 0.06, t + 0.06, -0.02, 1.1, 0.06, "cas_deep")
    k = max(2, round(L / 0.3))
    for i in range(1, k):
        t = L * i / k
        box(t - 0.02, t + 0.02, 0.13, 0.74, 0.02)
    for i in range(k):                                      # a pointed head between two bars
        t0, t1 = L * i / k, L * (i + 1) / k
        for s0, s1 in ((t0, (t0 + t1) / 2), (t1, (t0 + t1) / 2)):
            a, b = at(s0), at(s1)
            m.rod("cas_wood", Z(*a, y + 0.56), Z(*b, y + 0.75), 0.016, 4)
    a, b = at(0, -0.05), at(L, 0.05)
    I.solid(r, (min(a[0], b[0]), min(a[1], b[1]), max(a[0], b[0]), max(a[1], b[1])), y - r.y, y - r.y + 1.05)


# ---- the rooms --------------------------------------------------------------------------------------------------------------

def hall(I, b, r):
    m, mid = I.mesh(r), (W + GW + E) / 2
    gy = Y1
    # ---- the gallery at the left and at the front, and the bridge to the stair
    L = [(W, S), (E, S), (E, S + GS), (W + GW, S + GS), (W + GW, 11.9), (12.95, 11.9), (12.95, 13.2), (W + GW, 13.2), (W + GW, N), (W, N)]
    for q in ((W, S, E, S + GS), (W, S + GS, W + GW, N), (W + GW, 11.9, 12.95, 13.2)):
        I.platform(r, q, gy, "cas_oak", edge="cas_deep", base=gy - 0.34)
        face(m, "cas_plaster", [Z(q[0], q[1], gy - 0.345), Z(q[2], q[1], gy - 0.345), Z(q[2], q[3], gy - 0.345), Z(q[0], q[3], gy - 0.345)], (mid, 3, 13))
    t = 0.06
    rail(I, r, (W + GW - t, S + GS - t), (E, S + GS - t), gy)
    rail(I, r, (W + GW - t, S + GS), (W + GW - t, 11.9 + t), gy), rail(I, r, (W + GW - t, 11.9 + t), (12.95 - t, 11.9 + t), gy), rail(I, r, (12.95 - t, 11.9 + t), (12.95 - t, 13.2), gy)
    rail(I, r, (W + GW - t, 13.2), (W + GW - t, N), gy)
    for u, v in ((W + GW - t, S + GS - t), (W + GW - t, 11.9 + t), (12.95 - t, 11.9 + t), (14.9, S + GS - t)):        # posts under it
        m.box("cas_wood", u - 0.11, Y0, v - 0.11, u + 0.11, gy - 0.34, v + 0.11, "-y+y")
        m.box("cas_deep", u - 0.15, Y0, v - 0.15, u + 0.15, Y0 + 0.3, v + 0.15, "-y"), m.box("cas_deep", u - 0.16, gy - 0.5, v - 0.16, u + 0.16, gy - 0.34, v + 0.16, "+y")
        I.solid(r, (u - 0.13, v - 0.13, u + 0.13, v + 0.13), 0, gy - Y0)
    # ---- the stair: up to a landing under the tall window, back to the bridge
    ly = 4.52
    I.platform(r, (11.6, 16.55, 14.65, N), ly, "cas_oak", edge="cas_wood")
    I.steps(r, (13.1, 13.2, 14.65, 16.55), Y0, ly, up="back", mat="cas_oak")
    I.steps(r, (11.6, 13.2, 12.95, 16.55), ly, gy, up="front", mat="cas_oak")
    slope(I, r, 14.65 - 0.05, 13.2, 16.55, Y0, ly), slope(I, r, 13.1 + 0.02, 13.2, 16.55, Y0, ly)
    slope(I, r, 11.6 + 0.05, 16.55, 13.2, ly, gy), slope(I, r, 12.95 - 0.02, 16.55, 13.2, ly, gy)
    rail(I, r, (14.65 - 0.06, 16.55), (14.65 - 0.06, N), ly), rail(I, r, (11.66, 16.55), (11.66, N), ly)
    for k in range(12):                                     # the runner in the middle of the lower flight
        y, v = Y0 + (ly - Y0) * (k + 1) / 12, 13.2 + 3.35 * k / 12
        m.box("cas_runner", 13.45, y, v - 0.005, 14.3, y + 0.012, v + 3.35 / 12, "-y")
    # ---- a closed wall under the upper flight
    for u in (11.58, 12.97):                                # (a finger before the flights' own sides)
        face(m, "cas_wood", [Z(u, 16.55, Y0), Z(u, 13.18, Y0), Z(u, 13.18, gy - 0.1), Z(u, 16.55, ly - 0.05)], (u + (-3 if u < 12 else 3), 4, 15))
    face(m, "cas_wood", [Z(11.58, 13.18, Y0), Z(12.97, 13.18, Y0), Z(12.97, 13.18, gy - 0.34), Z(11.58, 13.18, gy - 0.34)], (12.2, 4, 10))
    I.solid(r, (11.6, 13.24, 12.95, 16.55), 0, 1.9)
    # ---- the hooded fireplace at the right
    fv = 12.35
    with I.on_wall(r, "right", fv) as w:
        w.box("cas_stone", -1.25, 0, 0, -0.8, 1.45, 0.42, "-z-y"), w.box("cas_stone", 0.8, 0, 0, 1.25, 1.45, 0.42, "-z-y")
        w.box("cas_soot", -0.8, 0, 0.0, 0.8, 1.45, 0.05, "-z"), w.box("cas_stone", -1.35, 1.45, 0, 1.35, 1.72, 0.55, "-z")
        p = [(-1.2, 1.72, 0.48), (1.2, 1.72, 0.48), (0.62, 3.35, 0.16), (-0.62, 3.35, 0.16)]
        w.quad("cas_plaster", *p)
        w.quad("cas_plaster", (-1.2, 1.72, 0), p[0], p[3], (-0.62, 3.35, 0)), w.quad("cas_plaster", p[1], (1.2, 1.72, 0), (0.62, 3.35, 0), p[2])
        w.box("cas_stone", -0.72, 3.35, 0, 0.72, 3.5, 0.24, "-z")
        w.box("cas_flag", -1.5, 0, 0, 1.5, 0.06, 1.0, "-z-y")
        for x in (-0.3, 0.02, 0.3):
            w.cyl("cas_deep", x, 0.22, 0.10, 0.2, 0.07, n=6)
        w.box("cas_ember", -0.4, 0.07, 0.1, 0.4, 0.11, 0.34, "-y-z"), w.box("cas_soot", -0.5, 0.06, 0.36, 0.5, 0.2, 0.39)
    I.solid(r, (E - 0.56, fv - 1.35, E, fv + 1.35), 0, 1.75)
    I.light(r, E - 0.9, fv, 0.6, 0.8)
    # ---- what stands in it
    D = Dress(I, r, b.rng("great hall"), {**_sets.LOOK, "wood": "#5A3222", "cloth": "#8C3A34", "rug": "#8C3A34", "rug2": "#2F4034", "frame": "#B8954E"})
    D.spot("rug_large", 15.7, fv, 90, tint="rug", tint2="rug2")
    for v, a in ((fv - 1.15, 20), (fv + 1.15, 160)):
        D.spot("armchair_wing", 16.1, v, a, tint="cloth", tint2="wood")
    t_ = D.spot("table_round", 14.75, 10.9, 0, tint="wood")
    D.on(t_, "flowers_large" if "flowers_large" in I.kit.parts else "flowers")
    for v in (10.4, 14.3):
        I.wall_put(r, "sconce_candle", "right", v, tint="#B8954E")
    for v in (10.4, 14.0, 16.6):
        I.wall_put(r, "sconce_candle", "left", v, tint="#B8954E")
    for part, where in (("clock_tall", "left"), ("table_console", "left"), ("bench_wood", "front"), ("chest_drawers", "back"), ("umbrella_stand", "front")):
        D.wall(part, "any", D.side(where), front=0.5, tint="wood")
    lantern(I, r, 15.6, 13.4, Y0 + TALL - 0.25)
    for u, v in ((11.2, 10.6), (16.2, 8.9), (10.7, 15.2)):
        I.light(r, u, v, 3.2, 1.2)
    for v in (10.5, 14.5, 17):
        I.light(r, 10.7, v, gy - Y0 + 2.6, 1.2)
    I.light(r, 14.5, 9.0, gy - Y0 + 2.6, 1.2)
    beams(I, r, (W, S, E, N), 5, 4, Y0 + TALL, 0.34, 0.26)
    I.wall_put(r, "extinguisher", "left", 17.4), I.wall_put(r, "switch_double", "front", 15.4)
    I.wall_put(r, "exit_wall", "front", 17.15, y=0.2)


def slope(I, r, u, v0, v1, y0, y1):
    """A hand rail on bars along a flight that runs along v."""
    m = I.mesh(r)
    n = 12
    for k in range(n + 1):
        t = k / n
        v, y = v0 + (v1 - v0) * t, y0 + (y1 - y0) * t
        w = 0.05 if k in (0, n) else 0.018
        m.box("cas_deep" if k in (0, n) else "cas_wood", u - w, y, v - w, u + w, y + (1.12 if k in (0, n) else 0.95), v + w, "-y")
    a, b = (v0, y0), (v1, y1)
    lo, hi = (a, b) if v0 < v1 else (b, a)
    for c, w, h0, h1 in (("cas_deep", 0.06, 0.92, 1.0), ("cas_wood", 0.035, 0.1, 0.18)):
        P = lambda s, e, h: Z(u + s * w, e[0], e[1] + h)
        for s in (-1, 1):
            face(m, c, [P(s, lo, h0), P(s, hi, h0), P(s, hi, h1), P(s, lo, h1)], (u + s * 9, lo[1], lo[0]))
        face(m, c, [P(-1, lo, h1), P(1, lo, h1), P(1, hi, h1), P(-1, hi, h1)], (u, 99, lo[0])), face(m, c, [P(-1, lo, h0), P(1, lo, h0), P(1, hi, h0), P(-1, hi, h0)], (u, -99, lo[0]))
    for k in range(6):
        v, y = v0 + (v1 - v0) * (k + 0.5) / 6, y0 + (y1 - y0) * (k + 0.5) / 6
        d = abs(v1 - v0) / 12
        I.solid(r, (u - 0.04, v - d, u + 0.04, v + d), y - r.y, y - r.y + 1.15)


def lantern(I, r, u, v, top):
    """A six-sided gilt lantern on a chain."""
    m, y = I.mesh(r), 5.9
    m.cyl("cas_gold", u, v, y + 1.35, top, 0.015, n=4, caps=False)
    ring = lambda R, h: [Z(u + R * math.cos(math.pi * k / 3), v + R * math.sin(math.pi * k / 3), h) for k in range(6)]
    a, c, d = ring(0.3, y), ring(0.42, y + 0.25), ring(0.38, y + 1.0)
    for lo, hi in ((a, c), (c, d)):
        for k in range(6):
            face(m, "cas_glow", [lo[k], lo[(k + 1) % 6], hi[(k + 1) % 6], hi[k]], None or (u + 9 * math.cos(math.pi * (k + 0.5) / 3), y + 0.5, v + 9 * math.sin(math.pi * (k + 0.5) / 3)))
            m.rod("cas_gold", lo[k], hi[k], 0.02, 4), m.rod("cas_gold", hi[k], hi[(k + 1) % 6], 0.02, 4)
    for k in range(6):
        m.rod("cas_gold", d[k], (u, y + 1.4, v), 0.016, 4)
    m.cyl("cas_gold", u, v, y - 0.14, y + 0.02, 0.05, r1=0.3, n=6)
    I.light(r, u, v, y + 0.4 - r.y, 6.0)


def ring_bow(edges, back, side):
    """Corners of a bow: edges as (u, v, facing) of its panes, each moved 0.33 m in; back: (v of the wall it stands in, u from, u to)."""
    lines = []
    for u, v, f in edges:
        n = (math.sin(math.radians(f)), -math.cos(math.radians(f)))
        lines.append((n, n[0] * (u - n[0] * 0.33) + n[1] * (v - n[1] * 0.33)))

    def cross(p, q):
        (a, c), (b, d) = p, q
        k = a[0] * b[1] - a[1] * b[0]
        return (c * b[1] - d * a[1]) / k, (a[0] * d - b[0] * c) / k
    base = ((0.0, 1.0), back)
    lines = [base, *lines, base]
    return [cross(p, q) for p, q in zip(lines, lines[1:])]


def book_room(D):
    """The library: cases in the walls, a green sofa before the fire, a round table, a brass chandelier."""
    r, I, S_ = D.r, D.I, _sets
    D.wall("fireplace_wood", "mid", D.side("right"), front=0.9, tint="wood")
    for _ in range(6):
        D.wall("bookcase_built", "any", D.side("left") + D.side("front") + D.side("right"), front=0.5, tint="wood")
    m = D.middle(2.6, 2.6, (90, 0), 0.3, near=(21.9, 13.2))
    g = D.spot("rug_large", *m, tint="rug", tint2="rug2") if m else None
    D.at(g, "sofa_3", 0, -0.95, 0, tint="cloth"), D.at(g, "table_coffee", 0, 0.1, 0, tint="wood")
    for x in (-0.95, 0.95):
        D.at(g, "armchair_wing", x, 1.25, 180, tint="leather", tint2="wood")
    t = D.spot("table_round", 21.1, 17.6, 0, tint="wood")
    S_.seats(D, t, "chair_windsor", 4, tint="wood")
    D.on(t, "lamp_banker", 0, 0), D.on(t, "books_open", 0.3, 0.2, 20)
    for p in ("globe", "desk_writing", "lamp_floor", "plant_floor", "bookcase_low"):
        D.wall(p, "any", front=0.5, tint="wood")
    I.ceil_put(r, "chandelier", 21.1, 13.6, tint="#B8954E")
    S_.fittings(D, curtains="tied", pictures=1, radiators=False)
    D.finish()


def banquet(D):
    """The dining room: a green marble fireplace, one long table, a sideboard, glass cabinets."""
    r, I = D.r, D.I
    f = D.wall("fireplace_marble", "mid", D.side("left"), front=1.0, tint="green")
    _sets.above(D, f, "mirror_wall", y=0.3, tint="frame")
    for p in ("cabinet_glass", "cabinet_glass", "credenza"):
        D.wall(p, "any", D.side("left") + D.side("front") + D.side("right"), front=0.6, tint="wood")
    u, v = (r.rect[0] + r.rect[2]) / 2 + 0.3, (r.rect[1] + r.rect[3]) / 2
    D.spot("rug_large", u, v, 90, tint="rug", tint2="rug2")
    for k in (-1, 1):
        t = D.spot("table_dining_large", u, v + k * 1.12, 90, tint="wood")
        for s in (-1, 1):
            for j in (-0.72, 0.0, 0.72):
                D.spot("chair_dining", u + s * 0.78, v + k * 1.12 + j, 90 if s < 0 else 270, tint="cloth", tint2="wood")
        D.on(t, "flowers" if k < 0 else "candle_jar", 0, 0)
        for s, a in ((-1, 90), (1, 270)):
            D.on(t, "place_setting", 0.5, s * 0.25), D.on(t, "place_setting", -0.5, s * 0.25)
    for k in (-1, 1):
        I.ceil_put(r, "chandelier", u, v + k * 1.9, tint="#B8954E")
    for p in ("plant_palm", "chair_dining", "chair_dining", "lamp_floor"):
        D.wall(p, "corner", front=0.1, tint="wood" if p != "chair_dining" else "cloth", tint2="wood")
    _sets.fittings(D, curtains="tied", pictures=3, radiators=False)
    D.finish()


def music(D):
    """The white room at the front: a grand piano, a mirror over the mantel, three round tables."""
    r, I = D.r, D.I
    f = D.wall("fireplace_marble", "mid", D.side("left"), front=0.9)
    _sets.above(D, f, "mirror_wall", y=0.3, tint="frame")
    D.spot("piano_grand", r.rect[2] - 1.6, r.rect[3] - 2.3, 210)
    for u, v in ((3.3, 2.6), (6.0, 2.3), (4.4, 5.0)):
        t = D.spot("table_round", u, v, 0, tint="top")
        _sets.seats(D, t, "chair_dining", 6, tint="cloth2", tint2="wood"), D.on(t, "flowers")
    for p in ("table_console", "plant_palm", "music_stand", "chair_dining"):
        D.wall(p, "any", front=0.3, tint="wood")
    I.ceil_put(r, "chandelier", 5.2, 3.7, tint="#D9C48E")
    _sets.fittings(D, curtains="tied", pictures=2, radiators=False)
    D.finish()


def parlour(D):
    D.look = {**D.look, "cloth": "#7E8F86"}
    _sets.living(D, fire=None, tv=False)


def coats(D):
    for p in ("coat_hooks", "coat_hooks", "coat_stand", "bench_wood", "mirror_wall", "umbrella_stand"):
        D.wall(p, "any", front=0.3, tint="wood")
    D.lamp("pendant_lantern", n=1), D.switches(), D.finish()


def passage(D):
    for p in ("display_case", "bench_wood", "noticeboard", "plant_palm", "extinguisher"):
        D.wall(p, "any", front=0.6 if p == "display_case" else 0.1, tint="wood")
    D.pictures(5), D.lamp("pendant_lantern", spacing=3.4), D.switches(), D.finish()


def build(I, b):
    P = Plan(I, b, "T1", "S5", "O", leather="#3F5A45", green="#2C3F38", cloth="#8C3A34", cloth2="#9AA3A3", rug="#8C3A34", rug2="#2B3B66", top="#F2EFE6", frame="#B8954E")
    P.floors((Y0, LOW), (Y1, 3.4))
    door = b.doors[0]
    doors_first(I, b)
    dark = dict(floor_mat="cas_oak", wall_mat="cas_plaster", ceil_mat="cas_plaster", skirting="cas_deep", window_trim="cas_wood", crown=None, lamps="always")
    white = dict(floor_mat="cas_oak", wall_mat="cas_white", ceil_mat="cas_ivory", skirting="cas_ivory", window_trim="cas_ivory", crown=None, dado=None, lamps="always")
    R = lambda name, k, q, what=None, o=None, **kw: P.room(k, name, "best", q if not isinstance(q, list) else None, what, poly=q if isinstance(q, list) else None, always=True, opts={**(o or dark), **kw})
    # its front is askew by five degrees like the tower: the way out runs straight to the garden gate
    porch = R("porch", 0, [(16.4, 5.12), (19.5, 5.39), (19.5, 8.05), (16.4, 8.05)], None, None, y=door.y, h=3.9, floor_mat="cas_flag", dado=("cas_stone", 1.2))
    great = R("great hall", 0, (W, S, E, N), None, None, h=TALL, dado=("cas_wood", 3.0), use="hall")
    way = R("passage", 0, (None, 7.75, 9.8, 9.9), passage, dado=("cas_wood", 1.2))
    dining = R("dining room", 0, (None, 10.05, 9.8, 20.2), banquet, dado=("cas_wood", 2.45))
    white_ = R("music room", 0, (None, None, 9.46, 7.6), music, white)
    coat = R("cloak room", 0, (E + 0.15, 8.2, 19.75, 10.0), coats, dado=("cas_wood", 1.2))
    bow = ring_bow([(19.24, 19.04, 238), (20.04, 19.80, 209), (21.11, 20.09, 180), (22.18, 19.81, 151), (22.98, 19.06, 122)], 18.05, 0)
    lib = P.I.room("library 0", 0, poly=[(E + 0.15, 10.15), (24.0, 10.15), (24.0, 18.05), *bow[::-1], (E + 0.15, 18.05)], **{**dark, "dado": ("cas_wood", 1.1)})
    P.jobs.append((lib, book_room, (), {}, None, P.fin.look))
    bay = ring_bow([(20.06, 6.81, 304), (21.35, 6.19, 1), (22.47, 6.80, 65)], 7.45, 0)
    par = P.I.room("parlour 0", 0, poly=[(19.9, 7.45), *bay, (24.0, 7.45), (24.0, 10.0), (19.9, 10.0)], **{**dark, "wall_mat": "cas_blue", "dado": ("cas_wood", 0.95)})
    P.jobs.append((par, parlour, (), {}, None, P.fin.look))
    up = R("sitting room", 1, (None, 13.4, 9.8, 20.2), _sets.living, None, wall_mat="cas_blue", dado=("cas_wood", 0.95))
    P.jobs[-1] = (up, _sets.living, (), dict(fire="fireplace_wood", tv=False, desk=True), None, P.fin.look)
    # ---- doors
    I.entry(porch, door)
    leaf = dict(leaf="cas_wood", frame="cas_deep", style="panel")
    I.door(porch, great, at=17.1, w=1.1, h=2.25, y=Y0, **leaf)
    I.opening(great, way, at=8.95, w=1.3, h=2.35, frame="cas_deep"), I.opening(great, dining, at=12.0, w=2.4, h=2.6, frame="cas_deep")
    I.door(way, white_, at=5.6, w=1.5, h=2.3, leaves=2, **leaf)
    I.door(great, coat, at=9.1, w=0.95, h=2.15, **leaf), I.door(coat, par, at=8.9, w=0.9, h=2.1, **leaf), I.door(great, lib, at=15.3, w=1.0, h=2.2, **leaf)
    I.door(great, up, at=14.6, w=0.95, h=2.1, y=Y1, **leaf)
    for wall, at, y in (("left", 10.4, Y1), ("front", 15.4, Y1), ("right", 8.9, Y1)):
        I.shut_door(great, wall, at, w=0.9, h=2.1, leaf="cas_wood", frame="cas_deep", style="panel") if y == Y0 else None
    I.shut_door(way, "left", None, w=1.0, h=2.1, leaf="cas_wood", frame="cas_deep", style="panel")
    # ---- the porch: five steps
    I.platform(porch, (16.4, 7.2, 19.5, 8.05), Y0, "cas_flag", edge="cas_stone")
    I.steps(porch, (16.4, 6.1, 19.5, 7.2), door.y, Y0, up="back", mat="cas_flag")
    I.ceil_put(porch, "pendant_lantern", 17.95, 6.6, tint="#B8954E"), I.light(porch, 17.95, 6.6, 2.6, 2.0)
    I.put(porch, "doormat", door.u, 5.65, 0)
    # ---- the rooms' own walls and ceilings
    hall(I, b, great)
    panels(I, great, 3.0, rows=(0.16, 1.05, 2.3))
    panels(I, dining, 2.45, rows=(0.16, 0.95))
    panels(I, lib, 1.1, rows=(0.16,)), panels(I, way, 1.2, rows=(0.16,))
    panels(I, white_, 3.1, mat="cas_ivory", deep="cas_ivory", step=1.1, rows=(0.16, 0.9))
    top = Y0 + LOW
    strapwork(I, lib, (E + 0.15, 10.15, 24.0, 18.05), top, 3, 4)
    q = dining.rect
    beams(I, dining, q, 5, 1, top, 0.2, 0.18), cornice(I, white_, white_.rect, top)
    P.dress()
