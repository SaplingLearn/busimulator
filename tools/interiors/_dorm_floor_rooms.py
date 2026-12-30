"""What stands in the rooms that the floors of a large hall share: _dorm_floors.py."""
from . import _dorm_rooms as R, _sets
from ._dress import Dress


def furnish(I, r, what, rng, look):
    D = Dress(I, r, rng, {**_sets.LOOK, "wood": look["wood"], "cloth": look["accent2"], "cloth2": look["accent"]})
    FURNISH[what](D, look)


def corridor(D, look):
    D.lamp("flush_dome", spacing=3.4)
    if D.r.area > 14:
        D.wall("noticeboard", "any", front=0, tint=look["wood"], step=0.3)
        D.pictures(1, ("picture_abstract", "picture_landscape"))
    R.ends(D)


def lift_hall(D, look):
    D.lamp("troffer", spacing=3.0)
    D.wall("noticeboard_large", "any", front=0, tint=look["wood"], step=0.3)
    if D.r.area > 25:
        D.wall("fountain", "any", front=0.3, step=0.3)
        D.wall("bin_recycling", "corner", front=0.2)
        D.wall("bench_wood", "any", front=0.9, tint=look["wood"], step=0.3)
        D.pictures(1, ("picture_abstract", "picture_landscape"))
    R.ends(D)


def stair_hall(D, look):
    D.lamp("flush_dome", spacing=3.0)
    D.finish()


def washroom(D, look):
    n = 2 if D.r.area < 25 else 4
    if D.r.area < 9:
        D.wall("basins_pair", "any", D.walls(blank=True), front=0.6), D.wall("wc", "any", front=0.5), D.wall("shower", "corner", front=0.6, blank=True)
        D.wall("dispenser_towel", "any", front=0), D.wall("bin_swing", "corner", front=0)
        D.lamp("flush_dome", n=1)
        return R.ends(D, exit_=False)
    if D.r.area > 40:
        D.wall("basins_row", "any", D.walls(blank=True), front=0.8)
    _sets.washroom(D, n, n)


def basins(D, look):
    """The open part of a washroom: the single ones open off it."""
    D.wall("basins_row", "any", D.walls(blank=True), front=0.8), D.wall("dispenser_towel", "any", front=0), D.wall("bin_swing", "corner", front=0)
    D.lamp("flush_dome", spacing=2.4)
    R.ends(D, exit_=False)


def mail_room(D, look):
    for _ in range(2):
        D.wall("mailboxes", "any", front=0.8, tint="#9A9EA0", step=0.3)
    D.wall("parcels", "any", front=0.3), D.wall("table_console", "any", front=0.6, tint=look["wood"]), D.wall("noticeboard", "any", front=0, tint=look["wood"])
    D.lamp("troffer", spacing=3.0)
    R.ends(D)


def lounge(D, look):
    n = 1 + int(D.r.area // 30)
    for _ in range(min(n, 3)):
        s = D.wall("qu_sofa", "any", front=1.3, tint=look["accent2"], step=0.3)
        if s:
            D.at(s, "qu_table_low", 0, 1.0, tint=look["wood"])
    D.wall("tv_bench", "any", front=0.8, tint=look["wood"], step=0.3)
    for _ in range(min(n, 4)):
        m = D.middle(1.9, 1.9, (0,), 0.4)
        if not m:
            break
        R.tables(D, [m[:2]], n=4, tint=look["accent"], wood=look["wood"])
    D.wall("noticeboard", "any", front=0, tint=look["wood"], step=0.3), D.wall("bin_recycling", "corner", front=0.1), D.wall("bookcase_low", "any", front=0.4, tint=look["wood"], step=0.3)
    _sets.plant(D, 1)
    D.lamp("troffer", spacing=3.2)
    D.pictures(2, ("picture_abstract", "picture_landscape"))
    D.curtains("roller")
    R.ends(D)


def bay(D, look):
    """An open bay at the windows, before the lifts."""
    m = D.middle(1.9, 1.9, (0,), 0.3)
    if m:
        R.tables(D, [m[:2]], n=4, tint=look["accent"], wood=look["wood"])
    D.wall("bench_wood", "any", front=0.7, tint=look["wood"], step=0.3)
    _sets.plant(D, 1)
    D.lamp("flush_dome", spacing=3.0)
    D.curtains("roller")
    R.ends(D)


def study_room(D, look):
    for _ in range(1 + int(D.r.area // 14)):
        m = D.middle(1.9, 1.9, (0,), 0.3)
        if not m:
            break
        R.tables(D, [m[:2]], n=4, tint=look["accent2"], wood=look["wood"])
    D.wall("whiteboard", "any", front=0, step=0.3), D.wall("bookcase_wide", "any", front=0.5, tint=look["wood"], step=0.3), D.wall("clock_wall", "any", front=0, step=0.3)
    D.lamp("troffer", spacing=3.0)
    D.curtains("roller")
    R.ends(D)


def laundry(D, look):
    _sets.laundry(D, 3 if D.r.area < 14 else 6 if D.r.area < 40 else 9)


def shared_kitchen(D, look):
    _sets.shared_kitchen(D)


def games_room(D, look):
    m = D.middle(3.4, 2.6, (0, 90), 0.5)
    if m:
        D.spot("generic_pool", m[0], m[1], m[2] if len(m) > 2 else 0, tint="#2E6E5E")
    lounge(D, look)


FURNISH = {"corridor": corridor, "lift hall": lift_hall, "stair hall": stair_hall, "washroom": washroom, "lounge": lounge, "study room": study_room,
           "laundry": laundry, "shared kitchen": shared_kitchen, "games room": games_room, "basins": basins, "powder room": washroom, "bay": bay, "mail room": mail_room}
