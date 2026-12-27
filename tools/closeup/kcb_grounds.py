"""The ground round the Kenmore Classroom Building (way/316156068): what is built there and stands up. The car park's
walls, kerbs, guard rail and railings, the attendant's booth with its gate, the rails of the garden and of the walk beside
the building, the bicycle hoops on the alley. Paving, bays and trees are in
src/kcb-grounds.js, plants in tools/streets/parts/kcb_grounds.mjs; the outlines agree with those. The building itself is
not touched here. Sources, and what is not known: refs/survey/kcb-grounds.md. World metres, x east, z south.
"""
import math

from . import kit as K

G = None  # the generator's namespace, set by closeup.load()

BUILDINGS = {"way/316156068"}
WALL, CAP, BLUSH, SOIL, KERB, ZINC = "kcb_wall_concrete", "kcb_cap_concrete", "kcb_blush_concrete", "kcb_bed_soil", "kcb_kerb_granite", "kcb_guard_steel"
RAIL, PIPE = "kcb_rail_iron", "kcb_pipe_iron"               # (src/street-solids.js finds them by these names)
BOOTH, TRIM, ROOF, PANE, INSIDE = "kcb_booth_panel", "kcb_booth_frame", "kcb_booth_roof", "kcb_booth_glass", "kcb_booth_board"
CABINET, ARM, STRIPE, POST = "kcb_cabinet_paint", "kcb_arm_paint", "kcb_stripe_paint", "kcb_gate_paint"
PLAIN = {WALL: (182, 178, 168), CAP: (198, 195, 186), BLUSH: (206, 178, 160), SOIL: (106, 76, 61), KERB: (188, 186, 180), ZINC: (172, 179, 184),
         RAIL: (30, 30, 31), PIPE: (132, 138, 142), BOOTH: (226, 224, 217), TRIM: (92, 88, 82), ROOF: (178, 173, 164), PANE: (48, 58, 66), INSIDE: (150, 140, 124),
         CABINET: (205, 204, 197), ARM: (232, 230, 224), STRIPE: (168, 54, 46), POST: (206, 172, 62)}
FOOT = -.2

NORTH = [(808.2, 47.4), (811, 48), (814, 49.1), (817, 50.6), (821.5, 52.8)]
EAST = [(821.5, 52.8), (823.3, 58), (825.3, 63.3), (827.6, 70), (829.7, 75), (831.4, 80), (833.3, 85), (834.6, 89), (834.8, 91), (834.2, 93.1), (832.6, 94.7), (830.5, 95.5)]
INNER = [(829.8, 94.6), (831.3, 94.1), (832.5, 93), (833, 91.4), (832.7, 89.6), (831.2, 86.2), (829.6, 81), (828.5, 77.8), (826.5, 72), (824.3, 66.4), (822.7, 62), (821.2, 57.6), (820, 54.8), (818, 53.7),
         (815, 52.3), (811, 50.7), (808, 49.9)]
GUARD = [(786.75, 73.3), (784.75, 86.2), (784.4, 86.95), (783.95, 87.35)]
KERB_W = [(787.35, 72.9), (785, 86.9), (784.8, 88.4)]
KERB_S = [(785.1, 86.95), (812.8, 91.75)]
RAIL_S = [(785.05, 87.3), (784.85, 88.55), (812.3, 93.2)]
BOOTH_ROOF = [(813.4, 87.7), (817.8, 88.4), (817.2, 92.2), (812.9, 91.6)]
PLANTER = [(812.7, 92.15), (816.2, 92.7), (816.05, 93.65), (812.55, 93.1)]
WAY = [(822.35, 93.3), (826, 93.95), (825.8, 95.3), (822.15, 94.7)]
WALK_EDGE = [(793.7, 47.5), (789.75, 72.7)]
FORE = [(792.1, 43.45), (796.6, 44.15)]
HOOPS = [(801, 46.9), (801.75, 47), (802.5, 47.1), (803.25, 47.25), (806.4, 47.6)]


def loc(p):
    return (p[0], -p[1])


def finish(mesh, b, ctx, vols, top):
    d = mesh.detail
    raised(mesh, NORTH + EAST[1:] + INNER, .34, .13)
    wall(mesh, NORTH, .62, .16, BLUSH, BLUSH)
    wall(mesh, EAST, .62, .16, WALL, CAP)
    wall(mesh, KERB_W, .18, .1, KERB)
    wall(mesh, KERB_S, .16, .08, KERB)
    guard_rail(mesh, GUARD)
    two_rails(d, RAIL_S)
    booth(mesh, ctx)
    raised(mesh, PLANTER, .36, .12)
    raised(mesh, WAY, .22, .12)
    mesh.box(CABINET, loc((827.2, 94.75)), unit((827.2, 94.75), (828.2, 94.93)), .85, .42, FOOT, 1.2)
    gate(mesh)
    # the walk beside the building: in truth it climbs 0.4 m and comes down again, here it is level (NOT DONE: src/land.js)
    wall(mesh, WALK_EDGE, .16, .1, WALL)
    pipe(d, WALK_EDGE, .16, 1.05, PIPE)
    wall(mesh, FORE, .3, .13, WALL)
    pipe(d, FORE, .3, 1.05, RAIL)
    for c in HOOPS:
        K.bike_hoop(mesh, loc(c), (.16, .987), mat=ZINC, effort=0)
    # (the first begins with the lawn behind it: farther west it shut the way to the doors in the corner)
    for p, q in (((771.15, 70.08), (773.3, 70.4)), ((783.7, 71.1), (786.2, 71.5))):
        w = K.Wall(loc(p), loc(q))
        K.railing(d, w, [(0, 0, 0), (w.L, 0, 0)], 1.0, RAIL, pitch=.13, newels="ends", newel_top=None, effort=0)
    # a small blank plate on a post in the bed under the wall
    w = K.at_point(loc((777, 70.7)), unit((773.8, 70), (783, 71.4)), tops=True)
    w.box(d, RAIL, -.02, .02, FOOT, .55, -.02, .02, "flr")
    w.box(d, CAP, -.15, .15, .5, .72, .02, .04, "flrtk")


