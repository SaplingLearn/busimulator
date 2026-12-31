"""The restaurants of Commonwealth Avenue east of the river bridge and of Kenmore Square, as rooms to walk into.

Which house holds what kind of place, open or shut: refs/survey/signs.md and tools/closeup/signs_table.py. Doors, glass and
outlines are the outside's own (facades.json). What stands inside is invented after the kind of place that the sign names:
every layout, colour and lamp here is an ESTIMATE. No names, no logos: boards carry blank bars or a plain word of the trade.
Each has a trade's own counter, floor, seats and light, so that no two look alike:

    way/29650741     the hotel on the square: its lobby and breakfast room, a sushi bar, an oyster house, a camera shop. The brasserie
                     is shut for good: one sees the cleared room; so is the shop before it, whose tenant is not known
    way/825276179    pizza and coffee to eat at the window, a chequered floor
    way/825276169    a Yemeni kitchen: low seats along the wall, bread from a clay oven
    way/29952155     hot pot under the tower at 580: a pot in the middle of every table, a bar of sauces; round it what the
                     residents share (the front has one door only: they go through the restaurant), and the floors of studios
    way/29716750     636 Beacon: behind one hall a skewer house, a curry house and a Korean chicken house
    relation/20512578  Warren Towers, the shops of the podium only: coffee, sushi bowls, cash machines, a corner store, sandwiches;
                     the lobby of the main entrance, the dining hall on the fourth floor (_warren_dining.py), and the floors 5 to 18 of
                     the two towers that are in use (the third is being rebuilt)
"""
import math

from . import _plans, _sets
from ._block import G
from ._builder import PlanError
from ._dorm_floors import raise_floors
from ._dorm_sheets_east import STUDIOS, WARREN
from ._dress import Dress
from . import _dorm_rooms as dorm, _food_east_kit, _food_rooms as more, _warren_dining
from ._food_kit import House, KITCHEN, MATERIALS, WASH, behind, booths, chairs, ends, fin, glass_over, kitchen, lamps, line, run, stools, store, table, washroom  # noqa: F401
from ._plans import doors_first

HERE = {}
MATERIALS = {**MATERIALS, **_warren_dining.MATERIALS}


def parts(K):                                              # this area's own furniture
    _food_east_kit.parts(K), _warren_dining.parts(K)


def four(u0, v0, u1, v1):
    return [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]


def draws(ref):
    def f(fn):
        HERE[ref] = fn
        return fn
    return f


# ---- Kenmore Square: the hotel ------------------------------------------------------------------------------------------

@draws("way/29650741")
def hotel(I, b):
    P = House(I, b, "T7", "U4", "S")
    P.floors((0.02, 4.6))
    glass_over(b, foot=0.78, door_foot=0.47)
    # the sushi bar behind the two arches beside the way into the station
    s = P.room(0, "sushi bar", "room", (42.45, None, 50.32, 15.4), sushi_bar, opts=fin("east_boards_ash", "#E6DCC8/plaster", "#3B332D/plaster", "trim_dark", walls={"back": "east_slats"}))
    k = P.room(0, "sushi kitchen", "kitchen", (42.45, 15.52, 47.0, 20.4), kitchen, opts=dict(KITCHEN, h=3.2))
    w = P.room(0, "sushi washroom", "bath", (47.12, 15.52, 50.32, 17.7), washroom, opts=dict(WASH, h=2.7))
    I.entry(s, b.doors[3])
    P.door(s, k, at=46.3, w=0.9, leaf="door_wood", style="vision"), P.door(s, w, at=48.2, leaf="door_wood", style="flush")
    # the oyster house: the pavilion at the east end, three windows to the side street
    o = P.room(0, "oyster house", "room", (None, None, 10.2, 18.6), oyster_house,
               opts=fin("east_tile_hex", "#2F4A4C/plaster", "east_tin", "oak_dark", dado=("east_tile_white", 1.5), crown="#E6DDC8", h=4.86))
    k = P.room(0, "oyster kitchen", "kitchen", (None, 18.72, 6.6, 26.2), kitchen, "fryer", opts=dict(KITCHEN, h=3.4))
    w = P.room(0, "oyster washroom", "bath", (6.72, 18.72, 10.2, 21.0), washroom, opts=dict(WASH, h=2.7))
    I.entry(o, b.doors[0], glazed=1.0, style="glass")
    P.door(o, k, at=5.4, w=0.95, leaf="door_dark", style="vision"), P.door(o, w, at=8.4, leaf="door_dark", style="panel")
    q = P.room(0, "oyster store", "cellar", (None, 26.32, 6.6, 33.9), store, opts=dict(KITCHEN, h=3.4))
    P.door(k, q, at=5.4, w=0.95, leaf="door_dark")
    # the hotel: the lobby at the canopy and the room for breakfast beside it
    h = P.room(0, "hotel lobby", "hall", (10.32, None, 28.25, 13.0), more.hotel_lobby, opts=fin("east_tile_cream", "#D9CDB4/plaster", "#EFEAE0/plaster", "oak_dark", dado=("#5A3E2C/wood", 1.1), crown="#E6DDC8", h=4.86, walls={"back": "#5A3E2C/wood"}))
    f = P.room(0, "breakfast room", "room", (28.75, None, 36.0, 13.0), more.breakfast_room, opts=fin("east_boards_ash", "#C9D2CE/plaster", "#EFEAE0/plaster", "oak_dark", dado=("#EDE8DC/wood", 1.0)))
    I.entry(h, b.doors[1], glazed=1.0, style="glass"), I.entry(f, b.doors[2], glazed=1.0, style="glass")
    P.gap(h, f, at=9.5, w=1.8, h=2.5)
    w = P.room(0, "hotel washroom", "bath", (10.32, 13.12, 13.0, 15.6), washroom, opts=dict(WASH, h=2.7))
    n = P.room(0, "hotel office", "room", (13.12, 13.12, 21.0, 18.0), more.staff_room, opts=fin("east_boards_ash", "#E6DCC8/plaster", h=3.2))
    P.door(h, w, at=12.2, leaf="door_dark", style="panel"), P.door(h, n, at=20.2, leaf="door_dark", style="panel")
    # the camera shop, the empty shop and the brasserie that is shut: doors that nobody opens, but glass to look through
    c = P.room(0, "camera shop", "room", (50.44, None, 66.7, 15.0), more.camera_shop, opts=fin("east_concrete", "#F1EFEA/plaster", "east_black", "trim_black", walls={"back": "#F2C61F/plaster"}))
    I.entry(c, b.doors[4], glazed=1.0, style="glass")
    e = P.room(0, "empty shop", "room", (66.82, None, 75.0, 14.0), more.empty_shop, opts=fin("east_concrete", "#D9D5CB/plaster", "#EDEAE2/plaster", "trim_grey"))
    r = P.room(0, "shut brasserie", "room", (75.12, None, None, 22.4), more.cleared_restaurant, opts=fin("east_tile_hex", "#7E2A2A/plaster", "#D9C9A6/plaster", "oak_dark", dado=("#3E2A20/wood", 1.3), crown="#B08A3E"))
    k = P.room(0, "shut kitchen", "kitchen", (91.6, 22.52, None, None), more.cleared_kitchen, opts=dict(KITCHEN, h=4.45))
    s = dict(state="shut", leaf="door_dark", style="flush")
    P.door(c, e, at=12.0, **s), P.door(e, r, at=12.0, **s), P.door(r, k, at=93.0, w=0.95, **s)
    P.dress()


def sushi_bar(D):
    """Eleven stools before the cooks along the right wall, booths on the left, small tables down the middle."""
    I, r = D.I, D.r
    u0, v0, u1, v1 = r.rect
    c = run(D, ["east_sushi_bar"] * 5, u1 - 1.98, v0 + 7.8, 270, tint="#C9A878", tint2="#A9794A")
    c += run(D, ["counter_plain"], u1 - 1.98, v0 + 1.75, 270, tint="#5A3E2C", tint2="#3A3634")
    D.on(c[-1], "till", 0.1, 0.0, 180), D.on(c[-1], "flats_bamboo", -0.4, 0.1)
    stools(D, c[:5], "stool_bar", 0.75, (-0.3, 0.3), tint="#2E3A52", tint2="#8C9196")
    for i, q in enumerate(c[:5]):
        D.on(q, "east_sushi", -0.28, 0.30, 180, top=1.06) if i % 3 != 1 else D.on(q, "flats_bowls", 0.3, 0.30, 180, top=1.06)
        D.on(q, "east_soy", 0.02, 0.38, top=1.06) if i % 2 else None
    behind(D, "right", [("fridge_reach", (), None), ("table_prep", (("flats_bowls", -0.4, 0.3), ("east_sushi", 0.3, 0.3)), "east_sake"), ("sink_commercial", (), "east_slips"), ("table_prep", (("cooktop_pan", 0.4, 0.3), ("flats_bottle_rack", -0.3, 0.3)), "east_sake")], front=0.35)
    booths(D, [(u0 + 0.03, v0 + v) for v in (2.9, 4.72, 6.54)], 90,
           ([("east_sushi", 0.0, 0.75, 90), ("east_soy", 0.1, 0.25, 0)], [("east_sushi", -0.05, 0.85, 80), ("flats_bowls", 0.0, 0.35, 90)], [("east_soy", 0.0, 0.25, 0)]), tint="#2E3A52", tint2="#B98C5C")
    for i, v in enumerate((v0 + 3.0, v0 + 4.95, v0 + 6.9)):
        table(D, "table_cafe_square", u0 + 3.1, v, 0, "chair_bentwood", 2, (("east_sushi", 0.0, 0.14, 0), ("mug", -0.22, -0.18)) if i != 1 else (("flats_bamboo", 0, 0),), _tint="#A9794A", tint="#3B2A20", tint2="#3B2A20")
    D.spot("desk_concierge", u0 + 1.0, v0 + 0.85, 180, tint="#5A3E2C")
    D.wall("east_neon_fish", "mid", D.side("back"), front=0, y=0.35)
    lamps(D, "east_noren_low", [(u1 - 2.05, v0 + v) for v in (4.4, 6.6)], "#2E3A52", 270)
    lamps(D, "flats_lantern_big", [(u0 + 0.9, v0 + 2.9), (u0 + 0.9, v0 + 4.72), (u0 + 0.9, v0 + 6.54), (u0 + 3.1, v0 + 1.2)], "#F0DDB4")
    lamps(D, "flats_lantern_big", [(u0 + 3.1, v0 + 3.0), (u0 + 3.1, v0 + 4.95), (u0 + 3.1, v0 + 6.9)], "#E9C98A")
    lamps(D, "track_spots", [(u1 - 0.75, v0 + 3.0), (u1 - 0.75, v0 + 5.6), (u1 - 2.6, v0 + 8.5)], "#2E2D2D", 90)
    D.wall("plant_palm", "corner", D.side("front"), front=0, tint="#3A3634")
    D.pictures(2, ("picture_landscape",), D.side("left"))
    D.look["wood"] = "#5A3E2C"
    ends(D)


