"""Rooms behind the shop windows west of the river bridge that are no restaurants (food_west.py draws the plans): a supermarket, the
small shops of a bent row, the shared rooms of the student village's ground floor. All of it is ESTIMATE: what the signs and
the kind of house say, laid out as such places are. In few triangles, for they are large and one sees them from the street.

auto() lends the rules of the showroom buildings (_auto/uses.py and its neighbours) to a room of an ordinary Plan.
"""
import math

from . import _sets
from ._auto import uses  # noqa: F401  (registers the uses)
from ._auto.base import Room
from ._auto.looks import LOOK
from ._auto.tools import USES, along, around, basics, corner, lights, settle, wall_things

WHITE = "trim_white"
LOOKS = {
    "supermarket": dict(floor_mat="terrazzo", wall_mat="#EDEBE2/plaster", ceil_mat="#D9DAD6/plaster", dado=("#C9D3C0", 1.1), skirting="trim_grey"),
    "back": dict(floor_mat="vinyl_grey", wall_mat="#EDE8DC/plaster", skirting="trim_grey"),
    "corner_market": dict(floor_mat="vinyl_grey", wall_mat="#F1ECDD/plaster", skirting="trim_grey"),
    "spa": dict(floor_mat="fw_pale_boards", wall_mat="#E6D9CB/plaster", walls={"back": "#A98E86/plaster"}, skirting=WHITE),
    "dry_cleaner": dict(floor_mat="tile_grey", wall_mat="#E4EDE4/plaster", skirting="trim_grey"),
    "letting": dict(floor_mat="carpet_blue", wall_mat="#F0EEE8/plaster", walls={"left": "#1F3557/plaster"}, skirting=WHITE),
    "salon": dict(floor_mat="checker_bw", wall_mat="#F4EDE2/plaster", dado=("#B5342C", .9), skirting="trim_black"),
    "carpet": dict(floor_mat="carpet_grey", wall_mat="#EDEAE0/plaster", walls={"left": "#7E9AA6/plaster"}, skirting="trim_grey"),
    "wood": dict(floor_mat="maple_strip", wall_mat="#F0EBDE/plaster", walls={"right": "#B8584A/plaster"}, skirting="trim_grey"),
    "lobby": dict(floor_mat="terrazzo", wall_mat="#F0ECE0/plaster", walls={"front": "#C8A77C/wood"}, skirting="trim_grey"),
    "burgundy": dict(floor_mat="dw_carpet_wine", wall_mat="#F3DCC2/plaster", walls={"right": "#F4EDDC/plaster"}, skirting="trim_grey"),
    "tiles": dict(floor_mat="tile_grey", wall_mat="#EEF0EA/plaster", dado=("tile_subway", 1.2), skirting="trim_grey"),
    "rubber": dict(floor_mat="rubber_black", wall_mat="#ECE9E0/plaster", walls={"left": "#C9862F/plaster"}, skirting="trim_black"),
}
HUES = dict(seats=("#8C3B34", "#5D7480", "#C08A3E", "#6E7A5C"), woods=("#C9A06C", "#9A7048"), paints=("#5F7480", "#D8D4C8", "#8C5B48"), pots=("#B9663F", "#DDD6C6", "#4C6A6E", "#C99A3B"))


class _Cell:
    """As much of a cell of _auto.base as the uses ask for."""

    def __init__(self, D, use, o):
        self.room, self.name, self.use, self.o = D.r, D.r.name, use, o
        self.under, self.ducts, self.F = 0.0, (), type("F", (), dict(k=D.r.k, y=D.r.y, h=D.r.h))


class _House:
    def __init__(self, look):
        self.look, self.uses = look, USES


def room(D, use="office", hues=None, **o):
    """(P, D, c) for the functions of _auto. use: whose lamps and habits."""
    look = {**LOOK, **HUES, **(hues or {})}
    c = _Cell(D, use, o)
    return _House(look), Room(D.I, D.r, D.rng, look, c), c


def auto(D, use, hues=None, **with_):
    """The room as the use of that name in _auto has it."""
    P, R, c = room(D, use, hues)
    USES[use]["fn"](P, R, c, **with_)
    R.finish()


# ---- the supermarket ---------------------------------------------------------------------------------------------

