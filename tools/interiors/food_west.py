"""Restaurants, cafes and take-aways of Commonwealth Avenue west of the river bridge, each behind the sign it has outside.

What stands in them comes from _food_west_sets.py (one function for every kind of place) and kit/west_food.py. All
layouts are ESTIMATE: outline, doors and windows are the building's own, the rest is what such a place has. Only the
rooms a guest sees, the kitchen and what lies behind it are built; the floors above stay closed. The same kinds of
rooms stand in the auto buildings (_auto/eat.py).
"""
import math

from . import _dorm_rooms_west as H, _food_west_sets as F
from . import _facade, _plans, _sets, _west_rooms as R, flats_shops
from ._materials import M
from ._plans import G, Plan, beside_doors, doors_first, tame

MATERIALS = {
    "fw_slate": M("#5A5E60", "stone", 0.6, 0.12, 0.2), "fw_slats": M("#D2B07C", "wood", gloss=0.12), "fw_planks": M("#B79A74", "boards", 0.16, 0.1, 0.12), "fw_terracotta": M("#B5694A", "tile", 0.3, 0.07, 0.2),
    "fw_tile_cream": M("#E9DDC2", "tile_brick", 0.076, 0.04, 0.4), "fw_tile_flower": M("#A9BDB2", "checker", 0.2, 0.5, 0.3), "fw_brick_dark": M("#4A4442", "brick"), "fw_tile_green": M("#3E7A5E", "tile_brick", 0.076, 0.06, 0.4),
    "fw_tile_red": M("#A24A38", "tile", 0.15, 0.06, 0.25), "fw_pale_boards": M("#DCC49A", "boards", 0.12, 0.06, 0.2),
}


def plan(I, b, h=3.6, y=0.0, bays=None, shut=(), **more):
    P = Plan(I, b, "T7", "S9", "S", **more)
    P.floors((y, h))
    tame(I, b, bays) if bays else None
    beside_doors(b, shut)
    doors_first(I, b)
    return P


def shop(P, kind, label, rect, doors=(), cut=(), **o):
    """The guests' room of a place, with its doors to the street."""
    r = P.room(0, label, "room", rect, F.SHOPS[kind], always=True, cut=cut, opts={**F.LOOKS[kind], **o}, poly=rect if isinstance(rect[0], (tuple, list)) else None)
    for d in doors:
        P.I.entry(r, d)
    return r


def behind(P, r, rect, kitchen=0.55, wash=True, out=None, wide=False, name=""):
    """What lies behind the guests' room r in the rectangle: a kitchen, seen through a pass, then a passage with wash room and
    store. out: the back door. wide: kitchen and passage side by side."""
    u0, v0, u1, v1 = (q if q is not None else z for q, z in zip(rect, (0.33, 0.33, P.b.W - 0.33, P.b.D - 0.33)))
    S = _sets
    if wide:                                                # passage on the left, kitchen on the right
        m = u0 + 1.3
        p = P.room(0, "back passage" + name, "cellar", (u0, v0, m, v1), _plans.corridor, always=True)
        w = P.room(0, "wash room" + name, "bath", (m + G, v0, m + G + 2.0, v0 + 2.3), S.washroom, 1, always=True)
        k = P.room(0, "kitchen" + name, "kitchen", (m + G * 2 + 2.0, v0, u1, v1), F.back_kitchen, always=True)
        s = P.room(0, "store" + name, "cellar", (m + G, v0 + 2.3 + G, m + G + 2.0, v1), S.store, always=True)
        P.door(r, p, w=.9), P.door(p, w, w=.8), P.door(p, s), P.door(r, k, w=.9, style="vision", leaf="door_steel")
    else:
        c = v0 + (v1 - v0) * kitchen
        k = P.room(0, "kitchen" + name, "kitchen", (u0 + 1.3 + G, v0, u1, c), F.back_kitchen, always=True)
        p = P.room(0, "back passage" + name, "cellar", (u0, v0, u0 + 1.3, v1), _plans.corridor, always=True)
        w = P.room(0, "wash room" + name, "bath", (u0 + 1.3 + G, c + G, u1, c + G + 2.2), S.washroom, 2, always=True)
        s = P.room(0, "store" + name, "cellar", (u0 + 1.3 + G, c + 2 * G + 2.2, u1, v1), S.store, always=True)
        P.door(r, p, w=.9), P.door(p, w, w=.8), P.door(p, s), P.door(p, k, w=.9, style="vision", leaf="door_steel")
        P.door(r, k, w=.9, style="vision", leaf="door_steel")
    if out:
        P.I.entry(p, out)
    return k


def near(b, u, v=0.0):
    """The front door nearest a place of the plan."""
    return min(b.doors, key=lambda d: (d.u - u) ** 2 + (d.v - v) ** 2)


