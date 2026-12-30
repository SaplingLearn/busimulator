"""The row houses: some 260 houses whose insides are made by rule (docs/interiors-kit.md, "By rule").

_houses/rows_1.py to rows_6.py say which plan, use, finish and furniture each one has (read by _rows_data.py); _house.py draws the plan; here
every room gets its use, its colours and its furniture (_sets.py). Homes are invented: no listing,
resident or unit was looked up. Plans, colours and furniture are ESTIMATE; that a house of the university
is a dormitory, an office or has a common room, a kitchen or a laundry stands on its public pages.
"""
import functools
import math

from . import _facade, _food_shops, _house, _rows_data, _sets
from ._builder import Interior, PlanError
from ._dress import Dress
from ._materials import M

TABLE = _rows_data.load()
BUILDINGS = tuple(TABLE)
RULE = True                                                 # a module that draws one of them by hand takes it over
FRONT = {ref: v[0] for ref, v in _rows_data.FRONTS.items()}

MATERIALS = {
    "row_boards_dark": M("#6B4630", "boards", 0.083, 0.10, 0.2), "row_boards_mid": M("#A9794A", "boards", 0.083, 0.10, 0.18), "row_boards_warm": M("#B88A56", "boards", 0.083, 0.10, 0.15),
    "row_boards_hall": M("#B98F5E", "boards", 0.057, 0.08, 0.15), "row_boards_arts": M("#8A5F38", "boards", 0.11, 0.10, 0.15), "row_boards_pale": M("#CBA77A", "boards", 0.15, 0.06, 0.12),
    "row_parquet": M("#B98B57", "herringbone", 0.07, 0.12, 0.22), "row_carpet_slate": M("#5C6470", "carpet"), "row_carpet_blue": M("#59646E", "carpet"), "row_carpet_sand": M("#B9A88C", "carpet"),
    "row_vinyl": M("#C7BFAF", "tile", 0.305, 0.03, 0.15), "row_vinyl_grey": M("#B9B2A2", "tile", 0.305, 0.03, 0.15), "row_hex": M("#D9D6CC", "tile", 0.05, 0.03, 0.3), "row_tile_big": M("#A5A8A7", "tile", 0.45, 0.03, 0.25),
    "row_tile_check": M("#9C988E", "checker", 0.23, 0.5, 0.25), "row_tile_red": M("#8C4A38", "tile", 0.2, 0.06, 0.15), "row_slab": M("#8F8C86", "concrete", gloss=0.08), "row_wet_slate": M("#5C6062", "stone", 0.45, 0.2, 0.3),
    "row_cellar": M("#E2DED4", "brick"), "row_rubber": M("#6E6E70", "carpet"),
}

# walls: one a floor, in turn; hall: (wall, dado); trim, doors, frame; floors; stair: (treads, side, rail, runner); mantel: (part, tint)
FINISH = {
    "T1": dict(walls=("#C9BCA0", "#B9AB8C", "#A9B09A", "#CBBBA6"), hall="#C9BCA0", dado=("#5A3A22/wood", 1.2), trim="#5A3A22/wood", crown="#F0EBDF", door="#5A3A22/wood", floor="row_boards_dark", best="row_boards_dark",
               stair=("#6B4630/wood", "#5A3A22/wood", ("#4E3220/wood", "#5A3A22/wood", "#4E3220/wood"), "#7A3230/carpet"), mantel=("fireplace_wood", "#5A3A22"), wet="row_hex", kitchen="row_tile_check", unit="#D8CFB8", lamp="pendant_dome"),
    "T2": dict(walls=("#CDD5C4", "#C5D0D6", "#EAE4D4", "#D9D3DA"), hall="#DCE0D2", dado=("#F4F1EA", 0.9), trim="#F4F1EA", crown="#F4F1EA", door="#6A2E1F/wood", floor="row_boards_mid", best="row_boards_mid",
               stair=("#A9794A/wood", "#F4F1EA", ("#F4F1EA", "#F4F1EA", "#4B2A1C/wood"), "#3E5570/carpet"), mantel=("fireplace_marble", None), wet="row_hex", kitchen="row_boards_mid", unit="#EDEBE2", lamp="pendant_globe"),
    "T3": dict(walls=("#E9DEC4", "#E3D3BE", "#DAD8C4", "#E8D8CC"), hall="#E9DEC4", dado=None, trim="#5B2A1E/wood", crown="#F0EBDF", door="#5B2A1E/wood", floor="row_boards_warm", best="row_parquet",
               stair=("#7A4630/wood", "#5B2A1E/wood", ("#5B2A1E/wood", "#5B2A1E/wood", "#4B2118/wood"), "#7A3230/carpet"), mantel=("fireplace_wood", "#5B2A1E"), wet="row_hex", kitchen="row_tile_red", unit="#E6DDC6", lamp="pendant_dome"),
    "T4": dict(walls=("#EFEBDF",) * 4, accent=("#7C9A92", "#C98F5A", "#5E7FA0", "#8A7BA0", "#B4655A"), hall="#EFEBDF", dado=None, trim="#F1EEE6", crown="#F1EEE6", door="#F1EEE6", floor="row_boards_warm", best="row_boards_warm",
               stair=("#B88A56/wood", "#F1EEE6", ("#F1EEE6", "#F1EEE6", "#8A5F38/wood"), "row_rubber"), mantel=("fireplace_cold", "#F1EEE6"), wet="row_vinyl_grey", kitchen="row_vinyl_grey", unit="#ECEBE6", lamp="pendant_globe"),
    "T5": dict(walls=("#ECE7DA", "#E4E6DC", "#E8DFD0", "#DFE4E8"), hall="#ECE7DA", dado=("#7D8F7A", 1.2), trim="#F1EEE6", crown="#F1EEE6", door="#A9753F/wood", floor="row_boards_hall", best="row_boards_hall", halls="row_carpet_slate",
               stair=("#8A5F38/wood", "#F1EEE6", ("#6B4630/wood", "#F1EEE6", "#6B4630/wood"), None), mantel=("fireplace_cold", "#F1EEE6"), wet="row_vinyl_grey", kitchen="row_vinyl", unit="#E4DDCB", lamp="pendant_school"),
    "T6": dict(walls=("#C9A55C", "#8E9C7C", "#C6B48C", "#B98B64"), hall="#C6B48C", dado=("#7A4E2A/wood", 1.65), trim="#7A4E2A/wood", crown=None, door="#7A4E2A/wood", floor="row_boards_arts", best="row_boards_arts",
               stair=("#8A5F38/wood", "#7A4E2A/wood", ("#7A4E2A/wood", "#7A4E2A/wood", "#7A4E2A/wood"), "#41584A/carpet"), mantel=("fireplace_wood", "#7A4E2A"), wet="row_hex", kitchen="row_tile_red", unit="#9BA58A", lamp="pendant_lantern"),
    "T7": dict(walls=("#F3F2EE",) * 4, accent=("#3F4A4E", "#4C5A52", "#5A4B52", "#39485C"), hall="#F3F2EE", dado=None, trim="#FAFAF7", crown=None, door="#FAFAF7", floor="row_boards_pale", best="row_boards_pale", style="flush",
               stair=("#CBA77A/wood", "#FAFAF7", "glass", None), mantel=("fireplace_cold", "#3A3D40"), wet="row_tile_big", kitchen="row_boards_pale", unit="#F4F4F2", lamp="pendant_globe"),
    "T8": dict(walls=("#E8E2D2", "#E4DCC8", "#DEE0D6", "#E8E2D2"), hall="#E8E2D2", dado=("#F0EBDF", 0.95), trim="#F0EBDF", crown="#F0EBDF", door="#4B2E1E/wood", floor="row_carpet_blue", best="row_carpet_blue", halls="row_boards_hall",
               stair=("#6B4630/wood", "#F0EBDF", ("#4B2E1E/wood", "#F0EBDF", "#4B2E1E/wood"), "#6E4B34/carpet"), mantel=("fireplace_marble", None), wet="row_hex", kitchen="row_vinyl", unit="#DAD4C4", lamp="pendant_dome"),
}
DADO5 = {"a": "#7D8F7A", "b": "#8C5A44", "c": "#56708A", "d": "#B08D4A"}
WALL8 = {"a": "#E8E2D2", "b": "#D9DED8", "c": "#E4D8C6"}

