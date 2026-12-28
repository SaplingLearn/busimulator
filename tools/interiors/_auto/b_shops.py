"""Buildings with shops at the sidewalk and rooms to exercise, learn or work above and behind them."""
from .._plans import beside_doors
from .base import Plan
from .looks import look

CALM = {"with": {"benches": False}}


def low_block(I, b):
    """way/212272917: a row of shops of about 1920 under a high cornice, their floor four steps over the pavement, with a long low
    wing behind each end and a yard between them. Four front doors: the portico (a store for everyday goods, which goes on in the
    left wing), a hall with a barber's shop beside it that leads to the workshops in the right wing, and two at a taco bar."""
    P = Plan(I, b, look(floor={"sale": "auto_floor_grey"}, columns="steel", column=0.3, column_mat="auto_sash", beams="wood", beam_mat="oak_dark", pots=("#C75B39", "#3E7476", "#D9A53A", "#E4DCCB"), woods=("#B98B5E", "#6B4A33", "#D3B58A"), seats=("#8A3B32", "#3E5F70", "#A98B4A")),
             levels=[(0.6, 4.4)])
    # The door of the middle bay opens on the raised walk behind its rail and hedge, with no steps before it: it stays shut
    # (src/interiors-world.js knows only the way straight out). The other three have their steps.
    P.shut |= {d.i for d in b.doors if 30.0 < d.u < 36.0}
    W, D = P.W, P.D
    F = P.floor(0)
    high = {"more": 1.2}                                     # the front part is 7 m high, the wings 5.5
    F.z("everyday goods", "grocer", 0, 0, 18.9, 23.4, **high)
    F.z("clothes", "clothes", 0, 23.4, 18.2, 46.0)
    F.link("everyday goods", "clothes", "wide", w=3.4)
    F.z("stock room", "movers", 0, 46.0, 18.2, 70.0, to="clothes")
    F.z("staff room", "lounge", 0, 70.0, 9.0, D, to="stock room")
    F.z("office", "office", 9.0, 70.0, 18.2, D, to="stock room")
    F.z("hall", "lobby", 18.9, 0, 23.0, 17.8, **{"with": {"seats": 1}}, **high)
    F.z("barber's shop", "barber", 23.0, 0, 29.1, 17.8, to="hall")
    F.z("taco bar", "eat taco_bar", 29.1, 0, W, 12.4)
    F.z("cold store", "store", 29.1, 12.4, 34.9, 17.8, to="kitchen")
    F.z("kitchen", "eat kitchen", 34.9, 12.4, W, 17.8, to="taco bar")
    F.z("corridor", "corridor", 18.9, 17.8, 41.0, 20.2, **CALM)
    F.z("store", "store", 41.0, 17.8, W, 22.0, to="kitchen")
    F.z("wash room", "wash", 18.9, 20.2, 25.1, 23.4)
    F.z("corridor", "corridor", 37.3, 20.2, 41.0, D, **CALM)
    F.z("wood workshop", "wood", 25.1, 20.2, 37.3, 40.2)
    F.z("model workshop", "model", 24.0, 40.2, 37.3, 61.0)
    F.z("painting studio", "paint", 24.0, 61.0, 37.3, D)
    P.finish()


