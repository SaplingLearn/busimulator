"""The limestone range on Commonwealth Avenue: the College of Arts and Sciences (705-725), the Charles
Hayden Memorial (685) and Stone Science (675). Notes: refs/survey/realism/cas_hayden.md.

What is surveyed: pointed arches at the ground only on CAS, with plain windows above; tall arched bays
with teal lattice spandrels on Hayden; metal casements throughout; where mapped footways end on the
walls. That a doorway stands at each of those ends is an ESTIMATE, and so are mouldings, glazing bars,
door designs, lamps, numbers' places and services: plain generic ones of the period, chamfers and
rolls, no carving and no lettering.

The generator (landmark_cas, landmark_hayden, landmark_named_stone) builds the massing and leaves its
wall records on ctx; this module cuts the arcade and the doorways into the walls and dresses them.
"""
import math

from . import kit as K

G = None

PLAIN = {
    "hayden_teal": (95, 140, 123),       # lattice spandrels #5F8C7B
    "hayden_teal_dk": (66, 104, 90),
}
CAS, HAYDEN, STONE = "way/1007090939", "way/1007090940", "way/1007090941"
BUILDINGS = {CAS, HAYDEN, STONE}

LIME, TRIM, METAL, STO = "cas_lime", "cas_trim", "cas_metal", "named_sto_casement"
FOOT = .35                                  # m: two risers up to every front door
LEAF = 2.13

# (r, o) profiles for trim(), from the opening's edge outward
ROLL = [(0, 0), (0, .035), (.02, .055), (.05, .055), (.065, .03), (.125, .03), (.155, -.004)]
ROLL_1 = [(0, 0), (0, .05), (.055, .05), (.055, .025), (.125, .025), (.155, -.004)]
SURROUND = [(-.014, .004), (0, .045), (.022, .07), (.1, .07), (.12, .05), (.12, 0)]
SURROUND_1 = [(-.01, .004), (.01, .065), (.12, .065), (.12, 0)]


def finish(mesh, b, ctx, vols, top):
    {CAS: _cas, HAYDEN: _hayden, STONE: _stone}[b.ref](mesh, b, ctx)


# ---- shared pieces ---------------------------------------------------------------------------

def _wall(e, tops=False):
    return K.Wall(e["a"], e["b"], tops=tops)


class _Without:
    """A mesh that leaves one material out: the glass of doors that stand before a pane of their own."""

    def __init__(self, m, mat):
        self.m, self.mat = m, mat

    def face(self, mat, *a, **k):
        if mat != self.mat:
            self.m.face(mat, *a, **k)


def _pane(mesh, w, pts, band, px, rows, turn=0, o=0.0):
    """A convex sheet of glass on the wall, cut out of a clear sheet of the atlas band `band` (its columns
    px, its rows from the top `rows`), so that the game shows a room behind it by day and lights that room at
    night; bare glass only mirrors. turn: whole bays, for a room of its own."""
    us, ys = [u for u, _ in pts], [y for _, y in pts]
    ku, ky = (px[1] - px[0]) / (max(us) - min(us)), (rows[1] - rows[0]) / (max(ys) - min(ys))
    mesh.face("facade_0", [w.P(u, y, o) for u, y in pts],
              [(turn + (px[0] + (u - min(us)) * ku) / G.TEX_W, (band * G.BAND_H + rows[1] - (y - min(ys)) * ky) / (G.BAND_H * G.NBANDS)) for u, y in pts])


def _runs(walls, gaps):
    """The stretches of a base course along walls that follow each other, as plan lines that turn the
    corners with them. gaps: {number of the wall: [(from, to) left out]}."""
    out, going = [], False
    for k, w in enumerate(walls):
        spans = w.spans(gaps.get(k, ()), least=.02)
        for u0, u1 in spans:
            if u0 > 1e-6 or not going:
                out.append([w.at(u0)])
            out[-1].append(w.at(u1))
        going = bool(spans) and spans[-1][1] > w.L - 1e-6
    return out


def _base(mesh, m, runs, h=.9, d=.14):
    """The base course along plan lines (_runs), its top edge moulded on the close tier m."""
    for line in runs:
        K.sweep(mesh, line, [(d, -.2), (d, h), (0, h)], TRIM, tops=True)
        if m:
            K.sweep(m, line, [(d, h - .1), (d + .025, h - .08), (d + .025, h - .045), (d - .03, h + .012), (0, h + .03)], TRIM)


def _pointed(c, half, y0, spr, rise, n):
    """The outline of a pointed opening, counter-clockwise from its left foot."""
    return [(c - half, y0), (c + half, y0)] + K.arch_points("pointed", c - half, c + half, spr, rise, n)


def _under(arch, u):
    """Height of an arch, given as points from right to left, at u."""
    for (u1, y1), (u0, y0) in zip(arch, arch[1:]):
        if u0 <= u <= u1 and u1 > u0:
            return y0 + (y1 - y0) * (u - u0) / (u1 - u0)
    return arch[0][1]


def _bar(m, w, mat, u0, u1, y0, y1, o, e):
    w.box(m, mat, u0, u1, y0, y1, 0, o, None if e == 2 else "f")


