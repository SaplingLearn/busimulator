"""The entrances of the row houses: door, surround, stoop, ironwork, areaway and basement windows.

ord_row_front() asks entrance() for every house along a row's street front, and entrance() lays the
whole of it out: how many steps the ground in front has room for, where the door stands between its
windows and the party line, how wide it can be, and what kind it is. What stops a player or makes the
silhouette (steps, cheek walls, the floor and the top bar of the areaway) it draws at once on the main
mesh. The rest follows in last(), when every other module has read the painted walls: the wall is
opened, the door stands back in it, and the surround, the ironwork and the small things go round it.

Nothing here is a surveyed feature of a house. The survey gives the type (raised basement, areaway,
masonry stoop, plain black iron, wooden doors, small entry hoods here and there); which house has which
of the variants below is drawn from a seed, never two alike side by side if it can be helped.
"""
import math
import random

from . import kit as K

G = None

PLAIN = {
    "rows_entrances_walnut": (74, 50, 36),      # dark varnished doors
    "rows_entrances_blue": (36, 48, 66),
    "rows_entrances_slate": (84, 86, 90),       # the roofs of the gabled hoods
    "rows_entrances_mat": (58, 52, 46),         # door mats
    "rows_entrances_flag": (120, 114, 104),     # flagstones, the joints between them
    "rows_entrances_bin": (52, 62, 58),
    "rows_entrances_cover": (20, 20, 20),       # holds the place of a door until last(); never drawn
}
COVER = "rows_entrances_cover"

RISER, TREAD, SILL = 0.179, 0.28, 0.15          # metres; the sill step is a stone of its own under the door
HALF, CHEEK = 0.70, 0.20                        # half the clear width of a flight, a cheek wall
JAMB = 0.055                                    # the door frame, as K.door() draws it
# Built as rows of 7 m houses, but one house each: which window bay keeps the door.
ONE_DOOR = {"way/495570628": 6, "way/697017063": 2}
# Houses the survey and the map give to an institution, though nothing in their tags says so.
SCHOOLS = {"way/495570628", "way/697017063"}
# At grade behind the building line: no steps, no hood.
AT_GRADE = {"way/495570628", "way/836247399"}
# Double houses of one design and year (143 and 145, 121 and 125 Bay State Road): both take the choices of one
# seed, and the same idiom, kind of surround and paint. (That they are pairs is READ; the form of the door is not.)
TWIN = {"way/1006629898": ("way/1006629898", "federal", "case", "row_door_black"), "way/1006629899": ("way/1006629898", "federal", "case", "row_door_black"),
        "relation/9685869": ("relation/9685869", "classical", "case", "row_door_black"), "relation/9685870": ("relation/9685869", "classical", "case", "row_door_black")}

# Rows built in one go, whose houses share the pattern of their doors, and the idiom it is taken from. Colours,
# ironwork, lamps and numbers stay each house's own.
GROUPS = (("Bay State Road", range(82, 95, 2), "italianate"), ("Bay State Road", (74, 76, 80), "queen"), ("Bay State Road", (60, 62), "italianate"),
          ("Beacon Street", range(822, 837, 2), "italianate"), ("Beacon Street", (845, 847), "queen"), ("Beacon Street", (849, 851, 853), "italianate"),
          ("Beacon Street", range(867, 874, 2), "italianate"), ("Commonwealth Avenue", (617, 619, 621), "italianate"),
          ("Commonwealth Avenue", range(461, 472, 2), "jacobethan"), ("Park Drive", range(499, 505), "queen"))

# Fronts whose neighbour at that end (0: left, 1: right) is a row house too, but turns its side to the street.
SIDE = {("relation/9679544", 1), ("relation/9685952", 0), ("way/1189420783", 1)}

_SHOPS = []                                     # the painted shop windows of the building being built
_TODO = []                                      # what entrance() laid out for the building being built


class Entry:
    """One entrance as laid out: see entrance()."""


# ---- laying it out -----------------------------------------------------------------------------

def one_house(key, houses):
    """Some buildings are one house, however wide: merge row_layout()'s 7 m houses into one, which
    keeps every bow and the one door."""
    ref = key.split("#")[0]
    if ref not in ONE_DOOR or len(houses) < 2:
        return houses
    doors = [hs["door"] for hs in houses]
    keep = ONE_DOOR[ref]
    if keep is None:                            # two houses: the door nearer their shared wall
        mid = houses[1]["u0"] - .5
        keep = min(doors, key=lambda d: abs(d - mid))
    hs = dict(next((h for h in houses if h["door"] == keep), houses[0]))
    hs.update(u0=0, n=sum(h["n"] for h in houses), door=keep, bows=[b for h in houses for b in h["bows"]])
    return [hs]


def _room(e, houses, bands, nwin, unit, u, du, side, shop):
    """Clear wall from u to the next window's sill, bay, door or the party line on one side."""
    L, j = e["L"], du + side
    if j < 0 or j >= nwin:
        return (u if side < 0 else L - u) - .01
    edge = du * unit if side < 0 else (du + 1) * unit             # the line between the two bays
    for h in houses:
        if h["door"] == j:
            return abs(edge - u) - .02
        for b0, b1 in h["bows"]:
            if b0 <= j < b1:
                return abs((b1 - .12) * unit - u if side < 0 else (b0 + .12) * unit - u) - .03
    band = bands[1] if len(bands) > 1 else None
    f = None if shop or isinstance(band, str) else G.row_window_px(band)
    if f is None:
        return abs(edge - u) - .02
    x = (j + (f[2] + 5 if side < 0 else f[0] - 5) / G.TEX_W) * unit
    return abs(x - u) - .03


def entrance(mesh, ctx, v, e, hs, ys, bands, nwin, houses, mat):
    """Lay out one house's entrance and areaway along the wall edge e, draw what belongs on the main
    mesh, and note the rest for last(). Returns the span (from, to) along the wall, as fractions of
    it, that the surround takes (None without a door)."""
    o = v.ord
    pat, rs, shop = o.get("pat") or {}, o.get("rows") or {}, o["shop"]
    ref = v.key.split("#")[0]
    q = Entry()
    q.v, q.ref, q.e, q.hs, q.shop, q.pat = v, ref, e, hs, shop, pat
    q.w = K.Wall(e["a"], e["b"], tops=True)
    q.L, unit = e["L"], e["L"] / nwin
    q.unit, q.ys, q.bands, q.mat = unit, ys, bands, mat
    seed, idiom, q.set, q.paint = TWIN.get(ref) or (ref, None, hs["kind"], hs["leaf"])
    q.R = R = random.Random(G.h32("%s|entrance|%d" % (seed, hs["u0"])))
    q.r2 = random.Random(G.h32("%s|entrance2|%d" % (v.key, hs["u0"])))        # for what twins need not share
    q.idiom = idiom or rs.get("idiom") or ("classical" if v.style == "rowlime" else "italianate")
    q.span = (hs["u0"] * unit, (hs["u0"] + hs["n"]) * unit)
    q.u = None
    q.ra = 0.0
    q.next = _goes_on(ctx, q, 0), _goes_on(ctx, q, 1)
    _TODO.append(q)
    if hs["door"] is None:
        if hs["area"] and not shop and q.L >= .05:
            q.ra = _line(v, e, ys)
            _area_main(mesh, q)
        return None
    du = hs["door"]
    u = (du + .5) * unit
    # away from the party line, so that the flight stays on its own ground
    if du in (hs["u0"], hs["u0"] + hs["n"] - 1) and hs["n"] > 1:
        u += min(max(1.22 - unit / 2, 0.0), .30) * (1 if du == hs["u0"] else -1)
    left = _room(e, houses, bands, nwin, unit, u, du, -1, shop)
    right = _room(e, houses, bands, nwin, unit, u, du, 1, shop)
    q.u, q.du, q.room, q.rooms = u, du, min(left, right), (left, right)
    # how many steps: as many as the ground in front of the door has room for
    free = G.rows_clear([q.w.at(u + s) for s in (-.6, 0, .6)], q.w.n, far=3.0)
    most = min(7, hs["steps"] or 7, max(1, int((ys[1] - SILL + .02) / RISER)))
    if shop or ref in AT_GRADE or free < .45:
        q.n = 0
    else:
        q.n = min(most, max(1, 1 + int((free - .85) / TREAD + 1e-6)))
    q.land = min(.75, free - .1) if q.n == 1 else (.90 if free >= 2.75 and q.n == most else .75)
    q.y0 = RISER * q.n
    q.floor = q.y0 + SILL
    q.D = q.land + TREAD * (q.n - 1) if q.n else 0.0
    _choose(q)
    _fit(q)
    _unshut(q)
    if hs["area"] and not shop and ref not in AT_GRADE:
        q.ra = _line(v, e, ys, q)
        _area_main(mesh, q)
    if q.n:
        _flight(mesh, q)
    # until last() opens the wall: tells whoever reads the painted walls that no window is here
    top = q.head
    for k in (0, 1) if not shop else ():                                      # nor the rest of one that _wall_over() walls up
        if k < len(bands) and not isinstance(bands[k], str):
            s = K.Storey(q.w, ys[k], ys[k + 1], (0.0, q.L / unit) + tuple(G.band_v(bands[k])), mat)
            top = max([top] + [r.y1 for r in s.windows if r.bay == du and r.y0 < q.head])
    mesh.detail.face(COVER, [q.w.P(a, y, .03) for a, y in ((u - unit * .45, 0), (u + unit * .45, 0), (u + unit * .45, top), (u - unit * .45, top))])
    c = q.half - .06                                                         # the stone course beside it runs up to the case
    return (u - c) / q.L, (u + c) / q.L


def _line(v, e, ys, q=None):
    """How far in front of the wall the areaway's railing runs, 0 without room for one: at the foot of
    the stoop, clear of the bays behind it and of the walk before it. One line for a whole front."""
    if e.get("rail") is not None:
        return e["rail"]
    pieces = v.ord.get("line") or [e]
    clear = min(G.rows_clear([K.Wall(p["a"], p["b"]).at(p["L"] * t) for t in (.1, .3, .5, .7, .9)], p["n"], far=3.0)
                for p in pieces if p["L"] > 1.0 or p is e)
    n = max(1, 1 + int((clear - .85) / TREAD + 1e-6))
    D = q.D if q is not None and q.n else (.90 if clear >= 2.75 else .75) + TREAD * (min(n, 7) - 1)
    deep = e.get("deep", 0.0)
    ra = min(max(D - .09, deep + .45), clear - .15)
    if ra < max(.75, deep + .3):
        ra = 0.0
    for p in pieces:
        p["rail"] = ra
    e["rail"] = ra
    return ra


KINDS = {   # surround by idiom: what a plain case, a hood and an arch turn into
    "italianate": (("consoles", "consoles", "pilasters", "blocks"), ("slab", "slab", "copper")),
    "federal": (("pilasters", "pilasters", "pediment", "fan"), ("copper", "gable", "slab")),
    "classical": (("pilasters", "pediment", "consoles"), ("slab", "slab")),
    "queen": (("blocks", "label", "consoles"), ("gable", "gable", "slab")),
    "jacobethan": (("label", "label", "blocks"), ("gable", "copper")),
    "terrace": (("flat",), ("flat",)),
}
TOPLIT = (.11, ((.22, .92, 2, "panel"), (1.04, 1.62, 2, "panel"), (1.73, 2.0, 3, "glass")))
TALL = (.10, ((.20, .44, 1, "panel"), (.54, .92, 1, "panel"), (1.03, 2.0, 1, "glass")))
THREE = (.10, ((.20, .60, 1, "panel"), (.70, 1.34, 1, "panel"), (1.44, 2.0, 1, "panel")))
SQUARES = (.10, ((.20, .66, 3, "panel"), (.76, 1.22, 3, "panel"), (1.32, 1.98, 3, "glass")))
SQUARES_2 = (.10, tuple((lo, hi, 2, what) for lo, hi, _, what in SQUARES[1]))   # on the narrow leaves of a pair
LEAVES = {  # (pair of leaves?, its style, glazing bars)
    "italianate": ((True, TALL, None), (True, TALL, None), (False, "half", None), (False, TOPLIT, None), (True, THREE, None)),
    "federal": ((False, "panel6", None), (False, "panel6", None), (False, "panel6", None), (False, "panel4", None)),
    "classical": ((True, TALL, None), (True, "glazed", (2, 5)), (False, "panel4", None), (False, "half", (2, 3))),
    "queen": ((False, "half9", None), (True, TALL, None), (False, SQUARES, None), (False, TOPLIT, None)),
    "jacobethan": ((False, SQUARES, None), (False, "half9", None), (True, SQUARES, None)),
    "terrace": ((False, "half", None), (False, TOPLIT, None), (False, "panel4", None)),
}
STOOPS = {"row_trim_lime": "blk_granite", "row_trim_475": "row_trim_475", "row_trim_n": "ord_brownstone"}


