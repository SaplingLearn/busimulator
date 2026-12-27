"""The tops, the rears and the party walls of the 262 row houses.

The generator builds a row house's walls, its bows and its entrance (build_ordinary, ord_bow,
ord_row_front). Everything over the eaves is drawn here, in all three tiers: the street cornice in its
four kinds, parapets and their copings, gables, the dress of the mansards, the walls between the houses,
chimneys, gutters and rain pipes. So is what makes a rear a rear: the plain brick eave, service doors,
lamps, meters, vents, cables, cellar doors; and what makes a bare side wall the party wall of a house
that is not there: flue breasts, bricked-up openings, tie plates.

No survey sheet reads a row house's rear, its chimneys, gutters or pipes, and only the terraces at 468 to
479 Commonwealth Avenue have a surveyed cornice. All of this is the ordinary equipment of its type,
chosen by a seed from the building's id: never a fact about the house it stands on. What is published
for the district is kept: cornices painted light on the colonial and federal fronts and dark earth on
the revival ones, rain pipes in the colour of the trim, fire balconies level and not stacked with
stairs, storm doors at the back only, black cable at the rear between the first and the second floor.

How it hangs together: build_ordinary() calls begin() before it draws anything, which hangs a record on
the volume (v.ord["rl"]); build_flat_top, mansard_top, ord_bow, ord_row_front, ord_gable and
building_clutter_rows see it, leave their own tops, pipes and stacks out and note what they know in it;
finish() builds from the record.
"""
import math
from types import SimpleNamespace

from . import kit as K
from . import rows_entrances as E

G = None

_WAYS = """
29627896 29629081 29635323 29650727 29650729 29680758 29680872 29745294 29786702 29793868 29802915 29829063
29904193 228160352 300854780 316156070 485214630 495570628 697017063 697017309 822626748 825276174 825276176
825276180 825276182 825276184 836247399 871988068 1006629898 1006629899 1119478979 1189253159 1189253161 1189253166
1189270381 1189270382 1189270383 1189420778 1189420779 1189420780 1189420781 1189420782 1189420783 1189420784
1235203386 1237917174 1258740884 1258740885 1258740886 1258740887 1258740892 1258740893 1258740894 1258740895
1258740896
1235203387 1258740883 1258740891 29513109 722271645"""
_RELATIONS = """
9679543 9679544 9679545 9679546 9679547 9679548 9679549 9679550 9679551 9679552 9679553 9679554 9679555 9679556
9679557 9679558 9679559 9679560 9679561 9679562 9679563 9679564 9679565 9679567 9679568 9679569 9679570 9679572
9679573 9679574 9679575 9679576 9679640 9679643 9679644 9679645 9679646 9679647 9679648 9679649 9679650 9679651
9679652 9679653 9679654 9679655 9679656 9679657 9679658 9679659 9679660 9679661 9679662 9685864 9685865 9685866
9685867 9685868 9685869 9685870 9685871 9685872 9685873 9685874 9685875 9685876 9685877 9685881 9685882 9685883
9685884 9685885 9685886 9685887 9685888 9685890 9685891 9685892 9685893 9685894 9685895 9685896 9685897 9685898
9685899 9685900 9685901 9685902 9685903 9685904 9685905 9685906 9685907 9685908 9685909 9685910 9685911 9685912
9685915 9685916 9685927 9685930 9685943 9685944 9685945 9685946 9685947 9685948 9685949 9685950 9685951 9685952
9685953 9685955 9685956 9685957 9685958 9685959 9685960 9685961 9685962 9685963 9685964 9685965 9685966 9685967
9685968 9685969 9685970 9685971 9685973 9685974 9685975 9685976 9685977 9685978 9685979 9685980 9685981 9685982
9685983 9685984 9685985 9685986 9685987 9685988 9685989 9685990 9685991 9685992 9685993 9685994 9685996 9685997
9685998 9685999 9686000 9686001 9686002 9686003 9686004 9686005 9686006 9686007 9686008 9686009 9686010 9686011
9686012 9686013 9686014 9686015 9686016 9686017 9686018 9686019 9686020 9686021 9686022 9686023 9686024 9686025
9686026 9686027 9686028 9686029 9686030 9686031 9712504 9712505 9712506 9712507 9712512 9712513 9712517 9712519
9712521 9712522 9712523 9712524 9712525 9811331 9811332 9811333 11268507
9685917 9685926 9685928 9685931"""
BUILDINGS = {"way/" + i for i in _WAYS.split()} | {"relation/" + i for i in _RELATIONS.split()}

PLAIN = {
    "rows_roofline_pipe_brown": (92, 58, 48),      # rain pipes painted to go with the brick
    "rows_roofline_pipe_copper": (104, 76, 58),    # weathered copper, before it turns
    "rows_roofline_pipe_green": (95, 140, 123),    # and after: the survey's flashing green #5F8C7B
    "rows_roofline_joint": (112, 88, 76),          # the mortar between two fronts
    "rows_roofline_parge": (126, 118, 108),        # cement on the foot of a bare party wall
    "rows_roofline_new_brick": (138, 74, 60),      # the later brick of a stopped-up opening
    "rows_roofline_old_brick": (112, 66, 56),      # flues and joist pockets in a bare party wall
    "rows_roofline_step": (150, 146, 138),         # concrete steps and sills at the back
    "rows_roofline_cable": (26, 26, 27),
    "rows_roofline_deck": (92, 92, 92),            # roofing felt
}

# Houses put up as one job (Boston Landmarks Commission, Fenway survey, 1984; the university's housing pages for
# Bay State Road): the grouping is published, the kind of cornice is not. Each group gets one kind and one paint.
_GROUPS = [
    (("way/316156070", "relation/9679576", "relation/9679575", "relation/9679574", "relation/9679573", "relation/9679572"),
     "bracket", "trim_stone"),                                                                # 82 to 94 Bay State Road, 1899
    (("relation/9685890", "relation/9685891", "relation/9685892", "relation/9685893", "relation/9685894", "relation/9685895",
      "relation/9685896", "relation/9685897", "relation/9685898"), "corbel", "row_trim_brown"),   # 822 to 836 Beacon Street, 1890
    (("way/1258740895", "way/1258740896"), "bracket", "rows_paint_earth"),                    # 845 and 847 Beacon Street, 1892
    (("way/1258740892", "way/1258740893", "way/1258740894"), "bracket", "row_trim_brown"),    # 849 to 853 Beacon Street, 1895
    (("way/1258740884", "way/1258740885", "way/1258740886", "way/1258740887"), "dentil", "trim_stone"),  # 867 to 873, 1893
    (("relation/9686027", "relation/9686028", "relation/9686029"), "dentil", "trim_stone"),   # 617 to 621 Commonwealth Avenue, 1901
    (("way/29904193", "way/29793868"), "corbel", "row_trim_brown"),                           # Strathcona and Audubon Terrace, 1903
]
GROUPS = {ref: (kind, paint, refs[0]) for refs, kind, paint in _GROUPS for ref in refs}

# Neighbours that OpenStreetMap maps against these houses and the model does not build: the wall towards them
# stands open to view.
NOT_BUILT = {"relation/9685918", "relation/9685925", "relation/9685929", "relation/9685932", "way/1235203388", "way/1258740882",
             "way/1258740890", "way/29885636"}

# Houses whose detail tier has no room for chimney pots and for copies of the consoles, copings and gutters: beyond
# the close tier's reach they show only what the main mesh has of them.
THRIFT = {
    "relation/9679551", "relation/9679554", "relation/9679555", "relation/9679561", "relation/9679570", "relation/9679572",
    "relation/9685864", "relation/9685869", "relation/9685888", "relation/9685899", "relation/9685927", "relation/9685960",
    "relation/9685962", "relation/9685963", "relation/9686005", "relation/9686008", "relation/9712512", "relation/9712513",
    "relation/9712517", "way/1189253166", "way/1189420781", "way/1189420783", "way/1258740884", "way/1258740892",
    "way/1258740893", "way/1258740894", "way/1258740886", "way/1258740896", "relation/9685881",
    "relation/9685965", "relation/9685973", "relation/9685976",
    "way/1237917174", "way/29680872", "way/29802915", "way/495570628", "way/825276184", "way/871988068"}

# The parapets of the wide brick blocks of the terrace at 700 to 728 Commonwealth Avenue. The survey reads a flat
# roof behind a parapet there and leaves its ornament open: these three shapes for the middle are a choice.
_TERRACE = {"way/1189253166": "step", "way/1189253161": "steps", "way/1189253159": "raked"}

CROWN = {"bracket": (.36, .50), "dentil": (.38, .46), "corbel": (.13, .27), "parapet": (.12, .08)}   # height and reach of a cornice's top
EAVE = 0.27          # m: a rear wall ends this far above the roof
WALL = 0.3           # m: the thickness of a parapet, from the wall's face back to the footprint
SLIT = 0.04          # m: how far a house keeps off its party line (SHARED_INSET)
SILL, LINTEL, EAR = .22, .32, .1    # m: how far a window's stones reach below it, above it and to its sides
_MANSARDS = set()    # the houses with one, as they are built (in the order of their ids)


# ---- what the generator's functions leave out and note ----------------------------------------------------------

def begin(v, rings_o):
    """Hang the record on a row house's volume (called by build_ordinary before the storeys are laid out)
    and give the houses of one job one cornice. Rows built by other areas get none and stay as they are."""
    o = v.ord
    o["rl"] = None
    if v.key not in BUILDINGS:
        return
    if v.roof == "mansard":
        _MANSARDS.add(v.key)
    o["rl"] = {"rings": rings_o, "bows": [], "gables": [], "courses": [], "mansard": None}
    rs = o.get("rows")
    if rs and v.key in GROUPS and v.roof != "mansard":
        rs["cornice"], v.trim_mat, _ = GROUPS[v.key]
        o["gable"] = False


# ---- the house as finish() sees it ---------------------------------------------------------------------------

def finish(mesh, b, ctx, vols, top):
    for v in vols:
        rl = (getattr(v, "ord", None) or {}).get("rl")
        if rl and rl.get("info"):
            rl["house"] = _house(mesh, b, ctx, v, rl)
            _dress(rl["house"])


def last(mesh, b, ctx, vols, top):
    for v in vols:
        s = ((getattr(v, "ord", None) or {}).get("rl") or {}).get("house")
        if s:
            _trim_laps(s)
            for w, q in s.ways:
                _part_course(s, w, q)


def _house(mesh, b, ctx, v, rl):
    """Everything the parts below ask for: the edges of the outline with what each one is, the lines of the
    cornices and eaves, the openings on every wall, colours."""
    o = v.ord
    _, _, _, family, cornice, _ = G.facade_mats(v)
    s = SimpleNamespace(mesh=mesh, m=mesh.close, far=mesh.detail, b=b, ctx=ctx, v=v, rl=rl, o=o, ys=rl["ys"], eave=rl["eave"], main=rl["main"])
    s.wall_mat = "wall_" + family
    s.kind = (o["rows"] or {}).get("cornice") or "bracket"
    s.shop = o["shop"]
    s.trim = getattr(v, "trim_mat", None) or G.CORNICE_MAT[cornice]
    s.stone = G.row_trim_mat(v, None)
    s.r = K.rng(b, "rows_roofline")
    s.flat = rl["flat"]
    s.T = rl["rim"] if s.flat else rl["mansard"]["y0"]            # the top of the street cornice
    s.R = s.eave + EAVE if s.flat else s.T                        # the top of a rear wall
    s.faces = K.painted(mesh, ctx, ahead=False)
    s.brick = _brick(s) if family == "brick" else s.wall_mat
    s.back = s.brick if family == "brick" else _brick(s, -1)      # a stone front has brick behind it (rows_stone_side)
    s.windows = [(st.w, st, r) for f in s.faces for st in f.storeys for r in st.windows + st.hidden]
    s.taken = {}                                                  # wall -> places already used on it
    s.ways = []                                                   # the doors at the back and in the yard: (Wall, Rect of the frame)
    s.pipe = _pipe_colour(s)
    s.thrift = v.key in THRIFT
    _edges(s)
    return s


def _brick(s, way=1):
    """The brick of the top storey's own wall, for what stands on it: the front's, or (way -1) the rear's."""
    n = s.main["n"]
    best = max((f for f in s.faces if f.storeys), key=lambda f: ((f.w.n[0] * n[0] + f.w.n[1] * n[1]) * way > .7, f.w.L), default=None)
    if way == 1 and (G.ROWS_KNOWN.get(s.v.key) or {}).get("cream"):
        return G.ROWS_KNOWN[s.v.key]["cream"]
    return best.storeys[-1].brick() if best else "wall_brick"