def _aisles(D, us, v0, v1, tint, gap=0.0):
    """Runs of shelves along v, set end to end."""
    n = int((v1 - v0 + .01) / 2.4)
    for u in us:
        for k in range(n):
            D.spot("fw_aisle", u, v0 + 1.2 + 2.402 * k, 90, tint=tint)


def _coolers(D, side, body="#F2F2EE", most=99, front=1.2):
    for e in D.side(side):
        along(D, "fw_cooler", e, gap=0.004, front=front, most=most, tint=body)


def supermarket(D):
    """Checkouts behind the street windows, eight aisles, coolers round the walls, the pharmacy's counter by the second door."""
    P, D, c = room(D, "grocer")
    u0, v0, u1, v1 = D.r.rect
    lights(P, D, c, "auto_bay", 5.2, 5.2, "#5C6468", drop=.7)
    for i in range(5):                                       # one stands behind it (at -z) and looks at the line
        D.spot("fw_checkout_counter", u0 + 3.0 + 2.75 * i, v0 + 6.4, 90, tint="#2F6A4E")
    # the pharmacy: shelves on the wall between the windows and the aisles, a counter before them
    e = max(D.side("right"), key=lambda e: D.r.edge(e)[2])
    for k in range(3):
        D.spot("auto_shelf_goods", u1 - 3.9 + 1.25 * k, v0 + 13.1, 0, tint="#E4E9E4")
        D.spot("auto_counter", u1 - 3.9 + 1.25 * k, v0 + 11.3, 0, tint="#E8ECE8", tint2="#C8453A")
    t = D.near[-1][4] if len(D.near[-1]) > 4 else None
    D.on(t, "till", 0, 0, 180, top=1.0) if t and t["part"] == "auto_counter" else None
    for k in range(3):
        D.spot("auto_shell", u1 - 1.0, v0 + 5.4 + .75 * k, -90, tint="#5D7480")
    for i in range(3):                                       # flowers and offers by the way in
        D.spot("fw_crates", u0 + 20.6 + 2.6 * i, v0 + 4.0, 0, tint="#A9794A")
    for i in range(3):
        D.spot("cart_shopping", u0 + 1.0, v0 + 1.4 + .9 * i, 90)
    n = 8
    us = [u0 + 3.6 + (u1 - u0 - 7.4) * i / (n - 1) for i in range(n)]
    _aisles(D, us[:6], v0 + 12.4, v1 - 3.6, "#C9CCCB")
    _aisles(D, us[6:], v0 + 16.4, v1 - 3.6, "#C9CCCB")
    _coolers(D, "back"), _coolers(D, "right", most=9)
    wall_things(P, D, c, ("auto_painting", "auto_pins"), 3)
    basics(P, D, c, heat=False, blinds=False, exting=True)
    D.finish()


def fruit_hall(D):
    """Fruit and greens in sloping crates, bread on the wall, tables at the windows to eat what one has bought."""
    P, D, c = room(D, "grocer")
    u0, v0, u1, v1 = D.r.rect
    lights(P, D, c, "auto_bay", 5.0, 5.2, "#5C6468", drop=.7)
    for i in range(6):                                       # along the glass
        t = D.spot("auto_table_round", u0 + 1.9 + 3.3 * i, v0 + 1.7, 0, tint="#C9A06C")
        around(D, t, "auto_woodchair", 3, "#9A7048")
    for j in range(5):
        for i in range(3):
            for s in (-1, 1):                                # back to back
                D.spot("fw_crates", u0 + 4.6 + 5.9 * i, v0 + 6.2 + 4.0 * j + .51 * s, 0 if s < 0 else 180, tint="#B98B5E")
    _aisles(D, [u0 + 3.6 + 4.7 * i for i in range(4)], v0 + 25.6, v1 - 2.8, "#B98B5E")
    e = D.side("left")
    for k in e:
        along(D, ("auto_shelf_goods", "auto_shelf_goods", "auto_shelf"), k, gap=.03, front=1.0, most=10, tint="#B98B5E", lo=8.0)
    _coolers(D, "right", most=5), _coolers(D, "back", most=6)
    for _ in range(3):
        corner(D, "auto_tree", "#B9663F")
    basics(P, D, c, heat=False, blinds=False, exting=True, prints=2)
    D.finish()


