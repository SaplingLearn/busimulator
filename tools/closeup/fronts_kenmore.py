"""Bare fronts between Kenmore Square and The Towers: Kilachand Hall, The Towers, the hotel turned dormitory at 575
Commonwealth Avenue with the low classroom building beside it, 580 Commonwealth Avenue, the bank on the wedge, the
corner of the student services building, and the backs and corners of the small ones on Beacon Street.
What ordinary walls get along the ground (pipes, meters, lamps) is bare_walls.py's, after this module: nothing here repeats it.

Photographs (for looking only) showed that five of them wore the wrong clothes; those are dressed anew here from finish():
what the generator hung on the walls goes first (clean, strip), so the detail tier does not grow. Outlines, heights and
roofs stay. Every size is an ESTIMATE by eye. What was seen, where, and what stays open: refs/survey/bare-fronts-kenmore.md.
No names, numbers or signs; a panel that carries lettering in reality is left blank.
"""
import types

from . import kit as K, fronts_kit as F, kenmore_front as KF
from .kenmore_front import Front, holes, sash
from .kenmore import night, plain_windows

G = None

KIL, TOWERS, HOJO, KCB, S580, BANK, YAW = ("way/" + n for n in "29863053 242272535 316156067 316156068 29952155 29802508 316156069".split())
B655, RALEIGH, BUCK = ("way/" + n for n in "485214628 485214630 286531247".split())
OUT = 0.3                                            # the walls stand this far outside the map's outline, as everywhere

_COLOURS = """trim_stone_d6ccb6 brick_a9583f panel_dcdcd6 trim_concrete_a9a69c rockface_948d7e trim_concrete_c6c2b6 ribbed_a9a294 trim_concrete_d4d1c8
    stucco_dcc9b4 painted_3b3a37 painted_26282a ashlar_large_d3cec2 metal_8a9a96 panel_dddbd3 brick_8c4a3a clapboard_6b7074 seam_62676b brick_aa7452
    painted_33373a metal_6f9a83 painted_dfe3e2 stucco_ceb99f""".split()
PLAIN = {n: tuple(int(n[-6:][k:k + 2], 16) for k in (0, 2, 4)) for n in _COLOURS}
PLAIN["glass_frosted"] = (176, 194, 192)
STONE, TOWER_BRICK, WHITE, POST, FIELD = _COLOURS[0], _COLOURS[1], _COLOURS[2], _COLOURS[3], _COLOURS[4]
GRID, RIBS, BEAM = _COLOURS[5], _COLOURS[6], _COLOURS[7]
STUCCO, DARK, FRAME = _COLOURS[8], _COLOURS[9], _COLOURS[10]
PALE, TEAL, PRECAST = _COLOURS[11], _COLOURS[12], _COLOURS[13]
DRUM, BOARDS, ZINC, ORANGE, YFRAME = _COLOURS[14:19]
VERDIGRIS, SASHWHITE = _COLOURS[19], _COLOURS[20]


def finish(mesh, b, ctx, vols, top):
    T = types.SimpleNamespace(mesh=mesh, far=mesh.detail, m=mesh.close, ctx=ctx, b=b, v=vols[0])
    DO[b.ref](T, vols, top)
    if b.ref in NEAR:
        slivers_near(T, NEAR[b.ref], min(v.top for v in vols))


# ---- shared ------------------------------------------------------------------------------------------

def ring_of(v, d=OUT):
    raw = v.rings[0]
    return G.offset_ring_var(raw, [d] * len(raw))


def side(v, i, d=OUT):
    r = ring_of(v, d)
    return K.Wall(r[i % len(r)], r[(i + 1) % len(r)])


def front(w):
    return Front([w.a, w.b])


def strip(T, w, y0=-9.0, y1=99.0, back=.2, proud=1.0, keep=lambda mat: False, tiers=("main", "detail")):
    """Take what the generator drew on the Wall w between two heights: the wall itself, frames, sills, doors, lights."""
    def test(mat, pts):
        u0, u1, a, z, o0, o1 = K.on(w, pts)
        return -back < o0 and o1 < proud and -.45 < u0 and u1 < w.L + .45 and y0 - .03 < a and z < y1 + .03 and not keep(mat)
    for t in tiers:
        K.take(T.mesh, T.ctx, test, t)
    K.clear_lit(T.ctx, w, K.Rect(-.1, w.L + .1, y0, y1))


def recolour(T, names, tiers=("main", "detail", "close")):
    """The same faces in other plain materials: {old: new}."""
    for t in tiers:
        K.take(T.mesh, T.ctx, lambda mat, pts: mat in names, t, lambda m, mat, pts, uvs: m.face(names[mat], pts))


def repaint(T, v, w, y0, y1, band, mat=None, bays=None, o=0.0, floor=1, light=True):
    """Another painted band of the atlas on the storeys of w between two heights; no triangle more."""
    todo = []

    def to(m, was, pts, uvs):
        u0, u1, a, z, _, _ = K.on(w, pts)
        todo.append((was, u0, u1, a, z))
    K.take(T.mesh, T.ctx, lambda m, pts: m in G.TEXTURED and (lambda q: abs(q[4]) < .03 and abs(q[5]) < .03 and q[0] > -.03 and q[1] < w.L + .03 and q[2] > y0 - .03 and q[3] < y1 + .03)(K.on(w, pts)), "main", to)
    K.clear_lit(T.ctx, w, K.Rect(-.1, w.L + .1, y0, y1))
    vb, vt = G.band_v(band)
    for k, (was, u0, u1, a, z) in enumerate(sorted(todo, key=lambda t: (t[3], t[1]))):
        n = max(1, round((u1 - u0) / 3.2)) if bays is None else bays
        p, q = w.at(u0, o), w.at(u1, o)
        T.mesh.wall(mat or was, p, q, a, z, (0.0, float(n), vb, vt))
        if light and T.ctx.lit is not None:
            G.light_windows(T.ctx, v, band, p, q, a, z, n, w.n, floor=floor + k)
    return len(todo)


def slivers_near(T, area, below):
    """The smallest faces of the detail tier (ends of sills, sides of bars) go to the close one, where they can be seen: they pay
    for what a wall gets."""
    def test(mat, pts):
        a, b, c = pts[0], pts[1], pts[-1]
        u, v = [b[i] - a[i] for i in range(3)], [c[i] - a[i] for i in range(3)]
        n = (u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0])
        return (n[0] ** 2 + n[1] ** 2 + n[2] ** 2) ** .5 < area and max(p[1] for p in pts) < below
    K.take(T.mesh, T.ctx, test, "detail", "close")


def spread(n, a, b):
    return [a + (b - a) * (i + .5) / n for i in range(n)]


def lay(T, w, items, top, **k):
    F.bare_wall(T.mesh, T.ctx, w, items, **k)


# ---- Kilachand Hall (91 Bay State Road) -----------------------------------------------------------------
# Seen: dark brown-red brick down to a low limestone plinth, no arches; tall square-headed windows with many panes and limestone
# lintels in the ground storey; the way in in the MIDDLE of the court: a limestone frame two storeys high with fluted
# pilasters, a blank panel over them and a broken pediment with a third-floor window standing in the gap, over the door a wreath
# and a window with an iron balcony; the same green balconies at the second floor, small oval medallions between the
# third-floor windows, a limestone string at their sills, quoins on the wings' corners, a heavy cornice under the top storey.

