"""Student Village I (way/29927783), Student Village II (way/155291470) and the roof of its loading dock
(way/1284919694): the whole buildings, not only the close work. Sources, what is seen and what is not known:
refs/survey/stuvi-dorms.md. The three West Campus slabs (tools/closeup/west_slabs.py) are drawn with the same
helpers.

A wall is a Facade: a plain sheet in the wall's own material with holes, and in each hole a piece ("sprite") of
one of two atlas bands (paint()) or a flat panel. So a storey costs two triangles a window, brick and terracotta
keep their real-size pattern, and no window is stretched to fit a bay.
"""
import math
import random

from . import kit as K
from .land import foot, lowered
from .generic_walls import sheet

G = None  # the generator's namespace, set by closeup.load()

BUILDINGS = set()       # everything is drawn by build(), nothing is left for finish()

# Colours by eye from photographs in different light: the hues are sure, the shades are not. A little paler and
# greyer than they look on the walls, because the picture's film curve deepens them.
BRICK, PRECAST, CORE, OFFWHITE = "brick_90766a", "trim_concrete_cdc3b4", "precast_b9afa2", "painted_dddad2"
CREAM, TAUPE, SILVER, STONE, DOCK = "terracotta_d6c8b8", "terracotta_a2968f", "panel_b3b9bc", "trim_stone_cfc0ae", "panel_6e7072"
PLAIN = {
    BRICK: (144, 118, 106), PRECAST: (205, 195, 180), CORE: (185, 175, 162), OFFWHITE: (221, 218, 210),
    CREAM: (214, 200, 184), TAUPE: (162, 150, 143), SILVER: (179, 185, 188), STONE: (207, 192, 174), DOCK: (110, 112, 114),
    "stuvi_steel": (188, 192, 192), "stuvi_frame": (214, 216, 212), "stuvi_frame2": (218, 220, 220),
    "stuvi_cornice_metal": (62, 58, 56), "stuvi_joint_seal": (120, 112, 102), "stuvi_louvre": (158, 164, 167),
    "stuvi_obstruction_lamp": (176, 40, 34), "stuvi_canopy_glass": (188, 208, 208),
}

OUT = 0.3               # the walls stand this far outside the map's outline, as everywhere


# ---- the painted pieces ------------------------------------------------------------------------------
# name: (band, x0, y0, x1, y1 in the band's 128 x 64 cell, rows down; the glass as fractions of the piece, rows down)
SPRITES = {}
GLASS_T, GLASS_B = (92, 114, 118), (56, 72, 78)


def paint(cv):
    """Four pieces in B_TERRA, three in the right part of B_WEST_1. The left part of B_WEST_1 stays as it was: the
    single pane there is also the "sheet" of generic_walls.PANES, in houses all over the campus."""
    pale, white, dark = (214, 216, 212), (222, 224, 224), (62, 59, 57)
    off, silver, rib = (221, 218, 210), (179, 185, 188), (196, 189, 176)
    W1, T = G.B_WEST_1, G.B_TERRA
    # Student Village I: a storey of a glass bay, five lights over five low ones over the spandrel; its two-light
    # window; the gridded window of the ground floor
    piece(cv, "bay1", (W1, 58, 0, 128, 26), 6.6, 3.06, off, [(0.0, .10, 6.6, 2.42)], [1.32 * k for k in range(6)], [1.88], .1, .1)
    piece(cv, "win1", (W1, 58, 28, 92, 64), 2.5, 1.9, pale, [(.08, .08, 2.42, 1.82)], [1.25], [], .08, .08)
    piece(cv, "grid", (W1, 94, 28, 128, 64), 2.5, 3.2, pale, [(.08, .08, 2.42, 3.12)], [1.25], [.8, 1.6, 2.4], .08, .08)
    # Student Village II: the small window with its wide white post, a storey of a glass bay
    piece(cv, "win2", (T, 0, 0, 63, 31), 1.8, 1.4, white, [(.09, .09, 1.71, 1.31)], [.9], [], .26, .08)
    piece(cv, "bay2", (T, 65, 0, 128, 31), 6.0, 3.15, silver, [(0.0, .08, 6.0, 2.62)], [1.2 * k for k in range(6)], [.45, 2.2], .09, .06)
    # the West Campus slabs: a large pane over two low vents; the podium's grid of rounded openings
    piece(cv, "dorm", (T, 0, 33, 63, 64), 1.8, 1.65, dark, [(.07, .07, 1.73, 1.58)], [], [1.14], .07, .07)
    b, x0, y0, x1, y1 = SPRITES["dorm"][0]
    X, Y = (lambda x: x0 + x / 1.8 * (x1 - x0)), (lambda y: b * 64 + y0 + y / 1.65 * (y1 - y0))
    cv.rect(X(.86), Y(1.14), X(.94), Y(1.6), dark)
    comb(cv, (T, 65, 33, 128, 64), rib)


def piece(cv, name, cell, wide, tall, frame, sheets, us, ys, wu, wy):
    """Paint one piece: metres from its top left corner. sheets: panes; us, ys: bars over them, wu and wy wide."""
    b, x0, y0, x1, y1 = cell
    oy = b * G.BAND_H
    X, Y = (lambda x: x0 + x / wide * (x1 - x0)), (lambda y: y0 + y / tall * (y1 - y0))
    cv.rect(x0, oy + y0, x1, oy + y1, frame)
    for a, c, d, e in sheets:
        r = (X(a), Y(c), X(d), Y(e))
        G.register_opening(oy, *r)
        G.register_window(oy, *r)
        G.paint_glass(cv, oy, *r, GLASS_T, GLASS_B, None)
        cv.shade_v(r[0], oy + r[1], r[2], oy + r[1] + 1.2, .62, .97)
    for u in us:
        cv.rect(max(x0, X(u - wu / 2)), oy + Y(sheets[0][1]), min(x1, X(u + wu / 2)), oy + Y(sheets[0][3]), frame)
    for y in ys:
        cv.rect(x0, oy + Y(y - wy / 2), x1, oy + Y(y + wy / 2), frame)
    a, c, d, e = sheets[0]
    SPRITES[name] = (cell, (a / wide, c / tall, d / wide, e / tall))


def comb(cv, cell, rib, cols=8, rows=6):
    b, x0, y0, x1, y1 = cell
    oy = b * G.BAND_H
    G.register_opening(oy, x0, y0, x1, y1)
    G.register_window(oy, x0, y0, x1, y1)
    G.paint_glass(cv, oy, x0, y0, x1, y1, GLASS_T, GLASS_B, None)
    pw, ph = 3.7 / cols, 3.0 / rows

    def ribs(x, y):
        u, v = (x - x0) / (x1 - x0) * 3.7 % pw, (y - oy - y0) / (y1 - y0) * 3.0 % ph
        du, dv = abs(u - pw / 2) - (pw / 2 - .06 - .09), abs(v - ph / 2) - (ph / 2 - .06 - .09)
        return rib if math.hypot(max(du, 0), max(dv, 0)) > .09 else None
    cv.fill(x0, oy + y0, x1, oy + y1, ribs)
    SPRITES["comb"] = (cell, (0.0, 0.0, 1.0, 1.0))


# ---- a wall and its openings -----------------------------------------------------------------------------

class Job:
    """One building under way."""

    def __init__(self, mesh, ctx, b, use, share=1.0):
        self.mesh, self.far, self.near, self.ctx, self.b, self.use, self.share = mesh, mesh.detail, mesh.close, ctx, b, use, share

    def facade(self, a, b, tag):
        return Facade(self, K.Wall(a, b), tag)


