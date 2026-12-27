"""Rooms to teach, draw, build models and show work in."""
import math

from .._builder import rot_of
from .tools import along, any_of, around, basics, corner, lights, lounge, settle, sides, stand, tables, teaching_wall, use, wall_things


def front_of_class(P, D, c, e, t, w, desk=True, beam=True):
    """Boards, a screen and the teacher's desk at the wall a class looks at."""
    r = D.r
    tall = r.h > 2.95
    if w > 7.2:
        D.wall("auto_board", t - 1.75, e, front=0)
        D.wall("auto_projection" if tall else "auto_tv", t + 1.8, e, front=0)
    elif w > 5.2:
        D.wall("auto_board", t - 0.95, e, front=0)
        D.wall("auto_tv", t + 1.55, e, front=0)
    elif w > 3.2:
        D.wall("auto_board", t, e, front=0)
    else:
        D.wall("auto_board_small", t, e, front=0)
    if desk:
        for s in (1, -1):
            p = stand(D, "auto_desk_teacher", e, t + s * (w / 2 - 1.1), 1.35, tint=any_of(D, "woods"))
            if p:
                D.at(p, "auto_chair", 0, -0.7, 0, tint=any_of(D, "seats"))
                break
    if beam and D.deep(e) > 5.5 and r.h < 4.2:
        f, L, a = D.frame(e)
        u, v = f(t, 3.4)
        if r.holds((u, v)):
            D.I._place(r, "projector" if "projector" in D.I.kit.parts else "auto_down", u, v, r.y + r.h, a, None, None, False, "ceiling")


def rows(P, D, c, e, part, seat, dx, dz, first=2.6, chairs=(-0.38, 0.38), dz_chair=0.42, lane=1.0, tint=None, cloth=None, back=0.55, most=99):
    """Tables in rows that look at wall e, a lane at each side."""
    f, L, a = D.frame(e)
    n, wood, cloth = 0, tint or any_of(D, "woods"), cloth or any_of(D, "seats")
    b = D.box(part)
    k = max(1, int((L - lane * 1.3 + (dx - (b[1] - b[0]))) / dx))
    for j in range(40):
        z = first + dz * j
        if z + back > D.deep(e) or n >= most:
            break
        for i in range(k):
            t = L / 2 + (i - (k - 1) / 2) * dx
            u, v = f(t, z)
            p = D.spot(part, u, v, a + 180, tint=wood)
            if p:
                n += 1
                for x in chairs if seat else ():
                    D.at(p, seat, x + D.rng.uniform(-0.04, 0.04), b[5] + dz_chair - 0.12, 180 + D.rng.randint(-10, 10), tint=cloth)
                if seat and part == "auto_table_class":
                    left_on(D, p)
    return n


def left_on(D, p, share=0.22):
    """What somebody has left on a class table: books or a laptop."""
    for x in (-0.38, 0.38):
        if p and D.rng.random() < share:
            D.on(p, D.rng.choice(("auto_laid_books", "auto_laid_books", "auto_laid_work")), x, 0.06, D.rng.randint(-9, 9), top=0.742, tint=any_of(D, "paints"))


@use("class", cat="class", h=3.1, glimpse=0, name="classroom")
def classroom(P, D, c, chalk=False):
    lights(P, D, c)
    e, t, w = teaching_wall(D)
    front_of_class(P, D, c, e, t, w)
    rows(P, D, c, e, "auto_table_class", "auto_shell", 1.72 if D.r.area < 70 else 1.9, 1.42)
    others = [x for x in sides(D)[0] if x != e]
    D.wall("auto_pins", "mid", others or None, front=0, tint=any_of(D, "woods"))
    D.wall("auto_cupboard", "corner", others or None, front=0.6, tint=any_of(D, "paints"))
    basics(P, D, c, prints=1)


