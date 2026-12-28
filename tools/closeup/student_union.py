"""The student union, 775 Commonwealth Avenue (way/130209090; Sert, Jackson and Gourley, 1963), drawn from the ground up.

The avenue front is one screen of deep concrete fins in three tiers and has no door. The main entrance is in the glazed link to
the library, set back across the plaza, with banners behind the glass over its doors. Towards the river a slab of five storeys
stands behind the three of the front. What is known, from which picture, and what is an ESTIMATE:
refs/survey/student-union-front.md.

Plan frame: u metres east along the avenue front from its west end, w metres north, both on the mapped outline.
"""
from . import kit as K

G = None

REF = "way/130209090"
BUILDINGS = {REF}
CONC, EDGE, BLACK, GLASS = "gsu_concrete", "gsu_reveal", "gsu_frame", "glass_dark"
BRICK, WHITE, RED, SILVER, PALE, LOUVRE, TAN = "union_dark_brick", "union_white_frame", "union_red_panel", "union_door_frame", "union_cloth_pale_banner", "union_louvre_metal", "union_plant_panel"
PLAIN = {BRICK: (76, 66, 69), WHITE: (206, 208, 204), RED: (160, 34, 46), SILVER: (172, 176, 178), PALE: (222, 220, 212), LOUVRE: (196, 198, 196), TAN: (142, 124, 106),
         "union_white_panes": (214, 218, 216)}      # the ballroom's shades

OUT = .3                              # the walls stand this far outside the outline, as everywhere
SCREEN, DEEP = -.85, 1.1              # w of the fins' front edge, their depth: the glass stands behind them at w .25
FINS = 37                             # bays between the fins, 1.6 m each
FLOORS = 4.6, 7.9, 11.2, 14.4         # floor lines
LOW, TALL, LINK, WING = 13.3, 18.3, 8.8, 5.6   # tops: front block, river slab, link, river wing
EAST, COURT, SLAB_W, NORTH = 59.4, 59.7, 52.0, 64.1    # u of the plaza wall and the court wall, w of the slab's south and north side
OVER = 1.5                            # how far the two top storeys stand out over the river side
LINK_W, LINK_E = (22.9, 33.5), 84.75
COLS = 65.0, 72.4, 79.65, 83.1        # the link's columns
DOORS = 73.65, 75.85, 77.95           # its three pairs of doors
COURT_DOOR = 52.0                     # w of the pair to the inner court (ESTIMATE)
BANNER_FIN = 7                        # the fin, from the east, on which a banner hangs


def finish(mesh, b, ctx, vols, top):
    pass                              # union() draws all three tiers


class _Plan:
    def __init__(self, ring):
        self.O, self.e, self.n, _ = G.gsu_frame(ring)

    def xy(self, u, w):
        return self.O[0] + self.e[0] * u + self.n[0] * w, self.O[1] + self.e[1] * u + self.n[1] * w

    def uw(self, p):
        x, y = p[0] - self.O[0], p[1] - self.O[1]
        return x * self.e[0] + y * self.e[1], x * self.n[0] + y * self.n[1]

    def wall(self, a, b):
        """The wall a -> b, points (u, w), the outside on its right."""
        return K.Wall(self.xy(*a), self.xy(*b), tops=True)

    def ring(self, *pts):
        return G.oriented([self.xy(*p) for p in pts], True)

    def rect(self, u0, u1, w0, w1):
        return self.ring((u0, w0), (u1, w0), (u1, w1), (u0, w1))


def union(mesh, b, ctx, vols):
    raw = G.oriented(vols[0].rings[0], True)
    p = _Plan(raw)
    west = _west(p, raw)
    _screen(mesh, ctx, p)
    _plaza_wall(mesh, ctx, p)
    _court(mesh, ctx, p)
    _river(mesh, ctx, p, west[-1])
    _west_walls(mesh, ctx, p, west)
    _link(mesh, ctx, p)
    _wing(mesh, ctx, p, raw)
    return _roofs(mesh, ctx, p, west)


# ---- pieces --------------------------------------------------------------------------------------

def _window(mesh, w, u0, u1, y0, y1, bars=(), rail=None, mat=WHITE, ctx=None, off=24.5):
    """A window in a light metal frame; bars: fractions of its width with an upright, rail: the height of a cross bar."""
    r = K.Rect(u0, u1, y0, y1)
    w.rect(mesh, GLASS, u0, u1, y0, y1, .04)
    K.frame(mesh.detail, w, mat, r, r.grow(-.07), .1, returns="i")
    for f in bars:
        w.box(mesh.detail, mat, u0 + r.w * f - .035, u0 + r.w * f + .035, y0, y1, 0, .1, "flr")
    if rail:
        w.box(mesh.detail, mat, u0, u1, y0 + r.h * rail - .035, y0 + r.h * rail + .035, 0, .095, "ftb")
    if ctx:
        K.glow(ctx, w, r.grow(-.1), .06, "lit_neutral", 15.6, off)


