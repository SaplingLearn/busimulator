"""What stands where a large room still has bare floor once its use has furnished it: further groups of the kind the room is for, in the
largest bare place first (Dress.fill). Halls for dancing and rehearsing, stages, garages and ways stay open: they are not in the table."""
from .tools import any_of, around, settle

# use: (the radius of a circle of bare floor that is too much, what goes there in turn)
FILL = {
    "seminar": (2.35, "table", "soft"), "meeting": (2.2, "soft", "table"), "pc": (2.2, "work", "table"), "crit": (2.0, "wall", "stools", "table"),
    "commons": (2.2, "soft", "table"), "lounge": (2.2, "soft", "table"), "library": (2.2, "work", "soft"), "office": (2.1, "soft", "table"),
    "open office": (2.1, "table", "soft"), "copy": (1.8, "cut", "rack"), "store": (1.8, "rack", "boxes"), "pantry": (2.0, "table",),
    "change": (1.8, "bench",), "control": (2.0, "soft",), "barber": (2.0, "soft", "table"), "kitchen": (2.0, "steel",),
}


def group(P, D, c, what, u, v):
    a = 0 if D.r.rect[2] - D.r.rect[0] > D.r.rect[3] - D.r.rect[1] else 90
    wood, cloth = any_of(D, "woods"), any_of(D, "seats")
    if what == "soft":
        return settle(P, D, c, u, v, a, big=False)
    q = D.near_to(u, v, {"table": 1.25, "work": 1.4, "wall": 1.1, "stools": 1.0, "cut": 1.2, "rack": 0.9, "boxes": 0.6, "bench": 0.8, "steel": 1.2}[what])
    if not q:
        return False
    if what == "table":
        t = D.spot("auto_table_round", *q, 0, tint=wood)
        around(D, t, "auto_woodchair", 4, cloth)
        return bool(t)
    if what == "work":
        t = D.spot("auto_table_meet", *q, a, tint=wood)
        around(D, t, "auto_shell", None, cloth, pitch=0.75)
        return bool(t)
    if what == "wall":                                      # work hung on a wall that stands free, a seat before it
        t = D.spot("auto_wall_free", *q, a, tint=any_of(D, "pots"))
        D.at(t, "auto_bench", 0, 1.5, 0, tint=wood) if t else None
        return bool(t)
    if what == "stools":
        return any([bool(D.spot("auto_stool", q[0] + x, q[1] + z, D.rng.randint(0, 90), tint=cloth)) for x, z in ((-0.55, 0.1), (0.1, -0.55), (0.6, 0.15), (0.0, 0.6))])
    if what == "boxes":
        return bool(D.spot("auto_boxes", *q, a + 10))
    part = {"cut": "auto_table_bench", "rack": "auto_rack", "bench": "auto_bench", "steel": "auto_steel_table"}[what]
    return bool(D.spot(part, *q, a, tint=wood) or D.spot(part, *q, a + 90, tint=wood))


def fill(P, D, c):
    f = FILL.get(c.use)
    if not f or D.r.area < 20:
        return
    least, *kinds = f
    D.fill(lambda k, near: any(group(P, D, c, kinds[(k + i) % len(kinds)], *near) for i in range(len(kinds))), least, 2 + int(D.r.area / 25))