@use("seminar", cat="class", h=3.0, glimpse=1.4, name="seminar room")
def seminar(P, D, c, ring=None):
    """Tables put together to one large one, or a horseshoe."""
    r = D.r
    lights(P, D, c)
    e, t, w = teaching_wall(D, 2.0)
    front_of_class(P, D, c, e, t, w, desk=False)
    wood, cloth = any_of(D, "woods"), any_of(D, "seats")
    f, L, a = D.frame(e)
    deep = D.deep(e)
    if (ring if ring is not None else r.area > 48) and L > 6 and deep > 6.4:
        k = max(2, min(4, int((L - 3.2) / 1.5)))
        m = max(2, min(5, int((deep - 4.4) / 1.5)))
        x, z0 = k * 0.75, 2.1
        for i in range(m):
            for s in (1, -1):
                u, v = f(L / 2 + s * (x - 0.28), z0 + 0.75 + i * 1.5)
                p = D.spot("auto_table_class", u, v, a + 90 * s, tint=wood)
                for q in (-0.38, 0.38):
                    D.at(p, "auto_shell", q, 0.55, 180, tint=cloth) if p else None
                left_on(D, p)
        for i in range(k):
            u, v = f(L / 2 + (i - (k - 1) / 2) * 1.5, z0 + m * 1.5 + 0.3)
            p = D.spot("auto_table_class", u, v, a + 180, tint=wood)
            for q in (-0.38, 0.38):
                D.at(p, "auto_shell", q, 0.55, 180, tint=cloth) if p else None
            left_on(D, p)
    else:
        tables(P, D, c, "auto_table_long" if max(L, deep) > 7 else "auto_table_meet", "auto_shell", (5.0, 3.2), a=0 if r.rect[2] - r.rect[0] > r.rect[3] - r.rect[1] else 90, tint=wood, seat=cloth, ends=True)
    others = [x for x in sides(D)[0] if x != e]
    D.wall("auto_books_low", "mid", others or None, front=0.6, tint=wood)
    basics(P, D, c, prints=2, plants=1)


@use("pc", cat="class", h=3.0, glimpse=1.6, floor=None, name="computer room")
def computers(P, D, c):
    lights(P, D, c)
    e, t, w = teaching_wall(D)
    front_of_class(P, D, c, e, t, w)
    rows(P, D, c, e, "auto_table_pc", "auto_chair", 1.75, 1.75, chairs=(-0.4, 0.4), first=2.9, back=0.75)
    D.wall("auto_copier", "corner", front=0.8, gap=0.05)
    basics(P, D, c, prints=1)


@use("lecture", cat="class", h=None, door="double", name="lecture hall")
def lecture(P, D, c, rise=0.17, seat="auto_seats", first=3.6, pitch=1.05, steps=True):
    """Fixed seats in rows on low steps, a lane at both sides, the way in at the level of the floor."""
    r = D.r
    e, t, w = teaching_wall(D, 5)
    lights(P, D, c, most=40)
    front_of_class(P, D, c, e, t, w)
    f, L, a = D.frame(e)
    b = D.box(seat)
    sw, cloth, wood = b[1] - b[0], any_of(D, "seats"), any_of(D, "woods")
    lane = 1.35
    n = max(1, int((L - 2 * lane - (1.1 if L > 13 else 0)) / sw))
    mid = 1.1 if L > 13 and n > 1 else 0
    k = max(1, int((D.deep(e) - first - 1.7) / pitch))
    for j in range(k):
        z = first + pitch * j
        for i in range(n):
            s = (i - (n - 1) / 2) * sw + (mid / 2 if i >= n / 2 else -mid / 2)
            u, v = f(L / 2 + s, z + 0.3)
            D.spot(seat, u, v, a, tint=cloth, tint2=wood)
    others = [x for x in range(len(r.ring)) if x != e and r.edge(x)[2] > 2.5]
    for x in others:
        along(D, "auto_baffle", x, gap=1.1, front=0, most=5, tint=cloth, tint2=wood)
    basics(P, D, c, exting=True, heat=False)


