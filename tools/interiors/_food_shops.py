"""Eating places inside buildings that another module draws: the two shops in the front of the parking house way/468538536 (736
and 738 Commonwealth Avenue), those on the decks of 708, 712 and 714, burgers and doughnuts on Kenmore Square, a tap room and a
tandoor in the 470s and 480s. The building's module draws the house and calls one of these for the shop. Kinds from
refs/survey/signs.md; every layout is an ESTIMATE."""
import math

from . import _food_rooms as more
from . import _sets
from ._block import G
from ._builder import PlanError
from ._facade import Window
from ._plans import area, beside_doors, ccw, meet
from ._food_kit import KITCHEN, WASH, Guests, behind, booths, chairs, ends, fin, kitchen, lamps, run, stools, table, washroom


def four(u0, v0, u1, v1):
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def room(I, name, ring, look, **more):
    return I.room(name, 0, poly=ring, **{**look, **more})


room_ = room


def dress(I, b, r, what):
    what(Guests(I, r, b.rng(r.name), dict(_sets.LOOK)))


# ---- the parking house, way/468538536 -----------------------------------------------------------------------

PARKING = 20.6, 9.0               # what the shops take of its front: up to u, v


def parking_shops(I, b):
    """Coffee and bagels, and a Thai noodle shop, side by side between the sidewalk and the parked cars."""
    U, V = PARKING
    beside_doors(b)
    c = room(I, "coffee and bagels", four(0.42, 0.35, 13.5, V - 0.12), fin("east_check_yellow", "#F3E9D6/plaster", "ceiling_white", "oak_dark", dado=("#5A2D22/wood", 1.05), walls={"back": "east_tile_cream"}), y=0.0, h=3.6)
    t = room(I, "Thai noodles", four(13.62, 0.35, U - 0.12, V - 0.12), fin("east_boards_red", "#1F3F7A/plaster", "#EDE3CC/plaster", "#4A2E22/wood", walls={"back": "east_tile_white", "right": "#E3B04B/plaster"}), y=0.0, h=3.6)
    I.entry(c, b.doors[0]), I.entry(t, b.doors[1])
    I.shut_door(c, "back", 12.6, leaf="door_dark"), I.shut_door(t, "back", 19.6, leaf="door_dark")
    dress(I, b, c, bagels), dress(I, b, t, thai)


