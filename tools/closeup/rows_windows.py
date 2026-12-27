"""Windows of the row houses: sashes, casings, sills and heads, bays and bows, shutters, balconies.

All the row houses share this module; doors and basements are rows_entrances', cornices, gables, rears'
pipes and porches rows_roofline's. The generator (ord_row_front, ord_bow) paints the walls and leaves
three things to read: v.ord["front_walls"] (the flat pieces of the street front), v.ord["bays_built"] (its
bays and bows) and the lists SHUTTERS and BALCONIES below. Everything above the basement that stands round a
painted window is drawn here, with a plain copy on the detail tier for the distance.

What is known of these houses is little: a published list of architects and styles, and photographs in the
city's study report that were looked at (ROWS_KNOWN in the generator). Which house has which head, sash,
shutter or balcony is otherwise seeded per house, after its style; none of it is a surveyed fact.
"""
from . import kit as K

G = None


def _span(kind, *parts):
    """Ids "kind/n" from numbers and (first, last) runs."""
    return {f"{kind}/{n}" for p in parts for n in (range(p[0], p[1] + 1) if isinstance(p, tuple) else (p,))}


BUILDINGS = _span(
    "relation", (9679543, 9679576), 9679640, (9679643, 9679662), (9685864, 9685877), (9685881, 9685888), (9685890, 9685912), 9685915, 9685916,
    9685917, 9685926, 9685927, 9685928, 9685930, 9685931, (9685943, 9685953), (9685955, 9685971), (9685973, 9685994), (9685996, 9686031), (9712504, 9712507), 9712512, 9712513, 9712517,
    9712519, (9712521, 9712525), (9811331, 9811333), 11268507) | _span(
    "way", 29627896, 29629081, 29635323, 29650727, 29650729, 29680758, 29680872, 29745294, 29786702, 29793868, 29802915, 29829063, 29904193,
    228160352, 300854780, 316156070, 485214630, 495570628, 697017063, 697017309, 822626748, 825276174, 825276176, 825276180, 825276182,
    825276184, 836247399, 871988068, 1006629898, 1006629899, 1119478979, 1189253159, 1189253161, 1189253166, 1189270381, 1189270382, 1189270383,
    1189420778, 1189420779, 1189420780, 1189420781, 1189420782, 1189420783, 1189420784, 1235203386, 1237917174, 1258740884, 1258740885, 1258740886,
    1258740887, 1258740892, 1258740893, 1258740894, 1258740895, 1258740896,
    1235203387, 1258740883, 1258740891, 29513109, 722271645)

# two houses inside the rows whose sides and rears another module does (generic_roofs, generic_walls): only their fronts
FRONT_ONLY = {"relation/9679566", "relation/9679571"}

# houses whose detail tier has no room for copies of their rear lintels (see _far): from beyond the close tier's
# reach the painted pale ones show there
THRIFT = _span("relation", (9679659, 9679661), 9685974, 9685996) | _span("way", 697017309, 871988068, 1258740896)

PLAIN = {
    "rows_sash_brown": (58, 50, 44),      # the sash painted on the brownstone band
    "rows_sash_white": (226, 222, 212),   # the sash painted on the brick bands
}

PLATE, LAP = .007, .010      # m: how far the far copies of lintels and sills, and the strips that hide them close by, stand off the wall
UPPER = 8.6        # m: street windows whose sill is above this are drawn plain (_upper)

SHUTTERS = []      # (plan point under the window's middle, floor of the storey, material) from rows_shutters()
BALCONIES = []     # what rows_balcony() was called with, bar the mesh

# sashes per idiom: ((columns, rows) of the upper sash, of the lower one). The painted windows have a bar up the
# middle, so every choice has an even number of columns; None is two over two, as painted.
SASHES = {
    "italianate": (None, None, ((2, 2), (2, 1))),
    "federal": (((4, 2), (4, 2)), ((2, 2), (2, 2)), ((4, 2), (2, 1))),
    "classical": (None, ((4, 2), (2, 1))),
    "queen": (((4, 3), (2, 1)), None, ((4, 2), (2, 1))),
    "jacobethan": (((4, 2), (4, 2)), ((4, 3), (2, 1))),
    "terrace": (None, ((2, 2), (2, 1))),
}
# window heads per idiom (see _head): what the seed picks from
HEADS = {
    "italianate": ("cap", "bracketed", "cap", "segmental"),
    "federal": ("key", "brick_key", "key"),
    "classical": ("key", "cap", "pediment"),
    "queen": ("splayed", "segmental", "lintel", "brick_splayed"),
    "jacobethan": ("label", "label", "brick_splayed"),
    "terrace": ("brick_splayed", "lintel", "soldier"),
}


def _near(p, q, d=0.05):
    return abs(p[0] - q[0]) < d and abs(p[1] - q[1]) < d


def _dot(a, b):
    return a[0] * b[0] + a[1] * b[1]


