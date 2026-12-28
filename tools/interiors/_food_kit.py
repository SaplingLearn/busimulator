"""Laying out a restaurant by hand (food_east.py): rooms with their finishes, counters end to end with stools before
them, tables with what is eaten on them, lamps in rows, a kitchen and a washroom behind. Everything goes through Dress,
so nothing is placed where the checks would refuse it."""
import math

from . import _sets
from ._dress import Dress, rot
from ._facade import Window
from ._materials import M
from ._plans import Plan

MATERIALS = {
    "east_boards_ash": M("#C6B08C", "boards", 0.12, 0.06, 0.18), "east_boards_dark": M("#5E4636", "boards", 0.12, 0.10, 0.2), "east_boards_red": M("#8E5A3C", "boards", 0.09, 0.10, 0.2),
    "east_tile_slate": M("#4A4E50", "tile", 0.3, 0.05, 0.2), "east_tile_hex": M("#DEDCD2", "tile", 0.06, 0.05, 0.35), "east_tile_cream": M("#D9CFB8", "tile", 0.3, 0.05, 0.25),
    "east_tile_terra": M("#B0694A", "tile", 0.25, 0.10, 0.12), "east_tile_quarry": M("#8A4B38", "tile", 0.15, 0.06, 0.15), "east_tile_blue": M("#3F6E86", "tile_brick", 0.076, 0.08, 0.45),
    "east_tile_green": M("#35604C", "tile_brick", 0.076, 0.08, 0.45), "east_tile_red": M("#A8322C", "tile_brick", 0.076, 0.05, 0.45), "east_tile_white": M("#EDEBE4", "tile_brick", 0.076, 0.03, 0.45),
    "east_tile_teal": M("#5E9C98", "tile", 0.1, 0.07, 0.45), "east_check_red": M("#B98A7E", "checker", 0.3, 0.55, 0.3), "east_check_black": M("#A6A39B", "checker", 0.3, 0.8, 0.35),
    "east_check_yellow": M("#D8C79A", "checker", 0.3, 0.3, 0.3), "east_concrete": M("#9C9891", "concrete", gloss=0.3), "east_brick": M("#96533F", "brick"), "east_brick_black": M("#3A3836", "brick"),
    "east_slats": M("#B98C5C", "boards", 0.05, 0.16, 0.12), "east_slats_dark": M("#5A3E2C", "boards", 0.05, 0.16, 0.15), "east_tin": M("#E6DDC8", "grid", 0.6, 0.0, 0.2), "east_black": M("#2E2D2D", "plaster"),
}


def fin(floor, wall, ceil="ceiling_white", trim="trim_dark", dado=None, walls=None, crown=None, **more):
    """The finishes of a sales room, as options of I.room; it is lit all day."""
    return dict(floor_mat=floor, wall_mat=wall, ceil_mat=ceil, skirting=trim, window_trim=trim, dado=dado, walls=walls, crown=crown, lamps="always", **more)


KITCHEN = fin("east_tile_quarry", "east_tile_white", "ceiling_grid", "steel")
WASH = fin("east_tile_slate", "east_tile_white", "ceiling_white", "trim_grey")


class Guests(Dress):
    """Dress, but what hangs on a wall keeps 3 mm away from it: exactly on it, a piece counts as outside the room by chance."""

    def wall(self, part, where="mid", walls=None, gap=0.0, **k):
        return super().wall(part, where, walls, gap=max(gap, 0.003), **k)


class House(Plan):
    """A Plan whose rooms are furnished with Guests."""

    def dress(self):
        for r, what, a, kw, like, look in self.jobs:
            what(Guests(self.I, r, self.b.rng(like or r.name), look or self.fin.look), *a, **kw)
        self.jobs = []


# ---- pieces -----------------------------------------------------------------------------------------------------

def run(D, parts, u, v, a, after=(), **tints):
    """Counters end to end; the guests' side looks to a, the next one stands to the right of the last as they look.
    after: [the piece that the first one stands beside], instead of a place."""
    out = []
    for part in parts:
        last = out[-1] if out else after[-1] if after else None
        if last:
            q = D.at(last, part, D.box(last["part"])[1] - D.box(part)[0] + 0.001, 0, **_t(D, part, tints))
        else:
            q = D.spot(part, u, v, a, **_t(D, part, tints))
        if not q:
            break
        out.append(q)
    return out


