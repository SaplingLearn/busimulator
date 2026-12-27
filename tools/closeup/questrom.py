"""The school of business at 595 Commonwealth Avenue (way/256604722, 1996): the whole building.

build() makes the masses (landmark "questrom" in the generator), finish() the big entrance and what stands on the walls.

Where the shapes come from: refs/survey/questrom-entrance.md. In short: the text of the survey (facades.json row 93, seen
from the avenue in 2026), the notes taken from published photographs by the first builder of this model, the map (two
footpaths end on the walls: the doors) and the city filing. Sizes are ESTIMATES in the wall's own bays. No name of the
school or of a donor anywhere: the plate by the door says what the house is in two plain words.

How the avenue's front is laid out, in metres `along` from the middle of the building's box, east positive. S3 and S4 are
the two long walls; two brick bays stand before them, as wide as two window bays each, so that no window is cut:

    S3  -24.9 ........ -7.2        brick bay over its two middle bays
    S4   -7.2 ........ 40.2        brick bay over bays 1 and 2, the ENTRANCE over bays 4 to 6 (its middle, 16.5, is where
                                   the footpath ends), the slim glass slot over bay 8
    S5   40.2 ........ 49.4        the garage's drive ends here; its foot is left to whoever draws the garage
"""
import math

from . import kit as K, fronts_kit as F, signs

G = None

REF = "way/256604722"
BUILDINGS = {REF}
STONE, FRAME, PALE = "stone_cream", "qw_frame", "qw_pale"
PLAIN = {
    FRAME: (58, 60, 62),            # window frames, survey #3A3C3E
    PALE: (226, 223, 214),          # the ribbed panels over the windows
    "qw_joint": (146, 139, 124),
    "qw_floor": (150, 146, 138),    # the porch's floor, granite slabs
    "qw_letter": (70, 66, 60),
}
OUT = .75                           # m: how far the brick bays and the entrance's frame stand before the wall
BASE_BAND, UPPER_BAND = .9, .7      # m: height of the stone bands over the base and under the first setback
PANELS, ROWS = ((8, 82), (90, 120)), (10, 25)      # the panels over the windows in the painted storey (paint of B_QUESTROM)
PORCH = 1.6                         # m: the doors' depth behind the wall
HEAD = 3.6                          # m: the clear height of the porch


def _box(raw, out):
    """The building's axes: its middle, east along the avenue, south out of the front."""
    c, eu, ev, _, _ = G.obb(G.offset_ring(raw, out))
    south = min((eu, ev, (-eu[0], -eu[1]), (-ev[0], -ev[1])), key=lambda d: d[1])
    return c, (-south[1], south[0]), south


def _south(ring, south):
    """The edges that look at the avenue, west to east: [(index, length)]."""
    n, out = len(ring), []
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        nrm = G.right_normal(a, b)
        if G.dist(a, b) > 1 and nrm[0] * south[0] + nrm[1] * south[1] > .97:
            out.append((i, G.dist(a, b)))
    return sorted(out, key=lambda e: -ring[e[0]][0] * south[1] + ring[e[0]][1] * south[0])


def _with_bays(raw, south):
    """The outline with the two brick bays in it: over the two middle bays of S3, over bays 1 and 2 of S4."""
    edges = _south(raw, south)
    long = max(range(len(edges)), key=lambda k: edges[k][1])
    put = {edges[long - 1][0]: (4, 1, 3), edges[long][0]: (11, 1, 3)}        # bays in the wall, from, to
    out = []
    for i, p in enumerate(raw):
        out.append(p)
        if i in put:
            n, k0, k1 = put[i]
            w = K.Wall(p, raw[(i + 1) % len(raw)])
            out += [w.at(w.L * k / n, o) for k, o in ((k0, 0), (k0, OUT), (k1, OUT), (k1, 0))]
    return out