class Facade:
    def __init__(self, t, w, tag):
        self.t, self.w, self.tag, self.holes, self.n = t, w, tag, [], 0

    def quad(self, name, u0, u1, y0, y1, o=0.0, sub=(0.0, 1.0, 0.0, 1.0), lit=None):
        """A piece (or the part sub = x0, x1, y0, y1 of it, rows down) on the wall. lit: the storey, for a room
        that is used in the evening; (material, spans): that light."""
        (b, x0, p0, x1, p1), g = SPRITES[name]
        self.n += 1                                         # a bay of its own for each, so each has its own room
        e, f = .25, .12                                     # a texel or so inside, where the piece ends
        X = lambda s: self.n % 60 + (x0 + e + (x1 - x0 - 2 * e) * s) / G.TEX_W
        V = lambda s: (b + (p0 + f + (p1 - p0 - 2 * f) * s) / G.BAND_H) / G.NBANDS
        self.t.mesh.wall("facade_0", self.w.at(u0, o), self.w.at(u1, o), y0, y1, (X(sub[0]), X(sub[1]), V(sub[3]), V(sub[2])))
        if lit is None or self.t.ctx.lit is None or self.t.use == "none":
            return
        if isinstance(lit, tuple):
            mat, spans = lit
        else:
            r = random.Random(G.h32(f"{self.t.b.ref}|{self.tag}|{lit}|{round(u0, 1)}"))
            room = G._room_schedule(r, self.t.use)
            if room is None or r.random() > self.t.share:
                return
            on, off, morning = room
            mat = "lit_warm" if r.random() < .6 else "lit_soft"
            spans = [(on, off)] + ([(29.6, 31.2)] if morning and off < 29 else [])
        fx = lambda s: (s - sub[0]) / (sub[1] - sub[0])
        fy = lambda s: (s - sub[2]) / (sub[3] - sub[2])
        s0, s1 = max(0.0, fx(g[0])), min(1.0, fx(g[2]))
        t0, t1 = max(0.0, fy(g[1])), min(1.0, fy(g[3]))
        L = self.w.L
        G._lit_quad(self.t.ctx, self.w.a, self.w.b, self.w.n, o + G.LIT_OUT, (u0 + (u1 - u0) * s0) / L, (u0 + (u1 - u0) * s1) / L,
                    y1 - (y1 - y0) * t1, y1 - (y1 - y0) * t0, mat, spans)

    def hole(self, u0, u1, y0, y1):
        self.holes.append(K.Rect(u0, u1, y0, y1))

    def window(self, name, u0, u1, y0, y1, **kw):
        self.hole(u0, u1, y0, y1)
        self.quad(name, u0, u1, y0, y1, **kw)

    def panel(self, mat, u0, u1, y0, y1):
        self.hole(u0, u1, y0, y1)
        self.w.rect(self.t.mesh, mat, u0, u1, y0, y1)

    def close(self, mat, y0, y1, u0=0.0, u1=None):
        """The wall itself, from y0 to y1, round every opening."""
        u1 = self.w.L if u1 is None else u1
        if u1 - u0 > .01:
            sheet(self.t.mesh, mat, self.w.part(u0, u1), y0, y1, [K.Rect(h.u0 - u0, h.u1 - u0, h.y0, h.y1) for h in self.holes])

    def glow(self, u0, u1, y0, y1, o, mat, spans):
        if self.t.ctx.lit is not None:
            G._lit_quad(self.t.ctx, self.w.a, self.w.b, self.w.n, o + G.LIT_OUT, u0 / self.w.L, u1 / self.w.L, y0, y1, mat, spans)

    def doors(self, u, pairs, h=2.4, top=3.3, mat="stuvi_frame", leaf=.95, side=0.0):
        """Pairs of glazed doors under a transom, side lights `side` wide: the glass on the main mesh, frames on the
        detail tier, pulls on the close one."""
        W = 2 * leaf * pairs
        a, c = u - W / 2 - side, u + W / 2 + side
        w, far, near = self.w, self.t.far, self.t.near
        self.hole(a - .08, c + .08, 0.0, top + .08)
        w.rect(self.t.mesh, "glass_dark", a - .08, c + .08, 0, top + .08, .0)
        for x in (a, c):
            w.box(far, mat, x - .08, x + .08, 0, top + .08, 0, .12, "flr")
        for y in (h + .06, top + .04):
            w.box(far, mat, a, c, y - .06, y + .06, 0, .11, "fb")
        for k in range(2 * pairs + 1):
            x = u - W / 2 + k * leaf
            w.box(far, mat, x - .07, x + .07, 0, top, 0, .1, "flr")
        for k in range(2 * pairs):
            x = u - W / 2 + k * leaf
            w.box(far, mat, x, x + leaf, 0, .3, 0, .07, "ft")
            w.box(far, mat, x, x + leaf, 1.0, 1.12, 0, .07, "ftb")
            K.pull(near, w, x + (leaf - .16 if k % 2 == 0 else .16), .8, 1.5, .1, "kit_steel", .016)
        self.glow(a, c, .05, top, 0.0, "lit_soft", [(15.5, 35.0)])


def ring_top(t, ring, y, mat="roof_gravel"):
    t.mesh.flat(mat, [ring], y, True)


def lip(t, ring, y0, y1, d, mat, m=None):
    """A thin projecting edge all round a roof."""
    ro = G.offset_ring(ring, d)
    m = m or t.mesh
    for i in range(len(ring)):
        j = (i + 1) % len(ring)
        m.wall(mat, ro[i], ro[j], y0, y1)
        m.face(mat, [(ring[i][0], y0, -ring[i][1]), (ring[j][0], y0, -ring[j][1]), (ro[j][0], y0, -ro[j][1]), (ro[i][0], y0, -ro[i][1])])


def box_on(t, w, u0, u1, d0, d1, y0, y1, mat, lid=None, m=None):
    """A box on a roof: u along the wall w, d metres BEHIND it."""
    ring = [w.at(u0, -d1), w.at(u0, -d0), w.at(u1, -d0), w.at(u1, -d1)]
    ring = G.oriented(ring, True)
    (m or t.mesh).prism(mat, ring, y0, y1, lid or "roof_light")
    return ring


def louvres(t, ring, y0, y1, mat, pitch=.5, m=None):
    """Horizontal blades round a roof screen."""
    ro = G.offset_ring(ring, .1)
    n = max(1, round((y1 - y0) / pitch))
    for i in range(len(ring)):
        w = K.Wall(ring[i], ring[(i + 1) % len(ring)])
        for k in range(1, n):
            y = y0 + (y1 - y0) * k / n
            w.box(m or t.far, mat, 0, w.L, y - .05, y + .05, 0, .1, "fb")


def nearest(w, p):
    """How far along the wall w the plan point p lies."""
    return (p[0] - w.a[0]) * w.eu[0] + (p[1] - w.a[1]) * w.eu[1]


def meet(p, q, r, s):
    """Where the line p-q meets the line r-s."""
    d, e = (q[0] - p[0], q[1] - p[1]), (s[0] - r[0], s[1] - r[1])
    k = d[0] * e[1] - d[1] * e[0]
    f = ((r[0] - p[0]) * e[1] - (r[1] - p[1]) * e[0]) / k
    return (p[0] + d[0] * f, p[1] + d[1] * f)


def frames(m, w, u0, u1, y0, y1, mat, posts=(), rails=(), wd=.08, o=.08, sill=None):
    """Frame, posts and rails of a window as bars in front of the painted ones."""
    for a, c in ((u0, u0 + wd), (u1 - wd, u1)):
        w.box(m, mat, a, c, y0, y1, 0, o, "flr")
    w.box(m, mat, u0 + wd, u1 - wd, y1 - wd, y1, 0, o, "fb")
    w.box(m, sill or mat, u0 - (.06 if sill else 0), u1 + (.06 if sill else 0), y0 - (.1 if sill else 0), y0 + (0 if sill else wd), 0, o + (.05 if sill else 0), "ft")
    for p, half in posts:
        w.box(m, mat, p - half, p + half, y0, y1, 0, o, "flr")
    for y in rails:
        w.box(m, mat, u0, u1, y - wd / 2, y + wd / 2, 0, o, "fb")


