"""Food places in buildings drawn by rule: the rooms of _food_west_sets.py as uses. F.z("chicken", "eat chicken", ...) makes a
guests' room with the floor, walls and furniture of that kind; it wants a door to the street of its own."""
from .. import _food_west_sets as W
from .tools import use


def _reg(kind):
    k = W.LOOKS[kind]

    @use("eat " + kind, cat="eat", name=kind.replace("_", " "), lamps="always", floor=k["floor_mat"], wall=k["wall_mat"], ceil=k.get("ceil_mat"), dado=k.get("dado"), skirting=k.get("skirting"), walls=k.get("walls"))
    def f(P, D, c, side=None, street=None):
        W.SHOPS[kind](D, side, street)


for _k in W.SHOPS:
    _reg(_k)


@use("eat kitchen", cat="work", name="kitchen", lamps="always")
def kitchen(P, D, c):
    W.back_kitchen(D)