def kilachand(T, vols, top):
    v, m, ctx = T.v, T.mesh, T.ctx
    n = len(v.rings[0])
    walls = [side(v, i) for i in range(n)]
    court = walls[8]
    old = walls[10]                                              # the door the generator put on the wing's end
    door = lambda mat, pts: (lambda q: 2.2 < q[0] and q[1] < old.L - 2.2 and q[3] < 4.39 and .02 < q[5] < 2.2 and q[4] > -.4)(K.on(old, pts)) and mat not in G.TEXTURED
    for t in ("main", "detail"):
        K.take(m, ctx, door, t)
    faces = K.painted(m, ctx)
    for f in faces:                                              # what belonged to the arches, and the plain base
        zone = lambda mat, pts, f=f: (lambda q: q[4] > -.1 and .001 < q[5] < .5 and q[0] > -.35 and q[1] < f.w.L + .35 and q[3] < 4.39)(K.on(f.w, pts)) and mat not in G.TEXTURED
        K.take(m, ctx, zone, "detail")
    K.clear_bands(m, ctx, faces, 4.1, 5.1)                       # no string over the ground storey
    brick = "facade_deep"
    K.take(m, ctx, lambda mat, pts: mat == "facade_faded", "main", lambda s, mat, pts, uvs: s.face(brick, pts, uvs))
    for w in walls:
        repaint(T, v, w, -.2, 4.4, G.B_BRICK, "facade_0", max(1, round(w.L / 3.4)), floor=0)
        w.box(m, STONE, -.06, w.L + .06, -.2, .5, 0, .06, "ft")
    line = ring_of(v)
    K.sweep(m, line, [(0, 0), (.09, .05), (.09, .3), (0, .36)], STONE, 7.98, closed=True)                   # under the third floor's windows
    K.sweep(T.far, line, [(.05, 0), (.05, .14)], STONE, 11.55, closed=True)
    K.sweep(m, line, [(0, 0), (.1, .1), (.12, .35), (.42, .5), (.42, .68), (0, .78)], STONE, 28.55, closed=True)
    # tall windows with many panes where people walk past them
    for i in (6, 7, 8, 9, 10):
        w = walls[i]
        for f in K.painted(m, ctx, ahead=False):
            if abs(f.w.n[0] - w.n[0]) + abs(f.w.n[1] - w.n[1]) > .01 or abs(K.on(w, [f.w.P(0, 0)])[4]) > .05:
                continue
            for r in f.storeys[0].windows:
                if i == 8 and abs(r.u - w.L / 2) < 2.4:
                    K.clear_lit(ctx, w, r.painted)
                    continue
                K.window(T.m, w, r, "hung", "painted_33373a", lights=(4, 3), sill_mat=STONE, head_mat=STONE, far=T.far, head_h=.24)
                q = r.painted                                     # two sashes side by side: the post between them, and their meeting rails
                w.rect(T.far, "painted_33373a", r.u - .07, r.u + .07, r.y0 + .04, r.y1 - .04, .075)
                w.rect(T.far, "painted_33373a", q.u0 + .05, q.u1 - .05, (r.y0 + r.y1) / 2 - .05, (r.y0 + r.y1) / 2 + .05, .07)
    portal(T, court)
    u = court.L / 2
    for c in [court.L * (i + .5) / 5 for i in (0, 1, 3, 4)]:
        balconette(T, court, c)
    for i in (6, 10):
        for k in (1.5, 2.5):
            balconette(T, walls[i], walls[i].L * k / 4)
    for i in (1, 2, 3, 4):
        K.ornament(T.m, court, court.L * i / 5, 9.75, .5, "oval", STONE, .05, ratio=1.35)
    for a, z, tier in ((5, 6, T.m), (6, 7, T.far), (9, 10, T.far), (10, 11, T.m)):     # the wings' corners; the two on the court are seen from afar
        P, Q = walls[a], walls[z]
        k, y = 0, .5
        while y < 11.4:
            d0, d1 = (.62, .34) if k % 2 else (.34, .62)
            if not 7.6 < y < 8.2:
                for w, a, b in ((P, P.L - d0, P.L + .03), (Q, -.03, d1)):
                    w.rect(T.m if min(d0, d1) == b - a - .03 else tier, STONE, a, b, y + .012, y + .4, .03)
            y, k = y + .42, k + 1
    for w, e in ((walls[7], .35), (walls[9], walls[9].L - .35)):
        lay(T, w, [("pipe", e, {"top": 28.4, "mat": "kit_lead"})], top)


def portal(T, w):
    m, c, ctx = T.mesh, T.m, T.ctx
    u, H = w.L / 2, 7.35
    K.clear_box(m, ctx, w, K.Rect(u - 2.75, u + 2.75, -.3, 10.7), .6, ("detail",))
    K.clear_lit(ctx, w, K.Rect(u - 1.9, u + 1.9, 4.5, 7.9))
    cutwall(T, w, u - 1.6, u + 1.6, H + .84)                         # no painted window behind doors and glass: at night those would follow its light
    dw, dh = 1.06, 3.55
    w.slab(m, STONE, [(u - 2.4, -.2), (u - dw, -.2), (u - dw, dh), (u + dw, dh), (u + dw, -.2), (u + 2.4, -.2), (u + 2.4, H), (u - 2.4, H)], .012, .16)
    w.rect(m, STONE, u - dw, u + dw, 0, dh, .006)                    # over the painted window behind the doors
    for s in (-1, 1):                                             # the pilasters; the plain one is what stands there from afar
        w.box(T.far, STONE, u + s * 1.94 - .24, u + s * 1.94 + .24, 0, H - .35, .16, .22, "flr")
        K.pilaster(c, w.out(.16), u + s * 1.94, 0, H, .5, .13, STONE, flutes=5, base=.34, cap=.42, order="leaf")
    w.box(m, STONE, u - 2.55, u + 2.55, H, H + .62, .012, .34, "flrb")
    w.box(m, STONE, u - 2.75, u + 2.75, H + .62, H + .86, .012, .5, "flrtb")
    K.dentils(c, w.returns(u - 2.55, u + 2.55, .34), H + .6, STONE, .1, .08, .08, .17)
    K.panel(c, w.out(.34), K.Rect(u - 1.5, u + 1.5, H + .1, H + .5), STONE, .015)      # blank: it carries an old name
    for s in (-1, 1):                                             # the two halves of the pediment, open for the window between them
        q = [(u + s * 2.75, H + .86), (u + s * .98, H + .86), (u + s * .98, H + 1.62)]
        w.slab(m, STONE, q, .012, .2)
        q = [(u + s * 2.95, H + .86), (u + s * 2.55, H + .86), (u + s * .98, H + 1.5), (u + s * .98, H + 1.74)]
        w.slab(m, STONE, q, .2, .5)
    # the window over the door
    r = K.Rect(u - .78, u + .78, 5.0, 6.95)
    w.rect(m, "glass_dark", r.u0, r.u1, r.y0, r.y1, .168)
    f = front(w.out(.17))
    sash(T, f, (r.u0, r.u1, r.y0, r.y1), 0.0, "painted_33373a", 2, (.5,))
    for a in (.25, .75):
        w.rect(c, "painted_33373a", u - .78 + 1.56 * a - .012, u - .78 + 1.56 * a + .012, r.y0, r.y1, .2)
    K.keystone(c, w.out(.16), u, 6.9, 7.3, STONE)
    K.glow(ctx, w, r.grow(-.08), .19, "lit_soft", 16.4, 23.4)
    balconette(T, w, u, .16)
    # wreath and garlands, blank
    K.ornament(c, w.out(.16), u, 4.2, .62, "roundel", STONE, .06)
    for s in (-1, 1):
        for k in range(5):
            a = u + s * (.42 + .13 * k)
            y = 4.32 - .2 * (1 - ((k - 2) / 2) ** 2)
            w.box(c, STONE, a - .07, a + .07, y - .06, y + .06, .16, .2, "flrtb")
    F.entrance(m, ctx, w, u, "2", "doors", 0, .96, 2.3, transom=.95, mat=FRAME, lit="lit_soft", hours=(15.8, 30.5), opener=False)
    # green lamps on posts before the door
    for s in (-1, 1):
        a, o = u + s * 3.05, 1.35
        K.lathe(m, w, (a, -.05, o), [(.13, 0), (.13, .35), (.05, .5), (.04, 2.75), (.09, 2.85)], VERDIGRIS, sides=6, back=True, caps=False)
        K.lathe(m, w, (a, 2.85, o), [(.09, 0), (.19, .42)], "kit_lamp", sides=6, back=True, caps=False)
        K.lathe(m, w, (a, 3.27, o), [(.23, 0), (.1, .2), (.02, .34)], VERDIGRIS, sides=6, back=True, caps=False)
        KF.stop(ctx, front(w), a, o, 3.0)
        for z in (w.out(o + .15), w.out(o - .15)):
            K.glow(ctx, z, K.Rect(a - .13, a + .13, 2.9, 3.24), .02, "lit_warm", 16.2, 30.7)


