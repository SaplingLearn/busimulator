"""Shops at the sidewalk, places to eat, exercise, make music and watch a stage. Goods without names, signs without words."""
import math

from .._builder import rot_of
from .tools import along, any_of, around, basics, corner, lights, lounge, nearby, settle, sides, stand, tables, teaching_wall, use, wall_things


def street_side(D):
    """The wall people come in by: that with an entry, else the one with shop windows."""
    r = D.r
    for e, t0, t1, o in D.doors:
        if o.kind == "entry":
            return e
    best = {}
    for e, t0, t1, y0, y1, o in D.outer:
        best[e] = best.get(e, 0) + (t1 - t0) * (2 if y0 < 1.0 else 1)
    return max(best, key=best.get) if best else 0


def opposite(D, e):
    n = D.r.edge(e)[4]
    es = [(-(D.r.edge(k)[4][0] * n[0] + D.r.edge(k)[4][1] * n[1]), D.r.edge(k)[2], k) for k in range(len(D.r.ring))]
    es = [x for x in es if x[0] > 0.7]
    return max(es, key=lambda x: x[1])[2] if es else e


def counter_at(P, D, c, e, share=0.5, n=1, part="auto_counter", back=1.25, shelf="auto_shelf_goods", till=True, tint=None, tint2=None):
    """A counter in front of wall e, room to stand behind it, shelves on the wall."""
    L = D.r.edge(e)[2]
    b = D.box(part)
    w = b[1] - b[0]
    out = []
    tint, tint2 = tint or any_of(D, "woods"), tint2 or any_of(D, "paints")
    for k in sorted(range(0, 21), key=lambda k: abs(k / 20 - share)):
        t = w * n / 2 + 0.1 + (L - w * n - 0.2) * k / 20
        if L < w * n + 0.9:
            continue
        ps = []
        for i in range(n):
            p = stand(D, part, e, t + (i - (n - 1) / 2) * w, back + b[5] - 0.1, tint=tint, tint2=tint2)
            if not p:
                break
            ps.append(p)
        if len(ps) == n:
            out = ps
            break
        for p in ps:
            D.drop(p)
    if out:
        if till:
            D.on(out[0], "auto_till", 0.35, 0.0, 180, top=b[3])
        if shelf:
            along(D, shelf, e, gap=0.02, front=0.5, most=max(1, round(w * n / 1.2)), lo=max(0.0, out[-1]["behind"][1] - w / 2 if "behind" in out[-1] else t - w * n / 2), tint=tint)
    return out


def windows_dressed(P, D, c, part="auto_window_stage", tint=None):
    """Something to look at behind every shop window."""
    n = 0
    for e, t0, t1, y0, y1, o in D.outer:
        if y0 < 0.95 and t1 - t0 > 1.5 and n < 10:
            k = max(1, int((t1 - t0) / 2.6))
            for i in range(k):
                p = stand(D, part, e, t0 + (t1 - t0) * (i + 0.5) / k, 0.62, tint=tint or any_of(D, "woods"), tint2=any_of(D, "seats"))
                n += bool(p)


def shop(P, D, c, wall=("auto_shelf_goods",), mid=("auto_gondola",), pitch=(2.8, 2.4), counter=1, shelf="auto_shelf_goods", stage="auto_window_stage", tint=None, hang=None, most=40, a=None, gap=0.05, laid=None, chairs=None):
    """The plan of most shops: things to see in the windows, the counter at a side, shelves round the walls, islands between."""
    r = D.r
    lights(P, D, c)
    e0 = street_side(D)
    back = opposite(D, e0)
    wood = tint or any_of(D, "woods")
    if stage:
        windows_dressed(P, D, c, stage)
    side = sorted((e for e in range(len(r.ring)) if e not in (e0, back) and r.edge(e)[2] > 3), key=lambda e: -D.deep(e))
    where = back if D.rng.random() < 0.45 or not side else side[0]
    if counter:
        counter_at(P, D, c, where, 0.5 if where == back else 0.4, counter, shelf=shelf, tint=wood)
    for e in range(len(r.ring)):
        if r.edge(e)[2] > 1.3 and e != e0:
            along(D, wall, e, gap=gap, front=0.95, most=26, tint=lambda i: wood if i % 2 == 0 else any_of(D, "paints"), tint2=lambda i: any_of(D, "seats"))
    if mid:
        u0, v0, u1, v1 = r.rect
        a = (0 if u1 - u0 > v1 - v0 else 90) if a is None else a

        def one(u, v, i, j):
            part = mid[(i + j * 2) % len(mid)]
            p = D.spot(part, u, v, a, tint=lambda_tint(D, part, wood), tint2=any_of(D, "seats"))
            if p and part.startswith("auto_table_") and part != "auto_table_goods":       # a bare table: things to try on it, chairs beside it
                for z, turn in ((0.18, 0), (-0.18, 180)) if laid == "auto_laid_phones" else ((0, 0),):
                    D.on(p, laid, 0, z, turn, top=0.742, tint=wood) if laid else None
                around(D, p, chairs, None, any_of(D, "seats"), laid="none") if chairs else None
            return bool(p)
        D.field(*pitch, one, a=a, most=most)
    if hang:
        wall_things(P, D, c, hang, 6)
    basics(P, D, c, exting=True, prints=1, plants=1, blinds=False)


