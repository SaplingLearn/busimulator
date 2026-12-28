"""The first floor of thurman.py: porch, great room with the stair, gathering room, event space, gallery, corridor and what lies behind it.
Sources and what is estimated: refs/survey/thurman-center.md."""
import math

from ._cds_kit import face
from ._format import convex
from ._mesh import Mesh
from .thurman import BACK, BAY, HIGH, LINE, LOW, STAIR, STEP, Z, every

GREY, TEAL, YELLOW, RED, BLUE, LEATHER, INK = "#8b9096", "#2f8f97", "#d9b23c", "#b23a38", "#3d6590", "#7a4d34", "#2e3138"
V0, V1 = 0.35, 18.3                                        # the showroom's depth
K0, K1 = 20.47, 24.2                                       # the corridor


def shell(H):
    I, b = H.I, H.b
    old = dict(h=HIGH, ceil="th_cream")
    H.cell("porch", 0, (0.4, 13.95, 3.2, V1), h=2.95, floor="th_mat", use="porch")
    H.cell("great room", 0, [(3.35, V0), (18.75, V0), (18.75, 7.0), (27.6, 7.0), (27.6, V1), (12.6, V1), (12.6, 20.35), (9.7, 20.35), (9.7, V1), (3.35, V1)], use="common room", **old)
    H.cell("gathering room", 0, (18.9, V0, 27.6, 6.85), use="gathering room", **old)
    H.cell("old vestibule", 0, (30.65, V0, 34.3, 2.9), h=3.2, y=0.0, floor="th_mat", use="porch")
    H.cell("event space", 0, [(27.75, V0), (30.5, V0), (30.5, 3.05), (34.45, 3.05), (34.45, V0), (46.1, V0), (46.1, V1), (31.6, V1), (31.6, 20.35), (28.6, 20.35), (28.6, V1), (27.75, V1)], use="assembly", **old)
    H.cell("gallery", 0, [(46.25, V0), (64.45, V0), (64.45, 8.0), (73.6, 8.0), (73.6, V1), (57.0, V1), (57.0, 20.35), (54.0, 20.35), (54.0, V1), (46.25, V1)], use="gallery", **old)
    H.cell("corridor", 0, [(0.35, 18.45), (9.55, 18.45), (9.55, K0), (73.6, K0), (73.6, K1), (12.6, K1), (12.6, 26.6), (0.35, 26.6)], h=LOW, floor="th_concrete", use="corridor")
    H.cell("stair hall 1", 0, (12.75, 24.35, 16.3, 31.9), h=HIGH, floor="th_vinyl", use="stairs")
    H.cell("classroom 122", 0, (16.45, 24.35, 25.5, 32.0), h=LOW, floor="th_vinyl", ceil="th_ceil", use="classroom")
    H.cell("recipe library", 0, (25.65, 24.35, 32.3, 31.5), h=LOW, floor="th_vinyl", ceil="th_ceil", use="reading room")
    H.cell("wash room 1", 0, (32.45, 24.35, 38.0, 30.0), h=2.8, floor="th_tile", wall="th_tile", use="wash room")
    H.cell("teaching kitchen", 0, (0.35, 26.75, 12.6, 37.4), h=LOW, floor="th_vinyl", ceil="th_ceil", use="class room")
    R = H.r
    I.entry(R["porch"], b.doors[0], leaf="th_steel", frame="th_steel")
    I.entry(R["old vestibule"], b.doors[1], leaf="th_steel", frame="th_steel")
    I.entry(R["corridor"], b.doors[5], leaf="th_steel", frame="th_steel")
    I.entry(R["corridor"], b.doors[2], leaf="th_steel", frame="th_steel")
    H.glazed(R["porch"], R["great room"], 14.1, 18.15, 2.75, [(16.1, 1.8, 2, R["great room"])], axis=1)
    H.glazed(R["old vestibule"], R["event space"], 30.75, 34.2, 2.9, [(32.47, 1.8, 2, R["event space"])])
    H.glazed(R["great room"], R["gathering room"], 19.1, 27.4, 3.4, [(21.2, 1.0, 1, R["gathering room"])], step=1.4)
    H.glazed(R["great room"], R["event space"], 12.3, 15.7, 3.2, [(14.0, 1.9, 2, R["event space"])], axis=1)
    H.way(R["great room"], R["corridor"], 9.85, 12.45, 3.0)
    H.glazed(R["event space"], R["corridor"], 28.75, 31.45, 3.0, [(30.1, 1.8, 2, R["event space"])])
    H.glazed(R["gallery"], R["corridor"], 54.15, 56.85, 3.0, [(55.5, 1.8, 2, R["gallery"])])
    H.door(R["event space"], R["gallery"], 4.2, R["gallery"], w=1.7, h=2.4, leaves=2)
    H.door(R["corridor"], R["stair hall 1"], 14.5, R["stair hall 1"], style="vision")
    H.door(R["corridor"], R["classroom 122"], 24.2, R["classroom 122"], style="vision")
    H.door(R["corridor"], R["recipe library"], 26.8, R["recipe library"], style="vision")
    H.door(R["corridor"], R["wash room 1"], 33.4, R["wash room 1"])
    H.door(R["corridor"], R["teaching kitchen"], 10.6, R["teaching kitchen"], style="vision")
    for u, name in ((42.0, None), (49.0, None), (56.5, None), (64.0, None), (70.5, None)):      # what lies farther back is closed
        I.shut_door(R["corridor"], "back", u, leaf="th_oak", frame="th_black", style="flush")


# ---- the stair in the great room ----------------------------------------------------------------------------------------