# the people and what they own: colours and habits over _sets.LOOK
LOOKS = {
    "S1": dict(wood="#B98B57", wood2="#7A5233", cloth="#2F5C8A", cloth2="#A5392B", accent="#C9A24A", rug="#A5392B", rug2="#2F5C8A", cover="#2F5C8A", curtain="#D9D2C2", mess=2, extras=("backpack", "guitar")),
    "S2": dict(wood="#8B5E3C", wood2="#5F3E28", cloth="#5F7A5A", cloth2="#C9982F", accent="#C9982F", rug="#4F7A78", rug2="#C9982F", cover="#5F7A5A", curtain="#D8C48E", sofa="sofa_modern", armchair="chair_lounge", extras=("radio", "globe")),
    "S3": dict(wood="#D0B48C", wood2="#9A7B54", cloth="#8B8F92", cloth2="#4E5A62", accent="#D08B4A", rug="#8B8F92", rug2="#EFEDE8", cover="#C9CDD0", curtain="#EFEDE8", sofa="sofa_modern", armchair="chair_lounge", books=1, mess=0, curtains="roller", extras=("lamp_arc",)),
    "S4": dict(wood="#7B4A30", wood2="#5B3322", cloth="#B5727A", cloth2="#D9CBAE", accent="#B5727A", rug="#A0525C", rug2="#4B4F68", cover="#D7B9B4", curtain="#D9B9A8", armchair="armchair_wing", extras=("clock_tall", "cabinet_glass")),
    "S5": dict(wood="#6B4630", wood2="#3F2A1E", cloth="#27345C", cloth2="#7A2F33", accent="#7A2F33", rug="#7A2F33", rug2="#27345C", cover="#27345C", curtain="#8C3A3A", armchair="armchair_wing", books=3, extras=("clock_tall", "globe")),
    "S6": dict(wood="#5F3E28", wood2="#3B2A20", cloth="#41584A", cloth2="#A8643C", accent="#B7703F", rug="#41584A", rug2="#B7703F", cover="#41584A", curtain="#41584A", books=3, extras=("cabinet_glass", "easel", "globe")),
    "S7": dict(wood="#B07F4B", wood2="#7A5233", cloth="#8FB0C4", cloth2="#E0B84A", accent="#E0B84A", rug="#8FB0C4", rug2="#E0B84A", cover="#8FB0C4", curtain="#DCE4E4", mess=3, extras=("cubbies", "plant_palm")),
    "S8": dict(wood="#8E8A80", wood2="#5C5A56", cloth="#4E8FA8", cloth2="#C9713A", accent="#7B5A8C", rug="#C9713A", rug2="#4E8FA8", cover="#7B5A8C", curtain="#C9C4B8", mess=3, books=1, curtains="roller", extras=("backpack", "guitar", "fan_floor")),
    "S9": dict(wood="#C2A078", wood2="#55524E", cloth="#6E7276", cloth2="#8C5A44", accent="#C2543A", rug="#4A4E52", rug2="#B9B4AA", cover="#6E7276", curtain="#C2BFB8", sofa="sofa_modern", armchair="chair_lounge", curtains="slats", books=2, mess=0, extras=("lamp_arc",)),
    "S10": dict(wood="#6A2E1F", wood2="#3B1E16", cloth="#6B2F33", cloth2="#41584A", accent="#C9A24A", rug="#8C2F33", rug2="#2B3B66", cover="#6B2F33", curtain="#6B2F33", armchair="armchair_wing", plants=3, extras=("clock_tall", "piano_upright", "cabinet_glass")),
    "S11": dict(wood="#7A5233", wood2="#4B3224", cloth="#6E4A30", cloth2="#6E4A30", accent="#8C6A3A", rug="#7A3230", rug2="#4B3A2A", cover="#8A7A60", curtain="#A89878", books=5, mess=3, extras=("globe",)),
    "S12": dict(wood="#8A6A4A", wood2="#2A2422", cloth="#3E5570", cloth2="#D9CDB4", accent="#3E5570", rug="#3E5570", rug2="#D9CDB4", cover="#D9CDB4", curtain="#D9CDB4", books=2, mess=0, extras=("music_stand", "music_stand")),
    "U1": dict(wood="#C89B62", wood2="#8A6238", cloth="#2F4260", cloth2="#B8BCC2", accent="#C9A24A", rug="#2F4260", rug2="#B8BCC2", cover="#2F4260", curtain="#D5D0C4", mess=2, curtains="roller", extras=("backpack",)),
    "U2": dict(wood="#D9BE93", wood2="#9A7B54", cloth="#6E7348", cloth2="#C98F5A", accent="#C98F5A", rug="#6E7348", rug2="#D9CDB4", cover="#6E7348", curtain="#D5CDB4", mess=1, curtains="short", extras=("bike_spin",)),
    "U3": dict(wood="#8E4B2E", wood2="#5F3020", cloth="#6E2F3C", cloth2="#C7B07A", accent="#C7B07A", rug="#6E2F3C", rug2="#C7B07A", cover="#6E2F3C", curtain="#CDBFA4", plants=4, mess=1, curtains="short", extras=()),
    "U4": dict(wood="#EDEBE6", wood2="#2E2E30", cloth="#2E2E30", cloth2="#C9C7C2", accent="#D0453A", rug="#2E2E30", rug2="#EDEBE6", cover="#EDEBE6", curtain="#EDEBE6", mess=1, curtains="slats", extras=("poster", "poster")),
    "U5": dict(wood="#B2865A", wood2="#7A5233", cloth="#C9713A", cloth2="#5E7A78", accent="#5E7A78", rug="#C9713A", rug2="#E6D9BC", cover="#C9713A", curtain="#E0D2B0", mess=3, curtains="short", extras=("guitar",)),
    "D1": dict(wood="#C89B62", cloth="#2F4260", cloth2="#C9A24A", accent="#C9A24A", rug="#2F4260", rug2="#D9CDB4", cover="#2F4260", cover2="#D9CDB4"),
    "D2": dict(wood="#D2A469", cloth="#5E7A5C", cloth2="#B4655A", accent="#D9B45A", rug="#5E7A5C", rug2="#E4DCC4", cover="#5E7A5C", cover2="#E4DCC4"),
    "D3": dict(wood="#8E4B2E", cloth="#C49A3A", cloth2="#4F6A84", accent="#4F6A84", rug="#C49A3A", rug2="#4F6A84", cover="#C49A3A", cover2="#4F6A84"),
    "D4": dict(wood="#D9BE93", cloth="#A24B38", cloth2="#7F8E94", accent="#7F8E94", rug="#A24B38", rug2="#DCD2BC", cover="#A24B38", cover2="#7F8E94"),
    "D5": dict(wood="#6F4B33", cloth="#3E7476", cloth2="#C9A06A", accent="#C9A06A", rug="#3E7476", rug2="#D6C6A2", cover="#3E7476", cover2="#D6C6A2"),
    "D6": dict(wood="#DED6C6", cloth="#6B4460", cloth2="#A8B08A", accent="#A8B08A", rug="#6B4460", rug2="#D8CEBC", cover="#6B4460", cover2="#A8B08A"),
    "O1": dict(wood="#B2865A", cloth="#4A5B70", cloth2="#7D8F7A", accent="#7D8F7A", rug="#4A5B70", rug2="#B9A88C", desk="desk_office"),
    "O2": dict(wood="#A9753F", cloth="#7A3230", cloth2="#59646E", accent="#C9A24A", rug="#7A3230", rug2="#C9B48C", desk="desk_teacher", books=3),
    "O3": dict(wood="#D9BE93", cloth="#2E3236", cloth2="#4E8FA8", accent="#4E8FA8", rug="#4E8FA8", rug2="#D9D6CC", desk="desk_standing", armchair="chair_lounge"),
    "O4": dict(wood="#5A3320", cloth="#6E4A30", cloth2="#41584A", accent="#8C6A3A", rug="#7A2F33", rug2="#27345C", desk="desk_writing", books=3),
    "O5": dict(wood="#C8B08A", cloth="#C2543A", cloth2="#3E5570", accent="#E0B84A", rug="#C2543A", rug2="#3E5570", desk="desk_standing", armchair="chair_lounge"),
    "C1": dict(wood="#5A3A22", wood2="#3B2A20", cloth="#4B3224", cloth2="#4B3224", accent="#41584A", rug="#7A2F33", rug2="#2B3B66", cover="#59646E", curtain="#5B3A30", books=2, extras=("clock_tall",)),
    "C2": dict(wood="#A9794A", wood2="#6B4630", cloth="#6E7348", cloth2="#C9713A", accent="#C9982F", rug="#4E8FA8", rug2="#C9713A", cover="#6E7348", curtain="#D8C48E", books=3, mess=3, plants=3, extras=("guitar",)),
}
for _k in ("D1", "D2", "D3", "D4", "D5", "D6"):
    LOOKS[_k].update(curtains="roller", curtain="#D8D2C4", books=2)