def lambda_tint(D, part, wood):
    return any_of(D, "seats") if part in ("auto_figurine", "auto_rail_clothes") else any_of(D, "pots") if part in ("auto_bicycle",) else wood


S = dict(cat="sale", h=None, lamps="always")


@use("grocer", name="grocer's shop", **S)
def grocer(P, D, c):
    shop(P, D, c, ("auto_shelf_goods", "auto_shelf_goods", "auto_fridge"), ("auto_gondola", "auto_stand_fruit", "auto_gondola"), (2.6, 2.3), 2, stage="auto_stand_fruit")


@use("clothes", name="clothes shop", **S)
def clothes(P, D, c):
    shop(P, D, c, ("auto_rail_clothes", "auto_shelf", "auto_mirror"), ("auto_rail_clothes", "auto_table_goods", "auto_figurine", "auto_rail_clothes"), (2.5, 2.2), 1, shelf="auto_shelf", stage="auto_figurine", gap=0.35)


@use("records", name="record shop", **S)
def records(P, D, c):
    shop(P, D, c, ("auto_bin_records", "auto_shelf"), ("auto_bin_records",), (1.6, 2.5), 1, shelf="auto_shelf", hang=("auto_print", "auto_photo_row"), most=90)


@use("books", name="book shop", **S)
def books(P, D, c):
    shop(P, D, c, ("auto_books",), ("auto_table_goods", "auto_books_low", "auto_show"), (2.8, 2.4), 1, shelf="auto_books", gap=0.0)


@use("bikes", name="bicycle shop", **S)
def bikes(P, D, c):
    """Bicycles in rows and on the wall, a repair stand by the bench."""
    r = D.r
    lights(P, D, c)
    e0 = street_side(D)
    back = opposite(D, e0)
    counter_at(P, D, c, back, 0.3, 1)
    p = D.wall("auto_tools", "corner", [e for e in range(len(r.ring)) if e != e0], front=0)
    if p:
        t = D.wall("auto_table_bench", p["behind"][1], p["behind"][0], front=0.8, tint=any_of(D, "woods"))
        D.at(p, "auto_bike_stand", 0.2, 2.1)
    for e in range(len(r.ring)):
        if e != e0 and r.edge(e)[2] > 2.2:
            along(D, ("auto_shelf_goods", "auto_shelf"), e, gap=0.3, front=0.9, most=8, tint=any_of(D, "woods"))
    u0, v0, u1, v1 = r.rect
    a = 0 if u1 - u0 > v1 - v0 else 90
    D.field(0.75 if r.area < 90 else 0.85, 2.7, lambda u, v, i, j: bool(D.spot("auto_bicycle", u, v, a + 72, tint=any_of(D, "pots"))), a=a, most=70)
    basics(P, D, c, exting=True, prints=2, blinds=False)


@use("optician", name="optician's shop", **S)
def optician(P, D, c):
    shop(P, D, c, ("auto_shelf_frames",), ("auto_show", "auto_table_small"), (3.0, 2.8), 1, shelf=None, stage="auto_window_stage", hang=("auto_print",), laid="auto_laid_mirror", chairs="auto_shell")
    corner(D, "auto_scope", any_of(D, "seats"), gap=0.5)


@use("plants", name="plant shop", **S)
def plants(P, D, c):
    shop(P, D, c, ("auto_shelf_pots", "auto_shelf_pots", "auto_shelf"), ("auto_bench_plants", "auto_tree", "auto_bench_plants", "auto_plant"), (2.6, 2.1), 1, stage="auto_bench_plants")
    for _ in range(8):
        corner(D, "auto_plant" if D.rng.random() < 0.6 else "auto_tree", any_of(D, "pots"))