def build(mesh, b, ctx, rng, vols):
    """The brick block in three steps back, its stone bands, penthouse and roof light."""
    v0 = vols[0]
    raw = v0.rings[0]
    c, east, south = _box(raw, .3)
    tiers = [(_with_bays(raw, south), 0.0, 26.0, 7)]
    for step, base, height, levels in ((-3.0, 26.0, 33.0, 2), (-6.0, 33.0, 36.5, 1)):
        ring = G.offset_ring(raw, step)
        if not G.inset_ok(raw, ring):
            break
        tiers.append((ring, base, height, levels))
    top, made = 0, []
    for k, (ring, base, height, levels) in enumerate(tiers):
        v = G.Volume(v0.key if k == 0 else f"{v0.key}#t{k}", [ring], base, height, levels, "brick")
        v.tags, v.bands, v.tint, v.use = v0.tags, (G.B_QUESTROM, G.B_QUESTROM_BASE, 4.2), "facade_0", "office"
        v.door = v.mech = v.party = False
        v.cornice, v.parapet = True, .9
        v.library_floors = (1, 2) if k == 0 else ()
        if k:
            v.ground = False
        top = max(top, G.build_volume(mesh, v, ctx, {b.ref}, rng))
        made.append(v)
    v0.questrom = made
    ring, ys = _ring(made[0])
    for y, h in ((ys[1], BASE_BAND), (ys[-2], UPPER_BAND)):
        K.sweep(mesh, ring, [(0, -h), (.25, -h), (.25, -.14), (.31, -.09), (.31, -.02), (0, .02)], STONE, y, closed=True, tops=True)
    return max(top, _roof(mesh, ctx, made, c, east, south))


def _ring(v):
    """The outer face of a volume's walls, and its storey lines."""
    y0 = v.base - .3 if v.base > .5 else -.2
    ring = [G.offset_ring_var(r, [-G.SHARED_INSET if f[2] else G.wall_out(v.top) for f in fl]) for r, fl in zip(v.rings, v.edges)][0]
    return ring, G.storey_lines(v, y0, v.top + G.roof_up(v.top))


def _roof(mesh, ctx, made, c, east, south):
    """A long ribbed metal penthouse with louvres, and the ridged roof light over the atrium at its east end."""
    y = made[-1].top + G.roof_up(made[-1].top)
    ring = _ring(made[0])[0]
    along = [(p[0] - c[0]) * east[0] + (p[1] - c[1]) * east[1] for p in ring]
    deep = [(p[0] - c[0]) * south[0] + (p[1] - c[1]) * south[1] for p in ring]
    hu, hv = (max(along) - min(along)) / 2, (max(deep) - min(deep)) / 2
    at = lambda u, o: (c[0] + east[0] * u + south[0] * o, c[1] + east[1] * u + south[1] * o)
    a, z, d = -.74 * hu, .50 * hu, .30 * hv
    sides = [K.Wall(at(a, d), at(z, d)), K.Wall(at(z, d), at(z, -d)), K.Wall(at(z, -d), at(a, -d)), K.Wall(at(a, -d), at(a, d))]
    mesh.prism("penthouse", [s.a for s in sides], y, y + 4.6, top_mat="roof_light")
    K.sweep(mesh, [s.a for s in sides], [(0, 0), (.14, 0), (.14, .3), (0, .3)], "trim_metal", y + 4.35, closed=True, tops=True)
    for s in sides:
        n = max(1, round(s.L / 4.8))
        for i in range(n):                                  # a field between ribs: a louvre high up in every second one
            u0, u1 = s.L * i / n, s.L * (i + 1) / n
            if i:
                s.box(mesh, "roof_metal", u0 - .08, u0 + .08, y, y + 4.35, 0, .16, "flr")
            if i % 2 == 0 and u1 - u0 > 3:
                s.rect(mesh.detail, "roof_metal", u0 + .5, u1 - .5, y + 1.7, y + 3.9, .03)
                for j in range(5):
                    s.rect(mesh.detail, "kit_soot", u0 + .6, u1 - .6, y + 1.85 + .4 * j, y + 1.98 + .4 * j, .045)
    # three glass ridges on a metal kerb
    sw, sd, rise, u = 7.0, 4.5, 2.4, .72 * hu
    mesh.prism("trim_metal", [at(u + p, q) for p, q in ((-sw, sd), (sw, sd), (sw, -sd), (-sw, -sd))], y, y + .8)
    y += .8
    P = lambda p, q, h: (at(u + p, q)[0], y + h, -at(u + p, q)[1])
    lit = ctx.lit.prim("lit_soft") if ctx.lit is not None else None
    for r in range(3):
        w0 = -sd + 2 * sd * r / 3
        w1, wm = w0 + 2 * sd / 3, w0 + sd / 3
        for wa, wb, ha, hb in ((w0, wm, 0, rise), (wm, w1, rise, 0)):
            q = [P(-sw, wa, ha), P(sw, wa, ha), P(sw, wb, hb), P(-sw, wb, hb)]
            mesh.face("glass_rail", q)
            mesh.face("glass_rail", q[::-1])
            if lit:
                n = lit.n
                for x, h, s in q:
                    lit.pos.extend((x, h - .05, s))
                    lit.nrm.extend((0.0, 1.0, 0.0))
                    lit.uv.extend((15.5, 23.5))
                lit.idx.extend(n + i for i in (0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2))
                lit.n += 4
        for e in (-1, 1):
            tri = [P(e * sw, w0, 0), P(e * sw, w1, 0), P(e * sw, wm, rise)]
            mesh.face("glass_rail", tri)
            mesh.face("glass_rail", tri[::-1])
    return max(y + rise, y + 3.8)


