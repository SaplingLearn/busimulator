"""Parts only the buildings of generic.py need: boats and what belongs to them, a nursery room, a chapel's
fittings, bicycles, a barber's chair. Drawn as the kit's own families are (tools/interiors/kit/_draw.py);
generic.py hands them to the engine. ESTIMATE throughout: ordinary things at their usual sizes, no maker's
marks, no letters, no emblems.
"""
import math

from .kit import _draw as kit

FRAME = (92, 96, 102)                  # painted steel of racks


def out(P, c, pts, ref, two=False):
    """A flat face turned so that it looks away from a point inside."""
    n = kit.normal(pts)
    m = [sum(p[i] for p in pts) / len(pts) for i in range(3)]
    P.poly(c, pts if sum(n[i] * (m[i] - ref[i]) for i in range(3)) > 0 else pts[::-1], two)


# ---- boats ---------------------------------------------------------------------------------------------

@kit.part("generic_hull_8", "generic", tint=("shell",), L=17.4, w=0.60, h=0.34)
@kit.part("generic_hull_4", "generic", tint=("shell",), L=12.4, w=0.52, h=0.30)
@kit.part("generic_hull_2", "generic", tint=("shell",), L=9.8, w=0.42, h=0.27)
@kit.part("generic_hull_1", "generic", tint=("shell",), L=8.1, w=0.31, h=0.22)
def hull(P, shell="offwhite", band=(163, 38, 42), L=17.4, w=0.6, h=0.34):
    """A rowing shell lying keel up, along x: its foot is the edge of its deck."""
    n = 14 if P.near else 6
    seg = 6 if P.near else 3
    k = lambda x: max(0.0, 1 - (2 * abs(x) / L) ** 2.2)
    xs = [L / 2 * math.sin(math.pi / 2 * (2 * i / n - 1)) for i in range(n + 1)]
    ring = lambda x: [(x, h * (0.25 + 0.75 * k(x) ** 0.5) * math.sin(math.pi * j / seg), (0.012 + (w / 2 - 0.012) * k(x) ** 0.8) * math.cos(math.pi * j / seg)) for j in range(seg + 1)]
    for i in range(n):
        a, b = ring(xs[i]), ring(xs[i + 1])
        c = band if i in ((1, n - 2) if P.near else (0, n - 1)) else shell
        for j in range(seg):
            out(P, c, [a[j], b[j], b[j + 1], a[j + 1]], ((xs[i] + xs[i + 1]) / 2, 0, 0))
        out(P, "charcoal", [a[0], b[0], b[-1], a[-1]], (0, 1, 0))
    if P.near:
        P.box("black", L / 2 - 0.02, L / 2 + 0.03, 0.03, 0.09, -0.02, 0.02)                    # the bow ball
        P.box("black", -L * 0.36, -L * 0.34, h * 0.8, h * 0.8 + 0.12, -0.004, 0.004)            # the fin
    P.solid(-L / 2, L / 2, 0, h, -w / 2, w / 2)


@kit.part("generic_rack_boats", "generic", "wall")
def rack_boats(P, arms=(0.55, 1.25, 1.95, 2.65), out_=0.78):
    """A post on the wall with padded arms, for shells stored one above another."""
    top = arms[-1] + 0.35
    P.box(FRAME, -0.04, 0.04, 0, top, 0, 0.08, skip="k")
    P.box(FRAME, -0.09, 0.09, 0, 0.015, 0, 0.16, skip="k")
    for y in arms:
        P.box(FRAME, -0.03, 0.03, y - 0.06, y - 0.012, 0.08, out_)
        P.box("blue", -0.035, 0.035, y - 0.012, y, 0.1, out_ - 0.01)                           # carpet on the arm
        P.box(FRAME, -0.03, 0.03, y - 0.06, y + 0.07, out_ - 0.02, out_ + 0.005)
        if P.near:
            P.tube(FRAME, [(0, y - 0.32, 0.08), (0, y - 0.05, out_ * 0.55)], 0.016, 4, caps=False)
    P.solid(-0.05, 0.05, 0, 1.9, 0, 0.1)


@kit.part("generic_sling", "generic")
def sling(P, cloth="blue", w=0.9, h=0.86):
    """A folding trestle with two straps to lay a hull in."""
    for s in (-1, 1):
        for t in (-1, 1):
            P.tube("aluminium", [(s * w / 2, 0, t * 0.28), (s * w / 2 * 0.9, h, -t * 0.24)], 0.016, 5)
        P.tube("aluminium", [(s * w / 2 * 0.95, h * 0.5, -0.05), (s * w / 2 * 0.95, h * 0.5, 0.05)], 0.02, 5)
    for t in (-1, 1):
        P.tube("aluminium", [(-w * 0.45, h, t * 0.24), (w * 0.45, h, t * 0.24)], 0.016, 5)
    q = [(-w * 0.42, h), (-w * 0.22, h - 0.13), (0, h - 0.18), (w * 0.22, h - 0.13), (w * 0.42, h)]
    for a, b in zip(q, q[1:]):
        P.poly(cloth, [(a[0], a[1], 0.22), (b[0], b[1], 0.22), (b[0], b[1], -0.22), (a[0], a[1], -0.22)], two=True)
    P.solid(-w / 2, w / 2, 0, h, -0.3, 0.3)


@kit.part("generic_oars", "generic", "wall", tint=("blade",))
def oars(P, blade=(163, 38, 42), n=10, w=1.6, h=3.3, scull=False):
    """Oars standing in a floor rail and a wall rail, blades up. The blades have one plain colour."""
    P.box("oak", -w / 2, w / 2, 0, 0.12, 0.02, 0.24, skip="k")
    P.box("oak", -w / 2, w / 2, h * 0.55, h * 0.55 + 0.07, 0, 0.16, skip="k")
    for i in range(n):
        x = -w / 2 + w * (i + 0.5) / n
        c = blade if i % 2 == 0 else "white"
        P.tube("cream" if i % 3 else "charcoal", [(x, 0.10, 0.13), (x, h - 0.5, 0.12)], 0.021, 5 if P.near else 3, caps=False)
        if P.near:
            P.box("black", x - 0.032, x + 0.032, 1.02, 1.14, 0.09, 0.16)
            P.tube("teal", [(x, 0.13, 0.13), (x, 0.42, 0.13)], 0.024, 5, caps=False)
        P.box(c, x - 0.066, x + 0.066, h - 0.5, h, 0.11, 0.125)
    P.solid(-w / 2, w / 2, 0, h, 0, 0.26)


@kit.part("generic_vests", "generic", "wall")
def vests(P, w=2.0, n=12, y=1.62):
    """Life-jackets in a row on a rail."""
    P.tube("steel", [(-w / 2, y, 0.3), (w / 2, y, 0.3)], 0.016, 6)
    for s in (-1, 1):
        P.tube("steel", [(s * (w / 2 - 0.08), y, 0), (s * (w / 2 - 0.08), y, 0.3)], 0.014, 5, caps=False)
    for i in range(n):
        x = -w / 2 + 0.1 + (w - 0.2) * (i + 0.5) / n
        c = (("sign_red", "sign_yellow", "sign_blue")[i % 3]) + "/fabric"
        a, h = (0.052, 0.52 + 0.04 * (i * 5 % 3))
        if P.near:
            P.bev(c, x - a, x + a, y - 0.06 - h, y - 0.06, 0.06, 0.50, 0.03, "tvb")
            P.box("black", x - a - 0.004, x + a + 0.004, y - h * 0.62, y - h * 0.62 + 0.035, 0.055, 0.505)
            P.tube("steel", [(x, y + 0.03, 0.3), (x, y - 0.07, 0.3)], 0.005, 4, caps=False)
        else:
            P.box(c, x - a, x + a, y - 0.06 - h, y - 0.06, 0.06, 0.50)
    P.solid(-w / 2, w / 2, y - 0.7, y, 0, 0.52)


