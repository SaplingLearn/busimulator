"""The competition pool with its stand, the recreation pool, the therapy pool, the changing rooms (benches and lockers, nothing else)."""
import math

from ._gym_kit import P, Z, arc, area
from ._gym_plan import L1, POOL
from ._builder import rect_ring

BLUE, RED, GREY = "#3f6f9c", "#8f2f36", "#9aa3a8"


def build(H):
    competition(H)
    stand(H)
    recreation(H)
    therapy(H)
    lockers(H)


def water(H, r, rings, mat="gy_water", curb="gy_pool_edge", y=0.012, w=0.32):
    """Water that stands flush with the deck, as the pools' gutters keep it, within a pale curb. Nobody walks on it."""
    m = r.mesh
    for ring in rings:
        H.paint(m, mat, ring, r.y + y)
        H.I.solid(r, ring, 0, 1.2)
    if curb:
        for ring in rings[:1]:
            for a, b in zip(ring, ring[1:] + ring[:1]):
                H.band(m, curb, a, b, w, r.y + y + 0.004)


def rope(H, m, u0, v0, u1, v1, y, a="gy_line_red", b="gy_line_white", step=1.5):
    """A lane rope of floats, in two colours."""
    L = math.dist((u0, v0), (u1, v1))
    n = round(L / step)
    along_v = abs(v1 - v0) > abs(u1 - u0)
    for k in range(n):
        s, t = k / n, (k + 1) / n
        p, q = (u0 + (u1 - u0) * s, v0 + (v1 - v0) * s), (u0 + (u1 - u0) * t, v0 + (v1 - v0) * t)
        d = 0.055
        box = (p[0] - d, p[1], q[0] + d, q[1]) if along_v else (p[0], p[1] - d, q[0], q[1] + d)
        H.block(m, a if k in (0, 1, n - 1, n - 2) or k % 2 else b, box[0], box[1], y, box[2], box[3], y + 0.075, "-y")