def design(b, v):
    """The house's own choices, the same for all its windows."""
    o = v.ord
    rs = o.get("rows") or {}
    known = G.ROWS_KNOWN.get(b.ref) or {}
    r = K.rng(b, "rows_windows")
    idiom = rs.get("idiom") or ("terrace" if o.get("shop") else "italianate")
    d = {"idiom": idiom, "trim": G.row_trim_mat(v, o.get("pat")), "known": known, "base": bool(rs.get("base")), "cream": known.get("cream"), "course": rs.get("course")}
    group = known if known.get("left") else None                    # rows built as one design: one choice for all
    pick = (lambda opts: opts[0]) if group else (lambda opts: opts[r.randrange(len(opts))])
    d["lights"], d["head"] = pick(SASHES[idiom]), pick(HEADS[idiom])
    if b.ref in G.ROWS_FEDERAL_BOW:                                 # 59 and 61: brick flat arches with a pale keystone (looked at, study report p.53)
        d["head"], d["lights"] = "brick_key", SASHES["federal"][0]
    if known.get("idiom") == "queen" and known.get("bow"):          # 15 to 19: brownstone lintels (looked at, p.54); 39 to 45: the same, as a choice
        d["head"] = "lintel"
    stone = v.style != "rowbrick"
    if stone and d["head"].startswith("brick") or stone and d["head"] == "soldier":
        d["head"] = "splayed"
    d["corbels"] = r.random() < {"italianate": 0.6, "classical": 0.4}.get(idiom, 0.0)      # little blocks under the sills
    d["bay_course"] = group is not None or known.get("bow") or r.random() < (0.85 if idiom in ("queen", "classical", "jacobethan") else 0.5)
    r.random()
    d["panel"] = "stone" if stone or d["trim"] == "row_trim_brown" or known.get("left") or r.random() < {"classical": .6, "federal": .5}.get(idiom, .25) else "brick"
    d["rear_head"] = "flat" if stone or r.random() < 0.45 else "segmental" if r.random() < 0.6 else "brick_splayed"
    if d["cream"]:
        d["head"], d["panel"] = "lintel", "brick"
    d["rng"] = r
    return d


# ---- one window ------------------------------------------------------------------------------------

def _head(c, w, s, r, d, kind, e, ears=0.1, parlour=False):
    """The head over one window in one of the styles of HEADS."""
    trim = d["trim"]
    if kind == "cap":
        K.head(c, w, r, "cap", trim, .2, .07, ears, effort=e)
    elif kind == "bracketed":
        K.head(c, w, r, "cap", trim, .2, .1, ears + .03, effort=e)
        if parlour:                                                # the lintel stands on two small consoles beside the casing
            op = r.opening
            for u in (op.u0 - ears + .02, op.u1 + ears - .02):
                K.console(c, w, u, op.y1 + .002, trim, .3, .085, .085, effort=min(e, 1))
    elif kind == "key":
        K.head(c, w, r, "key", trim, .26, .06, ears, key=trim, effort=e)
    elif kind == "brick_key":
        K.head(c, w, r, "key", s.brick(), .27, .04, ears, key=trim, effort=e)
    elif kind == "brick_splayed":
        K.head(c, w, r, "splayed", s.brick(), .27, .035, ears, effort=e)
    elif kind == "splayed":
        K.head(c, w, r, "splayed", trim, .26, .05, ears, effort=e)
    elif kind == "soldier":
        K.head(c, w, r, "soldier", s.brick(), .21, .03, ears, effort=e)
    elif kind == "segmental":
        K.head(c, w, r, "segmental", s.brick(), .2, .035, ears, rise=.1, fill=d["sash"], effort=e)
    elif kind == "pediment" and parlour:
        K.head(c, w, r, "pediment", trim, .2, .09, ears + .02, rise=.17, effort=e)
    elif kind == "label":                                          # a flat lintel under a label mould with short drops
        K.head(c, w, r, "flat", trim, .2, .04, ears, effort=e)
        op = r.opening
        K.mould(c, w, op.u0 - ears - .005, op.u1 + ears + .005, op.y1 + .2, "square", mat=trim, legs=.42 if e else .2, stops="block" if e == 2 else None, effort=min(e, 1))
    else:                                                          # "lintel", and the plainer upper floors of the rest
        K.head(c, w, r, "flat", trim, .23, .065, ears, effort=e)


def _bare(r):
    """The window r without its storey, so that the kit hides nothing painted round it."""
    return K.Rect(r.u0, r.u1, r.y0, r.y1, r.fx, r.fy, r.band, r.bay, r.lites)


def _hide_sill(c, s, r, under, d):
    """Hang the plain wall over the sill painted at r and the shadow it casts, down to the last dark row."""
    found = s._stones(r) if "sill" not in d["masked"] else None
    if found and found[1] >= 1:
        _, down, row, a, b, q, op = found
        if q.y0 - down * row < op.y0 - under - .004:
            s.masonry(c, a, b, q.y0 - (down + 1.6) * row, op.y0 - under + .01)


