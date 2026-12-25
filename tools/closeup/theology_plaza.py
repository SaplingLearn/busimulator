"""The School of Theology towards Marsh Plaza: the blank limestone front with its shaft, the tall window over
the plaza door, and the tower set back behind the shaft. The rest of the building is chapel_theology.py.

From photographs of 1956, 2021 and 2022 (refs/survey/realism/chapel-law-as-built.md); heights are scaled from
them and good to 1.5 m or so. Walls by the edge of the outline: 27 the plain part beside the avenue corner,
28 to 30 the shaft, 31 the part with the window and the door.
"""
import math
import types

from . import kit as K
from . import chapel_theology as T

G = None
LIME, TRIM, STEEL = T.LIME, T.TRIM, T.STEEL
PLAIN = {"theology_shade_stone": (178, 169, 150), "theology_lattice_steel": (63, 107, 94)}      # the green metal panels between the window's lights
WALLS = (27, 28, 29, 30, 31)

FOOT, OUT = 4.85, .3                                    # the plain part's thicker north half: from the string course, by so much
STEP_U, STEP_TOP = 2.4, 25.2
COLUMN = 4.85, .58, 2.1, (20.8, 17.8, 14.8, 11.7, 8.5)  # the one column of windows: centre, half width, height, heads
BLIND = (2.1, 4.1), .45, 5.8, 22.75, .65, .3            # the shaft's blind recesses: centres, half width, foot, springing, rise, depth
SHAFT_TOP, SHAFT_BACK = 25.5, 2.7
AXIS = 4.4                                              # of the window and the door on wall 31
WINDOW = (AXIS, 1.15, 20.2, 1.4), 6.0, .5               # arch, foot, depth
RODS, ROD_TOP = 1.75, 25.0                              # the slim shafts beside it
DOOR = (AXIS, .95, 3.0, 1.15)                           # arch over the landing
RISER, TREAD, RISERS, HALF, CHEEK = .16, .32, 6, 1.35, .6
LANDING, FLAT = RISER * RISERS, 1.1                     # the landing's height and how far it stands out


