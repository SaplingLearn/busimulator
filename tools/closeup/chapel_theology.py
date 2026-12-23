"""Marsh Chapel, the two plaza arcades beside it and the School of Theology, up close.

The chapel's front, its long walls, the arcades and the doorways follow published photographs (bu.edu,
BU Today and the School's own pages; 1950s to 2020s) and the architects' measured cross-section of 1948.
refs/survey/realism/chapel_theology.md says what each part follows and what is an ESTIMATE.

The generator's landmark_chapel(), landmark_arcade() and landmark_theology() draw the shapes on the main
mesh, partly with the functions here, and leave their frames on ctx (ctx.chapel, ctx.arcade, ctx.theology);
finish() adds what is only seen from nearby. An arch o is (centre, half width, springing, rise), as in the
generator's chapel_arch_y().
"""
import math
import types

from . import kit as K

G = None

PLAIN = {
    "chapel_oak_wood": (112, 68, 42),       # the plaza doors: varnished oak
    "chapel_gilt": (170, 134, 74),          # the carved, gilded strips on them
    "chapel_gilt_dark": (104, 78, 44),
    "chapel_leaf_dark": (52, 86, 44),
    "arcade_tile": (28, 104, 108),          # the arcades' ceilings: glazed blue-green tile
    "arcade_tile_lt": (40, 122, 124),
    "arcade_flag": (156, 148, 132),         # their flagstones
    "arcade_flag_dk": (138, 130, 115),
    "theology_steel_frame": (52, 86, 88),   # blue-green steel casements
}
CHAPEL, WEST, EAST, THEOLOGY = "way/1007090937", "way/1007090934", "way/1007090938", "way/1007090933"
BUILDINGS = {CHAPEL, WEST, EAST, THEOLOGY}

S, T = "chapel_stone", "chapel_trim"
FAR = 0                                     # effort of what stands on the detail tier


def finish(mesh, b, ctx, vols, top):
    if b.ref == CHAPEL:
        _chapel(mesh, b, ctx)


# ---- arches and openings -------------------------------------------------------------------------

def _rnd(o):
    """Radius of a two-centred arch, and how far beyond its axis its centres lie."""
    _, h, _, r = o
    c = (r * r - h * h) / (2 * h)
    return h + c, c


def _inset(o, t):
    """The two-centred arch o moved in by t along its normal (out: t < 0)."""
    R, c = _rnd(o)
    return (o[0], o[1] - t, o[2], math.sqrt(max(0.0, (R - t) ** 2 - c * c)))


def _over(o, n):
    """The underside of an arch from its right springing over the crown to its left one."""
    return [(s, G.chapel_arch_y(o, s)) for s in reversed(G.chapel_arch_breaks(o, n))]


def _ring(o, sill, n):
    """The outline of an arched opening, counter-clockwise from its left foot."""
    return [(o[0] - o[1], sill), (o[0] + o[1], sill)] + _over(o, n)


def _legs(o, foot, n):
    """The path of a moulding up the right jamb, over the head and down the left one."""
    return [(o[0] + o[1], foot)] + _over(o, n) + [(o[0] - o[1], foot)]


def _loft(m, w, mat, p, o0, q, o1, closed=False, sill=None):
    """The surface between two outlines of as many points, at depths o0 and o1: a reveal, a splay, the
    face of a step. sill: another material for the first side."""
    for i in range(len(p) if closed else len(p) - 1):
        j = (i + 1) % len(p)
        w.face(m, sill if sill and i == 0 else mat, [p[i] + (o0,), p[j] + (o0,), q[j] + (o1,), q[i] + (o1,)])


def _sheet(m, ctx, w, u0, u1, y0, y1, o, hi=True, lit="lit_soft", off=22.5):
    """A sheet of leaded glass cut from the clear part of the chapel's painted light, with the light of a
    service behind it in the evening. hi: the upper of the two clear parts."""
    a, b = (25.6, 38.8) if hi else (42.0, 57.0)
    vb, vt = G.band_v(G.B_CHAPEL_1)
    v = lambda r: vb + (vt - vb) * (1 - r / 64)
    m.face("facade_0", [w.P(u0, y0, o), w.P(u1, y0, o), w.P(u1, y1, o), w.P(u0, y1, o)],
           [(44.6 / 128, v(b)), (62.4 / 128, v(b)), (62.4 / 128, v(a)), (44.6 / 128, v(a))])
    if lit:
        K.glow(ctx, w, K.Rect(u0 + .01, u1 - .01, y0 + .01, y1 - .01), o + .02, lit, 16.6, off)


def _cusped(m, w, o, width, o0, o1, mat, n=14, deep=.34):
    """The cusped head of a light: the stone between the arch o and a trefoiled line in it."""
    c, h, ys, r = o
    pts, low = [], ys + .06 * h
    for k in range(n + 1):
        a = math.pi * k / n
        dx, dy = math.cos(a), math.sin(a)
        lo, hi = 0.0, h + r
        for _ in range(26):                                       # where the ray meets the arch
            t = (lo + hi) / 2
            x, y = c + dx * t, low + dy * t
            lo, hi = (t, hi) if abs(x - c) < h and y < G.chapel_arch_y(o, x) else (lo, t)
        g = math.degrees(a)
        peak = max(0.0, 1 - abs((g if g < 90 else 180 - g) - 52) / 30)
        t_in = lo - width / 2 - deep * h * peak ** 1.6
        pts.append(((c + dx * lo, low + dy * lo), (c + dx * t_in, low + dy * t_in)))
    for (p0, q0), (p1, q1) in zip(pts, pts[1:]):
        w.face(m, mat, [q0 + (o1,), p0 + (o1,), p1 + (o1,), q1 + (o1,)])
        w.face(m, mat, [q0 + (o0,), q0 + (o1,), q1 + (o1,), q1 + (o0,)])


def _foiled(m, w, u, y, r, lobes, o0, o1, mat, n=6, turn=0.0, reach=.93):
    """A stone plate filling a circle of radius r, pierced by a foil of so many lobes."""
    c = r * (.58 if lobes <= 4 else .68)
    rl = r * reach - c
    pts = []
    for k in range(lobes * n + 1):
        a = 2 * math.pi * k / (lobes * n)
        f = ((a * lobes / (2 * math.pi) + .5) % 1 - .5) * 2 * math.pi / lobes       # from the nearest lobe's axis
        ri = c * math.cos(f) + math.sqrt(max(0.0, rl * rl - (c * math.sin(f)) ** 2))
        d = (math.cos(a + turn), math.sin(a + turn))
        pts.append(((u + d[0] * r, y + d[1] * r), (u + d[0] * ri, y + d[1] * ri)))
    for (p0, q0), (p1, q1) in zip(pts, pts[1:]):
        w.face(m, mat, [q0 + (o1,), p0 + (o1,), p1 + (o1,), q1 + (o1,)])
        w.face(m, mat, [q0 + (o0,), q0 + (o1,), q1 + (o1,), q1 + (o0,)])


