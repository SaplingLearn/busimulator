"""What rooms are used for, and how each is furnished: ways and halls, offices, wash rooms here; teaching and studios in learn.py,
workshops and garages in work.py, shops and stages in trade.py. All of it is typical and invented."""
import math

from . import eat, learn, trade, work  # noqa: F401  (they register their uses)
from .tools import USES, along, any_of, around, basics, corner, lights, lounge, seats_along, settle, sides, stand, tables, use, wall_things


@use("shaft", none=True)
def shaft(P, D, c):
    pass


# ---- ways and halls ---------------------------------------------------------------------------------

@use("stair", cat="stair", name="stair")
def stair(P, D, c):
    lights(P, D, c, most=3)
    D.wall("auto_exting", "any", front=0, step=0.3)
    D.wall("switch", "any", front=0, step=0.3)
    for _ in range(1 if D.r.area < 14 else 2):
        D.wall("auto_print", "any", D.walls(blank=True), front=0, step=0.3, tint=any_of(D, "pots"), tint2=any_of(D, "paints"))


@use("corridor", cat="way", way=True, h=3.0, name="corridor")
def corridor(P, D, c, lockers=False, things=("auto_pins", "auto_print", "auto_photo_row"), benches=True):
    lights(P, D, c, most=40)
    r = D.r
    u0, v0, u1, v1 = r.rect
    wide = min(u1 - u0, v1 - v0)
    ls = [e for e in range(len(r.ring)) if r.edge(e)[2] > 2.6]
    n = max(2, int(r.area / 8))
    if lockers and wide > 2.0:
        for e in ls[:2]:
            along(D, "auto_lockers", e, front=1.3, most=int(r.edge(e)[2] / 3.2), tint=any_of(D, "paints"))
    if benches and wide > 2.1:
        for k, e in enumerate(ls[:4]):
            for i in range(max(1, int(r.edge(e)[2] / 9))):
                D.wall("auto_bench", r.edge(e)[2] * (i + 0.35 + 0.3 * (k % 2)) / max(1, int(r.edge(e)[2] / 9)), e, front=1.35, tint=any_of(D, "woods"))
    wall_things(P, D, c, things + ("auto_board_small",) if n > 6 else things, min(18, n), walls=ls)
    D.wall("auto_exting", "any", ls, front=0, step=0.4)
    D.wall("auto_hose", "any", ls, front=0, step=0.4)
    D.wall("auto_clock", "any", ls, front=0, step=0.5)
    if wide > 2.2:
        for _ in range(2):
            corner(D, "auto_plant", any_of(D, "pots"))
        D.wall("auto_bins", "any", ls, front=1.2, step=0.5)


@use("lobby", cat="hall", way=True, name="lobby")
def lobby(P, D, c, desk=True, art=(), seats=99, cafe=False):
    r = D.r
    lights(P, D, c)
    entry = next((x for x in D.doors if x[3].kind == "entry"), None)
    if desk and r.area > 26:
        far = entry[0] if entry else 0
        for e in D.walls(blank=True, far=far):
            L = r.edge(e)[2]
            if e == far or L < 4.4 or D.deep(e) < 4:
                continue
            for t in sorted((L * k / 12 for k in range(2, 11)), key=lambda t: abs(t - L / 2)):
                p = stand(D, "auto_reception", e, t, 1.45, tint=any_of(D, "paints"))
                if p:
                    D.at(p, "auto_chair", -0.55, -0.78, 0, tint=any_of(D, "seats"))
                    D.wall("auto_slat_wall" if "auto_slat_wall" in D.I.kit.parts else "auto_print", t, e, front=0, tint=any_of(D, "woods"), tint2=any_of(D, "pots"))
                    break
            else:
                continue
            break
    for a in art:
        for part in [a] if isinstance(a, str) else a:
            q = D.middle(1.6, 1.6, margin=0.5)
            if q:
                D.spot("auto_plinth" if part != "auto_art_tall" else part, *q[:2], 0)
                if part != "auto_art_tall":
                    D.spot(part, *q[:2], 20, y=D.box("auto_plinth")[3], force=True)
    if cafe:
        tables(P, D, c, "auto_table_round", "auto_woodchair", (2.3, 2.3), most=8, tint=any_of(D, "woods"), seat=any_of(D, "seats"))
    n = 0

    def group(u, v, i, j):
        nonlocal n
        if n < seats:
            n += settle(P, D, c, u, v, 0 if (i + j) % 2 else 90, big=(i + j) % 3 != 1)
        return True
    if r.area > 34:
        D.field(4.6, 4.4, group, most=12)
    for e in range(len(r.ring)):
        D.wall("auto_bench", "mid", e, front=1.1, tint=any_of(D, "woods"))
    for _ in range(min(6, 1 + int(r.area / 40))):
        corner(D, "auto_tree", any_of(D, "pots"))
    D.wall("auto_tv", "any", D.walls(blank=True), front=0, step=0.4)
    wall_things(P, D, c, ("auto_pins", "auto_photo_row", "auto_print"), min(7, 2 + int(r.area / 40)))
    D.wall("auto_bins", "corner", front=0.6)
    basics(P, D, c, exting=True, bin_=False)