def _choose(q):
    """Which of the variants this house has."""
    R, v = q.R, q.v
    cases, hoods = KINDS[q.idiom]
    q.kind = "arch" if q.set == "arch" else R.choice(hoods if q.set == "hood" else cases)
    if (q.ref in AT_GRADE and q.ref != "way/495570628") or q.shop:
        q.kind = "flat"
    elif q.ref == "way/495570628":
        q.kind = "frame"
    elif q.ref == "way/697017063":
        q.kind = "pilasters"
    elif (q.v.ord.get("rows") or {}).get("balcony") and q.kind in ("slab", "gable", "copper", "pediment", "fan"):
        q.kind = "consoles"                                 # the balcony over it is its hood
    q.pair, q.leaf, q.bars = R.choice(LEAVES[q.idiom])
    if q.kind == "arch" or q.ref in ("way/697017063", "way/495570628"):
        q.pair = True
        if q.leaf in ("panel6", "panel4", "half", "half9", TOPLIT):
            q.leaf, q.bars = R.choice(((TALL, None), (THREE, None)))
    if q.ref == "way/495570628":
        q.leaf, q.bars = "glazed", None
    if q.ref == "way/836247399":
        q.pair, q.leaf, q.bars = False, "panel4", None
    colour = {"door": R.choice(("kit_oak", "rows_entrances_walnut", "rows_entrances_blue")), "row_door_black": "row_door_black",
              "row_door_green": "row_door_green", "row_door_red": "row_door_red"}.get(q.paint, "row_door_black")
    if q.idiom in ("queen", "jacobethan") and R.random() < .6 or q.pair and R.random() < .4:
        colour = R.choice(("kit_oak", "rows_entrances_walnut"))              # varnished, not painted
    q.colour = colour
    q.trim = (v.ord.get("rows") or {}).get("door_trim") or G.row_trim_mat(v, q.pat)
    q.frame = "kit_white" if q.trim == "rows_paint_white" else R.choice(("row_door_black", colour, colour, "kit_white" if q.trim == "trim_stone" else colour))
    q.metal = "kit_brass" if R.random() < .75 else R.choice(("kit_iron", "kit_steel"))
    q.stone = STOOPS.get(q.trim) or ("blk_granite" if R.random() < .22 else "ord_brownstone")
    if (G.ROWS_KNOWN.get(q.ref) or {}).get("cream"):         # 718 Commonwealth (looked at): dark wood in a round stone arch, granite steps
        q.colour = q.frame = "rows_entrances_walnut"
        q.stone = "blk_granite"
    q.steps = "open" if q.n >= 3 and R.random() < .2 else "block" if q.n <= 4 and R.random() < .6 or R.random() < .07 else "cheek"
    q.fence = R.choice(("spear", "plain", "ball", "spear"))
    q.sunk, q.teeth = R.random() < .6, R.random() < (.85 if q.idiom in ("federal", "classical") else .4)
    q.rail_low, q.rail_pitch, q.scroll = R.random() < .5, R.choice((.19, .22, .25)), R.random() < .25
    q.fit = None                                             # a seed for the sizes that a whole row shares
    _pattern(q)
    q.school = v.use not in ("cosy", "none") or q.ref in SCHOOLS               # a hall or an office: an entry panel, not a bell


def _group(q):
    """The seed that this house shares with the rest of its row (GROUPS), and the row's idiom."""
    num, street = _first(q.v), q.v.tags.get("addr:street") or ""
    for st, nums, idiom in GROUPS:
        if num and st == street and int(num) in nums:
            return "row|%s|%d" % (st, nums[0]), idiom
    return None, None


def _first(v):
    """The first number of a building's address, digits only; "" when the map has none."""
    text = (v.tags.get("addr:housenumber") or "").replace(",", ";").split(";")[0].split("-")[0]
    return "".join(ch for ch in text if ch.isdigit())


def _pattern(q):
    """Give the houses of one row the same case, hood, door leaf and steps."""
    seed, idiom = _group(q)
    if not seed or q.shop:
        return
    q.fit = R = random.Random(G.h32(seed))
    cases, hoods = KINDS[idiom]
    q.kind = R.choice(cases + hoods[:1])
    q.pair, q.leaf, q.bars = R.choice(LEAVES[idiom])
    q.steps = R.choice(("cheek", "cheek", "open") if q.n >= 3 else ("cheek", "block"))
    if (q.v.ord.get("rows") or {}).get("balcony") and q.kind in ("slab", "gable", "copper", "pediment", "fan"):
        q.kind = "consoles"


def _fit(q):
    """The sizes: a door and a surround that keep clear of the windows beside them."""
    R, v, ys = q.fit or q.R, q.v, q.ys
    top = (ys[1] if q.shop else ys[2]) - .04
    room = min(q.room, 1.25)
    width = R.choice((.643, .66, .70)) if q.pair else R.choice((.94, 1.0, 1.06))
    if q.pair and room - width - JAMB < .17:
        q.pair = False
        width = .96
        if q.leaf in (THREE,):
            q.leaf = "panel6"
    if not q.pair:
        width = min(width, max(.84, 2 * (room - .16 - JAMB)))
    elif q.leaf is SQUARES:
        q.leaf = SQUARES_2
    if q.ref == "way/495570628":
        width = .91
    q.width, q.leaves = width, 2 if q.pair else 1
    W = width * q.leaves + (.006 if q.pair else 0) + 2 * JAMB
    q.jw = jw = min({"arch": .34, "blocks": .22, "label": .19, "flat": .17, "frame": .25, "fan": .20}.get(q.kind, .20), room - W / 2 - .05)
    if q.kind == "arch" and jw < .28:
        q.kind = "blocks"
    if q.kind == "fan" and jw < .15:
        q.kind = "pilasters"
    q.jw = jw = max(.08, q.jw)
    height = 2.13 if q.shop or q.n == 0 else R.choice((2.2, 2.26, 2.32, 2.38))
    q.fan = q.kind in ("arch", "fan")
    if q.fan:
        rise = W / 2 if q.kind == "arch" else .30 * W
        height = min(height, top - q.floor - JAMB - rise - jw - .06)
        q.rise, q.transom = rise, 0.0
        H = height + JAMB
        q.head = q.floor + H + rise + jw + .05
    else:
        over = {"pilasters": .56, "pediment": .78, "consoles": .56, "blocks": .42, "label": .34, "flat": .40, "frame": .30,
                "slab": .64, "gable": .86, "copper": .72}[q.kind]
        left = top - q.floor - height - 2 * JAMB - over
        if left < .25:
            height = max(2.03, height - (.25 - left))
            left = top - q.floor - height - 2 * JAMB - over
        q.transom = min(R.choice((.42, .50, .58)), left) if left > .16 else 0.0
        H = height + JAMB + (q.transom + JAMB if q.transom else 0.0)
        q.head = q.floor + H + over
        q.rise = 0.0
    q.height = height
    q.r = K.Rect(q.u - W / 2, q.u + W / 2, q.floor, q.floor + H)
    q.deep = {"arch": .52, "fan": .24, "flat": .34, "frame": .55}.get(q.kind, R.choice((.22, .30, .38)))
    if q.n <= 1 and not q.shop:
        q.deep = max(q.deep, .45)                           # a house without steps has its porch inside the wall
    q.half = W / 2 + jw + .07


def _unshut(q):
    """No shutters on the parlour floor of a house where the pair next to the door would hang behind its case.
    rows_shutters() has just noted them for the near copy; the flat ones on the detail tier go in last()."""
    q.bare, band = set(), q.bands[1] if len(q.bands) > 1 and not q.shop else None
    f = None if band is None or isinstance(band, str) else G.row_window_px(band)
    if f is None:
        return
    reach, mine = q.unit * (f[2] - f[0]) / G.TEX_W + .03, []                 # from the middle of a window to the end of its shutter
    for x in G.CLOSEUP.rows_windows.SHUTTERS:
        u, o = _along(q.w, x[0])
        if abs(x[1] - q.ys[1]) < .05 and abs(o) < .1 and q.span[0] < u < q.span[1]:
            mine.append((abs(u - q.u) - reach - q.half, x))
    if mine and min(mine, key=lambda x: x[0])[0] < 0:
        for _, x in mine:
            G.CLOSEUP.rows_windows.SHUTTERS.remove(x)
            q.bare.add(x[2])


# ---- what stands on the main mesh --------------------------------------------------------------

def _side(w, m, mat, u, prof, side):
    """An upright face across the front at u, looking along the wall (side -1 or 1). prof: its (o, y)
    outline, foot first from the house outward."""
    pts = [(u, y, oo) for oo, y in prof]
    w.face(m, mat, pts if side < 0 else pts[::-1])


def _lid(w, m, mat, a, b, y, o0, o1):
    """A level face looking up."""
    w.face(m, mat, [(a, y, o1), (b, y, o1), (b, y, o0), (a, y, o0)])


def _flight(mesh, q):
    """The steps and their cheek walls."""
    w, u, n, y0, land = q.w, q.u, q.n, q.y0, q.land
    m, det, mat, step = mesh, mesh.detail, q.stone, K.laid(q.stone)
    hw = HALF + (.1 if q.steps == "open" else 0)
    for k in range(n):
        y, o0, o1 = y0 - k * RISER, 0.0 if k == 0 else land + (k - 1) * TREAD, land + k * TREAD
        _lid(w, m, step, u - hw, u + hw, y, o0, o1)
        w.rect(m, step, u - hw, u + hw, -.1 if k == n - 1 else y - RISER, y, o1)
        if q.steps == "open":
            w.box(m, step, u - hw, u + hw, -.1, y, o0, o1, "lr")
    q.out = hw
    if q.steps == "open":
        return
    q.out = hw + CHEEK
    D, ct = q.D, .12
    flat = q.steps == "block"
    y1 = y0 + ct if flat else RISER + ct
    prof = [(0, -.1), (D, -.1), (D, y1)] + ([] if flat or n == 1 else [(land, y0 + ct)]) + [(0, y0 + ct)]
    for s in (-1, 1):
        ui, uo = u + s * hw, u + s * (hw + CHEEK)
        a, b = min(ui, uo), max(ui, uo)
        _side(w, m, mat, uo, prof, s)
        _side(w, mesh.close, mat, ui, [(0, max(-.1, y0 - .02))] + ([(land, y0 - .02)] if n > 1 else []) + [(D, 0.0)] + prof[2:], -s)
        w.rect(m, mat, a, b, -.1, y1, D)
        if flat or n == 1:
            _lid(w, m, step, a, b, y1, 0, D)
        else:
            _lid(w, m, step, a, b, y0 + ct, 0, land)
            w.face(m, step, [(a, y1, D), (b, y1, D), (b, y0 + ct, land), (a, y0 + ct, land)])


def _pieces(q):
    """The stretches of the areaway beside the stoop: (from, to, which end is at the stoop). They reach
    over the hand's breadth between two outlines of a row, and leave out a scrap at the row's end."""
    a, b = q.span
    if a < .01 and not _last(q, 0):
        a -= .045
    if b > q.L - .01 and not _last(q, 1):
        b += .045
    if q.u is None:
        return [(a, b, 0)]
    out = q.out if q.n else q.half
    return [(p, t, s) for p, t, s in ((a, q.u - out, 1), (q.u + out, b, -1)) if t - p > (.4 if _last(q, 0 if s == 1 else 1) else .02)]


def _last(q, end):
    """Does the row end here (0: at the left, 1: at the right), so that no railing goes on?"""
    line = q.v.ord.get("line") or [q.e]
    return q.e is line[-end] and abs(q.span[end] - q.L * end) < .01 and (q.next[end] not in BUILDINGS or q.next[end] == q.ref or (q.ref, end) in SIDE)


def _area_main(mesh, q):
    """The floor of the areaway, a hand below the pavement's kerb, and the bar that stops a player."""
    if not q.ra:
        return
    if q.u is not None:
        q.out = HALF + (.1 if q.steps == "open" else CHEEK) if q.n else q.half
    w = q.w
    for a, b, s in _pieces(q):
        # on to the next house, whose outline may stop a hand short of this one's
        x0, x1 = (-.15 if a < 0 else a), (q.L + .15 if b > q.L else b)
        _lid(w, mesh, "row_area", x0, x1, .02, 0, q.ra - .1)
        w.rect(mesh, "ord_iron", a, b, .90, .935, q.ra + .012)
        _lid(w, mesh, "ord_iron", a, b, .935, q.ra - .016, q.ra + .012)


# ---- last: everything seen from near by ------------------------------------------------------------

def finish(mesh, b, ctx, vols, top):
    """The basement windows, read off the walls while they are whole."""
    _basement(mesh, b, ctx)
    _to_the_line(ctx)


def _beside(ctx, q, end):
    """What stands at this end of the front: (building, how far its front stands before this one, how much
    higher it is), or None."""
    u, s = q.L * end, 1 if end else -1
    front = lambda x: next((k * .1 for k in range(25, -26, -1) if ctx.footprint_at(q.w.at(x, k * .1)) is not None), None)
    mine, its = front(u - s * .3), front(u + s * .25)
    if mine is None or its is None:
        return None
    key = ctx.footprint_at(q.w.at(u + s * .25, its))
    if key is None or key.split("#")[0] == q.ref:
        return None
    return key.split("#")[0], its - mine, ctx.heights.get(key, 0) - ctx.heights.get(q.v.key, q.v.top)


def _to_the_line(ctx):
    """Two houses stand 8 cm apart, and so did the stone courses over their basements: each now goes on to the
    party line, or to the side of a house that stands further out, or stops where a taller one laps over it.
    A taller neighbour of another kind does not lap: _joints() draws the last piece up to it (q.last), which
    rows_roofline would cut off again."""
    for q in _TODO:
        q.last = []
        runs = q.v.ord.get("water_flat") or []
        for end in (0, 1):
            p = q.w.at(q.L * end, 0)
            i = next((i for i, x in enumerate(runs) if math.dist(x[end], p) < .02), None)
            nb = _beside(ctx, q, end) if i is not None else None
            if not nb:
                continue
            row, step, up = nb[0] in BUILDINGS, *nb[1:]
            if step < -.15 or row and up < -.6:
                by = 0
            elif row:
                by = -.26 if up > .6 else .04 if step < .15 else .08
            else:
                by = .08
                if up > .6:
                    q.last.append((end, *runs[i][2:]))
            if by and G.dist(runs[i][0], runs[i][1]) + by > .03:
                runs[i] = tuple(q.w.at(q.L * end + (by if end else -by), 0) if j == end else x for j, x in enumerate(runs[i]))


