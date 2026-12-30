"""Furniture of the ninth floor of the old hotel (_hotel_ninth.py), as its photographs show it: the red chairs of net, round black
stools, the white ledges before the windows, the big soft blocks in orange. Every name starts with ninth_. Sizes ESTIMATE from
ordinary furniture of the kind."""
import math

from ._materials import M

MATERIALS = {
    "ninth_oak": M((206, 160, 102), "boards", 0.125, 0.10, 0.25),          # the wide golden boards along the river
    "ninth_carpet": M((98, 95, 92), "carpet"), "ninth_carpet_warm": M((112, 92, 72), "carpet"), "ninth_carpet_dark": M((76, 75, 76), "carpet"),
    "ninth_carpet_link": M((118, 118, 119), "carpet"),
    "ninth_slate": M((104, 107, 111), "tile_brick", 0.3, 0.05, 0.1),       # grey tiles on the ends of the lift shafts
    "ninth_slat": M((186, 136, 82), "wood", gloss=0.1), "ninth_plank": M((200, 154, 100), "wood", gloss=0.1), "ninth_deck": M((58, 50, 46)),
    "ninth_sky": M((250, 252, 255), glow=1.0, glow_on="day"),
    "ninth_black": M((36, 36, 39), gloss=0.2), "ninth_white": M((240, 240, 237), gloss=0.2), "ninth_leg": M((196, 199, 202), "metal", gloss=0.4),
    "ninth_pale": M((222, 200, 168), "wood", gloss=0.12), "ninth_foam": M((66, 72, 82), "fabric"),
}


def rounded(w, d, r, n=3):
    """A rectangle with round corners as a ring of (x, z)."""
    out = []
    for cx, cz, a in ((w / 2 - r, d / 2 - r, 0), (-w / 2 + r, d / 2 - r, 90), (-w / 2 + r, -d / 2 + r, 180), (w / 2 - r, -d / 2 + r, 270)):
        out += [(cx + r * math.cos(math.radians(a + 90 * k / n)), cz + r * math.sin(math.radians(a + 90 * k / n))) for k in range(n + 1)]
    return out