def _pipe_colour(s):
    k = K.rng(s.b, "pipe").random()
    if k < .06:
        return "rows_roofline_pipe_green"
    if k < .14:
        return "rows_roofline_pipe_copper"
    if s.kind in ("corbel", "parapet"):
        return "rows_roofline_pipe_brown"
    return s.trim if s.kind == "bracket" and k < .7 or s.kind == "dentil" and k < .55 else "rows_roofline_pipe_brown" if k < .9 else "kit_black"


def _neighbour(s, p):
    """The modelled building whose footprint holds the plan point p, if any."""
    key = s.ctx.footprint_at(p, (s.v.key,))
    return None if key in NOT_BUILT else key


def _top_of(s, key):
    """The height the generator gives the building `key`. ctx.heights counts 3.6 m a storey, but a row house
    without a tagged height is built with a basement of 1.4 m and storeys of 3.2 m (ord_conf_row): at five
    storeys the two are a metre apart."""
    h = s.ctx.heights.get(key, s.v.top)
    n = round(h / G.METRES_PER_LEVEL)
    if key in G.HEIGHT_OVERRIDES:
        return G.HEIGHT_OVERRIDES[key]
    return 3.2 * max(2, n) + 1.0 if key in BUILDINGS and abs(h - n * G.METRES_PER_LEVEL) < .01 else h


def _edges(s):
    """Sort the outline. Each edge becomes a record: w (its Wall as built), raw (its Wall on the footprint),
    L, nb (the modelled neighbour behind it), open (the spans along it with none), h (the height its wall ends
    at) and what: "front" the street front, "side" a wall running back from the front's ends, "over" a party
    wall above a lower neighbour, "party" a wall the neighbour covers, "blind" one whose neighbour is not
    built, "rear" all the rest."""
    s.edges = []
    line = s.o.get("line") or [s.main]
    first, last = line[0]["a"], line[-1]["b"]
    same = lambda p, q: math.dist(p, q) < .02
    mn = s.main["n"]
    for ri, (raw, out, flags) in enumerate(zip(s.v.rings, s.rl["rings"], s.v.edges)):
        n, ring = len(raw), []
        for i in range(n):
            j = (i + 1) % n
            party, nh, shared = flags[i]
            e = SimpleNamespace(ring=ri, i=i, w=K.Wall(out[i], out[j]), raw=K.Wall(raw[i], raw[j]), party=party, nh=nh, shared=shared, what="rear", street=False,
                                nb=None, open=[], bows=[])
            e.L = e.w.L
            if party:
                k = max(1, int(e.raw.L / .5))
                keys = [_neighbour(s, e.raw.at(e.raw.L * (t + .5) / k, .6)) for t in range(k)]
                seen = [q for q in keys if q]
                e.nb = max(set(seen), key=lambda q: (seen.count(q), q)) if seen else None
                e.nh = _top_of(s, e.nb) if e.nb else nh
                run = None
                for t, q in enumerate(keys + ["end"]):
                    if q is None and run is None:
                        run = t
                    elif q is not None and run is not None:
                        e.open.append((e.L * run / k, e.L * t / k))
                        run = None
                away = sum(u1 - u0 for u0, u1 in e.open)
                e.what = "blind" if away > .5 * e.L and e.L > .8 else "party" if shared else "over"
            ring.append(e)
        s.edges.append(ring)
    ring = s.edges[0]
    n = len(ring)
    i0 = next(i for i in range(n) if same(ring[i].w.a, first))
    i1 = next(i for i in range(n) if same(ring[i].w.b, last))
    s.front = [ring[(i0 + k) % n] for k in range((i1 - i0) % n + 1)]
    for e in s.front:
        e.what = "front"
    s.sides = {}                                                  # the open chain behind either end of the front, walking away from it
    for end, step in ((1, 1), (0, -1)):
        i, chain = (i1 if end else i0) + step, []
        while ring[i % n].what != "front" and len(chain) < n:
            e = ring[i % n]
            d = chain[0].w.n if chain else e.w.n
            if e.L > .05 and (e.w.n[0] * d[0] + e.w.n[1] * d[1] < .9 or not chain and abs(d[0] * mn[0] + d[1] * mn[1]) > .75):
                break
            if e.what == "rear" and e.L > .05:
                e.what = "side"
            chain.append(e)
            i += step
        s.sides[end] = chain
    for chain in s.sides.values():                                # a corner house shows its cornice down the side street too
        run = []
        for e in chain:
            if e.what != "side" and e.L > .05:
                break
            run.append(e)
        if sum(e.L for e in run) > 5 and all(_on_street(s, e) for e in run if e.L > 2):
            for e in run:
                e.street = True
    for r in s.edges:
        for e in r:
            e.h = {"party": None, "rear": s.R}.get(e.what, s.T)
            if not s.flat and e.what != "party":
                e.h = s.T
    for pts in s.rl["bows"]:                                      # the bows on the front, each on the edge it stands before
        for e in s.front:
            u0, _, _, _, o0, _ = K.on(e.w, [(pts[0][0], 0, -pts[0][1])])
            u1, _, _, _, o1, _ = K.on(e.w, [(pts[-1][0], 0, -pts[-1][1])])
            if abs(o0) < .05 and abs(o1) < .05 and -.05 < u0 < u1 < e.L + .05:
                e.bows.append((u0, u1, pts))
                break


def _on_street(s, e):
    """Whether a named street (not an alley) runs in front of the wall, near enough to see it from."""
    mid = e.w.at(e.L / 2)
    for name in {n for n, _ in s.ctx.streets if n and any(n.endswith(x) for x in (" Street", " Avenue", " Road", " Drive", " Way")) and n != "Back Street"}:
        d, q = s.ctx.nearest_street(mid, name)
        if q is not None and d < 22 and ((q[0] - mid[0]) * e.w.n[0] + (q[1] - mid[1]) * e.w.n[1]) / max(d, 1e-6) > .8:
            return K.open_ahead(e.w, s.ctx) >= 6
    return False


def _line(s, edges):
    """The plan line of a chain of edges, round the bows that stand before them."""
    pts = [edges[0].w.a]
    for e in edges:
        for _, _, bow in sorted(e.bows, key=lambda q: q[0]):
            pts += bow
        pts.append(e.w.b)
    return [p for i, p in enumerate(pts) if i == 0 or math.dist(p, pts[i - 1]) > .012]


def _next(s, e, step=1):
    """The edge after (or before) e round its ring, skipping slivers."""
    ring = s.edges[e.ring]
    i = e.i + step
    while ring[i % len(ring)].L < .05 and i % len(ring) != e.i:
        i += step
    return ring[i % len(ring)]


def _stretch(pts, end, by):
    """A line drawn out by `by` metres at its end (1) or its start (0), or drawn in where that is negative."""
    p, q = (pts[-2], pts[-1]) if end else (pts[1], pts[0])
    L = math.dist(p, q)
    if by < 0:
        if L < .1 - by:                                               # a bow stands right there
            return pts
        pts = pts[:-1] if end else pts[1:]
    r = (q[0] + (q[0] - p[0]) / L * by, q[1] + (q[1] - p[1]) / L * by)
    return pts + [r] if end else [r] + pts


def _openings(s, w, y0, y1, grow=0.0):
    """The painted windows between two heights on the plane of the Wall w, in its own metres: Rects."""
    out = []
    for wf, st, r in s.windows:
        if r.y1 < y0 or r.y0 > y1 or wf.n[0] * w.n[0] + wf.n[1] * w.n[1] < .999:
            continue
        p = wf.at(r.u0)
        o = (p[0] - w.a[0]) * w.n[0] + (p[1] - w.a[1]) * w.n[1]
        u = (p[0] - w.a[0]) * w.eu[0] + (p[1] - w.a[1]) * w.eu[1]
        if abs(o) < .03 and u < w.L and u + r.w > 0:
            q = r.painted
            out.append(K.Rect(u - r.fx - grow, u + r.w + r.fx + grow, q.y0, q.y1, storey=st))
    return sorted(out, key=lambda q: q.u0)


def _spot(s, w, width, y0, y1, near, reach=99.0, pad=0.06, lo=0.12, hi=None, stones=True, book=True):
    """The place nearest to `near` on the Wall w where a thing `width` wide fits between the heights y0 and y1
    clear of windows, of their sills and lintels (stones) and of what is there already; books it (book). None
    when there is none within reach."""
    used = _used(s, w)
    gaps = [(q.u0 - pad, q.u1 + pad) for q in _openings(s, w, y0, y1)] + [(a - pad, b + pad) for a, b, c, d in used if c < y1 and d > y0]
    if stones:
        gaps += [(q.u0 - pad - EAR, q.u1 + pad + EAR) for q in _openings(s, w, y0 - LINTEL - .3, y1 + SILL + .3) if y0 < q.y0 < y1 + SILL or y0 - LINTEL < q.y1 < y1]
    best = None
    for a, b in w.spans(gaps, lo, w.L - lo if hi is None else hi, width):
        u = min(max(near, a + width / 2), b - width / 2)
        if abs(u - near) <= reach and (best is None or abs(u - near) < abs(best - near)):
            best = u
    if best is not None and book:
        used.append((best - width / 2, best + width / 2, y0, y1))
    return best


def _used(s, w):
    """What stands on the Wall w so far: (from, to, foot, head) each."""
    return s.taken.setdefault((round(w.a[0], 2), round(w.a[1], 2), round(w.b[0], 2), round(w.b[1], 2)), [])


def _book(s, w, u0, u1, y0, y1):
    _used(s, w).append((u0, u1, y0, y1))


def _dress(s):
    _roof(s)
    _front_cornice(s)
    _side_copings(s)
    _rear_eaves(s)
    _party_walls(s)
    _meet(s)
    _joints(s)
    _gables(s)
    if not s.flat:
        _mansard(s)
    _chimneys(s)
    _front_pipe(s)
    _rears(s)
    _bare_walls(s)
    _open_sides(s)


# ---- the roof and its walls ------------------------------------------------------------------------------------

def _roof(s):
    """The parapets and the deck on the main mesh, and what stands on it."""
    if not s.flat:
        return
    mesh, v, rings = s.mesh, s.v, []
    for ri, ring in enumerate(s.edges):
        ins = G.offset_ring_var(v.rings[ri], [-.34 if e.what == "blind" else -SLIT if e.shared else 0.0 for e in ring])
        rings.append(ins)
        n = len(ring)
        for i, e in enumerate(ring):
            e.inner = (ins[i], ins[(i + 1) % n])
        for i, e in enumerate(ring):
            if e.L < .05 or e.h is None:
                continue
            p = _next(s, e, -1)                                       # the end of a higher parapet over a lower one
            brick = s.brick if e.what == "front" or e.street else s.back
            if p.h is not None and abs(p.h - e.h) > .05:
                w = K.Wall(e.w.a, e.inner[0]) if p.h > e.h else K.Wall(e.inner[0], e.w.a)
                w.rect(mesh, brick, 0, w.L, min(p.h, e.h) - .02, max(p.h, e.h))
            if e.what == "rear":                                      # _rear_eaves() draws it whole
                continue
            a, b, (d, c) = e.w.a, e.w.b, e.inner
            cap = s.trim if e.what == "front" or e.street else s.stone
            mesh.wall(brick if e.what != "blind" else "wall_brick", a, b, s.eave, e.h)
            mesh.wall(s.back, c, d, s.eave, e.h)
            mesh.face(cap, [(a[0], e.h, -a[1]), (b[0], e.h, -b[1]), (c[0], e.h, -c[1]), (d[0], e.h, -d[1])])
    mesh.flat(v.roof_mat or ("roof_dark", "roof_light", "roof_gravel")[G.h32(v.key + "r") % 3], rings, s.eave, True)
    # a hatch, well back from the edges, where a house next door is taller: only its windows look down on this roof
    if not any(e.party and e.nh > v.top + 2 for ring in s.edges for e in ring):
        return
    raw, r = v.rings, K.rng(s.b, "deck")
    w = K.Wall(s.main["ra"], s.main["rb"])
    D = G._ray_hit(raw[0], w.at(w.L / 2, -.02), (-w.n[0], -w.n[1]), 80.0)
    p = w.at(w.L / 2 + r.uniform(-.8, .8), -D * r.uniform(.42, .55))
    if 4 < D < 80 and G.building_clutter_spot(raw, p, 1.1):
        K.roof_hatch(s.m, p, w.eu, s.eave, effort=0)


def _crown(h, d):
    """The main mesh's copy of cornice_profile(h, d), a little inside it."""
    return [(0, .28 * h), (.94 * d, .95 * h), (0, .985 * h)]