def two_shops_deep(I, b):
    """way/1189678818: behind the white colonnade a hall with a burrito bar on its left and a bank on its right; it leads to a
    fitness hall and studios in the high wing at the back, which has no windows. One floor, four steps over the pavement."""
    P = Plan(I, b, look(floor={"way": "auto_floor_pale", "hall": "auto_floor_pale"}, wall={"way": "auto_brick_painted", "sale": "auto_brick"}, columns="steel", column=0.3, column_mat="auto_sash_green", beams="wood", beam_mat="#8A6A48/wood", accents={"studio": "auto_teal"},
                        pots=("#D06A35", "#3F7F6B", "#E1B34A", "#E9E3D4"), seats=("#3F7F6B", "#565C61", "#C9862F"), woods=("#C49A67", "#7B5A3C")),
             levels=[(0.6, 4.5)])
    # Two doors stay shut: the back door is at the height of the yard, 0.6 m under the floor, and the right one of the front
    # opens on the terrace behind its rail, with no steps before it: src/interiors-world.js knows only the way straight out.
    P.shut |= {d.i for d in b.doors if d.y < 0.3 or d.v < 1.0 and d.u > 20.0}
    W, D = P.W, P.D
    F = P.floor(0)
    high = {"more": 1.9}                                     # the wing is 2 m higher than the front
    F.z("burrito bar", "eat burritos", 0, 0, 13.3, 14.0, **{"with": {"street": 0}})
    F.z("kitchen", "eat kitchen", 0, 14.0, 7.5, 21.8, to="burrito bar")
    F.z("store", "store", 7.5, 14.0, 13.3, 21.8, to="burrito bar")
    F.z("hall", "lobby", 13.3, 0, 19.6, 15.6)
    F.link("burrito bar", "hall", "wide", w=3.0)
    F.z("bank", "open office", 19.6, 0, W, 15.6, to="hall", door="glass", glimpse=2.0)
    F.z("corridor", "corridor", 13.3, 15.6, 22.3, 18.0, **CALM)
    F.z("wash room", "wash", 13.3, 18.0, 19.6, 21.8)
    F.z("corridor", "corridor", 19.6, 18.0, 22.3, 29.0, **CALM)
    F.run(22.3, 15.6, W, 21.8, ["change", "change"], along="u")
    F.run(22.3, 21.8, W, 29.0, ["office", "lounge"], along="u")
    F.z("fitness room", "gym", 8.3, 29.0, W, 53.0, to=("corridor 2", "corridor 3"), **high)
    F.z("corridor", "corridor", 19.6, 53.0, 22.3, D, **CALM)
    F.run(8.3, 53.0, 19.6, D, [("dance", 1.4), ("dance", 1.0)], along="v", **high)
    F.run(22.3, 53.0, W, D, [("rehearsal", 1.3), "practice", "store"], along="v")
    P.finish()


def four_shops(I, b):
    """way/29823830: a cantina and three shops side by side, wide studios above them."""
    beside_doors(b)
    P = Plan(I, b, look(floor={"sale": "auto_floor_ply", "way": "auto_floor_grey", "studio": "auto_floor_ply"}, wall={"way": "auto_sand"}, columns="square", column=0.44, accents={"office": "auto_mustard", "way": "auto_clay"}, pots=("#B9532F", "#DDA437", "#4B6E58", "#EFE8DA"), seats=("#4B6E58", "#A65B3A", "#6C7076"), woods=("#A97C50", "#D0AF80")))
    W, D = P.W, P.D
    c0, c1 = 21.0, 23.6
    a = P.core(11.4, c1, "back", "A")
    F = P.floor(0)
    F.z("cantina", "eat cantina", 0, 0, 10.3, 15.5)
    F.z("kitchen", "eat kitchen", 0, 15.5, 6.6, c1, to="cantina")
    F.z("wash room", "wash", 6.6, 15.5, 10.3, 20.4, to="cantina")
    F.z("store", "store", 6.6, 20.4, 10.3, c1, to="kitchen")
    F.z("clothes shop", "clothes", 10.3, 0, 20.0, 15.5)
    F.z("plant shop", "plants", 20.0, 0, 30.4, 15.5)
    F.z("bakery", "cafe", 30.4, 0, W, 15.5)
    F.run(10.3, 15.5, W, c0, ["store", ("wash", 0.6), "store", ("kitchen", 1.1)])
    F.link("bakery", "kitchen")
    F.z("corridor", "corridor", 10.3, c0, W, c1, **CALM)
    F.z("store", "store", 0, c1, 11.4, D, to="kitchen")
    F.z("loading hall", "loading", a, c1, 31.0, D)
    F.z("rehearsal hall", "rehearsal", 31.0, c1, W, D)
    F.z("office", "office", 11.4, c1 + P.depth, a, D, to="loading hall")
    F = P.floor(1)
    d0, d1 = 15.0, 17.6
    F.run(0, 0, W, d0, ["dance", "open office", ("meeting", 0.5), "design"])
    F.z("corridor", "corridor", 0, d0, W, d1)
    F.z("corridor", "corridor", 9.0, d1, 11.4, D, **CALM)
    F.z("commons", "commons", 11.4, d1, W, c1)
    F.run(0, d1, 9.0, D, ["office", "office", "meeting", "office"], along="v")
    F.run(a, c1, W, D, ["class", "dance"])
    F.z("store", "store", 11.4, c1 + P.depth, a, D)
    P.finish()