def balconette(T, w, u, o=0.0):
    """A shallow green iron balcony before a second-floor window: bars, and a ring in the middle."""
    a, b, y, d = u - 1.12, u + 1.12, 4.92, .46
    w.box(T.far, VERDIGRIS, a, b, y - .07, y, o, o + d, "flrtb")
    w.box(T.far, VERDIGRIS, a, b, y + .86, y + .91, o + d - .05, o + d, "ftb")
    for s in (a, b - .05):
        w.box(T.m, VERDIGRIS, s, s + .05, y + .86, y + .91, o, o + d - .05, "lrtb")
    n = 15
    for k in range(n + 1):
        s = a + (b - a) * k / n
        if abs(s - u) > .3:
            w.box(T.m, VERDIGRIS, s - .011, s + .011, y, y + .86, o + d - .03, o + d - .01, "flr")
    for k in range(1, 4):
        for s in (a, b):
            e = o + d * k / 4
            w.box(T.m, VERDIGRIS, s - .011, s + .011, y, y + .86, e - .011, e + .011, "flr")
    K.lathe(T.m, w, (u, y + .43, o + d - .03), [(.26, 0), (.26, .02), (.22, .02), (.22, 0)], VERDIGRIS, axis="o", sides=12, caps=False)
    for s in (-1, 1):
        w.bracket(T.m, VERDIGRIS, [(o, y - .5), (o + .06, y - .46), (o + d - .06, y - .07), (o, y - .07)], u + s * .85 - .03, u + s * .85 + .03)


# ---- The Towers (140 Bay State Road) -------------------------------------------------------------------
# Seen: orange-red brick piers from bottom to top with narrow windows and white panels between them, thin pale floor lines, concrete at
# the corners and along the roof; at the street end a blank brick wall with one column of slot windows, a concrete fin and a
# strip of glass, the stair; the end stands on concrete posts. Between the towers a low wall of fieldstone under a flat grey
# fascia with a bright edge, a row of high windows under it, two wide windows with white frames and a white glazed porch.

def towers(T, vols, top):
    ctx, m = T.ctx, T.mesh
    for v in vols[:3]:                                                # the sides of the sills that went, before anything new hangs there
        for i in range(4):
            strip(T, side(v, i), -.3, v.top + G.roof_up(v.top), tiers=("close",))
    for v in (vols[0], vols[2]):
        T.v = v
        raw = v.rings[0]
        eave = v.top + G.roof_up(v.top)
        ys = [-.2, 3.05] + [3.05 + (eave - 3.05) * k / 8 for k in range(1, 9)]
        for i in range(4):
            w = side(v, i)
            strip(T, w, -.3, eave)
            if w.L > 20:
                tower_side(T, v, w, ys)
            else:
                tower_end(T, v, w, ys, street=w.n[1] > .5)
        recolour(T, {"wall_buff": POST})
    base(T, vols[1])


def tower_side(T, v, w, ys):
    m, L, n = T.mesh, w.L, 9
    f = front(w)
    e, gap = .5, 1.5                                               # the corner posts; a strip of windows
    pier = (L - 2 * e - n * gap) / (n + 1)
    w.rect(m, "glass_dark", e, L - e, ys[1] - .3, ys[-1], -.14)
    w.rect(m, TOWER_BRICK, e, L - e, ys[0], ys[1] - .3)            # behind the hedges
    strips = [e + pier + k * (pier + gap) for k in range(n)]
    piers = [(e + k * (pier + gap), e + k * (pier + gap) + pier) for k in range(n + 1)]
    for a, b in piers:
        w.box(m, TOWER_BRICK, a, b, ys[1] - .3, ys[-1], -.14, 0, "flr")
    for a, b in ((-.06, e), (L - e, L + .06)):
        w.box(m, POST, a, b, ys[0], ys[-1], -.2, .06, "flr")
    for k in range(1, 9):                                          # white panels under the windows, the floor lines over them
        w.rect(m, WHITE, e, L - e, ys[k] - (.3 if k == 1 else .02), ys[k] + .82, -.1)
        w.rect(T.far, POST, e, L - e, ys[k] - .12, ys[k], .008)
    w.box(m, POST, 0, L, ys[-1] - .3, ys[-1], -.14, .09, "fb")
    for s in strips:
        for x in (s, s + gap / 2 - .05, s + gap - .1):
            w.rect(m, POST, x, x + .1, ys[1], ys[-1] - .3, -.05)
    wins = [(s + d, s + d + gap / 2 - .15, ys[k] + .82, ys[k + 1] - .02) for k in range(1, 9) for s in strips for d in (.1, gap / 2 + .05)]
    for a, b, y0, y1 in wins:                                      # the meeting rail of a hung sash
        w.rect(T.far, SASHWHITE, a, b, (y0 + y1) / 2 - .03, (y0 + y1) / 2 + .03, -.09)
    for k in range(1, 9):
        night(T, f, [h for h in wins if h[2] == ys[k] + .82], -.14, k, "dorm", .9)


def tower_end(T, v, w, ys, street):
    """The blank end with the stair in it. The garden end was only seen from far away: the same, ESTIMATE."""
    m, L = T.mesh, w.L
    f = front(w)
    fin = L * .62 if street else L * .30
    a, b = fin + .45, fin + 2.6                                    # the strip of glass over the stair
    slot = fin - 1.0 if street else b + 1.0
    p, q = (.5, a - .45) if street else (b, L - .5)
    holes(T, f, TOWER_BRICK, ys[1], ys[-1], [(y + 1.1, y + 1.5, [(slot - .55, slot + .55)]) for y in ys[1:-1]], p, q, .1, reveal=POST)
    w.rect(m, TOWER_BRICK, *((b, L - .5) if street else (.5, a - .45)), ys[1], ys[-1])
    w.box(m, POST, a - .45, a, ys[0], ys[-1] + .3, -.2, .55, "flr")
    w.rect(m, "glass_dark", a, b, ys[1], ys[-1], -.1)
    w.box(m, TOWER_BRICK, b - .01, b, ys[1], ys[-1], -.1, 0, "l")
    for y in ys[1:-1]:
        w.rect(T.far, WHITE, a, b, y, y + .55, -.06)
        w.rect(T.far, SASHWHITE, a, b, y + 1.6, y + 1.66, -.05)
    w.rect(T.far, SASHWHITE, (a + b) / 2 - .03, (a + b) / 2 + .03, ys[1], ys[-1], -.05)
    for k, y in enumerate(ys[1:-1]):
        K.glow(T.ctx, w, K.Rect(a + .08, b - .08, y + .6, min(y + 2.45, ys[-1] - .1)), -.08, "lit_cool" if k % 3 else "lit_neutral", 16.4, 31.0)
        w.rect(T.far, POST, .5, a - .45, y - .06, y + .02, .006)
    for p, q in ((-.06, .5), (L - .5, L + .06)):
        w.box(m, POST, p, q, ys[0], ys[-1], -.2, .06, "flr")
    w.box(m, POST, 0, L, ys[-1] - .3, ys[-1], -.14, .09, "fb")
    # the open ground storey: dark behind concrete posts
    w.box(m, POST, 0, L, ys[1] - .38, ys[1], -.1, .06, "fb")
    w.rect(m, "photonics_deck_core", .5, L - .5, ys[0], ys[1] - .38, -.1)
    for s in spread(3, 0, L):
        w.box(m, POST, s - .2, s + .2, ys[0], ys[1] - .38, -.1, .04, "flr")
    g = (L * 2 / 3 + .4, L - .7)
    w.rect(m, "glass_dark", *g, .1, 2.5, -.08)
    F.lobby_front(m, T.ctx, w.out(-.08), [(*g, 3)], .1, 2.5, mat=SASHWHITE)
    K.glow(T.ctx, w, K.Rect(g[0] + .1, g[1] - .1, .2, 2.4), -.05, "lit_soft", 16.4, 24.0)


