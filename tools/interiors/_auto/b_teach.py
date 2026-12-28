"""Buildings with class rooms: the two college buildings of the row and three more."""
from .base import Plan
from .looks import look

CALM = {"with": {"benches": False}}


def long_college(I, b):
    """way/1189678825: narrow and deep, a corridor from the street to the lane, seminar rooms and offices on both sides."""
    P = Plan(I, b, look(floor={"way": "auto_floor_college", "class": "auto_carpet_moss", "hall": "auto_floor_college"}, wall={"way": "auto_sand"}, accents={"class": "auto_moss", "office": "auto_sand", "hall": "auto_moss"}, columns="square", column=0.4,
                        seats=("#5F7550", "#C08A45", "#5D6A73"), woods=("#C2965F", "#94683F"), pots=("#6C8456", "#CFA24A", "#E6DFCF")))
    W, D = P.W, P.D
    x0, x1 = 15.4, 18.0
    a = P.core(20.0, x1, "right", "A", wash=1)
    P.core(60.5, x0, "left", "B", lift=False, wash=1)
    F = P.floor(0)
    F.z("lobby", "lobby", 0, 0, 18.0, 13)
    F.z("cafe", "cafe", 18.0, 0, W, 13)
    F.z("corridor", "corridor", x0, 13, x1, D)
    F.z("meeting room", "meeting", x1, 13, W, 20.0)
    F.run(0, 13, x0, 60.5, [("lecture", 1.5), ("class", 1), ("pc", 1), ("seminar", 0.8)])
    F.run(x1, a, W, 62.6, ["seminar", ("office", 0.5), ("office", 0.5), "class", ("office", 0.5), "seminar"])
    F.z("loading hall", "loading", x1, 62.6, W, 70, **{"with": {"van": False}})
    F.z("store", "store", x1, 70, W, D)
    F.z("classroom", "class", 0, 60.5 + 5.9, x0, D)
    west = {1: ["seminar", "class", "class", "seminar", "library"], 2: ["office", "office", "meeting", "office", "class", "seminar", "office"]}
    east = {1: ["office", "office", "office", "office", "meeting", "office", "office", "office"], 2: ["office", "office", "pantry", "office", "office", "office", "copy", "office"]}
    for F in P.floors[1:]:
        k = F.k
        F.z("commons", "commons", x0 - 5.4, 0, x1 + 4.6, 10.5)
        F.z("corridor", "corridor", x0, 10.5, x1, D)
        F.z("office", "office", 0, 0, x0 - 5.4, 10.5, to="commons")
        F.z("office", "office", x1 + 4.6, 0, W, 10.5, to="commons")
        F.run(0, 10.5, x0, 60.5, west[k])
        F.run(x1, 10.5, W, 20.0, ["office", "copy"], along="v")
        F.run(x1, a, W, D, east[k])
        F.z("seminar room", "seminar", 0, 60.5 + 5.9, x0, D)
    P.finish()