def rail(H, m, a, b, ya, yb, h=1.05, solid=True):
    """White frames filled with glass, a hand rail of oak."""
    L = math.dist(a, b)
    if L < 0.15:
        return
    P = lambda t, y: (a[0] + (b[0] - a[0]) * t, ya + (yb - ya) * t + y, -(a[1] + (b[1] - a[1]) * t))
    n = max(1, round(L / 1.25))
    for k in range(n + 1):
        m.rod("th_baffle", P(k / n, 0), P(k / n, h - 0.02), 0.022, 4)
    for y in (0.10, h - 0.10):
        m.rod("th_baffle", P(0, y), P(1, y), 0.016, 4)
    m.sheet("glass", P(0, 0.12), P(1, 0.12), P(1, h - 0.12), P(0, h - 0.12))
    m.rod("th_oak", P(0, h), P(1, h), 0.032, 6, True)
    if solid:
        H.I._fence(a, b, ya - 0.2, ya + h) if abs(ya - yb) < 0.02 else H.I._ramp_fence(a, b, ya, yb)


def flight(H, m, foot, d, L, w, y0, y1, n, tread="th_baffle", floor=0.0):
    r = (d[1], -d[0])
    P = lambda s, t: (foot[0] + d[0] * s + r[0] * t, foot[1] + d[1] * s + r[1] * t)
    g, rise, h, slab = L / n, (y1 - y0) / n, w / 2, 0.28
    back = (-d[0], 0, d[1])
    for k in range(n):
        a, b, y, t = k * g, (k + 1) * g, y0 + k * rise, y0 + (k + 1) * rise
        face(m, tread, [Z(P(a, -h), y), Z(P(a, h), y), Z(P(a, h), t), Z(P(a, -h), t)], back)
        face(m, "th_oak_step", [Z(P(a - 0.02, -h), t), Z(P(a - 0.02, h), t), Z(P(b, h), t), Z(P(b, -h), t)], (0, 1, 0))
        H.I.solids.append(([P(a, h), P(b, h), P(b, -h), P(a, -h)], max(floor, y - slab), t, "stair"))
    under = [Z(P(0, -h), max(floor, y0 - slab)), Z(P(0, h), max(floor, y0 - slab)), Z(P(L, h), y1 - slab), Z(P(L, -h), y1 - slab)]
    face(m, "th_white", under, (d[0], -2, -d[1]))
    for s in (1, -1):
        for off in (0.0, -0.03):                            # the string, seen from both sides
            face(m, "th_white", [Z(P(0, s * (h + 0.015 + off)), max(floor, y0 - slab)), Z(P(L, s * (h + 0.015 + off)), y1 - slab), Z(P(L, s * (h + 0.015 + off)), y1 + 0.10), Z(P(0, s * (h + 0.015 + off)), y0 + 0.10)],
                 (r[0] * s * (1 if off == 0 else -1), 0, -r[1] * s * (1 if off == 0 else -1)))
        rail(H, m, P(0, s * (h - 0.03)), P(L, s * (h - 0.03)), y0 + 0.06, y1 + 0.06, 0.95)
    H.I.walks.append(([P(0, h), P(L, h), P(L, -h), P(0, -h)], y0, y1, d, "flight"))


def stairs(H):
    I, R = H.I, H.r
    lo, hi = R["great room"], R["hall 2"]
    u0, v0, u1, v1 = STAIR
    m = Mesh()
    # wide steps from the west on to the oak landing, tiers to sit on along its north side
    I.steps(lo, (21.6, v0, 23.4, v1), 0.0, STEP, up="left", mat="th_oak_step")
    I.platform(lo, (19.0, v0, 21.6, v1), STEP, "th_oak_step", "th_oak")
    H.box(lo, "th_oak", 19.0, 10.95, 0, 23.4, v0 - 0.01, 0.42)
    H.box(lo, "th_oak", 19.0, 11.5, 0.42, 21.6, v0 - 0.01, 0.80)
    mid = 3.15
    flight(H, m, (19.0, v0 + 0.95), (-1, 0), 3.5, 1.8, STEP, mid, 12)
    ring = [(u0 + 0.05, v0 + 0.05), (15.5, v0 + 0.05), (15.5, v1 - 0.05), (u0 + 0.05, v1 - 0.05)]
    m.prism("th_white", [Z(p, 0)[::2] for p in ring], mid - 0.28, mid - 0.004)
    for c in convex(ring):
        for i in range(1, len(c) - 1):
            face(m, "th_oak_step", [Z(c[0], mid), Z(c[i], mid), Z(c[i + 1], mid)], (0, 1, 0))
    I.walks.append((ring, mid, mid, None, "landing")), I.solids.append((ring, mid - 0.28, mid, "stair"))
    flight(H, m, (15.5, v1 - 0.95), (1, 0), 4.1, 1.8, mid, hi.y, 14)
    for a, b in (((15.5, v0 + 0.08), (u0 + 0.08, v0 + 0.08)), ((u0 + 0.08, v0 + 0.08), (u0 + 0.08, v1 - 0.08)), ((u0 + 0.08, v1 - 0.08), (15.5, v1 - 0.08))):
        rail(H, m, a, b, mid, mid)
    rail(H, m, (15.46, v0 + 1.9), (15.46, v1 - 1.9), mid, mid)
    for p in ((14.4, 12.5), (14.4, 15.5)):                  # posts under the upper landing
        m.box("th_white", p[0] - 0.07, 0, -p[1] - 0.07, p[0] + 0.07, mid - 0.28, -p[1] + 0.07, "-y+y"), I.solid(lo, (p[0] - 0.07, p[1] - 0.07, p[0] + 0.07, p[1] + 0.07), 0, 2.4)
    rail(H, m, (19.04, v0 + 1.9), (19.04, v1 - 0.03), STEP, STEP), rail(H, m, (19.04, v1 - 0.04), (21.6, v1 - 0.04), STEP, STEP), rail(H, m, (21.6, v1 - 0.04), (23.3, v1 - 0.04), STEP, 0.12)
    # the hole upstairs
    I.void(lo, hi, STAIR, rail=None)
    y = hi.y
    for a, b in (((u0 - 0.05, v0 - 0.05), (u1 + 0.05, v0 - 0.05)), ((u1 + 0.05, v0 - 0.05), (u1 + 0.05, v1 - 1.9)), ((u1 + 0.05, v1 + 0.05), (u0 - 0.05, v1 + 0.05)), ((u0 - 0.05, v1 + 0.05), (u0 - 0.05, v0 - 0.05))):
        rail(H, m, a, b, y, y)
    I.stair_runs.append((m, (lo, hi)))
    I.stairs.append((lo, hi, (23.85, 14.0), (20.05, v1 - 0.95)))
    I.zones.append(([(23.4, v0), (24.3, v0), (24.3, v1), (23.4, v1)], 0.02, 1.9, "the way to the stair")), I.zones.append(([(19.6, 14.1), (20.6, 14.1), (20.6, 16.0), (19.6, 16.0)], y + 0.02, y + 1.9, "the head of the stair"))
    for k in range(4):                                     # the lending shelves under it
        I.put(lo, "th_cubby", 15.7 + 1.24 * k, v1 - 0.22, 180)
    # the second stair, in its own hall
    I.stair(R["stair hall 1"], R["stair hall 2"], (12.8, 26.0, 15.4, 31.85), up="back", kind="dogleg", mat="th_concrete", rail=("th_steel", "th_steel", "th_black"), under="open", side="th_white")