def bagels(D):
    """Wire bins of bagels on the wall behind a long counter, a case of spreads, coffee; small tables at the glass."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["counter_pastry", "counter_salad", "counter_plain", "counter_plain", "counter_plain"], u0 + 2.1, v1 - 2.15, 0, tint="#5A2D22", tint2="#E8E2D2")
    if len(c) > 4:
        D.on(c[2], "till", 0.1, 0, 180), D.on(c[2], "east_bagel", -0.38, 0.08), D.on(c[3], "espresso_machine", 0, 0, 180, tint="#5A2D22"), D.on(c[4], "coffee_grinder", -0.4, 0), D.on(c[4], "coffee_urn", 0.1, 0, 180), D.on(c[4], "cup_paper", 0.52, 0.15)
    for t in (3.9, 5.15, 6.4, 7.65):
        D.wall("east_bagel_bins", t, D.side("back"), front=0.4, tint="#C9A878", step=0.05)
    D.wall("sink_commercial", 9.8, D.side("back"), front=0.4), D.wall("fridge_reach", 11.8, D.side("back"), front=0.4)
    lamps(D, "menu_board", [(u0 + 3.6, v1 - 2.35), (u0 + 6.1, v1 - 2.35)])
    for i, (u, v) in enumerate(((1.1, 1.5), (3.3, 1.5), (5.5, 1.5), (7.7, 1.5), (1.1, 3.6), (3.3, 3.6), (5.5, 3.6), (12.1, 3.4))):
        table(D, "table_cafe_square" if i % 2 else "table_cafe", u0 + u, v0 + v, 90 if i % 2 else 0, "chair_ladder", 2, (("east_bagel", 0, 0.1), ("cup_paper", 0.2, -0.12)) if i % 3 != 2 else (("laptop", 0, 0.1), ("mug", 0.2, 0)), _tint="#C9A878", tint="#C9A878", tint2="#5A2D22")
    lamps(D, "pendant_school", [(u0 + u, v0 + v) for u, v in ((1.1, 1.5), (3.3, 1.5), (5.5, 1.5), (7.7, 1.5), (2.2, 3.7), (5.5, 3.7), (9.4, 3.6), (12.0, 3.5))], "#5A2D22")
    lamps(D, "downlight", [(u0 + u, v1 - 1.2) for u in (2, 4, 6, 8, 10)])
    D.wall("east_board_cup", "mid", D.side("left"), front=0, tint="#5A2D22"), D.wall("fridge_drinks", "any", D.side("right"), front=0.5, tint="#5A2D22"), D.wall("trash_station", "any", D.side("right"), front=0.5, tint="#5A2D22")
    D.pictures(2, ("picture_landscape", "picture_set"), D.side("left") + D.side("right"))
    D.wall("plant_floor", "corner", D.side("front"), front=0, tint="#5A2D22")
    D.look = {**D.look, "wood": "#5A2D22"}
    ends(D)


def thai(D):
    """Woks behind a low counter, gold and blue walls, carved screens, bowls on small dark tables."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["counter_plain", "counter_plain", "counter_plain"], u0 + 1.0, v1 - 2.2, 0, tint="#6B2F1E", tint2="#2E2A28")
    if len(c) > 2:
        D.on(c[2], "till", 0.1, 0, 180), D.on(c[0], "flats_bowls", -0.2, 0.05), D.on(c[1], "flats_noodles", -0.3, 0.1), D.on(c[1], "east_soy", 0.2, 0.1), D.on(c[2], "flats_bamboo", -0.4, 0.05)
    behind(D, "back", [("sink_commercial", (), None), ("east_wok", (), "hood_kitchen"), ("table_prep", (("flats_bowls", -0.4, 0.3), ("flats_bottle_rack", 0.3, 0.3)), None)], front=0.45)
    lamps(D, "menu_board", [(u0 + 2.3, v1 - 2.4)])
    for i, (u, v) in enumerate(((0.62, 2.0), (0.62, 3.9), (0.62, 5.6), (3.9, 1.5), (5.9, 1.5), (5.9, 3.4), (5.9, 5.2))):
        table(D, "table_cafe_square", u0 + u, v0 + v, 0, "chair_dining", 2, (("flats_noodles", 0.0, 0.14), ("flats_noodles", 0.05, -0.16)) if i % 2 == 0 else (("east_soy", 0, 0), ("glasses_row", 0, 0.2)), _tint="#4A2A1E", tint="#C9982F", tint2="#4A2A1E")
    D.spot("east_screen", u0 + 4.0, v0 + 4.4, 90, tint="#6B2F1E")
    lamps(D, "flats_lantern_big", [(u0 + 0.9, v0 + 2.9), (u0 + 3.9, v0 + 1.6), (u0 + 5.7, v0 + 4.3)], "#E9B24A"), lamps(D, "flats_lantern", [(u0 + 0.9, v0 + 4.8), (u0 + 5.7, v0 + 2.4), (u0 + 3.0, v0 + 4.6)], "#F0DDB4")
    lamps(D, "downlight", [(u0 + 1.6, v1 - 1.2), (u0 + 3.8, v1 - 1.2)])
    D.pictures(2, ("picture_abstract", "picture_landscape"), D.side("left") + D.side("right"))
    D.wall("plant_palm", "corner", D.side("front"), front=0, tint="#C9982F"), D.wall("flats_shelf_show", "corner", D.side("right"), front=0.1, tint="#6B2F1E")
    D.look = {**D.look, "wood": "#6B2F1E"}
    ends(D)


# ---- the decks of 708, 712 and 714 --------------------------------------------------------------------------------------------------

def deck_shop(I, P, b, L, mid, what, look):
    """The avenue side of a raised house as one shop on the level of its deck: L-shaped, beside and before the stair hall, a kitchen
    behind it. On the plan the alley is the front, so the avenue lies at the back. L: the hall's wall; mid: where the hall ends."""
    d = next(d for d in b.doors if d.y > 1.0 and d.v > b.D / 2)
    top = I.floors[0][0] + I.floors[0][1]
    r = P.room(0, {"grill": "pizza and grill", "crepes": "crepes", "cookies": "cookies"}[what.__name__], "best", None, what, poly=four(0.0, 5.4 + G, b.W, b.D), cut=[(L, 0.0, b.W, mid)], opts=dict(look, y=d.y, h=top - d.y - 0.02))
    k = P.room(0, "shop kitchen", "kitchen", (None, 2.4, L, 5.4), kitchen, opts=dict(KITCHEN, y=d.y, h=top - d.y - 0.02))
    w = P.room(0, "shop washroom", "bath", (None, None, L, 2.4 - G), washroom, opts=dict(WASH, y=d.y, h=2.5))
    I.entry(r, d)
    P.door(r, k, at=L - 0.75, w=0.9, leaf="door_steel", style="vision"), P.door(k, w)
    return r


