"""Garages, rear ranges and the small houses that once served cars."""
from .base import Plan
from .looks import look

CALM = {"with": {"benches": False}}


def parking_house(I, b):
    """way/468538536: two decks of parked cars with a glazed hall at the avenue."""
    P = Plan(I, b, look(wall={"garage": "auto_brick_painted", "hall": "paint_white"}, floor={"hall": "auto_floor_dark"}, columns="square", column=0.56, column_mat="plaster_white", beams="concrete", duct="auto_duct_white", lamp={"garage": ("auto_strip", 5.6, 4.6, None)}, pots=("#3E6C8C", "#D9A53A"), rail="steel", accents={}))
    W, D = P.W, P.D
    a = P.core(38.0, 9.0, "back", "A", wash=0) + 4.2      # beside the stair and the lift for people: one for cars, behind a roller door
    dep = 9.0 + P.depth
    F = P.floor(0)
    F.z("lobby", "lobby", 34.0, 0, 47.0, 9.0, **{"with": {"seats": 2}})
    F.z("bicycle hall", "bikes", 47.0, 0, W, 9.0, to="lobby")
    F.z("office", "office", 27.0, 0, 34.0, 9.0, to="lobby")
    F.ring("parking hall", "parking", [(0, 0), (27.0, 0), (27.0, 9.0), (38.0, 9.0), (38.0, dep), (a, dep), (a, 9.0), (W, 9.0), (W, D), (0, D)], **{"with": {"along_": "u", "lift": (a - 2.1, dep)}})
    F = P.floor(1)
    F.z("lobby", "lobby", 34.0, 0, 45.6, 9.0, **{"with": {"desk": False, "seats": 1}})
    F.ring("parking hall", "parking", [(0, 0), (34.0, 0), (34.0, 9.0), (38.0, 9.0), (38.0, dep), (a, dep), (a, 9.0), (45.6, 9.0), (45.6, 0), (W, 0), (W, D), (0, D)], **{"with": {"along_": "u", "fill": 0.55, "lift": (a - 2.1, dep)}})
    P.finish()


def side_street_garage(I, b):
    """way/1235201681: a long low hall in the side street: cars in front, movers' crates behind."""
    P = Plan(I, b, look(wall={"store": "auto_brick_painted", "garage": "auto_brick_painted"}, columns="steel", column=0.28, column_mat="auto_sash_green", beams="steel", beam_mat="auto_sash_green", duct=None, pots=("#C4642F", "#3F6E5A"), woods=("#B08655", "#8A6242")))
    W, D = P.W, P.D
    F = P.floor(0)
    F.z("lobby", "lobby", 17.4, 0, W, 9.0, **{"with": {"seats": 1}})
    F.z("office", "office", 10.0, 0, 17.4, 9.0, to="lobby")
    F.z("wash room", "wash", 2.0, 0, 6.0, 9.0, to="parking hall")
    F.z("store", "store", 6.0, 0, 10.0, 9.0, to="parking hall")
    F.z("parking hall", "parking", 0, 9.0, W, 36.0, **{"with": {"along_": "v"}})
    F.z("loading hall", "loading", 0, 36.0, W, 46.0)
    F.z("movers' store", "movers", 3.0, 46.0, W, 64.0, to="loading hall")
    F.z("loading hall", "loading", 14.0, 64.0, W, D, **{"with": {"van": False}})
    F.z("workshop", "wood", 3.0, 64.0, 14.0, D, to="loading hall 2")
    F.link("movers' store", "loading hall 2", "double")
    P.finish()


