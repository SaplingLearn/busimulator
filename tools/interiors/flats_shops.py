"""Shops with flats and offices over them: Commonwealth Avenue 642 to 660, 708 to 726, and two single shops.

ESTIMATE throughout. Homes are invented and typical ones, shops are of a plain kind without a name. Doors, windows,
storeys and outlines come from the facade table, so these insides follow the outside when it is drawn again.
Closed doors are closed doors.
"""
from . import _flats_kit, _plans, _sets
from ._materials import M
from ._plans import G, Plan, bare, box, bins, corridor, doors_first, ducts, filled, island, tame, ways_in, works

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


# ---- the apartment house round a deep court ---------------------------------------------------------------------------------

def lobby(D):
    """The entrance of an apartment house: letter boxes, a bench, a mirror over a table, a runner."""
    walls = D.walls(blank=True)
    D.wall("mailboxes", "mid", walls, front=0.6)
    D.wall("parcel_lockers", "any", walls, front=0.6)
    D.wall("fireplace_marble", "any", walls, front=0.7) if D.r.area > 22 else None
    t = D.wall("table_console", "any", walls, front=0.6, tint="wood")
    D.on(t, "flowers", 0, 0)
    _sets.above(D, t, "mirror_wall", y=0.95, tint="frame")
    for p in ("bench_pad", "armchair_club", "umbrella_stand", "noticeboard"):
        D.wall(p, "any", front=0.4 if p in ("bench_pad", "armchair_club") else 0, tint="cloth")
    m = D.middle(1.4, 2.2, (0, 90), 0.2)
    D.spot("rug_border", *m, tint="rug") if m else None
    _sets.plant(D, 3)
    D.lamp("chandelier_small" if D.r.h > 3.4 else "pendant_globe", spacing=3.4)
    _sets.fittings(D, curtains="tied", pictures=3)
    D.finish()


def big_lobby(D):
    """The hall of an office house: seats on a rug, a desk, tall plants; then as in the smaller ones."""
    r = D.r
    for at in ((r.rect[0] + 1.9, r.rect[1] + 6.0), (r.rect[0] + 5.2, r.rect[3] - 3.0)):
        m = island(D, 3.4, 2.6, 0.75, at)
        t = D.spot("table_coffee", *m, tint="wood") if m else None
        if t:
            D.spot("rug_large", *m, tint="rug", tint2="cloth2")
            D.on(t, "books_pile", 0.25, 0), D.on(t, "flowers", -0.25, 0)
            for x, z, a in ((0, 1.15, 180), (0, -1.15, 0)):
                D.at(t, "sofa_2", x, z, a, tint="cloth")
    c = D.wall("desk_concierge", "any", D.walls(blank=True), gap=0.95, front=0.9, tint="wood", tint2="top")
    D.at(c, "chair_task", 0, -0.75, 0, tint="cloth")
    for part in ("clock_tall", "stand_brochures", "credenza", "bench_pad"):
        D.wall(part, "any", front=0.5, tint="wood" if part != "bench_pad" else "cloth")
    D.pictures(5)
    lobby(D)


def show_rooms(D):
    """A furniture shop as large as this shows whole rooms: a table laid, a bed made, a corner to sit, a desk."""
    S, r = _sets, D.r
    span = lambda a, b, k: a + (b - a) * k
    sets = (("table_dining_large", 3.2, 2.6), ("bed_queen", 3.2, 2.7), ("table_coffee", 3.6, 3.2), ("table_round", 2.4, 2.4), ("desk_writing", 2.2, 2.2), ("bed_twin", 2.6, 2.5), ("table_coffee", 3.6, 3.2))
    for i, (part, w, d) in enumerate(sets):
        m = island(D, w, d, 0.55, (span(r.rect[0], r.rect[2], (0.25, 0.72, 0.5, 0.8, 0.2, 0.45, 0.1)[i]), span(r.rect[1], r.rect[3], (0.3, 0.75, 0.5, 0.25, 0.8, 0.85, 0.5)[i])))
        t = D.spot(part, *m, tint="wood" if "bed" not in part else "cover") if m else None
        if not t:
            continue
        D.spot("rug_large" if w > 3 else "rug_round", *m, tint=("rug", "cloth2", "accent")[i % 3], tint2="rug2")
        if part.startswith("table_din") or part == "table_round":
            S.seats(D, t, ("chair_dining", "chair_windsor")[i % 2], 6 if i == 0 else 4, tint="cloth", tint2="wood")
            D.on(t, "flowers", 0, 0), D.on(t, "place_setting", 0.45, 0.25) if i == 0 else None
        elif part == "table_coffee":
            D.on(t, "books_open", 0.2, 0)
            D.at(t, ("sofa_3", "sofa_modern")[i % 2], 0, -1.25, 0, tint=("cloth", "accent")[i % 2]), D.at(t, "armchair_wing", 0, 1.3, 180, tint="cloth2")
        elif part == "desk_writing":
            D.at(t, "chair_executive", 0, 0.75, 180, tint="cloth"), D.on(t, "lamp_banker", 0.4, -0.1)
        else:
            for x in (-1, 1):
                q = D.at(t, "nightstand", x * (D.box(part)[1] + 0.32), D.box(part)[4] + 0.25, 0, tint="wood")
                D.on(q, "lamp_table", 0, 0)
    for part in ("wardrobe", "dresser_mirror", "bookcase_wide", "chest_drawers", "credenza", "cabinet_glass", "mirror_full", "clock_tall"):
        D.wall(part, "any", D.walls(blank=True), front=0.6, tint="wood")
    D.pictures(6)
    S.plant(D, 4)
    S.shop(D, "furniture")