def _deck(D):
    """The shop's measures: its narrow part from v0 to m, up to u = l; the wide part before the glass."""
    r = D.r
    u0, v0, u1, v1 = r.rect
    l = min(p[0] for p in r.ring if p[1] < v0 + 0.05 and p[0] > (u0 + u1) / 2 - 0.5)
    m = min(p[1] for p in r.ring if p[0] > l + 0.3)
    return u0, v0, u1, v1, l, m


def _deck_counter(D, parts, tint, tint2, back):
    """Counters across the narrow part, guests on the avenue side; what stands behind them on the kitchen's wall."""
    u0, v0, u1, v1, l, m = _deck(D)
    n = sum(D.box(p)[1] - D.box(p)[0] for p in parts)
    c = run(D, parts, u0 + 0.04 + n - D.box(parts[0])[1], m - 1.0, 180, tint=tint, tint2=tint2)
    e = max(D.side("front"), key=lambda e: D.r.edge(e)[2])
    behind(D, e, back, front=0.45)
    lamps(D, "menu_board" if n > 3.2 else "menu_board_small", [(u0 + n / 2, m - 1.3)], a=180)
    lamps(D, "downlight", [(u0 + n * f, m - 2.0) for f in (0.25, 0.75)])
    return c, (u0, v0, u1, v1, l, m)


SEATS = (5.25, 0.55, 90), (5.0, 1.85, 90), (3.1, 1.95, 0)           # in the bay, clear of the way from the door to the counter


def grill(D):
    """Pies in a lit case, a roast on its spit, a griddle under the hood: red and black, to eat at a few square tables."""
    c, (u0, v0, u1, v1, l, m) = _deck_counter(D, ["east_pizza_case", "counter_plain"], "#A8322C", "#2E2D2D", [("east_griddle", (), None), ("fryer", (), None), ("fryer", (), None)])
    if len(c) > 1:
        D.on(c[1], "till", 0.25, 0, 180), D.on(c[1], "east_gyro", -0.3, -0.05), D.on(c[0], "east_boxes", 0, -0.05, 6, top=1.34)
    for i, (u, v, a) in enumerate(SEATS):
        table(D, "table_cafe_square", u0 + u, m + v, a, "chair_stack", 2, (("east_slice", 0, 0.14), ("cup_paper", 0.2, 0)) if i % 2 else (("east_pizza", 0, 0),), _tint="#E8E2D2", tint=("#A8322C", "#2E2D2D")[i % 2])
    lamps(D, "pendant_dome", [*((u0 + u, m + v) for u, v, _ in SEATS)], "#A8322C")
    D.wall("fridge_drinks", "any", D.side("right"), front=0.5, tint="#A8322C"), D.wall("east_board_pizza", "any", D.side("left"), front=0, tint="#2E2D2D")
    D.wall("poster", "any", D.side("left") + D.side("right"), front=0, tint="#C9982F")
    ends(D, hooks=())


def crepes(D):
    """Two round hot plates in sight, batter and fruit beside them; marble tables and bentwood chairs, blue and cream."""
    c, (u0, v0, u1, v1, l, m) = _deck_counter(D, ["counter_plain", "counter_plain", "counter_pastry"], "#33527A", "#E8E4DA", [("table_prep", (("fruit_bowl", -0.4, 0.3), ("flats_bowls", 0.3, 0.3)), None), ("fridge_reach", (), None)])
    if len(c) > 1:
        D.on(c[0], "east_crepes", 0, 0, 180), D.on(c[1], "till", -0.25, 0, 180), D.on(c[1], "east_crepe", 0.35, 0.1)
    for i, (u, v, a) in enumerate(SEATS):
        table(D, "table_cafe", u0 + u, m + v, a, "chair_bentwood", 2, (("east_crepe", 0, 0.12), ("mug", 0.2, -0.05)) if i != 1 else (("flowers", 0, 0),), _tint="#E8E4DA", tint="#4A3226", tint2="#4A3226")
    lamps(D, "pendant_globe", [*((u0 + u, m + v) for u, v, _ in SEATS)], "#B0904E")
    D.wall("east_board_cup", "any", D.side("left"), front=0, tint="#33527A"), D.wall("fridge_mini", "any", D.side("right"), front=0.4, tint="#33527A")
    D.pictures(2, ("picture_set", "picture_landscape"), D.side("left") + D.side("right"))
    D.wall("plant_floor", "corner", D.side("right"), front=0, tint="#E8E4DA")
    ends(D, hooks=())