def _glazing(m, w, c, half, y0, spr, rise, mat, rows, e, n, y_tracery=True, lower=True, o=.055):
    """Metal glazing on the pane of a pointed opening: a frame that follows the arch, a mullion that
    forks into a Y in the head, transoms at the heights `rows` and at the springing, a leaf's handle."""
    arch = K.arch_points("pointed", c - half, c + half, spr, rise, n)
    path = [(c - half, y0), (c + half, y0)] + arch
    if lower:
        K.trim(m, w, path, [(-.055, .006), (-.055, o), (.004, o)] if e else [(-.055, o), (.004, o)], mat, closed=True)
        _bar(m, w, mat, c - .025, c + .025, y0, spr, o, e)
        for y in rows:
            _bar(m, w, mat, c - half, c + half, y - .022, y + .022, o - .008, e)
    else:
        K.trim(m, w, arch, [(-.055, .006), (-.055, o), (.004, o)], mat, ends=False)
    _bar(m, w, mat, c - half, c + half, spr - .03, spr + .03, o, e)
    if y_tracery:
        prof = [(-.02, .006), (-.02, o - .006), (.02, o - .006), (.02, .006)] if e == 2 else [(-.02, o - .006), (.02, o - .006)]
        _fork(m, w, c, half, spr, rise, mat, prof, 10 if e == 2 else 6)
    if e == 2 and lower:
        y = y0 + (rows[0] - y0) * .62 if rows else (y0 + spr) / 2
        for sg in (-1, 1):
            w.box(m, mat, c + sg * .05 - .012, c + sg * .05 + .012, y, y + .13, o - .01, o + .025)


def _fork(m, w, c, half, spr, rise, mat, prof, k):
    """The Y in a pointed head: each fork is the opposite side of the arch, moved in by half the opening."""
    R = (half * half + rise * rise) / (2 * half)
    fork = [(-half / 2 * i / k, spr + math.sqrt(max(0.0, R * R - (R - half / 2 * i / k) ** 2))) for i in range(k + 1)]
    K.trim(m, w, [(c + du, y) for du, y in fork], prof, mat, ends=False)
    K.trim(m, w, [(c - du, y) for du, y in reversed(fork)], prof, mat, ends=False)


def _hood(m, w, c, half, spr, rise, e, far=None):
    """The label over a pointed opening, on plain block stops."""
    a = half + .15
    K.mould(m, w, c - a, c + a, spr, "pointed", mat=LIME, rise=rise + .17, legs=.04, stops="block", effort=e)
    if far:
        K.trim(far, w, K.arch_points("pointed", c - a, c + a, spr, rise + .17, 6), [(.004, .065), (.09, .02)], LIME, ends=False)


def _plinth(mesh, m, w, spans, d=.14):
    _base(mesh, m, [[w.at(a), w.at(b)] for a, b in spans], d=d)


def _landing(mesh, w, u0, u1, rails, depth=1.3):
    """Two granite risers to a landing at FOOT, with a square rail down each side: rails, their u."""
    K.steps(mesh, w, u0, u1, FOOT, 2, tread=.32, landing=depth, effort=2)
    for u in rails:
        K.pipe_rail(mesh, w, [(u, FOOT, .02), (u, FOOT, depth - .05), (u, FOOT / 2, depth + .27)], h=.9, rails=2, mat="kit_iron", r=.02, every=1.2,
                    square=True, effort=1)
        for y in (.9, .45):                                     # its flanges on the wall, its foot plates
            w.box(mesh.close, "kit_iron", u - .045, u + .045, FOOT + y - .045, FOOT + y + .045, 0, .012, "flrt")
        for o, y in ((depth - .05, FOOT), (depth + .27, FOOT / 2)):
            w.box(mesh.close, "kit_iron", u - .05, u + .05, y, y + .012, o - .05, o + .05, "flrt")


def _hall(mesh, ctx, back, c, half, spr, rise, n):
    """What closes a doorway behind its leaves and its head: one sheet of glass with an entrance hall
    behind it, and the light of that hall. The light is a little wider than the opening, behind the
    stone: the game keeps panes of 2.2 m and more at a building's foot lit all evening."""
    _pane(mesh, back, _pointed(c, half, FOOT, spr, rise, n), G.B_CONCRETE_GROUND, (61, 108), (14, 63.4))
    K.glow(ctx, back, K.Rect(c - 1.15, c + 1.15, FOOT + .02, spr + rise), o=.006, mat="lit_soft", on=15.5, off=29.0)


def _doorway(mesh, ctx, w, c, half, rise, depth, plan="2", leaf=.91, side=.15, n=10, base=.93):
    """A pointed doorway through the flat stone face at w: the hole and its reveal on the main mesh,
    a glazed metal pair with its hardware at the back, a glazed head with a Y, moulded jambs that stand on
    the base course (its top: base), a hood. Foot at FOOT, springing over the door's head."""
    m = mesh.close
    spr = FOOT + LEAF + .075
    r = K.Rect(c - half, c + half, FOOT, spr)
    K.cut(mesh, ctx, w, [_pointed(c, half, FOOT, spr, rise, n)])
    back, _ = K.recess(mesh, w, r, depth, LIME, None, "pointed", rise, floor="blk_granite", n=n)
    _hall(mesh, ctx, back, c, half, spr, rise, n)
    K.door_bank(_Without(m, "glass_dark"), back, c, plan, FOOT, leaf, LEAF, side=side, transom=0, style="entrance", mat=METAL, metal="kit_steel", handle="pull",
                effort=2)
    for x in (-half, 0):                                       # what is seen of it from across the street
        back.rect(mesh.detail, METAL, c + x + (0 if x else -.05), c + x + (.1 if x else .05), FOOT, spr, .05)
    back.rect(mesh.detail, METAL, c + half - .1, c + half, FOOT, spr, .05)
    back.rect(mesh.detail, METAL, c - half, c + half, FOOT, FOOT + .28, .046)
    back.rect(mesh.detail, METAL, c - half, c + half, spr - .1, spr + .03, .052)
    _glazing(m, back, c, half, FOOT, spr, rise, METAL, [], 2, n, lower=False)
    K.mould(m, w, c - half, c + half, spr, "pointed", ROLL, LIME, rise=rise, legs=spr - base, n=n)
    _hood(m, w, c, half, spr, rise, 2, far=mesh.detail)
    return spr


