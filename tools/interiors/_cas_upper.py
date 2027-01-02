"""What stands on the second floor of cas.py and over it: classrooms, seminar rooms, offices, laboratories, washrooms, corridors, window bays, the
sixth floor; not the lecture halls (_cas_halls.py). Rooms, seats, teaching walls: _cas_plan.py; what is READ about them:
refs/survey/cas-inside.md."""

MATERIALS = {}          # "cas_upper_<name>": M(...)
LOOK = {}               # room: {floor=, wall=, ceil=, skirting=, dado=, crown=, walls={...}}, instead of what LOOKS in cas.py gives
OWN_LIGHT = set()       # rooms whose lamps are hung here


def parts(K):
    """Furniture of this file: names begin with cas_upper_."""


def build(H):
    """H: House in cas.py."""