# ---- Student Village I --------------------------------------------------------------------------------------
# Three pieces: the east slab of 15 storeys, a link of 9, the west slab of 18 (the housing office's floor plans;
# photographs from the river). 195 ft (59.4 m) filed, taken as the west slab's parapet.
BASE1, FLOOR1 = 4.5, 3.06
F1 = lambda n: BASE1 + FLOOR1 * (n - 2)     # the foot of storey n
PAIR = .55                                  # the sill of the lower window of a pair over its floor
LONG_OUT = (("g", 6.5), ("w", 5.2), ("w", 5.7), ("w", 5.2), ("g", 3.9), ("w", 5.3), ("w", 5.2), ("g", 6.6))     # as on the west face from the south
LONG_IN = (("g", 6.6), ("b", 1.4), ("c", 11.2), ("w", 4.9), ("g", 3.9), ("w", 4.5), ("w", 4.5), ("g", 6.4))      # from the inner corner outwards


def fit(cols, L):
    k = L / sum(c[1] for c in cols)
    out, u = [], 0.0
    for kind, wd in cols:
        out.append((kind, u, u + wd * k))
        u += wd * k
    return out


def village1(mesh, b, ctx, rng, vols):
    r = vols[0].rings[0]
    if len(r) != 24:
        return G.landmark_default(mesh, b, ctx, rng, vols)
    t = Job(mesh, ctx, b, vols[0].use)
    inner_e = meet(r[19], r[20], r[6], r[7])            # where the link's faces reach the slabs
    inner_w = meet(r[7], r[8], r[18], r[19])
    east = [r[k] for k in range(0, 7)] + [inner_e, r[19], r[20], r[21], r[22], r[23]]
    west = [r[7]] + [r[k] for k in range(8, 19)] + [inner_w]
    roof9 = F1(10)
    # the link reaches into both slabs; its two faces stand between them
    link_n, link_s = K.Wall(inner_e, r[7]).out(OUT), K.Wall(inner_w, r[19]).out(OUT)
    link(t, link_n, link_s, roof9)
    slab(t, G.offset_ring(east, OUT), 15, roof9, True)
    slab(t, G.offset_ring(west, OUT), 18, roof9, False)
    ctx.record(east, 0.0, F1(16) + 1.0)
    ctx.record([inner_e, r[7], inner_w, r[19]], 0.0, roof9 + 1.0)
    ctx.record(west, 0.0, 59.4)
    return 59.4


def brick_windows(f, u0, u1, first, last, hidden=0.0, wide=2.5):
    """One column of two-light windows between u0 and u1, storeys first to last, joined two by two by a precast
    panel, with a thin belt under every pair."""
    c, h = (u0 + u1) / 2, 1.9
    a, z = c - wide / 2, c + wide / 2
    for n in range(first, last + 1):
        y = F1(n) + PAIR
        if y < hidden:
            continue
        f.window("win1", a, z, y, y + h, lit=n)
        if n % 2 == 0 and n < last:
            f.panel(PRECAST, a, z, y + h, F1(n + 1) + PAIR)
        if n <= 9:
            frames(f.t.far, f.w, a, z, y, y + h, "stuvi_frame", [(c, .05)] if n < 7 else (), (), .07, .07, PRECAST if n < 7 else None)


def belts(f, u0, u1, first, last, hidden=0.0):
    for n in range(first, last + 1, 2):
        y = F1(n) + PAIR
        if y > hidden and u1 - u0 > .05:
            f.w.rect(f.t.mesh, PRECAST, u0, u1, y - .27, y - .02, .05)


def glass_bay(f, u0, u1, first, last, name, floor, lights, cap, capmat, o=.4, foot=None, wrap=(False, False)):
    """A projecting bay of glass: a storey of it is one painted piece."""
    t, w = f.t, f.w
    y0, y1 = floor(first), floor(last + 1)
    f.hole(u0, u1, y0, y1 + cap)
    for n in range(first, last + 1):
        f.quad(name, u0, u1, floor(n), floor(n + 1), o, (0.0, lights / 5, 0.0, 1.0), lit=n)
    w.box(t.mesh, capmat, u0, u1, y1, y1 + cap, -.4, o, "flrt")
    w.box(t.mesh, capmat, u0, u1, y0, y1, -.02, o, "lrb")
    if foot:
        w.box(t.mesh, foot, u0, u1, y0 - .02, y0, 0, o, "b")
    # mullions the whole way up, the rails of the lower storeys
    m = t.far
    mat = "stuvi_frame" if name == "bay1" else "stuvi_frame2"
    x = w.out(o)
    for k in range(lights + 1):
        c = min(max(u0 + (u1 - u0) * k / lights, u0 + .05), u1 - .05)
        x.box(m, mat, c - .05, c + .05, y0, y1, 0, .07, "flr")
    for n in range(first, min(last, first + 8) + 1):
        y = floor(n)
        for lo, hi in (((.56, .64), (1.13, 1.23)) if name == "bay1" else ((.53, .6), (.92, .98), (2.68, 2.74))):
            x.box(m, mat, u0, u1, y + lo, y + hi, 0, .08, "fb" if n > first else "ftb")


def insets(f, cols, last):
    """The tall precast panels between the windows of the top two storeys."""
    for (k0, _, u), (k1, _, _) in zip(cols, cols[1:]):
        if k0 == k1 == "w":
            f.w.rect(f.t.mesh, PRECAST, u - .32, u + .32, F1(last - 1) + PAIR, F1(last) + PAIR + 1.9, .05)


def base1(f, spots, u0=0.0, u1=None, skip=()):
    """The ground storey: pale precast in broad courses, separate gridded windows."""
    u1 = f.w.L if u1 is None else u1
    for c in spots:
        f.window("grid", c - 1.25, c + 1.25, .5, 3.7, lit=1)
        frames(f.t.far, f.w, c - 1.25, c + 1.25, .5, 3.7, "stuvi_frame", [(c, .04)], [1.3, 2.1, 2.9], .08, .07)
    f.close(PRECAST, -.2, BASE1, u0, u1)
    courses(f, u0, u1, [.62, 1.4, 2.18, 2.96, 3.74], "stuvi_joint_seal", BASE1)
    foot1(f, spots, u0, u1, skip)


def foot1(f, spots, u0, u1, skip):
    """The storey under the court's level, where the ground is as low as Buick Street: windows and courses as above on
    the skirt that land.py builds. Which windows are really there is NOT RESOLVED."""
    w = Facade(f.t, f.w.out(.02), f.tag + "foot")
    low = lambda u: foot(f.w, u) < -3.6
    for c in spots:
        if low(c - 1.3) and low(c + 1.3) and all(abs(c - s) > 2.1 for s in skip):
            y = foot(f.w, c)
            lo = max(-4.0, y + .35)
            w.window("grid", c - 1.25, c + 1.25, lo, -.8, lit=0)
            frames(f.t.far, w.w, c - 1.25, c + 1.25, lo, -.8, "stuvi_frame", [(c, .04)], [-3.2, -2.4, -1.6], .08, .07)
    for s in skip:
        w.hole(s - .7, s + .7, -9, foot(f.w, s) + 2.4)
    n = max(1, round((u1 - u0) / 2))
    for y in (-.16, -.94, -1.72, -2.5, -3.28, -4.06):
        runs = []                                   # only where the wall shows down there
        for k in range(n):
            a, z = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
            if max(foot(f.w, a + .05), foot(f.w, z - .05)) < y - .1:
                if runs and abs(runs[-1][1] - a) < .01:
                    runs[-1][1] = z
                else:
                    runs.append([a, z])
        for a, z in runs:
            for p, q in w.w.spans([(h.u0, h.u1) for h in w.holes if h.y0 < y < h.y1], a, z):
                w.w.rect(f.t.far, "stuvi_joint_seal", p, q, y - .015, y + .015, .0)


def low_door(f, u):
    """A plain door on the north court, which lies a storey lower than the south one."""
    with lowered(f.t.mesh, foot(f.w, u)):
        service(Facade(f.t, f.w.out(.02), "low"), u, "stuvi_frame")


def courses(f, u0, u1, ys, mat, top):
    """Dark joints of a base in broad courses, stopping at its openings."""
    for y in ys:
        for a, z in f.w.spans([(h.u0, h.u1) for h in f.holes if h.y0 < y < h.y1], u0, u1):
            f.w.rect(f.t.far, mat, a, z, y - .015, y + .015, .006)


