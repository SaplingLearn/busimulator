"""The Law Tower and the Law library beside it (Sert, Jackson and Gourley, 1961-66), as restored in 2015.

Both are drawn here from the ground up; the generator only hands over their outlines (landmark_lawtower,
landmark_lawlibrary). Storey lines, tops and the library's roof come from the architects' published section,
scaled on the filed 265 ft, and from published photographs: refs/survey/realism/chapel-law-as-built.md says
which, and what is an ESTIMATE.

Plan frame of the pair: `a` metres east and `t` metres north along the tower (about 10 degrees off the map's).
xy() turns them into plan points.
"""
import math

from . import kit as K

G = None

CONC = "precast_b0aca0"               # concrete in large lifts, the colour of the tower's painted bays
LIBC = "precast_b0a895"                # the library's
RIB = "ribbed_bab5a8"                 # ribbed precast panels
PLAIN = {
    CONC: (176, 172, 160), LIBC: (176, 168, 149), RIB: (186, 181, 168),
    "law_edge_concrete": (160, 154, 141),        # sills, ledges, fins: a shade darker
    "law_vault_copper": (66, 74, 80),            # the library's curved roofs: dark ribbed metal
    "law_vault_edge_copper": (111, 148, 134),    # its verdigris edge
    "law_vault_rib_metal": (118, 130, 134),
    "law_dark_brick": (71, 64, 61),
    "law_window_frame": (43, 42, 41),
    "law_mast_metal": (185, 189, 192),
}
TOWER, LIBRARY = "way/485223499", "way/29936567"
BUILDINGS = {TOWER, LIBRARY}

LINES = [3.5, 6.3, 10.3, 14.1, 17.9, 21.7, 29.3] + [29.3 + 3.8 * k for k in range(1, 10)] + [67.4, 71.3]
SHOULDER, SLAB, SHAFT, CHIMNEY = 65.0, 72.0, 80.8, 83.1
SPLIT = 113.8, 120.6                  # t: the blank shaft between the three south bays and the seven north ones
REDSTONE = 134.6                      # t: as far north as the lower building stands against the west side
SLAB_IN = 114.0, 136.0                # t: how far the end slabs reach in over the shoulders (ESTIMATE)
MAST = 25.0                           # its length (ESTIMATE; 24 to 27 m in the photographs)


def xy(a, t):
    return .985 * a + .172 * t, -.172 * a + .985 * t


def at_(p):
    return .985 * p[0] - .172 * p[1], .172 * p[0] + .985 * p[1]


def finish(mesh, b, ctx, vols, top):
    pass                              # tower() and library() draw all three tiers


# ---- the tower -----------------------------------------------------------------------------------

def tower(mesh, b, ctx, vols):
    v = vols[0]
    v.style, v.tint = "concrete", "facade_0"
    ring = G.oriented(v.rings[0], True)
    near = lambda a, t: min(range(len(ring)), key=lambda i: math.dist(at_(ring[i]), (a, t)))
    i, j = near(13.7, 104.2), near(15.4, 114.1)               # the outline without the link: its corner filled in
    e = at_(ring[i])
    link = [ring[near(20.8, 104.4)], ring[near(20.8, 114.0)]]
    body = ring[:i + 1] + [xy(at_(ring[j])[0], e[1])] + ring[j + 1:] if i < j else None
    if body is None:                                          # the ring starts between them
        body = ring[j + 1:i + 1] + [xy(at_(ring[j])[0], e[1])]
    out = G.offset_ring(body, G.WALL_OUT)
    ctx.record(body, 0.0, SHOULDER)
    lit = _Lit(ctx, v)
    for p, q in zip(out, out[1:] + out[:1]):
        if math.dist(p, q) > .2:
            _side(mesh, ctx, lit, K.Wall(p, q))
    _tops(mesh, ctx, out)
    _link(mesh, ctx, body, link)
    return _mast(mesh, SHAFT + .4)


class _Lit:
    """Painted window bays and their lights after dark."""

    def __init__(self, ctx, v):
        self.ctx, self.v = ctx, v

    def bays(self, mesh, w, u0, u1, y0, y1, n, band):
        v0, v1 = G.band_v(band)
        a, b = w.at(u0), w.at(u1)
        mesh.wall(self.v.tint, a, b, y0, y1, (0.0, float(n), v0, v1))
        G.light_windows(self.ctx, self.v, band, a, b, y0, y1, n, w.n, floor=round(y0 / 3.8))


