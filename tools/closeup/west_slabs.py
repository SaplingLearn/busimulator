"""The West Campus halls: three slabs of one design (way/29889456, way/813732836, way/29680668: numbers 273, 275 and
277) and the curved dining link between two of them (way/813732837). Whole buildings, drawn with the helpers of
stuvi.py. Sources and what is not known: refs/survey/stuvi-dorms.md.

The long sides are a concrete frame of twelve bays, pink aggregate between its posts, one window a bay; the short
ends are orange brick with one strip of windows. Under each stands a wider podium of one storey, whose walls are a
grid of small rounded openings.
"""
from . import kit as K
from . import stuvi as S

G = None  # the generator's namespace, set by closeup.load()

CONC, SPANDREL, PINK, BRICK = "trim_concrete_b2aaa0", "trim_concrete_beb7ad", "aggregate_ccb8af", "brick_c09e82"
PENT, CAP, RIB = "panel_d3d6cc", "painted_dcded8", "trim_concrete_c4bdb0"
PLAIN = {
    CONC: (178, 170, 160), SPANDREL: (190, 183, 173), PINK: (204, 184, 175), BRICK: (192, 158, 130),
    PENT: (211, 214, 204), CAP: (220, 222, 216), RIB: (196, 189, 176),
    "slab_navy_steel": (34, 44, 66), "slab_canopy_metal": (128, 132, 134), "slab_tan_door": (178, 128, 92),
    "slab_ac_unit": (206, 204, 196), "slab_louvre_metal": (186, 191, 193), "slab_alum_frame": (196, 198, 198),
}

OUT = S.OUT
POD, FRAME_TOP, FLOOR = 4.6, 38.0, 2.7          # m: roof of the podium, top of the concrete frame, storey 3 up
F3 = FRAME_TOP - .45 - 11 * FLOOR               # the foot of storey 3; storey 2 is a little taller
LOW, TALL = 1.5, 41.5                           # the long low penthouse, and the top of the box on it
BAYS = 12

# ref: (long wall towards the field of the stadium, how far the podium stands out there, at that wall's start and at
# its end). Where a mapped path or a neighbour leaves no room, nothing. The other long side: flush.
SLABS = {
    "way/29889456": (2, 1.75, 3.8, 0.0),        # east end, then the dining link
    "way/813732836": (3, 1.75, 0.0, 2.6),       # the dining link, then the path to number 277
    "way/29680668": (3, 1.75, 3.0, 0.0),        # that path, then Babcock Street
}


def slab(mesh, b, ctx, rng, vols):
    ring = vols[0].rings[0]
    if len(ring) != 4:
        return G.landmark_default(mesh, b, ctx, rng, vols)
    t = S.Job(mesh, ctx, b, vols[0].use)
    field, proud, at0, at1 = SLABS[b.ref]
    ro = G.offset_ring(ring, OUT)
    walls = [K.Wall(ro[(field + k) % 4], ro[(field + k + 1) % 4]) for k in range(4)]    # field side, end, lane side, end
    long_side(t, walls[0], "field", True)
    long_side(t, walls[2], "lane", False)
    short_end(t, walls[1], "end1", at1)
    short_end(t, walls[3], "end0", at0)
    podium(t, walls, proud, at0, at1)
    # the top: a plain concrete edge, a long low penthouse with a taller box in its middle
    S.ring_top(t, ro, FRAME_TOP - .02)
    S.lip(t, ro, FRAME_TOP - .45, FRAME_TOP, .22, CONC)
    w, D = walls[0], walls[1].L
    S.box_on(t, w, 4, w.L - 4, 4.2, D - 4.2, FRAME_TOP - .02, FRAME_TOP + LOW, PENT)
    m = w.L / 2
    S.box_on(t, w, m - 4.75, m + 4.75, 5.4, D - 5.4, FRAME_TOP + LOW - .02, TALL, PENT)
    for u, d in ((m - 7.5, 8.5), (m + 8.0, 7.5), (m + 12.5, 9.0)):
        p = w.at(u, -d)
        t.far.box("slab_canopy_metal", p, w.eu, .45, .45, FRAME_TOP + LOW, FRAME_TOP + LOW + .9)
    ctx.record(ring, 0.0, FRAME_TOP)
    return TALL