def plaza_main(mesh, ctx, bays, v, y_top):
    """The silhouette of the plaza side; also what the close tier needs of it."""
    w = {e["i"]: K.Wall(e["a"], e["b"]) for e, _ in bays if e["i"] in WALLS}
    d = types.SimpleNamespace(w=w, lit=G._floor_plan(ctx, v, 0) or (False, 17.0, 23.0))
    # the plain part: its north half stands forward, and its windows are the only ones
    p, L = w[27], w[27].L
    c, h, tall, heads = COLUMN
    g = p.out(OUT)
    for a, b in ((STEP_U, c - h), (c + h, L)):
        g.rect(mesh, LIME, a, b, FOOT, STEP_TOP)
    y = FOOT
    for head in heads[::-1]:
        g.rect(mesh, LIME, c - h, c + h, y, head - tall)
        y = head
        r = K.Rect(c - h, c + h, head - tall, head)
        T._pane(mesh, p, [(r.u0, r.y0), (r.u1, r.y0), (r.u1, r.y1), (r.u0, r.y1)], .03, 3)
        for u, s in ((r.u0, 1), (r.u1, -1)):
            q = [(u, r.y0, OUT), (u, r.y0, 0), (u, r.y1, 0), (u, r.y1, OUT)]
            p.face(mesh, LIME, q if s > 0 else q[::-1])
        p.face(mesh, TRIM, [(r.u0, r.y0, OUT), (r.u1, r.y0, OUT), (r.u1, r.y0, 0), (r.u0, r.y0, 0)])
        p.face(mesh, LIME, [(r.u0, r.y1, 0), (r.u1, r.y1, 0), (r.u1, r.y1, OUT), (r.u0, r.y1, OUT)])
    g.rect(mesh, LIME, c - h, c + h, y, STEP_TOP)
    p.face(mesh, LIME, [(STEP_U, FOOT, 0), (STEP_U, FOOT, OUT), (STEP_U, STEP_TOP, OUT), (STEP_U, STEP_TOP, 0)])
    p.face(mesh, TRIM, [(STEP_U, FOOT, 0), (L, FOOT, 0), (L, FOOT, OUT), (STEP_U, FOOT, OUT)])
    _block(mesh, p, STEP_U, L, -.5, OUT, y_top - .02, STEP_TOP, skip="f")
    # the shaft
    s = w[29]
    cs, h, y0, spring, rise, deep = BLIND
    holes = [T._ring((c, h, spring, rise), y0, 5) for c in cs]
    K.cut(mesh, ctx, s, holes)
    for ring in holes:
        T._loft(mesh, s, LIME, ring, 0, ring, -deep, closed=True)
        s.shape(mesh, "theology_shade_stone", ring, -deep)
    _block(mesh, s, .0, 4.9, -SHAFT_BACK, .0, y_top - .02, SHAFT_TOP)
    _block(mesh, s, 4.9, s.L, -SHAFT_BACK, .0, y_top - .02, SHAFT_TOP - .65)
    # the tall window between its two shafts, the gablet, the door
    f = w[31]
    arch, y0, deep = WINDOW
    ring, door = T._ring(arch, y0, 5), T._ring(DOOR, LANDING, 5)
    K.cut(mesh, ctx, f, [ring, door])
    T._loft(mesh, f, LIME, ring, 0, ring, -deep, closed=True, sill=TRIM)
    T._loft(mesh, f, LIME, door, 0, door, -.6, closed=True, sill="chapel_step")
    b = f.out(-deep)
    b.shape(mesh, "theology_lattice_steel", ring, 0)
    for k, (a, e) in enumerate(_lights()):
        top = [(u, y) for u, y in ring if y > a + .1] if k == 4 else [(arch[0] + 1.03, e), (arch[0] - 1.03, e)]
        pts = [(arch[0] - 1.03, a), (arch[0] + 1.03, a)] + [(arch[0] + (u - arch[0]) * .9, min(y, e)) for u, y in top]
        T._pane(mesh, b, pts, .03, k)
        if d.lit[0]:
            K.glow(ctx, b, K.Rect(arch[0] - 1.0, arch[0] + 1.0, a + .05, min(e, arch[2]) - .05), .04, "lit_neutral", d.lit[1], d.lit[2])
    _block(mesh, f, .0, AXIS - RODS, -.45, .02, y_top - .02, 24.8)
    _block(mesh, f, AXIS + RODS, f.L, -.45, .02, y_top - .02, 24.6)
    a, e, y0, y1 = AXIS - RODS, AXIS + RODS, y_top - .02, 24.75
    tri = [(a, y0), (e, y0), (e, y1), (AXIS, 25.7), (a, y1)]
    f.shape(mesh, LIME, tri, .03)
    K.Wall(f.at(f.L, -.45), f.at(0, -.45)).shape(mesh, LIME, [(f.L - u, y) for u, y in tri[::-1]], 0)
    f.face(mesh, TRIM, [(AXIS, 25.7, .08), (a, y1, .08), (a, y1, -.45), (AXIS, 25.7, -.45)][::-1])
    f.face(mesh, TRIM, [(e, y1, .08), (AXIS, 25.7, .08), (AXIS, 25.7, -.45), (e, y1, -.45)][::-1])
    f.shape(mesh, TRIM, [(AXIS, 24.55), (AXIS + .26, 24.9), (AXIS, 25.25), (AXIS - .26, 24.9)], .07)
    for u in (AXIS - RODS, AXIS + RODS):
        K.lathe(mesh, f, (u, 0, .06), [(.3, 0), (.3, .9), (.19, 1.15), (.19, FOOT), (.17, ROD_TOP - .1), (.25, ROD_TOP), (.16, ROD_TOP + .2), (0, ROD_TOP + 1.7)], TRIM, sides=6, back=True, caps=False)
    b = f.out(-.6)
    b.shape(mesh, TRIM, door, 0)
    b.rect(mesh, "chapel_oak_wood", AXIS - .85, AXIS + .85, LANDING, LANDING + 2.15, .02)
    # the flight, its cheek walls and the lamps on their blocks
    n = FLAT + TREAD * (RISERS - 1)
    for k in range(RISERS):
        o = n - TREAD * k
        f.rect(mesh, "chapel_step", AXIS - HALF, AXIS + HALF, RISER * k, RISER * (k + 1), o)
        f.face(mesh, "chapel_step", [(AXIS - HALF, RISER * (k + 1), o), (AXIS + HALF, RISER * (k + 1), o), (AXIS + HALF, RISER * (k + 1), o - TREAD if k < RISERS - 1 else 0), (AXIS - HALF, RISER * (k + 1), o - TREAD if k < RISERS - 1 else 0)])
    for sg in (-1, 1):
        a, e = sorted((AXIS + sg * HALF, AXIS + sg * (HALF + CHEEK)))
        f.bracket(mesh, LIME, [(-.05, 0), (n + .1, 0), (n + .1, .75), (n - .5, .75), (FLAT * .6, LANDING + .4), (-.05, LANDING + .4)][::-1], a, e)
        f.box(mesh, TRIM, a - .05, e + .05, 0, .95, n - .5, n + .2, "flrtbk")
        T.lamp_main(mesh, f, (a + e) / 2, n - .15, .95)
        ctx.record(G.oriented([f.at(a, .02), f.at(e, .02), f.at(e, n + .2), f.at(a, n + .2)], True), 0.0, LANDING + .4)
    d.lamps = [f.at(AXIS + sg * (HALF + CHEEK / 2), n - .15) for sg in (-1, 1)]
    ctx.theology_plaza = d


