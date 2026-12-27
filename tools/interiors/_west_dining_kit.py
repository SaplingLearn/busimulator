"""Materials and furniture of west_dining.py. What was seen in which picture: refs/survey/west-dining.md. No names, no logos.

Hundreds of these stand in one view, so the chair has about 60 triangles near by and half of that farther off.
"""
import math

from ._cds_kit import face
from ._materials import M

MATERIALS = {
    "wd_cream": M((232, 222, 200), "plaster"), "wd_taupe": M((168, 152, 134), "plaster"), "wd_dark": M((74, 58, 48), "plaster"), "wd_tbar": M((48, 38, 32)),
    "wd_tile_white": M((234, 232, 224), "tile_brick", 0.076, 0.03, 0.4), "wd_liner": M((36, 34, 34), gloss=0.4), "wd_terra_line": M((190, 104, 66), "tile", 0.15, 0.08, 0.35),
    "wd_floor": M((206, 168, 132), "tile", 0.45, 0.07, 0.3), "wd_floor_terra": M((176, 104, 74), "tile", 0.45, 0.08, 0.3), "wd_floor_dark": M((72, 82, 78), "tile", 0.45, 0.06, 0.3),
    "wd_carpet": M((118, 108, 98), "carpet"), "wd_carpet_line": M((88, 82, 78), "carpet"), "wd_mat": M((58, 56, 56), "carpet"),
    "wd_stone": M((166, 138, 106), "brick"), "wd_stone_b": M((140, 114, 88), "stone", 0.32, 0.10), "wd_black": M((34, 33, 34), gloss=0.35), "wd_granite": M((52, 48, 48), "stone", 0.9, 0.3, 0.6),
    "wd_olive": M((112, 116, 74), "boards", 0.06, 0.05, 0.1), "wd_maple": M((206, 160, 104), "wood", gloss=0.2), "wd_cherry": M((166, 84, 44), "wood", gloss=0.25),
    "wd_weather": M((150, 130, 108), "boards_u", 0.12, 0.16, 0.05), "wd_mustard": M((206, 160, 58), gloss=0.2), "wd_mosaic": M((120, 128, 128), "tile", 0.05, 0.22, 0.4),
    "wd_mosaic_green": M((78, 120, 96), "tile", 0.05, 0.25, 0.45), "wd_copper": M((196, 112, 70), "metal", gloss=0.6), "wd_white": M((238, 238, 234), gloss=0.2),
    "wd_vinyl": M((158, 88, 48), gloss=0.2), "wd_vinyl_brown": M((92, 62, 46), gloss=0.2), "wd_tube": M((186, 188, 188), gloss=0.45),
    "wd_shade": M((246, 224, 178), glow=0.75, glow_on="always"), "wd_glow": M((255, 236, 200), glow=1.0, glow_on="always"), "wd_amber": M((226, 120, 52), glow=0.8, glow_on="always"),
    "wd_ink": M((52, 42, 36)), "wd_sign": M((244, 232, 206)), "wd_dim": M((26, 26, 28)), "wd_ok": M((70, 190, 110), glow=0.8, glow_on="always"),
    "wd_bread": M((198, 146, 82)), "wd_cake": M((120, 72, 48)), "wd_berry": M((184, 54, 62)), "wd_leaf": M((96, 144, 62)), "wd_banana": M((234, 202, 74)), "wd_apple": M((178, 44, 38)),
    "wd_orange": M((232, 140, 48)), "wd_milk": M((240, 240, 236)), "wd_flake": M((214, 164, 88)), "wd_hoop": M((206, 92, 76)),
}

TOPS = ("#d9cfb8", "#a9a49a", "#8a6a50", "#d9cfb8", "#8a6a50")


