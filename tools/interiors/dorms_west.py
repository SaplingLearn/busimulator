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
    "dw_herring": M("#7A5B46", "herringbone", 0.11, 0.55), "dw_quartz": M("#77777A", "terrazzo", 1.0, 0.25, 0.35), "dw_orange": M("#C8663A", "plaster"), "dw_pillar_blue": M("#3E6E95", "plaster"),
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


# ---- the third hall of West Campus --------------------------------------------------------------------------------------

def west_third(I, b):
    """way/29680668. All of it lies in the wide podium toward the playing field, behind twelve bays of glass: the lobby at the path, then
    the lounge under its great drum lamps with the letter boxes of all three halls, the film room, the games; what needs no window behind."""
    v = b.volumes[0]
    b.volumes.append(_facade.Volume([(0.0, 0.0), (51.2, 0.0), (51.2, 26.25), (0.0, 26.25)], 0.0, 4.6, v.use, v.style, 1, [0.0, 4.6]))
    b.W = max(b.W, 53.2)                                    # how far from the origin: the file's unit comes from it
    P = Plan(I, b, "T7", "S9", "S")
    P.floors((0.0, 3.55))
    P.inner = [(.33, .33), (50.9, .33), (50.9, 25.93), (.33, 25.93)]     # the podium stands out beyond the tower above it
    rm = lambda label, q, what, **o: P.room(0, label, "room", q, what, always=True, opts=o)
    m, n = 12.2, 12.2 + G
    lobby = rm("lobby", (36.05 + G, n, None, None), wc_lobby, **fin("dw_quartz", "#EFE6D4", h=3.5, walls={"front": "dw_orange"}))
    lounge = rm("lounge", (20.0 + G, n, 36.05, None), wc_lounge, **fin("dw_herring", "#EFE6D4", "ceiling_white", h=3.5))
    films = rm("theatre", (7.9 + G, n, 20.0, None), wc_films, **fin("carpet_grey", "#D9D4C8", h=3.5, walls={"right": "dw_orange"}))
    games = rm("games room", (None, n, 7.9, None), wc_games, **fin("tile_grey", "#EFE6D4", h=3.5, walls={"left": "dw_pillar_blue"}))
    post = rm("mail room", (39.0 + G, None, None, m), lambda D: R.mail(D, "#8E9296", 9, "#C9A06C", 2, 6, 2), **fin("dw_quartz", "#EFE9DA", h=3.3))
    lift = rm("lift lobby", (28.0 + G, 7.5, 39.0, m), lambda D: R.lift_hall(D, dict(front=4), lamp=("auto_dome", 2.6, 2.6, "#C8663A")), **fin("dw_quartz", "#E9DDC6", h=3.0))
    wash = rm("laundry", (28.0 + G, None, 39.0, 7.5 - G), lambda D: R.laundry(D, "#F2F2EE", "#EDEBE4", table="#C8663A", chair="#C8663A", most=20), **fin("tile_grey", "#DCE6E2", h=3.2))
    music = rm("practice", (20.0 + G, None, 28.0, 5.9), lambda D: R.music(D, "#2E3033", "#C8663A"), **fin("carpet_grey", "#C9BFA8", h=3.3))
    prints = rm("computer room", (20.0 + G, 5.9 + G, 28.0, m), lambda D: R.print_room(D, "#C9A06C", "#C8663A"), **fin("carpet_grey", "#EFE9DA", h=3.3))
    study = rm("study room", (7.9 + G, None, 20.0, m), wc_study, **fin("carpet_grey", "#EFE6D4", h=3.3, walls={"front": "#5D8A86/plaster"}))
    tv = rm("students' lounge", (None, None, 7.9, m), wc_tv, **fin("dw_herring", "#EFE6D4", h=3.3, walls={"left": "#5D8A86/plaster"}))
    door = next(i for i, w in enumerate(b.windows) if abs(w.u - 49.9) < .2 and w.v > 26 and w.y0 < .1)
    I.skip_window(door, "the glass of the way in: the door stands there")
    for i, w in enumerate(b.windows):
        if w.y0 > 3.4 and w.y0 < 4:
            I.skip_window(i, "the storey of the homes")
    I.entry(lobby, _facade.Door(-1, 49.9, 26.3, 1.0, 2.35, 0.0, 180.0, "#8E9290", True, "made", 0.0, 0.0), leaves=1, style="glass")
    glass = dict(leaf="door_oak", style="glass", glazed=1.0)
    P.gap(lobby, lounge, at=19.0, w=3.0, h=2.6), P.gap(lobby, lift, w=2.3, h=2.5), P.gap(lobby, post, at=46.5, w=2.4, h=2.5)
    P.door(lounge, films, at=18.0, w=1.7, h=2.2, leaves=2, **glass), P.door(films, games, at=16.0, w=1.6, h=2.2, leaves=2, **glass)
    P.door(lounge, prints, at=26.0, w=.95), P.door(lift, wash, at=33.5, w=1.4, h=2.2, leaves=2, **glass), P.door(lift, post, at=11.0, w=.95)
    P.door(films, study, at=14.0, w=1.6, h=2.2, leaves=2, **glass), P.door(study, tv, at=6.0, w=1.6, h=2.2, leaves=2, **glass), P.door(games, tv, at=4.0, w=1.2)
    P.door(study, music, at=3.0, w=.95), P.door(music, prints, at=26.5, w=.95)
    P.dress()


