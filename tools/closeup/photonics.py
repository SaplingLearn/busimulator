"""The Photonics Center (8 St Mary's St, way/29581513): the whole building, from its shape to its door handles.
Nine storeys: a base of three over the whole plot, six brick ones above it that stand 5 m back from St Mary's St,
four crowned towers in a row along each long side with narrow recessed links between them, and a glass box
window at each end. Sources, sizes and what is not known: refs/survey/photonics-as-built.md.

build() is the landmark (main and detail tier) and finish() the close tier. No lettering anywhere: the real
base carries the building's name on two sides. The street climbs to the bridge in fact, so the real front door
is a storey above the one on Babbitt St; the game's ground is flat and both are at its level.

Everything is in the building's own grid: x metres from the north-west corner along Babbitt St, v metres from
Babbitt St toward the turnpike, both on the mapped outline; walls stand OUT in front of it. A Front is one wall
with its own running coordinate (x on the long sides, v on the short ones), o metres out of it.
"""
import math
import random

from . import kit as K

G = None

BUILDINGS = {"way/29581513"}

PLAIN = {
    "phot_base_concrete": (201, 192, 174),       # the pale base, sills and copings
    "phot_ledge_concrete": (184, 176, 160),      # its projecting courses, soffits
    "phot_granite": (142, 142, 136),
    "phot_wall_brick": (148, 108, 88),            # its brick: browner and paler than the red of the houses around it
    "phot_rib_brick": (138, 94, 76),             # the corbelled bands over and under the narrow windows
    "phot_crown_alu": (198, 195, 181),           # the crowns' panels
    "phot_box_alu": (189, 185, 172),             # the box windows
    "phot_frame": (200, 202, 195),               # window aluminium, slats, rails
    "phot_door_alu": (194, 197, 192),          # the leaves of its doors (their own name: the streets' bake looks for doors)
    "phot_joint": (128, 122, 112),               # open joints of base and crowns
    "phot_canopy_steel": (169, 167, 158),
    "phot_canopy_panel": (186, 202, 200),        # its frosted glass from below, with the sky behind it
    "phot_louvre": (178, 168, 154),
    "phot_louvre_void": (70, 65, 61),
    "phot_lantern_panel": (226, 233, 229),       # white glass by day
    "phot_mast_metal": (217, 217, 210),
    "phot_dock_door": (154, 156, 154),
    "phot_glass": (96, 126, 132),
    "phot_glass_blind": (150, 170, 166),         # the same with a blind down behind it
}

OUT = 0.3                                                   # m: walls in front of the mapped outline (the generator's WALL_OUT)
BASE, FLUSH, HEAD = 13.4, 17.97, 40.8                       # tops: the base, the last flush storey, the brick
CROWN, LINK_TOP = 49.5, 48.0                                # the filed height; the crowns between the towers
PALE = 6.6                                                  # the base is stone up to here, brick above it
IN = 0.65                                                   # how far the links lie behind the towers
XW, XN = 4.8, 5.9                                           # upper west wall; its notch at the north-west corner ...
VN = 2.2                                                    # ... which is this deep
TOWERS = [(8.9 + 19 * k, 23.4 + 19 * k) for k in range(4)]
LINKS = [(a[1], b[0]) for a, b in zip(TOWERS, TOWERS[1:])]
BOX = (9.8, 21.2, 27.3, 41.0)                               # the box windows: v from, to, y from, to
BOX_OUT = 1.27
DEEP = 0.14                                                 # glass behind the face of the wall
DOOR_V = (13.2, 18.1)                                       # St Mary's St: the porch with the doors
RECESS = (10.1, 21.15)
STAND = 0.32                                                # the landing in front of it
ALLEY = (35.9, 53.9)                                        # Babbitt St: the recess in the ground storey
ALLEY_DEEP, ALLEY_H = 5.15, 4.6
DOCKS = ((68.5, 72.7), (74.3, 78.5))
NIGHT = [(15.0, 35.9)]


class Front:
    """A wall with its own running coordinate c: c0 at a and c1 at b (either way round)."""

    def __init__(self, a, b, c0, c1):
        self.w = K.Wall(a, b)
        self.c0, self.k = c0, self.w.L / (c1 - c0)

    def u(self, c):
        return (c - self.c0) * self.k

    def us(self, a, b):
        return sorted((self.u(a), self.u(b)))

    def rect(self, m, mat, a, b, y0, y1, o=0.0):
        self.w.rect(m, mat, *self.us(a, b), y0, y1, o)

    def box(self, m, mat, a, b, y0, y1, o0, o1, faces=None):
        self.w.box(m, mat, *self.us(a, b), y0, y1, o0, o1, faces)

    def top(self, m, mat, a, b, y, o0, o1):
        """A level face looking up."""
        self.w.box(m, mat, *self.us(a, b), y - 1, y, o0, o1, "t")

    def under(self, m, mat, a, b, y, o0, o1):
        self.w.box(m, mat, *self.us(a, b), y, y + 1, o0, o1, "b")

    def side(self, m, mat, c, y0, y1, o0, o1, toward):
        """An upright face across the wall at c that looks toward growing (1) or falling (-1) c."""
        u = self.u(c)
        self.w.box(m, mat, *((u - 1, u) if toward * self.k > 0 else (u, u + 1)), y0, y1, o0, o1, "r" if toward * self.k > 0 else "l")

    def at(self, c, o=0.0):
        return self.w.at(self.u(c), o)

    def P(self, c, y, o):
        return (self.u(c), y, o)

    def wall(self, m, mat, a, b, y0, y1, holes=(), o=0.0):
        """The wall from a to b between y0 and y1, open where holes (a, b, y0, y1) are. Its pieces lap by a few
        millimetres: where a long edge meets the corner of a shorter one the sky would show through as specks."""
        e = .003 if y1 - y0 > .1 else 0
        a, b = min(a, b), max(a, b)
        cut = [h for h in holes if h[0] < b - 1e-6 and h[1] > a + 1e-6 and h[2] < y1 - 1e-6 and h[3] > y0 + 1e-6]
        ys = sorted({y0, y1} | {y for h in cut for y in h[2:4] if y0 < y < y1})
        rows = []
        for lo, hi in zip(ys, ys[1:]):
            s, at = [], a
            for h in sorted(h for h in cut if h[2] <= lo + 1e-6 and h[3] >= hi - 1e-6):
                if h[0] > at + 1e-3:
                    s.append((at, h[0]))
                at = max(at, h[1])
            if b > at + 1e-3:
                s.append((at, b))
            if rows and rows[-1][2] == s:
                rows[-1][1] = hi
            else:
                rows.append([lo, hi, s])
        for lo, hi, s in rows:
            for p, q in s:
                self.rect(m, mat, p - e, q + e, lo - e, hi + e, o)

    def light(self, ctx, a, b, y0, y1, o, mat, spans=NIGHT):
        if ctx.lit is not None:
            u0, u1 = self.us(a, b)
            for on, off in spans:
                ctx.lit.wall(mat, self.w.at(u0, o), self.w.at(u1, o), y0, y1, (on, on, off, off))


class Pane:
    """One opening. o: the glass; face: the masonry in front of it. rows: heights of its level bars;
    slats: (from, to) of its zones of close level slats; posts: its uprights. All as places, not shares."""
    __slots__ = ("f", "a", "b", "y0", "y1", "o", "face", "posts", "rows", "slats", "sill", "kind")

    def __init__(self, f, a, b, y0, y1, face=0.0, kind="short", sill=True, posts=None):
        self.f, self.a, self.b, self.y0, self.y1, self.face, self.o = f, a, b, y0, y1, face, face - DEEP
        self.kind, self.sill = kind, sill
        self.posts = [(a + b) / 2] if posts is None else posts
        h = y1 - y0
        share = {"short": ((.64,), ()), "low": ((.6,), ()), "base": ((.17, .72, .86), ((.4, .6),)), "tall": ((.16, .8), ((.37, .62),)), "high": ((.14, .3, .84), ((.45, .68),)),
                 "link": ((.12, .55, .9), ((.24, .42), (.64, .82))), "slot": ((.1, .3, .75, .9), ((.42, .62),)), "wide": ((.22, .42, .72), ()), "plain": ((), ())}[kind]
        self.rows = [y0 + h * s for s in share[0]]
        self.slats = [(y0 + h * s, y0 + h * t) for s, t in share[1]]


