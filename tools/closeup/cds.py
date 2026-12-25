"""Close-up work on CDS, the Center for Computing & Data Sciences (665 Commonwealth Ave): the louvre
blades, the fins and guards of the terraces, the doors, the lobby's kerb and joints, the slatted
underside. The shape itself is landmark_cds() in the generator, which leaves its frame and its walls in
pod.cds. Sources and what is not known: refs/survey/cds-as-built.md.

Everything is in the building's own grid (u east along Comm Ave from the south-west corner, v north).
The generator's right order of things: blades and fins read from across the street (detail tier), their
floor joints and all the rest only from close by.
"""
from . import kit as K

G = None

BUILDINGS = {"way/277434241"}

BLADE = (0.13, 0.09, 0.44)      # m: a louvre's front edge, and from where to where it stands out of the glass
LEAF, HEAD = 0.98, 2.75         # m: one door leaf


def finish(mesh, b, ctx, vols, top):
    C = next((v.cds for v in vols if hasattr(v, "cds")), None)
    if C is None:
        return
    X = C["to_xy"]
    d, m = mesh.detail, mesh.close
    wall = lambda p, q: K.Wall(X(*p), X(*q))
    tower(d, m, C, wall)
    podium(d, m, C, wall)
    terraces(d, C, X, wall)
    lobby(d, m, ctx, C, wall)
    soffit(m, ctx, X)


# ---- louvres -----------------------------------------------------------------------------------

def blades(d, m, w, y0, y1, storeys, per, way, u0=None, u1=None, foot=None, close=False):
    """Louvres on the painted lines between u0 and u1: per to a module, way 1 leaning "/", -1 "\\"."""
    u0, u1 = 0.0 if u0 is None else u0, w.L if u1 is None else u1
    mod = w.L / (3 * G.cds_tiles(w.L))
    fl = (y1 - y0) / storeys
    s, k, (wd, o0, o1) = mod / per, mod / fl, BLADE
    h, n0 = wd / 2, -int((y1 - y0) * k / s) - 1
    P = lambda u, y, o: w.P(u if way > 0 else w.L - u, y, o)
    a0, a1 = (u0, u1) if way > 0 else (w.L - u1, w.L - u0)
    for c in range(n0, int(w.L / s) + 2):
        x = lambda y: c * s + k * (y - y0)
        lo, hi = max(y0, y0 + (a0 - .06 - c * s) / k), min(y1 + .12, y0 + (a1 + .06 - c * s) / k)
        if foot:
            for _ in range(8):
                lo = max(lo, foot(x(lo)))
        if hi - lo < .35:
            continue
        a, z = x(lo), x(hi)
        for q in ([(a - h, lo, o1), (a + h, lo, o1), (z + h, hi, o1), (z - h, hi, o1)],
                  [(a - h, lo, o0), (a - h, lo, o1), (z - h, hi, o1), (z - h, hi, o0)],
                  [(a + h, lo, o1), (a + h, lo, o0), (z + h, hi, o0), (z + h, hi, o1)]):
            d.face("cds_louvre", [P(*p) for p in (q if way > 0 else q[::-1])])
        if not close:
            continue
        q = [(a - h, lo, o0), (a + h, lo, o0), (a + h, lo, o1), (a - h, lo, o1)]
        m.face("cds_louvre", [P(*p) for p in (q if way > 0 else q[::-1])])
        for j in range(storeys + 1):                    # cut at every floor, a dark bracket behind the joint
            y = y0 + fl * j
            if not lo + .1 < y < hi - .02:
                continue
            q = [(x(y) - h, y - .012, o1 + .003), (x(y) + h, y - .012, o1 + .003), (x(y) + h, y + .012, o1 + .003), (x(y) - h, y + .012, o1 + .003)]
            m.face("kit_seal", [P(*p) for p in (q if way > 0 else q[::-1])])
            uu = x(y) if way > 0 else w.L - x(y)
            w.box(m, "cds_doorframe", uu - .11, uu + .11, y - .05, y + .05, .01, o0 + .05, "fb")


