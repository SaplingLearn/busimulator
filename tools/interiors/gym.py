"""915 Commonwealth Avenue, the university's fitness and recreation centre: all five floors, drawn by hand.

READ from the building's own floor map, its pages about each room, plans of the dance theatre and photographs: which rooms there are, on
which floor, beside what, and what they look like. The map is a sketch and wider than the ground: rooms are fitted to the outline of the
outside. Every fact with its source, and every estimate: refs/survey/gym-inside.md.

_gym_kit.py: how things are drawn. _gym_plan.py: cells, openings, doors, stairs. _gym_wet.py: the pools and all changing rooms.
_gym_dry.py: gyms, track, courts, fitness floors, climbing, studios, theatre. _gym_halls.py: lobby, corridors, offices, clinic.
"""
from ._gym_kit import MATERIALS, House                       # noqa: F401  (make_interiors.py reads the materials here)

REF = "way/102385045"
BUILDINGS = {REF}


def build(I, b):
    from . import _gym_dry as dry, _gym_halls as halls, _gym_plan as plan, _gym_wet as wet
    for k, y, h, label in ((-2, plan.L2, 3.8, "L2"), (-1, plan.L1, 4.15, "L1"), (0, 0.0, 4.4, "G"), (1, plan.T2, 3.3, "2"), (2, plan.T3, 4.5, "3")):
        I.floor(k, y, h, label)
    H = House(I, b)
    plan.windows(H)
    plan.shell(H)
    plan.ways(H)
    plan.stairs(H)
    wet.build(H)
    dry.build(H)
    halls.build(H)