# ---- what stands on the walls ----------------------------------------------------------------------------

def finish(mesh, b, ctx, vols, top):
    made = vols[0].questrom
    c, east, south = _box(vols[0].rings[0], .3)
    faces = K.painted(mesh, ctx)                            # before anything is cut
    where = lambda w: ((w.at(w.L / 2)[0] - c[0]) * east[0] + (w.at(w.L / 2)[1] - c[1]) * east[1])
    looks = lambda w, d: w.n[0] * d[0] + w.n[1] * d[1] > .97
    front = max((f for f in faces if looks(f.w, south) and f.y0 < 1), key=lambda f: f.w.L).w        # S4 east of its brick bay
    bay = front.L / 8
    door = K.Rect(bay, 4 * bay, -.3, 99)                     # bays 4 to 6 of S4
    slim = K.Rect(5 * bay, 6 * bay, 4.7, 99)                 # bay 8
    west = max((f for f in faces if looks(f.w, (-east[0], -east[1])) and f.y0 < 1), key=lambda f: f.w.L)
    north = max((f for f in faces if looks(f.w, (-south[0], -south[1])) and f.y0 < 1), key=lambda f: f.w.L)
    side = min(west.storeys[0].windows, key=lambda r: abs(r.u - west.w.L / 2))
    plain = north.storeys[0].windows[5::11]                  # two bays of the alley with service doors: ESTIMATE
    ys = _ring(made[0])[1]
    head = ys[-2] + .06
    gone = lambda w, r: w is front and any(q.u0 - .1 < r.u < q.u1 + .1 and q.y0 < (r.y0 + r.y1) / 2 < head for q in (door, slim))
    for f in faces:
        if looks(f.w, east) and f.w.L > 3:
            f.ahead = 0                                      # the hotel stands against it: kept plain, nothing close up
        garage = looks(f.w, south) and where(f.w) > 40.3
        back = looks(f.w, (-south[0], -south[1]))
        for s in f.storeys:
            if s.band == G.B_QUESTROM_BASE:
                _base(mesh, ctx, f, s, door if f.w is front else None, side if f is west else None, plain if f is north else (), garage, back)
            elif s.band == G.B_QUESTROM and s.windows:
                _storey(mesh, f, s, lambda r: gone(f.w, r), back, s.y0 > 32)
        if f.y0 > 1 or not f.storeys[-1].windows or f.ahead < 1.5:
            continue
        n = max(1, round(f.w.L / 4.25))
        us = [f.w.L * i / n for i in range(2, n, 2) if not (f.w is front and (door.u0 - .1 < f.w.L * i / n < door.u1 + .1 or slim.u0 - .1 < f.w.L * i / n < slim.u1 + .1))]
        K.joints(mesh.close, f.w, us, y0=ys[1] + .03, y1=ys[-2] - UPPER_BAND, mat="qw_joint", width=.014)
    for v in made:                                           # the thin stone course under every row of windows
        ring, lines = _ring(v)
        for y0, y1 in list(zip(lines, lines[1:]))[1 if v.base < 1 else 0:]:
            y = y1 - (y1 - y0) * 54.5 / G.BAND_H
            K.sweep(mesh.detail, ring, [(0, 0), (.09, 0), (.09, .12), (0, .15)], "lmb_precast", y, closed=True)
    entrance(mesh, ctx, front, door, ys, head, made[0], south)
    slot(mesh, ctx, front, slim, ys[1], head, made[0], south)
    side_door(mesh, ctx, west.w, side)
    for r in plain:
        q = r.grow(.12, .1, .3)
        K.clear_lit(ctx, north.w, q)
        north.w.rect(mesh, STONE, q.u0, q.u1, -.2, q.y1, .03)
        F.bare_wall(mesh, ctx, north.w.out(.03), [("door", r.u, {"leaves": 2, "wide": .95}), ("louvre", r.u, {"y0": 2.95, "wide": 1.6, "high": .55})][:1])


