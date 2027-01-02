"""What the lecture halls of cas.py are furnished with (_cas_halls.py): folding seats in four covers, the counters of the case room, cloth panels; and what
is drawn right on a wall: sliding boards with what was last written on them, white boards, screens, wainscot, rails. What is READ about all this:
refs/survey/cas-inside.md. What stands on the boards and screens is invented."""
import math

from ._cds_kit import face
from ._materials import M
from ._mesh import Mesh

MATERIALS = {
    "cas_halls_green": M((74, 98, 84), "carpet"), "cas_halls_dark": M((74, 76, 82), "carpet"), "cas_halls_plumfloor": M((88, 82, 92), "carpet"), "cas_halls_brownfloor": M((104, 90, 80), "carpet"),
    "cas_halls_slate": M((40, 45, 46), gloss=0.12), "cas_halls_dust": M((58, 64, 65), gloss=0.05), "cas_halls_chalk": M((212, 214, 206)), "cas_halls_chalk_warm": M((226, 206, 140)),
    "cas_halls_front": M((88, 42, 34), "wood", gloss=0.2), "cas_halls_plum": M((70, 48, 70), gloss=0.15), "cas_halls_plum_light": M((112, 86, 110), gloss=0.15),
    "cas_halls_board": M((240, 241, 239), gloss=0.5), "cas_halls_blue": M((44, 78, 150)), "cas_halls_red": M((184, 56, 46)), "cas_halls_leaf": M((56, 128, 84)),
    "cas_halls_screen": M((226, 232, 236), glow=0.65, glow_on="screen"), "cas_halls_slide": M((52, 74, 108), glow=0.5, glow_on="screen"), "cas_halls_slide_warm": M((206, 122, 62), glow=0.55, glow_on="screen"),
    "cas_halls_blank": M((232, 232, 228)), "cas_halls_cove": M((255, 240, 214), glow=1.0), "cas_halls_nosing": M((176, 172, 158), gloss=0.3), "cas_halls_blind": M((168, 170, 168), "fabric"),
    "cas_halls_rib": M((214, 204, 184), "plaster"),
    # in the kit
    "cas_halls_shell_tint2": M((190, 186, 176), gloss=0.15), "cas_halls_brown": M((112, 76, 56), "fabric"), "cas_halls_rust": M((158, 62, 50), "fabric"), "cas_halls_cream": M((214, 198, 168), "fabric"),
    "cas_halls_cloth": M((120, 122, 128), "fabric"), "cas_halls_cloth_light": M((168, 170, 174), "fabric"),
}
Z = lambda p, y: (p[0], y, -p[1])
WIDE, SLIM = 0.57, 0.52                                    # m from seat to seat


def octagon(x0, x1, y0, y1, c):
    return [(x0 + c, y0), (x1 - c, y0), (x1, y0 + c), (x1, y1 - c), (x1 - c, y1), (x0 + c, y1), (x0, y1 - c), (x0, y0 + c)]


def standard(q, x, arm, near):
    """The iron between two seats with the arm rest on it."""
    q.box("steel_dark", x - 0.014, 0, -0.11, x + 0.014, 0.59, -0.02)
    if near:
        q.box("steel_dark", x - 0.022, 0, -0.17, x + 0.022, 0.018, 0.12)
        q.chamfer_box(arm, x - 0.026, 0.585, -0.20, x + 0.026, 0.617, 0.14, 0.008)
    else:
        q.box(arm, x - 0.026, 0.585, -0.20, x + 0.026, 0.617, 0.14)