def _side(mesh, ctx, lit, w):
    """One wall of the tower, from the ground to the top of what stands on it."""
    (a0, t0), (a1, t1) = at_(w.a), at_(w.b)
    am, tm = (a0 + a1) / 2, (t0 + t1) / 2
    long_, dirn = w.L > 12, at_(w.n)
    east, north = dirn[0], dirn[1]
    if abs(north) > .7:
        slab = am > -1.5 and am < 12.5 and w.L > 12
        if slab:
            _end(mesh, ctx, lit, w, north > 0)
        else:
            low = -.2 if north > 0 or am > 10 else 18.0
            w.rect(mesh, CONC, 0, w.L, low, SHOULDER)
            side = .62 if (am < 0) == (north < 0) else w.L - .62       # the narrow light at the outer corner
            _corner_lights(mesh, w, side, 6.3 if low < 0 else 21.7, 63.5)
        return
    if w.L < 4:                                               # the sides of the end slabs
        w.rect(mesh, CONC, 0, w.L, -.2 if east > 0 or tm > 130 else 18.0, SLAB)
        front = w.L - .62 if (tm > 130) == (east > 0) else .62
        _corner_lights(mesh, w, front, 29.3, 71.3)
        return
    # the long sides: three bays, the blank shaft, seven bays; the west side stands behind its neighbour lower down
    band = G.B_SERT_TOWER_G
    u = lambda t: (t - t0) if east > 0 else (t0 - t)
    lo, hi = min(t0, t1), max(t0, t1)
    for s0, s1, n in ((lo, SPLIT[0], 3), (*SPLIT, 0), (max(lo, SPLIT[1]), hi, max(1, round((hi - max(lo, SPLIT[1])) / 3.2)))):
        s0, s1 = max(s0, lo), min(s1, hi)
        if s1 - s0 < .5:
            continue
        u0, u1 = sorted((u(s0), u(s1)))
        foot = -.2 if east > 0 or tm > 130 else 18.0
        if not n:
            w.rect(mesh, CONC, u0, u1, foot, SHOULDER)
            for y0, y1 in zip(LINES[1:], LINES[2:16]):
                if y0 > foot:
                    c = u0 + (u1 - u0) * (.36 if east > 0 else .3)
                    w.rect(mesh, "glass_dark", c - .4, c + .4, y0 + 1.1, y0 + 2.3, .03)
            continue
        w.rect(mesh, CONC, u0, u1, 63.5, SHOULDER)
        recess = east > 0 and s0 >= SPLIT[1] - .1
        for y0, y1 in zip(LINES[1:], LINES[2:16]):
            if y0 < foot - .2:
                continue
            if y0 == 21.7:
                if recess:
                    _terrace(mesh, ctx, w, u0, u1)
                else:
                    _tall(mesh, ctx, w, u0, u1, n)
                continue
            lit.bays(mesh, w, u0, u1, y0, y1, n, band)
            _bay_ledges(mesh, w, u0, u1, y0, n, foot < 0)     # (half of this row stands behind the neighbour's roof)
        if foot < 0:
            _ground(mesh, ctx, w, u0, u1, recess)
    if east < 0 and lo < 130 < hi:                            # past the neighbour the west wall comes down to the ground
        u0, u1 = sorted((u(max(lo, REDSTONE + .25)), u(hi)))
        w.rect(mesh, CONC, u1, u1 + .45, -.2, 18.1)
        for y0, y1 in zip(LINES[1:4], LINES[2:5]):
            lit.bays(mesh, w, u0, u1, y0, y1, 3, band)
            _bay_ledges(mesh, w, u0, u1, y0, 3)
        _ground(mesh, ctx, w, u0, u1, False)


def _corner_lights(mesh, w, u, y0, y1):
    for a, b in zip(LINES, LINES[1:]):
        if a >= y0 - .1 and b <= y1 + .1 and b - a < 5:
            w.rect(mesh, "glass_dark", u - .38, u + .38, a + .75, b - .3, .03)
            w.box(mesh.detail, "law_edge_concrete", u - .5, u + .5, a + .45, a + .75, 0, .2, "flrb")


def _bay_ledges(mesh, w, u0, u1, y0, n, near=True):
    """What stands out of a painted storey: a ledge over the floor line, a sill box and a fin at every panel."""
    w.box(mesh, "law_edge_concrete", u0, u1, y0 + .1, y0 + .42, 0, .16, "fb")
    p, far = (u1 - u0) / n, mesh.detail
    for k in range(n):
        c = u0 + p * (k + 92 / 128)
        w.box(far, "law_edge_concrete", c - .36, c + .36, y0 + .52, y0 + .82, 0, .5, "flrb")
        if near and y0 < 23:                                           # near the street: the window's frame and the panel's reveal
            m, g = mesh.close, K.Rect(u0 + p * (k + 14 / 128), u0 + p * (k + 66 / 128), y0 + 3.9 * 18 / 64, y0 + 3.9 * 48 / 64)
            K.frame(m, w, "law_window_frame", g.grow(.07), g, .1, returns="io")
            for yy in (g.y0 + g.h * .68,):
                w.box(m, "law_window_frame", g.u0, g.u1, yy - .04, yy + .04, 0, .09, "ftb")
            w.box(m, "law_window_frame", g.u - .035, g.u + .035, g.y0, g.y1, 0, .09, "flr")
            for s in (-1, 1):
                w.box(m, "law_edge_concrete", c + s * .36 - .05, c + s * .36 + .05, y0 + .82, y0 + 3.2, 0, .3, "flr")


def _tall(mesh, ctx, w, u0, u1, n):
    """The two storeys drawn as one: tall windows between concrete fins, a solid panel under each."""
    y0, y1 = LINES[5], LINES[6]
    w.rect(mesh, CONC, u0, u1, y0, y1)
    p = (u1 - u0) / n
    for k in range(n):
        r = K.Rect(u0 + p * k + .55, u0 + p * (k + 1) - .3, y0 + 2.6, y1 - .5)
        w.rect(mesh, "glass_dark", r.u0, r.u1, r.y0, r.y1, .03)
        w.box(mesh, "law_edge_concrete", r.u0 - .45, r.u0 - .15, y0 + .5, r.y1, 0, .45, "flrb")
        w.box(mesh.detail, "law_window_frame", r.u - .04, r.u + .04, r.y0, r.y1, 0, .1, "flr")
        w.box(mesh.detail, "law_window_frame", r.u0, r.u1, r.y0 + 2.9, r.y0 + 3.0, 0, .1, "fb")
        if k == 1:
            K.glow(ctx, w, r.grow(-.1), .05, "lit_cool", 16.4, 21.5)