def joints(m, w, side, y0, y1, storeys):
    """The mirror panels are lapped at every floor; a dark cap at each side of the glass between them."""
    n = 3 * G.cds_tiles(w.L)
    mod, (pw, pr, dp) = w.L / n, G.CDS_TOOTH
    way = -1 if side in "NW" else 1
    P = lambda u, y, o: w.P(u if way > 0 else w.L - u, y, o)
    put = lambda mat, q: m.face(mat, [P(*p) for p in (q if way > 0 else q[::-1])])
    for k in range(n):
        a, b, c = k * mod, (k + pw) * mod, (k + pw + pr) * mod
        for j in range(1, storeys):
            y = y0 + (y1 - y0) * j / storeys
            put("kit_seal", [(a, y - .01, .044), (b, y - .01, dp + .004), (b, y + .01, dp + .004), (a, y + .01, .044)])
            put("kit_seal", [(b, y - .01, dp + .004), (c, y - .01, .044), (c, y + .01, .044), (b, y + .01, dp + .004)])
        uu = c + .03 if way > 0 else w.L - c - .03
        w.box(m, "cds_doorframe", uu - .025, uu + .025, y0, y1, 0, .06, "flr")


def tower(d, m, C, wall):
    for r, f0, y0, y1, n, out in C["blocks"]:
        near = f0 < 10
        for side in "SENW":
            p, q = G.cds_side(r, side)
            if side in out:
                crown = f0 == 17
                if crown and side == "E":
                    q = (q[0], G.CDS_COURT)
                blades(d, m, wall(p, q), y0, y1, n, 1 if crown and side == "N" else 2, 1 if side in "SE" else -1, close=near)
                continue
            w = wall(p, q)
            low = G.CDS_TERRACE_SIDE[f0] == side or f0 == 5 and side == "E"
            ya = y0 + (y1 - y0) / n if low else y0
            if near:
                joints(m, w, side, ya, y1, n - (1 if low else 0))
            if low and f0 != 5:                          # behind a terrace only the rust returns come down to the deck
                k3 = 3 * G.cds_tiles(w.L)
                mod, (pw, pr, dp) = w.L / k3, G.CDS_TOOTH
                for k in range(k3):
                    u = (k + pw + pr / 2) * mod
                    u = u if side in "SE" else w.L - u
                    for t in (1, -1):
                        d_ = [(u, y0 + .4, .02), (u, y0 + .4, dp), (u, ya, dp), (u, ya, .02)]
                        d.face("cds_louvre", [w.P(*x) for x in d_[::t]])
        if f0 == 17:
            # dark intake panels high on the south and west walls (slot from the south-west corner, storey of the
            # block; photos); braces behind the bare glass of the court
            fl = (y1 - y0) / 3
            for side, slots in (("S", ((14, 1), (15, 1))), ("W", ((19, 2), (13, 1), (13, 2)))):
                w = wall(*G.cds_side(r, side))
                mod, (pw, pr, _) = w.L / (3 * G.cds_tiles(w.L)), G.CDS_TOOTH
                for k, j in slots:
                    u = sorted(((k + pw + pr + .03) * mod, (k + 1) * mod))
                    u = u if side == "S" else [w.L - u[1], w.L - u[0]]
                    w.rect(d, "cds_vent", u[0], u[1], y0 + fl * j + .3, y0 + fl * (j + 1) - .2, .03)
            w = wall((r[2], G.CDS_COURT), (r[2], r[3]))
            for a, z in ((0.3, w.L / 2), (w.L - .3, w.L / 2)):
                brace(d, w, a, y0, z, y1)


def brace(d, w, u0, y0, u1, y1, wd=0.24):
    """A steel diagonal that shows through the glass: laid on it, just in front of the lit panes."""
    q = [(u0 - wd / 2, y0, .02), (u0 + wd / 2, y0, .02), (u1 + wd / 2, y1, .02), (u1 - wd / 2, y1, .02)]
    w.face(d, "cds_brace_metal", q)


# ---- podium ------------------------------------------------------------------------------------

