"""The rooms that the large halls of residence share (dorms_east.py), each told its place, colours and furniture by the hall."""
import math

from ._builder import PlanError
from ._food_kit import chairs, lamps, run, table

NAVY, GREY, STEEL, INK = "#2B3A4E", "#8C9196", "#6E7276", "#2E2D2D"
CARDS, SHUT = "RESIDENTS ONLY", "STAIRS CLOSED"


def ends(D, hooks=(), exit_=True):
    """What every such room has: a way out with its sign, an extinguisher in its box, an alarm, switches; the ways are kept free."""
    if exit_:
        for e, t0, t1, o in D.doors[:1]:
            for t in ((t0 + t1) / 2, t1 + 0.45, t0 - 0.45):
                if D.wall("exit_wall", t, e, front=0, y=0.32 if D.r.h > 2.9 else 0.12, step=0.05):
                    break
        D.wall("extinguisher_cabinet", "corner", front=0, step=0.3)
        D.wall("alarm_pull", "any", front=0, step=0.3) if D.r.area > 20 else None
    for e, t0, t1, o in D.doors[:1]:
        D.wall("switch", t1 + 0.22, e, front=0, step=0.02) or D.wall("switch", t0 - 0.22, e, front=0, step=0.02)
    return D.finish()


def fix(D, part, side, at, front=0.4, y=0.0, sign=None, **t):
    """A piece against the wall of one side, at a place given as the plan's own u (front, back) or v (left, right)."""
    try:
        e, s = D.I._on_wall(D.r, side, at)
    except PlanError:
        return None
    q = D.wall(part, s, e, front=front, y=y, step=0.05, **t)
    if q and sign:
        D.I.sign(D.r, side, at, 2.42 if D.r.h > 2.8 else 2.2, 1.3, 0.2, sign, mat="#F4F2EC", board=INK)
    return q


def lifts(D, side, ats, old=False, sign=CARDS, **t):
    for i, a in enumerate(ats):
        fix(D, "lift_front_old" if old else "lift_front", side, a, front=1.0, **t)
    if sign and D.r.h > 2.75:
        D.I.sign(D.r, side, sum(ats) / len(ats), 2.5, 1.3, 0.2, sign, mat="#F4F2EC", board=INK)


def barrier(D, along, at, a, b, ways):
    """A line across a hall from a to b (along u, or along v; at the other coordinate): gates that one passes with a card where the
    numbers `ways` say (their arms stand open), glass between them and the walls."""
    put = (lambda part, x: D.spot(part, x, at, 0)) if along == "u" else (lambda part, x: D.spot(part, at, x, 90))
    for x in ways:
        put("wd_gate", x)
    for x, end, s in ((min(ways) - 0.13, a, -1), (max(ways) + 0.13, b, 1)):
        while abs(end - x) > 1.24 and (end - x) * s > 0:
            put("dorm_screen", x + 0.61 * s)
            x += 1.21 * s
        if (end - x) * s > 0.36:
            q = put("plant_snake", x + (end - x) / 2)


def desk(D, u, v, a, n=2, wood="#6E7276", top="#E8E4DA", chair=INK):
    """Where cards are shown: computers, a telephone, somebody's chair."""
    c = run(D, ["desk_reception"] * n, u, v, a, tint=wood, tint2=top)
    for i, q in enumerate(c):
        D.on(q, "computer_set", 0.25, -0.12, 180), D.on(q, "phone" if i else "flowers", -0.5, 0.05)
        D.at(q, "chair_task", 0.1, -0.8, 0, tint=chair)
    return c


def sofas(D, u, v, a=0, sofa="qu_sofa", chair="qu_armchair", c1=NAVY, c2="#C98A3A", low="qu_table_low", rug=None, back=1.25):
    """A sofa, two armchairs before it, a low table between them."""
    if rug:
        D.spot("rug_large", u, v, a, tint=rug, tint2="#D9D5CB")
    t = D.spot(low, u, v, a, tint="#B98C5C" if low == "table_coffee" else None) if D.I.kit.get(low).tints else D.spot(low, u, v, a)
    if not t:
        return None
    D.on(t, D.rng.choice(("books_open", "laptop", "books_pile")), 0.1, 0.0, 20) if low == "table_coffee" else None
    D.at(t, sofa, 0, -back, 0, tint=c1)
    for x in (-0.6, 0.6):
        D.at(t, chair, x, back + 0.05, 180 - 10 * (1 if x > 0 else -1), tint=c2)
    return t


