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
    "chapel_leaf_lt": (112, 146, 76),
    "arcade_tile": (28, 104, 108),          # the arcades' ceilings: glazed blue-green tile
    "arcade_tile_lt": (40, 122, 124),
    "arcade_flag": (156, 148, 132),         # their flagstones
    "arcade_flag_dk": (138, 130, 115),
    "theology_pierced": (112, 106, 94),     # the belfry's pierced stone from afar: stone and shade
    "theology_steel_frame": (52, 86, 88),   # blue-green steel casements
    "chapel_joint": (148, 139, 120),        # joints between the stones of an arch, as dark as those the game draws on the walls
}
CHAPEL, WEST, EAST, THEOLOGY = "way/1007090937", "way/1007090934", "way/1007090938", "way/1007090933"
BUILDINGS = {CHAPEL, WEST, EAST, THEOLOGY}

S, T = "chapel_stone", "chapel_trim"
FAR = 0                                     # effort of what stands on the detail tier


def finish(mesh, b, ctx, vols, top):
    if b.ref == CHAPEL:
        _chapel(mesh, b, ctx)
    elif b.ref in (WEST, EAST):
        _arcade(mesh, b, ctx)
    elif b.ref == THEOLOGY:
        _theology(mesh, b, ctx)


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


def _hash01(a, b):
    """hash01(a, b) of src/citylights-place.js."""
    imul = lambda x, y: (x & 0xffffffff) * (y & 0xffffffff) & 0xffffffff
    h = imul(a ^ 0x9e3779b9, 374761393) ^ imul(b + 0x632be5ab, 668265263) ^ imul(1, 2246822519)
    h = imul(h ^ (h >> 13), 1274126177)
    h = imul(h ^ (h >> 15), 2654435761)
    return (h ^ (h >> 16)) / 4294967296


def _chance(w, r, o):
    """What the game draws for the lit pane r of the Wall w (src/citylights-windows.js): the number that
    decides whether it is on, and the one for its brightness. None where a millimetre could change them."""
    (x, _, z), y = w.P((r.u0 + r.u1) / 2, 0, o), (r.y0 + r.y1) / 2
    q = [(2 * x, 73856093), (2 * z, 19349663), (2 * y, 83492791), (4 * (r.u1 - r.u0), 2246822519)]
    if any(abs((v + .5) % 1 - .5) > .47 for v, _ in q):
        return None
    s = 0
    for v, k in q:
        s ^= (math.floor(v + .5) * k) & 0xffffffff
    return _hash01(s, 91), _hash01(s, 93)


def _lit_whole(ctx, w, r, o, on, off):
    """Light all of the pane r. The game leaves a share of all windows dark by a hash of where they stand;
    a church window cannot be half lit, so the pane is cut into two to four quads that all burn, as evenly
    as can be. No piece is small both ways: the game takes that for a lamp and draws it white, without the
    leading."""
    def fit(q):
        a, b = sorted((q.u1 - q.u0, q.y1 - q.y0))
        c = _chance(w, q, o) if a >= .22 and b >= .6 else None
        return None if c is None or c[0] >= .68 else abs(c[1] - .55)

    def best(q, deep, n):
        s = fit(q)
        out = None if s is None else (s, [q])
        for k in range(1, n) if deep and (s is None or s > .25) else ():
            t = .2 + .6 * k / n
            u, y = q.u0 + (q.u1 - q.u0) * t, q.y0 + (q.y1 - q.y0) * t
            for a, b in ((K.Rect(q.u0, q.u1, q.y0, y), K.Rect(q.u0, q.u1, y, q.y1)), (K.Rect(q.u0, u, q.y0, q.y1), K.Rect(u, q.u1, q.y0, q.y1))):
                a = best(a, deep - 1, n)
                b = a and best(b, deep - 1, n)
                if b and (out is None or max(a[0], b[0]) < out[0] - .02):
                    out = max(a[0], b[0]), a[1] + b[1]
        return out
    found = best(r, 1, 28)
    if found is None or found[0] > .3:
        found = min((f for f in (found, best(r, 2, 11)) if f), key=lambda f: f[0], default=None)
    if found is None:
        found = best(r, 2, 40) or best(r, 3, 12)
    if found is None:
        raise SystemExit(f"chapel_theology: no way to light the pane {r.u0:.2f} {r.y0:.2f}")
    for q in found[1]:
        K.glow(ctx, w, q, o, "lit_neutral", on, off)


def _sheet(m, ctx, w, u0, u1, y0, y1, o, hi=True, lit=True, off=22.5):
    """A sheet of leaded glass cut from the clear part of the chapel's painted light, with the light of a
    service behind it in the evening. hi: the upper of the two clear parts."""
    a, b = (25.6, 38.8) if hi else (42.0, 57.0)
    vb, vt = G.band_v(G.B_CHAPEL_1)
    v = lambda r: vb + (vt - vb) * (1 - r / 64)
    m.face("facade_0", [w.P(u0, y0, o), w.P(u1, y0, o), w.P(u1, y1, o), w.P(u0, y1, o)],
           [(44.6 / 128, v(b)), (62.4 / 128, v(b)), (62.4 / 128, v(a)), (44.6 / 128, v(a))])
    if lit:
        _lit_whole(ctx, w, K.Rect(u0, u1, y0, y1), o + .006, 16.6, off)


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


def _voussoirs(m, w, o, t0, t1, n, at=.004, mat="chapel_joint", stone=S, foot=0):
    """The ring of stones round an arch, from t0 to t1 outside its line, laid flush in the wall: plain
    faces over the wall's own courses, a joint between them and one along their backs. foot: how many
    stones are left out at each end, where two rings would meet."""
    p = _over(o, 9)
    mit = K._mitres(p, False)
    at_ = lambda i, t: (p[i][0] + mit[i][0] * t, p[i][1] + mit[i][1] * t)
    for i in range(len(p) - 1):
        q = [at_(i, t0), at_(i, t1), at_(i + 1, t1), at_(i + 1, t0)]
        if foot and not foot <= i < len(p) - 1 - foot:
            continue
        w.face(m, K.laid(stone), [v + (at,) for v in q])
        q = [at_(i, t1 - .004), at_(i, t1 + .004), at_(i + 1, t1 + .004), at_(i + 1, t1 - .004)]
        w.face(m, mat, [v + (at + .002,) for v in q])
    L = [0.0]
    for a, b in zip(p, p[1:]):
        L.append(L[-1] + math.dist(a, b))
    for k in range(foot, n + 1 - foot):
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
    _river(mesh, ctx, d)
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


def step_rail(mesh, ctx, d):
    """The iron rail up the middle of the steps (LOOK, photograph of 2026; its height is ours): two pipes on
    four posts, from the first step to the landing. On the main mesh, for it stands free and stops a walker."""
    w, c = d.front, d.uc - d.FU0
    at = [(1.62, .13), (.9, .26), (.12, .39), (-.86, LANDING)]     # (out, the tread it stands on)
    a, b = (1.62, .13), (-.86, LANDING)
    line = lambda o, h: a[1] + (b[1] - a[1]) * (a[0] - o) / (a[0] - b[0]) + h
    sec, thin = K.round_section(.024, 6), K.flat_section(.03, .03)
    K.tube(mesh, w, [(c, line(1.62, .5), 1.68), (c, line(1.74, .8), 1.84), (c, line(1.62, .9), 1.72), (c, line(1.5, .9), 1.5), (c, line(-.86, .9), -.86), (c, line(-.86, .9), -.98)], sec, "chapel_frame")
    K.tube(mesh, w, [(c, line(1.62, .5), 1.62), (c, line(-.86, .5), -.86)], thin, "chapel_frame", caps=False)
    for o, y in at:
        K.tube(mesh, w, [(c, y, o), (c, line(o, .9), o)], thin, "chapel_frame", caps=False)
        K.lathe(mesh.close, w, (c, y, o), [(.055, 0), (.055, .012), (.03, .03), (.024, .05)], "chapel_frame", sides=8, back=True, caps=False)
    q = [w.at(c + u, o) for u, o in ((-.02, -.9), (.02, -.9), (.02, 1.7), (-.02, 1.7))]
    ctx.record(G.oriented(q, True), 0.0, 1.3)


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
    """On the pier between the doorways: a corbelled pedestal, a robed stone figure on it and a flat-topped
    canopy under the small lights (LOOK, photographs of 1957 and 2026; whose likeness it is stays unsaid)."""
    p = 3.72
    K.lathe(m, w, (c, p, 0), [(.02, 0), (.09, .04), (.07, .09), (.15, .3), (.23, .36), (.24, .44), (.18, .5), (.17, .62), (.27, .7), (.29, .78), (.24, .83), (.24, .9)],
            T, sides=8, turn=22.5)
    for k in range(5):                                             # leaves round the corbel
        a = math.radians(30 + 30 * k)
        x, z = math.cos(a), math.sin(a)
        w.face(m, S, [(c + x * .1 - z * .05, p + .1, z * .1 + x * .05), (c + x * .1 + z * .05, p + .1, z * .1 - x * .05),
                      (c + x * .2 + z * .055, p + .32, z * .2 - x * .055), (c + x * .24, p + .37, z * .24), (c + x * .2 - z * .055, p + .32, z * .2 + x * .055)][::-1])
    _robed(m, w, c, p + .9)
    y = 6.24                                                       # the canopy, its lid below the sill of the lights
    K.lathe(m, w, (c, y, 0), [(.15, 0), (.23, .07), (.23, .34), (.27, .4), (.27, .46), (.31, .53), (.31, .62), (.29, .64), (0, .64)], T, sides=8, turn=22.5, caps=False)
    w.plan(m, S, [(c - .15, 0), (c - .06, .14), (c + .06, .14), (c + .15, 0)], y, y + .001, bottom=True)
    for dx in (0, -1, 1):                                          # a gablet on each free side
        g = w.out(.214) if not dx else K.Wall(w.at(c - .235, .07), w.at(c - .085, .22)) if dx < 0 else K.Wall(w.at(c + .085, .22), w.at(c + .235, .07))
        u, h = (g.L / 2 if dx else c), .078
        g.slab(m, T, [(u - h, y + .05), (u - h * .6, y + .03), (u - h * .5, y + .13), (u, y + .2), (u + h * .5, y + .13), (u + h * .6, y + .03), (u + h, y + .05),
                      (u + h, y + .2), (u, y + .37), (u - h, y + .2)], 0, .03)