def _slit(mesh, w, u, y0, y1, red=False, ctx=None):
    """One of the narrow upright lights in the brick, some with a red panel instead of glass."""
    if red:
        w.rect(mesh, RED, u - .32, u + .32, y0, y1, .04)
        K.frame(mesh.close, w, WHITE, K.Rect(u - .32, u + .32, y0, y1), K.Rect(u - .26, u + .26, y0 + .06, y1 - .06), .09, returns="i")
    else:
        _window(mesh, w, u - .32, u + .32, y0, y1, ctx=ctx, off=23.4)


def _shopfront(mesh, ctx, w, u0, u1, gap=None, top=4.4):
    """The ground storey wherever it is not the screen: glass between concrete piers, a wide pane and a narrower one in turn, a
    crimson strip across. gap: (from, to) left to a door."""
    n = max(1, round((u1 - u0) / 4.35))
    p = (u1 - u0) / n
    for k in range(n):
        for a, c in ((.3, .3 + (p - .78) * .67), (.48 + (p - .78) * .67, p - .3)):
            a, c = u0 + p * k + a, u0 + p * k + c
            parts = [(a, c)] if not gap or c < gap[0] or a > gap[1] else [q for q in ((a, gap[0]), (gap[1], c)) if q[1] - q[0] > .5]
            for a, c in parts:
                w.rect(mesh, GLASS, a, c, .15, top, .03)
                w.box(mesh, RED, a, c, 2.7, 3.0, .02, .08, "ftb")
                K.frame(mesh.close, w, SILVER, K.Rect(a, c, .15, top), K.Rect(a + .06, c - .06, .21, top - .06), .1, returns="i")
                for y in (2.66, 3.0):
                    w.box(mesh.close, SILVER, a, c, y, y + .04, .02, .1, "ftb")
                K.glow(ctx, w, K.Rect(a + .1, c - .1, 3.1, top - .1), .05, "lit_neutral", 15.4, 25.5)
                K.glow(ctx, w, K.Rect(a + .1, c - .1, .3, 2.6), .05, "lit_neutral", 15.4, 25.5)


def _brick(mesh, w, u0, u1, y0, y1, holes=()):
    """A field of the dark brick in its concrete frame, open where a concrete strip carries a window (from, to)."""
    for a, c in w.spans(holes, u0, u1):
        w.rect(mesh, BRICK, a, c, y0, y1, .02)


def _seams(mesh, w, u0, u1, y0, y1, pitch, o=0.0):
    """The joints between the concrete panels."""
    n = max(1, round((u1 - u0) / pitch))
    for k in range(1, n):
        u = u0 + (u1 - u0) * k / n
        w.rect(mesh.close, EDGE, u - .015, u + .015, y0, y1, o + .006)


def _ribbed(mesh, w, u0, u1, y0, y1, o=0.0, pitch=1.15):
    """A parapet of upright panels with a rib at each joint."""
    n = max(1, round((u1 - u0) / pitch))
    for k in range(n + 1):
        u = min(max(u0 + (u1 - u0) * k / n, u0 + .06), u1 - .06)
        w.box(mesh.detail, EDGE, u - .06, u + .06, y0 - .12, y1 - .2, o, o + .14, "flrb")
    w.box(mesh.detail, EDGE, u0, u1, y1 - .2, y1, o, o + .1, "ftb")


def _oriel(mesh, ctx, w, u0, u1, y0, y1, out, rail=0.0):
    """A concrete box standing out of the wall, ribs across its soffit."""
    w.box(mesh, CONC, u0, u1, y0, y1, 0, out, "flrtb")
    _ribbed(mesh, w, u0, u1, y0, y1, out)
    n = round((u1 - u0) / .9)
    for k in range(1, n):
        u = u0 + (u1 - u0) * k / n
        w.box(mesh.close, EDGE, u - .07, u + .07, y0 - .16, y0, .1, out - .1, "lrb")
    if rail:                                                  # a low glass rail with a metal edge
        w.rect(mesh, GLASS, u0 + .1, u1 - .1, y1, y1 + rail, out - .15)
        w.box(mesh.detail, SILVER, u0, u1, y1 + rail - .07, y1 + rail, out - .2, out - .1, "flrtbk")
    ctx.record([w.at(u0), w.at(u1), w.at(u1, out), w.at(u0, out)], y0, y1)


# ---- the avenue ----------------------------------------------------------------------------------

