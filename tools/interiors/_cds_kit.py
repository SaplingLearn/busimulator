"""Materials and furniture of cds.py: the lobby, the cafe and the project floor of 665 Commonwealth Avenue.

What each piece looks like and from which picture: refs/survey/cds-inside.md. Nothing here carries a name or a logo.
"""
import math

from ._materials import M
from ._mesh import cross, dot, sub

MATERIALS = {
    "cds_steel": M((40, 43, 51), "metal", gloss=0.35), "cds_bronze": M((92, 85, 80), "metal", gloss=0.5), "cds_frame": M((46, 50, 56), gloss=0.2),
    "cds_oak": M((206, 170, 122), "wood", gloss=0.12), "cds_oak_floor": M((208, 174, 128), "boards_u", 0.14, 0.05, 0.12),
    "cds_slats": M((188, 144, 96), "boards", 0.055, 0.16, 0.05), "cds_ceiling": M((190, 138, 86), "boards_u", 0.10, 0.16, 0.05),
    "cds_stone": M((190, 180, 163), "tile", 0.6, 0.05, 0.22), "cds_concrete": M((160, 150, 137), "concrete", gloss=0.4), "cds_tread": M((198, 192, 180), "terrazzo", 1.0, 0.1, 0.1),
    "cds_white": M((232, 232, 228), gloss=0.1), "cds_board": M((240, 241, 240), gloss=0.5), "cds_black_stone": M((34, 33, 34), gloss=0.7), "cds_black": M((34, 35, 38), gloss=0.2),
    "cds_carpet": M((84, 87, 92), "carpet"), "cds_rug_red": M((198, 62, 38), "carpet"), "cds_rug_blue": M((38, 104, 178), "carpet"), "cds_red": M((186, 32, 36), "fabric"),
    "cds_teal": M((38, 152, 178), "fabric"), "cds_crate": M((226, 92, 38), gloss=0.15), "cds_ink": M((44, 60, 92)), "cds_ink_red": M((190, 56, 48)), "cds_ink_green": M((52, 128, 84)),
    "cds_note_y": M((246, 220, 96)), "cds_note_p": M((240, 140, 160)), "cds_note_b": M((132, 196, 226)), "cds_note_g": M((168, 212, 128)),
    "cds_menu": M((26, 28, 32), gloss=0.4), "cds_menu_text": M((246, 238, 220), glow=0.9, glow_on="always"), "cds_menu_warm": M((240, 170, 80), glow=0.9, glow_on="always"),
    "cds_screen": M((224, 232, 238), glow=0.7, glow_on="screen"), "cds_cove": M((255, 214, 150), glow=1.0, glow_on="always"),
}


def face(m, mat, pts, out):
    """A flat piece in the mesh's own right-handed frame, turned so that it is seen from the side `out` points to."""
    n = cross(sub(pts[1], pts[0]), sub(pts[-1], pts[0]))
    m._put(mat, pts if dot(n, out) >= 0 else pts[::-1])


def bucket(p, mat, r=0.36, low=0.28, seat=0.42, arm=0.60, back=0.80, n=7, spread=118):
    """The shell of a round-backed chair: seat, and a back that comes round to low arms."""
    ts = [math.radians(-spread + 2 * spread * k / n) for k in range(n + 1)]
    at = lambda t, q: (q * math.sin(t), -q * math.cos(t))
    top = lambda t: arm + (back - arm) * max(0.0, math.cos(t)) ** 0.8
    for a, b in zip(ts, ts[1:]):
        t = (a + b) / 2
        o = (math.sin(t), 0.2, -math.cos(t))
        P = lambda t, q, y: (at(t, q)[0], y, at(t, q)[1])
        face(p, mat, [P(a, r * 0.8, low), P(b, r * 0.8, low), P(b, r, top(b)), P(a, r, top(a))], (o[0], -0.2, o[2]))
        face(p, mat, [P(a, r - 0.09, seat - 0.02), P(b, r - 0.09, seat - 0.02), P(b, r - 0.05, top(b)), P(a, r - 0.05, top(a))], (-o[0], 0.2, -o[2]))
        face(p, mat, [P(a, r, top(a)), P(b, r, top(b)), P(b, r - 0.05, top(b)), P(a, r - 0.05, top(a))], (0, 1, 0))
    p.prism(mat, [(-r * 0.86, r * 0.62), (r * 0.86, r * 0.62), *[at(t, r - 0.07) for t in reversed(ts)]], low, seat)