def copy_shop(D):
    """Tables to sort and cut on, screens to print from, a place to wait."""
    filled(D, (("table_high", 2.2, 2.0, "stool_counter", 4, ("papers", "computer_set")), ("workbench", 2.0, 1.0, None, 0, ("printer", "flats_reams")), ("table_coffee", 3.2, 2.9, "sofa_2", 2, ("books_pile", "cup_paper")),
               ("table_display", 1.6, 1.1, None, 0, ("parcels", "papers")), ("table_high", 2.2, 2.0, "stool_counter", 4, ("computer_set", "papers")), ("workbench", 2.0, 1.0, None, 0, ("printer_3d", "papers"))),
           ("copier", "copier", "shelf_shop", "shelf_shop", "shelf_stock", "noticeboard_large", "bin_recycling", "drinks_machine", "clock_wall", "plant_floor", "plant_palm"))
    _sets.shop(D, "copies")


def eyewear(D):
    """Frames on tables in the middle and on lit shelves, mirrors between them, seats to wait on."""
    filled(D, (("table_display", 1.7, 1.2, None, 0, ("lamp_desk", "flowers")), ("table_display", 1.7, 1.2, None, 0, ("lamp_desk", "books_pile")), ("table_coffee", 3.2, 2.9, "sofa_2", 2, ("books_open", "flowers")),
               ("table_optical", 1.8, 1.8, None, 0, ()), ("display_case", 1.7, 1.2, None, 0, ()), ("table_display", 1.7, 1.2, None, 0, ("flowers", "lamp_desk"))),
           ("mirror_full", "shelf_wall", "mirror_full", "shelf_shop", "cabinet_glass", "dresser_mirror", "shelf_shop", "credenza", "coat_stand", "plant_palm", "plant_floor", "clock_wall"), 5)
    _sets.shop(D, "optician")


def record_shop(D):
    """Bins of records in rows, guitars on the walls, a corner to listen in."""
    bins_ = ("table_display", 1.7, 1.2, None, 0, ("books_pile", "books_pile"))
    filled(D, (bins_, bins_, ("table_coffee", 3.2, 2.9, "sofa_2", 2, ("cup_paper", "books_open")), bins_, bins_, bins_, bins_),
           ("bookcase_wide", "bookcase_wide", "shelf_shop", "shelf_shop", "bookcase_low", "piano_upright", "guitar", "guitar", "speaker_floor", "poster", "poster", "armchair_club", "magazine_rack", "plant_floor", "clock_wall"), 3)
    _sets.shop(D, "records")


def large_cafe(D):
    """A cafe with room for soft seats and a long table besides the small ones."""
    filled(D, (("table_library_long", 3.4, 2.4, "chair_bentwood", 8, ("laptop", "mug", "papers")), ("table_coffee", 3.2, 2.9, "sofa_2", 2, ("mug", "books_pile")), ("table_high", 2.2, 2.0, "stool_counter", 4, ("flowers", "cup_paper")),
               ("table_cafe_square", 1.9, 1.0, "chair_bentwood", 2, ("mug",)), ("table_cafe", 1.9, 1.0, "chair_bentwood", 2, ("cup_paper",)), ("table_cafe", 1.9, 1.0, "chair_bentwood", 2, ("flowers",)), ("table_cafe_square", 1.9, 1.0, "chair_bentwood", 2, ("laptop",))),
           ("bookcase_low", "coat_stand", "bin_recycling", "armchair_club", "armchair_club", "plant_palm", "plant_floor", "plant_snake"), 5)
    _sets.shop(D, "cafe")


def long_library(D):
    """Where a firm keeps its books: more than one table, chairs at the windows, a catalogue."""
    for _ in range(2):
        m = island(D, 2.4, 2.4, 0.5, (D.rng.uniform(*D.r.rect[0::2]), D.rng.uniform(*D.r.rect[1::2])))
        t = D.spot("table_library", *m, tint="wood") if m else None
        _sets.seats(D, t, "chair_library", 4, tint="wood")
        D.on(t, "lamp_banker", 0, 0), D.on(t, "books_open", 0.6, 0.2)
    for part in ("bookcase_low", "bookcase_low", "armchair_wing", "armchair_wing", "map_wall", "cabinet_lateral", "whiteboard"):
        D.wall(part, "any", D.walls(blank=True), front=0.5, tint="wood" if "arm" not in part else "cloth")
    D.pictures(4)
    _sets.library(D)


def cycles(D):
    """Where the bicycles of a house stand."""
    for k in range(3):
        D.wall(("flats_bike_rack", "flats_bike_rack_b")[k % 2], "any", front=0.7)
    for p in ("flats_bicycle", "flats_bicycle_step"):
        m = D.middle(0.7, 1.8, (0, 90), 0.4)
        D.spot(p, *m, tint=("cloth", "accent")[p.endswith("step")]) if m else None
    for p in ("shelf_stock", "broom_set", "box_carton", "stepladder"):
        D.wall(p, "any", front=0.2)
    D.lamp("strip_light", spacing=2.8)
    D.switches()
    D.finish()