def _voussoirs(m, w, o, t0, t1, n, at=.004, mat="kit_mortar", stone=S):
    """The ring of stones round an arch, from t0 to t1 outside its line, laid flush in the wall: plain
    faces over the wall's own courses, a joint between them and one along their backs."""
    p = _over(o, 9)
    mit = K._mitres(p, False)
    at_ = lambda i, t: (p[i][0] + mit[i][0] * t, p[i][1] + mit[i][1] * t)
    for i in range(len(p) - 1):
        q = [at_(i, t0), at_(i, t1), at_(i + 1, t1), at_(i + 1, t0)]
        w.face(m, K.laid(stone), [v + (at,) for v in q])
        q = [at_(i, t1 - .004), at_(i, t1 + .004), at_(i + 1, t1 + .004), at_(i + 1, t1 - .004)]
        w.face(m, mat, [v + (at + .002,) for v in q])
    L = [0.0]
    for a, b in zip(p, p[1:]):
        L.append(L[-1] + math.dist(a, b))
    for k in range(0, n + 1):
        s = min(L[-1] - 1e-6, max(1e-6, L[-1] * k / n))
        i = max(j for j in range(len(p) - 1) if L[j] <= s)
        f = (s - L[i]) / (L[i + 1] - L[i])
        (x0, y0), (x1, y1) = ((at_(i, t)[0] + (at_(i + 1, t)[0] - at_(i, t)[0]) * f, at_(i, t)[1] + (at_(i + 1, t)[1] - at_(i, t)[1]) * f) for t in (t0, t1))
        d = math.hypot(x1 - x0, y1 - y0)
        tx, ty = -(y1 - y0) / d * .004, (x1 - x0) / d * .004
        w.face(m, mat, [(x0 - tx, y0 - ty, at + .002), (x1 - tx, y1 - ty, at + .002), (x1 + tx, y1 + ty, at + .002), (x0 + tx, y0 + ty, at + .002)][::-1])


ROLL = lambda r, u, v, n=8, a0=-60, a1=240: [(u + r * math.cos(math.radians(a0 + (a1 - a0) * k / n)), v + r * math.sin(math.radians(a0 + (a1 - a0) * k / n)))
                                             for k in range(n, -1, -1)]
HOOD = [(0, -.02), (0, .1), (.05, .17), (.17, .19), (.27, .12), (.33, -.02)]
LABEL = [(0, -.01), (.01, .07), (.05, .11), (.12, .1), (.18, 0)]


class _Tilt(K.Wall):
    """A wall's plane turned by `ang` in itself round the point (u0, y0): for bands along a gable."""
    __slots__ = ("w", "u0", "y0", "c", "s")

    def __init__(self, w, u0, y0, ang):
        K.Wall.__init__(self, w.a, w.b, tops=True)
        self.w, self.u0, self.y0, self.c, self.s = w, u0, y0, math.cos(ang), math.sin(ang)

    def P(self, u, y, o=0.0):
        return self.w.P(self.u0 + u * self.c - y * self.s, self.y0 + u * self.s + y * self.c, o)

    def _hid(self, ny, no, y):
        return False


# ---- the chapel: main shapes ---------------------------------------------------------------------

GREAT = 3.8, 11.4, 4.8                      # the great arch: half width, springing, rise; it peaks at 16.2 m
RECESS = 1.4                                # how deep it is cut into the front
STEP, SPLAY = .28, .95                      # its moulded outer step, and how much narrower it is at the back
LANDING = .78                               # the top of the steps inside it
DOOR = 1.4, 1.12, 3.55, 1.3                 # the doorways: centre from the axis, half width, springing, rise
DOOR_HEAD, DOOR_BACK, DOOR_LEAF = 3.16, .5, .72      # head of the leaves; depth of the tympanum, of the leaves
GREAT_WINDOW, GREAT_SILL = (1.8, 12.2, 2.4), 8.6     # three lights under a foiled circle
LOW_LIGHTS, LOW_SILL = (1.2, .4, 7.85, .42), 7.0     # three small lights under it: pitch, half width, springing, rise
GREAT_BARS = [[(-.6, 8.6), (-.6, 11.2)], [(.6, 8.6), (.6, 11.2)]]
FOILS = (0.0, 13.25, .93), ((-1.17, 12.56, .37), (1.17, 12.56, .37))
SIDE_LIGHT = .75                            # rise of the two lights of a side window


def great(d):
    """The great arch and its two inner lines, in the front wall's own metres."""
    a = (d.uc - d.FU0, *GREAT)
    return a, _inset(a, STEP), _inset(a, SPLAY)


def front_main(mesh, ctx, d):
    """Behind the great arch: a step for its mouldings, a plain splay, and the back wall with the great
    window, three small lights and two doorways, all cut through."""
    w = d.front
    a0, a1, a2 = great(d)
    c, n = a0[0], 7
    p0, p1, p2 = (_legs(a, 0.0, n) for a in (a0, a1, a2))
    _loft(mesh, w, S, p0, 0.0, p0, -.3)
    _loft(mesh, w, S, p0, -.3, p1, -.3)
    _loft(mesh, w, S, p1, -.3, p2, -RECESS)
    back, want = (lambda s, h: w.P(s, h, -RECESS)), G.chapel_dir(d.F, 0, -1)
    lo, hi = c - a2[1], c + a2[1]
    doors = [(c + s * DOOR[0], *DOOR[1:]) for s in (-1, 1)]
    lights = [(c + k * LOW_LIGHTS[0], *LOW_LIGHTS[1:]) for k in (-1, 0, 1)]
    win = (c, *GREAT_WINDOW)
    wall = lambda y0, y1, holes, k, **kw: G.chapel_pierced(mesh, S, back, want, lo, hi, y1, openings=holes, bottom=y0, k=k, **kw)
    wall(LANDING - .1, lambda s: LOW_SILL, doors, 5)
    wall(LOW_SILL, lambda s: GREAT_SILL, lights, 3)
    wall(GREAT_SILL, lambda s: G.chapel_arch_y(a2, s), [win], 6, kinks=G.chapel_arch_breaks(a2, n))
    # the glass, set back in splayed reveals
    _loft(mesh, w, S, _ring(win, GREAT_SILL, 6), -RECESS, _ring(_inset(win, .1), GREAT_SILL + .12, 6), -RECESS - .35, closed=True, sill=T)
    for k in range(3):
        for i, (y0, y1) in enumerate(((GREAT_SILL, 10.8), (10.8, 12.75), (12.75, 14.62))):
            _sheet(mesh, ctx, w, c - 1.8 + 1.2 * k, c - .6 + 1.2 * k, y0, y1, -RECESS - .35, hi=i > 0)
    for o in lights:
        _loft(mesh, w, S, _ring(o, LOW_SILL, 3), -RECESS, _ring(o, LOW_SILL + .05, 3), -RECESS - .25, closed=True, sill=T)
        _sheet(mesh, ctx, w, o[0] - o[1], o[0] + o[1], LOW_SILL, LOW_SILL + 1.3, -RECESS - .25)
    for o in doors:
        u0, u1 = o[0] - o[1], o[0] + o[1]
        q = _legs(o, LANDING, 5)
        _loft(mesh, w, S, q, -RECESS, q, -RECESS - DOOR_BACK)
        w.shape(mesh, S, _ring(o, DOOR_HEAD, 5), -RECESS - DOOR_BACK)
        r0, r1 = -RECESS - DOOR_BACK, -RECESS - DOOR_LEAF
        for q in ([(u0, DOOR_HEAD, r1), (u1, DOOR_HEAD, r1), (u1, DOOR_HEAD, r0), (u0, DOOR_HEAD, r0)],
                  [(u0, LANDING, r0), (u0, LANDING, r1), (u0, DOOR_HEAD, r1), (u0, DOOR_HEAD, r0)],
                  [(u1, LANDING, r1), (u1, LANDING, r0), (u1, DOOR_HEAD, r0), (u1, DOOR_HEAD, r1)]):
            w.face(mesh, S, q)
        w.face(mesh, "chapel_step", [(u0, LANDING, -RECESS), (u1, LANDING, -RECESS), (u1, LANDING, r1), (u0, LANDING, r1)])
        w.rect(mesh, "chapel_oak_wood", u0, u1, LANDING, DOOR_HEAD, r1)