def folding(q, near, w, arm, pad, shell, pattern, up):
    """One folding seat; the iron at its left is its own, the one at its right the next one's."""
    b = w / 2
    x0, x1 = -b + 0.032, b - 0.032
    standard(q, -b, arm, near)
    with q.at(0, 0.40, -0.155, rx=-9):
        if near:
            q.slab(shell, octagon(x0, x1, -0.01, 0.49, 0.05), -0.040, -0.018)
            q.slab(pad, octagon(x0 + 0.014, x1 - 0.014, 0.06, 0.475, 0.04), -0.018, 0.018)
            for mat, a, c, e, g in pattern:
                X, Y = lambda t: x0 + 0.02 + (x1 - x0 - 0.04) * t, lambda t: 0.075 + 0.385 * t
                q.quad(mat, (X(a), Y(e), 0.0192), (X(c), Y(e), 0.0192), (X(c), Y(g), 0.0192), (X(a), Y(g), 0.0192))
        else:
            q.box(shell, x0, -0.01, -0.040, x1, 0.49, -0.018, "-y")
            q.box(pad, x0 + 0.014, 0.06, -0.018, x1 - 0.014, 0.475, 0.018, "-z-y")
    if up:
        with q.at(0, 0.40, -0.075, rx=-78):
            q.box(shell, x0, -0.018, -0.06, x1, 0.0, 0.33)
            q.chamfer_box(pad, x0 + 0.01, 0.0, -0.04, x1 - 0.01, 0.045, 0.32, 0.014) if near else q.box(pad, x0 + 0.01, 0, -0.04, x1 - 0.01, 0.045, 0.32, "-y")
    else:
        q.box(shell, x0, 0.378, -0.155, x1, 0.40, 0.215)
        if near:
            q.chamfer_box(pad, x0 + 0.01, 0.40, -0.14, x1 - 0.01, 0.452, 0.225, 0.016)
            for mat, a, c, e, g in pattern[:3]:
                X, D = lambda t: x0 + 0.03 + (x1 - x0 - 0.06) * t, lambda t: 0.20 - 0.31 * t
                q.quad(mat, (X(a), 0.4534, D(e)), (X(c), 0.4534, D(e)), (X(c), 0.4534, D(g)), (X(a), 0.4534, D(g)))
        else:
            q.box(pad, x0 + 0.01, 0.40, -0.14, x1 - 0.01, 0.452, 0.225, "-y-z")
    if near:
        q.rod("steel_dark", (-b, 0.385, -0.085), (b, 0.385, -0.085), 0.012, 4)


#            name                     pitch  arm rest          pad                  shell                    pattern on it, as shares of the back: (cloth, x0, x1, y0, y1)
SEATS = {"cas_halls_chair": (WIDE, "oak", "fabric_tint", "cas_halls_shell_tint2", ()),
         "cas_halls_chair_steps": (SLIM, "plastic_black", "fabric_tint", "cas_halls_shell_tint2", ()),
         "cas_halls_chair_woven": (WIDE, "plastic_black", "cas_halls_brown", "plastic_black", (("cas_halls_rust", 0.0, 0.30, 0.0, 0.36), ("cas_halls_cream", 0.38, 0.62, 0.30, 0.68), ("cas_halls_rust", 0.70, 1.0, 0.62, 1.0),
                                                                                              ("cas_halls_cream", 0.08, 0.20, 0.72, 0.90), ("cas_halls_cream", 0.80, 0.92, 0.12, 0.30))),
         "cas_halls_chair_grey": (SLIM, "plastic_black", "cas_halls_cloth", "trim_cream", (("cas_halls_cloth_light", 0.0, 1.0, 0.14, 0.22), ("cas_halls_cloth_light", 0.0, 1.0, 0.44, 0.52), ("cas_halls_cloth_light", 0.0, 1.0, 0.74, 0.82)))}
TIPPED = {name: name.replace("chair", "tipped") for name in SEATS}       # the same with its seat up: nobody sits on that one
ARMS = {"oak": "cas_halls_arm", "plastic_black": "cas_halls_arm_dark"}