def _terrace(mesh, ctx, w, u0, u1):
    """The open storey under the north part: a deck behind a parapet, glass and ribbed panels set back."""
    y0, y1, deep = LINES[5], LINES[6], 2.4
    g = w.out(-deep)
    mid = u0 + (u1 - u0) * .47
    w.rect(mesh, CONC, u0, u1, y0, y0 + 1.3)
    w.rect(mesh, CONC, u0, u1, y1 - .9, y1)
    K.Wall(w.at(u1), w.at(u0)).out(-.3).rect(mesh, CONC, 0, u1 - u0, y0, y0 + 1.3)
    for y, up, o0, o1 in ((y0 + .1, 1, -deep, 0), (y1 - .9, 0, -deep, 0), (y0 + 1.3, 1, -.3, 0)):
        q = [(u0, y, o1), (u1, y, o1), (u1, y, o0), (u0, y, o0)]
        w.face(mesh, "law_edge_concrete", q if up else q[::-1])
    for u, s in ((u0, 1), (u1, -1)):
        q = [(u, y0, 0), (u, y0, -deep), (u, y1 - .9, -deep), (u, y1 - .9, 0)]
        w.face(mesh, CONC, q if s > 0 else q[::-1])
    g.rect(mesh, CONC, u0, mid, y0, y1)
    g.rect(mesh, RIB, mid, u1, y0, y1)
    for a, b in ((y0 + 1.0, y0 + 2.2), (y0 + 3.4, y1 - 1.2)):
        g.rect(mesh, "glass_dark", u0 + 1.0, mid - .8, a, b, .03)
        for k in range(1, 6):
            u = u0 + 1.0 + (mid - .8 - u0 - 1.0) * k / 6
            g.box(mesh.detail, "law_window_frame", u - .04, u + .04, a, b, 0, .1, "flr")
    K.glow(ctx, g, K.Rect(u0 + 1.2, mid - 1.0, y0 + 3.5, y1 - 1.3), .05, "lit_warm", 16.4, 23.2)
    w.box(mesh, "law_edge_concrete", u0, u1, y1 - .95, y1 - .5, 0, .5, "flrb")


def _ground(mesh, ctx, w, u0, u1, open_):
    """The two lowest storeys: glass between concrete piers with the plain portal of the entrance, and blank
    concrete with a few small windows where the library stands close."""
    y1 = LINES[1]
    w.rect(mesh, CONC, u0, u1, -.2, y1)
    if not open_:
        for k in range(3):
            c = u0 + (u1 - u0) * (.25 + .28 * k)
            w.rect(mesh, "glass_dark", c - .3, c + .3, 4.1, 5.1, .03)
        return
    L, m = u1 - u0, mesh.detail
    for a, b, n in ((.05, .5, 6), (.66, .97, 4)):
        r = K.Rect(u0 + L * a, u0 + L * b, .25, 5.7)
        w.rect(mesh, "glass_dark", r.u0, r.u1, r.y0, r.y1, .03)
        for k in range(n + 1):
            u = r.u0 + r.w * k / n
            w.box(m, "law_window_frame", u - .05, u + .05, r.y0, r.y1, 0, .14, "flr")
        for y in (2.55, r.y1 - .06, r.y0):
            w.box(m, "law_window_frame", r.u0, r.u1, y, y + .1, 0, .13, "ftb")
        K.glow(ctx, w, K.Rect(r.u0 + .1, r.u1 - .1, 2.75, 5.5), .05, "lit_warm", 15.6, 25.0)
        K.glow(ctx, w, K.Rect(r.u0 + .1, r.u1 - .1, .4, 2.45), .05, "lit_warm", 15.6, 25.0)
    c, h = u0 + L * .275, 2.95                                # the portal: a concrete frame, its lintel left blank
    for s in (-1, 1):
        w.box(mesh, "law_edge_concrete", c + s * 2.35 - .14, c + s * 2.35 + .14, 0, h, 0, .9, "flrk")
    w.box(mesh, "law_edge_concrete", c - 2.49, c + 2.49, h, h + .45, 0, .9, "flrtbk")
    for k in range(7):                                        # three pairs of doors
        u = c - 2.2 + 4.4 * k / 6
        w.box(mesh.close, "law_window_frame", u - .045, u + .045, 0, 2.5, .03, .16, "flr")
    w.box(mesh.close, "law_window_frame", c - 2.2, c + 2.2, 2.4, 2.5, .03, .16, "fb")
    for u in (c + 4.4 / 3 * k + s * .12 for k in (-1, 0, 1) for s in (-1, 1)):
        w.box(mesh.close, "law_mast_metal", u - .015, u + .015, .9, 1.4, .16, .21, "flrtb")
    w.box(mesh, "law_edge_concrete", u0, u1, y1 - .45, y1 + .1, 0, .45, "flrtb")