def _coped(h, d):
    """The same for a coping."""
    return [(0, .01), (d - .012, .01), (d - .03, h - .035), (0, h - .012)]


def _front_line(s):
    """The plan line of the street cornice: along the front and round its bows, closed against the next
    house's at a party line, and carried 0.6 m round a free corner (or all along a side street)."""
    pts = _line(s, s.front)
    for end in (1, 0):
        chain = s.sides[end]
        street = [e for e in chain if e.street]
        e = next((q for q in chain if q.L > .05), None) or _next(s, s.front[-1 if end else 0], 1 if end else -1)
        if e.what == "party":
            pts = _stretch(pts, end, _reach(s, e))
        elif street:
            more = [q for q in street if q.L > .05]
            pts = pts + [q.w.b for q in more] if end else [q.w.a for q in reversed(more)] + pts
        else:
            d = min(.6, e.L * .9)
            pts = pts + [e.w.at(d)] if end else [e.w.at(e.L - d)] + pts
    return [p for i, p in enumerate(pts) if i == 0 or math.dist(p, pts[i - 1]) > .012]


def _shut(s):
    """Which ends of the street cornice are seen: not one that meets the next house's at the same height."""
    out = []
    for end in (0, 1):
        e = _next(s, s.front[-1 if end else 0], 1 if end else -1)
        out.append(e.what != "party" or abs(_level(s, e)) > .2 or e.nb not in BUILDINGS)
    return tuple(out)


def _clear_of_heads(s, walls, lintel=.27):
    """The height the frieze can come down to: over the lintels of the top floor's windows."""
    tops = [q.y1 for w in walls for q in _openings(s, w, s.eave - 1.0, s.eave)]
    return max(tops) + lintel if tops else s.eave - .45


def _console(m, w, u, cb, mat, h, d, style, T):
    """A console under the cornice: the kit's where the cornice is low enough to be studied, and higher up the
    same outline with the cap block drawn as part of it."""
    if T < 10.5:
        K.console(m, w, u, cb + .09, mat, h + .09, d, .14, style, effort=1)
        return
    y = lambda t: cb - h * t
    if style == "scroll":
        path = [(.03, y(1)), (d * .42, y(.64)), (d * .9, y(.42)), (d, y(.12)), (d, cb + .09)]
    elif style == "ogee":
        path = [(.03, y(1)), (d * .34, y(.74)), (d * .5, y(.44)), (d, y(.2)), (d, cb + .09)]
    else:
        path = [(.03, y(1)), (d * .54, y(.88)), (d * .58, y(.46)), (d, y(.36)), (d, cb + .09)]
    w.bracket(m, mat, path, u - .07, u + .07)


def _places(s, walls, gap=.2, end=.1, inner=.5, most=1.5):
    """Where consoles stand on the walls of a cornice line: beside every top-floor window rather than over it, at the
    ends, clear of the inside corners. Yields (Wall, [u ...])."""
    for i, w in enumerate(walls):
        turn = lambda p, q: p.eu[0] * q.eu[1] - p.eu[1] * q.eu[0]     # over 0: an outside corner
        lo = end if i == 0 or turn(walls[i - 1], w) > -.05 else inner
        hi = w.L - (end if i == len(walls) - 1 or turn(w, walls[i + 1]) > -.05 else inner)
        if hi - lo < .02:
            yield w, [w.L / 2] if w.L > .3 and lo == end else []
            continue
        win = _openings(s, w, s.eave - 1.0, s.eave)
        c = [lo, hi] + [u for q in win for u in (q.u0 - gap, q.u1 + gap) if lo < u < hi]
        c = sorted(u for u in c if not any(q.u0 - .04 < u < q.u1 + .04 for q in win) or u in (lo, hi))
        out = []
        for u in c:                                                   # two that crowd each other become one
            if out and u - out[-1] < .42:
                if u == hi and len(out) > 1:
                    out[-1] = u
                elif u != hi and out[-1] != lo:
                    out[-1] = (out[-1] + u) / 2
                elif u == hi:
                    out.append(u) if u - out[-1] > .22 else None
            else:
                out.append(u)
        full = []
        for u, q in zip(out, out[1:] + [None]):                       # and a long stretch of bare wall gets its own
            full.append(u)
            if q is not None and q - u > most and not any(u < (r.u0 + r.u1) / 2 < q for r in win):
                k = round((q - u) / 1.0)
                full += [u + (q - u) * j / k for j in range(1, k)]
        yield w, full


def _front_cornice(s):
    m, far, T, trim = s.m, s.far, s.T, s.trim
    pts = s.line = _front_line(s)
    walls = K.bow(pts)
    h, d = CROWN[s.kind]
    job = GROUPS[s.v.key][2] if s.v.key in GROUPS else s.b
    cb = T - h
    low = _clear_of_heads(s, walls)
    shut, fine = _shut(s), 2 if T < 12 else 1
    # the bows run up to the cornice
    for e in s.front:
        for _, _, bow in e.bows:
            for p, q in zip(bow, bow[1:]):
                s.mesh.wall(s.brick, p, q, s.eave, T)
            s.mesh.flat("rows_roofline_deck", [G.oriented(list(bow), True)], T - .004, True)
    if s.kind in ("bracket", "dentil"):
        K.sweep(s.mesh, pts, _crown(h, d), trim, cb, tops=True, ends=shut)
        K.sweep(m, pts, K.cornice_profile(h, d, fine), trim, cb)
    if s.kind == "bracket":
        style = K.pick(job, "console", "scroll", "scroll", "ogee", "block")
        fill = K.pick(job, "frieze", "panel", "panel", "dentil", "plain", "roundel")
        yf = max(low, cb - .62)
        hc = max(.2, min(.52, cb - yf - .05))
        K.sweep(far, pts, [(.02, yf + .03 - cb), (.02, 0)], trim, cb, ends=False)
        K.sweep(m, pts, [(0, yf - cb), (.035, yf - cb), (.035, .036)], trim, cb)      # up behind the bed mould, which starts in the wall's plane
        if cb - yf > .3:
            K.sweep(m, pts, K.string_profile(.075, .075, fine), trim, yf - .02)
        reach = min(d * .74, max(.2, hc * .78))
        if fill == "dentil":
            K.dentils(m, pts, cb + .012, trim, h=.08, width=.09, d=.06, pitch=.19, out=.035, effort=1)
        for w, us in _places(s, walls):
            for u in us:
                _console(m, w, u, cb, trim, hc, reach, style, T)
                if not s.thrift:
                    w.bracket(far, trim, [(.02, cb - hc + .03), (reach - .04, cb - .4 * hc), (reach - .04, cb + .06)], u - .05, u + .05, caps=False)
            for a, c in zip(us, us[1:]):
                if c - a < .5 or cb - yf < .32:
                    continue
                q = K.Rect(a + .15, c - .15, yf + .11, cb - (.12 if fill == "dentil" else .07))
                if fill == "panel" or fill == "dentil" and c - a > .8:
                    K.panel(m, w, q, trim, raise_=.02, edge=.035, o=.035, effort=int(T < 11.6))
                elif fill == "roundel":
                    K.ornament(m, w, (a + c) / 2, (q.y0 + q.y1) / 2, min(.3, q.h * 1.1), "roundel", trim, .04, o=.035, effort=int(T < 10.5))
    elif s.kind == "dentil":
        yf = max(low, cb - .5)
        blocks = K.pick(job, "bed", "dentil", "dentil", "modillion")
        K.sweep(far, pts, [(.02, yf + .02 - cb), (.02, -.17), (.075, -.15), (.075, 0)], trim, cb, ends=False)
        K.sweep(m, pts, [(0, yf - cb), (.035, yf - cb), (.035, -.2), (.09, -.17), (.09, .07)], trim, cb)
        K.sweep(m, pts, K.string_profile(.07, .07, fine), trim, yf - .02)
        if blocks == "dentil":
            K.dentils(m, pts, cb + .02, trim, h=.12, width=.1, d=.08, pitch=.2, out=.09, effort=fine)
        else:
            K.modillions(m, pts, cb + .1, trim, pitch=.46, h=.13, d=.26, width=.14, out=.05, effort=2)
            K.dentils(m, pts, cb - .03, trim, h=.06, width=.06, d=.045, pitch=.13, out=.09, effort=1)
        if K.pick(job, "frieze", 0, 1, 2) == 0 and cb - yf > .4:
            for w, us in _places(s, walls):
                for u in us:
                    K.ornament(m, w, u, (yf + cb - .2) / 2 + .02, .2, "rosette", trim, .03, petals=6, o=.035, effort=int(T < 12))
    else:                                                             # a brick head under a stone coping
        K.sweep(s.mesh, pts, _coped(h, d), trim, cb, tops=True, ends=shut)
        K.sweep(m, pts, [(0, 0), (d - .02, 0), (d, .015), (d, h - .02), (0, h)], trim, cb)
        for w, u in K.spaced(pts, 1.2, 0, d):
            w.rect(m, "kit_mortar", u - .005, u + .005, cb + .015, cb + h - .02, .003)
        if s.kind == "corbel":
            deep = min(.58, cb - low - .02)
            K.sweep(far, pts, [(0, -.34), (.09, -.34), (.13, -.17), (.13, .008)], s.brick, cb, ends=False)
            table = K.pick(job, "table", "stepped", "arched", "tooth", "stepped")
            if table == "tooth":
                _dogtooth(s, pts, cb, deep)
            else:
                K.corbel_table(m, pts, cb, s.brick, h=deep, d=.18, pitch=K.pick(job, "pitch", .42, .46, .52), kind=table, steps=3 if T < 13 else 2, effort=fine)
            K.sweep(m, pts, [(0, 0), (.03, 0), (.03, .068), (0, .068)], s.brick, cb - deep - .1)
        else:
            K.sweep(m, pts, [(0, 0), (.03, 0), (.03, .07), (.06, .07), (.06, .14)], s.brick, cb - .14)
            K.sweep(far, pts, [(0, 0), (.04, .02), (.04, .14)], s.brick, cb - .14, ends=False)
            if s.v.key in _TERRACE:
                low = _terrace_parapet(s, pts, walls, cb, low, shut)
            elif cb - .2 - s.eave > .45:                              # sunk panels in the brick of a tall parapet
                for w in walls:
                    k = max(1, round(w.L / 2.3)) if w.L > .9 else 0
                    for i in range(k):
                        K.panel(m, w, K.Rect(w.L * i / k + .22, w.L * (i + 1) / k - .22, s.eave + .2, cb - .24), s.brick, raise_=.03, edge=.07, effort=1)
    if s.flat and s.kind in ("bracket", "dentil"):                     # the wall between the frieze and a tall parapet's roof line stays brick
        s.frieze = yf
    else:
        s.frieze = low if s.v.key in _TERRACE else cb - .6


def _terrace_parapet(s, pts, walls, cb, low, shut):
    """The top of a wide block of the avenue's terrace: a stone cornice at the roof line over a course of brick
    dentils, sunk panels in the parapet, and the parapet raised over the middle of the front round a blank tablet.
    Returns the height the wall below is free to."""
    m, b = s.m, s.brick
    h, d = .24, .2
    y = min(max(low + .1, s.eave - .12), cb - h - .52)
    K.sweep(s.mesh, pts, _crown(h, d), s.stone, y, tops=True, ends=shut)
    K.sweep(m, pts, K.cornice_profile(h, d, 1), s.stone, y)
    K.sweep(m, pts, [(0, -.16), (.03, -.16), (.03, -.09), (.045, -.09), (.045, .02)], b, y)
    K.dentils(m, pts, y, b, h=.09, width=.1, d=.05, pitch=.2, out=.045, effort=1)
    w = max(walls, key=lambda q: q.L)
    for q in walls:
        k = max(1, round(q.L / 1.9)) if q.L > .9 else 0
        for i in range(k):
            K.panel(m, q, K.Rect(q.L * i / k + .16, q.L * (i + 1) / k - .16, y + h + .08, cb - .2), b, raise_=.03, edge=.06, effort=1)
    a, c, T = min(2.5, w.L * .3), w.L / 2, s.T
    half = {"step": [(a, 0), (a, .55)], "steps": [(a, 0), (a, .32), (a * .55, .32), (a * .55, .68)], "raked": [(a, 0), (a, .22), (.3, .74)]}[_TERRACE[s.v.key]]
    path = [(c + u, T - .02 + yy) for u, yy in half] + [(c - u, T - .02 + yy) for u, yy in reversed(half)]
    _raised(s, w, path, 0.0)
    K.gable_coping(m, w, path, WALL + .12, .09, .06, s.trim, every=1.2, kneelers=False, effort=2)
    q = K.Rect(c - .62, c + .62, T + .1, T + (.42 if _TERRACE[s.v.key] != "steps" else .5))
    K.panel(m, w, q, s.stone, raise_=.045, edge=.055, effort=2)
    return y - .2