for _k in ("O1", "O2", "O3", "O4", "O5"):
    LOOKS[_k].update(curtains="slats", curtain="#DAD5C8", books=LOOKS[_k].get("books", 1), mess=1)

SHOP = {"K1": ("cafe", "café"), "K2": ("noodles", "noodle bar"), "K3": ("copies", "copy shop"), "K4": ("barber", "barber"), "K5": ("bikes", "bicycle shop"), "K6": ("wash", "laundry"), "K7": ("books", "second-hand books"),
        "K8": ("records", "records and guitars"), "K9": ("pizza", "pizza by the slice"), "K10": ("optician", "optician"), "K11": ("clothes", "second-hand clothes"), "K12": ("grocer", "corner shop"), "K13": ("frames", "photos and frames"),
        "K14": ("furniture", "furniture and lamps"), "K15": ("station", "filling station shop"), "K16": ("plants", "plant shop"), "K17": ("doughnuts", "doughnuts and coffee"), "K18": ("tandoor", "tandoor"), "K19": ("taproom", "tap room")}

PASSAGES = ("vestibule", "hall", "entrance", "passage", "wingpass")


# ---- what each room is -------------------------------------------------------------------------------

class Room:
    """A room of the plan before it has a use: zone, floor, area, the width of the windows it gets."""

    def __init__(self, zone, k, r, light):
        self.zone, self.k, self.area, self.light = zone, k, r.area, light
        u0, v0, u1, v1 = r.rect
        self.narrow = min(u1 - u0, v1 - v0)
        self.job = None

    def use(self, label, finish, what, *a, **kw):
        self.job = label, finish, what, a, kw
        return self


