"""The ground floor of the old hotel at 91 Bay State Road as it is since the two renovations (2013 and 2023): pale and light, oak and
cobalt blue, nothing left of the dark panels. Drawn after the published photographs and the architect's drawing of the floor; what is
READ, PHOTO and ESTIMATE stands in refs/survey/dorms-inside.md.

    west wing   television lounge to the street; lift lobby; letters, washrooms; the laundry, an aisle; two rooms for bicycles
    the link    the lobby with its desk, two islands of sofas under lamps of orange wood, French doors in the axis of the front door
    behind it   the common room, an L: tables along the windows to the court, a long table, and in the east wing the oak wall with the
                fire, sofas, the piano, round tables
    east wing   a room for this and that, an office, a seminar room, the kitchen

In truth the common room lies in the court behind the lobby, under a roof of its own. Our outside has an open court there, so the room
takes the back of the link and of the east wing: the same doors lead to it, and it has nearly the same size.
"""
import math

from . import _dorm_rooms as d
from ._food_kit import fin, table
from ._hotel_ninth import screen
from ._materials import M

MATERIALS = {
    "hotel_plank": M((168, 159, 146), "boards", 0.2, 0.05, 0.25),          # tiles that look like pale planks
    "hotel_cork": M((164, 152, 134), "carpet"), "hotel_rug": M((88, 70, 56), "carpet"),
    "hotel_vinyl": M((188, 177, 157), "tile", 0.305, 0.03, 0.25), "hotel_tile": M((176, 167, 152), "tile", 0.45, 0.03, 0.2),
    "hotel_lino": M((146, 152, 146), "tile", 0.61, 0.02, 0.2), "hotel_mosaic": M((156, 190, 118), "tile", 0.05, 0.22, 0.35),
    "hotel_oak": M((198, 148, 90), "wood", gloss=0.15), "hotel_oak_joint": M((150, 106, 60)), "hotel_ash": M((222, 190, 142), "wood", gloss=0.12),
    "hotel_cobalt": M((18, 66, 172), gloss=0.6), "hotel_white": M((243, 242, 238), gloss=0.25), "hotel_black": M((30, 30, 33), gloss=0.5),
    "hotel_ribbon": M((226, 118, 38), "wood", glow=0.45), "hotel_ribbon_in": M((255, 176, 84), glow=0.9), "hotel_fire": M((255, 158, 60), glow=0.9, glow_on="always"),
    "hotel_drum": M((250, 243, 226), glow=0.95), "hotel_drum_band": M((198, 178, 132), glow=0.5), "hotel_drop": M((52, 104, 190), glow=0.35, gloss=0.6),
}
WALL, WARM = "#CCC8BA/plaster", "#D0C7B5/plaster"
OAK, COBALT, RED, PURPLE, BEIGE, NAVY, CHAR, ORANGE = "#C6945A", "#1E48B0", "#B3302C", "#6A3F78", "#C2A982", "#272C5C", "#56555B", "#DE5A22"
WHITE, OLIVE = "#F1F0EC", "#8C8871"
LOBBY_V, ROOM_V = 15.6, 15.72                                          # the wall between the lobby and the common room
AXIS = 21.4                                                            # of the front door


def one_way_in(b):
    """The generator put a door on the end of the east wing. The photographs show windows there, and so does our outside, where that door was
    taken away; its record is still in facades.json, with slits of glass beside it that are brick up close. The way in is in the court."""
    b.doors[:] = [d_ for d_ in b.doors if d_.v > 3]
    b.windows[:] = [w for w in b.windows if w.storey or w.w > 0.4]


