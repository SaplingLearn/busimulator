"""Two small buildings on the Brookline side of Commonwealth Avenue, walls, roofs and all:

    860-872 (way/212272917)   the painted-brick shop row of about 1920 at Amory Street: a temple front with a
                              pediment in the east half, two bays with curved parapets and a scrolled centre
                              in the west half, two plain wings behind it down to Dummer Street
    996 (way/29580235)        a white cottage of one storey with its gable to the avenue, a car rental office
                              with a lot round it, and the extension of 2023-24 behind it

The generator calls shops_860() and cottage_996() as their landmark functions (west-end registrations there).
Sources, dates and what is not known: refs/survey/west-small-as-built.md. No names, logos or lettering:
every sign is a blank board.

860-872: `s` is metres from the WEST end of the avenue front, as in the note; a Wall's u runs from its east
end, so U(s) = 44.71 - s. o = 0 is the plane of the frieze and of the piers; the walls between the piers stand
0.22 m behind it, the glass 0.30.
"""
import math

from . import kit as K

G = None
PLAIN = {
    "ws_body_brick": (164, 156, 145), "ws_pier_brick": (118, 110, 106), "ws_base_brick": (176, 170, 160),
    "ws_body_paint": (166, 159, 149),            # the smooth fields: sign fields, blind arches
    "ws_trim_stone": (221, 217, 209), "ws_edge_metal": (58, 62, 68),
    "ws_alu_frame": (172, 176, 179), "ws_dark_frame": (44, 45, 47), "ws_white_frame": (226, 225, 220),
    "ws_grey_door": (124, 129, 134), "ws_dark_sign": (34, 34, 36),
    "ws_step_concrete": (142, 133, 120), "ws_rail_iron": (46, 48, 50),
    "ws_white_roof": (228, 227, 222), "ws_wing_paint": (168, 164, 156),
    "ws_ochre_paint": (181, 117, 47), "ws_ochre_seam": (92, 56, 26), "ws_plinth_brick": (110, 75, 66),
    "ribbed_a9b0b4": (169, 176, 180), "ws_silver_metal": (196, 200, 202),
    "ws_shrub": (90, 120, 68), "ws_shrub_dark": (80, 108, 60), "ws_soil": (82, 66, 52),
    "ws_cottage_paint": (230, 226, 218), "ws_cottage_band_paint": (143, 133, 123), "ws_cottage_roof": (43, 48, 51),
    "ws_cottage_sash": (30, 31, 32), "ws_bollard": (216, 216, 212), "ws_cottage_door": (92, 90, 86),
}
SHOP_ROW, COTTAGE = "way/212272917", "way/29580235"
BUILDINGS = {SHOP_ROW, COTTAGE}              # (for tools/check_closeup.py --area; both are built whole from here)

# ---- 860-872 -----------------------------------------------------------------------------------
END = 44.71                                 # U(0)
SET, GLASS = -.22, -.30                     # m: the walls between the piers, the glass
FLOOR = .60                                 # floor of the shops over the pavement (READ off the photos: four risers)
ARCH_E, ARCH_W = (6.25, 6.60), (6.00, 6.50)  # architrave of the east and of the west half: foot, top
CORNICE, SHELF = 7.20, 7.90                 # the white cornice
DECK, PARAPET = 7.00, 8.60                  # roof, top of the parapet (lidar)
WING = 6.00                                 # top of the wings (lidar: deck 5.5)
DEPTH = 23.5                                # m behind the front where the roof steps down (lidar, and the yard's head)
BAY_870, CENTRE, BAY_872 = (21.5, 25.45), (9.3, 16.0), (.02, 3.95)
PORTICO, DOOR = (30.9, 39.5), 35.15

U = lambda s: END - s


def pierced(m, mat, w, u0, u1, y0, y1, holes=(), o=0.0):
    """A flat wall with rectangular holes (u0, u1, y0, y1) side by side in it."""
    x = u0
    for a, b, c, d in sorted(holes):
        w.rect(m, mat, x, a, y0, y1, o)
        w.rect(m, mat, a, b, y0, c, o)
        w.rect(m, mat, a, b, d, y1, o)
        x = b
    w.rect(m, mat, x, u1, y0, y1, o)


def reveal(m, mat, w, hole, back, front, sill=True):
    """The four inner sides of a hole (three of a door's)."""
    a, b, c, d = hole
    w.box(m, mat, a - 1, a, c, d, back, front, "r")
    w.box(m, mat, b, b + 1, c, d, back, front, "l")
    w.box(m, mat, a, b, d, d + 1, back, front, "b")
    if sill:
        w.box(m, mat, a, b, c - 1, c, back, front, "t")


def glaze(mesh, ctx, w, hole, o, lites, bars=(), frame="ws_alu_frame", light="lit_soft", hours=(16.6, 22.2), wide=.075):
    """Shop glass at o behind the wall w: the pane of the painted shop storey, so that the game shows its room
    behind it, under a metal frame of `lites` lights with level bars at the heights `bars`."""
    a, b, c, d = hole
    v = lambda row: (G.B_SHOP + row / G.BAND_H) / G.NBANDS
    s0 = 1.5 / G.TEX_W                           # the painted mullions lie under the modelled ones
    uv = [(s0, v(57)), (s0 + lites / 2, v(57)), (s0 + lites / 2, v(13)), (s0, v(13))]
    mesh.face("facade_0", [w.P(a, c, o), w.P(b, c, o), w.P(b, d, o), w.P(a, d, o)], uv)
    if light:
        for y0, y1 in zip([c] + list(bars), list(bars) + [d]):
            G._lit_quad(ctx, w.a, w.b, w.n, o + .01, a / w.L, b / w.L, y0, y1, light, [hours])
    f, h = w.out(o), wide / 2
    K.frame(mesh.detail, f, frame, K.Rect(a, b, c, d), K.Rect(a + wide, b - wide, c + wide, d - wide), .06)
    us = [a + (b - a) * k / lites for k in range(1, lites)]
    for u in us:
        f.box(mesh.detail, frame, u - h, u + h, c + wide, d - wide, 0, .055, "flr")
    for y in bars:
        f.box(mesh.detail, frame, a + wide, b - wide, y - h, y + h, 0, .05, "ftb")
    K.curtain_caps(mesh.close, f, us, bars, c + wide, d - wide, frame, a + wide, b - wide, wide + .012, .075, nose=True, gasket=True, effort=2 if c < 3 else 1)
    K.trim(mesh.close, f, K.around(K.Rect(a + wide, b - wide, c + wide, d - wide), "ring"), [(-.02, .004), (-.012, .03), (0, .064), (wide - .006, .064)], frame, closed=True)


def glass_doors(mesh, ctx, w, u, o, leaves, width, height, y=FLOOR, frame="ws_grey_door", light="lit_soft", hours=(16.6, 22.2)):
    """Glazed doors, centred on u, in a hole at o: one pane, the leaves' frames and handles in front of it."""
    W = leaves * width / 2
    f = w.out(o)
    f.rect(mesh, "glass_dark", u - W, u + W, y, y + height)
    if light:
        G._lit_quad(ctx, w.a, w.b, w.n, o + .01, (u - W) / w.L, (u + W) / w.L, y, y + height, light, [hours])
    for k in range(leaves):
        a, b = u - W + k * width, u - W + (k + 1) * width
        K.frame(mesh.detail, f, frame, K.Rect(a, b, y, y + height), K.Rect(a + .085, b - .085, y + .22, y + height - .1), .05)
        K.trim(mesh.close, f, K.around(K.Rect(a + .085, b - .085, y + .22, y + height - .1), "ring"), [(-.014, .004), (-.008, .03), (0, .054), (.07, .054)], frame, closed=True)
        lock = b - .045 if (k == 0 and leaves == 2) else a + .045
        K.pull(mesh.close, f, lock, y + .85, y + 1.4, .05, "kit_steel", .014)
        f.box(mesh.close, "kit_steel", a + .1, b - .1, y + .02, y + .2, .05, .056, "ft")
    if leaves == 2:
        f.rect(mesh.close, "kit_seal", u - .005, u + .005, y, y + height, .056)
    K.threshold(mesh.close, f, u - W, u + W, y, .13, .02)


def pier(mesh, w, s0, s1, top, ionic=False, y0=-.2, o=0.0, back=SET, sides="flr"):
    """A square pier of dark painted brick with its white capital."""
    a, b = sorted((U(s0), U(s1)))
    pier_at(mesh, w, a, b, top, ionic, y0, o, back, sides)


def pier_at(mesh, w, a, b, top, ionic=False, y0=-.2, o=0.0, back=SET, sides="flr"):
    d, m = mesh.detail, mesh.close
    cap = top - (.42 if ionic else .3)
    w.box(mesh, "ws_pier_brick", a, b, y0, cap, back, o, sides)
    line = w.returns(a, b, o, back)
    if not ionic:                               # a plain moulded slab
        K.sweep(mesh, line, [(0, 0), (.03, .02), (.03, .1), (.1, .2), (.1, .3), (0, .3)], "ws_trim_stone", cap, ends=False, tops=True)
        for y in (cap - .08, cap - .62):
            K.sweep(d, line, [(0, 0), (.025, 0), (.025, .055), (0, .055)], "ws_trim_stone", y, ends=False)
        return
    u, r = (a + b) / 2, .15
    w.box(mesh, "ws_trim_stone", a - .06, b + .06, cap + .27, top, back, o + .14, "flrb")
    w.box(mesh, "ws_trim_stone", a - .02, b + .02, cap, cap + .27, back, o + .05, "flr")
    for x in (a + .03, b - .03):
        K.lathe(d, w, (x, cap + .13, o), [(r, 0), (r, .15), (0, .15)], "ws_trim_stone", axis="o", sides=8, back=True)
        for q in ((r * .72, .165), (r * .3, .18)):                # the volute, one ring in the other
            K.trim(m, w, K.circle(x, cap + .13, q[0] - .02, 12), [(0, o + .15), (.004, o + q[1]), (.03, o + q[1]), (.034, o + .15)], "ws_trim_stone", closed=True)
        K.lathe(m, w, (x, cap + .13, o + .15), [(.035, 0), (.025, .03), (0, .035)], "ws_trim_stone", axis="o", sides=6)
    for k in range(5):                                             # eggs between the volutes
        K.lathe(m, w, (u - .2 + .1 * k, cap + .2, o + .05), [(.04, 0), (.03, .03), (0, .045)], "ws_trim_stone", axis="o", sides=6)