def _end(mesh, ctx, lit, w, north):
    """An end slab's face: four bays with red panels to the top, blank ribbed panels in the double storey."""
    band, L = G.B_SERT_TOWER, w.L
    y0, y1 = LINES[5], LINES[6]
    if north:
        w.rect(mesh, CONC, 0, L, -.2, LINES[1])
        for a, b in zip(LINES[1:5], LINES[2:6]):
            lit.bays(mesh, w, 0, L, a, b, 4, band)
            _bay_ledges(mesh, w, 0, L, a, 4)
        w.rect(mesh, RIB, 0, L, y0, y1)
        w.box(mesh, "law_edge_concrete", 0, L, y0 - .1, y0 + .9, 0, .5, "flrtb")
        w.rect(mesh, "glass_dark", .8, L * .62, y0 + 1.6, y0 + 3.6, .03)
    else:                                                     # the building in front is 19 m high
        w.rect(mesh, RIB, 0, L, 18.0, y1)
        w.rect(mesh, "glass_dark", .5, L - .5, 19.6, 21.2, .03)
        w.box(mesh, "law_edge_concrete", 0, L, 21.4, 21.75, 0, .2, "ftb")
        w.box(mesh, "law_edge_concrete", 0, L, 25.3, 25.65, 0, .2, "ftb")
        for y in (22.0, 25.9):                                # small boxes under the blank panels
            for f in (.09, .19, .47, .57, .82):
                w.box(mesh, "law_edge_concrete", L * f - .45, L * f + .45, y, y + .55, 0, .7, "flrtb")
        for a, b in ((19.6, 21.2), (22.4, 25.1), (26.2, 29.0)):
            w.rect(mesh, "glass_dark", L - .95, L - .2, a, b, .035)
    for a, b in zip(LINES[6:], LINES[7:]):
        lit.bays(mesh, w, 0, L, a, b, 4, band)
        _bay_ledges(mesh, w, 0, L, a, 4)
    w.rect(mesh, CONC, 0, L, 71.3, SLAB)
    if north:                                                 # dark louvres in the top row
        w.rect(mesh, "kit_dark", .3, L - .3, 68.1, 70.6, .05)
        for k in range(1, 6):
            w.box(mesh.detail, "law_window_frame", .3, L - .3, 68.1 + .42 * k, 68.2 + .42 * k, .05, .14, "fb")
    else:                                                     # a dark metal sunshade over the top row
        for o in (.35, .75, 1.15):
            w.box(mesh, "law_window_frame", 0, L, 70.85, 71.0, o - .13, o + .13, "ftbk")
        for y in (70.35, 70.6, 71.15):
            w.box(mesh.detail, "law_window_frame", 0, L, y, y + .06, .95, 1.25, "ftbk")
        for k in range(5):
            w.box(mesh.detail, "law_window_frame", L * k / 4 - .05 * (k == 4), L * k / 4 + .05, 70.3, 71.25, 0, 1.25, "flrb")


def _block(mesh, ctx, a0, a1, t0, t1, y0, y1, skip=()):
    """A block over the roofs with its flat roof behind a low parapet, skip: sides drawn elsewhere (s e n w)."""
    q = [xy(a0, t0), xy(a1, t0), xy(a1, t1), xy(a0, t1)]
    walls = dict(zip("senw", (K.Wall(q[k], q[(k + 1) % 4], tops=True) for k in range(4))))
    for k, w in walls.items():
        if k not in skip:
            w.rect(mesh, CONC, 0, w.L, y0, y1)
    mesh.flat("roof_gravel", [q], y1 - .5, True)
    _parapet(mesh, q, y1, .5)
    ctx.record(q, y0, y1)
    return walls


def _parapet(mesh, ring, y, h, thick=.3):
    inner = G.offset_ring(ring, -thick)
    for i in range(len(ring)):
        j = (i + 1) % len(ring)
        P = lambda p, h_: (p[0], h_, -p[1])
        mesh.face(CONC, [P(ring[i], y), P(ring[j], y), P(inner[j], y), P(inner[i], y)])
        mesh.face(CONC, [P(inner[j], y - h), P(inner[i], y - h), P(inner[i], y), P(inner[j], y)])


def _tops(mesh, ctx, out):
    mesh.flat("roof_gravel", [out], SHOULDER - 1.0, True)
    _parapet(mesh, out, SHOULDER, 1.0)
    P = [at_(p) for p in out]
    slab = [p for p in P if p[1] < 103]
    a0, a1, t0 = min(p[0] for p in slab), max(p[0] for p in slab), sum(p[1] for p in slab) / len(slab)
    north = [p for p in P if p[1] > 144.5]
    b0, b1, t1 = min(p[0] for p in north), max(p[0] for p in north), sum(p[1] for p in north) / len(north)
    _block(mesh, ctx, a0, a1, t0, SLAB_IN[0], SHOULDER, SLAB, "s")
    _block(mesh, ctx, b0, b1, SLAB_IN[1], t1, SHOULDER, SLAB, "n")
    s = _block(mesh, ctx, -3.0, 13.9, SPLIT[0] + .1, SPLIT[1] + .4, SHOULDER - 1, SHAFT)
    for y in (67.6, 71.4):
        s["e"].rect(mesh, "glass_dark", 2.0, 2.8, y, y + 1.2, .03)
    for u in (4.2, 8.6):                                      # dark openings high on the side towards the river
        r = K.Rect(u - 1.4, u + 1.4, 74.9, 78.6)
        s["n"].rect(mesh, "kit_dark", r.u0, r.u1, r.y0, r.y1, .03)
        for k in range(1, 7):
            s["n"].box(mesh.detail, "law_window_frame", r.u0, r.u1, r.y0 + .53 * k - .05, r.y0 + .53 * k + .05, .03, .12, "fb")
    p = K.at_point(xy(-4.35, 117.2), (.985, -.172), tops=True)      # the round chimney on the west side
    K.lathe(mesh, p, (0, 18.0, 0), [(1.2, 0), (1.2, CHIMNEY - 18.8), (1.34, CHIMNEY - 18.7), (1.34, CHIMNEY - 18.0), (.9, CHIMNEY - 18.0), (0, CHIMNEY - 18.3)],
            CONC, sides=12, back=True, caps=False)
    ctx.record(G.oriented([p.at(1.2 * math.cos(k * math.pi / 4), 1.2 * math.sin(k * math.pi / 4)) for k in range(8)], True), 18.0, CHIMNEY)
    for a, t, da, dt, h in ((3.0, 126.0, 2.4, 1.6, 2.0), (9.5, 129.0, 1.4, 2.2, 1.5)):         # plant on the north roof
        mesh.box("mech", xy(a, t), (.985, -.172), da, dt, SHOULDER - 1, SHOULDER - 1 + h, top_mat="roof_metal")