class Shape:
    """What build() leaves for finish()."""

    def __init__(self, raw):
        self.raw = raw
        nw, sw = max(raw, key=lambda p: -p[0] * .5 + p[1]), min(raw, key=lambda p: p[0] * 1.5 + p[1])
        ne, se = max(raw, key=lambda p: p[0] * 1.5 + p[1]), max(raw, key=lambda p: p[0] * .5 - p[1])
        L = G.dist(nw, ne)
        e = ((ne[0] - nw[0]) / L, (ne[1] - nw[1]) / L)
        self.O, self.e, self.s = nw, e, (e[1], -e[0])        # s: toward the turnpike
        r = G.offset_ring(raw, OUT)
        n = {id(p): i for i, p in enumerate(raw)}
        self.corner = {k: r[n[id(p)]] for k, p in (("nw", nw), ("sw", sw), ("ne", ne), ("se", se))}
        g = {k: self.grid(p) for k, p in self.corner.items()}
        self.g = g
        c = self.corner
        self.N = Front(c["ne"], c["nw"], g["ne"][0], g["nw"][0])
        self.S = Front(c["sw"], c["se"], g["sw"][0], g["se"][0])
        self.W = Front(c["nw"], c["sw"], g["nw"][1], g["sw"][1])
        self.E = Front(c["se"], c["ne"], g["se"][1], g["ne"][1])
        self.south = lambda x: g["sw"][1] + (g["se"][1] - g["sw"][1]) * (x - g["sw"][0]) / (g["se"][0] - g["sw"][0])
        self.vn = g["nw"][1]
        self.xe = g["ne"][0]                                  # the east wall on Babbitt St
        self.xs = g["se"][0]
        self.U = Front(self.X(XW, VN), self.X(XW, self.south(XW)), VN, self.south(XW))      # upper west wall
        self.C = Front(self.X(XN, self.vn), self.X(XN, VN), self.vn, VN)                    # the notch, looking west
        self.panes = []

    def X(self, x, v):
        return (self.O[0] + self.e[0] * x + self.s[0] * v, self.O[1] + self.e[1] * x + self.s[1] * v)

    def grid(self, p):
        d = (p[0] - self.O[0], p[1] - self.O[1])
        return (d[0] * self.e[0] + d[1] * self.e[1], d[0] * self.s[0] + d[1] * self.s[1])


# ---- the shape -----------------------------------------------------------------------------------

def build(mesh, b, ctx, rng, vols):
    v = vols[0]
    v.style, v.bands, v.tint, v.use = "brick", (G.B_PHOTONICS, G.B_BRICK_GROUND, 3.0), None, "office"
    S = v.phot = Shape(G.oriented(v.rings[0], True))
    r = random.Random(G.h32(b.ref + "|photonics"))
    for f, north in ((S.N, True), (S.S, False)):
        long_base(mesh, S, f, north)
        long_upper(mesh, S, f, north)
    ends(mesh, S)
    west_base(mesh, ctx, S)
    babbitt(mesh, ctx, S)
    for f in (S.U, S.E):
        box_window(mesh, ctx, S, f)
    crowns(mesh, ctx, S)
    terrace(mesh, ctx, S)
    mast(mesh, ctx, S)
    for p in S.panes:
        glaze(mesh, ctx, r, p)
        dress(mesh.detail, p)
    ribs(mesh.detail, S)
    marks(mesh.detail, S)
    ctx.record(v.rings[0], 0.0, BASE)
    up = [S.X(XW + OUT, 0), S.X(XW + OUT, S.south(XW) - OUT), S.X(S.xs - OUT, S.south(S.xs) - OUT), S.X(S.xe - OUT, 0)]
    ctx.record(G.oriented(up, True), BASE, CROWN)
    return CROWN


def glaze(mesh, ctx, r, p):
    blind = r.random() < .3
    p.f.rect(mesh, "phot_glass_blind" if blind else "phot_glass", p.a, p.b, p.y0, p.y1, p.o)
    # one room a storey: a window through two storeys has two, and is dark behind its slats
    ys = [p.y0] + [y for z in p.slats for y in z] + [p.y1]
    for lo, hi in zip(ys[::2], ys[1::2]):
        if p.kind == "wide" or r.random() < .8:                # (the look in src/citylights.js thins them out again)
            on, off = 15.4 + 1.6 * r.random(), 19.5 + 4.2 * r.random()
            if r.random() < .12:                              # a laboratory that runs through the night
                on, off = 15.0, 35.9
            p.f.light(ctx, p.a + .07, p.b - .07, lo + .05, hi - .05, p.o + .006, r.choice(("lit_cool", "lit_neutral", "lit_neutral", "lit_soft")), [(on, off)])


def dress(d, p):
    """Frame, bars, slats and sill, as they read from across the street."""
    f, w = p.f, p.f.w
    u0, u1 = f.us(p.a, p.b)
    t = .075
    K.frame(d, w, "phot_frame", K.Rect(u0, u1, p.y0, p.y1), K.Rect(u0 + t, u1 - t, p.y0 + t, p.y1 - t), p.face + .02, p.o, "i")
    for c in p.posts:
        f.box(d, "phot_frame", c - .06, c + .06, p.y0 + t, p.y1 - t, p.o, p.o + .1, "flr")
    for y in p.rows:
        f.box(d, "phot_frame", p.a + t, p.b - t, y - .035, y + .035, p.o, p.o + .08, "fb" if y > 8 else "ftb")
    for lo, hi in p.slats:
        n = max(3, round((hi - lo) / .38))
        for k in range(n):
            y = lo + (hi - lo) * (k + .5) / n
            f.box(d, "phot_frame", p.a + .02, p.b - .02, y - .05, y + .05, p.o, p.face + .1, "fb" if y > 8 else "ftb")
    if p.sill:
        f.box(d, "phot_base_concrete", p.a - .06, p.b + .06, p.y0 - .24, p.y0, p.face, p.face + .07, "flrtb")


def hole(p):
    return (p.a, p.b, p.y0, p.y1)


def surround(mesh, S, f, a, b, y0, y1, panes, o=0.0, proud=.06):
    """A pale plate over a wide hole in the brick, with its windows in it. Returns the hole."""
    f.wall(mesh, "phot_base_concrete", a, b, y0, y1, [hole(p) for p in panes], o + proud)
    f.box(mesh.detail, "phot_base_concrete", a, b, y0, y1, o, o + proud, "lrtb")
    S.panes += panes
    return (a, b, y0, y1)