def cookies(D):
    """Trays of big biscuits behind glass, milk in the cooler, boxes to take along: hardly a seat."""
    c, (u0, v0, u1, v1, l, m) = _deck_counter(D, ["counter_pastry", "counter_pastry", "counter_plain"], "#E79AB0", "#F6F2EA", [("east_cookies", (), None), ("oven_pizza", (), None), ("east_cookies", (), None)])
    if len(c) > 2:
        D.on(c[2], "till", 0.2, 0, 180), D.on(c[2], "east_boxes", -0.3, -0.05, tint="#E79AB0")
    t = D.wall("table_high", "any", D.side("left"), front=0.6, tint="#F6F2EA")
    for x in (-0.5, 0.1, 0.62):
        D.at(t, "stool_wood", x, 0.52, 180, tint="#E79AB0")
    D.on(t, "cup_paper", 0.1, 0)
    table(D, "table_cafe", u0 + 3.6, m + 1.7, 0, "chair_bentwood", 2, (("cup_paper", 0.1, 0.1),), _tint="#F6F2EA", tint="#E79AB0", tint2="#F6F2EA")
    lamps(D, "pendant_globe", [(u0 + 0.8, m + 1.4), (u0 + 3.6, m + 1.7), (u0 + 2.6, m + 0.7)], "#E79AB0")
    D.wall("fridge_drinks", "any", D.side("right"), front=0.5, tint="#E79AB0"), D.wall("poster", "any", D.side("left") + D.side("right"), front=0, tint="#6B4630")
    D.wall("plant_snake", "corner", D.side("right"), front=0, tint="#F6F2EA")
    ends(D, hooks=())


DECKS = {"grill": fin("east_check_black", "#EFE6D6/plaster", "ceiling_white", "#2E2D2D", dado=("east_tile_red", 1.1)),
         "crepes": fin("east_boards_ash", "#F1EBDD/plaster", "ceiling_white", "trim_white", dado=("#33527A/wood", 0.95)),
         "cookies": fin("east_tile_white", "#F7DCE2/plaster", "ceiling_white", "trim_white", dado=("#F6F2EA/wood", 0.95))}


# ---- Kenmore Square and the 470s and 480s: shops in houses drawn by rule -------------------------------------------------------------------

def panes(b, spans, y0=0.42, y1=3.4):
    """The show windows of a front whose glass the outside does not name: (from, to) along the front."""
    for i, (s, t) in enumerate(spans):
        b.windows.append(Window(300000 + i, (s + t) / 2, 0.0, t - s, y0, y1, 0.0, "window", 0))


def paint(D, floor, wall, **walls):
    """Other finishes for a shop that the rows laid out."""
    D.r.o.update(floor=D.I.mat(floor), wall=D.I.mat(wall), walls={k: D.I.mat(m) for k, m in walls.items()})