def _screen(mesh, ctx, p):
    """The fins: three tiers between concrete shelves under a plain deep fascia, glass and louvres behind them."""
    a, c = -OUT, EAST + OUT
    f, g = p.wall((a, SCREEN), (c, SCREEN)), p.wall((a, SCREEN + DEEP), (c, SCREEN + DEEP))
    pitch, L = (f.L - .2) / FINS, f.L
    tiers = (-.2, 4.6), (5.0, 7.45), (7.8, 11.5)
    g.rect(mesh, EDGE, 0, L, -.2, 11.5)
    for t, (y0, y1) in enumerate(tiers):
        for k in range(FINS + 1):
            u = .1 + pitch * k
            f.box(mesh, CONC, u - .1, u + .1, y0, y1, -DEEP, 0, "flr")
        for k in range(FINS):
            u0, u1 = .28 + pitch * k, pitch * (k + 1) - .08
            lo, hi = max(y0, 0) + (.45 if t == 0 else .25), y1 - .3
            shut = G.h32(f"union|{t}|{k // 2}") % 5 == 0 and t != 0
            g.rect(mesh, "kit_dark" if shut else GLASS, u0, u1, lo, hi, .03)
            if shut:
                for i in range(1, 6):
                    y = lo + (hi - lo) * i / 6
                    g.box(mesh.close, LOUVRE, u0, u1, y - .04, y + .04, .03, .1, "f")
            else:
                g.box(mesh.close, BLACK, u0, u1, lo + (hi - lo) * .3 - .03, lo + (hi - lo) * .3 + .03, .03, .1, "f")
                K.glow(ctx, g, K.Rect(u0 + .06, u1 - .06, lo + .1, hi - .1), .05, "lit_neutral", 15.5, 25.0 if t == 0 else 22.4 + k % 5 * .4)
    for y0, y1 in ((4.6, 5.0), (7.45, 7.8)):
        f.box(mesh, CONC, 0, L, y0, y1, -DEEP, .06, "flrtb")
    f.box(mesh, CONC, 0, L, 11.5, LOW, -DEEP, .06, "flrb")
    _seams(mesh, f, 0, L, 11.5, LOW, 1.6, .06)
    f.box(mesh, CONC, 0, L, -.2, .12, -DEEP, .02, "flrt")
    ctx.record([f.at(0, -.3), f.at(L, -.3), f.at(L, -DEEP - .3), f.at(0, -DEEP - .3)], 0.0, LOW)
    # the banner at right angles to the wall, between two rods
    u, w = f.L - .1 - pitch * BANNER_FIN, .06
    s = p.wall((u + a, SCREEN), (u + a, SCREEN - 1.4))        # u: outwards from the fins, both sides seen
    for q, sg in ((s, 1), (K.Wall(s.b, s.a, tops=True), -1)):
        x0, x1 = (.25, 1.25) if sg > 0 else (.15, 1.15)
        q.rect(mesh, "gsu_crimson", x0, x1, 4.95, 9.75, .015)
        for y in (5.35, 9.3):                                 # its pattern: two pale lines, an invented one
            q.rect(mesh.close, PALE, x0 + .12, x1 - .12, y, y + .05, .022)
    for y in (4.9, 9.85):
        K.tube(mesh.detail, s, [(0, y, 0), (1.36, y, 0)], K.round_section(.035, 5), SILVER)


# ---- the plaza side ------------------------------------------------------------------------------

def _plaza_wall(mesh, ctx, p):
    """The east wall between the avenue and the link; s along it is w - S."""
    S = SCREEN + DEEP
    x = EAST + OUT
    w = p.wall((x, S), (x, LINK_W[0] - OUT))
    at = lambda v: v - S
    L = w.L
    w.rect(mesh, CONC, 0, L, -.2, LOW)
    _shopfront(mesh, ctx, w, at(1.9), L - .1)
    a = at(1.95)
    _brick(mesh, w, a, L, 5.2, 7.45, [(at(3.95), at(4.7)), (at(7.3), at(8.05)), (at(13.6), at(15.9))])
    _slit(mesh, w, at(4.32), 5.25, 6.6, ctx=ctx)
    _slit(mesh, w, at(7.67), 5.25, 7.4, True)
    _window(mesh, w, at(13.75), at(15.75), 5.25, 7.4, (.28,), .24, ctx=ctx)
    _brick(mesh, w, a, at(17.4), 8.05, 11.5, [(at(8.3), at(9.8)), (at(13.4), at(14.2))])
    _window(mesh, w, at(8.4), at(9.7), 8.1, 10.4, (.3,), .25, ctx=ctx)
    _slit(mesh, w, at(13.8), 8.1, 10.4, ctx=ctx)
    _oriel(mesh, ctx, w, at(10.2), at(17.5), 11.0, LOW + .1, 1.5)
    _strip(mesh, ctx, w, at(17.6), L)
    _seams(mesh, w, 0, at(10.2), 11.5, LOW, 1.45)
    _seams(mesh, w, a, L, 4.45, 5.2, 1.45)
    q = p.wall((x + .75, 0), (x + .75, 1))                    # the floodlight on the corner
    K.tube(mesh.detail, q, [(-.4, LOW, -1.1), (-.4, LOW + .55, -1.0)], K.round_section(.04, 4), BLACK)
    q.box(mesh.detail, BLACK, -.65, -.15, LOW + .5, LOW + .85, -1.15, -.85)


