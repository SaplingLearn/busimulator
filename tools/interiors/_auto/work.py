"""Workshops of a makers' building, garages for cars, showrooms, movers' halls."""
import math

from .._builder import seg_dist
from .tools import along, any_of, around, basics, corner, lights, lounge, nearby, sides, stand, tables, use, wall_things


def lines(P, D, box, mat="auto_line_yellow", w=0.09):
    """A lane marked on the floor."""
    m, y = D.I.mesh(D.r), D.r.y
    u0, v0, u1, v1 = box
    for q in ((u0, v0, u1, v0 + w), (u0, v1 - w, u1, v1), (u0, v0 + w, u0 + w, v1 - w), (u1 - w, v0 + w, u1, v1 - w)):
        m.quad(mat, (q[0], y + 0.004, q[1]), (q[2], y + 0.004, q[1]), (q[2], y + 0.004, q[3]), (q[0], y + 0.004, q[3]))


def stripe(P, D, u0, v0, u1, v1, w=0.1, mat="auto_line"):
    """A painted line on the floor from one point to another."""
    m, y = D.I.mesh(D.r), D.r.y + 0.004
    L = math.dist((u0, v0), (u1, v1))
    a, b = -(v1 - v0) / L * w / 2, (u1 - u0) / L * w / 2
    m.quad(mat, (u0 - a, y, v0 - b), (u1 - a, y, v1 - b), (u1 + a, y, v1 + b), (u0 + a, y, v0 + b))


@use("metal", cat="shop", h=None, door="double", name="metal workshop")
def metal(P, D, c):
    lights(P, D, c)
    r = D.r
    grey, wood = any_of(D, "paints"), any_of(D, "woods")
    parts = ("auto_mill", "auto_lathe", "auto_table_bench", "auto_lathe", "auto_mill_cabinet", "auto_table_bench", "auto_drill", "auto_mill")

    def one(u, v, i, j):
        part = parts[(i * 3 + j * 2) % 8]
        p = nearby(D, part, u, v, 0 if part != "auto_mill_cabinet" else 180 * (j % 2), tint=wood if "bench" in part else grey)
        if p and part in ("auto_mill_cabinet", "auto_lathe"):
            b = D.box(part)
            for q in (b[0] - 0.35, b[1] + 0.35):
                D.at(p, "auto_bin", q, 0.2, tint=P.look["metal"])
        return bool(p)
    D.field(3.0, 2.7, one, most=48)
    blank = sides(D)[0]
    for e in blank[:4]:
        along(D, ("auto_tools", "auto_cabinet_tools", "auto_rack"), e, gap=0.5, front=0.8, most=5, tint=grey)
    for e in blank[:2]:
        D.wall("auto_cylinders", "corner", e, front=0.7)
        D.wall("auto_rack_timber", "any", e, front=0.9)
    corner(D, "auto_grinder", gap=0.2)
    basics(P, D, c, exting=True, blinds=False)


@use("weld", cat="shop", h=None, door="double", name="welding workshop")
def weld(P, D, c):
    lights(P, D, c)
    r = D.r
    e = (sides(D)[0] or [0])[0]
    L = r.edge(e)[2]
    n = max(1, int((L - 0.6) / 2.9))
    for i in range(n):
        t = (i + 0.5) * L / n
        if stand(D, "auto_weld", e, t - 0.2, 1.25):
            D.wall("auto_arm", t, e, front=0, tint=any_of(D, "paints"))
        if i:
            stand(D, "auto_screen_weld", e, i * L / n, 1.15, 90)
    tables(P, D, c, "auto_table_bench", "auto_stool", (3.2, 2.8), most=6, tint=any_of(D, "woods"), n=1)
    for x in [x for x in sides(D)[0] if x != e][:3]:
        along(D, ("auto_cylinders", "auto_tools", "auto_rack"), x, gap=0.5, front=0.8, most=3, tint=any_of(D, "paints"))
    corner(D, "auto_grinder", gap=0.2)
    basics(P, D, c, exting=True, blinds=False)