def doughnuts(D):
    """Racks of doughnuts behind the counter, a case in front of them, coffee machines, stools along the glass: orange and pink."""
    D.__class__ = Guests                                       # (the rows bring a plain Dress)
    u0, v0, u1, v1 = D.r.rect
    paint(D, "east_tile_cream", "#F4EBDD/plaster", right="#F07A22/plaster", back="east_tile_white")
    c = run(D, ["counter_pastry", "counter_pastry", "counter_plain", "counter_plain"][: int((u1 - u0 - 0.75) / 1.2)], u0 + 0.65, v0 + 6.6, 0, tint="#D83A84", tint2="#F4EBDD")
    if len(c) > 2:
        D.on(c[2], "till", 0.2, 0, 180), D.on(c[2], "east_donuts", -0.35, 0.1), D.on(c[-1], "drinks_machine", 0.1, 0, 180) if len(c) > 3 else None
    e = max(D.side("right"), key=lambda e: D.r.edge(e)[2])
    o = D.r.edge(e)[0][1]
    for v in (7.7, 8.95):
        D.wall("counter_plain", v0 + v - o, e, front=0.5, tint="#F07A22", tint2="#F4EBDD", step=0.05)
    for q, p in zip([q for q in D.I.placed if q["room"] is D.r and q["part"] == "counter_plain"][-2:], ("espresso_machine", "coffee_urn")):
        D.on(q, p, 0, 0)
    for t in (0.9, 2.15, 3.4):
        D.wall("east_donut_rack", t, D.side("back"), front=0.5, tint="#F4EBDD", step=0.05)
    lamps(D, "menu_board", [(u0 + 1.5, v0 + 6.35), (u0 + 3.95, v0 + 6.35)][: 2 if u1 - u0 > 5.1 else 1])
    t = D.spot("table_high", u0 + 3.2, v0 + 0.36, 0, tint="#F4EBDD")
    for x in (-0.55, 0.05, 0.6):
        D.at(t, "stool_wood", x, -0.52, 0, tint="#D83A84")
    D.on(t, "east_donuts", -0.4, 0), D.on(t, "cup_paper", 0.3, 0)
    for i, (u, v) in enumerate(((u1 - u0 - 0.65, 2.6), (u1 - u0 - 0.65, 4.5), (1.0, 3.7))):
        table(D, "table_cafe_square", u0 + u, v0 + v, 0, "chair_stack", 2, (("east_donuts", -0.05, 0.1), ("cup_paper", 0.22, 0)) if i % 2 == 0 else (("cup_paper", 0.1, 0.1), ("cup_paper", -0.1, -0.1)), _tint="#F4EBDD", tint=("#F07A22", "#D83A84")[i % 2])
    lamps(D, "pendant_dome", [(u1 - 0.7, v0 + 2.6), (u1 - 0.7, v0 + 4.5), (u0 + 1.1, v0 + 3.7)], "#F07A22")
    D.wall("trash_station", "any", D.side("left"), front=0.4, tint="#D83A84"), D.wall("poster", "any", D.side("left"), front=0, tint="#D83A84"), D.wall("poster", "any", D.side("left"), front=0, tint="#F07A22")
    D.look = {**D.look, "shop_lamp": "downlight", "wood": "#D83A84"}


def burgers(D):
    """A griddle and fryers in sight behind a red counter, black and white floor, booths under the glass."""
    D.__class__ = Guests
    paint(D, "east_check_black", "#F4F0E6/plaster", right="east_tile_red")
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["counter_plain", "counter_plain", "counter_plain"], u1 - 1.75, v1 - 1.45, 270, tint="#C9211E", tint2="#E8E8E4")
    if len(c) > 2:
        D.on(c[1], "till", 0, 0, 180), D.on(c[0], "east_burger", 0.2, 0.08), D.on(c[2], "drinks_machine", 0, 0, 180), D.on(c[0], "trays", -0.3, 0)
    behind(D, "right", [("fryer", (), None), ("fryer", (), None), ("east_griddle", (), "hood_kitchen"), ("table_prep", (("trays", -0.4, 0.3), ("east_burger", 0.3, 0.3)), None)], front=0.4)
    lamps(D, "menu_board", [(u1 - 1.95, v0 + 2.9)], a=270)
    booths(D, [(u0 + u, v0 + 0.05) for u in (2.0, 3.85)], 180, ([("east_burger", 0.0, 0.8, 90), ("cup_paper", 0.25, 0.4, 0)], [("condiments", 0.05, 0.25, 0), ("east_burger", 0.0, 0.8, 270)]), tint="#C9211E", tint2="#E8E8E4")
    for i, (u, v) in enumerate(((1.5, 3.4), (3.9, 2.65))):
        table(D, "table_cafe_square", u0 + u, v0 + v, 90, "chair_stack", 2, (("east_burger", 0, 0.12), ("cup_paper", 0.25, -0.1)), _tint="#E8E8E4", tint="#F8C51C")
    lamps(D, "pendant_dome", [(u0 + 2.0, v0 + 0.8), (u0 + 3.85, v0 + 0.8), (u0 + 1.5, v0 + 3.4), (u0 + 3.9, v0 + 2.65)], "#C9211E")
    lamps(D, "downlight", [(u1 - 0.9, v0 + 1.4), (u1 - 0.9, v0 + 3.6), (u1 - 3.0, v0 + 2.6)])
    D.wall("east_board_burger", "any", D.side("left") + D.side("back"), front=0), D.wall("poster", "any", D.side("back"), front=0, tint="#F8C51C")
    D.wall("trash_station", "any", D.side("back"), front=0.4, tint="#C9211E")
    D.look = {**D.look, "wood": "#C9211E"}
    ends(D, hooks=())