@kit.part("generic_paddles", "generic", "wall")
def paddles(P, w=1.2, n=9):
    """Paddles standing in a rack."""
    P.box("pine", -w / 2, w / 2, 0.02, 0.10, 0.02, 0.24, skip="k")
    P.box("pine", -w / 2, w / 2, 1.05, 1.11, 0.0, 0.14, skip="k")
    for i in range(n):
        x = -w / 2 + w * (i + 0.5) / n
        c = ("sign_yellow", "sign_red", "white")[i % 3]
        top = 1.75 + 0.05 * (i * 7 % 3)
        P.tube("aluminium", [(x, 0.10, 0.14), (x, top - 0.42, 0.11)], 0.016, 5 if P.near else 3, caps=False)
        P.shape(c, [(x - 0.03, top - 0.45), (x + 0.03, top - 0.45), (x + 0.062, top - 0.3), (x + 0.055, top - 0.03), (x, top), (x - 0.055, top - 0.03), (x - 0.062, top - 0.3)], lambda a, b: (a, b, 0.12), two=True)
    P.solid(-w / 2, w / 2, 0, 1.8, 0, 0.26)


@kit.part("generic_dinghy", "generic", tint=("shell",))
def dinghy(P, shell="white", L=4.0, W=1.45, y=0.52, h=0.46):
    """A small open sailing boat on two trestles, bow to the right."""
    for x in (-L * 0.26, L * 0.22):
        for s in (-1, 1):
            P.leg("pine", (x - 0.12, 0, s * 0.5), (x, y - 0.03, s * 0.42), 0.022)
            P.leg("pine", (x + 0.12, 0, s * 0.5), (x, y - 0.03, s * 0.42), 0.022)
        P.box("pine", x - 0.045, x + 0.045, y - 0.05, y + 0.03, -0.62, 0.62)
    n = 8 if P.near else 5
    half = lambda t: W / 2 * (0.80 + 0.20 * math.sin(math.pi * min(1.0, t * 1.15))) * (1 - max(0.0, (t - 0.45) / 0.55) ** 2.2)
    rows = []
    for i in range(n + 1):
        t = i / n
        x, b = -L / 2 + L * t, max(0.012, half(t))
        lift = 0.10 * max(0.0, (t - 0.5) * 2) ** 2
        rows.append([(x, y + lift, 0.0), (x, y + 0.05 + lift, b * 0.62), (x, y + 0.2 + lift, b * 0.93), (x, y + h + lift, b)])
    mir = lambda p: (p[0], p[1], -p[2])
    c0 = (0, y + h, 0)
    for a, b in zip(rows, rows[1:]):
        for j in range(3):
            q = [a[j], b[j], b[j + 1], a[j + 1]]
            for f in (q, [mir(p) for p in q]):
                out(P, shell, f, c0)
                inner = [(p[0], p[1] + 0.02, p[2] * 0.97) for p in f]
                n_ = kit.normal(inner)
                m_ = [sum(p[i] for p in inner) / 4 for i in range(3)]
                P.poly("oak_light", inner if sum(n_[i] * (c0[i] - m_[i]) for i in range(3)) > 0 else inner[::-1])
        for s in (1, -1):                                         # the gunwale
            p, q = a[3], b[3]
            P.tube("oak", [(p[0], p[1], s * p[2]), (q[0], q[1], s * q[2])], (0.05, 0.04), caps=False)
    s = rows[0]
    out(P, shell, [s[3], mir(s[3]), mir(s[2]), s[2]], (0, y, 0))
    out(P, shell, [s[2], mir(s[2]), mir(s[1]), s[1]], (0, y, 0))
    P.box("oak", -L * 0.12, -L * 0.03, y + h - 0.14, y + h - 0.11, -W * 0.44, W * 0.44)          # thwarts and the trunk between them
    P.box("oak", L * 0.16, L * 0.23, y + h - 0.12, y + h - 0.09, -W * 0.40, W * 0.40)
    P.box("oak", -L * 0.03, L * 0.16, y + 0.05, y + h - 0.12, -0.05, 0.05)
    P.solid(-L / 2, L / 2, 0, y + h, -W / 2, W / 2)