def wc_lobby(D):
    """The way in at the path's end, the desk behind it, the gates across the hall."""
    P, R_, c = room(D, "lobby")
    u0, v0, u1, v1 = R_.r.rect
    lights(P, R_, c, "auto_dome", 2.8, 2.8, "#C8663A")
    R.quad_floor(R_, "dw_rug_brown", u1 - 3.0, v1 - 3.2, u1 - .3, v1 - .3)
    R.desk(R_, 43.0, 23.2, 90, "#C9A06C", "#C8663A")
    a, z = R.gates(R_, 42.8, 17.0, 20.4)
    R.rail(R_, (42.8, v0 + .05), (42.8, a - .12)), R.rail(R_, (42.8, z + .12), (42.8, 21.7)), R.rail(R_, (42.8, 24.7), (42.8, v1 - .05))
    for k in range(3):
        R_.spot("dw_soft_sofa", u1 - .6, v0 + 2.0 + 1.5 * k, 270, tint=("#3F8C86", "#C8663A")[k % 2], tint2="#C9A06C")
    t = R_.spot("auto_table_low", u1 - 2.2, v0 + 3.5, 90, tint="#C9A06C")
    for v in (v1 - 2.2, v1 - 4.4):
        R_.spot("dw_soft_sofa", u0 + 2.6, v, 90, tint="#3F8C86", tint2="#C9A06C")
    R.pillars(R_, "dw_pillar_low", ((40.1, 15.6), (40.1, 22.6)), "#3E6E95", "#3E6E95")
    wall_things(P, R_, c, ("dw_poster_board", "auto_tv", "auto_pins"), 4)
    basics(P, R_, c, plants=3, heat=False, blinds=False, exting=True)
    R_.finish()


def wc_lounge(D):
    """A cloud of drum lamps in orange and brown, tub chairs round low tables, a blue pillar, small grey letter boxes on the back wall."""
    P, R_, c = room(D, "lounge")
    u0, v0, u1, v1 = R_.r.rect
    hues = ("#D9783A", "#8A5236", "#E09A52", "#B5522E")
    for k, (part, u, v) in enumerate((("dw_drum_big", 26.6, 19.2), ("dw_drum", 28.6, 20.2), ("dw_drum_big", 29.4, 18.1), ("dw_drum", 27.4, 17.0), ("dw_drum_small", 25.2, 17.4), ("dw_drum_small", 30.8, 19.6), ("dw_drum", 25.4, 21.0))):
        D.I.ceil_put(R_.r, part, u, v, 0, tint=hues[k % 4])
    lights(P, R_, c, "auto_down", 2.8, 2.8)
    e = R_.side("front")[0]
    along(R_, "dw_letterboxes", e, gap=.02, front=1.2, most=3, lo=7.4, tint="#8E9296")
    R.pillars(R_, "dw_pillar_low", ((24.1, 15.8), (32.05, 15.8)), "#3E6E95", "#3E6E95")
    cloth = ("#6D7C8C", "#9A5A3C", "#C0A888")
    for i, (u, v) in enumerate(((23.0, 19.0), (28.0, 19.0), (33.0, 19.0), (25.5, 23.4), (30.5, 23.4))):
        t = R_.spot("auto_table_low", u, v, 0, tint="#C9A06C")
        for x, z, a in ((-1.05, 0, 90), (1.05, 0, 270), (0, -1.0, 0), (0, 1.0, 180)):
            R_.at(t, "dw_tub_chair", x, z, a, tint=cloth[(i + (z != 0)) % 3], tint2="#4A3F3A")
    R.table_set(R_, 34.0, 13.9, "#C9A06C", "auto_shell", "#C8663A", 3), R.table_set(R_, 21.8, 14.6, "#C9A06C", "auto_shell", "#C8663A", 4)
    wall_things(P, R_, c, ("auto_painting", "dw_poster_board"), 3)
    basics(P, R_, c, plants=3, exting=True)
    R_.finish()


