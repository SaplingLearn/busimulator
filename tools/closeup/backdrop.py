"""The streets behind the front row: every mapped building nobody else models, as plain scenery.

South and west of Commonwealth Avenue the streets, kerbs and lamps are there but no list, landmark or
context area of the generator holds the houses. select() finds them by rule in the same saved map data, _plan()
and _dress() say what each is (use, storeys, eaves, form of roof, wall), and build() hands it to the shape
grammar (grammar.py), which makes a triple-decker, a gabled house, a brick row house, a block of flats or
a shop of it on its mapped outline. Nothing here stands for a particular building; no names are kept.

The rule: tagged `building`, not of a kind that is left out (SKIP), at least MIN_AREA, its middle in
the walkable map or within EDGE of it (the row that closes the view at the map's edge), not lying on
an outline that is modelled already. So a building somebody else takes up drops out of this one by itself.
Houses on a deck (`layer` above 0) count too; one mapped over another of ours stands on its roof (_under).

Stepped houses: where `building:part` pieces cover an outline, it is drawn as a few steps of them (_steps):
pieces within some 3 m of height as one, at the height or the storeys the map gives each.

Heights: the map's `height`, else `building:levels` at STOREY metres each, else an ESTIMATE by kind and
size (_guess). So a tower's height is an ESTIMATE from its storeys, not measured, unless the map has a
`height`; for the three on or by the turnpike's deck it has storeys only. Materials and colours are ESTIMATES
too: what is usual in the quarter (painted timber west of Babcock and St Paul Street, brick and some timber
round Cottage Farm, brick rows in Boston), picked by a seed, never the same twice side by side.

Cost: about 46 triangles a house on the basic tier (walls against a neighbour are left out, others are plain
where nobody sees their windows from afar) and 68 on the detail tier; the limits are in grammar.py.

What the player runs into: the outline in building-footprints.json, and what the basic tier has standing
before it (porches, bays, stoops), which the collision bake finds by itself. Only a house with a porch cut
INTO its outline (a triple-decker) has volumes in the manifest: the body, and the porch up to its rail.
"""
import math
import random

from . import grammar

G = None

MAP = (-1469.0, 1564.0, -657.0, 608.0)  # `bounds` of public/data/ground.json: x and z of the walkable map
EDGE = 50.0             # m beyond it
MIN_AREA = 40.0
# The generator's own answer ends at lng -71.09, 125 m short of the map: buildings of that strip, both banks.
Q_EAST = '[out:json][timeout:90];nwr["building"](42.3440,-71.0903,42.3565,-71.0877);out geom;'
SKIP = {"roof", "train_station", "guardhouse", "outbuilding", "container", "tent", "ruins", "bridge"}   # on top of the generator's SKIP_TYPES
SKIP_AMENITY = {"parking_entrance", "fuel", "toilets"}
SLIM = 3.1              # m a storey: hotels, and flats and dormitories of ten storeys and more, as in the generator's tag_height()
STEP, STEPS = 3.2, 5    # m of height that make a step of a house, and how many it gets at most
STOREY = {"home": 3.0, "flats": 3.15, "shop": 4.2, "work": 3.7, "hall": 4.2, "decks": 3.0}

TINTS = {               # painted timber: factors over the atlas's cream clapboard
    "facade_timber_white": (255, 255, 255), "facade_timber_pale": (238, 246, 255), "facade_timber_sage": (206, 226, 206),
    "facade_timber_blue": (196, 212, 236), "facade_timber_grey": (200, 208, 222), "facade_timber_tan": (226, 206, 180),
    "facade_timber_ochre": (242, 222, 178), "facade_timber_brown": (170, 150, 134),
}
WOODS = sorted(TINTS)
TINTS |= {"facade_brick_plum": (186, 164, 176), "facade_brick_orange": (255, 232, 196), "facade_brick_dark": (166, 160, 158)}
BRICKS = ("facade_0", "facade_1", "facade_3", "facade_deep", "facade_faded", "facade_brick_plum", "facade_brick_orange", "facade_brick_dark")
HOMES = {"house", "detached", "semidetached_house"}
FLATS = {"apartments", "residential", "terrace", "dormitory", "yes"}
WORK = {"office", "university", "college", "school", "hospital", "hotel", "civic", "commercial", "industrial", "warehouse"}

