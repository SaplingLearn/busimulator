"""Buildings of offices, most of them over shops or a hall at the sidewalk."""
from .base import Plan
from .looks import look

CALM = {"with": {"benches": False}}


def offices_over_shops(I, b):
    """way/1189678820: clothes, an optician and a pizza counter at the avenue beside the entrance hall, three floors of offices along a long corridor."""
    P = Plan(I, b, look(floor={"way": "auto_carpet_slate", "hall": "limestone_floor", "office": "auto_carpet_slate"}, wall={"way": "paint_white", "hall": "auto_slats"}, accents={"office": "auto_navy", "way": "auto_mustard"}, columns="square", column=0.46, seats=("#2F4B6B", "#8B9094", "#C99A3B"),
                        woods=("#D2B48A", "#6B4A35"), pots=("#C99A3B", "#2F4B6B", "#ECE6D8"), leaf="door_oak", frame="trim_dark", rail="glass", lamp={"hall": ("auto_ring", 4.0, 4.0, None)}))
    W, D = P.W, P.D
    x0, x1 = 13.6, 16.2
    a = P.core(17.0, x1, "right", "A")
    z = P.core(66.0, x1, "right", "B", lift=False, wash=0)
    F = P.floor(0)
    F.z("lobby", "lobby", 24.6, 0, W, 14.4)
    F.z("clothes shop", "clothes", 0, 0, 11.4, 22.0)
    F.z("optician's shop", "optician", 11.4, 0, 17.4, 14.4, to="corridor")
    F.z("pizza", "eat pizza", 17.4, 0, 24.6, 10.2, to="kitchen")
    F.z("kitchen", "eat kitchen", 17.4, 10.2, 24.6, 14.4)
    F.z("corridor", "corridor", 11.4, 14.4, W, 17.0)
    F.z("corridor", "corridor", x0, 17.0, x1, D)
    F.z("store", "store", 0, 22.0, x0, 28.0, to="clothes shop")
    F.z("commons", "commons", 0, 28.0, x0, 42.0)
    F.z("tea kitchen", "pantry", 0, 42.0, x0, 47.0)
    F.z("lobby", "lobby", 0, 47.0, x0, 56.0, **{"with": {"desk": False}})
    F.run(0, 56.0, x0, D, [("gym", 1.5), "change", "store"], along="v")
    F.run(x1, a, W, 66.0, ["seminar", ("open office", 2), ("meeting", 0.7), ("office", 0.7)], along="v")
    F.z("loading hall", "loading", x1, z, W, D, **{"with": {"van": False}})
    F.z("store", "store", x1 + P.depth, 17.0, W, a)
    west = {1: [("open office", 2.4), "meeting", "office", "office", ("open office", 1.8), "meeting", "office"], 2: ["office", "office", "meeting", "office", "pantry", "office", "office", "seminar", "office", "office"], 3: [("lounge", 1.2), ("open office", 3), "meeting", ("open office", 2.4), "office"]}
    east = {1: ["office", "copy", "office", "office", "meeting", "office"], 2: ["office", "office", "meeting", "office", "office", "office"], 3: ["office", "booths", "office", "meeting", "office"]}
    for F in P.floors[1:]:
        k = F.k
        F.z("corridor", "corridor", x0, 9.4, x1, D)
        F.run(0, 9.4, x0, D, west[k], along="v")
        F.run(0, 0, W, 9.4, [["seminar", "commons", "office", "office"], ["open office", "lounge", "meeting"], ["office", "commons", "open office"]][k - 1])
        F.run(x1, 9.4, W, 17.0, ["pantry"] if k == 2 else ["meeting"])
        F.run(x1, a, W, 66.0, east[k], along="v")
        F.z("office", "office", x1, z, W, D)
        F.z("store", "store", x1 + P.depth, 17.0, W, a)
    P.finish()


