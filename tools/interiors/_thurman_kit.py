"""Materials and furniture of thurman.py, the common ground center at 808 Commonwealth Avenue.

What each piece looks like and in which picture: refs/survey/thurman-center.md. Nothing here carries a name, a face or a logo.
"""
import math

from ._cds_kit import bucket, face
from ._materials import M

MATERIALS = {
    # the old showroom
    "th_terrazzo": M((156, 142, 124), "terrazzo", 1.0, 0.3, 0.5), "th_star": M((62, 56, 54), "terrazzo", 1.0, 0.25, 0.5), "th_star_red": M((92, 78, 68), "terrazzo", 1.0, 0.25, 0.5),
    "th_stone": M((198, 162, 116), "stone", 0.62, 0.16, 0.4), "th_foot": M((44, 42, 42), gloss=0.4), "th_bronze": M((116, 84, 48), gloss=0.45), "th_gilt": M((146, 118, 70), gloss=0.3),
    "th_coffer": M((226, 216, 196), "plaster"), "th_cream": M((238, 232, 218), "plaster"),
    # what is new
    "th_white": M((240, 239, 235), "plaster"), "th_base": M((58, 58, 62), gloss=0.2), "th_red": M((190, 38, 44), gloss=0.2), "th_black": M((38, 39, 42), gloss=0.25), "th_steel": M((70, 73, 78), "metal", gloss=0.35),
    "th_oak": M((206, 164, 112), "wood", gloss=0.18), "th_oak_step": M((198, 154, 102), "boards", 0.12, 0.08, 0.2), "th_slats": M((186, 140, 92), "boards", 0.07, 0.18, 0.08), "th_birch": M((222, 194, 150), "wood", gloss=0.12),
    "th_concrete": M((158, 156, 151), "concrete", gloss=0.35), "th_mushroom": M((196, 194, 188), "concrete"), "th_grey": M((176, 178, 180), "plaster"), "th_cork": M((176, 132, 86), "carpet"),
    "th_carpet": M((96, 100, 108), "carpet"), "th_carpet_blue": M((70, 88, 108), "carpet"), "th_mat": M((52, 51, 52), "carpet"), "th_vinyl": M((206, 202, 192), "tile", 0.45, 0.04, 0.25),
    "th_teal": M((78, 138, 144), "plaster"), "th_green": M((142, 170, 122), "plaster"), "th_blue": M((58, 96, 146), "plaster"), "th_aubergine": M((94, 88, 98), "plaster"), "th_dim": M((132, 124, 114), "plaster"),
    "th_moss": M((112, 152, 86), "carpet"), "th_moss_light": M((154, 186, 108), "carpet"), "th_moss_glow": M((134, 214, 118), glow=0.8, glow_on="always"), "th_felt": M((136, 140, 146), "fabric"), "th_felt_warm": M((186, 116, 74), "fabric"),
    "th_ceil": M((236, 236, 232), "grid", 0.6), "th_baffle": M((246, 246, 243), gloss=0.1), "th_glow": M((255, 250, 238), glow=1.0, glow_on="always"), "th_warm": M((255, 226, 176), glow=1.0, glow_on="always"),
    "th_screen": M((92, 140, 176), glow=0.7, glow_on="screen"), "th_screen_pale": M((226, 233, 238), glow=0.7, glow_on="screen"), "th_ink": M((40, 42, 46)), "th_letter": M((250, 248, 240), glow=0.5, glow_on="always"),
    "th_board": M((246, 247, 246), gloss=0.5), "th_tile": M((228, 230, 228), "tile", 0.2, 0.02, 0.4), "th_shade": M((234, 232, 224), "fabric"), "th_granite": M((72, 74, 78), "stone", 0.9, 0.2, 0.6),
    # the rug in the upper lounge: water colours
    "th_rug_blue": M((104, 132, 164), "carpet"), "th_rug_teal": M((124, 166, 170), "carpet"), "th_rug_violet": M((144, 130, 160), "carpet"), "th_rug_yellow": M((222, 200, 136), "carpet"), "th_rug_pale": M((196, 206, 214), "carpet"),
}