# ---- the old showroom ---------------------------------------------------------------------------------------------------

def column(H, r, u, v, w=0.42):
    """Clad in warm stone, corners cut, a dark foot and a capital of bronze."""
    I, m, c = H.I, r.trim, 0.13
    oct_ = lambda q: [(u + x * q / w, -(v + y * q / w)) for x, y in ((-w + c, -w), (w - c, -w), (w, -w + c), (w, w - c), (w - c, w), (-w + c, w), (-w, w - c), (-w, -w + c))]
    m.prism("th_foot", oct_(w + 0.03), 0, 0.22), m.prism("th_stone", oct_(w), 0.22, r.h - 0.85), m.prism("th_bronze", oct_(w + 0.05), r.h - 0.85, r.h - 0.78), m.prism("th_gilt", oct_(w + 0.02), r.h - 0.78, r.h - 0.36), m.prism("th_bronze", oct_(w + 0.10), r.h - 0.36, r.h - 0.28)
    m.prism("th_stone", oct_(w + 0.02), r.h - 0.28, r.h - 0.004)
    I.solid(r, [(u + x, v + y) for x, y in ((-w + c, -w), (w - c, -w), (w, -w + c), (w, w - c), (w - c, w), (-w + c, w), (-w, w - c), (-w, -w + c))], 0, 2.4)


def splendour(H, r, columns=()):
    """The ceiling's gilded octagons and the dark stars in the terrazzo."""
    s, m, y = BAY / 6, r.trim, r.y + r.h
    u0, v0, u1, v1 = r.rect
    inside = lambda u, v, q: all(r.holds((u + x * q, v + z * q)) for x in (-1, 1) for z in (-1, 1))
    clear = lambda u, v, q: not any(a - q < u < c + q and b - q < v < d + q for a, b, c, d in r.ceil_voids)
    i0, i1, j1 = math.floor(u0 / s) - 1, math.ceil(u1 / s) + 1, math.ceil(v1 / s) + 1
    for i in range(i0, i1):
        for j in range(j1):
            u, v = LINE[0] + s * (i + 0.5), 0.21 + s * (j + 0.5)
            if clear(u, v, s * 0.5) and inside(u, v, s * 0.47):
                k, R, t = math.tan(math.pi / 8), s * 0.45, 0.055
                out = [(u + x * R, v + z * R) for x, z in ((1, k), (k, 1), (-k, 1), (-1, k), (-1, -k), (-k, -1), (k, -1), (1, -k))]
                inn = [(u + (p[0] - u) * (1 - t / R * 1.6), v + (p[1] - v) * (1 - t / R * 1.6)) for p in out]
                for a in range(8):
                    b = (a + 1) % 8
                    face(m, "th_gilt", [Z(out[a], y - 0.012), Z(out[b], y - 0.012), Z(inn[b], y - 0.012), Z(inn[a], y - 0.012)], (0, -1, 0))
                q = s * 0.12
                face(m, "th_bronze", [Z((u + q, v), y - 0.012), Z((u, v + q), y - 0.012), Z((u - q, v), y - 0.012), Z((u, v - q), y - 0.012)], (0, -1, 0))
            if inside(u, v, s * 0.36):
                q = s * 0.5
                star = [(u + q, v), (u, v + q), (u - q, v), (u, v - q)]
                if all(r.holds(p) for p in star):
                    face(m, "th_star" if (i + j) % 2 else "th_star_red", [Z(p, r.y + 0.004) for p in star], (0, 1, 0))
    if columns:                                            # the deep beam over the row of columns
        v = columns[0][1]
        H.box(r, "th_coffer", u0 + 0.01, v - 0.3, r.h - 0.28, u1 - 0.01, v + 0.3, r.h - 0.004, False)
        for g in (-0.306, 0.306):
            face(m, "th_gilt", [Z((u0 + 0.01, v + g), y - 0.20), Z((u1 - 0.01, v + g), y - 0.20), Z((u1 - 0.01, v + g), y - 0.12), Z((u0 + 0.01, v + g), y - 0.12)], (0, 0, 1 if g < 0 else -1))
    for u, v in columns:
        column(H, r, u, v)