def ground(I, b, P, stay, back):
    """Every room of the floor. Returns the two halls that have a lift. stay: how a door is that nobody opens; back: the finish of the
    rooms behind."""
    white = "trim_white"
    pale = fin("hotel_plank", WALL, "ceiling_white", white, dado=(WALL, 0.95), crown=white)
    soft = fin("hotel_cork", WARM, "ceiling_grid", white, dado=(WARM, 0.95), crown=white, h=3.6)
    plain = fin("hotel_vinyl", "#DAD5C7/plaster", "ceiling_grid", "trim_dark", h=3.0)
    wet = fin("tile_grey", "#E8EAE8/plaster", "ceiling_white", "trim_grey", h=2.7)
    panes = dict(leaf="door_panel", style="glass", glazed=0.8)
    glass = dict(leaf="door_glass", style="glass", glazed=1.0)
    # ---- the link and the common room behind it
    lobby = P.room(0, "lobby", "hall", (12.72, 7.0, 30.2, LOBBY_V), hall, opts=pale)
    common = P.room(0, "common room", "room", None, commons, opts=soft, poly=[(12.72, ROOM_V), (30.32, ROOM_V), (30.32, 13.62), (36.4, 13.62), (36.4, 19.72), (44.0, 19.72), (44.0, 34.0), (29.0, 34.0), (29.0, 21.0), (12.72, 21.0)])
    I.entry(lobby, b.doors[0], glazed=1.0, style="glass")
    P.door(lobby, common, at=AXIS, w=1.7, h=2.35, leaves=2, **panes)
    for s in (-1, 1):
        P.door(lobby, common, at=AXIS + s * 7.25, w=1.5, h=2.3, leaves=2, **panes)
        sidelight(I, lobby, common, AXIS + s * 1.34)
    # ---- the west wing
    front = P.room(0, "television room", "room", (None, None, 12.6, 6.9), television, opts=dict(soft, h=3.95, ceil_mat="ceiling_white"))
    lift = P.room(0, "lift lobby", "hall", (5.5, 7.02, 12.6, 12.9), lifts, "left", (10.65,), opts=pale)
    office = P.room(0, "office", "room", (None, 9.9, 5.38, 12.9), d.work_room, OAK, 1, COBALT, opts=soft)
    mail = P.room(0, "mail room", "room", (7.0, 13.02, 12.6, 19.6), letters, opts=dict(plain, floor_mat="hotel_plank"))
    wc = [P.room(0, "washroom", "bath", q, d.washroom, 3, opts=wet) for q in ((None, 13.02, 6.88, 16.24), (None, 16.36, 6.88, 19.6))]
    wash = P.room(0, "laundry", "cellar", (None, 19.72, 12.6, 23.4), laundry, opts=plain)
    bikes = [P.room(0, "bicycle room", "cellar", q, d.bicycles, *a, opts=back) for q, a in (((None, 23.52, 12.6, 26.4), ((("front", 2.6), ("front", 5.4), ("front", 10.6)), 1)), ((None, 26.52, 12.6, None), ((("front", 3.0), ("right", 30.0)), 4)))]
    arch = I.opening(lobby, lift, at=11.85, w=1.8, h=2.95, frame=None)
    I.arch(arch, 0.9, "round", case=white, w=0.16, d=0.05, n=10)
    P.door(front, lift, at=9.0, w=1.6, h=2.3, leaves=2, **panes), P.door(office, lift, at=12.2, w=0.9, **stay), P.gap(mail, lift, at=11.0, w=1.6, h=2.4)
    for r, at in zip(wc, (14.2, 18.5)):
        P.door(r, mail, at=at, w=0.92, leaf="door_oak", style="flush")
    P.door(mail, wash, at=8.0, w=0.95, leaf="door_oak", style="vision"), P.door(wash, bikes[0], at=8.0, w=1.0, leaf="door_oak", style="vision"), P.door(bikes[0], bikes[1], at=8.0, w=1.0, leaf="door_oak", style="vision")
    # ---- the east wing: nobody comes in here from the street (one_way_in())
    many = P.room(0, "multipurpose room", "room", (33.2, None, None, 6.4), purposes, opts=soft)
    office2 = P.room(0, "office", "room", (30.2, None, 33.08, 6.4), d.work_room, OAK, 1, COBALT, opts=soft)
    mid = P.room(0, "east lobby", "hall", (30.32, 6.52, 36.4, 13.5), lifts, "left", (), opts=pale)
    P.gap(lobby, mid, at=10.9, w=2.0, h=2.8), P.door(many, mid, at=34.9, w=1.6, h=2.3, leaves=2, **panes), P.gap(mid, common, at=35.3, w=1.6, h=2.6)
    P.door(office2, mid, at=31.6, w=0.88, **stay)
    seminar = P.room(0, "seminar room", "room", (36.52, 6.52, None, 10.4), seminars, opts=dict(soft, h=3.2))
    P.door(seminar, mid, at=8.4, w=0.95, **glass)
    kitchen = P.room(0, "shared kitchen", "kitchen", (36.52, 13.5, None, 19.6), cook, opts=fin("hotel_tile", "#CFD0C9/plaster", "ceiling_grid", white, h=3.0))
    P.door(common, kitchen, at=16.2, w=1.0, **glass)
    return lift, mid


def sidelight(I, a, b, at, w=0.5, sill=0.82, h=1.53):
    """Panes in white bars beside a door, over a panel."""
    o = I.opening(a, b, at=at, w=w, h=h, y=a.y + sill, frame="trim_white")
    m, g = o.trim, -o.gap / 2
    m.sheet("glass", (0, o.y0, g), (w, o.y0, g), (w, o.y1, g), (0, o.y1, g))
    m.box("trim_white", w / 2 - 0.012, o.y0, g - 0.015, w / 2 + 0.012, o.y1, g + 0.015, "-y+y")
    for i in range(1, 5):
        y = o.y0 + h * i / 5
        m.box("trim_white", 0, y - 0.012, g - 0.015, w, y + 0.012, g + 0.015, "-x+x")


# ---- pieces drawn for one place ---------------------------------------------------------------------------------------------

def place(u, v, rot, x, z):
    c, s = math.cos(math.radians(rot)), math.sin(math.radians(rot))
    return u + x * c + z * s, v + x * s - z * c


def stands(D, u, v, rot, x0, z0, x1, z1, h, y=0.0):
    """A box of a drawn piece that one bumps into, also for what is put down after it."""
    p, q = place(u, v, rot, x0, z0), place(u, v, rot, x1, z1)
    rect = (min(p[0], q[0]), min(p[1], q[1]), max(p[0], q[0]), max(p[1], q[1]))
    D.I.solid(D.r, rect, y, h)
    D._block([(rect[0], rect[1]), (rect[2], rect[1]), (rect[2], rect[3]), (rect[0], rect[3])], D.r.y + y, D.r.y + h)