def _sill(c, w, s, r, d, e, corbels=False, trim=None, ears=0.06):
    trim = trim or d["trim"]
    h = max(.11, r.opening.y0 - r.painted.y0 + .012)
    if not d["bare"]:
        _hide_sill(c, s, r, h, d)
    K.sill(c, w, _bare(r), trim, h, .075, ears, effort=e)
    if corbels:
        op = r.opening
        for u in (op.u0 + .06, op.u1 - .06):
            w.bracket(c, trim, [(0, op.y0 - .25), (.045, op.y0 - .2), (.06, op.y0 - .11)], u - .045, u + .045)


def _sash(c, w, s, r, d, e, up=0.0):
    """Casing and double-hung sash in the colour painted behind them."""
    # (in the cheek of a bay the light stands close to the corner: seen from in front, a casing of full depth
    # there shows as a thin pale line down the corner)
    K.casing(c, w, r, d["sash"], proud=.05 if r.w >= .62 and w.L > 1.5 else .014, effort=e)
    lights = d["lights"]
    if s.band in (G.B_BROWNSTONE, ):
        lights = (1, 1)
    elif r.w < .62 or e == 0:                                      # the narrow lights of a bay's cheeks
        lights = None
    K.hung(c, w, r, d["sash"], lights, up=up, effort=e)


def _arched(c, w, s, r, d, e, up=0.0, trim=None, key=True):
    """A window of the arched band: casing and sashes in its square light, the fan and the ring over them."""
    K.casing(c, w, r, d["sash"], sides="rl", effort=e)
    K.hung(c, w, r, d["sash"], None, up=up, effort=e)
    _fan(c, w, s, r, d, e, trim, key)


def _fan(c, w, s, r, d, e, trim=None, key=True):
    """What stands over the square light of the arched band: the fan and its ring are painted there, 27 of 128
    columns to each side and 12.7 of 64 rows high; transom bar, frame, glazing bars, ring and keystone stand on them."""
    row, col = (s.y1 - s.y0) / 64, r.w / 54
    hw, y, rise = 27 * col, s.y1 - 22 * row, 12.7 * row
    sash, trim = d["sash"], trim or d["trim"]
    w.box(c, sash, r.u0, r.u1, r.y1 - .01, y + .3 * row, 0, .045, "fb" if e else "f")           # the transom bar at the springing
    if e:
        p = K.arch_points("elliptic", r.u - hw, r.u + hw, y, rise, 10 if e == 2 else 8)
        K.trim(c, w, p, [(-.035, .008), (-.035, .036), (.012, .045)] if e == 2 else [(-.035, .036), (.012, .045)], sash, ends=False)
        hub = K.arch_points("elliptic", r.u - 4.5 * col, r.u + 4.5 * col, y, 2.1 * row, 6)
        K.trim(c, w, hub, [(-.011, .03), (.014, .03)], sash, ends=False)
        for k in range(1, 6):
            a = K.math.pi * k / 6
            ca, sa = K.math.cos(a), K.math.sin(a)
            q0, q1 = (r.u + 4.5 * col * ca, y + 2.1 * row * sa), (r.u + (hw - .02) * ca, y + (rise - .02) * sa)
            t = K._unit((q1[0] - q0[0], q1[1] - q0[1], 0))
            w.face(c, sash, [(q0[0] + t[1] * .012, q0[1] - t[0] * .012, .028), (q1[0] + t[1] * .012, q1[1] - t[0] * .012, .028),
                             (q1[0] - t[1] * .012, q1[1] + t[0] * .012, .028), (q0[0] - t[1] * .012, q0[1] + t[0] * .012, .028)])
    if e or s.y0 < 9:
        K.arch(c, w, r.u - hw - .012, r.u + hw + .012, y, "elliptic", trim, rise=rise + .012, ring=max(.14, 3.2 * row) + (.07 if trim != "trim_stone" else 0), d=.05, key=trim if key else None, effort=e)      # brick covers the painted stone, from the side too


def _same_stone(s, d):
    """Are the lintel and the sill painted on this storey the colour of the house's trim?"""
    return {G.B_BRICK: "trim_stone", G.B_BROWNSTONE: "row_trim_brown", G.B_CAS_1: "row_trim_lime"}.get(s.band) == d["trim"]


def _far(c, far, s, r, d, kind):
    """A painted lintel or sill of another colour than the real one shows beyond the close tier's reach, and from
    there the house would change its colours. A plate of the right stone as large as the painted one lies over it
    on the detail tier; close by, a strip of the wall hides both. d["masked"]: what is dealt with here."""
    found = s._stones(r)
    if not found or not far:
        return
    up, down, row, a, b, q, op = found
    same, brick = _same_stone(s, d), kind in ("brick_key", "brick_splayed", "soldier", "segmental")
    ear, over = _painted_ear(s, r)
    a0, b0 = max(0.0, a - .035), min(s.w.L, b + .035)              # the strips reach further: seen from the side, what lies 1 cm behind their ends would show
    if up >= 1 and (brick or not same):
        s.w.rect(far, s.brick() if brick else d["trim"], max(a + .004, op.u0 - over), min(b - .004, op.u1 + over), q.y1, q.y1 + (up + .3) * row, PLATE)
        s.masonry(c, a0, b0, q.y1 - .002, q.y1 + (up + .6) * row, LAP)
        d["masked"] += "head "
    if down >= 1 and not same:
        s.w.rect(far, d["trim"], max(a + .004, op.u0 - ear), min(b - .004, op.u1 + ear), q.y0 - down * row, q.y0, PLATE)
        s.masonry(c, a0, b0, q.y0 - (down + 1.6) * row, op.y0 - .1, LAP)
        d["masked"] += "sill "