def _t(D, part, t):
    """Only as many colours as the part takes."""
    n = len(D.I.kit.get(part).tints)
    return {k: v for k, v in t.items() if k == "tint" and n > 0 or k == "tint2" and n > 1}


def stools(D, segs, part="stool_bar", z=0.62, xs=(-0.45, 0.45), **t):
    return [D.at(q, part, x, z, 180 + (7 if (i + k) % 3 == 0 else -5), **t) for i, q in enumerate(segs) for k, x in enumerate(xs)]


def chairs(D, t, part, spots, **tints):
    """Chairs at a table: spots are ("f" front, "b" back, "l" or "r" side, metres off the middle of that side)."""
    if not t:
        return []
    x0, x1, _, _, z0, z1 = D.box(t["part"])
    b = D.box(part)
    g, out = b[5] + 0.03, []
    for side, at in spots:
        j = D.rng.uniform(0.0, 0.07)
        x, z, a = {"f": (at, z1 + g + j, 180), "b": (at, z0 - g - j, 0), "l": (x0 - g - j, at, 90), "r": (x1 + g + j, at, -90)}[side]
        out.append(D.at(t, part, x, z, a + D.rng.uniform(-4, 4), **_t(D, part, tints)))
    return out


SPOTS = {2: (("f", 0), ("b", 0)), 3: (("f", 0), ("b", 0), ("l", 0)), 4: (("f", 0), ("b", 0), ("l", 0), ("r", 0)), "4long": (("f", -0.3), ("f", 0.3), ("b", -0.3), ("b", 0.3)), "side": (("l", 0), ("r", 0))}


def table(D, part, u, v, a, chair, n, things=(), **t):
    """A table with chairs (n: a number, or a name of SPOTS); things: (part, how far to the right, how far to the front, turn).
    Colours that start with _ are the table's, the others the chairs'."""
    q = D.spot(part, u, v, a, **_t(D, part, {k[1:]: w for k, w in t.items() if k.startswith("_")}))
    if q and chair:
        chairs(D, q, chair, SPOTS[n], **{k: w for k, w in t.items() if not k.startswith("_")})
    for p in things:
        D.on(q, *p, **({"top": HIGH[part]} if part in HIGH else {}))
    return q


HIGH = {"east_table_steel": 0.74, "east_table_low": 0.452}


def booths(D, us_vs, a, things=(), **t):
    """Booths at given places (the middle of their back), looking to a; things as for a table, on every booth in turn."""
    out = []
    for i, (u, v) in enumerate(us_vs):
        q = D.spot("booth", u, v, a, **t)
        out.append(q)
        for p in (things[i % len(things)] if things else ()):
            D.on(q, *p[:4], top=0.755, **(p[4] if len(p) > 4 else {}))
    return out


def lamps(D, part, pts, tint=None, a=0):
    n = len(D.I.kit.get(part).tints)
    for u, v in pts:
        if D.r.holds((u, v)):
            D.I.ceil_put(D.r, part, u, v, a, **({"tint": tint} if tint and n else {}))


def line(a, b, n):
    """n points from a to b."""
    return [(a[0] + (b[0] - a[0]) * i / max(1, n - 1), a[1] + (b[1] - a[1]) * i / max(1, n - 1)) for i in range(n)]


def behind(D, side, parts, front=0.55, step=None):
    """Kitchen things along one wall, end to end from its right as one looks at it: (part or (part, things on it), hung over it)."""
    out, e = [], (D.side(side) if isinstance(side, str) else [side])
    e = max(e, key=lambda e: D.r.edge(e)[2])
    L = D.r.edge(e)[2]
    t = 0.12
    for p in parts:
        p, things, over = p if isinstance(p, tuple) else (p, (), None)
        x0, x1 = D.box(p)[:2]
        w = x1 - x0
        q = None
        while not q and t + w < L - 0.05:
            q = D.wall(p, t + w / 2, e, front=front, step=0.02)
            t = q["behind"][1] + w / 2 + 0.04 if q else t + 0.15
        if q:
            out.append(q)
            for s in things:
                D.on(q, *s)
            if over:
                _sets.above(D, q, over)
    return out