def _strip(mesh, ctx, w, u0, u1):
    """The third storey beside the link and along the court: a run of white framed glass under ribbed concrete panels."""
    r = K.Rect(u0 + .05, u1 - .05, 8.55, 10.95)
    w.rect(mesh, GLASS, r.u0, r.u1, r.y0, r.y1, .04)
    n = max(1, round(r.w / 1.35))
    for k in range(n + 1):
        u = min(max(r.u0 + r.w * k / n, r.u0 + .04), r.u1 - .04)
        w.box(mesh.detail, WHITE, u - .04, u + .04, r.y0, r.y1, 0, .11, "flr")
    for y in (r.y0, r.y0 + .7, r.y1 - .07):
        w.box(mesh.detail, WHITE, r.u0, r.u1, y, y + .07, 0, .1, "ftb")
    K.glow(ctx, w, r.grow(-.12), .06, "lit_neutral", 15.4, 24.2)
    _ribbed(mesh, w, u0, u1, 11.15, LOW)


# ---- the inner court -----------------------------------------------------------------------------

def _court(mesh, ctx, p):
    x, S = COURT + OUT, LINK_W[1] + OUT
    w = p.wall((x, S), (x, NORTH + OUT))
    at = lambda v: v - S
    L, s = w.L, at(SLAB_W - .3)
    w.rect(mesh, CONC, 0, s, -.2, LOW)
    w.rect(mesh, CONC, s, L, -.2, TALL)
    d = at(COURT_DOOR)
    _shopfront(mesh, ctx, w, .2, L - .3, (d - 1.35, d + 1.35))
    # the pair of doors in its concrete portal
    w.rect(mesh, GLASS, d - 1.3, d + 1.3, 3.1, 4.4, .03)
    for a, c, y0, y1 in ((d - 1.35, d - 1.02, 0, 2.9), (d + 1.02, d + 1.35, 0, 2.9), (d - 1.35, d + 1.35, 2.28, 2.95)):
        w.box(mesh, CONC, a, c, y0, y1, 0, .32, "flrtb")
    w.box(mesh.detail, SILVER, d - 1.42, d + 1.42, 2.95, 3.02, 0, .42, "flrtb")
    K.door(mesh.close, w, d, 0, width=.95, height=2.18, leaves=2, style="glazed", mat=SILVER, frame_mat=SILVER, handle="pull", metal="kit_steel", far=mesh.detail)
    # brick storeys
    _brick(mesh, w, .1, L - .5, 5.2, 7.45, [(at(49.7), at(52.6)), (at(55.3), at(56.2)), (at(59.7), at(60.6))])
    _window(mesh, w, at(49.8), at(52.5), 5.25, 7.4, (.25,), .24, ctx=ctx)
    for v in (55.75, 60.15):
        _slit(mesh, w, at(v), 5.25, 7.4, ctx=ctx)
    _strip(mesh, ctx, w, .05, at(45.2))
    _oriel(mesh, ctx, w, at(39.0), at(48.7), 7.6, 9.55, 1.6, .75)
    _brick(mesh, w, at(48.7), L - .5, 8.05, 10.8, [(at(51.5), at(52.3)), (at(56.6), at(58.8))])
    _slit(mesh, w, at(51.9), 8.1, 10.7, ctx=ctx)
    _window(mesh, w, at(56.7), at(58.7), 8.1, 10.7, (.25,), .24, ctx=ctx)
    _oriel(mesh, ctx, w, at(45.4), at(53.9), 11.15, LOW + .1, 1.6)
    _brick(mesh, w, at(53.9), L, 11.6, 13.9, [(at(56.2), at(58.1)), (at(59.8), at(60.7))])
    _window(mesh, w, at(56.3), at(58.0), 11.65, 13.85, (.25,), .24, ctx=ctx)
    _slit(mesh, w, at(60.25), 11.65, 13.85, ctx=ctx)
    _brick(mesh, w, s + .1, L, 14.5, 16.4, [(at(53.4), at(54.2)), (at(57.9), at(58.7))])
    _slit(mesh, w, at(53.8), 14.55, 16.35, True)
    _slit(mesh, w, at(58.3), 14.55, 16.35, ctx=ctx)
    _oriel(mesh, ctx, w, s, at(58.5), 16.4, TALL + .4, 1.6)


# ---- towards the river ---------------------------------------------------------------------------