def parts(K):
    for name, (w, arm, pad, shell, pattern) in SEATS.items():
        for up in (False, True):
            p = K.part(TIPPED[name] if up else name, tags="seat row lecture")
            folding(p, True, w, arm, pad, shell, pattern, up), folding(p.far, False, w, arm, pad, shell, pattern, up)
            p.solid(-w / 2, -0.26, w / 2, 0.08 if up else 0.20, 0.90)
            for t in (pad, shell):
                if t.endswith(("_tint", "_tint2")):
                    p.tint(t)
    for arm, name in ARMS.items():                         # the iron that closes a row
        p = K.part(name, tags="seat row lecture")
        standard(p, 0, arm, True), standard(p.far, 0, arm, False)
        p.solid(-0.03, -0.2, 0.03, 0.14, 0.62)

    p = K.part("cas_halls_chair_case", tags="seat row lecture")      # a grey shell on a post that is bolted to the step, turning
    for q, near in ((p, True), (p.far, False)):
        q.cyl("steel_dark", 0, 0, 0.0, 0.40, 0.028, n=6 if near else 4, caps=False)
        if near:
            q.cyl("steel_dark", 0, 0, 0.0, 0.02, 0.11, n=8), q.box("steel_dark", -0.14, 0.395, -0.12, 0.14, 0.415, 0.12)
            q.slab("cas_halls_shell_tint2", octagon(-0.215, 0.215, 0.60, 0.92, 0.06), -0.235, -0.205)
            for s in (-1, 1):
                q.box("steel_dark", s * 0.12 - 0.015, 0.41, -0.225, s * 0.12 + 0.015, 0.66, -0.205)
            q.chamfer_box("fabric_tint", -0.22, 0.415, -0.20, 0.22, 0.465, 0.22, 0.018)
        else:
            q.box("cas_halls_shell_tint2", -0.215, 0.60, -0.235, 0.215, 0.92, -0.205), q.box("fabric_tint", -0.22, 0.415, -0.20, 0.22, 0.465, 0.22)
    p.tint("fabric_tint"), p.tint("cas_halls_shell_tint2"), p.solid(-0.21, -0.23, 0.21, 0.20, 0.90)
    for n in (6, 7):                                       # the long white counters for as many
        p, w = K.part(f"cas_halls_table_{n}", tags="table lecture"), n * 0.57 / 2 + 0.03
        for q, near in ((p, True), (p.far, False)):
            q.box("laminate_white", -w, 0.715, -0.21, w, 0.745, 0.21)
            q.box("arts_oak", -w + 0.02, 0.06, 0.165, w - 0.02, 0.715, 0.19, "+y")
            for x in (-w + 0.03, w - 0.03) if not near else [-w + 0.03 + (2 * w - 0.06) * k / 3 for k in range(4)]:
                q.box("arts_oak" if abs(x) > w - 0.1 else "steel_dark", x - 0.02, 0, -0.14, x + 0.02, 0.715, 0.165, "+y")
            if near:                                       # a strip with sockets
                q.box("plastic_black", -w + 0.10, 0.745, 0.13, w - 0.10, 0.765, 0.17, "-y")
        p.solid(-w, -0.21, w, 0.21, 0.745)

    for name, w, h, lit in (("cas_halls_panel", 1.05, 1.50, False), ("cas_halls_panel_lit", 0.90, 1.20, True)):       # cloth on a frame, before the wall
        p = K.part(name, mount="wall", tags="wall")
        for q in (p, p.far):
            q.box("fabric_tint", -w / 2, 0, 0.0, w / 2, h, 0.055, "-z") if not lit else q.box("fabric_tint", -w / 2, 0, 0.022, w / 2, h, 0.085, "-z")
            if lit:
                q.box("lamp_warm", -w / 2 - 0.035, -0.035, 0.0, w / 2 + 0.035, h + 0.035, 0.022, "-z")
        p.tint("fabric_tint")
        if lit:
            p.light(0, h + 0.12, 0.12, 0.45)


# ---- seats in rows -----------------------------------------------------------------------------------------------------

def spot(u, v, rot, x, z=0.0):
    """A place of a part's own frame on the plan."""
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    return u + x * c + z * s, v + x * s - z * c


def bank(I, r, rng, name, n, u, v, rot, y, tint=None, tint2=None, up=0.22, bend=None):
    """n seats side by side round (u, v), looking along rot, and the iron that closes the row. bend: (u, v) of the middle of the circle they stand on."""
    w, arm = SEATS[name][:2]
    R = math.dist((u, v), bend) if bend else 0
    def at(x):
        if not bend:
            return *spot(u, v, rot, x), rot
        t = math.atan2(u - bend[0], v - bend[1]) + x / R
        return bend[0] + R * math.sin(t), bend[1] + R * math.cos(t), -math.degrees(t)
    colours = {k: c for k, c in (("tint", tint), ("tint2", tint2)) if c}
    sign = 1 if not bend or spot(u, v, rot, 1)[0] > u else -1
    for i in range(n):
        a, b, turn = at(sign * (i - (n - 1) / 2) * w)
        I.put(r, TIPPED[name] if rng.random() < up else name, a, b, turn, y=y - r.y, loose=bool(bend), **colours)
    a, b, turn = at(sign * n / 2 * w)
    I.put(r, ARMS[arm], a, b, turn, y=y - r.y, loose=True)