CORNICE_FAR = [(0, 0), (.10, .02), (.10, .22), (.40, .30), (.42, .50), (.55, .62), (.55, .70), (0, .72)]
CORNICE_NEAR = K.stack(K.step(.05), K.step(0, .06), K.ogee(.12, .055), K.step(0, .05), K.step(.30, .075), K.step(.02), K.step(0, .19), K.step(.02), K.cyma(.11, .11), K.step(.008), K.step(0, .094))
ARCHITRAVE = lambda h: [(0, 0), (.05, 0), (.05, h * .38), (.08, h * .40), (.08, h * .72), (.15, h * .84), (.15, h), (0, h)]


def entablature(mesh, line, arch, ends=(True, True), edges=None):
    """Architrave and cornice along a plan line, the metal edge on top of it (or of the parts `edges` of the line)."""
    y0, y1 = arch
    K.sweep(mesh, line, ARCHITRAVE(y1 - y0), "ws_trim_stone", y0, ends=ends, tops=True)
    K.sweep(mesh, line, CORNICE_FAR, "ws_trim_stone", CORNICE, ends=ends, tops=True)
    for part in edges or (line,):
        K.sweep(mesh, part, [(.36, 0), (.60, 0), (.60, .055), (.15, .075)], "ws_edge_metal", CORNICE + .70, ends=ends, tops=True)
    K.sweep(mesh.close, line, [(o + .006, y) for o, y in CORNICE_NEAR], "ws_trim_stone", CORNICE, ends=False)
    for w, u in K.spaced(line, 1.05, .1, .1):                     # the joints of its blocks
        w.rect(mesh.close, "kit_mortar", u - .005, u + .005, y0 + (y1 - y0) * .42, y0 + (y1 - y0) * .72, -.018)


def blocks(mesh, line, ytop, out=.10, d=.29, pitch=.47):
    """The big square modillions under a cornice."""
    for tier, e, x in ((mesh.detail, 1, 0), (mesh.close, 2, .012)):
        K.modillions(tier, line, ytop, "ws_trim_stone", pitch, .24 + x, d + x, .2 + 2 * x, out, effort=e)


def rise(a, b, y, h, stub, n=8):
    """A path for trim() that runs level, swells up by h in the middle and is level again."""
    u0, u1 = a + stub, b - stub
    return [(b, y)] + K.arch_points("segmental", u0, u1, y, h / (u1 - u0), n) + [(a, y)]


def swollen_bay(mesh, w, sb, arch, hood):
    """An entrance bay of the west half (870 and 872): two piers, a shallow arch between them, and architrave,
    cornice and parapet that swell up over it."""
    d, m, o = mesh.detail, mesh.close, .10
    s0, s1 = sb
    a, b = U(s1), U(s0)
    pw = .8
    for x0, x1 in ((a, a + pw), (b - pw, b)):
        pier_at(mesh, w, x0, x1, arch[0], o=o)
    p, q = a + pw, b - pw
    under = K.arch_points("segmental", p, q, 5.62, .4 / (q - p), 8)
    top = K.arch_points("segmental", a + .3, b - .3, 8.78, .5 / (b - a - .6), 10)
    # the front above the piers, cut out over the recess
    w.slab(mesh, "ws_body_brick", [(b, arch[0]), (b, 8.78)] + top + [(a, 8.78), (a, arch[0]), (p, arch[0])] + under[::-1] + [(q, arch[0])], SET, o)
    w.box(mesh, "ws_body_brick", a, b, 7.9, 8.78, -.5, -.49, "k")
    for e, f in zip(under, under[1:]):
        w.face(mesh, "ws_body_brick", [(e[0], e[1], SET), (e[0], e[1], o), (f[0], f[1], o), (f[0], f[1], SET)])
    for x in (p, q):                                              # the piers' inner faces between capital and arch
        w.box(mesh, "ws_body_brick", *((x - 1, x) if x == p else (x, x + 1)), arch[0] - .4, arch[0], SET, o, "r" if x == p else "l")
    for prof, y, up, mats in ((ARCHITRAVE(.42), arch[0] + .06, .42, "ws_trim_stone"), (CORNICE_FAR, CORNICE, .5, "ws_trim_stone"),
                              ([(.0, .6), (.055, .6), (.075, .15)], CORNICE + .7, .5, "ws_edge_metal")):
        pr = [(y_, o_) for o_, y_ in prof] if mats != "ws_edge_metal" else prof
        K.trim(mesh, K.Wall(w.a, w.b, tops=True), rise(a, b, y, up, .55), pr, mats, o=o)
    K.trim(mesh, K.Wall(w.a, w.b, tops=True), rise(a, b, 8.66, .54, .3, 10), [(0, 0), (.02, .1), (.09, .1), (.12, .16), (.2, .16), (.2, -.6)], "ws_trim_stone", o=o)
    path = rise(a, b, CORNICE + .28, .5, .55)[::-1]
    for k in range(9):                                            # its modillions
        x = a + .3 + (b - a - .6) * k / 8
        y = next(y0 + (y1 - y0) * (x - x0) / (x1 - x0) for (x0, y0), (x1, y1) in zip(path, path[1:]) if x0 <= x <= x1)
        w.box(d, "ws_trim_stone", x - .1, x + .1, y - .2, y, o + .08, o + .38, "flrb")
        w.bracket(m, "ws_trim_stone", [(o + .08, y - .215), (o + .25, y - .2), (o + .36, y - .13), (o + .395, y - .14), (o + .395, y)], x - .11, x + .11)
    # the recess: a smooth field, the white door case with its hood on two scrolled brackets
    u = (a + b) / 2
    door = (u - .55, u + .55, FLOOR, FLOOR + 2.55)
    pierced(mesh, "ws_body_paint", w, p, q, -.2, 6.15, [door], SET)
    reveal(mesh, "ws_white_frame", w, door, SET - .1, SET)
    glass_doors(mesh, ctx_(mesh), w, u, SET - .1, 1, 1.1, 2.1, frame=hood, light="lit_soft", hours=(16.4, 30.4))
    w.out(SET - .1).rect(mesh, "glass_dark", u - .55, u + .55, FLOOR + 2.1, FLOOR + 2.55)
    w.out(SET - .1).box(d, hood, u - .55, u + .55, FLOOR + 2.08, FLOOR + 2.16, 0, .06, "fb")
    G._lit_quad(ctx_(mesh), w.a, w.b, w.n, SET - .09, (u - .5) / w.L, (u + .5) / w.L, FLOOR + 2.17, FLOOR + 2.55, "lit_soft", [(16.4, 30.4)])
    K.glow(ctx_(mesh), w, K.Rect(u - .16, u + .16, 3.42, 3.6), SET + .02, "lit_warm")
    w.box(d, "kit_lamp", u - .15, u + .15, 3.42, 3.6, SET, SET + .06, "flrb")
    for sg in (-1, 1):
        x0, x1 = sorted((u + sg * .78, u + sg * 1.28))
        w.box(mesh, "ws_trim_stone", x0, x1, FLOOR - .1, 3.95, SET, o + .16)
        w.box(d, "ws_trim_stone", x0 - .05, x1 + .05, FLOOR, FLOOR + .3, o, o + .21, "flrt")
        w.box(d, "ws_trim_stone", x0 - .04, x1 + .04, 3.72, 3.95, o, o + .22, "flrb")
        K.panel(m, w, K.Rect(x0 + .08, x1 - .08, FLOOR + .42, 3.6), "ws_trim_stone", .02, .04, o=o + .16)
        K.console(m, w, (x0 + x1) / 2, 4.3, "ws_trim_stone", .5, .5, .24, "scroll")
    w.box(mesh, "ws_trim_stone", u - 1.3, u + 1.3, 3.95, 4.32, SET, o + .2)
    hoodw = K.Wall(w.a, w.b, tops=True)
    K.sweep(mesh, hoodw.returns(u - 1.3, u + 1.3, o + .2, SET), [(0, 0), (.08, .06), (.24, .1), (.24, .2), (.32, .28), (.32, .34), (-.3, .38)], "ws_trim_stone", 4.32, ends=False, tops=True)
    K.dentils(m, w.returns(u - 1.3, u + 1.3, o + .2, SET), 4.36, "ws_trim_stone", h=.09, d=.09, pitch=.16, width=.09)
    # the parapet's sunk panel
    K.trim(d, w, [(b - .8, 8.1), (b - .8, 8.5)] + rise(a + .8, b - .8, 8.5, .28, .1, 6)[1:-1] + [(a + .8, 8.5), (a + .8, 8.1)], [(0, o + .004), (.05, o + .03), (.06, o)], "ws_body_brick", closed=True)