def shop_row(I, b):
    """way/1189678829: a row of low shops, each with its own store room behind."""
    P = Plan(I, b, look(columns=None, beams="wood", beam_mat="#6B4B34/wood", floor={"sale": "auto_floor_ply"}, pots=("#D8643C", "#2F7A78", "#E0B040", "#F0E8D8"), woods=("#8C6242", "#C9A06C", "#B7B0A2"), seats=("#2F7A78", "#B24F39", "#5E6A76")))
    W, D = P.W, P.D
    F = P.floor(0)
    units = [("cafe", 0, 8.0, "kitchen", {}), ("records", 8.0, 19.5, "store", {"floor": "auto_carpet_ink", "wall": "auto_navy"}), ("optician", 19.5, 31.4, "store", {"floor": "auto_carpet_sand", "wall": "paint_white"}),
             ("bikes", 31.4, 47.3, "store", {"floor": "auto_floor_grey", "wall": "auto_brick"}), ("artshop", 47.3, W, "store", {"wall": "auto_mustard"})]
    for use, u0, u1, back, o in units:
        name = P.uses[use]["name"]
        F.z(name, use, u0, 0, u1, 15.8, **o)
        m = u0 + 3.0                                  # a wash room at the shop's left, the store or kitchen round it
        F.z("wash room", "wash", u0, 15.8, m, 18.9, to=name)
        F.ring(back, back, [(m, 15.8), (u1, 15.8), (u1, D), (u0, D), (u0, 18.9), (m, 18.9)], to=name)
    P.finish()


def slender_shop(I, b):
    """way/408045354: records and stage music below, a Korean grill at the avenue, design rooms on two floors above."""
    P = Plan(I, b, look(floor={"way": "auto_floor_dark", "class": "auto_carpet_ink", "sale": "auto_floor_black"}, wall={"sale": "auto_brick", "way": "auto_brick_painted"}, columns="wood", column=0.34, column_mat="oak_dark", beams="wood", beam_mat="oak_dark", accents={"class": "auto_plum", "studio": "auto_mustard", "office": "auto_plum"},
                        seats=("#6B4460", "#B78A3C", "#4F5F67"), woods=("#8C5E3C", "#5B3B28"), pots=("#C08A2C", "#6B4460", "#DBD2C0")))
    W, D = P.W, P.D
    c0, c1 = 24.6, 27.2
    P.core(0.0, c1, "back", "A")
    F = P.floor(0)
    F.z("record shop", "records", 0, 0, W, c0 - 5.0)
    F.z("office", "office", 0, c0 - 5.0, 8.0, c0, to="record shop")
    F.z("store", "store", 8.0, c0 - 5.0, 16.0, c0, to="record shop")
    F.z("corridor", "corridor", 16.0, c0 - 5.0, W, c1, **CALM)
    F.z("corridor", "corridor", 0, c0, 16.0, c1, **CALM)
    F.z("music shop", "instruments", 10.9, c1, W, 41.0)
    F.z("kitchen", "eat kitchen", 0, 36.0, 7.0, 41.0, to="korean grill")
    F.z("wash room", "wash", 7.0, 36.0, 10.9, 41.0, to="korean grill")
    F.z("store", "store", 0, c1 + P.depth, 10.9, 36.0, to="music shop")
    F.z("korean grill", "eat korean_grill", 0, 41.0, 13.0, D, to="kitchen")
    F.z("loading hall", "loading", 13.0, 41.0, W, D, **{"with": {"van": False}})
    for F in P.floors[1:]:
        k = F.k
        F.z("corridor", "corridor", 0, c0, W, c1)
        F.z("corridor", "corridor", 10.9, c1, 13.3, D, **CALM)
        F.run(0, 0, W, 13.0, [["design"], ["open office", "meeting"]][k - 1])
        F.run(0, 13.0, W, c0, [["seminar", "crit"], ["lounge", "pc"]][k - 1])
        F.run(0, c1 + P.depth, 10.9, D, [["model", "office"], ["office", "office", "seminar"]][k - 1], along="v")
        F.run(13.3, c1, W, D, [["class", "photo", "design"], ["office", "class", "seminar"]][k - 1], along="v")
    P.finish()