# ---- on a wall: f is I.on_wall(), x to the right, y up from the room's floor, z into the room -----------------------------

def strokes(f, rng, x0, x1, y0, y1, z, mat, rows=4):
    """Lines of writing, as one sees them from the seats: dashes."""
    h = (y1 - y0) / rows
    for i in range(rows):
        x, y, end = x0 + rng.uniform(0, 0.08), y1 - h * (i + 0.6), x0 + (x1 - x0) * rng.uniform(0.5, 0.98)
        while x < end:
            w = min(rng.uniform(0.06, 0.20), x1 - x)
            f.quad(mat, (x, y - 0.009, z), (x + w, y - 0.009, z), (x + w, y + 0.009, z), (x, y + 0.009, z))
            x += w + rng.uniform(0.03, 0.07)


def line(f, mat, pts, z, w=0.011, closed=False):
    for a, b in zip(pts, pts[1:] + ([pts[0]] if closed else [])):
        L = math.dist(a, b) or 1
        n = (-(b[1] - a[1]) / L * w, (b[0] - a[0]) / L * w)
        f.quad(mat, (a[0] - n[0], a[1] - n[1], z), (b[0] - n[0], b[1] - n[1], z), (b[0] + n[0], b[1] + n[1], z), (a[0] + n[0], a[1] + n[1], z))


def ring(cx, cy, r, ry=None, n=12):
    return [(cx + r * math.cos(2 * math.pi * k / n), cy + (ry or r) * math.sin(2 * math.pi * k / n)) for k in range(n)]


def figure(f, kind, x0, x1, y0, y1, z, a, b):
    """A drawing of the lecture, in the colours a and b."""
    X, Y = lambda t: x0 + (x1 - x0) * t, lambda t: y0 + (y1 - y0) * t
    s = min(x1 - x0, y1 - y0)
    c = (X(0.5), Y(0.5))
    if kind in ("curve", "limit", "market"):
        line(f, a, [(X(0.06), Y(0.95)), (X(0.06), Y(0.08)), (X(0.96), Y(0.08))], z)
        if kind == "market":
            line(f, b, [(X(0.12), Y(0.85)), (X(0.85), Y(0.18))], z), line(f, a, [(X(0.12), Y(0.18)), (X(0.85), Y(0.85))], z)
        elif kind == "limit":
            line(f, b, [(X(t), Y(0.12 + 0.62 * (1 - math.exp(-4 * t)))) for t in [0.06 + 0.11 * k for k in range(9)]], z), line(f, a, [(X(0.06), Y(0.76)), (X(0.94), Y(0.76))], z, 0.005)
        else:
            line(f, b, [(X(0.06 + 0.1 * k), Y(0.12 + 0.75 * math.exp(-((k - 4.2) / 2.1) ** 2))) for k in range(10)], z)
    elif kind == "cell":
        line(f, a, ring(*c, s * 0.46, s * 0.38, 14), z, closed=True), line(f, b, ring(c[0] + s * 0.06, c[1], s * 0.15, n=10), z, closed=True)
        for dx, dy in ((-0.25, 0.12), (-0.22, -0.16), (0.28, 0.17)):
            line(f, a, ring(c[0] + s * dx, c[1] + s * dy, s * 0.06, s * 0.03, 6), z, closed=True)
    elif kind == "orbit":
        for k, q in ((0.14, 7), (0.29, 10), (0.46, 14)):
            line(f, a, ring(*c, s * k * 1.35, s * k, q), z, 0.007, True)
        for t, k in ((0.4, 0.14), (2.3, 0.29), (4.9, 0.46)):
            f.poly(b, [(x, y, z + 0.001) for x, y in ring(c[0] + s * k * 1.35 * math.cos(t), c[1] + s * k * math.sin(t), s * 0.035, n=7)])
        f.poly(b, [(x, y, z + 0.001) for x, y in ring(*c, s * 0.055, n=8)])
    elif kind == "triangle":
        line(f, a, [(X(0.1), Y(0.12)), (X(0.9), Y(0.12)), (X(0.9), Y(0.9))], z, closed=True), line(f, b, [(X(0.82), Y(0.12)), (X(0.82), Y(0.22)), (X(0.9), Y(0.22))], z, 0.006)
    elif kind == "tree":
        for p, q in (((0.5, 0.9), (0.2, 0.5)), ((0.5, 0.9), (0.8, 0.5)), ((0.2, 0.5), (0.08, 0.12)), ((0.2, 0.5), (0.34, 0.12)), ((0.8, 0.5), (0.66, 0.12)), ((0.8, 0.5), (0.92, 0.12))):
            line(f, a, [(X(p[0]), Y(p[1])), (X(q[0]), Y(q[1]))], z)
        for p in ((0.5, 0.9), (0.2, 0.5), (0.8, 0.5)):
            f.poly(b, [(x, y, z + 0.001) for x, y in ring(X(p[0]), Y(p[1]), s * 0.05, n=7)])
    elif kind == "bars":
        line(f, a, [(X(0.04), Y(0.95)), (X(0.04), Y(0.06)), (X(0.98), Y(0.06))], z, 0.007)
        for k, h in enumerate((0.42, 0.63, 0.34, 0.80, 0.55)):
            f.quad((a, b)[k % 2], (X(0.10 + 0.17 * k), Y(0.07), z), (X(0.22 + 0.17 * k), Y(0.07), z), (X(0.22 + 0.17 * k), Y(0.07 + h), z), (X(0.10 + 0.17 * k), Y(0.07 + h), z))


