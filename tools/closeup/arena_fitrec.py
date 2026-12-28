"""Agganis Arena (way/102384832), FitRec (way/102385045) and what stands on the brick plaza between them.

The generator's landmarks "arena" and "fitrec" are arena() and fitrec() here. Both are built from
points, heights and photos listed in refs/survey/realism/arena_fitrec_as_built.md; what is not known is
marked ESTIMATE here and NOT RESOLVED there. All plan points below are world metres (x east, z south),
heights are above the plaza at the arena's front; the game's ground is level, so there are no steps.

Three tiers as everywhere: volumes, glass and canopies on the mesh (they make the silhouette and stop
the player), window bars, joints, poles and the statue's figure on mesh.detail, door pulls, lamps and
paving-edge work on mesh.close. No lettering but the arena's one name, on the bow's east end; the flags
are plain cloths, the statue has no face and no plaque text.
"""
import math

from . import kit as K
from .land import foot, lowered

G = None

BUILDINGS = {"way/102384832", "way/102385045"}      # built whole by the two landmark functions; no finish()

PLAIN = {
    "af_brick": (144, 108, 97), "af_soldier_brick": (126, 93, 84),
    "af_base_stone": (207, 192, 170), "af_joint_trim": (152, 139, 114), "af_course_stone": (190, 179, 159),
    "af_alu": (218, 217, 213), "af_alu_line": (176, 175, 171), "af_taupe_metal": (206, 182, 167), "af_soffit_metal": (222, 210, 196),
    "af_mullion": (223, 224, 221), "af_louvre": (58, 60, 62), "af_dock_steel": (150, 152, 150),
    "af_blind_glass": (176, 208, 198), "af_blue_glass": (112, 152, 157), "af_dark_glass": (43, 50, 52),
    "af_white_roof": (237, 237, 234), "af_dark_roof": (75, 80, 88),
    "af_bed_stone": (200, 174, 134), "af_granite": (142, 138, 132), "af_soil": (74, 60, 48), "af_shrub": (92, 122, 66),
    "af_flower_plant": (214, 178, 74), "af_heather_plant": (150, 124, 178), "af_pink_plant": (192, 88, 128),
    "af_leaf": (104, 136, 74), "af_leaf_dark": (70, 98, 52), "af_flower_leaf": (224, 190, 84), "af_heather_leaf": (164, 136, 192), "af_pink_leaf": (206, 98, 142),
    "af_bronze": (94, 78, 62), "af_pole_steel": (166, 170, 174), "af_iron": (30, 29, 28),
    "af_flag_green_fabric": (38, 104, 72), "af_flag_red_fabric": (112, 34, 40), "af_flag_white_fabric": (226, 226, 220),
    "af_flag_dark_fabric": (46, 40, 48), "af_flag_orange_fabric": (212, 92, 44), "af_flag_blue_fabric": (44, 62, 122),
    "af_flag_navy_fabric": (32, 40, 74), "af_flag_crimson_fabric": (140, 32, 48), "af_flag_yellow_fabric": (222, 184, 62),
    "af_flag_sky_fabric": (108, 166, 212), "af_flag_purple_fabric": (88, 54, 122),
}

BRICK, SOLDIER, BASE, JOINT, COURSE = "af_brick", "af_soldier_brick", "af_base_stone", "af_joint_trim", "af_course_stone"
ALU, LINE, TAUPE, SOFFIT, BAR = "af_alu", "af_alu_line", "af_taupe_metal", "af_soffit_metal", "af_mullion"
DECK = "af_dark_roof"

FOOT = -0.2                    # walls start a little under the ground
BAY = 6.1                      # m: one tall window and one pier, on both fronts
EVENING = (16.0, 23.6)         # lobbies and pavilions
DIM = (16.4, 23.2)

# ---- the arena -----------------------------------------------------------------------------------
BOW = [(-877, -188.4), (-873, -186.3), (-869, -184.3), (-865, -182.6), (-861, -181.4), (-857, -180.3), (-853, -179.5),
       (-849, -178.7), (-845, -178.4), (-839, -178.1), (-833, -178.4), (-829, -178.8), (-825, -179.6), (-823, -180.1)]
BOW_BACK = [(-822.2, -190.9), (-870.8, -199.0)]                     # the bow's roof ends here
SE_GLASS = [(-822.5, -184.5), (-811.5, -188.2), (-810.3, -196.0)]   # the two entrance pavilions
SW_GLASS = [(-883.5, -208.0), (-884.5, -200.3), (-876.0, -193.5)]   # (north to south: outside on the right)
SE_CANOPY = [(-829.6, -178.75), (-828.6, -176.7), (-821.0, -178.3), (-806.3, -185.0), (-804.45, -195.1)]
SW_CANOPY = [(-889.9, -208.9), (-891.2, -198.8), (-880.2, -187.6), (-871.0, -182.9), (-870.0, -184.8)]
SCREEN_E, SCREEN_W = (-811.6, -199.4), (-878.5, -215.0)             # the pale screens over the pavilions' roofs
Y_BOW, Y_PAV, Y_LOW, Y_DECK, Y_NORTH = 14.9, 10.8, 11.0, 10.4, 13.7
BARREL = dict(c=(-840.0, -252.5), hu=50.5, hv=33.0, r=27.0, edge=14.8, crown=19.75)
UNITS = [(-870.3, -207.4, 35), (-854.6, -200.4, 30), (-838.0, -197.4, -7), (-820.6, -200.4, -22),
         (-855.0, -305.0, -21), (-837.4, -306.4, -14), (-820.8, -303.8, 35), (-804.6, -296.0, 38)]
ARENA_FLAGS = ("green", "red", "white", "dark", "dark", "dark", "orange", "blue")
ALLEY_POLES = (-232.7, -238.7, -244.7, -250.7, -256.7, -262.2)     # z on the low east side; the seventh is on the wing
TILT = (0.1456, 0.9894)        # the bowl's long axis, in the plan (x, y north)

# ---- FitRec --------------------------------------------------------------------------------------
DRUM_C, DRUM_R = (-771.85, -183.54), 17.9
DRUM_ARC = (182.6, 281.2)      # degrees in the plan, from the lobby box round to the avenue front
DRUM_GROUND = 15.3             # the glass of the ground floor stands back behind round columns
FIT_BAYS = "WWBWWBWWBWWW"      # west to east: a tall window, or blank brick
FIT_FLAGS = ("navy", "crimson", "green", "white", "yellow", "sky", "orange", "crimson", "orange", "purple", "crimson", "white")


# ---- small helpers ---------------------------------------------------------------------------------

def loc(p):
    return (p[0], -p[1])


def W(p, q, tops=False):
    return K.Wall(loc(p), loc(q), tops=tops)


def rel(c, axis, u, v):
    """The world point u along the axis (x, y north) and v to its right, from the world point c."""
    return (c[0] + axis[0] * u + axis[1] * v, c[1] - (axis[1] * u - axis[0] * v))


def ringed(mesh, mat, pts, y, up=True, holes=()):
    mesh.flat(mat, [G.oriented([loc(p) for p in pts], True)] + [G.oriented([loc(p) for p in h], False) for h in holes], y, up)


def nearest(ring, p):
    return min(range(len(ring)), key=lambda i: math.dist(ring[i], p))


def shell(b, frame):
    """The mapped outline, counter-clockwise from above, 0.3 m out where the walls are drawn; world points."""
    ring = [frame.to_local(*p) for p in b.rings_ll[0][0]]
    ring = G.oriented(G.clean_ring(ring), True)
    return [(x, -y) for x, y in G.offset_ring(ring, G.WALL_OUT)]


def walk(ring, a, z):
    """The run of ring points from the one nearest a to the one nearest z, onwards."""
    i, j, n = nearest(ring, a), nearest(ring, z), len(ring)
    return [ring[(i + k) % n] for k in range((j - i) % n + 1)]


def on_line(p, q, z):
    t = (z - p[1]) / (q[1] - p[1])
    return (p[0] + (q[0] - p[0]) * t, z)


def panel(mesh, w, mat, u0, u1, y0, y1, holes=(), o=0.0):
    """A wall face with rectangular openings side by side in it."""
    at = u0
    for r in sorted(holes, key=lambda r: r.u0):
        w.rect(mesh, mat, at, r.u0, y0, y1, o)
        w.rect(mesh, mat, r.u0, r.u1, y0, r.y0, o)
        w.rect(mesh, mat, r.u0, r.u1, r.y1, y1, o)
        at = r.u1
    w.rect(mesh, mat, at, u1, y0, y1, o)


def niche(mesh, w, r, d, side, glass, o=0.0):
    """The sides of an opening and the glass at its back; returns the Wall the glass lies on."""
    u0, u1, y0, y1, k = r.u0, r.u1, r.y0, r.y1, o - d
    for q in ([(u0, y0, o), (u0, y0, k), (u0, y1, k), (u0, y1, o)], [(u1, y0, k), (u1, y0, o), (u1, y1, o), (u1, y1, k)],
              [(u0, y1, k), (u1, y1, k), (u1, y1, o), (u0, y1, o)], [(u0, y0, o), (u1, y0, o), (u1, y0, k), (u0, y0, k)]):
        w.face(mesh, side, q)
    w.rect(mesh, glass, u0, u1, y0, y1, k)
    return w.out(k)