def on(D, part, u, v, y, rot=0, **t):
    D.I.put(D.r, part, u, v, rot, y=y, loose=True, **t)


def board_table(D, u, v, rot, w=2.6, d_=0.62, h=0.76, slabs=2, solid=True):
    """A white top in an edge of oak on slabs of oak that go down to the floor."""
    with D.I.frame(D.r, u, v, rot) as m:
        m.box("hotel_ash", -w / 2, h - 0.055, -d_ / 2, w / 2, h - 0.004, d_ / 2)
        m.box("hotel_white", -w / 2 + 0.03, h - 0.004, -d_ / 2 + 0.03, w / 2 - 0.03, h, d_ / 2 - 0.03, "-y")
        for i in range(slabs):
            x = -w / 2 + 0.035 + (w - 0.07) * i / (slabs - 1)
            m.box("hotel_ash", x - 0.035, 0, -d_ / 2, x + 0.035, h - 0.055, d_ / 2, "+y-y")
    stands(D, u, v, rot, -w / 2, -d_ / 2, w / 2, d_ / 2, h, 0.0 if w < 3 else 0.62)
    if w >= 3:
        for i in range(slabs):
            x = -w / 2 + 0.035 + (w - 0.07) * i / (slabs - 1)
            stands(D, u, v, rot, x - 0.04, -d_ / 2, x + 0.04, d_ / 2, h)


def taken(D, side, at, w, y0=0.0, y1=3.9):
    """Nothing small hangs on this stretch of a wall."""
    e, t = D.I._on_wall(D.r, side, at)
    D.hung.append((e, t - w / 2, t + w / 2, D.r.y + y0, D.r.y + y1))


def blue_glass(D, side, at, w, y0, y1, n=2):
    """Sheets of cobalt glass on a wall, a thin steel line between them."""
    taken(D, side, at, w + 0.1)
    with D.I.on_wall(D.r, side, at) as m:
        for i in range(n):
            x = -w / 2 + w * i / n
            m.box("hotel_cobalt", x + 0.006, y0, 0.0, x + w / n - 0.006, y1, 0.035, "-z")
        m.box("trim_grey", -w / 2, y0 - 0.03, 0, w / 2, y0, 0.04, "-z"), m.box("trim_grey", -w / 2, y1, 0, w / 2, y1 + 0.03, 0.04, "-z")


def ribbons(D, u, v, y, turn, r=0.42):
    """A lamp of bent strips of orange wood, light between them."""
    m, r_ = D.I.mesh(D.r), D.r
    n = 9
    for k in range(4):
        h0, wide, a0 = y + 0.075 * k, 0.085, math.radians(turn + 37 * k)
        ring = []
        for i in range(n):
            a = a0 + 2 * math.pi * i / n
            q = r * (1.0 + 0.16 * math.sin(3 * a + k)) * (1.12 - 0.08 * k)
            ring.append((u + q * math.cos(a) * 1.35, v + q * math.sin(a) * 0.72, r_.y + h0 + 0.05 * math.sin(2 * a + 1.3 * k)))
        for (x0, z0, y0), (x1, z1, y1) in zip(ring, ring[1:] + ring[:1]):
            m.quad("hotel_ribbon", (x0, y0, z0), (x1, y1, z1), (x1, y1 + wide, z1), (x0, y0 + wide, z0))
            m.quad("hotel_ribbon_in", (x1, y1, z1), (x0, y0, z0), (x0, y0 + wide, z0), (x1, y1 + wide, z1))
    m.rod("trim_black", (u, r_.y + y + 0.2, v), (u, r_.y + r_.h, v), 0.006, 3)
    D.I.light(r_, u, v, y - 0.1, 0.8)


def drum(D, u, v, y=2.75, r=0.62):
    """A wide round lamp of pale cloth with a patterned band."""
    m, y = D.I.mesh(D.r), D.r.y + y
    m.lathe("hotel_drum", u, v, [(r, y), (r, y + 0.15)], 18), m.lathe("hotel_drum_band", u, v, [(r + 0.004, y + 0.10), (r + 0.004, y + 0.2)], 18, caps=False)
    for a in (30, 150, 270):
        p = u + 0.5 * r * math.cos(math.radians(a)), v + 0.5 * r * math.sin(math.radians(a))
        m.rod("ninth_leg", (p[0], y + 0.15, p[1]), (u, D.r.y + D.r.h, v), 0.005, 3)
    D.I.light(D.r, u, v, y - D.r.y - 0.12, 1.1)


def lights(D, part, pts):
    for u, v in pts:
        if D.r.holds((u, v)):
            D.I.ceil_put(D.r, part, u, v, loose=True)


def grid(us, vs):
    return [(u, v) for u in us for v in vs]


# ---- the lobby ------------------------------------------------------------------------------------------------------------------

