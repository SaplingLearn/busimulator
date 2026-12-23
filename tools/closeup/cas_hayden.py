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
    "hayden_teal": (154, 170, 160),      # lattice spandrels: weathered pale green
    "hayden_teal_dk": (118, 137, 127),
    "hayden_steel": (140, 162, 160),     # window steel, a little bluer
    "hayden_bronze": (84, 68, 46),       # doors and grilles
    "cas_joint": (174, 166, 148),        # joints between the stones of an arch, as dark as those the game draws on the walls
}
CAS, HAYDEN, STONE = "way/1007090939", "way/1007090940", "way/1007090941"
BUILDINGS = {CAS, HAYDEN, STONE}

PLAIN_GLASS = (66, 105), (29, 63.4)         # a clear sheet of the atlas band B_QUESTROM_BASE: plain window glass, an office behind it
LIME, TRIM, METAL, STO = "cas_lime", "cas_trim", "cas_metal", "named_sto_casement"
FOOT = .35                                  # m: two risers up to every front door
LEAF = 2.13

# (r, o) profiles for trim(), from the opening's edge outward. The rolls lap 2 cm into the reveal: the
# tiers are stored to different steps, and daylight showed along an edge that only met it
ROLL = [(-.002, -.02), (-.002, .035), (.02, .055), (.05, .055), (.065, .03), (.125, .03), (.155, -.004)]
ROLL_1 = [(-.002, -.02), (-.002, .05), (.055, .05), (.055, .025), (.125, .025), (.155, -.004)]
LABEL = [(yy, oo) for oo, yy in K.drip_profile(.1, .09)]
LABEL_1 = [(0, 0), (.01, .08), (.09, 0)]
ROLL_2 = [(-.002, -.02), (-.002, .03), (.022, .05), (.05, .05), (.07, .025), (.13, .025), (.145, 0)]          # on Hayden's tall windows
SURROUND = [(-.014, .004), (0, .045), (.022, .07), (.1, .07), (.12, .05), (.12, 0)]
SURROUND_2 = [(-.002, -.02), (-.002, .045), (.022, .07), (.1, .07), (.12, .05), (.12, 0)]       # of a window that is set back
SURROUND_1 = [(-.01, .004), (.01, .065), (.12, .065), (.12, 0)]


def finish(mesh, b, ctx, vols, top):
    close = mesh.close
    draw = close.face

    def face(mat, pts, uvs=None):
        p = close.prim(mat)
        n = p.n
        draw(mat, pts if uvs or mat == "cas_joint" else _lapped(pts), uvs)
        if p.n > n:
            _upright(p.nrm, 3 * n)
    close.face = face
    try:
        {CAS: _cas, HAYDEN: _hayden, STONE: _stone}[b.ref](mesh, b, ctx)
    finally:
        del close.face


# ---- shared pieces ---------------------------------------------------------------------------

LAP = .0008                                 # m


def _lapped(pts):
    """A face of the close tier a little larger than drawn, every edge LAP further out in its own plane.
    The file keeps each corner to 0.7 mm, so faces that only met left hairlines between them: dots of
    shade along the arrises by day, of lamplight beside the doors at night."""
    n, out = len(pts), []
    for i, p in enumerate(pts):
        a, b = [[x - y for x, y in zip(p, q)] for q in (pts[i - 1], pts[(i + 1) % n])]
        la, lb = math.hypot(*a), math.hypot(*b)
        if la < 1e-6 or lb < 1e-6:
            return pts
        c = sum(x * y for x, y in zip(a, b)) / la / lb
        k = LAP / max(.3, math.sqrt(max(0.0, 1 - c * c)))
        out.append(tuple(x + k * (u / la + v / lb) for x, u, v in zip(p, a, b)))
    return out


def _upright(nrm, first):
    """Turn the normals from index `first` on, if they lean 1 to 2.6 degrees, to the nearer of the two. The
    surface shader mistakes how high such a face stands and stains it like the foot of a wall: a brown
    patch on the first stones of every arch."""
    x, y, z = nrm[first:first + 3]
    if .0197 < abs(y) < .0455:
        y = math.copysign((2 if abs(y) < .031 else 6) / 127, y)
        k = math.sqrt(1 - y * y) / math.hypot(x, z)
        for i in range(first, len(nrm), 3):
            nrm[i], nrm[i + 1], nrm[i + 2] = x * k, y, z * k


def _wall(e, tops=False):
    return K.Wall(e["a"], e["b"], tops=tops)


class _Tier:
    """A mesh for pieces that go on the close tier only: what is meant for the detail tier is dropped."""

    def __init__(self, m):
        self.close, self.detail = m, G.Mesh(detail=False)


class _Without:
    """A mesh that leaves one material out: the glass of doors that stand before a pane of their own."""

    def __init__(self, m, mat):
        self.m, self.mat = m, mat

    def face(self, mat, *a, **k):
        if mat != self.mat:
            self.m.face(mat, *a, **k)


class _Arched:
    """A mesh that takes the stones of an arch, everything above its springing, without the level courses
    of the wall: on a curve these come out as short dashes. Their own joints: _arch_joints()."""

    def __init__(self, m, spr):
        self.m, self.spr = m, spr

    def face(self, mat, pts, *a, **k):
        if mat == LIME and min(p[1] for p in pts) > self.spr - .001:
            mat = K.laid(LIME)
        self.m.face(mat, pts, *a, **k)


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


def _turns(edges, e, least=0.0):
    """The wall after e, if e's last pier goes round the corner on to it: both have piers (walls of `least`
    metres and more, see cas_walls()) and the outline turns outward. Else None."""
    n = next((x for x in edges if x["ri"] == e["ri"] and x["a"] == e["b"]), None)
    if n and not any(x["party"] or x["shared"] or x["L"] < least for x in (e, n)) and e["eu"][0] * n["eu"][1] - e["eu"][1] * n["eu"][0] > .5:
        return n
    return None


def _feet(m, edges, e, w, piers, d, half, profile, least=0.0):
    """A moulded foot round each of the wall's piers, given as (from, to) and d deep; the one at a corner
    follows its pier round to the next wall, where the pier is `half` wide and is left out in its turn."""
    after = _turns(edges, e, least)
    before = any(_turns(edges, x, least) is e for x in edges)
    for k, (u0, u1) in enumerate(piers):
        if k == 0 and before:
            continue
        line = w.returns(u0, u1, d)
        if k == len(piers) - 1 and after:
            n = _wall(after)
            line = [w.at(u0), w.at(u0, d), w.at(w.L + d, d), n.at(half, d), n.at(half)]
        K.sweep(m, line, profile, TRIM, ends=False)


def _pointed(c, half, y0, spr, rise, n):
    """The outline of a pointed opening, counter-clockwise from its left foot."""
    return [(c - half, y0), (c + half, y0)] + K.arch_points("pointed", c - half, c + half, spr, rise, n)


def _coarse(c, half, y0, spr, rise):
    """The same outline for the main mesh, in few sides that touch the arch from outside, at most 4 cm off:
    _soffit() then draws the true curve inside them on the close tier."""
    R = (half * half + rise * rise) / (2 * half)
    t = math.asin(min(1.0, rise / R))
    k = max(3, math.ceil(t / .33))
    side = [(half - R + R / math.cos(t / k / 2) * math.cos(t * (i + .5) / k), spr + R / math.cos(t / k / 2) * math.sin(t * (i + .5) / k)) for i in range(k)]
    return [(c - half, y0), (c + half, y0)] + [(c + u, y) for u, y in side] + [(c, spr + rise)] + [(c - u, y) for u, y in reversed(side)]


def _sides(half, rise, step):
    """How many straight pieces a pointed arch takes for its curve to turn `step` radians a piece."""
    return 2 * math.ceil(math.asin(min(1.0, 2 * half * rise / (half * half + rise * rise))) / step)


def _opening(mesh, w, outline, depth, floor, splay=0.0):
    """The inside of a hole cut to a _coarse() outline: jambs, head and floor. Returns the Wall at its back.
    splay: how much narrower each side is there."""
    m, up, n = K._mitres(outline, True), K.Wall(w.a, w.b, tops=True), len(outline)
    q = [(u - a * splay, y - (b * splay if i > 1 else 0)) for i, ((u, y), (a, b)) in enumerate(zip(outline, m))]
    for i in range(n):
        j = (i + 1) % n
        mat = floor if i == 0 else LIME if i in (1, n - 1) else K.laid(LIME)
        up.face(mesh, mat, [outline[i] + (0.0,), outline[j] + (0.0,), q[j] + (-depth,), q[i] + (-depth,)])
    return w.out(-depth)


def _soffit(m, w, c, half, spr, rise, depth, n, splay=0.0):
    """The underside of a pointed arch in its true curve."""
    K.trim(m, w, K.arch_points("pointed", c - half, c + half, spr, rise, n), [(-splay, -depth), (0, 0)], K.laid(LIME), ends=False)