def long_base(mesh, S, f, north):
    """Storeys 1 to 3 of a long side: small windows in pale stone, then openings through two storeys in brick."""
    mine = []
    add = lambda *a, **k: mine.append(Pane(f, *a, **k))
    pl = lambda *a, **k: Pane(f, *a, face=.03, sill=False, **k)
    plates = []
    for k, (t0, t1) in enumerate(TOWERS):
        for a, b in ((t0 + 2.0, t0 + 6.6), (t0 + 7.9, t0 + 12.4)):
            add(a, b, 6.0, 12.6, kind="base")
    for a, b in LINKS:
        plates.append(surround(mesh, S, f, a + .2, b - .2, 6.0, 12.4, [pl(a + .2, b - .2, 6.0, 8.4), pl(a + .2, b - .2, 9.9, 12.4)], proud=.03))
    add(1.6, 5.1, 6.0, 12.6, kind="base")
    for c0, c1 in ((7.55, 8.7), (81.0, 82.1)):
        add(c0, c1, 6.2, 8.4, posts=())
        add(c0, c1, 9.9, 12.4, posts=())
    if north:
        for c0, c1 in ((3.0, 3.8), (7.6, 8.7), (11.2, 15.4), (17.1, 21.2), (23.9, 27.6), (30.3, 34.5), (55.3, 59.4), (62.1, 65.8)):
            add(c0, c1, 1.3, 3.6, kind="low", posts=() if c1 - c0 < 1.5 else None)
        holes = [(*ALLEY, -.2, ALLEY_H)] + [(*c, -.2, 4.2) for c in DOCKS]
    else:
        for t0, t1 in TOWERS:
            for a, b in ((t0 + 2.2, t0 + 6.3), (t0 + 8.1, t0 + 12.2)):
                add(a, b, 1.3, 3.6, kind="low")
        for a, b in LINKS:
            add(a + .4, b - .4, 1.3, 3.6, kind="low")
        for c0, c1 in ((3.0, 3.8), (7.6, 8.7), (81.0, 82.1)):
            add(c0, c1, 1.3, 3.6, kind="low", posts=())
        holes = []
    holes += [hole(p) for p in mine] + plates
    S.panes += mine
    lo, hi = f.c0, f.c0 + f.w.L / f.k
    lo, hi = min(lo, hi), max(lo, hi)
    f.wall(mesh, "phot_base_concrete", lo, hi, -.2, PALE, holes)
    f.wall(mesh, "phot_base_concrete", lo, 1.6, PALE, BASE, holes)
    f.wall(mesh, "phot_wall_brick", 1.6, hi, PALE, BASE, holes)
    open_ = [(*ALLEY, 0, 1)] + [(*c, 0, 1) for c in DOCKS] if north else []
    f.wall(mesh, "phot_granite", lo, hi, -.2, .5, open_, .05)
    for a, b in [(lo, ALLEY[0]), (ALLEY[1], DOCKS[0][0]), (DOCKS[0][1], DOCKS[1][0]), (DOCKS[1][1], hi)] if north else [(lo, hi)]:
        f.box(mesh.detail, "phot_granite", a, b, -.2, .5, 0, .05, "tlr")


def long_upper(mesh, S, f, north):
    """Storeys 4 to 9 of a long side: storey 4 flush, then towers and links."""
    xe = S.xe if north else S.xs
    lo = XN if north else XW
    far = xe + (0 if north else .06)                          # the links' plane meets the skewed east wall a little farther on
    mine = []
    add = lambda *a, **k: mine.append(Pane(f, *a, **k))
    flush, plates = [], []
    for t0, t1 in TOWERS:
        for a, b in ((t0 + 2.0, t0 + 6.6), (t0 + 7.9, t0 + 12.4)):
            add(a, b, 14.4, 16.8)
            add(a, b, 18.8, 26.2, kind="tall")
        w = [(t0 + 2.0, t0 + 6.9), (t0 + 7.55, t0 + 12.4)]
        plates.append(surround(mesh, S, f, t0 + 1.7, t0 + 12.7, 27.6, 40.3,
                               [Pane(f, a, b, y0, y1, .06, kind, False) for a, b in w for y0, y1, kind in ((27.9, 30.6, "short"), (31.9, 40.0, "high"))]))
    for a, b in LINKS:
        flush.append(surround(mesh, S, f, a - .05, b + .05, 14.1, 17.1, [Pane(f, a + .25, b - .25, 14.4, 16.8, .03, sill=False)], proud=.03))
    narrow = LINKS + ([(XN - .1, 9.1)] if north else [(6.4, 9.1)]) + [(80.7, 0)]
    for a, b in narrow:
        a, b = a + .2, (b - .2 if b else far)
        if (a, b) != (LINKS[0][0] + .2, LINKS[0][1] - .2) and (a < 20 or a > 78):
            add(a, b, 14.4, 16.8, posts=() if b - a < 2.4 else None)
        p = () if b - a < 2.4 else None
        add(a, b, 18.8, 26.2, -IN, "tall", posts=p)
        add(a, b, 28.0, 39.2, -IN, "link", posts=p)
    S.panes += mine
    holes = [hole(p) for p in mine if p.face == 0] + flush + plates
    back = [hole(p) for p in mine if p.face != 0]
    f.wall(mesh, "phot_wall_brick", lo, xe, BASE, FLUSH, holes)
    links = list(LINKS) + [(XN if north else 6.5, 8.9), (80.4, xe)]
    towers = list(TOWERS) + ([] if north else [(XW, 6.5)])
    for a, b in towers:
        f.wall(mesh, "phot_wall_brick", a, b, FLUSH, HEAD, holes)
        for c, way in ((a, -1), (b, 1)):
            if c > XW + .1:
                f.side(mesh, "phot_wall_brick", c, FLUSH, HEAD, -IN, 0, way)
                f.box(mesh.detail, "phot_base_concrete", c - .25, c + .25, FLUSH - .3, FLUSH + .05, 0, .3)
    for a, b in links:
        e = far if b == xe else b
        f.wall(mesh, "phot_wall_brick", a, e, FLUSH, HEAD, back, -IN)
        f.top(mesh, "phot_base_concrete", a, b, FLUSH, -IN, 0)
    # the pale band under the crowns runs in and out with the wall
    for a, b, o in [(a, b, 0) for a, b in towers] + [(a, far if b == xe else b, -IN) for a, b in links]:
        f.box(mesh, "phot_base_concrete", a, b, HEAD - .1, HEAD + .3, o - 2.2, o + .07, "ftb" if o else "ftblr")


def halves(mesh, f, y0, y1):
    """The pale post between the two halves of the wide window under a box window."""
    f.rect(mesh, "phot_base_concrete", 15.35, 15.65, y0 - .24, y1, .012)
    f.box(mesh.detail, "phot_base_concrete", 15.4, 15.6, y0 - .24, y1, .012, .14, "flrt")


def ends(mesh, S):
    """The brick end walls over the base, the notch at the north-west corner and the corner windows' short sides."""
    f = S.E
    s, n = S.south(S.xs), S.vn
    mine = [Pane(f, n + IN, n + IN + 1.25, 18.8, 26.2, 0, "tall", posts=()), Pane(f, n + IN, n + IN + 1.25, 28.0, 39.2, 0, "link", posts=()),
            Pane(f, s - IN - 1.25, s - IN, 18.8, 26.2, 0, "tall", posts=()), Pane(f, s - IN - 1.25, s - IN, 28.0, 39.2, 0, "link", posts=()),
            Pane(f, 26.0, 27.1, 33.0, 34.1, posts=()),
            Pane(f, 11.0, 15.35, 18.8, 26.2, 0, "wide"), Pane(f, 15.65, 20.0, 18.8, 26.2, 0, "wide")]
    f.wall(mesh, "phot_base_concrete", s, n, -.2, PALE)
    f.wall(mesh, "phot_wall_brick", s, n, PALE, FLUSH)
    f.wall(mesh, "phot_wall_brick", s - IN, n + IN, FLUSH, HEAD, [hole(p) for p in mine])
    f.box(mesh, "phot_base_concrete", s - IN, n + IN, HEAD - .1, HEAD + .3, -2.2, .07, "ftb")
    S.panes += mine
    halves(mesh, f, 18.8, 26.2)
    f = S.U
    s = S.south(XW)
    mine = [Pane(f, 5.05, 6.15, 33.0, 34.1, posts=()),
            Pane(f, 11.0, 15.35, 18.8, 26.2, 0, "wide"), Pane(f, 15.65, 20.0, 18.8, 26.2, 0, "wide"),
            Pane(f, 11.0, 15.35, 14.0, 17.2, 0, "short"), Pane(f, 15.65, 20.0, 14.0, 17.2, 0, "short")]
    f.wall(mesh, "phot_wall_brick", VN, s, BASE, HEAD, [hole(p) for p in mine])
    f.box(mesh, "phot_base_concrete", VN, s, HEAD - .1, HEAD + .3, -2.2, .07, "ftb")
    S.panes += mine
    halves(mesh, f, 14.0, 17.2)
    halves(mesh, f, 18.8, 26.2)
    # the notch: its brick side toward Babbitt St, and the corner window's short side
    back = K.Wall(S.X(XN, VN), S.X(XW, VN))
    back.rect(mesh, "phot_wall_brick", 0, back.L, BASE, HEAD)
    f = S.C
    mine = [Pane(f, S.vn, VN - .35, 14.4, 16.8, 0, posts=()), Pane(f, S.vn + IN, VN - .35, 18.8, 26.2, 0, "tall", posts=()),
            Pane(f, S.vn + IN, VN - .35, 28.0, 39.2, 0, "link", posts=())]
    f.wall(mesh, "phot_wall_brick", S.vn, VN, BASE, FLUSH, [hole(p) for p in mine])
    f.wall(mesh, "phot_wall_brick", S.vn + IN, VN, FLUSH, HEAD, [hole(p) for p in mine])
    f.box(mesh, "phot_base_concrete", S.vn + IN, VN, HEAD - .1, HEAD + .3, -2.2, .07, "ftb")
    S.panes += mine
    # corner posts where glass meets glass
    for c, y0s in (((XN, S.vn, .1, .1), ((14.4, 16.8),)), ((XN, S.vn + IN, .1, .1), ((18.8, 26.2), (28.0, 39.2))),
                   ((S.xe, S.vn + IN, -.1, .1), ((18.8, 26.2), (28.0, 39.2))), ((S.xs + .02, S.south(S.xs) - IN, -.1, -.1), ((18.8, 26.2), (28.0, 39.2)))):
        for y0, y1 in y0s:
            mesh.detail.box("phot_frame", S.X(c[0] + c[2] * .8, c[1] + c[3] * .8), S.e, .1, .1, y0, y1)


