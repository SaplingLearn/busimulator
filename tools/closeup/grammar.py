"""The shape grammar of the background houses (tools/closeup/backdrop.py picks them): lot -> mass -> storeys
-> bays -> openings -> ornament.

    lot        what the map gives and what stands round it: party walls, slots, neighbours near by, the street
               front, the room before it, the quarter (_lot)
    mass       the mapped outline less the steps nobody misses; its rectangles as main block and wings, each with
               a roof of its own; a porch cut into the front, a bay before it (grammar_mass.py). Towers, houses on
               a deck and the steps of stepped ones: plain bodies that rise over their neighbours (mass)
    storeys    painted storeys of the atlas, one quad each; a raised basement, another cladding upstairs
    bays       the front cut into the door's bay and what is left: flat, a bay window from the ground, an oriel,
               a stack of porches
    openings   doors in their surrounds, the windows of bays, gables and dormers (those of the storeys are painted,
               with sills, heads and frames), here and there an air conditioner
    ornament   cornices with brackets or dentils, bargeboards, shingled gables, rails and posts, chimneys

Everything the map does not say is an ESTIMATE: what is usual for that kind of house in that quarter (QUARTERS,
_sort), picked by a seed and not as the neighbours have it (_vary). No house stands for a particular one.

Two tiers. The main one is drawn at any distance and pays for its silhouette by what it leaves out: no trim lines,
no undersides (but a porch is closed below), the door painted over by the detail tier. mesh.detail has the rest.
Every wall somebody can stand before has its windows on the main tier: on a street, over open ground (Wall.open), or
in a yard, an alley, a car park (Wall.seen, Site.back). Bare is only what touches a neighbour or stands within 2.6 m
of one, and what faces away beyond the walkable map.

What a player can bump into stands inside the mapped outline, or is on the main tier, which collision is baked
from: stoops, bays from the ground, porches of houses. A house with porches cut into its outline gets volumes
in the manifest instead (Drawn.volumes), so that nothing is taken for hidden behind an open porch.
"""
import json
import math
import pathlib
import random

from . import grammar_parts as P
from .grammar_mass import Side, Slopes, dormer, gable, gambrel, hip, rects, simpler

G = None

NEAR = 6.5              # m: a wall with a neighbour this close all along is seen only at a slant from afar
OVER = (12.0, 20.0, 30.0, 45.0, 60.0)       # m: and one with houses there across its yard, likewise
DEEP = 1.7              # m: a porch
KERB = 7.4              # m from the middle of a street to the back of its pavement, and of the wide ones:
WIDE = {"Beacon Street": 13.5, "Commonwealth Avenue": 13.0, "Marlborough Street": 8.2, "Hemenway Street": 9.0, "Boylston Street": 12.5, "Massachusetts Avenue": 13.0, "Brookline Avenue": 11.0,
        "Harvard Street": 11.0, "Harvard Avenue": 11.0, "Brighton Avenue": 14.0, "Park Drive": 11.0, "Fenway": 11.0, "Saint Paul Street": 8.5}
RAKE = 0.03             # m: a gabled roof over its gable end: the thickness of its boards, so that nothing is open below
LAP = 0.1               # m: likewise over a wall without a board under the eave: just enough that no daylight shows between them
REACH = (-1480.0, 1575.0, -620.0, 670.0)        # west, east, south, north of the walkable map: nobody stands close to what lies farther out
LIGHT = 45.0            # m from a street: walls farther off stay dark

_MOUTHS = []            # doors of docks and garages: ((x, y) on the footprint, the wall's direction, half their width); see _mouths()

PLAIN = {
    # wooden shingles on gables and upper storeys ("slate": the pattern of small units src/building-surface.js draws)
    "house_shingle_slate_grey": (132, 126, 116), "house_shingle_slate_brown": (112, 86, 66), "house_shingle_slate_red": (122, 70, 56),
    "house_shingle_slate_green": (104, 112, 92), "house_shingle_slate_blue": (104, 116, 130), "house_shingle_slate_straw": (176, 156, 118),
    # and on roofs, asphalt
    "house_roof_slate_brown": (88, 76, 68), "house_roof_slate_green": (72, 82, 76), "house_roof_slate_red": (98, 66, 58),
    "house_trim_green": (60, 82, 68), "house_trim_red": (112, 48, 42), "house_trim_ochre": (196, 160, 96), "house_trim_grey": (120, 126, 130),
    "house_trim_blue": (72, 90, 114), "house_porch_floor": (118, 116, 110),
    "house_door_oak": (122, 82, 50), "house_door_red": (128, 42, 36), "house_door_blue": (72, 100, 140), "house_door_grey": (96, 102, 106), "house_door_green": (76, 118, 92),
    "house_door_moss": (94, 122, 98), "house_door_wine": (128, 54, 48), "house_door_slate": (90, 110, 136), "house_door_steel": (142, 146, 144),
}
FLOOR = "house_porch_floor"     # of porches, their steps, foundations
SHINGLES = ("house_shingle_slate_grey", "house_shingle_slate_brown", "house_shingle_slate_red", "house_shingle_slate_green", "house_shingle_slate_blue", "house_shingle_slate_straw")
ACCENTS = ("trim_white",) * 6 + ("house_trim_green", "house_trim_red", "house_trim_ochre", "house_trim_grey", "house_trim_blue")
ROOFS = ("slate", "slate_grey", "backdrop_slate", "house_roof_slate_brown", "house_roof_slate_green", "house_roof_slate_red")
TINTS = {               # more paint for timber: factors over the atlas's cream clapboard, as in backdrop.py
    "facade_timber_red": (176, 104, 92), "facade_timber_navy": (124, 144, 172), "facade_timber_green": (140, 166, 138), "facade_timber_straw": (255, 226, 158),
}

# What is usual where (ESTIMATE): the share of houses with a bay, a raised basement, a storey in a mansard roof, of
# timber houses in the Victorian manner; and what stands beside the steps.
QUARTERS = {
    "back bay": {"bay": 0.8, "base": 0.75, "mansard": 0.5, "stoop": ("iron", "iron", "cheeks")},
    "fenway": {"bay": 0.45, "base": 0.25, "mansard": 0.05, "stoop": ("iron", "cheeks")},
    "audubon": {"bay": 0.65, "base": 0.45, "mansard": 0.25, "stoop": ("iron", "cheeks")},
    "cottage farm": {"bay": 0.5, "base": 0.3, "mansard": 0.4, "stoop": ("cheeks", "iron"), "victorian": 0.65},
    "brookline": {"bay": 0.45, "base": 0.15, "mansard": 0.1, "stoop": ("cheeks", "cheeks", "iron"), "victorian": 0.55},
    "cambridge": {"bay": 0.45, "base": 0.1, "mansard": 0.25, "stoop": ("cheeks", "iron"), "victorian": 0.8},
}


def quarter(x, y):
    if y >= 330:
        return "cambridge"
    if x > 1290 and y > -150:
        return "back bay"
    if x > 560:
        return "fenway"
    return "audubon" if x > -40 else "cottage farm" if x > -560 else "brookline"


# ---- lot -------------------------------------------------------------------------------------------

class Lot:
    """walls of the mass (Wall), front: the one with the door or None, sd: metres along it to the door, nb: windows
    beside each other there, free: metres before it that belong to the house, row: how many sides are party walls."""


class Wall:
    """An outline's edge and what stands before it."""
    __slots__ = ("a", "b", "n", "L", "shut", "blind", "slit", "near", "open", "out", "street", "faces", "touch", "seen", "w", "cut", "by", "bare")


def _walls(p, ring, ctx, beside, eave_of):
    out = []
    for i, a in enumerate(ring):
        e, b = Wall(), ring[(i + 1) % len(ring)]
        e.a, e.b, e.n, e.L = a, b, G.right_normal(a, b), G.dist(a, b)
        tall = beside if not p.big else lambda *at: [r if r and not 0 < eave_of(r) < p.eave - 3.0 else None for r in beside(*at)]
        touch, slot = beside(p, a, b, e.n, 0.3), tall(p, a, b, e.n, 2.6)
        # against a neighbour: only what rises over it is drawn (the whole wall where that one is not ours)
        e.shut = min(eave_of(r) for r in touch) if all(touch) else 0.0
        e.touch, e.blind, e.by = any(touch), all(slot) or all(tall(p, a, b, e.n, 0.3)), sorted({r for r in touch if r})
        e.slit = e.blind or all(tall(p, a, b, e.n, 4.5))
        e.near = e.slit or all(tall(p, a, b, e.n, NEAR))
        e.out = 0.0 if e.touch or any(beside(p, a, b, e.n, 0.75)) else 0.25
        e.street, e.faces, e.w, e.cut = 1e9, False, None, [0.0, 0.0]
        if not e.blind:
            mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            d, q = ctx.nearest_street(mid, alleys=False)
            if q is not None and d < 1e8:
                e.street, e.faces = d, ((q[0] - mid[0]) * e.n[0] + (q[1] - mid[1]) * e.n[1]) > 0.35 * d
        # seen from afar: from a street, or over open ground
        e.open = e.faces and e.street < (LIGHT if e.L > 6.0 else 34.0) and e.L > 3.6 or not e.near and e.L > 7.0 and p.levels > 3 and not any(any(tall(p, a, b, e.n, d)) for d in OVER)
        # and what somebody can stand before, in a yard, an alley, a car park: anything but a slot between two houses
        # (outside the walkable map: what faces it from up to 150 m)
        x, y = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
        e.seen = e.open or not e.blind and any(REACH[0] < x + d * e.n[0] < REACH[1] and REACH[2] < y + d * e.n[1] < REACH[3] for d in ((3.0,) if e.near else (3.0, 50.0, 100.0, 150.0)))
        out.append(e)
    return out


def _bare(e, rings):
    """The stretches [(s0, s1), ...] of a party wall with none of these outlines before them."""
    w, n = e.w, max(4, math.ceil(e.w.L / 0.3))
    free = lambda s: not any(G.point_in_ring(w.p(s, d), ring) for ring in rings for d in (0.06, 0.3))
    spots = [min(max(w.L * k / n, 0.04), w.L - 0.04) for k in range(n + 1)]
    out, last = [], None
    for k, s in enumerate(spots):
        if free(s):
            if last is None:
                out.append([_edge(free, s, spots[k - 1]) - 0.05 if k else 0.0, w.L])
            last = s
        elif last is not None:
            out[-1][1], last = _edge(free, last, s) + 0.05, None
    return [(max(a, 0.0), min(b, w.L)) for a, b in out if b - a > 0.15]


def _edge(free, a, b):
    """Between a, where it holds, and b, where it does not."""
    for _ in range(5):
        c = (a + b) / 2
        a, b = (c, b) if free(c) else (a, c)
    return b