def slab(t, ring, storeys, link_roof, east):
    """A slab of Student Village I: a long body with a narrower block at each end. ring: from the south return of the
    outer face, counter-clockwise (east slab) or from the inner face's foot at the link (west slab)."""
    n = len(ring)
    walls = [K.Wall(ring[i], ring[(i + 1) % n]) for i in range(n)]
    last = storeys if east else 17                  # storey 18 of the west slab stands back (crown1)
    top = F1(last + 1)
    brick = top + (1.0 if east else .35)
    # which wall of the ring is what; the inner face is in two pieces there, beside the link and beyond it
    if east:
        outer, sides, ends, returns, face = 1, (3, 5, 10, 12), (4, 11), (0, 2, 6, 9), K.Wall(ring[7], ring[9])
    else:
        outer, sides, ends, returns, face = 6, (2, 4, 8, 10), (3, 9), (1, 5, 7, 11), K.Wall(ring[12], ring[1])
    D = abs((face.a[0] - walls[outer].a[0]) * walls[outer].n[0] + (face.a[1] - walls[outer].a[1]) * walls[outer].n[1])
    inside = t.facade(face.a, face.b, "inner")
    cols = fit(LONG_IN, inside.w.L)
    for kind, u0, u1 in cols:
        low = link_roof if u1 < 18.6 and kind != "c" else 0.0
        f0 = 10 if low else 2
        if kind == "g":
            glass_bay(inside, u0, u1, f0, last, "bay1", F1, 5 if u1 - u0 > 5 else 3, .95, OFFWHITE)
        elif kind == "w":
            brick_windows(inside, u0, u1, f0, last)
            belts(inside, u0, u1, f0, last)
        elif kind == "b":
            inside.close(BRICK, link_roof, brick, u0, u1)
            inside.hole(u0, u1, -1, 99)
        else:
            y, o = (brick + .1, 1.8) if east else (59.4, 1.1)
            inside.hole(u0, u1, -1, y)
            inside.w.box(t.mesh, CORE, u0, u1, -.2, y, -.5, o, "flrt")
            if east:                                # it ends in a box over the screens; a slot of light on every landing
                box_on(t, inside.w, u0, u1, -o, 5.7, brick, brick + 4.1, CORE)
                x = Facade(t, inside.w.out(o), "landing")
                for k in range(10, last + 1):
                    x.quad("win1", u0 + .7, u0 + 1.4, F1(k) + PAIR, F1(k) + PAIR + 1.9, .02, sub=(.03, .49, .05, .95), lit=("lit_soft", [(15.5, 35.9)]))
            for k in range(2, storeys, 2):          # joints of its panels
                inside.w.rect(t.far, "stuvi_joint_seal", u0, u1, F1(k) + PAIR - .03, F1(k) + PAIR + .03, o + .006)
    insets(inside, cols, last)
    open_ = next(u1 for k, u0, u1 in cols if k == "c")
    inside.close(BRICK, BASE1, brick, open_)
    spots = [(u0 + u1) / 2 for k, u0, u1 in cols if u0 >= open_ - .1]
    if east:                                        # the second door of the court, south of the inner corner: beside the core
        inside.doors(open_ + 1.7, 1)
        canopy1(t, inside.w, open_ + 1.7, 3.6, 1.7, 3.55, False)
        spots = spots[1:]
    else:                                           # a plain door where the mapped footway ends
        u = max(nearest(inside.w, (-707.5, 284.4)), open_ + 1.2)
        low_door(inside, u)
    base1(inside, spots, open_, skip=() if east else (u,))

    face = t.facade(walls[outer].a, walls[outer].b, "outer")
    cols = fit(LONG_OUT[::-1], face.w.L) if not east else fit((("g", 6.6), ("w", 5.2), ("w", 5.3), ("g", 3.9), ("w", 5.2), ("w", 5.7), ("w", 5.2), ("g", 6.5)), face.w.L)
    for kind, u0, u1 in cols:
        if kind == "g":
            glass_bay(face, u0, u1, 2, last, "bay1", F1, 5 if u1 - u0 > 5 else 3, .95, OFFWHITE)
        else:
            brick_windows(face, u0, u1, 2, last)
            belts(face, u0, u1, 2, last)
    insets(face, cols, last)
    face.close(BRICK, BASE1, brick)
    base1(face, [(u0 + u1) / 2 for _, u0, u1 in cols])

    for i in returns:                               # the corner bays turn the corner
        f = t.facade(walls[i].a, walls[i].b, f"return{i}")
        L = f.w.L
        f.w.rect(t.mesh, OFFWHITE, 0, L, F1(last + 1), brick)
        for k in range(2, last + 1):
            f.quad("bay1", 0, L, F1(k), F1(k + 1), 0, (0, .4, 0, 1), lit=k)
        base1(f, [])
    for i in sides:
        f = t.facade(walls[i].a, walls[i].b, f"side{i}")
        c = f.w.L / 2
        for k in range(2, last - 1):                # one small square window a storey
            y = F1(k) + 1.35
            f.window("win1", c - .32, c + .32, y, y + .64, sub=(.03, .49, .3, .97), lit=k)
            if k < 7:
                frames(t.far, f.w, c - .32, c + .32, y, y + .64, "stuvi_frame", (), (), .06, .06)
        f.w.rect(t.mesh, PRECAST, c - .32, c + .32, F1(last - 1) + PAIR, F1(last) + PAIR + 1.9, .05)
        belts(f, 0, f.w.L, 2, last)
        f.close(BRICK, BASE1, brick)
        base1(f, [])
    for i in ends:
        f = t.facade(walls[i].a, walls[i].b, f"end{i}")
        L = f.w.L
        for u0, u1 in ((0, L / 2), (L / 2, L)):
            brick_windows(f, u0, u1, 2, last)
        belts(f, 0, L, 2, last)
        f.close(BRICK, BASE1, brick)
        # the market fills this end of the east slab: two windows stand on either side of its coffee counter (a photograph of the
        # inside, 2026; where exactly they stand is ESTIMATE). The other ends are not seen in any photograph: plain
        far_end = east and math.dist(f.w.at(L / 2), (-696.4, 275.6)) > 40
        base1(f, [L * .23, L * .77] if far_end else [])
    ring_top(t, ring, brick - .02)
    lip(t, ring, brick - .16, brick, .32, "stuvi_cornice_metal")
    w = walls[outer]
    if east:
        r = box_on(t, w, 2.2, w.L - 2.0, 2.4, D, brick, brick + 2.9, PRECAST)
        louvres(t, r, brick, brick + 2.9, PRECAST, .58)
        rail(t, w, w.L * .32, w.L * .5, 4.0, 8.5, brick + 2.9)
        return
    crown1(t, w, inside, brick, D, walls[5 - 1].L, walls[8].L)


def rail(t, w, u0, u1, d0, d1, y):
    """The open safety rail round a cooling tower."""
    ring = G.oriented([w.at(u0, -d0), w.at(u1, -d0), w.at(u1, -d1), w.at(u0, -d1)], True)
    for i in range(4):
        x = K.Wall(ring[i], ring[(i + 1) % 4], tops=True)
        for h in (.55, 1.1, 1.65):
            x.box(t.far, "stuvi_joint_seal", 0, x.L, y + h - .03, y + h + .03, -.03, .03, "fk")
        for k in range(3):
            c = x.L * k / 2
            x.box(t.far, "stuvi_joint_seal", c - .04, c + .04, y, y + 1.65, -.04, .04, "flrk")