def seafood_house(I, b):
    P = plan(I, b, 3.7)
    r = shop(P, "seafood_house", "dining room", (None, None, None, 17.0), [near(b, 4.92, -1.2)])
    behind(P, r, (None, 17.0 + G, None, 32.0))
    P.dress()


def sushi_bar(I, b):
    P = plan(I, b, 3.4)
    r = shop(P, "sushi", "sushi bar", (1.75, None, None, 13.0), [near(b, 3.98)])
    behind(P, r, (1.75, 13.0 + G, None, 25.0))
    P.dress()


def tea_and_rolls(I, b):
    P = plan(I, b, 3.6)
    for kind, label, u0, u1, u in (("bubble_tea", "bubble tea", None, 6.35, 4.64), ("kimbap", "roll bar", 6.35 + G, 12.2, 10.3)):
        r = shop(P, kind, label, (u0, None, u1, 10.5), [near(b, u)])
        behind(P, r, (u0, 10.5 + G, u1, None), kitchen=.45, name=" of the " + label)
    P.dress()


def thai_and_pasta(I, b):
    P = plan(I, b, 3.7)
    r = shop(P, "thai", "thai kitchen", (None, None, 11.2, 13.5), [near(b, 3.86), near(b, 8.86)])
    behind(P, r, (None, 13.5 + G, 11.2, 25.0), name=" of the thai kitchen")
    r = shop(P, "pasta", "pasta bar", (15.45, None, 21.7, 13.5), [near(b, 20.01)])
    behind(P, r, (15.45, 13.5 + G, 21.7, 25.0), name=" of the pasta bar")
    P.dress()


def strip(b, i, d0, d1, j=None):
    """The part of a bent row behind its i-th sheet of glass (or the i-th to the j-th), from d0 to d1 metres behind the front: the walls between the shops
    stand square to the bend."""
    w, j = b.sheets, i if j is None else j
    end = lambda x, s: (x.u + s * x.w / 2 * math.cos(math.radians(x.facing)), x.v + s * x.w / 2 * math.sin(math.radians(x.facing)))
    side = []
    for p, q in ((w[i - 1] if i else None, w[i]), (w[j], w[j + 1] if j + 1 < len(w) else None)):
        if p and q:
            a, c = end(p, 1), end(q, -1)
            f = math.radians(((p.facing + 180) % 360 + (q.facing + 180) % 360) / 2 - 180)
        else:                                               # the end of the row: as far as the building goes
            a = c = tuple(m + (-3.0, 3.0)[not q] * k for m, k in zip(end(p or q, 1 if p else -1), (math.cos(math.radians((p or q).facing)), math.sin(math.radians((p or q).facing)))))
            f = math.radians((p or q).facing)
        side.append(((a[0] + c[0]) / 2, (a[1] + c[1]) / 2, -math.sin(f), math.cos(f)))
    (a, c, x, y), (u, v, s, t) = side
    e, g = G / 2 * y, G / 2 * t                              # half a wall off each side
    return [(a + e + x * d0, c + x * -G / 2 + y * d0), (u - g + s * d0, v + s * G / 2 + t * d0), (u - g + s * d1, v + s * G / 2 + t * d1), (a + e + x * d1, c + x * -G / 2 + y * d1)]


def bent_row(I, b):
    """Two sheets of glass that belong to no sign (the 1st, 5th, 9th and 12th) go with the shop beside them: ESTIMATE."""
    b.sheets = [x for x in b.windows if x.storey == 0 and x.kind == "glass"]
    P = plan(I, b, 3.4)
    for i, j, label, what in ((0, 1, "grocer", R.corner_market), (3, 4, "spa", R.spa), (7, 8, "dry cleaner", R.dry_cleaner), (9, 9, "letting office", R.letting), (10, 11, "barber", R.salon)):
        q = strip(b, i, -2.0, 10.4, j)
        r = P.room(0, label, "room", None, what, always=True, poly=q, opts=R.LOOKS[what.__name__])
        for k in range(i, j + 1):
            I.entry(r, b.doors[k])
        q = strip(b, i, 10.4 + G, 13.6, j)
        s = P.room(0, "store of the " + label, "cellar", None, _sets.store, always=True, poly=q)
        P.door(r, s, w=.9)
    for i, kind, label in ((2, "viet", "vietnamese cafe"), (5, "wraps", "wrap bar"), (6, "seafood_boil", "seafood boil")):
        r = shop(P, kind, label, strip(b, i, -2.0, 10.4), [b.doors[i]])
        k = P.room(0, "kitchen of the " + label, "kitchen", strip(b, i, 10.4 + G, 13.6), F.back_kitchen, always=True, poly=strip(b, i, 10.4 + G, 13.6))
        w = P.room(0, "wash room of the " + label, "bath", None, _sets.washroom, 1, always=True, poly=strip(b, i, 13.6 + G, 15.6))
        P.door(r, k, w=.9, style="vision", leaf="door_steel"), P.door(k, w, w=.8)
    P.dress()