def print_house(I, b):
    """way/1189678827: a slightly wedge-shaped house: art supplies at the street, prints made behind, textile rooms above."""
    P = Plan(I, b, look(floor={"way": "auto_floor_pale", "studio": "auto_floor_pale"}, wall={"way": "paint_white", "studio": "auto_brick_painted"}, columns="wood", column=0.32, column_mat="#9A744E/wood", beams="wood", beam_mat="#9A744E/wood", accents={"way": "auto_coral", "class": "auto_coral"},
                        seats=("#D1573B", "#41566B", "#B9B3A4"), woods=("#C7A26F", "#8E6B4A"), pots=("#D1573B", "#E3AF35", "#41566B")))
    W, D = P.W, P.D
    c0, c1 = 15.0, 17.6
    P.core(0.0, c1, "back", "A")
    dep = c1 + P.depth
    F = P.floor(0)
    F.z("art supplies", "artshop", 0, 0, W, c0)
    F.z("lobby", "lobby", 13.0, c0, W + 1, 25.0, **{"with": {"seats": 1, "desk": False}})
    F.z("corridor", "corridor", 10.9, c1, 13.0, 46.0, **CALM)
    F.z("print studio", "print", 13.0, 25.0, W + 1, 46.0)
    F.z("office", "office", 0, dep, 10.9, dep + 5.0)
    F.z("dark room", "photo", 0, dep + 5.0, 10.9, 38.0)
    F.z("store", "store", 0, 38.0, 10.9, 46.0)
    F.z("model workshop", "model", 0, 46.0, W, D)
    F = P.floor(1)
    F.run(0, 0, W, c0, [("sew", 1.6), "seminar"])
    F.z("commons", "commons", 13.0, c0, W + 1, 25.0)
    F.z("corridor", "corridor", 10.9, c1, 13.0, D, **CALM)
    F.run(13.0, 25.0, W + 1, D + 1, ["sew", "open office", "class"], along="v")
    F.run(0, dep, 10.9, D + 1, ["office", "pantry", "office", "photo", "seminar"], along="v")
    for F in P.floors:
        F.z("corridor", "corridor", 0, c0, 13.0, c1, **CALM)
    P.finish()