def ends(D, hooks=("left", "front"), exit_=True):
    """What every such room has: a way out with its sign, an extinguisher, a switch, an alarm. Then the way through is kept free."""
    if exit_:
        for e, t0, t1, o in D.doors[:1]:
            for t in ((t0 + t1) / 2, t1 + 0.45, t0 - 0.45):
                if D.wall("exit_wall", t, e, front=0, y=0.32 if D.r.h > 2.9 else 0.12, step=0.05):
                    break
    D.wall("extinguisher", "corner", front=0, step=0.3)
    D.wall("alarm_pull", "any", front=0, step=0.3)
    if hooks:
        D.wall("coat_hooks", "any", [e for s in hooks for e in D.side(s)], front=0.2, tint="wood", step=0.3)
    D.switches()
    return D.finish()


# ---- behind the shop ------------------------------------------------------------------------------------------------

def kitchen(D, *first):
    """The kitchen of a restaurant along its walls, a steel table in the middle. first: what this one has before all others."""
    walls = D.walls(blank=True)
    things = {"range_restaurant": ("flats_pots", 0, 0.38), "table_prep": ("trays", 0.3, 0.3), "east_griddle": None}
    for i, p in enumerate((*first, "range_restaurant", "sink_commercial", "fridge_reach", "table_prep", "dishwasher_pass", "rack_dishes", "shelf_stock", "fridge_reach")):
        q = D.wall(p, "mid" if i == 0 else "any", walls, front=0.7, step=0.2)
        if q and p in ("range_restaurant", "fryer", "east_griddle", "east_wok", "oven_pizza"):
            _sets.above(D, q, "hood_kitchen") if p != "oven_pizza" else None
        if q and things.get(p):
            D.on(q, *things[p], top=0.94 if p == "range_restaurant" else 0.9)
    m = D.middle(1.8, 0.8, (0, 90), 0.75)
    t = D.spot("table_prep", *m) if m else None
    D.on(t, "trays", 0.4, 0, top=0.9), D.on(t, "flats_bowls", -0.4, 0, top=0.9)
    for p in ("mop_bucket", "bin_swing", "broom_set", "extinguisher"):
        D.wall(p, "any", front=0, step=0.3)
    D.lamp("strip_light_long" if D.r.area > 14 else "strip_light", spacing=2.8)
    D.switches()
    return D.finish()


def washroom(D):
    """One room for one guest: a wide door, a basin with a mirror, a rail."""
    return _sets.washroom(D, 1)


def store(D):
    """Shelves of tins, boxes, a freezer."""
    for p in ("shelf_stock", "shelf_stock", "fridge_reach", "freezer_chest", "box_carton", "box_carton", "stepladder", "broom_set", "mop_bucket"):
        D.wall(p, "any", front=0.5 if "shelf" in p or "fr" in p[:3] else 0.0, step=0.2)
    D.lamp("strip_light", spacing=2.8)
    D.switches()
    return D.finish()


# ---- the glass of a front ---------------------------------------------------------------------------------------------

def glass_over(b, foot=0.75, door_foot=0.45):
    """Panes that the outside keeps as whole openings, though stone fills their lowest part (its foot is recorded on the ground)
    and a door stands in some: as the glass one really sees through, over the stone, beside the door and over it."""
    out, n = [], 200000
    for w in b.windows:
        door = next((q for q in b.doors if w.storey == 0 and math.dist((q.u, q.v), (w.u, w.v)) < w.w / 2 and abs((q.facing - w.facing + 180) % 360 - 180) < 20), None)
        if not door and (w.y0 > 0.05 or w.y1 < 2.6):
            out.append(w)
            continue
        f, h, low = math.radians(w.facing), w.w / 2, foot if w.y0 < 0.05 else w.y0
        d = (math.cos(f), math.sin(f))
        cut = lambda s0, s1, y0, y1: out.append(Window(n + len(out), w.u + d[0] * (s0 + s1) / 2, w.v + d[1] * (s0 + s1) / 2, s1 - s0, y0, y1, w.facing, w.kind, w.storey))
        if not door:
            cut(-h, h, low, w.y1)
            continue
        c, top = (door.u - w.u) * d[0] + (door.v - w.v) * d[1], door.y + door.h + 0.12
        if w.y1 - top > 0.25:
            cut(-h, h, top, w.y1)
        for s0, s1 in ((-h, c - door.w / 2 - 0.12), (c + door.w / 2 + 0.12, h)):
            if s1 - s0 > 0.3:
                cut(s0, s1, min(low, door_foot), min(top - 0.1, w.y1))
    b.windows[:] = out