def base(T, v):
    m, ctx = T.mesh, T.ctx
    T.v = v
    eave = 4.1
    for i in range(4):
        w = side(v, i)
        strip(T, w, -.3, eave, proud=2.4)
        recolour(T, {"wall_buff": POST})
        f = front(w)
        street = w.n[1] > .5
        y0, y1, y2 = 2.45, 3.25, 3.35
        if not (street or w.n[1] < -.5):                             # against the towers
            w.rect(m, FIELD, 0, w.L, -.2, eave)
            continue
        a = .3
        n = 11
        if street:
            wide = [(.36 * w.L - 1.9, .36 * w.L + 1.9), (.56 * w.L - 1.9, .56 * w.L + 1.9)]
            porch = (.70 * w.L - 1.6, .70 * w.L + 1.6)
            solid = [(a, wide[0][0]), (wide[0][1], wide[1][0]), (wide[1][1], porch[0]), (porch[1], w.L - a)]
        else:
            wide, porch, solid = [(.3 * w.L - 1.9, .3 * w.L + 1.9), (.7 * w.L - 1.9, .7 * w.L + 1.9)], None, None
            solid = [(a, wide[0][0]), (wide[0][1], wide[1][0]), (wide[1][1], w.L - a)]
        w.rect(m, "glass_dark", 0, w.L, .1, y2, -.12)
        for s, t in solid:
            w.box(m, FIELD, s, t, -.2, y0, -.12, .05, "flrt")
            k = max(1, round((t - s) / 1.5))
            for j in range(k + 1):                                   # posts between the high windows
                x = s + (t - s) * j / k
                w.box(m if j in (0, k) else T.far, SASHWHITE, max(s, x - .05), min(t, x + .05), y0, y2, -.12, -.03, "flr")
        for q in wide:
            w.rect(m, FIELD, *q, -.2, .5)
            h = (*q, .5, y2)
            sash(T, f, h, .12, SASHWHITE, (.22, .78), (.74,), w=.07, rim=.09)
            for c in ((q[0] + .1, q[0] + .75), (q[1] - .75, q[1] - .1)):     # curtains, half drawn
                w.rect(m, "glass_blind", *c, .6, y2 - .1, -.105)
        w.box(m, POST, 0, w.L, y2, 3.95, -.12, .55, "fb")
        w.box(m, "kit_alum", 0, w.L, 3.95, 4.1, -.12, .62, "fbt")
        for q in wide:
            K.glow(ctx, w, K.Rect(q[0] + .12, q[1] - .12, .62, y2 - .12), -.09, "lit_soft", 16.0, 25.0)
        for s, t in solid:
            K.glow(ctx, w, K.Rect(s + .1, t - .1, y0 + .06, y2 - .06), -.09, "lit_warm", 16.2, 24.5)
        if porch:
            glass_porch(T, w, *porch)
        for s in spread(6 if street else 4, .5, w.L - .5):
            if not porch or not porch[0] - .4 < s < porch[1] + .4:
                K.downlight(T.m, w, s, .3, y2, .08, ctx=ctx)


def glass_porch(T, w, a, b):
    """The white glazed box before the doors, on the main mesh: it stands on the pavement and stops the player."""
    m, d, h = T.mesh, 1.9, 2.75
    p = w.out(d)
    sides = (K.Wall(w.at(a), w.at(a, d)), p.part(a, b), K.Wall(w.at(b, d), w.at(b)))
    for s in sides:
        s.rect(m, "glass_dark", 0, s.L, 0, h)
        for x in (0, s.L - .09):
            s.box(m, SASHWHITE, x, x + .09, 0, h, 0, .05, "flr")
        for y in (0, h - .12):
            s.rect(m, SASHWHITE, 0, s.L, y, y + (.2 if y == 0 else .12), .045)
    w.box(m, WHITE, a - .25, b + .25, h, h + .25, 0, d + .3, "flrtb")
    q = F.entrance(m, T.ctx, p, (a + b) / 2, "2", "doors", 0, .92, 2.15, transom=.3, mat=SASHWHITE, lit="lit_soft", hours=(15.8, 30.6))
    for s, t in ((a + .1, q.u0), (q.u1, b - .1)):
        p.rect(T.m, SASHWHITE, s, t, 1.0, 1.06, .05)
    for s in sides:
        if s.L < 2.5:
            K.glow(T.ctx, s, K.Rect(.15, s.L - .15, .3, h - .2), .03, "lit_warm", 15.8, 30.6)
            s.rect(T.far, SASHWHITE, s.L / 2 - .03, s.L / 2 + .03, .2, h - .12, .05)
    T.ctx.record(G.oriented([w.at(a + OUT, 0), w.at(b - OUT, 0), w.at(b - OUT, d - OUT), w.at(a + OUT, d - OUT)], True), 0.0, h)
    K.sweep(T.m, w.returns(a - .25, b + .25, d + .3), [(0, 0), (.03, 0), (.03, .06), (0, .06)], "kit_alum", h + .19)


# ---- 575 Commonwealth Avenue ----------------------------------------------------------------------------
# Seen from the avenue: a pale concrete grid of posts and floor edges, about sixteen bays, in each a ribbed tan panel and a narrow dark
# window beside it; here and there a balcony with a solid white front and dark behind it; the top floor all windows. Under
# it a deep pale beam, big square columns, round lamps in the soffit, and one stretch closed with frosted glass, the lobby.
# The north side was not seen: the same, ESTIMATE. The picture shows about five floors of rooms where the model has seven.

HOJO_BAYS = 16

def hojo(T, vols, top):
    m, ctx, v = T.mesh, T.ctx, T.v
    eave = v.top + G.roof_up(v.top)
    y0 = G.HOJO_DECK * 2
    ys = [y0 + (eave - y0) * k / 7 for k in range(8)]
    for i in (1, 7):
        w = side(v, i)
        strip(T, w, y0, eave)
        hojo_grid(T, v, w, ys, south=w.n[1] < 0)
    # the ends: white, with a dark strip in the middle (seen on the east end)
    w = side(v, 0)
    f = front(w)
    K.take(m, ctx, lambda mat, pts: mat == "photonics_spandrel" and (lambda q: abs(q[4]) < .02 and abs(q[5]) < .02 and q[3] > 20)(K.on(w, pts)), "main")
    a = w.L / 2
    w.rect(m, GRID, 0, a - .8, -.2, eave)
    w.rect(m, GRID, a + .8, w.L, -.2, eave)
    w.rect(m, GRID, a - .8, a + .8, -.2, y0 + .4)
    w.rect(m, "glass_dark", a - .8, a + .8, y0 + .4, eave, -.12)
    for y in ys[1:-1]:
        w.box(T.far, GRID, a - .8, a + .8, y - .15, y + .15, -.12, 0, "fb")
    for s in (a - .8, a + .8):
        KF.Front.end(f, T.far, GRID, s, y0 + .4, eave, -.12, 0, s < a)
    for k, y in enumerate(ys[:-1]):
        K.glow(ctx, w, K.Rect(a - .7, a + .7, max(y + .2, y0 + .45), ys[k + 1] - .2), -.1, "lit_neutral", 16.4, 31.0)
    recolour(T, {"photonics_spandrel": GRID}, ("main", "detail"))
    lobby(T, side(v, 7))
    front_block(T, vols[1])


