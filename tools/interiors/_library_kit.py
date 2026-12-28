"""Materials and furniture of library.py. What each piece looks like and from which picture: refs/survey/library-inside.md.
Nothing here carries a name or a logo; what the cases show is invented pattern."""
import math

from ._cds_kit import face
from ._materials import M

MATERIALS = {
    # floors, walls, ceilings
    "mu_carpet": M((74, 62, 54), "checker", 0.6, 0.13), "mu_quarry": M((128, 100, 80), "checker", 0.21, 0.2, 0.2), "mu_brick_dark": M((92, 66, 56), "brick"), "mu_soffit": M((92, 88, 82)), "mu_green_grey": M((128, 136, 130)), "mu_white_flat": M((236, 234, 228)), "mu_plaster": M((222, 216, 202), "plaster"), "mu_slate": M((112, 124, 128), "plaster"),
    "mu_ochre": M((214, 170, 92), "plaster"), "mu_brick": M((134, 74, 56), "brick"), "mu_stone": M((158, 153, 144), "concrete", 1.0, 0.1), "mu_band": M((186, 186, 178)), "mu_tiles": M((228, 226, 216), "grid"),
    "mu_beam": M((172, 168, 160), "concrete"), "mu_dark": M((46, 44, 42), gloss=0.15), "mu_frame": M((44, 46, 48), gloss=0.2), "mu_yellow": M((206, 164, 78)),
    # wood, cloth, metal
    "mu_oak": M((196, 148, 88), "wood", gloss=0.25), "mu_column": M((190, 98, 46), gloss=0.35), "mu_white": M((234, 233, 228), gloss=0.3), "mu_black": M((32, 33, 35), gloss=0.2), "mu_desk": M((58, 58, 62), gloss=0.15),
    "mu_top": M((206, 196, 176), gloss=0.25), "mu_sage": M((134, 146, 130), "fabric"), "mu_seat": M((190, 106, 48), gloss=0.25), "mu_steel": M((164, 166, 166), "metal", gloss=0.5), "mu_shelf": M((150, 152, 146), gloss=0.15),
    "mu_ink": M((38, 38, 42)), "mu_paper": M((240, 238, 230)), "mu_red": M((176, 40, 36)), "mu_blue": M((44, 74, 128)), "mu_green": M((44, 128, 84)), "mu_glow": M((255, 250, 238), glow=1.0, glow_on="always"),
    "mu_lit": M((236, 226, 204), glow=0.55, glow_on="always"), "mu_go": M((90, 220, 130), glow=0.9, glow_on="always"),
    "mu_books": M((112, 78, 60), "books"), "mu_books_red": M((158, 62, 40), "books"), "mu_books_green": M((62, 92, 72), "books"), "mu_books_blue": M((66, 84, 112), "books"), "mu_books_pale": M((178, 164, 134), "books"),
}
SHELVES = ("mu_books", "mu_books_red", "mu_books_green", "mu_books_pale", "mu_books_blue")
COLOURS = ("#2f5fa0", "#c2452f", "#e0a83a", "#3c7d5a", "#7a4a86", "#e6dfcf", "#28282c", "#cf7a9a")