def uses(rooms, s, top, rng, fire):
    """Every room of a house its use: s the row of the table, rooms in the order they are built."""
    use, flags, S = s["use"], s["flags"], _sets
    kind = {"D": "dorm", "O": "office", "C": "dorm"}.get(use, "home")
    flats = use in ("U", "H2", "H3", "S")
    for r in rooms:
        given = s.get("uses", {}).get((r.zone, r.k))
        if given:
            name, finish, what, *kw = given
            r.use(name, finish, getattr(S, what) if isinstance(what, str) else what, **(kw[0] if kw else {}))
    for r in rooms:
        z, k = r.zone, r.k
        if r.job:
            continue
        if z == "vestibule":
            r.use("vestibule", "vestibule", S.vestibule)
        elif z == "entrance":
            r.use("entrance hall", "hall", S.hall, letters=flats, board=kind != "home", coats=True)
        elif z == "hall":
            if k == 0 and not any(q.zone == "entrance" for q in rooms):
                r.use("hall", "hall", S.hall, letters=flats, board=kind != "home", seat=False)
            elif k == 0:
                r.use("stair hall", "hall", S.hall if r.area > 14 else S.landing, **(dict(coats=False) if r.area > 14 else dict(kind=kind)))
            else:
                r.use("cellar stairs" if k < 0 else "landing", "cellar" if k < 0 else "hall", S.landing, kind=kind if k >= 0 else "cellar")
        elif z in ("passage", "wingpass"):
            r.use("passage", "cellar" if k < 0 else "hall", S.hall, seat=False, coats=False)
    large = [("games room", "room", S.games), ("laundry", "kitchen", S.laundry, 2)]        # (one of each in a house, wherever it is)
    large = [x for x in large if x[0] not in [r.job[0] for r in rooms if r.job]]
    for k in sorted({r.k for r in rooms}):
        rs = [r for r in rooms if r.k == k and not r.job]
        if k < 0:
            _cellar(rs, use, flags, rng)
            large = [x for x in large if x[0] not in [r.job[0] for r in rs if r.job]]
        elif k == 0 and use == "S":
            for r in rs:
                if r.zone == "shop":
                    code = SHOP[s["shops"][0]] if s["shops"] else SHOP["K12"]
                    r.use(code[1], "shop", S.shop, code[0])
                else:
                    r.use("store", "cellar", S.store)
        elif flats:
            _flat(rs, k, use, rng, fire, large)
        elif use == "H1":
            _family(rs, k, top, s, rng, fire, large)
        elif use == "D":
            _dormitory(rs, k, flags, rng, fire, large)
        elif use == "O":
            _offices(rs, k, top, s, rng, fire)
        else:
            _shared(rs, k, top, rng, fire, large)
    for r in rooms:
        if not r.job:
            r.use("closet", "bed", S.closet) if r.area < 9 or not r.light else r.use("study", "room", S.study)
    return [r.job for r in rooms]


def _take(rs, *zones, least=0.0, light=None, small=False):
    """The next room without a use: of the first zone that has one, else any (small: the smallest)."""
    left = [r for r in rs if not r.job and r.area >= least and (light is None or bool(r.light) == light)]
    for z in zones:
        for r in left:
            if r.zone == z:
                return r
    if zones and not small:
        return None
    return min(left, key=lambda r: r.area) if left else None


def _spares(rs, large):
    """What is left over: closets where it is dark, small rooms with a window for work, and where a dark one is too large for a
    closet a games room, a laundry (large: what the house has not got yet, one of each), a store."""
    S = _sets
    for r in rs:
        if not r.job:
            if r.light and r.area > 4 and r.narrow > 1.5:
                r.use("study", "room", S.study)
            elif r.area > 11 and r.narrow > 2.2:
                r.use(*(large.pop(0) if large and r.k >= 0 else ("store", "bed", S.store)))
            else:
                r.use("closet", "bed", S.closet)


def _baths(rs, n, shared=0):
    done = 0
    for r in [r for z in ("bath", "bath2") for r in rs if r.zone == z] + sorted((r for r in rs if not r.light and r.zone not in ("bath", "bath2")), key=lambda r: r.area) + sorted((r for r in rs if r.light and r.zone == "hallroom"), key=lambda r: r.area):
        if done < n and not r.job and 2.4 < r.area < 16 and r.narrow > 1.25:
            r.use("washroom" if shared else "bathroom", "bath", _sets.washroom if shared else _sets.bath, *((shared if r.area > 7 else 1,) if shared else ()))
            done += 1


