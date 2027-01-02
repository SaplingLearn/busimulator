"""The lecture halls of cas.py on all floors: their tiers, and what stands in them. Rooms, seats, teaching walls: _cas_plan.py; what is READ about
them: refs/survey/cas-inside.md. ESTIMATE: every rise and the depth of every row."""

MATERIALS = {}          # "cas_halls_<name>": M(...)
LOOK = {}               # room: {floor=, wall=, ceil=, skirting=, dado=, crown=, walls={...}}, instead of what LOOKS in cas.py gives
OWN_LIGHT = set()       # rooms whose lamps are hung here

ROWS = {}               # hall: [(from, to, y)] of its rows, from the front to the back, filled by tiers()


def parts(K):
    """Furniture of this file: names begin with cas_halls_."""


def tiers(H):
    """The floors of the halls. The doors lead on to them: 522 on the fifth floor and B12 come in behind the last row, at the height of the corridor;
    522 on the fourth floor and all others before the first one. Whatever is changed here, that has to stay."""
    r = H.r["lecture hall 522"]                            # from the fourth floor up to the fifth: 14 rows and the way behind them
    y0, y1 = H.LEVEL[3], H.LEVEL[4]
    u0, v0, u1, v1 = r.rect
    mid = (v0 + v1) / 2
    ROWS[r.name] = H.tiers(r, "u", 49.2, 0.80, [y0 + (y1 - y0) * i / 15 for i in range(1, 16)], (v0, v1), [(mid - 0.6, mid + 0.6)], end=u1)
    for name, k in (("lecture hall 211", 1), ("lecture hall 313", 2)):
        r = H.r[name]
        u0, v0, u1, v1 = r.rect
        ROWS[name] = H.tiers(r, "u", 38.5, 0.92, [r.y + 0.07 * i for i in range(10)], (v0, v1), end=u1)
    r = H.r["lecture hall B12"]                            # the other way round: the front lies in the east, 0.8 m under the corridor
    u0, v0, u1, v1 = r.rect
    ROWS[r.name] = H.tiers(r, "u", 59.2, -0.95, [r.y + 0.80 * i / 11 for i in range(12)], (v0, v1), end=u0)
    for name, start, pitch, n in (("lecture hall B18", 16.0, 0.95, 6), ("case room B20", 15.6, 1.15, 5)):
        r = H.r[name]
        u0, v0, u1, v1 = r.rect
        last = min(p[1] for p in r.ring if p[1] > 20)
        ROWS[name] = H.tiers(r, "v", start, pitch, [r.y + 0.17 * i for i in range(1, n + 1)], (u0, u1), end=last)


def build(H):
    """H: House in cas.py."""
