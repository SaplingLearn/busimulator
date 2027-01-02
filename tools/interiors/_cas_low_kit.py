"""Materials and furniture of _cas_low.py: the study lounge, the lobbies, the offices, the seminar rooms and the laboratories of the basement and
the first floor of cas.py. What each piece looks like and which of it is an estimate: refs/survey/cas-inside.md. Nothing carries a name or a mark."""
import math

from ._cds_kit import bucket, face
from ._materials import M

MATERIALS = {
    "cas_low_plank": M((134, 122, 114), "boards_u", 0.18, 0.16, 0.15), "cas_low_streak": M((136, 84, 72), "wood", gloss=0.15), "cas_low_dark": M((74, 76, 82), "carpet"),
    "cas_low_stripes": M((126, 126, 126), "boards", 0.30, 0.20), "cas_low_warm": M((132, 112, 98), "carpet"), "cas_low_blue": M((138, 158, 176), "plaster"), "cas_low_buff": M((216, 202, 172), "plaster"),
    "cas_low_grey": M((170, 173, 174), "plaster"), "cas_low_ochre": M((208, 172, 122), "plaster"), "cas_low_line": M((58, 56, 56), gloss=0.2), "cas_low_light": M((196, 196, 190), "tile", 0.305, 0.03, 0.4),
    "cas_low_speckle": M((158, 160, 160), "terrazzo", 1.0, 0.25, 0.4), "cas_low_punched": M((120, 123, 126), "metal", gloss=0.35), "cas_low_hole": M((64, 66, 70)), "cas_low_white": M((234, 234, 230), gloss=0.3),
    "cas_low_black": M((40, 41, 45), gloss=0.2), "cas_low_felt": M((132, 136, 140), "fabric"), "cas_low_block": M((196, 152, 98), "boards", 0.05, 0.14, 0.15), "cas_low_bone": M((226, 214, 188)),
    "cas_low_clay": M((172, 98, 66)), "cas_low_clay_dark": M((120, 72, 54)), "cas_low_blind": M((150, 154, 156), "fabric"), "cas_low_glow": M((250, 246, 234), glow=1.0, glow_on="always"),
    "cas_low_green_tile": M((138, 164, 146), "tile", 0.108, 0.03, 0.4), "cas_low_pipe": M((178, 180, 172), gloss=0.15), "cas_low_note_y": M((240, 214, 104)), "cas_low_note_p": M((232, 150, 158)),
    "cas_low_note_b": M((142, 190, 214)), "cas_low_note_g": M((164, 202, 138)), "cas_low_screen": M((96, 132, 164), glow=0.7, glow_on="screen"), "cas_low_screen_b": M((40, 62, 84), glow=0.6, glow_on="screen"),
    "cas_low_seat": M((198, 112, 62), "fabric"),
}
NOTES = ("cas_low_note_y", "cas_low_note_p", "cas_low_note_b", "cas_low_note_g", "paper")