def gym(D):
    """A few machines for the people of the house."""
    for p in ("mirror_full", "mirror_full", "rack_dumbbells", "mats_rolled", "water_cooler", "rack_kettlebells"):
        D.wall(p, "any", front=0.6 if p.startswith("rack") else 0.1)
    for p in ("treadmill", "bike_spin", "elliptical", "rower", "bench_flat", "mat_exercise"):
        q = D.box(p)
        m = D.middle(q[1] - q[0], q[5] - q[4], (0, 90), 0.3, near=(D.rng.uniform(*D.r.rect[0::2]), D.rng.uniform(*D.r.rect[1::2])))
        D.spot(p, *m, tint="accent") if m else None
    ducts(D)
    D.lamp("troffer" if D.r.h < 3 else "strip_hung", spacing=2.8)
    _sets.fittings(D, curtains="none", pictures=1)
    D.finish()


def court_house(I, b):
    """Two wings and a bar round a court open to the street: two entrances, two stairs, a passage in the middle of
    every wing. Below a flower shop, a common room at the court, a gym and the laundry; about every fourth flat open."""
    P = Plan(I, b, "T3", "S4", "H2")
    fr = sorted((d for d in b.doors if abs((d.facing + 180) % 360 - 180) < 8 and d.v < 3), key=lambda d: d.u)
    low = min(fr, key=lambda d: d.y)                        # the shop's door lies a few steps down
    d0, d1 = [d for d in fr if d is not low]
    P.floors((d0.y, 3.95), (4.5, 3.05), (7.88, 3.05), (11.25, 3.05), (14.62, 3.05))
    doors_first(I, b)
    I.even_windows()
    S = _sets
    l0, l1, r0, r1, v0, v1 = 7.4, 9.0, 28.0, 29.6, 24.6, 26.1
    sl, sr = (8.72, 11.1), (9.9, 12.28)                     # the bays of the two stairs
    H = []
    for k in range(5):
        H.append(P.room(k, "corridor", "hall", (None, 6.9, None, v1), corridor, always=True, plants=3, board=k == 0, like="corridor",
                        cut=[(None, None, l0, sl[0]), (None, sl[1], l0, None), (l1, None, r0, v0), (r1, None, None, sr[0]), (r1, sr[1], None, None)]))
    il, ir = min(p[0] for p in H[1].ring), max(p[0] for p in H[1].ring)
    P.stairs(H, (il + 0.03, sl[0] + 0.03, l0 - 0.72, sl[1] - 0.03), up="left", turn="right")
    P.stairs(H, (r1 + 0.72, sr[0] + 0.03, ir - 0.03, sr[1] - 0.03), up="right", turn="left")
    I.lift((l0 - G - 1.7, sl[1] + G, l0 - G, sl[1] + G + 1.7), [(k, h, "left") for k, h in enumerate(H)], name="A")
    I.lift((r1 + G, sr[1] + G, r1 + G + 1.7, sr[1] + G + 1.7), [(k, h, "right") for k, h in enumerate(H)], name="B")
    el, er = sl[1] + 2 * G + 1.7, sr[1] + 2 * G + 1.7
    plan = {"A": ((None, None, l0 - G, sl[0] - G), "S1", ("right", 6.9, 8.6)), "B": ((l0, None, 14.18, 6.78), "U2", (l0, l1)),
            "C": ((l1 + G, 6.9, 13.37, 15.6), "S9"), "D": ((l1 + G, 15.72, 13.37, v0 - G), "U3"), "E": ((None, el, l0 - G, v1), "S5", ("right", 15.0, 22.0)),
            "F": ((None, v1 + G, 13.2, None), "S7", (l0, 12.8)), "K": ((13.32, v1 + G, 23.6, None), "S3", (14.0, 23.0)), "M": ((14.0, 19.3, 23.2, v0 - G), "S2", (14.5, 22.8)),
            "N": ((23.72, v1 + G, None, None), "S10", (24.0, r1)), "O": ((23.83, 15.72, r0 - G, v0 - G), "U1"), "P": ((23.83, 6.9, r0 - G, 15.6), "S12"),
            "Q": ((22.73, None, r1, 6.78), "S6", (r0, r1)), "R": ((r1 + G, None, None, sr[0] - G), "S8", ("left", 7.0, 9.6)), "T": ((r1 + G, er, None, v1), "U4", ("left", 16.0, 24.0))}
    open_ = {1: {"A", "M", "O", "R"}, 2: {"B", "E", "N"}, 3: {"C", "K", "T"}, 4: {"F", "P", "Q"}}
    for k in range(1, 5):
        P.flats(k, H[k], plan, open_=open_[k])
    # the ground floor
    P.flats(0, H[0], {t: plan[t] for t in "CDEOPRT"}, open_={"D", "P"})
    for d, n, x0, x1, at in ((d0, 0, 6.98, 10.1, (l0 + l1) / 2), (d1, 1, 27.1, 30.2 - G, (r0 + r1) / 2)):
        q = P.room(0, "lobby", "hall", (x0, None, x1, 6.78), lobby, always=True)
        P.gap(q, H[0], at=at, w=1.3)
        if n == 0:
            m = P.room(0, "parcel room", "room", (x1 + G, None, 14.18, 6.78), S.store)
        else:
            m = P.room(0, "gym", "best", (22.73, None, x0 - G, 6.78), gym, opts=dict(floor_mat="rubber_black"))
        P.door(q, m, glazed=0.6 if n else 0)
    P.mood("shop", "S11")
    sh = P.room(0, "flower shop", "shop", (None, None, 6.86, sl[0] - G), S.shop, "plants", always=True, opts=dict(y=low.y, h=d0.y + 3.95 - low.y, floor_mat="row_tile_red"))
    P.mood()
    co = P.room(0, "common room", "best", (14.0, 19.3, 23.2, v0 - G), S.common, fire="fireplace_wood", piano=True)
    P.door(H[0], co, w=1.5, leaves=2, glazed=0.6, at=20.0)
    bk = sorted((d for d in b.doors if d.v > 25), key=lambda d: d.u)
    la = P.room(0, "laundry", "bath", (None, v1 + G, bk[0].u - 1.1 - G, None), S.laundry, 4)
    p1 = P.room(0, "back passage", "cellar", (bk[0].u - 1.1, v1 + G, bk[0].u + 1.1, None), bins, always=True)
    bi = P.room(0, "bicycle room", "cellar", (bk[0].u + 1.1 + G, v1 + G, 18.4, None), cycles)
    wo = P.room(0, "boiler room", "cellar", (18.4 + G, v1 + G, bk[1].u - 1.1 - G, None), works)
    p2 = P.room(0, "back passage", "cellar", (bk[1].u - 1.1, v1 + G, bk[1].u + 1.1, None), bins, always=True)
    st = P.room(0, "store", "cellar", (bk[1].u + 1.1 + G, v1 + G, None, None), S.cellar)
    P.door(H[0], la, at=8.2), P.door(H[0], p1), P.door(H[0], bi, at=16.0), P.door(H[0], wo, at=21.5), P.door(H[0], p2), P.door(p2, st)
    ways_in(I, b)
    P.dress()


