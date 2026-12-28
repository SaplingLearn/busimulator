"""Halls for art, media and making: the largest buildings of the row, and two with stages."""
from .._plans import beside_doors
from .base import Plan
from .looks import look


def showroom_hall(I, b):
    """relation/65269: five floors of a showroom palace. A tall hall with mushroom columns and a gallery at the street, workshops behind
    it, studios above; the uppermost ones have daylight from the roof."""
    P = Plan(I, b, look(floor={"hall": "auto_floor_terrazzo", "way": "auto_floor_terrazzo", "studio": "auto_floor_grey", "shop": "auto_floor_grey"}, wall={"hall": "plaster_white", "studio": "auto_white_matt"},
                        columns="mushroom", column=0.62, beams=None, lamp={"hall": ("auto_globe", 4.9, 4.9, None)}, accents={"way": "auto_mustard", "class": "auto_teal"}, rail="iron", stair="terrazzo", leaf="door_oak",
                        frame="trim_dark", heating="auto_rad", woods=("#A77B4A", "#7B5636", "#C9A671"), pots=("#C4552F", "#D9A53A", "#2F6F73", "#E3DBC9")))
    W, D = P.W, P.D
    P.grid = [W * k / 10 for k in range(1, 10)], [D * k / 8 for k in range(1, 8)]
    y0, w0, y1, w1 = P.yard or (29.0, 23.2, 46.3, 33.0)   # the court of light
    y0, w0, y1, w1 = y0 - 0.4, w0 - 0.4, y1 + 0.4, w1 + 0.4
    c1, d0, d1, x0, x1 = w0, 38.2, 40.8, 38.4, 42.6
    c0 = c1 - 2.9
    a = P.core(10.0, c1, "back", "A")
    z = P.core(56.5, c1, "back", "B")
    dep = c1 + P.depth
    F = P.floor(0)
    F.z("hall", "lobby", 24.5, 0, 46.5, c0, tall=1, **{"with": {"art": ("auto_art_tall", "auto_art_loop", "auto_art_stack")}})
    F.z("gallery", "gallery", 0, 0, 24.5, c0)
    F.z("cafe", "cafe", 46.5, 0, 59.5, c0)
    F.z("art supplies", "artshop", 59.5, 0, W, c0)
    F.z("corridor", "corridor", 0, c0, W, c1)
    F.z("corridor", "corridor", x0, c1, x1, D, **{"with": {"lockers": True}})
    F.z("corridor", "corridor", 0, d0, x0, d1)
    F.z("corridor", "corridor", x1, d0, W, d1)
    F.z("model workshop", "model", 0, c1, 10.0, d0)
    F.z("wood workshop", "wood", a, c1, x0, d0)
    F.z("photo studio", "photo", x1, c1, 56.5, d0)
    F.z("office", "office", z, c1, W, d0)
    F.run(0, d1, x0, D, [("sculpt", 1.2), ("print", 1), ("sculpt", 0.8)])
    F.z("metal workshop", "metal", x1, d1, 58, D)
    F.z("loading hall", "loading", 58, d1, W, D)
    fronts = {1: ("paint", None, ("seminar", "paint")), 2: ("design", "crit", ("design",)), 3: ("library", "commons", ("sew",)), 4: ("paint", "gallery", ("paint",))}
    west = {1: ("office", "seminar"), 2: ("crit",), 3: ("office", "seminar"), 4: ("sew",)}
    east = {1: ("pc",), 2: ("photo",), 3: ("pc",), 4: ("model",)}
    north = {1: ("office", "meeting", "office", "pantry"), 2: ("seminar", "office", "pantry"), 3: ("office", "office", "meeting", "pantry"), 4: ("lounge", "office")}
    rear = {1: ("class", "seminar", "draw", "draw", "class"), 2: ("design", "model", "design"), 3: ("class", "seminar", "sew", "office", "office", "class"), 4: ("paint", "sculpt", "draw", "paint")}
    for F in P.floors[1:]:                                 # the upper floors go round the court
        k = F.k
        F.z("corridor", "corridor", 0, c0, W, c1)
        F.z("corridor", "corridor", y0 - 2.7, c1, y0, d0)
        F.z("corridor", "corridor", 0, d0, W, d1, **{"with": {"lockers": k in (1, 2)}})
        left, mid, right = fronts[k]
        F.run(0, 0, 24.5, c0, [left])
        F.run(46.5, 0, W, c0, right)
        if mid:
            F.run(24.5, 0, 46.5, c0, [mid])
        F.run(0, c1, 10.0, d0, ["office", "office"])
        F.run(z, c1, W, d0, ["meeting", "office"])
        F.run(a, c1, y0 - 2.7, d0, west[k], along="v")
        F.run(y1, c1, 56.5, d0, east[k])
        F.run(y0, w1, y1, d0, north[k], along="u")
        F.run(0, d1, W, D, rear[k], roof="saw" if k == 4 else None)
    for F in P.floors:
        for u0, u1 in ((10.0, a), (56.5, z)):
            F.z("store", "store", u0, dep, u1, d0)
    P.overlook(1, "painting studio", "hall")
    P.overlook(1, "seminar room", "hall")
    P.overlook(1, "corridor", "hall")
    P.finish()


