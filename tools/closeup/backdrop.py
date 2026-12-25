"""The streets behind the front row: every mapped building nobody else models, as plain scenery.

South and west of Commonwealth Avenue the streets, kerbs and lamps are there but no list, landmark or
context area of the generator holds the houses. select() finds them by rule in the same saved map data
and build() draws each one straight on its mapped outline: walls of painted storeys, a trim line or a
pitched roof, a street door, a share of lit windows. Nothing here stands for a particular building; no
names are kept.

The rule: tagged `building`, not of a kind that is left out (SKIP), at least MIN_AREA, its middle in
the walkable map or within EDGE of it (the row that closes the view at the map's edge), not lying on
an outline that is modelled already. So a building somebody else takes up drops out of this one by itself.

Heights: the map's `height`, else `building:levels` at STOREY metres each, else an ESTIMATE by kind and
size (_guess). Materials and colours are ESTIMATES too: what is usual in the quarter (painted timber
west of Babcock and St Paul Street, brick and some timber round Cottage Farm, brick rows in Boston),
picked by a seed, never the same twice side by side.

Cost: about 50 triangles for a house; the door (and an attic window) alone go to the detail tier.
Walls stand OUT outside the outline and nothing sticks out at body height, so the
outline in building-footprints.json is the whole collision and `height` (the eaves) all that occlusion
needs: no volumes in the manifest, no segments in the collision bake.
"""
import math
import random

G = None

MAP = (-1469.0, 1564.0, -657.0, 608.0)  # `bounds` of public/data/ground.json: x and z of the walkable map
EDGE = 50.0             # m beyond it
MIN_AREA = 40.0
# The generator's own answer ends at lng -71.09, 125 m short of the map: buildings of that strip, both banks.
Q_EAST = '[out:json][timeout:90];nwr["building"](42.3440,-71.0903,42.3565,-71.0877);out geom;'
SKIP = {"roof", "train_station", "guardhouse", "outbuilding", "container", "tent", "ruins", "bridge"}   # on top of the generator's SKIP_TYPES
SKIP_AMENITY = {"parking_entrance", "fuel", "toilets"}
STOREY = {"home": 3.0, "flats": 3.15, "shop": 4.2, "work": 3.7, "hall": 4.2, "decks": 3.0}
OUT = 0.25              # m: walls stand so far out of the outline; at a corner still within what collision takes for the outline's own (0.45)
FAR_LIGHT = 45.0        # m from a street: walls farther off stay dark
SLOT = 2.6              # m: a gap to the next building nobody sees windows in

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


