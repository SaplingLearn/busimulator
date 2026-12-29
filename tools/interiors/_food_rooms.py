"""The rooms beside the restaurants of food_east.py: what lies behind the rest of the same glass. A hotel's lobby, a camera shop,
rooms that are shut or stand empty, a bank, what the residents of a tower share. Every layout is an ESTIMATE; no names, no logos."""
from . import _sets
from ._food_kit import chairs, ends, lamps, line, run, table

NAVY, BRASS, WOOD, STONE = "#2B3A4E", "#B0904E", "#5A3E2C", "#D8D5CC"


def group(D, u, v, a=0, rug="#6E2F35", sofa="#2B3A4E", chair="#B08D57", lamp=True):
    """Sofa, two armchairs and a low table on a rug; the sofa looks to a."""
    q = D.spot("rug_large", u, v, a, tint=rug, tint2="#D9C9A6")
    t = D.spot("table_coffee", u, v, a, tint=WOOD)
    if not t:
        return
    D.on(t, "books_pile", 0.25, 0.0), D.on(t, "flowers", -0.2, 0.0)
    D.at(t, "sofa_3", 0, -1.25, 0, tint=sofa)
    for x in (-0.75, 0.75):
        D.at(t, "armchair_club", x, 1.3, 180 - 12 * (1 if x > 0 else -1), tint=chair)
    if lamp:
        D.at(t, "lamp_floor", 1.45, -1.2, 0, tint="#E9DFC9", tint2="#2E2D2D")
    return q


def hotel_lobby(D):
    """The desk at the back under a row of lamps, sofas at the windows, a fire, carts for the luggage, lifts that stay shut."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["desk_reception", "desk_reception"], u0 + 6.0, v1 - 2.1, 0, tint=WOOD, tint2=STONE)
    for q in c:
        D.on(q, "computer_set", 0.35, -0.12, 180), D.on(q, "flowers" if q is c[0] else "phone", -0.45, 0.1)
        D.at(q, "chair_task", 0, -0.78, 0, tint="#2E2D2D")
    D.wall("rack_keys", 11.0, D.side("back"), front=0, tint=WOOD), D.wall("picture_abstract", 9.0, D.side("back"), front=0, tint=BRASS)
    for i, (u, v, a) in enumerate(((9.3, 3.2, 0), (14.6, 3.2, 0), (14.6, 8.2, 270))):
        group(D, u0 + u, v0 + v, a, rug=("#6E2F35", NAVY, "#6E2F35")[i], sofa=(NAVY, "#7A6A52", NAVY)[i])
    D.wall("fireplace_marble", "mid", D.side("right"), front=0.9)
    D.wall("desk_concierge", 3.4, D.side("left"), front=1.0, tint=WOOD)
    D.wall("cart_luggage", 5.2, D.side("left"), front=0.6), D.wall("cart_luggage", 6.6, D.side("left"), front=0.6), D.wall("suitcase", "any", D.side("left"), front=0.2)
    for t in (2.0, 4.3):
        D.wall("lift_front", t, D.side("back"), front=1.2)
    for _ in range(3):
        D.wall("plant_palm", "corner", front=0, tint="#2E2D2D")
    D.wall("clock_tall", "any", D.side("left") + D.side("right"), front=0.5, tint=WOOD)
    D.pictures(4, ("picture_landscape", "picture_abstract"), D.side("left") + D.side("right"))
    lamps(D, "chandelier", [(u0 + 4.0, v0 + 5.0), (u0 + 9.3, v0 + 3.4), (u0 + 14.6, v0 + 3.4)])
    lamps(D, "pendant_drum", [(u0 + 6.0, v1 - 2.0), (u0 + 7.8, v1 - 2.0), (u0 + 14.6, v0 + 8.2), (u0 + 11.0, v0 + 8.2)], "#E9DFC9")
    lamps(D, "downlight", [(u0 + u, v0 + v) for u in (2.0, 5.5, 12.0, 16.5) for v in (1.8, 6.4, 10.4)])
    D.look = {**D.look, "wood": WOOD}
    ends(D, hooks=())


def breakfast_room(D):
    """Small tables, a long sideboard with bread, fruit and urns; one comes in from the street or from the lobby."""
    u0, v0, u1, v1 = D.r.rect
    c = [D.wall("credenza", t, D.side("back"), front=1.0, tint=WOOD, step=0.05) for t in (2.2, 4.4)]
    for q, things in zip(c, ((("coffee_urn", -0.4, 0), ("coffee_urn", -0.1, 0), ("cup_paper", 0.35, 0.05)), (("fruit_bowl", -0.4, 0), ("east_bagel", 0.3, 0.05)))):
        for s in things if q else ():
            D.on(q, *s)
    for i, (u, v) in enumerate(((1.2, 2.6), (5.8, 1.6), (5.8, 3.6), (3.5, 3.9), (1.2, 4.7), (5.8, 5.6), (3.5, 5.9))):
        table(D, "table_cafe_square" if i % 2 else "table_cafe", u0 + u, v0 + v, 90 if i % 3 == 0 else 0, "chair_dining", 2, (("mug", 0.1, 0.12), ("place_setting", 0, -0.1, 180)) if i % 2 else (("flowers", 0, 0),),
              _tint=WOOD, tint=NAVY, tint2=WOOD)
    lamps(D, "pendant_globe", [(u0 + u, v0 + v) for v in (2.4, 4.8) for u in (1.4, 3.6, 5.8)], BRASS)
    D.pictures(3, ("picture_landscape", "picture_set"), D.side("left") + D.side("right"))
    D.wall("plant_floor", "corner", D.side("front"), front=0, tint="#2E2D2D")
    ends(D)


def camera_shop(D):
    """Glass cases round the walls, a counter with a till, tripods and lamps in the window, prints of landscapes."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["counter_shop"] * 3, u0 + 5.4, v1 - 2.0, 0, tint="#2E2D2D", tint2="#F2C61F")
    if c:
        D.on(c[0], "till", 0, 0, 180), D.on(c[-1], "monitor", 0, 0, 180)
    for t in (1.2, 2.5, 3.8, 5.1, 6.4):
        D.wall("cabinet_glass", t, D.side("back"), front=0.6, tint="#2E2D2D", step=0.05)
    for _ in range(3):
        D.wall("shelf_shop", "any", D.side("left"), front=0.8, blank=True), D.wall("display_case", "any", D.side("right"), front=0.8, tint="#2E2D2D")
    for u in (4.2, 8.4, 12.0):
        D.spot("display_case", u0 + u, v0 + 4.1, 0, tint="#2E2D2D")
    for u, a in ((1.4, 200), (9.0, 160), (13.6, 200)):
        D.spot("camera_studio", u0 + u, v0 + 1.4, a)
    D.spot("camera_studio", u1 - 2.2, v1 - 2.6, 30), D.spot("spot_floor", u1 - 1.2, v1 - 1.2, 200)
    D.pictures(5, ("picture_landscape", "picture_portrait", "picture_set"))
    lamps(D, "track_spots", [(u0 + u, v0 + v) for v in (1.8, 4.6, 7.2) for u in (2.5, 6.5, 10.5, 14.0)], "#2E2D2D")
    ends(D, hooks=())