_CTX = [None]


def ctx_(mesh):
    return _CTX[0]


def shops_860(mesh, b, ctx, rng, vols):
    _CTX[0] = ctx
    v = vols[0]
    v.use = "retail"
    raw = v.rings[0]                              # 0 Amory St (going north), 1 the avenue (going west), 2 party wall ... see the note
    off = [G.WALL_OUT if i in (0, 1, 4, 5, 11) else -G.SHARED_INSET if i in (2, 3) else 0.0 for i in range(12)]
    P = G.offset_ring_var(raw, off)
    front, amory = K.Wall(P[1], P[2]), K.Wall(P[0], P[1])
    n = front.n
    depth = lambda p: (P[1][0] - p[0]) * n[0] + (P[1][1] - p[1]) * n[1]

    def at(p, q, t):                              # where the line p -> q lies t metres behind the front
        k = (t - depth(p)) / (depth(q) - depth(p))
        return (p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k)
    t = depth(P[9])
    cut_e, cut_w = at(P[1], P[0], t), at(P[4], P[5], t)
    head = [cut_e, P[1], P[2], P[3], P[4], cut_w]
    west = [cut_w, P[5], P[6], P[7], P[8], P[9]]
    east = [P[0], cut_e, P[10], P[11]]
    top = head_block(mesh, ctx, front, amory, head, t)
    wings(mesh, ctx, west, east)
    ctx.record([raw[1], raw[2], raw[3], raw[4], at(raw[4], raw[5], depth(raw[9])), raw[9], raw[10], at(raw[1], raw[0], depth(raw[10]))], 0.0, PARAPET)
    ctx.record([at(raw[4], raw[5], depth(raw[9])), raw[5], raw[6], raw[7], raw[8], raw[9]], 0.0, WING)
    ctx.record([raw[0], at(raw[1], raw[0], depth(raw[10])), raw[10], raw[11]], 0.0, WING)
    roofs(mesh, front, t)
    return top


def head_block(mesh, ctx, w, wa, ring, t):
    d, m = mesh.detail, mesh.close
    line_top = lambda pts: K.Wall(pts[0], pts[1], tops=True)
    # frieze, and the wall behind the cornice, all round; plain walls where nobody sees more
    n_ = len(ring)
    for i in range(n_):
        e = K.Wall(ring[i], ring[(i + 1) % n_])
        if i in (0, 1):
            e.rect(mesh, "ws_body_brick", 0, e.L, 5.95, SHELF + .05)
            e.box(mesh, "ws_body_brick", 0, e.L, 5.95, 6.0, -.4, 0, "b")
        else:
            e.rect(mesh, "ws_wing_paint" if i in (3, 4, 5) else "ws_body_brick", 0, e.L, -.2, SHELF)
    # the parapet stands back from the cornice; the deck lies behind it
    outer, inner = G.offset_ring(ring, -.15), G.offset_ring(ring, -.50)
    for i in range(n_):
        o, k = K.Wall(outer[i], outer[(i + 1) % n_]), K.Wall(inner[(i + 1) % n_], inner[i])
        o.rect(mesh, "ws_body_brick", 0, o.L, SHELF - .1, PARAPET)
        k.rect(mesh, "ws_wing_paint", 0, k.L, DECK, PARAPET)
    mesh.flat("ws_edge_metal", [outer, G.oriented(inner, False)], PARAPET + .06, True)
    K.sweep(mesh, outer, [(0, -.16), (.05, -.16), (.05, -.03), (0, -.03)], "ws_trim_stone", PARAPET, closed=True, tops=True)
    K.sweep(mesh, outer, [(0, -.03), (.08, -.03), (.08, .06), (0, .06)], "ws_edge_metal", PARAPET, closed=True, tops=True)
    mesh.flat("ws_white_roof", [inner], DECK, True)

    # ---- the avenue: the cornice's line, forward at the portico and at the scrolled centre
    p0, p1 = U(PORTICO[1]), U(PORTICO[0])
    c0, c1 = U(CENTRE[1]), U(CENTRE[0])
    j = .12
    entablature(mesh, [wa.at(wa.L - t), w.a, w.at(p0), w.at(p0, j), w.at(p1, j), w.at(p1), w.at(U(BAY_870[1]))], ARCH_E,
                edges=([wa.at(wa.L - t), w.a, w.at(p0 - .1)], [w.at(p1 + .1), w.at(U(BAY_870[1]))]))      # none under the pediment
    entablature(mesh, [w.at(U(BAY_870[0])), w.at(c0), w.at(c0, j), w.at(c1, j), w.at(c1), w.at(U(BAY_872[1]))], ARCH_W)
    for a, z in ((p0, p1), (c0, c1)):
        w.box(mesh, "ws_body_brick", a, z, 5.97 if a == c0 else 6.22, SHELF, 0, j, "flrb")
        blocks(mesh, [w.at(a, j), w.at(z, j)], CORNICE + .29)
    east_half(mesh, ctx, w, p0, p1, j)
    west_half(mesh, ctx, w, c0, c1, j)
    amory_side(mesh, ctx, wa, t)
    forecourt(mesh, w)
    # joints of the parapet's coping and long sunk panels on the west half
    for a, z in ((U(21.3), c0 - .15), (c1 + .15, U(4.1))):
        k = (z - a - .3) / 2
        for i in (0, 1):
            K.panel(d, w, K.Rect(a + i * (k + .3), a + i * (k + .3) + k, 8.02, 8.36), "ws_body_brick", .02, .05, o=-.15, effort=1)
    return 10.4