@use("commons", cat="hall", way=True, name="commons")
def commons(P, D, c, work=0.5):
    """An open hall people sit and work in; one walks through it to the rooms round it."""
    r = D.r
    lights(P, D, c)
    u0, v0, u1, v1 = r.rect
    cloth, wood = any_of(D, "seats"), any_of(D, "woods")

    def group(u, v, i, j):
        k = (i * 2 + j * 3) % 5
        if k in (0, 3):
            return settle(P, D, c, u, v, 90 * (i % 2), big=k == 0)
        if k == 1:
            for s in (0, 0.7, -0.7, 1.3, -1.3):
                t = D.spot("auto_table_long", u + s, v, 0 if u1 - u0 > v1 - v0 else 90, tint=wood) or D.spot("auto_table_long", u, v + s, 0 if u1 - u0 > v1 - v0 else 90, tint=wood)
                if t:
                    around(D, t, "auto_shell", None, cloth, True, pitch=0.75)
                    return True
        t = None
        for d in (-1.0, 1.0):
            t = D.spot("auto_table_round", u + d, v + d * 0.35, 0, tint=wood)
            around(D, t, "auto_woodchair", 3, wood)
        return bool(t)
    D.field(4.6, 4.2, group, most=30)
    for _ in range(min(6, 1 + int(r.area / 45))):
        corner(D, "auto_tree", any_of(D, "pots"))
    for e in sides(D)[0][:3]:
        D.wall("auto_books_low", "any", e, front=0.9, tint=wood, step=0.4)
        D.wall("auto_vending", "corner", e, front=0.9, tint=any_of(D, "paints"))
        if D.rng.random() < 0.5:
            break
    wall_things(P, D, c, ("auto_pins", "auto_tv", "auto_photo_row", "auto_print"), min(8, 2 + int(r.area / 40)))
    D.wall("auto_bins", "corner", front=0.6)
    basics(P, D, c, exting=True, bin_=False)


# ---- offices ------------------------------------------------------------------------------------------