def _lights():
    """The five glazed levels of the tall window: (foot, head)."""
    return [(6.5 + 3.2 * k, 6.5 + 3.2 * k + (2.0 if k < 4 else 2.3)) for k in range(5)]


def _block(mesh, w, u0, u1, o0, o1, y0, y1, skip=""):
    """A raised piece of the parapet with a coping."""
    w.box(mesh, LIME, u0, u1, y0, y1 - .22, o0, o1, "".join(k for k in "flrk" if k not in skip))
    w.box(mesh, TRIM, u0, u1, y1 - .22, y1, o0 - .06, o1 + .08, "flrtbk")


def plaza_close(mesh, ctx):
    """What the plaza side shows from near."""
    d, m, far = ctx.theology_plaza, mesh.close, mesh.detail
    p, s, f = d.w[27], d.w[29], d.w[31]
    c, h, tall, heads = COLUMN
    for k, head in enumerate(heads[::-1]):
        r = K.Rect(c - h, c + h, head - tall, head)
        K.trim(far, p, K.around(r), [(-.07, .03), (-.07, .09), (.0, .09)], STEEL, ends=False)
        p.box(far, STEEL, r.u0, r.u1, r.y0 + tall * .62, r.y0 + tall * .62 + .06, .03, .09, "ftb")
        p.box(m, STEEL, r.u - .025, r.u + .025, r.y0, r.y0 + tall * .62, .03, .085, "flr")
        p.box(m, TRIM, r.u0 - .12, r.u1 + .12, r.y0 - .13, r.y0, OUT - .02, OUT + .09, "flrtb")
        if d.lit[0] and k in (0, 2):
            K.glow(ctx, p, r.grow(-.08), .04, "lit_neutral", d.lit[1], d.lit[2])
    cs, h, y0, spring, rise, deep = BLIND
    for c in cs:
        K.trim(m, s, T._legs((c, h, spring, rise), y0, 6), [(0, 0), (0, .04), (.06, .06), (.12, .0)], LIME, ends=False)
        s.box(m, TRIM, c - h, c + h, y0 - .1, y0, 0, .06, "flrtb")
    # the tall window: frame, mullions, the panels' lattice
    arch, y0, deep = WINDOW
    b = f.out(-deep)
    K.trim(far, f, T._legs(arch, y0, 6), [(0, 0), (0, .06), (.14, .06), (.2, 0)], TRIM, ends=False)
    lights = _lights()
    for k, (a, e) in enumerate(lights):
        for u in (-.36, .36):
            b.box(far, STEEL, arch[0] + u - .035, arch[0] + u + .035, a, e + (.3 if k == 4 else 0), 0, .1, "flr")
        for y in (a, a + (e - a) * .55, e if k < 4 else a + 1.9):
            b.box(far, STEEL, arch[0] - 1.1, arch[0] + 1.1, y - .03, y + .03, 0, .09, "ftb")
        if k < 4:                                            # a lattice of lozenges on the panel above
            y1, y2 = e + .15, lights[k + 1][0] - .15
            for q in range(6):
                x = arch[0] - 1.05 + .35 * q
                for u0, u1 in ((x, x + .35), (x + .35, x)):
                    t = .03
                    b.face(m, STEEL, [(u0 - t, y1, .03), (u0 + t, y1, .03), (u1 + t, y2, .03), (u1 - t, y2, .03)])
    # the door: an oak pair under a blank tympanum, mouldings, a canopied niche on each side
    b = f.out(-.6)
    K.door(m, b, AXIS, y=LANDING, width=.82, height=2.1, leaves=2, style="half", mat="chapel_oak_wood", frame_mat="chapel_oak_wood", glass="glass_dark",
           bars=(2, 3), handle="pull", metal="lma_metal", kick=True, sill_mat="lma_metal", o=.045, effort=2)
    b.box(far, LIME, AXIS - .95, AXIS + .95, LANDING + 2.2, LANDING + 2.4, 0, .12, "ftb")
    K.trim(far, f, T._legs(DOOR, LANDING, 6), [(0, .03), (.1, .1), (.24, .1), (.3, 0)], TRIM, ends=False)
    K.trim(m, f, T._legs(DOOR, LANDING, 7), T.MOULD_2, LIME, ends=False)
    for sg in (-1, 1):
        o = (AXIS + sg * 2.45, .3, 2.75, .5)
        f.shape(far, "theology_pierced", T._ring(o, 1.55, 4), .012)
        K.trim(far, f, T._legs(o, 1.55, 5), [(0, .012), (0, .1), (.1, .1), (.14, 0)], TRIM, ends=False)
        f.bracket(far, TRIM, [(0, 1.2), (.1, 1.3), (.22, 1.5), (.22, 1.58), (0, 1.58)], o[0] - .34, o[0] + .34)
        K.lathe(far, f, (o[0], 0, 0), [(0, 3.28), (.36, 3.28), (.38, 3.5), (.24, 3.55), (.2, 3.8), (0, 4.42)], TRIM, sides=8, turn=22.5, caps=False)
    n = FLAT + TREAD * (RISERS - 1)
    for sg in (-1, 1):                                       # a rail on each cheek
        u = AXIS + sg * (HALF - .12)
        K.tube(m, f, [(u, LANDING + .92, .25), (u, LANDING + .92, FLAT), (u, .98, n + .05)], K.round_section(.022, 6), "lma_metal")
        for o, y in ((.3, LANDING), (FLAT, LANDING), (n, RISER)):
            K.tube(m, f, [(u, y, o), (u, y + .9, o)], K.round_section(.018, 5), "lma_metal")


