"""Open parking levels under a building: painted walls, beams, pipes, lamps, stalls and what stands in them.

The levels themselves (deck floors, soffits, the closed core, the columns) are built by the building's own function in
the generator; this dresses them. What the lamps shine on has materials whose names begin with "deck_": src/building-surface.js
gives those a light of their own, day and night, for no daylight gets in there. The cars are cheap (about 50 triangles) and
the lower body of each is on the main mesh, so that it stops the player. Which stalls are taken is ours, not surveyed.
"""
from . import kit as K

G = None  # the generator's namespace, set by closeup.load()

PLAIN = {
    "deck_concrete": (172, 169, 160), "deck_band": (112, 138, 132), "deck_band_up": (188, 160, 112), "deck_line": (222, 220, 210),
    "deck_lamp": (255, 250, 232), "deck_pipe": (148, 74, 62), "deck_conduit": (150, 152, 152), "deck_yellow": (232, 184, 44), "deck_black": (40, 40, 42),
    "deck_door": (124, 72, 54), "deck_drain": (48, 48, 50), "deck_stop": (196, 192, 180), "deck_sign": (58, 92, 138),
    "deck_car_0": (182, 184, 186), "deck_car_1": (66, 70, 76), "deck_car_2": (52, 78, 118), "deck_car_3": (142, 42, 38),
    "deck_car_4": (226, 226, 220), "deck_car_5": (92, 108, 88), "deck_car_dark": (30, 32, 36), "deck_car_rim": (150, 152, 154), "deck_car_red": (196, 40, 34),
}
HOJO = "way/316156067"
BUILDINGS = {HOJO}
STALL = 2.6


def car(mesh, w, u, y, o0, long, mat, nose_in=True, low=True):
    """A parked car across the wall w, from o0 to o0 + long out of it. low: with its lower body; else what shows over a guard wall."""
    m, d, c = mesh, mesh.detail, mesh.close
    h, o1 = .86, o0 + long
    at = (lambda t: o0 + long * t) if nose_in else (lambda t: o1 - long * t)     # t: 0 the nose, 1 the tail
    a0, a1, r0, r1 = at(.27), at(.93), at(.45), at(.80)
    if a0 > a1:
        a0, a1, r0, r1 = a1, a0, r1, r0
    lo, hi, i = y + .80, y + 1.42, h - .17
    j = h - .04
    for q in ([(-j, lo, a1), (j, lo, a1), (i, hi, r1), (-i, hi, r1)], [(j, lo, a0), (-j, lo, a0), (-i, hi, r0), (i, hi, r0)],
              [(-j, lo, a0), (-j, lo, a1), (-i, hi, r1), (-i, hi, r0)], [(j, lo, a1), (j, lo, a0), (i, hi, r0), (i, hi, r1)]):
        w.face(d, "deck_car_dark", [(u + p[0], p[1], p[2]) for p in q])
    w.face(d, mat, [(u - i, hi, r1), (u + i, hi, r1), (u + i, hi, r0), (u - i, hi, r0)])
    if not low:
        return
    w.box(m, mat, u - h, u + h, y + .28, lo, o0, o1, "fklrt")
    w.box(c, "deck_car_dark", u - h + .08, u + h - .08, y, y + .28, o0 + .15, o1 - .15, "fklr")
    for t in (.19, .80):
        for s in (-1, 1):
            side = K.Wall(w.at(u + s * h, at(t) - .5 * s), w.at(u + s * h, at(t) + .5 * s))      # its normal looks away from the car
            K.disc(c, side, .5, y + .32, .012, .32, "deck_car_dark", 6)
            K.disc(c, side, .5, y + .32, .018, .17, "deck_car_rim", 5)
    tail, out = (o1 + .01, 1) if nose_in else (o0 - .01, -1)
    nose = o0 - .01 if nose_in else o1 + .01

    def plate(mat_, u0, u1, y0, y1, o, s):
        p = [(u0, y0, o), (u1, y0, o), (u1, y1, o), (u0, y1, o)]
        w.face(c, mat_, p if s > 0 else p[::-1])
    for s in (-1, 1):
        x = sorted((u + s * (h - .04), u + s * (h - .34)))
        plate("deck_car_red", x[0], x[1], y + .58, y + .72, tail, out)
        plate("deck_line", x[0], x[1], y + .54, y + .68, nose, -out)
    plate("deck_line", u - .16, u + .16, y + .42, y + .54, tail, out)
    for o, s in ((tail, out), (nose, -out)):
        plate("deck_car_dark", u - h + .06, u + h - .06, y + .29, y + .38, o, s)