def tables(D, pts, part="qu_table_wood", chair="qu_chair_shell", n=4, a=0, tint=None, wood=None, things=("laptop", "books_open", "books_pile", "cup_paper")):
    """Tables to work at, something on each."""
    out = []
    for i, (u, v) in enumerate(pts):
        th = (things[i % len(things)], -0.12, 0.12, 180 if things[i % len(things)] == "laptop" else 15 * i % 60) if things else None
        more = {"_tint": wood} if wood else {}
        out.append(table(D, part, u, v, a, chair, n, (), tint=tint, **more))
        if out[-1] and th:
            D.on(out[-1], *th, top=0.745 if part in ("qu_table_wood", "wd_table", "wd_table_round") else None)
    return out


def long_tables(D, pts, a=0, chair="qu_chair_shell", tint=NAVY, wood="#B98C5C", part="table_library_plain", n=2):
    for i, (u, v) in enumerate(pts):
        t = D.spot(part, u, v, a, tint=wood)
        if not t:
            continue
        xs = [(k - (n - 1) / 2) * (0.76 if n > 2 else 0.9) for k in range(n)]
        chairs(D, t, chair, [(s, x) for s in "fb" for x in xs], tint=tint)
        D.on(t, "laptop", xs[0], 0.18, 180), D.on(t, "books_open", xs[-1], -0.18, 0), D.on(t, "cup_paper", 0.05, 0.05)


def passage(D, lamp="troffer", spacing=3.0, seats=(), boards=1, tint=NAVY, pictures=2):
    """A corridor: lamps, a board of notices, what hangs on its walls; seats: (part, u, v, turn)."""
    for part, u, v, a in seats:
        D.spot(part, u, v, a, tint=tint) if D.I.kit.get(part).tints else D.spot(part, u, v, a)
    for _ in range(boards):
        D.wall("noticeboard", "any", front=0, tint="#B98C5C", step=0.3)
    D.wall("fountain", "any", front=0.3, step=0.3)
    D.lamp(lamp, spacing=spacing)
    D.pictures(pictures, ("picture_abstract", "picture_landscape"))
    ends(D, hooks=())


def game_room(D, pools=(), tennis=None, foos=None, cloth="#2E6E5E", tint=NAVY, sofa="qu_sofa", light="#2E2D2D", stand="right"):
    """Pool tables with three lamps over each, table tennis, table football, somewhere to wait for one's turn."""
    for u, v, a in pools:
        q = D.spot("flats_pool", u, v, a, tint=cloth, tint2="#5A3E2C")
        if q:
            c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
            lamps(D, "pendant_cone", [(u + c * x, v + s * x) for x in (-0.75, 0, 0.75)], light)
    if tennis:
        D.spot("table_tennis", *tennis, tint=NAVY)
    if foos:
        D.spot("dorm_foosball", *foos, tint="#5A3E2C")
    D.wall("rack_cues", "any", D.walls(blank=True), front=0.5, tint="#5A3E2C") if "rack_cues" in D.I.kit.parts else None
    for _ in range(2):
        D.wall(sofa, "any", front=0.7, tint=tint)
    D.wall("tv_wall", "mid", D.side(stand), front=0) or D.wall("tv_wall", "any", front=0)
    for c in ("#C98A3A", "#5E7F78"):
        D.wall("poster", "any", front=0, tint=c, step=0.3)
    D.wall("bin_swing", "corner", front=0)
    D.lamp("downlight", spacing=2.6)
    ends(D, hooks=())


def mail_room(D, letters=(), parcels=(), hatch=None, tint=GREY, tint2="#5E7F78", wood="#B98C5C"):
    """Walls of letter boxes, lockers for parcels, the counter where one asks for the big ones; (side, places)."""
    for side, ats in letters:
        for a in ats:
            fix(D, "mailboxes", side, a, front=0.5, tint=tint, y=0.2)
    for side, ats in parcels:
        for a in ats:
            fix(D, "parcel_lockers", side, a, front=0.7, tint=tint2)
    if hatch:
        c = run(D, ["counter_plain"] * hatch[3], *hatch[:3], tint=wood, tint2="#EFEDE6")
        for i, q in enumerate(c):
            D.on(q, "computer_set" if i == 0 else "box_carton_small", 0.0, 0.0, 180)
        D.at(c[0], "chair_task", 0, -0.85, 0, tint=INK) if c else None
        for _ in range(3):
            D.wall("shelf_stock", "any", D.walls(blank=True), front=0.5, step=0.3)
    D.wall("parcels", "any", front=0.2, step=0.3), D.wall("table_console", "any", front=0.5, tint=wood, step=0.3), D.wall("bin_recycling", "any", front=0.3, step=0.3)
    D.lamp("troffer", spacing=2.8)
    ends(D, hooks=())