def college(I, b):
    """way/29939094: the college of general studies. Lecture halls on the ground floor, class rooms and offices round a court of light above."""
    P = Plan(I, b, look(floor={"way": "auto_floor_college", "hall": "auto_floor_college", "class": "vinyl_grey", "office": "auto_carpet_wine"}, wall={"way": "paint_cream", "hall": "auto_brick_buff"}, columns="round", column=0.5, column_mat="plaster_white",
                        accents={"class": "paint_blue", "way": "auto_clay", "office": "auto_sand"}, leaf="door_oak", frame="trim_dark", blinds="slats", seats=("#9C3F33", "#3E5872", "#8C8F86"), woods=("#B38352", "#80593A"), pots=("#9C3F33", "#E4DAC4", "#54705A"),
                        lamp={"hall": ("auto_dome", 3.6, 3.6, "#9C3F33")}))
    W, D = P.W, P.D
    a = P.core(0.0, 33.2, "back", "A")
    F = P.floor(0)
    F.z("lobby", "lobby", 13.0, 0, 28.0, 15.0)
    F.z("lecture hall", "lecture", 0, 0, 13.0, 15.0, to="lobby")
    F.z("reading room", "library", 28.0, 0, W, 15.0, to="lobby")
    F.z("corridor", "corridor", 17.0, 15.0, 20.0, 30.6, **{"with": {"lockers": True}})
    F.z("lecture hall", "lecture", 0, 15.0, 17.0, 30.6)
    F.z("classroom", "class", 20.0, 15.0, W, 30.6)
    F.z("corridor", "corridor", 0, 30.6, W, 33.2)
    F.z("corridor", "corridor", 19.6, 33.2, 22.0, D)
    F.z("office", "office", a, 33.2, 19.6, 33.2 + P.depth)
    F.run(0, 33.2 + P.depth, 19.6, D, ["class", "seminar"])
    F.run(22.0, 33.2, W, D, ["class", "seminar", "office"], along="v")
    rooms = {1: (["class", "seminar", "class"], ["class", "class"], ["class", "office", "office", "office"]), 2: (["class", "class", "seminar"], ["pc", "class"], ["seminar", "office", "office", "office"]),
             3: (["office", "office", "lounge", "office", "office"], ["seminar", "class"], ["office", "office", "meeting", "office"])}
    for F in P.floors[1:]:
        k = min(F.k, 3)
        front, mid, back = rooms[k]
        F.z("corridor", "corridor", 0, 12.6, W, 15.2, **{"with": {"lockers": k < 3}})
        F.z("corridor", "corridor", 17.0, 15.2, 20.0, 30.6)
        F.z("corridor", "corridor", 0, 30.6, W, 33.2)
        F.z("corridor", "corridor", 19.6, 33.2, 22.0, D, **CALM)
        F.run(0, 0, W, 12.6, front)
        F.run(0, 15.2, 17.0, 30.6, mid, along="v")
        F.run(20.0, 15.2, W, 30.6, ["seminar", "pantry"] if k == 3 else ["seminar", "office"], along="v")
        F.z("office", "office", a, 33.2, 19.6, 33.2 + P.depth)
        F.run(0, 33.2 + P.depth, 19.6, D, ["seminar", "class"] if k < 3 else ["office", "office", "office"])
        F.run(22.0, 33.2, W, D, back, along="v")
    P.finish()


def corner_academy(I, b):
    """way/29591283: a tall hall at the avenue with a tower in its corner (cafe, reading room, lobby), and behind it a block of
    five storeys: computer rooms, class rooms and offices. The block starts 19 m behind the front; its storeys are 3.9 m."""
    P = Plan(I, b, look(floor={"way": "auto_carpet_slate", "hall": "auto_floor_dark", "class": "auto_carpet_tile", "office": "auto_carpet_tile"}, wall={"way": "auto_mist", "hall": "paint_white"}, accents={"class": "auto_teal", "office": "auto_mist", "hall": "auto_teal"},
                        columns="round", column=0.44, seats=("#2F6E72", "#B9C0BE", "#D28C3C"), woods=("#D0AA76", "#8D6A48"), pots=("#2F6E72", "#D28C3C", "#EAE5D8"), frame="aluminium", rail="glass", blinds="roller", blind="#C6CFCF"),
             levels=[(0.0, 3.8), (4.2, 3.4), (8.1, 3.4), (12.0, 3.4), (15.9, 3.4)], upper=(0, 19.35, b.W, b.D))
    W, D = P.W, P.D
    hall, c0, c1, tower = 19.0, 25.4, 27.8, (32.4, 5.2)      # the end of the hall, the corridor, the tower's inner corner
    a = P.core(14.0, c1, "back", "A")
    dep = c1 + P.depth
    F = P.floor(0)
    high = {"more": 1.35}                                    # under the hall's own roof, over the glass of its front
    F.ring("lobby", "lobby", [(23.0, 0), (tower[0], 0), tower, (W, tower[1]), (W, hall), (23.0, hall)], **high)
    F.z("tower hall", "lobby", tower[0], 0, W, tower[1], more=3.7)
    F.z("cafe", "cafe", 11.6, 0, 23.0, hall, **high)
    F.z("reading room", "library", 0, 0, 11.6, hall, **high)
    F.link("reading room", "cafe", "glass")
    F.link("cafe", "lobby", "wide")
    F.z("commons", "commons", 23.0, hall, W, c0)
    F.run(0, hall, 23.0, c0, ["seminar", "office", "office", "seminar"])
    F.z("corridor", "corridor", 0, c0, W, c1)
    F.z("corridor", "corridor", a, c1, a + 2.4, 36.4, **CALM)
    F.z("lecture hall", "lecture", 0, c1, 14.0, D)
    F.z("computer room", "pc", 14.0, dep, a, D)
    F.z("back hall", "corridor", a, 36.4, a + 2.4, D, **CALM)      # the back door is in its side
    F.z("class room", "class", a + 2.4, c1, W, 32.6)
    F.z("loading hall", "loading", a + 2.4, 32.6, W, D, **{"with": {"van": False}})
    front = {1: ["class", "commons", "class"], 2: ["pc", ("commons", 0.7), "seminar", "office"], 3: ["open office", "meeting", "open office"], 4: ["design", ("lounge", 0.6), "class"]}
    left = {1: ["office", "office"], 2: ["seminar", "office"], 3: ["office", "office"], 4: ["class"]}
    right = {1: ["class"], 2: ["office", "office"], 3: ["office", "pantry"], 4: ["seminar", "office"]}
    back = {1: "seminar", 2: "library", 3: "meeting", 4: "seminar"}
    for F in P.floors[1:]:
        F.run(0, hall, W, c0, front[F.k], along="u")
        F.z("corridor", "corridor", 0, c0, W, c1)
        F.z("corridor", "corridor", a, c1, a + 2.4, 36.4, **CALM)
        F.run(0, c1, 14.0, D, left[F.k], along="u")
        F.z(P.uses[back[F.k]]["name"], back[F.k], 14.0, dep, a, D)
        F.z("copy room", "copy", a, 36.4, a + 2.4, D)
        F.run(a + 2.4, c1, W, D, right[F.k], along="u")
    P.finish()