def storage_house(I, b):
    """way/1189678823: aisles of small storage units on two floors, a desk with moving boxes at the door."""
    P = Plan(I, b, look(floor={"way": "auto_floor_pale", "hall": "auto_floor_dark"}, wall={"way": "paint_white", "hall": "paint_white"}, columns=None, beams="steel", beam_mat="steel_dark", accents={"hall": "auto_clay"}, pots=("#D8702E", "#D8702E"), seats=("#D8702E", "#5A6066")))
    W, D = P.W, P.D
    c0, c1 = 9.6, 12.4
    a = P.core(16.0, c1, "back", "A", wash=1)
    F = P.floor(0)
    F.z("lobby", "lobby", 5.4, 0, 15.6, c0)
    F.z("office", "office", 0, 0, 5.4, c0, to="lobby")
    F.z("loading hall", "loading", 15.6, 0, W, c0)
    F.z("movers' store", "movers", 0, c1, 16.0, D)
    F.z("loading hall", "loading", 16.0, 26.0, W, D, **{"with": {"van": False}})
    F = P.floor(1)
    for u in (3.0, 11.6, 20.4, 29.4):
        F.z("storage aisle", "units", u, 0, u + 2.2, c0)
    for u in (3.0, 10.4):
        F.z("storage aisle", "units", u, c1, u + 2.2, D)
    F.z("workshop", "wood", 16.0, 26.0, W, D, door="door")
    for F in P.floors:
        F.z("corridor", "units", 0, c0, W, c1)
        F.z("storage aisle", "units", a, c1, a + 2.0, 26.0)
        F.z("storage aisle", "units", a + 2.0, 17.6, W, 19.8)
    P.finish()


def sculpture_hall(I, b):
    """way/29889824: a hall two storeys high with a saw-tooth roof for stone, clay and plaster; a narrower wing in front of it with
    workshops below and rooms to draw and paint in above."""
    P = Plan(I, b, look(floor={"studio": "auto_floor_grey", "way": "auto_floor_grey", "shop": "auto_floor_grey"}, wall={"studio": "auto_brick_painted", "way": "auto_brick_painted"}, columns="steel", column=0.3, column_mat="steel_dark", beams="steel", beam_mat="steel_dark", accents={"way": "auto_mustard"}, seats=("#A8562F", "#5A6A5E"),
                        woods=("#A98254", "#715238"), pots=("#B75C35", "#CFA24A", "#DDD3BF"), rail="iron"))
    W, D = P.W, P.D
    x0, x1, e0, e1 = 20.0, 22.6, 32.8, 35.4
    a = P.core(9.6, x0, "left", "A", wash=1)
    F = P.floor(0)
    F.z("lobby", "lobby", 17.4, 0, 26.4, 9.6, **{"with": {"seats": 1}})
    F.z("office", "office", 12.6, 0, 17.4, 9.6, to="lobby")
    F.z("tea kitchen", "pantry", 26.4, 0, W, 9.6, to="lobby")
    F.z("sculpture hall", "sculpt", 0, e1, 21.4, D, tall=1, roof="saw")
    F.z("loading hall", "loading", 21.4, e1, W, 46.0)
    F.z("welding workshop", "weld", 21.4, 46.0, W, D, to="loading hall")
    F.z("wood workshop", "wood", 12.6, a, x0, e0)
    F.run(x1, 9.6, W, e0, [("wood", 1.3), "model", ("store", 0.4)], along="v")
    F = P.floor(1)
    F.run(12.6, 0, W, 9.6, ["paint", ("office", 0.6)])
    F.z("classroom", "class", 12.6, a, x0, e0)
    F.run(x1, 9.6, W, e0, ["draw", "paint", ("office", 0.5)], along="v")
    F.z("painting studio", "paint", 21.4, e1, W, D)
    for F in P.floors:
        F.z("corridor", "corridor", x0, 9.6, x1, e0, **CALM)
        F.z("corridor", "corridor", 12.6, e0, W, e1)
    P.overlook(1, "corridor 2", "sculpture hall")
    P.finish()


def textile_house(I, b):
    """way/1189678824: looms, long tables and screens in a rear range, with light from both sides."""
    P = Plan(I, b, look(floor={"way": "auto_floor_dark", "studio": "auto_floor_ply"}, wall={"way": "auto_brick", "studio": "auto_white_matt"}, columns="wood", column=0.34, column_mat="oak_dark", beams="wood", beam_mat="oak_dark", accents={"way": "auto_plum", "studio": "auto_clay"}, seats=("#8A4B5C", "#C79A4B", "#58707A"),
                        woods=("#B78A5A", "#6C4B35"), pots=("#8A4B5C", "#C79A4B", "#E9DFCC")))
    W, D = P.W, P.D
    c0, c1 = 12.0, 14.6
    a = P.core(13.0, c1, "back", "A")
    dep = c1 + P.depth
    F = P.floor(0)
    F.z("lobby", "lobby", 9.0, 0, 18.4, c0)
    F.z("office", "office", 0, 0, 9.0, 6.0, to="lobby")
    F.z("copy room", "copy", 0, 6.0, 9.0, c0)
    F.z("wood workshop", "wood", 18.4, 0, W, c0)
    F.z("print studio", "print", 0, c1, 13.0, D)
    F.z("sculpture studio", "sculpt", a, c1, W, D)
    F = P.floor(1)
    F.run(0, 0, W, c0, ["sew", ("office", 0.5), "paint"])
    F.z("textile studio", "sew", 0, c1, 13.0, D)
    F.run(a, c1, W, D, ["class", "draw"], along="v")
    for F in P.floors:
        F.z("corridor", "corridor", 0, c0, W, c1)
        F.z("store", "store", 13.0, dep, a, D)
    P.finish()