# ---- 642: a restaurant and a shop, lofts over them ------------------------------------------------------------------------------

def restaurant(D):
    """Booths along the wall, tables in the middle, a bar at the back."""
    S, r = _sets, D.r
    back = D.side("back")
    c = S._counter(D, ("bar_counter", "bar_counter", "bar_counter"), "mid", 1.2, back, tint="wood", tint2="top")
    for q in c or ():
        for x in (-0.5, 0.5):
            D.at(q, "stool_bar", x, 0.66, 180, tint="leather", tint2="metal")
    if c:
        D.on(c[0], "beer_taps", 0, 0, 180, top=1.08), D.on(c[-1], "till", 0.2, 0, 180, top=1.08), D.on(c[1 % len(c)], "glasses_row", 0.2, 0.05, top=1.08)
    D.wall("back_bar", "mid", back, front=0, tint="wood")
    blank = [e for e in D.walls(blank=True) if e not in back]
    for k in range(5):
        q = D.wall("booth", "end" if k == 0 else "any", blank, front=0.1, tint="leather", tint2="wood")
        D.on(q, ("tray_meal", "condiments", "flowers")[k % 3], 0, 0.5, top=0.75)
    S._tables(D, 6, "table_cafe_square", "chair_bentwood", 4)
    S._tables(D, 6, "table_cafe", "chair_bentwood", 2)
    D.wall("desk_concierge", "corner", D.side("front"), front=0.5, tint="wood")
    for p in ("coat_hooks", "exit_wall", "extinguisher", "menu_board_small", "umbrella_stand"):
        D.wall(p, "any", front=0, y=0.1 if p == "exit_wall" else 0)
    S.plant(D, 4)
    D.pictures(5)
    ducts(D, 0.8)
    D.lamp("pendant_cone", spacing=2.5)
    S.fittings(D, curtains="none", pictures=0)
    D.finish()


def big_kitchen(D):
    """The kitchen of a restaurant: ranges under a hood, steel tables, the wash-up."""
    q = D.wall("range_restaurant", "mid", D.walls(blank=True), front=0.9)
    _sets.above(D, q, "hood_kitchen")
    D.on(q, "flats_pots", 0, 0.38, top=0.94)
    for p in ("fryer", "oven_pizza", "sink_commercial", "dishwasher_pass", "rack_dishes", "fridge_reach", "fridge_reach", "shelf_stock", "shelf_stock"):
        D.wall(p, "any", front=0.7)
    for _ in range(2):
        m = D.middle(1.8, 0.8, (0, 90), 0.75)
        t = D.spot("table_prep", *m) if m else None
        D.on(t, "trays", 0.4, 0, top=0.9), D.on(t, "flats_pots", -0.4, 0, top=0.9)
    for p in ("mop_bucket", "extinguisher", "broom_set", "trash_station"):
        D.wall(p, "any", front=0)
    ducts(D, 0.3)
    D.lamp("strip_light_long", spacing=2.6)
    D.switches()
    D.finish()


