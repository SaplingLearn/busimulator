"""Nobody walks into a student's room or a flat of a university residence (the owner, 28 December 2026: "none of the dorms they
shoud be able to walk into"). One list, residences.json, and one rule for every module: make_interiors.py calls shut() after any build().

A module draws its house as ever, flats and all. In a residence every room one could reach that is not named as shared in the list
is then taken away, and its door stays, shut (Interior.close). So a new kind of room is shut until somebody writes it into the list.
"""
import json
import pathlib
import re

LIST = pathlib.Path(__file__).resolve().parent / "residences.json"
_told = json.loads(LIST.read_text())
RESIDENCES = _told["residences"]                            # {ref: [address, "house" or "hall", source]}
OPEN, GROUND, PRIVATE = set(_told["open"]), set(_told["ground"]), re.compile(_told["private"])
UPPER = _told["upper"]                                      # {ref: names}: what one building may have open higher up as well

PRIVATE_HOUSES_TOO = False                                  # True: the flats of private houses are shut as well. The owner has not decided


def is_residence(ref):
    return ref in RESIDENCES


def label(name):
    """"2 living room 1b", "house E bedroom 2 (3)" -> what the room is. tools/test_interiors.mjs has the same."""
    name = re.sub(r" -?\d+[a-z]?$", "", re.sub(r" \(\d+\)$", "", name))
    return re.sub(r"^(\d+|house ?\w+) ", "", name)


def shared(r, ref=None):
    """May this room of the residence ref stand open?"""
    what = label(r.name)
    return not r.flat and (what in OPEN or what in GROUND and r.k <= 0 or r.o["use"] == "lift"
                           or what in UPPER.get(ref, ()) and not PRIVATE.search(what))


def _reached(I, without=()):
    """The rooms one gets into from the street."""
    ways = {}
    for o in I.ports:
        if o.b is not None and o.state != "shut":
            ways.setdefault(o.a, []).append(o.b)
            ways.setdefault(o.b, []).append(o.a)
    for low, high, *_ in I.stairs:
        ways.setdefault(low, []).append(high)
        ways.setdefault(high, []).append(low)
    for _, cars in I.lifts:
        for _, a in cars:
            ways.setdefault(a, []).extend(b for _, b in cars if b is not a)
    todo, seen = [o.a for o in I.ports if o.kind == "entry"], set()
    while todo:
        r = todo.pop()
        if r not in seen and r not in without:
            seen.add(r)
            todo += ways.get(r, ())
    return seen


def shut(I):
    kind = RESIDENCES.get(I.b.ref, (None, None))[1]
    if kind == "house":
        mine = lambda r: not shared(r, I.b.ref)
    elif kind is None and PRIVATE_HOUSES_TOO and I.b.kind in ("row", "apt", "shop", "backdrop", "generic"):
        mine = lambda r: r.flat or PRIVATE.search(label(r.name))
    else:
        return
    before = _reached(I)
    own = {r for r in before if mine(r)}
    if not own or kind is None and all(o.a in own for o in I.ports if o.kind == "entry"):      # (a private house with its door right into the kitchen stays as it is)
        return
    behind = before - own - _reached(I, own)                # shared by name, but only a flat leads there
    I.close(own | behind)