def bars(d, w, us, ys, u0, u1, y0, y1, t=0.07, o=0.05, mat=BAR):
    for u in us:
        w.rect(d, mat, u - t / 2, u + t / 2, y0, y1, o)
    for y in ys:
        w.rect(d, mat, u0, u1, y - t / 2, y + t / 2, o + 0.004)


def lit(ctx, w, u0, u1, y0, y1, on=EVENING, mat="lit_neutral", o=0.02):
    if ctx.lit is not None and u1 - u0 > .1:
        ctx.lit.wall(mat, w.at(u0, o), w.at(u1, o), y0, y1, (on[0], on[0], on[1], on[1]))


def base_joints(d, w, u0, u1, y0, y1, o, gaps=(), step=0.62, mat=JOINT):
    """The deep level joints of the precast base."""
    n = max(1, round((y1 - y0) / step))
    for k in range(1, n):
        y = y0 + (y1 - y0) * k / n
        for a, z in w.spans([(g.u0, g.u1) for g in gaps if g.y0 < y < g.y1], u0, u1):
            w.rect(d, mat, a, z, y - .03, y + .03, o + .006)


def tall_window(mesh, ctx, w, u, glass, on):
    """Two broad lights of six rows between narrow side lights of twelve, a pale panel at the head."""
    r = K.Rect(u - 2.0, u + 2.0, 6.3, 13.0)
    back = niche(mesh, w, r, .28, BRICK, glass)
    d, head = mesh.detail, 12.4
    back.rect(mesh, ALU, r.u0, r.u1, head, r.y1, .02)
    a, z = r.u0 + .52, r.u1 - .52
    bars(d, back, (r.u0 + .05, a, u, z, r.u1 - .05), [r.y0 + .05, head] + [r.y0 + (head - r.y0) * k / 6 for k in range(1, 6)], r.u0, r.u1, r.y0, r.y1, .09)
    for s0, s1 in ((r.u0, a), (z, r.u1)):
        for k in range(6):
            y = r.y0 + (head - r.y0) * (k + .5) / 6
            back.rect(d, BAR, s0, s1, y - .03, y + .03, .05)
    lit(ctx, back, r.u0, r.u1, r.y0, head, on)
    return r


def low_window(mesh, ctx, w, u, y0, y1, half=2.0, glass="af_dark_glass", on=EVENING, o=.1, d0=.3):
    """The wide window of the base: four lights under a transom."""
    r = K.Rect(u - half, u + half, y0, y1)
    back = niche(mesh, w, r, d0, BASE, glass, o)
    n = 4 if half > 1.5 else 3
    bars(mesh.detail, back, [r.u0 + r.w * k / n for k in range(n + 1)], (y0 + .05, y0 + r.h * .42, y1 - .8, y1 - .05), r.u0, r.u1, y0, y1, .09)
    lit(ctx, back, r.u0, r.u1, y0, y1, on)
    return r


def doors(mesh, w, u, pairs=1, head=2.6, leaf=.98, m=None):
    """Pairs of glazed doors set in a glass wall: pale frames and rails, long pulls."""
    d, m = mesh.detail, m or mesh.close
    half = pairs * leaf + (pairs - 1) * .06
    for x in (u - half - .1, u + half):
        w.box(d, BAR, x, x + .1, 0, head + .12, 0, .14, "flr")
    w.box(d, BAR, u - half, u + half, head, head + .12, 0, .14, "fb")
    for k in range(pairs):
        c = u + (2 * k - pairs + 1) * (leaf + .06)
        for s in (-1, 1):
            a, z = sorted((c + s * .015, c + s * (leaf - .01)))
            for q in ((a, a + .11, .02, head), (z - .11, z, .02, head)):
                w.rect(d, BAR, *q, .1)
            for q in ((a + .11, z - .11, .02, .3), (a + .11, z - .11, head - .13, head), (a + .11, z - .11, 1.0, 1.1)):
                w.rect(d, BAR, *q, .1)
            x = c + s * .17
            K.tube(m, w, [(x, .95, .16), (x, 1.55, .16)], K.round_section(.016, 6), "af_iron")
    return (u - half - .1, u + half + .1)


def arena_doors(mesh, w, u, pairs=1):
    """Pairs of the arena's public doors, each in a frame of its own (each opens by itself). Drawn with the kit's doors and not with doors() above:
    only those are written into facades.json, and a door that is not there never opens (the building stays shut)."""
    r = [K.door_bank(mesh.detail, w, u + (k - (pairs - 1) / 2) * 2.15, "2", width=.98, height=2.5, transom=0, mat=BAR, glass="glass_door", handle="pull",
                     metal="af_iron", jamb=.09, o=.07) for k in range(pairs)]
    return (r[0].u0, r[-1].u1)


def pole(mesh, w, u, flag, y0=7.5, top=13.0, turn=0.0, strip=True):
    """A pale strip on the pier, a bracket of three fins and a pole leaning out, with a limp plain cloth."""
    d = mesh.detail
    lean = math.tan(math.radians(17))
    if strip:
        w.box(d, COURSE, u - .25, u + .25, 7.1, 12.1, 0, .05, "flr")
    P = lambda s: (u, y0 + s, .3 + s * lean)
    for k in range(3):
        y = y0 + .02 + .3 * k
        w.box(d, "af_iron", u - .15, u + .15, y, y + .16, .05, .42 + .3 * k * lean, "flrtb")
    K.tube(d, w, [P(0), P(top - y0)], K.round_section(.055, 5), "af_pole_steel", caps=(False, True))
    K.lathe(d, w, P(top - y0 + .04), [(0, -.09), (.08, 0), (0, .09)], "kit_white", sides=4, back=True)
    if flag:
        mat = f"af_flag_{flag}_fabric"
        a, b = P(top - y0 - .1), P(top - y0 - 1.35)
        s = -1 if turn < 0 else 1
        c, e = (u + s * .16, a[1] - .95, a[2] + .42), (u + s * .42, b[1] - .75, b[2] + .3)
        for t in ((a, b, e), (a, e, c)):
            w.face(d, mat, t)
            w.face(d, mat, t[::-1])


def coping(mesh, w, y, h=.5, out=.14, mat=COURSE, turn=None):
    """turn: degrees between this wall and the next ones; the band runs on to the mitre, so that no sky
    shows through at an outer corner."""
    e = out * math.tan(math.radians((90 if turn is None else turn) / 2))
    K.Wall(w.a, w.b, tops=True).box(mesh, mat, -e, w.L + e, y - h, y, 0, out, "fblrt" if turn is None else "fbt")


def low_edge(mesh, w, y_deck, y):
    """The parapet's top and inner side, seen from above."""
    K.Wall(w.b, w.a, tops=True).box(mesh, COURSE, 0, w.L, y_deck, y, -.001, .35, "ft")


def shift(pts, d):
    """An open plan line moved d metres to its left (into the building when the outside is on the right)."""
    out = []
    P = [loc(p) for p in pts]
    for i, p in enumerate(P):
        ns = [G.right_normal(*q) for q in ([(P[i - 1], p)] if i else []) + ([(p, P[i + 1])] if i + 1 < len(P) else [])]
        mx, my = sum(n[0] for n in ns), sum(n[1] for n in ns)
        L = math.hypot(mx, my)
        k = d / max(.5, (mx * ns[0][0] + my * ns[0][1]) / L)
        out.append((p[0] - mx / L * k, -(p[1] - my / L * k)))
    return out