def media_house(I, b):
    """way/300843497: an L of four floors. Film studios and workshops below, rooms to cut and mix, offices and studios above."""
    beside_doors(b)
    P = Plan(I, b, look(floor={"hall": "auto_floor_dark", "way": "auto_floor_grey", "office": "auto_carpet_ink", "studio": "auto_floor_grey"}, wall={"hall": "auto_brick", "way": "auto_mist"}, columns="square", column=0.5,
                        column_mat="auto_brick_painted", accents={"office": "auto_navy", "class": "auto_coral", "way": "auto_navy"}, lamp={"hall": ("auto_ring", 4.8, 4.8, None)}, leaf="door_dark", frame="trim_dark",
                        seats=("#C0552E", "#39475A", "#8A8F92", "#D0A13A"), woods=("#C9A878", "#5E4632"), pots=("#E0A030", "#B8432F", "#2E5C74")))
    W, D = P.W, P.D
    c0, c1, x0, x1 = 31.4, 34.0, 66.4, 69.2
    a = P.core(14.5, c1, "back", "A")
    z = P.core(38.0, x1, "right", "B")
    dep = c1 + P.depth
    F = P.floor(0)
    F.z("lobby", "lobby", x1, 0, W, 19)
    F.z("corridor", "corridor", x0, 6.4, x1, D)
    F.z("reading room", "library", 50, 6.4, x0, 24)
    F.z("office", "office", 60.6, 0, x1, 6.4, to="lobby")
    F.z("corridor", "corridor", 14.5, c0, x0, c1)
    F.z("movers' store", "movers", 0, 17, 14.5, c0)
    F.z("loading hall", "loading", 0, c0, 14.5, 50)
    F.run(14.5, 17, 50, c0, [("tv studio", 1.5), ("control", 0.42), ("tv studio", 1.2)])
    F.run(a, c1, 48.4, 50, ["wood", "metal"])
    F.z("commons", "commons", 50, 24, x0, c0)
    F.z("rehearsal hall", "rehearsal", 48.4, c1, x0, 48)
    F.z("store", "store", 48.4, 48, x0, 60)
    F.z("assembly hall", "assembly", 51, 60, x0, D)
    F.run(x1, 19, W, 38, ["office", "meeting", "office", "office"])
    F.z("loading hall", "loading", x1, z, W, 66)
    F.z("model workshop", "model", x1, 66, W, D)
    south = {1: ["open office", "rehearsal", "open office"], 2: ["class", "seminar", "class", "seminar", "pc"], 3: ["design", "crit", "design"]}
    north = {1: ["control", "control", "photo", "control"], 2: ["seminar", "office", "office", "class"], 3: ["paint", "draw"]}
    for F in P.floors[1:]:
        k = F.k
        F.z("corridor", "corridor", 0, c0, x0, c1)
        F.z("corridor", "corridor", x0, 0, x1, D)
        F.run(0, 17, 60.6, c0, south[k], roof="lantern" if k == 3 else None)
        F.z("meeting room", "meeting", 0, c1, 14.5, 41)
        F.z("office", "office", 0, 41, 14.5, 50, to="meeting room")
        F.run(a, c1, 48.4, 50, north[k])
        F.run(48.4, c1, x0, 60, [("photo", "lounge", "model")[k - 1]])
        F.run(51, 60, x0, D, [("open office", "class", "paint")[k - 1]])
        F.run(60.6, 0, x0, 17, ["office", "meeting"], along="v")
        F.run(60.6, 17, x0, c0, ["copy"])
        F.run(x1, 0, W, 38, {1: [("open office", 2), "meeting", "office", ("pantry", 0.8)], 2: ["seminar", "class", "office", "office"], 3: [("library", 2), "meeting", "seminar"]}[k])
        F.run(x1, z, W, D, {1: ["office", ("open office", 2), "meeting"], 2: ["class", "class", "seminar"], 3: [("design", 2), "seminar"]}[k])
    for F in P.floors:
        F.z("store", "store", 14.5, dep, a, 50)
        F.z(("tea kitchen", "lounge", "tea kitchen", "lounge")[F.k], ("pantry", "lounge", "pantry", "lounge")[F.k], x1 + dep - c1, 38, W, z)     # between the stairs and the windows of the side street
    P.finish()


