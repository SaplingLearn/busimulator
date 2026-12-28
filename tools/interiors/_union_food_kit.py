"""Materials and furniture of the student union's food court (_union_food.py). What was seen in which picture:
refs/survey/student-union-food-court.md. No names, no logos.

Chairs, stools, tables, columns and most lamps are those of _union_kit.py (un_...); here is what only the food court has.
"""
import math

from ._cds_kit import face
from ._materials import M

ON = dict(glow_on="always")
MATERIALS = {
    # floors, walls
    "uf_stone": M((206, 200, 188), "tile", 0.6, 0.04, 0.35), "uf_plank": M((74, 60, 54), "boards", 0.18, 0.12, 0.35), "uf_edge": M((58, 60, 64), "tile", 0.3, 0.05, 0.3),
    "uf_blue": M((104, 116, 130), "tile", 0.42, 0.10, 0.5), "uf_carpet": M((142, 136, 126), "carpet"), "uf_mosaic": M((196, 194, 188), "tile", 0.075, 0.30, 0.3),
    "uf_tile": M((238, 237, 232), "tile_brick", 0.15, 0.02, 0.4), "uf_white": M((240, 239, 234), "plaster"), "uf_ceil": M((240, 240, 237), "grid", 1.2),
    "uf_grey": M((112, 122, 134), "plaster"), "uf_slate": M((78, 86, 96), "plaster"), "uf_black": M((32, 32, 34), gloss=0.35), "uf_taupe": M((184, 170, 150), "tile", 0.6, 0.03, 0.2), "uf_brown": M((116, 104, 96), "tile", 0.6, 0.03, 0.2),
    "uf_green": M((132, 184, 50), "tile", 0.2, 0.06, 0.45), "uf_brick_blue": M((92, 124, 148), "tile_brick", 0.075, 0.09, 0.5), "uf_pattern": M((198, 198, 194), "tile", 0.2, 0.04, 0.35), "uf_ink": M((88, 90, 92), gloss=0.3),
    "uf_red": M((186, 38, 44), gloss=0.4), "uf_dark_wood": M((66, 50, 44), "wood", gloss=0.25), "uf_top_dark": M((58, 58, 62), "stone", 0.9, 0.2, 0.6), "uf_top_white": M((232, 230, 224), "stone", 1.2, 0.05, 0.5),
    # furniture
    "uf_plank_top": M((150, 104, 72), "boards_u", 0.09, 0.22, 0.2), "uf_oak": M((214, 176, 124), "boards_u", 0.06, 0.05, 0.25), "uf_frame": M((158, 150, 128), "metal", gloss=0.35), "uf_foot": M((142, 148, 154), "metal", gloss=0.35),
    "uf_wire": M((186, 190, 192), gloss=0.6), "uf_vinyl": M((96, 94, 90), gloss=0.2), "uf_wave": M((126, 152, 156), "wood", gloss=0.05), "uf_teal": M((34, 104, 112), gloss=0.15), "uf_cap": M((176, 170, 160), "stone", 0.9, 0.06, 0.4),
    "uf_coral": M((206, 62, 52)),
    # light, screens, signs
    "uf_glow": M((255, 250, 238), glow=1.0, **ON), "uf_bulb": M((255, 246, 222), glow=1.0, **ON), "uf_screen_dark": M((30, 40, 58), glow=0.5, glow_on="screen", gloss=0.4), "uf_screen_white": M((232, 236, 238), glow=0.7, glow_on="screen", gloss=0.4),
    "uf_screen_pink": M((214, 40, 128), glow=0.7, glow_on="screen"), "uf_screen_gold": M((240, 176, 56), glow=0.7, glow_on="screen"), "uf_screen_green": M((96, 170, 70), glow=0.7, glow_on="screen"), "uf_screen_blue": M((50, 120, 190), glow=0.7, glow_on="screen"),
    "uf_screen_food": M((190, 96, 50), glow=0.6, glow_on="screen"), "uf_sign_red": M((214, 40, 36), glow=0.6, **ON), "uf_sign_teal": M((36, 150, 172), glow=0.2, **ON), "uf_sign_lime": M((186, 214, 50), glow=0.2, **ON), "uf_sign_white": M((244, 244, 240), glow=0.2, **ON),
    # food
    "uf_rice": M((240, 234, 214)), "uf_curry": M((214, 118, 38), gloss=0.3), "uf_red_curry": M((180, 62, 34), gloss=0.3), "uf_spinach": M((74, 104, 44)), "uf_brown_food": M((132, 78, 42), gloss=0.2), "uf_salad": M((112, 160, 66)), "uf_tomato": M((198, 52, 42)),
    "uf_corn": M((236, 198, 82)), "uf_salmon": M((234, 128, 92)), "uf_nori": M((34, 44, 38)), "uf_bun": M((206, 150, 86)), "uf_bag": M((190, 150, 104)), "uf_lid": M((52, 140, 72)),
}