def wc_films(D):
    """Rows of soft seats without arms, teal and patterned, before a large screen."""
    P, R_, c = room(D, "seminar")
    u0, v0, u1, v1 = R_.r.rect
    lights(P, R_, c, "auto_down", 2.8, 2.4)
    e = R_.side("left")[0]
    R_.wall("screen_projection_large", 3.7, e, front=1.6)
    for j in range(4):
        for i in range(6):
            R_.spot("dw_soft_sofa", u0 + 4.2 + 1.5 * j, v0 + 2.3 + 1.36 * i + (.7 if i > 2 else 0), 270, tint=("#2F8580", "#8FA79A")[(i + j) % 2], tint2="#C9A06C")
    D.I.ceil_put(R_.r, "projector", u0 + 6.0, (v0 + v1) / 2 - 2, 270) if "projector" in D.I.kit.parts else None
    for u in (u1 - 3.2, u1 - 1.3):
        R_.spot("auto_shell", u, v1 - 1.2, 0, tint="#C8663A")
    R_.wall("lectern", "corner", e, front=.6)
    wall_things(P, R_, c, ("auto_print",), 2)
    basics(P, R_, c, exting=True, plants=1)
    R_.finish()


def wc_games(D):
    P, R_, c = room(D, "lounge", dict(seats=("#C8663A", "#3F8C86"), woods=("#C9A06C",)))
    u0, v0, u1, v1 = R_.r.rect
    lights(P, R_, c, "auto_dome", 2.8, 2.6, "#3E6E95")
    R_.spot("dw_pool", 3.7, 18.4, 90, tint="#2F6A55", tint2="#5A3A28")
    R_.spot("table_tennis", 3.7, 23.4, 0)
    R_.spot("dw_foosball", 2.6, 14.1, 0, tint="#C8663A")
    R.table_set(R_, 6.4, 13.9, "#C9A06C", "auto_shell", "#3F8C86", 4)
    along(R_, "auto_stool", R_.side("left")[0], gap=.4, front=.4, most=4, tint="#C8663A")
    wall_things(P, R_, c, ("auto_tv", "auto_print", "auto_photo_row"), 3)
    basics(P, R_, c, exting=True)
    R_.finish()


def wc_study(D):
    """Long tables with lamps' light on them, carrels round the walls: no window, so it is kept bright."""
    P, R_, c = room(D, "library")
    u0, v0, u1, v1 = R_.r.rect
    lights(P, R_, c, "auto_line", 3.0, 2.6)
    for v in (4.2, 7.0, 9.8):
        t = R_.spot("auto_table_long", 14.0, v, 0, tint="#C9A06C")
        around(R_, t, "auto_shell", None, "#3F8C86", True, pitch=.8)
    for t in along(R_, "dw_carrel_desk", R_.side("front")[0], gap=.02, front=1.0, most=10, tint="#C9A06C", tint2="#E8E4DA"):
        R_.at(t, "auto_chair", 0, R_.box("dw_carrel_desk")[5] + .36, 180, tint="#2E3033")
    wall_things(P, R_, c, ("auto_board", "auto_painting"), 3)
    basics(P, R_, c, exting=True, plants=2)
    R_.finish()


def wc_tv(D):
    P, R_, c = room(D, "lounge", dict(seats=("#3F8C86", "#8A5236"), woods=("#C9A06C",)))
    u0, v0, u1, v1 = R_.r.rect
    for u, v, part, h in ((3.0, 4.2, "dw_drum", 0), (5.0, 6.0, "dw_drum_big", 1), (3.4, 8.2, "dw_drum", 2)):
        D.I.ceil_put(R_.r, part, u, v, 0, tint=("#D9783A", "#8A5236", "#E09A52")[h])
    lights(P, R_, c, "auto_down", 2.6, 2.6)
    R_.wall("auto_tv", "mid", R_.side("front")[0], front=0)
    for j in range(2):
        for i in range(3):
            R_.spot("dw_soft_sofa", (u0 + u1) / 2 - 1.4 + 1.4 * i, 4.0 + 1.6 * j, 0, tint=("#3F8C86", "#8A5236")[j], tint2="#C9A06C")
    for u in (2.6, 5.6):
        R.table_set(R_, u, 9.4, "#C9A06C", "auto_woodchair", "#8A5236", 4)
    wall_things(P, R_, c, ("auto_painting", "auto_print"), 3)
    basics(P, R_, c, exting=True, plants=2)
    R_.finish()


DRAW = {"way/155291470": village_two, "way/29680668": west_third}
BUILDINGS = set(DRAW)


def build(I, b):
    DRAW[b.ref](I, b)