def podium(d, m, C, wall):
    U, V, VE, UW = 87.04, 36.2, 22.2, 40.26
    y0, y1 = G.CDS_Y2, G.CDS_POD
    fl = (y1 - y0) / 3
    blades(d, m, wall((0, V), (0, 0)), y0 + fl, y1, 2, 2, -1, close=True)
    s = wall((0, 0), (U, 0))
    cut = 7 * s.L / G.cds_tiles(U)
    blades(d, m, s, y0, y1, 3, 2, 1, u1=cut, foot=G.cds_louvre_foot, close=True)
    blades(d, m, s, y0, y1, 3, 1, 1, u0=cut, foot=G.cds_louvre_foot, close=True)
    for a, z in ((36.4, 39.6), (42.8, 39.6), (43.2, 46.4), (49.6, 46.4)):
        brace(d, s, a, y0 + fl, z, y1, .2)
    for p, q, side in (((U, 0), (U, VE), "E"), ((U, VE), (49.0, VE), "N"), ((UW, VE), (UW, V), "E"), ((UW, V), (0, V), "N")):
        joints(m, wall(p, q), side, y0, y1, 3)
    # mullions of the clear glass: floor 2 on Granby St and the south-west, and the court's hall
    for w, a, z, lo, hi in ((wall((0, V), (0, 0)), 0, V, y0, y0 + fl), (s, 0, 15.3, y0, y0 + fl), (wall((49.0, VE), (UW, VE)), 0, 8.7, y0, y1)):
        mod = w.L / (3 * G.cds_tiles(w.L))
        K.curtain_caps(m, w, [mod * k for k in range(int(z / mod) + 1)], [lo + fl] if hi - lo < 6 else [lo + fl, lo + 2 * fl], lo, hi,
                       "cds_doorframe", a, z, .05, .06, effort=1)


# ---- terraces ----------------------------------------------------------------------------------

def terraces(d, C, X, wall):
    """Glass guards set in from the edge, and the pale window-cleaning davits that stand on some roofs."""
    def guard(p, q, y):
        w = wall(p, q)
        w.rect(d, "glass_rail", 0, w.L, y + .05, y + 1.05, 0)
        wall(q, p).rect(d, "glass_rail", 0, w.L, y + .05, y + 1.05, 0)
        K.Wall(w.a, w.b, tops=True).box(d, "cds_edge_metal", 0, w.L, y + 1.03, y + 1.08, -.03, .03, "fkt")
    guard((1.2, 1.4), (52.0, 1.4), G.CDS_POD)
    guard((1.2, 7.4), (1.2, 1.4), G.CDS_POD)
    for side, s, b, y in C["decks"]:
        (p, q) = G.cds_side(b, {"S": "S", "N": "N", "W": "W", "E": "E"}[side])
        guard(p, q, y)
    for (u, v, y, du, dv) in ((10.5, 1.0, 65.9, -1, 0), (18.0, 1.0, 65.9, -1, 0), (42.3, 3.0, 52.6, 0, 1), (41.8, 41.8, 43.7, -1, 0), (1.2, 40.5, 30.1, 0, -1)):
        w = K.Wall(X(u, v), X(u + du * 3.2, v + dv * 3.2), tops=True)
        w.box(d, "cds_portal_steel", 0, .16, y, y + 2.0, -.08, .08, "flrk")
        w.box(d, "cds_portal_steel", -.1, 3.2, y + 2.0, y + 2.14, -.07, .07, "fktb")


# ---- the lobby ---------------------------------------------------------------------------------