def corner_grocer(I, b):
    """way/408045393: a grocer's shop with its cold store, a halal grill at the avenue, small offices upstairs."""
    P = Plan(I, b, look(floor={"sale": "checker_bw", "way": "auto_floor_college"}, wall={"sale": "paint_cream", "way": "paint_cream"}, columns="round", column=0.22, column_mat="auto_sash_green", beams="wood", beam_mat="#D8CFBC", accents={"office": "auto_moss", "class": "auto_moss"},
                        seats=("#47663F", "#B1772F"), woods=("#9C7044", "#CDAA77"), pots=("#47663F", "#C9482E", "#E8D9A8"), lamp={"sale": ("auto_dome", 2.8, 2.8, "#47663F")}))
    W, D = P.W, P.D
    P.core(W, 24.0, "back", "A", flip=True, lift=False, wash=1)
    F = P.floor(0)
    F.z("grocer's shop", "grocer", 0, 0, W, 21.6)
    F.z("corridor", "corridor", 0, 21.6, W, 24.0, **CALM)
    F.z("office", "office", 0, 24.0, 6.9, 24.0 + P.depth)
    F.z("corridor", "corridor", 6.9, 24.0, W - 5.85, 24.0 + P.depth, **CALM)
    F.z("store", "store", 0, 24.0 + P.depth, W, 35.0, to=("corridor 2", "kitchen"))
    F.z("kitchen", "eat kitchen", 0, 35.0, 11.4, 40.0, to="halal grill")
    F.z("wash room", "wash", 11.4, 35.0, W, 40.0, to="halal grill")
    F.z("halal grill", "eat halal_grill", 0, 40.0, W, D)
    F = P.floor(1)
    x0, x1 = 6.9, 9.0
    F.z("corridor", "corridor", 0, 21.6, W, 24.0, **CALM)
    F.z("corridor", "corridor", x0, 24.0 + P.depth, x1, D, **CALM)
    F.z("corridor", "corridor", 6.9, 24.0, W - 5.85, 24.0 + P.depth, **CALM)
    F.run(0, 0, W, 21.6, ["open office", "meeting"], along="v")
    F.run(0, 24.0, x0, D, ["office", "pantry", "office", "office", "seminar"], along="v")
    F.run(x1, 24.0 + P.depth, W, D, ["office", "office", "copy", "seminar"], along="v")
    P.finish()


def book_house(I, b):
    """way/29630322: books in front, a reading corner, a taqueria at the avenue, class rooms for evenings behind and above."""
    P = Plan(I, b, look(floor={"sale": "oak_boards", "way": "oak_boards", "class": "auto_carpet_moss"}, wall={"sale": "auto_moss", "way": "paint_cream"}, columns="wood", column=0.3, column_mat="oak", beams="wood", beam_mat="oak", accents={"class": "auto_moss", "office": "auto_clay"},
                        seats=("#5E3B2C", "#4E6B52", "#B4803A"), woods=("#7A5233", "#A97B4C"), pots=("#4E6B52", "#B4803A", "#E9DFC9"), rail="oak", stair="oak_dark", lamp={"sale": ("auto_globe", 3.0, 3.0, None)}, blinds="roller"))
    W, D = P.W, P.D
    c0, c1 = 28.2, 30.6
    a = P.core(0.0, c1, "back", "A", lift=False, wash=1)
    dep = c1 + P.depth
    F = P.floor(0)
    F.z("book shop", "books", 0, 0, W, 21.5)
    F.z("reading corner", "library", 0, 21.5, W, c0, to="book shop")
    F.z("lobby", "lobby", 5.95, dep, W, 41.4, **{"with": {"desk": False}})
    F.z("wash room", "wash", 0, dep, 2.2, 41.4, to="taqueria")
    F.z("kitchen", "eat kitchen", 2.2, dep, 5.95, 41.4, to="taqueria")
    F.z("taqueria", "eat taqueria", 0, 41.4, 7.4, D)
    F.z("classroom", "class", 7.4, 41.4, W, D)
    F.z("seminar room", "seminar", a + 2.5, c1, W, dep)
    F = P.floor(1)
    F.z("lounge", "lounge", 0, 0, W, 8.0)
    F.z("corridor", "corridor", 4.9, 8.0, 7.0, c0, **CALM)
    F.run(0, 8.0, 4.9, c0, ["office", "office", "copy", "office"], along="v")
    F.run(7.0, 8.0, W, c0, ["office", "office", "office"], along="v")
    F.z("tea kitchen", "pantry", a + 2.5, c1, W, dep)
    F.z("classroom", "class", 0, dep, a + 1.25, D)
    F.z("seminar room", "seminar", a + 1.25, dep, W, D)
    for F in P.floors:
        F.z("corridor", "corridor", 0, c0, W, c1, **CALM)
        F.z("corridor", "corridor", a, c1, a + 2.5, dep, **CALM)
    P.finish()


