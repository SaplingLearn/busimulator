"""The ground floors of the large student halls in the west: Student Village II, the third West Campus hall, 1019 Commonwealth
Avenue. (Student Village I with its market is in food_west.py, the two halls over the dining hall in west_dining.py.)

What the housing pages say and show is built as such: refs/survey/dorms-inside-west.md; where the rooms lie is ESTIMATE, for no plan
of a ground floor is published. Beyond the gates stand lifts that do not come; the homes above stay shut.
"""
from . import _dorm_rooms as R, _facade, _sets
from ._auto.tools import along, around, basics, corner, lights, settle, wall_things
from ._materials import M
from ._plans import G, Plan, beside_doors, doors_first
from ._west_rooms import auto, room

MATERIALS = {
    "dw_slate": M("#6E6A62", "tile", 0.6, 0.12, 0.3), "dw_sand_tile": M("#C2AE8C", "tile", 0.45, 0.08, 0.3), "dw_rug_brown": M("#4A3F38", "carpet"), "dw_carpet_sand": M("#B7A482", "carpet"),
    "dw_carpet_grey": M("#8D8F92", "carpet"), "dw_carpet_ochre": M("#C39A55", "carpet"), "dw_carpet_umber": M("#5D4A3C", "carpet"), "dw_carpet_wine": M("#6E2B2C", "carpet"), "dw_carpet_wine_b": M("#8A3B36", "carpet"),
    "dw_maple_panel": M("#D3A366", "wood", gloss=0.2), "dw_ink": M("#2B2D30"), "dw_cream_floor": M("#D9CDB4", "terrazzo", 1.0, 0.2, 0.45), "dw_line_dark": M("#2A2E38", "terrazzo", 1.0, 0.2, 0.45),
    "dw_navy": M("#2F3F5C", "plaster"), "dw_steel_blue": M("#A9C2D4"),
}
WHITE = "trim_white"


def plan(I, b, h, **more):
    P = Plan(I, b, "T7", "S9", "S", **more)
    P.floors((0.0, h))
    beside_doors(b)
    doors_first(I, b)
    return P


def fin(floor, wall, ceil="ceiling_grid", **o):
    return dict(floor_mat=floor, wall_mat=wall if "/" in wall or "_" in wall else wall + "/plaster", ceil_mat=ceil, skirting="trim_grey", **o)


# ---- Student Village II -----------------------------------------------------------------------------------------------

def village_two(I, b):
    """way/155291470. One comes into a tall lobby of slate and steel-clad pillars; past the guard and the gates six lifts in a hall
    of maple; behind them the letter boxes of both villages' parcels, quiet rooms toward the car park, bicycles at the far end."""
    P = plan(I, b, 3.55)
    big = 6.5
    rm = lambda label, q, what, *a, **o: P.room(0, label, "room", q if not isinstance(q[0], tuple) else None, what, *a, always=True, poly=q if isinstance(q[0], tuple) else None, opts=o)
    lobby = rm("lobby", (None, 7.2, 23.6, None), v2_lobby, **fin("dw_slate", "#EDE3CE", "#B98A5A/wood", h=big, walls={"right": "#A8533A/plaster"}))
    lift = rm("lift lobby", (23.6 + G, 8.3, 36.5, 11.8), R.lift_hall, dict(front=3, back=3), **fin("dw_sand_tile", "dw_maple_panel", "ceiling_white", h=3.1))
    hub = rm("hall", (36.5 + G, 7.2, 47.0, 15.4), v2_hub, **fin("dw_sand_tile", "#EDE7D8", walls={"right": "dw_maple_panel"}, h=3.4))
    lounge = rm("lounge", (None, None, 15.9, 7.2 - G), v2_lounge, **fin("dw_carpet_sand", "#EFE9DA", h=5.4))
    music = rm("practice", (15.9 + G, None, 20.8, 7.2 - G), R.music, "#5A2620", **fin("dw_carpet_sand", "#54585A", h=3.5))
    multi = rm("common room", (20.8 + G, None, 34.3, 6.0), v2_multi, **fin("dw_carpet_grey", "#F0EBDD", walls={"left": "#A8533A/plaster"}, h=3.5))
    wash = rm("laundry", (34.3 + G, None, None, 7.2 - G), lambda D: R.laundry(D, "#F2F2EE", "#A9C2D4", most=36), **fin("tile_grey", "#EBD9AE", h=3.4))
    office = rm("office", (23.6 + G, 14.2, 30.35, None), R.office, **fin("carpet_grey", "#EFE9DA", h=3.0))
    mail = rm("mail room", (36.5 + G, 15.4 + G, 47.2, None), R.mail, "#8E9498", 5, "#D3A366", 2, 8, 3, **fin("dw_slate", "#EFEAE0", h=3.4))
    prints = rm("computer room", (31.05, 14.2, 36.5, None), R.print_room, **fin("carpet_grey", "#EFE9DA", h=3.2))
    study = rm("study room", (47.2 + G, 15.7, 61.0, None), v2_study, **fin("dw_carpet_sand", "#F1EDE2", h=3.5))
    tv = rm("students' lounge", (61.0 + G, 15.7, None, 24.4), v2_tv, **fin("dw_carpet_umber", "#EDE5D3", walls={"left": "#3F5A66/plaster"}, h=3.5))
    bike = rm("bicycle room", (61.0 + G, 24.4 + G, None, None), R.bikes, **fin("concrete", "#D9DAD4", h=3.4))
    I.skip_window(next(i for i, w in enumerate(b.windows) if abs(w.u - 13.9) < .2 and abs(w.v - 21.2) < .3), "the glass of the way in: the door stands there")
    # the way in is drawn as glass between two walls of a grey box
    I.entry(lobby, _facade.Door(-1, 13.9, 21.2, 1.9, 2.4, 0.0, 180.0, "#8E9498", True, "made", 0.0, 0.0), leaves=2, style="glass")
    P.gap(lobby, lift, w=3.2, h=2.7), P.gap(lift, hub, w=2.6, h=2.6)
    glass = dict(leaf="door_oak", style="glass", glazed=1.0)
    P.door(lobby, lounge, at=9.0, w=1.7, h=2.2, leaves=2, **glass), P.door(lobby, music, at=18.4, w=.95)
    P.door(music, multi, w=.95), P.door(lobby, office, at=16.6, w=.95)
    P.door(hub, wash, w=1.5, h=2.2, leaves=2, **glass), P.gap(hub, mail, w=2.4), P.door(mail, prints, at=22.0, w=.95), P.door(mail, study, at=22.0, w=1.6, h=2.2, leaves=2, **glass)
    P.door(study, tv, at=20.0, w=1.6, h=2.2, leaves=2, **glass), P.door(study, bike, at=28.0, w=1.2)
    P.door(multi, wash, at=3.0, w=.95)
    P.dress()