def last(mesh, b, ctx, vols, top):
    """The entrances, after every module's finish(): a wall that is cut can no longer be read."""
    todo, _TODO[:] = _TODO[:], []
    shops, _SHOPS[:] = _SHOPS[:], []
    K.take(mesh, ctx, lambda mat, pts: mat == COVER, "detail")
    walls = {}
    for q in todo:
        if q.u is not None:
            walls.setdefault((q.w.a, q.w.b), []).append(q)
    for qs in walls.values():
        K.cut(mesh, ctx, qs[0].w, [K.outline(*_hole(q)) for q in qs])
        for q in qs:                                                         # two house doors side by side stand in one pier
            q.pier = [q.u + s * q.unit * .46 for s in (-1, 1)]
            for p in qs:
                if p is not q and abs(p.u - q.u) < q.unit * 1.45:
                    q.pier[p.u > q.u] = (p.u + q.u) / 2
    _clear(mesh, ctx, [q for q in todo if q.u is not None])
    for q in todo:
        if q.u is not None:
            if q.shop:
                _dark(ctx, q)
            _wall_over(mesh, q)
            _door(mesh, ctx, q)
            _surround(mesh.detail, q, 0, .02)
            _surround(mesh.close, q, 2, 0.0)
            _lamps(mesh, ctx, q)
            _small(mesh, q)
            if q.n:
                _stoop(mesh, q)
        if q.ra:
            _areaway(mesh, ctx, q)
    for w, s in shops:
        if not s.nb:                                                         # a piece too short for a shop window, painted as bare glass: the end pier itself
            G.row_block(mesh.detail, G.row_trim_mat(vols[0], vols[0].ord.get("pat")), w.at(w.L / 2), w.eu, w.n, w.L / 2, .2, -.1, s.y1 - .12, top=False)
            continue
        bow = any(q.u is None and q.hs["bows"] and math.dist(q.w.a, w.a) + math.dist(q.w.b, w.b) < .1 for q in todo)
        _shopfront(mesh, w, s, .05 if bow or w.L < 2 else .60, [q for q in todo if q.u is not None and abs(_along(w, q.w.at(q.u))[1]) < .1], K.rng(b, "shop"))
        for u, x in ((.01, -.6), (w.L - .30, w.L + .6)) if not bow and w.L >= 2 else ():
            nb = ctx.footprint_at(w.at(x, -1.0), {b.ref})                    # an end pier stops short of a taller house next door: stone on the hand's width beside it
            if nb and ctx.heights.get(nb, 0) > vols[0].top + .6:
                w.rect(mesh.detail, G.row_trim_mat(vols[0], vols[0].ord.get("pat")), u, u + .29, -.05, s.y1 - .12, .06)
    _joints(mesh, ctx, todo)
    _stone_line(mesh, ctx, todo)
    _party(mesh, ctx, todo)
    _under_eaves(mesh, vols)


def _clear(mesh, ctx, doors):
    """What others laid along the wall and across a doorway ends in the middle of its case: a course that runs on
    from a bay close by. And the flat shutters that _unshut() took off."""
    ways = [(q, q.r.u0 - q.jw / 2, q.r.u1 + q.jw / 2) for q in doors]

    def crossed(pts):
        for q, a, b in ways:
            u0, u1, y0, y1, o0, o1 = K.on(q.w, pts)
            if u0 < b - .001 and u1 > a + .001 and y0 < q.r.y1 and y1 > q.r.y0 + .01 and o0 > -.02 and .002 < o1 < .25:
                return q, a, b
        return None

    def cut(source, mat, pts, uvs):
        q, a, b = crossed(pts)
        us = [_along(q.w, (p[0], -p[2]))[0] for p in pts]
        for keep in (lambda u: a - u, lambda u: u - b):
            out, tex = [], []
            for i, p in enumerate(pts):
                j = i - 1
                f, g = keep(us[j]), keep(us[i])
                if f * g < 0:
                    s = f / (f - g)
                    out.append(tuple(x + (y - x) * s for x, y in zip(pts[j], p)))
                    tex.append(tuple(x + (y - x) * s for x, y in zip(uvs[j], uvs[i])) if uvs else None)
                if g >= 0:
                    out.append(p)
                    tex.append(uvs[i] if uvs else None)
            if len(out) > 2:
                source.face(mat, out, tex if uvs else None)
    for tier in ("detail", "close") if doors else ():
        K.take(mesh, ctx, lambda mat, pts: crossed(pts) is not None, tier, cut)
    for q in doors:
        if q.bare:
            def flat(mat, pts):
                u0, u1, y0, y1, o0, o1 = K.on(q.w, pts)
                return mat in q.bare and .01 < o0 and o1 < .03 and q.span[0] < u0 and u1 < q.span[1] and q.ys[1] - .01 < y0 and y1 < q.ys[2]
            K.take(mesh, ctx, flat, "detail")


def _stone_line(mesh, ctx, todo):
    """Pale stone parlour storeys (rows_windows) go on across the hand's breadth between two of them, where the
    roofline's brick stood, with a joint in the middle; and round a corner all the way to a house set back."""
    is_stone = lambda ref: (G.ROWS_KNOWN.get(ref) or {}).get("base")
    for q in todo:
        if not is_stone(q.ref) or len(q.ys) < 3:
            continue
        y0, y1 = q.ys[1], q.ys[2]
        for end in (0, 1):
            nb = _beside(ctx, q, end) if abs(q.span[end] - q.L * end) < .01 else None
            if not nb:
                continue
            u, s, back, out = q.L * end, 1 if end else -1, nb[1] < -.15, nb[1] > .15
            if back or out or end and is_stone(nb[0]):
                a, b = sorted((u - s * .013, u + s * (.098 if back else .078 if out else .093)))
                q.w.rect(mesh.detail, "wall_limestone", a, b, y0, y1, .0145)
            if back:
                w = K.Wall(q.w.at(u, 0), q.w.at(u, -2), (q.w.eu[0] * s, q.w.eu[1] * s))
                a, b = sorted((_along(w, q.w.at(u, -.69))[0], _along(w, q.w.at(u, nb[1] - .1))[0]))
                if nb[1] < -.75:
                    w.rect(mesh.detail, "wall_limestone", a, b, y0, y1, .012)
            elif end and is_stone(nb[0]) and not out:
                q.w.rect(mesh.close, "kit_mortar", u + .037, u + .043, y0, y1, .0165)


def _under_eaves(mesh, vols):
    """Behind a mansard the rear wall ended 3 cm under the brick eave (rows_roofline), and the sky stood in the
    slit: a strip of the wall's brick closes it."""
    for v in vols:
        s = ((getattr(v, "ord", None) or {}).get("rl") or {}).get("house")
        for run, pts in getattr(s, "eaves", ()) if s and not s.flat else ():
            y0, y1 = s.eave - .03, s.R - G.CLOSEUP.rows_roofline.EAVE + .01
            if y1 - y0 > .045:
                K.sweep(mesh.detail, pts, [(.003, 0), (.003, y1 - y0)], s.back, y0, closed=len(pts) == len(run), ends=False)


def _party(mesh, ctx, todo):
    """The basement's stone on the first metre of a party wall that shows, where a house stands a hand
    or more in front of the one beside it."""
    for e in (todo[0].v.ord.get("party") or ()) if todo and not todo[0].shop else ():
        w = K.Wall(e["a"], e["b"])
        for q in todo:
            for end in (0, 1):
                p = q.w.at(q.L * end, 0)
                u = 0 if math.dist(p, w.a) < .06 else w.L if math.dist(p, w.b) < .06 else None
                if u is None or ctx.footprint_at(w.at(abs(u - .05), .12)) is not None:
                    continue
                a, b = sorted((u, abs(u - min(1.2, w.L))))
                w.rect(mesh.close, "ord_brownstone", a, b, -.05, q.ys[1], .006)


def _hole(q):
    """The hole in the wall as (Rect, kind, rise, pieces). An arched one is cut of five straight pieces
    that lie just outside the curve, where the surround covers them."""
    kind = {"arch": "round", "fan": "elliptic"}.get(q.kind)
    if not kind:
        return q.r, None, None, 8
    r = q.r.grow(.026 * q.r.w, 0, 0)
    return r, kind, None if kind == "round" else q.rise * 1.052, 5


def _wall_over(mesh, q):
    """Plain wall where the painted window of the door's bay would show round the surround."""
    band = q.bands
    w, det = q.w, mesh.detail
    if q.shop:
        # a pier of the front's own stone from the pavement to the band course: the house door is no
        # part of the shop beside it
        a, b, y1, stone = *q.pier, q.ys[1] - .12, G.row_trim_mat(q.v, q.pat)
        for p, t in ((a, q.r.u0), (q.r.u1, b)):
            w.box(mesh.close, stone, p, t, -.05, y1, 0, .05, "flr")
            w.rect(det, stone, p, t, -.05, y1, .045)
        w.rect(det, stone, q.r.u0, q.r.u1, q.r.y1, y1, .05)      # (behind the lintel)
        p = K.Rect(q.r.u0 - .04, q.r.u1 + .04, q.r.y1 + q.jw + .30, y1 - .16)
        if p.h > .3:                                              # a sunk panel in the stone over the door
            _bead(mesh.close, w, p, stone, .052, .05, .022)
        return
    for k in (0, 1):
        if k >= len(band) or isinstance(band[k], str):
            continue
        y0, y1 = q.ys[k], q.ys[k + 1]
        U = (0.0, q.L / q.unit) + tuple(G.band_v(band[k]))
        s = K.Storey(q.w, y0, y1, U, q.mat)
        r = next((r for r in s.windows if r.bay == q.du), None)
        found = s._stones(r) if r else None
        if not found:
            continue
        up, down, row, a, b, p, _ = found
        lo, hi = p.y0 - (down + .6) * row, p.y1 + (up + .6) * row
        if band[k] == G.B_HARIRI:                                 # round-arched: the painted fan and its ring stand over the glass
            hi = max(hi, y1 - 5.5 * row)
        head = q.r.y1 + q.rise
        # (under 1.8 m, and what is beside the door on another tier: the shader takes a taller stack for a
        # wall of its own and darkens its top)
        if hi > head + .14:
            s.masonry(det, a, b, max(lo, head + .14), hi, .004)
        for c, d, out in ((a, q.r.u0, q.r.u0 - q.jw - a), (q.r.u1, b, b - q.r.u1 - q.jw)):
            if out > -.01 and d - c > .02 and min(hi, head) > max(lo, q.y0):      # (else the surround hides it)
                s.masonry(mesh.close, c, d, max(lo, q.y0 - .1), min(hi, head + .14), .004)


def _door(mesh, ctx, q):
    """The leaves in their frame, back in the wall, and the light of the hall."""
    w, r, R, close, det = q.w, q.r, q.R, mesh.close, mesh.detail
    back = w.out(-q.deep)
    top = r.y1 + q.rise
    w.rect(mesh, q.colour, r.u0 - .3, r.u1 + .3, r.y0 - .02, top + .15, -q.deep)
    kind = {"arch": "round", "fan": "elliptic"}.get(q.kind)
    h, _, rise, n = _hole(q)
    lap = w.out(.006)                                                        # (under the edge of the surround, or the seam shows as a dotted line)
    K.recess(det, lap, h, q.deep + .006, reveal=q.trim, back=None, kind=kind, rise=rise, floor="", n=n)
    if kind:
        K.recess(close, lap, r, q.deep + .006, reveal=q.trim, back=None, kind=kind, rise=q.rise if q.kind == "fan" else None, floor="", n=11)
    side = q.hand = q.R.choice("lr")
    knob = q.R.choice(("knob", "knob", "lever")) if not q.school else "lever"
    if q.leaf == "glazed":
        knob = "pull"
    q.lights = n = q.leaves if q.pair else R.choice((1, 1, 2, 3))
    kick, slot, plain = R.random() < .35, not q.school and R.random() < .55, q.shop or q.leaf is SQUARES_2
    K.door(close, back, q.u, r.y0, q.width, q.height, q.leaves, q.leaf, q.colour, q.frame, transom=q.transom, bars=(n,) if q.transom else q.bars,
           hand=side, handle=knob, metal=q.metal, sill_mat="kit_brass" if R.random() < .4 else "kit_steel", hinged=False, effort=1 if plain else 2, far=det)
    _plates(close, back, q, knob, kick, slot and not plain)
    if not q.pair and not q.school and q.leaf in ("panel6", "panel4") and R.random() < .6:
        K.knocker(close, back, q.u, r.y0 + q.height * .67, .036, q.metal)
    if q.fan:
        rays = R.choice((4, 5, 5, 7))
        for m, e, o in ((close, 2, .034), (det, 0, .012)):
            K.fanlight(m, back, r.u0, r.u1, r.y1, "round" if q.kind == "arch" else "elliptic", q.frame, rays=rays, rise=None if q.kind == "arch" else q.rise / (r.u1 - r.u0),
                       o=o, effort=e)
    # the stone the door stands on, a step up from the landing
    q_stone = K.laid(q.stone)
    for m, a, c in ((det, 0.0, .045), (close, .002, .06)):
        w.rect(m, q_stone, r.u0 - (.02 if m is close else 0), r.u1 + (.02 if m is close else 0), r.y0 - .045 if m is close else q.y0 - (.05 if not q.n else 0), r.y0 + a, c)
        _lid(w, m, q_stone, r.u0, r.u1, r.y0 + a, -q.deep, c)
    w.box(close, q_stone, r.u0 - .02, r.u1 + .02, r.y0 - .05, r.y0 + .002, .0, .06, "lr")
    if q.n == 0 or q.r2.random() < .55:                                      # a mat, before the door or on the landing
        a = q.width * q.leaves * .42
        if q.n:
            w.box(close, "rows_entrances_mat", q.u - a, q.u + a, q.y0, q.y0 + .015, .12, .12 + .42, "flrt")
        else:
            _lid(w, close, "rows_entrances_mat", q.u - a, q.u + a, r.y0 + .008, -q.deep + .12, -.03)
    # the hall light behind the glass over the door, and behind the door's own: in panes under 0.57 m,
    # which burn as lamps do, not one window in two
    if R.random() < .85 or q.school:
        on, off = 16.2 + R.random() * .8, R.choice((24.5, 26.0, 30.5, 30.5))
        mat = R.choice(("lit_warm", "lit_warm", "lit_soft"))
        g = []
        if q.transom:
            y = r.y0 + q.height + 2 * JAMB
            c, h = (r.w - 2 * JAMB) / n, min(.56, q.transom)
            for i in range(n):                                               # light by light: dark only where a bar is
                x0, x1 = r.u0 + JAMB + i * c + (.012 if i else 0), r.u0 + JAMB + (i + 1) * c - (.012 if i < n - 1 else 0)
                k = math.ceil((x1 - x0) / .55)
                g += [(K.Rect(x0 + (x1 - x0) * j / k, x0 + (x1 - x0) * (j + 1) / k, y, y + h), .030) for j in range(k)]
        if q.fan:
            rx, ry = r.w / 2 - .02, q.rise - .02                             # upright strips whose head slopes with the curve; past 72 degrees the frame hides it
            at = [(rx * math.sin(a), round(ry * math.cos(a), 3)) for a in map(math.radians, (0, 18, 27, 36, 43, 49, 54, 60, 66, 72))]
            for (x0, h0), (x1, h1) in zip(at, at[1:]):                       # (narrow where it is steep: a foot that slopes far down shows in the slits round the leaf)
                y = 0                                                        # down from the curve; the foot slopes as well, behind the door's head
                while y < h0 - .051:
                    d, y = y, round(min(y + .5, h0 - .05), 3)
                    for a, b, ya, yb in ((q.u + x0, q.u + x1, h0, h1), (q.u - x1, q.u - x0, h1, h0)):
                        _lit(ctx, back, a, b, r.y1 + ya - y, r.y1 + yb - y, y - d, .021, mat, on, off)
        cloth = random.Random(G.h32("%s|net|%.1f" % (q.ref, q.u)))
        fold = cloth.choice((.05, .062, .075))
        style = K.LEAVES[q.leaf] if isinstance(q.leaf, str) else q.leaf
        for lo, hi, cols, what in style[1]:
            if what != "glass":
                continue
            f, st = q.height / 2.13, style[0]
            for i in range(q.leaves):
                x = r.u0 + JAMB + i * (q.width + .006) + st + .012
                span, tall = q.width - 2 * st - .024, (hi - lo) * f - .03
                d, y = max(1, math.ceil(tall / .55)), r.y0 + lo * f + .02
                cuts = [0.0, 1.0]
                if span > .3 and tall > .5:                                  # the light comes through a net curtain, fold by fold
                    c = max(4, round(span / fold))
                    cuts = [0.0] + [(k + cloth.uniform(-.26, .26)) / c for k in range(1, c)] + [1.0]
                for k, (c0, c1) in enumerate(zip(cuts, cuts[1:])):
                    for jj in range(d):
                        g.append((K.Rect(x + span * c0, x + span * c1, y + tall * jj / d, y + tall * (jj + 1) / d), .0225,
                                  mat if len(cuts) == 2 else ("lit_soft", "lit_warm")[k % 2]))
        for p, oo, *m in g:
            _lit(ctx, back, p.u0, p.u1, p.y0, p.y0, p.h, oo, m[0] if m else mat, on, off)