def crown1(t, w, inside, y0, D, e0, e1):
    """Storey 18 of the west slab: a dark band of glass set back between the corner blocks under a deep pale roof;
    the plant's screens, the core and its flues."""
    y1, y2, L = 57.0, 59.4, w.L
    for u0, u1 in ((0.2, 6.2), (L - 6.2, L - 0.2)):          # corner blocks
        box_on(t, w, u0, u1, .15, D - .15, y0, y1, PRECAST)
    for u0, u1 in ((-e0, .2), (L - .2, L + e1)):           # over the end blocks the band is open: dark, behind posts
        box_on(t, w, u0 + (1.2 if u0 < 0 else 0), u1 - (1.2 if u1 > L else 0), 4.4, D - 4.4, y0, y1, "glass_dark")
        for d in (3.0, D - 3.6):
            c = u0 + .25 if u0 < 0 else u1 - .85
            box_on(t, w, c, c + .6, d, d + .6, y0, y1, PRECAST)
    for x, tag in ((w, "18o"), (K.Wall(w.at(L, -D), w.at(0, -D)), "18i")):
        f = Facade(t, x.out(-.7), tag)
        if tag == "18o":
            spans = [(6.2, L - 6.2)]
        else:                                                # its core stands in the way
            spans = [(19.6, L - 6.2)]
        for a, z in spans:
            n = max(1, round((z - a) / 5.6))
            for k in range(n):
                u0, u1 = a + (z - a) * k / n, a + (z - a) * (k + 1) / n
                f.quad("bay1", u0, u1, y0, y1, 0, (0, 1, .02, .8), lit=18)
    body = [w.at(.0, .45), w.at(L, .45), w.at(L, -2.6), w.at(L + e1, -2.6), w.at(L + e1, -D + 2.6), w.at(L, -D + 2.6),
            w.at(L, -D - .45), w.at(0, -D - .45), w.at(0, -D + 2.6), w.at(-e0, -D + 2.6), w.at(-e0, -2.6), w.at(0, -2.6)]
    body = G.oriented(body, True)
    t.mesh.prism(PRECAST, body, y1, y2, "roof_light", bottom=True)
    lip(t, body, y1, y1 + .22, .12, "stuvi_cornice_metal", t.far)
    for i in range(len(body)):
        x = K.Wall(body[i], body[(i + 1) % len(body)])
        for y in (y1 + .85, y1 + 1.6):
            x.rect(t.far, "stuvi_joint_seal", 0, x.L, y - .02, y + .02, .006)
    r = box_on(t, w, 3.0, L * .55, 2.6, D - 2.6, y2, y2 + 2.9, PRECAST)
    louvres(t, r, y2, y2 + 2.9, PRECAST, .58)
    r = box_on(t, w, L * .72, L - 4.0, 2.6, D - 2.6, y2, y2 + 2.2, PRECAST)
    louvres(t, r, y2, y2 + 2.2, PRECAST, .55)
    # the core: a tall plain box over the shaft on the inner face
    c = next((u0, u1) for k, u0, u1 in fit(LONG_IN, inside.w.L) if k == "c")
    core = box_on(t, inside.w, c[0], c[1], -1.1, 7.0, y2 - .1, 65.7, CORE)
    for u in (c[0] + 1.4, c[1] - 1.4):
        inside.w.rect(t.far, "kit_dark", u - .7, u + .7, 62.0, 64.0, 1.12)
    for k, (du, dd) in enumerate(((-1.5, 2.2), (0, 1.6), (1.5, 2.2), (0, 3.6))):
        p = inside.w.at((c[0] + c[1]) / 2 + du, -dd)
        for r_, h0, h1 in ((.5, 65.7, 67.2), (.68, 67.2, 68.0)):
            ring = [(p[0] + r_ * math.cos(math.pi * (j + .5) / 4), p[1] + r_ * math.sin(math.pi * (j + .5) / 4)) for j in range(8)]
            t.mesh.prism("stuvi_steel", ring, h0, h1, "kit_dark")
    for u in (c[0] + 3.0, c[1] - 3.0):
        p = inside.w.at(u, .6)
        t.far.box("stuvi_obstruction_lamp", p, (1, 0), .14, .14, 65.7, 66.3)


def service(f, u, mat):
    """A plain flush door."""
    f.panel(mat, u - .6, u + .6, 0, 2.3)
    f.w.box(f.t.far, "stuvi_joint_seal", u - .68, u - .6, 0, 2.38, 0, .06, "flr")
    f.w.box(f.t.far, "stuvi_joint_seal", u + .6, u + .68, 0, 2.38, 0, .06, "flr")
    f.w.box(f.t.far, "stuvi_joint_seal", u - .68, u + .68, 2.3, 2.38, 0, .06, "fb")


def canopy1(t, w, u, wide, deep, y, grid=True):
    """A flat canopy of pale steel and glass on brackets."""
    a, z = u - wide / 2, u + wide / 2
    m = t.mesh
    for x0, x1, o0, o1 in ((a, z, deep - .16, deep), (a, a + .14, 0, deep), (z - .14, z, 0, deep)):
        w.box(m, "stuvi_steel", x0, x1, y, y + .3, o0, o1, "flrtbk")
    P = w.P
    for ys, up in ((y + .24, True), (y + .22, False)):
        q = [P(a, ys, 0), P(a, ys, deep), P(z, ys, deep), P(z, ys, 0)]
        G.lmb_quad(m, "stuvi_canopy_glass", q, (0, 1 if up else -1, 0))
    if grid:
        for k in range(1, 5):                       # glazing bars along, beams across, two deep brackets
            o = deep * k / 5
            w.box(t.far, "stuvi_steel", a, z, y + .06, y + .2, o - .05, o + .05, "fkb")
        for k in range(1, 8):
            c = a + wide * k / 8
            w.box(t.far, "stuvi_steel", c - .04, c + .04, y + .1, y + .2, 0, deep, "lrb")
        for c in (u - wide * .26, u + wide * .26):
            w.bracket(m, "stuvi_steel", [(0, y - .55), (deep - .1, y - .02), (deep - .1, y + .1), (0, y + .1)], c - .1, c + .1)


def link(t, north, south, roof):
    cols = (("w", 5.2), ("g", 4.0), ("w", 5.6), ("g", 4.0), ("w", 5.2))
    for w, tag in ((north, "ln"), (south, "ls")):
        f = Facade(t, w, tag)
        L = w.L
        cc = fit(cols, L)
        for kind, u0, u1 in cc:
            if kind == "g":
                glass_bay(f, u0, u1, 2, 9, "bay1", F1, 3, .95, OFFWHITE)
            else:
                brick_windows(f, u0, u1, 2, 9)
                belts(f, u0, u1, 2, 9)
        f.close(BRICK, BASE1, roof + 1.0)
        if tag == "ls":                             # the main entrance, on the south court
            u = L / 2
            f.doors(u, 2, 2.35, 3.25, side=.0)
            canopy1(t, w, u, 12.0, 3.5, 3.62)
            for s in (-1, 1):                       # ribbed white lamps on the wall
                for x in (2.65, 6.6):
                    c = u + s * x
                    w.box(t.far, "trim_white", c - .11, c + .11, 1.95, 2.5, .02, .2, "flrtb")
                    for k in range(1, 5):
                        w.box(t.near, "stuvi_joint_seal", c - .115, c + .115, 1.95 + .11 * k - .01, 1.95 + .11 * k + .01, .02, .205, "flr")
                    f.glow(c - .1, c + .1, 1.97, 2.48, .2, "lit_soft", [(16.0, 31.0)])
            base1(f, [u - 4.6, u + 4.6, u - 9.4, u + 9.4])
        else:
            u = nearest(w, (-696.4, 275.6))             # a plain door where the mapped footway ends
            low_door(f, u)
            base1(f, [c for c in ((a + z) / 2 for _, a, z in cc)], skip=(u,))
        w.box(t.far, "stuvi_cornice_metal", 0, L, roof + .85, roof + 1.0, 0, .3, "fb")
    ring = G.oriented([north.a, north.b, south.a, south.b], True)
    ring_top(t, ring, roof + .98)
    # the plant room on the western two thirds of its roof, up to the west slab
    a, z = (7.5, north.L) if north.a[0] > north.b[0] else (0, north.L - 7.5)
    r = box_on(t, north, a, z, 4.0, 13.5, roof + .98, roof + 4.3, CORE)
    lip(t, r, roof + 4.14, roof + 4.3, .15, "stuvi_cornice_metal", t.far)
    louvres(t, r, roof + .98, roof + 4.3, CORE, 1.1)