def _outside(half, rise, d):
    """Rise of the arch that runs d outside a pointed one of this half width and rise, at the same distance
    all the way up."""
    R = (half * half + rise * rise) / (2 * half)
    return math.sqrt((R + d) ** 2 - (R - half) ** 2)


def _arch_joints(m, w, c, half, spr, rise, profile, n, at, o=0.0):
    """The radial joints between the stones of a pointed arch, over its moulding `profile` (as for trim()):
    at: where, as fractions of each side from the springing to the point. The arch has n sides."""
    arch, k, lift = K.arch_points("pointed", c - half, c + half, spr, rise, n), n // 2, .0015
    for t in at:
        i = min(k - 1, int(t * k))
        for a, b, f in ((arch[i], arch[i + 1], t * k - i), (arch[n - i - 1], arch[n - i], 1 - t * k + i)):
            L = math.dist(a, b)
            line = [(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q) for q in (f - .003 / L, f + .003 / L)]
            for (r0, o0), (r1, o1) in zip(profile, profile[1:]):
                d = math.hypot(r1 - r0, o1 - o0)
                if d > .012:
                    x, y = (o0 - o1) / d * lift, (r1 - r0) / d * lift
                    K.trim(m, w, line, [(r0 + x, o0 + y), (r1 + x, o1 + y)], "cas_joint", ends=False, o=o)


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
    t = math.acos(1 - half / 2 / R) / k
    fork = [(R * math.cos(t * i) - R, spr + R * math.sin(t * i)) for i in range(k + 1)]
    K.trim(m, w, [(c + du, y) for du, y in fork], prof, mat, ends=False)
    K.trim(m, w, [(c - du, y) for du, y in reversed(fork)], prof, mat, ends=False)


def _hood(m, w, c, half, spr, rise, e, n, far=None):
    """The label over a pointed opening, on plain block stops."""
    a, up = half + .15, _outside(half, rise, .15)
    K.mould(m, w, c - a, c + a, spr, "pointed", LABEL if e == 2 else LABEL_1, K.laid(LIME), rise=up, legs=.04, stops="block", n=n, effort=e)
    if far:
        K.trim(far, w, K.arch_points("pointed", c - a, c + a, spr, up, 10), [(.034, .045), (.085, .025)], K.laid(LIME), ends=False)


def _stones(m, w, c, half, spr, rise, depth, n, at, roll=ROLL, label=LABEL):
    """Joints of a doorway's or an arcade arch: across its reveal, its roll and its label."""
    _arch_joints(m, w, c, half, spr, rise, [(0, -depth), *roll], n, at)
    _arch_joints(m, w, c, half + .15, spr, _outside(half, rise, .15), label, n, at)


def _plinth(mesh, m, w, spans, d=.14):
    _base(mesh, m, [[w.at(a), w.at(b)] for a, b in spans], d=d)


def _rail(mesh, w, path, h=.9, every=1.5):
    """A square two-bar rail along (u, y, o) foot points: its bars on the main mesh, where they stop a player,
    its posts and their foot plates on the close tier. A post at an end closes the bars."""
    m, sec, t = mesh.close, K.flat_section(.04, .04), K.Wall(w.a, w.b, tops=True)
    for y1 in (h, h / 2):
        K.tube(mesh, t, [(u, y + y1, o) for u, y, o in path], sec, "kit_iron", caps=False)
    for p, q in zip(path, path[1:]):
        n = max(1, round(math.dist(p, q) / every))
        for k in range(n + (q is path[-1])):
            u, y, o = (a + (b - a) * k / n for a, b in zip(p, q))
            end = p is path[0] and k == 0 or k == n
            r = .0215 if end else .02
            t.box(m, "kit_iron", u - r, u + r, y, y + h + (r if end else -.01), o - r, o + r, "flrkt" if end else "flrk")
            w.box(m, "kit_iron", u - .05, u + .05, y, y + .012, o - .05, o + .05, "flrt")


def _landing(mesh, w, u0, u1, rails, depth=1.3, start=.19):
    """Two granite risers to a landing at FOOT, with a square rail down each side: rails, their u;
    start: how far out they begin, clear of the base course or of a buttress."""
    K.nosings(mesh.close, w, u0, u1, K.steps(mesh, w, u0, u1, FOOT, 2, tread=.32, landing=depth, effort=0))
    for u in rails:
        _rail(mesh, w, [(u, FOOT, start), (u, FOOT, depth - .05), (u, FOOT / 2, depth + .27)])


def _hall(mesh, ctx, back, c, half, spr, rise):
    """What closes a doorway behind its leaves and its head: one sheet of glass with an entrance hall
    behind it, and the light of that hall. The light is a little wider than the opening, behind the
    stone: the game keeps panes of 2.2 m and more at a building's foot lit all evening."""
    _pane(mesh, back, _coarse(c, half, FOOT, spr, rise), G.B_CONCRETE_GROUND, (66, 109), (14, 63.4))         # right of the mullion painted at 62 to 65
    K.glow(ctx, back, K.Rect(c - 1.15, c + 1.15, FOOT + .02, spr + rise), o=.006, mat="lit_soft", on=15.5, off=29.0)


def _cheeks(m, back, frame, u0, u1, y1, metal):
    """What the frame of a pair of doors leaves open at either side, closed: lamplight showed through it."""
    for a, b in ((u0 - .02, frame.u0 + .01), (frame.u1 - .01, u1 + .02)):
        back.rect(m, metal, a, b, FOOT, y1, .075)


def _doorway(mesh, ctx, w, c, half, rise, depth, plan="2", leaf=.91, side=.15, base=.93, metal=METAL):
    """A pointed doorway through the flat stone face at w: the hole and its reveal on the main mesh,
    a glazed metal pair with its hardware at the back, a glazed head with a Y, moulded jambs that stand on
    the base course (its top: base), a hood. Foot at FOOT, springing over the door's head."""
    m = mesh.close
    spr, n = FOOT + LEAF + .075, _sides(half, rise, .08)
    hole = _coarse(c, half, FOOT, spr, rise)
    K.cut(mesh, ctx, w, [hole])
    back = _opening(mesh, w, hole, depth, "blk_granite")
    _soffit(m, w, c, half, spr, rise, depth, n)
    _hall(mesh, ctx, back, c, half, spr, rise)
    frame = K.door_bank(_Without(m, "glass_dark"), back, c, plan, FOOT, leaf, LEAF, side=side, transom=0, style="entrance", mat=metal, metal="kit_steel", handle="pull",
                        effort=2)
    _cheeks(m, back, frame, c - half, c + half, spr, metal)
    for x in (-half, 0):                                       # what is seen of it from across the street
        back.rect(mesh.detail, metal, c + x + (0 if x else -.05), c + x + (.1 if x else .05), FOOT, spr, .05)
    back.rect(mesh.detail, metal, c + half - .1, c + half, FOOT, spr, .05)
    back.rect(mesh.detail, metal, c - half, c + half, FOOT, FOOT + .28, .046)
    back.rect(mesh.detail, metal, c - half, c + half, spr - .1, spr + .03, .052)
    _glazing(m, back, c, half, FOOT, spr, rise, metal, [], 2, n, lower=False)
    K.mould(_Arched(m, spr), w, c - half, c + half, spr, "pointed", ROLL, LIME, rise=rise, legs=spr - base, n=n)
    _hood(m, w, c, half, spr, rise, 2, n, far=mesh.detail)
    _stones(m, w, c, half, spr, rise, depth, n, (.01, .33, .67))
    return spr


def _lamp(m, ctx, w, u, y=2.55):
    """A square wall lantern, lit on the three sides a walker sees."""
    K.lantern(m, w, u, y, o=.18, square=True)
    a, y0, y1 = .076, y - .105, y + .105                        # half the glass, its height
    K.glow(ctx, w, K.Rect(u - .058, u + .058, y0, y1), o=.18 + a)
    for sg in (-1, 1):
        p, q = w.at(u + sg * a, .122), w.at(u + sg * a, .238)
        K.glow(ctx, K.Wall(*((q, p) if sg > 0 else (p, q))), K.Rect(0, .116, y0, y1), o=.0)


def _flood(m, ctx, w, u, y):
    """A plain floodlight box high on a side or rear wall, lit at night."""
    K.wall_pack(m, w, u, y)
    lens = [(-.137, -.072, .036), (.137, -.072, .036), (.137, .084, .153), (-.137, .084, .153)]        # its sloping glass
    ctx.lit.face("lit_warm", [w.P(u + du, y + dy, o) for du, dy, o in lens], [(16.3, 30.5)] * 4)