@use("wood", cat="shop", h=None, door="double", name="wood workshop")
def wood(P, D, c):
    lights(P, D, c)
    r = D.r
    timber, grey = any_of(D, "woods"), any_of(D, "paints")
    parts = ("bench_joiner", "auto_saw_table", "bench_joiner", "auto_bandsaw", "bench_joiner", "auto_extractor", "auto_table_bench")

    def one(u, v, i, j):
        part = parts[(i * 2 + j * 3) % 7]
        if part not in D.I.kit.parts:
            part = "auto_table_bench"
        p = nearby(D, part, u, v, 0 if (i + j) % 4 else 90, tint=timber if "bench" in part else grey)
        if p and part == "bench_joiner" and j % 2:
            D.at(p, "auto_stool", D.rng.uniform(-0.5, 0.5), 0.8, tint=timber)
        elif p and (i + j) % 3 == 0:
            D.at(p, ("auto_trolley", "auto_bin", "auto_pallet")[(i + j) // 3 % 3], 1.75, 0.2, 90, tint=P.look["metal"])
        return bool(p)
    D.field(2.8, 2.5, one, most=48)
    for e in sides(D)[0][:4]:
        along(D, ("auto_rack_timber", "auto_tools", "auto_cupboard"), e, gap=0.5, front=0.9, most=5, tint=grey)
    corner(D, "auto_extractor", gap=0.2)
    corner(D, "auto_drill", gap=0.2)
    corner(D, "auto_pallet", gap=0.2)
    corner(D, "auto_boxes", gap=0.2)
    D.wall("auto_tools", "any", front=0)
    basics(P, D, c, exting=True, blinds=False)


@use("printers", cat="shop", h=None, floor="auto_floor_pale", glimpse=1.8, name="3-D printing")
def printers(P, D, c):
    lights(P, D, c, "auto_line", 3.6, 2.8)
    blank, lit = sides(D)
    for e in blank[:3]:
        along(D, "auto_printers", e, gap=0.25, front=0.9, most=4)
    corner(D, "auto_printer_big", any_of(D, "paints"), gap=0.12)
    corner(D, "auto_printer_big", any_of(D, "paints"), gap=0.12)
    D.wall("auto_laser", "corner", front=0.8, gap=0.1, tint=any_of(D, "paints"))
    tables(P, D, c, "auto_table_bench", "auto_stool", (3.2, 2.7), most=6, tint=any_of(D, "woods"), n=2)
    wall_things(P, D, c, ("auto_board_small", "auto_photo_row"), 2)
    basics(P, D, c, exting=True, blinds=False)


@use("electric", cat="class", h=None, glimpse=1.6, floor="auto_floor_pale", name="electronics benches")
def electric(P, D, c):
    r = D.r
    lights(P, D, c, "auto_strip", 3.2, 2.8)
    cloth = any_of(D, "seats")
    u0, v0, u1, v1 = r.rect
    a = 0 if u1 - u0 > v1 - v0 else 90

    def pair(u, v, i, j):
        n = 0
        for s in (1, -1):
            du, dv = (0, -0.42 * s) if a == 0 else (0.42 * s, 0)
            p = D.spot("auto_bench_electric", u + du, v + dv, a + (0 if s > 0 else 180))
            if p:
                n += 1
                for x in (-0.45, 0.4):
                    D.at(p, "auto_stool", x, 0.62, tint=cloth)
        return n > 0
    D.field(2.1, 3.3, pair, a=a, most=30)
    for e in sides(D)[0][:4]:
        along(D, ("auto_cupboard", "auto_board_small", "auto_rack"), e, gap=0.5, front=0.8, most=4, tint=any_of(D, "paints"))
    basics(P, D, c, exting=True)


@use("robot", cat="shop", h=None, door="double", glimpse=2.4, name="robot workshop")
def robot(P, D, c):
    """Arms behind a mesh fence, a conveyor, tables where they are taught."""
    r = D.r
    lights(P, D, c)
    u0, v0, u1, v1 = r.rect
    hue = any_of(D, "pots")
    n = 0
    for q in range(3):
        s = D.middle(4.9, 3.7, margin=0.45, near=(u0 + (u1 - u0) * (0.25 + 0.35 * q), (v0 + v1) / 2))
        if not s or q and r.area < 90 * q:
            break
        u, v, a = s
        k = 4 if a == 0 else 3
        w, d = k * 1.2, (3 if a == 0 else 4) * 1.2
        lines(P, D, (u - w / 2, v - d / 2, u + w / 2, v + d / 2))
        for i in range(k):
            for s_ in (1, -1):
                if not (s_ < 0 and i == 0):
                    D.spot("auto_fence", u - w / 2 + 0.6 + 1.2 * i, v + s_ * d / 2, 0)
        for i in range(round(d / 1.2)):
            for s_ in (1, -1):
                D.spot("auto_fence", u + s_ * w / 2, v - d / 2 + 0.6 + 1.2 * i, 90)
        D.spot("auto_robot", u - 0.6, v + 0.7, 180, tint=hue)
        D.spot("auto_belt", u + 0.5, v - 0.75, 0, tint=P.look["metal"])
        n += 1
    tables(P, D, c, "auto_table_bench", "auto_stool", (3.2, 2.8), most=8, tint=any_of(D, "woods"), n=2)
    for e in sides(D)[0][:4]:
        along(D, ("auto_cabinet_tools", "auto_rack", "auto_board_small"), e, gap=0.7, front=0.8, most=4, tint=any_of(D, "paints"))
    basics(P, D, c, exting=True, blinds=False)


@use("assembly", cat="shop", h=None, door="double", way=False, glimpse=2.4, name="assembly hall")
def assembly(P, D, c):
    """Large open floor: work tables in islands, a crane beam, things being built, pallets."""
    r = D.r
    lights(P, D, c)
    u0, v0, u1, v1 = r.rect
    wood_, hue = any_of(D, "woods"), any_of(D, "paints")
    parts = ("table", "table", "wide", "belt", "table", "pallet", "printer", "table", "model")

    def one(u, v, i, j):
        k = parts[(i * 2 + j * 5) % 9]
        if k == "table":
            t = D.spot("auto_table_bench", u, v, 0, tint=wood_)
            around(D, t, "auto_stool", 2, wood_, gap=0.1)
            return bool(t)
        if k == "wide":
            return bool(D.spot("auto_table_cutting", u, v, 0, tint=wood_))
        if k == "belt":
            p = D.spot("auto_belt", u - 1.0, v, 0, tint=hue)
            D.spot("auto_belt", u + 1.0, v, 0, tint=hue)
            return bool(p)
        if k == "pallet":
            p = D.spot("auto_pallet", u, v, 0)
            D.spot("auto_handtruck", u + 1.1, v, 90, tint=hue)
            return bool(p)
        if k == "printer":
            return bool(D.spot("auto_printer_big", u, v, 180, tint=hue))
        t = D.spot("auto_table_long", u, v, 0, tint=wood_)
        for x in (-1.0, 0.6):
            D.on(t, "auto_model", x, 0, top=0.74, tint=hue, tint2=any_of(D, "pots"))
        return bool(t)
    D.field(3.9, 3.4, one, most=46)
    along_u = u1 - u0 > v1 - v0
    m = D.I.mesh(r)                                   # the beam of a hand crane with its hoist
    y = r.y + r.h - c.under - 0.32
    if y > r.y + 3.2:
        mid = (v0 + v1) / 2 + 1.7 if along_u else (u0 + u1) / 2 + 1.7
        from . import geo
        for lo, hi in geo.chord(r.ring, 1 if along_u else 0, mid):
            q = (lo, y, mid - 0.07, hi, y + 0.22, mid + 0.07) if along_u else (mid - 0.07, y, lo, mid + 0.07, y + 0.22, hi)
            m.box("auto_yellow", *q)
            t = lo + (hi - lo) * 0.4
            p = (t, mid) if along_u else (mid, t)
            D.I._place(r, "auto_hoist", *p, y, 0, None, None, False, "ceiling")
    for e in sides(D)[0][:5]:
        along(D, ("auto_rack", "auto_tools", "auto_cabinet_tools", "auto_cupboard"), e, gap=0.6, front=0.9, most=6, tint=hue)
    D.wall("auto_ladder", "corner", front=0.3)
    basics(P, D, c, exting=True, blinds=False)


# ---- cars ----------------------------------------------------------------------------------------------

CARS = ("#8C2F2A", "#2F4A66", "#D9D6CE", "#3A3D40", "#7A8288", "#5C6B4C", "#B7A27A", "#26364A")


def a_car(D, u, v, a, i=0, part=None):
    return D.spot(part or ("auto_car_sedan", "auto_car_hatch", "auto_car_suv")[(i * 7 + D.rng.randint(0, 2)) % 3], u, v, a, tint=D.rng.choice(CARS))


@use("parking", cat="garage", h=None, door="steel", way=True, lamps="always", name="parking hall")
def parking(P, D, c, along_=None, fill=0.72, tint=None, lift=None):
    """Bays along both sides of lanes, wheel stops, painted lines; some are empty. lift: a point by the wall with the cars' lift."""
    r = D.r
    if lift:
        e = min(range(len(r.ring)), key=lambda e: abs((lift[0] - r.edge(e)[0][0]) * r.edge(e)[4][0] + (lift[1] - r.edge(e)[0][1]) * r.edge(e)[4][1]) + (r.edge(e)[2] < 3.4) * 9 + seg_dist(lift, *r.edge(e)[:2]))
        a, b, L, d, n = r.edge(e)
        D.wall("auto_roller_door", (lift[0] - a[0]) * d[0] + (lift[1] - a[1]) * d[1], e, front=5.2)
    lights(P, D, c)
    u0, v0, u1, v1 = r.rect
    lane_u = (u1 - u0 >= v1 - v0) if along_ is None else along_ == "u"           # lanes run along u
    A, B = (v1 - v0, u1 - u0) if lane_u else (u1 - u0, v1 - v0)
    pos = (lambda s, t: (u0 + t, v0 + s)) if lane_u else (lambda s, t: (u0 + s, v0 + t))
    rows, at, lane = [], 0.0, 6.0                     # rows of bays: against the wall, a lane, two back to back, a lane, ...
    while at + 5.3 + lane <= A + 0.3:
        rows.append((at + 2.75, 1))
        at += 5.3 + lane
        if at + 5.3 > A + 0.3:
            break
        rows.append((at + 2.55, -1))
        at += 5.3
    spare = max(0.0, A - at) / max(1, len(rows) // 2)    # what is left over widens the lanes
    k = 0
    for i, (s, way) in enumerate(rows):
        s += spare * ((i + 1) // 2)
        a = (0 if way > 0 else 180) if lane_u else (270 if way > 0 else 90)    # nose to the wall
        m = int((B - 1.0) / 2.6)
        for j in range(m + 1):
            t = 0.5 + (B - 1.0) * j / m
            p, q = pos(s - 2.4, t), pos(s + 2.4, t)
            if r.holds(p) and r.holds(q) and not any(x0 - 0.1 < p[0] < x1 + 0.1 and y0 - 0.1 < p[1] < y1 + 0.1 for x0, y0, x1, y1 in r.floor_voids):
                stripe(P, D, *p, *q)
            if j == m:
                break
            w = pos(s, t + (B - 1.0) / m / 2)
            k += 1
            if D.rng.random() < fill and a_car(D, *w, a, k):
                D.spot("auto_wheelstop", *pos(s - 2.45 * way, t + (B - 1.0) / m / 2), a)
    for e in range(len(r.ring)):
        if r.edge(e)[2] > 5:
            D.wall("auto_exting", "any", e, front=0, step=0.6)
            D.wall("auto_cabinet_wire", "any", e, front=0, step=0.6)
            if D.rng.random() < 0.5:
                D.wall("auto_hose", "any", e, front=0, step=0.6)
    corner(D, "auto_bins")
    D.wall("auto_paypost", "corner", front=0.8) if c.F.k == 0 else None
    D.wall("switch", "any", front=0, step=0.6)


@use("service", cat="garage", h=None, door="steel", name="service bays")
def service(P, D, c, bays=None):
    """Lifts with cars, one of them up; tool cabinets, oil bar, tyres, compressor."""
    r = D.r
    lights(P, D, c, "auto_bay", 4.6, 4.6, P.look["metal"])
    u0, v0, u1, v1 = r.rect
    across = u1 - u0 >= v1 - v0
    hue = any_of(D, "pots")

    def bay(u, v, i, j):
        a = 0 if across else 90
        k = i + j
        x, z = (1.7, 2.7) if across else (2.7, 1.7)
        if not D.free([(u - x, v - z), (u + x, v - z), (u + x, v + z), (u - x, v + z)], r.y + 0.05, r.y + 1.8):
            return False
        p = D.spot("auto_lift_posts", u, v, a, tint=hue) if r.h > 3.5 else True
        if not p:
            return False
        up = k % 3 == 1 and r.h > 3.75
        part = ("auto_car_sedan", "auto_car_suv", "auto_car_hatch")[k % 3]
        if k % 4 != 3:
            q = D.spot(part, u, v, a + 180 * (k % 2), y=1.75 if up else 0.14, tint=D.rng.choice(CARS), force=True)
        D.spot("auto_drain", *((u, v + 3.1) if across else (u + 3.1, v)), a)
        D.at(p, "auto_jack", 2.15, 1.4, 200) if p is not True else None
        D.at(p, "auto_trolley", 2.3, -0.9, 90, tint=any_of(D, "woods")) if p is not True and k % 2 else None
        return True
    if not D.field(4.4, 6.6, lambda u, v, i, j: any(bay(u + s, v, i, j) if across else bay(u, v + s, i, j) for s in (0, 0.7, -0.7)), a=0 if across else 90, most=bays or 30):
        q = D.middle(3.4, 5.4)
        bay(*q[:2], 0, 0) if q else None
    es = sides(D)[0] + sides(D)[1]
    for k, e in enumerate(es[:6]):
        along(D, (("auto_cabinet_tools", "auto_table_bench", "auto_tyre_rack"), ("auto_oil", "auto_pipes", "auto_cylinders"), ("auto_tyre_rack", "auto_tools"))[k % 3], e, gap=0.8, front=0.7, most=6, tint=hue)
    for part in ("auto_compressor", "auto_barrel", "auto_barrel", "auto_tyres", "auto_tyres", "auto_changer", "auto_balancer"):
        corner(D, part, any_of(D, "paints"), gap=0.12)
    D.lamp("auto_reel", None, 6.0) if r.h > 3.6 else None
    D.wall("auto_cabinet_wire", "any", front=0)
    basics(P, D, c, exting=True, blinds=False, heat=False)


@use("showroom", cat="hall", h=None, door="glass", way=True, name="showroom")
def showroom(P, D, c, n=99, turn=25):
    """Cars at an angle on a shining floor, a table to talk at, plants."""
    r = D.r
    lights(P, D, c)
    D.field(6.0, 5.6, lambda u, v, i, j: bool(a_car(D, u, v, turn + 180 * (j % 2) + (0 if i % 2 else 90 - 2 * turn), i + j)), most=n)
    q = D.middle(3.0, 3.0)
    if q:
        lounge(P, D, c, *q[:2], big=False)
    for e in sides(D)[0][:1]:
        p = stand(D, "auto_reception", e, r.edge(e)[2] / 2, 1.45, tint=any_of(D, "paints"))
        D.at(p, "auto_chair", -0.55, -0.78, 0, tint=any_of(D, "seats"))
    for _ in range(4):
        corner(D, "auto_tree", any_of(D, "pots"))
    wall_things(P, D, c, ("auto_painting", "auto_photo_row", "auto_painting"), 5)
    basics(P, D, c, exting=True, bin_=False)


@use("tyres", cat="garage", h=None, door="steel", name="tyre store")
def tyres(P, D, c):
    r = D.r
    lights(P, D, c)
    for e in sorted(range(len(r.ring)), key=lambda e: -r.edge(e)[2]):
        along(D, "auto_tyre_rack", e, gap=0.1, front=0.9, most=9)
    D.field(1.5, 2.6, lambda u, v, i, j: bool(D.spot("auto_tyres", u, v, 13 * i) if (i + j) % 4 else D.spot("auto_barrel", u, v)), most=18)
    corner(D, "auto_handtruck", any_of(D, "pots"))
    basics(P, D, c, clock=False, blinds=False, bin_=False)


@use("loading", cat="garage", h=None, door="steel", way=True, name="loading hall")
def loading(P, D, c, van=True):
    r = D.r
    lights(P, D, c)
    if van and r.area > 60:
        q = D.middle(2.1, 5.5, margin=0.8)
        if q:
            D.spot("auto_van", *q, tint=D.rng.choice(CARS[1:4]))
    D.field(2.5, 2.6, lambda u, v, i, j: (i * 2 + j) % 3 == 0 and bool(D.spot(("auto_pallet", "auto_pallet", "auto_vault", "auto_wrapped", "auto_pallet")[(i + 2 * j) % 5], u, v, 90 * (i % 2), tint=any_of(D, "seats"))), most=14)
    for e in sides(D)[0][:4]:
        along(D, "auto_rack", e, gap=0.4, front=1.0, most=max(3, int(r.edge(e)[2] / 2.6)))
    corner(D, "auto_handtruck", any_of(D, "pots"))
    corner(D, "auto_boxes")
    corner(D, "auto_bins")
    D.wall("auto_cabinet_wire", "any", front=0)
    D.wall("auto_hose", "any", front=0)
    basics(P, D, c, exting=True, blinds=False, bin_=False, heat=False)


@use("movers", cat="store", h=None, door="double", lamps="always", name="movers' store")
def movers(P, D, c):
    """Rows of wooden crates, wrapped furniture, pallets, hand trucks."""
    r = D.r
    lights(P, D, c)
    u0, v0, u1, v1 = r.rect
    a = 0 if u1 - u0 > v1 - v0 else 90

    def one(u, v, i, j):
        if (i * 3 + j) % 11 == 10:
            return bool(D.spot("auto_wrapped", u, v, a, tint=any_of(D, "seats")))
        p = D.spot("auto_vault", u, v, a + 180 * (j % 2))
        if p and r.h > 4.6 and (i + j) % 3:
            D.on(p, "auto_vault", top=2.22)
        return bool(p)
    D.field(1.62, 3.9, one, a=a, most=80)
    for part in ("auto_handtruck", "auto_wrapped", "auto_boxes", "auto_trolley"):
        corner(D, part, any_of(D, "seats"), gap=0.2)
    D.wall("auto_cabinet_wire", "any", front=0)
    basics(P, D, c, exting=True, blinds=False, bin_=False, clock=False, heat=False)


@use("units", cat="way", h=3.0, way=True, lamps="always", name="storage aisle")
def units(P, D, c, tint=None):
    """An aisle between small storage units: shutter beside shutter."""
    r = D.r
    lights(P, D, c, "auto_strip", 3.2, 3.0)
    hue = tint or any_of(D, "pots")
    for e in range(len(r.ring)):
        if r.edge(e)[2] > 3:
            along(D, "auto_unit_door", e, gap=0.28, front=0, most=30, lo=0.3, tint=hue)
    corner(D, "auto_trolley", any_of(D, "woods"))
    D.wall("auto_exting", "any", front=0)
    D.wall("switch", "any", front=0)