def art(H, r, u, v, rot, w, h, seed, y=1.55, frame="th_black", out=0.0):
    """A picture of flat shapes, invented: it hangs with its middle y over the floor at (u, v), seen from the side rot looks to."""
    rng = H.b.rng(f"art {seed}")
    pal = [("#24506e", "#d9a441", "#c8553d", "#ece3d0"), ("#2f6f62", "#e6c36a", "#8a3b52", "#f1ead8"), ("#33364d", "#e27d4f", "#7fb0a8", "#efe6d6"), ("#6b8f3c", "#f0d26b", "#335c81", "#f4efe2"), ("#a23b3b", "#e8b04b", "#3b4f6b", "#eadfcb")][rng.randrange(5)]
    with H.I.frame(r, u, v, rot) as m:
        x, z = w / 2, 0.012 + out
        m.box(frame, -x - 0.03, y - h / 2 - 0.03, out, x + 0.03, y + h / 2 + 0.03, z + 0.012, "-z")
        z += 0.018
        q = lambda a, b, c, d, k, mat: m.quad(mat, (a * x, y + b * h / 2, z + 0.006 * k), (c * x, y + b * h / 2, z + 0.006 * k), (c * x, y + d * h / 2, z + 0.006 * k), (a * x, y + d * h / 2, z + 0.006 * k))
        q(-1, -1, 1, 1, 0, pal[3])
        kind = rng.randrange(4)
        if kind == 0:                                       # fields
            for k in range(3):
                a, b = rng.uniform(-0.85, 0.1), rng.uniform(-0.85, 0.1)
                q(a, b, a + rng.uniform(0.4, 0.8), b + rng.uniform(0.4, 0.8), k + 1, pal[k])
        elif kind == 1:                                     # hills
            for k in range(3):
                t = 0.35 - 0.4 * k
                pts = [(-1, -1), (1, -1), (1, t + rng.uniform(-0.2, 0.2)), (0.3, t + rng.uniform(-0.1, 0.35)), (-0.4, t + rng.uniform(-0.3, 0.1)), (-1, t + rng.uniform(-0.1, 0.2))]
                for i in range(1, 5):
                    m.tri(pal[k], *[(p[0] * x, y + p[1] * h / 2, z + 0.006 * (k + 1)) for p in (pts[0], pts[i], pts[i + 1])])
        elif kind == 2:                                     # discs
            for k in range(3):
                cx, cy, R = rng.uniform(-0.45, 0.45) * x, rng.uniform(-0.45, 0.45) * h / 2, min(x, h / 2) * (0.62 - 0.17 * k)
                p = [(cx + R * math.cos(math.pi * i / 5), y + cy + R * math.sin(math.pi * i / 5), z + 0.006 * (k + 1)) for i in range(10)]
                for i in range(1, 9):
                    m.tri(pal[k], p[0], p[i], p[i + 1])
        else:                                               # bands
            for k in range(6):
                q(-0.9 + 0.3 * k, -0.85, -0.9 + 0.3 * k + rng.uniform(0.1, 0.24), rng.uniform(0.1, 0.9), 1, pal[k % 3])