def _painted_ear(s, r):
    """How far a sill and a lintel have to run past the opening of r to cover the painted ones (a lintel
    is painted 8 columns past the glass on the brick and on the brownstone band), also seen from the side."""
    px = next((q for q in G.WINDOWS.get(s.band, ()) if abs(q[0] / G.TEX_W - s._px(r.u0)) < .02), None)
    if not px:
        return .05, .12
    x = [px[0] - x0 for x0, x1, _ in G.LEDGES.get(s.band, ()) if x0 < px[0] and x1 > px[2] and px[0] - x0 < 12]
    col = r.w / (px[2] - px[0])
    return max([.05] + [i * col - (r.opening.w - r.w) / 2 + .03 for i in x]), max(.12, 8.3 * col - (r.opening.w - r.w) / 2 + .035)


def _upper(c, w, s, r, d, kind, trim, front):
    """A window out of reach, third storey and up: casing, meeting rail, sill and head without what only a hand would find."""
    op, sash, x = r.opening, d["sash"], .08
    if front or r.y0 < 7:
        K.casing(c, w, r, sash, effort=0)
    else:                                                          # a flat frame: nobody comes nearer than 8 m
        for q in ((op.u0 - .03, op.u0 + .03, op.y0, op.y1), (op.u1 - .03, op.u1 + .03, op.y0, op.y1), (op.u0 + .03, op.u1 - .03, op.y1 - .045, op.y1)):
            w.rect(c, sash, *q, .022)
    K.hung(c, w, r, sash, None, effort=0)
    sides = "flrb" if front else "fb"
    found = s._stones(r)                                           # the head is as high as the lintel painted behind it
    h = min(.36, max(.23, found[5].y1 + found[0] * found[2] - op.y1 + .006)) if found and found[0] >= 1 else .23
    brick = kind in ("brick_key", "brick_splayed", "soldier", "segmental")
    taper = front and kind in ("splayed", "key", "brick_key", "brick_splayed", "segmental")
    if "head" not in d["masked"] and not d["bare"]:
        s.hide(c, r, "over", over=0 if taper else h)
    if not d["bare"]:
        _hide_sill(c, s, r, .12, d)
    ear, over = _painted_ear(s, r)
    w.box(c, trim, max(0, op.u0 - ear), min(w.L, op.u1 + ear), op.y0 - .11, op.y0 - .005, 0, .075, sides)
    if taper:
        h = .25
        mat = s.brick() if brick else trim
        w.shape(c, mat, [(op.u0 - .03, op.y1), (op.u1 + .03, op.y1), (op.u1 + x, op.y1 + h), (op.u0 - x, op.y1 + h)], .036)
        w.box(c, mat, op.u0 - .03, op.u1 + .03, op.y1, op.y1 + .01, 0, .036, "b")
        if kind in ("key", "brick_key") and front:
            K.keystone(c, w, r.u, op.y1 - .02, op.y1 + h + .04, trim, .135, .036, .065, 0)
    else:
        w.box(c, s.brick() if brick else trim, max(0, op.u0 - over), min(w.L, op.u1 + over), op.y1, op.y1 + h, 0, .03 if brick else .065, sides)