def hall(D):
    """In the axis of the front door the French doors to the common room; the desk of oak and blue glass; on both sides an island: a long
    table, dark grey sofas, orange chairs, over it three lamps of orange wood."""
    I, r = D.I, D.r
    v = 10.55
    for u in (15.6, 19.2, 22.9, 26.5):                                  # the four columns, the one by the desk cased in oak
        oak = u < 16
        w = 0.27 if oak else 0.21
        I.item(r, (u - w, v - w, 0, u + w, v + w, r.h), "hotel_oak" if oak else WALL, skip="+y")
        I.item(r, (u - w - 0.03, v - w - 0.03, 0, u + w + 0.03, v + w + 0.03, 0.16), "trim_white", solid=False)
        I.item(r, (u - w - 0.04, v - w - 0.04, r.h - 0.22, u + w + 0.04, v + w + 0.04, r.h), "trim_white", solid=False, skip="+y")
        D._block([(u - w, v - w), (u + w, v - w), (u + w, v + w), (u - w, v + w)], r.y, r.y + r.h)
    m = I.mesh(r)
    m.box("ceiling_white", 12.72, r.y + r.h - 0.2, v - 0.2, 30.2, r.y + r.h, v + 0.2, "+y-x+x")            # the beam over them
    blue_glass(D, "left", 8.8, 2.6, 0.12, 3.1, 3), blue_glass(D, "right", 8.4, 2.4, 0.12, 2.9, 2)
    # the desk: three sides of oak, a blue line round them
    u, v, rot, w, h = 15.35, 8.6, 90, 2.5, 1.06
    with I.frame(r, u, v, rot) as f:
        def side(x0, z0, x1, z1, faces):
            f.box("trim_grey", x0 + 0.04 * (x0 < 0 and x1 - x0 > 0.6), 0, z0, x1, 0.1, z1, "+y")
            for mat, y0, y1, g in (("hotel_oak", 0.1, 0.76, 0), ("hotel_cobalt", 0.76, 0.85, -0.012), ("hotel_oak", 0.85, h - 0.035, 0)):
                f.box(mat, x0 - g, y0, z0 - g, x1 + g, y1, z1 + g, "-y" if y0 > 0.1 else "")
            f.box("#D8CDB8/plain", x0 - 0.02, h - 0.035, z0 - 0.02, x1 + 0.02, h, z1 + 0.02)
        side(-w / 2, 0.75, w / 2, 1.05, "f"), side(-w / 2, -0.75, -w / 2 + 0.28, 0.75, "l"), side(w / 2 - 0.28, -0.75, w / 2, 0.75, "r")
        f.box("hotel_cobalt", -w / 2 + 0.45, 0.14, 1.05, 0.35, 0.72, 1.062, "-z")                              # the blue field in its front
        f.box("#D8CDB8/plain", -w / 2 + 0.28, 0.71, 0.12, w / 2 - 0.28, 0.745, 0.75), f.box("hotel_oak", -0.3, 0.1, 0.2, -0.26, 0.71, 0.75, "+y-y")
    for x0, z0, x1, z1 in ((-w / 2, 0.75, w / 2, 1.05), (-w / 2, -0.75, -w / 2 + 0.28, 0.75), (w / 2 - 0.28, -0.75, w / 2, 0.75)):
        stands(D, u, v, rot, x0, z0, x1, z1, h)
    stands(D, u, v, rot, -w / 2 + 0.28, 0.12, w / 2 - 0.28, 0.75, 0.745, 0.6)
    for x, part, t in ((-0.55, "computer_set", 180), (0.75, "phone", 180)):
        p = place(u, v, rot, x, 0.46)
        on(D, part, *p, 0.745, rot + t)
    D.spot("chair_task", *place(u, v, rot, -0.5, -0.32), rot + 6, tint="#2E2D2D")
    on(D, "flowers", *place(u, v, rot, 1.05, 0.9), h), on(D, "papers", *place(u, v, rot, 0.2, 0.9), h, 190)
    # the two islands
    for s in (-1, 1):
        c = AXIS + s * 4.15
        I.item(r, (c - 2.35, 11.65, 0, c + 2.35, 15.3, 0.012), "hotel_rug", solid=False)
        board_table(D, c, 12.1, 0)
        D.spot("dorm_sofa", c, 12.98, 180, tint=CHAR, tint2="#5E5D63"), D.spot("dorm_sofa", c + s * 1.55, 14.45, 270 if s > 0 else 90, tint=CHAR, tint2="#5E5D63")
        t = D.spot("table_coffee", c + s * 0.1, 14.3, 90, tint=WHITE)
        D.on(t, "books_open" if s < 0 else "books_pile", 0.1, 0, 30)
        for k, v_ in enumerate((13.85, 14.75)):
            D.spot("chair_lounge", c - s * 1.75, v_, (90 if s > 0 else 270) + (8 if k else -8) * s, tint=ORANGE, tint2="#D9B27C")
        for x, v_, y, a in ((-0.75, 13.2, 2.35, 10), (0.35, 13.4, 2.5, 60), (-0.1, 14.3, 2.3, 120)):
            ribbons(D, c + x, v_, y, a)
        on(D, "laptop", c - 0.7, 12.16, 0.76, 0), on(D, "cup_paper", c + 0.5, 12.02, 0.76)
        screen(I, r, AXIS + s * 3.75, LOBBY_V, 0, 1.35, 1.45), taken(D, "back", AXIS + s * 3.75, 1.5)
        for x in (2.35, 5.45):
            d.fix(D, "sconce_up", "back", AXIS + s * x, front=0, y=0.15)
    portal(D, AXIS, LOBBY_V, 0)
    # by the front windows: chairs of oak with red seats round a white table, one that rocks
    u, v, y = 26.6, 8.75, r.y
    m = I.mesh(r)
    m.cyl("hotel_white", u, v, y + 0.4, y + 0.43, 0.55, n=18)
    for k in range(3):
        a, b = math.cos(math.radians(30 + 120 * k)), math.sin(math.radians(30 + 120 * k))
        m.rod("hotel_oak", (u + 0.4 * a, y, v + 0.4 * b), (u + 0.32 * a, y + 0.4, v + 0.32 * b), 0.028, 4)
    I.solid(r, (u - 0.42, v - 0.42, u + 0.42, v + 0.42), 0, 0.43), D._block([(u - 0.5, v - 0.5), (u + 0.5, v - 0.5), (u + 0.5, v + 0.5), (u - 0.5, v + 0.5)], y, y + 0.43)
    on(D, "books_open", u - 0.15, v, 0.43, 15)
    for x, z, a in ((-0.75, 0.9, 150), (0.75, 0.9, 210), (-0.75, -0.9, 30), (0.75, -0.9, -30)):
        D.spot("chair_lounge", *place(u, v, 0, x, z), a, tint=RED, tint2="#C98F54")
    D.spot("generic_chair_rocking", 29.2, 8.2, 285, tint="#C98F54")
    D.wall("plant_snake", "corner", D.side("right"), front=0, tint="#E8E4DA")
    D.spot("doormat", AXIS, 7.75, 0)
    lights(D, "downlight", grid((14.2, 17.3, AXIS, 25.5, 28.6), (8.6, 12.2, 14.9)))
    ends(D)