# ---- St Mary's St --------------------------------------------------------------------------------

def west_base(mesh, ctx, S):
    f, d = S.W, mesh.detail
    v0, v1 = S.vn, S.g["sw"][1]
    stone, r0, r1 = "phot_base_concrete", *RECESS
    slots = [Pane(f, 1.15, 2.65, 1.5, 11.5, 0, "slot", posts=(), sill=False), Pane(f, 23.6, 25.0, 1.5, 11.5, 0, "slot", posts=(), sill=False)]
    S.panes += slots
    holes = [hole(p) for p in slots]
    f.wall(mesh, stone, v0, 4.8, -.2, BASE, holes)
    f.wall(mesh, stone, r1, v1, -.2, BASE, holes)
    f.wall(mesh, stone, 4.8, r0, -.2, 9.4, (), -.3)
    f.side(mesh, stone, 4.8, -.2, 9.4, -.3, 0, 1)
    f.wall(mesh, stone, 4.8, r1, 9.4, BASE)
    f.under(mesh, stone, 4.8, r0, 9.4, -.3, 0)
    for y in (3.0, 4.15, 5.3, 6.45, 7.6, 8.75):               # the pale ledges beside the doors
        f.box(d, "phot_ledge_concrete", 4.8, r0, y, y + .16, -.3, -.1, "ftbr")
    # the channel beam that runs over them and over the recess
    f.box(mesh, "phot_ledge_concrete", 4.8, r1, 8.6, 9.4, 0, .16, "flrtb")
    f.under(mesh, "phot_ledge_concrete", r0, r1, 8.6, -2.1, 0)
    for lo, hi, o in ((8.6, 8.7, .24), (9.3, 9.4, .24)):
        f.box(d, "phot_ledge_concrete", 4.8, r1, lo, hi, .16, o, "flrtb")
    for c in (4.9, 10.2, 15.6, 21.05):
        f.box(d, "phot_ledge_concrete", c - .05, c + .05, 8.7, 9.3, .16, .24, "flr")
    # the recess: stone sides, a floor two steps up, glass at the back through both storeys
    D = 2.1
    f.side(mesh, stone, r0, STAND, 8.6, -D, -.3, 1)
    f.side(mesh, stone, r1, -.2, 8.6, -D, 0, -1)
    f.rect(mesh, "phot_glass", r0, r1, STAND, 8.6, -D)
    p0, p1 = DOOR_V
    front, top = -1.55, 3.6                                   # the porch with the doors stands in front of the glass
    f.rect(mesh, "phot_glass", p0, p1, STAND, top, front)
    for c, way in ((p0, -1), (p1, 1)):
        f.side(mesh, "phot_glass", c, STAND, top, -D, front, way)
    porch_glow(ctx, f, p0, p1, STAND + .1, top - .1, -D, front)
    f.box(mesh, "phot_box_alu", p0 - .25, p1 + .25, top, top + .45, -D, front + .3, "flrtb")
    f.light(ctx, p0 + .1, p1 - .1, STAND + .1, top - .1, front + .006, "lit_soft")
    for a, b in ((r0, p0), (p1, r1)):
        f.light(ctx, a + .1, b - .1, STAND + .1, 4.4, -D + .006, "lit_soft")
    f.light(ctx, r0 + .1, r1 - .1, 4.75, 8.5, -D + .006, "lit_soft")
    for c in (r0 + .06, 11.6, p0, p1, 19.6, r1 - .06):        # its bars
        f.box(d, "phot_frame", c - .06, c + .06, STAND, 8.6, -D, -D + .12, "flr")
    for c in (14.43, 15.65, 16.87):
        f.box(d, "phot_frame", c - .05, c + .05, top + .45, 8.6, -D, -D + .1, "flr")
    for y in (STAND + .1, 4.5, 5.6, 7.0, 8.53):
        for a, b in ((r0, p0), (p1, r1)) if y < 4 else ((r0, r1),):
            f.box(d, "phot_frame", a, b, y - .05, y + .05, -D, -D + .1, "ftb")
    platform(mesh, S)
    canopy(mesh, S)
    for c in (21.9, 23.1):                                    # two bare poles
        K.flagpole(d, f.w, f.u(c), 5.0, 2.6, 42, "phot_frame", iron="phot_canopy_steel", ball="phot_frame", effort=0)


def porch_glow(ctx, f, p0, p1, y0, y1, back, front):
    """The glass cheeks of a porch, lit from inside like its front."""
    if ctx.lit is None:
        return
    for c, way in ((p0, -1), (p1, 1)):
        a, b = f.at(c + way * .006, back + .1), f.at(c + way * .006, front - .06)
        n, m = f.at(c + way, 0), f.at(c, 0)
        s = K.Wall(a, b, n=(n[0] - m[0], n[1] - m[1]))
        ctx.lit.wall("lit_soft", s.a, s.b, y0, y1, (NIGHT[0][0],) * 2 + (NIGHT[0][1],) * 2)


PORCH = dict(back=-2.1, edge=1.75, ramp=(4.2, 12.4), pier=((12.8, 13.05), (18.35, 18.6)))


def platform(mesh, S):
    """Outside the doors: a landing two steps up, its ramp walled off from the pavement, and two piers with a
    lantern each beside the steps (they keep within 2.4 m of the wall: the pavement goes on past them)."""
    f, gr, st = S.W, "phot_granite", "phot_base_concrete"
    e0, e1, r0, r1 = 4.2, 19.3, *RECESS
    out = PORCH["edge"]
    f.top(mesh, gr, r0, r1, STAND, -2.1, -.3)
    f.top(mesh, gr, e0, e1, STAND, -.36, out)                  # (laps over the recess's floor: no crack for the feet)
    f.box(mesh, gr, r0, e1, -.2, STAND, -.4, 0, "f")
    f.side(mesh, gr, e1, -.2, STAND, 0, out, 1)
    # two risers before the doors
    a, b = 13.3, 18.1
    f.rect(mesh, gr, a, b, .16, STAND, out)
    f.box(mesh, gr, a, b, -.2, .16, out - .02, out + .34, "ftlr")
    # the ramp's wall, stepped at its north end, and its short return
    f.box(mesh, st, e0 - .3, 12.5, -.2, 1.0, out, out + .3, "flrtk")
    f.box(mesh, st, e0 - .3, e0, -.2, 1.0, 0, out, "lrt")
    f.box(mesh, st, 18.9, e1 + .3, -.2, 1.0, out - .45, out + .3, "flrtk")
    f.box(mesh, st, e1, e1 + .3, -.2, 1.0, 0, out - .45, "lrt")
    f.box(mesh, st, e1, r1, -.2, 1.0, -.3, 0, "flkt")          # and on to the recess's side: the steps are the only way up
    for c in (12.9, 18.5):
        f.box(mesh, st, c - .4, c + .4, -.2, 1.7, out - .5, out + .3, "flrk")
        f.box(mesh, "phot_ledge_concrete", c - .45, c + .45, 1.7, 1.8, out - .55, out + .35, "flrktb")
        f.box(mesh, "phot_lantern_panel", c - .32, c + .32, 1.8, 2.35, out - .42, out + .22, "flrk")
        f.box(mesh, "phot_ledge_concrete", c - .42, c + .42, 2.35, 2.43, out - .52, out + .32, "flrktb")