def cold_aisle(D):
    """The way from one hall to the other: coolers on both sides, freezers down the middle."""
    P, D, c = room(D, "grocer")
    u0, v0, u1, v1 = D.r.rect
    lights(P, D, c, "auto_strip", 3.6, 3.2)
    for i in range(6):
        for s in (-1, 1):
            D.spot("freezer_chest", u0 + 2.0 + 1.86 * i, (v0 + v1) / 2 + .37 * s, 0 if s < 0 else 180, tint="#F0F0EC")
    _coolers(D, "front"), _coolers(D, "back")
    basics(P, D, c, heat=False, blinds=False, exting=True)
    D.finish()


# ---- behind its back door ----------------------------------------------------------------------------------------

def back_lobby(D):
    auto(D, "lobby", dict(lamp={**LOOK["lamp"], "hall": ("auto_dome", 3.6, 3.6, "#4C6A6E")}), seats=1)


def back_office(D):
    auto(D, "open office", lounge_=False)


def break_room(D, most=5):
    """A tea kitchen on the wall, a few tables, a sofa where there is room."""
    P, D, c = room(D, "pantry")
    lights(P, D, c, "auto_line", 4.0, 3.6)
    blank = [e for e in D.walls(blank=True) if D.r.edge(e)[2] > 2.5]
    D.wall("auto_pantry", "mid", blank, front=.9, tint="#5F7480", tint2="#C9A06C")
    u0, v0, u1, v1 = D.r.rect
    if D.r.area > 150:
        settle(P, D, c, u0 + 2.6, (v0 + v1) / 2, 90)

    def one(u, v, i, j):
        t = D.spot("auto_table_round", u, v, 0, tint="#C9A06C")
        around(D, t, "auto_woodchair", 3 + (i + j) % 2, "#9A7048")
        return bool(t)
    D.field(3.4, 3.4, one, most=most)
    D.wall("auto_cooler", "corner", gap=.2, front=.5), D.wall("auto_bins", "corner", gap=.2, front=.5), D.wall("auto_vending", "corner", front=.8, tint="#8C5B48")
    wall_things(P, D, c, ("auto_pins", "auto_print"), 3)
    basics(P, D, c, plants=2, bin_=False, exting=True, blinds=False)
    D.finish()


# ---- the bent row -------------------------------------------------------------------------------------------------

def _front(D):
    """(edges with a street door or shop glass, the others, longest first)"""
    f = {e for e, *_, o in D.windows} | {e for e, _, _, o in D.doors if o.kind == "entry"}
    es = sorted((e for e in range(len(D.r.ring)) if D.r.edge(e)[2] > 1.2), key=lambda e: -D.r.edge(e)[2])
    return [e for e in es if e in f], [e for e in es if e not in f]


def _back(D):
    """The wall that lies farthest from the street."""
    f, rest = _front(D)
    n = D.r.edge(f[0])[4]
    return min(rest, key=lambda e: D.r.edge(e)[4][0] * n[0] + D.r.edge(e)[4][1] * n[1])


def _counter(D, e, t, z, parts=("auto_counter",), tint=None, tint2=None, till=True):
    """Counters end to end before wall e, their middle t along it, z from the wall to their backs."""
    b = D.box(parts[0])
    w, out = b[1] - b[0], []
    f, _, a = D.frame(e)
    for i, part in enumerate(parts):
        p = D.spot(part, *f(t + (i - (len(parts) - 1) / 2) * (w + .004), z - D.box(part)[4]), a + 180, tint=tint, tint2=tint2)
        out.append(p) if p else None
    if till and out:
        D.on(out[0], "till", 0, 0, 180, top=D.box(out[0]["part"])[3])
    return out