def select(elements, chosen, frame, campus="charles-river"):
    """The buildings to add to the generator's list, marked `backdrop`."""
    _plans.clear()
    _grid.clear()
    have = {b.ref for b in chosen}
    for b in chosen:
        for outer, _ in b.rings_ll:
            _put(b.ref, [frame.to_local(*p) for p in outer])
    found, seen = [], set()
    for el in list(elements) + G.overpass(Q_EAST):
        tags, ref = el.get("tags", {}), f"{el['type']}/{el['id']}"
        kind = tags.get("building")
        if ref in seen:
            continue
        seen.add(ref)
        if kind in (None, "no") or ref in have or kind in SKIP or kind in G.SKIP_TYPES or tags.get("location") == "underground" \
                or tags.get("amenity") in SKIP_AMENITY | G.SKIP_AMENITY or (G.num(tags.get("layer")) or 0) != 0:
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
        if any(_taken(r) for r in rings):
            continue
        for r in rings:
            _put(ref, r)
        b = G.Building(el, campus)
        b.context, b.backdrop, b.name = True, True, None
        b.rings_ll = [([frame.to_lnglat(*p) for p in r], []) for r in rings]    # collision gets the outline that is drawn
        out.append(b)
        _plans[ref] = [_plan(b, r, i) for i, r in enumerate(rings)]
    looks = {}
    for b in sorted(out, key=lambda b: b.ref):
        for p in _plans[b.ref]:
            _dress(p, looks)
    return out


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
    p.levels = max(1, int(round(levels))) if levels else _guess(use, area, p.x) if not high else max(1, round(high / STOREY[use]))
    west = p.x < -560 and p.y < 330                 # Brookline and Allston behind the avenue
    if use == "home":
        p.stuff = "wood" if r.random() < (0.85 if west else 0.35) else "brick"
    elif use == "flats":
        p.stuff = "wood" if west and area < 240 and p.levels <= 3 and r.random() < 0.6 else "brick"
    else:
        p.stuff = "brick"
    p.eave = high if high else p.levels * STOREY[use] + (0.7 if use in ("home", "flats") else 0.4)
    shape = tags.get("roof:shape")
    if shape is None:
        k = r.random()
        shape = ("gabled" if k < 0.6 else "hipped" if k < 0.92 else "flat") if use == "home" else \
                ("gabled" if k < 0.45 else "flat") if p.stuff == "wood" or use == "hall" else "flat"
    p.roof, p.box = "flat", None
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
        elif use == "home":
            p.roof = "mansard"
    p.attic = G.num(tags.get("roof:levels")) or 0
    p.eave, = _snap((min(max(p.eave, 3.0), 90.0),))
    return p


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
    p.door = r.choice(("row_door_black", "row_door_green", "row_door_red", "door"))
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
    vols, top = [], 0.0
    for p in _plans[b.ref]:
        v = G.Volume(p.key, [p.ring], 0.0, p.eave, p.levels, "brick")
        v.use = {"home": "cosy", "flats": "cosy", "shop": "retail", "decks": "none", "hall": "church"}.get(p.use, "office")
        vols.append(v)
        _walls(mesh, ctx, p, v)
        _roof(mesh, p)
        top = max(top, p.eave)
    return top, vols


def _beside(p, a, b, n, d):
    """What stands d metres in front of a wall: the building at each of three points."""
    return [_at((a[0] + (b[0] - a[0]) * t + n[0] * d, a[1] + (b[1] - a[1]) * t + n[1] * d), p.ref) for t in (0.12, 0.5, 0.88)]


def _eave_of(ref):
    return min((q.eave for q in _plans.get(ref, ())), default=0.0)