_plans = {}             # ref -> [_Plan], filled by select()
_grid = {}              # (x cell, y cell) -> [(ref, ring)] of everything modelled
CELL = 40.0


class _Plan:
    """One outline and what is to stand on it."""


# ---- which ---------------------------------------------------------------------------------------

def _cells(ring):
    xs, ys = [p[0] for p in ring], [p[1] for p in ring]
    return [(i, j) for i in range(int(min(xs) // CELL), int(max(xs) // CELL) + 1) for j in range(int(min(ys) // CELL), int(max(ys) // CELL) + 1)]


def _put(ref, ring):
    for c in _cells(ring):
        _grid.setdefault(c, []).append((ref, ring))


def _at(p, but=None):
    """The modelled building at a point, or None."""
    for ref, ring in _grid.get((int(p[0] // CELL), int(p[1] // CELL)), ()):
        if ref != but and G.point_in_ring(p, ring):
            return ref
    return None


def _taken(ring):
    """Does it lie on something modelled? Corners drawn in a little, edges' middles and the centre are
    asked, and whether a modelled outline has its own middle in this one."""
    c = G.ring_centroid(ring)
    pts = [(p[0] + (c[0] - p[0]) * k, p[1] + (c[1] - p[1]) * k) for p in ring for k in (0.12, 0.5)] + [c]
    if sum(_at(p) is not None for p in pts) > 0.2 * len(pts):
        return True
    return any(G.point_in_ring(G.ring_centroid(r), ring) for cell in _cells(ring) for _, r in _grid.get(cell, ()))


def _under(ring, layer):
    """The height of the background house a house of that layer is mapped over: it stands on its roof. None
    where it stands on the ground (or on the deck that is the ground here), or over something else's."""
    c = G.ring_centroid(ring)
    refs = {_at(q) for q in [c] + [(p[0] + (c[0] - p[0]) * 0.12, p[1] + (c[1] - p[1]) * 0.12) for p in ring]} - {None}
    if not refs or any(r not in _plans or _plans[r][0].layer >= layer for r in refs):
        return None
    return max(p.eave for r in refs for p in _plans[r])


def _inner(ring):
    """A point inside an outline of any form."""
    c = G.ring_centroid(ring)
    if G.point_in_ring(c, ring):
        return c
    ring = G.oriented(ring, True)
    a, b = max(zip(ring, ring[1:] + ring[:1]), key=lambda e: G.dist(*e))
    n = G.right_normal(a, b)
    return (a[0] + b[0]) / 2 - n[0] * 0.4, (a[1] + b[1]) / 2 - n[1] * 0.4


def _union(rings):
    """Outlines that share walls, as one: walls that two of them have, in opposite directions, go. Courts are filled."""
    key = lambda p: (round(p[0] / 0.05), round(p[1] / 0.05))
    pts = {key(p): p for r in rings for p in r}
    edges = set()
    for r in rings:
        for a, b in zip(r, r[1:] + r[:1]):          # cut where a corner of another stands on it
            on = [(G.dist(a, q), k) for k, q in pts.items() if k not in (key(a), key(b)) and G.point_seg_dist(q, a, b)[0] < 0.06]
            line = [key(a)] + [k for _, k in sorted(on)] + [key(b)]
            for e in zip(line, line[1:]):
                if e[0] != e[1]:
                    edges.remove(e[::-1]) if e[::-1] in edges else edges.add(e)
    out, left = [], {}
    for a, b in sorted(edges):
        left.setdefault(a, []).append(b)
    while left:
        a = start = next(iter(left))
        loop, was = [], None
        while a in left:
            loop.append(a)
            ways = left[a]
            if len(ways) > 1 and was:               # where two loops meet in a corner: keep to the right
                d = lambda b: math.atan2(b[1] - a[1], b[0] - a[0]) - math.atan2(a[1] - was[1], a[0] - was[0])
                ways.sort(key=lambda b: (d(b) + math.pi) % math.tau, reverse=True)
            b = ways.pop()
            if not ways:
                del left[a]
            was, a = a, b
            if a == start:
                break
        r = [pts[k] for k in loop]
        if len(r) > 2 and G.signed_area(r) > 8.0:
            out.append(r)
    return out


def _steps(ring, parts, storey):
    """[(outline, height)] of a stepped house from the map's pieces of it, or None: the pieces have to cover the
    outline, and to end at more than one height. Small things on a roof and storeys that stand over a passage are left out."""
    mine = []
    for tags, r in parts:
        high, levels = G.num(tags.get("height")), G.num(tags.get("building:levels"))
        foot = G.num(tags.get("min_height")) or (G.num(tags.get("building:min_level")) or 0) * storey
        if not high and not levels or foot > 5.0 or not G.point_in_ring(_inner(r), ring):
            continue
        top = high or levels * storey
        if top > foot + 2.0:
            mine.append((top, abs(G.signed_area(r)), G.oriented(r, True)))
    if len(mine) < 2:
        return None
    x0, x1, y0, y1 = min(p[0] for p in ring), max(p[0] for p in ring), min(p[1] for p in ring), max(p[1] for p in ring)
    spots = [q for q in ((x0 + 1.5 + 3 * i, y0 + 1.5 + 3 * j) for i in range(int((x1 - x0) / 3) + 1) for j in range(int((y1 - y0) / 3) + 1)) if G.point_in_ring(q, ring)]
    if sum(any(G.point_in_ring(q, r) for _, _, r in mine) for q in spots) < 0.85 * len(spots):
        return None
    groups = [[q] for q in sorted(mine, key=lambda q: q[0])]
    mean = lambda g: sum(q[0] * q[1] for q in g) / sum(q[1] for q in g)
    while len(groups) > 1:
        gap, i = min((mean(b) - mean(a), i) for i, (a, b) in enumerate(zip(groups, groups[1:])))
        if gap > STEP and len(groups) <= STEPS:
            break
        groups[i:i + 2] = [groups[i] + groups[i + 1]]
    if len(groups) < 2:
        return None
    return [(r, mean(g)) for g in groups for r in _union([q[2] for q in g])]


def _layer(tags):
    try:
        return float(tags.get("layer", 0))
    except ValueError:
        return 0.0


def select(elements, chosen, frame, campus="charles-river"):
    """The buildings to add to the generator's list, marked `backdrop`."""
    _plans.clear()
    _grid.clear()
    grammar.forget()
    have = {b.ref for b in chosen}
    for b in chosen:
        for outer, _ in b.rings_ll:
            _put(b.ref, [frame.to_local(*p) for p in outer])
    found, seen, parts = [], set(), []
    for el in list(elements) + G.overpass(Q_EAST):
        tags, ref = el.get("tags", {}), f"{el['type']}/{el['id']}"
        kind = tags.get("building")
        if ref in seen:
            continue
        seen.add(ref)
        if kind is None and tags.get("building:part") not in (None, "no") and tags["building:part"] not in G.PART_SKIP:
            parts += [(tags, [frame.to_local(*p) for p in o]) for o, _ in G.element_rings(el)]
        if kind in (None, "no") or ref in have or kind in SKIP or kind in G.SKIP_TYPES or tags.get("location") == "underground" \
                or tags.get("amenity") in SKIP_AMENITY | G.SKIP_AMENITY or _layer(tags) < 0:
            continue
        rings = [r for r in (_outline([frame.to_local(*p) for p in o]) for o, _ in G.element_rings(el)) if r]
        area = sum(G.signed_area(r) for r in rings)
        if not rings or area < MIN_AREA:
            continue
        x, y = G.ring_centroid(max(rings, key=G.signed_area))
        if not (MAP[0] - EDGE < x < MAP[1] + EDGE and MAP[2] - EDGE < -y < MAP[3] + EDGE):
            continue
        found.append((area, ref, el, rings))
    out = []
    for area, ref, el, rings in sorted(found, key=lambda f: (-f[0], f[1])):
        layer = _layer(el["tags"])
        foot = _under(rings[0], layer) if layer > 0 else None
        if foot is None and any(_taken(r) for r in rings):
            continue
        for r in rings:
            _put(ref, r)
        b = G.Building(el, campus)
        b.context, b.backdrop, b.name = True, True, None
        b.rings_ll = [([frame.to_lnglat(*p) for p in r], []) for r in rings]    # collision gets the outline that is drawn
        out.append(b)
        _plans[ref] = [_plan(b, r, i) for i, r in enumerate(rings)]
        if foot is not None:
            for p in _plans[ref]:
                p.foot, p.levels = foot, max(1, round((p.eave - foot) / (p.eave / p.levels)))
        steps = _steps(rings[0], parts, _plans[ref][0].storey) if len(rings) == 1 and area > 300 else None
        if steps:
            _plans[ref] = _stepped(b, _plans[ref][0], steps)
    for cell in _grid.values():                     # a stepped house: its steps instead of its outline, the highest first
        cell[:] = [q for q in cell if q[0] not in _plans or not _plans[q[0]][0].steps]
    for q in sorted((p for v in _plans.values() for p in v if p.steps), key=lambda p: -p.eave):
        _put(q.key, q.ring)
    looks = {}
    for b in sorted(out, key=lambda b: b.ref):
        first, *rest = _plans[b.ref]
        _dress(first, looks)
        for p in rest:
            if p.steps:
                p.band, p.bay, p.ground, p.tint, p.trim, p.cover, p.door = first.band, first.bay, first.ground, first.tint, first.trim, first.cover, first.door
            else:
                _dress(p, looks)
    return out


def _stepped(b, whole, steps):
    """The plans of a stepped house, the largest step first."""
    out = []
    for ring, high in sorted(steps, key=lambda s: -abs(G.signed_area(s[0]))):
        r = _outline(ring)
        if r and G.signed_area(r) > 40.0:
            p = _plan(b, r, len(out))
            p.key = f"{b.ref}#{len(out)}"
            p.steps, p.roof, p.attic = True, "flat", 0
            p.eave, = _snap((max(high, 3.0),))
            p.levels = max(1, round(p.eave / whole.storey))
            out.append(p)
    return out if len(out) > 1 else [whole]


def _outline(ring):
    """Counter-clockwise, without the bends of a hand's breadth that cost a wall each."""
    r = G.clean_ring(ring, min_len=0.45, sin_tol=0.06)
    if len(r) < 3 or abs(G.signed_area(r)) < 8.0:
        return None
    r = G.oriented(r, True)
    while len(r) > 5:
        off, i = min((G.point_seg_dist(r[i], r[i - 1], r[(i + 1) % len(r)])[0], i) for i in range(len(r)))
        if off > 0.2:
            break
        del r[i]
    r = [_snap(p) for p in r]
    return r if abs(G.signed_area(r)) > 8.0 else None


def _snap(p, step=16):
    """To 1/16 m, corners and heights alike: numbers that repeat are what the first download zips on."""
    return tuple(round(q * step) / step for q in p)


# ---- what it looks like ----------------------------------------------------------------------------

def _guess(use, area, x):
    """Storeys where the map has none (ESTIMATE): two and a half for a house, three for a small block of
    flats, more for a large one or in the denser streets of Boston."""
    if use == "home":
        return 2
    if use == "flats":
        return 2 if area < 90 else 3 if area < 420 else 4 if area < 1500 else 5
    return {"shop": 1, "decks": 4, "hall": 2}.get(use, 2 if area < 500 else 3 if x < 300 else 4)


def _plan(b, ring, i):
    p, tags = _Plan(), b.tags
    p.ref, p.key, p.ring = b.ref, b.ref if not i else f"{b.ref}#{i}", ring
    kind, area = tags["building"], G.signed_area(ring)
    p.area, (p.x, p.y) = area, G.ring_centroid(ring)
    p.rng = r = random.Random(G.h32(p.key + "|backdrop"))
    levels, high = G.num(tags.get("building:levels")), G.num(tags.get("height"))
    if kind == "parking" or tags.get("amenity") == "parking":
        use = "decks"
    elif kind in ("retail", "supermarket") or kind == "commercial" and area < 700:
        use = "shop"
    elif tags.get("amenity") == "place_of_worship" or kind in ("church", "synagogue", "chapel", "boathouse", "fire_station"):
        use = "hall"
    elif kind in HOMES or kind == "yes" and area < 260 and p.x < -500:
        use = "home"
    elif kind in WORK or kind == "yes" and area > 900:
        use = "work"
    else:
        use = "flats" if kind in FLATS or area > 150 else "home"
    p.use, p.kind = use, kind
    p.storey = SLIM if kind == "hotel" or kind in ("apartments", "dormitory", "residential") and (levels or 0) >= 10 else STOREY[use]
    p.levels = max(1, int(round(levels))) if levels else _guess(use, area, p.x) if not high else max(1, round(high / p.storey))
    p.layer, p.foot, p.steps = _layer(tags), 0.0, False
    west = p.x < -560 and p.y < 330                 # Brookline and Allston behind the avenue
    if use == "home":
        p.stuff = "wood" if r.random() < (0.85 if west else 0.35) else "brick"
    elif use == "flats":
        p.stuff = "wood" if west and area < 240 and p.levels <= 3 and r.random() < 0.6 else "brick"
    else:
        p.stuff = "brick"
    p.eave = high if high else p.levels * p.storey + (0.7 if use in ("home", "flats") else 0.4)
    shape = tags.get("roof:shape")
    if shape is None:
        k = r.random()
        shape = ("gabled" if k < 0.6 else "hipped" if k < 0.92 else "flat") if use == "home" else \
                ("gabled" if k < 0.45 else "flat") if p.stuff == "wood" or use == "hall" else "flat"
    # form: what the map says, or the outline and the seed decide it (`mixed`: a roof of several, over wings)
    p.roof, p.form = "flat", {"gabled": "gabled", "gambrel": "gabled", "saltbox": "gabled", "hipped": "hipped", "pyramidal": "hipped"}.get(tags.get("roof:shape"))
    if shape != "flat":
        _, eu, ev, hu, hv = G.obb(ring)
        if shape not in ("gabled", "hipped", "pyramidal", "gambrel", "saltbox"):
            shape = "hipped"
        if hu < hv:
            hu, hv = hv, hu
        if G.signed_area(ring) > (0.7 if use == "hall" else 0.88) * 4 * hu * hv and hv < (11.0 if use == "hall" else 7.6):
            p.roof = "gabled" if shape in ("gabled", "gambrel", "saltbox") else "hipped"
            if high:
                p.eave = max(3.0, high - 0.7 * hv)  # the map's height is that of the ridge
            p.form = p.form or p.roof
        elif use == "home" or p.form and hv < 9.0:
            p.roof = "mixed"
            if high:
                p.eave = max(3.0, high - 0.7 * min(hv, 5.0))
    p.attic, p.high = G.num(tags.get("roof:levels")) or 0, bool(high)
    p.eave, = _snap((min(max(p.eave, 3.0), 90.0),))
    while p.levels > 1 and p.eave / p.levels < 2.45:    # the map counts the storey in the roof
        p.levels -= 1
    return p


# (tools/streets/frontage.mjs knows a door by "door" in the name of its paint: hedges and beds leave it free)
DOORS = ("house_door_moss", "house_door_wine", "house_door_slate", "house_door_oak", "house_door_red", "house_door_blue", "house_door_grey", "house_door_green")


def _dress(p, looks):
    """Wall and colours, not those of a building it touches or faces across a yard."""
    r, near = p.rng, []
    gx, gy = int(p.x // 30), int(p.y // 30)
    for i in (-1, 0, 1):
        for j in (-1, 0, 1):
            near += [look for x, y, look in looks.get((gx + i, gy + j), ()) if math.hypot(x - p.x, y - p.y) < 30]
    boston = p.x > -350
    for go in range(8):
        k = r.random()
        shop = p.use == "flats" and p.kind != "yes" and p.area > 400 and k > 0.93
        ground = None
        if p.stuff == "wood":
            band, bay, tint = G.B_WOOD, 2.9, r.choice(WOODS)
        elif p.use in ("home", "flats"):
            if p.levels >= 8:
                band, bay = (G.B_BUFF, 3.0) if k < 0.4 else (G.B_HOTEL, 4.2) if k < 0.75 else (G.B_CONCRETE, 3.2)
            elif boston and k < 0.14 and p.area < 420:
                band, bay = G.B_BROWNSTONE, 2.4
            elif k < 0.62 or p.use == "home":
                band, bay, ground = G.B_BRICK, 2.8, G.B_BRICK_GROUND if r.random() < 0.4 else None
            elif k < 0.8:
                band, bay = G.B_HOTEL, 3.8
            else:
                band, bay = G.B_BUFF, 3.0
            tint = r.choice(BRICKS)
            if shop:
                ground = G.B_SHOP
        elif p.use == "decks":
            band, bay, tint = G.B_GARAGE, 5.0, "facade_grey" if k < 0.5 else "facade_1"
        elif p.use == "shop":
            band, bay, ground, tint = G.B_BRICK, 3.4, G.B_SHOP, r.choice(BRICKS)
        elif p.use == "hall":
            band, bay, tint = G.B_LIME if k < 0.5 else G.B_BRICK, 4.0, "facade_grey" if k < 0.25 else "facade_1"
        elif p.kind in ("industrial", "warehouse"):
            band, bay, tint = G.B_ORD_UPPER if k < 0.6 else G.B_ORD_UPPER_BUFF, 4.2, r.choice(BRICKS)
        else:
            band, bay = (G.B_MODERN, 3.6) if k < 0.3 else (G.B_BUFF, 3.2) if k < 0.5 else (G.B_CONCRETE, 3.0) if k < 0.7 else \
                        (G.B_GLASS, 3.0) if k < 0.85 and p.levels > 3 else (G.B_BRICK, 3.0)
            tint = "glassfacade_0" if band == G.B_GLASS else r.choice(BRICKS)
        if (band, tint) not in near:
            break
    p.band, p.bay, p.ground, p.tint = band, bay, band if ground is None else ground, tint
    p.trim = "trim_white" if p.stuff == "wood" else "trim_brown" if band == G.B_BROWNSTONE else "trim_metal" if band == G.B_GLASS else r.choice(("trim_stone", "trim_stone", "trim_concrete", "trim_brown"))
    p.cover = r.choice(("slate", "slate", "slate_grey", G.plain_material("backdrop_slate", (63, 66, 69)))) if p.roof != "flat" else r.choice(("roof_dark", "roof_gravel", "roof_light", "roof_dark"))
    r.choice("door")                                # (the lawns lead to doors that this rng places next: it goes on as it did)
    p.door = DOORS[G.h32(p.key + "|paint") % len(DOORS)]
    looks.setdefault((gx, gy), []).append((p.x, p.y, (band, tint)))


def ground(b, frame):
    """What the ground bake needs (tools/patch_ground.mjs): `yard`, metres of lawn round a house, and `walk`,
    the way from its door to the pavement: world x, z, the direction, the length."""
    p, out = _plans[b.ref][0], {}
    if p.use == "home" or p.stuff == "wood" or p.use == "flats" and p.x < -100 and p.area < 420:
        out["yard"] = 8 if p.use == "home" else 5
        if p.step:
            out["walk"] = p.step
    return out


# ---- drawing it ------------------------------------------------------------------------------------

def plans(b):
    return _plans[b.ref]


def build(mesh, b, ctx):
    """Draws the building; returns (top for the manifest, its volumes)."""
    vols, top, drawn = [], 0.0, []
    for p in _plans[b.ref]:
        v = G.Volume(p.key, [p.ring], 0.0, p.eave, p.levels, "brick")
        v.use = {"home": "cosy", "flats": "cosy", "shop": "retail", "decks": "none", "hall": "church"}.get(p.use, "office")
        vols.append(v)
        drawn.append((p, grammar.build(mesh, ctx, p, v, _beside, _eave_of, _plans_of, _snap)))
        top = max(top, p.eave)
    if any(d.volumes for _, d in drawn):            # a porch cut into an outline: body and porch apart
        for p, d in drawn:
            for ring, base, up in d.volumes or [(p.ring, 0.0, p.eave)]:
                ctx.record(ring, base, up)
    return top, vols


def _beside(p, a, b, n, d):
    """What stands d metres in front of a wall: the building (or the step of one) at each of three points."""
    own = p.key if p.steps else p.ref
    return [_at((a[0] + (b[0] - a[0]) * t + n[0] * d, a[1] + (b[1] - a[1]) * t + n[1] * d), own) for t in (0.12, 0.5, 0.88)]


def _plans_of(ref):
    """The outlines of a background house, or the one of a step ("way/1#2"); none for a building that is not ours."""
    ref, _, step = (ref or "").partition("#")
    plans = _plans.get(ref, [])
    return [plans[int(step)]] if step else plans


def _eave_of(ref):
    """How high a background house or a step of one stands; 0 for a building that is not ours."""
    return min((q.eave for q in _plans_of(ref)), default=0.0)