@use("furniture", name="furniture shop", **S)
def furniture(P, D, c):
    """Small rooms put up as at home: sofas, tables with chairs, shelves."""
    r = D.r
    lights(P, D, c)
    e0 = street_side(D)
    counter_at(P, D, c, opposite(D, e0), 0.75, 1)

    def one(u, v, i, j):
        k = (i + j * 2) % 3
        if k == 0:
            return bool(D.clear(u, v, 1.4) and lounge(P, D, c, u, v, 90 * ((i + j) % 2), True))
        t = D.spot(("auto_table_meet", "auto_table_small")[k - 1], u, v, 0, tint=any_of(D, "woods"))
        around(D, t, "auto_woodchair" if k == 1 else "auto_shell", 4 // 2, any_of(D, "seats"))
        return bool(t)
    D.field(4.3, 3.9, one, most=20)
    for e in range(len(r.ring)):
        if e != e0:
            along(D, ("auto_books_low", "auto_cupboard_low", "auto_books", "auto_rug_roll"), e, gap=0.5, front=0.9, most=6, tint=lambda i: any_of(D, "woods"))
    wall_things(P, D, c, ("auto_print", "auto_painting"), 5)
    basics(P, D, c, plants=3, exting=True, blinds=False)


@use("instruments", name="music shop", **S)
def instruments(P, D, c):
    r = D.r
    shop(P, D, c, ("auto_piano", "auto_amp", "auto_shelf"), ("auto_drums", "auto_piano", "auto_show", "auto_flightcase"), (2.9, 2.7), 1, shelf="auto_shelf", stage="auto_drums", most=10, gap=0.4)
    for e in range(len(r.ring)):
        for y in (1.25,) if r.h < 3.6 else (1.25, 2.4):
            along(D, "auto_guitar_wall", e, gap=0.12, front=0, most=14, y=y, tint=lambda i: any_of(D, "woods") if i % 3 else any_of(D, "pots"))


@use("cloth", name="cloth and yarn shop", **S)
def cloth(P, D, c):
    shop(P, D, c, ("auto_rug_roll", "auto_shelf_goods"), ("auto_table_cutting", "auto_table_goods", "auto_figurine"), (3.1, 2.6), 1, stage="auto_figurine")


@use("artshop", name="art supplies shop", **S)
def artshop(P, D, c):
    shop(P, D, c, ("auto_shelf_goods", "auto_drawers_flat", "auto_rack_canvas"), ("auto_gondola", "auto_easel", "auto_gondola"), (2.7, 2.3), 1, stage="auto_easel")


@use("phones", name="electronics shop", **S)
def phones(P, D, c):
    shop(P, D, c, ("auto_shelf_goods", "auto_tv"), ("auto_show", "auto_table_small"), (2.6, 2.4), 1, hang=("auto_tv", "auto_print"), laid="auto_laid_phones")


@use("barber", name="barber's shop", **S)
def barber(P, D, c):
    """Chairs before mirrors along one wall, people waiting along the other."""
    r = D.r
    lights(P, D, c)
    e0 = street_side(D)
    es = sorted((e for e in range(len(r.ring)) if e != e0), key=lambda e: -r.edge(e)[2])
    both = min(r.rect[2] - r.rect[0], r.rect[3] - r.rect[1]) > 6 and len(es) > 2
    for e in es[:2 if both else 1]:
        n, m = 0, int((r.edge(e)[2] - 0.6) / 1.75)
        for i in range(m):
            t = 1.1 + 1.75 * i
            if (e == es[0] or i < m - 2) and D.wall("auto_mirror_bulbs", t, e, front=0):
                n += bool(stand(D, "auto_chair_barber", e, t, 1.35, 180, tint=any_of(D, "seats")))
            if n > 7:
                break
    if len(es) > 1:
        along(D, "auto_shell", es[1], gap=0.1, front=0.5, most=7, tint=any_of(D, "seats"))
    counter_at(P, D, c, es[-1], 0.6, 1)
    D.wall("auto_basins", "any", es[1:], front=0.7, tint=any_of(D, "paints"))
    corner(D, "auto_coats", any_of(D, "woods"))
    basics(P, D, c, prints=3, plants=2, exting=True, blinds=False)


@use("cafe", name="cafe", **{**S, "way": False})
def cafe(P, D, c, counter=2, chair="auto_woodchair", kitchen_=True, booths=True):
    r = D.r
    lights(P, D, c, "auto_dome", 2.6, 2.6, any_of(D, "pots"), most=40)
    e0 = street_side(D)
    back = opposite(D, e0)
    wood, seat = any_of(D, "woods"), any_of(D, "seats")
    got = counter_at(P, D, c, back, 0.3, counter, shelf=None, back=1.5, tint=wood)
    for t in got[1:]:
        D.on(t, "auto_till", 0.2, 0, 180, top=1.0)
    for part in ("auto_sink", "auto_fridge", "auto_shelf_goods"):
        D.wall(part, "any", back, front=0.7, tint=any_of(D, "paints"))
    if booths:
        for e in sorted((e for e in range(len(r.ring)) if e not in (e0, back)), key=lambda e: -r.edge(e)[2])[:1]:
            along(D, "auto_booth", e, gap=0.05, front=0.8, most=6, tint=wood, tint2=seat) if "auto_booth" in D.I.kit.parts and D.rng.random() < 0.6 else None
    n = [0]

    def one(u, v, i, j):
        n[0] += 1
        t = D.spot("auto_table_round" if (i + j) % 3 else "auto_table_small", u, v, 90 * (i % 2), tint=wood)
        around(D, t, chair, 2 if (i + j) % 3 == 0 else 3, wood if chair == "auto_woodchair" else seat)
        return bool(t)
    D.field(2.35, 2.35, one, most=40)
    along(D, "auto_stool_high", e0, gap=0.35, front=0.3, most=5, tint=seat)
    for _ in range(3):
        corner(D, "auto_plant", any_of(D, "pots"))
    wall_things(P, D, c, ("auto_print", "auto_photo_row", "auto_shelf"), 5)
    basics(P, D, c, exting=True, blinds=False)


@use("restaurant", name="restaurant", **S)
def restaurant(P, D, c):
    """Tables laid in rows, a bar with stools."""
    r = D.r
    lights(P, D, c, "auto_dome", 2.8, 2.6, any_of(D, "pots"), most=44)
    e0 = street_side(D)
    back = opposite(D, e0)
    wood, seat = any_of(D, "woods"), any_of(D, "seats")
    side = max((e for e in range(len(r.ring)) if e != e0), key=lambda e: r.edge(e)[2])
    bar = counter_at(P, D, c, side, 0.3, 3, shelf="auto_shelf_goods", tint=wood)
    for p in bar:
        for x in (-0.55, 0.15):
            D.at(p, "auto_stool_high", x, 0.68, 180, tint=seat)
    tables(P, D, c, "auto_table_small", "auto_woodchair", (2.5, 2.3), most=44, tint=wood, seat=wood, n=2)
    for _ in range(4):
        corner(D, "auto_tree" if r.area > 80 else "auto_plant", any_of(D, "pots"))
    wall_things(P, D, c, ("auto_painting", "auto_print", "auto_photo_row"), 6)
    basics(P, D, c, exting=True, blinds=False)


@use("kitchen", cat="kitchen", h=3.0, door="steel", lamps="always", name="kitchen", last=True)
def kitchen(P, D, c, teach=False):
    r = D.r
    lights(P, D, c)
    es = sorted(range(len(r.ring)), key=lambda e: -r.edge(e)[2])
    for k, e in enumerate(es[:4]):
        along(D, (("auto_range", "auto_oven_tall", "auto_range"), ("auto_sink", "auto_fridges", "auto_steel_table"), ("auto_rack", "auto_fridges"), ("auto_sink",))[k], e, gap=0.06, front=0.85, most=7)
    if r.h > 2.9:
        for p in [p for p in D.placed if p["part"] == "auto_range"][:4]:
            a = math.radians(p["rot"])
            u, v = p["u"] + math.sin(a) * 0.62, p["v"] - math.cos(a) * 0.62
            if all(r.holds((u + x, v + y)) for x in (-1.25, 1.25) for y in (-0.62, 0.62)) or p["rot"] % 180 and all(r.holds((u + y, v + x)) for x in (-1.25, 1.25) for y in (-0.62, 0.62)):
                D.I._place(r, "auto_hood", u, v, r.y + r.h, p["rot"], None, None, False, "ceiling")
    a = 0 if r.rect[2] - r.rect[0] >= r.rect[3] - r.rect[1] else 90        # islands with lanes all round
    D.field(2.9, 2.0, lambda u, v, i, j: bool(D.spot("auto_steel_table", u, v, a)), box=D.box_of(1.5), a=a, most=24)
    D.wall("auto_exting", "any", front=0)
    D.wall("auto_clock", "any", front=0)
    D.wall("switch", "any", front=0)


@use("dining", cat="hall", h=None, door="double", glimpse=0, name="dining room")
def dining(P, D, c, part="auto_table_meet"):
    lights(P, D, c, "auto_dome", 2.8, 2.8, any_of(D, "pots"), most=44)
    wood = any_of(D, "woods")
    tables(P, D, c, part, "auto_woodchair", (3.7, 2.9) if part == "auto_table_meet" else (2.5, 2.4), tint=wood, seat=wood)
    for e in sides(D)[0][:3]:
        D.wall("auto_cupboard_low", "any", e, front=0.9, tint=wood, step=0.4)
    for _ in range(4):
        corner(D, "auto_tree", any_of(D, "pots"))
    wall_things(P, D, c, ("auto_painting", "auto_print"), 5)
    basics(P, D, c, exting=True)


# ---- to exercise -----------------------------------------------------------------------------------------

@use("gym", cat="sale", h=None, floor="rubber_black", door="glass", glimpse=2.4, name="fitness room", lamps="always")
def gym(P, D, c):
    r = D.r
    lights(P, D, c, "auto_line", 3.6, 3.0)
    u0, v0, u1, v1 = r.rect
    a = 0 if u1 - u0 > v1 - v0 else 90
    hue = any_of(D, "pots")
    parts = ("treadmill", "rower", "treadmill", "bench_press", "auto_mat")
    row = max(1, int(((v1 - v0) if a == 0 else (u1 - u0)) / 2.9))

    def one(u, v, i, j):
        part = parts[(j * 2 + (i // 4)) % 5]
        return bool(D.spot(part, u, v, a, tint=hue, tint2=P.look["metal"]))
    D.field(2.3, 2.9, one, a=a, most=46)
    for e in sides(D)[0][:3]:
        along(D, "auto_mirror", e, gap=0.1, front=0, most=6)
    D.wall("auto_tv", "any", front=0)
    D.wall("auto_cooler", "corner", front=0.5, gap=0.1)
    D.wall("auto_bench", "any", front=0.8, tint=any_of(D, "woods"))
    basics(P, D, c, exting=True, blinds=False, plants=1)


@use("dance", cat="studio", h=None, floor="auto_floor_ply", door="double", glimpse=0, name="movement studio")
def dance(P, D, c, mats=True, kind=None):
    """Mirrors on one wall with a barre, an even wooden floor; then mats, or barres in rows, or bags and wall bars."""
    kind = kind or D.rng.choice(("mats", "barres", "bags"))
    r = D.r
    lights(P, D, c, "auto_line", 3.6, 3.2)
    e, t, w = teaching_wall(D, 4)
    along(D, "auto_mirror", e, gap=0.0, front=0, most=8)
    for x in [x for x in range(len(r.ring)) if x != e and r.edge(x)[2] > 3][:2]:
        L = r.edge(x)[2]
        cut = [(t0, t1) for k, t0, t1, _ in D.doors if k == x]
        a, b = 0.4, min([t0 for t0, _ in cut] + [L]) - 0.4
        if b - a < 2 and cut:
            a, b = max(t1 for _, t1 in cut) + 0.4, L - 0.4
        if b - a > 1.5:
            f, _, _ = D.frame(x)
            m = D.I.mesh(r)
            for y in (0.85, 1.08):
                p, q = f(a, 0.2), f(b, 0.2)
                m.rod("oak_light", (p[0], r.y + y, p[1]), (q[0], r.y + y, q[1]), 0.022, 6, True)
    hue = any_of(D, "seats")
    long_ = 0 if r.rect[2] - r.rect[0] > r.rect[3] - r.rect[1] else 90
    if kind == "barres":
        D.field(3.6, 2.4, lambda u, v, i, j: bool(D.spot("auto_barre", u, v, long_)), most=24, a=long_)
    elif kind == "bags" and 2.75 < r.h < 5:
        def bag(u, v, i, j):
            if i % 2:
                return bool(D.spot("auto_mat", u, v, long_, tint=hue))
            y = r.y + min(r.h, 3.0)
            if not D.clear(u, v, 0.35) or any(a - 0.3 < u < c + 0.3 and b - 0.3 < v < d + 0.3 for a, b, c, d in r.ceil_voids):
                return False
            if r.h > 3.0:
                D.I.mesh(r).box("steel_dark", u - 0.012, y, v - 0.012, u + 0.012, r.y + r.h, v + 0.012, "+y-y")
            D.I._place(r, "auto_bag", u, v, y, 0, any_of(D, "seats"), None, False, "ceiling")
            D.I.solid(r, (u - 0.17, v - 0.17, u + 0.17, v + 0.17), y - r.y - 1.95, 1.9)
            return True
        D.field(2.3, 2.6, bag, most=18)
    elif mats:
        D.field(2.0, 2.7, lambda u, v, i, j: bool(D.spot("auto_mat", u, v, 0, tint=hue)), most=36)
    others = [x for x in D.walls(blank=True) if x != e]
    if kind == "bags":
        for x in others[:2]:
            along(D, "auto_wall_bars", x, gap=0.02, front=0.9, most=5, tint=any_of(D, "woods"))
    D.wall("auto_mat_rolls", "any", others or None, front=0.8, tint=any_of(D, "woods"), tint2=any_of(D, "seats"))
    D.wall("auto_balls", "any", others or None, front=0.8, tint=hue) if r.area > 50 else None
    D.wall("auto_coats", "any", others or None, front=0.4)
    corner(D, "auto_speakers") if r.area > 60 else None
    D.wall("auto_piano", "corner", front=0.8, tint=any_of(D, "woods"))
    corner(D, "auto_amp")
    corner(D, "auto_boxes") if mats else None
    D.wall("auto_bench", "corner", front=0.7, tint=any_of(D, "woods"))
    basics(P, D, c, exting=True)


# ---- music and stages ------------------------------------------------------------------------------------------

@use("practice", cat="studio", h=2.8, floor="auto_carpet_ink", glimpse=0.8, name="practice room")
def practice(P, D, c):
    """A piano or drums, a stand and a stool; a larger one has room for a band: more amplifiers, stands, chairs, a sofa, cases."""
    r = D.r
    lights(P, D, c, "auto_down", 1.8, 1.8)
    k = D.rng.randint(0, 2)
    big = r.area > 24
    D.wall("auto_piano", "any", front=0.8, tint=any_of(D, "woods")) if k != 1 or big else None
    if k or big:
        corner(D, "auto_drums", any_of(D, "pots"), gap=0.3) or corner(D, "auto_amp")
    corner(D, "auto_amp")
    q = D.middle(1.0, 1.0)
    if q and not big:
        D.spot("auto_stands", *q[:2], 180 * D.rng.randint(0, 1))
        D.spot("auto_stool", q[0] + 0.1, q[1] + 0.75, tint=any_of(D, "woods"))
    if big:
        u0, v0, u1, v1 = r.rect
        m, w = ((u0 + u1) / 2, (v0 + v1) / 2), min(u1 - u0, v1 - v0)
        D.I._place(r, "auto_rug", *m, r.y, 0 if u1 - u0 > v1 - v0 else 90, any_of(D, "seats"), any_of(D, "pots"), False, "floor")
        n = 5 if r.area < 45 else 7
        for i in range(n):
            x = 6.283 * i / n + 0.3
            R = min(1.7, w / 2 - 1.1)
            D.spot("auto_stands", m[0] + R * math.sin(x), m[1] + R * math.cos(x), math.degrees(-x) + 180)
            D.spot("auto_stool" if i % 2 else "auto_woodchair", m[0] + (R + 0.62) * math.sin(x), m[1] + (R + 0.62) * math.cos(x), math.degrees(-x) + 180, tint=any_of(D, "woods"))
        for part in ("auto_amp", "auto_flightcase", "auto_amp", "auto_chairs_stacked", "auto_speakers"):
            corner(D, part, any_of(D, "seats"), gap=0.2)
        D.wall("auto_sofa_2", "any", front=0.7, tint=any_of(D, "seats"))
        D.wall("auto_guitar_wall", "any", D.walls(blank=True), front=0.3)
    for e in range(len(r.ring)):
        along(D, "auto_baffle", e, gap=0.9, front=0, most=3 if big else 1, lo=0.4, tint=any_of(D, "seats"))
    D.wall("auto_photo_row", "any", D.walls(blank=True), front=0, tint=any_of(D, "woods")) if big else None
    D.wall("switch", "any", front=0)


@use("rehearsal", cat="studio", h=None, floor="auto_floor_ply", door="double", name="rehearsal hall")
def rehearsal(P, D, c):
    """Chairs and stands in a bow round where the conductor stands."""
    r = D.r
    lights(P, D, c)
    e, t, w = teaching_wall(D, 3)
    f, L, a = D.frame(e)
    cloth = any_of(D, "seats")
    p = f(L / 2, 1.5)
    D.spot("auto_stands", *p, a + 180)
    for j in range(5):
        R = 2.6 + 1.35 * j
        n = int(math.pi * 0.9 * R / 1.05)
        for i in range(n):
            x = math.pi * (0.05 + 0.9 * (i + 0.5) / n)
            q = f(L / 2 + R * math.cos(x), 1.5 + R * math.sin(x))
            if not r.holds(q):
                continue
            back = rot_of((p[0] - q[0], p[1] - q[1]))
            s = D.spot("auto_shell", *q, back, tint=cloth)
            if s and (i + j) % 2 == 0:
                D.at(s, "auto_stands", 0, 0.62, 180)
    D.wall("auto_piano", "corner", front=0.8, tint=any_of(D, "woods"))
    corner(D, "auto_drums", any_of(D, "pots"), gap=0.3)
    for x in range(len(r.ring)):
        if r.edge(x)[2] > 3:
            along(D, "auto_baffle", x, gap=0.9, front=0, most=5, tint=cloth)
    corner(D, "auto_chairs_stacked", cloth)
    basics(P, D, c, exting=True)


def stage_at(P, D, c, e, deep=3.4, high=0.6, wide=None, mat="auto_floor_black"):
    """A raised stage at wall e with a step up at one side; returns (box, frame function, rot of who looks at it)."""
    r = D.r
    f, L, a = D.frame(e)
    wide = min(L - 2.2, wide or L)
    p, q = f(L / 2 - wide / 2, 0.02), f(L / 2 + wide / 2, deep)
    box = (min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1]))
    D.I.platform(r, box, r.y + high, mat, edge="auto_floor_stand")
    s0, s1 = f(L / 2 + wide / 2, 0.35), f(L / 2 + wide / 2 + max(0.75, 0.28 * math.ceil(high / 0.18)), 1.45)
    n = r.edge(e)[4]
    d = r.edge(e)[3]
    up = {(1, 0): "left", (-1, 0): "right", (0, 1): "front", (0, -1): "back"}[(round(d[0]), round(d[1]))]
    sb = (min(s0[0], s1[0]), min(s0[1], s1[1]), max(s0[0], s1[0]), max(s0[1], s1[1]))
    D.I.steps(r, sb, r.y, r.y + high, up=up, mat="auto_floor_stand")
    from .._builder import rect_ring
    from .._dress import _bb
    for b, y in ((box, high), (sb, high)):
        ring = rect_ring(b)
        D.near.append((ring, _bb(ring), r.y, r.y + y, None))
    grown = rect_ring((sb[0] - 0.8, sb[1] - 0.8, sb[2] + 0.8, sb[3] + 0.8))
    D.keep.append((grown, _bb(grown), r.y, r.y + 2.0))
    return box, f, a, wide


@use("club", cat="stage", h=None, door="double", lamps="always", name="music hall")
def club(P, D, c):
    """A stage with amplifiers and drums, truss lamps, a bar at the side, room to stand, sofas at the rim."""
    r = D.r
    doors = {x[0] for x in D.doors}
    ends = [x for x in sides(D)[0] if r.edge(x)[2] > 7 and x not in doors]
    e = max(ends, key=D.deep) if ends else teaching_wall(D, 6)[0]
    box, f, a, wide = stage_at(P, D, c, e, 4.2, 0.72)
    L = r.edge(e)[2]
    back = a + 180

    def on(part, t, z, turn=0, y=0.72, **k):
        u, v = f(t, z)
        return D.spot(part, u, v, back + turn, y=y, keep=False, force=True, **k)
    on("auto_drums", L / 2, 1.25, tint=any_of(D, "pots"))
    for s in (-1, 1):
        on("auto_amp", L / 2 + s * 1.7, 0.75)
        on("auto_amp", L / 2 + s * 2.5, 0.8, -s * 12)
        on("auto_stands", L / 2 + s * 1.2, 3.1)
        u, v = f(L / 2 + s * (wide / 2 - 0.6), 3.5)
        on("auto_speakers", L / 2 + s * (wide / 2 - 0.6), 3.4)
    along(D, "auto_drape", e, gap=0.0, front=0, most=9, y=0.0)
    for z in (2.2, 5.6, 9.0):
        for s in (-1, 1):
            u, v = f(L / 2 + s * 1.9, z)
            if D.deep(e) > z + 1 and r.h > 3.6 and r.holds((u, v)):
                D.I._place(r, "auto_truss", u, v, r.y + r.h - c.under, back, None, None, False, "ceiling")
    q = f(L / 2, min(D.deep(e) - 2, 7.3))
    if r.h > 3.4 and r.holds(q):
        D.I._place(r, "auto_mirrorball", *q, r.y + r.h - c.under, 0, None, None, False, "ceiling")
    lights(P, D, c)
    n = int((wide - 0.4) / 2.05)
    for i in range(n):
        u, v = f(L / 2 + (i - (n - 1) / 2) * 2.05, 5.0)
        D.spot("auto_rail_crowd", u, v, a)
    others = [x for x in range(len(r.ring)) if x != e]
    side = max(others, key=lambda x: r.edge(x)[2])
    bar = counter_at(P, D, c, side, 0.55 if r.edge(side)[3][0] + r.edge(side)[3][1] > 0 else 0.45, 4, tint=any_of(D, "woods"))
    for p in bar:
        for x in (-0.55, 0.2):
            D.at(p, "auto_stool_high", x, 0.7, 180, tint=any_of(D, "seats"))
    for x in others:
        along(D, ("auto_sofa_2", "auto_baffle"), x, gap=1.0, front=1.0, most=4, tint=any_of(D, "seats"))

    def stand_by(u, v, i, j):
        t = D.spot("auto_table_round", u, v, 0, tint=any_of(D, "woods")) if (i + j) % 2 == 0 else None
        around(D, t, "auto_stool", 2 + (i + j * 2) % 3, any_of(D, "seats"), laid="auto_laid_cafe")
        return bool(t)
    D.field(2.9, 2.8, stand_by, most=16)
    p = f(L / 2, D.deep(e) - 1.4)
    basics(P, D, c, blinds=False, heat=False, exting=True, clock=False)


@use("theatre", cat="stage", h=None, door="double", lamps="always", name="small theatre")
def theatre(P, D, c, seat="auto_seats_tip", high=0.0, wide=None):
    """A black room: the stage floor at one end, seats on low steps in front of it."""
    r = D.r
    e, t, w = teaching_wall(D, 5)
    f, L, a = D.frame(e)
    deep = D.deep(e)
    back = a + 180
    stage = min(5.0, deep * 0.36)
    p, q = f(1.3, 0.05), f(L - 1.3, stage)
    m = D.I.mesh(r)
    box = (min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1]))
    m.box("auto_floor_black", box[0], r.y, box[1], box[2], r.y + 0.015, box[3], "-y")
    along(D, "auto_drape", e, gap=0.0, front=0, most=9)
    for z in (stage * 0.55, stage + 1.6):
        n = max(1, int((L - 1) / 3.4))
        for i in range(n):
            u, v = f(L / 2 + (i - (n - 1) / 2) * 3.4, z)
            if r.h > 3.5 and r.holds((u, v)):
                D.I._place(r, "auto_truss", u, v, r.y + r.h - c.under, back, None, None, False, "ceiling")
    lights(P, D, c, "auto_down", 2.8, 2.8)
    for t_, z, part, turn in ((0.3, 0.4, "auto_sofa_2", 15), (0.42, 0.62, "auto_table_low", 15), (0.68, 0.35, "auto_table_small", -10), (0.62, 0.42, "auto_woodchair", 40), (0.76, 0.5, "auto_woodchair", -60)):
        u, v = f(L * t_, stage * z)
        D.spot(part, u, v, back + turn, tint=any_of(D, "seats") if "sofa" in part else any_of(D, "woods"))
    b = D.box(seat)
    sw, cloth_ = b[1] - b[0] + 0.02, any_of(D, "seats")    # a lane on both sides, the steps up at one of them
    rows, z0, rise, tread = int((deep - stage - 3.0) / 1.0), stage + 1.6, 0.18, 1.0
    n = int((L - 3.9) / sw)
    half = n * sw / 2
    mid = 1.35 + half
    for j in range(rows):                             # every row but the first two stands a step higher
        y = rise * max(0, j - 1)
        z = z0 + j * tread
        if y > 0:
            p, q = f(mid - half - 0.02, z - 0.35), f(mid + half + 1.05, z + tread - 0.35 if j < rows - 1 else z + 0.75)
            bx = (min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1]))
            D.I.platform(r, bx, r.y + y, "auto_floor_stand", edge="auto_floor_black")
        for i in range(n):
            u, v = f(mid + (i - (n - 1) / 2) * sw, z + 0.1)
            D.spot(seat, u, v, a, y=y, tint=cloth_, keep=y == 0, force=y > 0)
    if rows > 2:                                      # nobody else stands where the steps are
        p, q = f(mid - half - 0.1, z0 + 1.6), f(mid + half + 1.1, z0 + rows * tread)
        from .._builder import rect_ring
        from .._dress import _bb
        ring = rect_ring((min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1])))
        D.near.append((ring, _bb(ring), r.y, r.y + 1.2, None))
    for x in range(len(r.ring)):
        if x != e:
            along(D, "auto_baffle", x, gap=1.2, front=0, most=4, tint=cloth_)
    corner(D, "auto_flightcase", gap=0.15)
    D.wall("auto_exting", "any", front=0)
    D.wall("switch", "any", front=0)