def ends(D, exit_=True):
    d.ends(D, hooks=(), exit_=exit_)


def portal(D, u, v, rot):
    """Round the doors in the axis: white pilasters, a beam, over it half a wheel of glass."""
    taken(D, "front" if rot else "back", u, 3.8)
    with D.I.frame(D.r, u, v, rot) as m:
        for x in (-1.72, -0.96, 0.96, 1.72):
            m.box("trim_white", x - 0.07, 0, 0, x + 0.07, 2.42, 0.05, "-z-y")
        m.box("trim_white", -1.84, 2.42, 0, 1.84, 2.56, 0.08, "-z")
        n, R = 10, 0.92
        q = [(R * math.cos(math.pi * i / n), 2.56 + R * math.sin(math.pi * i / n)) for i in range(n + 1)]
        for (x0, y0), (x1, y1) in zip(q, q[1:]):
            m.tri("glass_frosted", (0, 2.56, 0.02), (x0, y0, 0.02), (x1, y1, 0.02))
            k = 1.13
            a0, a1 = (x0 * k, 2.56 + (y0 - 2.56) * k), (x1 * k, 2.56 + (y1 - 2.56) * k)
            m.quad("trim_white", (x0, y0, 0.05), (*a0, 0.05), (*a1, 0.05), (x1, y1, 0.05))
        for i in range(1, n, 1):
            x, y = q[i]
            m.rod("hotel_oak_joint", (x * 0.25, 2.56 + (y - 2.56) * 0.25, 0.03), (x, y, 0.03), 0.008, 3)


# ---- the common room -------------------------------------------------------------------------------------------------------------