def _river(mesh, ctx, p, west):
    """The slab's north side: glass, two storeys of brick with the ballroom's four large windows, two storeys over them that
    stand out. west: u of its west end."""
    y = NORTH + OUT
    w = p.wall((COURT + OUT, y), (west, y))
    at = lambda u: COURT + OUT - u
    L = w.L
    w.rect(mesh, CONC, 0, L, -.2, FLOORS[2])
    _shopfront(mesh, ctx, w, .3, at(23.4))
    _brick(mesh, w, .5, at(42.2), 6.2, 7.45), _brick(mesh, w, .5, at(42.2), 8.05, 10.9)
    for u in (55.5, 49.6, 44.4):
        _window(mesh, w, at(u) - 1.0, at(u) + 1.0, 8.2, 10.7, (.7,), .24, ctx=ctx)
        _window(mesh, w, at(u) - .8, at(u) + .8, 6.25, 7.4, (.6,), ctx=ctx)
    w.box(mesh, CONC, 0, at(41.8), 4.55, 6.1, 0, 1.3, "flrtb")
    _ribbed(mesh, w, 0, at(41.8), 4.55, 6.1, 1.3)
    ctx.record([w.at(0), w.at(at(41.8)), w.at(at(41.8), 1.3), w.at(0, 1.3)], 4.55, 6.1)
    for k in range(4):                                        # the ballroom: white panes over clear ones between concrete
        c = at(37.8 - 7.0 * k)
        r = K.Rect(c - 2.2, c + 2.2, 5.3, 10.9)
        w.rect(mesh, GLASS, r.u0, r.u1, r.y0, 7.3, .04)
        w.rect(mesh, "union_white_panes", r.u0, r.u1, 7.45, r.y1, .04)
        w.box(mesh.detail, BLACK, r.u0, r.u1, 7.3, 7.45, 0, .16, "ftb")
        for i in range(7):
            u = r.u0 + r.w * i / 6
            w.box(mesh.close if i % 6 else mesh.detail, BLACK, u - .03, u + .03, r.y0 if i % 3 == 0 else 7.45, r.y1, .04, .1, "flr")
        w.box(mesh.close, BLACK, r.u0, r.u1, 9.1, 9.16, .04, .1, "ftb")
        K.glow(ctx, w, K.Rect(r.u0 + .1, r.u1 - .1, 7.5, r.y1 - .1), .06, "lit_warm", 16.4, 23.4)
        K.glow(ctx, w, K.Rect(r.u0 + .1, r.u1 - .1, r.y0 + .1, 7.2), .06, "lit_warm", 16.4, 23.4)
        for u in (c - 3.0, c + 3.0):
            w.box(mesh, CONC, u - .28, u + .28, 4.7, FLOORS[2], 0, .5, "flr")
            w.rect(mesh, GLASS, u - .72, u - .34, 5.2, 10.9, .04)
    _brick(mesh, w, at(12.6), L - .4, 5.3, 7.45), _brick(mesh, w, at(12.6), L - .4, 8.05, 10.9)
    for u in (9.8, 5.0, 1.0):
        _window(mesh, w, at(u) - .9, at(u) + .9, 8.2, 10.7, (.7,), .24, ctx=ctx)
    # the two storeys that stand out
    y0, y1 = FLOORS[2], TALL
    q = p.wall((COURT + OUT, y + OVER), (west - .2, y + OVER))
    ends = p.wall((COURT + OUT, y), (COURT + OUT, y + OVER)), p.wall((west - .2, y + OVER), (west - .2, SLAB_W))
    mesh.flat(EDGE, [p.rect(west - .2, COURT + OUT, y, y + OVER)], y0, False)
    for v in (q, *ends):
        v.rect(mesh, CONC, 0, v.L, y0, y1)
    _brick(mesh, ends[1], .1, ends[1].L, 14.5, 16.4)
    n = 25
    s = q.L / n
    r = K.Rect(.1, q.L - .1, 12.4, 13.85)
    q.rect(mesh, GLASS, r.u0, r.u1, r.y0, r.y1, .04)
    for k in range(n + 1):
        u = min(max(s * k, .1), q.L - .1)
        q.box(mesh.detail, WHITE, u - .1, u + .1, 11.75, 14.0, 0, .3, "flrtb")
        if k < n:
            K.glow(ctx, q, K.Rect(s * k + .2, s * (k + 1) - .2, r.y0 + .1, r.y1 - .1), .06, "lit_neutral", 15.6, 22.2 + k % 4 * .7)
        if k and k % 2:
            q.box(mesh.close, EDGE, u - .1, u + .1, y0 - .18, y0, -OVER + .1, -.1, "lrb")
    # above: brick, windows in pairs and threes with a red panel beside each
    glass = [0, 2, 3, 4, 6, 7, 10, 11, 12, 16, 17, 18, 21, 24]
    _brick(mesh, q, 0, q.L, 14.45, 16.45, [(s * k, s * (k + 1)) for k in glass])
    for k in glass:
        _window(mesh, q, s * k + .62, s * (k + 1) - .12, 14.5, 16.4, (), .24, ctx=ctx if k % 3 else None)
        q.rect(mesh, RED, s * k + .14, s * k + .5, 14.5, 16.4, .04)
    q.box(mesh.detail, EDGE, 0, q.L, TALL - .16, TALL, 0, .08, "ftb")
    _seams(mesh, q, 0, q.L, 16.5, TALL - .2, s)
    ctx.record([w.at(0, -.3), w.at(L, -.3), w.at(L, OVER - .3), w.at(0, OVER - .3)], y0, TALL)