def side_window(v):
    """The opening of a long wall's window centred on v, and its inner line at the glass."""
    half, _, spring, rise = G.CHAPEL_WINDOW
    o = (v, half, spring, rise)
    return o, _inset(o, .2)


def flank_glass(mesh, ctx, w, mids):
    """The splayed reveals and the leaded glass of the long wall w, windows centred on `mids`."""
    sill, deep = G.CHAPEL_WINDOW[1], G.CHAPEL_WINDOW_DEEP
    for c in mids:
        o, i = side_window(c)
        _loft(mesh, w, S, _ring(o, sill, 5), 0.0, _ring(i, sill + .22, 5), -deep, closed=True, sill=T)
        y1 = i[2] + i[3]
        ym = sill + .22 + (y1 - sill - .22) * .46
        for u0, u1 in ((c - i[1], c), (c, c + i[1])):
            _sheet(mesh, ctx, w, u0, u1, sill + .22, ym, -deep, hi=False)
            _sheet(mesh, ctx, w, u0, u1, ym, y1, -deep)


def side_bars(c):
    """The tracery of a side window: a mullion, two lights and a circle over them."""
    _, i = side_window(c)
    hw = i[1] / 2
    ys = i[2] - .42
    lights = [(c - hw, hw, ys, SIDE_LIGHT), (c + hw, hw, ys, SIDE_LIGHT)]
    return lights, (c, i[2] + .96, .6), [(c, G.CHAPEL_WINDOW[1] + .2), (c, i[2] + .37)]


ROSE_OUTER, ROSE_LIGHT, ROSE_EYE = 1.5, (1.02, .37), .62      # radius of the glass; the ring of eight lights; the eye


def river_main(mesh, ctx, d):
    """What stands in the river gable's shallow arch: a round window, three lancets and a planked door."""
    w = d.river
    c, deep = d.U1 - d.uc, .5
    back = (c, 3.0, 10.6, 3.9)
    cy = G.CHAPEL_ROSE[0]
    ring = _ring(back, -.2, 6)
    rose = K.circle(c, cy, 1.62, 24)
    lancets = [(c + k * 1.5, .42, 6.3, .62) for k in (-1, 0, 1)]
    door = (c, .95, 2.3, .75)
    holes = [rose] + [_ring(o, 4.7, 3) for o in lancets] + [_ring(door, 0.0, 5)]
    v, tris = G.triangulate([ring] + [h[::-1] for h in holes])
    for k in range(0, len(tris), 3):
        t = [v[i] for i in tris[k:k + 3]]
        if (t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]) < 0:
            t.reverse()
        w.face(mesh, S, [q + (-deep,) for q in t])
    inner = K.circle(c, cy, ROSE_OUTER, 24)
    _loft(mesh, w, S, rose, -deep, inner, -deep - .3, closed=True)
    for u0, u1 in ((c - 1.5, c), (c, c + 1.5)):
        for y0, y1, hi in ((cy - 1.5, cy, False), (cy, cy + 1.5, True)):
            _sheet(mesh, ctx, w, u0, u1, y0, y1, -deep - .3, hi)
    for o in lancets:
        _loft(mesh, w, S, _ring(o, 4.7, 3), -deep, _ring(o, 4.78, 3), -deep - .25, closed=True, sill=T)
        _sheet(mesh, ctx, w, o[0] - o[1], o[0] + o[1], 4.7, 6.95, -deep - .25)
    p = _legs(door, 0.0, 5)
    _loft(mesh, w, S, p, -deep, p, -deep - .3)
    w.shape(mesh, "chapel_oak_wood", _ring(door, 0.0, 5), -deep - .3)


def corner_main(mesh, d, us):
    """A front corner buttress: two stages with a weathered set-off, and an octagonal pinnacle growing
    out of its top. Returns the pinnacle's tip."""
    uw = d.FU0 if us < 0 else d.FU1
    o0 = uw - .95 if us < 0 else uw - .65
    lo, hi = (o0, o0 + 1.6, d.VF - .95, d.VF + .85), (o0 + .25, o0 + 1.35, d.VF - .7, d.VF + .65)
    y1, y2, ytop = CORNER_SETOFF[0], CORNER_SETOFF[1], d.shoulder + 1.3
    G.chapel_box(mesh, S, d.F, *lo, -.2, y1, top=False)
    G.chapel_box(mesh, S, d.F, *hi, y2, ytop)
    P = lambda r, y: [(r[0], r[2], y), (r[1], r[2], y), (r[1], r[3], y), (r[0], r[3], y)]
    a, b = P(lo, y1), P(hi, y2)
    for i, want in enumerate(((0, -1), (1, 0), (0, 1), (-1, 0))):
        j = (i + 1) % 4
        G.chapel_face(mesh, T, [G.chapel_p(d.F, *q) for q in (a[i], a[j], b[j], b[i])], G.chapel_dir(d.F, *want, 1))
    c = G.chapel_xy(d.F, o0 + .8, d.VF - .05)
    p = K.at_point(c, d.F[1], tops=True)
    r, h = PINNACLE
    K.lathe(mesh, p, (0, ytop, 0), [(r, 0), (r, h * .5), (r * 1.2, h * .515), (r * 1.2, h * .535), (r * .86, h * .56), (.03, h)], T, sides=8, turn=22.5, back=True)
    d.corners.append(types.SimpleNamespace(c=c, lo=lo, hi=hi, us=us, ytop=ytop))
    return ytop + h


CORNER_SETOFF = 7.5, 8.05
PINNACLE = .42, 7.7                         # radius of the shaft, height with its spirelet


# ---- the chapel up close -------------------------------------------------------------------------

def _chapel(mesh, b, ctx):
    d, m = ctx.chapel, mesh.close
    _great_front(mesh, ctx, d)
    for k, o in enumerate(great_doors(d)):
        _doorway(m, ctx, d.front, o, k)
    _front_lights(mesh, ctx, d)
    _gable_band(m, d)
    for q in d.corners:
        _corner(m, mesh.detail, d, q)
    for w, mids, butts in d.flanks:
        _flank(m, mesh.detail, d, w, mids, butts)
    _river(mesh, d)
    _plaza(m, ctx, d)


def great_doors(d):
    c = d.uc - d.FU0
    return [(c + s * DOOR[0], *DOOR[1:]) for s in (-1, 1)]


