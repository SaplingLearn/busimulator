"""What the residents of the two halls over the dining hall have on their ground floors (west_dining.py): the south hall's desk, its
gates and the rooms behind the washrooms; the middle hall's shop, its lobby, its yellow study lounge and its laundry. Known are the
kinds of rooms, not their places: refs/survey/dorms-inside-west.md.
"""
import math

from . import _dorm_rooms_west as R, _plans, _west_rooms
from ._auto.tools import along, around, basics, corner, lights, wall_things
from ._west_rooms import room
from ._dorm_sheets import SLEEPER
from .west_dining import IN, SOUTH

GREEN, MUSTARD, OAK = "#4F7A5A", "#C9983A", "#C9A06C"


def cells(H):
    S = H.S
    maple = dict(ceil="wd_cream", skirting="trim_grey")
    H.cell("residents' passage", 0, S.ring((17.65, 16.75, 28.6, 18.2)), floor="wd_floor_dark", wall="wd_cream", h=2.7, use="corridor", **maple)
    # (its corner next to the passage is the lift lobby of the south hall, in that hall's own file: dorms_west.py)
    H.cell("south lounge", 0, S.ring([(28.85, 12.45), (35.5, 12.45), (35.5, 22.25), (24.65, 22.25), (24.65, 18.45), (28.85, 18.45)]), floor="dw_carpet_umber", wall="wd_cream", use="students' lounge", **maple)
    H.cell("music room", 0, S.ring((35.75, 12.45, 46.8, 16.2)), floor="dw_carpet_umber", wall="#D8C7A6/plaster", use="practice", **maple)
    H.cell("south laundry", 0, S.ring((35.75, 16.45, 46.8, 22.25)), floor="tile_grey", wall="#DDE5DC/plaster", use="laundry", **maple)
    wood = dict(ceil="ceiling_grid", skirting="trim_grey")
    H.cell("shop", 0, (35.1, IN, 48.7, 7.6), floor="tile_grey", wall="#EFEBDF/plaster", use="corner shop", **wood)
    H.cell("residents' lobby", 0, (31.15, 8.65, 40.0, 15.2), floor="dw_rug_brown", wall="#F0E8D6/plaster", use="lobby", **wood)
    H.cell("lift lobby", 0, (26.0, 11.75, 30.9, 16.2), floor="dw_rug_brown", wall="#F0E8D6/plaster", use="lobby", **wood)
    H.cell("yellow lounge", 0, (31.15, 15.45, 40.0, 21.7), floor="dw_rug_brown", wall="#F0E8D6/plaster", walls={0: "#E2B63C/plaster"}, use="study room", **wood)
    H.cell("north laundry", 0, (40.25, 7.85, 48.7, 14.0), floor="tile_grey", wall="#F1E7C8/plaster", use="laundry", **wood)
    H.cell("north lounge", 0, (40.25, 14.25, 48.7, 21.7), floor="dw_rug_brown", wall="#F0E8D6/plaster", use="students' lounge", **wood)
    r, N = H.r, H.N
    oak = dict(leaf="wd_maple", frame="wd_maple")
    H.way(r["south lobby"], r["residents' passage"], S.p(17.5, 16.8), S.p(17.5, 18.15), 2.5)
    H.I.link(r["residents' passage"], SOUTH, S.p(26.6, 16.675), w=2.4, h=2.3, leaf=None, frame="wd_cream")
    H.way(r["residents' passage"], r["south lounge"], S.p(28.725, 16.85), S.p(28.725, 18.1), 2.5)
    H.gates(r["south lounge"], r["music room"], S.p(35.6, 13.8), S.p(35.6, 14.75), leaves=1, into=r["music room"], **oak)
    H.gates(r["south lounge"], r["south laundry"], S.p(35.6, 18.7), S.p(35.6, 20.1), into=r["south laundry"], **oak)
    H.gates(r["west lobby"], r["shop"], N.p(35.0, 3.1), N.p(35.0, 4.35), leaves=2, into=r["shop"], leaf="aluminium", frame="aluminium")
    H.gates(r["west lobby"], r["residents' lobby"], N.p(32.3, 8.5), N.p(33.7, 8.5), into=r["residents' lobby"], **oak)
    H.way(r["residents' lobby"], r["lift lobby"], N.p(31.0, 13.0), N.p(31.0, 14.7), 2.5)
    H.gates(r["residents' lobby"], r["yellow lounge"], N.p(33.4, 15.3), N.p(35.0, 15.3), into=r["yellow lounge"], **oak)
    H.gates(r["residents' lobby"], r["north laundry"], N.p(40.1, 12.2), N.p(40.1, 13.6), into=r["north laundry"], **oak)
    H.gates(r["yellow lounge"], r["north lounge"], N.p(40.1, 17.0), N.p(40.1, 18.6), into=r["north lounge"], **oak)


# ---- the south hall: its plan is turned, so everything has a place of its own ---------------------------------------------