def _flat(rs, k, use, rng, fire, large):
    """One flat a floor."""
    S = _sets
    front, others = _take(rs, "front"), [r for r in rs if r.zone != "front"]
    _baths(others, 1)
    left = [r for r in others if not r.job]
    kitchen = _take(left, "back", "hallroom", least=4.5)
    if kitchen and kitchen.zone == "hallroom" and kitchen.narrow < 1.7:
        kitchen = None
    if not kitchen:
        lit = [r for r in left if r.light and r.area > 6]
        kitchen = _take(left, "inner", least=6) or (min(lit, key=lambda r: r.area) if lit else None)
    if kitchen:
        kitchen.use("kitchen", "kitchen", S.kitchen)
    beds = [r for r in left if not r.job and r.area > 7 and (r.light or r.area > 10)]
    for i, r in enumerate(sorted(beds, key=lambda r: -r.area)):
        r.use("bedroom", "bed", S.bedroom, guest=i > 0)
    student = use == "U" or use == "S"
    if front:
        lit = dict(fire=fire if k == 0 else None)
        if not beds:
            front.use("studio", "best", S.studio, kitchen=not kitchen, **lit)
        elif student and k % 3 == 2:
            front.use("living room", "best", S.living, desk=True, tv=True)
        else:
            front.use("living room", "best", S.living, **lit, desk=student)
    _spares(rs, large)


def _family(rs, k, top, s, rng, fire, large):
    """A house of one family (or of whoever the look says)."""
    S, music = _sets, s["look"] in ("S10", "S12")
    get = lambda *z, **o: _take(rs, *z, **o)
    if k == 0:
        f = get("front")
        if f:
            if s["look"] == "S12":
                f.use("music room", "best", S.music, fire=fire)
            else:
                f.use("drawing room", "best", S.living, fire=fire, piano="piano_upright" if music and f.area > 16 else None)
        kit = get("rear", "wingend") if not get("wingend", light=True) else get("wingend")
        din = get("back") or next((r for r in rs if not r.job and r is not kit and r.light and r.area > 10), None)
        if kit:
            kit.use("kitchen", "kitchen", S.kitchen, table=True)
        if din:
            din.use("dining room", "best", S.dining, "table_dining_large" if din.area > 17 else None)
        r = min((r for r in rs if not r.job and r.area > 2.4), key=lambda r: r.area, default=None)
        if r and len([q for q in rs if not q.job]) > 1:
            r.use("pantry", "kitchen", S.store)
        for r in rs:
            if not r.job and r.light and r.area > 9:
                r.use("library", "room", S.library)
    else:
        _baths(rs, 2 if k < 3 else 1)
        f = get("front")
        if f:
            if k == 1:
                f.use("main bedroom", "best", S.bedroom)
            elif k == 2:
                f.use("family room", "room", S.living, tv=True)
            else:
                f.use(*(large.pop(0) if s["look"] == "S7" and large and large[0][0] == "games room" else ("library", "room", S.library)))
        h = get("hallroom")
        if h and h.area > 4:
            h.use(*(("study", "room", S.study) if k == 1 else ("child's room", "bed", S.child) if k < 4 and h.area > 5.5 else ("store", "bed", S.store)))
        n = 0
        for r in sorted((r for r in rs if not r.job and r.area > 7.5 and r.light), key=lambda r: -r.area):
            r.use(*(("child's room", "bed", S.child) if (k + n) % 2 and k < top else ("guest room" if k == top else "bedroom", "bed", S.bedroom)))
            n += 1
    _spares(rs, large)


def _dormitory(rs, k, flags, rng, fire, large):
    S = _sets
    if k == 0:
        f, b = _take(rs, "front"), _take(rs, "back", "rear")
        if f and "c" in flags:
            f.use("common room", "best", S.common, fire=fire, piano="p" in flags and "m" not in flags)
        if b and "m" in flags:
            b.use("music room", "best", S.music, "piano_upright")
        elif b and b.zone == "back":
            b.use("study room", "best", S.seminar)
    _baths(rs, 2 if k else 1, shared=2)
    for r in rs:
        if r.job or not r.light and r.area < 12 or r.area < 5.2 or r.narrow < 1.7:
            continue
        n = 3 if r.area > 25 else 2 if r.area > 11.5 else 1
        r.use(("single", "double", "triple")[n - 1] + " room", "bed", S.dorm, n)
    _spares(rs, large)


def _offices(rs, k, top, s, rng, fire):
    S = _sets
    f, b = _take(rs, "front"), _take(rs, "rear")
    if k == 0:
        if f:
            f.use("reception", "best", S.reception, fire=fire)
        q = _take(rs, "back")
        if q:
            q.use("meeting room", "best", S.seminar)
            if b:
                b.use("office", "room", S.office, 3)
        elif b:
            b.use("seminar room", "best", S.seminar)
    elif k == top and b and b.area > 14:
        b.use("library", "best", S.library)
    elif f and k == 1:
        f.use("director's office", "best", S.office, 1, meet=True)
    _baths(rs, 1, shared=1)
    c = _take(rs, "bath2") or _take(rs, least=4, light=False, small=True)
    if c and c.area < 16:
        c.use("copy room", "kitchen", S.copy_corner)
    for i, r in enumerate(rs):
        if not r.job and r.area > 5.5 and (r.light or r.area > 9):
            n = 1 if r.area < 13 else 2 if r.area < 22 else 3
            r.use(*(("seminar room", "best", S.seminar) if r.area > 20 and (i + k) % 4 == 3 else ("office", "room", S.office, n)))
    for r in rs:
        if not r.job:
            r.use("store", "bed", S.store)


def _shared(rs, k, top, rng, fire, large):
    """A house that a group of people shares."""
    S = _sets
    f = _take(rs, "front")
    if k == 0:
        if f:
            f.use("parlour", "best", S.common, fire=fire, piano=True)
        b = max((r for r in rs if not r.job and r.light), key=lambda r: r.area, default=None)
        if b:
            b.use("dining hall", "best", S.shared_kitchen)
        for r in rs:
            if not r.job and r.light and r.area > 9:
                r.use("library", "best", S.library)
    else:
        if f and k == top:
            f.use(*(large.pop(0) if large and large[0][0] == "games room" else ("library", "room", S.library)))
        _baths(rs, 2, shared=2)
        for r in rs:
            if not r.job and r.light and r.area > 5.5:
                r.use("bedroom", "bed", *((S.dorm, 2) if r.area > 14 else (S.bedroom,)))
    _spares(rs, large)