def _great_front(mesh, ctx, d):
    m, far, w = mesh.close, mesh.detail, d.front
    a0, a1, a2 = great(d)
    c = a0[0]
    # the hood mould and the rolls in the arch's step, down to a moulded foot on the landing
    G.chapel_hood(far, T, lambda s, h: w.P(s, h), G.chapel_dir(d.F, 0, -1), a0, .24, .1, stop=.0, y_stop=.0)
    K.trim(m, w, _over(a0, 14), HOOD, T, ends=True)
    foot = LANDING + .55
    for r, u, v in ((.085, -.1, -.1), (.055, -.21, -.225)):
        K.trim(m, w, _legs(a0, foot, 14), ROLL(r, u, v), T, ends=False)
    K.trim(m, w.out(-.3), _legs(a1, foot, 14), ROLL(.05, .0, .0, 6), T, ends=False)
    K.trim(m, w.out(-RECESS), _legs(a2, LANDING, 14), ROLL(.07, .02, .02, 6, -10, 190), T, ends=False)
    _voussoirs(m, w, a0, .3, .78, 23)
    for sg in (-1, 1):
        u = c + sg * a0[1]
        a, b = sorted((u, u - sg * (STEP + .06)))
        w.box(m, T, a, b, LANDING, foot - .1, -.3, .03, "flrt")
        w.bracket(m, T, [(-.3, foot - .1), (.045, foot - .1), (.045, foot - .06), (-.12, foot + .04), (-.3, foot + .04)], a - .01, b + .01)
        # the hood ends on a boss, and under it a blind pinnacle runs down the wall
        x = u + sg * .16
        K.lathe(m, w, (x, a0[2] - .1, 0), [(.21, 0), (.24, .1), (.16, .24), (0, .27)], T, axis="o", sides=10)
        K.ornament(m, w, x, a0[2] - .1, .3, "rosette", T, d=.05, o=.22, petals=6, effort=1)
        _blind_pinnacle(m, w, x, 7.6, a0[2] - .38)
    # the back wall: strings under and over the small lights, the sill of the great window
    back = w.out(-RECESS)
    lo, hi = back.at(c - a2[1]), back.at(c + a2[1])
    K.moulding(m, [lo, hi], K.string_profile(.24, .13), 6.3, T, every=1.35, ends=False)
    K.moulding(m, [lo, hi], [(0, 0), (.03, .02), (.05, .07), (.12, .1), (.14, .15), (.14, .19), (0, .27)], 8.36, T, every=1.35, ends=False)
    glass = back.out(-.35)
    win, inner = (c, *GREAT_WINDOW), _inset((c, *GREAT_WINDOW), .1)
    K.trim(m, back, _legs(win, GREAT_SILL, 12), [(-.05, -.12), (-.05, -.05), (0, .02), (.05, .075), (.12, .08), (.17, .03), (.17, 0)], T, ends=False)
    K.trim(m, back, _over(_inset(win, -.2), 12), LABEL, T)
    for sg in (-1, 1):
        K.ornament(m, back, c + sg * (win[1] + .3), win[2] - .04, .24, "rosette", T, d=.12, petals=6)
    _voussoirs(m, back, win, .3, .58, 15)
    bars = [[(c + u, y) for u, y in p] for p in GREAT_BARS]
    heads = [(c + 1.2 * k, .6, 11.2, .95) for k in (-1, 0, 1)]
    big, small = FOILS
    far_bars = bars + [_over(o, 3) for o in heads] + [(K.circle(c + big[0], big[1], big[2], 14), True)] + [(K.circle(c + u, y, r, 8), True) for u, y, r in small]
    K.tracery(far, glass, far_bars, S, .17, o1=.2, effort=FAR)
    K.tracery(m, glass, bars, T, .17, .05, 0, .24, 2)
    K.tracery(m, glass, [_over(o, 7) for o in heads], T, .15, .05, 0, .22, 1)
    K.tracery(m, glass, [(K.circle(c + big[0], big[1], big[2], 28), True)] + [(K.circle(c + u, y, r, 16), True) for u, y, r in small], T, .15, .05, 0, .24, 2)
    for o in heads:
        _cusped(m, glass, _inset(o, .06), .02, 0, .11, S, 16)
    _foiled(m, glass, c + big[0], big[1], big[2] - .05, 8, 0, .13, S)
    K.lathe(m, glass, (c + big[0], big[1], 0), [(.1, 0), (.1, .1), (.05, .14), (0, .15)], T, axis="o", sides=10)
    for u, y, r in small:
        _foiled(m, glass, c + u, y, r - .05, 4, 0, .13, S, 7, math.pi / 4)
    # iron saddle bars across the lights, one stay up each
    for k in range(3):
        u0, u1 = c - 1.8 + 1.2 * k + (.12 if k == 0 else .07), c - .6 + 1.2 * k - (.12 if k == 2 else .07)
        for i in range(1, 6):
            glass.box(m, "lma_metal", u0, u1, GREAT_SILL + .5 * i - .012, GREAT_SILL + .5 * i + .012, .005, .035, "ftb")
    # the three small lights: a square label over each cusped head
    for k in (-1, 0, 1):
        o = (c + k * LOW_LIGHTS[0], *LOW_LIGHTS[1:])
        u0, u1 = o[0] - o[1], o[0] + o[1]
        K.trim(m, back, _legs(o, LOW_SILL, 6), [(0, -.06), (0, .02), (.03, .05), (.07, .05), (.1, 0)], T, ends=False)
        _cusped(m, back.out(-.25), _inset(o, .02), .02, 0, .1, S, 12)
        back.box(m, "lma_metal", o[0] - .01, o[0] + .01, LOW_SILL + .04, LOW_SILL + 1.2, -.24, -.215, "flr")
        for y in (7.35, 7.7):
            back.box(m, "lma_metal", u0 + .02, u1 - .02, y - .01, y + .01, -.24, -.21, "ftb")
    K.trim(m, back, [(c + 1.72, 7.75), (c + 1.72, 8.33), (c - 1.72, 8.33), (c - 1.72, 7.75)], LABEL[:4] + [(.12, 0)], T)
    _pedestal(m, back, c)


def _blind_pinnacle(m, w, u, y0, y1):
    """A slender shaft against the wall on a corbel, with a gablet and a crocketed top."""
    r, h = .085, y1 - y0
    K.lathe(m, w, (u, y0 - .4, 0), [(.015, 0), (.05, .1), (.045, .16), (.13, .34), (.13, .4), (r, .44), (r, h * .55), (r * 1.4, h * .57), (r * 1.4, h * .6), (r, h * .62), (.012, h + .4)],
            T, sides=8, caps=False)
    g = w.out(r)
    g.slab(m, T, [(u - .11, y0 + h * .46), (u + .11, y0 + h * .46), (u, y0 + h * .46 + .34)], -.05, .03)
    for i in range(5):
        y = y0 + h * (.66 + .06 * i) - .1
        z = r * (1 - .19 * i)
        for sg in (-1, 1):
            w.face(m, T, [(u + sg * z * .7, y, z * .6), (u + sg * (z + .06), y + .05, z * .5), (u + sg * z * .6, y + .1, z * .6)][::sg])


