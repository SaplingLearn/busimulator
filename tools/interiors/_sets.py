"""Whole rooms furnished by rule: living(D), bedroom(D), kitchen(D), office(D, 3), ... D is a Dress.

Every set puts the big things first, then what stands on and round them, then lamps, curtains and the
fittings, and ends with D.finish(). Colours come from D.look (LOOK below gives the names and defaults);
D.rng decides between equal things, so two rooms with the same set differ.
"""
import math

from ._builder import area as ring_area, rot_of
from ._dress import rot

LOOK = {
    "wood": "#8A5F3C", "wood2": "#6B4630", "cloth": "#5E6E7A", "cloth2": "#A5714B", "accent": "#A5392B", "rug": "#7A2230", "rug2": "#27345C", "metal": "#8F7A4E", "frame": "#5A3A22",
    "radiator": "#E4DFD2", "curtain": "#C9BBA0", "cover": "#5B7286", "cover2": "#B9A88C", "unit": "#E9E6DC", "top": "#5C5A56", "shade": "#EADFC4", "pot": "#A86A4A", "steel": "#8C9196", "leather": "#6E4A30",
    # which parts and habits
    "sofa": "sofa_3", "armchair": "armchair_club", "chair": "chair_dining", "table": "table_dining", "ceiling": "pendant_dome", "curtains": "long", "books": 2, "plants": 1, "mess": 1, "extras": (),
}


def _some(D, k):
    return D.rng.random() < k


def above(D, p, part, y=0.0, tint=None):
    """Hung on the wall over (behind) a piece that stands against it."""
    return D.wall(part, p["behind"][1], p["behind"][0], y=y, front=0, tint=tint, step=0.05) if p and "behind" in p else None


def fittings(D, curtains=None, radiators=True, pictures=1, switch=True):
    if radiators:
        D.radiators()
    D.curtains(D.look["curtains"] if curtains is None else curtains)
    if switch:
        D.switches()
    if pictures:                                            # more of them on the long walls of a big room
        D.pictures(pictures + min(4, int(D.r.area / 20)))


def seats(D, t, chair, n=None, gap=None, tint=None, tint2=None, ends=True):
    """Chairs round a table that is already placed."""
    if not t:
        return []
    x0, x1, _, _, z0, z1 = D.box(t["part"])
    W, H = x1 - x0, z1 - z0
    b = D.box(chair)
    gap = b[5] - 0.015 if gap is None else gap
    out = []
    if "round" in t["part"] or t["part"] == "table_cafe":
        n = n or 4
        k0 = D.rng.random() * 8                             # (a table counts as the square round it, whose corners pushed most chairs away)
        for k in range(n):
            a = math.radians(k0 + 360 * k / n)
            c, d = sorted((abs(math.sin(a)), abs(math.cos(a))))
            q = W / 2 / d + 0.26 * c + gap + 0.03
            out.append(D.at(t, chair, q * math.sin(a), q * math.cos(a), math.degrees(a) + 180 + D.rng.uniform(-8, 8), tint=tint, tint2=tint2))
        return out
    m = max(1, int((W - 0.1) / 0.6))
    side = [(-W / 2 + W * (i + 0.5) / m, s) for s in (1, -1) for i in range(m)]
    spots = [(x, s * (H / 2 + gap), 180 if s > 0 else 0) for x, s in side]
    if ends:
        spots += [(s * (W / 2 + gap), 0, -90 if s > 0 else 90) for s in (1, -1)]
    for x, z, a in spots[:n] if n else spots:
        j = D.rng.uniform(-0.03, 0.05)
        out.append(D.at(t, chair, x + (j if abs(a) == 90 else 0) * (1 if x > 0 else -1), z + (0 if abs(a) == 90 else j * (1 if z > 0 else -1)), a + D.rng.uniform(-5, 5), tint=tint, tint2=tint2))
    return out


def fireplace(D, part="fireplace_wood", tint=None, walls=None):
    """A chimneypiece with things on the shelf and a mirror or picture over it."""
    walls = walls if walls is not None else ([*D.side(D.party)] if D.party else []) + D.walls(blank=True)
    f = D.wall(part, "mid", walls, front=0.8, tint=tint)
    if not f:
        return None
    kinds = ["photo_frames", "candle_jar", "plant_table", "flowers", "books_pile"]
    D.rng.shuffle(kinds)
    D.on(f, kinds[0], -0.5, 0.18)
    D.on(f, kinds[1], 0.5, 0.18)
    if D.r.h > 2.7:
        above(D, f, D.rng.choice(("mirror_wall", "picture_landscape", "mirror_wall")), y=0.27, tint="frame")
    return f


def shelves(D, n, part=None, walls=None, front=0.5):
    parts = (part,) if part else ("bookcase_tall", "bookcase_wide")
    p = D.rng.choice(parts)
    out = []
    for i in range(n):
        q = D.beside(out[-1], p, 1, tint="wood") if out and out[-1] else None
        out.append(q or D.wall(p, "corner" if i % 2 == 0 else "any", walls, front=front, tint="wood", blank=True))
    return out


def plant(D, n=1, front=0):
    for _ in range(n):
        D.wall(D.rng.choice(("plant_floor", "plant_floor", "plant_snake", "plant_palm")), "corner", front=front, tint="pot")


def living(D, fire=None, walls=None, tv=None, desk=False, piano=None):
    """Sofa and chairs round a low table, looking at the fire or a screen."""
    L, r = D.look, D.r
    small = r.area < 13
    f = fireplace(D, *(fire if isinstance(fire, tuple) else (fire,)), walls=walls) if fire else None
    tv = tv if tv is not None else (not f and _some(D, 0.7))
    if tv and not f:
        f = D.wall("tv_bench", "mid", D.walls(blank=True), front=0.9, tint="wood")
        if f:
            D.on(f, "tv_table" if "tv_table" in D.I.kit.parts else "monitor", 0, 0.2)
            D.on(f, "plant_table", 0.6, 0.2, tint="pot")
    if piano:
        p = D.wall(piano, "mid", D.walls(blank=True), front=0.8, tint="wood2")
        D.at(p, "piano_bench", 0, 0.85, tint="leather") if p else None
    sofas = (L["sofa"], "sofa_2") if not small else ("sofa_2",)
    s = None
    walls_ = D.walls(far=f) if f else D.walls()
    if f:
        walls_ = [e for e in walls_ if e != f["behind"][0]]
    for part in sofas:
        s = D.wall(part, "mid" if not f else "any", walls_, front=0.85, gap=0.03, tint="cloth")
        if s:
            break
        if f:
            s = D.at(f, part, 0, 2.9, 180, tint="cloth") or D.at(f, part, 0.4, 2.6, 180, tint="cloth")
            if s:
                break
    if s:
        half = D.box(s["part"])[1]
        big = r.area > 22
        D.at(s, "rug_large" if big else "rug_border", 0, 1.25, tint="rug", tint2="rug2")
        t = D.at(s, D.rng.choice(("table_coffee", "table_coffee", "table_coffee_glass")), 0, 1.02, tint="wood") or D.at(s, "table_side", 0, 0.8, tint="wood")
        tiny = t and t["part"] == "table_side"               # (a round top of 0.24 m: room for two small things)
        for k in range(2 + L["mess"]):
            what, turn = D.rng.choice(("books_pile", "mug", "books_open", "candle_jar", "fruit_bowl", "papers", "flowers")), D.rng.uniform(0, 360)
            if not tiny:
                D.on(t, what, (-0.3, 0.28, 0.0)[k % 3], (0.05, -0.08, 0.1)[k % 3], turn)
            elif k < 2:
                D.on(t, ("candle_jar", "mug")[k], (-0.1, 0.1)[k], (0.05, -0.06)[k], turn)
        if L["sofa"] != "sofa_modern":
            D.on(s, "pillow", -half + 0.32, 0.05, 0, 0.5, "accent")
            D.on(s, "pillow", half - 0.34, 0.03, 0, 0.5, "cloth2")
        for k, sgn in enumerate(D.rng.sample((1, -1), 2)):
            if k == 1 and r.area < 16:
                break
            x = half + 0.30
            for dx, dz, a in ((x, 1.15, -75), (x - 0.15, 1.9, -130), (0.75, 2.25, 180)):
                if D.at(s, L["armchair"], sgn * dx, dz, sgn * a if a != 180 else 180 - 12 * sgn, tint="cloth2", tint2="wood"):
                    break
        side = 1 if _some(D, 0.5) else -1
        q = D.beside(s, "table_side", side, tint="wood") or D.beside(s, "table_side", -side, tint="wood")
        D.on(q, "lamp_table", tint="pot", tint2="shade")
        if not q or r.area > 18:
            D.wall(D.rng.choice(("lamp_floor", "lamp_floor", "lamp_arc")), "corner", front=0, tint="shade")
    else:
        for _ in range(2):
            D.wall(L["armchair"], "any", front=0.4, tint="cloth2", tint2="wood")
    if desk:
        study_corner(D)
    shelves(D, L["books"])
    extras(D)
    plant(D, L["plants"])
    if r.area > 16:
        D.wall(D.rng.choice(("table_console", "cabinet_glass", "chest_drawers", "credenza")), "any", front=0.5, tint="wood")
    D.lamp(L["ceiling"], n=2 if r.area > 26 else 1)
    fittings(D, pictures=1 + (r.area > 15) + (r.area > 24))
    return D.finish()