def cleared_restaurant(D):
    """Shut for good: the bar, its empty shelves and the benches are still there, chairs and tables pushed together."""
    u0, v0, u1, v1 = D.r.rect
    run(D, ["bar_counter"] * 6, u0 + 2.4, v1 - 2.2, 0, tint="#3E2A20", tint2="#6B2A2E")
    for u in (2.6, 4.4, 6.2, 8.0, 9.8):
        D.wall("bookcase_built", u, D.side("back"), front=0.4, tint="#3E2A20")
    for v in (4.6, 9.4):                                       # benches back to back in the middle of the room
        for i in range(5):
            for d, a in ((-0.45, 0), (0.45, 180)):
                D.spot("fw_banquette", u0 + 6.4 + 1.9 * i, v0 + v + d, a, tint="#6B2A2E", tint2="#3E2A20")
    for i in range(3):
        D.spot("auto_chairs_stacked", u0 + 18.0 + 0.8 * i, v0 + 11.4, 10 * i)
    for i in range(5):
        D.wall("fw_banquette", 3.0 + 2.6 * i, D.side("right"), front=0.7, tint="#6B2A2E", tint2="#3E2A20")
    for i, (u, v) in enumerate(((19.0, 6.6), (19.9, 6.6), (20.8, 6.6), (19.0, 7.5), (19.9, 7.5))):
        D.spot("table_cafe_square", u0 + u, v0 + v, 0, tint="#5A3E2C")
    for i in range(4):
        D.spot("auto_chairs_stacked", u0 + 7.0 + 0.9 * i, v0 + 12.2, 8 * i - 12)
    D.spot("stepladder", u0 + 3.4, v0 + 6.0, 30), D.spot("box_carton", u0 + 14.6, v0 + 5.2, 20), D.spot("box_carton", u0 + 15.4, v0 + 5.5, -15), D.spot("box_carton_small", u0 + 14.9, v0 + 6.1, 40)
    D.wall("east_mirror", "mid", D.side("back"), front=0, y=0.3, tint=BRASS)
    lamps(D, "pendant_globe_large", [(u0 + u, v0 + v) for v in (3.5, 9.0, 14.5) for u in (6.0, 12.0, 18.0)], BRASS)
    ends(D, hooks=())