def dress(c, w, s, r, d, role, k, far=None, course=False, french=None, up=0.0, near=False):
    """One painted window with everything round it. role: "front" (the street front), "bay" (a facet of a bay or
    bow), "side" (another wall to a street), "rear", "slot" (a gap between two houses) or "high" (over a neighbour's roof); k: its storey, 1 the lowest above basement or shop;
    near: the street passes close by."""
    y = r.y0
    front = role in ("front", "bay")
    e = (2 if y < 4.6 else 1 if y < UPPER else 0) if front else 0 if role in ("slot", "high") else (2 if y < 3.2 and near else 1 if y < 4.6 else 0)
    d["sash"] = {G.B_BROWNSTONE: "rows_sash_brown", G.B_CAS_1: "kit_black", G.B_LIME_STRIP: "kit_black"}.get(s.band, "rows_sash_white")
    d["masked"] = ""
    d["bare"] = (d["cream"] or d["base"] and k == 1) and front                     # nothing painted shows through the stone sheet (_base)
    # on a narrow facet the head and the sill keep clear of the arris
    room = min(r.u, w.L - r.u) - r.opening.w / 2 - .03 if role == "bay" else 1.0
    ears = max(.03, min(.1, room))
    if french:
        if s.band != G.B_HARIRI:                                   # (its painted arch stays, under the fan)
            _far(c, far, s, r, d, d["head"])
        return _french(c, w, s, r, d, french, e, ears)
    if s.band == G.B_HARIRI:
        _arched(c, w, s, r, d, e, up, None if front or d["rear_head"] == "flat" else s.brick(), key=front or role == "side")
        if not course:
            _sill(c, w, s, r, d, e, trim=d["trim"], ears=min(ears, .06) if role == "bay" else max(.06, _painted_ear(s, r)[0]))
        elif not d["bare"]:                                        # the bay's sill course is its sill (_bay)
            _hide_sill(c, s, r, .12, d)
        return
    if front:
        kind = d["head"]
        if kind == "label" and room < .16:                         # no room for its drops beside the arris
            kind = "lintel"
        if k > 2 and kind in ("cap", "bracketed", "pediment", "label"):
            kind = "lintel"
        if d["base"] and k == 1:
            kind = "splayed"
    elif role == "side" and d["head"] in ("brick_key", "brick_splayed", "segmental", "splayed", "soldier"):
        kind = d["head"]
    else:
        kind = {"flat": "lintel"}.get(d["rear_head"], d["rear_head"])
    if not d["bare"]:
        _far(c, far, s, r, d, kind)
    if e == 0 and not course:
        return _upper(c, w, s, r, d, kind, d["trim"], front)
    _sash(c, w, s, r, d, e, up)
    _head(c, w, s, _bare(r) if d["bare"] or "head" in d["masked"] else r, d, kind, min(e, 1) if role == "bay" and r.y1 > 3.4 else e, ears, parlour=k == 1 and front)
    if course:
        if not d["bare"]:
            _hide_sill(c, s, r, .12, d)
    else:
        _sill(c, w, s, r, d, e, corbels=d["corbels"] and (k == 1 and front or k == 2 and role == "front"), ears=min(.06, ears))


def _french(c, w, s, r, d, y, e, ears):
    """The window behind a balcony (its floor at y): two glazed leaves down to a panelled foot and a
    threshold, instead of a sash over a sill."""
    op, sash = r.opening, d["sash"]
    _hide_sill(c, s, r, 0, d)
    tall = K.Rect(r.u0, r.u1, y + .06 + min(r.fy, K.SASH), r.y1, r.fx, r.fy, r.band, r.bay, r.lites, r.storey)
    K.casing(c, w, tall, sash, sides="rl" if s.band == G.B_HARIRI else "rtl", effort=e)
    w.rect(c, sash, op.u0, op.u1, y, op.y0 + .05, .012)
    K.casement(c, w, r, sash, effort=max(1, e))
    for a, b in ((op.u0 + .05, r.u - .03), (r.u + .03, op.u1 - .05)):
        q = K.Rect(a, b, y + .1, op.y0 + .01)
        if q.h > .16:
            K.panel(c, w, q, sash, .03, .04, fielded=True, o=.012, effort=1)
    K.lever(c, w, r.u + .035, op.y0 + .12, .03, "kit_brass", effort=0)
    w.box(c, d["trim"], op.u0 - .05, op.u1 + .05, y, y + .06, 0, .09)
    if s.band == G.B_HARIRI:
        return _fan(c, w, s, r, d, e)
    _head(c, w, s, _bare(r) if "head" in d["masked"] else r, d, d["head"], e, ears)


# ---- bays and bows ----------------------------------------------------------------------------------

def _spandrel(c, w, q, mat, k):
    """A panel of stone or painted wood between two windows of a bay: a raised tablet on a flat ground. High up
    only the faces that are seen from below are drawn (8 triangles, 12 on the lowest)."""
    f = q.grow(-.065)
    w.box(c, mat, q.u0, q.u1, q.y0, q.y1, 0, .022, "fb")
    w.box(c, mat, f.u0, f.u1, f.y0, f.y1, .022, .055, "flrb" if k <= 2 else "fb")