def makers(I, b):
    """way/29513001: the product innovation building. One open floor with machines in groups, seen from the street and through glass;
    benches, printers and robots round it, class and project rooms upstairs."""
    P = Plan(I, b, look(floor={"hall": "auto_floor_pale", "way": "auto_floor_pale", "shop": "auto_floor_grey", "class": "auto_floor_pale"}, wall={"shop": "paint_white"}, columns="steel", column=0.34, column_mat="auto_red", beams="steel",
                        beam_mat="steel_dark", accents={"class": "auto_mustard", "way": "auto_coral", "hall": "auto_coral"}, glimpse_frame="auto_red", lamp={"shop": ("auto_bay", 4.6, 4.6, "#D9D6CE"), "hall": ("auto_line", 3.8, 3.2, None)},
                        paints=("#4F6E7C", "#C9CCC8", "#D8932E"), pots=("#D84B2B", "#E3B02F", "#2E7F8A"), seats=("#D06A2C", "#4A5560", "#8FA08A")))
    W, D = P.W, P.D
    c0, c1 = 26.2, 28.9
    z = P.core(24.0, c1, "back", "A")
    e = z + 2.4
    F = P.floor(0)
    F.z("lobby", "lobby", 34.5, 0, W, 9.5)
    F.z("assembly hall", "assembly", 14, 0, 34.5, c0, glimpse=3.0)
    F.z("corridor", "corridor", 34.5, 9.5, 36.8, c0)
    F.z("electronics benches", "electric", 36.8, 9.5, W, c0)
    F.z("robot workshop", "robot", 0, c1, 14.5, D + 1)
    F.z("metal workshop", "metal", 14.5, c1, 24.0, D + 1)
    F.z("loading hall", "loading", 24.0, 44, e, D + 1, **{"with": {"van": False}})
    F.z("3-D printing", "printers", e, c1, W, 38.4)
    F.z("wood workshop", "wood", e, 38.4, W + 1, D)
    F = P.floor(1)
    F.z("commons", "commons", 30.0, 0, W, 9.5)
    F.z("design studio", "design", 14, 0, 30.0, 15.4)
    F.z("classroom", "class", 14, 15.4, 30.0, c0)
    F.z("corridor", "corridor", 30.0, 9.5, 32.4, c0)
    F.run(32.4, 9.5, W, c0, ["seminar", "meeting"], along="v")
    F.z("open office", "open office", 0, c1, 24.0, 44)
    F.run(0, 44, 24.0, D + 1, ["office", "meeting", "office"], to="open office")
    F.run(24.0, 44, e, D + 1, ["pantry"])
    F.z("computer room", "pc", e, c1, W, 38.4)
    F.z("seminar room", "seminar", e, 38.4, W + 1, D)
    for F in P.floors:
        F.z("corridor", "corridor", 0, c0, W, c1)
        F.z("corridor", "corridor", z, c1, e, 44)
        F.z("store", "store", 24.0, c1 + P.depth, z, 44)
    P.finish()


