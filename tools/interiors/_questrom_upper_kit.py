"""Materials and furniture of the office floors (5 and 6) of questrom.py: desks, shelves, conference tables, light enough to stand
by the dozen. What is known of the look: refs/survey/questrom-upper-floors.md. Nothing here carries a name or a logo."""
import math

from ._cds_kit import face
from ._materials import M

MATERIALS = {
    "qo_blue": M((88, 98, 110), "carpet"), "qo_blue_line": M((120, 128, 134), "carpet"), "qo_wine": M((118, 62, 54), "carpet"), "qo_wine_line": M((150, 104, 82), "carpet"),
    "qo_room": M((132, 124, 110), "carpet"), "qo_navy": M((62, 70, 88), "carpet"), "qo_felt": M((122, 136, 142), "fabric"), "qo_oak": M((184, 146, 98), "wood", gloss=0.2),
    "qo_sea": M((112, 142, 150), "plaster"), "qo_clay": M((186, 122, 92), "plaster"),
    "qo_book_red": M((142, 48, 40)), "qo_book_navy": M((44, 62, 98)), "qo_book_tan": M((190, 160, 112)), "qo_book_green": M((58, 96, 76)),
    "qo_paper": M((232, 228, 214)), "qo_leather": M((44, 42, 44), "fabric", gloss=0.2), "qo_paint": M((206, 208, 200), "plaster"), "qo_stone": M((74, 72, 72), "stone", 1.6, 0.05, 0.4),
}