def tandoor(D):
    """A clay oven and pans behind a counter at the end of a narrow room, a bench of booths, brass lanterns, saffron and wine red."""
    D.__class__ = Guests
    paint(D, "east_tile_terra", "#E9C37A/plaster", back="#7A2430/plaster", right="#7A2430/plaster")
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["counter_plain", "east_chafers", "counter_plain"][: int((u1 - u0 - 0.75) / 1.2)], u0 + 0.65, v1 - 2.3, 0, tint="#5A2D22", tint2="#2E2A28")
    if len(c) > 2:
        D.on(c[2], "till", 0.1, 0, 180), D.on(c[2], "trays", -0.38, 0), D.on(c[0], "east_flatbread", -0.1, 0)
    D.spot("east_tannour", u0 + 0.6, v1 - 0.6, 0, tint="#C99A6C")
    behind(D, "back", [("table_prep", (("east_flatbread", -0.4, 0.3), ("flats_bowls", 0.3, 0.3)), "east_pans"), ("sink_commercial", (), None)], front=0.45)
    lamps(D, "menu_board", [((u0 + u1) / 2, v1 - 2.5)])
    booths(D, [(u1 - 0.03, v0 + v) for v in (2.9, 4.75, 6.6)], 270, ([("east_thali", 0.0, 0.8, 90), ("east_thali", 0.0, 0.4, 270)], [("candle_jar", 0.0, 0.5, 0)], [("east_flatbread", 0.0, 0.75, 0), ("glasses_row", 0.0, 0.3, 90)]), tint="#7A2430", tint2="#4A2E22")
    for i, (u, v, a) in enumerate(((2.2, 1.3, 90), (0.62, 4.2, 0), (0.62, 6.2, 0))):
        table(D, "table_cafe_square", u0 + u, v0 + v, a, "chair_dining", 2, (("east_thali", 0, 0.12),) if i % 2 == 0 else (("flowers", 0, 0),), _tint="#4A2E22", tint="#D9722E", tint2="#4A2E22")
    lamps(D, "east_lantern", [(u1 - 0.8, v0 + v) for v in (2.9, 4.75, 6.6)] + [(u0 + 0.8, v0 + v) for v in (4.2, 6.2)] + [(u0 + 2.2, v0 + 1.3)], "#B8863C")
    D.wall("picture_abstract", "any", D.side("left"), front=0, tint="#C9A24B"), D.wall("east_mirror", "any", D.side("left"), front=0, tint="#C9A24B")
    D.wall("plant_palm", "corner", D.side("front"), front=0, tint="#B8863C")
    D.look = {**D.look, "shop_lamp": "downlight", "wood": "#4A2E22"}