def _storey(mesh, f, s, gone, back, crown):
    """One brick storey: the pale ribbed panel over every window, and dark frames near the ground. Seen: pale panels with
    level lines over the windows. The one printed description has "half-round lintels" in the pale trim: both are met by
    a panel of half-round ribs, shallow, or it looks like a grille. ESTIMATE. crown: the top storey, whose panels run together in one pale band (survey)."""
    w, h, (U0, U1, V0, V1) = s.w, s.y1 - s.y0, s.uv
    ya, yb = s.y1 - h * ROWS[1] / G.BAND_H, s.y1 - h * ROWS[0] / G.BAND_H
    if crown:
        w.box(mesh.detail, PALE, 0, w.L, ya, yb, 0, .2, "fbt")
        w.box(mesh.detail, PALE, 0, w.L, s.y0 + .1, s.y0 + .5, 0, .1, "ft")
        return
    near = s.k < 3 and s.y0 < 20 and f.ahead >= 1.5
    tile, d = w.L / s.nb, .2
    va, vb = (V0 + (V1 - V0) * (y - s.y0) / h for y in (ya, yb))
    for i in range(s.nb):
        for x0, x1 in PANELS:
            u0, u1 = tile * (i + x0 / G.TEX_W), tile * (i + x1 / G.TEX_W)
            if gone(K.Rect(u0, u1, ya, yb)):
                continue
            # from afar the front carries the ribs in paint
            mesh.detail.face(s.mat, [w.P(u0, ya, d), w.P(u1, ya, d), w.P(u1, yb, d), w.P(u0, yb, d)],
                             [(U0 + i + x0 / G.TEX_W, va), (U0 + i + x1 / G.TEX_W, va), (U0 + i + x1 / G.TEX_W, vb), (U0 + i + x0 / G.TEX_W, vb)])
            w.box(mesh.detail, PALE, u0, u1, ya, yb, 0, d, "blr" if near else "b")
            if near and not (back and s.k > 1):
                K.sweep(mesh.close, w.part(u0, u1), K.reeded_profile(yb - ya, .055, 4, 1), PALE, ya, out=d, ends=s.k == 1)
    if near:
        for r in s.windows:
            if not gone(r):
                K.fixed(mesh.close, w, r, FRAME, us=(.5,) if r.w > 1.2 else (), ys=(), proud=.09, effort=2 if s.k == 1 else 1)


