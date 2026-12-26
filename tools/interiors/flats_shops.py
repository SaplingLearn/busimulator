"""Shops with flats and offices over them: Commonwealth Avenue 642 to 660, 708 to 726, and two single shops.

ESTIMATE throughout. Homes are invented and typical ones, shops are of a plain kind without a name. Doors, windows,
storeys and outlines come from the facade table, so these insides follow the outside when it is drawn again.
Closed doors are closed doors.
"""
from . import _flats_kit, _plans, _sets
from ._materials import M
from ._plans import G, Plan, bare, box, bins, corridor, doors_first, tame, ways_in, works

parts = _flats_kit.parts
MATERIALS = {
    "flats_boards_pale": M("#C9A878", "boards", 0.12, 0.07, 0.15), "flats_boards_grey": M("#9A8F82", "boards", 0.14, 0.08, 0.1), "flats_lobby": M("#D6D1C6", "stone", 0.6, 0.12, 0.35),
    "flats_lobby_dark": M("#4B4F52", "stone", 0.6, 0.18, 0.35), "flats_slat": M("#B58A5A", "wood", gloss=0.12), "flats_tile_green": M("#4E7566", "tile_brick", 0.076, 0.06, 0.4),
    "flats_carpet_tile": M("#5F666B", "carpet"), "flats_brick": M("#9C5A44", "brick"),
}


# ---- the four narrow houses, 708 to 714 ---------------------------------------------------------------------------

def terrace(I, b, finish, look, use, hall=None, end=9.5, **more):
    """The skeleton of a narrow raised house: a few steps up inside the front door, a hall with straight stairs
    above one another on the right, from the cellar to the attic. -> (plan, halls by floor, the hall's left wall)"""
    P = Plan(I, b, finish, look, use, **more)
    d = b.doors[0]
    P.floors((-1.6, 2.45), (1.2, 3.1), (4.6, 3.1), (8.0, 2.6), first=-1)
    doors_first(I, b)
    u0, u1 = hall or (d.u - 0.98, None)
    right = box(P.shape((u0, 3.2, u1, end)))[2]
    S = _sets
    entry = P.room(0, "entrance", "vestibule", (u0, None, u1, 3.0), S.vestibule, always=True, opts=dict(y=d.y, h=4.3 - d.y))
    I.entry(entry, d)
    v = min(p[1] for p in entry.ring)
    lo = max(p[0] for p in entry.ring if p[1] < v + 0.02)
    y1 = I.floors[0][0]
    I.steps(entry, (u0, v + 1.15, max(p[0] for p in entry.ring), v + 2.15), d.y, y1, up="back", mat=P.fin.stair["mat"])
    I.platform(entry, (u0, v + 2.15, max(p[0] for p in entry.ring), 3.0), y1, "row_hex", edge="oak_dark")
    H = {}
    for k in (-1, 0, 1, 2):
        H[k] = P.room(k, "cellar stairs" if k < 0 else "hall" if k == 0 else "landing", "cellar" if k < 0 else "hall", (u0, 3.12, u1, end), S.landing, kind="cellar" if k < 0 else "home", always=True)
    P.stairs([H[k] for k in (-1, 0, 1, 2)], (right - 0.92, 3.95, right, 3.95 + 4.45), kind="straight")
    P.gap(entry, H[0], w=1.05, h=2.3, y=y1)
    return P, H, u0