def _wing(mesh, ctx, p, raw):
    """The one-storey wing: glass all round under a deep edge of concrete panels, its roof a terrace."""
    r = G.gsu_clip([p.uw(q) for q in raw], [(0, -1, NORTH)])
    if not r:
        return
    ring = G.oriented([p.xy(*q) for q in r], True)
    out = G.offset_ring(ring, OUT)
    ctx.record(ring, 0.0, WING)
    mesh.flat("gsu_paving", [out], WING - 1.0, True)
    for a, c in zip(out, out[1:] + out[:1]):
        w = K.Wall(a, c, tops=True)
        if (p.uw(a)[1] + p.uw(c)[1]) / 2 < NORTH + .5 and w.L > 8:
            continue                                          # the side at the slab
        w.rect(mesh, CONC, 0, w.L, -.2, WING)
        _shopfront(mesh, ctx, w, .2, w.L - .2, top=3.6)
        w.box(mesh, CONC, -.35, w.L + .35, 3.75, WING, 0, .35, "flrtb")
        _ribbed(mesh, w, -.35, w.L + .35, 3.85, WING, .35)
        K.Wall(w.b, w.a, tops=True).rect(mesh, CONC, 0, w.L, WING - 1.0, WING)


# ---- the west side: nobody has photographed it, so it says as little as it can -------------------

def _west(p, raw):
    """The outline's west side from the river down to the avenue, as (u, w), then u of the slab's west end."""
    q = [p.uw(x) for x in raw]
    i = min(range(len(q)), key=lambda i: abs(q[i][0]) + abs(q[i][1]))
    pts, k = [q[i]], i
    while pts[-1][1] < NORTH - 5 and len(pts) < len(q):        # against the ring's sense: up the west side
        k = (k - 1) % len(q)
        pts.append(q[k])
    pts[-1] = (pts[-1][0], NORTH)
    u = max(x for x, w in pts if w > SLAB_W - 6)
    return pts, u


def _west_ring(p, west):
    pts, _ = west
    return [(0, SCREEN + DEEP)] + [(min(u, 0), w) for u, w in pts[1:]]


def _west_walls(mesh, ctx, p, west):
    pts = [p.xy(*q) for q in reversed(_west_ring(p, west))]
    for a, c in zip(pts, pts[1:]):
        w = K.Wall(a, c, tops=True).out(OUT)
        if w.L < .05:
            continue
        mid = (p.uw(a)[1] + p.uw(c)[1]) / 2
        turned = w.L < 4.2 and abs(p.uw(a)[1] - p.uw(c)[1]) < 1.5       # a step in the outline
        w = K.Wall(w.at(-OUT), w.at(w.L + OUT), tops=True)
        w.rect(mesh, CONC, 0, w.L, -.2, LOW)
        for y0, y1 in ((.3, 4.45), (5.2, 7.45), (8.05, 11.5)):
            _brick(mesh, w, .4, w.L - .4, y0, y1)
        if turned or w.L < 5:
            continue
        n = max(1, round(w.L / 5.5))
        for k in range(n):
            for y0, y1 in ((5.3, 7.35), (8.2, 10.6)):
                _slit(mesh, w, w.L * (k + .5) / n, y0, y1, (k + int(mid)) % 4 == 0 and y0 < 6, ctx)


# ---- the link: the main entrance -----------------------------------------------------------------

def _link(mesh, ctx, p):
    """Two glazed storeys between concrete columns, to the plaza and to the inner court."""
    (s, n), a, c = LINK_W, EAST + OUT, LINK_E
    ctx.record(p.rect(a - .3, c, s, n), 0.0, LINK)
    mesh.flat("roof_gravel", [p.rect(a - .3, c + .2, s - OUT, n + OUT)], LINK - .7, True)
    south = p.wall((a, s - OUT), (c, s - OUT))
    north = p.wall((c, n + OUT), (COURT + OUT, n + OUT))
    _glazed(mesh, ctx, south, [u - a for u in COLS], 1)
    _glazed(mesh, ctx, north, [c - u for u in reversed(COLS)], 0)
    _entrance(mesh, ctx, south, a)