def music_club(I, b):
    """way/408045310: a hall for music with a bar behind two shops; rehearsal and mixing rooms above."""
    P = Plan(I, b, look(floor={"way": "auto_floor_black", "hall": "auto_floor_black", "studio": "auto_floor_ply", "stage": "oak_boards_dark"}, wall={"way": "auto_plum", "hall": "auto_plum", "stage": "auto_dark_red"}, ceil={"way": "auto_ceiling_dark", "hall": "auto_ceiling_dark"},
                        columns="steel", column=0.32, column_mat="trim_black", beams="steel", beam_mat="trim_black", duct="steel_dark", leaf="door_dark", frame="trim_black", rail="iron", lamp={"hall": ("auto_globe", 3.6, 3.6, None), "way": ("auto_dome", 3.0, 3.0, "#B8862F")},
                        seats=("#7A2430", "#2C3A52", "#A5682E"), woods=("#5A3A26", "#7E5534"), pots=("#C08A2C", "#8E2F3A", "#4C6B57")))
    W, D = P.W, P.D
    calm = {"with": {"benches": False}}
    P.core(0.0, 16.0, "back", "A")
    F = P.floor(0)
    F.z("lobby", "lobby", 7.0, 0, 15.5, 13.5, **{"with": {"seats": 1}})
    F.z("record shop", "records", 0, 0, 7.0, 13.5)
    F.z("music shop", "instruments", 15.5, 0, W, 13.5)
    F.z("corridor", "corridor", 0, 13.5, W, 16.0, **calm)
    F.z("music hall", "club", 13.1, 16.0, W, 46.0)
    F.z("store", "store", 0, 16.0 + P.depth, 13.1, 33.0, to="music hall")
    F.z("dressing room", "dressing", 0, 33.0, 13.1, 39.5, to="music hall")
    F.z("dressing room", "dressing", 0, 39.5, 13.1, 46.0, to="music hall")
    F.z("loading hall", "loading", 11.0, 46.0, W, D, **{"with": {"van": False}})
    F.z("office", "office", 0, 46.0, 11.0, D, to="loading hall")
    F.apart("music hall", "loading hall")                # the stage stands at that wall
    F.link("dressing room 2", "loading hall")
    F.link("dressing room 2", "music hall")
    F = P.floor(1)
    F.z("corridor", "corridor", 0, 13.5, W, 16.0, **calm)
    F.z("corridor", "corridor", 10.9, 16.0, 13.4, D, **calm)
    F.run(0, 0, W, 13.5, [("dance", 1.2), "office", ("rehearsal", 1.3)])
    F.run(0, 16.0 + P.depth, 10.9, D, ["control", "practice", "practice", "practice", "control", "practice", "practice"], along="v")
    F.run(13.4, 16.0, W, D, [("rehearsal", 1.5), ("lounge", 0.6), ("dance", 1.4)], along="v")
    P.finish()


def small_theatre(I, b):
    """way/408045401: a black room with a stage behind the stone entry, a chicken place in the glass corner. The part on the avenue has one storey (LiDAR)."""
    P = Plan(I, b, look(floor={"way": "auto_floor_dark", "hall": "auto_floor_hex"}, wall={"way": "auto_clay", "hall": "auto_clay"}, columns="round", column=0.24, column_mat="auto_sand", beams="wood", beam_mat="oak_dark", leaf="door_dark",
                        seats=("#7C2F2A", "#46586B"), woods=("#6D4A30", "#A9794C"), pots=("#C46A3C", "#E1D7C0"), lamp={"hall": ("auto_dome", 2.8, 2.8, "#2E2B29")}))
    W, D = P.W, P.D
    calm = {"with": {"benches": False}}
    P.core(0.0, 21.8, "back", "A")
    F = P.floor(0)
    F.z("lobby", "lobby", 0, 0, 9.6, 19.6, **{"with": {"seats": 2, "cafe": True}})
    F.z("chicken", "eat chicken", 9.6, 0, W, 13.6, **{"with": {"street": 0}})       # its door is in the side street, its glass at the avenue
    F.z("kitchen", "eat kitchen", 9.6, 13.6, 15.2, 19.6, to="chicken")
    F.z("wash room", "wash", 15.2, 13.6, W, 19.6, to="chicken")
    F.z("corridor", "corridor", 0, 19.6, W, 21.8, **calm)
    F.z("corridor", "corridor", 10.9, 21.8, 13.2, 29.2, **calm)
    F.z("office", "office", 13.2, 21.8, W, 29.2)
    F.z("theatre", "theatre", 0, 29.2, W, 46.0, columns=False)
    F.z("dressing room", "dressing", 9.4, 46.0, W, D, to="theatre")
    F.z("store", "store", 0, 46.0, 9.4, D, to="theatre")
    F = P.floor(1)
    F.z("corridor", "corridor", 0, 19.6, W, 21.8, **calm)
    F.z("corridor", "corridor", 10.9, 21.8, 13.2, 40.0, **calm)
    F.run(0, 15.7, W, 19.6, ["office", "meeting", "office", ("pantry", 0.7)], along="u")
    F.run(13.2, 21.8, W, 40.0, ["office", "office", "office"], along="v")
    F.z("store", "store", 0, 21.8 + P.depth, 10.9, 32.0)
    F.z("dressing room", "dressing", 0, 32.0, 10.9, 40.0)
    F.z("movement studio", "dance", 0, 40.0, W, D)
    P.finish()


ALL = {"relation/65269": showroom_hall, "way/300843497": media_house, "way/29513001": makers, "way/408045310": music_club, "way/408045401": small_theatre}