def commons(D):
    """Tables along the windows to the court, a long one in the corner; the oak wall with its fire, beige sofas with navy cushions before
    it, blue easy chairs, the piano, round white tables with red chairs."""
    I, r = D.I, D.r
    m, y, h = I.mesh(r), r.y, r.h
    for q in ((29.95, 19.45, 42.9, 19.95), (29.95, 26.0, 42.9, 26.4), (36.2, 19.95, 36.6, 32.6)):                 # beams under the grid
        m.box("ceiling_white", max(q[0], r.rect[0]), y + h - 0.28, q[1], min(q[2], r.rect[2]), y + h, min(q[3], r.rect[3]), "+y")
    fire(D, 39.5, 19.72, 180)
    portal(D, AXIS, ROOM_V, 180)
    # sofas round the fire
    t = D.spot("table_coffee", 39.5, 22.75, 0, tint=WHITE)
    D.on(t, "books_open", 0.2, 0.05, 20)
    D.spot("dorm_sofa", 39.5, 24.55, 0, tint=BEIGE, tint2=NAVY), D.spot("dorm_sofa", 37.35, 22.75, 90, tint=BEIGE, tint2=NAVY), D.spot("dorm_sofa", 41.6, 22.75, 270, tint=BEIGE, tint2=NAVY)
    D.spot("cds_pouffe", 38.0, 24.3, 0, tint=NAVY)
    # the piano in its corner, before the curtain, two red chairs beside it
    q = D.spot("piano_grand", 31.45, 21.45, 90, tint="#1C1B1B")
    D.at(q, "stool_piano", 0, 1.35, 180, tint=RED) if q else None
    for v in (23.7, 24.7):
        D.spot("chair_lounge", 30.75, v, 90, tint=RED, tint2="#C98F54")
    D.spot("dorm_sofa", 30.75, 27.0, 90, tint="#4A3B34", tint2=NAVY)
    # blue easy chairs round a low white table
    t = D.spot("table_coffee", 33.7, 25.4, 90, tint=WHITE)
    for x, z, a in ((-0.5, 1.0, 188), (0.5, 1.0, 172), (-0.5, -1.0, -8), (0.5, -1.0, 8)):
        D.at(t, "dorm_soft_chair", x, z, a, tint=COBALT)
    # round white tables with red chairs
    for i, (u, v) in enumerate(((36.9, 27.6), (39.6, 27.1), (41.3, 28.9), (21.2, 18.0))):
        table(D, "mu_table_round", u, v, 0, "chair_stack", 3 if i else 2, ((("books_open", "laptop", "cup_paper", "papers")[i], 0.1, 0.1, 40),), tint=RED)
    # tables at the windows, for four each, a small lamp on every one
    at = [(u, 18.05, 90) for u in (14.4, 17.8, 24.5, 27.8)] + [(u, 30.95, 90) for u in (31.5, 34.7, 38.2)]
    for i, (u, v, a) in enumerate(at):
        t = table(D, "fw_table_long", u, v, a, "dorm_chair_arc", "4long", ((("laptop", "books_open", "books_pile")[i % 3], -0.5, 0.1, 180 if i % 3 == 0 else 20),), tint=PURPLE, _tint=WHITE, _tint2="#D9B27C")
        if t:
            stick(D, u, v)
    # the long table in the corner
    board_table(D, 32.35, 16.25, 90, 3.8, 1.25, 0.75, 3)
    for s in (-1, 1):
        for k in range(5):
            D.spot("dorm_chair_arc", 32.35 + s * 0.96, 16.25 + (k - 2) * 0.73, 270 if s > 0 else 90, tint=PURPLE)
    on(D, "laptop", 32.1, 15.5, 0.75, 90), on(D, "books_open", 32.65, 17.0, 0.75, 270), on(D, "papers", 32.6, 14.9, 0.75, 260), on(D, "cup_paper", 32.2, 16.6, 0.75)
    for u, v in ((16.2, 17.2), (22.9, 17.2), (27.9, 17.0), (32.35, 16.25), (33.3, 22.9), (39.5, 23.6), (33.2, 29.2), (39.6, 28.9)):
        drum(D, u, v)
    lights(D, "downlight", grid((14.0, 18.8, 25.4), (16.3, 18.8)) + grid((31.2, 35.2), (14.6, 18.3)) + grid((31.3, 35.2, 37.6, 41.6), (20.6, 25.2, 27.4, 31.4)))
    D.curtains("long", OLIVE)
    d.fix(D, "noticeboard_large", "right", 14.6, front=0, tint=OAK), D.wall("bin_recycling", "any", front=0.3, step=0.3), D.wall("whiteboard", "any", D.side("right"), front=0, step=0.3)
    D.wall("plant_snake", "corner", front=0, tint="#E8E4DA")
    ends(D)


def stick(D, u, v):
    """A thin white lamp on a table: a stick and an arm of light."""
    m, y = D.I.mesh(D.r), D.r.y + 0.75
    m.box("hotel_white", u - 0.05, y, v + 0.55, u + 0.05, y + 0.015, v + 0.65, "-y"), m.box("hotel_white", u - 0.009, y, v + 0.591, u + 0.009, y + 0.45, v + 0.609, "-y")
    m.box("lamp_white", u - 0.015, y + 0.45, v + 0.28, u + 0.015, y + 0.465, v + 0.61)


def fire(D, u, v, rot, w=4.7, h=3.3):
    """A wall of honey oak: cupboards below, over them a long low fire behind dark glass, two loudspeakers, the case of the screen."""
    I, r = D.I, D.r
    y0, y1, a = 0.86, 1.3, 1.15                                         # of the glass
    with I.frame(r, u, v, rot) as m:
        for x0, x1, p, q in ((-w / 2, w / 2, y1, h), (-w / 2, -a, y0 - 0.06, y1), (a, w / 2, y0 - 0.06, y1)):
            m.box("hotel_oak", x0, p, 0, x1, q, 0.22, "-z-y" if p < 1 else "-z")
        m.box("hotel_oak", -w / 2 - 0.12, 0.08, 0, w / 2 + 0.12, 0.77, 0.52, "-z-y"), m.box("trim_dark", -w / 2, 0, 0, w / 2, 0.08, 0.47, "-z-y+y")
        m.box("hotel_oak", -w / 2 - 0.15, 0.77, 0, w / 2 + 0.15, 0.81, 0.55, "-z")
        m.box("hotel_black", -a, y0 - 0.05, 0, a, y1, 0.09, "-z-x+x+y-y")
        for i in range(13):                                             # flames
            x, k = -a + 0.14 + (2 * a - 0.28) * i / 12, 0.10 + 0.05 * (i * 7 % 3)
            m.sheet("hotel_fire", (x - 0.07, y0, 0.13), (x + 0.07, y0, 0.13), (x + 0.015, y0 + k, 0.13), (x - 0.015, y0 + k, 0.13))
        m.box("hotel_black", -a, y0 - 0.05, 0.1, a, y0 + 0.004, 0.2, "-z-x+x-y")
        for x in (-1.18, 1.18):    # joints of the boards
            m.box("hotel_oak_joint", x - 0.004, y1, 0.22, x + 0.004, h, 0.2215, "-z-x+x-y+y")
        for i in range(1, 6):
            x = -w / 2 + w * i / 6
            m.box("hotel_oak_joint", x - 0.004, 0.1, 0.52, x + 0.004, 0.76, 0.5215, "-z-x+x-y+y")
            m.box("ninth_leg", x - 0.05, 0.6, 0.52, x - 0.035, 0.72, 0.54, "-z")
        for x in (-1.9, 1.9):                                           # loudspeakers in frames of oak
            m.box("hotel_oak", x - 0.2, 1.9, 0.22, x + 0.2, 2.5, 0.27, "-z"), m.box("hotel_black", x - 0.16, 1.94, 0.27, x + 0.16, 2.46, 0.285, "-z")
        m.box("hotel_white", -1.35, h - 0.02, 0.22, 1.35, h + 0.12, 0.36, "-z")
        for x, c in ((-0.55, "#E9E2D2"), (0.0, "#C9D8E4"), (0.55, "#E4C9B8")):                                 # sheets of paper
            m.box(c + "/plain", x - 0.15, 1.75, 0.22, x + 0.15, 2.18, 0.225, "-z")
    stands(D, u, v, rot, -w / 2 - 0.15, 0.0, w / 2 + 0.15, 0.55, 0.81), stands(D, u, v, rot, -w / 2, 0.0, w / 2, 0.22, h)
    p = place(u, v, rot, 0, 0.6)
    I.light(r, *p, 1.0, 0.5)


