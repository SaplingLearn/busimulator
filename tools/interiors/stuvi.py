"""Student Village I (10 Buick Street): the lower level, the court level with lobby and market, the corridors of the sixteen storeys above, the room on top.

The house is two slabs with a link between them. The court lies one storey above Buick Street and the north court, so what one enters
from the court is the first floor and what lies under it the lower level. Plan: u north from the south end, v west from Buick Street:
east slab v 0 to 17.6 (15 storeys), link u 30.4 to 48.7 (9), west slab v 42.3 to 59.7 (18). READ, LOOK, OWNER or ESTIMATE, item by item:
refs/survey/stuvi-inside.md. Lobby, market and lower level are furnished in _stuvi_rooms.py. The flats
cannot be entered (OWNER, 28 December 2026: nobody walks into the rooms of any dormitory): their doors are shut and nothing is built behind them.
"""
from . import _facade, _sets, _stuvi_rooms as R
from ._dress import Dress
from ._stuvi_kit import MATERIALS, parts                    # noqa: F401  (make_interiors.py reads both here)

REF = "way/29927783"
BUILDINGS = {REF}
TOP = 17                                                    # the room under the roof: the 18th floor
MAPLE = dict(leaf="sv_oak_door", frame="sv_maple")
GLASS = dict(leaf="sv_maple", frame="sv_maple", style="glass", glazed=1.0)

HALL = dict(floor_mat="sv_carpet_brown", wall_mat="sv_cream", ceil_mat="ceiling_white", skirting="sv_maple", lamps="always", windows=False)
STAIRS = dict(floor_mat="vinyl_grey", wall_mat="paint_white", ceil_mat="ceiling_white", skirting="trim_grey", lamps="always", windows=False)


def height(k):
    """The floor of storey k above the court: k 0 is the first floor of the house, k -1 the lower level."""
    return -4.5 if k < 0 else 0.0 if k == 0 else 4.5 + 3.06 * (k - 1)