def _mast(mesh, y):
    """The guyed lattice mast on the shaft, three-sided, with arms, and a few whip aerials. Returns its top."""
    p = K.at_point(xy(8.0, 117.2), (.985, -.172), tops=True)
    r, n = .36, 16
    leg = [(r * math.cos(math.radians(90 + 120 * k)), r * math.sin(math.radians(90 + 120 * k))) for k in range(3)]
    tri = K.round_section(.05, 3)
    y -= .9
    for x, o in leg:
        K.tube(mesh, p, [(x, y, o), (x, y + MAST, o)], tri, "law_mast_metal", caps=False)
    for k in range(n):
        ya, yb = y + MAST * k / n, y + MAST * (k + 1) / n
        for i in range(3):
            (x0, o0), (x1, o1) = leg[i], leg[(i + 1) % 3]
            K.tube(mesh, p, [(x0, ya, o0), (x1, yb, o1)] if k % 2 else [(x1, ya, o1), (x0, yb, o0)], K.round_section(.03, 3), "law_mast_metal", caps=False)
    for k in range(5):
        h = y + MAST * (.42 + .14 * k)
        K.tube(mesh.detail, p, [(-1.0 if k % 2 else -.3, h, 0), (.3 if k % 2 else 1.0, h, 0)], K.round_section(.05, 4), "law_mast_metal")
    for x, o in ((-9.5, -3.0), (5.4, -3.0), (5.4, 3.0), (-9.5, 3.0)):
        K.tube(mesh, p, [(x, y + .5, o), (x * .02, y + MAST * .72, o * .05)], K.round_section(.025, 3), "law_mast_metal", caps=False)
    for x, o, h in ((-6.5, 2.4, 4.6), (-3.2, -2.6, 3.4), (3.6, 2.2, 5.2), (4.6, -2.4, 3.0)):
        K.tube(mesh, p, [(x, y, o), (x, y + h, o)], K.round_section(.05, 3), "law_mast_metal")
    return y + MAST


def _link(mesh, ctx, body, far):
    """The link to the library over an open passage: a glazed floor that stands back, and over it a floor of
    narrow lights between concrete fins (published photograph from the north; the section shows both floors)."""
    a0, (a1, t0), t1 = at_(min(body, key=lambda p: math.dist(at_(p), (15.4, 114.1))))[0], at_(far[0]), at_(far[1])[1]
    y0, ym, y1 = 3.3, 6.5, 10.2
    inn = 1.6                                                 # how far the lower floor stands back (ESTIMATE)
    box = lambda a, b: [xy(a0, a), xy(a1 + .1, a), xy(a1 + .1, b), xy(a0, b)]
    q, g = box(t0, t1), box(t0 + inn, t1 - inn)
    mesh.flat("law_edge_concrete", [g], y0, False)
    for a, b in ((t0, t0 + inn), (t1 - inn, t1)):
        mesh.flat("law_edge_concrete", [box(a, b)], ym, False)
    mesh.flat("roof_gravel", [q], y1, True)
    ctx.record(q, y0, y1)
    for w in (K.Wall(g[0], g[1], tops=True), K.Wall(g[2], g[3], tops=True)):
        w.rect(mesh, "glass_dark", 0, w.L, y0, ym)
        w.box(mesh, "law_edge_concrete", 0, w.L, y0, y0 + .55, 0, .06, "ftb")
        for k in range(6):
            u = min(max(w.L * k / 5, .05), w.L - .05)
            w.box(mesh.detail, "law_window_frame", u - .05, u + .05, y0 + .55, ym, 0, .1, "flr")
        K.glow(ctx, w, K.Rect(.2, w.L - .2, y0 + .75, ym - .15), .05, "lit_warm", 15.6, 24.5)
    for w in (K.Wall(q[0], q[1], tops=True), K.Wall(q[2], q[3], tops=True)):
        w.rect(mesh, CONC, 0, w.L, ym, y1 + .25)
        w.rect(mesh, "glass_dark", .15, w.L - .15, ym + .6, y1 - .55, .03)
        K.Wall(w.b, w.a, tops=True).rect(mesh, CONC, 0, w.L, y1, y1 + .25)
        w.face(mesh, CONC, [(0, y1 + .25, 0), (w.L, y1 + .25, 0), (w.L, y1 + .25, -.12), (0, y1 + .25, -.12)])
        n = 9
        for k in range(n + 1):
            u = .15 + (w.L - .3) * k / n
            w.box(mesh.detail, "law_edge_concrete", u - .06, u + .06, ym + .45, y1 - .45, 0, .22, "flrtb")
        K.glow(ctx, w, K.Rect(.3, w.L - .3, ym + .7, y1 - .65), .05, "lit_warm", 15.6, 24.5)