def hojo_grid(T, v, w, ys, south):
    m, L, n, D = T.mesh, w.L, HOJO_BAYS, .32
    f, p = front(w), L / HOJO_BAYS
    w.rect(m, "glass_dark", 0, L, ys[0], ys[-1], -D)
    for k, y in enumerate(ys):                                       # floor edges: they stand a little behind the posts
        h = .42 if k in (0, 7) else .2
        w.box(m, GRID, 0, L, y - (h if k else 0), y + (.1 if k < 7 else 0), -D, -.02, "fb" + ("t" if k < 3 else ""))
    for i in range(n + 1):
        x = min(max(p * i, .16), L - .16)
        w.box(m, GRID, x - .16, x + .16, ys[0], ys[-1], -D, .04, "flr")
    r = K.rng(T.b, "grid" + str(south))
    wins = {}
    for k in range(6):
        open_ = set()
        while len(open_) < (2 if k else 1):
            open_.add(r.randrange(1, n - 1))
        for i in range(n):
            a, b, y, z = p * i + .16, p * (i + 1) - .16, ys[k] + .1, ys[k + 1] - .2
            if i in open_:                                           # a balcony with a solid front
                w.box(m, BEAM, a - .1, b + .1, y - .15, y + .95, -.06, .3, "flrtb")
                wins.setdefault(k, []).append((a + .1, b - .1, y + .95, z))
                continue
            left = (i + k) % 3 != 0
            c, d = (a + 1.15, b - .55) if left else (a + .55, b - 1.15)      # the panel; a wide light at one side, a narrow one at the other
            w.box(m, RIBS, c, d, y, z, -D, -D + .12, "f")
            for s, e in ((c, "l"), (d, "r")):
                w.box(T.far, RIBS, s, s + .001, y, z, -D, -D + .12, e)
            wins.setdefault(k, []).append((a, c, y, z) if left else (d, b, y, z))
    wins[6] = [(p * i + .16, p * (i + 1) - .16, ys[6] + .1, ys[7] - .42) for i in range(n)]
    o = -D + .05
    for k, hs in wins.items():
        for a, b, y, z in hs:
            if k == 6:
                for x in (a + (b - a) * .25, a + (b - a) * .75):
                    w.rect(T.far, FRAME, x - .03, x + .03, y, z, o)
            w.rect(T.far, FRAME, a, b, y + (z - y) * .3, y + (z - y) * .3 + .05, o)
        night(T, f, hs, -D, k + 2, "dorm", .9)


def lobby(T, w):
    """The lobby between two of the deck's columns, west of the front block, and the lamps in the deck's ceiling."""
    m, L = T.mesh, w.L
    nc = max(1, round(L / G.HOJO_SPAN))
    s = L / nc
    a, b = s * 2 + .35, s * 4 - .35                                 # as you face it: left of the front block
    mid = s * 3
    w.rect(m, "glass_frosted", a, b, .12, G.HOJO_DECK - .35, -.32)
    w.box(m, "trim_concrete", a, b, -.1, .12, -.32, -.2, "ft")
    q = F.entrance(m, T.ctx, w.out(-.31), a + 2.1, "2", "doors", .0, .95, 2.05, transom=0, mat=FRAME, lit="lit_soft", hours=(15.8, 30.6))
    F.lobby_front(m, T.ctx, w.out(-.32), [(q.u1 + .1, mid - .4, 2), (mid + .4, b, 4)], .12, G.HOJO_DECK - .35, mat=FRAME)
    for c, d in ((q.u1 + .15, mid - .45), (mid + .45, b - .05)):
        K.glow(T.ctx, w, K.Rect(c, d, .2, G.HOJO_DECK - .45), -.29, "lit_soft", 15.8, 30.6)
    F.can_lamps(m, T.ctx, w, [(s * (i + .5), -1.2) for i in range(nc)], G.HOJO_DECK - .37, r=.14, h=.06, mat="kit_alum")
    w.box(m, BEAM, 0, L, 4.55, 5.2, -.02, .02, "fb")


def front_block(T, v):
    """Seen: a blank pale box with a slot in it, raised on columns over parked cars. The model opens the space below only
    DEEP metres behind the columns, on the three sides that stand free; behind that it is shut and dark."""
    m, ctx = T.mesh, T.ctx
    T.v = v
    n = len(v.rings[0])
    eave = v.top + G.roof_up(v.top)
    y1, DEEP = 3.0, 1.7
    for i in range(n):
        w = side(v, i)
        if w.L < 3:
            continue
        f, deep = front(w), DEEP if w.L > 9 else .12
        strip(T, w, -.3, eave, proud=2.0)
        w.box(m, BEAM, 0, w.L, y1, y1 + .45, -.3, .1, "fb" if w.L > 6 else "f")
        south, west = w.n[1] < -.5, w.n[0] < -.5                    # w.n is (east, north)
        a = DEEP if deep > 1 and (south or not west) else 0          # inside the corners two of these spaces meet
        b = w.L - DEEP if deep > 1 and (south or west) else w.L
        w.rect(m, "photonics_deck_core", a, b, -.2, y1, -deep)
        if deep > 1:
            f.lid(m, "photonics_deck_soffit", 0, w.L, y1 + .01, -DEEP, 0, up=False)
            f.lid(m, "photonics_deck_floor", 0, w.L, .012, -DEEP, 0)
            if not south:
                f.end(m, "photonics_deck_core", 0 if west else w.L, -.2, y1, -DEEP, 0, right=west)
            for x in spread(round(w.L / 5), 0, w.L):
                K.downlight(T.m, w, x, -.8, y1, .14, ctx=ctx)
        k = max(1, round(w.L / 5))
        for j in range(k + 1):
            x = min(max(w.L * j / k, .3), w.L - .3)
            w.box(m, BEAM, x - .3, x + .3, -.2, y1, -min(deep, .54), .06, "flrk" if deep > 1 else "flr")
        slot = w.L * .3
        w.rect(m, GRID, 0, slot, y1 + .45, eave)
        w.rect(m, GRID, slot + .9, w.L, y1 + .45, eave)
        w.rect(m, "glass_dark", slot, slot + .9, y1 + .45, eave, -.12)
        for s, e in ((slot, "r"), (slot + .9, "l")):
            front(w).end(T.far, GRID, s, y1 + .45, eave, -.12, 0, e == "r")
        w.rect(T.far, FRAME, slot, slot + .9, y1 + 2.3, y1 + 2.36, -.08)
        if w.L > 9:
            for q in range(1, round(w.L / 3.2)):                      # the joints of the panels
                x = w.L * q / round(w.L / 3.2)
                if not slot - .1 < x < slot + 1:
                    w.rect(T.far, POST, x - .015, x + .015, y1 + .45, eave, .005)
            F.bare_wall(m, ctx, w.out(.1), [("lamp", w.L * .5, {"y": 3.14})])


# ---- the classroom building beside it ------------------------------------------------------------------
# Seen: one storey of cream stucco under a dark cornice with blocks and a flat parapet. The wing toward the avenue has wide dark shop
# windows on its east side and an open porch on square posts at its end; two pairs of doors stand in the inner corner under a
# deep head; the other walls have low wide windows. (On one wall there is a painting: not built.)

def classroom(T, vols, top):
    v, m, ctx = T.v, T.mesh, T.ctx
    n = len(v.rings[0])
    eave = v.top + G.roof_up(v.top)
    walls = [side(v, i) for i in range(n)]
    for w in walls:
        strip(T, w, -.4, eave, proud=2.4, tiers=("main", "detail", "close"))
    recolour(T, {"wall_brick": STUCCO, "blk_granite": "trim_concrete"})
    for i, w in enumerate(walls):
        f, L = front(w), w.L
        if i == 0:
            deep_porch(T, w, .5, L - .5, 3.0, eave, 1.9, 4)
        elif i == 1:
            k = 4
            hs = holes(T, f, STUCCO, -.2, eave, [(.55, 2.95, [(c - 1.55, c + 1.55) for c in spread(k, .4, L - .4)])], depth=.16)
            for h in hs:
                sash(T, f, h, .16, FRAME, 3, (.76,))
                w.box(T.m, DARK, h[0] - .06, h[1] + .06, .45, .55, 0, .07, "ftb")
            night(T, f, hs, -.16, 0, "office")
        elif i == 2:
            deep_porch(T, w, 1.0, L - 1.0, 2.75, eave, 1.3, 0, doors=2)
        elif L > 6:
            hs = plain_windows(T, f, STUCCO, -.2, eave, [(1.25, 2.55)], 2.6, 5.8, 1.6, .12, FRAME, "office", 1, rows=())
            for h in hs:
                w.box(T.m, DARK, h[0] - .06, h[1] + .06, h[2] - .1, h[2], 0, .07, "ftb")
        else:
            w.rect(m, STUCCO, 0, L, -.2, eave)
        if i not in (0, 2):
            w.box(T.m, "trim_concrete", 0, L, -.1, .3, 0, .03, "ft")
    line = ring_of(v)
    K.sweep(m, line, [(0, 0), (.08, .06), (.08, .2), (.34, .26), (.34, .42), (0, .5)], DARK, eave - .5, closed=True)
    for i, w in enumerate(walls):
        if i < 7:
            K.dentils(T.m, w, eave - .24, DARK, .14, .13, .14, .42, .08)
    lay(T, walls[5], [("lamp", 3.2, {"y": 3.0}), ("lamp", walls[5].L - 3.2, {"y": 3.0}), ("pipe", .3, {"top": 3.6}), ("tap", .9)], top)
    lay(T, walls[4], [("pipe", .3, {"top": 3.6})], top)
    lay(T, walls[1], [("pipe", walls[1].L - .2, {"top": 3.6})], top)