def boards(H, f, rng, columns, w, rows, lessons, x=0.0, h=1.14, sill=0.86):
    """Sliding black boards: `columns` beside each other, each w wide, with panels at the heights `rows` (over the floor, and how far before the wall);
    lessons: [(word or None, drawing or None), ...], panel by panel from the lower left."""
    top = max(y for y, _ in rows) + h
    for k in range(columns + 1):                           # the rails they run in
        a = x + (k - columns / 2) * w
        f.box("steel_dark", a - 0.03, sill - 0.10, 0, a + 0.03, top + 0.06, 0.15, "-z")
    f.box("steel_dark", x - columns * w / 2 - 0.03, top + 0.06, 0, x + columns * w / 2 + 0.03, top + 0.12, 0.16, "-z")
    f.box("arts_oak", x - columns * w / 2 - 0.03, sill - 0.09, 0, x + columns * w / 2 + 0.03, sill - 0.05, 0.22, "-z")          # the chalk ledge
    for k in range(3):
        f.box("cas_halls_chalk", x - w * 0.3 + 0.12 * k, sill - 0.05, 0.18, x - w * 0.3 + 0.12 * k + 0.08, sill - 0.038, 0.192, "-z-y")
    f.box("cas_halls_dust", x + w * 0.2, sill - 0.05, 0.165, x + w * 0.2 + 0.13, sill - 0.015, 0.215, "-z-y")
    lessons = list(lessons)
    for y, z in rows:
        for k in range(columns):
            a, b = x + (k - columns / 2) * w + 0.035, x + (k + 1 - columns / 2) * w - 0.035
            f.box("steel_dark", a, y, z, b, y + h, z + 0.016, "-z"), f.quad("cas_halls_slate", (a + 0.025, y + 0.025, z + 0.021), (b - 0.025, y + 0.025, z + 0.021), (b - 0.025, y + h - 0.025, z + 0.021), (a + 0.025, y + h - 0.025, z + 0.021))
            s, q = rng.uniform(0.1, 0.5), z + 0.026       # wiped, not washed
            f.quad("cas_halls_dust", (a + 0.1 + s, y + 0.10, q), (a + 0.9 + s, y + 0.06, q), (a + 1.1 + s, y + h - 0.16, q), (a + 0.2 + s, y + h - 0.10, q))
            word, pic = lessons.pop(0) if lessons else (None, None)
            q = z + 0.031
            if word:
                H.I._letters(f, word, a + (b - a) * 0.36, y + h - 0.20, q, (b - a) * 0.62, 0.15, mat="cas_halls_chalk")
            if word or pic:
                strokes(f, rng, a + 0.12, a + (b - a) * (0.48 if pic else 0.85), y + 0.12, y + h - (0.36 if word else 0.10), q, "cas_halls_chalk")
            if pic:
                figure(f, pic, a + (b - a) * 0.56, b - 0.12, y + 0.14, y + h - (0.34 if word else 0.14), q, "cas_halls_chalk", "cas_halls_chalk_warm")