def lofts(I, b):
    """A lobby between a restaurant and a shop; above them six lofts to a floor, their kitchens and baths inside, their
    living rooms at the big windows. A third of them stands open."""
    P = Plan(I, b, "T8b", "S9", "H3", inset=0.36, odd=True, wood="#A97C50")
    d = b.doors[0]
    P.floors((d.y, 4.1), (4.6, 4.05), (9.2, 3.7), (13.4, 3.7), (17.6, 3.7), (21.8, 3.6))
    tame(I, b)
    doors_first(I, b)
    I.even_windows()
    S = _sets
    x0, x1, f, z = 9.6, 11.2, 9.72, 25.73                   # the passage, between its two cross bars
    y0, y1 = 12.4, 14.8                                     # the bay of the stair
    H = [P.room(0, "lobby", "hall", (4.9, None, 13.4, 17.0), lobby, always=True, cut=[(None, None, x0, y0), (None, y1, x0, None), (x1 + 0.6, 9.5, None, None)])]
    for k in range(1, 6):
        H.append(P.room(k, "corridor", "hall", (4.9, f, 13.0, z), corridor, always=True, plants=2, like="corridor",
                        cut=[(None, None, 8.0, y0), (None, f + 1.5, x0, y0), (None, y1, x0, z - 1.5), (None, z - 1.5, 8.0, None), (x1, f + 1.5, None, z - 1.5)]))
    P.stairs(H, (4.95, y0 + 0.05, 9.2, y1 - 0.05), up="left", turn="right")
    I.lift((x0 - G - 1.7, y1 + G, x0 - G, y1 + G + 1.7), [(k, h, "left") for k, h in enumerate(H)])
    plan = {"A": ((None, None, 10.3, f - G), "S9", (8.3, 10.2)), "B": ((10.42, None, None, f - G), "S3", (10.6, 12.8)), "C": ((13.0 + G, f, None, 14.8), "S11"),
            "D": ((x1 + G, 14.92, None, 20.9), "U5", (15.4, 20.4)), "E": ((13.0 + G, 21.02, None, z), "S6"), "F": ((None, z + G, 10.3, None), "U1", (8.3, 10.1)), "J": ((10.42, z + G, None, None), "S12", (10.6, 12.8))}
    open_ = {1: {"B", "F"}, 2: {"A", "D"}, 3: {"C", "J"}, 4: {"D"}, 5: {"B", "E"}}
    for k in range(1, 6):
        P.flats(k, H[k], plan, open_=open_[k])
        P.shut(H[k], "left", 19.0), P.shut(H[k], "left", 22.0)
    P.mood("food", "S7", 1)
    re = P.room(0, "restaurant", "shop", (None, None, x0 - G, y0 - G), restaurant, always=True, opts=dict(floor_mat="row_boards_dark", walls={"left": "flats_brick"}))
    ki = P.room(0, "restaurant kitchen", "bath", (None, y0, x0 - G, 24.0), big_kitchen, cut=[(4.78, None, None, y1 + 2 * G + 1.7)], opts=dict(floor_mat="tile_grey"))
    P.mood("shop", "U4", 2)
    sh = P.room(0, "record shop", "shop", (x1 + 0.6 + G, None, None, 16.0), record_shop, always=True, cut=[(None, None, 13.4 + G, 9.5 + G)])
    st = P.room(0, "store", "cellar", (x1 + 0.6 + G, 16.0 + G, None, 21.0), S.store)
    P.mood()
    P.door(H[0], re, w=1.5, leaves=2, glazed=0.9, at=4.5), P.door(re, ki, w=0.9, at=2.6), P.door(H[0], sh, w=1.5, leaves=2, glazed=0.9, at=4.5), P.door(sh, st)
    pa = P.room(0, "back passage", "hall", (x0, 17.0 + G, x1 + 0.6, None), corridor, board=True, always=True)
    P.door(H[0], pa, glazed=0.6)
    g = P.room(0, "gym", "best", (x1 + 0.6 + G, 21.0 + G, None, None), gym, opts=dict(floor_mat="rubber_black"))
    q = P.room(0, "bicycle room", "cellar", (None, 24.0 + G, 5.4, None), cycles)
    m = P.room(0, "parcel room", "room", (5.4 + G, 24.0 + G, x0 - G, None), S.store)
    P.door(pa, g, glazed=0.6), P.door(pa, m), P.door(m, q)
    ways_in(I, b)
    P.dress()


# ---- 660: offices in an old showroom ------------------------------------------------------------------------------------------------

def desks(D, n=4, long=False, soft=False):
    """An open office: islands of four desks, shelves with models and samples, a corner to sit in."""
    S = _sets
    part = "flats_desks_4_long" if long else "flats_desks_4"
    q = D.box(part)
    for _ in range(n):
        m = D.middle(q[1] - q[0] + 0.3, q[5] - q[4] + 0.3, (0, 90), 0.45, near=(D.rng.uniform(*D.r.rect[0::2]), D.rng.uniform(*D.r.rect[1::2])))
        D.spot(part, *m, tint="cloth", tint2="wood") if m else None
    if soft:
        m = D.middle(3.2, 2.6, (0, 90), 0.5)
        if m:
            g = D.spot("rug_large", *m, tint="rug")
            D.at(g, "sofa_modern", 0, -0.95, 180, tint="cloth"), D.at(g, "table_coffee", 0, 0, 0, tint="wood")
            for x in (-0.6, 0.6):
                D.at(g, "chair_lounge", x, 1.0, 0, tint="cloth2")
    m = D.middle(1.9, 0.9, (0, 90), 0.8)
    t = D.spot("table_high", *m, tint="wood") if m else None
    S.seats(D, t, "stool_bar", 4, tint="leather", tint2="metal")
    D.on(t, "flats_model", 0, 0), D.on(t, "mug", 0.5, 0.2)
    for p in ("flats_pinboard", "whiteboard", "flats_shelf_show", "bookcase_low", "copier", "cabinet_lateral", "flats_pinboard", "whiteboard_mobile", "coat_hooks", "water_cooler", "bin_recycling"):
        D.wall(p, "any", front=0.5 if p in ("copier", "cabinet_lateral", "bookcase_low") else 0.1, tint="wood")
    S.plant(D, 6)
    D.pictures(2)
    ducts(D)
    D.lamp("strip_hung", spacing=2.9)
    S.fittings(D, curtains="roller", pictures=1)
    D.finish()