def long_side(t, w, tag, wide):
    f = S.Facade(t, w, tag)
    L, bay = w.L, (w.L - .3) / BAYS
    m = t.mesh
    post = lambda k: .15 + bay * k
    r = K.rng(t.b, tag)
    for n in range(2, 14):
        y0 = F3 + FLOOR * (n - 3) if n > 2 else F3 - 2.2
        y1 = F3 + FLOOR * (n - 2)
        a, z = y1 - 1.72, y1 - .07                          # the window hangs right under the next storey's spandrel
        for k in range(BAYS):
            c = post(k) + bay / 2
            if wide and k in (5, 6):                        # the rooms for three: a window from post to post
                s0, s1 = post(k) + .2, post(k + 1) - .2
                for u0, u1, sub in ((s0, c - .8, (.02, .98, 0, .69)), (c - .8, c + .8, (0, 1, 0, 1)), (c + .8, s1, (.02, .98, 0, .69))):
                    f.window("dorm", u0, u1, a, z, sub=sub, lit=n)
                bars = [(c - .8, .05), (c + .8, .05)]
            else:
                s0, s1, bars = c - .9, c + .9, ()
                f.window("dorm", s0, s1, a, z, lit=n)
            if n <= 6:
                S.frames(t.near, w, s0, s1, a, z, "kit_bronze", bars, (), .07, .06)
            if r.random() < .04:                            # an air conditioner in the vent row
                w.box(t.far, "slab_ac_unit", c + .05, c + .65, a + .05, a + .45, 0, .35, "flrtb")
        if n > 2:                                           # the spandrel under it, between two thin lips
            w.box(m, SPANDREL, 0, L, y0, y0 + .75, 0, .16, "ftb")
            for y in (y0, y0 + .66):
                w.box(t.far, CONC, 0, L, y, y + .09, .16, .25, "ftb")
            if n <= 8:
                herringbone(t.near, w.out(.16), post, bay, y0 + .09, y0 + .66, 2 if n <= 5 else 1)
    f.close(PINK, POD if wide else -.2, FRAME_TOP - .45)
    for k in range(BAYS + 1):
        c = post(k)
        half = .14 if 0 < k < BAYS else .15
        w.box(m, CONC, c - half, c + half, POD if wide else 0, FRAME_TOP - .45, 0, .3, "flr")
    w.rect(m, CONC, 0, L, FRAME_TOP - .45, FRAME_TOP, .0)


def herringbone(m, w, post, bay, y0, y1, rows):
    """The woven relief of the spandrels: slanting ribs in panels that lean the other way by turns."""
    h = y1 - y0
    for k in range(BAYS):
        a, z = post(k) + .16, post(k + 1) - .16
        n = 6
        for j in range(n):
            u0, u1 = a + (z - a) * j / n, a + (z - a) * (j + 1) / n
            s = 1 if j % 2 else -1
            for i in range(2 * rows):
                y = y0 + h * (i + .5) / (2 * rows)
                d = h / (4 * rows) * 1.3
                lo, hi = max(y0, y - d * s - .03), min(y1, y + d * s - .03)
                p, q = (max(y0, min(y1 - .06, v)) for v in (y - d * s - .03, y + d * s - .03))
                w.face(m, CONC, [(u0, p, .012), (u1, q, .012), (u1, q + .06, .012), (u0, p + .06, .012)])


def short_end(t, w, tag, podium_out):
    """Orange brick, blank but for one strip: two narrow windows a storey either side of a concrete post, pink panels
    under them, a ledge at every floor."""
    f = S.Facade(t, w, tag)
    c, foot = w.L / 2, POD if podium_out else 0
    for n in range(2, 14):
        y0 = F3 + FLOOR * (n - 3) if n > 2 else F3 - 2.2
        y1 = F3 + FLOOR * (n - 2)
        for u0, u1 in ((c - 1.1, c - .15), (c + .15, c + 1.1)):
            f.window("dorm", u0, u1, y1 - 1.85, y1 - .1, lit=n)
            f.panel(PINK, u0, u1, y0 if n > 2 else POD, y1 - 1.85)
            if n <= 6:
                S.frames(t.near, w, u0, u1, y1 - 1.85, y1 - .1, "kit_bronze", (), (), .06, .05)
        w.box(t.mesh, CONC, c - 1.3, c + 1.3, y1 - .1, y1, 0, .42, "flrtb")
    f.hole(c - .15, c + .15, POD, FRAME_TOP - .45)
    w.box(t.mesh, CONC, c - .15, c + .15, POD, FRAME_TOP - .45, -.02, .22, "flr")
    for a, z in ((0, .6), (w.L - .6, w.L)):
        f.hole(a, z, 0, 99)
        w.box(t.mesh, CONC, a, z, foot, FRAME_TOP - .45, -.05, .06, "flr")
    f.close(BRICK, -.2 if not podium_out else POD, FRAME_TOP - .45)
    w.rect(t.mesh, CONC, 0, w.L, FRAME_TOP - .45, FRAME_TOP, .0)


# ---- the podium --------------------------------------------------------------------------------------------

FASCIA, LEDGE = 3.0, .2                         # the grid of openings ends here; then a ledge, pink panels, a white cap