def _robed(m, w, c, y):
    """A robed figure of stone, 1.55 m, holding a closed book: a pleated gown, sleeves, a plain head."""
    n, rows = 16, ((0, .21, .15, .09, .1), (.05, .2, .145, .1, .1), (.55, .165, .12, .08, .1), (.95, .17, .125, .05, .1),
                   (1.14, .195, .115, .02, .09), (1.23, .15, .09, 0, .08), (1.3, .055, .055, 0, .08))

    def P(row, k):
        h, rx, rz, pleat, o = row
        a, r = math.radians(-24 + 228 * k / n), 1 + (pleat if k % 2 else -pleat)
        return c + rx * r * math.cos(a), y + h, o + rz * r * math.sin(a)
    for lo, hi in zip(rows, rows[1:]):
        for k in range(n):
            q = [P(lo, k + 1), P(lo, k), P(hi, k), P(hi, k + 1)]
            w.face(m, T, (q[0], q[1], q[2]))
            w.face(m, T, (q[0], q[2], q[3]))
    K.lathe(m, w, (c, y + 1.27, .1), [(.052, 0), (.055, .05), (.082, .1), (.09, .17), (.074, .25), (.035, .285), (0, .29)], T, sides=8, turn=22.5, back=True, caps=False)
    w.bracket(m, T, [(.17, y + 1.4), (.205, y + 1.41), (.185, y + 1.45), (.17, y + 1.46)], c - .014, c + .014)
    for sg in (-1, 1):                                             # sleeves, falling wide from the wrist
        K.tube(m, w, [(c + sg * .165, y + 1.14, .09), (c + sg * .215, y + .88, .15), (c + sg * .07, y + .93, .27)], K.round_section(.055, 6), T)
        q = [(c + sg * .2, y + .9, .19), (c + sg * .08, y + .92, .29), (c + sg * .13, y + .66, .24)]
        w.face(m, T, q if sg < 0 else q[::-1])
        w.face(m, T, q[::-1] if sg < 0 else q)
    w.box(m, T, c - .07, c + .07, y + .87, y + 1.06, .26, .3, "flrtb")


def _tuft(m, w, u, y, a):
    """A tuft of carved leaves on the outer roll of an arch at (u, y), growing along the angle a: three
    folded blades that rise off the stone and turn over at the tip."""
    for t, L, k in ((-.75, .15, .8), (.75, .15, .8), (0, .2, 1)):
        ca, sa = math.cos(a + t), math.sin(a + t)
        Q = lambda f, x, o: (u + ca * f * L - sa * x * L, y + sa * f * L + ca * x * L, o * k)
        root, l, r, mid, tip = Q(0, 0, .03), Q(.55, .3, .045), Q(.55, -.3, .045), Q(.6, 0, .105), Q(1.05, 0, .06)
        for f in ((root, r, mid), (r, tip, mid), (tip, l, mid), (l, root, mid)):
            w.face(m, T, f)


def _doorway(m, ctx, w, o, k):
    """One of the two plaza doorways: a hollow moulding with tufts of leaves on it, a blank shield on the
    tympanum, and a pair of panelled oak leaves with carved, gilded strips."""
    back = w.out(-RECESS)
    c, half = o[0], o[1]
    K.trim(m, back, _legs(o, LANDING, 10), [(-.055, -.34), (-.055, -.27), (-.03, -.2), (-.01, -.16), (-.045, -.12), (-.05, -.05), (-.03, .01), (.02, .035), (.07, .04), (.1, .0)],
           T, ends=False)
    _voussoirs(m, back, o, .09, .25, 11, foot=2)
    for f in (.12, .27, .42, .58, .73, .88):                       # tufts of leaves along the arch (LOOK, 1957)
        p = _over(o, 24)
        i = round(f * (len(p) - 1))
        (x0, y0), (x, y), (x1, y1) = p[i - 1:i + 2]
        a = math.atan2(y1 - y0, x1 - x0) + math.pi / 2             # square to the arch, away from the opening
        _tuft(m, back, x, y, a if math.sin(a) > 0 else a + math.pi)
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
            t.rect(m, "chapel_joint", s - .005, s + .005, .02, .27, .153)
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
        K.trim(m, w, _legs(o, sill, 10), [(-.045, -.1), (-.05, -.04), (0, .012), (.03, .012), (.05, 0)], T, ends=False)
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


def _river(mesh, ctx, d):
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
        K.trim(m, back, _legs(o, 4.7, 6), [(-.03, -.08), (-.02, .02), (.05, .06), (.1, .05), (.14, 0)], T, ends=False)
        _cusped(m, back.out(-.25), _inset(o, .03), .02, 0, .1, S, 12)
        back.bracket(m, T, [(0, 4.48), (.08, 4.52), (.08, 4.6), (-.1, 4.72)], o[0] - .56, o[0] + .56)
        for y in (5.15, 5.55, 5.95):
            back.box(m, "lma_metal", o[0] - .4, o[0] + .4, y - .01, y + .01, -.24, -.21, "ftb")
    K.moulding(m, [back.at(c - 3.0), back.at(c + 3.0)], K.string_profile(.2, .1), 3.75, T, every=1.5, ends=False)
    door = (c, .95, 2.3, .75)
    K.trim(m, back, _legs(door, 0.0, 10), [(-.045, -.28), (-.05, -.14), (-.035, .0), (0, .03), (.05, .06), (.13, .06), (.17, .02), (.17, 0)], T, ends=False)
    K.trim(m, back, _over(_inset(door, -.17) if door[3] >= door[1] else (c, 1.12, 2.3, .92), 9), LABEL, T)
    leaf = back.out(-.3)
    K.arched_door(m, leaf, c, 0.0, 1.8, 3.0, "pointed", .7 / 1.8, 2, "chapel_oak_wood", "lma_metal", .15, True, 2, None, None)
    leaf.box(m, "trim_stone", c - .95, c + .95, 0, .03, 0, .34, "ft")
    for q in w.spans([(c - 3.0, c + 3.0), (0, .95), (w.L - .95, w.L)]):
        K.sweep(m, [w.at(q[0]), w.at(q[1])], [(.2, -.2), (.2, .5), (.225, .53), (.225, .57), (.18, .64), (.03, .74), (0, .78)], T, ends=(q[0] > c, q[1] < c))
    for u in (.5, w.L - .5):
        _setoffs(m, w, u)
    for u in (c - 3.6, c + 3.6):
        K.flood(m, w, u, 3.2, mat="lma_metal")
        K.glow(ctx, w, K.Rect(u - .09, u + .09, 3.08, 3.22), .37)


def _plaza(m, ctx, d):
    """The planters' and the notice board's small parts, the bushes' leaves, the flagpole's fittings."""
    F, uc, VF = d.F, d.uc, d.VF
    R = K.rng("plaza", "leaves")
    for sg in (-1, 1):
        u0, u1 = (uc + 9.0, uc + 14.0) if sg > 0 else (uc - 14.0, uc - 9.0)
        v0, v1 = VF - 4.2, VF - 2.4
        ring = [G.chapel_xy(F, *q) for q in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]
        K.sweep(m, ring, [(.05, .43), (.075, .45), (.075, .5), (.05, .525), (-.02, .525)], T, closed=True, tops=True)
        K.sweep(m, ring, [(.0, .0), (.05, .0), (.05, .07), (.0, .1)], T, closed=True, tops=True)
        for i in range(4):
            w = K.Wall(ring[i], ring[(i + 1) % 4])
            n = max(2, round(w.L / .95))
            for k in range(1, n):
                w.rect(m, "chapel_joint", w.L * k / n - .004, w.L * k / n + .004, .1, .44, .003)
        for c, r in d.bushes[sg]:
            _leaves(m, R, c, r, .4, .95)
    for w, r in d.board:
        q = r.grow(.02)
        K.frame(m, w, "chapel_frame", r.grow(.06), r.grow(-.02), .035, returns="io")
        for k, (a, b_, c, e) in enumerate(((.06, .44, .52, .93), (.54, .93, .6, .9), (.07, .4, .08, .44), (.5, .92, .1, .5))):       # blank sheets
            t = K.Rect(q.u0 + q.w * a, q.u0 + q.w * b_, q.y0 + q.h * c, q.y0 + q.h * e)
            w.rect(m, ("kit_plate", "kit_cream")[k % 2], t.u0, t.u1, t.y0, t.y1, .012)
            K.glow(ctx, w, t, .016, "lit_soft")                    # at night the lamp of the case shines on them
            for x, y in ((t.u0 + .02, t.y1 - .02), (t.u1 - .02, t.y1 - .02)):
                w.box(m, "kit_brass", x - .006, x + .006, y - .006, y + .006, .012, .02)
        w.box(m, "chapel_frame", r.u0 - .1, r.u1 + .1, r.y1 + .07, r.y1 + .11, -.16, .1, "flrt")
    c, pole = d.pole, K.at_point(d.pole, F[1], tops=True)
    K.lathe(m, pole, (0, .5, 0), [(.17, 0), (.17, .05), (.12, .1), (.12, .22), (.1, .26)], "chapel_pole", sides=10, back=True)
    for y in (4.6, 9.4):
        K.lathe(m, pole, (0, y, 0), [(.092, 0), (.104, .01), (.104, .07), (.092, .08)], "chapel_pole", sides=8, back=True, caps=False)
    pole.box(m, "lma_metal", .09, .13, 1.32, 1.5, -.015, .015, "flrtbk")
    pole.box(m, "lma_metal", .1, .16, 1.38, 1.41, -.05, .05, "flrtbk")
    K.tube(m, pole, [(.125, 1.42, 0), (.115, 7.0, .01), (.12, 14.1, 0)], K.round_section(.007, 4), "kit_plate")
    K.lathe(m, pole, (0, 14.2, 0), [(.1, 0), (.13, .04), (.13, .16), (.1, .2)], "chapel_pole", sides=8, back=True, caps=False)
    for a in range(6):
        g = _facing(pole, .6 * math.cos(math.pi / 8) * .97, math.pi * a / 3)
        g.box(m, "lma_metal", -.02, .02, .5, .53, -.14, -.1, "flrtk")