def taproom(D):
    """A long bar with many taps, high tables, a wall of glasses, dark boards and brass."""
    D.__class__ = Guests
    paint(D, "east_boards_dark", "#3A4A40/plaster", right="east_brick", back="east_slats_dark")
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["bar_counter"] * 4, u1 - 1.72, v1 - 1.3, 270, tint="#3E2A20", tint2="#6B4630")
    stools(D, c, "stool_bar", 0.62, (-0.6, 0.0, 0.6), tint="#5A3A24", tint2="#B0904E")
    for i, q in enumerate(c):
        D.on(q, ("till", "beer_taps", "beer_taps", "glasses_row")[i], 0.2, -0.06, 180, top=1.08), D.on(q, "east_pitcher", -0.5, 0.12, top=1.08) if i % 2 else D.on(q, "candle_jar", -0.5, 0.14, top=1.08)
    e = max(D.side("right"), key=lambda e: D.r.edge(e)[2])
    o = v1 - D.r.edge(e)[2]
    for v in (3.0, 5.6):
        D.wall("back_bar", v1 - v - o - 0.2, e, front=0.4, tint="#3E2A20", step=0.05) or D.wall("back_bar", "any", [e], front=0.4, tint="#3E2A20", step=0.1)
    D.wall("east_board_burger", v0 + 1.9 - o, e, front=0, tint="#3E2A20"), D.wall("picture_landscape", v0 + 3.6 - o, e, front=0, tint="frame")
    for i, v in enumerate((3.6, 5.9, 8.2)):
        t = D.spot("table_high", u0 + 0.42, v0 + v, 90, tint="#6B4630")
        for x in (-0.5, 0.15, 0.68)[: 3 if i else 2]:
            D.at(t, "stool_wood", x, 0.52, 180, tint="#3E2A20")
        D.on(t, "east_pitcher", -0.2, 0), D.on(t, "east_burger", 0.4, 0) if i == 1 else None
    table(D, "table_cafe", u0 + 2.4, v0 + 1.4, 90, "chair_bentwood", 2, (("east_pitcher", 0, 0),), _tint="#6B4630", tint="#3E2A20", tint2="#3E2A20")
    lamps(D, "pendant_cone", [(u1 - 1.9, v1 - 1.4 - 1.5 * i) for i in range(5)] + [(u0 + 0.6, v0 + v) for v in (3.6, 5.9, 8.2)], "#B0904E")
    D.wall("flats_menu", "mid", D.side("back"), front=0, y=-0.2), D.wall("poster", "any", D.side("left"), front=0, tint="#C9982F"), D.wall("picture_set", "any", D.side("left"), front=0), D.wall("coat_hooks", "any", D.side("left"), front=0.2, tint="wood")
    D.look = {**D.look, "shop_lamp": "downlight", "wood": "#3E2A20"}


def kenmore_corner(I, b, s):
    """The burger shop has the west end of the ground floor; one comes in through the door beside its glass. Round the corner a
    clothes shop that is shut for good and a bank: no door of theirs is modelled outside, so one only sees them through the glass."""
    panes(b, [(4.95, 6.6), (6.7, 8.35), (8.45, 10.1), (10.2, 11.2)], y1=3.5)
    def way_in(I, b, room):                                    # straight from behind the front door, not only through the stair hall
        I.door(room("house 1 vestibule 0"), room("house 1 burgers 0"), at=0.86, w=0.78, h=2.1, leaf="#C9211E", glazed=0.85, style="glass")
        cut = lambda q: max(meet(b.inset(0.35), ccw(q)), key=area)
        pale = fin("east_concrete", "#E9E6DF/plaster", "ceiling_grid", "trim_grey")
        c = room_(I, "shut clothes shop", cut([(12.14, -1), (22.5, -1), (22.5, 15.0), (13.5, 15.0), (13.5, 11.75), (12.14, 11.75)]), fin("east_boards_ash", "#ECE8E0/plaster", "ceiling_white", "trim_black", walls={"back": "#7E2A2A/plaster"}))
        k = room_(I, "bank", cut(four(22.62, -1, 36.0, 20.0)), fin("east_tile_slate", "#F1EFEA/plaster", "ceiling_grid", "trim_grey", walls={"left": "#1F2F66/plaster"}))
        o = room_(I, "bank offices", cut(four(13.5, 20.12, 36.0, 34.0)), pale)
        shut = dict(state="shut", leaf="door_dark", style="flush")
        I.door(room("house 1 stair hall 0"), c, at=9.6, **shut), I.door(c, k, at=11.5, **shut), I.door(k, o, at=23.6, **shut)
        dress(I, b, c, more.empty_shop), dress(I, b, k, more.bank_hall), dress(I, b, o, more.bank_offices)
    return dict(s, uses={**s["uses"], ("front", 0): ("burgers", "shop", burgers)}, after=way_in)


def doughnut_house(I, b, s):
    """Doughnuts in the east half, a corner store in the west half."""
    panes(b, [(2.86, 4.2), (4.32, 5.7), (5.82, 7.2), (8.42, 9.8), (9.92, 11.3), (11.42, 12.8)])
    return s


def one_shop(I, b, s):
    """A narrow house of the 470s and 480s with its glass beside the door."""
    n, a, z = 3, 2.95, b.W - 0.55
    w = (z - a) / n
    panes(b, [(a + w * i + 0.05, a + w * (i + 1) - 0.05) for i in range(n)])
    return s


ROWS = {"way/825276176": one_shop, "way/825276180": one_shop, "way/485214630": kenmore_corner, "way/29745294": doughnut_house}
_sets.SHOPS.update(doughnuts=doughnuts, tandoor=tandoor, taproom=taproom)