def podium(t, walls, proud, at0, at1):
    w = walls[0]
    D = walls[1].L
    a, z = w.at(-at0, proud), w.at(w.L + at1, proud)
    front = K.Wall(a, z)
    ring = [a, z, w.at(w.L + at1, -D + .02), w.at(-at0, -D + .02)]
    t.mesh.flat("roof_gravel", [G.oriented(ring, True)], POD, True)
    t.ctx.record(ring, 0.0, POD)
    bay = (w.L - .3) / BAYS
    ref = t.b.ref
    f = S.Facade(t, front, "podium")
    L = front.L
    spots = [at0 + .15 + bay * k for k in range(BAYS + 1)]
    door = None
    if ref == "way/813732836":                              # two pairs of doors in the ninth bay from the link
        door = 8
        u = (spots[8] + spots[9]) / 2
        f.doors(u, 2, 2.35, FASCIA, "trim_white", .9)
        front.box(t.mesh, CONC, u - 2.9, u + 2.9, FASCIA + .02, FASCIA + .2, 0, 2.3, "flrtb")
        for x in (u - 1.2, u + 1.2):
            K.downlight(t.near, front, x, 1.3, FASCIA + .02, .1, ctx=t.ctx)
    if at0:
        f.hole(0, at0 - .15, -1, 99)
        front.rect(t.mesh, BRICK, 0, at0 - .15, -.2, POD - .22)
    if at1:
        f.hole(L - at1 + .15, L, -1, 99)
        front.rect(t.mesh, BRICK, L - at1 + .15, L, -.2, POD - .22)
    if ref == "way/29680668":                               # number 277, as far as one can tell: a door in the brick
        u = at0 / 2 - .05                                   # beside the path, under a small sloping hood of grey metal
        front.rect(t.mesh, "glass_dark", u - .55, u + .55, 0, 2.7, .02)
        S.frames(t.far, front, u - .62, u + .62, 0, 2.75, "slab_alum_frame", (), (.95, 2.2), .08, .1)
        K.pull(t.near, front, u + .4, .9, 1.5, .1, "kit_steel", .016)
        front.bracket(t.mesh, "slab_canopy_metal", [(0, 2.85), (1.15, 2.85), (1.15, 3.0), (0, 3.55)], u - .95, u + .95)
        f.glow(u - .5, u + .5, .1, 2.65, .02, "lit_soft", [(16.0, 35.0)])
    for k in range(BAYS):
        s0, s1 = spots[k] + .14, spots[k + 1] - .14
        if k != door:
            f.window("comb", s0, s1, .12, FASCIA, lit=("lit_soft", [(16.0, 26.0)]))
    for c in spots:
        front.box(t.mesh, RIB, c - .14, c + .14, -.2, POD - .3, 0, .1, "flr")
    f.close(PINK, FASCIA, POD - .22)
    f.close(RIB, -.2, FASCIA)
    front.box(t.mesh, CONC, 0 if not at0 else at0 - .15, L if not at1 else L - at1 + .15, FASCIA, FASCIA + .14, 0, .5, "flrtb")
    grid_ribs(t, front, spots, door)
    # its ends
    for i, out in ((1, at1), (3, at0)):
        e = walls[i]
        s = e.out(out) if out else e
        if out:
            s = K.Wall(s.at(-proud if i == 1 else 0), s.at(s.L + (proud if i == 3 else 0)))
            g = S.Facade(t, s, f"pod{i}")
            if ref == "way/29889456":
                claflin_door(t, g, s)
            g.close(BRICK, -.2, POD - .22)
        else:                                               # flush with the slab: only the podium's own side
            s = K.Wall(e.at(-proud), e.at(0)) if i == 1 else K.Wall(e.at(e.L), e.at(e.L + proud))
            s.rect(t.mesh, BRICK, 0, s.L, -.2, POD - .22)
        s.box(t.mesh, CAP, 0, s.L, POD - .24, POD + .06, 0, .1, "ftb")
        if out:                                             # and its back, beside the lane
            x = K.Wall(w.at(w.L + at1, -D), w.at(w.L, -D)) if i == 1 else K.Wall(w.at(0, -D), w.at(-at0, -D))
            x.rect(t.mesh, BRICK, 0, x.L, -.2, POD)
    front.box(t.mesh, CAP, 0, L, POD - .24, POD + .06, 0, .12, "ftb")


def grid_ribs(t, w, spots, door):
    """The ribs of the grid stand out of its glass."""
    for k in range(BAYS):
        if k == door:
            continue
        s0, s1 = spots[k] + .14, spots[k + 1] - .14
        for j in range(1, 8):
            c = s0 + (s1 - s0) * j / 8
            w.box(t.near, RIB, c - .05, c + .05, .12, FASCIA, 0, .07, "flr")
        for j in range(1, 6):
            y = .12 + (FASCIA - .12) * j / 6
            w.box(t.near, RIB, s0, s1, y - .05, y + .05, 0, .07, "ftb")