def _cellar(rs, use, flags, rng):
    S = _sets
    f = _take(rs, "front")
    if f:
        if "k" in flags or use == "C":
            f.use("shared kitchen", "kitchen", S.shared_kitchen)
        elif use == "D":
            f.use("games room", "cellar", S.games)
        elif use == "O":
            f.use("staff kitchen", "kitchen", S.shared_kitchen)
        else:
            f.use("workshop", "cellar", S.cellar)
    r = max((r for r in rs if not r.job), key=lambda r: r.area, default=None)
    if r and (use != "O"):
        r.use("laundry", "cellar", S.laundry, 3 if use != "H1" and r.area > 12 else 1)
    for r in rs:
        if not r.job:
            r.use("cellar store" if r.area > 6 else "store", "cellar", S.cellar if r.area > 9 else S.store)


# ---- how it is finished ---------------------------------------------------------------------------------

class Style:
    """The finishes of one house: options of its rooms, doors and stairs."""

    def __init__(self, s, rng, odd):
        t = s["finish"]
        self.f = f = dict(FINISH[t[:2]])
        if t[:2] == "T5":
            f["dado"] = (DADO5[t[2:] or "a"], 1.2)
        elif t[:2] == "T8":
            f["walls"] = (WALL8[t[2:] or "a"],) + f["walls"][1:]
            f["hall"] = f["walls"][0]
        self.t, self.use, self.turn = t[:2], s["use"], rng.randrange(4)
        self.accent = rng.choice(f["accent"]) if "accent" in f else None
        self.look = {**_sets.LOOK, "unit": f["unit"], "ceiling": f["lamp"], **LOOKS[s["look"]]}
        self.look["frame"] = {"T7": "#2E2E30", "T4": "#4A4642"}.get(self.t, "#6B4A2E")
        self.look["radiator"] = "#F1EEE6" if self.t != "T7" else "#3A3D40"
        tread, side, rail, runner = f["stair"]
        self.stair = dict(mat=tread, side=side, rail=rail, runner=runner if odd or self.use == "O" else None)
        self.doors = dict(leaf=f["door"], frame=f["trim"], style=f.get("style", "panel"))

    def room(self, finish, k):
        f = self.f
        wall = f["walls"][(k + self.turn) % len(f["walls"])]
        public = self.use in ("D", "O", "U", "S", "H2", "H3", "C")
        o = dict(floor_mat=f["floor"], wall_mat=wall + "/plaster", skirting=f["trim"], window_trim=f["trim"], ceil_mat="ceiling_white")
        if finish == "best":
            o.update(floor_mat=f["best"], crown=f["crown"] if k in (0, 1) else None)
            if self.accent:
                o["walls"] = {("left", "right", "back")[self.turn % 3]: self.accent + "/plaster"}
            elif k == 0 and self.t in ("T1", "T6") and f["dado"]:
                o["dado"] = (f["dado"][0], 0.95)
        elif finish == "room" and self.accent and self.turn == k % 4:
            o["walls"] = {"back": self.accent + "/plaster"}
        elif finish in ("hall", "vestibule"):
            o.update(floor_mat=f.get("halls", f["floor"]) if finish == "hall" else "row_hex", wall_mat=f["hall"] + "/plaster", dado=f["dado"], crown=f["crown"] if k == 0 else None, lamps="always" if public else None)
        elif finish == "bath":
            o.update(floor_mat=f["wet"], dado=("tile_subway" if self.t not in ("T5", "T7") else "row_tile_big" if self.t == "T7" else "#EDECE6", 2.2 if self.use in ("D", "O", "C") else 1.25), skirting="#F1EEE6", window_trim="#F1EEE6", crown=None, lamps="always" if self.use in ("D", "O") else None)
        elif finish == "kitchen":
            o.update(floor_mat=f["kitchen"] if k >= 0 else "row_vinyl")
        elif finish == "cellar":
            o.update(floor_mat="row_slab", wall_mat="row_cellar", skirting=None, window_trim="#E4E0D6", ceil_mat="#DEDAD0/plaster", lamps="always" if public else None)
        elif finish == "shop":
            o.update(floor_mat="row_wet_slate" if self.turn == 2 else f["best"], crown=f["crown"], lamps="always")
        return o