def _base(mesh, ctx, f, s, door, side, plain, garage, back):
    """The stone base: square piers with plinth, joints and cap, tall dark-framed windows between them."""
    w, m = s.w, mesh.close
    y1 = s.y1 - BASE_BAND
    bar = s.y1 - (s.y1 - s.y0) * 27 / G.BAND_H              # the painted transom
    bays = [r for r in s.windows if not (door and door.u0 - .1 < r.u < door.u1 + .1)]
    skip = [(door.u0 + .01, door.u1 - .01)] if door else []
    fill = [(r.u0 - r.fx, r.u1 + r.fx) for r in bays]
    for u0, u1 in w.spans(fill + skip, least=.1):
        w.box(mesh.detail, STONE, u0, u1, s.y0, y1 + .02, 0, .26, "flr")
        if garage or f.ahead < 1.5:
            continue
        p = w.part(u0, u1)
        line = p.returns(0, p.L, .26)
        K.sweep(m, line, [(0, 0), (.04, 0), (.04, .3), (0, .36)], STONE, 0, ends=False, tops=True)
        if not back:
            K.sweep(m, line, [(0, 0), (.05, .05), (.05, .14), (0, .14)], STONE, y1 - .16, ends=False)
        q = p.out(.26)
        K.joints(m, q, ys=[.36 + .62 * i for i in range(1, 5)], mat="qw_joint")
    for r in bays:
        r = K.Rect(r.u0, r.u1, r.y0, y1)
        if any(abs(r.u - q.u) < .1 for q in plain):
            continue
        near = not garage and f.ahead >= 1.5
        w.box(mesh.detail, FRAME, r.u - .035, r.u + .035, 0, y1, 0, .11, "f" if near else "flr")
        w.box(mesh.detail, FRAME, r.u0, r.u1, bar - .04, bar + .04, 0, .1, "f" if near else "ft")
        if near and not (side and abs(r.u - side.u) < .1):
            K.storefront(m, w, K.Rect(r.u0, r.u1, 0, y1), FRAME, mullions=1, transom=bar, bulkhead=.3 if not back else 0, bar=.06, proud=.14, effort=1)
    if s.y1 < 6 and not garage and f.ahead >= 1.5 and w.L > 3:
        K.joints(m, w.out(.25), [w.L * i / round(w.L / 1.45) for i in range(1, round(w.L / 1.45)) if not (door and door.u0 - .1 < w.L * i / round(w.L / 1.45) < door.u1 + .1)], y0=y1, y1=s.y1 - .14, mat="qw_joint")


def _glass(mesh, ctx, v, w, u0, u1, y0, y1, o, south, nb):
    """A tall sheet of blue-green glass in storeys, lit at night floor by floor, with dark caps on its lines."""
    g = w.part(u0, u1).out(o)
    vb, vt = G.band_v(G.B_BLUEGLASS)
    n = max(1, round((y1 - y0) / 3.66))
    lines = [y0 + (y1 - y0) * k / n for k in range(n + 1)]
    for k in range(n):
        mesh.wall("glassfacade_0", g.a, g.b, lines[k], lines[k + 1], (0.0, float(nb), vb, vt))
        G.light_windows(ctx, v, G.B_BLUEGLASS, g.a, g.b, lines[k], lines[k + 1], nb, south, floor=k + 1)
    us = [g.L * i / nb / 2 for i in range(2 * nb + 1)]
    for u in us:
        a, z = max(0, u - .05), min(g.L, u + .05)
        g.box(mesh.detail, FRAME, a, z, y0, y1, 0, .12, "flr")
    h = (y1 - y0) / n
    for y in lines[:-1]:
        g.box(mesh.detail, FRAME, 0, g.L, y - .06, y + .06, 0, .1, "fbt")
        g.box(mesh.detail, "qw_spandrel", 0, g.L, y + .06, y + h * 8 / 64, 0, .03, "ft")
    g.box(mesh.detail, FRAME, 0, g.L, y1 - .14, y1, 0, .12, "fb")
    K.curtain_caps(mesh.close, g, [], [y + 1.15 for y in lines[:3]], y0, y1, FRAME, width=.05, proud=.07)


PLAIN["qw_spandrel"] = (92, 116, 124)