def kitchen_wall(D):
    """Units along one wall of a living room."""
    return D.wall("kitchen_run_small", "corner", D.walls(blank=True), front=0.8, tint="unit", tint2="top") or D.wall("kitchenette", "corner", D.walls(blank=True), front=0.7, tint="unit", tint2="top")


def kitchen_living(D):
    """Living room, kitchen and table in one."""
    kitchen_wall(D)
    m = D.middle(1.12, 1.12, margin=0.55)
    t = D.spot("table_round", *m, tint="wood") if m and D.r.area > 14 else None
    seats(D, t, D.look["chair"], 3, tint="cloth2" if D.look["chair"] == "chair_dining" else "wood", tint2="wood")
    D.on(t, "fruit_bowl") if t else None
    return living(D, tv=True)


def classroom(D):
    """Rows of tablet chairs before a board."""
    r = D.r
    walls = D.walls(blank=True)
    w = D.wall("blackboard" if D.rng.random() < 0.6 else "whiteboard_large", "mid", walls, front=0) or D.wall("whiteboard", "mid", walls, front=0)
    f = w["behind"][0] if w else walls[0]
    a, _, L, d, n = r.edge(f)
    D.wall("lectern", "corner", f, front=0.2, gap=0.9, tint="wood")
    D.wall("desk_teacher", "end", f, gap=0.9, front=0.4, tint="wood") if L > 5 else None
    depth = max((p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] for p in r.ring)
    turn = rot_of((-n[0], -n[1]))
    z, left = 2.9, 66                                       # so many seats at most; wider apart in a big room
    far = min(1.4, max(1.0, math.sqrt(int((L - 1.7) / 0.78) * max(0, depth - 3.5) / 1.05 / left)))
    while z < depth - 0.6 and left > 0:
        m = min(left, int((L - 1.7) / (0.78 * far)))
        left -= m
        for i in range(m):
            t = L / 2 + (i - (m - 1) / 2) * 0.78 * far
            D.spot("chair_tablet", a[0] + d[0] * t + n[0] * z, a[1] + d[1] * t + n[1] * z, turn, tint="cloth")
        z += 1.05 * far
    D.wall("clock_wall", "any", front=0, tint="frame")
    D.wall("noticeboard_large", "any", D.walls(blank=True), front=0, tint="wood")
    D.wall("bookcase_low", "any", front=0.4, tint="wood")
    D.wall("coat_hooks", "any", D.walls(blank=True), front=0.2, tint="wood")
    D.wall("bin_waste", "corner", front=0)
    D.lamp("troffer" if r.h < 2.9 else "pendant_school", spacing=2.8)
    fittings(D, curtains="slats", pictures=1)
    return D.finish()


def studio(D, fire=None, kitchen=False):
    """One room to live and sleep in."""
    kitchen_wall(D) if kitchen else None
    fireplace(D, *(fire if isinstance(fire, tuple) else (fire,))) if fire else None
    b = None
    for turn in (90, -90, 0):
        b = b or D.wall("bed_twin", "corner", D.walls(blank=True), turn=turn, front=0.5, tint="cover", tint2="wood")
    D.on(b, "pillow", 0.2, -0.6, 8, 0.62, "accent")
    s = D.wall("sofa_2", "any", front=0.8, tint="cloth")
    if s:
        D.at(s, "rug_border", 0, 1.1, tint="rug", tint2="rug2")
        t = D.at(s, "table_coffee", 0, 0.95, tint="wood")
        D.on(t, "books_pile", 0.25, 0) if t else None
        D.on(t, "mug", -0.25, 0.08) if t else None
    study_corner(D)
    D.wall("wardrobe", "corner", D.walls(blank=True), front=0.6, tint="wood")
    m = D.middle(0.75, 0.75, margin=0.55)
    t = D.spot("table_cafe", *m, tint="wood") if m else None
    seats(D, t, "chair_windsor", 2, tint="wood")
    D.on(t, "flowers") if t else None
    D.wall("chest_drawers", "any", front=0.45, tint="wood")
    shelves(D, 1)
    extras(D)
    plant(D)
    D.lamp(D.look["ceiling"], n=1 if D.r.area < 22 else 2)
    D.wall("lamp_floor", "corner", front=0, tint="shade")
    fittings(D, pictures=2)
    return D.finish()


def extras(D):
    """The things that make one household unlike the next: names in look["extras"]."""
    for x in D.look["extras"]:
        if D.r.area < 9 and x in ("piano_upright", "clock_tall", "easel"):
            continue
        if x in ("easel", "guitar", "music_stand", "globe", "drum_kit", "plant_palm", "lamp_arc", "backpack", "suitcase", "ironing_board", "trunk", "fan_floor", "box_carton"):
            D.wall(x, "corner", front=0.1)
        else:
            D.wall(x, "any", front=0.6, tint="wood")


def study_corner(D):
    d = D.wall(D.rng.choice(("desk_writing", "desk_writing", "desk_office")), "mid", front=0.9, tint="wood")
    if d:
        D.at(d, "chair_task", 0.05, 0.68, 180 + D.rng.uniform(-25, 25), tint="cloth")
        D.on(d, D.rng.choice(("lamp_banker", "lamp_desk")), 0.5, -0.12, 180)
        D.on(d, D.rng.choice(("computer_set", "laptop", "laptop")), -0.05, -0.02)
        D.on(d, "papers", -0.48, 0.08, 20)
    return d


def study(D):
    study_corner(D)
    shelves(D, D.look["books"] + 1)
    D.wall(D.look["armchair"], "corner", front=0.2, tint="cloth2", tint2="wood")
    m = D.middle(2.5, 1.6)
    if m:
        D.spot("rug_border", *m, tint="rug", tint2="rug2")
    D.wall("globe", "corner", front=0, tint="wood") if _some(D, 0.4) else None
    extras(D)
    plant(D)
    more(D, "soft", "talk")
    D.lamp(D.look["ceiling"], n=1)
    fittings(D, pictures=2)
    return D.finish()


def dining(D, size=None, fire=None):
    L, r = D.look, D.r
    if fire:
        fireplace(D, *(fire if isinstance(fire, tuple) else (fire,)))
    table_and_chairs(D, size)
    s = D.wall(D.rng.choice(("credenza", "cabinet_glass", "cabinet_glass")), "mid", front=0.4, tint="wood")
    if s and s["part"] == "credenza":
        D.on(s, "flowers", 0.45, 0.24)
        D.on(s, "lamp_table", -0.5, 0.24, tint="pot", tint2="shade")
    D.wall("chest_drawers", "any", front=0.4, tint="wood") if r.area > 14 else None
    extras(D) if r.area > 14 else None
    plant(D)
    fittings(D, pictures=2)
    return D.finish()


def table_and_chairs(D, size=None, lamp=True, rug=True):
    """A table in the middle of the free floor with what is on it, chairs, a rug under it and a lamp over it."""
    L, r = D.look, D.r
    for part in ((size,) if size else ()) + ("table_dining_large", "table_dining", "table_round", "table_cafe"):
        if part == "table_dining_large" and size != part and r.area < 17:
            continue
        b = D.box(part)
        w, d = b[1] - b[0], b[5] - b[4]
        long = r.rect[2] - r.rect[0] < r.rect[3] - r.rect[1]
        m = D.middle(w, d, (90, 0) if long else (0, 90), 0.62)
        if not m:
            continue
        t = D.spot(part, *m, tint="wood")
        if not t:
            continue
        if rug and r.area > 14 and part != "table_cafe":
            D.at(t, "rug_large" if part == "table_dining_large" and r.area > 20 else "rug_border" if part != "table_round" else "rug_round", 0, 0, tint="rug", tint2="rug2")
        seats(D, t, L["chair"], None if part != "table_cafe" else 2, tint="cloth2" if L["chair"] in ("chair_dining",) else "wood", tint2="wood")
        x = w / 2 - 0.3
        set_ = _some(D, 0.45)
        if set_ and part in ("table_dining", "table_dining_large"):
            for k in range(2 if part == "table_dining" else 3):
                X = (-w / 2) + w * (k + 0.5) / (2 if part == "table_dining" else 3)
                D.on(t, "place_setting", X, d / 2 - 0.2, 0, tint="accent")
                D.on(t, "place_setting", X, -d / 2 + 0.2, 180, tint="accent")
            D.on(t, D.rng.choice(("flowers", "fruit_bowl", "candle_jar")))
        else:
            D.on(t, D.rng.choice(("flowers", "fruit_bowl", "plant_table")), 0.05, 0)
            for _ in range(D.look["mess"]):
                D.on(t, D.rng.choice(("mug", "papers", "books_pile", "laptop", "books_open")), D.rng.uniform(-x, x), D.rng.uniform(-0.15, 0.15), D.rng.uniform(-40, 40))
        if lamp:
            lp = L["ceiling"]
            D.I.ceil_put(r, lp, t["u"], t["v"], 0, 0.0, tint=D._c("metal")) if r.h + D.box(lp)[2] > 1.5 and r.holds((t["u"], t["v"])) and not any(a < t["u"] < c and x_ < t["v"] < y for a, x_, c, y in r.ceil_voids) else D.lamp(lp, n=1)
        return t
    if lamp:
        D.lamp(L["ceiling"], n=1)
    return None