def bush(mesh, c, r, y0, h, turn):
    """A clipped shrub: a dome of eight sides, for the main mesh."""
    p = K.at_point(c, tops=True)
    K.lathe(mesh, p, (0, y0, 0), [(r * .72, 0), (r, h * .38), (r * .8, h * .74), (r * .3, h)], "chapel_shrub", sides=8, turn=turn, back=True)


def _leaves(m, R, c, r, y0, h):
    """Leaves lying shingled over a bush, pairs of small folded blades in four greens."""
    p = K.at_point(c, tops=True)
    prof = [(.0, .72), (.38, 1.0), (.74, .8), (.99, .3), (1.0, .02)]     # as bush() draws it
    for k in range(270):
        t, a = 1 - .85 * R.random() ** 1.25, k * 2.39996
        i = next(i for i in range(4) if t <= prof[i + 1][0])
        (t0, r0), (t1, r1) = prof[i], prof[i + 1]
        rr = r * (r0 + (r1 - r0) * (t - t0) / (t1 - t0)) + .012
        run, rise = r * (r1 - r0), h * (t1 - t0)                 # the surface there, going up
        L = math.hypot(run, rise)
        d, e = (math.cos(a), math.sin(a)), (-math.sin(a), math.cos(a))
        q, z = (R.random() - .5) * 2.4, .055 + .045 * R.random()
        lift = .3 + .5 * R.random()                               # how far the tip stands off
        up = lambda s, x, o: (d[0] * (rr + s * run / L + o * rise / L) + e[0] * x, y0 + h * t + s * rise / L - o * run / L, d[1] * (rr + s * run / L + o * rise / L) + e[1] * x)
        cs, sn = math.cos(q), math.sin(q)
        at = lambda s, x, o: up(s * cs - x * sn, s * sn + x * cs, o)
        A, B, C, D = at(0, 0, .0), at(z * .9, -z * .55, .35 * lift * z), at(z * 1.9, 0, lift * z), at(z * .9, z * .55, .35 * lift * z)
        mat = ("chapel_shrub", "chapel_leaf_lt", "chapel_leaf_dark", "kit_vine")[int(R.random() * 4)]
        for q4 in ([A, B, C], [A, C, D]):
            n = [(q4[1][j] - q4[0][j], q4[2][j] - q4[0][j]) for j in (0, 1, 2)]
            nx = n[1][0] * n[2][1] - n[2][0] * n[1][1]
            nz = n[0][0] * n[1][1] - n[1][0] * n[0][1]
            p.face(m, mat, q4 if nx * d[0] + nz * d[1] > 0 else q4[::-1])


# ---- the arcades ---------------------------------------------------------------------------------
# Flat ceilings of glazed blue-green tile, plain piers, arches moulded on the outside only: a photograph of
# the School of Theology's own page. The slot window, the buttresses with their sloped caps and the small
# gabled blocks over the piers: two photographs of the 1950s.

PIER = ((1.5, .24), (2.62, .16)), .62         # the buttress on a pier: its two stages (top, depth), its width
ARCH_MOULD = [(-.004, -.4), (-.05, -.36), (-.05, -.31), (-.02, -.27), (-.02, -.24), (-.075, -.2), (-.085, -.15), (-.055, -.1), (-.03, -.085), (-.03, -.05), (-.05, -.03), (-.04, .004), (.0, .014)]


def _inner(f, T):
    """The inner side of an arcade's long wall, seen from the walk; u runs the other way."""
    w = f.w
    return K.Wall(w.at(w.L, -T), w.at(0, -T))


def arcade_bench(mesh, d):
    """A stone bench in the walk, on the blank wall next to the chapel."""
    f = next(f for f in d.faces if f.plaza)
    w = _inner(f, d.T)
    u = 1.55 if not f.chapel_first else w.L - 1.55
    d.bench = (w, u)
    t = K.Wall(w.a, w.b, tops=True)
    t.box(mesh, T, u - .9, u + .9, .36, .46, 0, .45, "flrtb")
    for x in (-.62, .62):
        t.box(mesh, S, u + x - .12, u + x + .12, 0, .36, .04, .38, "flr")


def _arcade(mesh, b, ctx):
    d, m, far = ctx.arcade, mesh.close, mesh.detail
    for f in d.faces:
        _arcade_face(mesh, ctx, m, far, d, f, b)
    for w in d.sides:                                              # the short outer walls, as far as they stand free
        free = [u for u in (w.L * k / 40 for k in range(41)) if not ctx.footprint_at(w.at(u, .15), {b.ref})]
        w = K.Wall(w.at(free[0]), w.at(free[-1]))
        far.face(T, [w.P(0, -.2, .06), w.P(w.L, -.2, .06), w.P(w.L, .42, .06), w.P(0, .42, .06)])
        far.face(T, [w.P(0, .42, .06), w.P(w.L, .42, .06), w.P(w.L, .5, 0), w.P(0, .5, 0)])
        K.sweep(m, [w.at(0), w.at(w.L)], [(.06, .33), (.08, .36), (.08, .41), (.03, .5), (.0, .53)], T, tops=True)
        n = max(1, round(w.L / 3.7))
        inner = lambda e, s: any(min(math.dist(w.at(e), f.w.a), math.dist(w.at(e), f.w.b)) < .5 and (f.w.n[0] * w.eu[0] + f.w.n[1] * w.eu[1]) * s > .5 for f in d.faces)
        for k in range(n + 1):                                     # none in the corner with a long wall that stands back
            if not (k == 0 and inner(0, 1) or k == n and inner(w.L, -1)):
                _pier(m, far, w, .42 + (w.L - .84) * k / n, d.top)
        _crown(m, far, d, w, lip=0)
    _ceiling(m, ctx, d, b)


def _arcade_face(mesh, ctx, m, far, d, f, b):
    w, inn, T_ = f.w, _inner(f, d.T), d.T
    piers = sorted(f.solid)
    for o in f.ops:
        K.trim(far, w, _legs(o, .42, 4), [(-.004, -.4), (-.045, -.2), (0, .012)], T, ends=False)
        K.trim(m, w, _legs(o, .5, 11), ARCH_MOULD, T, ends=False)
        _voussoirs(m, w, o, .012, .34, 13)
        q = (w.L - o[0], *o[1:])
        _voussoirs(m, inn, q, .0, .32, 13)
        for sg in (-1, 1):                                         # the mouldings' foot
            a, e = sorted((o[0] + sg * o[1], o[0] + sg * (o[1] - .1)))
            w.box(m, T, a, e, 0, .5, -.42, .02, "flrt")
    for lo, hi in piers:
        if lo > .05 or hi < w.L - .05:
            for g, a, e in ((w, lo, hi), (inn, w.L - hi, w.L - lo)):
                a, e = max(a, 0.0), min(e, w.L)
                far.face(T, [g.P(a, -.2, .06), g.P(e, -.2, .06), g.P(e, .42, .06), g.P(a, .42, .06)])
                far.face(T, [g.P(a, .42, .06), g.P(e, .42, .06), g.P(e, .5, 0), g.P(a, .5, 0)])
                K.sweep(m, [g.at(a), g.at(e)], [(.06, .33), (.08, .36), (.08, .41), (.03, .5), (.0, .53)], T, tops=True)
    # a buttress on every pier between two arches and at the outer ends of the row
    spots = [(p[1] + q[0]) / 2 for p, q in zip(sorted((o[0] - o[1], o[0] + o[1]) for o in f.ops), sorted((o[0] - o[1], o[0] + o[1]) for o in f.ops)[1:])]
    ends = [min(o[0] - o[1] for o in f.ops) - .5, max(o[0] + o[1] for o in f.ops) + .5]
    for u in [x for x in spots + ends if .34 < x < w.L - .34]:
        _pier(m, far, w, u, d.top)
    _crown(m, far, d, w, inn)
    if f.plaza:
        _slot_window(mesh, ctx, m, w, 1.75 if f.chapel_first else w.L - 1.75)
    else:
        u = 1.2 if f.chapel_first else w.L - 1.2
        K.downspout(m, w, u, 3.46, .5, "lma_metal", (.09, .08), hopper=True, every=1.3)