def _lit(ctx, w, u0, u1, a, b, h, o, mat, on, off):
    """A lit piece h high whose foot runs from (u0, a) to (u1, b). Light adds up where two pieces lie over each
    other and the dark shows between two that do not meet, so every corner is on the millimetre it is stored in."""
    if ctx.lit is not None:
        p, q = (tuple(round(c, 3) for c in w.P(u, round(y, 3), o)) for u, y in ((u0, a), (u1, b)))
        h = round(a + h, 3) - round(a, 3)
        ctx.lit.face(mat, [p, q, (q[0], q[1] + h, q[2]), (p[0], p[1] + h, p[2])], [(on, off)] * 4)


def _plates(m, back, q, handle, kick, slot):
    """What is screwed to the leaves: a kick plate no higher than the bottom rail, a letter plate on the rail
    nearest the hand (none where there is only glass), away from the handle on a narrow leaf, and a lock."""
    r, o, k = q.r, .036, (q.height - .015) / 2.13
    rows = (K.LEAVES[q.leaf] if isinstance(q.leaf, str) else q.leaf)[1]
    y = r.y0 + .012
    for i in range(q.leaves):
        x = r.u0 + JAMB + i * (q.width + .006)
        if kick:
            K.kick_plate(m, back, x + .003, x + q.width - .003, y, rows[0][0] * k - .035, o, q.metal)
        if handle == "lever" and (i or not q.pair):                          # the keyhole in the handle's plate
            left = q.hand == "l" and not q.pair
            u = x + q.width - .068 if left else x + .068
            back.rect(m, "kit_dark", u - .007, u + .007, r.y0 + .95 - .092, r.y0 + .95 - .064, o + .0075)
    rails = [(lo + hi) / 2 for (_, lo, _, _), (hi, _, _, _) in zip(rows, rows[1:]) if hi - lo > .085]
    if slot and rails:
        K.mail_slot(m, back, r.u0 + JAMB + q.width / 2 - (.045 if q.pair else 0), y + min(rails, key=lambda v: abs(v - .92)) * k, o, q.metal, .20 if q.pair else .26)


# ---- the surrounds -------------------------------------------------------------------------------

def _surround(m, q, e, less):
    """The stone or wood round the opening, on the close tier (e = 2) and as a plainer copy `less`
    metres behind it on the detail tier (e = 0)."""
    w, r, jw, mat, y0 = q.w, q.r, q.jw, q.trim, q.y0 - (0 if q.n else .05)
    d = {"frame": .10, "flat": .10, "arch": .13, "label": .12, "fan": .12}.get(q.kind, .15) - less
    k = q.kind
    a, b, y1 = r.u0 - jw, r.u1 + jw, r.y1
    g = less * .3                                     # and a hair smaller, so that it never shows beside the near one
    if k in ("pilasters", "pediment"):
        for p, t in ((a, r.u0), (r.u1, b)):
            if not e:
                w.box(m, mat, p + g, t - g, y0, y1, 0, d, "flr")
                continue
            lo, hi = (1, 0) if p < q.u else (0, 1)                                                   # (what stands out does so away from the opening)
            w.box(m, mat, p - .015 * lo, t + .015 * hi, y0, y0 + .24, 0, d + .025, "flrt")           # plinth
            K.sweep(m, w.returns(p, t, d), [(.022, 0), (.022, .02), (.004, .05)], mat, y0 + .24, ends=False)
            w.box(m, mat, p, t, y0 + .24, y1 - .15, 0, d, "flr")
            c = K.Rect(p + jw * .2, t - jw * .2, y0 + .42, y1 - .30)
            if q.sunk:
                _bead(m, w, c, mat, d)
            K.sweep(m, w.returns(p, t, d), [(0, 0), (.016, .006), (.016, .024), (0, .03)], mat, y1 - .19, ends=False)   # necking
            w.box(m, mat, p - .015 * lo, t + .015 * hi, y1 - .10, y1 - .035, 0, d + .02, "flrb")
            w.box(m, mat, p - .025 * lo, t + .025 * hi, y1 - .035, y1, 0, d + .035, "flrb")
        a, b = a - .02, b + .02
        w.box(m, mat, a + g, b - g, y1, y1 + .30, 0, d + .01, "flrb")
        if e:
            w.box(m, mat, a - .006, b + .006, y1 + .115, y1 + .145, 0, d + .03, "flrbt")             # over the architrave
        if k == "pediment":
            K.pediment(m, w, a, b, y1 + .30, .34, mat, d + .13, effort=e)
        else:
            if e and q.teeth:
                K.dentils(m, w.returns(a, b, d + .01), y1 + .36, mat, .055, .045, .04, .085, effort=1)
            K.sweep(m, w.returns(a, b, d + .01), K.cornice_profile(.20, .15, 1 if e else 0), mat, y1 + (.33 if e and q.teeth else .30), ends=False)
            _lid(w, m, "kit_lead" if mat != "rows_paint_white" else mat, a - .1, b + .1, y1 + .50 - less, 0, d + .1)
    elif k in ("consoles", "slab"):
        deep = .30 if k == "consoles" else .58
        _architrave(m, w, r, y0, jw * .8, d * .8, mat, e)
        a, b = a - .03, b + .03
        yt = y1 + jw * .8 + .30
        w.box(m, mat, a + jw * .4, b - jw * .4, y1 + jw * .8, yt, 0, d * .55, "flr")                  # the frieze
        if e and k == "consoles":
            _bead(m, w, K.Rect(r.u0 + .05, r.u1 - .05, y1 + jw * .8 + .05, yt - .05), mat, d * .55)
        for u in (r.u0 - jw * .45, r.u1 + jw * .45):
            K.console(m, w, u, yt, mat, .44 if k == "slab" else .36, deep * .8 - less, .115 - g, "scroll", effort=2 if e and k == "slab" else min(e, 1))
        w.box(m, mat, a + g, b - g, yt, yt + .07, 0, deep - less, "flrb" + ("t" if not e else ""))
        if e:
            K.sweep(m, w.returns(a, b, deep - .012), [(0, 0), (.03, .02), (.035, .05), (.06, .085), (.06, .11), (.02, .125)], mat, yt + .055, ends=False)
            w.box(m, "kit_lead", a - .045, b + .045, yt + .175, yt + .19, 0, deep + .045, "tflr")
            if k == "slab":
                c = K.Rect(a + .12, b - .12, .1, deep - .1)                                           # a sunk panel in the soffit
                ys = yt - .006                                                                       # clear of the slab's own face, from any distance
                w.face(m, "kit_soot", [(c.u0, ys, c.y0), (c.u1, ys, c.y0), (c.u1, ys, c.y1), (c.u0, ys, c.y1)])
    elif k in ("gable", "copper"):
        _architrave(m, w, r, y0, jw * .85, d * .7, mat, e)
        yt, hw, deep = y1 + jw * .85 + .10, r.w / 2 + jw + .12, .62 - less
        wood = mat if mat == "rows_paint_white" else q.frame if q.frame != "row_door_black" else "kit_oak"
        for u in (q.u - hw + .10, q.u + hw - .10):
            if e:                                                                                     # a wall post, an arm, a curved brace
                w.box(m, wood, u - .045, u + .045, yt - .62, yt, 0, .06, "flrb")
                w.box(m, wood, u - .04, u + .04, yt - .09, yt, .06, deep - .04, "flrb")
                K.tube(m, w, [(u, yt - .56, .04), (u, yt - .36, .13), (u, yt - .17, .30), (u, yt - .05, deep - .14)], K.flat_section(.06, .05), wood, caps=False)
            else:
                w.bracket(m, wood, [(0, yt - .60), (.10, yt - .42), (deep - .08, yt - .06), (deep - .08, yt), (0, yt)], u - .035, u + .035)
        if k == "gable":
            rise, t = .46, .07
            w.slab(m, "rows_entrances_slate", [(q.u - hw, yt), (q.u, yt + rise), (q.u + hw, yt), (q.u + hw, yt + t), (q.u, yt + rise + t), (q.u - hw, yt + t)], .02, deep)
            if e:
                pts = [(q.u + hw + .012, yt - .035), (q.u, yt + rise - .035), (q.u - hw - .012, yt - .035)]
                K.trim(m, w, pts, [(0, deep - .03), (0, deep + .02), (.13, deep + .02), (.13, deep - .03)], wood)
                w.box(m, "kit_lead", q.u - .035, q.u + .035, yt + rise + t - .012, yt + rise + t + .012, .02, deep, "lrt")
            w.shape(m, wood, [(q.u - hw + .1, yt), (q.u + hw - .1, yt), (q.u, yt + rise - .02)], deep - .10)
        else:
            a, b = q.u - hw, q.u + hw
            w.box(m, wood, a + g, b - g, yt, yt + .10, 0, deep, "flrb")
            up, s = .40, .22
            y2 = yt + .10
            w.face(m, "row_copper", [(a, y2, deep), (b, y2, deep), (b - s, y2 + up, .02), (a + s, y2 + up, .02)])
            w.face(m, "row_copper", [(a, y2, 0), (a, y2, deep), (a + s, y2 + up, .02)])
            w.face(m, "row_copper", [(b, y2, deep), (b, y2, 0), (b - s, y2 + up, .02)])
            if e:
                K.sweep(m, w.returns(a, b, deep), [(0, 0), (.025, .015), (.03, .05), (.05, .07), (.05, .085), (0, .095)], wood, yt + .02, ends=False)
                for i in range(5):                                                                    # standing seams
                    f = i / 4
                    p0, p1 = a + (b - a) * f, a + s + (b - a - 2 * s) * f
                    for x in (-1, 1):
                        v = [(p0, y2, deep + .001), (p0, y2 + .028, deep + .012), (p1, y2 + up + .02, .03), (p1, y2 + up, .02)]
                        w.face(m, "row_copper", v if x < 0 else v[::-1])
                w.box(m, "kit_lead", a + s - .04, b - s + .04, y2 + up - .02, y2 + up + .10, 0, .025, "ft")
    elif k == "blocks":
        n = 7
        c = (y1 - y0) / n
        for p, t in ((a, r.u0), (r.u1, b)):
            x = .05 if p < q.u else 0                                                                # (the shaft meets the opening on both sides)
            w.box(m, mat, p + x, t - .05 + x, y0, y1, 0, d * .62, "flr" if e else "f")
            for i in range(0, n, 2) if e else ():
                w.box(m, mat, p, t, y0 + i * c + .008, y0 + (i + 1) * c - .008, 0, d, "flrtb")
        if not e:
            for p, t in ((a, r.u0), (r.u1, b)):
                for i in range(0, n, 2):
                    w.rect(m, mat, p + g, t - g, y0 + i * c + .015, y0 + (i + 1) * c - .015, d)
        # a flat arch of wedge stones and a key
        h, z = .30, .09
        for i in range(5) if e else ():
            f0, f1 = i / 5, (i + 1) / 5
            key = .06 if i == 2 else 0
            x = lambda f, o_: r.u0 - .02 + (r.w + .04) * f + (f - .5) * o_
            w.slab(m, mat, [(x(f0, 0) + .004, y1 - .01), (x(f1, 0) - .004, y1 - .01), (x(f1, .4) - .004, y1 + h + key), (x(f0, .4) + .004, y1 + h + key)], 0, d + key * .6)
        if not e:
            w.box(m, mat, r.u0 - .16, r.u1 + .16, y1, y1 + h - .01, 0, d, "flrb")
        else:
            K.sweep(m, w.returns(r.u0 - .24, r.u1 + .24, 0), [(0, 0), (z, .03), (z + .01, .07), (0, .10)], mat, y1 + h + .005, ends=False)
    elif k == "label":
        if e:
            K.trim(m, w, _legs(r, y0), [(0, -.01), (.012, d * .35), (.055, d), (jw, d), (jw, 0)], mat, ends=False)
            n = 6
            c = (y1 - y0) / n
            for i in range(n):                                                                       # long and short stones
                x = .09 if i % 2 else .02
                w.box(m, mat, a - x, a + .02, y0 + i * c + .005, y0 + (i + 1) * c - .005, 0, d - .012, "flt")
                w.box(m, mat, b - .02, b + x, y0 + i * c + .005, y0 + (i + 1) * c - .005, 0, d - .012, "frt")
            x, y = jw + .03, y1 + jw + .02
            K.trim(m, w, [(r.u1 + x, y1 - .22), (r.u1 + x, y), (r.u0 - x, y), (r.u0 - x, y1 - .22)], [(0, 0), (0, d + .05), (.035, d + .065), (.085, 0)], mat)
            for u in (r.u1 + x + .03, r.u0 - x - .03):
                w.box(m, mat, u - .055, u + .055, y1 - .30, y1 - .20, 0, d + .06, "flrb")            # the stops
        else:
            for p, t in ((a, r.u0), (r.u1, b)):
                w.box(m, mat, p + g, t - g, y0, y1, 0, d, "flr")
            w.box(m, mat, a + g, b - g, y1, y1 + jw + .07, 0, d, "flrb")
    elif k in ("flat", "frame"):
        for p, t in ((a, r.u0), (r.u1, b)):
            w.box(m, mat, p + g, t - g, y0, y1, 0, d, "flr" if e else "f")
            if e:
                w.box(m, mat, p - .012, t, y0, y0 + .32, 0, d + .015, "flrt")
        w.box(m, mat, a + g, b - g, y1, y1 + jw + .06, 0, d, "flrb" if e else "f")
        if e:
            K.sweep(m, w.returns(a - .01, b + .01, 0), [(d, 0), (d + .02, .015), (d + .05, .05), (d + .055, .075), (0, .09)], mat, y1 + jw + .05, ends=False)
            _bead(m, w, K.Rect(a + .04, b - .04, y1 + .05, y1 + jw + .02), mat, d)
            for i in (1, 2, 3, 4):                                                                    # the joints of the jambs
                y = y0 + .32 + (y1 - y0 - .32) * i / 5
                for p, t, s in ((a, r.u0, 1), (r.u1, b, -1)):
                    w.rect(m, "kit_mortar", p, t, y - .004, y + .004, d + .002)
                    _side(w, m, "kit_mortar", (t if s > 0 else p) + s * .002, [(-q.deep, y - .004), (d + .002, y - .004), (d + .002, y + .004), (-q.deep, y + .004)], s)
    elif k == "arch":
        for p, t, s in ((a, r.u0, -1), (r.u1, b, 1)):
            if e:
                n = 5
                c = (y1 - .16 - y0) / n
                for i in range(n):                                                                   # rock-faced blocks
                    x = .05 if i % 2 else 0
                    p1, t1 = (p - x, t) if s < 0 else (p, t + x)
                    w.box(m, mat, p1, t1, y0 + i * c + .003, y0 + (i + 1) * c - .003, 0, d - (.02 if i % 2 else 0), "flrt" + ("b" if i else ""))
                w.box(m, mat, p - (.05 if s < 0 else 0), t + (.05 if s > 0 else 0), y1 - .16, y1 - .05, 0, d + .03, "flrtb")          # impost
                w.box(m, mat, p - (.065 if s < 0 else 0), t + (.065 if s > 0 else 0), y1 - .05, y1, 0, d + .045, "flrtb")
            else:
                w.box(m, mat, p + g, t - g, y0, y1, 0, d - .02, "flr")
        K.arch(m, w, r.u0, r.u1, y1, "round", mat, ring=jw - g, d=d - (0 if e else .02), stones=11, key=mat if e else None, hood=mat if e and q.teeth else None, effort=e)
    elif k == "fan":
        rise = q.rise / r.w
        for p, t in ((a, r.u0), (r.u1, b)):
            w.box(m, mat, p + g, t - g, y0, y1, 0, d, "flr")
            if e:
                lo, hi = (1, 0) if p < q.u else (0, 1)
                w.box(m, mat, p - .015 * lo, t + .015 * hi, y0, y0 + .24, 0, d + .02, "flrt")
                w.box(m, mat, p - .02 * lo, t + .02 * hi, y1 - .06, y1, 0, d + .025, "flrtb")
                c = K.Rect(p + jw * .2, t - jw * .2, y0 + .36, y1 - .18)
                _bead(m, w, c, mat, d)
        if e:
            K.arch(m, w, r.u0, r.u1, y1, "elliptic", mat, rise=rise * r.w, ring=jw, d=d, orders=[(jw * .45, d * .7), (jw * .55, d)], effort=1)
            K.keystone(m, w, q.u, y1 + q.rise - .01, y1 + q.rise + jw + .06, mat, .17, 0, d + .04, 2)
        else:
            K.arch(m, w, r.u0, r.u1, y1, "elliptic", mat, rise=rise * r.w, ring=jw - g, d=d, effort=0)