@kit.part("generic_sails", "generic", "wall")
def sails(P, w=2.6, n=9):
    """Rolled sails in their bags on three shelves of pipe."""
    for x in (-w / 2 + 0.03, 0, w / 2 - 0.03):
        P.tube(FRAME, [(x, 0, 0.62), (x, 2.05, 0.62)], 0.022, 5)
        P.tube(FRAME, [(x, 0, 0.05), (x, 2.05, 0.05)], 0.022, 5)
    cs = ("white", "linen/fabric", "navy", "white", "sign_red/fabric", "offwhite")
    k = 0
    for y in (0.32, 0.92, 1.52):
        for z in (0.05, 0.62):
            P.tube(FRAME, [(-w / 2, y, z), (w / 2, y, z)], 0.018, 5, caps=False)
        for z in (0.19, 0.38, 0.55)[:n // 3]:
            c = cs[(k * 5) % 6]
            r = 0.075 + 0.012 * (k % 3)
            a = -w / 2 + 0.05 + 0.13 * (k % 2)
            P.cyl(c, a, y + 0.02 + r, z, r, w - 0.35 + 0.08 * (k % 3), 8 if P.near else 5, axis="x", caps="01")
            if P.near:
                for q in (0.25, 0.75):
                    P.cyl("charcoal", a + (w - 0.35) * q, y + 0.02 + r, z, r + 0.004, 0.03, 8, axis="x", caps="")
            k += 1
    P.solid(-w / 2, w / 2, 0, 2.05, 0, 0.66)


@kit.part("generic_masts", "generic", "ceiling", L=5.4)
def masts(P, L=5.4, n=5, drop=0.32):
    """Masts and booms lying in slings under the beams, along x."""
    for x in (-L * 0.32, L * 0.30):
        P.tube("cream", [(x, 0, -0.42), (x, -drop, -0.36), (x, -drop - 0.03, 0.36), (x, 0, 0.42)], (0.03, 0.006), caps=False)
    for i in range(n):
        z = -0.30 + 0.60 * i / (n - 1)
        a = L * (0.5 - 0.03 * (i * 3 % 4))
        P.cyl("aluminium" if i % 2 else "oak_light", -a, -drop + 0.035, z, 0.034, 2 * a - 0.1 * i, 6 if P.near else 4, axis="x", caps="01")


@kit.part("generic_board", "generic", "wall", tint=("deck",))
def board(P, deck="teal", L=3.2, w=0.74, y=0.95):
    """A paddle board on two pegs, its deck to the room."""
    n = 6 if P.near else 3
    pts = []
    for s in (1, -1):
        for k in range(n + 1):
            a = -90 + 180 * k / n
            pts.append((s * (L / 2 - 0.62 + 0.62 * math.cos(math.radians(a))), y + s * w / 2 * math.sin(math.radians(a))))
    P.ext("white", pts, 0.10, 0.20)
    q = [(x * 0.86, y + (v - y) * 0.86) for x, v in pts]
    P.shape(deck, q, lambda a, b: (a, b, 0.203))
    for x in (-0.8, 0.8):
        P.box("pine", x - 0.03, x + 0.03, y - w / 2 - 0.05, y - w / 2, 0, 0.26)
        P.box("pine", x - 0.03, x + 0.03, y - w / 2 - 0.05, y - w / 2 + 0.06, 0.23, 0.26)
    P.solid(-L / 2, L / 2, y - w / 2, y + w / 2, 0, 0.26)


@kit.part("generic_rope", "generic", "wall", tint=("rope",))
def rope(P, rope="linen", n=3):
    """Coils of line on pegs."""
    P.box("pine", -0.18 * n, 0.18 * n, 1.62, 1.70, 0, 0.025, skip="k")
    for i in range(n):
        x = (i - (n - 1) / 2) * 0.34
        c = (rope, "blue", "cream")[i % 3]
        P.tube("oak", [(x, 1.66, 0.02), (x, 1.68, 0.12)], 0.013, 5)
        for k in range(3 if P.near else 1):
            r, z = 0.12 + 0.012 * k, 0.045 + 0.022 * k
            m = 10 if P.near else 6
            P.tube(c, [(x + r * math.cos(2 * math.pi * q / m), 1.68 - r * 1.5 + r * 1.5 * math.sin(2 * math.pi * q / m), z) for q in range(m)], 0.013 if P.near else 0.03, 4, closed=True)


@kit.part("generic_outboard", "generic")
def outboard(P):
    """A small outboard motor on its stand."""
    for s in (-1, 1):
        P.tube(FRAME, [(s * 0.26, 0, 0.28), (s * 0.16, 0.82, 0)], 0.018, 5)
        P.tube(FRAME, [(s * 0.26, 0, -0.28), (s * 0.16, 0.82, 0)], 0.018, 5)
    P.box("pine", -0.24, 0.24, 0.70, 0.90, -0.02, 0.03)
    P.bev("charcoal", -0.13, 0.13, 0.90, 1.24, -0.02, 0.36, 0.045)
    P.box("sign_red", -0.132, 0.132, 1.0, 1.03, 0.0, 0.362)
    P.box("charcoal", -0.045, 0.045, 0.30, 0.92, 0.10, 0.24)
    P.box("charcoal", -0.02, 0.02, 0.20, 0.32, 0.06, 0.34)
    P.cyl("steel", 0, 0.28, 0.24, 0.045, 0.16, 8, r1=0.02, axis="z", caps="01")
    P.tube("black", [(0, 1.02, -0.02), (0.05, 1.06, -0.36)], 0.018, 5)
    P.solid(-0.28, 0.28, 0, 1.24, -0.36, 0.38)


@kit.part("generic_pigeonholes", "generic", "wall", tint=("wood",))
def pigeonholes(P, wood="pine", w=1.6, h=0.9, y=1.05, cols=10, rows=5):
    """A rack of small boxes with a tag in some of them."""
    P.box(wood, -w / 2, w / 2, y, y + h, 0, 0.02, only="f")
    for i in range(cols + 1):
        x = -w / 2 + w * i / cols
        P.box(wood, x - 0.007, x + 0.007, y, y + h, 0, 0.17, skip="k")
    for j in range(rows + 1):
        v = y + h * j / rows
        P.box(wood, -w / 2, w / 2, v - 0.007, v + 0.007, 0, 0.168, skip="k")
    R = kit.rng("pigeonholes")
    for i in range(cols):
        for j in range(rows):
            if P.near and R.random() < 0.6:
                x, v = -w / 2 + w * (i + 0.5) / cols, y + h * j / rows + 0.008
                P.box(R.choice(("sign_red", "sign_yellow", "white", "sign_blue")), x - 0.035, x + 0.035, v, v + R.uniform(0.05, 0.1), 0.06, 0.066)


@kit.part("generic_dial", "generic", "wall")
def dial(P, y=1.85, r=0.2):
    """A round dial with a needle and eight strokes: a wind indicator."""
    P.lathe(["brass", "brass", "white"], [(r + 0.025, 0), (r + 0.025, 0.045), (r, 0.05), (0, 0.045)], 0, y, 0, "z", 16 if P.near else 8)
    for k in range(8 if P.near else 0):
        a = math.pi * k / 4
        for s in (0.72,):
            c, d = math.cos(a), math.sin(a)
            P.poly("black", [(r * s * c - 0.005 * d, y + r * s * d + 0.005 * c, 0.051), (r * s * c + 0.005 * d, y + r * s * d - 0.005 * c, 0.051), (r * 0.93 * c + 0.005 * d, y + r * 0.93 * d - 0.005 * c, 0.051), (r * 0.93 * c - 0.005 * d, y + r * 0.93 * d + 0.005 * c, 0.051)])
    P.poly("sign_red", [(-0.012, y - 0.03, 0.054), (0.012, y - 0.03, 0.054), (0.07, y + 0.13, 0.054)])


@kit.part("generic_sail_board", "generic", "wall")
def sail_board(P, w=1.5, h=1.0, y=0.95):
    """A board with a drawing of a sail and three arrows of wind, in chalk."""
    P.box("oak", -w / 2, w / 2, y, y + h, 0, 0.03, skip="k")
    P.box("forest", -w / 2 + 0.05, w / 2 - 0.05, y + 0.05, y + h - 0.05, 0.03, 0.032, only="f")
    line = lambda a, b, t=0.006: P.poly("paper", _bar(a, b, t, 0.034))
    x, v = 0.15, y + 0.22
    for a, b in (((x, v), (x, v + 0.6)), ((x, v + 0.6), (x + 0.34, v + 0.06)), ((x + 0.34, v + 0.06), (x, v)), ((x - 0.03, v + 0.5), (x - 0.2, v + 0.02)), ((x - 0.2, v + 0.02), (x - 0.03, v + 0.03)),
                 ((x - 0.28, v - 0.06), (x + 0.36, v - 0.06)), ((x - 0.28, v - 0.06), (x - 0.18, v - 0.13)), ((x + 0.36, v - 0.06), (x + 0.24, v - 0.13)), ((x - 0.18, v - 0.13), (x + 0.24, v - 0.13))):
        line(a, b)
    for k in range(3):
        q = y + 0.3 + 0.2 * k
        line((-w / 2 + 0.14, q), (-w / 2 + 0.46, q))
        line((-w / 2 + 0.46, q), (-w / 2 + 0.38, q + 0.05))
        line((-w / 2 + 0.46, q), (-w / 2 + 0.38, q - 0.05))


def _bar(a, b, t, z):
    L = math.dist(a, b)
    n = (-(b[1] - a[1]) / L * t, (b[0] - a[0]) / L * t)
    q = [(a[0] - n[0], a[1] - n[1], z), (b[0] - n[0], b[1] - n[1], z), (b[0] + n[0], b[1] + n[1], z), (a[0] + n[0], a[1] + n[1], z)]
    return q if kit.normal(q)[2] > 0 else q[::-1]


@kit.part("generic_sewing", "generic", "top")
def sewing(P):
    """A sewing machine for cloth, on a table."""
    P.bev("pale", -0.22, 0.22, 0, 0.055, -0.09, 0.09, 0.012)
    P.bev("pale", 0.10, 0.20, 0.05, 0.31, -0.055, 0.055, 0.02)
    P.bev("pale", -0.20, 0.20, 0.22, 0.32, -0.05, 0.05, 0.02)
    P.box("pale", -0.20, -0.12, 0.13, 0.23, -0.035, 0.035)
    P.tube("chrome", [(-0.16, 0.13, 0), (-0.16, 0.055, 0)], 0.005, 5)
    P.cyl("charcoal", 0.20, 0.24, 0, 0.06, 0.025, 10, axis="x", caps="1")
    P.cyl("sign_red", 0.0, 0.32, 0, 0.018, 0.05, 6)


@kit.part("generic_trophy", "generic", "top", h=0.34)
@kit.part("generic_trophy_small", "generic", "top", h=0.22)
def trophy(P, metal="brass", h=0.34):
    """A plain cup on a dark foot."""
    r = h * 0.24
    P.lathe(["ebony", "ebony", metal, metal, metal, metal, metal, metal], [(r * 0.8, 0), (r * 0.8, h * 0.16), (r * 0.5, h * 0.17), (r * 0.16, h * 0.3), (r * 0.16, h * 0.42), (r * 0.8, h * 0.58), (r, h * 0.98), (r * 0.92, h), (0, h * 0.7)], n=8)
    if P.near:
        for s in (-1, 1):
            P.tube(metal, [(s * r * 0.85, h * 0.62, 0), (s * r * 1.45, h * 0.66, 0), (s * r * 1.45, h * 0.86, 0), (s * r * 0.97, h * 0.92, 0)], h * 0.018, 4, caps=False)


# ---- a room for small children ---------------------------------------------------------------------------

@kit.part("generic_table_child", "generic", tint=("top",))
def table_child(P, top="maple", w=1.1, d=0.7, h=0.52):
    P.ext(top, [(x, z) for x, z in kit.rounded(w, d, 0.09, 2)], h - 0.03, h, axis="y")
    P.feet("beech", -w / 2 + 0.08, w / 2 - 0.08, -d / 2 + 0.08, d / 2 - 0.08, h - 0.03, 0.024)
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)