def _bay(c, far, b, v, d, bay, sills):
    """The mouldings of one bay: sill courses round it (sills: {storey: (their top, a far copy too?)}),
    panels between its windows."""
    pts, ys, k0 = bay["pts"], bay["ys"], bay["k0"]
    trim, walls = d["trim"], K.bow(bay["pts"])
    for k, (y, seen) in sills.items():
        K.sweep(c, pts, K.string_profile(.12, .085, 2 if k == 1 else 1), trim, y - .12)
        if seen:
            K.sweep(far, pts, [(.062, .012), (.062, .1)], trim, y - .12, ends=False)
    n = len(ys) - 1
    for i, w in enumerate(walls):
        # panels under the windows of every storey but the lowest, between a head and a sill
        for k in range(max(k0 + 1, 2 if k0 == 0 else 1), n):
            if i not in bay["glazed"] or w.L < .6:
                continue
            row0, row1 = (ys[k] - ys[k - 1]) / 64, (ys[k + 1] - ys[k]) / 64
            top = (sills[k][0] - .12 if k in sills else ys[k + 1] - 52 * row1 - .1) - .11
            low = ys[k] - (6.5 if k > 3 else 4.5) * row0
            if d["course"] or d["base"] and k == 2:                 # a belt runs along the floor line, or the stone storey ends there
                low = ys[k] + .12
            half = min(w.L * .32, .62)
            if bay["shape"] == "box" and i == 1:
                m = 2
                spots = [w.L * (j + .5) / m for j in range(m)]
            else:
                spots = [w.L / 2]
            if top - low < .22:
                continue
            for u in spots:
                q = K.Rect(u - half, u + half, low, top)
                if d["panel"] == "stone":
                    _spandrel(c, w, q, trim, k)
                    if trim == "trim_stone":                        # pale on brick: it would be missed from 60 m
                        w.rect(far, trim, q.u0, q.u1, q.y0, q.y1, .012)
                else:                                               # brick: a sunk field in a raised border of headers
                    K.trim(c, w, K.around(q.grow(-.1), "ring"), [(0, 0), (0, .03), (.1, .03), (.1, 0)][:4 if k <= 2 else 3], d["brick"], closed=True)


def _belts(c, v, d, flats, bays):
    """Belt and string courses: a moulding over the plain ledges the generator ran along the floor lines."""
    if not d["course"] or not flats and not bays:
        return
    ys, shop = d["ys"], v.ord.get("shop")
    k1 = 1 if shop else 2
    if d["course"] == "string":
        rows = [(ys[k] - .11, .17, .085) for k in range(k1, len(ys) - 1)]
    else:
        rows = [(ys[k] - .13, .21, .095) for k in sorted({k1, len(ys) - 2}) if k < len(ys) - 1]
    for y, h, o in rows:
        e = 2 if y < 4 else 1
        for w, spans in flats:
            for u0, u1 in spans:
                K.sweep(c, w.part(u0, u1), K.string_profile(h, o, e), d["trim"], y, ends=(u0 < .01, u1 > w.L - .01))
        for bay in bays:
            if y > bay["ys"][bay["k0"]] - .2:
                K.sweep(c, bay["pts"], K.string_profile(h, o, e), d["trim"], y, ends=False)


def _water_table(c, d, runs, bays):
    """The stone course over the raised basement: an upright face, a splay and a wash up to the wall, carried along
    the front and round its bays in one piece, over the plain front the generator leaves for the distance.
    runs: (from, to, foot, top, depth) on the flat wall, clear of the stoops; bays: the same courses round a bay."""
    lines = [[list(pts), True, True, y0, y1, o] for pts, y0, y1, o in bays]          # points, open at the left, at the right
    for a, b, y0, y1, o in runs:
        joined = False
        for q in lines[:len(bays)]:
            if abs(q[3] - y0) > .01:
                continue
            if G.dist(b, q[0][0]) < .15 and q[1]:
                q[0].insert(0, a)
                q[1], joined = False, True
            elif G.dist(a, q[0][-1]) < .15 and q[2]:
                q[0].append(b)
                q[2], joined = False, True
        if not joined:
            lines.append([[a, b], False, False, y0, y1, o])
    for pts, left, right, y0, y1, o in lines:
        h = y1 - y0
        K.sweep(c, pts, [(o, 0), (o, .5 * h), (.45 * o, .78 * h), (0, h + .035)], d["trim"], y0, ends=(not left, not right))


# ---- balconies -------------------------------------------------------------------------------------

def _balcony(c, b, d, spec):
    """The close version of a wrought-iron balcony: moulded slab edge, top and bottom rail, pickets, corner posts."""
    p, eu, nrm, y, hw, depth, slab, iron = spec
    w = K.Wall(G.row_off(p, eu, -4), G.row_off(p, eu, 4), nrm)
    u0, u1 = 4 - hw, 4 + hw
    K.sweep(c, w.returns(u0 + .03, u1 - .03, depth - .03), K.stack(K.step(-.03), K.step(.03, .0), K.step(0, .05), K.ovolo(.04, .03, 2), K.step(0, .03)), slab, y - .12, ends=False)
    path = [(u0 + .04, y, 0), (u0 + .04, y, depth - .04), (u1 - .04, y, depth - .04), (u1 - .04, y, 0)]
    kind = d["rng"].randrange(3)
    K.railing(c, w, path, h=.95, mat=iron, pitch=.115, light=True, newels=None, effort=1)
    for p in path[1:3] if kind != 1 else ():                       # posts at the two free corners; at the wall the rails run into the brick
        K.newel(c, w, p, h=1.0, size=.034, mat=iron, cap="spear" if kind else "ball", foot=False, effort=1)
    K.tube(c, K.Wall(w.a, w.b, tops=True), [(u, yy + .95, o) for u, yy, o in path], K.flat_section(.046, .03), iron)
    K.tube(c, w, [(u, yy + .78, o) for u, yy, o in path], K.flat_section(.024, .014), iron, caps=False)          # a second rail under the top one
    if kind != 1:                                                  # rings between the two rails
        n = round((2 * hw - .08) / .3)
        for i in range(n):
            K.trim(c, w, K.circle(u0 + .04 + (2 * hw - .08) * (i + .5) / n, y + .86, .055, 6), [(-.007, .0), (.007, .0)], iron, closed=True, o=depth - .032)