def event_house(I, b):
    """way/1189678819: bowls of greens at the avenue, a hall for talks and dinners behind; music, movement and offices above."""
    P = Plan(I, b, look(floor={"way": "auto_floor_pale", "hall": "parquet", "studio": "auto_floor_ply"}, wall={"way": "auto_mist", "hall": "auto_brick_painted"}, accents={"studio": "auto_navy", "office": "auto_coral", "way": "auto_coral"}, columns="round", column=0.4, beams="steel", beam_mat="trim_black",
                        seats=("#C4583C", "#30475F", "#A9A294"), woods=("#A87A4F", "#59412F"), pots=("#C4583C", "#D8A63A", "#30475F"), leaf="door_dark", rail="iron"))
    W, D = P.W, P.D
    x0, x1 = 14.6, 17.2
    a = P.core(30.0, x0, "left", "A")
    z = P.core(66.0, x0, "left", "B", lift=False, wash=0)
    F = P.floor(0)
    F.z("lobby", "lobby", x0, 0, W, 16.0)
    F.z("bowl bar", "eat bowls", 0, 0, x0, 13.0, to="lobby")
    F.z("kitchen", "eat kitchen", 0, 13.0, 8.4, 18.0, to="bowl bar")
    F.z("wash room", "wash", 8.4, 13.0, x0, 18.0, to="corridor")
    F.z("event hall", "dining", 0, 18.0, x0, 30.0)
    F.z("corridor", "corridor", x0, 16.0, x1, D)
    F.z("corridor", "corridor", x1, 35.8, W, 38.6, **CALM)
    F.run(x1, 16.0, W, 35.8, [("copy", 0.5), ("kitchen", 1.2), ("store", 0.4)], along="v")
    F.run(x1, 38.6, W, D, [("lecture", 1.6), "seminar", ("loading", 1.5)], along="v")
    F.run(0, a, x0, 66.0, ["rehearsal", "dance"], along="v")
    F.run(0, z, x0, D, ["office", "meeting"], along="v")
    west = {1: ["practice", "practice", "control", "rehearsal", "practice", "practice"], 2: ["open office", "meeting", "office"], 3: ["dance", "lounge", "seminar"]}
    east = {1: ["rehearsal", "control", "practice", "practice", "practice", "seminar", "practice", "office", "office"], 2: ["office", "office", "pantry", "open office", "meeting", "office", "copy", "office"], 3: ["design", "office", "crit", "design", "office", "seminar"]}
    for F in P.floors[1:]:
        k = F.k
        F.run(0, 0, W, 10.0, [["seminar", "commons", "office"], ["open office", "commons"], ["dance", "commons", "office"]][k - 1])
        F.z("corridor", "corridor", x0, 10.0, x1, D)
        F.run(0, 10.0, x0, 30.0, [["dance"], ["office", "office", "office"], ["design"]][k - 1], along="v")
        F.run(0, a, x0, 66.0, west[k], along="v")
        F.run(x1, 10.0, W, D, east[k], along="v")
        F.run(0, z, x0, D, ["office", "store"], along="v")
    for F in P.floors:
        F.z("store", "store", 0, 30.0, x0 - P.depth, a)
    P.finish()


def hall_offices(I, b):
    """way/29930124: two floors round a tall hall with glass on to it."""
    P = Plan(I, b, look(floor={"way": "auto_floor_dark", "hall": "auto_floor_dark", "office": "auto_carpet_tile"}, wall={"hall": "auto_brick", "way": "paint_white"}, accents={"office": "auto_teal"}, columns="steel", column=0.36, column_mat="auto_sash", beams="steel", beam_mat="auto_sash", glimpse_frame="auto_sash",
                        seats=("#3E7476", "#C9883B", "#5C6166"), woods=("#C8A272", "#805C3F"), pots=("#C9883B", "#E8E1D2", "#3E7476"), lamp={"hall": ("auto_globe", 4.4, 4.4, None)}))
    W, D = P.W, P.D
    F = P.floor(0)
    F.z("hall", "lobby", 6.6, 0, 20.6, 23.0, tall=1)
    F.z("office", "office", 0, 0, 6.6, 8.0)
    F.z("meeting room", "meeting", 0, 8.0, 6.6, 15.0)
    F.z("meeting room", "meeting", 0, 15.0, 6.6, 23.0)
    F.z("cafe", "cafe", 20.6, 0, W, 13.0, to="hall")
    F.z("reading room", "library", 20.6, 13.0, W, 23.0)
    a = P.core(9.0, 25.6, "back", "A")
    dep = 25.6 + P.depth
    F.z("open office", "open office", a, 25.6, W, 42.0)
    F.z("office", "office", 0, 25.6, 6.4, dep)
    F.run(0, dep + 2.4, a, D, ["pantry", "office", "store"])
    F.run(a, 42.0, W, D, ["seminar", "office"], to=None)
    F = P.floor(1)
    F.run(0, 0, 6.6, 23.0, ["office", "office", "office"], along="v", glimpse=0)
    F.run(20.6, 0, W, 23.0, ["open office", "meeting"], along="v")
    F.z("open office", "open office", a, 25.6, W, D)
    F.z("office", "office", 0, 25.6, 6.4, dep)
    F.run(0, dep + 2.4, a, D, ["pantry", "office", "seminar"])
    for F in P.floors:
        F.z("corridor", "corridor", 0, 23.0, W, 25.6)
        F.z("corridor", "corridor", 6.4, 25.6, 9.0, dep + 2.4, **CALM)
        F.z("corridor", "corridor", 9.0, dep, a, dep + 2.4, **CALM)
    for n in ("office", "office 2", "office 3", "open office", "meeting room", "corridor"):
        P.overlook(1, n, "hall")
    P.finish()