@kit.part("generic_chair_child", "generic", tint=("seat",))
def chair_child(P, seat="sign_yellow", h=0.3):
    P.bev(seat, -0.15, 0.15, h - 0.02, h, -0.14, 0.15, 0.008, "tv")
    P.bev(seat, -0.15, 0.15, h + 0.12, h + 0.26, -0.155, -0.135, 0.008, "tv")
    for s in (-1, 1):
        P.tube("beech", [(s * 0.13, 0, 0.13), (s * 0.13, h - 0.02, 0.12)], 0.012, 5)
        P.tube("beech", [(s * 0.13, 0, -0.17), (s * 0.13, h + 0.25, -0.145)], 0.012, 5)
    P.solid(-0.16, 0.16, 0, h + 0.26, -0.17, 0.16)
    P.seat(0, h, 0)


@kit.part("generic_shelf_low", "generic", tint=("wood",))
def shelf_low(P, wood="maple", w=1.2, h=0.72, d=0.34):
    """A low shelf to look over, open at the front, with bins of toys: a divider in a room."""
    P.box(wood, -w / 2, w / 2, 0, 0.05, -d / 2, d / 2)
    P.box(wood, -w / 2, w / 2, h - 0.022, h, -d / 2, d / 2)
    P.box(wood, -w / 2, w / 2, 0.05, h - 0.022, -d / 2, -d / 2 + 0.015)
    for x in (-w / 2, -0.01, w / 2 - 0.02):
        P.box(wood, x, x + 0.02, 0.05, h - 0.022, -d / 2 + 0.015, d / 2)
    P.box(wood, -w / 2 + 0.02, w / 2 - 0.02, 0.37, 0.39, -d / 2 + 0.015, d / 2 - 0.005)
    R = kit.rng("bins")
    for y in (0.05, 0.39):
        for i in range(4):
            x = -w / 2 + 0.16 + i * (w - 0.32) / 3
            c = R.choice(("sign_red", "sign_blue", "sign_yellow", "sage", "white", "orange", "rush"))
            if R.random() < 0.72 or not P.near:
                P.box(c, x - 0.11, x + 0.11, y, y + 0.18, -d / 2 + 0.05, d / 2 - 0.03)
            else:
                for k in range(3):
                    P.box(R.choice(("sign_red", "sign_blue", "sign_yellow", "maple")), x - 0.1 + 0.07 * k, x - 0.05 + 0.07 * k, y, y + R.uniform(0.05, 0.15), -0.05, 0.06)
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)


@kit.part("generic_play_kitchen", "generic", "wall")
def play_kitchen(P, w=1.1):
    """A small cooker and sink of plywood to play with."""
    P.box("ply", -w / 2, w / 2, 0, 0.5, 0.0, 0.34, skip="k")
    P.box("white", -w / 2 - 0.01, w / 2 + 0.01, 0.5, 0.525, 0.0, 0.36, skip="k")
    P.box("ply", -w / 2, w / 2, 0.525, 0.96, 0.0, 0.03, skip="k")
    P.box("ply", -w / 2, w / 2, 0.93, 0.955, 0.03, 0.16)
    for s in (-1, 1):
        P.cyl("charcoal", -0.27 + s * 0.1, 0.525, 0.2, 0.07, 0.006, 10 if P.near else 6)
    P.panel("sage", -w / 2 + 0.04, -0.03, 0.05, 0.46, 0.342, 0.05, 0.006)
    P.panel("sign_yellow", 0.03, w / 2 - 0.04, 0.05, 0.46, 0.342, 0.05, 0.006)
    P.ring("white", (0.08, 0.46, 0.08, 0.32), (0.12, 0.42, 0.11, 0.29), 0.527)
    P.well("steel", 0.12, 0.42, 0.11, 0.29, 0.527, 0.07)
    P.tap("chrome", 0.27, 0.525, 0.09, 0.16, 0.1)
    for k, c in enumerate(("sign_red", "sign_blue", "orange")):
        P.cyl(c, -0.38 + 0.17 * k, 0.955, 0.1, 0.04, 0.07, 8 if P.near else 5)
    P.solid(-w / 2, w / 2, 0, 0.96, 0, 0.36)


@kit.part("generic_sand_table", "generic")
def sand_table(P, w=1.1, d=0.7, h=0.52):
    """A tub on legs with sand, a bucket and two forms."""
    P.feet("beech", -w / 2 + 0.05, w / 2 - 0.05, -d / 2 + 0.05, d / 2 - 0.05, h - 0.2, 0.028)
    P.box("beech", -w / 2, w / 2, h - 0.2, h, -d / 2, d / 2, skip="t")
    P.ring("beech", (-w / 2, w / 2, -d / 2, d / 2), (-w / 2 + 0.03, w / 2 - 0.03, -d / 2 + 0.03, d / 2 - 0.03), h)
    P.box((214, 190, 142), -w / 2 + 0.03, w / 2 - 0.03, h - 0.06, h - 0.055, -d / 2 + 0.03, d / 2 - 0.03, only="t")
    P.cyl("sign_red", -0.25, h - 0.055, 0.05, 0.07, 0.12, 10 if P.near else 6, r1=0.09)
    P.cyl("sign_blue", 0.2, h - 0.055, -0.12, 0.05, 0.05, 6, r1=0.03)
    P.cyl("sign_yellow", 0.3, h - 0.055, 0.14, 0.06, 0.05, 5, r1=0.03)
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)


@kit.part("generic_blocks", "generic")
def blocks(P):
    """Big soft blocks: a step, a bridge, a wedge, a roll."""
    P.box("sign_blue", -0.6, -0.1, 0, 0.18, -0.35, 0.35)
    P.box("sign_red", -0.6, -0.35, 0.18, 0.36, -0.35, 0.35)
    P.ext("sign_yellow", [(-0.1, 0), (0.55, 0), (-0.1, 0.36)], -0.35, 0.05)
    P.cyl("sage", 0.0, 0.13, 0.24, 0.13, 0.6, 10 if P.near else 6, axis="x", caps="01")
    P.solid(-0.6, 0.6, 0, 0.36, -0.35, 0.37)