def _pier(m, far, w, u, top):
    """A buttress in two stages with sloped caps, and the gabled block over it."""
    stages, width = PIER
    K.buttress(far, w, u, stages, width, -.2, S, pitch=1.6, effort=0)
    h = width / 2
    for (t, d0), d1 in zip(stages, (stages[1][1], 0.0)):
        y1 = t + (d0 - d1) * 1.6
        w.bracket(m, T, [(d0 - .02, t - .07), (d0 + .035, t - .06), (d0 + .035, t - .01), (d1 + .01, y1 + .012)], u - h - .03, u + h + .03, caps=False)
        for x, s in ((u - h - .03, 1), (u + h + .03, -1)):
            w.face(m, T, [(x, t - .07, max(0, d1 - .02)), (x, t - .06, d0 + .035), (x, t - .01, d0 + .035), (x, y1 + .012, d1 + .01)][::s])
    K.sweep(m, [w.at(u - h, 0), w.at(u - h, .235), w.at(u + h, .235), w.at(u + h, 0)], [(.05, -.2), (.05, .4), (.0, .5)], T, ends=False, tops=True)
    _block_over(m, far, w, u, top)


def _crown(m, far, d, w, inn=None, lip=.08):
    """The string over the arches and the joints of the coping (inn: the same wall from the
    other side; lip: how far the coping stands over it, nothing on the short walls)."""
    line, n = [w.at(0), w.at(w.L)], max(2, round(w.L / 1.35))
    K.sweep(far, line, [(0, 3.52), (.08, 3.58), (.08, 3.64), (0, 3.68)], T, ends=False)
    K.moulding(m, line, [(.0, 0), (.03, .01), (.05, .045), (.095, .07), (.1, .12), (.06, .15), (0, .2)], 3.5, T, every=1.35, ends=False)
    for k in range(1, n):
        for g in (w, inn) if inn else (w,):
            u = g.L * k / n
            g.rect(m, "chapel_joint", u - .004, u + .004, d.top - .148, d.top - .004, lip + .004)


def _block_over(m, far, w, u, top):
    """The little gabled block that stands on the parapet over a pier, a sunk quatrefoil on its face."""
    y0, y1, y2, h = 3.66, top + .1, top + .42, .3
    pts = [(u - h, y0), (u + h, y0), (u + h, y1), (u, y2), (u - h, y1)]
    t = K.Wall(w.a, w.b, tops=True)
    t.slab(far, T, pts, -.42, .1)
    back = K.Wall(w.at(w.L, -.42), w.at(0, -.42), tops=True)
    back.shape(far, T, [(w.L - x, y) for x, y in reversed(pts)], 0)
    f = w.out(.1)
    K.trim(m, f, [(u + h + .02, y1 - .03), (u, y2), (u - h - .02, y1 - .03)], [(-.03, 0), (-.03, .03), (.02, .04), (.045, .0)], T)
    cy = (y0 + y1) / 2 + .03
    _foiled(m, f, u, cy, .2, 4, 0, .035, S, 6, math.pi / 4, .96)
    K.lathe(m, f, (u, cy, 0), [(.05, 0), (.045, .025), (0, .04)], T, axis="o", sides=8)
    K.trim(m, f, K.circle(u, cy, .2, 16), [(0, .035), (.02, .045), (.045, 0)], T, closed=True)


def _slot_window(mesh, ctx, m, w, u):
    """The narrow window in the solid stretch next to the chapel: a cusped, ogee-headed light in a
    square frame."""
    r = K.Rect(u - .3, u + .3, .95, 2.75)
    if K.cut(mesh, ctx, w, [r]) < 1:
        return
    back, q = K.recess(mesh, w, r, .32, S, "glass_dark")
    K.trim(m, w, K.around(r), [(-.035, -.2), (-.04, -.04), (0, .012), (.09, .012), (.11, 0)], T, ends=False)
    w.bracket(m, T, [(0, r.y0 - .15), (.05, r.y0 - .13), (.05, r.y0 - .04), (-.2, r.y0 + .05)], r.u0 - .12, r.u1 + .12)
    g = w.out(-.2)
    o = (u, .3, 2.3, .34)
    g.shape(m, S, [(r.u0, 2.3), (r.u0, 2.75), (u, 2.75), (u, 2.64)] + _over(o, 5)[6:], .05)
    g.shape(m, S, [(r.u1, 2.75), (r.u1, 2.3)] + _over(o, 5)[1:6] + [(u, 2.75)], .05)
    _cusped(m, g, o, .02, -.03, .07, T, 14, .4)
    for y in (1.35, 1.75, 2.15):
        back.box(m, "lma_metal", r.u0, r.u1, y - .01, y + .01, 0, .03, "ftb")
    for x in (u - .1, u + .1):
        back.box(m, "lma_metal", x - .006, x + .006, r.y0, 2.6, 0, .014, "flr")


def _ceiling(m, ctx, d, b):
    """The glazed tiles of the ceiling in running bond, flagstones with a border, a lantern in every bay
    and the notice case."""
    f = next(f for f in d.faces if f.plaza)
    g = next(x for x in d.faces if not x.plaza)
    w = f.w
    away = lambda p: -((p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1])
    along = lambda p: (p[0] - w.a[0]) * w.eu[0] + (p[1] - w.a[1]) * w.eu[1]
    deep = min(away(g.w.at(0, -d.T)), away(g.w.at(g.w.L, -d.T)))   # to the inner side of the other wall
    us = [along(p) for p in d.ring]
    # the walk, and the wider end of it away from the chapel
    left = min(us) < -1
    end = (min(us) + .2, .0) if left else (w.L, max(us) - .2)
    out = min(away(p) for p in d.ring) + .2
    R = K.rng(b, "tiles")
    walk, wide = (end[0], w.L) if left else (0, end[1]), (end[0], -.28) if left else (w.L + .28, end[1])
    for (u0, u1), o0, o1 in ((walk, d.T, deep), (wide, out, d.T)):  # the wider end stops short of its side wall
        _tiles(m, R, w, u0, u1, o0, o1, d.ceiling - .002)
        _flags(m, R, w, u0, u1, o0, o1, .048)                      # over the main mesh's paving
    for u in [q[0] for q in f.ops] + [sum(end) / 2]:               # a lantern in the middle of every bay
        _hanging(m, ctx, w.at(u, -(d.T + deep) / 2 if 0 < u < w.L else -(out + deep) / 2), w.eu, d.ceiling, 2.62)
    inn, u = d.bench
    K.sweep(m, [inn.at(u - .9, .0), inn.at(u - .9, .45), inn.at(u + .9, .45), inn.at(u + .9, .0)], [(0, .34), (.02, .37), (.02, .44), (0, .465)], T, ends=False, tops=True)
    if b.ref == WEST:
        K.display_case(m, inn, K.Rect(u - .55, u + .55, 1.15, 2.05), "chapel_oak_wood", d=.09, sheets=(3, 2))


def _tiles(m, R, w, a, e, o0, o1, y):
    """Glazed tiles of 0.30 by 0.125 m in running bond under a ceiling: the joints, and some tiles of a
    lighter firing. o0 to o1: how far behind the wall w."""
    under = lambda mat, u0, u1, p, q, yy: w.face(m, mat, [(u0, yy, -p), (u0, yy, -q), (u1, yy, -q), (u1, yy, -p)])
    rows = int((o1 - o0) / .125)
    for k in range(rows + 1):
        o = o0 + .125 * k
        under("arcade_flag", a, e, o - .004, o + .004, y)
        for i in range(int((e - a) / .3)) if k < rows else ():
            x = a + .3 * (i + .5 * (k % 2))
            if x > a + .01:
                under("arcade_flag", x - .004, x + .004, o + .004, o + .121, y)
            if R.random() < .16:
                under("arcade_tile_lt", x + .004, min(e, x + .296), o + .004, o + .121, y)


def _flags(m, R, w, a, e, o0, o1, y):
    """Flagstones of 0.9 by 0.6 m between two courses of darker ones."""
    t = K.Wall(w.a, w.b, tops=True)
    top = lambda mat, u0, u1, p, q, yy: t.face(m, mat, [(u0, yy, -q), (u0, yy, -p), (u1, yy, -p), (u1, yy, -q)])
    top("kit_soot", a, e, o0, o1, y)
    n = round((e - a) / 1.2)
    for p, q in ((o0, o0 + .4), (o1 - .4, o1)):
        for i in range(n):
            top("arcade_flag_dk", a + (e - a) * i / n + .004, a + (e - a) * (i + 1) / n - .004, p + .004, q - .004, y + .004)
    n = max(1, round((o1 - o0 - .8) / .6))
    h = (o1 - o0 - .8) / n
    for k in range(n):
        x, o = a - .45 * (k % 2), o0 + .4 + h * k
        while x < e - .01:
            x1 = min(e, x + .9)
            if x1 - max(a, x) > .05:
                top(("arcade_flag", "arcade_flag", "arcade_flag_dk")[int(R.random() * 3)], max(a, x) + .004, x1 - .004, o + .004, o + h - .004, y + .004)
            x = x1