# ---- the library ---------------------------------------------------------------------------------

ROOF, EAVE, VAULT = 10.5, .6, 14.4                          # flat roof, depth of its concrete edge, top of the monitors
MID = 6.3                                                   # floor of the reading floor: it stands out over everything below
MONITORS, PITCH, DEEP = 4, 9.6, 5.0                         # how many, from the south; pitch and depth are ESTIMATES
EAST_IN, NORTH_IN = 2.5, 2.5                                # how far the storeys below stand back: on the east side the ground
#                                                             storey (the section 3.1, the site plan 2.2), to the north both
NOTCH = 3.2, 10.1                                           # the open corner beside the link: from the west and the north side
CURVE = [(DEEP * (1 - math.cos(math.pi / 2 * k / 7)), (VAULT - ROOF - .25) * math.sin(math.pi / 2 * k / 7)) for k in range(8)]


def library(mesh, b, ctx, vols):
    v = vols[0]
    ring = G.oriented(v.rings[0], True)
    near = lambda a, t: ring[min(range(len(ring)), key=lambda i: math.dist(at_(ring[i]), (a, t)))]
    c = G.offset_ring([near(20.9, 85.3), near(43.4, 85.3), near(43.2, 123.9), near(20.8, 123.6)], G.WALL_OUT)
    s, e, n, w = (K.Wall(c[k], c[(k + 1) % 4], tops=True) for k in range(4))
    W, L = s.L, e.L
    P = lambda x, y: (c[0][0] + (c[1][0] - c[0][0]) * x / W + (c[3][0] - c[0][0]) * y / L, c[0][1] + (c[1][1] - c[0][1]) * x / W + (c[3][1] - c[0][1]) * y / L)
    nx, ny, yn = NOTCH[0], L - NOTCH[1], L - NORTH_IN
    # the plan's corners: what stands under the reading floor (x from the west, y from the south wall)
    low = [P(*q) for q in ((0, 0), (W - EAST_IN, 0), (W - EAST_IN, yn), (nx, yn), (nx, ny), (0, ny))]
    mid = [P(*q) for q in ((0, 0), (W, 0), (W, yn), (nx, yn), (nx, ny), (0, ny))]
    # what stops the player: only what stands on the ground; the storeys over the open recesses from their own height up
    ctx.record(G.offset_ring(G.oriented(low, True), -G.WALL_OUT), 0.0, MID)
    ctx.record(G.offset_ring(G.oriented(mid, True), -G.WALL_OUT), 3.5, MID)
    ctx.record(ring, MID, ROOF)
    mesh.flat("law_edge_concrete", [[P(W - EAST_IN, 0), P(W, 0), P(W, yn), P(W - EAST_IN, yn)]], 3.5, False)
    mesh.flat("law_edge_concrete", [[P(0, yn), P(W, yn), P(W, L), P(0, L)]], MID, False)
    mesh.flat("law_edge_concrete", [[P(0, ny), P(nx, ny), P(nx, yn), P(0, yn)]], MID, False)
    G_, M_ = ([K.Wall(q[k], q[(k + 1) % 6], tops=True) for k in range(6)] for q in (low, mid))
    _brick_storey(mesh, G_[0], door=2)
    _brick_storey(mesh, G_[1], every=2, door=5)
    _brick_storey(mesh, G_[5])
    _band_storey(mesh, ctx, M_[0], corner=True)
    _band_storey(mesh, ctx, M_[1])
    _band_storey(mesh, ctx, M_[5], upto=lambda t: t < 104)        # (the link stands before the rest)
    M_[1].box(mesh, "law_edge_concrete", 0, M_[1].L, 3.5, 3.85, 0, .12, "ftb")
    _hall(mesh, ctx, G_[2], M_[2])
    _notch(mesh, G_[3], G_[4])
    for x in (s, e, n, w):
        _reading_floor(mesh, ctx, x, x is s, x is w, x is n)
    # the ribs under the overhangs
    m, r = mesh.close, 1.6
    g = G_[1]
    for k in range(1, int(g.L / r)):
        g.box(m, "law_edge_concrete", r * k - .08, r * k + .08, 3.2, 3.5, 0, EAST_IN - .05, "lrb")
    g = K.Wall(P(W, yn), P(0, yn), tops=True)
    for k in range(1, int(W / 1.1)):
        g.box(mesh.detail, "law_edge_concrete", 1.1 * k - .1, 1.1 * k + .1, MID - .4, MID, 0, NORTH_IN - .3, "lrb")
    n.box(mesh, "law_edge_concrete", 0, W, MID - .4, MID, -.3, 0, "flrkb")
    mesh.flat("roof_gravel", [c], ROOF, True)
    for k in range(MONITORS):
        _monitor(mesh, ctx, w, e, PITCH * k + .1, c, k)
    return VAULT