def shelf(m, near, x0, x1, y, z, h, s, k, back=0.0):
    """One board with its books on the side s of a shelf: z its edge."""
    m.quad("mu_shelf", *((x0, y, z), (x1, y, z), (x1, y + 0.03, z), (x0, y + 0.03, z))[::s])
    q = z - 0.045 * s
    n = max(1, round((x1 - x0) / 0.9))
    w = (x1 - x0) / n
    for i in range(n):
        a = x0 + w * i + 0.02
        b = a + (w - 0.04) * (1.0, 0.84, 1.0, 0.7, 0.93)[(k * 2 + i + (s > 0)) % 5]
        t = y + 0.03 + h * (0.72, 0.8, 0.66)[(k + i) % 3]
        m.quad(SHELVES[(k + i // 2 + (s > 0) * 2) % 5], *((a, y + 0.03, q), (b, y + 0.03, q), (b, t, q), (a, t, q))[::s])
        m.quad("mu_dark", *((a, t, q), (b, t, q), (b, t, back), (a, t, back))[::s])
    m.quad("mu_shelf", *((x0, y + 0.03, z), (x1, y + 0.03, z), (x1, y + 0.03, q), (x0, y + 0.03, q))[::s])


def pattern(m, kind, x0, y0, x1, y1, z, a, b):
    """An invented cloth: bands of simple figures on a ground."""
    m.quad(a, (x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z))
    W, H, z = x1 - x0, y1 - y0, z + 0.006
    if kind == 0:                                          # diamonds
        for i in range(3):
            for j in range(4):
                x, y, r, q = x0 + W * (i + 0.5) / 3, y0 + H * (j + 0.5) / 4, W / 7, H / 9
                m.quad(b, (x - r, y, z), (x, y - q, z), (x + r, y, z), (x, y + q, z))
    elif kind == 1:                                        # stripes of different width
        for k, (p, q) in enumerate(((0.06, 0.12), (0.2, 0.24), (0.32, 0.5), (0.58, 0.62), (0.7, 0.76), (0.84, 0.94))):
            m.quad(b, (x0, y0 + H * p, z), (x1, y0 + H * p, z), (x1, y0 + H * q, z), (x0, y0 + H * q, z))
    elif kind == 2:                                        # zigzag
        for j in range(5):
            for i in range(4):
                xa, xb, y = x0 + W * i / 4, x0 + W * (i + 1) / 4, y0 + H * (j + 0.15) / 5
                p, q = (0, H / 9) if i % 2 else (H / 9, 0)
                m.quad(b, (xa, y + p, z), (xb, y + q, z), (xb, y + q + H / 16, z), (xa, y + p + H / 16, z))
    else:                                                  # discs
        for j in range(3):
            x, y, r = x0 + W / 2, y0 + H * (j + 0.5) / 3, min(W, H / 3) * 0.4
            for t in range(4):
                g = [math.pi * (t * 2 + e) / 4 for e in range(3)]
                m.quad(b, (x, y, z), *[(x + r * math.cos(c), y + r * math.sin(c), z) for c in g])


def parts(K):
    def part(name, far=True, mount="floor", tags=""):
        def deco(f):
            p = K.part(name, mount, tags)
            f(p, p)
            if far:
                f(p.far, None)
        return deco

    @part("mu_bench_curved")                               # one place of the curved sofas: it stands on a circle of 1.3 m round its table
    def _(m, P):
        for mat, y0, y1, z0, z1 in (("mu_dark", 0.0, 0.08, -0.24, 0.20), ("mu_seat", 0.08, 0.45, -0.18, 0.26), ("mu_sage", 0.08, 0.92, -0.34, -0.18)):
            w = lambda z: 0.335 - 0.26 * z
            m.prism(mat, [(-w(z1), z1), (w(z1), z1), (w(z0), z0), (-w(z0), z0)], y0, y1)
        if P:
            for y in (0.56, 0.68, 0.80):                   # the check of its back
                for x in (-0.24, -0.08, 0.08, 0.24):
                    if (round(y * 100) // 12 + round(x * 100) // 16) % 2:
                        m.quad("mu_seat", (x - 0.05, y, -0.174), (x + 0.05, y, -0.174), (x + 0.05, y + 0.07, -0.174), (x - 0.05, y + 0.07, -0.174))
            P.solid(-0.36, -0.34, 0.36, -0.18, 0.92), P.solid(-0.27, -0.18, 0.27, 0.20, 0.45)

    @part("mu_seat_round")                                 # a round low seat with a back that comes half round it
    def _(m, P):
        n = 12 if P else 6
        m.lathe("fabric_tint", 0, 0, [(0.30, 0), (0.36, 0.06), (0.36, 0.38), (0.32, 0.43)] if P else [(0.35, 0), (0.35, 0.43)], n)
        k = 6 if P else 3
        for i in range(k):
            a, b = [math.radians(-100 + 200 * (i + e) / k) for e in (0, 1)]
            at = lambda t, r, y: (r * math.sin(t), y, -r * math.cos(t))
            t = (a + b) / 2
            h = lambda t: 0.56 + 0.24 * max(0, math.cos(t))
            face(m, "fabric_tint2", [at(a, 0.37, 0.3), at(b, 0.37, 0.3), at(b, 0.37, h(b)), at(a, 0.37, h(a))], (math.sin(t), 0, -math.cos(t)))
            face(m, "fabric_tint2", [at(a, 0.28, 0.42), at(b, 0.28, 0.42), at(b, 0.28, h(b)), at(a, 0.28, h(a))], (-math.sin(t), 0, math.cos(t)))
            face(m, "fabric_tint2", [at(a, 0.28, h(a)), at(b, 0.28, h(b)), at(b, 0.37, h(b)), at(a, 0.37, h(a))], (0, 1, 0))
        if P:
            P.tint("fabric_tint"), P.tint("fabric_tint2"), P.solid(-0.33, -0.33, 0.33, 0.33, 0.8)

    @part("mu_chair")                                      # black chair with arms and small holes in its back
    def _(m, P):
        for x in (-1, 1):
            for z in (-0.20, 0.20):
                m.rod("mu_black", (x * 0.25, 0, z * 1.1), (x * 0.24, 0.64 if P else 0.44, z), 0.014, 3)
            if P:
                m.box("mu_black", x * 0.25 - 0.02, 0.64, -0.20, x * 0.25 + 0.02, 0.665, 0.18)
        m.box("mu_black", -0.23, 0.42, -0.21, 0.23, 0.46, 0.22, "" if P else "-y-z")
        with m.at(0, 0.46, -0.21, rx=-10):
            m.box("mu_black", -0.22, 0.08, -0.012, 0.22, 0.42, 0.012, "" if P else "-y")
            if P:
                for i in range(5):
                    for z in (0.0135, -0.0135):
                        m.sheet("mu_shelf", (-0.14 + 0.07 * i - 0.008, 0.30, z), (-0.14 + 0.07 * i + 0.008, 0.30, z), (-0.14 + 0.07 * i + 0.008, 0.315, z), (-0.14 + 0.07 * i - 0.008, 0.315, z))
        if P:
            P.solid(-0.26, -0.24, 0.26, 0.22, 0.88)

    @part("mu_table_round")
    def _(m, P):
        m.cyl("mu_white", 0, 0, 0.705, 0.735, 0.55, n=20 if P else 9)
        m.cyl("mu_black", 0, 0, 0.02, 0.705, 0.04, n=6 if P else 4, caps=False), m.cyl("mu_black", 0, 0, 0, 0.02, 0.32, n=12 if P else 6)
        if P:
            P.solid(-0.28, -0.28, 0.28, 0.28, 0.735)

    def long_table(name, top, leg, L, B, trim=None):
        @part(name)
        def _(m, P):
            m.box(top, -L / 2, 0.705, -B / 2, L / 2, 0.74, B / 2)
            if trim and P:
                for s in (-1, 1):
                    m.box(trim, -L / 2, 0.704, s * B / 2 - 0.02, L / 2, 0.742, s * B / 2 + 0.02)
            for x in (-L / 2 + 0.28, L / 2 - 0.28):
                m.box(leg, x - 0.035, 0.03, -0.035, x + 0.035, 0.705, 0.035, "-y+y"), m.box(leg, x - 0.035, 0, -B / 2 + 0.1, x + 0.035, 0.035, B / 2 - 0.1)
            if P:
                m.box("mu_black", -0.25, 0.74, -0.05, 0.25, 0.748, 0.05)            # sockets
                P.solid(-L / 2, -B / 2 + 0.04, L / 2, B / 2 - 0.04, 0.74)
    long_table("mu_table_long", "mu_white", "mu_steel", 2.7, 1.1), long_table("mu_table_oak", "mu_dark", "mu_black", 2.1, 1.05, "mu_oak"), long_table("mu_table_folding", "mu_white", "mu_steel", 1.6, 0.75)

    @part("mu_table_pc")                                   # six workstations back to back: 3.3 m, a low screen of felt between them
    def _(m, P):
        m.box("mu_top", -1.65, 0.70, -0.78, 1.65, 0.735, 0.78), m.box("mu_sage", -1.62, 0.735, -0.02, 1.62, 1.12, 0.02, "-y")
        for x in (-1.6, 0.0, 1.6):
            m.box("mu_desk", x - 0.02, 0, -0.72, x + 0.02, 0.70, 0.72, "-y+y" if P else "-y+y-z+z")
        if P:
            m.box("mu_desk", -1.6, 0.35, -0.015, 1.6, 0.70, 0.015, "-y+y")
            P.solid(-1.65, -0.74, 1.65, 0.74, 0.735)

    @part("mu_range")                                      # library shelves, both sides, 2.7 m: grey metal, oak boards at the ends
    def _(m, P):
        h, L = 2.2, 1.35
        for s in (-1, 1):
            m.box("mu_oak", s * L - 0.02, 0, -0.29, s * L + 0.02, h + 0.05, 0.29)
        m.box("mu_shelf", -L, 0, -0.26, L, 0.08, 0.26), m.box("mu_shelf", -L, h - 0.03, -0.26, L, h, 0.26)
        if P:
            for s in (-1, 1):
                m.box("mu_paper", s * (L + 0.021) - 0.002, 1.45, -0.09, s * (L + 0.021) + 0.002, 1.57, 0.09)
                for k in range(6):
                    shelf(m, P, -L, L, 0.08 + 0.35 * k, 0.26 * s, 0.32, s, k)
                for i in range(4):
                    x = -L + 0.9 * i
                    m.quad("mu_shelf", *((x - 0.012, 0.08, 0.261 * s), (x + 0.012, 0.08, 0.261 * s), (x + 0.012, h, 0.261 * s), (x - 0.012, h, 0.261 * s))[::s])
            m.sheet("mu_dark", (-L, 0.08, 0.0), (L, 0.08, 0.0), (L, h, 0.0), (-L, h, 0.0))
            P.solid(-L, -0.29, L, 0.29, h)
        else:
            for s in (-1, 1):
                for k in range(3):
                    y = 0.10 + 0.70 * k
                    m.quad(SHELVES[(k + (s > 0) * 2) % 5], *((-L, y, 0.22 * s), (L, y, 0.22 * s), (L, y + 0.66, 0.22 * s), (-L, y + 0.66, 0.22 * s))[::s])

    def low(name, L, back):
        @part(name)                                        # low shelves with an oak board on top; back: books on that side too
        def _(m, P):
            for s in (-1, 1):
                m.box("mu_shelf", s * L - 0.02, 0, -0.24, s * L + 0.02, 1.12, 0.24)
            m.box("mu_oak", -L - 0.03, 1.12, -0.27, L + 0.03, 1.16, 0.27), m.box("mu_shelf", -L, 0, -0.22, L, 0.08, 0.22)
            for s in (1, -1) if back else (1,):
                if P:
                    for k in range(3):
                        shelf(m, P, -L, L, 0.08 + 0.35 * k, 0.24 * s, 0.31, s, k + 1)
                else:
                    m.quad("mu_books_pale", *((-L, 0.1, 0.2 * s), (L, 0.1, 0.2 * s), (L, 1.1, 0.2 * s), (-L, 1.1, 0.2 * s))[::s])
            if P:
                m.sheet("mu_dark", (-L, 0.08, 0.0), (L, 0.08, 0.0), (L, 1.12, 0.0), (-L, 1.12, 0.0))
                P.solid(-L, -0.26, L, 0.26, 1.16)
    low("mu_shelf_low", 0.9, True), low("mu_shelf_long", 1.35, False)

    @part("mu_book_stand")                                 # a book that stands open to be looked at, on a shelf's top
    def _(m, P):
        with m.at(0, 0, 0, rx=-14):
            m.box("paint_tint", -0.085, 0, -0.012, 0.085, 0.25, 0.012)
            if P:
                m.quad("mu_paper", (-0.06, 0.15, 0.0135), (0.06, 0.15, 0.0135), (0.06, 0.18, 0.0135), (-0.06, 0.18, 0.0135)), m.quad("mu_paper", (-0.05, 0.05, 0.0135), (0.05, 0.05, 0.0135), (0.05, 0.10, 0.0135), (-0.05, 0.10, 0.0135))
        if P:
            P.tint("paint_tint")

    for n in range(4):                                     # show case of oak, lit from inside: 1.5 m, two cloths behind glass
        @part(f"mu_vitrine_{n}")
        def _(m, P, n=n):
            m.box("mu_oak", -0.75, 0, -0.30, 0.75, 0.52, 0.26), m.box("mu_oak", -0.75, 1.96, -0.30, 0.75, 2.16, 0.26), m.box("mu_oak", -0.75, 0.52, -0.30, 0.75, 1.96, -0.24, "-y+y")
            for x in (-0.75, 0.70):
                m.box("mu_oak", x, 0.52, -0.24, x + 0.05, 1.96, 0.26, "-y+y")
            m.quad("mu_lit", (-0.70, 0.52, -0.235), (0.70, 0.52, -0.235), (0.70, 1.96, -0.235), (-0.70, 1.96, -0.235)), m.quad("mu_lit", (-0.70, 0.525, 0.24), (0.70, 0.525, 0.24), (0.70, 0.525, -0.24), (-0.70, 0.525, -0.24))
            c = COLOURS
            for i, x in enumerate((-0.62, 0.06)):
                a, b = c[(n * 2 + i * 3) % 8], c[(n * 2 + i * 3 + 5) % 8]
                if P:
                    pattern(m, (n + i) % 4, x, 0.66, x + 0.56, 1.72, -0.22, a, b)
                    m.quad(c[(n + i) % 4], (x, 1.76, -0.22), (x + 0.56, 1.76, -0.22), (x + 0.56, 1.92, -0.22), (x, 1.92, -0.22)), m.quad("mu_paper", (x + 0.05, 1.82, -0.214), (x + 0.46, 1.82, -0.214), (x + 0.46, 1.86, -0.214), (x + 0.05, 1.86, -0.214))
                    m.box("mu_paper", x + 0.12, 0.53, 0.02, x + 0.40, 0.545, 0.2, "-y")
                else:
                    m.quad(a, (x, 0.66, -0.22), (x + 0.56, 0.66, -0.22), (x + 0.56, 1.72, -0.22), (x, 1.72, -0.22))
            if P:
                m.quad("glass", (-0.70, 0.52, 0.245), (0.70, 0.52, 0.245), (0.70, 1.96, 0.245), (-0.70, 1.96, 0.245)), m.box("mu_dark", -0.008, 0.52, 0.24, 0.008, 1.96, 0.255, "-y+y")
                P.solid(-0.75, -0.30, 0.75, 0.27, 2.16), P.light(0, 1.7, 0.45, 0.35)

    @part("mu_display_case")                                  # a flat show case on legs, 1.5 m, papers under glass
    def _(m, P):
        for x in (-0.70, 0.66):
            for z in (-0.30, 0.26):
                m.box("mu_oak", x, 0, z, x + 0.04, 0.78, z + 0.04)
        m.box("mu_oak", -0.75, 0.78, -0.35, 0.75, 0.90, 0.35), m.quad("mu_lit", (-0.70, 0.904, 0.30), (0.70, 0.904, 0.30), (0.70, 0.904, -0.30), (-0.70, 0.904, -0.30))
        if P:
            for k, (x, z, w, d, c) in enumerate(((-0.55, -0.1, 0.22, 0.3, "mu_paper"), (-0.25, 0.0, 0.3, 0.22, "#c9b48a"), (0.15, -0.05, 0.2, 0.28, "mu_paper"), (0.5, 0.02, 0.24, 0.17, "#8a6a52"))):
                m.box(c, x - w / 2, 0.905, z - d / 2, x + w / 2, 0.915, z + d / 2, "-y")
            m.box("glass", -0.74, 0.90, -0.34, 0.74, 1.10, 0.34, "-y")
            P.solid(-0.75, -0.35, 0.75, 0.35, 1.1)

    @part("mu_gate")                                       # pillar of a gate, 1.2 m deep, with a green arrow; its lane is to the right
    def _(m, P):
        m.box("mu_steel", -0.09, 0, -0.60, 0.09, 0.96, 0.60), m.box("mu_black", -0.10, 0.96, -0.61, 0.10, 1.0, 0.61)
        if P:
            m.quad("mu_go", (-0.05, 0.80, 0.606), (0.05, 0.80, 0.606), (0.05, 0.90, 0.606), (-0.05, 0.90, 0.606)), m.quad("mu_red", (0.05, 0.80, -0.606), (-0.05, 0.80, -0.606), (-0.05, 0.90, -0.606), (0.05, 0.90, -0.606))
            m.box("mu_dark", -0.06, 1.0, 0.30, 0.06, 1.03, 0.52)
            for s in (-1, 1):                              # its glass wings stand open, along the lane
                m.sheet("glass", (s * 0.095, 0.30, -0.35), (s * 0.095, 0.30, 0.35), (s * 0.095, 0.92, 0.35), (s * 0.095, 0.92, -0.35))
            P.solid(-0.10, -0.61, 0.10, 0.61, 1.0)

    @part("mu_copier")                                     # large white copier with a small screen that stands off it
    def _(m, P):
        m.box("mu_white", -0.38, 0.03, -0.35, 0.38, 0.78, 0.33), m.box("mu_desk", -0.38, 0.78, -0.35, 0.38, 0.84, 0.33), m.box("mu_white", -0.38, 0.84, -0.35, 0.30, 1.02, 0.30)
        if P:
            for y in (0.12, 0.33, 0.54):
                m.box("mu_shelf", -0.34, y, 0.33, 0.34, y + 0.17, 0.342, "-z")
            m.box("mu_white", -0.30, 1.02, -0.30, 0.10, 1.12, 0.20), m.box("mu_black", -0.28, 1.12, -0.28, 0.08, 1.125, 0.16)
            with m.at(0.22, 0.90, 0.36, rx=-35):
                m.box("mu_black", -0.14, 0, -0.012, 0.14, 0.19, 0.012), m.quad("screen", (-0.12, 0.02, 0.0135), (0.12, 0.02, 0.0135), (0.12, 0.17, 0.0135), (-0.12, 0.17, 0.0135))
            P.solid(-0.40, -0.36, 0.40, 0.36, 1.1)

    @part("mu_lamp", mount="ceiling")                      # square lamp of the tile ceilings
    def _(m, P):
        m.quad("mu_glow", (-0.57, -0.006, -0.57), (0.57, -0.006, -0.57), (0.57, -0.006, 0.57), (-0.57, -0.006, 0.57))
        if P:
            for x0, z0, x1, z1 in ((-0.6, -0.6, 0.6, -0.57), (-0.6, 0.57, 0.6, 0.6), (-0.6, -0.57, -0.57, 0.57), (0.57, -0.57, 0.6, 0.57)):
                m.quad("mu_white", (x0, -0.01, z0), (x1, -0.01, z0), (x1, -0.01, z1), (x0, -0.01, z1))
            P.light(0, -0.25, 0, 1.2)

    @part("mu_lamp_round", mount="ceiling")                # round flat lamp
    def _(m, P):
        n = 14 if P else 7
        at = lambda k: (0.17 * math.cos(2 * math.pi * k / n), -0.02, 0.17 * math.sin(2 * math.pi * k / n))
        for k in range(n):
            face(m, "mu_glow", [(0, -0.02, 0), at(k), at(k + 1)], (0, -1, 0))

    def column(name, H):                                   # the hall's round column with a wrapped band of black and white pattern
        @part(name)
        def _(m, P):
            n, r = (16, 0.34) if P else (8, 0.34)
            for y0, y1, mat, q in ((0, 0.95, "mu_column", r), (0.95, 3.45, "mu_ink", r + 0.012), (3.45, H, "mu_column", r)):
                m.cyl(mat, 0, 0, y0, y1, q, n=n, caps=False)
            q = r + 0.018
            at = lambda k, y: (q * math.sin(2 * math.pi * k / 16), y, q * math.cos(2 * math.pi * k / 16))
            if P:
                for k in range(16):
                    for y0, y1, kind in ((1.0, 1.06, 0), (1.12, 1.5, 1), (1.56, 1.62, 0), (1.68, 2.02, 2), (2.08, 2.14, 0), (2.2, 2.62, 1), (2.68, 2.74, 0), (2.8, 3.12, 2), (3.18, 3.24, 0), (3.3, 3.38, 0)):
                        h = y1 - y0
                        if kind == 0:
                            m.quad("mu_paper", at(k, y0), at(k + 1, y0), at(k + 1, y1), at(k, y1))
                        elif kind == 1:                         # zigzag
                            a, b = (0, h * 0.6) if k % 2 else (h * 0.6, 0)
                            m.quad("mu_paper", at(k, y0 + a), at(k + 1, y0 + b), at(k + 1, y0 + b + h * 0.36), at(k, y0 + a + h * 0.36))
                        elif k % 2:                             # small squares
                            m.quad("mu_paper", at(k + 0.15, y0 + h * 0.15), at(k + 0.85, y0 + h * 0.15), at(k + 0.85, y1 - h * 0.15), at(k + 0.15, y1 - h * 0.15))
                P.solid(-0.33, -0.33, 0.33, 0.33, H)
    column("mu_column", 8.24), column("mu_column_low", 4.54)

    @part("mu_counter")                                    # 2 m of the services desk: dark front, pale top; staff stand at its back
    def _(m, P):
        m.box("mu_desk", -1.0, 0, -0.30, 1.0, 1.02, 0.28, "+y"), m.box("mu_top", -1.0, 1.02, -0.38, 1.0, 1.06, 0.36)
        if P:
            m.quad("mu_dark", (-1.0, 0, 0.286), (1.0, 0, 0.286), (1.0, 0.09, 0.286), (-1.0, 0.09, 0.286))
            for x in (-0.5, 0.0, 0.5):
                m.quad("mu_dark", (x - 0.006, 0.09, 0.286), (x + 0.006, 0.09, 0.286), (x + 0.006, 1.02, 0.286), (x - 0.006, 1.02, 0.286))
            P.solid(-1.0, -0.36, 1.0, 0.34, 1.06)

    @part("mu_pickup")                                     # black shelves, 1.2 m, with the clear boxes of what was ordered
    def _(m, P):
        m.box("mu_black", -0.6, 0, 0, 0.6, 2.1, 0.03), m.box("mu_black", -0.6, 2.07, 0.03, 0.6, 2.1, 0.36, "-z")
        for x in (-0.6, -0.015, 0.57):
            m.box("mu_black", x, 0, 0.03, x + 0.03, 2.07, 0.36, "-y+y-z")
        for k in range(5):
            y = 0.10 + 0.40 * k
            m.box("mu_black", -0.57, y - 0.025, 0.03, 0.57, y, 0.35, "-z-x+x")
            if not P:
                continue
            for i in range(9):
                if (i * 7 + k * 5) % 4 == 0:
                    continue
                x = -0.55 + 0.12 * i + (0.03 if i > 4 else 0)
                m.box("#aebfc6", x, y, 0.08, x + 0.075, y + 0.27, 0.32, "-y-z")
                m.quad("mu_paper", (x + 0.01, y + 0.06, 0.327), (x + 0.065, y + 0.06, 0.327), (x + 0.065, y + 0.24, 0.327), (x + 0.01, y + 0.24, 0.327))
        if P:
            P.solid(-0.6, 0, 0.6, 0.36, 2.1)