@use("office", h=2.9, glimpse=1.1, name="office")
def office(P, D, c, places=None):
    """Two to four desks with their backs to the wall or to one another."""
    r = D.r
    lights(P, D, c)
    wood, cloth = any_of(D, "woods"), any_of(D, "seats")
    u0, v0, u1, v1 = r.rect
    W, H = u1 - u0, v1 - v0
    n = places or max(1, min(6, int(r.area / 8)))
    done = 0
    blank, lit = sides(D)
    light = lit[0] if lit else None
    if r.area < 13.5:                                 # one person, the desk across the room
        e = next((x for x in blank if D.deep(x) > 2.6), blank[0] if blank else 0)
        for t in (r.edge(e)[2] * k / 10 for k in (5, 6, 4, 7, 3)):
            p = stand(D, "auto_desk_l" if D.deep(e) > 3.3 and r.edge(e)[2] > 2.8 else "auto_desk", e, t, 1.75, 180, tint=wood)
            if p:
                D.at(p, "auto_chair", -0.1, 0.72, 180, tint=cloth)
                for x in (-0.45, 0.45):
                    D.at(p, "auto_shell", x, -0.75, 0, tint=cloth)
                done = 1
                break
    if not done:
        for e in ([light] if light is not None else []) + blank:       # desks with one end to the window wall
            if done >= n:
                break
            L = r.edge(e)[2]
            k = max(1, int((L - 0.3) / 2.5))
            for i in range(k):
                if done >= n:
                    break
                t = L * (i + 0.5) / k
                p = stand(D, "auto_desk", e, t - 0.4, 0.92, 90, tint=wood)
                if p:
                    D.at(p, "auto_chair", 0, 0.7, 180 + D.rng.randint(-20, 20), tint=cloth)
                    done += 1
                    if done < n:
                        q = D.at(p, "auto_desk", 0, -0.77, 180, tint=wood)
                        if q:
                            D.at(q, "auto_chair", 0, 0.7, 180 + D.rng.randint(-20, 20), tint=cloth)
                            done += 1
                elif done == 0:
                    p = D.wall("auto_desk", t, e, front=0.8, tint=wood)
                    if p:
                        D.at(p, "auto_chair", 0, 0.7, 180, tint=cloth)
                        done += 1
    ws = [e for e in blank] or None
    D.wall("auto_binders", "corner", ws, front=0.6)
    D.wall("auto_files" if D.rng.random() < 0.5 else "auto_books", "corner", ws, front=0.6, tint=any_of(D, "paints") if D.rng.random() < 0.5 else wood)
    if r.area > 24:                                   # a large one: more desks inside, a place to talk, shelves along the walls
        pair = lambda u, v, i, j: talk(u, v, i, j) if (i + j) % 2 else desks(u, v)

        def desks(u, v):
            q = D.near_to(u, v, 1.0)
            p = q and D.spot("auto_desk", q[0] - 0.39 * (a != 0), q[1] - 0.39 * (a == 0), a, tint=wood)
            if not p:
                return False
            D.at(p, "auto_chair", 0, 0.7, 180 + D.rng.randint(-20, 20), tint=cloth)
            q = D.at(p, "auto_desk", 0, -0.77, 180, tint=wood)
            D.at(q, "auto_chair", 0, 0.7, 180 + D.rng.randint(-20, 20), tint=cloth) if q else None
            return True

        def talk(u, v, i, j):
            if r.area > 45 and (i + j) % 4 == 1:
                return settle(P, D, c, u, v, 90 * (i % 2), big=False)
            q = D.near_to(u, v, 1.0)
            t = q and D.spot("auto_table_round", *q, 0, tint=wood)
            around(D, t, "auto_shell", 3, cloth) if t else None
            return bool(t)
        a = 0 if W >= H else 90
        D.field(3.3, 3.2, pair, most=max(1, int(r.area / 16)))
        for e in blank[:3]:
            along(D, ("auto_books", "auto_files", "auto_binders", "auto_cupboard_low"), e, gap=0.35, front=0.75, most=max(1, int(r.edge(e)[2] / 2.2)), tint=lambda i: wood if i % 2 else any_of(D, "paints"))
        corner(D, "auto_plant", any_of(D, "pots"))
    elif r.area > 15:
        D.wall("auto_cupboard_low", "any", ws, front=0.6, tint=wood)
        q = D.middle(2.0, 2.0)
        if q:
            t = D.spot("auto_table_round", *q[:2], 0, tint=wood)
            around(D, t, "auto_shell", 3, cloth)
    D.wall("auto_board_small", "any", ws, front=0, step=0.4)
    D.wall("auto_coats", "any", ws, front=0, step=0.5, tint=wood)
    basics(P, D, c, prints=1, plants=1, blinds=True)