def bicycles(D, racks=(), loose=2):
    for i, (side, at) in enumerate(racks):
        fix(D, ("flats_bike_rack", "flats_bike_rack_b")[i % 2], side, at, front=0.6)
    for i in range(loose):
        D.wall(("flats_bicycle", "flats_bicycle_step", "flats_bicycle_bags")[i % 3], "any", turn=90, front=0.4, tint=("#B4322C", "#2B3A4E", "#C9982F")[i % 3], step=0.3)
    D.wall("flats_repair_stand", "any", front=0.5, step=0.3)
    D.lamp("strip_light_long", spacing=3.2)
    ends(D, hooks=())


def laundry(D, washers=(), dryers=(), folding=(), tint="#F1F1EE", chair=NAVY):
    """Rows of machines along the walls, tables to fold on, chairs to wait on."""
    for side, a, n, part, w in [(*q, "washer", 0.72) for q in washers] + [(*q, "dryers_stacked", 0.72) for q in dryers]:
        for i in range(n):
            fix(D, part, side, a + w * i, front=0.6, tint=tint)
    for u, v, a in folding:
        t = D.spot("table_laundry", u, v, a, tint=tint)
        D.on(t, "laundry_basket", 0.35, 0) if t else None
    for _ in range(4):
        D.wall("chair_stack", "any", front=0.4, tint=chair, step=0.3)
    D.wall("laundry_cart", "any", front=0.1), D.wall("mop_sink", "any", front=0.4), D.wall("noticeboard", "any", front=0, tint="#B98C5C"), D.wall("clock_wall", "any", front=0), D.wall("vending_drinks", "any", D.walls(blank=True), front=0.7)
    D.lamp("strip_light_long", spacing=2.8)
    ends(D, hooks=())


def quiet(D, big=False, tint=NAVY, wood="#B98C5C", lamp="pendant_drum", chair="qu_chair_shell", arm="qu_armchair"):
    """A small room to work in together: a table, a board to write on, an armchair."""
    m = D.middle(2.4, 1.2, (0, 90), 0.62) if big else None
    if m:
        long_tables(D, [m[:2]], m[2], chair, tint, wood)
    else:
        m = D.middle(1.12, 1.12, (0,), 0.6) or D.middle(0.8, 0.8, (0,), 0.55)
        if m:
            tables(D, [m[:2]], "table_round" if D.r.area > 9 else "qu_table_wood", chair, 4 if D.r.area > 7 else 2, tint=tint, wood=wood)
    D.wall("whiteboard", "mid", D.walls(blank=True), front=0) or D.wall("whiteboard", "any", front=0, step=0.2)
    D.wall(arm, "corner", front=0.3, tint="#C98A3A"), D.wall("tv_wall", "any", front=0) if D.r.area > 14 else None
    D.wall("plant_snake", "corner", front=0, tint="#E8E4DA")
    lamps(D, lamp, [m[:2]] if m else [], "#E9DFC9"), D.lamp("downlight", spacing=2.2)
    ends(D, hooks=())


def work_room(D, wood="#B98C5C", n=2, chair="#C98A3A"):
    """An office: desks with a visitor's chair before each, cabinets, a board."""
    done = 0
    for k in range(n):
        q = D.wall("auto_desk", "mid" if n == 1 else "any", D.walls(blank=True), turn=180, gap=1.0, front=0.7, step=0.2) or D.wall("auto_desk", "any", front=0.95, turn=0, step=0.2)
        if not q:
            continue
        away = 1 if q["behind"] and D.free(D.foot("qu_chair_net", *_ahead(q, -0.72), q["rot"]), 0.1, 0.8) else -1
        D.at(q, "qu_chair_net", 0, -0.72 * away, 0 if away > 0 else 180)
        D.on(q, "computer_set", -0.2, 0, 180 if away > 0 else 0, top=0.745), D.on(q, ("papers", "books_pile")[k % 2], 0.45, 0, 10, top=0.745)
        D.at(q, "qu_chair_shell", 0.1, 0.85 * away, 180 if away > 0 else 0, tint=chair)
        done += 1
    D.wall("bookcase_wide" if D.r.area > 14 else "bookcase_low", "any", D.walls(blank=True), front=0.5, tint=wood, step=0.2), D.wall("cabinet_lateral", "any", front=0.5, step=0.2)
    D.wall("whiteboard", "any", front=0, step=0.2) or D.wall("noticeboard", "any", front=0, tint=wood, step=0.2)
    D.wall("plant_snake", "corner", front=0, tint="#E8E4DA"), D.pictures(1, ("picture_abstract", "picture_landscape"))
    D.lamp("troffer", spacing=2.7)
    ends(D, hooks=(), exit_=False)