def parts(K):
    def part(name, far=True, mount="floor", tags=""):
        def deco(f):
            p = K.part(name, mount, tags)
            f(p, p)
            if far:
                f(p.far, None)
        return deco

    def sled(m, P, y, mat="th_black", w=0.21):
        for s in (-1, 1):
            x = s * w
            if P:
                m.rod(mat, (x, 0.012, -0.22), (x, 0.012, 0.22), 0.009, 3), m.rod(mat, (x, 0.012, 0.22), (x * 0.86, y, 0.13), 0.009, 3), m.rod(mat, (x, 0.012, -0.22), (x * 0.86, y, -0.13), 0.009, 3)
            else:
                face(m, mat, [(x, 0, -0.22), (x, 0, 0.22), (x, 0.02, 0.22), (x, 0.02, -0.22)], (s, 0, 0))

    def shell(m, P, seat, back, y=0.43, h=0.40, w=0.225):
        """A seat and a back of one bent board."""
        m.box(seat, -w, y, -0.18, w, y + 0.035, 0.22, "" if P else "-y")
        a, b = -0.19, -0.28
        for d, s, mat in ((0.0, 1, back), (-0.02, -1, seat)):
            face(m, mat, [(-w, y + 0.06, a + d), (w, y + 0.06, a + d), (w * 0.92, y + h, b + d), (-w * 0.92, y + h, b + d)], (0, 0, s))

    def star(m, P, y=0.41, r=0.27, mat="th_steel"):
        m.cyl(mat, 0, 0, 0.07, y, 0.024, n=4, caps=False)
        for k in range(5 if P else 0):
            c, s = math.cos(math.radians(90 + 72 * k)), math.sin(math.radians(90 + 72 * k))
            m.sheet(mat, (-0.02 * s, 0.10, 0.02 * c), (0.02 * s, 0.10, -0.02 * c), (r * c + 0.02 * s, 0.03, r * s - 0.02 * c), (r * c - 0.02 * s, 0.03, r * s + 0.02 * c))

    @part("th_chair", tags="chairs")                       # the chair of the big room upstairs: coloured seat, birch back, black loops
    def _(m, P):
        shell(m, P, "paint_tint", "th_birch"), sled(m, P, 0.43)
        if P:
            P.tint("paint_tint"), P.solid(-0.23, -0.29, 0.23, 0.22, 0.83)

    @part("th_chair_event", tags="chairs")                 # rows of the event space: dark, stackable
    def _(m, P):
        shell(m, P, "fabric_tint", "fabric_tint", h=0.38), sled(m, P, 0.43, "th_steel")
        if P:
            P.tint("fabric_tint"), P.solid(-0.23, -0.29, 0.23, 0.22, 0.81)

    @part("th_chair_roll", tags="chairs")                  # classrooms: white shell on castors
    def _(m, P):
        star(m, P), shell(m, P, "paint_tint", "paint_tint", 0.44, 0.40)
        if P:
            P.tint("paint_tint"), P.solid(-0.24, -0.29, 0.24, 0.24, 0.84)

    @part("th_chair_meet", tags="chairs")                  # meeting rooms: high net back, arms
    def _(m, P):
        star(m, P, 0.43), m.box("fabric_tint", -0.24, 0.43, -0.22, 0.24, 0.49, 0.24, "" if P else "-y")
        for d, s in ((0.0, 1), (-0.03, -1)):
            face(m, "fabric_tint", [(-0.22, 0.52, -0.22 + d), (0.22, 0.52, -0.22 + d), (0.19, 1.02, -0.33 + d), (-0.19, 1.02, -0.33 + d)], (0, 0, s))
        for x in (-0.28, 0.25) if P else ():
            m.box("th_black", x, 0.64, -0.18, x + 0.03, 0.67, 0.12)
            m.box("th_black", x, 0.46, -0.05, x + 0.03, 0.64, 0.0)
        if P:
            P.tint("fabric_tint"), P.solid(-0.29, -0.35, 0.29, 0.25, 1.0)

    @part("th_armchair", tags="sofas")                     # round swivel chair of the lounges
    def _(m, P):
        bucket(m, "fabric_tint", n=7 if P else 4)
        m.cyl("th_steel", 0, 0, 0.0, 0.03, 0.26, n=9 if P else 5), m.cyl("th_steel", 0, 0, 0.03, 0.30, 0.03, n=4, caps=False)
        if P:
            P.tint("fabric_tint"), P.solid(-0.36, -0.36, 0.36, 0.30, 0.78)

    @part("th_pouf", tags="sofas")                         # a six-sided pouf
    def _(m, P):
        n = 6
        m.prism("fabric_tint", [(0.27 * math.cos(math.radians(60 * k)), 0.27 * math.sin(math.radians(60 * k))) for k in range(n)][::-1], 0.03, 0.43)
        if P:
            P.tint("fabric_tint"), P.solid(-0.25, -0.25, 0.25, 0.25, 0.43)

    def table(name, w, d, h=0.735, top="paint_tint", leg="th_black", t=0.03):
        @part(name, tags="tables")
        def _(m, P):
            m.box(top, -w / 2, h - t, -d / 2, w / 2, h, d / 2)
            for x in (-w / 2 + 0.12, w / 2 - 0.12):
                m.box(leg, x - 0.025, 0.0, -d / 2 + 0.06, x + 0.025, 0.03, d / 2 - 0.06), m.box(leg, x - 0.02, 0.03, -0.03, x + 0.02, h - t, 0.03, "-y+y")
            if P:
                if top == "paint_tint":
                    P.tint(top)
                P.solid(-w / 2, -d / 2, w / 2, d / 2, h)

    table("th_table_class", 1.50, 0.60), table("th_table_square", 0.90, 0.90), table("th_table_low", 1.10, 0.60, 0.40, "th_oak")

    @part("th_table_round", tags="tables")                 # cafe height, on one foot
    def _(m, P):
        m.cyl("paint_tint", 0, 0, 0.71, 0.735, 0.40, n=14 if P else 8), m.cyl("th_black", 0, 0, 0, 0.02, 0.26, n=8 if P else 5), m.cyl("th_black", 0, 0, 0.02, 0.71, 0.03, n=5, caps=False)
        if P:
            P.tint("paint_tint"), P.solid(-0.38, -0.38, 0.38, 0.38, 0.735)

    @part("th_can", mount="ceiling", tags="lights")        # the black cylinder lamps
    def _(m, P):
        m.cyl("th_black", 0, 0, -0.42, 0, 0.07, n=8 if P else 5), m.cyl("th_glow", 0, 0, -0.425, -0.40, 0.055, n=8 if P else 5)

    @part("th_dot", mount="ceiling", tags="lights")        # a small round lamp flush with the ceiling
    def _(m, P):
        n = 8 if P else 5
        m.cyl("th_glow", 0, 0, -0.012, 0, 0.09, n=n)

    @part("th_globe", mount="ceiling", tags="lights")      # the showroom's lamps: opal bowls on bronze rods
    def _(m, P):
        n = 10 if P else 6
        m.cyl("th_bronze", 0, 0, -0.04, 0, 0.10, n=6), m.rod("th_bronze", (0, -0.03, 0), (0, -0.80, 0), 0.012, 3)
        m.lathe("th_warm", 0, 0, [(0.05, -1.20), (0.19, -1.13), (0.24, -1.0), (0.19, -0.87), (0.08, -0.80)], n=n)

    @part("th_drop", mount="ceiling", tags="lights")       # coloured glass on a cord
    def _(m, P):
        n = 8 if P else 5
        m.rod("th_black", (0, 0, 0), (0, -1.55, 0), 0.006, 3), m.lathe("paint_tint", 0, 0, [(0.14, -1.90), (0.13, -1.72), (0.03, -1.55)], n=n, caps=False)
        m.cyl("th_warm", 0, 0, -1.86, -1.76, 0.06, n=n)
        if P:
            P.tint("paint_tint")

    @part("th_line", mount="ceiling", tags="lights")       # a line of light, 2.4 m along x
    def _(m, P):
        m.box("th_glow", -1.2, -0.02, -0.03, 1.2, 0, 0.03, "+y")

    @part("th_vitrine", tags="storage")                       # a flat glass case on oak legs
    def _(m, P):
        m.box("th_oak", -0.75, 0.80, -0.35, 0.75, 0.92, 0.35)
        for x in (-0.70, 0.62):
            m.box("th_oak", x, 0, -0.32, x + 0.08, 0.80, 0.32, "-y+y")
        m.box("th_white", -0.72, 0.92, -0.32, 0.72, 0.925, 0.32, "-y")
        if P:
            for s in (-1, 1):
                m.sheet("glass", (-0.74, 0.92, 0.34 * s), (0.74, 0.92, 0.34 * s), (0.74, 1.14, 0.34 * s), (-0.74, 1.14, 0.34 * s)), m.sheet("glass", (0.74 * s, 0.92, -0.34), (0.74 * s, 0.92, 0.34), (0.74 * s, 1.14, 0.34), (0.74 * s, 1.14, -0.34))
            m.quad("glass", (-0.75, 1.14, 0.35), (0.75, 1.14, 0.35), (0.75, 1.14, -0.35), (-0.75, 1.14, -0.35))
            for k in range(4):
                x = -0.55 + 0.36 * k
                m.box(("th_red", "th_teal", "th_gilt", "th_blue")[k], x, 0.925, -0.12, x + 0.2, 0.95 + 0.02 * (k % 3), 0.1, "-y")
            P.solid(-0.75, -0.35, 0.75, 0.35, 1.14)

    @part("th_cubby", tags="storage")                      # open oak compartments, 1.2 m wide, low
    def _(m, P):
        m.box("th_oak", -0.6, 0, -0.17, 0.6, 0.98, -0.15, "-z"), m.box("th_oak", -0.6, 0.95, -0.15, 0.6, 0.98, 0.17), m.box("th_oak", -0.6, 0, -0.15, 0.6, 0.06, 0.17, "-y")
        for x in (-0.6, -0.21, 0.18, 0.57):
            m.box("th_oak", x, 0.06, -0.15, x + 0.03, 0.95, 0.17, "-y+y-z")
        if P:
            m.box("th_oak", -0.57, 0.49, -0.15, 0.57, 0.52, 0.16, "-z-x+x")
            for k, (x, y, w) in enumerate(((-0.54, 0.06, 0.28), (-0.15, 0.06, 0.18), (0.24, 0.06, 0.30), (-0.52, 0.52, 0.2), (-0.16, 0.52, 0.3), (0.22, 0.52, 0.24))):
                m.box("books", x, y, -0.13, x + w, y + 0.24 + 0.03 * (k % 3), 0.08, "-y-z")
            P.solid(-0.6, -0.17, 0.6, 0.17, 0.98)
        else:
            m.box("books", -0.56, 0.08, -0.14, 0.56, 0.86, 0.05, "-y-z")