class House:
    def __init__(self, I, b):
        self.I, self.b = I, b
        for k in range(-1, TOP + 1):
            h = 3.9 if k < 1 else 3.5 if k == TOP else 2.72
            I.floor(k, y=height(k), h=h, label="B" if k < 0 else str(k + 1))
        I.even_windows()
        self.east, self.west, self.up_e, self.up_w, self.later = {}, {}, {}, {}, []

    # ---- the two cores, the same on every floor --------------------------------------------------------------------------
    def core_east(self, k):
        I = self.I
        low = k < 1
        u0, v1 = (30.5, 17.78) if low else (10.5, 17.2)
        r = self.east[k] = I.room(f"lift hall {k}", k, poly=[(u0, 7.45), (41.3, 7.45), (41.3, 9.05), (39.7, 9.05), (39.7, v1), (35.6, v1), (35.6, 12.2), (37.6, 12.2), (37.6, 9.05), (u0, 9.05)],
                                 h=3.0 if low else None, **HALL)
        s = I.room(f"stair {k}", k, rect=(30.9, 9.17, 33.3, 15.6), **STAIRS)
        I.opening(r, s, at=32.1, w=1.5, h=2.1, frame="trim_grey")
        if k - 1 in self.up_e:
            I.stair(self.up_e[k - 1], s, (30.95, 10.45, 33.25, 15.55), up="back", kind="dogleg", mat="concrete_polished", rail="steel")
        self.up_e[k] = s
        I.ceil_put(s, "auto_down", 32.1, 9.8)
        I.wall_put(r, "lift_front", "left", 16.2)
        for u, v in ((37.65, 14.7), (38.65, 10.6), (33.0, 8.25), (40.5, 8.25), *(() if low else ((13.0, 8.25), (18.0, 8.25), (23.0, 8.25), (28.0, 8.25)))):
            I.ceil_put(r, "auto_down", u, v)
        for u in (() if low else (15.4, 20.4, 27.4)):
            I.wall_put(r, "sconce_up", "front", u)
        I.wall_put(r, "exit_wall", "front", 32.1)
        I.wall_put(r, "auto_exting", "back", 34.6)
        return r

    def core_west(self, k):
        I = self.I
        low = k < 1
        v0, u1 = (42.22, 65.2) if low else (42.35, 65.2)
        ring = [(36.5, 50.5), (38.0, 50.5), (38.0, v0), (42.08, v0), (42.08, 47.7), (40.1, 47.7), (40.1, 50.5), (u1, 50.5), (u1, 52.1), (36.5, 52.1)]
        r = self.west[k] = I.room(f"west lift hall {k}", k, poly=ring, h=3.0 if low else None, **HALL)
        self.stair_west(k, r)
        I.wall_put(r, "lift_front", "right", 46.2)
        for u, v in ((40.0, 45.0), (39.0, 49.2), (39.0, 51.3), (44.0, 51.3), (49.0, 51.3), (54.0, 51.3), (59.0, 51.3), (63.6, 51.3)):
            I.ceil_put(r, "auto_down", u, v)
        for u in (41.8, 50.0, 57.6):
            I.wall_put(r, "sconce_up", "back", u)
        I.wall_put(r, "exit_wall", "back", 45.4)
        I.wall_put(r, "auto_exting", "back", 42.4)
        return r

    def stair_west(self, k, hall):
        I = self.I
        s = I.room(f"west stair {k}", k, rect=(44.5, 44.0, 46.9, 50.38), **STAIRS)
        I.opening(hall, s, at=45.7, w=1.5, h=2.1, frame="trim_grey")
        if k - 1 in self.up_w:
            I.stair(self.up_w[k - 1], s, (44.55, 44.05, 46.85, 49.1), up="front", kind="dogleg", mat="concrete_polished", rail="steel")
        self.up_w[k] = s
        I.ceil_put(s, "auto_down", 45.7, 49.8)
        return s

    def shut(self, r, wall, at, **o):
        self.I.shut_door(r, wall, at, w=0.88, h=2.05, style="flush", **{**MAPLE, **o})

    # ---- the storeys above -------------------------------------------------------------------------------------------------
    def homes(self, k):
        """Lift halls and corridors, the doors of the flats shut."""
        I = self.I
        if k <= 14:
            e = self.core_east(k)
            for u in (12.2, 17.8, 23.9, 40.4):
                self.shut(e, "front", u), self.mat(e, u, 7.72)
            for u in (12.2, 17.4, 23.5, 28.9):
                self.shut(e, "back", u), self.mat(e, u, 8.78)
            self.shut(e, "right", 13.7), self.shut(e, "left", 8.25, leaf="door_steel", frame="trim_grey")
            I.wall_put(e, "auto_pins", "right", 15.6), I.wall_put(e, "picture_landscape", "back", 14.8, tint=R.FRAME), I.wall_put(e, "picture_abstract", "back", 26.2, tint=R.FRAME)
            I.put(e, "sv_plant_low", 39.3, 12.5, tint="#26282B")
        w = self.core_west(k)
        self.west_doors(w)
        if k <= 8:
            r = I.room(f"link corridor {k}", k, rect=(38.05, 17.32, 39.58, 42.23), **HALL)
            I.opening(e, r, w=1.5, h=2.4, at=38.8, frame="sv_maple"), I.opening(w, r, w=1.5, h=2.4, at=38.82, frame="sv_maple")
            for v in (24.0, 33.7):
                self.shut(r, "left", v), self.mat(r, 38.32, v, True)
            for v in (23.8, 34.6):
                self.shut(r, "right", v), self.mat(r, 39.31, v, True)
            I.wall_put(r, "picture_landscape", "left", 28.8, tint=R.FRAME), I.wall_put(r, "picture_abstract", "right", 19.6, tint=R.FRAME), I.wall_put(r, "dw_poster_board", "left", 38.6)
            for v in (20.0, 25.0, 30.0, 35.0, 40.0):
                I.ceil_put(r, "auto_down", 38.8, v)
            for v in (28.5, 38.0):
                I.wall_put(r, "sconce_up", "right", v)

    def mat(self, r, u, v, turned=False):
        """A mat before a door."""
        a, b = (0.22, 0.36) if turned else (0.36, 0.22)
        R.field(self.I, r, "mat_dark", u - a, v - b, u + a, v + b, y=0.012)

    def west_doors(self, w):
        for u in (64.2, 53.8, 47.4, 38.4):
            self.shut(w, "back", u), self.mat(w, u, 51.83)
        for u in (49.2, 55.3, 64.2):
            self.shut(w, "front", u), self.mat(w, u, 50.77)
        self.shut(w, "left", 46.2), self.shut(w, "right", 51.3, leaf="door_steel", frame="trim_grey")
        self.I.wall_put(w, "auto_pins", "front", 52.3), self.I.wall_put(w, "picture_landscape", "front", 59.6, tint=R.FRAME), self.I.wall_put(w, "picture_abstract", "back", 61.4, tint=R.FRAME)
        self.I.put(w, "sv_plant_low", 41.7, 42.9, tint="#26282B")

    def lifts(self):
        self.I.lift((33.5, 12.7, 35.45, 14.85), [(k, r, "left") for k, r in sorted(self.east.items())], "A")
        self.I.lift((42.23, 42.95, 44.2, 45.1), [(k, r, "right") for k, r in sorted(self.west.items())], "B")


def build(I, b):
    H = House(I, b)
    R.lower(H)
    R.court(H)
    for k in range(1, TOP):
        H.homes(k)
    R.top(H, TOP)
    H.lifts()
    for r, what in H.later:
        what(Dress(I, r, b.rng(r.name), {**_sets.LOOK}))


def front(u, v, w, h, y, facing):
    """A front door the outside draws without a note in the facade's table."""
    return _facade.Door(-1, u, v, w, h, y, facing, "#C9CED2", True, "made", 0.0, 0.0)