def reading_offices(I, b):
    """way/29828853: offices round a reading room, a hall one crosses from the avenue to the lane."""
    P = Plan(I, b, look(floor={"way": "oak_boards_dark", "hall": "auto_floor_terrazzo", "office": "auto_carpet_wine"}, wall={"way": "paint_cream", "hall": "paint_cream"}, dado={"hall": ("wood_panel", 1.1)}, columns="square", column=0.44, beams="wood", beam_mat="#8A6242/wood", accents={"office": "auto_clay"}, leaf="door_oak", frame="oak_dark",
                        seats=("#7C3A2E", "#4B5C4E", "#B08A52"), woods=("#6F4B32", "#9A7048"), pots=("#7C3A2E", "#B08A52", "#E7DCC5"), rail="walnut", stair="oak_dark", heating="auto_rad", lamp={"hall": ("auto_globe", 3.8, 3.8, None), "way": ("auto_globe", 3.6, 3.6, None)}))
    W, D = P.W, P.D
    x0, x1 = 16.0, 18.4
    a = P.core(20.0, x1, "right", "A")
    F = P.floor(0)
    F.z("lobby", "lobby", 6.4, 0, x1, 17.6)
    F.z("office", "office", 0, 0, 6.4, 8.0, to="lobby")
    F.z("corridor", "corridor", 0, 8.0, 6.4, 10.4, **CALM)
    F.z("meeting room", "meeting", 0, 10.4, 6.4, 17.6)
    F.z("reading room", "library", x1, 0, W, 17.6, to="lobby")
    F.run(0, 20.0, x0, D, [("open office", 1.8), "seminar", ("lounge", 0.8), "office"], along="v")
    F.run(x1, a, W, D, ["meeting", "office", "copy", "store"], along="v")
    F = P.floor(1)
    F.run(0, 0, W, 17.6, ["open office", "commons", "meeting"])
    F.run(0, 20.0, x0, D, ["office", "seminar", "pantry", "open office"], along="v")
    F.run(x1, a, W, D, ["office", "office", "office", "office"], along="v")
    for F in P.floors:
        F.z("corridor", "corridor", 0, 17.6, W, 20.0, **CALM)
        F.z("corridor", "corridor", x0, 20.0, x1, D)
        F.z("store", "store", x1 + P.depth, 20.0, W, a)
    P.finish()


def tower(I, b):
    """way/29822911: seven floors. Two shops at the street, then office floors that repeat, each pair with other rooms at its ends."""
    P = Plan(I, b, look(floor={"way": "auto_carpet_ink", "hall": "marble", "office": "auto_carpet_ink"}, wall={"way": "paint_white", "hall": "limestone"}, accents={"office": "auto_mustard", "class": "auto_mustard"}, columns="square", column=0.6, beams="concrete", leaf="door_oak", frame="aluminium", rail="steel",
                        seats=("#C69332", "#3A4A5E", "#8E959A"), woods=("#C3986A", "#4C3527"), pots=("#C69332", "#3A4A5E", "#E9E4DA"), lamp={"hall": ("auto_ring", 4.2, 4.2, None)}))
    W, D = P.W, P.D
    c0, c1 = 12.4, 14.8
    a = P.core(17.0, c1, "back", "A")
    z = P.core(41.0, c1, "back", "B", lift=False, wash=0)
    F = P.floor(0)
    F.z("lobby", "lobby", 14.4, 0, 28.6, c1)
    F.z("cafe", "cafe", 0, 0, 14.4, 17.6)
    F.z("electronics shop", "phones", 28.6, 0, W, c0)
    F.z("corridor", "corridor", 28.6, c0, W, c1, **CALM)
    F.z("kitchen", "kitchen", 0, 17.6, 6.0, D, to="cafe")
    F.ring("store", "store", [(6.0, 17.6), (14.4, 17.6), (14.4, c1), (17.0, c1), (17.0, D), (6.0, D)], to="cafe")
    F.z("corridor", "corridor", a, c1, a + 2.8, D, **CALM)
    F.z("reading room", "library", a + 2.8, c1, 41.0, D)
    F.z("loading hall", "loading", 44.1, c1, W, D, **{"with": {"van": False}})
    F.z("office", "office", 17.0, c1 + P.depth, a, D)
    kinds = {1: (["open office", "meeting", "open office"], ["office", "pantry"], ["open office"]), 2: (["office", "office", "seminar", "office", "office", "meeting"], ["office", "office"], ["class"]), 0: (["seminar", "open office", "lounge"], ["meeting", "copy"], ["office", "office"])}
    for F in P.floors[1:]:
        front, left, mid = kinds[F.k % 3]
        F.z("corridor", "corridor", 0, c0, W, c1, **CALM)
        F.run(0, 0, W, c0, front)
        F.run(0, c1, 17.0, D, left)
        F.run(a, c1, 41.0, D, mid)
        F.z("office", "office", 44.1, c1, W, D)
        F.z("store", "store", 17.0, c1 + P.depth, a, D)
    P.finish()