def two_decks(I, b):
    """way/1235201680: cars stand on the ground floor behind a small entrance hall; class rooms on two floors above."""
    P = Plan(I, b, look(floor={"way": "vinyl_grey", "class": "auto_vinyl_studio"}, wall={"way": "paint_white", "garage": "paint_white"}, accents={"class": "auto_coral", "way": "auto_coral"}, columns="square", column=0.5, seats=("#D06D50", "#4C6171"), woods=("#C49C6C", "#6F6A63"), pots=("#D06D50", "#3F5B6B"),
                        blinds="roller"))
    W, D = P.W, P.D
    c0, c1 = 14.6, 17.2
    a = P.core(13.0, c1, "back", "A")
    F = P.floor(0)
    F.z("lobby", "lobby", 4.0, 0, 13.0, c1, **{"with": {"seats": 1}})
    F.z("office", "office", 0, 0, 4.0, c1, to="lobby")
    F.z("parking hall", "parking", 13.0, 0, W, c1)
    F.z("store", "store", 0, c1, 13.0, D, to="lobby")
    F.z("parking hall", "parking", a, c1, W, D)
    F.z("store", "store", 13.0, c1 + P.depth, a, D, to="parking hall 2")
    for F in P.floors[1:]:
        k = F.k
        F.z("corridor", "corridor", 0, c0, W, c1, **{"with": {"lockers": True}})
        F.run(0, 0, W, c0, [["class", "seminar", ("commons", 0.7), "class"], ["pc", "seminar", "lecture"]][k - 1])
        F.run(0, c1, 13.0, D, [["office", "office"], ["pantry", "office"]][k - 1])
        F.run(a, c1, W, D, [["class", "seminar"], ["class", "class"]][k - 1])
        F.z("store", "store", 13.0, c1 + P.depth, a, D, to=("office 2", "office")[k - 1])
    P.finish()