def parts(K):
    def part(name, mount="floor", tags=""):
        def deco(f):
            p = K.part(name, mount, tags)
            f(p, p), f(p.far, None)
        return deco

    @part("ninth_chair_net")                               # red net in a black frame, five feet on castors
    def _(m, P):
        m.cyl("ninth_black", 0, 0, 0.08, 0.42, 0.028, n=5 if P else 3, caps=False)
        for k in range(5 if P else 0):
            a = math.radians(90 + 72 * k)
            c, s = math.cos(a), math.sin(a)
            m.rod("ninth_black", (0, 0.11, 0), (0.30 * c, 0.065, 0.30 * s), 0.018, 3)
            m.box("ninth_black", 0.30 * c - 0.02, 0, 0.30 * s - 0.02, 0.30 * c + 0.02, 0.055, 0.30 * s + 0.02, "-y")
        m.box("ninth_black", -0.22, 0.41, -0.20, 0.22, 0.435, 0.22, "+y" if P else "-y+y")
        m.box("fabric_tint2", -0.24, 0.435, -0.22, 0.24, 0.485, 0.25, "" if P else "-y")
        with m.at(0, 0.50, -0.23, rx=-9):
            m.sheet("fabric_tint", (-0.205, 0.06, 0), (0.205, 0.06, 0), (0.215, 0.50, 0), (-0.215, 0.50, 0))
            if P:
                for s in (-1, 1):
                    m.box("ninth_black", s * 0.225 - 0.015, 0.02, -0.02, s * 0.225 + 0.015, 0.53, 0.012)
                m.box("ninth_black", -0.21, 0.50, -0.02, 0.21, 0.53, 0.012), m.box("ninth_black", -0.21, 0.02, -0.02, 0.21, 0.065, 0.012)
        if P:
            m.rod("ninth_black", (0, 0.40, -0.10), (0, 0.56, -0.25), 0.018, 3)
            for s in (-1, 1):
                m.rod("ninth_black", (s * 0.25, 0.44, -0.04), (s * 0.29, 0.66, -0.06), 0.012, 3)
                m.box("ninth_black", s * 0.29 - 0.025, 0.66, -0.16, s * 0.29 + 0.025, 0.685, 0.10)
            P.tint("fabric_tint"), P.tint("fabric_tint2"), P.solid(-0.26, -0.27, 0.26, 0.25, 1.0)

    @part("ninth_stool")                                   # a round black seat on four legs with a ring for the feet
    def _(m, P):
        m.lathe("ninth_black", 0, 0, [(0.16, 0.715), (0.185, 0.735), (0.17, 0.755)] if P else [(0.18, 0.72), (0.18, 0.755)], 12 if P else 6)
        for k in range(4):
            a = math.radians(45 + 90 * k)
            m.rod("ninth_black", (0.21 * math.cos(a), 0, 0.21 * math.sin(a)), (0.12 * math.cos(a), 0.72, 0.12 * math.sin(a)), 0.013, 4 if P else 3)
        if P:
            q = [(0.182 * math.cos(math.radians(45 * k)), 0.27, 0.182 * math.sin(math.radians(45 * k))) for k in range(8)]
            for a, b in zip(q, q[1:] + q[:1]):
                m.rod("ninth_black", a, b, 0.009, 3)
            P.solid(-0.19, -0.19, 0.19, 0.19, 0.755)

    def ledge(name, h, w=1.74, d=0.5):
        @part(name, "wall")                                # a white board along the window, its ends down to the floor
        def _(m, P):
            m.box("ninth_white", -w / 2, h - 0.05, 0, w / 2, h, d, "-z")
            for s in (-1, 1):
                m.box("ninth_white", min(s * w / 2, s * (w / 2 - 0.045)), 0, 0, max(s * w / 2, s * (w / 2 - 0.045)), h - 0.05, d, "-y+y-z")
            if P:
                for x in (-0.3, 0.3):                      # brackets
                    m.box("ninth_leg", x - 0.015, h - 0.32, 0, x + 0.015, h - 0.05, 0.03, "-z+y"), m.box("ninth_leg", x - 0.015, h - 0.075, 0.03, x + 0.015, h - 0.05, 0.36, "+y-z")
                P.solid(-w / 2, 0, w / 2, d, h, h - 0.06), P.solid(-w / 2, 0, -w / 2 + 0.05, d, h), P.solid(w / 2 - 0.05, 0, w / 2, d, h)
    ledge("ninth_ledge_high", 1.05), ledge("ninth_ledge_low", 0.74)

    def pod(name, w, d, h, r):
        @part(name, tags="seat")                           # a soft block with round corners on short wooden feet
        def _(m, P):
            a, b = rounded(w, d, r, 3 if P else 1), rounded(w - 0.09, d - 0.09, r - 0.03, 3 if P else 1)
            m.prism("fabric_tint", a, 0.09, h - 0.05, caps=False)
            for i in range(len(a)):
                p, q, s, t = a[i - 1], a[i], b[i], b[i - 1]
                m.quad("fabric_tint", (q[0], h - 0.05, q[1]), (p[0], h - 0.05, p[1]), (t[0], h, t[1]), (s[0], h, s[1]))
            m.poly("fabric_tint", [(x, h, z) for x, z in b[::-1]])
            if P:
                for x in (-1, 1):
                    for z in (-1, 1):
                        m.cyl("ninth_pale", x * (w / 2 - 0.2), z * (d / 2 - 0.17), 0, 0.09, 0.022, n=5, caps=False)
                P.tint("fabric_tint"), P.solid(-w / 2 + 0.03, -d / 2 + 0.03, w / 2 - 0.03, d / 2 - 0.03, h)
    pod("ninth_sofa_long", 1.9, 0.88, 0.43, 0.2), pod("ninth_sofa_block", 0.98, 0.88, 0.64, 0.2)

    @part("ninth_table_high")                              # pale oak, boards for legs, on castors: one sits high at it
    def _(m, P):
        w, d, h = 2.2, 0.86, 0.92
        m.box("ninth_pale", -w / 2, h - 0.06, -d / 2, w / 2, h, d / 2)
        for s in (-1, 1):
            m.box("ninth_pale", min(s * w / 2, s * (w / 2 - 0.06)), 0.06, -d / 2, max(s * w / 2, s * (w / 2 - 0.06)), h - 0.06, d / 2, "+y")
            if P:
                for z in (-1, 1):
                    m.box("ninth_black", s * (w / 2 - 0.03) - 0.02, 0, z * (d / 2 - 0.1) - 0.02, s * (w / 2 - 0.03) + 0.02, 0.06, z * (d / 2 - 0.1) + 0.02, "+y")
        if P:
            m.box("ninth_leg", -w / 2 + 0.06, 0.24, -0.02, w / 2 - 0.06, 0.28, 0.02)
            P.solid(-w / 2, -d / 2, w / 2, d / 2, h, h - 0.07), P.solid(-w / 2, -d / 2, -w / 2 + 0.06, d / 2, h), P.solid(w / 2 - 0.06, -d / 2, w / 2, d / 2, h)

    def flip(name, w):
        @part(name)                                        # a white board on two steel feet with castors
        def _(m, P):
            d, h = 0.74, 0.735
            m.box("ninth_white", -w / 2, h - 0.03, -d / 2, w / 2, h, d / 2)
            for s in (-1, 1):
                x = s * (w / 2 - 0.22)
                m.box("ninth_leg", x - 0.035, 0.09, -0.03, x + 0.035, h - 0.03, 0.03, "+y")
                m.box("ninth_leg", x - 0.03, 0.055, -0.30, x + 0.03, 0.10, 0.30, "" if P else "-y")
                if P:
                    m.box("ninth_leg", x - 0.03, h - 0.07, -0.28, x + 0.03, h - 0.03, 0.28, "+y")
                    for z in (-1, 1):
                        m.box("ninth_black", x - 0.02, 0, z * 0.27 - 0.025, x + 0.02, 0.055, z * 0.27 + 0.025, "+y")
            if P:
                P.solid(-w / 2, -d / 2, w / 2, d / 2, h)
    flip("ninth_table_flip", 1.8), flip("ninth_table_flip_short", 1.24)

    @part("ninth_table_round")                             # a pale round table on four slanted legs
    def _(m, P):
        m.cyl("ninth_pale", 0, 0, 0.71, 0.74, 0.55, n=18 if P else 8)
        for k in range(4):
            a = math.radians(45 + 90 * k)
            m.rod("ninth_white", (0.40 * math.cos(a), 0, 0.40 * math.sin(a)), (0.24 * math.cos(a), 0.71, 0.24 * math.sin(a)), 0.024, 4 if P else 3)
        if P:
            P.solid(-0.42, -0.42, 0.42, 0.42, 0.74)