def canopy(mesh, S):
    """A wing of steel and glass out of the recess, narrower toward the street, hung on a fan of four tubes from
    one plate on the wall."""
    f, st = S.W, "phot_canopy_steel"
    w, P = f.w, f.P
    y, o0, o1 = 4.62, -1.5, 3.0
    A, B, a, b = 10.95, 20.35, 12.75, 18.75
    lift = lambda o: y + .1 * max(0, o)
    edge = [(A, o0), (A, 0.7), (a, o1), (b, o1), (B, 0.7), (B, o0)]
    # glass seen from above and from below
    for up in (True, False):
        for q in ([(A, o0), (A, .7), (B, .7), (B, o0)], [(A, .7), (a, o1), (b, o1), (B, .7)]):
            pts = [w.P(f.u(c), lift(o) + (.16 if up else .13), o) for c, o in q]
            G.lmb_quad(mesh, "glass_rail" if up else "phot_canopy_panel", pts, (0, 1 if up else -1, 0))
    # edge channels: deep at the wall, thin at the tip
    deep = lambda o: .36 - .06 * max(0, o)
    for (c0, p0), (c1, p1) in zip(edge, edge[1:]):
        q = [w.P(f.u(c0), lift(p0) - deep(p0) + .2, p0), w.P(f.u(c1), lift(p1) - deep(p1) + .2, p1), w.P(f.u(c1), lift(p1) + .2, p1), w.P(f.u(c0), lift(p0) + .2, p0)]
        mesh.face(st, q)
        mesh.face(st, q[::-1])
    # ribs under the glass, across and along
    d = mesh.detail
    for t in (.17, .34, .5, .66, .83):
        c0, c1 = A + (B - A) * t, a + (b - a) * t
        K.tube(d, w, [P(c0, lift(0) + .02, o0), P(c0, lift(.7) + .02, .7), P(c1, lift(o1) + .06, o1)], K.flat_section(.07, .2), st, caps=False)
    for o in (0.0, 0.7, 1.45, 2.2):
        s = max(0, (o - .7) / (o1 - .7))
        K.tube(d, w, [P(A + (a - A) * s, lift(o) + .07, o), P(B + (b - B) * s, lift(o) + .07, o)], K.flat_section(.06, .1), st, caps=False)
    m = 15.6
    f.box(d, st, m - .3, m + .3, 10.3, 10.9, 0, .1)
    f.box(d, st, m - .22, m + .22, 10.45, 10.7, .1, .34)
    for c, o in ((13.4, 1.9), (14.9, 2.5), (16.3, 2.5), (17.8, 1.9)):
        K.tube(d, w, [P(m + (c - m) * .06, 10.55, .3), P(c, lift(o) + .16, o)], K.round_section(.045, 5), st, caps=False)


def terrace(mesh, ctx, S):
    """The base's roof before the upper west wall: a lantern box at each corner, a screen of slats between them."""
    f, d = S.W, mesh.detail
    v0, v1 = S.vn, S.g["sw"][1]
    st, fr = "phot_base_concrete", "phot_frame"
    mesh.face("roof_light", [(p[0], BASE, -p[1]) for p in (S.corner["nw"], S.corner["sw"], S.X(XN + .2, S.south(XN + .2)), S.X(XN + .2, v0))][:4])
    for f2, a, b in ((S.N, S.g["nw"][0], 8.9), (S.S, S.g["sw"][0], XW)):
        f2.box(mesh, st, a, b, BASE - .35, BASE + .05, 0, .06, "ftb")
    f.box(mesh, st, v0 - .06, v1 + .06, BASE - .35, BASE + .05, 0, .06, "ftb")
    for a, b, long_ in ((v0, v0 + 2.6, S.N), (v1 - 2.6, v1, S.S)):
        north = long_ is S.N
        top = 15.8
        x1 = 1.6
        q = [S.X(S.g["nw"][0] + .06, a + .06), S.X(x1, a + .06), S.X(x1, b - .06), S.X(S.g["nw"][0] + .06, b - .06)]
        mesh.prism("phot_lantern_panel", q, BASE, top - .1, top_mat=st)
        f.light(ctx, a + .1, b - .1, BASE + .1, top - .15, -.05, "lit_neutral")
        long_.light(ctx, S.g["nw"][0] + .1, x1 - .04, BASE + .1, top - .15, -.05, "lit_neutral")
        for k in range(6):
            y = BASE + .08 + (top - BASE - .14) * k / 5
            p = [f.at(a - (.1 if north else 0), .1), f.at(b + (0 if north else .1), .1), f.at(b + (0 if north else .1), -2.0), f.at(a - (.1 if north else 0), -2.0)]
            d.prism(fr, p, y - .06, y + .06, top_mat=fr, bottom=True)
    # a stone upstand beside each, then the screen
    s0, s1 = v0 + 5.1, v1 - 4.75
    for a, b in ((v0 + 2.6, s0), (s1, v1 - 2.6)):
        f.box(mesh, st, a, b, BASE, 15.0, -.4, 0, "flrtk")
    f.box(mesh, st, s0, s1, BASE, 13.8, -.4, 0, "ftk")
    n = 4
    for k in range(n + 1):
        c = s0 + .1 + (s1 - s0 - .2) * k / n
        f.box(d, fr, c - .05, c + .05, 13.8, 15.2, -.3, -.18, "flrk")
    for k in range(6):
        y = 13.95 + .24 * k
        f.box(d, fr, s0, s1, y - .045, y + .045, -.18, -.06, "ftbk")
    for y in (13.75, 14.1, 14.45):                            # and a low rail along the notch
        S.N.box(d, fr, 1.6, 4.9, y - .05, y + .05, -.2, -.1, "ftbk")


# ---- Babbitt St ----------------------------------------------------------------------------------

def babbitt(mesh, ctx, S):
    """The way in from the lane: a recess 18 m wide behind two free piers; then two truck docks and a door."""
    f, d = S.N, mesh.detail
    a, b = ALLEY
    st, H, D = "phot_base_concrete", ALLEY_H, -ALLEY_DEEP
    f.top(mesh, "phot_ledge_concrete", a, b, .03, D, 0)
    f.under(mesh, "phot_ledge_concrete", a, b, H, D, 0)
    f.side(mesh, st, a, -.2, H, D, 0, 1)
    f.side(mesh, st, b, -.2, H, D, 0, -1)
    for c0, c1 in ((40.5, 42.8), (46.9, 49.2)):
        f.box(mesh, st, c0, c1, -.2, H, -1.2, 0, "flrk")
        f.box(d, "phot_granite", c0 - .03, c1 + .03, -.2, .5, -1.23, .03, "flrkt")
    p0, p1, front, top = 42.3, 47.3, -3.85, 3.3
    f.rect(mesh, "phot_glass", a, b, .5, 3.7, D)
    f.rect(mesh, st, a, b, 3.7, H, D)
    f.rect(mesh, "phot_granite", a, b, 0, .5, D)
    f.rect(mesh, "phot_glass", p0, p1, .03, top, front)
    for c, way in ((p0, -1), (p1, 1)):
        f.side(mesh, "phot_glass", c, .03, top, D, front, way)
    f.box(mesh, "phot_box_alu", p0 - .12, p1 + .12, top, H, D, front + .12, "flrb")
    for c, way in ((p0, -1), (p1, 1)):                        # frames of the porch's glass cheeks
        lo, hi = sorted((c, c + way * .06))
        for o in (D + .09, (D + front) / 2, front):
            f.box(d, "phot_frame", lo, hi, .03, top, o - .05, o + .05, "flrk")
        for y in (.09, 2.43, top - .05):
            f.box(d, "phot_frame", lo, hi, y - .05, y + .05, D, front, "lrtb")
    f.light(ctx, p0 + .1, p1 - .1, .15, top - .1, front + .006, "lit_soft")
    porch_glow(ctx, f, p0, p1, .15, top - .1, D, front)
    for c0, c1 in ((a, p0), (p1, b)):
        f.light(ctx, c0 + .1, c1 - .1, .6, 3.6, D + .006, "lit_soft")
        n = round((c1 - c0) / 1.3)
        for k in range(n + 1):
            c = c0 + .04 + (c1 - c0 - .08) * k / n
            f.box(d, "phot_frame", c - .035, c + .035, .5, 3.7, D, D + .09, "flr")
        for y in (.54, 2.6, 3.66):
            f.box(d, "phot_frame", c0, c1, y - .04, y + .04, D, D + .09, "ftb")
    for c0, c1 in DOCKS:
        f.rect(mesh, "phot_dock_door", c0, c1, 0, 4.2, -.4)
        f.under(mesh, st, c0, c1, 4.2, -.4, 0)
        for c, way in ((c0, 1), (c1, -1)):
            f.side(mesh, st, c, -.2, 4.2, -.4, 0, way)
            K.bollard(mesh, f.at(c - way * .14, .06), 0, 1.0, .115, "kit_yellow", effort=0)


