"""Materials and furniture of questrom.py: the atrium and the second floor of 595 Commonwealth Avenue.

What each piece looks like and from which picture: refs/survey/questrom-inside.md. Nothing here carries a name or a logo.
"""
import math

from ._cds_kit import bucket, face
from ._materials import M
from . import _questrom_upper_kit as upper

MATERIALS = {
    # stone, plaster, brick
    "qu_marble": M((206, 184, 154), "tile", 0.92, 0.11, 0.5), "qu_vein": M((186, 152, 118), gloss=0.5), "qu_vein_light": M((224, 208, 184), gloss=0.5),
    "qu_panel": M((232, 221, 192), "plaster"), "qu_joint": M((196, 180, 146)), "qu_dado": M((206, 192, 166), "stone", 1.2, 0.05, 0.15), "qu_plinth": M((214, 203, 182), "stone", 1.0, 0.05, 0.3),
    "qu_brick": M((132, 72, 54), "brick"), "qu_brick_up": M((112, 58, 44), "boards", 0.075, 0.12), "qu_cream": M((236, 229, 210), gloss=0.15), "qu_white": M((238, 235, 226)),
    "qu_tiles": M((236, 233, 224), "grid"), "qu_floor": M((206, 197, 178), "tile", 0.3, 0.05, 0.25), "qu_border": M((150, 126, 104), "tile", 0.3, 0.05, 0.25),
    # wood, cloth, metal
    "qu_wood": M((116, 44, 28), "wood", gloss=0.35), "qu_wood_door": M((124, 50, 32), "wood", gloss=0.25), "qu_top": M((196, 205, 194), gloss=0.2), "qu_front": M((198, 190, 172), "fabric"),
    "qu_carpet": M((108, 98, 86), "carpet"), "qu_carpet_line": M((90, 82, 72), "carpet"), "qu_violet": M((92, 80, 100), "carpet"), "qu_grey": M((142, 142, 138), "plaster"),
    "qu_slate": M((36, 72, 86), gloss=0.3), "qu_slate_dust": M((58, 94, 106)), "qu_screen": M((236, 238, 238), glow=0.35, glow_on="screen"), "qu_frame": M((176, 178, 176), "metal", gloss=0.3),
    "qu_black": M((34, 35, 38), gloss=0.2), "qu_steel": M((150, 150, 148), "metal", gloss=0.7), "qu_steel_dark": M((104, 104, 104), "metal", gloss=0.6), "qu_gold": M((184, 142, 66), "metal", gloss=0.5),
    "qu_table": M((240, 239, 233), gloss=0.4), "qu_leather": M((206, 146, 52), "fabric", gloss=0.1), "qu_ring": M((226, 150, 138)), "qu_glow": M((255, 246, 226), glow=1.0, glow_on="always"),
    "qu_stripes": M((146, 136, 122), "boards", 0.45, 0.14), "qu_glow_red": M((220, 70, 58), glow=0.8, glow_on="always"), "qu_honey": M((198, 128, 62), "wood", gloss=0.3), "qu_honey_front": M((206, 140, 74), "wood", gloss=0.2), "qu_grey_dark": M((78, 80, 84), gloss=0.2), "qu_blue": M((38, 54, 92), "fabric"), "qu_blue_light": M((108, 128, 162), "fabric"), "qu_taupe": M((150, 134, 118), "fabric"),
    "qu_day": M((226, 236, 244), glow=0.9, glow_on="day"), "qu_books": M((112, 84, 70), "books"), "qu_shelf": M((44, 42, 44), gloss=0.1),
    "qu_film_red": M((150, 30, 44), gloss=0.4), "qu_film_green": M((24, 104, 66), gloss=0.4),
    "qu_ink": M((58, 48, 42)), "qu_ink_white": M((244, 242, 236)), "qu_red": M((178, 34, 38)), "qu_teal": M((62, 158, 148)), "qu_menu": M((30, 28, 28), gloss=0.3), "qu_menu_text": M((248, 236, 208), glow=0.9, glow_on="always"),
    # the rugs
    "qu_rug": M((30, 32, 44), "carpet"), "qu_rug_red": M((164, 36, 44), "carpet"), "qu_rug_blue": M((96, 132, 152), "carpet"), "qu_rug_cream": M((214, 204, 178), "carpet"),
    **upper.MATERIALS,                                   # floors 5 and 6
}