def food_hall(I, b):
    """Four stalls are let, the kinds the map shows in December 2026; the others have their shutters down (refs/survey/signs.md, 1 Brighton)."""
    P = plan(I, b, 5.6, shut={d.i for d in b.doors if not d.facing and d.u < 22})     # west of x = -1469 the drawn ground ends: locked, or one would step out into nothing
    v = 27.0
    q = 0.35
    corner = [(q, q), (27.8, q), (b.W - q, 2.55), (b.W - q, v), (q, v)]      # the glass goes across the corner of the street
    r = P.room(0, "food hall", "room", None, F.food_hall, (("left", 6.4, "noodles"), ("left", 10.8, "shut"), ("left", 15.2, "wok"), ("left", 19.6, "shut"),
                                                                       ("back", 6.2, "shut"), ("back", 10.6, "vegan"), ("back", 16.4, "shut"), ("back", 20.8, "skewers"), ("back", 25.2, "shut")), always=True, poly=corner,
               opts=dict(floor_mat="concrete_polished", wall_mat="#EFEAE0/plaster", ceil_mat="#54585A/plaster", skirting="trim_black", walls={"right": "brick_white"}))
    for d in b.doors:
        if d.facing or d.u > 22:
            I.entry(r, d)
    p = P.room(0, "back passage", "cellar", (12.95, v + G, 14.65, None), _plans.corridor, always=True, opts=dict(h=3.4))
    w1 = P.room(0, "wash room", "bath", (8.6, v + G, 12.95 - G, 33.0), _sets.washroom, 3, always=True, opts=dict(h=3.0))
    w2 = P.room(0, "wash room", "bath", (14.65 + G, v + G, 19.0, 33.0), _sets.washroom, 3, always=True, opts=dict(h=3.0))
    k = P.room(0, "kitchen", "kitchen", (19.0 + G, v + G, None, None), F.back_kitchen, always=True, opts=dict(h=3.4))
    k2 = P.room(0, "store", "cellar", (None, v + G, 8.6 - G, None), _sets.store, always=True, opts=dict(h=3.4))
    s = P.room(0, "store", "cellar", (8.6, 33.0 + G, 12.95 - G, None), _sets.store, always=True, opts=dict(h=3.4))
    t = P.room(0, "store", "cellar", (14.65 + G, 33.0 + G, 19.0, None), _sets.store, always=True, opts=dict(h=3.4))
    P.door(r, p, w=1.0), P.door(p, w1, w=.9), P.door(p, w2, w=.9), P.door(p, s), P.door(p, t), P.door(t, k, w=.9), P.door(s, k2, w=.9)
    P.dress()


def blue_caffe(I, b):
    P = plan(I, b, 3.8)
    r = shop(P, "blue_caffe", "caffe", (None, None, 9.35, 15.0), [])
    h = P.room(0, "hall", "hall", (9.35 + G, None, None, 9.0), flats_shops.lobby, always=True)
    P.gap(r, h, w=1.8)
    for d in b.doors:
        I.entry(h, d)
    behind(P, r, (None, 15.0 + G, 9.35, 27.0))
    P.dress()


def coffee(I, b):
    """The old showroom: a coffee shop in its west part, the supermarket all round it, staff rooms at the back door."""
    for w in b.windows:                                      # the panes over the doors begin where these end: a bar between
        w.y0 += .07 if any(abs(w.u - d.u) < .1 and abs(w.y0 - d.h) < .02 for d in b.doors) else 0
    P = plan(I, b, 5.35)
    right = 67.2                                             # the glass on the side street stands 0.3 m behind the outline
    r = shop(P, "coffee", "coffee shop", (21.8, None, 35.3, 17.0), [near(b, 25.2, 4.5)], h=4.6)
    behind(P, r, (21.8, 17.0 + G, 35.3, 28.0), kitchen=.5)
    at = 35.3 + G
    m = P.room(0, "supermarket", "room", (at, None, right, 40.0), R.supermarket, always=True, cut=[(63.65, -5.0, 66.6, .74)], opts=R.LOOKS["supermarket"])
    f = P.room(0, "fruit and bread", "room", (None, None, 21.8 - G, 40.0), R.fruit_hall, always=True, opts=R.LOOKS["supermarket"])
    c = P.room(0, "cold aisle", "room", (21.8, 28.0 + G, 35.3, 40.0), R.cold_aisle, always=True, opts={**R.LOOKS["supermarket"], "h": 4.2})
    P.gap(m, c, w=5.0, h=3.2), P.gap(f, c, w=5.0, h=3.2)
    for d in b.doors:
        if d.v < 2:
            I.entry(m, d)
    k = b.D - 14.2
    h = P.room(0, "lobby", "room", (58.9, k, right, None), R.back_lobby, always=True, opts={**R.LOOKS["back"], "h": 5.3})
    o = P.room(0, "open office", "room", (50.4, k, 58.9 - G, None), R.back_office, always=True, opts={**R.LOOKS["back"], "h": 5.3})
    s = P.room(0, "break room", "room", (42.0, k, 50.4 - G, None), R.break_room, always=True, opts={**R.LOOKS["back"], "h": 5.3})
    I.entry(h, near(b, 63.1, b.D))
    P.door(h, o, w=.95), P.door(o, s, w=.95)
    P.dress()