@use("open office", h=None, name="open office")
def open_office(P, D, c, desk="auto_desks", lounge_=True):
    """Rows of joined desks, a lane between them, round tables, low shelves as screens."""
    r = D.r
    lights(P, D, c)
    wood, cloth = any_of(D, "woods"), any_of(D, "seats")
    u0, v0, u1, v1 = r.rect
    b = D.box(desk)
    w, d = b[1] - b[0], b[5] - b[4]
    a = 0 if (u1 - u0) >= (v1 - v0) else 90

    def island(u, v, i, j):
        if r.area > 160 and (i * 3 + j) % 7 == 3:       # a place to talk, now and then
            if lounge_ and (i + j) % 2:
                return settle(P, D, c, u, v, a, big=False)
            t = D.spot("auto_table_meet", u, v, a, tint=wood)
            around(D, t, "auto_shell", None, cloth, pitch=0.75)
            return bool(t)
        t = D.spot(desk, u, v, a, tint=wood)
        if t:
            for x in (-w / 4, w / 4):
                for s in (1, -1):
                    D.at(t, "auto_chair", x + D.rng.uniform(-0.12, 0.12), s * (d / 2 + 0.44), (180 if s > 0 else 0) + D.rng.randint(-20, 20), tint=cloth)
        return bool(t)
    D.field(w + 1.35, d + 2.0, island, a=a)
    blank, _ = sides(D)
    for k, e in enumerate(blank[:4]):
        along(D, ("auto_binders", "auto_cupboard", "auto_books", "auto_files"), e, gap=0.9, front=0.8, most=5, tint=lambda i: any_of(D, "paints") if i % 4 in (1, 3) else wood)
    q = corner(D, "auto_copier")
    wall_things(P, D, c, ("auto_board_small", "auto_tv", "auto_pins", "auto_print"), min(8, 1 + int(r.area / 35)))
    for _ in range(min(6, 1 + int(r.area / 45))):
        corner(D, "auto_plant", any_of(D, "pots"))
    basics(P, D, c, exting=True)


@use("meeting", h=2.9, glimpse=1.8, name="meeting room")
def meeting(P, D, c):
    r = D.r
    lights(P, D, c, "auto_ring" if r.area > 20 and r.h > 2.7 and D.rng.random() < 0.5 else None)
    wood, cloth = any_of(D, "woods"), any_of(D, "seats")
    u0, v0, u1, v1 = r.rect
    W, H = u1 - u0, v1 - v0
    a = 0 if W >= H else 90
    L, S = max(W, H), min(W, H)
    part = "auto_table_long" if L > 6 and S > 3.3 else "auto_table_meet" if L > 4.1 and S > 2.9 else "auto_table_small"
    q = D.middle(D.box(part)[1] * 2, D.box(part)[5] * 2, (a,), 0.55) or D.middle(D.box("auto_table_small")[1] * 2, 0.8, (a, a + 90), 0.35)
    if q:
        t = D.spot(part, *q, tint=wood) or D.spot("auto_table_small", *q, tint=wood)
        around(D, t, "auto_chair" if r.area > 16 else "auto_shell", None, cloth, True, pitch=0.7)
    blank, _ = sides(D)
    ends = sorted(blank, key=lambda e: r.edge(e)[2])
    D.wall("auto_tv", "mid", ends, front=0)
    D.wall("auto_board_small", "mid", ends[::-1], front=0)
    D.wall("auto_cupboard_low", "corner", blank, front=0.6, tint=wood)
    if r.area > 34:                                   # room beside the table: a sofa corner, chairs along the walls
        for u, v in ((u0 + 2, v0 + 2), (u1 - 2, v1 - 2), (u1 - 2, v0 + 2), (u0 + 2, v1 - 2))[:1 + int(r.area / 60)]:
            settle(P, D, c, u, v, a, big=False)
        for e in blank[:2]:
            seats_along(D, "auto_shell", e, most=int(r.edge(e)[2] / 2), tint=cloth)
        wall_things(P, D, c, ("auto_board_small", "auto_painting"), 2)
    basics(P, D, c, prints=1, plants=1)


