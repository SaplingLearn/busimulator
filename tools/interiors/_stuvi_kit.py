"""What stands in the two student villages: seats, tables, columns, lamps, the market's shelves, the furniture of the flats.

Drawn after photographs the university publishes, looked at only (refs/survey/stuvi-inside.md). No names, no brands: the goods are
plain bags and boxes, the words on the signs generic.
"""
import math

from ._materials import M

MAPLE, TOP = "sv_maple", "sv_maple_light"
GOODS = ("#C23B32", "#E0A52C", "#3E7A4C", "#2F5C94", "#D86A2C", "#7A3F7C", "#E8DDC4", "#4C9AA8", "#8C2F3A", "#F0C53C")

METAL = ("#5F6568", "#C9CDCE", "#8A9093", "#E4E6E6", "#747A7D", "#A9AEB0", "#D6D9DA")    # polished steel, stripe by stripe

MATERIALS = {
    "sv_maple": M("#D09A5C", "wood", gloss=0.2), "sv_maple_light": M("#DDB37C", "wood", gloss=0.25), "sv_maple_floor": M("#D9B27A", "herringbone", 0.075, 0.07, 0.42),
    "sv_inlay": M("#33241C", gloss=0.35), "sv_wine": M("#552A2E", "carpet"), "sv_checker": M("#66332F", "checker", 0.3, 0.16), "sv_plaid": M("#7F7D76", "checker", 0.3, 0.1), "sv_carpet_brown": M("#6E5F50", "carpet"), "sv_carpet_grey": M("#76777A", "carpet"),
    "sv_cream": M("#EBE1C8", "plaster"), "sv_panel": M("#CDBFA3", "tile", 1.05, 0.02), "sv_coffer": M("#F3F0E6", "grid", 0.62), "sv_soffit": M("#F0EBDC", "plaster"),
    "sv_tile_market": M("#C9B5A2", "tile_brick", 0.3, 0.08, 0.3), "sv_grid_grey": M("#B9B8B2", "grid", 0.62), "sv_yellow": M("#DFA32C", "plaster"), "sv_tile_gloss": M("#DAD3C2", "tile", 0.15, 0.03, 0.55),
    "sv_navy": M("#25324C"), "sv_slate": M("#33363B", gloss=0.1), "sv_teal": M("#2A7F78", gloss=0.2), "sv_greywood": M("#9A9288", "wood", gloss=0.12), "sv_bath_tile": M("#E9E7DF", "tile", 0.1, 0.03, 0.4),
    "sv_bath_dot": M("#2B3A5E", gloss=0.4), "sv_oak_door": M("#C8904F", "wood", gloss=0.2), "sv_laundry_tile": M("#D8D3C6", "tile", 0.3, 0.05, 0.3), "sv_laundry_grey": M("#A6A39A", "tile", 0.3, 0.05, 0.3), "sv_flower": M("#D8642C"), "sv_bark": M("#7A6248"), "sv_white": M("#F1F0EB", gloss=0.35),
    "sv_top_beige": M("#C9B690", gloss=0.25), "sv_orange": M("#D9642E"), "sv_leaf": M("#3F6B35"), "sv_leaf_pale": M("#6F9450"), "sv_door_white": M("#F2F1EC", gloss=0.4),
}


def _legs(p, mat, x, z, h, t=0.05, y0=0.0):
    for i in (-1, 1):
        for j in (-1, 1):
            p.box(mat, i * x - t / 2, y0, j * z - t / 2, i * x + t / 2, h, j * z + t / 2, "+y")


def _easy(p, w):
    """An armchair or a sofa: grey cloth, arms that slope, short feet of maple."""
    f, x = "fabric_tint", w / 2
    p.tint(f)
    n = max(1, round((w - 0.24) / 0.56))
    p.box(f, -x + 0.02, 0.15, -0.36, x - 0.02, 0.31, 0.36)
    for k in range(n):
        a = -x + 0.13 + (w - 0.26) * k / n
        p.box(f, a + 0.006, 0.31, -0.22, a + (w - 0.26) / n - 0.006, 0.45, 0.385, "-y")
    with p.at(0, 0.31, -0.25, rx=-9):
        p.box(f, -x + 0.05, 0, -0.14, x - 0.05, 0.53, 0.02, "-y")
    for s in (-1, 1):
        a, b = sorted((s * x, s * (x - 0.13)))
        p.quad(f, (a, 0.64, -0.36), (a, 0.56, 0.36), (b, 0.56, 0.36), (b, 0.64, -0.36))
        for q, m in ((a, 1), (b, -1)):
            c = [(q, 0.18, -0.36), (q, 0.18, 0.36), (q, 0.56, 0.36), (q, 0.64, -0.36)]
            p.quad(f, *(c if m > 0 else c[::-1]))
        p.quad(f, (a, 0.18, 0.36), (b, 0.18, 0.36), (b, 0.56, 0.36), (a, 0.56, 0.36))
        p.quad(f, (b, 0.18, -0.36), (a, 0.18, -0.36), (a, 0.64, -0.36), (b, 0.64, -0.36))
    _legs(p, MAPLE, x - 0.08, 0.3, 0.16, 0.055)
    p.solid(-x, -0.4, x, 0.38, 0.8)