def _hanging(m, ctx, c, eu, top, y):
    """An iron lantern hanging from a ceiling at `top`, its foot at y; it burns at night."""
    p = K.at_point(c, eu, tops=True)
    h, r = .42, .13
    K.lathe(m, p, (0, y + .05, 0), [(r * .7, 0), (r, h * .72)], "kit_lamp", sides=6, back=True, caps=False)
    K.lathe(m, p, (0, y - .02, 0), [(0, 0), (.03, .02), (.02, .035), (r * .74, .07), (r * .74, .085)], "kit_iron", sides=6, back=True, caps=False)
    K.lathe(m, p, (0, y + .05 + h * .72, 0), [(r, -.01), (r * 1.14, 0), (r * 1.14, .02), (r * .5, .1), (.02, .15), (.02, .19)], "kit_iron", sides=6, back=True, caps=False)
    for k in range(6):
        a = math.pi * k / 3
        x0, z0, x1, z1 = math.sin(a) * r * .72, math.cos(a) * r * .72, math.sin(a) * (r + .004), math.cos(a) * (r + .004)
        K.tube(m, p, [(x0, y + .06, z0), (x1, y + .05 + h * .72, z1)], K.round_section(.008, 4), "kit_iron", caps=False)
    K.tube(m, p, [(0, y + .5, 0), (0, top - .03, 0)], K.round_section(.012, 4), "kit_iron", caps=False)
    K.lathe(m, p, (0, top - .04, 0), [(.02, 0), (.07, .02), (.07, .04)], "kit_iron", sides=8, back=True, caps=False)
    for a in range(4):                                             # lit whichever way one walks
        K.glow(ctx, _facing(p, r * .95, math.pi * a / 2), K.Rect(-.09, .09, y + .08, y + .33), .02)


# ---- the School of Theology ----------------------------------------------------------------------
# Counts, storeys and the tower as in the generator. The ground windows (two narrow lights with pointed
# heads in blue-green steel, high sills, in a moulded arch) follow photographs of the School's own page; which
# wall those show is not said, so using them all round is an ESTIMATE. The main door follows the School's
# picture of it: an oak pair under a carved lintel with three small niches, between splayed walls with a
# lantern each. The lintel is blank.

LIME, TRIM, STEEL = "cas_lime", "cas_trim", "theology_steel_frame"
PLAIN_GLASS = (66, 105), (29, 63.4)         # a clear sheet of the atlas band B_QUESTROM_BASE: an office behind it
SILL, ARCH, DEEP, SCREEN = .98, (.72, 2.5, 1.4), .42, .2       # ground windows: sill, (half width, springing, rise), depth of the glass, of the stone lights
STREET, PLAZA, SIDE = (12, 16, 18, 20, 22, 24, 26, 27), (28, 29, 30, 31, 32, 0), (11,)      # walls by the edge of the outline
DOOR_WALL, DOOR_U, DOOR_HALF, DOOR_TOP, DOOR_IN = 26, 3.09, 1.6, 3.95, .8       # the main door's opening, 80.0 m from the west corner
WEST_WALL, WEST_U, WEST_ARCH = 11, 10.33, (.95, 2.5, 1.4)                       # the step-free door
MOULD_2 = [(-.003, -.2), (-.04, -.15), (-.04, -.11), (-.005, -.07), (-.005, .035), (.03, .06), (.07, .055), (.09, .02), (.13, .0)]
MOULD_1 = [(-.004, -.12), (-.004, .05), (.07, .05), (.12, 0)]
MOULD_0 = [(0, .028), (.08, .028), (.1, 0)]     # inside the other two, which cover it from nearby
DRIP = [(.13, -.005), (.13, .06), (.17, .1), (.2, .095), (.24, 0)]


def ground_bays(i, nb):
    """The bays of wall i that have a window at the ground: not at a door, nor under the arcade."""
    return {DOOR_WALL: (), 0: (2, 3)}.get(i, [k for k in range(nb) if (i, k) != (WEST_WALL, 3)])


def _pane(m, w, pts, o, turn=0):
    """A convex sheet of plain window glass, `turn` whole bays along so that it has a room of its own."""
    (p0, p1), (r0, r1) = PLAIN_GLASS
    us, ys = [u for u, _ in pts], [y for _, y in pts]
    ku, ky = (p1 - p0) / (max(us) - min(us)), (r1 - r0) / (max(ys) - min(ys))
    m.face("facade_0", [w.P(u, y, o) for u, y in pts],
           [(turn + (p0 + (u - min(us)) * ku) / G.TEX_W, (G.B_QUESTROM_BASE * G.BAND_H + r1 - (y - min(ys)) * ky) / (G.BAND_H * G.NBANDS)) for u, y in pts])


class _Without:
    """A mesh that leaves the glass of a door out, where it stands before a pane of its own."""

    def __init__(self, m):
        self.m = m

    def face(self, mat, *a, **k):
        if mat != "glass_dark":
            self.m.face(mat, *a, **k)

    def __getattr__(self, name):
        return getattr(self.m, name)


def _theology(mesh, b, ctx):
    d, m, far = ctx.theology, mesh.close, mesh.detail
    faces = K.painted(mesh, ctx)
    _tower_low(mesh, ctx, d)
    walls = {e["i"]: (e, K.Wall(e["a"], e["b"]), nb) for e, nb in d.bays}
    for i, (e, w, nb) in walls.items():
        near = i in STREET + PLAZA
        if nb:
            _ground(mesh, ctx, d, b, w, i, [(k + .5) * w.L / nb for k in ground_bays(i, nb)], w.L / nb, 2 if near or i == WEST_WALL else 1)
            _strips(m, d, w, nb, near)
    towers = [K.Wall(*q) for q in d.tower.faces]
    for f in faces:
        tower = any(math.dist(f.w.a, t.a) < .02 for t in towers)
        i = next((i for i, (_, w, _) in walls.items() if math.dist(f.w.a, w.a) < .02 and math.dist(f.w.b, w.b) < .02), None)
        if i is None and not tower:
            continue
        near = tower or i in STREET + PLAZA
        for s in f.storeys:
            if s.band == G.B_CAS_1:
                k = round((s.y0 - d.y_arc) / (s.y1 - s.y0))
                for r in s.windows:
                    _steel(m, far, f.w, r, s, k, near)
    _main_door(mesh, ctx, walls[DOOR_WALL][1])
    _west_door(mesh, ctx, walls[WEST_WALL][1])
    _courses(mesh, d, walls)
    _tower_top(m, d)
    _theology_services(m, far, ctx, d, walls)


def _ground(mesh, ctx, d, b, w, i, mids, bw, e, half=None):
    """The ground windows of one wall: a moulded arch cut into it, a stone screen of two pointed lights
    in the arch, blue-green steel behind."""
    m, far = mesh.close, mesh.detail
    h0, spring, rise = ARCH
    h = half or min(h0, .25 * bw)
    o = lambda c: (c, h, spring + (h0 - h) * .9, rise * h / h0)
    K.cut(mesh, ctx, w, [_ring(o(c), SILL, 5) for c in mids])
    R = K.rng(b, f"ground{i}")
    for k, c in enumerate(mids):
        a = o(c)
        ys = a[2]
        ring = _ring(a, SILL, 5)
        _loft(mesh, w, LIME, ring, 0, ring, -DEEP, closed=True)
        _pane(mesh, w, ring, -DEEP, k)
        # the screen: two lights, the plate over them, the mullion
        t = .065
        q = (h - t) / 2
        L = [(c + s * (t + q), q, ys, q * 1.25) for s in (-1, 1)]
        flat = lambda n, n1: _over(a, n)[:-1] + [p for l in L for p in reversed(_over(l, n1))][:-1]
        s_ = w.out(-SCREEN)
        s_.shape(far, LIME, flat(5, 3), 0)
        s_.rect(far, LIME, c - t, c + t, SILL, ys, -.02)
        s_.plan(m, LIME, [(c - t, -.2), (c - t, -.07), (c - t * .5, .0), (c + t * .5, .0), (c + t, -.07), (c + t, -.2)], SILL, ys + .03)
        for l in L:
            K.trim(m, s_, _over(l, 5 if e == 2 else 4), [(0, -.21), (0, -.05), (.045, .012), (.06, .0)] if e == 2 else [(0, -.21), (0, -.03), (.03, .006)], LIME, ends=False)
        if e == 2 and h > .6:                                       # a sunk foil in the plate
            y, r = ys + .7 * rise * h / h0, .2 * h / h0
            s_.shape(m, "theology_pierced", K.circle(c, y, r - .01, 12), .003)
            _foiled(m, s_, c, y, r, 4, .003, .03, LIME, 5, math.pi / 4, .97)
        back = w.out(-DEEP)
        for l in L:
            _steel_light(m, back, l, SILL + .03, e)
        w.bracket(m, TRIM, [(.0, SILL - .14), (.03, SILL - .14), (.1, SILL - .1), (.1, SILL - .03), (-.03, SILL + .03), (-DEEP + .02, SILL + .05)], c - h - .001, c + h + .001, caps=True)
        path = _legs(a, SILL, 7 if e == 2 else 5)
        K.trim(far, w, _legs(a, SILL, 5), MOULD_0, LIME, ends=False)
        K.trim(m, w, path, MOULD_2 if e == 2 else MOULD_1, LIME, ends=False)
        if e == 2:
            K.trim(m, w, [(a[0] + h, ys - .12)] + _over(a, 7) + [(a[0] - h, ys - .12)], DRIP, TRIM)
            for sg in (-1, 1):                                      # label stops
                u = c + sg * (h + .185)
                w.box(m, TRIM, u - .075, u + .075, ys - .28, ys - .12, 0, .1, "flrb")
                q = [(u - .05, ys - .25), (u + .05, ys - .25), (u + .05, ys - .15), (u - .05, ys - .15)]
                for n in range(4):
                    w.face(m, TRIM, [(*q[n], .1), (*q[(n + 1) % 4], .1), (u, ys - .2, .13)])
        if d.lit[0] and R.random() > .12:
            K.glow(ctx, back, K.Rect(c - h, c + h, SILL + .02, ys + a[3]), o=.006, mat="lit_neutral", on=d.lit[1] + R.random() * .3, off=d.lit[2] + R.random() * .3)