@use("library", cat="office", h=None, glimpse=2.0, door="glass", name="reading room")
def library(P, D, c):
    r = D.r
    lights(P, D, c)
    wood = any_of(D, "woods")
    u0, v0, u1, v1 = r.rect
    for e in sides(D)[0]:
        along(D, "auto_books", e, gap=0.0, front=0.9, tint=wood, most=26)
    a = 0 if u1 - u0 > v1 - v0 else 90
    third = u0 + (u1 - u0) * 0.4 if a == 0 else v0 + (v1 - v0) * 0.4

    def stack(u, v, i, j):
        if (u if a == 0 else v) < third:
            f = lambda x, s: D.spot("auto_books", *((u + s * 0.02, v + x) if a == 0 else (u + x, v + s * 0.02)), (90 if s > 0 else 270) if a == 0 else (180 if s > 0 else 0), tint=wood)
            return sum(bool(f(x, s)) for x in (-0.96, 0, 0.96) for s in (1, -1)) > 0
        t = D.spot("auto_table_long" if r.area > 60 else "auto_table_meet", u, v, a, tint=wood)
        around(D, t, "auto_woodchair", None, wood, pitch=0.8, laid="auto_laid_books")
        return bool(t)
    D.field(3.0 if a == 0 else 4.4, 4.4 if a == 0 else 3.0, stack)
    if r.area > 60:                                   # armchairs in the corners that stay free
        for x, y in ((u1 - 2.1, v0 + 2.0), (u1 - 2.1, v1 - 2.0), (u0 + 2.1, v1 - 2.0)):
            settle(P, D, c, x, y, 0, big=False)
    basics(P, D, c, prints=1, plants=2, exting=True)


# ---- art and design --------------------------------------------------------------------------------------

@use("paint", cat="studio", h=None, name="painting studio")
def paint(P, D, c):
    r = D.r
    lights(P, D, c)
    wood = any_of(D, "woods")
    hues = lambda: any_of(D, "pots")

    def place(u, v, i, j):
        p = D.spot("auto_easel", u, v, D.rng.randint(0, 7) * 45, tint=hues(), tint2=any_of(D, "paints"))
        if p and (i + j) % 2:
            D.at(p, "auto_stool", 0.1, 0.85, tint=wood)
        if p and (i * 3 + j) % 5 == 0:
            D.at(p, "auto_cart_paint", 0.85, 0.35, 30)
        return bool(p)
    D.field(2.5, 2.4, place, most=70)
    blank = sides(D)[0]
    for e in blank[:3]:
        D.wall("auto_rack_canvas", "corner", e, front=0.9)
        along(D, "auto_painting", e, gap=1.0, front=0, most=5, tint=hues(), tint2=any_of(D, "paints"))
    D.wall("auto_sink", "any", blank or None, front=0.8)
    D.wall("auto_sink", "corner", blank or None, front=0.8) if r.area > 120 else None
    basics(P, D, c, exting=True)


@use("draw", cat="studio", h=None, name="drawing studio")
def draw(P, D, c):
    r = D.r
    lights(P, D, c)
    wood = any_of(D, "woods")
    u0, v0, u1, v1 = r.rect
    m, W, H = ((u0 + u1) / 2, (v0 + v1) / 2), u1 - u0, v1 - v0
    long_ = max(W, H)
    near = [m] if long_ < 11.5 or min(W, H) < 6 else [(m[0] + s * W / 4 * (W >= H), m[1] + s * H / 4 * (W < H)) for s in (-1, 1)]
    for q in [D.middle(2.2, 2.2, near=p) for p in near]:
        if not q:
            continue
        u, v = q[:2]                                  # donkeys round a stage with a still life
        D.spot("auto_window_stage", u, v, 20, tint=wood, tint2=any_of(D, "seats"))
        n = max(8, min(26, int(r.area / 5 / len(near))))
        for k in range(n):
            ring = 2.5 if k % 2 else 3.7
            x = 2 * math.pi * k / n
            D.spot("auto_donkey" if k % 3 else "auto_easel", u + ring * math.cos(x), v + ring * math.sin(x), rot_of((-math.cos(x), -math.sin(x))) + (0 if k % 3 else 180), tint=wood, tint2=any_of(D, "paints"))
    for e in sides(D)[0][:3]:
        along(D, "auto_pinup", e, gap=0.8, front=0, most=4, tint=any_of(D, "pots"))
        D.wall("auto_drawers_flat", "corner", e, front=0.8, tint=wood)
    D.wall("auto_rack_canvas", "corner", front=0.8)
    D.wall("auto_sink", "any", sides(D)[0] or None, front=0.7)
    for _ in range(int(r.area / 40)):
        corner(D, ("auto_chairs_stacked", "auto_easel", "auto_figure")[_ % 3], any_of(D, "pots"), any_of(D, "paints"))
    basics(P, D, c, exting=True)