def white(H, f, rng, x0, x1, y0, y1, panels, lessons):
    """A wall of white boards with a tray under it."""
    f.box("aluminium", x0 - 0.02, y0 - 0.02, 0, x1 + 0.02, y1 + 0.02, 0.012, "-z"), f.box("aluminium", x0, y0 - 0.045, 0, x1, y0 - 0.02, 0.075, "-z")
    w = (x1 - x0) / panels
    for k in range(panels):
        a, b = x0 + w * k + (0.006 if k else 0), x0 + w * (k + 1)
        f.quad("cas_halls_board", (a, y0, 0.018), (b, y0, 0.018), (b, y1, 0.018), (a, y1, 0.018))
        word, pic = lessons[k] if k < len(lessons) else (None, None)
        if word:
            H.I._letters(f, word, (a + b) / 2, y1 - 0.15, 0.024, w * 0.8, 0.12, mat="cas_halls_blue")
        if pic:
            figure(f, pic, a + 0.15, b - 0.15, y0 + 0.12, y1 - 0.32, 0.024, "cas_halls_blue", "cas_halls_red")
        elif word:
            strokes(f, rng, a + 0.12, b - 0.10, y0 + 0.15, y1 - 0.28, 0.024, ("cas_halls_blue", "cas_halls_leaf")[k % 2], 5)
    for k, mat in enumerate(("cas_halls_blue", "cas_halls_red", "cas_halls_leaf")):
        f.box(mat, x0 + 0.5 + 0.17 * k, y0 - 0.02, 0.045, x0 + 0.63 + 0.17 * k, y0 - 0.004, 0.062, "-z-y")


def screen(H, f, rng, x, y0, y1, w, z, title=None, pic=None, case=0.13):
    """A screen let down from its case; with a title something is shown on it."""
    f.box("plastic_white", x - w / 2 - 0.13, y1, 0 if z < 0.3 else z - 0.1, x + w / 2 + 0.13, y1 + case, z + 0.05, "-z")
    f.sheet("plastic_black", (x - w / 2 - 0.05, y0 - 0.05, z), (x + w / 2 + 0.05, y0 - 0.05, z), (x + w / 2 + 0.05, y1, z), (x - w / 2 - 0.05, y1, z))
    f.quad("cas_halls_screen" if title else "cas_halls_blank", (x - w / 2, y0, z + 0.008), (x + w / 2, y0, z + 0.008), (x + w / 2, y1 - 0.06, z + 0.008), (x - w / 2, y1 - 0.06, z + 0.008))
    f.rod("steel", (x - w / 2 - 0.06, y0 - 0.055, z), (x + w / 2 + 0.06, y0 - 0.055, z), 0.014, 5)
    if title:
        h, q = y1 - 0.06 - y0, z + 0.014
        f.quad("cas_halls_slide", (x - w * 0.5, y0 + h * 0.82, q), (x + w * 0.5, y0 + h * 0.82, q), (x + w * 0.5, y0 + h, q), (x - w * 0.5, y0 + h, q))
        H.I._letters(f, title, x, y0 + h * 0.91, q + 0.006, w * 0.8, h * 0.10, mat="cas_halls_screen")
        strokes(f, rng, x - w * 0.44, x + (-0.02 if pic else 0.4) * w, y0 + h * 0.14, y0 + h * 0.76, q, "cas_halls_slide", 5)
        if pic:
            figure(f, pic, x + w * 0.06, x + w * 0.44, y0 + h * 0.12, y0 + h * 0.74, q, "cas_halls_slide", "cas_halls_slide_warm")