def entrance(mesh, ctx, w, r, ys, head, v, south):
    """THE BIG ENTRANCE: a frame of cast stone three window bays wide from the pavement to the first setback; in it a tall
    sheet of blue-green glass and under that a porch, open to the street, with the doors at its back."""
    jamb, top = 1.45, head - 1.55
    a, z = r.u0 + jamb, r.u1 - jamb
    lintel, sill = HEAD + 1.05, HEAD + 1.05
    K.clear_lit(ctx, w, K.Rect(r.u0, r.u1, -.3, head))
    K.cut(mesh, ctx, w, [K.Rect(a, z, -.25, HEAD)])
    up = K.Wall(w.a, w.b, tops=True)
    # the frame: two jambs, the head, the beam over the porch
    for u0, u1 in ((r.u0, a), (z, r.u1)):
        up.box(mesh, STONE, u0, u1, -.2, head, 0, OUT, "flr")
    up.box(mesh, STONE, a, z, top, head, 0, OUT, "fb")
    up.box(mesh, STONE, a, z, HEAD, sill, 0, OUT, "fb")
    up.face(mesh, STONE, [(a, sill, OUT), (z, sill, OUT), (z, sill + .12, .12), (a, sill + .12, .12)])
    line = w.returns(r.u0, r.u1, OUT)
    K.sweep(mesh, line, [(0, 0), (.06, .06), (.06, .2), (.16, .32), (.16, .5), (-OUT, .56)], STONE, head - .5, ends=False, tops=True)
    _glass(mesh, ctx, v, w, a, z, sill + .1, top, .12, south, 3)
    # an inner fillet round the glass, so that the frame steps in twice
    for u0, u1 in ((a, a + .28), (z - .28, z)):
        w.box(mesh.detail, STONE, u0, u1, sill, top, .12, .42, "flr")
    w.box(mesh.detail, STONE, a + .28, z - .28, top - .28, top, .12, .42, "fb")
    # joints, foot and cap of the jambs
    m = mesh.close
    for u0, u1 in ((r.u0, a), (z, r.u1)):
        K.ashlar(m, w.out(OUT), u0, u1, .42, top, course=.62, block=9, joint="qw_joint", width=.014, effort=1, returns=0)
        p = w.returns(u0, u1, OUT)
        K.sweep(m, p, [(0, 0), (.05, 0), (.05, .34), (0, .42)], STONE, 0, ends=False, tops=True)
        K.sweep(m, p, [(0, 0), (.05, .05), (.05, .15), (0, .15)], STONE, HEAD - .16, ends=False)
    K.joints(m, w.out(OUT), [a + (z - a) * i / 6 for i in range(1, 6)], y0=HEAD, y1=sill, mat="qw_joint", width=.014)
    K.joints(m, w.out(OUT), [a + (z - a) * i / 6 for i in range(1, 6)], y0=top, y1=head - .5, mat="qw_joint", width=.014)
    w.box(m, STONE, a, z, HEAD + .12, HEAD + .2, OUT, OUT + .05, "fbt")
    w.box(m, STONE, a, z, sill - .16, sill - .04, OUT, OUT + .06, "fbt")
    # the porch
    back, q = K.recess(mesh, w, K.Rect(a, z, 0, HEAD), PORCH, reveal=STONE, back=None, floor="qw_floor")
    up.box(mesh, "qw_floor", a, z, -.1, .012, 0, OUT, "ft")
    K.joints(m, K.Wall(w.at(a, -PORCH), w.at(a, 0)), [.55, 1.1], y0=.4, y1=HEAD, mat="qw_joint")
    K.joints(m, K.Wall(w.at(z, 0), w.at(z, -PORCH)), [.5, 1.05], y0=.4, y1=HEAD, mat="qw_joint")
    mid, wall = back.L / 2, back
    span = K.Rect(q.u0, q.u1, 0, HEAD)
    doors = F.entrance(mesh, ctx, wall, (q.u0 + q.u1) / 2, "s22s", "doors", 0, .95, 2.3, transom=.75, side=.7, mat=FRAME, lit="lit_soft", hours=(15.5, 24.6), mat_out=1.35)
    bar = doors.y1
    for u0, u1 in ((span.u0, doors.u0), (doors.u1, span.u1)):      # the lobby's glass beside the doors and over them
        wall.rect(mesh, "glass_dark", u0, u1, .15, HEAD, 0)
        wall.rect(mesh, "qw_floor", u0, u1, 0, .15, 0)
        K.glow(ctx, wall, K.Rect(u0 + .08, u1 - .08, .2, HEAD - .1), .02, "lit_soft", 15.5, 24.6)
    wall.rect(mesh, "glass_dark", doors.u0, doors.u1, bar, HEAD, 0)
    if HEAD - bar > .3:
        K.glow(ctx, wall, K.Rect(doors.u0 + .08, doors.u1 - .08, bar + .06, HEAD - .1), .02, "lit_soft", 15.5, 24.6)
    F.lobby_front(mesh, ctx, wall, [(span.u0, doors.u0, 2), (doors.u1, span.u1, 2)], .15, HEAD, bars=(2.36,), mat=FRAME)
    K.lamp_grid(m, w, a, z, -PORCH + .2, OUT - .1, HEAD - .004, 5, 2, ctx=ctx, r=.1)
    # the plate by the door: survey "a sign band beside the entrance, modest"
    p = w.part(z, r.u1).out(OUT)
    p.box(mesh.detail, "kit_bronze", .12, p.L - .12, 1.55, 2.3, 0, .035, "flrtb")
    for text, y in (("BUSINESS", 1.98), ("SCHOOL", 1.7)):
        signs.letters(m, p, p.L / 2, y, text, .17, "kit_plate", .036, deep=.012)
    K.intercom(m, w.part(r.u0, a).out(OUT), jamb - .3, 1.35)