def stand(H, r, part, x, y, a, gap=.02, **k):
    """A piece with its back to a wall, (x, y) on the wall, its front towards a."""
    b, t = H.I.kit.get(part), math.radians(a)
    back = min([b.box_[4]] + [s[4] for s in b.solids])
    d = gap - back
    return H.S.put(r, part, x + math.sin(t) * d, y - math.cos(t) * d, a, **k)


def ring_of(H, r, part, x, y, d, n, **k):
    for i in range(n):
        t = 2 * math.pi * (i + .5) / n
        H.S.put(r, part, x + d * math.sin(t), y - d * math.cos(t), math.degrees(t) + 180, **k)


def claflin(H):
    from ._west_dining_rooms import on_wall
    S, r = H.S, H.r["south lobby"]
    # the desk is open: who watches sits behind it, the residents' letters in the wall
    S.put(r, "auto_chair", 8.8, 21.6, 0, tint="#3A3C3E")
    S.put(r, "dw_guard_counter", 8.8, 20.82, 0, tint=OAK, tint2="#3A3C3E")
    for x in (7.6, 10.05):
        on_wall(H, r, S, "auto_pins", x, 22.25, h=.0, tint=OAK)
    # the residents' gates before the passage
    for y in (16.55, 18.4):
        S.put(r, "wd_gate", 16.6, y, 90)
    e_sign(H, r, S, R.HOMES, 14.2, 22.24, 2.45, 1.7, .13)
    e_sign(H, r, S, R.HOMES, 17.38, 17.45, 2.6, 1.3, .11, 90)

    r = H.r["residents' passage"]
    for x in (19.0, 22.8, 26.6):
        S.ceil(r, "wd_spot", x, 17.45)
    on_wall(H, r, S, "auto_pins", 21.0, 16.75, tint=OAK)

    r = H.r["south lounge"]
    on_wall(H, r, S, "auto_tv", 31.6, 22.25)
    for j, y in enumerate((19.2, 17.7)):
        for i in range(3):
            S.put(r, "dw_soft_sofa", 30.2 + 1.4 * i, y, 180, tint=(GREEN, MUSTARD)[j], tint2="#8A5A34")
    for x, y in ((28.0, 20.5), (31.4, 14.6)):
        S.put(r, "auto_table_round", x, y, 0, tint="#8A5A34")
        ring_of(H, r, "auto_shell", x, y, .86, 4, tint=(GREEN, MUSTARD)[x > 30])
    for k in range(3):
        stand(H, r, "dw_carrel_desk", 24.65, 19.4 + 1.02 * k, 90, tint=GREEN, tint2="#E8E4DA")
        S.put(r, "auto_chair", 25.75, 19.4 + 1.02 * k, 270, tint="#2E3033")
    stand(H, r, "auto_vending", 34.8, 12.45, 180, tint=GREEN), stand(H, r, "vending_drinks", 33.7, 12.45, 180)
    S.put(r, "auto_plant", 35.0, 21.8, 0), S.put(r, "auto_plant", 29.35, 12.95, 0)
    on_wall(H, r, S, "dw_poster_board", 30.6, 12.45, tint="#8A5A34"), on_wall(H, r, S, "auto_painting", 35.5, 16.6, tint="#8A5A34", tint2=MUSTARD)
    on_wall(H, r, S, "clock_wall", 28.85, 14.6)
    for x in (26.4, 29.2, 32.0, 34.6):
        for y in (13.9, 16.6, 19.3, 21.6):
            if x > 29 or y > 19:
                S.ceil(r, "auto_down", x, y)
    S.ceil(r, "exit_ceiling", 29.6, 17.45, 90)

    r = H.r["music room"]
    stand(H, r, "auto_piano", 42.2, 12.45, 180, tint="#3A2018"), S.put(r, "piano_bench", 42.2, 13.45, 0, tint="#3A2018")
    for x in (39.2, 40.4):
        S.put(r, "music_stand", x, 14.6, 180), S.put(r, "auto_shell", x, 13.9, 180, tint=GREEN)
    for k in range(4):
        stand(H, r, "auto_shell", 41.0 + .75 * k, 16.2, 0, gap=.05, tint=MUSTARD)
    on_wall(H, r, S, "auto_print", 46.8, 14.3, tint="#8A5A34", tint2=GREEN), S.put(r, "auto_plant", 46.3, 15.7, 0)
    for x in (39.0, 44.8):
        on_wall(H, r, S, "auto_print", x, 16.2, tint="#8A5A34", tint2="#E3DBC9")
    for x in (37.4, 40.2, 43.0, 45.6):
        S.ceil(r, "auto_dome", x, 14.3, tint=GREEN)

    r = H.r["south laundry"]
    for k in range(11):
        stand(H, r, "dw_washer_front", 37.9 + .72 * k, 22.25, 0, tint="#F2F2EE")
    for k in range(6):
        stand(H, r, "dw_dryer_stack", 38.4 + .82 * k, 16.45, 180, tint="#EDEBE4")
    stand(H, r, "auto_table_bench", 45.0, 16.45, 180, tint=GREEN)
    for y in (19.0, 19.8):
        stand(H, r, "auto_shell", 46.8, y, 270, gap=.05, tint=MUSTARD)
    on_wall(H, r, S, "dw_poster_board", 35.75, 17.6, tint="#8A5A34")
    for x in (37.6, 41.2, 44.8):
        for y in (18.3, 20.6):
            S.ceil(r, "auto_strip", x, y, 90)