@use("pantry", cat="office", h=2.9, floor="auto_floor_college", name="tea kitchen")
def pantry(P, D, c):
    r = D.r
    lights(P, D, c, "auto_dome", 2.6, 2.6, any_of(D, "pots"))
    D.wall("auto_pantry", "corner", sides(D)[0] or None, front=0.9, tint=any_of(D, "paints"), tint2=any_of(D, "woods"))
    tables(P, D, c, "auto_table_round", "auto_woodchair", (2.2, 2.2), most=max(6, int(r.area / 8)), n=3)
    if r.area > 45:
        settle(P, D, c, (r.rect[0] + r.rect[2]) / 2, (r.rect[1] + r.rect[3]) / 2)
    D.wall("auto_cooler", "corner", gap=0.2, front=0.5)
    D.wall("auto_bins", "corner", gap=0.2, front=0.5)
    D.wall("auto_vending", "corner", front=0.8, tint=any_of(D, "paints")) if r.area > 24 else None
    D.wall("auto_pins", "any", D.walls(blank=True), front=0, tint=any_of(D, "woods"))
    basics(P, D, c, prints=1, plants=1, bin_=False)


@use("lounge", cat="office", h=None, glimpse=1.8, name="lounge")
def lounge_room(P, D, c):
    r = D.r
    lights(P, D, c, "auto_dome", 3.4, 3.4, any_of(D, "pots"))
    wood = any_of(D, "woods")

    def group(u, v, i, j):
        if (i * 2 + j) % 3 != 1:
            return settle(P, D, c, u, v, 90 * ((i + j) % 2), (i + j) % 2 == 0)
        n = 0
        for s in (-1.05, 1.05):
            t = D.spot("auto_table_round", u + s, v + s * 0.4, 0, tint=wood)
            around(D, t, "auto_woodchair", 3, wood)
            n += bool(t)
        return n > 0
    if not D.field(4.3, 4.1, group, most=24):             # too narrow for a group: armchairs in a row, a table between
        for e in sides(D)[0][:2]:
            seat = any_of(D, "seats")
            if along(D, ("auto_armchair", "auto_table_low", "auto_armchair"), e, gap=0.12, front=0.7, most=9, tint=lambda k: wood if k % 3 == 1 else seat):
                break
    for e in sides(D)[0][:2]:
        along(D, "auto_books_low", e, front=0.8, most=3, tint=any_of(D, "woods"))
    wall_things(P, D, c, ("auto_print", "auto_photo_row", "auto_tv"), 4)
    basics(P, D, c, plants=2)


@use("copy", cat="office", h=2.9, name="copy room")
def copy(P, D, c):
    lights(P, D, c)
    blank = sides(D)[0] or [0]
    D.wall("auto_copier", "corner", blank, front=0.8, gap=0.05)
    for e in blank[:3]:
        along(D, ("auto_binders", "auto_cupboard", "auto_rack"), e, front=0.8, most=3, tint=any_of(D, "paints"))
    corner(D, "auto_boxes")
    if D.r.area > 18:
        D.field(3.4, 3.0, lambda u, v, i, j: bool(D.spot(("auto_table_bench", "auto_cupboard_low", "auto_copier")[(i + j) % 3], u, v, 0, tint=any_of(D, "woods"))), most=8)
    D.wall("auto_pins", "any", front=0, tint=any_of(D, "woods"))
    basics(P, D, c, clock=False)


@use("booths", cat="office", h=2.9, name="quiet booths")
def booths(P, D, c):
    """A few cabins for one person each, and sofas."""
    lights(P, D, c)
    for e in sides(D)[0][:2]:
        along(D, "auto_booth", e, front=0.9, tint=any_of(D, "paints"), tint2=any_of(D, "seats"))
    q = D.middle(2.4, 2.4)
    if q:
        lounge(P, D, c, *q[:2], big=False)
    basics(P, D, c, plants=1)