def slot(mesh, ctx, w, r, y0, head, v, south):
    """The second, slim sheet of glass towards the east end, in a stone frame that begins over the base."""
    a, z, top, o = r.u0 + .5, r.u1 - .5, head - .9, .45
    y0 += .02
    K.clear_lit(ctx, w, K.Rect(r.u0, r.u1, y0, head))
    up = K.Wall(w.a, w.b, tops=True)
    for u0, u1 in ((r.u0, a), (z, r.u1)):
        up.box(mesh, STONE, u0, u1, y0, head, 0, o, "flrb")
    up.box(mesh, STONE, a, z, top, head, 0, o, "fb")
    up.box(mesh, STONE, a, z, y0, y0 + .3, 0, o, "fbt")
    K.sweep(mesh, w.returns(r.u0, r.u1, o), [(0, 0), (.1, .1), (.1, .28), (-o, .32)], STONE, head - .28, ends=False, tops=True)
    _glass(mesh, ctx, v, w, a, z, y0 + .3, top, .12, south, 1)
    for u0, u1 in ((r.u0, a), (z, r.u1)):
        K.joints(mesh.close, w.out(o), ys=[y0 + .9 * i for i in range(1, 20) if y0 + .9 * i < top], u0=u0, u1=u1, mat="qw_joint", width=.014)


def side_door(mesh, ctx, w, r):
    """The way in from Silber Way, where the map's second footpath ends: a pair of doors in the middle bay, a flat stone
    hood over it, a lamp on either pier. The look is an ESTIMATE, no source shows it."""
    y1 = 4.57 - BASE_BAND
    K.clear_lit(ctx, w, K.Rect(r.u0 - .1, r.u1 + .1, -.3, 2.95))
    side = (r.w - 2 * .95 - 4 * F.LEAF_JAMB) / 2
    q = F.entrance(mesh, ctx, w, r.u, "s2s", "doors", 0, .95, 2.25, transom=.5, side=side, mat=FRAME, hours=(15.5, 25.0))
    K.fixed(mesh.close, w, K.Rect(r.u0, r.u1, q.y1, y1), FRAME, us=(.5,), ys=(), proud=.12, effort=1)
    up = K.Wall(w.a, w.b, tops=True)
    up.box(mesh, STONE, r.u0 - .75, r.u1 + .75, 3.0, 3.28, 0, .8, "flrtb")
    K.lamp_grid(mesh.close, w, r.u0, r.u1, .3, .75, 3.0 - .004, 2, 1, ctx=ctx, r=.09)
    for s in (r.u0 - .45, r.u1 + .45):
        F._lamp(mesh, ctx, w.out(.26), s, 2.5)