def empty_shop(D, things=("rack_clothes", "rack_clothes")):
    """To let: bare walls, a counter, a ladder, a few boxes and pots of paint."""
    u0, v0, u1, v1 = D.r.rect
    D.wall("counter_shop", "mid", D.side("back"), front=0.8, turn=180, gap=1.0, tint="#8C9196", tint2="#D8D5CC")
    for p in things:
        D.wall(p, "any", front=0.5)
    m = D.middle(0.8, 0.8, margin=0.4)
    D.spot("stepladder", *m) if m else None
    for p in ("box_carton", "box_carton", "box_carton_small", "mop_bucket", "broom_set"):
        D.wall(p, "any", front=0.1)
    D.lamp("strip_light", spacing=3.2)
    ends(D, hooks=())


def cleared_kitchen(D):
    for p in ("sink_commercial", "table_prep", "shelf_stock", "range_restaurant", "rack_dishes"):
        D.wall(p, "any", D.walls(blank=True), front=0.7)
    D.wall("box_carton", "any", front=0.1), D.wall("box_carton", "any", front=0.1), D.wall("mop_bucket", "corner", front=0)
    D.lamp("strip_light_long", spacing=3.4)
    ends(D, hooks=())


def cash_machines(D):
    """Three machines in the wall, a ledge to count at, a bin."""
    for t in (1.4, 3.0, 4.6):
        D.wall("east_atm", t, D.side("back"), front=1.0, tint="#1F3C7A", step=0.05)
    D.wall("bin_swing", "corner", D.side("back"), front=0), D.wall("poster", "any", D.side("left") + D.side("right"), front=0, tint="#1F3C7A")
    D.wall("table_console", "any", D.side("left") + D.side("right"), front=0.6, tint="#8C9196")
    D.lamp("troffer_square", spacing=2.4)
    ends(D, hooks=())


def bank_hall(D):
    """Tellers behind a long desk, two places to talk, machines by the way in, a rope for the line."""
    r = D.r
    for t in ("east_atm", "east_atm"):
        D.wall(t, "any", D.walls(blank=True), front=1.0, tint="#1F2F66")
    for k in range(3):
        q = D.spot("desk_reception", r.rect[0] + 2.9 + 1.9 * k, r.rect[3] - 3.4, 0, tint="#1F2F66", tint2="#F2F1EE")
        if q:
            D.on(q, "computer_set", 0, -0.1, 180), D.at(q, "chair_task", 0, -0.75, 0, tint="#2E2D2D")
    for _ in range(2):
        m = D.middle(1.7, 2.6, (0, 90), 0.5)
        if m:
            t = D.spot("desk_office", *m, tint="#B98C5C")
            D.on(t, "computer_set", 0, -0.05), D.at(t, "chair_task", 0, -0.75, 0, tint="#1F2F66") if t else None
            chairs(D, t, "chair_sled", (("f", -0.4), ("f", 0.4)), tint="#1F2F66") if t else None
    for _ in range(2):
        D.wall("armchair_club", "any", front=0.6, tint="#1F2F66")
    D.wall("stand_brochures", "any", front=0.5, tint="#8C9196"), D.wall("plant_palm", "corner", front=0, tint="#F2F1EE"), D.wall("plant_snake", "corner", front=0, tint="#F2F1EE")
    D.pictures(2, ("picture_abstract",))
    D.lamp("troffer_square", spacing=3.0)
    ends(D, hooks=())


# ---- what the people of a tower share -----------------------------------------------------------------------------------