def hotel_school(I, b):
    """way/1189678822: the school of hospitality. A lobby like a hotel's, a dining room and a teaching kitchen, class rooms above."""
    P = Plan(I, b, look(floor={"way": "auto_carpet_wine", "hall": "parquet", "class": "auto_carpet_sand", "office": "auto_carpet_sand"}, wall={"way": "paint_cream", "hall": "paint_cream"}, columns="round", column=0.36, accents={"class": "auto_clay", "hall": "auto_navy", "office": "auto_sand"},
                        lamp={"hall": ("auto_ring", 3.8, 3.8, None), "way": ("auto_globe", 3.4, 3.4, None)}, leaf="door_oak", frame="oak_dark", rail="walnut", stair="oak_dark", seats=("#273B57", "#A8583A", "#C9B68F"), woods=("#7A4F31", "#A06B42"), pots=("#B99243", "#273B57", "#EFE7D6"),
                        blinds="long", blind="#6E3B34", heating="auto_convect"))
    W, D = P.W, P.D
    x0, x1 = 9.0, 11.4
    P.core(17.0, x1, "right", "A", wash=1)
    F = P.floor(0)
    F.z("lobby", "lobby", 0, 0, x1, 17.0)
    F.z("dining room", "dining", x1, 0, W, 17.0, to="lobby")
    F.z("corridor", "corridor", x0, 17.0, x1, D)
    F.z("training kitchen", "kitchen", 0, 27.0, x0, D)
    F.z("dining room", "dining", 0, 17.0, x0, 22.0)
    F.z("corridor", "corridor", 0, 22.0, x0, 27.0, **CALM)
    F.run(x1, 25.2, W, D, ["office", "store", "change", "store"], along="v")
    for F in P.floors[1:]:
        k = F.k
        F.z("corridor", "corridor", x0, 10.0, x1, D, **CALM)
        F.run(0, 0, W, 10.0, [("lounge", "class")[k - 1]])
        F.run(x1, 10.0, W, 17.0, ["office"])
        F.run(0, 10.0, x0, D, [["class", "seminar", "class", "seminar"], ["office", "office", "meeting", "office", "office", "seminar"]][k - 1], along="v")
        F.run(x1, 25.2, W, D, [["office", "office", "pantry", "office"], ["office", "office", "copy", "office"]][k - 1], along="v")
    P.finish()


def law_library(I, b):
    """way/29936567: the wing of the law library, two high floors over the ground floor, the top one under curved north lights.
    A hall behind the glass front, reading rooms with stacks on both sides of the stair, seminar rooms and offices to the front."""
    from .._food_kit import glass_over
    glass_over(b)                                                # the front is one pane with the door in it
    P = Plan(I, b, look(floor={"hall": "parquet", "way": "auto_carpet_wine", "office": "auto_carpet_wine", "class": "auto_carpet_sand"}, wall={"way": "paint_cream", "hall": "paint_cream"}, columns="round", column=0.5,
                        accents={"hall": "auto_navy", "class": "auto_navy", "office": "auto_sand"}, lamp={"hall": ("auto_ring", 4.4, 4.4, None)}, leaf="door_oak", frame="oak_dark", rail="walnut",
                        seats=("#273B57", "#7A2E2E", "#C9B68F"), woods=("#7A4F31", "#A06B42"), pots=("#B99243", "#273B57", "#EFE7D6")))
    W, D = P.W, P.D
    c0, c1, x0 = 12.6, 15.2, 7.6
    a = P.core(x0, c1, "back", "A", wash=1)
    dep = c1 + P.depth
    F = P.floor(0)
    F.z("lobby", "lobby", 0, 2.45, W, c0, **{"with": {"seats": 5}})        # the glass front stands back under the floor above
    F.z("corridor", "corridor", 0, c0, W, c1)
    F.z("side hall", "commons", 0, c1, x0, 25.4)                 # behind the side door
    F.z("reading room", "library", 0, 25.4, x0, D)
    F.z("reading room", "library", a, c1, W, D)
    F.z("commons", "commons", x0, dep, a, D)
    front = {1: ["seminar", "office", "office", "seminar"], 2: [("library", 2), "meeting"]}
    for F in P.floors[1:]:
        F.run(0, 0, W, c0, front.get(F.k, front[1]), along="u")
        F.z("corridor", "corridor", 0, c0, W, c1)
        F.z("reading room", "library", 0, c1, x0, D)
        F.z("reading room", "library", a, c1, W, D)
        F.z(*(("computer room", "pc") if F.k == 1 else ("study hall", "commons")), x0, dep, a, D)
    P.finish()


ALL = {"way/29936567": law_library, "way/1189678825": long_college, "way/29939094": college, "way/29591283": corner_academy, "way/1235201680": two_decks, "way/1189678822": hotel_school}