def _raised(s, w, path, o):
    """A piece of parapet that stands over the rest: brick on all sides, along the outline `path` (from its right
    foot over the top to the left one), its face `o` in front of the Wall w."""
    w.shape(s.mesh, s.brick, path, o)
    back = K.Wall(w.at(w.L, -WALL), w.at(0, -WALL))
    back.shape(s.mesh, s.back, [(w.L - u, yy) for u, yy in reversed(path)], 0)    # the parapet's own, which it meets in one plane
    for (ua, ya), (ub, yb) in zip(path, path[1:]):
        w.face(s.mesh, s.brick, [(ua, ya, o), (ua, ya, -WALL), (ub, yb, -WALL), (ub, yb, o)])


def _dogtooth(s, pts, cb, deep):
    """Bricks laid cornerwise in two courses between plain ones, over a row of corbels."""
    m, b = s.m, s.brick
    K.sweep(m, pts, [(0, -.17), (.1, -.17), (.1, 0)], b, cb)
    for w, u in K.spaced(pts, .17, .02, .1):
        for y0 in (cb - .085,):
            w.face(m, b, [(u - .08, y0, 0), (u, y0, .075), (u, y0 + .085, .075), (u - .08, y0 + .085, 0)])
            w.face(m, b, [(u, y0, .075), (u + .08, y0, 0), (u + .08, y0 + .085, 0), (u, y0 + .085, .075)])
            w.face(m, b, [(u - .08, y0, 0), (u + .08, y0, 0), (u, y0, .075)])
    K.corbel_table(m, pts, cb - .17, b, h=deep - .17, d=.1, pitch=.6, kind="stepped", steps=2, effort=1)


def _chains(s, kinds):
    """The runs of edges of these kinds that follow each other round the outline."""
    for ring in s.edges:
        n = len(ring)
        ok = [e.what in kinds and not (e.street and e.what == "side") if e.L > .05 else None for e in ring]
        if all(x is not False for x in ok):
            yield [e for e in ring if e.L > .05], True
            continue
        start = next(i for i in range(n) if ok[i] is False)
        run = []
        for k in range(1, n + 1):
            i = (start + k) % n
            if ok[i]:
                run.append(ring[i])
            elif ok[i] is False and run:
                yield run, False
                run = []


def _side_copings(s):
    """Stone copings on the parapets of side walls and of party walls over a lower neighbour."""
    if not s.flat:
        return
    for run, closed in _chains(s, ("side", "over", "blind")):
        pts = [run[0].w.a] + [e.w.b for e in run]
        if len(pts) < 2:
            continue
        if not s.thrift:
            K.sweep(s.far, pts, [(0, -.06), (.035, -.06), (.035, .008), (-.3, .008)], s.stone, s.T, tops=False)
        K.coping(s.m, pts, s.T - .075, .3, .055, .1, s.stone, every=1.2, tops=True)
        K.sweep(s.m, pts, [(0, -.15), (.03, -.15), (.03, -.075)], s.back, s.T)
        for e in run:                                                 # and lead where a lower neighbour's roof meets the wall
            if e.what == "over" and e.L > 1 and e.nh > 2 and e.nh + 1.6 < s.eave:
                K.flashing(s.m, e.w, e.nh + .55, .22, effort=1)


def _without_slots(chains):
    """The chains, parted where a notch of the outline is no wider than the walls stand out: its two sides lie
    on each other there, and a moulding cannot turn back on itself."""
    back = lambda e, g: e.w.n[0] * g.w.n[0] + e.w.n[1] * g.w.n[1] < -.9
    for run, closed in chains:
        cuts = [i for i in range(0 if closed else 1, len(run)) if back(run[i - 1], run[i])]
        if cuts and closed:
            run, cuts, closed = run[cuts[0]:] + run[:cuts[0]], [i - cuts[0] for i in cuts[1:]], False
        for i, j in zip([0] + cuts, cuts + [len(run)]):
            yield run[i:j], closed


def _rear_eaves(s):
    """Three brick courses stepping out and a half-round gutter: what a plain rear wall ends in."""
    kinds = ("rear",) if s.flat else ("rear", "side", "over", "blind")
    s.eaves = []
    for run, closed in _without_slots(_chains(s, kinds)):
        pts = [run[0].w.a] + [e.w.b for e in run]
        if not closed:
            for end, e in ((0, _next(s, run[0], -1)), (1, _next(s, run[-1], 1))):
                if e.what == "party":
                    pts = _stretch(pts, end, _to_line(s, run[-end], e, pts[-end]))
        else:
            pts = pts[:-1]
        y = s.R
        c = EAVE / 3
        if s.flat:
            K.sweep(s.mesh, pts, [(0, -EAVE), (.13, 0)], s.back, y, closed=closed, ends=False)
            K.sweep(s.mesh, pts, [(.13, 0), (-WALL, -EAVE)], "rows_roofline_deck", y, closed=closed, ends=False, tops=True)
        else:
            K.sweep(s.mesh, pts, [(0, -EAVE), (.13, -c), (.13, 0), (0, 0)], s.back, y, closed=closed, ends=False, tops=True)
        if not s.thrift:
            K.sweep(s.far, pts, [(0, -.06), (.1, -.05), (.11, 0)], s.pipe, y - .012, .14, closed=closed, ends=False)
        if all(K.open_ahead(e.w, s.ctx) < 1.2 for e in run if e.L > .5):   # a slot nobody gets into
            s.eaves.append((run, pts))
            continue
        K.sweep(s.m, pts, K.brick_eave_profile(3, c, .046) if y < 13 else K.brick_eave_profile(2, EAVE / 2, .067), s.back, y - EAVE, closed=closed)
        K.sweep(s.m, pts, K._arc(.065, 0, .065, .065, -180, 0, 4 if y < 10.5 else 3) + [(.134, .012)], s.pipe, y - .006, .142, closed=closed)
        for w, u in K.spaced(pts, 2.0, .2, 0) if not closed else ():  # its straps
            w.box(s.m, s.pipe, u - .012, u + .012, y - .078, y + .012, .14, .283, "f")
            w.box(s.m, s.pipe, u - .012, u + .012, y - .084, y - .078, .14, .283, "b")
        s.eaves.append((run, pts))


def _mine(s, e):
    """Whether this house builds what stands on the party line it shares behind the edge e: the one whose id
    sorts first does; against a building without this module, always this one."""
    return e.nb is None or e.nb not in BUILDINGS or s.v.key < e.nb


def _level(s, e):
    """The difference between the neighbour's roof and this one's (0 when they are one height)."""
    return e.nh - s.v.top


def _abuts(s, e):
    """Whether the neighbour behind the party wall e keeps to its own side of the line, 8 cm from this house. One
    that is much taller does not: the generator stands its wall 0.3 m out over the lower house, and the two
    fronts lie in one plane there for 26 cm (party_edges() in make_building_models.py)."""
    return e.what == "party" and e.nb is not None and s.ctx.heights.get(s.v.key, s.v.top) >= e.nh - .6