@use("design", cat="studio", h=None, name="design studio")
def design(P, D, c, part="auto_desk_draft"):
    """Every student has a table; models and sheets wherever there is a place."""
    r = D.r
    lights(P, D, c)
    wood, cloth = any_of(D, "woods"), any_of(D, "seats")
    u0, v0, u1, v1 = r.rect
    a = 0 if u1 - u0 > v1 - v0 else 90

    def pair(u, v, i, j):
        if (i * 5 + j * 3) % 8 == 6:
            t = D.spot("auto_table_bench", u, v, a, tint=wood)
            if t:
                D.on(t, "auto_model", D.rng.uniform(-0.3, 0.3), 0, top=0.9, tint=any_of(D, "paints"), tint2=any_of(D, "pots"))
                D.at(t, "auto_stool", -0.6, 0.75, tint=wood)
                D.at(t, "auto_stool", 0.5, -0.75, tint=wood)
            return bool(t)
        n = 0
        for x in (-0.72, 0.72):
            du, dv = (x, 0) if a == 0 else (0, x)
            p = D.spot(part, u + du, v + dv, a + 180 * (j % 2), tint=wood, tint2=cloth)
            if p:
                n += 1
                D.at(p, "auto_stool" if part == "auto_desk_draft" else "auto_chair", D.rng.uniform(-0.15, 0.15), 0.78, 180, tint=wood if part == "auto_desk_draft" else cloth)
        return n > 0
    D.field(3.3, 2.3, pair, a=a, most=60)
    for e in sides(D)[0][:4]:
        along(D, "auto_pinup", e, gap=0.5, front=0, most=4, tint=any_of(D, "pots"))
    D.wall("auto_drawers_flat", "corner", front=0.8, tint=wood)
    D.wall("auto_sink", "corner", sides(D)[0] or None, front=0.8)
    D.wall("auto_plotter", "corner", front=0.8)
    basics(P, D, c, exting=True)


@use("model", cat="studio", h=None, name="model workshop")
def model(P, D, c):
    r = D.r
    lights(P, D, c)
    wood = any_of(D, "woods")

    def one(u, v, i, j):
        t = D.spot("auto_table_cutting" if (i + j) % 3 == 0 else "auto_table_bench", u, v, 0, tint=wood)
        if t:
            top = D.box(t["part"])[3] if t["part"] == "auto_table_cutting" else 0.9
            D.on(t, "auto_model", -0.3, 0.05, top=0.9, tint=any_of(D, "paints"), tint2=any_of(D, "pots")) if t["part"] != "auto_table_cutting" else None
            for x in (-0.55, 0.55):
                D.at(t, "auto_stool", x, D.box(t["part"])[5] + 0.28, tint=wood)
                D.at(t, "auto_stool", x, D.box(t["part"])[4] - 0.28, tint=wood)
        return bool(t)
    D.field(3.4, 2.9, one, most=24)
    for e in sides(D)[0][:4]:
        along(D, ("auto_rack", "auto_tools", "auto_cupboard"), e, gap=0.4, front=0.8, most=4, tint=any_of(D, "paints"))
    D.wall("auto_laser", "corner", front=0.8, tint=any_of(D, "paints"))
    basics(P, D, c, exting=True)


@use("sculpt", cat="studio", h=None, name="sculpture studio")
def sculpt(P, D, c):
    r = D.r
    lights(P, D, c, "auto_bay", 4.4, 4.4, P.look["metal"])
    wood = any_of(D, "woods")

    def one(u, v, i, j):
        k = (i + 2 * j) % 4
        if k == 0:
            return bool(D.spot("auto_figure", u, v, D.rng.randint(0, 90)))
        if k == 1:
            return bool(D.spot("auto_wheel", u, v, 90 * (i % 4), tint=any_of(D, "paints"), tint2=wood))
        t = D.spot("auto_bench_sculpt", u, v, 0, tint=wood)
        if t:
            D.at(t, "auto_stool", 0.4, D.box("auto_bench_sculpt")[5] + 0.3, tint=wood)
        return bool(t)
    D.field(2.9, 2.8, one, most=40)
    for part in ("auto_kiln", "auto_kiln", "auto_bins_clay"):
        corner(D, part, gap=0.25)
    for e in sides(D)[0][:3]:
        along(D, "auto_rack", e, gap=0.5, front=0.8, most=4)
    D.wall("auto_sink", "any", sides(D)[0] or None, front=0.8)
    D.wall("auto_photo_row", "any", front=0)
    basics(P, D, c, exting=True)