@kit.part("generic_blocks_wood", "generic")
def blocks_wood(P):
    """A small tower and a road of wooden bricks on the floor."""
    R = kit.rng("bricks")
    for x, z, n in ((-0.15, 0.0, 4), (0.02, 0.05, 3), (0.2, -0.05, 2)):
        for k in range(n):
            P.box(R.choice(("maple", "sign_red", "sign_blue", "sign_yellow", "maple")), x - 0.055, x + 0.055, 0.07 * k, 0.07 * k + 0.07, z - 0.055, z + 0.055)
    for k in range(4):
        P.box("maple", -0.3 + 0.16 * k, -0.16 + 0.16 * k, 0, 0.035, 0.18, 0.25)
    P.box("maple", -0.16, 0.07, 0.28, 0.315, -0.04, 0.09)


@kit.part("generic_books_low", "generic", "wall", tint=("wood",))
def books_low(P, wood="maple", w=1.0):
    """A low rack with picture books facing out."""
    P.box(wood, -w / 2, -w / 2 + 0.02, 0, 0.78, 0, 0.32)
    P.box(wood, w / 2 - 0.02, w / 2, 0, 0.78, 0, 0.32)
    R = kit.rng("picture books")
    for k, (y, z) in enumerate(((0.08, 0.28), (0.32, 0.18), (0.56, 0.08))):
        P.box(wood, -w / 2 + 0.02, w / 2 - 0.02, y - 0.03, y + 0.05, z, z + 0.02)
        P.poly(wood, [(-w / 2 + 0.02, y - 0.03, z - 0.005), (w / 2 - 0.02, y - 0.03, z - 0.005), (w / 2 - 0.02, y + 0.23, max(0.0, z - 0.09)), (-w / 2 + 0.02, y + 0.23, max(0.0, z - 0.09))])
        for i in range(4):
            x = -w / 2 + 0.14 + i * (w - 0.28) / 3
            a, h = 0.085, R.uniform(0.16, 0.21)
            c = R.choice(("sign_red", "sign_blue", "sign_yellow", "sage", "orange", "teal", "rose", "cream"))
            P.poly(c, [(x - a, y, z), (x + a, y, z), (x + a, y + h, z - 0.07), (x - a, y + h, z - 0.07)])
            if P.near:
                P.poly("cream", [(x - a * 0.5, y + h * 0.4, z - 0.024), (x + a * 0.5, y + h * 0.4, z - 0.024), (x + a * 0.5, y + h * 0.75, z - 0.0485), (x - a * 0.5, y + h * 0.75, z - 0.0485)])
    P.solid(-w / 2, w / 2, 0, 0.78, 0, 0.32)


@kit.part("generic_sink_low", "generic", "wall")
def sink_low(P, w=1.3, h=0.56):
    """A sink run at a child's height."""
    P.box("white", -w / 2, w / 2, 0, h - 0.04, 0, 0.42, skip="kt")
    P.ring("pale", (-w / 2, w / 2, 0.0, 0.46), (-w / 2 + 0.18, w / 2 - 0.18, 0.12, 0.38), h)
    P.box("pale", -w / 2, w / 2, h - 0.04, h, 0.0, 0.46, skip="kt")
    P.well("steel", -w / 2 + 0.18, w / 2 - 0.18, 0.12, 0.38, h, 0.14)
    for x in (-w * 0.2, w * 0.2):
        P.tap("chrome", x, h, 0.08, 0.2, 0.13)
    P.box("white", -w / 2, w / 2, h, h + 0.3, 0, 0.015, skip="k")
    for i, x in enumerate((-w / 4, w / 4)):
        P.panel("white", x - w / 4 + 0.03, x + w / 4 - 0.03, 0.06, h - 0.08, 0.422, 0.05, 0.005)
    P.solid(-w / 2, w / 2, 0, h, 0, 0.46)


@kit.part("generic_chair_rocking", "generic", tint=("cloth",))
def chair_rocking(P, cloth="sage", wood="beech"):
    for s in (-1, 1):
        q = [(s * 0.27, 0.07 + 0.35 * (z / 0.45) ** 2 * 0.25, z) for z in (-0.45, -0.25, 0.0, 0.22, 0.40)]
        P.tube(wood, q, 0.019, 5)
        P.tube(wood, [(s * 0.27, 0.08, 0.22), (s * 0.27, 0.62, 0.22)], 0.016, 5)
        P.tube(wood, [(s * 0.27, 0.08, -0.2), (s * 0.25, 1.02, -0.36)], 0.016, 5)
        P.box(wood, s * 0.27 - 0.03, s * 0.27 + 0.03, 0.61, 0.64, -0.28, 0.27)
    P.cushion(cloth, -0.24, 0.24, 0.36, 0.44, -0.22, 0.25)
    with P.at(0, 0.45, -0.24, rx=-13):
        P.cushion(cloth, -0.22, 0.22, 0.0, 0.52, -0.05, 0.03, crown=0.0)
        P.box(wood, -0.25, 0.25, 0.53, 0.60, -0.03, 0.01)
    P.solid(-0.3, 0.3, 0, 1.0, -0.42, 0.42)
    P.seat(0, 0.45, 0)


# ---- a chapel, a book room ----------------------------------------------------------------------------------

@kit.part("generic_shoe_rack", "generic", "wall", tint=("wood",))
def shoe_rack(P, wood="oak", w=1.3):
    """Two sloping shelves with pairs of plain shoes."""
    for x in (-w / 2, w / 2 - 0.02):
        P.box(wood, x, x + 0.02, 0, 0.55, 0.01, 0.34)
    P.box(wood, -w / 2, w / 2, 0.53, 0.55, 0.01, 0.35)
    R = kit.rng("shoes")
    for y in (0.08, 0.31):
        P.poly(wood, [(-w / 2 + 0.02, y - 0.03, 0.33), (w / 2 - 0.02, y - 0.03, 0.33), (w / 2 - 0.02, y + 0.04, 0.02), (-w / 2 + 0.02, y + 0.04, 0.02)], two=True)
        P.box(wood, -w / 2 + 0.02, w / 2 - 0.02, y - 0.045, y - 0.015, 0.32, 0.34)
        for i in range(5):
            if R.random() < 0.8:
                x = -w / 2 + 0.15 + i * (w - 0.3) / 4
                c = R.choice(("black", "leather", "tan", "white", "navy", "charcoal", "hide"))
                for s in (-1, 1):
                    a = x + s * 0.052
                    P.bev(c, a - 0.042, a + 0.042, y - 0.005, y + 0.05, 0.06, 0.30, 0.02, "tv")
                    P.box(c, a - 0.036, a + 0.036, y + 0.05, y + 0.085, 0.07, 0.17)
    P.solid(-w / 2, w / 2, 0, 0.55, 0, 0.35)