def _steel_light(m, w, o, y0, e):
    """A narrow pointed light in blue-green steel: the frame, one upright, bars, and a hopper that opens in
    the middle of it."""
    c, h, ys, _ = o
    ring = _ring(o, y0, 5 if e == 2 else 3)
    K.trim(m, w, ring, [(-.03, .0), (-.03, .035), (.015, .035)], STEEL, closed=True)
    w.box(m, STEEL, c - .009, c + .009, y0, G.chapel_arch_y(o, c) - .02, 0, .026, "flr" if e == 2 else "f")
    n = 4
    for k in range(1, n + 1):
        y = y0 + (ys - y0) * k / n
        t = .018 if e == 2 and k in (1, 3) else .009
        w.box(m, STEEL, c - h + .02, c + h - .02, y - t, y + t, 0, .032 if t > .01 else .026, "ftb" if e == 2 else "f")
    if e == 2:
        a, b = y0 + (ys - y0) / n, y0 + (ys - y0) * 3 / n
        for sg in (-1, 1):
            w.box(m, STEEL, c + sg * (h - .055) - .014, c + sg * (h - .055) + .014, a, b, 0, .04, "flr")
        w.box(m, "lma_metal", c - .012, c + .012, a + .03, a + .13, .03, .055, "flrt")


def _strips(m, d, w, nb, near):
    """The flat stone strips between the window columns: chamfered, on a sloped foot."""
    for k in range(1, nb):
        u = w.L * k / nb
        w.plan(m, LIME, [(u - .21, .16), (u - .15, .2), (u + .15, .2), (u + .21, .16)], d.y_arc + .5, d.y_roof - .02, top=False, bottom=False)
        w.bracket(m, TRIM, [(.0, d.y_arc + .3), (.24, d.y_arc + .3), (.24, d.y_arc + .37), (.16, d.y_arc + .56)], u - .24, u + .24)
        if near:
            w.bracket(m, TRIM, [(.16, d.y_roof - .2), (.23, d.y_roof - .14), (.23, d.y_roof - .05), (0, d.y_roof)], u - .235, u + .235)


def _steel(m, far, w, r, s, k, near):
    """A blue-green steel casement on a painted pane of the storey k over the ground floor: a flat stone
    surround and a sill, both also from afar; the first storeys carry a label over the head."""
    op, row = r.opening, s.y1 - (s.y1 - s.y0) * 31 / 64
    e = (2 if k == 0 else 1 if k < 3 else 0) if near else 1 if k == 0 else 0
    K.trim(far, w, K.around(op), [(0, .045), (.115, .045)], LIME, ends=False)
    s.masonry(m, op.u0 - .13, op.u1 + .13, s.y0, op.y0 - .09, .012)
    K.sill(m, w, r, TRIM, h=.1, d=.1, ears=.13, effort=e, far=far)
    if e or near:
        K.trim(m, w, K.around(op), [(-.012, .004), (0, .045), (.02, .062), (.095, .062), (.115, .045), (.115, 0)] if e == 2 else [(-.01, .004), (.012, .055), (.1, .055), (.118, 0)], LIME, ends=False)
    if near and k in (0, 1):
        K.mould(m, w, op.u0 - .115, op.u1 + .115, op.y1 + .13, "square", legs=.34, stops="block", mat=TRIM, effort=2 if k == 0 else 1)
    K.metal_casement(m, w, r, STEEL, leaves=2, transom=(row - r.y0) / r.h, bars=(2, 2) if k == 0 else (1, 2), effort=e)


def _main_door(mesh, ctx, w):
    """The main door: a square opening with splayed walls and a lantern on each, an oak pair at the back
    under a blank lintel and three small niches."""
    m, far, c, h, D = mesh.close, mesh.detail, DOOR_U, DOOR_HALF, DOOR_IN
    K.cut(mesh, ctx, w, [K.Rect(c - h, c + h, -.2, DOOR_TOP)])
    n, y0 = h - .5, .13
    left, back, right = (K.Wall(w.at(*p), w.at(*q)) for p, q in (((c - h, 0), (c - n, -D)), ((c - n, -D), (c + n, -D)), ((c + n, -D), (c + h, 0))))
    for t in (left, back, right):
        t.rect(mesh, LIME, 0, t.L, 0, DOOR_TOP)
    w.face(mesh, LIME, [(c - h, DOOR_TOP, 0), (c - n, DOOR_TOP, -D), (c + n, DOOR_TOP, -D), (c + h, DOOR_TOP, 0)])
    w.face(mesh, "arcade_flag", [(c - h, .02, .0), (c + h, .02, .0), (c + n, y0, -D), (c - n, y0, -D)])
    q = n
    back.rect(mesh, "chapel_oak_wood", q - .95, q + .95, y0, 2.35, .01)
    # the oak pair, its glazed panels and pulls
    for sg in (-1, 1):                                             # its glass, on the main mesh so that it lights up
        g = K.Rect(q + sg * .465 - .37, q + sg * .465 + .37, y0 + 1.0, y0 + 2.06)
        _pane(mesh, back, [(g.u0, g.y0), (g.u1, g.y0), (g.u1, g.y1), (g.u0, g.y1)], .03, 26)
        K.glow(ctx, back, g, .036, "lit_neutral", 16.2, 23.6)
    K.door(_Without(m), back, q, y=y0, width=.93, height=2.17, leaves=2, style="half", mat="chapel_oak_wood", frame_mat="chapel_oak_wood", glass="glass_dark",
           bars=(2, 3), handle="pull", metal="lma_metal", kick=True, sill_mat="lma_metal", o=.045, effort=2)
    # lintel, niches, cornice
    y = 2.42
    K.trim(m, back, [(q + .99, y0), (q + .99, y), (q - .99, y), (q - .99, y0)], [(0, .0), (0, .09), (.03, .11), (.06, .08), (.08, .05), (.1, 0)], LIME, ends=False)
    back.bracket(m, LIME, [(0, y + .08), (.05, y + .1), (.05, y + .42), (.09, y + .46), (.09, y + .5), (0, y + .54)], .001, 2 * n - .001, caps=False)
    back.rect(far, TRIM, .02, 2 * n - .02, y + .1, y + .42, .04)
    for k in (-1, 0, 1):
        a = (q + k * .62, .2, y + .98, .22)
        ring = _ring(a, y + .6, 5)
        back.shape(m, "theology_pierced", ring, .003)
        _cusped(m, back, a, .05, .004, .05, LIME, 10, .3)
        K.trim(m, back, _legs(a, y + .6, 6), [(-.02, .0), (-.02, .05), (.02, .07), (.05, .06), (.06, 0)], LIME, ends=False)
        back.bracket(m, TRIM, [(0, y + .53), (.09, y + .58), (.09, y + .62), (0, y + .64)], a[0] - .25, a[0] + .25)
        K.lathe(m, back, (a[0], y + .62, .0), [(.09, 0), (.09, .03), (.06, .05), (.07, .1), (.0, .13)], TRIM, sides=8)
    back.bracket(m, TRIM, [(0, DOOR_TOP - .16), (.05, DOOR_TOP - .13), (.09, DOOR_TOP - .06), (.09, DOOR_TOP)], .001, 2 * n - .001, caps=False)
    for t, u in ((left, .42), (right, right.L - .42)):
        _door_lantern(m, ctx, t, u, 2.05)
        t.bracket(m, LIME, [(0, .0), (.05, .0), (.05, .42), (0, .5)], .001, t.L - .001, caps=False)
        t.bracket(m, TRIM, [(0, 3.1), (.05, 3.14), (.05, 3.2), (0, 3.26)], .001, t.L - .001, caps=False)
    # the frame on the wall: mouldings to the ground on a block, a square label over them
    path = [(c + h, .5), (c + h, DOOR_TOP), (c - h, DOOR_TOP), (c - h, .5)]
    K.trim(far, w, path, [(0, .06), (.2, .06), (.22, 0)], LIME, ends=False)
    K.trim(m, w, path, [(-.004, -.12), (-.05, -.08), (-.05, -.03), (0, .01), (.0, .07), (.04, .1), (.09, .1), (.12, .06), (.16, .055), (.19, .08), (.22, .08), (.24, 0)], LIME, ends=False)
    for sg in (-1, 1):
        a, e = sorted((c + sg * (h - .06), c + sg * (h + .26)))
        w.box(m, TRIM, a, e, .0, .5, -.03, .13, "flrt")
        K.numerals(m, w, c + sg * 2.45, 2.02, "745", h=.2, mat="lma_metal", o=.012, effort=2) if sg > 0 else K.bell_push(m, w, c + sg * 2.2, 1.2, "kit_black", "reader")
    K.mould(m, w, c - h - .27, c + h + .27, DOOR_TOP + .3, "square", legs=.6, stops="block", mat=TRIM, effort=2)
    for k in (-1, 1):                                              # blank shields in the corners under the label
        K.ornament(m, w, c + k * (h + .02), DOOR_TOP + .145, .16, "rosette", TRIM, d=.04)