def h714(I, b):
    """A house that students share: a common room with a big table behind it, the kitchen in the bay, five bedrooms."""
    P, H, u = terrace(I, b, "T4", "U2", "U")
    S, L = _sets, u - G
    c = P.room(0, "common room", "best", (None, None, L, 5.2), S.common)
    t = P.room(0, "dining room", "room", (None, 5.2 + G, L, 8.9), S.dining)
    k = P.room(0, "kitchen", "kitchen", (None, 9.5 + G, None, None), S.shared_kitchen, 4)
    P.gap(c, t, w=1.7)
    P.door(H[0], c, at=4.2), P.door(H[0], t, at=8.3), P.door(H[0], k)
    for n in (1, 2):
        s = 0.0 if n == 1 else 0.6
        f = P.room(n, "bedroom", "bed", (None, None, L, 4.6 + s), S.dorm if n == 1 else S.bedroom, *((1,) if n == 1 else ()))
        B = P.room(n, "bathroom", "bath", (None, 4.6 + s + G, L, 7.0 + s), S.bath)
        g = P.room(n, "bedroom", "bed", (None, 9.5 + G, None, None if n == 1 else 11.88), S.dorm, 1)
        c = P.room(n, "linen" if n == 1 else "box room", "bed", (None, 7.0 + s + G, L, 9.5), S.closet if n == 1 else S.store)
        P.door(H[n], f, at=3.9), P.door(H[n], B), P.door(H[n], c), P.door(H[n], g)
        if n == 1:
            q = P.room(n, "study", "room", (u, None, None, 3.0), S.study)
            P.door(H[n], q)
    a = P.room(-1, "games room", "cellar", (None, 9.5 + G, None, None), S.games)
    q = P.room(-1, "laundry", "cellar", (None, 5.0, L, 9.5), S.laundry, 2)
    w = P.room(-1, "boiler room", "cellar", (None, None, L, 5.0 - G), works)
    P.door(H[-1], a), P.door(H[-1], q), P.door(H[-1], w, at=4.1)
    P.dress()


def h712(I, b):
    """One family: a living room with a fire, the table behind it, a kitchen in the bay, children on the first floor."""
    P, H, u = terrace(I, b, "T2", "S7", "H1", end=9.2)
    S, L = _sets, u - G
    f = P.room(0, "living room", "best", (None, None, L, 5.4), S.living, fire="fireplace_marble", piano="piano_upright")
    t = P.room(0, "dining room", "best", (None, 5.4 + G, L, 9.2), S.dining)
    k = P.room(0, "kitchen", "kitchen", (None, 9.2 + G, None, None), S.kitchen)
    P.gap(f, t, w=2.0), P.door(H[0], f, at=3.95 - 0.3), P.door(H[0], t, at=8.6), P.door(H[0], k), P.gap(t, k, at=1.4, w=1.2)
    big = P.room(1, "bedroom", "best", (None, 9.2 + G, None, None), S.bedroom, fire="fireplace_cold")
    one = P.room(1, "child's room", "bed", (None, None, L, 4.8), S.child)
    two = P.room(1, "small room", "bed", (u, None, None, 3.0), S.child)
    ba = P.room(1, "bathroom", "bath", (None, 4.8 + G, L, 7.4), S.bath, "claw")
    li = P.room(1, "linen", "bed", (None, 7.4 + G, L, 9.2), S.closet)
    P.door(H[1], big), P.door(H[1], one, at=4.2), P.door(H[1], two), P.door(H[1], ba), P.door(H[1], li)
    st = P.room(2, "study", "room", (None, 9.2 + G, 3.1, 11.85), S.study)
    gu = P.room(2, "guest room", "bed", (3.1 + G, 9.2 + G, None, 11.85), S.bedroom, guest=True)
    bo = P.room(2, "box room", "bed", (None, None, L, 6.0), S.store)
    wa = P.room(2, "small bathroom", "bath", (None, 6.0 + G, L, 9.2), S.bath)
    P.door(H[2], st, at=(u + 3.1) / 2) if u < 2.2 else P.door(st, gu), P.door(H[2], gu), P.door(H[2], bo, at=5.0), P.door(H[2], wa)
    ws = P.room(-1, "workshop", "cellar", (None, 9.2 + G, None, None), S.cellar)
    la = P.room(-1, "laundry", "cellar", (None, 5.4, L, 9.2), S.laundry, 1)
    bl = P.room(-1, "boiler room", "cellar", (None, None, L, 5.4 - G), works)
    P.door(H[-1], ws), P.door(H[-1], la, at=7.0), P.door(H[-1], bl, at=4.2)
    P.dress()