def _faces(s, key, p, n):
    """Whether the building `key` has a wall that starts at the plan point p in the plane with the normal n, and so
    can close the joint there itself."""
    for k, rings in s.ctx.grid.get((int(p[0] // s.ctx.cell), int(p[1] // s.ctx.cell)), ()):
        for a, b in ((r[i - 1], r[i]) for r in (rings if k == key else ()) for i in range(len(r))):
            w = K.Wall(a, b) if math.dist(a, b) > .3 else None
            if w and abs(w.n[0] * n[0] + w.n[1] * n[1]) > .97 and min(math.dist(a, p), math.dist(b, p)) < .35:
                return True
    return False


def _reach(s, e):
    """How far what this house carries along its walls (cornice, eave, courses) goes on past the end of the wall at
    the party wall e: to the line, or short of the front of a taller neighbour that laps over this one's."""
    return SLIT if _abuts(s, e) or e.nb is None else SLIT - WALL


def _party_walls(s):
    """The wall between two houses goes on through the roof, coped in stone; at the back it stands out on two
    corbels past the eaves of both."""
    for e in s.edges[0]:
        if e.what != "party" or e.L < 2.0 or not s.flat or e.nb is None or abs(_level(s, e)) > .7 or not _mine(s, e):
            continue
        both = e.nb in BUILDINGS
        o0, o1 = (-.15, .15) if both else (-.26, -SLIT)
        yt = s.T - .1 + max(0.0, _level(s, e))
        w = K.Wall(e.raw.a, e.raw.b, tops=True)
        ends = [_next(s, e, -1), _next(s, e, 1)]
        grow = [.34 if q.what == "rear" and q.L > .5 else 0.0 for q in ends]
        u0, u1 = -grow[0], w.L + grow[1]
        w.box(s.far, "chimney_brick", 0, w.L, s.eave, yt, o0, o1, "flrk")
        w.box(s.far, s.stone, u0 - .05 * bool(grow[0]), u1 + .05 * bool(grow[1]), yt, yt + .09, o0 - .05, o1 + .05, "flrkt")
        for q, g, end in zip(ends, grow, (0, 1)):
            if not g:
                continue
            x = q.L + SLIT if end == 0 else -SLIT                      # the party line on the rear wall's own metres
            x += 0 if both else (-.15 if end == 0 else .15)
            q.w.box(s.far, s.back, x - .15, x + .15, s.R - .2, yt, -.08, .34, "flrb")      # its end past the eaves
            for k, (dy, out) in enumerate(((.3, .2), (.4, .1))):
                q.w.box(s.m, s.back, x - .15, x + .15, s.R - dy, s.R - dy + .1, 0, out, "flrb")
            _stone_end(s, q.w, x, yt)


def _stone_end(s, w, x, y):
    """The kneeler that ends a party wall's coping over the alley."""
    w.box(s.m, s.stone, x - .22, x + .22, y - .012, y + .11, .02, .42, "flrb")


def _meet(s):
    """The plain string courses the generator lays on a front, on the detail tier, made to meet. At a party line
    they stop with the wall, 4 cm short, and the two houses' stones stood 8 cm apart: they are drawn out to it,
    or back from the front of a taller neighbour, which laps over this one's (_abuts).
    At the corners of a bow every facet has its own piece, square at the ends, with an open wedge between two:
    their outer corners go to the mitre. Moves the corners of what is there; nothing is added."""
    courses, moves = s.rl["courses"], []                      # (where a corner of a course may be, how near, how far it moves)
    for e in s.edges[0]:
        by = _reach(s, e) if e.what == "party" and e.nb else 0
        for q, end in ((_next(s, e, -1), 1), (_next(s, e, 1), 0)) if by else ():
            if q.what == "front" and q.L > .3 + abs(by):
                p, go = (q.w.b, by) if end else (q.w.a, -by)
                moves += [((p[0] + q.w.n[0] * d, p[1] + q.w.n[1] * d), (q.w.eu[0] * go, q.w.eu[1] * go)) for d in {0.0, *(c[2] for c in courses)}]
    for bow in s.rl["bows"]:
        for p, q, r in zip(bow, bow[1:], bow[2:]):
            n0, n1 = K.Wall(p, q).n, K.Wall(q, r).n
            k = 1 + n0[0] * n1[0] + n0[1] * n1[1]
            if k < .5:
                continue
            for d in {c[2] for c in courses}:
                m = (q[0] + (n0[0] + n1[0]) / k * d, q[1] + (n0[1] + n1[1]) / k * d)
                for n in (n0, n1):
                    f = (q[0] + n[0] * d, q[1] + n[1] * d)
                    moves.append((f, (m[0] - f[0], m[1] - f[1])))
    for mat, p in s.far.prims.items() if moves and courses else ():
        v, b0 = (tuple(s.ctx.start["detail"].get(mat, (0, 0))) + (0,))[:2]
        for n in p.polys[b0:]:
            at, v = range(3 * v, 3 * (v + n), 3), v + n
            if not any(all(y0 - .01 < p.pos[i + 1] < y1 + .04 for i in at) for y0, y1, _ in courses):
                continue                                # not a course: a cornice end may start inside one's height
            for i in at:
                for f, by in moves:
                    if abs(p.pos[i] - f[0]) < .004 and abs(p.pos[i + 2] + f[1]) < .004:
                        p.pos[i] += by[0]
                        p.pos[i + 2] -= by[1]
                        break


def _trim_laps(s):
    """What the other modules carry along a front to its end (belts, a water table) is cut off, like the courses in
    _meet(), where the wall of a taller neighbour laps over it. Moves corners; nothing is added."""
    for e in s.edges[0]:
        if e.what != "party" or _reach(s, e) > 0:
            continue
        for q, end in ((_next(s, e, -1), 1), (_next(s, e, 1), 0)):
            if q.what != "front" or q.L < 1:
                continue
            w, sg = q.w, 1 if end else -1
            lim = w.L + _reach(s, e) if end else -_reach(s, e)
            for tier, x in (("detail", s.far), ("close", s.m)):
                for mat, p in x.prims.items():
                    if mat in G.TEXTURED:
                        continue
                    v, b0 = (tuple(s.ctx.start[tier].get(mat, (0, 0))) + (0,))[:2]
                    for n in p.polys[b0:]:
                        at, v = range(3 * v, 3 * (v + n), 3), v + n
                        r = [(p.pos[i] - w.a[0], -p.pos[i + 2] - w.a[1]) for i in at]
                        if any(not -.02 < x * w.n[0] + y * w.n[1] < .7 for x, y in r):
                            continue
                        over = [(x * w.eu[0] + y * w.eu[1] - lim) * sg for x, y in r]
                        if not .01 < max(over) < WALL + .1 or not (min(over) < -.15 or min(over) > .2 and max(over) - min(over) < .006):
                            continue                                  # clear of the line, or a small thing of its own
                        for i, d in zip(at, over):
                            if d > 0:
                                p.pos[i] -= w.eu[0] * d * sg
                                p.pos[i + 2] += w.eu[1] * d * sg


def _part_course(s, w, q):
    """The stone course over the basement that another module carries along a side wall (rows_entrances: round the
    corner from the front) ran on across the doors there: it is parted at the frame q, and its ends are closed."""
    for tier, x in (("detail", s.far), ("close", s.m)):
        ends = {}
        for mat, p in list(x.prims.items()):
            if mat in G.TEXTURED:
                continue
            v, b0 = (tuple(s.ctx.start[tier].get(mat, (0, 0))) + (0,))[:2]
            for n in p.polys[b0:]:
                at, v = range(3 * v, 3 * (v + n), 3), v + n
                r = [((p.pos[i] - w.a[0]) * w.eu[0] + (-p.pos[i + 2] - w.a[1]) * w.eu[1], p.pos[i + 1],
                      (p.pos[i] - w.a[0]) * w.n[0] + (-p.pos[i + 2] - w.a[1]) * w.n[1]) for i in at]
                left = [u < q.u0 - .02 for u, _, _ in r]
                if n != 4 or sum(left) != 2 or not all(k or u > q.u1 + .02 for k, (u, _, _) in zip(left, r)) or not all(q.y0 + .1 < y < q.y1 and -.01 < o < .2 for _, y, o in r):
                    continue
                w.face(x, mat, [(q.u1 if k else u, y, o) for k, (u, y, o) in zip(left, r)])
                for i, k, (u, y, o) in zip(at, left, r):
                    if not k:
                        p.pos[i] -= w.eu[0] * (u - q.u0)
                        p.pos[i + 2] += w.eu[1] * (u - q.u0)
                ends.setdefault(mat, set()).update((round(y, 4), round(o, 4)) for _, y, o in r)
        for mat, c in ends.items() if tier == "close" else ():
            c = sorted(c, key=lambda e: (e[0], -e[1]))
            c = [(c[0][0], 0.0)] + [e for i, e in enumerate(c) if e[0] > c[0][0] + .001 or not i]
            w.face(x, mat, [(q.u0, y, o) for y, o in reversed(c)])
            w.face(x, mat, [(q.u1, y, o) for y, o in c])


def _joints(s):
    """Two fronts stand 8 cm apart, each a little inside its party line: the masonry of this one goes on across
    the gap, stone foot and all, and a straight joint of mortar up its middle parts the two houses. Beside a
    lower house the wall of this one runs on in front of it: there it is made whole down to the ground, and the
    joint is at its corner."""
    for e in s.edges[0]:
        laps = e.what == "over" and e.nb in BUILDINGS
        if e.L < .3 or not laps and not _abuts(s, e):
            continue
        for q, end in ((_next(s, e, -1), 1), (_next(s, e, 1), 0)):
            if q.what in ("party", "over") or q.L < .3 or not laps and not _mine(s, e) and _faces(s, e.nb, q.raw.b if end else q.raw.a, q.w.n):
                continue
            if laps:
                a, b = (q.L - WALL + SLIT - .01, q.L) if end else (0, WALL - SLIT + .01)
                for u0, u1, _ in q.bows:
                    a, b = (max(a, u1), b) if end else (a, min(b, u0))
                if b - a < .05 or any(r.u0 < b and r.u1 > a for r in _openings(s, q.w, 0, s.T + _level(s, e))):
                    continue
            else:
                a, b = (q.L - .01, q.L + 2 * SLIT + .01) if end else (-2 * SLIT - .01, .01)
            y1 = min(q.h or s.T, s.T + _level(s, e)) - (.1 if q.what == "front" else .14)
            foot = next((f.storeys[0] for f in s.faces if f.storeys and math.dist(f.w.a, q.w.a) < .03 and math.dist(f.w.b, q.w.b) < .03), None)
            y = foot.y1 if foot and foot.y1 < 2 and foot.masonry(s.far, a, b, foot.y0, foot.y1, .003) else -.2
            if laps and foot:                                         # wide enough to be seen: the wall's own paint
                for st in next(f for f in s.faces if foot in f.storeys).storeys:
                    if st.y1 > y + .01 and st.y0 < y1 - .01 and st.masonry(s.far, a, b, max(y, st.y0), min(y1, st.y1), .003):
                        y = min(y1, st.y1)
            if y1 - y > .01:
                q.w.rect(s.far, s.brick if q.what == "front" else s.back, a, b, y, y1, .003)
            x = (q.L if end else 0) if laps else (a + b) / 2
            q.w.rect(s.m, "rows_roofline_joint", x - .006, x + .006, -.2, y1, .0055)


# ---- gables ----------------------------------------------------------------------------------------------------

def _gable_path(shape, w, h):
    """The outline of a gable w wide and h high, from its right foot over the top to its left foot, as (u, y)
    from the middle: "steps", "scroll" (hollow shoulders under a round head) or "straight" (raked, with a
    square top stone)."""
    a = w / 2
    if shape == "steps":
        half = [q for k in range(3) for q in ((a * (1 - .27 * k), h * k / 3), (a * (1 - .27 * k), h * (k + 1) / 3))]
    elif shape == "scroll":
        c = [(a - .42 * a * math.sin(math.radians(t)), .56 * h - .4 * h * math.cos(math.radians(t))) for t in (0, 22, 45, 68, 90)]
        half = [(a, 0)] + c + [(.58 * a, .64 * h)] + [(.46 * a * math.cos(math.radians(t)), .64 * h + .36 * h * math.sin(math.radians(t))) for t in (0, 30, 60)]
    else:
        half = [(a, 0), (a, .1 * h), (.2 * a, .84 * h), (.2 * a, h)]
    left = [(-u, y) for u, y in reversed(half)]
    return half + ([(0, h)] if shape == "scroll" else []) + left


def _gables(s):
    """Flemish gables on the parapet: brick, coped stone by stone, each with something in its middle."""
    m, far, mesh = s.m, s.far, s.mesh
    no = "".join(c for c in s.b.tags.get("addr:housenumber", "").split(";")[0].split(",")[0].split("-")[0] if c.isdigit())
    first = int(no) // 2 if no else G.h32(s.b.ref + "|gable")
    for i, (c, eu, n, y, wide, rise) in enumerate(s.rl["gables"]):
        shape = ("steps", "scroll", "straight")[(first + i) % 3]
        w = K.Wall(G.row_off(c, eu, -wide / 2), G.row_off(c, eu, wide / 2))
        path = [(u + wide / 2, y - .02 + yy) for u, yy in _gable_path(shape, wide, rise + .04)]
        _raised(s, w, path, .05)
        K.trim(mesh if s.thrift else far, w, path, [(0, .012), (.09, .012)], s.stone, ends=False, o=.05)
        K.gable_coping(m, w, path, .39, .1, .055, s.stone, o=.05, every=.9, kneelers=shape != "steps", effort=2)
        if shape == "steps":
            for k in range(3):
                for sg in (-1, 1):                                     # the block at the foot of each step
                    x = wide / 2 + sg * wide / 2 * (1 - .27 * k)
                    w.box(m, s.stone, x - .17, x + .17, y + rise * k / 3 - .02, y + rise * k / 3 + .14, -.33, .125, "flrb")
        mid = y + rise * .42
        what = (first + i) % 4
        if what == 0:
            K.panel(m, w, K.Rect(wide / 2 - .42, wide / 2 + .42, mid - .45, mid + .5), s.stone, raise_=.05, edge=.09, o=.05, effort=2)
            K.ornament(m, w, wide / 2, mid + .02, .5, "lozenge", s.stone, .05, o=.055, effort=2)
        elif what == 1:
            K.louvre(m, w.out(.05), K.Rect(wide / 2 - .16, wide / 2 + .16, mid - .45, mid + .45), s.stone, pitch=.11, effort=2)
            K.head(m, w.out(.05), K.Rect(wide / 2 - .16, wide / 2 + .16, mid - .45, mid + .45), "flat", s.stone, h=.14, d=.06, effort=2)
            K.sill(m, w.out(.05), K.Rect(wide / 2 - .16, wide / 2 + .16, mid - .45, mid + .45), s.stone, effort=2)
        elif what == 2:
            K.ornament(m, w, wide / 2, mid + .05, .8, "roundel", s.stone, .07, o=.05, effort=2)
        else:
            q = K.Rect(wide / 2 - .3, wide / 2 + .3, mid - .5, mid + .25)
            w.out(.05).rect(m, "rows_roofline_new_brick", q.u0, q.u1, q.y0, q.y1, .004)
            K.head(m, w.out(.05), q, "segmental", s.stone, h=.16, d=.05, rise=.18, fill="rows_roofline_new_brick", effort=2)
            K.sill(m, w.out(.05), q, s.stone, effort=2)
        if shape != "straight" and (first // 3 + i) % 2 == 0 or shape == "straight":    # a ball on the top stone
            yy = y + rise + .11
            t = K.Wall(w.a, w.b, tops=True)
            t.box(m, s.stone, wide / 2 - .13, wide / 2 + .13, yy, yy + .14, -.25, .01, "flrkt")
            K.lathe(m, t, (wide / 2, yy + .14, -.12), [(.05, 0), (.05, .05), (.11, .1), (.14, .19), (.11, .28), (0, .33)], s.stone, sides=8, back=True)


# ---- mansards --------------------------------------------------------------------------------------------------

def _mansard(s):
    """Dormers, slates, a lead roll along the curb, and a coping up the slope at each party wall."""
    m, far, mesh, q = s.m, s.far, s.mesh, s.rl["mansard"]
    y0, y1, d, inset = q["y0"], q["y1"], q["d"], q["inset"]
    ring, n = s.edges[0], len(s.edges[0])
    for i, e in enumerate(ring):
        if e.L < .05:
            continue
        top = K.on(e.w, [(inset[i][0], 0, -inset[i][1])])[0], K.on(e.w, [(inset[(i + 1) % n][0], 0, -inset[(i + 1) % n][1])])[0]
        if e.what == "party":
            if e.nb is not None and not _mine(s, e) and e.nb in _MANSARDS:
                continue
            path = [(e.L, y0 - .02), (top[1], y1), (top[0], y1), (0, y0 - .02)]
            path = [p for k, p in enumerate(path) if k == 0 or math.dist(p, path[k - 1]) > .05]
            K.gable_coping(far, e.w, path, .3, .09, .12, s.stone, kneelers=False, effort=0)
            K.gable_coping(m, e.w, path, .33, .1, .135, s.stone, every=1.1, kneelers=False, effort=1)
            continue
        K.slate_rows(m, e.w, y0, y1, d, course=.25, left=top[0], right=e.L - top[1], effort=1)
        t = K.Wall(inset[i], inset[(i + 1) % n])
        K.sweep(m, t, [(0, -.16), (.035, -.13), (.07, -.02), (.09, .0), (.09, .05), (.06, .08), (0, .09)], "kit_lead", y1)
        K.sweep(far, t, [(.06, -.1), (.075, .07)], "kit_lead", y1, ends=False)
    lrng = K.rng(s.v.key, "dormers")
    for e in q["fronts"]:
        if e["L"] <= 1.6:
            continue
        w = K.as_wall(e).out(-.1)
        k = e.get("nwin", s.o["nwin"])
        half = min(.66, w.L / k * .31)
        foot = y0 + .22
        tall = (y1 - y0) * .8 - .22
        for j in range(k):
            u = w.L * (j + .5) / k
            K.dormer(mesh, w, u, foot, half * 2, tall, d - .1, roof="pediment", rise=.36, mat="trim_white", cheek_mat="slate", over=.1, small=m, effort=1)
            K.flashing(m, w.part(u - half - .05, u + half + .05).out(.002), foot - .06, .16, effort=1)
            f = max(.12, half * .26)
            r = K.opening(u - half + f, u + half - f, foot + .16, foot + tall - .1)
            if s.ctx.lit is not None and s.v.use != "none":
                room = G._room_schedule(lrng, s.v.use)
                if room:
                    G._lit_quad(s.ctx, w.at(r.u0), w.at(r.u1), w.n, -.045, 0.0, 1.0, r.y0, r.y1, "lit_warm" if lrng.random() < .6 else "lit_soft", [(room[0], room[1])])
        for j in range(int(w.L / .75)):                                # snow guards, two staggered rows over the gutter
            u = .3 + .75 * j
            if any(abs(u - w.L * (i + .5) / k) < half + .12 for i in range(k)):
                continue
            y = y0 + .3 + .22 * (j % 2)
            o = .1 - (y - y0) / (y1 - y0) * d
            w.face(m, "kit_lead", [(u - .05, y, o + .02), (u + .05, y, o + .02), (u + .05, y + .11, o + .07), (u - .05, y + .11, o + .07)])


# ---- chimneys --------------------------------------------------------------------------------------------------

def _over_edge(edge, top, back, far=22.0):
    """Whether somebody in the street sees a stack `top` high that stands `back` metres behind an eave `edge` high."""
    return top > 1.7 + (edge - 1.7) * (far + back) / far


def _chimneys(s):
    """One stack to a party wall, near the front rooms, and on deep houses one more over the back ones; the
    two houses' flues stand in it together."""
    seen, s.stacks = set(), []
    for e in sorted((e for e in s.edges[0] if e.party and e.L > 5.5), key=lambda e: -e.L):
        side = (e.nb, round(math.atan2(e.w.n[1], e.w.n[0]) / 1.5))
        if side in seen:
            continue
        seen.add(side)
        up = _level(s, e)
        if e.what == "party" and (up > .7 or not _mine(s, e)):
            continue
        r = K.rng("+".join(sorted((s.v.key, e.nb or "none"))), "stack")
        if r.random() > (.95 if e.what == "blind" else .82):
            continue
        near = min((0, 1), key=lambda k: math.dist(e.w.at(e.L * k), s.main["mid"]))   # which end is the street's
        both = e.what == "party" and e.nb in BUILDINGS
        o = 0.0 if both else -.5 if e.what == "party" else -.17 if e.what == "over" else -.46
        spots = [min(e.L / 2, 2.6 + r.uniform(0, 1.6))]
        if e.L > 12 and r.random() < .6:
            spots.append(e.L - 2.6 - r.uniform(0, 1.8))
        for k, along in enumerate(spots):
            u = along if near == 0 else e.L - along
            hu, hv = r.choice((.62, .8, .95)), .3
            base = K.Wall(e.raw.a, e.raw.b)
            c = base.at(u * base.L / e.L, o)
            s.stacks.append((e, u, hu))
            top = (s.T if s.flat else s.rl["mansard"]["y1"]) + max(0.0, up if e.what == "party" else 0.0) + r.choice((.9, 1.15, 1.4, 1.7))
            s.mesh.box("chimney", c, e.w.eu, hu, hv, s.eave, top, top_mat="roof_dark")
            pots = 2 if hu < .7 else 3 if hu < .9 else 4
            if not k:
                s.far.box("chimney", c, e.w.eu, hu + .07, hv + .07, top - .17, top + .03, bottom=True)
            cap = r.choice(("trim_stone", "trim_stone", "kit_lead", "rows_roofline_step"))
            if e.what != "party" or _over_edge(s.T, top, along) or _over_edge(s.R, top, e.L - along):     # the others are never seen from within its reach
                K.chimney_cap(s.m, c, e.w.eu, hu, hv, top + .04, cap=cap, pots=2 if k else pots, effort=int(top < 12.5 and not k))
            w = K.at_point(c, e.w.eu, tops=True)
            pr = min(.13, hv * .45, hu * .7 / pots * 1.3) - .012
            for j in () if k or s.thrift else (0, pots - 1):
                K.lathe(s.far, w, ((j - (pots - 1) / 2) * 2 * hu * .8 / pots, top + .03, 0), [(pr, 0), (pr * .9, .44)], "kit_pot", sides=4, turn=45, back=True)


# ---- rain pipes ------------------------------------------------------------------------------------------------

def _front_pipe(s):
    """A rain pipe down the party line at the start of the front, from under the cornice; left out where the
    front door or a bow stands against that line (such a house drains at the back)."""
    e = s.front[0]
    before = _next(s, e, -1)
    lap = max(0.0, -_reach(s, before)) if before.what == "party" else 0.0        # so much of it lies under a taller neighbour's
    if e.L < 1.5 or any(u0 < .45 + lap for u0, _, _ in e.bows) or s.main["L"] < 4.0:
        return
    for q in E._TODO if not s.shop else ():                       # the door cases as rows_entrances laid them out
        if q.u is not None and any(-.3 < u < .42 + lap and abs(o) < .1 for u, o in (E._along(e.w, q.w.at(x)) for x in (q.r.u0 - q.jw, q.r.u1 + q.jw))):
            return
    if any(q.u0 < .3 + lap for q in _openings(s, e.w, 0, s.eave)):
        return
    u, r = .1 + lap if lap else .065, K.rng(s.b, "front pipe")     # hard by the line: the shutters start at .11
    foot = s.ys[1] + .22 if s.shop else 0.0
    over = [(y0, y1, d) for y0, y1, d in s.rl["courses"] if y0 > foot + .1 and y1 < s.frieze - .5]
    head = r.random() < .4
    top = s.frieze - (.3 if head else .02)
    _spout(s, e.w, u, top, foot, over, head, r.choice((2.7, 3.0, 3.4)))
    K.downspout(s.far, e.w, u, top, foot, s.pipe, size=(.085, .055), shoe=False, effort=0)
    _book(s, e.w, 0, .22 + lap, -1, 99)


def _spout(s, w, u, top, foot, over=(), head=False, every=2.4):
    """K.downspout() in two lengths, with more straps on the one within reach."""
    cut = 4.4
    while any(y0 - .5 < cut < y1 + .5 for y0, y1, _ in over):
        cut += .3
    if top - cut < 1.5 or foot > 2:
        K.downspout(s.m, w, u, top, foot, s.pipe, over=over, hopper=head, every=every, effort=1)
        return
    K.downspout(s.m, w, u, top, cut, s.pipe, over=[q for q in over if q[0] > cut], hopper=head, every=every, shoe=False, effort=1)
    K.downspout(s.m, w, u, cut - .03, foot, s.pipe, over=[q for q in over if q[0] < cut], every=2.1, effort=1)
    w.box(s.m, s.pipe, u - .058, u + .058, cut - .1, cut + .02, 0, .104, "flr")     # the joint between them


def _rain_pipe(s, w, u, r, over=()):
    """A rain pipe from the gutter of a rear eave: a swan neck back to the wall, then straight down."""
    y = s.R - .07
    K.tube(s.m, w, [(u, y, .2), (u, y - .16, .2), (u, y - .62, .0575)], K.flat_section(.1, .075), s.pipe, caps=False)
    _spout(s, w, u, y - .6, 0.0, over, every=r.choice((3.0, 3.4, 3.8)))
    K.downspout(s.far, w, u, y - .2, 0.0, s.pipe, size=(.085, .055), shoe=False, effort=0)
    _book(s, w, u - .16, u + .16, -1, 99)


# ---- the rears -------------------------------------------------------------------------------------------------

def _number(s):
    no = "".join(c for c in s.b.tags.get("addr:housenumber", "").replace(";", " ").replace(",", " ").replace("-", " ").split(" ")[0] if c.isdigit())
    return int(no) // 2 if no else G.h32(s.b.ref + "|number") % 97


def _houses(s):
    """How many houses stand in this outline: as many as it has front doors."""
    pieces = [p["houses"] for p in s.o.get("line") or () if p.get("houses")] or [s.o.get("houses") or ()]
    return max(1, sum(hs.get("door") is not None for houses in pieces for hs in houses))


def _rears(s):
    """The backs: each stretch of about one house gets a pipe at its party line and one of three outfits
    (service, kitchen, cellar), in turn along the row and mirrored by a seed. A house whose back is broken
    into several walls has one door and one set of meters, on the widest of them; the others get what any
    wall gets, a vent here and there and the cable that runs past."""
    mn = s.main["n"]
    k = _number(s)
    walls = [e for run, _ in s.eaves for e in run if e.what == "rear" and e.L >= 2.0 and e.w.n[0] * mn[0] + e.w.n[1] * mn[1] < -.7]
    if not walls:                                                     # built up behind: the widest wall on a yard is its back
        yard = [e for e in s.edges[0] if e.what in ("rear", "side") and not e.street and e.L > 3 and K.open_ahead(e.w, s.ctx) > 2]
        walls = [max(yard, key=lambda e: e.L)] if yard else []
    s.backs = {id(e) for e in walls}
    ahead = {id(e): K.open_ahead(e.w, s.ctx) for e in walls}
    walls.sort(key=lambda e: (ahead[id(e)] < .9, -e.L))
    units = [(e, i, max(1, round(e.L / 7.5))) for e in walls for i in range(max(1, round(e.L / 7.5)))]
    whole = max(1, round(sum(e.L for e in walls if ahead[id(e)] > .9) / 8.5))      # so many houses' worth of doors and meters
    made, bands = 0, []
    turn = 0
    for e, i, n in units:
        r, free = K.rng(s.b, f"rear{turn}"), ahead[id(e)]
        u0, u1 = e.L * i / n, e.L * (i + 1) / n
        lines = _string(s, e)
        if e.L > 3.0 and e.what == "rear" and (turn < whole or r.random() < .45):
            x = _spot(s, e.w, .2, -.2, s.R - .5, u0 + .15, 2.4, pad=.02, lo=.05, book=False)      # at a party line, or in the pier nearest to it
            if x is not None:
                _rain_pipe(s, e.w, x, r, over=lines)
        if free > .9:
            plan = ("service", "kitchen", "cellar")[(k + k // 4 + turn) % 3] if turn < whole else "plain"
            out = _rear(s, e, u0, u1, plan, r, free, k + turn)
            made += out
            if not out and turn < whole < len(units):
                whole += 1                                            # no room for a door here: the next wall has it
        if i == n - 1 and free > .9 and e.w.n[0] * mn[0] + e.w.n[1] * mn[1] < -.5:       # (a yard wall beside the front has the front's course)
            bands.append((e, lines))
        turn += 1
    if 0 < made < _houses(s):
        _more_doors(s, [e for e in walls if ahead[id(e)] > .9], _houses(s) - made, k)
    for e, lines in bands:
        _band(s, e, lines)


def _more_doors(s, walls, n, k):
    """Several houses in one outline have a way out each: `n` more doors, in what room is left between the first ones
    on the backs, and then on the walls of the yard beside them."""
    yard = [e for e in s.edges[0] if e.what in ("rear", "side") and e not in walls and not e.street and e.L > 4 and K.open_ahead(e.w, s.ctx) > 2 and not _on_street(s, e)]
    for e in walls + sorted(yard, key=lambda e: -e.L):
        cuts = max(1, round(e.L / 5))
        for i in range(cuts) if e.L > 3 else ():
            u0, u1 = e.L * i / cuts, e.L * (i + 1) / cuts
            if n < 1 or any(u0 - .6 < (a + b) / 2 < u1 + .6 and y0 < 0 and 1 < b - a < 2 for a, b, y0, y1 in _used(s, e.w)):
                continue                                              # one there already
            r = K.rng(s.b, f"door{e.i}{i}")
            x = _spot(s, e.w, 1.06, -.2, 2.36, (u0 + u1) / 2, 2.2, pad=0)
            if x is not None:
                _back_door(s, e.w, x, "service", r, k + i + 1)
            elif _low_door(s, e.w, u0, u1, (u0 + u1) / 2, "service", r, k + i + 1) is None:
                continue
            n -= 1


def _string(s, e):
    """The course at the level of the first floor, for the pipes to step over; drawn once the doors are in."""
    return [(s.ys[1] - .05, s.ys[1] + .04, .045)] if len(s.ys) > 2 and not s.shop else []


def _band(s, e, lines):
    """The course itself: up to the frames of the doors, clear of the meters, and to the party lines, where the
    next house's goes on."""
    for y0, y1, d in lines:
        gaps = []
        for a, b, c, d1 in _used(s, e.w):
            if c < y1 and d1 > y0 and d1 < 50:
                door = c < -.15 and b - a > 1
                gaps.append(((a + b) / 2 - .482, (a + b) / 2 + .482) if door else (a, b))
        for a, b in e.w.spans(gaps, least=.2):
            p, q = _next(s, e, -1), _next(s, e, 1)
            a -= _to_line(s, e, p, e.w.at(0)) if a < .01 and p.what == "party" else 0
            b += _to_line(s, e, q, e.w.at(e.L)) if b > e.L - .01 and q.what == "party" else 0
            K.sweep(s.m, K.Wall(e.w.at(a), e.w.at(b)), [(0, 0), (d, .01), (d, y1 - y0 - .02), (0, y1 - y0)], "row_trim_brown", y0)


def _to_line(s, e, q, end):
    """_reach() for a course or an eave on the rear wall e, whose `end` is at the party wall q: a taller neighbour
    that has no wall in this plane laps over nothing here, and they run up to its side."""
    return _reach(s, q) if _reach(s, q) > 0 or _faces(s, q.nb, end, e.w.n) else 2 * SLIT


_DOORS = ("kit_green", "door", "kit_black", "kit_grey", "kit_door_blue", "kit_door_red")


def _rear(s, e, u0, u1, plan, r, ahead, k):
    """One house's back, or with the plan "plain" a further piece of it. Returns whether it has a way out."""
    m, w, ys = s.m, e.w, s.ys
    flip = r.random() < .4
    at = lambda t: u0 + (u1 - u0) * (1 - t if flip else t)
    x = None
    if plan == "cellar" and ahead > 3 and e.L > 3:
        x = _spot(s, w, 1.42, -.2, .95, at(.3), 3.5, stones=False)
        if x is not None and any(G.rows_on_walk(w.at(x + d, o)) for d in (-.7, 0, .7) for o in (.4, 1.0, 1.5)):
            x = None
        if x is not None:
            K.cellar_bulkhead(s.mesh, w, x, 1.3, 1.35, .74, mat="rows_roofline_step", door_mat=r.choice(("kit_green", "kit_grey", "door", "kit_black")), small=m, effort=2)
            _book(s, w, x - .7, x + .7, .9, 1.3)
    if x is None and plan != "plain":
        if plan != "cellar":
            x = _spot(s, w, 1.06, -.2, 2.36, at(.28), 4.0, pad=0)
        if x is not None:
            _back_door(s, w, x, plan, r, k)
        else:
            x = _low_door(s, w, u0, u1, at(.28), plan, r, k)
        if x is None and plan == "cellar":
            x = _spot(s, w, 1.06, -.2, 2.36, at(.28), 4.0, pad=0)
            if x is not None:
                _back_door(s, w, x, plan, r, k)
    # what hangs on the wall between the windows
    if plan == "cellar" or plan != "plain" and r.random() < .4:
        g = _spot(s, w, .66, -.1, 1.02, at(.08), 3.0)
        if g is not None:
            K.gas_meter(m, w, g + .02, 0.0, r.choice(("kit_grey", "kit_steel")), effort=2 if r.random() < .3 else 1)
    drop = _meters(s, w, at(.12), plan, r) if plan != "plain" else None
    if plan == "kitchen" or r.random() < (.3 if plan == "plain" else .6):
        g = _spot(s, w, .44, 2.3, 2.85, at(.62), 3.0)
        if g is not None:
            K.vent_hood(m, w, g, 2.42, mat=r.choice(("kit_steel", "kit_steel", "kit_white", "rows_roofline_pipe_brown")))
    for j in range(1, len(ys) - 1):                                    # dryers and bathrooms, floor by floor
        if r.random() < (.62 if j < 3 else .4):
            y = ys[j] + r.uniform(.28, .42)
            g = _spot(s, w, .26, y - .14, y + .14, at(r.uniform(.25, .95)), 3.0)
            if g is not None:
                K.dryer_vent(m, w, g, y, r.choice(("kit_white", "kit_white", "kit_steel", "rows_roofline_pipe_brown")), effort=2 if j < 2 else 1 if j < 3 else 0)
    if plan != "plain" and r.random() < .6:
        g = _spot(s, w, .2, .4, .8, at(.5), 3.0)
        if g is not None:
            K.hose_bib(m, w, g, .58, effort=2 if r.random() < .3 else 1)
    # the cable that runs from house to house between the first and the second floor (black, as published)
    wired = False
    if len(ys) > 3 or s.shop:
        y = _cable_y(s)
        a = u0 - (SLIT if u0 < .1 and _next(s, e, -1).what == "party" else 0)       # over to the next house's
        b = u1 + (SLIT if u1 > e.L - .1 and _next(s, e, 1).what == "party" else 0)
        if not _openings(s, w, y - .06, y + .06):
            wired = True
            K.conduit(m, w, [(a, y), (b, y)], "rows_roofline_cable", r=.013, off=.024, effort=1)
            if drop is not None:
                K.junction_box(m, w, drop, y - .02, .13, .05, "kit_grey", effort=1)
            elif r.random() < (.4 if plan == "plain" else .9):
                g = _spot(s, w, .16, 1.5, y, at(.55), 3.0)
                if g is not None:                                      # over the stone course, not in it
                    K.conduit(m, w, [(g, y), (g, 1.69)], "rows_roofline_cable", r=.01, off=.02, effort=1)
                    K.junction_box(m, w, g, 1.6, .2, .08, "kit_grey", effort=2)
    if r.random() < .22:                                               # the plates of tie rods at the floors
        for j in range(3 if wired else 2, len(ys) - 1):
            for t in (.3, .72):
                g = _spot(s, w, .3, ys[j] - .16, ys[j] + .16, at(t), 1.0)
                if g is not None:
                    K.anchor_plate(m, w, g, ys[j] - .02, star=k % 2 == 0, effort=int(j < 3 or k % 2 == 0))
    if s.T > 10 and r.random() < .05:
        g = _spot(s, w, .6, s.R - 2.2, s.R - 1.3, at(.9), 3.0)
        if g is not None:
            K.dish(m, w, g, s.R - 1.7, effort=1)
    if len(ys) >= 5 and u1 - u0 > 5 and ahead > 2 and (k * 7 + 3) % 11 < 2:
        _fire_balcony(s, w, u0, u1, r)
    return x is not None


def _cable_y(s):
    return s.ys[2] - .13 + .03 * (G.h32(s.b.ref) % 3) if len(s.ys) > 2 else 4.6


def _meters(s, w, near, plan, r):
    """The electric meters by the party line: one for a house, two, or where it has been cut into flats a row
    of them under one wireway. A pipe goes up from there to the cable. Returns where the pipe stands."""
    m, ys = s.m, s.ys
    up = _cable_y(s) if len(ys) > 3 else 3.4
    y, what = r.choice((1.5, 1.55, 1.62)), r.random()
    if what > .92:                                                    # its meter is in the cellar
        return None
    x = _spot(s, w, .3, y - .45, up, near, 4.0, pad=.03)                      # the pipe first: it needs a clear way up
    if x is None:
        return None
    n = 1 if what < .6 else 2 if what < .8 or len(ys) < 5 else r.choice((3, 4))
    others = [q for q in _used(s, w) if q[2] < y + .6 and q[3] > y - .45][:-1]
    shut = [(q.u0 - EAR - .03, q.u1 + EAR + .03) for q in _openings(s, w, y - .45, y + .6 + SILL)] + [(p - .03, q + .03) for p, q, _, _ in others]
    for n, a in [(k, x - .15 - .3 * d) for k in range(n, 0, -1) for d in (0, k - 1)]:      # as many as fit, to either side of it
        if n == 1 or a > .08 and a + .3 * n < w.L - .08 and not any(p < a + .3 * n and q > a for p, q in shut):
            break
    _book(s, w, a, a + .3 * n, y - .45, y + .6)
    for i in range(n):
        _electric_meter(m, w, a + .3 * i + .15, y, .24 if n > 1 else 0)
    if n > 1:
        w.box(m, "kit_grey", a, a + .3 * n, y + .42, y + .54, 0, .11, "flrtb")
        w.box(m, "kit_grey", a - .012, a + .3 * n + .012, y + .535, y + .55, 0, .125, "flrtb")
    K.conduit(m, w, [(x, y + (.54 if n > 1 else .22)), (x, up)], "kit_grey", r=.022, off=.05, effort=1)
    if len(ys) <= 3:                                                  # no cable runs here: the pipe turns into the wall
        K.junction_box(m, w, x, up, .12, .09, "kit_grey", effort=1)
    return x


def _electric_meter(m, w, u, y, rise):
    """The kit's electric meter with a rounder glass and its register behind it: people walk past it at arm's
    length, and there the plain one is a hexagon nut."""
    w.box(m, "kit_grey", u - .14, u + .14, y - .32, y + .22, 0, .11, "flrtb")
    w.box(m, "kit_grey", u - .12, u + .12, y - .3, y - .12, .11, .118, "ft")
    K.lathe(m, w, (u, y + .04, .11), [(.092, 0), (.084, .075)], "kit_steel", axis="o", sides=10, turn=18, caps=False)
    K.disc(m, w, u, y + .04, .185, .084, "glass_dark", 10)
    w.rect(m, "kit_white", u - .042, u + .042, y + .045, y + .083, .187)
    if rise:
        K.conduit(m, w, [(u, y + .22), (u, y + .22 + rise)], "kit_grey", r=.022, off=.05, effort=1)


def _low_door(s, w, u0, u1, near, plan, r, k):
    """Where no pier is wide enough for a door: the cellar's own, in the place of one of its windows, one low
    step above the ground and its head under the sill of the window over it. Returns where it stands."""
    found = []
    for wf, st, q in s.windows:
        if st.y0 > .3 or q not in st.windows or math.dist(wf.a, w.a) > .03 or wf.n[0] * w.n[0] + wf.n[1] * w.n[1] < .999:
            continue
        c = (q.u0 + q.u1) / 2
        over = min((p.y0 for p in _openings(s, w, q.y1 + .1, q.y1 + 3) if p.u0 < c + .55 and p.u1 > c - .55), default=9)
        h = min(2.03, over - .29)                                      # its frame ends at the underside of that sill
        if u0 <= c <= u1 and .62 < c < w.L - .62 and h > 1.62 and not any(a < c + .52 and b > c - .52 and y1 > -.1 and y0 < h for a, b, y0, y1 in _used(s, w)):
            found.append((abs(c - near), c, st, q, h, over))
    if not found:
        return None
    _, x, st, q, h, over = min(found, key=lambda t: t[:2])
    K.clear_box(s.mesh, s.ctx, w, q.grow(.2, .16, .2), proud=.3, tiers=("detail", "close"))      # its bars, its sill
    st.blank(s.far, q, .003)
    if q.y1 > h + .4:                                                 # a tall one is bricked up over the door
        w.rect(s.far, st.brick(), q.painted.u0 - .12, q.painted.u1 + .12, h + .06, st.y1, .016)
    K.clear_lit(s.ctx, w, q)
    s.windows = [t for t in s.windows if t[2] is not q]
    tall = over - h > .7
    _back_door(s, w, x, plan, r, k, .16 if tall else .04, h, under=not tall)
    _book(s, w, x - .6, x + .6, -.2, h + (.4 if tall else .1))
    return x


def _back_door(s, w, x, plan, r, k, y=.16, h=2.03, under=False):
    """A service door at grade: a concrete step, a lintel (none where it stands close `under` a window's sill), a
    lamp on every third."""
    m = s.m
    storm = plan == "kitchen" and r.random() < .55 or r.random() < .1
    paint = r.choice(("kit_white", "kit_green", "kit_black")) if storm else r.choice(_DOORS)
    style = "glazed" if storm else "flush" if plan == "service" and r.random() < .6 else r.choice(("half9", "panel4", "half", "panel2"))
    frame = r.choice(("kit_white", "kit_white", paint if not storm else "kit_white"))
    wide = .86 if h > 1.8 else .8
    q = K.door(m, w, x, y, wide, h, style=style, mat=paint, frame_mat=frame,
               hand=r.choice("lr"), handle="lever" if style == "flush" or storm else "knob", metal=r.choice(("kit_steel", "kit_brass")), kick=style == "flush" or storm,
               closed_by=style == "flush", effort=2 if r.random() < .4 else 1)
    s.ways.append((w, q))
    w.rect(s.far, frame, q.u0 + .015, q.u1 - .015, y, q.y1 - .015, .01)       # the far copy lies behind the leaf's
    w.rect(s.far, paint, x - wide / 2, x + wide / 2, y, y + h, .0175)          # glass (.02) and its sunk panels (.022)
    w.box(m, "rows_roofline_step", x - .62, x + .62, -.12, y - .001, 0, .3)
    if not under:
        w.box(m, "kit_iron", x - .34, x + .34, y - .001, y + .012, .08, .28, "flrt")        # a mat
        kind = r.choice(("flat", "soldier", "flat"))
        K.head(m, w, q, kind, s.stone if kind == "flat" else s.back, h=.16 if kind == "flat" else .2, d=.05, ears=.1, effort=2)
    if k % 3 == 0 or r.random() < .35:
        if under:                                                     # beside the door, clear of the window over it
            yy = 1.86
            side = next((x + d for d in (.78, -.78, .95, -.95) if .2 < x + d < w.L - .2 and not _openings(s, w.part(x + d - .16, x + d + .16), yy - .2, yy + .2)
                         and not any(a < x + d + .15 and b > x + d - .15 and y1 > yy - .2 and y0 < yy + .2 for a, b, y0, y1 in _used(s, w))), None)
            if side is None:
                return
            x = side
            _book(s, w, x - .19, x + .19, yy - .2, yy + .2)
        else:
            yy = q.y1 + .42
        if r.random() < .5:
            K.wall_pack(m, w, x, yy, effort=2)
            lit = K.Rect(x - .13, x + .13, yy - .06, yy + .08)
            o = .16
        else:                                                         # a jar of glass in a cage
            K.disc(m, w, x, yy + .1, .012, .06, "kit_iron")
            K.lathe(m, w, (x, yy + .06, .1), [(.062, 0), (.062, .05), (.03, .08)], "kit_iron", back=True)
            K.lathe(m, w, (x, yy - .12, .1), [(0, 0), (.04, .02), (.05, .08), (.05, .18)], "kit_lamp", back=True, caps=False)
            w.box(m, "kit_iron", x - .012, x + .012, yy + .08, yy + .104, 0, .1, "lrtbf")
            lit = K.Rect(x - .05, x + .05, yy - .1, yy + .05)
            o = .155
        if k % 3 == 0:
            K.glow(s.ctx, w, lit, o=o, mat="lit_warm")


def _fire_balcony(s, w, u0, u1, r):
    """A level iron fire balcony before one window of an upper floor, with no stair to it."""
    j = len(s.ys) - 2 - (r.random() < .4 and len(s.ys) > 5)
    y = s.ys[j] + .1
    win = [q for q in _openings(s, w, y + .5, y + 1.5) if u0 < q.u0 and q.u1 < u1]
    if not win:
        return
    q = win[r.randrange(len(win))]
    a = max(u0 + .35, min(q.u0 - .4, u1 - 2.5))
    b = a + 2.2
    if any(p[0] < b and p[1] > a and p[2] < y and p[3] > y for p in _used(s, w) if p[3] > 50):
        return
    K.balcony(s.m, w, a, b, y, depth=.78, kind="iron", rail="iron", rail_mat="ord_iron", h=.95, effort=1 if y < 7 else 0)
    w.box(s.far, "ord_iron", a + .02, b - .02, y - .05, y - .012, 0, .74, "flrb")
    w.box(s.far, "ord_iron", a + .05, b - .05, y + .92, y + .945, .0, .73, "flr")


# ---- walls that were built against a neighbour ------------------------------------------------------------------

def _bare_walls(s):
    """A party wall whose neighbour is not there: the flues stand out of it, the openings it had are bricked up,
    the joists of the floors that hung on it have left their pockets, and the house's own services run down it."""
    for e in s.edges[0]:
        for i, (u0, u1) in enumerate(e.open if e.what in ("blind", "party") else ()):
            w = e.w.part(u0, u1)
            if w.L < 1.4:
                continue
            _bare_wall(s, e, w, u0, K.rng(s.b, f"bare{e.i}{i}"))


def _bare_wall(s, e, w, u0, r):
    m, ys, new, old = s.m, s.ys, "rows_roofline_new_brick", "rows_roofline_old_brick"
    top = (s.T if e.what == "blind" else s.R) - .15
    big = w.L > 8
    for a, u, hu in s.stacks:                                         # the chimney breast under each stack
        x = u - u0
        if a is e and .9 < x < w.L - .9:
            h = hu + .1
            d0 = .1 if s.ctx.footprint_at(w.at(x, -.1), (s.v.key,)) else .28      # less where the wall stands on the plot next door
            w.bracket(s.mesh, "wall_brick", [(0, 2.3), (d0, 2.62), (d0, top - 1.7), (0, top - 1.1)], x - h, x + h)
            for y, d in ((2.5, d0 + .03), (top - 1.78, d0 + .04)):
                w.box(m, s.back, x - h - .03, x + h + .03, y, y + .14, d0 - .08, d, "flrb")
            _book(s, w, x - h - .15, x + h + .15, 2.2, 99)
    K.sweep(m, w, [(.022, -.2), (.022, .56), (0, .6)], "rows_roofline_parge", 0)
    # the rain pipe, from an outlet in the parapet
    if w.L > 3.5:
        x = .4 if r.random() < .5 else w.L - .4
        y = s.eave + .02 if e.what == "blind" else s.R - .5
        if e.what == "blind":
            K.scupper(m, w, x, y, effort=1)
        K.downspout(m, w, x, y - .36, 0.0, s.pipe, every=2.4, effort=1)
        K.downspout(s.far, w, x, y - .4, 0.0, s.pipe, size=(.085, .055), shoe=False, effort=0)
        _book(s, w, x - .2, x + .2, -1, 99)
    # openings bricked up, in columns, at the building's own floors
    cols = max(1, round(w.L / 6.5)) if big else 1 if w.L > 4 else 0
    for c in range(cols):
        near = w.L * (c + .5) / cols + r.uniform(-.8, .8)
        wide, shape = r.choice((.84, .92, 1.0)), r.choice(("segmental", "segmental", "flat"))
        for k in range(1, len(ys) - 1):
            if r.random() < .3:
                continue
            y0 = ys[k] + .82
            y1 = min(y0 + 1.72, ys[k + 1] - .5)
            x = _spot(s, w, wide + .3, y0 - .15, y1 + .35, near, 1.2)
            if x is None:
                continue
            q = K.Rect(x - wide / 2, x + wide / 2, y0, y1)
            half = r.random() < .25 and k < 3
            K.bricked_up(m, w, q, new if r.random() < .7 else old, sill_mat=s.stone, effort=1 if k > 1 else 2)
            K.head(m, w, q, shape, s.back if shape != "flat" else s.stone, h=.23 if shape != "flat" else .2, d=.045, rise=.16, fill=new, effort=1)
            if half:                                                  # and a small bathroom window left in the infill
                p = K.Rect(x - .24, x + .24, y0 + .75, y0 + 1.45)
                w.rect(m, "glass_dark", p.u0, p.u1, p.y0, p.y1, .02)
                K.frame(m, w, "kit_white", p.grow(.07), p, .04)
                K.sill(m, w, p.grow(.07), s.stone, effort=1)
    # joist pockets, a course of them at some of the floors
    for k in range(1, len(ys) - 1):
        if r.random() < (.45 if big else .3):
            continue
        n = int((w.L - .5) / .41)
        used = [q for q in _used(s, w) if q[2] < ys[k] < q[3]]
        for i in range(n):
            x = .3 + .41 * i
            if any(a - .08 < x < b + .08 for a, b, _, _ in used) or r.random() < .08:
                continue
            w.rect(m, old if r.random() < .7 else new, x - .055, x + .055, ys[k] - .27, ys[k] - .04, .005)
    if big:                                                           # the lead that was dressed over the lower roof next door
        y = top - r.uniform(1.0, 2.0)
        fall = r.choice((-1, 1)) / 22
        for a, b in w.spans([(x - hu - .1, x + hu + .1) for q, u, hu in s.stacks if q is e for x in (u - u0,)], .25, w.L - .25, .4):
            ya, yb = y + fall * (a - w.L / 2), y + fall * (b - w.L / 2)
            w.slab(m, "kit_lead", [(a, ya), (b, yb), (b, yb + .14), (a, ya + .14)], 0, .025)
    star = r.random() < .5
    for k in range(2, len(ys) - 1):                                    # tie plates at the floors
        for i in range(max(1, round(w.L / 4.4))):
            x = _spot(s, w, .3, ys[k] + .06, ys[k] + .36, w.L * (i + .5) / max(1, round(w.L / 4.4)), .9)
            if x is not None and r.random() < .8:
                K.anchor_plate(m, w, x, ys[k] + .2, star=star, effort=2 if k < 3 else 1)
    for _ in range(3 if big else 1):
        y = ys[1] + r.uniform(1.0, 1.7)
        x = _spot(s, w, .6, y - .2, y + .4, w.L * r.random(), 4.0)
        if x is not None:
            K.louvre(m, w, K.Rect(x - .2, x + .2, y, y + .3), r.choice(("kit_steel", "kit_white")), pitch=.045, rim=.03, depth=.035, effort=2)
    if w.L > 3:
        x = _spot(s, w, .24, .4, ys[2] if len(ys) > 2 else 4, w.L * r.random(), 6.0)
        if x is not None:
            K.conduit(m, w, [(x, .15), (x, (ys[2] if len(ys) > 2 else 4) - .3)], "kit_steel", r=.018, off=.034, effort=2)
            K.junction_box(m, w, x, 1.35, .22, .1, "kit_grey", effort=2)


# ---- other open sides -------------------------------------------------------------------------------------------

def _open_sides(s):
    """Side walls with windows: vents, a cable and its box, tie plates; meters where the wall is long."""
    mn = s.main["n"]
    n = 0
    for ring in s.edges:
        for e in ring:
            if e.what not in ("side", "rear") or e.L < 2.4 or e.street or id(e) in s.backs or e.what == "rear" and e.w.n[0] * mn[0] + e.w.n[1] * mn[1] < -.7:
                continue
            if K.open_ahead(e.w, s.ctx) < 1.2:
                continue
            r, w, m, ys = K.rng(s.b, f"side{n}"), e.w, s.m, s.ys
            n += 1
            if e.L > 9 and r.random() < .6:
                g = _spot(s, w, .66, -.1, 1.02, e.L * r.uniform(.4, .9), 5.0)
                if g is not None:
                    K.gas_meter(m, w, g, 0.0, effort=1)
                g = _spot(s, w, .36, 1.4, 3.4, e.L * r.uniform(.4, .9), 5.0)
                if g is not None:                                      # its foot on the stone course that comes round the corner
                    _electric_meter(m, w, g, 1.78, 1.15)
                    K.junction_box(m, w, g, 3.15, .12, .09, "kit_grey", effort=1)
            for j in range(1, len(ys) - 1):
                for i in range(max(1, round(e.L / 8))):
                    if r.random() < .5:
                        y = ys[j] + r.uniform(.28, .42)
                        g = _spot(s, w, .26, y - .14, y + .14, e.L * r.random(), 4.0)
                        if g is not None:
                            K.dryer_vent(m, w, g, y, r.choice(("kit_white", "kit_steel", "rows_roofline_pipe_brown")), effort=2 if j < 2 else 1 if j < 3 else 0)
            if e.L > 4 and r.random() < .6:
                g = _spot(s, w, .44, 2.3, 2.85, e.L * r.random(), 5.0)
                if g is not None:
                    K.vent_hood(m, w, g, 2.42, mat=r.choice(("kit_steel", "kit_white")))
            wired = e.L > 3 and len(ys) > 3 and r.random() < .5 and not _openings(s, w, ys[2] - .2, ys[2])
            if wired:
                K.conduit(m, w, [(0, ys[2] - .12), (e.L, ys[2] - .12)], "rows_roofline_cable", r=.013, off=.024, effort=1)
            if e.L > 6 and r.random() < .36:                               # clear of the cable; some rods never had a mate on every floor
                cols = [e.L * (i + .5) / round(e.L / 4) for i in range(round(e.L / 4)) if r.random() < .7]
                for j in range(3 if wired else 2, len(ys) - 1):
                    for u in cols if r.random() < .5 else ():
                        g = _spot(s, w, .3, ys[j] - .16, ys[j] + .16, u, 1.0)
                        if g is not None:
                            K.anchor_plate(m, w, g, ys[j] - .02, star=n % 2 == 0, effort=int(j < 3 or n % 2 == 0))