def _lamp(m, ctx, w, u, y=2.55):
    """A square wall lantern, lit on the three sides a walker sees."""
    K.lantern(m, w, u, y, o=.18, square=True)
    a, y0, y1 = .076, y - .105, y + .105                        # half the glass, its height
    K.glow(ctx, w, K.Rect(u - .058, u + .058, y0, y1), o=.18 + a)
    for sg in (-1, 1):
        p, q = w.at(u + sg * a, .122), w.at(u + sg * a, .238)
        K.glow(ctx, K.Wall(*((q, p) if sg > 0 else (p, q))), K.Rect(0, .116, y0, y1), o=.0)


def _casement(mesh, m, w, r, mat, e, transom, sill=LIME, bars=(1, 2), surround=True):
    """A metal casement round a painted (or plain) pane: flat stone surround, sill, metal frame.
    e: None = only what the detail tier needs."""
    op = r.opening
    far = mesh.detail
    if surround:
        K.trim(far, w, K.around(op), [(0, .045), (.115, .045), (.115, 0)], LIME, ends=False)
    K.sill(m if e is not None else G.Mesh(detail=False), w, r, sill, h=.1, d=.1, ears=.13, effort=e or 0, far=far)
    if e is None:
        return
    if r.storey:                                # the weather stain painted on under the old sill
        r.storey.masonry(m, op.u0 - .13, op.u1 + .13, r.storey.y0 + .02, op.y0 - .09, .005)
    if surround:
        K.trim(m, w, K.around(op), SURROUND if e == 2 else SURROUND_1, LIME, ends=False)
    K.metal_casement(m, w, r, mat, leaves=2, transom=transom, bars=bars, effort=e)