@use("print", cat="studio", h=None, name="print studio")
def prints(P, D, c):
    r = D.r
    lights(P, D, c)
    wood = any_of(D, "woods")
    parts = ("auto_press", "auto_table_screen", "auto_table_bench", "auto_table_screen")

    def one(u, v, i, j):
        t = D.spot(parts[(i + j * 2) % 4], u, v, 0, tint=wood, tint2=any_of(D, "pots"))
        return bool(t)
    D.field(2.9, 2.8, one, most=24)
    for e in sides(D)[0][:4]:
        along(D, ("auto_type_case", "auto_rack_drying", "auto_drawers_flat"), e, gap=0.5, front=0.8, most=4, tint=wood)
        D.wall("auto_painting", "any", e, front=0, tint=any_of(D, "pots"), tint2=any_of(D, "paints"))
    D.wall("auto_sink", "corner", sides(D)[0] or None, front=0.8)
    basics(P, D, c, exting=True)


@use("photo", cat="studio", h=None, name="photo studio", wall="auto_white_matt")
def photo(P, D, c):
    """A paper sweep with lamps on stands, a table for the camera's things."""
    r = D.r
    lights(P, D, c)
    e, t, w = teaching_wall(D, 3)
    with D.I.on_wall(r, e, None) as m:
        n, y1 = 6, min(r.h - 0.25, 3.0)
        pts = [(0.35, y1), (0.35, 0.7)] + [(0.35 + 0.6 * (1 - math.cos(math.pi / 2 * k / n)), 0.7 - 0.69 * math.sin(math.pi / 2 * k / n)) for k in range(1, n + 1)] + [(min(3.4, D.deep(e) - 1.2), 0.01)]
        for (z0, a0), (z1, a1) in zip(pts, pts[1:]):
            m.quad("auto_white_matt", (-1.35, a1, z1), (1.35, a1, z1), (1.35, a0, z0), (-1.35, a0, z0))
        m.rod("steel", (-1.6, y1, 0.33), (1.6, y1, 0.33), 0.035, 6, True)
        for x in (-1.6, 1.6):
            m.box("steel_dark", x - 0.02, 0, 0.3, x + 0.02, y1 + 0.1, 0.36)
    L = r.edge(e)[2]
    for s in (1, -1):
        p = stand(D, "studio_light" if "studio_light" in D.I.kit.parts else "auto_stands", e, L / 2 + s * 2.1, 2.5, -s * 40 + 180)
    p = stand(D, "auto_stool", e, L / 2, 1.9, tint=any_of(D, "woods"))
    for x in [x for x in sides(D)[0] if x != e][:3]:
        along(D, ("auto_cupboard", "auto_table_bench", "auto_rack"), x, gap=0.6, front=0.8, most=3, tint=any_of(D, "woods"))
    if r.area > 60:                                    # a large studio: a second set, free walls, a sofa to wait on
        q = D.middle(4.2, 4.2, margin=0.4)
        if q:
            u, v, _ = q
            D.I._place(r, "auto_rug", u, v, r.y, 0, any_of(D, "pots"), any_of(D, "paints"), False, "floor")
            D.spot("auto_armchair", u, v + 0.2, 0, tint=any_of(D, "seats"))
            D.spot("auto_plant", u + 1.0, v + 0.5, tint=any_of(D, "pots"))
            for s in (-1, 1):
                D.spot("auto_stands", u + 1.9 * s, v - 1.5, 30 * s)
            D.spot("auto_wall_free", u, v + 1.7, 0, tint=any_of(D, "pots"))
        settle(P, D, c, r.rect[2] - 2.4, r.rect[1] + 2.4, 0)
        for part in ("auto_flightcase", "auto_rail_clothes", "auto_ladder", "auto_flightcase", "auto_cart_paint"):
            corner(D, part, any_of(D, "seats"), gap=0.25)
    tables(P, D, c, "auto_table_meet", "auto_shell", (4.0, 3.4), most=1 + int(r.area / 50))
    wall_things(P, D, c, ("auto_photo_row", "auto_print"), 3)
    basics(P, D, c, blinds=True, exting=True)