def level(mesh, w, D, y, yc, columns, r, band, cars, up=False):
    """One side of one level. w: the core's wall; D: from it to the open edge; y, yc: floor and ceiling; columns: where those of
    the open edge stand along w; cars: share of the stalls taken; up: an upper level, of which the street sees the ceiling."""
    d, c, L = mesh.detail, mesh.close, w.L
    w.rect(d, band, 0, L, y, y + 1.0, .012)
    w.rect(d, "deck_line", 0, L, y + 1.0, y + 1.07, .014)
    n = max(1, round(L / G.HOJO_SPAN))
    for k in range(n + 1):
        u = min(max(L * k / n, .15), L - .15)
        w.box(d, "deck_concrete", u - .15, u + .15, yc - .22, yc, 0, D - .3, "blr")          # beams
        if 0 < k < n and not up:
            w.box(d, "deck_yellow", u - .265, u + .265, y, y + .95, 0, .515, "flr")            # the core's columns: guards, a black ring
            w.box(c, "deck_black", u - .27, u + .27, y + .42, y + .58, 0, .52, "flr")
    for o, r0, mat in ((1.35, .055, "deck_pipe"), (3.55, .035, "deck_conduit"), (3.7, .025, "deck_conduit")):
        w.box(d, mat, -G.HOJO_CORE + .6, L + G.HOJO_CORE - .6, yc - .24 - 2 * r0, yc - .24, o - r0, o + r0, "fkb")
    for k in range(n):
        for f in (.27, .73):
            u = L * (k + f) / n
            w.box(d, "deck_lamp", u - .62, u + .62, yc - .11, yc - .04, 2.35, 2.5, "fkblr")
        u = L * (k + .5) / n                                                                   # a sprinkler and its branch
        w.box(c, "deck_pipe", u - .02, u + .02, yc - .3, yc - .26, 1.4, 2.9, "blr")
        w.box(c, "deck_conduit", u - .03, u + .03, yc - .42, yc - .3, 2.84, 2.9, "fklrb")
    stalls = int(L / STALL)
    doors = {round(stalls * .3), round(stalls * .8)}
    for k in range(stalls):
        u, roll, tone, way = (k + .5) * STALL, r.random(), r.randrange(6), r.random()
        if k in doors:                                                                         # a way in instead of a stall: door, lamp, hatching
            w.box(d, "deck_line", u - .55, u + .55, y, y + 2.02, 0, .03, "flr")
            w.rect(d, "deck_door", u - .46, u + .46, y, y + 1.95, .035)
            w.box(c, "deck_conduit", u + .3, u + .36, y + .9, y + 1.06, .035, .09, "flrtb")
            w.box(d, "deck_sign", u + .75, u + 1.05, y + 1.25, y + 1.75, 0, .03, "flrtb")     # a plain blue plate
            if not up:
                for j in range(4):
                    a = .5 + 1.0 * j
                    w.face(c, "deck_line", [(u - 1.15, y + .014, a + .12), (u + 1.15, y + .014, a + 1.12), (u + 1.15, y + .014, a + 1.0), (u - 1.15, y + .014, a)])
            continue
        if not up:
            w.box(c, "deck_stop", u - .85, u + .85, y, y + .12, .3, .46, "flrt")
        if roll < cars:
            tight = any(abs(u - q) < 1.25 for q in columns)
            car(mesh, w, u + (way - .5) * .2, y, .42 if way < .7 else .55, 3.75 if tight else 4.25, f"deck_car_{tone}", nose_in=way < .7, low=not up)
    if not up:
        for u in columns:
            w.box(d, "deck_yellow", u - .31, u + .31, y, y + .95, D - .56, D + .06, "fklr")    # the columns at the open edge
            w.box(c, "deck_black", u - .315, u + .315, y + .42, y + .58, D - .565, D + .065, "fklr")
        for k in range(1, n, 2):
            u = L * (k + .5) / n
            w.face(c, "deck_drain", [(u - .2, y + .012, 4.75), (u + .2, y + .012, 4.75), (u + .2, y + .012, 4.35), (u - .2, y + .012, 4.35)])


def finish(mesh, b, ctx, vols, top):
    v = max(vols, key=lambda q: q.top)
    raw = G.oriented(v.rings[0], True)
    out = G.wall_out(v.top)
    ring = G.offset_ring(raw, out)
    centre, eu, ev, hu, hv = G.obb(raw)
    if hv <= G.HOJO_CORE + 1.0:
        return
    core = G.oriented([(centre[0] + eu[0] * su * (hu - G.HOJO_CORE) + ev[0] * sv * (hv - G.HOJO_CORE),
                        centre[1] + eu[1] * su * (hu - G.HOJO_CORE) + ev[1] * sv * (hv - G.HOJO_CORE)) for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))], True)
    for i in range(4):
        w = K.Wall(core[i], core[(i + 1) % 4])
        if w.L < 20.0:
            continue
        # the columns of the face before this wall, as the generator sets them
        columns, D = [], G.HOJO_CORE + out
        for a, q in zip(ring, ring[1:] + ring[:1]):
            face = K.Wall(a, q)
            if face.L > 20.0 and face.n[0] * w.n[0] + face.n[1] * w.n[1] > .9:
                n = max(1, round(face.L / G.HOJO_SPAN))
                D = (a[0] - w.a[0]) * w.n[0] + (a[1] - w.a[1]) * w.n[1]
                for k in range(n + 1):
                    p = face.at(min(max(face.L * k / n, .3), face.L - .3))
                    columns.append((p[0] - w.a[0]) * w.eu[0] + (p[1] - w.a[1]) * w.eu[1])
        if not columns:
            continue
        r = K.rng(b, f"deck{i}")
        level(mesh, w, D, .04, G.HOJO_DECK - .35, columns, r, "deck_band", .62)
        level(mesh, w, D, G.HOJO_DECK, 2 * G.HOJO_DECK - .4, columns, r, "deck_band_up", .5, up=True)