def _glazed(mesh, ctx, w, cols, doorbay):
    """One long side of the link. cols: the middles of its columns; doorbay: the bay the doors fill (between columns k and k + 1)."""
    L, far = w.L, mesh.detail
    if doorbay:
        gap = cols[doorbay] + .2, cols[doorbay + 1] - .2
    else:                                                     # to the court: one pair near the library, beside the second column
        gap = cols[1] - 2.25, cols[1] - .2                    # (ESTIMATE where)
    w.rect(mesh, BLACK, 0, L, -.2, LINK - .5)
    w.box(mesh, BLACK, 0, L, 2.25, 2.5, 0, .12, "ftb")
    w.box(mesh, CONC, 0, L, 4.05, 4.85, 0, .16, "ftb")
    w.box(mesh, CONC, 0, L, 7.7, LINK, -.3, .16, "ftbk")
    _seams(mesh, w, 0, L, 7.7, LINK, 1.2, .16)
    _seams(mesh, w, 0, L, 4.05, 4.85, 1.2, .16)
    for u in cols:
        w.box(mesh, CONC, u - .17, u + .17, -.2, 7.7, 0, .2, "flr")
    ends = [0] + list(cols) + [L]
    for k, (u0, u1) in enumerate(zip(ends, ends[1:])):
        u0, u1 = u0 + (.17 if k else 0), u1 - (.17 if k < len(cols) else 0)
        W = u1 - u0
        if W < .6:
            continue
        for x0, x1 in w.spans([gap], u0, u1):
            w.rect(mesh, GLASS, x0, x1, .12, 2.25, .03)
        w.rect(mesh, GLASS, u0, u1, 2.5, 4.0, .03)
        w.rect(mesh, GLASS, u0, u1, 4.9, 7.65, .03)
        m = max(1, round(W / 2.35))
        for i in range(1, m):                                 # upstairs
            w.box(far, BLACK, u0 + W * i / m - .05, u0 + W * i / m + .05, 4.85, 7.7, 0, .12, "flr")
        w.box(far, BLACK, u0, u1, 5.65, 5.8, 0, .11, "ftb")
        for i in range(m):
            w.box(mesh.close, BLACK, u0 + W * (i + .5) / m - .035, u0 + W * (i + .5) / m + .035, 4.85, 5.65, 0, .1, "flr")
            K.glow(ctx, w, K.Rect(u0 + W * i / m + .12, u0 + W * (i + 1) / m - .12, 5.9, 7.55), .05, "lit_neutral", 15.4, 25.6)
            K.glow(ctx, w, K.Rect(u0 + W * i / m + .12, u0 + W * (i + 1) / m - .12, 4.98, 5.58), .05, "lit_neutral", 15.4, 25.6)
        h = max(1, round(W / 3.5))
        for i in range(1, h):                                 # downstairs
            x = u0 + W * i / h
            low = 2.4 if gap[0] < x < gap[1] else 0
            w.box(far, BLACK, x - .06, x + .06, low, 4.05, 0, .12, "flr")
        for i in range(h):
            K.glow(ctx, w, K.Rect(u0 + W * i / h + .12, u0 + W * (i + 1) / h - .12, 2.6, 3.95), .035, "lit_neutral", 15.4, 25.8)
        for x0, x1 in w.spans([gap], u0, u1):
            if x1 - x0 > .6:
                K.glow(ctx, w, K.Rect(x0 + .1, x1 - .1, .3, 2.2), .05, "lit_neutral", 15.4, 25.8)
                w.box(mesh.close, BLACK, x0, x1, .02, .16, 0, .1, "ft")
                w.box(mesh.close, BLACK, x0, x1, .95, 1.03, 0, .1, "ftb")
                j = max(1, round((x1 - x0) / 1.75))
                for i in range(1, j):
                    w.box(mesh.close, BLACK, x0 + (x1 - x0) * i / j - .035, x0 + (x1 - x0) * i / j + .035, .1, 2.25, 0, .1, "flr")
    if not doorbay:
        _pair(mesh, w, (gap[0] + gap[1]) / 2)


def _pair(mesh, w, u):
    """A pair of the pale metal doors: glass over a middle rail, a pull on each leaf."""
    K.door(mesh.close, w, u, 0, width=.97, height=2.16, leaves=2, style="glazed", mat=SILVER, frame_mat=SILVER, handle="pull", metal="kit_steel", far=mesh.detail)
    for s in (-1, 1):
        w.box(mesh.close, SILVER, u + s * .5 - .42, u + s * .5 + .42, .92, 1.06, .03, .06, "ftb")


def _entrance(mesh, ctx, w, a):
    """What marks the way in: three pairs of doors, and the banners behind the glass over them."""
    for u in DOORS:
        _pair(mesh, w, u - a)
        K.glow(ctx, w, K.Rect(u - a - .8, u - a + .8, 1.2, 2.0), .09, "lit_neutral", 15.4, 26.0)
    # crimson cloths, each with a narrow pale one to its left: one in the bay west of the doors, two over them, one east of them
    for u0, u1 in ((69.15, 72.1), (72.7, 75.85), (76.15, 79.35), (80.0, 82.85)):
        u0, u1 = u0 - a, u1 - a
        w.rect(mesh, PALE, u0, u0 + .68, 2.58, 3.95, .045)
        w.rect(mesh, "gsu_crimson", u0 + .8, u1, 2.62, 3.93, .045)
        w.rect(mesh.close, RED, u0 + .28, u0 + .4, 2.75, 3.78, .05)      # invented: a bar, and two pale lines across
        for y in (2.8, 3.7):
            w.rect(mesh.close, PALE, u0 + .95, u1 - .15, y, y + .05, .05)
    w.box(mesh.detail, WHITE, DOORS[0] - a - 1.0, DOORS[2] - a + 1.3, 4.92, 5.02, .12, .24, "flrtb")     # a tube of light over the band
    K.glow(ctx, w, K.Rect(DOORS[0] - a - .9, DOORS[2] - a + 1.2, 4.94, 5.0), .25, "lit_cool", 16.6, 29.5)