def parts(K):
    def part(name, far=True, mount="floor", tags=""):
        def deco(f):
            p = K.part(name, mount, tags)
            f(p, p)
            if far:
                f(p.far, None)
        return deco

    @part("cds_shell")                                     # the teal chairs of the project floor: a shell on four oak legs
    def _(m, P):
        bucket(m, "fabric_tint", n=7 if P else 4)
        for s in (-1, 1):
            m.rod("cds_oak", (s * 0.30, 0, 0.27), (s * 0.20, 0.30, 0.14), 0.016, 4 if P else 3)
            m.rod("cds_oak", (s * 0.29, 0, -0.29), (s * 0.19, 0.30, -0.16), 0.016, 4 if P else 3)
        if P:
            P.tint("fabric_tint"), P.solid(-0.33, -0.33, 0.33, 0.33, 0.8)

    @part("cds_swivel")                                    # the red chairs of the lounges: the same shell on a black star
    def _(m, P):
        bucket(m, "fabric_tint", n=7 if P else 4)
        m.cyl("cds_black", 0, 0, 0.05, 0.30, 0.03, n=5, caps=False)
        for k in range(4):
            a = math.radians(45 + 90 * k)
            m.rod("cds_black", (0, 0.07, 0), (0.31 * math.cos(a), 0.015, 0.31 * math.sin(a)), 0.016, 3)
        if P:
            P.tint("fabric_tint"), P.solid(-0.33, -0.33, 0.33, 0.33, 0.8)

    def sofa(m, P, back):
        c = (lambda *a: m.chamfer_box("fabric_tint", *a, 0.04)) if P else (lambda *a: m.box("fabric_tint", *a))
        c(-0.44, 0.03, -0.44, 0.44, 0.42, 0.44)
        if back:
            c(-0.44, 0.42, -0.44, 0.44, 0.74, -0.18)
        if P:
            P.tint("fabric_tint"), P.solid(-0.44, -0.44, 0.44, 0.44, 0.74 if back else 0.42)
    part("cds_sofa")(lambda m, P: sofa(m, P, True))
    part("cds_sofa_flat")(lambda m, P: sofa(m, P, False))

    def cube(m, P, w):
        m.box("cds_black", -w + 0.05, 0, -0.32, w - 0.05, 0.04, 0.32)
        (m.chamfer_box("fabric_tint", -w, 0.04, -0.37, w, 0.44, 0.37, 0.03) if P else m.box("fabric_tint", -w, 0.04, -0.37, w, 0.44, 0.37))
        if P:
            P.tint("fabric_tint"), P.solid(-w, -0.37, w, 0.37, 0.44)
    part("cds_cube")(lambda m, P: cube(m, P, 0.37))
    part("cds_cube_long")(lambda m, P: cube(m, P, 0.76))

    @part("cds_pouffe")
    def _(m, P):
        m.lathe("fabric_tint", 0, 0, [(0.20, 0), (0.22, 0.03), (0.22, 0.42), (0.19, 0.45)] if P else [(0.22, 0), (0.22, 0.45)], 12 if P else 6)
        if P:
            P.tint("fabric_tint"), P.solid(-0.2, -0.2, 0.2, 0.2, 0.45)

    @part("cds_pouf_big")
    def _(m, P):
        m.lathe("fabric_tint", 0, 0, [(0.34, 0), (0.44, 0.10), (0.46, 0.22), (0.42, 0.36), (0.30, 0.43)] if P else [(0.4, 0), (0.44, 0.3), (0.3, 0.43)], 14 if P else 7)
        if P:
            P.tint("fabric_tint"), P.solid(-0.4, -0.4, 0.4, 0.4, 0.43)

    @part("cds_drum")                                      # low black round table on a cone
    def _(m, P):
        n = 14 if P else 7
        m.lathe("cds_black", 0, 0, [(0.20, 0), (0.12, 0.34)], n, False)
        m.cyl("cds_black", 0, 0, 0.34, 0.37, 0.42, n=n)
        if P:
            P.solid(-0.36, -0.36, 0.36, 0.36, 0.37)

    @part("cds_side")                                      # small black table one pulls over the knees
    def _(m, P):
        n = 12 if P else 6
        m.box("cds_black", -0.18, 0, -0.03, 0.18, 0.015, 0.03)
        m.box("cds_black", -0.03, 0, -0.20, 0.03, 0.015, 0.20)
        m.cyl("cds_black", 0, 0, 0.015, 0.62, 0.018, n=4, caps=False)
        m.cyl("cds_black", 0, 0, 0.62, 0.64, 0.25, n=n)
        if P:
            P.solid(-0.2, -0.2, 0.2, 0.2, 0.64)

    @part("cds_stool")                                     # white seat with a low back on oak legs
    def _(m, P):
        for x in (-1, 1):
            for z in (-1, 1):
                m.rod("cds_oak", (x * 0.21, 0, z * 0.20), (x * 0.12, 0.70, z * 0.11), 0.015, 4 if P else 3)
        if P:
            for a, b in (((-0.18, 0.26, 0.165), (0.18, 0.26, 0.165)), ((-0.17, 0.32, -0.16), (0.17, 0.32, -0.16)), ((-0.17, 0.32, -0.16), (-0.18, 0.26, 0.165)), ((0.17, 0.32, -0.16), (0.18, 0.26, 0.165))):
                m.rod("cds_oak", a, b, 0.009, 3)
        m.box("fabric_tint", -0.20, 0.70, -0.18, 0.20, 0.745, 0.20)
        m.box("fabric_tint", -0.20, 0.745, -0.20, 0.20, 0.90, -0.165)
        if P:
            P.tint("fabric_tint"), P.solid(-0.2, -0.2, 0.2, 0.2, 0.9)

    @part("cds_hightable")                                 # the long oak table of the lobby: 4.8 m, a panel at either end
    def _(m, P):
        m.box("cds_oak", -2.4, 0.98, -0.46, 2.4, 1.05, 0.46)
        for x in (-2.4, 2.33):
            m.box("cds_oak", x, 0, -0.46, x + 0.07, 0.98, 0.46)
        m.box("cds_oak", -2.33, 0.78, -0.03, 2.33, 0.98, 0.03)
        if P:
            for x in (-1.6, 0.0, 1.6):                     # sockets in the top
                m.box("cds_black", x - 0.12, 1.05, -0.05, x + 0.12, 1.056, 0.05)
            P.solid(-2.4, -0.46, 2.4, 0.46, 1.05)

    @part("cds_desk")                                      # white class table, 1.5 x 0.75
    def _(m, P):
        m.box("cds_white", -0.75, 0.70, -0.375, 0.75, 0.735, 0.375)
        for x in (-0.69, 0.65):
            for z in (-0.33, 0.29):
                m.box("cds_white", x, 0, z, x + 0.04, 0.70, z + 0.04)
        if P:
            m.box("cds_white", -0.65, 0.62, -0.31, 0.65, 0.70, -0.29)
            m.box("cds_black", -0.09, 0.735, -0.03, 0.09, 0.741, 0.03)
            P.solid(-0.75, -0.375, 0.75, 0.375, 0.735)

    @part("cds_task")                                      # black mesh-backed chair on five castors
    def _(m, P):
        for k in range(5 if P else 3):
            a = math.radians(90 + (72 if P else 120) * k)
            x, z = 0.27 * math.cos(a), 0.27 * math.sin(a)
            m.rod("cds_black", (0, 0.10, 0), (x, 0.06, z), 0.018, 3)
            if P:
                m.box("cds_black", x - 0.02, 0, z - 0.03, x + 0.02, 0.055, z + 0.03)
        m.cyl("steel_dark", 0, 0, 0.10, 0.42, 0.025, n=4, caps=False)
        m.box("fabric_tint", -0.23, 0.42, -0.22, 0.23, 0.48, 0.24)
        with m.at(0, 0.50, -0.23, rx=-8):
            m.box("fabric_tint", -0.21, 0.06, -0.02, 0.21, 0.46, 0.015)
            if P:
                m.box("cds_black", -0.03, -0.06, -0.045, 0.03, 0.30, -0.02)
        if P:
            for s in (-1, 1):
                m.box("cds_black", s * 0.27 - 0.02, 0.64, -0.14, s * 0.27 + 0.02, 0.665, 0.12)
                m.box("cds_black", s * 0.27 - 0.015, 0.46, -0.05, s * 0.27 + 0.015, 0.64, -0.01)
            P.tint("fabric_tint"), P.solid(-0.25, -0.25, 0.25, 0.25, 0.9)

    @part("cds_pod")                                       # a high-backed seat for one, with a small oak table on an arm
    def _(m, P):
        c = (lambda x0, y0, z0, x1, y1, z1, r=0.04: m.chamfer_box("fabric_tint", x0, y0, z0, x1, y1, z1, r)) if P else (lambda x0, y0, z0, x1, y1, z1, r=0: m.box("fabric_tint", x0, y0, z0, x1, y1, z1))
        c(-0.40, 0.03, -0.42, 0.40, 0.43, 0.30)
        c(-0.46, 0.03, -0.56, 0.46, 1.32, -0.42)
        c(-0.60, 0.03, -0.56, -0.46, 1.32, 0.22)
        if P:
            m.cyl("cds_black", 0.44, 0.12, 0.0, 0.66, 0.016, n=5, caps=False)
            P.tint("fabric_tint"), P.solid(-0.60, -0.56, 0.46, 0.30, 1.32)
        m.cyl("cds_oak", 0.24, 0.20, 0.66, 0.685, 0.24, n=12 if P else 6)

    @part("cds_bench")                                     # oak block of the seat steps with its red cushion, 2.2 m across the step
    def _(m, P):
        m.box("cds_oak", -1.1, 0, -0.30, 1.1, 0.40, 0.30)
        (m.chamfer_box("cds_red", -1.05, 0.40, -0.27, 0.45, 0.46, 0.27, 0.02) if P else m.box("cds_red", -1.05, 0.40, -0.27, 0.45, 0.46, 0.27))
        if P:
            P.solid(-1.1, -0.30, 1.1, 0.30, 0.44)

    @part("cds_pillow", far=False)
    def _(m, P):
        with m.at(0, 0.0, 0, rx=-20):
            m.chamfer_box("fabric_tint", -0.21, 0, -0.05, 0.21, 0.36, 0.05, 0.03)
            m.box("fabric_tint2", -0.21 + 0.06, 0.12, 0.05, 0.15, 0.17, 0.052)
            m.box("fabric_tint2", -0.21 + 0.06, 0.22, 0.05, 0.15, 0.27, 0.052)
        P.tint("fabric_tint"), P.tint("fabric_tint2")

    @part("cds_post", far=False)                           # queue post; the belt to the next one is drawn in the room
    def _(m, P):
        m.cyl("steel", 0, 0, 0, 0.02, 0.16, n=10)
        m.cyl("steel", 0, 0, 0.02, 0.96, 0.025, n=6)
        P.solid(-0.12, -0.12, 0.12, 0.12, 0.96)

    @part("cds_crates")                                    # orange moving crates, stacked
    def _(m, P):
        for k in range(5 if P else 1):
            y = 0.31 * k
            m.box("cds_crate", -0.28, y, -0.19, 0.28, y + (0.27 if P else 1.5), 0.19)
            if P:
                m.box("cds_crate", -0.30, y + 0.27, -0.21, 0.30, y + 0.31, 0.21)
                m.box("cds_black", -0.08, y + 0.17, 0.19, 0.08, y + 0.21, 0.193)
        if P:
            P.solid(-0.3, -0.21, 0.3, 0.21, 1.55)

    @part("cds_rover", far=False)                          # a prototype: a small car with a board, a battery and a mast
    def _(m, P):
        m.box("birch_ply", -0.13, 0.06, -0.19, 0.13, 0.075, 0.19)
        for x in (-0.15, 0.15):
            for z in (-0.12, 0.12):
                with m.at(x, 0.05, z, rz=90):
                    m.cyl("rubber_black", 0, 0, -0.018, 0.018, 0.05, n=8)
        m.box("cds_ink_green", -0.05, 0.085, -0.02, 0.06, 0.095, 0.10)
        m.box("cds_note_b", -0.06, 0.075, -0.16, 0.06, 0.12, -0.06)
        m.box("plastic_white", -0.015, 0.075, 0.12, 0.015, 0.24, 0.14)
        m.box("cds_black", -0.05, 0.24, 0.11, 0.05, 0.28, 0.15)
        for x in (-0.04, 0.02):
            m.rod("cds_ink_red", (x, 0.12, -0.08), (x + 0.03, 0.10, 0.04), 0.004, 3)

    @part("cds_drone", far=False)
    def _(m, P):
        m.box("cds_black", -0.06, 0.05, -0.08, 0.06, 0.10, 0.08)
        for x in (-1, 1):
            for z in (-1, 1):
                m.rod("cds_black", (0, 0.08, 0), (x * 0.18, 0.09, z * 0.18), 0.009, 4)
                m.cyl("plastic_grey", x * 0.18, z * 0.18, 0.115, 0.119, 0.11, n=9)
                m.rod("cds_black", (x * 0.18, 0.0, z * 0.18), (x * 0.18, 0.115, z * 0.18), 0.008, 3)

    @part("cds_kitbox", far=False)                         # a tray with a breadboard, wires and small boards
    def _(m, P):
        m.box("plastic_white", -0.16, 0, -0.11, 0.16, 0.02, 0.11)
        m.box("cds_note_y", -0.13, 0.02, -0.06, 0.02, 0.03, 0.04)
        m.box("cds_ink_green", 0.05, 0.02, -0.07, 0.13, 0.03, 0.03)
        for k, c in enumerate(("cds_ink_red", "cds_ink", "cds_ink_green", "cds_black")):
            m.rod(c, (-0.10 + 0.03 * k, 0.03, 0.0), (0.0 + 0.03 * k, 0.06, -0.02), 0.004, 3)
            m.rod(c, (0.0 + 0.03 * k, 0.06, -0.02), (0.07 + 0.015 * k, 0.03, -0.04), 0.004, 3)

    @part("cds_syrups", far=False)
    def _(m, P):
        for k, c in enumerate(("#8a5a2c", "#5c3a22", "#c08a3a", "#b04a5a")):
            x = -0.18 + 0.12 * k
            m.lathe(c, x, 0, [(0.042, 0), (0.042, 0.19), (0.018, 0.25)], 8)
            m.cyl("cds_black", x, 0, 0.25, 0.31, 0.009, n=4)
            m.box("cds_black", x - 0.01, 0.30, 0, x + 0.01, 0.315, 0.06)

    @part("cds_tablet", far=False)                         # till: a tablet on a foot, a card reader before it
    def _(m, P):
        m.box("cds_black", -0.08, 0, -0.06, 0.08, 0.015, 0.06)
        m.cyl("cds_black", 0, 0, 0.015, 0.12, 0.015, n=5)
        with m.at(0, 0.20, 0, rx=-28):
            m.box("cds_black", -0.15, -0.10, -0.012, 0.15, 0.10, 0.004)
            m.quad("cds_screen", (-0.135, -0.085, 0.0045), (0.135, -0.085, 0.0045), (0.135, 0.085, 0.0045), (-0.135, 0.085, 0.0045))
        m.box("cds_black", 0.24, 0, 0.02, 0.32, 0.03, 0.16)

    @part("cds_snacks")                                    # wire rack with bags
    def _(m, P):
        for x in (-0.3, 0.3):
            for z in (-0.17, 0.17):
                m.rod("cds_black", (x, 0, z), (x, 1.35, z), 0.011, 4 if P else 3)
        for k, y in enumerate((0.12, 0.45, 0.78, 1.11)):
            m.box("cds_black", -0.3, y, -0.17, 0.3, y + 0.015, 0.17)
            for i in range(5 if P else 1):
                w = 0.105 if P else 0.54
                x = -0.27 + 0.11 * i
                m.box(("cds_note_y", "cds_crate", "cds_teal", "cds_ink_red")[(k + i * (k % 2)) % 4], x, y + 0.015, -0.12, x + w, y + 0.21, 0.12 - 0.03 * (i % 2))
        if P:
            P.solid(-0.3, -0.17, 0.3, 0.17, 1.35)

    def scribble(m, mat, a, b, t=0.011):
        """A pen stroke on a board, a and b in its plane."""
        L = math.dist(a, b)
        n = (-(b[1] - a[1]) / L * t / 2, (b[0] - a[0]) / L * t / 2)
        face(m, mat, [(a[0] - n[0], a[1] - n[1], 0.028), (b[0] - n[0], b[1] - n[1], 0.028), (b[0] + n[0], b[1] + n[1], 0.028), (a[0] + n[0], a[1] + n[1], 0.028)], (0, 0, 1))

    def boxed(m, c, x, y, w, h):
        for a, b in (((x, y), (x + w, y)), ((x + w, y), (x + w, y + h)), ((x + w, y + h), (x, y + h)), ((x, y + h), (x, y))):
            scribble(m, c, a, b)

    def lines(m, c, x, y, w, n):
        for k in range(n):
            scribble(m, c, (x, y - 0.055 * k), (x + w * (1 - 0.23 * ((k * 7) % 3)), y - 0.055 * k), 0.016)

    def notes(m, x, y, cols, rows, s=0.075, gap=0.10):
        for i in range(cols):
            for j in range(rows):
                if (i * 5 + j * 3) % 7 == 0:
                    continue
                c = ("cds_note_y", "cds_note_p", "cds_note_b", "cds_note_g")[(i // 2 + j) % 4]
                a, b = x + gap * i + 0.008 * ((i * 3 + j) % 3), y - gap * j + 0.006 * ((i + j * 2) % 3)
                face(m, c, [(a, b, 0.03), (a + s, b, 0.03), (a + s, b + s, 0.03), (a, b + s, 0.03)], (0, 0, 1))

    def panel(m, w):
        m.box("cds_board", -w / 2, 0.75, 0, w / 2, 2.25, 0.025, "-z")
        m.box("steel", -w / 2, 0.72, 0, w / 2, 0.75, 0.07, "-z")

    @part("cds_plan", mount="wall")                        # writable wall: a flow of boxes and arrows, a list, a graph
    def _(m, P):
        panel(m, 3.6)
        if not P:
            return
        for k in range(4):
            boxed(m, "cds_ink", -1.65 + 0.52 * k, 1.75, 0.34, 0.2)
            lines(m, "cds_ink", -1.61 + 0.52 * k, 1.88, 0.24, 2)
            if k < 3:
                scribble(m, "cds_ink_red", (-1.31 + 0.52 * k, 1.85), (-1.13 + 0.52 * k, 1.85))
                scribble(m, "cds_ink_red", (-1.18 + 0.52 * k, 1.89), (-1.13 + 0.52 * k, 1.85))
        boxed(m, "cds_ink_green", -1.1, 1.25, 0.5, 0.26)
        scribble(m, "cds_ink_red", (-0.85, 1.73), (-0.85, 1.53))
        lines(m, "cds_ink", -1.65, 1.45, 0.42, 6)
        scribble(m, "cds_ink", (0.65, 1.15), (0.65, 1.95)), scribble(m, "cds_ink", (0.65, 1.15), (1.65, 1.15))
        pts = [(0.67, 1.2), (0.85, 1.32), (1.0, 1.29), (1.2, 1.55), (1.38, 1.6), (1.6, 1.88)]
        for a, b in zip(pts, pts[1:]):
            scribble(m, "cds_ink_red", a, b, 0.016)
        lines(m, "cds_ink_green", 0.0, 1.5, 0.45, 5)
        notes(m, -0.3, 1.02, 5, 2)

    @part("cds_wall_notes", mount="wall")                  # writable wall in columns, covered with sticky notes
    def _(m, P):
        panel(m, 2.4)
        if not P:
            notes(m, -1.05, 1.9, 4, 3, 0.35, 0.5)
            return
        for k in range(4):
            x = -1.12 + 0.57 * k
            lines(m, "cds_ink", x, 2.12, 0.3, 1)
            if k:
                scribble(m, "cds_ink", (x - 0.05, 0.9), (x - 0.05, 2.15), 0.007)
            notes(m, x, 1.92, 5, (8, 6, 4, 7)[k])