def pair_of_shops(I, b):
    """way/1119478978: two shops wall to wall, three food places at the avenue behind them, and one office floor over both."""
    P = Plan(I, b, look(floor={"sale": "auto_floor_hex", "office": "auto_carpet_moss", "way": "auto_floor_hex"}, wall={"sale": "paint_white", "way": "auto_teal"}, columns=None, beams="wood", beam_mat="#E4DDCD", accents={"office": "auto_teal"}, seats=("#C2703D", "#3E7476"), woods=("#D1AD7C", "#77553A"), pots=("#C2703D", "#3E7476", "#EDE4D0")))
    W, D = P.W, P.D
    c0, c1 = 18.8, 21.0
    a = P.core(0.0, c1, "back", "A", lift=False, wash=1)
    dep, x1 = c1 + P.depth, a + 2.9
    F = P.floor(0)
    F.z("entrance", "lobby", 8.2, 0, 11.4, 8.0, **{"with": {"desk": False, "seats": 0}})
    F.z("plant shop", "plants", 0, 0, 8.2, c0, to="entrance")
    F.ring("electronics shop", "phones", [(11.4, 0), (W, 0), (W, c0), (8.2, c0), (8.2, 8.0), (11.4, 8.0)], to="entrance")
    e = dep + 0.1                                            # three narrow places at the avenue, each with its own door
    F.z("southern chicken", "eat southern", 0, e, 5.95, D, to=())
    F.z("fiery chicken", "eat fiery", 5.95, e, 9.45, D, to="passage")
    F.z("pho", "eat pho", 9.45, e, W, D, to="kitchen")
    F.z("passage", "corridor", a, c1, x1, e, **CALM)
    F.z("kitchen", "eat kitchen", x1, c1, W, e, to="passage")
    F.link("plant shop", "corridor")
    F = P.floor(1)
    F.ring("open office", "open office", [(0, 0), (W, 0), (W, c0), (11.4, c0), (11.4, 13.0), (0, 13.0)])
    F.run(0, 13.0, 11.4, c0, ["meeting", "pantry"])
    F.z("office", "office", 0, dep, a, D)
    F.run(x1, c1, W, D, ["office", "office"], along="v")
    for F in P.floors:
        F.z("corridor", "corridor", 0, c0, W, c1, **CALM)
        F.z("corridor", "corridor", a, c1, x1, D, **CALM) if F.k else None
    P.finish()


def second_garage(I, b):
    """way/29941560: a counter in the glass at the end, service bays beside it. One storey (LiDAR)."""
    P = Plan(I, b, look(floor={"sale": "auto_floor_grey", "office": "auto_floor_ply", "way": "auto_floor_grey"}, wall={"sale": "auto_brick_painted"}, columns="steel", column=0.26, column_mat="auto_sash_green", beams="steel", beam_mat="auto_sash_green", seats=("#5E7A5C", "#C27C4A"), woods=("#C9A06C", "#8E6B4A"), pots=("#C46A3C", "#E8DCC2", "#5E7A5C")))
    W, D = P.W, P.D
    x0, x1, c0 = 6.1, 22.6, 6.4
    F = P.floor(0)
    F.z("lobby", "lobby", 0, 0, x0, c0, **{"with": {"seats": 1}})
    F.z("office", "office", 0, c0, x0, D)
    F.z("service bays", "service", x0, 0, x1, D)
    F.z("store", "store", x1, 0, W, c0 + 1.4, to="service bays")
    F.z("wash room", "wash", x1, c0 + 1.4, W, D, to="service bays")
    F.link("service bays", "lobby", "steel")
    P.finish()


ALL = {"way/212272917": low_block, "way/1189678818": two_shops_deep, "way/29823830": four_shops, "way/1189678829": shop_row, "way/408045354": slender_shop, "way/1189678827": print_house, "way/408045393": corner_grocer, "way/29630322": book_house,
       "way/1119478978": pair_of_shops, "way/29941560": second_garage}