def competition(H):
    I, r = H.I, H["competition pool"]
    u0, v0, u1, v1 = POOL
    y, m = r.y, H.draw(r)
    # deep blue tiles on the deck's edge, the water, the dark lines on its bottom seen through it
    b0, b1 = v0 + 22.86, v0 + 24.06                          # the bridge that divides it
    water(H, r, [rect_ring((u0, v0, u1, b0))], w=0.5)
    water(H, r, [rect_ring((u0, b1, u1, v1))], "gy_water_deep", w=0.5)
    lane = (u1 - u0) / 10
    for k in range(10):
        c = u0 + lane * (k + 0.5)
        H.band(r.mesh, "gy_lane", (c, v0 + 1.6), (c, b0 - 1.6), 0.3, y + 0.016)
        for v in (v0 + 1.6, b0 - 1.6):
            H.band(r.mesh, "gy_lane", (c - 0.5, v), (c + 0.5, v), 0.3, y + 0.018)
        for v in range(6 if k < 9 else 0):                                   # the cross lanes' marks
            q = v0 + 3.4 + v * 3.2
            H.band(r.mesh, "gy_lane", (c + 0.62, q), (c + 1.6, q), 0.22, y + 0.014)
    for k in range(1, 10):
        rope(H, m, u0 + lane * k, v0 + 0.25, u0 + lane * k, b0 - 0.15, y + 0.015)
    H.block(m, "gy_white", u0 + 0.05, b0, y, u1 - 0.05, b1, y + 0.2)
    I.solid(r, (u0, b0, u1, b1), 0, 1.2)
    for k in range(20):                                      # its dark crosses
        c = u0 + (u1 - u0) * (k + 0.5) / 20
        for p, q in ((0.22, 0.06), (0.06, 0.22)):
            H.block(m, "gy_line_navy", c - p, (b0 + b1) / 2 - q, y + 0.2, c + p, (b0 + b1) / 2 + q, y + 0.206)
    for k in range(10):                                      # starting blocks at the hall's end
        c = u0 + lane * (k + 0.5)
        H.block(m, "gy_white", c - 0.22, v0 - 0.75, y, c + 0.22, v0 - 0.28, y + 0.5)
        H.block(m, "gy_board", c - 0.3, v0 - 0.85, y + 0.62, c + 0.3, v0 - 0.12, y + 0.7)
        H.block(m, "gy_steelwork", c - 0.26, v0 - 0.8, y + 0.5, c + 0.26, v0 - 0.3, y + 0.62)
        with I.frame(r, c, v0 - 0.86, 0, 0) as f:
            I._letters(f, str(k + 1), 0, 0.36, 0.115, 0.2, 0.22, 0.012, mat="gy_line_red")
        I.solid(r, (c - 0.3, v0 - 0.85, c + 0.3, v0 - 0.12), 0, 0.7)
    for v in (v0 + 4.6, b0 - 4.6):                           # flags over the water for whoever swims on the back
        for u in (u0 - 0.9, u1 + 0.9):
            H.post(m, "gy_steelwork", u, v, y, y + 2.3, 0.035)
            I.solid(r, (u - 0.05, v - 0.05, u + 0.05, v + 0.05), 0, 2.2)
        n = 40
        for k in range(n):
            a, b = [u0 - 0.9 + (u1 - u0 + 1.8) * t / n for t in (k, k + 1)]
            top = lambda u: y + 2.28 - 0.28 * (1 - ((u - (u0 + u1) / 2) / ((u1 - u0) / 2 + 0.9)) ** 2)
            c = "gy_pennant_red" if k % 2 else "gy_line_white"
            t = [(a + 0.04, top(a), -v), (b - 0.04, top(b), -v), ((a + b) / 2, top((a + b) / 2) - 0.42, -v)]
            m._put(c, t), m._put(c, t[::-1])
    boards(H, r, m)
    for u, w in ((u0 - 1.7, 90), (u1 + 1.7, 270)):           # the high chairs of the guards
        for v in (48.5, 60.0):
            with I.frame(r, u, v, w) as f:
                for x in (-0.3, 0.3):
                    for z in (-0.42, 0.42):
                        f.rod("gy_white", (x * 1.2, 0, z * 1.2), (x, 1.75, z * 0.6), 0.03, 6)
                f.box("gy_white", -0.34, 1.7, -0.3, 0.34, 1.76, 0.28)
                f.box("gy_white", -0.34, 1.76, -0.32, 0.34, 2.35, -0.26)
                f.box("gy_line_red", -0.3, 1.76, -0.24, 0.3, 1.82, 0.24)
                for t in (0.45, 0.9, 1.35):
                    f.box("gy_white", -0.34, t, 0.36 - t * 0.09, 0.34, t + 0.04, 0.42 - t * 0.09)
            I.solid(r, (u - 0.5, v - 0.45, u + 0.5, v + 0.45), 0, 2.3)
    # teal tiles to the east with the big board, a white band of tiles all round
    x = r.rect[2]
    H.block(m, "gy_teal", x - 0.03, 41.0, y + 3.2, x - 0.001, 70.6, y + 11.0, "+x")
    H.block(m, "gy_wall_tile", x - 0.025, 38.0, y, x - 0.001, 73.3, y + 3.2, "+x")
    H.block(m, "gy_board", x - 0.2, 50.0, y + 5.2, x - 0.02, 59.0, y + 9.0, "+x")
    with I.frame(r, x - 0.21, 54.5, 270) as f:
        for i in range(10):
            row = 8.35 - 0.33 * i
            I._letters(f, f"{i + 1}", -3.9, row, 0, 0.5, 0.22, 0.012, mat="gy_line_white")
            I._letters(f, ("51.84", "49.72", "50.03", "48.91", "49.15", "50.66", "51.20", "50.48", "52.07", "53.31")[i], -1.6, row, 0, 2.4, 0.22, 0.012, mat="gy_digits")
        I._letters(f, "200", 2.4, 8.1, 0, 2, 0.4, 0.012, mat="gy_line_white")
        I._letters(f, "10:42", 2.4, 6.7, 0, 3, 0.7, 0.012, mat="gy_digits")
    # the roof: white girders and the light between them
    top = y + r.h
    for v in (43.0, 49.2, 55.4, 61.6, 67.8):
        for q in (-0.55, 0.55):
            H.truss(m, "gy_steelwork", (10.2, v + q), (41.5, v + q), top - 0.25, 1.7, 10, 0.09)
        for k in range(11):
            u = 10.2 + 3.13 * k
            m.rod("gy_steelwork", (u, top - 1.95, -(v - 0.55)), (u, top - 1.95, -(v + 0.55)), 0.045, 4)
    H.block(m, "gy_sky", 19.5, 44.0, top - 0.02, 32.5, 67.0, top - 0.005, "+y")
    for v in (46.1, 52.3, 58.5, 64.7, 70.6):
        for u in (14.0, 20.0, 32.0, 38.0):
            I.ceil_put(r, "highbay", u, v, drop=1.0)
            I.light(r, u, v, r.h - 2.4, 1.6)
    H.along(r, "right", "bench_wood", 1.7, 43, 69, off=0.45, tint="#c9c9c4", most=12)
    for v in (70.4, 71.7):
        I.put(r, "mats_stack", 40.9, v, tint=BLUE)


