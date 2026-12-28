"""771 Commonwealth Avenue, the main library: its first floor and the Link that leads to it, drawn by hand.

READ from the library's published plan of the floor and from photographs: where the rooms, desks, gates, stairs and lifts lie and what the big
hall looks like. What is estimated or not known is listed in refs/survey/library-inside.md. The floors above stay closed; of the
second one sees the mezzanine that stands in the middle of the hall.

Plan: u east along the avenue, v towards the river. The Link lies in the student union's outline (way/130209090); its walls and windows are
added to this building's (merge()), so that it is one inside from the avenue's doors to the river. In the west the Link is open to the union's own
inside (I.link).
"""
import math

from . import _facade, cds, questrom
from ._builder import area
from ._library_kit import MATERIALS, parts               # noqa: F401  (make_interiors.py reads both here)

REF, UNION = "way/130209089", "way/130209090"
BUILDINGS = {REF}

HALL, LOW = 8.25, 4.2                                     # ceilings: the hall through two storeys, the rooms round it
DECK = (4.55, 5.0)                                        # the mezzanine's slab
MID = (15.8, 40.4)                                        # and its sides
S, N = 26.9, 52.35                                        # the hall's south and north wall
INNER = 19.9                                              # inner face of the outer wall to the avenue
WEST = lambda v, off=0.0: 7.42 + 0.0335 * v + off         # and of the west wall, which stands a little askew
WEST_N = lambda v, off=0.0: 9.27 + 0.0243 * (v - 59.55) + off   # the same north of the tower
EAST = lambda v, off=0.0: 51.15 + 0.0118 * (v - 38.17) + off     # the east wall behind the gallery's windows
NORTH = 85.1                                              # the wall to the river
LINK_IN = (23.0, 33.45)                                   # the Link's walls, on the union's plan
MEET = (65.0, 29.0)                                       # the way into the union, on its plan
FIRST_PANE = 5000                                         # the numbers of the Link's windows here


class House(questrom.House):
    """The helpers of cds.py and questrom.py, with this house's walls. Its glass walls are the dark ones of cds.py."""
    pane, glass = cds.House.pane, cds.House.glass

    def cell(self, name, k, ring, y=None, h=LOW, floor="mu_carpet", wall="mu_plaster", ceil="mu_tiles", lamps="always", skirting="mu_dark", **o):
        return cds.House.cell(self, name, k, ring, y, h, floor, wall, ceil, lamps, skirting, window_trim="mu_frame", **o)

    def join(self, a, b, y0, y1, only=None, mat="mu_plaster"):
        return cds.House.join(self, a, b, y0, y1, only, mat)


def merge(I, b):
    """Adds the union's walls, and the windows of the Link's ground storey, to b. Returns (the union's facade, its places on this plan)."""
    o = _facade.of(UNION, 189)                             # its front as union.py has it: the avenue
    to = lambda u, v: I.there(o, u, v)
    a, e = to(0, 0), to(1, 0)
    turn = math.degrees(math.atan2(e[1] - a[1], e[0] - a[0]))
    for v in o.volumes:
        ring = [to(*p) for p in v.ring]
        b.volumes.append(_facade.Volume(ring if area(ring) > 0 else ring[::-1], v.base, v.top, v.use, v.style, v.levels, v.storeys))
    for w in o.windows:
        if w.storey == 0 and w.u > 67.3 and (22 < w.v < 23 or 33.4 < w.v < 34.2):
            b.windows.append(_facade.Window(w.i + FIRST_PANE, *to(w.u, w.v), w.w, w.y0, w.y1, (w.facing + turn) % 360, w.kind, w.storey))
    b.W = max(b.W, *(abs(c) for v in b.volumes for p in v.ring for c in p)) + 2      # the file's unit comes from the farthest corner
    doors = []
    for d in o.doors:
        if d.u > 66 and (22 < d.v < 23.2 or 33.2 < d.v < 34.4) and d.y < 0.3:        # to the avenue, and to the court behind
            u, v = to(d.u, d.v)
            doors.append(_facade.Door(d.i, u, v, d.w, d.h, d.y, (d.facing + turn) % 360, d.leaf, d.glazed, d.kind, d.run, d.recess, d.look, d.leaves, d.hand))
    return to, doors


def build(I, b):
    I.floor(0, 0.0, LOW, "1")
    for w in b.windows:                                  # the main block's wall behind the forward block is an inner wall here
        if w.storey == 0 and w.u < 23.9 and 19.2 < w.v < 19.8 or w.storey == 1 and w.u < 27 and 19.2 < w.v < 20.4:
            I.skip_window(w.i, "inside the building")
    H = House(I, b)
    H.to, H.link_doors = merge(I, b)
    from . import _library_hall as hall, _library_rooms as rooms
    rooms.shell(H)
    rooms.closed(H)
    hall.build(H)
    rooms.build(H)