def kitchen(D, table=True, small=False):
    """Units along the longest blank wall, more opposite, a table or an island."""
    L, r, big = D.look, D.r, D.r.area > 11 and not small
    run = None
    for part in (("kitchen_run", "kitchen_run_small") if big or max(r.edge(e)[2] for e in range(len(r.ring))) > 3.7 else ("kitchen_run_small",)):
        run = D.wall(part, "corner", D.walls(blank=True), front=0.85, tint="unit", tint2="top")
        if run:
            break
    if run:
        side = [e for e in D.walls() if e != run["behind"][0]]
        a, q = D.wall("unit_base", "corner", side, front=0.7, tint="unit", tint2="top"), None
        for part in ("unit_drawers", "unit_base"):
            q = D.beside(a, part, 1, tint="unit", tint2="top", gap=0.0) or D.beside(a, part, -1, tint="unit", tint2="top", gap=0.0)
        D.on(a, D.rng.choice(("kettle", "toaster", "coffee_maker", "microwave")), 0, 0.3)
        D.on(q, D.rng.choice(("fruit_bowl", "dish_drainer", "plant_table")), 0, 0.3, 0) if q else None
    else:                                                   # no wall is long enough: single units, the sink under the window
        s = D.wall("unit_sink", "mid", front=0.6, tint="unit", tint2="top")
        for k, part in enumerate(("cooker", "unit_drawers", "unit_base")):
            q = (D.beside(s, part, 1 if k % 2 == 0 else -1, gap=0.0, **({"tint": "unit", "tint2": "top"} if part != "cooker" else {})) if s else None) or D.wall(part, "any", front=0.6, **({"tint": "unit", "tint2": "top"} if part != "cooker" else {}))
            if q and part != "cooker":
                D.on(q, D.rng.choice(("kettle", "toaster", "microwave", "coffee_maker")), 0, 0.3)
        D.wall(D.rng.choice(("fridge", "fridge_white")), "corner", front=0.6)
    if big and table:
        table_and_chairs(D, lamp=False, rug=_some(D, 0.3))
    elif big and r.area > 16:
        m = D.middle(1.9, 0.95, margin=0.8)
        if m:
            i = D.spot("kitchen_island", *m, tint="unit", tint2="top")
            D.on(i, "fruit_bowl")
            for x in (-0.5, 0.1, 0.65):
                D.at(i, "stool_counter", x, 0.72, 180, tint="leather")
    D.wall("bin_swing", "corner", front=0)
    D.wall("shelf_wall", "any", y=1.55, front=0, tint="wood")
    D.wall("clock_wall", "any", front=0, tint="frame") if _some(D, 0.6) else None
    plant(D) if r.area > 12 else None
    D.lamp("pendant_globe" if r.h > 2.7 else "flush_dome", n=2 if r.area > 13 else 1)
    fittings(D, curtains="cafe" if _some(D, 0.5) else "roller", pictures=int(r.area > 12))
    return D.finish()


def bath(D, kind=None):
    r, L = D.r, D.look
    kind = kind or ("tub" if r.area > 3.6 and _some(D, 0.75) else "shower")
    tub = None
    if kind == "tub":
        tub = D.wall("bath_tub", "corner", front=0.55, blank=True)
        if tub:
            D._put("bath_curtain", tub["u"], tub["v"], tub["rot"], tub["y"], "floor", None, "curtain", None, False)
    if not tub:
        D.wall("shower", "corner", front=0.5, blank=True) if r.area > 2.4 else None
    b = D.wall("vanity", "any", front=0.5, tint="wood", blank=True) if r.area > 4 and _some(D, 0.5) else None
    if not b:
        b = D.wall("basin_pedestal", "any", front=0.45) or D.wall("basin_wall", "any", front=0.4)
        above(D, b, "mirror_cabinet")
        above(D, b, "mirror_light", y=0.12) if r.h > 2.3 else None
    D.wall("wc", "any", front=0.45)
    D.wall("towel_rail", "any", front=0, tint="accent")
    if tub:
        D.at(tub, "doormat", 0, 1.15, tint="cover2")
    D.wall("laundry_basket" if _some(D, 0.5) else "bin_waste", "corner", front=0)
    D.wall("shelf_wall", "any", y=1.6, front=0, tint="wood") if _some(D, 0.4) else None
    D.lamp("flush_dome", n=1)
    fittings(D, curtains="roller", pictures=0)
    return D.finish()


def toilets(D, n=2):
    """Where people do not live (shops, restaurants, schools): basins and WC stalls."""
    return washroom(D, n, 0)


def washroom(D, n=2, showers=None):
    """Shared, in a house people live in: basins in a row, WC stalls, shower cabins (as many as stalls)."""
    showers = n if showers is None else showers
    D.wall("basins_pair" if D.r.area < 9 else "basins_row", "any", D.walls(blank=True), front=0.7)
    if D.r.area > 30:                                       # a large one: a second row of basins, a stall for every 5 m2
        D.wall("basins_row", "any", D.walls(blank=True), front=0.7)
        n = max(n, min(8, int(D.r.area / 5)))
    s = D.wall("wc_stall_end", "corner", front=0.6, tint="steel", blank=True)
    if s:
        D._put("wc", s["u"], s["v"], s["rot"], s["y"], "floor", None, None, None, False)
        for _ in range(n - 1):
            s = D.beside(s, "wc_stall", 1, gap=-0.02, tint="steel")
            if s:
                D._put("wc", s["u"], s["v"], s["rot"], s["y"], "floor", None, None, None, False)
    else:
        D.wall("wc", "any", front=0.45)
    for _ in range(showers):
        D.wall("shower", "corner", front=0.6, blank=True)
    D.wall("dispenser_towel", "any", front=0)
    D.wall("bin_swing", "corner", front=0)
    D.wall("towel_rail", "any", front=0, tint="accent") if showers else None
    D.lamp("flush_dome", n=1 if D.r.area < 8 else 2)
    fittings(D, curtains="roller", pictures=0)
    return D.finish()