@kit.part("generic_altar", "generic", tint=("cloth",))
def altar(P, cloth="linen", wood="mahogany", w=1.9, d=0.62, h=0.98):
    """A dark table with a white cloth, flowers, candles and small brass bowls."""
    P.box(wood, -w / 2, w / 2, 0.0, 0.10, -d / 2, d / 2)
    P.box(wood, -w / 2 + 0.04, w / 2 - 0.04, 0.10, h - 0.05, -d / 2 + 0.04, d / 2 - 0.04)
    for x in (-w / 4, 0, w / 4):
        P.panel(kit.shade(wood, 1.12), x - w / 8, x + w / 8, 0.16, h - 0.26, d / 2 - 0.037, 0.05, 0.01)
    P.box(wood, -w / 2 - 0.03, w / 2 + 0.03, h - 0.05, h, -d / 2 - 0.02, d / 2 + 0.02)
    P.box(cloth, -w / 2 + 0.18, w / 2 - 0.18, h, h + 0.006, -d / 2 - 0.02, d / 2 + 0.024)
    P.box(cloth, -w / 2 + 0.18, w / 2 - 0.18, h - 0.2, h + 0.006, d / 2 + 0.021, d / 2 + 0.028)
    y = h + 0.006
    for x in (-0.62, -0.5, -0.38, 0.38, 0.5, 0.62):
        t = 0.10 + 0.05 * (abs(x) > 0.45)
        P.lathe("brass", [(0.04, 0), (0.04, 0.012), (0.012, 0.03), (0.012, 0.07), (0.03, 0.085)], x, y, 0.05, n=8, caps="1")
        P.cyl("cream", x, y + 0.085, 0.05, 0.016, t, 6)
        P.lathe("flame", [(0.0, 0), (0.010, 0.014), (0.0, 0.045)], x, y + 0.085 + t, 0.05, n=5)
    for x in (-0.14, 0.0, 0.14):
        P.lathe("brass", [(0.025, 0), (0.05, 0.035), (0.046, 0.035), (0.0, 0.012)], x, y, 0.16, n=8)
    for s in (-1, 1):
        P.lathe("brass", [(0.05, 0), (0.06, 0.06), (0.035, 0.16), (0.05, 0.2)], s * 0.82, h, -0.06, n=8)
        R = kit.rng("altar", s)
        for k in range(9 if P.near else 4):
            a, r = R.uniform(0, 6.3), R.uniform(0.03, 0.12)
            c = R.choice(("sign_yellow", "white", "orange", "rose", "leaf"))
            P.ball(c, s * 0.82 + r * math.cos(a), h + R.uniform(0.24, 0.40), -0.06 + r * math.sin(a), 0.045, 5)
        P.cyl("leaf_dark", s * 0.82, h + 0.18, -0.06, 0.03, 0.12, 5, r1=0.09)
    P.lamp(0, h + 0.3, 0.2, 0.35, "flame")
    P.solid(-w / 2, w / 2, 0, h, -d / 2, d / 2)


@kit.part("generic_panel_tall", "generic", "wall", tint=("field",), w=1.15, h=1.7, y=1.0)
@kit.part("generic_panel_small", "generic", "wall", tint=("field",), w=0.7, h=1.0, y=1.25)
def panel_tall(P, field=(178, 132, 88), frame="brass", w=1.15, h=1.7, y=1.0):
    """A framed panel with a plain field: no picture is drawn."""
    P.box(frame, -w / 2, w / 2, y, y + h, 0, 0.05, skip="kf")
    P.panel(frame, -w / 2, w / 2, y, y + h, 0.05, 0.07, 0.022, 0.03, c2=field)
    P.poly(kit.shade(field, 1.14), [(-w / 2 + 0.2, y + 0.24, 0.0285), (w / 2 - 0.2, y + 0.24, 0.0285), (w / 2 - 0.2, y + h - 0.24, 0.0285), (-w / 2 + 0.2, y + h - 0.24, 0.0285)])


@kit.part("generic_roundel_1", "generic", "wall", figure=1)
@kit.part("generic_roundel_2", "generic", "wall", figure=2)
@kit.part("generic_roundel_3", "generic", "wall", figure=3)
@kit.part("generic_roundel_4", "generic", "wall", figure=4)
def roundel(P, figure=1, r=0.225, y=1.95):
    """A round wooden plaque with a plain geometric figure: a ring, a lozenge, a star of eight points, a wheel."""
    m = 20 if P.near else 8
    P.lathe(["oak_dark", "oak_dark", "oak_light"], [(r, 0), (r, 0.025), (r * 0.9, 0.03), (0, 0.022)], 0, y, 0, "z", m)
    c, z = "brass", 0.026
    if figure == 1:
        P.lathe([c, c, c], [(r * 0.62, z), (r * 0.62, z + 0.008), (r * 0.48, z + 0.008), (r * 0.48, z)], 0, y, 0, "z", m)
    elif figure == 2:
        a = r * 0.66
        P.poly(c, [(0, y - a, z + 0.006), (a * 0.7, y, z + 0.006), (0, y + a, z + 0.006), (-a * 0.7, y, z + 0.006)])
        P.poly("oak_light", [(0, y - a * 0.5, z + 0.009), (a * 0.35, y, z + 0.009), (0, y + a * 0.5, z + 0.009), (-a * 0.35, y, z + 0.009)])
    elif figure == 3:
        P.shape(c, [((r * (0.68 if k % 2 == 0 else 0.4)) * math.cos(math.pi * k / 8), y + (r * (0.68 if k % 2 == 0 else 0.4)) * math.sin(math.pi * k / 8)) for k in range(16)], lambda a, b: (a, b, z + 0.006))
    else:
        P.lathe([c, c, c], [(r * 0.68, z), (r * 0.68, z + 0.008), (r * 0.58, z + 0.008), (r * 0.58, z)], 0, y, 0, "z", m)
        for k in range(4):
            a = math.pi * k / 4
            q = (r * 0.6 * math.cos(a), r * 0.6 * math.sin(a))
            P.poly(c, _bar((-q[0], y - q[1]), (q[0], y + q[1]), 0.008, z + 0.006))


# ---- shops, homes ----------------------------------------------------------------------------------------------

@kit.part("generic_bicycle", "generic", tint=("frame",))
def bicycle(P, frame="teal"):
    """A plain bicycle on its stand, along x."""
    r, n = 0.33, 12 if P.near else 7
    for x in (-0.52, 0.52):
        P.tube("black", [(x + r * math.cos(2 * math.pi * k / n), r + 0.01 + r * math.sin(2 * math.pi * k / n), 0) for k in range(n)], 0.016, 4, closed=True)
        if P.near:
            for k in range(4):
                a = math.pi * k / 4 + 0.2
                P.tube("steel", [(x - r * math.cos(a), r + 0.01 - r * math.sin(a), 0), (x + r * math.cos(a), r + 0.01 + r * math.sin(a), 0)], 0.0025, 3, caps=False)
        P.cyl("steel", x, r + 0.01, -0.04, 0.025, 0.08, 6, axis="z", caps="01")
    A, B, S, H = (-0.52, 0.34, 0), (-0.05, 0.29, 0), (-0.20, 0.80, 0), (0.36, 0.82, 0)
    for p, q in ((A, B), (B, S), (S, A), (B, H), ((-0.18, 0.74, 0), H)):
        P.tube(frame, [p, q], 0.016, 5, caps=False)
    P.tube(frame, [(0.33, 0.93, 0), (0.41, 0.66, 0), (0.52, 0.34, 0)], 0.016, 5, caps=False)
    P.tube("steel", [S, (-0.235, 0.93, 0)], 0.013, 5, caps=False)
    P.bev("black", -0.37, -0.11, 0.93, 0.98, -0.06, 0.06, 0.02)
    P.tube("steel", [(0.33, 0.93, 0), (0.32, 1.0, 0)], 0.013, 5, caps=False)
    P.tube("black", [(0.22, 1.02, -0.28), (0.34, 1.01, -0.1), (0.34, 1.01, 0.1), (0.22, 1.02, 0.28)], 0.014, 5)
    if P.near:
        P.cyl("charcoal", -0.05, 0.29, -0.05, 0.09, 0.012, 10, axis="z", caps="01")
        for s in (-1, 1):
            P.tube("steel", [(-0.05, 0.29, s * 0.06), (-0.05 + s * 0.12, 0.29 - s * 0.10, s * 0.07)], 0.009, 4)
            P.box("black", -0.05 + s * 0.12 - 0.045, -0.05 + s * 0.12 + 0.045, 0.28 - s * 0.10, 0.30 - s * 0.10, *sorted((s * 0.07, s * 0.15)))
        P.tube("steel", [(-0.05, 0.27, 0.03), (-0.12, 0.01, 0.16)], 0.008, 4)
    P.solid(-0.86, 0.86, 0, 1.02, -0.26, 0.26)