def _sunk(mesh, ctx, w, r, band, px, rows, turn, depth=.15):
    """A painted window set back in the wall, in a hole already cut to its opening: reveals, a clear pane
    (as for _pane()) and the night light behind. Returns the Wall its frame stands on."""
    op = r.opening
    back, _ = K.recess(mesh, w, op, depth, LIME, None, floor=TRIM)
    _pane(mesh, back, K.outline(op), band, px, rows, turn)
    K.clear_lit(ctx, w, op, o=.006 - depth)
    return back


def _casement(mesh, m, w, r, mat, e, transom, sill=LIME, bars=(1, 2), surround=True, back=None):
    """A metal casement round a painted (or plain) pane: flat stone surround, sill, metal frame.
    e: None = only what the detail tier needs. back: the wall the pane is on, if it is set back (_sunk)."""
    op = r.opening
    far = mesh.detail
    if surround:
        K.trim(far, w, K.around(op), [(0, .045), (.115, .045), (.115, 0)][:2 if e == 0 else 3], LIME, ends=False)
    if sill:
        K.sill(m if e is not None else G.Mesh(detail=False), w, r, sill, h=.1, d=.1, ears=.13, effort=e or 0, far=far)
    if e is None:
        return
    if r.storey:                                # the weather stain painted on under the old sill
        r.storey.masonry(m, op.u0 - .13, op.u1 + .13, r.storey.y0, op.y0 - .09, .012)
    if surround:
        K.trim(m, w, K.around(op), SURROUND_2 if back else SURROUND if e == 2 else SURROUND_1, LIME, ends=False)
    K.metal_casement(m, back or w, r, mat, leaves=2, transom=transom, bars=bars, effort=e)


def _roof(m, w, y, hatch, vents, fans):
    """Small fittings on a flat roof at y, for the view from above: a hatch, vent pipes and exhaust fans,
    generic, at (u, distance behind the wall w)."""
    p = lambda q: w.at(q[0], -q[1])
    K.roof_hatch(m, p(hatch), w.eu, y, effort=0)
    for q in vents:
        K.vent_stack(m, p(q), y, h=.7, r=.07, effort=0)
    for q in fans:
        K.mushroom_fan(m, p(q), y, r=.45, effort=0)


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
            row, deep = s.y1 - (s.y1 - s.y0) * 31 / 64, close and s.y0 < 6
            if deep:                                    # the first floor on the avenue and the plaza: real reveals
                for r in s.windows:
                    r.fx = r.fy = .045                  # a hole that its frame fills
                K.cut(mesh, ctx, f.w, [r.opening for r in s.windows])
            for j, r in enumerate(s.windows):
                back = _sunk(mesh, ctx, f.w, r, G.B_BLUEGLASS, (10, 42), CLEAR[1], 7 * i + j) if deep else None
                _casement(mesh, m, f.w, r, METAL, (2 if deep else 1 if s.y0 < 12 else 0) if close else 1 if s.y0 < 6 else 0, (row - r.y0) / r.h, back=back)
        if nb > 1:                        # the strips between the windows: chamfered face, sloped foot
            w = f.w
            y0, y1 = d["y_arc"] + .32, d["y_fr"]
            for k in range(1, nb):
                u = w.L * k / nb
                if close:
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
    _belfry(mesh, ctx.cas_tower)
    _cas_services(m, edges, bays)
    w = _wall(next(e for e in edges if e["i"] == 4))
    _roof(mesh.detail, w, G.CAS_TOP_STOREY + .05, (12, 9.5), ((20, 8), (22.5, 12), (47, 8)), ((31, 10.5), (36.5, 8.5)))


def _arcade(mesh, b, ctx, e, nb, doors, close, lit):
    """The ground arcade of one wall, cut into it and glazed; doorways in the bays `doors`. Returns the
    gaps they leave in the base course."""
    m, far, w, i = mesh.close, mesh.detail, _wall(e), e["i"]
    bw = w.L / nb
    half = .245 * bw
    n = _sides(half, ARC_RISE, .07 if close else .1)
    at = lambda k: (k + .5) * bw
    K.cut(mesh, ctx, w, [_coarse(at(k), half, FOOT, ARC_SPRING, ARC_RISE) for k in range(nb) if k not in doors])
    rng = K.rng(b, f"arcade{i}")
    gaps = []
    for k in range(nb):
        c = at(k)
        if k in doors:
            gaps.append((c - 1, c + 1))
            continue
        gaps.append((c - half, c + half))
        r = K.Rect(c - half, c + half, FOOT, ARC_SPRING)
        hole = _coarse(c, half, FOOT, ARC_SPRING, ARC_RISE)
        back = _opening(mesh, w, hole, ARC_DEPTH, TRIM)
        _soffit(m, w, c, half, ARC_SPRING, ARC_RISE, ARC_DEPTH, n)
        # the arcade's own band has a mullion painted up into the point, between the forks of the Y
        _pane(mesh, back, hole, G.B_QUESTROM_BASE, *PLAIN_GLASS, k)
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
        K.mould(_Arched(m, ARC_SPRING), w, r.u0, r.u1, ARC_SPRING, "pointed", ROLL if close else ROLL_1, LIME, rise=ARC_RISE, legs=ARC_SPRING - .93, n=n)
        _hood(m, w, c, half, ARC_SPRING, ARC_RISE, 2 if close else 0, n, far if close else None)
        _stones(m, w, c, half, ARC_SPRING, ARC_RISE, ARC_DEPTH, n, (.01, .25, .5, .75), *(() if close else (ROLL_1, LABEL_1)))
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
        _lamp(m, ctx, w, at(0) + 1.43)
        _lamp(m, ctx, w, at(0) - 1.43)
        K.numerals(m, w, at(0) + 1.5, 1.95, "705", h=.18, mat="kit_bronze", o=.012, effort=2)
        K.bell_push(m, w, at(0) + 1.5, 1.2, "kit_black", "reader")
    return gaps


def _belfry(mesh, t):
    """The square tower's belfry: sloping louvre blades, a moulded opening of two lights under a Y,
    moulded courses, a chamfered slit below."""
    m, far, shaft = mesh.close, mesh.detail, t["shaft"]
    for k in range(4):
        w = K.Wall(shaft[k], shaft[(k + 1) % 4])
        c = w.L / 2
        half, bot, spr, apex = t["opening"]
        arch = [(c + s, y) for s, y in G.cas_arch_pts(half, bot, spr, apex)[1:]] + [(c - half, bot)]
        K.trim(m, w, arch, [(-.03, .06), (-.03, .13), (.03, .17), (.1, .17), (.2, .08), (.25, .02)], LIME, ends=False)
        rise = apex - spr
        R = (half * half + rise * rise) / (2 * half)
        wide = lambda y: half - .05 - (R - math.sqrt(R * R - max(0, y - spr) ** 2))      # half the opening at y
        y = bot + .12
        while wide(y + .32) > .2:
            x, x1 = wide(y + .17), wide(y + .32)
            for u0, u1, v0, v1 in ((c - x, c, c - x1, c), (c, c + x, c, c + x1)):
                w.face(m, "cas_louvre", [(u0, y, .16), (u1, y, .16), (u1, y + .17, .05), (u0, y + .17, .05)])
                w.rect(m, "cas_void", v0, v1, y + .17, y + .32, .095)
                w.rect(m, "cas_louvre", u0, u1, y - .025, y, .16)
            if y > spr:
                w.rect(far, "cas_louvre", c - x, c + x, y, y + .15, .06)
            y += .32
        w.box(m, LIME, c - .13, c + .13, bot, spr + .05, .1, .2, "flr")
        _fork(m, w, c, half, spr, rise, LIME, [(-.11, .04), (-.11, .16), (-.06, .2), (.06, .2), (.11, .16), (.11, .04)], 5)
        _fork(far, w, c, half, spr, rise, LIME, [(-.1, .13), (.1, .13)], 3)
        K.trim(m, w, K.around(K.Rect(c - .25, c + .25, t["y_s0"] + .6, t["y_s1"] - .6), "ring"), [(-.02, .034), (.05, .07), (.13, .07), (.13, 0)], LIME, closed=True)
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

# The front, metres along it from its west end, after the published street photograph (survey notes, section 8): a plain stone ground
# storey under a string course and, over it, seven tall bays on the axis of the auditorium, a plain
# stretch that stands back by the depth of a pier (a narrow window, a glazed column, a narrow window), and
# a wing of arched bays. The west half mirrors the east (ESTIMATE: trees hide it); all widths off the
# axis are ESTIMATES. Blocks: (from, to, half the clear width of a bay, the middles of the bays).
HAYDEN_BLOCKS = ((0, 23.5, 1.1, tuple(3.4 + 3.6 * k for k in range(6))), (33.3, 57.8, 1.05, tuple(35.6 + 3.3 * k for k in range(7))),
                 (67.6, 91.1, 1.1, tuple(69.7 + 3.6 * k for k in range(6))))