# ---- roofs ---------------------------------------------------------------------------------------

def _roofs(mesh, ctx, p, west):
    (pts, uw), line = west, _west_ring(p, west)
    front = [(EAST + OUT, SCREEN), (EAST + OUT, SLAB_W), (uw, SLAB_W)]
    side = [(u - OUT, w) for u, w in reversed(line) if w < SLAB_W]
    first = [(side[0][0], SLAB_W)] if side else []
    low = G.oriented([p.xy(*q) for q in front + first + side + [(-OUT, SCREEN)]], True)
    mesh.flat("roof_gravel", [low], LOW - .6, True)
    _parapet(mesh, low, LOW, .6)
    under = [p.xy(*q) for q in [(0, 0), (EAST, 0), (EAST, NORTH)] + [q for q in reversed(line[1:])]]
    ctx.record(G.oriented(under, True), 0.0, LOW)
    slab = p.rect(uw - .2, COURT + OUT, SLAB_W - .3, NORTH + OUT + OVER)
    mesh.flat("roof_gravel", [slab], TALL - .6, True)
    _parapet(mesh, slab, TALL, .6)
    s = p.wall((uw - .2, SLAB_W - .3), (COURT + OUT, SLAB_W - .3))
    s.rect(mesh, CONC, 0, s.L, LOW - .6, TALL)
    _brick(mesh, s, .5, s.L - .5, 14.5, 16.4)
    for k in range(9):
        _slit(mesh, s, s.L * (k + .5) / 9, 14.55, 16.35, k % 4 == 1, ctx)
    ctx.record(p.rect(uw, COURT, SLAB_W, NORTH), LOW, TALL)
    # what stands on them: dark brick boxes (the tall one with a louvre to the court), one with white upright blades to the
    # river, a low panelled one beside the link
    top = 30.0
    t = _box(mesh, ctx, p, 50.0, 58.0, 53.0, 60.0, TALL - .6, top)
    e = t[1]
    e.rect(mesh, "kit_dark", 1.5, 5.6, top - 3.2, top - .5, .03)
    for k in range(9):
        e.box(mesh.detail, LOUVRE, 1.5, 5.6, top - 3.1 + .3 * k, top - 2.98 + .3 * k, .03, .14, "ftb")
    _box(mesh, ctx, p, 36.5, 46.0, 54.0, 60.5, TALL - .6, 23.0)
    n = _box(mesh, ctx, p, 25.0, 34.5, 54.0, 61.5, TALL - .6, 26.4)[2]
    n.rect(mesh, "kit_dark", .3, n.L - .3, TALL, 26.3, .03)
    for k in range(9):
        u = .35 + (n.L - .7) * k / 8
        n.box(mesh, LOUVRE, u - .09, u + .09, TALL - .1, 26.7, .03, .5, "flrt")
    _box(mesh, ctx, p, 16.5, 24.5, 53.5, 60.0, TALL - .6, 27.4)
    _box(mesh, ctx, p, 38.0, 48.6, 12.0, 23.0, LOW - .6, 19.5)
    q = _box(mesh, ctx, p, 49.5, 56.8, 25.0, 37.0, LOW - .6, 15.4, TAN)
    q[1].rect(mesh, "kit_dark", 2.0, 7.0, 13.9, 14.5, .03)
    return top


def _box(mesh, ctx, p, u0, u1, w0, w1, y0, y1, mat=BRICK):
    """A box on a roof; returns its walls: south, east, north, west."""
    r = p.rect(u0, u1, w0, w1)
    q = [p.wall(a, c) for a, c in (((u0, w0), (u1, w0)), ((u1, w0), (u1, w1)), ((u1, w1), (u0, w1)), ((u0, w1), (u0, w0)))]
    for w in q:
        w.rect(mesh, mat, 0, w.L, y0, y1)
        w.box(mesh.detail, EDGE, 0, w.L, y1 - .12, y1, 0, .05, "ftb")
    mesh.flat("roof_gravel", [r], y1, True)
    ctx.record(r, y0, y1)
    return q


def _parapet(mesh, ring, y, h, thick=.3):
    inner = G.offset_ring(ring, -thick)
    P = lambda q, v: (q[0], v, -q[1])
    for i in range(len(ring)):
        j = (i + 1) % len(ring)
        mesh.face(CONC, [P(ring[i], y), P(ring[j], y), P(inner[j], y), P(inner[i], y)])
        mesh.face(CONC, [P(inner[j], y - h), P(inner[i], y - h), P(inner[i], y), P(inner[j], y)])