def residents_lounge(D):
    """Sofas in the round corner of glass, a long table to work at, letters and parcels by the inner wall."""
    u0, v0, u1, v1 = D.r.rect
    group(D, u1 - 3.3, v0 + 4.0, 90, rug=NAVY, sofa="#C98A3A", chair="#5E7F78")
    group(D, u0 + 7.0, v1 - 3.6, 180, rug="#5E7F78", sofa=NAVY, chair="#C98A3A")
    for u in (3.0, 6.2):
        t = D.spot("table_library_plain", u0 + u, v0 + 3.4, 0, tint="#B98C5C")
        if t:
            chairs(D, t, "chair_stack", (("f", -0.5), ("f", 0.5), ("b", -0.5), ("b", 0.5)), tint=NAVY)
            D.on(t, "laptop", -0.4, 0.15, 180), D.on(t, "books_pile", 0.5, 0)
    D.wall("mailboxes", "any", D.side("left"), front=0.7, tint="#8C9196"), D.wall("parcel_lockers", "any", D.side("left") + D.side("back"), front=0.7, tint="#5E7F78")
    D.wall("tv_wall", "any", D.side("back"), front=0), D.wall("noticeboard", "any", D.side("back"), front=0, tint=WOOD), D.wall("vending_drinks", "any", D.side("back"), front=0.7)
    for _ in range(3):
        D.wall("plant_palm", "corner", front=0, tint="#E8E4DA")
    D.pictures(2, ("picture_abstract",))
    lamps(D, "pendant_drum", [(u1 - 3.3, v0 + 4.0), (u0 + 7.0, v1 - 3.6), (u0 + 3.0, v0 + 3.4), (u0 + 6.2, v0 + 3.4)], "#E9DFC9")
    lamps(D, "downlight", [(u0 + u, v0 + v) for u in (2.0, 5.5, 9.0, 12.5) for v in (1.4, 6.2, 9.4)])
    ends(D, hooks=())


def gym(D):
    """Machines in rows that look out of the window, weights and mirrors at the inner wall."""
    u0, v0, u1, v1 = D.r.rect
    for i, p in enumerate(("treadmill", "treadmill", "elliptical", "bike_spin", "bike_spin", "rower")):
        D.spot(p, u1 - 1.7, v0 + 1.1 + 1.25 * i, 90)
    D.wall("rack_dumbbells", "mid", D.side("left"), front=1.0), D.wall("mirror_full", "any", D.side("left"), front=0.4, tint="frame"), D.wall("mirror_full", "any", D.side("left"), front=0.4, tint="frame"), D.wall("rack_kettlebells", "any", D.side("left"), front=0.7)
    for v in (2.4, 5.4):
        D.spot("bench_flat", u0 + 4.0, v0 + v, 90)
    D.spot("cable_machine", u0 + 6.4, v1 - 1.0, 180), D.spot("flats_mats", u0 + 7.0, v0 + 3.4, 0, tint=NAVY)
    D.wall("balls_cart", "corner", front=0.2), D.wall("water_cooler", "any", front=0.4), D.wall("clock_wall", "any", front=0)
    D.lamp("strip_hung", spacing=2.8)
    ends(D, hooks=())


def bicycle_room(D):
    bikes = ("flats_bicycle", "flats_bicycle_bags", "flats_bicycle_step")
    for i in range(9):
        D.wall(bikes[i % 3], "any", turn=90 if i % 2 else 0, front=0.6, tint=("#B4322C", "#2B3A4E", "#5E7F78", "#C9982F")[i % 4])
    m = D.middle(2.4, 1.2, (90, 0), 0.5)
    D.spot("flats_bike_rack", *m) if m else None
    D.wall("flats_repair_stand", "any", front=0.6), D.wall("lockers", "any", front=0.6, tint="#8C9196")
    D.lamp("strip_light_long", spacing=3.2)
    ends(D, hooks=())


def wash_room(D):
    _sets.laundry(D, 6)
    u0, v0, u1, v1 = D.r.rect
    for v in (3.6, 6.8):
        t = D.spot("table_laundry", (u0 + u1) / 2 - 0.4, v0 + v, 90)
        if t:
            D.on(t, "laundry_basket", 0.3, 0)
    D.spot("laundry_cart", u0 + 3.2, v0 + 5.2, 20)


def bank_offices(D):
    """Desks in fours over the floor, cabinets along the inner wall."""
    u0, v0, u1, v1 = D.r.rect
    for u, v in ((3.0, 3.2), (3.0, 6.6), (3.0, 10.0), (7.4, 3.6), (7.4, 7.0), (11.4, 3.8)):
        q = D.spot("table_conference_small" if (u, v) == (3.0, 10.0) else "flats_desks_4", u0 + u, v0 + v, 0, tint="#B98C5C")
        if q:
            chairs(D, q, "chair_task", (("f", -0.6), ("f", 0.6), ("b", -0.6), ("b", 0.6)), tint="#2E2D2D")
    for p in ("cabinet_lateral", "cabinet_lateral", "copier", "bookcase_low", "water_cooler", "coat_stand"):
        D.wall(p, "any", D.walls(blank=True), front=0.6)
    D.wall("plant_palm", "corner", front=0, tint="#F2F1EE"), D.pictures(2, ("picture_abstract",))
    D.lamp("troffer_square", spacing=3.0)
    ends(D, hooks=())