def unit(p, q):
    a, b = loc(p), loc(q)
    k = math.dist(a, b)
    return ((b[0] - a[0]) / k, (b[1] - a[1]) / k)


def wall(mesh, line, h, half, mat, cap=None):
    """A low wall or a kerb stone along a line; with `cap` a coping that stands out 4 cm."""
    pts = [loc(p) for p in line]
    for m, half_, y0, y1 in ((mat, half, FOOT, h),) + (((cap, half + .04, h, h + .07),) if cap else ()):
        side = [mitre(pts, i, half_) for i in range(len(pts))]
        a, b = [(p[0] + s[0], p[1] + s[1]) for p, s in zip(pts, side)], [(p[0] - s[0], p[1] - s[1]) for p, s in zip(pts, side)]
        ring = a + b[::-1]
        if G.oriented(ring, True) != ring:
            ring = ring[::-1]
        for p, q in zip(ring, ring[1:] + ring[:1]):
            mesh.wall(m, p, q, y0, y1)
        if y0 > 0 or not cap:
            mesh.flat(m, [ring], y1, True)


def mitre(pts, i, half):
    n = [G.right_normal(pts[k], pts[k + 1]) for k in (i - 1, i) if 0 <= k < len(pts) - 1]
    x, y = sum(v[0] for v in n), sum(v[1] for v in n)
    k = half * len(n) / (x * x + y * y)
    return x * k, y * k


def raised(mesh, line, h, rim):
    """A planted strip behind a kerb: stone sides and rim, soil a little lower."""
    ring = G.oriented([loc(p) for p in line], True)
    inner = G.offset_ring(ring, -rim)
    n = len(ring)
    for i in range(n):
        j = (i + 1) % n
        mesh.wall(KERB, ring[i], ring[j], FOOT, h)
        mesh.face(KERB, [(p[0], h, -p[1]) for p in (ring[i], ring[j], inner[j], inner[i])])
    mesh.flat(SOIL, [inner], h - .02, True)


def guard_rail(mesh, line):
    """Galvanized: a beam with two ribs towards the cars, on nine posts behind it, its end turned into the garden."""
    a, c = loc(line[0]), loc(line[1])
    w = K.Wall(a, c)
    if w.n[0] < 0:                                  # the ribs look at the car park, east
        w = K.Wall(c, a)
    s = [(0, .16), (.075, .1), (.02, 0), (.075, -.1), (0, -.16), (-.02, -.1), (-.03, 0), (-.02, .1)]
    to = lambda p: ((p[0] - w.a[0]) * w.eu[0] + (p[1] - w.a[1]) * w.eu[1], .6, (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1])
    path = [to(loc(p)) for p in line]
    for (u0, y, o0), (u1, _, o1) in zip(path, path[1:]):
        for (oa, ya), (ob, yb) in zip(s, s[1:] + s[:1]):
            q = [(u0, y + ya, o0 + oa), (u1, y + ya, o1 + oa), (u1, y + yb, o1 + ob), (u0, y + yb, o0 + ob)]
            w.face(mesh, ZINC, q if u0 > u1 else q[::-1])
    for k in range(9):
        u = w.L * (k + .25) / 8.5
        w.box(mesh, ZINC, u - .04, u + .04, FOOT, .74, -.19, -.03, "flrkt")


def two_rails(d, line):
    """Black, two rails between square posts; the corner post carries a ball (seen there; the others: NOT RESOLVED)."""
    pts = [loc(p) for p in line]
    for n, (a, c) in enumerate(zip(pts, pts[1:])):
        w = K.Wall(a, c)
        for y in (.3, .8):
            w.box(d, RAIL, 0, w.L, y, y + .05, -.022, .022, "fktb")
        m = max(1, round(w.L / 2.4))
        for k in range(m + 1 if n == len(pts) - 2 else m):
            u = w.L * k / m
            corner = n == 1 and k == 0
            w.box(d, RAIL, u - .038, u + .038, FOOT, .95 if corner else .9, -.038, .038, "fklrt")
            if corner or (n == 1 and k == m):
                K.newel(d, w, (u, .85, 0), .1, .076, RAIL, "ball", foot=False, effort=1)


