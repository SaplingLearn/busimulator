"""Student Village II (33 Harry Agganis Way): the lobby and what lies round it on the first floor, and the level below.

The lobby is after the university's photographs (looked at only): pillars of polished metal, a ceiling of brown panels of bamboo with sunken
lamps, tall black and white panels, a red-orange wall, a round sofa on a patterned brown floor, armchairs on feet of maple; the hall of the
lifts in maple. That there is a level below which residents use is OWNER; what is in it no source says: every room there is ESTIMATE.
refs/survey/stuvi-inside.md. The floors of the flats are after the published plans, their doors stay shut: _dorm_sheets_east.py.
"""
import math

from . import _dorm_rooms_west as R, _facade
from ._auto.tools import along, around, basics, corner, lights, wall_things
from ._dorm_floors import raise_floors
from ._dorm_sheets_east import AGGANIS
from ._materials import M
from ._plans import G
from ._stuvi_kit import METAL
from ._west_rooms import room
from .dorms_west import fin, plan

MATERIALS = {"s2_bamboo": M("#9A6238", "wood", gloss=0.2), "s2_joint": M("#4A2E1C"), "s2_floor": M("#75614F", "tile_brick", 0.3, 0.16, 0.2), "s2_ink": M("#17181A", gloss=0.3), "s2_paper": M("#ECE9E1", gloss=0.1)}
BUILDINGS = {"way/155291470"}
LOW = -4.05                                                  # m: the floor of the level below
STAIR = (25.0, 6.3, 32.0, 8.05)