def east_half(mesh, ctx, w, p0, p1, j):
    d, m = mesh.detail, mesh.close
    fr = "ws_alu_frame"
    mid = U(DOOR)
    piers = [(38.35, 39.15), (36.05, 36.7), (33.6, 34.25), (31.0, 31.8)]
    pier(mesh, w, 43.55, 44.40, ARCH_E[0], back=-.5)
    w.box(mesh, "ws_body_brick", .07, .32, -.2, 5.96, -.5, -.07, "f")    # the pale edge between the corner's two piers
    pier(mesh, w, 25.45, 26.25, ARCH_E[0])
    for q in piers:
        pier(mesh, w, *q, ARCH_E[0], ionic=True, o=j * .6)
    holes = [(U(b), U(a), .95, 6.0) for a, b in ((39.4, 43.3), (36.85, 38.2), (31.95, 33.45), (26.5, 30.75))]
    entry = (mid - .85, mid + .85, FLOOR, FLOOR + 2.1)
    fan = (mid - .88, mid + .88, 3.5, 4.42)
    end = U(25.45)
    pierced(mesh, "ws_body_brick", w, 0, mid - 1.3, -.2, 6.3, [h for h in holes if h[1] < mid], SET)
    pierced(mesh, "ws_body_brick", w, mid + 1.3, end, -.2, 6.3, [h for h in holes if h[0] > mid], SET)
    pierced(mesh, "ws_body_paint", w, mid - 1.3, mid + 1.3, -.2, 3.2, [entry], SET)
    pierced(mesh, "ws_body_paint", w, mid - 1.3, mid + 1.3, 3.2, 6.3, [fan], SET)
    for h, lites in zip(sorted(holes), (3, 1, 1, 3)):
        reveal(mesh, "ws_alu_frame", w, h, GLASS, SET)
        glaze(mesh, ctx, w, h, GLASS, lites, (3.65,), fr, hours=(16.4, 22.4))
        K.frame(d, w.out(SET), fr, K.Rect(h[0] - .1, h[1] + .1, h[2] - .1, h[3] + .1), K.Rect(*h), .05, returns="o")
        K.sill(m, w.out(SET), K.Rect(h[0] - .05, h[1] + .05, h[2] - .1, h[3]), "ws_trim_stone", .1, .12)
    # the doors, their panel and the fanlight
    for h in (entry, fan):
        reveal(mesh, "ws_grey_door", w, h, GLASS, SET)
    glass_doors(mesh, ctx, w, mid, GLASS, 2, .85, 2.1, hours=(16.4, 22.4))
    w.rect(mesh, "glass_dark", fan[0], fan[1], fan[2], fan[3], GLASS)
    G._lit_quad(ctx, w.a, w.b, w.n, GLASS + .01, fan[0] / w.L, fan[1] / w.L, fan[2], fan[3], "lit_soft", [(16.4, 22.4)])
    f = w.out(GLASS)
    f.box(d, "ws_trim_stone", fan[0], fan[1], fan[2], fan[2] + .06, 0, .06, "ft")
    for k in range(1, 7):
        a = math.pi * k / 7
        for tier, h, o in ((d, .017, .04), (m, .02, .055)):
            c, s_ = math.cos(a), math.sin(a)
            q = [(mid + c * .3 + s_ * h, 3.5 + s_ * .3 - c * h, o), (mid + c * .9 + s_ * h, 3.5 + s_ * .9 - c * h, o), (mid + c * .9 - s_ * h, 3.5 + s_ * .9 + c * h, o), (mid + c * .3 - s_ * h, 3.5 + s_ * .3 + c * h, o)]
            f.face(tier, "ws_trim_stone", q)
    for r in (.3, .56):
        K.trim(d if r < .5 else m, f, K.arch_points("round", mid - r, mid + r, 3.5, n=10), [(-.018, .045), (.018, .045)], "ws_trim_stone", ends=False)
    K.frame(d, w.out(SET), "ws_grey_door", K.Rect(mid - 1.0, mid + 1.0, FLOOR, 2.85), K.Rect(*entry), .06, returns="i")
    K.panel(d, w, K.Rect(mid - .95, mid + .95, 2.9, 3.42), "ws_trim_stone", .05, .07, o=SET, effort=1)
    K.panel(d, w, K.Rect(mid - .95, mid + .95, 5.2, 6.05), "ws_body_paint", .04, .07, o=SET, effort=1)
    # the white arch on two slim columns
    y, wt = 3.5, K.Wall(w.a, w.b, tops=True)
    ring = [(0, SET), (0, .24), (.10, .30), (.12, .40), (.36, .44), (.38, .56), (.62, .62), (.66, .70), (.76, .70), (.76, SET)]
    K.trim(mesh, wt, K.arch_points("round", mid - .9, mid + .9, y, n=14), ring, "ws_trim_stone", ends=False)
    K.trim(m, w, K.arch_points("round", mid - .9, mid + .9, y, n=20), [(-.004, .2), (-.004, .245), (.05, .255), (.06, .285), (.1, .31)], "ws_trim_stone", ends=False)
    for k in range(17):                                           # its dentils
        a = math.pi * (k + .5) / 17
        c, s_ = math.cos(a), math.sin(a)
        if s_ * 1.32 < .85:
            continue
        q = [(mid + c * r + s_ * h, y + s_ * r - c * h) for r, h in ((1.27, .045), (1.36, .045), (1.36, -.045), (1.27, -.045))]
        w.slab(m, "ws_trim_stone", q, .44, .55)
    for sg in (-1, 1):
        x0, x1 = sorted((mid + sg * .98, mid + sg * 1.62))
        w.box(mesh, "ws_trim_stone", x0, x1, 3.5, 4.12, SET, .62)
        K.sweep(mesh, wt.returns(x0, x1, .62, SET), [(0, 0), (.05, .02), (.12, .1), (.12, .2), (0, .22)], "ws_trim_stone", 4.12, ends=False, tops=True)
        K.sweep(d, wt.returns(x0, x1, .62, SET), [(0, 0), (.05, 0), (.05, .07), (0, .1)], "ws_trim_stone", 3.5, ends=False)
        x = mid + sg * 1.3
        w.box(mesh, "ws_trim_stone", x - .19, x + .19, FLOOR - .1, FLOOR + .1, .16, .54)
        K.lathe(mesh, w, (x, FLOOR + .1, .35), [(.135, 0), (.135, 1.0), (.115, 2.62)], "ws_trim_stone", sides=10, back=True, caps=False)
        w.box(mesh, "ws_trim_stone", x - .18, x + .18, 3.36, 3.5, .17, .53)
        for zz in (-.13, .13):
            K.lathe(d, w, (x + zz, 3.32, .2), [(.075, 0), (.075, .31), (0, .31)], "ws_trim_stone", axis="o", sides=8, back=True)
        K.lathe(m, wt, (x, FLOOR + .1, .35), [(.18, 0), (.185, .03), (.165, .06), (.15, .065), (.158, .09), (.137, .12)], "ws_trim_stone", sides=12, back=True)
        xa, xb = sorted((mid + sg * 1.0, mid + sg * 1.24))
        w.box(d, "ws_trim_stone", xa, xb, FLOOR, 3.5, SET, SET + .1, "flr")
    K.camera(m, w.out(SET + .05), mid, 3.2, kind="dome")
    # the pediment
    h, wide = 1.94, 4.62                                          # its eaves meet the cornice's metal edge
    half = [(mid + wide, 7.90), (mid, 7.90 + h), (mid - wide, 7.90)]
    L = math.hypot(h, wide)
    drop = .46 * L / wide                                         # the raking cornice hangs that much below its top
    path = [(x, y_ - drop) for x, y_ in half]
    w.shape(mesh, "ws_body_brick", [(p0, SHELF - .05), (p1, SHELF - .05), (mid, 7.90 + h - drop)], j)
    K.trim(mesh, wt, path, [(0, j), (0, j + .10), (.14, j + .14), (.16, j + .40), (.33, j + .47), (.40, j + .59), (.46, j + .59)], "ws_trim_stone")
    K.trim(mesh, wt, path, [(.455, j + .3), (.455, j + .65), (.52, j + .65), (.52, j + .3)], "ws_edge_metal")
    K.trim(m, w, path, [(.155, j + .13), (.155, j + .41), (.19, j + .43), (.31, j + .43), (.335, j + .46), (.37, j + .50), (.40, j + .598), (.452, j + .598)], "ws_trim_stone")
    back, up = -1.6, .52 * L / wide - drop
    for (ua, ya), (ub, yb) in zip(half, half[1:]):               # its short roof, back to the deck behind the parapet
        wt.face(mesh, "ws_edge_metal", [(ua, ya + up, j + .59), (ua, ya + up, back), (ub, yb + up, back), (ub, yb + up, j + .59)][::1])
    K.at_point(w.at(mid, back), (-w.eu[0], -w.eu[1])).shape(mesh, "ws_body_brick", [(-wide, 7.90 + up), (wide, 7.90 + up), (0, 7.90 + h + up)], 0)
    slope = h / wide
    for sg in (-1, 1):
        for k in range(9):
            x = .35 + .47 * k
            y_ = 7.90 + h - drop - slope * x
            if y_ + .02 < SHELF + .16:
                continue
            c, s_ = wide / L, -h / L * sg
            r = lambda du, dv: (mid + sg * x + du * c - dv * s_, y_ + .14 + du * s_ + dv * c)
            for tier, g in ((d, 0), (m, .012)):
                q = [r(-.1 - g, -.17 - g), r(.1 + g, -.17 - g), r(.1 + g, .012), r(-.1 - g, .012)]
                w.slab(tier, "ws_trim_stone", q, j + .08, j + .36 + g)


def west_half(mesh, ctx, w, c0, c1, j):
    d, m = mesh.detail, mesh.close
    swollen_bay(mesh, w, BAY_870, ARCH_W, "ws_dark_frame")
    swollen_bay(mesh, w, BAY_872, ARCH_W, "ws_grey_door")
    pier(mesh, w, 14.7, 15.75, ARCH_W[0], o=j * .6)
    pier(mesh, w, 9.35, 10.25, ARCH_W[0], o=j * .6)
    # three shops: (from, to), glass (from, to, foot, head), lights, level bars, frame, light
    shops = [((15.75, 21.5), (16.0, 21.3, 1.0, 4.1), 5, (), "ws_dark_frame", None),
             ((10.25, 14.7), (11.75, 14.5, 1.0, 4.1), 3, (), "ws_alu_frame", "lit_soft"),
             ((3.95, 9.35), (4.2, 9.1, .8, 4.6), 3, (2.75,), "ws_dark_frame", "lit_neutral")]
    for k, ((a, b), (g0, g1, y0, y1), lites, bars, frame, light) in enumerate(shops):
        hole = (U(g1), U(g0), y0, y1)
        door = (U(11.55), U(10.45), FLOOR, 3.35)
        pierced(mesh, "ws_base_brick", w, U(b), U(a), -.2, y0, [(door[0], door[1], FLOOR, y0)] if k == 1 else [], SET)
        pierced(mesh, "ws_body_paint", w, U(b), U(a), y0, 6.05, [hole] + ([(door[0], door[1], y0, door[3])] if k == 1 else []), SET)
        reveal(mesh, frame, w, hole, GLASS, SET)
        glaze(mesh, ctx, w, hole, GLASS, lites, bars, frame, light, hours=(16.6, 21.0) if k == 1 else (16.4, 25.0), wide=.06)
        K.sill(m, w.out(SET), K.Rect(hole[0] - .05, hole[1] + .05, y0, y1), "ws_trim_stone", .09, .12)
        w.box(d, "ws_trim_stone", hole[0] - .05, hole[1] + .05, y0 - .1, y0, SET, SET + .1, "ft")
        if k == 1:                                                # the white glazed door beside its window (photo of 2021)
            reveal(mesh, "ws_white_frame", w, door, GLASS, SET)
            uc = (door[0] + door[1]) / 2
            glass_doors(mesh, ctx, w, uc, GLASS, 1, 1.1, 2.15, frame="ws_white_frame", hours=(16.6, 21.0))
            w.rect(mesh, "glass_dark", door[0], door[1], FLOOR + 2.15, door[3], GLASS)
            w.out(GLASS).box(d, "ws_white_frame", door[0], door[1], FLOOR + 2.1, FLOOR + 2.2, 0, .06, "fb")
            K.frame(d, w.out(SET), "ws_white_frame", K.Rect(door[0] - .1, door[1] + .1, FLOOR, door[3] + .1), K.Rect(*door), .05)
        if k == 2:                                                # the blank dark sign band over the west shop
            w.box(mesh, "ws_dark_sign", hole[0] - .1, hole[1] + .1, 4.72, 5.72, SET, -.06, "flrb")
            K.frame(m, w.out(-.06), "kit_iron", K.Rect(hole[0] - .1, hole[1] + .1, 4.72, 5.72), K.Rect(hole[0] - .05, hole[1] + .05, 4.77, 5.67), .02)
        else:                                                     # blind arcading over the shops of 2011: thin beads
            r = K.Rect(U(b) + .3, U(a) - .3, 4.45, 5.8)
            K.panel(d, w, r, "ws_body_paint", .03, .06, o=SET, effort=1)
            for i in (1, 2, 3):
                x = r.u0 + r.w * i / 4
                w.out(SET).box(m, "ws_body_paint", x - .03, x + .03, r.y0 + .06, r.y1 - .06, 0, .03, "flr")
    # the scrolled centre
    u, o0, o1 = (c0 + c1) / 2, -.5, j
    wt = K.Wall(w.a, w.b, tops=True)
    arc = K.arch_points("segmental", u - 2.25, u + 2.25, 9.2, .62 / 4.5, 10)
    side = [(c1, SHELF - .02), (c1, 8.95), (c1 - .12, 9.08), (c1 - .55, 9.1), (c1 - .85, 9.2)]
    out = side + arc + [(2 * u - x, y) for x, y in side[::-1]]
    w.slab(mesh, "ws_body_brick", out, o0, o1)
    K.at_point(w.at(0, o0), (-w.eu[0], -w.eu[1])).shape(mesh, "ws_body_brick", [(-x, y) for x, y in out], 0)
    K.trim(mesh, wt, out[1:-1], [(-.16, o1), (-.14, o1 + .1), (-.04, o1 + .1), (0, o1 + .16), (.06, o1 + .16), (.06, o0 - .04)], "ws_trim_stone", ends=False)
    tab = K.arch_points("segmental", u - 1.75, u + 1.75, 8.72, .42 / 3.5, 8)
    K.trim(d, w, [(u + 1.75, 8.1)] + tab + [(u - 1.75, 8.1)], [(0, o1 + .004), (.02, o1 + .03), (.07, o1 + .03), (.08, o1)], "ws_body_brick", closed=True)
    # its cartouche: a blank oval between two scrolls, a cap on top
    cart = [(0, 10.42), (.17, 10.38), (.2, 10.24), (.36, 10.18), (.4, 10.0), (.6, 9.86), (.72, 9.55), (1.0, 9.46), (1.12, 9.26), (1.02, 9.08), (.8, 9.05), (.62, 9.14), (.45, 8.98), (.3, 8.9), (.24, 8.68), (0, 8.66)]
    ring = [(u + x, y) for x, y in cart] + [(u - x, y) for x, y in cart[-2:0:-1]]
    w.slab(mesh, "ws_trim_stone", ring, o1 - .3, o1 + .2)
    K.at_point(w.at(0, o1 - .3), (-w.eu[0], -w.eu[1])).shape(mesh, "ws_trim_stone", [(-x, y) for x, y in ring], 0)
    K.ornament(d, w, u, 9.5, .86, "roundel", "ws_trim_stone", .1, o=o1 + .2, effort=2)
    K.lathe(m, w, (u, 9.5, o1 + .28), [(.3, 0), (.24, .05), (.12, .075), (0, .08)], "ws_trim_stone", axis="o", sides=16)
    for sg in (-1, 1):
        for r, oo in ((.17, .26), (.09, .32)):
            K.lathe(d if r > .1 else m, w, (u + sg * .86, 9.26, o1 + .18), [(r, 0), (r * .9, oo - .18), (0, oo - .16)], "ws_trim_stone", axis="o", sides=8)
        K.trim(m, w, K.circle(u + sg * .52, 9.95, .1, 8), [(0, o1 + .2), (.02, o1 + .25), (.05, o1 + .25), (.06, o1 + .2)], "ws_trim_stone", closed=True)
    K.trim(m, w, K.around(K.Rect(u - .16, u + .16, 10.2, 10.36), "ring"), [(-.03, o1 + .2), (-.02, o1 + .24), (.02, o1 + .24), (.03, o1 + .2)], "ws_trim_stone", closed=True)