def oyster_house(D):
    """White tiles and dark green, a marble bar with shells on ice, a wall of bottles, booths at the side windows."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["east_raw_bar"] * 3, u1 - 2.02, v0 + 14.2, 270, tint="#EDEBE4", tint2="#D8D5CC")
    c += run(D, ["bar_counter"] * 4, 0, 0, 0, c[-1:], tint="#3E2A20", tint2="#D8D5CC")
    stools(D, c[:3], "stool_bar", 0.75, (-0.3, 0.3), tint="#5A2E22", tint2="#B0904E")
    stools(D, c[3:], "stool_bar", 0.62, (-0.6, 0.0, 0.6), tint="#5A2E22", tint2="#B0904E")
    for i, q in enumerate(c[3:]):
        D.on(q, "beer_taps", 0, -0.05, 180, top=1.08) if i == 1 else D.on(q, ("glasses_row", "till", "glasses_row")[i % 3], 0.4, -0.12, 180, top=1.08)
        D.on(q, "east_oysters", -0.45, 0.1, top=1.08) if i in (0, 2) else None
    for i, q in enumerate(c[:3]):
        D.on(q, "east_oysters" if i == 1 else "condiments", 0.1, 0.33, top=1.06)
    e = max(D.side("right"), key=lambda e: D.r.edge(e)[2])
    for t in (3.3, 5.75, 8.2):
        D.wall("back_bar", t, e, front=0.4, tint="#3E2A20", step=0.05)
    behind(D, e, ["fridge_reach"], front=0.3)
    D.wall("sink_commercial", 12.2, e, front=0.4), D.wall("east_board_oyster", 11.0, e, front=0, y=0.55, tint="#3E2A20"), D.wall("east_board_fish", 13.0, e, front=0, y=0.55, tint="#3E2A20")
    booths(D, [(u0 + 0.05, v) for v in (v0 + 4.1, v0 + 5.98, v0 + 7.86, v0 + 9.74, v0 + 11.62, v0 + 13.5)], 90,
           ([("place_setting", 0.0, 0.8, 90), ("east_oysters", 0.0, 0.42, 0)], [("condiments", 0.05, 0.25, 0), ("glasses_row", 0.0, 0.7, 90)], [("flowers", 0.0, 0.3, 0), ("place_setting", 0.02, 0.85, 90)]), tint="#4E6E62", tint2="#4A3226")
    for i, (u, v, a) in enumerate(((3.3, 4.3, 0), (3.3, 6.5, 0), (3.3, 8.7, 0), (3.3, 10.9, 0), (3.3, 13.1, 0), (5.3, 5.4, 0), (5.3, 7.6, 0), (5.3, 9.8, 0), (5.3, 12.0, 0))):
        table(D, "table_cafe" if i % 3 else "table_cafe_square", u0 + u, v0 + v, a, "chair_bentwood", 2, ((("east_oysters", 0, 0),), (("place_setting", 0.05, 0.16), ("candle_jar", -0.2, -0.1)), (("flowers", 0, 0), ("glasses_row", 0, 0.2)))[i % 3],
              _tint="#E2E0D8", tint="#3E2A20", tint2="#3E2A20")
    D.spot("desk_concierge", u0 + 6.9, v0 + 1.4, 180, tint="#3E2A20")
    lamps(D, "pendant_globe_large", [(u1 - 2.1, v0 + v) for v in (3.2, 5.2, 7.2, 9.2, 11.2, 13.2)], "#B0904E")
    lamps(D, "pendant_school", [(u0 + u, v0 + v) for v in (2.2, 5.4, 8.6, 11.8, 15.2) for u in (1.2, 4.3)], "#6B5330")
    D.wall("east_mirror", "mid", D.side("back"), front=0, y=0.4, tint="#B0904E")
    for t in (0.15, 0.85):
        D.wall("plant_palm", "corner", D.side("back") + D.side("front"), front=0, tint="#2F4A4C")
    D.pictures(3, ("picture_landscape", "picture_set"), D.side("back") + D.side("left"))
    D.wall("umbrella_stand", "corner", D.side("front"), front=0)
    D.look["wood"] = "#3E2A20"
    ends(D)


# ---- 472 and 468 Commonwealth Avenue --------------------------------------------------------------------------------------

@draws("way/825276179")
def pizza_cafe(I, b):
    """One door holds both boards of the front (the smoke shop's stays a board): behind it the pizza cafe, two steps up."""
    P = House(I, b, "T7", "U4", "S")
    d = b.doors[0]
    P.floors((d.y, 4.4))
    doors_first(I, b)
    r = P.room(0, "pizza cafe", "room", (None, None, None, 14.6), pizza_room, opts=fin("east_check_red", "#EFE3C8/plaster", "#2F4A3A/plaster", "#23402F", walls={"left": "east_brick"}, dado=None))
    k = P.room(0, "pizza kitchen", "kitchen", (3.1, 14.72, None, None), kitchen, opts=dict(KITCHEN, h=3.3))
    w = P.room(0, "pizza washroom", "bath", (None, 14.72, 2.98, 16.9), washroom, opts=dict(WASH, h=2.6))
    s = P.room(0, "pizza store", "cellar", (None, 17.02, 2.98, None), store, opts=dict(KITCHEN, h=2.9))
    I.entry(r, d)
    P.door(r, k, at=6.3, w=0.9, leaf="door_steel", style="vision"), P.door(r, w, at=1.4, leaf="#23402F"), P.door(k, s)
    P.dress()


def pizza_room(D):
    """Pies under warm lamps, the oven in sight behind them, stools at the window, small tables along the bricks."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["east_pizza_case", "east_pizza_case", "counter_plain", "counter_pastry"], u0 + 2.75, v0 + 8.7, 0, tint="#8E2C26", tint2="#E8E2D2")
    if len(c) > 2:
        D.on(c[2], "till", 0.25, 0.0, 180), D.on(c[2], "east_boxes", -0.33, -0.05)
    D.on(c[0], "east_boxes", 0, -0.1, 8, top=1.34)
    behind(D, "back", [("oven_pizza", (), None), ("table_prep", (("trays", -0.5, 0.3), ("flats_bowls", 0.3, 0.3)), None), ("sink_commercial", (), None)], front=0.6)
    e = max(D.side("right"), key=lambda e: D.r.edge(e)[2])
    L = D.r.edge(e)[2]
    q = D.wall("counter_plain", v0 + 11.3 - D.r.edge(e)[0][1], e, front=0.6, step=0.05, tint="#23402F", tint2="#E8E2D2")
    D.on(q, "espresso_machine", -0.15, 0, 180, tint="#8E2C26"), D.on(q, "coffee_grinder", 0.4, 0)
    D.wall("fridge_drinks", v0 + 7.4 - D.r.edge(e)[0][1], e, front=0.6, step=0.05, tint="#8E2C26")
    lamps(D, "menu_board", [(u0 + 3.0, v0 + 8.4), (u0 + 5.6, v0 + 8.4)])
    for i, u in enumerate((3.0, 5.0)):                              # the window ledge
        t = D.spot("table_high", u0 + u, v0 + 0.36, 0, tint="#7A5233")
        for x in (-0.55, 0.05, 0.6):
            D.at(t, "stool_wood", x, -0.52, 0, tint="#8E2C26")
        D.on(t, "east_slice", -0.5, 0.0, 180), D.on(t, "laptop" if i else "cup_paper", 0.2, -0.05, 180)
    for i, v in enumerate((3.4, 5.4)):
        table(D, "table_cafe_square", u1 - 0.95, v0 + v, 0, "chair_stack", 2, (("east_pizza", 0, 0),) if i else (("east_slice", -0.1, 0.14, 0), ("east_slice", 0.05, -0.16, 180)), _tint="#E8E2D2", tint="#23402F", tint2="#23402F")
    for i, v in enumerate((3.2, 5.1, 7.0)):
        table(D, "table_cafe_square", u0 + 2.2 if v < 4 else u0 + 0.62, v0 + v, 0, "chair_stack", 2, ((("east_slice", 0.0, 0.14, 0),), (("condiments", 0, 0), ("cup_paper", 0.1, -0.2)), (("east_pizza", 0, 0),))[i], _tint="#E8E2D2", tint="#8E2C26", tint2="#8E2C26")
    D.wall("east_board_pizza", v0 + 11.0, D.side("left"), front=0, y=0.3, tint="#23402F") or D.wall("east_board_pizza", "mid", D.side("left"), front=0, y=0.3, tint="#23402F")
    for t in (3.5, 6.2):
        D.wall("flats_string", t, D.side("left"), front=0, y=0.6)
    lamps(D, "pendant_dome", [(u0 + 2.2, v0 + 1.8), (u0 + 5.2, v0 + 1.8), (u0 + 1.2, v0 + 5.0), (u1 - 1.2, v0 + 4.4), (u0 + 3.6, v0 + 5.0)], "#8E2C26")
    lamps(D, "track_spots", [(u0 + 4.3, v0 + 10.6), (u0 + 2.2, v0 + 12.6), (u0 + 5.4, v0 + 12.6)], "#2E2D2D")
    D.wall("trash_station", "any", D.side("left"), front=0.5)
    D.wall("poster", "any", D.side("left"), front=0, tint="#C9A24A"), D.wall("poster", "any", D.side("right"), front=0, tint="#3F6E86")
    D.wall("plant_snake", "corner", D.side("front"), front=0, tint="#8E2C26")
    D.look["wood"] = "#23402F"
    ends(D)


@draws("way/825276169")
def yemeni(I, b):
    """The front room of the house, two steps up; the kitchen where the house widens behind."""
    P = House(I, b, "T7", "U4", "S")
    d = b.doors[0]
    P.floors((d.y, 3.4))
    doors_first(I, b)
    r = P.room(0, "Yemeni kitchen", "room", (None, None, None, 13.6), yemeni_room, opts=fin("east_tile_terra", "#EFE8DA/plaster", "#E6DDC8/plaster", "walnut", dado=("#8A4A34/plaster", 0.95)))
    k = P.room(0, "bread kitchen", "kitchen", (None, 14.32, 5.7, None), kitchen, opts=dict(KITCHEN, h=3.2))
    w = P.room(0, "washroom", "bath", (5.82, 13.72, None, 16.0), washroom, opts=dict(WASH, h=2.6))
    s = P.room(0, "store", "cellar", (5.82, 16.12, None, None), store, opts=dict(KITCHEN, h=2.9))
    I.entry(r, d)
    P.door(r, w, at=7.6, leaf="door_dark"), P.door(k, s)
    try:
        P.door(r, k, at=3.0, w=0.9, leaf="door_dark", style="vision")
    except PlanError:
        P.door(w, k)
    P.dress()


def yemeni_room(D):
    """Low seats with cushions along the right wall, tables on the left, coloured half-moon windows, bread out of a clay oven."""
    u0, v0, u1, v1 = D.r.rect
    e = max(D.side("right"), key=lambda e: D.r.edge(e)[2])
    o = D.r.edge(e)[0][1]
    for i, v in enumerate((2.6, 4.12, 5.64, 7.16, 8.68)):
        m = D.wall("east_majlis", v0 + v - o, e, front=0, tint="#7A2430", tint2="#C9982F", step=0.02)
        if i % 2 == 0:
            q = D.at(m, "east_table_low", 0, 1.27, tint="#B0904E", tint2="#5A3E2C")
            D.on(q, ("east_tea", "east_mandi")[(i // 2) % 2], 0, 0, 90, top=0.44)
    for v in (3.36, 5.64, 7.92):
        D.wall("east_qamariya", v0 + v - o, e, front=0, y=-0.12, step=0.02)
    for i, v in enumerate((2.5, 4.6, 6.7, 8.8)):
        table(D, "table_canteen", u0 + 0.95 + (0.35 if i == 0 else 0), v0 + v, 0, "chair_dining", 2 if i == 0 else "4long", ((("east_tea", 0, 0),), (("east_mandi", 0.0, 0.0), ("east_flatbread", -0.42, 0.0)), (("condiments", 0, 0), ("east_flatbread", 0.3, 0.05)), (("east_mandi", 0.1, 0), ("east_tea", -0.36, 0.1)))[i],
              _tint="#6B4630", tint="#B98A3E", tint2="#5A3E2C")
    c = run(D, ["counter_plain", "counter_plain"], u0 + 0.75, v0 + 11.15, 0, tint="#8A4A34", tint2="#3A2C26")
    if c:
        D.on(c[0], "till", 0.2, 0, 180), D.on(c[-1], "east_flatbread", 0.1, 0.0), D.on(c[0], "east_tea", -0.35, 0.05)
    D.spot("east_tannour", u0 + 3.3, v1 - 0.62, 0, tint="#C99A6C")
    behind(D, "back", [("table_prep", (("east_flatbread", -0.4, 0.3), ("east_flatbread", 0.1, 0.32), ("flats_bowls", 0.6, 0.3)), "east_pans")], front=0.5)
    lamps(D, "menu_board", [(u0 + 1.4, v0 + 10.9)])
    lamps(D, "east_lantern", [(u1 - 1.2, v0 + v) for v in (2.6, 5.64, 8.7)] + [(u0 + 1.0, v0 + v) for v in (3.5, 5.6, 7.8)] + [(u0 + 3.0, v0 + 1.3)], "#B0904E")
    lamps(D, "downlight", [(u0 + 3.3, v0 + v) for v in (3.4, 6.2, 9.2, 11.8)])
    D.wall("flats_shelf_show", "corner", D.side("left"), front=0.1, tint="#5A3E2C")
    D.wall("picture_landscape", "any", D.side("left"), front=0, tint="frame"), D.wall("picture_set", "any", D.side("left"), front=0)
    D.wall("plant_palm", "corner", D.side("front"), front=0, tint="#B0694A"), D.wall("plant_floor", "corner", D.side("front"), front=0, tint="#B0694A")
    D.look["wood"] = "#5A3E2C"
    ends(D)


# ---- 580 Commonwealth Avenue ------------------------------------------------------------------------------------------------

@draws("way/29952155")
def tower_580(I, b):
    """The restaurant behind the one door of the front, with a second room to the west; to the east and behind it what the
    residents share. The flats above stay shut."""
    P = House(I, b, "T7", "U4", "S")
    d = b.doors[0]
    P.floors((0.0, 3.5))
    r = P.room(0, "hot pot", "room", (12.4, None, 25.4, 12.0), hot_pot, opts=fin("east_tile_slate", "#EADFCB/plaster", "east_black", "#3A2420/wood", dado=("#7C1E22/wood", 1.1), walls={"back": "#7C1E22/plaster", "right": "east_slats_dark"}))
    k = P.room(0, "hot pot kitchen", "kitchen", (12.4, 12.12, 20.0, None), kitchen, opts=dict(KITCHEN, h=3.1))
    w = P.room(0, "hot pot washroom", "bath", (20.12, 12.12, 23.0, 14.6), washroom, opts=dict(WASH, h=2.7))
    I.entry(r, d)
    P.door(r, k, at=18.9, w=0.95, leaf="door_dark", style="vision"), P.door(r, w, at=21.6, leaf="door_dark")
    a = P.room(0, "party room", "room", (None, None, 12.28, 12.0), more.party_room, opts=fin("east_tile_slate", "#EADFCB/plaster", "east_black", "#3A2420/wood", dado=("#7C1E22/wood", 1.1), walls={"back": "#7C1E22/plaster"}))
    P.gap(r, a, at=11.0, w=1.5, h=2.4)
    q = P.room(0, "staff room", "room", (None, 12.12, 12.28, None), more.staff_room, opts=fin("east_tile_quarry", "#E9E6DF/plaster", h=3.1))
    P.door(k, q, at=16.0, leaf="door_dark")
    pale, soft = fin("east_concrete", "#E9E6DF/plaster", "ceiling_white", "trim_grey", h=3.2), fin("east_boards_ash", "#E3DDD0/plaster", "ceiling_white", "oak_dark", walls={"left": "#5E7F78/plaster"})
    l = P.room(0, "residents' lounge", "room", (25.52, None, None, 13.0), more.residents_lounge, opts=soft)
    c = P.room(0, "residents' passage", "hall", (25.52, 13.12, 27.2, 21.9), _sets.hall, seat=False, coats=False, opts=pale)
    g = P.room(0, "gym", "room", (27.32, 13.12, None, 21.9), more.gym, opts=dict(pale, floor_mat="east_boards_dark"))
    y = P.room(0, "laundry", "room", (20.12, 22.02, 30.6, None), more.wash_room, opts=dict(pale, floor_mat="east_tile_cream"))
    z = P.room(0, "bicycle room", "cellar", (30.72, 22.02, None, None), more.bicycle_room, opts=pale)
    d = dict(leaf="door_oak", style="vision")
    P.door(r, l, at=11.0, w=0.95, **d), P.door(l, c, at=26.4, **d), P.door(c, g, at=17.6, **d), P.door(c, y, at=26.4, **d), P.door(y, z, at=24.4, **d)
    raise_floors(I, b, {k: (3.7 + 3.075 * (k - 1), 2.65, str(k + 1), STUDIOS) for k in range(1, 11)}, dict(accent="#5E7F78", accent2="#C9A06C"), {"lift hall": ("A", [(0, c, "left", (25.52, 19.0))])})
    P.dress()


def hot_pot(D):
    """A pot in the middle of every table, booths on both sides with lamps hung low over them, sauces to mix at a bar."""
    u0, v0, u1, v1 = D.r.rect
    pot = ("east_hotpot", 0.0, 0.62, 90)
    t = dict(tint="#7C1E22", tint2="#4A3026")
    booths(D, [(u0 + 0.03, v0 + v) for v in (1.3, 3.2, 5.1, 7.0)], 90, ([pot], [pot, ("east_soy", 0.55, 0.3, 90)]), **t)
    booths(D, [(u1 - 0.03, v0 + v) for v in (1.3, 3.2, 5.1, 7.0)], 270, ([pot, ("east_soy", 0.55, 0.3, 90)], [pot]), **t)
    for i, (u, v) in enumerate(((4.0, 4.0), (4.0, 6.4), (8.9, 4.0), (8.9, 6.4), (3.4, 1.6), (9.6, 1.6))):
        table(D, "table_canteen", u0 + u, v0 + v, 0, "chair_dining", "4long", (("east_hotpot", 0, 0),), _tint="#4A3026", tint="#B98A3E", tint2="#3A2420")
    c = run(D, ["east_sauce_bar", "east_sauce_bar"], u0 + 5.9, v0 + 6.0, 0, tint="#7C1E22", tint2="#2E2A28")
    k = run(D, ["counter_plain", "counter_plain"], u0 + 8.6, v1 - 1.5, 0, tint="#4A3026", tint2="#2E2A28")
    if k:
        D.on(k[0], "till", 0.1, 0, 180), D.on(k[-1], "flats_bamboo", 0.2, 0)
    D.wall("fridge_drinks", "any", D.side("back"), front=0.6, tint="#7C1E22"), D.wall("east_sake", 1.6, D.side("back"), front=0), D.wall("flats_menu", "any", D.side("back"), front=0, y=-0.2)
    lamps(D, "east_lantern_low", [(u0 + 0.75, v0 + v) for v in (1.3, 3.2, 5.1, 7.0)] + [(u1 - 0.75, v0 + v) for v in (1.3, 3.2, 5.1, 7.0)], "#B8863C")
    lamps(D, "flats_lantern_big", [(u0 + u, v0 + v) for u, v in ((4.0, 4.0), (4.0, 6.4), (8.9, 4.0), (8.9, 6.4), (6.5, 2.0), (6.5, 9.2))], "#D9472F")
    lamps(D, "downlight", [(u0 + 6.5, v0 + v) for v in (4.0, 6.2)] + [(u1 - 2.6, v1 - 0.8)])
    D.pictures(2, ("picture_landscape", "picture_abstract"), D.side("left") + D.side("right"))
    D.wall("plant_palm", "corner", D.side("back"), front=0, tint="#7C1E22"), D.wall("plant_floor", "corner", D.side("front"), front=0, tint="#7C1E22")
    D.look["wood"] = "#3A2420"
    ends(D)


# ---- 636 Beacon Street -----------------------------------------------------------------------------------------------------------

@draws("way/29716750")
def beacon_636(I, b):
    """The front door leads into a hall that three restaurants share; the flats above and behind stay shut."""
    P = House(I, b, "T7", "U4", "S", trim="trim_dark")
    P.floors((0.0, 4.1))
    doors_first(I, b)
    h = P.room(0, "shared hall", "hall", (8.72, None, 11.0, 17.0), shared_hall, opts=fin("east_tile_slate", "#D9D3C6/plaster", "#EDEAE2/plaster", "trim_dark", dado=("#3B3532/wood", 1.2)))
    I.entry(h, b.doors[0])
    z = P.room(0, "skewer house", "room", (None, None, 8.58, 11.0), izakaya, opts=fin("east_boards_dark", "#C9B28C/plaster", "east_black", "trim_dark", walls={"left": "east_slats_dark", "back": "east_brick_black"}))
    c = P.room(0, "curry house", "room", (None, 11.14, 8.58, 23.2), curry_house, opts=fin("east_tile_cream", "#D98F3A/plaster", "#F0E4CC/plaster", "#6B2A2E/wood", dado=("#6B2A2E/wood", 1.1), crown="#C9A24B"))
    k = P.room(0, "Korean chicken", "room", (11.14, None, None, 14.2), korean_chicken, opts=fin("east_concrete", "#E9E6DF/plaster", "east_black", "trim_black", dado=("#2E2D2D/plaster", 1.0), walls={"back": "east_tile_red", "right": "brick_white"}))
    ck = P.room(0, "curry kitchen", "kitchen", (None, 23.32, 8.58, 28.4), kitchen, opts=dict(KITCHEN, h=3.2))
    kk = P.room(0, "chicken kitchen", "kitchen", (14.0, 14.32, None, 19.6), kitchen, "fryer", "fryer", opts=dict(KITCHEN, h=3.2))
    w1 = P.room(0, "washroom", "bath", (11.14, 14.32, 13.88, 16.9), washroom, opts=dict(WASH, h=2.7))
    pr = P.room(0, "cold kitchen", "kitchen", (11.14, 19.72, None, 26.6), kitchen, opts=dict(KITCHEN, h=3.6))
    sr = P.room(0, "staff room", "room", (11.14, 26.72, None, None), more.staff_room, opts=fin("east_tile_quarry", "#E9E6DF/plaster", h=3.6))
    cs = P.room(0, "curry store", "cellar", (None, 28.52, 11.02, None), store, opts=dict(KITCHEN, h=3.6))
    P.door(kk, pr, at=16.0, w=0.9, leaf="door_steel", style="vision"), P.door(pr, sr, at=13.0, leaf="door_dark"), P.door(ck, cs, at=6.8, leaf="door_steel")
    st = P.room(0, "skewer store", "cellar", (8.72, 17.14, 11.0, 20.0), store, opts=dict(KITCHEN, h=2.9))
    lf = dict(leaf="door_dark", style="glass", glazed=0.85, w=1.0, h=2.2)
    P.door(h, z, at=3.2, **lf), P.door(h, c, at=13.0, **lf), P.door(h, k, at=3.2, **lf)
    P.door(h, w1, at=15.6, leaf="door_dark"), P.door(h, st, at=9.9, leaf="door_dark")
    P.door(c, ck, at=6.8, w=0.9, leaf="door_steel", style="vision"), P.door(k, kk, at=16.0, w=0.9, leaf="door_steel", style="vision")
    I.sign(h, "left", 3.2, 2.45, 1.1, 0.22, "SKEWERS", mat="#F1E6D0", board="#1B1B1D"), I.sign(h, "right", 3.2, 2.45, 1.1, 0.22, "CHICKEN", mat="#F1E6D0", board="#C8282B"), I.sign(h, "left", 13.0, 2.45, 1.1, 0.22, "CURRY", mat="#1B1B1D", board="#F2EFE8")
    P.shut(h, "right", 9.0, leaf="door_dark")
    P.dress()


def shared_hall(D):
    u0, v0, u1, v1 = D.r.rect
    D.wall("mailboxes", v0 + 6.2, D.side("right"), front=0.4, tint="#8C9196") or D.wall("mailboxes", "any", front=0.4)
    D.wall("bench_wood", "any", D.side("left"), front=0.7, tint="#6B4630")
    D.wall("umbrella_stand", "any", front=0.1), D.wall("plant_snake", "corner", front=0, tint="#3A3634")
    D.spot("doormat", (u0 + u1) / 2, v0 + 0.9, 0)
    D.wall("noticeboard", "any", front=0), D.wall("picture_abstract", "any", front=0), D.wall("picture_set", "any", front=0)
    lamps(D, "pendant_globe", line(((u0 + u1) / 2, v0 + 1.6), ((u0 + u1) / 2, v1 - 1.2), 5), "#2E2D2D")
    ends(D, hooks=())


def izakaya(D):
    """Skewers over charcoal in the middle of a three-sided counter, red lanterns, bottles up the wall, one long table."""
    u0, v0, u1, v1 = D.r.rect
    t = dict(tint="#3B2A20", tint2="#A9794A")
    c = run(D, ["east_robata", "east_robata", "east_robata", "bar_counter"], u0 + 1.45, v0 + 7.35, 0, **t)
    stools(D, c[:3], "stool_wood", 0.75, (-0.3, 0.3), tint="#6B4630"), stools(D, c[3:], "stool_wood", 0.62, (-0.5, 0.2), tint="#6B4630")
    for i, q in enumerate(c[:3]):
        D.on(q, ("east_skewers", "east_soy", "east_skewers")[i], -0.25, 0.34, 180, top=1.06)
    if len(c) > 3:
        D.on(c[3], "beer_taps", -0.3, -0.05, 180, top=1.08), D.on(c[3], "till", 0.45, -0.05, 180, top=1.08)
    behind(D, "back", [("fridge_reach", (), None), ("table_prep", (("flats_bowls", -0.3, 0.3), ("east_skewers", 0.4, 0.3)), "east_sake"), ("sink_commercial", (), "east_sake"), ("table_prep", (("flats_pots", 0, 0.32),), "east_sake")], front=0.45)
    D.wall("east_slips", 3.2, D.side("left"), front=0, y=0.2, tint="#C9A878"), D.wall("east_slips", 6.4, D.side("left"), front=0, y=0.2, tint="#C9A878")
    t = D.spot("table_high", u0 + 2.9, v0 + 3.6, 0, tint="#6B4630")
    t2 = D.at(t, "table_high", 1.81, 0, tint="#6B4630")
    for q in (t, t2):
        for x in (-0.55, 0.05, 0.62):
            D.at(q, "stool_wood", x, 0.5, 180, tint="#A5392B"), D.at(q, "stool_wood", x, -0.5, 0, tint="#A5392B")
        D.on(q, "east_skewers", -0.3, 0.05), D.on(q, "east_pitcher", 0.4, 0)
    for v in (1.35,):
        for u in (1.0, 3.0, 5.0):
            table(D, "table_cafe_square", u0 + u, v0 + v, 90, "stool_low", 2, (("east_skewers", 0, 0.05, 90),) if u != 3.0 else (("flats_noodles", 0.0, 0.14), ("east_soy", 0.0, -0.2)), _tint="#6B4630", tint="#3B2A20", tint2="#3B2A20")
    lamps(D, "flats_lantern_big", line((u0 + 0.9, v0 + 6.3), (u1 - 0.9, v0 + 6.3), 6), "#D9472F")
    lamps(D, "flats_lantern", line((u0 + 1.0, v0 + 1.4), (u1 - 1.2, v0 + 1.4), 4), "#F0D6A0")
    lamps(D, "pendant_cone", line((u0 + 2.3, v0 + 3.6), (u0 + 5.3, v0 + 3.6), 4), "#2E2D2D")
    lamps(D, "east_noren", [(u0 + 1.6, v0 + 7.2), (u0 + 3.6, v0 + 7.2)], "#A5392B")
    lamps(D, "duct_round", [(u0 + 1.8, v0 + 8.2), (u0 + 4.8, v0 + 8.2)], "#6E7276")
    D.wall("east_neon_bowl", "mid", D.side("right"), front=0, y=0.2)
    D.pictures(2, ("picture_landscape",), D.side("right"))
    D.wall("plant_snake", "corner", D.side("front"), front=0, tint="#3A3634")
    D.look["wood"] = "#3B2A20"
    ends(D)


def curry_house(D):
    """Copper pans to serve oneself from, a clay oven behind the counter, carved screens between tables with orange chairs."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["east_chafers", "east_chafers", "counter_plain"], u0 + 1.0, v1 - 2.1, 0, tint="#6B2A2E", tint2="#3A2C26")
    if len(c) > 2:
        D.on(c[2], "till", 0.2, 0, 180), D.on(c[2], "trays", -0.35, 0)
    D.spot("east_tannour", u0 + 0.55, v1 - 0.55, 0, tint="#C99A6C")
    D.wall("table_prep", 4.6, D.side("back"), front=0.5, step=0.1)
    D.wall("east_pans", 4.6, D.side("back"), front=0, step=0.1)
    seats = (("east_thali", 0.0, 0.17, 0), ("east_thali", 0.0, -0.17, 180))
    for i, (u, v) in enumerate(((1.1, 1.3), (3.6, 1.3), (1.1, 3.7), (3.6, 3.7), (1.1, 6.1), (3.6, 6.1))):
        table(D, "table_canteen", u0 + u, v0 + v, 0, "chair_dining", "4long" if i != 1 else 2, (seats if i % 2 == 0 else (("condiments", 0, 0), ("east_flatbread", 0.35, 0.0), ("glasses_row", -0.35, 0.0))) if i != 3 else (("flowers", 0, 0),), _tint="#4A2E22", tint="#D9722E", tint2="#4A2E22")
    for v in (2.5, 4.9):
        D.spot("east_screen", u0 + 1.1, v0 + v, 0, tint="#5A3322")
    for v in (8.4,):
        for u in (1.1, 3.6):
            table(D, "table_cafe_square", u0 + u, v0 + v, 90, "chair_dining", 2, (("candle_jar", 0, 0),), _tint="#4A2E22", tint="#8E2F4A", tint2="#4A2E22")
    e = D.side("front")[0]
    for t, p in ((1.0, "picture_abstract"), (6.6, "picture_abstract"), (3.1, "east_mirror"), (5.0, "picture_landscape")):
        D.wall(p, t, e, front=0, tint="#C9A24B")
    for i, v in enumerate((4.2, 6.4, 8.6)):
        table(D, "table_cafe_square", u1 - 0.62, v0 + v, 0, "chair_dining", 2, (("east_thali", 0, 0.12, 0),) if i % 2 else (("candle_jar", 0.0, 0.0), ("glasses_row", 0, 0.2)), _tint="#4A2E22", tint="#8E2F4A", tint2="#4A2E22")
    lamps(D, "east_lantern", [(u0 + u, v0 + v) for v in (1.3, 3.7, 6.1) for u in (1.1, 3.6)] + [(u1 - 1.2, v0 + 1.8), (u1 - 1.2, v0 + 8.2)], "#B8863C")
    lamps(D, "downlight", [(u0 + u, v0 + v) for v in (8.3, 10.9) for u in (1.6, 4.0, 6.4)])
    lamps(D, "menu_board", [(u0 + 2.4, v1 - 2.3)])
    for _ in range(3):
        D.wall("picture_abstract", "any", D.side("right") + D.side("front"), front=0, tint="#C9A24B", step=0.4)
    D.wall("plant_palm", "corner", D.side("front"), front=0, tint="#B8863C"), D.wall("plant_floor", "corner", D.side("back"), front=0, tint="#B8863C")
    D.wall("fridge_drinks", "any", D.side("right"), front=0.6, tint="#6B2A2E")
    D.look["wood"] = "#4A2E22"
    ends(D)


def korean_chicken(D):
    """Steel drums for tables, red booths, fryers in sight behind the counter, a drumstick in coloured tube."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["counter_plain", "counter_plain", "bar_counter", "bar_counter"], u0 + 1.9, v1 - 2.55, 0, tint="#B4322C", tint2="#C9CCCE")
    if len(c) > 3:
        D.on(c[0], "till", 0, 0, 180), D.on(c[1], "east_chicken", 0.2, 0), D.on(c[1], "trays", -0.3, 0), D.on(c[2], "beer_taps", 0, -0.05, 180, top=1.08), D.on(c[3], "glasses_row", 0, 0, top=1.08), D.on(c[3], "east_pitcher", -0.5, 0.05, top=1.08)
        stools(D, c[2:], "stool_counter", 0.62, (-0.55, 0.05, 0.62), tint="#2E2D2D", tint2="#8C9196")
    behind(D, "back", [("fryer", (), "hood_kitchen"), ("fryer", (), None), ("table_prep", (("east_chicken", -0.5, 0.3), ("east_chicken", 0.0, 0.32), ("flats_bowls", 0.5, 0.3)), None)], front=0.6)
    lamps(D, "menu_board", [(u0 + 2.6, v1 - 2.7), (u0 + 5.2, v1 - 2.7)])
    booths(D, [(u1 - 0.03, v0 + v) for v in (2.2, 4.05, 5.9, 7.75)], 270, ([("east_chicken", 0.0, 0.8, 90), ("east_pitcher", 0.0, 0.35, 90)], [("condiments", 0.05, 0.25, 0)], [("east_chicken", 0.02, 0.6, 270)]), tint="#B4322C", tint2="#C9CCCE")
    for i, (u, v) in enumerate(((1.3, 1.4), (3.6, 1.7), (3.7, 4.2), (1.9, 5.9), (4.2, 6.6), (1.4, 8.3), (4.0, 9.0))):
        table(D, "east_table_steel", u0 + u, v0 + v, 0, "stool_low", 4 if i % 2 else 3, ((("east_chicken", -0.02, 0.05, 20 * i), ), (("east_pitcher", 0.05, 0.05), ("east_chicken", -0.12, -0.08)), (("condiments", 0, 0),))[i % 3], _tint=("#B4322C", "#2E2D2D", "#C9982F")[i % 3], tint="#2E2D2D")
    D.wall("east_neon_leg", 8.6, D.side("left"), front=0, y=0.1), D.wall("flats_string", 6.0, D.side("left"), front=0, y=0.6)
    lamps(D, "duct_round", [(u0 + 1.8, v0 + 4.9), (u0 + 4.8, v0 + 4.9)], "#8C9196")
    lamps(D, "pendant_dome", [(u0 + u, v0 + v) for u, v in ((1.3, 1.5), (3.6, 1.7), (3.7, 4.0), (1.9, 6.1), (4.2, 6.8), (1.4, 8.5))], "#B4322C")
    lamps(D, "pendant_cone", [(u1 - 0.75, v0 + v) for v in (2.2, 4.05, 5.9, 7.75)], "#2E2D2D")
    lamps(D, "track_spots", [(u0 + 2.4, v1 - 1.5), (u0 + 5.4, v1 - 1.5)], "#2E2D2D")
    D.wall("fridge_drinks", "any", D.side("left"), front=0.6, tint="#2E2D2D")
    for c_ in ("#C9982F", "#B4322C", "#3F6E86"):
        D.wall("poster", "any", D.side("left") + D.side("front"), front=0, tint=c_, step=0.4)
    D.look["wood"] = "#2E2D2D"
    ends(D)


# ---- Warren Towers: the shops under the covered walkway ------------------------------------------------------------------------------------

@draws("relation/20512578")
def warren(I, b):
    """The shops of the podium's front, each with its own door, the cash machines, the lobby of the main entrance and behind it what
    the residents of all three towers share; over it the dining hall and the floors of two towers.
    Where they lie: refs/survey/warren-today.md (metres from the west corner; here u runs from the east)."""
    P = House(I, b, "T7", "U4", "S")
    P.floors((0.0, 4.1))
    _plans.beside_doors(b)
    P.inner = four(0.3, 0.3, 165.8, 35.0)                          # the whole podium; the outline is that of one of its parts
    staff = dict(KITCHEN, h=3.0)
    c = P.room(0, "coffee house", "room", None, coffee_house, opts=fin("east_boards_dark", "#E9E2D3/plaster", "#3A3D3A/plaster", "oak_dark", walls={"back": "#1F4A38/plaster", "left": "east_slats_dark"}), poly=four(*(0.5, 0.36, 20.6, 11.0)))
    cs = P.room(0, "coffee store", "cellar", None, store, opts=staff, poly=four(*(2.4, 11.12, 8.0, 14.4)))
    cw = P.room(0, "coffee washroom", "bath", None, washroom, opts=dict(WASH, h=2.7), poly=four(*(14.6, 11.12, 17.2, 13.6)))
    I.entry(c, b.doors[4], glazed=1.0, style="glass"), I.entry(c, b.doors[5], glazed=1.0, style="glass")
    P.door(c, cs, at=3.2, w=0.9, leaf="door_dark"), P.door(c, cw, at=16.0, leaf="door_dark")
    s = P.room(0, "sushi bowls", "room", None, sushi_bowls, opts=fin("east_concrete", "#F1EFEA/plaster", "east_black", "trim_black", walls={"back": "east_tile_teal", "right": "east_slats"}), poly=four(*(39.0, 0.42, 53.4, 9.2)))
    sk = P.room(0, "rice kitchen", "kitchen", None, kitchen, opts=staff, poly=four(*(43.0, 9.32, 50.0, 13.4)))
    I.entry(s, b.doors[7], glazed=1.0, style="glass")
    P.door(s, sk, at=44.2, w=0.9, leaf="door_steel", style="vision")
    a = P.room(0, "cash machines", "room", None, more.cash_machines, opts=fin("east_tile_slate", "#F3F3F1/plaster", "ceiling_grid", "trim_grey", h=3.9), poly=four(*(29.7, 0.42, 38.86, 4.6)))
    P.gap(s, a, at=3.2, w=1.4, h=2.4)
    m = P.room(0, "dormitory lobby", "hall", None, more.dormitory_lobby, opts=fin("tile_dark", "#F0EEE8/plaster", "ceiling_grid", "trim_dark", h=3.7), poly=four(*(86.0, 1.5, 104.0, 11.0)))
    for i in (0, 11, 12):
        I.entry(m, b.doors[i], glazed=1.0, style="glass")
    t = P.room(0, "corner store", "room", None, corner_store, opts=fin("east_tile_cream", "#EFEDE6/plaster", "ceiling_grid", "#1F4E96", dado=("#1F4E96/plaster", 0.3), h=3.7), poly=four(*(130.7, 0.75, 150.9, 11.6)))
    ts = P.room(0, "store room", "cellar", None, store, opts=staff, poly=four(*(138.0, 11.72, 144.6, 15.2)))
    I.entry(t, b.doors[15], glazed=1.0, style="glass"), I.entry(t, b.doors[16], glazed=1.0, style="glass")
    P.door(t, ts, at=143.6, w=0.95, leaf="door_steel")
    d = P.room(0, "sandwich shop", "room", None, sub_shop, opts=fin("east_tile_slate", "#F2D77A/plaster", "ceiling_white", "#1E7A3E", dado=("#1E7A3E/plaster", 1.0), walls={"back": "east_tile_white"}), poly=four(*(151.04, 0.78, 165.7, 9.4)))
    dk = P.room(0, "bread kitchen", "kitchen", None, kitchen, opts=staff, poly=four(*(155.0, 9.52, 161.6, 13.2)))
    I.entry(d, b.doors[17], glazed=1.0, style="glass")
    P.door(d, dk, at=161.0, w=0.9, leaf="door_steel", style="vision")
    hall = warren_shared(I, P, m)
    b.tall = b.height                                       # the outside's volumes are those of the podium
    _warren_dining.rise(I, b, m)                            # floor 1 here: the podium's fourth level; so the towers begin at 2
    raise_floors(I, b, {k: (15.5 + 2.85 * (k - 2), 2.4, str(k + 3), WARREN["5" if k == 2 else "a"]) for k in range(2, 16)}, dict(accent=RED, accent2="#3F7F86"),
                 {"lift hall a": ("A", [(0, hall, "front", (84.0, 11.12))]), "lift hall c": ("C", [(0, hall, "front", (106.2, 11.12))])})
    P.dress()


def coffee_house(D):
    """A long bar before a green wall, a big table for laptops, armchairs in the corner, stools along the glass."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["counter_pastry", "counter_pastry", "counter_plain", "counter_plain", "counter_plain", "counter_plain"], u0 + 5.2, v1 - 2.35, 0, tint="#4A3226", tint2="#E8E4DA")
    if len(c) > 5:
        D.on(c[2], "till", 0.1, 0, 180), D.on(c[2], "cup_paper", -0.4, 0.15)
        D.on(c[3], "espresso_machine", 0.05, 0, 180, tint="#C9CCCE"), D.on(c[4], "coffee_grinder", -0.35, 0), D.on(c[4], "coffee_grinder", -0.05, 0), D.on(c[4], "cds_syrups", 0.35, 0.0), D.on(c[5], "cup_paper", 0.0, 0.1), D.on(c[5], "cup_paper", 0.18, 0.15), D.on(c[5], "cup_paper", -0.15, 0.05)
    behind(D, "back", [("table_prep", (("coffee_urn", -0.4, 0.3), ("coffee_urn", 0.0, 0.3)), None), ("sink_commercial", (), None), ("fridge_reach", (), None)], front=0.5)
    D.wall("east_beans", 8.6, D.side("back"), front=0.3, tint="#4A3226", tint2="#1F4A38")
    lamps(D, "menu_board", [(u0 + 5.4 + 2.45 * i, v1 - 2.6) for i in range(3)])
    t = D.spot("table_library_long", u0 + 9.8, v0 + 3.9, 0, tint="#6B4630")
    if t:
        n = D.box("table_library_long")[1]
        for i, x in enumerate((-0.72, -0.24, 0.24, 0.72)):
            chairs(D, t, "chair_ladder", (("f", x * n * 1.1), ("b", x * n * 1.1)), tint="#C9A878", tint2="#4A3226")
        for x, p in ((-0.7, "laptop"), (0.2, "laptop"), (0.68, "cup_paper"), (-0.2, "cup_paper")):
            D.on(t, p, x * n, 0.18, 180)
        D.on(t, "laptop", 0.6 * n, -0.2)
    D.spot("rug_large", u0 + 2.4, v0 + 3.1, 0, tint="#1F4A38", tint2="#C9A878")
    q = D.spot("table_coffee", u0 + 2.4, v0 + 3.1, 0, tint="#6B4630")
    D.on(q, "mug", 0.2, 0), D.on(q, "books_pile", -0.25, 0)
    for u, v, a in ((1.1, 2.3, 70), (1.1, 3.9, 110), (3.7, 2.3, 290), (3.7, 3.9, 250)):
        D.spot("armchair_club", u0 + u, v0 + v, a, tint="#7A4A30")
    D.spot("lamp_floor", u0 + 0.5, v0 + 3.1, 90, tint="#E9DFC9", tint2="#2E2D2D")
    for i, u in enumerate((13.2, 15.4)):                          # the ledge at the glass
        t = D.spot("table_high", u0 + u - 0.4, v0 + 0.36, 0, tint="#6B4630")
        for x in (-0.55, 0.05, 0.6):
            D.at(t, "stool_wood", x, -0.52, 0, tint="#4A3226")
        D.on(t, "laptop" if i else "cup_paper", 0.15, -0.05, 180)
    for i, (u, v) in enumerate(((14.6, 3.2), (17.0, 3.4), (14.6, 5.4), (17.0, 5.6), (19.0, 6.6), (19.0, 8.6), (1.2, 6.2), (1.2, 8.1))):
        table(D, "table_cafe", u0 + u, v0 + v, 90 if i % 2 else 0, "chair_bentwood", 2, (("cup_paper", 0.05, 0.12), ("laptop", 0, -0.12, 180)) if i % 3 == 0 else (("mug", 0.1, 0.1), ("mug", -0.1, -0.12)), _tint="#C9A878", tint="#4A3226", tint2="#4A3226")
    lamps(D, "pendant_dome", [(u0 + 9.8 + x, v0 + 3.9) for x in (-0.9, 0.9)] + [(u0 + 5.0 + 1.6 * i, v1 - 1.9) for i in range(5)], "#1F4A38")
    lamps(D, "pendant_globe", [(u0 + u, v0 + v) for u, v in ((2.4, 3.1), (14.6, 3.2), (17.0, 3.4), (14.6, 5.4), (17.0, 5.6), (19.0, 7.6), (1.2, 7.2), (6.4, 2.6))], "#B0904E")
    D.wall("trash_station", "any", D.side("right"), front=0.5, tint="#4A3226")
    D.wall("east_board_cup", "mid", D.side("right"), front=0, tint="#4A3226")
    D.wall("noticeboard", "any", D.side("left"), front=0)
    D.pictures(3, ("picture_abstract", "picture_set"), D.side("left") + D.side("right"))
    D.wall("plant_floor", "any", D.side("left"), front=0, tint="#C9A878"), D.wall("plant_palm", "corner", D.side("right"), front=0, tint="#4A3226")
    D.look["wood"] = "#4A3226"
    ends(D)


def sushi_bowls(D):
    """One walks along the line and points: rice, fish, greens; pale tables, a wall of small sea-green tiles."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["east_bowl_line"] * 4 + ["counter_plain"], u0 + 6.2, v1 - 2.3, 0, tint="#C9A878", tint2="#F1EFEA")
    if len(c) > 4:
        D.on(c[4], "till", 0.1, 0, 180), D.on(c[4], "east_bowl", -0.4, 0.1)
    behind(D, "back", [("fridge_reach", (), None), ("table_prep", (("flats_pots", -0.4, 0.32), ("flats_bowls", 0.4, 0.3)), None), ("sink_commercial", (), None)], front=0.5)
    lamps(D, "menu_board", [(u0 + 6.6, v1 - 2.55), (u0 + 9.1, v1 - 2.55)])
    e = D.side("right")[0] if D.side("right") else None
    for i, v in enumerate((2.3, 4.3, 6.3)):
        t = table(D, "table_canteen", u1 - 1.6, v0 + v, 0, "chair_stack", "4long", (("east_bowl", -0.3, 0.12), ("east_bowl", 0.3, -0.12, 180)) if i != 1 else (("east_soy", 0, 0),), _tint="#D9BC8C", tint="#5E9C98")
    for i, (u, v) in enumerate(((1.0, 2.2), (1.0, 4.2), (1.0, 6.2), (7.4, 2.4), (9.6, 2.4), (7.4, 4.6), (9.6, 4.6))):
        table(D, "table_cafe_square", u0 + u, v0 + v, 0, "chair_stack", 2, (("east_bowl", 0, 0.12), ("cup_paper", 0.22, 0.0)) if i % 2 else (("east_bowl", 0.0, 0.14), ("east_bowl", 0.02, -0.14, 180)), _tint="#D9BC8C", tint=("#E07B4F", "#F1EFEA")[i % 2])
    t = D.spot("table_high", u0 + 1.4, v0 + 0.36, 0, tint="#D9BC8C")
    for x in (-0.55, 0.05, 0.6):
        D.at(t, "stool_wood", x, -0.52, 0, tint="#5E9C98")
    lamps(D, "generic_paper_lamp", [(u0 + u, v0 + v) for u, v in ((1.0, 3.2), (1.0, 5.4), (7.4, 3.4), (9.6, 3.4), (12.8, 3.3), (12.8, 5.4))])
    lamps(D, "track_spots", [(u0 + 5.6, v1 - 3.4), (u0 + 8.6, v1 - 3.4), (u0 + 7.0, v1 - 1.2), (u0 + 4.2, v0 + 2.4)], "#2E2D2D")
    D.wall("fridge_drinks", "any", D.side("left"), front=0.6, tint="#2E2D2D"), D.wall("trash_station", "any", D.side("left"), front=0.5, tint="#D9BC8C")
    D.wall("east_neon_bowl", "mid", D.side("right"), front=0, y=0.3), D.wall("east_board_fish", "mid", D.side("left"), front=0, tint="#D9BC8C")
    D.wall("plant_snake", "corner", D.side("front"), front=0, tint="#5E9C98"), D.wall("plant_palm", "corner", D.side("right"), front=0, tint="#F1EFEA")
    D.look["wood"] = "#C9A878"
    ends(D)


def corner_store(D):
    """Three aisles, cold drinks along the back, the till by the door, coffee and hot rollers to help oneself."""
    u0, v0, u1, v1 = D.r.rect
    for j, v in enumerate((3.6, 5.8, 8.0)):
        for i in range(4):
            D.spot(("gondola", "gondola_b")[(i + j) % 2], u0 + 5.6 + 1.27 * i, v0 + v, 0)
        D.spot("gondola_end", u0 + 5.6 - 1.05, v0 + v, 270)
    L = D.r.edge(D.side("back")[0])[2]
    for t in (8.7, 10.9, 13.1, 15.3, 17.5):                        # (from the right end as one looks at the wall)
        D.wall("fridge_drinks_double", t, D.side("back"), front=0.7, tint="#1F4E96", step=0.05)
    for t in (1.0, 2.5):
        D.wall("shelf_shop", t, D.side("back"), front=0.7, step=0.05)
    c = run(D, ["counter_shop", "counter_shop"], u1 - 2.0, v0 + 5.4, 270, tint="#1F4E96", tint2="#EFEDE6")
    for q in c:
        D.on(q, "till", 0.45, 0, 180), D.on(q, "books_pile", -0.4, 0.1)
    e = max(D.side("right"), key=lambda e: D.r.edge(e)[2])
    for t in (3.3, 4.55, 5.8, 8.0, 9.25):                         # tins and packets, behind the till and beyond it
        D.wall("shelf_shop", t, e, front=0.4, step=0.05)
    e = max(D.side("left"), key=lambda e: D.r.edge(e)[2])
    for t, things in ((3.4, (("coffee_urn", -0.35, 0), ("cup_paper", 0.05, 0.1), ("coffee_urn", 0.35, 0))), (4.65, (("east_roller", 0, 0),)), (5.9, (("drinks_machine", 0, 0),)), (7.15, (("east_boxes", 0.2, 0), ("cup_paper", -0.3, 0)))):
        q = D.wall("counter_plain", t, e, front=0.7, step=0.05, tint="#1F4E96", tint2="#EFEDE6")
        for s in things:
            D.on(q, *s)
    D.wall("east_donut_rack", 8.5, e, front=0.6, step=0.05, tint="#EFEDE6")
    D.spot("freezer_chest", u0 + 12.4, v0 + 7.6, 270), D.spot("freezer_chest", u0 + 12.4, v0 + 5.9, 270)
    for i in range(3):
        D.spot(("gondola_b", "gondola")[i % 2], u0 + 14.6, v0 + 4.2 + 1.27 * i, 90)
    D.spot("flats_spinner", u0 + 11.6, v0 + 2.2, 0, tint="#D8352C"), D.spot("bin_swing", u0 + 3.0, v0 + 1.0, 0)
    for v in (3.0, 5.5, 7.9, 10.3):
        lamps(D, "strip_light_long", [(u0 + u, v0 + v) for u in (3.4, 8.0, 12.8, 17.4) if v < 10.8], a=90)
    for c_ in ("#D8352C", "#C9982F"):
        D.wall("poster", "any", D.side("left") + D.side("right"), front=0, tint=c_, step=0.3)
    ends(D, hooks=())


def sub_shop(D):
    """Bread, a glass counter of fillings, yellow walls and green benches."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["counter_salad", "counter_salad", "counter_plain", "counter_plain"], u0 + 5.2, v1 - 2.4, 0, tint="#1E7A3E", tint2="#EFEDE6")
    if len(c) > 3:
        D.on(c[2], "till", 0.1, 0, 180), D.on(c[3], "drinks_machine", 0.1, 0.0, 180), D.on(c[2], "east_sub", -0.35, 0)
    behind(D, "back", [("oven_pizza", (), None), ("table_prep", (("trays", -0.4, 0.3), ("east_flatbread", 0.3, 0.3)), None), ("sink_commercial", (), None)], front=0.5)
    lamps(D, "menu_board", [(u0 + 5.7, v1 - 2.7), (u0 + 8.2, v1 - 2.7)])
    booths(D, [(u1 - 0.03, v0 + v) for v in (2.0, 3.85, 5.7)], 270, ([("east_sub", 0.0, 0.8, 90), ("east_sub", 0.0, 0.42, 270)], [("condiments", 0.05, 0.25, 0)], [("cup_paper", 0.1, 0.5, 0)]), tint="#1E7A3E", tint2="#EFEDE6")
    booths(D, [(u0 + 0.03, v0 + v) for v in (2.0, 3.85)], 90, ([("condiments", 0.05, 0.25, 0)], [("east_sub", 0.0, 0.8, 90), ("east_sub", 0.0, 0.42, 270)]), tint="#1E7A3E", tint2="#EFEDE6")
    for i, (u, v) in enumerate(((7.6, 2.2), (9.9, 2.2), (7.6, 4.4), (9.9, 4.4))):
        table(D, "table_cafe_square", u0 + u, v0 + v, 0, "chair_stack", 2, (("east_sub", 0, 0.12), ("cup_paper", 0.22, 0.05)) if i % 2 else (("cup_paper", 0.1, 0.1), ("condiments", 0, -0.1)), _tint="#EFEDE6", tint=("#F2C230", "#1E7A3E")[i % 2])
    lamps(D, "pendant_dome", [(u0 + u, v0 + v) for u, v in ((7.6, 2.2), (9.9, 2.2), (7.6, 4.4), (9.9, 4.4), (0.9, 2.0), (0.9, 3.85), (u1 - u0 - 0.9, 2.0), (u1 - u0 - 0.9, 3.85), (u1 - u0 - 0.9, 5.7))], "#1E7A3E")
    lamps(D, "downlight", [(u0 + u, v1 - w) for u in (4.4, 6.4, 8.4, 10.4) for w in (1.3, 3.3)])
    D.wall("fridge_drinks", "any", D.side("left"), front=0.6, tint="#1E7A3E"), D.wall("trash_station", "any", D.side("left"), front=0.5, tint="#1E7A3E")
    D.pictures(2, ("picture_landscape", "picture_abstract"), D.side("left") + D.side("right"))
    D.wall("poster", "any", D.side("right"), front=0, tint="#C9982F")
    D.wall("plant_snake", "corner", D.side("front"), front=0, tint="#F2C230")
    ends(D)


# ---- Warren Towers: behind the gates ------------------------------------------------------------------------------------

RED, TEAL, BLUE = "#8E2F2B", "#3F7F86", "#2F5E9E"


def warren_shared(I, P, lobby):
    """What the three towers share. In truth it lies on the fourth floor, round the court over the garage (READ, refs/survey/dorms-inside.md);
    here it stands behind the shops, without windows. Finishes and furniture after the published photographs of the rooms themselves."""
    tile = fin("hotel_vinyl", "#E5DAC0/plaster", "ceiling_grid", "trim_dark", h=3.2)       # pale squares with teal ones let in, cream walls
    rug = fin("flats_carpet_tile", "#E6E2D8/plaster", "ceiling_grid", "trim_dark", h=3.0)
    glass = dict(leaf="door_glass", style="glass", glazed=1.0)
    room = lambda label, kind, q, what, *a, **o: P.room(0, label, kind, None, what, *a, opts=o, poly=four(*q))
    hall = room("residents' hall", "hall", (82.0, 11.12, 108.0, 16.4), warren_hall, **tile)
    P.gap(lobby, hall, at=90.6, w=3.0, h=2.7)
    common = room("common room", "room", (88.6, 16.52, 108.0, 27.4), warren_common, **tile)
    mail = room("mail room", "room", (77.0, 16.52, 88.48, 23.0), dorm.mail_room, (("front", (78.2, 79.5, 80.8)), ("left", (18.0, 19.3, 20.6, 21.9))), (("back", (79.4, 81.3, 83.2)),), (85.4, 20.4, 90, 2), **tile)
    for at in (93.4, 103.0):
        P.door(common, hall, at=at, w=1.7, h=2.3, leaves=2, **glass)
    P.gap(mail, hall, at=85.2, w=2.0, h=2.4)
    games = room("games room", "room", (108.12, 11.72, 120.0, 20.0), warren_games, **{**tile, "h": 3.0, "walls": {"back": GAMES_RED, "left": GAMES_RED}})
    P.door(games, hall, at=14.0, w=1.7, leaves=2, **glass)
    tv = room("television room", "room", (69.6, 11.12, 81.88, 16.4), warren_television, **{**rug, "walls": {"left": "#7A2E26/plaster"}})
    P.door(tv, hall, at=13.8, w=1.7, leaves=2, **glass)
    study = room("study room", "room", (88.6, 27.52, 100.0, 34.4), warren_study, **rug)
    music = room("practice room", "room", (100.12, 27.52, 108.0, 34.4), warren_music, **{**rug, "walls": {"back": "#3B4A57/plaster"}})
    P.door(study, common, at=95.0, w=1.7, leaves=2, **glass), P.door(music, common, at=104.0, w=0.95, leaf="door_wood", style="vision")
    # white tiles up to a man's height, terracotta over them, a grey floor; the bicycles stand in the garage itself: bare concrete
    wash = room("laundry", "cellar", (108.12, 20.12, 120.0, 27.4), warren_laundry, **fin("hotel_lino", "#D8785C/plaster", "ceiling_white", "trim_grey", dado=("tile_white", 2.05), h=3.0))
    bikes = room("bicycle room", "cellar", (77.0, 23.12, 88.48, 30.0), warren_bicycles, **fin("concrete", "block_white", "#4A4C4E/plaster", "concrete", h=3.1))
    P.door(wash, common, at=24.0, w=1.0, leaf="door_oak", style="vision", frame="trim_black"), P.door(bikes, mail, at=86.6, w=1.0, leaf="door_steel", style="vision")
    for r, wall, at in ((hall, "front", 82.68), (hall, "front", 104.65)):          # the stairs, beside the lifts: behind them is no other room
        P.shut(r, wall, at, w=0.9, leaf="door_wood", style="vision"), I.sign(r, wall, at, 2.25, 1.0, 0.18, dorm.SHUT, mat="#F4F2EC", board=dorm.INK)
    for name, at in (("TOWER A", 84.0), ("TOWER B", 100.0), ("TOWER C", 106.2)):
        I.sign(hall, "front", at, 2.6, 1.1, 0.2, name, mat="#F4F2EC", board=dorm.INK)
    return hall


GAMES_RED, FLOOR_TEAL, FLOOR_SAGE = "#8F2430/plaster", "#5F9A92/plain", "#B9C3AE/plain"


def inlay(D, mat, *rects):
    """Tiles of another colour in the floor."""
    m, y = D.I.mesh(D.r), D.r.y + 0.005
    for u0, v0, u1, v1 in rects:
        m.quad(mat, (u0, y, v0), (u1, y, v0), (u1, y, v1), (u0, y, v1))


def pillar(D, u, v, w=0.6):
    """A square column in the colour of the walls, a frame of teal tiles round its foot."""
    r = D.r
    D.I.item(r, (u - w / 2, v - w / 2, 0, u + w / 2, v + w / 2, r.h), "#EDE6D3/plaster", skip="+y")
    D.I.item(r, (u - w / 2 - 0.015, v - w / 2 - 0.015, 0, u + w / 2 + 0.015, v + w / 2 + 0.015, 0.1), "trim_dark", solid=False)
    D._block(four(u - w / 2, v - w / 2, u + w / 2, v + w / 2), r.y, r.y + r.h)
    a, k = w / 2 + 0.02, w / 2 + 0.325
    inlay(D, FLOOR_TEAL, (u - k, v - k, u + k, v - a), (u - k, v + a, u + k, v + k), (u - k, v - a, u - a, v + a), (u + a, v - a, u + k, v + a))


def warren_hall(D):
    """Lifts to the three towers; cream walls, a row of teal squares down the middle of the floor, blue seats."""
    dorm.lifts(D, "front", (100.0,), sign=None), dorm.fix(D, "copier", "front", 103.4), dorm.fix(D, "noticeboard_large", "front", 97.4, front=0, tint="#B98C5C"), dorm.fix(D, "parcel_lockers", "front", 86.6, tint=TEAL)
    v = 13.72
    inlay(D, FLOOR_TEAL, *[(u, v - 0.305, u + 0.61, v + 0.305) for u in (83.0 + 1.83 * i for i in range(14)) if u < 107.2])
    inlay(D, FLOOR_SAGE, *[(u, v - 0.305, u + 0.61, v + 0.305) for u in (83.915 + 1.83 * i for i in range(13)) if u < 107.2])
    for u in (96.4, 99.2):
        D.spot("bench_pad", u, 16.05, 0, tint=BLUE)
    D.spot("bench_pad", 94.4, 11.47, 180, tint=BLUE)
    for i, u in enumerate((93.4, 94.4, 95.4)):
        dorm.fix(D, "poster", "front", u, front=0, y=0.2, tint=("#C9982F", TEAL, "#7A2E26")[i])
    dorm.fix(D, "vending_drinks", "back", 106.0), dorm.fix(D, "vending_snacks", "back", 107.1), dorm.fix(D, "dw_poster_board", "back", 90.4, front=0, tint="#B98C5C", tint2="#E8C25A"), dorm.fix(D, "tv_wall", "back", 97.8, front=0)
    for u in (91.4, 100.9):
        D.wall("plant_snake", u - D.r.rect[0], D.side("back"), front=0, tint="#E8E4DA")
    lamps(D, "troffer", [(83.6 + 2.8 * i, 13.8) for i in range(9)])
    dorm.ends(D)


def warren_common(D):
    """Long tables of oak with blue armchairs between square columns, a floor of pale squares with teal ones; sofas and a television in the
    corner."""
    for u in (94.6, 101.2):
        for v in (20.1, 23.8):
            pillar(D, u, v)
    inlay(D, FLOOR_SAGE, (89.4, 21.65, 107.2, 21.955), (89.4, 21.955, 107.2, 22.26))
    inlay(D, FLOOR_TEAL, *[(u, 21.65, u + 0.305, 21.955) for u in (89.4 + 0.61 * i for i in range(29))], *[(u, 21.955, u + 0.305, 22.26) for u in (89.705 + 0.61 * i for i in range(29)) if u < 107.0])
    dorm.long_tables(D, [(u, v) for u in (91.4, 97.9) for v in (18.9, 22.0, 25.2)], 0, "chair_sled", BLUE, "#C08A50")
    dorm.tables(D, [(101.2, 18.2), (101.2, 21.95), (101.2, 25.9)], "wd_table_round", "wd_chair", 4)
    dorm.sofas(D, 104.9, 20.0, 270, c1=BLUE, c2=RED, rug=TEAL), dorm.sofas(D, 104.9, 25.2, 270, c1=TEAL, c2=BLUE)
    D.wall("tv_wall", "mid", D.side("left"), front=0)
    for _ in range(2):
        D.wall("plant_snake", "corner", front=0, tint="#E8E4DA")
    D.wall("noticeboard_large", "any", D.side("right"), front=0, tint="#B98C5C"), D.wall("bin_recycling", "any", front=0.3, step=0.3)
    D.pictures(3, ("picture_abstract",)), D.lamp("troffer", spacing=2.8)
    dorm.ends(D)


def warren_games(D):
    """Red walls and cream ones with a white band round all of them, posters above it; table tennis, table football, two pool tables, high
    stools of oak to wait on."""
    I, r = D.I, D.r
    for e in range(len(r.ring)):                                        # the band, but for the doors
        a, b, L, d, n = r.edge(e)
        t = 0.0
        for t0, t1 in sorted([(q[1] - 0.14, q[2] + 0.14) for q in D.doors if q[0] == e] + [(L, L)]):
            if t0 - t > 0.1:
                p, q = [(a[0] + d[0] * k + n[0] * 0.006, a[1] + d[1] * k + n[1] * 0.006) for k in (t, t0)]
                I.mesh(r).quad("#F4F2EC/plain", (q[0], r.y + 1.0, q[1]), (p[0], r.y + 1.0, p[1]), (p[0], r.y + 1.2, p[1]), (q[0], r.y + 1.2, q[1]))
            t = t1
    for u in (111.4, 114.6):
        if D.spot("flats_pool", u, 15.2, 90, tint="#2F5E9E", tint2="#5A3E2C"):
            lamps(D, "pendant_cone", [(u, 15.2 + x) for x in (-0.75, 0, 0.75)], "#2E2D2D")
    D.spot("table_tennis", 117.6, 17.3, 90, tint="#3A5490"), D.spot("dorm_foosball", 117.8, 12.9, 0, tint="#2E2D2D")
    for u in (112.4, 113.1, 113.8):                                     # the stools along the red wall
        dorm.fix(D, "un_stool_back", "back", u, front=0.3)
    D.wall("un_stool_back", 1.2, D.side("left"), front=0.3), D.wall("rack_cues", "any", D.side("back"), front=0.3, tint="#5A3E2C") if "rack_cues" in I.kit.parts else None
    D.wall("un_sofa", 2.6, D.side("front"), front=0.7, tint=RED), D.wall("tv_wall", 5.6, D.side("front"), front=0)
    for side, ats in (("back", (110.0, 111.2, 114.8, 116.0, 118.6)), ("right", (13.6, 14.8, 18.6))):
        for i, at in enumerate(ats):
            dorm.fix(D, "poster", side, at, front=0, y=0.25, tint=("#2E2D2D", "#C9982F", "#3F7F86", "#E8E4DA")[(i + len(ats)) % 4])
    D.wall("bin_swing", "corner", front=0), D.lamp("troffer", spacing=3.0)
    dorm.ends(D)


def warren_laundry(D):
    """White machines along white tiles, lines of light, tables to fold on."""
    I, r = D.I, D.r
    for side, a, n, part in (("back", 109.2, 10, "washer"), ("front", 109.2, 3, "washer"), ("front", 113.0, 8, "dryers_stacked")):
        for i in range(n):
            dorm.fix(D, part, side, a + 0.72 * i, front=0.6, tint="#F3F3F0")
    for u in (111.6, 115.6):
        t = D.spot("table_laundry", u, 23.7, 0, tint="#F1F1EE")
        D.on(t, "laundry_basket", 0.35, 0) if t else None
    for _ in range(4):
        D.wall("chair_stack", "any", D.side("right") + D.side("left"), front=0.4, tint=BLUE, step=0.2)
    dorm.fix(D, "poster", "right", 22.0, front=0, tint="#2F6FC0"), D.wall("laundry_cart", "any", front=0.1), D.wall("mop_sink", "any", front=0.4), D.wall("clock_wall", "any", front=0, y=0.1)
    D.lamp("strip_light_long", spacing=2.8)
    dorm.ends(D)


def warren_bicycles(D):
    """A cage in the garage: hoops of steel in the bare floor, a wire fence before the wall, lamps in lines."""
    I, r = D.I, D.r
    m, y = I.mesh(r), r.y
    k = 0
    for v in (25.0, 28.2):
        for i in range(9):
            u = 78.6 + 1.05 * i
            if v < 26 and u > 85.4:                                     # the way in from the letters
                continue
            for p, q in (((u, v - 0.38, 0.0), (u, v - 0.38, 0.72)), ((u, v - 0.38, 0.72), (u, v - 0.2, 0.86)), ((u, v - 0.2, 0.86), (u, v + 0.2, 0.86)), ((u, v + 0.2, 0.86), (u, v + 0.38, 0.72)), ((u, v + 0.38, 0.72), (u, v + 0.38, 0.0))):
                m.rod("steel", (p[0], y + p[2], p[1]), (q[0], y + q[2], q[1]), 0.024, 5)
            I.solid(r, (u - 0.03, v - 0.4, u + 0.03, v + 0.4), 0, 0.88), D._block(four(u - 0.03, v - 0.4, u + 0.03, v + 0.4), y, y + 0.88)
            if i * 7 % 5 != 2:
                D.spot(("flats_bicycle", "flats_bicycle_step", "flats_bicycle_bags")[k % 3], u + 0.36, v, 0 if k % 2 else 180, tint=("#B4322C", "#2B3A4E", "#3F7F86", "#C9982F", "#E8E4DA")[k % 5])
                k += 1
    for u in [77.12 + 1.6 * i for i in range(8)]:                       # the fence: posts, rails and wire
        m.rod("steel", (u, y, 29.86), (u, y + 2.4, 29.86), 0.025, 5)
    for h in (0.08, 1.2, 2.38):
        m.rod("steel", (77.12, y + h, 29.86), (88.32, y + h, 29.86), 0.018, 4)
    D.wall("flats_repair_stand", "any", front=0.5, step=0.3), D.wall("bin_swing", "corner", front=0)
    D.lamp("strip_light_long", spacing=3.0)
    dorm.ends(D)


def warren_television(D):
    dorm.fix(D, "tv_wall", "left", 13.8, front=0)
    for u in (73.4, 76.4):
        for v, c in ((12.7, BLUE), (14.9, TEAL)):
            D.spot("sofa_modern", u, v, 270, tint=c)
    for u, v in ((71.4, 12.6), (71.6, 15.2), (79.2, 15.6)):
        D.spot("cds_pouffe", u, v, 0, tint=RED)
    D.lamp("downlight", spacing=2.4), D.pictures(2, ("picture_abstract",)), D.wall("plant_snake", "corner", front=0, tint="#E8E4DA"), D.wall("noticeboard", "any", front=0, tint="#B98C5C", step=0.2)
    dorm.ends(D)


def warren_study(D):
    dorm.long_tables(D, [(91.2, 29.6), (91.2, 32.4), (95.4, 29.8), (95.4, 32.4)], 0, tint=RED)
    D.wall("whiteboard", "mid", D.side("right"), front=0), D.wall("bookcase_wide", "any", D.side("back"), front=0.5, tint="#B98C5C"), D.wall("copier", "any", D.side("right"), front=0.6)
    D.wall("plant_snake", "corner", front=0, tint="#E8E4DA"), D.wall("noticeboard", "any", front=0, tint="#B98C5C", step=0.2)
    D.lamp("troffer", spacing=2.8)
    dorm.ends(D)


def warren_music(D):
    q = D.spot("piano_grand", 105.4, 31.6, 90, tint="#1C1B1B")
    D.at(q, "stool_piano", 0, 1.35, 180, tint="#2E2D2D") if q else None
    for part in ("music_stand", "chair_stack", "music_stand", "chair_stack", "guitar", "piano_upright"):
        D.wall(part, "any", front=0.4, step=0.3, **({"tint": BLUE} if part == "chair_stack" else {"tint": "#6B4630"} if part == "piano_upright" else {}))
    D.wall("plant_snake", "corner", front=0, tint="#E8E4DA"), D.wall("noticeboard", "any", front=0, tint="#B98C5C", step=0.2)
    D.lamp("downlight", spacing=2.4), D.pictures(2, ("picture_abstract",))
    dorm.ends(D)


BUILDINGS = set(HERE)


def build(I, b):
    HERE[b.ref](I, b)