@use("dressing", cat="office", h=2.9, name="dressing room", lamps="always")
def dressing(P, D, c):
    lights(P, D, c)
    es = sides(D)[0]
    n = 0
    for e in es[:2]:
        for p in along(D, "auto_mirror_bulbs", e, gap=0.15, front=0.9, most=5):
            D.at(p, "auto_shell", 0, 0.85, 180, tint=any_of(D, "seats"))
    along(D, "auto_rail_clothes", es[-1], front=0.6, most=2)
    q = D.middle(2.0, 1.4)
    if q:
        D.spot("auto_sofa_2", *q, tint=any_of(D, "seats"))
        if D.r.area > 28:
            for s in (-1, 1):
                nearby(D, "auto_rail_clothes", q[0] + 1.9 * s, q[1] + 0.9 * s, 90, tint=any_of(D, "seats"), tint2=any_of(D, "paints"))
            t = nearby(D, "auto_table_round", q[0] + 0.4, q[1] - 1.9, tint=any_of(D, "woods"))
            around(D, t, "auto_woodchair", 3, any_of(D, "seats"))
    for _ in range(1 + int(D.r.area / 30)):
        D.wall("auto_coats", "any", front=0, tint=any_of(D, "woods"))
    corner(D, "auto_boxes")
    basics(P, D, c, prints=1, plants=1)