# ---- the other rooms -------------------------------------------------------------------------------------------------------------

def lifts(D, side, ats):
    """Lifts of steel; a bench of oak, a board of notices, a sheet of blue glass."""
    if ats:
        d.lifts(D, side, ats)
        blue_glass(D, "front", 6.7, 1.8, 0.12, 2.9, 2)
    else:
        blue_glass(D, "left", 7.9, 1.8, 0.12, 2.9, 2)
    for _ in range(2):
        D.wall("bench_wood", "any", D.walls(blank=True), front=0.6, tint=OAK, step=0.2)
    D.wall("noticeboard_large", "any", front=0, tint=OAK, step=0.2), D.wall("plant_palm", "corner", front=0, tint="#E8E4DA")
    D.wall("picture_abstract", "any", front=0, step=0.3), D.wall("fountain", "any", front=0.3, step=0.3)
    D.lamp("downlight", spacing=2.2)
    ends(D)


def letters(D):
    """The house's own letter boxes; no parcels, those wait at another hall. Two machines with drinks and small things to eat."""
    for v in (15.3, 17.8):
        d.fix(D, "dw_letterboxes", "right", v, front=0.7, tint="#A9AEB2")
    d.fix(D, "vending_drinks", "left", 15.85, tint="#2F5E9E"), d.fix(D, "vending_snacks", "left", 16.9, tint="#3A3D42")
    D.wall("table_console", "any", D.side("back"), front=0.5, tint=OAK, step=0.2), D.wall("bin_recycling", "any", front=0.3, step=0.3), D.wall("noticeboard", "any", front=0, tint=OAK, step=0.2)
    D.lamp("troffer", spacing=2.6)
    ends(D)


def laundry(D):
    """An aisle: dryers in two tiers on one hand, washing machines on the other."""
    for u in [1.0 + 0.7 * i for i in range(8)] + [9.2 + 0.7 * i for i in range(2)]:
        d.fix(D, "dryers_stacked", "front", u, front=0.6, tint="#F3F3F0")
    for u in [1.0 + 0.7 * i for i in range(8)] + [9.2 + 0.7 * i for i in range(2)]:
        d.fix(D, "washer", "back", u, front=0.6, tint="#F3F3F0")
    for side, at in (("front", 7.0), ("back", 7.0)):
        d.fix(D, "poster", side, at, front=0, tint="#3C9DA6")
    t = D.spot("table_laundry", 11.4, 21.55, 90, tint="#F3F3F0")
    D.on(t, "laundry_basket", 0.35, 0) if t else None
    D.wall("laundry_cart", "any", front=0.1), D.wall("chair_stack", "any", front=0.3, tint=COBALT, step=0.2), D.wall("clock_wall", "any", front=0)
    D.lamp("troffer", spacing=2.4)
    ends(D)


def television(D):
    """Sofas before a large screen, white shelves with books, round lamps."""
    d.fix(D, "tv_wall", "back", 4.6, front=0), d.fix(D, "tv_bench", "back", 4.6, front=0.3, tint=OAK)
    for u, v, a in ((3.4, 3.7, 180), (5.8, 3.7, 180), (1.7, 4.7, 90)):
        D.spot("dorm_sofa", u, v, a, tint=BEIGE, tint2=NAVY)
    t = D.spot("table_coffee", 4.6, 5.0, 0, tint=WHITE)
    D.on(t, "books_open", 0.1, 0, 20)
    D.spot("rug_plain", 4.6, 4.9, 0, tint="#8C8A84", tint2="#A5A29A")
    for u, v, a in ((7.6, 5.0, 260), (3.4, 2.0, 0)):
        D.spot("dorm_soft_chair", u, v, a, tint=COBALT)
    table(D, "mu_table_round", 9.9, 3.1, 0, "chair_stack", 4, (("books_pile", 0.1, 0.1, 40),), tint=RED), table(D, "mu_table_round", 6.6, 1.7, 0, "chair_stack", 3, (("laptop", 0.1, 0.1, 180),), tint=RED)
    for u in (1.2, 2.4):
        d.fix(D, "bookcase_built", "back", u, tint=WHITE)
    D.wall("plant_palm", "corner", front=0, tint="#E8E4DA")
    for u, v in ((4.6, 4.4), (9.6, 3.2)):
        drum(D, u, v, 2.95)
    lights(D, "downlight", grid((1.6, 6.9, 11.6), (1.6, 5.8)))
    D.curtains("long", OLIVE)
    ends(D)