def group(D, what, near):
    """One more group of furniture in a large room, as near to a point as there is place: "talk" a round table with chairs, "soft" a
    sofa and two chairs round a low table, "read" a table to read at, "stock" shelves back to back, "eat" a set table, "fold" a table for
    the washing with baskets, "bench" a work bench free in the room, "kept" what people keep under the house, "play" a music stand each."""
    r = D.r
    turn = (0, 90) if r.rect[2] - r.rect[0] > r.rect[3] - r.rect[1] else (90, 0)
    if what == "soft":
        m = D.middle(2.6, 2.9, turn, 0.3, near)
        if m:
            du, dv = rot((0, -0.95), m[2])
            p = D.spot("sofa_2", m[0] + du, m[1] + dv, m[2], tint="cloth", tint2="wood")
            t = D.at(p, "table_coffee", 0, 1.05, tint="wood")
            for s in (-1, 1) if t else ():
                D.at(p, "chair_lounge", s * 0.6, 2.05, 180 - 12 * s, tint="cloth2", tint2="wood")
            return bool(p)
    elif what == "stock":
        m = D.middle(1.4, 1.2, turn, 0.55, near)
        if m:
            for s in (-1, 1):
                du, dv = rot((0, 0.26 * s), m[2])
                D.spot("shelf_stock", m[0] + du, m[1] + dv, m[2] + (0 if s > 0 else 180))
            return True
    elif what == "read":
        m = D.middle(2.4, 1.2, turn, 0.6, near)
        t = D.spot("table_library", *m, tint="wood") if m else None
        seats(D, t, "chair_library", 4, tint="leather", tint2="wood", ends=False)
        return bool(t)
    elif what == "eat":
        m = D.middle(1.65, 0.92, turn, 0.66, near)
        t = D.spot("table_dining", *m, tint="wood") if m else None
        seats(D, t, D.look["chair"], tint="cloth2" if D.look["chair"] == "chair_dining" else "wood", tint2="wood")
        D.on(t, D.rng.choice(("fruit_bowl", "flowers", "mug")))
        return bool(t)
    elif what == "fold":
        m = D.middle(1.8, 0.9, turn, 0.75, near)
        t = D.spot("table_laundry", *m, tint="unit") if m else None
        D.on(t, "laundry_basket", 0.45, 0)
        D.at(t, "laundry_cart", 1.35, 0, 90, tint="unit") if t else None
        return bool(t)
    elif what == "bench":
        m = D.middle(1.8, 0.8, turn, 0.7, near)
        t = D.spot("workbench", *m, tint="wood") if m else None
        D.on(t, "box_carton_small", 0.55, 0)
        D.at(t, "stool_low", -0.3, 0.62, tint="wood")
        return bool(t)
    elif what == "kept":                                    # boxes, a trunk, a bicycle
        m = D.middle(1.9, 1.7, turn, 0.45, near)
        if m:
            for part, x, z, a in (("trunk", -0.45, -0.4, 0), ("box_carton", 0.45, -0.4, 8), ("box_carton", 0.5, 0.25, -12), ("suitcase", -0.5, 0.35, 90)):
                du, dv = rot((x, z), m[2])
                D.spot(part, m[0] + du, m[1] + dv, m[2] + a, tint="leather")
            return True
    elif what == "play":                                    # two who play together
        m = D.middle(2.1, 1.9, turn, 0.4, near)
        if m:
            for x in (-0.6, 0.6):
                du, dv = rot((x, -0.45), m[2])
                c = D.spot("chair_stack", m[0] + du, m[1] + dv, m[2] - 12 * (1 if x > 0 else -1), tint="cloth")
                D.at(c, "music_stand", 0, 0.85, 180)
            return True
    else:
        m = D.middle(1.15, 1.15, (0,), 0.65, near)
        t = D.spot("table_round", *m, tint="wood") if m else None
        seats(D, t, "chair_sled", 4, tint="cloth2")
        return bool(t)
    return False