def amory_side(mesh, ctx, w, t):
    """The first 23.5 m of Amory Street: three groups of three blind arches between dark pilasters, a tall window
    under each and a white key over each (photos of 2016; the third group shows on two of them)."""
    d, m = mesh.detail, mesh.close
    e = w.L                                       # the corner with the avenue
    U_ = lambda k: e - k
    pw, y0, y1, spring = .62, 1.1, 3.4, 4.72
    span = (t - .9 - 3 * pw) / 9
    pier_at(mesh, w, U_(.9), U_(.31), ARCH_E[0], back=-.5)
    w.box(mesh, "ws_body_brick", U_(.32), U_(.07), -.2, 5.96, -.5, -.07, "f")
    face, deep = -.10, -.24
    x = .9
    w.rect(mesh, "ws_body_brick", U_(.9) - .001, U_(.9), -.2, 6.3, face)
    for g in range(3):
        for i in range(3):
            a, b = U_(x + span), U_(x)
            c, r = (a + b) / 2, span * .39
            ho = (c - r, c + r)
            w.rect(mesh, "ws_body_brick", a, ho[0], -.2, 6.3, face)
            w.rect(mesh, "ws_body_brick", ho[1], b, -.2, 6.3, face)
            w.rect(mesh, "ws_body_brick", *ho, -.2, .95, face)
            arc = K.arch_points("round", *ho, spring, n=10)
            w.shape(mesh, "ws_body_brick", [(ho[1], 6.3), (ho[0], 6.3)] + arc[::-1], face)
            path = [(ho[1], .95)] + arc + [(ho[0], .95)]
            for p, q in zip(path, path[1:]):
                w.face(mesh, "ws_body_brick", [(p[0], p[1], deep), (p[0], p[1], face), (q[0], q[1], face), (q[0], q[1], deep)])
            w.box(mesh, "ws_trim_stone", *ho, .7, 1.04, deep, face + .07, "ftlr")          # the block under the window
            w.box(d, "ws_trim_stone", c - .08, c + .08, spring + r - .04, ARCH_E[0], face, face + .1, "flrb")   # the key
            K.trim(m, w, path, [(-.002, face - .001), (.0, face + .006), (.19, face + .006), (.2, face)], "ws_body_brick", ends=False)
            hole = (ho[0] + .1, ho[1] - .1, y0, y1)
            w.shape(mesh, "ws_body_paint", [(ho[1], y1), *arc, (ho[0], y1)], deep)
            pierced(mesh, "ws_body_paint", w, *ho, .95, y1, [hole], deep)
            reveal(mesh, "ws_alu_frame", w, hole, deep - .08, deep)
            glaze(mesh, ctx, w, hole, deep - .08, 1, (), "ws_alu_frame", hours=(16.4, 22.4), wide=.06)
            x += span
        pier_at(mesh, w, U_(x + pw), U_(x), ARCH_E[0], back=face)
        x += pw
    w.rect(mesh, "ws_body_brick", U_(t), U_(x), -.2, 6.3, face)
    w.box(mesh, "ws_body_brick", U_(t), U_(t) + .001, -.2, 6.3, -.4, 0, "l")
    # the painted base with its rounded top, round the piers' feet too
    line = [w.at(U_(t)), w.b]
    K.sweep(mesh, line, [(.05, -.2), (.05, .62), (.0, .74), (-.12, .74)], "ws_base_brick", 0.0, tops=True)
    K.sweep(m, line, [(.05, .5), (.09, .53), (.09, .6), (.055, .66), (.055, .7), (0, .75), (-.1, .75)], "ws_trim_stone", 0.0, tops=True)