def _legs(r, y0):
    """The path round an opening for trim(), its legs down to the landing."""
    return [(r.u1, y0), (r.u1, r.y1), (r.u0, r.y1), (r.u0, y0)]


def _architrave(m, w, r, y0, width, d, mat, e):
    """Moulded trim up both sides and across the head, on plain plinth blocks."""
    prof = [(0, 0), (0, d * .65), (width * .38, d * .65), (width * .42, d * .8), (width * .72, d * .8), (width * .84, d), (width, d), (width, 0)] if e else \
           [(.003, 0), (.003, d), (width - .006, d), (width - .006, 0)]
    K.trim(m, w, _legs(r, y0), prof, mat, ends=False)
    for p, t in ((r.u0 - width - .015, r.u0), (r.u1, r.u1 + width + .015)) if e else ():
        w.box(m, mat, p, t, y0, y0 + .20, 0, d + .015, "flrt")


def _bead(m, w, r, mat, o, width=.022, h=.012):
    """A raised rim that makes a sunk panel of what it goes round (16 triangles)."""
    if r.w > .06 and r.h > .06:
        K.trim(m, w, [(r.u1, r.y0), (r.u1, r.y1), (r.u0, r.y1), (r.u0, r.y0)][::1], [(-width, 0), (-width * .5, h), (0, 0)], mat, closed=True, o=o)


# ---- lamps, numbers and what else hangs beside a door --------------------------------------------

def _lamps(mesh, ctx, q):
    """A lamp for every door: a lantern under the hood or in the crown of the arch, on the wall beside
    the case where a window or the party line leaves room for one, or else a drum in the head of the
    doorway (which some of the others have too)."""
    w, r, R, m = q.w, q.r, q.R, mesh.close
    hours, sides = (16.2, 30.5), 4 if q.r2.random() < .5 else 6
    if q.kind in ("slab", "gable", "copper"):
        yt = r.y1 + q.jw * (.8 if q.kind == "slab" else .85) + (.30 if q.kind == "slab" else .10)
        up = .435 if q.kind == "gable" else 0.0                              # from under the ridge: a gabled hood has no ceiling
        _pendant(ctx, m, w, q.u, yt + up, .33, .19 + up, hours, sides)
        return
    if q.shop:                                                               # over the door, on its panel
        y0, y1 = r.y1 + q.jw + .30, q.ys[1] - .28
        if y1 - y0 > .5:
            _wall_lamp(ctx, m, w.out(.05), q.u, (y0 + y1) / 2 + .06, hours, sides)
            return
    elif q.kind == "arch" and (R.random() < .6 or q.half + .25 > max(q.rooms)):
        _pendant(ctx, m, w, q.u, r.y1 + q.rise, -q.deep * .5, .16, hours, sides, .066, .17)
        return
    elif q.kind == "arch" or R.random() < .78:
        y = max(q.floor + 1.95, q.y0 + 2.1)
        first = 1 if q.du == q.hs["u0"] else -1                              # away from the party line and its pipe
        pipe = .21 if q.du in (q.hs["u0"], q.hs["u0"] + q.hs["n"] - 1) else 0
        for rad, tall in ((.082, .21), (.062, .18)):                         # a smaller one where the wall is narrow
            u = q.half + rad + .05
            fits = [s for s in (first, -first) if u + rad * 1.2 + .02 + (pipe if s != first else 0) <= q.rooms[s > 0]]
            if fits:
                both = len(fits) == 2 and (R.random() < .3 or q.ref == "way/495570628")
                for s in fits if both else fits[:1]:
                    _wall_lamp(ctx, m, w, q.u + s * u, y, hours, sides, rad, tall)
                return
    y, o = r.y1 + q.rise, -q.deep * .5
    K.lathe(m, w, (q.u, y - .022, o), [(.088, 0), (.088, .022)], "kit_black", sides=6, turn=30, caps=False)
    K.lathe(m, w, (q.u, y - .115, o), [(0, 0), (.055, 0), (.074, .093)], "kit_lamp", sides=6, turn=30, caps=False)
    _shine(ctx, w, q.u, y - .068, o, hours, 6, .066, .08)


def _pendant(ctx, m, w, u, yt, o, drop, hours, sides, r=.082, g=.21):
    """A lantern on a rod from the ceiling at yt, `drop` metres down to its cap."""
    y = yt - drop - g / 2 - .065
    w.box(m, "kit_black", u - .045, u + .045, yt - .015, yt, o - .045, o + .045, "flr")
    w.box(m, "kit_black", u - .006, u + .006, y + g / 2 + .065, yt, o - .006, o + .006, "flr")
    _lantern_body(m, w, u, y, o, sides, r, g)
    _shine(ctx, w, u, y, o, hours, sides, r, g)


def _wall_lamp(ctx, m, w, u, y, hours, sides, r=.082, g=.21):
    """A lantern standing on an iron arm."""
    o, y0 = r * 1.2 + .077, y - g / 2
    w.box(m, "kit_black", u - .035, u + .035, y0 - .15, y0 + .09, 0, .014, "flrb")
    K.tube(m, w, [(u, y0 + .03, .012), (u, y0 - .08, o * .45), (u, y0 - .09, o * .85), (u, y0 - .03, o)], K.flat_section(.018, .014), "kit_black", caps=False)
    _lantern_body(m, w, u, y, o, sides, r, g)
    _shine(ctx, w, u, y, o, hours, sides, r, g)


def _lantern_body(m, w, u, y, o, sides=6, r=.082, g=.21):
    """The glass of a lantern, its upright bars, cap and foot; a pane faces the street. y: the middle.
    The side of a square one that faces the wall is left out; of six, all but one show along the wall."""
    y0, y1, turn, iron, back = y - g / 2, y + g / 2, 180 / sides, "kit_black", sides > 4
    K.lathe(m, w, (u, y0, o), [(r, 0), (r, g)], "kit_lamp", sides=sides, turn=turn, back=back, caps=False)
    K.lathe(m, w, (u, y1, o), [(r * .9, 0), (r * 1.2, 0), (r * 1.16, .018), (0, .085)], iron, sides=sides, turn=turn, back=back)
    K.lathe(m, w, (u, y0 - .035, o), [(0, 0), (r * 1.06, .035)], iron, sides=sides, turn=turn, back=back, caps=False)
    for k in range(sides):                                                   # a bar on every corner the street sees
        a = math.radians(turn + 360 * k / sides)
        if math.cos(a) < -.6:
            continue
        x, z, t = u + math.sin(a) * (r + .010), o + math.cos(a) * (r + .010), .011
        w.face(m, iron, [(x - math.cos(a) * t, y0, z + math.sin(a) * t), (x + math.cos(a) * t, y0, z - math.sin(a) * t),
                         (x + math.cos(a) * t, y1, z - math.sin(a) * t), (x - math.cos(a) * t, y1, z + math.sin(a) * t)])


def _shine(ctx, w, u, y, o, hours, sides=6, r=.082, g=.21):
    """The panes of a lantern that face the street, lit."""
    if ctx.lit is None:
        return
    f = math.pi / sides
    for k in (-1, 0, 1):
        (ax, az), (bx, bz) = ((u + math.sin(2 * f * k + s) * (r + .002), o + math.cos(2 * f * k + s) * (r + .002)) for s in (-f * .88, f * .88))
        ctx.lit.wall("lit_warm", w.at(ax, az), w.at(bx, bz), y - g / 2 + .004, y + g / 2 - .004, (hours[0], hours[0], hours[1], hours[1]))


def _number(q):
    """The first number of the address, digits only; "" when the map has none. One a building."""
    ref = q.ref
    if getattr(q.v, "_numbered", False):
        return ""
    q.v._numbered = True
    return "" if ref in ("way/29627896", "way/836247399") else _first(q.v)


def _jamb(q):
    """How far the face of the case stands out beside the door, and how wide it is there."""
    return ({"frame": .10, "flat": .10, "arch": .13, "label": .12, "fan": .12, "consoles": .12, "slab": .12, "gable": .105, "copper": .105}.get(q.kind, .15),
            {"consoles": .8, "slab": .8, "gable": .85, "copper": .85}.get(q.kind, 1.0) * q.jw)