def canopy(mesh, ctx, outer, inner, top=5.15, lip=.2, slope=1.35, under=4.62, lamps=2.6):
    """A thin-edged roof round a corner: a sloping taupe underside at the edge, a level soffit behind it with
    pale beams, small lamps. outer: its edge, outside on the right; inner: the wall it hangs on, the same way."""
    ringed(mesh, SOFFIT, outer + inner[::-1], top)
    inside = shift(outer, slope)
    inside[0], inside[-1] = outer[0], outer[-1]
    for i, (p, q) in enumerate(zip(outer, outer[1:])):
        w = W(p, q)
        w.rect(mesh, TAUPE, 0, w.L, top - lip, top, 0)
        a, b = inside[i], inside[i + 1]
        yl = lambda k: top - lip if k in (0, len(outer) - 1) else under
        G.lmb_quad(mesh, TAUPE, [(p[0], top - lip, p[1]), (q[0], top - lip, q[1]), (b[0], yl(i + 1), b[1]), (a[0], yl(i), a[1])], (w.n[0] * .5, -1.0, -w.n[1] * .5))
        if yl(i) != yl(i + 1):                  # at its two ends the slope runs out above the soffit: the wedge between them
            h, l = (a, b) if yl(i) > yl(i + 1) else (b, a)
            G.lmb_quad(mesh, TAUPE, [(h[0], top - lip, h[1]), (h[0], under, h[1]), (l[0], under, l[1])], (w.n[0], -.2, -w.n[1]))
        t = W(a, b)
        if lamps and t.L > 2:
            n = max(1, int(t.L // lamps))
            for k in range(n):
                K.downlight(mesh.close, t, t.L * (k + .5) / n, -.45, under, .09, ctx=ctx, on=16.2, off=30.0, effort=1)
    ringed(mesh, SOFFIT, inside + inner[::-1], under, False)


def curtain(mesh, ctx, w, y0, y1, rows, glass, every, on=EVENING, o=0.0, holes=(), light=True):
    """A glass wall of level bands: thin pale bars, `rows` high, uprights about `every` metres apart."""
    n = max(1, round(w.L / every))
    w.rect(mesh, glass, 0, w.L, y0, y1, o)
    d, us = mesh.detail, [w.L * k / n for k in range(n + 1)]
    for u in us:
        for a, z in ([(y0, y1)] if not any(g[0] < u < g[1] for g in holes) else [(2.72, y1)]):
            w.rect(d, BAR, max(0, u - .04), min(w.L, u + .04), a, z, o + .07)
    for k in range(rows + 1):
        y = y0 + (y1 - y0) * k / rows
        y = min(max(y, y0 + .04), y1 - .04)
        for a, z in w.spans([g for g in holes if y < 2.7]):
            w.rect(d, BAR, a, z, y - .035, y + .035, o + .075)
    if light:
        for a, z in zip(us, us[1:]):
            lit(ctx, w, a, z, y0 + .05, y1 - .05, on, o=o + .02)
    return us


def metal_top(mesh, w, y0, y1, courses, us):
    w.rect(mesh, ALU, 0, w.L, y0, y1, 0)
    for k in range(1, courses):
        y = y0 + (y1 - y0) * k / courses
        w.rect(mesh.detail, LINE, 0, w.L, y - .015, y + .015, .006)
    for u in us[1:-1]:
        w.rect(mesh.detail, LINE, u - .015, u + .015, y0, y1, .006)
    w.box(mesh, COURSE, 0, w.L, y1 - .12, y1 + .02, 0, .1, "fb")


def plain_side(mesh, w, kind, windows=(), ctx=None, louvres=True, blind=()):
    """One stretch of the arena's long sides: precast base, brick, and what closes it at the top.
    kind: "low" (parapet 11.0), "wing" (metal and louvres to 14.9), "north" (13.7). The upright joints
    in the brick are an ESTIMATE; no window is drawn where none is known. blind: middles of tall recesses
    filled with brick (seen at the alley; size by eye)."""
    holes = [low_window(mesh, ctx, w, u, .9, 3.6, 1.7, on=DIM) for u in windows]
    panel(mesh, w, BASE, -.1, w.L + .1, FOOT, 5.1, holes, .1)   # past the ends: the base stands proud at a corner
    K.Wall(w.a, w.b, tops=True).box(mesh, COURSE, 0, w.L, 4.95, 5.12, 0, .16, "ft")
    base_joints(mesh.detail, w, 0, w.L, 0, 4.95, .1, holes)
    top = {"low": Y_LOW - .45, "wing": 11.0, "north": Y_NORTH - .5}[kind]
    sunk = [K.Rect(u - 1.7, u + 1.7, 6.2, 9.7) for u in blind]
    panel(mesh, w, BRICK, 0, w.L, 5.1, top, sunk)
    for r in sunk:
        niche(mesh, w, r, .22, BRICK, SOLDIER)
    w.rect(mesh.detail, SOLDIER, 0, w.L, 5.14, 5.44, .008)
    w.rect(mesh.detail, SOLDIER, 0, w.L, top - .34, top - .06, .008)
    n = max(1, round(w.L / BAY))
    for k in range(1, 0 if blind else n):
        u = w.L * k / n
        w.rect(mesh.detail, SOLDIER, u - .03, u + .03, 5.5, top - .4, .01)
    if kind != "wing":
        coping(mesh, w, {"low": Y_LOW, "north": Y_NORTH}[kind], turn=0 if kind == "low" else 9)
        return
    w.box(mesh, COURSE, -.08, w.L + .08, 11.0, 11.4, 0, .08, "fb")      # on to the mitre at the corners
    w.rect(mesh, ALU, 0, w.L, 11.4, Y_BOW, 0)
    w.box(mesh, COURSE, -.1, w.L + .1, Y_BOW - .14, Y_BOW, 0, .1, "fb")
    n = max(1, round(w.L / 4.4))
    for k in range(n if louvres else 0):
        a, z = w.L * k / n + .12, w.L * (k + 1) / n - .12
        w.rect(mesh, "af_louvre", a, z, 12.1, 13.9, .012)
        for j in range(1, 6):
            y = 12.1 + 1.8 * j / 6
            w.rect(mesh.detail, LINE, a, z, y - .045, y + .045, .03)
    w.rect(mesh.detail, LINE, 0, w.L, 14.3, 14.33, .006)


# ---- the arena -------------------------------------------------------------------------------------

def arena(mesh, b, ctx):
    ring = shell(b, ctx.frame)
    d = mesh.detail
    se, ne = ring[nearest(ring, (-806.7, -186.3))], ring[nearest(ring, (-790.9, -294.8))]
    nw, sw = ring[nearest(ring, (-873.5, -308.6))], ring[nearest(ring, (-891.4, -199.6))]
    E, WW = (lambda z: on_line(se, ne, z)), (lambda z: on_line(sw, nw, z))
    side = (TILT[1], TILT[0])                       # the bowl's short axis, east: (x, z)
    into = lambda p, v: (p[0] + side[0] * v, p[1] + side[1] * v)

    facets = bow(mesh, ctx)

    # the two pavilions, their canopies, the precast walls beside them
    pavilion(mesh, ctx, SE_GLASS, doors_at=((0, .42, 2), (1, .5, 1)))
    pavilion(mesh, ctx, SW_GLASS, doors_at=((1, .62, 2), (0, .5, 1)))
    e0, w0 = E(-195.2), WW(-208.9)
    first, last = facets[0], facets[-1]
    x_e = (-829.6, -178.75)
    canopy(mesh, ctx, SE_CANOPY, [x_e, BOW[-1], SE_GLASS[0], SE_GLASS[1], SE_GLASS[2], e0])
    canopy(mesh, ctx, SW_CANOPY, [w0, SW_GLASS[0], SW_GLASS[1], SW_GLASS[2], BOW[0], (-870.0, -184.8)])
    ringed(mesh, DECK, [SE_GLASS[0], SE_GLASS[1], SE_GLASS[2], SCREEN_E, BOW_BACK[0]], 9.9)
    ringed(mesh, DECK, [SW_GLASS[2], BOW_BACK[1], SCREEN_W, SW_GLASS[0], SW_GLASS[1]], 9.9)
    for p, q in ((BOW_BACK[0], SCREEN_E), (SCREEN_W, BOW_BACK[1])):
        w = W(p, q)
        n = max(2, round(w.L / 3.4))
        metal_top(mesh, w, 9.9, 14.4, 5, [w.L * k / n for k in range(n + 1)])
        W(q, p).rect(mesh, ALU, 0, w.L, Y_DECK, 14.42, -.02)

    # the long sides; the north curve; the docks at its east end
    a = E(-229.0)
    b0, b1 = E(-263.0), ne
    plain_side(mesh, W(e0, a), "wing")
    # the alley: seven bare poles lean out over it (air photos 2023, 2025), brick recesses between them (photo set D)
    w = W(a, b0)
    at = [(-229.0 - z) / 34.0 * w.L for z in ALLEY_POLES]
    plain_side(mesh, w, "low", blind=[(p + q) / 2 for p, q in zip(at, at[1:])])
    for u in at:
        pole(mesh, w, u, None, 6.3, 12.8, strip=False)
    pole(mesh, W(e0, a), W(e0, a).L - 2.4, None, 6.3, 12.8, strip=False)
    plain_side(mesh, W(b0, b1), "wing")
    ne_in = ring[nearest(ring, (-798.2, -296.0))]
    plain_side(mesh, W(ne, ne_in), "wing")
    north = walk(ring, (-797.9, -298.0), (-864.2, -309.0))
    for i, (p, q) in enumerate(zip([ne_in] + north, north + [ring[nearest(ring, (-864.5, -306.9))]])):
        w = W(p, q)
        if w.L < .1:
            continue
        plain_side(mesh, w, "north")
        if i == 1:                                  # two dock doors, sill height ESTIMATE
            for u in (w.L * .28, w.L * .72):         # (on the yard, some 3 m under the plaza)
                with lowered(mesh, foot(w, u)):
                    w.box(mesh, "af_granite", u - 1.6, u + 1.6, FOOT, 1.1, .1, .34, "flrt")
                    dock_door(mesh, w, K.Rect(u - 1.35, u + 1.35, 1.1, 4.1))
        if i == 2:                                  # the drive-in door
            with lowered(mesh, foot(w, w.L / 2)):
                dock_door(mesh, w, K.Rect(w.L / 2 - 1.9, w.L / 2 + 1.9, 0, 4.27))
    nw_in = ring[nearest(ring, (-864.5, -306.9))]
    c, e, f, g = WW(-281.0), WW(-241.0), WW(-236.0), WW(-223.0)
    plain_side(mesh, W(nw_in, nw), "wing", (2.6, 6.6), ctx, louvres=False)     # plain metal over it (photo D)
    w = W(nw, c)
    plain_side(mesh, w, "wing", tuple(w.L * (k + .5) / 5 for k in range(5)), ctx)
    plain_side(mesh, W(c, e), "low")
    plain_side(mesh, W(e, f), "wing")
    plain_side(mesh, W(f, g), "low")
    plain_side(mesh, W(g, w0), "wing")
    # the south ends of the two front wings, beside the glass
    for p, q in ((into(e0, -7.0), e0), (w0, into(w0, 6.5))):
        w = W(p, q)
        plain_side(mesh, w, "wing")
    # one pole on each front wing (photos)
    pole(mesh, W(e0, a), 4.2, "white", 7.9, 14.2)
    w = W(g, w0)
    pole(mesh, w, w.L - 2.4, None, 7.9, 14.2)

    # behind: the inner sides of the wings, over the deck
    for pts in ([a, into(a, -7.0), into(e0, -7.0)], [ne_in, into(b0, -7.0), b0],
                [w0, into(w0, 6.5), into(g, 6.5), g][1:], [f, into(f, 6.0), into(e, 6.0), e], [c, into(c, 8.0), nw_in]):
        for p, q in zip(pts, pts[1:]):
            w = W(p, q)
            w.rect(mesh, ALU, 0, w.L, 9.9, Y_BOW, 0)
    for poly in ([e0, a, into(a, -7.0), into(e0, -7.0)], [b0, ne, ne_in, into(b0, -7.0)], [w0, into(w0, 6.5), into(g, 6.5), g],
                 [f, into(f, 6.0), into(e, 6.0), e], [c, into(c, 8.0), nw_in, nw]):
        ringed(mesh, DECK, poly, Y_BOW - .5)
    for p, q in ((a, b0), (c, e), (f, g)):
        low_edge(mesh, W(p, q), Y_DECK, Y_LOW)
    for p, q in zip([ne_in] + north, north + [nw_in]):
        low_edge(mesh, W(p, q), Y_DECK, Y_NORTH)
    ringed(mesh, DECK, [BOW_BACK[1], BOW_BACK[0], SCREEN_E, SE_GLASS[2], e0, ne, ne_in] + north + [nw_in, nw, w0, SW_GLASS[0], SCREEN_W], Y_DECK)

    top = barrel(mesh)
    for x, z, turn in UNITS:                        # the air units round the ends of the roof
        t = math.radians(-turn)
        mesh.box("af_white_roof", loc((x, z)), (math.cos(t), math.sin(t)), 5.6, 2.4, Y_DECK, 13.9, top_mat="af_white_roof")
    for z in (-249.0, -242.5, -236.5):              # three ducts to the bowl over the low east side
        mesh.box(ALU, loc((-802.6 + (z + 242.5) * -.147, z)), (TILT[1], -TILT[0]), 3.4, 1.3, Y_DECK, 14.0, top_mat=ALU)

    # what stops the player and the camera: the walls themselves; the canopies only overhead
    body = BOW + SE_GLASS + [e0, ne, ne_in] + north + [nw_in, nw, w0] + SW_GLASS
    ctx.record(G.offset_ring(G.oriented([loc(p) for p in body], True), -G.WALL_OUT), 0.0, Y_BOW)
    for o_, i_ in ((SE_CANOPY, [x_e, BOW[-1]] + SE_GLASS + [e0]), (SW_CANOPY, [w0] + SW_GLASS + [BOW[0], (-870.0, -184.8)])):
        ctx.record(G.oriented([loc(p) for p in o_ + i_[::-1]], True), 4.6, 5.15)

    plaza_west(mesh, ctx)
    return top


def bow(mesh, ctx):
    """The brick bow: nine equal flat facets, seven of them with a tall window."""
    d, P, acc = mesh.detail, BOW, [0.0]
    for p, q in zip(P, P[1:]):
        acc.append(acc[-1] + math.dist(p, q))

    def at(s):
        i = max(0, min(len(P) - 2, next((k for k in range(len(P) - 1) if acc[k + 1] >= s), len(P) - 2)))
        t = (s - acc[i]) / (acc[i + 1] - acc[i])
        return (P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t)
    L = acc[-1]
    step = min(BAY, L / 9)
    s0 = (L - 9 * step) / 2
    marks = [at(s0 + step * k) for k in range(10)]
    marks[0], marks[-1] = P[0], P[-1]
    facets = [W(p, q) for p, q in zip(marks, marks[1:])]
    for i, w in enumerate(facets):
        mid, holes, low = w.L / 2, [], []
        if 0 < i < 8:
            holes = [tall_window(mesh, ctx, w, mid, "af_blind_glass", DIM)]
        # base: a wide window, in the middle bay a pair of doors under a small flat roof
        if i == 4:
            r = K.Rect(mid - 2.0, mid + 2.0, 0, 3.9)
            back = niche(mesh, w, r, .3, BASE, "af_dark_glass", .1)
            g = arena_doors(mesh, back, mid)
            bars(d, back, (r.u0 + .05, (r.u0 + g[0]) / 2, (r.u1 + g[1]) / 2, r.u1 - .05), (2.9, 3.85), r.u0, r.u1, .02, 3.9, .09)
            lit(ctx, back, r.u0, r.u1, .05, 3.85)
            low = [r]
            w.box(mesh, TAUPE, mid - 3.6, mid + 3.6, 4.85, 5.1, .1, 1.7, "flrb")
            K.Wall(w.a, w.b, tops=True).box(mesh, TAUPE, mid - 3.6, mid + 3.6, 5.05, 5.11, .1, 1.7, "t")
        else:
            low = [low_window(mesh, ctx, w, mid, .6, 3.7)]
        panel(mesh, w, BASE, 0 if i else -.1, w.L if i < 8 else w.L + .1, FOOT, 5.1, low, .1)
        K.Wall(w.a, w.b, tops=True).box(mesh, COURSE, 0, w.L, 4.95, 5.12, 0, .16, "ft")
        base_joints(d, w, 0, w.L, 0, 4.95, .1, low)
        w.box(d, BASE, 0, .55, 0, 4.4, .1, .2, "frt")   # half a flat pier on each side of the joint
        w.box(d, BASE, w.L - .55, w.L, 0, 4.4, .1, .2, "flt")
        # brick, its courses, the string courses that stop a little way into the end bays
        panel(mesh, w, BRICK, 0, w.L, 5.1, 14.3, holes)
        w.rect(d, SOLDIER, 0, w.L, 5.16, 5.5, .008)
        w.rect(d, SOLDIER, 0, w.L, 13.92, 14.26, .008)
        a, z = (w.L - 1.0 if i == 0 else 0), (1.0 if i == 8 else w.L)
        w.box(mesh, COURSE, a, z, 6.05, 6.27, 0, .12, "flrt")
        w.box(mesh, COURSE, a, z, 13.02, 13.3, 0, .12, "flrb")
        for u0, u1 in (((a, z),) if not holes else ((0, holes[0].u0), (holes[0].u1, w.L))):
            w.rect(mesh, COURSE, u0, u1, 12.3, 13.02, .02)
        coping(mesh, w, Y_BOW, .6, .16, turn=8)
        if i:
            pole(mesh, w, .02, ARENA_FLAGS[i - 1], turn=-1 if i < 4 else 1)
        wall_lamp(mesh, ctx, w, .02 if i else .5)
    # the name, on the plain brick at the east end: the one the game always had (CLAUDE.md)
    name(d, facets[-1], "AGGANIS ARENA", facets[-1].L / 2 + .55, 9.4, 4.7, 1.05)
    # the ends and the back; roof
    for p, q, y in ((BOW[-1], SE_GLASS[0], FOOT), (SE_GLASS[0], BOW_BACK[0], 9.9), (SW_GLASS[2], BOW[0], FOOT), (BOW_BACK[1], SW_GLASS[2], 9.9)):
        w = W(p, q)
        if y < 0:
            w.rect(mesh, BASE, -.1, w.L + .1, FOOT, 5.1, .1)
            w.rect(mesh, BRICK, 0, w.L, 5.1, 14.3, 0)
        else:
            w.rect(mesh, BRICK, 0, w.L, y, 14.3, 0)
        coping(mesh, w, Y_BOW, .6, .16)
    w = W(*BOW_BACK)
    w.rect(mesh, ALU, 0, w.L, Y_DECK, Y_BOW, 0)
    ringed(mesh, DECK, marks + [SE_GLASS[0], BOW_BACK[0], BOW_BACK[1], SW_GLASS[2]], 14.1)
    for p, q in zip(marks, marks[1:]):
        low_edge(mesh, W(p, q), 14.1, Y_BOW)
    return facets


def wall_lamp(mesh, ctx, w, u):
    w.box(mesh.detail, "kit_lamp", u - .13, u + .13, 2.2, 2.75, .2, .32, "flrtb")
    K.glow(ctx, w, K.Rect(u - .13, u + .13, 2.2, 2.75), o=.33, mat="lit_soft", on=16.2, off=30.0)


def name(m, w, text, u, y0, width, h):
    """Raised letters, narrower than high; strokes joined up into few boxes. Never lit (LIT_SKIP_SCHEDULE)."""
    n = len(text) * 6 - 1
    px, py = width / n, h / 7
    for ci, ch in enumerate(text):
        rows = G.FONT.get(ch, G.FONT[" "])
        on = {(c, r) for r, row in enumerate(rows) for c, bit in enumerate(row) if bit == "1"}
        while on:
            c, r = min(on, key=lambda q: (q[1], q[0]))
            across = 1
            while (c + across, r) in on:
                across += 1
            down = 1
            while (c, r + down) in on:
                down += 1
            cells = {(c + k, r) for k in range(across)} if across >= down else {(c, r + k) for k in range(down)}
            on -= cells
            a, z = min(q[0] for q in cells), max(q[0] for q in cells) + 1
            t, b = min(q[1] for q in cells), max(q[1] for q in cells) + 1
            x = u - width / 2 + ci * 6 * px
            w.box(m, "kit_white", x + a * px - .014, x + z * px + .014, y0 + (7 - b) * py, y0 + (7 - t) * py, .03, .14, "fl" if a else "flb")


def pavilion(mesh, ctx, line, doors_at):
    """A corner entrance: glass to the canopy, a glass band over it, metal panels."""
    for i, (p, q) in enumerate(zip(line, line[1:])):
        w = W(p, q)
        holes = [arena_doors(mesh, w, w.L * t, n) for k, t, n in doors_at if k == i]
        us = curtain(mesh, ctx, w, 0.02, 4.9, 9, "af_dark_glass", 1.95, holes=holes)
        w.rect(mesh, ALU, 0, w.L, FOOT, .04, .02)
        w.rect(mesh, ALU, 0, w.L, 4.9, 5.35, .03)
        curtain(mesh, ctx, w, 5.35, 8.2, 4, "af_blue_glass", 1.95, on=DIM)
        metal_top(mesh, w, 8.2, Y_PAV, 3, us[::2] if us[-1] in us[::2] else us[::2] + [us[-1]])


def dock_door(mesh, w, r):
    w.box(mesh, "af_granite", r.u0 - .18, r.u1 + .18, r.y1, r.y1 + .22, .1, .22, "flrb")
    for a, z in ((r.u0 - .18, r.u0), (r.u1, r.u1 + .18)):
        w.box(mesh, "af_granite", a, z, max(0, r.y0), r.y1, .1, .22, "flr")
    w.rect(mesh, "af_dock_steel", r.u0, r.u1, r.y0, r.y1, .12)
    for k in range(1, 8):
        y = r.y0 + r.h * k / 8
        w.rect(mesh.detail, "af_granite", r.u0, r.u1, y - .02, y + .02, .128)


def barrel(mesh):
    """The white roof over the bowl: a round-cornered plan, arched across its short axis."""
    c, hu, hv, r = loc(BARREL["c"]), BARREL["hu"], BARREL["hv"], BARREL["r"]
    lo, hi = BARREL["edge"], BARREL["crown"]
    ax, sx = TILT, (TILT[1], -TILT[0])
    y = lambda v: lo + (hi - lo) * (1 - (v / hv) ** 2)

    def reach(v):
        k = abs(v) - (hv - r)
        return hu if k <= 0 else hu - r + math.sqrt(max(0.0, r * r - k * k))
    vs = [-hv, -hv + .9, -hv + 3.2, -hv + 7, -hv + 12, -hv + 18.5, -hv + 25.5]
    vs = vs + [0.0] + [-v for v in reversed(vs)]
    P = lambda u, v, h: (c[0] + ax[0] * u + sx[0] * v, h, -(c[1] + ax[1] * u + sx[1] * v))
    for a, b in zip(vs, vs[1:]):
        ua, ub, ya, yb = reach(a), reach(b), y(a), y(b)
        G.lmb_quad(mesh, "af_white_roof", [P(-ua, a, ya), P(-ub, b, yb), P(ub, b, yb), P(ua, a, ya)], (0, 1, 0))
        for s in (-1, 1):
            G.lmb_quad(mesh, ALU, [P(s * ua, a, Y_DECK), P(s * ub, b, Y_DECK), P(s * ub, b, yb), P(s * ua, a, ya)],
                       (ax[0] * s + sx[0] * (a + b) / 90, 0, -(ax[1] * s + sx[1] * (a + b) / 90)))
    for v in (-hv, hv):
        u = reach(v)
        G.lmb_quad(mesh, ALU, [P(-u, v, Y_DECK), P(u, v, Y_DECK), P(u, v, y(v)), P(-u, v, y(v))], (sx[0] * v, 0, -sx[1] * v))
    return hi


# ---- FitRec ----------------------------------------------------------------------------------------

def fitrec(mesh, b, ctx):
    ring = shell(b, ctx.frame)
    P = lambda x, z: ring[nearest(ring, (x, z))]
    d = mesh.detail
    se, sw = P(-686.0, -153.1), P(-764.1, -165.6)
    f = W(sw, se)
    L = math.hypot(se[0] - sw[0], se[1] - sw[1])
    join = polar(DRUM_ARC[1], DRUM_R)
    front = W(join, se)
    avenue(mesh, ctx, front)
    # Buick Street, the notch, the low strip and the north side: gym_back.py. The pool wing's corner to the lawn is brick
    # down to the ground (photo set D). Heights: public lidar
    from . import gym_back as B
    be, n0, n1, n2 = P(-680.3, -187.5), P(-686.3, -188.4), P(-685.4, -193.4), P(-679.5, -192.4)
    ne, nm = P(-676.4, -211.5), P(-746.7, -223.1)
    p1, p2, p3, p4 = P(-742.3, -249.5), P(-775.8, -255.1), P(-774.9, -261.5), P(-785.2, -263.1)
    lob = P(-798.1, -184.3)
    lob_n = on_line(p4, lob, -196.0)
    B.at_the_avenue(mesh, ctx, W(se, be))
    B.notch(mesh, ctx, W(be, n0), W(n0, n1), W(n1, n2))
    B.at_the_low_street(mesh, ctx, W(n2, ne))
    B.to_the_court(mesh, ctx, W(ne, nm))
    blank(mesh, W(nm, p1), 10.6, brick=True)
    B.pool(mesh, ctx, W(p1, p2))
    for p, q, top in ((p2, p3, 10.6), (p3, p4, 11.3), (p4, lob_n, 11.3)):
        blank(mesh, W(p, q), top)
    lobby(mesh, ctx, lob_n, lob)
    drum(mesh, ctx)

    arc = [polar(DRUM_ARC[0] + (DRUM_ARC[1] - DRUM_ARC[0]) * k / 10, DRUM_R - .4) for k in range(11)]
    ringed(mesh, DECK, [lob] + arc + [se, be, n0, n1, n2, ne, nm, p1, p2, p3, p4], 9.9)
    # over the avenue: the strip along the parapet and the white barrel of the gym
    axis, right = f.eu, (f.eu[1], -f.eu[0])
    back0, back1 = rel(se, axis, -73.0, -30.5), rel(se, axis, 0, -30.5)
    ringed(mesh, DECK, [rel(se, axis, -80, 0), se, back1, back0], 14.2)
    low_edge(mesh, f, 14.2, 14.9)
    w = W(back1, back0)
    w.rect(mesh, BRICK, 0, w.L, 9.9, 14.9, 0)
    w = W(back0, rel(se, axis, -73.0, 0))
    w.rect(mesh, BRICK, 0, w.L, 9.9, 14.9, 0)
    vault(mesh, rel(se, axis, -36.8, -16.4), axis, 34.4, 13.0, 14.2, 15.8, 18.1, "af_white_roof", ALU)
    # court block, its cooling fans; the tower; the pool wing's metal skylight; trusses along the alley
    court = [(-739.0, -196.0), (-686.7, -187.6), (-683.3, -208.7), (-735.7, -217.4)]
    block(mesh, court, 9.9, 17.4, 16.7)
    for x, z in ((-689.2, -205.0), (-689.9, -200.2), (-690.6, -195.4)):
        c = loc((x, z))
        fan = [(c[0] + 2.1 * math.cos(k * math.pi / 5), c[1] + 2.1 * math.sin(k * math.pi / 5)) for k in range(10)]
        mesh.prism(ALU, fan, 16.7, 18.0, "af_louvre")
    block(mesh, [(-754.4, -199.6), (-742.6, -197.7), (-739.0, -219.5), (-750.8, -221.4)], 9.9, 20.4, 19.7)
    vault(mesh, (-762.6, -227.4), (.186, .9825), 19.6, 3.8, 9.9, 9.95, 11.4, "roof_metal", "roof_metal", 5)
    for k in range(9):
        a = on_line(p4, lob, -259.5 + 6.9 * k)
        z = on_line(p4, lob, -252.6 + 6.9 * k)
        x0, x1 = rel(a, f.eu, .6, 0), rel(z, f.eu, 9.4, 0)
        y0, y1 = rel(z, f.eu, .6, 0), rel(a, f.eu, 9.4, 0)
        for s, t in ((x0, x1), (y0, y1)):
            q = W(s, t, tops=True)
            q.box(d, "af_pole_steel", 0, q.L, 10.9, 11.05, -.08, .08, "tfk")

    inner = [polar(DRUM_ARC[0] + (DRUM_ARC[1] - DRUM_ARC[0]) * k / 10, DRUM_GROUND) for k in range(11)]
    t0 = polar(DRUM_ARC[0], DRUM_R)
    body = [t0] + inner + [join, se, be, n0, n1, n2, ne, nm, p1, p2, p3, p4, lob]
    ctx.record(G.offset_ring(G.oriented([loc(p) for p in body], True), -G.WALL_OUT), 0.0, 14.9)
    full = [polar(k * 15, DRUM_R - .3) for k in range(24)]
    ctx.record(G.oriented([loc(p) for p in full], True), 3.6, 15.1)
    plaza_east(mesh, ctx)
    return 20.4


def polar(t, r):
    """World point on the drum's circle: t degrees, counter-clockwise from the east as seen from above."""
    return (DRUM_C[0] + r * math.cos(math.radians(t)), DRUM_C[1] - r * math.sin(math.radians(t)))


def avenue(mesh, ctx, w):
    """The Commonwealth Avenue front, twelve bays from the corner of Buick Street."""
    from . import gym_back as B
    d = mesh.detail
    start = w.L - .45 - 12 * BAY
    holes, low = [], []
    for i, kind in enumerate(FIT_BAYS):
        c = start + BAY * (i + .5) + .35
        if kind == "W":
            holes.append(B.corner_glass(mesh, ctx, w, w.L - 4.6, w.L) if i == 11 else tall_window(mesh, ctx, w, c, "af_blue_glass", (15.8, 23.4)))
            low.append(low_window(mesh, ctx, w, c, .7, 4.3, glass="af_blue_glass", on=(15.6, 23.4)))
        pole(mesh, w, start + BAY * i + .15, FIT_FLAGS[i], turn=1)
    panel(mesh, w, BASE, 0, w.L + .1, FOOT, 5.3, low, .1)
    K.Wall(w.a, w.b, tops=True).box(mesh, COURSE, 0, w.L, 5.14, 5.32, 0, .16, "ftlr")
    base_joints(d, w, 0, w.L, 0, 5.14, .1, low, mat=B.JOINT)
    panel(mesh, w, BRICK, 0, w.L, 5.3, 14.3, holes)
    a = start - .9
    w.box(mesh, COURSE, a, w.L, 6.05, 6.27, 0, .12, "flrt")
    w.box(mesh, COURSE, a, w.L, 13.02, 13.3, 0, .12, "flrb")
    for u0, u1 in w.spans([(r.u0, r.u1) for r in holes], start - .4):
        w.rect(mesh, COURSE, u0, u1, 12.3, 13.02, .02)
    for i in range(12):                              # the seam beside every pole
        w.rect(d, SOLDIER, start + BAY * i + .5, start + BAY * i + .55, 6.3, 12.3, .012)
    w.rect(d, SOLDIER, 0, w.L, 5.36, 5.7, .008)
    w.rect(d, SOLDIER, 0, w.L, 13.92, 14.26, .008)
    coping(mesh, w, 14.9, .6, .16)


def blank(mesh, w, top, brick=False):
    d = mesh.detail
    if brick:                                        # no base and no upright joints
        w.rect(mesh, BRICK, 0, w.L, FOOT, top - .5, 0)
        for y in (5.36, top - .9):
            w.rect(d, SOLDIER, 0, w.L, y, y + .34, .008)
        coping(mesh, w, top, .5, .16)
        return
    w.rect(mesh, BASE, -.1, w.L + .1, FOOT, 5.3, .1)
    if w.L > 3:
        K.Wall(w.a, w.b, tops=True).box(mesh, COURSE, 0, w.L, 5.14, 5.32, 0, .16, "ft")
    base_joints(d, w, 0, w.L, 0, 5.14, .1)
    w.rect(mesh, BRICK, 0, w.L, 5.3, top - .5, 0)
    w.rect(d, SOLDIER, 0, w.L, 5.36, 5.7, .008)
    w.rect(d, SOLDIER, 0, w.L, top - .9, top - .56, .008)
    if top > 14:
        w.box(mesh, COURSE, -.12, w.L + .12, 6.05, 6.27, 0, .12, "ft")
        w.box(mesh, COURSE, -.12, w.L + .12, 13.02, 13.3, 0, .12, "fb")
    n = max(1, round(w.L / BAY))
    for k in range(1, n):
        u = w.L * k / n
        w.rect(d, SOLDIER, u - .03, u + .03, 5.75 if top < 14 else 6.3, top - .95 if top < 14 else 13.0, .01)
    coping(mesh, w, top, .5 if top < 14 else .6, .16)


def block(mesh, pts, y0, y1, roof):
    ring = G.oriented([loc(p) for p in pts], True)
    for p, q in zip(ring, ring[1:] + ring[:1]):
        w = K.Wall(p, q)
        w.rect(mesh, BRICK, 0, w.L, y0, y1 - .5, 0)
        w.box(mesh, COURSE, 0, w.L, y1 - .5, y1, 0, .14, "fb")
        K.Wall(q, p, tops=True).box(mesh, COURSE, 0, w.L, roof, y1, 0, .3, "ft")
        w.rect(mesh.detail, SOLDIER, w.L / 2 - .05, w.L / 2 + .05, y0, y1 - .5, .01)
    mesh.flat(DECK, [ring], roof, True)


def vault(mesh, c, axis, hu, hv, y0, edge, crown, mat, ends, n=8):
    """A low arched roof over an oblong: world centre, axis (x, y north), half sizes."""
    c, sx = loc(c), (axis[1], -axis[0])
    P = lambda u, v, h: (c[0] + axis[0] * u + sx[0] * v, h, -(c[1] + axis[1] * u + sx[1] * v))
    vs = [hv * math.sin(math.pi / 2 * (2 * k / n - 1)) for k in range(n + 1)]
    y = lambda v: edge + (crown - edge) * math.sqrt(max(0.0, 1 - (v / hv) ** 2)) if n < 8 else edge + (crown - edge) * (1 - (v / hv) ** 2)
    for a, b in zip(vs, vs[1:]):
        G.lmb_quad(mesh, mat, [P(-hu, a, y(a)), P(hu, a, y(a)), P(hu, b, y(b)), P(-hu, b, y(b))], (0, 1, 0))
        for s in (-1, 1):
            G.lmb_quad(mesh, ends, [P(s * hu, a, y0), P(s * hu, b, y0), P(s * hu, b, y(b)), P(s * hu, a, y(a))], (axis[0] * s, 0, -axis[1] * s))
    if edge > y0 + .1:
        for v in (-hv, hv):
            G.lmb_quad(mesh, ends, [P(-hu, v, y0), P(hu, v, y0), P(hu, v, edge), P(-hu, v, edge)], (sx[0] * v, 0, -sx[1] * v))


def lobby(mesh, ctx, north, corner):
    """The low glazed box west of the drum: FitRec's own doors are in its south front."""
    side, south = W(north, corner), W(corner, polar(DRUM_ARC[0], DRUM_R))
    for w in (side, south):
        gaps = [front_door(mesh, w, w.L * t) for t in (.36, .72)] if w is south else []
        us = curtain(mesh, ctx, w, .02, 4.9, 9, "af_dark_glass", 1.75, holes=gaps)
        w.rect(mesh, ALU, 0, w.L, FOOT, .04, .02)
        w.rect(mesh, ALU, 0, w.L, 4.9, 5.35, .03)
        curtain(mesh, ctx, w, 5.35, 8.2, 5, "af_blue_glass", 1.75)
        metal_top(mesh, w, 8.2, 10.8, 3, us[::2] if us[-1] in us[::2] else us[::2] + [us[-1]])
    w = W(rel(north, side.n, -9.2, 0), north)
    W(rel(north, side.n, -9.2, 0), north).rect(mesh, ALU, 0, w.L, 9.9, 10.8, 0)
    e, s = side.eu, side.n
    a = rel(north, s, 1.5, 0)
    k = rel(rel(corner, s, 1.7, 0), e, 2.2, 0)
    t = DRUM_ARC[0] + 5
    canopy(mesh, ctx, [north, a, k, polar(t, DRUM_R + .5), polar(t, DRUM_R)], [north, corner, polar(t, DRUM_R)], slope=1.0, lamps=2.2)


def front_door(mesh, w, u):
    """A pair of the gym's own doors. Drawn with the kit's doors and not with doors() above, because only those are written
    into facades.json: a door that is not there never opens, and the building stays shut."""
    r = K.door_bank(mesh.detail, w, u, "2", width=.98, height=2.5, transom=0, mat=BAR, glass="glass_door", handle="pull", metal="af_iron", o=.07)
    return (r.u0, r.u1)


def drum(mesh, ctx):
    """The rotunda: round columns, a leaning canopy, one unbroken glass band, metal panels, and on the roof a
    ring that flares outward round six fans. The climbing wall behind the glass does not show by day."""
    d, (t0, t1), R = mesh.detail, DRUM_ARC, DRUM_R
    n = 17
    ts = [t0 + (t1 - t0) * k / n for k in range(n + 1)]
    for i, (a, b) in enumerate(zip(ts, ts[1:])):
        w = W(polar(a, R), polar(b, R))
        w.rect(mesh, ALU, 0, w.L, 3.6, 5.6, 0)
        w.rect(mesh, "af_blue_glass", 0, w.L, 5.6, 13.0, 0)
        w.rect(d, BAR, 0, .045, 5.6, 13.0, .05)
        w.rect(d, BAR, w.L - .045, w.L, 5.6, 13.0, .05)
        for k in range(13):
            y = min(max(5.6 + 7.4 * k / 12, 5.65), 12.95)
            w.rect(d, BAR, 0, w.L, y - .04, y + .04, .055)
        lit(ctx, w, .02, w.L - .02, 5.7, 9.25, (15.8, 23.5))
        lit(ctx, w, .02, w.L - .02, 9.35, 12.9, (15.8, 23.5))
        drum_top(mesh, w, 13.0, i % 2 == 0)
        # the ground floor's glass, the ceiling before it, the canopy
        g = W(polar(a, DRUM_GROUND), polar(b, DRUM_GROUND))
        g.rect(mesh, "af_dark_glass", 0, g.L, .02, 3.6, 0)
        g.rect(mesh, BASE, 0, g.L, FOOT, .03, .01)
        bars(d, g, (.02, g.L - .02), (.06, .6, 1.2, 1.8, 2.4, 3.0, 3.55), 0, g.L, .02, 3.6, .06)
        lit(ctx, g, .02, g.L - .02, .1, 3.5, (15.8, 23.5))
        q = lambda r, y, t: (lambda p: (p[0], y, p[1]))(polar(t, r))
        G.lmb_quad(mesh, SOFFIT, [q(DRUM_GROUND, 3.6, a), q(DRUM_GROUND, 3.6, b), q(R, 3.6, b), q(R, 3.6, a)], (0, -1, 0))
        c = R + 1.05
        G.lmb_quad(mesh, TAUPE, [q(R, 4.15, a), q(R, 4.15, b), q(c, 4.95, b), q(c, 4.95, a)], (w.n[0], -1, -w.n[1]))
        G.lmb_quad(mesh, TAUPE, [q(c, 4.95, a), q(c, 4.95, b), q(c, 5.1, b), q(c, 5.1, a)], (w.n[0], 0, -w.n[1]))
        G.lmb_quad(mesh, SOFFIT, [q(R, 5.1, a), q(R, 5.1, b), q(c, 5.1, b), q(c, 5.1, a)], (0, 1, 0))
    q = lambda r, y: (lambda p: (p[0], y, p[1]))(polar(t0, r))
    w = W(polar(t0, R + 1.05), polar(t0, R))         # the canopy's end over the entrance: closed, else one looks into it
    for n in (1, -1):
        G.lmb_quad(mesh, TAUPE, [q(R, 4.15), q(R + 1.05, 4.95), q(R + 1.05, 5.1), q(R, 5.1)], (w.n[0] * n, 0, -w.n[1] * n))
    for t in (t0, t1):                               # the ends of the recess
        p, q = polar(t, DRUM_GROUND), polar(t, R)
        w = W(q, p) if t == t0 else W(p, q)
        w.rect(mesh, BASE, 0, w.L, FOOT, 3.6, 0)
    m = 5
    for k in range(m):                               # round columns
        c = loc(polar(t0 + (t1 - t0) * (k + .5) / m, R - .55))
        col = [(c[0] + .38 * math.cos(j * math.pi / 5), c[1] + .38 * math.sin(j * math.pi / 5)) for j in range(10)]
        mesh.prism("kit_white", col, FOOT, 3.6)
    rest = [t1 + (360 + t0 - t1) * k / 24 for k in range(25)]
    for i, (a, b) in enumerate(zip(rest, rest[1:])):
        w = W(polar(a, R), polar(b, R))
        glass = i >= 22                               # a little of the band shows over the lobby's roof
        if glass:
            w.rect(mesh, "af_blue_glass", 0, w.L, 9.9, 13.0, 0)
            bars(d, w, (.03, w.L / 2, w.L - .03), [9.9 + .62 * j for j in range(1, 5)], 0, w.L, 9.9, 13.0, .08)
        drum_top(mesh, w, 13.0 if glass else 9.9, False)
    circle = lambda r, k=48: [polar(360 * j / k, r) for j in range(k)]
    ringed(mesh, COURSE, circle(R + .05), 15.1, True, [circle(R - .4)])
    ringed(mesh, DECK, circle(R - .4), 14.3)
    for k in range(24):
        a, b = 15 * k, 15 * k + 15
        q = lambda r, y, t: (lambda p: (p[0], y, p[1]))(polar(t, r))
        o = polar(a + 7.5, 1.0)
        out = (o[0] - DRUM_C[0], 0, o[1] - DRUM_C[1])
        G.lmb_quad(mesh, ALU, [q(R - .4, 14.3, a), q(R - .4, 14.3, b), q(R - .4, 15.1, b), q(R - .4, 15.1, a)], (-out[0], 0, -out[2]))
        G.lmb_quad(mesh, ALU, [q(8.6, 14.3, a), q(8.6, 14.3, b), q(11, 17.9, b), q(11, 17.9, a)], (out[0], -.6, out[2]))
        G.lmb_quad(mesh, ALU, [q(8.2, 14.4, a), q(8.2, 14.4, b), q(10.6, 17.9, b), q(10.6, 17.9, a)], (-out[0], .6, -out[2]))
        G.lmb_quad(mesh, ALU, [q(10.6, 17.9, a), q(10.6, 17.9, b), q(11, 17.9, b), q(11, 17.9, a)], (0, 1, 0))
    for k in range(6):
        c = loc(polar(60 * k + 20, 4.6))
        mesh.prism(LINE, [(c[0] + 1.25 * math.cos(j * math.pi / 4), c[1] + 1.25 * math.sin(j * math.pi / 4)) for j in range(8)], 14.3, 15.9, "af_louvre")


def drum_top(mesh, w, y0, seam):
    w.rect(mesh, ALU, 0, w.L, y0, 15.1, 0)
    if y0 > 12:
        for y in (13.7, 14.4):
            w.rect(mesh.detail, LINE, 0, w.L, y - .015, y + .015, .006)
        if seam:
            w.rect(mesh.detail, LINE, 0, .03, y0, 15.1, .006)


# ---- on the plaza ------------------------------------------------------------------------------------

def bed(mesh, pts, h=.9, rim=.32, seed="", bloom=True, stone="af_bed_stone"):
    """A raised bed: stone sides and rim, soil, low planting."""
    ring = G.oriented([loc(p) for p in pts], True)
    inner = G.offset_ring(ring, -rim)
    n = len(ring)
    for i in range(n):
        mesh.wall(stone, ring[i], ring[(i + 1) % n], FOOT, h)
        mesh.wall(stone, inner[(i + 1) % n], inner[i], h - .16, h)
    mesh.flat(stone, [ring, G.oriented(inner, False)], h, True)
    mesh.flat("af_soil", [inner], h - .16, True)
    R = K.rng("arena_fitrec", "bed" + seed)
    x0, x1 = min(p[0] for p in inner), max(p[0] for p in inner)
    y0, y1 = min(p[1] for p in inner), max(p[1] for p in inner)
    done = []
    for _ in range(260):
        c, r = (x0 + (x1 - x0) * R.random(), y0 + (y1 - y0) * R.random()), .26 + .2 * R.random()
        if not G.point_in_ring(c, inner) or any(G.dist(c, q) < (r + s) * .8 for q, s in done) or len(done) > 22:
            continue
        if min(seg_gap(c, inner[i], inner[(i + 1) % n]) for i in range(n)) < r * .8:
            continue
        done.append((c, r))
        mat = "af_shrub" if not bloom or R.random() < .62 else ("af_flower_plant", "af_heather_plant", "af_pink_plant")[int(R.random() * 3)]
        tall = (.5 if mat == "af_shrub" else .32) * (.8 + .5 * R.random())
        prof = [(.72, 0), (1, .4), (.84, .76), (.4, 1)]
        K.lathe(mesh.detail, K.at_point(c, tops=True), (0, h - .16, 0), [(r * q, tall * v) for q, v in prof], mat, sides=7, turn=60 * R.random(), back=True)
        K.sprigs(mesh.close, c, r, h - .16, tall, prof + [(0, 1)], f"arena bed{seed} {len(done)}", ("af_leaf", "af_leaf_dark") if mat == "af_shrub" else (mat.replace("_plant", "_leaf"), "af_leaf"),
                 46 if mat == "af_shrub" else 34, .1 if mat == "af_shrub" else .06, mat != "af_shrub")


def seg_gap(p, a, b):
    ex, ey = b[0] - a[0], b[1] - a[1]
    t = max(0.0, min(1.0, ((p[0] - a[0]) * ex + (p[1] - a[1]) * ey) / (ex * ex + ey * ey or 1)))
    return math.hypot(p[0] - a[0] - ex * t, p[1] - a[1] - ey * t)


def gate_pier(mesh, ctx, c, leaf):
    """A precast pier at the mouth of the alley with a plain black lantern and an open iron leaf (its crest is left out)."""
    e = (.987, -.161)
    p = loc(c)
    mesh.box("af_bed_stone", p, e, .42, .42, FOOT, 3.05)
    mesh.box("af_bed_stone", p, e, .5, .5, 3.05, 3.3)
    d = mesh.detail
    for y in (.7, 1.4, 2.1, 2.75):
        for s in (-1, 1):
            w = K.Wall(*[(p[0] + e[0] * u * .42 * -s + (e[1] * .42 * s), p[1] + e[1] * u * .42 * -s - (e[0] * .42 * s)) for u in (1, -1)])
            w.rect(d, JOINT, 0, w.L, y - .02, y + .02, .005)
    w = K.Wall((p[0] - e[0] * .42 + e[1] * .42, p[1] - e[1] * .42 - e[0] * .42), (p[0] + e[0] * .42 + e[1] * .42, p[1] + e[1] * .42 - e[0] * .42))
    w.box(d, "af_iron", .28, .56, 2.62, 2.68, 0, .34, "flrtb")
    w.box(d, "kit_lamp", .31, .53, 2.12, 2.62, .1, .32, "flr")
    for u in (.29, .52):
        w.box(d, "af_iron", u, u + .03, 2.05, 2.66, .3, .33, "flr")
    w.box(d, "af_iron", .28, .56, 2.05, 2.12, .08, .34, "flrb")
    K.glow(ctx, w, K.Rect(.31, .53, 2.14, 2.6), o=.335, mat="lit_soft", on=16.2, off=30.0)
    # the leaf stands folded back along the alley
    q = [p[0] + e[0] * .3 * leaf, p[1] + e[1] * .3 * leaf + .42]
    g = K.Wall(q, (q[0] + .16 * 1.5, q[1] + .987 * 1.5))
    for y in (.12, 1.2, 2.3):
        g.box(mesh, "af_iron", 0, g.L, y, y + .05, -.02, .02, "fkt")
    for k in range(11):
        u = g.L * k / 10
        g.box(d, "af_iron", max(0, u - .012), u + .012, .1, 2.5 + .12 * math.sin(math.pi * k / 10), -.012, .012, "fk")


def mast(mesh, c, h=11.0):
    """A tall plain silver pole; how high is not known (at least about 8.9 m). On the detail
    tier: a wall so thin is lost in the collision bake, so src/street-solids.js stops the player there."""
    p = loc(c)
    ring = lambda r: [(p[0] + r * math.cos(k * math.pi / 4), p[1] + r * math.sin(k * math.pi / 4)) for k in range(8)]
    mesh.detail.prism("af_granite", ring(.26), FOOT, .1, "af_granite")
    mesh.detail.prism("af_pole_steel", ring(.1), .1, h, "af_pole_steel")


def plaza_west(mesh, ctx):
    bed(mesh, [(-810.2, -181.7), (-806.7, -181.2), (-808.0, -172.5), (-811.6, -173.0)], seed="w")
    bed(mesh, [(-880.0, -186.2), (-880.0, -183.6), (-874.6, -182.6)], .6, .25, "t1")
    bed(mesh, [(-829.5, -175.4), (-829.3, -173.6), (-821.8, -172.6)], .6, .25, "t2")
    bed(mesh, [(-890.5, -197.6), (-892.5, -186.3), (-888.7, -185.8), (-887.2, -195.0)], .5, .4, "sw")
    # the village's sign wall stands in this bed; here a blank slab with a metal cap (size ESTIMATE)
    c, e = loc((-809.4, -175.4)), (.7071, -.7071)
    mesh.box("af_bed_stone", c, e, 1.6, .2, .6, 2.6)
    mesh.box(LINE, c, e, 1.65, .24, 2.6, 2.85, top_mat=LINE)
    gate_pier(mesh, ctx, (-808.4, -182.6), 1)
    mast(mesh, (-812.6, -178.0))
    statue(mesh, (-890.2, -188.5))


def plaza_east(mesh, ctx):
    bed(mesh, [(-800.0, -180.0), (-796.4, -179.6), (-797.7, -170.7), (-801.4, -171.2)], seed="e")
    ring = [polar(t, 20.3) for t in (196, 206, 217, 228, 238)]
    bed(mesh, ring + [(-783.6, -164.3 - 1.6), (-790.4, -167.6), (-791.9, -176.0)], .8, .32, "d")
    gate_pier(mesh, ctx, (-798.4, -181.4), -1)
    mast(mesh, (-800.3, -181.3))


def statue(mesh, c):
    """A football player about to pass: right arm raised before him, the ball held back by the left ear, on a
    granite block with a bronze step. Life-size as stated; height ESTIMATE. No face, no lettering."""
    face = (.5, -.866)                               # toward the avenue corner, south-south-east (plan)
    eu = (-face[1], face[0])                         # to the right as one looks at him from the front
    p = loc(c)
    mesh.box("af_granite", p, eu, .75, .62, FOOT, 1.1)
    mesh.box("af_bronze", p, eu, .55, .46, 1.1, 1.36)
    w = K.Wall(p, (p[0] + eu[0], p[1] + eu[1]), tops=True)
    d, B, y = mesh.detail, "af_bronze", 1.36
    limb = lambda pts, rs, k=7: cones(d, w, pts, rs, B, k)
    # legs apart, boots, trunk, shoulders, head with short hair, arms, ball
    limb([(-.3, y + .1, .16), (-.25, y + .52, .2), (-.12, y + .98, .02)], (.075, .1, .125))
    limb([(.3, y + .1, -.2), (.25, y + .54, -.12), (.12, y + .98, -.02)], (.075, .1, .125))
    for u, o in ((-.32, .25), (.33, -.12)):
        w.box(d, B, u - .065, u + .065, y, y + .13, o - .19, o + .13)
    limb([(0, y + .9, 0), (0, y + 1.1, 0), (.01, y + 1.42, .0), (.01, y + 1.6, 0)], (.17, .165, .225, .13), 8)
    limb([(.01, y + 1.56, 0), (.01, y + 1.7, .02)], (.075, .07))
    limb([(.01, y + 1.66, .03), (.01, y + 1.74, .03), (.01, y + 1.88, .02), (.01, y + 1.95, .01)], (.06, .105, .1, .03), 8)
    limb([(-.2, y + 1.5, .02), (-.46, y + 1.66, .22), (-.68, y + 1.85, .42), (-.77, y + 1.95, .49)], (.095, .075, .05, .025))
    limb([(.22, y + 1.5, 0), (.48, y + 1.36, -.12), (.42, y + 1.7, -.06)], (.095, .07, .045))
    limb([(.4, y + 1.83, .13), (.41, y + 1.84, .07), (.42, y + 1.85, -.03), (.43, y + 1.86, -.13), (.44, y + 1.87, -.19)], (.01, .07, .09, .07, .01), 8)


def cones(d, w, pts, rs, mat, k=7):
    """A limb: straight tapering pieces between points, the joints rounded by sharing their rings."""
    n = len(pts)
    rings = []
    up = (0.0, 0.0, 1.0)
    for i, p in enumerate(pts):
        a, b = pts[max(0, i - 1)], pts[min(n - 1, i + 1)]
        t = K._unit(tuple(q - s for s, q in zip(a, b)))
        ref = up if abs(t[2]) < .9 else (0.0, 1.0, 0.0)
        s = K._unit(K._cross(t, ref))
        r = K._cross(s, t)
        rings.append([tuple(p[j] + rs[i] * (math.cos(2 * math.pi * m / k) * s[j] - math.sin(2 * math.pi * m / k) * r[j]) for j in range(3)) for m in range(k)])
    for i, (a, b) in enumerate(zip(rings, rings[1:])):
        for m in range(k):
            j = (m + 1) % k
            q = [a[m], b[m], b[j], a[j]]
            c = [sum(v[x] for v in q) / 4 for x in range(3)]
            mid = [(pts[i][x] + pts[i + 1][x]) / 2 for x in range(3)]
            g = [w.P(*v) for v in q]
            o, z = w.P(*mid), w.P(*c)
            for tri in ((g[0], g[1], g[2]), (g[0], g[2], g[3])):
                G.lmb_quad(d, mat, list(tri), tuple(zz - oo for zz, oo in zip(z, o)))
    for ring, p, q in ((rings[0], pts[0], pts[1]), (rings[-1], pts[-1], pts[-2])):
        o, z = w.P(*q), w.P(*p)
        G.lmb_quad(d, mat, [w.P(*v) for v in ring], tuple(a - b for a, b in zip(z, o)))