HAYDEN_PLAIN = ((23.5, 33.3), (57.8, 67.6))
# Three doorways side by side under the middle bays, and one in the wing's last bay, where a mapped
# footway ends. At the rear a step-free way in, up a ramp: READ; the published plan has it east of the
# auditorium. HAYDEN_REAR_DOOR: metres along that wall from its east end.
HAYDEN_DOORS, HAYDEN_EAST_DOOR, HAYDEN_REAR_DOOR = (42.2, 45.5, 48.8), 87.7, 30.0
PIER = .45                                  # m: piers and ground storey stand this far before the glass
SILL, SPRING, RISE = 4.75, 16.0, 2.1        # the tall windows: sill of the first, springing and rise of the arch
LEVEL, LIGHT = 3.45, 2.4                    # a storey of them, and the glass in it (ESTIMATE: four up to the arch)
LOW = (1.45, 3.95)                          # the ground storey's own windows: 2.3 m high or more in the photograph (sill ESTIMATE)
BUTTRESS = .36
MULLIONS = (0, .29, .71, 1)                 # a narrow, a wide and a narrow light
STEEL, BRONZE = "hayden_steel", "hayden_bronze"
CLEAR = (4.5, 59.5), (4.5, 55.5)            # a clear sheet of the atlas band B_BLUEGLASS


def _hayden(mesh, b, ctx):
    m, d, rng = mesh.close, ctx.hayden_walls, K.rng(b, "hayden")
    w = _wall(d["front"])
    f = w.out(PIER)
    blocks = [(a, w.L if z > w.L - .5 else z, hw, mids) for a, z, hw, mids in HAYDEN_BLOCKS]
    doors = (*HAYDEN_DOORS, HAYDEN_EAST_DOOR)
    for a, z, hw, mids in blocks:
        _tall_block(mesh, ctx, d, rng, w, a, z, hw, mids, doors, True)
    for a, z in HAYDEN_PLAIN:
        _plain_stretch(mesh, ctx, d, rng, w, a, z)
    _upper(mesh, ctx, d, rng, w, [c for _, _, _, mids in blocks for c in mids] + [(a + z) / 2 + s for a, z in HAYDEN_PLAIN for s in (-3.3, 0, 3.3)], True)
    # the base course and the string course follow the front in and out, from the pier at the seam
    walls, gaps, at = [w.out(1.2).part(-.2, .6), K.Wall(w.at(.6, 1.2), w.at(.6, PIER))], {}, .6
    for z in sorted({z for _, z in HAYDEN_PLAIN} | {a for a, _ in HAYDEN_PLAIN} | {w.L}):
        plain = any(p <= at < q for p, q in HAYDEN_PLAIN)
        gaps[len(walls)] = [(c - 1.2 - at, c + 1.2 - at) for c in (*HAYDEN_DOORS, HAYDEN_EAST_DOOR) if at < c < z]
        walls.append((w if plain else f).part(at, z))
        walls.append(K.Wall(w.at(z, 0 if plain else PIER), w.at(z, PIER if plain else 0)))
        at = z
    _base(mesh, m, _runs(walls, gaps), d=.09)
    _course(mesh, walls)
    _portals(mesh, ctx, f)
    c = HAYDEN_EAST_DOOR
    _doorway(mesh, ctx, f, c, 1.2, 1.5, .4, plan="s2s", metal=BRONZE)
    _landing(mesh, f, c - 1.7, c + 1.7, (c - 1.6, c + 1.6))
    for u in (c - 1.75, c + 1.75):
        _lamp(m, ctx, f, u)
    K.intercom(m, f, c + 1.75, 1.4)
    u = HAYDEN_PLAIN[1][0]                                              # on the plain stretch: blank papers, services
    K.display_case(m, w, K.Rect(u + 2.6, u + 3.5, 1.2, 2.1), sheets=(2, 2))
    K.sprinkler_connection(m, w.out(.09), u + 7.1, .6)
    K.hose_bib(m, w.out(.09), u + .8, .6)
    for a, _, _, mids in blocks:                                        # basement air: small grilles in the base course
        for c in mids[1::4] if a else mids[1::3]:
            if all(abs(c - x) > 3 for x in doors):
                K.louvre(m, f.out(.09), K.Rect(c - .4, c + .4, .26, .64), mat=BRONZE, pitch=.05, depth=.02)
    # the back: the same bays (ESTIMATE), plainer. The last pier closes the gap to the College of Arts and Sciences
    for east, e in enumerate(sorted(d["rear"], key=lambda e: e["a"][0])):
        r = _wall(e)
        z, c = (r.L if east else r.L + .12), HAYDEN_REAR_DOOR
        mids = [c + 3.6 * k for k in range(-7, 1)] if east else [r.L / 2 + 3.6 * k for k in range(-4, 5)]
        _tall_block(mesh, ctx, d, rng, r, 0, z, 1.1, mids, (c,) if east else (), False)
        _upper(mesh, ctx, d, rng, r, mids, False, z)
        line = r.out(PIER).part(0, z)
        _base(mesh, m, _runs([line], {0: [(c - 1, c + 1)] if east else []}), d=.09)
        _course(mesh, [line])
        if east:
            _ramp_door(mesh, ctx, r.out(PIER), c)
    _hall_walls(mesh, ctx, d)
    _roof(mesh.detail, w, d["y_roof"], (30, 7), ((22, 13), (58, 12)), ((44, 9),))
    c, h, y = w.at(.9 * w.L, -8), (4.5, 3.2), d["y_roof"]                # the plant on the roof: a curb, louvred bays, a lid
    ring = K.ring(c, w.eu, *h)
    for k in range(4):
        q = K.Wall(ring[k], ring[(k + 1) % 4], tops=True)
        q.box(m, "kit_lead", -.05, q.L + .05, y, y + .2, 0, .06, "ft")
        q.box(m, "kit_steel", -.08, q.L + .08, y + 2.52, y + 2.64, 0, .1, "ftb")
        n = 3 if q.L > 7 else 2
        for i in range(n):
            K.louvre(m, q, K.Rect(q.L * i / n + .25, q.L * (i + 1) / n - .25, y + .5, y + 2.25), pitch=.16, effort=1)


def _course(mesh, walls):
    """The string course under the tall windows, its top sloped back to their sills."""
    y = SILL
    K.sweep(mesh, walls, [(0, y - .28), (.12, y - .24), (.12, y - .12), (0, y)], TRIM, tops=True)
    K.sweep(mesh.close, walls, [(0, y - .42), (.03, y - .42), (.03, y - .37), (.06, y - .31), (.11, y - .27), (.11, y - .24)], LIME, ends=False)


def _room(ctx, v, rng, w, r, floor):
    """The light of the room behind a pane, on the plan the whole floor keeps."""
    plan = G._floor_plan(ctx, v, floor)
    if plan and plan[0] and rng.random() > .1:
        K.glow(ctx, w, r, o=.006, mat="lit_neutral", on=plan[1] + rng.random() * .3, off=plan[2] + rng.random() * .3)


def _tall_block(mesh, ctx, d, rng, w, a, z, hw, mids, doors, front):
    """A block of tall arched bays on the glass line w: the stone before it, cut open at each bay, the
    glazed columns in the openings, a low window under each bay that has no doorway."""
    m, f, y1, n = mesh.close, w.out(PIER), d["y_arch"] + .1, _sides(hw, RISE, .12 if front else .33)
    f.rect(mesh, LIME, a, z, -.2, SILL)
    f.rect(mesh, LIME, a, z, SILL, y1)
    w.box(mesh, LIME, a, z, -.2, y1, 0, PIER, "lr")
    K.cut(mesh, ctx, f, [_coarse(c, hw, SILL, SPRING, RISE) for c in mids])
    low = [K.Rect(c - 1, c + 1, *LOW) for c in mids if all(abs(c - x) > .1 for x in doors)]
    if front:
        K.cut(mesh, ctx, f, low)
    for r in low:
        _low_window(mesh, ctx, d["v"], rng, f, r, .28 if front else 0)
    for c in mids:
        hole = _coarse(c, hw, SILL, SPRING, RISE)
        back = _opening(mesh, f, hole, PIER, TRIM)
        path = _pointed(c, hw, SILL, SPRING, RISE, n)
        _soffit(m, f, c, hw, SPRING, RISE, PIER, n)
        if not front:                       # its edge on the wall, where the front has a roll
            K.trim(m, f, path[2:], [(0, .003), (.05, .003)], K.laid(LIME), ends=False)
        if front:                           # a roll on the arris, a second chamfered order before the steel
            K.trim(m, f, path[1:] + path[:1], ROLL_2, LIME, ends=False)
            K.trim(m, back, path[1:] + path[:1], [(-.1, .0), (-.1, .22), (-.03, .3), (.01, .3)], LIME, ends=False)
        _column(mesh, ctx, d["v"], rng, back, c, hw, .1 if front else 0, path, front, hole)
    K.Wall(w.a, w.b, tops=True).bracket(mesh, TRIM, [(0, y1), (PIER, y1), (0, y1 + .35)], a, z)
    if front:
        K.sweep(m, w.returns(a, z, PIER), [(0, y1 - .16), (.03, y1 - .16), (.03, y1 - .11), (.09, y1 - .03), (.09, y1 + .02), (0, y1 + .06)], LIME)