def _small(mesh, q):
    """Number, bell or entry panel, boot scraper, mail box."""
    w, r, R, m = q.w, q.r, q.r2, mesh.close
    face, wide = _jamb(q)
    text = _number(q)
    if text:
        ink = "kit_brass" if q.colour in ("row_door_black", "row_door_green", "rows_entrances_blue", "rows_entrances_walnut", "kit_oak") else "kit_plate"
        where = R.choice(("transom", "transom", "wall", "leaf")) if q.transom >= .2 else R.choice(("wall", "leaf"))
        if q.leaf == "glazed" and q.transom >= .2 or q.shop:
            where = "transom" if q.transom >= .2 else where
        if where == "transom":
            x = q.u if q.lights % 2 else q.u - (r.w - 2 * JAMB) / 2 / q.lights
            fits = ((r.w - 2 * JAMB) / q.lights - .08) / (.77 * len(text) - .05)                  # between two bars, not across them
            K.numerals(m, w.out(-q.deep), x, r.y0 + q.height + 2 * JAMB + q.transom / 2, text, min(.16, q.transom * .45, fits), "kit_brass", o=.040, effort=1)
        elif where == "wall" and len(text) * .075 < wide - .02:
            K.numerals(m, w.out(face + (.003 if q.kind != "pilasters" else .0)), r.u1 + wide / 2, q.floor + 1.62, text, .09, "kit_iron" if q.trim != "row_trim_brown" else "kit_brass", effort=1)
        elif where == "leaf" or q.leaf == "glazed":
            u = q.u if not q.pair else r.u1 - JAMB - q.width / 2
            if q.leaf == "glazed":
                K.numerals(m, w.out(-q.deep), q.u, r.y1 - JAMB / 2 - .012, text, .05, "kit_brass", o=.083, effort=1)
            else:
                K.numerals(m, w.out(-q.deep), u, r.y0 + q.height * .955, text, .07, ink, o=.037, effort=1)
        else:
            K.number_plate(m, w, r.u1 + q.jw + .17, q.floor + 1.62, text, .085, effort=1) if q.room > q.half + .3 else None
    u, y = r.u0 - wide / 2, q.floor + 1.32
    if q.kind == "blocks":                                                   # between two of its blocks
        u, y, face = r.u0 - (q.jw - .05) / 2, q.y0 + (r.y1 - q.y0) * .5, .093
    if q.school:
        x = r.u0 - q.jw - .15                                                # on the brick beside the case, or on its jamb
        x, o = (x, 0) if q.u - x < q.room - .10 else (u, face)
        plate = "kit_steel" if R.random() < .6 else "kit_brass"
        if o == 0 or wide >= .15:                                            # (a narrow jamb has the card reader alone)
            K.intercom(m, w.out(o), x, y, (1, 4), plate, effort=2)
        K.bell_push(m, w.out(face if q.kind != "blocks" else .15), u, y - .24 if q.kind != "blocks" else y - (r.y1 - q.y0) / 7, kind="reader", effort=2)
    else:
        K.bell_push(m, w.out(face), u, y - .15, "kit_brass", effort=2)
        if R.random() < .3 and q.n:                                          # a mail box on the wall
            x = r.u0 - q.jw - (.24 if q.du == q.hs["u0"] else .30)           # (clear of the rain pipe at the party line)
            if q.u - x < q.room - .16:
                y = q.floor + .95
                w.box(m, "kit_black", x - .15, x + .15, y, y + .19, 0, .104, "flrb")
                w.bracket(m, "kit_black", [(.105, y + .185), (.118, y + .20), (0, y + .25)], x - .16, x + .16)
    if q.n >= 2 and R.random() < .45:
        s = R.choice((-1, 1))
        K.boot_scraper(m, w, q.u + s * (HALF - .17), q.land - .10, q.y0)


def _along(w, p):
    """Where a plan point stands on a wall: (u, o)."""
    x, y = p[0] - w.a[0], p[1] - w.a[1]
    return x * w.eu[0] + y * w.eu[1], x * w.n[0] + y * w.n[1]


def _dark(ctx, q):
    """The shop's light, one plate from end to end of the front, stops at the pier with the house door."""
    if ctx.lit is None:
        return
    lo, hi, more = *q.pier, []
    for mat, p in ctx.lit.prims.items():
        for b in range(getattr(ctx, "lit_start", {}).get(mat, 0), p.n, 4):
            at = [_along(q.w, (p.pos[3 * i], -p.pos[3 * i + 2])) for i in range(b, b + 4)]
            u0, u1, o, y0, y1 = min(at)[0], max(at)[0], at[0][1], min(p.pos[3 * b + 1:3 * b + 12:3]), max(p.pos[3 * b + 1:3 * b + 12:3])
            if max(abs(x[1]) for x in at) > .3 or u1 <= lo or u0 >= hi or y0 > q.ys[1]:
                continue
            uv = p.uv[2 * b], p.uv[2 * b + 2], p.uv[2 * b + 1], p.uv[2 * b + 5]
            more += [(mat, q.w.at(a, o), q.w.at(t, o), y0, y1, uv) for a, t in ((u0, lo), (hi, u1)) if t - a > .2]
            for i in range(b, b + 4):                                        # the schedule write_lit_bin leaves out
                p.uv[2 * i], p.uv[2 * i + 1] = G.LIT_SKIP_SCHEDULE
    for x in more:
        ctx.lit.wall(*x)


def _shopfront(mesh, w, s, ends, doors, R):
    """The frame of a painted shop window: panelled bulkhead, uprights where they are painted, a transom
    bar, the head, and a plain board over it all; clear of the piers at the house door and, `ends` wide, at
    both ends."""
    m, h = mesh.close, s.y1 - s.y0
    px = lambda row: s.y1 - h * row / G.BAND_H
    mat = R.choice(("kit_black", "kit_bronze", "kit_green", "kit_oak"))
    gaps = [(u - .01, t + .01) for q in doors for u, t in (sorted(_along(w, q.w.at(x))[0] for x in q.pier),)]
    lines = [w.L * (i + x / G.TEX_W) / s.nb for i in range(s.nb) for x in (1.5, 65.5)]
    for a, b in w.spans(gaps, ends, w.L - ends, .3):
        r = K.Rect(a, b, s.y0, px(12.5))
        K.storefront(m, w, r, mat, [(x - a) / (b - a) for x in lines if a + .3 < x < b - .3], r.y1 - .55, px(57.5) - s.y0, mat, beads=False, effort=2)
        w.box(m, mat, a, b, r.y1, r.y1 + .05, 0, .13, "flrb")
        _bead(m, w, K.Rect(a + .03, b - .03, r.y1 + .10, s.y1 - .20), mat, .004, .04, .025)


# ---- the stoop's near parts -----------------------------------------------------------------------

def _rake(w, m, mat, u, o0, y0, o1, y1, k=.02, h=.03, faces="lrt"):
    """A bar running out from the wall at u, level or sloping, k to each side and h high."""
    a, b = u - k, u + k
    if "l" in faces:
        w.face(m, mat, [(a, y0, o0), (a, y1, o1), (a, y1 + h, o1), (a, y0 + h, o0)])
    if "r" in faces:
        w.face(m, mat, [(b, y1, o1), (b, y0, o0), (b, y0 + h, o0), (b, y1 + h, o1)])
    if "t" in faces:
        w.face(m, mat, [(a, y1 + h, o1), (b, y1 + h, o1), (b, y0 + h, o0), (a, y0 + h, o0)])
    if "b" in faces:
        w.face(m, mat, [(a, y0, o0), (b, y0, o0), (b, y1, o1), (a, y1, o1)])


def _stick(w, m, mat, u, o, y0, y1, k=.008, back=True):
    """One iron bar of three faces, an arris to the street (6 triangles, 4 without its back)."""
    f, b = o + k, o - k * .7
    w.face(m, mat, [(u - k, y0, b), (u, y0, f), (u, y1, f), (u - k, y1, b)])
    w.face(m, mat, [(u, y0, f), (u + k, y0, b), (u + k, y1, b), (u, y1, f)])
    if back:
        w.face(m, mat, [(u + k, y0, b), (u - k, y0, b), (u - k, y1, b), (u + k, y1, b)])


def _tip(w, m, mat, u, o, y, h=.075, k=.017):
    """A spear point (2 triangles; like the pickets, it has no back)."""
    w.face(m, mat, [(u - k, y, o - .008), (u, y - .012, o + .012), (u, y + h, o)])
    w.face(m, mat, [(u, y - .012, o + .012), (u + k, y, o - .008), (u, y + h, o)])


def _ball(w, m, mat, u, y, o, r=.032):
    K.lathe(m, w, (u, y, o), [(r * .55, 0), (r, r * .95), (0, r * 2.15)], mat, sides=5, back=True, caps=False)


def _stoop(mesh, q):
    """Nosings, copings, piers and the handrails."""
    w, u, n, y0, land, D, R = q.w, q.u, q.n, q.y0, q.land, q.D, q.r2
    m, det, mat, iron = mesh.close, mesh.detail, K.laid(q.stone), "ord_iron"
    hw = HALF + (.1 if q.steps == "open" else 0)
    for k in range(n):
        y, o = y0 - k * RISER, land + k * TREAD
        x = .02 if q.steps == "open" else 0
        w.bracket(m, mat, [(o + .025, y - .045), (o + .025, y + .002), (o - .05, y + .003)], u - hw - x, u + hw + x, caps=q.steps == "open")
    ct = .12
    if q.steps != "open":
        flat = q.steps == "block" or n == 1
        top_out = y0 + ct if flat else RISER + ct
        for s in (-1, 1):
            c = u + s * (hw + CHEEK / 2)
            if flat:
                w.box(m, mat, c - CHEEK / 2 - .025, c + CHEEK / 2 + .025, y0 + ct, y0 + ct + .055, 0, D + .03, "flrt")
                w.box(det, mat, c - CHEEK / 2, c + CHEEK / 2, y0 + ct, y0 + ct + .05, 0, D + .015, "flrt")
            else:
                run = [(0, y0 + ct), (land, y0 + ct), (D - .20, RISER + ct + .20 * RISER / TREAD)]
                K.cheek_coping(m, w, c, run, CHEEK, .025, .05, mat, effort=1)
                a, b, o0, o1 = c - .125, c + .125, D - .21, D + .035                                 # the pier at the foot
                yp = RISER + ct + .19
                w.box(det, mat, a, b, -.05, yp, o0, o1, "flrt")
                w.box(m, mat, a - .022, b + .022, yp, yp + .05, o0 - .022, o1 + .022, "flrkb")
                K.lathe(m, w, (c, yp + .05, (o0 + o1) / 2), [(.147 * 2 ** .5, 0), (.05, .035)], mat, sides=4, turn=45, back=True)
    if q.steps == "block":
        if n >= 2 and R.random() < .75:
            for s in (-1, 1):                                                                        # a tub with a clipped shrub on each block
                _tub(m, w, u + s * (hw + CHEEK / 2), y0 + ct + .055, D - .12, R)
        if n < 4:
            return
    if n == 1:
        return
    # the handrails
    inside, (face, wide) = q.steps == "block", _jamb(q)
    foot = lambda o: y0 + (0 if o <= land else -(o - land) * RISER / TREAD)
    for s in (-1, 1):
        if inside:
            c, up, end = u + s * (hw - .06), 0.0, D - .06
        elif q.steps == "open":
            c, up, end = u + s * (hw - .07), 0.0, D - .06
        else:
            c, up, end = u + s * (hw + CHEEK / 2), ct + .05, D - .088
        h = .90
        yl, ye = foot(0) + h + (up * .4), foot(end) + h + (up * .4)
        post = RISER + ct + .19 + .085 if up else foot(end) - .0
        for x0, y_0, x1, y_1 in ((.01, yl, land, yl), (land, yl, end, ye)):
            _rake(w, det, iron, c, x0, y_0, x1, y_1, .018, .022, "lrt")
            _rake(w, m, iron, c, x0, y_0 + .018, x1, y_1 + .018, .024, .010, "lrt")
        o = face if abs(c - u) < q.r.w / 2 + wide - .01 else 0                                       # the rose, on the case or on the wall beside it
        w.box(m, iron, c - .036, c + .036, yl - .026, yl + .056, max(0, o - .03), o + .014, "ft" + "lr"[s > 0])
        w.box(det, iron, c - .02, c + .02, post if up else foot(end) - RISER, ye + .06, end - .02, end + .02, "flr")
        _ball(w, m, iron, c, ye + .06, end)
        w.box(m, iron, c - .045, c + .045, post, post + .012, end - .045, end + .045, "flrt")
        lo = .10 if not up else .07
        base = lambda o: foot(o) + up
        if q.rail_low:
            for x0, x1 in ((.01, land), (land, end)):
                _rake(w, m, iron, c, x0, base(x0) + lo, x1, base(x1) + lo, .012, .014, "lrt")
        k = max(3, round(end / q.rail_pitch))
        for j in range(1, k):
            o = end * j / k
            if q.steps == "cheek" or q.rail_low:
                yb = base(o) + (lo if q.rail_low else 0)
            else:                                                                                    # standing on its tread
                yb = y0 - (0 if o <= land else math.ceil((o - land) / TREAD - 1e-6) * RISER)
            _stick(w, m, iron, c, o, yb, foot(o) + h + up * .4 + .004)
        if q.scroll:                                                                                 # a scroll at the newel
            K.tube(m, w, [(c, ye + .01, end + .015), (c, ye - .02, end + .07), (c, ye - .08, end + .085), (c, ye - .11, end + .045), (c, ye - .085, end + .02)],
                   K.flat_section(.024, .010), iron, caps=False)


def _tub(m, w, u, y, o, R):
    """A tub with a clipped evergreen: a ball or a cone."""
    pot = R.choice(("kit_pot", "kit_black", "kit_lead"))
    K.lathe(m, w, (u, y, o), [(.085, 0), (.12, .20), (.135, .20), (.135, .235), (.115, .235)], pot, sides=8, back=True, caps=False)
    prof = [(.11, 0), (.165, .10), (.17, .20), (.12, .31), (0, .36)] if R.random() < .5 else [(.12, 0), (.15, .07), (.10, .34), (0, .62)]
    K.lathe(m, w, (u, y + .21, o), prof, "row_shrub", sides=7, turn=R.random() * 50, back=True)
    _leaves(m, w, (u, y + .21, o), prof, 54, random.Random(G.h32("leaves|%.2f|%.2f" % w.at(u, o))))