def _walls(mesh, ctx, p, v):
    ring, n = p.ring, len(p.ring)
    edges = []
    for i in range(n):
        a, b = ring[i], ring[(i + 1) % n]
        nrm, L = G.right_normal(a, b), G.dist(a, b)
        touch, slot = _beside(p, a, b, nrm, 0.3), _beside(p, a, b, nrm, SLOT)
        # against a neighbour: only what rises over it is drawn (the whole wall where that one is not ours)
        shut = min(_eave_of(r) for r in touch) if all(touch) else 0.0
        e = {"a": a, "b": b, "n": nrm, "L": L, "from": shut, "blind": all(slot) or all(touch), "out": 0.0 if any(touch) or any(_beside(p, a, b, nrm, 0.75)) else OUT, "street": 1e9, "faces": False}
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        if not e["blind"]:
            d, q = ctx.nearest_street(mid, alleys=False)
            if q is not None and d < 1e8:
                e["street"], e["faces"] = d, ((q[0] - mid[0]) * nrm[0] + (q[1] - mid[1]) * nrm[1]) > 0.35 * d
        edges.append(e)
    out = p.drawn = [_snap(q) for q in G.offset_ring_var(ring, [e["out"] for e in edges], max_miter=1.5)]
    fronts = [e for e in edges if e["faces"] and e["L"] >= 3.0]
    p.step = None
    front = min(fronts, key=lambda e: e["street"] - min(e["L"], 8.0) * 0.4) if fronts else None
    p.front = front["street"] if front else 0.0
    g = p.levels and p.eave / p.levels
    rise = g * (1.15 if p.levels > 1 else 1.0) if p.ground == p.band else min(4.4, max(g, 3.6)) if p.levels > 1 else g
    ys = [0.0] + [rise + (p.eave - rise) * k / (p.levels - 1) for k in range(p.levels - 1)] + [p.eave] if p.levels > 1 else [0.0, p.eave]
    ys = _snap(ys)
    line = 0.0 if p.roof != "flat" else 0.375 if p.stuff == "wood" else 0.5       # the trim along the top of a flat roof
    upto = p.eave + 0.4375 if p.roof == "flat" else p.eave
    p.top = upto + line
    for i, e in enumerate(edges):
        a, b, L = out[i], out[(i + 1) % n], G.dist(out[i], out[(i + 1) % n])
        if L < 0.05:
            continue
        full = p.top
        if e["from"] >= full - 0.05:
            continue
        nb = 0 if e["blind"] or L < p.bay * 0.6 else max(1, round(L / p.bay))
        y0 = e["from"] if e["from"] > 0 else -0.25
        if line and L > 2.2 and not e["blind"]:
            mesh.wall(p.trim, a, b, upto, full)
            full = upto
        blank = G.blank_u(p.band) + G.band_v(p.band)
        if not nb:
            mesh.wall(p.tint, a, b, y0, full, blank)
            continue
        lit = e["street"] < FAR_LIGHT and e["faces"]
        for k in range(p.levels):
            band, foot, head = p.ground if k == 0 else p.band, ys[k], ys[k + 1]
            pieces = [(0, nb)]
            if k == 0 and e is front and band not in (G.B_SHOP, G.B_GARAGE):
                at = nb // 2 if nb > 3 or nb == 1 else p.rng.choice((0, nb - 1))
                pieces = [(0, at), (at + 1, nb)]
                _door(mesh, p, a, b, e["n"], L, (at + 0.5) / nb, min(L / nb, 3.0), head, blank=(at / nb, (at + 1) / nb), band=band)
            for f, t in pieces:
                if t <= f:
                    continue
                c, d = _on(a, b, f / nb), _on(a, b, t / nb)
                vb, vt = G.band_v(band)
                low = foot if k else -0.25
                mesh.wall(p.tint, c, d, low, head, (0.0, float(t - f), vb, vt))
                if lit:
                    G.light_windows(ctx, v, band, c, d, low, head, t - f, e["n"], floor=k)
        if full > p.eave + 0.01:
            mesh.wall(p.tint, a, b, p.eave, full, blank)


def _on(a, b, t):
    return a if t <= 0 else b if t >= 1 else _snap((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t), 128)


def _door(mesh, p, a, b, n, L, t, room, head, blank, band):
    """A plain piece of wall in place of a window, and on the detail tier a leaf in its frame under a hood."""
    u, (vb, vt) = G.blank_u(band), G.band_v(band)
    mesh.wall(p.tint, _on(a, b, blank[0]), _on(a, b, blank[1]), -0.25, head, u + (vb, vt))
    c = _on(a, b, t)
    p.step = [round(c[0], 1), round(-c[1], 1), round(n[0], 2), round(-n[1], 2), round(min(p.front, 14.0), 1)]
    far, half = mesh.detail, min(0.55 if p.use == "home" or p.area < 300 else 0.95, room * 0.32)
    tall = min(2.35, head - 0.45)

    def quad(mat, w, y0, y1, off):
        c, d = (tuple(q + n[k] * off for k, q in enumerate(_on(a, b, t + s * w / L))) for s in (-1, 1))
        far.wall(mat, c, d, y0, y1)
        return c, d
    quad(p.trim, half + 0.16, -0.05, tall + 0.18, 0.04)
    quad(p.door, half, 0.0, tall, 0.09)
    if p.roof != "flat" or p.area < 420:            # the hood: over head height
        w, y, d = half + 0.35, tall + 0.35, 0.75
        c, e = quad(p.trim, w, y, y + 0.16, d)
        i, j = (tuple(q - n[k] * d for k, q in enumerate(r)) for r in (c, e))
        at = lambda q, h: (q[0], h, -q[1])
        far.face(p.cover, [at(c, y + 0.16), at(e, y + 0.16), at(j, y + 0.42), at(i, y + 0.42)])
        far.face(p.trim, [at(i, y), at(j, y), at(e, y), at(c, y)])
        far.face(p.trim, [at(i, y), at(c, y), at(c, y + 0.16), at(i, y + 0.42)])
        far.face(p.trim, [at(e, y), at(j, y), at(j, y + 0.42), at(e, y + 0.16)])