def purposes(D):
    """A room for this and that: light tables with red chairs that one can push together, a screen, blue easy chairs by the window. No photo."""
    for i, u in enumerate((35.0, 37.4)):
        for j, v in enumerate((1.75, 3.95)):
            table(D, "fw_table_long", u, v, 0, "chair_stack", "4long", ((("laptop", "papers", "books_open", "cup_paper")[2 * i + j], -0.4, 0.1, 180 if i + j == 0 else 15),), tint=RED, _tint=WHITE, _tint2="#D9B27C")
    t = D.spot("table_coffee", 41.1, 3.4, 90, tint=WHITE)
    D.on(t, "books_pile", 0.2, 0.05, 20) if t else None
    for x, z, a in ((-0.5, 1.0, 188), (0.5, 1.0, 172), (0.0, -1.0, 0)):
        D.at(t, "dorm_soft_chair", x, z, a, tint=COBALT) if t else None
    d.fix(D, "whiteboard", "left", 2.6, front=0), d.fix(D, "tv_wall", "back", 38.6, front=0), d.fix(D, "noticeboard_large", "right", 3.0, front=0, tint=OAK)
    d.fix(D, "credenza", "back", 41.2, front=0.4, tint="#C08A4C")
    D.curtains("long", OLIVE), D.wall("plant_snake", "corner", D.side("right"), front=0, tint="#E8E4DA")
    drum(D, 36.2, 2.85), drum(D, 41.1, 3.2, r=0.5)
    lights(D, "downlight", grid((34.6, 37.8, 40.6), (1.6, 4.8)))
    ends(D)


def seminars(D):
    """A long white table for ten, a screen, a board to write on."""
    u, v = 39.7, 8.45
    board_table(D, u, v, 0, 3.6, 1.2, 0.75, 3)
    for s in (-1, 1):
        for k in range(4):
            D.spot("dorm_chair_arc", u + (k - 1.5) * 0.85, v + s * 0.95, 0 if s > 0 else 180, tint=PURPLE)
    D.spot("dorm_chair_arc", u - 2.15, v, 90, tint=PURPLE)
    on(D, "laptop", u - 0.6, v - 0.25, 0.75, 180), on(D, "papers", u + 0.6, v + 0.2, 0.75, 10), on(D, "books_open", u + 1.2, v - 0.2, 0.75, 170)
    d.fix(D, "whiteboard", "front", u, front=0), d.fix(D, "tv_wall", "back", u, front=0), D.wall("noticeboard", "any", front=0, tint=OAK, step=0.2)
    lights(D, "downlight", grid((37.6, 39.7, 41.8), (7.4, 9.5)))
    drum(D, u, v, 2.45, 0.5)
    ends(D)


def cook(D):
    """Cupboards of honey oak before green mosaic, a white island under three drops of blue glass, a tall fridge of steel."""
    I, r = D.I, D.r
    for side in ("back", "front"):
        d.fix(D, "kitchen_run", side, 39.6, front=0.8, tint="#C08A4C", tint2=WHITE)
        with I.on_wall(r, side, 39.6) as m:
            m.quad("hotel_mosaic", (-1.02, 0.95, 0.012), (1.8, 0.95, 0.012), (1.8, 1.5, 0.012), (-1.02, 1.5, 0.012))
    u, v = 39.6, 16.35
    I.item(r, (u - 1.15, v - 0.5, 0, u + 1.15, v + 0.5, 0.88), "#EAE8E2/plain"), I.item(r, (u - 1.2, v - 0.55, 0.88, u + 1.2, v + 0.55, 0.93), "hotel_white")
    D._block([(u - 1.2, v - 0.55), (u + 1.2, v - 0.55), (u + 1.2, v + 0.55), (u - 1.2, v + 0.55)], r.y, r.y + 0.93)
    for x in (-0.7, 0, 0.7):
        D.spot("stool_counter", u + x, v - 0.85, 180, tint="#C08A4C")
    on(D, "fruit_bowl", u + 0.6, v, 0.93) if "fruit_bowl" in I.kit.parts else None
    m = I.mesh(r)
    for x in (-0.7, 0.0, 0.7):
        y = r.y + 1.95
        m.lathe("hotel_drop", u + x, v, [(0.03, y), (0.085, y + 0.05), (0.1, y + 0.13), (0.06, y + 0.24), (0.015, y + 0.33)], 8), m.rod("ninth_leg", (u + x, y + 0.33, v), (u + x, r.y + r.h, v), 0.004, 3)
        I.light(r, u + x, v, 1.85, 0.5)
    lights(D, "downlight", grid((37.5, 39.6, 41.7), (14.4, 18.4)))
    D.wall("bin_recycling", "any", front=0.4), D.wall("clock_wall", "any", front=0), D.wall("noticeboard", "any", front=0, tint=OAK)
    ends(D)