# ---- the building -----------------------------------------------------------------------------------

def _base(mesh, front, o=.012, mat="wall_limestone", k=1):
    """A pale stone parlour storey under a brick front: the storey's brick covered in stone, its windows left
    open. The sheets of neighbouring facets run on at the arris until they meet, or the brick shows between them."""
    walls = [(f.w, next((s for s in f.storeys if s.k == k), None)) for f, _ in front]
    flat = {f.w for f, role in front if role == "front"}
    for w, s in walls:
        if not s:
            continue
        ends = [0.0, w.L]
        for i, p in ((0, w.a), (1, w.b)):
            for t, z in walls:
                q = t.b if i == 0 else t.a
                if z and t is not w and _near(p, q, .02):
                    away = _dot((-t.eu[0], -t.eu[1]) if i == 0 else t.eu, w.n)              # below 0 at an outer corner
                    ends[i] += (o * abs(away) / (1 + _dot(t.n, w.n)) + .001) * (1 if away < 0 else -1) * (1 if i else -1)
        for i, p in ((0, w.a), (1, w.b)):                          # where the row steps, a little of the party wall shows
            if w in flat and not any(t is not w and (_near(p, t.a, .02) or _near(p, t.b, .02)) for t, _ in walls):
                t = K.Wall(p, G.row_off(p, w.n, -.7), w.eu if i else (-w.eu[0], -w.eu[1]))
                u0, u1 = (-o, .7) if _near(t.a, p) else (0, .7 + o)
                t.rect(mesh, mat, u0, u1, s.y0, s.y1, o)
                ends[i] += o if i else -o
        a, b = ends
        rs = [r.painted for r in s.windows]
        if mat != "wall_limestone" and k:                          # up to the sill: under a bay's sill course the painted one would show
            rs = [K.Rect(r.u0, r.u1, max(r.y0, q.opening.y0 - .09), r.y1) for r, q in zip(rs, s.windows)]
        lo, hi = min([r.y0 for r in rs] or [s.y1]), max([r.y1 for r in rs] or [s.y1])
        for u0, u1, y0, y1 in [(a, b, s.y0, lo), (a, b, hi, s.y1)] + [(p, q, lo, hi) for p, q in w.spans([(r.u0, r.u1) for r in rs], a, b, least=.002)]:
            w.rect(mesh, mat, u0, u1, y0, y1, o)


def _covered(c, ctx, w, r):
    """Does something deep already stand in the window r (a fire balcony, an air conditioner of another module)?"""
    for mat, p in c.prims.items():
        v, b0, _ = ctx.start["close"].get(mat, (0, 0, 0))
        for cnt in p.polys[b0:]:
            x, y, z = p.pos[3 * v:3 * v + 3]
            v += cnt
            if r.y0 - .1 < y < r.y1:
                q = (x - w.a[0], -z - w.a[1])
                if r.u0 < _dot(q, w.eu) < r.u1 and .12 < _dot(q, w.n) < 1.2:
                    return True
    return False