def doors(d, m, w, u, pairs, portal=False):
    """Pairs of glazed doors in the lobby's glass, frames only: the wall's own pane and its light show
    through. Returns (from, to) along the wall."""
    W = pairs * 2 * LEAF + (pairs - 1) * .12
    a, z = u - W / 2, u + W / 2
    fm = "cds_doorframe"
    for t in (d, m):                                    # from across the street only the outline
        o = .10 if t is d else .13
        for x0, x1, y0, y1 in ((a - .08, a, 0, HEAD + .08), (z, z + .08, 0, HEAD + .08), (a, z, HEAD, HEAD + .08)):
            w.box(t, "cds_portal_steel" if portal else fm, x0, x1, y0, y1, 0, o, "flr" if t is m else "f")
    if portal:                                          # a bright steel frame of its own round the main doors, as high as the glass
        for x in (a - .32, z + .2):
            w.box(d, "cds_portal_steel", x, x + .12, 0, 4.2, 0, .28, "flr")
        w.box(d, "cds_portal_steel", a - .32, z + .32, 4.2, 4.34, 0, .28, "fb")
    x = a
    for k in range(pairs):
        for j in (0, 1):
            u0, u1 = x + j * LEAF + .008, x + (j + 1) * LEAF - .008
            for s0, s1, y0, y1 in ((u0, u0 + .055, .01, HEAD - .01), (u1 - .055, u1, .01, HEAD - .01), (u0 + .055, u1 - .055, .01, .24), (u0 + .055, u1 - .055, HEAD - .09, HEAD - .01)):
                w.box(m, fm, s0, s1, y0, y1, 0, .07, "flrt" if y1 < 1 else "flrb" if y0 > 2 else "flr")
            uh = u1 - .1 if j == 0 else u0 + .1
            K.pull(m, w, uh, .45, 2.1, .07, "kit_steel", .016)
            w.box(m, "kit_steel", *sorted((u0 if j == 0 else u1, (u0 + .3) if j == 0 else (u1 - .3))), HEAD - .08, HEAD - .02, .07, .12, "flrb")
        x += 2 * LEAF
        if k < pairs - 1:
            w.box(m, fm, x, x + .12, 0, HEAD, 0, .11, "flr")
            x += .12
    w.box(m, "kit_steel", a, z, 0, .015, 0, .16, "ft")
    w.box(m, "kit_steel", z + .45, z + .57, .9, 1.05, 0, .03, "flrtb")     # push plate
    return (a - .34, z + .34) if portal else (a - .1, z + .1)


def lobby(d, m, ctx, C, wall):
    for p, q, what, arc in C["walls"]:
        w = wall(p, q)
        if what == "round":
            for s, e in zip(arc, arc[1:]):
                wall(s, e).box(m, "cds_stone", 0, G.dist(s, e), 0, .16, 0, .1, "ft")
            continue
        mid = ((p[0] + q[0]) / 2, (p[1] + q[1]) / 2)
        if what == "stone":
            if mid[1] > 30 and w.L > 20:                 # the lane: loading door, service door, a duct grille
                at = lambda u: p[0] - u
                r = K.Rect(at(38.6), at(31.7), 0, 4.3)
                w.rect(d, "cds_edge_metal", r.u0, r.u1, 0, r.y1, .02)
                K.overhead_door(m, w.out(.03), r, "slats", "cds_edge_metal", "cds_doorframe", slat=.2, hood=0)
                K.door(m, w, at(30.2), 0, .95, 2.15, 1, "flush", "cds_edge_metal", "cds_doorframe", handle="lever", metal="kit_steel", closed_by=True, far=d)
                K.louvre(m, w, K.Rect(at(27.5), at(23.5), 2.6, 4.6), "cds_edge_metal", .16)
            continue
        gap = None
        if abs(mid[1] - 5.2) < .6 and p[0] < 10:         # under the south-west overhang: the main doors
            gap = doors(d, m, w, 10.6 - p[0], 2, True)
        elif 80 < mid[0] < 85 and mid[1] < 6 and abs(p[1] - q[1]) < .5:   # under the east end
            gap = doors(d, m, w, w.L / 2, 2)
        elif abs(mid[0] - 13.1) < .4 and mid[1] > 30:    # north-west recess
            gap = doors(d, m, w, p[1] - 33.4, 1)
        elif 20 < mid[1] < 24 and mid[0] < 60:           # from the court
            gap = doors(d, m, w, p[0] - 51.0, 1)
        gaps = [gap] if gap else []
        for a, z in w.spans(gaps):
            w.box(m, "cds_stone", a, z, 0, .16, 0, .1, "flrt")
        mod = w.L / (3 * G.cds_tiles(w.L))
        for k in range(1, round(w.L / mod)):
            y = HEAD + .1 if any(g0 < k * mod < g1 for g0, g1 in gaps) else .16
            w.box(m, "kit_seal", k * mod - .012, k * mod + .012, y, G.CDS_Y2, 0, .015, "f")
        w.box(m, "cds_doorframe", 0, w.L, G.CDS_Y2 - .13, G.CDS_Y2 - .05, 0, .06, "fb")