def parts(K):
    p = K.part("s2_pillar", tags="structure")                # polished sheets: a light stripe and a dark one, whichever side one stands
    for q, n in ((p, 20), (p.far, 10)):
        for i in range(n):
            a, b = 2 * math.pi * i / n, 2 * math.pi * (i + 1) / n
            m = METAL[(i * 20 // n * 3) % len(METAL)]
            x0, z0, x1, z1 = 0.42 * math.cos(a), 0.42 * math.sin(a), 0.42 * math.cos(b), 0.42 * math.sin(b)
            q.quad(m, (x1, 0.2, z1), (x0, 0.2, z0), (x0, 6.45, z0), (x1, 6.45, z1))
        q.cyl("plastic_black", 0, 0, 0, 0.2, 0.44, n=n)
        for y in (1.7, 3.3, 4.9):
            q.cyl("#5B6063", 0, 0, y, y + 0.02, 0.424, n=n, caps=False)
    p.solid(-0.42, -0.42, 0.42, 0.42, 6.4)
    p = K.part("s2_panel", tags="art")                       # a tall panel, black, with a drawing of pale stems
    p.box("s2_ink", -0.62, 0.0, -0.08, 0.62, 3.6, 0.08)
    for s in (-1, 1):
        for k in range(9):
            x, w, lean = -0.55 + 0.135 * k, 0.02 + 0.03 * ((k * 5) % 4) / 3, 0.05 * math.sin(k * 2.1)
            q = [(x * s, 0.12, 0.083 * s), ((x + w) * s, 0.12, 0.083 * s), ((x + w + lean) * s, 3.48, 0.083 * s), ((x + lean) * s, 3.48, 0.083 * s)]
            p.quad("s2_paper", *q)
            for j in range(4):
                y, d = 0.5 + 0.8 * j + 0.17 * (k % 4), 0.05 + 0.02 * (j % 2)
                x2 = x + lean * y / 3.5 + w
                p.tri("s2_paper", (x2 * s, y, 0.084 * s), ((x2 + d) * s, y + 0.12, 0.084 * s), (x2 * s, y + 0.2, 0.084 * s))
    p.solid(-0.62, -0.1, 0.62, 0.1, 3.6)


def build(I, b):
    """way/155291470"""
    I.floor(-1, y=LOW, h=3.0, label="B")
    P = plan(I, b, 3.55)
    big = 6.5
    rm = lambda label, q, what, *a, **o: P.room(0, label, "room", q if not isinstance(q[0], tuple) else None, what, *a, always=True, poly=q if isinstance(q[0], tuple) else None, opts=o)
    lobby = rm("lobby", (None, 7.2, 23.6, None), v2_lobby, **{**fin("dw_slate", "#EDE3CE", "s2_bamboo", h=big, walls={"right": "#AE6040/plaster"}), "skirting": "dw_maple_panel"}, lamps="always")
    lift = rm("lift lobby", (23.6 + G, 8.3, 36.5, 11.8), R.lift_hall, dict(front=3, back=3), False, **fin("dw_sand_tile", "dw_maple_panel", "ceiling_white", h=3.1))
    hub = rm("hall", (36.5 + G, 7.2, 47.0, 15.4), v2_hub, **fin("dw_sand_tile", "#EDE7D8", walls={"right": "dw_maple_panel"}, h=3.4))
    lounge = rm("lounge", (None, None, 15.9, 7.2 - G), v2_lounge, **fin("dw_carpet_sand", "#EFE9DA", h=5.4))
    music = rm("practice", (15.9 + G, None, 20.8, 7.2 - G), R.music, "#5A2620", **fin("dw_carpet_sand", "#D9D2C2", walls={"right": "#8B918C/plaster"}, h=3.5))
    multi = rm("common room", (20.8 + G, None, 34.3, 6.0), v2_multi, **fin("dw_carpet_grey", "#F0EBDD", walls={"left": "#AE6040/plaster"}, h=3.5))
    wash = rm("laundry", (34.3 + G, None, None, 7.2 - G), lambda D: R.laundry(D, "#F2F2EE", "#A9C2D4", most=36), **fin("tile_grey", "#EBD9AE", h=3.4))
    office = rm("office", (23.6 + G, 14.2, 30.35, None), R.office, **fin("carpet_grey", "#EFE9DA", h=3.0))
    mail = rm("mail room", (36.5 + G, 15.4 + G, 47.2, None), R.mail, "#8E9498", 5, "#D3A366", 2, 8, 3, **fin("dw_slate", "#EFEAE0", h=3.4))
    prints = rm("computer room", (31.05, 14.2, 36.5, None), R.print_room, **fin("carpet_grey", "#EFE9DA", h=3.2))
    study = rm("study room", (47.2 + G, 15.7, 61.0, None), v2_study, **fin("dw_carpet_sand", "#F1EDE2", h=3.5))
    tv = rm("students' lounge", (61.0 + G, 15.7, None, 24.4), v2_tv, **fin("dw_carpet_umber", "#EDE5D3", walls={"left": "#3F5A66/plaster"}, h=3.5))
    bike = rm("bicycle room", (61.0 + G, 24.4 + G, None, None), R.bikes, **fin("concrete", "#D9DAD4", h=3.4))
    I.skip_window(next(i for i, w in enumerate(b.windows) if abs(w.u - 13.9) < .2 and abs(w.v - 21.2) < .3), "the glass of the way in: the door stands there")
    # the way in is drawn as glass between two walls of a grey box
    I.entry(lobby, _facade.Door(-1, 13.9, 21.2, 1.9, 2.4, 0.0, 180.0, "#8E9498", True, "made", 0.0, 0.0), leaves=2, style="glass", frame="aluminium")
    m = I.mesh(lift)                                         # dark strips between the lifts, three bright fields in the ceiling
    for u in (28.0, 32.25):
        for v0, v1 in ((8.305, 8.33), (11.77, 11.795)):
            m.box("s2_ink", u - .22, 0, v0, u + .22, 3.1, v1)
    for u in (25.8, 30.05, 34.3):
        m.box("lamp_always", u - 1.2, 3.07, 9.35, u + 1.2, 3.095, 10.75, "+y"), m.box("ceiling_white", u - 1.32, 3.05, 9.23, u + 1.32, 3.07, 9.35), m.box("ceiling_white", u - 1.32, 3.05, 10.75, u + 1.32, 3.07, 10.87)
    P.gap(lobby, lift, w=3.2, h=2.7), P.gap(lift, hub, w=2.6, h=2.6)
    glass = dict(leaf="dw_maple_panel", frame="dw_maple_panel", style="glass", glazed=1.0)
    P.door(lobby, lounge, at=9.0, w=1.7, h=2.2, leaves=2, **glass), P.door(lobby, music, at=18.4, w=.95)
    P.door(music, multi, w=.95), P.door(lobby, office, at=16.6, w=.95)
    P.door(hub, wash, w=1.5, h=2.2, leaves=2, **glass), P.gap(hub, mail, w=2.4), P.door(mail, prints, at=22.0, w=.95), P.door(mail, study, at=22.0, w=1.6, h=2.2, leaves=2, **glass)
    P.door(study, tv, at=20.0, w=1.6, h=2.2, leaves=2, **glass), P.door(study, bike, at=28.0, w=1.2)
    P.door(multi, wash, at=3.0, w=.95)
    below(I, P, lobby, lift)
    P.dress()


def below(I, P, lobby, lift):
    """The level below. That residents use it is OWNER; which rooms lie there is ESTIMATE: bicycles and trunks, which older plans of the
    house put on floors of their own, a room to play table tennis in, a second room to practise in, the waste."""
    b = I.b
    rm = lambda label, q, what, *a, **o: P.room(-1, label, "room", q if not isinstance(q[0], tuple) else None, what, *a, poly=q if isinstance(q[0], tuple) else None, always=True, opts={**o, "h": 2.9, "windows": False})
    hall = rm("lower lift lobby", (23.6 + G, 8.3, 36.5, 11.8), lower_hall, **fin("dw_sand_tile", "#EDE7D8", walls={"front": "dw_maple_panel"}))
    way = rm("lower hall", (36.5 + G, 8.3, 47.0, 11.8), lower_way, **fin("vinyl_grey", "#EDE7D8"))
    bikes = rm("bicycle room", (None, None, 16.0, None), many_bikes, **fin("concrete", "block_white", "ceiling_white"))
    trunks = rm("storage", ((16.06, 11.92), (28.9, 11.92), (28.9, 14.2), (34.3, 14.2), (34.3, 19.1), (16.06, 19.1)), store, **fin("vinyl_grey", "block_white"))
    play = rm("games room", (34.4 + G, None, None, 8.3 - G), games, **fin("dw_carpet_grey", "#EFE9DA", walls={"right": "#AE6040/plaster"}))
    music = rm("practice", (34.4 + G, 11.8 + G, 40.4, 16.2), R.music, "#5A2620", **fin("dw_carpet_sand", "#D9D2C2", walls={"right": "#8B918C/plaster"}))
    waste = rm("recycling room", (40.4 + G, 11.8 + G, 47.0, None), recycling, **fin("tile_grey", "block_white"))
    front = rm("bicycle way", (16.0 + G, 8.3, 23.6 - G, 11.8), lower_way, **fin("concrete", "block_white"))
    # down there: a stair between the lobby and the common room, and one of the lifts
    st = dict(floor_mat="vinyl_grey", wall_mat="paint_white", ceil_mat="ceiling_white", skirting="trim_grey", lamps="always", windows=False)
    s0, s1 = I.room("stair 0", 0, rect=(23.72, 6.18, 33.4, 8.17), h=3.55, **st), I.room("lower stair", -1, rect=(23.72, 6.18, 33.4, 8.17), h=2.9, **st)
    I.stair(s1, s0, STAIR, up="left", kind="straight", mat="concrete", rail="steel", under="closed")
    I.ceil_put(s0, "auto_strip", 24.6, 7.1, 90), I.ceil_put(s0, "auto_strip", 29.0, 7.1, 0), I.ceil_put(s1, "auto_strip", 32.7, 7.1, 90)
    I.sign(lobby, "right", 7.72, 2.3, 0.5, 0.12, "STAIRS", board=None)
    I.door(lobby, s0, at=7.72, w=0.84, into=lobby, leaf="door_steel", style="vision", frame="trim_grey"), I.door(s1, hall, at=32.75, w=0.9, into=hall, leaf="door_steel", style="vision", frame="trim_grey")
    # the flats' floors, 3 to 25: the car stands before the lobby below, the real shafts are in the hall between the towers
    sheet = lambda n: AGGANIS["a" if n < 20 else "20" if n in (20, 22, 24) else "21"]
    raise_floors(I, b, {n - 2: (7.6 + 3.15 * (n - 3), 2.7, str(n), sheet(n)) for n in range(3, 26)}, dict(accent="#AE6040", accent2="#3F5A66", wood="#D3A366", leaf="dw_maple_panel"),
                 {"lift hall": ("A", [(-1, hall, "back", (30.1, 11.8)), (0, lift, "back", (30.1, 11.8))])})
    I.opening(hall, way, at=10.05, w=2.6, h=2.4), I.opening(hall, front, at=10.05, w=2.6, h=2.4)
    steel = dict(leaf="door_steel", style="vision", frame="trim_grey")
    I.door(front, bikes, at=10.05, w=1.5, leaves=2, into=bikes, **steel), I.door(front, trunks, at=19.0, w=1.2, into=trunks, **steel)
    I.door(way, play, at=40.6, w=1.7, h=2.2, leaves=2, into=play, leaf="dw_maple_panel", frame="dw_maple_panel", style="glass", glazed=1.0)
    I.door(way, music, at=38.6, w=0.95, into=music, leaf="dw_maple_panel", frame="dw_maple_panel", style="half", glazed=0.6), I.door(way, waste, at=43.0, w=1.0, into=waste, **steel)


def lower_hall(D):
    P, R_, c = room(D, "corridor")
    lights(P, R_, c, "auto_strip", 3.0, 2.6)
    R_.wall("dw_poster_board", "mid", R_.side("front")[0], front=0), R_.wall("auto_exting", "corner", R_.side("front")[0], front=0)
    R_.finish()


def lower_way(D):
    P, R_, c = room(D, "corridor")
    lights(P, R_, c, "auto_strip", 3.0, 2.6)
    basics(P, R_, c, heat=False, blinds=False, exting=True)
    R_.finish()


def many_bikes(D):
    """Two tiers would hold more; here they stand in rows, with a bench for repairs."""
    R.bikes(D, most=52)


def store(D):
    """Trunks and cases on steel shelves, tall lockers."""
    P, R_, c = room(D, "copy")
    lights(P, R_, c, "auto_strip", 3.4, 3.0)
    u0, v0, u1, v1 = R_.r.rect
    for e in (R_.side("back")[0], R_.side("right")[0]):
        along(R_, "auto_lockers", e, gap=.02, front=.9, most=12, tint="#7C97A6")
    for j in range(2):
        for i in range(8):
            R_.spot("shelf_stock", u0 + 4.2 + 1.22 * i, v0 + 2.4 + 2.2 * j, 0, tint="#8D9296")
    for k, (u, v) in enumerate(((u0 + .5, v1 - 1.2), (u0 + .5, v1 - 1.8), (u0 + 1.1, v1 - 1.1), (u0 + 1.1, v1 - 1.9))):
        R_.spot("suitcase", u, v, 90 + 7 * k, tint=("#8E2B2E", "#2F3F5C", "#3A3C3E", "#2A7F78")[k])
    basics(P, R_, c, exting=True, heat=False)
    R_.finish()


def recycling(D):
    P, R_, c = room(D, "copy")
    lights(P, R_, c, "auto_strip", 3.0, 2.6)
    for e in (R_.side("back")[0], R_.side("right")[0]):
        along(R_, "bin_recycling", e, gap=.25, front=.8, most=3)
    R_.wall("auto_sink", "corner", R_.side("left")[0], front=.7)
    wall_things(P, R_, c, ("dw_poster_board",), 1)
    basics(P, R_, c, exting=True, heat=False)
    R_.finish()


def games(D):
    P, R_, c = room(D, "lounge")
    lights(P, R_, c, "auto_strip", 3.4, 3.0)
    u0, v0, u1, v1 = R_.r.rect
    for v in (v0 + 1.9, v0 + 5.4):
        R_.spot("table_tennis", u0 + 3.2, v, 0, tint="#2F5F8C")
    R_.spot("dw_foosball", u0 + 7.4, v0 + 2.0, 90, tint="#2F3F5C")
    e = R_.side("right")[0]
    R_.wall("auto_tv", "mid", e, front=0)
    for i in range(3):
        R_.spot("sv_armchair", u1 - 2.7, (v0 + v1) / 2 - 1.1 + 1.1 * i, 90, tint=("#2E3033", "#8E2B2E")[i % 2])
    basics(P, R_, c, plants=1, exting=True)
    R_.finish()


def v2_lobby(D):
    """Pillars of polished metal round a floor in brown patterns, a round sofa on it, tall black and white panels, the desk before the red wall."""
    P, R_, c = room(D, "lobby")
    I, r = R_.I, R_.r
    u0, v0, u1, v1 = r.rect
    m, top = I.mesh(r), r.y + r.h
    # the ceiling: panels with dark joints, lamps sunk into them
    for k in range(1, int((u1 - u0) / 1.2) + 1):
        u = u0 + 1.2 * k
        if u < u1 - .1:
            m.box("s2_joint", u - .02, top - .012, v0 + .01, u + .02, top, v1 - .01, "+y-z+z")
    for k in range(1, int((v1 - v0) / 2.4) + 1):
        if v0 + 2.4 * k < v1 - .1:
            m.box("s2_joint", u0 + .01, top - .012, v0 + 2.4 * k - .02, u1 - .01, top, v0 + 2.4 * k + .02, "+y-x+x")
    for i in range(int((u1 - u0 - .6) / 2.4) + 1):
        for j in range(int((v1 - v0 - 1.2) / 2.4) + 1):
            I.ceil_put(r, "auto_down", u0 + 1.8 + 2.4 * i, v0 + 1.2 + 2.4 * j) if u0 + 1.8 + 2.4 * i < u1 - .5 else None
    R.quad_floor(R_, "s2_floor", 5.6, 8.6, 16.6, 17.2)
    for u in (6.6, 15.6):
        for v in (9.2, 16.6):
            R_.spot("s2_pillar", u, v, 0, force=True)
    R.desk(R_, 20.6, 14.4, 270, "#C98F50")
    for u, v, a in ((17.9, 17.6, 0), (19.6, 17.6, 0), (18.4, 10.6, 90)):
        R_.spot("s2_panel", u, v, a)
    R_.spot("dw_ring_sofa", 11.1, 12.9, 0, tint="#6B5A4C")
    for u, v, a in ((8.3, 10.7, 45), (8.3, 15.1, 135), (13.9, 10.7, 315), (13.9, 15.1, 225)):
        R_.spot("sv_armchair", u, v, a, tint="#5F7579")
    for v in (9.6, 14.6):
        t = R_.spot("sv_table_low", 2.4, v, 90)
        for x, z, q in ((0, -1.15, 0), (0, 1.15, 180)):
            R_.at(t, "sv_armchair", z, x, 90 if z < 0 else 270, tint="#5F7579")
        R_.spot("sv_sofa_two", 2.4, v + 1.6, 180, tint="#4B4F55") if v > 12 else None
    for u in (9.0, 12.6):
        t = R_.spot("sv_table_low", u, 18.0, 0)
        for x, q in ((-1.1, 90), (1.1, 270)):
            R_.at(t, "sv_armchair", x, 0, q, tint="#5F7579")
    for u, v in ((u0 + .5, v0 + .5), (u0 + .5, v1 - .5), (16.8, 7.9), (21.8, 18.4)):
        R_.spot("sv_dracaena", u, v, 40, tint="#26282B")
    wall_things(P, R_, c, ("auto_tv", "auto_painting"), 2)
    basics(P, R_, c, heat=False, blinds=False, exting=True)
    R_.finish()


def v2_hub(D):
    P, R_, c = room(D, "corridor")
    lights(P, R_, c, "auto_dome", 2.8, 2.8, "#D8D4C8")
    e = max(R_.side("right"), key=lambda e: R_.r.edge(e)[2])
    for part, t in (("vending_drinks", 1.4), ("auto_vending", 2.8), ("auto_vending", 4.2)):
        R_.wall(part, t, e, front=1.0)
    u0, v0, u1, v1 = R_.r.rect
    R.table_set(R_, u0 + 2.2, v1 - 2.2, "#8A6A4A", "auto_woodchair", "#55585C", 3)
    R_.spot("dw_soft_sofa", u0 + 2.0, v0 + 1.0, 0, tint="#A8322C", tint2="#7A5230"), R_.spot("dw_soft_sofa", u0 + 3.5, v0 + 1.0, 0, tint="#A8322C", tint2="#7A5230")
    R_.wall("fountain", "any", front=.6)
    for _ in range(2):
        corner(R_, "auto_tree", "#3A3C3E")
    wall_things(P, R_, c, ("dw_poster_board", "auto_pins"), 2)
    basics(P, R_, c, heat=False, blinds=False, exting=True)
    R_.finish()


def _striped(R_):
    R.stripes(R_, ("dw_carpet_grey", "dw_carpet_ochre"), .42)


def v2_lounge(D):
    """The striped carpet, round tables with a maple rim, armchairs in red and black."""
    P, R_, c = room(D, "lounge")
    _striped(R_)
    lights(P, R_, c, "auto_line", 3.6, 2.6)
    for i in range(3):
        R.table_set(R_, 2.8 + 4.6 * i, 5.0, "#8A5A34", "auto_shell", "#6E747A", 4)
    for i in range(3):
        u = 3.6 + 4.6 * i
        t = R_.spot("auto_table_low", u, 2.1, 0, tint="#8A5A34")
        for x, z, a in ((-1.1, 0, 90), (1.1, 0, 270), (0, -1.0, 0)):
            R_.at(t, "auto_armchair", x, z, a, tint=("#8E2B2E", "#2E3033")[(i + (x == 0)) % 2])
    wall_things(P, R_, c, ("auto_painting", "auto_tv", "dw_poster_board"), 4)
    basics(P, R_, c, plants=2, exting=True)
    R_.finish()


def v2_multi(D):
    """For meetings of a floor, for yoga and for cake: an open middle, stacked chairs, a screen."""
    P, R_, c = room(D, "seminar")
    lights(P, R_, c, "auto_strip", 3.4, 2.8)
    u0, v0, u1, v1 = R_.r.rect
    e = R_.side("left")[0]
    R_.wall("screen_projection", "mid", e, front=1.0)
    for j in range(3):
        for i in range(3):
            R_.spot("auto_shell", u0 + 4.0 + 1.1 * j, v0 + 1.6 + .8 * i, 270, tint="#5D7480")
    for v in (v0 + 1.6, v0 + 3.8):
        t = R_.spot("auto_table_meet", u1 - 2.6, v, 0, tint="#D8D4C8")
        around(R_, t, "auto_shell", None, "#5D7480")
    along(R_, "auto_chairs_stacked", R_.side("back")[0], gap=.25, front=.4, most=3, tint="#5D7480")
    basics(P, R_, c, exting=True, prints=2)
    R_.finish()


def v2_study(D):
    """Carrels in slate blue, long tables, red armchairs by the glass."""
    P, R_, c = room(D, "library")
    _striped(R_)
    lights(P, R_, c, "auto_line", 3.4, 3.0)
    u0, v0, u1, v1 = R_.r.rect
    for e in (R_.side("back")[0], R_.side("left")[0]):
        for t in along(R_, "dw_carrel_desk", e, gap=.02, front=1.1, most=8, tint="#7C97A6", tint2="#E8E4DA"):
            R_.at(t, "auto_chair", 0, R_.box("dw_carrel_desk")[5] + .36, 180, tint="#2E3033")
    for v in (v0 + 6.2, v0 + 9.4):
        t = R_.spot("auto_table_long", (u0 + u1) / 2 + .6, v, 0, tint="#8A5A34")
        around(R_, t, "auto_shell", None, "#6E747A", True, pitch=.8)
    for u in (u0 + 3.4, u0 + 8.6):
        t = R_.spot("auto_table_low", u, v0 + 2.4, 0, tint="#8A5A34")
        for x, z, a in ((-1.1, 0, 90), (1.1, 0, 270), (0, 1.0, 180)):
            R_.at(t, "auto_armchair", x, z, a, tint="#8E2B2E")
    wall_things(P, R_, c, ("auto_board", "auto_painting"), 3)
    basics(P, R_, c, plants=2, exting=True)
    R_.finish()


def v2_tv(D):
    """Sofas before a large screen, table football behind them."""
    P, R_, c = room(D, "lounge", dict(seats=("#2E3033", "#8E2B2E"), woods=("#8A5A34",)))
    lights(P, R_, c, "auto_dome", 3.4, 3.0, "#D8D4C8")
    u0, v0, u1, v1 = R_.r.rect
    e = R_.side("left")[0]
    R_.wall("auto_tv", "mid", e, front=0)
    for j in range(2):
        for i in range(3):
            R_.spot("dw_soft_sofa", u0 + 3.4 + 1.7 * j, (v0 + v1) / 2 - 1.45 + 1.45 * i, 270, tint=("#2E3033", "#8E2B2E")[j], tint2="#7A5230")
    R_.spot("dw_foosball", u0 + 8.4, v0 + 2.6, 0, tint="#2F3F5C"), R_.spot("table_tennis", u0 + 11.0, v1 - 2.6, 0)
    R.table_set(R_, u1 - 2.4, v0 + 4.6, "#8A5A34", "auto_shell", "#6E747A", 4)
    wall_things(P, R_, c, ("auto_painting", "auto_photo_row"), 3)
    basics(P, R_, c, plants=2, exting=True)
    R_.finish()