def break_room(D):
    """The kitchen of an office: a long table, a counter, a sofa."""
    S = _sets
    w = D.wall("kitchen_run", "mid", D.walls(blank=True), front=0.9, tint="unit", tint2="top") or D.wall("kitchen_run_small", "any", front=0.9, tint="unit", tint2="top")
    D.beside(w, "fridge", 1), D.on(w, "coffee_maker", 0.5, 0), D.on(w, "kettle", 0.8, 0)
    for _ in range(2):
        m = D.middle(2.0, 0.9, (0, 90), 0.7)
        t = D.spot("table_dining", *m, tint="wood") if m else None
        S.seats(D, t, "chair_stack", 6, tint="cloth")
        D.on(t, "fruit_bowl", 0, 0), D.on(t, "mug", 0.5, 0.2)
    for p in ("sofa_2", "vending_snacks", "noticeboard", "bin_recycling", "clock_wall", "poster"):
        D.wall(p, "any", front=0.5 if p in ("sofa_2", "vending_snacks") else 0, tint="cloth")
    S.plant(D, 3)
    D.lamp("pendant_dome", spacing=2.6)
    S.fittings(D, curtains="roller", pictures=2)
    D.finish()


def yoga(D):
    """A studio with mats in rows before a mirror."""
    r = D.r
    e = D.walls(blank=True)[0]
    D.wall("flats_bars", "mid", e, front=0.5, tint="wood")
    for _ in range(2):
        D.wall("mirror_full", "any", e, front=0)
    u = r.rect[0] + 1.6
    while u < r.rect[2] - 1.0:
        v = r.rect[1] + 1.8
        while v < r.rect[3] - 1.2:
            D.spot("mat_exercise", u, v, 0, tint=("cloth", "cloth2", "accent")[int(u + v) % 3])
            v += 2.4
        u += 1.35
    for p in ("flats_mats", "mats_rolled", "flats_towels", "balls_cart", "bench_pad", "speaker_floor", "plant_palm", "cubbies"):
        D.wall(p, "any", front=0.2, tint="wood" if p == "cubbies" else "cloth")
    D.lamp("pendant_globe_large", spacing=3.2)
    _sets.fittings(D, curtains="sheer", pictures=2)
    D.finish()


def showroom(I, b):
    """Tall floors behind wide glass: a furniture shop and a cafe at the pavement with a yoga studio behind them, four
    floors of open offices, each a different firm's; one floor stays shut."""
    P = Plan(I, b, "T8a", "S9", "O", inset=0.4, wood="#B58A5A", cloth="#46616B")
    d = b.doors[0]
    P.floors((d.y, 4.1), (4.7, 3.7), (8.55, 3.3), (12.0, 3.3), (15.5, 3.3), (19.0, 3.8))
    tame(I, b)
    doors_first(I, b)
    I.even_windows()
    S = _sets
    x0, x1, f, z = 16.5, 19.3, 11.0, 21.4                   # the hall before the lifts
    y1 = f + 2.4
    H = [P.room(0, "lobby", "hall", (13.0, None, 23.7, z), big_lobby, always=True, cut=[(None, 9.6, x0, None), (17.0, None, None, 8.0), (x1, None, None, f), (x1, y1, None, None)])]
    for k in range(1, 6):
        H.append(P.room(k, "lift hall", "hall", (x0, f, 23.7, z), corridor, always=True, plants=2, board=True, like="lifts", cut=[(x1, y1, None, None)]))
    P.stairs(H, (x1 + 0.35, f + 0.05, 23.65, y1 - 0.05), up="right", turn="left")
    for n, v in (("A", y1 + G), ("B", y1 + 2 * G + 1.7)):
        I.lift((x1 + G, v, x1 + G + 1.7, v + 1.7), [(k, h, "right") for k, h in enumerate(H)], name=n)
    v2 = y1 + 3 * G + 3.4
    looks = {1: "S9", 2: "U5", 3: "O3", 5: "S3"}
    for k in range(1, 6):
        if k == 4:
            for wall, at in (("left", 15.0), ("front", 18.0), ("back", 18.0)):
                P.shut(H[k], wall, at, w=1.0)
            continue
        P.mood(f"firm {k}", looks[k], k)
        wc = P.room(k, "washroom", "bath", (x1 + G, v2, 25.0, z), S.washroom, 3)
        P.door(H[k], wc)
        long = k % 2 == 0
        cut = P.clear(k, (0.4, 0.4, x0 - G, 31.0), 1, 13.0 if k in (2, 5) else z)
        a = P.room(k, "open office", "best", (None, None, x0 - G, cut), desks, 9 if cut > 16 else 5, long, True)
        r = P.room(k, "meeting room", "room", (x0, None, 21.2, f - G), S.seminar)
        t = P.room(k, "break room", "kitchen", (21.2 + G, None, None, f - G), break_room)
        P.door(H[k], a, w=1.5, leaves=2, glazed=0.9, at=12.0), P.door(H[k], r, glazed=0.9, at=17.9), P.door(r, t, glazed=0.6)
        c = P.clear(k, (0.4, z, 27.0, 31.4), 0, 8.4)
        e = P.clear(k, (0.4, z, 27.0, 31.4), 0, x1 + 0.6)
        if cut < 16:
            m = P.room(k, "workshop" if k == 5 else "open office", "best", (None, cut + G, x0 - G, None), desks, 5, not long, False, cut=[(c, z, None, None)])
            P.door(a, m, w=1.5, leaves=2, glazed=0.9, at=8.0), P.door(H[k], m, glazed=0.6, at=17.5)
        else:
            m = P.room(k, "library", "best", (None, cut + G, c, None), long_library)
            P.door(a, m, glazed=0.6)
        n = P.room(k, "office", "room", (c + G, z + G, e, None), S.office, 5)
        q = P.room(k, "small meeting room" if k != 3 else "director's room", "room", (e + G, z + G, None, None), S.seminar if k != 3 else S.study)
        P.door(H[k], n, at=17.4, glazed=0.6), P.door(n, q, glazed=0.6)
        P.mood()
    P.mood("rooms", "S5", 1)
    sh = P.room(0, "furniture shop", "shop", (None, None, x0 - G, 13.0), show_rooms, always=True, cut=[(13.0 - G, None, None, 9.6 + G)])
    P.mood("cafe", "S2", 2)
    ca = P.room(0, "cafe", "shop", (17.0 + G, None, None, f - G), large_cafe, always=True, cut=[(None, 8.0 - G, x1 + G, None)])
    P.mood("yoga", "S12", 3)
    yo = P.room(0, "yoga studio", "best", (None, 13.0 + G, x0 - G, 24.4), yoga, opts=dict(floor_mat="maple_strip"))
    ch = P.room(0, "changing room", "bath", (None, 24.4 + G, 7.0, None), S.washroom, 3)
    of = P.room(0, "office", "room", (7.0 + G, 24.4 + G, x0 - G, None), S.office, 3)
    P.mood()
    wc = P.room(0, "washroom", "bath", (x1 + G, v2, 25.0, z), S.washroom, 3)
    st = P.room(0, "store", "cellar", (x0, z + G, None, None), S.store)
    P.door(H[0], sh, w=1.5, leaves=2, glazed=0.9, at=4.5), P.door(H[0], ca, w=1.5, leaves=2, glazed=0.9, at=4.5), P.door(H[0], yo, w=1.5, leaves=2, glazed=0.6, at=16.0), P.door(yo, ch), P.door(yo, of), P.door(H[0], wc), P.door(H[0], st)
    ways_in(I, b)
    P.dress()