def pipe(d, line, foot, h, mat):
    w = K.Wall(loc(line[0]), loc(line[1]))
    K.pipe_rail(d, w, [(0, foot, 0), (w.L, foot, 0)], h - foot, 2, mat, .022, 1.9, effort=0)


def booth(mesh, ctx):
    """The attendant's hut: a square house with a low hipped roof (air photos, lidar). The kind of its walls and where its windows and door
    are is NOT RESOLVED: drawn like the other booth of the same owner that has a hipped roof (docs/streets/service.md, lot R: white
    timber, windows of small panes), the counter to the way in. Panes under 0.42 m high get no furnished room (src/glass-sheets.js)."""
    eave = [loc(p) for p in BOOTH_ROOF]
    eave = G.oriented(eave, True)
    ring = G.offset_ring(eave, -.42)
    n = len(ring)
    for i in range(n):
        w = K.Wall(ring[i], ring[(i + 1) % n])
        east = w.n[0] > .8
        north = w.n[1] > .8
        w.box(mesh, BOOTH, 0, w.L, FOOT, 1.0, -.1, 0, "f")
        w.box(mesh, BOOTH, 0, w.L, 2.1, 2.5, -.1, 0, "f")
        for u0, u1 in ((0, .22), (w.L - .22, w.L)):
            w.rect(mesh, BOOTH, u0, u1, 1.0, 2.1)
        d = mesh.detail
        cols, bar = 5, .05
        pw, ph = (w.L - .44 - bar * (cols - 1)) / cols, (1.1 - 2 * bar) / 3
        for i_ in range(cols):
            for j_ in range(3):
                u, y = .22 + i_ * (pw + bar), 1.0 + j_ * (ph + bar)
                w.rect(mesh, PANE, u, u + pw, y, y + ph, -.04)
                K.glow(ctx, w, K.Rect(u + .01, u + pw - .01, y + .01, y + ph - .01), -.03, "lit_warm", 16.0, 26.0)
        for i_ in range(1, cols):
            u = .22 + i_ * (pw + bar)
            w.rect(mesh, BOOTH, u - bar, u, 1.0, 2.1, -.025)
        for j_ in (1, 2):
            y = 1.0 + j_ * (ph + bar)
            w.rect(mesh, BOOTH, .22, w.L - .22, y - bar, y, -.02)
        w.box(d, TRIM, .18, w.L - .18, .96, 1.02, 0, .05, "ftlr")
        if east:                                    # the counter where drivers pay, under a blank board
            w.box(mesh, TRIM, w.L * .3, w.L * .7, .95, 1.0, 0, .28, "flrtb")
            w.rect(d, ARM, w.L * .32, w.L * .68, .35, .85, .012)
            w.rect(d, CABINET, w.L * .35, w.L * .65, .39, .81, .016)
        if north:
            w.box(d, TRIM, w.L * .36, w.L * .64, .02, 2.1, 0, .03, "flrt")
            w.rect(d, BOOTH, w.L * .39, w.L * .61, .06, 1.1, .034)
            for y in (1.2, 1.63):
                w.rect(d, PANE, w.L * .39, w.L * .61, y, y + .39, .034)
            w.rect(d, BOOTH, w.L * .39, w.L * .61, 1.59, 1.63, .034)
    # the roof: a fascia, a soffit, four slopes to a short ridge
    for i in range(n):
        mesh.wall(TRIM, eave[i], eave[(i + 1) % n], 2.42, 2.54)
    mesh.flat(BOOTH, [eave], 2.42, False)
    c = (sum(p[0] for p in eave) / n, sum(p[1] for p in eave) / n)
    for i in range(n):
        p, q = eave[i], eave[(i + 1) % n]
        mesh.face(ROOF, [(p[0], 2.54, -p[1]), (q[0], 2.54, -q[1]), (c[0], 3.0, -c[1])])


def gate(mesh):
    """Two lift gates in the way in from the avenue. The arm of the way in stands up, the other is down and leaves a gap for people on foot."""
    eu = unit((817.75, 93.2), (822, 93.95))
    K.gate_arm(mesh, loc((817.75, 93.35)), eu, 0, 2.05, False, POST, ARM, STRIPE, effort=0)
    K.gate_arm(mesh, loc((822.0, 94.3)), (-eu[0], -eu[1]), 0, 2.05, True, POST, ARM, STRIPE, effort=0)
    for c, s, up in (((817.75, 93.35), 1, False), ((822.0, 94.3), -1, True)):
        w = K.at_point(loc(c), (eu[0] * s, eu[1] * s))
        for k in range(3):                          # the red bars on the arm
            t0, t1 = .35 + .62 * k, .65 + .62 * k
            p = lambda t: ((.119 * t, .88 + .993 * t) if up else (t, .88 + .02 * t))
            (x0, y0), (x1, y1) = p(t0), p(t1)
            K.tube(mesh.detail, w, [(x0, y0, .19), (x1, y1, .19)], K.flat_section(.044, .104), STRIPE, caps=False)