def parts(K):
    upper.parts(K)

    def part(name, far=True, mount="floor", tags=""):
        def deco(f):
            p = K.part(name, mount, tags)
            f(p, p)
            if far:
                f(p.far, None)
        return deco

    def star(m, P, r=0.27, mat="qu_steel", y=0.40):
        m.cyl(mat, 0, 0, 0.07, y, 0.024, n=4, caps=False)
        if P:
            for k in range(5):
                a = math.radians(90 + 72 * k)
                c, s = math.cos(a), math.sin(a)
                m.sheet(mat, (-0.02 * s, 0.10, 0.02 * c), (0.02 * s, 0.10, -0.02 * c), (r * c + 0.02 * s, 0.03, r * s - 0.02 * c), (r * c - 0.02 * s, 0.03, r * s + 0.02 * c))

    @part("qu_chair_net")                                  # the classrooms' chair: a grey net back in one curve, five feet
    def _(m, P):
        star(m, P)
        m.box("fabric_tint", -0.22, 0.42, -0.20, 0.22, 0.47, 0.23, "" if P else "-y-z")
        with m.at(0, 0.47, -0.20, rx=-9):
            if P:
                for a, b, za, zb in ((-0.23, -0.12, 0.05, 0.0), (-0.12, 0.12, 0.0, 0.0), (0.12, 0.23, 0.0, 0.05)):
                    m.sheet("fabric_tint", (a, 0.02, za), (b, 0.02, zb), (b, 0.44, zb), (a, 0.44, za))
            else:
                m.sheet("fabric_tint", (-0.22, 0.02, 0), (0.22, 0.02, 0), (0.22, 0.44, 0), (-0.22, 0.44, 0))
        if P:
            P.tint("fabric_tint"), P.solid(-0.23, -0.24, 0.23, 0.23, 0.9)

    @part("qu_chair_four")                                 # a plain chair on four legs: the flat classrooms, 240, the library
    def _(m, P):
        for x in (-1, 1):
            for z in (-1, 1):
                m.rod("fabric_tint2", (x * 0.22, 0, z * 0.22), (x * 0.19, 0.43, z * 0.17), 0.013, 3)
        m.box("fabric_tint", -0.22, 0.43, -0.20, 0.22, 0.465, 0.21, "" if P else "-y-z")
        with m.at(0, 0.465, -0.20, rx=-10):
            m.box("fabric_tint", -0.20, 0.10, -0.012, 0.20, 0.36, 0.012, "" if P else "-y")
            if P:
                for x in (-1, 1):
                    m.rod("fabric_tint2", (x * 0.18, 0, 0), (x * 0.18, 0.12, 0), 0.012, 3)
        if P:
            P.tint("fabric_tint"), P.tint("fabric_tint2"), P.solid(-0.23, -0.24, 0.23, 0.22, 0.82)

    @part("qu_chair_shell")                                # the atrium's tan shell on wire legs
    def _(m, P):
        bucket(m, "fabric_tint", r=0.34, low=0.36, seat=0.45, arm=0.62, back=0.80, n=6 if P else 4)
        for s in (-1, 1):
            for z in (-1, 1):
                m.rod("chrome", (s * 0.12, 0.38, z * 0.10), (s * 0.25, 0.012, z * 0.25), 0.011, 3)
            if P:
                m.rod("chrome", (s * 0.25, 0.012, -0.25), (s * 0.25, 0.012, 0.25), 0.011, 3)
        if P:
            P.tint("fabric_tint"), P.solid(-0.31, -0.31, 0.31, 0.31, 0.8)

    @part("qu_chair_ring")                                 # the red armchair with pale rings, on a steel foot
    def _(m, P):
        bucket(m, "qu_red", r=0.43, low=0.30, seat=0.42, arm=0.60, back=0.92, n=7 if P else 4, spread=112)
        m.cyl("chrome", 0, 0, 0.02, 0.31, 0.035, n=6 if P else 4, caps=False)
        m.cyl("chrome", 0, 0, 0, 0.02, 0.24, n=10 if P else 5)
        if P:
            for a, y, q in ((-95, 0.50, 0.07), (-62, 0.62, 0.09), (-28, 0.52, 0.06), (0, 0.74, 0.09), (30, 0.58, 0.08), (66, 0.52, 0.07), (96, 0.48, 0.06)):
                t = math.radians(a)
                k = 0.43 - (0.30 + 0.62 - y) * 0.09 + 0.006         # just before the shell, which narrows to its foot
                c, e, o = (k * math.sin(t), y, -k * math.cos(t)), (math.cos(t), 0, math.sin(t)), (math.sin(t), 0, -math.cos(t))
                at = lambda w, r: (c[0] + e[0] * r * math.cos(w), y + r * math.sin(w), c[2] + e[2] * r * math.cos(w))
                for i in range(6):
                    w0, w1 = math.pi * i / 3, math.pi * (i + 1) / 3
                    face(m, "qu_ring", [at(w0, q), at(w1, q), at(w1, q * 0.72), at(w0, q * 0.72)], o)
            P.solid(-0.40, -0.40, 0.40, 0.40, 0.92)

    def table(name, r, h, top="qu_table", stem="chrome", n=16):
        @part(name)
        def _(m, P):
            k = n if P else 8
            m.cyl(top, 0, 0, h - 0.03, h, r, n=k)
            m.cyl(stem, 0, 0, 0.015, h - 0.03, 0.035, n=6 if P else 4, caps=False)
            m.cyl(stem, 0, 0, 0, 0.015, min(0.3, r * 0.62), n=10 if P else 6)
            if P:
                P.solid(-r * 0.5, -r * 0.5, r * 0.5, r * 0.5, h)              # (its foot: the chairs reach under the top)
    table("qu_table_low", 0.56, 0.73), table("qu_table_high", 0.46, 1.06), table("qu_table_wood", 0.42, 0.74, "qu_wood", "qu_black"), table("qu_table_library", 0.80, 0.73, n=20), table("qu_table_arm", 0.24, 0.62, "qu_black", "qu_steel", 10)

    @part("qu_stool")                                      # black high seat on wire legs
    def _(m, P):
        m.box("qu_black", -0.19, 0.74, -0.17, 0.19, 0.77, 0.19)
        m.box("qu_black", -0.19, 0.77, -0.20, 0.19, 0.93, -0.17)
        for x in (-1, 1):
            for z in (-1, 1):
                m.rod("chrome", (x * 0.14, 0.74, z * 0.12), (x * 0.21, 0, z * 0.21), 0.011, 3)
        if P:
            for z in (-1, 1):
                m.rod("chrome", (-0.19, 0.25, z * 0.18), (0.19, 0.25, z * 0.18), 0.009, 3)
            P.solid(-0.2, -0.2, 0.2, 0.2, 0.93)

    @part("qu_armchair")                                   # the library's: golden leather between red-brown wooden arms
    def _(m, P):
        c = (lambda *a: m.chamfer_box("fabric_tint", *a, 0.03)) if P else (lambda *a: m.box("fabric_tint", *a))
        c(-0.30, 0.16, -0.30, 0.30, 0.44, 0.38)
        with m.at(0, 0.40, -0.30, rx=-9):
            c(-0.30, 0, -0.10, 0.30, 0.48, 0.08)
        for s in (-1, 1):
            m.box("fabric_tint", s * 0.345 - 0.035, 0.10, -0.38, s * 0.345 + 0.035, 0.60, 0.36)
            m.box("qu_wood", s * 0.345 - 0.05, 0.60, -0.40, s * 0.345 + 0.05, 0.635, 0.40)
            if P:
                for z in (-0.34, 0.32):
                    m.box("qu_black", s * 0.345 - 0.02, 0, z - 0.02, s * 0.345 + 0.02, 0.10, z + 0.02)
        if P:
            P.tint("fabric_tint"), P.solid(-0.38, -0.40, 0.38, 0.39, 0.85)

    @part("qu_range")                                      # library shelves, both sides, 2.7 m, with red-brown boards at the ends
    def _(m, P):
        h, L = 2.15, 1.35
        for s in (-1, 1):
            m.box("qu_wood", s * L - 0.025, 0, -0.30, s * L + 0.025, h + 0.06, 0.30)
        m.box("qu_shelf", -L, 0, -0.27, L, 0.10, 0.27), m.box("qu_shelf", -L, h - 0.03, -0.27, L, h, 0.27)
        if P:
            for s in (-1, 1):
                m.box("qu_ink_white", s * (L + 0.026) - 0.002, 1.45, -0.06, s * (L + 0.026) + 0.002, 1.55, 0.06)
                for k in range(6):
                    y, z = 0.10 + 0.335 * k, 0.27 * s
                    m.quad("qu_shelf", *((-L, y - 0.0, z), (L, y, z), (L, y + 0.03, z), (-L, y + 0.03, z))[::s])
                    for i in range(3):                     # books, not to the end of every board
                        a, b = -L + 0.9 * i + 0.03, -L + 0.9 * i + 0.03 + (0.84, 0.70, 0.84, 0.58)[(k * 2 + i + (s > 0)) % 4]
                        t = y + 0.03 + (0.22, 0.25, 0.20)[(k + i) % 3]
                        q = z - 0.045 * s
                        m.quad("qu_books", *((a, y + 0.03, q), (b, y + 0.03, q), (b, t, q), (a, t, q))[::s])
                        m.quad("qu_shelf", *((a, t, q), (b, t, q), (b, t, 0), (a, t, 0))[::s])
                    m.quad("qu_shelf", *((-L, y + 0.03, z), (L, y + 0.03, z), (L, y + 0.03, q), (-L, y + 0.03, q))[::s])
                for i in range(4):
                    x = -L + 0.9 * i
                    m.quad("qu_shelf", *((x - 0.012, 0.1, 0.271 * s), (x + 0.012, 0.1, 0.271 * s), (x + 0.012, h, 0.271 * s), (x - 0.012, h, 0.271 * s))[::s])
            m.quad("qu_shelf", (-L, 0.1, 0.005), (L, 0.1, 0.005), (L, h, 0.005), (-L, h, 0.005)), m.quad("qu_shelf", (L, 0.1, -0.005), (-L, 0.1, -0.005), (-L, h, -0.005), (L, h, -0.005))
            P.solid(-L, -0.30, L, 0.30, h)
        else:
            m.box("qu_books", -L, 0.10, -0.23, L, h - 0.03, 0.23, "-y+y-x+x")

    @part("qu_periodicals")                                # low sloping shelf for magazines, 1.8 m, red-brown
    def _(m, P):
        for x in (-0.9, 0.86):
            m.box("qu_wood", x, 0, -0.20, x + 0.04, 1.12, 0.20)
        m.box("qu_wood", -0.9, 1.12, -0.22, 0.9, 1.16, 0.22), m.box("qu_wood", -0.86, 0, -0.18, 0.86, 1.12, -0.15)
        for k in range(3 if P else 1):
            y = 0.12 + 0.33 * k
            face(m, "qu_shelf", [(-0.86, y, 0.17), (0.86, y, 0.17), (0.86, y + 0.26, -0.05), (-0.86, y + 0.26, -0.05)], (0, 0.6, 1))
            for i in range(5 if P else 0):
                x = -0.72 + 0.33 * i + 0.03 * ((k + i) % 2)
                c = ("#d8d4c8", "#8a2c34", "#3a6a8a", "#c8a040", "#5a7a58", "#e2e0da")[(i * 2 + k) % 6]
                face(m, c, [(x, y + 0.015, 0.165), (x + 0.2, y + 0.015, 0.165), (x + 0.2, y + 0.235, -0.02), (x, y + 0.235, -0.02)], (0, 0.6, 1))
        if P:
            P.solid(-0.9, -0.2, 0.9, 0.2, 1.16)

    @part("qu_lectern")                                    # the red-brown desk of the one who teaches, with a screen on it; that one stands at -z
    def _(m, P):
        m.box("qu_wood", -0.38, 0, -0.30, 0.38, 0.92, 0.32)
        face(m, "qu_wood", [(-0.40, 0.92, -0.33), (0.40, 0.92, -0.33), (0.40, 1.08, 0.34), (-0.40, 1.08, 0.34)], (0, 1, -0.2))
        for s in (-1, 1):
            face(m, "qu_wood", [(s * 0.40, 0.92, -0.33), (s * 0.40, 0.92, 0.34), (s * 0.40, 1.08, 0.34)], (s, 0, 0))
        m.quad("qu_wood", (-0.40, 0.92, 0.34), (0.40, 0.92, 0.34), (0.40, 1.08, 0.34), (-0.40, 1.08, 0.34))
        with m.at(0.08, 1.02, 0.05, rx=14):
            m.box("qu_black", -0.22, 0.04, -0.012, 0.22, 0.34, 0.012)
            if P:
                m.box("qu_black", -0.05, -0.02, -0.01, 0.05, 0.05, 0.01)
                m.quad("qu_screen", (0.205, 0.055, -0.0125), (-0.205, 0.055, -0.0125), (-0.205, 0.325, -0.0125), (0.205, 0.325, -0.0125))
        if P:
            m.box("qu_front", -0.30, 0.10, 0.321, 0.30, 0.70, 0.325)
            P.solid(-0.40, -0.33, 0.40, 0.34, 1.1)

    @part("qu_folding")                                    # white table of the flat classrooms, 1.8 x 0.6, on two T-shaped feet
    def _(m, P):
        m.box("qu_table", -0.9, 0.71, -0.30, 0.9, 0.74, 0.30)
        for x in (-0.68, 0.64):
            m.box("qu_frame", x, 0.04, -0.03, x + 0.04, 0.71, 0.03, "-y+y")
            m.box("qu_frame", x, 0.02, -0.27, x + 0.04, 0.05, 0.27)
        if P:
            P.solid(-0.9, -0.30, 0.9, 0.30, 0.74)

    @part("qu_team_table")                                 # dark grey table on castors, two of them make one for a team
    def _(m, P):
        m.box("qu_grey_dark", -0.9, 0.70, -0.30, 0.9, 0.735, 0.30)
        for x in (-0.80, 0.76):
            for z in (-0.24, 0.20):
                m.box("qu_frame", x, 0.05, z, x + 0.04, 0.70, z + 0.04, "-y+y")
        if P:
            P.solid(-0.9, -0.30, 0.9, 0.30, 0.74)

    @part("qu_chair_perforated")                           # a chair on castors, back and seat of coloured plastic
    def _(m, P):
        for x in (-1, 1):
            for z in (-1, 1):
                m.rod("qu_frame", (x * 0.23, 0.02, z * 0.22), (x * 0.18, 0.43, z * 0.10), 0.012, 3)
        m.box("fabric_tint", -0.22, 0.43, -0.21, 0.22, 0.465, 0.21, "" if P else "-y-z")
        with m.at(0, 0.465, -0.20, rx=-11):
            m.box("fabric_tint", -0.21, 0.08, -0.012, 0.21, 0.40, 0.012, "" if P else "-y")
            if P:
                for x in (-1, 1):
                    m.rod("qu_frame", (x * 0.17, -0.02, -0.014), (x * 0.17, 0.30, -0.014), 0.012, 3)
        if P:
            P.tint("fabric_tint"), P.solid(-0.23, -0.24, 0.23, 0.22, 0.86)

    @part("qu_chair_tablet")                               # a chair with a small writing board on its right arm
    def _(m, P):
        for x in (-1, 1):
            for z in (-1, 1):
                m.rod("qu_frame", (x * 0.23, 0, z * 0.23), (x * 0.19, 0.43, z * 0.16), 0.012, 3)
        m.box("fabric_tint", -0.22, 0.43, -0.20, 0.22, 0.465, 0.21, "" if P else "-y-z")
        with m.at(0, 0.465, -0.20, rx=-10):
            m.box("fabric_tint", -0.20, 0.08, -0.012, 0.20, 0.38, 0.012, "" if P else "-y")
        m.box("qu_honey", 0.05, 0.68, 0.02, 0.32, 0.70, 0.40)
        if P:
            m.rod("qu_frame", (0.28, 0.43, -0.10), (0.28, 0.68, 0.06), 0.012, 4)
            P.tint("fabric_tint"), P.solid(-0.24, -0.24, 0.33, 0.40, 0.82)

    @part("qu_lounge_blue")                                # the library's dark blue chair: patterned back, a tablet on its right arm
    def _(m, P):
        m.box("qu_blue", -0.34, 0.12, -0.34, 0.34, 0.44, 0.36), m.box("qu_blue", -0.34, 0.44, -0.36, 0.34, 0.92, -0.22)
        m.quad("qu_blue_light", (-0.30, 0.50, -0.214), (0.30, 0.50, -0.214), (0.30, 0.88, -0.214), (-0.30, 0.88, -0.214))
        m.box("qu_table", 0.20, 0.64, -0.12, 0.52, 0.665, 0.30)
        if P:
            for k in range(3):                             # its pattern
                m.quad("qu_blue", (-0.30 + 0.2 * k, 0.50, -0.208), (-0.24 + 0.2 * k, 0.50, -0.208), (-0.10 + 0.2 * k, 0.88, -0.208), (-0.16 + 0.2 * k, 0.88, -0.208))
            m.rod("qu_frame", (0.40, 0.0, 0.10), (0.40, 0.64, 0.10), 0.018, 4)
            for x in (-0.28, 0.28):
                for z in (-0.28, 0.30):
                    m.box("qu_black", x - 0.02, 0, z - 0.02, x + 0.02, 0.12, z + 0.02, "-y+y")
            P.solid(-0.36, -0.36, 0.42, 0.36, 0.92)

    @part("qu_cube")                                       # a taupe cube to sit on or put things on
    def _(m, P):
        m.box("qu_taupe", -0.23, 0.02, -0.23, 0.23, 0.44, 0.23)
        if P:
            P.solid(-0.23, -0.23, 0.23, 0.23, 0.44)

    @part("qu_bench_booth")                                # one side of a booth: a red-brown back over cream cushions, 1.25 m
    def _(m, P):
        m.box("qu_wood", -0.625, 0, -0.28, 0.625, 0.36, 0.20)
        (m.chamfer_box("qu_cream", -0.61, 0.36, -0.20, 0.61, 0.46, 0.24, 0.02) if P else m.box("qu_cream", -0.61, 0.36, -0.20, 0.61, 0.46, 0.24))
        m.box("qu_wood", -0.625, 0.36, -0.28, 0.625, 1.10, -0.23)
        m.box("qu_red", -0.60, 0.50, -0.23, 0.60, 1.03, -0.18)
        if P:
            P.solid(-0.625, -0.28, 0.625, 0.22, 1.1)

    @part("qu_booth_table")
    def _(m, P):
        m.box("qu_wood", -0.60, 0.72, -0.34, 0.60, 0.755, 0.34)
        m.box("qu_black", -0.04, 0.02, -0.04, 0.04, 0.72, 0.04, "-y+y"), m.box("qu_black", -0.28, 0, -0.22, 0.28, 0.02, 0.22)
        if P:
            P.solid(-0.60, -0.34, 0.60, 0.34, 0.75)

    @part("qu_sofa")                                       # plain lounge sofa for two
    def _(m, P):
        c = (lambda x0, y0, z0, x1, y1, z1: m.chamfer_box("fabric_tint", x0, y0, z0, x1, y1, z1, 0.03)) if P else (lambda *a: m.box("fabric_tint", *a))
        c(-0.82, 0.08, -0.40, 0.82, 0.42, 0.42), c(-0.82, 0.42, -0.42, 0.82, 0.80, -0.20)
        for s in (-1, 1):
            c(s * 0.76 - 0.07, 0.42, -0.20, s * 0.76 + 0.07, 0.60, 0.42)
        if P:
            P.tint("fabric_tint"), P.solid(-0.83, -0.42, 0.83, 0.42, 0.8)

    @part("qu_lamp", mount="ceiling")                      # small round lamp in the ceiling
    def _(m, P):
        n = 8 if P else 5
        a = [(0.085 * math.cos(2 * math.pi * k / n), 0.085 * math.sin(2 * math.pi * k / n)) for k in range(n)]
        for i in range(1, n - 1):
            face(m, "qu_glow", [(x, -0.012, z) for x, z in (a[0], a[i], a[i + 1])], (0, -1, 0))
        if P:
            for (x, z), (q, w) in zip(a, a[1:] + a[:1]):
                face(m, "trim_white", [(x * 1.3, -0.001, z * 1.3), (q * 1.3, -0.001, w * 1.3), (q, -0.014, w), (x, -0.014, z)], (0, -1, 0))

    @part("qu_disc", mount="ceiling")                      # a flat round lamp with a blue rim, hung on three wires
    def _(m, P):
        n, q = (16, 0.62) if P else (8, 0.62)
        a = [(q * math.cos(2 * math.pi * k / n), q * math.sin(2 * math.pi * k / n)) for k in range(n)]
        for y, d in ((-0.42, -1), (-0.36, 1)):
            for i in range(1, n - 1, 2):
                face(m, "qu_glow" if d < 0 else "qu_white", [(x, y, z) for x, z in (a[0], a[i], a[i + 1])] + ([(a[i + 2][0], y, a[i + 2][1])] if i + 2 < n else []), (0, d, 0))
        for (x, z), (u, w) in zip(a, a[1:] + a[:1]):
            face(m, "qu_blue_light", [(x * 1.03, -0.43, z * 1.03), (u * 1.03, -0.43, w * 1.03), (u * 1.03, -0.35, w * 1.03), (x * 1.03, -0.35, z * 1.03)], (x + u, 0, z + w))
        if P:
            for k in range(3):
                x, z = 0.5 * math.cos(2.1 * k), 0.5 * math.sin(2.1 * k)
                m.rod("qu_frame", (x, -0.36, z), (x, 0, z), 0.006, 3)

    @part("qu_panel_lamp", mount="ceiling")                # flat square lamp of the office ceilings
    def _(m, P):
        m.quad("qu_glow", (-0.28, -0.006, -0.58), (0.28, -0.006, -0.58), (0.28, -0.006, 0.58), (-0.28, -0.006, 0.58))
        if P:
            for x0, z0, x1, z1 in ((-0.3, -0.6, 0.3, -0.58), (-0.3, 0.58, 0.3, 0.6), (-0.3, -0.58, -0.28, 0.58), (0.28, -0.58, 0.3, 0.58)):
                m.quad("trim_white", (x0, -0.01, z0), (x1, -0.01, z0), (x1, -0.01, z1), (x0, -0.01, z1))
            P.light(0, -0.25, 0, 0.9)

    @part("qu_sheets", mount="wall")                       # board with coloured sheets of paper, 2.4 m
    def _(m, P):
        m.box("qu_wood", -1.2, 1.05, 0, 1.2, 2.15, 0.02, "-z"), m.quad("cork", (-1.16, 1.09, 0.021), (1.16, 1.09, 0.021), (1.16, 2.11, 0.021), (-1.16, 2.11, 0.021))
        c = ("#2f7d4a", "#26282c", "#26282c", "#d2492f", "#e6e4dc", "#4a86a8", "#e6e4dc", "#26282c", "#c9a23c", "#e6e4dc")
        for k in range(10 if P else 4):
            w = 0.21 if P else 0.54
            x, y = -1.12 + (0.225 if P else 0.57) * k, 1.16 + 0.03 * ((k * 3) % 4)
            t = y + (0.80 if k in (0, 1, 2, 7) else 0.62)
            m.quad(c[k], (x, y, 0.024), (x + w, y, 0.024), (x + w, t, 0.024), (x, t, 0.024))
            if P:
                for i in range(3):
                    m.quad("qu_ink_white" if c[k] in ("#26282c", "#2f7d4a", "#d2492f") else "qu_ink", (x + 0.03, t - 0.10 - 0.07 * i, 0.026), (x + 0.17 - 0.03 * i, t - 0.10 - 0.07 * i, 0.026), (x + 0.17 - 0.03 * i, t - 0.075 - 0.07 * i, 0.026), (x + 0.03, t - 0.075 - 0.07 * i, 0.026))

    @part("qu_cooler", mount="wall")                       # glass-fronted cooler with bottles, lit
    def _(m, P):
        m.box("qu_black", -0.60, 0, 0, 0.60, 2.0, 0.62, "-z"), m.quad("qu_ink_white", (-0.55, 0.18, 0.622), (0.55, 0.18, 0.622), (0.55, 1.82, 0.622), (-0.55, 1.82, 0.622))
        c = ("#c0392f", "#e8a838", "#3f8f4e", "#4a86b8", "#efe9dc", "#7a4a2c", "#d8d4c8")
        for k in range(5 if P else 0):
            y = 0.22 + 0.32 * k
            m.quad("qu_steel_dark", (-0.55, y - 0.02, 0.625), (0.55, y - 0.02, 0.625), (0.55, y, 0.625), (-0.55, y, 0.625))
            for i in range(9):
                x = -0.53 + 0.119 * i
                m.quad(c[(i // 3 + k * 2) % 7], (x, y, 0.625), (x + 0.085, y, 0.625), (x + 0.085, y + (0.22, 0.17, 0.24)[k % 3], 0.625), (x, y + (0.22, 0.17, 0.24)[k % 3], 0.625))
        if P:
            m.box("qu_black", -0.02, 0.15, 0.62, 0.02, 1.85, 0.64, "-z"), m.box("qu_glow", -0.55, 1.86, 0.62, 0.55, 1.95, 0.63, "-z")
            P.solid(-0.60, 0, 0.60, 0.64, 2.0), P.light(0, 1.2, 0.9, 0.3)
        else:
            m.quad("#a8705c", (-0.55, 0.3, 0.625), (0.55, 0.3, 0.625), (0.55, 1.7, 0.625), (-0.55, 1.7, 0.625))

    # ---- light versions of what stands here by the dozen
    @part("qu_board", mount="wall")                        # a white board with a few lines on it
    def _(m, P):
        m.box("qu_frame", -1.2, 0.88, 0, 1.2, 2.10, 0.03, "-z"), m.quad("qu_ink_white", (-1.16, 0.92, 0.032), (1.16, 0.92, 0.032), (1.16, 2.06, 0.032), (-1.16, 2.06, 0.032))
        if P:
            m.box("qu_frame", -0.5, 0.85, 0.03, 0.5, 0.875, 0.09, "-z")
            for k, (x0, x1, y, c) in enumerate(((-0.95, -0.2, 1.82, "#2c4a94"), (-0.95, -0.4, 1.68, "#2c4a94"), (-0.95, -0.3, 1.54, "#2c4a94"), (0.1, 0.9, 1.75, "#b83a34"), (0.1, 0.12, 1.2, "#26282b"), (0.1, 0.9, 1.2, "#26282b"))):
                m.quad(c, (x0, y, 0.034), (x1, y, 0.034), (x1, y + (0.5 if k == 4 else 0.02), 0.034), (x0, y + (0.5 if k == 4 else 0.02), 0.034))

    @part("qu_clock", mount="wall")
    def _(m, P):
        with m.at(0, 2.2, 0, rx=90):
            m.cyl("qu_black", 0, 0, 0, 0.03, 0.16, n=10 if P else 6), m.cyl("qu_ink_white", 0, 0, 0.03, 0.033, 0.14, n=10 if P else 6)
        if P:
            m.quad("qu_ink", (-0.006, 2.2, 0.036), (0.006, 2.2, 0.036), (0.006, 2.31, 0.036), (-0.006, 2.31, 0.036)), m.quad("qu_ink", (0, 2.194, 0.036), (0.08, 2.194, 0.036), (0.08, 2.206, 0.036), (0, 2.206, 0.036))

    @part("qu_projector", mount="ceiling")                 # on a thin tube, its lens towards +z
    def _(m, P):
        m.rod("qu_white", (0, -0.38, 0), (0, 0, 0), 0.018, 4), m.box("qu_white", -0.19, -0.52, -0.15, 0.19, -0.38, 0.15)
        if P:
            m.box("qu_black", 0.03, -0.49, 0.15, 0.13, -0.41, 0.17, "-z")

    @part("qu_pc")                                         # screen and keyboard; who sits there is at +z
    def _(m, P):
        m.box("qu_black", -0.26, 0.10, -0.03, 0.26, 0.42, 0.0, "" if P else "-x+x-y")
        m.quad("qu_screen", (-0.24, 0.12, 0.002), (0.24, 0.12, 0.002), (0.24, 0.40, 0.002), (-0.24, 0.40, 0.002))
        if P:                                                  # what is open on it: a table of figures, a page beside it
            m.quad("#3d5a80", (-0.24, 0.375, 0.003), (0.24, 0.375, 0.003), (0.24, 0.40, 0.003), (-0.24, 0.40, 0.003))
            m.quad("#c9d6e2", (-0.22, 0.15, 0.003), (0.05, 0.15, 0.003), (0.05, 0.35, 0.003), (-0.22, 0.35, 0.003))
            for k in range(4):
                m.quad("#6f8296", (-0.20, 0.31 - 0.045 * k, 0.0035), (0.02 - 0.05 * (k % 2), 0.31 - 0.045 * k, 0.0035), (0.02 - 0.05 * (k % 2), 0.322 - 0.045 * k, 0.0035), (-0.20, 0.322 - 0.045 * k, 0.0035))
            m.quad("#d8894a", (0.08, 0.15, 0.003), (0.13, 0.15, 0.003), (0.13, 0.24, 0.003), (0.08, 0.24, 0.003)), m.quad("#5b8a72", (0.15, 0.15, 0.003), (0.20, 0.15, 0.003), (0.20, 0.31, 0.003), (0.15, 0.31, 0.003))
            m.box("qu_black", -0.03, 0, -0.06, 0.03, 0.12, -0.03, "-y"), m.box("qu_black", -0.12, 0, -0.12, 0.12, 0.012, 0.02, "-y"), m.box("qu_grey", -0.21, 0, 0.10, 0.19, 0.018, 0.22, "-y")