def village_market(I, b):
    """The ground floor of the student village: the market with its cafe at the court's second door, the lobby behind the main door in
    the link, and the rooms that the residents share. The outside draws both doors without a note in the facade table."""
    P = plan(I, b, 3.7)
    L = R.LOOKS
    r = P.room(0, "market cafe", "room", (15.4, 7.6, 30.05, None), F.SHOPS["market"], always=True, opts=F.LOOKS["market"])
    # (by the wall's name the kit would take the far wing for its outer face)
    I.entry(r, _facade.Door(-1, 27.5, 17.72, 1.9, 2.4, 0.0, 180.0, "#C9CED2", True, "made", 0.0, 0.0), leaves=2, style="glass")
    k = P.room(0, "kitchen", "kitchen", (22.0, None, 30.05, 7.6 - G), F.back_kitchen, always=True)
    s = P.room(0, "store", "cellar", (15.4, None, 22.0 - G, 7.6 - G), _sets.store, always=True)
    P.door(r, k, w=.9, style="vision", leaf="door_steel"), P.door(r, s, w=.9)
    room = lambda label, q, what, look, **o: P.room(0, label, "room", q, what, always=True, opts={**L[look], **o})
    a = 15.4 - G
    study = room("study room", (None, None, a, 8.6), R.study, "carpet")
    games = room("games room", (None, 8.6 + G, a, None), R.games, "wood")
    P.door(study, games, w=1.0), P.gap(games, r, w=2.0)
    # the link: lobby behind the main door, a lounge on its far side
    lobby = room("lobby", (30.05 + G, 17.2, 39.4, 42.2), H.v1_lobby, "burgundy")
    lounge = room("lounge", (39.4 + G, 17.2, None, 42.2), R.lounge, "wood")
    maple = dict(leaf="door_oak", style="glass", glazed=1.0, leaves=2, h=2.4)
    P.door(lobby, lounge, at=22.5, w=1.8, **maple), P.door(lobby, lounge, at=36.5, w=1.8, **maple)
    for v in (28.9, 30.9):
        I.entry(lobby, _facade.Door(-1, 30.29, v, 1.9, 2.35, 0.0, 270.0, "#C9CED2", True, "made", 0.0, 0.0), leaves=2, style="glass")
    mail = room("mail room", (30.05 + G, 9.2, 39.4, 17.2 - G), lambda D: H.mail(D, "#A9A69C", 7, "#D3A366", 1, 3, copiers=2), "lobby")
    wash = room("laundry", (39.4 + G, 9.2, None, 17.2 - G), lambda D: H.laundry(D, "#F2F2EE", "#EDEBE4", table="#D3A366", chair="#8C3B34", most=26), "tiles")
    bikes = room("bicycle room", (30.05 + G, None, 41.7, 9.2 - G), H.bikes, "tiles", dado=None, floor_mat="concrete")
    music = room("practice", (41.7 + G, None, None, 9.2 - G), lambda D: H.music(D, "#5A2620", "#D3A366"), "burgundy")
    P.gap(lobby, mail, w=2.4), P.door(mail, wash, w=1.0), P.door(mail, bikes, w=1.2), P.door(wash, lounge, w=1.0), P.door(wash, music, at=46.0, w=.95)
    # the far wing
    common = room("common room", (None, 42.2 + G, 46.0, None), R.common, "burgundy")
    seminar = room("seminar room", (46.0 + G, 42.2 + G, 58.0, None), R.seminar, "burgundy")
    kitchen = room("break room", (58.0 + G, 42.2 + G, None, None), R.shared_kitchen, "tiles")
    P.gap(lobby, common, w=2.4), P.door(common, seminar, w=1.6), P.door(seminar, kitchen, w=1.6)
    P.dress()


DRAW = {"way/1119478975": seafood_house, "way/1119478976": sushi_bar, "way/1119478977": tea_and_rolls, "way/29588471": thai_and_pasta, "way/29788111": bent_row, "way/29931141": food_hall, "way/29680690": blue_caffe,
        "way/29680682": coffee, "way/29927783": village_market}
BUILDINGS = set(DRAW)


def build(I, b):
    DRAW[b.ref](I, b)