def great(H):
    I, r, rng = H.I, H.r["great room"], H.b.rng("great room")
    splendour(H, r, [(LINE[1], 9.4), (LINE[2], 9.4)])
    # the red band over the porch's glass, seen from inside too
    H.box(r, "th_red", 3.352, 13.9, 2.98, 3.42, 18.25, 3.36, False)
    H.words(r, "left", 16.1, 3.17, "WELCOME", 0.2, 2.4, "th_letter", 0.07)
    # the desk before its wall of slats
    H.box(r, "th_slats", 4.0, 18.22, 0.1, 9.4, 18.298, 3.4, False)
    for k in range(9):                                     # a pattern of white slats on it, nothing more
        x = 4.5 + 0.55 * k
        H.box(r, "th_baffle", x, 18.19, 1.5 + 0.25 * math.sin(k * 0.9), x + 0.12, 18.22, 2.6 + 0.35 * math.cos(k * 0.7), False)
    I.put(r, "desk_reception", 6.7, 16.55, 0, tint="#e9e7e1", tint2="#cda46c")
    I.put(r, "chair_task", 6.1, 17.35, 0, tint=INK)
    # seats by the glass of the arcade
    for v, t in ((2.3, YELLOW), (4.2, TEAL), (6.4, YELLOW), (8.3, TEAL)):
        I.put(r, "th_armchair", 4.35, v, 90 + rng.uniform(-15, 15), tint=t)
    for v in (3.25, 7.35):
        I.put(r, "th_table_low", 4.4, v, 0)
    # two groups on rugs
    for u, v, rug, sofa, chair in ((9.0, 3.6, "th_rug_teal", GREY, YELLOW), (14.6, 3.6, "th_rug_blue", LEATHER, RED)):
        H.rug(r, u - 2.0, v - 1.9, u + 2.0, v + 1.9, rug, 0.25)
        I.put(r, "sofa_modern", u, v - 1.35, 180, tint=sofa), I.put(r, "sofa_modern", u, v + 1.35, 0, tint=sofa)
        I.put(r, "table_coffee", u, v, 0, tint="#cda46c")
        for s in (-1, 1):
            I.put(r, "th_armchair", u + 1.75 * s, v, 270 if s > 0 else 90, tint=chair)
    # tables between the columns, a long one in the middle
    for u, v in ((6.6, 11.6), (9.3, 13.2), (12.3, 8.6), (15.2, 9.3), (6.6, 8.6)):
        I.put(r, "th_table_round", u, v, 0, tint="#e9e6df"), H.around(r, "th_chair", u, v, 3, 0.78, rng.choice((TEAL, YELLOW, TEAL)), rng.uniform(0, 120))
    for u in (24.9, 26.9):
        for v in (9.6,):
            I.put(r, "th_pouf", u, v, 15, tint=RED if u < 26 else TEAL)
    I.put(r, "th_armchair", 25.9, 8.5, 0, tint=TEAL)
    I.put(r, "th_armchair", 26.6, 17.2, 300, tint=RED), I.put(r, "th_armchair", 21.4, 17.5, 20, tint=GREY)
    for u, v in ((3.95, 10.4), (18.2, 1.0), (27.0, 16.0), (13.2, 17.7), (3.95, 1.0)):
        I.put(r, "plant_floor", u, v, rng.uniform(0, 360))
    for u in every(6, 26.5, 3.06):
        for v in (4.8, 12.4 if u < 12 or u > 24 else None, 16.9):
            if v and r.holds((u, v)):
                I.ceil_put(r, "th_globe", u, v), I.light(r, u, v, HIGH - 1.4, 1.5)
    for wall, at, w, h, k in (("right", 9.5, 1.5, 1.1, 1), ("back", 15.2, 1.6, 1.1, 2), ("back", 18.0, 1.2, 1.2, 3), ("back", 21.2, 1.6, 1.1, 4)):
        hang(H, r, wall, at, w, h, k)
    I.wall_put(r, "bin_recycling", "back", 26.4, off=0.25), I.put(r, "bin_recycling", 13.2, 1.0, 180)
    H.fittings(r, ("extinguisher", "back", 13.6), ("exit_wall", "back", 13.2))
    I.sign(r, "back", 25.75, 2.0, 0.5, 0.16, "LIFT", mat="th_ink", board=None)


def hang(H, r, wall, at, w, h, seed, y=1.6, frame="th_black"):
    e, t = H.I._on_wall(r, wall, at)
    a, b, L, d, n = r.edge(e)
    art(H, r, a[0] + d[0] * t + n[0] * 0.003, a[1] + d[1] * t + n[1] * 0.003, math.degrees(math.atan2(n[0], -n[1])), w, h, f"{r.name} {seed}", y, frame)


def gathering(H):
    I, r = H.I, H.r["gathering room"]
    splendour(H, r)
    u, v = 23.4, 3.6
    # a table with six unequal sides: nobody sits at its head
    ring = [(u - 1.35, v - 0.25), (u - 0.55, v - 0.95), (u + 0.75, v - 0.85), (u + 1.35, v + 0.1), (u + 0.6, v + 0.9), (u - 0.8, v + 0.8)]
    m = r.trim
    m.prism("th_oak", [Z(p, 0)[::2] for p in ring], 0.70, 0.74)
    m.prism("th_black", [Z((u + (p[0] - u) * 0.3, v + (p[1] - v) * 0.3), 0)[::2] for p in ring], 0.0, 0.70)
    I.solid(r, ring, 0, 0.74)
    for i in range(6):
        a, b = ring[i], ring[(i + 1) % 6]
        c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        L = math.dist(c, (u, v))
        o = ((c[0] - u) / L, (c[1] - v) / L)
        I.put(r, "th_chair", c[0] + o[0] * 0.42, c[1] + o[1] * 0.42, math.degrees(math.atan2(-o[0], o[1])), tint=(TEAL, YELLOW)[i % 2])
    # the bench in the corner, felt panels over it
    for box in ((26.95, 1.4, 27.58, 6.2),):
        H.box(r, "th_oak", box[0], box[1], 0, box[2], box[3], 0.36), H.box(r, "th_felt", box[0], box[1], 0.36, box[2], box[3], 0.45)
    for k in range(8):
        H.box(r, ("th_felt", "th_felt_warm", "th_teal")[(k * 2) % 3], 27.54, 1.4 + 0.6 * k, 0.55 + 0.1, 27.597, 1.98 + 0.6 * k, 2.1, False)
    I.put(r, "th_table_low", 26.1, 3.2, 90)
    for a, b, t in ((25.75, 1.5, RED), (20.0, 1.5, TEAL), (20.6, 1.15, YELLOW), (26.1, 5.6, YELLOW)):
        I.put(r, "th_pouf", a, b, 20, tint=t)
    I.wall_put(r, "credenza", "left", 4.4, tint="#cda46c"), hang(H, r, "left", 4.4, 1.5, 1.0, 1, 1.75)
    I.put(r, "plant_floor", 19.4, 0.95, 0)
    for k, (a, b, t) in enumerate(((22.7, 3.3, "#4f9aa0"), (23.4, 3.9, "#d9a43c"), (24.1, 3.4, "#b8574a"))):
        I.ceil_put(r, "th_drop", a, b, tint=t)
    I.light(r, u, v, 3.2, 1.8), I.light(r, 26.0, 3.5, 3.2, 1.0), I.light(r, 20.4, 3.5, 3.2, 1.0)
    I.wall_put(r, "switch", "left", 6.3)