def parts(K):
    def part(name, far=True, mount="floor", tags=""):
        def deco(f):
            p = K.part(name, mount, tags)
            f(p, p)
            if far:
                f(p.far, None)
        return deco

    @part("wd_chair", tags="chairs")                       # aluminium tube, black seat and back
    def _(m, P):
        m.box("wd_black", -0.21, 0.42, -0.19, 0.21, 0.455, 0.22, "" if P else "-y")
        m.box("wd_black", -0.20, 0.60, -0.245, 0.20, 0.82, -0.22)
        for s in (-1, 1):
            if P:
                m.rod("wd_tube", (s * 0.215, 0, 0.21), (s * 0.20, 0.44, 0.18), 0.012, 3)
                m.rod("wd_tube", (s * 0.215, 0, -0.26), (s * 0.205, 0.44, -0.18), 0.012, 3)
                m.rod("wd_tube", (s * 0.205, 0.44, -0.18), (s * 0.205, 0.80, -0.225), 0.012, 3)
            else:
                face(m, "wd_tube", [(s * 0.21, 0, 0.21), (s * 0.21, 0, 0.18), (s * 0.21, 0.42, 0.16), (s * 0.21, 0.42, 0.19)], (s, 0, 0))
                face(m, "wd_tube", [(s * 0.21, 0, -0.26), (s * 0.21, 0, -0.23), (s * 0.21, 0.62, -0.20), (s * 0.21, 0.62, -0.23)], (s, 0, 0))
        if P:
            P.solid(-0.22, -0.25, 0.22, 0.22, 0.82)

    def pedestal(m, P, x, h, r=0.27):
        m.cyl("wd_black", x, 0, 0.03, h, 0.03, n=5 if P else 3, caps=False)
        if P:
            m.box("wd_black", x - r, 0, -0.03, x + r, 0.03, 0.03)
            m.box("wd_black", x - 0.03, 0, -r, x + 0.03, 0.031, r)

    @part("wd_table", tags="tables")                       # for four: x along the sides one sits at
    def _(m, P):
        m.box("paint_tint", -0.56, 0.712, -0.38, 0.56, 0.742, 0.38, "-y" if not P else "")
        pedestal(m, P, 0, 0.712, 0.32)
        if P:
            P.tint("paint_tint"), P.solid(-0.56, -0.38, 0.56, 0.38, 0.742)

    @part("wd_table_two", tags="tables")
    def _(m, P):
        m.box("paint_tint", -0.34, 0.712, -0.34, 0.34, 0.742, 0.34, "-y" if not P else "")
        pedestal(m, P, 0, 0.712)
        if P:
            P.tint("paint_tint"), P.solid(-0.34, -0.34, 0.34, 0.34, 0.742)

    @part("wd_table_round", tags="tables")
    def _(m, P):
        m.cyl("paint_tint", 0, 0, 0.712, 0.742, 0.54, n=14 if P else 8)
        pedestal(m, P, 0, 0.712, 0.32)
        if P:
            P.tint("paint_tint"), P.solid(-0.45, -0.45, 0.45, 0.45, 0.742)

    @part("wd_table_bar", tags="tables")
    def _(m, P):
        m.cyl("paint_tint", 0, 0, 1.02, 1.05, 0.38, n=12 if P else 7)
        pedestal(m, P, 0, 1.02)
        if P:
            P.tint("paint_tint"), P.solid(-0.22, -0.22, 0.22, 0.22, 1.05)

    @part("wd_stool", tags="stools")
    def _(m, P):
        m.cyl("wd_black", 0, 0, 0.70, 0.75, 0.18, n=8 if P else 5)
        for a in (45, 135, 225, 315) if P else (45, 225):
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            m.rod("wd_tube", (c * 0.22, 0, s * 0.22), (c * 0.13, 0.70, s * 0.13), 0.012, 3)
        if P:
            P.solid(-0.19, -0.19, 0.19, 0.19, 0.75)

    @part("wd_bench", tags="chairs")                       # one side of a booth: 1.2 m, high back, olive ends
    def _(m, P):
        m.box("wd_black", -0.58, 0, -0.22, 0.58, 0.10, 0.18)
        m.box("wd_olive", -0.60, 0.10, -0.26, 0.60, 0.34, 0.22, "-y")
        (m.chamfer_box if P else m.box)("paint_tint", -0.57, 0.34, -0.20, 0.57, 0.46, 0.25)
        m.box("paint_tint", -0.57, 0.46, -0.22, 0.57, 1.06, -0.12)
        for s in (-1, 1):
            m.box("wd_olive", s * 0.60 - 0.02, 0, -0.27, s * 0.60 + 0.02, 1.06, 0.24)
        m.box("wd_maple", -0.62, 1.06, -0.28, 0.62, 1.10, -0.10)
        if P:
            P.tint("paint_tint"), P.solid(-0.62, -0.28, 0.62, 0.25, 1.1)

    # ---- lamps
    @part("wd_drum", mount="ceiling", tags="lights")       # the large drum: parchment between dark ribs
    def _(m, P):
        n, r = (18, 0.74) if P else (9, 0.74)
        m.lathe("wd_shade", 0, 0, [(r, -0.78), (r, -0.36)], n, caps=False)
        m.cyl("wd_glow", 0, 0, -0.775, -0.77, r - 0.02, n=n)
        for y0, y1 in ((-0.80, -0.76), (-0.38, -0.34)):
            m.lathe("wd_black", 0, 0, [(r + 0.012, y0), (r + 0.012, y1)], n, caps=False)
        if P:
            for k in range(6):
                a = 2 * math.pi * (k + 0.5) / 6
                c, s = math.cos(a), math.sin(a)
                m.rod("wd_black", (c * (r + 0.005), -0.79, s * (r + 0.005)), (c * (r + 0.005), -0.35, s * (r + 0.005)), 0.012, 3)
            for a in (0, 120, 240):
                c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
                m.rod("wd_black", (c * 0.5, -0.36, s * 0.5), (0, 0, 0), 0.006, 3)
            P.light(0, -0.9, 0, 1.6)
        else:
            m.rod("wd_black", (0, -0.36, 0), (0, 0, 0), 0.01, 3)

    @part("wd_lamp_low", tags="lights")                    # stands on the low partition
    def _(m, P):
        m.cyl("wd_tube", 0, 0, 0, 0.34, 0.014, n=4, caps=False)
        m.lathe("wd_shade", 0, 0, [(0.17, 0.32), (0.17, 0.62)], 10 if P else 6)
        if P:
            for y in (0.32, 0.61):
                m.lathe("wd_black", 0, 0, [(0.175, y), (0.175, y + 0.015)], 10, caps=False)
            P.light(0, 0.7, 0, 0.35)

    @part("wd_spot", far=False, mount="ceiling", tags="lights")
    def _(m, P):
        m.lathe("wd_white", 0, 0, [(0.10, -0.012), (0.105, 0)], 7, caps=False)
        m._fan("wd_glow", [(0.10 * math.cos(-2 * math.pi * k / 7), -0.011, 0.10 * math.sin(-2 * math.pi * k / 7)) for k in range(7)][::-1])
        P.light(0, -0.25, 0, 0.55)

    @part("wd_drop", mount="ceiling", tags="lights")       # little amber glasses over the counters
    def _(m, P):
        m.rod("wd_black", (0, -0.62, 0), (0, 0, 0), 0.005, 3)
        m.lathe("wd_amber", 0, 0, [(0.075, -0.80), (0.05, -0.62)], 7 if P else 4)

    # ---- fixed things
    @part("wd_stone_column", tags="walls")                 # 3.1 m high, ledgestone on a black foot, a lamp on two sides
    def _(m, P):
        m.box("wd_black", -0.47, 0, -0.47, 0.47, 0.14, 0.47)
        m.box("wd_stone", -0.44, 0.14, -0.44, 0.44, 3.1, 0.44, "-y+y")
        if P:
            for y0, y1, x0, x1 in ((0.4, 0.62, -0.452, 0.02), (0.95, 1.12, -0.14, 0.452), (1.46, 1.70, -0.452, -0.05), (2.2, 2.36, 0.0, 0.452), (2.64, 2.8, -0.452, 0.1)):
                m.box("wd_stone_b", x0, y0, -0.452, x1, y1, 0.452, "-y+y")
                m.box("wd_stone_b", -0.452, y0 + 0.3, x0, 0.452, y1 + 0.27, x1, "-y+y")
        for s in (-1, 1):
            m.box("wd_shade", -0.13, 1.95, min(s * 0.455, s * 0.55), 0.13, 2.25, max(s * 0.455, s * 0.55))
        if P:
            P.solid(-0.47, -0.47, 0.47, 0.47, 3.1)

    @part("wd_round_column", tags="walls")
    def _(m, P):
        m.cyl("wd_cream", 0, 0, 0, 4.74, 0.24, n=14 if P else 8, caps=False)
        m.cyl("wd_black", 0, 0, 0, 0.12, 0.255, n=14 if P else 8)
        if P:
            P.solid(-0.22, -0.22, 0.22, 0.22, 4.74)

    @part("wd_gate")                                       # a cabinet of the row of gates; one walks through beside it, along z
    def _(m, P):
        m.box("stainless", -0.10, 0, -0.60, 0.10, 0.96, 0.60)
        m.box("wd_black", -0.105, 0.96, -0.61, 0.105, 0.99, 0.61)
        m.box("wd_ok", -0.04, 0.991, 0.40, 0.04, 0.995, 0.48, "-y")
        for s in (-1, 1):                                  # the flap stands open, along the cabinet
            m.sheet("glass", (s * 0.115, 0.30, -0.35), (s * 0.115, 0.30, 0.25), (s * 0.115, 1.12, 0.25), (s * 0.115, 1.12, -0.35))
        if P:
            P.solid(-0.12, -0.61, 0.12, 0.61, 1.0)

    @part("wd_reader")                                     # olive stand on wheels with the reader for cards
    def _(m, P):
        m.box("wd_olive", -0.32, 0.08, -0.24, 0.32, 1.02, 0.24, "-y")
        m.box("wd_maple", -0.36, 1.02, -0.28, 0.36, 1.06, 0.28)
        for x in (-0.26, 0.26):
            for z in (-0.18, 0.18):
                m.box("wd_black", x - 0.03, 0, z - 0.03, x + 0.03, 0.08, z + 0.03, "+y")
        with m.at(-0.05, 1.20, -0.04, rx=-20):
            m.box("wd_black", -0.15, -0.10, -0.012, 0.15, 0.10, 0.006)
            m.quad("screen", (-0.135, -0.085, 0.007), (0.135, -0.085, 0.007), (0.135, 0.085, 0.007), (-0.135, 0.085, 0.007))
        m.box("wd_black", -0.09, 1.06, -0.10, -0.01, 1.12, -0.02)
        m.box("wd_black", 0.18, 1.06, 0.05, 0.27, 1.10, 0.20)
        m.box("wd_ok", 0.205, 1.101, 0.08, 0.245, 1.103, 0.10, "-y")
        if P:
            P.solid(-0.36, -0.28, 0.36, 0.28, 1.06)

    # ---- on the counters
    @part("wd_cereal")                                     # eight clear dispensers with a wheel under each
    def _(m, P):
        for k in range(8):
            x = -0.91 + 0.26 * k
            c = ("wd_flake", "wd_hoop", "wd_cake", "wd_bread", "wd_flake", "wd_leaf", "wd_milk", "wd_orange")[k]
            m.box(c, x - 0.085, 0.34, -0.085, x + 0.085, 0.58 - 0.03 * (k * 3 % 4), 0.085)
            m.box("wd_black", x - 0.09, 0.72, -0.09, x + 0.09, 0.76, 0.09)
            m.box("wd_black", x - 0.05, 0.22, -0.05, x + 0.05, 0.34, 0.07)
            if P:
                m.box("glass", x - 0.092, 0.34, -0.092, x + 0.092, 0.72, 0.092, "-y+y")
                m.box("wd_tube", x - 0.035, 0.26, 0.07, x + 0.035, 0.31, 0.10)
        m.box("stainless", -1.04, 0.0, -0.12, 1.04, 0.02, 0.14)
        for x in (-1.03, 0, 1.03):
            m.box("stainless", x - 0.015, 0.02, -0.11, x + 0.015, 0.30, -0.08)
        m.box("stainless", -1.04, 0.28, -0.12, 1.04, 0.30, -0.06)

    @part("wd_milk_box")                                   # milk: a steel cabinet with two taps
    def _(m, P):
        m.box("stainless", -0.34, 0.16, -0.26, 0.34, 0.80, 0.20)
        m.box("wd_milk", -0.29, 0.42, 0.20, 0.29, 0.76, 0.205)
        for x in (-0.15, 0.15):
            m.box("wd_white", x - 0.03, 0.10, 0.12, x + 0.03, 0.30, 0.235)
        for x in (-0.3, 0.3):
            m.box("stainless", x - 0.03, 0, -0.22, x + 0.03, 0.16, 0.16)
        m.box("wd_black", -0.24, 0, 0.0, 0.24, 0.02, 0.26)

    @part("wd_soft_serve")
    def _(m, P):
        m.box("stainless", -0.26, 0, -0.34, 0.26, 0.86, 0.14)
        m.box("wd_white", -0.24, 0.46, 0.14, 0.24, 0.82, 0.16)
        for x in (-0.14, 0, 0.14):
            m.box("wd_black", x - 0.025, 0.36, 0.14, x + 0.025, 0.52, 0.24)
        m.box("wd_black", -0.22, 0, 0.14, 0.22, 0.03, 0.32)

    @part("wd_lemonade")                                   # a clear tank on a pump
    def _(m, P):
        for s, c in ((-0.16, "wd_banana"), (0.16, "wd_berry")):
            m.box("wd_black", s - 0.13, 0, -0.18, s + 0.13, 0.16, 0.14)
            m.box(c, s - 0.12, 0.17, -0.16, s + 0.12, 0.40, 0.10)
            m.box("glass", s - 0.13, 0.16, -0.17, s + 0.13, 0.54, 0.11, "-y+y")
            m.box("wd_black", s - 0.135, 0.54, -0.175, s + 0.135, 0.57, 0.115)
            m.box("wd_white", s - 0.02, 0.09, 0.14, s + 0.02, 0.17, 0.20)

    @part("wd_blenders")
    def _(m, P):
        for k, c in enumerate(("wd_berry", "wd_leaf", "wd_orange")):
            x = -0.3 + 0.3 * k
            m.box("wd_black", x - 0.09, 0, -0.10, x + 0.09, 0.18, 0.10)
            m.lathe(c, x, 0, [(0.05, 0.19), (0.068, 0.36)], 6)
            m.lathe("glass", x, 0, [(0.055, 0.18), (0.085, 0.46)], 6, caps=False)
            m.cyl("wd_black", x, 0, 0.46, 0.49, 0.085, n=6)

    @part("wd_fruit")                                      # bowls of wire: apples, bananas, oranges
    def _(m, P):
        for k, c in enumerate(("wd_apple", "wd_banana", "wd_orange")):
            x = -0.44 + 0.44 * k
            m.lathe("wd_black", x, 0, [(0.08, 0), (0.19, 0.13), (0.195, 0.14)], 9 if P else 6, caps=False)
            if c == "wd_banana":
                for j in range(4):
                    m.rod(c, (x - 0.12, 0.13 + 0.02 * (j % 2), -0.09 + 0.055 * j), (x + 0.11, 0.17, -0.07 + 0.05 * j), 0.022, 4, True)
            else:
                for a in range(5 if P else 3):
                    t = 2 * math.pi * a / 5
                    m.lathe(c, x + 0.10 * math.cos(t), 0.10 * math.sin(t), [(0.02, 0.09), (0.045, 0.13), (0.025, 0.17)], 6)
                m.lathe(c, x, 0, [(0.02, 0.13), (0.045, 0.17), (0.025, 0.21)], 6)

    @part("wd_microwave")
    def _(m, P):
        m.box("stainless", -0.27, 0, -0.20, 0.27, 0.31, 0.18)
        m.quad("wd_dim", (-0.24, 0.04, 0.181), (0.12, 0.04, 0.181), (0.12, 0.27, 0.181), (-0.24, 0.27, 0.181))
        m.box("wd_black", 0.13, 0.03, 0.18, 0.15, 0.28, 0.20)

    @part("wd_soup")                                       # three round wells with lids, ladles beside
    def _(m, P):
        m.box("stainless", -0.62, 0, -0.24, 0.62, 0.05, 0.24)
        for k, c in enumerate(("wd_orange", "wd_leaf", "wd_cake")):
            x = -0.40 + 0.40 * k
            m.cyl("wd_black", x, 0, 0.05, 0.13, 0.165, n=10 if P else 6, caps=False)
            m.cyl(c, x, 0, 0.10, 0.115, 0.16, n=10 if P else 6)
            m.lathe("stainless", x, -0.03, [(0.16, 0.14), (0.05, 0.19), (0.02, 0.21)], 8 if P else 5) if k != 1 else m.rod("stainless", (x + 0.05, 0.11, 0), (x + 0.16, 0.34, 0.03), 0.008, 3)

    @part("wd_utensils")                                   # three by three holders
    def _(m, P):
        for j in range(3):
            y, z = 0.12 * j, 0.10 - 0.13 * j
            m.box("wd_black", -0.24, 0, z - 0.065, 0.24, y + 0.10, z + 0.065, "-y")
            for i in range(3):
                x = -0.16 + 0.16 * i
                m.cyl("stainless", x, z, y + 0.10, y + 0.17, 0.055, n=6)
                if P:
                    for d in (-0.02, 0.015):
                        m.rod("wd_tube", (x + d, y + 0.12, z), (x + d * 2, y + 0.29, z + 0.01), 0.006, 3)

    @part("wd_cakes")                                      # trays of cookies, squares and slices
    def _(m, P):
        for k in range(3):
            x = -0.38 + 0.38 * k
            m.box("wd_white", x - 0.17, 0, -0.22, x + 0.17, 0.015, 0.22)
            for i in range(3):
                for j in range(4):
                    a, b = x - 0.11 + 0.11 * i, -0.165 + 0.11 * j
                    if k == 0 and P:
                        m.cyl("wd_bread", a, b, 0.015, 0.035, 0.045, n=6)
                    else:
                        m.box(("wd_bread", "wd_cake", "wd_berry")[k], a - 0.04, 0.015, b - 0.04, a + 0.04, 0.05 if k else 0.035, b + 0.04, "-y")

    @part("wd_pizzas")
    def _(m, P):
        for k in range(3):
            x = -0.48 + 0.48 * k
            m.cyl("wd_tube", x, 0, 0, 0.012, 0.22, n=10)
            m.cyl("wd_bread", x, 0, 0.012, 0.032, 0.205, n=10)
            m.cyl(("wd_orange", "wd_berry", "wd_banana")[k], x, 0, 0.032, 0.036, 0.18, n=10)
            if P:
                for a in range(6):
                    t = a * 1.05 + k
                    m.cyl(("wd_leaf", "wd_apple", "wd_leaf")[k], x + 0.11 * math.cos(t), 0.11 * math.sin(t), 0.036, 0.042, 0.026, n=5)

    @part("wd_bread_board")                                # the deli: loaves, a slicer
    def _(m, P):
        m.box("wd_maple", -0.55, 0, -0.18, 0.15, 0.025, 0.18)
        for k in range(4):
            m.chamfer_box("wd_bread", -0.52 + 0.16 * k, 0.025, -0.14, -0.40 + 0.16 * k, 0.11, 0.14, 0.03)
        m.box("stainless", 0.25, 0, -0.18, 0.62, 0.12, 0.16)
        with m.at(0.44, 0.27, 0.0, rx=90):
            m.cyl("wd_tube", 0, 0, -0.01, 0.01, 0.15, n=10)

    @part("wd_cold_pans")                                  # six cold pans let into a steel frame
    def _(m, P):
        m.box("stainless", -0.45, 0, -0.27, 0.45, 0.02, 0.27)
        for i in range(3):
            for j in range(2):
                x, z = -0.29 + 0.29 * i, -0.125 + 0.25 * j
                c = ("wd_leaf", "wd_apple", "wd_banana", "wd_milk", "wd_orange", "wd_bread")[i + 3 * j]
                m.box("wd_dim", x - 0.13, 0.02, z - 0.11, x + 0.13, 0.024, z + 0.11, "-y")
                if P:
                    m.poly(c, [(x - 0.12, 0.026, z + 0.10), (x + 0.12, 0.026, z + 0.10), (x + 0.03, 0.065, z)]), m.poly(c, [(x + 0.12, 0.026, z + 0.10), (x + 0.12, 0.026, z - 0.10), (x + 0.03, 0.065, z)])
                    m.poly(c, [(x + 0.12, 0.026, z - 0.10), (x - 0.12, 0.026, z - 0.10), (x + 0.03, 0.065, z)]), m.poly(c, [(x - 0.12, 0.026, z - 0.10), (x - 0.12, 0.026, z + 0.10), (x + 0.03, 0.065, z)])
                else:
                    m.box(c, x - 0.12, 0.024, z - 0.10, x + 0.12, 0.045, z + 0.10, "-y")

    @part("wd_buns")                                       # burgers in a row under the glass
    def _(m, P):
        m.box("stainless", -0.42, 0, -0.24, 0.42, 0.02, 0.24)
        for i in range(5):
            for j in range(3):
                x, z = -0.32 + 0.16 * i, -0.15 + 0.15 * j
                if P:
                    m.lathe("wd_bread", x, z, [(0.05, 0.02), (0.058, 0.045), (0.045, 0.08), (0.0, 0.092)], 6)
                    m.cyl("wd_cake", x, z, 0.045, 0.055, 0.062, n=6)
                else:
                    m.box("wd_bread", x - 0.05, 0.02, z - 0.05, x + 0.05, 0.085, z + 0.05, "-y")

    @part("wd_griddle", mount="wall")                      # the flat grill, patties on it
    def _(m, P):
        m.box("stainless", -0.60, 0.10, 0, 0.60, 0.88, 0.80, "-z")
        m.box("wd_black", -0.58, 0, 0.05, 0.58, 0.10, 0.74, "+y")
        m.box("wd_dim", -0.56, 0.88, 0.08, 0.56, 0.90, 0.70, "-y")
        m.box("stainless", -0.60, 0.88, 0, 0.60, 1.12, 0.05, "-z")
        for i in range(6 if P else 3):
            for j in range(3):
                x, z = (-0.42 + 0.17 * i if P else -0.35 + 0.35 * i), 0.20 + 0.18 * j
                m.cyl("wd_cake", x, z, 0.90, 0.918, 0.055, n=7) if P else m.box("wd_cake", x - 0.05, 0.90, z - 0.05, x + 0.05, 0.915, z + 0.05, "-y")
        if P:
            for i in range(4):
                m.cyl("wd_black", -0.42 + 0.28 * i, 0.81, 0.70, 0.76, 0.025, n=6)
            P.solid(-0.60, 0, 0.60, 0.80, 1.12)

    @part("wd_shelf")                                      # pantry: packets, tins and bread on wire shelves
    def _(m, P):
        for x in (-0.42, 0.42):
            for z in (-0.18, 0.18):
                m.rod("stainless", (x, 0, z), (x, 1.8, z), 0.012, 4 if P else 3)
        for k, y in enumerate((0.2, 0.65, 1.1, 1.55)):
            m.box("stainless", -0.42, y, -0.19, 0.42, y + 0.02, 0.19)
            for i in range(5 if P else 2):
                w = 0.13 if P else 0.36
                x = -0.38 + (0.155 if P else 0.40) * i
                c = ("wd_bread", "wd_mustard", "wd_leaf", "wd_berry", "wd_milk", "wd_orange")[(k * 2 + i) % 6]
                m.box(c, x, y + 0.02, -0.14, x + w, y + 0.20 + 0.06 * ((i * 3 + k) % 3), 0.15, "-y")
        if P:
            P.solid(-0.43, -0.2, 0.43, 0.2, 1.8)

    @part("wd_range", mount="wall")                        # a cooker as one sees it over a counter: burners, a pot, a shelf
    def _(m, P):
        m.box("stainless", -0.45, 0.12, 0, 0.45, 0.90, 0.80, "-z")
        m.box("wd_black", -0.43, 0, 0.05, 0.43, 0.12, 0.74, "+y")
        m.box("stainless", -0.45, 0.90, 0, 0.45, 1.40, 0.04, "-z")
        m.box("stainless", -0.45, 1.36, 0.04, 0.45, 1.40, 0.26)
        m.box("wd_dim", -0.38, 0.30, 0.80, 0.38, 0.72, 0.81, "-z")
        m.box("wd_dim", -0.42, 0.90, 0.08, 0.42, 0.93, 0.74, "-y")
        m.lathe("stainless", -0.20, 0.28, [(0.15, 0.93), (0.15, 1.16)], 8 if P else 5)
        m.lathe("wd_black", 0.20, 0.54, [(0.10, 0.93), (0.14, 0.99)], 8 if P else 5)
        if P:
            m.rod("wd_black", (0.28, 0.98, 0.62), (0.40, 1.02, 0.80), 0.012, 4)
            for i in range(5):
                m.cyl("wd_black", -0.32 + 0.16 * i, 0.81, 0.78, 0.83, 0.02, n=5)
            P.solid(-0.45, 0, 0.45, 0.80, 0.93)
