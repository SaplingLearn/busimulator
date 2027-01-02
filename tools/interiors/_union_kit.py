"""Materials and furniture of union.py: the first floor of the student union, 775 Commonwealth Avenue.

What each piece looks like and in which picture: refs/survey/student-union-inside.md. No names, no logos. Chairs stand here by the
hundred, so the ordinary ones have about 60 triangles near by and half of that farther off.
"""
import math

from ._cds_kit import face
from ._materials import M

MATERIALS = {
    "un_plank": M((66, 54, 49), "boards", 0.20, 0.12, 0.4), "un_stone": M((214, 208, 196), "tile", 0.6, 0.03, 0.35), "un_blue": M((92, 110, 124), "tile", 0.6, 0.08, 0.5),
    "un_carpet": M((132, 126, 120), "carpet"), "un_mat": M((52, 51, 52), "carpet"), "un_floor_dark": M((78, 74, 72), "tile", 0.6, 0.05, 0.35),
    "un_wall": M((238, 237, 232), "plaster"), "un_tile": M((240, 240, 236), "tile", 0.2, 0.015, 0.45), "un_base": M((34, 34, 36), gloss=0.35), "un_ceil": M((240, 240, 237), "grid", 0.6),
    "un_beam": M((244, 243, 239), "plaster"), "un_teal": M((38, 112, 120), gloss=0.25), "un_taupe": M((186, 170, 150), "tile", 0.6, 0.03, 0.2), "un_brown": M((110, 98, 88), "tile", 0.6, 0.03, 0.2),
    "un_oak": M((214, 172, 116), "wood", gloss=0.2), "un_rustic": M((132, 92, 64), "wood", gloss=0.2), "un_walnut": M((92, 62, 44), "wood", gloss=0.25), "un_frame": M((44, 45, 48), "metal", gloss=0.35),
    "un_wire": M((190, 192, 192), gloss=0.5), "un_leg": M((150, 146, 124), "metal", gloss=0.35), "un_black": M((36, 36, 38), gloss=0.25),
    "un_green": M((104, 138, 104), "plaster"), "un_slate": M((104, 116, 130), "plaster"), "un_crimson": M((172, 32, 40), gloss=0.15), "un_go": M((26, 104, 72), glow=0.3, glow_on="always"), "un_shopred": M((176, 44, 48), gloss=0.2), "un_white": M((242, 242, 238), gloss=0.25), "un_counter": M((58, 56, 58), "stone", 0.9, 0.2, 0.6),
    "un_glow": M((255, 250, 238), glow=1.0, glow_on="always"), "un_glow_warm": M((255, 232, 190), glow=1.0, glow_on="always"), "un_screen": M((66, 132, 178), glow=0.7, glow_on="screen"),
    "un_screen_red": M((198, 60, 62), glow=0.7, glow_on="screen"), "un_screen_pale": M((226, 234, 238), glow=0.7, glow_on="screen"), "un_ink": M((36, 38, 42)), "un_letter": M((250, 248, 240), glow=0.5, glow_on="always"),
    "un_felt": M((34, 34, 38), "fabric"), "un_seat": M((112, 108, 104), "fabric"), "un_leaf": M((70, 118, 62)), "un_leaf_dark": M((50, 92, 52)),
}