def _entry(p, walls, snap):
    """Where the door stands on the mapped outline: (wall, its middle, how many windows wide the front is) or None.
    The lawns' ways in ground.json lead there (p.step, `walk` in the manifest), so this rule and the order in
    which it asks p.rng stay as they are."""
    p.step, p.front = None, 0.0
    fronts = [e for e in walls if e.faces and e.L >= 3.0]
    if not fronts:
        return None
    e = min(fronts, key=lambda e: e.street - min(e.L, 8.0) * 0.4)
    p.front = e.street
    line = [snap(q) for q in G.offset_ring_var(p.ring, [q.out for q in walls], max_miter=1.5)]
    i = walls.index(e)
    w = Side(line[i], line[(i + 1) % len(line)])
    if w.L < p.bay * 0.6:
        return None
    nb = max(1, round(w.L / p.bay))
    if p.ground in (G.B_SHOP, G.B_GARAGE):
        return e, w.p(w.L / 2), nb
    at = nb // 2 if nb > 3 or nb == 1 else p.rng.choice((0, nb - 1))
    t = (at + 0.5) / nb
    c = snap([w.a[k] + (w.b[k] - w.a[k]) * t for k in (0, 1)], 128)
    p.step = [round(c[0], 1), round(-c[1], 1), round(e.n[0], 2), round(-e.n[1], 2), round(min(p.front, 14.0), 1)]
    return e, c, nb


def _lot(p, ctx, beside, eave_of, snap):
    """The map's side of it. Sets p.drawn (the walls as drawn) and p.mass (the same line on the outline)."""
    lot = Lot()
    old = _walls(p, p.ring, ctx, beside, eave_of)
    entry = _entry(p, old, snap)
    fixed = [p.layer <= 0 and (e.touch or e.faces and e.street < 28 and e.L < 3.6) for e in old]
    ring, src = simpler(p.ring, fixed, *(() if not p.big else (2.6, 0.2) if p.layer > 0 else (2.6, 1.6) if p.levels >= 12 or p.steps and p.eave < 8.0 else (1.6, 1.0)))      # a big one's volumes are what is drawn
    walls = []
    for i, k in enumerate(src):
        e, o = Wall(), old[k]
        for name in ("shut", "blind", "slit", "near", "open", "out", "street", "faces", "touch", "seen", "by"):
            setattr(e, name, getattr(o, name))
        e.a, e.b = ring[i], ring[(i + 1) % len(ring)]
        e.n, e.L, e.cut = G.right_normal(e.a, e.b), G.dist(e.a, e.b), [0.0, 0.0]
        walls.append(e)
    p.mass = ring
    p.drawn = [snap(q) for q in G.offset_ring_var(ring, [e.out for e in walls], max_miter=1.5)]
    for i, e in enumerate(walls):
        e.w = Side(p.drawn[i], p.drawn[(i + 1) % len(ring)])
    lot.walls, lot.front, lot.sd, lot.nb = walls, None, None, 1
    if entry:
        e, c, lot.nb = entry
        same = [q for q in walls if q.n[0] * e.n[0] + q.n[1] * e.n[1] > 0.97 and -0.3 < q.w.s(c) < q.w.L + 0.3 and abs((c[0] - q.a[0]) * q.n[0] + (c[1] - q.a[1]) * q.n[1]) < 1.6]
        if same:
            lot.front = min(same, key=lambda q: abs((c[0] - q.a[0]) * q.n[0] + (c[1] - q.a[1]) * q.n[1]))
            lot.sd = min(max(lot.front.w.s(c), 0.75), lot.front.w.L - 0.75) if lot.front.w.L > 1.5 else lot.front.w.L / 2
    lot.quarter = quarter(p.x, p.y)
    lot.row = sum(e.touch and e.L > 4 for e in walls)
    lot.free = 0.0
    if lot.front:
        mid = lot.front.w.p(lot.front.w.L / 2)
        wide = max((w for name, w in WIDE.items() if ctx.nearest_street(mid, name=name)[0] < p.front + 6.0), default=KERB)
        lot.free = p.front - wide
    return lot


# ---- choices ---------------------------------------------------------------------------------------

_picks = {}             # (30 m cell) -> [(x, y, {what: choice})]


def forget():
    _picks.clear()