def _pedestal(m, w, c):
    """On the pier between the doorways: a corbelled pedestal under a canopy. Nobody stands on it."""
    p = 3.72
    K.lathe(m, w, (c, p, 0), [(.02, 0), (.09, .04), (.07, .09), (.15, .3), (.23, .36), (.24, .44), (.18, .5), (.17, .62), (.27, .7), (.29, .78), (.24, .83), (.24, .9)],
            T, sides=8, turn=22.5)
    for k in range(5):                                             # leaves round the corbel
        a = math.radians(30 + 30 * k)
        x, z = math.cos(a), math.sin(a)
        w.face(m, S, [(c + x * .1 - z * .05, p + .1, z * .1 + x * .05), (c + x * .1 + z * .05, p + .1, z * .1 - x * .05),
                      (c + x * .2 + z * .055, p + .32, z * .2 - x * .055), (c + x * .24, p + .37, z * .24), (c + x * .2 - z * .055, p + .32, z * .2 + x * .055)][::-1])
    y = 6.62                                                       # the canopy: three gablets, a crocketed spirelet
    K.lathe(m, w, (c, y, 0), [(.27, 0), (.27, .07), (.24, .1), (.24, .5), (.28, .56), (.28, .62), (.17, .68), (.02, 1.3)], T, sides=8, turn=22.5, caps=False)
    w.plan(m, S, [(c - .25, 0), (c - .1, .25), (c + .1, .25), (c + .25, 0)], y + .001, y + .02, bottom=True)
    for dx, tw in ((0, 0), (-1, -1), (1, 1)):
        g = w.out(.225) if not dx else K.Wall(w.at(c - .3, .02), w.at(c - .1, .235)) if dx < 0 else K.Wall(w.at(c + .1, .235), w.at(c + .3, .02))
        u = c if not dx else g.L / 2
        half = .1
        g.slab(m, T, [(u - half, y + .06), (u - half * .62, y + .02), (u - half * .55, y + .16), (u, y + .27), (u + half * .55, y + .16), (u + half * .62, y + .02), (u + half, y + .06),
                      (u + half, y + .34), (u, y + .62), (u - half, y + .34)], 0, .035)
        K.lathe(m, g, (u, y + .62, .02), [(.02, 0), (.045, .03), (.02, .07), (0, .1)], T, sides=6)


def _doorway(m, ctx, w, o, k):
    """One of the two plaza doorways: a hollow moulding with leaves in it, a blank shield on the
    tympanum, and a pair of panelled oak leaves with carved, gilded strips."""
    back = w.out(-RECESS)
    c, half = o[0], o[1]
    K.trim(m, back, _legs(o, LANDING, 10), [(-.055, -.34), (-.055, -.27), (-.03, -.2), (-.01, -.16), (-.045, -.12), (-.05, -.05), (-.01, -.005), (.02, .035), (.07, .04), (.1, .0)],
           T, ends=False)
    _voussoirs(m, back, o, .09, .34, 11)
    for f in (.12, .27, .42, .58, .73, .88):                       # carved leaves in the hollow
        p = _over(o, 24)
        x, y = p[round(f * (len(p) - 1))]
        t = back.out(-.11)
        K.ornament(m, t, c + (x - c) * .97, y - .02, .21, "rosette", S, d=.07, petals=5, effort=2)
    tymp = back.out(-DOOR_BACK)
    K.ornament(m, tymp, c, 4.02, .62, "roundel", T, d=.045)
    K.ornament(m, tymp, c, 4.0, .4, "shield", T, d=.05)
    for sg in (-1, 1):
        tymp.box(m, T, *sorted((c + sg * .31, c + sg * .37)), 3.98, 4.04, 0, .03, "flrtb")
    K.moulding(m, [tymp.at(c - half + .055), tymp.at(c + half - .055)], [(0, 0), (.035, .01), (.035, .06), (0, .09)], DOOR_HEAD + .01, T, every=0, ends=False)
    # the leaves
    f = w.out(-RECESS - DOOR_LEAF)
    u0, u1 = c - half, c + half
    K.frame(m, f, "chapel_oak_wood", K.Rect(u0, u1, LANDING, DOOR_HEAD), K.Rect(u0 + .06, u1 - .06, LANDING, DOOR_HEAD - .06), .07, returns="i")
    for i in range(2):
        r = K.Rect(*((u0 + .065, c - .004) if i == 0 else (c + .004, u1 - .065)), LANDING + .02, DOOR_HEAD - .065)
        _gilt_leaf(m, f, r, i)
    f.box(m, "chapel_oak_wood", c - .022, c + .022, LANDING + .02, DOOR_HEAD - .07, .03, .056, "flr")
    f.box(m, "kit_bronze", u0, u1, LANDING, LANDING + .022, 0, .16, "ft")
    # a small bronze lantern on each side in the outer splay
    j = _splay(w, k)
    y, u = 3.05, j.L * .72 if k else j.L * .28
    j.box(m, "lma_metal", u - .09, u + .09, y - .24, y + .24, 0, .03, "flrtb")
    K.lantern(m, j, u, y, "lma_metal", .5, .12, square=True)
    K.glow(ctx, j, K.Rect(u - .07, u + .07, y - .12, y + .12), .235)


def _splay(w, k):
    """The left (0) or the right (1) splayed side of the great arch, as a Wall seen from the plaza."""
    c = w.L / 2
    a, b = GREAT[0] - STEP, GREAT[0] - SPLAY
    return K.Wall(w.at(c - a, -.3), w.at(c - b, -RECESS)) if k == 0 else K.Wall(w.at(c + b, -RECESS), w.at(c + a, -.3))


def _gilt_leaf(m, f, r, i):
    """An oak door leaf: six rails and two stiles carved with a running pattern and gilded, between them
    rows of small and of tall panels, a lozenge on each tall pair."""
    o, st, rail = .03, .085, .07
    f.rect(m, "chapel_oak_wood", r.u0, r.u1, r.y0, r.y1, o)
    f.box(m, "chapel_oak_wood", r.u0, r.u1, r.y0, r.y1, 0, o, "lr")
    rows = (.3, .58, .2, .58, .22)                                 # from the foot
    k = (r.h - rail * 6) / sum(rows)
    y = r.y0
    a, b = r.u0 + st, r.u1 - st
    strips = [(r.u0 + .008, r.u0 + st - .008, r.y0, r.y1), (r.u1 - st + .008, r.u1 - .008, r.y0, r.y1)]
    for n, h in enumerate((*rows, 0)):
        strips.append((a, b, y + .008, y + rail - .008))
        y += rail
        if not h:
            break
        h *= k
        mid = (a + b) / 2
        cols = [(a, mid - .02), (mid + .02, b)] if h < .4 else [(a, mid - .13), (mid - .1, mid + .1), (mid + .13, b)]
        for p, q in cols:
            K.panel(m, f, K.Rect(p + .012, q - .012, y + .012, y + h - .012), "chapel_oak_wood", .012, .025, fielded=True, o=o)
        if h > .4:
            K.ornament(m, f, mid, y + h / 2, .19, "lozenge", "chapel_gilt_dark", d=.03, ratio=1.0, o=o + .012)
            f.slab(m, "chapel_gilt_dark", [(mid - .085, y + h / 2), (mid, y + h / 2 - .16), (mid + .085, y + h / 2), (mid, y + h / 2 + .16)], o + .01, o + .024)
        y += h
    for u0, u1, y0, y1 in strips:
        f.box(m, "chapel_gilt", u0, u1, y0, y1, o, o + .01, "flrtb")
        up = y1 - y0 > u1 - u0
        L, W = (y1 - y0, u1 - u0) if up else (u1 - u0, y1 - y0)
        n = max(1, round(L / .1))
        for j in range(n):                                         # the running pattern: leaves along a stem
            s, z = L * (j + .5) / n, W * .42
            q = [(s - .042, 0), (s, -z), (s + .042, 0), (s, z)]
            q = [(u0 + W / 2 - v, y0 + p) if up else (u0 + p, y0 + W / 2 + v) for p, v in q]
            ctr = (sum(p[0] for p in q) / 4, sum(p[1] for p in q) / 4)
            for e in (0, 2) if j % 2 else (1, 3):
                f.face(m, "chapel_gilt_dark", [(*q[e], o + .0105), (*q[(e + 1) % 4], o + .0105), (*ctr, o + .02)])
                f.face(m, "chapel_gilt_dark", [(*q[(e + 1) % 4], o + .0105), (*q[(e + 2) % 4], o + .0105), (*ctr, o + .02)])
    u = r.u1 - st / 2 if i == 0 else r.u0 + st / 2
    f.box(m, "lma_metal", u - .028, u + .028, r.y0 + .9, r.y0 + 1.28, o + .01, o + .018, "flrtb")
    K.pull(m, f, u, r.y0 + .95, r.y0 + 1.23, o + .018, "lma_metal", .013)
    K.hinges(m, f, r.u0 if i == 0 else r.u1, r.y0, r.y1, o, "kit_bronze", 4)