def parts(K):
    def part(name, far=True, mount="floor", tags=""):
        def deco(f):
            p = K.part("cas_low_" + name, mount, tags)
            f(p, p)
            if far:
                f(p.far, None)
        return deco

    # ---- seats -----------------------------------------------------------------------------------
    @part("chair")                                         # a plain shell on four legs
    def _(m, P):
        for x in (-1, 1):
            for z in (-1, 1):
                m.rod("steel", (x * 0.22, 0, z * 0.21), (x * 0.18, 0.43, z * 0.16), 0.012, 3)
        m.box("paint_tint", -0.22, 0.43, -0.19, 0.22, 0.46, 0.22, "" if P else "-y-z")
        with m.at(0, 0.46, -0.19, rx=-11):
            m.box("paint_tint", -0.20, 0.04, -0.012, 0.20, 0.37, 0.012, "" if P else "-y")
        if P:
            P.tint("paint_tint"), P.solid(-0.23, -0.25, 0.23, 0.23, 0.82)

    def star(m, P, r, y, feet=5):
        m.cyl("cas_low_black", 0, 0, 0.06, y, 0.022, n=5 if P else 3, caps=False)
        for k in range(feet if P else 4):
            a = math.radians(90 + 360 / (feet if P else 4) * k)
            m.rod("cas_low_black", (0, 0.10, 0), (r * math.cos(a), 0.035, r * math.sin(a)), 0.018, 3)

    @part("task_chair")                                    # behind a desk
    def _(m, P):
        star(m, P, 0.28, 0.42)
        m.box("fabric_tint", -0.23, 0.42, -0.21, 0.23, 0.49, 0.24, "" if P else "-y-z")
        with m.at(0, 0.49, -0.20, rx=-8):
            m.box("fabric_tint", -0.20, 0.10, -0.025, 0.20, 0.52, 0.02, "" if P else "-y")
            m.box("cas_low_black", -0.03, -0.05, -0.045, 0.03, 0.32, -0.025, "-y")
        if P:
            for x in (-1, 1):
                m.box("cas_low_black", x * 0.27 - 0.025, 0.66, -0.12, x * 0.27 + 0.025, 0.69, 0.13)
                m.rod("cas_low_black", (x * 0.22, 0.45, 0.0), (x * 0.27, 0.66, 0.0), 0.012, 3)
            P.tint("fabric_tint"), P.solid(-0.27, -0.28, 0.27, 0.27, 0.98)

    @part("wheel_chair_tablet")                            # room 116: a black shell with a tablet on a round base that holds a bag
    def _(m, P):
        m.cyl("cas_low_black", 0, 0, 0.07, 0.10, 0.27, n=10 if P else 6)
        m.cyl("steel_dark", 0, 0, 0.10, 0.43, 0.03, n=5 if P else 3, caps=False)
        if P:
            for k in range(5):
                a = math.radians(90 + 72 * k)
                m.box("plastic_grey", 0.23 * math.cos(a) - 0.02, 0, 0.23 * math.sin(a) - 0.025, 0.23 * math.cos(a) + 0.02, 0.07, 0.23 * math.sin(a) + 0.025, "+y")
        m.box("fabric_tint", -0.23, 0.43, -0.20, 0.23, 0.465, 0.23, "" if P else "-y-z")
        with m.at(0, 0.46, -0.20, rx=-10):
            m.box("fabric_tint", -0.22, 0.03, -0.015, 0.22, 0.42, 0.012, "" if P else "-y")
        m.rod("steel_dark", (0.20, 0.40, -0.02), (0.29, 0.69, 0.06), 0.014, 3)
        m.prism("cas_low_white", [(0.34, -0.02), (0.34, 0.36), (-0.12, 0.38), (-0.14, 0.20), (0.18, 0.16), (0.22, -0.02)], 0.69, 0.708)
        if P:
            P.tint("fabric_tint"), P.solid(-0.25, -0.25, 0.29, 0.26, 0.85)

    @part("stool_strip")                                   # the white stools of the raised strip
    def _(m, P):
        m.cyl("cas_low_white", 0, 0, 0.60, 0.65, 0.18, n=10 if P else 6)
        for k in range(4):
            a = math.radians(45 + 90 * k)
            m.rod("cas_low_white", (0.20 * math.cos(a), 0, 0.20 * math.sin(a)), (0.13 * math.cos(a), 0.60, 0.13 * math.sin(a)), 0.013, 3)
        if P:
            for k in range(4):
                a, b = math.radians(45 + 90 * k), math.radians(135 + 90 * k)
                m.rod("steel", (0.178 * math.cos(a), 0.2, 0.178 * math.sin(a)), (0.178 * math.cos(b), 0.2, 0.178 * math.sin(b)), 0.008, 3)
            P.solid(-0.18, -0.18, 0.18, 0.18, 0.65)

    @part("stool_wheels")                                  # the laboratories: bare steel on castors
    def _(m, P):
        m.cyl("steel", 0, 0, 0.58, 0.62, 0.17, n=10 if P else 6)
        m.cyl("steel_dark", 0, 0, 0.10, 0.58, 0.02, n=4, caps=False)
        for k in range(5 if P else 3):
            a = math.radians(90 + (72 if P else 120) * k)
            m.rod("steel_dark", (0, 0.14, 0), (0.21 * math.cos(a), 0.05, 0.21 * math.sin(a)), 0.014, 3)
            if P:
                m.box("cas_low_black", 0.21 * math.cos(a) - 0.018, 0, 0.21 * math.sin(a) - 0.022, 0.21 * math.cos(a) + 0.018, 0.055, 0.21 * math.sin(a) + 0.022)
        if P:
            P.solid(-0.18, -0.18, 0.18, 0.18, 0.62)

    @part("armchair")                                      # a red and orange weave on short wooden legs
    def _(m, P):
        for x in (-1, 1):
            for z in (-1, 1):
                m.rod("arts_oak", (x * 0.31, 0, z * 0.30), (x * 0.28, 0.20, z * 0.26), 0.018, 4 if P else 3)
        m.box("fabric_tint", -0.27, 0.20, -0.28, 0.27, 0.43, 0.34, "" if P else "-y-z")
        for x in (-1, 1):
            m.box("fabric_tint2", min(x * 0.27, x * 0.37), 0.20, -0.34, max(x * 0.27, x * 0.37), 0.60, 0.32, "" if P else "-y")
        with m.at(0, 0.40, -0.26, rx=-12):
            m.box("fabric_tint", -0.27, 0, -0.06, 0.27, 0.42, 0.06, "-y")
        if P:
            m.box("fabric_tint2", -0.27, 0.20, -0.34, 0.27, 0.46, -0.28, "-y")
            P.tint("fabric_tint"), P.tint("fabric_tint2"), P.solid(-0.37, -0.36, 0.37, 0.34, 0.8)

    def tub(m, P, flowers):
        bucket(m, "fabric_tint", r=0.37, low=0.14, seat=0.42, arm=0.62, back=0.76, n=8 if P else 4, spread=112)
        for x in (-1, 1):
            for z in (-1, 1):
                m.rod("cas_low_black", (x * 0.24, 0, z * 0.22), (x * 0.20, 0.16, z * 0.18), 0.015, 3)
        for k, (t, y) in enumerate(flowers if P else ()):      # petals on the outside of the back
            a = math.radians(t)
            r = 0.376 - 0.07 * max(0.0, 0.42 - y)
            o, s = (math.sin(a), -math.cos(a)), (math.cos(a), math.sin(a))
            p = [(o[0] * r + s[0] * dx, y + dy, o[1] * r + s[1] * dx) for dx, dy in ((-0.05, 0), (0, -0.05), (0.05, 0), (0, 0.05))]
            face(m, ("cas_low_bone", "cas_low_note_y")[k % 2], p, (o[0], 0, o[1]))
        if P:
            P.tint("fabric_tint"), P.solid(-0.36, -0.36, 0.36, 0.30, 0.74)

    part("tub_chair")(lambda m, P: tub(m, P, ()))
    part("tub_chair_flowers")(lambda m, P: tub(m, P, [(-95, 0.44), (-72, 0.56), (-48, 0.42), (-25, 0.60), (-5, 0.46), (18, 0.62), (40, 0.46), (62, 0.58), (88, 0.44), (-60, 0.30), (-12, 0.30), (30, 0.30), (74, 0.30)]))

    @part("bench")                                         # corridors and lobbies: an oak board on two steel cheeks
    def _(m, P):
        m.box("arts_oak", -0.90, 0.40, -0.21, 0.90, 0.45, 0.21)
        for x in (-0.66, 0.66):
            m.box("cas_low_black", x - 0.03, 0, -0.17, x + 0.03, 0.40, 0.17, "+y")
        if P:
            P.solid(-0.9, -0.21, 0.9, 0.21, 0.45)

    @part("bench_nook")                                    # inside a huddle place, its back to the screen
    def _(m, P):
        m.box("cas_low_seat", -0.93, 0.10, -0.20, 0.93, 0.44, 0.26, "-z")
        m.box("cas_low_seat", -0.93, 0.44, -0.26, 0.93, 0.98, -0.16, "-y-z")
        m.box("cas_low_black", -0.90, 0, -0.18, 0.90, 0.10, 0.22, "+y-z")
        if P:
            for x in (-0.31, 0.31):
                m.box("cas_low_clay", x - 0.006, 0.45, -0.16, x + 0.006, 0.97, -0.155, "-z-y+y")
            P.solid(-0.93, -0.26, 0.93, 0.26, 0.44), P.solid(-0.93, -0.26, 0.93, -0.16, 0.98)

    # ---- tables ----------------------------------------------------------------------------------
    @part("ledge")                                         # the long speckled counter of the strip, 1.72 m of it, its front of punched metal
    def _(m, P):
        m.box("cas_low_speckle", -0.86, 0.90, -0.24, 0.86, 0.94, 0.24)
        m.box("cas_low_punched", -0.86, 0.08, -0.20, 0.86, 0.90, -0.17, "-x+x+y")
        if P:
            for i in range(14):
                for j in range(6):
                    x, y = -0.79 + 1.58 * i / 13, 0.18 + 0.64 * j / 5
                    m.quad("cas_low_hole", (x - 0.018, y - 0.018, -0.169), (x + 0.018, y - 0.018, -0.169), (x + 0.018, y + 0.018, -0.169), (x - 0.018, y + 0.018, -0.169))
            for x in (-0.84, 0.84):
                m.box("cas_low_black", x - 0.015, 0, -0.17, x + 0.015, 0.90, 0.10, "+y")
            P.solid(-0.86, -0.24, 0.86, 0.24, 0.94)

    @part("long_table")                                    # of the lounge: twelve places, two lamps
    def _(m, P):
        m.box("arts_oak", -1.80, 0.70, -0.45, 1.80, 0.745, 0.45)
        for x in (-1.5, 1.5) if not P else (-1.5, 0, 1.5):
            m.box("cas_low_black", x - 0.03, 0, -0.36, x + 0.03, 0.70, 0.36, "+y")
        if P:
            m.box("cas_low_black", -1.45, 0.745, -0.05, 1.45, 0.775, 0.05, "-y")
            for x in (-0.9, 0.9):
                m.rod("cas_low_black", (x, 0.77, 0), (x, 1.10, 0), 0.012, 4)
                m.box("cas_low_black", x - 0.34, 1.10, -0.045, x + 0.34, 1.13, 0.045)
                m.quad("cas_low_glow", (x - 0.32, 1.099, -0.03), (x + 0.32, 1.099, -0.03), (x + 0.32, 1.099, 0.03), (x - 0.32, 1.099, 0.03))
            P.solid(-1.8, -0.45, 1.8, 0.45, 0.745)

    def drum(m, P, r, h, mat):
        m.cyl(mat, 0, 0, 0.03, h, r, n=14 if P else 8)
        m.cyl("cas_low_black", 0, 0, 0, 0.03, r - 0.04, n=10 if P else 6, caps=False)
        if P:
            P.solid(-r * 0.9, -r * 0.9, r * 0.9, r * 0.9, h)

    part("table_drum")(lambda m, P: drum(m, P, 0.38, 0.40, "arts_oak"))
    part("table_drum_small")(lambda m, P: drum(m, P, 0.24, 0.50, "cas_low_clay_dark"))

    def table(w, d, top, h=0.735, leg="steel_dark", post=False):
        def f(m, P):
            m.box(top, -w / 2, h - 0.03, -d / 2, w / 2, h, d / 2)
            if post:
                m.cyl(leg, 0, 0, 0.02, h - 0.03, 0.035, n=6 if P else 3, caps=False), m.box(leg, -0.24, 0, -0.24, 0.24, 0.02, 0.24)
            else:
                for x in (-1, 1):
                    for z in (-1, 1):
                        m.box(leg, x * (w / 2 - 0.05) - 0.02, 0, z * (d / 2 - 0.05) - 0.02, x * (w / 2 - 0.05) + 0.02, h - 0.03, z * (d / 2 - 0.05) + 0.02, "+y")
            if P:
                P.solid(-w / 2, -d / 2, w / 2, d / 2, h)
        return f

    part("table_small")(table(0.70, 0.70, "cas_low_speckle", post=True))
    part("table_nook")(table(1.50, 0.56, "cas_low_white", leg="cas_low_black"))
    part("table_flip")(table(1.50, 0.62, "cas_low_white"))

    @part("table_meeting")                                 # eight places, a box for the cables
    def _(m, P):
        m.prism("cas_low_white", [(-1.2, -0.42), (0, -0.52), (1.2, -0.42), (1.2, 0.42), (0, 0.52), (-1.2, 0.42)], 0.705, 0.74)
        for x in (-0.72, 0.72):
            m.box("steel_dark", x - 0.05, 0.02, -0.06, x + 0.05, 0.705, 0.06, "+y"), m.box("steel_dark", x - 0.04, 0, -0.34, x + 0.04, 0.03, 0.34)
        if P:
            m.box("cas_low_black", -0.14, 0.74, -0.06, 0.14, 0.752, 0.06, "-y")
            P.solid(-1.2, -0.45, 1.2, 0.45, 0.74)

    @part("table_seminar")                                 # 114: one white table, 18 places
    def _(m, P):
        m.box("cas_low_white", -3.05, 0.70, -0.48, 3.05, 0.735, 0.48)
        m.box("cas_low_line", -3.052, 0.707, -0.482, 3.052, 0.722, 0.482, "-y+y")
        for x in (-2.5, -0.85, 0.85, 2.5) if P else (-2.5, 2.5):
            m.box("steel_dark", x - 0.04, 0, -0.30, x + 0.04, 0.70, 0.30, "+y")
        if P:
            for x in (-1.9, 0, 1.9):
                m.box("cas_low_black", x - 0.16, 0.735, -0.06, x + 0.16, 0.747, 0.06, "-y")
            P.solid(-3.05, -0.48, 3.05, 0.48, 0.735)

    @part("table_block")                                   # the teaching laboratory: butcher's block on steel
    def _(m, P):
        m.box("cas_low_block", -0.95, 0.84, -0.38, 0.95, 0.90, 0.38)
        for x in (-1, 1):
            for z in (-1, 1):
                m.box("steel_dark", x * 0.88 - 0.025, 0, z * 0.31 - 0.025, x * 0.88 + 0.025, 0.84, z * 0.31 + 0.025, "+y")
        if P:
            m.box("steel_dark", -0.88, 0.26, -0.31, 0.88, 0.28, 0.31)
            m.box("cas_low_clay_dark", -0.60, 0.28, -0.22, -0.22, 0.46, 0.20, "-y"), m.box("cas_low_felt", 0.05, 0.28, -0.20, 0.55, 0.40, 0.18, "-y")
            P.solid(-0.95, -0.38, 0.95, 0.38, 0.90)

    @part("table_sorting")                                 # next door: one large grey table on drawers
    def _(m, P):
        m.box("cas_low_speckle", -2.25, 0.84, -0.50, 2.25, 0.89, 0.50)
        for x in (-1.5, 0, 1.5):
            m.box("laminate_grey", x - 0.45, 0.06, -0.20, x + 0.45, 0.84, 0.20, "+y")
            if P:
                for s in (-1, 1):
                    for y in (0.33, 0.58):
                        m.box("cas_low_line", x - 0.44, y, min(s * 0.2, s * 0.202), x + 0.44, y + 0.008, max(s * 0.2, s * 0.202))
        if P:
            P.solid(-2.25, -0.50, 2.25, 0.50, 0.89)

    @part("desk")                                          # an office desk: white top, a pedestal of drawers, a front board
    def _(m, P):
        m.box("cas_low_white", -0.75, 0.705, -0.37, 0.75, 0.735, 0.37)
        m.box("laminate_grey", -0.70, 0.18, -0.33, 0.70, 0.705, -0.30, "+y")
        m.box("steel_dark", -0.72, 0, -0.33, -0.68, 0.705, 0.33, "+y")
        m.box("laminate_grey", 0.30, 0.02, -0.30, 0.72, 0.705, 0.33, "+y-z")
        if P:
            for y in (0.26, 0.48):
                m.box("cas_low_line", 0.31, y, 0.33, 0.71, y + 0.008, 0.332)
            for y in (0.40, 0.62):
                m.box("steel", 0.44, y, 0.33, 0.58, y + 0.014, 0.345, "-z")
            P.solid(-0.75, -0.37, 0.75, 0.37, 0.735)

    @part("front_counter", tags="reception")               # who comes in stands at +z
    def _(m, P):
        m.box("arts_oak", -1.15, 0.08, 0.20, 1.15, 1.06, 0.28), m.box("cas_low_speckle", -1.20, 1.06, 0.06, 1.20, 1.10, 0.34)
        m.box("cas_low_line", -1.13, 0, 0.20, 1.13, 0.08, 0.25, "+y")
        for x in (-1, 1):
            m.box("arts_oak", min(x * 1.10, x * 1.15), 0, -0.36, max(x * 1.10, x * 1.15), 1.06, 0.20, "+z")
        m.box("cas_low_white", -1.10, 0.70, -0.36, 1.10, 0.735, 0.20, "-x+x+z")
        if P:
            for x in (-0.575, 0, 0.575):
                m.box("cas_low_line", x - 0.005, 0.09, 0.28, x + 0.005, 1.05, 0.282, "-z")
            P.solid(-1.15, -0.36, 1.15, 0.30, 1.10)

    @part("stand_bar", mount="wall")                       # the oak front with the grey top on a white wall, 1.24 m of it: a place to stand at a screen
    def _(m, P):
        m.box("arts_oak", -0.62, 0.10, 0, 0.62, 1.05, 0.42, "-z"), m.box("cas_low_grey", -0.62, 1.05, 0, 0.62, 1.10, 0.50, "-z")
        m.box("cas_low_black", -0.62, 0, 0, 0.62, 0.10, 0.36, "-z+y")
        if P:
            m.box("cas_low_line", -0.004, 0.11, 0.42, 0.004, 1.04, 0.422, "-z"), m.box("cas_low_line", -0.62, 0.10, 0.42, -0.612, 1.05, 0.422, "-z")
            m.rod("steel", (-0.62, 0.20, 0.50), (0.62, 0.20, 0.50), 0.02, 5)
            for x in (-0.4, 0.4):
                m.rod("steel", (x, 0.20, 0.50), (x, 0.20, 0.42), 0.012, 3)
            P.solid(-0.62, 0, 0.62, 0.50, 1.10)

    # ---- what stands about -----------------------------------------------------------------------
    @part("nook")                                          # a huddle place: three felt walls, 1.95 wide, 2.05 deep, open at +z
    def _(m, P):
        for x0, z0, x1, z1 in ((-0.99, -1.03, -0.92, 1.03), (0.92, -1.03, 0.99, 1.03), (-0.92, -1.03, 0.92, -0.96)):
            m.box("cas_low_felt", x0, 0, z0, x1, 1.72, z1), m.box("arts_oak", x0 - 0.008, 1.72, z0 - 0.008, x1 + 0.008, 1.745, z1 + 0.008, "-y")
            if P:
                P.solid(x0, z0, x1, z1, 1.74)
        if P:
            m.box("cas_low_white", -0.55, 0.98, -0.96, 0.55, 1.58, -0.945, "-z")

    @part("charger")                                       # the tower for the telephones
    def _(m, P):
        m.box("cas_low_black", -0.19, 0, -0.19, 0.19, 1.36, 0.19), m.box("cas_low_seat", -0.17, 1.36, -0.17, 0.17, 1.40, 0.17, "-y")
        for s in range(4) if P else ():
            with m.at(0, 0, 0, ry=90 * s):
                m.box("cas_low_white", -0.15, 1.0, 0.19, 0.15, 1.02, 0.26, "-z")
                m.box("cas_low_glow", -0.15, 1.24, 0.19, 0.15, 1.27, 0.193, "-z")
                for i, x in enumerate((-0.09, 0.01, 0.10)):
                    if (i + s) % 3:
                        m.box("cas_low_screen_b", x - 0.03, 1.022, 0.20, x + 0.03, 1.15, 0.212)
                    m.rod("cas_low_white", (x, 1.10, 0.192), (x, 1.02, 0.215), 0.004, 3)
        if P:
            P.solid(-0.25, -0.25, 0.25, 0.25, 1.4)

    @part("divider")                                       # a cloth screen between two desks
    def _(m, P):
        m.box("cas_low_felt", -0.75, 0.10, -0.025, 0.75, 1.30, 0.025), m.box("steel_dark", -0.76, 1.30, -0.03, 0.76, 1.325, 0.03)
        for x in (-0.68, 0.68):
            m.box("steel_dark", x - 0.02, 0, -0.18, x + 0.02, 0.03, 0.18), m.box("steel_dark", x - 0.02, 0.03, -0.02, x + 0.02, 0.10, 0.02, "+y-y")
        if P:
            P.solid(-0.75, -0.04, 0.75, 0.04, 1.3)

    @part("drawers", mount="wall")                         # an old cabinet of many small drawers
    def _(m, P):
        m.box("oak_dark", -0.46, 0, 0, 0.46, 1.22, 0.44, "-z"), m.box("oak_dark", -0.48, 1.22, 0, 0.48, 1.25, 0.46, "-z")
        if P:
            for j in range(7):
                for i in range(3):
                    x, y = -0.43 + 0.29 * i, 0.10 + 0.157 * j
                    m.box("oak", x, y, 0.44, x + 0.275, y + 0.142, 0.45, "-z"), m.box("brass", x + 0.10, y + 0.06, 0.45, x + 0.175, y + 0.08, 0.462, "-z-x+x")
            P.solid(-0.46, 0, 0.46, 0.45, 1.25)

    @part("finds", mount="wall")                           # shelves of small finds: sherds, jars, bones, labels
    def _(m, P):
        for y in (1.02, 1.40, 1.78, 2.14):
            m.box("oak_dark", -0.45, y, 0, 0.45, y + 0.025, 0.24, "-z")
        for x in (-0.45, 0.43):
            m.box("oak_dark", x, 1.02, 0, x + 0.02, 2.14, 0.24, "-z-y+y")
        for j, y in enumerate((1.045, 1.425, 1.805)):
            for i in range(6 if P else 3):
                x, k = -0.37 + 0.148 * i * (1 if P else 2), (i * 3 + j * 5) % 7
                mat = ("cas_low_clay", "cas_low_bone", "cas_low_clay_dark", "stained_lead", "cas_low_clay", "cas_low_bone", "cas_low_buff")[k]
                mat = "cas_low_black" if mat == "stained_lead" else mat
                if k in (0, 4):                            # a pot
                    m.lathe(mat, x, 0.12, [(0.03, y), (0.055, y + 0.07), (0.03, y + 0.13), (0.04, y + 0.15)], n=7 if P else 4)
                elif k in (1, 5):                          # a skull or a long bone, as a lump and a bar
                    m.box(mat, x - 0.04, y, 0.06, x + 0.04, y + 0.06, 0.16), P and m.rod(mat, (x - 0.06, y + 0.08, 0.1), (x + 0.06, y + 0.08, 0.13), 0.012, 4)
                else:                                      # a tray of sherds
                    m.box(mat, x - 0.06, y, 0.04, x + 0.06, y + 0.03, 0.20)
                    if P:
                        m.box("cas_low_clay", x - 0.04, y + 0.03, 0.07, x + 0.0, y + 0.05, 0.11, "-y"), m.box("cas_low_bone", x + 0.01, y + 0.03, 0.12, x + 0.045, y + 0.045, 0.16, "-y")
                if P:
                    m.quad("paper", (x - 0.03, y - 0.022, 0.241), (x + 0.03, y - 0.022, 0.241), (x + 0.03, y - 0.002, 0.241), (x - 0.03, y - 0.002, 0.241))
        if P:
            P.solid(-0.45, 0, 0.45, 0.24, 2.16, base=1.0)

    def board(w, seed, frame="cas_low_line", back="cork"):
        """A board of coloured notices, without a word that could be read."""
        def f(m, P):
            m.box(frame, -w / 2, 0.98, 0, w / 2, 2.10, 0.03, "-z"), m.quad(back, (-w / 2 + 0.03, 1.01, 0.031), (w / 2 - 0.03, 1.01, 0.031), (w / 2 - 0.03, 2.07, 0.031), (-w / 2 + 0.03, 2.07, 0.031))
            n = int((w - 0.1) / 0.24)
            for i in range(n):
                for j in range(3):
                    k = (i * 7 + j * 11 + seed * 5 + i * j) % 13
                    if k in (3, 8):
                        continue
                    a, b = 0.19 + 0.03 * (k % 2), 0.24 + 0.05 * (k % 3) / 2
                    x, y = -w / 2 + 0.07 + 0.24 * i + 0.012 * (k % 3), 1.05 + 0.34 * j + 0.02 * (k % 4) / 2
                    z = 0.0325 + 0.0008 * (k % 3)
                    m.quad(NOTES[k % 5], (x, y, z), (x + a, y, z), (x + a, y + b, z), (x, y + b, z))
                    if P:
                        for q in range(3):                 # lines of print, too small to be any
                            yy = y + b - 0.045 - 0.045 * q
                            m.quad("cas_low_line", (x + 0.02, yy, z + 0.0006), (x + a - 0.02 - 0.03 * (q + k) % 0.07, yy, z + 0.0006), (x + a - 0.02 - 0.03 * (q + k) % 0.07, yy + (0.016 if q == 0 else 0.007), z + 0.0006), (x + 0.02, yy + (0.016 if q == 0 else 0.007), z + 0.0006))
        return f

    part("board_notes", mount="wall")(board(1.24, 1))
    part("board_notes_long", mount="wall")(board(2.20, 3, "arts_oak"))
    part("board_black", mount="wall")(board(0.62, 2, back="cas_low_black"))

    @part("blind", mount="wall")                           # a grey roller blind, let down a little; its y is the window's head
    def _(m, P):
        m.box("cas_low_blind", -0.98, -0.02, 0.012, 0.98, 0.07, 0.10, "-z"), m.sheet("cas_low_blind", (-0.95, -0.42, 0.055), (0.95, -0.42, 0.055), (0.95, 0.0, 0.055), (-0.95, 0.0, 0.055))
        m.box("cas_low_line", -0.95, -0.44, 0.045, 0.95, -0.42, 0.065)

    @part("monitors", mount="wall")                        # the wall of the control room: six pictures
    def _(m, P):
        for i in range(3):
            for j in range(2):
                x, y = -0.98 + 0.66 * i, 1.12 + 0.44 * j
                m.box("cas_low_black", x, y, 0, x + 0.64, y + 0.41, 0.06, "-z")
                m.quad(("cas_low_screen", "cas_low_screen_b")[(i + j) % 2], (x + 0.02, y + 0.02, 0.061), (x + 0.62, y + 0.02, 0.061), (x + 0.62, y + 0.39, 0.061), (x + 0.02, y + 0.39, 0.061))
                if P:
                    for q in range(3):
                        a = x + 0.06 + 0.18 * q
                        m.quad(("cas_low_white", "cas_low_note_b", "cas_low_note_y")[(q + i) % 3], (a, y + 0.06, 0.0622), (a + 0.14, y + 0.06, 0.0622), (a + 0.14, y + 0.12 + 0.05 * ((i * 2 + j + q) % 4), 0.0622), (a, y + 0.12 + 0.05 * ((i * 2 + j + q) % 4), 0.0622))

    @part("ring_lamp", mount="ceiling")                    # the large rings of the lounge
    def _(m, P):
        n, r, q, y = 20 if P else 10, 0.72, 0.62, -0.62
        A = [(math.cos(2 * math.pi * k / n), math.sin(2 * math.pi * k / n)) for k in range(n)]
        for a, b in zip(A, A[1:] + A[:1]):
            o = (a[0] + b[0], 0, a[1] + b[1])
            X = lambda p, s, h: (p[0] * s, h, p[1] * s)
            face(m, "cas_low_glow", [X(a, q, y), X(b, q, y), X(b, r, y), X(a, r, y)], (0, -1, 0))
            face(m, "cas_low_white", [X(a, r, y), X(b, r, y), X(b, r, y + 0.09), X(a, r, y + 0.09)], o)
            if P:
                face(m, "cas_low_white", [X(a, q, y), X(b, q, y), X(b, q, y + 0.09), X(a, q, y + 0.09)], (-o[0], 0, -o[2]))
                face(m, "cas_low_white", [X(a, q, y + 0.09), X(b, q, y + 0.09), X(b, r, y + 0.09), X(a, r, y + 0.09)], (0, 1, 0))
        if P:
            for k in range(3):
                t = 2 * math.pi * k / 3
                m.rod("steel_dark", (0.67 * math.cos(t), y + 0.09, 0.67 * math.sin(t)), (0.05 * math.cos(t), 0, 0.05 * math.sin(t)), 0.004, 3)
            m.cyl("cas_low_white", 0, 0, -0.03, 0, 0.08, n=8)
            P.light(0, -0.7, 0, 1.5)