# ---- the box windows -----------------------------------------------------------------------------

def box_window(mesh, ctx, S, f):
    """A pale metal case hung on the end wall over three storeys: four lights, narrow, wide, wide, narrow, in
    seven rows, and glass in its two cheeks behind slats."""
    a, b, y0, y1 = BOX
    al, d, O = "phot_box_alu", mesh.detail, BOX_OUT
    e = .38
    f.wall(mesh, al, a, b, y0, y1, [(a + e, b - e, y0 + .5, y1 - .45)], O)
    f.rect(mesh, "phot_glass", a + e, b - e, y0 + .5, y1 - .45, O - .12)
    f.top(mesh, al, a, b, y1, 0, O)
    f.under(mesh, "phot_ledge_concrete", a, b, y0, 0, O)
    f.light(ctx, a + e + .05, b - e - .05, y0 + .55, y1 - .5, O - .114, "lit_soft", [(15.6, 30.2)])
    for c, way in ((a, -1), (b, 1)):
        f.side(mesh, "phot_glass", c + way * -.06, y0 + .4, y1 - .4, 0, O, way)
        f.side(mesh, al, c, y0, y0 + .5, 0, O, way)
        f.side(mesh, al, c, y1 - .45, y1, 0, O, way)
        for o0, o1 in ((0, .1), (O - .22, O)):
            f.side(d, al, c, y0 + .5, y1 - .45, o0, o1, way)
        n = 26
        for k in range(n):
            y = y0 + .6 + (y1 - y0 - 1.1) * k / n
            if k % 5 in (3, 4):
                continue
            f.box(d, "phot_frame", min(c, c - way * .08), max(c, c - way * .08) + 0, y, y + .1, .1, O - .2, ("l" if way * f.k < 0 else "r") + "b")
    # frame round the glass, uprights and rows
    lo, hi = y0 + .5, y1 - .45
    u0, u1 = f.us(a + e, b - e)
    K.frame(d, f.w, "phot_frame", K.Rect(u0, u1, lo, hi), K.Rect(u0 + .08, u1 - .08, lo + .08, hi - .08), O + .02, O - .12)
    W = b - a - 2 * e
    for s in (1.3, 1.3 + (W - 2.6) / 2, W - 1.3):
        f.box(d, "phot_frame", a + e + s - .08, a + e + s + .08, lo, hi, O - .12, O + .05, "flr")
    for k in range(1, 7):
        y = lo + (hi - lo) * k / 7
        f.box(d, "phot_frame", a + e, b - e, y - .045, y + .045, O - .12, O + .01, "fb")


# ---- crowns and roof -----------------------------------------------------------------------------

def louvred(mesh, f, a, b, y0, y1, o, back=.35, posts=()):
    """A louvre in an opening of a crown: a dark ground on the main mesh, blades and posts on the detail one."""
    f.rect(mesh, "phot_louvre_void", a, b, y0, y1, o - back)
    for c, way in ((a, 1), (b, -1)):
        f.side(mesh.detail, "phot_crown_alu", c, y0, y1, o - back, o, way)
    f.under(mesh.detail, "phot_crown_alu", a, b, y1, o - back, o)
    n = round((y1 - y0) / .32)
    for k in range(n):
        y = y0 + (y1 - y0) * k / n
        w, (u0, u1) = f.w, f.us(a, b)
        w.face(mesh.detail, "phot_louvre", [(u0, y + .02, o - .05), (u1, y + .02, o - .05), (u1, y + .16, o - .05), (u0, y + .16, o - .05)])
        w.face(mesh.detail, "phot_louvre", [(u0, y + .16, o - .05), (u1, y + .16, o - .05), (u1, y + .27, o - .22), (u0, y + .27, o - .22)])
        w.face(mesh.detail, "phot_louvre", [(u0, y + .02, o - .22), (u1, y + .02, o - .22), (u1, y + .02, o - .05), (u0, y + .02, o - .05)])
    for c in posts:
        f.box(mesh.detail, "phot_crown_alu", c - .07, c + .07, y0, y1, o - .2, o + .01, "flr")


def crowns(mesh, ctx, S):
    al, d = "phot_crown_alu", mesh.detail
    y0 = HEAD + .3
    back = 7.0
    # the body between the towers, lower and farther back
    c = -IN - 1.5
    xw, xe = XW + 1.8, S.xs - 1.6
    body = [S.X(xw, S.vn - c), S.X(xw, S.south(xw) + c), S.X(xe, S.south(xe) + c), S.X(xe, S.vn - c)]
    mesh.prism(al, body, y0, LINK_TOP, top_mat="roof_gravel")
    for f in (S.N, S.S):
        for t0, t1 in TOWERS:
            o, m = -.35, (t0 + t1) / 2
            lo, hi, l0, l1 = 42.2, 47.4, m - 4.4, m + 4.4      # (three fifths of the panel's width and height, by the photographs)
            f.wall(mesh, al, t0, t1, y0, CROWN, [(l0, l1, lo, hi)], o)
            louvred(mesh, f, l0, l1, lo, hi, o, posts=(l0 + 2.2, m - .1, m + .1, l1 - 2.2))
            for x, way in ((t0, -1), (t1, 1)):
                f.side(mesh, al, x, y0, CROWN, o - back, o, way)
            f.box(mesh, al, t0, t1, LINK_TOP, CROWN, o - back, o, "k")
            f.top(mesh, "roof_light", t0, t1, CROWN, o - back, o)
            seams(d, f, t0, t1, y0, CROWN, o, (l0, l1, lo, hi))
            rail(d, f, [(t0 + .15, o - 2.2), (t0 + .15, o - .2), (t1 - .15, o - .2), (t1 - .15, o - 2.2)])
    # the ends
    for f, east in ((S.U, False), (S.E, True)):
        a, b = BOX[:2]
        m = (a + b) / 2
        s0, s1 = (S.vn + IN + 2.0, S.south(S.xs) - IN - 2.0) if east else (7.6, 23.2)
        o = -.3
        plate = o + (.12 if east else .3)
        lo, hi = (42.0, 47.0) if not east else (42.3, 46.8)
        f.wall(mesh, al, s0, s1, y0, CROWN, [(a, b, y0, CROWN)], o)
        for x, way in ((s0, -1), (s1, 1)):
            f.side(mesh, al, x, y0, CROWN, o - 5.0, o, way)
        f.box(mesh, al, s0, s1, LINK_TOP, CROWN, o - 5.0, o, "k")
        f.top(mesh, "roof_light", s0, s1, CROWN, o - 5.0, o)
        if east:
            opens = [(m - 3.0, m + 3.0), (a + .55, a + 1.15), (b - 1.15, b - .55)]
        else:
            opens = [(a + .5, a + 1.8), (b - 1.8, b - .5)]
        glass = [] if east else [(m - 3.0, m + 3.0, lo, hi)]
        f.wall(mesh, al, a, b, y0, CROWN + (0 if east else .15), [(p, q, lo, hi) for p, q in opens] + glass, plate)
        f.box(mesh, al, a, b, y0, CROWN + (0 if east else .15), o, plate, "lrtk" if not east else "lrt")
        for p, q in opens:
            louvred(mesh, f, p, q, lo, hi, plate, posts=(m - 1, m + 1) if q - p > 3 else ())
        for g0, g1, l, h in glass:                            # a pane of white glass that glows after dark
            p = Pane(f, g0, g1, l, h, plate, "wide", False)
            f.rect(mesh, "phot_glass_blind", g0, g1, l, h, p.o)
            dress(d, p)
            f.light(ctx, g0 + .1, g1 - .1, l + .1, h - .1, p.o + .006, "lit_soft", [(15.6, 30.2)])
        seams(d, f, s0, s1, y0, CROWN, o, (a, b, y0, CROWN))
        rail(d, f, [(s0 + .15, o - 2.0), (s0 + .15, o - .25), (s1 - .15, o - .25), (s1 - .15, o - 2.0)])
    # the laboratories' exhaust: four stacks in a row on one plenum near the east end, three pipes beside them, a hatch
    K.lab_fan(mesh, S.X(74.6, 17.0), S.s, LINK_TOP, 4.4, 1.2, .4, "phot_box_alu", 4, 1.75, effort=0)
    K.stack_row(mesh, S.X(74.6, 10.6), S.s, LINK_TOP, 3, 2.6, .15, .8, "phot_box_alu", None, effort=0)
    K.roof_hatch(d, S.X(40.0, 16.0), S.e, LINK_TOP, effort=1)