FRONT_LIGHT = 5.2, .34, 2.86, 4.55          # the small leaded window beside each side of the arch: centre from the axis, half width, sill, head


def _front_lights(mesh, ctx, d):
    """A small square-headed leaded window in the front on either side of the great arch."""
    m, w, c = mesh.close, d.front, d.uc - d.FU0
    e, h, y0, y1 = FRONT_LIGHT
    rs = [K.Rect(c + s * e - h, c + s * e + h, y0, y1) for s in (-1, 1)]
    if K.cut(mesh, ctx, w, rs) < 1:
        return
    for r in rs:
        K.recess(mesh, w, r, .3, S, None)
        _sheet(mesh, ctx, w, r.u0, r.u1, r.y0, r.y1, -.3)
        g = w.out(-.3)
        K.trim(m, w, [(r.u1, r.y0), (r.u1, r.y1), (r.u0, r.y1), (r.u0, r.y0)], [(-.03, -.16), (-.03, -.03), (0, .015), (.08, .015), (.1, 0)], T, ends=False)
        w.bracket(m, T, [(0, r.y0 - .16), (.05, r.y0 - .15), (.05, r.y0 - .05), (-.24, r.y0 + .04)], r.u0 - .12, r.u1 + .12)
        g.box(m, "lma_metal", r.u - .012, r.u + .012, r.y0, r.y1, .0, .03, "flr")
        for k in range(1, 5):
            y = r.y0 + r.h * k / 5
            g.box(m, "lma_metal", r.u0, r.u1, y - .01, y + .01, 0, .035, "ftb")
        K.frame(m, g, "lma_metal", r, r.grow(-.035), .03, returns="i")


def _gable_band(m, d):
    """The band under the gable's coping: square panels, each with a blank shield, over a string."""
    w, c = d.front, d.uc - d.FU0
    ang = math.atan(d.slope)
    deep, gap = .74, .06
    foot = d.FU1 - d.uc - .62                                       # from the axis to the pinnacle's shaft
    L = foot / math.cos(ang)
    stop = L - (deep + .1) * math.tan(ang) + .12
    for sg in (-1, 1):
        t = _Tilt(w, c - foot, d.apex - d.slope * foot, ang) if sg < 0 else _Tilt(w, c, d.apex, -ang)
        put = (lambda s0, s1: (s0, s1)) if sg < 0 else (lambda s0, s1: (L - s1, L - s0))
        n = round(stop / .86)
        a, b = put(0, stop + .5)
        for y, prof in ((-gap - deep - .14, [(0, 0), (.05, .02), (.09, .07), (.09, .1), (0, .15)]), (-gap - .02, [(0, 0), (.03, .01), (.05, .06), (.05, .09)])):
            t.bracket(m, T, [(o, y + v) for o, v in prof], a, b, caps=False)
        for k in range(n):
            u0, u1 = put(stop * k / n, stop * (k + 1) / n)
            r = K.Rect(u0 + .025, u1 - .025, -gap - deep, -gap)
            K.frame(m, t, T, r, r.grow(-.06), .05, returns="i")
            q = r.grow(-.06)
            cu, cy, rr = (q.u0 + q.u1) / 2, (q.y0 + q.y1) / 2, min(q.u1 - q.u0, q.y1 - q.y0) / 2
            _foiled(m, t, cu, cy, rr * 1.02, 4, 0, .03, T, 5, math.pi / 4, .97)
            K.ornament(m, t, cu, cy + .01, rr * 1.05, "shield", S, d=.05, effort=1)
        # the stones of the coping over it
        for k in range(1, 9):
            s = L * k / 9
            t.rect(m, "kit_mortar", s - .005, s + .005, .02, .27, .153)
    K.ornament(m, w, c, d.apex - 1.35, .5, "rosette", T, d=.07, petals=4, effort=1)
    # the cross on the apex: its arms end in little flowers
    y = d.apex + 1.7
    p = K.at_point(G.chapel_xy(d.F, d.uc, d.VF + .25), d.F[1], tops=True)
    for u, yy in ((-.45, y), (.45, y), (0, d.apex + 2.4)):
        for o, k in ((.081, 1), (-.081, -1)):
            q = [(u - .15, yy), (u, yy - .15), (u + .15, yy), (u, yy + .15)]
            for i in range(4):
                p.face(m, T, [(*q[i], o), (*q[(i + 1) % 4], o), (u, yy, o + k * .06)][::k])
    K.lathe(m, p, (0, y, 0), [(.24, -.05), (.24, .05), (.16, .06)], T, axis="o", sides=12, back=True)
    b = w.out(.1)
    b.box(m, T, c - .42, c + .42, d.apex + .38, d.apex + .5, -.75, .07, "flrtb")