def speaker(f, x, y, tilt=0.0):
    f.box("plastic_black", x - 0.11, y, 0.02, x + 0.11, y + 0.38, 0.20, "-z"), f.box("steel_dark", x - 0.09, y + 0.02, 0.20, x + 0.09, y + 0.36, 0.204, "-z")


# ---- along the walls of a room on steps ------------------------------------------------------------------------------------

def stepped(H, r, wall, rows, low, high, mat, thick=0.02, cap=None, skip=()):
    """A band on a side wall that goes up with the rows: [(from, to, y over the pavement)], from low to high over each. skip: [(from, to)] left free."""
    for a, b, y in rows:
        a, b = sorted((a, b))
        for s0, s1 in skip:
            if s0 < b and s1 > a:
                a, b = (a, s0) if s0 - a > b - s1 else (s1, b)
        if b - a < 0.06:
            continue
        with H.I.on_wall(r, wall, (a + b) / 2, y=y - r.y) as f:
            f.box(mat, -(b - a) / 2, low, 0, (b - a) / 2, high, thick, "-z")
            if cap:
                f.box(cap, -(b - a) / 2, high, 0, (b - a) / 2, high + 0.035, thick + 0.018, "-z")


def rail(H, r, pts, h=0.92, out=(0, 0), step=1.4):
    """A wooden hand rail along a wall: pts [(u, v, y over the pavement)] on the wall's face; out: the way into the room."""
    m = Mesh()
    P = lambda p, k, y: (p[0] + out[0] * k, p[2] + y, -(p[1] + out[1] * k))
    for a, b in zip(pts, pts[1:]):
        m.rod("arts_oak", P(a, 0.075, h), P(b, 0.075, h), 0.023, 6, True)
        L = math.dist(a[:2], b[:2])
        n = max(1, round(L / step))
        for k in range(n + 1):
            q = tuple(a[i] + (b[i] - a[i]) * (k + 0.5) / (n + 1) for i in range(3))
            m.rod("steel", P(q, 0.075, h - 0.02), P(q, 0.0, h - 0.07), 0.009, 4)
    H.I.stair_runs.append((m, (r,)))


def nosings(H, r, steps):
    """Pale strips on the edges of the steps of a gangway: [((u, v), (u, v), y)], the edge from a to b, the tread on its left."""
    m = Mesh()
    for a, b, y in steps:
        L = math.dist(a, b)
        n = (-(b[1] - a[1]) / L, (b[0] - a[0]) / L)
        q = [a, b, (b[0] + n[0] * 0.045, b[1] + n[1] * 0.045), (a[0] + n[0] * 0.045, a[1] + n[1] * 0.045)]
        face(m, "cas_halls_nosing", [Z(p, y + 0.003) for p in q], (0, 1, 0))
        o = (-n[0] * 0.003, -n[1] * 0.003)
        face(m, "cas_halls_nosing", [Z((a[0] + o[0], a[1] + o[1]), y + 0.003), Z((b[0] + o[0], b[1] + o[1]), y + 0.003), Z((b[0] + o[0], b[1] + o[1]), y - 0.03), Z((a[0] + o[0], a[1] + o[1]), y - 0.03)], (-n[0], 0, n[1]))
    H.I.stair_runs.append((m, (r,)))


def blinds(H, r, wall, drops):
    """Grey roller blinds over the windows of a wall, let down by so much each."""
    for (at, w, sill, head), drop in zip(H.panes(r, wall), drops):
        with H.I.on_wall(r, wall, at) as f:
            a, top = w / 2 + 0.05, min(head + 0.03, r.h - 0.02)
            f.box("cas_halls_blind", -a, top - 0.08, 0.004, a, top, 0.085, "-z")
            if drop:
                f.sheet("cas_halls_blind", (-a + 0.02, top - drop, 0.05), (a - 0.02, top - drop, 0.05), (a - 0.02, top - 0.08, 0.05), (-a + 0.02, top - 0.08, 0.05))
                f.box("plastic_grey", -a + 0.02, top - drop - 0.02, 0.042, a - 0.02, top - drop, 0.058)