# ---- Student Village II ---------------------------------------------------------------------------------------
# A north tower of 26 storeys in cream terracotta and a south one of 19 in taupe, silver metal and glass between; a
# foot of two storeys. 284 ft (86.6 m) filed, read as the main roof over storey 26; the plant stands above it.
FOOT2, FLOOR2 = 8.0, 3.15
F2 = lambda n: FOOT2 + FLOOR2 * (n - 3)
ROOF2, SOUTH2 = 86.6, 63.4


def village2(mesh, b, ctx, rng, vols):
    r = vols[0].rings[0]
    if len(r) != 11:
        return G.landmark_default(mesh, b, ctx, rng, vols)
    t = Job(mesh, ctx, b, vols[0].use)
    c = meet(r[9], r[10], r[4], r[5])               # the towers meet on the line of the north tower's south wall
    north = [r[0], r[1], r[2], r[3], r[4], r[5], c, r[9], r[10]]
    south = [r[5], r[6], r[7], r[8], r[9], c]
    rn, rs = G.offset_ring(north, OUT), G.offset_ring(south, OUT)
    north_tower(t, rn)
    south_tower(t, rs)
    ctx.record(north, 0.0, ROOF2)
    ctx.record(south, 0.0, SOUTH2)
    return 98.0


def punched(f, u0, u1, first, last, mat, narrow=False, sill=1.05):
    """A column of small windows, one in the middle of a large panel, joints at every floor line."""
    c, wide = (u0 + u1) / 2, .85 if narrow else 1.8
    for n in range(first, last + 1):
        y = F2(n) + sill
        f.window("win2", c - wide / 2, c + wide / 2, y, y + 1.4, sub=(0, .43, 0, 1) if narrow else (0, 1, 0, 1), lit=n)
        if n <= 10:
            frames(f.t.far, f.w, c - wide / 2, c + wide / 2, y, y + 1.4, "stuvi_frame2", () if narrow else [(c, .13)], (), .08, .07)


def field2(f, cols, mat, first, last, top):
    """One face of a tower. cols: (kind, width): g glass bay, w window, n narrow window, s silver, b blank."""
    cols = fit(cols, f.w.L)
    for kind, u0, u1 in cols:
        if kind == "g":
            glass_bay(f, u0, u1, first, last, "bay2", F2, 5 if u1 - u0 > 5.2 else 4 if u1 - u0 > 4.6 else 3, .3, SILVER, .45, SILVER)
        elif kind in "wn":
            punched(f, u0, u1, first, last, mat, kind == "n")
        elif kind == "s":
            f.close(SILVER, FOOT2, top, u0, u1)
            f.hole(u0, u1, FOOT2, top)
    f.close(mat, FOOT2, top)
    for n in range(first, last + 2):                # floor lines, right across
        f.w.rect(f.t.far, "stuvi_frame2" if mat == TAUPE else "stuvi_louvre", 0, f.w.L, F2(n) - .035, F2(n) + .035, .02)
    for (k0, _, u), (k1, _, _) in zip(cols, cols[1:]):      # and half-way between two windows
        if k0 in "wn" and k1 in "wn":
            f.w.rect(f.t.far, "stuvi_joint_seal", u - .03, u + .03, FOOT2, F2(last + 1), .02)
    return cols


def foot2(f, spots, u0=0.0, u1=None, low=1.0, wide=2.0):
    """Two storeys of buff stone in broad courses, tall gridded windows."""
    u1 = f.w.L if u1 is None else u1
    for c in spots:
        mid = (low + 6.4) / 2
        for y0, y1 in (((low, mid), (mid, 6.4)) if low < 3 else ((low, 6.7),)):
            f.window("grid", c - wide / 2, c + wide / 2, y0, y1, sub=(0, 1, 0, 1), lit=1)
        rows = 8 if low < 3 else 4
        y1 = 6.4 if low < 3 else 6.7
        frames(f.t.far, f.w, c - wide / 2, c + wide / 2, low, y1, "stuvi_frame2", [(c, .04)], [low + (y1 - low) * k / rows for k in range(1, rows)], .08, .07)
    f.close(STONE, -.2, FOOT2 - .35, u0, u1)
    f.w.box(f.t.mesh, SILVER, u0, u1, FOOT2 - .35, FOOT2 + .1, -.02, .12, "ftb")      # the belt over it
    courses(f, u0, u1, [.6 * k for k in range(1, 13)], "stuvi_joint_seal", FOOT2)


def mids(cols, kinds="gwn"):
    return [(u0 + u1) / 2 for k, u0, u1 in cols if k in kinds]


NIGHT_CROWN, NIGHT_STAIR = [(16.3, 24.5)], [(15.5, 35.9)]
CORE_OUT = 4.2                                      # m: the core beyond the north tower's east face


def joints2(f, first, last):
    """The floor lines of the silver walls, kept off their glass."""
    for n in range(first, last + 1):
        y = F2(n)
        for u0, u1 in f.w.spans([(h.u0, h.u1) for h in f.holes if h.y0 < y < h.y1 or abs(h.y0 - y) < .1 or abs(h.y1 - y) < .1]):
            f.w.rect(f.t.far, "stuvi_louvre", u0, u1, y - .035, y + .035, .02)


def storey26(f, u0, u1, y0, y1):
    """The top storey: dark glass behind close horizontal bars."""
    n = max(1, round((u1 - u0) / 6.0))
    for k in range(n):
        a, z = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
        f.window("bay2", a, z, y0, y1, sub=(0, 1, .17, .66), lit=("lit_soft", NIGHT_CROWN))
    for k in range(1, 9):
        y = y0 + (y1 - y0) * k / 9
        f.w.box(f.t.far, "stuvi_louvre", u0, u1, y - .06, y + .06, .02, .14, "fb")