def _door_lantern(m, ctx, w, u, y):
    """A square lantern on a wall beside a door, lit on its three free sides."""
    K.lantern(m, w, u, y, "lma_metal", .5, .15, square=True)
    p = K.at_point(w.at(u, .15), w.eu)
    for a in (0, .5, 1):
        K.glow(ctx, _facing(p, .096, math.pi * a), K.Rect(-.07, .07, y - .12, y + .12), .008)


def _west_door(mesh, ctx, w):
    """The step-free door on the west side: a glazed leaf and a sidelight in a ground arch, with a push plate."""
    m, far, h = mesh.close, mesh.detail, WEST_ARCH[0]
    a = (WEST_U, *WEST_ARCH)
    ring = _ring(a, -.2, 6)
    K.cut(mesh, ctx, w, [ring])
    _loft(mesh, w, LIME, ring, 0, ring, -DEEP, closed=True, sill="arcade_flag")
    back = w.out(-DEEP)
    _pane(mesh, w, _ring(a, .02, 6), -DEEP, 5)
    w.face(mesh, "arcade_flag", [(a[0] - h, .02, 0), (a[0] + h, .02, 0), (a[0] + h, .02, -DEEP), (a[0] - h, .02, -DEEP)])
    r = K.door_bank(_Without(m), back, a[0], "1s", y=.02, width=.98, height=2.13, side=2 * h - .98 - 3 * .055, transom=.25, style="entrance", mat=STEEL, handle="pull", opener=False, effort=2)
    back.box(far, STEEL, a[0] - h, a[0] + h, 2.15, 2.21, 0, .05, "ftb")
    y = r.y1
    K.trim(m, back, _over(a, 8), [(-.05, .06), (0, .06)], STEEL, ends=False)
    for u in (a[0] - .32, a[0] + .32):
        back.box(m, STEEL, u - .02, u + .02, y, G.chapel_arch_y(a, u) - .02, 0, .05, "flr")
    K.trim(far, w, _legs(a, .5, 6), MOULD_0, LIME, ends=False)
    K.trim(m, w, _legs(a, .02, 9), MOULD_2, LIME, ends=False)
    K.trim(m, w, [(a[0] + h, a[2] - .12)] + _over(a, 8) + [(a[0] - h, a[2] - .12)], DRIP, TRIM)
    for sg in (-1, 1):
        w.box(m, TRIM, a[0] + sg * (h + .185) - .075, a[0] + sg * (h + .185) + .075, a[2] - .28, a[2] - .12, 0, .1, "flrb")
    K.intercom(m, w, a[0] + h + .55, 1.35)
    K.bell_push(m, w, a[0] + h + .55, 1.0, "lma_metal", "plate")
    for sg in (-1, 1):
        _door_lantern(m, ctx, w, a[0] + sg * (h + .62), 2.4)
    K.glow(ctx, back, K.Rect(a[0] - h, a[0] + h, .1, a[2] + a[3]), .006, "lit_neutral", 16.2, 23.4)


def _courses(mesh, d, walls):
    """What runs round the building: the base with its splayed top, open at the two doors, the string over
    the ground storey, the mouldings under the coping."""
    m, ring = mesh.close, d.ring
    n = len(ring)
    at = {i: k for k in range(n) for i, (e, _, _) in walls.items() if math.dist(ring[k], e["a"]) < 1e-3}
    k0, k1 = at[DOOR_WALL], at[WEST_WALL]
    wd, ww = walls[DOOR_WALL][1], walls[WEST_WALL][1]

    def run(i, u, j, v, wi, wj):
        out, k = [wi.at(u)], (i + 1) % n
        while True:
            out.append(ring[k])
            if k == j:
                break
            k = (k + 1) % n
        return out + [wj.at(v)]
    g, h = DOOR_HALF + .24, WEST_ARCH[0] + .12
    for path in (run(k0, DOOR_U + g, k1, WEST_U - h, wd, ww), run(k1, WEST_U + h, k0, DOOR_U - g, ww, wd)):
        K.sweep(mesh, path, [(.14, -.2), (.14, .76), (0, .9)], TRIM, tops=True)
        K.sweep(m, path, [(.14, .66), (.175, .69), (.175, .75), (.15, .78), (.06, .9), (.0, .94)], TRIM, tops=True)
        K.sweep(m, path, [(.14, .0), (.19, .0), (.19, .16), (.14, .22)], TRIM, tops=True)
    y = d.y_arc - .05
    loop = lambda x, prof, mat, **k: K.sweep(x, ring, prof, mat, closed=True, **k)
    loop(mesh, [(0, y), (.14, y), (.14, y + .3), (0, y + .3)], TRIM, tops=True)
    loop(m, [(0, y - .17), (.03, y - .17), (.03, y - .12), (.07, y - .07), (.12, y - .04), (.12, y)], LIME)
    loop(m, [(.14, y + .3), (.1, y + .33), (.03, y + .4), (0, y + .4)], TRIM)
    y = d.y_top - .3
    loop(m, [(0, y - .22), (.035, y - .22), (.035, y - .16), (.08, y - .08), (.13, y - .03), (.13, y)], LIME)
    y = d.y_roof - .02
    loop(m, [(0, y), (.05, y), (.07, y + .05), (.05, y + .1), (0, y + .12)], LIME)


def tower_main(mesh, ctx, spec, axis, rows, y_arc, y_roof, body_top, v):
    """The octagonal tower on the plaza end: the storeys of the building on the three faces that stand
    free, two stages over the roof, the belfry's tall pointed openings, a spire. Walls inside the building
    are left out."""
    c = ctx.frame.to_local(*spec["ll"])
    rot = math.atan2(axis[1], axis[0])
    octo = lambda r: [(c[0] + r / math.cos(math.pi / 8) * math.cos(rot + math.pi / 8 + k * math.pi / 4), c[1] + r / math.cos(math.pi / 8) * math.sin(rot + math.pi / 8 + k * math.pi / 4)) for k in range(8)]
    t = types.SimpleNamespace(c=c, octo=octo, half=spec["width"] / 2, y1=body_top + spec["stage"], faces=[], tip=spec["tip"])
    ring = octo(t.half)
    for i in range(8):
        a, b = ring[i], ring[(i + 1) % 8]
        free = i in (0, 6, 7)
        low = -.2 if i in (0, 1, 5, 6, 7) else y_roof
        if free:
            t.faces.append((a, b))
            mesh.wall(LIME, a, b, low, y_arc)
            vb, vt = G.band_v(G.B_CAS_1)
            for k, (y0, y1, _) in enumerate(rows):
                mesh.wall("facade_0", a, b, y0, y1, (0.0, 1.0, vb, vt))
                G.light_windows(ctx, v, G.B_CAS_1, a, b, y0, y1, 1, G.right_normal(a, b), floor=k + 1)
            low = y_roof
        mesh.wall(LIME, a, b, low, t.y1)
    collar = lambda r, y0, y1: mesh.prism(TRIM, octo(r), y0, y1, top_mat=TRIM, bottom=True)
    collar(t.half + .2, body_top - .35, body_top)
    collar(t.half + .22, t.y1, t.y1 + .3)
    t.yb, t.rb = t.y1 + .3, t.half * .94
    t.yt = t.yb + spec["belfry"]
    bell = octo(t.rb)
    t.bell = [(bell[i], bell[(i + 1) % 8]) for i in range(8)]
    for a, b in t.bell:
        w = K.Wall(a, b)
        w.rect(mesh, LIME, 0, w.L, t.yb, t.yt)
        o = (w.L / 2, .74, t.yt - 1.15, .8)
        w.shape(mesh, "theology_pierced", _ring(o, t.yb + .45, 4), .012)
        for u, y, hu, hy in _holes(t, w.L / 2):                    # the dark holes of the stone lattice
            w.rect(mesh.detail, "cas_void", u - hu, u + hu, y, y + hy, .03)
        w.shape(mesh.detail, TRIM, _ring(o, t.yb + .45, 4), .02)
    for p in octo(t.rb + .04):                                     # a shaft on every corner
        q = K.at_point(p, tops=True)
        K.lathe(mesh, q, (0, t.yb, 0), [(.17, 0), (.17, t.yt - t.yb)], TRIM, sides=6, back=True, caps=False)
    collar(t.rb + .25, t.yt, t.yt + .35)
    t.y2 = t.yt + 1.1
    lb = octo(t.rb * .72)
    t.band = [(lb[i], lb[(i + 1) % 8]) for i in range(8)]
    for a, b in t.band:
        w = K.Wall(a, b)
        w.rect(mesh, LIME, 0, w.L, t.yt + .35, t.y2)
        y = (t.yt + .35 + t.y2) / 2
        w.shape(mesh, TRIM, [(w.L / 2, y - .27), (w.L / 2 + .24, y), (w.L / 2, y + .27), (w.L / 2 - .24, y)], .04)
    collar(t.rb * .76, t.y2, t.y2 + .2)
    mesh.pyramid(LIME, octo(t.rb * .7), t.y2 + .2, t.tip)
    mesh.box(TRIM, c, (math.cos(rot), math.sin(rot)), .09, .09, t.tip - .6, t.tip + .7)
    ctx.record(G.oriented(ring, True), 0.0, t.y2)
    return t