def _column(mesh, ctx, v, rng, w, c, hw, inset, path, front, hole):
    """What fills a tall opening on the glass line w: four storeys of steel windows in three lights with
    lattice panels between them. path: the opening, hole: as the main mesh has it; inset: how much of each
    side the stone covers."""
    m, far = mesh.close, mesh.detail
    head = path[2:]                                                     # from the right springing over the top
    top = max(y for _, y in head)
    levels = [SILL + LEVEL * k for k in range(4)]
    turn = rng.randrange(40)
    for k, y in enumerate(levels):
        y1 = y + LIGHT
        if k < 3:
            _pane(mesh, w, [(c - hw, y), (c + hw, y), (c + hw, y1), (c - hw, y1)], G.B_BLUEGLASS, *CLEAR, turn)
            w.rect(mesh, "hayden_teal", c - hw, c + hw, y1, y + LEVEL)
        else:
            _pane(mesh, w, [(c - hw, y), (c + hw, y)] + hole[2:], G.B_BLUEGLASS, *CLEAR, turn)
            y1 = top
        _room(ctx, v, rng, w, K.Rect(c - hw + .02, c + hw - .02, y + .02, y1), k + 1)
    g = hw - inset
    xs = [c - g + 2 * g * t for t in MULLIONS]
    tops = [_under(head, x) if head[0][1] < top - .01 else top for x in xs]
    for x, t in zip(xs[1:3], tops[1:3]):
        w.rect(far, STEEL, x - .04, x + .04, SILL, t, .05)
        w.box(m, STEEL, x - .035, x + .035, SILL, t, 0, .075, "flr")
    for k, y in enumerate(levels):
        for t in ([.24] if k else [0, .24]) + ([1, LEVEL / LIGHT] if k < 3 else []):
            yy = y + LIGHT * t
            w.rect(far, STEEL, c - g, c + g, yy - .04, yy + .04, .052)
            w.box(m, STEEL, c - g, c + g, yy - .035, yy + .035, 0, .07, "ftb" if front else "fb")
        ef = front and k < 3
        yy = y + LIGHT * .78
        w.box(m, STEEL, c - g, c + g, yy - .025, yy + .025, 0, .06, "ftb" if ef else "f")
        if front:                                                       # the leads
            for i, ks in ((0, (.5,)), (1, (1 / 3, 2 / 3)), (2, (.5,))):
                for q in ks:
                    x = xs[i] + (xs[i + 1] - xs[i]) * q
                    w.rect(m, STEEL, x - .009, x + .009, y, y + LIGHT if k < 3 else _under(head, x), .022)
            for q in (.42, .6):
                w.rect(m, STEEL, c - g, c + g, y + LIGHT * q - .009, y + LIGHT * q + .009, .024)
        if k < 3:
            for i in range(3):
                r = K.Rect(xs[i] + .035, xs[i + 1] - .035, y + LIGHT + .035, y + LEVEL - .035)
                _lattice(m, w, r, 2 if i == 1 else 1, front and k == 0)
            if front and rng.random() < .15:                            # a ventilator in the head of the middle light
                K.louvre(m, w.out(.015), K.Rect(xs[1] + .035, xs[2] - .035, yy + .025, y + LIGHT - .035), mat=STEEL, pitch=.05, rim=.03, depth=.035, effort=1)
    side = [(c + g, SILL)] + [(c + (x - c) * g / hw, yy - (inset if yy > SPRING else 0)) for x, yy in head] + [(c - g, SILL)]
    K.trim(m, w, side, [(-.05, .006), (-.05, .07), (.004, .07)] if front else [(-.05, .07), (.004, .07)], STEEL, ends=False)


def _lattice(m, w, r, cells, near):
    """One cast panel: broad flat stiles round a sunk field of long six-sided cells, `cells` side by side,
    that meet in crosses at two heights; a short bar on the stiles at each."""
    q = K.Rect(r.u0 + r.w * (.27 if cells == 1 else .17), r.u1 - r.w * (.27 if cells == 1 else .17), r.y0 + r.h * .13, r.y1 - r.h * .13)
    w.rect(m, "hayden_teal_dk", q.u0, q.u1, q.y0, q.y1, .004)
    K.trim(m, w, K.around(r, "ring"), [(-.05, .004), (-.03, .03), (0, .03)], "hayden_teal", closed=True)
    K.trim(m, w, K.around(q, "ring"), [(0, .004), (0, .03), (.03, .03), (.03, .004)] if near else [(0, .03), (.03, .03), (.03, .004)], "hayden_teal", closed=True)
    a, t, bar, bars = q.w / cells, q.h * .11, .022, []
    ys = [q.y0 + q.h * f for f in (.29, .71)]
    for y in ys:
        for i in range(cells):
            bars += [((q.u0 + a * (i + sx), y - t), (q.u0 + a * (i + 1 - sx), y + t)) for sx in (0, 1)]
        for u0, u1 in ((r.u0 + .05, q.u0 - .03), (q.u1 + .03, r.u1 - .05)):
            w.box(m, "hayden_teal", u0, u1, y - .013, y + .013, 0, .03, "fb" if near else "f")
    for i in range(1, cells):
        bars += [((q.u0 + a * i, y0), (q.u0 + a * i, y1)) for y0, y1 in ((q.y0, ys[0] - t), (ys[0] + t, ys[1] - t), (ys[1] + t, q.y1))]
    for p, q in bars:
        _strip(m, w, "hayden_teal", p, q, bar, .024)


def _strip(m, w, mat, p, q, width, o):
    """A flat bar between two points of the wall."""
    L = math.dist(p, q)
    if L > .01:
        x, y = (q[1] - p[1]) / L * width / 2, (p[0] - q[0]) / L * width / 2
        w.face(m, mat, [(p[0] - x, p[1] - y, o), (p[0] + x, p[1] + y, o), (q[0] + x, q[1] + y, o), (q[0] - x, q[1] - y, o)])


def _honeycomb(m, w, mat, o, bar, r, cells, rows, inside):
    """A grille of hexagons that stand on their points, `cells` across and `rows` (of two courses) up the
    Rect r, in flat bars. inside(u, y): whether a point is in the opening."""
    a, p = r.w / cells, r.h / rows
    s = p * .29                                                         # the upright side of a cell; the rest is its slopes
    t = p / 2 - s
    lines = []
    for k in range(2 * rows + 1):
        y, half = r.y0 + p * k / 2, k % 2 == 0
        us = [r.u0 + a * (i + .5) for i in range(cells)] if half else [r.u0 + a * i for i in range(cells + 1)]
        for u in us:
            if r.u0 + .01 < u < r.u1 - .01:
                lines.append(((u, max(r.y0, y - s / 2)), (u, min(r.y1, y + s / 2))))
            if k < 2 * rows:
                lines += [((u, y + s / 2), (u + sg * a / 2, y + s / 2 + t)) for sg in (-1, 1) if r.u0 - .01 < u + sg * a / 2 < r.u1 + .01]
    for p0, p1 in lines:
        if not inside(*p0) and not inside(*p1):
            continue
        if not inside(*p0):
            p0, p1 = p1, p0
        if not inside(*p1):                                             # cut off at the edge of the opening
            lo, hi = 0.0, 1.0
            for _ in range(8):
                mid = (lo + hi) / 2
                lo, hi = (mid, hi) if inside(p0[0] + (p1[0] - p0[0]) * mid, p0[1] + (p1[1] - p0[1]) * mid) else (lo, mid)
            p1 = (p0[0] + (p1[0] - p0[0]) * hi, p0[1] + (p1[1] - p0[1]) * hi)
        _strip(m, w, mat, p0, p1, bar, o)