@use("sew", cat="studio", h=None, name="textile studio")
def sew(P, D, c):
    r = D.r
    lights(P, D, c)
    wood = any_of(D, "woods")

    def one(u, v, i, j):
        if (i + j) % 3 == 0:
            return bool(D.spot("auto_figurine", u, v, 30 * i, tint=any_of(D, "seats")))
        t = D.spot("auto_table_cutting", u, v, 0, tint=wood, tint2=any_of(D, "seats"))
        if t:
            D.at(t, "auto_stool", 0.5, D.box("auto_table_cutting")[5] + 0.28, tint=wood)
        return bool(t)
    D.field(2.9, 2.6, one, most=30)
    for e in sides(D)[0][:4]:
        along(D, ("auto_rug_roll", "auto_rack", "auto_pinup"), e, gap=0.5, front=0.7, most=4, tint=any_of(D, "pots"))
    basics(P, D, c, exting=True)


@use("gallery", cat="hall", h=None, door="glass", glimpse=0, wall="auto_white_matt", lamps="always", name="gallery")
def gallery(P, D, c, walls=True):
    """Paintings along the walls and on free-standing ones, pieces on plinths and on the floor, benches."""
    r = D.r
    lights(P, D, c, "auto_track", 3.2, 3.0)
    hue = lambda i=0: any_of(D, "pots")
    big = r.area > 90
    k = 0

    def one(u, v, i, j):
        nonlocal k
        k += 1
        q = (i + j * 2) % 4
        if walls and big and q in (0, 2):
            p = D.spot("auto_wall_free", u, v, 0 if q == 0 else 90)
            for s in (0, 180):
                if p:
                    D.at(p, "auto_painting", 0, D.box("auto_wall_free")[5] * (1 if s == 0 else -1), s, keep=False, force=True, tint=hue(), tint2=any_of(D, "paints"))
            return bool(p)
        if q == 1:
            return bool(D.spot("auto_bench", u, v, 0, tint=any_of(D, "woods")))
        part = ("auto_art_loop", "auto_art_stack", "auto_art_tall")[k % 3]
        if part == "auto_art_tall" or r.area > 160 and k % 2:
            return bool(D.spot(part, u, v, 20 * k, tint=hue()))
        p = D.spot("auto_plinth", u, v, 0)
        if p:
            D.on(p, part, top=D.box("auto_plinth")[3], turn=20 * k, tint=hue())
        return bool(p)
    D.field(4.4, 4.0, one, most=26)
    for e in range(len(r.ring)):
        if r.edge(e)[2] > 2.4:
            along(D, "auto_painting", e, gap=1.4 if big else 0.8, front=0, most=7, lo=0.5, tint=lambda i: any_of(D, "pots"), tint2=lambda i: any_of(D, "paints"))
    basics(P, D, c, clock=False, exting=True, bin_=False, blinds=True)


@use("crit", cat="studio", h=None, way=True, name="pin-up space")
def crit(P, D, c):
    """Where work is hung and talked over: sheets on the walls, stools and chairs in loose rows."""
    r = D.r
    lights(P, D, c, "auto_track", 3.0, 3.0)
    for e in range(len(r.ring)):
        if r.edge(e)[2] > 3.8:
            along(D, "auto_pinup", e, gap=0.35, front=0, most=5, tint=any_of(D, "pots"))
    e = max(sides(D)[0] or [0], key=lambda e: r.edge(e)[2])
    f, L, a = D.frame(e)
    cloth = any_of(D, "seats")
    for j in range(3):
        for i in range(min(9, int((L - 2) / 0.75))):
            u, v = f(L / 2 + (i - (min(9, int((L - 2) / 0.75)) - 1) / 2) * 0.75, 2.6 + j * 0.95)
            D.spot("auto_shell" if j else "auto_stool", u, v, a + D.rng.randint(-14, 14), tint=cloth)
    corner(D, "auto_chairs_stacked", cloth)
    corner(D, "auto_chairs_stacked", cloth)
    basics(P, D, c, blinds=True, exting=True, plants=1)