def _small(mesh, m, ctx, v, e, near):
    """Hayden's small windows: plain panes on the stone (e["small"]: u, half width, y0, y1)."""
    w = _wall(e).out(.02)
    for u, hw, y0, y1 in e.get("small", ()):
        r = K.opening(u - hw, u + hw, y0, y1, frame=.05)
        plan = G._floor_plan(ctx, v, int(y0 // 4))
        if plan and plan[0]:
            K.glow(ctx, w, r, o=.006, mat="lit_neutral", on=plan[1], off=plan[2])
        _casement(mesh, m, w, r, METAL, (2 if y0 < 3 else 1 if y0 < 12 else 0) if near else None, None, bars=(1, 2))


# ---- College of Arts and Sciences --------------------------------------------------------------

# Doorways by wall (edge of the outline) and bay, counted from the wall's west end. On wall 4 a mapped
# footway ends on the pier between bays 9 and 10: both are doorways, on one landing.
CAS_DOORS = {4: (1, 9, 10), 6: (0,)}
CAS_STREET, CAS_PLAZA = (4, 6), (20, 1, 2, 3)
ARC_SPRING, ARC_RISE, ARC_DEPTH = 2.5, 2.15, .45


def _cas(mesh, b, ctx):
    m = mesh.close
    d = ctx.cas_walls
    v, edges, bays = d["v"], d["edges"], d["bays"]
    faces = K.painted(mesh, ctx)
    # every wall that is not against Hayden, in the order they follow each other round the building
    at = next(k for k, e in enumerate(edges) if e["party"] or e["shared"])
    chain = edges[at + 1:] + edges[:at]
    lit, gaps = G._floor_plan(ctx, v, 1), {}
    for k, e in enumerate(chain):
        i, nb, w = e["i"], bays.get(id(e), 0), _wall(e)
        f = next((f for f in faces if math.dist(f.w.a, w.a) < .02 and math.dist(f.w.b, w.b) < .02), None)
        if not nb or f is None:
            continue
        close = i in CAS_STREET + CAS_PLAZA
        if e.get("recessed"):
            gaps[k] = _arcade(mesh, b, ctx, e, nb, CAS_DOORS.get(i, ()), close, lit)
        for s in f.storeys:
            if s.band != G.B_CAS_1:
                continue
            row = s.y1 - (s.y1 - s.y0) * 31 / 64
            for r in s.windows:
                _casement(mesh, m, f.w, r, METAL, (2 if s.y0 < 6 else 1 if s.y0 < 12 else 0) if close else 1 if s.y0 < 6 else 0, (row - r.y0) / r.h)
        if close and nb > 1:                        # the strips between the windows: chamfered face, sloped foot
            w = f.w
            y0, y1 = d["y_arc"] + .32, d["y_fr"]
            for k in range(1, nb):
                u = w.L * k / nb
                w.plan(m, LIME, [(u - .17, .16), (u - .13, .195), (u + .13, .195), (u + .17, .16)], y0 + .12, y1)
                w.bracket(m, TRIM, [(.0, y0 - .06), (.24, y0 - .06), (.24, y0), (.16, y0 + .16)], u - .24, u + .24)
    # what runs round the corners: the base course, two string courses and their mouldings, the coping's
    walls = [_wall(e) for e in chain]
    _base(mesh, m, _runs(walls, gaps))
    y = d["y_arc"] - .05
    K.sweep(mesh, walls, [(0, y), (.14, y), (.14, y + .3), (0, y + .3)], TRIM, tops=True)
    K.sweep(m, walls, [(0, y - .16), (.03, y - .16), (.03, y - .12), (.06, y - .07), (.12, y - .03), (.12, y)], LIME, ends=False)
    K.sweep(m, walls, [(.14, y + .3), (.1, y + .33), (.03, y + .4), (0, y + .4)], TRIM, ends=False)
    y = d["y_fr"]
    K.sweep(mesh, walls, [(0, y), (.12, y), (.12, y + .22), (0, y + .22)], TRIM, tops=True)
    K.sweep(m, walls, [(0, y - .12), (.03, y - .12), (.09, y - .03), (.1, y)], LIME, ends=False)
    y = d["y_top"] - .3
    K.sweep(m, walls, [(0, y - .2), (.03, y - .2), (.03, y - .15), (.07, y - .08), (.13, y - .03), (.13, y)], LIME, ends=False)
    _belfry(m, ctx.cas_tower)
    _cas_services(m, edges, bays)


def _arcade(mesh, b, ctx, e, nb, doors, close, lit):
    """The ground arcade of one wall, cut into it and glazed; doorways in the bays `doors`. Returns the
    gaps they leave in the base course."""
    m, far, w, i = mesh.close, mesh.detail, _wall(e), e["i"]
    bw = w.L / nb
    half, n = .245 * bw, 10 if close else 8
    at = lambda k: (k + .5) * bw
    K.cut(mesh, ctx, w, [_pointed(at(k), half, FOOT, ARC_SPRING, ARC_RISE, n) for k in range(nb) if k not in doors])
    rng = K.rng(b, f"arcade{i}")
    gaps = []
    for k in range(nb):
        c = at(k)
        if k in doors:
            gaps.append((c - 1, c + 1))
            continue
        gaps.append((c - half, c + half))
        r = K.Rect(c - half, c + half, FOOT, ARC_SPRING)
        back, _ = K.recess(mesh, w, r, ARC_DEPTH, LIME, None, "pointed", ARC_RISE, floor=TRIM, n=n)
        _pane(mesh, back, _pointed(c, half, FOOT, ARC_SPRING, ARC_RISE, n), G.B_CAS_2, (42.4, 85.6), (20.5, 57.8), k)
        rows = [FOOT + (ARC_SPRING - FOOT) * t for t in (.34, .68)]
        w.box(mesh, TRIM, c - half - .01, c + half + .01, -.2, FOOT, 0, .1, "ft")
        # from across the street: the mullion and one transom, and the label over the arch
        back.rect(far, METAL, c - .025, c + .025, FOOT, ARC_SPRING, .04)
        if close:
            _fork(far, back, c, half, ARC_SPRING, ARC_RISE, METAL, [(-.018, .04), (.018, .04)], 3)
        back.rect(far, METAL, c - half, c + half, ARC_SPRING - .03, ARC_SPRING + .03, .042)
        if close:
            _glazing(m, back, c, half, FOOT, ARC_SPRING, ARC_RISE, METAL, rows, 2, n)
            back.bracket(m, LIME, [(ARC_DEPTH + .14, FOOT - .05), (ARC_DEPTH + .14, FOOT + .015), (.05, FOOT + .09), (.0, FOOT + .09)], r.u0, r.u1, caps=False)
        else:
            _glazing(m, back, c, half, FOOT, ARC_SPRING, ARC_RISE, METAL, rows[1:], 1, n)
        K.mould(m, w, r.u0, r.u1, ARC_SPRING, "pointed", ROLL if close else ROLL_1, LIME, rise=ARC_RISE, legs=ARC_SPRING - .93, n=n)
        _hood(m, w, c, half, ARC_SPRING, ARC_RISE, 2 if close else 0, far if close else None)
        if lit and lit[0] and rng.random() > .12:           # one light an arch: the stone hides its corners
            K.glow(ctx, back, K.Rect(r.u0, r.u1, FOOT + .02, ARC_SPRING + ARC_RISE), o=.006, mat="lit_neutral", on=lit[1] + rng.random() * .3, off=lit[2] + rng.random() * .3)
    for k in doors:
        _doorway(mesh, ctx, w, at(k), 1.0, 2.05, ARC_DEPTH)
    if i == 4:
        _landing(mesh, w, at(9) - 1.35, at(10) + 1.35, (at(9) - 1.25, at(10) + 1.25))
        _landing(mesh, w, at(1) - 2.2, at(1) + 1.2, (at(1) - 2.1, at(1) + 1.1))
        for u in (at(9) - 1.5, at(9) + bw / 2, at(10) + 1.5, at(1) - 1.5, at(1) + 1.5):
            _lamp(m, ctx, w, u)
        K.numerals(m, w, at(9) + bw / 2, 1.95, "725", h=.18, mat="kit_bronze", o=.012, effort=2)
        K.intercom(m, w, at(10) + 1.5, 1.45)
        K.bell_push(m, w, at(1) + 1.5, 1.2, "kit_black", "reader")
    elif doors:
        _landing(mesh, w, .12, at(0) + 1.2, (.2, at(0) + 1.1))
        _lamp(m, ctx, w, at(0) + 1.5)
        _lamp(m, ctx, w, at(0) - 1.36)
        K.numerals(m, w, at(0) + 1.5, 1.95, "705", h=.18, mat="kit_bronze", o=.012, effort=2)
        K.bell_push(m, w, at(0) + 1.5, 1.2, "kit_black", "reader")
    return gaps


def _belfry(m, t):
    """The square tower's belfry: sloping louvre blades, a moulded opening, moulded courses."""
    shaft = t["shaft"]
    for k in range(4):
        w = K.Wall(shaft[k], shaft[(k + 1) % 4])
        c = w.L / 2
        half, bot, spr, apex = t["opening"]
        arch = [(c + s, y) for s, y in G.cas_arch_pts(half, bot, spr, apex)[1:]] + [(c - half, bot)]
        K.trim(m, w, arch, [(-.03, .06), (-.03, .13), (.03, .17), (.1, .17), (.2, .08), (.25, .02)], LIME, ends=False)
        y = bot + .12
        while y + .2 < spr + .35:
            for u0, u1 in ((c - half + .06, c - .11), (c + .11, c + half - .06)):
                w.face(m, "cas_louvre", [(u0, y, .16), (u1, y, .16), (u1, y + .17, .05), (u0, y + .17, .05)])
                w.rect(m, "cas_void", u0, u1, y + .17, y + .32, .095)
                w.rect(m, "cas_louvre", u0, u1, y - .025, y, .16)
            y += .32
        w.box(m, LIME, c - .13, c + .13, bot, spr + .3, .1, .2, "flr")
    ring = list(shaft)
    for y, o in ((t["y_s1"] + .4, .3), (t["y_s0"], .2)):
        K.sweep(m, ring, [(o, y - .02), (o + .03, y), (o - .02, y + .05), (0, y + .16)], TRIM, closed=True, tops=True)
    y = t["y_b1"]
    K.sweep(m, ring, [(0, y - .22), (.05, y - .22), (.05, y - .16), (.14, y - .08), (.24, y - .03), (.24, y)], LIME, closed=True)


def _cas_services(m, edges, bays):
    for e in edges:
        i, nb = e["i"], bays.get(id(e), 0)
        if e["party"] or e["shared"] or not e.get("recessed"):
            continue
        w, bw = _wall(e), e["L"] / nb
        doors = CAS_DOORS.get(i, ())
        p = w.out(.14)
        busy = {k + t for k in doors for t in (0, 1)}
        if i in CAS_STREET:
            for k in range(3, nb, 4):               # basement air: small grilles in the base course
                if k not in busy:
                    K.louvre(m, p, K.Rect(k * bw - .3, k * bw + .3, .28, .6), mat=METAL, pitch=.05, depth=.02)
        if i == 4:
            K.sprinkler_connection(m, p, 12 * bw, .62)
            K.hose_bib(m, p, 14 * bw, .6)
        if i == 13:                                 # the rear has the rain pipes
            for k in (3, 8, 13):                   # beside the strips between the windows
                K.downspout(m, w, k * bw + .33, 20.9, foot=.9, mat="kit_lead", hopper=True, over=[(5.0, 5.5, .15), (19.3, 19.7, .13)], effort=1)
            K.hose_bib(m, p, 6 * bw, .6)
            K.electric_meter(m, w, 10 * bw, 1.6)
        if i == 9:
            K.louvre(m, w, K.Rect(bw - .35, bw + .35, 1.5, 2.3), mat="kit_steel")


# ---- Charles Hayden Memorial ---------------------------------------------------------------------

HAYDEN_SILL = 1.12


def _hayden(mesh, b, ctx):
    m = mesh.close
    d = ctx.hayden_walls
    edges, bays, west, wing, (pw, pd) = d["edges"], d["bays"], d["west"], d["wing"], d["pier"]
    K.painted(mesh, ctx)
    plain = next(e for e in edges if e["i"] == west["i"] + 1)
    rear = max((e for e in edges if bays.get(id(e)) and e["n"][1] > .8 and e["a"][0] < wing["a"][0]), key=lambda e: e["L"])
    recess = next(e for e in edges if e["front"] and not bays.get(id(e)))
    for e in edges:
        nb = bays.get(id(e), 0)
        if e["party"] or e["shared"] or e["L"] < 2:
            continue
        front = e is west or e is wing
        for k in range(nb):
            _hayden_bay(mesh, ctx, d, e, nb, k, front, e is rear, skip=(e is west and k == nb - 1) or (e is wing and k == nb - 1) or (e is rear and k == 0))
        _small(mesh, m, ctx, d["v"], e, front or e is recess)
        if front:
            w = _wall(e)
            for k in range(nb + 1):                                     # splayed feet of the piers
                u0, u1 = max(0, w.L * k / nb - pw / 2), min(w.L, w.L * k / nb + pw / 2)
                if e.get("pier_from", {}).get(k):
                    continue
                K.sweep(m, w.returns(u0, u1, pd), [(.09, -.1), (.09, .5), (.05, .56), (.05, .62), (0, .74)], TRIM, ends=False)
            y = d["y_arch"] + .1
            K.sweep(m, w.out(pd), [(0, y - .16), (.03, y - .16), (.03, y - .11), (.09, y - .03), (.09, y + .02), (0, y + .06)], LIME)
            for k in range(nb):                                         # blank panels in the frieze
                K.frame(m, w, LIME, K.Rect(w.L * k / nb + .7, w.L * (k + 1) / nb - .7, 19.02, 19.82), K.Rect(w.L * k / nb + .78, w.L * (k + 1) / nb - .78, 19.1, 19.74), .035, returns="io")
    for w in [_wall(west), _wall(wing), _wall(recess)]:
        y = d["y_frieze"]
        K.sweep(m, w, [(0, y - .14), (.03, y - .14), (.03, y - .1), (.12, y - .02), (.14, y)], LIME)
        y = d["y_top"] - .3
        K.sweep(m, w, [(0, y - .2), (.03, y - .2), (.03, y - .15), (.07, y - .08), (.13, y - .03), (.13, y)], LIME)
    _hayden_doors(mesh, b, ctx, d, west, plain, wing, rear, recess)


def _hayden_bay(mesh, ctx, d, e, nb, k, front, rear, skip):
    """One tall arched bay: moulded jambs up into the arch, the steel of its lights, spandrel frames
    with a real lattice in the lowest, a sloped stone sill. skip: a doorway fills its foot."""
    m, w = mesh.close, _wall(e)
    pw, pd = d["pier"]
    bw = w.L / nb
    x = lambda px: (k + px / 128) * bw
    c, s0, s1 = (k + .5) * bw, k * bw + pw / 2, (k + 1) * bw - pw / 2
    foot = G.HAYDEN_SCREEN_TOP + .25 if skip else HAYDEN_SILL
    if not skip:
        K.Wall(w.a, w.b, tops=True).bracket(mesh, TRIM, [(0, .8), (.24, .8), (.24, .96), (0, HAYDEN_SILL)], s0, s1, caps=False)
    if not (front or rear):
        return
    y_arch = d["y_arch"]
    ya, yb = next((y0, y1) for y0, y1, band in d["rows"] if band == G.B_CAS_4)
    spr = yb - (yb - ya) * 36 / 64
    hw = G.lma_pointed(y_arch, spr, spr, (s1 - s0) / 2)
    lv = G.lma_arch_levels(y_arch, spr, 6)
    arch = [(c + hw(y), y) for y in lv] + [(c - hw(y), y) for y in reversed(lv[:-1])]
    path = [(s1, foot)] + arch + [(s0, foot)]
    if rear:                                                            # the ground storey only
        for a, z, sg in ((s0, s0 + .3, 1), (s1 - .3, s1, -1)):
            w.box(m, LIME, a, z, foot, 4.6, 0, .11, "flr")
    else:
        K.trim(m, w.out(pd), path, [(0, 0), (0, .03), (.022, .05), (.05, .05), (.07, .025), (.13, .025), (.145, 0)], LIME, ends=False)
        K.trim(m, w, path, [(-.4, .0), (-.4, .06), (-.31, .13), (-.15, .13), (-.06, .23), (0, .23)], LIME, ends=False)
    glass = G.lma_pointed(yb - (yb - ya) * 6 / 64, yb - (yb - ya) * 38 / 64, ya, 44 / 128 * bw)
    for y0, y1, band in d["rows"]:
        if band not in (G.B_CAS_3, G.B_CAS_4) or (rear and y0 > 4) or y1 <= foot:
            continue
        h = lambda r: y1 - (y1 - y0) * r / 64
        lo = max(y0, foot)
        ef = 2 if y0 < 4.7 else 1
        o = .115
        if lo == foot:
            K.Wall(w.a, w.b, tops=True).box(m, METAL, x(18.5) - .05, x(109.5) + .05, foot - .09, foot + .06, 0, o + .012, "ft")
        if band == G.B_CAS_3:
            for px in (42, 64, 86):
                w.box(m, METAL, x(px) - .043, x(px) + .043, lo, y1, 0, o, "flr")
            for px in (18.5, 109.5):
                w.box(m, METAL, x(px) - .05, x(px) + .05, lo, y1, 0, o - .02, "flr")
            for r in (22.5, 46):
                w.box(m, METAL, x(18.5), x(109.5), h(r) - .043, h(r) + .043, 0, o - .006, "ftb")
            for a, z in ((20, 42), (42, 64), (64, 86), (86, 108)):
                for r0, r1 in ((0, 22.5), (22.5, 46)):
                    q = K.Rect(x(a) + .043, x(z) - .043, max(h(r1) + .043, foot), h(r0) - (.0 if r0 == 0 else .043))
                    if q.h > .3:
                        K.trim(m, w, K.around(q, "ring"), [(-.035, .008), (-.035, .05), (0, .05)] if ef == 2 else [(-.035, .05), (0, .05)], METAL, closed=True)
                        if ef == 2 and r0 and a in (42, 86):            # the leaf that opens
                            u = q.u0 + .03
                            w.box(m, "kit_steel", u - .01, u + .012, q.y0 + q.h * .4, q.y0 + q.h * .4 + .14, .05, .085)
                q = K.Rect(x(a) + .043, x(z) - .043, h(63.4), h(47.2))
                if q.y0 > foot - .02:
                    if front and y0 < 5:
                        K.lattice_panel(m, w, q, pitch=.24, bar=.03, kind="diamond", mat="hayden_teal", dark="hayden_teal_dk", border=.05, d=.03, effort=1)
                    else:
                        K.frame(m, w, "hayden_teal", q, q.grow(-.06), .035, returns="i")
            continue
        for px in (42, 64, 86):
            off = abs(px - 64) / 128 * bw
            yt = h(6)
            while yt > y0 and glass(yt) < off + .05:
                yt -= .05
            w.box(m, METAL, x(px) - .043, x(px) + .043, y0, yt, 0, o, "flr")
        for r in (26.5, 50):
            gw = glass(h(r))
            w.box(m, METAL, c - gw, c + gw, h(r) - .043, h(r) + .043, 0, o - .006, "fb")
        for a, z in ((20, 42), (42, 64), (64, 86), (86, 108)):
            q = K.Rect(x(a) + .043, x(z) - .043, h(63.4), h(51.2))
            K.frame(m, w, "hayden_teal", q, q.grow(-.06), .035, returns="i")


def _screen(mesh, w, u0, u1, y1, o, ends="lr"):
    """A flat stone screen o in front of the wall w with a sloped top; returns its face as a Wall."""
    f = w.out(o)
    f.rect(mesh, LIME, u0, u1, -.2, y1)
    w.box(mesh, LIME, u0, u1, -.2, y1, 0, o, ends)
    K.Wall(w.a, w.b, tops=True).bracket(mesh, TRIM, [(o, y1 - .02), (o + .09, y1), (o + .09, y1 + .1), (0, y1 + .32)], u0, u1)
    return f


def _hayden_doors(mesh, b, ctx, d, west, plain, wing, rear, recess):
    m = mesh.close
    top = G.HAYDEN_SCREEN_TOP
    w = K.Wall(west["a"], plain["b"])
    u0, u1 = G.HAYDEN_SCREEN
    K.clear_lit(ctx, w, K.Rect(u0 - .5, w.L, -1, top))
    f = _screen(mesh, w, u0, u1, top, G.HAYDEN_SCREEN_D)
    w.box(mesh, LIME, u1, w.L, -.2, top, 0, .6, "fr")                   # the plain pier beside it
    for c in G.HAYDEN_DOORS:
        _doorway(mesh, ctx, f, c, .95, 1.75, G.HAYDEN_SCREEN_D - .05)
    _landing(mesh, f, u0 + .1, u1 - .1, (u0 + .2, (G.HAYDEN_DOORS[0] + G.HAYDEN_DOORS[1]) / 2, (G.HAYDEN_DOORS[1] + G.HAYDEN_DOORS[2]) / 2, u1 - .2))
    for u in ((G.HAYDEN_DOORS[0] + G.HAYDEN_DOORS[1]) / 2, (G.HAYDEN_DOORS[1] + G.HAYDEN_DOORS[2]) / 2):
        _lamp(m, ctx, f, u)
    K.display_case(m, _wall(recess), K.Rect(1.1, 2.0, 1.2, 2.1), sheets=(2, 2))      # blank papers
    _plinth(mesh, m, f, f.spans([(c - .95, c + .95) for c in G.HAYDEN_DOORS], u0, u1), d=.07)
    K.sweep(m, f.part(u0, u1), [(0, top - .2), (.03, top - .2), (.03, top - .15), (.085, top - .06), (.085, top)], LIME)
    p = w.out(.6)
    K.numerals(m, p, w.L - .65, 1.95, "685", h=.18, mat="kit_bronze", o=.012, effort=2)
    K.sprinkler_connection(m, p, w.L - .65, .75)
    # the wing's last bay
    ww, nb = _wall(wing), d["bays"][id(wing)]
    bw = ww.L / nb
    a, z = (nb - 1) * bw + .55, ww.L - .55
    c = (a + z) / 2
    K.clear_lit(ctx, ww, K.Rect(a, z, -1, top))
    f = _screen(mesh, ww, a, z, top, .42, ends="")
    _doorway(mesh, ctx, f, c, 1.2, 1.5, .37, plan="s2s", leaf=.86, side=.2)
    _plinth(mesh, m, f, f.spans([(c - 1.2, c + 1.2)], a, z), d=.07)
    _landing(mesh, f, c - 1.7, c + 1.7, (c - 1.6, c + 1.6))
    _lamp(m, ctx, f, c - 1.75)
    _lamp(m, ctx, f, c + 1.75)
    K.intercom(m, f, c + 1.75, 1.4)
    K.sweep(m, f.part(a, z), [(0, top - .2), (.03, top - .2), (.03, top - .15), (.085, top - .06), (.085, top)], LIME, ends=False)
    # base courses of the fronts
    for w, gaps in ((_wall(west), [(u0, 999)]), (ww, [(a, 999)])):
        _plinth(mesh, None, w, w.spans(gaps, 0, w.L))
    # the way in from the rear car park, up a ramp: READ; its place on this wall is an ESTIMATE
    wr, nb = _wall(rear), d["bays"][id(rear)]
    bw = wr.L / nb
    a, z = .55, bw - .55
    c = (a + z) / 2
    K.clear_lit(ctx, wr, K.Rect(a, z, -1, top))
    f = _screen(mesh, wr, a, z, top, .42, ends="")
    _doorway(mesh, ctx, f, c, 1.0, 1.5, .37, plan="2", leaf=.88, n=6)
    _plinth(mesh, m, f, f.spans([(c - 1.0, c + 1.0)], a, z), d=.07)
    t = K.Wall(f.a, f.b, tops=True)
    t.box(mesh, "trim_concrete", c - 1.3, c + 1.4, -.1, FOOT, 0, 1.6, "flrt")
    run = c + 1.4 + 4.3
    q = [(c + 1.4, FOOT), (run, .0)]
    t.face(mesh, "trim_concrete", [(q[0][0], q[0][1], 1.6), (q[1][0], q[1][1], 1.6), (q[1][0], q[1][1], .1), (q[0][0], q[0][1], .1)])
    t.face(mesh, "trim_concrete", [(q[0][0], -.1, 1.6), (q[1][0], -.1, 1.6), (q[1][0], q[1][1], 1.6), (q[0][0], q[0][1], 1.6)])
    K.pipe_rail(mesh, f, [(c - 1.2, FOOT, 1.52), (c + 1.4, FOOT, 1.52), (run, 0, 1.52)], h=.9, rails=2, mat="kit_iron", square=True, effort=1)
    K.wall_pack(m, f, c, 4.25)
    K.bell_push(m, f, c + 1.35, 1.35, "kit_black", "reader")
    # the plain walls: rain pipes and an air grille on the auditorium, a hose tap in the recess
    for e in d["hall"]:
        if e["party"] or e["shared"] or e["L"] < 9:
            continue
        w = _wall(e)
        n = max(1, round(w.L / G.HAYDEN_HALL_PITCH))
        K.downspout(m, w, w.L / n * .5, 14.6, foot=.9, mat="kit_lead", hopper=True, over=[(13.8, 14.2, .17)], effort=1)
        if n > 1:
            K.louvre(m, w, K.Rect(w.L / n * 1.5 - .6, w.L / n * 1.5 + .6, 2.3, 3.2), mat="kit_steel", pitch=.12)
            K.wall_pack(m, w, w.L / n * 1.5, 3.9)
    K.hose_bib(m, _wall(recess).out(.14), .9, .6)


# ---- Stone Science ---------------------------------------------------------------------------------

STONE_DOOR = 2                    # bay of the front, from the west: a mapped footway ends on its middle


def _stone(mesh, b, ctx):
    m, far = mesh.close, mesh.detail
    d = ctx.stone_walls
    edges, bays, ysl, (pw, pd) = d["edges"], d["bays"], d["ysl"], d["pier"]
    faces = K.painted(mesh, ctx)
    for e in edges:
        nb = bays.get(id(e), 0)
        if e["i"] > 1 or not nb:                    # the other walls face a slot, an alley and a yard
            continue
        w, front = _wall(e), e["i"] == 0
        f = next(f for f in faces if math.dist(f.w.a, w.a) < .02 and math.dist(f.w.b, w.b) < .02)
        bw = w.L / nb
        door = STONE_DOOR if front else -1
        for s in f.storeys:
            if s.band != G.B_LIME_STRIP or s.y0 >= ysl[3] - .1:
                continue
            for r in s.windows:
                if s.k == 0 and int(r.u / bw) == door:
                    continue
                _casement(mesh, m, w, r, STO, (2 if s.y0 < 5 else 1) if front else (1 if s.y0 < 6 else None), .683, bars=(1, 1))
                if front or s.y0 < 6:
                    K.muntins(m, w, r, [], [r.y0 + r.h * .298], STO, .02, .026, 1)
        for k in range(nb):
            _library_light(mesh, ctx, d, w, (k + .5) * bw, bw / 2 - pw / 2, front, b, k)
        if not front:
            continue
        for k in range(nb + 1):                     # chamfered arrises and splayed feet
            u0, u1 = max(0, w.L * k / nb - pw / 2), min(w.L, w.L * k / nb + pw / 2)
            w.plan(m, LIME, [(u0 + .1, pd), (u0 + .14, pd + .035), (u1 - .14, pd + .035), (u1 - .1, pd)], .74, ysl[4] + 2)
            K.sweep(m, w.returns(u0, u1, pd), [(.09, -.1), (.09, .5), (.05, .56), (.05, .62), (0, .74)], TRIM, ends=False)
        c = (door + .5) * bw
        K.clear_lit(ctx, w, K.Rect(c - 1.1, c + 1.1, -1, ysl[1]))
        s = f.storeys[0]
        w.rect(mesh, LIME, c - bw / 2 + pw / 2, c + bw / 2 - pw / 2, -.2, ysl[1] - .05, .02)
        _plinth(mesh, m, w, w.spans([(c - .95, c + .95)]))
        _stone_door(mesh, ctx, w, c)
        K.sweep(m, w.out(.2), [(0, ysl[1] - .19), (.0, ysl[1] - .05)], LIME)
        y = d["y_top"] - .3
        K.sweep(m, w, [(0, y - .16), (.03, y - .16), (.07, y - .08), (.13, y - .03), (.13, y)], LIME)
        K.numerals(m, w.out(pd), c + bw / 2, 1.95, "675", h=.18, mat="kit_bronze", o=.045, effort=2)
        K.bell_push(m, w.out(pd + .035), c + bw / 2 - .3, 1.2, "kit_black", "reader")
        for sg in (-1, 1):
            _lamp(m, ctx, w.out(pd + .035), c + sg * bw / 2, 2.55)


def _stone_door(mesh, ctx, w, c):
    K.cut(mesh, ctx, w, [_pointed(c, .95, FOOT, FOOT + LEAF + .075, 1.2, 10)])      # the painted wall behind the stone
    _doorway(mesh, ctx, w.out(.02), c, .95, 1.2, .4)
    _landing(mesh, w, c - 1.1, c + 1.1, (c - 1.02, c + 1.02))


def _library_light(mesh, ctx, d, w, c, hr, front, b, k):
    """The tall window of the library storey: one pane from its sill up into the arch of the bay."""
    m, far = mesh.close, mesh.detail
    y0, spr = d["ysl"][3] + .55, d["spring"]
    half = hr - .2 if front else min(hr - .12, .62)
    rise = d["apex"] - spr - .3
    K.clear_lit(ctx, w, K.Rect(c - hr, c + hr, d["ysl"][3] - .1, 99))
    p = w.out(.03)
    p.rect(mesh, LIME, c - hr, c + hr, d["ysl"][3], d["y_roof"] - .4)
    g = w.out(.045)
    g.shape(mesh, "glass_dark", _pointed(c, half, y0, spr, rise, 6))
    rows = [y0 + (spr - y0) * t for t in (.33, .66)]
    for u in (c - half / 3, c + half / 3) if front else (c,):
        g.rect(far, STO, u - .03, u + .03, y0, spr + rise * (.7 if front else .85), .03)
    for y in rows + [spr]:
        g.rect(far, STO, c - half, c + half, y - .03, y + .03, .032)
    K.trim(far, g, _pointed(c, half, y0, spr, rise, 6)[1:] + [(c - half, y0)], [(-.05, .034), (0, .034), (.02, .1), (.12, .1)], LIME, ends=False)
    g.box(far, LIME, c - half - .14, c + half + .14, y0 - .14, y0, 0, .13, "fb")
    if front:
        K.trim(m, g, _pointed(c, half, y0, spr, rise, 8), [(-.055, .006), (-.055, .06), (.004, .06)], STO, closed=True)
        for u in (c - half / 3, c + half / 3):
            g.box(m, STO, u - .028, u + .028, y0, spr + rise * .7, 0, .055, "flr")
        for y in rows + [spr]:
            g.box(m, STO, c - half, c + half, y - .028, y + .028, 0, .05, "fb")
        K.trim(m, g, _pointed(c, half, y0, spr, rise, 8)[1:] + [(c - half, y0)], [(-.004, .0), (.0, .1), (.03, .13), (.08, .13), (.13, .08), (.13, 0)], LIME, ends=False)
        K.sill(m, g, K.opening(c - half, c + half, y0, spr, .02), LIME, h=.14, d=.16, ears=.14, effort=1)
    plan = G._floor_plan(ctx, d["v"], 3)
    if plan and plan[0] and K.rng(b, f"lib{front}{k}").random() > .1:
        K.glow(ctx, g, K.Rect(c - half + .03, c + half - .03, y0 + .03, spr), o=.006, mat="lit_neutral", on=plan[1], off=plan[2])
        K.glow(ctx, g, K.Rect(c - half * .74, c + half * .74, spr, spr + rise * .5), o=.006, mat="lit_neutral", on=plan[1], off=plan[2])