@kit.part("generic_stand_repair", "generic")
def stand_repair(P):
    """A work stand that holds a bicycle by its seat post."""
    P.cyl("charcoal", 0, 0, 0, 0.3, 0.02, 12 if P.near else 6)
    P.tube("steel", [(0, 0.02, 0), (0, 1.5, 0)], 0.026, 6)
    P.tube("sign_red", [(0, 1.45, 0), (0, 1.45, 0.24)], 0.02, 6)
    P.box("black", -0.05, 0.05, 1.41, 1.49, 0.24, 0.32)
    P.box("charcoal", -0.2, 0.2, 0.92, 0.94, -0.14, 0.14)
    P.solid(-0.3, 0.3, 0, 1.5, -0.3, 0.3)


@kit.part("generic_chair_barber", "generic", tint=("hide",))
def chair_barber(P, hide="hide"):
    """A barber's chair: round foot, pump, foot rest."""
    P.lathe("chrome", [(0.33, 0), (0.33, 0.02), (0.08, 0.06), (0.06, 0.36)], n=12)
    P.box("charcoal", -0.24, 0.24, 0.36, 0.42, -0.24, 0.24)
    P.cushion(hide, -0.25, 0.25, 0.42, 0.56, -0.24, 0.28)
    with P.at(0, 0.56, -0.2, rx=-10):
        P.cushion(hide, -0.23, 0.23, 0, 0.56, -0.12, 0.0, crown=0.0)
        P.cushion(hide, -0.13, 0.13, 0.60, 0.76, -0.10, -0.02, crown=0.0)
        P.tube("chrome", [(0, 0.5, -0.06), (0, 0.66, -0.06)], 0.012, 5)
    for s in (-1, 1):
        P.bev(hide, s * 0.29 - 0.04, s * 0.29 + 0.04, 0.70, 0.76, -0.2, 0.2, 0.015)
        P.tube("chrome", [(s * 0.29, 0.40, 0.0), (s * 0.29, 0.70, 0.0)], 0.02, 6)
    P.tube("chrome", [(-0.12, 0.40, 0.26), (-0.12, 0.17, 0.48), (0.12, 0.17, 0.48), (0.12, 0.40, 0.26)], 0.014, 5)
    P.box("chrome", -0.17, 0.17, 0.15, 0.17, 0.40, 0.54)
    P.solid(-0.33, 0.33, 0, 1.2, -0.36, 0.54)
    P.seat(0, 0.56, 0)


@kit.part("generic_chair_wash", "generic", "wall", tint=("hide",))
def chair_wash(P, hide="hide"):
    """A chair with its back to a basin, to have one's hair washed."""
    P.box("porcelain", -0.27, 0.27, 0.72, 0.92, 0.04, 0.52, skip="t")
    P.ring("porcelain", (-0.27, 0.27, 0.04, 0.52), (-0.2, 0.2, 0.12, 0.44), 0.92)
    P.well("porcelain", -0.2, 0.2, 0.12, 0.44, 0.92, 0.16)
    P.tap("chrome", 0.0, 0.92, 0.09, 0.14, 0.12)
    P.box("charcoal", -0.13, 0.13, 0, 0.72, 0.03, 0.34)
    P.cushion(hide, -0.27, 0.27, 0.30, 0.44, 0.60, 1.14)
    P.box("charcoal", -0.2, 0.2, 0, 0.30, 0.66, 1.05)
    with P.at(0, 0.44, 0.66, rx=-16):
        P.cushion(hide, -0.25, 0.25, 0, 0.48, -0.10, 0.02, crown=0.0)
    for s in (-1, 1):
        P.bev(hide, s * 0.31 - 0.035, s * 0.31 + 0.035, 0.30, 0.62, 0.64, 1.1, 0.015)
    P.solid(-0.35, 0.35, 0, 1.0, 0, 1.15)
    P.seat(0, 0.44, 0.86)


@kit.part("generic_dryer_hood", "generic")
def dryer_hood(P):
    """A chair under a drying hood."""
    P.cushion("hide", -0.26, 0.26, 0.32, 0.46, -0.24, 0.28)
    P.box("charcoal", -0.2, 0.2, 0, 0.32, -0.2, 0.2)
    with P.at(0, 0.46, -0.2, rx=-8):
        P.cushion("hide", -0.24, 0.24, 0, 0.5, -0.1, 0.0, crown=0.0)
    P.tube("chrome", [(0.36, 0, -0.3), (0.36, 1.52, -0.3), (0.2, 1.62, -0.2)], 0.018, 6)
    P.lathe("pale", [(0.21, 1.18), (0.23, 1.28), (0.19, 1.45), (0.08, 1.54), (0.0, 1.55)], 0, 0, -0.06, n=12 if P.near else 7)
    P.lathe("smoke", [(0.0, 1.5), (0.18, 1.42), (0.21, 1.18)], 0, 0, -0.06, n=12 if P.near else 7)
    P.solid(-0.34, 0.40, 0, 1.1, -0.36, 0.30)
    P.seat(0, 0.46, 0)


@kit.part("generic_stove", "generic")
def stove(P, up=2.6):
    """A small iron stove with its pipe; `up`: the ceiling."""
    P.bev("iron", -0.24, 0.24, 0.16, 0.78, -0.2, 0.2, 0.02)
    P.box("iron", -0.28, 0.28, 0.78, 0.81, -0.24, 0.24)
    P.feet("iron", -0.2, 0.2, -0.16, 0.16, 0.16, 0.02, splay=0.02)
    P.panel("iron", -0.17, 0.17, 0.30, 0.68, 0.202, 0.04, 0.012, c2=(255, 150, 70))
    P.tube("steel", [(0.15, 0.48, 0.21), (0.15, 0.56, 0.24)], 0.008, 5)
    P.cyl("iron", 0, 0.81, -0.08, 0.075, up - 0.82, 10 if P.near else 6, caps="")
    P.cyl("iron", 0, 0.81, -0.08, 0.095, 0.03, 10 if P.near else 6)
    P.cyl("iron", 0, up - 0.03, -0.08, 0.13, 0.028, 10 if P.near else 6, caps="0")
    P.solid(-0.28, 0.28, 0, up - 0.05, -0.24, 0.24)