def _vary(p, r, what, options):
    """One of the options, but not what a house beside or across the way has, as long as there is another."""
    gx, gy = int(p.x // 30), int(p.y // 30)
    near = [q[what] for i in (-1, 0, 1) for j in (-1, 0, 1) for x, y, q in _picks.get((gx + i, gy + j), ()) if what in q and math.hypot(x - p.x, y - p.y) < 30]
    left = [o for o in options if o not in near] or list(options)
    pick = r.choice(left)
    cell = _picks.setdefault((gx, gy), [])
    if not cell or cell[-1][:2] != (p.x, p.y):
        cell.append((p.x, p.y, {}))
    cell[-1][2][what] = pick
    return pick


def _sort(p, lot):
    """What kind of house it is."""
    if p.use in ("decks", "hall", "work"):
        return "works" if p.kind in ("industrial", "warehouse") else p.use
    if p.use == "shop":
        return "shop"
    if p.levels >= 8:
        return "tower"
    if p.roof != "flat" and p.use != "flats":
        return "row" if p.stuff == "brick" and lot.row >= 1 and p.roof == "mixed" else "house"
    if p.stuff == "wood":
        return "decker" if p.levels >= 2 else "house"
    L = lot.front.w.L if lot.front else 9.0
    return "house" if p.roof != "flat" else "row" if L < 10.8 and p.area < 430 and p.ground != G.B_SHOP else "block"


class Drawn:
    """What build() hands back: the manifest's volumes [(ring, base, top)], none where the outline will do."""
    volumes = ()


def build(mesh, ctx, p, v, beside, eave_of, plans_of, snap):
    """Draws one outline p of a building; v: its Volume, for the lit windows."""
    def lot_of(q):
        if not hasattr(q, "lot"):
            q.big = q.steps or q.foot > 0 or q.levels >= 8
            q.lot = _lot(q, ctx, beside, eave_of, snap)
            q.sort = "mass" if q.big else _sort(q, q.lot)
            q.upto = q.eave + (0.09 if q.roof == "flat" and q.sort not in ("mass", "house") else 0.0)       # its walls: over the edge of the roof
        return q.lot
    r, lot, out = random.Random(G.h32(p.key + "|grammar")), lot_of(p), Drawn()
    for e in lot.walls:                             # where a party wall is not covered by the neighbour as it is drawn
        by = [q for ref in e.by for q in plans_of(ref) if lot_of(q)] if e.shut else []
        e.bare = _bare(e, [q.drawn for q in by]) if by else []
        e.shut = min((q.upto for q in by), default=e.shut)
    s = Site(mesh, ctx, p, v, lot, r, out)
    {"house": house, "decker": decker, "row": row, "block": block, "shop": shop, "mass": mass}.get(p.sort, plain)(s)
    s.foundation()
    if p.kind == "boathouse":
        _quay(s)
    return out


def _quay(s):
    """What a boathouse at the bank stands on: a granite wall down into the river, its top a way round the house."""
    ring, stone = G.offset_ring(s.p.drawn, 1.6), "blk_granite"
    for a, b in zip(ring, ring[1:] + ring[:1]):
        s.mesh.wall(stone, a, b, -1.9, 0.08)
    s.mesh.flat(stone, [ring, s.p.drawn[::-1]], 0.08, True)
    foot = G.offset_ring(s.p.drawn, 0.06)           # and the foot of its walls, round the corners
    for a, b in zip(foot, foot[1:] + foot[:1]):
        s.m.wall(s.stone_trim, a, b, 0.08, 0.5)
    s.m.flat(s.stone_trim, [foot, s.p.drawn[::-1]], 0.5, True)


def _mouths(ctx):
    """Where tools/streets/parts/loading_docks.mjs puts its roller doors: on the nearest wall within 4 m, clear of its ends."""
    if not _MOUTHS:
        D = json.loads((pathlib.Path(__file__).parents[1] / "streets" / "alleys.json").read_text())
        for q, dock in [(q, True) for q in D["docks"]] + [(q, False) for q in D["garages"]]:
            x, y, best = q["x"], -q["z"], None
            for gx in {int((x + d) // ctx.cell) for d in (-4, 4)}:
                for gy in {int((y + d) // ctx.cell) for d in (-4, 4)}:
                    for _, rings in ctx.grid.get((gx, gy), ()):
                        for a, b in ((r[i - 1], r[i]) for r in rings for i in range(len(r))):
                            e = Side(a, b)
                            s = min(e.L, max(0.0, e.s((x, y)))) if e.L >= 2.0 else 0.0
                            d = math.dist(e.p(s), (x, y))
                            if e.L >= 2.0 and d <= (best[0] if best else 4.0):
                                best = d, e, s
            if best and best[1].L >= 3.2:
                _, e, s = best
                half = min((q.get("w") or 3.0) if dock else 5.0, e.L - 0.8) / 2
                _MOUTHS.append((e.p(max(half + 0.4, min(e.L - half - 0.4, s))), e.u, half))
    return _MOUTHS


class Site:
    """One house while it is drawn: the meshes, the plan p, the lot, and what the rules have chosen."""

    def __init__(self, mesh, ctx, p, v, lot, r, out):
        self.mesh, self.m, self.ctx, self.p, self.v, self.lot, self.r, self.out = mesh, mesh.detail, ctx, p, v, lot, r, out
        self.rule = QUARTERS[lot.quarter]
        self.base = 0.0
        self.tints = {}         # storey -> material, where it is not p.tint
        self.bands = {}         # storey -> band, likewise
        self.dormers = None     # their form, one for the house
        self.top = p.eave       # of the side walls
        self.gap = (lot.sd or 0.0) - 0.72, (lot.sd or 0.0) + 0.72      # (from, to) along the front: the steps, or the porch that hides it
        # out of reach: beyond the walkable map, or far behind the street
        self.far = not lot.front or lot.front.street > 24 or not (REACH[0] < p.x < REACH[1] and REACH[2] < p.y < REACH[3])
        self.levels()

    def levels(self):
        """The heights of the floors, over a basement of self.base."""
        p, y0 = self.p, self.base
        g = (p.eave - y0) / p.levels
        first = g if y0 else g * (1.15 if p.levels > 1 else 1.0) if p.ground == p.band else min(4.4, max(g, 3.6)) if p.levels > 1 else g
        ys = [y0] + [y0 + first + (p.eave - y0 - first) * k / (p.levels - 1) for k in range(p.levels)] if p.levels > 1 else [y0, p.eave]
        self.ys = [round(y * 16) / 16 for y in ys]

    def band(self, k):
        return self.bands.get(k, self.p.ground if k == 0 else self.p.band)

    def tint(self, k):
        return self.tints.get(k, self.p.tint)

    def share(self, what):
        return self.r.random() < self.rule.get(what, 0.0)

    def close(self, w, s=0.0):
        """The close tier, where somebody may come near that place of a wall; else None."""
        x, y = w.p(s)
        return self.mesh.close if not self.far and REACH[0] < x < REACH[1] and REACH[2] < y < REACH[3] else None

    # ---- storeys
    def behind(self, w, nb, band, sd, half=None):
        """The bays of a storey nb windows wide whose windows a door at sd would touch: from the first to the last."""
        half = half or (1.0 if self.p.area < 330 else 1.55) / 2 + 0.26
        step, wins = w.L / nb, G.OPENINGS.get(band) or G.WINDOWS.get(band, ())
        side = 0.42 if self.p.stuff == "wood" else 0.12         # shutters, the ends of a sill
        hit = [i for i in range(nb) for x0, _, x1, _ in wins if (i + x0 / G.TEX_W) * step - side < sd + half and (i + x1 / G.TEX_W) * step + side > sd - half]
        at = min(nb - 1, max(0, int(sd / step)))
        return min(hit + [at]), max(hit + [at]) + 1

    def bends(self, e):
        """Is it a piece of a round corner or a bay? Then it has narrow windows, however short: a curve of bare pieces is a bare wall."""
        i, W = self.lot.walls.index(e), self.lot.walls
        return e.w.L > max(1.5, self.p.bay * 0.45) and any(0.55 < q.n[0] * e.n[0] + q.n[1] * e.n[1] < 0.99 for q in (W[i - 1], W[(i + 1) % len(W)]))

    def rollers(self, w):
        """The roller doors of docks and garages in a wall: [(metres along it, half as wide)]."""
        at = [(w.s(q), half) for q, u, half in _mouths(self.ctx) if abs(u[0] * w.u[0] + u[1] * w.u[1]) > 0.99 and math.dist(q, w.p(w.s(q))) < 0.8]
        return [(s, h) for s, h in at if h < s < w.L - h]

    def entrances(self, e, w, nb):
        """Where a long wall on a street or over open ground has ways in of its own, besides the front's: one every 45 m."""
        if self.far or self.base or self.p.foot or e.w.L < 18 or not e.open or self.band(0) in G.CURTAIN_BANDS and self.band(0) not in (G.B_MODERN, G.B_GLASS) or self.band(0) == G.B_GARAGE:
            return []
        n, step = max(1, round(w.L / 45)), w.L / nb
        at = [(int(nb * (k + 0.5) / n) + 0.5) * step for k in range(n)]
        return [t for t in at if all(abs(t - s) > h + 1.2 for s, h in self.rollers(w))]

    def enter(self, w, at):
        """The doors there, each under a hood, a step before it; in a glass front framed in its metal."""
        for t in at:
            if self.band(0) == G.B_GLASS:
                P.doorway(self.mesh, self.ctx, w, t, 0.02, "light", "house_door_steel", "trim_metal", "glazed", "kit_steel", wide=1.8, tall=2.3, lamp=False, near=bool(self.close(w, t)))
                continue
            self.way_in(w, t, 0.06, "hood", self.p.door)
            w.box(self.m, self.stone_trim, t - 1.15, t + 1.15, -0.1, 0.06, 0.0, 0.6, "ftlr")

    def storeys(self, w, nb, lit, ks=None, door=None, m=None, o=0.0, base=True, doors=(0,)):
        """The painted storeys of a wall, nb windows wide, with their lights; door: metres along it to a door (or to several) on the
        storeys `doors`: the wall is plain there, without the windows it would stand over. Likewise behind a roller door."""
        ys, p = self.ys, self.p
        door = [] if door is None else door if isinstance(door, list) else [door]
        at = [(s, h) for s, h in self.rollers(w) if all(abs(s - d) > h + 1.0 for d in door)]
        for k in range(p.levels) if ks is None else ks:
            band = self.band(k)
            y0, y1 = (ys[k] if k or self.base else -0.25), ys[k + 1]
            if k == p.levels - 1:
                y1 = max(y1, self.top)
            step, bare = w.L / nb, [self.behind(w, nb, band, s, h + 0.2) for s, h in at] if k == 0 else []
            if k in doors and (band == G.B_MODERN or band not in G.CURTAIN_BANDS):     # (a ribbon of windows stands in a wall)
                bare += [self.behind(w, nb, band, d) for d in door]
            open_, f = [], 0
            for a, b in sorted(bare) if G.WINDOWS.get(band) else ():
                if b > f:
                    w.quad(m or self.mesh, self.tint(k), step * max(a, f), step * b, y0, y1, o, G.plain_strip(band))
                    open_.append((f, a))
                    f = b
            for f, t in open_ + [(f, nb)]:
                if t > f:
                    w.quad(m or self.mesh, self.tint(k), step * f, step * t, y0, y1, o, (float(f), float(t), *G.band_v(band)))
                    if lit:
                        G.light_windows(self.ctx, self.v, band, w.p(step * f), w.p(step * t), y0, y1, t - f, w.n, floor=k)
        if self.base and base:
            self.blank(w, -0.25, self.base, mat=self.stone)

    def blank(self, w, y0, y1, s0=0.0, s1=None, mat=None, m=None, o=0.0):
        """Plain wall."""
        mat = mat or self.p.tint
        w.quad(m or self.mesh, mat, s0, w.L if s1 is None else s1, y0, y1, o, G.plain_strip(self.p.band) if mat in G.TEXTURED else None)

    def sides(self, but=()):
        """Every wall but the front."""
        yard = max((e for e in self.lot.walls if e not in but and e.seen and not e.open and not any(e.cut)), key=lambda e: e.w.L, default=None)
        for e in self.lot.walls:
            if e in but or e.w.L < 0.05:
                continue
            self.party(e)
            if e.shut >= self.top - 0.05:
                continue
            w = e.w if not any(e.cut) else e.w.cut(e.cut[0], e.w.L - e.cut[1])
            nb = 0 if e.blind or w.L < self.p.bay * 0.6 and not self.bends(e) else max(1, round(w.L / self.p.bay))
            if not nb or not e.seen:
                self.blank(w, e.shut or -0.25, self.top)
                continue
            if not e.open:
                self.back(e, w, nb, e is yard)
                continue
            at = self.entrances(e, w, nb) if self.p.sort != "house" else []
            self.storeys(w, nb, e.faces and e.street < LIGHT, door=at)
            self.enter(w, at)
            if e.faces and e.street < 30:
                self.coolers(w, nb)
        self.boards()

    def back(self, e, w, nb, door):
        """A wall over a yard or an alley: the same storeys, plainer. No shop below, now and then a bay without
        windows, but not at a corner seen from the street; the back door there or between two windows."""
        p, r, step = self.p, self.r, w.L / nb
        a, b, at = 0.0, w.L, step * (nb // 2)
        free = [not any(q.open and min(G.dist(q.w.a, end), G.dist(q.w.b, end)) < 0.4 for q in self.lot.walls) for end in (e.w.a, e.w.b)]
        if nb > 2 and r.random() < 0.45 and not self.tints:
            left = r.random() < 0.5
            if any(free):
                left = left if all(free) else free[0]
                a, b = (step, b) if left else (a, b - step)
                self.blank(w, -0.25, self.top, *((0.0, a) if left else (b, w.L)))
                at = step / 2 if left else w.L - step / 2
        own = self.bands.get(0)
        if self.band(0) == G.B_SHOP:
            self.bands[0] = p.band
        out = door and 1.2 < at < w.L - 1.2 and not self.base
        self.storeys(w.cut(a, b) if b - a < w.L else w, round((b - a) / step), False, door=at - a if out and a < at < b else None)
        self.bands.pop(0, None)
        if own is not None:
            self.bands[0] = own
        if out:                                                 # a steel door or a plain wooden one, a step before it
            h = G.h32(p.key + "|back")
            style, leaf = (("flush", "house_door_steel"), ("vision", "house_door_grey"), ("half", p.door), ("panel4", p.door))[h % 4]
            self.way_in(w, at, 0.06, "plain", leaf, style=style)
            w.box(self.m, self.stone_trim, at - 0.75, at + 0.75, -0.1, 0.06, 0.0, 0.45, "ftlr")

    # ---- openings
    def coolers(self, w, nb):
        """Here and there an air conditioner in a window over the ground floor of a block of flats. (Sills, lintels
        and frames are in the paint, with their shadows: src/building-surface.js.)"""
        p = self.p
        if self.far or p.stuff != "brick" or p.use != "flats" or p.levels < 2 or self.band(1) in (G.B_MODERN, G.B_GLASS):
            return
        for q in P.openings(w, self.ys[1], self.ys[2], nb, self.band(1)):
            if self.r.random() < 0.025:
                P.cooler(self.m, w, q)

    def boards(self):
        """Corner boards of a timber house, and the coping of a flat-roofed one."""
        p, m, f, walls = self.p, self.m, self.lot.front, self.lot.walls
        for e in walls:
            if e.w.L < 1.5 or e.blind:
                continue
            if p.stuff == "wood" and (e is f or e.seen and e.shut < 0.3 and self.shown(*e.n)) and not any(e.cut) and not self.far:
                for x in (0.0, e.w.L - 0.14):
                    e.w.quad(m, self.trim, x, x + 0.14, 0.3, self.top, 0.02)
            if p.roof == "flat" and (e.open and self.shown(*e.n) or e.seen and e.w.L > 6.0) and e is not f and not (e.faces and e.street < 30 and e.w.L > 5 and p.sort in ("block", "shop", "tower", "work", "hall", "decks")):
                e.w.quad(m, self.trim if p.stuff == "wood" else self.stone_trim, 0.0, e.w.L, self.top - 0.16, self.top + 0.04, 0.05)
                if p.stuff == "wood" and not self.far:          # boards under an edge that stands out, as along the front
                    e.w.quad(m, self.trim, 0.0, e.w.L, self.top - 0.5, self.top - 0.12, 0.03)
                    P.ledge(m, e.w, self.trim, 0.0, e.w.L, self.top - 0.12, self.top + 0.06, 0.26, 0.03)

    def party(self, e):
        """What the neighbour leaves bare of the wall between them, up to where that one ends."""
        for a, b in e.bare:
            self.blank(e.w, -0.25, min(e.shut, self.top), a, b)

    def foundation(self):
        """The strip of masonry under the front of a timber house."""
        f = self.lot.front
        if f and self.p.stuff == "wood" and not self.far and f.w.L > 1.5 and not any(f.cut):
            for a, b in ((0.0, self.gap[0]), (self.gap[1], f.w.L)):
                if b - a > 0.8:
                    f.w.quad(self.m, FLOOR, a, b, -0.25, 0.42, 0.045)
            for e in self.lot.walls:                            # and round the sides that show
                if e is not f and e.seen and e.shut < 0.3 and not any(e.cut) and e.w.L > 1.5 and self.shown(*e.n):
                    e.w.quad(self.m, FLOOR, 0.0, e.w.L, -0.25, 0.42, 0.045)

    def shown(self, nx, ny):
        """Does what looks that way matter to somebody in the street?"""
        f = self.lot.front
        return not self.far and (f is None or nx * f.n[0] + ny * f.n[1] > -0.3)

    def way_in(self, w, sd, y, look, leaf, room=9.0, k=0, style=None):
        """The door at sd, y its threshold. -> how high it reaches"""
        p = self.p
        if any(wall in p.tint and leaf.endswith(paint) for wall, paint in (("green", ("moss", "green")), ("sage", ("moss", "green")), ("navy", ("blue", "slate")), ("red", ("red", "wine")))):
            leaf = "house_door_oak"                             # (not the wall's own colour: in the shade of a porch it is lost)
        tall, h = min(2.12, self.ys[k + 1] - y - (0.75 if look != "plain" else 0.4)), G.h32(p.key + "|leaf")
        two = p.area >= 330 and not style                       # (a back door is a single one)
        style = style or (("glazed", "half", "panel4", "glazed") if two and p.use not in ("home",) else ("panel6", "half", "panel4", "half9", "oval", "panel6"))[h % (4 if two and p.use not in ("home",) else 6)]
        return P.doorway(self.mesh, self.ctx, w, sd, y, look, leaf, self.trim if p.stuff == "wood" else self.stone_trim, style,
                         ("kit_brass", "kit_brass", "kit_black", "kit_steel")[h // 7 % 4], wide=1.55 if two else 1.0, tall=tall, room=room, floor=k, near=bool(self.close(w, sd)))

    # ---- roofs
    def flat_roof(self, y=None):
        p = self.p
        self.mesh.flat(p.cover, [p.drawn], self.top - 0.02 if y is None else y, True)
        if p.area > 700 and p.levels >= 4:          # a lift house: the only thing on a flat roof seen from the street
            c, eu, ev, hu, hv = G.obb(p.drawn)
            a, b = min(4.0, hu * 0.3), min(3.0, hv * 0.3)
            if all(G.point_in_ring((c[0] + i * a * eu[0] + j * b * ev[0], c[1] + i * a * eu[1] + j * b * ev[1]), p.drawn) for i in (-1, 1) for j in (-1, 1)):
                self.mesh.box("mech" if p.use == "work" else "wall_brick", c, eu, a, b, p.eave, p.eave + 3.2, "roof_dark")

    def stack(self, c, eu, y0, y1, big=False):
        """A chimney."""
        if all(G.point_in_ring((c[0] + a, c[1] + b), self.p.drawn) for a in (-0.6, 0.6) for b in (-0.6, 0.6)):
            P.chimney(self.m, c, eu, 0.62 if big else 0.42, 0.3, y0, y1, "chimney_brick" if self.p.stuff == "wood" else "chimney")


def _look(s):
    """The colours and the small choices every kind shares."""
    p, r = s.p, s.r
    if p.stuff == "wood":
        s.trim = r.choice(ACCENTS) if p.tint not in ("facade_timber_red", "facade_timber_navy", "facade_timber_brown") else "trim_white"
        s.stone_trim = s.trim
    else:
        s.trim = r.choice(("trim_white", "trim_white", "trim_stone", "kit_black", "house_trim_green"))
        s.stone_trim = "trim_brown" if p.band == G.B_BROWNSTONE else p.trim if p.trim != "trim_metal" else "trim_concrete"
    s.stone = "trim_brown" if p.band == G.B_BROWNSTONE else r.choice(("trim_brown", "trim_concrete", "trim_stone"))


# ---- a house with a pitched roof -------------------------------------------------------------------

def house(s):
    p, lot, r, mesh, m = s.p, s.lot, s.r, s.mesh, s.m
    if p.stuff == "wood" and r.random() < 0.3:
        p.tint = _vary(p, r, "tint", ("facade_timber_red", "facade_timber_navy", "facade_timber_green", "facade_timber_straw"))
    _look(s)
    s.style = "victorian" if s.share("victorian") else "colonial"
    if p.cover in ("slate", "slate_grey", "backdrop_slate"):
        p.cover = _vary(p, r, "roof", ROOFS)
    s.shingle = _vary(p, r, "shingle", SHINGLES) if p.stuff == "wood" and r.random() < (0.7 if s.style == "victorian" else 0.2) else None
    if p.stuff == "wood" and s.style == "victorian" and p.levels >= 2 and r.random() < 0.3:     # another paint upstairs
        s.tints = {k: _vary(p, r, "tint", ("facade_timber_brown", "facade_timber_sage", "facade_timber_tan", "facade_timber_grey", "facade_timber_red")) for k in range(1, p.levels)}
    f = lot.front
    s.sides(but=(f,))
    if f:
        w, nb = f.w, max(1, round(f.w.L / p.bay))
        s.storeys(w, nb, f.street < LIGHT, door=lot.sd)
        front = _porch(s, w) if p.levels * 3.0 <= p.eave + 1.5 else None
        _house_bay(s, w, front)
        s.coolers(w, nb)
        y = front[3] if front else 0.18
        look = "plain" if front else r.choice(("light", "plain", "light"))
        head = s.way_in(w, lot.sd, y, look, p.door)
        if not front:
            P.steps(m, w, lot.sd, 1.5, 0.36, 0.0, FLOOR)
            P.small_roof(m, w, lot.sd, head + 0.06, 1.9 if p.area < 330 else 2.4, 0.95, p.cover, s.trim, gabled=r.random() < 0.5)
    _house_roof(s)


def _porch(s, w):
    """A porch before the front, where there is room for it: (from, to, depth, floor)."""
    p, r, mesh, m, sd = s.p, s.r, s.mesh, s.m, s.lot.sd
    room = s.lot.free - 1.2
    if room < 1.7 or w.L < 4.5 or p.levels < 2 or r.random() < 0.12:
        return None
    form = _vary(p, r, "porch", ("full", "half", "half", "small"))
    deep = min(room, 2.0 if form != "small" else 1.5)
    half = {"full": w.L, "half": max(3.0, w.L * 0.55), "small": 2.3}[form] / 2
    c = min(max(sd, half), w.L - half)
    a, b, y = c - half, c + half, 0.54
    head = min(s.ys[1] - 0.45, 2.95)                # the eave of its roof, and where that meets the wall
    top = min(s.ys[1] + 0.42, head + 0.32 * deep)
    line = [(a, 0.0), (a, deep), (b, deep), (b, 0.0)]
    runs, at, e = P.run(w, line), w.at, 0.28
    for q in runs:                                  # the floor: on the main tier, it stops the player
        q.quad(mesh, FLOOR, 0.0, q.L, -0.1, y)
    roof = p.cover
    foot = head - 0.28                              # of the beam, where roof and ceiling meet: closed all round from afar
    A, B, C, D = at(a - e, foot, 0.0), at(a - e, foot, deep + e), at(b + e, foot, deep + e), at(b + e, foot, 0.0)
    mesh.face(s.trim, [A, D, C, B])
    if form == "small" and r.random() < 0.6:        # a gable over the door
        peak = foot + (half + e) * 0.7
        mesh.face(s.shingle or s.trim, [B, C, at(c, peak, deep + e)])
        mesh.face(roof, [A, B, at(c, peak, deep + e), at(c, peak, 0.0)])
        mesh.face(roof, [C, D, at(c, peak, 0.0), at(c, peak, deep + e)])
    else:
        i = min(half * 0.5, deep * 0.8)
        U, V = at(a - e + i, top, 0.0), at(b + e - i, top, 0.0)
        mesh.face(roof, [B, C, V, U])
        mesh.face(roof, [A, B, U])
        mesh.face(roof, [C, D, V])
    for q in P.run(w, [(a - e, 0.0), (a - e, deep + e), (b + e, deep + e), (b + e, 0.0)]):  # the beam, at the edge of the roof
        q.quad(m, s.trim, 0.0, q.L, foot, head if form != "small" else foot + 0.2)
    m.face(FLOOR, [at(a, y, deep), at(b, y, deep), at(b, y, 0.0), at(a, y, 0.0)])
    style, fancy = _vary(p, r, "rail", ("slats", "bars", "solid", "bars")), s.style == "victorian"
    thick = 0.13 if fancy else r.choice((0.2, 0.26))
    for k, q in enumerate(runs):
        gap, spots = None, []
        if k == 1:
            g = min(max(sd - a, 0.75), q.L - 0.75)
            gap = way = (g - 0.65, g + 0.65)
            n = max(1, round((q.L - 0.3) / 3.6))
            spots = [0.15 + (q.L - 0.3) * j / n for j in range(n + 1)]
            if any(gap[0] < t < gap[1] for t in spots):
                spots = [t for t in spots if not gap[0] - 0.1 < t < gap[1] + 0.1]
                spots += [t for t in (gap[0] - 0.05, gap[1] + 0.05) if min(abs(t - q) for q in spots) > 0.8]
            for t in spots:
                if 0.1 <= t <= q.L - 0.1:
                    P.post(m, q, t, y, foot, thick, s.trim, fancy)
        P.rail(m, q, y, style if k == 1 or style == "solid" else "bars", s.trim, gap, back=k != 1, close=s.close(w, sd), posts=spots)
    P.steps(m, w, a + sum(way) / 2, 1.3, y, deep, FLOOR)
    s.gap = a, b
    return a, b, deep, y


def _house_bay(s, w, porch):
    """A bay window beside the porch, up to the eaves or one storey high."""
    p, r = s.p, s.r
    if s.lot.free < 1.6 or not s.share("bay"):
        return
    a, b = porch[:2] if porch else (s.lot.sd - 1.1, s.lot.sd + 1.1)
    left, right = a - 0.3, w.L - b - 0.3
    room = max(left, right)
    if room < 2.5:
        return
    wide = min(3.2, room - 0.2)
    c = left - wide / 2 if left >= right else b + 0.3 + wide / 2
    n = p.levels if r.random() < 0.6 else 1
    line = s_bay(s, w, c - wide / 2, c + wide / 2, 0.75, 0, n, roof=True)
    if p.stuff == "wood" and not s.far:             # its foundation, as under the front
        for q in P.run(w, line):
            q.quad(s.m, FLOOR, -0.03, q.L + 0.03, -0.25, 0.42, 0.045)


def s_bay(s, w, a, b, deep, k0, k1, roof=False):
    """Three sides of a bay window from storey k0 up to k1; its slanting sides are plain on the main tier and get
    their windows on the other."""
    p, mesh, m = s.p, s.mesh, s.m
    i = min((b - a) * 0.28, deep * 0.95)
    line = [(a, 0.0), (a + i, deep), (b - i, deep), (b, 0.0)]
    runs = P.run(w, line)
    y0, y1 = (-0.25 if not k0 else s.ys[k0]), s.ys[k1]
    if k1 == p.levels:
        y1 = max(y1, s.top)
    nb = max(1, round(runs[1].L / p.bay))
    s.storeys(runs[1], nb, True, ks=range(k0, k1))
    base = s.base if not k0 else 0.0
    for q in (runs[0], runs[2]):
        s.blank(q, base or y0, y1, mat=s.tint(k0))
        if base:
            s.blank(q, -0.25, base, mat=s.stone)
        for k in range(k0, min(k1, 3)):
            f, t = (s.ys[k] if k or s.base else -0.25), s.ys[k + 1]
            x0, h1, x1, h0 = (G.OPENINGS.get(s.band(k)) or [(38, 13, 90, 52)])[0]
            half = min(0.3, q.L * 0.32)
            l, h = q.L / 2 - half, q.L / 2 + half
            lo, hi = t - (t - f) * h0 / G.BAND_H, t - (t - f) * h1 / G.BAND_H
            if G.OPENINGS.get(s.band(k)):
                P.pane(m, s.tint(k), s.band(k), [q.at(l, lo, 0.03), q.at(h, lo, 0.03), q.at(h, hi, 0.03), q.at(l, hi, 0.03)])
    P0, at = [w.at(q[0], y0, q[1]) for q in line], w.at
    if k0:
        mesh.face(s.stone_trim, [P0[0], P0[3], P0[2], P0[1]])
    if roof or k1 < p.levels:
        e, h = 0.16, 0.45
        A, B, C, D = at(a - e, y1, 0.0), at(a + i - e * 0.6, y1, deep + e), at(b - i + e * 0.6, y1, deep + e), at(b + e, y1, 0.0)
        U, V = at(a + i, y1 + h, 0.0), at(b - i, y1 + h, 0.0)
        cover = p.cover if p.roof != "flat" else "roof_copper"
        mesh.face(cover, [B, C, V, U])
        mesh.face(cover, [A, B, U])
        mesh.face(cover, [C, D, V])
        for q in runs:
            q.quad(m, s.stone_trim, -0.04, q.L + 0.04, y1 - 0.22, y1, 0.06)
    return line


def _house_roof(s):
    p, r, lot, mesh, m = s.p, s.r, s.lot, s.mesh, s.m
    found, loose = rects(p.drawn), rects(p.drawn, loose=True)
    if not found and not loose:
        return _odd_roof(s)
    c, eu, ev, boxes = found or loose
    u0, u1, v0, v1 = boxes[0]
    n = lot.front.n if lot.front else (0.0, 0.0)
    fu, fv = n[0] * eu[0] + n[1] * eu[1], n[0] * ev[0] + n[1] * ev[1]
    along = u1 - u0 >= v1 - v0                      # the ridge runs along eu
    if max(u1 - u0, v1 - v0) < 1.28 * min(u1 - u0, v1 - v0):
        along = (abs(fu) > abs(fv)) == (r.random() < 0.6)          # nearly square: mostly the gable to the street
    if along:
        half, R, er, q = (v1 - v0) / 2, (u0, u1), eu, (v0 + v1) / 2
        o = (c[0] + ev[0] * q, c[1] + ev[1] * q)
    else:
        half, R, er, q = (u1 - u0) / 2, (v0, v1), ev, (u0 + u1) / 2
        o = (c[0] + eu[0] * q, c[1] + eu[1] * q)
    T = Slopes(o, er, p.eave)
    face = -(n[0] * T.ew[0] + n[1] * T.ew[1])       # > 0.8: the slope at w < 0 looks at the street, < -0.8 the other
    form = p.form or ("gabled" if r.random() < (0.65 if s.style == "victorian" else 0.35) else "hipped")
    pitch = 0.7 if p.high else r.choice((0.85, 0.95, 1.05)) if s.style == "victorian" and form == "gabled" else r.choice((0.6, 0.68, 0.76))
    if p.attic:
        pitch = max(pitch, min(2.6 * p.attic, 1.1 * half) / half)
    pitch = min(pitch, 6.6 / half)
    over = 0.34 if any(s.shown(v[0] * k, v[1] * k) for v in (T.er, T.ew) for k in (-1, 1)) else LAP       # (_eaves closes it)
    if form == "gabled" and s.style == "colonial" and not p.high and p.levels <= 2 and half > 3.2 and r.random() < 0.18:
        rise = _gambrel(s, T, R, half)
        pitch, main = rise / half, "gambrel"
    elif half > (7.8 if form == "gabled" else 6.4) or form == "hipped":
        cut = None if half <= 6.4 else r.choice((2.4, 3.0))
        rise, main = hip(mesh, p.cover, T, *R, half, pitch, over, flat=cut), "hipped"
        _eaves(s, T, *R, half, pitch, over, None)
    else:
        e, ends = _over(s, T, over)
        rise, main = gable(mesh, p.cover, T, *R, half, pitch, e, ends, lambda *a: _gable_end(s, *a, pitch, e)), "gabled"
        _eaves(s, T, *R, half, pitch, over, ends)
    if not found:                                   # corners the roof leaves out, and others it hangs over
        mesh.flat("roof_dark", [p.drawn], p.eave - 0.02, True)
        a, y = (half + over, -over * pitch + 0.02) if main == "hipped" else (half, 0.0)     # up to the foot of what closes its eaves
        m.face(s.trim, [T.at(R[0], a, y), T.at(R[1], a, y), T.at(R[1], -a, y), T.at(R[0], -a, y)])
    _wings(s, c, eu, ev, boxes, along, half, pitch if main != "gambrel" else 1.0, rise, main)
    if abs(face) > 0.8 and main != "gambrel":       # something on the slope over the street
        side = -1 if face > 0 else 1
        lo, hi = R[0] + (half if main == "hipped" else 0.6), R[1] - (half if main == "hipped" else 0.6)
        where = [(lo + hi) / 2] if hi - lo < 5.5 or r.random() < 0.6 else [lo + (hi - lo) * 0.22, hi - (hi - lo) * 0.22]
        if main == "gabled" and R[1] - R[0] > 7 and half > 2.8 and r.random() < (0.5 if s.style == "victorian" else 0.12):
            _cross_gable(s, T, (R[0] + R[1]) / 2, side, half, pitch, over)
        elif rise > 2.2:
            for x in where:
                _dormer(s, T, x, side, half, pitch)
    c1 = T.at(R[0] + (R[1] - R[0]) * r.choice((0.24, 0.76)), half * 0.25 * r.choice((-1, 1)), 0)
    if r.random() < 0.6:
        s.stack((c1[0], -c1[2]), er, p.eave + rise * 0.5, p.eave + rise + 0.8)


def _gambrel(s, T, R, half):
    rise = min(half * 0.95, 4.6)
    gambrel(s.mesh, s.p.cover, T, *R, half, rise, LAP, 0.0, s.shingle or SHINGLES[0])      # no eaves close it
    for end, to in ((R[1], 1), (R[0], -1)):
        _attic(s, T, end, to, 0.6, 1.4)
    return rise


def _attic(s, T, x, to, y0, tall, spots=(0.0,)):
    """Windows in a gable: detail tier."""
    band = s.p.band if G.OPENINGS.get(s.p.band) else G.B_BRICK
    for c in spots:
        q = [T.at(x + to * 0.03, to * (c + d), h) for d, h in ((-0.42, y0), (0.42, y0), (0.42, y0 + tall), (-0.42, y0 + tall))]
        P.pane(s.m, s.p.tint, band, q)


def _over(s, T, over):
    """How far a gabled roof stands over its walls at w < 0 and w > 0, and over its ends: only where boards close it
    from below (_eaves, _gable_end), which is where it is seen."""
    side, end = [[s.shown(v[0] * k, v[1] * k) for k in (-1, 1)] for v in (T.ew, T.er)]
    return [over if k else LAP for k in side], [RAKE * k for k in end]


def _gable_end(s, T, x, to, half, rise, pitch, over):
    """The wall in a gable: shingled or as the wall below; with its windows, its boards and a belt under it."""
    p, m = s.p, s.m
    foot, out = x - to * 0.008, to * half * (1 + 0.06 / rise)       # behind the top of the wall below, or the seam lets daylight through
    tri = [T.at(foot, -out, -0.06), T.at(foot, out, -0.06), T.at(x, 0, rise)]
    if s.shingle:
        s.mesh.face(s.shingle, tri)
    else:
        u0, u1, vb, vt = G.plain_strip(p.band)
        s.mesh.face(s.tint(p.levels - 1), tri, [(u0, vb), (u1, vb), ((u0 + u1) / 2, vb + (vt - vb) * 0.95)])
    if rise > 2.7 and s.shown(T.er[0] * to, T.er[1] * to):
        _attic(s, T, x, to, 0.55, min(1.35, rise * 0.4), (-0.62, 0.62) if half > 4.4 and rise > 3.3 else (0.0,))
    far = x + to * RAKE
    if not s.shown(T.er[0] * to, T.er[1] * to):
        return
    for sign in (-1, 1):                            # the bargeboards; they close the ends of the eaves (_eaves)
        e = over[sign > 0]
        a, b, low = sign * (half + e), sign * half, -e * pitch
        q = [T.at(far, a, low), T.at(far, 0.0, rise), T.at(far, 0.0, rise - 0.26), T.at(far, b, -0.26)] + ([T.at(far, b, low - 0.34)] if e else [])
        m.face(s.trim, q if sign * to > 0 else q[:1] + q[:0:-1])            # (cut up as a fan from its first corner)
    a, b = T.at(x, -to * half, 0), T.at(x, to * half, 0)
    w = Side((a[0], -a[2]), (b[0], -b[2]))
    if s.shingle:
        w.quad(m, s.trim, 0.0, w.L, p.eave - 0.14, p.eave + 0.1, 0.05)
    if s.style == "victorian" and rise > 2.6 and s.r.random() < 0.45:            # the peak filled in
        h, y = rise * 0.3, x + to * RAKE / 2
        q = [T.at(y, -to * h / pitch, rise - h), T.at(y, to * h / pitch, rise - h), T.at(y, 0, rise)]
        m.face(s.trim, q)


def _eaves(s, T, r0, r1, half, pitch, over, ends):
    """One leaning board under each eave, from the roof's edge in to the wall: cornice, gutter and soffit in one."""
    m, W, low = s.m, half + over + 0.01, -over * pitch
    a, b = (r0 - over, r1 + over) if ends is None else (r0 - ends[0], r1 + ends[1])
    for sign in (-1, 1):
        if s.shown(T.ew[0] * sign, T.ew[1] * sign):
            q = [T.at(r0, sign * (half + 0.03), low - 0.34), T.at(r1, sign * (half + 0.03), low - 0.34), T.at(b, sign * W, low + 0.02), T.at(a, sign * W, low + 0.02)]
            m.face(s.trim, q if sign < 0 else [q[1], q[0], q[3], q[2]])
    if ends is None:
        for x, to in ((r0, -1), (r1, 1)):
            if s.shown(T.er[0] * to, T.er[1] * to):
                y, far = x + to * 0.03, x + to * (over + 0.01)
                m.face(s.trim, [T.at(y, -to * half, low - 0.34), T.at(y, to * half, low - 0.34), T.at(far, to * W, low + 0.02), T.at(far, -to * W, low + 0.02)])


def _wings(s, c, eu, ev, boxes, along, half, pitch, rise, main):
    """Lower roofs over the rest of the outline, each running into the main one."""
    p, mesh = s.p, s.mesh
    M = boxes[0]
    xy = lambda u, v: (c[0] + eu[0] * u + ev[0] * v, c[1] + eu[1] * u + ev[1] * v)
    for a0, a1, b0, b1 in boxes[1:]:
        # which side of the main block it stands on: (deep, wide, middle of the shared side, direction out, onto a long side?)
        spot = None
        for near, shared, mid, er, wide, deep, long in (
                (abs(a0 - M[1]) < 0.3, min(b1, M[3]) - max(b0, M[2]), (M[1], (b0 + b1) / 2), eu, b1 - b0, a1 - M[1], not along),
                (abs(a1 - M[0]) < 0.3, min(b1, M[3]) - max(b0, M[2]), (M[0], (b0 + b1) / 2), (-eu[0], -eu[1]), b1 - b0, M[0] - a0, not along),
                (abs(b0 - M[3]) < 0.3, min(a1, M[1]) - max(a0, M[0]), ((a0 + a1) / 2, M[3]), ev, a1 - a0, b1 - M[3], along),
                (abs(b1 - M[2]) < 0.3, min(a1, M[1]) - max(a0, M[0]), ((a0 + a1) / 2, M[2]), (-ev[0], -ev[1]), a1 - a0, M[2] - b0, along)):
            if near and shared > 0.85 * wide:
                spot = mid, er, wide, deep, long
        if spot and spot[2] >= 2.4 and spot[3] >= 1.7 and spot[2] / 2 < half * 1.05:
            mid, er, wide, deep, long = spot
            T = Slopes(xy(*mid), er, p.eave)
            h = wide / 2
            tilt = min(max(pitch, 0.6), 0.94 * rise / h)
            into = pitch if long or main == "hipped" else 0.0
            if s.p.roof != "hipped" or deep < h * 1.4:
                e, ends = _over(s, T, 0.3)
                gable(mesh, p.cover, T, 0.0, deep, h, tilt, e, (None, ends[1]), lambda *a: _gable_end(s, *a, tilt, e), into)
                _eaves(s, T, 0.0, deep, h, tilt, 0.3, (0.0, ends[1]))
            else:
                _hip_wing(s, T, deep, h, tilt, into)
        else:                                       # a lean-to or a bay: a low flat roof under the eaves
            ring = [xy(a0, b0), xy(a1, b0), xy(a1, b1), xy(a0, b1)]
            mesh.flat("roof_dark", [ring], p.eave, True)


def _hip_wing(s, T, deep, h, tilt, into):
    p, e, rise = s.p, 0.3, h * tilt
    low, W = -e * tilt, h + e
    E, R = (low / into if into else 0.0), (-rise / into if into else 0.0)
    back = -low / into if into else 0.0
    end, tip = deep + e, max(deep - h, 0.2)
    A, B, C, D = T.at(back, -W, low), T.at(end, -W, low), T.at(end, W, low), T.at(back, W, low)
    X, Y = T.at(R, 0, rise), T.at(tip, 0, rise)
    s.mesh.face(p.cover, [A, B, Y, X])
    s.mesh.face(p.cover, [C, D, X, Y])
    s.mesh.face(p.cover, [B, C, Y])
    _eaves(s, T, 0.0, deep, h, tilt, e, (0.0, e))


def _dormer(s, T, x, side, half, pitch):
    p, r, m = s.p, s.r, s.m
    band = p.band if G.OPENINGS.get(p.band) else G.B_BRICK

    def front(A, B, C, D):
        s.mesh.face(s.shingle or p.cover, [A, B, C, D])
        w = Side((A[0], -A[2]), (B[0], -B[2]))
        y0, y1, a, b = A[1] + (D[1] - A[1]) * 0.12, A[1] + (D[1] - A[1]) * 0.94, w.L * 0.2, w.L * 0.8
        P.pane(m, p.tint, band, [w.at(a, y0, 0.02), w.at(b, y0, 0.02), w.at(b, y1, 0.02), w.at(a, y1, 0.02)])
        if r.random() < 0.3 and s.ctx.lit is not None:
            s.ctx.lit.wall("lit_warm", w.p(a + 0.1, 0.03), w.p(b - 0.1, 0.03), y0 + 0.1, y1 - 0.08, (17.0, 17.0, 23.5, 23.5))
    form = s.dormers = s.dormers or r.choice(("gable", "shed"))
    wide = r.choice((1.3, 1.5)) if form == "gable" else 2.2
    dormer(s.mesh, m, T, x, side, half, pitch, wide, 0.55, 1.25, p.cover, s.shingle or p.cover, front, s.shingle or s.trim, form)


def _cross_gable(s, T, x, side, half, pitch, over):
    """The front wall carried up into a gable."""
    p = s.p
    h = min(half * 0.62, 2.6)
    tilt = min(1.05, 0.92 * half * pitch / h)
    a = T.at(x, side * half, 0)
    U = Slopes((a[0], -a[2]), (T.ew[0] * side, T.ew[1] * side), p.eave)
    gable(s.mesh, p.cover, U, 0.0, 0.01, h, tilt, (0.0, 0.0), (None, RAKE), lambda *q: _gable_end(s, *q, tilt, (0.0, 0.0)), pitch)


def _odd_roof(s):
    """An outline that is not made of right angles: a low hip with a flat middle, or flat."""
    p, mesh = s.p, s.mesh
    ring = p.drawn
    inner = G.offset_ring(ring, -1.7)
    if not G.inset_ok(ring, inner):
        p.roof = "flat"
        return s.flat_roof(p.eave)
    eaves = G.offset_ring(ring, 0.25)
    for i in range(len(ring)):
        j = (i + 1) % len(ring)
        mesh.face(p.cover, [(eaves[i][0], p.eave - 0.2, -eaves[i][1]), (eaves[j][0], p.eave - 0.2, -eaves[j][1]), (inner[j][0], p.eave + 1.5, -inner[j][1]), (inner[i][0], p.eave + 1.5, -inner[i][1])])
        s.m.face(s.trim, [(ring[i][0], p.eave - 0.2, -ring[i][1]), (ring[j][0], p.eave - 0.2, -ring[j][1]), (eaves[j][0], p.eave - 0.2, -eaves[j][1]), (eaves[i][0], p.eave - 0.2, -eaves[i][1])])
    mesh.flat("roof_dark", [inner], p.eave + 1.5, True)


# ---- a triple-decker -------------------------------------------------------------------------------

def decker(s):
    """Three flats over each other behind a stack of porches cut into the front, a bay beside them."""
    p, lot, r, mesh, m = s.p, s.lot, s.r, s.mesh, s.m
    if r.random() < 0.35:
        p.tint = _vary(p, r, "tint", ("facade_timber_red", "facade_timber_navy", "facade_timber_green", "facade_timber_straw"))
    _look(s)
    s.style, s.shingle = "victorian", _vary(p, r, "shingle", SHINGLES)
    if p.levels > 2 and r.random() < 0.3:
        s.tints = {p.levels - 1: _vary(p, r, "tint", ("facade_timber_brown", "facade_timber_tan", "facade_timber_grey", "facade_timber_sage"))}
    f = lot.front
    if p.roof == "flat":
        s.top = p.eave + 0.12
    if not f or f.w.L < 5.0:
        s.sides()
        return _top(s, [])
    w, L, sd = f.w, f.w.L, lot.sd
    i = lot.walls.index(f)
    prev, nxt = lot.walls[i - 1], lot.walls[(i + 1) % len(lot.walls)]
    def square(e, far):                             # a free side that runs back from the front, not forward along a wing
        return abs(e.n[0] * f.n[0] + e.n[1] * f.n[1]) < 0.25 and (far[0] - f.a[0]) * f.n[0] + (far[1] - f.a[1]) * f.n[1] < 0 and e.L > DEEP + 1.2 and not e.touch and e.shut <= 0
    left, right = square(prev, prev.a), square(nxt, nxt.b)
    a, b = (0.0 if left else 0.4), (L if right else L - 0.4)
    if L > 7.2:                                     # a bay beside it, or one on each side
        wide = min(max(L * 0.5, 3.0), 4.8)
        if 0.36 < sd / L < 0.64 and L > 8.6:
            a, b = sd - wide / 2, sd + wide / 2
        elif sd < L / 2:
            b = max(a + wide, sd + 1.0)
        else:
            a = min(b - wide, sd - 1.0)
    deep, floor = DEEP, 0.36
    lit = f.street < LIGHT
    room = lot.free > 1.5 and s.share("bay")
    for x0, x1 in ((0.0, a), (b, L)):
        if x1 - x0 < 0.05:
            continue
        q = w.cut(x0, x1)
        nb = max(1, round(q.L / p.bay)) if q.L > 1.6 else 0
        if nb and q.L > 2.5 and room:
            s_bay(s, w, x0, x1, 0.6, 0, p.levels)
        elif nb:
            s.storeys(q, nb, lit)
        else:
            s.blank(q, -0.25, s.top)
    back = w.cut(a, b, -deep)
    nb = max(1, round(back.L / 2.4))
    mid = min(max(sd - a, 0.75), back.L - 0.75)
    s.storeys(back, nb, lit, door=mid, doors=range(p.levels))
    if a > 0:
        s.blank(Side(w.p(a, 0.0), w.p(a, -deep)), -0.25, s.top)
        line = [(a, 0.0)]
    else:
        prev.cut[1] = deep
        line = [(0.0, -deep), (0.0, 0.0)]
    if b < L:
        s.blank(Side(w.p(b, -deep), w.p(b, 0.0)), -0.25, s.top)
        line += [(b, 0.0)]
    else:
        nxt.cut[0] = deep
        line += [(L, 0.0), (L, -deep)]
    runs, s.gap = P.run(w, line), (a, b)
    style, thick, at = _vary(p, r, "rail", ("slats", "solid", "bars")), r.choice((0.16, 0.2, 0.24)), w.at
    for q in runs:                                  # the floors, a beam under the roof
        q.quad(mesh, FLOOR, 0.0, q.L, -0.1, floor)
        for k in range(1, p.levels):
            q.quad(mesh, s.trim, 0.0, q.L, s.ys[k] - 0.26, s.ys[k])
        s.blank(q, p.eave - 0.34, s.top)
    m.face(FLOOR, [at(a, floor, 0.0), at(b, floor, 0.0), at(b, floor, -deep), at(a, floor, -deep)])
    for y in [s.ys[k] - 0.26 for k in range(1, p.levels)] + [p.eave - 0.34]:
        m.face("trim_white", [at(a, y, -deep), at(b, y, -deep), at(b, y, 0.0), at(a, y, 0.0)])
    for k in range(p.levels):
        y0, y1 = (s.ys[k] if k else floor), (s.ys[k + 1] - 0.26 if k + 1 < p.levels else p.eave - 0.34)
        for q in runs:
            main = q.L > deep + 0.2 or len(runs) == 1
            gap, spots = None, []
            if main:
                n = max(1, round((q.L - 0.2) / 3.0))
                g = min(max(sd - a, 0.75), q.L - 0.75)
                gap = (g - 0.62, g + 0.62) if k == 0 else None
                spots = [0.1 + (q.L - 0.2) * j / n for j in range(n + 1)]
                if gap and any(gap[0] < t < gap[1] for t in spots[1:-1]):
                    spots = [t for t in spots if not gap[0] - 0.1 < t < gap[1] + 0.1] + [gap[1] + 0.06]
                for t in spots:
                    P.post(m, q, t, y0, y1, thick, s.trim, fancy=k == p.levels - 1)
            P.rail(m, q, y0, style, s.trim, gap, back=not main, close=s.close(w, sd), posts=spots)
        s.way_in(back, mid, y0 + 0.02, "plain", p.door, k=k)
    P.steps(m, w, sd, 1.3, floor, 0.0, FLOOR)
    s.sides(but=(f,))
    _top(s, [w.p(0.0), w.p(L)])
    # the outline without the porch, and the porch's rail as something to run into
    j = p.mass.index(f.a)
    g = Side(f.a, f.b)
    ga, gb = (0.0 if a <= 0 else g.s(w.p(a))), (g.L if b >= L else g.s(w.p(b)))
    d = deep - f.out
    notch = ([g.p(0.0, -d)] if ga <= 0 else [g.a, g.p(ga), g.p(ga, -d)]) + ([g.p(g.L, -d)] if gb >= g.L else [g.p(gb, -d), g.p(gb), g.b])
    body = p.mass[:j] + notch + p.mass[j + 2:] if j + 1 < len(p.mass) else p.mass[1:j] + notch
    s.out.volumes = [(body, 0.0, p.eave), ([g.p(ga, -d), g.p(ga), g.p(gb), g.p(gb, -d)], 0.0, floor + 0.9)]


def _ends(s):
    """Of a cornice along the front: is its left, its right end seen, or does a neighbour as high stand there?"""
    f, walls = s.lot.front, s.lot.walls
    if not f:
        return True, True
    i = walls.index(f)
    return tuple(not e.touch or e.shut < s.p.eave - 0.3 for e in (walls[i - 1], walls[(i + 1) % len(walls)]))


def _top(s, path):
    """The roof of a decker or a row house and what stands along its front."""
    p, r = s.p, s.r
    if p.roof != "flat":
        return _house_roof(s)
    s.flat_roof()
    if len(path) < 2:
        return
    style = _vary(p, r, "cornice", ("bracket", "plain", "dentil"))
    mat = s.trim if p.stuff == "wood" else r.choice((s.stone_trim, s.stone_trim, "trim_white", "house_trim_green", "copper_green", "trim_brown"))
    under = r.choice(ACCENTS) if p.stuff == "wood" and r.random() < 0.5 else None
    P.cornice(s.mesh, s.m, path, p.eave - 0.1, p.eave + 0.5, 0.46 if style == "bracket" else 0.34, style, mat, _ends(s), under)


# ---- brick rows ------------------------------------------------------------------------------------

def row(s):
    """A town house between party walls: a stoop, a bay or a bow beside the door, a cornice, often a mansard."""
    p, lot, r, mesh, m = s.p, s.lot, s.r, s.mesh, s.m
    _look(s)
    s.shingle, s.style = None, "victorian"
    f = lot.front
    if f and lot.free > 3.3 and p.levels >= 2 and p.ground != G.B_SHOP and s.share("base"):
        s.base = 1.0625
        s.levels()
    s.top = p.eave + 0.12 if p.roof == "flat" else p.eave
    s.sides(but=(f,) if f else ())
    if not f:
        return _top(s, [])
    w, L, sd = f.w, f.w.L, lot.sd
    lit = f.street < LIGHT
    wide = min(max(L / lot.nb if lot.nb in (2, 3) else 2.2, 1.7), 2.8)
    a, b = max(0.0, sd - wide / 2), min(L, sd + wide / 2)
    if a < 0.7:
        a = 0.0
    if L - b < 0.7:
        b = L
    path, bays = [(0.0, 0.0)], []
    low = 0 if lot.free > 1.9 else 1
    want = s.share("bay") and p.levels > low + 1
    deep = _vary(p, r, "bay", (0.55, 0.75, 0.9)) if want else 0.0
    for x0, x1 in ((0.0, a), (b, L)):
        if want and x1 - x0 > 2.3:
            m0, m1 = x0, x1 if x1 - x0 < 5.2 else x0 + 4.6
            bays.append((m0, m1, x0, x1))
    if not bays:                                    # a flat front: one quad a storey
        nb = max(1, round(L / p.bay))
        s.storeys(w, nb, lit, door=sd)
        s.coolers(w, nb)
        s.way_in(w, sd, s.base or 0.18, _vary(p, r, "door", ("posts", "hood", "arch")), p.door)
    else:
        for x0, x1, inner in ((0.0, a, 0), (a, b, 1), (b, L, 0)):
            if x1 - x0 < 0.05:
                continue
            bay = next((q for q in bays if q[2] == x0 and q[3] == x1), None)
            q = w.cut(x0, x1)
            if bay:
                m0, m1 = bay[:2]
                if low:
                    nb = max(1, round(q.L / p.bay))
                    s.storeys(q, nb, lit, ks=range(low))
                for c, d in ((x0, m0), (m1, x1)):
                    if d - c > 0.02:
                        s.blank(w, s.ys[low] if low else -0.25, s.top, c, d)
                path += [t for t in s_bay(s, w, m0, m1, deep, low, p.levels)]
            elif inner:
                s.storeys(q, 1, lit, ks=range(1, p.levels), base=False)
                s.blank(q, -0.25, s.ys[1])
                s.way_in(w, sd, s.base or 0.18, _vary(p, r, "door", ("posts", "hood", "arch")), p.door, room=x1 - x0)
            else:
                nb = max(1, round(q.L / p.bay)) if q.L > 1.3 else 0
                if nb:
                    s.storeys(q, nb, lit)
                else:
                    s.blank(q, -0.25, s.top)
    path.append((L, 0.0))
    if s.base:
        kind = r.choice(s.rule["stoop"])
        half = min(1.7, wide - 0.1, 2 * min(sd, L - sd) - 0.05) / 2
        P.stoop(mesh, m, w, sd, s.base, half * 2, kind == "iron", s.stone)
    elif lot.free > 0.5:
        P.steps(m, w, sd, min(1.7, wide), 0.36, 0.0, s.stone)
    line = [w.p(*q) for i, q in enumerate(path) if not i or G.dist(q, path[i - 1]) > 0.02]
    _top(s, line)
    if p.roof == "flat" and p.levels < 6 and not p.high and s.share("mansard"):
        _mansard(s, w)
    elif p.roof == "flat" and r.random() < 0.4:
        c = w.p(0.55 if sd > L / 2 else L - 0.55, -min(1.5, p.area / L * 0.4))      # near enough to the edge to be seen
        s.stack(c, w.n, s.top - 0.05, s.top + 1.9, big=True)


def _mansard(s, w):
    """A storey in the roof over the front part of a row house, as deep as its party walls run."""
    p, r, lot, mesh = s.p, s.r, s.lot, s.mesh
    walls = lot.walls
    i = next(k for k, e in enumerate(walls) if e.w is w)
    before, after = walls[i - 1], walls[(i + 1) % len(walls)]
    deep = min(before.w.L, after.w.L, 11.0)
    square = lambda e: abs(e.n[0] * w.n[0] + e.n[1] * w.n[1]) < 0.35
    if deep < 5.5 or not square(before) or not square(after) or w.L < 4.2:
        return
    a, b = w.p(0.02, -0.1), w.p(w.L - 0.02, -0.1)
    u, v = before.w.u, after.w.u
    c, d = (b[0] + v[0] * deep, b[1] + v[1] * deep), (a[0] - u[0] * deep, a[1] - u[1] * deep)
    y0, y1, back = s.top, s.top + 2.75, 0.8
    lean = lambda q, t: (q[0] + t[0] * back, q[1] + t[1] * back)
    A, B, C, D = lean(a, (-u[0], -u[1])), lean(b, v), lean(c, (-v[0], -v[1])), lean(d, u)
    cover = _vary(p, r, "roof", ("slate", "slate_grey", "backdrop_slate", "house_roof_slate_red", "house_roof_slate_green"))
    at = lambda q, y: (q[0], y, -q[1])
    mesh.face(cover, [at(a, y0), at(b, y0), at(B, y1), at(A, y1)])
    mesh.face(cover, [at(c, y0), at(d, y0), at(D, y1), at(C, y1)])
    for q0, q1, q2, q3 in ((b, c, C, B), (d, a, A, D)):
        u0, u1, vb, vt = G.plain_strip(p.band)
        mesh.face(p.tint, [at(q0, y0), at(q1, y0), at(q2, y1), at(q3, y1)], [(u0, vb), (u1, vb), (u1, vt), (u0, vt)])
    mesh.face("roof_dark", [at(A, y1), at(B, y1), at(C, y1), at(D, y1)])
    # its dormers; they show against the sky, so their boxes stand on the main tier
    n = 1 if w.L < 5.6 else 2 if w.L < 9.5 else 3
    band = G.B_BRICK
    for k in range(n):
        x, half, foot, head, o = w.L * (k + 0.5) / n, 0.72, y0 + 0.4, y0 + 2.15, -0.12
        x += (0.0 if n > 1 else r.choice((-0.4, 0.0, 0.4)))
        q = w.cut(x - half, x + half, o)
        slope = back / (y1 - y0)
        q.box(mesh, cover, 0.0, q.L, foot, head, 0.0, 0.0, "f")
        for t, order in ((0.0, 1), (q.L, -1)):      # the cheeks, back to the slope
            tri = [q.at(t, foot, 0.0), q.at(t, head, 0.0), q.at(t, head, -(head - y0) * slope)]
            mesh.face(cover, tri if order > 0 else tri[::-1])
        z0, z1 = foot + 0.14, head - 0.12
        P.pane(s.m, p.tint, band, [q.at(0.2, z0, 0.02), q.at(q.L - 0.2, z0, 0.02), q.at(q.L - 0.2, z1, 0.02), q.at(0.2, z1, 0.02)])
        q.box(s.m, s.stone_trim, -0.12, q.L + 0.12, head, head + 0.16, -(head - y0) * slope, 0.16, "flrb")
        if r.random() < 0.4 and s.ctx.lit is not None:
            on = r.uniform(16.5, 19.0)
            s.ctx.lit.wall("lit_warm", q.p(0.3, 0.02), q.p(q.L - 0.3, 0.02), z0 + 0.12, z1 - 0.1, (on, on, on + 6.0, on + 6.0))
    lip = s.m
    q = Side(A, B)
    q.box(lip, s.stone_trim, 0.0, q.L, y1 - 0.1, y1 + 0.1, 0.0, 0.1, "fb")
    e = after if r.random() < 0.5 else before
    c = (e.w.p(3.2 if e is after else e.w.L - 3.2, -0.4))
    s.stack(c, e.w.u, y0, y1 + 1.3, big=True)


# ---- blocks of flats, shops, the rest --------------------------------------------------------------

def _fronts(s):
    """The walls on a street, the door's own first."""
    f = s.lot.front
    return ([f] if f else []) + [e for e in s.lot.walls if e is not f and e.faces and e.street < 30 and e.w.L > 5]


def block(s):
    p, lot, r, mesh, m = s.p, s.lot, s.r, s.mesh, s.m
    _look(s)
    s.style, s.shingle = "block", None
    s.top = p.eave + 0.12 if p.roof == "flat" else p.eave
    if p.band == G.B_BRICK and p.ground == G.B_BRICK and r.random() < 0.35:
        s.bands[0] = G.B_BRICK_GROUND
    f = lot.front
    s.sides(but=(f,) if f else ())
    form = _vary(p, r, "crown", ("bracket", "dentil", "parapet", "plain", "parapet"))
    mat = r.choice((s.stone_trim, s.stone_trim, "trim_white", "trim_brown", "copper_green"))
    if f:
        w, L, sd = f.w, f.w.L, lot.sd
        nb = max(1, round(L / p.bay))
        shop = s.band(0) == G.B_SHOP
        s.storeys(w, nb, f.street < LIGHT, door=None if shop else sd)
        path = [(0.0, 0.0)]
        if L > 9 and p.levels >= 3 and s.share("bay"):          # oriels over the ground floor, never over the door
            wide = 3.3
            spots = [L * 0.2, L * 0.8] if L < 26 else [L * t for t in (0.12, 0.37, 0.63, 0.88)]
            deep = r.choice((0.6, 0.8))
            for c in spots:
                if wide / 2 + 0.2 < c < L - wide / 2 - 0.2 and abs(c - sd) > wide / 2 + 0.9:
                    path += s_bay(s, w, c - wide / 2, c + wide / 2, deep, 1, p.levels)
        s.coolers(w, nb)
        path.append((L, 0.0))
        if shop:
            _shopfront(s, w, nb, s.ys[1])
        else:
            look, tent = _vary(p, r, "door", ("posts", "hood", "arch")), r.random() < 0.35
            head = s.way_in(w, sd, 0.18, "light" if tent else look, p.door)
            P.steps(m, w, sd, 2.4, 0.36, 0.0, s.stone)
            P.course(m, w, s.ys[1] - 0.08, 0.2, 0.1, s.stone_trim)
            if tent:                                            # canvas out over the steps, right over the door
                P.awning(m, w, sd - 1.3, sd + 1.3, max(head + 0.42, 3.0), 1.5, r.choice(("kit_canvas", "kit_canvas_red", "kit_canvas_blue")), 0.45)
        _crown(s, [w.p(*q) for q in path], w, form, mat)
    for e in _fronts(s)[1 if f else 0:]:
        _crown(s, [e.w.p(0.0), e.w.p(e.w.L)], e.w, form, mat, main=False)
    if p.roof == "flat":
        s.flat_roof()
    else:
        _house_roof(s)


def _crown(s, path, w, form, mat, main=True):
    """The top of a front: a cornice, or a parapet with a raised middle."""
    p = s.p
    if p.roof != "flat":
        return
    if not main:                                    # on a side street: a flat band
        return w.L > 8.0 and P.ledge(s.m, w, mat, 0.0, w.L, s.top - 0.42, s.top + 0.03, 0.12, 0.03)
    if form != "parapet":
        return P.cornice(s.mesh, s.m, path, p.eave - 0.1, p.eave + 0.5, 0.5 if form == "bracket" else 0.34, form, mat, _ends(s) if w is s.lot.front.w else (True, True))
    top = p.eave + 0.75
    s.blank(w, s.top, top)
    w.quad(s.m, s.stone_trim, 0.0, w.L, top - 0.05, top + 0.12, 0.06)
    P.course(s.m, w, p.eave - 0.12, 0.22, 0.14, s.stone_trim)
    if w.L > 9:
        a, b = w.L / 2 - 1.8, w.L / 2 + 1.8
        s.blank(w, top, top + 0.7, a, b)
        w.box(s.m, s.stone_trim, a - 0.08, b + 0.08, top + 0.66, top + 0.84, 0.0, 0.06, "f")


SIGNS = ("blk_sign", "blk_sign_red", "blk_sign_blue", "blk_sign_green", "house_trim_ochre")      # fields of colour, never lettered


def _shopfront(s, w, nb, y1):
    """Over a painted shop storey: a blank sign band under a small cornice, piers, a glass door to every shop, here and
    there an awning."""
    r, m = s.r, s.m
    top, step = y1 - 0.05, w.L / nb
    a = 0
    while a < nb:                                   # shops of two to four bays, each its own colour
        n = min(nb - a, r.choice((2, 3, 4)))
        if nb - a - n == 1:
            n += 1
        x0, x1 = a * step, (a + n) * step
        w.box(m, r.choice(SIGNS), x0 + 0.15, x1 - 0.15, top - 0.72, top - 0.1, 0.0, 0.12, "fblr")
        w.box(m, s.stone_trim, x0, x0 + 0.24, 0.0, top - 0.05, 0.0, 0.14, "flr")
        at = (a + n // 2 + 0.5) * step
        if not s.far and step > 1.7 and all(abs(at - q) > h + 1.0 for q, h in s.rollers(w)):
            P.doorway(s.mesh, s.ctx, w, at, 0.02, "light", ("house_door_slate", "house_door_steel", "house_door_grey")[(G.h32(s.p.key) + a) % 3], "trim_metal", "glazed", "kit_steel",
                      wide=1.0, tall=min(2.12, top - 1.4), lamp=False, near=bool(s.close(w, at)))
        if r.random() < 0.55:
            P.awning(m, w, x0 + 0.3, x1 - 0.2, top - 0.75, 1.1, r.choice(("kit_canvas", "kit_canvas_red", "kit_canvas_blue")))
        a += n
    w.box(m, s.stone_trim, w.L - 0.24, w.L, 0.0, top - 0.05, 0.0, 0.14, "flr")
    w.box(m, s.stone_trim, 0.0, w.L, top - 0.1, top + 0.1, 0.0, 0.26, "fblr")


def shop(s):
    p, lot, r = s.p, s.lot, s.r
    _look(s)
    s.style, s.shingle = "shop", None
    s.top = p.eave + 0.12 if p.roof == "flat" else p.eave
    f = lot.front
    s.sides(but=(f,) if f else ())
    form = _vary(p, r, "crown", ("parapet", "dentil", "parapet", "plain"))
    for e in _fronts(s):
        nb = max(1, round(e.w.L / p.bay))
        if e is f:
            s.storeys(e.w, nb, e.street < LIGHT)
        _shopfront(s, e.w, nb, s.ys[1] if p.levels > 1 else p.eave - 0.05)
        _crown(s, [e.w.p(0.0), e.w.p(e.w.L)], e.w, form, s.stone_trim, main=e is f)
    if p.roof == "flat":
        s.flat_roof()
    else:
        _house_roof(s)


def mass(s):
    """A tall house, a step of a stepped one, a tower on another's roof: painted storeys over whatever stands before
    each wall, and a flat top. What nobody on this side of the river or in its street sees has no windows from afar."""
    p, lot, m, mesh = s.p, s.lot, s.m, s.mesh
    _look(s)
    s.style, s.shingle = "colonial", None
    if p.foot:
        s.base = p.foot + 0.1
        s.levels()
    s.top, f, under = p.eave, lot.front if not p.foot else None, False
    here = (min(max(p.x, -700.0), 1000.0), 0.0)     # the avenue, where it is nearest
    away = G.dist(here, (p.x, p.y)) or 1.0
    for e in lot.walls:
        w = e.w
        if w.L < 0.05:
            continue
        if not p.foot:
            s.party(e)
        if e.shut >= s.top - 0.05:
            continue
        foot = max(e.shut, s.base)
        under = under or p.foot and not e.shut
        nb = 0 if e.blind or w.L < 3.4 and not s.bends(e) else max(1, round(w.L / p.bay))
        street = e.faces and e.street < LIGHT
        seen = street or ((here[0] - p.x) * e.n[0] - p.y * e.n[1]) / away > -0.12
        first = next(k for k in range(p.levels) if s.ys[k + 1] > foot + 0.5 or k == p.levels - 1)
        door = (None if s.far else lot.sd) if e is f else s.entrances(e, w, nb) if nb and not e.shut else []
        if nb and (seen or e.seen):
            s.storeys(w, nb, e.faces, ks=range(first, p.levels), door=door, base=False)
        else:
            s.blank(w, foot or -0.25, s.top)
            if nb and not s.far and e.faces:
                s.storeys(w, nb, False, ks=range(first, p.levels), m=m, o=0.01, base=False)
        if e is f and not s.far:
            s.way_in(w, lot.sd, 0.02, "hood", p.door)
        elif e is not f:
            s.enter(w, door)
        if nb and street and not s.far:
            P.ledge(m, w, s.stone_trim, 0.0, w.L, s.top - 0.42, s.top + 0.03, 0.12, 0.03)
    s.flat_roof(s.top)
    if under:                                       # it hangs over what it stands on
        mesh.flat("roof_dark", [p.drawn], s.base, False)
    s.out.volumes = [(p.mass, p.foot, p.eave)]


def plain(s):
    """Halls, offices, workshops, car parks, tall blocks: their storeys and a clean top."""
    p, lot, r, m = s.p, s.lot, s.r, s.m
    _look(s)
    s.style, s.shingle = "colonial", None
    s.top = p.eave + (0.12 if p.roof == "flat" else 0.0)
    f = lot.front
    s.sides(but=(f,) if f else ())
    if f:
        nb = max(1, round(f.w.L / p.bay))
        open_ = s.band(0) in (G.B_GARAGE, G.B_GLASS, G.B_SHOP)
        s.storeys(f.w, nb, f.street < LIGHT, door=None if open_ else lot.sd)
        if not open_ or s.band(0) == G.B_GLASS:
            s.way_in(f.w, lot.sd, 0.02, "plain" if p.sort == "works" else r.choice(("posts", "hood")), p.door)
        if p.sort in ("tower", "work", "hall"):
            P.course(m, f.w, s.ys[1] - 0.08, 0.2, 0.08, s.stone_trim)
    for e in _fronts(s) if p.sort != "works" else ():
        _crown(s, [e.w.p(0.0), e.w.p(e.w.L)], e.w, "parapet" if e.w.L < 9 or p.sort == "decks" else "plain", s.stone_trim, main=e is f)
    if p.roof == "flat":
        s.flat_roof()
    else:
        _house_roof(s)