def _holes(t, c):
    """The holes in a belfry opening: (centre, foot, half width, height)."""
    out, y, spring = [], t.yb + .7, t.yt - 1.15
    while y + .22 < spring + .35:
        out += [(c + s, y, .11, .22) for s in (-.38, 0.0, .38)]
        y += .42
    return out + [(c - .19, spring + .32, .09, .18), (c + .19, spring + .32, .09, .18), (c, spring + .56, .07, .12)]


def _tower_low(mesh, ctx, d):
    """The tower at the ground: a narrow window like its neighbours' on each of the three free faces, the
    base, the string and a foot to the corners."""
    m, t = mesh.close, d.tower
    for k, (a, b) in enumerate(t.faces):
        w = K.Wall(a, b)
        _ground(mesh, ctx, d, THEOLOGY, w, f"tower{k}", [w.L / 2], w.L, 2, half=.54)
    ring = [t.octo(t.half)[k] for k in (5, 6, 7, 0, 1, 2)]
    K.sweep(mesh, ring, [(.14, -.2), (.14, .76), (0, .9)], TRIM, tops=True)
    K.sweep(m, ring, [(.14, .66), (.175, .69), (.175, .75), (.15, .78), (.06, .9), (.0, .94)], TRIM, tops=True)
    K.sweep(m, ring, [(.14, .0), (.19, .0), (.19, .16), (.14, .22)], TRIM, tops=True)
    y = d.y_arc - .05
    K.sweep(mesh, ring, [(0, y), (.14, y), (.14, y + .3), (0, y + .3)], TRIM, tops=True)
    K.sweep(m, ring, [(0, y - .17), (.03, y - .17), (.03, y - .12), (.07, y - .07), (.12, y - .04), (.12, y)], LIME, ends=False)
    K.sweep(m, ring, [(.14, y + .3), (.1, y + .33), (.03, y + .4), (0, y + .4)], TRIM, ends=False)
    for p in ring[1:-1]:                                          # a slim shaft on every free corner
        q = K.at_point(p, tops=True)
        K.lathe(mesh.detail, q, (0, .9, 0), [(.09, 0), (.09, d.y_arc - .97)], TRIM, sides=5, back=True, caps=False)
        K.lathe(m, q, (0, .84, 0), [(.17, 0), (.17, .08), (.13, .12), (.15, .17), (.1, .24)], TRIM, sides=8, back=True, caps=False)
        K.lathe(m, q, (0, d.y_arc - .42, 0), [(.095, 0), (.12, .02), (.095, .05), (.1, .1), (.16, .22), (.16, .3)], TRIM, sides=8, back=True, caps=False)
        K.lathe(mesh.detail, q, (0, d.y_arc + .3, 0), [(.09, 0), (.09, d.y_top - .35 - d.y_arc - .3)], TRIM, sides=5, back=True, caps=False)


def _tower_top(m, d):
    """Mouldings of the tower's stages, the stone frames of the belfry's openings, ribs on the spire."""
    t = d.tower
    ring = lambda r, prof, mat=LIME: K.sweep(m, t.octo(r), prof, mat, closed=True)
    ring(t.half, [(0, d.y_top - .62), (.03, d.y_top - .62), (.08, d.y_top - .5), (.17, d.y_top - .4), (.18, d.y_top - .35)])
    ring(t.half, [(0, t.y1 - .3), (.03, t.y1 - .3), (.08, t.y1 - .15), (.19, t.y1 - .04), (.2, t.y1)])
    ring(t.rb, [(0, t.yt - .22), (.03, t.yt - .22), (.1, t.yt - .1), (.22, t.yt - .02), (.23, t.yt)])
    for a, b in t.bell:
        w = K.Wall(a, b)
        o = (w.L / 2, .74, t.yt - 1.15, .8)
        K.trim(m, w, _legs(o, t.yb + .45, 6), [(-.05, .02), (-.05, .1), (.0, .14), (.06, .12), (.09, 0)], LIME, ends=False)
        w.bracket(m, TRIM, [(0, t.yb + .28), (.12, t.yb + .32), (.12, t.yb + .38), (0, t.yb + .5)], o[0] - .85, o[0] + .85)
        for u, y, hu, hy in _holes(t, w.L / 2):
            K.trim(m, w, K.around(K.Rect(u - hu, u + hu, y, y + hy)), [(0, .03), (0, .055), (.035, .085), (.05, .021)], TRIM, ends=False)
    for p in t.octo(t.rb + .04):
        q = K.at_point(p, tops=True)
        K.lathe(m, q, (0, t.yb, 0), [(.25, 0), (.25, .1), (.2, .16), (.18, .3)], TRIM, sides=8, back=True, caps=False)
        K.lathe(m, q, (0, t.yt - .55, 0), [(.18, 0), (.21, .03), (.18, .07), (.19, .2), (.26, .4), (.26, .55)], TRIM, sides=8, back=True, caps=False)
    for a, b in t.band:
        w = K.Wall(a, b)
        y = (t.yt + .35 + t.y2) / 2
        q = [(w.L / 2, y - .27), (w.L / 2 + .24, y), (w.L / 2, y + .27), (w.L / 2 - .24, y)]
        K.trim(m, w, q, [(-.05, .04), (-.04, .07), (.0, .07), (.02, 0)], TRIM, closed=True)
    foot, y0 = t.octo(t.rb * .7), t.y2 + .2
    for i, p in enumerate(foot):                                  # a roll up every edge of the spire
        d0 = (p[0] - t.c[0], p[1] - t.c[1])
        L = math.hypot(*d0)
        q = K.at_point(p, tops=True)
        top = (t.tip - .55 - y0) / (t.tip - y0)
        to = q.at(0, 0)
        e = [(p[0] - d0[0] * f - to[0], p[1] - d0[1] * f - to[1]) for f in (0, top)]
        K.tube(m, q, [((e[0][0]) * q.eu[0] + e[0][1] * q.eu[1], y0, e[0][0] * q.n[0] + e[0][1] * q.n[1]),
                      ((e[1][0]) * q.eu[0] + e[1][1] * q.eu[1], t.tip - .55, e[1][0] * q.n[0] + e[1][1] * q.n[1])], K.round_section(.05, 5), TRIM, caps=False)
    q = K.at_point(t.c, tops=True)
    K.lathe(m, q, (0, t.tip - .75, 0), [(.12, 0), (.2, .06), (.2, .12), (.13, .2)], TRIM, sides=8, back=True)
    K.lathe(m, q, (0, t.tip + .35, 0), [(.0, 0), (.16, .08), (.16, .16), (.0, .3)], TRIM, sides=8, back=True, caps=False)


def _theology_services(m, far, ctx, d, walls):
    """Generic services of a building of this kind: rainwater pipes in the angles, taps, vents, an alarm bell
    and a hose connection by the main door, lamps on the court side, fittings on the roof."""
    wall = lambda i: walls[i][1]
    for i, end in ((12, 1), (18, 0), (20, 1), (24, 0), (24, 1), (3, 1), (6, 1), (10, 0), (11, 0)):
        w = wall(i)
        u = .22 if not end else w.L - .22
        K.downspout(m, w, u, d.y_roof - .3, .5, "lma_metal", (.11, .1), hopper=True, every=3.0, over=[(d.y_arc - .05, d.y_arc + .25, .14)], effort=1)
    w = wall(DOOR_WALL)
    K.alarm_bell(m, w, .5, 3.0, r=.1)
    K.sprinkler_connection(m, wall(24).out(.14), wall(24).L - .75, .5)
    K.camera(m, w, w.L - .4, 3.6)
    for i, u in ((12, 3.3), (20, 5.9), (24, 8.75), (11, 6.0), (6, 9.3), (6, 27.9), (10, 12.05), (31, 2.98)):
        if u < wall(i).L:
            K.hose_bib(m, wall(i).out(.14), u, .5)
    for i, u in ((20, 11.8), (24, 14.55), (12, 9.7), (6, 15.5), (6, 21.7), (10, 6.05), (11, 14.95)):
        K.sleeve_grille(m, wall(i).out(.14), K.Rect(u - .3, u + .3, .28, .55), "lma_metal", fins=6)
    for i, u in ((6, 6.2), (6, 18.6), (6, 31.0), (10, 9.05), (10, 21.1), (3, 3.33)):
        K.wall_pack(m, wall(i), u, 4.1, "lma_metal")
        K.glow(ctx, wall(i), K.Rect(u - .1, u + .1, 4.05, 4.15), .2)
    w, y = wall(20), d.y_roof
    p = lambda u, o: w.at(u, -o)
    K.roof_hatch(far, p(-6, 12), w.eu, y, effort=0)
    for q in ((-14, 9), (26, 11), (3, 14.0)):
        K.vent_stack(far, p(*q), y, h=.7, r=.07, effort=0)
    for q in ((-9, 17), (-17, 15), (41, 9), (48, 11)):
        K.mushroom_fan(far, p(*q), y, r=.45, effort=0)