@use("store", cat="store", h=None, name="store", last=True, door="door", lamps="always")
def store(P, D, c):
    r = D.r
    lights(P, D, c, most=12)
    for e in sorted(range(len(r.ring)), key=lambda e: -r.edge(e)[2])[:6]:
        along(D, "auto_rack", e, front=0.8, most=9)
    u0, v0, u1, v1 = r.rect
    a = 0 if u1 - u0 > v1 - v0 else 90
    D.field(1.5, 2.2, lambda u, v, i, j: bool(D.spot("auto_rack", u, v, a) if (i * 5 + j) % 9 else D.spot("auto_boxes", u, v, a + 10)), a=a, most=40)
    corner(D, "auto_ladder")
    corner(D, "auto_boxes")
    corner(D, "auto_trolley", any_of(D, "woods"))
    basics(P, D, c, clock=False, blinds=False, bin_=False)


# ---- wash rooms ----------------------------------------------------------------------------------------

@use("wash", cat="wash", h=2.7, name="wash room", last=True, lamps="always")
def wash(P, D, c, urinals=None, showers=0):
    """Stalls along the longest free wall, basins with a mirror opposite or beside them."""
    r = D.r
    lights(P, D, c, most=14)
    paint = any_of(D, "paints")
    es = sorted((e for e in range(len(r.ring)) if r.edge(e)[2] > 0.95), key=lambda e: -r.edge(e)[2])
    urinals = (sum(map(ord, c.name)) % 2 == 0) if urinals is None else urinals
    if r.area < 5.5 or min(r.rect[2] - r.rect[0], r.rect[3] - r.rect[1]) < 2.3:            # one room for one person
        D.wall("auto_wc", "corner", es, front=0.5) or D.wall("auto_wc", "any", es, front=0.45)
        D.wall("auto_basin", "corner", es, front=0.5) or D.wall("auto_basin", "any", es, front=0.4)
        D.wall("auto_towels", "any", es, front=0)
        D.wall("switch", "any", front=0)
        return
    free = lambda e: r.edge(e)[2] - sum(t1 - t0 + 0.3 for k, t0, t1, _ in D.doors if k == e)
    rows = 0
    for e in sorted(es, key=lambda e: (-(D.deep(e) > 2.9), -free(e))):
        got = along(D, "auto_stall", e, gap=-0.02, front=0.75, most=8 if r.area > 30 else 5, tint=paint)
        if got:
            t = got[0]["behind"][1]
            if t > 0.75:                                # the row does not begin at the room's wall
                D.wall("auto_stall_wall", t - 0.475, e, front=0, tint=paint, step=0.02)
            rows += len(got)
        if rows >= (2 if r.area < 30 else 6):
            break
    for e in es[::-1] if r.area < 12 else es:
        if D.wall("auto_basins", "mid", e, front=0.7, tint=any_of(D, "paints")):
            if r.area < 34 or r.area > 34 and D.rng.random() < 0.3:
                break
    else:
        D.wall("auto_basin", "any", es, front=0.5)
    if urinals and r.area > 11:
        D.wall("auto_urinals", "mid", es, front=0.6, tint=paint)
    for _ in range(showers):
        D.wall("auto_shower", "corner", es, front=0.6, tint=paint)
    D.wall("auto_towels", "any", es, front=0.3)
    corner(D, "auto_bin", P.look["metal"])
    D.wall("switch", "any", front=0, step=0.3)


@use("change", cat="wash", h=2.8, name="changing room", last=True, lamps="always")
def change(P, D, c):
    r = D.r
    lights(P, D, c)
    es = sorted(range(len(r.ring)), key=lambda e: -r.edge(e)[2])
    n = 0
    for e in es:
        n += len(along(D, "auto_shower", e, gap=0.0, front=0.5, most=4 - n, tint=any_of(D, "paints"))) if n < 2 and D.deep(e) > 2.6 else 0
    for e in es:
        along(D, "auto_lockers", e, front=0.85, most=6, tint=any_of(D, "paints"))
    D.field(2.0, 2.0, lambda u, v, i, j: bool(D.spot("auto_bench", u, v, 0, tint=any_of(D, "woods"))), most=4)
    D.wall("auto_basins", "any", es, front=0.6, tint=any_of(D, "paints"))
    D.wall("switch", "any", front=0, step=0.3)