def h710(I, b):
    """The house with the cut corner: the hall in the middle, one flat to a floor, a studio under the roof."""
    d = b.doors[0]
    P, H, u = terrace(I, b, "T3", "S6", "H2", hall=(d.u - 0.95, d.u + 0.93), end=9.5)
    S, L, R = _sets, u - G, d.u + 0.93 + G
    for k, (look, n) in enumerate((("S6", "a"), ("S4", "b"))):
        P.mood(n, look)
        back = P.room(k, "living room", "best", (None, 9.5 + G, None, None), S.living, fire="fireplace_wood" if k == 0 else None, tv=k == 1)
        kit = P.room(k, "kitchen", "kitchen", (R, 6.1 + G, None, 9.5), S.kitchen)
        bed = P.room(k, "bedroom", "bed", (R if k == 0 else None, None, None if k == 0 else L, 6.1 if k == 0 else 5.6), S.bedroom)
        two = P.room(k, "study" if k == 0 else "small bedroom", "room", (None, None, L, 5.6) if k == 0 else (R, None, None, 6.1), S.study if k == 0 else S.bedroom, **({} if k == 0 else dict(guest=True)))
        ba = P.room(k, "bathroom", "bath", (None, 5.6 + G, L, 9.5), S.bath)
        P.door(H[k], back), P.door(H[k], kit), P.door(H[k], ba, at=8.9), P.gap(kit, back, w=1.0)
        P.door(H[k], bed, at=3.6 if k == 0 else 3.55), P.door(H[k], two, at=3.6)
    li = P.room(1, "linen", "bed", (u, None, d.u + 0.93, 3.0), S.closet)
    P.door(H[1], li)
    P.mood("c", "S8")
    st = P.room(2, "studio", "best", (None, 9.5 + G, None, 14.25), S.studio, kitchen=True)
    ba = P.room(2, "bathroom", "bath", (R, 6.6 + G, None, 9.5), S.bath)
    bo = P.room(2, "box room", "bed", (None, 4.0, L, 9.5), S.store)
    P.door(H[2], st), P.door(H[2], ba), P.door(H[2], bo, at=8.9)
    P.mood()
    la = P.room(-1, "laundry", "cellar", (None, 9.5 + G, None, None), S.laundry, 3)
    st = P.room(-1, "store", "cellar", (R, None, None, 9.5), S.cellar)
    bl = P.room(-1, "boiler room", "cellar", (None, None, L, 9.5), works)
    P.door(H[-1], la), P.door(H[-1], st, at=8.9), P.door(H[-1], bl, at=8.9)
    P.dress()


def h708(I, b):
    """A house of small offices: a desk to receive people, a room to meet in, desks on every floor."""
    P, H, u = terrace(I, b, "T8c", "O2", "O", end=9.6)
    S, L = _sets, u - G
    a = P.room(0, "reception", "best", (None, None, L, 5.0), S.reception, fire="fireplace_marble")
    m = P.room(0, "copy room", "room", (None, 5.0 + G, L, 7.4), S.copy_corner)
    w = P.room(0, "washroom", "bath", (None, 7.4 + G, L, 9.6), S.washroom, 1)
    q = P.room(0, "meeting room", "best", (None, 9.6 + G, None, None), S.seminar)
    P.door(H[0], a, at=4.0, glazed=0.5), P.door(H[0], m), P.door(H[0], w), P.door(H[0], q, glazed=0.5), P.door(a, m, at=1.2)
    for k, n in ((1, 2), (2, 1)):
        f = P.room(k, "office", "room", (None, None, L, 5.2), S.office, n) if k == 1 else P.room(k, "archive", "room", (None, None, L, 5.2), S.store)
        g = P.room(k, "office", "best", (None, 9.6 + G, None, None if k == 1 else 11.7), S.office, 3)
        c = P.room(k, "library", "room", (None, 5.2 + G, L, 9.6), S.library)
        P.door(H[k], f, at=4.2), P.door(H[k], g), P.door(H[k], c, at=8.9)
        if k == 1:
            s = P.room(k, "small office", "room", (u, None, None, 3.0), S.office, 1)
            P.door(H[k], s)
    a = P.room(-1, "staff kitchen", "kitchen", (None, 9.6 + G, None, None), S.shared_kitchen, 6)
    s = P.room(-1, "archive", "cellar", (None, 5.0, L, 9.6), S.store)
    w = P.room(-1, "boiler room", "cellar", (None, None, L, 5.0 - G), works)
    P.door(H[-1], a), P.door(H[-1], s, at=8.9), P.door(H[-1], w, at=4.1)
    P.dress()