def boards(H, r, m):
    """Two low springboards and two at three metres over the deep end."""
    y, end = r.y, POOL[3]
    for u, h in ((18.0, 1.0), (22.2, 1.0), (28.6, 3.0), (33.4, 3.0)):
        H.block(m, "gy_steelwork", u - 0.25, end - 1.7, y + h - 0.06, u + 0.25, end + 2.6, y + h)
        H.block(m, "gy_water", u - 0.21, end - 1.65, y + h, u + 0.21, end + 2.55, y + h + 0.006)
        for v in (end + 0.55, end + 2.3):
            H.block(m, "gy_steelwork", u - 0.3, v - 0.12, y, u + 0.3, v + 0.12, y + h - 0.06)
        for s in (-0.42, 0.42):
            for a in (0.4, 1.4, 2.5):
                H.post(m, "gy_steelwork", u + s, end + a, y + (h if h > 2 else 0), y + h + 0.95, 0.02)
            m.rod("gy_steelwork", (u + s, y + h + 0.95, -(end + 0.4)), (u + s, y + h + 0.95, -(end + 2.5)), 0.022, 6, True)
        if h > 2:
            for s in (-0.27, 0.27):
                m.rod("gy_steelwork", (u + s, y, -(end + 2.86)), (u + s, y + h + 0.9, -(end + 2.66)), 0.025, 6)
            for k in range(1, 11):
                m.rod("gy_steelwork", (u - 0.27, y + 0.28 * k, -(end + 2.86 - 0.014 * k)), (u + 0.27, y + 0.28 * k, -(end + 2.86 - 0.014 * k)), 0.016, 4)
        H.I.solid(r, (u - 0.5, end, u + 0.5, end + 2.9), 0, 2.2)