def e_sign(H, r, P, text, x, y, h, w, tall, a=0):
    """Plain letters on a wall: (x, y) on it, a the way they look."""
    from .west_dining import Plan
    Plan(H.I, P.p(x, y), P.a + a).words(r, text, 0, 0, h, w, tall)


# ---- the middle hall: its plan lies along the walls, the usual pieces of a hall fit ------------------------------------------

def sleeper(H):
    from .dorms_west import slabs
    P = _plans.Plan(H.I, H.b, "T7", "S9", "S")
    slabs(H.I, H.b, SLEEPER, {k: {1: "2", 12: "13"}.get(k, "b" if k in (2, 4, 6, 9, 11) else "a") for k in range(1, 13)}, H.r["lift lobby"], "left", (26.0, 13.2), accent="#3C5C86", accent2="#E2B63C")
    for name, what in (("shop", _west_rooms.corner_market), ("residents' lobby", sl_lobby), ("lift lobby", lambda D: R.lift_hall(D, dict(left=(1.0,)))), ("yellow lounge", sl_study), ("north lounge", sl_tv),
                       ("north laundry", lambda D: R.laundry(D, "#F2F2EE", "#F2F2EE", table="#E2B63C", chair="#3C5C86", most=22))):
        P.jobs.append((H.r[name], what, (), {}, None, None))
    P.dress()


def sl_lobby(D):
    """A desk between the way in and the lifts, blue and cream chairs."""
    P, R_, c = room(D, "lobby")
    lights(P, R_, c, "auto_down", 2.4, 2.4)
    R.desk(R_, 36.9, 10.6, 270, "#C9A06C", "#3A3C3E")
    for v in (10.2, 11.3):
        R_.spot("dw_tub_chair", 31.8, v, 90, tint="#3C5C86", tint2="#3C5C86")
    R_.spot("auto_table_low", 33.1, 10.8, 0, tint=OAK)
    R.words(R_, R.HOMES, R_.side("right")[0], 4.3, 2.55, 1.5, .13)
    wall_things(P, R_, c, ("dw_poster_board", "auto_pins", "auto_tv"), 3)
    basics(P, R_, c, plants=2, heat=False, blinds=False, exting=True)
    R_.finish()


def sl_study(D):
    """The yellow wall, light round tables, a high table with stools, shell chairs in blue and cream."""
    P, R_, c = room(D, "library")
    u0, v0, u1, v1 = R_.r.rect
    lights(P, R_, c, "auto_down", 2.2, 2.2)
    for i, (u, v) in enumerate(((33.0, 19.6), (35.6, 20.0))):
        R.table_set(R_, u, v, "#DDBE8C", "auto_shell", ("#3C5C86", "#EDE4CC")[i], 4)
    t = R_.spot("auto_table_high", 37.9, 17.4, 0, tint="#DDBE8C") if "auto_table_high" in D.I.kit.parts else None
    if t:
        around(R_, t, "auto_stool", None, "#3C5C86")
    R_.wall("auto_board", "mid", R_.side("back")[0], front=.6)
    for e in R_.side("left"):
        for t in along(R_, "dw_carrel_desk", e, gap=.02, front=1.0, most=3, tint="#E2B63C", tint2="#E8E4DA"):
            R_.at(t, "auto_chair", 0, R_.box("dw_carrel_desk")[5] + .36, 180, tint="#2E3033")
    wall_things(P, R_, c, ("auto_board", "auto_print"), 2)
    basics(P, R_, c, exting=True, plants=1)
    R_.finish()


def sl_tv(D):
    """A long sofa in navy round the corner before the television, a place to print, machines for snacks."""
    P, R_, c = room(D, "lounge", dict(seats=("#2B3A5C", "#EDE4CC"), woods=("#DDBE8C",)))
    lights(P, R_, c, "auto_down", 2.4, 2.4)
    R_.wall("auto_tv", "mid", R_.side("back")[0], front=0)
    for i in range(3):
        R_.spot("dw_soft_sofa", 43.2 + 1.32 * i, 18.0, 180, tint="#2B3A5C", tint2="#8A5A34")
    for i in range(2):
        R_.spot("dw_soft_sofa", 47.6, 19.0 + 1.32 * i, 270, tint="#2B3A5C", tint2="#8A5A34")
    R_.spot("auto_table_low", 44.6, 19.5, 0, tint="#DDBE8C")
    e = R_.side("front")[0]
    for part in ("auto_vending", "vending_drinks", "auto_copier"):
        R_.wall(part, "corner", e, front=.8)
    R.table_set(R_, 42.6, 15.9, "#DDBE8C", "auto_shell", "#EDE4CC", 4)
    wall_things(P, R_, c, ("auto_print", "dw_poster_board"), 2)
    basics(P, R_, c, exting=True, plants=2)
    R_.finish()