def _round_top(p, r, y, top, rim, n):
    p.cyl(rim, 0, 0, y - 0.035, y - 0.002, r, n=n)
    p.cyl(top, 0, 0, y - 0.002, y, r - 0.035, n=n)


def _goods(p, x0, x1, y, z, h, n, k, out=1):
    """A row of bags on a shelf, seen from its front (out: +1 looks to +z): blown up in the middle, pinched above; now and then a box."""
    w = (x1 - x0) / n
    face = lambda c, *q: p.quad(c, *(q if out > 0 else q[::-1]))
    for i in range(n):
        c, a = GOODS[(k * 7 + i // 2 * 3) % len(GOODS)], x0 + w * i
        t = h * (0.86 + 0.14 * ((i * 5 + k * 3) % 4) / 3)
        b, m, u = z - 0.03 * out, z + 0.012 * out, z - 0.06 * out
        if (i // 2 + k) % 3 == 2:                            # boxes: a plain front with a stripe
            face(c, (a + 0.006, y, z), (a + w - 0.006, y, z), (a + w - 0.006, y + t * 0.8, z), (a + 0.006, y + t * 0.8, z))
            face("#F1EBDD", (a + 0.03, y + t * 0.3, z + 0.001 * out), (a + w - 0.03, y + t * 0.3, z + 0.001 * out), (a + w - 0.03, y + t * 0.5, z + 0.001 * out), (a + 0.03, y + t * 0.5, z + 0.001 * out))
            continue
        face(c, (a + 0.02, y, b), (a + w - 0.02, y, b), (a + w - 0.004, y + t * 0.42, m), (a + 0.004, y + t * 0.42, m))
        face(c, (a + 0.004, y + t * 0.42, m), (a + w - 0.004, y + t * 0.42, m), (a + w - 0.03, y + t, u), (a + 0.03, y + t, u))
        if i % 2 == 0:
            face("#F1EBDD", (a + 0.045, y + t * 0.46, m), (a + w - 0.045, y + t * 0.46, m), (a + w - 0.05, y + t * 0.72, m - 0.031 * out), (a + 0.05, y + t * 0.72, m - 0.031 * out))


def parts(K):
    # ---- seats and tables of the lobbies ------------------------------------------------------------------------
    _easy(K.part("sv_armchair", tags="seat"), 0.80)
    _easy(K.part("sv_sofa_two", tags="seat"), 1.40)
    _easy(K.part("sv_sofa_three", tags="seat"), 1.96)
    for name, w, d, h in (("sv_table_side", 0.60, 0.60, 0.54), ("sv_table_low", 1.10, 0.62, 0.43)):
        p = K.part(name, tags="table")
        p.box(TOP, -w / 2, h - 0.035, -d / 2, w / 2, h, d / 2)
        p.box(MAPLE, -w / 2 + 0.04, h - 0.1, -d / 2 + 0.04, w / 2 - 0.04, h - 0.035, d / 2 - 0.04, "+y")
        _legs(p, MAPLE, w / 2 - 0.05, d / 2 - 0.05, h - 0.1, 0.05)
        p.solid(-w / 2, -d / 2, w / 2, d / 2, h)
    p = K.part("sv_chair_oval", tags="seat")                  # meeting rooms, the top floor: a round back on a black frame
    p.tint("fabric_tint")
    p.box("fabric_tint", -0.24, 0.42, -0.2, 0.24, 0.47, 0.25)
    with p.at(0, 0.5, -0.22, rx=-10):
        p.slab("fabric_tint", [(0.25 * math.cos(math.pi * k / 5), 0.2 + 0.19 * math.sin(math.pi * k / 5)) for k in range(10)], -0.025, 0.025)
    for s in (-1, 1):
        for z in (-0.2, 0.22):
            p.box("plastic_black", s * 0.27 - 0.013, 0, z - 0.013, s * 0.27 + 0.013, 0.66 if z > 0 else 0.7, z + 0.013)
        p.box("plastic_black", s * 0.27 - 0.022, 0.655, -0.2, s * 0.27 + 0.022, 0.68, 0.24)
    p.solid(-0.29, -0.26, 0.29, 0.26, 0.85)
    p = K.part("sv_chair_slat", tags="seat")                  # the chairs of the flats, maple
    p.box(TOP, -0.21, 0.42, -0.2, 0.21, 0.46, 0.22)
    for s in (-1, 1):
        p.box(MAPLE, s * 0.19 - 0.018, 0, 0.18, s * 0.19 + 0.018, 0.42, 0.216)
        with p.at(s * 0.19, 0, -0.18, rx=-5):
            p.box(MAPLE, -0.018, 0, -0.018, 0.018, 0.88, 0.018)
    for y in (0.58, 0.7, 0.8):
        p.box(MAPLE, -0.18, y, -0.262 + (0.8 - y) * 0.08, 0.18, y + 0.06, -0.245 + (0.8 - y) * 0.08)
    p.solid(-0.21, -0.26, 0.21, 0.23, 0.86)
    for name, r, top, n in (("sv_table_round", 0.56, "#D9D6CE", 14), ("sv_table_cafe", 0.38, "#D9D6CE", 12), ("sv_table_feast", 0.90, "sv_top_beige", 18)):
        p = K.part(name, tags="table")
        _round_top(p, r, 0.745, top, MAPLE if r < 0.8 else "plastic_black", n)
        if r < 0.8:
            p.cyl("plastic_black", 0, 0, 0.02, 0.71, 0.045, n=8, caps=False)
            p.cyl("plastic_black", 0, 0, 0, 0.035, r * 0.55, n=10)
        else:
            for s in (-1, 1):
                p.box("plastic_black", s * 0.42 - 0.02, 0.03, -0.02, s * 0.42 + 0.02, 0.71, 0.02, "+y-y")
                p.box("plastic_black", s * 0.42 - 0.02, 0, -0.42, s * 0.42 + 0.02, 0.03, 0.42)
        p.solid(-r * 0.8, -r * 0.8, r * 0.8, r * 0.8, 0.75)
    p = K.part("sv_table_train", tags="table")                # the meeting room's: white top, black feet
    p.box("laminate_white", -0.76, 0.71, -0.3, 0.76, 0.74, 0.3)
    for s in (-1, 1):
        p.box("plastic_black", s * 0.58 - 0.025, 0.04, -0.03, s * 0.58 + 0.025, 0.71, 0.03, "+y-y")
        p.box("plastic_black", s * 0.58 - 0.025, 0, -0.27, s * 0.58 + 0.025, 0.04, 0.27)
    p.solid(-0.76, -0.3, 0.76, 0.3, 0.74)
    p = K.part("sv_table_work", tags="table")                 # four sit round it: the lower lobby, the study rooms
    p.box(TOP, -0.8, 0.71, -0.45, 0.8, 0.745, 0.45)
    p.box(MAPLE, -0.74, 0.62, -0.39, 0.74, 0.71, 0.39, "+y")
    _legs(p, MAPLE, 0.7, 0.36, 0.62, 0.065)
    p.solid(-0.8, -0.45, 0.8, 0.45, 0.745)

    # ---- the house itself --------------------------------------------------------------------------------------------
    for name, r, h, skin, foot in (("sv_column", 0.44, 3.9, "sv_white", MAPLE), ("sv_column_market", 0.40, 3.5, "sv_white", "trim_grey"), ("sv_column_top", 0.36, 3.5, "#EFE6CB", "trim_grey")):
        p = K.part(name, tags="structure")
        for q, n in ((p, 18), (p.far, 9)):
            q.cyl(skin, 0, 0, 0.22, h, r, n=n, caps=False)
            q.cyl(foot, 0, 0, 0, 0.22, r + 0.03, n=n)
            for y in (() if name.endswith("top") else (0.98, 1.06, 2.42, 2.50) if h < 5 else (1.6, 3.2, 4.8)):
                q.cyl("#8D8576", 0, 0, y, y + 0.018, r + 0.006, n=n, caps=False)
        p.solid(-r, -r, r, r, h)
    p = K.part("sv_bowl", mount="ceiling", tags="lamp")
    for q, n in ((p, 14), (p.far, 7)):
        q.lathe("lamp_warm", 0, 0, [(0.10, -0.74), (0.34, -0.69), (0.52, -0.58), (0.56, -0.50)], n=n)
        q.cyl("#6E5A42", 0, 0, -0.515, -0.485, 0.575, n=n, caps=False)
        for k in range(3):
            a = 2 * math.pi * k / 3
            q.rod("#6E5A42", (0.5 * math.cos(a), -0.5, 0.5 * math.sin(a)), (0.05 * math.cos(a), -0.02, 0.05 * math.sin(a)), 0.008, 4)
        q.cyl("#6E5A42", 0, 0, -0.03, 0, 0.09, n=8)
    p.light(0, -0.55, 0, 2.4)
    p = K.part("sv_sconce", mount="wall", tags="lamp")
    p.box("lamp_warm", -0.09, 1.72, 0, 0.09, 2.28, 0.10, "-z")
    for y in (1.70, 1.83, 1.96, 2.09, 2.22, 2.28):
        p.box("sv_white", -0.105, y, 0, 0.105, y + 0.025, 0.115, "-z")
    p.light(0, 2.0, 0.2, 0.45)
    p = K.part("sv_plant_low", tags="plant")                  # broad leaves with a pale rim in a black pot
    p.tint("paint_tint")
    p.cyl("paint_tint", 0, 0, 0, 0.42, 0.22, 0.29, n=10)
    p.cyl("soil", 0, 0, 0.40, 0.421, 0.26, n=10)
    for k in range(15):
        a, t = k * 2.4, 0.35 + 0.65 * k / 14
        L, up = 0.20 + 0.26 * t, 0.62 - 0.30 * t
        c, s = math.cos(a), math.sin(a)
        at = lambda r, w, y: (c * r - s * w, y, s * r + c * w)
        A, B, C, D, E = at(0.03, 0, 0.42), at(L * 0.6, 0.11, 0.44 + up * 0.85), at(L * 0.6, -0.11, 0.44 + up * 0.85), at(L * 1.15, 0, 0.40 + up * 0.75), at(L * 0.62, 0, 0.47 + up * 0.85)
        for m, tri in (("sv_leaf", (A, B, E)), ("sv_leaf", (A, E, C)), ("sv_leaf_pale" if k % 3 == 0 else "sv_leaf", (B, D, E)), ("sv_leaf", (E, D, C))):
            p.tri(m, *tri), p.tri(m, *tri[::-1])
    p.far.cyl("paint_tint", 0, 0, 0, 0.42, 0.22, 0.29, n=6)
    p.far.cyl("sv_leaf", 0, 0, 0.45, 0.9, 0.42, 0.2, n=6)
    p.solid(-0.28, -0.28, 0.28, 0.28, 0.9)
    p = K.part("sv_dracaena", tags="plant")                   # as tall as a man: canes with tufts of long narrow leaves
    p.tint("paint_tint")
    p.cyl("paint_tint", 0, 0, 0, 0.44, 0.23, 0.30, n=10)
    p.cyl("soil", 0, 0, 0.42, 0.441, 0.27, n=10)
    for j, (x, z, y) in enumerate(((0.0, 0.05, 2.0), (0.12, -0.06, 1.55), (-0.11, -0.05, 1.15))):
        p.cyl("sv_bark", x, z, 0.42, y, 0.022, n=5)
        for k in range(16):
            a, up = k * 2.4 + j, 0.55 - 1.0 * (k % 8) / 8
            L, c, s = 0.42, math.cos(a), math.sin(a)
            at = lambda r, w, h: (x + c * r - s * w, y + h, z + s * r + c * w)
            A, B, C, D = at(0.0, 0, -0.02), at(L * 0.45, 0.022, 0.12 + up * 0.36), at(L * 0.45, -0.022, 0.12 + up * 0.36), at(L, 0, up * 0.55)
            m = "sv_leaf" if k % 3 else "sv_leaf_pale"
            p.quad(m, A, B, D, C), p.quad(m, C, D, B, A)
        p.far.cyl("sv_leaf", x, z, y - 0.15, y + 0.3, 0.30, 0.12, n=6)
    p.far.cyl("paint_tint", 0, 0, 0, 0.44, 0.23, 0.30, n=6)
    p.far.cyl("sv_bark", 0, 0.05, 0.44, 2.0, 0.03, n=4)
    p.solid(-0.29, -0.29, 0.29, 0.29, 2.2)
    p = K.part("sv_flower_bed", tags="plant")                 # a box of flowers before the window at the head of the stair
    p.box("sv_maple", -1.25, 0, -0.17, 1.25, 0.34, 0.17)
    for k in range(22):
        x, z, h = -1.12 + 0.107 * k, 0.07 * math.sin(k * 2.3), 0.52 + 0.13 * math.sin(k * 1.7)
        for a in (0.4, 1.6, 2.7):
            c, s = 0.16 * math.cos(a + k), 0.16 * math.sin(a + k) * 0.7
            for q in (((x - c, 0.34, z - s), (x + c, 0.34, z + s), (x + c * 1.2, h, z + s * 1.2), (x - c * 1.2, h, z - s * 1.2)),):
                p.quad("sv_leaf", *q), p.quad("sv_leaf", *q[::-1])
        if k % 2:
            p.cyl("sv_flower", x, z + 0.05, h - 0.05, h + 0.06, 0.05, 0.02, n=5)
    p.solid(-1.25, -0.17, 1.25, 0.17, 0.7)
    p = K.part("sv_counter_lobby", tags="counter")            # the desk one asks at; who works there sits at -z
    p.tint("wood_tint")
    p.box("plastic_black", -1.52, 0, -0.42, 1.52, 0.1, 0.40, "+y")
    p.box("wood_tint", -1.56, 0.1, 0.38, 1.56, 1.08, 0.44)
    for s in (-1, 1):
        a, b = sorted((s * 1.56, s * 1.50))
        p.box("wood_tint", a, 0.1, -0.46, b, 1.08, 0.38, "+z")
        for x in (-0.78, 0.0, 0.78):
            p.box("#6B4526", x - 0.006, 0.1, 0.44, x + 0.006, 1.08, 0.4415, "-z-x+x")
    p.box("#4A2E20", -1.60, 1.08, 0.14, 1.60, 1.12, 0.48)
    p.box(MAPLE, -1.5, 0.72, -0.44, 1.5, 0.76, 0.38)
    for x in (-0.7, 0.5):
        p.box("plastic_black", x - 0.26, 0.82, 0.02, x + 0.26, 1.14, 0.05)
        p.box("screen", x - 0.24, 0.84, 0.018, x + 0.24, 1.12, 0.02, "+z-x+x-y+y")
        p.box("plastic_black", x - 0.2, 0.76, -0.26, x + 0.2, 0.78, -0.12)
    p.solid(-1.58, -0.46, 1.58, 0.48, 1.12)

    # ---- the market -----------------------------------------------------------------------------------------------------
    p = K.part("sv_gondola", tags="shop goods")
    p.tint("paint_tint")
    p.box("paint_tint", -0.60, 0, -0.42, 0.60, 0.14, 0.42)
    p.box("paint_tint", -0.60, 0.14, -0.03, 0.60, 1.42, 0.03)
    for s in (-1, 1):
        for i, (y, d, h) in enumerate(((0.14, 0.40, 0.26), (0.48, 0.36, 0.26), (0.80, 0.33, 0.24), (1.10, 0.29, 0.26))):
            if i:
                p.box("paint_tint", -0.60, y - 0.03, min(s * 0.03, s * d), 0.60, y, max(s * 0.03, s * d))
                p.quad("#E9E7E0", *([(-0.6, y - 0.045, s * d + 0.002 * s), (0.6, y - 0.045, s * d + 0.002 * s), (0.6, y + 0.005, s * d + 0.002 * s), (-0.6, y + 0.005, s * d + 0.002 * s)][::s]))
            _goods(p, -0.59, 0.59, y, s * (d - 0.02), h, 6, i + (3 if s < 0 else 0), s)
            for e in (-1, 1):                                # what stands behind the first row, seen from the end
                q = [(0.588 * e, y, 0.03 * s), (0.588 * e, y, (d - 0.05) * s), (0.588 * e, y + h * 0.84, (d - 0.09) * s), (0.588 * e, y + h * 0.84, 0.03 * s)]
                p.quad(GOODS[(i * 3 + e + 2) % 10], *(q if s * e < 0 else q[::-1]))
            p.quad("#8E8577", *([(-0.59, y + h * 0.84, s * (d - 0.07)), (0.59, y + h * 0.84, s * (d - 0.07)), (0.59, y + h * 0.84, s * 0.03), (-0.59, y + h * 0.84, s * 0.03)][::s]))
    p.far.box("paint_tint", -0.6, 0, -0.42, 0.6, 0.14, 0.42)
    p.far.box("paint_tint", -0.6, 0.14, -0.03, 0.6, 1.42, 0.03)
    for s in (-1, 1):
        for i, (y, d) in enumerate(((0.14, 0.38), (0.48, 0.34), (0.8, 0.31), (1.1, 0.27))):
            for k in range(3):
                a = [(-0.59 + 0.4 * k, y, s * d), (-0.21 + 0.4 * k, y, s * d), (-0.21 + 0.4 * k, y + 0.24, s * d), (-0.59 + 0.4 * k, y + 0.24, s * d)]
                p.far.quad(GOODS[(i * 7 + k * 3) % 10], *a[::s])
    p.solid(-0.6, -0.42, 0.6, 0.42, 1.42)
    p = K.part("sv_rack_low", tags="shop goods")
    p.tint("paint_tint")
    p.box("paint_tint", -0.58, 0, -0.27, 0.58, 0.12, 0.27, "-z")
    p.box("paint_tint", -0.58, 0.12, -0.27, 0.58, 0.88, -0.24, "-z")
    for i, (y, d) in enumerate(((0.12, 0.25), (0.48, 0.18))):
        if i:
            p.box("paint_tint", -0.58, y - 0.025, -0.24, 0.58, y, d, "-z")
        _goods(p, -0.57, 0.57, y, d - 0.02, 0.29, 6, i * 4 + 2)
    p.solid(-0.58, -0.27, 0.58, 0.27, 0.88)
    p = K.part("sv_shelf_goods", mount="wall", tags="shop goods")
    p.tint("paint_tint")
    p.box("paint_tint", -0.60, 0, 0, 0.60, 1.95, 0.03, "-z")
    for s in (-1, 1):
        p.box("paint_tint", s * 0.585 - 0.015, 0, 0.03, s * 0.585 + 0.015, 1.95, 0.40, "-z")
    p.box("paint_tint", -0.57, 0, 0.03, 0.57, 0.16, 0.42, "-z")
    for i, (y, d, h) in enumerate(((0.16, 0.40, 0.28), (0.52, 0.36, 0.28), (0.88, 0.36, 0.26), (1.22, 0.34, 0.24), (1.54, 0.32, 0.30))):
        if i:
            p.box("paint_tint", -0.57, y - 0.03, 0.03, 0.57, y, d, "-z")
            p.quad("#E9E7E0", (-0.57, y - 0.045, d + 0.002), (0.57, y - 0.045, d + 0.002), (0.57, y + 0.005, d + 0.002), (-0.57, y + 0.005, d + 0.002))
        _goods(p, -0.56, 0.56, y, d - 0.02, h, 6, i * 2 + 1)
    p.solid(-0.6, 0, 0.6, 0.42, 1.95)
    p = K.part("sv_freezer", mount="wall", tags="shop goods")  # an upright cabinet with two glass doors, black
    p.box("plastic_black", -0.62, 0, 0, 0.62, 0.26, 0.72, "-z")
    p.box("plastic_black", -0.62, 1.86, 0, 0.62, 2.02, 0.72, "-z")
    p.box("sv_white", -0.57, 0.26, 0.02, 0.57, 1.86, 0.05, "-z-x+x-y+y")
    for s in (-1, 1):
        p.box("plastic_black", s * 0.595 - 0.025, 0.26, 0, s * 0.595 + 0.025, 1.86, 0.72, "-z-y+y")
        p.box("steel", s * 0.09 - 0.012, 0.8, 0.735, s * 0.09 + 0.012, 1.4, 0.76)
    p.box("plastic_black", -0.03, 0.26, 0.66, 0.03, 1.86, 0.72, "-y+y-z")
    p.box("lamp_always", -0.55, 1.83, 0.55, 0.55, 1.86, 0.6, "+y")
    for i in range(5):
        y = 0.30 + 0.31 * i
        p.box("sv_white", -0.57, y - 0.02, 0.05, 0.57, y, 0.52, "-z-x+x")
        _goods(p, -0.56, 0.56, y, 0.48, 0.24, 6, i + 2)
    p.quad("glass", (-0.57, 0.26, 0.70), (0.57, 0.26, 0.70), (0.57, 1.86, 0.70), (-0.57, 1.86, 0.70))
    p.solid(-0.62, 0, 0.62, 0.74, 2.02)
    for name, w in (("sv_counter_grey", 1.2), ("sv_counter_maple", 1.2)):
        p = K.part(name, tags="counter")
        front = "sv_greywood" if "grey" in name else TOP
        p.box("plastic_black", -w / 2, 0, -0.33, w / 2, 0.1, 0.32, "+y-x+x")
        p.box(front, -w / 2, 0.1, -0.35, w / 2, 0.95, 0.35)
        p.box("#6E675E" if "grey" in name else MAPLE, -0.004, 0.1, 0.35, 0.004, 0.95, 0.3515, "-z-x+x")
        p.box("#E4DFD4", -w / 2, 0.95, -0.38, w / 2, 0.99, 0.39)
        p.solid(-w / 2, -0.37, w / 2, 0.38, 0.99)
    p = K.part("sv_donut_case", tags="counter")
    p.box("sv_greywood", -0.6, 0, -0.35, 0.6, 0.72, 0.35)
    p.box("#E4DFD4", -0.6, 0.72, -0.36, 0.6, 0.75, 0.37)
    for i, y in enumerate((0.76, 1.0)):
        if i:
            p.box("steel", -0.58, y - 0.012, -0.28, 0.58, y, 0.28)
        for a in range(7):
            for b in range(2):
                x, z = -0.48 + 0.16 * a, 0.16 - 0.24 * b
                p.lathe(("#B9763A", "#7A3E22", "#E7A5B4", "#F0E4CC", "#C98A3E")[(a * 2 + b + i) % 5], x, z, [(0.018, y + 0.03), (0.055, y + 0.045), (0.062, y + 0.012)], n=6)
    p.quad("glass", (-0.6, 0.75, 0.36), (0.6, 0.75, 0.36), (0.6, 1.26, 0.26), (-0.6, 1.26, 0.26))
    p.box("steel", -0.6, 1.26, -0.34, 0.6, 1.285, 0.27)
    for s in (-1, 1):
        p.box("steel", s * 0.59 - 0.01, 0.75, -0.34, s * 0.59 + 0.01, 1.26, -0.32, "-y+y")
    p.far.box("sv_greywood", -0.6, 0, -0.35, 0.6, 0.75, 0.35)
    p.far.box("#B98A5A", -0.56, 0.76, -0.25, 0.56, 1.05, 0.25)
    p.far.box("steel", -0.6, 1.26, -0.34, 0.6, 1.285, 0.27)
    p.solid(-0.6, -0.36, 0.6, 0.37, 1.28)

    # ---- laundry, letters ----------------------------------------------------------------------------------------------
    p = K.part("sv_washer", mount="wall", tags="laundry")     # front loader on a plinth, its panel with the slot above
    p.box("concrete", -0.35, 0, 0, 0.35, 0.10, 0.74, "-z")
    p.box("sv_white", -0.342, 0.10, 0, 0.342, 1.06, 0.72, "-z-y")
    p.quad("#3A3C40", (-0.31, 0.90, 0.722), (0.31, 0.90, 0.722), (0.31, 1.03, 0.722), (-0.31, 1.03, 0.722))
    p.quad("#C9CCCE", (0.05, 0.93, 0.7235), (0.28, 0.93, 0.7235), (0.28, 1.0, 0.7235), (0.05, 1.0, 0.7235))
    ring = lambda r, z, y=0.52: [(r * math.cos(2 * math.pi * k / 12), y + r * math.sin(2 * math.pi * k / 12), z) for k in range(12)]
    o, i, g = ring(0.24, 0.722), ring(0.235, 0.765), ring(0.17, 0.75)
    for k in range(12):
        j = (k + 1) % 12
        p.quad("#D9DBDC", o[k], o[j], i[j], i[k]), p.quad("#B7BBBE", i[k], i[j], g[j], g[k])
        p.tri("#2A3440", (0, 0.52, 0.735), g[k], g[j])
    p.box("#D9DBDC", -0.14, 1.06, 0.05, 0.14, 1.26, 0.22, "-y")
    p.far.box("sv_white", -0.342, 0, 0, 0.342, 1.06, 0.72, "-z")
    p.far.quad("#2A3440", (-0.18, 0.34, 0.73), (0.18, 0.34, 0.73), (0.18, 0.7, 0.73), (-0.18, 0.7, 0.73))
    p.solid(-0.345, 0, 0.345, 0.76, 1.06)
    p = K.part("sv_dryers", mount="wall", tags="laundry")     # two dryers, one on the other
    p.tint("paint_tint")
    p.box("paint_tint", -0.385, 0, 0, 0.385, 1.98, 0.78, "-z")
    for y in (0.55, 1.50):
        o, i, g = ring(0.27, 0.782, y), ring(0.26, 0.81, y), ring(0.2, 0.80, y)
        for k in range(12):
            j = (k + 1) % 12
            p.quad("#DDE0E2", o[k], o[j], i[j], i[k]), p.quad("#C4C8CB", i[k], i[j], g[j], g[k])
            p.tri("#39434E", (0, y, 0.79), g[k], g[j])
        p.quad("#3A3C40", (-0.32, y + 0.31, 0.782), (0.32, y + 0.31, 0.782), (0.32, y + 0.40, 0.782), (-0.32, y + 0.40, 0.782))
    p.far.box("paint_tint", -0.385, 0, 0, 0.385, 1.98, 0.78, "-z")
    for y in (0.55, 1.5):
        p.far.quad("#39434E", (-0.2, y - 0.2, 0.785), (0.2, y - 0.2, 0.785), (0.2, y + 0.2, 0.785), (-0.2, y + 0.2, 0.785))
    p.solid(-0.385, 0, 0.385, 0.81, 1.98)

    # ---- the flats -------------------------------------------------------------------------------------------------------
    p = K.part("sv_bed", tags="bed")                          # head at -z
    p.tint("fabric_tint")
    p.box(MAPLE, -0.49, 0, -1.03, 0.49, 0.58, -0.99)
    p.box(MAPLE, -0.49, 0, 0.99, 0.49, 0.50, 1.03)
    for s in (-1, 1):
        p.box(MAPLE, s * 0.475 - 0.015, 0.24, -0.99, s * 0.475 + 0.015, 0.36, 0.99, "-z+z")
    p.box("fabric_tint", -0.46, 0.33, -0.98, 0.46, 0.54, 0.98, "-y")
    p.box("linen", -0.34, 0.54, -0.93, 0.34, 0.62, -0.56, "-y")
    p.solid(-0.49, -1.03, 0.49, 1.03, 0.55)
    p = K.part("sv_desk", tags="table")                       # maple, a shelf over its back, a drawer unit
    p.box(TOP, -0.54, 0.71, -0.29, 0.54, 0.74, 0.31)
    p.box(MAPLE, -0.54, 0, -0.29, -0.5, 1.12, 0.0), p.box(MAPLE, 0.5, 0, -0.29, 0.54, 1.12, 0.0)
    p.box(MAPLE, 0.16, 0.08, -0.27, 0.5, 0.71, 0.28)
    p.box(MAPLE, -0.5, 1.08, -0.29, 0.5, 1.11, -0.05)
    p.box(MAPLE, -0.5, 0.74, -0.29, 0.5, 1.08, -0.275)
    p.box("books", -0.45, 1.11, -0.26, 0.0, 1.33, -0.08)
    p.box("lamp_warm", -0.1, 1.05, -0.2, 0.3, 1.075, -0.12)
    p.solid(-0.54, -0.29, 0.54, 0.31, 0.74), p.solid(-0.54, -0.29, 0.54, -0.05, 1.12)
    p.light(0.1, 1.0, -0.1, 0.25)
    p = K.part("sv_dresser", mount="wall", tags="storage")
    p.box(TOP, -0.40, 0, 0, 0.40, 0.92, 0.50, "-z")
    for k in range(4):
        y = 0.08 + 0.21 * k
        p.box(MAPLE, -0.385, y, 0.50, 0.385, y + 0.195, 0.515, "-z")
        p.box("steel_dark", -0.06, y + 0.09, 0.515, 0.06, y + 0.105, 0.53, "-z")
    p.solid(-0.40, 0, 0.40, 0.52, 0.92)
    p = K.part("sv_closet", mount="wall", tags="storage")     # the doors of a built-in closet
    p.box("trim_white", -0.56, 0, 0, 0.56, 2.12, 0.02, "-z")
    for s in (-1, 1):
        p.box("sv_door_white", min(s * 0.012, s * 0.5), 0.02, 0.02, max(s * 0.012, s * 0.5), 2.05, 0.045, "-z")
        p.box("steel", s * 0.05 - 0.01, 0.98, 0.045, s * 0.05 + 0.01, 1.1, 0.07)
    for name, w in (("sv_kitchen", 3.2), ("sv_kitchen_short", 2.4)):      # fridge, stove with the microwave over it, sink: white
        p = K.part(name, mount="wall", tags="kitchen")
        a = -w / 2
        p.box("sv_white", a, 0.02, 0.02, a + 0.74, 1.72, 0.70, "-z")
        p.box("#C9C8C2", a, 1.18, 0.70, a + 0.74, 1.19, 0.702, "-z")
        p.box("#B9B9B4", a + 0.68, 0.7, 0.70, a + 0.70, 1.14, 0.74), p.box("#B9B9B4", a + 0.68, 1.23, 0.70, a + 0.70, 1.5, 0.74)
        b = a + 0.78 if w < 3 else w / 2 - 0.78
        p.box("sv_white", b, 0.0, 0.0, b + 0.76, 0.90, 0.64, "-z")
        p.box("plastic_black", b + 0.02, 0.22, 0.64, b + 0.74, 0.74, 0.66, "-z")
        p.box("steel", b + 0.1, 0.70, 0.66, b + 0.66, 0.72, 0.70)
        p.box("sv_white", b, 0.90, 0, b + 0.76, 1.06, 0.08, "-z")
        for x, z, r in ((0.2, 0.2, 0.09), (0.56, 0.2, 0.075), (0.2, 0.46, 0.075), (0.56, 0.46, 0.09)):
            p.cyl("plastic_black", b + x, z, 0.90, 0.915, r, n=8)
        p.box("#D8D7D2", b, 1.42, 0, b + 0.76, 1.82, 0.38, "-z"), p.box("#23262A", b + 0.05, 1.48, 0.38, b + 0.54, 1.76, 0.385, "-z")
        c0, c1 = (b + 0.76, w / 2) if w < 3 else (a + 0.78, b)
        p.box("sv_door_white", c0, 0.1, 0, c1, 0.87, 0.58, "-z"), p.box("plastic_black", c0, 0, 0, c1, 0.1, 0.52, "-z+y")
        p.box("#E2D8C4", c0, 0.87, 0, c1, 0.91, 0.63, "-z"), p.box("#E2D8C4", c0, 0.91, 0, c1, 1.02, 0.02, "-z")
        m = (c0 + c1) / 2
        p.box("steel", m - 0.27, 0.905, 0.12, m + 0.27, 0.915, 0.50), p.box("#8E9396", m - 0.23, 0.9151, 0.16, m + 0.23, 0.916, 0.46)
        p.rod("chrome", (m, 0.91, 0.09), (m, 1.14, 0.09), 0.012, 5), p.rod("chrome", (m, 1.14, 0.09), (m, 1.10, 0.27), 0.011, 5)
        for x0, x1, y0, z1 in ((c0, c1, 1.42, 0.33), (b, b + 0.76, 1.84, 0.33), (a, a + 0.74, 1.80, 0.45)):
            p.box("sv_door_white", x0, y0, 0, x1, 2.18, z1, "-z")
            n = max(1, round((x1 - x0) / 0.42))
            for k in range(1, n):
                p.box("#C4C2BA", x0 + (x1 - x0) * k / n - 0.004, y0 + 0.01, z1, x0 + (x1 - x0) * k / n + 0.004, 2.17, z1 + 0.001, "-z-x+x")
        for k in range(1, max(2, round((c1 - c0) / 0.42))):
            x = c0 + (c1 - c0) * k / max(2, round((c1 - c0) / 0.42))
            p.box("#C4C2BA", x - 0.004, 0.12, 0.58, x + 0.004, 0.86, 0.581, "-z-x+x")
        p.box("lamp_white", c0 + 0.2, 1.405, 0.1, c1 - 0.2, 1.42, 0.16, "+y")
        p.light(m, 1.36, 0.3, 0.4)
        p.solid(-w / 2, 0, w / 2, 0.72, 1.8)
    p = K.part("sv_vanity", mount="wall", tags="bath")
    p.box("sv_door_white", -0.42, 0.08, 0, 0.42, 0.80, 0.50, "-z"), p.box("#C4C2BA", -0.004, 0.1, 0.5, 0.004, 0.78, 0.501, "-z-x+x")
    p.box("#EDE8DC", -0.45, 0.80, 0, 0.45, 0.84, 0.54, "-z")
    p.cyl("porcelain", 0, 0.28, 0.838, 0.845, 0.2, n=12), p.cyl("#D5D6D4", 0, 0.28, 0.845, 0.846, 0.165, n=12)
    p.rod("chrome", (0, 0.84, 0.07), (0, 0.96, 0.16), 0.014, 5)
    p.box("mirror", -0.42, 1.05, 0, 0.42, 1.92, 0.012, "-z"), p.box("lamp_white", -0.3, 1.98, 0, 0.3, 2.06, 0.08, "-z")
    p.light(0, 2.0, 0.2, 0.7)
    p.solid(-0.45, 0, 0.45, 0.54, 0.84)
    p = K.part("sv_tub", mount="wall", tags="bath")           # tub with a white curtain drawn half way
    p.box("porcelain", -0.76, 0, 0.70, 0.76, 0.50, 0.76)
    p.box("porcelain", -0.76, 0.46, 0, 0.76, 0.50, 0.06, "-z"), p.box("porcelain", -0.76, 0.12, 0.06, 0.76, 0.14, 0.70, "-z+z")
    for s in (-1, 1):
        p.box("porcelain", s * 0.73 - 0.03, 0.14, 0.06, s * 0.73 + 0.03, 0.50, 0.70, "-z+z")
    p.rod("chrome", (-0.76, 2.0, 0.72), (0.76, 2.0, 0.72), 0.012, 5)
    for k in range(6):
        x, z = 0.74 - 0.11 * k, (0.70, 0.75)
        p.sheet("linen", (x - 0.11, 0.3, z[k % 2]), (x, 0.3, z[1 - k % 2]), (x, 1.99, z[1 - k % 2]), (x - 0.11, 1.99, z[k % 2]))
    p.rod("chrome", (-0.7, 1.95, 0.02), (-0.62, 1.88, 0.2), 0.012, 5)
    p.solid(-0.76, 0, 0.76, 0.76, 0.5)