def _brick_storey(mesh, w, every=1, door=None):
    """The ground storey on three sides: dark brick between concrete."""
    w.rect(mesh, LIBC, 0, w.L, -.2, 3.5)
    n = max(3, round(w.L / 3.2))
    p = w.L / n
    for k in range(n):
        if k == door:
            K.door(mesh.close, w, p * (k + .5), 0, width=1.0, style="flush", mat="law_window_frame", frame_mat="law_window_frame")
            w.rect(mesh, "law_window_frame", p * (k + .5) - .6, p * (k + .5) + .6, 0, 2.2, .02)
        elif k % every == 0:
            w.rect(mesh, "law_dark_brick", p * k + .08, p * (k + 1) - .08, 0, 2.75, .02)


def _band_storey(mesh, ctx, w, corner=False, upto=lambda t: True):
    """The first floor on three sides: a band of windows between upright concrete fins."""
    m, far = mesh.close, mesh.detail
    w.rect(mesh, LIBC, 0, w.L, 3.5, MID)
    n = max(3, round(w.L / 3.2))
    p = w.L / n
    for k in range(n):
        if not upto(at_(w.at(p * k))[1]) or not upto(at_(w.at(p * (k + 1)))[1]):
            continue
        r = K.Rect(p * k + .3, p * (k + 1) - .3, 4.2, 6.1)
        if corner and k == 0:
            r = K.Rect(.05, r.u1, 3.95, 6.1)                # the glazed corner
        w.rect(mesh, "glass_dark", r.u0, r.u1, r.y0, r.y1, .03)
        a = p * k + .14 * (k == 0)
        w.box(far, "law_edge_concrete", a - .14, a + .14, 3.95, 6.75, 0, .42, "flr")
        w.box(m, "law_edge_concrete", a - .14, a + .14, 3.95, 6.75, 0, .42, "tb")
        w.box(m, "law_window_frame", r.u0, r.u1, r.y0 + .62, r.y0 + .69, 0, .09, "ftb")
        w.box(far, "law_window_frame", r.u - .04, r.u + .04, r.y0, r.y1, 0, .1, "flr")
        K.frame(m, w, "law_window_frame", r, r.grow(-.07), .1, returns="i")
        if k % 4 != 1:
            K.glow(ctx, w, r.grow(-.12), .05, "lit_neutral", 15.4, 24.5 + .4 * (k % 3))


def _hall(mesh, ctx, g, w):
    """The north front below the reading floor: one tall glass wall between dark posts under the overhang, with
    a transom over the doors and concrete at both ends (published photograph from the tower's forecourt).
    g: the ground storey's wall, w: the same line from the outer east wall."""
    off = w.L - g.L                                           # (the storey over the east recess stands out that far)
    w.rect(mesh, LIBC, 0, off, 3.5, MID)
    g.rect(mesh, LIBC, 0, g.L, -.2, MID)
    r = K.Rect(1.2, g.L - .5, .08, MID - .3)
    g.rect(mesh, "glass_dark", r.u0, r.u1, r.y0, r.y1, .03)
    n = 9
    p = r.w / n
    for k in range(n + 1):
        u = r.u0 + p * k
        g.box(mesh, "law_window_frame", u - .07, u + .07, 0, r.y1, 0, .2, "flr")
    g.box(mesh, "law_window_frame", r.u0, r.u1, 2.45, 2.7, 0, .16, "ftb")
    g.box(mesh.close, "law_window_frame", r.u0, r.u1, 0, .12, 0, .12, "ft")
    u = r.u0 + p * 6.5                                        # the pair of doors, where the site plan has the gap
    g.rect(mesh.close, "law_window_frame", u - 1.0, u + 1.0, .02, 2.4, .035)
    K.door(mesh.close, g.out(.035), u, 0, width=.92, height=2.25, leaves=2, style="glazed", mat="law_window_frame", frame_mat="law_window_frame", handle="pull", metal="law_mast_metal")
    for a, e in ((0, 3), (3, 6), (7, 9)):
        K.glow(ctx, g, K.Rect(r.u0 + p * a + .15, r.u0 + p * e - .15, 2.85, r.y1 - .15), .05, "lit_warm", 15.6, 25.0)
        if e <= 6:
            K.glow(ctx, g, K.Rect(r.u0 + p * a + .15, r.u0 + p * e - .15, .25, 2.35), .05, "lit_warm", 15.6, 25.0)


def _notch(mesh, side, back):
    """The open corner beside the passage: brick with glass over it to the west, a concrete pier to the north."""
    back.rect(mesh, LIBC, 0, back.L, -.2, MID)
    side.rect(mesh, LIBC, 0, side.L, -.2, MID)
    side.rect(mesh, "law_dark_brick", .3, side.L - .3, 0, 2.4, .02)
    side.rect(mesh, "glass_dark", .3, side.L - .3, 2.7, MID - .4, .03)
    side.box(mesh, "law_edge_concrete", 0, side.L, 2.4, 2.7, 0, .12, "ftb")
    for k in range(4):
        u = .3 + (side.L - .6) * k / 3
        side.box(mesh.detail, "law_window_frame", u - .05, u + .05, 2.7, MID - .4, 0, .12, "flr")