def north_tower(t, ring):
    walls = [K.Wall(ring[i], ring[(i + 1) % len(ring)]) for i in range(len(ring))]
    F = lambda i, tag: t.facade(walls[i].a, walls[i].b, tag)
    top25, y26 = F2(26), F2(26) + .25
    # west face, from the north
    f = F(2, "nw")
    cols = field2(f, (("s", 1.6), ("g", 6.9), ("w", 5.2), ("w", 5.2), ("g", 4.2), ("w", 5.2), ("w", 5.2), ("g", 5.5), ("s", 2.5)), CREAM, 3, 25, top25)
    a, z = cols[1][1], cols[-2][2]
    f.holes = []
    storey26(f, a, z, y26, y26 + 4.6)
    f.close(SILVER, top25, ROOF2)
    eave(f, a - .2, z + .2, y26 + 4.6)
    f.holes = []
    foot2(f, mids(cols[:-1]), low=4.4)              # over the dock: one storey of windows
    dock(t, f)
    f = F(3, "nw2")                                 # the stair's pier, and a narrow strip of glass at the corner
    f.close(SILVER, FOOT2, ROOF2, 0, f.w.L - 1.8)
    strip(f, f.w.L - 1.7, f.w.L - .1, 3, 26, None)
    f.close(SILVER, FOOT2, ROOF2, f.w.L - 1.8)
    joints2(f, 3, 27)
    foot2(f, [])
    f = F(4, "ns")
    strip(f, .1, 1.7, 3, 26, None)
    f.close(SILVER, FOOT2, ROOF2)
    joints2(f, 3, 27)
    foot2(f, [f.w.L * .55])
    f = F(5, "ns2")                                 # over the south tower's roof
    f.close(SILVER, SOUTH2 - 1, ROOF2)
    joints2(f, 21, 27)
    f = F(6, "core")                                # what the core leaves free of the east side: glass at its corner
    strip(f, .2, 1.8, 21, 26, None)
    f.close(SILVER, SOUTH2 - 1, ROOF2)
    joints2(f, 21, 27)
    f = F(7, "ne")
    cols = field2(f, (("w", 4.6), ("g", 3.6), ("w", 5.0), ("w", 5.0), ("g", 6.0), ("s", 1.5)), CREAM, 3, 25, top25)
    f.holes = []
    z = cols[-2][2]
    storey26(f, 0, z, y26, y26 + 4.6)
    f.close(SILVER, top25, ROOF2)
    eave(f, 0, z + .2, y26 + 4.6)
    f.holes = []
    foot2(f, mids(cols))
    for i in (8, 0):                                # beside the north end: glass towards the river, silver to the east
        f = F(i, f"nc{i}")
        if i == 8:
            for n in range(3, 26):
                f.window("bay2", 0, f.w.L, F2(n), F2(n + 1), sub=(0, .4, 0, 1), lit=n)
            f.window("bay2", 0, f.w.L, y26, y26 + 4.6, sub=(0, .4, .17, .66), lit=("lit_soft", NIGHT_CROWN))
        f.close(SILVER, FOOT2, ROOF2)
        foot2(f, [])
        joints2(f, 3, 27)
    # north end: glass from side to side, and the tall screened crown
    f = F(1, "nn")
    L = f.w.L
    for n in range(3, 26):                          # the panes stand over a silver band of nearly half a storey
        for k in (0, 1):
            f.window("bay2", L * k / 2, L * (k + 1) / 2, F2(n) + 1.2, F2(n + 1), sub=(0, 1, 0, .68), lit=n)
    f.close(SILVER, FOOT2, top25)
    f.holes = []
    for k in (0, 1):
        f.window("bay2", L * k / 2, L * (k + 1) / 2, top25, ROOF2, sub=(0, 1, .17, .66), lit=("lit_soft", NIGHT_CROWN))
        f.quad("bay2", L * k / 2, L * (k + 1) / 2, ROOF2, 92.2, 0, sub=(0, 1, .17, .66), lit=("lit_soft", NIGHT_CROWN))
    for k in range(1, 22):
        y = top25 + (92.2 - top25) * k / 22
        f.w.box(t.far, "stuvi_louvre", 0, L, y - .06, y + .06, .02, .14, "fb")
    for n in range(3, 12):
        f.w.box(t.far, SILVER, 0, L, F2(n) + .06, F2(n) + 1.2, 0, .06, "ftb")
    foot2(f, [L * .25, L * .75])
    # the roof
    ring_top(t, ring, ROOF2)
    w = walls[2]                                    # u from the north, d eastwards
    D, block = 16.3, 13.4                           # m: from face to face, and at the north end
    sloped(t, w, 0.0, 26.5, .5, block - .6, ROOF2, 92.2, 90.1)
    slats(t, w, 0.0, -3.8, .2, block - .2, 91.75)
    # the core stands back from the west face and reaches 4.2 m out over the south tower, its north side in one plane
    # with that tower's short north wall (the dusk photograph from the river)
    n = walls[6].b
    east = -((n[0] - w.a[0]) * w.n[0] + (n[1] - w.a[1]) * w.n[1])
    core0, core1, d0, d1 = nearest(w, n) + .02, nearest(w, n) + 12.0, 8.0, east + CORE_OUT
    box_on(t, w, core0, core1, d0, east + .1, ROOF2 - .02, 93.0, SILVER)
    sw, se, ne, nw = w.at(core1, -east), w.at(core1, -d1), w.at(core0, -d1), w.at(core0, -east)
    t.mesh.flat("roof_light", [G.oriented([sw, se, ne, nw], True)], 93.0, True)
    lit = Facade(t, K.Wall(se, ne), "corridor")     # a lit corridor window on every floor
    strip(lit, 4.6, 7.7, 21, 26, NIGHT_STAIR)
    for f in (Facade(t, K.Wall(sw, se), "core0"), lit, Facade(t, K.Wall(ne, nw), "core1")):
        f.close(SILVER, SOUTH2 - 1, 93.0)
        joints2(f, 21, 29)
    r = box_on(t, w, core0 + 1.2, core1 - 1.1, 9.5, d1 - 1.0, 93.0, 98.0, SILVER)
    louvres(t, r, 93.0, 98.0, "stuvi_louvre", .5)
    for u, d in ((core0 + 1.8, 10.2), (core1 - 1.7, d1 - 1.6)):
        p = w.at(u, -d)
        t.far.box("stuvi_obstruction_lamp", p, (1, 0), .14, .14, 98.0, 98.6)


def strip(f, u0, u1, first, last, light):
    """A narrow strip of glass up a stair or a corridor's end, a silver band at each floor."""
    for n in range(first, last + 1):
        f.window("bay2", u0, u1, F2(n), min(F2(n + 1), ROOF2 - .3), sub=(0, .4 if u1 - u0 < 2 else .6, 0, 1), lit=("lit_soft", light) if light else n)


def eave(f, u0, u1, y):
    f.w.box(f.t.mesh, SILVER, u0, u1, y, y + .28, -.02, .75, "flrtb")


def sloped(t, w, u0, u1, d0, d1, y, top0, top1):
    """The louvred screen on the north tower's roof, its top falling from u0 to u1."""
    m = t.mesh
    a, b, c, d = w.at(u0, -d0), w.at(u1, -d0), w.at(u1, -d1), w.at(u0, -d1)
    g = lambda p, h: (p[0], h, -p[1])
    want = (w.n[0], 0, -w.n[1])
    G.lmb_quad(m, SILVER, [g(a, y), g(b, y), g(b, top1), g(a, top0)], want)
    G.lmb_quad(m, SILVER, [g(d, y), g(c, y), g(c, top1), g(d, top0)], (-want[0], 0, -want[2]))
    e = (w.eu[0], 0, -w.eu[1])
    G.lmb_quad(m, SILVER, [g(b, y), g(c, y), g(c, top1), g(b, top1)], e)
    G.lmb_quad(m, "roof_light", [g(a, top0), g(b, top1), g(c, top1), g(d, top0)], (0, 1, 0))
    for x, s in ((K.Wall(a, b), 1), (K.Wall(c, d), -1)):
        for k in range(1, 10):
            q = []
            for u, o in ((0, 0), (x.L, 0)):
                hi = (top0 if (u == 0) == (s > 0) else top1) - y
                q.append((u, y + hi * k / 10))
            (ua, ya), (ub, yb) = q
            x.face(t.far, "stuvi_louvre", [(ua, ya - .07, .06), (ub, yb - .07, .06), (ub, yb + .07, .06), (ua, ya + .07, .06)])


def slats(t, w, u0, u1, d0, d1, y):
    """An open canopy of silver slats past the end of a roof: a frame, blades across it. u0: at the building, u1: its
    outer edge."""
    s = 1 if u1 > u0 else -1
    lo, hi = min(u0, u1), max(u0, u1)
    x = K.Wall(w.at(lo, 0), w.at(hi, 0), tops=True)
    m = t.mesh
    H = .5
    ends = (hi - lo - .35, hi - lo) if s > 0 else (0, .35)
    x.box(m, SILVER, *ends, y, y + H, -d1, -d0, "flrktb")
    for o0, o1 in ((-d0 - .35, -d0), (-d1, -d1 + .35)):
        x.box(m, SILVER, 0, hi - lo, y, y + H, o0, o1, "fktb")
    n = 8
    for k in range(1, n):
        c = (hi - lo) * k / n
        x.box(m, SILVER, c - .07, c + .07, y + .1, y + .4, -d1 + .35, -d0 - .35, "lrtb")


def dock(t, f):
    """The loading dock under the mapped roof: a grey wall set back, wide plain roller doors, nothing lit."""
    w, L = f.w, f.w.L
    x = w.out(.03)
    y = 3.5
    x.rect(t.mesh, DOCK, .4, L - .4, -.2, y + .1)
    for k in range(4):
        c = L * (k + .5) / 4
        r = K.Rect(c - 1.9, c + 1.9, 0, 3.1)
        x.rect(t.far, "stuvi_joint_seal", r.u0 - .12, r.u1 + .12, 0, r.y1 + .12, .01)
        x.rect(t.far, "stuvi_louvre", r.u0, r.u1, .05, r.y1, .03)
        for j in range(1, 12):
            x.rect(t.near, DOCK, r.u0, r.u1, .05 + 3.05 * j / 12 - .012, .05 + 3.05 * j / 12 + .012, .036)


