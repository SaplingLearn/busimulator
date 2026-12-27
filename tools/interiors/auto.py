"""The insides of the row of former car showrooms, garages and workshops along Commonwealth Avenue and behind it, now studios, offices,
shops and halls (the group "auto" of docs/interiors-state.md). What they share is in _auto/: base.py lays a floor out, uses.py and its
neighbours furnish the rooms, the b_*.py files hold the buildings. Everything is ESTIMATE: invented, typical rooms."""
from ._auto import more, parts as _parts
from ._auto.parts import MATERIALS as _M
from ._auto.buildings import ALL

MATERIALS = {**_M, **more.MATERIALS}
BUILDINGS = set(ALL)


def parts(K):
    _parts.parts(K)
    more.parts(K)


def build(I, b):
    ALL[b.ref](I, b)