def forecourt(mesh, w):
    """What stands before the avenue front, about 2 m deep (ESTIMATE; the pavement's walking strip stays free): the
    landing with its curved steps and brick piers, a ramp and a planted bed beside it, and the raised walk in front of
    the west half with its own two flights."""
    d, m, st, br, iron = mesh.detail, mesh.close, "ws_step_concrete", "ws_base_brick", "ws_rail_iron"
    t = K.Wall(w.a, w.b, tops=True)
    mid = U(DOOR)
    xy = lambda pts: [w.at(u, o) for u, o in pts]

    def slab(pts, y, mat=st, foot=-.1):
        r = G.oriented(xy(pts), True)
        for i in range(len(r)):
            mesh.wall(mat, r[i], r[(i + 1) % len(r)], foot, y)
        mesh.flat(mat, [r], y, True)
    # treads, each to the foot of the next higher one, and the landing
    bow_ = lambda o, half, dip, n=8: [(mid + half * (2 * k / n - 1), o - dip * (2 * k / n - 1) ** 2) for k in range(n + 1)]
    curve = [bow_(1.05, 2.9, .0), bow_(1.45, 3.1, .22), bow_(1.80, 3.3, .40), bow_(2.15, 3.5, .58)]
    land = 4.25
    slab([(mid - land, SET), (mid - land, 1.05), (mid + land, 1.05), (mid + land, SET)], FLOOR)
    for k in (1, 2, 3):
        y = FLOOR - .15 * k
        out, inn = curve[k], curve[k - 1]
        for i in range(8):                                        # in convex pieces, so that a foot finds them
            q = [out[i], out[i + 1], inn[i + 1], inn[i]]
            mesh.flat(st, [G.oriented(xy(q), True)], y, True)
            a, b = w.at(*out[i]), w.at(*out[i + 1])
            K.Wall(a, b).rect(mesh, st, 0, G.dist(a, b), y - .15 - (.1 if k == 3 else 0), y)
            K.Wall(a, b, tops=True).box(m, st, 0, G.dist(a, b), y - .04, y + .004, 0, .02, "ftb")
        for p, q in ((inn[0], out[0]), (out[8], inn[8])):
            K.Wall(w.at(*p), w.at(*q)).rect(mesh, st, 0, math.dist(p, q), -.1, y)
    for sg in (-1, 1):                                            # low piers of pale brick, a rail down each side of the steps
        x0, x1 = sorted((mid + sg * 3.62, mid + sg * 4.4))
        t.box(mesh, br, x0, x1, -.1, 1.28, .98, 1.72, "flrkt")
        t.box(mesh, "ws_body_brick", x0 - .05, x1 + .05, 1.28, 1.4, .93, 1.77, "flrktb")
        x = mid + sg * 1.75
        K.pipe_rail(d, w, [(x, FLOOR, .75), (x, FLOOR, 1.05), (x, .05, 2.0)], .9, 1, iron, .028, 1.2, effort=1)
    # the ramp at the west window, in low steps under a smooth top
    r0, r1, y = mid + land, U(25.6), FLOOR
    N = 11
    for k in range(N):
        a, b = r0 + (r1 - r0) * k / N, r0 + (r1 - r0) * (k + 1) / N
        yk = FLOOR - .05 * (k + 1)
        slab([(a, SET), (a, 1.05), (b, 1.05), (b, SET)], yk)
    t.face(m, st, [(r0, FLOOR + .004, 1.05), (r1, .054, 1.05), (r1, .054, SET + .02), (r0, FLOOR + .004, SET + .02)])
    K.pipe_rail(d, w, [(r0 + .1, FLOOR, 1.0), (r1 - .1, .06, 1.0)], .95, 3, iron, .024, 1.4, effort=1)
    # the bed at the corner, clipped shrubs in a stone edge
    b0, b1 = .15, mid - 4.45
    t.box(mesh, "ws_trim_stone", b0, b1, -.1, .55, 1.95, 2.1, "flrkt")
    t.box(mesh, "ws_trim_stone", b0, b0 + .15, -.1, .55, 0, 1.95, "lrt")
    t.box(mesh, br, b1, mid - 4.2, -.1, 1.28, SET, .98, "flrt")      # a low wall between bed and landing
    t.box(mesh, "ws_soil", b0 + .15, b1, -.1, .42, SET, 1.95, "tr")
    shrubs(mesh, t, b0 + .3, b1 - .1, .35, 1.85, .4, .75, 4, 2)
    # the raised walk before the west half, a flight at each entrance
    w0, w1 = U(25.4), U(.05)
    slab([(w0, SET), (w0, 1.35), (w1, 1.35), (w1, SET)], FLOOR, br)
    t.box(mesh, st, w0, w1, FLOOR, FLOOR + .002, SET, 1.35, "t")
    t.box(d, "ws_trim_stone", w0, w1, FLOOR - .1, FLOOR - .01, 1.35, 1.38, "fb")
    doors = [(U(s) - 1.15, U(s) + 1.15) for s in ((BAY_870[0] + BAY_870[1]) / 2, (BAY_872[0] + BAY_872[1]) / 2)]
    for a, b in doors:
        for k in (1, 2, 3):
            slab([(a, 1.35 + .3 * (k - 1)), (a, 1.35 + .3 * k), (b, 1.35 + .3 * k), (b, 1.35 + .3 * (k - 1))], FLOOR - .15 * k)
            t.box(m, st, a, b, FLOOR - .15 * k - .04, FLOOR - .15 * k + .004, 1.35 + .3 * k, 1.37 + .3 * k, "ftb")
        for x in (a + .06, b - .06):
            K.pipe_rail(d, w, [(x, FLOOR, 1.1), (x, FLOOR, 1.35), (x, .05, 2.25)], .9, 1, iron, .026, 1.2, effort=1)
    for a, b in t.spans(doors, w0, w1, .3):
        K.pipe_rail(d, w, [(a + .05, FLOOR, 1.28), (b - .05, FLOOR, 1.28)], .95, 3, iron, .022, 1.6, effort=1)
        if b - a > 6:                                             # a clipped hedge at its foot
            shrubs(mesh, t, a + 1.0, b - 1.0, 1.42, 2.05, -.05, .85, round((b - a) / 1.6), 1, True)


def shrubs(mesh, w, u0, u1, o0, o1, y, h, cols, rows, clipped=False):
    """Low-poly shrubs in a bed: eight-sided domes, or a clipped hedge of soft-edged blocks."""
    du, do = (u1 - u0) / cols, (o1 - o0) / rows
    for i in range(cols):
        for j in range(rows):
            u, o = u0 + du * (i + .5), o0 + do * (j + .5)
            k = h * (.82 + .18 * ((i * 7 + j * 5) % 5) / 4)
            mat = "ws_shrub" if (i + j) % 2 else "ws_shrub_dark"
            if clipped:
                a, b, c, e = du / 2 + .02, do / 2, .12, y + k
                w.box(mesh, mat, u - a, u + a, y, e - c, o - b, o + b, "flrk")
                q = [(u - a, o - b), (u + a, o - b), (u + a, o + b), (u - a, o + b)]
                r = [(u - a + c, o - b + c), (u + a - c, o - b + c), (u + a - c, o + b - c), (u - a + c, o + b - c)]
                for n in range(4):
                    f = [q[n], q[(n + 1) % 4], r[(n + 1) % 4], r[n]]
                    w.face(mesh, mat, [(p[0], e - c if g < 2 else e, p[1]) for g, p in enumerate(f)][::-1])
                w.face(mesh, mat, [(p[0], e, p[1]) for p in r][::-1])
            else:
                K.lathe(mesh, w, (u, y, o), [(.42 * du, 0), (.55 * du, k * .45), (.38 * du, k * .85), (0, k)], mat, sides=8, turn=37 * i + 61 * j, back=True)


# ---- the wings -----------------------------------------------------------------------------------