def alike():
    """Neighbours that share two of plan, finish and look, or the look: no two houses side by side may be the same."""
    out, near = [], {}
    rings = {}
    for ref in TABLE:
        b = _facade.of(ref, FRONT.get(ref))
        rings[ref] = [b.world(*p) for p in b.outline]
        for p in rings[ref]:
            near.setdefault((p[0] // 40, p[1] // 40), set()).add(ref)
    for a in TABLE:
        beside = set().union(*(near.get((p[0] // 40 + i, p[1] // 40 + j), ()) for p in rings[a] for i in (-1, 0, 1) for j in (-1, 0, 1)))
        for b in sorted(x for x in beside if x > a):
            if min(min(math.dist(p, q) for q in rings[b]) for p in rings[a]) < 1.5:
                same = [k for k in ("plans", "finish", "look") if TABLE[a][k] == TABLE[b][k]]
                if len(same) > 1 or "look" in same:
                    out.append(f"{a} and its neighbour {b} have the same {' and '.join(same)}")
    return out


# ---- the building ------------------------------------------------------------------------------------------

def build(I, b):
    s = TABLE[b.ref]
    if b.ref in _food_shops.ROWS:
        s = _food_shops.ROWS[b.ref](I, b, s)
    floors, cellar = _house.floors_of(I, b, given=_rows_data.FLOORS.get(b.ref))
    doors = _house.front_doors(b) or [_rows_data.FRONTS[b.ref][1]]
    odd = sum(map(ord, b.ref)) % 2 == 1
    if s["plans"] == ["R8"]:
        from . import _block
        _block.build(I, b, s, floors, cellar)
        return after(I, b, s)
    for w in b.windows:                                     # drawn behind a front door
        if any(w.w < d.w + 0.75 and abs(w.u - d.u) < 0.5 and abs(w.v - d.v) < 0.35 and w.y0 < d.y + d.h - 0.3 and w.y1 > d.y for d in b.doors):
            I.skip_window(w.i, "behind the front door")
    n = len(s["plans"])
    lims = _house.split(b, n, _rows_data.LINES.get(b.ref)) if n > 1 else [(None, None)]
    if n > 1:
        doors, lims = _share(b, doors, lims)
    plans, shops = list(s["plans"]), list(s["shops"])
    while None in doors and len(doors) > 1:                 # no door before it: it is one house with the narrower one beside it
        i = doors.index(None)
        wide = lambda j: (lims[j][1] or b.W) - (lims[j][0] or 0) if 0 <= j < len(lims) and doors[j] else 1e9
        j = min((i - 1, i + 1), key=wide)
        if wide(j) > 1e8:
            j = i - 1 if i else 1
        I.warnings.append(f"no door is drawn before house {i + 1}: it is one with house {j + 1}")
        lims[j] = (lims[min(i, j)][0], lims[max(i, j)][1])
        del doors[i], lims[i], plans[i], shops[i:i + 1]
    n = len(plans)
    for i, plan in enumerate(plans):
        tag = f"{i + 1} " if n > 1 else ""
        one = dict(s, shops=shops[i:i + 1]) if shops else s
        house(I, b, one, plan, doors[i], floors, cellar, lims[i], tag, odd if n == 1 else (odd + i) % 2 == 1)
    after(I, b, s)


def _share(b, doors, lims):
    """The door of each house of a row, and where the walls between the houses stand so that every door is on its own
    side of them: ([door or None], [(u0, u1)]). None: no door is drawn in that part of the front."""
    mids = [((a if a is not None else 0) + (z if z is not None else b.W)) / 2 for a, z in lims]
    mine = [None] * len(lims)
    for d in doors:
        i = next((i for i, (a, z) in enumerate(lims) if (a is None or a < d.u) and (z is None or d.u < z)), 0)
        if mine[i] is None:
            mine[i] = d
        else:                                               # a second one there: the next house has none of its own, perhaps
            j = i + (1 if d.u > mids[i] else -1)
            if 0 <= j < len(lims) and mine[j] is None and not any(o is not d and (lims[j][0] or 0) < o.u < (lims[j][1] or b.W) for o in doors):
                mine[j] = d
    lims = [list(x) for x in lims]
    for i in range(len(lims) - 1):
        d, e, x = mine[i], mine[i + 1], lims[i][1]
        if d is not None:
            x = max(x, d.u + d.w / 2 + 0.3)
        if e is not None:
            x = min(x, e.u - e.w / 2 - 0.3)
        lims[i][1] = lims[i + 1][0] = x
    return mine, [tuple(x) for x in lims]


def after(I, b, s):
    def room(name):
        r = next((r for r in I.rooms if r.name == name), None)
        if not r:
            raise PlanError(f"AFTER: no room {name!r}; there are {', '.join(r.name for r in I.rooms)}")
        return r
    if s["after"]:
        s["after"](I, b, room)


def walls(b, kit, mats, given, s, plan, door, floors, cellar, lim, tag, odd):
    """A house with nothing but walls, to know which rooms there are, which have windows and what each is for:
    (the drawing, the plan, its style, rooms, uses, a random stream to go on with)."""
    rng = b.rng(f"house {tag}")
    fin = Style(s, rng, odd)
    cut = [getattr(w, "cut", None) for w in b.windows]
    T = Interior(b, kit, mats)
    T.floors = dict(given)
    H = _house.House(T, b, door, lambda *a: ("room", {}), lim)
    H.flat = s["use"] in ("U", "H2", "H3")
    H.build(plan or H.choose(), floors, cellar, fin.stair)
    for _, _, r in H.rooms:
        T._windows(r)
    rooms = [Room(z, k, r, sum(o.w for ops in r.openings.values() for *_, o in ops if o.kind == "window")) for z, k, r in H.rooms]
    for w, c in zip(b.windows, cut):
        w.cut = c
    return T, H, fin, rooms, uses(rooms, s, floors[-1], rng, fin.f["mantel"])


MEET = {"hall", "stair hall", "entrance hall", "landing", "passage", "common room", "study room", "games room", "music room", "seminar room", "meeting room"}
MEET2 = MEET | {"living room", "drawing room", "parlour", "family room", "library", "dining room", "dining hall", "kitchen", "shared kitchen", "reception", "office", "copy room", "study", "workshop", "laundry", "store"}


_met = {}


def meeting(one, two, kit, mats):
    """Where two joined houses have doors into each other: [(floor in one, floor in two, u, v of one, height)]. The
    first two floors that lie level get one, as near to 7.5 m behind the front as there are halls, landings
    or common rooms on both sides; where there are none, one between other rooms that are nobody's own. Both houses ask in the same order and get the same answer."""
    if (one, two) in _met:
        return _met[one, two]
    A, B = [_facade.of(r, FRONT.get(r)) for r in (one, two)]
    drawn = []
    for b in (A, B):
        s, I = TABLE[b.ref], Interior(b, kit, dict(mats))
        floors, cellar = _house.floors_of(I, b)
        T, _, _, rooms, jobs = walls(b, kit, I.mats, I.floors, s, s["plans"][0], _house.front_doors(b)[0], floors, cellar, (None, None), "", sum(map(ord, b.ref)) % 2 == 1)
        drawn.append((T, [j[0] for j in jobs]))
    side = A.W if A.local(*B.world(B.W / 2, B.D / 2))[0] > A.W / 2 else 0.0

    def room(n, p, y, may):
        """The room of a house whose wall has the hole of a door at p, on the line between the two."""
        (T, jobs), rim = drawn[n], 0.62 if may is MEET else 0.5
        for r, what in zip(T.rooms, jobs):
            if what not in may or abs(r.y - y) > 0.03:
                continue
            for e in range(len(r.ring)):
                a, _, L, d, m = r.edge(e)
                gap, t = -((p[0] - a[0]) * m[0] + (p[1] - a[1]) * m[1]), (p[0] - a[0]) * d[0] + (p[1] - a[1]) * d[1]
                if not (0 <= gap < 1.2 and rim < t < L - rim):
                    continue
                free = [(a[0] + d[0] * (t + x) + m[0] * z, a[1] + d[1] * (t + x) + m[1] * z) for x in (-rim + 0.07, 0, rim - 0.07) for z in (0.1, 0.5, 1.0 if may is MEET else 0.8)]
                busy = [q for q, y0, y1, _ in T.solids if y0 < y + 2.1 and y1 > y + 0.1] + [q for q, y0, y1, _, _ in T.walks if min(y0, y1) < y + 2.1 and max(y0, y1) > y - 0.3]
                busy += [[(v[0], v[1]), (v[2], v[1]), (v[2], v[3]), (v[0], v[3])] for v in r.floor_voids]
                busy += [q for q, y0, y1, w in T.zones if y0 < y + 1 < y1 and w.startswith("the swing")]
                if not any(_facade._inside(q, f) for q in busy for f in free) and not any(h[0] - 0.7 < t < h[1] + 0.7 for h in r.openings[e]):
                    return r
        return None
    out = []
    for may, r in [(may, r) for may in (MEET, MEET2) for r in sorted({r.k for r in drawn[0][0].rooms if r.k >= 0})]:
        if may is MEET2 and out:
            break
        y = drawn[0][0].floors[r][0]
        k2 = next((k for k, f in drawn[1][0].floors.items() if k >= 0 and abs(f[0] - y) < 0.03), None)
        if k2 is None or len(out) == 2:
            continue
        for i in range(280):
            v = 7.5 + (i // 2 + i % 2) * 0.1 * (1 if i % 2 else -1)
            xs, q = _house.cuts(A.outline, v), None
            if not xs or v < 1.5 or v > A.D - 1:
                continue
            u = max(xs) if side else min(xs)
            w = B.local(*A.world(u, v))                  # the line between the two: half way to the other's wall
            ys = _house.cuts(B.outline, w[1])
            if ys:
                n = min(ys, key=lambda x: abs(x - w[0]))
                m = A.local(*B.world(n, w[1]))
                if abs(m[0] - u) < 0.8:
                    q = ((u + m[0]) / 2, v)
            if q and room(0, q, y, may) and room(1, B.local(*A.world(*q)), y, may):
                out.append((r, k2, *q, y))
                break
    _met[one, two] = out
    return out


PRIVATE = ("bed", "bath", "room", "stud", "closet", "pantry", "vestibule")


def _yard(I, b, H, jobs):
    """A door at the back or the side that stands level with the ground floor leads into the room behind it, where that is a
    hall, a kitchen, a shop or the like. All other doors but the front ones stay shut."""
    front = _house.front_doors(b)
    for d in b.doors:
        if d in front or any(o.kind == "entry" and o.facade is d for o in I.ports):
            continue
        f = math.radians(d.facing)
        out = (math.sin(f), -math.cos(f))
        for (_, k, r), (label, *_) in zip(H.rooms, jobs):
            if k != 0 or abs(d.y - r.y) > 0.2 or any(w in label for w in PRIVATE):
                continue
            for e in range(len(r.ring)):
                a, _, L, t, n = r.edge(e)
                at = (d.u - a[0]) * t[0] + (d.v - a[1]) * t[1]
                gap = -((d.u - a[0]) * n[0] + (d.v - a[1]) * n[1])
                if n[0] * out[0] + n[1] * out[1] < -0.97 and 0 < gap < 1.2 and d.w / 2 < at < L - d.w / 2 and not any(h[0] - 0.6 < at < h[1] + 0.6 for h in r.openings[e]):
                    I.entry(r, d)
                    break
            else:
                continue
            break


def house(I, b, s, plan, door, floors, cellar, lim, tag, odd):
    _, H, fin, rooms, jobs = walls(b, I.kit, I.mats, I.floors, s, plan, door, floors, cellar, lim, tag, odd)
    plan, flat = plan or H.choose(), H.flat
    todo = iter(zip(jobs, rooms))

    def style(zone, k, area):
        (label, finish, *_), r = next(todo)
        o = fin.room(finish, k)
        if r.light < 0.05 * r.area:                         # no daylight to speak of: the lamps are on
            o["lamps"] = "always"
        return label, o
    H = _house.House(I, b, door, style, lim, tag, fin.doors)
    H.flat = flat
    H.build(plan, floors, cellar, fin.stair)
    _yard(I, b, H, jobs)
    if s["joined"]:
        one, two = sorted((b.ref, s["joined"]))
        A = _facade.of(one, FRONT.get(one))
        for k1, k2, u, v, y in meeting(one, two, I.kit, I.mats):
            p = b.local(*A.world(u, v))
            r = min((r for _, k, r in H.rooms if k == (k1 if b.ref == one else k2)), key=lambda r: I._wall_gap(r, p))
            I.link(r, s["joined"], p, y=r.y, **fin.doors)
    for (zone, k, r), (label, finish, what, a, kw) in zip(H.rooms, jobs):
        D = Dress(I, r, b.rng(f"{tag}{zone} {r.name}"), fin.look)
        D.party = "right" if H.left else "left"
        if kw.get("fire", 0) is None:
            kw = {x: y for x, y in kw.items() if x != "fire"}
        what(D, *a, **kw)