def _low_window(mesh, ctx, v, rng, f, r, depth):
    """A low window of the ground storey, three lights in the steel of the tall ones, a row of small panes over them
    and one under them, under a flat stone head."""
    m, far = mesh.close, mesh.detail
    back = f
    if depth:
        back, _ = K.recess(mesh, f, r, depth, LIME, None, floor=TRIM)
    _pane(mesh, back, [(r.u0, r.y0), (r.u1, r.y0), (r.u1, r.y1), (r.u0, r.y1)], G.B_QUESTROM_BASE, *PLAIN_GLASS, rng.randrange(40), 0 if depth else .012)
    _room(ctx, v, rng, back.out(0 if depth else .012), K.Rect(r.u0 + .02, r.u1 - .02, r.y0 + .02, r.y1 - .02), 0)
    if not depth:
        K.trim(m, f, K.around(r), SURROUND_1, LIME, ends=False)
    K.sill(m, f, K.opening(r.u0, r.u1, r.y0, r.y1, .02), TRIM, h=.12, d=.09, ears=.12, effort=1)
    K.frame(m, back, STEEL, r, r.grow(-.06), .07, returns="i" if depth else "io")      # flush: its outer edge shows
    for t in MULLIONS[1:3]:
        x = r.u0 + r.w * t
        back.rect(far, STEEL, x - .03, x + .03, r.y0, r.y1, .05)
        back.box(m, STEEL, x - .028, x + .028, r.y0, r.y1, 0, .066, "flr")
    for y in (r.y0 + .5, r.y1 - .55):
        back.box(m, STEEL, r.u0, r.u1, y - .025, y + .025, 0, .06, "ftb")
    if depth:
        for t in (.145, .43, .57, .855):
            back.rect(m, STEEL, r.u0 + r.w * t - .008, r.u0 + r.w * t + .008, r.y0, r.y1, .024)


def _plain_stretch(mesh, ctx, d, rng, w, a, z):
    """The plain wall between two blocks: a wide glazed column between two columns of narrow windows."""
    m, c = mesh.close, (a + z) / 2
    top = SILL + 3 * LEVEL + LIGHT
    w.rect(mesh, LIME, a, z, -.2, d["y_arch"] + .1)
    r, low = K.Rect(c - 1.02, c + 1.02, SILL, top), K.Rect(c - 1, c + 1, *LOW)
    K.cut(mesh, ctx, w, [r, low])
    back, _ = K.recess(mesh, w, r, .25, LIME, None, floor=TRIM)
    _column(mesh, ctx, d["v"], rng, back, c, 1.02, 0, K.outline(r), True, K.outline(r))
    _low_window(mesh, ctx, d["v"], rng, w, low, .25)
    K.trim(m, w, K.around(r), ROLL_2, LIME, ends=False)
    for u in (c - 3.3, c + 3.3):
        for k, (y0, y1) in enumerate([LOW] + [(SILL + LEVEL * k, SILL + LEVEL * k + LIGHT) for k in range(4)]):
            _punched(mesh, ctx, d["v"], rng, w, u, .55, y0, y1, k, 2 if k == 0 else 1 if k < 3 else 0, STEEL, k < 2)
    w.box(mesh, TRIM, a, z, d["y_arch"] + .1, d["y_arch"] + .4, 0, .12, "ftb")


def _punched(mesh, ctx, v, rng, w, u, hw, y0, y1, floor, e, mat, far):
    """A window flush in plain stone; far: whether the detail tier has its surround."""
    r = K.opening(u - hw, u + hw, y0, y1, frame=.05)
    w = w.out(.015)
    sheet = (G.B_BLUEGLASS, (10, 42), CLEAR[1]) if floor else (G.B_QUESTROM_BASE, (66, 88), PLAIN_GLASS[1])
    _pane(mesh, w, [(u - hw, y0), (u + hw, y0), (u + hw, y1), (u - hw, y1)], *sheet, rng.randrange(40))
    _room(ctx, v, rng, w, r, floor)
    _casement(mesh if far else _Tier(mesh.close), mesh.close, w, r, mat, e, .24 if y1 - y0 > 2 else None, bars=(1, 2))


def _upper(mesh, ctx, d, rng, w, mids, front, z=None):
    """The wall over the arched bays: a blank frieze, a plain attic with a small window a bay, the parapet."""
    m, y, z = mesh.close, d["y_arch"] + .1, z or w.L
    w.rect(mesh, LIME, 0, z, y, d["y_roof"])
    if z > w.L:                             # and the narrow gap to the neighbour, up to the coping
        w.box(mesh, LIME, w.L - .02, z, -.2, d["y_top"], -.3, .0, "fr")
    for c in mids:
        _punched(mesh, ctx, d["v"], rng, w, c, .7, d["y_frieze"] + .9, d["y_frieze"] + 2.4, 5, 0, STEEL, False)
        if front:                                                       # blank panels in the frieze
            q = K.Rect(c - 1.3, c + 1.3, 19.02, 19.82)
            K.frame(m, w, LIME, q, q.grow(-.08), .035, returns="io")
    y = d["y_frieze"]
    K.sweep(m, w, [(0, y - .14), (.03, y - .14), (.03, y - .1), (.12, y - .02), (.14, y)], LIME)
    y = d["y_top"] - .3
    K.sweep(m, w, [(0, y - .2), (.03, y - .2), (.03, y - .15), (.07, y - .08), (.13, y - .03), (.13, y)], LIME)


def _portals(mesh, ctx, f):
    """The three main doorways, deep pointed openings in rings of plain voussoirs, and the buttresses
    beside and between them."""
    m = mesh.close
    a, z = HAYDEN_DOORS[0] - 1.65, HAYDEN_DOORS[-1] + 1.65
    at = [a + 3.3 * k for k in range(4)]
    for c in HAYDEN_DOORS:
        _portal(mesh, ctx, f, c)
    for u in at:
        _buttress(mesh, f, u, u in at[1:3])
    _landing(mesh, f, a - .1, z + .1, at, start=BUTTRESS + .13)
    p = f.out(BUTTRESS)
    for u in at[1:3]:
        _lamp(m, ctx, p, u)
    K.numerals(m, p, z, 1.95, "685", h=.16, mat="kit_bronze", o=.012, effort=2)


def _portal(mesh, ctx, f, c, half=1.1, rise=1.35, depth=.7, splay=.1):
    m = mesh.close
    spr, n = FOOT + LEAF + .075, _sides(half, rise, .08)
    hole = _coarse(c, half, FOOT, spr, rise)
    K.cut(mesh, ctx, f, [hole])
    back = _opening(mesh, f, hole, depth, "blk_granite", splay)
    _soffit(m, f, c, half, spr, rise, depth, n, splay)
    _arch_joints(m, f, c, half, spr, rise, [(-splay, -depth), (0, 0)], n, (.01, .2, .4, .6, .8))          # with those of the ring on the face
    g, up = half - splay, rise - splay * 1.3
    _hall(mesh, ctx, back, c, g + .02, spr, up + .03)
    frame = K.door_bank(_Without(m, "glass_dark"), back, c, "2", FOOT, .91, LEAF, transom=0, style="entrance", mat=BRONZE, metal="kit_brass", handle="pull", effort=2)
    _cheeks(m, back, frame, c - g, c + g, spr, BRONZE)
    arch = K.arch_points("pointed", c - g, c + g, spr, up, n)
    K.trim(m, back, arch, [(-.13, .006), (-.13, .06), (-.09, .09), (-.05, .09), (-.05, .12), (.05, .12)], BRONZE, ends=False)
    back.box(m, BRONZE, c - g, c + g, spr - .05, spr + .07, 0, .13, "ftb")
    inner = K.arch_points("pointed", c - g + .12, c + g - .12, spr, up - .16, n)
    _honeycomb(m, back, BRONZE, .05, .028, K.Rect(c - .96, c + .96, spr + .06, spr + .06 + 1.44), 8, 3,
               lambda u, y: abs(u - c) < g - .12 and y < _under(inner, u))
    ring = K.arch_points("pointed", c - half, c + half, spr, rise, n)       # the voussoirs: their face, a line round them, joints
    K.trim(m, f, ring, [(-.001, -.01), (-.001, .012), (.38, .012), (.38, 0)], K.laid(LIME), ends=False)
    K.trim(m, f, ring, [(.375, .0145), (.381, .0145)], "cas_joint", ends=False)
    _arch_joints(m, f, c, half, spr, rise, [(0, .0125), (.38, .0125)], n, (.01, .2, .4, .6, .8))
    far = mesh.detail
    for x in (-g, -.05, g - .1):
        back.rect(far, BRONZE, c + x, c + x + .1, FOOT, spr, .05)
    back.rect(far, BRONZE, c - g, c + g, FOOT, FOOT + .28, .046)
    back.rect(far, BRONZE, c - g, c + g, spr - .1, spr + .06, .052)
    K.trim(far, back, K.arch_points("pointed", c - g, c + g, spr, up, 5), [(-.1, .05), (.01, .05)], BRONZE, ends=False)