def _leaves(m, w, c, prof, n, R):
    """Leaves that stand off a clipped shrub, so that neither its outline nor its colour is that of the
    turned body under them. One triangle each."""
    size = [(r0 + r1) * math.hypot(r1 - r0, t1 - t0) for (r0, t0), (r1, t1) in zip(prof, prof[1:])]
    for i in range(n):
        j = R.choices(range(len(size)), size)[0]
        (r0, t0), (r1, t1) = prof[j], prof[j + 1]
        f, a, L = R.random(), 2.39996 * i + R.uniform(-.3, .3), math.hypot(r1 - r0, t1 - t0)
        r, nr, nt = (r0 + (r1 - r0) * f) * .97, (t1 - t0) / L, (r0 - r1) / L
        sa, ca, th, z = math.sin(a), math.cos(a), R.uniform(0, 6.283), R.uniform(.026, .046)
        out, e1 = (sa * nr, nt, ca * nr), (ca, 0, -sa)                       # away from the shrub, round it,
        e2 = (-sa * nt, nr, -ca * nt)                                        # and up it
        p = (c[0] + sa * r, c[1] + t0 + (t1 - t0) * f, c[2] + ca * r)
        at = lambda x, y_, z_: tuple(p[k] + (e1[k] * math.cos(th) + e2[k] * math.sin(th)) * x + (e2[k] * math.cos(th) - e1[k] * math.sin(th)) * y_ + out[k] * z_ for k in range(3))
        w.face(m, R.choice(("kit_vine", "kit_vine", "row_shrub", "kit_vine_dark")), [at(-z * .5, -z * .45, .002), at(z, 0, .020), at(-z * .5, z * .45, .004)])


# ---- the areaway --------------------------------------------------------------------------------

def _goes_on(ctx, q, end):
    """The building that stands at this end of the front (0: its left, 1: its right), or None."""
    u = -.7 if end == 0 else q.L + .7
    key = next((k for k in (ctx.footprint_at(q.w.at(u, o)) for o in (-1.0, -.3)) if k is not None), None)
    return key and key.split("#")[0]


def _areaway(mesh, ctx, q):
    """The railing on its kerb, its gate, and what lies behind it."""
    w, m, det, ra, R, iron = q.w, mesh.close, mesh.detail, q.ra, q.r2, "ord_iron"
    style = getattr(q, "fence", None) or q.r2.choice(("spear", "plain", "ball"))
    parts = _pieces(q)
    gate = R.random() < .3 and q.u is not None
    for a, b, s in parts:
        # which ends stand free: a terrace's last house has its railing turned back to the wall
        free = {0: a < .01 and _last(q, 0), 1: b > q.L - .01 and _last(q, 1)}
        _kerb(mesh, w, a, b, ra, free)
        if b > q.L:                                                          # the slit that two outlines may leave between them is paved too
            d = next((.05 * k for k in range(1, 9) if (ctx.footprint_at(w.at(q.L + .1, -.05 * k)) or q.ref).split("#")[0] != q.ref), None)
            if d:                                                            # (as deep as the walls stand before their footprints)
                _lid(w, m, "row_area", q.L - .02, q.L + .17, .021, -d, 0)
        if s:                                                                # its end shows past the foot of the stoop
            u, y = b if s == 1 else a, [(ra - .02, -.03), (ra + .113, -.03), (ra + .113, .155), (ra - .02, .155)]
            w.face(m, "row_trim_brown", [(u, yy, o) for o, yy in (y[::-1] if s == 1 else y)])
        sides = [(ra, a, b, None)]
        # posts: one at the left end, one at the stoop, one at a free end, others between
        posts = {round(a + .03, 3)} if b - a > .1 else set()
        if (s == 1 or free[1]) and b - a > .5:
            posts.add(round(b - .03, 3))
        g = None
        if gate and b - a > 1.7 and s:
            x = b - .95 if s == 1 else a + .15
            g = (x, x + .78)
            posts.update((round(g[0], 3), round(g[1], 3)))
            gate = False
        ps = sorted(posts)
        for p, t in list(zip(ps, ps[1:] + [b])):
            k = int((t - p) / 2.3)
            posts.update(round(p + (t - p) * i / (k + 1), 3) for i in range(1, k + 1))
        for p in posts:
            _stick(w, det, iron, p, ra, .15, 1.0, .022, back=False)
            if style == "plain":
                w.box(m, iron, p - .028, p + .028, 1.0, 1.02, ra - .028, ra + .028, "flrt")
                continue
            w.box(m, iron, p - .034, p + .034, .15, .18, ra - .034, ra + .034, "ft")
            if style == "ball":
                _ball(w, m, iron, p, 1.0, ra, .034)
            else:
                K.lathe(m, w, (p, 1.0, ra), [(.014, 0), (.032, .05), (0, .15)], iron, sides=4, turn=45, back=True, caps=False)
        k = max(1, round((b - a) / .163))
        for j in range(k):
            u = a + (b - a) * (j + .5) / k
            if any(abs(u - p) < .035 for p in posts):
                continue
            high = style == "spear" or style == "ball" and j % 2
            _stick(w, m, iron, u, ra, .16, 1.0 if high else .91, back=False)
            if high and style == "spear":
                _tip(w, m, iron, u, ra, 1.0)
            elif high:
                w.face(m, iron, [(u - .013, 1.0, ra), (u + .013, 1.0, ra), (u, 1.03, ra + .004)])
        if g:                                                                # hinges, latch and a brace
            u0, u1 = g
            for y in (.34, .80):
                w.box(m, iron, u0 - .03, u0 + .05, y - .02, y + .02, ra + .02, ra + .032, "flrt")
            w.box(m, iron, u1 - .09, u1 + .03, .66, .70, ra + .012, ra + .034, "flrt")
            K.tube(m, w, [(u0 + .03, .27, ra - .015), (u1 - .03, .88, ra - .015)], K.flat_section(.022, .01), iron, caps=False)
        for end, u in ((0, a + .03), (1, b - .03)):
            if not free[end]:
                continue
            _across(mesh, w, u, 0, ra)                                       # the return to the wall
        _behind(mesh, q, a, b, s, R)


def _kerb(mesh, w, a, b, ra, free=()):
    """The kerb along the areaway and the rails on it, without the bar that is on the main mesh. free: which
    ends ({0: .., 1: ..}) turn a corner; there the kerb runs on to the outside of the one that _across() lays."""
    m, det, iron, stone = mesh.close, mesh.detail, "ord_iron", "row_trim_brown"
    x0, x1 = (a - .06 if free and free[0] else a), (b + .06 if free and free[1] else b)
    lip = [(ra + .10, .10), (ra + .115, .105), (ra + .115, .15), (ra + .09, .162), (ra - .10, .162)]
    w.box(det, stone, x0, x1, -.03, .15, ra - .10, ra + .10, "ft")
    w.bracket(m, stone, lip, x0, x1, caps=False)
    for u, side in ((x0, -1), (x1, 1)):
        if free and free[side > 0]:
            _side(w, m, stone, u, [(ra - .01, -.03), (ra + .10, -.03)] + lip[:4] + [(ra - .01, .162)], side)
    w.box(det, iron, a, b, .235, .255, ra - .008, ra + .008, "f")
    w.box(m, iron, a, b, .23, .258, ra - .012, ra + .012, "fkt")
    w.box(m, iron, a, b, .90, .935, ra - .016, ra + .012, "k")


def _between(mesh, p, t):
    """Kerb and railing across the gap that is left where two fronts meet at an angle, between the ends
    p and t of their lines."""
    w = K.Wall(p, t, tops=True)
    _kerb(mesh, w, 0, w.L, 0)
    w.rect(mesh, "ord_iron", 0, w.L, .90, .935, .012)
    _lid(w, mesh, "ord_iron", 0, w.L, .935, -.016, .012)
    for i in range(round(w.L / .16)):
        _stick(w, mesh.close, "ord_iron", (i + .5) * w.L / round(w.L / .16), 0, .16, .91, back=False)


def _across(mesh, w, u, o0, o1):
    """A stretch of railing that runs out from the wall, at u, on its kerb."""
    for y, h, tier in ((.90, .035, mesh), (.23, .028, mesh.detail)):
        _rake(w, tier, "ord_iron", u, o0, y, o1, y, .014, h, "lrt")
    _rake(w, mesh.detail, "row_trim_brown", u, o0, -.03, o1, -.03, .09, .18, "lrt")
    n = max(1, round((o1 - o0) / .15))
    for j in range(0 if o0 > .05 else 1, n):
        _stick(w, mesh.close, "ord_iron", u, o0 + (o1 - o0) * j / n, .16, .91)


def _joints(mesh, ctx, todo):
    """Where two fronts meet, their railings may run on different lines, or one of them has none: a
    short return joins them, or takes the railing back to the wall. The second of the two draws it."""
    ends = ctx.__dict__.setdefault("rows_entrances_ends", [])
    for q in todo:
        for end, y0, y1, o in q.last:
            pts = [q.w.at(u, 0) for u in ((q.L - .27, q.L + .02) if end else (-.02, .27))]
            K.sweep(mesh.close, pts, [(o, 0), (o, .5 * (y1 - y0)), (.45 * o, .78 * (y1 - y0)), (0, y1 - y0 + .035)], G.row_trim_mat(q.v, q.pat), y0, ends=False)
        parts = _pieces(q) if q.ra else []
        for end in (0, 1):
            u = q.L * end
            if abs(q.span[end] - u) > .01:                                   # another house of this front stands there
                continue
            at = next(((a, b, s) for a, b, s in parts if (a < .01 if end == 0 else b > q.L - .01)), None)
            here = Entry()
            here.q, here.u, here.p, here.met = q, u, q.w.at(u, 0), False
            here.ra = q.ra if at else 0
            here.stoop = q.D if q.u is not None and q.n and abs(q.u - u) < q.out + .5 else 0
            for x in ends:
                du, do = _along(q.w, x.p)
                if x.met or abs(du - u) > .7 or abs(do) > 6 or x.q.w.n[0] * q.w.n[0] + x.q.w.n[1] * q.w.n[1] < .3:
                    continue
                x.met = here.met = True
                f, g = (here, x) if here.ra else (x, here)                   # f has a railing
                if not f.ra:
                    break
                w = f.q.w
                o0, o1 = sorted((_along(w, g.q.w.at(g.u, g.ra))[1], f.ra))
                in_ = .03 if f.u < .01 else -.03
                left, right = (g, f) if f.u > .01 else (f, g)                # (as seen from the street: right's line ends where left's begins)
                if g.ra and left.u < .01 < right.u and abs(o1 - o0) < .3:
                    p, t = right.q.w.at(right.u, right.ra), left.q.w.at(0, left.ra)
                    if _along(right.q.w, t)[0] - right.u > .115:
                        _between(mesh, p, t)
                back = _along(w, g.p)[1]                                     # how far the other front stands before this one
                if abs(o1 - o0) > 2.5:                                       # too far apart: the one in front goes back to its wall
                    f = f if back < 0 else g
                    if f.ra:
                        _across(mesh, f.q.w, f.u + (.03 if f.u < .01 else -.03), 0, f.ra)
                elif (g.ra and o1 - o0 > .06) or (not g.ra and max(back, back + g.stoop) < f.ra - .3 and o1 - o0 > .3):
                    _across(mesh, w, f.u + in_, o0, o1)
                break
            ends.append(here)


def _behind(mesh, q, a, b, s, R):
    """The areaway's floor and what the house keeps on it."""
    w, m, det, ra = q.w, mesh.close, mesh.detail, q.ra
    y, o1 = .024, ra - .12
    kind = "bed" if q.pat.get("shrubs") else R.choice(("flags", "flags", "bed", "bed", "bins", "hedge", "plain"))
    if q.ref == "way/1189253159":                            # 728: people walk through to the two shop doors (comm_shops.py)
        kind = "flags"
    joint = "kit_mortar"
    bows = [((b0 + .12) * q.unit, (b1 - .12) * q.unit) for b0, b1 in q.hs["bows"]]
    if kind != "hedge":
        n = max(1, round((b - a) / .75))
        for i in range(1, n):
            x = a + (b - a) * i / n
            _lid(w, m, joint, x - .005, x + .005, y, .02, o1)
        for f in (.36, .70):
            _lid(w, m, joint, a, b, y, o1 * f - .005, o1 * f + .005)
    # the drain
    x = (b - .5 if s == 1 else a + .5) if s else (a + b) / 2
    if b - a > 1.4:
        _lid(w, m, "kit_iron", x - .13, x + .13, y + .004, o1 - .42, o1 - .16)
        for i in range(4):
            _lid(w, m, "kit_dark", x - .10, x + .10, y + .006, o1 - .40 + i * .06, o1 - .375 + i * .06)
    if b - a < 1.0:
        return
    if kind in ("bed", "hedge"):
        # a strip of planting along the inside of the railing
        p, t = a + .12, b - .12
        wide = .42 if o1 > 1.2 else .3
        w.box(det, "kit_soil", p, t, .0, .09, o1 - wide, o1, "ft")
        w.box(m, "row_trim_brown", p, t, 0, .12, o1 - wide - .06, o1 - wide, "fkt")
        if kind == "hedge":
            n = max(2, round((t - p) / .55))
            h = R.uniform(.55, .72)
            w.box(det, "row_shrub", p + .02, t - .02, .08, h - .04, o1 - wide + .04, o1 - .04, "flrt")
            for i in range(n):                                               # clipped, but not by a ruler
                x0, x1 = p + (t - p) * i / n, p + (t - p) * (i + 1) / n
                j = R.uniform(-.02, .02)
                w.box(m, "row_shrub", x0 + .008, x1 - .008, .09, h + j, o1 - wide + .015 + j, o1 - .015 + j, "flrkt")
        else:
            n = max(2, round((t - p) / R.uniform(.64, .84)))
            for i in range(n):
                x, r = p + (t - p) * (i + .5) / n, R.uniform(.13, .20)
                h = R.uniform(.26, .55)
                c, prof = (x, .07, o1 - wide / 2 + R.uniform(-.04, .04)), [(r * .6, 0), (r, h * .45), (r * .7, h * .85), (0, h)]
                K.lathe(m, w, c, prof, R.choice(("row_shrub", "row_shrub", "kit_shrub", "kit_shrub_dark")), sides=6, turn=R.random() * 60, back=True)
                _leaves(m, w, c, prof, 34, random.Random(G.h32("bed leaves|%.2f|%.2f" % w.at(x, c[2]))))
            w.box(det, "row_shrub", p + .15, t - .15, .08, .24, o1 - wide + .12, o1 - .12, "ft")
    elif kind == "bins":
        n = R.choice((1, 2, 2, 3))
        x = (b - .45 if s == 1 else a + .45)
        for i in range(n):
            c = x - i * .62 * (1 if s == 1 else -1)
            if c < a + .35 or c > b - .35 or any(p - .3 < c < t + .3 for p, t in bows):
                break
            _bin(m, w, c, .024, .42, R.choice(("rows_entrances_bin", "kit_black", "kit_door_blue")))