def deep_porch(T, w, a, b, head, eave, deep, posts, doors=1):
    """A wall with one wide opening, a room `deep` behind it with doors in its back wall. The bake opens it for the player."""
    m, f = T.mesh, front(w)
    w.rect(m, STUCCO, 0, a, -.2, eave)
    w.rect(m, STUCCO, b, w.L, -.2, eave)
    w.rect(m, STUCCO, a, b, head, eave)
    f.end(m, STUCCO, a, -.2, head, -deep, 0, True)
    f.end(m, STUCCO, b, -.2, head, -deep, 0)
    f.lid(m, "trim_concrete", a, b, .005, -deep, 0)
    f.lid(m, STUCCO, a, b, head, -deep, 0, up=False)
    back = w.out(-deep)
    back.rect(m, STUCCO, a, b, -.2, head)
    for x in [a + (b - a) * (j + 1) / (posts + 1) for j in range(posts)]:
        w.box(m, STUCCO, x - .17, x + .17, 0, head, -.36, -.02, "flrk")
        w.box(T.m, DARK, x - .2, x + .2, head - .12, head, -.38, 0, "flrb")
    for k, u in enumerate(spread(2, a, b) if doors == 2 else [a + (b - a) * .5]):
        F.entrance(m, T.ctx, back, u, "2" if doors == 2 else "s2s", "doors", 0, .92, 2.15, transom=.3, mat=FRAME, lit="lit_soft", hours=(15.8, 24.5))
    for u in spread(3, a, b):
        K.downlight(T.m, w, u, -deep / 2, head, .09, ctx=T.ctx)
    if doors == 2:
        u = (a + b) / 2
        F.step_rail(m, T.ctx, w, u, [(0, -deep + .25), (0, -.1)], stops=True)


# ---- 580 Commonwealth Avenue -------------------------------------------------------------------------
# Seen: red brick with single dark windows between tall pale bays of white frames, grey panels and dark glass, three windows wide,
# one of them round the corner, tied together by a white band every second storey; two pale storeys at the foot, tall
# openings in them; a white band under the top storey; a flat grey canopy over the shop next to the corner.

def tower580(T, vols, top):
    v, m, ctx = T.v, T.mesh, T.ctx
    ys = [-.2, 3.74] + [3.74 + 3.076 * k for k in range(1, 11)]
    n = len(v.rings[0])
    faces = K.painted(m, ctx, ahead=False)
    for f in faces:                                                  # the pale second storey and what stood on it
        w = f.w
        if w.n[1] > .3 or w.n[0] < -.5 or w.L < 3:
            for t in ("detail", "close"):
                K.take(m, ctx, lambda mat, pts: (lambda q: q[0] > -.1 and q[1] < w.L + .1 and q[4] > -.1 and q[5] < .4 and q[2] > ys[1] + .3 and q[3] < ys[2] + .02)(K.on(w, pts)), t)
    north, west = side(v, 7), side(v, 14)
    corner = [side(v, i) for i in range(8, 14)]
    p = north.L / 11
    bays = [(north, 2 * p, 5 * p, 3), (north, 6 * p, 9 * p, 3), (west, 2 * west.L / 8, 5 * west.L / 8, 3)]
    grey = "facade_grey"
    for w in (north, west):
        repaint(T, v, w, ys[1], ys[2], G.B_CAS_1, grey, round(w.L / 2.9))
        w.box(m, PRECAST, -.05, w.L + .05, ys[1] - .25, ys[1] + .2, -.02, .12, "fb")
        w.box(m, PRECAST, -.05, w.L + .05, ys[2] - .2, ys[2] + .25, -.02, .16, "fb")
        w.box(m, PRECAST, -.05, w.L + .05, ys[10] - .15, ys[10] + .2, -.02, .16, "fb")
    for w in corner:
        for t in ("detail", "close"):
            K.take(m, ctx, lambda mat, pts: (lambda q: q[0] > -.15 and q[1] < w.L + .15 and q[4] > -.1 and q[5] < .4 and q[2] > ys[1] + .3)(K.on(w, pts)) and "roof" not in mat and mat != "trim_metal", t)
        repaint(T, v, w, ys[1], ys[11], G.B_CAS_1, grey, 1)
    for w in (north, west):                                          # the foot is a pale storey with tall openings, not one sheet of shop glass
        n = round(w.L / (1.47 if w is north else 1.4))                # its panes; the doors stand between two piers
        for c in [w.L * k / n for k in range(3, n - 1, 3)] + [w.L - .31]:
            w.box(m, PRECAST, c - .31, c + .31, -.2, ys[1] - .25, 0, .16, "flr")
            w.box(T.far, "blk_granite", c - .34, c + .34, -.1, .4, 0, .19, "flrt")
    turn = Front([c.a for c in corner] + [corner[-1].b])
    for k in range(1, 12, 2):
        turn.box(m, PRECAST, 0, turn.L, ys[k] - .2, ys[k] + .22, -.02, .14, "fb")
    for c in corner:
        c.box(T.far, PRECAST, -.1, .1, ys[1], ys[11], -.02, .1, "flr")
        if c.L > 1.5:                                                # tall openings in the corner's foot
            h = (.42, c.L - .42, .5, 3.15)
            c.rect(m, "glass_dark", *h, .012)
            sash(T, front(c), h, 0, FRAME, 1, (.76,))
            K.glow(ctx, c, K.Rect(*h).grow(-.07), .03, "lit_soft", 16.0, 24.0)
    for w, a, b, k in bays:
        bay580(T, v, w, a, b, k, ys)
    # the shop beside the corner on the west side: a flat canopy
    K.canopy(m, K.Wall(west.a, west.b, tops=True), .6, 8.4, 3.15, 1.3, .2, "kit_alum", "kit_steel", lamps=4, rods=0, ctx=ctx, small=T.m)
    lay(T, side(v, 4), [("lamp", 7.0, {"y": 3.3})] if side(v, 4).L > 9 else [], top)


def bay580(T, v, w, a, b, n, ys):
    """A pale bay, `n` windows wide, standing .4 before the brick from the third storey to under the top one."""
    m, O = T.mesh, .4
    y0, y1 = ys[2], ys[10]
    for t in ("detail", "close"):
        K.take(m, T.ctx, lambda mat, pts: (lambda q: q[0] > a - .3 and q[1] < b + .3 and -.1 < q[4] and q[5] < .3 and q[2] > y0 and q[3] < y1 + .05)(K.on(w, pts)), t)
    K.clear_lit(T.ctx, w, K.Rect(a, b, y0, y1))
    e = .28
    g = w.out(O)
    vb, vt = G.band_v(G.B_CAS_1)
    for k in range(2, 10):
        p, q = g.at(a + e), g.at(b - e)
        m.wall("facade_grey", p, q, ys[k], ys[k + 1], (0.0, float(n), vb, vt))
        if T.ctx.lit is not None:
            G.light_windows(T.ctx, v, G.B_CAS_1, p, q, ys[k], ys[k + 1], n, w.n, floor=k)
        if k % 2 == 0 and k > 2:
            w.box(m, PRECAST, a, b, ys[k] - .16, ys[k] + .16, O - .02, O + .1, "fb")
        else:
            w.rect(T.far, "kit_alum", a + e, b - e, ys[k] + .02, ys[k] + .5, O + .02)
    for s in (a, b - e):
        w.box(m, PRECAST, s, s + e, y0, y1 + .2, 0, O + .08, "flr")
    pitch = (b - a - 2 * e) / n
    for i in range(1, n):
        x = a + e + pitch * i
        w.rect(T.far, PRECAST, x - .1, x + .1, y0, y1, O + .06)
    w.box(m, PRECAST, a - .05, b + .05, y0 - .2, y0 + .25, 0, O + .14, "fblr")
    w.box(m, PRECAST, a - .05, b + .05, y1 - .1, y1 + .25, 0, O + .14, "flrbt")