@use("control", cat="studio", h=2.9, floor="auto_carpet_ink", glimpse=2.0, name="mixing room", lamps="always")
def control(P, D, c):
    """A long desk with screens and faders, looking into the studio beside."""
    r = D.r
    lights(P, D, c, "auto_down", 2.0, 2.0)
    e, t, w = teaching_wall(D, 2)
    p = stand(D, "auto_desk_l", e, r.edge(e)[2] / 2, 1.0, tint=any_of(D, "woods"))
    q = p and D.at(p, "auto_desk", 1.65, 0, tint=any_of(D, "woods"))
    for x in (p, q):
        D.at(x, "auto_chair", -0.1, 0.75, 180, tint=any_of(D, "seats")) if x else None
    for s in (-1, 1):
        stand(D, "auto_amp", e, r.edge(e)[2] / 2 + s * 1.9, 0.35)
    for x in range(len(r.ring)):
        along(D, "auto_baffle", x, gap=0.6, front=0, most=3, tint=any_of(D, "seats"))
    others = [x for x in range(len(r.ring)) if x != e]
    D.wall("auto_sofa_2", "mid", others, front=0.6, tint=any_of(D, "seats"))
    D.wall("auto_rack", "corner", front=0.6)
    if r.area > 30:                                   # a large one: microphones and stools on a carpet, instruments, cases
        q = D.middle(3.4, 2.6)
        if q:
            u, v, a = q
            D.I._place(r, "auto_rug", u, v, r.y, a, any_of(D, "seats"), any_of(D, "pots"), False, "floor")
            for x, z in ((-1.2, -0.6), (0, 0.5), (1.2, -0.5)):
                k = math.radians(a)
                p = D.spot("auto_stands", u + x * math.cos(k) - z * math.sin(k), v + x * math.sin(k) + z * math.cos(k), a + 30 * x)
                D.at(p, "auto_stool", 0, -0.62, tint=any_of(D, "woods")) if p else None
        for part in ("auto_drums", "auto_flightcase", "auto_amp", "auto_rack", "auto_flightcase"):
            corner(D, part, any_of(D, "pots"), gap=0.25)
        D.wall("auto_piano", "any", others, front=0.8, tint=any_of(D, "woods"))
        D.wall("auto_guitar_wall", "any", D.walls(blank=True), front=0.3)
        if r.area > 60:
            settle(P, D, c, (r.rect[0] + r.rect[2]) / 2, r.rect[1] + 2.4, 0)
    D.wall("switch", "any", front=0)