def events(H):
    I, r = H.I, H.r["event space"]
    splendour(H, r, [(LINE[4], 9.4)])
    # the stage at the far end, slats behind it, the screen let down, two large monitors
    I.platform(r, (42.7, 4.6, 46.1, 14.2), 0.45, "th_oak_step", "th_slats")
    for v in (5.0, 12.7):
        I.steps(r, (41.95, v, 42.7, v + 1.1), 0, 0.45, up="right", mat="th_oak_step")
    H.box(r, "th_slats", 46.0, 6.0, 0.45, 46.098, V1 - 0.02, 3.6, False), H.box(r, "th_slats", 34.8, 18.2, 0.1, 45.99, 18.298, 3.6, False)
    with I.on_wall(r, "right", 9.4) as m:
        m.box("th_white", -2.15, 4.05, 0.10, 2.15, 4.22, 0.30, "-z"), m.sheet("th_black", (-2.1, 1.35, 0.2), (2.1, 1.35, 0.2), (2.1, 4.05, 0.2), (-2.1, 4.05, 0.2)), m.quad("th_screen_pale", (-2.0, 1.45, 0.212), (2.0, 1.45, 0.212), (2.0, 3.85, 0.212), (-2.0, 3.85, 0.212))
        m.quad("th_teal", (-1.75, 3.1, 0.222), (0.9, 3.1, 0.222), (0.9, 3.5, 0.222), (-1.75, 3.5, 0.222)), I._letters(m, "OPEN EVENING", -0.42, 3.3, 0.222, 2.3, 0.2, 0.01, mat="th_letter")
        for k in range(3):
            m.quad("th_grey", (-1.75, 2.7 - 0.3 * k, 0.222), (1.1 - 0.5 * k, 2.7 - 0.3 * k, 0.222), (1.1 - 0.5 * k, 2.78 - 0.3 * k, 0.222), (-1.75, 2.78 - 0.3 * k, 0.222))
        for s in (-1, 1):
            m.box("th_black", s * 3.75 - 1.02, 1.5, 0.1, s * 3.75 + 1.02, 2.68, 0.16, "-z"), m.quad("th_screen", (s * 3.75 - 0.98, 1.54, 0.168), (s * 3.75 + 0.98, 1.54, 0.168), (s * 3.75 + 0.98, 2.64, 0.168), (s * 3.75 - 0.98, 2.64, 0.168))
    I.put(r, "lectern", 43.7, 6.0, 270, y=0.45)
    for v in (8.4, 9.4, 10.4):
        I.put(r, "th_armchair", 44.4, v, 270, y=0.45, tint=TEAL if v != 9.4 else YELLOW)
    # ten rows of sixteen
    for k in range(10):
        u = 32.0 + 0.95 * k
        for v0 in (4.35, 10.55):
            for j in range(8):
                I.put(r, "th_chair_event", u, v0 + 0.55 * j, 90, tint=INK if k % 2 else "#454a54")
    for u in (29.3, 40.0, 44.5):
        I.put(r, "plant_floor", u if u > 30 else 28.3, 1.0 if u > 30 else 17.7, 40)
    for u in (36.6, 39.2):
        I.put(r, "table_high", u, 1.9, 0, tint="#cda46c")
    for u in every(29, 45.5, 3.06):
        for v in (5.0, 14.2):
            I.ceil_put(r, "th_globe", u, v), I.light(r, u, v, HIGH - 1.4, 1.5)
    for u in (39.8, 41.2):
        I.ceil_put(r, "track_spots", u, 9.4, 90)
    hang(H, r, "left", 9.2, 1.7, 1.2, 1, 1.75)
    H.fittings(r, ("extinguisher", "left", 11.7), ("exit_wall", "left", 16.2), ("switch", "left", 12.0))


