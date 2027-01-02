"""What stands in the basement and on the first floor of cas.py: lobbies and vestibules, study lounge 105, offices, seminar rooms, classrooms,
laboratories, washrooms and the corridors there; not the lecture halls (_cas_halls.py). Rooms, seats, teaching walls: _cas_plan.py;
what is READ about them: refs/survey/cas-inside.md."""

MATERIALS = {}          # "cas_low_<name>": M(...)
LOOK = {}               # room: {floor=, wall=, ceil=, skirting=, dado=, crown=, walls={...}}, instead of what LOOKS in cas.py gives
OWN_LIGHT = set()       # rooms whose lamps are hung here


def parts(K):
    """Furniture of this file: names begin with cas_low_."""


def build(H):
    """H: House in cas.py."""