@use("tv studio", cat="stage", h=None, door="double", lamps="always", name="film studio")
def tv(P, D, c):
    """A set with a sofa in front of a coloured wall, cameras on stands, drapes."""
    r = D.r
    e, t, w = teaching_wall(D, 5)
    f, L, a = D.frame(e)
    back = a + 180
    u, v = f(L / 2, 1.9)
    m = D.I.mesh(r)
    with D.I.on_wall(r, e, None) as q:
        hue = any_of(D, "pots") + "/plaster"
        q.box(hue, -2.6, 0, 0.12, 2.6, 2.7, 0.2)
        q.quad(hue, (-2.6, 0.012, 3.6), (2.6, 0.012, 3.6), (2.6, 0.012, 0.2), (-2.6, 0.012, 0.2))
        for x in (-2.0, 1.2):
            q.box("birch_ply", x, 1.4, 0.2, x + 0.9, 1.44, 0.45, "-z")
            q.box("books", x + 0.1, 1.44, 0.24, x + 0.55, 1.7, 0.4, "-y")
    D.spot("auto_sofa", *f(L / 2, 1.2), back, tint=any_of(D, "seats"))
    D.spot("auto_table_low", *f(L / 2, 2.2), back, tint=any_of(D, "woods"))
    D.spot("auto_plant", *f(L / 2 + 1.9, 0.95), 0, tint=any_of(D, "pots"))
    for s, z in ((-1.8, 4.9), (0.2, 5.6), (2.0, 4.8)):
        if D.deep(e) > z + 0.8:
            p = D.spot("camera_studio" if "camera_studio" in D.I.kit.parts else "auto_stands", *f(L / 2 + s, z), a + s * 8)
    for x in range(len(r.ring)):
        if x != e:
            along(D, "auto_drape", x, gap=0.02, front=0, most=5)
    for z in (2.6, 5.4):
        for s in (-1.7, 1.7):
            u, v = f(L / 2 + s, z)
            if r.h > 3.5 and r.holds((u, v)) and D.deep(e) > z + 0.6:
                D.I._place(r, "auto_truss", u, v, r.y + r.h - c.under, a, None, None, False, "ceiling")
    lights(P, D, c)
    for _ in range(3):
        corner(D, "auto_flightcase", gap=0.15)
    D.wall("auto_exting", "any", front=0)
    D.wall("switch", "any", front=0)