def seams(d, f, a, b, y0, y1, o, gap):
    """The level joints between the crown's panels."""
    y = y0 + .72
    while y < y1 - .2:
        f.wall(d, "phot_joint", a, b, y - .014, y + .014, [gap], o + .008)
        y += .74


def rail(d, f, path):
    pts = [f.P(c, CROWN, o) for c, o in path]
    K.pipe_rail(d, f.w, pts, .95, 2, "phot_frame", .035, 3.4, effort=0)


# ---- the mast --------------------------------------------------------------------------------------

def mast(mesh, ctx, S):
    """An open truss 24 m high beside the box window with a tube of light in three lengths before it."""
    f, mt = S.U, "phot_mast_metal"
    y0, y1, v0, v1 = 27.0, 51.4, 23.7, 25.1
    c, o = 24.46, 1.13
    for k in range(3):
        a, b = y0 + .15 + 8.1 * k, y0 + 7.95 + 8.1 * k
        mesh.prism(mt, [f.at(c + .1 * math.cos(math.pi * (j + .5) / 3), o + .1 * math.sin(math.pi * (j + .5) / 3)) for j in range(6)], a, b, top_mat=mt)
        f.light(ctx, c - .095, c + .095, a + .1, b - .1, o + .115, "lit_neutral")
        s = K.Wall(f.at(c + .115, o + .095), f.at(c + .115, o - .095), n=(f.at(1, 0)[0] - f.at(0, 0)[0], f.at(1, 0)[1] - f.at(0, 0)[1]))
        if ctx.lit is not None:
            ctx.lit.wall("lit_neutral", s.a, s.b, a + .1, b - .1, (15.0, 15.0, 35.9, 35.9))
    for v in (v0, v1):
        f.box(mesh, mt, v - .06, v + .06, y0, y1 - (2.6 if v == v1 else 0), .82, .94, "flrk")
    d = mesh.detail
    n = 16
    sec = K.flat_section(.05, .05)
    H = (y1 - 2.6 - y0) / n
    for k in range(n):
        p, q = (v0, v1) if k % 2 else (v1, v0)
        K.tube(d, f.w, [f.P(p, y0 + H * k, .88), f.P(q, y0 + H * (k + 1), .88)], sec, mt, caps=False)
    for k in range(9):
        y = y0 + H * 2 * k
        f.box(d, mt, v0, v1, y - .04, y + .04, .84, .92, "fkb")
        if y < HEAD:
            for v in (v0 + .1, v1 - .1):
                f.box(d, mt, v - .04, v + .04, y + .3, y + .38, 0, .85, "lrtb")
        if 1 < k < 8:                                         # short arms toward the turnpike
            f.box(d, mt, v1, 26.35, y - .04, y + .04, .84, .92, "fkbt")
    f.box(d, mt, v0 - .1, v1 + .1, y0 - .12, y0, .0, 1.3)


# ---- brick bands, lamps, joints ------------------------------------------------------------------

def ribs(d, S):
    """Corbelled courses above and below the windows of the links and the corners."""
    for f, north in ((S.N, True), (S.S, False)):
        e = S.xe if north else S.xs + .06
        for a, b in LINKS + [(XN if north else 6.5, 8.9), (80.4, e)]:
            for y0, y1 in ((FLUSH + .05, 18.5), (26.45, 27.75), (39.45, 40.6)):
                n = max(2, round((y1 - y0) / .26))
                for k in range(n):
                    y = y0 + (y1 - y0) * (k + .25) / n
                    f.box(d, "phot_rib_brick", a, b, y, y + .13, -IN, -IN + .07, "fb")
    for f, a, b in ((S.C, S.vn + IN - .07, VN), (S.E, S.vn + IN, S.vn + IN + 1.4), (S.E, S.south(S.xs) - IN - 1.4, S.south(S.xs) - IN)):
        for y0, y1 in ((17.2, 18.5), (26.45, 27.75), (39.45, 40.6)):
            n = round((y1 - y0) / .26)
            for k in range(n):
                y = y0 + (y1 - y0) * (k + .25) / n
                f.box(d, "phot_rib_brick", a, b, y, y + .13, 0, .07, "fb")


def marks(d, S):
    """Small white lamps at the towers' edges, a pale block under each crown, and the level joints of the pale base."""
    for f in (S.N, S.S):
        for t0, t1 in TOWERS:
            f.box(d, "phot_base_concrete", (t0 + t1) / 2 - .2, (t0 + t1) / 2 + .2, HEAD - .5, HEAD - .1, .06, .16, "flrb")
            for y in (13.95, 27.25):
                for c in (t0 + .9, t1 - .9):
                    f.box(d, "phot_lantern_panel", c - .1, c + .1, y, y + .2, 0, .12, "flrb")
    for f in (S.U, S.E):                                      # level joints of the end walls' brick, a few of the lamps
        gaps = [BOX] + [(p.a - .06, p.b + .06, p.y0 - .24, p.y1) for p in S.panes if p.f is f]
        a, b = (VN, S.south(XW) - .02) if f is S.U else (S.vn + IN + 1.5, S.south(S.xs) - IN - 1.5)
        for y in (17.97, 22.5, 27.1, 31.7, 36.25):
            f.wall(d, "phot_rib_brick", a, b, y - .025, y + .025, gaps, .008)
        for c, y in ((8.6, 27.4), (8.6, 36.5), (4.0, 36.5)):
            f.box(d, "phot_lantern_panel", c - .1, c + .1, y, y + .2, 0, .12, "flrb")
    f = S.W
    holes = [(1.15, 2.65, 1.5, 11.5), (23.6, 25.0, 1.5, 11.5), (4.8, 21.15, -1, 9.4)]
    lo, hi = S.vn, S.g["sw"][1]
    y = .9
    while y < 13:
        f.wall(d, "phot_joint", lo, hi, y - .016, y + .016, holes, .006)
        for f2 in (S.N, S.S):
            f2.wall(d, "phot_joint", S.g["nw"][0], 1.6, y - .016, y + .016, (), .006)
        y += .75
    side = {id(S.N): [(*ALLEY, -1, ALLEY_H)] + [(*c, -1, 4.2) for c in DOCKS], id(S.S): []}
    for f in (S.N, S.S):
        gaps = [(p.a, p.b, p.y0 - .25, p.y1) for p in S.panes if p.f is f] + side[id(f)]
        for y in (.9, 2.4, 3.9, 5.0):
            f.wall(d, "phot_joint", 1.6, S.xs, y - .014, y + .014, gaps, .006)


# ---- close by ------------------------------------------------------------------------------------

def finish(mesh, b, ctx, vols, top):
    S = getattr(vols[0], "phot", None)
    if S is None:
        return
    m, d = mesh.close, mesh.detail
    for p in S.panes:
        if p.y0 < 20:
            sash(m, p)
    front_doors(m, d, ctx, S)
    lane(m, d, ctx, S)