def gallery(H):
    I, r = H.I, H.r["gallery"]
    splendour(H, r, [(LINE[6], 9.4), (LINE[7] + 0.35, 9.4)])
    n = 0
    # white walls that can be moved, pictures on both their sides
    for u, v, w, along in ((50.6, 5.2, 4.6, True), (60.2, 5.4, 4.6, True), (51.4, 13.6, 4.8, True), (59.8, 13.0, 4.6, False), (66.6, 13.4, 4.4, False)):
        t = 0.18
        a, c = (w / 2, t) if along else (t, w / 2)
        H.box(r, "th_white", u - a, v - c, 0, u + a, v + c, 3.0)
        for s in (-1, 1):
            for k in range(3):
                x, n = (k - 1) * w * 0.31, n + 1
                p = (u + x, v + s * (t + 0.004)) if along else (u + s * (t + 0.004), v + x)
                art(H, r, *p, (0 if s < 0 else 180) if along else (90 if s > 0 else 270), (0.85, 1.05, 0.75)[k], (1.15, 0.85, 1.0)[(k + n) % 3], f"wall {n}", 1.6)
    for k, u in enumerate(every(47.0, 53.6, 2.2)):
        hang(H, r, "back", u, 1.3, (1.0, 1.4, 1.1)[k % 3], 40 + k, 1.7)
    for k, u in enumerate(every(57.6, 73.0, 2.6)):
        hang(H, r, "back", u, 1.5, (1.4, 1.0, 1.2)[k % 3], 50 + k, 1.7)
    for k, v in enumerate((9.4, 12.0, 15.6)):
        hang(H, r, "right", v, 1.4, 1.2, 60 + k, 1.7)
    for k, v in enumerate((8.0, 11.0, 14.0, 16.6)):
        hang(H, r, "left", v, 1.6, (1.1, 1.4)[k % 2], 70 + k, 1.7)
    for k, u in enumerate((66.4, 69.4, 72.0)):
        hang(H, r, "front", u, 1.3, 1.3, 80 + k, 1.7)
    for u, v, t in ((48.4, 9.6, 0), (58.0, 9.4, 0), (63.2, 15.6, 90), (70.4, 13.0, 90)):
        I.put(r, "th_vitrine", u, v, t)
    for u, v, t in ((52.2, 9.4, 0), (63.4, 11.2, 0), (69.0, 10.4, 90), (56.6, 3.4, 90)):
        I.put(r, "bench_wood", u, v, t, tint="#3c3a3a")
    # one piece that stands free: rings on a rod, invented
    with I.frame(r, 70.6, 16.0) as m:
        m.box("th_white", -0.4, 0, -0.4, 0.4, 0.6, 0.4, "-y")
        for k, c in enumerate(("#c8553d", "#d9a441", "#2f6f62", "#24506e")):
            m.box(c, -0.28 + 0.05 * k, 0.6 + 0.32 * k, -0.28 + 0.06 * (k % 2), 0.28 - 0.04 * k, 0.9 + 0.32 * k, 0.2)
    I.solid(r, (70.2, 15.6, 71.0, 16.4), 0, 1.9)
    I.put(r, "desk_reception", 53.0, 16.4, 90, tint="#e9e7e1", tint2="#4a4c50")
    I.put(r, "chair_task", 52.1, 16.4, 90, tint=INK)
    for u in every(47.5, 72.8, 3.06):
        for v in (4.6, 15.2):
            if r.holds((u, v)):
                I.ceil_put(r, "th_globe", u, v), I.light(r, u, v, HIGH - 1.4, 1.35)
    for u in every(48, 72, 3.4):
        for v in (2.6, 7.6, 11.6, 16.4):
            if r.holds((u, v)):
                I.ceil_put(r, "track_spots", u, v, 0, drop=0.3 if 9 < v < 9.8 else 0)
    H.fittings(r, ("extinguisher", "left", 5.6), ("exit_wall", "left", 5.9), ("switch", "left", 5.35))
    for u, v in ((47.0, 17.6), (63.8, 1.0)):
        I.put(r, "plant_floor", u, v, 0)


def corridor(H):
    I, r = H.I, H.r["corridor"]
    H.flat(r, "th_mat", (0.5, 21.6, 2.9, 24.6)), H.flat(r, "th_mat", (71.6, 20.6, 73.5, 22.4))
    for k, u in enumerate(every(1.5, 73, 2.75)):            # lines of light, slanting from wall to wall
        I.ceil_put(r, "th_line", u, 22.3, 35 if k % 2 else -35)
        if k % 2 == 0:
            I.light(r, u, 22.3, LOW - 0.4, 1.35)
    for u in (3.5, 7.0, 10.5):
        I.ceil_put(r, "th_line", u, 25.4, 0)
    I.light(r, 6.0, 25.2, LOW - 0.4, 1.2)
    for u in (3.5, 7.0):
        I.ceil_put(r, "th_line", u, 19.6, 0)
    I.put(r, "bench_wood", 7.4, 18.9, 180, tint="#cda46c"), I.put(r, "plant_floor", 1.0, 19.0, 0)
    busy = [(9.4, 12.9), (28.3, 31.9), (53.7, 57.3)]
    for k, u in enumerate(every(3.0, 72.0, 3.1)):
        if not any(a - 0.8 < u < c + 0.8 for a, c in busy):
            hang(H, r, "front", u, 1.5, 1.0, k, 1.6)
    for k, u in enumerate((19.0, 21.6, 29.4, 36.2, 45.5, 52.6, 60.2, 67.3)):
        hang(H, r, "back", u, 1.5, 1.0, 30 + k, 1.6)
    for k, u in enumerate((4.6, 8.4)):
        hang(H, r, "back", u, 1.7, 1.1, 90 + k, 1.75)
    # words over the ways off it
    for u, text, w in ((11.15, "COMMON ROOM", 2.3), (30.1, "EVENTS", 1.4), (55.5, "GALLERY", 1.6)):
        H.words(r, "front", u, 3.13, text, 0.15, w)
    for u, text in ((14.5, "STAIRS"), (24.2, "122"), (26.8, "READING"), (33.4, "WC"), (10.6, "KITCHEN")):
        H.words(r, "back", u, 2.36, text, 0.10, 0.9)
    for u, v, t in ((5.2, 26.1, 0), (8.0, 26.1, 0)):
        I.put(r, "bench_wood", u, v, t, tint="#cda46c")
    I.put(r, "plant_floor", 6.6, 26.1, 0), I.put(r, "plant_floor", 1.0, 26.0, 0), I.put(r, "plant_floor", 73.0, 23.6, 0)
    I.wall_put(r, "bin_recycling", "back", 17.4, off=0.25), I.wall_put(r, "fountain", "back", 39.4)
    H.fittings(r, ("extinguisher", "back", 31.5), ("extinguisher", "back", 58.4), ("exit_wall", "back", 2.6), ("exit_wall", "right", 23.0))