def _ahead(q, z):
    a = math.radians(q["rot"])
    return q["u"] + z * math.sin(a), q["v"] - z * math.cos(a)


def students_room(D, n=2):
    """Somebody's room: its door stays shut, only the window shows it. A bed, a desk, a wardrobe each; posters, a rug."""
    covers = ["#2B3A4E", "#C98A3A", "#5E7F78", "#8A3B36", "#D8D3C4", "#6E86A6"]
    D.rng.shuffle(covers)
    for k in range(n):
        for turn in D.rng.sample((90, -90), 2) + [0]:
            if D.wall("bed_dorm", "corner", D.walls(), turn=turn, front=0.4, tint=covers[k], tint2="#C9A878"):
                break
        q = D.wall("auto_table_small", "any", front=0.7, step=0.2)
        if q:
            D.at(q, "fw_chair_slat", 0, 0.62, 180), D.on(q, ("laptop", "books_pile")[k % 2], 0, 0, top=0.745)
        D.wall("wardrobe", "corner", D.walls(blank=True), front=0.5, tint="#C9A878")
    m = D.middle(1.9, 1.3)
    D.spot("rug_plain", *m, tint=covers[2], tint2=covers[3]) if m else None
    for k in range(n + 1):
        D.wall("poster", "any", front=0, tint=covers[k + 1], step=0.3)
    D.wall(D.rng.choice(("backpack", "guitar", "laundry_basket", "fan_floor")), "any", front=0, step=0.3)
    D.lamp("flush_dome", n=1)
    D.curtains("roller")
    D.finish()


def service(D):
    """Pumps and shelves of the house's own staff."""
    for _ in range(3):
        D.wall("shelf_stock", "any", front=0.5, step=0.3)
    for part in ("workbench", "lockers", "boiler", "water_heater", "mop_sink", "broom_set", "box_carton"):
        if part in D.I.kit.parts:
            D.wall(part, "any", front=0.5, step=0.3)
    D.lamp("strip_light_long" if D.r.area > 16 else "strip_light", spacing=3.4)
    ends(D, hooks=())


def stair_hall(D, sign=True):
    """The foot of the stairs that only residents climb: a flight behind a cord."""
    u0, v0, u1, v1 = D.r.rect
    D.wall("bench_wood", "any", front=0.4, tint="#B98C5C", step=0.3), D.wall("fire_hose", "any", front=0) if "fire_hose" in D.I.kit.parts else None
    D.lamp("flush_dome", spacing=3.0)
    ends(D, hooks=())


def washroom(D, n=3):
    """Basins under a mirror, cabins in a row."""
    D.wall("basins_row" if D.r.area > 9 else "basins_pair", "any", D.walls(blank=True), front=0.7)
    s = D.wall("wc_stall_end", "corner", front=0.6, tint=GREY, blank=True)
    for i in range(n):
        if not s:
            break
        D._put("wc", s["u"], s["v"], s["rot"], s["y"], "floor", None, None, None, False)
        s = D.beside(s, "wc_stall", 1, gap=-0.02, tint=GREY) if i < n - 1 else None
    D.wall("dispenser_towel", "any", front=0), D.wall("bin_swing", "corner", front=0)
    D.lamp("downlight", spacing=2.0)
    ends(D, exit_=False)


def flat_room(D, tint="#5E7F78", wood="#B98C5C"):
    """Where the students of a flat cook and sit: seen through the window only."""
    D.wall("kitchen_run_small", "corner", D.walls(blank=True), front=0.7, tint="#EDEBE5", tint2="#3A3634") or D.wall("fridge", "any", front=0.6)
    D.wall("sofa_modern", "any", front=0.7, tint=tint) or D.wall("qu_sofa", "any", front=0.6, tint=tint)
    m = D.middle(1.0, 1.0, (0,), 0.5)
    tables(D, [m[:2]], "wd_table_round", "fw_chair_slat", 3, things=("cup_paper", "books_open")) if m else None
    D.wall("bookcase_low", "any", front=0.4, tint=wood, step=0.2), D.wall("poster", "any", front=0, tint="#C98A3A", step=0.3)
    D.lamp("flush_dome", spacing=4.0)
    D.curtains("roller")
    D.finish()