def corner_market(D):
    """A shop for everything: shelves round the walls, two short aisles, a cooler, the till by the door."""
    P, D, c = room(D, "grocer")
    lights(P, D, c, "auto_strip", 3.2, 2.6)
    back = _back(D)
    f, L, a = D.frame(back)
    side = [e for e in _front(D)[1] if e != back]
    along(D, "fw_cooler", back, gap=.004, front=1.0, most=2, tint="#F2F2EE", lo=.1)
    _counter(D, side[0], D.r.edge(side[0])[2] * .62, .95, ("auto_counter", "auto_counter"), "#B98B5E", "#B63A2E")
    for t in (L * .36, L * .66):
        for z in (4.0, 6.42):
            D.spot("fw_aisle", *f(t, z), a + 90, tint="#C9CCCB")
    for e in side:
        along(D, "auto_shelf_goods", e, gap=.02, front=.8, most=6, tint="#C9CCCB")
    D.wall("fw_crates", "any", _front(D)[0], front=.8, tint="#B98B5E")
    basics(P, D, c, heat=False, blinds=False, exting=True)
    D.finish()


def salon(D):
    """Barber's chairs before lit mirrors, a row of seats to wait on, basins at the back."""
    auto(D, "barber", dict(seats=("#8C2F2A", "#2F4A3A"), woods=("#6B4A33",), paints=("#E8E4DA",)))


def dry_cleaner(D):
    """A counter across the shop, the cleaned clothes on rails behind it, a press, a corner to wait."""
    P, D, c = room(D, "clothes")
    lights(P, D, c, "auto_strip", 3.2, 2.8)
    back = _back(D)
    f, L, a = D.frame(back)
    n = max(2, int((L - 2.4) / (D.box("auto_counter")[1] - D.box("auto_counter")[0])))
    _counter(D, back, L / 2 - .5, 5.3, ("auto_counter",) * min(n, 4), "#E6E8E2", "#1F7A4C")
    for z in (1.6, 3.2):
        for i in range(max(1, int((L - 2.2) / 2.15))):
            D.spot("fw_garments", *f(1.6 + 2.15 * i, z), a, tint="#C9CCCF")
    D.wall("ironing_board", "corner", front=.4)
    for e in _front(D)[1]:
        if e != back:
            along(D, "auto_shell", e, gap=.12, front=.6, most=3, lo=0 if D.r.edge(e)[2] < 8 else .5, tint="#1F7A4C")
    for _ in range(2):
        corner(D, "auto_plant", "#DDD6C6")
    wall_things(P, D, c, ("auto_pins", "auto_print"), 3)
    basics(P, D, c, heat=False, blinds=False, exting=True, prints=1)
    D.finish()


def spa(D):
    """A desk to be received at, soft seats, treatment couches behind screens."""
    P, D, c = room(D, "lounge")
    lights(P, D, c, "auto_dome", 2.8, 2.8, "#C9A98F")
    back = _back(D)
    f, L, a = D.frame(back)
    side = [e for e in _front(D)[1] if e != back]
    for i in range(max(2, int(L / 2.6))):                     # couches with their heads to the back wall, a screen between
        t = L * (i + .5) / max(2, int(L / 2.6))
        D.spot("table_exam", *f(t, 1.35), a, tint="#E8DDD0")
        D.spot("east_screen", *f(t + L / max(2, int(L / 2.6)) / 2, 1.3), a + 90, tint="#9A7048") if i < max(2, int(L / 2.6)) - 1 else None
    _counter(D, side[0], D.r.edge(side[0])[2] * .55, 1.0, ("auto_reception",), "#9A7048", "#E8DDD0", till=False)
    u, v = f(L * .5, D.deep(back) - 3.6)
    settle(P, D, c, u, v, a, big=False)
    for e in side:
        D.wall("auto_shelf", "any", e, front=.6, tint="#9A7048")
    for _ in range(3):
        corner(D, "auto_plant", "#DDD6C6")
    basics(P, D, c, heat=False, blinds=False, exting=True, prints=3)
    D.finish()


def letting(D):
    """Two desks, the houses on a board, chairs for who is looking for one."""
    P, D, c = room(D, "office")
    lights(P, D, c, "auto_line", 3.2, 2.8)
    back = _back(D)
    f, L, a = D.frame(back)
    for z in (2.6, 5.4):
        t = D.spot("auto_desk", *f(L / 2, z), a, tint="#C9A06C")
        D.at(t, "auto_chair", 0, D.box("auto_desk")[5] + .45, 180, tint="#1F3557")
        for x in (-.4, .4):
            D.at(t, "auto_shell", x, D.box("auto_desk")[4] - .5, 0, tint="#8A929C")
    wall_things(P, D, c, ("auto_photo_row", "auto_board_small", "auto_photo_row", "auto_pins"), 5)
    along(D, ("auto_files", "auto_binders"), back, front=.7, most=2, tint="#C9A06C")
    for _ in range(2):
        corner(D, "auto_plant", "#4C6A6E")
    basics(P, D, c, heat=False, blinds=False, exting=True)
    D.finish()