def _bin(m, w, u, y, o, mat):
    """A wheeled bin with its lid, back to the wall."""
    t = K.Wall(w.a, w.b, tops=True)
    a, d, h = .25, .27, .92
    for s in (-1, 1):
        pts = [(u + s * a * .84, y + .05, o - d * .84), (u + s * a * .84, y + .05, o + d * .80), (u + s * a, y + h, o + d), (u + s * a, y + h, o - d)]
        t.face(m, mat, pts if s < 0 else pts[::-1])
    t.face(m, mat, [(u - a * .84, y + .05, o + d * .80), (u + a * .84, y + .05, o + d * .80), (u + a, y + h, o + d), (u - a, y + h, o + d)])
    t.bracket(m, mat, [(o + d + .03, y + h - .02), (o + d + .035, y + h + .02), (o + d * .5, y + h + .07), (o - d, y + h + .05)], u - a - .02, u + a + .02)
    for s in (-1, 1):
        K.lathe(m, w, (u + s * (a - .04) - .03, y + .09, o - d + .02), [(.09, 0), (.09, .06)], "kit_rubber", axis="u", sides=8, back=True)
    w.box(m, mat, u - a + .03, u + a - .03, y + h - .06, y + h - .03, o - d - .06, o - d - .035, "flrtk")


# ---- the basement windows ------------------------------------------------------------------------

def _basement(mesh, b, ctx):
    """Brownstone round every raised-basement window on an open wall, and iron bars let into it, each
    in front of the bar that is painted there. The backs get a sill and a lintel, some their bars."""
    m, det = mesh.close, mesh.detail
    ahead = [q.w.n for q in _TODO]
    R = K.rng(b, "basement")
    look = R.choice(("bars", "bars", "cross", "frame"))
    stone = K.laid("ord_brownstone") if R.random() < .75 else "row_trim_brown"
    barred, iron = R.random() < .16, "ord_iron"
    if (G.ROWS_KNOWN.get(b.ref) or {}).get("cream"):
        stone = "trim_stone"
    faces = K.painted(mesh, ctx)
    _corner_course(mesh, ctx, faces)
    for f in faces:
        if f.ahead < 1.5 and not any(math.dist(f.w.a, q.w.a) + math.dist(f.w.b, q.w.b) < .1 for q in _TODO if q.shop):    # (an oriel overhead)
            continue
        _SHOPS.extend((f.w, s) for s in f.storeys if s.band == G.B_SHOP)
        w = f.w
        front = f.ahead > 3 and any(w.n[0] * n[0] + w.n[1] * n[1] > .35 for n in ahead)
        for s in f.storeys:
            if s.band != G.B_ORD_BASE:
                continue
            for r in s.windows:
                if r.w < .25 or r.h < .25:
                    continue
                c = min(.11, r.u0 - .012, w.L - r.u1 - .012)
                c, d, h = (c if c > .03 else 0), .06, min(.16, s.y1 - .11 - r.y1)
                a, z = r.u0 - c, r.u1 + c
                under = "b" if r.y1 > 1.5 else ""                              # no eye gets below the head of a low one
                if not front:
                    if f.ahead < 3:                                            # a gap between two houses
                        continue
                    w.box(m, stone, a, z, r.y1, r.y1 + h, 0, d, "f" + (under or "t"))
                    w.bracket(m, stone, [(d, r.y0 - .10), (d, r.y0 - .02), (0, r.y0 + .004)], a, z, caps=False)
                    if not barred or f.ahead < 8:
                        continue
                else:
                    # a lintel, two jambs, a sill with a wash
                    for p, t, sides in ((a, r.u0, "fl"), (r.u1, z, "fr")) if c else ():
                        w.box(m, stone, p, t, r.y0, r.y1, 0, d + .003, sides)
                    w.box(m, stone, a - .02 * (c > .1), z + .02 * (c > .1), r.y1, r.y1 + h, 0, d + .012, "flrt" + under)
                    w.bracket(m, stone, [(0, r.y0 - .10), (d + .05, r.y0 - .10), (d + .05, r.y0 - .025), (0, r.y0 + .004)], a - .01 * (c > 0), z + .01 * (c > 0))
                    w.box(det, stone, a, z, r.y0 - .10, r.y0 - .02, 0, d + .02, "f")
                px, py = r.w / 56, r.h / 30                                    # how paint_ordinary_bands() laid it out
                for i in range(7):
                    x = r.u0 + (7 + 7 * i) * px
                    if front and look != "frame":
                        _stick(w, m, iron, x, .012, r.y0, r.y1, px * 1.05, back=False)
                    else:
                        w.rect(m, iron, x - px, x + px, r.y0, r.y1, .014)
                for y in (r.y1 - 3.5 * py, r.y1 - 26.5 * py) + ((r.u and r.y1 - 15 * py,) if look == "cross" and front else ()):
                    w.box(m, iron, r.u0, r.u1, y - py * .55, y + py * .55, 0, .030, "ft" if front else "f")
                if look == "frame" and front:
                    K.frame(m, w, iron, r, r.grow(-.028), .034, 0, returns="")


def _corner_course(mesh, ctx, faces):
    """Where a row ends at a side street, the stone course over the basement goes on round the corner and
    along the side as far as the back: the wall itself has only a painted one, brownstone on every house."""
    q = next((q for q in _TODO if not q.shop), None)
    if q is None or not q.v.ord.get("rows") or len(q.ys) < 3:
        return
    line = q.v.ord.get("line") or [q.e]
    y1, h, d = q.ys[1] - .01, (q.ys[1] - q.ys[0]) * 6 / G.BAND_H - .01, .1
    for right in (False, True):
        e = line[-1 if right else 0]
        p, n = e["b" if right else "a"], K.Wall(e["a"], e["b"]).n
        pts = [K.Wall(e["a"], e["b"]).at(e["L"] - .05 if right else .05), p]
        while True:
            f = next((f for f in faces if math.dist(f.w.a if right else f.w.b, pts[-1]) < .03 and f.w.L > .05), None)
            if f is None or f.storeys[0].band != G.B_ORD_BASE or f.ahead < 2.5 or f.w.n[0] * n[0] + f.w.n[1] * n[1] < -.5 or len(pts) > 40:
                break
            k = max(1, round(f.w.L / .25))                                   # as far as the house next door stands clear of it
            t = next((i / k for i in range(k + 1) if ctx.footprint_at(f.w.at(f.w.L * (i / k if right else 1 - i / k), d + .05), {q.ref}) is not None), None)
            if t is not None:
                if t * f.w.L > .5:
                    pts.append(f.w.at((t * f.w.L - .3) if right else f.w.L - t * f.w.L + .3))
                break
            pts.append(f.w.b if right else f.w.a)
        if len(pts) < 3:
            continue
        pts, mat = pts if right else pts[::-1], G.row_trim_mat(q.v, q.pat)
        K.sweep(mesh.detail, pts, [(d - .012, 0), (d - .012, h)], mat, y1 - h, ends=False)
        K.sweep(mesh.close, pts, [(d, 0), (d, .5 * h), (.45 * d, .78 * h), (0, h + .035)], mat, y1 - h, ends=(not right, right))


# ---- which buildings ------------------------------------------------------------------------------

# Every row house the generator draws a street front for (build_ordinary), whichever area counts it.
BUILDINGS = {
    "relation/9679543", "relation/9679544", "relation/9679545", "relation/9679546", "relation/9679547", "relation/9679548", "relation/9679549",
    "relation/9679550", "relation/9679551", "relation/9679552", "relation/9679553", "relation/9679554", "relation/9679555", "relation/9679556",
    "relation/9679557", "relation/9679558", "relation/9679559", "relation/9679560", "relation/9679561", "relation/9679562", "relation/9679563",
    "relation/9679564", "relation/9679565", "relation/9679566", "relation/9679567", "relation/9679568", "relation/9679569", "relation/9679570",
    "relation/9679571", "relation/9679572", "relation/9679573", "relation/9679574", "relation/9679575", "relation/9679576", "relation/9679640",
    "relation/9679643", "relation/9679644", "relation/9679645", "relation/9679646", "relation/9679647", "relation/9679648", "relation/9679649",
    "relation/9679650", "relation/9679651", "relation/9679652", "relation/9679653", "relation/9679654", "relation/9679655", "relation/9679656",
    "relation/9679657", "relation/9679658", "relation/9679659", "relation/9679660", "relation/9679661", "relation/9679662", "relation/9685864",
    "relation/9685865", "relation/9685866", "relation/9685867", "relation/9685868", "relation/9685869", "relation/9685870", "relation/9685871",
    "relation/9685872", "relation/9685873", "relation/9685874", "relation/9685875", "relation/9685876", "relation/9685877", "relation/9685881",
    "relation/9685882", "relation/9685883", "relation/9685884", "relation/9685885", "relation/9685886", "relation/9685887", "relation/9685888",
    "relation/9685890", "relation/9685891", "relation/9685892", "relation/9685893", "relation/9685894", "relation/9685895", "relation/9685896",
    "relation/9685897", "relation/9685898", "relation/9685899", "relation/9685900", "relation/9685901", "relation/9685902", "relation/9685903",
    "relation/9685904", "relation/9685905", "relation/9685906", "relation/9685907", "relation/9685908", "relation/9685909", "relation/9685910",
    "relation/9685911", "relation/9685912", "relation/9685915", "relation/9685916", "relation/9685927", "relation/9685930", "relation/9685943",
    "relation/9685944", "relation/9685945", "relation/9685946", "relation/9685947", "relation/9685948", "relation/9685949", "relation/9685950",
    "relation/9685951", "relation/9685952", "relation/9685953", "relation/9685955", "relation/9685956", "relation/9685957", "relation/9685958",
    "relation/9685959", "relation/9685960", "relation/9685961", "relation/9685962", "relation/9685963", "relation/9685964", "relation/9685965",
    "relation/9685966", "relation/9685967", "relation/9685968", "relation/9685969", "relation/9685970", "relation/9685971", "relation/9685973",
    "relation/9685974", "relation/9685975", "relation/9685976", "relation/9685977", "relation/9685978", "relation/9685979", "relation/9685980",
    "relation/9685981", "relation/9685982", "relation/9685983", "relation/9685984", "relation/9685985", "relation/9685986", "relation/9685987",
    "relation/9685988", "relation/9685989", "relation/9685990", "relation/9685991", "relation/9685992", "relation/9685993", "relation/9685994",
    "relation/9685996", "relation/9685997", "relation/9685998", "relation/9685999", "relation/9686000", "relation/9686001", "relation/9686002",
    "relation/9686003", "relation/9686004", "relation/9686005", "relation/9686006", "relation/9686007", "relation/9686008", "relation/9686009",
    "relation/9686010", "relation/9686011", "relation/9686012", "relation/9686013", "relation/9686014", "relation/9686015", "relation/9686016",
    "relation/9686017", "relation/9686018", "relation/9686019", "relation/9686020", "relation/9686021", "relation/9686022", "relation/9686023",
    "relation/9686024", "relation/9686025", "relation/9686026", "relation/9686027", "relation/9686028", "relation/9686029", "relation/9686030",
    "relation/9686031", "relation/9712504", "relation/9712505", "relation/9712506", "relation/9712507", "relation/9712512", "relation/9712513",
    "relation/9712515", "relation/9712517", "relation/9712519", "relation/9712521", "relation/9712522", "relation/9712523", "relation/9712524",
    "relation/9712525", "relation/9811331", "relation/9811332", "relation/9811333", "relation/11268507", "way/29627896", "way/29629081",
    "way/29635323", "way/29650727", "way/29650729", "way/29680758", "way/29680872", "way/29745294", "way/29786702", "way/29793868",
    "way/29802915", "way/29829063", "way/29904193", "way/228160352", "way/300854780", "way/316156070", "way/485214630", "way/495570628",
    "way/697017063", "way/697017309", "way/822626748", "way/825276174", "way/825276176", "way/825276180", "way/825276182",
    "way/825276184", "way/836247399", "way/871988068", "way/1006629898", "way/1006629899", "way/1119478979", "way/1189253159", "way/1189253161",
    "way/1189253166", "way/1189270381", "way/1189270382", "way/1189270383", "way/1189420778", "way/1189420779", "way/1189420780", "way/1189420781",
    "way/1189420782", "way/1189420783", "way/1189420784", "way/1235203386", "way/1237917174", "way/1258740884", "way/1258740885", "way/1258740886",
    "way/1258740887", "way/1258740892", "way/1258740893", "way/1258740894", "way/1258740895", "way/1258740896",
    "relation/9685917", "relation/9685926", "relation/9685928", "relation/9685931", "way/1235203387", "way/1258740883", "way/1258740891",
    "way/29513109", "way/722271645",
}