def dock_roof(mesh, b, ctx, rng, vols):
    """The mapped roof: a flat dark canopy carried by the wall."""
    ring = G.offset_ring(vols[0].rings[0], .05)
    mesh.prism(DOCK, ring, 3.6, 4.15, "roof_dark", bottom=True)
    ctx.record(vols[0].rings[0], 3.6, 4.15)         # the mapped path runs under it
    return 4.15


def south_tower(t, ring):
    walls = [K.Wall(ring[i], ring[(i + 1) % len(ring)]) for i in range(len(ring))]
    top = F2(20)
    f = t.facade(walls[0].a, walls[0].b, "sw")
    cols = field2(f, (("w", 3.4), ("g", 4.2), ("w", 4.0), ("w", 4.0), ("w", 4.0), ("w", 4.0), ("g", 5.0), ("s", 2.1)), TAUPE, 3, 19, SOUTH2)
    entrance2(t, f, cols)
    f = t.facade(walls[1].a, walls[1].b, "ss")
    L = f.w.L
    for u0, u1 in ((0, 3.0), (L - 3.0, L)):
        f.close(SILVER, FOOT2, SOUTH2, u0, u1)
    for n in range(3, 20):
        for k in (0, 1, 2):
            a = 3.0 + (L - 6) * k / 3
            f.window("bay2", a, a + (L - 6) / 3, F2(n), F2(n + 1), sub=(0, .8, 0, 1), lit=n)
    f.close(SILVER, FOOT2, SOUTH2, 3.0, L - 3.0)
    for n in range(3, 20):
        f.w.rect(t.far, "stuvi_joint_seal", 0, L, F2(n) - .03, F2(n) + .03, .02)
    foot2(f, [L * .3, L * .5, L * .7])
    f = t.facade(walls[2].a, walls[2].b, "se")
    cols = field2(f, (("s", 1.0), ("g", 5.0), ("w", 5.0), ("w", 4.8), ("w", 4.8), ("w", 5.0), ("g", 4.2), ("w", 4.6), ("n", 3.0), ("w", 4.6), ("g", 5.0)), TAUPE, 3, 19, SOUTH2)
    foot2(f, mids(cols))                            # (its ground level is not seen: gridded windows as on the other sides)
    # the short north wall, from the river: glass round the corner, a blank field, a lit landing on every floor, and the
    # silver foot of the north tower's core
    f = t.facade(walls[3].a, walls[3].b, "sn")
    L = f.w.L
    core = L - CORE_OUT - .1
    for n in range(3, 20):
        f.window("bay2", 0, 4.3, F2(n), F2(n + 1), sub=(0, .6, 0, 1), lit=n)
    strip(f, core - 2.7, core, 3, 19, NIGHT_STAIR)
    f.close(TAUPE, FOOT2, SOUTH2, 0, core)
    f.close(SILVER, FOOT2, SOUTH2, core)
    for n in range(3, 21):
        for u0, u1 in ((4.3, core - 2.7), (core, L)):
            f.w.rect(t.far, "stuvi_frame2", u0, u1, F2(n) - .035, F2(n) + .035, .02)
    foot2(f, [])
    ring_top(t, ring, SOUTH2 - .02)
    lip(t, ring, SOUTH2 - .3, SOUTH2, .12, SILVER)
    w = walls[2]                                    # u from the south, d westwards
    r = box_on(t, w, .6, w.L * .58, 1.0, 17.6, SOUTH2, 67.0, SILVER)
    louvres(t, r, SOUTH2, 67.0, "stuvi_louvre", .45)
    slats(t, w, .6, -3.4, 1.0, 17.6, 66.6)


def entrance2(t, f, cols):
    """The main entrance: a broad glass canopy on pale steel, tied to masts on the wall; a box of grey metal panels
    with the doors stands out under it, glass on its right."""
    w, L = f.w, f.w.L
    u = nearest(w, (-854.4, 338.7))
    a, z = u - 1.6, u + 3.2                         # the box; the doors are in its left part
    deep, h = 1.5, 3.7
    f.hole(a, z, -.2, h)
    w.box(t.mesh, SILVER, a, z, -.2, h, 0, deep, "lrt")
    g = Facade(t, w.out(deep).part(a, z), "door")
    g.doors(1.6, 1, 2.45, 2.9, "stuvi_steel", 1.0)
    g.close(SILVER, -.2, h)
    for y in (.9, 1.8, 2.7):
        for s0, s1 in g.w.spans([(q.u0, q.u1) for q in g.holes]):
            g.w.rect(t.far, "stuvi_joint_seal", s0, s1, y - .02, y + .02, .008)
    w.out(deep).box(t.mesh, "stuvi_canopy_glass", a + .2, a + 3.0, 3.05, 3.12, 0, 1.0, "flrtb")
    k = 3                                           # the curtain wall on its right
    for j in range(k):
        s0, s1 = z + .1 + 2.6 * j, z + .1 + 2.6 * (j + 1)
        f.window("grid", s0, s1, .3, 5.0, lit=("lit_soft", [(15.5, 34.0)]))
    frames(t.far, w, z + .1, z + 7.9, .3, 5.0, "stuvi_frame2", [(z + .1 + 2.6 * j, .06) for j in (1, 2)], [1.4, 2.6, 3.8], .1, .1)
    foot2(f, [c for c in mids(cols) if c < a - 1.6 or c > z + 9.4])
    # the canopy: its front edge a shallow curve
    c0, c1, y = u - 8.5, u + 11.5, 5.35
    c1 = min(c1, L - .3)
    N = 10
    edge = lambda s: 4.3 + 1.5 * math.sin(math.pi * s)
    P = lambda s, o, dy=0.0: w.P(c0 + (c1 - c0) * s, y + .04 * o + dy, o)
    for j in range(N):
        s0, s1 = j / N, (j + 1) / N
        q = [P(s0, .1, .42), P(s0, edge(s0), .42), P(s1, edge(s1), .42), P(s1, .1, .42)]
        G.lmb_quad(t.mesh, "stuvi_canopy_glass", q, (0, 1, 0))
        G.lmb_quad(t.mesh, "stuvi_canopy_glass", [(p[0], p[1] - .03, p[2]) for p in q], (0, -1, 0))
        e = [P(s0, edge(s0), .2), P(s1, edge(s1), .2), P(s1, edge(s1), .46), P(s0, edge(s0), .46)]
        G.lmb_quad(t.mesh, "stuvi_steel", e, (w.n[0], 0, -w.n[1]))
        for fr in (.33, .66):                       # purlins
            e = [P(s0, edge(s0) * fr, .22), P(s1, edge(s1) * fr, .22), P(s1, edge(s1) * fr, .4), P(s0, edge(s0) * fr, .4)]
            G.lmb_quad(t.far, "stuvi_steel", e, (w.n[0], 0, -w.n[1]))
            G.lmb_quad(t.far, "stuvi_steel", e, (-w.n[0], 0, w.n[1]))
    for j in range(N + 1):                          # deep tapering beams out from the wall
        s = min(max(j / N, .006), .994)
        c = c0 + (c1 - c0) * s
        w.bracket(t.mesh if j % 5 == 0 else t.far, "stuvi_steel", [(0, y - .15), (edge(s), y + .2 + .04 * edge(s)), (edge(s), y + .4 + .04 * edge(s)), (0, y + .4)], c - .06, c + .06)
    for s in (.2, .5, .8):                          # triangular masts and ties
        c = c0 + (c1 - c0) * s
        for du in (-1, 1):
            q = [(c + du * 1.7, y + .5, .3), (c, y + 3.0, .9)]
            K.tube(t.far, w, q, K.round_section(.09, 5), "stuvi_steel")
        K.tube(t.far, w, [(c, y + 3.0, .9), (c, y + .75, edge(s) * .85)], K.round_section(.06, 5), "stuvi_steel")
        K.tube(t.far, w, [(c, y + 3.0, .9), (c, y + 2.2, .0)], K.round_section(.06, 5), "stuvi_steel")