def _corner(m, far, d, q):
    """A front corner buttress and its pinnacle: plinth, stones of the set-off, gablets under the shaft,
    ribs, shaft rings, gablets and crockets on the spirelet."""
    F = d.F
    xy = lambda u, v: G.chapel_xy(F, u, v)
    out = [K.Wall(xy(q.lo[0], q.lo[2]), xy(q.lo[1], q.lo[2])), K.Wall(xy(q.lo[1], q.lo[2]), xy(q.lo[1], q.lo[3])), K.Wall(xy(q.lo[0], q.lo[3]), xy(q.lo[0], q.lo[2]))]
    up = [K.Wall(xy(q.hi[0], q.hi[2]), xy(q.hi[1], q.hi[2]), tops=True), K.Wall(xy(q.hi[1], q.hi[2]), xy(q.hi[1], q.hi[3]), tops=True),
          K.Wall(xy(q.hi[1], q.hi[3]), xy(q.hi[0], q.hi[3]), tops=True), K.Wall(xy(q.hi[0], q.hi[3]), xy(q.hi[0], q.hi[2]), tops=True)]
    ring = [xy(q.lo[0], q.lo[2]), xy(q.lo[1], q.lo[2]), xy(q.lo[1], q.lo[3]), xy(q.lo[0], q.lo[3])]
    base = [xy(q.lo[0], q.lo[3]), xy(q.lo[0], q.lo[2]), xy(q.lo[1], q.lo[2]), xy(q.lo[1], q.lo[3])]
    K.sweep(far, base, [(.1, -.2), (.1, .62), (0, .8)], T, ends=False)
    K.sweep(m, base, [(.1, .5), (.125, .53), (.125, .58), (.09, .66), (.03, .76), (.03, .8), (0, .83)], T, ends=False)
    y1, y2 = CORNER_SETOFF
    K.sweep(m, ring, [(0, -.16), (.03, -.13), (.05, -.06), (.05, .02), (-.02, .05)], T, y1, closed=True)
    K.sweep(m, ring, [(-.12, .27), (-.1, .25), (-.1, .29)], T, y1, closed=True)
    for w in up:
        g = w.L / 2
        rise = .62 if w.L > 1.2 else .55
        y = q.ytop - .12
        w.slab(far, T, [(.0, y), (w.L, y), (g, y + rise + .3)], -.12, .06)
        K.trim(m, w, [(w.L + .02, y), (g, y + rise + .33), (-.02, y)], [(-.09, .06), (-.09, .09), (-.05, .12), (.02, .12), (.05, .05)], T)
        K.ornament(m, w, g, y + .3, .32, "lozenge", S, d=.05, o=.06, effort=1)
        w.box(m, T, 0, w.L, y - .12, y, 0, .07, "flrb")
        # a sunk pointed panel on each side of the upper stage
        o = (g, w.L * .24, q.ytop - 1.5, w.L * .3)
        K.trim(m, w, _legs(o, y2 + .9, 6), [(-.05, 0), (-.03, .035), (.02, .035), (.045, 0)], T)
        w.bracket(m, T, [(0, y2 + .8), (.05, y2 + .84), (.05, y2 + .88), (0, y2 + .94)], g - w.L * .28, g + w.L * .28)
    r, h = PINNACLE
    p = K.at_point(q.c, F[1], tops=True)
    y = q.ytop
    for k in range(8):                                             # ribs on the arrises
        a = math.radians(22.5 + 45 * k)
        x, z = r * math.cos(a), r * math.sin(a)
        K.lathe(m, p, (x, y + .3, z), [(.05, 0), (.05, h * .5 - .32)], T, sides=5, turn=math.degrees(-a), back=True, caps=False)
    for yy, rr in ((y + .62, r + .06), (y + h * .27, r + .07), (y + h * .485, r + .1)):
        K.lathe(m, p, (0, yy, 0), [(r, 0), (rr, .03), (rr + .02, .08), (rr, .13), (r, .17)], T, sides=8, turn=22.5, back=True, caps=False)
    hs, ap = h * .5, r * math.cos(math.pi / 8)
    for k in range(8):                                             # a ring of gablets, crockets up every arris
        a = math.pi * k / 4
        g = _facing(p, ap * 1.18, a)
        hw = r * .43
        g.slab(m, T, [(-hw, y + hs - .55), (hw, y + hs - .55), (hw, y + hs - .1), (0, y + hs + .42), (-hw, y + hs - .1)], 0, .035)
        K.lathe(m, g, (0, y + hs + .4, .02), [(.02, 0), (.05, .04), (.02, .09), (0, .12)], T, sides=5, back=True)
        g.rect(m, "kit_soot", -hw * .5, hw * .5, y + hs - .5, y + hs - .12, .037)
        y0, y3, r0, r3 = y + h * .56, y + h, r * .86, .03
        for j in range(8):
            t = (j + .5 + .5 * (k % 2)) / 9.2
            _crocket(m, p, r0 + (r3 - r0) * t, y0 + (y3 - y0) * t, a + math.pi / 8, .15 * (1.1 - .6 * t))
    K.lathe(m, p, (0, y + h - .34, 0), [(.05, 0), (.13, .06), (.05, .14), (.16, .27), (.06, .4), (0, .5)], T, sides=8, back=True)


def _facing(p, r, a):
    """A Wall touching the circle of radius r round p's origin in the direction a, u = 0 at its middle."""
    n = (math.cos(a), math.sin(a))
    w = K.Wall(p.at(n[0] * r, n[1] * r), p.at(n[0] * r + n[1], n[1] * r - n[0]), tops=True)
    if (w.n[0] * (w.a[0] - p.a[0]) + w.n[1] * (w.a[1] - p.a[1])) < 0:
        w = K.Wall(p.at(n[0] * r, n[1] * r), p.at(n[0] * r - n[1], n[1] * r + n[0]), tops=True)
    return w


def _crocket(m, p, r, y, a, z, mat=T):
    """A leaf curling off the arris of a spirelet round p's origin."""
    c, s = math.cos(a), math.sin(a)
    P = lambda out, side, up: (c * (r + out) - s * side, y + up, s * (r + out) + c * side)
    tip, q = P(z, 0, z * .7), [P(-.02, z * .45, 0), P(-.01, 0, -z * .5), P(-.02, -z * .45, 0), P(-.03, 0, z * .95)]
    for i in range(4):
        p.face(m, mat, [q[(i + 1) % 4], tip, q[i]])


def _flank(m, far, d, w, mids, butts):
    """A long wall: windows with their tracery, the weathered stones of the buttresses, base, string and
    coping, and rainwater pipes."""
    half, sill, spring, rise = G.CHAPEL_WINDOW
    deep = G.CHAPEL_WINDOW_DEEP
    g = w.out(-deep)
    for c in mids:
        o, i = side_window(c)
        lights, (cu, cy, cr), mull = side_bars(c)
        K.tracery(far, g, [mull, (K.circle(cu, cy, cr, 10), True)] + [_over(q, 3) for q in lights], S, .16, o1=.18, effort=FAR)
        K.trim(far, w, _over(o, 4), [(.02, 0), (.1, .1), (.2, 0)], T, ends=False)
        K.trim(m, w, _legs(o, sill, 9), [(-.045, -.1), (-.05, -.04), (0, .012), (.03, .012), (.05, 0)], T, ends=False)
        K.trim(m, w, _over(_inset(o, -.05), 9), HOOD[1:-1] + [(.24, 0)], T)
        for sg in (-1, 1):
            K.lathe(m, w, (c + sg * (half + .17), spring - .06, 0), [(.13, 0), (.15, .08), (.1, .17), (0, .2)], T, axis="o", sides=8)
        _voussoirs(m, w, o, .24, .56, 13)
        K.trim(m, g, _legs(i, sill + .22, 9), ROLL(.045, -.02, .06, 5, 60, 250), T, ends=False)
        K.tracery(m, g, [mull], T, .15, .045, 0, .22, 2)
        K.tracery(m, g, [_over(q, 6) for q in lights], T, .13, .045, 0, .2, 1)
        K.tracery(m, g, [(K.circle(cu, cy, cr, 22), True)], T, .13, .045, 0, .22, 2)
        for q in lights:
            _cusped(m, g, _inset(q, .05), .02, 0, .1, S, 14)
        _foiled(m, g, cu, cy, cr - .04, 4, 0, .12, S, 8, math.pi / 4)
        for sg in (-1, 1):
            a, b = sorted((c + sg * .06, c + sg * (i[1] - .03)))
            for k in range(1, 6):
                y = sill + .22 + .42 * k
                g.box(m, "lma_metal", a, b, y - .011, y + .011, .004, .03, "ftb")
        w.bracket(m, T, [(0, sill - .26), (.05, sill - .24), (.09, sill - .16), (.09, sill - .08), (-.02, sill + .012)], c - half - .16, c + half + .16)
    for u in butts:
        _setoffs(m, w, u)
    gaps = [(u - .4, u + .4) for u in butts]
    for a, b in w.spans(gaps):
        K.sweep(m, [w.at(a), w.at(b)], [(.2, .5), (.225, .53), (.225, .57), (.18, .64), (.03, .74), (0, .78)], T, ends=False)
        far.face(T, [w.P(a, .6, .2), w.P(b, .6, .2), w.P(b, .74, 0), w.P(a, .74, 0)])
    line = [w.at(0), w.at(w.L)]
    K.moulding(m, line, [(.12, 0), (.15, .02), (.15, .05), (.13, .08), (.13, .16), (.12, .2)], 12.3, T, every=1.5, ends=False)
    top = G.CHAPEL_EAVE + G.CHAPEL_PARAPET_H
    K.moulding(m, [w.at(.6), w.at(w.L - .6)], [(0, -.14), (.03, -.12), (.07, -.05), (.1, 0), (.13, .02), (.13, .12), (.1, .18)], top, T, every=1.2)
    for k, u in enumerate(butts):
        if k in (0, 2, 4):
            s = -1 if w is d.flanks[0][0] else 1
            x = u + s * .62
            if .3 < x < w.L - .3:
                K.downspout(m, w, x, 12.1, .78, "lma_metal", (.13, .11), hopper=True, every=1.9, over=())