def furniture_house(I, b):
    """way/29932285: rooms to live in, set up for sale, on the ground floor; three quiet floors of offices."""
    P = Plan(I, b, look(floor={"way": "oak_boards", "sale": "oak_boards", "office": "auto_carpet_moss"}, wall={"way": "auto_sand", "sale": "paint_cream"}, accents={"office": "auto_moss", "class": "auto_moss"}, columns="round", column=0.34, beams="wood", beam_mat="#E2DACA", seats=("#5C6F4E", "#B0613C", "#CBBFA6"),
                        woods=("#B78857", "#6E4C34", "#D3B283"), pots=("#B0613C", "#5C6F4E", "#EFE7D8"), leaf="door_oak", rail="oak", lamp={"sale": ("auto_globe", 3.4, 3.4, None)}))
    W, D = P.W, P.D
    P.core(W, 24.4, "back", "A", flip=True, wash=1)
    x1 = W - 8.15
    F = P.floor(0)
    F.z("lobby", "lobby", 0, 0, 8.0, 14.0, **{"with": {"seats": 1}})
    F.ring("furniture shop", "furniture", [(8.0, 0), (W, 0), (W, 22.0), (0, 22.0), (0, 14.0), (8.0, 14.0)], to="lobby")
    F.link("furniture shop", "corridor")
    F.z("store", "store", 0, 34.0, W, D, to="workshop")
    F.z("workshop", "wood", 0, 24.4, x1, 34.0)
    rooms = {1: ("open office", ["meeting", "office"], ["office", "seminar"]), 2: ("office", ["office", "office"], ["pantry", "office"]), 3: ("lounge", ["design"], ["office", "meeting"])}
    for F in P.floors[1:]:
        front, left, rear = rooms[F.k]
        F.run(0, 0, W, 12.0, [front, "office"] if front != "office" else ["office", "meeting", "office"])
        F.z("corridor", "corridor", 0, 12.0, W, 14.2, **CALM)
        F.z("corridor", "corridor", 10.0, 14.2, 12.2, 22.0, **CALM)
        F.run(0, 14.2, 10.0, 22.0, ["office"])
        F.run(12.2, 14.2, W, 22.0, ["copy"] if F.k == 1 else ["office"])
        F.run(0, 24.4, x1, 34.0, left)
        F.run(0, 34.0, W, D, rear)
    for F in P.floors:
        F.z("corridor", "corridor", 0, 22.0, W, 24.4, **CALM)
    P.finish()


def lane_offices(I, b):
    """way/1189678830: four small units side by side in the side street, each with its own door, one floor joined above."""
    P = Plan(I, b, look(floor={"way": "vinyl_grey", "office": "auto_floor_ply"}, columns=None, beams="wood", beam_mat="#A57C54/wood", accents={"office": "auto_plum"}, seats=("#6B4460", "#5D7A72", "#B98A45"), woods=("#C9A477", "#7D5B41"), pots=("#6B4460", "#B98A45", "#E6DECF"), duct=None))
    W, D = P.W, P.D
    c1 = 5.9
    P.stair("A", 40.8, c1, W, D + 1, up="back")
    F = P.floor(0)
    F.z("lobby", "lobby", 37.0, 0, W, c1, **{"with": {"desk": False, "seats": 1}})
    F.z("corridor", "corridor", 37.0, c1, 40.8, D, **CALM)
    for i, (use, name) in enumerate((("design", "design studio"), ("eat bubble_tea_ices", "bubble tea and ices"), ("model", "model workshop"))):
        u0, u1 = 37.0 * i / 3, 37.0 * (i + 1) / 3
        F.z(name, use, u0, 0, u1, 7.8)
        F.z("wash room", "wash", u0, 7.8, u0 + 3.2, D, to=name)
        F.run(u0 + 3.2, 7.8, u1, D, ["pantry", ("store", 0.7)], to=name)
    F = P.floor(1)
    F.z("corridor", "corridor", 0, 3.7, W, c1)
    F.run(0, 0, W, 3.7, ["office", "office", "meeting", "office", "office", "pantry", "office"])
    F.run(0, c1, 40.8, D, [("open office", 1.7), "office", ("wash", 0.5), ("wash", 0.5), "seminar", ("open office", 1.5)])
    P.finish()


ALL = {"way/1189678820": offices_over_shops, "way/1189678819": event_house, "way/29930124": hall_offices, "way/29828853": reading_offices, "way/29822911": tower, "way/29932285": furniture_house, "way/1189678830": lane_offices}