def sash(m, p):
    """Beads round each light, a drip under the sill and the joints of a window near the ground."""
    f = p.f
    low = p.y1 < 14
    f.box(m, "phot_frame", p.a, p.b, p.y0, p.y1, p.face, p.face + .02, "lrtb")
    xs = [p.a + .075] + sorted(p.posts) + [p.b - .075]
    ys = sorted([p.y0 + .075, p.y1 - .075] + p.rows + [y for z in p.slats for y in z])
    if low:
        for a, b in zip(xs, xs[1:]):
            for lo, hi in zip(ys, ys[1:]):
                if any(z[0] - .01 <= lo and hi <= z[1] + .01 for z in p.slats):
                    continue
                u0, u1 = f.us(a, b)
                o = K.Rect(u0 + .03, u1 - .03, lo + .02, hi - .02)
                K.frame(m, f.w, "phot_frame", o, K.Rect(o.u0 + .035, o.u1 - .035, o.y0 + .035, o.y1 - .035), p.o + .035, p.o, "i")
    if p.sill:
        f.box(m, "kit_seal", p.a, p.b, p.y0 - .02, p.y0 + .004, p.face, p.face + .024, "f")
        f.box(m, "phot_joint", (p.a + p.b) / 2 - .006, (p.a + p.b) / 2 + .006, p.y0 - .24, p.y0, p.face + .07, p.face + .073, "f")


def leaves(m, d, w, us, y, o, h, wd, head):
    """Single glazed leaves side by side, frames only: the pane and its light show through."""
    fr = "phot_door_alu"
    for u in us:
        a, b = u - wd / 2, u + wd / 2
        for t, k in ((d, 0), (m, 1)):
            for x0, x1, y0, y1 in ((a - .07, a, y, head), (b, b + .07, y, head), (a, b, y + h, y + h + .08)):
                w.box(t, fr, x0, x1, y0, y1, o, o + .1 + .02 * k, "flrb" if k else "f")
        K.frame(m, w, fr, K.Rect(a + .008, b - .008, y + .012, y + h - .008), K.Rect(a + .075, b - .075, y + .26, y + h - .09), o + .06, o)
        K.pull(m, w.out(o), b - .14, y + .75, y + 1.5, .06, "kit_steel", .015)
        w.box(m, "kit_steel", a + .1, b - .1, y + .98, y + 1.03, o + .05, o + .09, "ftb")
        w.box(m, "kit_steel", a + .02, a + .34, y + h - .08, y + h - .02, o + .06, o + .12, "flrb")
        w.box(m, "kit_steel", a, b, y, y + .015, o, o + .15, "ft")


def front_doors(m, d, ctx, S):
    f = S.W
    w = f.w
    p0, p1 = DOOR_V
    step = (p1 - p0) / 4
    leaves(m, d, w, [f.u(p0 + step * (k + .5)) for k in range(4)], STAND, -1.55, 2.4, 1.1, 3.6)
    w.rect(m, "kit_rubber", f.u(p0 + .3), f.u(p1 - .3), STAND, STAND + .001, 0)
    # lamps in the soffit over the landing, and in the canopy's root
    for c in (11.6, 13.6, 15.6, 17.6, 19.6):
        K.downlight(m, w, f.u(c), -1.0, 8.6, .1, "phot_frame", ctx=ctx, sides=6, effort=1)
    # the ramp's seven-bar rail, and rails at the steps
    out = PORCH["edge"]
    K.pipe_rail(m, w, [f.P(3.95, 1.0, .1), f.P(3.95, 1.0, out + .15), f.P(12.4, 1.0, out + .15)], .55, 5, "phot_frame", .016, 1.5, effort=1)
    K.pipe_rail(m, w, [f.P(19.45, 1.0, .1), f.P(19.45, 1.0, out + .1), f.P(18.95, 1.0, out + .1)], .55, 5, "phot_frame", .016, 1.5, effort=1)
    # slats of the two lanterns, lit after dark
    for c in (12.9, 18.5):
        for k in range(4):
            y = 1.88 + .13 * k
            f.box(m, "phot_frame", c - .38, c + .38, y - .015, y + .015, out - .48, out + .28, "flrktb")
        f.light(ctx, c - .3, c + .3, 1.84, 2.32, out + .226, "lit_neutral")
        u0, u1 = f.us(c - .3, c + .3)
        a, b = w.at(u1, out - .426), w.at(u0, out - .426)
        ctx.lit.wall("lit_neutral", a, b, 1.84, 2.32, (15.0, 15.0, 35.9, 35.9))
        for q in (out - .1,):                                 # upright joint of the pier
            f.box(m, "phot_joint", c - .4, c + .4, .78, .8, out + .3, out + .304, "f")
    # joints of granite and of the ramp's wall
    for k in range(1, 10):
        c = 4.2 + 1.45 * k
        if c < 18.5:
            f.w.box(m, "phot_joint", f.u(c) - .005, f.u(c) + .005, STAND - .01, STAND + .003, -.3, out, "t")
    for c in (5.8, 7.9, 10.0):
        f.box(m, "phot_joint", c - .007, c + .007, .02, .98, out + .3, out + .304, "f")
    f.box(m, "phot_joint", 3.9, 12.5, .5, .515, out + .3, out + .304, "f")


def lane(m, d, ctx, S):
    """Babbitt St: the doors in the recess, docks, a service door, wall lamps, and what a laboratory's back has."""
    f, w = S.N, S.N.w
    leaves(m, d, w, [f.u(43.15 + 1.65 * k) for k in range(3)], .03, -3.85, 2.3, 1.05, 3.3)
    for c in (37.4, 39.4, 44.8, 50.6, 52.6):
        K.downlight(m, w, f.u(c), -2.4, ALLEY_H, .11, "phot_frame", ctx=ctx, sides=6, effort=1)
    for c0, c1 in DOCKS:
        r = K.Rect(*f.us(c0, c1), 0, 4.2)
        K.overhead_door(m, w.out(-.4), r, "sectional", "phot_dock_door", "kit_steel", lites=4, lite_row=3, effort=1)
        for y in (.95, 1.9, 2.85, 3.6):
            f.rect(d, "phot_joint", c0 + .1, c1 - .1, y, y + .02, -.392)
        f.box(m, "kit_steel", c0, c1, 4.2, 4.28, 0, .02, "fb")
        for c, s in ((c0, 1), (c1, -1)):
            f.box(m, "kit_steel", c - .1 if s > 0 else c, c if s > 0 else c + .1, .5, 1.7, 0, .012, "flrt")
        K.wall_pack(m, w, f.u((c0 + c1) / 2), 4.75, "phot_canopy_steel", effort=1)
        K.glow(ctx, w, K.Rect(f.u((c0 + c1) / 2) - .14, f.u((c0 + c1) / 2) + .14, 4.68, 4.84), .16, "lit_neutral")
    K.door(m, w, f.u(81.55), 0, 1.0, 2.13, 1, "flush", "phot_dock_door", "phot_frame", handle="lever", metal="kit_steel", kick=True, closed_by=True, far=d)
    # a lamp on every pier of the ground storey, throwing its light down
    for c in (1.0, 5.6, 9.9, 16.25, 22.5, 28.9, 35.3, 41.65, 48.05, 54.5, 60.8, 67.2, 73.5, 79.7):
        u = f.u(c)
        w.box(d, "phot_canopy_steel", u - .13, u + .13, 3.98, 4.28, 0, .16, "flrb")
        w.box(m, "kit_lamp", u - .1, u + .1, 3.95, 3.98, .02, .14, "flrb")
        ctx.lit.wall("lit_warm", w.at(u - .11, .165), w.at(u + .11, .165), 4.0, 4.1, (15.0, 15.0, 35.9, 35.9))
        q = [w.P(u - .1, 3.945, .02), w.P(u + .1, 3.945, .02), w.P(u + .1, 3.945, .14), w.P(u - .1, 3.945, .14)]
        ctx.lit.face("lit_warm", q, [(15.0, 35.9)] * 4)
    # ordinary services between the last window and the docks (which ones are there is not known)
    K.louvre(m, w, K.Rect(*f.us(66.2, 67.0), 2.7, 3.5), "phot_louvre", .12, effort=1)
    K.sprinkler_connection(m, w, f.u(66.6), .85, effort=1)