def _reading_floor(mesh, ctx, w, south, west, north):
    """The upper storey: to the north a row of large windows between fins that hang below their sills, on the
    other sides plain concrete with a few large windows, one behind the end of every monitor."""
    m, far = mesh.close, mesh.detail
    w.rect(mesh, LIBC, 0, w.L, MID, ROOF)
    rs = []
    if north:
        n = 7
        p = w.L / n
        rs = [K.Rect(p * k + .3, p * (k + 1) - .3, 7.5, 9.95) for k in range(n)]
        for k in range(n + 1):
            u = min(max(p * k, .16), w.L - .16)
            w.box(far, "law_edge_concrete", u - .15, u + .15, 6.95, 10.1, 0, .5, "flrtb")
    elif not south:
        for k in range(MONITORS):
            c = PITCH * k + (DEEP + PITCH) / 2 + .3
            if c + 1.6 > w.L or west and k == 2:              # (the link stands before that one)
                continue
            u = w.L - c if west else c
            rs.append(K.Rect(u - 1.5, u + 1.5, 7.3, 9.7))
    for k, r in enumerate(rs):
        w.rect(mesh, "glass_dark", r.u0, r.u1, r.y0, r.y1, .03)
        for f in (.33, .67):
            w.box(far, "law_window_frame", r.u0 + r.w * f - .04, r.u0 + r.w * f + .04, r.y0, r.y1, 0, .1, "flr")
        w.box(far, "law_window_frame", r.u0, r.u1, r.y0 + .8, r.y0 + .88, 0, .1, "fb")
        K.frame(m, w, "law_window_frame", r, r.grow(-.07), .1, returns="i")
        if not north:
            w.box(m, "law_edge_concrete", r.u0 - .2, r.u1 + .2, r.y0 - .25, r.y0, 0, .22, "flrtb")
        if not north or k % 3 != 1:
            K.glow(ctx, w, r.grow(-.12), .05, "lit_neutral", 15.4, 25.2)


def _monitor(mesh, ctx, west, east, s0, c, k):
    """One of the long roof lights: glass to the north, ribbed metal curving down to the south, blank concrete
    ends level with the walls. s0: where its foot stands, metres from the south wall."""
    a, b = west.at(west.L - s0), east.at(s0)                  # west and east foot of the curve
    f = K.Wall(a, b, tops=True)                               # u from the west, o to the south
    L, deep = f.L, DEEP
    pts = [(-s, ROOF + .25 + h) for s, h in CURVE]
    for (o0, y0), (o1, y1) in zip(pts, pts[1:]):
        f.face(mesh, "law_vault_copper", [(.3, y0, o0), (L - .3, y0, o0), (L - .3, y1, o1), (.3, y1, o1)])
    f.box(mesh, "law_edge_concrete", 0, L, ROOF - EAVE, ROOF + .25, -.02, .28 if k == 0 else .05, "flrtb")
    f.box(mesh, "law_vault_edge_copper", .3, L - .3, ROOF + .25, ROOF + .36, -.05, .06, "ft")
    for u, sg in ((0, -1), (L, 1)):                           # the concrete ends, a hand higher than the metal
        P = [(0, ROOF)] + [(o, y + .12) for o, y in pts] + [(-deep - .1, VAULT - .02), (-deep - .1, ROOF)]
        for uu, d in ((u, sg), (u - sg * .3, -sg)):
            q = [(uu, y, o) for o, y in P]
            f.face(mesh, LIBC, q if d < 0 else q[::-1])
        for (o0, y0), (o1, y1) in zip(P, P[1:-1]):
            x0, x1 = sorted((u, u - sg * .3))
            f.face(mesh, "law_edge_concrete", [(x0, y0, o0), (x1, y0, o0), (x1, y1, o1), (x0, y1, o1)])
    g = K.Wall(f.at(L, -deep), f.at(0, -deep), tops=True)
    g.rect(mesh, "glass_dark", .3, L - .3, ROOF, VAULT - .2)
    g.box(mesh, "law_edge_concrete", 0, L, VAULT - .3, VAULT, -.02, .1, "flrtb")
    n = 14
    for i in range(n + 1):
        u = .3 + (L - .6) * i / n
        g.box(mesh.close if i % 2 else mesh.detail, "law_window_frame", u - .05, u + .05, ROOF, VAULT - .3, 0, .1, "flr")
    g.box(mesh.detail, "law_window_frame", .3, L - .3, ROOF + 1.7, ROOF + 1.8, 0, .1, "fb")
    K.glow(ctx, g, K.Rect(.5, L - .5, ROOF + .3, VAULT - .5), .05, "lit_neutral", 15.4, 25.0)
    ribs = 30 if k < 2 else 15                                # the ribs of the metal; the two hidden from the street get fewer
    way = [pts[0], pts[2], pts[4], pts[7]]
    for i in range(1, ribs):
        u = .3 + (L - .6) * i / ribs
        for (o0, y0), (o1, y1) in zip(way, way[1:]):
            q = [(u - .045, y0 + .07, o0 + .06), (u + .045, y0 + .07, o0 + .06), (u + .045, y1 + .07, o1 + .03), (u - .045, y1 + .07, o1 + .03)]
            f.face(mesh.close, "law_vault_rib_metal", q)
    ctx.record([f.at(0, 0), f.at(L, 0), f.at(L, -deep), f.at(0, -deep)], ROOF, VAULT)