def bikes_and_weights(I, b):
    """way/29904687: a bicycle shop in the round-cornered front, its workshop and a fitness hall in the long rear wing."""
    P = Plan(I, b, look(floor={"sale": "auto_floor_grey", "way": "auto_floor_grey"}, wall={"sale": "paint_white", "way": "auto_mist"}, columns="steel", column=0.26, column_mat="auto_red", beams="steel", beam_mat="auto_red", accents={"way": "auto_red", "office": "auto_mist"}, seats=("#B5372E", "#40474E", "#C9A14A"), woods=("#C9A06C", "#4E3B2F"),
                        pots=("#B5372E", "#E4E0D6", "#40474E")))
    W, D = P.W, P.D
    c0, c1 = 14.8, 17.2
    a = P.core(0.0, c1, "back", "A")
    dep = c1 + P.depth
    F = P.floor(0)
    F.z("bicycle shop", "bikes", 0, 0, 13.9, c0)
    F.z("bicycle workshop", "metal", 0, dep, 13.6, D)
    F.z("changing room", "change", 13.6, c1, 19.4, D)
    F.z("changing room", "change", 19.4, c1, 25.2, D)
    F.z("lobby", "lobby", 25.2, c1, 33.2, D, **{"with": {"seats": 1}})
    F.z("fitness room", "gym", 33.2, c1, W, D)
    F = P.floor(1)
    F.z("open office", "open office", 0, 0, 13.9, c0)
    F.z("meeting room", "meeting", 0, dep, 13.6, D)
    F.run(13.6, c1, 40.2, D, ["dance", ("lounge", 0.6), "dance"])
    F.z("classroom", "class", 40.2, c1, W, D)
    for F in P.floors:
        F.z("corridor", "corridor", a, c1, 13.6, dep, **CALM)
        F.z("corridor", "corridor", 0, c0, W, c1, **CALM)
    P.finish()


def tyre_house(I, b):
    """way/29827118: tyres and repairs at the sidewalk, two floors of evening classes over them."""
    P = Plan(I, b, look(floor={"way": "vinyl_grey", "garage": "auto_floor_grey"}, wall={"way": "auto_sand", "garage": "auto_brick_painted"}, columns="square", column=0.4, accents={"class": "auto_navy", "way": "auto_navy", "office": "auto_sand"}, seats=("#2F4B6B", "#B98A45"), woods=("#B98B5E", "#6B4A33"), pots=("#2F4B6B", "#D9A53A", "#E7E0D0"), lamp={"garage": ("auto_bay", 4.4, 4.2, "#D9A53A")}))
    W, D = P.W, P.D
    c0, c1 = 6.9, 9.1
    a = P.core(W, c1, "back", "A", flip=True, wash=1)
    F = P.floor(0)
    F.z("lobby", "lobby", a, 2.7, W, c1, **{"with": {"seats": 1}})
    F.z("service bays", "service", 13.3, 2.7, a, D)
    F.z("tyre store", "tyres", 0, 0, 13.3, 9.0, to="service bays")
    F.z("loading hall", "loading", 0, 9.0, 13.3, D, **{"with": {"van": False}})
    F.link("service bays", "lobby", "steel")
    rear = {1: ["class", "seminar", "class"], 2: ["pc", ("office", 0.6), "class", ("pantry", 0.6)]}
    for F in P.floors[1:]:
        F.z("corridor", "corridor", 0, c0, W, c1, **CALM)
        F.run(0, 0, 13.3, c0, ["seminar", "office"] if F.k == 1 else ["class"])
        F.run(13.3, 2.7, W, c0, ["office", "office", "meeting", "office", "copy", "office"] if F.k == 1 else ["office", "lounge", "office", "office", "office"])
        F.run(0, c1, a, D, rear[F.k])
    P.finish()