# ---- two shops side by side ---------------------------------------------------------------------------------------------

def notch(b, rect, d, back=0.10, reach=0.10):
    """The outline of a room behind a shop front whose door stands back between two show windows."""
    u0, v0, u1, v1 = rect
    side = [w for w in b.windows if -0.6 < w.v < d.v and abs(w.u - d.u) < 3.0 and abs(abs((w.facing + 180) % 360 - 180) - 90) < 60 and w.y0 < d.y + 1.2]
    l = max([w.u for w in side if w.u < d.u] or [d.u - d.w / 2 - 0.3]) - reach
    r = min([w.u for w in side if w.u > d.u] or [d.u + d.w / 2 + 0.3]) + reach
    v = d.v + back
    return [(u0, v0), (l, v0), (l, v), (r, v), (r, v0), (u1, v0), (u1, v1), (u0, v1)]


def back_rooms(P, shop, v, deep=None):
    """Behind a shop: a store, a small washroom and the way to the back door."""
    b, S = P.b, _sets
    d = max(b.doors, key=lambda d: d.v)
    left = d.u < b.W / 2
    way = (None, v, d.u + 0.85, None) if left else (d.u - 0.85, v, None, None)
    p = P.room(0, "back passage", "cellar", way, bins, always=True)
    e = (d.u + 0.85 + G, None) if left else (None, d.u - 0.85 - G)
    wc = P.room(0, "washroom", "bath", (e[0], v, e[1], v + 2.1), S.washroom, 1, always=True)
    st = P.room(0, "store", "cellar", (e[0], v + 2.1 + G, e[1], None), S.store, always=True)
    P.I.entry(p, d)
    P.door(shop, p, w=0.9, style="vision", leaf="door_steel"), P.door(p, wc, w=0.76), P.door(p, st)
    return p