# ---- 644 to 652: one office building over three plots -----------------------------------------------------------------------------------

MID = "way/485216311"                                       # the outside lists the windows and doors of all three here
SIDES = {"way/485216309": -1, "way/485216313": 1}


def plots(I, b):
    """The same floors run through three plots; each plot is a building of its own to the game, joined by wide openings
    at the lines between them. Stairs, lifts and washrooms stand in the middle one."""
    from ._facade import Door, Window, of
    S, n = _sets, SIDES.get(b.ref, 0)
    P = Plan(I, b, "T8c", "O3", "O", inset=0.36, wood="#C2A27A", cloth="#3F5E6E", accent="#C98A3A")
    ys = ((0.0, 4.25), (4.75, 3.75), (8.75, 3.75), (12.75, 3.75), (16.75, 3.75), (20.75, 3.6), (24.55, 4.7))
    P.floors(*ys)
    mid = b if not n else of(MID)
    if n:
        turn = lambda q: Window(q.i, *b.local(*mid.world(q.u, q.v)), q.w, q.y0, q.y1, q.facing, q.kind, q.storey)
        b.windows[:] = [turn(q) for q in mid.windows]
    tame(I, b, bays=3.4)
    b.windows[:] = [w for w in b.windows if -0.2 < w.u < b.W + 0.2]
    if n > 0:                                               # the second front door stands before this plot
        d = max(mid.doors, key=lambda d: d.u)
        b.doors.append(Door(d.i, *b.local(*mid.world(d.u, d.v)), d.w, d.h, d.y, d.facing, d.leaf, d.glazed, d.kind, d.run, d.recess, d.look, d.leaves, d.hand))
    elif not n:
        b.doors[:] = [d for d in b.doors if d.u < b.W]
    doors_first(I, b)
    I.even_windows()
    glass = min(w.v for w in b.windows if w.y0 < 1) + 0.2   # the glass of the ground floor stands back, that of the top floor too
    top = min(w.v for w in b.windows if w.y0 > 25 and abs((w.facing + 180) % 360 - 180) < 8) + 0.2
    shut = {4, 5}
    # the ways between the plots: (floor, v on the middle plan, width, a leaf?)
    ways = [(0, 6.0, 1.6, True)] + [(k, v, 2.6, False) for k in (1, 2, 3, 6) for v in (7.2, 27.0)]
    side_u = lambda s_, v: b.local(*mid.world(line(s_, v), v))
    ends = sorted(mid.outline)
    west, east = sorted(ends[:2], key=lambda p: p[1]), sorted(ends[2:], key=lambda p: p[1])
    line = lambda s_, v: (lambda p, q: p[0] + (q[0] - p[0]) * (v - p[1]) / (q[1] - p[1]))(*(west if s_ < 0 else east))      # where the middle plot ends
    def join(rooms):
        for side in ((-1, 1) if not n else (-n,)):
            other = {-1: "way/485216309", 1: "way/485216313"}[side] if not n else MID
            for k, v, w, leaf in ways:
                r = rooms.get((k, v, side if not n else 0))
                if r:
                    I.link(r, other, side_u(n or side, v), w=w, h=2.4 if not leaf else 2.15, **(dict(leaf="#2E3438", leaves=2, glazed=0.9, frame="#2E3438") if leaf else dict(leaf=None, frame=P.fin.f["trim"])))
    J = {}
    if n:
        c, e = 15.6, 21.6
        P.mood("shop", "S8" if n < 0 else "S10", 1)
        a = P.room(0, "copy shop" if n < 0 else "eyewear shop", "shop", (None, glass, None, c), copy_shop if n < 0 else eyewear, always=True)
        P.mood()
        t = P.room(0, "store", "cellar", (None, c + G, 5.0 if n > 0 else None, e), S.store)
        w = P.room(0, "washroom", "bath", (None, e + G, None, e + 3.2), S.washroom, 2)
        P.door(a, t), P.door(t, w)
        J[0, 6.0, 0] = a
        back = [P.room(k, "back stairs", "hall", (5.0 + G, c + G, None, e), S.landing, kind="office", always=True) for k in range(7)] if n > 0 else []
        if back:                                            # the plot with a front door of its own has stairs of its own
            x = box(back[0].ring)
            P.stairs(back, (x[2] - 2.25, c + 1.45, x[2] - 0.02, e - 0.05))
            P.door(a, back[0], at=6.2)
        for k in (4, 5) if back else ():
            P.shut(back[k], "left", 18.0)
        for k in (1, 2, 3, 6):
            P.mood(f"team {(n * k) % 3}", ("O1", "S9", "O4")[(k + n) % 3], k)
            f = P.room(k, "open office", "best", (None, top if k == 6 else None, None, c), desks, 5, k % 2 == 0, k in (2, 6))
            m = P.room(k, "meeting room" if n < 0 else "break room", "room" if n < 0 else "kitchen", (None, c + G, None if n < 0 else 5.0, e), S.seminar if n < 0 else break_room)
            g = P.room(k, "library" if (k, n) == (2, 1) else "open office", "best", (None, e + G, None, None), *((long_library,) if (k, n) == (2, 1) else (desks, 3, k % 2 == 1)))
            P.door(f, m, w=1.4, leaves=2, glazed=0.9), P.door(m, g, w=1.4, leaves=2, glazed=0.9)
            if back:
                P.door(f, back[k], at=6.2, glazed=0.6)
            P.mood()
            J[k, 7.2, 0], J[k, 27.0, 0] = f, g
    else:
        x0, x1, f, z = 3.9, 6.3, 12.2, 22.5
        y1 = f + 2.4
        H = [P.room(0, "lobby", "hall", (None, glass, None, z), lobby, always=True, cut=[(None, y1, x0, None), (x1, f - G, None, None)])]
        J[0, 6.0, -1] = J[0, 6.0, 1] = H[0]
        for k in range(1, 7):
            H.append(P.room(k, "lift hall", "hall", (None, f, x1, z), corridor, always=True, plants=2, board=True, like="lifts", cut=[(None, y1, x0, None)]))
        x = box(P.shape((None, 14.0, None, 20.0)))
        P.stairs(H, (x[0] + 0.02, f + 0.05, x0 + 0.75, y1 - 0.05), up="left", turn="right")
        for m, v in (("A", y1 + G), ("B", y1 + 2 * G + 1.7)):
            I.lift((x0 - G - 1.7, v, x0 - G, v + 1.7), [(k, h, "left") for k, h in enumerate(H)], name=m)
        for k in range(7):
            w1 = P.room(k, "washroom", "bath", (x1 + G, f, None, f + 3.4), S.washroom, 3, like="wash 1", always=True)
            P.door(H[k], w1)
            if k in shut:
                P.shut(H[k], "front", 5.1, w=1.0), P.shut(H[k], "back", 5.1, w=1.0), P.shut(H[k], "right", 17.6), P.shut(H[k], "right", 20.6)
                continue
            w2 = P.room(k, "tea kitchen", "kitchen", (x1 + G, f + 3.4 + G, None, z), S.kitchen, always=True)
            P.door(H[k], w2)
            if k == 0:
                q = P.room(0, "bicycle room", "cellar", (None, z + G, None, None), cycles)
                P.door(H[0], q)
                continue
            P.mood(f"team {k % 3}", ("O1", "S9", "O4")[k % 3], k)
            a = P.room(k, "reception" if k == 1 else "open office", "best", (None, top if k == 6 else None, None, f - G), *((S.reception,) if k == 1 else (desks, 3, k % 2 == 1)))
            c = P.room(k, "meeting room" if k % 2 else "open office", "best", (None, z + G, None, None), *((S.seminar,) if k % 2 else (desks, 2)))
            P.mood()
            P.door(H[k], a, w=1.4, leaves=2, glazed=0.9, at=5.1), P.door(H[k], c, w=1.4, leaves=2, glazed=0.9, at=5.1)
            for s_ in (-1, 1):
                J[k, 7.2, s_], J[k, 27.0, s_] = a, c
    join(J)
    ways_in(I, b)
    P.dress()


FRONT = {"relation/9686033": ("door", 0), "relation/9686032": ("door", 0), "way/485216309": 160.32, "way/485216313": 160.32}
DRAW = {"way/1189253162": h714, "way/1189253163": h712, "way/1189253164": h710, "way/1189253165": h708, "relation/9686033": noodle_bar, "relation/9686032": bicycle_shop,
        "way/1189253160": court_house, "way/485216314": lofts, "way/29559484": showroom, "way/485216309": plots, "way/485216311": plots, "way/485216313": plots}
BUILDINGS = set(DRAW)


def build(I, b):
    DRAW[b.ref](I, b)