# ---- the slatted underside -----------------------------------------------------------------------

SLAT, PITCH, DROP = 0.085, 0.155, 0.055

def soffit(m, ctx, X):
    """Narrow timber slats over a dark void, a plain board every couple of metres with pairs of small
    round lamps in it, lit after dark."""
    Y, top = G.CDS_Y2, G.cds_slope
    slope = lambda u, v: top(u)
    flat = lambda u, v: Y

    def down(mat, q):                                   # q: (u, v, y), any order that goes round
        g = [(X(u, v)[0], y, -X(u, v)[1]) for u, v, y in q]
        G.lmb_quad(m, mat, g, (0, -1, 0))

    def field(u0, v0, u1, v1, along, y=flat, boards=()):
        down("cds_slot_wood", [(u0, v0, y(u0, v0) - .006), (u1, v0, y(u1, v0) - .006), (u1, v1, y(u1, v1) - .006), (u0, v1, y(u0, v1) - .006)])
        a, z = (u0, u1) if along == "v" else (v0, v1)
        n = int((z - a) / PITCH)
        for k in range(n):
            s = a + (z - a) * (k + .5) / n
            hit = next((c for c in boards if abs(c - s) < .2), None)
            if hit is not None:
                continue
            strip(s - SLAT / 2, s + SLAT / 2, u0, v0, u1, v1, along, y, True)
        for c in boards:
            strip(c - .17, c + .17, u0, v0, u1, v1, along, y, False)

    def strip(s0, s1, u0, v0, u1, v1, along, y, sides):
        q = [(s0, v0), (s1, v0), (s1, v1), (s0, v1)] if along == "v" else [(u0, s0), (u1, s0), (u1, s1), (u0, s1)]
        down("cds_timber", [(u, v, y(u, v) - DROP) for u, v in q])
        for s, t in ((s0, -1), (s1, 1)) if sides else ():
            e = [(s, v0), (s, v1)] if along == "v" else [(u0, s), (u1, s)]
            g = [(X(u, v), y(u, v) - dy) for (u, v), dy in ((e[0], DROP), (e[1], DROP), (e[1], .006), (e[0], .006))]
            o, i = X(0, 0), (X(t, 0) if along == "v" else X(0, t))
            G.lmb_quad(m, "cds_timber", [(p[0], yy, -p[1]) for p, yy in g], (i[0] - o[0], 0, -(i[1] - o[1])))

    def lamps(p, q, every, y=flat):
        w = K.Wall(X(*p), X(*q))
        n = max(1, round(w.L / every))
        for k in range(n):
            for du in (-.14, .14):
                s = w.L * (k + .5) / n + du
                f = s / w.L
                K.downlight(m, w, s, 0, y(p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f) - DROP, .06, sides=6, ctx=ctx, effort=1)

    s0 = G.CDS_SLOPE[0]
    field(.1, .1, 5.15, 36.1, "v", boards=(1.75, 3.6))
    field(5.15, 30.85, 13.0, 36.1, "v", boards=(8.6,))
    field(5.15, .1, s0, 5.15, "u", boards=(1.75, 3.6))
    field(s0, .1, G.CDS_JOG, 4.85, "u", slope, boards=(1.75, 3.6))
    field(80.3, .1, 86.95, 4.8, "v", boards=(82.2, 85.9))
    field(85.4, 4.8, 86.95, 18.2, "v", boards=(85.9,))
    field(80.0, 18.4, 86.95, 22.1, "v", boards=(82.2, 85.9))
    for c in (1.75, 3.6):
        lamps((c, 35.0), (c, 1.0), 4.4)
        lamps((6.0, c), (s0, c), 3.6)
        lamps((s0, c), (34.0, c), 4.4, slope)
    lamps((8.6, 35.8), (8.6, 31.2), 2.6)
    lamps((82.2, 4.6), (82.2, .4), 2.4)
    lamps((85.9, 21.0), (85.9, .5), 4.4)