def parts(K):
    def part(name, mount="floor", tags=""):
        def deco(f):
            p = K.part(name, mount, tags)
            f(p, p), f(p.far, None)
        return deco

    @part("qo_desk")                                       # red-brown office desk 1.7 x 0.78, closed in front; who works there is at -z
    def _(m, P):
        m.box("qu_wood", -0.85, 0.70, -0.39, 0.85, 0.74, 0.39)
        for x in (-0.82, 0.78):
            m.box("qu_wood", x, 0, -0.34, x + 0.04, 0.70, 0.34, "+y")
        m.box("qu_wood", -0.78, 0.12, 0.28, 0.78, 0.70, 0.31, "-x+x+y")
        if P:
            m.box("qu_wood", 0.36, 0.06, -0.32, 0.78, 0.70, 0.28, "+x+y+z")
            for y in (0.10, 0.31, 0.52):
                m.quad("qu_front", (0.74, y, -0.323), (0.40, y, -0.323), (0.40, y + 0.17, -0.323), (0.74, y + 0.17, -0.323))
            P.solid(-0.85, -0.39, 0.85, 0.39, 0.74)

    @part("qo_desk_light")                                 # white table on two steel columns, 1.5 x 0.75, for whoever comes
    def _(m, P):
        m.box("qu_table", -0.75, 0.71, -0.375, 0.75, 0.74, 0.375)
        for x in (-0.6, 0.54):
            m.box("qu_frame", x, 0.03, -0.04, x + 0.06, 0.71, 0.04, "-y+y"), m.box("qu_frame", x, 0, -0.33, x + 0.06, 0.03, 0.33)
        if P:
            P.solid(-0.75, -0.375, 0.75, 0.375, 0.74)

    @part("qo_screens")                                    # two screens side by side and a keyboard; who sits there is at +z
    def _(m, P):
        for x, ry in ((-0.28, 9), (0.28, -9)):
            with m.at(x, 0, 0, ry=ry):
                m.box("qu_black", -0.27, 0.12, -0.03, 0.27, 0.45, 0.0, "" if P else "-x+x-y")
                m.quad("qu_screen", (-0.25, 0.14, 0.004), (0.25, 0.14, 0.004), (0.25, 0.43, 0.004), (-0.25, 0.43, 0.004))
        if P:
            m.box("qu_black", -0.04, 0, -0.08, 0.04, 0.20, -0.03, "-y"), m.box("qu_black", -0.22, 0, -0.12, 0.22, 0.012, 0.02, "-y"), m.box("qu_grey", -0.21, 0, 0.12, 0.21, 0.018, 0.25, "-y")

    def shelf(name, w, h, rows, wood):
        @part(name, "wall")                                # open shelves, books and boxes of paper on them
        def _(m, P):
            m.box(wood, -w, 0, 0, w, h, 0.02, "-z")
            for x in (-w, w - 0.025):
                m.box(wood, x, 0, 0.02, x + 0.025, h, 0.30, "-z")
            m.box(wood, -w + 0.025, h - 0.03, 0.02, w - 0.025, h, 0.30, "-x+x-z"), m.box(wood, -w + 0.025, 0, 0.02, w - 0.025, 0.08, 0.30, "-x+x-z")
            if not P:
                m.quad("qu_books", (-w + 0.03, 0.1, 0.2), (w - 0.03, 0.1, 0.2), (w - 0.03, h - 0.1, 0.2), (-w + 0.03, h - 0.1, 0.2))
                return
            s = (h - 0.11) / rows
            for k in range(rows):
                y = 0.08 + s * k
                if k:
                    m.box(wood, -w + 0.025, y - 0.02, 0.02, w - 0.025, y, 0.29, "-x+x-z")
                a = -w + 0.04
                for i, q in enumerate(((0.52, 0.30), (0.80, 0.0), (0.38, 0.45), (0.66, 0.22), (0.9, 0.0))[(k * 2 + round(w * 10)) % 5]):
                    b = a + (2 * w - 0.08) * q
                    top = y + s * (0.74, 0.62, 0.8)[(k + i) % 3]
                    if q and i:
                        m.box(("qo_paper", "qu_grey")[k % 2], a, y, 0.06, b, top, 0.25, "-y-z")
                    elif q:                                # a row of books: one block, its front cut into spines
                        m.box("qu_books", a, y, 0.06, b, top, 0.25, "-y-z+z")
                        x, j = a, k * 3 + round(w * 10)
                        while x < b - 0.001:
                            e = min(b, x + (0.05, 0.11, 0.07, 0.15, 0.06, 0.09, 0.12)[j % 7])
                            e = b if b - e < 0.04 else e
                            m.quad(("qo_book_red", "qo_book_navy", "qu_books", "qo_book_tan", "qo_book_green", "qo_paper", "qo_book_navy", "qo_book_tan")[j * 5 % 8], (x, y, 0.25), (e, y, 0.25), (e, top - (0, 0.03, 0.012)[j % 3], 0.25), (x, top - (0, 0.03, 0.012)[j % 3], 0.25))
                            x, j = e, j + 1
                    a = b + 0.03
            P.solid(-w, 0, w, 0.30, h)
    shelf("qo_shelf", 0.45, 2.05, 6, "qu_wood"), shelf("qo_shelf_wide", 0.75, 2.05, 6, "qu_wood"), shelf("qo_shelf_low", 0.60, 0.80, 2, "qu_wood"), shelf("qo_shelf_oak", 0.60, 1.65, 4, "qo_oak")

    @part("qo_files", "wall")                              # four broad drawers for hanging files
    def _(m, P):
        m.box("qo_paint", -0.45, 0, 0.01, 0.45, 1.32, 0.46, "-z")
        for k in range(4 if P else 0):
            y = 0.05 + 0.315 * k
            m.box("qo_paint", -0.43, y, 0.46, 0.43, y + 0.29, 0.475, "-z"), m.quad("qu_steel_dark", (-0.1, y + 0.22, 0.48), (0.1, y + 0.22, 0.48), (0.1, y + 0.245, 0.48), (-0.1, y + 0.245, 0.48))
        if P:
            P.solid(-0.45, 0, 0.45, 0.48, 1.32)

    @part("qo_board", "wall")                              # white board, 1.5 m
    def _(m, P):
        m.box("qu_frame", -0.75, 0.95, 0, 0.75, 2.0, 0.025, "-z"), m.quad("qu_ink_white", (-0.72, 0.98, 0.03), (0.72, 0.98, 0.03), (0.72, 1.97, 0.03), (-0.72, 1.97, 0.03))
        for x0, x1, y, h, c in ((-0.6, -0.1, 1.80, 0.02, "#2c4a94"), (-0.6, -0.25, 1.68, 0.02, "#2c4a94"), (0.1, 0.115, 1.2, 0.55, "#26282b"), (0.1, 0.6, 1.2, 0.015, "#26282b"), (0.2, 0.3, 1.2, 0.2, "#b83a34"), (0.36, 0.46, 1.2, 0.36, "#b83a34")) if P else ():
            m.quad(c, (x0, y, 0.036), (x1, y, 0.036), (x1, y + h, 0.036), (x0, y + h, 0.036))

    @part("qo_chair_conf")                                 # high-backed black chair of the conference rooms
    def _(m, P):
        m.cyl("qu_steel", 0, 0, 0.06, 0.40, 0.03, n=5 if P else 3, caps=False)
        for a in range(5 if P else 0):
            t = 2 * math.pi * a / 5
            m.rod("qu_steel", (0, 0.10, 0), (0.29 * math.sin(t), 0.04, 0.29 * math.cos(t)), 0.017, 3)
        c = (lambda *a: m.chamfer_box("qo_leather", *a, 0.02)) if P else (lambda *a: m.box("qo_leather", *a))
        c(-0.25, 0.40, -0.23, 0.25, 0.48, 0.25)
        with m.at(0, 0.46, -0.22, rx=-9):
            c(-0.24, 0.02, -0.04, 0.24, 0.66, 0.03)
        for s in (-1, 1) if P else ():
            m.box("qu_steel", s * 0.28 - 0.02, 0.66, -0.18, s * 0.28 + 0.02, 0.69, 0.14)
        if P:
            P.solid(-0.28, -0.28, 0.28, 0.27, 1.1)

    def boat(name, L, W, feet):
        @part(name)                                        # conference table with bowed long sides, sockets in its middle
        def _(m, P):
            n = 6 if P else 2
            top = [(-L + 2 * L * i / n, W * (0.80 + 0.20 * math.sin(math.pi * i / n))) for i in range(n + 1)]
            ring = [(x, z) for x, z in top] + [(x, -z) for x, z in top[::-1]]
            m.prism("qu_wood", ring, 0.70, 0.745)
            for x in feet:
                m.box("qu_wood", x - 0.32, 0, -0.14, x + 0.32, 0.70, 0.14, "+y")
            for x in feet if P else ():
                m.box("qu_black", x - 0.14, 0.745, -0.06, x + 0.14, 0.752, 0.06, "-y")
            if P:
                P.solid(-L, -W * 0.8, L, W * 0.8, 0.745)
    boat("qo_table_10", 1.55, 0.62, (-0.9, 0.9)), boat("qo_table_14", 2.35, 0.68, (-1.5, 0.0, 1.5)), boat("qo_table_16", 2.75, 0.80, (-1.9, 0.0, 1.9))

    @part("qo_phone")                                      # the three-armed telephone in the middle of such a table
    def _(m, P):
        for k in range(3):
            t = 2 * math.pi * k / 3
            c, s = math.cos(t), math.sin(t)
            face(m, "qu_black", [(-0.05 * s, 0.05, 0.05 * c), (0.05 * s, 0.05, -0.05 * c), (0.17 * c + 0.03 * s, 0.015, 0.17 * s - 0.03 * c), (0.17 * c - 0.03 * s, 0.015, 0.17 * s + 0.03 * c)], (0, 1, 0))

    @part("qo_wall_screen", "wall")                        # big screen on the wall, 1.9 m, a figure on it
    def _(m, P):
        m.box("qu_black", -0.95, 0.95, 0, 0.95, 2.05, 0.06, "-z"), m.quad("qu_screen", (-0.92, 0.98, 0.065), (0.92, 0.98, 0.065), (0.92, 2.02, 0.065), (-0.92, 2.02, 0.065))
        for k, (h, c) in enumerate(((0.25, "#3a6a9a"), (0.38, "#3f8a5a"), (0.33, "#c8782c"), (0.55, "#8a3a4a"), (0.66, "#3a6a9a"))) if P else ():
            m.quad(c, (-0.7 + 0.28 * k, 1.12, 0.071), (-0.52 + 0.28 * k, 1.12, 0.071), (-0.52 + 0.28 * k, 1.12 + h, 0.071), (-0.7 + 0.28 * k, 1.12 + h, 0.071))

    @part("qo_reception")                                  # desk of a suite's front room, 2.4 m, stone on top; who works there is at -z
    def _(m, P):
        m.box("qu_wood", -1.2, 0, 0.14, 1.2, 1.05, 0.36, "+y"), m.box("qu_plinth", -1.24, 1.05, 0.10, 1.24, 1.09, 0.40), m.box("qu_wood", -1.2, 0.70, -0.42, 1.2, 0.74, 0.14, "+z")
        for x in (-1.2, 1.16):
            m.box("qu_wood", x, 0, -0.42, x + 0.04, 0.70, 0.14, "+y+z")
        for k in range(3 if P else 0):
            m.quad("qu_front", (-1.12 + 0.76 * k, 0.12, 0.367), (-0.40 + 0.76 * k, 0.12, 0.367), (-0.40 + 0.76 * k, 0.96, 0.367), (-1.12 + 0.76 * k, 0.96, 0.367))
        if P:
            P.solid(-1.24, -0.42, 1.24, 0.40, 1.09)

    @part("qo_pigeonholes", "wall")                        # letters for everybody, 2.0 m
    def _(m, P):
        m.box("qo_oak", -1.0, 0.80, 0, 1.0, 2.0, 0.30, "-z"), m.box("qo_paint", -1.0, 0, 0, 1.0, 0.78, 0.42, "-z"), m.box("qu_table", -1.02, 0.78, 0, 1.02, 0.80, 0.44, "-z")
        for i in range(8 if P else 0):
            for k in range(5):
                x, y = -0.97 + 0.243 * i, 0.83 + 0.232 * k
                m.quad("qu_shelf", (x, y, 0.303), (x + 0.225, y, 0.303), (x + 0.225, y + 0.212, 0.303), (x, y + 0.212, 0.303))
                if (i * 3 + k * 5) % 4:
                    m.quad("qo_paper", (x + 0.02, y, 0.309), (x + 0.2, y, 0.309), (x + 0.2, y + 0.03 + 0.02 * ((i + k) % 4), 0.309), (x + 0.02, y + 0.03 + 0.02 * ((i + k) % 4), 0.309))
        if P:
            P.solid(-1.0, 0, 1.0, 0.44, 2.0)

    @part("qo_screen_felt")                                # felt panel between two desks, 1.5 m
    def _(m, P):
        m.box("qo_felt", -0.75, 0.0, -0.025, 0.75, 1.30, 0.025)
        if P:
            m.box("qu_frame", -0.76, 1.30, -0.03, 0.76, 1.32, 0.03), P.solid(-0.75, -0.03, 0.75, 0.03, 1.3)

    @part("qo_island")                                     # the lounge's kitchen island, 2.4 m, stone on oak
    def _(m, P):
        m.box("qo_oak", -1.1, 0, -0.32, 1.1, 0.90, 0.22, "+y"), m.box("qo_stone", -1.2, 0.90, -0.40, 1.2, 0.94, 0.48)
        if P:
            P.solid(-1.2, -0.40, 1.2, 0.48, 0.94)

    @part("qo_kitchen", "wall")                            # cupboards, sink, open shelf over them, 3.0 m
    def _(m, P):
        m.box("qo_oak", -1.5, 0.08, 0, 1.5, 0.88, 0.58, "-z+y"), m.box("qo_stone", -1.5, 0.88, 0, 1.5, 0.92, 0.61, "-z"), m.box("qo_oak", -1.5, 1.50, 0, 1.5, 2.15, 0.33, "-z")
        for k in range(5 if P else 0):
            for z, y0, y1 in ((0.586, 0.12, 0.84), (0.336, 1.53, 2.12)):
                m.quad("qu_front", (-1.47 + 0.6 * k, y0, z), (-0.93 + 0.6 * k, y0, z), (-0.93 + 0.6 * k, y1, z), (-1.47 + 0.6 * k, y1, z))
        if P:
            m.quad("qu_steel_dark", (-0.4, 0.926, 0.50), (0.2, 0.926, 0.50), (0.2, 0.926, 0.14), (-0.4, 0.926, 0.14))
            m.rod("chrome", (-0.1, 0.92, 0.09), (-0.1, 1.20, 0.09), 0.014, 5), m.rod("chrome", (-0.1, 1.20, 0.09), (-0.1, 1.17, 0.26), 0.012, 5, True)
            P.solid(-1.5, 0, 1.5, 0.61, 0.92), P.solid(-1.5, 0, 1.5, 0.33, 2.15, 1.5)

    @part("qo_rack")                                       # steel shelf with computers waiting to be mended
    def _(m, P):
        for x in (-0.58, 0.55):
            for z in (-0.25, 0.22):
                m.box("qu_steel_dark", x, 0, z, x + 0.03, 1.8, z + 0.03, "+y")
        for k in range(4):
            y = 0.15 + 0.52 * k
            m.box("qu_frame", -0.58, y, -0.25, 0.58, y + 0.03, 0.25)
            for i in range(3 if P else 0):
                h = (0.30, 0.09, 0.36)[(i + k) % 3]
                if k < 3 or i == 1:
                    m.box(("qu_black", "qu_steel", "qo_paper")[(i * 2 + k) % 3], -0.52 + 0.37 * i, y + 0.03, -0.18, -0.24 + 0.37 * i, y + 0.03 + h, 0.18, "-y")
        if P:
            P.solid(-0.6, -0.26, 0.6, 0.26, 1.8)

    @part("qo_photocopier")
    def _(m, P):
        m.box("qo_paint", -0.33, 0, -0.33, 0.33, 0.86, 0.33, "+y"), m.box("qu_black", -0.33, 0.86, -0.33, 0.33, 0.98, 0.33)
        m.box("qo_paint", 0.33, 0.60, -0.28, 0.62, 0.64, 0.26)
        if P:
            m.quad("qu_screen", (-0.3, 0.985, 0.30), (-0.08, 0.985, 0.30), (-0.08, 0.985, 0.14), (-0.3, 0.985, 0.14))
            for y in (0.12, 0.34, 0.56):
                m.quad("qu_joint", (-0.3, y, 0.336), (0.3, y, 0.336), (0.3, y + 0.012, 0.336), (-0.3, y + 0.012, 0.336))
            P.solid(-0.33, -0.33, 0.62, 0.33, 0.98)