def rooms(H):
    I, R = H.I, H.r
    r = R["porch"]
    I.ceil_put(r, "th_dot", 1.2, 16.1), I.ceil_put(r, "th_dot", 2.4, 16.1), I.light(r, 1.8, 16.1, 2.5, 1.2)
    r = R["old vestibule"]
    I.ceil_put(r, "th_dot", 32.47, 1.6)
    I.light(r, 32.47, 1.6, 2.7, 1.2)
    r = R["stair hall 1"]
    I.ceil_put(r, "th_dot", 14.5, 25.2), I.light(r, 14.5, 25.2, 3.4, 1.2), I.light(r, 15.9, 29.5, 3.4, 0.9)
    H.words(r, "right", 26.5, 1.75, "FLOOR 1", 0.16, 1.0), I.wall_put(r, "extinguisher", "right", 25.0)

    r, rng = R["classroom 122"], H.b.rng("classroom 122")
    I.wall_put(r, "blackboard", "left", 28.2)
    I.put(r, "desk_teacher", 18.1, 26.2, 270, tint="#6b4a34"), I.put(r, "chair_task", 17.4, 26.2, 90, tint=INK)
    for u in (19.6, 21.2, 22.8, 24.4):
        for v in (28.0, 30.4) if u > 24 else (26.4, 28.4, 30.4):
            I.put(r, "th_table_class", u, v, 90, tint="#e8e6e0")
            for s in (-0.38, 0.38):
                I.put(r, "th_chair", u + 0.62, v + s, 270, tint="#8a3038")
    for u in (18.2, 20.9, 23.6):
        for v in (26.4, 29.8):
            I.ceil_put(r, "troffer", u, v), I.light(r, u, v, LOW - 0.4, 0.9)
    H.box(r, "th_oak", 16.46, 31.96, 0.86, 25.48, 31.998, 1.0, False)
    I.wall_put(r, "clock_wall", "right", 27.0), I.wall_put(r, "switch", "front", 23.3), hang(H, r, "back", 21.0, 1.4, 0.9, 1, 1.75)

    r = R["recipe library"]
    for v in (26.2, 28.0, 29.8):
        I.wall_put(r, "bookcase_wide", "right", v, tint="#cfc6b2"), I.wall_put(r, "bookcase_wide", "left", v, tint="#cfc6b2")
    for v in (26.7, 28.92):
        I.put(r, "table_conference_small", 29.0, v, 90, tint="#dedbd3")
        for s in (-1, 1):
            for d in (-0.45, 0.45):
                I.put(r, "th_chair_meet", 29.0 + 1.0 * s, v + d, 270 if s > 0 else 90, tint=INK)
    I.wall_put(r, "tv_wall", "back", 29.0), I.wall_put(r, "clock_wall", "front", 29.6), I.wall_put(r, "switch", "front", 27.7)
    for u in (27.6, 30.4):
        for v in (26.6, 29.4):
            I.ceil_put(r, "troffer", u, v), I.light(r, u, v, LOW - 0.4, 0.8)
    wash(H, "wash room 1")

    # the teaching kitchen: a long counter one watches from rows of tables
    r = R["teaching kitchen"]
    u0, v0, u1, v1 = r.rect
    for u in (3.0, 7.4):
        I.wall_put(r, "kitchen_run", "back", u, tint="#b9bcbe", tint2="#4a4c50") if u > 5 else I.wall_put(r, "cooker", "back", u - 0.9)
    I.wall_put(r, "hood", "back", 2.1), I.wall_put(r, "fridge", "back", 3.4), I.wall_put(r, "fridge", "back", 4.3)
    H.box(r, "th_oak", 2.6, 33.5, 0.08, 9.2, 34.3, 0.88), H.box(r, "th_granite", 2.5, 33.4, 0.88, 9.3, 34.45, 0.92)
    H.box(r, "th_red", 2.2, 33.2, 2.55, 9.6, 34.6, 2.75, False)
    for u in (3.6, 5.9, 8.2):
        I.ceil_put(r, "th_dot", u, 33.0), I.light(r, u, 33.9, 2.3, 0.9)
    for u, part in ((3.4, "fruit_bowl"), (6.6, "cooktop_pan"), (8.4, "toaster")):
        I.put(r, part, u, 33.95, 0, y=0.92, loose=True)
    for v in (28.6, 30.2, 31.8):
        for u in (2.2, 4.1, 7.2, 9.1):
            I.put(r, "th_table_class", u, v, 0, tint="#c9bda6")
            for s in (-0.38, 0.38):
                I.put(r, "th_chair", u + s, v - 0.62, 180, tint="#5e3f4a")
    for u in every(0.6, 12.4, 2.9):
        for v in (28.4, 31.0):
            I.ceil_put(r, "th_dot", u, v), I.light(r, u, v, LOW - 0.4, 0.8)
    for k, v in enumerate((29.0, 30.8, 32.6)):
        hang(H, r, "right", v, 0.8, 0.8, k, 1.6)
    I.wall_put(r, "tv_wall", "right", 34.6), I.wall_put(r, "clock_wall", "front", 6.0), I.wall_put(r, "switch", "front", 9.7), I.wall_put(r, "extinguisher", "front", 11.6)


def wash(H, name):
    I, r = H.I, H.r[name]
    u0, v0, u1, v1 = r.rect
    for k in range(3):
        I.wall_put(r, "wc_stall_end" if k == 2 else "wc_stall", "back", u0 + 0.62 + 0.95 * k)
    I.wall_put(r, "basins_pair", "right", (v0 + v1) / 2), I.wall_put(r, "hand_dryer", "right", v0 + 0.6)
    for u in (u0 + 1.3, u1 - 1.3):
        for v in (v0 + 1.2, v1 - 1.6):
            I.ceil_put(r, "th_dot", u, v)
    I.light(r, (u0 + u1) / 2, (v0 + v1) / 2, r.h - 0.4, 1.5)


def build(H):
    great(H), gathering(H), events(H), gallery(H), corridor(H), rooms(H)