def more(D, *groups, over=30, each=24, most=5, least=2.0):
    """A room much larger than one group of furniture needs gets others of its kind (group()), spread over its length; then, where a
    circle of bare floor of radius `least` is still left, one there."""
    r = D.r
    if r.area <= over:
        return
    n = min(most, math.ceil((r.area - over) / each))
    u0, v0, u1, v1 = r.rect
    W, H = u1 - u0, v1 - v0
    nu = max(1, min(n, round(math.sqrt(n * W / H))))
    nv = math.ceil(n / nu)

    def clear():
        w = D._ways()
        return None not in w and len(set(w)) <= 1
    if not clear():
        return
    for k in range(n):
        had = len(D.placed)
        group(D, groups[k % len(groups)], (u0 + W * (k % nu + 0.5) / nu, v0 + H * (k // nu + 0.5) / nv))
        if len(D.placed) > had and not clear():              # it would stand in somebody's way: then none of it
            for p in D.placed[had:][::-1]:
                D.drop(p)
    D.fill(lambda k, near: group(D, groups[(k + n) % len(groups)], near) or group(D, groups[(k + n + 1) % len(groups)], near), least, 2 + int(r.area / 25))


def bedroom(D, guest=False, fire=None):
    L, r = D.look, D.r
    if fire:
        fireplace(D, *(fire if isinstance(fire, tuple) else (fire,)))
    b = None
    for part in (("bed_queen", "bed_twin") if r.area > 9 and not guest else ("bed_twin",)):
        b = D.wall(part, "mid", D.walls(blank=True), front=0.5, tint="cover", tint2="wood") or D.wall(part, "corner", front=0.4, tint="cover", tint2="wood")
        if b:
            break
    if not b:
        b = D.wall("bed_twin", "corner", D.walls(blank=True), turn=90, front=0.5, tint="cover", tint2="wood") or D.wall("bed_twin", "corner", D.walls(blank=True), turn=-90, front=0.5, tint="cover", tint2="wood")
    if b:
        x = D.box(b["part"])[1]
        for s in (1, -1):
            n = D.at(b, "nightstand", s * (x + 0.28), -1.09, tint="wood")
            if n:
                D.on(n, "lamp_table", 0, 0.2, tint="pot", tint2="shade")
                D.on(n, D.rng.choice(("books_pile", "mug", "photo_frames")), 0.14 * s, 0.3, D.rng.uniform(0, 90)) if _some(D, 0.6) else None
        if D.at(b, "rug_large" if r.area > 15 else "rug_border", 0, 0.55, tint="rug", tint2="rug2") is None:
            D.at(b, "rug_plain", x + 0.6, 0.3, 90, tint="rug", tint2="rug2")
        D.on(b, "pillow", 0.3, -0.62, 8, 0.62, "accent")
        if r.area > 14 and _some(D, 0.5):
            D.at(b, D.rng.choice(("trunk", "ottoman")), 0, 1.45, tint="leather" if _some(D, 0.5) else "cloth2")
        above(D, b, "picture_landscape", tint="frame")
    D.wall("wardrobe", "corner", D.walls(blank=True), front=0.6, tint="wood")
    m = D.wall("dresser_mirror", "any", front=0.6, tint="wood", blank=True) or D.wall("chest_drawers", "any", front=0.5, tint="wood")
    if m:
        D.on(m, D.rng.choice(("photo_frames", "candle_jar", "books_pile")), 0.35, 0.2)
    if r.area > 12:
        D.wall(D.rng.choice((L["armchair"], "chair_windsor", "chair_lounge")), "corner", front=0.3, tint="cloth2", tint2="wood")
    if r.area > 17:
        study_corner(D)
    shelves(D, 1) if r.area > 13 and L["books"] > 1 else None
    if _some(D, 0.4 + 0.3 * L["mess"]):
        D.wall(D.rng.choice(("laundry_basket", "shoes", "backpack", "suitcase", "shoes")), "corner", front=0)
    plant(D) if r.area > 13 else None
    more(D, "soft", "talk", over=24)
    D.lamp("flush_dome" if r.h < 2.75 else L["ceiling"], n=1)
    fittings(D, pictures=1 + (r.area > 14))
    return D.finish()


def child(D):
    L = D.look
    b = D.wall("bed_twin", "corner", D.walls(blank=True), turn=D.rng.choice((90, -90)), front=0.5, tint="accent", tint2="wood") or D.wall("bed_twin", "mid", front=0.4, tint="accent", tint2="wood")
    m = D.middle(2.0, 2.0) or D.middle(1.3, 1.3)
    D.spot("rug_round", *m, tint="rug2", tint2="accent") if m else None
    c = D.wall("cubbies", "any", front=0.5, tint="wood")
    D.wall("bookcase_low", "any", front=0.4, tint="wood")
    d = D.wall("desk_dorm", "any", front=0.7, tint="wood")
    D.at(d, "chair_windsor", 0, 0.55, 180, tint="wood") if d else None
    D.wall("chest_drawers", "any", front=0.5, tint="wood")
    for _ in range(2):
        D.wall(D.rng.choice(("poster", "picture_abstract", "poster")), "any", front=0, tint="accent")
    D.wall("laundry_basket", "corner", front=0)
    more(D, "talk", "soft", over=24)
    D.lamp("flush_dome", n=1)
    fittings(D, curtains="short", pictures=0)
    return D.finish()


def dorm(D, n=2):
    """Students' room: a bed, a desk, a chest and a wardrobe each."""
    L, r = D.look, D.r
    covers = ["cover", "cover2", "accent", "cloth2"]
    D.rng.shuffle(covers)
    if n >= 3:
        D.wall("bed_bunk", "corner", D.walls(blank=True), turn=D.rng.choice((90, -90)), front=0.6, tint=covers[3], tint2="steel") and None
    beds = 0
    for k in range(n - (n >= 3) * 2 if n >= 3 else n):
        b = None
        for turn in D.rng.sample((90, -90), 2) + [0]:
            b = D.wall("bed_dorm", "corner", D.walls(), turn=turn, front=0.45, tint=covers[k % 3], tint2="wood")
            if b:
                break
        beds += bool(b)
        D.on(b, "pillow", 0.1, -0.5, 10, 0.86, "accent") if b and _some(D, 0.5) else None
    for k in range(n):
        d = D.wall("desk_dorm", "any", front=0.62, tint="wood", step=0.2)
        if d:
            D.at(d, "chair_ladder", D.rng.uniform(-0.1, 0.1), 0.52, 180 + D.rng.uniform(-20, 20), tint="cloth", tint2="wood")
            D.on(d, D.rng.choice(("laptop", "laptop", "books_open")), -0.12, 0.08)
            D.on(d, D.rng.choice(("lamp_desk", "mug", "bottle_water")), 0.36, 0.1, 30)
    for k in range(n):
        D.wall("wardrobe_dorm", "corner", front=0.55, tint="wood", blank=True)
        if r.area > 5.5 * n:
            q = D.wall("dresser" if r.area > 7 * n else "chest_drawers", "any", front=0.45, tint="wood")
            D.on(q, D.rng.choice(("microwave", "plant_table", "books_pile", "radio", "photo_frames")), 0.1, 0.24) if q else None
    m = D.middle(2.4, 1.7) or D.middle(1.6, 1.6)
    if m:
        D.spot(D.rng.choice(("rug_plain", "rug_round", "rug_plain")), *m, tint="rug2", tint2="accent")
    D.wall("fridge_mini", "any", front=0.4) if _some(D, 0.7) else None
    for _ in range(n + 1):
        D.wall("poster", "any", front=0, tint=D.rng.choice(("accent", "cloth", "rug2", "cloth2")), step=0.3)
    D.wall("mirror_full", "any", front=0, tint="frame")
    for _ in range(1 + n // 2):
        D.wall(D.rng.choice(("backpack", "shoes", "laundry_basket", "guitar", "bin_waste", "umbrella", "fan_floor")), "any", front=0)
    D.lamp("flush_dome", n=1 if r.area < 17 else 2)
    fittings(D, curtains=L["curtains"] if L["curtains"] in ("roller", "slats") else "roller", pictures=0)
    return D.finish()


def common(D, fire=None, piano=False):
    """A house's shared sitting room."""
    L = D.look
    r = D.r
    if fire:
        fireplace(D, *(fire if isinstance(fire, tuple) else (fire,)))
    if piano:
        p = D.wall("piano_upright", "mid", D.walls(blank=True), front=0.8, tint="wood2")
        D.at(p, "piano_bench", 0, 0.85, tint="leather") if p else None
    D.wall("noticeboard_large" if r.area > 18 else "noticeboard", "any", front=0, tint="wood")
    way = D.rng.randrange(4)                                # neighbours' rooms are the same in size: how one is set up goes by the house
    s = D.wall("sofa_3" if way < 3 else "sofa_2", ("mid", "corner", "mid", "corner")[way], front=0.8, tint="cloth")
    if s and way == 1:                                      # sofas side by side to the screen, a low table each
        D.at(s, "table_coffee", 0, 1.05, tint="wood")
        q = D.beside(s, "sofa_2", 1, gap=0.35, tint="cloth2") or D.beside(s, "sofa_2", -1, gap=0.35, tint="cloth2")
        D.at(q, "table_side", 0, 0.95, tint="wood") if q else None
        D.at(s, L["armchair"], 0.2, 2.5, 170, tint="cloth2", tint2="wood")
    elif s and way == 3:                                    # easy chairs in a ring round a rug
        D.at(s, "rug_round", 0, 1.5, tint="rug", tint2="rug2")
        D.at(s, "table_coffee", 0, 1.35, tint="wood")
        for x, z, a in ((1.55, 0.95, -70), (-1.55, 0.95, 70), (0.75, 2.6, 195), (-0.75, 2.6, 165)):
            D.at(s, "chair_lounge", x, z, a, tint="cloth2", tint2="wood")
    elif s:
        D.at(s, "rug_large", 0, 1.35, tint="rug", tint2="rug2")
        t = D.at(s, "table_coffee", 0, 1.05, tint="wood")
        D.on(t, "books_pile", 0.3, 0)
        D.on(t, "cup_paper", -0.25, 0.1)
        D.on(t, "books_open", -0.05, -0.05, 20)
        for sgn in (1, -1):
            D.at(s, "chair_lounge", sgn * 1.45, 1.2, -80 * sgn, tint="cloth2", tint2="wood")
        D.at(s, "sofa_2", 0, 2.7, 180, tint="cloth") if r.area > 24 else None
    v = D.wall("tv_bench", "any", front=0.6, tint="wood")
    D.on(v, "monitor", 0, 0.2) if v else None
    if r.area > 20:
        m = D.middle(1.15, 1.15, margin=0.65)
        if way == 2:                                        # a long table to work at instead of the round one
            group(D, "read", ((r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2))
        elif m:
            t = D.spot("table_round", *m, tint="wood")
            seats(D, t, "chair_windsor", 4, tint="wood")
            D.on(t, "books_pile", 0.2, 0.1) if t else None
    shelves(D, 2 if way != 2 else 3, "bookcase_wide" if way % 2 == 0 else "bookcase_low")
    D.wall("bin_swing", "corner", front=0)
    plant(D, 2)
    more(D, "soft", "talk", over=45)
    D.lamp(L["ceiling"], n=2 if r.area > 18 else 1)
    fittings(D, pictures=2)
    return D.finish()


def shared_kitchen(D, seats_=8, runs=2):
    L = D.look
    for k in range(runs):
        run = D.wall("kitchen_run" if D.r.area > 14 else "kitchen_run_small", "corner", D.walls(blank=True), front=0.8, tint="unit", tint2="top") or D.wall("kitchen_run_small", "corner", D.walls(blank=True), front=0.8, tint="unit", tint2="top")
    if not run:
        D.wall("fridge", "any", front=0.6)
    table_and_chairs(D, "table_dining_large" if D.r.area > 13 else "table_dining", lamp=False, rug=False)
    D.wall("bin_recycling", "any", front=0.3)
    D.wall("noticeboard", "any", front=0, tint="wood")
    D.wall("clock_wall", "any", front=0, tint="frame")
    D.wall("shelf_wall", "any", y=1.5, front=0, tint="wood")
    D.wall("extinguisher", "any", front=0)
    more(D, "eat", "talk", over=34)
    D.lamp("strip_light" if D.r.h < 2.5 else "pendant_school", n=2)
    fittings(D, curtains="roller", pictures=0)
    return D.finish()


def laundry(D, n=3):
    p = None
    for k in range(n):
        p = (D.beside(p, "washer", 1) if p else None) or D.wall("washer", "corner", front=0.6, blank=True)
    p = None
    for k in range(max(1, n - 1)):
        p = (D.beside(p, "dryers_stacked", 1) if p else None) or D.wall("dryers_stacked", "corner", front=0.6, blank=True)
    t = D.wall("table_laundry", "any", front=0.5, tint="unit") or D.wall("table_folding", "any", front=0.5, tint="unit")
    D.on(t, "laundry_basket", 0.4, 0) if t else None
    D.wall("mop_sink", "any", front=0.4)
    D.wall("laundry_cart", "any", front=0.1)
    D.wall("ironing_board", "any", front=0.1)
    D.wall("chair_folding", "any", front=0.2)
    D.wall("broom_set", "corner", front=0)
    D.wall("shelf_wall", "any", y=1.5, front=0, tint="wood")
    more(D, "fold", "stock", over=26, each=30)
    D.lamp("strip_light" if D.r.h < 2.6 else "flush_dome", n=1 if D.r.area < 14 else 2)
    fittings(D, curtains="none", pictures=0, radiators=False)
    return D.finish()


def cellar(D):
    """Boiler, water heater, a work bench and what people keep."""
    D.wall("boiler", "corner", front=0.3) if D.r.h > 2.5 else None
    D.wall("water_heater", "corner", front=0.2) if D.r.h > 2.62 else None
    b = D.wall("workbench", "mid", front=0.7, tint="wood")
    if b:
        above(D, b, "tool_board", y=1.1)
        D.on(b, "box_carton_small", 0.6, 0)
    for _ in range(2 + int(D.r.area > 12)):
        D.wall("shelf_stock", "any", front=0.5, blank=True)
    for part in ("box_carton", "suitcase", "stepladder", "trunk", "box_carton", "bin_wheelie", "fan_floor"):
        if _some(D, 0.7):
            D.wall(part, "any", front=0)
    D.wall("panel_electric", "any", front=0) if D.r.h > 2.7 else None
    D.wall("pipe_riser", "corner", front=0) if D.r.h > 2.7 else None
    more(D, "kept", "bench", "stock", over=26, each=26)
    D.lamp("bulb_bare" if D.r.h < 2.5 else "pendant_school", n=1 if D.r.area < 14 else 2)
    fittings(D, curtains="none", pictures=0, radiators=False)
    return D.finish()


def store(D):
    n = max(1, int(D.r.area / 2.2))
    for _ in range(min(4, n)):
        D.wall("shelf_stock" if D.r.area > 3 else "shelf_wall", "any", y=0 if D.r.area > 3 else 1.4, front=0.4 if D.r.area > 3 else 0, tint="wood" if D.r.area <= 3 else None)
    for part in ("box_carton", "mop_bucket", "broom_set", "box_carton_small"):
        D.wall(part, "corner", front=0)
    more(D, "stock", over=18, each=14, most=6)
    D.lamp("bulb_bare", n=max(1, math.ceil(D.r.area / 20)))  # (one bulb lights no store of 100 m2)
    fittings(D, curtains="roller", pictures=0, radiators=False)
    return D.finish()


def closet(D):
    D.wall("coat_hooks", "mid", front=0.3, tint="wood", blank=True)
    D.wall("shelf_wall", "any", y=1.75, front=0, tint="wood")
    D.wall("chest_drawers", "any", front=0.4, tint="wood", blank=True) or D.wall("trunk", "any", front=0.2, tint="leather")
    for part in ("shoes", "box_carton", "suitcase", "umbrella"):
        D.wall(part, "corner", front=0) if _some(D, 0.7) else None
    D.lamp("flush_dome", n=1)
    fittings(D, curtains="roller", pictures=0, radiators=D.r.area > 4)
    return D.finish()


def hall(D, seat=True, board=False, runner=True, letters=False, coats=True):
    """Entrance hall or passage: narrow things along the walls, a runner, lamps."""
    r = D.r
    if letters:
        D.wall("mailboxes", "any", D.walls(blank=True), front=0.5, tint="metal")
        D.wall("parcels", "any", front=0.1) if r.area > 7 else None
    if coats:
        D.wall("coat_hooks", "any", D.walls(blank=True), front=0.35, tint="wood")
        D.wall("umbrella_stand", "corner", front=0, tint="metal")
    c = D.wall("table_console", "any", front=0.62, tint="wood")
    if c:
        D.on(c, D.rng.choice(("flowers", "lamp_table", "plant_table")), 0.33, 0.18)
        D.on(c, D.rng.choice(("papers", "books_pile", "photo_frames")), -0.25, 0.18)
        above(D, c, "mirror_wall", y=0.1, tint="frame")
    if seat and r.area > 7:
        D.wall("bench_wood", "any", front=0.6, tint="wood")
    if board:
        D.wall("noticeboard", "any", front=0, tint="wood")
    D.wall("clock_tall", "any", front=0.5, tint="wood") if "clock_tall" in D.look["extras"] and r.area > 6 else None
    if runner:
        u0, v0, u1, v1 = r.rect
        long = v1 - v0 > u1 - u0
        m = D.middle(0.8, 2.75, (0,) if long else (90,), step=0.1)
        D.spot("rug_runner", *m, tint="rug", tint2="rug2") if m else None
    L = max(r.rect[2] - r.rect[0], r.rect[3] - r.rect[1])
    if L > 11 and not coats:                                # a long way past many doors: something to see every few metres, another thing on every floor
        way = D.rng.sample(("noticeboard", "bookcase_low", "plant_floor", "chair_lounge", "table_console", "coat_hooks"), 4)
        for i in range(int(L / 5)):
            what = way[i % 4]
            wide = min(r.rect[2] - r.rect[0], r.rect[3] - r.rect[1])
            if what in ("noticeboard", "coat_hooks") or wide > 1.45:
                D.wall(what, "any", front=0 if what == "noticeboard" else 0.9 if wide > 1.45 else 0.3, tint="cloth" if what == "chair_lounge" else "wood", **({"tint2": "wood"} if what == "chair_lounge" else {}))
        D.pictures(int(L / 7))
    more(D, "soft", over=34, each=40, least=2.2)            # (a hall as large as a room: somewhere to sit down)
    D.lamp("pendant_lantern" if r.h > 4.2 else D.look.get("hall_lamp", "pendant_globe") if r.h > 2.9 else "flush_dome", spacing=3.4)
    fittings(D, curtains="none", pictures=2 if r.area > 6 else 1)
    return D.finish()


def landing(D, kind="home"):
    """A stair landing."""
    if kind != "home":
        D.wall("exit_wall", "any", front=0, y=0.1 if D.r.h > 2.5 else 0)
        D.wall("extinguisher", "any", front=0)
        if kind == "dorm":
            D.wall("noticeboard", "any", front=0, tint="wood")
        if kind == "office":
            D.wall("water_cooler", "corner", front=0.2)
    else:
        c = D.wall(D.rng.choice(("table_console", "bookcase_low", "chair_windsor", "chest_drawers")), "any", front=0.62, tint="wood")
        D.on(c, D.rng.choice(("plant_table", "lamp_table", "photo_frames")), 0.1, 0.18) if c else None
    size = abs(ring_area(D.r.ring))
    if size > 20 and kind != "home":                         # the wide hall of a block: somewhere to sit, something on the walls
        s = D.wall(D.rng.choice(("sofa_2", "bench_wood", "armchair_club")), "any", front=0.7, tint="cloth2", tint2="wood")
        t = D.beside(s, D.rng.choice(("table_side", "plant_floor")), 1) if s else None
        D.on(t, "lamp_table", 0, 0) if t and t["part"] == "table_side" else None
        D.wall("table_console", "any", front=0.7, tint="wood")
    plant(D, front=0.62) if _some(D, 0.5) else None          # (between it and the rail one still gets by)
    m = D.middle(0.8, 2.75, (0, 90), step=0.12)
    D.spot("rug_runner", *m, tint="rug", tint2="rug2") if m and kind == "home" else None
    if D.r.h < 3.4:
        for p in D.lamp("smoke_alarm", n=1, tint=None)[:1]:
            p["u"] += 0.35
    D.lamp("pendant_globe" if D.r.h > 2.9 and not D.r.floor_voids else "flush_dome", spacing=4.5)
    fittings(D, pictures=2 if size < 20 else min(6, int(size / 7)))
    return D.finish()


def vestibule(D, letters=False):
    r = D.r
    for e, t0, t1, o in D.doors:
        if o.kind == "entry":
            a, b, L, d, n = r.edge(e)
            t = (t0 + t1) / 2
            for k in (0.42, 0.5):
                if D.spot("doormat", a[0] + d[0] * t + n[0] * k, a[1] + d[1] * t + n[1] * k, 0 if abs(n[1]) > 0.7 else 90):
                    break
    D.wall("mailboxes", "any", front=0, tint="metal") if letters else None
    D.wall("umbrella_stand", "corner", front=0, tint="metal")
    D.lamp("flush_dome", n=1)
    D.curtains("none")
    return D.finish()


def office(D, n=2, fire=None, meet=False):
    L, r = D.look, D.r
    if fire:
        fireplace(D, *(fire if isinstance(fire, tuple) else (fire,)))
    done = 0
    for k in range(n):
        part = L.get("desk", "desk_office")
        d = None
        if r.area / n > 9 and k < 2:                        # with its back to the window or wall, visitors before it
            d = D.wall(part, "mid" if n == 1 else "any", D.walls(), turn=180, gap=1.05, front=0.8 if n == 1 else 0.3, tint="wood")
        d = d or D.wall(part, "any", D.walls(), front=0.95, tint="wood", step=0.2) or D.wall("desk_dorm", "any", front=0.8, tint="wood")
        if not d:
            continue
        done += 1
        D.at(d, "chair_task", D.rng.uniform(-0.1, 0.1), 0.7, 180 + D.rng.uniform(-25, 25), tint="cloth")
        D.on(d, "computer_set", -0.12, -0.02)
        D.on(d, "phone", 0.52, 0.08)
        D.on(d, D.rng.choice(("papers", "books_pile", "mug")), 0.38, -0.18, D.rng.uniform(-30, 30))
        D.at(d, "chair_sled", D.rng.uniform(-0.3, 0.3), -0.85, D.rng.uniform(-15, 15), tint="cloth2") if n == 1 or r.area > 16 else None
    if meet or r.area > 20 + 8 * n:
        m = D.middle(1.15, 1.15, margin=0.6)
        if m:
            t = D.spot("table_round", *m, tint="wood")
            seats(D, t, "chair_sled", 4, tint="cloth2")
    shelves(D, 1 + min(3, int(r.area / 11)))
    c = D.wall(D.rng.choice(("cabinet_lateral", "cabinet_file")), "any", front=0.5)
    D.on(c, D.rng.choice(("printer", "plant_table", "books_pile")), 0, 0.25) if c else None
    D.wall("bin_waste", "corner", front=0)
    D.wall("whiteboard" if r.area > 15 else "noticeboard", "any", front=0, tint="wood")
    D.wall("coat_stand", "corner", front=0, tint="wood")
    plant(D)
    more(D, "soft", "talk", over=36)
    D.lamp(L["ceiling"] if r.h > 2.8 else "troffer", n=1 if r.area < 14 else 2)
    fittings(D, curtains=L["curtains"] if L["curtains"] in ("slats", "roller") else "slats", pictures=1 + (r.area > 16))
    return D.finish()


def seminar(D, fire=None, big=True):
    """One long table, chairs all round, a board."""
    L, r = D.look, D.r
    if fire:
        fireplace(D, *(fire if isinstance(fire, tuple) else (fire,)))
    D.wall("whiteboard", "mid", D.walls(blank=True), front=0, step=0.1)
    long = r.rect[2] - r.rect[0] < r.rect[3] - r.rect[1]
    t = None
    for part, w, d in (("table_conference", 3.2, 1.2), ("table_conference_small", 2.2, 1.2), ("table_dining_large", 2.2, 0.9), ("table_round", 1.12, 1.12)):
        m = D.middle(w, d, (90, 0) if long else (0, 90), 0.62)
        if m:
            t = D.spot(part, *m, tint="wood")
            if t:
                seats(D, t, "chair_sled", tint="cloth")
                D.on(t, "papers", -0.5, 0.25, 8)
                D.on(t, "laptop", 0.55, 0.28, 0)
                D.on(t, "bottle_water", 0.1, 0)
                D.on(t, "cup_paper", -0.3, -0.2)
                break
    s = D.wall("credenza", "any", front=0.35, tint="wood")
    D.on(s, "coffee_urn", 0.3, 0.24) if s else None
    D.wall("tv_wall", "any", front=0) if D.rng.random() < 0.6 else None
    shelves(D, 1)
    plant(D)
    more(D, "talk", "soft", over=40)
    D.lamp(L["ceiling"] if r.h > 2.9 else "troffer", n=2)
    fittings(D, curtains="slats", pictures=1)
    return D.finish()


def reception(D, fire=None):
    L, r = D.look, D.r
    if fire:
        fireplace(D, *(fire if isinstance(fire, tuple) else (fire,)))
    d = D.wall("desk_reception", "mid", D.walls(blank=True), turn=180, gap=1.0, front=0.0, tint="wood", tint2="top") if r.area > 18 else None
    if d:
        D.at(d, "chair_task", 0, -0.75, 0, tint="cloth")
    else:
        d = D.wall("desk_writing", "mid", front=0.9, tint="wood")
        D.at(d, "chair_task", 0, 0.7, 180, tint="cloth") if d else None
        D.on(d, "computer_set", 0, 0) if d else None
        D.on(d, "phone", 0.5, 0.1) if d else None
    p = None
    for _ in range(3):
        p = (D.beside(p, L["armchair"], 1, gap=0.12, tint="cloth", tint2="wood") if p else None) or D.wall(L["armchair"], "corner", front=0.7, tint="cloth", tint2="wood")
    D.at(p, "table_side", 0.62, 0.1, tint="wood") if p else None
    m = D.middle(3.7, 2.6) or D.middle(2.5, 1.6)
    D.spot("rug_large" if r.area > 20 else "rug_border", *m, tint="rug", tint2="rug2") if m else None
    D.wall("stand_brochures", "any", front=0.4, tint="wood")
    D.wall("magazine_rack", "any", front=0.4, tint="wood")
    D.wall("coat_stand", "corner", front=0, tint="wood")
    shelves(D, 1)
    plant(D, 2)
    more(D, "soft", over=40)
    D.lamp(L["ceiling"], n=2 if r.area > 20 else 1)
    fittings(D, pictures=2)
    return D.finish()


def library(D):
    L, r = D.look, D.r
    shelves(D, 4 + int(r.area / 9), D.rng.choice(("bookcase_tall", "bookcase_built")) if r.h > 2.45 else "bookcase_tall", front=0.6)
    long = r.rect[2] - r.rect[0] < r.rect[3] - r.rect[1]
    m = D.middle(2.4, 1.2, (90, 0) if long else (0, 90), 0.6)
    if m:
        t = D.spot("table_library", *m, tint="wood")
        seats(D, t, "chair_library", 4, tint="leather", tint2="wood", ends=False)
        D.on(t, "books_open", 0.6, 0.25, 0) if t else None
        D.on(t, "books_pile", -0.7, -0.2, 0) if t else None
    D.wall(L["armchair"], "corner", front=0.4, tint="cloth2", tint2="wood")
    D.wall("globe", "corner", front=0, tint="wood")
    plant(D)
    more(D, "read", "soft")
    D.lamp(L["ceiling"], n=1 if r.area < 18 else 2)
    fittings(D, pictures=1)
    return D.finish()


def music(D, piano="piano_grand", fire=None):
    if fire:
        fireplace(D, *(fire if isinstance(fire, tuple) else (fire,)))
    p = None
    if piano == "piano_grand":
        m = D.middle(1.6, 2.2, margin=0.35)
        p = D.spot("piano_grand", m[0], m[1], m[2] + 180, tint="wood2") if m else None
        D.at(p, "stool_piano", 0, 1.35, 180, tint="leather") if p else None
    if not p:
        p = D.wall("piano_upright", "mid", D.walls(blank=True), front=0.8, tint="wood2")
        D.at(p, "piano_bench", 0, 0.85, tint="leather") if p else None
    for _ in range(3):
        D.wall("music_stand", "any", front=0.4)
    for _ in range(2 if D.r.area > 16 else 4):              # (in a larger room they stand where one plays: "play")
        D.wall("chair_stack", "any", front=0.4, tint="cloth")
    for x in ("guitar", "guitar", "speaker_floor"):
        D.wall(x, "corner", front=0)
    shelves(D, 1, "bookcase_low")
    more(D, "play", "soft", over=16, each=22, least=1.6)
    D.lamp(D.look["ceiling"], n=1 if D.r.area < 20 else 2)
    fittings(D, pictures=2)
    return D.finish()


def games(D):
    m = D.middle(2.75, 1.9, margin=0.55)
    D.spot("table_tennis", *m) if m else table_and_chairs(D, "table_round", lamp=False)
    D.wall("sofa_3", "any", front=0.6, tint="cloth")
    D.wall("bookcase_low", "any", front=0.4, tint="wood")
    for _ in range(3):
        D.wall("poster", "any", front=0, tint=D.rng.choice(("accent", "cloth", "rug2")))
    D.wall("bin_swing", "corner", front=0)
    more(D, "talk", "soft", over=36)
    D.lamp("pendant_school" if D.r.h > 2.9 else "strip_light", n=2)
    fittings(D, pictures=0)
    return D.finish()


def copy_corner(D):
    D.wall("copier", "any", front=0.6)
    c = D.wall("cabinet_lateral", "any", front=0.5)
    D.on(c, "printer", 0, 0.25) if c else None
    D.wall("kitchenette", "any", front=0.6, tint="unit", tint2="top") if D.r.area > 5 else None
    D.wall("shelf_wall", "any", y=1.6, front=0, tint="wood")
    D.wall("bin_waste", "corner", front=0)
    more(D, "bench", "stock", over=22)
    D.lamp("flush_dome", n=1)
    fittings(D, curtains="slats", pictures=0)
    return D.finish()


# ---- shops -----------------------------------------------------------------------------------------

def shop(D, kind):
    """The sales room of a small shop; kind as in SHOPS."""
    L, r = D.look, D.r
    SHOPS[kind](D)
    D.wall("exit_wall", "any", front=0, y=0.1)
    D.wall("extinguisher", "any", front=0)
    D.lamp(L.get("shop_lamp", "track_spots"), spacing=2.6)
    D.switches()
    return D.finish()


def _counter(D, parts, where="corner", back=1.0, walls=None, **k):
    """Counters end to end, a way behind them, their backs to a blank wall."""
    out = []
    for part in parts:
        q = D.at(out[-1], part, D.box(out[-1]["part"])[1] - D.box(part)[0], 0, **k) if out else None
        if not q and not out:
            q = D.wall(part, where, walls or D.walls(blank=True), gap=back, front=0.9, **k)
        if q:
            out.append(q)
    return out


def _tables(D, n, table="table_cafe", chair="chair_bentwood", k=2, **c):
    for _ in range(n):
        b = D.box(table)
        m = D.middle(b[1] - b[0], b[5] - b[4], margin=0.5, near=(D.rng.uniform(*D.r.rect[0::2]), D.rng.uniform(*D.r.rect[1::2])))
        if not m:
            break
        t = D.spot(table, *m, tint="top")
        seats(D, t, chair, k, tint="cloth", tint2="wood", **c)
        D.on(t, D.rng.choice(("mug", "cup_paper", "flowers", "condiments")), 0.08, 0.05) if t else None


def _cafe(D):
    c = _counter(D, ("counter_pastry", "counter_plain", "counter_plain"), tint="wood")
    if len(c) > 1:
        D.on(c[1], "till", -0.2, 0, 180)
        D.on(c[-1], "espresso_machine", 0.1, 0, 180)
    D.wall("fridge_drinks", "any", front=0.6)
    _tables(D, 5)
    D.pictures(3)
    plant(D, 2)


def _noodles(D):
    c = _counter(D, ("bar_counter",) * 3, tint="wood", tint2="top")
    for p in c:
        for x in (-0.55, 0.05, 0.6):
            D.at(p, "stool_bar", x, 0.62, 180, tint="leather", tint2="metal")
    if c:
        D.on(c[0], "condiments", 0.3, 0.1)
        D.on(c[-1], "till", 0.4, -0.05, 180)
    D.wall("range_restaurant", "any", front=0.6)
    D.wall("fridge_drinks", "any", front=0.5)
    _tables(D, 4, "table_cafe_square", "chair_bentwood", 2)
    D.pictures(2)


def _copies(D):
    for _ in range(4):
        D.wall("copier", "any", front=0.7)
    c = _counter(D, ("counter_shop",), tint="wood", tint2="top")
    for _ in range(3):
        D.wall("shelf_stock", "any", front=0.6, blank=True)
    D.wall("workbench", "any", front=0.7, tint="wood")
    D.wall("stand_brochures", "any", front=0.4, tint="wood")


def _barber(D):
    p = None
    for _ in range(4):
        p = D.wall("vanity", "any", D.walls(blank=True)[:2], front=1.5, tint="wood")
        D.at(p, "chair_executive", 0, 1.05, 180, tint="accent") if p else None
    for _ in range(4):
        D.wall("chair_bentwood", "any", front=0.5, tint="cloth", tint2="wood")
    D.wall("coat_hooks", "any", front=0.3, tint="wood")
    _counter(D, ("counter_shop",), tint="wood", tint2="top")
    D.wall("magazine_rack", "any", front=0.4, tint="wood")
    plant(D)


def _bikes(D):
    bike = "bicycle" if "bicycle" in D.I.kit.parts else "bike_spin"
    for _ in range(8):
        D.wall(bike, "any", turn=D.rng.choice((20, 0)), front=0.5)
    b = D.wall("workbench", "any", front=0.8, tint="wood")
    above(D, b, "tool_board", y=1.1)
    _counter(D, ("counter_shop",), tint="wood", tint2="top")
    for _ in range(3):
        D.wall("shelf_shop", "any", front=0.6, blank=True)


def _wash(D):
    p = None
    for _ in range(8):
        p = (D.beside(p, "washer", 1) if p else None) or D.wall("washer", "corner", front=0.7, blank=True)
    p = None
    for _ in range(5):
        p = (D.beside(p, "dryers_stacked", 1) if p else None) or D.wall("dryers_stacked", "corner", front=0.7, blank=True)
    m = D.middle(1.8, 0.9, margin=0.75)
    D.spot("table_laundry", *m, tint="unit") if m else None
    for _ in range(5):
        D.wall("chair_stack", "any", front=0.5, tint="accent")
    D.wall("laundry_cart", "any", front=0)
    D.wall("vending_drinks", "any", front=0.5)


def _books(D):
    for _ in range(12):
        D.wall(D.rng.choice(("bookcase_tall", "bookcase_wide")), "any", front=0.7, tint="wood", step=0.2, blank=True)
    for _ in range(3):
        m = D.middle(1.9, 0.6, margin=0.65)
        D.spot("stack_double", *m, tint="wood", tint2="metal") if m else None
    _counter(D, ("counter_shop",), tint="wood", tint2="top")
    D.wall(D.look["armchair"], "corner", front=0.4, tint="cloth", tint2="wood")
    D.wall("stepladder", "corner", front=0)


def _records(D):
    for _ in range(3):
        m = D.middle(1.5, 0.95, margin=0.6)
        t = D.spot("table_display", *m, tint="wood") if m else None
        D.on(t, "books_pile", 0.3, 0) if t else None
    for _ in range(6):
        D.wall("guitar", "any", front=0.2)
    _counter(D, ("counter_shop",), tint="wood", tint2="top")
    D.wall("speaker_floor", "corner", front=0)
    D.wall("speaker_floor", "corner", front=0)
    D.wall("drum_kit", "corner", front=0)
    for _ in range(6):
        D.wall("poster", "any", front=0, tint=D.rng.choice(("accent", "cloth", "rug2", "cloth2")))


def _pizza(D):
    c = _counter(D, ("counter_pastry", "counter_plain", "counter_plain"), tint="accent", back=1.6)
    D.on(c[-1], "till", 0, 0, 180) if len(c) > 1 else None
    D.wall("oven_pizza", "any", front=0.6)
    for _ in range(3):
        t = D.wall("table_high", "any", front=0.6, tint="wood")
        for x in (-0.5, 0.4):
            D.at(t, "stool_bar", x, 0.55, 180, tint="leather", tint2="metal") if t else None
    D.wall("fridge_drinks_double", "any", front=0.6)
    D.wall("bin_swing", "corner", front=0)
    _tables(D, 2)


def _optician(D):
    for _ in range(5):
        D.wall("shelf_shop", "any", front=0.7, blank=True)
    for _ in range(2):
        m = D.middle(1.4, 0.75, margin=0.7)
        t = D.spot("desk_writing", *m, tint="wood") if m else None
        D.on(t, "mirror_table" if "mirror_table" in D.I.kit.parts else "lamp_desk", 0.4, 0) if t else None
        D.at(t, "chair_sled", 0, 0.6, 180, tint="cloth") if t else None
        D.at(t, "chair_sled", 0, -0.6, 0, tint="cloth") if t else None
    D.wall("display_case", "any", front=0.6, tint="wood")
    _counter(D, ("counter_shop",), tint="wood", tint2="top")
    D.pictures(2)


def _clothes(D):
    for _ in range(4):
        D.wall("rack_clothes", "any", front=0.6)
    for _ in range(3):
        m = D.middle(1.3, 1.3, margin=0.55)
        D.spot("rack_round", *m) if m else None
    D.wall("mirror_full", "any", front=0.5, tint="frame")
    for _ in range(2):
        D.wall("mannequin", "corner", front=0.2, tint="accent")
    D.wall("shelf_shop", "any", front=0.6, blank=True)
    _counter(D, ("counter_shop",), tint="wood", tint2="top")


def _grocer(D):
    for _ in range(3):
        D.wall("fridge_drinks_double", "any", front=0.7, blank=True)
    for _ in range(6):
        D.wall("shelf_shop", "any", front=0.7, blank=True)
    for _ in range(4):
        m = D.middle(1.25, 0.95, margin=0.6)
        D.spot(D.rng.choice(("gondola", "gondola_b")), *m) if m else None
    c = _counter(D, ("counter_shop",), tint="wood", tint2="top")
    D.wall("freezer_chest", "any", front=0.6)
    D.wall("cart_shopping", "corner", front=0)


def _frames(D):
    D.pictures(7)
    for _ in range(2):
        m = D.middle(1.8, 0.9, margin=0.7)
        t = D.spot("workbench", *m, tint="wood") if m else None
        D.on(t, "photo_frames", 0.4, 0) if t else None
    _counter(D, ("counter_shop",), tint="wood", tint2="top")
    for _ in range(3):
        D.wall("shelf_shop", "any", front=0.6, blank=True)
    D.wall("easel", "corner", front=0)


def _furniture(D):
    for _ in range(3):
        s = D.wall(D.rng.choice(("sofa_modern", "sofa_3", "sofa_2")), "any", front=0.9, tint=D.rng.choice(("cloth", "cloth2", "accent")))
        D.at(s, "table_coffee", 0, 1.0, tint="wood") if s else None
        D.at(s, "rug_border", 0, 1.1, tint="rug", tint2="rug2") if s else None
        D.beside(s, "lamp_floor", 1, tint="shade") if s else None
    for part in ("lamp_arc", "lamp_floor", "lamp_floor", "dresser_mirror", "bookcase_wide", "cabinet_glass", "table_side"):
        D.wall(part, "any", front=0.4)
    _counter(D, ("counter_shop",), tint="wood", tint2="top")


def _station(D):
    _grocer(D)
    c = D.wall("trash_station", "any", front=0.5, tint="wood")
    D.on(c, "coffee_urn", 0, 0.3, top=1.33) if c else None


def _plants(D):
    for _ in range(3):
        m = D.middle(1.8, 0.8, margin=0.6)
        t = D.spot("workbench", *m, tint="wood") if m else None
        for x in (-0.65, -0.3, 0.05, 0.4, 0.7):
            D.on(t, D.rng.choice(("plant_table", "flowers", "plant_table")), x, D.rng.uniform(-0.15, 0.2), D.rng.uniform(0, 360), tint="pot") if t else None
    for _ in range(12):
        D.wall(D.rng.choice(("plant_floor", "plant_palm", "plant_snake")), "any", front=0, tint="pot")
    for _ in range(2):
        D.wall("shelf_shop", "any", front=0.6, blank=True)
    _counter(D, ("counter_shop",), tint="wood", tint2="top")


SHOPS = {"cafe": _cafe, "noodles": _noodles, "copies": _copies, "barber": _barber, "bikes": _bikes, "wash": _wash, "books": _books, "records": _records, "pizza": _pizza, "optician": _optician,
         "clothes": _clothes, "grocer": _grocer, "frames": _frames, "furniture": _furniture, "station": _station, "plants": _plants}