def stand(H):
    """Eight rows of dark red seats that rise to the west from the aisle at the level of the street."""
    I, r = H.I, H["pool stand"]
    m, y = H.draw(r), r.y
    deep, rise, v0, v1, n = 0.92, 0.4, 41.5, 71.5, 8
    front = 8.25
    for k in range(n):
        a, b, h = front - deep * (k + 1), front - deep * k, rise * (k + 1)
        if k == n - 1:
            a = r.rect[0]
        I.platform(r, (a, v0, b, v1), h, "gy_concrete", "gy_concrete")
    lanes = (v0 + 0.55, 51.5, 61.5, v1 - 0.55)               # the aisles
    for v in lanes:
        for k in range(n):                                   # a half step before each row
            b, h = front - deep * k, rise * k
            H.block(m, "gy_concrete", b, v - 0.5, y + h, b + 0.3, v + 0.5, y + h + 0.2, "-y")
            I.walks.append((rect_ring((b, v - 0.5, b + 0.3, v + 0.5)), y + h + 0.2, y + h + 0.2, None, "platform"))
            H.block(m, "gy_line_yellow", b - 0.05, v - 0.5, y + h + rise, b, v + 0.5, y + h + rise + 0.004, "-y")
    for k in range(n):
        b, h = front - deep * k - 0.62, y + rise * (k + 1)
        for p, q in zip(lanes, lanes[1:]):
            v = p + 0.6
            while v + 0.5 < q - 0.55:
                H.block(m, "gy_seat", b - 0.22, v, h + 0.36, b + 0.2, v + 0.46, h + 0.42)
                H.block(m, "gy_seat", b - 0.27, v, h + 0.42, b - 0.22, v + 0.46, h + 0.82)
                v += 0.53
            H.block(m, "gy_ink", b - 0.1, p + 0.65, h, b - 0.02, q - 0.6, h + 0.36, "-y+y")
            I.solids.append((rect_ring((b - 0.26, p + 0.6, b + 0.16, q - 0.6)), h, h + 0.45, "solid"))
    for v in (44.0, 50.0, 56.0, 62.0, 68.0):
        for u in (3.0, 7.0):
            I.ceil_put(r, "highbay", u, v)
        I.light(r, 5.0, v, r.h - 1.2, 1.3)
    H.words(r, "left", 56.5, 6.2, "SWIM  DIVE  PLAY", 0.8, 14, "gy_line_red")
    I.wall_put(r, "clock_wall", "back", 5.0, y=1.4)
    s = H["stand washroom"]
    H.along(s, "back", "wc_stall", 1.0, tint=GREY, most=7)
    I.wall_put(s, "basins_row", "left", 74.4)
    H.lamps(s, (3, 7), (74.2, 77.2), 0.9)