def small_garage(I, b):
    """way/985664753: two bays with lifts, a counter, and a room to draw in over them."""
    P = Plan(I, b, look(columns=None, beams="steel", beam_mat="auto_teal", wall={"garage": "paint_white"}, accents={"hall": "auto_teal", "studio": "auto_teal"}, seats=("#2F6E72", "#C9883B"), woods=("#C9A06C", "#6B4A33"), pots=("#2F6E72", "#C9883B", "#E8E1D2")))
    W, D = P.W, P.D
    P.stair("A", 18.3, 0, W, 6.75, up="front")
    F = P.floor(0)
    F.z("service bays", "service", 0, 0, 11.6, D)
    F.z("wash room", "wash", 11.6, 6.6, 14.6, D, to="lobby")
    F.ring("lobby", "lobby", [(11.6, 0), (18.3, 0), (18.3, D), (14.6, D), (14.6, 6.6), (11.6, 6.6)], **{"with": {"seats": 1}})
    F.z("corridor", "corridor", 18.3, 6.75, W, D, **CALM)
    F = P.floor(1)
    F.z("design studio", "design", 0, 0, 10.0, D)
    F.z("corridor", "corridor", 10.0, 6.75, W, D)
    F.run(10.0, 0, 18.3, 6.75, [("wash", 0.45), "office"])
    P.finish()


def small_showroom(I, b):
    """way/29580235: three cars on a shining floor, a stair to two offices. No door is drawn outside; the one here is by hand."""
    P = Plan(I, b, look(floor={"hall": "auto_floor_terrazzo", "way": "auto_floor_terrazzo"}, wall={"hall": "paint_white"}, columns=None, beams=None, lamp={"hall": ("auto_ring", 3.4, 3.4, None)}, accents={"hall": "auto_mustard", "office": "auto_mustard"}, seats=("#C99A3B", "#39424C"), woods=("#C9A477", "#4E3B2F"), pots=("#C99A3B", "#39424C", "#EDE6D8"), rail="glass"))
    W, D = P.W, P.D
    P.stair("A", 0, 3.4, 3.1, D, up="back")
    F = P.floor(0)
    F.z("wash room", "wash", 3.1, 7.2, 6.0, D, to="showroom")
    F.ring("showroom", "showroom", [(0, 0), (W, 0), (W, D), (6.0, D), (6.0, 7.2), (3.1, 7.2), (3.1, 3.4), (0, 3.4)])
    F = P.floor(1)
    F.z("corridor", "corridor", 3.1, 3.4, 11.0, 5.6, **CALM)
    F.run(0, 0, 11.0, 3.4, ["office", "office"])
    F.run(3.1, 5.6, 11.0, D, ["meeting", "pantry"])
    F.z("open office", "open office", 11.0, 0, W, D)
    P.by_hand([("showroom", "front")])
    P.finish()


def kiosk(I, b):
    """way/212273577: a flower stall under a roof of its own."""
    P = Plan(I, b, look(columns=None, beams=None, wall={"sale": "auto_teal", "store": "paint_white"}, floor={"sale": "auto_floor_hex"}, pots=("#C46A3C", "#E3B04B", "#EFE7D6"), woods=("#8E6B4A", "#C9A06C"), lamp={"sale": ("auto_dome", 2.4, 2.2, "#E3B04B")}))
    W, D = P.W, P.D
    F = P.floor(0)
    F.z("flower shop", "plants", 0, 0, W, 4.9)
    F.z("store", "store", 0, 4.9, W, D)
    P.finish()


ALL = {"way/468538536": parking_house, "way/1235201681": side_street_garage, "way/1189678823": storage_house, "way/29889824": sculpture_hall, "way/1189678824": textile_house, "way/29904687": bikes_and_weights, "way/29827118": tyre_house, "way/985664753": small_garage,
       "way/29580235": small_showroom, "way/212273577": kiosk}