def _buttress(mesh, f, u, lamp):
    """A slender buttress between two doorways: two shafts under small caps either side of sunk panels, a
    narrower stage with a pointed cap over them."""
    m, B, top = mesh.close, BUTTRESS, 5.4
    f.box(mesh, LIME, u - .45, u + .45, -.2, top, 0, B, "flr")
    t = K.Wall(f.a, f.b, tops=True)
    t.bracket(mesh, TRIM, [(0, top), (B, top), (.24, top + .3), (0, top + .3)], u - .45, u + .45)
    f.box(mesh, LIME, u - .2, u + .2, top, 6.35, 0, B - .06, "flr")
    cap, tip = [[(u - h, y, 0), (u - h, y, o), (u + h, y, o), (u + h, y, 0)] for h, y, o in ((.24, 6.35, B - .02), (.1, 7.0, .16))]
    for k in range(3):
        t.face(mesh, TRIM, [cap[k], cap[k + 1], tip[k + 1], tip[k]])
    t.face(mesh, TRIM, tip)
    K.sweep(m, f.returns(u - .45, u + .45, B), [(.07, -.2), (.07, .9), (.045, .94), (.045, .99), (0, 1.06)], TRIM, ends=False)
    p = f.out(B)
    for s in (-1, 1):
        x = u + s * .335
        line = [(x - .115, 0), (x - .06, .07), (x + .06, .07), (x + .115, 0)]
        p.plan(m, LIME, line, 1.0, top - .1, top=False, bottom=False)
        plan = [p.at(*q) for q in line]
        for y in (2.75, top - .16):                                     # a ring half way up, a moulded cap
            K.sweep(m, plan, [(0, y), (.025, y + .03), (.025, y + .09), (0, y + .13)], LIME, ends=False)
        q = [(x - .13, top - .03, -.02), (x - .07, top - .03, .09), (x + .07, top - .03, .09), (x + .13, top - .03, -.02)]
        for g, h in zip(q, q[1:]):
            t.out(B).face(m, LIME, [g, h, (x, top + .62, -.04)])
        t.out(B).face(m, LIME, [q[3], q[0], (x, top + .62, -.04)])
        K.sweep(m, plan, [(.0, top - .1), (.02, top - .07), (.02, top - .03)], LIME, ends=False)
    pro = [(-.03, .002), (0, .03), (.03, .03), (.045, 0)]
    for y0, y1 in ((3.05, 4.55),) if lamp else ((1.25, 1.75), (3.05, 4.55)) if u > 50 else ((1.25, 2.4), (3.05, 4.55)):
        K.trim(m, p, _pointed(u, .13, y0, y1, .3 if y1 > 2 else .2, 4), pro, LIME, closed=True)
    K.sweep(m, f.returns(u - .2, u + .2, B - .06), [(0, 6.1), (.03, 6.14), (.03, 6.22), (0, 6.25)], LIME, ends=False)


def _ramp_door(mesh, ctx, f, c):
    """The step-free way in from the car park at the rear, up a ramp along the wall."""
    m = mesh.close
    _doorway(mesh, ctx, f, c, 1.0, 1.4, .4, metal=BRONZE)
    t = K.Wall(f.a, f.b, tops=True)
    a, z, foot = c - 1.4, c + 1.5, c - 5.8
    t.box(mesh, "trim_concrete", a, z, -.1, FOOT, 0, 1.6, "frt")
    t.face(mesh, "trim_concrete", [(foot, 0, 1.6), (a, FOOT, 1.6), (a, FOOT, 0), (foot, 0, 0)])
    t.face(mesh, "trim_concrete", [(foot, -.1, 1.6), (a, -.1, 1.6), (a, FOOT, 1.6), (foot, 0, 1.6)])
    _rail(mesh, f, [(foot, 0, 1.52), (a, FOOT, 1.52), (z - .08, FOOT, 1.52), (z - .08, FOOT, .15)])
    for u in (c - 1.5, c + 1.5):
        _lamp(m, ctx, f, u)
    K.bell_push(m, f, c + 1.35, 1.35, "kit_black", "reader")


# What the auditorium's walls carry, plain and generic (ESTIMATE), by the number of the wall in its outline
# and in bays along it: rain pipes; air grilles (place, half width, foot, top); floodlights.
HALL_SERVICES = {0: ((2.5,), ((.5, .6, 2.3, 3.2),), (1.5,)),
                 2: ((.2,), (), (1.0,)),
                 3: ((.35, 2.65), ((1.5, 1.0, 8.6, 10.2),), (1.0, 2.0)),
                 8: ((1.5,), ((.5, .5, 2.6, 3.1),), ()),
                 10: ((.5,), ((1.5, .6, 2.3, 3.2), (2.5, .6, 2.3, 3.2)), (2.0,))}


def _hall_walls(mesh, ctx, d):
    """The auditorium's plain walls: the feet of the piers, the base course's moulding, services. Where a
    long wall's corner pier meets a short wall that has none, the pier is carried round the corner."""
    m, edges, deep, half = mesh.close, d["hall"], .24, .45
    cap = G.HAYDEN_HALL_TOP - 2.0                                       # the top of the piers, as in hayden_hall()
    for e in edges:
        if e["party"] or e["shared"]:
            continue
        w, piers = _wall(e), []
        n = max(1, round(w.L / G.HAYDEN_HALL_PITCH))
        if w.L >= .55 * G.HAYDEN_HALL_PITCH:
            piers = [(max(0, w.L * k / n - half), min(w.L, w.L * k / n + half)) for k in range(n + 1)]
        else:
            t = K.Wall(w.a, w.b, tops=True)
            for here, u0, u1, a, z in ((any(_turns(edges, x) is e for x in edges), 0, half, -deep, half), (_turns(edges, e), w.L - half, w.L, w.L - half, w.L + deep)):
                if here:
                    piers.append((u0, u1))
                    t.box(mesh, LIME, a, z, -.2, cap - .35, 0, deep, "flr")
                    t.bracket(mesh, TRIM, [(deep, cap - .35), (0, cap)], a, z)
        # splayed feet of the piers, the base course's moulding between them
        _feet(m, edges, e, w, piers, deep, half, [(.08, -.1), (.08, .6), (.05, .64), (.05, .7), (0, .8)])
        for u0, u1 in w.spans(piers):
            K.sweep(m, w.part(u0, u1), [(.14, .8), (.165, .82), (.165, .855), (.11, .912), (0, .93)], TRIM, ends=False)
        pipes, grilles, floods = HALL_SERVICES.get(e["i"], ((), (), ()))
        for k in pipes:
            K.downspout(m, w, w.L / n * k, 14.6, foot=.9, mat="kit_lead", hopper=True, over=[(13.8, 14.2, .17)], effort=1)
        for k, hw, y0, y1 in grilles:
            K.louvre(m, w, K.Rect(w.L / n * k - hw, w.L / n * k + hw, y0, y1), mat="kit_steel", pitch=.12)
        for k in floods:
            _flood(m, ctx, w.out(deep) if k == int(k) else w, w.L / n * k, 3.9)
        if e["i"] == 3:
            K.hose_bib(m, w.out(.14), w.L / n * 1.8, .55)


# ---- Stone Science ---------------------------------------------------------------------------------

STONE_DOOR = 2                    # bay of the front, from the west: a mapped footway ends on its middle
STONE_BARS = (.298, .683)         # the painted transoms, as fractions of a window's height