# ---- the student village ------------------------------------------------------------------------------------------

def study(D):
    auto(D, "library", dict(woods=("#9A7048",)))


def games(D):
    """Table tennis, a sofa before the television, tables for cards."""
    P, D, c = room(D, "lounge")
    u0, v0, u1, v1 = D.r.rect
    lights(P, D, c, "auto_dome", 3.6, 3.4, "#B9663F")
    m = (v0 + v1) / 2
    D.spot("table_tennis", u0 + 4.6, m, 90) or D.spot("table_tennis", u0 + 4.6, m, 0)
    settle(P, D, c, u0 + 9.3, m - .6, 0)
    for v in (v0 + 1.7, v1 - 1.7):
        t = D.spot("auto_table_round", u0 + 12.6, v, 0, tint="#C9A06C")
        around(D, t, "auto_woodchair", 4, "#9A7048")
    wall_things(P, D, c, ("auto_tv", "auto_print", "auto_photo_row"), 4)
    basics(P, D, c, plants=2, exting=True, blinds=False)
    D.finish()


def dorm_lobby(D):
    """The desk where one shows the card, seats at the windows, the way on to the lifts."""
    auto(D, "lobby", seats=3)


def lounge(D):
    auto(D, "lounge", dict(woods=("#C9A06C",)))


def common(D):
    auto(D, "commons")


def seminar(D):
    """Where groups work: rows of tables one can walk round, boards."""
    P, D, c = room(D, "class")
    lights(P, D, c, "auto_strip", 3.8, 3.4)
    D.field(4.6, 4.0, lambda u, v, i, j: bool((t := D.spot("auto_table_long", u, v, 90, tint="#D8D4C8")) and around(D, t, "auto_shell", None, "#5D7480", True, pitch=.8)), most=8)
    wall_things(P, D, c, ("auto_board", "auto_tv", "auto_board", "auto_pins"), 5)
    basics(P, D, c, plants=2, exting=True, blinds=False)
    D.finish()


def shared_kitchen(D):
    break_room(D, 11)


def fitness(D):
    auto(D, "gym")


def mail(D):
    """Letter boxes and parcel lockers on the walls, a table to open things on."""
    P, D, c = room(D, "copy")
    lights(P, D, c, "auto_strip", 3.2, 2.8)
    blank = D.walls(blank=True)
    for e in blank[:2]:
        along(D, ("mailboxes", "parcel_lockers"), e, gap=.05, front=1.0, most=4)
    u0, v0, u1, v1 = D.r.rect
    t = D.spot("auto_table_bench", (u0 + u1) / 2, (v0 + v1) / 2, 0, tint="#C9A06C")
    D.on(t, "parcels", .3, 0, 0, top=D.box("auto_table_bench")[3]) if t else None
    D.wall("auto_bins", "corner", front=.6)
    wall_things(P, D, c, ("auto_pins",), 2)
    basics(P, D, c, exting=True, blinds=False)
    D.finish()


def laundry(D):
    """Washers in a row, dryers opposite, a table to fold on."""
    P, D, c = room(D, "copy")
    lights(P, D, c, "auto_strip", 3.2, 2.8)
    es = [e for e in D.walls(blank=True) if D.r.edge(e)[2] > 5]
    for e, part in zip(es, ("washer", "dryers_stacked")):
        along(D, part, e, gap=.04, front=1.0, most=6, tint="#F0F0EC")
    u0, v0, u1, v1 = D.r.rect
    for s in (-1.4, 1.4):
        D.spot("auto_table_bench", (u0 + u1) / 2 + s, (v0 + v1) / 2, 0, tint="#E8E4DA")
    corner(D, "auto_vending", "#5F7480")
    for e in D.walls():
        along(D, "auto_shell", e, gap=.1, front=.6, most=2, tint="#C08A3E")
    basics(P, D, c, exting=True, blinds=False)
    D.finish()