def v2_lobby(D):
    """Slate, a dark rug with a round island of seats, pillars in polished sheets, tall lit panels before the guard's desk."""
    P, R_, c = room(D, "lobby")
    u0, v0, u1, v1 = R_.r.rect
    lights(P, R_, c, "auto_down", 2.6, 2.6, drop=0)
    R.quad_floor(R_, "dw_rug_brown", 7.6, 9.6, 14.6, 16.2)
    R.pillars(R_, "dw_pillar", ((6.6, 9.2), (6.6, 16.6), (15.6, 9.2), (15.6, 16.6)), "#B9BDBE", "#3A3C3E")
    # the row of gates and the desk beside it
    R.desk(R_, 20.3, 14.6, 270, "#B9793F")
    a, z = R.gates(R_, 20.2, 8.6, 12.0)
    R.rail(R_, (20.2, v0 + .05), (20.2, a - .12)), R.rail(R_, (20.2, z + .12), (20.2, 13.1)), R.rail(R_, (20.2, 16.1), (20.2, v1 - .05))
    for k, u in enumerate((16.9, 18.4)):
        R_.spot("dw_glow_panel" if k else "dw_glow_panel_b", u, 17.0 - .3 * k, 35, tint="#3A3C3E")
    R_.spot("dw_ring_sofa", 11.1, 12.9, 0, tint="#55585C")
    for u, v, a in ((8.6, 10.9, 60), (8.6, 14.9, 120), (13.6, 10.9, 300), (13.6, 14.9, 240)):
        R_.spot("auto_armchair", u, v, a, tint="#6E747A")
    for v in (9.0, 12.0, 15.6):
        R_.spot("dw_soft_sofa", 1.2, v, 90, tint="#6E747A", tint2="#7A5230")
    for u, a in ((9.4, 0), (12.8, 0)):
        t = R_.spot("auto_table_low", u, 17.7, 0, tint="#7A5230")
        for x, q in ((-1.1, 90), (1.1, 270)):
            R_.at(t, "auto_armchair", x, 0, q, tint="#6E747A")
    for _ in range(4):
        corner(R_, "auto_tree", "#3A3C3E")
    wall_things(P, R_, c, ("auto_tv", "dw_poster_board", "auto_painting"), 4)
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
            R_.at(t, "auto_chair", 0, R_.box("dw_carrel_desk")[5] + .25, 180, tint="#2E3033")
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


DRAW = {"way/155291470": village_two}
BUILDINGS = set(DRAW)


def build(I, b):
    DRAW[b.ref](I, b)