def _roof(mesh, p):
    ring, y = p.drawn, p.eave
    if p.roof == "mansard":                         # a low hip with a flat middle, for outlines with wings
        inner = G.offset_ring(ring, -1.7)
        if G.inset_ok(ring, inner):
            eaves = G.offset_ring(ring, 0.2)
            for i in range(len(ring)):
                j = (i + 1) % len(ring)
                mesh.face(p.cover, [(eaves[i][0], y, -eaves[i][1]), (eaves[j][0], y, -eaves[j][1]), (inner[j][0], y + 1.5, -inner[j][1]), (inner[i][0], y + 1.5, -inner[i][1])])
            mesh.flat(p.cover, [eaves], y, False)
            mesh.flat("roof_dark", [inner], y + 1.5, True)
            return
        p.roof = "flat"
    if p.roof == "flat":
        mesh.flat(p.cover, [ring], max(p.top, y) - 0.02, True)
        if p.area > 700 and p.levels >= 4:          # a lift house: the only thing on a flat roof seen from the street
            c, eu, _, hu, hv = G.obb(ring)
            if G.point_in_ring(c, ring):
                mesh.box("mech" if p.use == "work" else "wall_brick", c, eu, min(4.0, hu * 0.3), min(3.0, hv * 0.3), p.top - 0.02, p.top + 3.0, "roof_dark")
        return
    c, eu, ev, hu, hv = G.obb(ring)
    if hu < hv:
        eu, ev, hu, hv = ev, (-eu[0], -eu[1]), hv, hu
    over, end = hv + 0.3, hu + (0.02 if p.roof == "gabled" else 0.3)
    rise = min(over * (0.85 if p.roof == "gabled" else 0.62), 7.0)
    rise = max(rise, min(2.6 * p.attic, 1.1 * over))        # a roof the map says holds storeys
    at = lambda u, v, h: _snap((c[0] + eu[0] * u + ev[0] * v, y + h, -(c[1] + eu[1] * u + ev[1] * v)), 32)
    A, B, C, D = at(-end, -over, 0), at(end, -over, 0), at(end, over, 0), at(-end, over, 0)
    r = 0.0 if p.roof == "gabled" else min(over, end - 0.3)
    R, S = at(-end + r, 0, rise), at(end - r, 0, rise)
    mesh.face(p.cover, [A, B, S, R])
    mesh.face(p.cover, [C, D, R, S])
    mesh.face(p.trim, [A, D, C, B])                 # the underside of the eaves
    if p.roof == "hipped":
        mesh.face(p.cover, [B, C, S])
        mesh.face(p.cover, [D, A, R])
    else:
        (u0, u1), (vb, vt) = G.blank_u(p.band), G.band_v(p.band)
        uv = [(u0, vb), (u1, vb), ((u0 + u1) / 2, vb + (vt - vb) * 0.95)]
        mesh.face(p.tint, [B, C, S], uv)
        mesh.face(p.tint, [D, A, R], uv)
        if rise > 2.6 and G.WINDOWS.get(p.band):    # an attic window in each gable
            x0, y0, x1, y1 = G.WINDOWS[p.band][0]
            v_at = lambda q: vt + (vb - vt) * q / G.BAND_H
            for s in (1, -1):
                q = [at(s * (end + 0.03), s * w, h) for w, h in ((-0.42, 0.45), (0.42, 0.45), (0.42, 1.65), (-0.42, 1.65))]
                mesh.detail.face(p.tint, q, [(x0 / G.TEX_W, v_at(y1)), (x1 / G.TEX_W, v_at(y1)), (x1 / G.TEX_W, v_at(y0)), (x0 / G.TEX_W, v_at(y0))])
    if p.rng.random() < 0.55:                       # a chimney through the roof, off the ridge
        u, w = (end * 0.55) * p.rng.choice((-1, 1)), over * 0.3
        q = at(u, w, 0)
        mesh.detail.box("chimney_brick" if p.stuff == "wood" else "chimney", (q[0], -q[2]), eu, 0.45, 0.3, y + rise * 0.55, y + rise + 0.8)