# ---- the tower -----------------------------------------------------------------------------------

BELFRY, EAVE = 28.4, 35.5
CORE, BASE = 2.45, 3.8                                 # half widths: of the octagon, of the plinth
OPEN = 1.0, .6, .62                                      # an arched frame: half width, how far it stands out, half width of its opening


def tower_main(mesh, ctx, spec, axis, y_roof):
    """The octagonal tower: a plinth on the roof, four tall frames with pierced stone, stepped buttresses with
    pointed heads between them, a plain drum, a steep stone spire."""
    c = ctx.frame.to_local(*spec["ll"])
    rot = math.atan2(axis[1], axis[0])
    octo = lambda r: [(c[0] + r / math.cos(math.pi / 8) * math.cos(rot + math.pi / 8 + k * math.pi / 4), c[1] + r / math.cos(math.pi / 8) * math.sin(rot + math.pi / 8 + k * math.pi / 4)) for k in range(8)]
    t = types.SimpleNamespace(c=c, octo=octo, tip=spec["tip"], sides=[])
    mesh.prism(LIME, octo(BASE + .15), y_roof - .2, 27.2, top_mat=TRIM)
    mesh.prism(LIME, octo(BASE - .1), 27.2, BELFRY, top_mat=TRIM)
    ring = octo(CORE)
    for i in range(8):
        w = K.Wall(ring[i], ring[(i + 1) % 8], tops=True)
        w.rect(mesh, LIME, 0, w.L, BELFRY, EAVE)
        m = w.L / 2
        t.sides.append((w, bool(i % 2)))
        if i % 2:                                           # a cardinal side: the frame and its dark opening
            h, o, q0 = OPEN
            w.box(mesh, LIME, m - h, m - q0, BELFRY, 33.2, -.5, o, "flr")
            w.box(mesh, LIME, m + q0, m + h, BELFRY, 33.2, -.5, o, "flr")
            q = w.out(o)
            arch = T._over((m, q0, 33.0, .9), 4)[::-1]      # left to right
            outer = [(m - h, 33.2), (m - h * .78, 33.9), (m - h * .4, 34.5), (m, 34.8), (m + h * .4, 34.5), (m + h * .78, 33.9), (m + h, 33.2)]
            q.shape(mesh, LIME, [(m - h, 33.0)] + arch[:len(arch) // 2 + 1] + [(m, 34.8), (m - h * .4, 34.5), (m - h * .78, 33.9), (m - h, 33.2)], 0)
            q.shape(mesh, LIME, [(m, 34.8)] + arch[len(arch) // 2:] + [(m + h, 33.0), (m + h, 33.2), (m + h * .78, 33.9), (m + h * .4, 34.5)], 0)
            for a, b in zip(outer, outer[1:]):               # its sloping back
                w.face(mesh, TRIM, [(*a, o), (*b, o), (*b, -.2), (*a, -.2)])
            w.rect(mesh, TRIM, m - q0, m + q0, BELFRY, BELFRY + .7, o - .12)
            w.shape(mesh, "cas_void", T._ring((m, q0, 33.0, .9), BELFRY + .7, 4), .12)
        else:                                               # a diagonal: three piers, the middle one highest
            for u, half, o, top in ((m, .3, 1.2, 32.0), (m - .74, .23, .82, 30.9), (m + .74, .23, .82, 30.9)):
                w.box(mesh, LIME, u - half, u + half, BELFRY, top, -.3, o, "flr")
                f, r = w.out(o), top + half * 5
                f.shape(mesh, LIME, [(u - half, top), (u + half, top), (u, r)], 0)
                w.face(mesh, TRIM, [(u - half, top, o), (u, r, o), (u, r, -.1), (u - half, top, -.1)])
                w.face(mesh, TRIM, [(u, r, o), (u + half, top, o), (u + half, top, -.1), (u, r, -.1)])
        if not i % 2:                                       # a plain lozenge on the drum
            w.shape(mesh, TRIM, [(m, 34.0), (m + .22, 34.4), (m, 34.8), (m - .22, 34.4)], .04)
    mesh.prism(TRIM, octo(CORE + .08), EAVE - .25, EAVE, bottom=True)
    foot = octo(CORE + .14)
    mesh.pyramid(LIME, foot, EAVE, t.tip)
    mesh.flat(TRIM, [foot], EAVE, False)
    p = K.at_point(c, tops=True)
    K.lathe(mesh, p, (0, t.tip - .3, 0), [(.09, 0), (.05, .5), (.04, 1.0), (0, 1.1)], "lma_metal", sides=5, back=True, caps=False)
    ctx.record(G.oriented(octo(BASE), True), y_roof, EAVE)
    ctx.theology_tower = t
    return t


def tower_close(mesh, ctx):
    """The pierced stone of the openings, the courses of the spire."""
    t, m, far = ctx.theology_tower, mesh.close, mesh.detail
    for w, cardinal in t.sides:
        c = w.L / 2
        if cardinal:
            K.trim(far, w.out(OPEN[1]), T._legs((c, OPEN[2], 33.0, .9), BELFRY + .7, 5), [(-.0, -.2), (.0, .05), (.12, .05), (.16, 0)], TRIM, ends=False)
            for k in range(6):                               # two rows of circles, and one in the head
                for s in (-1, 1):
                    K.trim(far, w, K.circle(c + s * .3, BELFRY + 1.08 + .72 * k, .2, 8), [(0, .12), (0, .3), (.12, .3), (.12, .12)], TRIM, closed=True)
            K.trim(far, w, K.circle(c, 33.35, .17, 8), [(0, .12), (0, .3), (.12, .3), (.12, .12)], TRIM, closed=True)
            w.box(far, TRIM, c - .05, c + .05, BELFRY + .7, 33.1, .12, .32, "flr")
        else:
            for u, o, y in ((c, 1.2, 32.0),):
                w.box(m, TRIM, u - .12, u + .12, BELFRY + .5, y - .5, o, o + .07, "flrtb")
    for k in range(1, 9):                                     # the spire's courses stand out a little
        f = k / 9
        r = (CORE + .14) * (1 - f)
        K.sweep(far, t.octo(r), [(0, -.02), (.05, 0), (.0, .12)], TRIM, y=EAVE + (t.tip - EAVE) * f, closed=True, tops=True)
    K.sweep(m, t.octo(CORE), [(0, EAVE - .55), (.05, EAVE - .5), (.12, EAVE - .25)], LIME, closed=True)
    K.sweep(m, t.octo(BASE - .1), [(.05, 27.2), (.2, 27.2), (.0, 27.5)], TRIM, closed=True, tops=True)