def recreation(H):
    I, r = H.I, H["recreation pool"]
    y, m = r.y, H.draw(r)
    lanes = rect_ring((11.7, 79.9, 30.0, 85.7))
    mid, big = (35.0, 79.6), 4.35
    lagoon = arc(big, 0, 359.99, 15, mid)[:-1]
    river = rect_ring((13.2, 75.25, 35.0, 78.2))
    west, east = rect_ring((11.7, 75.25, 14.6, 80.0)), rect_ring((29.9, 80.6, 32.4, 84.4))
    rings = [lagoon, river, lanes, west, east]
    water(H, r, rings, curb=None)
    for a, b in ((11.7, 85.7), (30.0, 85.7)), ((14.6, 78.2), (31.0, 78.2)), ((14.6, 79.9), (30.0, 79.9)), ((11.7, 75.25), (35.0, 75.25)), ((11.7, 75.1), (11.7, 85.7)):
        H.band(r.mesh, "gy_mosaic", a, b, 0.32, y + 0.018)
    H.curve(r.mesh, "gy_mosaic", mid, big, -90, 110, 0.32, y + 0.018, 14)
    for k in range(3):                                       # three short lanes
        c = 79.9 + 5.8 * (k + 0.5) / 3
        H.band(r.mesh, "gy_lane", (13.2, c), (28.6, c), 0.25, y + 0.016)
    for k in (1, 2):
        rope(H, m, 11.9, 79.9 + 5.8 * k / 3, 29.8, 79.9 + 5.8 * k / 3, y + 0.015, "gy_line_navy")
    # the river's banks: a long bench of small blue tiles, an island in the lagoon, the current's streaks
    H.block(m, "gy_mosaic", 14.7, 78.3, y, 29.8, 79.8, y + 0.42, "-y")
    H.block(m, "gy_pool_edge", 14.6, 78.2, y + 0.42, 29.9, 79.9, y + 0.5)
    I.solid(r, (14.6, 78.2, 29.9, 79.9), 0, 1.2)
    ring = arc(1.75, 0, 359.99, 20, mid)[:-1]
    m.prism("gy_mosaic", [(p[0], -p[1]) for p in ring], y, y + 0.42)
    m.prism("gy_pool_edge", [(p[0], -p[1]) for p in arc(1.9, 0, 359.99, 20, mid)[:-1]], y + 0.42, y + 0.5)
    for a in range(0, 360, 40):
        H.curve(r.mesh, "gy_foam", mid, 2.6 + (a % 3) * 0.55, a, a + 22, 0.07, y + 0.02, 2)
    for u in range(16, 31, 3):
        H.band(r.mesh, "gy_foam", (u, 76.0 + (u % 2) * 0.9), (u + 1.5, 76.15 + (u % 2) * 0.9), 0.07, y + 0.02)
    # the hot tub, raised
    c, R = (37.6, 85.0 - 0.3), 1.72
    q = arc(R, 0, 359.99, 20, c)[:-1]
    m.prism("gy_mosaic", [(p[0], -p[1]) for p in q], y, y + 0.5, False)
    H.paint(m, "gy_pool_edge", q, y + 0.5)
    H.paint(m, "gy_water", arc(1.4, 0, 359.99, 20, c)[:-1], y + 0.506)
    for a in range(0, 360, 60):
        H.curve(m, "gy_foam", c, 0.5 + (a % 120) / 240, a, a + 35, 0.12, y + 0.51, 2)
    I.solid(r, q, 0, 1.2)
    for s in (-0.3, 0.3):                                    # the rails into it
        x, z = c[0] - R - 0.2, c[1] + s
        for p, t in (((x, 0), (x, 0.95)), ((x, 0.95), (x + 0.5, 1.1)), ((x + 0.5, 1.1), (x + 0.75, 0.5))):
            m.rod("chrome", (p[0], y + p[1], -z), (t[0], y + t[1], -z), 0.02, 6)
    I.solid(r, (c[0] - R - 0.25, c[1] - 0.35, c[0] - R, c[1] + 0.35), 0, 1.0)
    # square white columns under white beams
    top = y + r.h
    for u in (15.6, 20.8, 26.0, 31.2, 36.4):
        H.block(m, "gy_white", u - 0.28, 73.6, top - 0.6, u + 0.28, 86.95, top - 0.001, "+y")
        for w in (0.55, 1.1):
            H.block(m, "gy_white", u - w, 73.6, top - 0.12 * (w < 1) - 0.1, u + w, 86.95, top - 0.12 * (w < 1), "+y")
        v = 79.05
        H.block(m, "gy_white", u - 0.32, v - 0.32, y + (0.0 if 30 < u < 32 else 0.4), u + 0.32, v + 0.32, top - 0.6, "-y+y")
        H.block(m, "gy_white", u - 0.5, v - 0.5, top - 1.0, u + 0.5, v + 0.5, top - 0.6)
        if u > 30:
            I.solid(r, (u - 0.3, v - 0.3, u + 0.3, v + 0.3), 0, 2.4)
    for wall, a, b in (("back", 11.0, 41.0), ("right", 74.0, 86.6), ("left", 74.0, 86.6)):       # blue mosaic on the walls
        e, _ = I._on_wall(r, wall, (a + b) / 2)
        for lo, hi in _free(r, e, a, b):
            with I.on_wall(r, wall, (lo + hi) / 2, 0) as f:
                f.box("gy_mosaic", -(hi - lo) / 2, 0.0, 0.004, (hi - lo) / 2, 2.6, 0.02, "-z-y")
    for u in (13.2, 18.2, 23.4, 28.6, 33.8, 39.0):
        for v in (76.6, 82.8):
            I.ceil_put(r, "strip_hung" if False else "troffer", u, v, 90)
            I.light(r, u, v, r.h - 0.7, 1.1)
    for u in (20.0, 23.0, 26.0):
        I.put(r, "bench_wood", u, 86.6, 0, tint="#c9c9c4")


def _free(r, e, a, b):
    """The stretch of wall from a to b (along u or v) without its openings."""
    p, _, L, d, _ = r.edge(e)
    k = 0 if abs(d[0]) > 0.5 else 1
    cuts = sorted(tuple(sorted((p[k] + d[k] * t0, p[k] + d[k] * t1))) for t0, t1, y0, *_ in r.openings[e] if y0 < r.y + 2.6)
    out = []
    for lo, hi in cuts:
        if lo - 0.12 > a:
            out.append((a, lo - 0.12))
        a = max(a, hi + 0.12)
    return out + ([(a, b)] if b > a else [])