def _stone(mesh, b, ctx):
    m = mesh.close
    d = ctx.stone_walls
    edges, bays, ysl, (pw, pd) = d["edges"], d["bays"], d["ysl"], d["pier"]
    faces = K.painted(mesh, ctx)
    # 0 the front, 1 the east flank, 2 the alley behind, 3 the yard, 4 the slot against Hayden
    for e in edges:
        nb, i = bays.get(id(e), 0), e["i"]
        if not nb or i > 4:
            continue
        w, front = _wall(e), i == 0
        f = next(f for f in faces if math.dist(f.w.a, w.a) < .02 and math.dist(f.w.b, w.b) < .02)
        bw = w.L / nb
        door = STONE_DOOR if front else -1
        for s in f.storeys:
            if s.band != G.B_LIME_STRIP or s.y0 >= ysl[3 if i < 4 else 2] - .1:
                continue
            low = s.y0 < 1
            for r in s.windows:
                if low and int(r.u / bw) == door:
                    continue
                bars, back = STONE_BARS, None
                s.masonry(m, r.opening.u0 - .13, r.opening.u1 + .13, r.opening.y1 + .1, s.y1, .012)        # over the dark strip painted there
                K.clear_lit(ctx, w, K.Rect(r.u0 - .3, r.u1 + .3, r.y1 + .02, s.y1 + .02))
                if low:                                             # its foot is on the base course, not behind it
                    op, y0 = r.opening, 1.0
                    bars = [(r.y0 + r.h * t - y0) / (r.y1 - y0) for t in bars]
                    r = K.Rect(r.u0, r.u1, y0, r.y1, .045, .045)
                    w.bracket(m, TRIM, [(.14, .88), (.17, .9), (.17, .935), (.0, .975)], op.u0 - .15, op.u1 + .15)
                    if i < 2:                                       # on the street and the flank in a real hole
                        K.cut(mesh, ctx, w, [r.opening])
                        back = _sunk(mesh, ctx, w, r, G.B_QUESTROM_BASE, (66, 88), PLAIN_GLASS[1], 5 * i + int(r.u / bw))
                _casement(mesh if i < 2 else _Tier(m), m, w, r, STO, (2 if low or s.y0 < 5 else 1) if front else (1 if s.y0 < 6 else 0), bars[1], None if low else LIME, (1, 1), back=back)
                if front or s.y0 < 6:
                    K.muntins(m, back or w, r, [], [r.y0 + r.h * bars[0]], STO, .02, .026, 1)
        for k in range(nb):
            _library_light(mesh, ctx, d, w, (k + .5) * bw, bw / 2 - pw / 2, front, b, k, i > 1)
        piers = [(max(0, w.L * k / nb - pw / 2), min(w.L, w.L * k / nb + pw / 2)) for k in range(nb + 1)]
        _feet(m, edges, e, w, piers, pd, pw / 2, [(.09, -.1), (.09, .5), (.05, .56), (.05, .62), (0, .74)], 2.01)
        for u0, u1 in piers if i < 2 else ():       # chamfered arrises
            u0, u1 = -pd if i and u0 == 0 else u0, w.L + pd if u1 == w.L else u1                        # the corner piers from edge to edge
            w.plan(m, LIME, [(u0 + .1, pd), (u0 + .14, pd + .035), (u1 - .14, pd + .035), (u1 - .1, pd)], .74, ysl[4] + 2)
        if front:
            _stone_front(mesh, ctx, d, w, (door + .5) * bw, bw)
            _roof(mesh.detail, w, d["y_roof"], (6, 9), ((15, 12), (8, 24)), ((13, 19),))
            _stone_services(m, ctx, w, i, bw, pd, d["y_roof"])
            continue
        for k in range(nb):                                         # the base course's moulding between them
            K.sweep(m, w.part(bw * k + pw / 2, bw * (k + 1) - pw / 2), [(.14, .8), (.165, .82), (.165, .855), (.11, .912), (0, .93)], TRIM, ends=False)
        if i < 4:
            _stone_services(m, ctx, w, i, bw, pd, d["y_roof"])


def _stone_services(m, ctx, w, i, bw, pd, y):
    """Plain generic services (ESTIMATE), low on the base course or on the faces of the piers: i, the wall
    as in _stone(); y, the height of the course under the parapet."""
    base, face = w.out(.14), w.out(pd)
    for k in ((4,), (2, 9), (5, 10), (1, 3))[i]:                    # basement air
        K.louvre(m, base, K.Rect(bw * (k + .5) - .5, bw * (k + .5) + .5, .2, .66), mat="kit_steel", pitch=.08)
    for k in ((), (3, 10), (2, 7, 12), (1, 4))[i]:                  # lamps over the flank, the alley and the yard
        _flood(m, ctx, face, bw * k, 3.5)
    if i < 3:
        K.hose_bib(m, base, bw * (.5, 6.5, 3.5)[i], .55)
    if i == 1:
        K.sprinkler_connection(m, base, bw * 11.5, .5)
        K.alarm_bell(m, face, bw * 11, 2.9)
    if i == 2:                                                      # rain pipes down the plain piers of the back
        for k in (4, 9):
            K.downspout(m, face, bw * k, y - .72, foot=.8, mat="kit_lead", hopper=True, effort=1)
    if i == 3:                                                      # and the meter, its cabinet and their pipe
        u = bw * 2
        K.electric_meter(m, face, u - .3, 1.6, rise=0)
        K.cabinet(m, face, u - .05, u + .45, .95, 1.85, d=.16)
        K.conduit(m, face, [(u - .3, 1.82), (u - .3, 2.3), (u + .2, 2.3), (u + .2, 1.85)], mat="kit_grey", r=.02, off=.05)
        K.conduit(m, face, [(u + .2, 2.3), (u + .2, 4.6)], mat="kit_grey", r=.02, off=.05, box_at_end=True)


def _stone_front(mesh, ctx, d, w, c, bw):
    """The entrance bay of the front, its string course and coping."""
    m, ysl, (pw, pd) = mesh.close, d["ysl"], d["pier"]
    half = .97
    K.clear_lit(ctx, w, K.Rect(c - 1.1, c + 1.1, -1, ysl[1]))
    w.rect(mesh, LIME, c - bw / 2 + pw / 2, c + bw / 2 - pw / 2, -.2, ysl[1] - .05, .02)
    _plinth(mesh, m, w, w.spans([(c - half, c + half)]))
    K.cut(mesh, ctx, w, [_coarse(c, half, FOOT, FOOT + LEAF + .075, 1.2)])            # the painted wall behind the stone
    _doorway(mesh, ctx, w.out(.02), c, half, 1.2, .4)
    _landing(mesh, w, c - 1.1, c + 1.1, (c - 1.02, c + 1.02))
    K.sweep(m, w.out(.2), [(0, ysl[1] - .19), (.0, ysl[1] - .05)], LIME)
    y = d["y_top"] - .3
    K.sweep(m, w, [(0, y - .16), (.03, y - .16), (.07, y - .08), (.13, y - .03), (.13, y)], LIME)
    p = w.out(pd + .035)
    K.numerals(m, p, c + bw / 2, 1.95, "675", h=.18, mat="kit_bronze", o=.012, effort=2)
    K.bell_push(m, p, c + bw / 2 - .3, 1.2, "kit_black", "reader")
    for sg in (-1, 1):
        _lamp(m, ctx, p, c + sg * bw / 2, 2.55)


def _library_light(mesh, ctx, d, w, c, hr, front, b, k, plain):
    """The tall window of the library storey: one pane from its sill up into the arch of the bay.
    plain: at the back, where only the close tier has its frame."""
    m, far = mesh.close, mesh.detail
    y0, spr = d["ysl"][3] + .55, d["spring"]
    half = hr - .2 if front else min(hr - .12, .62)
    rise, n = d["apex"] - spr - .3, 4 if plain else 6
    K.clear_lit(ctx, w, K.Rect(c - hr, c + hr, d["ysl"][3] - .1, 99))
    g, rng = w.out(.045), K.rng(b, f"lib{w.a[0]:.0f}{k}")
    head = _pointed(c, half, y0, spr, rise, n)
    p = w.out(.2 if front else .03)                                 # the stone round it; on the front the glass lies in a real hole
    p.rect(mesh, LIME, c - hr, c + hr, d["ysl"][3], d["y_roof"] - .4)
    if front:
        p.box(mesh, LIME, c - hr, c + hr, d["ysl"][3], d["y_roof"] - .4, -.2, 0, "b")
        K.cut(mesh, ctx, p, [head])
        K.recess(mesh, p, K.Rect(c - half, c + half, y0, spr), .155, LIME, None, "pointed", rise, floor=TRIM, n=n)
    _pane(mesh, g, head, G.B_BLUEGLASS, *CLEAR, rng.randrange(40))
    side = head[1:] + head[:1]
    rows = [y0 + (spr - y0) * t for t in (.33, .66)]
    us = (c - half / 3, c + half / 3) if front else (c,)
    if not plain:
        for u in us:
            g.rect(far, STO, u - .03, u + .03, y0, spr + rise * (.7 if front else .85), .03)
        for y in rows + [spr]:
            g.rect(far, STO, c - half, c + half, y - .03, y + .03, .032)
        K.trim(far, p, side, [(0, .05), (.12, .05), (.12, 0)] if front else [(-.03, .045), (.0, .11), (.12, .11)], LIME, ends=False)
        p.box(far, LIME, c - half - .14, c + half + .14, y0 - .14, y0, 0, .13, "fb")
    e = 2 if front else 0
    K.trim(m, g, head, [(-.055, .006), (-.055, .06), (.004, .06)] if front else [(-.055, .06), (.004, .06)], STO, closed=True)
    for u in us:
        _bar(m, g, STO, u - .028, u + .028, y0, spr + rise * (.7 if front else .85), .055, e)
    for y in rows + [spr]:
        _bar(m, g, STO, c - half, c + half, y - .028, y + .028, .05, e)
    K.trim(m, p, side, [(0, 0), (0, .03), (.03, .065), (.08, .065), (.13, .03), (.13, 0)] if front else [(-.004, .015), (.0, .115), (.13, .115), (.13, 0)], LIME, ends=False)
    K.sill(m, p, K.opening(c - half, c + half, y0, spr, .02), LIME, h=.14, d=.16, ears=.14, effort=1 if front else 0)
    plan = G._floor_plan(ctx, d["v"], 3)
    if plan and plan[0] and rng.random() > .1:
        hw = half - (.01 if front else .045)            # the stone hides its corners, or it ends where the frame still does
        K.glow(ctx, g, K.Rect(c - hw, c + hw, y0 + .02, spr + rise * (1 if front else .3)), o=.006, mat="lit_neutral", on=plan[1], off=plan[2])