def _setoffs(m, w, u, half=.4):
    """The weathering stones of a two-stage buttress, laid in courses, and its plinth."""
    for (t, d0), d1, y1 in (((5.6, .9), .5, 5.6 + .4 * 2.2), ((10.6, .5), 0.0, 10.6 + .5 * 2.2)):
        n = 3
        for k in range(n):                                         # each course laps over the one under it
            f0, f1 = k / n, (k + 1) / n
            ya, yb = t + (y1 - t) * f0, t + (y1 - t) * f1
            da, db = d0 + (d1 - d0) * f0, d0 + (d1 - d0) * f1
            w.bracket(m, T, [(da - .02, ya - .05), (da + .05, ya - .05), (da + .05, ya + .0), (db + .012, yb + .01)], u - half - .035, u + half + .035, caps=False)
            for x, sg in ((u - half - .035, 1), (u + half + .035, -1)):
                w.face(m, T, [(x, ya - .05, max(db - .02, 0)), (x, ya - .05, da + .05), (x, ya, da + .05), (x, yb + .01, db + .012)][::sg])
        w.box(m, T, u - half - .02, u + half + .02, t - .16, t - .05, 0, d0 + .025, "flrb")
    path = [w.at(u - half, 0), w.at(u - half, .9), w.at(u + half, .9), w.at(u + half, 0)]
    K.sweep(m, path, [(.1, -.2), (.1, .52), (.125, .55), (.125, .59), (.07, .68), (0, .78)], T, ends=False)


def _river(mesh, d):
    """The gable towards the river: the round window's stone rings, the lancets, the door that stays shut."""
    m, far, w = mesh.close, mesh.detail, d.river
    c, cy = d.U1 - d.uc, G.CHAPEL_ROSE[0]
    arch = (c, 3.0, 10.6, 3.9)
    K.trim(far, w, _over(arch, 5), [(.02, 0), (.12, .12), (.26, 0)], T, ends=False)
    K.trim(m, w, _legs(arch, .75, 12), ROLL(.1, -.03, -.03, 8, -70, 160), T, ends=False)
    K.trim(m, w, _over(_inset(arch, -.12), 12), LABEL, T)
    _voussoirs(m, w, arch, .26, .7, 21)
    for sg in (-1, 1):
        K.lathe(m, w, (c + sg * 3.2, arch[2] - .06, 0), [(.14, 0), (.16, .08), (.1, .16), (0, .19)], T, axis="o", sides=8)
    back = w.out(-.5)
    g = back.out(-.3)
    n8, rr = ROSE_LIGHT
    eyes = [(c + n8 * math.cos(math.pi * (k + .5) / 4), cy + n8 * math.sin(math.pi * (k + .5) / 4)) for k in range(8)]
    K.tracery(far, g, [(K.circle(c, cy, ROSE_EYE, 12), True)] + [(K.circle(x, y, rr, 8), True) for x, y in eyes], S, .14, o1=.18, effort=FAR)
    K.trim(m, back, K.circle(c, cy, 1.62, 32), [(-.04, -.2), (-.05, -.05), (0, .03), (.06, .085), (.13, .09), (.18, .05), (.2, 0)], T, closed=True)
    K.trim(m, g, K.circle(c, cy, ROSE_OUTER, 32), ROLL(.05, -.02, .06, 5, 60, 250), T, closed=True)
    K.tracery(m, g, [(K.circle(c, cy, ROSE_EYE, 24), True)], T, .13, .045, 0, .22, 2)
    _foiled(m, g, c, cy, ROSE_EYE - .04, 8, 0, .13, S, 5)
    for k, (x, y) in enumerate(eyes):
        K.tracery(m, g, [(K.circle(x, y, rr, 16), True)], T, .11, .04, 0, .2, 1)
        _foiled(m, g, x, y, rr - .04, 4, 0, .12, S, 5, math.pi * (k + .5) / 4)
        a = math.pi * k / 4                                        # the little spandrels between them
        for r0, r1, ww in ((1.33, 1.5, .1), (.64, .72, .07)):
            p, q = (c + r0 * math.cos(a), cy + r0 * math.sin(a)), (c + r1 * math.cos(a), cy + r1 * math.sin(a))
            K.tracery(m, g, [[p, q]], T, ww, .03, 0, .16, 1)
    for k in (-1, 0, 1):
        o = (c + k * 1.5, .42, 6.3, .62)
        K.trim(far, back, _over(o, 3), [(.02, 0), (.07, .07), (.14, 0)], T, ends=False)
        K.trim(m, back, _legs(o, 4.7, 7), [(-.03, -.08), (0, .02), (.05, .06), (.1, .05), (.14, 0)], T, ends=False)
        _cusped(m, back.out(-.25), _inset(o, .03), .02, 0, .1, S, 12)
        back.bracket(m, T, [(0, 4.48), (.08, 4.52), (.08, 4.6), (-.1, 4.72)], o[0] - .56, o[0] + .56)
        for y in (5.15, 5.55, 5.95):
            back.box(m, "lma_metal", o[0] - .4, o[0] + .4, y - .01, y + .01, -.24, -.21, "ftb")
    K.moulding(m, [back.at(c - 3.0), back.at(c + 3.0)], K.string_profile(.2, .1), 3.75, T, every=1.5, ends=False)
    door = (c, .95, 2.3, .75)
    K.trim(m, back, _legs(door, 0.0, 9), [(-.045, -.28), (-.05, -.14), (-.02, -.05), (0, .02), (.05, .06), (.13, .06), (.17, .02), (.17, 0)], T, ends=False)
    K.trim(m, back, _over(_inset(door, -.17) if door[3] >= door[1] else (c, 1.12, 2.3, .92), 9), LABEL, T)
    leaf = back.out(-.3)
    K.arched_door(m, leaf, c, 0.0, 1.8, 3.0, "pointed", .7 / 1.8, 2, "chapel_oak_wood", "lma_metal", .15, True, 2, None, None)
    leaf.box(m, "trim_stone", c - .95, c + .95, 0, .03, 0, .34, "ft")
    for q in w.spans([(c - 3.0, c + 3.0), (0, .95), (w.L - .95, w.L)]):
        K.sweep(m, [w.at(q[0]), w.at(q[1])], [(.2, -.2), (.2, .5), (.225, .53), (.225, .57), (.18, .64), (.03, .74), (0, .78)], T, ends=(q[0] > c, q[1] < c))
    for u in (.5, w.L - .5):
        _setoffs(m, w, u)
    K.flood(m, w, c - 3.6, 3.2, mat="lma_metal")
    K.flood(m, w, c + 3.6, 3.2, mat="lma_metal")


def _plaza(m, ctx, d):
    """The planters' and the notice board's small parts, the bushes' leaves, the flagpole's fittings."""