def parts(K):
    def part(name, far=True, mount="floor", tags=""):
        def deco(f):
            p = K.part(name, mount, tags)
            f(p, p)
            if far:
                f(p.far, None)
        return deco

    def sled(m, P, seat, w=0.21):
        """Two bent steel loops under a chair."""
        for s in (-1, 1):
            x = s * w
            if P:
                m.rod("un_wire", (x, 0.012, -0.22), (x, 0.012, 0.22), 0.009, 3)
                m.rod("un_wire", (x, 0.012, 0.22), (x * 0.86, seat, 0.13), 0.009, 3)
                m.rod("un_wire", (x, 0.012, -0.22), (x * 0.86, seat, -0.13), 0.009, 3)
            else:
                face(m, "un_wire", [(x, 0, -0.22), (x, 0, 0.22), (x, 0.02, 0.22), (x, 0.02, -0.22)], (s, 0, 0))
                face(m, "un_wire", [(x, 0, 0.22), (x, 0, 0.20), (x * 0.86, seat, 0.11), (x * 0.86, seat, 0.13)], (s, 0, 0))

    @part("un_chair", tags="chairs")                       # the hall's shell chair, teal or grey, on steel loops
    def _(m, P):
        w, y, mat = 0.225, 0.43, "paint_tint"
        m.box(mat, -w, y, -0.18, w, y + 0.035, 0.22, "" if P else "-y")
        ring = [(-w, y + 0.03), (w, y + 0.03), (w * 1.04, y + 0.27), (w * 0.74, y + 0.375), (-w * 0.74, y + 0.375), (-w * 1.04, y + 0.27)]
        lean = lambda h: -0.20 - 0.07 * (h - y) / 0.375
        for d, s in ((0.0, 1), (-0.025, -1)):
            face(m, mat, [(x, h, lean(h) + d) for x, h in ring[:4]], (0, 0, s))
            face(m, mat, [(x, h, lean(h) + d) for x, h in (ring[0], ring[3], ring[4], ring[5])], (0, 0, s))
        sled(m, P, y)
        if P:
            P.tint(mat), P.solid(-0.23, -0.27, 0.23, 0.22, 0.82)

    @part("un_stool", tags="stools")                       # round oak seat on four black legs, a ring for the feet
    def _(m, P):
        m.cyl("un_oak", 0, 0, 0.71, 0.75, 0.175, n=9 if P else 5)
        for a in (45, 135, 225, 315) if P else (45, 225):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            m.rod("un_black", (c * 0.23, 0, s * 0.23), (c * 0.12, 0.71, s * 0.12), 0.013, 3)
        if P:
            q = [(0.185 * math.cos(math.radians(a)), 0.27, 0.185 * math.sin(math.radians(a))) for a in (45, 135, 225, 315)]
            for a, c in zip(q, q[1:] + q[:1]):
                m.rod("un_black", a, c, 0.009, 3)
            P.solid(-0.19, -0.19, 0.19, 0.19, 0.75)

    @part("un_stool_back", tags="stools")                  # high oak seat with a low back, on pale steel loops
    def _(m, P):
        m.box("un_oak", -0.20, 0.71, -0.17, 0.20, 0.74, 0.19, "" if P else "-y")
        m.box("un_oak", -0.20, 0.90, -0.215, 0.20, 1.02, -0.19)
        for s in (-1, 1):
            m.rod("un_leg", (s * 0.21, 0, 0.22), (s * 0.18, 0.71, 0.15), 0.011, 3), m.rod("un_leg", (s * 0.21, 0, -0.24), (s * 0.18, 1.0, -0.20), 0.011, 3)
            if P:
                m.rod("un_leg", (s * 0.21, 0.012, 0.22), (s * 0.21, 0.012, -0.24), 0.011, 3)
        if P:
            m.rod("un_leg", (-0.20, 0.28, 0.20), (0.20, 0.28, 0.20), 0.010, 3), P.solid(-0.21, -0.22, 0.21, 0.20, 1.02)

    def foot(m, P, x, h, r=0.27):
        m.cyl("un_wire", x, 0, 0.03, h, 0.035, n=6 if P else 3, caps=False)
        m.lathe("un_wire", x, 0, [(r, 0.0), (r * 0.9, 0.02), (0.04, 0.07)], 10 if P else 5, caps=False)

    def table(name, w, d, feet, round_=False, h=0.745):
        @part(name, tags="tables")
        def _(m, P):
            if round_:
                m.cyl("paint_tint", 0, 0, h - 0.032, h, w, n=16 if P else 8)
            else:
                m.box("paint_tint", -w, h - 0.032, -d, w, h, d, "" if P else "-y")
            for x in feet:
                foot(m, P, x, h - 0.032, min(0.3, w * 0.8))
            if P:
                q = w * 0.84 if round_ else w
                P.tint("paint_tint"), P.solid(-q, -(q if round_ else d), q, q if round_ else d, h)
    table("un_table", 0.60, 0.38, (0,)), table("un_table_two", 0.35, 0.35, (0,)), table("un_table_long", 0.95, 0.38, (-0.55, 0.55)), table("un_table_round", 0.58, 0, (0,), True)

    @part("un_table_high", tags="tables")                  # 2.4 m of oak on two frames of pale steel, 1.05 m high
    def _(m, P):
        m.box("un_oak", -1.2, 1.0, -0.36, 1.2, 1.05, 0.36, "" if P else "-y")
        for s in (-1, 1):
            for z in (-0.31, 0.31):
                m.box("un_leg", s * 1.08 - 0.035, 0, z - 0.02, s * 1.08 + 0.035, 1.0, z + 0.02, "-y+y")
            m.box("un_leg", s * 1.08 - 0.035, 0, -0.29, s * 1.08 + 0.035, 0.03, 0.29, "-z+z")
        if P:
            P.solid(-1.2, -0.36, 1.2, 0.36, 1.05)

    @part("un_table_bar", tags="tables")                   # round and high, old boards for a top
    def _(m, P):
        m.cyl("un_rustic", 0, 0, 1.0, 1.05, 0.42, n=14 if P else 7), foot(m, P, 0, 1.0, 0.3)
        if P:
            P.solid(-0.26, -0.26, 0.26, 0.26, 1.05)

    @part("un_bench", mount="wall", tags="chairs")         # upholstered bench along a wall or a partition, 1.2 m, two seats
    def _(m, P):
        m.box("un_black", -0.58, 0, 0.06, 0.58, 0.10, 0.44, "-z"), m.box("un_seat", -0.60, 0.30, 0.10, 0.60, 0.46, 0.54), m.box("un_seat", -0.60, 0.10, 0.02, 0.60, 0.30, 0.46, "-z-y")
        m.box("fabric_tint", -0.60, 0.46, 0.0, 0.60, 1.0, 0.11, "-z")
        if P:
            P.tint("fabric_tint"), P.solid(-0.60, 0, 0.60, 0.54, 0.46), P.solid(-0.60, 0, 0.60, 0.11, 1.0)

    @part("un_sofa", tags="sofas")                         # low lounge sofa for two
    def _(m, P):
        c = m.chamfer_box if P else m.box
        c("fabric_tint", -0.80, 0.14, -0.36, 0.80, 0.42, 0.38), c("fabric_tint", -0.80, 0.42, -0.40, 0.80, 0.80, -0.20)
        for s in (-1, 1):
            m.box("un_oak", s * 0.83 - 0.03, 0, -0.38, s * 0.83 + 0.03, 0.56, 0.36)
        if P:
            P.tint("fabric_tint"), P.solid(-0.86, -0.40, 0.86, 0.38, 0.8)

    @part("un_armchair", tags="sofas")
    def _(m, P):
        c = m.chamfer_box if P else m.box
        c("fabric_tint", -0.33, 0.20, -0.30, 0.33, 0.43, 0.36), c("fabric_tint", -0.33, 0.43, -0.36, 0.33, 0.82, -0.20)
        for s in (-1, 1):
            m.box("un_oak", s * 0.36 - 0.025, 0, -0.34, s * 0.36 + 0.025, 0.60, 0.34)
        if P:
            P.tint("fabric_tint"), P.solid(-0.39, -0.36, 0.39, 0.36, 0.82)

    @part("un_low_table", tags="tables")
    def _(m, P):
        m.cyl("un_oak", 0, 0, 0.36, 0.40, 0.42, n=14 if P else 7)
        for a in (90, 210, 330):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            m.rod("un_black", (c * 0.33, 0, s * 0.33), (c * 0.24, 0.36, s * 0.24), 0.014, 3)
        if P:
            P.solid(-0.32, -0.32, 0.32, 0.32, 0.4)

    # ---- lamps
    @part("un_line", mount="ceiling", tags="lights")       # a line of light, 2.4 m along x, flush in the ceiling
    def _(m, P):
        m.quad("un_glow", (-1.2, -0.012, -0.05), (1.2, -0.012, -0.05), (1.2, -0.012, 0.05), (-1.2, -0.012, 0.05))
        if P:
            for z0, z1 in ((-0.07, -0.05), (0.05, 0.07)):
                m.quad("un_beam", (-1.22, -0.014, z0), (1.22, -0.014, z0), (1.22, -0.014, z1), (-1.22, -0.014, z1))
            P.light(0, -0.25, 0, 1.0)

    @part("un_spot", far=False, mount="ceiling", tags="lights")
    def _(m, P):
        m.quad("un_glow", (-0.07, -0.012, -0.07), (0.07, -0.012, -0.07), (0.07, -0.012, 0.07), (-0.07, -0.012, 0.07))
        P.light(0, -0.2, 0, 0.45)

    @part("un_globe", mount="ceiling", tags="lights")      # a bare white bulb on a thin wire
    def _(m, P):
        m.lathe("un_glow", 0, 0, [(0.0, -0.92), (0.075, -0.88), (0.095, -0.81), (0.06, -0.73), (0.035, -0.70)], 8 if P else 5, caps=False)
        m.cyl("un_white", 0, 0, -0.70, -0.62, 0.035, n=6 if P else 3), m.rod("un_white", (0, -0.62, 0), (0, 0, 0), 0.006, 3)
        if P:
            P.light(0, -0.95, 0, 0.45)

    @part("un_petal", mount="ceiling", tags="lights")      # the back court's lamp: a wide black flower of folded felt round one bulb
    def _(m, P):
        n = 14 if P else 8
        q = lambda t, r, y: (r * math.cos(t), y, r * math.sin(t))
        for k in range(n):
            a, c, d = (2 * math.pi * (k + t) / n for t in (0, 0.5, 1.0))
            m.sheet("un_felt", q(a, 0.08, -0.62), q(c, 0.40, -0.50), q(a, 0.70, -0.60), q(a, 0.40, -0.74))
            m.sheet("un_felt", q(a, 0.40, -0.74), q(a, 0.70, -0.60), q(c, 0.40, -0.50), q(d, 0.40, -0.74))
        m.lathe("un_glow_warm", 0, 0, [(0.0, -0.94), (0.075, -0.90), (0.09, -0.83), (0.04, -0.74)], 8 if P else 5, caps=False)
        m.rod("un_black", (0, -0.62, 0), (0, 0, 0), 0.010, 3)
        if P:
            P.light(0, -1.0, 0, 1.1)

    @part("un_hourglass", mount="wall", tags="lights")     # the columns' black wall lamp, narrow in its middle
    def _(m, P):
        m.box("un_black", -0.05, 2.18, 0, 0.05, 2.38, 0.025, "-z"), m.rod("un_black", (0, 2.28, 0), (0, 2.28, 0.17), 0.012, 3)
        m.lathe("un_black", 0, 0.22, [(0.115, 2.06), (0.035, 2.24), (0.035, 2.30), (0.085, 2.46)], 9 if P else 5, caps=False)
        m.cyl("un_glow_warm", 0, 0.22, 2.075, 2.08, 0.10, n=8 if P else 5)
        if P:
            P.light(0, 2.0, 0.24, 0.35)

    # ---- what stands about
    @part("un_bins", tags="bins")                          # three openings in one oak cabinet: landfill, recycling, compost
    def _(m, P):
        m.box("un_black", -0.72, 0, -0.26, 0.72, 0.08, 0.24), m.box("un_oak", -0.75, 0.08, -0.29, 0.75, 1.05, 0.27, "-y"), m.box("un_counter", -0.77, 1.05, -0.31, 0.77, 1.09, 0.29)
        for k, c in enumerate(("#3c3f43", "#2f6ea8", "#4c8c4a")):
            x = -0.49 + 0.49 * k
            m.box(c, x - 0.21, 0.72, 0.27, x + 0.21, 0.98, 0.282, "-z")
            if P:
                m.quad("un_ink", (x - 0.13, 0.78, 0.286), (x + 0.13, 0.78, 0.286), (x + 0.13, 0.90, 0.286), (x - 0.13, 0.90, 0.286))
        if P:
            for x in (-0.245, 0.245):
                m.box("un_black", x - 0.006, 0.10, 0.27, x + 0.006, 1.03, 0.274, "-z")
            m.box("#8a5a3c", 0.18, 1.09, -0.18, 0.58, 1.13, 0.14), m.box("#8a5a3c", 0.19, 1.13, -0.17, 0.59, 1.16, 0.15), P.solid(-0.77, -0.31, 0.77, 0.29, 1.12)

    @part("un_plant", tags="plants")                       # a tall indoor tree in a square dark pot
    def _(m, P):
        m.box("un_black", -0.24, 0, -0.24, 0.24, 0.52, 0.24, "+y-y"), m.quad("soil", (-0.23, 0.49, 0.23), (0.23, 0.49, 0.23), (0.23, 0.49, -0.23), (-0.23, 0.49, -0.23))
        m.rod("un_walnut", (0, 0.49, 0), (0.05, 1.5, 0.02), 0.022, 4 if P else 3)
        n = 26 if P else 9
        for k in range(n):
            a, y = 2.4 * k, 1.0 + 1.35 * ((k * 7) % n) / n
            r = (0.30 + 0.34 * math.sin(math.pi * min(1, (y - 0.85) / 1.6))) * (1 if P else 1.25)
            w = 0.075 if P else 0.17
            c, s = math.cos(a), math.sin(a)
            m.sheet("un_leaf" if k % 3 else "un_leaf_dark", (0.05 + 0.06 * c, y, 0.06 * s), (0.05 + r * 0.6 * c - w * s, y + 0.13, r * 0.6 * s + w * c), (0.05 + r * c, y - 0.02, r * s), (0.05 + r * 0.6 * c + w * s, y + 0.13, r * 0.6 * s - w * c))
        if P:
            P.solid(-0.25, -0.25, 0.25, 0.25, 1.2)

    @part("un_planter", tags="plants")                     # a long oak box of low plants, to part one place from the next, 1.6 m
    def _(m, P):
        m.box("un_black", -0.77, 0, -0.16, 0.77, 0.07, 0.16), m.box("un_oak", -0.80, 0.07, -0.19, 0.80, 0.80, 0.19, "-y")
        n = 15 if P else 6
        for k in range(n):
            x, a, w = -0.7 + 1.4 * k / (n - 1), 2.1 * k, 0.05 if P else 0.12
            c, s, h = math.cos(a), math.sin(a), 0.32 + 0.16 * (k * 5 % 4) / 3
            m.sheet("un_leaf" if k % 2 else "un_leaf_dark", (x, 0.79, 0), (x + 0.10 * c - w * s, 0.80 + h * 0.6, 0.08 * s + w * c), (x + 0.19 * c, 0.80 + h, 0.13 * s), (x + 0.10 * c + w * s, 0.80 + h * 0.6, 0.08 * s - w * c))
        if P:
            P.solid(-0.80, -0.19, 0.80, 0.19, 1.05)

    @part("un_bank", mount="wall", tags="services")        # a bank machine: grey front, a hood of light, screen, keys, slots
    def _(m, P):
        m.box("un_slate", -0.45, 0, 0, 0.45, 2.15, 0.42, "-z"), m.box("un_white", -0.38, 0.86, 0.42, 0.38, 1.92, 0.44, "-z")
        m.quad("un_screen", (-0.20, 1.30, 0.446), (0.20, 1.30, 0.446), (0.20, 1.60, 0.446), (-0.20, 1.60, 0.446)), m.box("un_glow", -0.38, 1.94, 0.42, 0.38, 2.04, 0.44, "-z")
        if P:
            m.box("un_wire", -0.22, 1.05, 0.44, 0.22, 1.09, 0.60, "-z")
            for i in range(4):
                for j in range(3):
                    m.box("un_ink", -0.09 + 0.045 * i, 1.091, 0.47 + 0.04 * j, -0.055 + 0.045 * i, 1.098, 0.50 + 0.04 * j, "-y")
            m.quad("un_ink", (0.24, 1.36, 0.446), (0.34, 1.36, 0.446), (0.34, 1.385, 0.446), (0.24, 1.385, 0.446)), m.quad("un_ink", (-0.16, 0.93, 0.446), (0.16, 0.93, 0.446), (0.16, 0.97, 0.446), (-0.16, 0.97, 0.446))
            P.solid(-0.45, 0, 0.45, 0.60, 2.15), P.light(0, 1.9, 0.7, 0.3)

    def screen(name, a, c, rows):
        @part(name, mount="wall", tags="screens")          # a lit board: a field of colour, a picture, lines
        def _(m, P):
            m.box("un_black", -0.70, 1.55, 0, 0.70, 2.37, 0.06, "-z"), m.quad(a, (-0.67, 1.58, 0.066), (0.67, 1.58, 0.066), (0.67, 2.34, 0.066), (-0.67, 2.34, 0.066))
            m.quad(c, (-0.61, 1.64, 0.072), (-0.08, 1.64, 0.072), (-0.08, 2.28, 0.072), (-0.61, 2.28, 0.072))
            for k in range(rows if P else 0):
                y, x = 2.20 - 0.11 * k, 0.60 - 0.13 * (k * 3 % 4)
                m.quad("un_letter", (0.02, y, 0.072), (x, y, 0.072), (x, y + (0.06 if k == 0 else 0.03), 0.072), (0.02, y + (0.06 if k == 0 else 0.03), 0.072))
    screen("un_screen_news", "un_screen", "un_screen_pale", 5), screen("un_screen_week", "un_screen_red", "un_screen_pale", 5)

    @part("un_notices", mount="wall", tags="boards")       # cork board with papers of many colours, 2.4 m
    def _(m, P):
        m.box("un_oak", -1.22, 0.98, 0, 1.22, 2.12, 0.03, "-z"), m.quad("cork", (-1.18, 1.02, 0.036), (1.18, 1.02, 0.036), (1.18, 2.08, 0.036), (-1.18, 2.08, 0.036))
        c = ("#e8e4d8", "#e6b23c", "#3a86a8", "#d2574a", "#e8e4d8", "#6fae6a", "#8a5aa0", "#e8e4d8", "#f0d9a0", "#2c3e60", "#e58a4a")
        n = 18 if P else 6
        for k in range(n):
            w, h = (0.20, 0.27) if P else (0.30, 0.42)
            x, y = -1.12 + (0.25 if P else 0.38) * (k % (9 if P else 6)), (1.10 if k < 9 else 1.60) + 0.05 * (k * 3 % 4) + (0 if P else 0.2)
            m.quad(c[k * 4 % 11], (x, y, 0.042), (x + w, y, 0.042), (x + w, y + h, 0.042), (x, y + h, 0.042))
            if P:
                m.quad("un_ink", (x + 0.03, y + h - 0.07, 0.048), (x + w - 0.03, y + h - 0.07, 0.048), (x + w - 0.03, y + h - 0.04, 0.048), (x + 0.03, y + h - 0.04, 0.048))

    @part("un_rack", tags="services")                      # free papers and leaflets
    def _(m, P):
        m.box("un_crimson", -0.26, 0, -0.22, 0.26, 1.05, 0.16, "-y"), m.box("un_ink", -0.21, 0.55, 0.16, 0.21, 0.92, 0.17, "-z")
        m.box("un_white", -0.18, 0.60, 0.17, 0.18, 0.88, 0.19, "-z")
        if P:
            P.solid(-0.26, -0.22, 0.26, 0.19, 1.05)