def finish(mesh, b, ctx, vols, top):
    c, far = mesh.close, mesh.detail
    shut, balc = SHUTTERS[:], BALCONIES[:]
    del SHUTTERS[:], BALCONIES[:]
    v = vols[0]
    o = getattr(v, "ord", None)
    if not o or v.otype != "row":
        return
    flat = o.get("front_walls") or []
    ends = [p for w in flat for p in w]
    balc = [x for x in balc if any(G.dist(x[0], p) < 15 for p in ends)]
    shut = [x for x in shut if any(G.dist(x[0], p) < 15 for p in ends)]
    d = design(b, v)
    faces = K.painted(mesh, ctx)
    bays = o.get("bays_built") or []
    facets = [(bay, i, p, q) for bay in bays for i, (p, q) in enumerate(zip(bay["pts"], bay["pts"][1:]))]
    front, rest, open_ = [], [], set()
    for f in faces:
        if any(_near(f.w.a, p) and _near(f.w.b, q) or _near(f.w.a, q) and _near(f.w.b, p) for _, _, p, q in facets):
            front.append((f, "bay"))
        elif any(_near(f.w.a, p) and _near(f.w.b, q) for p, q in flat):
            front.append((f, "front"))
        elif f.y0 >= 1.0 and f.w.L > .8:                           # above the ground: an oriel of the street front, or a wall over the neighbour's roof
            m, w0 = f.w.at(f.w.L / 2), K.Wall(*flat[0]) if flat else None
            over = _dot((m[0] - w0.a[0], m[1] - w0.a[1]), w0.n) if w0 else -9
            if .1 < over < 2.5 and _dot(f.w.n, w0.n) > -.1:
                front.append((f, "bay"))
            else:
                rest.append((f, "high", False))
        elif f.ahead >= 1.5 and f.w.L > .8:
            q = f.w.at(f.w.L / 2)
            dist, at = ctx.nearest_street(q, None, alleys=False)     # (an alley is no street: the wall to it is a back)
            street = at is not None and dist < 16 and _dot((at[0] - q[0], at[1] - q[1]), f.w.n) > .5 * dist
            rest.append((f, "side" if street else "rear" if f.ahead > 3.4 else "slot", street and dist < 9))
            if (street or f.ahead > 15) and b.ref not in THRIFT:    # seen from beyond the close tier's reach
                open_.add(f)
    if not front and any(x[1] != "high" for x in rest):             # no street front was built: the best wall is it
        best = K.street_faces([x[0] for x in rest if x[1] != "high"], ctx, b)[0]
        front, rest = [(best, "front")], [x for x in rest if x[0] is not best]
    d["brick"] = next((s.brick() for f, _ in front for s in f.storeys if s.k), "wall_brick")
    walls = [f for f, _ in front]
    d["ys"] = max((f.ys for f in walls), key=len, default=[])
    for f in walls + [x[0] for x in rest]:                         # an oriel's or a high wall's storeys count from the house's own ground
        for z in f.storeys if f.y0 >= 1.0 and f.ys != d["ys"] else ():
            z.k = min(range(len(d["ys"])), key=lambda i: abs(d["ys"][i] - z.y0))
    if not o.get("rows"):                                           # houses the generator dressed itself: take that off first
        keep = {id(f): f.storeys for f in walls}
        for f in walls:
            f.storeys = [s for s in f.storeys if s.k]
        K.clear_windows(mesh, ctx, [f for f in walls if f.storeys])
        for f in walls:
            f.storeys = keep[id(f)]
    if d["base"]:
        _base(mesh, front)
    if d["cream"]:                                                 # cream brick over the painted red, a pale stone basement
        d["brick"] = d["cream"]
        for k in range(len(d["ys"]) - 1):
            _base(mesh, front, mat=d["cream"] if k else "trim_stone", k=k)

    # the street front
    sills = [{} for _ in bays]
    r = d["rng"]
    for f, role in front:
        bay = next((i for i, x in enumerate(bays) if any(_near(f.w.a, p) for p in x["pts"][:-1]) and any(_near(f.w.b, p) for p in x["pts"][1:])), None) if role == "bay" else None
        for s in f.storeys:
            if s.band in (G.B_ORD_BASE, G.B_SHOP) or not s.windows:
                continue
            k = s.k
            course = bay is not None and d["bay_course"] and k <= 2
            for q in s.windows:
                p = f.w.at(q.u)
                french = next((x[3] for x in balc if _near(x[0], p, .25) and x[3] - .3 < q.y0 < x[3] + 1.6), None)
                pair = next((x for x in shut if _near(x[0], p, .2) and abs(x[1] - s.y0) < .1), None)
                up = .1 if k <= 2 and not french and r.random() < .07 else 0.0
                dress(c, f.w, s, q, d, role, k, far, course, french, up)
                if pair:
                    K.shutters(c, f.w, q, pair[2], dogs=k <= 2, effort=2 if k == 1 else 1 if k == 2 else 0)
                if course:
                    sills[bay][k] = (q.opening.y0, "sill" not in d["masked"])
    for bay, tops in zip(bays, sills):
        _bay(c, far, b, v, d, bay, tops)
    flats = []
    for f, role in front:
        if role == "front":
            gaps = []
            for bay in bays:
                u = [_dot((p[0] - f.w.a[0], p[1] - f.w.a[1]), f.w.eu) for p in (bay["pts"][0], bay["pts"][-1])]
                if abs(_dot((bay["pts"][0][0] - f.w.a[0], bay["pts"][0][1] - f.w.a[1]), f.w.n)) < .1:
                    gaps.append((min(u), max(u)))
            flats.append((f.w, f.w.spans(gaps)))
    _belts(c, v, d, flats, bays)
    _water_table(c, d, o.get("water_flat") or [], o.get("water_bays") or [])
    for x in balc:
        _balcony(c, b, d, x)

    # the other walls in reach
    if b.ref in FRONT_ONLY:
        return
    for f, role, near in rest:
        for s in f.storeys:
            if s.band in (G.B_ORD_BASE, G.B_SHOP):
                continue
            for i, q in enumerate(s.windows):
                up = .1 if s.k == 1 and r.random() < .06 else 0.0
                dress(c, f.w, s, q, d, role, s.k, far if f in open_ else None, up=up, near=near)
                if s.k == 1 and role == "rear" and not up and s.band != G.B_HARIRI and r.random() < .06 and not _covered(c, ctx, f.w, q):
                    K.ac_unit(c, f.w, q, d=.29, effort=1)