def noodle_bar(I, b):
    """A narrow noodle bar: an open kitchen behind a long counter, booths along the other wall, paper lanterns."""
    P = Plan(I, b, "T6", "U1", "S", style=dict(floor="flats_tile_green"), wood="#8E5A36", top="#3A3634", cloth="#A5392B", leather="#8E2F28", pot="#3A3634")
    d = b.doors[0]
    P.floors((d.y, 3.7))
    end = b.D * 0.72
    ring = notch(b, (0.33, 0.12, b.W - 0.33, end), d)
    r = I.room("noodle bar", 0, poly=ring, floor_mat="flats_boards_grey", wall_mat="#E9DFC8/plaster", ceil_mat="#4A3B33/plaster", skirting="#5A3A28/wood", dado=("flats_slat", 1.15), lamps="always",
               walls={"right": "flats_tile_green"}, window_trim="#3A2C26/wood")
    I.entry(r, d)
    back_rooms(P, r, end + G)
    P.dress()
    R, F = b.W - 0.33, max(p[1] for p in ring[2:4])
    D = _plans.Dress(I, r, b.rng("bar"), P.fin.look)
    n = int((end - F - 4.2) / 1.8)
    for k in range(n):
        c = D.spot("bar_counter", R - 1.62, F + 2.4 + 1.8 * k, 270, tint="wood", tint2="top")
        for x in (-0.6, 0.0, 0.6):
            D.at(c, "stool_bar", x, 0.62, 180, tint="leather", tint2="metal")
        D.on(c, "flats_noodles", -0.5, 0.12, 20 * k, top=1.08, tint=None) if k % 2 == 0 else None
        D.on(c, "condiments", 0.12, 0.1, top=1.08)
        D.on(c, ("flats_bowls", "glasses_row", "flats_bamboo")[k % 3], 0.5, -0.12, top=1.08)
    D.on(c, "till", 0.35, -0.05, 180, top=1.08)
    w = [e for e in range(len(r.ring)) if r.edge(e)[4][0] < -0.9]
    e = max(w, key=lambda e: r.edge(e)[2])
    for k, part in enumerate(("range_restaurant", "table_prep", "table_prep", "sink_commercial", "fridge_reach")):
        q = D.wall(part, "any" if k else "mid", e, front=0.5, edge=0.1)
        if part == "range_restaurant" and q:
            _sets.above(D, q, "hood_kitchen")
            D.on(q, "flats_pots", 0, 0.38, top=0.94)
        elif part == "table_prep" and q:
            D.on(q, ("flats_bowls", "flats_bottle_rack")[k % 2], -0.3, 0.35, top=0.9)
            D.on(q, "flats_pots" if k % 2 else "fruit_bowl", 0.3, 0.35, top=0.9)
    D.wall("shelf_wall", "any", e, y=1.6, front=0, tint="wood")
    D.wall("shelf_wall", "any", e, y=1.6, front=0, tint="wood")
    left = [e for e in range(len(r.ring)) if r.edge(e)[4][0] > 0.9]
    e = max(left, key=lambda e: r.edge(e)[2])
    for k in range(int((end - F - 1.2) / 1.95)):
        q = D.wall("booth", 1.3 + 1.95 * k, e, front=0, tint="cloth", tint2="wood")
        D.on(q, "flats_noodles", 0.25, 0.5, 90, top=0.75) if k % 3 != 1 else None
        D.on(q, "condiments", 0.0, 0.25, top=0.75)
        D.on(q, "flats_noodles", -0.3, 0.8, 200, top=0.75) if k % 3 == 0 else None
    D.wall("flats_menu", "mid", D.side("back"), front=0, y=-0.2)
    D.pictures(4, ("picture_landscape", "picture_set"))
    for k in range(int((end - F) / 1.7)):
        I.ceil_put(r, "flats_lantern_big" if k % 3 == 1 else "flats_lantern", (R - 1.62) if k % 2 else 1.6, F + 1.3 + 1.6 * k, 0, tint=("#F0D6A0", "#D9583F", "#F0D6A0")[k % 3])
    for k in range(3):
        I.ceil_put(r, "track_spots", R - 0.7, F + 2.5 + 3.4 * k, 90)
    D.wall("coat_hooks", "any", front=0.2, tint="wood")
    for p in ("exit_wall", "extinguisher", "umbrella_stand"):
        D.wall(p, "any", front=0, y=0.1 if p == "exit_wall" else 0)
    D.wall("plant_snake", "corner", D.side("front"), front=0, tint="pot")
    D.wall("plant_palm", "corner", D.side("front"), front=0, tint="pot")
    D.switches()
    D.finish()