def therapy(H):
    """A small pool let into a wooden floor, with steps and rails, and one to stand in."""
    I, r = H.I, H["therapy pool"]
    m, y = H.draw(r), r.y
    for ring in (rect_ring((99.0, 50.6, 106.5, 55.4)), rect_ring((109.6, 51.4, 112.6, 54.4))):
        water(H, r, [ring], w=0.45)
    for v in (52.4, 53.6):
        for p, q in (((98.5, 0), (98.5, 0.95)), ((98.5, 0.95), (99.4, 0.95)), ((99.4, 0.95), (99.9, 0.0))):
            m.rod("chrome", (p[0], y + p[1], -v), (q[0], y + q[1], -v), 0.02, 6)
    I.solid(r, (98.4, 52.3, 99.1, 53.7), 0, 1.0)
    H.along(r, "front", "bench_wood", 1.7, 100, 112, off=0.4, tint="#c9c9c4", most=5)
    H.along(r, "left", "cubbies", 1.3, 54.4, 59.5, most=2)
    H.lamps(r, (98, 102.5, 107, 111.5), (50, 53.5, 57), 0.9)


def lockers(H):
    """Lockers along the walls and back to back in the middle, a bench before each row."""
    I = H.I
    for n, tint, k in (("women's lockers", "#6d8fa8", 0), ("women's staff lockers", "#6d8fa8", 0), ("women's team lockers", "#8f2f36", 0), ("family changing", "#6d8fa8", 1), ("men's team lockers", "#8f2f36", 0),
                       ("men's staff lockers", "#5d7488", 0), ("men's lockers", "#5d7488", 0), ("men's lockers 0", "#5d7488", 0), ("women's lockers 0", "#6d8fa8", 0),
                       ("women's staff lockers 2", "#6d8fa8", 0), ("men's staff lockers 2", "#5d7488", 0), ("women's lockers 2", "#6d8fa8", 0), ("men's lockers 2", "#5d7488", 0)):
        r = H[n]
        u0, v0, u1, v1 = r.rect
        for w in ("front", "back") if k == 0 else ("back",):
            H.along(r, w, "lockers_box" if k else "lockers", 0.93, end=0.15, tint=tint)
        across = v1 - v0
        for v in ([v0 + 1.35, v1 - 1.35] if across > 4.4 else [(v0 + v1) / 2]):
            I.row(r, "bench_wood", (u0 + (1.5 if n[-1] != "2" else 2.4), v), (u1 - 2.2, v), max(2, int((u1 - u0 - (4.1 if n[-1] != "2" else 5.0)) / 1.6) + 1), 0, tint="#b98f5e")
        if across > 8:                                       # a double row in the middle of the large ones
            for q in range(int((across - 5.2) // 2.9)):
                v = v0 + 3.6 + 2.9 * q
                for u in (u0 + 1.2, u0 + 2.13, u0 + 3.06, u0 + 3.99):
                    I.put(r, "lockers", u, v, 0, tint=tint), I.put(r, "lockers", u, v, 180, tint=tint)
                I.row(r, "bench_wood", (u0 + 1.7, v + 1.3), (u0 + 3.5, v + 1.3), 2, 0, tint="#b98f5e")
        H.lamps(r, (u0 + (u1 - u0) * 0.25, u0 + (u1 - u0) * 0.75), [v0 + (across) * (i + 0.5) / max(1, round(across / 3)) for i in range(max(1, round(across / 3)))], 0.8)
    r = H["day lockers L1"]
    H.along(r, "right", "lockers_box", 0.93, tint="#6d8fa8", hi=66)
    H.lamps(r, (8.8,), [39.5 + 3.3 * i for i in range(15)], 0.7)
    for n, vs, tint in (("lift hall L2", (52, 58.6), "#8f2f36"), ("lift hall L1", (48, 59.8), "#8f2f36"), ("lift hall 0", (39, 53), "#8f2f36"), ("lift hall 2", (49.5, 59.5), "#8f2f36")):
        H.along(n, "left", "lockers_box", 0.93, vs[0], vs[1], tint=tint)