# ---- the bank on the wedge ---------------------------------------------------------------------------
# Seen: smooth pale stone with fine joints on a low grey base, a wide band of grey-green metal under the parapet; on Beacon Street one
# very large window of small panes, bright in the evening; long glass toward the avenue, glass round the corner to the square; a
# grille high in the wall; a small door under a flat canopy on the lane. The sign on it is left out.

def bank(T, vols, top):
    v, m, ctx = T.v, T.mesh, T.ctx
    eave = v.top + G.roof_up(v.top)
    ring = ring_of(v)
    roofish = lambda mat: "roof" in mat or mat in ("shops_rtu", "shops_fan", "kit_steel", "kit_dark")
    inside = lambda pts: max(p[1] for p in pts) < eave + .06
    for t in ("main", "detail", "close"):
        K.take(m, ctx, lambda mat, pts: inside(pts) and not roofish(mat) and mat != "roof_light", t)
    for i in range(len(ring)):
        K.clear_lit(ctx, side(v, i), K.Rect(-.2, side(v, i).L + .2, -1, 12), reach=3.0)
    recolour(T, {"wall_brick": TEAL, "trim_stone": "kit_alum"})
    n = len(ring)
    north = Front([ring[17], ring[18]])
    nose = Front(ring[1:18])
    tip = Front([ring[0], ring[1]])
    south = Front([ring[21], ring[0]])
    W = [Front([ring[i], ring[i + 1]]) for i in (18, 19, 20)]
    T.v.use = "office"

    def glassed(f, hs, cols, rows, depth=.16, hours=(16.0, 23.0)):
        for h in hs:
            sash(T, f, h, depth, "kit_alum", cols(h), rows, w=.045, rim=.09)
            KF.lit(ctx, f, h[0] + .05, h[1] - .05, h[2] + .05, h[3] - .05, -depth, "lit_soft", hours)
    big = (south.L * .40, south.L * .86)
    hs = holes(T, south, PALE, -.2, eave, [(1.1, 6.5, [big])], depth=.2)
    glassed(south, hs, lambda h: 10, 5, .2)
    hs = holes(T, north, PALE, -.2, eave, [(.7, 3.7, [(1.2, north.L * .5 - .3), (north.L * .5 + .3, north.L - 5.0)])], depth=.16)
    glassed(north, hs, lambda h: 6, (.76,))
    hs = holes(T, nose, PALE, -.2, eave, [(.5, 4.3, [(.25, nose.L - .4)])], depth=.12)
    glassed(nose, hs, lambda h: 4, (.72,), .12)
    tip.rect(m, PALE, 0, tip.L, -.2, eave)
    for f in W:
        f.rect(m, PALE, 0, f.L, -.2, eave)
    whole = [north, nose, tip, south, *W]
    for f in whole:                                                  # the base, left out at the two doors
        gap = {id(south): (south.L * .22 - 1.6, south.L * .22 + 1.6), id(W[1]): (W[1].L * .82 - .6, W[1].L * .82 + .6)}.get(id(f), (f.L, f.L))
        f.box(m, "blk_granite", 0, gap[0], -.2, .45, 0, .05, "ftr")
        f.box(m, "blk_granite", gap[1], f.L, -.2, .45, 0, .05, "ftl")
    K.sweep(m, ring, [(0, 0), (.1, 0), (.1, 1.5), (0, 1.5)], TEAL, eave - 1.5, closed=True)
    K.sweep(T.far, ring, [(.1, 0), (.14, 0), (.14, .08), (.1, .08)], "kit_alum", eave - 1.52, closed=True)
    # doors: the public one beside the big window (its place is an ESTIMATE), the small one on the lane
    sw = K.Wall(south.pts[0], south.pts[1])
    F.entrance(m, ctx, sw, south.L * .22, "s2s", "canopy", 0, .95, 2.3, transom=.5, mat="kit_alum", shell=TEAL, depth=1.2, lamps=2, thick=.25)
    lay(T, sw, [("louvre", south.L * .10, {"y0": 5.4, "wide": 1.6, "high": .8}), ("lamp", south.L * .33, {"y": 3.1}), ("lamp", south.L * .93, {"y": 3.1})], top)
    lane = W[1].wall(0, W[1].L)
    F.entrance(m, ctx, lane, lane.L * .82, "1", "canopy", 0, .95, 2.2, transom=0, mat="kit_alum", shell="kit_alum", depth=.9, lamps=1, over=.35, thick=.12)
    lay(T, lane, [("louvre", lane.L * .3, {"y0": 4.6, "wide": 1.4, "high": .9}), ("meters", lane.L * .56, {"n": 2}), ("pipe", .2, {"top": eave - 1.6})], top)
    nw = north.wall(0, north.L)
    lay(T, nw, [("louvre", north.L - 2.6, {"y0": 5.2, "wide": 1.8, "high": .9}), ("camera", north.L - 4.4, {"y": 4.2}), ("fire", north.L - 1.2)], top)


# ---- the student services building: its round corner and the way in -----------------------------------
# Seen: a round corner of dark red brick piers with tall windows in dark frames, low down four panes high, square ones over them,
# upright strips of light between them and a metal lid; beside it on Bay State Road a stretch of dark grey metal boards with a
# tall window over the main doors, two pairs under a flat roof of folded metal; then orange brick with a glass bay on it.