def wings(mesh, ctx, west, east):
    d, m = mesh.detail, mesh.close
    roof = 5.5
    for ring, skip in ((west, 5), (east, 1)):
        inner = G.offset_ring(ring, -.3)
        mesh.flat("ws_white_roof", [inner], roof, True)
        mesh.flat("ws_silver_metal", [ring, G.oriented(inner, False)], WING, True)
        for i in range(len(ring)):
            k = K.Wall(inner[(i + 1) % len(ring)], inner[i])
            if i != skip:
                k.rect(mesh, "ws_white_roof", 0, k.L, roof, WING)
    W = lambda r, i: K.Wall(r[i], r[(i + 1) % len(r)])
    ochre_front(mesh, ctx, W(west, 1))
    silver_side(mesh, W(west, 2))
    for w in (W(west, 0), W(west, 3), W(west, 4), W(east, 2), W(east, 3)):
        w.rect(mesh, "ws_wing_paint", 0, w.L, -.2, WING)
        w.box(d, "ws_silver_metal", 0, w.L, WING - .14, WING + .02, 0, .05, "fb")
        w.box(d, "ws_base_brick", 0, w.L, -.2, .45, 0, .03, "ft")
        n = int(w.L // 14)
        for k in range(n):                                        # rainwater pipes (ESTIMATE)
            K.downspout(m, w, w.L * (k + .5) / n, WING - .2, 0, "kit_grey")
    amory_wing(mesh, ctx, W(east, 0))


def amory_wing(mesh, ctx, w):
    """The east wing on Amory Street: ribbed silver metal to the ground, black wall lamps about every 8 m, and one door
    on a raised landing with a rail (photos of 2016, seen at a sharp angle: places +-3 m). u falls away from the arches."""
    d, m, L = mesh.detail, mesh.close, w.L
    y, u = .45, L - 12.5
    door = (u - .5, u + .5, y, y + 2.1)
    pierced(mesh, "ribbed_a9b0b4", w, 0, L, -.2, WING, [door])
    reveal(mesh, "ws_grey_door", w, door, -.1, 0)
    w.rect(mesh, "ws_grey_door", *door, -.1)
    K.pull(m, w.out(-.1), u + .4, y + .95, y + 1.15, .06, "kit_steel", .014)
    w.box(d, "ws_silver_metal", 0, L, WING - .14, WING + .02, 0, .05, "fb")
    w.box(d, "ws_base_brick", 0, L, -.2, .12, 0, .03, "ft")
    for k in range(5):
        x = L - 9 - 8 * k
        if x > 1:
            w.box(d, "kit_black", x - .16, x + .16, 4.5, 4.72, 0, .2, "flrtb")
            K.glow(ctx, w, K.Rect(x - .12, x + .12, 4.52, 4.66), .21, "lit_neutral")
    t = K.Wall(w.a, w.b, tops=True)                                # the landing, two steps down toward the avenue
    t.box(mesh, "ws_step_concrete", u - 1.0, u + 1.0, -.1, y, 0, 1.2, "flrt")
    for k in (1, 2):
        t.box(mesh, "ws_step_concrete", u + 1.0 + .3 * (k - 1), u + 1.0 + .3 * k, -.1, y - .15 * k, 0, 1.2, "frt")
    K.pipe_rail(d, w, [(u - .95, y, .05), (u - .95, y, 1.14), (u + 1.0, y, 1.14), (u + 1.6, .05, 1.14)], .95, 2, "ws_rail_iron", .024, 1.2, effort=1)


def ochre_front(mesh, ctx, w):
    """The Dummer Street front of the west wing: ochre square panels over a brick plinth (photo of about 2013)."""
    d, m = mesh.detail, mesh.close
    n = 21
    pw, ph, base, top = w.L / n, 1.0, 1.0, WING
    X = lambda k: pw * k
    doors = [(X(2), X(4.1), 0, 3.4), (X(6), X(8.1), 0, 3.4)]
    entry, window = (X(9.4), X(14), 0, 4.1), (X(15), X(20), 2.1, 4.1)
    holes = doors + [entry, window]
    pierced(mesh, "ws_plinth_brick", w, 0, w.L, -.2, base, [(a, b, c, base) for a, b, c, _ in doors + [entry]], .05)
    w.box(mesh, "ws_plinth_brick", 0, w.L, base - .001, base, 0, .05, "t")
    for a, b, c, _ in doors + [entry]:
        reveal(mesh, "ws_plinth_brick", w, (a, b, c - .2, base), -.3, .05, False)
    pierced(mesh, "ws_ochre_paint", w, 0, w.L, base, top, [(a, b, max(c, base), e) for a, b, c, e in holes])
    for a, b, c, e in holes:
        reveal(mesh, "ws_ochre_paint", w, (a, b, max(c, base), e), -.3, 0, c > base)
    # the seams between the panels
    cuts = lambda u: sorted((c, e) for a, b, c, e in holes if a - .01 < u < b + .01)
    for k in range(1, n):
        y = base
        for c, e in cuts(X(k)) + [(top, top)]:
            if c - y > .1:
                w.rect(d, "ws_ochre_seam", X(k) - .02, X(k) + .02, max(y, base), c, .005)
            y = max(y, e)
    for k in range(1, 5):
        y = base + ph * k
        for a, b in w.spans([(p, q) for p, q, c, e in holes if c < y < e]):
            w.rect(d, "ws_ochre_seam", a, b, y - .02, y + .02, .006)
    w.box(mesh, "ws_silver_metal", -.05, w.L + .05, top - .1, top + .06, -.3, .07, "fbtlr")
    for a, b, c, e in doors:                                      # glazed sectional doors: grey light, no shop behind
        f = w.out(-.3)
        f.rect(mesh, "glass_dark", a, b, 0, e)
        grid(mesh, f, (a, b, 0, e), 3, 6, "ws_white_frame", .07)
    f = w.out(-.3)
    f.rect(mesh, "glass_dark", entry[0], entry[1], 0, entry[3])
    grid(mesh, f, entry, 5, 6, "ws_white_frame", .06)
    G._lit_quad(ctx, w.a, w.b, w.n, -.29, entry[0] / w.L, entry[1] / w.L, .1, entry[3], "lit_neutral", [(16.5, 19.5)])
    u = X(11.9)
    K.frame(d, f, "ws_white_frame", K.Rect(u - .5, u + .5, 0, 2.2), K.Rect(u - .4, u + .4, .2, 2.1), .08)
    K.pull(m, f, u + .44, .9, 1.3, .08, "kit_steel", .014)
    f = w.out(-.12)
    f.rect(mesh, "glass_dark", window[0], window[1], window[2], window[3])
    grid(mesh, f, window, 5, 3, "ws_white_frame", .06)
    G._lit_quad(ctx, w.a, w.b, w.n, -.11, window[0] / w.L, window[1] / w.L, window[2], window[3], "lit_neutral", [(16.5, 18.5)])
    w.box(d, "ws_white_frame", window[0] - .05, window[1] + .05, window[2] - .08, window[2], 0, .09, "ftb")
    c0, c1 = entry[0] - .7, entry[1] - .05                        # its flat canopy on three rods
    K.canopy(mesh, w, c0, c1, 4.18, 1.6, .28, "ws_silver_metal", small=d, effort=0)
    for k in range(3):
        x = c0 + .4 + (c1 - c0 - .8) * k / 2
        K.tube(d, w, [(x, 5.5, 0), (x, 4.46, 1.35)], K.round_section(.03, 4), "ws_dark_frame", caps=False)
        w.box(d, "ws_dark_frame", x - .1, x + .1, 5.4, 5.6, 0, .05, "flrb")
    for x in (X(1.1), X(5.05), X(8.75), X(14.5)):                 # black wall lanterns
        K.lantern(m, w, x, 2.75, h=.5, o=.28)
        w.box(d, "kit_black", x - .07, x + .07, 2.6, 2.95, .2, .34, "flrb")
        K.glow(ctx, w, K.Rect(x - .06, x + .06, 2.64, 2.86), .36)
    # the brick planter under the window, kept shallow: the game's footway runs close by
    t = K.Wall(w.a, w.b, tops=True)
    a, b = entry[1] + .15, w.L - .35
    t.box(mesh, "ws_plinth_brick", a, b, -.1, .85, 0, .62, "flr")
    t.box(mesh, "ws_step_concrete", a - .03, b + .03, .85, .93, .0, .65, "flrt")
    t.box(mesh, "ws_soil", a + .2, b - .2, .93, .94, .06, .48, "t")
    K.planting(d, [w.at(a + .2), w.at(b - .2)], .9, .45, .05, .3, .55, "870r", ("grass",), None, effort=1)


def grid(mesh, f, hole, cols, rows, mat, wide):
    a, b, c, d = hole
    h = wide / 2
    K.frame(mesh.detail, f, mat, K.Rect(a, b, c, d), K.Rect(a + wide, b - wide, c + wide, d - wide), .05, returns="i")
    for k in range(1, cols):
        u = a + (b - a) * k / cols
        f.box(mesh.detail, mat, u - h, u + h, c + wide, d - wide, 0, .045, "flr")
    for k in range(1, rows):
        y = c + (d - c) * k / rows
        f.box(mesh.detail, mat, a + wide, b - wide, y - h, y + h, 0, .04, "f")


def silver_side(mesh, w):
    """The west wing's side to the narrow yard: ribbed silver metal over a pale base, small upright windows."""
    d, m = mesh.detail, mesh.close
    holes = [(2.2 + 4.6 * k, 3.0 + 4.6 * k, 3.1, 4.7) for k in range(8)]
    w.rect(mesh, "ws_wing_paint", 0, w.L, -.2, 1.4)
    pierced(mesh, "ribbed_a9b0b4", w, 0, w.L, 1.4, WING, holes)
    for h in holes:
        reveal(mesh, "ws_dark_frame", w, h, -.1, 0)
        w.rect(mesh, "glass_dark", *h, -.1)
        K.frame(d, w, "ws_dark_frame", K.Rect(h[0] - .06, h[1] + .06, h[2] - .06, h[3] + .06), K.Rect(*h), .04, returns="")
        w.out(-.1).box(d, "ws_dark_frame", h[0], h[1], 3.86, 3.92, 0, .04, "fb")
    w.box(d, "ws_silver_metal", 0, w.L, WING - .14, WING + .02, 0, .05, "fb")
    w.box(d, "ws_silver_metal", 0, w.L, 1.36, 1.44, 0, .04, "fb")


def roofs(mesh, w, t):
    """Skylights, ventilation units and ducts where the aerial of spring 2025 shows them (+-1 m). s along the front,
    q metres behind it."""
    at = lambda s, q: w.at(U(s), -q)
    flat = (-w.eu[0], -w.eu[1])
    for s, q, y in ((3.2, 11.0, DECK), (2.6, 18.2, DECK), (11.4, 17.2, DECK), (19.4, 19.6, DECK), (9.0, 38.5, 5.5), (9.6, 53.5, 5.5), (32.4, 44.0, 5.5), (32.8, 51.0, 5.5)):
        c, a = at(s, q), 0.75
        mesh.box("ws_silver_metal", c, flat, a + .1, a + .1, y, y + .28)
        mesh.box("glass_dark", c, flat, a, a, y + .28, y + .36)
    for s, q, y, sx, sy, h in ((20.5, 11.5, DECK, 1.5, 1.1, 1.5), (8.4, 11.0, DECK, 1.0, .8, 1.1), (18.0, 15.5, DECK, .9, .9, 1.0), (35.0, 18.6, DECK, 1.2, .8, 1.2),
                               (9.3, 45.5, 5.5, 1.3, .9, 1.4), (9.9, 60.5, 5.5, 1.2, .9, 1.3), (33.5, 33.0, 5.5, 1.4, 1.0, 1.4), (32.2, 58.5, 5.5, 1.6, 1.0, 1.5), (32.0, 66.0, 5.5, .9, .9, 1.2), (31.6, 71.0, 5.5, 2.4, .8, 1.2)):
        mesh.box("shops_rtu", at(s, q), flat, sx, sy, y + .15, y + h)


# ---- 996 -------------------------------------------------------------------------------------------
# The extension stands on the outline in the map (longer()); its length +-0.5 m from the aerial of 2025, its height,
# and roof form are an ESTIMATE: seen from above only.
MORE = 7.0
EAVES, RIDGE, ANNEX = 3.0, 4.85, 3.5         # lidar, lidar, ESTIMATE from its shadow


def longer(rings):
    """The mapped outline of 996 carried MORE metres south: the two southern corners move along the sides."""
    outer, inner = rings[0]
    pts = outer[:-1] if outer[0] == outer[-1] else outer
    south = sorted(range(len(pts)), key=lambda i: pts[i][1])[:2]
    out = []
    for i, p in enumerate(pts):
        q = p
        if i in south:
            o = next(pts[k % len(pts)] for k in (i - 1, i + 1) if k % len(pts) not in south)
            k = MORE / math.hypot((p[0] - o[0]) * 82600, (p[1] - o[1]) * 111200)
            q = (p[0] + (p[0] - o[0]) * k, p[1] + (p[1] - o[1]) * k)
        out.append(q)
    return [(out + out[:1] if outer[0] == outer[-1] else out, inner)] + list(rings[1:])


def cottage_996(mesh, b, ctx, rng, vols):
    v = vols[0]
    v.use = "retail"
    d, m = mesh.detail, mesh.close
    raw = v.rings[0]
    ring = G.offset_ring(raw, .15)
    k = max(range(4), key=lambda i: K.Wall(ring[i], ring[(i + 1) % 4]).n[1])
    c = [ring[(k + i) % 4] for i in range(4)]     # north-east, north-west, south-west, south-east
    split = lambda p, q: K.Wall(p, q).at(K.Wall(p, q).L - MORE)
    mw, me = split(c[1], c[2]), split(c[0], c[3])
    north, west, east = K.Wall(c[0], c[1]), K.Wall(c[1], mw), K.Wall(me, c[0])
    paint, sash = "ws_cottage_paint", "ws_cottage_sash"
    L, ridge = north.L, (EAVES, RIDGE)

    def window(w, u, y0=.95, y1=2.4, wide=.8):
        return (u - wide / 2, u + wide / 2, y0, y1)

    def fit(w, hole, light=True):
        reveal(mesh, sash, w, hole, -.07, 0)
        w.rect(mesh, "glass_dark", *hole, -.07)
        K.frame(d, w, sash, K.Rect(hole[0] - .05, hole[1] + .05, hole[2] - .05, hole[3] + .05), K.Rect(*hole), .03)
        ym = (hole[2] + hole[3]) / 2
        w.out(-.07).box(d, sash, hole[0], hole[1], ym - .025, ym + .025, 0, .05, "ftb")
        K.sill(m, w, K.Rect(hole[0] - .05, hole[1] + .05, hole[2] - .05, hole[3]), "ws_trim_stone", .05, .07)
        if light:                                                 # lit in office hours only: dark by a winter evening
            G._lit_quad(ctx, w.a, w.b, w.n, -.06, hole[0] / w.L, hole[1] / w.L, hole[2], hole[3], "lit_neutral", [(16.2, 17.2)])
    # the street gable: places as fractions of its width from the east corner (photo of 2011)
    door = (.61 * L - .62, .61 * L + .62, 0.02, 2.45)
    wins = [window(north, .125 * L), window(north, .38 * L), window(north, .865 * L, 1.35, 2.4, .7)]
    pierced(mesh, paint, north, 0, L, -.2, EAVES, wins + [door])
    for h in wins:
        fit(north, h)
    reveal(mesh, sash, north, door, -.1, 0)
    north.rect(mesh, "ws_cottage_door", door[0], door[1], 0, 2.1, -.1)
    north.rect(mesh, "glass_dark", door[0], door[1], 2.1, 2.45, -.1)
    u = .61 * L
    f = north.out(-.1)
    f.rect(d, "glass_dark", u - .32, u + .32, 1.05, 1.9, .012)      # the leaf itself is an ESTIMATE
    K.frame(m, f, "ws_cottage_door", K.Rect(u - .4, u + .4, .97, 1.98), K.Rect(u - .32, u + .32, 1.05, 1.9), .03)
    K.frame(d, north, sash, K.Rect(door[0] - .09, door[1] + .09, 0, 2.62), K.Rect(*door), .04)
    K.pull(m, f, u + .43, .9, 1.25, .01, "kit_steel", .014)
    K.steps(mesh, north, u - .8, u + .8, .02, 1, "trim_concrete", tread=.3, landing=.9, effort=0)
    # the gable, the taupe band at the eaves, the blank dark sign, a louvre, floodlights
    north.shape(mesh, paint, [(0, EAVES), (L, EAVES), (L / 2, RIDGE)], 0)
    band = "ws_cottage_band_paint"
    north.box(d, band, 0, L, EAVES - .1, EAVES + .08, 0, .035, "ftb")
    north.box(mesh, "ws_dark_sign", L * .30, L * .72, EAVES + .2, EAVES + .92, 0, .18, "flrbt")
    K.frame(m, north.out(.18), "kit_iron", K.Rect(L * .30, L * .72, EAVES + .2, EAVES + .92), K.Rect(L * .30 + .05, L * .72 - .05, EAVES + .25, EAVES + .87), .02)
    K.louvre(d, north, K.Rect(L / 2 - .22, L / 2 + .22, EAVES + 1.05, EAVES + 1.4), "kit_grey", effort=0)
    for x, y, r in ((L / 2, RIDGE - .22, .3), (.35, EAVES - .3, .25), (L - .35, EAVES - .3, .25)):
        K.flood(m, north, x, y, r, "kit_black")
        north.box(d, "kit_black", x - .1, x + .1, y - .08, y + .06, .05, r + .05, "flrb")
        K.glow(ctx, north, K.Rect(x - .09, x + .09, y - .06, y + .05), r + .06, "lit_neutral")
    # the sides: smooth panels with one level joint, corner boards
    e_hole = window(east, east.L - 1.4)
    pierced(mesh, paint, east, 0, east.L, -.2, EAVES, [e_hole])
    fit(east, e_hole)
    west.rect(mesh, paint, 0, west.L, -.2, EAVES)
    for w in (east, west):
        w.rect(d, band, 0, w.L, 2.28, 2.31, .006) if w is west else [w.rect(d, band, a, z, 2.28, 2.31, .006) for a, z in w.spans([(e_hole[0] - .06, e_hole[1] + .06)])]
    for w, x in ((north, 0), (north, L - .12), (east, east.L - .12), (west, 0)):
        w.box(d, band, x, x + .12, -.05, EAVES - .1, 0, .03, "flr")
    for x in (3.2, 3.45):                                         # conduits far back on the east side
        K.conduit(m, east, [(x, .4), (x, 2.7)], "kit_grey", r=.02)
    K.cabinet(m, east, 3.05, 3.6, .55, 1.25, .16, "kit_grey")
    # the roof: two slopes with a small overhang, open eaves
    over, h = .32, RIDGE - EAVES
    drop, thick = over * h / (L / 2), .10
    back = west.L + .12
    q = lambda x, y, z: north.P(x, y, -z)                         # z metres behind the gable
    for sg in (0, 1):
        x0, x1 = (-over, L / 2) if sg == 0 else (L + over, L / 2)
        lo, hi = EAVES - drop + .06, RIDGE + .06
        top = [q(x0, lo + thick, -over), q(x1, hi + thick, -over), q(x1, hi + thick, back), q(x0, lo + thick, back)]
        und = [q(x0, lo, -over), q(x1, hi, -over), q(x1, hi, back), q(x0, lo, back)]
        want = (0, 1, 0)
        G.lmb_quad(mesh, "ws_cottage_roof", top, want)
        G.lmb_quad(mesh, paint, und, (0, -1, 0))
        nn = (north.n[0], 0, -north.n[1])
        G.lmb_quad(mesh, "ws_cottage_roof", [und[0], und[1], top[1], top[0]], nn)
        G.lmb_quad(mesh, "ws_cottage_roof", [und[3], und[2], top[2], top[3]], (-nn[0], 0, -nn[2]))
        side = (north.eu[0] * (1 if sg else -1), 0, -north.eu[1] * (1 if sg else -1))
        G.lmb_quad(mesh, "ws_cottage_roof", [und[0], und[3], top[3], top[0]], side)
    K.vent_stack(mesh, north.at(L * .42, -6.2), RIDGE - .25, .65, .06, "kit_lead", effort=0)
    # the back gable over the extension, and the extension: white walls, a flat dark roof with a white edge
    back_w = K.Wall(mw, me)
    back_w.shape(mesh, paint, [(0, 0), (L, 0), (L, EAVES), (L / 2, RIDGE), (0, EAVES)], 0)
    ann = [me, mw, c[2], c[3]]
    walls = [K.Wall(ann[i], ann[(i + 1) % 4]) for i in range(4)]
    walls[2].rect(mesh, paint, 0, L, -.2, ANNEX)                   # its openings are not known: plain
    walls[1].rect(mesh, paint, 0, walls[1].L, -.2, ANNEX)
    walls[3].rect(mesh, paint, 0, walls[3].L, -.2, ANNEX)
    inn = G.offset_ring(ann, -.25)
    mesh.flat("ws_cottage_roof", [inn], ANNEX - .1, True)
    mesh.flat("ws_white_frame", [ann, G.oriented(inn, False)], ANNEX + .05, True)
    K.sweep(mesh, ann, [(0, -.18), (.05, -.18), (.05, .05), (0, .05)], "ws_white_frame", ANNEX, closed=True, tops=True)
    for i in range(4):
        z = K.Wall(inn[(i + 1) % 4], inn[i])
        z.rect(mesh, "ws_white_frame", 0, z.L, ANNEX - .1, ANNEX + .05)
    lot(mesh)
    ctx.record([raw[(k + i) % 4] for i in range(4)], 0.0, EAVES)
    return RIDGE + .2


# World x, z -> plan x, y is (x, -z). Clipped hedge along the pavement (aerial of 2025), +-1 m.
HEDGE = [(-1060.0, 162.6), (-1074.0, 164.5)]


def lot(mesh):
    w = K.Wall(*HEDGE, tops=True)
    w.box(mesh, "ws_soil", -.2, w.L + .2, -.05, .06, -1.25, .12, "flrkt")
    shrubs(mesh, w, 0, w.L, -1.1, 0, .05, .8, 9, 1, True)
    r = K.Wall(w.at(w.L - 1.1, -1.1), w.at(w.L - 1.1, -3.4), tops=True)     # its short return at the entrance
    shrubs(mesh, r, 0, r.L, 0, 1.1, 0, .8, 1, 1, True)
    for p in ((-1071.1, 153.1), (-1082.9, 154.5)):                          # white bollards at the cottage's corners
        K.bollard(mesh, p, 0, 1.0, .09, "ws_bollard", effort=0)