def bicycle_shop(I, b):
    """Bicycles on racks, in the windows and in the work stand at the back; helmets, tyres, a bench full of tools."""
    P = Plan(I, b, "T4", "S9", "S", wood="#B2865A", top="#3A3634", accent="#D08B2A")
    d = b.doors[0]
    P.floors((d.y, 3.75))
    end, work = b.D * 0.80, b.D * 0.52
    ring = notch(b, (0.33, 0.12, b.W - 0.33, work), d)
    r = I.room("bicycle shop", 0, poly=ring, floor_mat="concrete_polished", wall_mat="#EFEDE6/plaster", ceil_mat="#55585A/plaster", skirting="#3A3C3E", lamps="always", walls={"left": "flats_brick"}, window_trim="#2E3032")
    I.entry(r, d)
    s = P.room(0, "bicycle workshop", "cellar", (None, work + G, None, end), always=True, opts=dict(wall_mat="block_white", floor_mat="concrete"))
    P.gap(r, s, w=2.4, h=2.6)
    back_rooms(P, s, end + G)
    P.dress()
    F = max(p[1] for p in ring[2:4])
    D = _plans.Dress(I, r, b.rng("sales"), P.fin.look)
    col = ("#3F8F8C", "#C24B3A", "#E2BA48", "#34608A", "#ECEAE2", "#3E4046", "#7FA66A")
    kinds = ("flats_bicycle", "flats_bicycle_step", "flats_bicycle_bags")
    for k, u in enumerate((0.85, 1.6, b.W - 3.3, b.W - 2.5, b.W - 1.7, b.W - 0.9)):   # in the show windows
        D.spot(kinds[k % 3], u, 1.15, 180 + (14, -10, 8)[k % 3], tint=col[k % 7])
    e = max((e for e in range(len(r.ring)) if r.edge(e)[4][0] > 0.9), key=lambda e: r.edge(e)[2])
    for k in range(3):
        D.wall(("flats_bike_rack", "flats_bike_rack_b")[k % 2], "end" if k == 0 else "any", e, front=0.7)
    c = _sets._counter(D, ("counter_shop", "counter_shop"), "mid", 0.95, D.side("right"), tint="wood", tint2="top")
    if c:
        D.on(c[0], "till", 0.1, 0, 180)
        D.on(c[-1], "books_pile", 0.4, 0)
        D.on(c[-1], "plant_table", -0.4, 0, tint="pot")
    for k in range(4):
        D.wall("shelf_shop" if k % 2 else "flats_shelf_show", "any", D.side("right"), front=0.7, tint="wood")
    for k in range(4):
        m = D.middle(0.7, 1.8, (0,), 0.5, near=(b.W * 0.55, F + 1.6 + 1.7 * k))
        D.spot(kinds[(k + 1) % 3], *m, tint=col[(k + 3) % 7]) if m else None
    D.wall("flats_spinner", "corner", front=0.3)
    D.wall("bench_wood", "any", front=0.4, tint="wood")
    D.wall("mirror_full", "any", front=0.3, tint="frame")
    D.wall("plant_palm", "corner", front=0, tint="pot")
    D.pictures(2, ("picture_abstract", "picture_set"))
    for p in ("exit_wall", "extinguisher"):
        D.wall(p, "any", front=0, y=0.1 if p == "exit_wall" else 0)
    D.lamp("track_spots", spacing=2.3)
    D.switches()
    D.finish()
    D = _plans.Dress(I, s, b.rng("work"), P.fin.look)
    for k in range(2):
        w = D.wall("workbench", "mid" if k == 0 else "any", D.side("right") + D.side("left"), front=0.9, tint="wood")
        _sets.above(D, w, "tool_board", y=1.1)
        D.on(w, ("radio", "box_carton_small")[k], 0.5, 0.0)
        D.on(w, "papers", -0.3, 0.1)
    for k in range(2):
        m = D.middle(1.0, 2.0, (0, 90), 0.35)
        D.spot("flats_repair_stand", *m, tint=col[k + 1]) if m else None
    D.wall("flats_bike_rack_b", "any", front=0.5)
    for p in ("shelf_stock", "shelf_stock", "stool_wood", "box_carton", "box_carton", "bin_swing", "broom_set", "fan_floor", "clock_wall", "stepladder"):
        D.wall(p, "any", front=0.3 if p == "shelf_stock" else 0)
    D.lamp("strip_light_long", spacing=2.2)
    D.switches()
    D.finish()


FRONT = {"relation/9686033": ("door", 0), "relation/9686032": ("door", 0)}
DRAW = {"way/1189253162": h714, "way/1189253163": h712, "way/1189253164": h710, "way/1189253165": h708, "relation/9686033": noodle_bar, "relation/9686032": bicycle_shop}
BUILDINGS = set(DRAW)


def build(I, b):
    DRAW[b.ref](I, b)