def parts(K):
    def part(name, far=True, mount="floor", tags=""):
        def deco(f):
            p = K.part(name, mount, tags)
            f(p, p)
            if far:
                f(p.far, None)
        return deco

    # ---- seats -------------------------------------------------------------------------------------------------------
    @part("uf_stool_diner", tags="stools")                 # red cushion on a chrome post, fixed to the floor
    def _(m, P):
        n = 10 if P else 6
        m.lathe("uf_wire", 0, 0, [(0.17, 0), (0.15, 0.03), (0.045, 0.06), (0.04, 0.60), (0.17, 0.66), (0.19, 0.68)] if P else [(0.16, 0), (0.05, 0.04), (0.04, 0.62), (0.18, 0.68)], n, caps=False)
        m.cyl("uf_red", 0, 0, 0.68, 0.755, 0.19, n=n)
        if P:
            P.solid(-0.19, -0.19, 0.19, 0.19, 0.75)

    @part("uf_bench", tags="chairs")                       # one side of a booth: grey vinyl, a back of woven blue and grey, teal behind
    def _(m, P):
        m.box("uf_black", -0.60, 0, -0.10, 0.60, 0.10, 0.20, "+y")
        (m.chamfer_box if P else m.box)("uf_vinyl", -0.64, 0.30, -0.20, 0.64, 0.46, 0.27, *([0.02] if P else []))
        m.box("uf_wave", -0.63, 0.46, -0.22, 0.63, 0.98, -0.14, "-y")
        m.box("uf_teal", -0.66, 0, -0.29, 0.66, 1.05, -0.22)
        m.box("uf_cap", -0.67, 1.05, -0.30, 0.67, 1.08, -0.12)
        if P:
            for x in (-0.21, 0.21):
                m.box("uf_ink", x - 0.004, 0.48, -0.14, x + 0.004, 0.96, -0.138, "-z")
            P.solid(-0.66, -0.12, 0.66, 0.27, 0.46), P.solid(-0.66, -0.29, 0.66, -0.12, 1.08)

    # ---- lamps -------------------------------------------------------------------------------------------------------
    @part("uf_line_hung", mount="ceiling", tags="lights")  # the same in an aluminium bar on wires
    def _(m, P):
        m.box("aluminium", -1.45, -0.62, -0.05, 1.45, -0.54, 0.05, "-y")
        face(m, "uf_glow", [(-1.45, -0.62, -0.05), (1.45, -0.62, -0.05), (1.45, -0.62, 0.05), (-1.45, -0.62, 0.05)], (0, -1, 0))
        for x in (-1.2, 1.2) if P else ():
            m.rod("uf_wire", (x, -0.54, 0), (x, 0, 0), 0.004, 3)
        if P:
            P.light(-0.7, -0.75, 0, 1.1), P.light(0.7, -0.75, 0, 1.1)

    @part("uf_heat_lamp", mount="ceiling", tags="lights")  # over the hot pans: a black cone on a coiled cord
    def _(m, P):
        m.rod("uf_black", (0, -0.5, 0), (0, 0, 0), 0.014, 3)
        m.lathe("uf_black", 0, 0, [(0.13, -0.80), (0.05, -0.58), (0.035, -0.48)], 8 if P else 5)

    # ---- counters: 1.2 m each, the guest at +z, whoever serves at -z (the dresser: nobody) ---------------------------------------------------
    def counter(style, top, h=0.95, w=0.6, d=0.40):
        @part("uf_dresser_self" if style == "self" else "uf_counter_" + style, tags="counters")
        def _(m, P):
            m.box("uf_black", -w, 0, -d, w, 0.12, d - 0.02, "+y-x+x")
            z = d - 0.015
            body = {"white": "uf_tile", "self": "uf_tile", "blue": "uf_brick_blue", "star": "uf_pattern", "stripe": "uf_top_white", "diner": "uf_tile", "dark": "uf_dark_wood"}[style]
            m.box(body, -w, 0.12, -d, w, h - 0.05, z, "-y+y")
            m.box(top, -w, h - 0.05, -d - 0.02, w, h, d + 0.03, "-x+x" if P else "-x+x-y")
            m.box("uf_glow", -w, h - 0.075, z, w, h - 0.055, z + 0.012, "-z-x+x")
            q = lambda mat, *p: face(m, mat, [(x, y, z + 0.002) for x, y in p], (0, 0, 1))
            if style == "star" and P:                      # every tile an eight-pointed flower
                for i in range(6):
                    for j in range(4):
                        x, y = -w + 0.2 * i + 0.1, 0.12 + 0.19 * j + 0.095
                        for a in range(4):
                            c, s = math.cos(a * math.pi / 2), math.sin(a * math.pi / 2)
                            q("uf_ink", *[(x + c * a_ - s * b_, y + s * a_ + c * b_) for a_, b_ in ((0.012, 0), (0.05, -0.024), (0.088, 0), (0.05, 0.024))])
            elif style == "star":
                for i in range(6):
                    for j in range(2):
                        x, y = -w + 0.2 * i + 0.1, 0.30 + 0.38 * j
                        q("uf_ink", (x - 0.05, y), (x, y - 0.1), (x + 0.05, y), (x, y + 0.1))
            if style == "stripe":                          # panels of black and white bars, every other one the other way
                for i in range(3 if P else 2):
                    n = 3 if P else 2
                    for j in range(n):
                        a, b, k = -w + 2 * w * i / n, 0.12 + 0.77 * j / n, 1 if (i + j) % 2 else -1
                        W, H = 2 * w / n, 0.77 / n
                        for t in (0.02, 0.37, 0.72):
                            p = [(t, 0), (t + 0.17, 0), (t + 0.27, 1), (t + 0.10, 1)] if k > 0 else [(0, t), (0, t + 0.17), (1, t + 0.27), (1, t + 0.10)]
                            q("uf_black", *[(a + W * u, b + H * v) for u, v in p])
            if style == "diner":                           # white tile, a band of red diamonds between black lines
                m.box("uf_black", -w, 0.60, z, w, 0.615, z + 0.004, "-z-x+x"), m.box("uf_black", -w, 0.785, z, w, 0.80, z + 0.004, "-z-x+x")
                for i in range(8):
                    x = -w + 0.15 * (i + 0.5)
                    q("uf_red", (x - 0.075, 0.70), (x, 0.62), (x + 0.075, 0.70), (x, 0.78))
                for x in (-0.38, 0.22) if P else ():
                    q("uf_ink", (x - 0.05, 0.30), (x + 0.05, 0.30), (x + 0.05, 0.40), (x - 0.05, 0.40))
            if P:
                P.solid(-w, -d, w, d, h)
    for s, t in (("white", "uf_top_dark"), ("self", "uf_top_dark"), ("blue", "uf_top_white"), ("star", "uf_top_white"), ("stripe", "uf_top_white"), ("diner", "uf_top_white"), ("dark", "uf_top_dark")):
        counter(s, t)

    # ---- on the counters: y 0 is the counter's top ---------------------------------------------------------------------
    @part("uf_guard", tags="counters")                     # 1.2 m of glass before the food, clipped between steel posts
    def _(m, P):
        for x in (-0.57, 0.57):
            m.box("stainless", x - 0.015, 0, 0.27, x + 0.015, 0.46, 0.30, "-y")
        m.sheet("glass", (-0.59, 0.06, 0.31), (0.59, 0.06, 0.31), (0.59, 0.50, 0.24), (-0.59, 0.50, 0.24))
        if P:
            m.sheet("glass", (-0.59, 0.50, 0.23), (0.59, 0.50, 0.23), (0.59, 0.50, 0.0), (-0.59, 0.50, 0.0))

    def pans(name, foods):
        @part(name, tags="food")
        def _(m, P):
            m.box("stainless", -0.58, 0, -0.27, 0.58, 0.02, 0.23, "-y")
            n = len(foods) // 2
            for i, c in enumerate(foods):
                x, z = -0.58 + 1.16 * (i % n + 0.5) / n, -0.15 + 0.25 * (i // n)
                a = 0.58 / n - 0.02
                m.box("uf_black", x - a, 0.02, z - 0.11, x + a, 0.024, z + 0.11, "-y")
                if P:                                      # heaped in the middle
                    r = [(x - a + 0.01, z + 0.10), (x + a - 0.01, z + 0.10), (x + a - 0.01, z - 0.10), (x - a + 0.01, z - 0.10)]
                    t = (x + 0.02 * (i % 3 - 1), 0.07, z)
                    for k in range(4):
                        (ax, az), (bx, bz) = r[k], r[(k + 1) % 4]
                        m.tri(c, (ax, 0.026, az), (bx, 0.026, bz), t)
                    if i % 2:
                        m.rod("stainless", (x + 0.04, 0.05, z), (x + 0.10, 0.17, z - 0.12), 0.007, 3)
                else:
                    m.box(c, x - a + 0.01, 0.024, z - 0.10, x + a - 0.01, 0.045, z + 0.10, "-y")
    pans("uf_pans_curry", ("uf_rice", "uf_curry", "uf_red_curry", "uf_spinach", "uf_corn", "uf_curry", "uf_salad", "uf_rice"))
    pans("uf_pans_wok", ("uf_rice", "uf_bun", "uf_brown_food", "uf_red_curry", "uf_salad", "uf_curry"))
    pans("uf_pans_taco", ("uf_rice", "uf_nori", "uf_brown_food", "uf_tomato", "uf_corn", "uf_spinach", "uf_salad", "uf_rice"))
    pans("uf_pans_grain", ("uf_salad", "uf_corn", "uf_tomato", "uf_spinach", "uf_bun", "uf_salad", "uf_rice", "uf_red_curry"))

    @part("uf_wraps", tags="food")                         # sandwiches and wraps on boards, a card before each
    def _(m, P):
        for k in range(3):
            x = -0.38 + 0.38 * k
            m.box("uf_oak", x - 0.16, 0, -0.15, x + 0.16, 0.02, 0.15, "-y")
            for i in range(3):
                z = -0.10 + 0.10 * i
                (m.chamfer_box if P else m.box)("uf_bun", x - 0.12, 0.02, z - 0.035, x + 0.12, 0.085, z + 0.035, *([0.018] if P else ["-y"]))
                if P:
                    m.box("uf_salad", x - 0.122, 0.045, z - 0.037, x + 0.122, 0.055, z + 0.037, "-y+y")
            m.box("uf_black", x - 0.06, 0, 0.17, x + 0.06, 0.09, 0.175, "-y")

    @part("uf_sushi", tags="food")                         # a cold glass case with rows of rolls
    def _(m, P):
        m.box("stainless", -0.58, 0, -0.18, 0.58, 0.06, 0.20, "-y")
        for j in range(2):
            for i in range(12 if P else 6):
                w = 1.08 / (12 if P else 6)
                x = -0.54 + w * (i + 0.5)
                m.box("uf_rice", x - w * 0.36, 0.06, -0.12 + 0.15 * j, x + w * 0.36, 0.10, -0.04 + 0.15 * j, "-y")
                m.box(("uf_salmon", "uf_nori", "uf_salmon", "uf_corn", "uf_tomato", "uf_salad")[(i // (3 if P else 2) + j) % 6], x - w * 0.34, 0.10, -0.125 + 0.15 * j, x + w * 0.34, 0.115, -0.035 + 0.15 * j, "-y")
        m.sheet("glass", (-0.58, 0.06, 0.20), (0.58, 0.06, 0.20), (0.58, 0.28, 0.12), (-0.58, 0.28, 0.12))
        m.sheet("glass", (-0.58, 0.28, 0.12), (0.58, 0.28, 0.12), (0.58, 0.30, -0.18), (-0.58, 0.30, -0.18))

    @part("uf_shakes", tags="food")                        # three mixers of steel and mint green, glasses before them
    def _(m, P):
        for k in range(3):
            x = -0.24 + 0.24 * k
            m.box("uf_white", x - 0.06, 0, -0.10, x + 0.06, 0.05, 0.08, "-y")
            m.box("uf_teal", x - 0.045, 0.05, -0.10, x + 0.045, 0.42, -0.04, "-y")
            m.box("uf_teal", x - 0.05, 0.40, -0.10, x + 0.05, 0.50, 0.06)
            m.cyl("stainless", x, 0.02, 0.12, 0.30, 0.045, n=7 if P else 4)
        if P:
            for x in (-0.36, 0.36):
                m.lathe("uf_salmon", x, 0.05, [(0.03, 0), (0.045, 0.15), (0.03, 0.19)], 6)

    @part("uf_baskets", tags="food")                       # burgers and fries in red baskets
    def _(m, P):
        for k in range(3):
            x = -0.34 + 0.34 * k
            m.box("uf_red", x - 0.13, 0, -0.10, x + 0.13, 0.05, 0.10, "-y")
            m.box("uf_white", x - 0.12, 0.05, -0.09, x + 0.12, 0.054, 0.09, "-y")
            m.lathe("uf_bun", x - 0.05, 0, [(0.055, 0.054), (0.06, 0.09), (0.03, 0.13)], 7 if P else 5)
            for i in range(5 if P else 2):
                m.box("uf_corn", x + 0.03 + 0.018 * i, 0.054, -0.06, x + 0.042 + 0.018 * i, 0.10 + 0.01 * (i % 3), 0.04, "-y")

    @part("uf_pickup", tags="counters")                    # black shelves for orders: bags and boxes; stands on a counter
    def _(m, P):
        for x in (-0.45, 0.45):
            for z in (-0.16, 0.16):
                m.box("uf_black", x - 0.012, 0, z - 0.012, x + 0.012, 0.92, z + 0.012, "-y")
        for k, y in enumerate((0.04, 0.46, 0.90)):
            m.box("uf_dark_wood", -0.45, y - 0.02, -0.17, 0.45, y, 0.17)
            for i in range(4 if k < 2 else 0):
                x = -0.33 + 0.22 * i
                if (i + k) % 3 == 2:
                    m.box("uf_lid", x - 0.09, y, -0.09, x + 0.09, y + 0.07, 0.09, "-y")
                elif (i + k) % 3 == 0:
                    m.box("uf_bag", x - 0.08, y, -0.06, x + 0.08, y + 0.27, 0.06, "-y")
                else:
                    m.box("uf_rice", x - 0.08, y, -0.08, x + 0.08, y + 0.12, 0.08, "-y")

    @part("uf_cutlery", tags="counters")                   # wooden forks and napkins in a bamboo box, two bottles of sauce
    def _(m, P):
        m.box("uf_oak", -0.16, 0, -0.10, 0.10, 0.26, 0.10, "-y")
        for i in range(3):
            m.box("uf_black", -0.14 + 0.08 * i, 0.08, 0.10, -0.08 + 0.08 * i, 0.22, 0.104, "-z")
        for x, c in ((0.18, "uf_tomato"), (0.27, "uf_corn")):
            m.lathe(c, x, 0.02, [(0.034, 0), (0.034, 0.13), (0.012, 0.18), (0.008, 0.23)], 6 if P else 4)

    @part("uf_soda", tags="counters")                      # drinks machine: a lit front, eight taps, a drip tray
    def _(m, P):
        m.box("uf_black", -0.52, 0, -0.30, 0.52, 0.95, 0.02, "-y")
        m.box("uf_black", -0.52, 0.62, 0.02, 0.52, 0.95, 0.20)
        m.box("uf_screen_blue", -0.49, 0.65, 0.20, 0.49, 0.92, 0.206, "-z")
        m.box("stainless", -0.50, 0, 0.02, 0.50, 0.03, 0.28, "-y")
        for i in range(8 if P else 4):
            x = -0.42 + 0.12 * i if P else -0.36 + 0.24 * i
            m.box(("uf_red", "uf_corn", "uf_lid", "uf_white")[i % 4], x - 0.035, 0.68, 0.206, x + 0.035, 0.76, 0.212, "-z")
            m.box("stainless", x - 0.015, 0.54, 0.09, x + 0.015, 0.62, 0.13, "+y")

    # ---- free standing, on walls ---------------------------------------------------------------------------------------
    @part("uf_kiosk")                                      # one orders and pays by oneself: a tall screen on a foot
    def _(m, P):
        m.box("uf_black", -0.24, 0, -0.20, 0.24, 0.03, 0.20)
        m.box("uf_black", -0.10, 0.03, -0.08, 0.10, 0.80, 0.02, "-y")
        with m.at(0, 1.18, 0.0, rx=-12):
            m.box("uf_black", -0.22, -0.40, -0.05, 0.22, 0.40, 0.01)
            m.quad("uf_screen_white", (-0.20, -0.36, 0.012), (0.20, -0.36, 0.012), (0.20, 0.37, 0.012), (-0.20, 0.37, 0.012))
            m.quad("uf_screen_pink", (-0.20, 0.24, 0.014), (0.20, 0.24, 0.014), (0.20, 0.37, 0.014), (-0.20, 0.37, 0.014))
            for i in range(6 if P else 0):
                x, y = -0.10 + 0.20 * (i % 2), 0.14 - 0.17 * (i // 2)
                m.quad(("uf_screen_food", "uf_screen_gold", "uf_screen_green")[i % 3], (x - 0.08, y - 0.06, 0.014), (x + 0.08, y - 0.06, 0.014), (x + 0.08, y + 0.06, 0.014), (x - 0.08, y + 0.06, 0.014))
        m.box("uf_black", 0.10, 0.72, 0.02, 0.19, 0.86, 0.10)
        if P:
            P.solid(-0.24, -0.20, 0.24, 0.20, 1.5)

    @part("uf_belt")                                       # two black posts with a belt between them, 1.6 m along x
    def _(m, P):
        for x in (-0.8, 0.8):
            m.cyl("uf_black", x, 0, 0, 0.03, 0.17, n=9 if P else 5)
            m.cyl("uf_black", x, 0, 0.03, 0.98, 0.03, n=6 if P else 3)
        m.box("uf_black", -0.78, 0.86, -0.004, 0.78, 0.91, 0.004, "-x+x")
        if P:
            P.solid(-0.86, -0.06, 0.86, 0.06, 0.98)

    def screen(name, ground, bar, head):
        @part(name, mount="wall", tags="walls")            # a menu on a screen 1.24 m wide: dishes as bars, a plate
        def _(m, P):
            m.box("uf_black", -0.62, 0, 0, 0.62, 0.70, 0.05, "-z")
            q = lambda c, a, b, x, y, z=0.053: m.quad(c, (a, b, z), (x, b, z), (x, y, z), (a, y, z))
            q(ground, -0.60, 0.02, 0.60, 0.68, 0.0515)
            q(head, -0.57, 0.56, 0.10, 0.63)
            if P:
                for i in range(2):
                    for j in range(5):
                        w = 0.16 + 0.03 * ((i * 3 + j * 2) % 4)
                        q(bar, -0.57 + 0.36 * i, 0.44 - 0.085 * j, -0.57 + 0.36 * i + w, 0.475 - 0.085 * j)
                m._fan("uf_screen_white", [(0.38 + 0.18 * math.cos(2 * math.pi * k / 12), 0.32 + 0.18 * math.sin(2 * math.pi * k / 12), 0.053) for k in range(12)])
                m._fan("uf_screen_food", [(0.38 + 0.13 * math.cos(2 * math.pi * k / 10), 0.32 + 0.13 * math.sin(2 * math.pi * k / 10), 0.055) for k in range(10)])
            else:
                q(bar, -0.57, 0.14, 0.10, 0.40), q("uf_screen_food", 0.24, 0.18, 0.52, 0.46)
    screen("uf_menu_pink", "uf_screen_white", "uf_screen_pink", "uf_screen_pink")
    screen("uf_menu_dark", "uf_screen_dark", "uf_screen_white", "uf_screen_gold")
    screen("uf_menu_green", "uf_screen_white", "uf_screen_green", "uf_screen_green")
    screen("uf_menu_blue", "uf_screen_blue", "uf_screen_white", "uf_screen_gold")