def staff_room(D):
    """Lockers, a table where the staff eat, a desk for the papers, shelves of dry goods."""
    for _ in range(2):
        D.wall("lockers", "any", D.walls(blank=True), front=0.6, tint="#8C9196")
    q = D.wall("desk_office", "any", front=0.9, tint="#B98C5C")
    if q:
        D.on(q, "computer_set", 0, 0), D.at(q, "chair_task", 0, 0.75, 180, tint="#2E2D2D")
    D.wall("shelf_stock", "any", D.walls(blank=True), front=0.6), D.wall("shelf_stock", "any", D.walls(blank=True), front=0.6), D.wall("fridge_reach", "any", D.walls(blank=True), front=0.7)
    m = D.middle(2.2, 2.4, (0, 90), 0.4)
    if m:
        table(D, "table_canteen", *m, "chair_stack", "4long", (("mug", 0.2, 0.1), ("flats_bowls", -0.3, 0)), _tint="#E8E2D2", tint="#7C1E22")
    D.wall("noticeboard", "any", front=0, tint=WOOD), D.wall("coat_hooks", "any", front=0.3, tint=WOOD), D.wall("water_cooler", "any", front=0.3)
    D.lamp("strip_light_long" if D.r.area > 20 else "strip_light", spacing=3.0)
    ends(D, hooks=())


def party_room(D):
    """The second room of the hot pot house, for large tables: round ones under red lanterns, screens between them."""
    u0, v0, u1, v1 = D.r.rect
    for i, (u, v) in enumerate(((3.6, 4.0), (7.6, 2.6), (7.6, 5.8), (3.6, 7.4))):
        t = D.spot("fw_table_round", u0 + u, v0 + v, 0, tint="#4A3026")
        if t:
            chairs(D, t, "chair_dining", (("f", 0), ("b", 0), ("l", 0), ("r", 0)), tint="#B98A3E", tint2="#3A2420")
            D.on(t, "east_hotpot", 0, 0), D.on(t, "east_soy", 0.45, 0.2)
    D.spot("east_screen", u0 + 5.6, v0 + 5.4, 90, tint="#5A3322")
    D.wall("east_sake", "mid", D.side("back"), front=0), D.wall("credenza", "any", D.side("back"), front=0.7, tint="#4A3026")
    lamps(D, "flats_lantern_big", [(u0 + u, v0 + v) for u, v in ((3.6, 4.0), (7.6, 2.6), (7.6, 5.8), (3.6, 7.4))], "#D9472F")
    lamps(D, "downlight", [(u0 + 5.6, v0 + 1.6), (u0 + 10.0, v0 + 4.2), (u0 + 10.0, v0 + 8.2)])
    D.pictures(2, ("picture_landscape", "picture_abstract"), D.side("back") + D.side("right"))
    D.wall("plant_palm", "corner", front=0, tint="#7C1E22"), D.wall("plant_palm", "corner", front=0, tint="#7C1E22")
    ends(D)


def dormitory_lobby(D):
    """A desk where cards are shown, gates, benches, a wall of notices; the lifts and what lies behind stay shut."""
    u0, v0, u1, v1 = D.r.rect
    c = run(D, ["desk_reception", "desk_reception"], u0 + 7.0, v0 + 5.2, 0, tint="#6E7276", tint2="#E8E4DA")
    for q in c:
        D.on(q, "computer_set", 0.2, -0.1, 180), D.at(q, "chair_task", 0, -0.78, 0, tint="#2E2D2D")
    for t in (3.2, 5.6, 8.0):
        D.wall("lift_front", t, D.side("back"), front=1.2)
    for u in (3.4, 4.8, 12.6, 14.0):
        D.spot("wd_gate", u0 + u, v0 + 5.4, 0)
    for s in ("left", "right"):
        D.wall("bench_wood", "any", D.side(s), front=0.7, tint="#B98C5C"), D.wall("noticeboard_large", "any", D.side(s), front=0, tint=WOOD)
        D.wall("poster", "any", D.side(s), front=0, tint="#C9982F"), D.wall("plant_snake", "corner", D.side(s), front=0, tint="#E8E4DA")
    D.wall("parcel_lockers", "any", D.side("back"), front=0.7, tint="#3F6E86"), D.wall("tv_wall", "any", D.side("back"), front=0), D.wall("vending_snacks", "any", D.side("left"), front=0.7), D.wall("bin_recycling", "any", D.side("right"), front=0.2)
    lamps(D, "downlight", [(u0 + u, v0 + v) for u in (2.5, 6.5, 10.5, 14.5) for v in (1.8, 4.6, 7.6)])
    ends(D, hooks=())