def claflin_door(t, g, w):
    """Number 273: a flat navy canopy on two rods and a post, aluminium doors with side lights, a tan door beside."""
    u = 4.2                                                 # near the south corner (the wall starts there)
    g.doors(u, 1, 2.35, 3.0, "slab_alum_frame", .95, side=.32)
    g.panel("slab_tan_door", u + 2.0, u + 3.05, 0, 2.3)
    S.frames(t.far, w, u + 1.94, u + 3.11, 0, 2.36, "slab_tan_door", (), (), .07, .07)
    K.pull(t.near, w, u + 2.15, .95, 1.2, .0, "kit_steel", .014)
    a, z = u - 3.0, u + 1.6
    w.box(t.mesh, "slab_navy_steel", a, z, 3.2, 3.62, 0, 2.6, "flrtb")
    w.box(t.mesh, "slab_navy_steel", a + .1, a + .28, 0, 3.2, 2.2, 2.38, "flrk")
    for x in (a + .4, z - .5):
        K.tube(t.far, w, [(x, 4.25, .02), (x, 3.62, 2.3)], K.round_section(.03, 4), "slab_navy_steel")
    for x in (a + 1.2, z - 1.0):
        K.downlight(t.near, w, x, 1.3, 3.2, .09, ctx=t.ctx)


# ---- the dining link ------------------------------------------------------------------------------------------

LINK_H = 5.3


def link(mesh, b, ctx, rng, vols):
    """One tall storey: towards the field a curved wall of glass between slim posts, a plain fascia, a screen of
    louvres on the roof. The lane side is not known: plain and pale."""
    ring = vols[0].rings[0]
    if len(ring) != 54:
        return G.landmark_default(mesh, b, ctx, rng, vols)
    t = S.Job(mesh, ctx, b, vols[0].use)
    shared = (33, 53)                                       # against the two halls
    ds = [0.0 if i in shared else OUT for i in range(54)]
    ro = G.offset_ring_var(ring, ds)
    glass = list(range(0, 33))
    # the map's many short pieces, two or three at a time: about two metres of wall each
    pts, run = [ro[0]], 0.0
    for i in glass:
        run += G.dist(ro[i], ro[i + 1])
        if run >= 1.8 or i == 32:
            pts.append(ro[i + 1])
            run = 0.0
    for p, q in zip(pts, pts[1:]):
        w = K.Wall(p, q)
        f = S.Facade(t, w, f"g{round(p[0])},{round(p[1])}")
        f.quad("grid", 0, w.L, .25, 4.4, sub=(.02, .98, .02, .75), lit=("lit_soft", [(16.0, 23.0)]))
        w.rect(mesh, CONC, 0, w.L, -.2, .25)
        w.rect(mesh, RIB, 0, w.L, 4.4, LINK_H)
        w.box(t.far, "slab_louvre_metal", -.06, .06, 0, LINK_H, 0, .16, "flr")
        for y in (1.63, 3.02, 4.36):
            w.box(t.far, "slab_louvre_metal", 0, w.L, y - .04, y + .04, 0, .09, "fb" if y > 1.7 else "ftb")
        w.box(t.near, "slab_louvre_metal", w.L / 2 - .035, w.L / 2 + .035, .25, 4.4, 0, .09, "flr")
        w.box(mesh, CAP, 0, w.L, LINK_H - .1, LINK_H + .05, 0, .1, "ft")
    inner = [K.Wall(p, q).at(0, -1.3) for p, q in zip(pts, pts[1:])] + [K.Wall(pts[-2], pts[-1]).at(K.Wall(pts[-2], pts[-1]).L, -1.3)]
    for p, q in zip(inner, inner[1:]):                      # the louvres: from the front, and from behind over the roof
        w = K.Wall(p, q)
        for k in range(8):
            y = LINK_H + .25 + .22 * k
            w.rect(mesh, "slab_louvre_metal", 0, w.L, y, y + .13, 0)
            K.Wall(q, p).rect(t.near, "slab_louvre_metal", 0, w.L, y, y + .13, .02)
        w.box(t.far, "slab_canopy_metal", 0, .07, LINK_H, LINK_H + 2.0, -.12, -.03, "flrk")
    for i in range(34, 53):
        w = K.Wall(ro[i], ro[i + 1])
        w.rect(mesh, RIB, 0, w.L, -.2, LINK_H + .05)
    poly = pts + ro[34:54]
    S.ring_top(t, G.oriented(poly, True), LINK_H, "roof_light")
    ctx.record(ring, 0.0, LINK_H)
    return LINK_H + 2.0