def yawkey(T, vols, top):
    v, m, ctx = T.v, T.mesh, T.ctx
    ring = ring_of(v)
    n = len(ring)
    y1, y2 = 4.8, 7.98
    street = side(v, 12)
    east = side(v, 7)
    drum_n, zinc, brick = 2.6, (2.6, 12.0), (12.0, street.L / 2)         # up to the middle, where a bay of the painted wall begins
    e0 = east.L - 5.53                                              # as far as the low wing goes
    for w, a, z in ((east, e0, east.L), *((side(v, i), 0, None) for i in (8, 9, 10, 11)), (street, 0, brick[1])):
        cutwall(T, w, a, w.L if z is None else z, y2)
    round_ = Front([east.at(e0)] + [ring[i] for i in range(8, 13)] + [street.at(drum_n)])
    k = 5
    wide, L = 1.62, round_.L
    row = [(c - wide / 2, c + wide / 2) for c in spread(k, .25, L - .25)]
    hs = holes(T, round_, DRUM, -.2, y2, [(.45, 4.55, row), (5.25, 7.25, row)], depth=.2)
    for h in hs:
        sash(T, round_, h, .2, YFRAME, 2, (.27, .52, .77) if h[2] < 1 else (.5,), w=.05, rim=.07)
        KF.lit(ctx, round_, h[0] + .05, h[1] - .05, h[2] + .05, h[3] - .05, -.2, "lit_warm", (16.0, 25.5) if h[2] < 1 else (16.2, 23.0))
    round_.box(m, "blk_granite", 0, L, -.2, .4, 0, .05, "ft")
    round_.box(m, DRUM, 0, L, 4.72, 5.0, 0, .07, "fbt")
    round_.box(m, ZINC, -.05, L + .05, y2 - .3, y2 + .15, 0, .3, "flrbt")
    for a, z in zip(row, row[1:]):                                   # a strip of light on every pier
        c = (a[1] + z[0]) / 2
        w = round_.wall(c - .2, c + .2)
        w.box(T.far, ZINC, .11, .29, 1.6, 4.4, 0, .05, "flr")
        w.box(T.far, "kit_lamp", .15, .25, 2.3, 4.2, .05, .08, "flrb")
        K.glow(ctx, w, K.Rect(.13, .27, 2.3, 4.2), .1, "lit_neutral", 16.2, 30.6)
    # the grey stretch and the doors
    w = street
    for t in ("main", "detail"):                                     # the base that ran along the whole wall
        K.take(m, ctx, lambda mat, pts: "granite" in mat and (lambda q: q[4] > -.05 and q[5] < .2 and q[0] < 14 and q[1] > 22)(K.on(w, pts)), t)
    w.box(T.far, "blk_granite", brick[1], w.L, -.1, .35, 0, .05, "ft")
    f = front(w)
    a, b = zinc
    c = (a + b) / 2 + .4
    top_w = (c - 1.5, c + 1.5)
    hs = holes(T, f, BOARDS, -.2, y2, [(3.75, 7.2, [top_w])], a, b, .18)
    sash(T, f, hs[0], .18, YFRAME, 4, 3)
    KF.lit(ctx, f, hs[0][0] + .05, hs[0][1] - .05, hs[0][2] + .05, hs[0][3] - .05, -.18, "lit_warm", (16.0, 25.5))
    F.entrance(m, ctx, w, c, "s22s", "doors", 0, .95, 2.2, transom=.6, side=.35, mat=YFRAME, lit="lit_warm", hours=(15.8, 26.0))
    up = K.Wall(w.a, w.b, tops=True)
    up.box(m, ZINC, c - 3.4, c + 3.0, 3.05, 3.5, 0, 2.3, "flrtb")
    for j in range(15):
        x = c - 3.4 + 6.4 * j / 14
        w.rect(T.m, "kit_steel", x - .015, x + .015, 3.05, 3.5, 2.31)
    for x in (c - 1.9, c, c + 1.6):
        K.downlight(T.m, w, x, 1.2, 3.05, .1, ctx=ctx)
    w.box(T.far, "blk_granite", a, c - 2.5, -.1, .35, 0, .05, "ftr")
    lay(T, w, [("louvre", 3.75, {"y0": 2.3, "wide": .8, "high": .55}), ("fire", b - .7)], top)      # ESTIMATE
    w.box(T.far, "blk_granite", c + 2.5, b, -.1, .35, 0, .05, "ftl")
    # orange brick with its glass bay
    a, b = brick
    p, q = a + 2.2, a + 6.6
    holes(T, f, ORANGE, -.2, y2, [(.6, 2.9, [(a + .7, a + 1.7), (b - 1.8, b - .8)])], a, b, .15)
    for h in ((a + .7, a + 1.7, .6, 2.9), (b - 1.8, b - .8, .6, 2.9)):
        sash(T, f, h, .15, YFRAME, 1, (.7,))
        KF.lit(ctx, f, h[0] + .05, h[1] - .05, h[2] + .05, h[3] - .05, -.15, "lit_warm", (16.0, 24.0))
    g = [(p, 0), (p, .8), (q, .8), (q, 0)]
    for (u, o), (s, t) in zip(g, g[1:]):
        s_ = K.Wall(w.at(u, o), w.at(s, t))
        s_.rect(m, "glass_dark", 0, s_.L, 3.3, 7.3)
        j = 5 if s_.L > 2 else 1
        K.curtain_caps(T.m, s_, [s_.L * i / j for i in range(1, j)], [4.6, 5.9], 3.3, 7.3, YFRAME, 0, s_.L, .06, .09, effort=1)
        for i in range(j + 1):
            x = min(max(s_.L * i / j, .05), s_.L - .05)
            s_.rect(T.far, YFRAME, x - .05, x + .05, 3.3, 7.3, .06)
        K.glow(ctx, s_, K.Rect(.1, s_.L - .1, 3.4, 7.2), .02, "lit_warm", 16.0, 24.0)
    up.box(m, ZINC, p - .1, q + .1, 2.95, 3.3, 0, .92, "flrb")
    up.box(m, ZINC, p - .1, q + .1, 7.3, 7.62, 0, .92, "flrtb")
    w.box(T.far, "blk_granite", a, b, -.1, .5, 0, .05, "ft")


def cutwall(T, w, a, b, top):
    """Take the generator's wall and all that hangs on it between a and b, and draw again what is left of a storey."""
    def test(mat, pts):
        u0, u1, y0, y1, o0, o1 = K.on(w, pts)
        return -.35 < o0 and o1 < 2.6 and u0 > a - .4 and u1 < b + .4 and y1 < top + .02
    for t in ("detail", "close"):
        K.take(T.mesh, T.ctx, test, t)
    K.clear_lit(T.ctx, w, K.Rect(a - .2, b + .2, -1, top))
    small = lambda mat, pts: test(mat, pts) and mat not in G.TEXTURED and "roof" not in mat
    K.take(T.mesh, T.ctx, small, "main")
    K.take(T.mesh, T.ctx, lambda mat, pts: mat in G.TEXTURED and (lambda q: abs(q[4]) < .05 and abs(q[5]) < .05 and q[1] > a + .01 and q[0] < b - .01 and q[3] < top + .02)(K.on(w, pts)), "main",
           lambda m, mat, pts, uvs: rest(m, w, a, b, mat, pts, uvs))


def rest(m, w, a, b, mat, pts, uvs):
    u0, u1, y0, y1, _, _ = K.on(w, pts)
    (s0, v0), (s1, _), (_, v1) = uvs[0], uvs[1], uvs[2]
    at = lambda u: s0 + (s1 - s0) * (u - u0) / (u1 - u0)
    for p, q in ((u0, min(a, u1)), (max(b, u0), u1)):
        if q - p > .02:
            m.wall(mat, w.at(p), w.at(q), y0, y1, (at(p), at(q), v0, v1))


# ---- the small ones: nobody has a picture of these walls, so ordinary things only. All ESTIMATE ----------

def beacon655(T, vols, top):
    v = T.v
    m, ctx = T.mesh, T.ctx
    back, street = side(v, 2), side(v, 0)
    eave = v.top + G.roof_up(v.top)
    strip(T, back, -.3, eave, proud=.6)                                # no shop looks out on a yard
    hs = holes(T, front(back), "wall_brick", -.2, eave, [(1.5, 2.6, [(4.0, 5.3), (14.6, 15.9)])], depth=.14)
    for h in hs:
        sash(T, front(back), h, .14, "kit_grey", 3, 3)
    night(T, front(back), hs, -.14, 0, "office", .5)
    lay(T, back, [("door", 9.0, {"wide": 1.05}), ("louvre", 11.6, {"y0": 2.6})], top)       # the rest, and the whole east side: bare_walls.py
    # two addresses: a pier between them and the second pair of doors
    u = street.L * .5
    street.box(m, "wall_brick", u - .3, u + .3, -.2, 4.4, 0, .14, "flr")


def raleigh(T, vols, top):
    """The corner door of the row at Raleigh Street: a small hood with a lamp under it."""
    w = side(T.v, 2)
    d = 1.7
    K.canopy(T.mesh, K.Wall(w.a, w.b, tops=True), d - 1.15, d + 1.15, 3.2, .75, .14, "kit_lead", "kit_bronze", lamps=1, rods=0, ctx=T.ctx, small=T.m)


def buckminster(T, vols, top):
    """The hotel's back: what hangs on such walls, and the duct seen climbing the south corner (refs/survey/realism/kenmore.md)."""
    v = T.v
    long, short = side(v, 2), side(v, 0)
    K.take(T.mesh, T.ctx, lambda mat, pts: mat in ("kit_steel", "kit_grey") and (lambda q: 6 < q[0] and q[1] < 10 and 0 < q[5] < .1 and q[3] < 2.4)(K.on(long, pts)), "detail")
    long.box(T.mesh, "kit_steel", long.L - 1.3, long.L - .7, 2.6, 21.5, 0, .5, "flrb")
    K.door(T.m, long, 8.0, 0, .95, 2.15, 1, "flush", "kit_grey", "kit_grey", handle="lever", metal="kit_steel", kick=True, closed_by=True)
    long.rect(T.far, "kit_grey", 7.5, 8.5, 0, 2.2, .01)
    lay(T, long, [("meters", 11.0, {"n": 3}), ("gas", 13.6), ("cabinet", 5.4), ("tap", 16.5), ("bell", 9.6), ("camera", 6.6, {"y": 3.9})], top)
    lay(T, short, [("tap", 9.5), ("camera", 12.2, {"y": 3.9}), ("cabinet", 5.0)], top)


NEAR = {B655: .02, YAW: .035, KIL: .075, KCB: .012}
DO = {KIL: kilachand, TOWERS: towers, HOJO: hojo, KCB: classroom, S580: tower580, BANK: bank, YAW: yawkey,
      B655: beacon655, RALEIGH: raleigh, BUCK: buckminster}
BUILDINGS = set(DO)