@kit.part("generic_settle", "generic", "wall", tint=("wood",))
def settle(P, wood="oak_dark", w=1.5):
    """A bench with a high panelled back."""
    P.box(wood, -w / 2, w / 2, 0.08, 0.42, 0.04, 0.46, skip="k")
    P.box(wood, -w / 2 - 0.02, w / 2 + 0.02, 0.42, 0.45, 0.04, 0.50)
    P.box(wood, -w / 2, w / 2, 0.45, 1.36, 0.0, 0.04, skip="kf")
    for i in range(3):
        a = -w / 2 + w * i / 3
        P.panel(wood, a, a + w / 3, 0.45, 1.36, 0.04, 0.05, 0.01)
        P.panel(wood, a, a + w / 3, 0.08, 0.42, 0.462, 0.05, 0.008)
    P.box(wood, -w / 2 - 0.03, w / 2 + 0.03, 1.36, 1.40, 0.0, 0.08)
    for s in (-1, 1):
        x = s * (w / 2 - 0.02)
        P.box(wood, x - 0.025, x + 0.025, 0, 0.70, 0.02, 0.50)
        P.box(wood, x - 0.035, x + 0.035, 0.70, 0.735, 0.02, 0.52)
    P.cushion("burgundy", -w / 2 + 0.05, w / 2 - 0.05, 0.45, 0.50, 0.06, 0.48, 0.02, 0.01)
    P.solid(-w / 2, w / 2, 0, 1.4, 0, 0.5)
    for x in (-w / 4, w / 4):
        P.seat(x, 0.5, 0.25)


@kit.part("generic_beanbag", "generic", tint=("cloth",))
def beanbag(P, cloth="mustard"):
    P.lathe(cloth, [(0.34, 0), (0.43, 0.10), (0.40, 0.28), (0.24, 0.42), (0.10, 0.47), (0, 0.47)], n=10 if P.near else 7)
    P.solid(-0.4, 0.4, 0, 0.45, -0.4, 0.4)
    P.seat(0, 0.3, 0)


@kit.part("generic_pool", "generic", tint=("cloth",))
def pool(P, cloth="forest", wood="mahogany", L=2.4, w=1.3, h=0.8):
    """A pool table with its balls and two cues."""
    P.box(wood, -L / 2, L / 2, h - 0.20, h - 0.04, -w / 2, w / 2, skip="t")
    P.box(cloth, -L / 2 + 0.11, L / 2 - 0.11, h - 0.05, h - 0.045, -w / 2 + 0.11, w / 2 - 0.11, only="t")
    for x0, x1, z0, z1 in ((-L / 2, L / 2, -w / 2, -w / 2 + 0.1), (-L / 2, L / 2, w / 2 - 0.1, w / 2), (-L / 2, -L / 2 + 0.1, -w / 2 + 0.1, w / 2 - 0.1), (L / 2 - 0.1, L / 2, -w / 2 + 0.1, w / 2 - 0.1)):
        P.box(wood, x0, x1, h - 0.045, h, z0, z1)
    for x in (-L / 2 + 0.11, 0, L / 2 - 0.11):
        for z in (-w / 2 + 0.11, w / 2 - 0.11):
            P.cyl("black", x, h - 0.043, z, 0.055, 0.002, 8)
    for x in (-L / 2 + 0.22, L / 2 - 0.22):
        for z in (-w / 2 + 0.2, w / 2 - 0.2):
            P.box(wood, x - 0.07, x + 0.07, 0, h - 0.2, z - 0.07, z + 0.07)
    if P.near:
        R = kit.rng("balls")
        for k in range(11):
            c = ("sign_yellow", "sign_blue", "sign_red", "plum", "orange", "forest", "burgundy", "black", "white", "sign_yellow", "sign_blue")[k]
            P.ball(c, R.uniform(-L / 2 + 0.25, L / 2 - 0.25), h - 0.045 + 0.028, R.uniform(-w / 2 + 0.22, w / 2 - 0.22), 0.028, 6)
        P.tube("maple", [(-0.7, h + 0.012, -0.5), (0.75, h + 0.012, 0.1)], [0.013, 0.006], 5)
    P.solid(-L / 2, L / 2, 0, h, -w / 2, w / 2)


@kit.part("generic_trophy_case", "generic", "wall", tint=("wood",))
def trophy_case(P, wood="oak_light", w=2.0, h=2.05, d=0.42):
    """A lit glass case with plain cups on three shelves."""
    P.box(wood, -w / 2, w / 2, 0, 0.62, 0, d, skip="k")
    for i in range(3):
        a = -w / 2 + w * i / 3
        P.panel(wood, a + 0.01, a + w / 3 - 0.01, 0.06, 0.58, d + 0.002, 0.05, 0.008)
    P.box(wood, -w / 2, w / 2, h - 0.1, h, 0, d, skip="k")
    P.box("cream", -w / 2 + 0.03, w / 2 - 0.03, 0.62, h - 0.1, 0.0, 0.015, only="f")
    for s in (-1, 1):
        x = s * (w / 2 - 0.02)
        P.box(wood, x - 0.02, x + 0.02, 0.62, h - 0.1, 0, d, skip="k")
    P.box("bulb", -w / 2 + 0.1, w / 2 - 0.1, h - 0.125, h - 0.1, 0.05, 0.10)
    R = kit.rng("cups")
    for y in (0.62, 1.05, 1.48):
        if y > 0.7:
            P.box("glass", -w / 2 + 0.04, w / 2 - 0.04, y - 0.01, y, 0.02, d - 0.05)
        for i in range(5 if P.near else 3):
            m = 5 if P.near else 3
            x = -w / 2 + 0.2 + (w - 0.4) * i / (m - 1)
            hh = R.uniform(0.18, 0.34)
            with P.at(x, y, 0.2):
                if P.near:
                    trophy(P, R.choice(("brass", "steel", "brass")), hh)
                else:
                    P.box("brass", -0.05, 0.05, 0, hh, -0.05, 0.05)
    P.poly("glass", [(-w / 2 + 0.04, 0.62, d - 0.02), (w / 2 - 0.04, 0.62, d - 0.02), (w / 2 - 0.04, h - 0.1, d - 0.02), (-w / 2 + 0.04, h - 0.1, d - 0.02)])
    P.lamp(0, h - 0.2, d * 0.5, 0.25)
    P.solid(-w / 2, w / 2, 0, h, 0, d)


@kit.part("generic_board_plain", "generic", "wall", tint=("field",))
def board_plain(P, field="oak_dark", w=1.0, h=1.4, y=0.95):
    """A tall honours board: thin gilt lines where names would be, nothing to read."""
    P.box("oak", -w / 2, w / 2, y, y + h, 0, 0.03, skip="kf")
    P.panel("oak", -w / 2, w / 2, y, y + h, 0.03, 0.06, 0.008, c2=field)
    for k in range(9 if P.near else 0):
        v = y + 0.14 + (h - 0.36) * k / 8
        for s in (-1, 1):
            P.poly("brass", [(s * w / 4 - w * 0.15, v, 0.0235), (s * w / 4 + w * (0.10 if k % 3 else 0.15), v, 0.0235), (s * w / 4 + w * (0.10 if k % 3 else 0.15), v + 0.012, 0.0235), (s * w / 4 - w * 0.15, v + 0.012, 0.0235)])


@kit.part("generic_paper_lamp", "generic", "ceiling", drop=0.55)
def paper_lamp(P, drop=0.55, r=0.26):
    """A round paper lamp on a cord."""
    P.tube("black", [(0, 0, 0), (0, -drop, 0)], 0.004, 4, caps=False)
    n = 12 if P.near else 7
    k = 6 if P.near else 4
    P.lathe("bulb", [(r * math.sin(math.pi * i / k), -drop - r - r * 0.86 * math.cos(math.pi * i / k)) for i in range(k + 1)], n=n)
    P.lamp(0, -drop - r, 0, 1.1)


parts = kit.family(__name__)
